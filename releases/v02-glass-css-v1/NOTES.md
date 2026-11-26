# 活力值 1.2.80 · 液态玻璃 UI 版（去反作弊 + 界面重构）

## 交付物

| 文件 | 说明 |
|---|---|
| `活力值-1.2.80-液态玻璃UI版.apk` | 本次成品：去反作弊 + HyperOS 液态玻璃主题 + 功能裁剪 + 去更新弹窗，v1/v2/v3 签名 |
| `活力值-1.2.80-app-service-去反作弊.js` | 上一版（仅去反作弊）的业务 bundle，root 方案备用 |

SHA256：`58f38f444356b1bee8b6bd1f52f8a0bb5a37bb600989a9e2d051db4ce9af9f76`（33.2 MB）

签名与上一版是**同一把钥匙**（`C=CN, O=rsnet, OU=IT, CN=rsnet`，RSA-2048）。已经装过 `活力值-1.2.80-去反作弊.apk` 的话，这一版可以直接覆盖安装，不用再卸载、不会再清数据；从官方版升级仍需先卸载官方包（签名不同）。

---

## 一、UI 重构：HyperOS 液态玻璃

改的是应用内所有页面共用的样式层（`App.vue` 全局 CSS + TabBar 组件 CSS），所以四个 Tab、二级页、弹窗一起换肤，不是只改一张皮。

**设计令牌**

| 令牌 | 值 |
|---|---|
| 强调蓝 | `#2f6bff` → 渐变 `#6f97ff→#2f6bff`（按钮/选中态） |
| 薄荷（旧主色 `#a2e3cb`） | 退位，仅保留在极少数状态点 |
| 玻璃底 | `rgba(255,255,255,.56)` + `backdrop-filter: blur(26px) saturate(180%)` |
| 描边 | `1rpx solid rgba(255,255,255,.80)`，加内高光 `inset 0 1rpx 0 rgba(255,255,255,.92)` |
| 圆角 | 卡片 32rpx / TabBar 46rpx / 弹层 36rpx |
| 投影 | `0 16rpx 40rpx rgba(24,50,110,.10)` 双层柔影 |
| 页面底色 | 弥散光斑渐变：`#dbe8ff`（左上）→ `#e4f8ef`（右上）→ `#efe7ff`（底部）+ 冷白线性底，`background-attachment:fixed` |

**具体落地**

1. **背景**：`body` 由纯 `#f5f6f7` 换成固定渐变光斑层，滚动时背景不动，卡片浮在光斑上，玻璃才有东西可透。
2. **卡片玻璃化**（28 类容器）：活动卡 `.activity-li`、排行卡 `.rank-li`、人员/历史列表、二课分图表卡 `.mine-echart`、`.scoreCard`、查询/结果卡、表单卡 `.form-wrapper`、`.edit-box`、`.popupWindow`、`.bind-dialog` 等统一为半透明+模糊+白描边+大圆角。
3. **底部导航**：`.tab-list` 由实心白条改成悬浮玻璃胶囊（宽 90%、圆角 46rpx、blur 30px、底部安全区自适应），选中项文字转 `#2f6bff`。
4. **「+」面板**：`.tab-list.tab-list2` 改成玻璃浮层（blur 32px、圆角 46rpx），底部箭头改成白色玻璃尖角。
5. **头图 hero**：`.topBoxAPP` / `.topBoxMP` 的蓝绿渐变换成 `#dfeaff → #eaf7ef → #f4ebff` 三色玻璃渐变 + 44rpx 圆角 + 白色描边；「我的」页头改成蓝紫渐变 `#5b8bff→#3a6dff→#7b63ff` 并加大下圆角。
6. **按钮/状态**：`bg-blue`/`bg-green`/`.un-enter`/`.scanButton` 全部改为渐变+柔光投影+内高光的玻璃按钮；`.tab-item.active`、`.statusTabItem.active`、`.status-li.on` 的薄荷绿统一换成淡蓝玻璃；`.cu-tag` 改蓝底胶囊。
7. **输入区**：搜索框、`.uni-input` 改内嵌玻璃（半透明白 + 18px 模糊 + 低对比描边），与背景融合。

所有主题规则都用 `html body ...` 提高权重 + `!important`，压过页面自身的 `[data-v-xxx]` 作用域样式；37 个选择器全部对照应用自带 CSS 校验过，没有一条是空转的死规则。

