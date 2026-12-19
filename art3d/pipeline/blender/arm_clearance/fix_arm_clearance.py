"""Arm-vs-torso clearance fix for the Barfi kids' glTF clips: corrects animation keyframes only.
Problem: clips.py was tuned on chibi Barfi; on the kids' wider torsos the arms that come across the body (clap 'turn in',
hug, chin hand, crossed arms) pass through the vest/kameez.
Per flagged clip, side, keyframe: searches a shoulder correction (flexion, horizontal abduction, small abduction about the
chest axes, pivot = shoulder) plus an elbow 'turn-out' (forearm yaw about the chest's vertical axis, pivot = elbow) that
keeps the hand as close as possible to where the clip put it while:
  - hand + forearm verts in front of the chest/belly (|angle|<50 deg, rest-space y>=0.40) stay >= FRONT outside the torso,
  - distal upper-arm verts in front stay >= UPF outside, every hand/arm vert no deeper than SIDE (idle's hanging-arm brush),
  - clap / cheer / celebrate: hands and forearms stay on their own side of the midline (>= XMIN), so the palms meet in
    front of the chest instead of the forearms crossing through each other and the chest.
Torso surface = radial profile of skinned torso verts (hm2.py). Angles are dilated + smoothed over +-DIL keys.
Only <Side>Arm / <Side>ForeArm rotation keyframe values change (same accessors, same byte layout).
usage: python3 fix_arm_clearance.py in.glb out.glb clip1,clip2|ALL"""
import sys,os,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from pose import *; import clearance as hm2
E=lambda k,d: float(os.environ.get(k,d))
FRONT,SIDE,UPF,XMIN=E('FRONT',0.03),E('SIDE',-0.045),E('UPF',0.005),E('XMIN',0.004); DIL=int(E('DIL',4)); REG,CONT=E('REG',0.0004),E('CONT',0.0008)
SYM=('clap','cheer','celebrate')
def qmul(a,b):
    x1,y1,z1,w1=a; x2,y2,z2,w2=b
    return np.array([w1*x2+x1*w2+y1*z2-z1*y2, w1*y2-x1*z2+y1*w2+z1*x2, w1*z2+x1*y2-y1*x2+z1*w2, w1*w2-x1*x2-y1*y2-z1*z2])
def m2q(m):
    t=np.trace(m)
    if t>0: s=np.sqrt(t+1)*2; q=[(m[2,1]-m[1,2])/s,(m[0,2]-m[2,0])/s,(m[1,0]-m[0,1])/s,s/4]
    elif m[0,0]>m[1,1] and m[0,0]>m[2,2]: s=np.sqrt(1+m[0,0]-m[1,1]-m[2,2])*2; q=[s/4,(m[0,1]+m[1,0])/s,(m[0,2]+m[2,0])/s,(m[2,1]-m[1,2])/s]
    elif m[1,1]>m[2,2]: s=np.sqrt(1+m[1,1]-m[0,0]-m[2,2])*2; q=[(m[0,1]+m[1,0])/s,s/4,(m[1,2]+m[2,1])/s,(m[0,2]-m[2,0])/s]
    else: s=np.sqrt(1+m[2,2]-m[0,0]-m[1,1])*2; q=[(m[0,2]+m[2,0])/s,(m[1,2]+m[2,1])/s,s/4,(m[1,0]-m[0,1])/s]
    q=np.array(q); return q/np.linalg.norm(q)
def Rx(a): c,s=np.cos(a),np.sin(a); return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(a): c,s=np.cos(a),np.sin(a); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def Rz(a): c,s=np.cos(a),np.sin(a); return np.array([[c,-s,0],[s,c,0],[0,0,1]])
def shoulder(sg,f,h,b): return Rz(sg*b)@Ry(sg*h)@Rx(-f)
def elbow(sg,e): return Ry(sg*e)
D=np.radians
def grid(c=None,step=None):
    if c is None:
        return np.array([(f,h,b,e) for f in D(np.arange(0,70,10)) for h in D(np.arange(0,90,10)) for b in D([0,10]) for e in D(np.arange(0,80,20))])
    o=[(c[0]+i*step,c[1]+j*step,c[2]+k*step/2,c[3]+l*step*2) for i in (-1,0,1) for j in (-1,0,1) for k in (-1,0,1) for l in (-1,0,1)]
    o=np.array(o); o=np.maximum(o,0); return np.unique(np.round(o,6),axis=0)
