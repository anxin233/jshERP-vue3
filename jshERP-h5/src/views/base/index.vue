<template>
  <div class="base-index">
    <van-nav-bar
      title="基础资料"
      left-arrow
      @click-left="goBack"
    />
    <van-cell-group
      inset
      title="建档维护"
    >
      <van-grid
        :column-num="4"
        :border="false"
      >
        <van-grid-item
          v-for="item in entries"
          :key="item.key"
          :data-test="'base-' + item.key"
          :icon="item.icon"
          :text="item.text"
          @click="goList(item)"
        />
      </van-grid>
      <van-empty
        v-if="entries.length === 0"
        description="暂无可用权限"
      />
    </van-cell-group>
    <van-cell-group
      v-if="userStore.hasMenu('/material/material')"
      inset
      title="商品"
    >
      <van-cell
        title="商品轻维护"
        label="编辑名称/条码/价格/安全库存（新增商品请用 PC 端）"
        is-link
        data-test="base-material"
        @click="goMaterial"
      />
    </van-cell-group>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { BASE_ORDER, BASE_TYPES } from '@/constants/baseTypes'
import { useUserStore } from '@/store/user'

const router = useRouter()
const userStore = useUserStore()

const ICONS = {
  supplier: 'shop-o',
  customer: 'friends-o',
  member: 'vip-card-o',
  depot: 'logistics',
  account: 'credit-pay',
  inout: 'balance-list-o',
  person: 'user-o'
}

const entries = computed(() => BASE_ORDER
  .filter(key => userStore.hasMenu(BASE_TYPES[key].menuUrl))
  .map(key => ({
    key,
    icon: ICONS[key] || 'apps-o',
    text: BASE_TYPES[key].title
  })))

function goList (item) {
  router.push({ path: `/base/list/${item.key}` })
}

function goMaterial () {
  router.push({ path: '/base/material' })
}

function goBack () {
  router.back()
}
</script>

<style lang="less" scoped>
.base-index {
  min-height: 100%;
  padding-bottom: 24px;
  background: var(--jsh-page-bg, #f7f8fa);
}
</style>
