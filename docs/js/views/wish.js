// views/wish.js — 愿望详情：进度 / 投币 / 借用 / 明细 / 平替 / 达成
import { $, ICONS, escapeHtml, fmtMoney } from '../core.js';
import { toast, dialog, confirmDlg, levelUpFx } from '../ui.js';
import { addDeposit, addBorrow, completeWish, addSubstitute, trashWish } from '../ops.js';
import { activeNames } from '../store.js';
import { fmtPoints } from '../points.js';

function renderLedger(store, wish) {
  const txs = store.data.transactions.filter((t) => t.wishId === wish.id).sort((a, b) => b.createdAt - a.createdAt);
  if (!txs.length) return `<div class="empty" style="padding:26px">还没有硬币入池<br>点上方「今天我先投」开始攒</div>`;
  let run = 0;
  const sortedAsc = [...txs].reverse();
  const running = new Map();
  sortedAsc.forEach((t) => { run += t.type === 'deposit' ? t.amount : -t.amount; running.set(t.id, run); });
  return `<div class="ledger-list">${txs.map((t) => `
    <div class="ledger-item">
      <div class="li-date">${escapeHtml(t.date)}</div>
      <div class="li-body">
        <div class="li-note">${t.note ? escapeHtml(t.note) : (t.type === 'deposit' ? '投币入池' : '临时借用')}</div>
        <div class="li-sub">池中余额 ¥${fmtMoney(running.get(t.id))}</div>
      </div>
      <div class="li-amt ${t.type === 'deposit' ? 'plus' : 'minus'}">${t.type === 'deposit' ? '+' : '−'}${fmtMoney(t.amount)}</div>
    </div>`).join('')}</div>`;
}

function renderSubs(store, wish) {
  const subs = store.subsOf(wish.id);
  const net = store.netSaved(wish.id);
  const items = subs.map((s) => {
    const pct = Math.min(100, Math.round((net / s.price) * 100));
    const ready = net >= s.price;
    return `<div class="sub-item">
      <div class="si-head"><span class="si-name">${escapeHtml(s.name)}</span><span class="si-tag">平替</span></div>
      ${s.desc ? `<div class="si-desc">${escapeHtml(s.desc)}</div>` : ''}
      <div class="si-row">
        <span class="si-price">¥${fmtMoney(s.price)}</span>
        <span class="si-track"><i style="width:${pct}%"></i></span>
        <span class="si-pct">${pct}%</span>
      </div>
      ${wish.status === 'active' ? `<div class="si-act">
        ${ready
          ? `<button class="btn sm primary" data-swap="${s.id}">${ICONS.swap} 已攒够，以此平替完成</button>`
          : `<span class="hint">攒到 ¥${fmtMoney(net)} 即可替换（还差 ¥${fmtMoney(s.price - net)}）</span>`}
      </div>` : ''}
    </div>`;
  }).join('');
  const addForm = wish.status === 'active' ? `
    <div class="divider-title">添加平替</div>
    <div class="form-card">
      <label class="fld"><b>平替的名字</b></label>
      <input id="sub-name" maxlength="40" placeholder="例如：二手书代替签名版">
      <label class="fld"><b>具体介绍</b></label>
      <textarea id="sub-desc" maxlength="300" placeholder="它凭什么配替？好在哪、差在哪"></textarea>
      <label class="fld"><b>平替价格</b></label>
      <div class="amount-box"><span class="pre">¥</span><input id="sub-price" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00"></div>
      <div class="btn-row"><button class="btn sm block" id="sub-add">加入平替栏</button></div>
    </div>` : '';
  return (items || '<div class="empty" style="padding:20px">暂无平替方案<br>大愿太贵时，先让小愿替它探路</div>') + addForm;
}