class Fixer:
    def __init__(s,path):
        s.r=r=Rig(path); s.tor,s.sets,s.ref,s.ni,s.names=hm2.setup(r)
        Ms0,_=hm2.mats(r,{}); s.zc=hm2.Prof(hm2.skin_idx(r,Ms0,s.tor)).zc
        s.nid={n:r.joints[i] for n,i in s.ni.items()}; s.chest=s.nid['Spine2']; s.C0=r.world(s.chest,{},{})[:3,:3]
        s.S={}
        for sd in ('Left','Right'):
            h,f,u=s.sets[sd+'Hand'][::2],s.sets[sd+'ForeArm'][::2],s.sets[sd+'UpArm'][::2]
            idx=np.r_[h,f,u]; kind=np.r_[np.zeros(len(h)),np.ones(len(f)),2*np.ones(len(u))]
            up=[s.ni[sd+'Arm']]; lo=[s.ni[n] for n in s.names if n==sd+'ForeArm' or n.startswith(sd+'Hand')]
            s.S[sd]=(idx,kind,up,lo)
    def ctx(s,ov,sd):
        r=s.r; Ms,c=hm2.mats(r,ov); A0=r.world(s.ref,{},{})@np.linalg.inv(c[s.ref])
        T=hm2.skin_idx(r,Ms,s.tor)@A0[:3,:3].T+A0[:3,3]; p=hm2.Prof(T,s.zc)
        idx,kind,up,lo=s.S[sd]; Ph=np.c_[r.P[idx],np.ones(len(idx))]
        Au=np.zeros((len(idx),3)); Al=np.zeros((len(idx),3)); B=np.zeros((len(idx),3)); wu=np.zeros(len(idx)); wl=np.zeros(len(idx))
        for k in range(4):
            j=r.J[idx,k]; w=r.W[idx,k]; v=np.einsum('nij,nj->ni',Ms[j],Ph)[:,:3]*w[:,None]
            iu=np.isin(j,up); il=np.isin(j,lo); Au[iu]+=v[iu]; Al[il]+=v[il]; B[~(iu|il)]+=v[~(iu|il)]; wu+=w*iu; wl+=w*il
        ps=c[s.nid[sd+'Arm']][:3,3]; pe=c[s.nid[sd+'ForeArm']][:3,3]; Cc=c[s.chest][:3,:3]@s.C0.T
        return dict(p=p,A0=A0,Au=Au,Al=Al,B=B,wu=wu,wl=wl,ps=ps,pe=pe,Cc=Cc,kind=kind,sg=1 if sd=='Left' else -1)
    def pos(s,x,G):
        Cc,sg=x['Cc'],x['sg']
        R=np.array([Cc@shoulder(sg,*g[:3])@Cc.T for g in G]); Ee=np.array([Cc@elbow(sg,g[3])@Cc.T for g in G])
        wu,wl,ps,pe=x['wu'][:,None],x['wl'][:,None],x['ps'],x['pe']
        lo=np.einsum('nj,mij->mni',x['Al']-wl*pe,Ee)+wl*pe-wl*ps
        X=np.einsum('mnj,mij->mni',np.einsum('nj->nj',x['Au']-wu*ps)[None]+lo,R)+(wu+wl)*ps+x['B']
        return X@x['A0'][:3,:3].T+x['A0'][:3,3]
    def score(s,x,G,cross,Ht,prev=None):
        X=s.pos(x,G); m,n,_=X.shape; d,fr=x['p'].sd(X.reshape(-1,3)); d=d.reshape(m,n); fr=fr.reshape(m,n); k=x['kind'][None]
        c1=np.where(fr&(k<2),d-FRONT,9.).min(1); c2=np.where(fr&(k==2),d-UPF,9.).min(1); c3=d.min(1)-SIDE
        viol=np.minimum(np.minimum(c1,c2),c3)
        if cross: viol=np.minimum(viol,np.where(k<2,x['sg']*X[...,0]-XMIN,9.).min(1))
        H=X[:,x['kind']==0].mean(1); cost=np.linalg.norm(H-Ht,axis=1)+REG*np.degrees(G).sum(1)+(0 if prev is None else CONT*np.degrees(np.abs(G-prev)).sum(1))
        return viol,cost,H
    def solve(s,ov,sd,cross,prev=None):
        x=s.ctx(ov,sd); G0=np.zeros((1,4)); X0=s.pos(x,G0)[0]; H0=X0[x['kind']==0].mean(0); Ht=H0.copy()
        if cross:  # hands meet at the midline instead of crossing: target the hand centre just on its own side
            med=(x['sg']*X0[x['kind']==0][:,0]).min(); 
            if med<XMIN: Ht[0]+=x['sg']*(XMIN-med)
        v0,_,_=s.score(x,G0,cross,Ht)
        if v0[0]>=0: return G0[0],True,v0[0]
        G=grid() if prev is None else np.r_[grid(),grid(prev,D(5))]
        for step in (None,D(5),D(2.5)):
            if step is not None: G=grid(best,step)
            v,cst,_=s.score(x,G,cross,Ht,prev); ok=v>=0
            best=G[np.where(ok,cst,1e9).argmin()] if ok.any() else G[v.argmax()]
        v,_,_=s.score(x,best[None],cross,Ht); return best,bool(v[0]>=0),float(v[0])
