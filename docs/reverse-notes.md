# 「活力值」1.2.80 反作弊机制逆向报告

## 0. 样本信息

| 项 | 值 |
|---|---|
| 包名 | `cn.edu.fit.fitpoints` |
| 版本 | 1.2.80 (versionCode 1280) |
| 框架 | uni-app / HBuilderX 5.07，`__UNI__FA39757`，appName「理工学院-活力值」 |
| 主域 | `https://xcx.gmubrc.com` |
| SHA256 | 075aad54…（用户提供的 APK） |
| 加固/加壳 | 无。业务 JS 明文，dex 可直接反编译 |

结构：
- `assets/apps/__UNI__FA39757/www/app-service.js` — 1.9MB 明文 webpack bundle（业务逻辑全在这）
- `classes.dex / classes2.dex / classes3.dex` — 含一个原生 UTS 插件 `device-risk-check`
- `static/face-api/` — 本地人脸识别模型（tiny_face_detector + face_landmark_68 + face_recognition）

---

## 1. 反作弊架构：两层 + 一处阻断

```
页面(pages/mine/active/location.vue)
   │  checkBeforeSubmit(scene) / getSafeLocation(scene)
   ▼
JS utils/deviceRisk.js   ←── 第一层：品牌/关键词启发式
   │  uni.requireNativePlugin 代理 → checkDeviceRiskSyncByJs(options)
   ▼
原生 UTS 插件 uts.sdk.modules.deviceRiskCheck.IndexKt   ←── 第二层：真实判定
   │  返回 DeviceRiskResult{pass,shouldBlock,riskCode,riskLevel,reasons,location,raw}
   ▼
ensureDeviceRiskPass(): shouldBlock=true
   → uni.showModal("无法继续签到", blockMessage)
   → throw Error(isDeviceRiskBlocked=true)   // 调用方 await 时直接中断签到流程
```

覆盖场景（只有这三处会触发检测）：
- `signin-submit`（定位签到提交，taskSigninList）
- `signin-scan`（扫码签到时）
- `signin-location`（获取定位时，带经纬度二次检测）

原生模块注册信息（`e4a0` 模块）：
`moduleName="device-risk-check"`, class=`uts.sdk.modules.deviceRiskCheck.IndexKt`, 方法 `checkDeviceRiskSyncByJs(options)`，options 字段：`scene / longitude / latitude / accuracy / timestamp / provider`。

---

## 2. 检测项明细

### 2.1 模拟器/改机 —— Build 属性（`collectEmulatorReasons`）

全部先 `toLowerCase()` 后 `indexOf` 匹配：

| 理由码 | 判据 | 强度 |
|---|---|---|
| `fingerprint-generic` | FINGERPRINT 含 `generic` 或 `unknown` | 弱 |
| `fingerprint-sdk-gphone` | FINGERPRINT 含 `sdk_gphone` / `emulator` / `vbox` | **强** |
| `model-emulator` | MODEL 含 `google_sdk` / `emulator` / `android sdk built for` / `sdk_gphone` / `emulator64` / `android sdk` | 弱 |
| `manufacturer-genymotion` | MANUFACTURER 含 `genymotion` | **强** |
| `manufacturer-simulator-vendor` | MANUFACTURER 含 `netease`(MuMu) 或 `tencent` | 弱 |
| `brand-device-generic` | BRAND 含 `generic` 或 DEVICE 含 `generic` | 弱 |
| `product-sdk` | PRODUCT 含 `sdk` / `emulator` / `simulator` / `vbox86p` | 弱 |
| `hardware-emulator` | HARDWARE 含 `goldfish` / `ranchu` / `vbox` | **强** |
| `board-emulator` | BOARD 含 `nox` / `ttvm` | **强** |
| `bootloader-emulator` | BOOTLOADER 含 `nox` | **强** |
| `host-emulator` | HOST 含 `android-build` 或（`build` 且 FINGERPRINT 含 `sdk`） | 弱 |

### 2.2 模拟器文件痕迹（`collectEmulatorArtifactReasons`）

逐个 `new File(path).exists()`，命中记 `artifact:<路径>`（弱理由）：

```
/sys/qemu_trace
/system/lib/libc_malloc_debug_qemu.so
/system/bin/nemuVM-prop        (网易 MuMu)
/system/bin/microvirt-prop     (逍遥模拟器)
/system/bin/ttVM-prop          (天天模拟器)
/system/bin/nox-prop           (夜神)
/system/bin/qemu-props
/system/etc/init.goldfish.rc
```

