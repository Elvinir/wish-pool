// ui.js — 弹层 / Toast / 升阶动画
import { levelTitle, fmtPoints } from './points.js';

export function toast(msg, isErr = false) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = document.createElement('div');
  el.className = 'toast' + (isErr ? ' err' : '');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

// 通用对话框：返回 { root, close }
export function dialog({ title, sub, bodyHTML, onMount }) {
  const root = document.createElement('div');
  root.className = 'overlay';
  root.innerHTML = `
    <div class="dialog">
      ${title ? `<h3>${title}</h3>` : ''}
      ${sub ? `<div class="d-sub">${sub}</div>` : ''}
      <div class="d-body">${bodyHTML || ''}</div>
    </div>`;
  const close = () => { root.remove(); document.body.style.overflow = ''; };
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  document.body.appendChild(root);
  if (onMount) onMount(root, close);
  return { root, close };
}

// 确认框
export function confirmDlg(msg, { okText = '确认', danger = false } = {}) {
  return new Promise((resolve) => {
    const d = dialog({
      title: '请神明定夺',
      bodyHTML: `<p style="font-size:14px;color:#cfc9ba;margin:6px 0 4px">${msg}</p>
        <div class="btn-row"><button class="btn ghost" data-act="no">再想想</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-act="yes">${okText}</button></div>`,
    });
    d.root.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act) { d.close(); resolve(act === 'yes'); }
    });
  });
}

// 升阶动画（短祝贺动画：金印 + 双环扩散 + 香火飞溅）
// names：当前生效的命名规则（神位名称可自定义，门槛与计量不可改）
export function levelUpFx(oldPoints, newPoints, names) {
  const oldT = levelTitle(oldPoints, names);
  const newT = levelTitle(newPoints, names);
  const root = document.createElement('div');
  root.className = 'levelup';
  root.innerHTML = `
    <div class="lu-ring"><div class="lu-seal">敕</div></div>
    <div class="lu-title">${newT}</div>
    <div class="lu-old">${oldT} →</div>
    <div class="lu-pts">香火渐盛 · 神位升阶（累计 ${fmtPoints(newPoints)}）</div>
    <div class="lu-tip">— 轻触任意处继续 —</div>`;
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('i');
    s.className = 'spark';
    const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
    const dist = 90 + Math.random() * 70;
    s.style.setProperty('--dx', `${Math.cos(ang) * dist}px`);
    s.style.setProperty('--dy', `${Math.sin(ang) * dist}px`);
    s.style.animationDelay = `${0.2 + Math.random() * 0.5}s`;
    root.querySelector('.lu-ring').appendChild(s);
  }
  root.addEventListener('click', () => root.remove());
  document.body.appendChild(root);
}
