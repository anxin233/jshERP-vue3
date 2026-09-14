<template>
  <div class="bills">
    <van-nav-bar title="单据" />

    <van-tabs
      v-model:active="active"
      sticky
      @change="onTabChange"
    >
      <van-tab
        v-for="tab in TABS"
        :key="tab.key"
        :title="tab.title"
        :name="tab.key"
      />
    </van-tabs>

    <div class="bills__filters">
      <van-search
        v-model="keyword"
        placeholder="搜索单号"
        @search="reload"
        @clear="reload"
      />
      <div class="bills__filter-row">
        <van-dropdown-menu class="bills__dropdown">
          <van-dropdown-item
            v-model="status"
            :options="STATUS_OPTIONS"
            @change="reload"
          />
          <van-dropdown-item
            v-model="range"
            :options="RANGE_OPTIONS"
            @change="reload"
          />
        </van-dropdown-menu>
        <van-cell
          class="bills__organ"
          :title="organName || '往来单位'"
          is-link
          @click="pickerVisible = true"
        />
      </div>
    </div>

    <van-pull-refresh
      v-model="refreshing"
      @refresh="reload"
    >
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="loadMore"
      >
        <van-cell
          v-for="bill in list"
          :key="bill.id"
          :title="bill.number"
          :label="(bill.organName || '散客') + ' · ' + bill.operTimeStr"
          clickable
          @click="openDetail(bill)"
        >
          <template #value>
            <span class="bills__amount">¥{{ formatMoney(Math.abs(Number(bill.totalPrice) || 0)) }}</span>
            <BillStatusTag
              :status="bill.status"
              class="bills__status"
            />
          </template>
        </van-cell>
      </van-list>
      <van-empty
        v-if="!loading && finished && list.length === 0"
        description="暂无单据"
      />
    </van-pull-refresh>

    <MemberPicker
      v-model:show="pickerVisible"
      :type="partnerType"
      @select="onOrganSelect"
    />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import BillStatusTag from '@/components/BillStatusTag.vue'
import MemberPicker from '@/components/MemberPicker.vue'
import { getBillList } from '@/api/bill'
import { BILL_TYPES } from '@/constants/billTypes'
import { formatMoney } from '@/utils/format'
import dayjs from 'dayjs'

const router = useRouter()

const ORDER = ['retail_out', 'retail_back', 'sale_out', 'sale_back', 'purchase_in', 'purchase_back']
const TABS = ORDER.map(key => ({ key, title: BILL_TYPES[key].title }))
const STATUS_OPTIONS = [
  { text: '全部状态', value: '' },
  { text: '未审核', value: '0' },
  { text: '已审核', value: '1' }
]
const RANGE_OPTIONS = [
  { text: '本月', value: 'month' },
  { text: '近7天', value: 'week' },
  { text: '今天', value: 'today' },
  { text: '全部', value: 'all' }
]
const PAGE_SIZE = 10

const active = ref('retail_out')
const status = ref('')
const range = ref('month')
const keyword = ref('')
const organId = ref(null)
const organName = ref('')
const pickerVisible = ref(false)

const list = ref([])
const page = ref(1)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)

const config = computed(() => BILL_TYPES[active.value])
const partnerType = computed(() => config.value.partner || 'member')

function rangeTimes () {
  const now = dayjs()
  if (range.value === 'today') {
    return { beginTime: now.startOf('day').format('YYYY-MM-DD HH:mm:ss'), endTime: now.endOf('day').format('YYYY-MM-DD HH:mm:ss') }
  }
  if (range.value === 'week') {
    return { beginTime: now.subtract(6, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss'), endTime: now.endOf('day').format('YYYY-MM-DD HH:mm:ss') }
  }
  if (range.value === 'month') {
    return { beginTime: now.startOf('month').format('YYYY-MM-DD HH:mm:ss'), endTime: now.endOf('month').format('YYYY-MM-DD HH:mm:ss') }
  }
  return {}
}

function buildSearch () {
  const cfg = config.value
  const search = { type: cfg.type, subType: cfg.subType }
  if (status.value) search.status = status.value
  if (keyword.value.trim()) search.number = keyword.value.trim()
  if (organId.value) search.organId = organId.value
  const times = rangeTimes()
  if (times.beginTime) search.beginTime = times.beginTime
  if (times.endTime) search.endTime = times.endTime
  return search
}

let requesting = false

async function loadMore () {
  if (requesting) return
  requesting = true
  loading.value = true
  try {
    const res = await getBillList({
      currentPage: page.value,
      pageSize: PAGE_SIZE,
      search: JSON.stringify(buildSearch())
    })
    const rows = (res && res.data && res.data.rows) || []
    const total = (res && res.data && res.data.total) || 0
    list.value = page.value === 1 ? rows : list.value.concat(rows)
    if (list.value.length >= total || rows.length < PAGE_SIZE) {
      finished.value = true
    } else {
      page.value += 1
    }
  } catch {
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
    requesting = false
  }
}

function reload () {
  page.value = 1
  list.value = []
  finished.value = false
  loading.value = false
  loadMore()
}

function onTabChange () {
  organId.value = null
  organName.value = ''
  reload()
}

function onOrganSelect (item) {
  organId.value = item.id
  organName.value = item.name
  reload()
}

function openDetail (bill) {
  router.push({ path: `/bills/detail/${bill.number}`, query: { bill: active.value } })
}
</script>

<style lang="less" scoped>
.bills {
  min-height: 100%;
  padding-bottom: 24px;

  &__filters {
    background: #fff;
  }

  &__filter-row {
    display: flex;
    align-items: center;
    border-top: 1px solid #f2f3f5;
  }

  &__dropdown {
    flex: none;
    width: 60%;
  }

  &__organ {
    flex: 1;
    min-width: 0;
  }

  &__amount {
    color: #ee0a24;
  }

  &__status {
    margin-left: 6px;
  }
}
</style>
