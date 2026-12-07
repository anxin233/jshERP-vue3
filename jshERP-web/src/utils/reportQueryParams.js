/**
 * 纯函数：报表/对账/日志列表的后端查询参数白名单构造器（无浏览器/Vite 依赖，可独立单测）
 */

export function filterObj(obj) {
  if (!(typeof obj === 'object') || obj === null) {
    return
  }

  for (const key in obj) {
    if (
      Object.prototype.hasOwnProperty.call(obj, key) &&
      (obj[key] == null || obj[key] === undefined || obj[key] === '')
    ) {
      delete obj[key]
    }
  }
  return obj
}

/** 采购/销售/零售统计：仅传后端白名单参数，避免 createTimeRange、isorter 等导致 400 */
export function buildBuySaleReportQueryParams(queryParam, ipagination) {
  let param = {
    materialParam: queryParam.materialParam != null ? queryParam.materialParam : '',
    beginTime: queryParam.beginTime,
    endTime: queryParam.endTime,
    mpList: queryParam.mpList,
    organId: queryParam.organId,
    depotId: queryParam.depotId,
    categoryId: queryParam.categoryId,
    organizationId: queryParam.organizationId,
    currentPage: ipagination.current,
    pageSize: ipagination.pageSize - 1
  }
  param = filterObj(param)
  param.materialParam = queryParam.materialParam != null ? queryParam.materialParam : ''
  if (param.beginTime == null) param.beginTime = queryParam.beginTime || ''
  if (param.endTime == null) param.endTime = queryParam.endTime || ''
  return param
}

/** 进销存统计列表查询参数 */
export function buildInOutStockQueryParams(queryParam, ipagination, depotSelected) {
  let param = {
    materialParam: queryParam.materialParam != null ? queryParam.materialParam : '',
    beginTime: queryParam.beginTime,
    endTime: queryParam.endTime,
    mpList: queryParam.mpList,
    categoryId: queryParam.categoryId,
    currentPage: ipagination.current,
    pageSize: ipagination.pageSize - 1
  }
  if (depotSelected && depotSelected.length > 0) {
    param.depotIds = depotSelected.join()
  }
  param = filterObj(param)
  param.materialParam = queryParam.materialParam != null ? queryParam.materialParam : ''
  if (param.beginTime == null) param.beginTime = queryParam.beginTime || ''
  if (param.endTime == null) param.endTime = queryParam.endTime || ''
  return param
}

/** 进销存统计总计金额查询参数 */
export function buildInOutStockCountMoneyParams(queryParam, depotSelected) {
  let param = {
    materialParam: queryParam.materialParam != null ? queryParam.materialParam : '',
    endTime: queryParam.endTime,
    categoryId: queryParam.categoryId
  }
  if (depotSelected && depotSelected.length > 0) {
    param.depotIds = depotSelected.join()
  }
  param = filterObj(param)
  param.materialParam = queryParam.materialParam != null ? queryParam.materialParam : ''
  if (param.endTime == null) param.endTime = queryParam.endTime || ''
  return param
}

/** 入库/出库明细：仅传后端白名单参数，保留 column/order，避免 createTimeRange、field 导致 400 */
export function buildInOutDetailQueryParams(queryParam, ipagination, isorter) {
  const sort = isorter || {}
  let param = {
    organId: queryParam.organId,
    number: queryParam.number != null ? queryParam.number : '',
    materialParam: queryParam.materialParam != null ? queryParam.materialParam : '',
    depotId: queryParam.depotId,
    beginTime: queryParam.beginTime,
    endTime: queryParam.endTime,
    type: queryParam.type,
    creator: queryParam.creator,
    categoryId: queryParam.categoryId,
    organizationId: queryParam.organizationId,
    remark: queryParam.remark != null ? queryParam.remark : '',
    column: sort.column || 'createTime',
    order: sort.order || 'desc',
    currentPage: ipagination.current,
    pageSize: ipagination.pageSize - 1
  }
  param = filterObj(param)
  param.number = queryParam.number != null ? queryParam.number : ''
  param.materialParam = queryParam.materialParam != null ? queryParam.materialParam : ''
  param.remark = queryParam.remark != null ? queryParam.remark : ''
  param.type = queryParam.type || ''
  if (param.beginTime == null) param.beginTime = queryParam.beginTime || ''
  if (param.endTime == null) param.endTime = queryParam.endTime || ''
  return param
}

