/* 业务层轻量中继：只做两件事
   1) 把 Authorization / once 推给自绘层
   2) 把关键接口的响应推给自绘层（避免自绘层重复请求触发限流）
   不做落盘、不写 storage、不广播全量请求，避免卡顿 */
;(function () {
  var AUTH = { sent: '' }, lastPush = {};
  var DATA_RE = /^\/(mobile\/app\/home|growthRecord\/rankingCurrent|growthRecord\/ranking|growthRecord\/query|news\/query|newsColumn\/query|user\/getLogin|score\/queryAchievement|message\/info\/unreadNum|curriculum\/(current\/week|student\/query)|act\/info\/query\/|news\/info\/)/;

  function evalAll(js) {
    try {
      if (typeof plus === 'undefined' || !plus.webview) return;
      var all = plus.webview.all() || [];
      for (var i = 0; i < all.length; i++) {
        try { all[i].evalJS(js); } catch (e) {}
      }
    } catch (e) {}
  }

  function pushAuth(h) {
    if (!h) return;
    var a = h['Authorization'] || h['authorization'] || '';
    var o = h['once'] || h['Once'] || '';
    if (!a && !o) return;
    var sig = a + '|' + o;
    if (sig === AUTH.sent) return;
    AUTH.sent = sig;
    var payload = JSON.stringify(JSON.stringify({ a: a, o: o }));
    var n = 0;
    var iv = setInterval(function () {
      n++;
      evalAll('window.__HLZ_AUTH&&window.__HLZ_AUTH(' + payload + ')');
      if (n >= 4) clearInterval(iv);
    }, 600);
  }

  function pushData(url, text) {
    try {
      var path = String(url).replace(/^https?:\/\/[^/]+/, '');
      var m = path.match(/^\/api\/v1(\/[^?]*)/);
      if (!m) return;
      var key = m[1];
      if (!DATA_RE.test(key)) return;
      if (!text || text.length < 40) return;
      var sig = key + text.length;
      if (lastPush[key] === sig) return;
      lastPush[key] = sig;
      evalAll('window.__HLZ_DATA&&window.__HLZ_DATA(' + JSON.stringify(key) + ',' + JSON.stringify(text) + ')');
    } catch (e) {}
  }

  function prefetch() {
    /* 壳层没有 uni.request，只能靠业务层代为取数：串行、慢速，避免限流 */
    var seq = [
      function (cb) { uni.request({ url: 'https://xcx.gmubrc.com/api/v1/growthRecord/query?current=1&size=30', method: 'GET', header: hdr(), success: function (r) { pushData('/growthRecord/query', JSON.stringify(r.data)); cb(); }, fail: cb }); },
      function (cb) { uni.request({ url: 'https://xcx.gmubrc.com/api/v1/curriculum/current/week', method: 'GET', header: hdr(), success: function (r) { pushData('/curriculum/current/week', JSON.stringify(r.data)); cb(); }, fail: cb }); },
      function (cb) {
        var week = 1;
        try { week = uni.getStorageSync('hlz_week_cache') || 1; } catch (e) {}
        uni.request({ url: 'https://xcx.gmubrc.com/api/v1/curriculum/student/query', method: 'POST', header: hdr(), data: { week: week }, success: function (r) { pushData('/curriculum/student/query', JSON.stringify(r.data)); cb(); }, fail: cb });
      }
    ];
    var i = 0;
    (function step() {
      if (i >= seq.length) return;
      var f = seq[i++];
      setTimeout(function () { try { f(step); } catch (e) { step(); } }, 700);
    })();
  }

  function hdr() {
    var h = { 'Content-Type': 'application/json' };
    try {
      var t = uni.getStorageSync('App-Token');
      var o = uni.getStorageSync('once_key');
      if (t) h['Authorization'] = t;
      if (o) h['once'] = o;
    } catch (e) {}
    return h;
  }

  function install() {
    if (uni.__hlzRelay) return;
    uni.__hlzRelay = 1;
    var raw = uni.request;
    setTimeout(function () { try { prefetch(); } catch (e) {} }, 3500);
    uni.request = function (opt) {
      try { pushAuth(opt && opt.header); } catch (e) {}
      var p = raw.call(uni, opt);
      try {
        p.then(function (res) {
          var r = Array.isArray(res) ? res[1] : res;
          if (!r || !r.data) return;
          var txt;
          try { txt = JSON.stringify(r.data); } catch (e) { return; }
          pushData((opt && opt.url) || '', txt);
        })['catch'](function () {});
      } catch (e) {}
      return p;
    };
  }

  if (typeof uni !== 'undefined' && uni.request) install();
  else {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (typeof uni !== 'undefined' && uni.request) { clearInterval(iv); install(); }
      else if (tries > 400) clearInterval(iv);
    }, 25);
  }
})();