> 想让某块更透/更实、换主色：改 `/root/workspace/hlz/ui/build/theme.py` 里的 `rules()` 和 `TABBAR_CSS` 后重跑 `patch_ui.py → repack2.py → zipalign → apksigner`。

---

## 二、功能裁剪：「+」面板从 8 格变 4 格

原面板：打卡 / 扫一扫 / 二维码 / 我的券包 / FIT12345 / 图书系统 / 心理驿站 / 电费查询。

| 处理 | 入口 |
|---|---|
| **移除** | 打卡（`pages/common/clockInList`）、我的券包（`pages/coupon/myRollBag`）、FIT12345（`pages/mine/Fit12345`）、心理驿站（`pages/mine/PsychologicalHeaven`） |
| **保留** | 扫一扫、二维码、图书系统、电费查询 |

改了两处：`cc-myTabbar` 的 `TabBarListTop` 数据数组重写为 4 项（`index 0..3`），`onTopTabBar` 的 `switch` 同步重映射为 `0→扫码 1→二维码 2→图书 3→电费`，避免删数组后点击错位。面板是 CSS Grid 4 列，4 项自然排成一行，高度从固定 240rpx 改成自适应。

页面文件本身没有删（`pages.json` 路由还在），只是不再有入口，属于「不可达」而不是「被删」，后续想恢复只需改回数组。

## 三、去除更新弹窗（5 个触发点全关）

| 位置 | 处理 |
|---|---|
| `getAppVersion` API（`/api/v1/app/version`） | 直接 `Promise.resolve({code:200,data:null})`，不发请求 → 升级弹窗、强制更新页永远不会被拉起 |
| 首页 `onLoad` | 去掉 `appVersionConfig()` + `checkUpdateNotes()` 调用 |
| 首页 `checkUpdateNotes` | 内部 `navigateTo updateNotes?mode=ack` 换成空操作 |
| 登录后 `AfterAuth` | `updateNotes?mode=ack` 改成直接 reLaunch `/pages/home/index` |
| 自动登录分支 | 同上 |

校验结果：整包内 `updateNotes?mode=ack` 出现次数 = 0；`/app/version` 无调用点。

## 四、本次改动清单（字节级）

- `app-service.js`：−1004 B（面板数组 −444B、switch 重写 −350B、版本接口桩 −34B、onLoad 调用删除 −56B、四处 updateNotes 跳转改写）
- `app-view.js`：+6125 B（TabBar 组件 CSS 重写 1348→1968，全局 CSS 追加 5470 B 主题，两处 hero 渐变）
- dex / lib / `AndroidManifest.xml` / `resources.arsc`：未触碰（本轮只重写 www 下两个 JS）
- 打包：`zipalign -p -f 4` → `.so` 页对齐、`resources.arsc` 4 字节对齐；`apksigner` v1+v2+v3；1133 个 zip 条目原序重写，`zipfile.testzip()` 通过；两份 bundle 均通过 V8 全量解析

## 五、装完自测

1. 首页/排行榜/资讯/我的 四个 Tab 背景是光斑渐变，卡片半透明带模糊，底部是悬浮玻璃胶囊。
2. 点底部中间的「+」：只剩 4 个图标一行，点击分别进扫码、二维码、图书系统、电费查询。
3. 顶部搜索、活动卡、排行卡、二课分图表卡均为玻璃质感；选中态是蓝色而非薄荷绿。
4. 冷启动、登录后：不再弹「更新说明」全屏页，设置里点「检查更新」也只会提示已是最新，不会进下载页。
5. 签到/模拟定位拦截行为与上一版一致（已去除）。
6. 若个别机型 WebView 版本过旧（Chrome < 76）不支持 `backdrop-filter`，卡片会退化成半透明白底——版式不塌，只是少了模糊。

## 六、回滚

- 覆盖安装 `活力值-1.2.80-去反作弊.apk`（同签名，可直接降级安装）即回到「仅去反作弊」版本，数据不丢。
- 完全复原：卸载后装回官方 1.2.80。
- root 方案：`/root/workspace/hlz/x/assets/apps/__UNI__FA39757/www/` 下有原始 `app-service.js` / `app-view.js` 备份（原版 bundle SHA256 前缀 `cffd85d8d9c75ac7`）。
