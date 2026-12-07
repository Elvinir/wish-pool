// points.js — 香火值系统
// 【铁律】香火的计量公式与各级门槛是神界铁律，全服统一、不可更改。
// 【可换】只有「神位名称」是命名规则（NamingRule），默认用系统规则，
//        用户可自定义；未来联网加入好友神境后，可切换显示神境的命名。

// 固定门槛（不可更改）：index = 神位阶数
// 曲线前缓后陡——低阶给点甜头，高阶要靠长年累月的投币。
export const LEVEL_MIN = [0, 10, 40, 120, 300, 700, 1600];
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

/* ================= 计量公式（保密 · 不可更改） ================= */

// 神界节奏常数：整体放慢倍数（越大越慢）。与门槛解耦，是唯一的快慢旋钮。
export const PACE_DIVISOR = 100;

// 基准速率：按「正常收入」推算，默认每月可稳定存下 1500 元。
// 愿望的「期望完成天数」由此推出——存得比它快算加速，慢则算拖沓。
export const BASELINE_MONTHLY = 1500;
const DAILY_BASELINE = BASELINE_MONTHLY / 30; // ≈ 50 元/天

// 金额指数：>1 时大额更占优、小额更吃亏（小额愿望给得极少）
const AMOUNT_EXP = 0.8;

// 加速加成上限（+25%）与小额豁免阈值
const ACCEL_MAX = 0.25;
const SMALL_REF = 1000; // 达到此金额才可拿满加速加成

// 拖沓减权下限 / 指数
const SLOW_FLOOR = 0.4;
const SLOW_EXP = 0.8;

// 挪用减权：每次 -6%，另按「挪用额/愿望金额」最多再 -40%，下限 0.5
const BORROW_PER_COUNT = 0.06;
const BORROW_RATIO_MAX = 0.4;
const BORROW_FLOOR = 0.5;

/**
 * 完成愿望获得的香火。
 * @param {number} effectiveTarget 实际达成的金额（平替达成时为平替价）
 * @param {number} daysTaken       从许愿到达成经过的天数
 * @param {object} [stats]         { borrowCount, borrowTotal } 挪用统计（可选）
 * @returns {number} 香火（保留 2 位小数，最少 0.01）
 */
export function calcGain(effectiveTarget, daysTaken, stats = {}) {
  const target = Math.max(0.01, Number(effectiveTarget) || 0.01);
  const days = Math.max(0, Number(daysTaken) || 0);

  // 1) 金额基数：钱越多越多，但小额被指数压得很低
  const base = Math.pow(target, AMOUNT_EXP) / PACE_DIVISOR;

  // 2) 速度权重
  const expectedDays = target / DAILY_BASELINE;      // 按基准速率本该花多少天
  const pace = expectedDays / Math.max(days, 0.5);    // >1 比基准快，<1 比基准慢
  let speedWeight = 1;
  if (pace >= 1) {
    // 快于基准：小幅加成；金额越小加成越少（小愿望攒得快是理所当然）
    const accel = Math.min(1, (pace - 1) / 2);
    const sizeFactor = Math.min(1, target / SMALL_REF);
    speedWeight = 1 + ACCEL_MAX * accel * sizeFactor;
  } else {
    // 慢于基准：明显拖沓则减权
    speedWeight = Math.max(SLOW_FLOOR, Math.pow(pace, SLOW_EXP));
  }

  // 3) 挪用权重：借得越多、越频繁，香火越少
  const borrowCount = Math.max(0, Math.floor(Number(stats.borrowCount) || 0));
  const borrowTotal = Math.max(0, Number(stats.borrowTotal) || 0);
  const borrowWeight = Math.max(
    BORROW_FLOOR,
    1 - BORROW_PER_COUNT * borrowCount - BORROW_RATIO_MAX * Math.min(1, borrowTotal / target),
  );

  const gain = base * speedWeight * borrowWeight;
  return Math.max(0.01, Math.round(gain * 100) / 100);
}

/* ================= 神位计算 ================= */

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
  return Math.max(0, Math.min(100, Math.round(((points - lo) / (hi - lo)) * 100)));
}

// 升阶所需提示文案（保守展示，不泄露公式）
export function levelHint(points, names = DEFAULT_NAMES) {
  const idx = levelIndex(points);
  const list = Array.isArray(names) && names.length === LEVEL_COUNT ? names : DEFAULT_NAMES;
  if (idx >= LEVEL_COUNT - 1) return '已至无上之境';
  return `距「${list[idx + 1]}」还需 ${fmtPoints(LEVEL_MIN[idx + 1] - points)} 缕香火`;
}

/* ================= 展示格式化 ================= */

// 香火值允许小数：最多 2 位，去掉多余的 0
export function fmtPoints(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return v.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
