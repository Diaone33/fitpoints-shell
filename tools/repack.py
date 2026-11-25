#!/usr/bin/env python3
"""重打包：把 www 目录下的改动写回 APK，保持原有条目顺序与压缩方式。

用法:
    python3 repack.py <base.apk> <www_dir> <out.apk> [--app-id __UNI__xxxxxxx]

- 只替换/新增 www 目录里的文件，其余条目原样搬运
- resources.arsc 等 STORED 条目保持未压缩，交由 zipalign 处理对齐
"""
import sys, os, zipfile

def main():
    if len(sys.argv) < 4:
        print(__doc__); return 1
    src, www, dst = sys.argv[1], sys.argv[2].rstrip('/'), sys.argv[3]
    app_id = '__UNI__FA39757'
    if '--app-id' in sys.argv:
        app_id = sys.argv[sys.argv.index('--app-id') + 1]
    prefix = 'assets/apps/%s/www/' % app_id

    repl = {prefix + f: os.path.join(www, f)
            for f in ('app-service.js', 'app-view.js', '__uniappview.html')}
    add = {prefix + f: os.path.join(www, f)
           for f in ('hlz-shell.js', 'hlz-shell.css', 'hlz-qr.js')
           if os.path.exists(os.path.join(www, f))}

    zin = zipfile.ZipFile(src)
    have = set(i.filename for i in zin.infolist())
    with zipfile.ZipFile(dst, 'w') as zo:
        for info in zin.infolist():
            data = zin.read(info.filename)
            if info.filename in repl and os.path.exists(repl[info.filename]):
                data = open(repl[info.filename], 'rb').read()
            ni = zipfile.ZipInfo(info.filename, date_time=info.date_time)
            ni.compress_type = info.compress_type
            ni.external_attr = info.external_attr
            ni.internal_attr = info.internal_attr
            ni.create_system = info.create_system
            ni.comment = info.comment
            zo.writestr(ni, data)
        for name, path in add.items():
            if name in have:
                continue
            ni = zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            ni.compress_type = zipfile.ZIP_DEFLATED
            ni.external_attr = 0o644 << 16
            zo.writestr(ni, open(path, 'rb').read())
    z = zipfile.ZipFile(dst)
    print('wrote', dst, os.path.getsize(dst), 'bytes,', len(z.infolist()), 'entries, test:', z.testzip() or 'OK')
    return 0

if __name__ == '__main__':
    sys.exit(main())
