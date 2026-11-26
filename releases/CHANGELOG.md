# 版本变更记录

一共 17 个里程碑版本 + 5 个调试中间版。所有包都是同一个应用（`cn.edu.fit.fitpoints`，v17 起包名改为 `cn.fxck.fit.fitpoints`）在 1.2.80 基础上的改造，签名统一用同一把自签证书（`C=CN, O=rsnet, OU=IT, CN=rsnet`），可以互相覆盖安装。

> 只有 v17 与前面所有版本**包名不同**，因此 v17 适合与官方版共存；其余版本覆盖官方版前需要先卸载（签名不同）。

| 版本 | 目录 | 体积 | SHA256(前12) | 一句话 |
|---|---|---|---|---|
| v01 | `v01-anticheat` | 33.2 MB | `3fde50bb8e2a` | 去反作弊 |
| v02 | `v02-glass-css-v1` | 33.2 MB | `58f38f444356` | CSS 玻璃 v1 |
| v03 | `v03-glass-css-v2` | 33.2 MB | `222e3cef9641` | CSS 玻璃 v2（照着 SoftGlass/MIUIX 参数重做） |
| v04 | `v04-liquid-pro` | 33.2 MB | `dd133843b5a3` | WebGL 真折射玻璃 + 参数面板 |
| v05 | `v05-pro2-tuning` | 33.2 MB | `47027394e55d` | 玻璃观感调色（去白、去脏） |
| v06 | `v06-pro3-settings` | 33.2 MB | `2fc0aca6e4c3` | 去悬浮球，入口进「我的-设置」 |
| v07 | `v07-clean-ui` | 33.2 MB | `53648e17ae05` | 拆掉引擎，回到干净卡片设计系统 |
| v08 | `v08-sniffer-1` | 33.2 MB | `caec56ccbd8a` | 接口嗅探 v1（存储中转） |
| v09 | `v09-sniffer-2` | 33.2 MB | `949296c70888` | 接口嗅探 v2（evalJS 直推 + 写文件） |
| v10 | `v10-shell-v1` | 33.2 MB | `b8a2305a2f06` | **自绘界面 v1**（脱离 uni 模板） |
| v11 | `v11-shell-v2-features` | 33.2 MB | `59811ba78015` | 自绘界面 v2（＋面板四功能） |
| v12 | `v12-shell-v3-statusbar` | 33.2 MB | `65e8622750d8` | 自绘界面 v3（状态栏留白） |
| v13 | `v13-shell-v4-spacer` | 33.2 MB | `e2adc807a1fe` | 自绘界面 v4（留白 44px + 实体占位） |
| v14 | `v14-shell-v5-data` | 33.2 MB | `312558579742` | 自绘界面 v5（业务层推数据） |
| v15 | `v15-shell-v6-perf` | 33.2 MB | `0759f48729e1` | 自绘界面 v6（去掉拖慢的重型嗅探） |
| v16 | `v16-shell-v7-back` | 33.2 MB | `b456bbbd2b22` | 自绘界面 v7（返回键接管 + 排行四档） |
| v17 | `v17-rename-pkg` | 33.2 MB | `523f065b0075` | 包名改 `cn.fxck.fit.fitpoints` |

---

## v01 去反作弊

**改**：`assets/apps/__UNI__FA39757/www/app-service.js` 里 `utils/deviceRisk.js`（模块 8190）唯一汇聚点 `checkDeviceRisk` 直接返回 SAFE。

- 原生 UTS 插件 `device-risk-check` 从此不再被调用：模拟器判定（Build 指纹 / qemu 文件痕迹 / abi-x86）、虚拟定位判定（`mock_location` 开关 + `isFromMockProvider`）全部失效
- 三条链路（签到提交、扫码签到、获取定位）都不再弹「无法继续签到」，也不再抛 `isDeviceRiskBlocked`
- 「+」面板从 8 格裁到 4 格：删掉 打卡 / 我的券包 / FIT12345 / 心理驿站，保留 扫一扫 / 二维码 / 图书系统 / 电费查询，`onTopTabBar` 的 switch 同步重映射
- 更新弹窗 5 处全关：`/api/v1/app/version` 直接返回空、首页 onLoad 去掉检测、`checkUpdateNotes` 置空、登录后两处 `updateNotes?mode=ack` 改跳首页

**没动**：dex、lib、manifest、resources.arsc

