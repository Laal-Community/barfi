"""Barfi's splash model: the owner-approved rig (art3d/models/barfi-rigged.glb) holding a phone, with two clips.

  splash_notice_1  (3.0 s, once)  looks down at the phone, lifts his head and notices you (surprised -> happy),
                                  ear twitch, a little wave with his free (left) paw, back to holding the phone.
  splash_idle_1    (3.0 s, loop)  holds the phone, looks at you, smiles, breathes, blinks (faces), tail swish.

The phone is modelled here: a rounded slab with the Barfi logo on its back (faces the viewer) and a lit screen on
the front (faces Barfi). It rides on a new bone, `Phone`, parented to `mixamorig:RightHand`; both wrists are solved
with IK onto the phone's sides and baked to plain keyframes (no constraints in the GLB).

usage: blender -b --python build_splash.py -- <barfi-rigged.glb> <tex_dir> <out.blend> <out.glb>
Then: gltf-transform optimize (meshopt) -> public/3d/barfi-splash.glb   (see build.sh)
"""
import bpy, bmesh, sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'pipeline', 'blender'))
from common import args, reset, import_glb
from clips import Pose, keys, base_idle, tail_whip, ears, twitch, head, add_loc, Ctx, apply_pose, sin, clamp01
from animlib import P
from mathutils import Vector, Matrix, Euler, Quaternion

FPS = 30
a = args()
SRC, TEX, OUT_BLEND, OUT_GLB = a[0], a[1], a[2], a[3]

reset()
import_glb(SRC)
for o in list(bpy.data.objects):
    if o.name.startswith('Icosphere'):
        bpy.data.objects.remove(o)
rig = bpy.data.objects['Armature']
body = bpy.data.objects['Body']
assert rig.matrix_world == Matrix.Identity(4), rig.matrix_world
if rig.animation_data:
    for tr in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(tr)
    rig.animation_data.action = None
for act in list(bpy.data.actions):
    bpy.data.actions.remove(act)

# ------------------------------------------------------------------ the phone (armature space: x = Barfi's left,
# -y = toward the viewer, z = up). Rest: centred in front of his tummy, top tilted 35 deg toward the viewer so the
# screen faces up at his eyes and the back (logo) faces the camera.
PW, PH, PT, R = 0.104, 0.19, 0.013, 0.016
P0 = Vector((0.0, -0.305, 0.415))
TILT0 = 35.0

def rrect(w, h, r, n=8):
    pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1):
            ang = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(ang), cz + r * math.sin(ang)))
    return pts

