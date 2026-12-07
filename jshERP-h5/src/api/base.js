import request from './request'

// ---------- 通用：基础资料 CRUD（path 为后端模块前缀） ----------
function listApi (path) {
  return params => request.get(`/${path}/list`, { params })
}
function infoApi (path) {
  return id => request.get(`/${path}/info`, { params: { id } })
}
function addApi (path) {
  return data => request.post(`/${path}/add`, data)
}
function updateApi (path) {
  return data => request.put(`/${path}/update`, data)
}
function deleteApi (path) {
  return id => request.delete(`/${path}/delete`, { params: { id } })
}

export const getSupplierList = listApi('supplier')
export const getSupplierInfo = infoApi('supplier')
export const addSupplier = addApi('supplier')
export const updateSupplier = updateApi('supplier')
export const deleteSupplier = deleteApi('supplier')

export const getDepotList = listApi('depot')
export const getDepotInfo = infoApi('depot')
export const addDepot = addApi('depot')
export const updateDepot = updateApi('depot')
export const deleteDepot = deleteApi('depot')

export const getAccountList = listApi('account')
export const getAccountInfo = infoApi('account')
export const addAccount = addApi('account')
export const updateAccount = updateApi('account')
export const deleteAccount = deleteApi('account')

export const getInOutItemList = listApi('inOutItem')
export const getInOutItemInfo = infoApi('inOutItem')
export const addInOutItem = addApi('inOutItem')
export const updateInOutItem = updateApi('inOutItem')
export const deleteInOutItem = deleteApi('inOutItem')

export const getPersonList = listApi('person')
export const getPersonInfo = infoApi('person')
export const addPerson = addApi('person')
export const updatePerson = updateApi('person')
export const deletePerson = deleteApi('person')

// ---------- 商品轻维护 ----------
export function getMaterialList (params) {
  return request.get('/material/list', { params })
}
export function getMaterialInfo (id) {
  return request.get('/material/info', { params: { id } })
}
export function getMaterialExtendList (materialId) {
  return request.get('/materialsExtend/getDetailList', { params: { materialId } })
}
export function getDepotAllListWithStock (mId) {
  return request.get('/depot/getAllListWithStock', { params: { mId } })
}
export function updateMaterial (data) {
  return request.put('/material/update', data)
}

const supplierApi = { list: getSupplierList, info: getSupplierInfo, add: addSupplier, update: updateSupplier, del: deleteSupplier }

export const API_MAP = {
  supplier: supplierApi,
  customer: supplierApi,
  member: supplierApi,
  depot: { list: getDepotList, info: getDepotInfo, add: addDepot, update: updateDepot, del: deleteDepot },
  account: { list: getAccountList, info: getAccountInfo, add: addAccount, update: updateAccount, del: deleteAccount },
  inout: { list: getInOutItemList, info: getInOutItemInfo, add: addInOutItem, update: updateInOutItem, del: deleteInOutItem },
  person: { list: getPersonList, info: getPersonInfo, add: addPerson, update: updatePerson, del: deletePerson }
}
