# 把模型从几个角度各渲一张拼成一排看：blender.exe -b --factory-startup --python tools/people3d/turn.py -- <glb> <输出 png> [角度 角度 …] [--head]
import bpy, sys, math, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; head = '--head' in a; flat = '--flat' in a; cell = '--cells' in a; a = [x for x in a if not x.startswith('--')]
src, out = os.path.abspath(a[0]), os.path.abspath(a[1]); angs = [float(x) for x in a[2:]] or [0, 45, 90, 180, 225]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
ms = [o for o in bpy.context.scene.objects if o.type == 'MESH' and len(o.data.materials)]
for o in bpy.context.scene.objects:
    if o.type != 'MESH' or not len(o.data.materials): o.hide_render = True
vs = [o.matrix_world @ v.co for o in ms for v in o.data.vertices]
lo = Vector([min(v[i] for v in vs) for i in range(3)]); hi = Vector([max(v[i] for v in vs) for i in range(3)]); c = (lo + hi) / 2; H = hi.z - lo.z
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sh = sc.display.shading; sh.light = 'FLAT' if flat else 'STUDIO'; sh.color_type = 'TEXTURE'; sc.display.render_aa = '8'
sc.render.resolution_x, sc.render.resolution_y = (420, 700) if not head else (520, 520); sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.color = (.35, .45, .6); sc.render.film_transparent = cell
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = H * 1.06 if not head else H * .27
if head: c.z = hi.z - H * .12
if cell: sc.render.resolution_x, sc.render.resolution_y = 800, 1040; cam.data.ortho_scale = H * 1.04; sc.render.image_settings.color_mode = 'RGBA'   # 人正好 1000 像素高、透明底（sides.py 用）
fs = []
for i, g in enumerate(angs):
    r = math.radians(g); cam.location = c + Vector((math.sin(r) * 5, -math.cos(r) * 5, 0)); cam.rotation_euler = (math.pi / 2, 0, r)
    f = out[:-4] + '_%d.png' % (i if not cell else g); sc.render.filepath = f; bpy.ops.render.render(write_still=True); fs.append(f)
open(out[:-4] + '.lst', 'w').write('\n'.join(fs))