function depositDialog(store, wish, rerender) {
  const d = dialog({
    title: '今天我先投',
    sub: `自动记入 ${new Date().toLocaleDateString('zh-CN')} · 目前 ${Math.round((store.netSaved(wish.id) / wish.target) * 100)}%`,
    bodyHTML: `
      <div class="amount-box"><span class="pre">¥</span><input id="dp-amt" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" autofocus></div>
      <label class="fld"><b>备注</b>（可选）</label>
      <input id="dp-note" maxlength="120" placeholder="例如：今天没喝奶茶">
      <div class="btn-row"><button class="btn ghost" data-act="no">取消</button><button class="btn primary" data-act="yes">叮——投入</button></div>`,
  });
  d.root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'no') { d.close(); return; }
    try {
      const r = addDeposit(store, wish.id, $('#dp-amt', d.root).value, $('#dp-note', d.root).value);
      d.close();
      const net = store.netSaved(wish.id);
      const pct = Math.min(100, Math.round((net / wish.target) * 100));
      toast(`已入池 · 当前 ${pct}%${net >= wish.target ? ' · 可以打勾啦' : ''}`);
      if (r.limitHint?.over) toast('本月上限已超，欲望要有度哦', true);
      else if (r.limitHint) toast('接近本月投币上限');
      rerender();
    } catch (err) { toast(err.message, true); }
  });
}

function borrowDialog(store, wish, rerender) {
  const d = dialog({
    title: '临时借用',
    sub: `从这愿池里先挪用一点 · 当前余额 ¥${fmtMoney(store.netSaved(wish.id))}`,
    bodyHTML: `
      <div class="amount-box"><span class="pre">¥</span><input id="bw-amt" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00"></div>
      <label class="fld"><b>情况说明</b>（必填，会记入明细）</label>
      <textarea id="bw-note" maxlength="120" placeholder="挪去做什么了？日后好对账"></textarea>
      <div class="btn-row"><button class="btn ghost" data-act="no">取消</button><button class="btn danger" data-act="yes">借用入账</button></div>`,
  });
  d.root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'no') { d.close(); return; }
    try {
      addBorrow(store, wish.id, $('#bw-amt', d.root).value, $('#bw-note', d.root).value);
      d.close();
      toast(`借用入账 · 池中剩余 ¥${fmtMoney(store.netSaved(wish.id))}`);
      rerender();
    } catch (err) { toast(err.message, true); }
  });
}

