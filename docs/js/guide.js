// guide.js — 首次打开引导（客户使用说明的精简版）
// 完整说明见 docs/使用说明.txt（设置页可随时重新打开本引导 / 下载完整说明）
const LS_GUIDE = 'wishpool.guide.seen.v1';

const PAGES = [
  {
    icon: '🪙',
    title: '欢迎来到愿望池',
    body: `
      <p>这里是你自己的<strong>愿望账本</strong>：把想要的东西写下来，一笔一笔往里投钱，看着进度涨起来，攒够了就打勾完成。</p>
      <p>顺便，你还是住在池子里的那位<strong>待成长的神明</strong>——每完成一个愿望都会攒下「香火」，神位步步升阶。</p>
      <p class="g-note">纯记账，不连银行卡、不扣款、不上传任何服务器。</p>`,
  },
  {
    icon: '📱',
    title: '建议加到主屏幕',
    body: `
      <p>加到手机桌面后跟 App 一样：全屏运行、有图标、<strong>断网也能记账</strong>。</p>
      <div class="g-step"><b>苹果 iPhone</b><span>Safari 打开 → 底部「分享」按钮 → 下滑找到「添加到主屏幕」</span></div>
      <div class="g-step"><b>安卓手机</b><span>浏览器右上角菜单（⋮）→「添加到主屏幕」/「安装应用」</span></div>
      <p class="g-note">数据存在<strong>你这台手机</strong>里，换手机前记得导出备份（后面会讲）。</p>`,
  },
  {
    icon: '🏮',
    title: '第一步：建一个存档',
    body: `
      <p>点「新建神明存档」，给自己起个名号（1-20 字）。</p>
      <div class="g-step"><b>存档口令</b><span>可留空，也可设（至少 4 位）。设了每次打开要输，防止别人翻你手机看到你的愿望</span></div>
      <div class="g-step"><b>注意</b><span>神名和头像落座后<strong>暂时不能改</strong>（后续版本开放），起名时想清楚</span></div>
      <p class="g-note">一台手机可以建多个存档，在「设置 → 返回存档列表」里切换。</p>`,
  },
  {
    icon: '🗂',
    title: '主屏幕怎么看',
    body: `
      <p>愿望按<strong>分类分区</strong>显示，每个分区有自己的主题色；同一区里按金额<strong>从小到大</strong>排。</p>
      <div class="g-step"><b>📖 书本图标</b><span>直接看这个愿望的存款明细，不用进详情</span></div>
      <div class="g-step"><b>✓ 打勾按钮</b><span>只有<strong>攒够了</strong>才会出现，点它就是「愿望达成」</span></div>
      <div class="g-step"><b>本月投币上限</b><span>建议一定去设置一个（比如 2000），投到 80% 会提醒，超过会变红警告</span></div>`,
  },
  {
    icon: '✨',
    title: '许愿：填 4 项',
    body: `
      <div class="g-step"><b>① 分类</b><span>选一个，也可以当场新建分类</span></div>
      <div class="g-step"><b>② 我想要什么</b><span>一句话说清，例如「一台 Kindle」</span></div>
      <div class="g-step"><b>③ 预计多少钱</b><span>这个数字就是池子的目标水位线</span></div>
      <div class="g-step"><b>④ 为什么想要它</b><span>最重要。写清「买回来后我会在什么场景用它、哪一刻让我心动」，冲动消费会少一大半。填了至少 8 字才给过</span></div>
      <p class="g-note">愿望随时可以修改，目标金额也能调。</p>`,
  },
  {
    icon: '💰',
    title: '投钱 / 借用 / 平替',
    body: `
      <div class="g-step"><b>🪙 今天我先投</b><span>填金额+备注，自动记日期、算百分比、进明细清单</span></div>
      <div class="g-step"><b>↩ 临时借用</b><span>急用时从池里挪钱，<strong>必须写情况说明</strong>，在明细里显示成红色负数。挪用会减少这个愿望完成时的香火，别当常规操作</span></div>
      <div class="g-step"><b>平替</b><span>大愿望太贵？切到「平替」标签加个便宜方案，攒够平替价就能点「以此平替完成」，愿望照样达成</span></div>`,
  },
  {
    icon: '🏯',
    title: '香火与七阶神位',
    body: `
      <p>每完成一个愿望就得到「香火」，攒够升阶：</p>
      <div class="g-lvls">
        <span>世间微尘</span><span>道观扫洒小友</span><span>小吉签</span>
        <span>许愿池里的王八</span><span>准备跳龙门的锦鲤</span>
        <span>开始镜子里看不到自己咯</span><span>拥有无上权柄</span>
      </div>
      <p>算法保密，但记住这几点就够：<strong>金额越大香火越多</strong>；攒得比正常速度快有加成；<strong>小愿望攒得快加成很少</strong>；拖太久或中途挪用会打折。</p>
      <p class="g-note">神位的<strong>名字可以自己改</strong>（设置 → 神位阶谱），门槛和算法是铁律改不了。</p>`,
  },
  {
    icon: '🛡',
    title: '数据安全：一定要备份',
    body: `
      <p>所有数据只存在<strong>你这台手机的浏览器</strong>里，不上传任何服务器。隐私绝对安全，代价是：</p>
      <div class="g-warn">⚠️ 换手机 / 清理浏览器数据 / 卸载浏览器 → 数据会丢</div>
      <div class="g-step"><b>怎么备份</b><span>设置 → 存档管理 → 导出存档文件，会下载一个 json，存到网盘或电脑上</span></div>
      <div class="g-step"><b>换手机</b><span>新手机打开网址 → 存档页 → 「导入存档文件」→ 选那个 json</span></div>`,
  },
  {
    icon: '🎐',
    title: '准备好了',
    body: `
      <p>就先讲这些。完整说明随时可以在<strong>设置 → 使用说明</strong>里再看一遍。</p>
      <div class="g-tips">
        <span>· 定期导出备份</span>
        <span>· 设置每月投币上限</span>
        <span>· 写清「为什么想要」</span>
        <span>· 别把借用当常规操作</span>
      </div>
      <p class="g-note" style="text-align:center;margin-top:14px">祝你攒愿顺利，池满愿成。</p>`,
  },
];

