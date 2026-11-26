# 三个参考项目 → uni-app 的移植评估与 v2 落地

结论先说：**三个都不能直接移植（语言/运行环境完全不同），但参数和结构可以硬搬**。v2 把能搬的都搬进来了，搬不了的写清楚原因。

成品：`活力值-1.2.80-液态玻璃UI-v2.apk`（SHA256 `222e3cef…6c630c`），同一把钥匙签名，可直接覆盖上一版安装。

---

## 一、三个项目的技术栈判定

| 项目 | 技术栈 | 和我们的关系 | 能不能用 |
|---|---|---|---|
| `compose-miuix-ui/miuix` | Kotlin **Compose Multiplatform** 组件库（Android/JVM/iOS，AGSL `RuntimeShader` 做玻璃） | 我们是 uni-app（WebView + Vue 渲染），没有 Compose 运行时 | ❌ 代码不可用；✅ 调色板、材质参数、连续圆角（squircle）可搬 |
| `HaoZai000/SoftGlass` | Compose MP 的**柔光玻璃渲染引擎**，AGSL / SkSL shader，13 档逆向的 HyperOS 玻璃参数 | 同上，纯 GPGPU 渲染 | ❌ shader 不可用；✅ **全套 uniform 数值**可搬，是这次的主参考 |
| `KiminonawaResa/HyperLight` | **Xposed 模块**（Android 16+，API 101），注入系统 UI 改通知栏/控制中心 | 我们是普通 App，无 root、无系统 UI 权限 | ❌ 完全不可用；✅ 提供了「柔光玻璃 / 高光材质 / 液态玻璃」的功能分层与调参口径 |

一句话：前两个是 **Kotlin + GPU shader**，第三个是 **Xposed**，我们是 **WebView 里的 CSS**。能搬的是"数值与层次"，不是"代码"。

---

## 二、真正搬进 v2 的东西（逐条可对源）

### 1. 玻璃的五层栈（来自 SoftGlass README 的分层定义）

| SoftGlass 的层 | 我们用什么实现 | 对应 CSS |
|---|---|---|
| 几何：连续圆角 + 倒角带 | 近似：大圆角 + 1rpx 描边环 | `border-radius:48rpx` + `inset 0 0 0 1rpx rgba(255,255,255,.30)` |
| 折射：按 IOR 沿法线偏移采样 | **做不到**（见第三节） | — |
| 方向光：倒角面高光带 | 三层渐变叠出"上亮下暗" | `linear-gradient(168deg, #fff .52→.18→.04→0)` + 顶部径向柔光 |
| 背景处理：饱和/亮度/压暗/内阴影/底边提亮 | `backdrop-filter` + inset 阴影 | `blur(30px) saturate(2.2) brightness(1.15)` + `inset 0 -1rpx rgba(255,255,255,.5)` |
| 模糊：7 级金字塔 | 单级高斯近似 | `blur(30px)`（= SoftGlass `smallBlur 80px @3x ≈ 26.7dp`） |

### 2. 具体数值（从 `GlassToken.kt` / `SoftGlassStyle.kt` / `GlassStyles.kt` 抄的）

主参考档 `COMMON_LARGE_REGULAR`（HyperOS 大面板档）：

| 参数 | 源值 | v2 里的落点 |
|---|---|---|
| `saturation` | 2.2 | `saturate(2.2)` |
| `brightness` | 0.08 | `brightness(1.15)`（叠 miuix 的 +0.14 附加亮度） |
| `darker` / `darkerRange` | 0.20 / 0.6–1.0 | `inset 0 -26rpx 44rpx rgba(18,42,92,.05)`（边缘压暗） |
| `innerColorWhite` | 0.15 | `inset 0 1rpx 0 rgba(255,255,255,.88)` |
| `innerBottom` | 0.05 | `inset 0 -1rpx 0 rgba(255,255,255,.50)` |
| `glassColorMix` | 0.10 | `background-color:rgba(255,255,255,.14)` |
| `lightDirection` | (-0.4, 0.6, -0.8) | 高光从**左上**来：渐变角度 168°、径向光斑在 `10% 0%` |
| `lightIntensity` / `lightOppositeIntensity` | 1.6 / 0.8 | 顶部高光 .52、底部 .50（≈2:1 的亮度比） |
| `smallBlur` / `bigBlur` | 80px / 500px | `blur(30px)` / 全屏层 `blur()` 更大时可调 |
| `lightAngleRange` | 1.4 | 高光带宽度：渐变第 2 个 stop 落在 20% |

调色板全部换成 MIUIX 的（`ColorPalette` / `Theme`）：

| 用途 | 原色 | v2 |
|---|---|---|
| 主色 | `#3c96f3` / `#1155d4` / `#a2e3cb` | **`#3482FF`**（MIUIX primary） |
| 浅色选中底 | — | `#EAF2FF`（tint）/ `#C2D9FF`（tint-2） |
| 正文 / 次文 / 弱文 | `#333` / `#666` / `#999` | `#242424` / `#666666` / `#959595` |
| 卡片兜底底色 | `#fff` | `rgba(255,255,255,.14)` + `#F2F2F2` 语义 |

### 3. 圆角体系（来自 miuix `SquircleDefaults`）

miuix 的连续圆角是 `Extension = 1.1`（1.0 = 普通圆弧，1.1 = 连续圆角），即圆角片尺寸 = 半径 × 1.1。CSS 的 `border-radius` 只有圆弧，所以用 **等效放大** 近似：卡片 48rpx（≈23dp）、弹层 56rpx（≈27dp）、胶囊 44rpx —— 按 1.1 的视觉膨胀量反推，看起来更接近 squircle 而不是"圆角太大"。

