# 一键启动本地前后端服务 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在仓库根目录新增零依赖 `package.json` 与 Node ESM 启动器（`scripts/dev.mjs` + `scripts/dev-lib.mjs`），支持通过 `npm run dev` / `npm run dev:all` 等分级命令一键检查本地 Docker 依赖并并行启停后端与前后端服务。

**Architecture:** 将纯函数与系统探测/进程组清理逻辑封装在 `scripts/dev-lib.mjs`（用 Node 内置 `node:test` 做单元测试覆盖），`scripts/dev.mjs` 作为薄 CLI 入口编排 Docker/Colima 依赖拉起、端口与依赖预检、并行子进程输出及退出清理；根目录 `package.json` 暴露分级 npm scripts，并同步更新 `AGENTS.md`。

**Tech Stack:** Node.js 20+ ESM (`node:child_process`, `node:net`, `node:fs`, `node:path`, `node:test`, `node:assert/strict`), Maven (`spring-boot:run`), Vite (`jshERP-web`, `jshERP-h5`), Docker Compose / Colima.

**Spec:** `docs/superpowers/specs/2026-12-07-one-click-dev-startup-design.md`

## Global Constraints

- 根目录 `package.json` 为 `"private": true`，**零外部 npm 依赖**（不产生根目录 `node_modules` 和 `package-lock.json`，不使用 npm workspaces，不修改 `jshERP-web` / `jshERP-h5` 各自的锁文件）。
- 后端 `jshERP-boot` 启动必须带 `-Dspring-boot.run.profiles=local`（支持 `--profile=<name>` 覆盖）。
- 端口约定：`boot` = `9999`、`web` = `3000`、`h5` = `3001`；本地依赖默认 `MYSQL_PORT=3306`、`REDIS_PORT=6379`（优先读取 `deploy/dev/.env`）。
- 退出时仅清理本次启动的应用子进程树（含 `mvn` 派生的 Java 子进程），**不停止** Docker 中的 MySQL/Redis 容器。
- 跨平台兼容 macOS / Linux / Windows（命令名 `mvn`/`npm` 在 Windows 下用 `mvn.cmd`/`npm.cmd`，进程树清理在 Unix 用 `-pid` 进程组、Windows 用 `taskkill /pid <pid> /t /f`）。

## Review Focus

- **`mvn spring-boot:run` 衍生子进程残留**：按 `Ctrl+C` 或任一服务失败退出时，必须杀掉整棵进程树（包括孙进程），否则端口 `9999` 会被孤儿 Java 进程占死。（由 Task 1 进程树清理测试锁定）
- **`--services` 重复/空值/非法服务名**：如 `--services=boot,boot` 需去重，`--services=foo` 或 `--services=` 需抛出清晰中文错误并立即失败。（由 Task 1 `parseArgs` 测试锁定）
- **`deploy/dev/.env` 引号/注释/非法端口值**：含 `#` 注释、单双引号（`MYSQL_PORT="3307"`）或非数字端口时，不得崩溃且应安全解析或回退默认端口 `3306`/`6379`。（由 Task 1 `readDevEnvPorts` 测试锁定）
- **子进程流分片与末尾换行**：日志 chunk 在行中间截断或无尾部 `\n` 时，`createLinePrefixer` 必须正确拼接完整行并在 `flush()` 时吐出剩余内容，不丢行、不串行。（由 Task 1 `createLinePrefixer` 测试锁定）
- **端口已占用或前端缺 `node_modules`**：启动前必须快速失败并给出明确的端口冲突提示或 `npm run install:all` 提示，不盲目拉起子进程。（由 Task 1 `checkNodeModules`/`checkPortsAvailable` 测试及 Task 2 CLI 冒烟验证锁定）

---

### Task 1: 实现并测试核心工具模块 `scripts/dev-lib.mjs`

**Files:**
- Create: `scripts/dev-lib.mjs`
- Test: `scripts/dev-lib.test.mjs`

**Interfaces:**
- Consumes: 仅 Node.js 内置模块（`node:fs`, `node:net`, `node:path`, `node:child_process`）。
- Produces (`scripts/dev-lib.mjs` exports):
  - `SERVICES`: `Record<'boot'|'web'|'h5', { key, label, color, dir, port, url, needsNodeModules, buildCommand(opts) }>`
  - `parseArgs(argv: string[]) -> { services: string[], noDeps: boolean, depsOnly: boolean, profile: string, help: boolean }`
  - `readDevEnvPorts(envFilePath: string) -> { mysqlPort: number, redisPort: number }`
  - `isPortOpen(port: number, host?: string, timeoutMs?: number) -> Promise<boolean>`
  - `waitForPort(port: number, opts?: { host?: string, timeoutMs?: number, intervalMs?: number, signal?: AbortSignal }) -> Promise<boolean>`
  - `checkNodeModules(rootDir: string, serviceKeys: string[]) -> string[]`（返回缺失依赖的服务提示列表）
  - `checkPortsAvailable(serviceKeys: string[], host?: string) -> Promise<Array<{ service: string, port: number }>>`
  - `createLinePrefixer(prefix: string, writeFn: (line: string) => void) -> { push(chunk: string | Buffer): void, flush(): void }`
  - `killProcessTree(child: ChildProcess, opts?: { graceMs?: number }) -> Promise<void>`

