import bpy, bmesh, math, os
from mathutils import Vector, Matrix, kdtree

SRC=os.environ['SRC']; DST=os.environ['DST']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
bodies=[o for o in bpy.data.objects if o.type=='MESH' and o.parent==arm and 'Body' in [m.name for m in o.data.materials]]
body=bodies[0] if bodies else [o for o in bpy.data.objects if o.type=='MESH'][0]
M=arm.matrix_world.copy()
mat_shirt=bpy.data.materials.get('Shirt'); mat_tr=bpy.data.materials.get('Trousers')
for o in list(bpy.data.objects):
    if o.type=='MESH' and (o.name.startswith('Shirt') or o.name.startswith('Trousers')):
        bpy.data.objects.remove(o,do_unlink=True)
def B(n):
    b=arm.data.bones.get(n)
    if b is None:
        for c in arm.data.bones:
            if c.name.split(':')[-1]==n: return c
    return b
def bh(n): return M@B(n).head_local
BW=[body.matrix_world@v.co for v in body.data.vertices]
gnames={g.index:g.name for g in body.vertex_groups}
dom=[]; wts=[]
for v in body.data.vertices:
    d={}; best=None; bw=-1.0
    for g in v.groups:
        if g.weight>0.02: d[g.group]=g.weight
        if g.weight>bw: bw=g.weight; best=g.group
    dom.append(gnames.get(best,'') if best is not None else '')
    s=sum(d.values()) or 1.0
    wts.append({k:w/s for k,w in d.items()})
kd=kdtree.KDTree(len(BW))
for i,p in enumerate(BW): kd.insert(p,i)
kd.balance()
TORSO={'Hips','Spine02','Spine01','Spine','neck','Head','LeftShoulder','RightShoulder','Neck'}
LEG_L={'LeftUpLeg','LeftLeg'}; LEG_R={'RightUpLeg','RightLeg'}
ARM_L={'LeftArm','LeftForeArm'}; ARM_R={'RightArm','RightForeArm'}
def sel(g): return [p for i,p in enumerate(BW) if dom[i] in g]
def smoothstep(x):
    x=max(0.0,min(1.0,x)); return x*x*(3-2*x)
def lerp(a,b,t): return a+(b-a)*t
def sm(vals,w=2):
    out=[]
    for i in range(len(vals)):
        a=max(0,i-w); b=min(len(vals)-1,i+w)
        seg=vals[a:b+1]; out.append(sum(seg)/len(seg))
    return out

SP=[]
for n in ['Hips','Spine02','Spine01','Spine','neck']:
    b=B(n)
    if b:
        h=M@b.head_local; SP.append((h.z,h.x,h.y))
SP.sort()
def centre(z):
    if z<=SP[0][0]: (z0,x0,y0),(z1,x1,y1)=SP[0],SP[1]
    elif z>=SP[-1][0]: (z0,x0,y0),(z1,x1,y1)=SP[-2],SP[-1]
    else:
        for i in range(len(SP)-1):
            if SP[i][0]<=z<=SP[i+1][0]: (z0,x0,y0),(z1,x1,y1)=SP[i],SP[i+1]; break
    t=(z-z0)/((z1-z0) or 1e-9)
    return x0+(x1-x0)*t, y0+(y1-y0)*t

tv=sel(TORSO); hippts=sel(TORSO|LEG_L|LEG_R)
HZ=bh('Hips').z; NZ=bh('neck').z; DZ=NZ-HZ
Z_HEM=HZ-0.40*DZ; Z_TOP=NZ-0.03*DZ
OFF=0.022
N=32; SE=2.5
zs=[]; z=Z_HEM
while z<=Z_TOP+1e-6: zs.append(round(z,4)); z+=0.045*DZ
z=Z_TOP+0.007
while z<=NZ+0.075: zs.append(round(z,4)); z+=0.0075
RX=[];RY=[]
for z0 in zs:
    cx,cy=centre(z0)
    pts=hippts if z0<HZ+0.04 else tv
    sl=[p for p in pts if abs(p.z-z0)<=0.016] or [p for p in pts if abs(p.z-z0)<=0.05]
    if z0>NZ-0.03:
        cx0,cy0=centre(z0)
        sl=[p for p in BW if abs(p.z-z0)<=0.012 and math.hypot(p.x-cx0,p.y-cy0)<0.30] or sl
    RX.append(max([abs(p.x-cx) for p in sl]+[0.05]))
    RY.append(max([abs(p.y-cy) for p in sl]+[0.05]))
