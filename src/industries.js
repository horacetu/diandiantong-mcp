// Industry endpoints published by the 店店通 open platform: one MCP service per industry, plus malls.
export const INDUSTRIES = [
  { id: 'catering', name: '餐饮', summary: '餐饮品牌开关店趋势、扩张方向、区域增减、周边竞对、销售攻店与选址初筛' },
  { id: 'retail', name: '零售', summary: '便利店、超市等零售品牌的门店网络、业态分类、周边画像、品牌对比与选址竞争格局' },
  { id: 'auto-service', name: '汽车后市场', summary: '汽服连锁品牌的门店网络、服务类型、周边画像、品牌对比与单店档案' },
  { id: 'hardware-building-materials', name: '五金建材', summary: '按品类与区域找五金建材终端门店，核对已有门店线索' },
  { id: 'mall', name: '商场', summary: '全国购物中心等商场的楼层与场内门店、入驻品牌、相似商场与业态缺口、周边楼盘、活动与舆情' },
];

// The argument is a closed set: an industry id or its exact Chinese name.
export function resolveIndustry(arg) {
  return INDUSTRIES.find((i) => i.id === arg || i.name === arg) ?? null;
}
