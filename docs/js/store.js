// store.js — 数据层：存档管理 + 本地存储 + 云端 API 适配
// 契约：单一 data 快照（profile/categories/wishes/transactions/substitutes/namingRules），
// 本地 localStorage 持久化；开启云同步后同一契约经 REST 快照接口与后端 SQLite 互通。
import { uid, hashPin, todayStr, monthKey } from './core.js';
import { DEFAULT_NAMES, LEVEL_COUNT, levelTitle } from './points.js';

const LS_INDEX = 'wishpool.archives';
const LS_DATA = (id) => `wishpool.archive.${id}`;
const DATA_VERSION = 3;
export const DEFAULT_RULE_ID = 'rule_default';

/* ---------- 功能开关（后续版本 / 联网后开启） ---------- */
// 神名与头像：建档落座后暂不可改，接口已就绪，开启后即可在设置页修改。
// 开启条件（任一满足即可在后续版本置 true）：版本更新 / 已连接云端账号。
export const PROFILE_EDIT_ENABLED = false;

// 外观系统：用愿力/香火兑换外观（印章、配色等）。接口已预留，商城未开放。
export const APPEARANCE_ENABLED = false;

// 联网社交：神友圈 / 神境。接口已预留，服务端未开放。
export const SOCIAL_ENABLED = false;

export const DEFAULT_CATEGORIES = [
  { name: '即时的小幸福', color: '#ffb35c' },
  { name: '生活质量',     color: '#5fd4a8' },
  { name: '兴趣与体验',   color: '#b48ef7' },
  { name: '未来选择权',   color: '#6aa9ff' },
];
const COLOR_POOL = ['#ff8f6b', '#4ecdc4', '#f06eaa', '#9ad34c', '#e0c26b', '#7f8ffa', '#ff9f9f', '#56c2d6'];

/* ---------- 隐私默认值（联网后对陌生人生效） ---------- */
export const DEFAULT_PRIVACY = {
  allowStrangerView: false,   // 是否允许陌生人查看自己的许愿池
  allowStrangerWish: false,   // 是否允许陌生人向自己许愿（后续涉转账/打赏）
  allowStrangerTip: false,    // 是否允许陌生人打赏（预留）
};

/* ---------- 外观默认值（外观系统预留） ---------- */
export const DEFAULT_APPEARANCE = {
  seal: null,          // 印章样式 id（null = 用神名首字）
  theme: null,         // 主题配色 id
  frame: null,         // 头像框 id
  owned: [],           // 已兑换的外观 id 列表
};

export const newCategory = (name, color) => ({ id: uid('cat'), name, color: color || null, isDefault: false, createdAt: todayStr() });
export const autoColor = (data) => COLOR_POOL[data.categories.length % COLOR_POOL.length];

function defaultData(name) {
  return {
    version: DATA_VERSION,
    profile: {
      id: uid('user'), name,
      avatar: null,                          // 头像（预留：图片 dataURL 或外观 id）
      pinHash: null, pinSalt: null,
      points: 0,
      monthlyLimit: null,
      createdAt: todayStr(),
      activeRuleId: DEFAULT_RULE_ID,      // 当前显示用哪套命名规则
      privacy: { ...DEFAULT_PRIVACY },      // 陌生人可见性（联网后生效）
      appearance: { ...DEFAULT_APPEARANCE },// 外观（外观系统预留）
      cloud: { serverUrl: '', token: '', enabled: false, lastSync: null },
    },
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...newCategory(c.name, c.color), isDefault: true })),
    // 命名规则：只影响「神位名称」显示，香火计量与门槛不可更改。
    // source: 'system' | 'self' | 'guild'（未来加入好友神境后，由神境下发）
    namingRules: [{
      id: DEFAULT_RULE_ID, owner: '系统默认', source: 'system',
      names: [...DEFAULT_NAMES], isDefault: true, createdAt: todayStr(),
    }],
    wishes: [],
    transactions: [],
    substitutes: [],
  };
}

/* ---------- 存档索引 ---------- */
export function listArchives() {
  try { return JSON.parse(localStorage.getItem(LS_INDEX) || '[]'); } catch { return []; }
}
function saveIndex(list) { localStorage.setItem(LS_INDEX, JSON.stringify(list)); }

