<template>
  <div class="finance-index">
    <van-nav-bar
      title="财务管理"
      left-arrow
      @click-left="goBack"
    />
    <van-cell-group
      inset
      title="单据"
    >
      <van-grid
        :column-num="3"
        :border="false"
      >
        <van-grid-item
          v-for="item in entries"
          :key="item.key"
          :data-test="'finance-' + item.key"
          :icon="item.icon"
          :text="item.text"
          @click="goList(item)"
        />
      </van-grid>
      <van-empty
        v-if="entries.length === 0"
        description="暂无可用权限"
      />
    </van-cell-group>
    <van-cell-group
      inset
      title="最近单据"
    >
      <van-cell
        v-for="bill in recent"
        :key="bill.id"
        :title="bill.billNo"
        :label="bill.type + ' · ' + (bill.organName || '') + ' · ' + (bill.billTimeStr || bill.billTime || '')"
        clickable
        @click="openDetail(bill)"
      >
        <template #value>
          <span class="finance-index__amount">¥{{ formatMoney(Math.abs(Number(bill.totalPrice) || 0)) }}</span>
          <BillStatusTag
            :status="bill.status"
            class="finance-index__status"
          />
        </template>
      </van-cell>
      <van-empty
        v-if="loaded && recent.length === 0"
        description="暂无单据"
      />
    </van-cell-group>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BillStatusTag from '@/components/BillStatusTag.vue'
import { getAccountHeadList } from '@/api/finance'
import { FINANCE_ORDER, FINANCE_TYPES } from '@/constants/financeTypes'
import { useUserStore } from '@/store/user'
import { formatMoney } from '@/utils/format'

const router = useRouter()
const userStore = useUserStore()

const ICONS = {
  money_in: 'gold-coin-o',
  money_out: 'balance-pay',
  giro: 'exchange',
  item_in: 'plus',
  item_out: 'minus',
  advance_in: 'vip-card-o'
}

const entries = computed(() => FINANCE_ORDER
  .filter(key => userStore.hasMenu(FINANCE_TYPES[key].menuUrl))
  .map(key => ({ key, icon: ICONS[key] || 'apps-o', text: FINANCE_TYPES[key].title })))

const recent = ref([])
const loaded = ref(false)

async function loadRecent () {
  try {
    const types = FINANCE_ORDER.filter(key => userStore.hasMenu(FINANCE_TYPES[key].menuUrl))
    const results = await Promise.all(types.map(key => getAccountHeadList({
      currentPage: 1,
      pageSize: 6,
      search: JSON.stringify({ type: FINANCE_TYPES[key].type })
    })))
    const rows = results.flatMap(res => (res && res.data && res.data.rows) || [])
    recent.value = rows
      .sort((a, b) => String(b.billTimeStr || b.billTime || '').localeCompare(String(a.billTimeStr || a.billTime || '')))
      .slice(0, 12)
  } finally {
    loaded.value = true
  }
}

function goList (item) {
  router.push({ path: `/finance/list/${item.key}` })
}

function openDetail (bill) {
  const key = FINANCE_ORDER.find(k => FINANCE_TYPES[k].type === bill.type)
  router.push({ path: `/finance/detail/${bill.id}`, query: { type: key || 'money_in' } })
}

function goBack () {
  router.back()
}

onMounted(loadRecent)
</script>

<style lang="less" scoped>
.finance-index {
  min-height: 100%;
  padding-bottom: 24px;
  background: var(--jsh-page-bg, #f7f8fa);

  &__amount {
    color: #ee0a24;
  }

  &__status {
    margin-left: 6px;
  }
}
</style>
