import json, numpy as np
from PIL import Image
from scipy import ndimage

im=Image.open('/downloads/image-3a8816a1.jpg').convert('RGB')
S=2  # downsample factor for tracing
im2=im.resize((im.width//S,im.height//S),Image.LANCZOS)
A=np.asarray(im2).astype(np.int16); H,W,_=A.shape
R,G,B=A[:,:,0],A[:,:,1],A[:,:,2]
def near(c,tol): return (np.abs(A-np.array(c,dtype=np.int16)).max(axis=2)<=tol)
white = near((248,248,248),18) | near((240,232,232),12)
blue  = near((112,136,176),26) | near((112,136,168),22)
dark  = (np.maximum(np.maximum(R,G),B)<30) | near((48,32,16),22) | near((56,40,24),18) | near((24,8,0),18)
union = white|blue|dark
lab,n=ndimage.label(union,structure=np.ones((3,3)))
# the character is the component that covers the face centre
cy,cx=H//2,int(W*0.48)
seed=lab[cy,cx]
if seed==0:
    sizes=ndimage.sum(union,lab,range(1,n+1)); seed=int(np.argmax(sizes))+1
char=(lab==seed)
char=ndimage.binary_fill_holes(char)|char
print('character px',int(char.sum()),'of',union.sum())
white&=char; blue&=char; dark&=char

ECX,ECY,ERX,ERY=540//S,942//S,443//S,200//S
yy,xx=np.mgrid[0:H,0:W]
inside=(((xx-ECX)/ERX)**2+((yy-ECY)/ERY)**2)<=1.0
core=(((xx-ECX)/(ERX*0.90))**2+((yy-ECY)/(ERY*0.88))**2)<=1.0
band=(xx<345//S)|(xx>735//S)
body_white=white&~inside; body_blue=blue&~inside; body_dark=dark&~inside
hand_white=white&inside&band; hand_dark=dark&inside&band&~core
for nm,m in (('body_white',body_white),('body_blue',body_blue),('body_dark',body_dark),('hand_white',hand_white),('hand_dark',hand_dark)):
    print(nm,int(m.sum()))

DIRS=[(-1,0),(-1,1),(0,1),(1,1),(1,0),(1,-1),(0,-1),(-1,-1)]
IDX={d:i for i,d in enumerate(DIRS)}
def trace_one(m,seed):
    h,w=m.shape; cur=seed; back=(seed[0],seed[1]-1); out=[cur]; sb=back
    get=m.__getitem__
    for _ in range(300000):
        bi=IDX.get((back[0]-cur[0],back[1]-cur[1]),0); found=None
        for k in range(1,9):
            d=DIRS[(bi+k)&7]; ny=cur[0]+d[0]; nx=cur[1]+d[1]
            if 0<=ny<h and 0<=nx<w and get((ny,nx)):
                found=(ny,nx); pd=DIRS[(bi+k-1)&7]; back=(cur[0]+pd[0],cur[1]+pd[1]); break
        if found is None: break
        cur=found; out.append(cur)
        if cur==seed and back==sb: break
    return out
def rdp(pts,eps):
    if len(pts)<3: return pts
    P=np.asarray(pts,float); keep=np.zeros(len(P),bool); keep[0]=keep[-1]=True; st=[(0,len(P)-1)]
    while st:
        a,b=st.pop()
        if b<=a+1: continue
        p0,p1=P[a],P[b]; seg=p1-p0; L=float(np.hypot(*seg))
        d=np.hypot(*(P[a+1:b]-p0).T) if L<1e-9 else np.abs(seg[0]*(P[a+1:b,1]-p0[1])-seg[1]*(P[a+1:b,0]-p0[0]))/L
        i=int(np.argmax(d))+a+1
        if d[i-a-1]>eps: keep[i]=True; st+=[(a,i),(i,b)]
    return [(round(float(p[0])*S,1),round(float(p[1])*S,1)) for p in P[keep]]
def polys(mask,min_area=25,eps=0.9):
    res=[]; lab2,n2=ndimage.label(mask,structure=np.ones((3,3)))
    for i in range(1,n2+1):
        comp=(lab2==i)
        if comp.sum()<min_area: continue
        parts=[comp]
        holes=ndimage.binary_fill_holes(comp)&~comp
        if holes.sum()>=min_area:
            hl,hn=ndimage.label(holes,structure=np.ones((3,3)))
            parts+= [(hl==j) for j in range(1,hn+1) if (hl==j).sum()>=min_area]
        for s in parts:
            pad=np.zeros((s.shape[0]+2,s.shape[1]+2),bool); pad[1:-1,1:-1]=s
            ys,xs=np.nonzero(pad)
            p=trace_one(pad,(int(ys[0]),int(xs[0])))
            p=[(x-1,y-1) for y,x in p]
            if len(p)>3: res.append(rdp(p,eps))
    return res
out={}
for name,mask in (('blue',body_blue),('white',body_white),('dark',body_dark),('handWhite',hand_white),('handDark',hand_dark)):
    P=polys(mask); out[name]=P; print(name,'contours',len(P),'pts',sum(len(p) for p in P))
out['plate']={'cx':ECX*S,'cy':ECY*S,'rx':ERX*S,'ry':ERY*S}
json.dump(out,open('layers.json','w')); print('json bytes',len(open('layers.json').read()))