export function getArchiveMeta(id) { return listArchives().find((a) => a.id === id) || null; }

export async function createArchive(name, pin) {
  const nameOk = name.trim().length >= 1 && name.trim().length <= 20;
  if (!nameOk) throw new Error('神名需 1-20 字');
  if (listArchives().some((a) => a.name === name.trim())) throw new Error('此神名已存在');
  const data = defaultData(name.trim());
  if (pin) {
    data.profile.pinSalt = uid('salt');
    data.profile.pinHash = await hashPin(pin, data.profile.pinSalt);
  }
  localStorage.setItem(LS_DATA(data.profile.id), JSON.stringify(data));
  const list = listArchives();
  list.unshift({ id: data.profile.id, name: data.profile.name, hasPin: !!pin, createdAt: todayStr(), lastOpenedAt: Date.now() });
  saveIndex(list);
  return data;
}

export async function verifyPin(meta, pin) {
  const data = loadData(meta.id);
  if (!data.profile.pinHash) return true;
  return (await hashPin(pin, data.profile.pinSalt)) === data.profile.pinHash;
}

function touchIndex(id) {
  const list = listArchives();
  const m = list.find((a) => a.id === id);
  if (m) { m.lastOpenedAt = Date.now(); saveIndex(list); }
}

// 存档规范化 / 迁移：补齐命名规则（v1 → v2）、隐私与外观字段（v2 → v3）
function normalize(data) {
  if (!data.profile.cloud) data.profile.cloud = { serverUrl: '', token: '', enabled: false, lastSync: null };
  if (!data.substitutes) data.substitutes = [];
  // v3：隐私与外观字段（联网 / 外观系统预留）
  data.profile.privacy = { ...DEFAULT_PRIVACY, ...(data.profile.privacy || {}) };
  data.profile.appearance = { ...DEFAULT_APPEARANCE, ...(data.profile.appearance || {}) };
  if (data.profile.avatar === undefined) data.profile.avatar = null;
  if (!Array.isArray(data.namingRules) || !data.namingRules.length) {
    data.namingRules = [{ id: DEFAULT_RULE_ID, owner: '系统默认', source: 'system', names: [...DEFAULT_NAMES], isDefault: true, createdAt: todayStr() }];
  }
  // 规则名校验：长度必须等于固定阶数，不足用默认补齐
  data.namingRules.forEach((r) => {
    const names = Array.isArray(r.names) ? r.names.map((n) => String(n || '').trim()) : [];
    r.names = Array.from({ length: LEVEL_COUNT }, (_, i) => names[i] || DEFAULT_NAMES[i]);
  });
  if (!data.namingRules.some((r) => r.id === DEFAULT_RULE_ID)) {
    data.namingRules.unshift({ id: DEFAULT_RULE_ID, owner: '系统默认', source: 'system', names: [...DEFAULT_NAMES], isDefault: true, createdAt: todayStr() });
  }
  if (!data.namingRules.some((r) => r.id === data.profile.activeRuleId)) data.profile.activeRuleId = DEFAULT_RULE_ID;
  data.version = DATA_VERSION;
  return data;
}

// 当前生效的命名规则
export function activeRule(data) {
  return data.namingRules.find((r) => r.id === data.profile.activeRuleId) || data.namingRules.find((r) => r.isDefault);
}
export const activeNames = (data) => activeRule(data).names;

// 保存自定义命名规则并设为当前显示（source: 'self'；未来 guild 来源由神境下发）
export function saveCustomRule(store, names) {
  const clean = names.map((n, i) => String(n || '').trim().slice(0, 20) || DEFAULT_NAMES[i]);
  let rule = store.data.namingRules.find((r) => r.source === 'self');
  if (rule) { rule.names = clean; rule.updatedAt = todayStr(); }
  else {
    rule = { id: uid('rule'), owner: store.data.profile.name, source: 'self', names: clean, isDefault: false, createdAt: todayStr() };
    store.data.namingRules.push(rule);
  }
  store.data.profile.activeRuleId = rule.id;
  store.persist();
  return rule;
}