RX=sm(RX,2); RY=sm(RY,2)
S=[]
for i,z0 in enumerate(zs):
    cx,cy=centre(z0)
    pts=hippts if z0<HZ+0.04 else tv
    sl=[p for p in pts if abs(p.z-z0)<=0.016] or [p for p in pts if abs(p.z-z0)<=0.05]
    if z0>NZ-0.03:
        sl=[p for p in BW if abs(p.z-z0)<=0.012 and math.hypot(p.x-cx,p.y-cy)<0.30] or sl
    sc=1.0
    for p in sl:
        v=(abs(p.x-cx)/RX[i])**SE+(abs(p.y-cy)/RY[i])**SE
        sc=max(sc,v**(1.0/SE))
    S.append(min(sc,1.35))
RX=[RX[i]*S[i] for i in range(len(RX))]; RY=[RY[i]*S[i] for i in range(len(RY))]
print('SCALE max %.3f'%max(S))

def se_ring(cx,cy,rx,ry,z,n=N,e=SE):
    out=[]
    for j in range(n):
        a=2*math.pi*j/n
        ca=math.cos(a); sa=math.sin(a)
        x=cx+rx*math.copysign(abs(ca)**(2.0/e),ca)
        y=cy+ry*math.copysign(abs(sa)**(2.0/e),sa)
        out.append(Vector((x,y,z)))
    return out
rings=[]
for i,z0 in enumerate(zs):
    cx,cy=centre(z0)
    off=OFF
    rings.append(se_ring(cx,cy,RX[i]+off,RY[i]+off,z0))
    if i%4==0: print('  z=%.3f rx=%.3f ry=%.3f'%(z0,RX[i]+OFF,RY[i]+OFF))
# taper the top rings into a neck hole instead of a flat cap
for k in (2,1):
    idx=len(rings)-k
    cx,cy=centre(rings[idx][0].z)
    f=0.55 if k==1 else 0.78
    rings[idx]=[Vector((cx+(p.x-cx)*f, cy+(p.y-cy)*f, p.z)) for p in rings[idx]]
print('COLLAR top %.3f'%rings[-1][0].z)

def frame(a):
    a=a.normalized(); up=Vector((0,0,1))
    if abs(a.dot(up))>0.95: up=Vector((0,1,0))
    u=a.cross(up).normalized(); v=a.cross(u).normalized()
    return u,v
def tube(p0,p1,pts,off,nseg,nring=16,s_from=-0.30,s_to=1.0,minr=0.030,taper=None,r_start=None):
    ax=p1-p0; L=ax.length; a=ax.normalized(); u,v=frame(a)
    radii=[]
    for i in range(nseg+1):
        s=lerp(s_from,s_to,i/nseg); c=p0+ax*s
        sl=[p for p in pts if abs((p-c).dot(a))<=max(0.018,L*0.06)]
        if len(sl)<8: sl=[p for p in pts if abs((p-c).dot(a))<=max(0.045,L*0.14)]
        if not sl: radii.append(0.06); continue
        rr=sorted(((p-c)-a*((p-c).dot(a))).length for p in sl)
        radii.append(rr[int(len(rr)*0.88)] if len(rr)>3 else rr[-1])
    radii=sm(radii,1)
    if r_start is not None:
        k=max(2,int(0.38*nseg))
        radii=[lerp(r_start,radii[i],smoothstep(i/float(k))) for i in range(len(radii))]
    out=[]
    for i in range(nseg+1):
        s=lerp(s_from,s_to,i/nseg); c=p0+ax*s
        r=max(radii[i]+off,minr)
        if taper: r*=taper(i,nseg+1)
        out.append([c+(u*math.cos(2*math.pi*j/nring)+v*math.sin(2*math.pi*j/nring))*r for j in range(nring)])
    return out
la=sel(ARM_L); ra=sel(ARM_R); ll=sel(LEG_L); rl=sel(LEG_R)
sleeveL=tube(Vector((bh('LeftArm').x-0.058,bh('LeftArm').y,bh('LeftArm').z)),bh('LeftForeArm'),la,0.008,12,s_from=0.0,s_to=0.56,r_start=0.042)
sleeveR=tube(Vector((bh('RightArm').x+0.058,bh('RightArm').y,bh('RightArm').z)),bh('RightForeArm'),ra,0.008,12,s_from=0.0,s_to=0.56,r_start=0.042)
def waist(i,n):
    return 0.74 if i<3 else (0.88 if i==3 else 1.0)
