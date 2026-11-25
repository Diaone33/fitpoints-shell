import zipfile, os
SRC='/root/workspace/hlz/build/hlz-1.2.80-patched-signed.apk'
DST='/root/workspace/hlz/ui/build/ui3-unsigned.apk'
W='/root/workspace/hlz/ui/src/assets/apps/__UNI__FA39757/www/'
REPL={
 'assets/apps/__UNI__FA39757/www/app-service.js': W+'app-service.js',
 'assets/apps/__UNI__FA39757/www/app-view.js': W+'app-view.js',
 'assets/apps/__UNI__FA39757/www/__uniappview.html': '/root/workspace/hlz/ui/build/__uniappview.html',
}
ADD={'assets/apps/__UNI__FA39757/www/hlz-glass.js': '/root/workspace/hlz/ui/build/hlz-glass.js'}
zin=zipfile.ZipFile(SRC)
have=set(i.filename for i in zin.infolist())
with zipfile.ZipFile(DST,'w') as zo:
    for info in zin.infolist():
        data=zin.read(info.filename)
        if info.filename in REPL: data=open(REPL[info.filename],'rb').read()
        ni=zipfile.ZipInfo(info.filename, date_time=info.date_time)
        ni.compress_type=info.compress_type; ni.external_attr=info.external_attr
        ni.internal_attr=info.internal_attr; ni.create_system=info.create_system
        ni.comment=info.comment
        zo.writestr(ni, data)
    for name,path in ADD.items():
        if name in have: continue
        ni=zipfile.ZipInfo(name, date_time=(2026,11,25,11,0,0))
        ni.compress_type=zipfile.ZIP_DEFLATED; ni.external_attr=0o644 << 16
        zo.writestr(ni, open(path,'rb').read())
z=zipfile.ZipFile(DST)
print('wrote', DST, os.path.getsize(DST), 'entries', len(z.infolist()), 'test', z.testzip() or 'OK')
print('engine present:', 'hlz-glass.js' in z.namelist())
