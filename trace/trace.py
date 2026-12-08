import json, numpy as np
from PIL import Image
from scipy import ndimage

src='/downloads/image-3a8816a1.jpg'
im=Image.open(src).convert('RGB')
A=np.asarray(im).astype(np.int16)
R,G,B=A[:,:,0],A[:,:,1],A[:,:,2]
lum=(R*299+G*587+B*114)//1000

blue=(B>95)&(B-R>22)&(G<170)&(R<160)
white=(R>225)&(G>225)&(B>225)&(~blue)
dark=(lum<95)&(~blue)

# the plate photo region: his brownies, roughly x 100..980, y 740..1140 -> treat as its own layer
print('sizes blue/white/dark', blue.sum(), white.sum(), dark.sum())

DIRS=[(-1,0),(-1,1),(0,1),(1,1),(1,0),(1,-1),(0,-1),(-1,-1)]

def trace_one(m, seed):
    h,w=m.shape
    cur=seed; back=(seed[0],seed[1]-1)
    out=[cur]; start=cur; startback=back
    for _ in range(400000):
        bi=DIRS.index((back[0]-cur[0],back[1]-cur[1]))
        found=None
        for k in range(1,9):
            d=DIRS[(bi+k)%8]
            n=(cur[0]+d[0],cur[1]+d[1])
            if 0<=n[0]<h and 0<=n[1]<w and m[n[0],n[1]]:
                found=n; back=(cur[0]+DIRS[(bi+k-1)%8][0],cur[1]+DIRS[(bi+k-1)%8][1]); break
        if found is None: break
        cur=found
        out.append(cur)
        if cur==start and back==startback: break
    return out

def rdp(pts,eps):
    if len(pts)<3: return pts
    pts=np.asarray(pts,float)
    keep=np.zeros(len(pts),bool); keep[0]=keep[-1]=True
    stack=[(0,len(pts)-1)]
    while stack:
        a,b=stack.pop()
        if b<=a+1: continue
        p0,p1=pts[a],pts[b]
        seg=p1-p0; L=np.hypot(*seg)
        if L<1e-9:
            d=np.hypot(*(pts[a+1:b]-p0).T)
        else:
            d=np.abs(np.cross(seg,pts[a+1:b]-p0))/L
        i=int(np.argmax(d))+a+1
        if d[i-a-1]>eps:
            keep[i]=True; stack.append((a,i)); stack.append((i,b))
    return [tuple(p) for p in pts[keep]]

def polys(mask, min_area=60, eps=1.1):
    res=[]
    lab,n=ndimage.label(mask, structure=np.ones((3,3)))
    for i in range(1,n+1):
        comp=(lab==i)
        if comp.sum()<min_area: continue
        filled=ndimage.binary_fill_holes(comp)
        holes=filled&~comp
        pad=np.zeros((comp.shape[0]+2,comp.shape[1]+2),bool)
        pad[1:-1,1:-1]=comp
        ys,xs=np.nonzero(pad)
        seed=(int(ys[0]),int(xs[0]))
        outer=trace_one(pad,seed)
        outer=[(x-1,y-1) for y,x in outer]
        if len(outer)>3: res.append(rdp(outer,eps))
        if holes.sum()>min_area:
            hl,hn=ndimage.label(holes,structure=np.ones((3,3)))
            for j in range(1,hn+1):
                hc=(hl==j)
                if hc.sum()<min_area: continue
                p2=np.zeros((hc.shape[0]+2,hc.shape[1]+2),bool); p2[1:-1,1:-1]=hc
                ys,xs=np.nonzero(p2); seed=(int(ys[0]),int(xs[0]))
                hpoly=trace_one(p2,seed)
                hpoly=[(x-1,y-1) for y,x in hpoly]
                if len(hpoly)>3: res.append(rdp(hpoly,eps))
    return res

out={}
for name,mask in (('blue',blue),('white',white),('dark',dark)):
    P=polys(mask)
    out[name]=P
    print(name,'contours',len(P),'points',sum(len(p) for p in P))
json.dump(out,open('layers.json','w'))
