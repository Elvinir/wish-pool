// views/settings.js — 设置：月度上限 / 分类管理 / 存档 / 云同步 / 关于
import { $, escapeHtml, fmtMoney } from '../core.js';
import { exportArchive, newCategory, autoColor, activeRule, saveCustomRule, setActiveRule, DEFAULT_RULE_ID, canEditProfile, updateProfile, DEFAULT_PRIVACY, PROFILE_EDIT_ENABLED, APPEARANCE_ENABLED } from '../store.js';
import { levelHint, LEVEL_MIN, levelIndex, fmtPoints } from '../points.js';
import { toast, dialog, confirmDlg } from '../ui.js';
import { openGuide, GUIDE_TXT_URL } from '../guide.js';

export function render({ app, navigate }) {
  const store = app.store;
  const view = $('#view');
  const p = store.data.profile;
  const rule = activeRule(store.data);
  const names = rule.names;
  const cloud = p.cloud || { enabled: false, serverUrl: '', lastSync: null };
  const privacy = { ...DEFAULT_PRIVACY, ...(p.privacy || {}) };
  const editable = canEditProfile(store);

  view.innerHTML = `
    <div class="page-title">设置</div>
    <div class="page-sub">${escapeHtml(p.name)} · ${levelHint(p.points, names)}</div>

    <div class="set-group">
      <div class="sg-title">💰 每月投币上限</div>
      <div class="set-row">
        <div style="flex:1">
          <div class="sr-label">本月已投 ¥${fmtMoney(store.monthDeposited())}</div>
          <div class="sr-sub">超过上限时会在主屏提醒你</div>
        </div>
        <button class="btn sm" id="set-limit">${p.monthlyLimit ? `¥${fmtMoney(p.monthlyLimit)} ›` : '未设置 ›'}</button>
      </div>
    </div>

    <div class="set-group">
      <div class="sg-title">🏷 分类管理</div>
      <div id="cat-manage"></div>
      <div class="btn-row"><button class="btn sm block" id="cat-add">＋ 新建分类</button></div>
    </div>

    <div class="set-group">
      <div class="sg-title">☁ 云端同步（实验）</div>
      <div class="set-row">
        <div style="flex:1">
          <div class="sr-label">${cloud.enabled ? `已连接 · ${escapeHtml(cloud.serverUrl)}` : '未连接'}</div>
          <div class="sr-sub">${cloud.lastSync ? `上次同步 ${new Date(cloud.lastSync).toLocaleString('zh-CN')}` : '将本存档绑定云端账号，换机不丢愿'}</div>
        </div>
        <button class="btn sm" id="cloud-btn">${cloud.enabled ? '断开' : '连接'}</button>
      </div>
      ${cloud.enabled ? `<div class="btn-row"><button class="btn sm block" id="cloud-sync">立即同步</button></div>` : ''}
    </div>

    <div class="set-group">
      <div class="sg-title">🪪 神名与头像</div>
      <div class="set-row">
        <div style="flex:1">
          <div class="sr-label">${escapeHtml(p.name)}</div>
          <div class="sr-sub">${editable ? '可修改神名与头像' : '落座后暂不可改 · 后续版本或联网后开放'}</div>
        </div>
        <button class="btn sm" id="prof-edit" ${editable ? '' : 'disabled'}>${editable ? '修改' : '敬请期待'}</button>
      </div>
      <div class="hint" style="padding-top:10px">接口已就绪（<code>updateProfile</code>），开放后无需改动其他代码。</div>
    </div>

    <div class="set-group">
      <div class="sg-title">🔒 神境隐私（联网后生效）</div>
      <div class="set-row">
        <div style="flex:1">
          <div class="sr-label">允许陌生人查看我的许愿池</div>
          <div class="sr-sub">关闭时，陌生人在公共神境只能看到「无名神明」</div>
        </div>
        <button class="btn sm" id="pv-view" data-on="${privacy.allowStrangerView ? '1' : '0'}">${privacy.allowStrangerView ? '已允许' : '已拒绝'}</button>
      </div>
      <div class="set-row">
        <div style="flex:1">
          <div class="sr-label">允许陌生人向我许愿</div>
          <div class="sr-sub">后续涉及转账 / 打赏，接口已预留</div>
        </div>
        <button class="btn sm" id="pv-wish" data-on="${privacy.allowStrangerWish ? '1' : '0'}">${privacy.allowStrangerWish ? '已允许' : '已拒绝'}</button>
      </div>
      <div class="hint" style="padding-top:10px">陌生人的公共神境统一显示<strong>默认外观</strong>与<strong>默认神阶名</strong>，不暴露你的神名与自定义命名；<br>加入<strong>好友的神友境</strong>后，好友才能看到你的真实神名。</div>
    </div>

    <div class="set-group">
      <div class="sg-title">🎨 外观（预留）</div>
      <div class="set-row">
        <div style="flex:1">
          <div class="sr-label">印章 / 主题 / 头像框</div>
          <div class="sr-sub">${APPEARANCE_ENABLED ? '外观商城已开放' : '外观系统未开放 · 将以愿力兑换'}</div>
        </div>
        <button class="btn sm" disabled>敬请期待</button>
      </div>
    </div>

    <div class="set-group">
      <div class="sg-title">📖 使用说明</div>
      <div class="set-row"><div class="sr-label" style="flex:1">重看新手引导</div><button class="btn sm" id="guide-open">打开</button></div>
      <div class="set-row"><div class="sr-label" style="flex:1">下载完整说明（txt）</div><button class="btn sm" id="guide-dl">下载</button></div>
    </div>

    <div class="set-group">
      <div class="sg-title">🗄 存档管理</div>
      <div class="set-row"><div class="sr-label" style="flex:1">导出存档文件（备份 / 迁移）</div><button class="btn sm" id="exp">导出</button></div>
      <div class="set-row"><div class="sr-label" style="flex:1">返回存档列表（切换神明）</div><button class="btn sm" id="switch">切换</button></div>
    </div>

    <div class="set-group">
      <div class="sg-title">🏯 神位阶谱 · 命名规则</div>
      <div class="set-row">
        <div style="flex:1">
          <div class="sr-label">当前使用：${escapeHtml(rule.owner)}的命名</div>
          <div class="sr-sub">${rule.source === 'system' ? '系统默认规则' : rule.source === 'self' ? '你的自定义命名' : '神境命名（来自好友神境）'}</div>
        </div>
        <button class="btn sm" id="rule-edit">自定义</button>
      </div>
      ${store.data.namingRules.length > 1 ? `<div class="set-row"><div class="sr-label" style="flex:1">切换命名规则</div>
        <div class="chip-row" id="rule-switch">${store.data.namingRules.map((r) => `<button class="chip ${r.id === rule.id ? 'on' : ''}" data-rule="${r.id}">${escapeHtml(r.owner)}</button>`).join('')}</div></div>` : ''}
      ${names.map((n, i) => `
        <div class="set-row" style="${i === levelIndex(p.points) ? 'color:var(--gold)' : ''}">
          <div class="sr-label" style="flex:1">${escapeHtml(n)}</div>
          <span class="sr-sub">${fmtPoints(LEVEL_MIN[i])} 香火起${i === levelIndex(p.points) ? ' · 现居此位' : ''}</span>
        </div>`).join('')}
      <div class="hint" style="padding-top:10px">香火的计量之法与各级门槛是神界铁律，全服统一、不可更改；<br>可以改的只有每个神位的名字——加入好友神境后，还能显示神境的命名。</div>
    </div>

    <div class="set-group">
      <div class="sg-title">ℹ 关于</div>
      <div class="hint" style="padding-top:10px">愿望池 WishPool v1.0 · 纯本地应用<br>数据仅保存在本机浏览器，可随时导出备份。<br>未来扩展：钱包接口、好友许愿、成就提醒系统。</div>
    </div>`;

  const catBox = $('#cat-manage');
  function drawCats() {
    catBox.innerHTML = store.data.categories.map((c) => {
      const n = store.activeWishes().filter((w) => w.categoryId === c.id).length;
      return `<div class="cat-manage-item">
        <span class="cm-color" style="background:${c.color}"></span>
        <span class="cm-name">${escapeHtml(c.name)} <span style="color:var(--muted);font-size:11px">· ${n} 愿</span></span>
        ${c.isDefault ? '' : `<button class="btn sm" data-cdel="${c.id}">删除</button>`}
      </div>`;
    }).join('');
    catBox.querySelectorAll('[data-cdel]').forEach((b) => b.addEventListener('click', async () => {
      const id = b.dataset.cdel;
      const used = store.data.wishes.some((w) => w.categoryId === id && w.status === 'active');
      if (used) { toast('该分类下还有进行中的愿望', true); return; }
      if (!(await confirmDlg(`删除分类「${escapeHtml(store.data.categories.find((c) => c.id === id).name)}」？`))) return;
      store.data.categories = store.data.categories.filter((c) => c.id !== id);
      store.persist();
      drawCats();
    }));
  }
  drawCats();

  $('#cat-add').addEventListener('click', () => {
    const name = prompt('新分类名称（1-10 字）：', '');
    if (!name?.trim()) return;
    const nm = name.trim().slice(0, 10);
    if (store.data.categories.some((c) => c.name === nm)) { toast('已有同名分类', true); return; }
    store.data.categories.push(newCategory(nm, autoColor(store.data)));
    store.persist();
    drawCats();
    toast(`分类「${nm}」已建立`);
  });

  $('#set-limit').addEventListener('click', () => {
    const d = dialog({
      title: '设置每月投币上限',
      sub: '每月愿意为所有愿望投入的总金额',
      bodyHTML: `
        <div class="amount-box"><span class="pre">¥</span><input id="ml-in" type="number" inputmode="decimal" min="0" step="1" placeholder="例如 2000" value="${p.monthlyLimit || ''}"></div>
        <div class="hint">留空表示不设上限（不推荐，神明也怕败家）</div>
        <div class="btn-row"><button class="btn ghost" data-act="no">取消</button><button class="btn primary" data-act="yes">保存</button></div>`,
    });
    d.root.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'yes') {
        const v = $('#ml-in', d.root).value;
        store.data.profile.monthlyLimit = v === '' ? null : Math.max(0, Math.round(Number(v) * 100) / 100);
        store.persist();
        toast(store.data.profile.monthlyLimit ? `每月上限 ¥${fmtMoney(store.data.profile.monthlyLimit)}` : '已取消上限');
      }
      d.close();
      render({ app, navigate });
    });
  });

  $('#cloud-btn').addEventListener('click', async () => {
    if (cloud.enabled) {
      store.cloudDisconnect();
      toast('已断开云端同步（本地数据保留）');
      return render({ app, navigate });
    }
    const d = dialog({
      title: '连接云端',
      sub: '注册 / 登录云端账号后，本存档将双向同步',
      bodyHTML: `
        <label class="fld"><b>服务器地址</b></label>
        <input id="cs-url" placeholder="https://your-server.com" value="${escapeHtml(cloud.serverUrl || '')}">
        <label class="fld"><b>账号名</b></label>
        <input id="cs-name" maxlength="20" placeholder="云端神名">
        <label class="fld"><b>口令</b>（至少 4 位）</label>
        <input id="cs-pin" type="password" placeholder="云端口令">
        <div class="btn-row"><button class="btn ghost" data-act="no">取消</button><button class="btn" data-act="reg">注册</button><button class="btn primary" data-act="login">登录</button></div>`,
    });
    d.root.addEventListener('click', async (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'no') { d.close(); return; }
      const url = $('#cs-url', d.root).value.trim();
      const name = $('#cs-name', d.root).value.trim();
      const pin = $('#cs-pin', d.root).value;
      if (!/^https?:\/\//.test(url)) { toast('服务器地址需以 http(s):// 开头', true); return; }
      if (!name || !pin) { toast('账号与口令必填', true); return; }
      try {
        if (act === 'reg') { await store.cloudRegister(url, name, pin); toast('云端账号已注册，首次推送存档…'); await store.cloudPush(); }
        else { await store.cloudLogin(url, name, pin); toast('已登录云端'); await store.cloudPull(); }
        d.close();
        render({ app, navigate });
      } catch (err) { toast(err.message, true); }
    });
  });

  const syncBtn = $('#cloud-sync');
  if (syncBtn) syncBtn.addEventListener('click', async () => {
    try { await store.cloudPush(); toast('已同步到云端'); } catch (err) { toast('同步失败：' + err.message, true); }
    render({ app, navigate });
  });

  // ---- 命名规则：自定义 / 切换（门槛与计量公式不可改，只改名字）----
  $('#rule-edit').addEventListener('click', () => {
    const d = dialog({
      title: '自定义神位名',
      sub: '门槛是铁律改不了，但每个神位叫什么由你定',
      bodyHTML: `
        <div style="max-height:52vh;overflow:auto;padding-right:2px">
          ${names.map((n, i) => `<label class="fld"><b>第 ${i + 1} 阶</b> · ${fmtPoints(LEVEL_MIN[i])} 香火起</label>
            <input class="rule-in" maxlength="20" value="${escapeHtml(n)}">`).join('')}
        </div>
        <div class="btn-row">
          <button class="btn ghost sm" data-act="reset">恢复默认</button>
          <button class="btn sm" data-act="no">取消</button>
          <button class="btn primary sm" data-act="yes">保存并启用</button>
        </div>`,
    });
    d.root.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (!act) return;
      if (act === 'no') { d.close(); return; }
      try {
        if (act === 'reset') {
          setActiveRule(store, DEFAULT_RULE_ID);
          toast('已恢复系统默认命名');
        } else {
          const vals = [...d.root.querySelectorAll('.rule-in')].map((el) => el.value);
          if (vals.some((v) => !v.trim())) { toast('每个神位都要有名字', true); return; }
          saveCustomRule(store, vals);
          toast('自定义命名已启用');
        }
        d.close();
        window.dispatchEvent(new Event('wp:data'));
        render({ app, navigate });
      } catch (err) { toast(err.message, true); }
    });
  });

  view.querySelectorAll('[data-rule]').forEach((b) => b.addEventListener('click', () => {
    try {
      setActiveRule(store, b.dataset.rule);
      const r = activeRule(store.data);
      toast(`已切换为「${r.owner}」的命名`);
      window.dispatchEvent(new Event('wp:data'));
      render({ app, navigate });
    } catch (err) { toast(err.message, true); }
  }));

  $('#exp').addEventListener('click', () => { exportArchive(store); toast('存档文件已导出'); });
  $('#switch').addEventListener('click', () => { app.store = null; navigate('#/auth'); });

  // ---- 使用说明：重看引导 / 下载完整 txt ----
  $('#guide-open').addEventListener('click', () => openGuide({ force: true }));
  $('#guide-dl').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = GUIDE_TXT_URL;
    a.download = '愿望池-使用说明.txt';
    a.click();
  });

  // ---- 神名 / 头像（接口预留，开放前按钮禁用）----
  const profBtn = $('#prof-edit');
  if (profBtn && editable) {
    profBtn.addEventListener('click', () => {
      const d = dialog({
        title: '修改神名与头像',
        sub: '神名 1-20 字，头像可填图片链接',
        bodyHTML: `
          <label class="fld"><b>神名</b></label>
          <input id="pf-name" maxlength="20" value="${escapeHtml(p.name)}">
          <label class="fld"><b>头像</b>（图片链接，留空则用神名首字印章）</label>
          <input id="pf-avatar" placeholder="https://... 或留空" value="${escapeHtml(p.avatar || '')}">
          <div class="btn-row"><button class="btn ghost" data-act="no">取消</button><button class="btn primary" data-act="yes">保存</button></div>`,
      });
      d.root.addEventListener('click', (e) => {
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (!act) return;
        if (act === 'no') { d.close(); return; }
        try {
          updateProfile(store, { name: $('#pf-name', d.root).value, avatar: $('#pf-avatar', d.root).value.trim() || null });
          d.close();
          window.dispatchEvent(new Event('wp:data'));
          toast('神名与头像已更新');
          render({ app, navigate });
        } catch (err) { toast(err.message, true); }
      });
    });
  }

  // ---- 隐私开关（联网后对陌生人生效；本地先落库）----
  const bindPrivacy = (sel, key, label) => {
    const btn = $(sel);
    if (!btn) return;
    btn.addEventListener('click', () => {
      const next = !privacy[key];
      privacy[key] = next;
      updateProfile(store, { privacy: { [key]: next } });
      toast(`${label}：${next ? '已允许' : '已拒绝'}`);
      render({ app, navigate });
    });
  };
  bindPrivacy('#pv-view', 'allowStrangerView', '陌生人查看许愿池');
  bindPrivacy('#pv-wish', 'allowStrangerWish', '陌生人向我许愿');
}
