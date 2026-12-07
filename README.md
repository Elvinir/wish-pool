# 🪙 愿望池 WishPool

记录愿望 · 建立愿望池 · 协助资金分配的本地优先全栈应用。
每位用户既是**投币的信者**，也是**待成长的神明**——每次完成许愿都会攒下「**香火**」，神位步步升阶。

📱 **手机网页地址**：https://elvinir.github.io/wish-pool/ （用手机浏览器打开 → 添加到主屏幕，即当 App 用；数据存本机，断网可用）

## 功能总览

| 模块 | 说明 |
| --- | --- |
| 存档认证 | 本机多存档（每位神明一份），可设口令（SHA-256 加盐哈希）；预留云端账号 API |
| 愿望卡片 | 分类（4 个默认 + 自建）· 我想要什么 · 预计多少钱 · 为什么想要它 · 进度百分比 |
| 投币 | 「今天我先投」自动记日期入明细，自动算进度；预留 `window.WishPoolWallet` 钱包扩展接口 |
| 临时借用 | 自动记日期、算剩余余额，明细中显示**红色负数**，需写情况说明 |
| 平替 | 大纲式子项：介绍 + 平替价 + 各自进度百分比，攒够后可「以此平替完成」（按平替价计香火） |
| 明细清单 | 卡片上的 📖 图标直接点开当前愿望的存款进度明细 |
| 达成 | 攒够后主屏行目与详情页出现 ✓，点击达成记入**台账** |
| 回收站 | 删除的愿望进「哎呀，1元硬币没扔中」，可捞回或彻底划掉 |
| 香火系统 | 隐藏公式（金额越大、攒得越快 → 香火越多）；门槛与计量**全服统一不可改**；七级神位**名称可自定义/可切换** + 升阶动画 |
| 成长节奏 | `PACE_DIVISOR = 10`（`docs/js/points.js`）：整体比初版慢 10 倍，1000 元愿望 ≈ 20 香火，升满七阶约需 130 个中额愿望 |
| 月度上限 | 每月投币上限，接近/超出自动在主屏提醒 |
| 神友圈 | 「敬请期待」页，社交 API 已预留（`/api/social/*`），未来加入好友神境后可显示神境的命名规则 |

**神位阶谱（系统默认命名，门槛固定）**

| 阶 | 门槛（香火） | 默认神位名 |
| --- | --- | --- |
| 1 | 0 | 世间微尘 |
| 2 | 60 | 道观扫洒小友 |
| 3 | 180 | 小吉签 |
| 4 | 450 | 许愿池里的王八 |
| 5 | 800 | 准备跳龙门的锦鲤 |
| 6 | 1300 | 开始镜子里看不到自己咯 |
| 7 | 2600 | 拥有无上权柄 |

- **计算逻辑与门槛是铁律**：`docs/js/points.js` 的 `calcGain()` 与 `LEVEL_MIN` 全服统一、不可更改
- **节奏旋钮**：`PACE_DIVISOR`（当前 10）是唯一的快慢开关，改它即可整体加速/减速，**不影响门槛**。参考量级：

  | 愿望金额 | 当天完成 | 30 天 | 90 天以上 |
  |---|---|---|---|
  | 100 元 | 4 | 4 | 3 |
  | 500 元 | 14 | 12 | 9 |
  | 1000 元 | 23 | 20 | 14 |
  | 3000 元 | 51 | 45 | 32 |
- **命名规则可换**：设置 → 神位阶谱 → 「自定义」可改写 7 个神位名并启用；多套规则可在同页切换；「恢复默认」一键回到系统命名
- **神境命名（预留）**：规则带 `source: system | self | guild`，未来加入好友神境后，神境下发的命名规则会以 `guild` 来源进入你的规则列表，可随时切换显示

## 目录结构

```
wish-pool/
├── docs/              # 纯静态 SPA（零构建，GitHub Pages 发布源目录）
│   ├── index.html
│   ├── css/style.css
│   └── js/            # core/points/store/ui/ops + views/*
├── server/            # 后端 API（Express + node:sqlite + JWT）
│   ├── src/index.js   # 认证 + 存档快照同步 + 静态托管前端
│   └── data/          # SQLite 数据库文件（自动生成）
├── tests/e2e.mjs      # 真实浏览器端到端测试（36 项断言）
├── scripts/gen-icons.mjs  # 生成 PWA 铜钱图标
├── API.md             # 前后端数据契约
└── shots/             # 界面截图
```

