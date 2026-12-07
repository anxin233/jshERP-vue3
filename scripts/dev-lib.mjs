import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { spawn } from 'node:child_process'

const IS_WIN = process.platform === 'win32'

export const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
}

export const SERVICES = {
  boot: {
    key: 'boot',
    label: '后端',
    color: ANSI.cyan,
    dir: 'jshERP-boot',
    port: 9999,
    url: 'http://localhost:9999/jshERP-boot',
    docUrl: 'http://localhost:9999/jshERP-boot/doc.html',
    needsNodeModules: false,
    readyTimeoutMs: 180000,
    buildCommand({ profile = 'local' } = {}) {
      return {
        cmd: IS_WIN ? 'mvn.cmd' : 'mvn',
        args: ['spring-boot:run', `-Dspring-boot.run.profiles=${profile}`]
      }
    }
  },
  web: {
    key: 'web',
    label: 'PC端',
    color: ANSI.green,
    dir: 'jshERP-web',
    port: 3000,
    url: 'http://localhost:3000/erp/',
    needsNodeModules: true,
    readyTimeoutMs: 30000,
    buildCommand() {
      return {
        cmd: IS_WIN ? 'npm.cmd' : 'npm',
        args: ['run', 'serve']
      }
    }
  },
  h5: {
    key: 'h5',
    label: 'H5端',
    color: ANSI.magenta,
    dir: 'jshERP-h5',
    port: 3001,
    url: 'http://localhost:3001/',
    needsNodeModules: true,
    readyTimeoutMs: 30000,
    buildCommand() {
      return {
        cmd: IS_WIN ? 'npm.cmd' : 'npm',
        args: ['run', 'dev']
      }
    }
  }
}

const VALID_SERVICES = Object.keys(SERVICES)

export function parseArgs(argv) {
  const result = {
    services: ['boot', 'web'],
    noDeps: false,
    depsOnly: false,
    profile: 'local',
    help: false
  }

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') {
      result.help = true
    } else if (arg === '--no-deps') {
      result.noDeps = true
    } else if (arg === '--deps-only') {
      result.depsOnly = true
    } else if (arg === '--services' || arg.startsWith('--services=')) {
      const raw = arg === '--services' ? (argv[++i] ?? '') : arg.slice('--services='.length)
      const list = raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      if (list.length === 0) {
        throw new Error(`--services 参数不能为空，可选值: ${VALID_SERVICES.join(', ')}`)
      }
      const deduped = []
      for (const item of list) {
        if (!VALID_SERVICES.includes(item)) {
          throw new Error(`未知服务: "${item}"，可选值: ${VALID_SERVICES.join(', ')}`)
        }
        if (!deduped.includes(item)) {
          deduped.push(item)
        }
      }
      result.services = deduped
    } else if (arg === '--profile' || arg.startsWith('--profile=')) {
      const raw = (arg === '--profile' ? (argv[++i] ?? '') : arg.slice('--profile='.length)).trim()
      if (!raw) {
        throw new Error('--profile 参数不能为空，例如 --profile=local')
      }
      result.profile = raw
    } else {
      throw new Error(`未知参数: "${arg}"（使用 --help 查看帮助）`)
    }
  }

  return result
}

function parsePortValue(raw, fallback) {
  if (raw == null) return fallback
  const cleaned = String(raw).trim().replace(/^(['"])(.*)\1$/, '$2').trim()
  if (!/^\d+$/.test(cleaned)) return fallback
  const num = Number(cleaned)
  return num >= 1 && num <= 65535 ? num : fallback
}

export function readDevEnvPorts(envFilePath) {
  const ports = { mysqlPort: 3306, redisPort: 6379 }
  if (!envFilePath || !fs.existsSync(envFilePath)) {
    return ports
  }

  const content = fs.readFileSync(envFilePath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const normalized = line.startsWith('export ') ? line.slice('export '.length).trim() : line
    const eqIndex = normalized.indexOf('=')
    if (eqIndex <= 0) continue
    const key = normalized.slice(0, eqIndex).trim()
    const value = normalized.slice(eqIndex + 1).trim()
    if (key === 'MYSQL_PORT') {
      ports.mysqlPort = parsePortValue(value, ports.mysqlPort)
    } else if (key === 'REDIS_PORT') {
      ports.redisPort = parsePortValue(value, ports.redisPort)
    }
  }

  return ports
}

export function isPortOpen(port, host = '127.0.0.1', timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port })
    let settled = false
    const finish = (open) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(open)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => finish(true))
    socket.once('timeout', () => finish(false))
    socket.once('error', () => finish(false))
  })
}

