// 基础资料类型与字段配置（P9：配置驱动列表/表单）
// 字段类型：input | number | switch | textarea | select
export const BASE_TYPES = {
  supplier: {
    key: 'supplier',
    title: '供应商',
    menuUrl: '/system/vendor',
    preset: { type: '供应商' },
    listSearchKey: 'supplier',
    nameKey: 'supplier',
    fields: [
      { key: 'supplier', label: '名称', type: 'input', required: true, placeholder: '请输入供应商名称' },
      { key: 'contacts', label: '联系人', type: 'input' },
      { key: 'phoneNum', label: '手机号码', type: 'input', inputType: 'tel' },
      { key: 'telephone', label: '联系电话', type: 'input', inputType: 'tel' },
      { key: 'email', label: '电子邮箱', type: 'input' },
      { key: 'fax', label: '传真', type: 'input' },
      { key: 'address', label: '地址', type: 'input' },
      { key: 'taxNum', label: '纳税人识别号', type: 'input' },
      { key: 'bankName', label: '开户行', type: 'input' },
      { key: 'accountNumber', label: '账号', type: 'input' },
      { key: 'taxRate', label: '税率(%)', type: 'number' },
      { key: 'beginNeedPay', label: '期初应付', type: 'number' },
      { key: 'sort', label: '排序', type: 'number' },
      { key: 'remark', label: '备注', type: 'textarea' }
    ]
  },
  customer: {
    key: 'customer',
    title: '客户',
    menuUrl: '/system/customer',
    preset: { type: '客户' },
    listSearchKey: 'supplier',
    nameKey: 'supplier',
    fields: [
      { key: 'supplier', label: '名称', type: 'input', required: true, placeholder: '请输入客户名称' },
      { key: 'contacts', label: '联系人', type: 'input' },
      { key: 'phoneNum', label: '手机号码', type: 'input', inputType: 'tel' },
      { key: 'telephone', label: '联系电话', type: 'input', inputType: 'tel' },
      { key: 'email', label: '电子邮箱', type: 'input' },
      { key: 'fax', label: '传真', type: 'input' },
      { key: 'address', label: '地址', type: 'input' },
      { key: 'taxNum', label: '纳税人识别号', type: 'input' },
      { key: 'bankName', label: '开户行', type: 'input' },
      { key: 'accountNumber', label: '账号', type: 'input' },
      { key: 'taxRate', label: '税率(%)', type: 'number' },
      { key: 'beginNeedGet', label: '期初应收', type: 'number' },
      { key: 'sort', label: '排序', type: 'number' },
      { key: 'remark', label: '备注', type: 'textarea' }
    ]
  },
  member: {
    key: 'member',
    title: '会员',
    menuUrl: '/system/member',
    preset: { type: '会员' },
    listSearchKey: 'supplier',
    nameKey: 'supplier',
    fields: [
      { key: 'supplier', label: '会员卡号', type: 'input', required: true, placeholder: '请输入会员卡号' },
      { key: 'contacts', label: '联系人', type: 'input' },
      { key: 'phoneNum', label: '手机号码', type: 'input', inputType: 'tel' },
      { key: 'telephone', label: '联系电话', type: 'input', inputType: 'tel' },
      { key: 'email', label: '电子邮箱', type: 'input' },
      { key: 'sort', label: '排序', type: 'number' },
      { key: 'remark', label: '备注', type: 'textarea' }
    ]
  },
  depot: {
    key: 'depot',
    title: '仓库',
    menuUrl: '/system/depot',
    listSearchKey: 'name',
    nameKey: 'name',
    fields: [
      { key: 'name', label: '仓库名称', type: 'input', required: true },
      { key: 'principal', label: '负责人', type: 'input' },
      { key: 'address', label: '仓库地址', type: 'input' },
      { key: 'truckage', label: '仓储费', type: 'number' },
      { key: 'warehousing', label: '搬运费', type: 'number' },
      { key: 'isDefault', label: '设为默认', type: 'switch' },
      { key: 'sort', label: '排序', type: 'number' },
      { key: 'remark', label: '备注', type: 'textarea' }
    ]
  },
  account: {
    key: 'account',
    title: '结算账户',
    menuUrl: '/system/account',
    listSearchKey: 'name',
    nameKey: 'name',
    fields: [
      { key: 'name', label: '账户名称', type: 'input', required: true },
      { key: 'serialNo', label: '编号', type: 'input' },
      { key: 'initialAmount', label: '期初金额', type: 'number' },
      { key: 'isDefault', label: '设为默认', type: 'switch' },
      { key: 'sort', label: '排序', type: 'number' },
      { key: 'remark', label: '备注', type: 'textarea' }
    ]
  },
  inout: {
    key: 'inout',
    title: '收支项目',
    menuUrl: '/system/in_out_item',
    listSearchKey: 'name',
    nameKey: 'name',
    fields: [
      { key: 'name', label: '名称', type: 'input', required: true },
      {
        key: 'type',
        label: '类型',
        type: 'select',
        required: true,
        options: [
          { text: '收入', value: '收入' },
          { text: '支出', value: '支出' }
        ],
        default: '支出'
      },
      { key: 'sort', label: '排序', type: 'number' },
      { key: 'remark', label: '备注', type: 'textarea' }
    ]
  },
  person: {
    key: 'person',
    title: '经手人',
    menuUrl: '/system/person',
    listSearchKey: 'name',
    nameKey: 'name',
    fields: [
      { key: 'name', label: '姓名', type: 'input', required: true },
      {
        key: 'type',
        label: '类型',
        type: 'select',
        required: true,
        options: [
          { text: '销售员', value: '销售员' },
          { text: '仓管员', value: '仓管员' },
          { text: '财务员', value: '财务员' }
        ],
        default: '销售员'
      },
      { key: 'sort', label: '排序', type: 'number' }
    ]
  }
}

// 入口展示顺序
export const BASE_ORDER = ['supplier', 'customer', 'member', 'depot', 'account', 'inout', 'person']

export function getBaseType (key) {
  return BASE_TYPES[key] || null
}
