<template>
  <div class="bill-page">
    <van-nav-bar
      :title="config.title"
      left-arrow
      @click-left="goBack"
    />

    <BillForm
      :config="config"
      :model="model"
      :items="items"
      :partner-name="model.organName"
      :depot-name="model.depotName"
      :account-name="model.accountName"
      :member-advance-in="memberAdvanceIn"
      :saving="saving"
      @pick-partner="memberVisible = true"
      @pick-depot="depotVisible = true"
      @pick-account="accountVisible = true"
      @pick-salesman="personVisible = true"
      @pick-link="openLinkPicker"
      @add-item="goodsVisible = true"
      @remove-item="removeItem"
      @change-items="onItemsChange"
      @discount-change="onDiscountChange"
      @discount-money-change="onDiscountMoneyChange"
      @other-money-change="onOtherMoneyChange"
      @deposit-change="onDepositChange"
      @receive-change="onReceiveChange"
      @upload="handleUpload"
      @remove-file="removeFile"
      @save="submit('0')"
      @save-audit="submit('1')"
    />

    <GoodsPicker
      v-model:show="goodsVisible"
      :prefix-no="config.prefixNo"
      :depot-id="model.depotId"
      @select="addItem"
    />
    <MemberPicker
      v-model:show="memberVisible"
      :type="config.partner"
      @select="onMemberSelect"
    />
    <DepotPicker
      v-model:show="depotVisible"
      @select="onDepotSelect"
    />
    <AccountPicker
      v-model:show="accountVisible"
      @select="onAccountSelect"
    />
    <PersonPicker
      v-model:show="personVisible"
      :type="1"
      multiple
      title="选择销售人员"
      @select="onSalesManSelect"
    />

    <van-popup
      v-model:show="linkVisible"
      position="bottom"
      round
      :style="{ height: '70%' }"
    >
      <div class="link-picker">
        <div class="link-picker__head">
          {{ config.linkTitle || '选择关联单据' }}
        </div>
        <van-search
          v-model="linkKeyword"
          placeholder="输入单号搜索"
          @update:model-value="onLinkSearch"
        />
        <div class="link-picker__list">
          <van-cell
            v-for="bill in linkList"
            :key="bill.id"
            :title="bill.number"
            :label="bill.operTimeStr"
            clickable
            :value="'¥' + formatMoney(bill.totalPrice)"
            @click="onLinkSelect(bill)"
          />
          <van-empty
            v-if="linkLoaded && linkList.length === 0"
            description="暂无可关联单据"
          />
        </div>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import AccountPicker from '@/components/AccountPicker.vue'
import BillForm from '@/components/BillForm.vue'
import DepotPicker from '@/components/DepotPicker.vue'
import GoodsPicker from '@/components/GoodsPicker.vue'
import MemberPicker from '@/components/MemberPicker.vue'
import PersonPicker from '@/components/PersonPicker.vue'
import { findDepotByCurrentUser, getAccount } from '@/api/depot'
import { getSupplierInfo } from '@/api/supplier'
import {
  addDepotHeadAndDetail,
  buildNumber,
  getBillDetailByNumber,
  getBillList,
  getDetailList,
  updateDepotHeadAndDetail,
  uploadFile
} from '@/api/bill'
import { getBillType } from '@/constants/billTypes'
import { addAmount, formatMoney, multiply, nowDateTime, round2 } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const config = getBillType(route.query.bill)
const isEdit = !!route.params.number
const trade = !!config.trade

const model = reactive({
  id: null,
  organId: null,
  organName: '',
  operTime: '',
  number: '',
  payType: '现付',
  accountId: null,
  accountName: '',
  depotId: null,
  depotName: '',
  changeAmount: 0,
  getAmount: 0,
  backAmount: 0,
  totalPrice: 0,
  remark: '',
  fileName: '',
  linkNumber: null,
  status: '0',
  // 销售/采购金额字段
  discount: 0,
  discountMoney: 0,
  discountLastMoney: 0,
  otherMoney: 0,
  deposit: 0,
  debt: 0,
  salesMan: '',
  salesManNames: ''
})
const items = ref([])
const memberAdvanceIn = ref(0)
const saving = ref(false)
const initializing = ref(true)

