import json, sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
ERODE=int(sys.argv[1]) if len(sys.argv)>1 else 26
PRX=int(sys.argv[2]) if len(sys.argv)>2 else 34
PRY=int(sys.argv[3]) if len(sys.argv)>3 else 26
im=Image.open('/downloads/image-3a8816a1.jpg').convert('RGB')
A=np.asarray(im).astype(np.int16); H,W,_=A.shape
R,G,B=A[:,:,0],A[:,:,1],A[:,:,2]; mx=A.max(2)
def grow(seeds,tol):
    m=np.zeros((H,W),bool)
    for (x,y) in seeds:
        c=A[y,x]; band=np.abs(A-c).max(axis=2)<=tol
        s=np.zeros((H,W),bool); s[y,x]=True
        m|=ndi.binary_propagation(s,mask=band)
    return m
def clean(m,minarea,close=3,fill=True):
    m=ndi.binary_closing(m,structure=np.ones((close,close)))
    lab,n=ndi.label(m,structure=np.ones((3,3)))
    out=np.zeros_like(m)
    for i in range(1,n+1):
        c=(lab==i)
        if c.sum()>=minarea: out|=c
    if fill: out=ndi.binary_fill_holes(out)
    return out
def smooth(m,s=2.5): return ndi.gaussian_filter(m.astype(np.float32),s)>0.5
white=clean(grow([(400,320),(520,460),(180,800),(900,800)],22),300)
blue =clean(grow([(560,620),(400,600),(700,600)],26),500)
tan  =clean(grow([(500,1140),(400,1300),(680,1300)],18),3000,close=7)
dark=mx<60; dt=ndi.distance_transform_edt(dark); thin=dark&(dt<=5.0)
enc=ndi.binary_fill_holes(thin|white|blue)
lab,n=ndi.label(enc,structure=np.ones((3,3))); enc=(lab==lab[320,400])
yy,xx=np.mgrid[0:H,0:W]
keep=((yy<245)&(xx<700))|((xx<420)&(yy<560))
hall=clean(enc&~white&~blue&keep,900,close=7)
lab,n=ndi.label(hall,structure=np.ones((3,3)))
sz=[(int((lab==i).sum()),i) for i in range(1,n+1)]; sz.sort(reverse=True)
hair=(lab==sz[0][1]); rest=np.zeros_like(hall)
for s,i in sz[1:]:
    if s>=500: rest|=(lab==i)
curl=clean(rest&(yy>400),400,close=5)
box=np.zeros((H,W),bool); box[765:1100,200:890]=True
brown=clean((mx<160)&(R>B+10)&box,8000,close=5)
lab,n=ndi.label(brown,structure=np.ones((3,3)))
sizes=[(int((lab==i).sum()),i) for i in range(1,n+1)]; sizes.sort(reverse=True)
food=clean(lab==sizes[0][1],5000,close=7)
ys,xs=np.nonzero(food)
bb={'x':int(xs.min()),'y':int(ys.min()),'w':int(xs.max()-xs.min()+1),'h':int(ys.max()-ys.min()+1)}
cx=(xs.min()+xs.max())/2; cy=(ys.min()+ys.max())/2
rx=(xs.max()-xs.min())/2+PRX; ry=(ys.max()-ys.min())/2+PRY
plate=(((xx-cx)/rx)**2+((yy-cy)/ry)**2)<=1.0
reg=np.zeros((H,W),bool); reg[0:130,180:460]=True
tie=reg&(G>=R-6)&(G>=B+12)&(mx<210)&(mx>60)
lab2,n2=ndi.label(tie,structure=np.ones((3,3)))
sz2=[(int((lab2==i).sum()),i) for i in range(1,n2+1)]; sz2.sort(reverse=True)
tie=clean((lab2==sz2[0][1]) if sz2 else tie,250,close=5)
inkraw=(mx<50)&ndi.binary_dilation(white|blue|hair|plate|tie|curl,structure=np.ones((13,13)))
inkraw[1100:,:]=False
inkraw=clean(inkraw,40,close=2,fill=False)
lab,n=ndi.label(inkraw,structure=np.ones((3,3))); ink=np.zeros_like(inkraw)
for i in range(1,n+1):
    c=(lab==i); a=int(c.sum())
    if 120<=a<=14000: ink|=c
