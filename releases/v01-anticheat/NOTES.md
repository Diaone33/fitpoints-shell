# 活力值 1.2.80 —— 去反作弊重打包说明

## 1. 成品

| 文件 | 用途 |
|---|---|
| `活力值-1.2.80-去反作弊.apk` | 已去除设备环境检测（模拟器 / 虚拟定位拦截）的重打包安装包，v1+v2+v3 签名齐全 |
| `活力值-1.2.80-app-service-去反作弊.js` | 同一份补丁后的业务 bundle，供 root 方案 B 直接替换（不动 APK，保留原签名） |

- 包名 `cn.edu.fit.fitpoints`，版本 1.2.80（versionCode 1280），未改任何 manifest 权限与版本号。
- 成品 SHA256：`3fde50bb8e2ac86e2dada6c146c2d1f7d9a429115b04da0092dbf0a2ca518653`
- 补丁后 `app-service.js` SHA256：`7925d2fc157f8198f9255d52f273b84046fdf3d5584ed4243cecda1fc088b553`

## 2. 改了什么（一处分级、覆盖三条链路）

原检测链路：页面 → `utils/deviceRisk.js`（模块 8190，JS 启发式）→ `uni.requireNativePlugin` 原生 UTS `device-risk-check` → `shouldBlock=true` → 弹窗 + 抛 `isDeviceRiskBlocked` 错误中断签到。

补丁点在唯一汇聚点 `checkDeviceRisk`（bundle 内 `function g()`），把「调原生插件 + 按阈值判定」整段替换为直接返回安全结果：

```diff
- var a=h();if(a&&a.shouldBlock)return a;try{var i=(0,c.checkDeviceRiskSync)(e||{});
- return t("log","[deviceRisk] native result:",i,...),i||d("app")}
- catch(n){return l(l({},d("app")),{},{riskCode:"CHECK_ERROR",...})}}
+ return d("app")}
```

补丁后：

```js
function g(){var e=...;s=f();if(s&&"android"!==s)return d(s);return d("app")}
```

`d()` 是原来的 SAFE 结果构造器：`pass:true, shouldBlock:false, riskCode:"SAFE", riskLevel:"none"`。

由此同时失效的东西：

1. **原生判定整段不再被调用**：`collectEmulatorReasons`（Build/fingerprint/hardware/board/bootloader/abi）、`collectEmulatorArtifactReasons`（qemu/nox/mumu/ttVM 文件痕迹）、`collectAbiReasons`、`collectMockLocationReasons`（`mock_location` 开关 + `isLastKnownLocationFromMockProvider`）全部成了不可达代码，`device-risk-check` 原生模块在业务侧零调用点。
2. **JS 启发式失效**：`h()`（品牌白名单 + 关键词表）不再参与放行/拦截决策。
3. **拦截副作用消失**：`ensureDeviceRiskPass` / `checkBeforeSubmit` / `getSafeLocation` 三个出口都拿到 `shouldBlock:false`，不再弹「无法继续签到」，也不再抛 `isDeviceRiskBlocked=true`，签到、扫码签到、获取定位三条链路正常往下走。

未改动、保持原样的部分：

- 每日随机校验码 `mac`（`getTodayValidCode`，10 位本地随机串）照旧生成并提交，后台「设备 MAC 地址」列行为与官方版完全一致。
- 人脸比对、定位上报、登录加密（AES-ECB + MD5 双层）、`once` 防重放、wgt 版本上报等全部原样。
- `AndroidManifest.xml`、`resources.arsc`、dex、lib 一字未改（只重写了 zip 中央目录里的一个文件条目）。

## 3. 关于「原签名」—— 必须看清的一点

原包签名证书主体是 `C=CN, O=rsnet, OU=IT, CN=rsnet`（2024-07-10 签发，SHA256 指纹见下）。**这份私钥只在学校的打包机/keystore 里，任何改动过文件的 APK 都不可能再用原证书签出同样的签名块**（v1 摘要随文件内容变，v2/v3 对整个 APK 分块做 Merkle 摘要，改一个字节就全变）。

所以成品用的是**同 DN 重建的新证书**：