export function setActiveRule(store, ruleId) {
  if (!store.data.namingRules.some((r) => r.id === ruleId)) throw new Error('该命名规则不存在');
  store.data.profile.activeRuleId = ruleId;
  store.persist();
}

/* ---------- 神名 / 头像修改（接口预留，默认关闭） ---------- */
// 后续版本或联网后把 PROFILE_EDIT_ENABLED 置 true 即可开放，无需改动调用方。
export function canEditProfile(store) {
  return PROFILE_EDIT_ENABLED || !!store?.data?.profile?.cloud?.enabled;
}

export function updateProfile(store, patch = {}) {
  const p = store.data.profile;
  const touchesIdentity = patch.name !== undefined || patch.avatar !== undefined;
  // 门禁只拦「神名 / 头像」；隐私与外观属本地偏好，任何时候都可改
  if (touchesIdentity && !canEditProfile(store)) throw new Error('神名与头像暂不可修改（后续版本开放）');
  if (patch.name !== undefined) {
    const nm = String(patch.name).trim();
    if (nm.length < 1 || nm.length > 20) throw new Error('神名需 1-20 字');
    if (listArchives().some((a) => a.name === nm && a.id !== p.id)) throw new Error('此神名已存在');
    p.name = nm;
    const list = listArchives();
    const m = list.find((a) => a.id === p.id);
    if (m) { m.name = nm; saveIndex(list); }
  }
  if (patch.avatar !== undefined) p.avatar = patch.avatar || null;
  if (patch.privacy) p.privacy = { ...DEFAULT_PRIVACY, ...p.privacy, ...patch.privacy };
  if (patch.appearance) p.appearance = { ...DEFAULT_APPEARANCE, ...p.appearance, ...patch.appearance };
  store.persist();
  return p;
}

/* ---------- 他人视角（联网后神境 / 神友圈使用） ---------- */
// viewer: { relation: 'self' | 'friend' | 'stranger', realm: 'public' | 'friend' }
//
// 规则（需求约定）：
//   · 陌生人的公共神境 → 统一显示「默认外观」+「默认神阶名」，不暴露真名与自定义命名；
//                        许愿池是否可见 / 是否可被许愿，取决于主人隐私开关。
//   · 好友的神境（神友境）→ 显示真名与自定义命名。
//   · 自己 → 全部可见。
export function viewAs(store, viewer = { relation: 'stranger' }) {
  const d = store.data;
  const p = d.profile;
  const relation = viewer.relation || 'stranger';
  const isSelf = relation === 'self';
  const isFriend = relation === 'friend';
  const privacy = { ...DEFAULT_PRIVACY, ...(p.privacy || {}) };

  // 陌生人：默认外观 + 默认神阶名 + 匿名显示
  if (!isSelf && !isFriend) {
    const canView = privacy.allowStrangerView;
    return {
      relation,
      displayName: '无名神明',
      avatar: null,                       // 默认外观
      sealText: '神',                     // 默认印章
      levelTitle: levelTitle(p.points),   // 强制系统默认命名，不暴露自定义
      points: canView ? p.points : null,
      appearance: { ...DEFAULT_APPEARANCE },
      canViewPool: canView,
      canWish: privacy.allowStrangerWish,
      canTip: privacy.allowStrangerTip,
      wishes: canView ? d.wishes.filter((w) => w.status === 'active') : [],
    };
  }

  // 自己 / 好友：真实信息
  return {
    relation,
    displayName: p.name,
    avatar: p.avatar || null,
    sealText: p.name.slice(0, 1),
    levelTitle: levelTitle(p.points, activeNames(d)),
    points: p.points,
    appearance: { ...DEFAULT_APPEARANCE, ...(p.appearance || {}) },
    canViewPool: true,
    canWish: isSelf,
    canTip: isSelf,
    wishes: d.wishes.filter((w) => w.status === 'active'),
  };
}

function loadData(id) {
  const raw = localStorage.getItem(LS_DATA(id));
  if (!raw) throw new Error('存档数据缺失');
  return normalize(JSON.parse(raw));
}

/* ---------- Store ---------- */
export class Store {
  constructor(data) {
    this.data = data;
    this.id = data.profile.id;
  }

