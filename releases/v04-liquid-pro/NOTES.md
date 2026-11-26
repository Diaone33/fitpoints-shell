# 活力值 1.2.80 · 液态玻璃 Pro（真 shader 折射 + 可调面板 + 预测性返回）

成品：`活力值-1.2.80-液态玻璃-pro.apk`（SHA256 `dd133843…d3af50`），同签名，可直接覆盖 v2 / 去反作弊版安装。

这次不是 CSS 配色，是在 WebView 里跑了一套**真正的玻璃渲染管线**：全屏 WebGL2 canvas 画壁纸 → 降采样 + 两趟高斯 → 每块面板做 SDF 圆角、边缘折射位移、色散、smooth5 倒角方向光、颗粒，再与页面内容叠加。

---

## 一、渲染架构

```
┌ #hlz-gl  (WebGL2, fixed, z-index:-1, pointer-events:none) ─┐
│ pass1  壁纸：四团弥散光斑 + 线性底 + 抖动噪点              │
│ pass2  1/4 分辨率降采样 → 两次 H/V 高斯（9 tap）           │
│ pass3  玻璃：最多 26 块面板，逐像素 SDF + 折射 + 方向光     │
└────────────────────────────────────────────────────────────┘
┌ 页面 DOM (#app, z-index:1) ────────────────────────────────┐
│ 所有浅底容器背景置透明 → 玻璃底由 canvas 提供               │
│ 文字/图标/图片/列表内容仍由 DOM 渲染（触摸、滚动、输入正常） │
└────────────────────────────────────────────────────────────┘
```

**为什么这样做**：WebView 读不到页面自己的像素，但**壁纸是我们自己画的**，所以可以把它当采样源 —— 这正是 SoftGlass 的 backdrop 模型。玻璃面板的矩形、圆角每帧从 `getBoundingClientRect()` + `getComputedStyle()` 读出来（含滚动容器裁剪），传给 shader。

### 玻璃数学（沿用 SoftGlass 逆向出的结构）

| 环节 | 实现 |
|---|---|
| 形状 | 圆角矩形 SDF `min(max(q.x,q.y),0)+length(max(q,0))-r`，抗锯齿 1px |
| 倒角剖面 | `smooth5(t) = t³(t(6t−15)+10)`，t = 距边缘距离 / 倒角带宽 |
| 折射位移 | `offset = ∇d · h² · refract · 16px`，越靠边位移越大（边缘压缩感来自这里） |
| 色散 | R/G/B 三次采样，偏移系数 `1±chroma·6%` |
| 方向光 | 法线 `n = normalize(vec3(∇d·(1−h), h))`；主光 `(-0.42, 0.62, 0.75)` ×1.0，反光 ×0.5 |
| 调色 | 饱和 `sat`、亮度 `bri`、白着色 `tint`、边缘压暗 16% |
| 颗粒 | 屏幕坐标 hash，强度 `grain` |
| 合成 | 预乘 alpha，`blendFunc(ONE, ONE_MINUS_SRC_ALPHA)` |

倒角带宽默认 `18px + min(w,h)·6%`（对应 SoftGlass `edgeWidth 50px @3x ≈ 17dp`）。

---

## 二、可调节面板（右侧 ◍ 悬浮球打开）

底部玻璃 sheet，所有参数**实时**生效并写入 `localStorage`（`hlz_glass_cfg_v1`），重开 App 保留：

| 分组 | 项 | 范围 |
|---|---|---|
| 材质 | 液态玻璃 / 柔光玻璃 / 关闭 | 三档分段控件 |
| 液态 | 折射强度 | 0 – 2.0 |
| | 色散 | 0 – 2.0 |
| | 方向光 | 0 – 2.5 |
| 底材 | 模糊 | 0 – 3.0 |
| | 饱和 | 0.5 – 3.0 |
| | 亮度 | 0.7 – 1.6 |
| | 着色 | 0 – 0.6 |
| | 圆角 | 0.2 – 2.0 |
| | 颗粒 | 0 – 2.0 |
| 手势 | 预测性返回手势 | 开 / 关 |
| 操作 | 恢复默认 | 重载生效 |

- **液态玻璃**：折射 + 色散 + 方向光全开。
- **柔光玻璃**：折射/色散归零，只留模糊 + 光照（省电档，对应 SoftGlass `FROSTED`）。
- **关闭**：走 CSS 玻璃（v2 主题仍在），canvas 只留壁纸。

面板本身是原生 DOM（不是 uni 页面），所以任何页面都能拉起，不受路由栈影响。

---

## 三、预测性返回

Android 14 的 predictive back 在应用内是这样实现的（面板可开关）：

1. **起手判定**：左边缘 26px 内单指按下，且存在上一页（`getCurrentPages().length > 1`）才进入手势；水平位移 > 8px 且大于竖向位移才确认，避免误伤横向 Tab。
2. **跟手**：进度 `p = dx / (屏宽 × 0.62)`，
   - 页面 `translateX(p × 屏宽 × 0.55) · scale(1 − 0.06p)`
   - 圆角 `0 → 18px`，遮罩 `opacity 0 → 0.26`
   - canvas 同步位移（背景跟着页面走，不会"壁纸不动"）
