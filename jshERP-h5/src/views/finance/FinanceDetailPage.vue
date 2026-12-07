<template>
  <div
    v-if="bill"
    class="finance-detail"
  >
    <van-nav-bar
      :title="cfg ? cfg.title : ''"
      left-arrow
      @click-left="goBack"
    />

    <div class="finance-detail__head">
      <BillStatusTag :status="bill.status" />
      <span class="finance-detail__number">{{ bill.billNo }}</span>
    </div>

    <van-cell-group inset>
      <van-cell
        v-if="bill.organName"
        :title="cfg.partnerLabel || '往来单位'"
        :value="bill.organName"
      />
      <van-cell
        v-if="bill.accountName"
        :title="cfg.accountLabel || '账户'"
        :value="bill.accountName"
      />
      <van-cell
        v-if="bill.handsPersonName"
        title="财务人员"
        :value="bill.handsPersonName"
      />
      <van-cell
        title="单据日期"
        :value="bill.billTimeStr || bill.billTime || ''"
      />
      <van-cell
        v-if="bill.remark"
        title="备注"
        :value="bill.remark"
      />
    </van-cell-group>

    <van-cell-group
      inset
      title="金额"
    >
      <van-cell
        title="合计金额"
        :value="'¥' + money(Math.abs(num(bill.totalPrice)))"
        data-test="d-total"
      />
      <van-cell
        v-if="cfg.showDiscount && num(bill.discountMoney) !== 0"
        title="优惠金额"
        :value="'¥' + money(bill.discountMoney)"
      />
      <van-cell
        :title="cfg.receiveLabel || '金额'"
        :value="'¥' + money(Math.abs(num(bill.changeAmount)))"
        data-test="d-receive"
      />
    </van-cell-group>

    <van-cell-group
      inset
      title="单据明细"
    >
      <div
        v-for="(row, idx) in items"
        :key="idx"
        class="finance-detail__item"
      >
        <div class="finance-detail__item-main">
          <span>{{ rowTitle(row) }}</span>
          <span class="finance-detail__item-amount">¥{{ money(Math.abs(num(row.eachAmount))) }}</span>
        </div>
        <div
          v-if="row.remark"
          class="finance-detail__item-sub"
        >
          {{ row.remark }}
        </div>
      </div>
      <van-empty
        v-if="items.length === 0"
        description="无明细"
      />
    </van-cell-group>

    <van-cell-group
      v-if="files.length"
      inset
      title="附件"
    >
      <div class="finance-detail__files">
        <van-image
          v-for="(f, idx) in files"
          :key="idx"
          width="72"
          height="72"
          fit="cover"
          :src="fileUrl(f)"
          @click="preview(idx)"
        />
      </div>
    </van-cell-group>

    <van-action-bar>
      <van-action-bar-button
        v-if="canEdit"
        type="default"
        text="编辑"
        @click="goEdit"
      />
      <van-action-bar-button
        v-if="canAudit"
        type="primary"
        text="审核"
        :loading="auditing"
        data-test="d-audit"
        @click="handleAudit('1')"
      />
      <van-action-bar-button
        v-if="canUnaudit"
        type="warning"
        text="反审核"
        :loading="auditing"
        data-test="d-unaudit"
        @click="handleAudit('0')"
      />
    </van-action-bar>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog, showImagePreview, showToast } from 'vant'
import BillStatusTag from '@/components/BillStatusTag.vue'
import { batchSetAccountStatus, getAccountHeadInfo, getAccountItemList } from '@/api/finance'
import { getFinanceType } from '@/constants/financeTypes'
import { useUserStore } from '@/store/user'
import { fileUrl } from '@/utils/file'
import { round2 } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const cfg = getFinanceType(route.query.type)
const bill = ref(null)
const items = ref([])
const files = ref([])
const auditing = ref(false)

const num = val => Number(val) || 0
const money = val => round2(val).toFixed(2)

const canEdit = computed(() => bill.value && String(bill.value.status) === '0' && cfg && userStore.hasBtn(cfg.menuUrl, 1))
const canAudit = computed(() => bill.value && String(bill.value.status) === '0' && cfg && userStore.hasBtn(cfg.menuUrl, 2))
const canUnaudit = computed(() => bill.value && String(bill.value.status) === '1' && cfg && userStore.hasBtn(cfg.menuUrl, 7))

function rowTitle (row) {
  return row.billNumber || row.accountName || row.inOutItemName || '明细行'
}

async function load () {
  const res = await getAccountHeadInfo(route.params.id)
  const info = res && res.data && (res.data.info || res.data)
  if (!info) {
    showToast('单据不存在')
    router.replace('/finance')
    return
  }
  bill.value = info
  files.value = String(info.fileName || '').split(',').filter(Boolean)
  const detail = await getAccountItemList(info.id)
  items.value = (detail && detail.data && detail.data.rows) || []
}

function preview (idx) {
  showImagePreview({ images: files.value.map(fileUrl), startPosition: idx })
}

async function handleAudit (target) {
  if (auditing.value) return
  auditing.value = true
  try {
    await showConfirmDialog({
      title: '提示',
      message: target === '1' ? '确认审核该单据吗？' : '确认反审核该单据吗？'
    })
  } catch {
    auditing.value = false
    return
  }
  try {
    const res = await batchSetAccountStatus({ status: target, ids: `${bill.value.id},` })
    if (res && res.code === 200) {
      showToast(target === '1' ? '审核成功' : '反审核成功')
      await load()
    }
  } catch {
    // 请求层已提示
  } finally {
    auditing.value = false
  }
}

function goEdit () {
  router.push({ path: `/finance/edit/${bill.value.id}`, query: { type: route.query.type } })
}

function goBack () {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/finance')
  }
}

onMounted(load)
</script>

<style lang="less" scoped>
.finance-detail {
  min-height: 100%;
  padding-bottom: calc(72px + env(safe-area-inset-bottom, 0px));
  background: var(--jsh-page-bg, #f7f8fa);

  &__head {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 12px 20px 4px;
  }

  &__number {
    font-size: 16px;
    font-weight: 600;
    color: rgba(0, 0, 0, 0.85);
  }

  &__item {
    padding: 10px 16px;

    & + & {
      border-top: 1px solid #f2f3f5;
    }
  }

  &__item-main {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__item-amount {
    color: #ee0a24;
  }

  &__item-sub {
    margin-top: 2px;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.45);
  }

  &__files {
    display: flex;
    gap: 8px;
    padding: 10px 16px;
  }
}
</style>
