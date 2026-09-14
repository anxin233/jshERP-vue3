<template>
  <div class="stock">
    <van-nav-bar title="库存" />

    <van-search
      v-model="keyword"
      placeholder="搜索商品名称/条码/规格"
      @search="reload"
      @clear="reload"
    />

    <van-cell-group
      inset
      class="stock__filters"
    >
      <van-cell
        title="仓库"
        :value="depotName || '全部仓库'"
        is-link
        data-test="stock-depot"
        @click="depotVisible = true"
      >
        <template #right-icon>
          <van-icon
            v-if="depotId"
            name="cross"
            class="stock__clear"
            @click.stop="clearDepot"
          />
        </template>
      </van-cell>
      <van-cell title="显示零库存商品">
        <template #right-icon>
          <van-switch
            v-model="zeroStock"
            size="20"
            @change="reload"
          />
        </template>
      </van-cell>
    </van-cell-group>

    <ScanInput
      placeholder="扫码查询库存（回车）"
      @scan="handleScan"
    />
    <div
      v-if="scanResult"
      class="stock__scan"
      data-test="scan-result"
    >
      <span>{{ scanResult }}</span>
      <van-icon
        name="cross"
        @click="scanResult = ''"
      />
    </div>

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
          :label="specText(row) + ' · ' + (row.unitName || '')"
          clickable
          @click="showDepotStock(row)"
        >
          <template #value>
            <span
              class="stock__num"
              data-test="stock-num"
            >{{ formatStock(row.currentStock) }}</span>
          </template>
        </van-cell>
      </van-list>
      <van-empty
        v-if="!loading && finished && list.length === 0"
        description="暂无库存数据"
      />
    </van-pull-refresh>

    <DepotPicker
      v-model:show="depotVisible"
      @select="onDepotSelect"
    />

    <van-popup
      v-model:show="depotStockVisible"
      position="bottom"
      round
      :style="{ height: '60%' }"
    >
      <div class="stock__depot-pop">
        <div class="stock__depot-title">
          {{ currentMaterial ? currentMaterial.name : '' }} · 库存分布
        </div>
        <van-cell-group data-test="depot-stock-list">
          <van-cell
            v-for="item in depotStockList"
            :key="item.id"
            :title="item.depotName"
            :value="formatStock(item.currentNumber)"
          />
          <van-empty
            v-if="depotStockList.length === 0"
            description="暂无分布数据"
          />
        </van-cell-group>
      </div>
    </van-popup>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import DepotPicker from '@/components/DepotPicker.vue'
import ScanInput from '@/components/ScanInput.vue'
import { getListWithStock, getMaterialByBarCode, getMaterialDepotStock } from '@/api/material'
import { findDepotByCurrentUser, findStockByDepotAndBarCode } from '@/api/depot'
import { formatStock } from '@/utils/format'

const keyword = ref('')
const depotId = ref(null)
const depotName = ref('')
const zeroStock = ref(true)
const depotVisible = ref(false)

const list = ref([])
const page = ref(1)
const loading = ref(false)
const finished = ref(false)
const refreshing = ref(false)
const PAGE_SIZE = 15
let requesting = false

const scanResult = ref('')
const depotStockVisible = ref(false)
const depotStockList = ref([])
const currentMaterial = ref(null)

function specText (row) {
  return [row.standard, row.model, row.color].filter(Boolean).join(' / ') || '-'
}

async function loadMore () {
  if (requesting) return
  requesting = true
  loading.value = true
  try {
    const params = {
      currentPage: page.value,
      pageSize: PAGE_SIZE,
      materialParam: keyword.value.trim(),
      zeroStock: zeroStock.value ? 1 : 0,
      mpList: ''
    }
    if (depotId.value) params.depotIds = depotId.value
    const res = await getListWithStock(params)
    const data = (res && res.data) || {}
    const rows = data.rows || []
    const total = data.total || 0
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

function onDepotSelect (depot) {
  depotId.value = depot.id
  depotName.value = depot.name
  reload()
}

function clearDepot () {
  depotId.value = null
  depotName.value = ''
  reload()
}

async function handleScan (code) {
  try {
    const [stockRes, infoRes] = await Promise.all([
      findStockByDepotAndBarCode({ depotId: depotId.value || '', barCode: code }),
      getMaterialByBarCode({ barCode: code, depotId: depotId.value || '', prefixNo: 'LSCK', mpList: '' })
    ])
    const stock = stockRes && stockRes.data ? stockRes.data.stock : '-'
    const info = infoRes && infoRes.data && infoRes.data[0]
    const name = info ? info.name : code
    const unit = info ? info.unit || '' : ''
    scanResult.value = `${name}（${code}）库存 ${formatStock(stock)} ${unit}`
  } catch {
    scanResult.value = `查询失败：${code}`
  }
}

async function showDepotStock (row) {
  currentMaterial.value = row
  depotStockVisible.value = true
  depotStockList.value = []
  try {
    const res = await getMaterialDepotStock({ depotIds: depotId.value || '', materialId: row.id })
    depotStockList.value = (res && res.data && res.data.rows) || []
  } catch {
    // 请求层已提示
  }
}

onMounted(async () => {
  try {
    const res = await findDepotByCurrentUser()
    const listData = (res && res.code === 200 && res.data) || []
    const def = listData.find(d => d.isDefault) || listData[0]
    if (def) {
      depotId.value = def.id
      depotName.value = def.depotName
    }
  } catch {
    // ignore
  }
  loadMore()
})
</script>

<style lang="less" scoped>
.stock {
  min-height: 100%;
  padding-bottom: 24px;

  &__filters {
    margin-bottom: 8px;
  }

  &__clear {
    margin-left: 6px;
    color: rgba(0, 0, 0, 0.3);
  }

  &__scan {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 8px 16px;
    padding: 8px 12px;
    font-size: 13px;
    color: #1989fa;
    background: #ecf5ff;
    border-radius: 6px;
  }

  &__num {
    font-size: 15px;
    font-weight: 600;
    color: #ee0a24;
  }

  &__depot-pop {
    height: 100%;
    overflow-y: auto;
  }

  &__depot-title {
    padding: 14px 16px;
    font-size: 15px;
    font-weight: 600;
    text-align: center;
  }
}
</style>
