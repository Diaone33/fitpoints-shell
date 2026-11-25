# -*- coding: utf-8 -*-
import io, os, sys, re, json
sys.path.insert(0, os.path.dirname(__file__))
from theme import rules, TABBAR_CSS

W = '/root/workspace/hlz/ui/src/assets/apps/__UNI__FA39757/www'
svc_p = os.path.join(W, 'app-service.js')
view_p = os.path.join(W, 'app-view.js')

svc = open(svc_p, encoding='utf8').read()
view = open(view_p, encoding='utf8').read()
orig_svc, orig_view = svc, view

def rep(txt, old, new, label, count=1):
    n = txt.count(old)
    assert n == count, f'[{label}] expected {count} match, got {n}'
    print(f'OK  {label}  ({n} x {len(old)}B -> {len(new)}B)')
    return txt.replace(old, new)

# ---------------------------------------------------------------- features
OLD_TOP = ('TabBarListTop:[{index:0,name:"\\u6253\\u5361",img:"/static/tabBar/clock_in.png",acImg:"/static/tabBar/clock_in.png"},'
           '{index:1,name:"\\u626b\\u4e00\\u626b",img:"/static/tabBar/sweep.png",acImg:"/static/tabBar/sweep.png"},'
           '{index:2,name:"\\u4e8c\\u7ef4\\u7801",img:"/static/tabBar/code.png",acImg:"/static/tabBar/code.png"},'
           '{index:3,name:"\\u6211\\u7684\\u5238\\u5305",img:"/static/tabBar/packaging.png",acImg:"/static/tabBar/packaging.png"},'
           '{index:4,name:"FIT12345",img:"/static/images/icon-fit12345.png",acImg:"/static/images/icon-fit12345.png"},'
           '{index:5,name:"\\u56fe\\u4e66\\u7cfb\\u7edf",img:"/static/images/icon-book.png",acImg:"/static/images/icon-book.png"},'
           '{index:6,name:"\\u5fc3\\u7406\\u9a7f\\u7ad9",img:"/static/images/icon-psycology.png",acImg:"/static/images/icon-psycology.png"},'
           '{index:7,name:"\\u7535\\u8d39\\u67e5\\u8be2",img:"/static/images/icon-electricity.png",acImg:"/static/images/icon-electricity.png"}]')
NEW_TOP = ('TabBarListTop:[{index:0,name:"\\u626b\\u4e00\\u626b",img:"/static/tabBar/sweep.png",acImg:"/static/tabBar/sweep.png"},'
           '{index:1,name:"\\u4e8c\\u7ef4\\u7801",img:"/static/tabBar/code.png",acImg:"/static/tabBar/code.png"},'
           '{index:2,name:"\\u56fe\\u4e66\\u7cfb\\u7edf",img:"/static/images/icon-book.png",acImg:"/static/images/icon-book.png"},'
           '{index:3,name:"\\u7535\\u8d39\\u67e5\\u8be2",img:"/static/images/icon-electricity.png",acImg:"/static/images/icon-electricity.png"}]')
svc = rep(svc, OLD_TOP, NEW_TOP, 'remove 打卡/券包/FIT12345/心理驿站 from + panel')

i0 = svc.find('onTopTabBar:function(e,s){switch(this.isTopTabBarVisible=!1,this.$refs.popup.close(),s){case 0:')
assert i0 > 0, 'onTopTabBar not found'
i1 = svc.find('case 7:uni.navigateTo({url:"/pages/mine/electricity/index"});break}}', i0)
assert i1 > 0
i1 += len('case 7:uni.navigateTo({url:"/pages/mine/electricity/index"});break}}')
old_switch = svc[i0:i1]
assert 'clockInList' in old_switch and 'myRollBag' in old_switch
new_switch = ('onTopTabBar:function(e,s){switch(this.isTopTabBarVisible=!1,this.$refs.popup.close(),s){'
              'case 0:var a=this;uni.scanCode({success:function(e){a.code.qrcodeId=e.result,'
              '!function(t){return/^\\d+$/.test(t)}(a.code.qrcodeId)?uni.getLocation({type:"gcj02",success:function(t){'
              'a.code.longitude=t.longitude,a.code.latitude=t.latitude,a.qrcodeScanList()},fail:function(e){'
              't("log","err",e," at uni_modules/cc-myTabbar/components/cc-myTabbar/cc-myTabbar.vue:271"),a.qrcodeScanList()}})'
              ':uni.navigateTo({url:"/pages/common/masterScanStudent/index?userId="+a.code.qrcodeId})}});break;'
              'case 1:uni.navigateTo({url:"/pages/common/generatecode/index"});break;'
              'case 2:uni.navigateTo({url:"/pages/mine/books/index"});break;'
              'case 3:uni.navigateTo({url:"/pages/mine/electricity/index"});break}}')