def leg_tube(a,b,c,pts):
    r1=tube(a,b,pts,0.009,10,s_from=-0.45,s_to=1.0,taper=waist)
    r2=tube(b,c,pts,0.009,10,s_from=0.0,s_to=0.96,taper=lambda i,n: 1.0-0.16*max(0.0,(i-2.0)/max(1.0,n-3)))
    return r1+r2[1:]
trL=leg_tube(bh('LeftUpLeg'),bh('LeftLeg'),bh('LeftFoot'),ll)
print('LEGR', [round(max((p-trL[i][0]).length for p in trL[i]),3) for i in range(0,len(trL),3)])
trR=leg_tube(bh('RightUpLeg'),bh('RightLeg'),bh('RightFoot'),rl)

def build(name,rings,mat,capA=True,capB=True,hip_lock=False,lock_below=None):
    verts=[]; faces=[]; n=len(rings[0])
    for r in rings: verts.extend([tuple(p) for p in r])
    for i in range(len(rings)-1):
        A=i*n; Bb=(i+1)*n
        for j in range(n):
            j2=(j+1)%n
            faces.append((A+j,A+j2,Bb+j2,Bb+j))
    if capA:
        c=len(verts); acc=Vector()
        for p in rings[0]: acc+=p
        verts.append(tuple(acc/n))
        for j in range(n): faces.append((c,(j+1)%n,j))
    if capB:
        o=(len(rings)-1)*n; c=len(verts); acc=Vector()
        for p in rings[-1]: acc+=p
        verts.append(tuple(acc/n))
        for j in range(n): faces.append((c,o+j,o+(j+1)%n))
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.validate()
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    ob=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth=True
    if mat: ob.data.materials.append(mat)
    ob.matrix_world=Matrix.Identity(4); ob.parent=arm
    ob.matrix_parent_inverse=M.inverted()
    vg={}
    vh=None
    if hip_lock or lock_below is not None:
        vh=ob.vertex_groups.new(name='Hips')
    for i,p in enumerate(verts):
        if hip_lock and p[2]>HZ-0.130:
            vh.add([i],1.0,'REPLACE'); continue
        if lock_below is not None and p[2]<lock_below:
            vh.add([i],1.0,'REPLACE'); continue
        _,bi,_=kd.find(Vector(p))
        for gi,w in wts[bi].items():
            nm=gnames[gi]; g=vg.get(nm)
            if g is None: g=ob.vertex_groups.new(name=nm); vg[nm]=g
            g.add([i],w,'REPLACE')
    md=ob.modifiers.new('Arm','ARMATURE'); md.object=arm
    return ob
build('Shirt',rings,mat_shirt,capA=True,capB=False,hip_lock=True,lock_below=HZ+0.02)
build('ShirtSleeveL',sleeveL,mat_shirt)
build('ShirtSleeveR',sleeveR,mat_shirt)
build('TrousersL',trL,mat_tr,hip_lock=True)
build('TrousersR',trR,mat_tr,hip_lock=True)
# recolour the body's own painted collar band to the shirt material so no grey shows at the neck
if False:
    body.data.materials.append(mat_shirt)
    slot=len(body.data.materials)-1
    me=body.data
    domv=[]
    for v in me.vertices:
        best=None;bw=-1.0
        for g in v.groups:
            if g.weight>bw: bw=g.weight; best=g.group
        domv.append(gnames.get(best,'') if best is not None else '')
    cnt=0
    for p in me.polygons:
        c=p.center
        gs=[domv[i] for i in p.vertices]
        if c.z>rings[-1][0].z-0.008 and gs.count('neck')*2>len(gs):
            p.material_index=slot; cnt+=1
    print('RECOLOUR faces',cnt)
