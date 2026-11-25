#!/bin/bash
# 一键：改完 shell 后重新打包（真机调试用）
set -e
SRC=/root/workspace/hlz/shell; DST=/root/workspace/hlz/ui/src/assets/apps/__UNI__FA39757/www
cp -f "$SRC/shell.js" "$DST/hlz-shell.js"; cp -f "$SRC/shell.css" "$DST/hlz-shell.css"
cd /root/workspace/hlz/ui/build
python3 - <<'PY'
import zipfile, os
SRC='/root/workspace/hlz/build/hlz-1.2.80-patched-signed.apk'
DST='/root/workspace/hlz/ui/build/out-unsigned.apk'
W='/root/workspace/hlz/ui/src/assets/apps/__UNI__FA39757/www/'
REPL={'assets/apps/__UNI__FA39757/www/app-service.js':W+'app-service.js',
 'assets/apps/__UNI__FA39757/www/app-view.js':W+'app-view.js',
 'assets/apps/__UNI__FA39757/www/__uniappview.html':W+'__uniappview.html'}
ADD={n:W+os.path.basename(n) for n in ['hlz-shell.js','hlz-shell.css','hlz-qr.js']}
ADD={('assets/apps/__UNI__FA39757/www/'+k):v for k,v in ADD.items()}
zin=zipfile.ZipFile(SRC)
with zipfile.ZipFile(DST,'w') as zo:
    for i in zin.infolist():
        d=zin.read(i.filename)
        if i.filename in REPL: d=open(REPL[i.filename],'rb').read()
        ni=zipfile.ZipInfo(i.filename,date_time=i.date_time); ni.compress_type=i.compress_type
        ni.external_attr=i.external_attr; ni.internal_attr=i.internal_attr
        ni.create_system=i.create_system; ni.comment=i.comment
        zo.writestr(ni,d)
    for n,p in ADD.items():
        ni=zipfile.ZipInfo(n,date_time=(2026,11,25,14,0,0)); ni.compress_type=zipfile.ZIP_DEFLATED
        ni.external_attr=0o644<<16; zo.writestr(ni,open(p,'rb').read())
PY
zipalign -p -f 4 out-unsigned.apk out-aligned.apk
apksigner sign --ks /root/workspace/hlz/build/ks/rsnet.p12 --ks-key-alias rsnet --ks-pass pass:hlz1280 \
  --key-pass pass:hlz1280 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out /sdcard/Download/DSH-Go/自绘-最新.apk out-aligned.apk
cp /sdcard/Download/DSH-Go/自绘-最新.apk /data/local/tmp/hlz.apk 2>/dev/null || true
printf 'pm install -r /data/local/tmp/hlz.apk\nam force-stop cn.edu.fit.fitpoints\nmonkey -p cn.edu.fit.fitpoints -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1\nsleep 9\nscreencap -p /sdcard/Download/shot.png\necho installed+shot\n' | bash ~/rootctl/root-run.sh
