<template>
  <div class="finance-list">
    <van-nav-bar
      :title="cfg ? cfg.title : ''"
      left-arrow
      @click-left="goBack"
    >
      <template #right>
        <span
          v-if="canEdit"
          data-test="finance-add"
          @click="goNew"
        >新增</span>
      </template>
    </van-nav-bar>

    <van-search
      v-model="keyword"
      placeholder="搜索单据编号"
      @search="reload"
      @clear="reload"
    />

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
          :title="bill.billNo"
          :label="(bill.organName || '') + ' · ' + (bill.billTimeStr || bill.billTime || '')"
          clickable
          @click="goDetail(bill)"
        >
          <template #value>
            <span class="finance-list__amount">¥{{ formatMoney(Math.abs(Number(bill.totalPrice) || 0)) }}</span>
            <BillStatusTag
              :status="bill.status"
              class="finance-list__status"
            />
          </template>
        </van-cell>
      </van-list>
      <van-empty
        v-if="!loading && finished && list.length === 0"
        description="暂无单据"
      />
    </van-pull-refresh>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BillStatusTag from '@/components/BillStatusTag.vue'
import { getAccountHeadList } from '@/api/finance'
import { getFinanceType } from '@/constants/financeTypes'
import { useUserStore } from '@/store/user'
import { formatMoney } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const cfg = getFinanceType(route.params.type)
const canEdit = computed(() => cfg && userStore.hasBtn(cfg.menuUrl, 1))

const keyword = ref('')
const list = ref([])
const page = ref(1)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const PAGE_SIZE = 15
let requesting = false

async function loadMore () {
  if (requesting || !cfg) return
  requesting = true
  loading.value = true
  try {
    const search = { type: cfg.type }
    if (keyword.value.trim()) search.billNo = keyword.value.trim()
    const res = await getAccountHeadList({ currentPage: page.value, pageSize: PAGE_SIZE, search: JSON.stringify(search) })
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

function goNew () {
  router.push({ path: '/finance/new', query: { type: cfg.key } })
}

function goDetail (bill) {
  router.push({ path: `/finance/detail/${bill.id}`, query: { type: cfg.key } })
}

function goBack () {
  router.back()
}

onMounted(() => {
  if (!cfg) {
    router.replace('/finance')
    return
  }
  loadMore()
})
</script>

<style lang="less" scoped>
.finance-list {
  min-height: 100%;
  padding-bottom: 24px;

  &__amount {
    color: #ee0a24;
  }

  &__status {
    margin-left: 6px;
  }
}
</style>