3. **松手**：`p > 0.3` 或速度 > 0.0006/ms 判定为返回 → 220ms 退场（右移 + 缩到 0.94 + 淡出）→ `uni.navigateBack()`；否则 260ms 弹性回位。
4. 竖向滑动 26px 内优先判定，横滑列表不会误触发。

**和系统原生的差别**：原生能露出「下一层页面的实时预览」，因为 SystemUI 同时持有两个 Activity 的快照。我们是单页 WebView 栈，拿不到下层画面，所以用**渐进位移 + 缩放 + 圆角 + 变暗**表达"正在退出"的语义 —— 这是 WebView 架构下能做到的最近似效果。manifest 里 `popGesture` 本来就是 `close`，不会和原生侧滑打架。

---

## 四、"全页面"覆盖清单

不是只改底栏。当前生效范围：

| 类别 | 处理 |
|---|---|
| 页面背景 | 全部透明，交给 canvas 壁纸（含 `uni-page / uni-page-body / uni-page-wrapper / body`） |
| 卡片 / 容器 | **114 个类**（活动卡、排行卡、人员列表、二课分图表、查询卡、结果卡、表单、历史、弹窗面板、地址卡、课程卡、活力值卡…）→ 透明 + shader 玻璃 + 统一投影 |
| 列表分隔线 | 全部去掉（`uni-view::after` 边框透明、`list-cell::after` 隐藏），改用留白分层 |
| 按钮 | 主按钮渐变 + 顶部亮线 + 蓝色柔光投影（`bg-blue / bg-green / un-enter / scanButton / single-btn / saveBtn`） |
| 输入 | `uni-input / input-item / input / textarea / easyinput / textarea-textarea` → 半透明白 + 14px 圆角 |
| 选择控件 | switch / checkbox / radio / slider / picker / calendar / select 下拉 / tag / badge 全部换 MIUIX 蓝 |
| 弹层 | popup / modal / cu-dialog → 玻璃 + 22px 圆角 + 大投影 |
| 图片 / 头像 | 头像圆形裁切，`.img-box` 圆角裁切 |
| 导航 / 底栏 | 导航栏透明，底栏胶囊玻璃（58px 高、29px 圆角、10.5px 字号） |
| 字号 / 字重 | 标题 600、次级信息转 `#969ba4`，全局 `#242424` |
| 空状态 / 加载 | 降不透明度、加载器提高饱和 |

玻璃面板每帧刷新，滚动时跟随；被 `overflow` 容器（scroll-view）裁掉的部分不会越界绘制。

---

## 五、性能与降级

| 项 | 值 |
|---|---|
| 渲染分辨率 | `min(devicePixelRatio, 1.5)`，即 1080P 屏按 1.5× 渲染后拉伸 |
| 模糊 | 1/4 分辨率 + 2×(H+V) 9-tap，单帧 4 个 draw call |
| 面板上限 | 26 块/页，超出丢弃（视口内的才会进列表） |
| 重绘触发 | scroll（capture）/ resize / DOM 变化 / 触摸 / 700ms 兜底；静止时不重绘 |
| 降级链 | WebGL2 不可用 或 shader 编译失败 → 自动退回 v2 的 CSS 玻璃，页面仍完整可用（`html.hlz-on` 不会加上） |

调试：`__HLZ.cfg` 看参数，`__HLZ.set('refract', 1.6)` 直接改，`__HLZ.refresh()` 重扫元素。

---

## 六、自查清单

1. 打开任意页：卡片是**真的折射**——拖动页面向边缘看，卡片内壁的背景会被"压弯"、边缘偏色（色散），不是单纯模糊。
2. 右侧 ◍ 打开面板，把「折射强度」拉到 2.0：边缘位移明显；拉到 0 变纯磨砂。
3. 「雾面/关闭」档：玻璃消失，退回 CSS 玻璃，页面不空。
4. 关掉「预测性返回手势」，左边缘拖动不再跟手；打开后，拖动页面跟手、松手回弹或退出。
5. 排行榜（横向 Tab）左右滑动不应触发返回。
6. 长列表滚动时，玻璃跟着卡片走，不出现"错位方块"。

## 七、回滚

- 覆盖安装 `活力值-1.2.80-液态玻璃UI-v2.apk` → 回到纯 CSS 玻璃（无 canvas）。
- 覆盖安装 `活力值-1.2.80-去反作弊.apk` → 回到原始界面 + 去反作弊。
- 面板选「关闭」也可即时关掉 shader 玻璃，不必卸装。

## 八、源码位置（可继续改）

| 文件 | 内容 |
|---|---|
| `/root/workspace/hlz/ui/build/hlz-glass.js` | 引擎 + 面板 + 手势（40KB，单一文件，注入到 `__uniappview.html`） |
| `/root/workspace/hlz/ui/build/theme.py` | CSS 兜底主题（v2 那套，含参考参数注释） |
| `/root/workspace/hlz/ui/build/patch_ui.py` | 功能裁剪 + 更新弹窗 + CSS 注入 |
| `/root/workspace/hlz/ui/build/repack3.py` | 重打包（含新文件挂载） |

GLSL 在 `hlz-glass.js` 顶部 `FS_WALL / FS_BLUR / FS_GLASS` 三个模板串里，改完重跑 `repack3.py → zipalign → apksigner` 即可。
