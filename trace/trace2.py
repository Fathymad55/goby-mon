import json, numpy as np
from PIL import Image
from scipy import ndimage

im=Image.open('/downloads/image-3a8816a1.jpg').convert('RGB')
A=np.asarray(im).astype(np.int16); H,W,_=A.shape
R,G,B=A[:,:,0],A[:,:,1],A[:,:,2]

def near(c,tol):
    return (np.abs(A-np.array(c,dtype=np.int16)).max(axis=2)<=tol)

white = near((248,248,248),16) | near((240,232,232),10) | near((252,252,252),16)
blue  = near((112,136,176),26) | near((112,136,168),20)
dark  = (np.maximum(np.maximum(R,G),B)<26) | near((48,32,16),20) | near((56,40,24),16) | near((24,8,0),16)

# plate ellipse from his drawing
ECX,ECY,ERX,ERY=540,942,443,200
yy,xx=np.mgrid[0:H,0:W]
inside=(((xx-ECX)/ERX)**2+((yy-ECY)/ERY)**2)<=1.0
core=(((xx-ECX)/(ERX*0.90))**2+((yy-ECY)/(ERY*0.88))**2)<=1.0
handband=(xx<345)|(xx>735)

body_white = white & ~inside
body_blue  = blue  & ~inside
body_dark  = dark  & ~inside
hand_white = white & inside & handband
hand_dark  = dark  & inside & handband & ~core

for n,m in (('body_white',body_white),('body_blue',body_blue),('body_dark',body_dark),('hand_white',hand_white),('hand_dark',hand_dark)):
    print(n,int(m.sum()))

DIRS=[(-1,0),(-1,1),(0,1),(1,1),(1,0),(1,-1),(0,-1),(-1,-1)]
def trace_one(m,seed):
    h,w=m.shape; cur=seed; back=(seed[0],seed[1]-1); out=[cur]; sb=back
    for _ in range(500000):
        bi=DIRS.index((back[0]-cur[0],back[1]-cur[1])); found=None
        for k in range(1,9):
            d=DIRS[(bi+k)%8]; n=(cur[0]+d[0],cur[1]+d[1])
            if 0<=n[0]<h and 0<=n[1]<w and m[n[0],n[1]]:
                found=n; back=(cur[0]+DIRS[(bi+k-1)%8][0],cur[1]+DIRS[(bi+k-1)%8][1]); break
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
        if d[i-a-1]>eps: keep[i]=True; st+= [(a,i),(i,b)]
    return [(round(float(p[0]),1),round(float(p[1]),1)) for p in P[keep]]

def polys(mask,min_area=45,eps=0.9):
    res=[]; lab,n=ndimage.label(mask,structure=np.ones((3,3)))
    for i in range(1,n+1):
        comp=(lab==i)
        if comp.sum()<min_area: continue
        for sub in (comp, ndimage.binary_fill_holes(comp)&~comp):
            if sub.sum()<min_area: continue
            sl=ndimage.label(sub,structure=np.ones((3,3)))
            for j in range(1,sl[1]+1):
                s=(sl[0]==j)
                if s.sum()<min_area: continue
                pad=np.zeros((s.shape[0]+2,s.shape[1]+2),bool); pad[1:-1,1:-1]=s
                ys,xs=np.nonzero(pad); p=trace_one(pad,(int(ys[0]),int(xs[0])))
                p=[(x-1,y-1) for y,x in p]
                if len(p)>3: res.append(rdp(p,eps))
    return res

out={}
for name,mask in (('blue',body_blue),('white',body_white),('dark',body_dark),('handWhite',hand_white),('handDark',hand_dark)):
    P=polys(mask); out[name]=P
    print(name,'contours',len(P),'pts',sum(len(p) for p in P))
out['plate']={'cx':ECX,'cy':ECY,'rx':ERX,'ry':ERY}
json.dump(out,open('layers.json','w'))
print('bytes',len(open('layers.json').read()))
