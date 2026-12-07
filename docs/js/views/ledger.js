// views/ledger.js — 愿望实现台账
import { $, escapeHtml, fmtMoney } from '../core.js';
import { levelHint, fmtPoints } from '../points.js';
import { activeNames } from '../store.js';

export function render({ app, navigate }) {
  const store = app.store;
  const view = $('#view');
  const done = store.data.wishes
    .filter((w) => w.status === 'completed' || w.status === 'replaced')
    .sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));
  const totalGain = done.reduce((s, w) => s + (w.points || 0), 0);
  const totalMoney = done.reduce((s, w) => {
    const sub = w.viaSubId ? store.data.substitutes.find((x) => x.id === w.viaSubId) : null;
    return s + (sub ? sub.price : w.target);
  }, 0);

  view.innerHTML = `
    <div class="page-title">实现台账</div>
    <div class="page-sub">${levelHint(store.data.profile.points, activeNames(store.data))} · 每一次打勾都在喂养池中的神明</div>
    <div class="stat-strip">
      <div class="stat-cell"><div class="sc-num">${done.length}</div><div class="sc-label">实现愿望</div></div>
      <div class="stat-cell"><div class="sc-num">¥${fmtMoney(totalMoney)}</div><div class="sc-label">愿望总价值</div></div>
      <div class="stat-cell"><div class="sc-num">${fmtPoints(totalGain)}</div><div class="sc-label">累计香火</div></div>
    </div>
    ${done.length ? done.map((w) => {
      const cat = store.data.categories.find((c) => c.id === w.categoryId);
      const sub = w.viaSubId ? store.data.substitutes.find((x) => x.id === w.viaSubId) : null;
      const basis = sub ? sub.price : w.target;
      const days = Math.max(0, Math.round((new Date(w.completedAt) - w.createdAt) / 86400000));
      return `<div class="record-card" data-open="${w.id}">
        <div class="rc-top">
          <span class="zone-dot" style="background:${cat?.color || '#8b8998'}"></span>
          <span class="rc-title">${escapeHtml(w.title)}</span>
          ${sub ? '<span class="rc-badge sub">平替达成</span>' : '<span class="rc-badge">原愿达成</span>'}
          <span class="rc-pts">+${fmtPoints(w.points)}🪙</span>
        </div>
        <div class="rc-meta">
          <span>¥${fmtMoney(basis)}</span><span>历时 ${days} 天</span><span>${escapeHtml(w.completedAt)}</span>
        </div>
      </div>`;
    }).join('') : `<div class="empty"><div class="e-coin">📜</div>台账还空着<br>攒够第一个愿望，就在这里写下第一笔</div>`}`;

  view.querySelectorAll('[data-open]').forEach((el) => el.addEventListener('click', () => navigate(`#/wish/${el.dataset.open}`)));
}