const goodsVisible = ref(false)
const memberVisible = ref(false)
const depotVisible = ref(false)
const accountVisible = ref(false)
const personVisible = ref(false)
const linkVisible = ref(false)
const linkKeyword = ref('')
const linkList = ref([])
const linkLoaded = ref(false)
let linkTimer = null

function computeTotal () {
  return addAmount(...items.value.map(i => multiply(i.operNumber, i.unitPrice)))
}

// 非零售单据：优惠后金额与应付金额
function computePayable () {
  const raw = computeTotal()
  const discountMoney = round2(model.discountMoney)
  const discountLastMoney = round2(raw - discountMoney)
  const payable = round2(discountLastMoney + Number(model.otherMoney || 0) - Number(model.deposit || 0))
  return { raw, discountLastMoney, payable }
}

function syncTradeAmounts (resetReceive) {
  const { discountLastMoney, payable } = computePayable()
  model.discountLastMoney = discountLastMoney
  if (resetReceive) {
    model.changeAmount = payable
    model.debt = 0
  } else {
    model.debt = round2(payable - Number(model.changeAmount || 0))
  }
}

function onItemsChange () {
  if (initializing.value) return
  if (trade) {
    syncTradeAmounts(true)
    return
  }
  const total = computeTotal()
  model.changeAmount = total
  model.getAmount = total
  model.backAmount = 0
}

function onDiscountChange (val) {
  model.discount = Number(val) || 0
  const raw = computeTotal()
  model.discountMoney = round2(raw * (model.discount / 100))
  syncTradeAmounts(true)
}

function onDiscountMoneyChange (val) {
  model.discountMoney = Number(val) || 0
  const raw = computeTotal()
  model.discount = raw ? round2((model.discountMoney / raw) * 100) : 0
  syncTradeAmounts(true)
}

function onOtherMoneyChange (val) {
  model.otherMoney = Number(val) || 0
  syncTradeAmounts(true)
}

function onDepositChange (val) {
  model.deposit = Number(val) || 0
  syncTradeAmounts(true)
}

function onReceiveChange (val) {
  model.changeAmount = Number(val) || 0
  const { payable } = computePayable()
  model.debt = round2(payable - model.changeAmount)
}

function mapDetailRow (row) {
  return {
    materialId: row.materialId,
    meId: row.materialExtendId,
    name: row.name,
    mBarCode: row.barCode || row.mBarCode,
    standard: row.standard || '',
    model: row.model || '',
    color: row.color || '',
    brand: row.brand || '',
    mfrs: row.mfrs || '',
    otherField1: row.otherField1 || '',
    otherField2: row.otherField2 || '',
    otherField3: row.otherField3 || '',
    unit: row.unit || '',
    sku: row.sku || '',
    stock: row.stock,
    depotId: row.depotId || model.depotId,
    operNumber: Number(row.operNumber) || 0,
    unitPrice: Number(row.unitPrice) || 0,
    allPrice: Number(row.allPrice) || 0,
    remark: row.remark || '',
    snList: row.snList || '',
    batchNumber: row.batchNumber || '',
    expirationDate: row.expirationDate || '',
    linkId: row.linkId || ''
  }
}

function addItem (goods) {
  items.value.push({
    ...goods,
    operNumber: 1,
    unitPrice: goods.unitPrice != null ? goods.unitPrice : 0,
    allPrice: goods.unitPrice != null ? round2(goods.unitPrice) : 0,
    remark: ''
  })
  onItemsChange()
}

function removeItem (index) {
  items.value.splice(index, 1)
  onItemsChange()
}

