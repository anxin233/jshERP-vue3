/**
 * 从 Icons.vue、全局静态 <legacy-icon type="..."> 及 Flyway 菜单 SQL + 手工别名生成 legacy-icon-asn.js
 * 运行: node scripts/generate-legacy-icon-asn.js
 */
const fs = require('fs')
const path = require('path')

const asnDir = path.join(__dirname, '../node_modules/@ant-design/icons-svg/es/asn')
const srcDir = path.join(__dirname, '../src')
const vuePath = path.join(srcDir, 'views/system/modules/icon/Icons.vue')
const migrationDir = path.join(__dirname, '../../jshERP-boot/src/main/resources/db/migration')
const outPath = path.join(srcDir, 'components/legacy/legacy-icon-asn.js')

function walkFiles (dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(full, exts, out)
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full)
    }
  }
  return out
}

const iconNames = new Set()

// 1. Icons.vue 列表
const src = fs.readFileSync(vuePath, 'utf8')
const re = /const \w+Icons = \[([^\]]+)\]/g
let m
while ((m = re.exec(src))) {
  m[1].split(',').forEach((part) => {
    const name = part.trim().replace(/['"]/g, '')
    if (name) iconNames.add(name)
  })
}

// 2. 全量静态 <legacy-icon type="..." /> 引用（排除动态绑定 :type="..."）
const staticTagRe = /<legacy-icon\b[^>]*\s+type=["']([a-z0-9-]+)["']/g
for (const file of walkFiles(srcDir, ['.vue', '.js'])) {
  const text = fs.readFileSync(file, 'utf8')
  let sm
  while ((sm = staticTagRe.exec(text))) {
    iconNames.add(sm[1])
  }
}

// 3. Flyway 菜单 SQL 中的 icon 字段
if (fs.existsSync(migrationDir)) {
  const setIconRe = /SET\s+`?icon`?\s*=\s*'([a-z0-9-]+)'/gi
  for (const file of fs.readdirSync(migrationDir).filter((f) => /^V\d+__.*\.sql$/i.test(f))) {
    const text = fs.readFileSync(path.join(migrationDir, file), 'utf8')
    let im
    while ((im = setIconRe.exec(text))) {
      iconNames.add(im[1])
    }
  }
}

/** 旧版 type 别名（无独立 ASN 或语义映射） */
const aliases = {
  home: 'DashboardOutlined',
  present: 'DashboardOutlined',
  'info-circle-o': 'InfoCircleOutlined',
  'pay-circle': 'PayCircleOutlined',
  'down-circle-o': 'DownCircleOutlined',
  'up-circle-o': 'UpCircleOutlined',
  'left-circle-o': 'LeftCircleOutlined',
  'right-circle-o': 'RightCircleOutlined',
  'play-circle-o': 'PlayCircleOutlined',
  'up-square-o': 'UpSquareOutlined',
  'down-square-o': 'DownSquareOutlined',
  'left-square-o': 'LeftSquareOutlined',
  'right-square-o': 'RightSquareOutlined'
}

function kebabToAsnName (kebab) {
  return kebab.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') + 'Outlined'
}

const asnFiles = new Set(fs.readdirSync(asnDir).map((f) => f.replace('.js', '')))

/** key -> ASN component export name */
const keyToAsn = new Map()

for (const icon of iconNames) {
  if (aliases[icon]) {
    keyToAsn.set(icon, aliases[icon])
    continue
  }
  const asn = kebabToAsnName(icon)
  if (asnFiles.has(asn)) {
    keyToAsn.set(icon, asn)
  }
}

for (const [key, asn] of Object.entries(aliases)) {
  if (!keyToAsn.has(key) && asnFiles.has(asn)) {
    keyToAsn.set(key, asn)
  }
}

const usedAsn = new Set(keyToAsn.values())
const importLines = [...usedAsn].sort().map(
  (name) => `import ${name} from '@ant-design/icons-svg/es/asn/${name}'`
)
importLines.push("import CloudFilled from '@ant-design/icons-svg/es/asn/CloudFilled'")

const mapEntries = [...keyToAsn.entries()]
  .sort((a, b) => a[0].localeCompare(b[0]))
  .map(([key, asn]) => {
    const k = /^[a-z][a-z0-9-]*$/.test(key) && !key.includes('-') ? key : `'${key}'`
    return `  ${k}: ${asn}`
  })

const content = `/**
 * 旧 type 到 @ant-design/icons-svg 定义的映射（绕过 icons-vue Outlined 组件在 compat 下丢 prop）
 * 由 scripts/generate-legacy-icon-asn.js 根据 Icons.vue、模板静态引用与菜单 SQL 自动生成，勿手改后又被覆盖。
 * 重新生成: npm run generate:icons
 */
${importLines.join('\n')}

export const outlinedIconAsn = {
${mapEntries.join(',\n')}
}

export const filledIconAsn = {
  cloud: CloudFilled
}

export function normalizeIconType(type) {
  return String(type || '')
    .trim()
    .replace(/^icon-/, '')
    .replace(/-o$/, '')
}

export function resolveIconAsn(type, theme) {
  const normalizedType = normalizeIconType(type)
  if (theme === 'filled' && filledIconAsn[normalizedType]) {
    return filledIconAsn[normalizedType]
  }
  return outlinedIconAsn[normalizedType] || null
}
`

fs.writeFileSync(outPath, content, 'utf8')
console.log('Wrote', outPath)
console.log('Mapped icons:', keyToAsn.size)
const unmapped = [...iconNames].filter((i) => !keyToAsn.has(i))
if (unmapped.length) {
  console.log('Entries without ASN (' + unmapped.length + '):', unmapped.slice(0, 20).join(', '), unmapped.length > 20 ? '...' : '')
}
