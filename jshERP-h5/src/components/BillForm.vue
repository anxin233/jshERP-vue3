<template>
  <!-- eslint-disable vue/no-mutating-props -->
  <div class="bill-form">
    <van-cell-group inset>
      <van-cell
        :title="config.partnerLabel"
        :value="partnerName || (config.partnerRequired ? '请选择' : '可不选')"
        is-link
        data-test="pick-partner"
        @click="emit('pick-partner')"
      />
      <van-cell
        title="仓库"
        :value="depotName || '请选择'"
        is-link
        data-test="pick-depot"
        @click="emit('pick-depot')"
      />
      <van-cell
        v-if="config.payType"
        title="收款类型"
        data-test="pay-type"
      >
        <template #value>
          <van-radio-group
            v-model="model.payType"
            direction="horizontal"
            class="bill-form__paytype"
          >
            <van-radio name="现付">
              现付
            </van-radio>
            <van-radio
              v-if="memberAdvanceIn > 0"
              name="预付款"
            >
              预付款（{{ formatMoney(memberAdvanceIn) }}）
            </van-radio>
          </van-radio-group>
        </template>
      </van-cell>
      <van-cell
        v-if="config.link"
        :title="config.linkTitle || '关联单据'"
        :value="model.linkNumber || '可选'"
        is-link
        data-test="pick-link"
        @click="emit('pick-link')"
      />
      <van-cell
        title="结算账户"
        :value="accountName || '请选择'"
        is-link
        data-test="pick-account"
        @click="emit('pick-account')"
      />
      <van-cell
        v-if="config.salesMan"
        title="销售人员"
        :value="model.salesManNames || '可选'"
        is-link
        data-test="pick-salesman"
        @click="emit('pick-salesman')"
      />
    </van-cell-group>

    <van-cell-group
      v-if="config.trade"
      inset
      class="bill-form__trade"
    >
      <van-field
        v-model="model.discount"
        type="number"
        label="优惠率(%)"
        input-align="right"
        data-test="discount"
        @update:model-value="emit('discount-change', $event)"
      />
      <van-field
        v-model="model.discountMoney"
        type="number"
        :label="config.discountMoneyLabel || '收款优惠'"
        input-align="right"
        data-test="discount-money"
        @update:model-value="emit('discount-money-change', $event)"
      />
      <van-cell
        title="优惠后金额"
        :value="'¥' + formatMoney(model.discountLastMoney)"
        data-test="discount-last-money"
      />
      <van-field
        v-model="model.otherMoney"
        type="number"
        label="其它费用"
        input-align="right"
        data-test="other-money"
        @update:model-value="emit('other-money-change', $event)"
      />
      <van-field
        v-if="config.deposit !== false"
        v-model="model.deposit"
        type="number"
        label="扣除订金"
        input-align="right"
        data-test="deposit"
        @update:model-value="emit('deposit-change', $event)"
      />
    </van-cell-group>

    <div class="bill-form__section">
      <div class="bill-form__section-head">
        <span>商品明细</span>
        <van-button
          size="mini"
          type="primary"
          plain
          data-test="add-item"
          @click="emit('add-item')"
        >
          添加商品
        </van-button>
      </div>
      <BillItemList
        :items="items"
        @change="emit('change-items')"
        @remove="emit('remove-item', $event)"
      />
    </div>

    <van-cell-group
      v-if="config.trade"
      inset
      class="bill-form__amounts"
    >
      <van-field
        v-model="model.changeAmount"
        type="number"
        :label="config.receiveLabel || (isOut ? '本次收款' : '本次退款')"
        input-align="right"
        data-test="get-amount"
        @update:model-value="emit('receive-change', $event)"
      />
      <van-cell
        title="本次欠款"
        :value="'¥' + formatMoney(model.debt)"
        data-test="debt"
      />
    </van-cell-group>

    <van-cell-group
      v-else
      inset
      class="bill-form__amounts"
    >
      <van-cell
        title="单据金额"
        :value="'¥' + formatMoney(model.changeAmount)"
      />
      <van-field
        v-model="model.getAmount"
        type="number"
        :label="isOut ? '收款金额' : '付款金额'"
        input-align="right"
        data-test="get-amount"
        @update:model-value="onGetAmountChange"
      />
      <van-cell
        title="找零"
        :value="'¥' + formatMoney(backAmount)"
      />
    </van-cell-group>

    <van-cell-group inset>
      <van-field
        v-model="model.remark"
        label="备注"
        placeholder="选填"
        maxlength="200"
      />
      <van-cell title="附件">
        <template #value>
          <span class="bill-form__file-count">{{ fileNames.length ? fileNames.length + ' 个' : '未上传' }}</span>
        </template>
      </van-cell>
      <div class="bill-form__upload">
        <van-uploader
          :after-read="onAfterRead"
          :max-count="5"
          multiple
        >
          <van-icon
            name="plus"
            class="bill-form__upload-icon"
          />
        </van-uploader>
        <div
          v-if="fileNames.length"
          class="bill-form__files"
        >
          <van-tag
            v-for="(f, idx) in fileNames"
            :key="idx"
            closeable
            size="medium"
            data-test="file-tag"
            @close="removeFile(idx)"
          >
            {{ shortName(f) }}
          </van-tag>
        </div>
      </div>
    </van-cell-group>

    <div class="bill-form__footer">
      <van-button
        block
        round
        :loading="saving"
        data-test="save-btn"
        @click="emit('save')"
      >
        保存
      </van-button>
      <van-button
        block
        round
        type="primary"
        :loading="saving"
        data-test="save-audit-btn"
        @click="emit('save-audit')"
      >
        保存并审核
      </van-button>
    </div>
  </div>
