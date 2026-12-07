<template>
  <div class="finance-form">
    <van-nav-bar
      :title="(isEdit ? '编辑' : '新增') + (cfg ? cfg.title : '')"
      left-arrow
      @click-left="goBack"
    />

    <van-cell-group inset>
      <van-cell
        v-if="showPartner"
        :title="cfg.partnerLabel"
        :value="model.organName || '请选择'"
        is-link
        data-test="pick-partner"
        @click="partnerVisible = true"
      />
      <van-cell
        v-if="cfg.accountLabel"
        :title="cfg.accountLabel"
        :value="model.accountName || '请选择'"
        is-link
        data-test="pick-account"
        @click="openHeaderAccount"
      />
      <van-cell
        title="财务人员"
        :value="model.handsPersonName || '可选'"
        is-link
        data-test="pick-hands"
        @click="personVisible = true"
      />
      <van-field
        v-model="model.billNo"
        label="单据编号"
        data-test="f-billno"
      />
      <van-field
        v-model="model.billTime"
        label="单据日期"
        data-test="f-billtime"
      />
    </van-cell-group>

    <component
      :is="'div'"
      class="finance-form__rows"
    >
      <div class="finance-form__section-head">
        <span>单据明细</span>
        <van-button
          v-if="cfg.rowKind === 'debt'"
          size="mini"
          type="primary"
          plain
          :disabled="!model.organId"
          data-test="pick-debt"
          @click="debtVisible = true"
        >
          选择欠款单据
        </van-button>
        <van-button
          v-else-if="cfg.rowKind === 'account'"
          size="mini"
          type="primary"
          plain
          data-test="add-row"
          @click="openRowAccount"
        >
          添加账户行
        </van-button>
        <van-button
          v-else
          size="mini"
          type="primary"
          plain
          data-test="add-row"
          @click="itemVisible = true"
        >
          添加项目
        </van-button>
      </div>

      <div
        v-for="(row, idx) in rows"
        :key="idx"
        class="finance-form__row"
      >
        <div class="finance-form__row-head">
          <span class="finance-form__row-name">{{ rowTitle(row) }}</span>
          <van-icon
            name="delete-o"
            class="finance-form__row-del"
            :data-test="'row-del-' + idx"
            @click="removeRow(idx)"
          />
        </div>
        <div
          v-if="cfg.rowKind === 'debt'"
          class="finance-form__row-sub"
        >
          应收 {{ formatMoney(row.needDebt) }} · 已收 {{ formatMoney(row.finishDebt) }}
        </div>
        <van-field
          v-model="row.eachAmount"
          type="number"
          :label="cfg.rowKind === 'debt' ? '本次收款' : '金额'"
          input-align="right"
          :data-test="'row-amount-' + idx"
          @update:model-value="onRowsChange"
        />
        <van-field
          v-if="cfg.rowKind !== 'account'"
          v-model="row.remark"
          label="备注"
          input-align="right"
          :data-test="'row-remark-' + idx"
        />
      </div>
      <van-empty
        v-if="rows.length === 0"
        description="请添加明细"
      />
    </component>

    <van-cell-group
      inset
      class="finance-form__totals"
    >
      <van-cell
        :title="cfg.totalLabel || '合计金额'"
        :value="'¥' + formatMoney(totalPrice)"
        data-test="f-total"
      />
      <van-field
        v-if="cfg.showDiscount"
        v-model="model.discountMoney"
        type="number"
        label="优惠金额"
        input-align="right"
        data-test="f-discount"
        @update:model-value="onDiscountChange"
      />
      <van-field
        v-model="model.changeAmount"
        type="number"
        :label="cfg.receiveLabel || '金额'"
        input-align="right"
        :readonly="receiveReadonly"
        data-test="f-receive"
      />
    </van-cell-group>

    <van-cell-group inset>
      <van-field
        v-model="model.remark"
        label="备注"
        placeholder="选填"
      />
      <van-cell title="附件">
        <template #value>
          <span class="finance-form__file-count">{{ fileNames.length ? fileNames.length + ' 个' : '未上传' }}</span>
        </template>
      </van-cell>
      <div class="finance-form__upload">
        <van-uploader
          :after-read="onAfterRead"
          :max-count="3"
        >
          <van-icon
            name="plus"
            class="finance-form__upload-icon"
          />
        </van-uploader>
        <div
          v-if="fileNames.length"
          class="finance-form__files"
        >
          <van-tag
            v-for="(f, idx) in fileNames"
            :key="idx"
            closeable
            @close="removeFile(idx)"
          >
            {{ shortName(f) }}
          </van-tag>
        </div>
      </div>
    </van-cell-group>

    <div class="finance-form__footer">
      <van-button
        block
        round
        :loading="saving"
        data-test="f-save"
        @click="submit('0')"
      >
        保存
      </van-button>
      <van-button
        block
        round
        type="primary"
        :loading="saving"
        data-test="f-save-audit"
        @click="submit('1')"
      >
        保存并审核
      </van-button>
    </div>

    <MemberPicker
      v-model:show="partnerVisible"
      :type="partnerType"
      @select="onPartnerSelect"
    />
    <AccountPicker
      v-model:show="accountVisible"
      @select="onAccountSelect"
    />
    <PersonPicker
      v-model:show="personVisible"
      :type="3"
      title="选择财务人员"
      @select="onHandsSelect"
    />
    <DebtBillPicker
      v-model:show="debtVisible"
      :organ-id="model.organId"
      :debt="cfg.debt || {}"
      @select="onDebtSelect"
    />
    <InOutItemPicker
      v-model:show="itemVisible"
      :type="cfg.itemType || '支出'"
      @select="onItemSelect"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import AccountPicker from '@/components/AccountPicker.vue'
