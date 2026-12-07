<template>
  <div class="home">
    <van-nav-bar title="首页" />

    <div class="home__cards">
      <div
        v-for="card in CARDS"
        :key="card.key"
        class="home__card"
        :data-test="'stat-' + card.key"
      >
        <div class="home__card-label">
          {{ card.label }}
        </div>
        <div class="home__card-value">
          {{ statValue(card.key) }}
        </div>
      </div>
    </div>

    <van-cell-group
      inset
      title="快捷入口"
    >
      <van-grid
        :column-num="4"
        :border="false"
      >
        <van-grid-item
          v-for="entry in entries"
          :key="entry.key"
          :data-test="'entry-' + entry.key"
          :icon="entry.icon"
          :text="entry.text"
          @click="go(entry)"
        />
      </van-grid>
      <van-empty
        v-if="entries.length === 0"
        description="暂无可用入口"
      />
    </van-cell-group>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getBuyAndSaleStatistics } from '@/api/dashboard'
import { useUserStore } from '@/store/user'
import { formatMoney } from '@/utils/format'

const router = useRouter()
const userStore = useUserStore()

const CARDS = [
  { key: 'todaySale', label: '今日销售' },
  { key: 'todayRetailSale', label: '今日零售' },
  { key: 'yesterdaySale', label: '昨日销售' },
  { key: 'monthSale', label: '本月销售' },
  { key: 'monthRetailSale', label: '本月零售' },
  { key: 'yearSale', label: '本年销售' }
]

const ENTRIES = [
  { key: 'retail', text: '零售开单', icon: 'cart-o', route: { path: '/sale/new', query: { bill: 'retail_out' } }, menu: '/bill/retail_out' },
  { key: 'sale', text: '销售出库', icon: 'logistics', route: { path: '/sale/new', query: { bill: 'sale_out' } }, menu: '/bill/sale_out' },
  { key: 'purchase', text: '采购入库', icon: 'shopping-cart-o', route: { path: '/sale/new', query: { bill: 'purchase_in' } }, menu: '/bill/purchase_in' },
  { key: 'stock', text: '库存查询', icon: 'apps-o', route: { path: '/stock' }, menu: '/report/material_stock' },
  {
    key: 'bills',
    text: '单据中心',
    icon: 'orders-o',
    route: { path: '/bills' },
    anyMenus: ['/bill/retail_out', '/bill/retail_back', '/bill/sale_out', '/bill/sale_back', '/bill/purchase_in', '/bill/purchase_back']
  },
  {
    key: 'base',
    text: '基础资料',
    icon: 'records-o',
    route: { path: '/base' },
    anyMenus: ['/system/vendor', '/system/customer', '/system/member', '/system/depot', '/system/account', '/system/in_out_item', '/system/person', '/material/material']
  },
  {
    key: 'finance',
    text: '财务管理',
    icon: 'gold-coin-o',
    route: { path: '/finance' },
    anyMenus: ['/financial/money_in', '/financial/money_out', '/financial/giro', '/financial/item_in', '/financial/item_out', '/financial/advance_in']
  }
]

const stats = ref({})

const entries = computed(() => ENTRIES.filter((entry) => {
  // 聚合入口（单据中心）要求严格菜单权限，避免越权看到其它单据类型
  if (entry.anyMenus) return entry.anyMenus.some(url => userStore.hasMenuStrict(url))
  return userStore.hasMenu(entry.menu)
}))

function statValue (key) {
  const val = stats.value[key]
  if (val === '***') return '***'
  if (val == null || val === '') return '0.00'
  const num = Number(val)
  return Number.isNaN(num) ? String(val) : formatMoney(num)
}

function go (entry) {
  router.push(entry.route)
}

onMounted(async () => {
  try {
    const res = await getBuyAndSaleStatistics()
    stats.value = (res && res.data) || {}
  } catch {
    stats.value = {}
  }
})
</script>

<style lang="less" scoped>
.home {
  min-height: 100%;
  padding-bottom: 24px;

  &__cards {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 10px;
    padding: 12px 16px;
  }

  &__card {
    padding: 12px 8px;
    text-align: center;
    background: #fff;
    border-radius: 8px;
  }

  &__card-label {
    font-size: 12px;
    color: rgba(0, 0, 0, 0.45);
  }

  &__card-value {
    margin-top: 6px;
    font-size: 15px;
    font-weight: 600;
    color: #ee0a24;
  }
}
</style>
