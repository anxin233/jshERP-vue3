import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  checkNoLegacyVue2Stack,
  checkBootConfigAndJdk,
  checkFlywayMigrations,
  checkTenantExemptionSync,
  checkLegacyIconsMapped,
  checkViteProxyMatchesEnv,
  checkReportQueryWhitelist,
  checkMyBatisMapperConvention,
  checkNoLeakedLocalAgentConfig,
  runAllGuards
} from './check-repo-guards.mjs'
import {
  filterObj,
  buildBuySaleReportQueryParams,
  buildInOutStockQueryParams,
  buildInOutDetailQueryParams,
  buildAllocationDetailQueryParams,
  buildInOutMaterialCountQueryParams,
  buildStatementAccountQueryParams,
  buildLogListQueryParams
} from '../jshERP-web/src/utils/reportQueryParams.js'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jsh-guards-'))
  try {
    fn(dir)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

function writeFile(dir, rel, content) {
  const full = path.join(dir, rel)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, content, 'utf8')
}

test('all repo guards pass cleanly on the live repository', () => {
  const { suites, errors } = runAllGuards(REPO_ROOT)
  assert.equal(suites, 10)
  assert.deepEqual(errors, [])
})

test('checkNoLegacyVue2Stack catches vue.config.js, forbidden deps, and Vue2/Antdv1 syntax', () => {
  withTempDir((dir) => {
    writeFile(dir, 'jshERP-web/vue.config.js', 'module.exports = {}')
    writeFile(dir, 'jshERP-web/package.json', JSON.stringify({ dependencies: { 'viser-vue': '^2.0.0' } }))
    writeFile(dir, 'jshERP-web/src/views/Bad.vue', '<template><a-modal :visible="open"><span slot-scope="t" v-decorator="[\'x\']"/></a-modal></template>')
    const errs = checkNoLegacyVue2Stack(dir)
    assert.ok(errs.some((e) => e.includes('vue.config.js')))
    assert.ok(errs.some((e) => e.includes('viser-vue')))
    assert.ok(errs.some((e) => e.includes('v-decorator')))
    assert.ok(errs.some((e) => e.includes('slot-scope')))
    assert.ok(errs.some((e) => e.includes(':visible=')))
  })
})

test('checkTenantExemptionSync catches non-tenant table missing from TenantConfig and stale exemptions', () => {
  withTempDir((dir) => {
    writeFile(
      dir,
      'jshERP-boot/src/main/resources/db/migration/V1__init.sql',
      'CREATE TABLE `jsh_global_cfg` (`id` bigint NOT NULL) ENGINE=InnoDB;\nCREATE TABLE `jsh_order` (`id` bigint NOT NULL, `tenant_id` bigint) ENGINE=InnoDB;'
    )
    writeFile(
      dir,
      'jshERP-boot/src/main/java/com/jsh/erp/config/TenantConfig.java',
      'public boolean doTableFilter(String tableName) { if ("jsh_ghost_table".equals(tableName)) return true; return false; } sqlParserList.add(x);'
    )
    const errs = checkTenantExemptionSync(dir)
    assert.ok(errs.some((e) => e.includes('jsh_global_cfg')))
    assert.ok(errs.some((e) => e.includes('jsh_ghost_table')))
  })
})

test('checkLegacyIconsMapped catches unmapped static <legacy-icon> and SQL icons, ignores :type bindings', () => {
  withTempDir((dir) => {
    writeFile(
      dir,
      'jshERP-web/src/components/legacy/legacy-icon-asn.js',
      'export const outlinedIconAsn = {\n  home: DashboardOutlined\n}\nexport const filledIconAsn = {}\n'
    )
    writeFile(
      dir,
      'jshERP-web/src/views/Demo.vue',
      '<template><legacy-icon :type="dynamicIcon" /><legacy-icon type="home" /><legacy-icon type="missing-icon" /></template>'
    )
    writeFile(
      dir,
      'jshERP-boot/src/main/resources/db/migration/V2__menu.sql',
      "UPDATE jsh_function SET icon = 'missing-sql-icon' WHERE id = 1;"
    )
    const errs = checkLegacyIconsMapped(dir)
    assert.equal(errs.length, 2)
    assert.ok(errs.some((e) => e.includes('missing-icon')))
    assert.ok(errs.some((e) => e.includes('missing-sql-icon')))
  })
})

test('checkBootConfigAndJdk, checkFlywayMigrations, checkViteProxyMatchesEnv, checkReportQueryWhitelist, checkMyBatisMapperConvention, checkNoLeakedLocalAgentConfig catch violations', () => {
  withTempDir((dir) => {
    writeFile(dir, 'jshERP-boot/src/main/resources/application.properties', 'server.port=9999')
    writeFile(dir, 'jshERP-boot/pom.xml', '<project><properties><java.version>17</java.version></properties></project>')
    writeFile(dir, '.java-version', '11')
    writeFile(dir, 'jshERP-boot/src/main/resources/application-prod.yml', 'spring:\n  datasource:\n    password: hardcoded')
    assert.ok(checkBootConfigAndJdk(dir).length >= 3)

    writeFile(dir, 'jshERP-boot/src/main/resources/db/migration/bad_name.sql', 'SELECT 1;')
    writeFile(dir, 'jshERP-boot/src/main/resources/db/migration/V1__a.sql', 'SELECT 1;')
    writeFile(dir, 'jshERP-boot/src/main/resources/db/migration/V1__b.sql', 'SELECT 1;')
    assert.equal(checkFlywayMigrations(dir).length, 2)

    writeFile(dir, 'jshERP-web/.env.development', 'VITE_APP_API_BASE=/custom/api\n')
    writeFile(dir, 'jshERP-web/vite.config.js', "export default { server: { proxy: { '/erp/jshERP-boot': {} } } }")
    assert.equal(checkViteProxyMatchesEnv(dir).length, 1)

    writeFile(dir, 'jshERP-web/src/views/report/BadReport.vue', '<script>export default { data(){ return { queryParam: { createTimeRange: [] } } } }</script>')
    assert.equal(checkReportQueryWhitelist(dir).length, 1)

    writeFile(dir, 'jshERP-boot/src/main/java/com/jsh/erp/datasource/mappers/FooMapperEx.java', 'public interface FooMapperEx {}')
    writeFile(dir, 'jshERP-boot/src/main/resources/mapper_xml/.keep', '')
    assert.equal(checkMyBatisMapperConvention(dir).length, 1)

    writeFile(dir, '.claude/settings.json', '{"permissions":{"allow":["Bash(mysql -uroot -proot)"]}}')
    assert.equal(checkNoLeakedLocalAgentConfig(dir).length, 1)
  })
})

