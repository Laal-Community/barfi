# Post: composite frames over the stage backgrounds, encode MP4/WebM, build mouth sprite sheets + json.
import os, sys, json, subprocess, numpy as np
from PIL import Image, ImageFilter
W=os.environ.get('RENDER_WORK', os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','work','render'))+'/'; OUT=W+'out/'; os.makedirs(OUT,exist_ok=True)
BG={'light':(255,255,255),'dark':(10,18,32)}
CRF={'mp4':int(os.environ.get('CRF','30')),'webm':int(os.environ.get('WCRF','42'))}
states=sys.argv[1:] or ['idle','listening','thinking','talking']
def comp(state, theme):
    d=f'{W}tmp_{state}_{theme}'; os.makedirs(d,exist_ok=True)
    fs=sorted(f for f in os.listdir(W+'frames/'+state) if f.endswith('.png'))
    for f in fs:
        im=Image.open(f'{W}frames/{state}/{f}').convert('RGBA'); bg=Image.new('RGBA',im.size,BG[theme]+(255,)); bg.alpha_composite(im); bg.convert('RGB').save(f'{d}/{f}')
    return d,len(fs)
for s in states:
    for th in BG:
        d,n=comp(s,th)
        mp4=f'{OUT}barfi-{s}-{th}.mp4'; webm=f'{OUT}barfi-{s}-{th}.webm'
        subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','24','-i',f'{d}/f%04d.png','-c:v','libx264','-preset','veryslow','-crf',str(CRF['mp4']),'-tune','animation',
            '-pix_fmt','yuv420p','-profile:v','main','-g',str(n),'-movflags','+faststart','-an',mp4],check=True)
        subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','24','-i',f'{d}/f%04d.png','-c:v','libvpx-vp9','-crf',str(CRF['webm']),'-b:v','0','-row-mt','1','-g',str(n),'-pix_fmt','yuv420p','-an',webm],check=True)
        print(s,th,n,'mp4',os.path.getsize(mp4),'webm',os.path.getsize(webm),flush=True)
# mouth sprites
if 'talking' in states and os.path.exists(W+'frames/talking_track.json'):
    T=json.load(open(W+'frames/talking_track.json')); N=T['frames']; SH=['PP','FF','DD','aa','E','O']
    load=lambda s,i: np.asarray(Image.open(f'{W}frames/talking_m/{s}/f{i:04d}.png').convert('RGB')).astype(np.float32)
    # union of where any shape differs from the resting mouth (blurred to ignore render noise)
    blur=lambda a: np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32)
    U=np.zeros((T['h'],T['w']),bool)
    for i in range(0,N,3):
        b=blur(load('sil',i))
        for s in SH: U|=np.abs(blur(load(s,i))-b).max(axis=2)>28
    # keep the biggest blob only: drops stray layer bits (a speck on the nose)
    Ud=np.asarray(Image.fromarray((U*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)))>0
    lab=np.zeros(U.shape,int); cur=0; sizes={}
    for sy,sx in zip(*np.where(Ud)):
        if lab[sy,sx]: continue
        cur+=1; st=[(sy,sx)]; lab[sy,sx]=cur; n=0
        while st:
            y,x=st.pop(); n+=1
            for yy,xx in ((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
                if 0<=yy<U.shape[0] and 0<=xx<U.shape[1] and Ud[yy,xx] and not lab[yy,xx]: lab[yy,xx]=cur; st.append((yy,xx))
        sizes[cur]=n
    if sizes: U=U&(lab==max(sizes,key=sizes.get))
    m=Image.fromarray((U*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(4))
    M=np.asarray(m).astype(np.float32)/255; M=np.clip(M*1.6,0,1)
    ys,xs=np.where(M>0.01); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    x0-=x0%2; y0-=y0%2; w=(x1-x0+1)//2*2; h=(y1-y0+1)//2*2
    print('mouth sub-crop',x0,y0,w,h,flush=True)
    A=(M[y0:y0+h,x0:x0+w]*255).astype(np.uint8)
    cols=10; rows=(N+cols-1)//cols
    meta=dict(fps=T['fps'],frames=N,res=T['res'],w=int(w),h=int(h),cols=cols,shapes=SH,xy=[[a+int(x0),b+int(y0)] for a,b in T['xy']],
              visemes=dict(sil=None,PP='PP',FF='FF',TH='DD',DD='DD',kk='DD',CH='FF',SS='FF',nn='DD',RR='DD',aa='aa',E='E',I='E',O='O',U='O'))
    total=0
    for s in SH:
        sheet=Image.new('RGBA',(cols*w,rows*h),(0,0,0,0))
        for i in range(N):
            c=Image.open(f'{W}frames/talking_m/{s}/f{i:04d}.png').convert('RGB').crop((x0,y0,x0+w,y0+h)).convert('RGBA'); c.putalpha(Image.fromarray(A))
            sheet.paste(c,((i%cols)*w,(i//cols)*h))
        p=f'{OUT}barfi-mouth-{s}.webp'; sheet.save(p,'WEBP',quality=int(os.environ.get('MQ','80')),method=6,alpha_quality=60); total+=os.path.getsize(p)
    json.dump(meta,open(OUT+'barfi-mouth.json','w'),separators=(',',':'))
    Image.fromarray(A).save(W+'mouth_mask.png')
    print('mouth sheets',total,flush=True)
