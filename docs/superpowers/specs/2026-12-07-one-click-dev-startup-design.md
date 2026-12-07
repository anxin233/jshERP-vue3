# 一键启动本地前后端服务设计

- 日期：2026-12-07
- 变更规模：小型改动
- 分支：`dev`

## 1. 目标与意图

让开发者在项目根目录通过 `npm run dev` 一键启动本地开发所需的前后端服务（行为与平时启动前端一致），免去手动多开终端分别启动数据库依赖、Spring Boot 后端和 Vite 前端的繁琐步骤。

- **目标**：根目录一条命令拉起 MySQL/Redis 依赖检查 + Spring Boot 后端（`:9999`，带 `local` profile）+ 前端开发服务（PC `:3000` / 可选 H5 `:3001`），日志带彩色服务前缀，`Ctrl+C` 一键干净退出所有应用子进程。
- **非目标**：不改动现有生产 Docker 部署，不将仓库改造为 npm workspaces，不合并或改动 `jshERP-web` / `jshERP-h5` 各自的依赖锁文件。
- **反目标（需避免）**：根目录被迫执行 `npm install` 引入多余 `node_modules`；`Ctrl+C` 后 `mvn spring-boot:run` 留下孤儿 Java 进程占用 `9999` 端口；前端缺依赖或端口冲突时报错晦涩。

## 2. 约束条件

- 后端 [jshERP-boot](../../../jshERP-boot) 为 Spring Boot 2.7 / JDK 11，本地必须携带 `-Dspring-boot.run.profiles=local`（关闭历史 baseline 的 Flyway checksum 校验，并连接 `deploy/dev` 本地库）。
- 本地开发依赖在 [deploy/dev/docker-compose.yml](../../../deploy/dev/docker-compose.yml)（MySQL 8 `:3306` + Redis 6 `:6379`，macOS 常用 Colima）。
- PC 端 [jshERP-web](../../../jshERP-web) 监听 `:3000`（`/erp/`），H5 端 [jshERP-h5](../../../jshERP-h5) 监听 `:3001`（`/`），均代理到 `localhost:9999`。
- 本机运行环境已有 Node 20+、JDK 11、Maven 3、Docker / Colima。

## 3. 备选方案与选型

1. **方案 A：根目录 `package.json` + 零依赖 Node 脚本 `scripts/dev.mjs`（已选定）**
   - 根目录零外部 npm 依赖、无需 `npm install`；跨平台支持 TCP 端口探测、按需拉起 Docker 依赖、彩色日志前缀及按进程组清理 `mvn`/Java 子进程树。
2. **方案 B：根目录引入 `concurrently`**
   - 需在根目录执行 `npm install` 产生 `node_modules` 与锁文件；难以干净终止 `mvn spring-boot:run` 派生的 Java 进程；不支持内置 Docker 依赖探测与前置防呆。
3. **方案 C：纯 Shell 脚本（`scripts/dev.sh`）**
   - 无法跨 Windows 使用，日志前缀、并发端口轮询和进程组清理维护成本高。

## 4. 详细设计

### 4.1 根目录 `package.json` 分级命令

```json
{
  "name": "jsh-erp-workspace",
  "private": true,
  "scripts": {
    "dev": "node scripts/dev.mjs --services=boot,web",
    "dev:all": "node scripts/dev.mjs --services=boot,web,h5",
    "dev:no-deps": "node scripts/dev.mjs --services=boot,web --no-deps",
    "dev:boot": "node scripts/dev.mjs --services=boot",
    "dev:web": "node scripts/dev.mjs --services=web",
    "dev:h5": "node scripts/dev.mjs --services=h5",
    "deps:up": "node scripts/dev.mjs --deps-only",
    "deps:down": "docker compose -f deploy/dev/docker-compose.yml down",
    "install:all": "npm --prefix jshERP-web install && npm --prefix jshERP-h5 install"
  }
}
```

### 4.2 `scripts/dev.mjs` 核心流程（设计默认决策）

1. **参数解析**：支持 `--services=boot,web,h5`、`--no-deps`、`--deps-only`、`--profile=<name>`（默认 `local`）、`--help`。
2. **前置依赖检查**（仅当包含 `boot` 且未传 `--no-deps`，或 `--deps-only` 时）：
   - 读取 `deploy/dev/.env`（若存在）获取 `MYSQL_PORT`（默认 `3306`）和 `REDIS_PORT`（默认 `6379`）。
   - TCP 探测两个端口；若均已监听，直接跳过 Docker 启动。
   - 若任一端口未通：检测 `docker info`；若守护进程未运行且本机存在 `colima`，先执行 `colima start`；再在 `deploy/dev` 执行 `docker compose up -d --wait` 并复检 TCP 端口就绪。
3. **前置防呆**：
   - 若启动 `web` 或 `h5`，检查对应目录 `node_modules` 是否存在，缺失则直接给出 `npm run install:all` 提示并退出。
   - 启动前检查本次目标端口（`boot:9999`、`web:3000`、`h5:3001`）是否已被占用，若已占用则明确提示端口和排查建议后退出。
4. **并行启动与日志输出**：
   - `boot`：`mvn spring-boot:run -Dspring-boot.run.profiles=<profile>`（`cwd: jshERP-boot`）
   - `web`：`npm run serve`（`cwd: jshERP-web`）
   - `h5`：`npm run dev`（`cwd: jshERP-h5`）
   - 按行缓冲 stdout/stderr，输出统一带 ANSI 彩色标签（`[boot]` 青色、`[web]` 绿色、`[h5]` 紫色、`[deps]` 黄色）。
   - 并行轮询各服务端口就绪后，打印一次汇总访问地址横幅（PC 端、H5 端、后端与 Swagger `/doc.html`）。
5. **优雅退出与进程树清理**：
   - Unix 下以 `detached: true` 启动子进程，收到 `SIGINT`/`SIGTERM` 或任一主服务非零退出时，向 `-pid` 进程组发送 `SIGTERM`（超时 5s 升级 `SIGKILL`）；Windows 下使用 `taskkill /pid <pid> /t /f`。
   - 仅停止应用子进程，保留 Docker 中的 MySQL/Redis 容器运行以便下次快速启动。

### 4.3 文档同步

- 更新根目录 [AGENTS.md](../../../AGENTS.md) 的常用命令章节，补充根目录一键启动命令与说明。