async function onMemberSelect (member) {
  model.organId = member.id
  model.organName = member.name
  if (config.payType) {
    try {
      const res = await getSupplierInfo(member.id)
      const info = res && res.data && res.data.info
      memberAdvanceIn.value = info && info.advanceIn ? Number(info.advanceIn) : 0
    } catch {
      memberAdvanceIn.value = 0
    }
    if (model.payType !== '预付款' && memberAdvanceIn.value > 0) {
      model.payType = '预付款'
    }
    if (memberAdvanceIn.value <= 0) {
      model.payType = '现付'
    }
  }
}

function onSalesManSelect (list) {
  const arr = Array.isArray(list) ? list : [list]
  model.salesMan = arr.map(i => i.value).join(',')
  model.salesManNames = arr.map(i => i.text).join(',')
}

function onDepotSelect (depot) {
  model.depotId = depot.id
  model.depotName = depot.name
  items.value.forEach((item) => {
    item.depotId = depot.id
  })
}

function onAccountSelect (account) {
  model.accountId = account.id
  model.accountName = account.name
}

// ---------- 关联单据（零售退货 / 销售订单 / 销售出库） ----------
function openLinkPicker () {
  linkVisible.value = true
  linkLoaded.value = false
  linkKeyword.value = ''
  loadLinkBills()
}

function onLinkSearch () {
  if (linkTimer) clearTimeout(linkTimer)
  linkTimer = setTimeout(loadLinkBills, 300)
}

async function loadLinkBills () {
  try {
    const search = { ...(config.linkQuery || {}) }
    if (linkKeyword.value.trim()) search.number = linkKeyword.value.trim()
    if (search.status == null) delete search.status
    const res = await getBillList({
      currentPage: 1,
      pageSize: 20,
      search: JSON.stringify(search)
    })
    let rows = (res && res.data && res.data.rows) || []
    if (config.linkStatusIn) {
      rows = rows.filter(b => config.linkStatusIn.indexOf(String(b.status)) !== -1)
    }
    linkList.value = rows
  } finally {
    linkLoaded.value = true
  }
}

async function onLinkSelect (bill) {
  model.linkNumber = bill.number
  if (bill.organId) {
    model.organId = bill.organId
    model.organName = bill.organName || ''
    if (config.payType) {
      try {
        const res = await getSupplierInfo(bill.organId)
        const info = res && res.data && res.data.info
        memberAdvanceIn.value = info && info.advanceIn ? Number(info.advanceIn) : 0
      } catch {
        memberAdvanceIn.value = 0
      }
    }
  }
  if (trade) {
    model.discount = Number(bill.discount) || 0
    model.discountMoney = Number(bill.discountMoney) || 0
    model.otherMoney = 0
    model.deposit = Number(bill.deposit) || 0
    model.salesMan = bill.salesMan || ''
    model.salesManNames = bill.salesManStr || ''
    if (bill.accountId) {
      model.accountId = bill.accountId
      model.accountName = bill.accountName || ''
    }
    if (bill.remark) model.remark = bill.remark
  }
  try {
    const detail = await getDetailList({ headerId: bill.id, mpList: '', linkType: 'basic' })
    const rows = (detail && detail.data && detail.data.rows) || []
    items.value = rows.map(mapDetailRow)
    if (rows.length && !model.depotId) {
      const first = rows[0]
      if (first.depotId) {
        model.depotId = first.depotId
        if (first.depotName) model.depotName = first.depotName
      }
    }
  } catch {
    items.value = []
  }
  if (trade) {
    syncTradeAmounts(true)
  } else {
    const total = computeTotal()
    model.changeAmount = total
    model.getAmount = total
    model.backAmount = 0
  }
  linkVisible.value = false
}

// ---------- 附件 ----------
async function handleUpload (fileItem) {
  try {
    const res = await uploadFile(fileItem.file)
    if (res && res.code === 200 && res.data) {
      model.fileName = [model.fileName, res.data].filter(Boolean).join(',')
      showToast('上传成功')
    }
  } catch {
    // 请求层已提示
  }
}

function removeFile (idx) {
  const list = String(model.fileName || '').split(',').filter(Boolean)
  list.splice(idx, 1)
  model.fileName = list.join(',')
}

