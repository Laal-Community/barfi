"""Blender helpers for the pre-rendered tutor Barfi (Cycles, headless). See README.md."""
import sys, math, os
HERE=os.path.dirname(os.path.abspath(__file__))
REPO=os.path.abspath(os.path.join(HERE,'..','..','..'))
W=os.environ.get('RENDER_WORK', os.path.join(HERE,'..','work','render'))+'/'
if os.environ.get('PYLIB'): sys.path.insert(0, os.environ['PYLIB'])   # numpy for Blender's python (glTF importer)
import bpy
from mathutils import Vector, Quaternion, Euler
def args():
    a=sys.argv; return a[a.index('--')+1:] if '--' in a else []
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def import_glb(path):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    new=[o for o in bpy.data.objects if o not in before]; return new,[o for o in new if o.type=='MESH']
def setup(res=480, samples=32):
    reset(); import_glb(W+'barfi-dec.glb')
    for o in list(bpy.data.objects):
        if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
    sc=bpy.context.scene; sc.render.fps=24
    sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=samples; c.use_adaptive_sampling=True; c.adaptive_threshold=0.02
    c.max_bounces=4; c.diffuse_bounces=2; c.glossy_bounces=1; c.transmission_bounces=0; c.transparent_max_bounces=2
    c.use_denoising = getattr(bpy.app.build_options,'cycles_oidn',False) or getattr(bpy.app.build_options,'openimagedenoise',False)
    c.pixel_filter_type='BLACKMAN_HARRIS'; c.filter_width=1.6
    sc.render.film_transparent=True
    sc.render.resolution_x=sc.render.resolution_y=res; sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
    sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=0
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(0.85,0.88,0.95,1); bg.inputs[1].default_value=0.55
    arm=bpy.data.objects['Armature']; body=bpy.data.objects['Body']
    mat=body.active_material
    nt=mat.node_tree; texn=None
    bsdf=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]
    l=bsdf.inputs['Base Color'].links
    if l: texn=l[0].from_node
    if 'Roughness' in bsdf.inputs: pass
    return sc, arm, body, mat, texn, bsdf
_img={}
def set_face(texn, name):
    if name not in _img:
        im=bpy.data.images.load(W+'atlas/'+name+'.png'); im.colorspace_settings.name='sRGB'; _img[name]=im
    texn.image=_img[name]
def lights(sc, center, size):
    def area(name, loc, energy, s, color=(1,1,1)):
        d=bpy.data.lights.new(name,'AREA'); d.energy=energy; d.size=s; d.color=color
        o=bpy.data.objects.new(name,d); sc.collection.objects.link(o); o.location=loc
        dirv=(center-Vector(loc)); o.rotation_euler=dirv.to_track_quat('-Z','Y').to_euler()
    area('key', center+Vector((-1.2,-1.8,1.3))*size, 60*size*size, 1.2*size, (1,0.97,0.92))
    area('fill', center+Vector((1.6,-1.4,0.4))*size, 22*size*size, 1.6*size, (0.92,0.95,1))
    area('rim', center+Vector((0.6,1.6,1.4))*size, 45*size*size, 0.8*size, (1,1,1))
def use_action(arm, name):
    arm.animation_data_create()
    for tr in arm.animation_data.nla_tracks: tr.mute=True
    act=bpy.data.actions[name] if name in bpy.data.actions else bpy.data.actions[name+'_Armature']
    arm.animation_data.action=act; return act
