// views/auth.js — 存档识别（用户认证 · 本地档案；云端 API 已在 store 预留）
import { $, ICONS, escapeHtml } from '../core.js';
import { listArchives, openArchive, createArchive, verifyPin, importArchive, activeNames } from '../store.js';
import { levelTitle, fmtPoints } from '../points.js';
import { toast, dialog } from '../ui.js';

// 读存档的香火与当前命名规则（用于列表展示）
function readMeta(meta) {
  try {
    const data = JSON.parse(localStorage.getItem(`wishpool.archive.${meta.id}`));
    return { points: data.profile.points || 0, names: activeNames(data) };
  } catch { return { points: 0, names: undefined }; }
}

export async function render({ app, navigate }) {
  const view = $('#view');
  const list = listArchives();

  view.innerHTML = `
    <div class="auth-wrap">
      <div class="auth-logo">
        <div class="coin">愿</div>
        <h1>愿望池</h1>
        <p>投下硬币 · 静候神迹</p>
      </div>
      <div class="divider-title">选择存档</div>
      <div class="archive-list" id="arch-list"></div>
      <div class="archive-actions">
        <button class="btn block primary" id="btn-new">✚ 新建神明存档</button>
      </div>
      <div class="archive-actions">
        <button class="btn block ghost" id="btn-import">导入存档文件</button>
      </div>
      <p class="hint" style="text-align:center;margin-top:18px">存档即神籍 · 数据保存在本机<br>开启云同步后可在设置中绑定账号</p>
    </div>`;

  const listBox = $('#arch-list');
  if (!list.length) {
    listBox.innerHTML = `<div class="empty"><div class="e-coin">🪙</div>池中空无一愿<br>新建一位神明开始攒愿吧</div>`;
  }
  list.forEach((m) => {
    const { points: pts, names } = readMeta(m);
    const el = document.createElement('button');
    el.className = 'archive-card';
    el.innerHTML = `
      <div class="seal">${escapeHtml(m.name.slice(0, 1))}</div>
      <div><div class="an">${escapeHtml(m.name)}</div><div class="at">${escapeHtml(levelTitle(pts, names))}${m.hasPin ? ' · ' + ICONS.lock.replace('<svg', '<svg width="11" height="11" ') : ''}</div></div>
      <div class="incense">🪙 ${fmtPoints(pts)}</div>`;
    el.addEventListener('click', async () => {
      if (m.hasPin) {
        const ok = await new Promise((resolve) => {
          const d = dialog({
            title: '验证神籍',
            sub: `请输入「${escapeHtml(m.name)}」的口令`,
            bodyHTML: `<input type="password" id="pin-in" placeholder="存档口令" autocomplete="off">
              <div class="btn-row"><button class="btn ghost" data-act="no">取消</button><button class="btn primary" data-act="yes">开启</button></div>`,
          });
          d.root.addEventListener('click', (e) => {
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act) { const pin = $('#pin-in', d.root).value; d.close(); resolve(act === 'yes' ? pin : null); }
          });
        });
        if (ok === null) return;
        if (!(await verifyPin(m, ok))) { toast('口令不对，神门不开', true); return; }
      }
      app.store = await openArchive(m);
      navigate('#/home');
    });
    listBox.appendChild(el);
  });

  $('#btn-new').addEventListener('click', () => {
    const d = dialog({
      title: '新建神明存档',
      sub: '为池中的自己起一个名号',
      bodyHTML: `
        <label class="fld"><b>神名</b>（1-20 字）</label>
        <input id="np-name" maxlength="20" placeholder="例如：池中王八的供养人">
        <label class="fld"><b>存档口令</b>（可选，用于本机验证）</label>
        <input id="np-pin" type="password" placeholder="留空则无需口令" autocomplete="new-password">
        <div class="btn-row"><button class="btn ghost" data-act="no">取消</button><button class="btn primary" data-act="yes">落座</button></div>`,
    });
    d.root.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'no') { d.close(); return; }
      const name = $('#np-name', d.root).value.trim();
      const pin = $('#np-pin', d.root).value;
      if (!name) { toast('神名不可为空', true); return; }
      if (pin && pin.length < 4) { toast('口令至少 4 位', true); return; }
      try {
        const data = await createArchive(name, pin || null);
        app.store = await openArchive({ id: data.profile.id });
        d.close();
        navigate('#/home');
      } catch (err) { toast(err.message, true); }
    });
  });

  $('#btn-import').addEventListener('click', () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = async () => {
      try {
        await importArchive(inp.files[0]);
        toast('存档导入成功');
        render({ app, navigate });
      } catch (err) { toast(err.message, true); }
    };
    inp.click();
  });
}
