// main.js — 入口：hash 路由 + 应用外壳（顶栏 / 底部导航 / FAB）
import { $, $$ } from './core.js';
import { levelTitle, levelProgress, fmtPoints } from './points.js';
import { activeNames } from './store.js';
import * as auth from './views/auth.js';
import * as home from './views/home.js';
import * as wish from './views/wish.js';
import * as newWish from './views/new.js';
import * as ledger from './views/ledger.js';
import * as trash from './views/trash.js';
import * as friends from './views/friends.js';
import * as settings from './views/settings.js';
import { openGuide } from './guide.js';

const app = { store: null };
// 调试 / 扩展开发入口：控制台可用 __wpStore 访问当前存档（后续接钱包、外观等插件也走这里）
Object.defineProperty(window, '__wpStore', { get: () => app.store, configurable: true });

const ROUTES = {
  '#/auth': { view: auth.render, chrome: false },
  '#/home': { view: home.render, chrome: true, fab: true },
  '#/new': { view: newWish.render, chrome: true },
  '#/ledger': { view: ledger.render, chrome: true },
  '#/trash': { view: trash.render, chrome: true },
  '#/friends': { view: friends.render, chrome: true },
  '#/settings': { view: settings.render, chrome: true },
};

export function navigate(hash) { location.hash = hash; }

function updateChrome(route, cfg) {
  const hasStore = !!app.store;
  const showChrome = cfg.chrome && hasStore;
  $('#app-header').classList.toggle('hidden', !showChrome);
  $('#app-nav').classList.toggle('hidden', !showChrome);
  $('#fab').classList.toggle('hidden', !(cfg.fab && hasStore));
  if (showChrome) {
    const p = app.store.data.profile;
    const names = activeNames(app.store.data);
    $('#deity-seal').textContent = p.name.slice(0, 1);
    $('#deity-name').textContent = p.name;
    $('#deity-title').textContent = levelTitle(p.points, names);
    $('#incense-num').textContent = fmtPoints(p.points);
    $('#level-fill').style.width = levelProgress(p.points) + '%';
    $$('.nav-btn').forEach((b) => b.classList.toggle('on', b.dataset.route === route));
  }
}

// 数据变化（香火/神名/命名规则等）时通知顶栏刷新：视图层 dispatch('wp:data')，与路由解耦
window.addEventListener('wp:data', () => {
  if (app.store) {
    const p = app.store.data.profile;
    $('#deity-name').textContent = p.name;
    $('#deity-title').textContent = levelTitle(p.points, activeNames(app.store.data));
    $('#incense-num').textContent = fmtPoints(p.points);
    $('#level-fill').style.width = levelProgress(p.points) + '%';
  }
});

function route() {
  const hash = location.hash || '#/home';
  const [path, param] = hash.slice(1).split('/').filter(Boolean); // e.g. ['wish','xxx']
  const key = path ? `#/${path}` : '#/home';

  // 未解锁存档时一律先走存档页
  if (!app.store && key !== '#/auth') { location.hash = '#/auth'; return; }
  if (app.store && key === '#/auth') { location.hash = '#/home'; return; }

  let cfg = ROUTES[key];
  let params = {};
  if (key === '#/wish') { cfg = { view: wish.render, chrome: true }; params = { id: param }; }
  if (key === '#/edit') { cfg = { view: newWish.render, chrome: true }; params = { id: param }; }

  updateChrome(key, cfg);
  window.scrollTo(0, 0);
  const result = cfg.view({ app, navigate, params });
  if (result && typeof result.catch === 'function') result.catch((e) => console.error(e));
}

// 底部导航
$$('.nav-btn').forEach((b) => b.addEventListener('click', () => navigate(b.dataset.route)));
$('#fab').addEventListener('click', () => navigate('#/new'));
window.addEventListener('hashchange', route);
route();

// 首次打开自动弹出使用引导（已读过则不再弹；设置页可随时重看）
openGuide();

// 离线支持（https / localhost 下生效）
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => { /* 非 https 环境忽略 */ }));
}
