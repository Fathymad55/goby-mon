import bpy, bmesh, math, sys, time
from mathutils import Vector
argv=sys.argv[sys.argv.index('--')+1:]
SRC,DST=argv[0],argv[1]
t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
body=[o for o in bpy.data.objects if o.type=='MESH'][0]
me=body.data
H=max(v.co.z for v in me.vertices)
print('polys',len(me.polygons),'H',round(H,1))
bpy.context.view_layer.objects.active=body; body.select_set(True)
# فصل الراس عن الجسم
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='DESELECT')
bpy.ops.object.mode_set(mode='OBJECT')
for v in me.vertices: v.select = (v.co.z > 0.775*H)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.separate(type='SELECTED')
bpy.ops.object.mode_set(mode='OBJECT')
parts=[o for o in bpy.context.selected_objects if o.type=='MESH']
head=[o for o in parts if o is not body][0]
print('body polys',len(body.data.polygons),'head polys',len(head.data.polygons))
def dec(o,target):
    d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1.0,target/max(1,len(o.data.polygons)))
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier=d.name)
dec(body,15000); dec(head,22000)
print('after body',len(body.data.polygons),'head',len(head.data.polygons))
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); head.select_set(True)
bpy.context.view_layer.objects.active=body
bpy.ops.object.join()
print('joined polys',len(body.data.polygons),'%.1fs'%(time.time()-t0))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=DST,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_skins=True,use_selection=False)
print('DONE')
