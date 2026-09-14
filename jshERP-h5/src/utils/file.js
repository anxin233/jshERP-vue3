// 附件访问地址（与 PC getFileAccessHttpUrl 一致：/systemConfig/static/{path}）
export function fileUrl (path) {
  if (!path) return ''
  if (/^https?:/i.test(path)) return path
  const base = import.meta.env.VITE_APP_API_BASE || '/jshERP-boot'
  return `${base}/systemConfig/static/${path}`
}

export function isImage (path) {
  return /\.(gif|jpg|jpeg|png)$/i.test(path || '')
}