export function render({ app, navigate, params }) {
  const store = app.store;
  const view = $('#view');
  const wish = store.wishById(params.id);
  if (!wish) { toast('愿望不存在', true); return navigate('#/home'); }
  const cat = store.data.categories.find((c) => c.id === wish.categoryId) || { name: '未分类', color: '#8b8998' };
  const net = store.netSaved(wish.id);
  const pct = Math.min(100, wish.target > 0 ? Math.round((net / wish.target) * 100) : 100);
  const active = wish.status === 'active';
  const done = wish.status === 'completed' || wish.status === 'replaced';
  const rerender = () => { window.dispatchEvent(new Event('wp:data')); render({ app, navigate, params }); };

  view.innerHTML = `
    <div class="back-row">
      <button class="back-btn" data-back>‹ 返回</button>
      <span style="margin-left:auto;display:flex;gap:6px">
        ${active ? `<button class="icon-btn" data-edit title="修改愿望">${ICONS.book}</button>` : ''}
        ${active ? `<button class="icon-btn" data-trash title="删除（进回收站）">${ICONS.trash}</button>` : ''}
      </span>
    </div>
    <div class="detail-head">
      <span class="detail-cat"><i class="cdot" style="width:8px;height:8px;border-radius:2px;background:${cat.color};display:inline-block"></i>${escapeHtml(cat.name)}</span>
      <div class="detail-title">${escapeHtml(wish.title)}</div>
      ${wish.why ? `<div class="detail-why"><div class="dw-label">为什么想要它</div>${escapeHtml(wish.why)}</div>` : ''}
    </div>

    <div class="big-progress">
      <div class="bp-num" style="color:${done ? 'var(--green)' : cat.color}">${pct}%</div>
      <div class="bp-frac">池中 ¥${fmtMoney(net)} / 目标 ¥${fmtMoney(wish.target)}</div>
      <div class="bp-track"><i style="width:${pct}%;background:${done ? 'var(--green)' : cat.color}"></i></div>
    </div>

    ${active ? `
    <div class="action-row">
      <button class="btn primary" data-deposit>🪙 今天我先投</button>
      <button class="btn" data-borrow>↩ 临时借用</button>
    </div>
    ${net >= wish.target ? `<div class="complete-banner"><button class="btn primary" data-complete>✓ 攒够了，愿望达成</button></div>` : ''}
    ` : done ? `
    <div class="limit-banner" style="border-color:rgba(111,207,151,.4);background:var(--green-soft)">
      <div class="lb-top"><b style="color:var(--green)">${wish.status === 'replaced' ? '已以平替达成' : '✓ 愿望已达成'}</b>
      <span>香火 +${fmtPoints(wish.points)} 🪙</span></div>
      <div class="lb-note">达成日 ${escapeHtml(wish.completedAt)} · 已记入台账</div>
    </div>` : `
    <div class="limit-banner"><div class="lb-top"><b>此愿已在回收站</b></div>
    <div class="lb-note">在「回收站」里可以捞回来</div></div>`}

    <div class="tab-row">
      <button class="tab-btn on" data-tab="ledger">明细清单</button>
      <button class="tab-btn" data-tab="subs">平替 ${store.subsOf(wish.id).length ? `(${store.subsOf(wish.id).length})` : ''}</button>
    </div>
    <div id="tab-body"></div>`;

  const tabBody = $('#tab-body');
  function drawTab(name) {
    view.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    tabBody.innerHTML = name === 'ledger' ? renderLedger(store, wish) : renderSubs(store, wish);
    bindTab(name);
  }
  function bindTab(name) {
    if (name === 'subs') {
      tabBody.querySelectorAll('[data-swap]').forEach((b) => b.addEventListener('click', async () => {
        const sub = store.data.substitutes.find((s) => s.id === b.dataset.swap);
        if (!(await confirmDlg(`以平替「${escapeHtml(sub.name)}」替代完成这个愿望？<br>按平替价 ¥${fmtMoney(sub.price)} 计香火。`))) return;
        try {
          const r = completeWish(store, wish.id, sub.id);
          toast(`以平替达成 · 香火 +${fmtPoints(r.gain)} 🪙`);
          if (r.leveledUp) levelUpFx(r.before, r.after, activeNames(store.data));
          rerender();
        } catch (err) { toast(err.message, true); }
      }));
      const addBtn = $('#sub-add');
      if (addBtn) addBtn.addEventListener('click', () => {
        try {
          addSubstitute(store, wish.id, $('#sub-name').value, $('#sub-desc').value, $('#sub-price').value);
          toast('平替方案已加入');
          drawTab('subs');
        } catch (err) { toast(err.message, true); }
      });
    }
  }
  drawTab('ledger');
  view.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => drawTab(b.dataset.tab)));

  view.querySelector('[data-back]').addEventListener('click', () => history.back());
  view.querySelector('[data-deposit]')?.addEventListener('click', () => depositDialog(store, wish, rerender));
  view.querySelector('[data-borrow]')?.addEventListener('click', () => borrowDialog(store, wish, rerender));
  view.querySelector('[data-complete]')?.addEventListener('click', async () => {
    if (!(await confirmDlg(`真的攒够了，要达成「${escapeHtml(wish.title)}」吗？`))) return;
    const r = completeWish(store, wish.id);
    toast(`愿望达成 · 香火 +${fmtPoints(r.gain)} 🪙`);
    if (r.leveledUp) levelUpFx(r.before, r.after, activeNames(store.data));
    rerender();
  });
  view.querySelector('[data-edit]')?.addEventListener('click', () => navigate(`#/edit/${wish.id}`));
  view.querySelector('[data-trash]')?.addEventListener('click', async () => {
    if (!(await confirmDlg('删除后愿望移入回收站「哎呀，1元硬币没扔中」，记录保留。', { okText: '删除', danger: true }))) return;
    trashWish(store, wish.id);
    toast('已移入回收站，硬币还在池底闪着光');
    navigate('#/home');
  });
}
