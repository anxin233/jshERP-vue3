<template>
  <div class="material-edit">
    <van-nav-bar
      title="编辑商品"
      left-arrow
      @click-left="goBack"
    />

    <van-cell-group
      inset
      title="基本信息"
    >
      <van-field
        v-model="form.name"
        label="名称"
        required
        data-test="m-name"
      />
      <van-field
        v-model="form.standard"
        label="规格"
        data-test="m-standard"
      />
      <van-field
        v-model="form.model"
        label="型号"
      />
      <van-field
        v-model="form.color"
        label="颜色"
      />
      <van-field
        v-model="form.brand"
        label="品牌"
      />
      <van-field
        v-model="form.mfrs"
        label="制造商"
      />
      <van-field
        v-model="form.unit"
        label="单位"
        required
      />
      <van-field
        v-model="form.remark"
        label="备注"
      />
    </van-cell-group>

    <van-cell-group
      inset
      title="条码与价格"
    >
      <van-field
        v-model="ext.barCode"
        label="条码"
        data-test="m-barcode"
      />
      <van-field
        v-model="ext.purchaseDecimal"
        type="number"
        label="采购价"
        data-test="m-purchase"
      />
      <van-field
        v-model="ext.commodityDecimal"
        type="number"
        label="零售价"
        data-test="m-retail"
      />
      <van-field
        v-model="ext.wholesaleDecimal"
        type="number"
        label="销售价"
        data-test="m-sale"
      />
      <van-field
        v-model="ext.lowDecimal"
        type="number"
        label="最低售价"
        data-test="m-low"
      />
    </van-cell-group>

    <van-cell-group
      inset
      title="库存与预警（按期初/安全库存维护）"
    >
      <div
        v-for="(depot, idx) in depotRows"
        :key="depot.id"
        class="material-edit__depot"
      >
        <div class="material-edit__depot-name">
          {{ depot.name }}
        </div>
        <van-field
          v-model="depot.initStock"
          type="number"
          label="期初库存"
          :data-test="'m-init-' + idx"
        />
        <van-field
          v-model="depot.lowSafeStock"
          type="number"
          label="最低安全库存"
          :data-test="'m-low-safe-' + idx"
        />
        <van-field
          v-model="depot.highSafeStock"
          type="number"
          label="最高安全库存"
          :data-test="'m-high-safe-' + idx"
        />
      </div>
      <van-empty
        v-if="depotRows.length === 0"
        description="暂无仓库"
      />
    </van-cell-group>

    <div class="material-edit__footer">
      <van-button
        block
        round
        type="primary"
        :loading="saving"
        data-test="m-save"
        @click="submit"
      >
        保存
      </van-button>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { showToast } from 'vant'
import {
  getDepotAllListWithStock,
  getMaterialExtendList,
  getMaterialInfo,
  updateMaterial
} from '@/api/base'
import { round2 } from '@/utils/format'

const route = useRoute()
const router = useRouter()

const form = reactive({
  id: null,
  name: '',
  standard: '',
  model: '',
  color: '',
  brand: '',
  mfrs: '',
  unit: '',
  remark: ''
})
const ext = reactive({
  id: null,
  barCode: '',
  purchaseDecimal: '',
  commodityDecimal: '',
  wholesaleDecimal: '',
  lowDecimal: ''
})
const depotRows = ref([])
const saving = ref(false)
let meList = []

async function load () {
  const id = route.params.id
  const res = await getMaterialInfo(id)
  const info = res && res.data && res.data.info
  if (!info) {
    showToast('商品不存在')
    router.back()
    return
  }
  Object.assign(form, {
    id: info.id,
    name: info.name || '',
    standard: info.standard || '',
    model: info.model || '',
    color: info.color || '',
    brand: info.brand || '',
    mfrs: info.mfrs || '',
    unit: info.unit || '',
    remark: info.remark || ''
  })
  const extRes = await getMaterialExtendList(id)
  meList = (extRes && extRes.data && extRes.data.rows) || []
  const def = meList.find(r => Number(r.defaultFlag) === 1) || meList[0]
  if (def) {
    Object.assign(ext, {
      id: def.id,
      barCode: def.barCode || '',
      purchaseDecimal: def.purchaseDecimal != null ? Number(def.purchaseDecimal) : '',
      commodityDecimal: def.commodityDecimal != null ? Number(def.commodityDecimal) : '',
      wholesaleDecimal: def.wholesaleDecimal != null ? Number(def.wholesaleDecimal) : '',
      lowDecimal: def.lowDecimal != null ? Number(def.lowDecimal) : ''
    })
  }
  const stockRes = await getDepotAllListWithStock(id)
  const rows = (stockRes && stockRes.data) || []
  depotRows.value = rows.map(r => ({
    id: r.id,
    name: r.name,
    initStock: r.initStock != null ? Number(r.initStock) : '',
    lowSafeStock: r.lowSafeStock != null ? Number(r.lowSafeStock) : '',
    highSafeStock: r.highSafeStock != null ? Number(r.highSafeStock) : ''
  }))
}

async function submit () {
  if (!form.name) {
    showToast('请输入商品名称')
    return
  }
  saving.value = true
  try {
    const payload = {
      ...form,
      meList: meList.map((row) => {
        if (row.id !== ext.id) return row
        return {
          ...row,
          barCode: ext.barCode,
          purchaseDecimal: ext.purchaseDecimal === '' ? null : round2(ext.purchaseDecimal),
          commodityDecimal: ext.commodityDecimal === '' ? null : round2(ext.commodityDecimal),
          wholesaleDecimal: ext.wholesaleDecimal === '' ? null : round2(ext.wholesaleDecimal),
          lowDecimal: ext.lowDecimal === '' ? null : round2(ext.lowDecimal)
        }
      }),
      stock: depotRows.value.map(r => ({
        id: r.id,
        initStock: r.initStock === '' ? null : round2(r.initStock),
        lowSafeStock: r.lowSafeStock === '' ? null : round2(r.lowSafeStock),
        highSafeStock: r.highSafeStock === '' ? null : round2(r.highSafeStock)
      })),
      sortList: []
    }
    const res = await updateMaterial(payload)
    if (res && res.code === 200) {
      showToast('保存成功')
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

onMounted(load)
</script>

<style lang="less" scoped>
.material-edit {
  min-height: 100%;
  padding-bottom: 24px;
  background: var(--jsh-page-bg, #f7f8fa);

  &__depot {
    padding: 4px 0 8px;
  }

  &__depot-name {
    padding: 8px 16px 0;
    font-size: 13px;
    font-weight: 600;
    color: rgba(0, 0, 0, 0.65);
  }

  &__footer {
    margin: 20px 16px 0;
  }
}
</style>