def mat(name, color=(1, 1, 1, 1), img=None, emit=0.0, rough=0.4, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if img:
        tex = m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(os.path.abspath(os.path.join(TEX, img)))
        m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        if emit:
            m.node_tree.links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
            bsdf.inputs['Emission Strength'].default_value = emit
    return m

M_BODY = mat('phone_body', (0.93, 0.95, 0.99, 1), rough=0.3)
M_BACK = mat('phone_back', img='phone-back.jpg', rough=0.35)
M_SCREEN = mat('phone_screen', img='phone-screen.jpg', emit=1.0, rough=0.15)
M_LENS = mat('phone_lens', (0.06, 0.08, 0.12, 1), rough=0.1)

me = bpy.data.meshes.new('Phone')
bm = bmesh.new()
uv = bm.loops.layers.uv.new('UVMap')
outline = rrect(PW, PH, R)
back = [bm.verts.new((x, -PT / 2, z)) for x, z in outline]
front = [bm.verts.new((x, PT / 2, z)) for x, z in outline]
fb = bm.faces.new(list(reversed(back)))      # normal -Y (toward the viewer)
ff = bm.faces.new(front)                     # normal +Y (toward Barfi)
fb.material_index = 1; ff.material_index = 2
n = len(outline)
for i in range(n):
    j = (i + 1) % n
    f = bm.faces.new((back[i], back[j], front[j], front[i]))
    f.material_index = 0
bm.normal_update()
for f in bm.faces:
    if f.normal.y < -0.9:      # back: seen from the front, +x is the viewer's right
        for l in f.loops:
            l[uv].uv = ((l.vert.co.x + PW / 2) / PW, (l.vert.co.z + PH / 2) / PH)
    elif f.normal.y > 0.9:     # screen: seen from Barfi's side, +x is his left = the screen's left edge
        for l in f.loops:
            l[uv].uv = ((PW / 2 - l.vert.co.x) / PW, (l.vert.co.z + PH / 2) / PH)
    else:
        for l in f.loops:
            l[uv].uv = (0.5, 0.5)
# camera lens bump on the back, top corner (viewer's left)
lens_c = Vector((-PW / 2 + 0.017, -PT / 2, PH / 2 - 0.019))
ring = [bm.verts.new((lens_c.x + 0.0075 * math.cos(t), lens_c.y - 0.0025, lens_c.z + 0.0075 * math.sin(t))) for t in [k * math.tau / 16 for k in range(16)]]
cap = bm.faces.new(list(reversed(ring)))
cap.material_index = 3
for l in cap.loops: l[uv].uv = (0.5, 0.5)
bm.to_mesh(me); bm.free()
for m_ in (M_BODY, M_BACK, M_SCREEN, M_LENS):
    me.materials.append(m_)
phone = bpy.data.objects.new('Phone', me)
bpy.context.scene.collection.objects.link(phone)
bev = phone.modifiers.new('soft_edges', 'BEVEL'); bev.width = 0.0025; bev.segments = 3; bev.limit_method = 'ANGLE'
bpy.context.view_layer.objects.active = phone
bpy.ops.object.modifier_apply(modifier='soft_edges')
for poly in phone.data.polygons:
    poly.use_smooth = False

def phone_matrix(pos, tilt):
    return Matrix.Translation(pos) @ Euler((math.radians(tilt), 0, 0)).to_matrix().to_4x4()
REST = phone_matrix(P0, TILT0)

# ------------------------------------------------------------------ Phone bone, child of RightHand
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
eb = rig.data.edit_bones.new('Phone')
up = REST.to_3x3() @ Vector((0, 0, 1))
eb.head = P0; eb.tail = P0 + up * 0.06
eb.align_roll(REST.to_3x3() @ Vector((0, -1, 0)))      # bone Z = the side the back faces
eb.parent = rig.data.edit_bones[P + 'RightHand']
eb.use_deform = False
bpy.ops.object.mode_set(mode='OBJECT')
BONE_REST = rig.data.bones['Phone'].matrix_local.copy()

rig.data.pose_position = 'REST'
bpy.context.view_layer.update()
phone.parent = rig; phone.parent_type = 'BONE'; phone.parent_bone = 'Phone'
bpy.context.view_layer.update()
phone.matrix_world = REST
bpy.context.view_layer.update()
rig.data.pose_position = 'POSE'

# ------------------------------------------------------------------ controls: phone, wrists, hand aims, elbow poles
def empty(name):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.rotation_mode = 'QUATERNION'
    return e
E = {k: empty('ctl_' + k) for k in ('phone', 'wristL', 'wristR', 'aimL', 'aimR', 'poleL', 'poleR')}
pbs = rig.pose.bones
c = pbs['Phone'].constraints.new('COPY_TRANSFORMS'); c.target = E['phone']
for s, sg, k in (('Left', 1, 'L'), ('Right', -1, 'R')):
    ik = pbs[P + s + 'ForeArm'].constraints.new('IK')
    ik.target = E['wrist' + k]; ik.chain_count = 2; ik.use_tail = True
    ik.pole_target = E['pole' + k]; ik.pole_angle = math.radians(-90)
    dt = pbs[P + s + 'Hand'].constraints.new('DAMPED_TRACK')
    dt.target = E['aim' + k]; dt.track_axis = 'TRACK_Y'
POLE_ANGLE = float(os.environ.get('POLE', '-90'))
for s in ('Left', 'Right'):
    pbs[P + s + 'ForeArm'].constraints['IK'].pole_angle = math.radians(POLE_ANGLE)

def local_pt(M, x, y, z):
    return M @ Vector((x, y, z))

# grip points in the phone's own frame (x across, y = toward Barfi, z = up the phone)
GRIP_X = PW / 2 + 0.016
def targets(phone_M, side):
    sg = 1 if side == 'L' else -1
    wrist = local_pt(phone_M, sg * GRIP_X, 0.022, -0.028)
    aim = local_pt(phone_M, sg * PW * 0.25, -0.02, -0.004)
    return wrist, aim

# ------------------------------------------------------------------ the clips
def happy_tail(c, p, t, t0):
    tail_whip(c, p, t, [(0, 0), (t0, 0), (t0 + 0.15, 38, 'out'), (t0 + 1.2, 22), (t0 + 1.9, 0)], [(0, 0), (t0 + 0.3, 14), (t0 + 0.9, -12), (t0 + 1.5, 8), (t0 + 1.95, 0)])

def notice(c, t):
    """Reading the phone -> notices you (head snaps up, a little jolt, ears perk) -> happy wave -> holds the phone."""
    p = base_idle(c, t, amp=keys(t, [(0, 0.55), (0.95, 0.55), (1.6, 1.0)]))
    look = keys(t, [(0, 1), (0.8, 1), (1.06, 0, 'back')])
    read = keys(t, [(0, 0), (0.25, 2.5), (0.5, -1.0), (0.8, 1.0)]) * look
    hx = LOOK_DOWN * look + read + keys(t, [(0, 0), (0.85, 0), (1.12, -9, 'out'), (1.6, -3, 'io')])
    hy = keys(t, [(0, 0), (1.15, 0), (1.6, 8, 'io'), (2.4, 8), (3.0, 3, 'io')]) + WAVE_TILT * notice_wave(t)
    hz = keys(t, [(0, -4), (0.8, -4), (1.1, 0, 'out')])
    head(p, x=hx, y=hy, z=hz)
    p.addv('Spine2', x=6 * look); p.addv('Spine1', x=3 * look)
    jolt = keys(t, [(0, 0), (0.85, 0), (1.0, 1, 'out'), (1.4, 0, 'io')])
    add_loc(p, z=0.012 * jolt, y=0.006 * jolt)
    p.addv('Spine', x=-3 * jolt)
    ears(c, p, x=-8 * look + 16 * jolt, out=3 * (1 - look), twitch_l=twitch(t, 1.3, 0.26, -16), twitch_r=twitch(t, 2.35, 0.24, -12))
    happy_tail(c, p, t, 0.95)
    return p

def notice_phone(t):
    lower = keys(t, [(0, 0), (0.85, 0), (1.25, 1, 'io')])
    return phone_matrix(P0 + Vector((0, 0.0, -0.012 * lower)), TILT0 - 5 * lower)

def notice_wave(t):
    return keys(t, [(0, 0), (1.4, 0), (1.72, 1, 'out'), (2.5, 1), (2.95, 0, 'io')])

def idle(c, t):
    p = base_idle(c, t)
    head(p, x=-3, y=3 + 3 * sin(t, 3.0, 0.25) - 3 * sin(0, 3.0, 0.25), z=2 * sin(t, 3.0))
    ears(c, p, twitch_l=twitch(t, 1.4, 0.26, -14))
    return p

def idle_phone(t):
    b = 0.004 * sin(t, 3.0)
    return phone_matrix(P0 + Vector((0, 0, -0.012 + b)), TILT0 - 5)

# The waving (left) wrist. Barfi's arms are short (shoulder to wrist ~0.21) and his head is wide (|x| up to 0.27 at
# cheek height, face front at y ~ -0.32), so the wave lives OUT TO THE SIDE of the cheek, a little forward, paw up and
# turned to the viewer; the head tilts a touch away from it. Checked per frame by tools/wave_probe.py: no part of the
# arm is ever hidden behind the head and it never touches the head or ears.
WAVE_C = Vector([float(v) for v in os.environ.get('WAVE_C', '0.335,-0.17,0.55').split(',')])
WAVE_SWAY = float(os.environ.get('WAVE_SWAY', '0.012'))      # wrist sway (out/in) during the wave, m
WAVE_AIM = Vector([float(v) for v in os.environ.get('WAVE_AIM', '0.04,-0.05,0.1').split(',')])   # paw points up/out/forward
WAVE_TILT = float(os.environ.get('WAVE_TILT', '-6'))         # head roll away from the waving paw while it is up, deg
LOOK_DOWN = float(os.environ.get('LOOK_DOWN', '14'))   # head pitch while reading the phone; more and his chin meets his paw, deg
CLIPS = {
    'splash_notice_1': (notice, notice_phone, notice_wave, 3.0, False),
    'splash_idle_1': (idle, idle_phone, lambda t: 0.0, 3.0, True),
}

def key_empty(e, M, f):
    e.matrix_world = M
    e.keyframe_insert('location', frame=f); e.keyframe_insert('rotation_quaternion', frame=f)

ctx = Ctx(rig)
ad = rig.animation_data or rig.animation_data_create()
scene = bpy.context.scene; scene.render.fps = FPS
done = []
for name, (fn, phone_fn, wave_fn, dur, loop) in CLIPS.items():
    act = bpy.data.actions.new(name); act.use_fake_user = True
    ad.action = act
    for e in E.values():
        if e.animation_data and e.animation_data.action:
            old = e.animation_data.action; e.animation_data.action = None; bpy.data.actions.remove(old)
    nfr = int(round(dur * FPS))
    for f in range(nfr + 1):
        t = 0.0 if (loop and f == nfr) else f / FPS
        apply_pose(ctx, fn(ctx, t))
        for pbn in rig.pose.bones:
            pbn.keyframe_insert('rotation_quaternion', frame=f)
            if pbn.name == P + 'Hips':
                pbn.keyframe_insert('location', frame=f); pbn.keyframe_insert('scale', frame=f)
        PM = phone_fn(t)
        key_empty(E['phone'], PM @ REST.inverted() @ BONE_REST, f)
        w = wave_fn(t)
        for k, sg in (('L', 1), ('R', -1)):
            wr, aim = targets(PM, k)
            if k == 'L' and w > 0:
                sway = math.sin(math.tau * (t - 1.72) / 0.42) * clamp01((t - 1.6) / 0.15)
                # sway only outward of the rest point, so the paw never swings in toward the cheek
                wc = WAVE_C + Vector((WAVE_SWAY * (0.5 + 0.5 * sway), 0, 0.004 * sway))
                # going up and coming down, the paw travels out to the side first (an arc), never across the face
                arc = math.sin(math.pi * clamp01(w)) * 0.05
                wr = wr.lerp(wc, w) + Vector((arc, -0.3 * arc, 0))
                aim = aim.lerp(wc + WAVE_AIM + Vector((0.035 * sway, 0, 0)), w)
            key_empty(E['wrist' + k], Matrix.Translation(wr), f)
            key_empty(E['aim' + k], Matrix.Translation(aim), f)
            key_empty(E['pole' + k], Matrix.Translation(Vector((sg * 0.42, 0.12, 0.26))), f)
    scene.frame_start = 0; scene.frame_end = nfr
    bpy.context.view_layer.objects.active = rig
    for o in bpy.context.selected_objects: o.select_set(False)
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.nla.bake(frame_start=0, frame_end=nfr, step=1, only_selected=False, visual_keying=True,
                     clear_constraints=False, use_current_action=True, bake_types={'POSE'})
    bpy.ops.object.mode_set(mode='OBJECT')
    act = ad.action
    for fc in act.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
    ad.action = None
    tr = ad.nla_tracks.new(); tr.name = name
    st = tr.strips.new(name, 0, act); st.name = name; tr.mute = True
    done.append((name, nfr))
    print('CLIP', name, nfr)

# constraints and controls are baked in: remove them
for pbn in rig.pose.bones:
    for cns in list(pbn.constraints): pbn.constraints.remove(cns)
for e in E.values():
    if e.animation_data and e.animation_data.action:
        bpy.data.actions.remove(e.animation_data.action)
    bpy.data.objects.remove(e)
for pbn in rig.pose.bones:
    pbn.rotation_quaternion = Quaternion(); pbn.location = (0, 0, 0); pbn.scale = (1, 1, 1)

bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
print('SAVED', OUT_BLEND)

# ------------------------------------------------------------------ export
for img in bpy.data.images:
    if img.size[0] > 1024: img.scale(1024, 1024)
for tr in ad.nla_tracks: tr.mute = False
ad.action = None
bpy.ops.export_scene.gltf(
    filepath=OUT_GLB, export_format='GLB', use_selection=False,
    export_yup=True, export_apply=False, export_cameras=False, export_lights=False,
    export_skins=True, export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=True,
    export_anim_single_armature=True, export_reset_pose_bones=True,
    export_def_bones=False, export_leaf_bone=False, export_influence_nb=4, export_all_influences=False,
    export_image_format='JPEG', export_jpeg_quality=86, export_materials='EXPORT',
    export_texcoords=True, export_normals=True, export_tangents=False)
print('EXPORTED', OUT_GLB, os.path.getsize(OUT_GLB))
