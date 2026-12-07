// tests/e2e.mjs — 真实浏览器端到端测试（CDP 驱动本机 Edge headless）
// 前置：后端已启动（默认 http://localhost:3000，静态托管前端）
// 运行：node tests/e2e.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9333;
// 默认测本地全栈服务；WP_BASE=https://elvinir.github.io/wish-pool 可直接测线上手机网页
const BASE = (process.env.WP_BASE || 'http://localhost:3000').replace(/\/+$/, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ FAIL: ${name}`); } };

const proc = spawn(EDGE, [
  '--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'wp-e2e-'))}`,
  '--no-first-run', `${BASE}/#/auth`,
], { stdio: 'ignore' });

let ws, msgId = 0;
const pending = new Map();
const pageErrors = [];

async function connect() {
  for (let i = 0; i < 20; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (!page) throw new Error('no page');
      return page.webSocketDebuggerUrl;
    } catch { await sleep(300); }
  }
  throw new Error('Edge CDP 未就绪');
}

ws = new WebSocket(await connect());
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  // 捕获页面异常与 console.error，失败时便于定位
  if (m.method === 'Runtime.exceptionThrown') {
    const d = m.params?.exceptionDetails;
    pageErrors.push(`[exception] ${d?.exception?.description || d?.text || 'unknown'}`);
  }
  if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
    pageErrors.push(`[console.error] ${(m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ')}`);
  }
};
await new Promise((r) => { ws.onopen = r; });

const send = (method, params = {}) => new Promise((resolve) => {
  const id = ++msgId;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});

// 在页面里执行 JS（返回 JSON），表达式失败会带回错误
async function evaluate(expr, awaitPromise = false) {
  const r = await send('Runtime.evaluate', {
    expression: expr, returnByValue: true, awaitPromise,
  });
  if (r.result?.exceptionDetails) return { __err: r.result.exceptionDetails.text || 'exception' };
  const v = r.result?.result?.value;
  if (v && v.__err) return v;
  return v;
}

// 轮询等待页面就绪（远程站点模块加载较慢）
async function waitFor(expr, timeoutMs = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try { if (await evaluate(expr)) return true; } catch { /* 页面尚在导航 */ }
    await sleep(300);
  }
  return false;
}