- [ ] **Step 1: 编写失败单元测试 `scripts/dev-lib.test.mjs`**

覆盖全部 Review Focus 与核心接口：
```js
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
  assert.throws(() => parseArgs(['--services=boot,unknown']), /未知服务/)
  assert.throws(() => parseArgs(['--services=']), /不能为空/)
})

test('readDevEnvPorts reads custom/quoted ports and falls back safely', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsh-dev-env-'))
  const missing = readDevEnvPorts(path.join(tmpDir, 'nope.env'))
  assert.deepEqual(missing, { mysqlPort: 3306, redisPort: 6379 })

  const envFile = path.join(tmpDir, '.env')
  fs.writeFileSync(envFile, '# comment\nMYSQL_PORT="3307"\nREDIS_PORT=invalid\n')
  assert.deepEqual(readDevEnvPorts(envFile), { mysqlPort: 3307, redisPort: 6379 })
  fs.rmSync(tmpDir, { recursive: true, force: true })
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
  fs.mkdirSync(path.join(tmpDir, 'jshERP-web', 'node_modules'), { recursive: true })
  assert.deepEqual(checkNodeModules(tmpDir, ['boot', 'web']), [])
  const missing = checkNodeModules(tmpDir, ['boot', 'web', 'h5'])
  assert.equal(missing.length, 1)
  assert.match(missing[0], /jshERP-h5/)
  fs.rmSync(tmpDir, { recursive: true, force: true })
})

test('isPortOpen and checkPortsAvailable detect bound TCP ports', async () => {
  const server = net.createServer()
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  assert.equal(await isPortOpen(port, '127.0.0.1'), true)
  server.close()
  await new Promise((resolve) => server.once('close', resolve))
  assert.equal(await isPortOpen(port, '127.0.0.1'), false)
  // Sanity check exported service definitions
  assert.equal(SERVICES.boot.port, 9999)
  assert.equal(SERVICES.web.port, 3000)
  assert.equal(SERVICES.h5.port, 3001)
  assert.ok(Array.isArray(await checkPortsAvailable([])))
})

test('killProcessTree terminates parent and spawned grandchild process', async () => {
  const child = spawn(
    process.execPath,
    ['-e', 'const { spawn } = require("child_process"); const g = spawn(process.execPath, ["-e", "setInterval(()=>{}, 1000)"]); console.log(g.pid); setInterval(()=>{}, 1000);'],
    { detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'ignore'] }
  )
  const grandchildPid = await new Promise((resolve, reject) => {
    child.stdout.once('data', (d) => resolve(Number(String(d).trim())))
    child.once('error', reject)
  })
  assert.ok(grandchildPid > 0)
  await killProcessTree(child, { graceMs: 1000 })
  // Allow OS a brief moment to reap the grandchild
  await new Promise((r) => setTimeout(r, 150))
  assert.throws(() => process.kill(grandchildPid, 0))
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test scripts/dev-lib.test.mjs`
Expected: FAIL（`ERR_MODULE_NOT_FOUND: Cannot find module '.../scripts/dev-lib.mjs'`）

- [ ] **Step 3: 在 `scripts/dev-lib.mjs` 中实现上述全部导出接口**

要点：
- `SERVICES.boot.buildCommand({ profile })` 返回 `{ cmd: win ? 'mvn.cmd' : 'mvn', args: ['spring-boot:run', `-Dspring-boot.run.profiles=${profile}`] }`，`cwd` 对应 `jshERP-boot`。
- `SERVICES.web` 运行 `npm run serve`（`jshERP-web`，`:3000`，URL `http://localhost:3000/erp/`）；`SERVICES.h5` 运行 `npm run dev`（`jshERP-h5`，`:3001`，URL `http://localhost:3001/`）。
- `killProcessTree` 在 Unix 上向 `-child.pid` 发送 `SIGTERM`，等待 `graceMs`（默认 `5000`）若仍存活升级为 `SIGKILL`；Windows 上调用 `taskkill /pid <pid> /t /f`。

- [ ] **Step 4: 运行测试确认全部通过**

Run: `node --test scripts/dev-lib.test.mjs`
Expected: PASS（6/6 tests pass, 0 failures）

---