</template>

<script setup>
/* eslint-disable vue/no-mutating-props */
import { computed } from 'vue'
import BillItemList from './BillItemList.vue'
import { formatMoney, round2 } from '@/utils/format'

const props = defineProps({
  config: { type: Object, required: true },
  model: { type: Object, required: true },
  items: { type: Array, default: () => [] },
  partnerName: { type: String, default: '' },
  depotName: { type: String, default: '' },
  accountName: { type: String, default: '' },
  memberAdvanceIn: { type: [String, Number], default: 0 },
  saving: { type: Boolean, default: false }
})
const emit = defineEmits([
  'pick-partner', 'pick-depot', 'pick-account', 'pick-link', 'pick-salesman',
  'add-item', 'remove-item', 'change-items', 'upload', 'remove-file',
  'discount-change', 'discount-money-change', 'other-money-change', 'deposit-change', 'receive-change',
  'save', 'save-audit'
])

const isOut = computed(() => props.config.amountMode === 'out')
const backAmount = computed(() => round2(Number(props.model.getAmount || 0) - Number(props.model.changeAmount || 0)))
const fileNames = computed(() => {
  if (!props.model.fileName) return []
  return String(props.model.fileName).split(',').filter(Boolean)
})

function onGetAmountChange () {
  props.model.backAmount = backAmount.value
}

function onAfterRead (file) {
  const files = Array.isArray(file) ? file : [file]
  files.forEach((f) => emit('upload', f))
}

function removeFile (idx) {
  emit('remove-file', idx)
}

function shortName (path) {
  const name = String(path).split('/').pop() || path
  return name.length > 12 ? name.slice(0, 12) + '...' : name
}
</script>

<style lang="less" scoped>
.bill-form {
  padding-bottom: calc(76px + env(safe-area-inset-bottom, 0px));

  &__paytype {
    justify-content: flex-end;

    :deep(.van-radio) {
      margin-left: 12px;
    }
  }

  &__trade,
  &__section {
    margin-top: 4px;
  }

  &__section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 20px 6px;
    font-size: 13px;
    color: rgba(0, 0, 0, 0.45);
  }

  &__amounts {
    margin-top: 4px;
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
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 10;
    display: flex;
    gap: 12px;
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
    background: #fff;
    border-top: 1px solid #f2f3f5;
  }
}
</style>
