# -*- coding: utf-8 -*-
"""Clean card design system (no engine, no transparency tricks).

原则：
  1) 不改任何文字颜色 —— 原设计的白字/深字全部保留，避免对比度事故；
  2) 卡片一律"实白 + 细边 + 柔影"，不做半透明，保证可读；
  3) 只重排：底色、圆角、投影、间距、按钮、控件、底栏；
  4) 玻璃质感只用在"底栏 / 弹层 / 顶部条"这类独立平面上，且是实底+模糊。
"""

R_CARD = "34rpx"     # ≈17dp
R_SHEET = "44rpx"
R_PILL = "999rpx"

WHITE_CARDS = [
    ".activity-li", ".activity-list-li", ".rank-li", ".person-list-li",
    ".history-item-box", ".history-item", ".history-list-item",
    ".query-card", ".result-card", ".summary-section", ".history-section",
    ".section-card", ".scoreCard", ".mine-echart", ".echart-ul",
    ".mine-actions", ".avatar-box", ".personSign", ".commercialBox",
    ".vitalityBox", ".form-wrapper", ".edit-box", ".popupWindow",
    ".bind-dialog", ".year-popup", ".uni-popup-content", ".uni-popup-content1",
    ".popup-content", ".consult-li", ".question-box", ".singleTop",
    ".item-container", ".item-box", ".loading-card", ".monthly-card",
    ".affair-card", ".contact-box", ".relation-item", ".flow-section",
    ".field-control", ".photo-box", ".pwd-retrieve-container",
    ".login-form-content", ".score-appraise", ".status-ul", ".type-ul",
    ".tabs", ".tab-list", ".search-container", ".menu-list",
    ".uni-list-cell", ".list-cell", ".cu-form-group", ".comment-box",
    ".fixedBottom", ".footer", ".footer-actions", ".level-pill",
]

SOFT_PANELS = [".popup-header", ".popup-footer", ".popup-body", ".tabs"]

def _sel(items):
    return ",\n".join("html body " + s for s in items)

def rules():
    out = []
    out.append("""
/* ================= clean design system ================= */
html body{
  --hlz-blue:#3482ff;
  --hlz-blue-2:#6fa8ff;
  --hlz-ink:#1f242c;
  --hlz-ink-2:#5a626d;
  --hlz-ink-3:#8f97a3;
  --hlz-line:rgba(16,38,86,.06);
  --hlz-shadow:0 6rpx 20rpx rgba(16,38,86,.07),0 1rpx 3rpx rgba(16,38,86,.05);
  background:#f4f6fa!important;
  background-image:linear-gradient(180deg,#eef3fb 0%,#f6f8fc 220rpx,#f4f6fa 100%)!important;
  background-attachment:fixed!important;
  color:var(--hlz-ink);
}
uni-page-body,uni-page-wrapper,.uni-page-body,.uni-page-wrapper{background:transparent!important}
""")

    out.append(_sel(WHITE_CARDS) + """{
  background:#ffffff!important;
  background-image:none!important;
  border:none!important;
  border-radius:""" + R_CARD + """!important;
  box-shadow:var(--hlz-shadow)!important;
}
""")

    # 容器内部再套一层白，去掉重复投影，避免"卡中卡"
    out.append("""
html body .activity-li .item-box,html body .activity-li .history-item-box,
html body .activity-li .query-card,html body .activity-li .section-card{
  background:transparent!important;box-shadow:none!important;border-radius:0!important;
}
""")

    out.append("""
/* 分隔线：全部去掉，用留白分层 */
html body uni-view::after{border-color:transparent!important}
html body .list-cell::after,html body .cu-item::after{display:none!important}

/* 按钮 */
html body .cu-btn.bg-blue,html body .un-enter,html body .scanButton{
  background:linear-gradient(160deg,#6fa8ff,#3482ff 65%)!important;
  color:#fff!important;border:none!important;border-radius:""" + R_PILL + """!important;
  box-shadow:0 10rpx 24rpx rgba(52,130,255,.26)!important;
}
html body .cu-btn.bg-green{
  background:linear-gradient(160deg,#7fe0c4,#22b28e 65%)!important;
  color:#fff!important;border:none!important;border-radius:""" + R_PILL + """!important;
  box-shadow:0 10rpx 22rpx rgba(34,178,142,.24)!important;
}
html body .single-btn,html body .saveBtn{
  background:linear-gradient(160deg,#6fa8ff,#3482ff)!important;color:#fff!important;
  border:none!important;border-radius:""" + R_PILL + """!important;
}

/* 选中态：只换底色，不动文字颜色 */
html body .tab-item.active,html body .statusTabItem.active,html body .status-li.on,
html body .checkbox-btn.on{
  background:#eaf2ff!important;border-radius:""" + R_PILL + """!important;
  box-shadow:inset 0 0 0 1rpx rgba(52,130,255,.18)!important;
}
html body .cu-tag{background:rgba(52,130,255,.10)!important;border:none!important;border-radius:10rpx!important}

/* 输入 */
html body .uni-input,html body .input-item,html body input,html body textarea{
  background:#f5f7fb!important;border:none!important;border-radius:24rpx!important;
}
html body .search-container{background:#ffffff!important;border-radius:""" + R_PILL + """!important}

/* 控件 */
html body uni-switch .uni-switch-input{background:rgba(120,140,170,.26)!important;border:none!important}
html body uni-switch .uni-switch-input.uni-switch-input-checked{background:#3482ff!important}
html body .uni-checkbox-input.uni-checkbox-input-checked,
html body .uni-radio-input.uni-radio-input-checked{background:#3482ff!important;border-color:#3482ff!important}

/* 图片 */
html body .img-box,html body .photo-img-wrapper{overflow:hidden!important;border-radius:24rpx!important}
html body .avatar,html body .cu-avatar,html body .cu-avatar1{border-radius:50%!important}

/* 顶部：只改圆角与投影，不动渐变与白字 */
html body .topBoxAPP,html body .topBoxMP{
  border-radius:""" + R_SHEET + """!important;
  box-shadow:0 14rpx 36rpx rgba(16,38,86,.10)!important;
}
html body .mine-container .header-section{
  border-bottom-left-radius:""" + R_SHEET + """!important;
  border-bottom-right-radius:""" + R_SHEET + """!important;
}
html body .menu-avatar{border-radius:""" + R_CARD + """!important}
""")
    return "\n".join(out)