def smooth(v,dil):
    n=len(v); m=np.array([v[max(0,i-1):i+2].max() for i in range(n)])  # 1-key dilation so contact keys keep their full correction
    k=np.exp(-0.5*(np.arange(-dil,dil+1)/(dil/2+1e-9))**2); k/=k.sum()
    pad=np.r_[np.full(dil,m[0]),m,np.full(dil,m[-1])]; return np.maximum(np.convolve(pad,k,'valid'),0)
def chan(r,a,node):
    ch=[c for c in a['channels'] if c['target']['node']==node and c['target']['path']=='rotation'][0]; sm=a['samplers'][ch['sampler']]
    T=acc(r.js,r.bn,sm['input'])[0][:,0]; V,vo,_=acc(r.js,r.bn,sm['output']); return T,V,vo
def fix_clip(F,cl,log):
    r=F.r; a=r.anims[cl]; cross=cl.startswith(SYM); sol={}
    for sd in ('Left','Right'):
        T,_,_=chan(r,a,F.nid[sd+'Arm']); G=np.zeros((len(T),4)); bad=0; prev=None
        for k,t in enumerate(T):
            g,ok,_=F.solve(r.sample(cl,t),sd,cross,prev); G[k]=g; bad+=not ok; prev=g if g.max()>0 else None
        sol[sd]=(T,G,bad)
    if cross and len(sol['Left'][0])==len(sol['Right'][0]):
        m=(sol['Left'][1]+sol['Right'][1])/2; sol={sd:(sol[sd][0],m.copy(),sol[sd][2]) for sd in sol}
    writes=[]; out={}
    for sd in ('Left','Right'):
        T,G,bad=sol[sd]
        if G.max()==0: continue
        G2=np.stack([smooth(G[:,i],DIL) for i in range(4)],1); sg=1 if sd=='Left' else -1
        na,nf=F.nid[sd+'Arm'],F.nid[sd+'ForeArm']; Ta,Va,voa=chan(r,a,na); Tf,Vf,vof=chan(r,a,nf); assert len(Ta)==len(Tf)==len(T)
        NA,NF=Va.copy(),Vf.copy()
        for k,t in enumerate(T):
            if G2[k].max()==0: continue
            ov=r.sample(cl,t); c={}; Wp=r.world(r.par[na],ov,c)[:3,:3]; Wa=r.world(na,ov,c)[:3,:3]; Cc=r.world(F.chest,ov,c)[:3,:3]@F.C0.T
            R=Cc@shoulder(sg,*G2[k,:3])@Cc.T; Ee=Cc@elbow(sg,G2[k,3])@Cc.T
            def orth(M): U,_,Vt=np.linalg.svd(M); return U@Vt
            Wp,Wa=orth(Wp),orth(Wa)
            q=qmul(m2q(Wp.T@R@Wp),Va[k]); q/=np.linalg.norm(q); NA[k]=q if q@Va[k]>=0 else -q
            q=qmul(m2q(Wa.T@Ee@Wa),Vf[k]); q/=np.linalg.norm(q); NF[k]=q if q@Vf[k]>=0 else -q
        writes+=[(voa,NA),(vof,NF)]
        dg=np.degrees(G2.max(0)).round(1)
        out[sd]={'max_deg':{'flex':dg[0],'horiz_abd':dg[1],'abd':dg[2],'elbow_out':dg[3]},'keys_changed':int((G2.max(1)>0).sum()),'keys_unsolved':int(bad),'keys':len(T)}
    for vo,NV in writes: r.bn[vo:vo+NV.nbytes]=NV.astype(np.float32).tobytes()
    log[cl]=out; print(cl,json.dumps(out),flush=True)
if __name__=='__main__':
    F=Fixer(sys.argv[1]); cls=sorted(F.r.anims) if sys.argv[3]=='ALL' else sys.argv[3].split(',')
    log={}
    for cl in cls: fix_clip(F,cl,log)
    save(sys.argv[2],F.r.js,F.r.bn); json.dump(log,open(sys.argv[2]+'.fixlog.json','w'),indent=1)
