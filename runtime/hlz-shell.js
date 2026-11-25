/* 活力值 · 自绘界面外壳（不依赖 uni 页面模板）
 * 数据：plus.net.XMLHttpRequest（H5+ 原生请求，无 CORS）→ fetch → uni.request
 * 鉴权：业务层嗅探到的 Authorization / once，通过 evalJS 推入 window.__HLZ_AUTH
 */
(function () {
  'use strict';
  var D = document, W = window;
  var BASE = 'https://xcx.gmubrc.com';
  var AUTH = { a: '', o: '' };
  var DIAG = { plus: !!(W.plus), xhr: false, fetch: !!W.fetch, uniReq: !!(W.uni && W.uni.request), auth: '', err: '' };
  try { DIAG.xhr = !!(W.plus && plus.net && plus.net.XMLHttpRequest); } catch (e) {}

  var state = { tab: 'home', seg: 0, page: 1, loading: false, done: false, list: [], rank: null, news: null, me: null, home: null, col: '', err: 0, dim: 1 };

  W.__HLZ_AUTH = function (s) {
    try {
      var o = typeof s === 'string' ? JSON.parse(s) : s;
      if (o && (o.a || o.o)) {
        AUTH.a = o.a || AUTH.a; AUTH.o = o.o || AUTH.o;
        DIAG.auth = (AUTH.a ? 'A' : '') + (AUTH.o ? 'O' : '');
      }
    } catch (e) {}
  };

  /* ------------------------------------------------ 业务层数据推送 */
  var DATAQ = [];
  W.__HLZ_DATA = function (path, bodyText) {
    var d;
    try { d = JSON.parse(bodyText); } catch (e) { return; }
    if (!d || d.code !== 200) return;
    var data = d.data;
    if (path.indexOf('/mobile/app/home') === 0) {
      state.home = data;
      state.list = (data.actPage && data.actPage.records) || [];
      state.pushed = true;
      if (state.tab === 'home') render();
    } else if (path.indexOf('/growthRecord/rankingCurrent') === 0) {
      state.rank = state.rank || {};
      state.rank.cur = data;
      if (state.tab === 'rank') render();
    } else if (path.indexOf('/growthRecord/ranking') === 0) {
      state.rank = state.rank || {};
      state.rank.list = (data && data.records) || [];
      if (state.tab === 'rank') render();
    } else if (path.indexOf('/news/query') === 0) {
      state.news = state.news || {};
      state.news.list = (data && data.records) || [];
      if (state.tab === 'news') render();
    } else if (path.indexOf('/newsColumn/query') === 0) {
      state.news = state.news || {};
      state.news.cols = (data && data.records) || [];
      if (state.tab === 'news') render();
    } else if (path.indexOf('/growthRecord/query') === 0) {
      state.acts = (data && data.records) || [];
      if (featKind === 'acts') subActs();
    } else if (path.indexOf('/curriculum/current/week') === 0) {
      state.week = typeof data === 'number' ? data : (data && data.week) || 1;
    } else if (path.indexOf('/curriculum/student/query') === 0) {
      state.tt = data || [];
      if (featKind === 'timetable') subTimetable();
    } else if (path.indexOf('/user/getLogin') === 0) {
      state.me = state.me || {};
      state.me.name = data.name || data.nickName || '';
      state.me.userNo = data.userNo || '';
      state.me.orgName = data.orgName || '';
      state.me.orgFullName = data.orgFullName || '';
      state.me.photoUrl = data.photoUrl || '';
      state.me.userId = data.userId || state.me.userId;
      if (state.tab === 'me') render();
    } else if (path.indexOf('/score/queryAchievement') === 0) {
      state.me = state.me || {};
      state.me.score = data || {};
      if (state.tab === 'me') render();
    } else if (path.indexOf('/message/info/unreadNum') === 0) {
      state.me = state.me || {};
      state.me.unread = data;
      if (state.tab === 'me') render();
    } else if (path.indexOf('/act/info/query/') === 0 && state.pendingActId &&
               path.indexOf(state.pendingActId) > 0) {
      if (state.onActData) state.onActData(data);
    } else if (path.indexOf('/news/info/') === 0 && state.pendingNewsId &&
               path.indexOf(state.pendingNewsId) > 0) {
      if (state.onNewsData) state.onNewsData(data);
    }
  };

  /* ------------------------------------------------ http */
  function req(path, opt) {
    opt = opt || {};
    var url = /^http/.test(path) ? path : BASE + path;
    var method = (opt.method || 'GET').toUpperCase();
    var body = opt.body ? JSON.stringify(opt.body) : null;
    var headers = { 'Content-Type': 'application/json' };
    if (AUTH.a) headers['Authorization'] = AUTH.a;
    if (AUTH.o) headers['once'] = AUTH.o;
    return new Promise(function (resolve, reject) {
      var done = false, timer = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, 12000);
      function ok(txt) {
        if (done) return; done = true; clearTimeout(timer);
        try { resolve(JSON.parse(txt)); } catch (e) { DIAG.err = 'parse:' + String(txt).slice(0, 40); reject(e); }
      }
      function bad(e) { if (done) return; done = true; clearTimeout(timer); DIAG.err = String((e && e.message) || e).slice(0, 90); reject(e); }
      try {
        if (W.plus && plus.net && plus.net.XMLHttpRequest) {
          var x = new plus.net.XMLHttpRequest();
          x.onreadystatechange = function () {
            if (x.readyState === 4 && x.status) ok(x.responseText || '{}');
          };
          x.open(method, url);
          for (var k in headers) x.setRequestHeader(k, headers[k]);
          x.send(body);
          return;
        }
      } catch (e) {}
      if (W.fetch) {
        W.fetch(url, { method: method, headers: headers, body: body })
          .then(function (r) { return r.text(); }).then(ok).catch(bad);
        return;
      }
      try {
        if (W.uni && uni.request) {
          uni.request({ url: url, method: method, header: headers, data: opt.body, success: function (r) { ok(JSON.stringify(r.data)); }, fail: bad });
        } else bad(new Error('no http'));
      } catch (e) { bad(e); }
    });
  }
  function get(path) {
    return req(path).then(function (r) {
      if (r && r.code && r.code !== 200) {
        DIAG.err = 'code ' + r.code + ' ' + (r.message || '');
        var er = new Error(r.message || ('code ' + r.code));
        er.code = r.code;
        throw er;
      }
      return r.data;
    });
  }

  /* ------------------------------------------------ 请求队列（串行 + 限流退避） */
  var Q = [], busy = false, GAP = 450, WATCH = null;
  function release() {
    if (WATCH) { clearTimeout(WATCH); WATCH = null; }
    setTimeout(function () { busy = false; pump(); }, GAP);
  }
  function pump() {
    if (busy || !Q.length) return;
    busy = true;
    var job = Q.shift();
    WATCH = setTimeout(function () { busy = false; pump(); }, 12000);
    job(release);
  }
  function api(path, tries) {
    tries = tries || 0;
    return new Promise(function (resolve, reject) {
      var settled = false;
      var t = setTimeout(function () {
        if (settled) return; settled = true;
        DIAG.err = 'timeout ' + path.slice(0, 40);
        reject(new Error('timeout'));
      }, 20000);
      Q.push(function (next) {
        get(path).then(function (d) { if (settled) { next(); return; } settled = true; clearTimeout(t); next(); resolve(d); })
          ['catch'](function (e) {
            var code = (e && e.code) || 0;
            if ((code === 999 || /频繁/.test(String(e && e.message))) && tries < 2) {
              next();
              setTimeout(function () { api(path, tries + 1).then(resolve, reject); }, 2200);
            } else { if (!settled) { settled = true; clearTimeout(t); } next(); reject(e); }
          });
      });
      pump();
    });
  }

  /* ------------------------------------------------ utils */
  function el(html) { var d = D.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function img(u) { return u ? esc(u) : ''; }
  function fmt(t) { return t ? String(t).slice(0, 16) : ''; }
  function range(a, b) {
    if (!a || !b) return '';
    return fmt(a).slice(5) + ' — ' + fmt(b).slice(5);
  }
  var STATUS = { 0: ['规划中', 'x'], 1: ['规划中', 'x'], 2: ['报名中', 'g'], 3: ['报名中', 'g'], 4: ['进行中', 'g'], 5: ['已结束', 'x'], 6: ['已报名', ''], 7: ['已结束', 'x'], 8: ['已结束', 'x'] };
  function statusChip(a) {
    if (a.isSignup) return '<span class="hz-chip g">已报名</span>';
    var s = STATUS[a.status] || ['未知', 'x'];
    return '<span class="hz-chip ' + s[1] + '">' + s[0] + '</span>';
  }

  /* ------------------------------------------------ shell skeleton */
  var root, viewEl, dockEl, detailEl;

  function build() {
    root = el('<div id="hlz-shell">' +
      '<div class="hz-spacer"></div>' +
      '<div class="hz-view" id="hz-view"></div>' +
      '<div class="hz-dock"><div class="in">' +
      '<div class="it on" data-t="home"><em>◈</em>首页</div>' +
      '<div class="it" data-t="rank"><em>◆</em>排行榜</div>' +
      '<div class="it plus" data-plus="1"><em>＋</em></div>' +
      '<div class="it" data-t="news"><em>▤</em>资讯</div>' +
      '<div class="it" data-t="me"><em>◍</em>我的</div>' +
      '</div></div></div>');
    D.body.appendChild(root);
    viewEl = D.getElementById('hz-view');
    dockEl = root.querySelector('.hz-dock');
    dockEl.addEventListener('click', function (e) {
      var t = e.target.closest('.it'); if (!t) return;
      if (t.getAttribute('data-plus')) { openMore(); return; }
      var tab = t.getAttribute('data-t');
      if (tab === state.tab) { viewEl.scrollTop = 0; return; }
      state.tab = tab;
      [].forEach.call(dockEl.querySelectorAll('.it'), function (n) { n.classList.toggle('on', n === t); });
      render();
      if (tab === 'rank' && !state.rank) loadRank();
      if (tab === 'news' && !state.news) loadNews();
      if (tab === 'me' && (!state.me || !state.me.userId)) loadMe();
    });
    viewEl.addEventListener('scroll', function () {
      if (state.tab !== 'home' || state.loading || state.done) return;
      if (viewEl.scrollTop + viewEl.clientHeight > viewEl.scrollHeight - 240) loadMore();
    });
    var t0 = 0, startY = 0, pulling = false;
    viewEl.addEventListener('touchstart', function (e) {
      if (viewEl.scrollTop > 4) return;
      t0 = Date.now(); startY = e.touches[0].clientY; pulling = true;
    }, { passive: true });
    viewEl.addEventListener('touchmove', function (e) {
      if (!pulling) return;
      var dy = e.touches[0].clientY - startY;
      if (dy > 70 && viewEl.scrollTop <= 0) { pulling = false; refresh(); }
    }, { passive: true });
    viewEl.addEventListener('touchend', function () { pulling = false; }, { passive: true });
  }

  /* ------------------------------------------------ home */
  function renderHome() {
    var now = new Date();
    var dstr = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日 星期' + '日一二三四五六'[now.getDay()];
    var h = '<div class="hz-top"><div><div class="hz-hi">活力值</div><div class="hz-sub">' + dstr + ' · 福州理工学院</div></div>' +
      '<div class="hz-bell">🔔<i></i></div></div>' +
      '<div class="hz-search">🔍 搜索活动、资讯</div>';
    var hm = state.home;
    if (hm && hm.noticeList && hm.noticeList.length) {
      h += '<div class="hz-notice"><div class="ic">✓</div><p>' + esc(hm.noticeList[0].title) + '</p></div>';
    }
    if (hm && hm.signupActList && hm.signupActList.length) {
      var s = hm.signupActList[0];
      h += '<div class="hz-sec"><b>我的日程</b><span>' + esc(s.tstart ? s.tstart.slice(5, 16) : '') + '</span></div>' +
        '<div class="hz-card hz-signup" data-act="' + esc(s.actId) + '"><div class="bd">' +
        '<div class="t">' + esc(s.actName) + '</div>' +
        '<div class="m">' + range(s.tstart, s.tend) + '</div></div>' +
        '<span class="hz-chip g">已报名</span></div>';
    }
    h += '<div class="hz-sec"><b>活动报名</b><span>共 ' + (state.list.length || 0) + ' 个</span></div>' +
      '<div class="hz-seg" id="hz-seg"><b class="' + (state.seg === 0 ? 'on' : '') + '" data-s="0">最新活动</b>' +
      '<b class="' + (state.seg === 1 ? 'on' : '') + '" data-s="1">志愿公益</b></div>';
    h += '<div id="hz-list" style="margin-top:10px">';
    if (!state.list.length) {
      h += '<div class="hz-empty">' + (state.loading ? '加载中…' : (state.err
        ? '数据没拉下来<br><span style="font-size:10.5px;color:#a8b0bb;line-height:1.7">' +
          DIAG.err + '<br>plus=' + (DIAG.plus ? 1 : 0) + ' xhr=' + (DIAG.xhr ? 1 : 0) +
          ' fetch=' + (DIAG.fetch ? 1 : 0) + ' uni=' + (DIAG.uniReq ? 1 : 0) + ' auth=' + (DIAG.auth || 'none') +
          '</span><br><span style="color:#3482ff" id="hz-to-uni">回原界面重试 ›</span>'
        : '暂无活动')) + '</div>';
    }
    state.list.forEach(function (a) {
      var pic = a.picUrl || '';
      h += '<div class="hz-act" data-act="' + esc(a.actId) + '">' +
        (pic ? '<img class="pic" src="' + img(pic) + '" loading="lazy">' : '<div class="pic"></div>') +
        '<div class="bd"><div class="tt">' + esc(a.actName) + '</div>' +
        statusChip(a) + '<span class="hz-chip">' + esc(a.actTypeName || a.tagNames || '活动') + '</span>' +
        '<div class="hz-meta"><u>' + range(a.tstart, a.tend) + '</u></div>' +
        '<div class="hz-meta"><u>👥 ' + (a.signupNum || 0) + '/' + (a.signupScale || 0) + '</u>' +
        '<u>🎁 ' + esc(a.scorePp || 0) + esc(a.unitName || '积分') + '</u></div>' +
        '</div></div>';
    });
    h += '</div><div class="hz-load">' + (state.loading ? '加载中…' : (state.done ? '没有更多了' : '')) + '</div>';
    return h;
  }

  var SCOPES = [{ d: 1, n: '班级' }, { d: 2, n: '专业' }, { d: 3, n: '学院' }, { d: 4, n: '学校' }];

  function renderRank() {
    var cur0 = state.rank && state.rank.cur;
    var h = '<div class="hz-top"><div><div class="hz-hi">排行榜</div><div class="hz-sub">' +
      (cur0 ? esc(cur0.queryScopeName || '') : '') + ' · ' + (cur0 ? esc(cur0.queryItemName || '全部') : '全部') +
      '</div></div><div class="hz-bell">☰</div></div>';
    h += '<div class="hz-seg" id="hz-scope">' +
      SCOPES.map(function (s2) {
        return '<b class="' + (state.dim === s2.d ? 'on' : '') + '" data-d="' + s2.d + '">' + s2.n + '</b>';
      }).join('') + '</div>';
    var cur = state.rank && state.rank.cur, list = (state.rank && state.rank.list) || [];
    h += '<div class="hz-rank-hero"><div><div class="l">我的积分</div><div class="n">' + (cur ? cur.totalScore : '--') + '</div></div>' +
      '<div style="text-align:right"><div class="l">我的名次</div><div class="n">' + (cur ? cur.rankNum : '--') + '</div></div></div>';
    var sn = (SCOPES.filter(function (x) { return x.d === (state.dim || 1); })[0] || SCOPES[0]).n;
    var total = (state.rank && state.rank.list || []).length;
    h += '<div class="hz-sec"><b>' + sn + '排名</b><span>' + (total ? ('前 ' + total + ' 名') : '') + '</span></div>';
    if (!list.length) h += '<div class="hz-empty">' + (state.loading ? '加载中…' : '暂无数据') + '</div>';
    list.forEach(function (u) {
      h += '<div class="hz-card hz-rank"><div class="no ' + (u.rankNum <= 3 ? 'top' : '') + '">' + u.rankNum + '</div>' +
        '<img src="' + img(u.userAvatar) + '">' +
        '<div class="nm"><b>' + esc(u.userName) + '</b><span>' + esc((u.orgFullName || '').split('/').pop()) + '</span></div>' +
        '<div class="sc">' + u.totalScore + '</div></div>';
    });
    return h;
  }

  function renderNews() {
    var h = '<div class="hz-top"><div><div class="hz-hi">资讯</div><div class="hz-sub">校园通知与活动资讯</div></div>' +
      '<div class="hz-bell">☰</div></div>';
    var cols = (state.news && state.news.cols) || [], recs = (state.news && state.news.list) || [];
    h += '<div class="hz-chips"><b class="' + (!state.col ? 'on' : '') + '" data-c="">全部</b>';
    cols.forEach(function (c) {
      h += '<b class="' + (state.col === c.columnId ? 'on' : '') + '" data-c="' + esc(c.columnId) + '">' + esc(c.columnName) + '</b>';
    });
    h += '</div>';
    if (!recs.length) h += '<div class="hz-empty">' + (state.loading ? '加载中…' : '暂无资讯') + '</div>';
    recs.forEach(function (n) {
      var cover = (n.attachments && n.attachments[0]) || '';
      h += '<div class="hz-card hz-news" data-news="' + esc(n.newsId) + '"><div class="tx"><b>' + esc(n.title) + '</b>' +
        '<span>' + esc(n.columnName || '') + ' · ' + esc(fmt(n.publishTime)) + '</span></div>' +
        (cover ? '<img src="' + img(cover) + '" loading="lazy">' : '') + '</div>';
    });
    return h;
  }

  function renderMe() {
    var m = state.me;
    if (m && !m.userId) { setTimeout(function () { if (!state.me || !state.me.userId) loadMe(); }, 60); }
    var h = '<div class="hz-top"><div><div class="hz-hi">我的</div><div class="hz-sub">' + (m ? esc(m.orgName || '') : '') + '</div></div>' +
      '<div class="hz-bell">⚙</div></div>';
    if (!m) return h + '<div class="hz-empty">' + (state.loading ? '加载中…' : '未获取到用户信息') + '</div>';
    h += '<div class="hz-card hz-me-head"><img src="' + img(m.photoUrl) + '">' +
      '<div><div class="nm">' + esc(m.name) + '</div>' +
      '<div class="sb">' + esc(m.userNo) + ' · ' + esc((m.orgFullName || '').split('/').slice(-2).join(' · ')) + '</div></div></div>';
    var sc = state.me.score || {};
    h += '<div class="hz-grid">' +
      '<div class="g"><b>' + (sc.yearScore != null ? sc.yearScore : '--') + '</b><span>学年得分</span></div>' +
      '<div class="g"><b>' + (sc.rank || '--') + '</b><span>总评价</span></div>' +
      '<div class="g"><b>' + (sc.allScore != null ? sc.allScore : '--') + '</b><span>在校总分</span></div>' +
      '</div>';
    h += '<div class="hz-list">' +
      '<div class="r" data-sub="acts"><i>★</i><span>我的活动</span><u>›</u></div>' +
      '<div class="r" data-sub="scores"><i>≡</i><span>二课分成绩</span><u>›</u></div>' +
      '<div class="r" data-sub="timetable"><i>⌚</i><span>我的课表</span><u>›</u></div>' +
      '<div class="r"><i>✉</i><span>消息</span><u>' + (state.me.unread || 0) + ' ›</u></div>' +
      '</div>';
    return h;
  }

  function bindView() {
    var seg = D.getElementById('hz-seg');
    if (seg) seg.addEventListener('click', function (e) {
      var b = e.target.closest('b'); if (!b) return;
      var s = +b.getAttribute('data-s');
      if (s === state.seg) return;
      state.seg = s; state.page = 1; state.list = []; state.done = false;
      if (s === 0 && state.home && state.home.actPage) {
        state.list = state.home.actPage.records || [];
        render();
      } else { render(); loadList(); }
    });
    [].forEach.call(viewEl.querySelectorAll('[data-act]'), function (n) {
      n.addEventListener('click', function () { openAct(n.getAttribute('data-act')); });
    });
    [].forEach.call(viewEl.querySelectorAll('[data-news]'), function (n) {
      n.addEventListener('click', function () { openNews(n.getAttribute('data-news')); });
    });
    [].forEach.call(viewEl.querySelectorAll('[data-sub]'), function (n) {
      n.addEventListener('click', function () { openSub(n.getAttribute('data-sub')); });
    });
    var scope = D.getElementById('hz-scope');
    if (scope) scope.addEventListener('click', function (e) {
      var b = e.target.closest('b'); if (!b) return;
      var d = +(b.getAttribute('data-d'));
      if (d === state.dim) return;
      state.rank = null;
      loadRank(d);
    });
    var back = D.getElementById('hz-to-uni');
    if (back) back.addEventListener('click', toUni);
    [].forEach.call(viewEl.querySelectorAll('.hz-chips b'), function (n) {
      n.addEventListener('click', function () {
        state.col = n.getAttribute('data-c') || '';
        state.news.list = []; render(); loadNews();
      });
    });
  }

  function render() {
    if (state.tab === 'home') viewEl.innerHTML = renderHome();
    else if (state.tab === 'rank') viewEl.innerHTML = renderRank();
    else if (state.tab === 'news') viewEl.innerHTML = renderNews();
    else viewEl.innerHTML = renderMe();
    bindView();
  }

  /* ------------------------------------------------ data */
  function loadHome() {
    if (state.loading) return;
    state.loading = true;
    api('/api/v1/mobile/app/home').then(function (d) {
      state.home = d;
      state.list = (d.actPage && d.actPage.records) || [];
      state.loading = false;
      if (state.tab === 'home') render();
    }).catch(function () { state.loading = false; state.err++; if (state.tab === 'home') render(); });
  }

  function loadList() {
    if (state.loading || state.done) return;
    state.loading = true; render();
    var q = state.seg === 0
      ? '/api/v1/act/info/query/?current=' + state.page + '&size=10&excludeTagName=' + encodeURIComponent('志愿公益') + '&filterType=1'
      : '/api/v1/act/info/query/?current=' + state.page + '&size=10&filterType=1&tagName=' + encodeURIComponent('志愿公益');
    api(q).then(function (d) {
      var recs = (d && d.records) || [];
      state.list = state.list.concat(recs);
      state.page++;
      state.done = recs.length < 10;
      state.loading = false;
      if (state.tab === 'home') render();
    }).catch(function () { state.loading = false; state.done = true; render(); });
  }

  function loadMore() { if (state.tab === 'home') loadList(); }

  function refresh() {
    state.page = 1; state.list = []; state.done = false;
    loadHome();
    if (state.tab === 'home') loadList();
    if (state.tab === 'rank') loadRank();
    if (state.tab === 'news') loadNews();
    if (state.tab === 'me') loadMe();
  }

  function loadRank(dim) {
    if (dim) state.dim = dim;
    var d = state.dim || 1;
    state.loading = true; render();
    Promise.all([
      api('/api/v1/growthRecord/rankingCurrent?itemId=&dimension=' + d)['catch'](function () { return null; }),
      api('/api/v1/growthRecord/ranking?current=1&size=20&itemId=&dimension=' + d)['catch'](function () { return null; })
    ]).then(function (r) {
      state.rank = { cur: r[0], list: (r[1] && r[1].records) || [] };
      state.loading = false; render();
      if (featKind === '') {}
    })['catch'](function () { state.loading = false; render(); });
  }

  function loadNews() {
    state.loading = true; render();
    var colCall = state.news && state.news.cols ? Promise.resolve(null) : api('/api/v1/newsColumn/query?current=1&size=20&status=1');
    colCall.then(function (c) {
      var cols = state.news ? state.news.cols : ((c && c.records) || []);
      var q = '/api/v1/news/query?current=1&size=20&status=1' + (state.col ? '&columnId=' + state.col : '');
      return api(q).then(function (d) { return { cols: cols, list: (d && d.records) || [] }; });
    }).then(function (o) {
      state.news = o; state.loading = false; render();
    }).catch(function () { state.loading = false; render(); });
  }

  function loadMe() {
    state.loading = true; render();
    Promise.all([
      api('/api/v1/user/getLogin').catch(function () { return null; }),
      api('/api/v1/score/queryAchievement').catch(function () { return null; }),
      api('/api/v1/message/info/unreadNum').catch(function () { return 0; })
    ]).then(function (r) {
      var u = r[0] || {}, s = r[1] || {};
      state.me = { name: u.name || u.nickName || '未登录', userNo: u.userNo || '', orgName: u.orgName || '',
        orgFullName: u.orgFullName || '', photoUrl: u.photoUrl || '', score: s, unread: r[2] || 0 };
      state.loading = false; render();
    });
  }

  /* ------------------------------------------------ detail */
  function openAct(id) {
    if (!id) return;
    if (!detailEl) {
      detailEl = el('<div class="hz-detail"><div class="bar"><div class="back">‹</div><div style="font-size:14px;font-weight:600" id="hz-dt-title">活动详情</div></div>' +
        '<div class="body" id="hz-dt"></div><div class="hz-buy" id="hz-buy"></div></div>');
      D.body.appendChild(detailEl);
      detailEl.querySelector('.back').onclick = function () { detailEl.classList.remove('on'); };
    }
    var body = D.getElementById('hz-dt'), buy = D.getElementById('hz-buy');
    body.innerHTML = '<div class="hz-empty">加载中…</div>';
    buy.innerHTML = '';
    detailEl.classList.add('on');
    body.scrollTop = 0;
    api('/api/v1/act/info/query/' + id).then(function (a) {
      var cover = (a.imageList && a.imageList[0] && a.imageList[0].viewUrl) || a.picUrl || '';
      var tagHtml = '<span class="hz-chip">' + esc(a.actTypeFullName || a.actTypeName || '') + '</span>' +
        (a.tagNames ? '<span class="hz-chip x">' + esc(a.tagNames) + '</span>' : '');
      var head = (cover ? '<img class="hz-hero" src="' + img(cover) + '">' : '<div class="hz-hero"></div>');
      var html = head + '<div class="hz-dt">' + tagHtml +
        '<h1>' + esc(a.actName) + '</h1>' +
        '<div class="hz-meta"><u>🕘 ' + range(a.tstart, a.tend) + '</u><u>📍 ' + esc(a.address || '') + '</u></div>' +
        '<div class="hz-facts">' +
        '<div class="f"><b>' + (a.signupNum || 0) + '</b><span>已报名</span></div>' +
        '<div class="f"><b>' + (a.signupScale || 0) + '</b><span>名额</span></div>' +
        '<div class="f"><b>' + esc(a.scorePp || 0) + '</b><span>' + esc(a.unitName || '积分') + '</span></div>' +
        '</div>' +
        '<div class="hz-block"><h3>报名信息</h3><p>报名时间：' + range(a.tsignupStart, a.tsignupEnd) +
        '\n报名方式：' + (a.signupMode === 2 ? '审核制（先到先得，需主办方审核）' : '先到先得，自动录取') + '</p></div>' +
        '<div class="hz-block"><h3>活动介绍</h3><p>' + esc(a.intro || '暂无介绍') + '</p></div>' +
        '<div class="hz-block"><h3>主办方</h3><p>' + esc((a.sponsorUnitList && a.sponsorUnitList[0] && a.sponsorUnitList[0].name) || '') +
        '\n负责人：' + esc(a.managerName || '') + '\n' + esc(a.managerOrgFullName || '') + '</p></div>' +
        '</div>';
      body.innerHTML = html;
      var label = a.isSignup ? '已报名' : (a.status === 5 || a.status === 8 ? '活动已结束' : '立即报名');
      buy.innerHTML = '<div class="b gh" id="hz-open-uni">原页面</div><div class="b" id="hz-signup">' + label + '</div>';
      D.getElementById('hz-open-uni').onclick = function () { toUni(); };
      D.getElementById('hz-signup').onclick = function () {
        if (a.isSignup) { toast('已在报名名单中'); return; }
        toUni();
      };
    }).catch(function () { body.innerHTML = '<div class="hz-empty">加载失败，请重试</div>'; });
  }

  function openNews(id) {
    if (!detailEl) openAct('');
    var body = D.getElementById('hz-dt'), buy = D.getElementById('hz-buy');
    buy.innerHTML = '';
    body.innerHTML = '<div class="hz-empty">加载中…</div>';
    detailEl.classList.add('on');
    body.scrollTop = 0;
    api('/api/v1/news/info/' + id).then(function (n) {
      body.innerHTML = '<div class="hz-dt"><h1>' + esc(n.title) + '</h1>' +
        '<div class="hz-meta"><u>' + esc(n.columnName || '') + '</u><u>' + esc(fmt(n.publishTime)) + '</u></div>' +
        '<div class="hz-block" id="hz-news-body"></div></div>';
      var box = D.getElementById('hz-news-body');
      box.innerHTML = n.content || '';
      [].forEach.call(box.querySelectorAll('img'), function (im) { im.style.maxWidth = '100%'; im.style.height = 'auto'; });
      [].forEach.call(box.querySelectorAll('[style]'), function (n2) { n2.style.maxWidth = '100%'; });
    }).catch(function () { body.innerHTML = '<div class="hz-empty">加载失败</div>'; });
  }

  /* ------------------------------------------------ uni bridge */
  function toUni() {
    D.body.classList.remove('hz-on');
    toast('已切回原页面，左上角可返回新界面');
    ensureBackChip();
  }
  function ensureBackChip() {
    if (D.getElementById('hlz-uni-back')) return;
    var b = el('<div id="hlz-uni-back" style="position:fixed;left:10px;bottom:96px;z-index:2147483000;padding:9px 14px;' +
      'border-radius:19px;background:rgba(255,255,255,.94);box-shadow:0 8px 22px rgba(16,38,86,.18);' +
      'font:12px/1 -apple-system,sans-serif;color:#3482ff;display:flex;align-items:center;gap:6px">◍ 新界面</div>');
    b.onclick = function () {
      if (detailEl) detailEl.classList.remove('on');
      D.body.classList.add('hz-on');
      b.remove();
    };
    D.body.appendChild(b);
  }

  function toast(msg) {
    var t = el('<div style="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483647;' +
      'background:rgba(20,28,42,.9);color:#fff;padding:10px 16px;border-radius:12px;font-size:13px">' + esc(msg) + '</div>');
    D.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 1600);
  }

  /* ------------------------------------------------ boot */
  function metrics() {
    var top = 0, bottom = 0;
    try { if (W.plus && plus.navigator && plus.navigator.getStatusbarHeight) top = plus.navigator.getStatusbarHeight() || 0; } catch (e) {}
    if (!top) {
      try {
        var v = W.getComputedStyle(D.documentElement).getPropertyValue('--status-bar-height');
        top = parseFloat(v) || 0;
      } catch (e) {}
    }
    if (!top) top = 44;
    if (top < 30) top = 44;
    try {
      if (W.plus && plus.screen && plus.navigator && plus.navigator.getSafeAreaInsets) {
        var ins = plus.navigator.getSafeAreaInsets();
        bottom = (ins && ins.bottom) || 0;
      }
    } catch (e) {}
    if (!bottom) bottom = 0;
    D.documentElement.style.setProperty('--st', Math.round(top) + 'px');
    D.documentElement.style.setProperty('--sb', Math.round(bottom || 10) + 'px');
  }

  function start() {
    if (D.getElementById('hlz-shell')) return;
    metrics();
    build();
    D.body.classList.add('hz-on');
    armGuard();
    render();
    setTimeout(function () {
      if (!state.home) loadHome();
      else setTimeout(loadList, 400);
    }, 1600);
  }

  function waitAuth() {
    /* 未登录时不接管界面：等业务层把 Authorization 推过来再启动 */
    var iv = setInterval(function () {
      if (AUTH.a) { clearInterval(iv); start(); }
    }, 600);
  }

  if (D.readyState === 'complete' || D.readyState === 'interactive') waitAuth();
  else D.addEventListener('DOMContentLoaded', waitAuth);


  /* ================================================= 四个附加功能 */
  var moreEl, featEl, featBar, featBody, featKind = '';

  function shadowFetch(route) {
    try {
      if (!(W.uni && W.uni.navigateTo)) return false;
      W.uni.navigateTo({ url: route });
      setTimeout(function () {
        try { W.uni.navigateBack({ delta: 1 }); } catch (e) {}
      }, 2600);
      return true;
    } catch (e) { return false; }
  }

  function openSub(kind) {
    if (!featEl) {
      featEl = el('<div class="hz-detail"><div class="bar"><div class="back">‹</div>' +
        '<div style="font-size:14px;font-weight:600" id="hz-feat-t">详情</div></div>' +
        '<div class="body" id="hz-feat-body"></div></div>');
      D.body.appendChild(featEl);
      featEl.querySelector('.back').onclick = function () { featEl.classList.remove('on'); };
    }
    featKind = kind;
    featBar = D.getElementById('hz-feat-t');
    featBody = D.getElementById('hz-feat-body');
    var titles = { acts: '我的活动', scores: '二课分成绩', timetable: '我的课表' };
    featBar.textContent = titles[kind] || '';
    featBody.innerHTML = '<div class="hz-load">加载中…</div>';
    featEl.classList.add('on');
    featBody.scrollTop = 0;
    if (kind === 'acts') subActs();
    else if (kind === 'scores') subScores();
    else subTimetable();
  }

  function subActs() {
    if (state.acts && state.acts.length) {
      var recs = state.acts;
      var h = '<div class="hz-dt">';
      recs.forEach(function (r) {
        h += '<div class="hz-card" style="padding:14px;margin-bottom:8px">' +
          '<div style="font-size:14px;font-weight:600;line-height:1.4">' + esc(r.actName) + '</div>' +
          '<div class="hz-meta"><u>🕘 ' + esc(r.startTime || '') + ' — ' + esc(r.finishTime || '') + '</u></div>' +
          '<div class="hz-meta"><u>' + (r.status === 2 ? '已认证' : '待审核') + '</u></div></div>';
      });
      h += '</div>';
      featBody.innerHTML = h;
      return;
    }
    featBody.innerHTML = '<div class="hz-empty">我的活动需要原页面数据<br><br>' +
      '<span style="color:#3482ff" id="hz-open-uni">打开原页面 ›</span></div>';
    var b = D.getElementById('hz-open-uni');
    if (b) b.onclick = function () { toUniPage('/pages/mine/active/index'); };
  }

  function subScores() {
    var sc = (state.me && state.me.score) || {};
    var items = sc.itemCriteriaList || [];
    if (!items.length) {
      api('/api/v1/score/queryAchievement').then(function (d) {
        state.me = state.me || {}; state.me.score = d || {};
        renderScoresBlock((d || {}).itemCriteriaList || [], d || {});
      })['catch'](function () { featBody.innerHTML = '<div class="hz-empty">加载失败</div>'; });
      return;
    }
    renderScoresBlock(items, sc);
  }

  function renderScoresBlock(items, sc) {
    var h = '<div class="hz-dt"><div class="hz-card" style="padding:14px">' +
      '<div class="hz-elec"><b>' + (sc.yearScore != null ? sc.yearScore : '--') + '</b><span>学年得分 · ' +
      esc(sc.rank || '') + '</span></div></div>';
    items.forEach(function (it) {
      var got = Number(it.itemScore || 0), need = Number(it.minValue || 0);
      var pct = need > 0 ? Math.min(100, Math.round(got / need * 100)) : 100;
      h += '<div class="hz-card" style="padding:12px;margin-top:8px">' +
        '<div style="display:flex;justify-content:space-between;font-size:13.5px;font-weight:600">' +
        '<span>' + esc(it.itemName) + '</span><span style="color:#3482ff">' + got + '</span></div>' +
        '<div style="height:6px;border-radius:3px;background:#eef2f8;margin-top:8px;overflow:hidden">' +
        '<i style="display:block;height:100%;width:' + pct + '%;background:linear-gradient(90deg,#8fb8ff,#3482ff)"></i></div>' +
        '<div style="font-size:11px;color:#98a1ad;margin-top:6px">要求 ' + need + ' 分，已得 ' + got + ' 分</div></div>';
    });
    h += '</div>';
    featBody.innerHTML = h;
  }

  function subTimetable() {
    if (state.tt && state.tt.length) { renderTT(state.tt, state.week || ''); return; }
    featBody.innerHTML = '<div class="hz-empty">课表需要原页面数据<br><br>' +
      '<span style="color:#3482ff" id="hz-open-uni2">打开原页面 ›</span></div>';
    var b = D.getElementById('hz-open-uni2');
    if (b) b.onclick = function () { toUniPage('/pages/course/index'); };
  }

  function renderTT(list, week) {
    var days = ['星期1', '星期2', '星期3', '星期4', '星期5', '星期6', '星期7'];
    var names = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    var h = '<div class="hz-dt"><div class="hz-sub" style="padding:0 4px 10px">' +
      (week ? '第 ' + esc(week) + ' 周' : '') + '</div>';
    days.forEach(function (d, di) {
      var day = list.filter(function (c) { return c.dayOfWeek === d; });
      if (!day.length) return;
      h += '<div class="hz-sec" style="margin:10px 2px 8px"><b>' + names[di] + '</b><span>' + day.length + ' 门</span></div>';
      day.forEach(function (c) {
        h += '<div class="hz-card" style="padding:12px;margin-bottom:8px">' +
          '<div style="display:flex;justify-content:space-between;font-size:14px;font-weight:600">' +
          '<span>' + esc(c.courseName) + '</span><span style="color:#3482ff;font-size:12px">' + esc(c.sections) + ' 节</span></div>' +
          '<div class="hz-meta"><u>📍 ' + esc(c.classroom || '') + '</u><u>👤 ' + esc(c.teacherName || '') + '</u></div></div>';
      });
    });
    h += '</div>';
    featBody.innerHTML = h;
  }

  function openMore() {
    if (!moreEl) {
      moreEl = el('<div class="hz-more"><div class="in">' +
        '<div class="h">更多功能</div>' +
        '<div class="g4">' +
        '<div data-f="scan"><i>⛶</i><b>扫一扫</b></div>' +
        '<div data-f="qr"><i>▦</i><b>二维码</b></div>' +
        '<div data-f="books"><i>▣</i><b>图书系统</b></div>' +
        '<div data-f="elec"><i>⚡</i><b>电费查询</b></div>' +
        '</div></div></div>');
      D.body.appendChild(moreEl);
      moreEl.addEventListener('click', function (e) {
        var it = e.target.closest('[data-f]');
        if (it) { moreEl.classList.remove('on'); openFeature(it.getAttribute('data-f')); }
        else if (e.target === moreEl) moreEl.classList.remove('on');
      });
    }
    moreEl.classList.add('on');
  }

  function openFeature(kind) {
    featKind = kind;
    if (!featEl) {
      featEl = el('<div class="hz-detail"><div class="bar"><div class="back">‹</div>' +
        '<div style="font-size:14px;font-weight:600" id="hz-feat-t">功能</div></div>' +
        '<div class="body" id="hz-feat-body"></div></div>');
      D.body.appendChild(featEl);
      featEl.querySelector('.back').onclick = function () { featEl.classList.remove('on'); };
    }
    featBar = D.getElementById('hz-feat-t');
    featBody = D.getElementById('hz-feat-body');
    var titles = { scan: '扫一扫', qr: '我的二维码', books: '图书馆', elec: '电费查询' };
    featBar.textContent = titles[kind] || '';
    featBody.innerHTML = '';
    featEl.classList.add('on');
    featBody.scrollTop = 0;
    if (kind === 'scan') renderScan();
    else if (kind === 'qr') renderQr();
    else if (kind === 'books') renderBooks();
    else renderElec();
  }

  /* ---------------- 扫一扫 */
  function renderScan() {
    featBody.innerHTML = '<div class="hz-dt">' +
      '<div class="hz-block"><h3>扫码签到</h3><p>扫描活动签到码或工作人员的签到二维码。扫码结果会提交到服务器。</p></div>' +
      '<div class="hz-big" id="hz-scan-go">开始扫码</div>' +
      '<div class="hz-big gh" id="hz-scan-uni" style="display:none">回原页面扫码</div>' +
      '<div id="hz-scan-res"></div></div>';
    D.getElementById('hz-scan-go').onclick = doScan;
    D.getElementById('hz-scan-uni').onclick = function () { toUni(); };
    if (state.lastScan) showScanResult(state.lastScan);
  }

  function doScan() {
    if (!(W.plus && plus.barcode && plus.barcode.scan)) {
      toast('此壳内不支持调相机，点下方按钮回原页面扫码');
      var b = D.getElementById('hz-scan-uni');
      if (b) b.style.display = 'flex';
      return;
    }
    try {
      plus.barcode.scan(function (type, result) {
        state.lastScan = result;
        submitScan(result);
      }, function () { toast('扫码已取消'); }, [plus.barcode.QR, plus.barcode.CODE128]);
    } catch (e) { toast('调起相机失败'); }
  }

  function submitScan(code) {
    var box = D.getElementById('hz-scan-res');
    if (box) box.innerHTML = '<div class="hz-load">提交中…</div>';
    if (/^\d+$/.test(String(code).trim())) {
      showScanResult(code, '识别为学号/用户编号');
      if (W.uni && uni.navigateTo) {
        toUniPage('/pages/common/masterScanStudent/index?userId=' + String(code).trim());
      }
      return;
    }
    locate().then(function (pos) {
      return req('/api/v1/mobile/app/qrcode/scan', {
        method: 'POST',
        body: { qrcodeId: String(code).trim(), longitude: pos.lng, latitude: pos.lat }
      });
    }).then(function (r) {
      var ok = r && (r.code === 200);
      showScanResult(code, ok ? ('签到成功：' + (r.message || '')) : ('失败：' + ((r && r.message) || '未知')));
      if (ok) refresh();
    })['catch'](function (e) {
      showScanResult(code, '提交失败（' + (e && e.message || e) + '）');
    });
  }

  function locate() {
    return new Promise(function (resolve) {
      if (W.plus && plus.geolocation) {
        plus.geolocation.getCurrentPosition(function (p) {
          resolve({ lng: p.coords.longitude, lat: p.coords.latitude });
        }, function () { resolve({ lng: '', lat: '' }); });
      } else resolve({ lng: '', lat: '' });
    });
  }

  function showScanResult(code, msg) {
    var box = D.getElementById('hz-scan-res');
    if (!box) return;
    box.innerHTML = '<div class="hz-block"><h3>扫码结果</h3><p>' + esc(code) + '</p>' +
      (msg ? '<p style="margin-top:8px;color:#3482ff">' + esc(msg) + '</p>' : '') + '</div>';
  }

  /* ---------------- 二维码 */
  function renderQr() {
    featBody.innerHTML = '<div class="hz-dt"><div class="hz-block" style="text-align:center;padding:22px 14px">' +
      '<div id="hz-qr-wrap" style="display:inline-block;padding:12px;border-radius:16px;background:#fff;box-shadow:0 8px 22px rgba(16,38,86,.10)"></div>' +
      '<div id="hz-qr-cap" style="margin-top:14px;font-size:13px;color:#5b6472"></div>' +
      '<div style="margin-top:6px;font-size:11.5px;color:#98a1ad">向工作人员出示，由对方扫码签到</div>' +
      '</div></div>';
    var user = state.me || {};
    var payload = user.userId || '';
    var cap = D.getElementById('hz-qr-cap');
    if (!payload) {
      cap.textContent = '正在获取用户信息…';
      api('/api/v1/user/getLogin').then(function (u) {
        state.me = state.me || {};
        state.me.userId = u.userId;
        state.me.name = state.me.name || u.name;
        state.me.userNo = state.me.userNo || u.userNo;
        state.me.photoUrl = state.me.photoUrl || u.photoUrl;
        state.me.orgName = state.me.orgName || u.orgName;
        state.me.orgFullName = state.me.orgFullName || u.orgFullName;
        if (featKind === 'qr') renderQr();
      })['catch'](function () { cap.textContent = '获取用户信息失败'; });
      return;
    }
    cap.innerHTML = esc(user.name || '') + ' · ' + esc(user.userNo || '');
    try {
      var qr = qrcode(0, 'M');
      qr.addData(payload);
      qr.make();
      var n = qr.getModuleCount(), px = 6, size = n * px;
      var cv = D.createElement('canvas');
      cv.width = size; cv.height = size;
      cv.style.width = '232px'; cv.style.height = '232px';
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#141821';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(c * px, r * px, px, px);
      }
      D.getElementById('hz-qr-wrap').appendChild(cv);
    } catch (e) {
      cap.textContent = '二维码生成失败';
    }
  }

  /* ---------------- 图书馆 */
  function renderBooks() {
    featBody.innerHTML = '<div class="hz-dt">' +
      '<div class="hz-block"><h3>图书馆</h3><p>使用学校图书馆账号一键登录（由后台换取 token），在图书馆系统里查询借阅、续借与座位预约。</p></div>' +
      '<div class="hz-big" id="hz-book-go">打开图书馆</div>' +
      '<div id="hz-book-st" class="hz-load"></div></div>';
    D.getElementById('hz-book-go').onclick = function () {
      var st = D.getElementById('hz-book-st');
      st.textContent = '正在获取登录链接…';
      api('/api/v1/libSys/jump').then(function (url) {
        st.textContent = '已获取，正在打开…';
        try {
          if (W.plus && plus.runtime) plus.runtime.openURL(url);
          else openFrame(url);
        } catch (e) { st.textContent = url; }
      })['catch'](function () { st.textContent = '获取失败，请稍后重试'; });
    };
  }

  /* ---------------- 电费 */
  function renderElec() {
    var room = state.elecRoom || '';
    featBody.innerHTML = '<div class="hz-dt">' +
      '<div class="hz-block"><h3>宿舍电费</h3>' +
      '<div class="hz-row"><input id="hz-room" placeholder="例如 A1-101" value="' + esc(room) + '">' +
      '<div class="hz-mini" id="hz-room-go">查询</div></div>' +
      '<div class="hz-row" style="margin-top:10px"><span style="flex:1;font-size:12.5px;color:#5b6472">实时查询</span>' +
      '<div class="sw" id="hz-rt"><i></i></div></div></div>' +
      '<div id="hz-elec-res"></div></div>';
    var rt = !!state.elecRt;
    var sw = D.getElementById('hz-rt');
    sw.classList.toggle('on', rt);
    sw.onclick = function () { state.elecRt = !state.elecRt; sw.classList.toggle('on', state.elecRt); };
    D.getElementById('hz-room-go').onclick = function () {
      var v = (D.getElementById('hz-room').value || '').trim();
      if (!v) { toast('请输入房间号'); return; }
      state.elecRoom = v;
      queryElec(v);
    };
    if (room) queryElec(room);
    else {
      D.getElementById('hz-elec-res').innerHTML = '';
      loadUsage();
    }
  }

  function queryElec(room) {
    var box = D.getElementById('hz-elec-res');
    box.innerHTML = '<div class="hz-load">查询中…</div>';
    var base = 'http://47.97.83.50/api/getElectricity?room=' + encodeURIComponent(room) + (state.elecRt ? '&isRealTime=1' : '');
    req(base).then(function (d) {
      var o = (d && (d.data || d)) || {};
      if (o.error) {
        box.innerHTML = '<div class="hz-block"><h3>查询结果</h3><p style="color:#d9534f">' + esc(o.error) +
          '</p><p style="margin-top:6px;font-size:11.5px;color:#98a1ad">房间号格式示例：A1-101（楼栋-房间）</p></div>';
        loadUsage();
        return;
      }
      var num = o.remainElectricity != null ? o.remainElectricity : (o.remain != null ? o.remain : '--');
      var html = '<div class="hz-block"><h3>查询结果</h3>' +
        '<div class="hz-elec"><b>' + esc(num) + '</b><span>剩余电量（度）</span></div>' +
        '<p style="margin-top:10px">' +
        (o.lastUpdateTime ? '更新时间：' + esc(o.lastUpdateTime) + '\n' : '') +
        (o.rechargeAmount != null ? '累计充值：' + esc(o.rechargeAmount) + '\n' : '') +
        (o.remainTime ? '预计可用：' + esc(o.remainTime) : '') + '</p></div>';
      box.innerHTML = html;
      loadMonthly(room);
    })['catch'](function () {
      box.innerHTML = '<div class="hz-block"><p>查询失败，请检查房间号或稍后重试。</p></div>';
    });
  }

  function loadUsage() {
    var box = D.getElementById('hz-elec-res');
    if (!box) return;
    req('http://47.97.83.50/api/getUsageRank').then(function (d) {
      var list = (d && d.rankList) || [];
      if (!list.length) return;
      var rows = list.slice(0, 6).map(function (x, i) {
        return '<div class="hz-urank"><b>' + (i + 1) + '</b><span>' + esc(x.roomCode) + '</span><em>' +
          (Math.round(x.usage * 10) / 10) + ' 度</em></div>';
      }).join('');
      box.appendChild(el('<div class="hz-block"><h3>今日用电排行 · ' + esc(d.date || '') + '</h3>' + rows + '</div>'));
    })['catch'](function () {});
    req('http://47.97.83.50/api/getDailyUsage').then(function (d) {
      if (!d || !d.totalElectricityUsage) return;
      box.appendChild(el('<div class="hz-block"><h3>全校用电</h3><div class="hz-elec"><b>' +
        esc(d.totalElectricityUsage) + '</b><span>度 · ' + esc(d.date || '') + '</span></div></div>'));
    })['catch'](function () {});
  }

  function loadMonthly(room) {
    var box = D.getElementById('hz-elec-res');
    req('http://47.97.83.50/api/getMonthlyData?room=' + encodeURIComponent(room)).then(function (d) {
      var arr = Array.isArray(d) ? d : (d && (d.data || d.records)) || [];
      if (!arr.length) return;
      var vals = arr.map(function (x) { return Number(x.balance != null ? x.balance : (x.value || 0)); });
      var max = Math.max.apply(null, vals.concat([1])), min = Math.min.apply(null, vals.concat([0]));
      var bars = arr.map(function (x, i) {
        var v = Number(x.balance != null ? x.balance : (x.value || 0));
        var hgt = Math.max(4, Math.round((v - min) / Math.max(1, max - min) * 90));
        return '<div class="bar"><i style="height:' + hgt + 'px"></i><span>' +
          esc(String(x.date || x.month || '').slice(-5) || (i + 1)) + '</span></div>';
      }).join('');
      var node = el('<div class="hz-block"><h3>近月余额</h3><div class="hz-chart">' + bars + '</div></div>');
      box.appendChild(node);
    })['catch'](function () {});
  }

  function openFrame(url) {
    var f = el('<div class="hz-frame"><div class="bar"><div class="back">\u2039</div>' +
      '<div class="t">图书馆</div></div><iframe src="' + esc(url) + '"></iframe></div>');
    D.body.appendChild(f);
    f.querySelector('.back').onclick = function () { f.remove(); };
  }

  function hasLayer() {
    return !!((featEl && featEl.classList.contains('on')) || (detailEl && detailEl.classList.contains('on')));
  }
  function closeLayers() {
    if (featEl) featEl.classList.remove('on');
    if (detailEl) detailEl.classList.remove('on');
    armGuard();
  }
  W.__HLZ_BACK = function () {
    if (hasLayer()) { closeLayers(); return 'closed'; }
    return 'none';
  };
  W.__HLZ_TOAST = function (m) { try { toast(m); } catch (e) {} };

  /* 历史哨兵（保底） */
  var exitArmed = true;
  function armGuard() {
    try { history.pushState({ hlzGuard: Date.now() }, ''); } catch (e) {}
  }
  W.addEventListener('popstate', function () {
    if (hasLayer()) { closeLayers(); return; }
    armGuard();
  });

  function toUniPage(url) {
    try {
      if (W.uni && uni.navigateTo) {
        closeLayers();
        D.body.classList.remove('hz-on');
        uni.navigateTo({ url: url });
        ensureBackChip();
        return true;
      }
    } catch (e) {}
    toast('请在原页面中操作');
    return false;
  }

  W.__HLZ_SHELL = { start: start, refresh: refresh, state: state };
})();