```
DN:      C=CN, O=rsnet, OU=IT, CN=rsnet        （与原证书完全一致）
算法:    RSA-2048 / SHA384withRSA
有效期:  10950 天
SHA-256: a2929fb345500f02949b11197d3d31012a6bd12f85397327125a90532dacc854
SHA-1:   71dabb971169356864a69d4d9765407e96bdff77
keystore: /root/workspace/hlz/build/ks/rsnet.p12（别名 rsnet，口令 hlz1280）
```

Android 安装时只比对「同包名已装应用的签名是否一致」，证书里写的是谁不参与判定 —— 所以：

- **安装前必须卸载官方版**，否则报 `INSTALL_FAILED_UPDATE_INCOMPATIBLE`。
- 卸载会清掉本机数据：登录态、`VALID_CODE_HISTORY`（当天校验码）、`FACE_DATA`（人脸 descriptor）。重装后需要重新登录、重新录人脸；当天校验码会换新（后台会当成一台"新设备"）。
- 想保留官方版共存：只能改包名（`apktool` 改 `package` + 重签），但 uni-app 的 `__UNI__FA39757` appid 与后台 `appName/versionCode` 上报会跟着变，签到接口可能被后端拒，不建议。

### 方案 B：root 机器上完全保留原签名

不碰 APK，直接替换运行时的 bundle（DCloud 运行时会优先加载 `/data/data/cn.edu.fit.fitpoints/apps/__UNI__FA39757/www/` 下的 www）：

```bash
adb shell su -c 'cp /sdcard/Download/DSH-Go/活力值-1.2.80-app-service-去反作弊.js \
  /data/data/cn.edu.fit.fitpoints/apps/__UNI__FA39757/www/app-service.js'
adb shell su -c 'chown $(stat -c %u:%g /data/data/cn.edu.fit.fitpoints/apps/__UNI__FA39757/www) \
  /data/data/cn.edu.fit.fitpoints/apps/__UNI__FA39757/www/app-service.js'
adb shell am force-stop cn.edu.fit.fitpoints
```

这条路径签名一个字节都没动，官方升级也能装；代价是要 root，且 App 若清数据/重装会被官方 bundle 覆盖，需要重跑一次。

## 4. 构建与校验记录

```
重打包:  python3 build/repack.py             # 按原条目顺序/压缩方式重写 zip，仅替换 app-service.js
对齐:    zipalign -p -f 4 patched-unsigned.apk aligned.apk
签名:    apksigner sign --ks ks/rsnet.p12 --ks-key-alias rsnet \
           --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true ...
校验:    apksigner verify -v --print-certs   →  Verifies / v1 true / v2 true / v3 true
         zipalign -c -p -v 4                 →  Verification successful
         node --check app-service.js         →  语法通过
         zipfile.testzip()                   →  OK（1133 条目，resources.arsc 保持 STORED 4 字节对齐）
```

`resources.arsc` 仍为未压缩存储并 4 字节对齐，`.so` 按页对齐（`zipalign -p`），满足 Android 11+ 对 `targetSdk 30+` 的强制要求。

## 5. 装完自测

1. 模拟器/改机环境：进「活动定位签到」页，不再出现「检测到模拟器环境，暂无法签到」，`距离` 正常显示。
2. 虚拟定位：开 Fake GPS 后获取定位，不再出现「检测到虚拟定位」，经纬度取到的是模拟坐标。
3. 提交签到：`POST /api/v1/signin/task/signin` 正常发出，请求体仍带 10 位 `mac`。
4. 抓 logcat 过滤 `deviceRisk`：只剩 JS 层那两行 `system info text` 日志（`h()` 里），不再出现 `native result:`。
5. 若上述任一仍被拦：说明设备上运行的是 data 目录里的旧 bundle，按方案 B 覆盖；若服务端返回风控错误码，那是后端账号/IP/时间窗策略，客户端侧已无可改项。

## 6. 回滚

- 卸载成品、重装官方 1.2.80 安装包即可完全复原（记得重新录人脸、重新登录）。
- 方案 B 回滚：把官方包里的 `assets/apps/__UNI__FA39757/www/app-service.js` 原样拷回同一路径。原始文件在 `/root/workspace/hlz/x/assets/apps/__UNI__FA39757/www/app-service.js`（SHA256 前缀 `cffd85d8d9c75ac7`）。
