<template>
  <div class="base-form">
    <van-nav-bar
      :title="(isEdit ? '编辑' : '新增') + (cfg ? cfg.title : '')"
      left-arrow
      @click-left="goBack"
    />

    <van-cell-group
      v-if="cfg"
      inset
    >
      <template
        v-for="field in cfg.fields"
        :key="field.key"
      >
        <van-field
          v-if="field.type === 'input' || field.type === 'number'"
          v-model="form[field.key]"
          :type="field.type === 'number' ? 'number' : (field.inputType || 'text')"
          :label="field.label"
          :placeholder="field.placeholder || ('请输入' + field.label)"
          :required="field.required"
          :data-test="'field-' + field.key"
        />
        <van-field
          v-else-if="field.type === 'textarea'"
          v-model="form[field.key]"
          type="textarea"
          rows="2"
          autosize
          :label="field.label"
          :placeholder="field.placeholder || '选填'"
          :data-test="'field-' + field.key"
        />
        <van-cell
          v-else-if="field.type === 'switch'"
          :title="field.label"
          :data-test="'field-' + field.key"
        >
          <template #right-icon>
            <van-switch
              v-model="form[field.key]"
              size="20"
            />
          </template>
        </van-cell>
        <van-cell
          v-else-if="field.type === 'select'"
          :title="field.label"
          :value="selectText(field)"
          is-link
          :required="field.required"
          :data-test="'field-' + field.key"
          @click="openSelect(field)"
        />
      </template>
    </van-cell-group>

    <div
      v-if="canEdit"
      class="base-form__footer"
    >
      <van-button
        block
        round
        type="primary"
        :loading="saving"
        data-test="base-save"
        @click="submit"
      >
        保存
      </van-button>
      <van-button
        v-if="isEdit"
        block
        round
        :loading="saving"
        data-test="base-delete"
        @click="handleDelete"
      >
        删除
      </van-button>
    </div>

    <van-action-sheet
      v-model:show="selectVisible"
      :actions="selectActions"
      cancel-text="取消"
      @select="onSelect"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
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
const isEdit = computed(() => !!route.params.id)
const canEdit = computed(() => cfg && userStore.hasBtn(cfg.menuUrl, 1))

const form = reactive({})
const saving = ref(false)
const selectVisible = ref(false)
const currentField = ref(null)

function initForm () {
  if (!cfg) return
  Object.assign(form, cfg.preset || {})
  cfg.fields.forEach((field) => {
    if (field.type === 'switch') {
      form[field.key] = field.default != null ? field.default : false
    } else {
      form[field.key] = field.default != null ? field.default : ''
    }
  })
}

function selectText (field) {
  const value = form[field.key]
  const option = (field.options || []).find(o => o.value === value)
  return option ? option.text : '请选择'
}

const selectActions = computed(() => {
  if (!currentField.value) return []
  return (currentField.value.options || []).map(o => ({ name: o.text, value: o.value }))
})

function openSelect (field) {
  if (!canEdit.value) return
  currentField.value = field
  selectVisible.value = true
}

function onSelect (action) {
  if (currentField.value) {
    form[currentField.value.key] = action.value
  }
  selectVisible.value = false
}

async function loadInfo () {
  if (!isEdit.value) return
  const res = await api.info(route.params.id)
  const info = res && res.data && (res.data.info || res.data)
  if (!info) {
    showToast('数据不存在')
    router.back()
    return
  }
  Object.keys(form).forEach((key) => {
    if (info[key] !== undefined && info[key] !== null) {
      form[key] = info[key]
    }
  })
}

function buildPayload () {
  const payload = { ...form }
  if (isEdit.value) payload.id = Number(route.params.id)
  cfg.fields.forEach((field) => {
    if (field.type === 'number' && payload[field.key] !== '' && payload[field.key] != null) {
      payload[field.key] = Number(payload[field.key])
    }
  })
  return payload
}

async function submit () {
  if (!canEdit.value) {
    showToast('没有编辑权限')
    return
  }
  for (const field of cfg.fields) {
    if (field.required && (form[field.key] === '' || form[field.key] == null)) {
      showToast(`请输入${field.label}`)
      return
    }
  }
  saving.value = true
  try {
    const payload = buildPayload()
    const res = isEdit.value ? await api.update(payload) : await api.add(payload)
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

function handleDelete () {
  showConfirmDialog({
    title: '提示',
    message: `确认删除该${cfg.title}吗？`
  }).then(async () => {
    try {
      const res = await api.del(Number(route.params.id))
      if (res && res.code === 200) {
        showToast('删除成功')
        router.back()
      }
    } catch {
      // 请求层已提示
    }
  }).catch(() => {})
}

function goBack () {
  router.back()
}

onMounted(async () => {
  if (!cfg) {
    router.replace('/base')
    return
  }
  if (!canEdit.value) {
    showToast('没有编辑权限')
    router.back()
    return
  }
  initForm()
  await loadInfo()
})
</script>

<style lang="less" scoped>
.base-form {
  min-height: 100%;
  padding-bottom: 24px;
  background: var(--jsh-page-bg, #f7f8fa);

  &__footer {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin: 20px 16px 0;
  }
}
</style>