## 本地运行

### 方式一：一键全栈（推荐）

```bash
cd server
npm install
npm start
# 打开 http://localhost:3000 —— 前端 + API 都在这一个服务里
```

### 方式二：纯前端（手机网页模式）

`docs/` 目录本身就是一个完整可用的纯静态站点，数据存浏览器 localStorage，不需要后端：

```bash
cd docs
npx serve .        # 或任何静态服务器
```

> 部署到 GitHub Pages 后，手机浏览器打开即用，数据只存本机手机浏览器里。

## 发布到手机网页（GitHub Pages）

### 第 0 步：申请 GitHub Token（PAT）

1. 登录 GitHub → 右上角头像 → **Settings** → 左栏最底 **Developer settings**
2. **Personal access tokens** → **Tokens (classic)** → **Generate new token (classic)**
3. 勾选范围：只要 **`repo`**（推送代码用）→ 生成后**立刻复制保存**（只显示一次，刷新就没了）

### 第 1 步：建仓库并推送

在 GitHub 上新建一个仓库（如 `wish-pool`，Public），然后在本目录：

```bash
cd wish-pool
git init
git add .
git commit -m "愿望池 v1.0"
git branch -M main
git remote add origin https://github.com/<你的用户名>/wish-pool.git
git push -u origin main
```

push 时弹出的登录框里：用户名填 GitHub 用户名，**密码栏粘贴刚才的 Token**（不是账号密码）。
或者直接把 token 写进远程地址（方便但注意别截图外泄）：

```bash
git remote set-url origin https://<你的TOKEN>@github.com/<你的用户名>/wish-pool.git
```

### 第 2 步：开启 Pages

仓库页面 → **Settings** → **Pages**：
- Source 选 **Deploy from a branch**
- Branch 选 `main`，**文件夹选 `/docs`**（GitHub Pages 只支持 `/` 或 `/docs` 两个源目录，所以前端放在 `docs/`）
- Save → 等 1~2 分钟，得到地址：`https://<你的用户名>.github.io/wish-pool/`

手机浏览器打开这个地址即可，建议「添加到主屏幕」当 App 用（已配 PWA：全屏运行 + 离线可用 + 铜钱图标）。

> ⚠️ 注意：`server/` 目录不会被发布（Pages 只发布静态文件），云端 API 以后部署到 VPS / Render / Fly.io 时再启动 `npm start`。
> ⚠️ Token 等同账号密码，不要发给别人、不要提交进 git。

## 数据与安全

- 本地模式：全部数据存 `localStorage`（键 `wishpool.archives` / `wishpool.archive.<id>`），存档可在设置页**导出/导入 JSON** 备份
- 口令：WebCrypto SHA-256 + 随机盐哈希，明文不落盘
- 云端模式：bcrypt 哈希 + JWT（30 天），SQLite 参数化查询防注入，快照 rev 乐观锁防两端互覆
- 前端所有用户输入经 `escapeHtml` 转义，防 XSS

## 已预留的未来扩展

| 扩展 | 入口 |
| --- | --- |
| 真实钱包/支付 | 前端 `window.WishPoolWallet.beforeDeposit(wish, amount)`（见 `docs/js/ops.js`） |
| 云端账号登录 | 后端 `/api/auth/*` + 前端设置页「云端同步」 |
| 神友圈社交 | 后端 `/api/social/*` 占位 + 前端「敬请期待」页 |
| 提醒系统 | 香火/等级数据已结构化，可挂 push 通知 |

## 测试

后端需先启动（`server: npm start`），Edge 在默认路径：

```bash
node tests/e2e.mjs      # 36 项真实浏览器断言：建档→许愿→投币→借用→平替→达成→台账→回收站→命名规则→持久化
node tests/shot.mjs     # 生成主屏/详情截图到 shots/

# 直接测线上手机网页（GitHub Pages）
WP_BASE=https://elvinir.github.io/wish-pool node tests/e2e.mjs
```
