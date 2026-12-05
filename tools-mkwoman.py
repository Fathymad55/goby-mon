import bpy, bmesh, math, time
t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/tmp/woman_lite.glb')
body=[o for o in bpy.data.objects if o.type=='MESH'][0]
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
me=body.data
gi={g.index:g.name for g in body.vertex_groups}
dom=[]
for v in me.vertices:
    best=None;bw=-1
    for g in v.groups:
        if g.weight>bw: bw=g.weight; best=g.group
    dom.append(gi.get(best,'') if best is not None else '')
H=max(v.co.z for v in me.vertices); print('H',round(H,1),'polys',len(me.polygons))
if me.materials: me.materials[0].name='Body'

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
    b.inputs['Roughness'].default_value=0.85
    if 'Metallic' in b.inputs: b.inputs['Metallic'].default_value=0.0
    return m
HEADG={'Head','neck','head_end','headfront'}
def garment(name,pred,color,off,groups=None):
    o=body.copy(); o.data=body.data.copy(); o.name=name; o.data.name=name
    bpy.context.collection.objects.link(o)
    bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    kill=[]
    for f in bm.faces:
        c=f.calc_center_median()
        ok=pred(c)
        if ok and groups is not None:
            ok=sum(1 for v in f.verts if dom[v.index] in groups)*2>len(f.verts)
        if not ok: kill.append(f)
    bmesh.ops.delete(bm,geom=kill,context='FACES')
    bm.normal_update()
    for v in bm.verts: v.co = inflate(v.co.copy(), off)
    bm.to_mesh(o.data); bm.free()
    o.data.materials.clear(); o.data.materials.append(mkmat(name,color))
    for p in o.data.polygons: p.material_index=0
    print(name,'faces',len(o.data.polygons))
    return o
isShirt=lambda c: (0.56*H<=c.z<=0.92*H and math.hypot(c.x,c.y)<0.19*H) or (0.74*H<=c.z<=0.92*H and abs(c.x)<0.34*H)
isTrous=lambda c: (0.09*H<=c.z<0.58*H and math.hypot(c.x,c.y)<0.16*H)
isShoe =lambda c: (c.z<0.09*H)
isHij  =lambda c: (c.z>=0.76*H)
garment('Shirt',isShirt,(0.49,0.58,0.71) ,4.2)
garment('Trousers',isTrous,(0.17,0.19,0.27) ,4.2)
garment('Shoes',isShoe,(0.10,0.09,0.10),1.6)
garment('Hijab',isHij,(0.20,0.23,0.32),5.2,HEADG)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath='/tmp/goby-mon/vendor/models/woman_cast.glb',export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_skins=True,use_selection=False)
print('DONE %.1fs'%(time.time()-t0))