export async function waitForPort(
  port,
  { host = '127.0.0.1', timeoutMs = 60000, intervalMs = 500, signal } = {}
) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (signal?.aborted) return false
    if (await isPortOpen(port, host)) return true
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, Math.min(intervalMs, remaining))
      if (signal) {
        const onAbort = () => {
          clearTimeout(timer)
          resolve()
        }
        signal.addEventListener('abort', onAbort, { once: true })
      }
    })
  }
  return false
}

export function checkNodeModules(rootDir, serviceKeys) {
  const missing = []
  for (const key of serviceKeys) {
    const svc = SERVICES[key]
    if (!svc || !svc.needsNodeModules) continue
    const nmPath = path.join(rootDir, svc.dir, 'node_modules')
    if (!fs.existsSync(nmPath)) {
      missing.push(`${svc.label} (${svc.dir}) 缺少依赖目录 node_modules`)
    }
  }
  return missing
}

export async function checkPortsAvailable(serviceKeys, host, serviceMap = SERVICES) {
  const hosts = host ? [host] : ['127.0.0.1', '::1']
  const checks = await Promise.all(
    serviceKeys.map(async (key) => {
      const svc = serviceMap[key]
      if (!svc) return null
      const probeResults = await Promise.all(hosts.map((h) => isPortOpen(svc.port, h)))
      const occupied = probeResults.some(Boolean)
      return occupied ? { service: key, label: svc.label, port: svc.port } : null
    })
  )
  return checks.filter(Boolean)
}

export function createLinePrefixer(prefix, writeFn) {
  let buffer = ''

  return {
    push(chunk) {
      buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8')
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        writeFn(`${prefix}${line}\n`)
      }
    },
    flush() {
      if (buffer.length > 0) {
        writeFn(`${prefix}${buffer}\n`)
        buffer = ''
      }
    }
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function isPidAlive(targetPid) {
  try {
    process.kill(targetPid, 0)
    return true
  } catch (err) {
    return err?.code === 'EPERM'
  }
}

export async function killProcessTree(child, { graceMs = 5000 } = {}) {
  if (!child || !child.pid) {
    return
  }

  const pid = child.pid

  if (IS_WIN) {
    await new Promise((resolve) => {
      const killer = spawn('taskkill', ['/pid', String(pid), '/t', '/f'], {
        stdio: 'ignore'
      })
      killer.once('close', () => resolve())
      killer.once('error', () => resolve())
    })
    return
  }

  const isTreeAlive = () => {
    if (isPidAlive(-pid)) return true
    return child.exitCode === null && child.signalCode === null && isPidAlive(pid)
  }

  const signalTree = (sig) => {
    let sentGroup = false
    try {
      process.kill(-pid, sig)
      sentGroup = true
    } catch {
      // Group may not exist if child was not detached or already exited
    }
    if (!sentGroup) {
      try {
        process.kill(pid, sig)
      } catch {
        // Process already exited
      }
    }
  }

  if (!isTreeAlive()) {
    return
  }

  signalTree('SIGTERM')

  const deadline = Date.now() + graceMs
  while (Date.now() < deadline) {
    if (!isTreeAlive()) {
      return
    }
    await sleep(40)
  }

  if (isTreeAlive()) {
    signalTree('SIGKILL')
    const killDeadline = Date.now() + 1000
    while (Date.now() < killDeadline) {
      if (!isTreeAlive()) {
        return
      }
      await sleep(30)
    }
  }
}