### 4. 颗粒（防渐变分层）

`backdrop-filter` + 大范围渐变在 8bit 面板上一定会出现色带。v2 塞了一张 48×48 的噪声 PNG（base64 3.5KB）做 `background-blend-mode:overlay`、alpha ≤ 26/255 —— 这是玻璃渲染里最便宜的"胶片颗粒"，SoftGlass 与 miuix 都用 dither/noise 处理同一问题。

### 5. 底部导航与「+」面板

- TabBar：`tint 16% + blur 30px + saturate 2.2 + brightness 1.15`，顶亮线 `.9`、底亮线 `.5`、1rpx 玻璃描边、外侧 `0 18rpx 44rpx rgba(16,38,86,.16)` —— 对应 miuix `GlassNavigationBar` 的"胶囊 + 顶亮 + 底影"。
- 「+」面板：`blur 34px`、tint 62%、圆角 56rpx、4 列 1 行（这是上一版就删剩的 4 个入口）。

---

## 三、明确搬不了的部分（附原因与替代）

| SoftGlass / HyperLight 能力 | 为什么 CSS 做不到 | 现在的替代 |
|---|---|---|
| **折射位移**（`refractIOR=3`、`thickness=80px`，边缘采样被压缩） | 需要读"背后像素"并按法线做**几何偏移**；CSS 的 `backdrop-filter` 只能做颜色/模糊类运算，没有位移算子 | 用 inset 环 + 高光带模拟"边缘变亮变窄"，视觉上"有厚度"，但没有真实位移 |
| **色散**（`chromaticAberration`，边缘 7 次错位采样） | 同上，需逐像素重采样 | 无（最高成本方案是 WebGL 覆盖层，见下） |
| **SDF 倒角法线 + smooth5 剖面** | shader 里逐像素算法线；CSS 没有法线概念 | 用 2–3 层线性/径向渐变逼近"上亮下暗、角部更亮" |
| **7 级模糊金字塔**（1024 基准、2×2 降采样、三趟盒式） | 浏览器只有单次高斯 | 单级 `blur(30px)`；性能反而更好 |
| **G2 连续圆角** | CSS 只有椭圆弧 | 半径 ×1.1 等效放大 |
| **HyperLight 的系统级注入**（通知栏/控制中心/锁屏） | 那是 Xposed 改 SystemUI，不是应用内 | 不适用：我们只能改自己 App 的 UI |

**如果一定要"真·液态玻璃"**：唯一可行路线是在 WebView 上叠一层 `<canvas>`/WebGL，用 `ctx.filter` 或自定义 shader 对截屏背景做位移折射。代价：需要每帧截取背景（uni-app 里拿不到页面像素，只能拿壁纸/本地图）、会吃掉触摸事件、中低端机直接掉帧。按你的机型（8 系/天玑 8 系以上）能跑，但要额外几百行胶水代码，且只能作用于少数重点页面（如首页头图 + 底栏）。要做的话我可以单独开一版。

---

## 四、v2 相对上一版（v1）改了什么

| 项 | v1 | v2 |
|---|---|---|
| 主色 | `#2f6bff`（自选） | `#3482FF`（MIUIX 原值） |
| 玻璃滤镜 | `blur(26px) saturate(1.8)` | `blur(30px) saturate(2.2) brightness(1.15)`（源值） |
| 卡片 | 单层半透明白 | 5 层栈：方向光渐变 + 顶角柔光 + 颗粒 + 四边内亮线 + 边缘压暗 |
| 圆角 | 32rpx | 48/56/44rpx（按 squircle 1.1 等效） |
| 底栏 | 白玻璃胶囊 | tint 16% 胶囊，顶/底亮线分离，blur 30 + saturate 2.2 |
| 按钮 | 蓝色渐变 | 渐变 + 顶亮线 + 蓝色柔光投影（MIUIX 主按钮观感） |
| 颗粒 | 无 | 48×48 噪声 PNG，overlay 混合 |
| 选中态 | 淡蓝 | MIUIX `#EAF2FF` 胶囊 + `#3482FF` 文字 |

---

## 五、校验

```
重打包  1133 条目原序重写，zipfile.testzip() OK
对齐    zipalign -p -f 4（.so 页对齐 / resources.arsc 4 字节对齐）
签名    apksigner v1+v2+v3 → Verifies
语法    app-service.js / app-view.js 均通过 V8 new Function() 全量解析
选择器  36 条主题选择器逐条比对应用自带 CSS，缺失 0 条
体积    app-view.js +12.0KB（其中主题 CSS 11.3KB，含 3.5KB 颗粒图）
```

## 六、安装 / 回滚

- 覆盖安装本包即可（与 v1、去反作弊版同签名，不清数据）。
- 回 v1：覆盖安装 `活力值-1.2.80-液态玻璃UI版.apk`。
- 回原版：卸载后装官方 1.2.80，或 `活力值-1.2.80-去反作弊.apk`。

## 七、想微调

全部在 `/root/workspace/hlz/ui/build/theme.py`：

| 想改 | 改哪 |
|---|---|
| 模糊/饱和/亮度 | `--hlz-blur` `--hlz-sat` `--hlz-bri` |
| 主色 | `--hlz-blue` 系列 |
| 圆角 | `R_CARD` / `R_SHEET` / `R_PILL` |
| 高光强度 | 渐变里的 `.52` / `.18` / `.34` |
| 颗粒 | `_noise_png(size, seed)` 的 alpha 档位 |

改完跑：`python3 patch_ui.py && python3 repack2.py && zipalign -p -f 4 … && apksigner sign …`。