base=clean(ndi.binary_fill_holes(white|blue|hair),500,close=7)
food_s=smooth(ndi.binary_erosion(food,structure=np.ones((ERODE,ERODE))),1.5)
DIRS=[(-1,0),(-1,1),(0,1),(1,1),(1,0),(1,-1),(0,-1),(-1,-1)]; IDX={d:i for i,d in enumerate(DIRS)}
def trace_one(m,seed):
    h,w=m.shape; cur=seed; back=(seed[0],seed[1]-1); out=[cur]; sb=back; get=m.__getitem__
    for _ in range(200000):
        bi=IDX.get((back[0]-cur[0],back[1]-cur[1]),0); found=None
        for k in range(1,9):
            dd=DIRS[(bi+k)&7]; ny=cur[0]+dd[0]; nx=cur[1]+dd[1]
            if 0<=ny<h and 0<=nx<w and get((ny,nx)):
                found=(ny,nx); pd=DIRS[(bi+k-1)&7]; back=(cur[0]+pd[0],cur[1]+pd[1]); break
        if found is None: break
        cur=found; out.append(cur)
        if cur==seed and back==sb: break
    return out
def rdp(P,eps):
    if len(P)<3: return P
    P=np.asarray(P,float); k=np.zeros(len(P),bool); k[0]=k[-1]=True; st=[(0,len(P)-1)]
    while st:
        a,b=st.pop()
        if b<=a+1: continue
        p0,p1=P[a],P[b]; seg=p1-p0; L2=float(np.hypot(*seg))
        dd=np.hypot(*(P[a+1:b]-p0).T) if L2<1e-9 else np.abs(seg[0]*(P[a+1:b,1]-p0[1])-seg[1]*(P[a+1:b,0]-p0[0]))/L2
        i=int(np.argmax(dd))+a+1
        if dd[i-a-1]>eps: k[i]=True; st+=[(a,i),(i,b)]
    return [[round(float(p[0]),1),round(float(p[1]),1)] for p in P[k]]
def polys(mask,min_area=120,eps=1.8,holes=True):
    res=[]; L2,nn=ndi.label(mask,structure=np.ones((3,3)))
    for i in range(1,nn+1):
        c=(L2==i)
        if c.sum()<min_area: continue
        parts=[c]
        if holes:
            h=ndi.binary_fill_holes(c)&~c
            if h.sum()>=min_area:
                hl,hn=ndi.label(h,structure=np.ones((3,3)))
                parts+=[(hl==j) for j in range(1,hn+1) if (hl==j).sum()>=min_area]
        for s in parts:
            pad=np.zeros((s.shape[0]+2,s.shape[1]+2),bool); pad[1:-1,1:-1]=s
            ys2,xs2=np.nonzero(pad); p=trace_one(pad,(int(ys2[0]),int(xs2[0])))
            p=[(x-1,y-1) for y,x in p]
            if len(p)>3: res.append(rdp(p,eps))
    return res
out={}
for name,mask in [('base',base),('tan',smooth(tan)),('white',smooth(white)),('blue',smooth(blue)),('hair',smooth(hair,2.5)),('curl',smooth(curl,1.5)),('tie',smooth(tie,1.5)),('food',food_s),('ink',smooth(ink,1.0))]:
    out[name]=polys(mask)
out['plate']={'cx':float(cx),'cy':float(cy),'rx':float(rx),'ry':float(ry)}
out['foodbox']=bb
open('/tmp/goby-mon/trace/layers.js','w').write('window.REF='+json.dumps(out,separators=(',',':'))+';\n')
im.crop((bb['x'],bb['y'],bb['x']+bb['w'],bb['y']+bb['h'])).save('/tmp/goby-mon/data/plate_food.png')
print('built erode',ERODE,'plate',round(rx,1),round(ry,1),'platebox',(bb['x'],bb['y'],bb['w'],bb['h']))
