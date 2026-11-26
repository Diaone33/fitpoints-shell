# fitpoints-shell

给 uni-app（app-vue）应用做的一套**自绘界面外壳**：不渲染原框架的页面模板，而是在同一个 WebView 里另起一层 DOM + CSS，数据仍走原来后端；同时接管系统返回键、提供二维码/电费/图书等小工具。

用在一个校园「第二课堂积分」App 的本地调试上，代码结构和遇到的问题都写在这里，方便复用。

## 它解决什么问题

uni-app 编译出来的页面是 `render()` 函数，没有模板文件可改。想换界面只有两条路：

1. 用 CSS 覆盖原 DOM —— 会被它自己的 class 结构绑住，改一处崩一处；
2. **另起一层界面**，把原页面当作「数据通道」——本仓库的做法。

```
┌─────────────── WebView ────────────────┐
│ body.hz-on                             │
│  ├── #app        原 uni 页面（display: none，仍在跑逻辑/发请求）
│  ├── #hlz-shell  自绘界面（首页/排行榜/资讯/我的 + 二级页）
│  └── #hlz-sheet  设置页（可选）
└────────────────────────────────────────┘
      ▲ 数据
      │  service 层通过 plus.webview.evalJS 把响应推给壳
┌─────┴──────────────┐
│ app-service.js     │ 注入：
│  - hlz-relay.js    │   · __HLZ_AUTH  推 Authorization / once
│  - hlz-back-guard  │   · __HLZ_DATA  推关键接口响应
└────────────────────┘
```

## 为什么数据要从 service 层推

`uni-app` 的 **view 层被裁剪到只剩 8 个 API**：
`upx2px / navigateTo / navigateBack / reLaunch / redirectTo / switchTab / getSystemInfoSync / canIUse`
—— 没有 `uni.request`，没有 storage。

而 WebView 里 `fetch()` 带 `Authorization` 头跨域会触发预检，对这套后端会挂住（实测 20s 无响应）；同接口走 service 层的 `uni.request` 只要 300ms。

所以壳内的数据只有两个来路：

- **业务层已经请求过的接口** → `hlz-relay.js` 顺手推一份（`__HLZ_DATA`）
- 壳自己 `fetch`（仅限不需要鉴权的接口，比如电费那台第三方机器）

## 目录

| 路径 | 说明 |
|---|---|
| `runtime/hlz-shell.js` | 自绘界面：首页/活动详情/排行榜/资讯/我的 + 扫一扫/二维码/图书/电费 |
| `runtime/hlz-shell.css` | 界面样式（浅色卡片、底部胶囊 dock、安全区） |
| `runtime/hlz-relay.js` | 注入 service 层：推鉴权头 + 推关键接口响应（不做落盘） |
| `runtime/hlz-back-guard.js` | 注入 service 层：`Vue.mixin({ onBackPress })` 接管返回键/侧滑 |
| `tools/theme.py` | 设计系统（把原页面 CSS 换成浅色卡片语言） |
| `tools/patch_ui.py` | 打补丁：改 bundle 里的功能入口、去更新弹窗、注入主题 |
| `tools/repack.py` | 重打包（原 zip 条目顺序/压缩方式不变） |
| `tools/build_shell.sh` | 改完 shell 后一键：打包 → 签名 → 装机 → 截图 |
| `tools/axml_rename.py` | 改包名：直接改二进制 `AndroidManifest.xml` 的字符串池 |

## 版本与安装包

17 个里程碑版本的 APK 与逐版变更说明见 **[`releases/CHANGELOG.md`](releases/CHANGELOG.md)**，安装包在 `releases/vNN-*/` 下。

所有包用同一把自签证书签名（`C=CN, O=rsnet, OU=IT, CN=rsnet`），可互相覆盖；只有 `v17-rename-pkg` 的包名是 `cn.fxck.fit.fitpoints`，可与官方版共存。

## 构建

需要：Python 3、`zipalign`、`apksigner`（`apt install zipalign apksigner`）、一份你自己的 keystore。

```bash
# 1. 从 APK 抽出资源
unzip -q base.apk 'assets/apps/__UNI__*/www/*' -d src

# 2. 打补丁（主题 + 功能裁剪 + 注入 relay/back-guard）
WWW_DIR=src/www python3 tools/patch_ui.py

# 3. 重打包 + 对齐 + 签名（一步到位）
BASE_APK=base.apk WWW=src/www OUT=build/signed.apk \
KS=my.p12 KS_ALIAS=me KS_PASS=pass \
bash tools/build_shell.sh
```

`build_shell.sh` 支持 `ADB=1`：打包后自动 `adb install` + 截图，方便真机迭代。

改包名（和原版共存）：

```bash
python3 tools/axml_rename.py AndroidManifest.xml AndroidManifest.new.xml \
  --old cn.edu.fit.fitpoints --new cn.your.app
```

脚本会**追加**新串到字符串池、只改引用索引，原字节不动 —— 因为 `apktool` 在 arm64 上跑不起来（内置 `aapt` 是 x86_64），这条路是手写的 AXML 补丁。

## 已知限制

- 壳内拿不到「只有进原页面才会请求」的数据（我的活动、课表、二课分）。这些入口会提示跳原页面。
- 没有 `uni.request` 就没有上传能力：报名、签到、提交表单仍走原页面。
- 排行接口 `dimension=1..4` 对应 班级/专业/学院/学校（实测有效，但文案以后端返回为准）。

## 说明

仅用于**自己账号**的客户端调试：不绕过任何服务端鉴权，不修改接口，不伪造数据。仓库里没有 APK、没有 keystore、没有任何账号信息。
