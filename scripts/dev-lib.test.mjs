import test from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import {
  SERVICES,
  parseArgs,
  readDevEnvPorts,
  isPortOpen,
  waitForPort,
  checkNodeModules,
  checkPortsAvailable,
  createLinePrefixer,
  killProcessTree
} from './dev-lib.mjs'

test('parseArgs handles defaults, dedupes services, flags, and rejects invalid values', () => {
  assert.deepEqual(parseArgs([]), {
    services: ['boot', 'web'],
    noDeps: false,
    depsOnly: false,
    profile: 'local',
    help: false
  })
  assert.deepEqual(parseArgs(['--services=boot,web,h5,web', '--no-deps', '--profile=dev']), {
    services: ['boot', 'web', 'h5'],
    noDeps: true,
    depsOnly: false,
    profile: 'dev',
    help: false
  })
  assert.equal(parseArgs(['--deps-only']).depsOnly, true)
  assert.equal(parseArgs(['--help']).help, true)
  assert.equal(parseArgs(['-h']).help, true)
  assert.throws(() => parseArgs(['--services=boot,unknown']), /未知服务/)
  assert.throws(() => parseArgs(['--services=']), /不能为空/)
  assert.throws(() => parseArgs(['--unknown-flag']), /未知参数/)
})

test('readDevEnvPorts reads custom/quoted ports and falls back safely', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsh-dev-env-'))
  try {
    const missing = readDevEnvPorts(path.join(tmpDir, 'nope.env'))
    assert.deepEqual(missing, { mysqlPort: 3306, redisPort: 6379 })

    const envFile = path.join(tmpDir, '.env')
    fs.writeFileSync(envFile, '# comment\nMYSQL_PORT="3307"\nREDIS_PORT=invalid\n')
    assert.deepEqual(readDevEnvPorts(envFile), { mysqlPort: 3307, redisPort: 6379 })

    fs.writeFileSync(envFile, "MYSQL_PORT='13306'\nREDIS_PORT=16379\n")
    assert.deepEqual(readDevEnvPorts(envFile), { mysqlPort: 13306, redisPort: 16379 })
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('createLinePrefixer handles chunk splits, CRLF, and trailing flush', () => {
  const out = []
  const p = createLinePrefixer('[web] ', (line) => out.push(line))
  p.push('hello ')
  p.push('world\r\nsecond')
  assert.deepEqual(out, ['[web] hello world\n'])
  p.flush()
  assert.deepEqual(out, ['[web] hello world\n', '[web] second\n'])
})

test('checkNodeModules reports only web/h5 services missing node_modules', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsh-dev-nm-'))
  try {
    fs.mkdirSync(path.join(tmpDir, 'jshERP-web', 'node_modules'), { recursive: true })
    assert.deepEqual(checkNodeModules(tmpDir, ['boot', 'web']), [])
    const missing = checkNodeModules(tmpDir, ['boot', 'web', 'h5'])
    assert.equal(missing.length, 1)
    assert.match(missing[0], /jshERP-h5/)
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})

test('isPortOpen, waitForPort, and checkPortsAvailable detect TCP ports', async () => {
  const server = net.createServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  try {
    assert.equal(await isPortOpen(port, '127.0.0.1'), true)
    assert.equal(await waitForPort(port, { host: '127.0.0.1', timeoutMs: 500, intervalMs: 50 }), true)
  } finally {
    server.close()
    await new Promise((resolve) => server.once('close', resolve))
  }
  assert.equal(await isPortOpen(port, '127.0.0.1'), false)
  assert.equal(await waitForPort(port, { host: '127.0.0.1', timeoutMs: 120, intervalMs: 40 }), false)
  assert.equal(SERVICES.boot.port, 9999)
  assert.equal(SERVICES.web.port, 3000)
  assert.equal(SERVICES.h5.port, 3001)
  assert.ok(Array.isArray(await checkPortsAvailable([])))
})

test('checkPortsAvailable detects IPv6 ::1 loopback port conflicts when host is omitted', async () => {
  const server = net.createServer()
  let boundIpv6 = true
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '::1', resolve)
    })
  } catch {
    boundIpv6 = false
  }
  if (!boundIpv6) return
  const { port } = server.address()
  try {
    const conflicts = await checkPortsAvailable(['web'], undefined, {
      web: { label: 'PC端', port }
    })
    assert.deepEqual(conflicts, [{ service: 'web', label: 'PC端', port }])
  } finally {
    server.close()
    await new Promise((resolve) => server.once('close', resolve))
  }
})

test('killProcessTree terminates parent and spawned grandchild process', async () => {
  const child = spawn(
    process.execPath,
    [
      '-e',
      'const { spawn } = require("child_process"); const g = spawn(process.execPath, ["-e", "setInterval(()=>{}, 1000)"]); console.log(g.pid); setInterval(()=>{}, 1000);'
    ],
    { detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'ignore'] }
  )
  const grandchildPid = await new Promise((resolve, reject) => {
    child.stdout.once('data', (d) => resolve(Number(String(d).trim())))
    child.once('error', reject)
  })
  assert.ok(grandchildPid > 0)
  await killProcessTree(child, { graceMs: 1000 })
  assert.throws(() => process.kill(grandchildPid, 0))
})

test('killProcessTree escalates to SIGKILL when grandchild ignores SIGTERM after parent exits', async () => {
  const child = spawn(
    process.execPath,
    [
      '-e',
      'const { spawn } = require("child_process"); const g = spawn(process.execPath, ["-e", "process.on(\'SIGTERM\', () => {}); setInterval(()=>{}, 1000)"]); console.log(g.pid); process.on("SIGTERM", () => process.exit(0)); setInterval(()=>{}, 1000);'
    ],
    { detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'ignore'] }
  )
  const grandchildPid = await new Promise((resolve, reject) => {
    child.stdout.once('data', (d) => resolve(Number(String(d).trim())))
    child.once('error', reject)
  })
  assert.ok(grandchildPid > 0)
  try {
    // Give grandchild time to register its SIGTERM handler
    await new Promise((r) => setTimeout(r, 150))
    await killProcessTree(child, { graceMs: 300 })
    assert.throws(() => process.kill(grandchildPid, 0))
  } finally {
    try { process.kill(grandchildPid, 'SIGKILL') } catch {}
  }
})

test('killProcessTree cleans up surviving grandchild even when direct child already exited', async () => {
  const child = spawn(
    process.execPath,
    [
      '-e',
      'const { spawn } = require("child_process"); const g = spawn(process.execPath, ["-e", "process.on(\'SIGTERM\', () => {}); setInterval(()=>{}, 1000)"], { stdio: "ignore" }); console.log(g.pid); setTimeout(() => process.exit(1), 50);'
    ],
    { detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'ignore'] }
  )
  const grandchildPid = await new Promise((resolve, reject) => {
    child.stdout.once('data', (d) => resolve(Number(String(d).trim())))
    child.once('error', reject)
  })
  try {
    await new Promise((resolve) => child.once('close', resolve))
    await new Promise((r) => setTimeout(r, 120))
    assert.doesNotThrow(() => process.kill(grandchildPid, 0))
    await killProcessTree(child, { graceMs: 300 })
    assert.throws(() => process.kill(grandchildPid, 0))
  } finally {
    try { process.kill(grandchildPid, 'SIGKILL') } catch {}
  }
})
