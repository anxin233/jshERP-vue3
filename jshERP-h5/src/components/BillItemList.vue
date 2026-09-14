<template>
  <div class="bill-items">
    <div
      v-for="(item, index) in items"
      :key="index"
      class="bill-items__item"
    >
      <div class="bill-items__row">
        <span class="bill-items__name">{{ item.name }}</span>
        <van-icon
          name="delete-o"
          class="bill-items__del"
          @click="remove(index)"
        />
      </div>
      <div class="bill-items__spec">
        {{ specText(item) }}
        <span v-if="item.stock != null"> · 库存 {{ formatStock(item.stock) }} {{ item.unit || '' }}</span>
      </div>
      <div class="bill-items__fields">
        <van-field
          v-model="item.operNumber"
          type="number"
          label="数量"
          input-align="right"
          @update:model-value="onChange"
        />
        <van-field
          v-model="item.unitPrice"
          type="number"
          label="单价"
          input-align="right"
          @update:model-value="onChange"
        />
        <div class="bill-items__amount">
          金额 <span>¥{{ formatMoney(item.allPrice) }}</span>
        </div>
      </div>
    </div>
    <van-empty
      v-if="items.length === 0"
      description="请添加商品"
    />
  </div>
</template>

<script setup>
import { formatMoney, formatStock, multiply } from '@/utils/format'

const props = defineProps({
  items: { type: Array, default: () => [] }
})
const emit = defineEmits(['change', 'remove'])

function specText (item) {
  return [item.standard, item.model, item.color, item.sku].filter(Boolean).join(' / ') || '-'
}

function onChange () {
  props.items.forEach((item) => {
    item.allPrice = multiply(item.operNumber, item.unitPrice)
  })
  emit('change', props.items)
}

function remove (index) {
  emit('remove', index)
}
</script>

<style lang="less" scoped>
.bill-items {
  &__item {
    padding: 10px 16px;
    background: #fff;

    & + & {
      border-top: 1px solid #f2f3f5;
    }
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__name {
    font-size: 14px;
    font-weight: 600;
    color: rgba(0, 0, 0, 0.85);
  }

  &__del {
    font-size: 18px;
    color: rgba(0, 0, 0, 0.35);
  }

  &__spec {
    margin-top: 2px;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.45);
  }

  &__fields {
    display: flex;
    align-items: center;
    margin-top: 6px;

    :deep(.van-field) {
      padding: 4px 0;
    }
  }

  &__amount {
    flex: none;
    margin-left: auto;
    font-size: 12px;
    color: rgba(0, 0, 0, 0.45);

    span {
      font-size: 14px;
      color: #ee0a24;
    }
  }
}
</style>
