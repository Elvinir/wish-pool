# 愿望池 数据契约与 API

## 一、数据快照契约（前端本地存储 = 后端 SQLite = 同一 JSON 结构）

```jsonc
{
  "version": 3,
  "profile": {
    "id": "user_xxx",            // 存档/用户 ID
    "name": "池中神明名",
    "avatar": null,              // 头像（图片链接 / dataURL；null = 用神名首字印章）—— 修改接口预留
    "pinHash": "...", "pinSalt": "...",   // 仅本地模式使用；云端模式用 bcrypt 存服务端
    "points": 0,                // 香火总数（神力点，**允许小数**，最多 2 位）
    "monthlyLimit": null,        // 每月投币上限（null = 未设置）
    "activeRuleId": "rule_default",   // 当前显示哪套命名规则
    // 神境隐私（联网后对陌生人生效）
    "privacy": { "allowStrangerView": false, "allowStrangerWish": false, "allowStrangerTip": false },
    // 外观（外观系统预留，愿力兑换）
    "appearance": { "seal": null, "theme": null, "frame": null, "owned": [] },
    "createdAt": "2026-12-07",
    "cloud": { "serverUrl": "", "token": "", "enabled": false, "rev": 0, "lastSync": null }
  },
  // 命名规则：只影响神位「名称」，门槛与香火计量全服统一不可改
  // source: system（系统默认）| self（用户自定义）| guild（好友神境下发，预留）
  "namingRules": [ { "id": "rule_default", "owner": "系统默认", "source": "system", "names": ["世间微尘","道观扫洒小友","小吉签","许愿池里的王八","准备跳龙门的锦鲤","开始镜子里看不到自己咯","拥有无上权柄"], "isDefault": true, "createdAt": "…" } ],
  "categories": [ { "id": "cat_x", "name": "即时的小幸福", "color": "#ffb35c", "isDefault": true, "createdAt": "…" } ],
  "wishes": [ {
    "id": "wish_x", "categoryId": "cat_x",
    "title": "我想要什么", "why": "为什么想要它",
    "target": 998,                      // 预计多少钱
    "status": "active | completed | replaced | deleted",
    "createdAt": 1765075200000,         // 时间戳（ms）
    "completedAt": "2026-12-07", "deletedAt": null,
    "points": 4,                        // 达成时发放的香火（示例：100 元当天完成）
    "viaSubId": "sub_x"                 // 平替达成时指向平替项
  } ],
  "transactions": [ { "id": "tx_x", "wishId": "wish_x", "type": "deposit | borrow", "amount": 30, "note": "备注", "date": "2026-12-07", "createdAt": 1765075200001 } ],
  "substitutes": [ { "id": "sub_x", "wishId": "wish_x", "name": "平替名", "desc": "具体介绍", "price": 300, "createdAt": "2026-12-07" } ]
}
```

派生计算（前后端一致的语义）：

- `netSaved(愿望) = Σ deposit − Σ borrow`
- `进度% = min(100, netSaved / target × 100)`；平替项进度同理用 `sub.price`
- 达成条件：`netSaved ≥ target`（原愿）或 `netSaved ≥ sub.price`（平替替换）
- 香火：`calcGain(effectiveTarget, daysTaken, { borrowCount, borrowTotal })` 与门槛 `LEVEL_MIN = [0,10,40,120,300,700,1600]`，在 `docs/js/points.js`，**全服统一不可更改**
  - 金额基数 `金额^0.8 / PACE_DIVISOR`；`PACE_DIVISOR`（当前 **100**）为唯一整体快慢旋钮
  - 速度权重：按基准月存 `BASELINE_MONTHLY = 1500` 元推算期望天数；快于基准最多 **+25%**（金额越小加成越少），慢于基准最低 **×0.4**
  - 挪用权重：每次 −6%，另按「挪用额/金额」最多再 −40%，下限 **×0.5**
  - 结果**允许小数**，保留 2 位，最低保底 0.01
  - 参考：100 元按基准 = 0.40；1000 元按基准 = 2.51（4 倍速 3.14 / 拖沓 5 倍 1.00）；3000 元按基准 = 6.05