export function guideSeen() {
  try { return localStorage.getItem(LS_GUIDE) === '1'; } catch { return true; }
}

export function markGuideSeen() {
  try { localStorage.setItem(LS_GUIDE, '1'); } catch { /* 隐私模式下忽略 */ }
}

/**
 * 打开引导。force=true 时忽略「已读」标记（设置页手动打开）。
 */
export function openGuide({ force = false, onDone } = {}) {
  if (!force && guideSeen()) { onDone?.(); return null; }

  let idx = 0;
  const root = document.createElement('div');
  root.className = 'overlay g-overlay';
  root.innerHTML = `
    <div class="dialog g-dialog">
      <button class="g-close" data-g="close" aria-label="关闭">✕</button>
      <div class="g-icon" id="g-icon"></div>
      <h3 id="g-title"></h3>
      <div class="d-body g-body" id="g-body"></div>
      <div class="g-foot">
        <button class="btn ghost sm" data-g="prev">上一步</button>
        <div class="g-dots" id="g-dots"></div>
        <button class="btn primary sm" data-g="next">下一步</button>
      </div>
      <div class="g-skip"><button class="g-skip-btn" data-g="skip">跳过引导</button></div>
    </div>`;

  const $ = (sel) => root.querySelector(sel);

  function draw() {
    const p = PAGES[idx];
    $('#g-icon').textContent = p.icon;
    $('#g-title').textContent = p.title;
    $('#g-body').innerHTML = p.body;
    $('#g-dots').innerHTML = PAGES.map((_, i) => `<i class="${i === idx ? 'on' : ''}"></i>`).join('');
    root.querySelector('[data-g="prev"]').style.visibility = idx === 0 ? 'hidden' : 'visible';
    root.querySelector('[data-g="next"]').textContent = idx === PAGES.length - 1 ? '开始使用' : '下一步';
    $('#g-body').scrollTop = 0;
  }

  function close(mark = true) {
    root.remove();
    document.body.style.overflow = '';
    if (mark) markGuideSeen();
    onDone?.();
  }

  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-g]')?.dataset.g;
    if (!act) { if (e.target === root) close(); return; }
    if (act === 'close' || act === 'skip') return close();
    if (act === 'prev') { if (idx > 0) { idx--; draw(); } return; }
    if (act === 'next') {
      if (idx < PAGES.length - 1) { idx++; draw(); return; }
      close();
    }
  });

  document.body.appendChild(root);
  document.body.style.overflow = 'hidden';
  draw();
  return { root, close };
}

// 完整说明（txt）地址：与页面同目录，GitHub Pages / 本地服务均可直接访问
export const GUIDE_TXT_URL = './使用说明.txt';