svc = rep(svc, old_switch, new_switch, 'remap + panel handlers to 4 entries')

# ---------------------------------------------------------------- updates
OLD_API = ('e.getAppVersion=function(t){return(0,i.default)({url:"/api/v1/app/version?apipost_id=f84ce9",'
           'method:"post",data:t})}')
NEW_API = 'e.getAppVersion=function(t){return Promise.resolve({code:200,data:null,msg:"ok"})}'
svc = rep(svc, OLD_API, NEW_API, 'disable /app/version request (kills upgrade popup)')

OLD_HOME_ONLOAD = '!1===e||this.appVersionConfig(),this.checkUpdateNotes(),'
svc = rep(svc, OLD_HOME_ONLOAD, '', 'home onLoad: no update check / notes popup')

OLD_NOTES = 'uni.reLaunch({url:"/pages/common/updateNotes?mode=ack"}):e.$tab.reLaunch("/pages/home/index")'
NEW_NOTES = 'uni.reLaunch({url:"/pages/home/index"}):e.$tab.reLaunch("/pages/home/index")'
svc = rep(svc, OLD_NOTES, NEW_NOTES, 'login -> skip update-notes splash (site 1)', count=1)

# second site uses `s.` instead of `e.`
OLD_NOTES2 = 'uni.reLaunch({url:"/pages/common/updateNotes?mode=ack"}):s.$tab.reLaunch("/pages/home/index")'
NEW_NOTES2 = 'uni.reLaunch({url:"/pages/home/index"}):s.$tab.reLaunch("/pages/home/index")'
svc = rep(svc, OLD_NOTES2, NEW_NOTES2, 'login -> skip update-notes splash (site 2)', count=1)

# remaining update-notes splashes (AfterAuth / auto-login / home method)
svc = rep(svc, 'uni.reLaunch({url:"/pages/common/updateNotes?mode=ack"})',
          'uni.reLaunch({url:"/pages/home/index"})', 'after-auth update notes splash -> home', count=2)
svc = rep(svc, 'uni.navigateTo({url:"/pages/common/updateNotes?mode=ack"})',
          'void 0', 'home checkUpdateNotes navigate disabled', count=1)

# ---------------------------------------------------------------- css: tabbar
mark = '.page-total[data-v-18a9abd5]'
p0 = view.find(mark)
assert p0 > 0, 'tabbar css not found'
p1 = view.find("margin:auto}'", p0)
assert p1 > 0
p1 += len("margin:auto}'")
old_tabbar_css = view[p0:p1]
new_tabbar_css = TABBAR_CSS.replace('@charset "UTF-8";', '') + "'" 
view = view[:p0] + new_tabbar_css + view[p1:]
print(f'OK  tabbar css rewritten ({len(old_tabbar_css)}B -> {len(new_tabbar_css)}B)')

# ---------------------------------------------------------------- css: global theme
view = rep(view, 'body{background-color:#f5f6f7}', 'body{background-color:transparent}', 'global body bg -> transparent')

anchor = 'margin-right:30rpx;padding:10rpx 25rpx;color:#79d699;background-color:#ecf9f5;font-size:24rpx;border-radius:40rpx;margin-top:30rpx}"'
assert view.count(anchor) == 1, 'global css tail anchor not unique'
theme_css = rules().replace("'", "")
theme_css = re.sub(r"/\*.*?\*/", " ", theme_css, flags=re.S)
theme_css = re.sub(r"\s*\n\s*", " ", theme_css)
theme_css = re.sub(r"\s{2,}", " ", theme_css).strip()
view = view.replace(anchor, anchor[:-1] + theme_css + '"')
print(f'OK  theme injected into global css ({len(theme_css)}B)')

# hero + mine header palette in global module
view = rep(view,
           '.topBoxAPP{height:440rpx;margin:5rpx 10rpx;background-image:linear-gradient(180deg,#d4e6fe 20%,#d3efbb);border-radius:40rpx}',
           '.topBoxAPP{height:440rpx;margin:5rpx 10rpx;background-image:linear-gradient(150deg,#e3edff 0%,#eef8f1 46%,#f5ecff 100%);border-radius:44rpx}',
           'home hero gradient')
view = rep(view,
           '.topBoxMP{height:530rpx;margin:5rpx 10rpx;background-image:linear-gradient(180deg,#d4e6fe 20%,#edfed6);border-radius:32rpx}',
           '.topBoxMP{height:530rpx;margin:5rpx 10rpx;background-image:linear-gradient(150deg,#e3edff 0%,#eef8f1 46%,#f5ecff 100%);border-radius:44rpx}',
           'commercial hero gradient')

open(svc_p, 'w', encoding='utf8').write(svc)
open(view_p, 'w', encoding='utf8').write(view)
print('service delta', len(svc) - len(orig_svc), 'bytes; view delta', len(view) - len(orig_view), 'bytes')
