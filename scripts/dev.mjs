#!/usr/bin/env node
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn, spawnSync } from 'node:child_process'
import {
  ANSI,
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

const IS_WIN = process.platform === 'win32'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT_DIR = path.resolve(__dirname, '..')

function logTag(tag, color, message, stream = process.stdout) {
  stream.write(`${color}${ANSI.bold}[${tag}]${ANSI.reset} ${message}\n`)
}

function printHelp() {
  console.log(`
${ANSI.bold}jshERP 本地一键开发启动器${ANSI.reset}

${ANSI.bold}常用 npm 命令（仓库根目录）：${ANSI.reset}
  npm run dev           检查本地 MySQL/Redis 并启动 后端(:9999) + PC端(:3000)
  npm run dev:all       检查本地 MySQL/Redis 并启动 后端(:9999) + PC端(:3000) + H5端(:3001)
  npm run dev:no-deps   跳过 Docker 依赖检查，直接启动 后端 + PC端
  npm run dev:boot      仅启动后端（自动带 local profile）
  npm run dev:web       仅启动 PC 端（jshERP-web）
  npm run dev:h5        仅启动移动端 H5（jshERP-h5）
  npm run deps:up       仅检查并启动 deploy/dev 的 MySQL + Redis
  npm run deps:down     停止 deploy/dev 的 MySQL + Redis 容器
  npm run install:all   安装 jshERP-web 与 jshERP-h5 依赖

${ANSI.bold}CLI 参数（node scripts/dev.mjs [options]）：${ANSI.reset}
  --services=boot,web,h5   指定启动的服务列表（默认: boot,web）
  --profile=<name>         Spring Boot profile（默认: local）
  --no-deps                跳过本地 MySQL/Redis 自动检测与拉起
  --deps-only              仅确保本地 MySQL/Redis 就绪后退出
  -h, --help               显示帮助信息
`.trim())
}

function hasCommand(cmd, args = ['--version']) {
  const res = spawnSync(cmd, args, { stdio: 'ignore', shell: IS_WIN })
  return !res.error && res.status === 0
}

function runForeground(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd,
      stdio: 'inherit',
      shell: IS_WIN
    })
    child.once('error', reject)
    child.once('close', (code) => {
      if (code === 0) {
        resolve()
      } else {
        reject(new Error(`命令 "${cmd} ${args.join(' ')}" 执行失败（退出码 ${code}）`))
      }
    })
  })
}

async function ensureLocalDeps(rootDir, signal) {
  const deployDir = path.join(rootDir, 'deploy', 'dev')
  const { mysqlPort, redisPort } = readDevEnvPorts(path.join(deployDir, '.env'))

  const [mysqlReady, redisReady] = await Promise.all([
    isPortOpen(mysqlPort),
    isPortOpen(redisPort)
  ])

  if (mysqlReady && redisReady) {
    logTag('deps', ANSI.yellow, `MySQL(:${mysqlPort}) 与 Redis(:${redisPort}) 已就绪，跳过拉起`)
    return
  }

  logTag(
    'deps',
    ANSI.yellow,
    `检测到依赖未就绪（MySQL:${mysqlPort}=${mysqlReady ? 'OK' : '未通'}, Redis:${redisPort}=${redisReady ? 'OK' : '未通'}），准备拉起 deploy/dev 容器...`
  )

  if (!hasCommand('docker', ['--version'])) {
    throw new Error(
      '未检测到 docker 命令，无法自动启动本地 MySQL/Redis。请先安装 Docker/Colima，或使用 npm run dev:no-deps 连接外部库。'
    )
  }

  if (!hasCommand('docker', ['info'])) {
    if (hasCommand('colima', ['version'])) {
      logTag('deps', ANSI.yellow, 'Docker 守护进程未运行，正在执行 colima start...')
      await runForeground('colima', ['start'], rootDir)
    }
    if (!hasCommand('docker', ['info'])) {
      throw new Error(
        'Docker 守护进程未运行，请先启动 Colima 或 Docker Desktop，或使用 npm run dev:no-deps。'
      )
    }
  }

  logTag('deps', ANSI.yellow, '正在执行 docker compose up -d --wait...')
  await runForeground('docker', ['compose', 'up', '-d', '--wait'], deployDir)

  const [mysqlOk, redisOk] = await Promise.all([
    waitForPort(mysqlPort, { timeoutMs: 60000, intervalMs: 500, signal }),
    waitForPort(redisPort, { timeoutMs: 60000, intervalMs: 500, signal })
  ])

  if (!mysqlOk || !redisOk) {
    throw new Error(
      `依赖端口等待超时（MySQL:${mysqlPort}=${mysqlOk ? 'OK' : '超时'}, Redis:${redisPort}=${redisOk ? 'OK' : '超时'}），请检查 deploy/dev 容器日志。`
    )
  }

  logTag('deps', ANSI.yellow, `MySQL(:${mysqlPort}) 与 Redis(:${redisPort}) 已全部就绪`)
}

