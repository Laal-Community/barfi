"""Quick Cycles stills of a splash clip from the front (and a 3/4 view) to check the pose before the web preview.
usage: blender -b out/barfi-splash.blend --python render_check.py -- <clip> <out_prefix> <frame,frame,...> [view=front|q|side] [px=360]"""
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
clip, prefix, frames = a[0], a[1], [int(x) for x in a[2].split(',')]
view = a[3] if len(a) > 3 else 'front'; px = int(a[4]) if len(a) > 4 else 360
sc = bpy.context.scene
rig = bpy.data.objects['Armature']
for tr in rig.animation_data.nla_tracks: tr.mute = True
rig.animation_data.action = bpy.data.actions[clip]
sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.use_denoising = False
sc.render.resolution_x = px; sc.render.resolution_y = int(px * 1.25); sc.render.film_transparent = False
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.85, 0.9, 1.0, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.2
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 70
aim = Vector((0, -0.1, 0.52))
d = {'front': Vector((0, -3.0, 0.62)), 'q': Vector((1.6, -2.5, 0.8)), 'side': Vector((3.0, -0.2, 0.6))}[view]
cam.location = aim + (d - aim)
cam.rotation_euler = (aim - cam.location).to_track_quat('-Z', 'Y').to_euler()
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
sun.data.energy = 3; sun.rotation_euler = (math.radians(50), 0, math.radians(-30))
for f in frames:
    sc.frame_set(f)
    sc.render.filepath = f'{prefix}_{clip}_{view}_{f:03d}.png'
    bpy.ops.render.render(write_still=True)
print('DONE')
