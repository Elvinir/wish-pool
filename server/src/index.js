// index.js — Express 服务：JWT 认证 + 存档快照 API + 静态托管前端
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { users, loadSnapshot, saveSnapshot } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.WISHPOOL_SECRET || 'dev-only-secret-change-me'; // 生产环境务必用环境变量
const TOKEN_TTL = '30d';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

// 基础安全头
app.use((req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  next();
});

// 朴素限流（认证接口：每 IP 每分钟 20 次）
const hits = new Map();
setInterval(() => hits.clear(), 60_000);
app.use(['/api/auth/register', '/api/auth/login'], (req, res, next) => {
  const ip = req.ip;
  const n = (hits.get(ip) || 0) + 1;
  hits.set(ip, n);
  if (n > 20) return res.status(429).json({ error: '太频繁了，稍后再试' });
  next();
});

// 校验器
const vName = (s) => typeof s === 'string' && s.trim().length >= 1 && s.trim().length <= 20;
const vPin = (s) => typeof s === 'string' && s.length >= 4 && s.length <= 64;

// 注册
app.post('/api/auth/register', async (req, res) => {
  const { name, pin } = req.body || {};
  if (!vName(name)) return res.status(400).json({ error: '账号名需 1-20 字' });
  if (!vPin(pin)) return res.status(400).json({ error: '口令至少 4 位' });
  if (users.byName(name.trim())) return res.status(409).json({ error: '此账号名已被占用' });
  const id = `user_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const hash = await bcrypt.hash(pin, 10);
  users.create(id, name.trim(), hash);
  const token = jwt.sign({ uid: id }, JWT_SECRET, { expiresIn: TOKEN_TTL });
  res.json({ token, user: { id, name: name.trim() } });
});

// 登录
app.post('/api/auth/login', async (req, res) => {
  const { name, pin } = req.body || {};
  const u = vName(name) ? users.byName(name.trim()) : null;
  if (!u || !(await bcrypt.compare(String(pin || ''), u.pin_hash))) {
    return res.status(401).json({ error: '账号或口令不正确' });
  }
  const token = jwt.sign({ uid: u.id }, JWT_SECRET, { expiresIn: TOKEN_TTL });
  res.json({ token, user: { id: u.id, name: u.name } });
});

// 认证中间件
function auth(req, res, next) {
  const h = String(req.headers.authorization || '');
  const m = h.match(/^Bearer (.+)$/);
  if (!m) return res.status(401).json({ error: '未登录' });
  try {
    const payload = jwt.verify(m[1], JWT_SECRET);
    if (!users.byId(payload.uid)) return res.status(401).json({ error: '账号不存在' });
    req.uid = payload.uid;
    next();
  } catch {
    return res.status(401).json({ error: '登录已过期' });
  }
}

// 读取存档快照
app.get('/api/data', auth, (req, res) => {
  const data = loadSnapshot(req.uid);
  if (!data) return res.status(404).json({ error: '存档不存在' });
  res.json({ rev: users.rev(req.uid), data });
});

// 推送存档快照（rev 乐观锁，防止两端互覆）
app.put('/api/data', auth, (req, res) => {
  const { data, baseRev } = req.body || {};
  if (!data || !data.profile || !Array.isArray(data.wishes) || !Array.isArray(data.categories)) {
    return res.status(400).json({ error: '存档格式不正确' });
  }
  const cur = users.rev(req.uid);
  if (Number(baseRev) < cur) {
    return res.status(409).json({ error: '云端有更新版本，请先拉取', rev: cur, data: loadSnapshot(req.uid) });
  }
  const rev = saveSnapshot(req.uid, data);
  res.json({ ok: true, rev });
});

app.get('/api/health', (req, res) => res.json({ ok: true, ts: Date.now() }));

// ---- 社交接口（神友圈 / 神境 · 预留占位，待后续开通） ----
// 契约已定，实现待补。核心规则见 docs/js/store.js 的 viewAs()：
//   · 陌生人公共神境：只返回默认外观 + 默认神阶名，不返回真名 / 头像 / 自定义命名；
//     许愿池与香火是否可见取决于主人 privacy.allowStrangerView。
//   · 好友神境（神友境）：返回真实神名与自定义命名。
const SOCIAL_STUB = { error: '神友圈尚未开通，敬请期待', planned: true };

app.get('/api/social/friends', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
app.post('/api/social/friends', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
// 神境（公会）：加入 / 列表 / 神境命名规则下发（source: 'guild'）
app.get('/api/social/realms', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
app.post('/api/social/realms/:id/join', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
// 他人视角：?relation=friend|stranger，响应体形状见 viewAs()
app.get('/api/social/deity/:id', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
// 向他人许愿 / 打赏（涉转账，需接支付后开放）
app.post('/api/social/deity/:id/wish', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
app.post('/api/social/deity/:id/tip', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
// 外观系统：列表 / 兑换（愿力或香火结算）
app.get('/api/social/appearance', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
app.post('/api/social/appearance/redeem', auth, (req, res) => res.status(501).json(SOCIAL_STUB));
// 兜底：其余 social 路径
app.all('/api/social/*', auth, (req, res) => res.status(501).json(SOCIAL_STUB));

// 静态托管前端（本地一键运行：起服务即含前端）
const frontDir = path.join(__dirname, '..', '..', 'docs');
if (fs.existsSync(frontDir)) {
  app.use(express.static(frontDir));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(frontDir, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`🪙 愿望池服务已启动: http://localhost:${PORT}`);
  console.log(`   API: http://localhost:${PORT}/api/health`);
});