  persist() {
    localStorage.setItem(LS_DATA(this.id), JSON.stringify(this.data));
    touchIndex(this.id);
    if (this.data.profile.cloud?.enabled && this.data.profile.cloud?.token) {
      this.cloudPush().catch(() => { /* 离线容忍：本地已保存，下次同步 */ });
    }
  }

  /* ----- 派生计算 ----- */
  netSaved(wishId) {
    return this.data.transactions
      .filter((t) => t.wishId === wishId)
      .reduce((s, t) => s + (t.type === 'deposit' ? t.amount : -t.amount), 0);
  }
  wishById(id) { return this.data.wishes.find((w) => w.id === id) || null; }
  subsOf(wishId) { return this.data.substitutes.filter((s) => s.wishId === wishId); }
  monthDeposited(mk = monthKey()) {
    return this.data.transactions
      .filter((t) => t.type === 'deposit' && monthKey(t.date) === mk)
      .reduce((s, t) => s + t.amount, 0);
  }
  activeWishes() { return this.data.wishes.filter((w) => w.status === 'active'); }

  /* ----- 云端（API 适配，与后端同契约） ----- */
  async cloudRegister(serverUrl, name, pin) {
    const res = await this._api(serverUrl, '/api/auth/register', 'POST', { name, pin });
    this._setCloud(serverUrl, res.token);
    return res;
  }
  async cloudLogin(serverUrl, name, pin) {
    const res = await this._api(serverUrl, '/api/auth/login', 'POST', { name, pin });
    this._setCloud(serverUrl, res.token);
    return res;
  }
  _setCloud(serverUrl, token) {
    this.data.profile.cloud = { serverUrl: String(serverUrl || '').replace(/\/+$/, ''), token, enabled: true, lastSync: this.data.profile.cloud?.lastSync || null };
    this.persist();
  }
  cloudDisconnect() {
    this.data.profile.cloud = { serverUrl: '', token: '', enabled: false, lastSync: null };
    this.persist();
  }

  async cloudPull() {
    const c = this.data.profile.cloud;
    const res = await this._api(c.serverUrl, '/api/data', 'GET', null, c.token);
    if (res.data && res.data.profile?.id) {
      const cloudCfg = { ...c, rev: res.rev };
      this.data = normalize(res.data);
      this.data.profile.cloud = cloudCfg;
      localStorage.setItem(LS_DATA(this.id), JSON.stringify(this.data));
    }
    this.data.profile.cloud.lastSync = new Date().toISOString();
    this.persist();
    return res;
  }
  async cloudPush() {
    const c = this.data.profile.cloud;
    const res = await this._api(c.serverUrl, '/api/data', 'PUT', { data: this.data, baseRev: c.rev || 0 }, c.token);
    c.rev = res.rev;
    c.lastSync = new Date().toISOString();
    localStorage.setItem(LS_DATA(this.id), JSON.stringify(this.data)); // 直接落盘，避免再触发 push
    return res;
  }

  async _api(base, path, method, body, token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || `请求失败(${r.status})`);
    return j;
  }
}

/* ---------- 打开存档（解锁后返回 Store） ---------- */
export async function openArchive(meta) {
  const data = loadData(meta.id);
  touchIndex(meta.id);
  const store = new Store(data);
  if (data.profile.cloud?.enabled && data.profile.cloud?.token) {
    try { await store.cloudPull(); } catch { /* 离线时用本地快照 */ }
  }
  return store;
}

/* ---------- 存档导入/导出 ---------- */
export function exportArchive(store) {
  const blob = new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `愿望池存档_${store.data.profile.name}_${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importArchive(file) {
  const text = await file.text();
  const raw = JSON.parse(text);
  if (!raw?.profile?.name || !Array.isArray(raw.wishes)) throw new Error('存档文件格式不正确');
  const data = normalize(raw);
  const id = data.profile.id || uid('user');
  data.profile.id = id;
  const list = listArchives();
  if (list.some((a) => a.id === id)) throw new Error('该存档已在列表中');
  localStorage.setItem(LS_DATA(id), JSON.stringify(data));
  list.unshift({ id, name: data.profile.name, hasPin: !!data.profile.pinHash, createdAt: data.profile.createdAt || todayStr(), lastOpenedAt: Date.now() });
  saveIndex(list);
  return id;
}
