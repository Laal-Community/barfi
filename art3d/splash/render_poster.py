"""The splash's still picture (shown where WebGL can't run, with reduced motion, or while the 3D is still loading):
a Cycles render of the 3D model itself in the splash_idle_1 pose with the grin face, transparent background, framed
exactly like the web scene (src/splash/splashScene.ts: vertical fov 30, camera at (0, CAM_Y, CAM_D) in three.js).
usage: blender -b out/barfi-splash.blend --python render_poster.py -- <face.jpg> <out.png> [width=720]"""
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
face, out = a[0], a[1]; W = int(a[2]) if len(a) > 2 else 720
CAM_Y, CAM_D, FOV = 0.53, 2.35, 30.0          # keep in sync with splashScene.ts
sc = bpy.context.scene
rig = bpy.data.objects['Armature']
for tr in rig.animation_data.nla_tracks: tr.mute = True
rig.animation_data.action = bpy.data.actions['splash_idle_1']
sc.frame_set(0)
# the face: swap the body's base colour for the chosen face texture (same UVs)
img = bpy.data.images.load(face)
for m in bpy.data.objects['Body'].data.materials:
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and n.image.name.startswith('Image_0'):
            n.image = img
sc.render.engine = 'CYCLES'; sc.cycles.samples = 160; sc.cycles.use_denoising = False
sc.render.resolution_x = W; sc.render.resolution_y = int(W * 1.25); sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = (0.93, 0.96, 1.0, 1); bg.inputs['Strength'].default_value = 1.0
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.sensor_fit = 'VERTICAL'; cam.data.angle_y = math.radians(FOV)
cam.location = (0, -CAM_D, CAM_Y); cam.rotation_euler = (math.radians(90), 0, 0)
for name, energy, rot in (('key', 2.6, (50, 0, -35)), ('fill', 0.9, (65, 0, 50))):
    L = bpy.data.objects.new(name, bpy.data.lights.new(name, 'SUN')); sc.collection.objects.link(L)
    L.data.energy = energy; L.rotation_euler = tuple(math.radians(v) for v in rot)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
print('POSTER', out)
