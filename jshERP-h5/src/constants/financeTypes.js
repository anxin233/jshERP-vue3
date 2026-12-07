// 财务单据类型配置（P10：配置驱动表单/列表/详情）
// rowKind：debt=欠款核销行 / account=账户金额行 / item=收支项目行
export const FINANCE_TYPES = {
  money_in: {
    key: 'money_in',
    title: '收款单',
    type: '收款',
    prefixNo: 'SK',
    menuUrl: '/financial/money_in',
    partner: 'customer',
    partnerLabel: '客户',
    partnerRequired: true,
    accountLabel: '收款账户',
    rowKind: 'debt',
    debt: { type: '出库', subType: '销售', organType: '客户' },
    totalLabel: '合计收款',
    receiveLabel: '实际收款',
    showDiscount: true
  },
  money_out: {
    key: 'money_out',
    title: '付款单',
    type: '付款',
    prefixNo: 'FK',
    menuUrl: '/financial/money_out',
    partner: 'supplier',
    partnerLabel: '供应商',
    partnerRequired: true,
    accountLabel: '付款账户',
    rowKind: 'debt',
    debt: { type: '入库', subType: '采购', organType: '供应商' },
    totalLabel: '合计付款',
    receiveLabel: '实际付款',
    showDiscount: true,
    negate: true
  },
  giro: {
    key: 'giro',
    title: '转账单',
    type: '转账',
    prefixNo: 'ZZ',
    menuUrl: '/financial/giro',
    partner: null,
    accountLabel: '付款账户',
    rowKind: 'account',
    receiveLabel: '实付金额',
    negate: true
  },
  item_in: {
    key: 'item_in',
    title: '收入单',
    type: '收入',
    prefixNo: 'SR',
    menuUrl: '/financial/item_in',
    partner: null,
    partnerOptional: true,
    partnerLabel: '往来单位',
    partnerPicker: 'customer',
    accountLabel: '收入账户',
    rowKind: 'item',
    itemType: '收入',
    totalLabel: '收入金额',
    receiveLabel: '收入金额'
  },
  item_out: {
    key: 'item_out',
    title: '支出单',
    type: '支出',
    prefixNo: 'ZC',
    menuUrl: '/financial/item_out',
    partner: null,
    partnerOptional: true,
    partnerLabel: '往来单位',
    partnerPicker: 'supplier',
    accountLabel: '支出账户',
    rowKind: 'item',
    itemType: '支出',
    totalLabel: '支出金额',
    receiveLabel: '支出金额',
    negate: true
  },
  advance_in: {
    key: 'advance_in',
    title: '收预付款',
    type: '收预付款',
    prefixNo: 'SYF',
    menuUrl: '/financial/advance_in',
    partner: 'member',
    partnerLabel: '付款会员',
    partnerRequired: true,
    rowKind: 'account',
    totalLabel: '合计金额',
    receiveLabel: '收款金额'
  }
}

export const FINANCE_ORDER = ['money_in', 'money_out', 'giro', 'item_in', 'item_out', 'advance_in']

export function getFinanceType (key) {
  return FINANCE_TYPES[key] || null
}
