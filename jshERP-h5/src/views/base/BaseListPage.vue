<template>
  <div class="base-list">
    <van-nav-bar
      :title="cfg ? cfg.title : ''"
      left-arrow
      @click-left="goBack"
    >
      <template #right>
        <span
          v-if="canEdit"
          data-test="base-add"
          @click="goEdit('')"
        >新增</span>
      </template>
    </van-nav-bar>

    <van-search
      v-model="keyword"
      :placeholder="'搜索' + (cfg ? cfg.title : '') + '名称'"
      @search="reload"
      @clear="reload"
    />

    <van-pull-refresh
      v-model="refreshing"
      @refresh="reload"
    >
      <van-list
        v-model:loading="loading"
        :finished="finished"
        finished-text="没有更多了"
        @load="loadMore"
      >
        <van-cell
          v-for="row in list"
          :key="row.id"
          :title="row[cfg.nameKey]"
          :label="rowLabel(row)"
          clickable
          @click="goEdit(row.id)"
        >
          <template #right-icon>
            <van-icon
              v-if="canEdit"
              name="delete-o"
              class="base-list__del"
              data-test="base-del"
              @click.stop="handleDelete(row)"
            />
          </template>
        </van-cell>
      </van-list>
      <van-empty
        v-if="!loading && finished && list.length === 0"
        description="暂无数据"
      />
    </van-pull-refresh>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { API_MAP } from '@/api/base'
import { getBaseType } from '@/constants/baseTypes'
import { useUserStore } from '@/store/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const cfg = getBaseType(route.params.type)
const api = cfg ? API_MAP[cfg.key] : null
const canEdit = computed(() => cfg && userStore.hasBtn(cfg.menuUrl, 1))

const keyword = ref('')
const list = ref([])
const page = ref(1)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const PAGE_SIZE = 15
let requesting = false

function rowLabel (row) {
  const parts = []
  if (row.contacts) parts.push(row.contacts)
  if (row.phoneNum || row.telephone) parts.push(row.phoneNum || row.telephone)
  if (row.type && cfg.key !== 'supplier' && cfg.key !== 'customer' && cfg.key !== 'member') parts.push(row.type)
  if (row.serialNo) parts.push(row.serialNo)
  return parts.join(' · ') || '-'
}

async function loadMore () {
  if (requesting || !api) return
  requesting = true
  loading.value = true
  try {
    const search = { ...(cfg.preset || {}) }
    if (keyword.value.trim()) search[cfg.listSearchKey] = keyword.value.trim()
    const res = await api.list({ currentPage: page.value, pageSize: PAGE_SIZE, search: JSON.stringify(search) })
    const rows = (res && res.data && res.data.rows) || []
    const total = (res && res.data && res.data.total) || 0
    list.value = page.value === 1 ? rows : list.value.concat(rows)
    if (list.value.length >= total || rows.length < PAGE_SIZE) {
      finished.value = true
    } else {
      page.value += 1
    }
  } catch {
    finished.value = true
  } finally {
    loading.value = false
    refreshing.value = false
    requesting = false
  }
}

function reload () {
  page.value = 1
  list.value = []
  finished.value = false
  loading.value = false
  loadMore()
}

function goEdit (id) {
  if (!canEdit.value) {
    showToast('没有编辑权限')
    return
  }
  router.push({ path: `/base/edit/${cfg.key}/${id || ''}` })
}

function handleDelete (row) {
  showConfirmDialog({
    title: '提示',
    message: `确认删除「${row[cfg.nameKey]}」吗？`
  }).then(async () => {
    try {
      const res = await api.del(row.id)
      if (res && res.code === 200) {
        showToast('删除成功')
        reload()
      }
    } catch {
      // 请求层已提示（被单据引用等）
    }
  }).catch(() => {})
}

function goBack () {
  router.back()
}

onMounted(() => {
  if (!cfg) {
    router.replace('/base')
    return
  }
  loadMore()
})
</script>

<style lang="less" scoped>
.base-list {
  min-height: 100%;
  padding-bottom: 24px;

  &__del {
    font-size: 18px;
    color: rgba(0, 0, 0, 0.35);
  }
}
</style>