# 底部导航：实底玻璃胶囊（不再依赖画布，永远不会变纯透明）
TABBAR_CSS = (
    '@charset "UTF-8";'
    '.page-total[data-v-18a9abd5]{position:fixed;left:0;bottom:0;width:100%;z-index:99;'
    'padding-bottom:calc(env(safe-area-inset-bottom) / 2)}'
    '.tab-list[data-v-18a9abd5]{display:flex;justify-content:space-around;align-items:center;'
    'width:92%;height:112rpx;padding:8rpx 10rpx;border-radius:56rpx;margin:10rpx auto 14rpx;'
    'text-align:center;'
    'background:rgba(255,255,255,.92)!important;'
    '-webkit-backdrop-filter:blur(24px) saturate(1.6);backdrop-filter:blur(24px) saturate(1.6);'
    'box-shadow:0 12rpx 32rpx rgba(16,38,86,.14),inset 0 1rpx 0 rgba(255,255,255,.9);'
    'border:1rpx solid rgba(16,38,86,.05)}'
    '.tab-list .list[data-v-18a9abd5]{display:flex;flex-direction:column;align-items:center;'
    'justify-content:center;width:20%;height:96rpx}'
    '.tab-list .list uni-image[data-v-18a9abd5]{width:44rpx;height:44rpx;background-color:transparent}'
    '.tab-list .list uni-text[data-v-18a9abd5]{color:#5a626d;font-size:21rpx;margin-top:6rpx}'
    '.tab-list .list .action[data-v-18a9abd5]{color:#3482ff}'
    '.tab-list.tab-list2[data-v-18a9abd5]{display:grid;grid-template-columns:repeat(4,1fr);row-gap:24rpx;'
    'align-items:center;width:88%!important;height:auto;padding:30rpx 16rpx 34rpx;border-radius:48rpx;'
    'margin:auto;text-align:center;background:rgba(255,255,255,.96)!important;'
    '-webkit-backdrop-filter:blur(28px) saturate(1.7);backdrop-filter:blur(28px) saturate(1.7);'
    'box-shadow:0 20rpx 52rpx rgba(16,38,86,.18),inset 0 1rpx 0 rgba(255,255,255,.95)}'
    '.tab-list.tab-list2 .list[data-v-18a9abd5]{display:flex;flex-direction:column;align-items:center;'
    'justify-content:center;width:100%}'
    '.tab-list.tab-list2 .list uni-image[data-v-18a9abd5]{width:52rpx!important;margin-bottom:6rpx}'
    '.tab-list.tab-list2 .list uni-text[data-v-18a9abd5]{color:#2f3441;font-size:22rpx}'
    '.arrow-down[data-v-18a9abd5]{width:0;height:0;border-left:11rpx solid transparent;'
    'border-right:11rpx solid transparent;border-top:20rpx solid rgba(255,255,255,.95);'
    'text-align:center;margin:auto}'
)

if __name__ == "__main__":
    print(len(rules()), "chars")
    print("single quote?", "'" in rules())