/** 调拨明细：仅传后端白名单参数，保留 column/order，避免 createTimeRange、field 导致 400 */
export function buildAllocationDetailQueryParams(queryParam, ipagination, isorter) {
  const sort = isorter || {}
  let param = {
    number: queryParam.number != null ? queryParam.number : '',
    materialParam: queryParam.materialParam != null ? queryParam.materialParam : '',
    depotId: queryParam.depotId,
    depotIdF: queryParam.depotIdF,
    categoryId: queryParam.categoryId,
    organizationId: queryParam.organizationId,
    beginTime: queryParam.beginTime,
    endTime: queryParam.endTime,
    subType: queryParam.subType,
    remark: queryParam.remark != null ? queryParam.remark : '',
    column: sort.column || 'createTime',
    order: sort.order || 'desc',
    currentPage: ipagination.current,
    pageSize: ipagination.pageSize - 1
  }
  param = filterObj(param)
  param.number = queryParam.number != null ? queryParam.number : ''
  param.materialParam = queryParam.materialParam != null ? queryParam.materialParam : ''
  param.remark = queryParam.remark != null ? queryParam.remark : ''
  param.subType = queryParam.subType || '调拨'
  if (param.beginTime == null) param.beginTime = queryParam.beginTime || ''
  if (param.endTime == null) param.endTime = queryParam.endTime || ''
  return param
}

/** 入库/出库汇总：仅传后端白名单参数，保留 column/order，避免 createTimeRange、field 导致 400 */
export function buildInOutMaterialCountQueryParams(queryParam, ipagination, isorter) {
  const sort = isorter || {}
  let param = {
    materialParam: queryParam.materialParam != null ? queryParam.materialParam : '',
    beginTime: queryParam.beginTime,
    endTime: queryParam.endTime,
    type: queryParam.type,
    organId: queryParam.organId,
    depotId: queryParam.depotId,
    categoryId: queryParam.categoryId,
    organizationId: queryParam.organizationId,
    column: sort.column || 'createTime',
    order: sort.order || 'desc',
    currentPage: ipagination.current,
    pageSize: ipagination.pageSize - 1
  }
  param = filterObj(param)
  param.materialParam = queryParam.materialParam != null ? queryParam.materialParam : ''
  param.type = queryParam.type || ''
  if (param.beginTime == null) param.beginTime = queryParam.beginTime || ''
  if (param.endTime == null) param.endTime = queryParam.endTime || ''
  return param
}

/** 客户/供应商对账：仅传后端白名单参数，避免 createTimeRange、field 导致 400 */
export function buildStatementAccountQueryParams(queryParam, ipagination) {
  let hasDebt = queryParam.hasDebt
  if (hasDebt !== undefined && hasDebt !== null && hasDebt !== '') {
    hasDebt = Number(hasDebt)
    if (Number.isNaN(hasDebt)) {
      hasDebt = undefined
    }
  } else {
    hasDebt = undefined
  }
  let param = {
    beginTime: queryParam.beginTime,
    endTime: queryParam.endTime,
    supplierType: queryParam.supplierType,
    organId: queryParam.organId,
    hasDebt: hasDebt,
    currentPage: ipagination.current,
    pageSize: ipagination.pageSize - 1
  }
  param = filterObj(param)
  param.beginTime = queryParam.beginTime || ''
  param.endTime = queryParam.endTime || ''
  param.supplierType = queryParam.supplierType || ''
  return param
}

/** 日志管理 /log/list：search 仅含后端解析字段，不传 createTimeRange、field、column/order */
export function buildLogListQueryParams(queryParam, ipagination) {
  const search = {
    operation: queryParam.operation != null ? queryParam.operation : '',
    content: queryParam.content != null ? queryParam.content : '',
    userInfo: queryParam.userInfo != null ? queryParam.userInfo : '',
    clientIp: queryParam.clientIp != null ? queryParam.clientIp : '',
    tenantLoginName: queryParam.tenantLoginName != null ? queryParam.tenantLoginName : '',
    tenantType: queryParam.tenantType != null ? queryParam.tenantType : '',
    beginTime: queryParam.beginTime || '',
    endTime: queryParam.endTime || ''
  }
  return filterObj({
    search: JSON.stringify(search),
    currentPage: ipagination.current,
    pageSize: ipagination.pageSize
  })
}
