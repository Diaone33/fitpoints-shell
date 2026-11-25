#!/usr/bin/env bash
# 改完 runtime/hlz-shell.{js,css} 后一键：重打包 → 对齐 → 签名 →（可选）装机截图
#
# 用法:
#   BASE_APK=base.apk WWW=src/www OUT=build/signed.apk \
#   KS=my.p12 KS_ALIAS=me KS_PASS=pass ./build_shell.sh
#
# 设置了 ADB=1 时会尝试 adb install + 截图（需要已授权设备）。
set -euo pipefail

BASE_APK=${BASE_APK:?set BASE_APK}
WWW=${WWW:?set WWW}
OUT=${OUT:-build/signed.apk}
APP_ID=${APP_ID:-__UNI__FA39757}
KS=${KS:?set KS}
KS_ALIAS=${KS_ALIAS:?set KS_ALIAS}
KS_PASS=${KS_PASS:?set KS_PASS}
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p build

cp -f "$HERE/../runtime/hlz-shell.js"  "$WWW/hlz-shell.js"
cp -f "$HERE/../runtime/hlz-shell.css" "$WWW/hlz-shell.css"

python3 "$HERE/repack.py" "$BASE_APK" "$WWW" build/unsigned.apk --app-id "$APP_ID"
zipalign -p -f 4 build/unsigned.apk build/aligned.apk
apksigner sign --ks "$KS" --ks-key-alias "$KS_ALIAS" \
  --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT" build/aligned.apk
apksigner verify "$OUT" >/dev/null && echo "signed ok: $OUT"

if [ "${ADB:-0}" = "1" ]; then
  adb install -r "$OUT"
  adb shell monkey -p "$(adb shell pm list packages | grep -o '[a-z.]*fitpoints' | head -1)" \
    -c android.intent.category.LAUNCHER 1 >/dev/null || true
  sleep 8
  adb exec-out screencap -p > build/shot.png && echo "screenshot: build/shot.png"
fi
