// views/trash.js — 哎呀，1元硬币没扔中（愿望回收站）
import { $, escapeHtml, fmtMoney } from '../core.js';
import { toast, confirmDlg } from '../ui.js';
import { restoreWish, purgeWish } from '../ops.js';

export function render({ app, navigate }) {
  const store = app.store;
  const view = $('#view');
  const trashed = store.data.wishes.filter((w) => w.status === 'deleted');

  view.innerHTML = `
    <div class="page-title">哎呀，1元硬币没扔中</div>
    <div class="trash-note">—— 愿望回收站 · 池底捞一捞，说不定还能捞回来 ——</div>
    ${trashed.length ? trashed.map((w) => `
      <div class="wish-card" style="opacity:.85">
        <span class="wc-bar" style="background:#8b8998"></span>
        <div class="wc-main" data-goto="${w.id}">
          <div class="wc-title">${escapeHtml(w.title)}</div>
          <div class="wc-sub"><span class="wc-amount">¥${fmtMoney(w.target)} · 弃于 ${escapeHtml(w.deletedAt || '')}</span></div>
        </div>
        <div class="wc-ops">
          <button class="btn sm" data-restore="${w.id}">捞回</button>
          <button class="icon-btn" data-purge="${w.id}" title="彻底划掉">${'✕'}</button>
        </div>
      </div>`).join('') : `<div class="empty"><div class="e-coin">🪙</div>池底干干净净<br>没有沉底的愿望</div>`}`;

  view.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => navigate(`#/wish/${el.dataset.goto}`)));
  view.querySelectorAll('[data-restore]').forEach((el) => el.addEventListener('click', (e) => {
    e.stopPropagation();
    restoreWish(store, el.dataset.restore);
    toast('愿望已捞回愿望池');
    render({ app, navigate });
  }));
  view.querySelectorAll('[data-purge]').forEach((el) => el.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (!(await confirmDlg('彻底划掉后，此愿望与其所有记录将永远消失。', { okText: '彻底划掉', danger: true }))) return;
    purgeWish(store, el.dataset.purge);
    toast('这枚硬币沉底了');
    render({ app, navigate });
  }));
}
