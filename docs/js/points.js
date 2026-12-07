// points.js — 香火值系统
// 【铁律】香火的计量公式与各级门槛是神界铁律，全服统一、不可更改。
// 【可换】只有「神位名称」是命名规则（NamingRule），默认用系统规则，
//        用户可自定义；未来联网加入好友神境后，可切换显示神境的命名规则。

// 固定门槛（不可更改）：index = 神位阶数
export const LEVEL_MIN = [0, 60, 180, 450, 800, 1300, 2600];
export const LEVEL_COUNT = LEVEL_MIN.length;

// 系统默认命名规则
export const DEFAULT_NAMES = [
  '世间微尘',
  '道观扫洒小友',
  '小吉签',
  '许愿池里的王八',
  '准备跳龙门的锦鲤',
  '开始镜子里看不到自己咯',
  '拥有无上权柄',
];

// 完成愿望获得的香火（内部公式，保密且不可更改）
// base = target^0.72（钱越多越多）；速度乘数 1.0 ~ 1.6（90 天内完成有加成，越快越高）
// PACE_DIVISOR = 神界节奏常数：整体放慢倍数（越大越慢），当前为 10。
//   调此常数是唯一的「节奏旋钮」，门槛（LEVEL_MIN）与之无关、保持不变。
export const PACE_DIVISOR = 10;

export function calcGain(effectiveTarget, daysTaken) {
  const target = Math.max(1, Number(effectiveTarget) || 1);
  const days = Math.max(0, Number(daysTaken) || 0);
  const base = Math.pow(target, 0.72);
  const speedMult = 1 + 0.6 * Math.max(0, (90 - days) / 90);
  return Math.max(1, Math.round((base * speedMult) / PACE_DIVISOR));
}

export function levelIndex(points) {
  let idx = 0;
  for (let i = 0; i < LEVEL_MIN.length; i++) if (points >= LEVEL_MIN[i]) idx = i;
  return idx;
}

// names 为命名规则数组（长度 = LEVEL_COUNT）；缺省用系统默认
export function levelTitle(points, names = DEFAULT_NAMES) {
  const list = Array.isArray(names) && names.length === LEVEL_COUNT ? names : DEFAULT_NAMES;
  return list[levelIndex(points)];
}

// 距下一级的进度 [0,100]
export function levelProgress(points) {
  const idx = levelIndex(points);
  if (idx >= LEVEL_COUNT - 1) return 100;
  const lo = LEVEL_MIN[idx], hi = LEVEL_MIN[idx + 1];
  return Math.round(((points - lo) / (hi - lo)) * 100);
}

// 升阶所需提示文案（保守展示，不泄露公式）
export function levelHint(points, names = DEFAULT_NAMES) {
  const idx = levelIndex(points);
  const list = Array.isArray(names) && names.length === LEVEL_COUNT ? names : DEFAULT_NAMES;
  if (idx >= LEVEL_COUNT - 1) return '已至无上之境';
  return `距「${list[idx + 1]}」还需 ${LEVEL_MIN[idx + 1] - points} 缕香火`;
}