### 2.3 CPU 架构（`collectAbiReasons`）

- `abi-x86`（**强**）：CPU_ABI|CPU_ABI2 含 `x86` 或 `amd64`
- `os-arch-x86`（**强**）：`System.getProperty("os.arch")` 含 `x86` / `amd64` / `intel`

### 2.4 判定阈值（`shouldBlockEmulator` + `isStrongEmulatorReason`）

```
reasons 为空               → 放行
任一条强理由                → 阻断
弱理由数量 >= 2             → 阻断
否则                       → 放行
```

强理由集合：`hardware-emulator`、`manufacturer-genymotion`、`board-emulator`、`bootloader-emulator`、`fingerprint-sdk-gphone`、`abi-x86`、`os-arch-x86`。
> 注意 `artifact:*`、`product-sdk`、`model-emulator`、`fingerprint-generic` 等全部算弱理由，单条不拦。

### 2.5 虚拟定位检测（`collectMockLocationReasons`）

两步，均在原生层：

1. **系统模拟位置开关**
   `Settings.Secure.getInt(cr, "mock_location", 0) == 1` → 理由 `mock-setting-enabled`
   读取异常 → message = `mock-setting-read-failed`
2. **历史定位是否来自 mock provider**
   依次 `LocationManager.getLastKnownLocation("gps" / "network" / "passive")`，
   任一 `Location.isFromMockProvider() == true` → `mocked=true`，理由 `location-from-mock-provider`
   读取异常 → message = `last-known-location-read-failed`

置信度：`mocked=true → high`；仅 reasons 非空 → `medium`；否则 `none`。

**检测面很窄**：只看系统开关 + `isFromMockProvider()`。没有做：
坐标系合理性（GCJ02/WGS84 偏移校验）、速度/加速度合理性、Wi-Fi/基站指纹与经纬度一致性、时间戳漂移、与上次签到点距离突变分析。

### 2.6 JS 层启发式（`utils/deviceRisk.js`，模块 8190）

- `platform !== "android"` → 直接返回 `SAFE`（iOS 等一律放行）
- 品牌白名单：`xiaomi redmi huawei honor oppo vivo iqoo oneplus realme samsung meizu`
- 关键词表：`emulator simulator sdk_gphone google_sdk "android sdk built for" genymotion vbox86 vbox nox mumu ldplayer ttvm ranchu goldfish generic_x86 aosp`
- JS 判模拟器条件：命中关键词 **或**（非白名单品牌 且 同时命中 `generic`+`android sdk`）→ `riskCode=EMULATOR`，文案「检测到模拟器环境，暂无法签到」

`getSafeLocation()` 三段流程：
1. `ensureDeviceRiskPass()`（无坐标）
2. `uni.getLocation({type:"gcj02"})`
3. 拿到经纬度后**再跑一次** `checkDeviceRisk({scene, longitude, latitude, accuracy, timestamp, provider})`，任一命中即弹窗并抛错

定位失败重试 10 次、指数退避（`2s * 2^(n-1)`）。

### 2.7 风险码与用户可见文案（原生 `DeviceRiskMessages`）

| riskCode | 文案 | riskLevel |
|---|---|---|
| `SAFE` | 设备环境安全 | none |
| `EMULATOR` | 检测到模拟器环境，暂无法签到 | high |
| `MOCK_LOCATION` | 检测到虚拟定位，暂无法签到 | high(high)/medium |
| `EMULATOR_AND_MOCK` | 检测到模拟器和虚拟定位风险，暂无法签到 | high |
| `CHECK_ERROR` | 设备环境检测异常 | low |
| `UNSUPPORTED` | 当前平台不支持设备环境检测 | — |

`shouldBlock=true` 时统一弹 `uni.showModal({title:"无法继续签到"})`。

---

## 3. 关于「上报设备 MAC 地址（防一机多签）」——核查结论：不成立

签到请求体（`/api/v1/signin/task/signin`，POST）：

```json
{"userId":"","busId":"","signinMode":2,"longitude":"","latitude":"",
 "photoUrl":null,"taskId":null,"qrcodeId":null,"mac":"<10位随机串>"}
```

字段 `mac` 的赋值点：

