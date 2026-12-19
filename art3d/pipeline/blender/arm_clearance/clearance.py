# radial-profile torso clearance. python3 clearance.py model.glb [clips] [sps] [out.json]
# per clip/side: min clearance (m, neg = inside torso) of hand verts and forearm verts vs torso surface (y 0.30..0.70 in rest-space),
# frames where clearance < 0.02 in FRONT half (|angle from +z| < 75deg).
import sys,json; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from pose import *
Y0,Y1,DY,NA=0.30,0.70,0.01,24
YC=0.40  # 'front' = chest/belly zone, above where hanging hands brush the kameez
def setup(r):
    global Y0,Y1,YC
    _c={}; _by={r.js['nodes'][j]['name'].split(':')[-1]:r.world(j,{},_c)[:3,3] for j in r.joints}
    YC=round(float(_by['LeftHand'][1]),3); Y0=round(min(float(_by['Spine'][1])-0.07,YC-0.1),3); Y1=round(float(_by['Neck'][1])-0.02,3)
    UPY=float(_by['LeftForeArm'][1])+0.04
    js=r.js; names=[js['nodes'][j]['name'].split(':')[-1] for j in r.joints]; ni={n:i for i,n in enumerate(names)}
    D=np.zeros((len(r.P),len(names))); np.add.at(D,(np.arange(len(r.P))[:,None].repeat(4,1),r.J),r.W)
    body=[i for n,i in ni.items() if n in ('Hips','Spine','Spine1','Spine2','Neck','LeftUpLeg','RightUpLeg')]
    arm=[i for n,i in ni.items() if any(k in n for k in ('Arm','Hand','Shoulder'))]
    H=r.P[:,1].max()/1.0
    tor=np.where((D[:,body].sum(1)>0.85)&(D[:,arm].sum(1)<0.05))[0]
    sets={}
    for s in ('Left','Right'):
        hs=[ni[n] for n in names if n.startswith(s+'Hand')]
        chain=[ni[s+'Arm'],ni[s+'ForeArm']]+hs; pure=D[:,chain].sum(1)>0.8   # skip skin 'web' verts half-bound to the body
        sets[s+'Hand']=np.where((D[:,hs].sum(1)>0.5)&pure)[0]
        sets[s+'ForeArm']=np.where((D[:,ni[s+'ForeArm']]>0.5)&pure)[0]
        sets[s+'UpArm']=np.where((D[:,ni[s+'Arm']]>0.5)&pure&(r.P[:,1]<UPY))[0]
    # reference bone for torso frame: Spine1 if present
    ref=r.joints[ni['Spine1']] if 'Spine1' in ni else r.joints[ni['Spine']]
    return tor,sets,ref,ni,names
def skin_idx(r,Ms,idx):
    Ph=np.c_[r.P[idx],np.ones(len(idx))]; out=np.zeros((len(idx),3))
    for k in range(4): out+=r.W[idx,k:k+1]*np.einsum('nij,nj->ni',Ms[r.J[idx,k]],Ph)[:,:3]
    return out
def mats(r,ov):
    c={}; Ms=np.array([r.world(j,ov,c)@r.IB[k] for k,j in enumerate(r.joints)]); return Ms,c
class Prof:
    def __init__(s,T,zc=None):
        y=T[:,1]; ok=(y>=Y0)&(y<Y1); T=T[ok]; yb=((T[:,1]-Y0)/DY).astype(int); nb=yb.max()+1
        if zc is None:
            zc=np.zeros(nb); 
            for b in range(nb): m=yb==b; zc[b]=(T[m,2].max()+T[m,2].min())/2 if m.any() else 0
        s.zc=zc; s.nb=len(zc)
        dz=T[:,2]-zc[np.minimum(yb,s.nb-1)]; ang=np.arctan2(T[:,0],dz); ab=((ang+np.pi)/(2*np.pi)*NA).astype(int)%NA
        rr=np.hypot(T[:,0],dz); R=np.zeros((s.nb,NA)); np.maximum.at(R,(np.minimum(yb,s.nb-1),ab),rr)
        for _ in range(2):
            Rn=np.maximum(np.roll(R,1,1),np.roll(R,-1,1)); R=np.where(R==0,Rn,R)
        s.R=R
    def sd(s,X):
        y=X[:,1]; ok=(y>=Y0)&(y<Y0+s.nb*DY); out=np.full(len(X),9.); front=np.zeros(len(X),bool)
        yb=((y[ok]-Y0)/DY).astype(int); dz=X[ok,2]-s.zc[yb]; ang=np.arctan2(X[ok,0],dz); ab=((ang+np.pi)/(2*np.pi)*NA).astype(int)%NA
        out[ok]=np.hypot(X[ok,0],dz)-s.R[yb,ab]; front[ok]=(np.abs(ang)<np.radians(50))&(y[ok]>=YC); return out,front
def to_rest(r,c,ref,X):
    c0={}; M=r.world(ref,c,{}) if False else c[ref]; M0=r.world(ref,{},c0); A=M0@np.linalg.inv(M)
    return X@A[:3,:3].T+A[:3,3]
_zc={}
def frame(r,ov,tor,sets,ref):
    Ms,c=mats(r,ov); T=to_rest(r,c,ref,skin_idx(r,Ms,tor))
    key=id(r)
    if key not in _zc: Ms0,c0=mats(r,{}); _zc[key]=Prof(skin_idx(r,Ms0,tor)).zc
    p=Prof(T,_zc[key]); res={}
    for k,idx in sets.items():
        sd,fr=p.sd(to_rest(r,c,ref,skin_idx(r,Ms,idx))); res[k]=(float(sd.min()),float(sd[fr].min()) if fr.any() else 9.)
    return res
def measure(path,clips=None,sps=15,thr=0.02):
    r=Rig(path); tor,sets,ref,ni,names=setup(r); out={}
    out['_rest']=frame(r,{},tor,sets,ref)
    for cl in (clips or sorted(r.anims)):
        d=r.dur(cl); ts=np.linspace(0,d,max(8,int(round(d*sps))+1)); rec={k:[] for k in sets}
        for t in ts:
            f=frame(r,r.sample(cl,t),tor,sets,ref)
            for k in sets: rec[k].append(f[k])
        o={}
        for k,v in rec.items():
            v=np.array(v); o[k]={'min':round(float(v[:,0].min()),4),'front_min':round(float(v[:,1].min()),4),'t_front_min':round(float(ts[v[:,1].argmin()]),2),
                'front_frames':[round(float(ts[i]),2) for i in np.where(v[:,1]<thr)[0]],'n':len(ts)}
        out[cl]=o
    return out
if __name__=='__main__':
    cl=sys.argv[2].split(',') if len(sys.argv)>2 and sys.argv[2] else None
    sps=float(sys.argv[3]) if len(sys.argv)>3 else 15
    o=measure(sys.argv[1],cl,sps); print('rest',{k:tuple(round(x,3) for x in v) for k,v in o['_rest'].items()})
    for c,v in o.items():
        if c=='_rest': continue
        print(f"{c:13s} "+'  '.join(f"{k[0]}{k[-4:]}:{v[k]['min']:+.3f} fr{v[k]['front_min']:+.3f}@{v[k]['t_front_min']:.2f}({len(v[k]['front_frames'])}/{v[k]['n']})" for k in v),flush=True)
    if len(sys.argv)>4: json.dump(o,open(sys.argv[4],'w'))
