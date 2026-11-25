# 架构与接口

## 分层

| 层 | 位置 | 能做什么 |
|---|---|---|
| service（原生 JS 引擎） | `app-service.js` | `uni.request`、`plus.*`、`Vue.mixin`、`evalJS` 推送到 webview |
| view（WebView） | `__uniappview.html` | DOM/CSS、`fetch`、8 个 uni API（导航/systemInfo） |

两层的桥：

- service → view：`plus.webview.all().forEach(w => w.evalJS(...))`，同步执行，可返回值（返回键靠这个）
- view → service：**没有**（只有 8 个 API，没有 request/storage/postMessage）

## 数据流

1. 业务层发请求（`uni.request`，带 `Authorization` + `once` 头）
2. `hlz-relay.js` 在 wrapper 里取 `opt.header`，把鉴权推给壳（`__HLZ_AUTH`）
3. 命中白名单的响应体，再推一份给壳（`__HLZ_DATA`）
4. 壳按路径分发到 `state`，重渲染对应 Tab

白名单：`mobile/app/home`、`growthRecord/{rankingCurrent,ranking,query}`、`news/query`、`newsColumn/query`、`user/getLogin`、`score/queryAchievement`、`message/info/unreadNum`、`curriculum/*`、`act/info/query/*`、`news/info/*`

## 返回键

```js
Vue.mixin({ onBackPress() {
  const r = plus.webview.all()[0].evalJS('window.__HLZ_BACK()'); // 'closed' | 'none'
  if (r === 'closed') return true;      // 壳关了一层，别退出
  // 否则：两次返回才退出
  return true;
}});
```

壳侧 `__HLZ_BACK()` 有层就关层返回 `closed`，没层返回 `none`。

## 渲染细节

- 顶部安全区：`plus.navigator.getStatusbarHeight()` → 设成 `--st`，再放一个实体占位块（CSS 变量失效也不塌）
- 详情页的标题栏改为**文档流**（不是 absolute），返回键不会被状态栏吃掉
- 列表容器加 `overscroll-behavior: contain`，避免下拉手势穿透到原页面的下拉刷新
- 请求串行队列 + `code 999` 退避（后端有限流）
