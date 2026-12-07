<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ height: '75%' }"
    @update:show="onUpdateShow"
  >
    <div class="debt-picker">
      <div class="debt-picker__head">
        选择欠款单据
      </div>
      <div class="debt-picker__list">
        <van-checkbox-group v-model="checked">
          <van-cell
            v-for="(row, idx) in list"
            :key="row.number"
            :data-test="'debt-item-' + idx"
            :title="row.number"
            :label="label(row)"
            clickable
            @click="toggle(row.number)"
          >
            <template #right-icon>
              <van-checkbox
                :name="row.number"
                @click.stop
              />
            </template>
          </van-cell>
        </van-checkbox-group>
        <van-empty
          v-if="loaded && list.length === 0"
          description="暂无欠款单据"
        />
      </div>
      <div class="debt-picker__footer">
        <van-button
          block
          round
          type="primary"
          data-test="debt-confirm"
          @click="confirm"
        >
          确定（已选 {{ checked.length }}）
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<script setup>
import { ref, watch } from 'vue'
import { getDebtList } from '@/api/finance'
import { formatMoney } from '@/utils/format'

const props = defineProps({
  show: { type: Boolean, default: false },
  organId: { type: [String, Number], default: '' },
  debt: { type: Object, default: () => ({}) }
})
const emit = defineEmits(['update:show', 'select'])

const list = ref([])
const checked = ref([])
const loaded = ref(false)

watch(
  () => props.show,
  (val) => {
    if (val) {
      checked.value = []
      loaded.value = false
      load()
    }
  }
)

function label (row) {
  return `应收欠款 ${formatMoney(row.needDebt)} · 已收 ${formatMoney(row.finishDebt)} · 待收 ${formatMoney(row.debt)}`
}

async function load () {
  try {
    // 注意：后端 debtList 的过滤条件放在 search JSON 中；type/subType 由前端按单据类型过滤
    const search = { organId: props.organId, status: '1' }
    const res = await getDebtList({
      currentPage: 1,
      pageSize: 100,
      search: JSON.stringify(search)
    })
    const rows = (res && res.data && res.data.rows) || []
    list.value = rows.filter(r => r.type === props.debt.type && r.subType === props.debt.subType)
  } finally {
    loaded.value = true
  }
}

function toggle (number) {
  const idx = checked.value.indexOf(number)
  if (idx === -1) {
    checked.value.push(number)
  } else {
    checked.value.splice(idx, 1)
  }
}

function onUpdateShow (val) {
  emit('update:show', val)
}

function confirm () {
  const rows = list.value
    .filter(row => checked.value.indexOf(row.number) !== -1)
    .map(row => ({
      billNumber: row.number,
      needDebt: Number(row.needDebt) || 0,
      finishDebt: Number(row.finishDebt) || 0,
      eachAmount: Number(row.debt) || 0,
      remark: row.remark || ''
    }))
  emit('select', rows)
  emit('update:show', false)
}
</script>

<style lang="less" scoped>
.debt-picker {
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

  &__footer {
    padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
    border-top: 1px solid #f2f3f5;
  }
}
</style>
