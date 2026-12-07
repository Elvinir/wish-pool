// tests/shot.mjs — 生成应用截图（主屏 / 详情 / 存档页），供人工检查视觉
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const PORT = 9334;
const BASE = 'http://localhost:3000';
const OUT = path.resolve('shots');
import { mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(EDGE, [
  `--remote-debugging-port=${PORT}`, '--headless=new', '--disable-gpu',
  '--window-size=400,860', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'wp-shot-'))}`,
  `${BASE}/#/auth`,
], { stdio: 'ignore' });

let ws, msgId = 0;
const pending = new Map();
for (let i = 0; i < 20; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    var wsUrl = list.find((t) => t.type === 'page').webSocketDebuggerUrl;
    break;
  } catch { await sleep(300); }
}
ws = new WebSocket(wsUrl);
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
await new Promise((r) => { ws.onopen = r; });
const send = (method, params = {}) => new Promise((resolve) => { const id = ++msgId; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;

await send('Runtime.enable');
await send('Page.enable');
await sleep(1200);

// 建3个分类不同/金额不同的愿望 + 一笔存款，做出有数据的主屏
await evaluate(`localStorage.setItem('wishpool.archives','[]')`);
await evaluate(`document.querySelector('#btn-new').click()`);
await evaluate(`document.querySelector('#np-name').value = '截图神明'`);
await evaluate(`document.querySelector('[data-act="yes"]').click()`);
await sleep(500);
const seed = `(() => {
  const app = null;
  return true;
})()`;
evaluate(seed);
// 通过 UI 建愿（驱动真实代码路径）
async function mkWish(title, target, catIdx, deposit) {
  await evaluate(`document.querySelector('#fab').click()`); await sleep(250);
  await evaluate(`document.querySelectorAll('.chip')[${catIdx}].click()`);
  await evaluate(`document.querySelector('#w-title').value = ${JSON.stringify(title)}`);
  await evaluate(`document.querySelector('#w-target').value = '${target}'`);
  await evaluate(`document.querySelector('#w-why').value = '给生活一点甜,让通勤路上多一份安静的期待'`);
  await evaluate(`document.querySelector('#w-save').click()`); await sleep(350);
  if (deposit) {
    await evaluate(`document.querySelector('[data-deposit]').click()`); await sleep(150);
    await evaluate(`document.querySelector('#dp-amt').value = '${deposit}'`);
    await evaluate(`document.querySelector('[data-act="yes"]').click()`); await sleep(350);
  }
  await evaluate(`history.back()`); await sleep(300); await evaluate(`location.hash='#/home'`); await sleep(350);
}
await mkWish('一杯周五的杨枝甘露', 28, 0, 12);
await mkWish('人体工学椅垫', 399, 1, 100);
await mkWish('陶艺体验课一节', 260, 2, null);
await mkWish('应急备用金的小一角', 5000, 3, null);

await send('Page.captureScreenshot', { format: 'png' }).then(async (r) => {
  // 需要 Emulation.setDeviceMetricsOverride 更清晰？直接截
  const { writeFileSync } = await import('node:fs');
  writeFileSync(path.join(OUT, 'home.png'), Buffer.from(r.result.data, 'base64'));
});
// 详情页截图
await evaluate(`document.querySelectorAll('.wish-card')[1].querySelector('[data-goto]').click()`);
await sleep(500);
await send('Page.captureScreenshot', { format: 'png' }).then(async (r) => {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(path.join(OUT, 'detail.png'), Buffer.from(r.result.data, 'base64'));
});
console.log('screenshots ->', OUT);
proc.kill();
process.exit(0);
