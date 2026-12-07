// ops.js — 愿望核心操作（存款 / 借用 / 达成 / 平替替换）
import { uid, todayStr } from './core.js';
import { calcGain, levelIndex } from './points.js';
import { toast } from './ui.js';

const daysBetween = (a, b) => Math.max(0, Math.round((b - a) / 86400000));

// d. 今天我先投 —— 存入钱款，自动记录日期，返回月度上限提醒信息
// 【扩展接口】若外部定义了 window.WishPoolWallet（未来接真实钱包/支付），
// 每次投币前会调用其 beforeDeposit(wish, amount)：
//   - 返回数字 → 以该金额入账（可做优惠券/汇率换算）
//   - 抛错 / 返回 false → 拦截本次投币
export function addDeposit(store, wishId, amount, note = '') {
  let amt = Math.round(Number(amount) * 100) / 100;
  if (!(amt > 0)) throw new Error('投币金额需大于 0');
  if (globalThis.WishPoolWallet?.beforeDeposit) {
    const r = globalThis.WishPoolWallet.beforeDeposit(store.wishById(wishId), amt);
    if (r === false) throw new Error('钱包未放行本次投币');
    if (typeof r === 'number' && r > 0) amt = Math.round(r * 100) / 100;
  }
  store.data.transactions.push({ id: uid('tx'), wishId, type: 'deposit', amount: amt, note: String(note || '').slice(0, 120), date: todayStr(), createdAt: Date.now() });
  const limit = store.data.profile.monthlyLimit;
  let limitHint = null;
  if (limit > 0) {
    const spent = store.monthDeposited();
    if (spent > limit) limitHint = { over: true, spent, limit };
    else if (spent > limit * 0.8) limitHint = { over: false, spent, limit };
  }
  store.persist();
  return { limitHint };
}

// e. 临时借用 —— 红色负数入账，自动记录日期与剩余
export function addBorrow(store, wishId, amount, note) {
  const amt = Math.round(Number(amount) * 100) / 100;
  if (!(amt > 0)) throw new Error('借用金额需大于 0');
  if (!note || !note.trim()) throw new Error('请写下借用的情况说明');
  const net = store.netSaved(wishId);
  if (amt > net) throw new Error(`池中余额仅 ¥${net}，借用不能超过余额`);
  store.data.transactions.push({ id: uid('tx'), wishId, type: 'borrow', amount: amt, note: String(note).slice(0, 120), date: todayStr(), createdAt: Date.now() });
  store.persist();
  return { net: store.netSaved(wishId) };
}

// h. 达成愿望（攒够打勾）→ 记入台账 + 发放香火；viaSubId 存在则为平替替换
export function completeWish(store, wishId, viaSubId = null) {
  const wish = store.wishById(wishId);
  if (!wish || wish.status !== 'active') throw new Error('愿望不存在或已完成');
  const net = store.netSaved(wishId);
  let basis = wish.target;
  if (viaSubId) {
    const sub = store.data.substitutes.find((s) => s.id === viaSubId);
    if (!sub) throw new Error('平替项不存在');
    if (net < sub.price) throw new Error('香火钱尚未攒够该平替');
    basis = sub.price;
  } else if (net < wish.target) {
    throw new Error('尚未攒够，无法打勾');
  }
  const days = daysBetween(wish.createdAt, Date.now());
  // 挪用统计：借得越多越频繁，香火权重越低
  const borrows = store.data.transactions.filter((t) => t.wishId === wishId && t.type === 'borrow');
  const stats = { borrowCount: borrows.length, borrowTotal: borrows.reduce((s, t) => s + t.amount, 0) };
  const gain = calcGain(basis, days, stats);
  const before = store.data.profile.points;
  const after = Math.round((before + gain) * 100) / 100;   // 香火允许小数，累加防浮点漂移
  wish.status = viaSubId ? 'replaced' : 'completed';
  wish.completedAt = todayStr();
  wish.points = gain;
  wish.viaSubId = viaSubId;
  store.data.profile.points = after;
  store.persist();
  return { gain, leveledUp: levelIndex(before) !== levelIndex(after), before, after };
}

// f. 新建平替子项
export function addSubstitute(store, wishId, name, desc, price) {
  if (!name.trim()) throw new Error('平替需要个名字');
  const p = Number(price);
  if (!(p > 0)) throw new Error('平替价格需大于 0');
  store.data.substitutes.push({ id: uid('sub'), wishId, name: String(name).slice(0, 40), desc: String(desc || '').slice(0, 300), price: Math.round(p * 100) / 100, createdAt: todayStr() });
  store.persist();
}

// 回收站：删除（软删除，记录保留）
export function trashWish(store, wishId) {
  const wish = store.wishById(wishId);
  if (!wish || wish.status === 'deleted') return;
  wish.status = 'deleted';
  wish.deletedAt = todayStr();
  store.persist();
}

export function restoreWish(store, wishId) {
  const wish = store.wishById(wishId);
  if (!wish || wish.status !== 'deleted') return;
  wish.status = 'active';
  wish.deletedAt = null;
  store.persist();
}

export function purgeWish(store, wishId) {
  const d = store.data;
  d.wishes = d.wishes.filter((w) => w.id !== wishId);
  d.transactions = d.transactions.filter((t) => t.wishId !== wishId);
  d.substitutes = d.substitutes.filter((s) => s.wishId !== wishId);
  store.persist();
}

