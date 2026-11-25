import struct, sys

OLD = "cn.edu.fit.fitpoints"
NEW = "cn.fxck.fit.fitpoints"

def u16(b,o): return struct.unpack_from('<H',b,o)[0]
def u32(b,o): return struct.unpack_from('<I',b,o)[0]

def patch(inp, outp):
    buf = bytearray(open(inp,'rb').read())
    hsize = u16(buf,2); total = u32(buf,4)
    po = 8
    psize = u32(buf,po+4); pcount = u32(buf,po+8)
    pstyles = u32(buf,po+12); pflags = u32(buf,po+16); pstart = u32(buf,po+20)
    assert pstyles == 0
    is_utf8 = bool(pflags & 0x100)
    assert not is_utf8, 'utf16 only'
    offs = [u32(buf, po+28+4*i) for i in range(pcount)]
    data = bytes(buf[po+pstart: po+psize])

    strings = []
    for o in offs:
        p = po + pstart + o
        n = u16(buf,p)
        strings.append(buf[p+2:p+2+n*2].decode('utf-16-le'))

    mapping = {}
    for i,s in enumerate(strings):
        if OLD in s and 'wxapi' not in s:
            mapping[i] = s.replace(OLD, NEW)
    if not mapping:
        print('nothing to patch'); return False

    add = b''
    newoff = {}
    for idx, s in mapping.items():
        newoff[idx] = len(data) + len(add)
        s16 = s.encode('utf-16-le')
        add += struct.pack('<H', len(s)) + s16 + b'\x00\x00'
    while (len(data) + len(add)) % 4:
        add += b'\x00'
    newdata = data + add
    newcount = pcount + len(mapping)
    newstrstart = pstart + 4*len(mapping)
    newsize = newstrstart + len(newdata)

    pool = bytearray()
    pool += struct.pack('<HHI', 0x0001, 28, newsize)
    pool += struct.pack('<IIIII', newcount, 0, pflags, newstrstart, 0)
    for o in offs: pool += struct.pack('<I', o)
    for idx in mapping: pool += struct.pack('<I', newoff[idx])
    pool += newdata
    assert len(pool) == newsize, (len(pool), newsize)

    newindex = {old: pcount + k for k, old in enumerate(mapping.keys())}
    out = bytearray(buf[:po]) + pool
    pos = po + psize
    while pos < total:
        ctype = u16(buf,pos); csize = u32(buf,pos+4)
        chunk = bytearray(buf[pos:pos+csize])
        if ctype == 0x0102:
            astart = u16(chunk,24); acount = u16(chunk,28)
            for i in range(acount):
                a = 16 + astart + i*20
                raw = struct.unpack_from('<i', chunk, a+8)[0]
                ttype = chunk[a+15]; tdata = u32(chunk, a+16)
                if raw in newindex: struct.pack_into('<i', chunk, a+8, newindex[raw])
                if ttype == 0x03 and tdata in newindex: struct.pack_into('<I', chunk, a+16, newindex[tdata])
        out += chunk
        pos += csize
    struct.pack_into('<I', out, 4, len(out))
    open(outp,'wb').write(bytes(out))
    print('patched', len(mapping), 'strings ->', len(out), 'bytes')
    for k,v in mapping.items(): print('  ', strings[k], '->', v)
    return True

if __name__ == '__main__': patch(sys.argv[1], sys.argv[2])
