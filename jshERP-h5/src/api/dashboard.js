import request from './request'

// 首页统计：今日/昨日/本月/今年的采购、销售、零售额（admin 返回空对象，非 admin 返回数值或 '***'）
export function getBuyAndSaleStatistics () {
  return request.get('/depotHead/getBuyAndSaleStatistics')
}
