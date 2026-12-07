// store.js — 数据层：存档管理 + 本地存储 + 云端 API 适配
// 契约：单一 data 快照（profile/categories/wishes/transactions/substitutes/namingRules），
// 本地 localStorage 持久化；开启云同步后同一契约经 REST 快照接口与后端 SQLite 互通。
import { uid, hashPin, todayStr, monthKey } from './core.js';
import { DEFAULT_NAMES, LEVEL_COUNT } from './points.js';

const LS_INDEX = 'wishpool.archives';
const LS_DATA = (id) => `wishpool.archive.${id}`;
const DATA_VERSION = 2;
export const DEFAULT_RULE_ID = 'rule_default';

export const DEFAULT_CATEGORIES = [
  { name: '即时的小幸福', color: '#ffb35c' },
  { name: '生活质量',     color: '#5fd4a8' },
  { name: '兴趣与体验',   color: '#b48ef7' },
  { name: '未来选择权',   color: '#6aa9ff' },
];
const COLOR_POOL = ['#ff8f6b', '#4ecdc4', '#f06eaa', '#9ad34c', '#e0c26b', '#7f8ffa', '#ff9f9f', '#56c2d6'];

export const newCategory = (name, color) => ({ id: uid('cat'), name, color: color || null, isDefault: false, createdAt: todayStr() });
export const autoColor = (data) => COLOR_POOL[data.categories.length % COLOR_POOL.length];

function defaultData(name) {
  return {
    version: DATA_VERSION,
    profile: {
      id: uid('user'), name,
      pinHash: null, pinSalt: null,
      points: 0,
      monthlyLimit: null,
      createdAt: todayStr(),
      activeRuleId: DEFAULT_RULE_ID,      // 当前显示用哪套命名规则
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

// 存档规范化 / 迁移：补齐命名规则（v1 → v2：6 级默认名升级为 7 级系统默认规则）
function normalize(data) {
  if (!data.profile.cloud) data.profile.cloud = { serverUrl: '', token: '', enabled: false, lastSync: null };
  if (!data.substitutes) data.substitutes = [];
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