```js
n.mac = (0, f.getTodayValidCode)();
// ba06 模块：getTodayValidCode()
// 1) 取当天日期 "YYYY.MM.DD"
// 2) localStorage VALID_CODE_HISTORY 里按日期查，命中就复用
// 3) 未命中则从 "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
//    随机取 10 位生成，写入 {date, code, fullCode:"日期-码", timestamp}
// 4) 历史最多保留 100 条（超出裁到 50）
```

结论：
1. **`mac` 不是硬件 MAC 地址**，是客户端本地生成的「当日随机校验码」，与设备无关；清数据/重装即换新码。
2. 整个 JS 包内**没有** `getMacAddress` / `getBSSID` / `getSSID` / `plus.net.wifi` / `getConnectedWifi` 的任何调用（`MAC` 的 9 次命中全是 `HmacSHA*` 字符串）。
3. `ACCESS_WIFI_STATE`、`CHANGE_WIFI_STATE` 权限来自 DCloud 框架与高德定位 SDK（网络定位用 Wi-Fi 扫描），不是这条业务链路。
4. 设备风险检测的 `raw`（含 Build 指纹）**没有随签到请求发给服务端**，只在客户端本地用于阻断。
5. 因此「防一机多签」在客户端侧只有这个弱随机码；真正可用的信号只有后端自己的账号/IP/时间窗，属于服务端策略，客户端不可见。

> 若你看到某台设备连续签到被拦，大概率是服务端基于账号/IP/时间做的风控，而不是 MAC。

### 3.1 后台「一机多签列表 / 设备MAC地址」那 10 位串的来源（已核对）

后台展示形如 `zlpXiDqkEf`、`SF5z0I8sSp`、`lpqVhOlbnd` 的值，长度 10、大小写字母+数字混合 —— 与 `getTodayValidCode()` 的生成规则完全一致：

```js
// ba06 模块
字符表 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"  // 62 个
for (i = 0; i < 10; i++) code += 字符表[Math.floor(Math.random() * 62)];
// 按 "YYYY.MM.DD" 存进 VALID_CODE_HISTORY，当天命中就复用，最多保留 100 条
```

全包检索结论：**没有第二处生成 10 位字母数字随机串的代码**（其余随机值是 16 位数字盐、32 位 hex、uuid、`seqId`，长度和字符集都对不上）。

因此这个「设备MAC地址」：
- 不读取 MAC、不读取 IMEI、不读取 OAID、不读取 AndroidID —— 与设备零关联，纯 `Math.random()`
- 当天首次提交签到才生成，当天复用；**跨天自动换新码**
- 存 `localStorage["VALID_CODE_HISTORY"]`，卸载重装 / 清除应用数据 / 换设备 → 立刻换码
- 只在活动定位签到（`pages/mine/active/location.vue` → `taskSigninList`）里携带；点名签到 `namedSignin` 只发 `{longitude, latitude}`，不带该字段

后台把这列叫「设备 MAC 地址」纯粹是**字段名沿用**：接口 body 里字段名就叫 `mac`，后端表/页面直接沿用了这个命名。它实际语义是「当天签到校验码」。

由此产生三个可验证的后果：
1. 「一机多签」只能抓到**同一天**同一码多账号（截图 6 人 = 当天同一部手机代签 6 个账号）。
2. 跨天代签、或当天清一次应用数据后再签，码就变了，列表里不会归并到同一条。
3. 码是本地随机串，可被直接复制/伪造：把某台设备 storage 里的当天码抄给别的设备提交，后台会把它们判成同一台"设备"。

（若要真做设备级防多签，需要换掉这个字段：绑定 OAID/AndroidID 之类服务端不可伪造的标识，并由服务端下发挑战码参与签名，而不是信任客户端提交的自由字段。）

---

## 4. 采集并构造的设备指纹（`DeviceRiskResult.raw`，仅本地）

```
scene, androidModel, androidFingerprint, androidManufacturer, androidBrand,
androidDevice, androidProduct, androidHardware, androidCpuAbi, androidCpuAbi2,
androidOsArch, mockSetting, checkMessage
```

外加 `location{longitude, latitude, accuracy, provider, timestamp, mocked}`。
`CHECK_ERROR` 分支会把 `raw.error` 写进去。数据只进本地对象，未观察到外发。

---

## 5. 个人敏感数据采集清单