test('reportQueryParams builders strip createTimeRange/field and coerce pagination/hasDebt safely', () => {
  const dirty = {
    materialParam: 'SKU1',
    beginTime: '2026-01-01',
    endTime: '2026-01-31',
    createTimeRange: ['2026-01-01', '2026-01-31'],
    field: 'id,name',
    organId: 10,
    hasDebt: '1',
    operation: '登录'
  }
  const page = { current: 2, pageSize: 11 }

  const buySale = buildBuySaleReportQueryParams(dirty, page)
  assert.equal('createTimeRange' in buySale, false)
  assert.equal('field' in buySale, false)
  assert.equal(buySale.pageSize, 10)

  const stock = buildInOutStockQueryParams(dirty, page, [1, 2])
  assert.equal(stock.depotIds, '1,2')
  assert.equal('createTimeRange' in stock, false)

  const detail = buildInOutDetailQueryParams(dirty, page, { column: 'operTime', order: 'asc' })
  assert.equal(detail.column, 'operTime')
  assert.equal(detail.order, 'asc')
  assert.equal('field' in detail, false)

  const alloc = buildAllocationDetailQueryParams(dirty, page, {})
  assert.equal(alloc.subType, '调拨')

  const count = buildInOutMaterialCountQueryParams(dirty, page, {})
  assert.equal(count.column, 'createTime')

  const stmt = buildStatementAccountQueryParams(dirty, page)
  assert.equal(stmt.hasDebt, 1)
  assert.equal('createTimeRange' in stmt, false)

  const logParams = buildLogListQueryParams(dirty, page)
  assert.equal(logParams.pageSize, 11)
  const parsedSearch = JSON.parse(logParams.search)
  assert.equal(parsedSearch.operation, '登录')
  assert.equal('createTimeRange' in parsedSearch, false)
})

test('checkMyBatisMapperConvention forbids non-MBG custom methods in base *Mapper.java while allowing MBG and legacy allowlist', () => {
  withTempDir((dir) => {
    writeFile(dir, 'jshERP-boot/src/main/resources/mapper_xml/.keep', '')
    writeFile(
      dir,
      'jshERP-boot/src/main/java/com/jsh/erp/datasource/mappers/GoodMapper.java',
      'public interface GoodMapper {\n  long countByExample(Object ex);\n  int insertSelective(Object rec);\n  int updateByPrimaryKeySelective(@Param("r") Object r);\n}'
    )
    writeFile(
      dir,
      'jshERP-boot/src/main/java/com/jsh/erp/datasource/mappers/SysDictDataMapper.java',
      'public interface SysDictDataMapper { List<Object> selectDictDataList(Object x); }'
    )
    writeFile(
      dir,
      'jshERP-boot/src/main/java/com/jsh/erp/datasource/mappers/SysNoticeMapper.java',
      'public interface SysNoticeMapper {\n  int insert(Object rec);\n  @Select("SELECT count(*) FROM jsh_sys_notice")\n  List<SysNotice> selectActiveList(@Param("enabled") Boolean enabled);\n}'
    )
    const errs = checkMyBatisMapperConvention(dir)
    assert.equal(errs.length, 1)
    assert.ok(errs[0].includes('SysNoticeMapper.java'))
    assert.ok(errs[0].includes('selectActiveList'))
  })
})

test('filterObj and reportQueryParams trim strings and drop whitespace-only optional fields while preserving 0/false', () => {
  const cleaned = filterObj({
    mfrs: '  华为  ',
    blankOnly: '   \t ',
    empty: '',
    nil: null,
    undef: undefined,
    zero: 0,
    flag: false
  })
  assert.deepEqual(cleaned, { mfrs: '华为', zero: 0, flag: false })

  const buySaleBlank = buildBuySaleReportQueryParams(
    { materialParam: '   ', mpList: '   ', beginTime: '2026-01-01', endTime: '2026-01-31' },
    { current: 1, pageSize: 11 }
  )
  assert.equal(buySaleBlank.materialParam, '')
  assert.equal('mpList' in buySaleBlank, false)

  const buySaleTrimmed = buildBuySaleReportQueryParams(
    { materialParam: '  SKU1  ', mpList: '  m1,m2  ', beginTime: '2026-01-01', endTime: '2026-01-31' },
    { current: 1, pageSize: 11 }
  )
  assert.equal(buySaleTrimmed.materialParam, 'SKU1')
  assert.equal(buySaleTrimmed.mpList, 'm1,m2')
})
