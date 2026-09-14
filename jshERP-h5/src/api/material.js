import request from './request'

// 商品搜索（名称/条码/规格，分页）
export function getMaterialBySelect (params) {
  return request.get('/material/findBySelect', { params })
}

// 简单关键词联想（返回 materialStr/barCode）
export function getMaterialByParam (q) {
  return request.get('/material/getMaterialByParam', { params: { q } })
}

// 条码查询（返回 billPrice、stock、meId 等，按 prefixNo 分派价格）
export function getMaterialByBarCode (params) {
  return request.get('/material/getMaterialByBarCode', { params })
}

// 商品库存报表（分页；depotIds 逗号串、materialParam 关键词、zeroStock 是否含零库存）
export function getListWithStock (params) {
  return request.get('/material/getListWithStock', { params })
}

// 商品各仓库库存分布
export function getMaterialDepotStock (params) {
  return request.get('/material/getMaterialDepotStock', { params })
}