### Task 2: 实现 CLI 入口 `scripts/dev.mjs` 与根目录 `package.json`

**Files:**
- Create: `scripts/dev.mjs`
- Create: `package.json`

**Interfaces:**
- Consumes: Task 1 中 `scripts/dev-lib.mjs` 的全部导出。
- Produces:
  - 根目录 `package.json` 中的分级命令：`dev`、`dev:all`、`dev:no-deps`、`dev:boot`、`dev:web`、`dev:h5`、`deps:up`、`deps:down`、`install:all`、`test:dev-script`。
  - 可执行脚本 `scripts/dev.mjs`。

- [ ] **Step 1: 创建 `scripts/dev.mjs`**

编排流程：
1. 调用 `parseArgs(process.argv.slice(2))`；若 `help` 为真，打印中文用法说明后以退出码 `0` 退出。
2. `ensureLocalDeps(rootDir)`（在 `depsOnly` 或包含 `boot` 且 `!noDeps` 时执行）：
   - 通过 `readDevEnvPorts(path.join(rootDir, 'deploy/dev/.env'))` 获取端口并探测 `mysqlPort`/`redisPort`。
   - 若均已通，打印 `[deps] MySQL(:port) 与 Redis(:port) 已就绪，跳过拉起`。
   - 若有未通：执行 `docker info` 检查守护进程；若未运行且检测到 `colima` 命令可用，则前台执行 `colima start`；随后在 `deploy/dev` 目录执行 `docker compose up -d --wait`，最后轮询确认两端口连通（超时 60s 给出明确失败提示）。
   - 若 `depsOnly` 为真，依赖就绪后直接退出 `0`。
3. 预检：`checkNodeModules(rootDir, services)` 与 `checkPortsAvailable(services)`，有缺失或端口冲突则打印清晰中文提示及处理命令后退出 `1`。
4. 并行拉起所选服务（Unix 下 `detached: true`、`stdio: ['ignore', 'pipe', 'pipe']`），用 `createLinePrefixer` 为每个服务 stdout/stderr 加彩色前缀输出；设置 `FORCE_COLOR=1` 保留 Vite/Maven 颜色可读性。
5. 并行等待各服务端口就绪（`boot` 最长 180s、`web`/`h5` 最长 30s），全部就绪后打印一次带框访问地址汇总（PC `http://localhost:3000/erp/`、H5 `http://localhost:3001/`、后端 `http://localhost:9999/jshERP-boot`、接口文档 `http://localhost:9999/jshERP-boot/doc.html`）。
6. 监听 `SIGINT` / `SIGTERM` 及任意子进程异常退出：置 `shuttingDown` 防重入，并行调用 `killProcessTree` 清理全部仍在运行的子进程后按合理退出码退出（正常 Ctrl+C 退出 `0`，子进程异常退出传播非零码）。

- [ ] **Step 2: 创建根目录 `package.json`**

按 Spec 第 4.1 节写入 `"name": "jsh-erp-workspace"`、`"private": true` 及全部分级 `scripts`（补充 `"test:dev-script": "node --test scripts/dev-lib.test.mjs"`）。

- [ ] **Step 3: 验证 CLI 帮助、单测与真实前端/参数防呆行为**

Run:
- `npm run test:dev-script` → Expected: PASS（全部通过）
- `npm run dev -- --help` → Expected: exit 0，打印全部命令与参数说明
- `node scripts/dev.mjs --services=invalid` → Expected: exit 1，输出“未知服务”中文提示
- 真实拉起 PC 端 `npm run dev:web` 并在端口 `:3000` 就绪输出访问地址汇总后发送 `SIGINT`，验证干净退出且 `:3000` 无残留进程。

---

### Task 3: 同步 `AGENTS.md` 文档并做全量回归验证

**Files:**
- Modify: `AGENTS.md:31-54`

**Interfaces:**
- Consumes: Task 2 根目录 `package.json` 的全部命令名。
- Produces: 更新后的 `AGENTS.md` 常用命令章节。

- [ ] **Step 1: 更新 `AGENTS.md` 常用命令章节**

在 `AGENTS.md` 第 31-50 行顶部补充“一键启动（仓库根目录）”代码块，列出 `npm run dev`、`npm run dev:all`、`npm run dev:no-deps`、`npm run dev:boot` / `dev:web` / `dev:h5`、`npm run deps:up` / `deps:down`、`npm run install:all`，保留原有的分模块手动命令说明，并在结构树补充 `jshERP-h5/` 与 `scripts/`。

- [ ] **Step 2: 运行完整验证检查**

Run:
- `npm run test:dev-script` → Expected: PASS（6/6）
- `npm run dev -- --help` → Expected: exit 0
- `git status --short` → Expected: 仅包含本次规划的新增/修改文件，无根目录 `node_modules` 或 `package-lock.json`。
