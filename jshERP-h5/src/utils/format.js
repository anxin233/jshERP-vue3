import dayjs from 'dayjs'

export function round2 (val) {
  const num = Number(val)
  if (Number.isNaN(num)) return 0
  return Math.round((num + Number.EPSILON) * 100) / 100
}

// 金额相乘（分单位换算，避免 0.1 * 3 = 0.30000000000000004）
export function multiply (a, b) {
  const x = Math.round(round2(a) * 100)
  const y = Math.round(round2(b) * 100)
  return Math.round((x * y) / 100) / 100
}

export function addAmount () {
  let sum = 0
  for (let i = 0; i < arguments.length; i++) {
    sum += Math.round(round2(arguments[i]) * 100)
  }
  return sum / 100
}

export function formatMoney (val) {
  const num = Number(val)
  if (Number.isNaN(num)) return '0.00'
  return num.toFixed(2)
}

export function nowDateTime () {
  return dayjs().format('YYYY-MM-DD HH:mm:ss')
}

export function formatStock (val) {
  const num = Number(val)
  return Number.isNaN(num) ? val : String(num)
}
