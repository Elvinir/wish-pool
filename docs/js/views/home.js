// views/home.js — 主屏：分类分区 + 愿望简化卡片（金额小→大）
import { $, ICONS, escapeHtml, fmtMoney, monthKey } from '../core.js';
import { levelProgress, fmtPoints } from '../points.js';
import { toast, dialog, confirmDlg, levelUpFx } from '../ui.js';
import { completeWish, trashWish } from '../ops.js';
import { activeNames } from '../store.js';

function wishLedgerDialog(store, wish) {
  const txs = store.data.transactions.filter((t) => t.wishId === wish.id).sort((a, b) => b.createdAt - a.createdAt);
  const net = store.netSaved(wish.id);
  const rows = txs.map((t) => `
    <div class="ledger-item">
      <div class="li-date">${escapeHtml(t.date)}</div>
      <div class="li-body">
        <div class="li-note">${t.note ? escapeHtml(t.note) : (t.type === 'deposit' ? '投币入池' : '临时借用')}</div>
      </div>
      <div class="li-amt ${t.type === 'deposit' ? 'plus' : 'minus'}">${t.type === 'deposit' ? '+' : '−'}${fmtMoney(t.amount)}</div>
    </div>`).join('') || `<div class="empty" style="padding:20px">还没有投过硬币</div>`;
  dialog({
    title: escapeHtml(wish.title),
    sub: `存款明细 · 当前池中 ¥${fmtMoney(net)} / ¥${fmtMoney(wish.target)}`,
    bodyHTML: `<div class="ledger-list" style="max-height:56vh;overflow:auto">${rows}</div>`,
  });
}

function renderLimitBanner(store) {
  const limit = store.data.profile.monthlyLimit;
  const mk = monthKey();
  if (!(limit > 0)) {
    return `<div class="limit-banner" data-act="set-limit">
      <div class="lb-top"><span>💰 本月投币上限未设置</span><b>去设置 ›</b></div>
      <div class="lb-note">每月给自己一个度，许愿不贪杯 · 点击设置</div>
    </div>`;
  }
  const spent = store.monthDeposited(mk);
  const pct = Math.min(100, Math.round((spent / limit) * 100));
  const cls = spent > limit ? 'over' : spent > limit * 0.8 ? 'warn' : '';
  const note = spent > limit
    ? '本月上限已到 · 下月再投也不迟，愿望池跑不掉'
    : spent > limit * 0.8 ? '接近本月上限，投币请三思' : `本月还可投 ¥${fmtMoney(Math.max(0, limit - spent))}`;
  return `<div class="limit-banner ${cls}">
    <div class="lb-top"><span>${mk} 已投</span><b>¥${fmtMoney(spent)} / ¥${fmtMoney(limit)}</b></div>
    <div class="limit-bar"><i style="width:${pct}%"></i></div>
    <div class="lb-note">${note}</div>
  </div>`;
}

export function render({ app, navigate }) {
  const store = app.store;
  const view = $('#view');
  const wishes = store.activeWishes();
  const cats = store.data.categories;

  let zonesHTML = '';
  cats.forEach((cat) => {
    const items = wishes.filter((w) => w.categoryId === cat.id).sort((a, b) => a.target - b.target);
    const zoneSum = items.reduce((s, w) => s + w.target, 0);
    const cards = items.map((w) => {
      const net = store.netSaved(w.id);
      const pct = Math.min(100, w.target > 0 ? Math.round((net / w.target) * 100) : 100);
      const ready = net >= w.target;
      return `<div class="wish-card" data-wish="${w.id}">
        <span class="wc-bar" style="background:${cat.color}"></span>
        <div class="wc-main" data-goto="${w.id}">
          <div class="wc-title">${escapeHtml(w.title)}</div>
          <div class="wc-sub">
            <span class="wc-progress"><i style="width:${pct}%;background:${cat.color}"></i></span>
            <span class="wc-pct" style="color:${ready ? 'var(--green)' : cat.color}">${pct}%</span>
            <span class="wc-amount">¥${fmtMoney(w.target)}</span>
          </div>
        </div>
        <div class="wc-ops">
          <button class="icon-btn" data-ledger="${w.id}" title="存款明细">${ICONS.book}</button>
          ${ready ? `<button class="done-btn" data-done="${w.id}" title="攒够了，达成它">${ICONS.check}</button>` : ''}
        </div>
      </div>`;
    }).join('');
    zonesHTML += `<section class="zone" data-zone="${cat.id}">
      <div class="zone-head">
        <span class="zone-dot" style="background:${cat.color}"></span>
        <span class="zone-name">${escapeHtml(cat.name)}</span>
        <span class="zone-count">${items.length} 愿</span>
        <span class="zone-sum">共 ¥${fmtMoney(zoneSum)}</span>
      </div>
      ${items.length ? cards : `<div class="zone-empty">— 此区空空如也 · 点右下角 ＋ 许愿 —</div>`}
    </section>`;
  });

  view.innerHTML = renderLimitBanner(store) + (wishes.length
    ? zonesHTML
    : `<div class="empty"><div class="e-coin">🪙</div>愿望池还是空的<br>点右下角 ＋ 投下第一枚硬币<div class="e-btn"><button class="btn primary" data-goto-new="1">开始许愿</button></div></div>`);

  view.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', (e) => {
    e.stopPropagation();
    navigate(`#/wish/${el.dataset.goto}`);
  }));
  view.querySelectorAll('[data-goto-new]').forEach((el) => el.addEventListener('click', () => navigate('#/new')));
  view.querySelectorAll('[data-ledger]').forEach((el) => el.addEventListener('click', (e) => {
    e.stopPropagation();
    wishLedgerDialog(store, store.wishById(el.dataset.ledger));
  }));
  view.querySelectorAll('[data-done]').forEach((el) => el.addEventListener('click', async (e) => {
    e.stopPropagation();
    const id = el.dataset.done;
    const wish = store.wishById(id);
    if (!(await confirmDlg(`愿望「${escapeHtml(wish.title)}」真的攒够了，要达成它吗？`))) return;
    const r = completeWish(store, id);
    toast(`愿望达成 · 香火 +${fmtPoints(r.gain)} 🪙`);
    if (r.leveledUp) levelUpFx(r.before, r.after, activeNames(store.data));
    window.dispatchEvent(new Event('wp:data'));
    render({ app, navigate });
  }));
  const setLimit = view.querySelector('[data-act="set-limit"]');
  if (setLimit) setLimit.addEventListener('click', () => navigate('#/settings'));
}