import DebtBillPicker from '@/components/DebtBillPicker.vue'
import InOutItemPicker from '@/components/InOutItemPicker.vue'
import MemberPicker from '@/components/MemberPicker.vue'
import PersonPicker from '@/components/PersonPicker.vue'
import { getAccount } from '@/api/depot'
import { getInOutItemSelect, buildNumber, addAccountHeadAndDetail, updateAccountHeadAndDetail, getAccountHeadInfo, getAccountItemList } from '@/api/finance'
import { uploadFile, getBillInfo } from '@/api/bill'
import { getFinanceType } from '@/constants/financeTypes'
import { useUserStore } from '@/store/user'
import { addAmount, formatMoney, round2 } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const cfg = getFinanceType(route.query.type)
const isEdit = !!route.params.id
const canEdit = computed(() => cfg && userStore.hasBtn(cfg.menuUrl, 1))

const model = reactive({
  id: null,
  organId: null,
  organName: '',
  accountId: null,
  accountName: '',
  handsPersonId: null,
  handsPersonName: '',
  billNo: '',
  billTime: '',
  discountMoney: 0,
  changeAmount: 0,
  totalPrice: 0,
  remark: '',
  fileName: ''
})
const rows = ref([])
const saving = ref(false)

const partnerVisible = ref(false)
const accountVisible = ref(false)
const accountTarget = ref('header')
const personVisible = ref(false)
const debtVisible = ref(false)
const itemVisible = ref(false)

let accountMap = {}
let itemMap = {}

const partnerType = computed(() => cfg.partner || cfg.partnerPicker || 'customer')
const showPartner = computed(() => !!(cfg.partner || cfg.partnerOptional))
const receiveReadonly = computed(() => cfg.rowKind === 'item' || cfg.key === 'advance_in')
const fileNames = computed(() => String(model.fileName || '').split(',').filter(Boolean))

const totalPrice = computed(() => addAmount(...rows.value.map(r => round2(r.eachAmount))))

function rowTitle (row) {
  if (cfg.rowKind === 'debt') return row.billNumber
  if (cfg.rowKind === 'account') return row.accountName || '未选择账户'
  return row.inOutItemName || '未选择项目'
}

function onRowsChange () {
  model.totalPrice = totalPrice.value
  model.changeAmount = round2(model.totalPrice - Number(model.discountMoney || 0))
}

function onDiscountChange () {
  model.changeAmount = round2(totalPrice.value - Number(model.discountMoney || 0))
}

function onPartnerSelect (item) {
  model.organId = item.id
  model.organName = item.name
}

function openHeaderAccount () {
  accountTarget.value = 'header'
  accountVisible.value = true
}

function openRowAccount () {
  accountTarget.value = 'row'
  accountVisible.value = true
}

function onAccountSelect (account) {
  if (accountTarget.value === 'row') {
    rows.value.push({ accountId: account.id, accountName: account.name, eachAmount: '', remark: '' })
    return
  }
  model.accountId = account.id
  model.accountName = account.name
}

