// views/new.js — 新建 / 编辑愿望表单
import { $, escapeHtml } from '../core.js';
import { newCategory, autoColor } from '../store.js';
import { toast } from '../ui.js';

// 密码框规则式提示语（非预填内容，只是 placeholder 的显示效果）
const WHY_PLACEHOLDER = '能给生活带来什么？\n· 至少 8 字\n· 需包含：一个具体场景 + 一份真实心动\n· 强度越高，越灵验';

export function render({ app, navigate, params }) {
  const store = app.store;
  const view = $('#view');
  const editId = params?.id;
  const editing = editId ? store.wishById(editId) : null;
  if (editId && !editing) { toast('该愿望不存在', true); return navigate('#/home'); }
  let pickedCatId = editing ? editing.categoryId : store.data.categories[0].id;

  view.innerHTML = `
    <div class="back-row"><button class="back-btn" data-back>‹ 返回</button></div>
    <div class="page-title">${editing ? '修改愿望' : '新愿望落池'}</div>
    <div class="page-sub">投下硬币之前，先想清楚它是什么</div>

    <div class="form-card">
      <label class="fld"><b>① 选择分类</b></label>
      <div class="chip-row" id="cat-chips"></div>

      <label class="fld"><b>② 我想要什么？</b></label>
      <input id="w-title" maxlength="60" placeholder="一句话说清：我想要……" value="${editing ? escapeHtml(editing.title) : ''}">

      <label class="fld"><b>③ 预计多少钱？</b></label>
      <div class="amount-box"><span class="pre">¥</span><input id="w-target" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" value="${editing ? editing.target : ''}"></div>
      <div class="hint" id="tgt-hint">这个数字就是池子的目标水位线</div>

      <label class="fld"><b>④ 为什么想要它？</b></label>
      <textarea id="w-why" maxlength="500" placeholder="${WHY_PLACEHOLDER}">${editing ? escapeHtml(editing.why || '') : ''}</textarea>

      <div class="btn-row">
        <button class="btn ghost block" data-back>取消</button>
        <button class="btn primary block" id="w-save">${editing ? '保存修改' : '投入愿望池'}</button>
      </div>
    </div>`;

  const chipsBox = $('#cat-chips');
  function drawChips() {
    chipsBox.innerHTML = '';
    store.data.categories.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'chip' + (pickedCatId === c.id ? ' on' : '');
      b.innerHTML = `<i class="cdot" style="background:${c.color}"></i>${escapeHtml(c.name)}`;
      b.addEventListener('click', () => { pickedCatId = c.id; drawChips(); });
      chipsBox.appendChild(b);
    });
    const add = document.createElement('button');
    add.className = 'chip add';
    add.textContent = '＋ 新建分类';
    add.addEventListener('click', () => {
      const name = prompt('新分类名称（1-10 字）：', '');
      if (!name) return;
      const nm = name.trim().slice(0, 10);
      if (!nm) return;
      if (store.data.categories.some((c) => c.name === nm)) { toast('已有同名分类', true); return; }
      const cat = newCategory(nm, autoColor(store.data));
      store.data.categories.push(cat);
      store.persist();
      pickedCatId = cat.id;
      drawChips();
      toast(`分类「${nm}」已建立`);
    });
    chipsBox.appendChild(add);
  }
  drawChips();

  view.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => history.back()));

  $('#w-save').addEventListener('click', () => {
    const title = $('#w-title').value.trim();
    const target = Math.round(Number($('#w-target').value) * 100) / 100;
    const why = $('#w-why').value.trim();
    if (!title) { toast('先说清想要什么', true); return; }
    if (!(target > 0)) { toast('预计金额需大于 0', true); return; }
    if (why && why.length < 8) { toast('理由太敷衍了，至少 8 字（不填也行）', true); return; }
    if (editing) {
      editing.title = title; editing.target = target; editing.why = why; editing.categoryId = pickedCatId;
      store.persist();
      toast('愿望已修改');
      navigate(`#/wish/${editing.id}`);
    } else {
      const wish = {
        id: `wish_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
        categoryId: pickedCatId, title, why, target,
        status: 'active', createdAt: Date.now(), completedAt: null, deletedAt: null, points: null, viaSubId: null,
      };
      store.data.wishes.push(wish);
      store.persist();
      toast('愿望已落池，等硬币叮当响起 🪙');
      navigate(`#/wish/${wish.id}`);
    }
  });
}