async function main() {
  await send('Runtime.enable');
  await send('Page.enable');
  // 等模块加载完成、存档页渲染出来（远程站点可能需要数秒）
  const ready = await waitFor(`!!document.querySelector('.auth-logo')`);
  if (!ready) console.log('  ⚠ 页面未在 20s 内渲染出存档页');
  await sleep(300);

  console.log('— 0. 首次打开引导（客户使用说明）—');
  ok('首次打开自动弹出引导', (await evaluate(`!!document.querySelector('.g-dialog')`)) === true);
  ok('引导第 1 页为欢迎页', (await evaluate(`document.querySelector('#g-title')?.textContent`)) === '欢迎来到愿望池');
  ok('引导共 9 页', (await evaluate(`document.querySelectorAll('#g-dots i').length`)) === 9);
  const gTitles = [];
  for (let i = 0; i < 8; i++) {
    await evaluate(`document.querySelector('[data-g="next"]').click()`);
    await sleep(120);
    gTitles.push(await evaluate(`document.querySelector('#g-title').textContent`));
  }
  ok('含「加到主屏幕」指引', gTitles.includes('建议加到主屏幕'));
  ok('含「数据安全：一定要备份」页', gTitles.includes('数据安全：一定要备份'));
  ok('翻到末页「准备好了」', gTitles[gTitles.length - 1] === '准备好了');
  ok('末页按钮为「开始使用」', (await evaluate(`document.querySelector('[data-g="next"]').textContent`)) === '开始使用');
  await evaluate(`document.querySelector('[data-g="next"]').click()`);
  await sleep(250);
  ok('关闭后引导消失', (await evaluate(`!document.querySelector('.g-dialog')`)) === true);
  ok('已读标记已写入', (await evaluate(`localStorage.getItem('wishpool.guide.seen.v1')`)) === '1');
  ok('完整说明 txt 可访问', (await evaluate(`fetch('./使用说明.txt').then(r => r.ok)`, true)) === true);

  console.log('— 1. 存档页 —');
  ok('存档页渲染', !!(await evaluate(`!!document.querySelector('.auth-logo')`)));
  ok('空池提示', (await evaluate(`document.body.innerText.includes('池中空无一愿')`)) === true);

  console.log('— 2. 新建存档 —');
  await evaluate(`document.querySelector('#btn-new').click()`);
  await evaluate(`document.querySelector('#np-name').value = 'E2E神明'`);
  await evaluate(`document.querySelector('#np-pin').value = '1234'`);
  await evaluate(`document.querySelector('[data-act="yes"]').click()`);
  await sleep(400);
  ok('进入主屏', (await evaluate(`location.hash`)) === '#/home');
  ok('主屏空状态', (await evaluate(`document.body.innerText.includes('愿望池还是空的')`)) === true);
  ok('月度上限提醒横幅', (await evaluate(`document.body.innerText.includes('本月投币上限未设置')`)) === true);

  console.log('— 3. 新建愿望 —');
  await evaluate(`document.querySelector('#fab').click()`);
  await sleep(200);
  ok('表单页', (await evaluate(`location.hash`)) === '#/new');
  await evaluate(`document.querySelector('#w-title').value = '一台 Kindle'`);
  await evaluate(`document.querySelector('#w-target').value = '100'`);
  await evaluate(`document.querySelector('#w-why').value = '想在通勤路上安静读书,给自己留一块不被打扰的小天地'`);
  await evaluate(`document.querySelector('#w-save').click()`);
  await sleep(300);
  ok('进入详情页', (await evaluate(`location.hash.startsWith('#/wish/')`)) === true);
  ok('进度 0%', (await evaluate(`document.querySelector('.bp-num').textContent`)) === '0%');

  console.log('— 4. 存款 —');
  await evaluate(`document.querySelector('[data-deposit]').click()`);
  await evaluate(`document.querySelector('#dp-amt').value = '30'`);
  await evaluate(`document.querySelector('[data-act="yes"]').click()`);
  await sleep(300);
  ok('进度 30%', (await evaluate(`document.querySelector('.bp-num').textContent`)) === '30%');
  ok('明细有一条投币', (await evaluate(`document.querySelectorAll('.ledger-item').length`)) === 1);
  ok('明细绿色 +30', (await evaluate(`document.querySelector('.li-amt').textContent`)) === '+30');

  console.log('— 5. 借用（红色负数）—');
  await evaluate(`document.querySelector('[data-borrow]').click()`);
  await evaluate(`document.querySelector('#bw-amt').value = '10'`);
  await evaluate(`document.querySelector('#bw-note').value = '借去打车应急'`);
  await evaluate(`document.querySelector('[data-act="yes"]').click()`);
  await sleep(300);
  ok('进度回落 20%', (await evaluate(`document.querySelector('.bp-num').textContent`)) === '20%');
  ok('红色负数 −10', (await evaluate(`document.querySelector('.li-amt.minus').textContent`)) === '−10');

  console.log('— 6. 平替 —');
  await evaluate(`document.querySelector('[data-tab="subs"]').click()`);
  await sleep(150);
  await evaluate(`document.querySelector('#sub-name').value = '二手Kindle'`);
  await evaluate(`document.querySelector('#sub-desc').value = '95新，够用'`);
  await evaluate(`document.querySelector('#sub-price').value = '50'`);
  await evaluate(`document.querySelector('#sub-add').click()`);
  await sleep(300);
  ok('平替进度 40%', (await evaluate(`document.querySelector('.si-pct').textContent`)) === '40%');
  ok('平替未攒够不显示替换按钮', (await evaluate(`!!document.querySelector('[data-swap]')`)) === false);

  console.log('— 7. 攒够并达成 —');
  await evaluate(`document.querySelector('[data-deposit]').click()`);
  await evaluate(`document.querySelector('#dp-amt').value = '80'`);
  await evaluate(`document.querySelector('[data-act="yes"]').click()`);
  await sleep(300);
  ok('进度 100%', (await evaluate(`document.querySelector('.bp-num').textContent`)) === '100%');
  await evaluate(`document.querySelector('[data-complete]').click()`);
  await evaluate(`document.querySelectorAll('[data-act="yes"]')[document.querySelectorAll('[data-act="yes"]').length-1].click()`);
  await sleep(400);
  ok('香火值到账', (await evaluate(`document.querySelector('#incense-num').textContent`)) !== '0');
  ok('显示已达成', (await evaluate(`document.body.innerText.includes('愿望已达成')`)) === true);
  const pts = await evaluate(`Number(document.querySelector('#incense-num').textContent)`);
  // 100 元愿望当天完成：base=100^0.8/100=0.398，pace=2/0.5=4 → accel=1，sizeFactor=0.1 → speed=1.025
  // 另有 1 次挪用 10 元：borrowWeight = 1 - 0.06 - 0.4*0.1 = 0.90 → 0.398*1.025*0.9 ≈ 0.37
  ok(`香火为小数且符合新公式（含挪用减权，香火=${pts}）`, pts > 0.2 && pts < 0.6 && !Number.isInteger(pts));
  ok('顶栏神位仍为第 1 阶（不足 10 香火）', (await evaluate(`document.querySelector('#deity-title').textContent`)) === '世间微尘');
  ok('顶栏香火按小数展示（非裸数字）', (await evaluate(`document.querySelector('#incense-num').textContent`)) !== String(pts) || String(pts).includes('.'));
  console.log('— 8. 台账 —');
  await evaluate(`document.querySelector('[data-route="#/ledger"]').click()`);
  await sleep(300);
  ok('台账记录 1 条', (await evaluate(`document.querySelectorAll('.record-card').length`)) === 1);
  ok('台账显示香火', (await evaluate(`document.body.innerText.includes('累计香火') && document.body.innerText.includes('+')`)) === true);

  console.log('— 9. 删除 → 回收站 → 捞回 —');
  await evaluate(`location.hash = '#/new'`);
  await sleep(300);
  await evaluate(`document.querySelector('#w-title').value = '小愿试删'`);
  await evaluate(`document.querySelector('#w-target').value = '10'`);
  await evaluate(`document.querySelector('#w-save').click()`);
  await sleep(300);
  await evaluate(`document.querySelector('[data-trash]').click()`);
  await evaluate(`document.querySelectorAll('[data-act="yes"]')[document.querySelectorAll('[data-act="yes"]').length-1].click()`);
  await sleep(300);
  ok('删除后回主屏', (await evaluate(`location.hash`)) === '#/home');
  await evaluate(`location.hash = '#/trash'`);
  await sleep(300);
  ok('回收站有 1 条', (await evaluate(`document.querySelectorAll('.wish-card').length`)) === 1);
  ok('回收站标题正确', (await evaluate(`document.body.innerText.includes('哎呀，1元硬币没扔中')`)) === true);
  await evaluate(`document.querySelector('[data-restore]').click()`);
  await sleep(300);
  ok('捞回后回收站为空', (await evaluate(`document.body.innerText.includes('池底干干净净')`)) === true);

  console.log('— 10. 神友圈 / 设置 / 持久化 —');
  await evaluate(`location.hash = '#/friends'`);
  await sleep(300);
  ok('敬请期待页', (await evaluate(`document.body.innerText.includes('敬请期待')`)) === true);
  await evaluate(`location.hash = '#/settings'`);
  await sleep(300);
  ok('设置页神位阶谱', (await evaluate(`document.body.innerText.includes('拥有无上权柄')`)) === true);
  ok('七阶默认命名含锦鲤', (await evaluate(`document.body.innerText.includes('准备跳龙门的锦鲤')`)) === true);
  ok('默认使用系统命名', (await evaluate(`document.body.innerText.includes('当前使用：系统默认的命名')`)) === true);

  console.log('— 11. 自定义命名规则（门槛不可改）—');
  await evaluate(`document.querySelector('#rule-edit').click()`);
  await sleep(250);
  await evaluate(`document.querySelectorAll('.rule-in')[0].value = '池边一粒沙'`);
  await evaluate(`document.querySelectorAll('.rule-in')[1].value = '扫洒小道童'`);
  await evaluate(`document.querySelector('[data-act="yes"]').click()`);
  await sleep(400);
  ok('自定义名生效于顶栏', (await evaluate(`document.querySelector('#deity-title').textContent`)) === '池边一粒沙');
  ok('门槛为新曲线（第 2 阶 10 香火起）', (await evaluate(`document.body.innerText.includes('10 香火起')`)) === true);
  ok('出现规则切换器', (await evaluate(`document.querySelectorAll('[data-rule]').length >= 2`)) === true);
  await evaluate(`document.querySelector('#rule-edit').click()`);
  await sleep(250);
  await evaluate(`document.querySelector('[data-act="reset"]').click()`);
  await sleep(400);
  ok('恢复默认后回「世间微尘」', (await evaluate(`document.querySelector('#deity-title').textContent`)) === '世间微尘');

  // 刷新后仍保留（localStorage 持久化 + PIN 验证）
  await send('Page.reload');
  await sleep(1200);
  ok('刷新后不再自动弹引导', (await evaluate(`!document.querySelector('.g-dialog')`)) === true);
  ok('刷新后回存档页', (await evaluate(`location.hash === '#/auth' || document.body.innerText.includes('选择存档')`)) === true);
  await evaluate(`document.querySelector('.archive-card').click()`);
  await sleep(300);
  await evaluate(`document.querySelector('#pin-in').value = '1234'`);
  await evaluate(`document.querySelectorAll('[data-act="yes"]')[document.querySelectorAll('[data-act="yes"]').length-1].click()`);
  await sleep(500);
  ok('口令验证后进入主屏且数据仍在', (await evaluate(`location.hash === '#/home' && document.querySelectorAll('.wish-card').length >= 1`)) === true);
  ok('刷新后香火仍在（持久化）', (await evaluate(`Number(document.querySelector('#incense-num').textContent) > 0`)) === true);

  console.log('— 12. 节奏常数与新公式单元验证 —');
  const pace = await evaluate(`(async () => {
    const m = await import('./js/points.js');
    return {
      div: m.PACE_DIVISOR,
      g100: m.calcGain(100, 2),
      g1000: m.calcGain(1000, 20),
      g1000fast: m.calcGain(1000, 5),
      g1000slow: m.calcGain(1000, 100),
      g50fast: m.calcGain(50, 0),
      g50norm: m.calcGain(50, 1),
      gBorrow: m.calcGain(1000, 20, { borrowCount: 3, borrowTotal: 500 }),
      mins: m.LEVEL_MIN,
      baseline: m.BASELINE_MONTHLY,
    };
  })()`, true);
  ok(`节奏常数为 100（当前 ${pace.div}）`, pace.div === 100);
  ok(`基准月存 ${pace.baseline} 元`, pace.baseline === 1500);
  ok(`1000 元按基准速率 = ${pace.g1000} 香火`, pace.g1000 > 2 && pace.g1000 < 3);
  ok(`1000 元攒快 4 倍 = ${pace.g1000fast}（高于正常但幅度有限）`, pace.g1000fast > pace.g1000 && pace.g1000fast / pace.g1000 <= 1.3);
  ok(`1000 元拖沓 5 倍 = ${pace.g1000slow}（明显减权）`, pace.g1000slow < pace.g1000 * 0.65);
  ok(`小额 50 元快/慢几乎无差（${pace.g50fast} vs ${pace.g50norm}）`, Math.abs(pace.g50fast / pace.g50norm - 1) < 0.02);
  ok(`挪用 3 次共 500 元 → ${pace.gBorrow}（低于无挪用 ${pace.g1000}）`, pace.gBorrow < pace.g1000 * 0.75);
  ok('香火为小数（保留 2 位）', !Number.isInteger(pace.g1000) && !Number.isInteger(pace.g100));
  ok('门槛已随节奏下调为 7 阶新曲线', JSON.stringify(pace.mins) === '[0,10,40,120,300,700,1600]');

  console.log('— 13. 神名/头像接口门禁 + 隐私开关 —');
  const gate = await evaluate(`(async () => {
    const s = await import('./js/store.js');
    const st = window.__wpStore;
    return { enabled: s.PROFILE_EDIT_ENABLED, canEdit: s.canEditProfile(st), app: s.APPEARANCE_ENABLED };
  })()`, true);
  ok('神名/头像修改默认关闭', gate.enabled === false && gate.canEdit === false);
  ok('外观系统默认未开放', gate.app === false);

  // 回到设置页再验证 UI 与开关（上一组测试结束时在存档页）
  await evaluate(`location.hash = '#/settings'`);
  await sleep(400);
  ok('设置页显示「敬请期待」且按钮禁用', (await evaluate(`!!document.querySelector('#prof-edit[disabled]') && document.body.innerText.includes('敬请期待')`)) === true);
  ok('设置页含神境隐私分组', (await evaluate(`document.body.innerText.includes('神境隐私') && !!document.querySelector('#pv-view')`)) === true);
  ok('设置页含使用说明入口', (await evaluate(`!!document.querySelector('#guide-open') && !!document.querySelector('#guide-dl')`)) === true);
  await evaluate(`document.querySelector('#guide-open').click()`);
  await sleep(250);
  ok('设置页可重看引导（force）', (await evaluate(`!!document.querySelector('.g-dialog')`)) === true);
  await evaluate(`document.querySelector('[data-g="skip"]').click()`);
  await sleep(200);

  // 隐私开关：本地可改
  await evaluate(`document.querySelector('#pv-view').click()`);
  await sleep(300);
  ok('陌生人查看默认拒绝 → 点开为允许', (await evaluate(`document.querySelector('#pv-view').dataset.on`)) === '1');
  const pvAfter = await evaluate(`JSON.parse(localStorage.getItem('wishpool.archive.' + window.__wpStore.id)).profile.privacy`);
  ok('隐私设置已落库', pvAfter.allowStrangerView === true && pvAfter.allowStrangerWish === false);
  await evaluate(`document.querySelector('#pv-view').click()`);
  await sleep(250);

  // viewAs：陌生人视角
  const views = await evaluate(`(async () => {
    const s = await import('./js/store.js');
    const st = window.__wpStore;
    return { stranger: s.viewAs(st, { relation: 'stranger' }), friend: s.viewAs(st, { relation: 'friend' }), self: s.viewAs(st, { relation: 'self' }) };
  })()`, true);
  ok('陌生人：显示「无名神明」不暴露真名', views.stranger.displayName === '无名神明' && views.stranger.sealText === '神');
  ok('陌生人：强制默认神阶名（不暴露自定义）', views.stranger.levelTitle === '世间微尘');
  ok('陌生人：默认外观（无自定义印章/主题）', views.stranger.appearance.seal === null && views.stranger.appearance.theme === null);
  ok('好友：显示真实神名与自定义神阶名', views.friend.displayName === views.self.displayName);
  ok('自己：可看全部', views.self.canViewPool === true && views.self.points !== null);
  ok('神友圈页含隐私规则说明', (await evaluate(`location.hash = '#/friends', document.body.innerText.length > 0`)) === true);
  await evaluate(`location.hash = '#/friends'`);
  await sleep(300);
  ok('神友圈页说明神境规矩', (await evaluate(`document.body.innerText.includes('陌生人的公共神境') && document.body.innerText.includes('好友的神友境')`)) === true);

  console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
  if (pageErrors.length) {
    console.log('页面错误:');
    [...new Set(pageErrors)].slice(0, 10).forEach((e) => console.log('  ' + e.slice(0, 300)));
  }
  proc.kill();
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('E2E error:', e.message); proc.kill(); process.exit(1); });