## v02 CSS 玻璃 v1

**加**：全局样式层换成玻璃拟态 —— 页面弥散光斑渐变、卡片 `backdrop-filter: blur + saturate`、底部 dock 改悬浮胶囊、按钮渐变蓝、选中态去薄荷绿。

**问题**：光斑太淡 + 底色给到 0.56，看起来就是"一层白雾"，被判定为效果差。

## v03 CSS 玻璃 v2

**改**：按 SoftGlass 逆向出的 HyperOS 玻璃 uniform 重做数值。

- `saturation 2.2` / `brightness 1.08` / `smallBlur 80px@3x ≈ 26.7dp`
- `innerColorWhite .15` / `innerBottom .05` / `glassColorMix .10` / `darker .20` → 四条 inset 亮线 + 边缘压暗
- 方向光 `(-0.4, 0.6, -0.8)`，上下亮度 2:1
- 调色板换 MIUIX（`#3482FF` / `#EAF2FF` / `#C2D9FF`）
- 加 48×48 噪声 PNG 做 overlay，压渐变分层

**加**：`docs/reverse-notes.md` 里配套的参数对照表。

## v04 液态玻璃 pro（WebGL2）

**加**：真正的 shader 管线，`hlz-glass.js`：

- 全屏 WebGL2 canvas 三层 pass：壁纸 → 1/4 降采样 + 两趟高斯 → 逐像素 SDF 圆角 + 折射位移 + 色散 + smooth5 倒角方向光 + specular + 颗粒
- 每帧从 `getBoundingClientRect()` + `getComputedStyle()` 收集最多 26 块面板（含滚动容器裁剪）
- 设置面板（拖参数）、预测性返回手势（跟手位移 + 回弹）

**问题**：壁纸近纯白 + tint 0.62 → 整片发白发灰；只有 24 个类有投影，其余 90 个容器透明无框，看起来像界面坏了。

## v05 pro2 调色

**改**：tint 0.62 → 0.34，模糊 1.45，折射 0.55，色散 0.05；给全部 114 个玻璃容器补 `inset 0 0 0 .5px` + 双层投影。

**加**：轻 / 标准 / 浓 三档预设。

## v06 pro3 设置入口化

**改**：

- 删掉右侧悬浮球，参数页改成全屏设置页，入口注入到「我的 → 设置」列表（`pages/mine/setting/list`，注入一个原生 DOM 行）
- 壁纸换成四角淡彩渐变（`#DAE5FF / #E6F8ED / #F1E6FF / #F6F9FB` + 5% 暗角），玻璃终于有东西可"透"
- 双边缘高光（上 0.75 / 下 0.32）+ 边带内侧压暗 10%

## v07 干净卡片（拆掉引擎）

**删**：`hlz-glass.js` 整个文件、`__uniappview.html` 的引用、114 个容器的透明化规则、参数面板、悬浮球、预测性返回代码 —— 包里不再有任何 WebGL 注入。

**修**：两个硬伤

- 底栏纯透明（canvas 没覆盖时 dock 只剩图标）：改成实底 `rgba(255,255,255,.92)` + blur + 投影，不再依赖画布
- 活动详情页标题变黑（我曾写 `html body .title{color:#242424!important}` 把压在头图上的白字刷黑）：新皮肤里**没有任何 color 覆盖**

**加**：干净设计系统（`#f4f6fa` 底、纯白卡片 34rpx 圆角、柔影、分隔线全去、渐变主按钮）。

## v08 嗅探 v1

**加**：service 层包 `uni.request`，记录 method/url/query/req/resp，存 `uni.setStorage`；view 层双击顶部开面板查看、一键复制。

**结果**：`count=0` —— view 层读不到 service 写的 storage。

## v09 嗅探 v2

**改**：双通道

- 主：`plus.webview.all()` → `evalJS('window.__SNIFF_PUSH(...)')` 直推到页面内存
- 备：`plus.io` 写 `_downloads/hlz_sniff.json`
- 面板顶部加诊断行 `push=N · storage=M · uni=yes/no · hooked=yes/no`

**结果**：`push=28` 抓到真实接口（首页/排行/资讯/详情/电费/图书），得到后续自绘所需的字段结构。

## v10 自绘界面 v1

**加**：`#hlz-shell` 接管全屏，`#app` 隐藏。首页 / 活动详情 / 排行榜 / 资讯 / 我的 全部自绘，底部 4 项玻璃 dock。

