import sys; sys.path.insert(0,'.'); from glb import *
def quat_m(q):
    x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
class Rig:
    def __init__(s,path):
        js,bn=load(path); s.js,s.bn=js,bn
        pr=js['meshes'][0]['primitives'][0]; A=pr['attributes']
        s.P=acc(js,bn,A['POSITION'])[0]; s.J=acc(js,bn,A['JOINTS_0'])[0].astype(int); s.W=acc(js,bn,A['WEIGHTS_0'])[0]
        s.I=acc(js,bn,pr['indices'])[0].reshape(-1,3).astype(int)
        sk=js['skins'][0]; s.joints=sk['joints']; s.IB=acc(js,bn,sk['inverseBindMatrices'])[0].reshape(-1,4,4).transpose(0,2,1)
        s.par={c:i for i,n in enumerate(js['nodes']) for c in n.get('children',[])}
        s.anims={a['name']:a for a in js['animations']}
    def local(s,i,ov):
        n=s.js['nodes'][i]; t=np.array(ov.get((i,'translation'),n.get('translation',[0,0,0]))); r=ov.get((i,'rotation'),n.get('rotation',[0,0,0,1])); sc=np.array(ov.get((i,'scale'),n.get('scale',[1,1,1])))
        M=np.eye(4); M[:3,:3]=quat_m(r)*sc; M[:3,3]=t
        if 'matrix' in n: M=np.array(n['matrix']).reshape(4,4).T
        return M
    def world(s,i,ov,c):
        if i in c: return c[i]
        M=s.local(i,ov); 
        if i in s.par: M=s.world(s.par[i],ov,c)@M
        c[i]=M; return M
    def sample(s,name,t):
        a=s.anims[name]; ov={}
        for ch in a['channels']:
            sm=a['samplers'][ch['sampler']]; T=acc(s.js,s.bn,sm['input'])[0][:,0]; V=acc(s.js,s.bn,sm['output'])[0]
            k=np.searchsorted(T,t); k=min(max(k,1),len(T)-1); f=np.clip((t-T[k-1])/max(T[k]-T[k-1],1e-9),0,1)
            v=V[k-1]*(1-f)+V[k]*f
            if ch['target']['path']=='rotation': v=v/np.linalg.norm(v)
            ov[(ch['target']['node'],ch['target']['path'])]=list(v)
        return ov
    def dur(s,name):
        a=s.anims[name]; return max(acc(s.js,s.bn,sm['input'])[0].max() for sm in a['samplers'])
    def skin(s,ov,W=None,J=None):
        W=s.W if W is None else W; J=s.J if J is None else J
        c={}; Ms=np.array([s.world(j,ov,c)@s.IB[k] for k,j in enumerate(s.joints)])
        # mesh node parent transform ignored (glTF: skinned mesh ignores node transform)
        Ph=np.c_[s.P,np.ones(len(s.P))]
        out=np.zeros((len(s.P),3))
        for k in range(4):
            out+=W[:,k:k+1]*np.einsum('nij,nj->ni',Ms[J[:,k]],Ph)[:,:3]
        return out
