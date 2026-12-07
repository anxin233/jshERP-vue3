<template>
  <div class="material-list">
    <van-nav-bar
      title="商品轻维护"
      left-arrow
      @click-left="goBack"
    />

    <van-search
      v-model="keyword"
      placeholder="搜索商品名称/条码/规格"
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
          :title="row.name"
          :label="labelText(row)"
          clickable
          data-test="material-row"
          @click="goEdit(row.id)"
        >
          <template #right-icon>
            <van-tag
              v-if="row.enabled === false"
              type="danger"
              plain
            >
              停用
            </van-tag>
          </template>
        </van-cell>
      </van-list>
      <van-empty
        v-if="!loading && finished && list.length === 0"
        description="未找到商品"
      />
    </van-pull-refresh>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMaterialList } from '@/api/base'

const router = useRouter()
const keyword = ref('')
const list = ref([])
const page = ref(1)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const PAGE_SIZE = 15
let requesting = false

function labelText (row) {
  return [row.standard, row.model, row.unit].filter(Boolean).join(' · ') || '-'
}

async function loadMore () {
  if (requesting) return
  requesting = true
  loading.value = true
  try {
    const res = await getMaterialList({
      currentPage: page.value,
      pageSize: PAGE_SIZE,
      search: JSON.stringify({ materialParam: keyword.value.trim() })
    })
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
  router.push({ path: `/base/material/edit/${id}` })
}

function goBack () {
  router.back()
}

onMounted(loadMore)
</script>

<style lang="less" scoped>
.material-list {
  min-height: 100%;
  padding-bottom: 24px;
}
</style>
