import json, struct, numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read(); assert b[:4]==b'glTF'
    off=12; js=None; bin_=None
    while off<len(b):
        L,T=struct.unpack_from('<II',b,off); c=b[off+8:off+8+L]
        if T==0x4E4F534A: js=json.loads(c)
        else: bin_=bytearray(c)
        off+=8+L
    return js,bin_
def acc(js,bn,i):
    a=js['accessors'][i]; bv=js['bufferViews'][a['bufferView']]
    dt=np.dtype(CT[a['componentType']]); n=NC[a['type']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0)
    if st and st!=dt.itemsize*n:
        raw=np.frombuffer(bn,np.uint8,count=st*(a['count']-1)+dt.itemsize*n,offset=o)
        arr=np.lib.stride_tricks.as_strided(raw,(a['count'],dt.itemsize*n),(st,1)).copy().view(dt).reshape(a['count'],n)
    else:
        arr=np.frombuffer(bn,dt,count=a['count']*n,offset=o).reshape(a['count'],n).copy()
    return arr,o,st
def save(p,js,bn):
    j=json.dumps(js,separators=(',',':')).encode(); j+=b' '*((4-len(j)%4)%4)
    bn=bytes(bn); bn+=b'\0'*((4-len(bn)%4)%4)
    out=struct.pack('<III',0x46546C67,2,12+8+len(j)+8+len(bn))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(bn),0x004E4942)+bn
    open(p,'wb').write(out)
