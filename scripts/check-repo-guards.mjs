#!/usr/bin/env node
/**
 * 仓库架构与约束静态守护脚本：将原先靠 AGENTS.md 文档约束的规则转为可执行检查
 * 用法: npm run check:repo
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_ROOT = path.resolve(__dirname, '..')

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'target') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, exts, out)
    } else if (!exts || exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full)
    }
  }
  return out
}

function relPath(rootDir, fullPath) {
  return path.relative(rootDir, fullPath).replace(/\\/g, '/')
}

/** 1. 禁止 Vue 2 / Antdv 1 / Element UI / viser-vue / vue.config.js 回归 */
export function checkNoLegacyVue2Stack(rootDir = DEFAULT_ROOT) {
  const errors = []
  for (const forbidden of ['jshERP-web/vue.config.js', 'jshERP-web-v3']) {
    if (fs.existsSync(path.join(rootDir, forbidden))) {
      errors.push(`禁止保留历史 Vue 2 路径: ${forbidden}`)
    }
  }

  const forbiddenDeps = new Set([
    'element-ui',
    'element-plus',
    'viser-vue',
    '@vue/cli-service',
    'vue-template-compiler'
  ])
  for (const pkgRel of ['jshERP-web/package.json', 'jshERP-h5/package.json']) {
    const pkgPath = path.join(rootDir, pkgRel)
    if (!fs.existsSync(pkgPath)) continue
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
    const allDeps = { ...pkg.dependencies, ...pkg.devDependencies }
    for (const dep of Object.keys(allDeps)) {
      if (forbiddenDeps.has(dep)) {
        errors.push(`${pkgRel} 引入了禁用依赖: ${dep}`)
      }
    }
  }

  const antipatterns = [
    { name: 'v-decorator (Antdv 1)', re: /\bv-decorator\b/ },
    { name: 'slot-scope (Vue 2)', re: /\bslot-scope\b/ },
    { name: ':visible.sync (Vue 2)', re: /:visible\.sync\b/ },
    { name: '<a-modal :visible= (Antdv 1, 应为 :open)', re: /<a-modal\b[^>]*:visible=/ },
    { name: '<a-drawer :visible= (Antdv 1, 应为 :open)', re: /<a-drawer\b[^>]*:visible=/ },
    { name: 'Vue.prototype (Vue 2)', re: /\bVue\.prototype\b/ },
    { name: 'viser-vue / element import', re: /from\s+['"](?:viser-vue|element-ui|element-plus)['"]/ }
  ]

  const webSrc = path.join(rootDir, 'jshERP-web/src')
  for (const file of walkFiles(webSrc, ['.vue', '.js'])) {
    const text = fs.readFileSync(file, 'utf8')
    for (const rule of antipatterns) {
      if (rule.re.test(text)) {
        errors.push(`${relPath(rootDir, file)} 包含禁止的旧写法: ${rule.name}`)
      }
    }
  }

  return errors
}

/** 2. 后端配置统一 YAML、JDK 版本与 .java-version 对齐、prod 禁止硬编码凭据 */
export function checkBootConfigAndJdk(rootDir = DEFAULT_ROOT) {
  const errors = []
  const resDir = path.join(rootDir, 'jshERP-boot/src/main/resources')
  if (fs.existsSync(resDir)) {
    for (const entry of fs.readdirSync(resDir)) {
      if (/^application.*\.properties$/i.test(entry)) {
        errors.push(`禁止使用 properties 配置，请统一 YAML: jshERP-boot/src/main/resources/${entry}`)
      }
    }
  }

  const pomPath = path.join(rootDir, 'jshERP-boot/pom.xml')
  const javaVerPath = path.join(rootDir, '.java-version')
  if (fs.existsSync(pomPath) && fs.existsSync(javaVerPath)) {
    const pom = fs.readFileSync(pomPath, 'utf8')
    const pomVer = pom.match(/<java\.version>\s*([^<\s]+)\s*<\/java\.version>/)?.[1]
    const dotVer = fs.readFileSync(javaVerPath, 'utf8').trim()
    if (pomVer && dotVer && pomVer !== dotVer) {
      errors.push(`.java-version (${dotVer}) 与 jshERP-boot/pom.xml java.version (${pomVer}) 不一致`)
    }
  }

  const prodYmlPath = path.join(resDir, 'application-prod.yml')
  if (fs.existsSync(prodYmlPath)) {
    const prodYml = fs.readFileSync(prodYmlPath, 'utf8')
    for (const key of ['${JSH_DB_URL}', '${JSH_DB_USERNAME}', '${JSH_DB_PASSWORD}', '${JSH_REDIS_HOST}', '${JSH_REDIS_PASSWORD}']) {
      if (!prodYml.includes(key)) {
        errors.push(`application-prod.yml 缺少强制环境变量占位符: ${key}`)
      }
    }
  }

  return errors
}

/** 3. Flyway 迁移脚本命名、版本号唯一性与 UTF-8 完整性 */
export function checkFlywayMigrations(rootDir = DEFAULT_ROOT) {
  const errors = []
  const migDir = path.join(rootDir, 'jshERP-boot/src/main/resources/db/migration')
  if (!fs.existsSync(migDir)) return errors

  const seenVersions = new Map()
  for (const file of fs.readdirSync(migDir).sort()) {
    if (!file.endsWith('.sql')) continue
    const match = file.match(/^V(\d+)__([A-Za-z0-9_]+)\.sql$/)
    if (!match) {
      errors.push(`Flyway 脚本命名不符合 V{n}__desc.sql 规范: ${file}`)
      continue
    }
    const ver = Number(match[1])
    if (seenVersions.has(ver)) {
      errors.push(`Flyway 版本号 V${ver} 重复: ${seenVersions.get(ver)} 与 ${file}`)
    } else {
      seenVersions.set(ver, file)
    }
    const content = fs.readFileSync(path.join(migDir, file), 'utf8')
    if (content.includes('\uFFFD')) {
      errors.push(`Flyway 脚本包含非法 UTF-8 替换字符 (U+FFFD): ${file}`)
    }
  }
  return errors
}

/** 4. 多租户表豁免一致性：无 tenant_id 的 jsh_* 表必须登记在 TenantConfig.java */
export function checkTenantExemptionSync(rootDir = DEFAULT_ROOT) {
  const errors = []
  const migDir = path.join(rootDir, 'jshERP-boot/src/main/resources/db/migration')
  const tcPath = path.join(rootDir, 'jshERP-boot/src/main/java/com/jsh/erp/config/TenantConfig.java')
  if (!fs.existsSync(migDir) || !fs.existsSync(tcPath)) return errors

  const tables = new Map()
  const sqlFiles = fs.readdirSync(migDir).filter((f) => /^V\d+__.*\.sql$/i.test(f)).sort((a, b) => {
    return Number(a.match(/^V(\d+)/)[1]) - Number(b.match(/^V(\d+)/)[1])
  })

  for (const file of sqlFiles) {
    const txt = fs.readFileSync(path.join(migDir, file), 'utf8')
    const createRe = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?(jsh_[a-z0-9_]+)`?\s*\(([\s\S]*?)\)\s*ENGINE/gi
    let m
    while ((m = createRe.exec(txt))) {
      const name = m[1].toLowerCase()
      const hasTenant = /\btenant_id\b/i.test(m[2])
      tables.set(name, { hasTenant, file })
    }
    const alterRe = /ALTER\s+TABLE\s+`?(jsh_[a-z0-9_]+)`?[^;]*\bADD\b[^;]*\btenant_id\b/gi
    while ((m = alterRe.exec(txt))) {
      const name = m[1].toLowerCase()
      if (tables.has(name)) {
        tables.set(name, { hasTenant: true, file: `${tables.get(name).file}+${file}` })
      }
    }
  }

  const tcText = fs.readFileSync(tcPath, 'utf8')
  const filterStart = tcText.indexOf('doTableFilter')
  const filterEnd = tcText.indexOf('sqlParserList.add', filterStart)
  const filterBlock = filterStart >= 0 ? tcText.slice(filterStart, filterEnd > filterStart ? filterEnd : undefined) : tcText
  const exemptTables = new Set([...filterBlock.matchAll(/"(jsh_[a-z0-9_]+)"/g)].map((m) => m[1].toLowerCase()))

  for (const [name, info] of [...tables.entries()].sort()) {
    if (!info.hasTenant && !exemptTables.has(name)) {
      errors.push(
        `表 ${name}（定义于 ${info.file}）不含 tenant_id 列，但未加入 TenantConfig.java doTableFilter 豁免列表`
      )
    }
  }
  for (const exempt of [...exemptTables].sort()) {
    if (tables.size > 0 && !tables.has(exempt)) {
      errors.push(`TenantConfig.java 豁免了不存在的表: ${exempt}`)
    }
  }

  return errors
}

/** 5. 静态 <legacy-icon type="..."> 与菜单 SQL icon 必须全部映射到 legacy-icon-asn.js */
export function checkLegacyIconsMapped(rootDir = DEFAULT_ROOT) {
  const errors = []
  const legacyPath = path.join(rootDir, 'jshERP-web/src/components/legacy/legacy-icon-asn.js')
  const webSrc = path.join(rootDir, 'jshERP-web/src')
  const migDir = path.join(rootDir, 'jshERP-boot/src/main/resources/db/migration')
  if (!fs.existsSync(legacyPath)) return errors

  const legacySrc = fs.readFileSync(legacyPath, 'utf8')
  const objStart = legacySrc.indexOf('export const outlinedIconAsn')
  const braceStart = legacySrc.indexOf('{', objStart)
  const objEnd = legacySrc.indexOf('export const filledIconAsn')
  const objPart = legacySrc.slice(braceStart + 1, objEnd > braceStart ? objEnd : undefined)
  const mapped = new Set([...objPart.matchAll(/['"]?([\w-]+)['"]?\s*:/g)].map((m) => m[1]))

  const normalize = (type) => String(type || '').trim().replace(/^icon-/, '').replace(/-o$/, '')

  const staticTagRe = /<legacy-icon\b[^>]*\s+type=["']([a-z0-9-]+)["']/g
  for (const file of walkFiles(webSrc, ['.vue', '.js'])) {
    const text = fs.readFileSync(file, 'utf8')
    let m
    while ((m = staticTagRe.exec(text))) {
      const icon = m[1]
      if (!mapped.has(icon) && !mapped.has(normalize(icon))) {
        errors.push(`${relPath(rootDir, file)} 使用了未映射的 legacy-icon="${icon}"（请运行 npm --prefix jshERP-web run generate:icons）`)
      }
    }
  }

  if (fs.existsSync(migDir)) {
    const setIconRe = /SET\s+`?icon`?\s*=\s*'([a-z0-9-]+)'/gi
    for (const file of fs.readdirSync(migDir).filter((f) => /^V\d+__.*\.sql$/i.test(f))) {
      const text = fs.readFileSync(path.join(migDir, file), 'utf8')
      let m
      while ((m = setIconRe.exec(text))) {
        const icon = m[1]
        if (!mapped.has(icon) && !mapped.has(normalize(icon))) {
          errors.push(`db/migration/${file} 设置了未映射的菜单图标 icon='${icon}'`)
        }
      }
    }
  }

  return errors
}

/** 6. 前端 .env.development API 路径与 vite.config.js 代理键同步 */
export function checkViteProxyMatchesEnv(rootDir = DEFAULT_ROOT) {
  const errors = []
  for (const mod of ['jshERP-web', 'jshERP-h5']) {
    const envPath = path.join(rootDir, mod, '.env.development')
    const vitePath = path.join(rootDir, mod, 'vite.config.js')
    if (!fs.existsSync(envPath) || !fs.existsSync(vitePath)) continue
    const envText = fs.readFileSync(envPath, 'utf8')
    const apiBase = envText.match(/^VITE_APP_API_BASE\s*=\s*(\S+)/m)?.[1]
    if (!apiBase) {
      errors.push(`${mod}/.env.development 缺少 VITE_APP_API_BASE`)
      continue
    }
    const viteText = fs.readFileSync(vitePath, 'utf8')
    if (!viteText.includes(`'${apiBase}'`) && !viteText.includes(`"${apiBase}"`)) {
      errors.push(`${mod}/vite.config.js 代理表缺少 .env.development 对应的 API 前缀 "${apiBase}"`)
    }
  }
  return errors
}

/** 7. 含 createTimeRange 的报表页必须使用 build*QueryParams 白名单构造器，防止 HTTP 400 */
export function checkReportQueryWhitelist(rootDir = DEFAULT_ROOT) {
  const errors = []
  const reportDir = path.join(rootDir, 'jshERP-web/src/views/report')
  if (!fs.existsSync(reportDir)) return errors
  for (const file of fs.readdirSync(reportDir).filter((f) => f.endsWith('.vue')).sort()) {
    const full = path.join(reportDir, file)
    const text = fs.readFileSync(full, 'utf8')
    if (text.includes('createTimeRange') && !/\bbuild[A-Z]\w*QueryParams\b/.test(text)) {
      errors.push(`jshERP-web/src/views/report/${file} 使用了 createTimeRange 但未调用 build*QueryParams 白名单构造器`)
    }
  }
  return errors
}

const MBG_STANDARD_METHODS = new Set([
  'countByExample',
  'deleteByExample',
  'deleteByPrimaryKey',
  'insert',
  'insertSelective',
  'selectByExample',
  'selectByExampleWithBLOBs',
  'selectByPrimaryKey',
  'updateByExampleSelective',
  'updateByExampleWithBLOBs',
  'updateByExample',
  'updateByPrimaryKeySelective',
  'updateByPrimaryKeyWithBLOBs',
  'updateByPrimaryKey'
])

// 历史遗留非 MBG 手写基础 Mapper（RuoYi 风格字典模块），后续新增模块禁止效仿
const LEGACY_NON_MBG_MAPPERS = new Set([
  'SysDictDataMapper.java',
  'SysDictTypeMapper.java'
])

function stripJavaAnnotations(src) {
  let out = ''
  let i = 0
  while (i < src.length) {
    if (src[i] === '@') {
      i++
      while (i < src.length && /[A-Za-z0-9_.$]/.test(src[i])) i++
      let j = i
      while (j < src.length && /\s/.test(src[j])) j++
      if (src[j] === '(') {
        let depth = 0
        i = j
        while (i < src.length) {
          if (src[i] === '(') depth++
          else if (src[i] === ')') {
            depth--
            if (depth === 0) {
              i++
              break
            }
          }
          i++
        }
      }
      out += ' '
    } else {
      out += src[i]
      i++
    }
  }
  return out
}

function extractInterfaceMethodNames(javaText) {
  const noComments = javaText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
  const match = noComments.match(/\binterface\s+\w+[^{]*\{([\s\S]*)\}/)
  if (!match) return []
  const body = stripJavaAnnotations(match[1])
  const methods = []
  for (const rawStmt of body.split(';')) {
    const stmt = rawStmt.trim()
    if (!stmt || !stmt.includes('(')) continue
    const beforeParen = stmt.slice(0, stmt.indexOf('(')).trim()
    const nameMatch = beforeParen.match(/([A-Za-z_]\w*)$/)
    if (nameMatch) {
      methods.push(nameMatch[1])
    }
  }
  return methods
}

/** 8. MyBatis 分层守护：*MapperEx.java 须有配套 XML，且禁止在基础 *Mapper.java 中添加非 MBG 自定义方法 */
export function checkMyBatisMapperConvention(rootDir = DEFAULT_ROOT) {
  const errors = []
  const mDir = path.join(rootDir, 'jshERP-boot/src/main/java/com/jsh/erp/datasource/mappers')
  const xDir = path.join(rootDir, 'jshERP-boot/src/main/resources/mapper_xml')
  if (!fs.existsSync(mDir) || !fs.existsSync(xDir)) return errors

  const javaFiles = fs.readdirSync(mDir).sort()

  for (const file of javaFiles.filter((f) => f.endsWith('MapperEx.java'))) {
    const stem = file.replace(/\.java$/, '')
    const xmlPath = path.join(xDir, `${stem}.xml`)
    if (!fs.existsSync(xmlPath)) {
      errors.push(`自定义 Mapper 缺少对应 XML: mapper_xml/${stem}.xml`)
      continue
    }
    const xml = fs.readFileSync(xmlPath, 'utf8')
    const expectedNs = `com.jsh.erp.datasource.mappers.${stem}`
    if (!xml.includes(`namespace="${expectedNs}"`)) {
      errors.push(`mapper_xml/${stem}.xml 的 namespace 与 ${expectedNs} 不匹配`)
    }
  }

  for (const file of javaFiles.filter((f) => f.endsWith('Mapper.java') && !f.endsWith('MapperEx.java'))) {
    if (LEGACY_NON_MBG_MAPPERS.has(file)) continue
    const text = fs.readFileSync(path.join(mDir, file), 'utf8')
    const customMethods = extractInterfaceMethodNames(text).filter((fn) => !MBG_STANDARD_METHODS.has(fn))
    if (customMethods.length > 0) {
      const stem = file.replace(/\.java$/, '')
      errors.push(
        `mappers/${file} 包含非 MBG 自定义方法 [${customMethods.join(', ')}]（请移至 ${stem}Ex.java 与 mapper_xml/${stem}Ex.xml）`
      )
    }
  }
  return errors
}

/** 9. 禁止在 .claude/ 或 .cursor/ 中提交本机绝对路径或命令行明文密码 */
export function checkNoLeakedLocalAgentConfig(rootDir = DEFAULT_ROOT) {
  const errors = []
  const claudeSettings = path.join(rootDir, '.claude/settings.json')
  if (fs.existsSync(claudeSettings)) {
    const text = fs.readFileSync(claudeSettings, 'utf8')
    if (/(?:[A-Z]:\\\\|\/c\/Users\/|mysql\.exe|-proot\b|-p123456\b)/i.test(text)) {
      errors.push('.claude/settings.json 包含本机绝对路径或明文数据库密码，请勿提交到仓库')
    }
  }
  return errors
}

/** 10. 调用既有 jshERP-web 列配置检查脚本 */
export function checkWebColumns(rootDir = DEFAULT_ROOT) {
  const scriptPath = path.join(rootDir, 'jshERP-web/scripts/check-column-config.js')
  if (!fs.existsSync(scriptPath)) return []
  const res = spawnSync(process.execPath, [scriptPath], {
    cwd: path.join(rootDir, 'jshERP-web'),
    encoding: 'utf8'
  })
  if (res.status !== 0) {
    return [`check-column-config.js 失败:\n${(res.stderr || res.stdout || '').trim()}`]
  }
  return []
}

export function runAllGuards(rootDir = DEFAULT_ROOT) {
  const suites = [
    ['no-legacy-vue2-stack', checkNoLegacyVue2Stack],
    ['boot-config-and-jdk', checkBootConfigAndJdk],
    ['flyway-migrations', checkFlywayMigrations],
    ['tenant-exemption-sync', checkTenantExemptionSync],
    ['legacy-icons-mapped', checkLegacyIconsMapped],
    ['vite-proxy-env-sync', checkViteProxyMatchesEnv],
    ['report-query-whitelist', checkReportQueryWhitelist],
    ['mybatis-mapper-ex', checkMyBatisMapperConvention],
    ['no-leaked-agent-config', checkNoLeakedLocalAgentConfig],
    ['web-column-config', checkWebColumns]
  ]

  const allErrors = []
  for (const [name, fn] of suites) {
    const errs = fn(rootDir)
    for (const msg of errs) {
      allErrors.push(`[${name}] ${msg}`)
    }
  }
  return { suites: suites.length, errors: allErrors }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { suites, errors } = runAllGuards(DEFAULT_ROOT)
  if (errors.length > 0) {
    console.error(`check:repo 发现 ${errors.length} 项违规:`)
    for (const err of errors) {
      console.error(`  - ${err}`)
    }
    process.exit(1)
  }
  console.log(`check:repo: PASS (${suites}/${suites} guards passed, 0 violations)`)
}
