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

      <div class="coming-rules">
        <div class="cr-title">神境里的规矩</div>
        <div class="cr-row"><b>陌生人的公共神境</b><span>统一显示默认外观与默认神阶名，不暴露你的神名与自定义命名</span></div>
        <div class="cr-row"><b>好友的神友境</b><span>好友能看到你的真实神名、头像与自定义神位名</span></div>
        <div class="cr-row"><b>陌生人看你的池</b><span>由你在「设置 → 神境隐私」里开关，默认拒绝</span></div>
        <div class="cr-row"><b>陌生人向你许愿</b><span>同样由你开关；后续涉及转账 / 打赏，接口已预留</span></div>
        <div class="cr-row"><b>外观系统</b><span>印章 / 主题 / 头像框，将以愿力兑换，接口已预留</span></div>
      </div>

      <p style="margin-top:22px;font-size:12px">数据接口已在后端预留（/api/social/*）<br>接入云端账号后即可解锁 · 你的神位名已可在设置里自定义</p>
    </div>`;
}
