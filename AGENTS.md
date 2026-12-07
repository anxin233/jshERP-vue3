# AGENTS.md

jshERP（管伊佳 ERP）：Spring Boot 2.7 / JDK 11 后端（`jshERP-boot`）+ Vue 3 / Ant Design Vue 4 / Vite PC 端（`jshERP-web`）+ Vue 3 / Vant 4 H5 端（`jshERP-h5`）。

## 不可从静态代码直接推导的约定

- **认证机制**：使用 Redis 会话 token（非 JWT），请求头 `X-Access-Token` 格式为 `UUID_tenantId`；未登录访问受保护接口由 `LogCostFilter` 返回 HTTP 500 且正文为 `loginOut`。
- **多租户自动注入**：`TenantConfig` 会自动为 SQL 注入 `tenant_id`；任何不含 `tenant_id` 列的系统级新表（或需在 SQL 中自管租户的表）必须加入 `TenantConfig.java` 的 `doTableFilter` 豁免列表。
- **Flyway 不可变原则**：数据库变更只能追加 `db/migration/V{n}__*.sql`，禁止修改已应用的历史迁移；本机启动后端必须带 `local` profile（关闭老库 baseline 的 checksum 校验）。
- **MyBatis 分层**：`*Mapper.java` 为 generator 产物勿手改，自定义 SQL 统一写 `*MapperEx.java` + `resources/mapper_xml/*MapperEx.xml`。
- **前端风格与范围**：`jshERP-web` 存量页面沿用 Options API + Mixin + Vuex，新代码与邻近文件保持一致，不顺手重构或全量修 ESLint 存量错误。
- **报表查询白名单**：含日期范围的报表/对账页面必须通过 `jshERP-web/src/utils/reportQueryParams.js`（由 `util.js` 导出）的 `build*QueryParams` 白名单传参，新增筛选字段需同步白名单，否则后端报 HTTP 400。
- **图标映射**：`<legacy-icon type="..." />` 使用旧版 kebab-case 名称，新增未映射图标后运行 `npm --prefix jshERP-web run generate:icons`。

## 验证命令

- `npm test`（仓库架构守护 + 单元测试）
- `npm --prefix jshERP-web run build` / `npm --prefix jshERP-h5 run build`
- `mvn -f jshERP-boot/pom.xml test -B`
