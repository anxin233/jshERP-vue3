import request from './request'

// 单据编号（返回 { defaultNumber: '00000000747' }）
export function buildNumber () {
  return request.get('/sequence/buildNumber')
}

// 新增单据（info/rows 两段 JSON 字符串）
export function addDepotHeadAndDetail (data) {
  return request.post('/depotHead/addDepotHeadAndDetail', data)
}

// 编辑单据
export function updateDepotHeadAndDetail (data) {
  return request.put('/depotHead/updateDepotHeadAndDetail', data)
}

// 按单据编号查主表（返回 DepotHeadVo4List，含 operTimeStr）
export function getBillDetailByNumber (number) {
  return request.get('/depotHead/getDetailByNumber', { params: { number } })
}

// 按 id 查主表
export function getBillInfo (id) {
  return request.get('/depotHead/info', { params: { id } })
}

// 单据明细（headerId/mpList/linkType）
export function getDetailList (params) {
  return request.get('/depotItem/getDetailList', { params })
}

// 单据列表（search 为 JSON 字符串）
export function getBillList (params) {
  return request.get('/depotHead/list', { params })
}

// 审核/反审核
export function batchSetStatus (data) {
  return request.post('/depotHead/batchSetStatus', data)
}

// 附件上传（axios 自动设置 multipart 边界）
export function uploadFile (file, biz = 'bill') {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('biz', biz)
  return request.post('/systemConfig/upload', formData)
}
