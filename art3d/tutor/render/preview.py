# Offline stand-in for the app: idle -> listening -> thinking -> talking (rendered mouth sprites driven by a viseme
# timeline, as RenderedAvatar does with the live lip sync), with crossfades. Writes ../barfi-tutor-preview.mp4.
import json, os, subprocess, numpy as np
from PIL import Image
W=os.environ.get('RENDER_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work','render'))+'/'; O=W+'out/'; D=W+'tmp_preview'; os.makedirs(D,exist_ok=True)
M=json.load(open(O+'barfi-mouth.json'))
sheets={s:Image.open(O+f'barfi-mouth-{s}.webp').convert('RGBA') for s in M['shapes']}
def frames(state): d=W+f'tmp_{state}_light'; return [d+'/'+f for f in sorted(os.listdir(d))]
F={s:frames(s) for s in ['idle','listening','thinking','talking']}
# "Salam! Chetor asti? Bia gap bezanim." as a rough viseme timeline (seconds, viseme)
tl=[(0,'sil'),(0.1,'SS'),(0.2,'aa'),(0.32,'nn'),(0.4,'aa'),(0.52,'PP'),(0.62,'sil'),(0.8,'CH'),(0.9,'E'),(1.0,'DD'),(1.08,'O'),(1.2,'RR'),(1.3,'aa'),(1.42,'SS'),(1.5,'DD'),(1.58,'I'),(1.7,'sil'),
    (1.9,'PP'),(1.98,'I'),(2.08,'aa'),(2.2,'kk'),(2.28,'aa'),(2.38,'PP'),(2.46,'PP'),(2.52,'E'),(2.6,'SS'),(2.7,'aa'),(2.8,'nn'),(2.88,'I'),(2.98,'PP'),(3.1,'sil')]
def vis(t):
    cur='sil'
    for a,v in tl:
        if t>=a: cur=v
    return cur
seq=[('idle',36),('listening',36),('thinking',36),('talking',84)]
out=[]; prev=None; n=0
for st,cnt in seq:
    for k in range(cnt):
        i=k%len(F[st]); im=Image.open(F[st][i]).convert('RGBA')
        if st=='talking':
            v=vis(k/24); shape=M['visemes'][v]
            if shape:
                c,r=(i%M['cols'])*M['w'],(i//M['cols'])*M['h']
                spr=sheets[shape].crop((c,r,c+M['w'],r+M['h'])); x,y=M['xy'][i]; im.alpha_composite(spr,(x,y))
        if prev is not None and k<6: im=Image.blend(prev,im,(k+1)/7)
        out.append(im); 
    prev=out[-1]
for j,im in enumerate(out): im.convert('RGB').resize((320,320),Image.LANCZOS).save(f'{D}/p{j:04d}.png')
subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','24','-i',D+'/p%04d.png','-c:v','libx264','-crf','26','-preset','slow','-pix_fmt','yuv420p','-movflags','+faststart',W+'barfi-tutor-preview.mp4'],check=True)
# stills: idle, thinking, talking (open mouth)
out[10].convert('RGB').save(W+'preview-idle.png')
out[36+18].convert('RGB').save(W+'preview-listening.png')
out[72+20].convert('RGB').save(W+'preview-thinking.png')
k=[j for j in range(84) if vis(j/24)=='aa'][1]; out[108+k].convert('RGB').save(W+'preview-talking.png')
print('preview frames',len(out))
