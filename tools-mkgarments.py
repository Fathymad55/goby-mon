import bpy, bmesh, math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/tmp/man_dense_lite.glb')
objs=list(bpy.data.objects)
arm=[o for o in objs if o.type=='ARMATURE'][0]
body=[o for o in objs if o.type=='MESH'][0]
print('ARM',arm.name,'BODY',body.name,'verts',len(body.data.vertices),'faces',len(body.data.polygons))
me=body.data
gi={g.index:g.name for g in body.vertex_groups}
dom=[]
for v in me.vertices:
    best=None;bw=-1
    for g in v.groups:
        if g.weight>bw: bw=g.weight; best=g.group
    dom.append(gi.get(best,'') if best is not None else '')
from collections import Counter
print('dominant',Counter(dom).most_common())
if body.data.materials: body.data.materials[0].name='Body'

from mathutils import Vector
BONES=[(b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones]
def inflate(co, off):
    bd=1e18; bp=None
    for h,t in BONES:
        d=t-h; L=d.length_squared or 1e-9
        u=max(0.0,min(1.0,(co-h).dot(d)/L))
        p=h+d*u
        dd=(co-p).length_squared
        if dd<bd: bd=dd; bp=p
    v=co-bp
    if v.length<1e-6: v=Vector((0,0,1))
    return co+v.normalized()*off

def mkmat(name,rgb):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(rgb[0],rgb[1],rgb[2],1)
    b.inputs['Roughness'].default_value=0.82
    if 'Metallic' in b.inputs: b.inputs['Metallic'].default_value=0.0
    return m
SHIRT={'Spine','Spine01','Spine02','LeftShoulder','RightShoulder','LeftArm','RightArm'}
TROUS={'Hips','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg'}
SHOE={'LeftFoot','RightFoot','LeftToeBase','RightToeBase'}
def garment(name,keep,color,thick,groups=None):
    o=body.copy(); o.data=body.data.copy(); o.name=name; o.data.name=name
    bpy.context.collection.objects.link(o)
    bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    kill=[]
    for f in bm.faces:
        c=f.calc_center_median()
        ok=keep(c)
        if ok and groups is not None:
            ok=not any(dom[v.index] in groups for v in f.verts)
        if not ok: kill.append(f)
    bmesh.ops.delete(bm,geom=kill,context='FACES')
    bm.normal_update()
    for v in bm.verts: v.co = v.co + v.normal*thick
    bm.to_mesh(o.data); bm.free()
    o.data.materials.clear(); o.data.materials.append(mkmat(name,color))
    for p in o.data.polygons: p.material_index=0
    print(name,'faces',len(o.data.polygons))
    return o
import math
_zs=[v.co.z for v in me.vertices]; _xs=[v.co.x for v in me.vertices]; _ys=[v.co.y for v in me.vertices]
print('LOCAL bbox x',round(min(_xs),3),round(max(_xs),3),'y',round(min(_ys),3),round(max(_ys),3),'z',round(min(_zs),3),round(max(_zs),3))
isShirt=lambda c: (100<=c.z<=158 and math.hypot(c.x,c.y)<26) or (126<=c.z<=152 and math.hypot(c.x,c.y)<40)
isTrous=lambda c: (13<=c.z<106 and math.hypot(c.x,c.y)<23)
isShoe =lambda c: (c.z<16)
garment('Shirt',isShirt,(0.29,0.48,0.42),4.2,{'neck','Head','head_end','headfront'})
garment('Trousers',isTrous,(0.20,0.22,0.29),4.2,TROUS)
garment('Shoes',isShoe,(0.13,0.11,0.10),1.6,SHOE)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath='/tmp/goby-mon/vendor/models/adult_cast.glb',export_format='GLB',
  export_animations=True,export_animation_mode='ACTIONS',export_skins=True,export_apply=True,use_selection=False)
print('EXPORTED')