**数据**：`fetch` 直连后端（带 `Authorization`）。

**结果**：`code 999 操作过于频繁` —— 与原 App 请求叠加触发限流。

## v11 自绘 v2：＋面板四功能

**加**：

- 扫一扫：`plus.barcode.scan()` → 纯数字判学号 → `POST /mobile/app/qrcode/scan`
- 二维码：内置 `qrcode-generator`（56KB 离线）画本人 `userId` 码
- 图书系统：`GET /libSys/jump` 拿带 token 的地址打开
- 电费：`47.97.83.50/api/getElectricity?room=` + 月度数据柱状图

## v12 自绘 v3：状态栏留白

**修**：`env(safe-area-inset-top)` 在 uni WebView 里恒为 0，标题顶到状态栏。改用 `plus.navigator.getStatusbarHeight()` → CSS 变量 `--st`；详情页返回栏从 `absolute` 改文档流。

**事故**：打包时 `cp` 没真覆盖，装上去的还是旧样式 —— 这一版实际无效。

## v13 自绘 v4：44px + 实体占位

**修**：

- `--st` 默认 44px，JS 取到真实值后取 `max(真实, 44)`
- 顶部插一个 `.hz-spacer{height:var(--st)}` 实体占位块，CSS 变量失效也不塌
- 打包后加了校验：`grep --st:44` 确认进包

## v14 自绘 v5：数据从业务层推

**改**：

- 壳内请求改串行队列 + `code 999` 退避（GAP 500ms，重试 2 次）
- **关键**：service 层把业务层已拿到的响应 `evalJS` 推给壳（`__HLZ_DATA`），壳不再重复请求
- 启动只加载首页，其余 Tab 懒加载
- 二维码页按需拉 `user/getLogin`
- 电费页加「全校用电」「今日用电排行 Top5」（`getDailyUsage` / `getUsageRank`）

## v15 自绘 v6：去卡顿

**删**：重型嗅探 —— 之前每条请求都写 6KB 到 storage + 再写一次文件 + 向所有 webview 广播，原 App 几十个请求等于持续写盘，这就是"界面非常卡"的根因。改成只做「推鉴权 + 推白名单响应」。

**加**：`.hz-view` 的 `overscroll-behavior: contain`，避免下拉手势穿透到原页面的下拉刷新。

## v16 自绘 v7：返回键 + 排行四档

**修**：

- 侧滑/返回键直接退 App：service 层 `Vue.mixin({ onBackPress })` + `evalJS` **同步**问壳「有没有开着的层」，有层返回 `closed` 只关层，无层则「再按一次退出」
- 排行榜加 班级/专业/学院/学校 四档（`dimension=1..4`），实测学院档名次 15、学校档 11

**结果**：详情页侧滑 → 回到列表，App 不退。

## v17 新包名

**改**：`cn.edu.fit.fitpoints` → `cn.fxck.fit.fitpoints`，可与官方版共存。

**做法**：`apktool` 在 arm64 上跑不了（内置 aapt 是 x86_64），改用 `tools/axml_rename.py` 直接改二进制 `AndroidManifest.xml` 的字符串池（UTF-16，追加新串 + 改引用索引，原字节不动），共替换 5 处：`package`、`DYNAMIC_RECEIVER` 权限、`androidx-startup`、`dc.fileprovider`、`DCLOUD_STREAMAPP_CHANNEL`。

`cn.edu.fit.fitpoints.wxapi.WXEntryActivity` 作为类名保留（dex 里就是这个类）。

---

## debug/ 调试中间版

v12–v16 之间用于真机排查的中间构建，与相邻正式版的差异：

| 包 | 与正式版的差异 |
|---|---|
| `debug/dbg-v5` | 首页空状态显示诊断行（`code 999`、`plus=0 xhr=0 fetch=1 auth=A`） |
| `debug/dbg-v6` | 加请求串行队列 + 懒加载，验证 999 是否消失 |
| `debug/dbg-v7` | 首次接入 `__HLZ_DATA` 推送，验证首页能否用业务层数据渲染 |
| `debug/dbg-v8` | 修分段语义（最新活动/志愿公益）、底部 padding 122px |
| `debug/dbg-v9` | 二维码页懒加载 `user/getLogin` |
| `debug/dbg-v10` | 与 v14 相同（`v14-shell-v5-data` 就是它） |