// ---------- 初始化 ----------
async function initAdd () {
  const res = await buildNumber()
  if (res && res.code === 200 && res.data) {
    model.number = config.prefixNo + res.data.defaultNumber
  }
  model.operTime = nowDateTime()
  model.payType = '现付'
  try {
    const acc = await getAccount()
    const list = (acc && acc.data && acc.data.accountList) || []
    const def = list.find(a => a.isDefault) || list[0]
    if (def) {
      model.accountId = def.id
      model.accountName = def.name
    }
  } catch {
    // ignore
  }
  try {
    const dep = await findDepotByCurrentUser()
    const list = (dep && dep.code === 200 && dep.data) || []
    const def = list.find(d => d.isDefault) || list[0]
    if (def) {
      model.depotId = def.id
      model.depotName = def.depotName
    }
  } catch {
    // ignore
  }
}

async function initEdit () {
  const res = await getBillDetailByNumber(route.params.number)
  const bill = res && res.data
  if (!bill) {
    showToast('单据不存在')
    router.replace('/sale')
    return
  }
  if (String(bill.status) !== '0') {
    showToast('已审核单据不可编辑')
    router.replace('/sale')
    return
  }
  model.id = bill.id
  model.number = bill.number
  model.operTime = bill.operTimeStr || bill.operTime
  model.organId = bill.organId
  model.organName = bill.organName || ''
  model.payType = bill.payType || '现付'
  model.accountId = bill.accountId
  model.accountName = bill.accountName || ''
  model.remark = bill.remark || ''
  model.fileName = bill.fileName || ''
  model.linkNumber = bill.linkNumber || null
  model.backAmount = Number(bill.backAmount) || 0

  if (trade) {
    model.discount = Number(bill.discount) || 0
    model.discountMoney = Number(bill.discountMoney) || 0
    model.discountLastMoney = Number(bill.discountLastMoney) || 0
    model.otherMoney = Number(bill.otherMoney) || 0
    model.deposit = Number(bill.deposit) || 0
    model.debt = Number(bill.debt) || 0
    model.salesMan = bill.salesMan || ''
    model.salesManNames = bill.salesManStr || ''
  }

  const detail = await getDetailList({ headerId: bill.id, mpList: '', linkType: 'basic' })
  const rows = (detail && detail.data && detail.data.rows) || []
  items.value = rows.map(mapDetailRow)
  const first = rows[0]
  if (first && (first.depotId || first.depotName)) {
    model.depotId = first.depotId || model.depotId
    model.depotName = first.depotName || model.depotName
  }
  if (!model.depotId) {
    try {
      const dep = await findDepotByCurrentUser()
      const list = (dep && dep.code === 200 && dep.data) || []
      const def = list.find(d => d.isDefault) || list[0]
      if (def) {
        model.depotId = def.id
        model.depotName = def.depotName
      }
    } catch {
      // ignore
    }
  }
  const total = computeTotal()
  if (trade) {
    model.discountLastMoney = Number(bill.discountLastMoney) || round2(total - model.discountMoney)
    model.changeAmount = Math.abs(Number(bill.changeAmount) || 0)
    model.debt = Number(bill.debt) || round2(model.discountLastMoney + model.otherMoney - model.deposit - model.changeAmount)
  } else {
    model.changeAmount = total || Number(bill.changeAmount) || 0
    model.getAmount = model.backAmount
      ? round2(model.changeAmount + model.backAmount)
      : model.changeAmount
  }
  if (model.organId && config.payType) {
    try {
      const info = await getSupplierInfo(model.organId)
      const detailInfo = info && info.data && info.data.info
      memberAdvanceIn.value = detailInfo && detailInfo.advanceIn ? Number(detailInfo.advanceIn) : 0
    } catch {
      memberAdvanceIn.value = 0
    }
  }
}