def frame_camera(sc, arm, body):
    """Head-and-shoulders framing like tutorScene.ts (from idle_1 frame 0)."""
    use_action(arm,'idle_1'); sc.frame_set(0)
    dg=bpy.context.evaluated_depsgraph_get(); ev=body.evaluated_get(dg); me=ev.to_mesh()
    vs=[ev.matrix_world@v.co for v in me.vertices]; ev.to_mesh_clear()
    mn=Vector([min(v[i] for v in vs) for i in range(3)]); mx=Vector([max(v[i] for v in vs) for i in range(3)])
    size=mx-mn; center=(mn+mx)/2
    hp=arm.matrix_world@arm.pose.bones['mixamorig:Head'].head
    headH=max(size.z*0.18, mx.z-hp.z)
    top=mx.z+size.z*0.03; bottom=max(mn.z, hp.z-headH*0.42)
    aim=Vector((hp.x,center.y,(top+bottom)/2)); tall=top-bottom; wide=min(size.x, headH*1.9)
    cam=bpy.data.cameras.new('cam'); cam.sensor_fit='VERTICAL'; cam.angle_y=math.radians(28)
    co=bpy.data.objects.new('cam',cam); sc.collection.objects.link(co); sc.camera=co
    need=max(tall,wide)*1.08; dist=need/2/math.tan(math.radians(14))+size.y*0.3
    co.location=(aim.x, aim.y-dist, aim.z-tall*0.03)
    co.rotation_euler=(aim-Vector(co.location)).to_track_quat('-Z','Y').to_euler()
    cam.clip_start=0.01
    return co, aim, tall, headH

# ---- clipping check (hand/forearm vertices inside the head or the torso) ----
def clip_prep(body):
    from mathutils.bvhtree import BVHTree
    gi={g.index:g.name.split(':')[-1] for g in body.vertex_groups}
    dom=[(gi[max(v.groups,key=lambda g:g.weight).group] if v.groups else '') for v in body.data.vertices]
    polys=[list(p.vertices) for p in body.data.polygons]
    sub=lambda S:[p for p in polys if all(dom[i] in S for i in p)]
    return dict(dom=dom, headP=sub({'Head','LeftEar','RightEar'}), torsoP=sub({'Spine','Spine1','Spine2'}),
        L=[i for i,d in enumerate(dom) if d in ('LeftHand','LeftForeArm')], R=[i for i,d in enumerate(dom) if d in ('RightHand','RightForeArm')],
        LH=[i for i,d in enumerate(dom) if d=='LeftHand'], RH=[i for i,d in enumerate(dom) if d=='RightHand'])
def clip_frame(sc, body, P, f, eps=0.004):
    from mathutils.bvhtree import BVHTree
    sc.frame_set(f); dg=bpy.context.evaluated_depsgraph_get(); ev=body.evaluated_get(dg); me=ev.to_mesh()
    co=[ev.matrix_world@v.co for v in me.vertices]; ev.to_mesh_clear()
    hb=BVHTree.FromPolygons(co,P['headP']); tb=BVHTree.FromPolygons(co,P['torsoP'])
    def ins(b,idx):
        k=0
        for i in idx:
            loc,nor,_,d=b.find_nearest(co[i],0.05)
            if loc is not None and (co[i]-loc).dot(nor)<-eps: k+=1
        return k
    return dict(headL=ins(hb,P['L']),headR=ins(hb,P['R']),torsoL=ins(tb,P['LH']),torsoR=ins(tb,P['RH']))
def offset_bone(act, bone, q_off):
    """Multiply a bone's rotation by q_off (bone local) on every key."""
    path=f'pose.bones["{bone}"].rotation_quaternion'
    fc=[act.fcurves.find(path,index=i) for i in range(4)]
    if any(c is None for c in fc): raise RuntimeError('no quat curves '+bone)
    frames=sorted({round(k.co[0],4) for c in fc for k in c.keyframe_points})
    vals={f:Quaternion([c.evaluate(f) for c in fc]) for f in frames}
    for f in frames:
        q=vals[f]@q_off
        for i,c in enumerate(fc): c.keyframe_insert(f, q[i]) if False else None
        for i,c in enumerate(fc):
            for k in c.keyframe_points:
                if abs(k.co[0]-f)<1e-3: k.co[1]=q[i]; k.handle_left[1]=q[i]; k.handle_right[1]=q[i]
    for c in fc: c.update()