function onItemSelect (item) {
  rows.value.push({ inOutItemId: item.id, inOutItemName: item.name, eachAmount: '', remark: '' })
}

function onHandsSelect (person) {
  model.handsPersonId = Number(person.value)
  model.handsPersonName = person.text
}

function onDebtSelect (list) {
  list.forEach((row) => {
    if (!rows.value.some(r => r.billNumber === row.billNumber)) {
      rows.value.push({ ...row })
    }
  })
  onRowsChange()
}

function removeRow (idx) {
  rows.value.splice(idx, 1)
  onRowsChange()
}

async function onAfterRead (fileItem) {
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

function shortName (path) {
  const name = String(path).split('/').pop() || path
  return name.length > 12 ? name.slice(0, 12) + '...' : name
}

async function initAdd () {
  const res = await buildNumber()
  if (res && res.code === 200 && res.data) {
    model.billNo = cfg.prefixNo + res.data.defaultNumber
  }
  const now = new Date()
  const pad = n => String(n).padStart(2, '0')
  model.billTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
  try {
    const acc = await getAccount()
    const list = (acc && acc.data && acc.data.accountList) || []
    accountMap = Object.fromEntries(list.map(a => [a.id, a.name]))
    if (cfg.accountLabel) {
      const def = list.find(a => a.isDefault) || list[0]
      if (def) {
        model.accountId = def.id
        model.accountName = def.name
      }
    }
  } catch {
    // ignore
  }
  if (cfg.rowKind === 'item') {
    try {
      const items = await getInOutItemSelect(cfg.itemType)
      itemMap = Object.fromEntries((items || []).map(i => [i.id, i.name]))
    } catch {
      // ignore
    }
  }
}

async function initEdit () {
  const res = await getAccountHeadInfo(route.params.id)
  const info = res && res.data && (res.data.info || res.data)
  if (!info) {
    showToast('单据不存在')
    router.back()
    return
  }
  Object.assign(model, {
    id: info.id,
    organId: info.organId,
    organName: info.organName || '',
    accountId: info.accountId,
    accountName: info.accountName || '',
    handsPersonId: info.handsPersonId,
    handsPersonName: info.handsPersonName || '',
    billNo: info.billNo,
    billTime: info.billTimeStr || info.billTime,
    discountMoney: Number(info.discountMoney) || 0,
    changeAmount: Math.abs(Number(info.changeAmount) || 0),
    totalPrice: Math.abs(Number(info.totalPrice) || 0),
    remark: info.remark || '',
    fileName: info.fileName || ''
  })
  try {
    const acc = await getAccount()
    const list = (acc && acc.data && acc.data.accountList) || []
    accountMap = Object.fromEntries(list.map(a => [a.id, a.name]))
  } catch {
    // ignore
  }
  if (cfg.rowKind === 'item') {
    try {
      const items = await getInOutItemSelect(cfg.itemType)
      itemMap = Object.fromEntries((items || []).map(i => [i.id, i.name]))
    } catch {
      // ignore
    }
  }
  const detail = await getAccountItemList(info.id)
  const detailRows = (detail && detail.data && detail.data.rows) || []
  const mapped = []
  for (const row of detailRows) {
    if (cfg.rowKind === 'debt') {
      let billNumber = row.billNumber
      if (!billNumber && row.billId) {
        try {
          const bill = await getBillInfo(row.billId)
          billNumber = bill && bill.data && bill.data.number
        } catch {
          // ignore
        }
      }
      mapped.push({
        billNumber: billNumber || '',
        needDebt: Math.abs(Number(row.needDebt) || 0),
        finishDebt: Math.abs(Number(row.finishDebt) || 0),
        eachAmount: Math.abs(Number(row.eachAmount) || 0),
        remark: row.remark || ''
      })
    } else if (cfg.rowKind === 'account') {
      mapped.push({
        accountId: row.accountId,
        accountName: accountMap[row.accountId] || '',
        eachAmount: Math.abs(Number(row.eachAmount) || 0),
        remark: row.remark || ''
      })
    } else {
      mapped.push({
        inOutItemId: row.inOutItemId,
        inOutItemName: itemMap[row.inOutItemId] || '',
        eachAmount: Math.abs(Number(row.eachAmount) || 0),
        remark: row.remark || ''
      })
    }
  }
  rows.value = mapped
  if (receiveReadonly.value || cfg.key === 'giro') {
    // giro 编辑时保留存储值（取绝对值展示）
  }
}

function buildRows () {
  if (cfg.rowKind === 'debt') {
    return rows.value.map(r => ({
      billNumber: r.billNumber,
      needDebt: round2(r.needDebt),
      finishDebt: round2(r.finishDebt),
      eachAmount: round2(r.eachAmount),
      remark: r.remark || ''
    }))
  }
  if (cfg.rowKind === 'account') {
    return rows.value.map(r => ({
      accountId: r.accountId,
      eachAmount: round2(r.eachAmount),
      remark: r.remark || ''
    }))
  }
  return rows.value.map(r => ({
    inOutItemId: r.inOutItemId,
    eachAmount: round2(r.eachAmount),
    remark: r.remark || ''
  }))
}

async function submit (audit) {
  if (saving.value) return
  if (!canEdit.value) {
    showToast('没有编辑权限')
    return
  }
  if (cfg.partnerRequired && !model.organId) {
    showToast(`请选择${cfg.partnerLabel}`)
    return
  }
  if (cfg.accountLabel && !model.accountId) {
    showToast(`请选择${cfg.accountLabel}`)
    return
  }
  if (rows.value.length === 0) {
    showToast('请添加明细')
    return
  }
  if (rows.value.some(r => !r.eachAmount || Number(r.eachAmount) <= 0)) {
    showToast('明细金额必须大于 0')
    return
  }
  if (cfg.key === 'giro' && !model.changeAmount) {
    showToast('请输入实付金额')
    return
  }
  saving.value = true
  try {
    const total = totalPrice.value
    const info = {
      type: cfg.type,
      organId: model.organId || null,
      billNo: model.billNo,
      billTime: model.billTime,
      accountId: model.accountId || null,
      handsPersonId: model.handsPersonId || null,
      remark: model.remark,
      fileName: model.fileName || '',
      status: audit
    }
    const receive = cfg.rowKind === 'item' || cfg.key === 'advance_in'
      ? total
      : round2(Number(model.changeAmount || 0))
    if (cfg.negate) {
      info.totalPrice = round2(-total)
      info.changeAmount = round2(-receive)
    } else {
      info.totalPrice = total
      info.changeAmount = receive
    }
    if (cfg.showDiscount) {
      info.discountMoney = round2(model.discountMoney)
    }
    if (model.id) info.id = model.id
    const payload = { info: JSON.stringify(info), rows: JSON.stringify(buildRows()) }
    const res = model.id
      ? await updateAccountHeadAndDetail(payload)
      : await addAccountHeadAndDetail(payload)
    if (res && res.code === 200) {
      showToast(audit === '1' ? '保存并审核成功' : '保存成功')
      router.back()
    }
  } catch {
    // 请求层已提示
  } finally {
    saving.value = false
  }
}

function goBack () {
  router.back()
}

onMounted(async () => {
  if (!cfg) {
    router.replace('/finance')
    return
  }
  if (!canEdit.value) {
    showToast('没有编辑权限')
    router.back()
    return
  }
  if (isEdit) {
    await initEdit()
  } else {
    await initAdd()
  }
  onRowsChange()
})
</script>

<style lang="less" scoped>
.finance-form {
  min-height: 100%;
  padding-bottom: 24px;
  background: var(--jsh-page-bg, #f7f8fa);

  &__section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 20px 6px;
    font-size: 13px;
    color: rgba(0, 0, 0, 0.45);
  }

  &__row {
    padding: 8px 0;
    background: #fff;

    & + & {
      border-top: 1px solid #f2f3f5;
    }
  }

  &__row-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 16px;
  }

  &__row-name {
    font-size: 14px;
    font-weight: 600;
    color: rgba(0, 0, 0, 0.85);
  }

  &__row-del {
    font-size: 18px;
    color: rgba(0, 0, 0, 0.35);
  }

  &__row-sub {
    padding: 0 16px 4px;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.45);
  }

  &__totals {
    margin-top: 8px;
  }

  &__file-count {
    color: rgba(0, 0, 0, 0.45);
  }

  &__upload {
    padding: 8px 16px 12px;
  }

  &__upload-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    font-size: 20px;
    color: rgba(0, 0, 0, 0.3);
    background: #f7f8fa;
    border-radius: 8px;
  }

  &__files {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 8px;
  }

  &__footer {
    display: flex;
    gap: 12px;
    margin: 20px 16px 0;
  }
}
</style>
