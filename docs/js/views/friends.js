// views/friends.js — 神友圈（接口已预留 · 敬请期待）
import { $, ICONS } from '../core.js';

export function render() {
  $('#view').innerHTML = `
    <div class="coming-wrap">
      <div class="cw-gate">⛩</div>
      <h2>神友圈</h2>
      <p>敬请期待 · 此处将是众神明的来往之地</p>
      <div class="coming-list">
        <div class="coming-item">🏯 加入好友的神境（可命名的神明公会）<span class="ci-lock">${ICONS.lock} 待云端开通</span></div>
        <div class="coming-item">📜 借用神境的命名规则显示神位 <span class="ci-lock">${ICONS.lock} 待云端开通</span></div>
        <div class="coming-item">👫 加神友 · 互看愿望池 <span class="ci-lock">${ICONS.lock} 待云端开通</span></div>
        <div class="coming-item">🪙 向他人的池中投币许愿 <span class="ci-lock">${ICONS.lock} 待云端开通</span></div>
      </div>
      <p style="margin-top:26px;font-size:12px">数据接口已在后端预留（/api/social/*）<br>接入云端账号后即可解锁 · 你的神位名已可在设置里自定义</p>
    </div>`;
}