WOMAN=bpy.data.objects.get('Hijab') is not None
if WOMAN:
    skin=bpy.data.materials.new('Skin'); skin.use_nodes=True
    bs=skin.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(0.62,0.47,0.37,1)
    bs.inputs['Roughness'].default_value=0.92
    if 'Metallic' in bs.inputs: bs.inputs['Metallic'].default_value=0.0
    body.data.materials.append(skin)
    sslot=len(body.data.materials)-1
    domv0=[]
    for v in body.data.vertices:
        best=None;bw=-1.0
        for g in v.groups:
            if g.weight>bw: bw=g.weight; best=g.group
        domv0.append(gnames.get(best,'') if best is not None else '')
    EXP={'LeftForeArm','LeftHand','RightForeArm','RightHand','LeftArm','RightArm','LeftShoulder','RightShoulder'}
    nsk=0
    for p in body.data.polygons:
        gs=[domv0[i] for i in p.vertices]
        if gs and sum(1 for g in gs if g in EXP)*2>len(gs):
            p.material_index=sslot; nsk+=1
    print('SKIN faces',nsk)
    # parametric hijab
    old=bpy.data.objects.get('Hijab')
    mat_hij=bpy.data.materials.get('Hijab')
    if old is not None: bpy.data.objects.remove(old,do_unlink=True)
    hb=bh('Head'); hx,hy,hz=hb.x,hb.y,hb.z
    HV=[p for i,p in enumerate(BW) if dom[i] in ('Head','head_end','headfront')]
    xs=[p.x for p in HV]; ys=[p.y for p in HV]; zs3=[p.z for p in HV]
    cx2=(min(xs)+max(xs))/2.0; cy2=(min(ys)+max(ys))/2.0; cz2=(min(zs3)+max(zs3))/2.0
    a=min((max(xs)-min(xs))/2.0+0.018,0.126); b=min((max(ys)-min(ys))/2.0+0.018,0.130); c=min((max(zs3)-min(zs3))/2.0+0.018,0.148)
    print('HEAD bbox a=%.3f b=%.3f c=%.3f cz=%.3f'%(a,b,c,cz2))
    zs2=[]; zz=cz2-c*1.15
    while zz<=cz2+c*0.94: zs2.append(round(zz,4)); zz+=0.008
    hrings=[]
    for z0 in zs2:
        d=(z0-cz2)/c
        if abs(d)<=1.0:
            r=a*math.sqrt(max(0.0,1.0-d*d))
        elif d<-1.0:
            t=min(1.0,(abs(d)-1.0)/0.35)
            r=a*(1.0-t)+0.150*t
        else:
            r=0.030
        r=max(r,0.070)
        hrings.append(se_ring(cx2,cy2,r,r*(b/a),z0,n=56,e=2.0))
    hx,hy=float(cx2),float(cy2)
    hz=float(cz2)
    front=min(HV,key=lambda p:p.y)
    hx=float(front.x); hy=float(front.y)+0.055
    hzface=float(front.z)-0.015
    fb=[p for p in HV if p.y<hy-0.02 and hzface-0.075<p.z<hzface+0.075]
    if fb: hx=sum(p.x for p in fb)/len(fb)
    print('FACE axis x=%.3f y=%.3f z=%.3f n=%d'%(hx,hy,hzface,len(fb)))
    hob=build('Hijab',hrings,mat_hij,capA=False,capB=True)
    me3=hob.data; kill=[]
    for p in me3.polygons:
        pc=p.center
        if pc.y<hy-0.012:
            u=(pc.x-hx)/(a*0.64); w=(pc.z-hzface)/0.084
            if u*u+w*w<1.0: kill.append(p.index)
    if kill:
        bm=bmesh.new(); bm.from_mesh(me3); bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm,geom=[bm.faces[i] for i in kill],context='FACES')
        ao=a*0.64; co=0.084; czo=hzface
        for e in bm.edges:
            if len(e.link_faces)==1:
                for v in e.verts:
                    if math.hypot(v.co.x-hx,v.co.z-czo)<max(ao,co)*1.6 and v.co.y<hy+0.02:
                        ang=math.atan2((v.co.z-czo)/co,(v.co.x-hx)/ao)
                        v.co.x=hx+ao*math.cos(ang); v.co.z=czo+co*math.sin(ang)
        bm.to_mesh(me3); bm.free()
    print('HIJAB faces cut',len(kill))
# cover the painted collar at the nape: recolour the body's neck faces behind the neck axis
if mat_shirt is not None:
    body.data.materials.append(mat_shirt)
    slot=len(body.data.materials)-1
    me=body.data
    domv=[]
    for v in me.vertices:
        best=None;bw=-1.0
        for g in v.groups:
            if g.weight>bw: bw=g.weight; best=g.group
        domv.append(gnames.get(best,'') if best is not None else '')
    ny=centre(NZ)[1]; ztop=rings[-1][0].z
    cnt=0
    for p in me.polygons:
        c=p.center; gs=[domv[i] for i in p.vertices]
        if c.z>ztop-0.03 and c.y>ny+0.010 and gs.count('neck')*2>len(gs):
            p.material_index=slot; cnt+=1
    print('NAPE recolour',cnt)
print('BUILT')
bpy.ops.export_scene.gltf(filepath=DST,export_format='GLB')
print('EXPORTED',DST)
