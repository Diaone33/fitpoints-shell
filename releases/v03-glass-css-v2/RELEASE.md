## 活力值 1.2.80 · 液态玻璃 UI v2

基于官方 1.2.80 的本地改造包。**未改动任何后端接口**，只改客户端的三件事：去反作弊、裁功能、重做视觉。

### 一、与原版的文件级差异

| 文件 | 原版 | 本版 | 变化 |
|---|---|---|---|
| `assets/apps/__UNI__FA39757/www/app-service.js` | 1,916,050 B | 1,914,725 B | **−1,325 B**（去反作弊 + 裁入口 + 关更新弹窗） |
| `assets/apps/__UNI__FA39757/www/app-view.js` | 1,183,830 B | 1,196,276 B | **+12,446 B**（注入玻璃主题 CSS + 重写底栏样式） |
| `AndroidManifest.xml` | 22,156 B | 22,156 B | 未改（权限、组件、包名全部原样） |
| `resources.arsc` / `classes*.dex` / `view.css` | — | — | 未改 |
| zip 条目数 | 1133 | 1133 | 无增删文件 |

### 二、去反作弊（app-service.js）

`utils/deviceRisk.js`（webpack 模块 `8190`）里唯一的判定汇聚点 `checkDeviceRisk` 被替换成直接返回 SAFE：

```diff
- var a=h();if(a&&a.shouldBlock)return a;try{var i=(0,c.checkDeviceRiskSync)(e||{});...}
+ return d("app")}
```

效果：

- 原生 UTS 插件 `device-risk-check` 不再被调用 → 模拟器判定（Build 指纹 / qemu 文件痕迹 / abi-x86）、虚拟定位判定（`mock_location` 开关 + `isFromMockProvider`）全部失效
- 签到提交、扫码签到、获取定位三条链路不再弹「无法继续签到」，也不抛 `isDeviceRiskBlocked`
- 后台「设备 MAC 地址」那 10 位串照旧生成（它本来就和设备无关，是当天随机码），行为与官方一致

### 三、功能裁剪（app-service.js）

「+」面板 8 格 → 4 格：

| 移除 | 保留 |
|---|---|
| 打卡 / 我的券包 / FIT12345 / 心理驿站 | 扫一扫 / 二维码 / 图书系统 / 电费查询 |

`onTopTabBar` 的 `switch` 同步重映射为 `0→扫码 1→二维码 2→图书 3→电费`，不会点错位。

更新弹窗 5 处全关：`/api/v1/app/version` 直接返回空、首页 `onLoad` 去掉检测、`checkUpdateNotes` 置空、登录后两处 `updateNotes?mode=ack` 改跳首页。

### 四、视觉重做（app-view.js 注入）

参考两个开源实现（`SoftGlass` 逆向出的 HyperOS 玻璃 uniform、`MIUIX` 的调色板与材质默认值）重做了一套玻璃主题：

- **页面底**：四角弥散光斑渐变（`#dbe8ff` / `#e4f8ef` / `#efe7ff`），`background-attachment: fixed`
- **卡片**（28 类容器）：`rgba(255,255,255,.56)` + `backdrop-filter: blur(26px) saturate(2.2) brightness(1.15)` + 1rpx 白描边 + 双层柔影，圆角 32rpx
- **底部导航**：实心白条改成悬浮玻璃胶囊（`blur(30px) saturate(2.2)`，圆角 46rpx，含安全区）
- **「+」面板**：玻璃浮层 `blur(32px)`，箭头改白色玻璃尖角
- **按钮 / 选中态**：渐变蓝 `#6f97ff → #2f6bff`，薄荷绿 `#a2e3cb` 全面退场，选中态统一 `#EAF2FF` 胶囊
- **输入框**：内嵌玻璃（半透明白 + 18px 模糊）
- **头图**：蓝绿渐变 → 三色玻璃渐变 `#e3edff → #eef8f1 → #f5ecff`
- **颗粒**：48×48 噪声 PNG（base64 3.5KB）做 overlay，压住 8bit 屏上的渐变色带

37 条主题选择器全部对照应用自带 CSS 校验过，没有一条空转；页面上的 `[data-v-xxx]` 作用域样式用 `html body …!important` 压过。

### 五、安装

- 包名 `cn.edu.fit.fitpoints`，versionName 1.2.80（versionCode 1280），与原版一致
- **签名不同**（原证书私钥不可得，用同 DN 的新证书重签：`C=CN, O=rsnet, OU=IT, CN=rsnet`）→ 覆盖安装前需先卸载官方版，会清掉登录态、当天校验码、人脸数据
- v1 / v2 / v3 签名都做了，`apksigner verify -v` 全绿；`resources.arsc` 保持未压缩 + 4 字节对齐，`.so` 页对齐

### 六、这版已知问题

- 只有 CSS 玻璃，没有真正的折射/色散（那是后面 v04 的 WebGL 版本，代价是更吃性能）
- 部分二级页面（课表、我的活动）仍是原框架样式，只有四个主 Tab 换肤
