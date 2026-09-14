<template>
  <div
    v-if="bill"
    class="bill-detail"
  >
    <van-nav-bar
      :title="config.title"
      left-arrow
      @click-left="goBack"
    />

    <div class="bill-detail__head">
      <BillStatusTag :status="bill.status" />
      <span class="bill-detail__number">{{ bill.number }}</span>
    </div>

    <van-cell-group inset>
      <van-cell
        :title="config.partnerLabel"
        :value="bill.organName || '散客'"
      />
      <van-cell
        title="单据日期"
        :value="bill.operTimeStr || ''"
      />
      <van-cell
        title="结算账户"
        :value="bill.accountName || '-'"
      />
      <van-cell
        v-if="config.salesMan"
        title="销售人员"
        :value="bill.salesManStr || bill.salesMan || '-'"
      />
      <van-cell
        v-if="bill.linkNumber"
        title="关联单据"
        :value="bill.linkNumber"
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
      <template v-if="config.trade">
        <van-cell
          title="明细金额"
          :value="'¥' + money(Math.abs(num(bill.totalPrice)))"
        />
        <van-cell
          title="优惠率"
          :value="num(bill.discount) + '%'"
        />
        <van-cell
          title="优惠后金额"
          :value="'¥' + money(bill.discountLastMoney)"
        />
        <van-cell
          v-if="num(bill.otherMoney) !== 0"
          title="其它费用"
          :value="'¥' + money(bill.otherMoney)"
        />
        <van-cell
          v-if="num(bill.deposit) !== 0"
          title="扣除订金"
          :value="'¥' + money(bill.deposit)"
        />
        <van-cell
          :title="config.receiveLabel || '本次收款'"
          :value="'¥' + money(Math.abs(num(bill.changeAmount)))"
        />
        <van-cell
          title="本次欠款"
          :value="'¥' + money(bill.debt)"
        />
      </template>
      <template v-else>
        <van-cell
          title="单据金额"
          :value="'¥' + money(Math.abs(num(bill.changeAmount)))"
        />
        <van-cell
          :title="config.amountMode === 'out' ? '收款金额' : '付款金额'"
          :value="'¥' + money(Math.abs(num(bill.changeAmount)) + Math.abs(num(bill.backAmount)))"
        />
        <van-cell
          title="找零"
          :value="'¥' + money(Math.abs(num(bill.backAmount)))"
        />
      </template>
    </van-cell-group>

    <van-cell-group
      inset
      title="商品明细"
    >
      <div
        v-for="(item, idx) in items"
        :key="idx"
        class="bill-detail__item"
      >
        <div class="bill-detail__item-main">
          <span class="bill-detail__item-name">{{ item.name }}</span>
          <span class="bill-detail__item-amount">¥{{ money(item.allPrice) }}</span>
        </div>
        <div class="bill-detail__item-spec">
          {{ specText(item) }} · {{ item.operNumber }}{{ item.unit || '' }} × ¥{{ money(item.unitPrice) }}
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
      <div class="bill-detail__files">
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
        data-test="audit-btn"
        @click="handleAudit('1')"
      />
      <van-action-bar-button
        v-if="canUnaudit"
        type="warning"
        text="反审核"
        :loading="auditing"
        data-test="unaudit-btn"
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
import { batchSetStatus, getBillDetailByNumber, getDetailList } from '@/api/bill'
import { getBillType } from '@/constants/billTypes'
import { useUserStore } from '@/store/user'
import { fileUrl } from '@/utils/file'
import { round2 } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const config = getBillType(route.query.bill)
const bill = ref(null)
const items = ref([])
const files = ref([])
const auditing = ref(false)

const num = val => Number(val) || 0
const money = val => round2(val).toFixed(2)

const canEdit = computed(() =>
  bill.value && String(bill.value.status) === '0' && userStore.hasBtn(config.menuUrl, 1))
const canAudit = computed(() =>
  bill.value && String(bill.value.status) === '0' && userStore.hasBtn(config.menuUrl, 2))
const canUnaudit = computed(() =>
  bill.value && String(bill.value.status) === '1' && userStore.hasBtn(config.menuUrl, 7))

function specText (item) {
  return [item.standard, item.model, item.color, item.sku].filter(Boolean).join(' / ') || '-'
}

async function load () {
  const res = await getBillDetailByNumber(route.params.number)
  if (!res || !res.data) {
    showToast('单据不存在')
    router.replace('/bills')
    return
  }
  bill.value = res.data
  files.value = String(res.data.fileName || '').split(',').filter(Boolean)
  const detail = await getDetailList({ headerId: res.data.id, mpList: '', linkType: 'basic' })
  items.value = (detail && detail.data && detail.data.rows) || []
}

function preview (idx) {
  showImagePreview({
    images: files.value.map(fileUrl),
    startPosition: idx
  })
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
    const res = await batchSetStatus({ status: target, ids: `${bill.value.id},` })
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
  router.push({ path: `/sale/edit/${bill.value.number}`, query: { bill: route.query.bill } })
}

function goBack () {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/bills')
  }
}

onMounted(load)
</script>

<style lang="less" scoped>
.bill-detail {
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

  &__item-name {
    font-size: 14px;
    color: rgba(0, 0, 0, 0.85);
  }

  &__item-amount {
    font-size: 14px;
    color: #ee0a24;
  }

  &__item-spec {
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
