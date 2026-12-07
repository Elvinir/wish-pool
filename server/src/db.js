// db.js — SQLite 数据库（node:sqlite）：用户 + 关系型存档表
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, 'wishpool.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL UNIQUE,
  pin_hash      TEXT NOT NULL,
  points        REAL NOT NULL DEFAULT 0,
  monthly_limit REAL,
  created_at    TEXT NOT NULL,
  rev           INTEGER NOT NULL DEFAULT 0,
  updated_at    TEXT
);

CREATE TABLE IF NOT EXISTS categories (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  color      TEXT,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS wishes (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id  TEXT,
  title        TEXT NOT NULL,
  why          TEXT,
  target       REAL NOT NULL,
  status       TEXT NOT NULL DEFAULT 'active',
  created_at   INTEGER NOT NULL,
  completed_at TEXT,
  deleted_at   TEXT,
  points       REAL,
  via_sub_id   TEXT
);

CREATE TABLE IF NOT EXISTS transactions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wish_id    TEXT NOT NULL,
  type       TEXT NOT NULL CHECK(type IN ('deposit','borrow')),
  amount     REAL NOT NULL,
  note       TEXT,
  date       TEXT,
  created_at INTEGER
);

CREATE TABLE IF NOT EXISTS substitutes (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  wish_id    TEXT NOT NULL,
  name       TEXT NOT NULL,
  desc       TEXT,
  price      REAL NOT NULL,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS naming_rules (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner      TEXT NOT NULL,
  source     TEXT NOT NULL DEFAULT 'self',   -- system | self | guild
  names_json TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_wishes_user   ON wishes(user_id);
CREATE INDEX IF NOT EXISTS idx_txs_user     ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_subs_user    ON substitutes(user_id);
CREATE INDEX IF NOT EXISTS idx_cats_user    ON categories(user_id);
CREATE INDEX IF NOT EXISTS idx_rules_user   ON naming_rules(user_id);
`);

// 旧库迁移：users 增加 active_rule_id（已存在则忽略）
try { db.exec(`ALTER TABLE users ADD COLUMN active_rule_id TEXT DEFAULT 'rule_default'`); } catch { /* 列已存在 */ }
// 旧库迁移：隐私与外观（联网 / 外观系统预留）
try { db.exec(`ALTER TABLE users ADD COLUMN privacy_json TEXT`); } catch { /* 列已存在 */ }
try { db.exec(`ALTER TABLE users ADD COLUMN appearance_json TEXT`); } catch { /* 列已存在 */ }
try { db.exec(`ALTER TABLE users ADD COLUMN avatar TEXT`); } catch { /* 列已存在 */ }

/* ---------- 快照读写（与前端 data 契约一致） ---------- */

export function loadSnapshot(userId) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  if (!user) return null;
  const cats = db.prepare('SELECT * FROM categories WHERE user_id = ?').all(userId)
    .map((r) => ({ id: r.id, name: r.name, color: r.color, isDefault: !!r.is_default, createdAt: r.created_at }));
  const wishes = db.prepare('SELECT * FROM wishes WHERE user_id = ?').all(userId)
    .map((r) => ({ id: r.id, categoryId: r.category_id, title: r.title, why: r.why, target: r.target,
      status: r.status, createdAt: r.created_at, completedAt: r.completed_at, deletedAt: r.deleted_at,
      points: r.points, viaSubId: r.via_sub_id }));
  const txs = db.prepare('SELECT * FROM transactions WHERE user_id = ?').all(userId)
    .map((r) => ({ id: r.id, wishId: r.wish_id, type: r.type, amount: r.amount, note: r.note, date: r.date, createdAt: r.created_at }));
  const subs = db.prepare('SELECT * FROM substitutes WHERE user_id = ?').all(userId)
    .map((r) => ({ id: r.id, wishId: r.wish_id, name: r.name, desc: r.desc, price: r.price, createdAt: r.created_at }));
  const rules = db.prepare('SELECT * FROM naming_rules WHERE user_id = ?').all(userId)
    .map((r) => ({ id: r.id, owner: r.owner, source: r.source, names: JSON.parse(r.names_json || '[]'), isDefault: !!r.is_default, createdAt: r.created_at }));
  return {
    version: 3,
    profile: {
      id: user.id, name: user.name, points: user.points,
      avatar: user.avatar || null,
      monthlyLimit: user.monthly_limit, createdAt: user.created_at,
      activeRuleId: user.active_rule_id || 'rule_default',
      privacy: safeJson(user.privacy_json, { allowStrangerView: false, allowStrangerWish: false, allowStrangerTip: false }),
      appearance: safeJson(user.appearance_json, { seal: null, theme: null, frame: null, owned: [] }),
      pinHash: null, pinSalt: null, // 口令哈希不下发
      cloud: { serverUrl: '', token: '', enabled: false, lastSync: null },
    },
    categories: cats, wishes, transactions: txs, substitutes: subs, namingRules: rules,
  };
}

function safeJson(raw, fallback) {
  try { return { ...fallback, ...JSON.parse(raw || '{}') }; } catch { return { ...fallback }; }
}

// 全量覆盖式保存（事务内 delete + insert），rev 乐观锁
export function saveSnapshot(userId, data) {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM categories WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM transactions WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM substitutes WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM naming_rules WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM wishes WHERE user_id = ?').run(userId);

    const insCat = db.prepare('INSERT INTO categories (id,user_id,name,color,is_default,created_at) VALUES (?,?,?,?,?,?)');
    for (const c of data.categories || []) insCat.run(String(c.id), userId, String(c.name).slice(0, 30), c.color ? String(c.color).slice(0, 16) : null, c.isDefault ? 1 : 0, c.createdAt || null);

    const insWish = db.prepare('INSERT INTO wishes (id,user_id,category_id,title,why,target,status,created_at,completed_at,deleted_at,points,via_sub_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    for (const w of data.wishes || []) {
      if (typeof w.title !== 'string' || !w.title.trim() || !(Number(w.target) > 0)) continue; // 非法行拒收
      insWish.run(String(w.id), userId, w.categoryId ? String(w.categoryId) : null, w.title.slice(0, 120), w.why ? String(w.why).slice(0, 600) : null,
        Number(w.target), ['active', 'completed', 'replaced', 'deleted'].includes(w.status) ? w.status : 'active',
        Number(w.createdAt) || Date.now(), w.completedAt || null, w.deletedAt || null, w.points ?? null, w.viaSubId || null);
    }

    const insTx = db.prepare('INSERT INTO transactions (id,user_id,wish_id,type,amount,note,date,created_at) VALUES (?,?,?,?,?,?,?,?)');
    for (const t of data.transactions || []) {
      const amt = Number(t.amount);
      if (!(amt > 0) || !['deposit', 'borrow'].includes(t.type)) continue;
      insTx.run(String(t.id), userId, String(t.wishId), t.type, Math.round(amt * 100) / 100, t.note ? String(t.note).slice(0, 200) : null, String(t.date || '').slice(0, 10), Number(t.createdAt) || Date.now());
    }

    const insSub = db.prepare('INSERT INTO substitutes (id,user_id,wish_id,name,desc,price,created_at) VALUES (?,?,?,?,?,?,?)');
    for (const s of data.substitutes || []) {
      if (!String(s.name || '').trim() || !(Number(s.price) > 0)) continue;
      insSub.run(String(s.id), userId, String(s.wishId), String(s.name).slice(0, 60), s.desc ? String(s.desc).slice(0, 400) : null, Math.round(Number(s.price) * 100) / 100, s.createdAt || null);
    }

    // 命名规则：只存神位名数组（长度必须等于固定阶数，否则拒收，由前端 normalize 兜底）
    const insRule = db.prepare('INSERT INTO naming_rules (id,user_id,owner,source,names_json,is_default,created_at) VALUES (?,?,?,?,?,?,?)');
    for (const r of data.namingRules || []) {
      const names = Array.isArray(r.names) ? r.names.map((n) => String(n || '').trim().slice(0, 20)) : [];
      if (!names.length || names.some((n) => !n)) continue;
      insRule.run(String(r.id), userId, String(r.owner || '未命名').slice(0, 30),
        ['system', 'self', 'guild'].includes(r.source) ? r.source : 'self', JSON.stringify(names), r.isDefault ? 1 : 0, r.createdAt || null);
    }

    db.prepare(`UPDATE users SET points = ?, monthly_limit = ?, active_rule_id = ?,
      privacy_json = ?, appearance_json = ?, avatar = ?, rev = rev + 1, updated_at = ? WHERE id = ?`)
      .run(Number(data.profile?.points) || 0, data.profile?.monthlyLimit ?? null, String(data.profile?.activeRuleId || 'rule_default'),
        JSON.stringify(data.profile?.privacy || {}), JSON.stringify(data.profile?.appearance || {}),
        data.profile?.avatar ? String(data.profile.avatar).slice(0, 500) : null,
        new Date().toISOString(), userId);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return db.prepare('SELECT rev FROM users WHERE id = ?').get(userId).rev;
}

export const users = {
  create: (id, name, pinHash) => db.prepare('INSERT INTO users (id, name, pin_hash, created_at) VALUES (?,?,?,?)').run(id, name, pinHash, new Date().toISOString()),
  byName: (name) => db.prepare('SELECT * FROM users WHERE name = ?').get(name),
  byId: (id) => db.prepare('SELECT * FROM users WHERE id = ?').get(id),
  rev: (id) => db.prepare('SELECT rev FROM users WHERE id = ?').get(id)?.rev ?? 0,
};
