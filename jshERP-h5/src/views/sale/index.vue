<template>
  <van-pull-refresh
    v-model="refreshing"
    @refresh="load"
  >
    <div class="sale">
      <van-nav-bar title="开单" />

      <div class="sale__cards">
        <div
          class="sale__card"
          data-test="entry-retail-out"
          @click="goNew('retail_out')"
        >
          <van-icon
            name="cart-o"
            size="26"
          />
          <span>零售出库</span>
        </div>
        <div
          class="sale__card"
          data-test="entry-retail-back"
          @click="goNew('retail_back')"
        >
          <van-icon
            name="revoke"
            size="26"
          />
          <span>零售退货</span>
        </div>
        <div
          class="sale__card"
          data-test="entry-sale-out"
          @click="goNew('sale_out')"
        >
          <van-icon
            name="logistics"
            size="26"
          />
          <span>销售出库</span>
        </div>
        <div
          class="sale__card"
          data-test="entry-sale-back"
          @click="goNew('sale_back')"
        >
          <van-icon
            name="back-top"
            size="26"
          />
          <span>销售退货</span>
        </div>
        <div
          class="sale__card"
          data-test="entry-purchase-in"
          @click="goNew('purchase_in')"
        >
          <van-icon
            name="shopping-cart-o"
            size="26"
          />
          <span>采购入库</span>
        </div>
        <div
          class="sale__card"
          data-test="entry-purchase-back"
          @click="goNew('purchase_back')"
        >
          <van-icon
            name="exchange"
            size="26"
          />
          <span>采购退货</span>
        </div>
      </div>

      <van-cell-group
        inset
        title="最近单据"
      >
        <van-cell
          v-for="bill in list"
          :key="bill.id"
          :title="bill.number"
          :label="bill.subType + ' · ' + bill.operTimeStr"
          clickable
          @click="openBill(bill)"
        >
          <template #value>
            <span class="sale__amount">¥{{ formatMoney(bill.totalPrice) }}</span>
            <BillStatusTag
              :status="bill.status"
              class="sale__status"
            />
          </template>
        </van-cell>
        <van-empty
          v-if="loaded && list.length === 0"
          description="暂无单据"
        />
      </van-cell-group>
    </div>
  </van-pull-refresh>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import BillStatusTag from '@/components/BillStatusTag.vue'
import { getBillList } from '@/api/bill'
import { formatMoney } from '@/utils/format'

const router = useRouter()
const list = ref([])
const loaded = ref(false)
const refreshing = ref(false)

const QUERIES = [
  { type: '出库', subType: '零售' },
  { type: '入库', subType: '零售退货' },
  { type: '出库', subType: '销售' },
  { type: '入库', subType: '销售退货' },
  { type: '入库', subType: '采购' },
  { type: '出库', subType: '采购退货' }
]

async function load () {
  try {
    const results = await Promise.all(QUERIES.map(q => getBillList({
      currentPage: 1,
      pageSize: 8,
      search: JSON.stringify(q)
    })))
    const rows = results.flatMap(res => (res && res.data && res.data.rows) || [])
    list.value = rows
      .sort((a, b) => String(b.operTimeStr || '').localeCompare(String(a.operTimeStr || '')))
      .slice(0, 12)
  } finally {
    loaded.value = true
    refreshing.value = false
  }
}

function goNew (bill) {
  router.push({ path: '/sale/new', query: { bill } })
}

const BILL_KEY = {
  零售: 'retail_out',
  零售退货: 'retail_back',
  销售: 'sale_out',
  销售退货: 'sale_back',
  采购: 'purchase_in',
  采购退货: 'purchase_back'
}

function openBill (bill) {
  router.push({ path: `/bills/detail/${bill.number}`, query: { bill: BILL_KEY[bill.subType] || 'retail_out' } })
}

onMounted(load)
</script>

<style lang="less" scoped>
.sale {
  min-height: 100%;
  padding-bottom: 24px;

  &__cards {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    padding: 12px 16px;
  }

  &__card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: center;
    justify-content: center;
    padding: 16px 0;
    font-size: 14px;
    color: rgba(0, 0, 0, 0.85);
    background: #fff;
    border-radius: 8px;

    &:active {
      background: #f2f3f5;
    }
  }

  &__amount {
    color: #ee0a24;
  }

  &__status {
    margin-left: 6px;
  }
}
</style>
