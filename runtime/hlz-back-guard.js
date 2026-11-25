/* service 层：接管系统返回/侧滑，交给自绘层决定，避免直接退出应用 */
;(function () {
  if (typeof plus === 'undefined') return;
  var backCount = 0, timer = null;

  function askView() {
    var res = 'none';
    try {
      var all = plus.webview.all() || [];
      for (var i = 0; i < all.length; i++) {
        try {
          var r = all[i].evalJS('window.__HLZ_BACK?window.__HLZ_BACK():"none"');
          if (r === 'closed') res = 'closed';
        } catch (e) {}
      }
    } catch (e) {}
    return res;
  }

  function install() {
    try {
      if (typeof Vue === 'undefined' || !Vue.mixin) return false;
      Vue.mixin({
        onBackPress: function () {
          var r = askView();
          if (r === 'closed') { backCount = 0; return true; }
          backCount++;
          clearTimeout(timer);
          timer = setTimeout(function () { backCount = 0; }, 2200);
          if (backCount >= 2) {
            backCount = 0;
            try { plus.runtime.quit(); } catch (e) {}
            return true;
          }
          try {
            var all = plus.webview.all() || [];
            for (var i = 0; i < all.length; i++) {
              try { all[i].evalJS('window.__HLZ_TOAST&&window.__HLZ_TOAST("再按一次退出应用")'); } catch (e) {}
            }
          } catch (e) {}
          return true;
        }
      });
      return true;
    } catch (e) { return false; }
  }

  if (!install()) {
    var n = 0;
    var iv = setInterval(function () {
      n++;
      if (install() || n > 200) clearInterval(iv);
    }, 50);
  }
})();
