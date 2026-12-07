const fs = require('fs')
const path = require('path')

const asnDir = path.join(__dirname, '../node_modules/@ant-design/icons-svg/es/asn')
const srcDir = path.join(__dirname, '../src')
const vuePath = path.join(srcDir, 'views/system/modules/icon/Icons.vue')
const legacyPath = path.join(srcDir, 'components/legacy/legacy-icon-asn.js')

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

function normalizeIconType (type) {
  return String(type || '')
    .trim()
    .replace(/^icon-/, '')
    .replace(/-o$/, '')
}

function toAsn (kebab) {
  return kebab.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') + 'Outlined'
}

const legacySrc = fs.readFileSync(legacyPath, 'utf8')
const mapped = new Set()
const keyRe = /['"]?([\w-]+)['"]?\s*:/g
const objStart = legacySrc.indexOf('export const outlinedIconAsn')
const braceStart = legacySrc.indexOf('{', objStart)
const objEnd = legacySrc.indexOf('export const filledIconAsn')
const objPart = legacySrc.slice(braceStart + 1, objEnd > braceStart ? objEnd : undefined)
let km
while ((km = keyRe.exec(objPart))) {
  mapped.add(km[1])
}

const asnFiles = new Set(fs.readdirSync(asnDir).map((f) => f.replace('.js', '')))
const missing = []

// 1. Check Icons.vue icons that have an ASN available
const src = fs.readFileSync(vuePath, 'utf8')
const re = /const \w+Icons = \[([^\]]+)\]/g
let m
while ((m = re.exec(src))) {
  m[1].split(',').forEach((part) => {
    const icon = part.trim().replace(/['"]/g, '')
    if (!icon || mapped.has(icon) || mapped.has(normalizeIconType(icon))) return
    const asn = toAsn(icon)
    if (asnFiles.has(asn)) missing.push({ source: 'Icons.vue', icon, asn })
  })
}

// 2. Check all static <legacy-icon type="..." /> usages in src (exclude :type="...")
const staticTagRe = /<legacy-icon\b[^>]*\s+type=["']([a-z0-9-]+)["']/g
for (const file of walkFiles(srcDir, ['.vue', '.js'])) {
  const text = fs.readFileSync(file, 'utf8')
  let sm
  while ((sm = staticTagRe.exec(text))) {
    const icon = sm[1]
    if (!mapped.has(icon) && !mapped.has(normalizeIconType(icon))) {
      missing.push({
        source: path.relative(path.join(__dirname, '..'), file).replace(/\\/g, '/'),
        icon,
        asn: toAsn(icon)
      })
    }
  }
}

if (missing.length > 0) {
  console.error(`Unmapped legacy icons (${missing.length}):`)
  for (const item of missing) {
    console.error(`  ${item.source}: "${item.icon}" -> ${item.asn} (run: npm --prefix jshERP-web run generate:icons)`)
  }
  process.exit(1)
}

console.log(`check-icon-asn: OK (${mapped.size} mapped icons, 0 missing)`)
