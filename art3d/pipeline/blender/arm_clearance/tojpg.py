# python3 tojpg.py in.glb out.glb  : re-encode every image as JPEG q88 (Pillow, 4:2:0), max 1024 px
import sys,io,json,struct; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from glb import load, save
from PIL import Image
js,bn=load(sys.argv[1]); new=bytearray(); views=[]
img_views={im['bufferView']:k for k,im in enumerate(js['images'])}
for i,bv in enumerate(js['bufferViews']):
    o=bv.get('byteOffset',0); data=bytes(bn[o:o+bv['byteLength']])
    if i in img_views:
        im=Image.open(io.BytesIO(data)).convert('RGB')
        if max(im.size)>1024: im.thumbnail((1024,1024),Image.LANCZOS)
        b=io.BytesIO(); im.save(b,'JPEG',quality=88); data=b.getvalue(); js['images'][img_views[i]]['mimeType']='image/jpeg'
    while len(new)%4: new.append(0)
    bv['byteOffset']=len(new); bv['byteLength']=len(data); new+=data
js['buffers'][0]['byteLength']=len(new); save(sys.argv[2],js,new)
