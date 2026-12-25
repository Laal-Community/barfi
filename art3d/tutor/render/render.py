# usage: blender -b --python render.py -- <state> [samples]
import sys, os, json, time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from renderlib import *
from bpy_extras.object_utils import world_to_camera_view
state=args()[0]; samples=int(args()[1]) if len(args())>1 else 24
RES=480
def E(ax,a): return Euler((a if ax=='X' else 0,a if ax=='Y' else 0,a if ax=='Z' else 0)).to_quaternion()
H='mixamorig:Head'
STATES={
 'idle':      dict(clip='idle_1', face='smile', offs=[], blinks=[40]),
 'listening': dict(clip='idle_2', face='neutral', offs=[(H,'Z',-0.12),(H,'X',0.06),('mixamorig:LeftEar','X',0.4),('mixamorig:RightEar','X',0.4)], blinks=[28,74]),
 'thinking':  dict(clip='think_1', face='neutral', offs=[('mixamorig:LeftArm','Z',0.75),('mixamorig:LeftForeArm','Z',0.5),(H,'X',-0.1),(H,'Y',0.16),(H,'Z',0.05)], blinks=[52]),
 'talking':   dict(clip='encourage_3', face='smile', offs=[], blinks=[34]),
}
SHAPES=['PP','FF','DD','aa','E','O']
S=STATES[state]
sc,arm,body,mat,texn,bsdf=setup(RES, samples)
sc.render.use_persistent_data=True; sc.cycles.seed=7
cam,aim,tall,headH=frame_camera(sc,arm,body); lights(sc,aim,tall)
act=use_action(arm,S['clip']).copy(); arm.animation_data.action=act
for b,ax,ang in S['offs']: offset_bone(act,b,E(ax,ang))
L=act.frame_range[1]; N=int(round(L))
LOOPFIX=int(os.environ.get('LOOPFIX','0')); FROM=int(os.environ.get('FROM','0'))
if LOOPFIX:
    # the clip doesn't end on its first pose: ease the last LOOPFIX frames into it so the loop has no jump
    for fc in act.fcurves:
        v0=fc.evaluate(0); vL=fc.evaluate(L); d=v0-vL
        if abs(d)<1e-6: continue
        for k in fc.keyframe_points:
            t=k.co[0]
            if t>L-LOOPFIX:
                x=min(1,(t-(L-LOOPFIX))/LOOPFIX); w=x*x*(3-2*x)
                k.co[1]+=d*w; k.handle_left[1]+=d*w; k.handle_right[1]+=d*w
        fc.update()
def at(i):
    t=i*L/N; f=int(t); sc.frame_set(f, subframe=t-f)
# loop seam + clipping report over every frame
P=clip_prep(body); clipped=[]
for i in range(N):
    at(i); r=clip_frame(sc,body,P,sc.frame_current)  # note: clip_frame re-sets integer frame
    if r['headL']+r['headR']+r['torsoL']+r['torsoR']>3: clipped.append((i,r))
def pose(i):
    at(i); return [arm.pose.bones[b].matrix.copy() for b in ('mixamorig:Head','mixamorig:LeftHand','mixamorig:RightHand')]
p0=pose(0); pL=pose(N)
seam=max((a.translation-b.translation).length for a,b in zip(p0,pL))
print("REPORT",state,S['clip'],"N",N,"L",L,"clipped",len(clipped),clipped[:5],"seam_m",round(seam,5),flush=True)
out=W+'frames/'+state; os.makedirs(out,exist_ok=True)
blink=set(); [blink.update({b,b+1,b+2}) for b in S['blinks']]
# mouth track (talking only)
track=None
if state=='talking':
    lay=json.load(open(os.path.join(REPO,'src/tutor/stage/barfiFaceLayers.json')))['mouth']['rects']
    me=body.data; uv=me.uv_layers.active.data
    cand=set()
    for poly in me.polygons:
        for li in poly.loop_indices:
            u,v=uv[li].uv; x=u*1024; y=(1-v)*1024   # blender flips V on import
            if any(r['atlas'][0]<=x<r['atlas'][2] and r['atlas'][1]<=y<r['atlas'][3] for r in lay): cand.add(me.loops[li].vertex_index)
    at(0); dg=bpy.context.evaluated_depsgraph_get(); ev=body.evaluated_get(dg); em=ev.to_mesh()
    camdir=(Vector(aim)-cam.location).normalized()
    nw=ev.matrix_world.to_3x3()
    front=[i for i in cand if (nw@em.vertices[i].normal).dot(camdir)< -0.5]
    ev.to_mesh_clear()
    print("MOUTHVERTS",len(cand),len(front),flush=True)
    pts=[]
    for i in range(N):
        at(i); dg=bpy.context.evaluated_depsgraph_get(); ev=body.evaluated_get(dg); em=ev.to_mesh()
        ps=[world_to_camera_view(sc,cam,ev.matrix_world@em.vertices[k].co) for k in front]; ev.to_mesh_clear()
        xs=[p.x*RES for p in ps]; ys=[(1-p.y)*RES for p in ps]
        pts.append((sum(xs)/len(xs),sum(ys)/len(ys),min(xs),max(xs),min(ys),max(ys)))
    hw=max(max(p[0]-p[2],p[3]-p[0]) for p in pts); hh=max(max(p[1]-p[4],p[5]-p[1]) for p in pts)
    print("MOUTHEXT",hw,hh,flush=True)
    CW=int(min(160,max(96,2*hw*0.62+24)))//8*8; CH=int(min(112,max(56,2*hh*0.62+26)))//8*8
    track=dict(fps=24,frames=N,res=RES,w=CW,h=CH,xy=[])
    for p in pts:
        x0=int(round(p[0]-CW/2)); y0=int(round(p[1]-CH/2+CH*0.08))
        track['xy'].append([x0,y0])
for i in range(FROM,N):
    at(i); t=time.time()
    set_face(texn, S['face']+('_blink' if i in blink else ''))
    sc.render.use_border=False; sc.render.use_crop_to_border=False
    sc.render.filepath=f'{out}/f{i:04d}.png'; bpy.ops.render.render(write_still=True)
    if track:
        x0,y0=track['xy'][i]
        sc.render.use_border=True; sc.render.use_crop_to_border=True
        sc.render.border_min_x=x0/RES; sc.render.border_max_x=(x0+track['w'])/RES
        sc.render.border_max_y=1-y0/RES; sc.render.border_min_y=1-(y0+track['h'])/RES
        for s in ['sil']+SHAPES:
            os.makedirs(f'{out}_m/{s}',exist_ok=True)
            set_face(texn,'smile_m_'+s); sc.render.filepath=f'{out}_m/{s}/f{i:04d}.png'; bpy.ops.render.render(write_still=True)
    print("F",state,i,round(time.time()-t,1),flush=True)
if track: json.dump(track,open(W+'frames/talking_track.json','w'))
print("DONE",state,flush=True)
