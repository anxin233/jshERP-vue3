<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    :style="{ height: '60%' }"
    @update:show="onUpdateShow"
  >
    <div class="item-picker">
      <div class="item-picker__head">
        选择{{ type === '收入' ? '收入' : '支出' }}项目
      </div>
      <div class="item-picker__list">
        <van-cell
          v-for="item in list"
          :key="item.id"
          :title="item.name"
          clickable
          @click="choose(item)"
        />
        <van-empty
          v-if="loaded && list.length === 0"
          description="暂无项目"
        />
      </div>
    </div>
  </van-popup>
</template>

<script setup>
import { ref, watch } from 'vue'
import { getInOutItemSelect } from '@/api/finance'

const props = defineProps({
  show: { type: Boolean, default: false },
  type: { type: String, default: '支出' }
})
const emit = defineEmits(['update:show', 'select'])

const list = ref([])
const loaded = ref(false)

watch(
  () => props.show,
  (val) => {
    if (val) load()
  }
)

async function load () {
  try {
    const res = await getInOutItemSelect(props.type)
    list.value = Array.isArray(res) ? res : []
  } finally {
    loaded.value = true
  }
}

function onUpdateShow (val) {
  emit('update:show', val)
}

function choose (item) {
  emit('select', { id: item.id, name: item.name })
  emit('update:show', false)
}
</script>

<style lang="less" scoped>
.item-picker {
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