async function submit (audit) {
  if (saving.value) return
  if (!model.number) {
    showToast('单据编号不能为空')
    return
  }
  if (config.partnerRequired && !model.organId) {
    showToast(`请选择${config.partnerLabel}`)
    return
  }
  if (items.value.length === 0) {
    showToast('请添加商品')
    return
  }
  if (!model.accountId) {
    showToast('请选择结算账户')
    return
  }
  if (config.payType && model.payType === '预付款') {
    if (!model.organId) {
      showToast('请选择会员')
      return
    }
    const total = computeTotal()
    if (memberAdvanceIn.value < total) {
      showToast('会员预付款余额不足')
      return
    }
  }

  let info
  if (trade) {
    const { raw, discountLastMoney, payable } = computePayable()
    model.discountLastMoney = discountLastMoney
    model.changeAmount = Number(model.changeAmount || 0)
    model.debt = round2(payable - model.changeAmount)
    info = {
      type: config.type,
      subType: config.subType,
      organId: model.organId || null,
      operTime: model.operTime,
      number: model.number,
      accountId: model.accountId,
      discount: round2(model.discount),
      discountMoney: round2(model.discountMoney),
      discountLastMoney,
      otherMoney: round2(model.otherMoney),
      deposit: round2(model.deposit),
      changeAmount: model.changeAmount,
      debt: model.debt,
      salesMan: model.salesMan || '',
      totalPrice: raw,
      remark: model.remark,
      fileName: model.fileName || '',
      status: audit,
      linkNumber: model.linkNumber || null
    }
    const sign = config.totalSign != null ? config.totalSign : (config.amountMode === 'back' ? -1 : 1)
    info.totalPrice = round2(raw * sign)
    info.changeAmount = round2(model.changeAmount * sign)
  } else {
    const total = computeTotal()
    model.changeAmount = total
    model.backAmount = round2(Number(model.getAmount || 0) - total)
    info = {
      type: config.type,
      subType: config.subType,
      organId: model.organId || null,
      operTime: model.operTime,
      number: model.number,
      accountId: model.accountId,
      changeAmount: total,
      getAmount: model.getAmount,
      backAmount: model.backAmount,
      totalPrice: total,
      remark: model.remark,
      fileName: model.fileName || '',
      status: audit,
      linkNumber: model.linkNumber || null
    }
    if (config.payType) {
      info.payType = model.payType
    }
    if (config.amountMode === 'back') {
      info.totalPrice = -total
      info.changeAmount = -total
    }
  }
  if (model.id) {
    info.id = model.id
  }

  const rows = items.value.map(item => ({
    barCode: item.mBarCode,
    name: item.name,
    unit: item.unit,
    depotId: item.depotId || model.depotId,
    operNumber: round2(item.operNumber),
    unitPrice: round2(item.unitPrice),
    allPrice: multiply(item.operNumber, item.unitPrice),
    sku: item.sku || null,
    batchNumber: item.batchNumber || null,
    expirationDate: item.expirationDate || null,
    snList: item.snList || null,
    remark: item.remark || ''
  }))

  saving.value = true
  try {
    const payload = { info: JSON.stringify(info), rows: JSON.stringify(rows) }
    const res = model.id
      ? await updateDepotHeadAndDetail(payload)
      : await addDepotHeadAndDetail(payload)
    if (res && res.code === 200) {
      showToast(audit === '1' ? '保存并审核成功' : '保存成功')
      router.replace('/sale')
    }
  } catch {
    // 请求层已提示
  } finally {
    saving.value = false
  }
}

function goBack () {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/sale')
  }
}

onMounted(async () => {
  if (isEdit) {
    await initEdit()
  } else {
    await initAdd()
  }
  initializing.value = false
})
</script>

<style lang="less" scoped>
.bill-page {
  min-height: 100%;
  padding-bottom: 16px;
  background: var(--jsh-page-bg, #f7f8fa);
}

.link-picker {
  display: flex;
  flex-direction: column;
  height: 100%;

  &__head {
    padding: 14px 16px;
    font-size: 16px;
    font-weight: 600;
    text-align: center;
  }

  &__list {
    flex: 1;
    overflow-y: auto;
  }
}
</style>
