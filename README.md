# 🪙 愿望池 WishPool

记录愿望 · 建立愿望池 · 协助资金分配的本地优先全栈应用。
每位用户既是**投币的信者**，也是**待成长的神明**——每次完成许愿都会攒下「**香火**」，神位步步升阶。

📱 **手机网页地址**：https://elvinir.github.io/wish-pool/ （用手机浏览器打开 → 添加到主屏幕，即当 App 用；数据存本机，断网可用）

## 📄 文档

| 文档 | 给谁看 | 内容 |
| --- | --- | --- |
| [`docs/使用说明.txt`](docs/使用说明.txt) | **客户 / 终端用户** | 怎么打开、怎么用、每个功能干什么、常见问题、数据安全 |
| [`设置与规则详解.md`](设置与规则详解.md) | **开发者 / 维护者** | 全部设置与计算逻辑、参数表、量级对照、业务规则、预留接口、**调整速查表** |
| [`API.md`](API.md) | 前后端 | 数据契约 + REST 接口 |
| `迁移说明-换电脑继续开发.md` | 开发者 | 换电脑解压即跑、改哪改哪、更新线上步骤 |

> 客户说明在 App 里也有：首次打开会自动弹 9 页新手引导；设置 → 使用说明 可随时重看或下载 txt。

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
| 香火系统 | 隐藏公式（金额、速度、挪用三维权衡）；**允许小数**；门槛与计量**全服统一不可改**；七级神位**名称可自定义/可切换** + 升阶动画 |
| 成长节奏 | `PACE_DIVISOR = 100`（`docs/js/points.js`）：基准月存 1500 元推算「期望天数」，小额几乎无加速加成、拖沓与挪用减权。1000 元愿望 ≈ 2.5 香火 |
| 月度上限 | 每月投币上限，接近/超出自动在主屏提醒 |
| 神名/头像 | 落座后暂不可改，接口已就绪（`updateProfile`），后续版本或联网后开启 |
| 神境隐私 | 陌生公共神境统一显示**默认外观 + 默认神阶名**、不暴露真名；是否允许陌生人看池 / 向你许愿可在设置里开关（联网后生效） |
| 神友圈 | 「敬请期待」页 + 神境规矩说明，社交 API 已预留（`/api/social/*` 共 9 个端点） |
| 外观系统 | 印章 / 主题 / 头像框，将以愿力兑换，接口已预留 |

**神位阶谱（系统默认命名，门槛固定）**

| 阶 | 门槛（香火） | 默认神位名 |
| --- | --- | --- |
| 1 | 0 | 世间微尘 |
| 2 | 10 | 道观扫洒小友 |
| 3 | 40 | 小吉签 |
| 4 | 120 | 许愿池里的王八 |
| 5 | 300 | 准备跳龙门的锦鲤 |
| 6 | 700 | 开始镜子里看不到自己咯 |
| 7 | 1600 | 拥有无上权柄 |

### 香火计量（保密 · 铁律）

`docs/js/points.js` 的 `calcGain(金额, 天数, { borrowCount, borrowTotal })`，三维权衡：

1. **金额基数** = `金额^0.8 / 100` —— 钱越多越多，小额被指数压得很低
2. **速度权重** —— 按「基准月存 1500 元」推算期望天数：
   - 快于基准：小幅加成（**最多 +25%**），且**金额越小加成越少**（小愿望攒得快是理所当然）
   - 慢于基准：明显拖沓则减权（**最低 ×0.4**）
3. **挪用权重** —— 每次借用 −6%，另按「挪用额/愿望金额」最多再 −40%（**下限 ×0.5**）

参考量级（无挪用）：

| 愿望金额 | 期望天数 | 4 倍速 | 按基准 | 拖沓 5 倍 |
|---|---|---|---|---|
| 50 元 | 1 天 | 0.23 | 0.23 | 0.09 |
| 100 元 | 2 天 | 0.41 | 0.40 | 0.16 |
| 500 元 | 10 天 | 1.62 | 1.44 | 0.58 |
| 1000 元 | 20 天 | 3.14 | 2.51 | 1.00 |
| 3000 元 | 60 天 | 7.56 | 6.05 | 2.42 |
| 10000 元 | 200 天 | 19.81 | 15.85 | 6.34 |

挪用示例（1000 元按基准）：0 次 = 2.51 → 1 次 100 元 = 2.26 → 3 次 500 元 = 1.56 → 5 次 800 元 = 1.26

