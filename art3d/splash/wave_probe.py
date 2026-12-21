"""Checks the waving (left) arm against the head in splash_notice_1, per frame, from the web camera's direction:
`occluded` = arm vertices hidden behind the head or ears as the camera sees them, `min_dist` = closest arm-to-head gap (m).
usage: blender -b <blend> --python wave_probe.py -- [clip] [f0] [f1] [strict]
With `strict`, exits 1 if any frame has the arm behind the head or closer than 2 cm to it (build.sh runs it on the wave)."""
import bpy, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
clip = a[0] if a else 'splash_notice_1'
sc = bpy.context.scene; rig = bpy.data.objects['Armature']; body = bpy.data.objects['Body']
for tr in rig.animation_data.nla_tracks: tr.mute = True
rig.animation_data.action = bpy.data.actions[clip]
f0 = int(a[1]) if len(a) > 1 else 0; f1 = int(a[2]) if len(a) > 2 else int(rig.animation_data.action.frame_range[1])
gi = {g.index: g.name for g in body.vertex_groups}
def dom(v):
    if not v.groups: return ''
    g = max(v.groups, key=lambda g: g.weight); return gi.get(g.group, '')
groups = [dom(v) for v in body.data.vertices]
import collections; print('GROUPS', collections.Counter(groups).most_common(40))
ARM = [i for i, g in enumerate(groups) if g.startswith('mixamorig:Left') and any(k in g for k in ('ForeArm', 'Hand'))]
HEAD = [i for i, g in enumerate(groups) if any(k in g for k in ('Head', 'Ear', 'ear', 'Jaw', 'Eye'))]
print('ARM', len(ARM), 'HEAD', len(HEAD))
cam = Vector((0, -2.35, 0.53))   # web camera in Blender space (three y up -> blender z up; three +z -> blender -y)
C = 0.012
strict = len(a) > 3 and a[3] == 'strict'; bad = []
for f in range(f0, f1 + 1):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
    co = [body.matrix_world @ me.vertices[i].co for i in range(len(me.vertices))]
    ev.to_mesh_clear()
    # perspective projection from the camera onto a plane, depth = distance along view
    def proj(p):
        d = p - cam; return (d.x / d.y, d.z / d.y, d.y)
    grid = {}
    for i in HEAD:
        u, v, dep = proj(co[i]); k = (int(u / C * 2.35), int(v / C * 2.35))
        if dep < grid.get(k, 9): grid[k] = dep
    occl = 0; mind = 9
    hc = [co[i] for i in HEAD]
    for i in ARM:
        u, v, dep = proj(co[i]); k = (int(u / C * 2.35), int(v / C * 2.35))
        if k in grid and dep > grid[k] + 0.004: occl += 1
    for i in ARM[::3]:
        p = co[i]; d = min((p - q).length for q in hc[::4]); mind = min(mind, d)
    hand = rig.matrix_world @ rig.pose.bones['mixamorig:LeftHand'].head
    if occl or mind < 0.02: bad.append(f)
    print('F %3d occluded %4d/%d  min_dist %.3f  hand %.3f %.3f %.3f' % (f, occl, len(ARM), mind, hand.x, hand.y, hand.z))
if strict and bad:
    print('WAVE CHECK FAILED at frames', bad); sys.stdout.flush(); os._exit(1)
print('WAVE CHECK', 'ok' if not bad else 'issues at %s' % bad)
