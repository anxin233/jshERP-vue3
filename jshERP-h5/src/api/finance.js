import request from './request'

// 单据编号（前缀 + defaultNumber）
export function buildNumber () {
  return request.get('/sequence/buildNumber')
}

// 财务单据：新增/编辑/详情/列表/审核
export function addAccountHeadAndDetail (data) {
  return request.post('/accountHead/addAccountHeadAndDetail', data)
}

export function updateAccountHeadAndDetail (data) {
  return request.put('/accountHead/updateAccountHeadAndDetail', data)
}

export function getAccountHeadInfo (id) {
  return request.get('/accountHead/info', { params: { id } })
}

export function getAccountHeadList (params) {
  return request.get('/accountHead/list', { params })
}

export function getAccountItemList (headerId) {
  return request.get('/accountItem/getDetailList', { params: { headerId } })
}

export function batchSetAccountStatus (data) {
  return request.post('/accountHead/batchSetStatus', data)
}

// 欠款单据（收款/付款核销用）
export function getDebtList (params) {
  return request.get('/depotHead/debtList', { params })
}

// 收支项目下拉
export function getInOutItemSelect (type) {
  return request.get('/inOutItem/findBySelect', { params: { type } })
}

// 财务单据按 id 查欠款核销明细（编辑回显用）
export function getAccountHeadByNumber (billNo) {
  return request.get('/accountHead/getDetailByNumber', { params: { billNo } })
}