**升满七阶所需愿望数**：中额（1000 元）约 640 个；小额（100 元）约 4000 个；大额（3000 元）约 270 个。

- **节奏旋钮**：`PACE_DIVISOR` 是唯一的整体快慢开关，与门槛解耦
- **命名规则可换**：设置 → 神位阶谱 → 「自定义」可改写 7 个神位名并启用；多套规则可在同页切换；「恢复默认」一键回到系统命名
- **神境命名（预留）**：规则带 `source: system | self | guild`，未来加入好友神境后，神境下发的命名规则会以 `guild` 来源进入你的规则列表，可随时切换显示

### 联网后的可见性规则

`viewAs(store, { relation })` 已实现并通过测试：

| 视角 | 神名 | 外观 | 神阶名 | 许愿池 |
|---|---|---|---|---|
| 自己 | 真实 | 自己的 | 自定义 | 全部 |
| 好友（神友境） | 真实 | 自己的 | 自定义 | 全部 |
| 陌生人（公共神境） | **「无名神明」** | **默认外观** | **系统默认** | 取决于 `privacy.allowStrangerView` |

陌生人能否向你许愿 / 打赏，由 `privacy.allowStrangerWish` / `allowStrangerTip` 控制（默认全拒绝）。

## 目录结构

```
wish-pool/
├── docs/              # 纯静态 SPA（零构建，GitHub Pages 发布源目录）
│   ├── index.html
│   ├── css/style.css
│   ├── js/            # core/points/store/ui/ops/guide + views/*
│   ├── sw.js          # 离线缓存（网络优先）
│   ├── manifest.webmanifest
│   ├── icons/         # PWA 铜钱图标
│   └── 使用说明.txt    # 面向客户的说明（App 内可下载）
├── server/            # 后端 API（Express + node:sqlite + JWT）
│   ├── src/index.js   # 认证 + 存档快照同步 + 静态托管前端
│   └── data/          # SQLite 数据库文件（自动生成）
├── tests/e2e.mjs      # 真实浏览器端到端测试（73 项断言）
├── scripts/gen-icons.mjs  # 生成 PWA 铜钱图标
├── API.md             # 前后端数据契约
├── 设置与规则详解.md   # 全部设置与计算逻辑存档（调整时查这个）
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

| 扩展 | 入口 | 状态 |
| --- | --- | --- |
| 真实钱包/支付 | 前端 `window.WishPoolWallet.beforeDeposit(wish, amount)`（`docs/js/ops.js`） | 钩子可用 |
| 云端账号登录 | 后端 `/api/auth/*` + 设置页「云端同步」 | 已实现 |
| 神名/头像修改 | `store.js` 的 `updateProfile()` + `PROFILE_EDIT_ENABLED` 开关 | 接口就绪，默认关闭 |
| 神境隐私 | `profile.privacy` + `viewAs(store, { relation })` | 已实现，联网后生效 |
| 神友圈社交 | 后端 `/api/social/*`（9 个端点占位）+ 前端「敬请期待」页 | 契约已定 |
| 外观系统 | `profile.appearance` + `APPEARANCE_ENABLED` + `/api/social/appearance/*` | 接口预留 |
| 陌生人许愿/打赏 | `privacy.allowStrangerWish` / `allowStrangerTip` + `/api/social/deity/:id/wish\|tip` | 接口预留（涉支付） |
| 提醒系统 | 香火/等级数据已结构化，可挂 push 通知 | 数据就绪 |
| 调试入口 | 控制台 `__wpStore` 访问当前存档 | 可用 |

**功能开关**（`docs/js/store.js` 顶部）：`PROFILE_EDIT_ENABLED` / `APPEARANCE_ENABLED` / `SOCIAL_ENABLED`，后续版本置 `true` 即可开放，无需改动调用方。

## 测试

后端需先启动（`server: npm start`），Edge 在默认路径：

```bash
node tests/e2e.mjs      # 73 项真实浏览器断言：首次引导→建档→许愿→投币→借用→平替→达成→台账→回收站→命名规则→新公式→隐私→持久化
node tests/shot.mjs     # 生成主屏/详情截图到 shots/

# 直接测线上手机网页（GitHub Pages）
WP_BASE=https://elvinir.github.io/wish-pool node tests/e2e.mjs
```