| 类别 | 内容 | 去向 |
|---|---|---|
| 账号凭据 | 手机号、密码（`MD5(MD5(pwd))` 拼 `account=…,password=…,timestamp=…` 再 MD5 作为 password 字段）、account 用 **AES-ECB + 硬编码 key** 加密 | `/api/v1/user/login` |
| 反重放 | 一次性 `once` token 同时放 `Authorization` 与 `once` 头 | 所有业务请求 |
| 学籍/身份 | 姓名、性别、组织全名、学号 `userNo`、**身份证号 `idNumber`**、入学/毕业日期、民族、政治面貌、生日、血型、头像 | `/api/v1/user/base/update`、资料页 |
| 精确位置 | gcj02 经纬度、精度、provider、时间戳；签到上传经纬度 | `/api/v1/signin/task/signin` |
| 图像 | 签到拍照/相册上传（`/api/v1/common/file/upload`，`multipart` + `Authorization`） | 服务端 |
| 人脸 | 本地 `face-api` 提取 128 维 descriptor，存 `localStorage["FACE_DATA"]`，本地比对（欧氏距离），页面名「人脸识别测试」 | **未上送** |
| 设备信息 | brand/model/osVersion/platform/appWgtVersion/appVersionCode | `/api/v1/app/version`（POST 体） |
| 权限面 | `READ_PHONE_STATE`、`READ_LOGS`、`GET_ACCOUNTS`、`ACCESS_FINE_LOCATION`、`CAMERA`、`READ_MEDIA_*`、`BLUETOOTH_SCAN/CONNECT`、`WRITE_SETTINGS`、`CALL_PHONE`、`INSTALL_PACKAGES`/`REQUEST_INSTALL_PACKAGES` | AndroidManifest |

未发现：通讯录、短信、通话记录、剪贴板读取（无对应权限也无调用）。

第三方 SDK（包名统计）：高德地图/定位（`com.amap.api` 777 类、`com.autonavi.aps`）、腾讯开放平台（`com.tencent.open/connect`）、OAID（`com.bun.miitmdid`）、okhttp3、Glide、weex、DCloud 基础库。
未见 SSL Pinning 配置（`CertificatePinner` 只有 okhttp 自带类，无 pin 列表）。

---

## 6. 对抗视角的弱点（逆向结论）

1. **平台白名单放行**：`platform !== android` 直接 `SAFE`。
2. **异常降级为放行**：原生检测抛错只返回 `CHECK_ERROR / low / shouldBlock=false`，异常路径可用于绕过。
3. **检测面全在可 hook 的用户态 Java API**：`Build.*` 静态字段、`File.exists()`、`Settings.Secure.getInt("mock_location")`、`Location.isFromMockProvider()`。Root + LSPosed/Magisk 隐藏，或 Frida hook 这几个点即可全绿。
4. **无 root / Xposed / Magisk / 多开分身 / 签名校验 / Play Integrity**：dex 中 `Xposed`、`de.robv`、`Magisk`、`ptrace` 均无业务命中（`Xposed` 命中是 Kotlin 的 `ExposedCopyVisibility`；`frida` 命中是域名白名单里的 `FRIDAY`）。
5. **弱理由阈值可被"改机"利用**：JS 品牌白名单 + 原生"≥2 条弱理由才拦"，只改 BRAND/MODEL 一项通不过拦截，但配合代理层改写 Build 即可。
6. **地理围栏只在客户端算**：`getDistance()` 在 `location.vue` 本地计算与 `signinRadius` 比较，展示"已经在范围内，可以打卡了"；提交只发经纬度，未做位置挑战/签名。
7. **`mac` 校验码与设备无关**：删数据即换新，防"一机多签"形同虚设。

---

## 7. 证据文件（本次逆向产物）

| 文件 | 内容 |
|---|---|
| `app-service.js` | 原始 uni-app 业务 bundle（1.9MB） |
| `as.js` | 解码 `\uXXXX` 后的可检索副本 |
| `risk_mod.js` | `utils/deviceRisk.js` 全文（JS 层检测与阻断） |
| `idx_ins.txt` | `uts.sdk.modules.deviceRiskCheck.IndexKt` 全部方法字节码（原生判定逻辑） |
| `dex_strings.txt` | 三个 dex 的字符串表（权限/API/关键词证据） |

关键代码锚点：
- JS：`utils/deviceRisk.js`（模块 `8190`，偏移约 763000）
- 校验码：`ba06` 模块 `getTodayValidCode`
- 签到：`pages/mine/active/location.vue` 的 `taskSigninList`（`n.mac = getTodayValidCode()`）
- 原生：`Luts/sdk/modules/deviceRiskCheck/IndexKt;`