- 神位名：`levelTitle(points, names)`，`names` 来自当前生效的命名规则（`activeRuleId` 指向 `namingRules` 中一项）
- 命名规则：`saveCustomRule(store, names)`（7 个名称，覆盖式保存到 `source:'self'` 规则并启用）、`setActiveRule(store, ruleId)`（切换）、`DEFAULT_RULE_ID`（恢复默认）
- 神名/头像：`updateProfile(store, { name?, avatar?, privacy?, appearance? })`；门禁 `canEditProfile(store)` = `PROFILE_EDIT_ENABLED || cloud.enabled`，**只拦 name/avatar**，隐私与外观本地随时可改
- 他人视角：`viewAs(store, { relation: 'self' | 'friend' | 'stranger' })`
  - `stranger`（陌生公共神境）→ `displayName: '无名神明'`、`sealText: '神'`、**默认外观**、**强制系统默认神阶名**；`canViewPool` / `canWish` / `canTip` 由 `privacy` 决定；不可见时 `points: null`、`wishes: []`
  - `friend`（好友神友境）→ 真实神名 + 自定义命名
  - `self` → 全部可见

## 二、REST API（server，端口默认 3000）

| 方法 | 路径 | 认证 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | - | `{name, pin}` → `{token, user}`；name 1-20 字、pin ≥4 位；bcrypt 哈希 |
| POST | `/api/auth/login` | - | `{name, pin}` → `{token, user}`；限流 20 次/分/IP |
| GET  | `/api/data` | Bearer | 拉取存档快照 → `{rev, data}` |
| PUT  | `/api/data` | Bearer | 推送快照 `{data, baseRev}`；rev 落后返回 409 + 最新快照 |
| GET  | `/api/health` | - | 健康检查 |
| GET  | `/api/social/friends` | Bearer | 神友列表（501 占位） |
| POST | `/api/social/friends` | Bearer | 加神友（501 占位） |
| GET  | `/api/social/realms` | Bearer | 神境列表（501 占位） |
| POST | `/api/social/realms/:id/join` | Bearer | 加入神境（501 占位；神境命名规则以 `source:'guild'` 下发） |
| GET  | `/api/social/deity/:id` | Bearer | 他人视角，响应体形状同 `viewAs()`（501 占位） |
| POST | `/api/social/deity/:id/wish` | Bearer | 向他人许愿（501 占位，涉转账） |
| POST | `/api/social/deity/:id/tip` | Bearer | 打赏（501 占位，涉转账） |
| GET  | `/api/social/appearance` | Bearer | 外观商城列表（501 占位） |
| POST | `/api/social/appearance/redeem` | Bearer | 愿力兑换外观（501 占位） |

- JWT：30 天，`WISHPOOL_SECRET` 环境变量配置密钥（生产必改）
- 服务端 SQLite（`server/data/wishpool.db`）：users / categories / wishes / transactions / substitutes / naming_rules 六张关系表，快照按事务全量覆盖，非法行（空标题、非正金额、未知状态、空名称的规则）直接拒收
- `users` 表含 `privacy_json` / `appearance_json` / `avatar` 三列（隐私与外观），旧库自动 ALTER 迁移
- `GET /` 由 Express 静态托管 `docs/`，本地一键跑全栈

## 三、扩展接口

1. **钱包**：前端定义 `window.WishPoolWallet.beforeDeposit(wish, amount)`
   - 返回数字 → 换算金额入账；返回 `false` 或抛错 → 拦截投币
2. **社交**：后端 `/api/social/*` 路由占位，开通后建议新增表 `friendships`、`wish_visits`
3. **提醒系统**：等级/香火阈值已结构化（`points.js LEVELS`），可接 Web Push 或 cron
