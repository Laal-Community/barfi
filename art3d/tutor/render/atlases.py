import json
from PIL import Image
import os
R=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..'))+'/'
W=os.environ.get('RENDER_WORK', R+'art3d/tutor/work/render')+'/'; os.makedirs(W+'atlas',exist_ok=True)
L=json.load(open(R+'src/tutor/stage/barfiFaceLayers.json'))
mouths=Image.open(R+'public/3d/tutor/barfi-mouths.png').convert('RGBA'); eyes=Image.open(R+'public/3d/tutor/barfi-eyes.png').convert('RGBA')
def lay(base, layer, strip, slot):
    out=base.convert('RGBA')
    for r in layer['rects']:
        x0,y0,x1,y1=r['atlas']; sx,sy=r['strip']; sx+=slot*layer['cell']
        cell=strip.crop((sx,sy,sx+x1-x0,sy+y1-y0))
        out.alpha_composite(cell,(x0,y0))
    return out
for face in ['smile','neutral','confused']:
    b=Image.open(R+f'public/3d/faces/barfi-face-{face}.jpg')
    b.convert('RGB').save(W+f'atlas/{face}.png')
    lay(b,L['eyes'],eyes,0).convert('RGB').save(W+f'atlas/{face}_blink.png')
    if face=='smile':
        for i,v in enumerate(L['mouth']['slots']):
            lay(b,L['mouth'],mouths,i).convert('RGB').save(W+f'atlas/smile_m_{v}.png')
print('ok')