function printReadyBanner(serviceKeys) {
  const lines = ['', `${ANSI.bold}${ANSI.green}========== 服务已全部就绪 ==========${ANSI.reset}`]
  for (const key of serviceKeys) {
    const svc = SERVICES[key]
    lines.push(`  ${svc.color}${ANSI.bold}${svc.label.padEnd(4, ' ')}${ANSI.reset}  ${svc.url}`)
    if (svc.docUrl) {
      lines.push(`  ${ANSI.dim}文档${ANSI.reset}    ${svc.docUrl}`)
    }
  }
  if (serviceKeys.includes('boot')) {
    lines.push(`  ${ANSI.dim}默认登录: 租户 jsh / 用户 admin / 密码 123456${ANSI.reset}`)
  }
  lines.push(`${ANSI.dim}按 Ctrl+C 可一键停止本次启动的全部应用服务（保留 MySQL/Redis 运行）${ANSI.reset}`, '')
  process.stdout.write(`${lines.join('\n')}\n`)
}

async function main() {
  let opts
  try {
    opts = parseArgs(process.argv.slice(2))
  } catch (err) {
    logTag('dev', ANSI.red, err.message, process.stderr)
    process.exit(1)
  }

  if (opts.help) {
    printHelp()
    process.exit(0)
  }

  const abortController = new AbortController()
  const runningChildren = []
  const prefixers = []
  let shuttingDown = false

  async function shutdown(exitCode, reason) {
    if (shuttingDown) {
      return
    }
    shuttingDown = true
    abortController.abort()

    if (reason) {
      logTag('dev', ANSI.yellow, reason)
    }

    for (const p of prefixers) {
      p.flush()
    }

    await Promise.all(runningChildren.map((child) => killProcessTree(child)))
    process.exit(exitCode)
  }

  process.on('SIGINT', () => {
    void shutdown(0, '收到 Ctrl+C，正在停止全部应用服务...')
  })
  process.on('SIGTERM', () => {
    void shutdown(0, '收到终止信号，正在停止全部应用服务...')
  })

  try {
    if (opts.depsOnly || (opts.services.includes('boot') && !opts.noDeps)) {
      await ensureLocalDeps(ROOT_DIR, abortController.signal)
      if (opts.depsOnly) {
        process.exit(0)
      }
    }

    const missingModules = checkNodeModules(ROOT_DIR, opts.services)
    if (missingModules.length > 0) {
      for (const item of missingModules) {
        logTag('dev', ANSI.red, item, process.stderr)
      }
      logTag('dev', ANSI.yellow, '请先执行 npm run install:all 安装前端依赖后重试。', process.stderr)
      process.exit(1)
    }

    const occupiedPorts = await checkPortsAvailable(opts.services)
    if (occupiedPorts.length > 0) {
      for (const item of occupiedPorts) {
        logTag(
          'dev',
          ANSI.red,
          `${item.label} 目标端口 :${item.port} 已被占用，请先释放端口后再启动（可用 lsof -i :${item.port} 查看）。`,
          process.stderr
        )
      }
      process.exit(1)
    }

    const tagWidth = Math.max(...opts.services.map((k) => k.length))

    for (const key of opts.services) {
      const svc = SERVICES[key]
      const { cmd, args } = svc.buildCommand({ profile: opts.profile })
      const cwd = path.join(ROOT_DIR, svc.dir)
      const paddedTag = key.padEnd(tagWidth, ' ')
      const prefix = `${svc.color}${ANSI.bold}[${paddedTag}]${ANSI.reset} `

      logTag(key, svc.color, `启动中: ${cmd} ${args.join(' ')} (${svc.dir})`)

      const child = spawn(cmd, args, {
        cwd,
        detached: !IS_WIN,
        shell: IS_WIN,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          FORCE_COLOR: process.env.FORCE_COLOR ?? '1'
        }
      })

      runningChildren.push(child)

      const outPrefixer = createLinePrefixer(prefix, (line) => process.stdout.write(line))
      const errPrefixer = createLinePrefixer(prefix, (line) => process.stderr.write(line))
      prefixers.push(outPrefixer, errPrefixer)

      child.stdout?.on('data', (chunk) => outPrefixer.push(chunk))
      child.stderr?.on('data', (chunk) => errPrefixer.push(chunk))

      child.once('error', (err) => {
        logTag(key, ANSI.red, `启动失败: ${err.message}`, process.stderr)
        void shutdown(1, `${svc.label} 启动失败，正在停止其它服务...`)
      })

      child.once('close', (code, signal) => {
        outPrefixer.flush()
        errPrefixer.flush()
        if (!shuttingDown) {
          const reason = signal
            ? `${svc.label} 收到信号 ${signal} 退出，正在停止其它服务...`
            : `${svc.label} 已退出（退出码 ${code ?? 1}），正在停止其它服务...`
          void shutdown(code && code !== 0 ? code : 1, reason)
        }
      })
    }

    const readyResults = await Promise.all(
      opts.services.map(async (key) => {
        const svc = SERVICES[key]
        const ok = await waitForPort(svc.port, {
          timeoutMs: svc.readyTimeoutMs,
          intervalMs: 500,
          signal: abortController.signal
        })
        return { svc, ok }
      })
    )

    if (!shuttingDown) {
      const failed = readyResults.filter((r) => !r.ok)
      if (failed.length === 0) {
        printReadyBanner(opts.services)
      } else {
        for (const { svc } of failed) {
          logTag(
            svc.key,
            ANSI.yellow,
            `端口 :${svc.port} 在预期时间内尚未就绪，服务仍在后台启动，请留意上方日志。`
          )
        }
      }
    }
  } catch (err) {
    logTag('dev', ANSI.red, err.message, process.stderr)
    await shutdown(1)
  }
}

void main()
