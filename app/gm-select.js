/* ==========================================================================
   gm-select.js — أداة التحديد: تحدد عنصر أو لون أو شكل في الصورة والفيديو،
   والماسك بيتحفظ مع الكليب، وبيشتغل في المعاينة والتصدير بنفس الكود.

   المراحل:
     1) تحديد بلون (تلقائي) — بتدوس على اللون، بسماحية وريشة وتنعيم، يطلع ماسك.
     2) تحديد بشكل (قلم) — ترسم حدود العنصر بإيدك، نقط قابلة للتعديل، إغلاق، stroke/fill.
     3) النتيجة — عزل، Tint برة التحديد، وتحويل الماسك لقناع مسار على مسار تاني.

   البيانات بتتحفظ مع الكليب في المشروع (ser() بيسلسل الكليب كله)،
   والتطبيق في المعاينة والتصدير من نفس المسار (drawClipMB).
   ========================================================================== */
(function(){
 if(window.GMSEL)return;
 const TAU=Math.PI*2;
 const LS="goby.sel.v1";
 const clamp=(v,a,b)=>v<a?a:(v>b?b:v);
 const cvEl=()=>document.getElementById("cv");
 const selC=()=>{try{return (typeof sel==="function")?sel():null}catch(e){return null}};
 const cbcr=(r,g,b)=>[-.169*r-.331*g+.5*b,.5*r-.419*g-.081*b];
 const sstep=(a,b,x)=>{if(b<=a)return x>=a?1:0;const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 function hex2rgb(h){h=String(h||"#000000").replace("#","");if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  return [parseInt(h.slice(0,2),16)||0,parseInt(h.slice(2,4),16)||0,parseInt(h.slice(4,6),16)||0]}
 function rgb2hex(r,g,b){return "#"+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,"0")).join("")}
 /* الأرقام في اللوحة لاتينية (0-9) زي ما اتفقنا، والنصوص عربي */

 /* ---------- الإعدادات الافتراضية للأداة ---------- */
 const DEF={cTol:7,lTol:150,soft:9,feather:2,choke:0,smooth:0,amt:1,inv:false,only:true,pw:10,pfeather:6,
  drcol:"#ffff00",drw:1.1,dra:0,drb:100,drdur:.5,drdelay:0,drglow:true,drsh:false,drkeep:true};
 let cfg=Object.assign({},DEF);
 try{const j=JSON.parse(localStorage.getItem(LS)||"null");if(j)cfg=Object.assign(cfg,j)}catch(e){}
 const saveCfg=()=>{try{localStorage.setItem(LS,JSON.stringify(cfg))}catch(e){}};

 /* ---------- أدوات الصورة ---------- */
 function tmpCanvas(w,h){const c=document.createElement("canvas");c.width=Math.max(2,Math.round(w));c.height=Math.max(2,Math.round(h));return c}
 function boxBlur(src,w,h,r){
  if(r<1)return src;
  const out=new Float32Array(w*h),t=new Float32Array(w*h),n=2*r+1;
  for(let y=0;y<h;y++){let s=0,o=y*w;for(let x=-r;x<=r;x++)s+=src[o+clamp(x,0,w-1)];
   for(let x=0;x<w;x++){t[o+x]=s/n;s+=src[o+clamp(x+r+1,0,w-1)]-src[o+clamp(x-r,0,w-1)]}}
  for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[clamp(y,0,h-1)*w+x];
   for(let y=0;y<h;y++){out[y*w+x]=s/n;s+=t[clamp(y+r+1,0,h-1)*w+x]-t[clamp(y-r,0,h-1)*w+x]}}
  return out}
 function erode(src,w,h,r){
  if(r<1)return src;
  const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let m=1;const a=clamp(x-r,0,w-1),b=clamp(x+r,0,w-1);for(let k=a;k<=b;k++){const v=src[y*w+k];if(v<m)m=v}t[y*w+x]=m}
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){let m=1;const a=clamp(y-r,0,h-1),b=clamp(y+r,0,h-1);for(let k=a;k<=b;k++){const v=src[k*w+x];if(v<m)m=v}o[y*w+x]=m}
  return o}
 function maskToCanvas(al,w,h,inv){
  const cv=tmpCanvas(w,h),g=cv.getContext("2d",{willReadFrequently:true});
  const img=g.createImageData(w,h),d=img.data;
  for(let p=0,i=0;p<w*h;p++,i+=4){
   let v=al[p];if(inv)v=1-v;
   d[i]=255;d[i+1]=255;d[i+2]=255;d[i+3]=Math.round(clamp(v,0,1)*255);
  }
  g.putImageData(img,0,0);return cv}

 /* إطار الكليب نفسه بحجم صغير — بنستخدم drawClip الأصلي عشان نفس التأطير والتحويل */
 function frameOf(c,t,w,h){
  const cv=tmpCanvas(w,h),g=cv.getContext("2d",{willReadFrequently:true});
  try{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
   window.__selInner=1;try{window.drawClip(g,c,t,cv.width,cv.height)}finally{window.__selInner=0}}
  catch(e){return null}
  return cv}

 /* ---------- الماسك ---------- */
 const MC=new Map();      /* كاش لكل كليب: آخر ماسك + بصمة الإعدادات */
 const PREV=new Map();    /* تنعيم زمني للفيديو */
 const CAP=560;           /* أقصى بُعد للماسك بالبكسل — فوق كده مفيش فايدة وبيتقل */

 function maskFor(c,t,W,H){
  const m=c&&c.selmask;
  if(!m||!m.on||m.type==="none")return null;
  const k=Math.min(1,CAP/Math.max(W,H));
  const mw=Math.max(8,Math.round(W*k)),mh=Math.max(8,Math.round(H*k));
  const tq=(c.type==="media")?Math.round(t*30):0;
  const sig=[m.type,JSON.stringify(m.color||0),JSON.stringify(m.path||0),m.inv?1:0,mw,mh,tq].join("|");
  const hit=MC.get(c.id);
  if(hit&&hit.sig===sig&&hit.cv)return hit.cv;
  let al=null;
  if(m.type==="color"&&m.color&&m.color.col)al=colorAlpha(c,t,mw,mh,m);
  else if(m.type==="path"&&m.path&&(m.path.pts||[]).length>2)return pathMask(m,mw,mh,sig,c.id);
  if(!al)return null;
  /* تنعيم زمني: بيمنع رفة الماسك على الفيديو (بيخلط مع ماسك الفريم اللي قبله) */
  const pv=PREV.get(c.id);
  const wgt=clamp((m.color&&m.color.smooth||0)/100,0,1)*.85;
  if(wgt>0&&pv&&pv.w===mw&&pv.h===mh&&Math.abs(tq-pv.tq)<=6){
   for(let i=0;i<al.length;i++)al[i]=al[i]*(1-wgt)+pv.al[i]*wgt;
  }
  if(c.type==="media")PREV.set(c.id,{al:Float32Array.from(al),tq,w:mw,h:mh});
  const cv=maskToCanvas(al,mw,mh,!!m.inv);
  MC.set(c.id,{sig,cv});if(MC.size>8)MC.delete(MC.keys().next().value);
  return cv}

 function colorAlpha(c,t,mw,mh,m){
  const src=frameOf(c,t,mw,mh);
  if(!src)return null;
  let d;try{d=src.getContext("2d",{willReadFrequently:true}).getImageData(0,0,mw,mh)}catch(e){return null}
  const a=d.data,N=mw*mh;
  const [kr,kg,kb]=hex2rgb(m.color.col);
  const [kcb,kcr]=cbcr(kr,kg,kb);
  /* مسافتين: اللون (Cb/Cr) والسطوع (Y). الاتنين لازم يعدّوا — عشان الأسفلت الغامق
     ما يتلخبطش مع السما الفاتحة أو الورق الأخضر اللي نفس درجة اللون. */
  /* مسافتين: اللون والسطوع. اللون بيتقاس على الكروما مقسومة على السطوع (chromaticity)
     — من غير القسمة دي الأخضر الغامق والأسفلت الغامق بيبقوا نفس الحاجة تقريبًا،
     لأن الكروما نفسها بتصغر مع الظلمة. */
  const CT=clamp(m.color.cTol===undefined?8:m.color.cTol,0,80);
  const LT=clamp(m.color.lTol===undefined?70:m.color.lTol,0,160);
  const S=Math.max(1,clamp(m.color.soft,0,120));
  const kY=0.299*kr+0.587*kg+0.114*kb;
  const nk=128/Math.max(24,kY+32);
  const ncb=kcb*nk,ncr=kcr*nk;
  /* النواة الصارمة: لون أضيق وسطوع محدود. الاتصال بيتحسب عليها هي، مش على الحافة الناعمة —
     عشان شريط الأفق الضبابي ما يوصّلش الطريق بالسما والشجر (ده اللي كان بيسرّب). */
  const coreT=Math.max(1,CT*0.7), coreL=Math.min(LT,55);
  let al=new Float32Array(N),core=new Float32Array(N);
  for(let p=0,i=0;p<N;p++,i+=4){
   if(a[i+3]<8){al[p]=0;core[p]=0;continue}
   const r=a[i],g=a[i+1],b=a[i+2];
   const Y=0.299*r+0.587*g+0.114*b;
   const [cb,cr]=cbcr(r,g,b);
   const k=128/Math.max(24,Y+32);
   const dc=Math.hypot(cb*k-ncb,cr*k-ncr);
   const dy=Math.abs(Y-kY);
   al[p]=(1-sstep(CT,CT+S*.55,dc))*(1-sstep(LT,LT+S*1.6,dy));
   core[p]=(dc<=coreT&&dy<=coreL)?1:0;
  }
  if(m.color.only!==false&&m.color.ux!==undefined&&m.color.ux!==null){
   try{
    /* نمو إقليمي: بنمشي من النقطة ونقبل الجار لو قريب من اللي جنبه (فرق محلي) وكمان
       جوّه حد اللون العام. الفرق المحلي هو اللي بيخلّي الطريق يفضل ماشي مع الضباب
       بدل ما يقف، والحد العام هو اللي بيمنع القفز على حاجة تانية. */
    const keep=growRegion(a,mw,mh,+m.color.ux,+m.color.uy,{
     dY:Math.max(10,Math.min(36,LT*.2)),dC:Math.max(8,CT*1.9),
     gY:Math.min(LT,70),gC:Math.max(8,CT*2.2),kY,ncb,ncr});
    const R=Math.max(2,Math.round(4*mw/540));
    const near=dilate(keep,mw,mh,R);
    for(let p=0;p<N;p++)al[p]=al[p]*near[p];
   }catch(e){}
  }
  const sc=mw/Math.max(1,(cvEl()||{}).width||mw);      /* البكسلات المطلوبة على كادر المعاينة */
  const ch=Math.round((m.color.choke||0)*sc),fe=Math.round((m.color.feather||0)*sc);
  if(ch>0)al=erode(al,mw,mh,ch);
  if(fe>0)al=boxBlur(al,mw,mh,fe);
  for(let p=0;p<N;p++){const v=al[p];al[p]=v<.02?0:(v>.98?1:v)}
  return al}

 /* التحديد الذكي: بعد مفتاح اللون بنسيب الجزء المتصل بالنقطة اللي المستخدم دوس عليها
    بس. الأسفلت والورق الأخضر ممكن يكونوا قريبين في اللون، بس مش متصلين ببعض. */
 function keepConnected(al,w,h,ux,uy,th){
  const N=w*h;
  let sx=Math.round(clamp(ux,0,1)*(w-1)),sy=Math.round(clamp(uy,0,1)*(h-1));
  const idx=(x,y)=>y*w+x,TH=th||.2;
  let seed=-1;
  if(al[idx(sx,sy)]>=TH)seed=idx(sx,sy);
  else{for(let r=1;r<=Math.max(w,h)&&seed<0;r++){
    for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
     if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
     const x=sx+dx,y=sy+dy;if(x<0||y<0||x>=w||y>=h)continue;
     if(al[idx(x,y)]>=TH){seed=idx(x,y);break}}
    }}
  const out=new Float32Array(N);
  if(seed<0)return out;
  const seen=new Uint8Array(N),st=new Int32Array(N);let sp=0;
  st[sp++]=seed;seen[seed]=1;
  while(sp){const p=st[--sp];const x=p%w,y=(p-x)/w;
   if(x>0&&!seen[p-1]&&al[p-1]>=TH){seen[p-1]=1;st[sp++]=p-1}
   if(x<w-1&&!seen[p+1]&&al[p+1]>=TH){seen[p+1]=1;st[sp++]=p+1}
   if(y>0&&!seen[p-w]&&al[p-w]>=TH){seen[p-w]=1;st[sp++]=p-w}
   if(y<h-1&&!seen[p+w]&&al[p+w]>=TH){seen[p+w]=1;st[sp++]=p+w}
  }
  for(let i=0;i<N;i++)out[i]=seen[i]?1:0;
  return out}


 /* نمو إقليمي محلي: من نقطة البداية، نقبل الجار لو الفرق بينه وبين اللي جنبه صغير
    (سطوع وكروما) وكمان لونه في حدود اللون المختار. بيمشي مع التدرّج (ضباب/إضاءة)
    وبيقف عند الحدود الحادة. */
 function growRegion(d,w,h,ux,uy,o){
  const out=new Float32Array(w*h),seen=new Uint8Array(w*h),st=new Int32Array(w*h);
  const px=i=>d[i*4], py=i=>d[i*4+1], pc=i=>d[i*4+2];
  let sp=0;
  const idx=(x,y)=>y*w+x;
  let sx=Math.round(clamp(ux,0,1)*(w-1)),sy=Math.round(clamp(uy,0,1)*(h-1));
  let seed=-1,bd=1e9;
  for(let r=0;r<=6&&seed<0;r++){
   for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    const x=sx+dx,y=sy+dy;if(x<0||y<0||x>=w||y>=h)continue;
    const i=idx(x,y);
    const Y=0.299*px(i)+0.587*py(i)+0.114*pc(i);
    const dist=Math.abs(Y-uy*0)+0; /* البذرة = أول بكسل متاح */
    if(dist<bd){bd=dist;seed=i;break}
   }
  }
  if(seed<0)seed=idx(sx,sy);
  st[sp++]=seed;seen[seed]=1;out[seed]=1;
  while(sp){
   const p=st[--sp],x=p%w,y=(p-x)/w;
   const Yp=0.299*px(p)+0.587*py(p)+0.114*pc(p);
   const [cbp,crp]=cbcr(px(p),py(p),pc(p));
   const kp=128/Math.max(24,Yp+32);
   for(let n=0;n<4;n++){
    const nx=x+(n===0?-1:n===1?1:0),ny=y+(n===2?-1:n===3?1:0);
    if(nx<0||ny<0||nx>=w||ny>=h)continue;
    const q=idx(nx,ny);if(seen[q])continue;
    const Yq=0.299*px(q)+0.587*py(q)+0.114*pc(q);
    const [cbq,crq]=cbcr(px(q),py(q),pc(q));
    const kq=128/Math.max(24,Yq+32);
    if(Math.abs(Yq-Yp)>o.dY)continue;
    if(Math.hypot(cbq*kq-cbp*kp,crq*kq-crp*kp)>o.dC)continue;
    /* الحد العام: البكسل لازم يفضل قريب من اللون اللي اتاختار (بهامش واسع) */
    if(Math.abs(Yq-o.kY)>o.gY)continue;
    if(Math.hypot(cbq*kq-o.ncb,crq*kq-o.ncr)>o.gC)continue;
    seen[q]=1;out[q]=1;st[sp++]=q;
   }
  }
  return out}

 /* توسيع قناع ثنائي (dilate) بنافذة مربعة */
 function dilate(src,w,h,r){
  if(r<1)return src;
  const t=new Float32Array(w*h),o=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let m=0;const a=Math.max(0,x-r),b=Math.min(w-1,x+r);
   for(let k=a;k<=b;k++)if(src[y*w+k]>m){m=src[y*w+k];break}t[y*w+x]=m}
  for(let x=0;x<w;x++)for(let y=0;y<h;y++){
   let m=0;const a=Math.max(0,y-r),b=Math.min(h-1,y+r);
   for(let k=a;k<=b;k++)if(t[k*w+x]>m){m=t[k*w+x];break}o[y*w+x]=m}
  return o}

 function pathMask(m,mw,mh,sig,cid){
  const p=m.path,cv=tmpCanvas(mw,mh),g=cv.getContext("2d");
  const pts=(p.pts||[]).map(q=>[q[0]*mw,q[1]*mh]);
  const fe=Math.max(0,+p.feather||0)*mw/1080;
  g.clearRect(0,0,mw,mh);
  if(fe>.4){try{g.filter="blur("+fe.toFixed(2)+"px)"}catch(e){}}
  g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
  if(p.closed!==false)g.closePath();
  g.fillStyle="#fff";
  if(p.fill!==false)g.fill();
  if(p.stroke&&p.stroke.on&&+p.stroke.w>0){
   g.strokeStyle="#fff";g.lineWidth=Math.max(1,(+p.stroke.w)*mw/1080);g.lineJoin="round";g.stroke()}
  g.filter="none";
  if(m.inv){const inv=tmpCanvas(mw,mh),ig=inv.getContext("2d");
   ig.fillStyle="#fff";ig.fillRect(0,0,mw,mh);
   ig.globalCompositeOperation="destination-out";ig.drawImage(cv,0,0);
   ig.globalCompositeOperation="source-over";
   MC.set(cid,{sig,cv:inv});if(MC.size>8)MC.delete(MC.keys().next().value);
   return inv}
  MC.set(cid,{sig,cv});if(MC.size>8)MC.delete(MC.keys().next().value);
  return cv}

 /* ---------- الرسم: الماسك بيتطبق على الكليب ---------- */
 const T1=tmpCanvas(2,2),T2=tmpCanvas(2,2);
 function fit(cv,w,h){if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}return cv}

 /* بعض مسارات الرسم (كاميرا 3D مثلًا) بتبعت نسخة مقصوصة من الكليب من غير
  selmask — فبندوّر على الكليب الأصلي بنفس الـid ونقرأ الماسك منه. */
 function ownOf(c){
  if(!c)return null;
  if(c.selmask&&c.selmask.on)return c;
  try{const L=(window.S&&S.clips)||[];for(let i=0;i<L.length;i++){const k=L[i];
   if(k.id===c.id&&k.selmask&&k.selmask.on)return k}}catch(_){}
  return null;
 }
 function drawMasked(ctx,c,t,w,h,raw){
  const owner=ownOf(c)||c;
  const m=owner.selmask;
  const cv=ctx.canvas;if(!cv||!cv.width||!cv.height)return raw.call(this,ctx,c,t,w,h);
  const W=cv.width,H=cv.height;
  const mask=maskFor(owner,t,W,H);
  if(!mask)return raw.call(this,ctx,c,t,w,h);
  const A=fit(T1,W,H),a=A.getContext("2d");
  a.setTransform(1,0,0,1,0,0);a.globalCompositeOperation="source-over";a.globalAlpha=1;a.filter="none";a.clearRect(0,0,W,H);
  try{a.setTransform(ctx.getTransform())}catch(e){a.setTransform(1,0,0,1,0,0)}
  window.__selInner=1;try{raw.call(this,a,c,t,w,h)}finally{window.__selInner=0}
  a.setTransform(1,0,0,1,0,0);
  if(window.__selShowMask){
   a.globalCompositeOperation="source-over";a.clearRect(0,0,W,H);
   a.fillStyle="#0b0f17";a.fillRect(0,0,W,H);a.drawImage(mask,0,0,W,H);
  }else if(c.tint&&c.tint.on){
   const B=fit(T2,W,H),b=B.getContext("2d",{willReadFrequently:true});
   b.setTransform(1,0,0,1,0,0);b.globalCompositeOperation="source-over";b.clearRect(0,0,W,H);
   b.drawImage(A,0,0);
   tintCanvas(b,W,H,c.tint);
   b.globalCompositeOperation="destination-in";b.drawImage(mask,0,0,W,H);b.globalCompositeOperation="source-over";
   a.globalCompositeOperation="destination-in";a.drawImage(mask,0,0,W,H);a.globalCompositeOperation="source-over";
   a.drawImage(B,0,0);
  }else{
   const amt=clamp(m.amt===undefined?1:+m.amt,0,1);
   if(amt<1){a.globalCompositeOperation="source-over";a.globalAlpha=1-amt;a.fillStyle="#fff";a.fillRect(0,0,W,H);a.globalAlpha=1}
   a.globalCompositeOperation=m.inv?"destination-out":"destination-in";
   a.drawImage(mask,0,0,W,H);
   a.globalCompositeOperation="source-over";
  }
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
  ctx.drawImage(A,0,0);ctx.restore();
 }


 /* ---------- الخط المتحرك على المسار (Trim Paths + Stroke Style) ---------- */
 function drawStroke(ctx,c,t,W,H){
  const p=c&&c.selmask&&c.selmask.path,d=p&&p.draw;
  if(!d||!d.on)return;
  const pts=(p.pts||[]).map(q=>[q[0]*W,q[1]*H]);
  if(pts.length<2)return;
  const Q=p.closed?pts.concat([[pts[0][0],pts[0][1]]]):pts;
  const cum=[0];let tot=0;
  for(let i=1;i<Q.length;i++){tot+=Math.hypot(Q[i][0]-Q[i-1][0],Q[i][1]-Q[i-1][1]);cum.push(tot)}
  if(tot<2)return;
  const dur=Math.max(.05,+d.dur||.5),delay=Math.max(0,+d.delay||0);
  const prog=clamp((t-(c.start||0)-delay)/dur,0,1);
  if(prog>=1&&d.keep===false)return;
  const a0=clamp((+d.a||0)/100,0,1),b0=clamp((d.b===undefined?100:+d.b)/100,0,1);
  const lo=Math.min(a0,b0),hi=Math.max(a0,b0);
  const from=tot*lo,to=from+tot*(hi-lo)*prog;
  if(to-from<.5)return;
  const lw=Math.max(.6,W*clamp(+d.w||1.1,.05,8)/100);
  const P2=new Path2D();let started=false;
  for(let i=1;i<Q.length;i++){
   const s=cum[i-1],e=cum[i];if(e<from)continue;
   const L=Math.max(1e-6,e-s);
   const u0=Math.max(0,(from-s)/L),u1=Math.min(1,(to-s)/L);
   if(u1<=0)break;
   const x0=Q[i-1][0]+(Q[i][0]-Q[i-1][0])*u0,y0=Q[i-1][1]+(Q[i][1]-Q[i-1][1])*u0;
   const x1=Q[i-1][0]+(Q[i][0]-Q[i-1][0])*u1,y1=Q[i-1][1]+(Q[i][1]-Q[i-1][1])*u1;
   if(!started){P2.moveTo(x0,y0);started=true}else P2.lineTo(x0,y0);
   P2.lineTo(x1,y1);
   if(e>=to)break;
  }
  if(!started)return;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=lw;
  const col=d.col||"#ffff00";ctx.strokeStyle=col;
  if(d.shadow){ctx.save();ctx.shadowColor="rgba(0,0,0,.8)";ctx.shadowBlur=lw*1.2;
   ctx.shadowOffsetX=lw*.9;ctx.shadowOffsetY=lw*.9;ctx.stroke(P2);ctx.restore()}
  if(d.glow){ctx.save();ctx.shadowColor=col;ctx.shadowBlur=lw*2*(+d.glowR||1);ctx.stroke(P2);ctx.restore()}
  ctx.stroke(P2);
  ctx.restore();
 }

 /* Tint: تدرّج بين لون غامق ولون فاتح حسب سطوع البكسل (زي Tint في AE) */
 let TLUT=null,TLUTKEY="";
 function tintLUT(dark,light){
  const key=dark+light;if(TLUT&&TLUTKEY===key)return TLUT;
  const [dr,dg,db]=hex2rgb(dark),[lr,lg,lb]=hex2rgb(light);
  const t=new Uint8ClampedArray(256*3);
  for(let i=0;i<256;i++){const u=i/255;t[i*3]=dr+(lr-dr)*u;t[i*3+1]=dg+(lg-dg)*u;t[i*3+2]=db+(lb-db)*u}
  TLUT=t;TLUTKEY=key;return t}
 function tintCanvas(g,W,H,o){
  const amt=clamp(o.amt===undefined?1:+o.amt,0,1);if(amt<=0)return;
  let d;try{d=g.getImageData(0,0,W,H)}catch(e){return}
  const a=d.data,L=tintLUT(o.dark||"#0b2a12",o.light||"#7dffb0");
  for(let i=0;i<a.length;i+=4){
   if(!a[i+3])continue;
   const y=(a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722)|0;
   const j=y*3;
   a[i]=a[i]+(L[j]-a[i])*amt;a[i+1]=a[i+1]+(L[j+1]-a[i+1])*amt;a[i+2]=a[i+2]+(L[j+2]-a[i+2])*amt;
  }
  g.putImageData(d,0,0)}

 /* renderNow بتتخطى الرسم لو البصمة ما اتغيرتش — فبنجبر رسمة كاملة بعد أي تعديل */
 function rq(){try{if(window.reqFull){window.reqFull();return}}catch(_){}req()}
 /* ---------- التركيب ---------- */
 function install(){
  if(window.__gmselInstalled)return;
  if(typeof window.drawClipMB!=="function"||typeof window.drawClip!=="function"){setTimeout(install,400);return}
  window.__gmselInstalled=1;
  /* المعاينة والتصدير بيرسموا الكليب من أكتر من مسار (drawClip وdrawClipMB)،
     فالماسك لازم يتلبّس على الاتنين — وإلا الرسمة الأخيرة بتمسح اللي قبلها. */
  ["drawClipMB","drawClip"].forEach(function(nm){
   const raw=window[nm];
   window[nm]=function(ctx,c,t,w,h){
    if(window.__selInner)return raw.apply(this,arguments);
    const o=ownOf(c);
    const dr=!!(o&&o.selmask&&o.selmask.path&&o.selmask.path.draw&&o.selmask.path.draw.on);
    const mk=!!(o&&o.selmask&&o.selmask.on&&o.selmask.type!=="none");
    if(!mk&&!dr)return raw.apply(this,arguments);
    if(window.__selBusy)return raw.apply(this,arguments);
    window.__selBusy=1;
    let out;
    try{out=mk?drawMasked.call(this,ctx,c,t,w,h,raw):raw.apply(this,arguments)}
    catch(e){out=raw.apply(this,arguments)}
    finally{window.__selBusy=0}
    if(dr){try{drawStroke(ctx,o,t,ctx.canvas.width,ctx.canvas.height)}catch(e){}}
    return out;
   };
  });
 }

 /* ---------- التقاط اللون من الكادر ---------- */
 let picking=false;
 function pickAt(cx0,cy0){
  const cv=cvEl();if(!cv)return null;
  const r=cv.getBoundingClientRect();
  const x=Math.round((cx0-r.left)/Math.max(1,r.width)*cv.width);
  const y=Math.round((cy0-r.top)/Math.max(1,r.height)*cv.height);
  if(x<0||y<0||x>=cv.width||y>=cv.height)return null;
  let d;try{d=cv.getContext("2d").getImageData(clamp(x-3,0,cv.width-7),clamp(y-3,0,cv.height-7),7,7).data}catch(e){return null}
  let R=0,G=0,B=0,n=0;
  for(let i=0;i<d.length;i+=4){if(d[i+3]<16)continue;R+=d[i];G+=d[i+1];B+=d[i+2];n++}
  if(!n)return null;
  return rgb2hex(R/n,G/n,B/n)}

 function setPick(on){
  picking=!!on;
  const cv=cvEl();if(cv)cv.style.cursor=on?"crosshair":"";
  paint();
  if(on)toast("دوس على اللون اللي عايز تحدده في الكادر");
 }
 function onDown(e){
  if(!picking)return;
  const cv=cvEl();if(!cv)return;
  if(e.target!==cv)return;
  e.stopImmediatePropagation();e.preventDefault();
  const col=pickAt(e.clientX,e.clientY);
  setPick(false);
  if(!col)return;
  const c=selC();
  if(!c||c.type==="audio"){toast("اختار كليب صورة أو فيديو الأول");return}
  try{snap()}catch(_){}
  const m=c.selmask=c.selmask||{on:true,type:"color",amt:1,inv:false};
  m.on=true;m.type="color";
  const r2=cv.getBoundingClientRect();
  const ux=clamp((e.clientX-r2.left)/Math.max(1,r2.width),0,1),uy=clamp((e.clientY-r2.top)/Math.max(1,r2.height),0,1);
  m.color=Object.assign({},m.color||{},cfg,{col,ux,uy});
  MC.delete(c.id);PREV.delete(c.id);
  try{rq()}catch(_){}
  paint();
  toast("اللون اتحدد — ظبط السماحية لو محتاج");
 }
 window.addEventListener("pointerdown",onDown,true);
 addEventListener("keydown",e=>{
  if(!penOn)return;
  if(e.key==="Enter"){e.preventDefault();closePath()}
  else if(e.key==="Escape"){setPen(false)}
  else if(e.key==="Backspace"||e.key==="Delete"){
   const c=selC();const m=c&&c.selmask&&c.selmask.path;
   if(m&&m.pts.length){e.preventDefault();try{snap()}catch(_){}m.pts.pop();MC.delete(c.id);rq();drawOverlay()}
  }
 },true);
 addEventListener("resize",()=>{if(penOn){place();drawOverlay()}});

 /* ---------- القلم: مسار مغلق بإيد المستخدم ---------- */
 let penOn=false,dragPt=-1,ov=null,ox=null,penDPR=1;
 const HIT=14;
 function pathOf(c,make){
  if(!c)return null;
  if(!c.selmask||c.selmask.type!=="path"){
   if(!make)return null;
   try{snap()}catch(_){}
   c.selmask={on:true,type:"path",amt:1,inv:false,path:{pts:[],closed:false,feather:6,fill:true,stroke:{on:false,w:10}}};
  }
  const m=c.selmask;
  m.path=m.path||{pts:[],closed:false,feather:6,fill:true,stroke:{on:false,w:10}};
  m.path.pts=m.path.pts||[];
  m.path.stroke=m.path.stroke||{on:false,w:10};
  return m;
 }
 function overlay(){
  if(!ov){ov=document.createElement("canvas");ov.id="selOv";
   ov.style.cssText="position:fixed;z-index:62;display:none;border-radius:4px";
   document.body.appendChild(ov);ox=ov.getContext("2d")}
  return ov}
 function place(){
  const cv=cvEl();if(!cv||!ov)return;
  const r=cv.getBoundingClientRect();
  penDPR=Math.min(2,window.devicePixelRatio||1);
  ov.style.left=r.left+"px";ov.style.top=r.top+"px";
  ov.style.width=r.width+"px";ov.style.height=r.height+"px";
  ov.width=Math.max(2,Math.round(r.width*penDPR));ov.height=Math.max(2,Math.round(r.height*penDPR));
 }
 function drawOverlay(){
  if(!ov||!ox)return;
  ox.setTransform(1,0,0,1,0,0);ox.clearRect(0,0,ov.width,ov.height);
  const c=selC();const m=c&&c.selmask&&c.selmask.type==="path"?c.selmask:null;
  if(!m||!m.path)return;
  const W=ov.width,H=ov.height,pts=m.path.pts;
  ox.setTransform(1,0,0,1,0,0);
  ox.lineWidth=2*penDPR;ox.strokeStyle="#4f8cff";ox.lineJoin="round";
  if(pts.length>1){
   ox.beginPath();ox.moveTo(pts[0][0]*W,pts[0][1]*H);
   for(let i=1;i<pts.length;i++)ox.lineTo(pts[i][0]*W,pts[i][1]*H);
   if(m.path.closed)ox.closePath();
   ox.stroke();
  }
  for(let i=0;i<pts.length;i++){
   const x=pts[i][0]*W,y=pts[i][1]*H;
   ox.beginPath();ox.arc(x,y,(i===0?6:5)*penDPR,0,TAU);
   ox.fillStyle=i===0?"#ffd166":"#4f8cff";ox.fill();
   ox.lineWidth=1.5*penDPR;ox.strokeStyle="#0b0f17";ox.stroke();
  }
 }
 function uvOf(e){
  const cv=cvEl();if(!cv)return null;
  const r=cv.getBoundingClientRect();
  return [clamp((e.clientX-r.left)/Math.max(1,r.width),0,1),clamp((e.clientY-r.top)/Math.max(1,r.height),0,1)];
 }
 function hitPoint(u,v){
  const c=selC();const m=c&&c.selmask&&c.selmask.path;if(!m)return -1;
  const cv=cvEl();const r=cv.getBoundingClientRect();
  let best=-1,bd=HIT;
  m.pts.forEach((p,i)=>{const d=Math.hypot((p[0]-u)*r.width,(p[1]-v)*r.height);if(d<bd){bd=d;best=i}});
  return best;
 }
 function penDown(e){
  if(!penOn)return;
  const c=selC();
  if(!c||c.type==="audio"){toast("اختار كليب الأول");return}
  e.stopImmediatePropagation();e.preventDefault();
  const p=uvOf(e);if(!p)return;
  const m=pathOf(c,true);
  const hit=hitPoint(p[0],p[1]);
  if(e.button===2){ /* كليك يمين = احذف النقطة */
   if(hit>=0){try{snap()}catch(_){}m.path.pts.splice(hit,1);MC.delete(c.id);rq();drawOverlay()}
   return;
  }
  if(hit>=0){dragPt=hit}
  else{
   if(m.path.closed)m.path.closed=false;
   m.path.pts.push(p);dragPt=m.path.pts.length-1;
  }
  MC.delete(c.id);rq();drawOverlay();
  try{ov.setPointerCapture(e.pointerId)}catch(_){}
 }
 function penMove(e){
  if(!penOn||dragPt<0)return;
  e.stopImmediatePropagation();e.preventDefault();
  const p=uvOf(e);if(!p)return;
  const c=selC();const m=c&&c.selmask&&c.selmask.path;if(!m||!m.pts[dragPt])return;
  m.pts[dragPt]=p;
  MC.delete(c.id);rq();drawOverlay();
 }
 function penUp(e){
  if(dragPt<0)return;
  dragPt=-1;
  try{snap()}catch(_){}
  paint();
 }
 function setPen(v){
  const cv=cvEl();
  penOn=!!v;
  if(penOn){
   const c=selC();
   if(!c||c.type==="audio"){toast("اختار كليب صورة أو فيديو الأول");penOn=false;}
  }
  const o=overlay();
  if(penOn){place();o.style.display="block";o.style.pointerEvents="auto";o.style.cursor="crosshair";drawOverlay();
   toast("القلم شغال: دوس تحط نقط، اسحب النقطة تحرّكها، كليك يمين يحذفها، Enter يقفل المسار");}
  else{if(o){o.style.display="none";o.style.pointerEvents="none"}}
  if(cv)cv.style.cursor=penOn?"crosshair":"";
  paint();
 }
 function closePath(){
  const c=selC();const m=c&&c.selmask&&c.selmask.path;if(!m||m.pts.length<3)return toast("محتاج 3 نقط على الأقل");
  try{snap()}catch(_){}
  m.closed=true;c.selmask.on=true;c.selmask.type="path";MC.delete(c.id);PREV.delete(c.id);rq();drawOverlay();paint();
  toast("المسار اتقفل — الماسك شغال");
 }
 function clearPath(){
  const c=selC();const m=c&&c.selmask&&c.selmask.path;if(!m)return;
  try{snap()}catch(_){}
  m.pts=[];m.closed=false;c.selmask.on=false;MC.delete(c.id);rq();drawOverlay();paint();
 }

 /* ---------- تطبيق/مسح ---------- */
 function applyColor(){
  const c=selC();
  if(!c||c.type==="audio"){toast("اختار كليب صورة أو فيديو الأول");return}
  if(!c.selmask||!c.selmask.color||!c.selmask.color.col){toast("التقط لون الأول");return}
  try{snap()}catch(_){}
  const m=c.selmask;
  m.on=true;m.type="color";m.amt=cfg.amt;m.inv=!!cfg.inv;
  m.color=Object.assign({},m.color,{cTol:cfg.cTol,lTol:cfg.lTol,soft:cfg.soft,feather:cfg.feather,choke:cfg.choke,smooth:cfg.smooth,only:cfg.only});
  MC.delete(c.id);PREV.delete(c.id);
  try{rq();insp()}catch(_){}
  toast("الماسك اتطبق على الكليب");
 }
 function clearMask(){
  const c=selC();if(!c||!c.selmask)return;
  try{snap()}catch(_){}
  c.selmask.on=false;
  MC.delete(c.id);PREV.delete(c.id);
  try{rq();insp()}catch(_){}
  toast("الماسك اتشال");
 }

 /* ---------- اللوحة ---------- */
 let P=null,openPanel=false;
 const R=(k,lab,mn,mx,st)=>`<label class="gs-lb">${lab}<b class="gs-v" data-v="${k}">${fmt(cfg[k])}</b></label>
  <input class="gs-rg" type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${cfg[k]}">`;
 const fmt=v=>(Math.round(v*100)/100).toString();
 function denum(){
  if(!P)return;
  P.querySelectorAll("[data-nwbox],.nw-dial").forEach(el=>{try{el.remove()}catch(e){}});
 }
 function paint(){
  if(!P)return;
  const c=selC();
  const m=c&&c.selmask&&c.selmask.on?c.selmask:null;
  const col=(m&&m.color&&m.color.col)||(c&&c.selmask&&c.selmask.color&&c.selmask.color.col)||"";
  const pm=c&&c.selmask&&c.selmask.type==="path"?c.selmask.path:null;
  if(pm){cfg.pw=(pm.stroke&&pm.stroke.w)||10;cfg.pfeather=pm.feather||0}
  const dr0=(pm&&pm.draw)||{};
  const dr={on:!!dr0.on,col:dr0.col||cfg.drcol,w:dr0.w===undefined?cfg.drw:dr0.w,a:dr0.a===undefined?cfg.dra:dr0.a,
   b:dr0.b===undefined?cfg.drb:dr0.b,dur:dr0.dur===undefined?cfg.drdur:dr0.dur,delay:dr0.delay===undefined?cfg.drdelay:dr0.delay,
   glow:dr0.glow===undefined?cfg.drglow:!!dr0.glow,shadow:dr0.shadow===undefined?!!cfg.drsh:!!dr0.shadow,keep:dr0.keep!==false};
  const drOn=dr.on;
  P.innerHTML=`
   <div class="gs-hd"><b>تحديد</b><span class="gs-tag">${c?("كليب "+(c.type==="media"?"وسائط":c.type)):"مفيش كليب"}</span>
    <button class="gs-x" id="gsX" title="إغلاق">×</button></div>
   <div class="gs-sec">
    <div class="gs-sh">تحديد بلون</div>
    <div class="gs-row">
     <button class="ds-btn gs-b" id="gsPick">${picking?"دوس على الكادر…":"التقط لون"}</button>
     <span class="gs-sw" id="gsSw" style="background:${col||"#333"}"></span>
    </div>
    ${R("cTol","سماحية اللون",1,40,1)}
    ${R("lTol","سماحية السطوع",5,220,2)}
    ${R("soft","نعومة الحافة",1,60,1)}
    ${R("feather","ريشة (بكسل)",0,12,1)}
    ${R("choke","تقليص (بكسل)",0,8,1)}
    ${R("smooth","تنعيم زمني %",0,90,5)}
    ${R("amt","قوة الماسك",0,1,.05)}
    <label class="gs-ck"><input type="checkbox" id="gsOnly" ${cfg.only?"checked":""}> الجزء المتصل بالنقطة بس</label>
    <label class="gs-ck"><input type="checkbox" id="gsInv" ${cfg.inv?"checked":""}> اعكس التحديد</label>
    <div class="gs-row">
     <button class="ds-btn gs-b" id="gsApply">طبّق</button>
     <button class="ds-btn gs-b" id="gsClear">امسح</button>
    </div>
    <label class="gs-ck"><input type="checkbox" id="gsShow" ${window.__selShowMask?"checked":""}> اعرض الماسك لوحده</label>
   </div>
   <div class="gs-sec">
    <div class="gs-sh">تحديد بشكل (قلم)</div>
    <div class="gs-row">
     <button class="ds-btn gs-b" id="gsPen" style="${penOn?"border-color:#4ade80;background:#0b2a1c;":""}">${penOn?"القلم شغال":"ارسم مسار"}</button>
     <button class="ds-btn gs-b" id="gsClose">اقفل المسار</button>
    </div>
    <div class="gs-row">
     <button class="ds-btn gs-b" id="gsUndo">امسح آخر نقطة</button>
     <button class="ds-btn gs-b" id="gsDel">امسح المسار</button>
    </div>
    <label class="gs-ck"><input type="checkbox" id="gsFill" ${(!pm||pm.fill!==false)?"checked":""}> تعبئة المسار</label>
    <label class="gs-ck"><input type="checkbox" id="gsStroke" ${(pm&&pm.stroke&&pm.stroke.on)?"checked":""}> حد (stroke) برضه</label>
    ${R("pw","عرض الحد",1,40,1)}
    ${R("pfeather","ريشة المسار (بكسل)",0,40,1)}
   </div>
   <div class="gs-sec">
    <div class="gs-sh">خط متحرك على المسار</div>
    <label class="gs-ck"><input type="checkbox" id="gsDrOn" ${drOn?"checked":""}> شغّل الخط</label>
    <div class="gs-row"><input type="color" id="gsDrCol" value="${dr.col||cfg.drcol}" style="width:38px;height:30px;border:none;background:none;padding:0">
     <span style="font-size:11.5px;color:#cbd6ea">لون الخط</span></div>
    ${R("drw","السمك (% من عرض الفريم)",0.2,4,0.1)}
    ${R("dra","يبدأ من %",0,100,1)}
    ${R("drb","يخلص عند %",0,100,1)}
    ${R("drdur","مدة الرسم (ثانية)",0.1,6,0.1)}
    ${R("drdelay","تأخير (ثانية)",0,10,0.1)}
    <label class="gs-ck"><input type="checkbox" id="gsDrGlow" ${dr.glow?"checked":""}> جلو (١× السمك)</label>
    <label class="gs-ck"><input type="checkbox" id="gsDrSh" ${dr.shadow?"checked":""}> ظل</label>
    <label class="gs-ck"><input type="checkbox" id="gsDrKeep" ${dr.keep!==false?"checked":""}> يفضل ظاهر بعد ما يخلص</label>
   </div>
   <div class="gs-note">الماسك بيتحفظ مع الكليب وبيتصدّر مع الفيديو. اختار كليب صورة أو فيديو الأول.</div>`;
  const q=id=>P.querySelector("#"+id);
  q("gsX").onclick=()=>{openPanel=false;P.style.display="none";setPick(false)};
  {const hd=P.querySelector(".gs-hd");
   hd.addEventListener("pointerdown",e=>{
    if(e.target.closest("button"))return;
    const r=P.getBoundingClientRect(),ox0=e.clientX-r.left,oy0=e.clientY-r.top;
    hd.classList.add("dragging");
    const mv=ev=>{
     const x=clamp(ev.clientX-ox0,4,innerWidth-r.width-4),y=clamp(ev.clientY-oy0,4,innerHeight-60);
     P.style.left=x+"px";P.style.top=y+"px";P.style.bottom="auto";
    };
    const up=()=>{hd.classList.remove("dragging");removeEventListener("pointermove",mv);removeEventListener("pointerup",up);
     try{localStorage.setItem(LS+".pos",JSON.stringify({x:P.getBoundingClientRect().left,y:P.getBoundingClientRect().top}))}catch(_){}};
    addEventListener("pointermove",mv);addEventListener("pointerup",up);
    e.preventDefault();
   });
   try{const j=JSON.parse(localStorage.getItem(LS+".pos")||"null");
    if(j&&isFinite(j.x)){P.style.left=j.x+"px";P.style.top=j.y+"px";P.style.bottom="auto"}}catch(_){}
  }
  q("gsPick").onclick=()=>setPick(!picking);
  P.querySelectorAll(".gs-rg").forEach(inp=>{
   inp.oninput=()=>{const k=inp.dataset.k;cfg[k]=+inp.value;saveCfg();
    const b=P.querySelector('[data-v="'+k+'"]');if(b)b.textContent=fmt(+inp.value);
    const cc=selC(),mm=cc&&cc.selmask&&cc.selmask.type==="path"?cc.selmask.path:null;
    if(mm&&(k==="pw"||k==="pfeather")){
     if(k==="pw")mm.stroke.w=+inp.value;else mm.feather=+inp.value;
     MC.delete(cc.id);rq();return;
    }
    if(mm&&k.indexOf("dr")===0){
     const map={drw:"w",dra:"a",drb:"b",drdur:"dur",drdelay:"delay"};
     const f=map[k];if(!f)return;
     mm.draw=mm.draw||{on:true,col:cfg.drcol};mm.draw[f]=+inp.value;rq();return;
    }
    if(c&&c.selmask&&c.selmask.on&&c.selmask.type==="color"){applyColorLive(c)}else rq()};
  });
  q("gsOnly").onchange=e=>{cfg.only=e.target.checked;saveCfg();
   const cc=selC();if(cc&&cc.selmask&&cc.selmask.color){cc.selmask.color.only=cfg.only;applyColorLive(cc)}else rq()};
  q("gsInv").onchange=e=>{cfg.inv=e.target.checked;saveCfg();
   if(c&&c.selmask&&c.selmask.on){applyColorLive(c)}else rq()};
  q("gsShow").onchange=e=>{window.__selShowMask=e.target.checked;rq()};
  q("gsPen").onclick=()=>setPen(!penOn);
  q("gsClose").onclick=()=>closePath();
  q("gsUndo").onclick=()=>{const cc=selC();const mm=cc&&cc.selmask&&cc.selmask.path;
   if(mm&&mm.pts.length){try{snap()}catch(_){}mm.pts.pop();MC.delete(cc.id);rq();drawOverlay();paint()}};
  q("gsDel").onclick=()=>clearPath();
  q("gsFill").onchange=e=>{const cc=selC();const mm=pathOf(cc,false);if(!mm)return;mm.path.fill=e.target.checked;MC.delete(cc.id);rq()};
  q("gsStroke").onchange=e=>{const cc=selC();const mm=pathOf(cc,false);if(!mm)return;mm.path.stroke.on=e.target.checked;MC.delete(cc.id);rq();paint()};
  const drPath=()=>{const cc=selC();const mm=pathOf(cc,false);return mm?mm.path:null};
  const drWrite=()=>{const p=drPath();if(!p)return null;
   p.draw=Object.assign({col:cfg.drcol,w:cfg.drw,a:cfg.dra,b:cfg.drb,dur:cfg.drdur,delay:cfg.drdelay,
    glow:!!cfg.drglow,shadow:!!cfg.drsh,keep:!!cfg.drkeep},p.draw||{});
   return p};
  q("gsDrOn").onchange=e=>{const p=drWrite();if(!p){toast("ارسم مسار بالقلم الأول");e.target.checked=false;return}
   if(e.target.checked)try{snap()}catch(_){}
   p.draw.on=e.target.checked;rq();paint()};
  q("gsDrCol").oninput=e=>{const p=drWrite();if(!p)return;cfg.drcol=e.target.value;saveCfg();p.draw.col=e.target.value;rq()};
  q("gsDrGlow").onchange=e=>{const p=drWrite();if(!p)return;cfg.drglow=e.target.checked;saveCfg();p.draw.glow=e.target.checked;rq()};
  q("gsDrSh").onchange=e=>{const p=drWrite();if(!p)return;cfg.drsh=e.target.checked;saveCfg();p.draw.shadow=e.target.checked;rq()};
  q("gsDrKeep").onchange=e=>{const p=drWrite();if(!p)return;cfg.drkeep=e.target.checked;saveCfg();p.draw.keep=e.target.checked;rq()};
  q("gsApply").onclick=()=>{applyColor();paint()};
  setTimeout(denum,30);setTimeout(denum,220);
  q("gsClear").onclick=()=>{clearMask();paint()};
 }
 function applyColorLive(c){
  const m=c.selmask;if(!m)return;
  m.amt=cfg.amt;m.inv=!!cfg.inv;
  m.color=Object.assign({},m.color,{cTol:cfg.cTol,lTol:cfg.lTol,soft:cfg.soft,feather:cfg.feather,choke:cfg.choke,smooth:cfg.smooth,only:cfg.only});
  MC.delete(c.id);PREV.delete(c.id);
  try{rq()}catch(_){}
 }

 const CSS=`
 #selP{position:fixed;left:96px;bottom:44px;z-index:80;width:306px;max-height:min(54vh,470px);overflow:auto;
  padding:10px;border-radius:14px;background:linear-gradient(160deg,#1d2440,#131828);border:1px solid #ffffff22;
  box-shadow:0 14px 30px #000a;direction:rtl;color:#e7eefc;font:12.5px/1.5 Cairo,system-ui,sans-serif;display:none}
 #selP .gs-hd{display:flex;align-items:center;gap:6px;margin-bottom:8px;cursor:grab;touch-action:none;user-select:none}
 #selP .gs-hd.dragging{cursor:grabbing}
 #selP .gs-hd b{font-size:14px;color:#fff}
 #selP .gs-tag{flex:1;font-size:11px;color:#93a4c0;background:#ffffff10;border:1px solid #ffffff1a;border-radius:8px;padding:1px 6px}
 #selP .gs-x{width:26px;height:26px;border-radius:8px;border:1px solid #ffffff22;background:#ffffff10;color:#dbe6f8;cursor:pointer}
 #selP .gs-sec{border:1px solid #ffffff1a;border-radius:10px;padding:8px;margin-bottom:8px;background:#ffffff08}
 #selP .gs-sh{font-weight:700;color:#cfe0ff;margin-bottom:6px}
 #selP .gs-row{display:flex;gap:6px;align-items:center;margin:4px 0}
 #selP .gs-b{flex:1;min-height:30px;padding:0 8px;border-radius:9px;border:1px solid #4f8cff55;background:#1b2a55;color:#e7eefc;cursor:pointer;font:inherit}
 #selP .gs-sw{width:30px;height:30px;border-radius:8px;border:1px solid #ffffff33;display:inline-block}
 #selP .gs-lb{display:flex;justify-content:space-between;font-size:11.5px;color:#cbd6ea;margin-top:6px}
 #selP .gs-v{color:#9fe0ff;direction:ltr}
 #selP .gs-rg{width:100%;margin:2px 0 0;direction:ltr}
 #selP .gs-ck{display:flex;gap:6px;align-items:center;font-size:11.5px;color:#cbd6ea;margin-top:6px}
 #selP .gs-note{font-size:11px;color:#8fa1bd;line-height:1.6}
 #bSel{display:inline-flex;align-items:center;gap:4px}
`;
 function mount(){
  if(document.getElementById("selP"))return;
  const st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
  P=document.createElement("div");P.id="selP";document.body.appendChild(P);
  {const o=overlay();o.addEventListener("pointerdown",penDown,true);o.addEventListener("pointermove",penMove,true);
   o.addEventListener("pointerup",penUp,true);o.addEventListener("pointercancel",penUp,true);
   o.addEventListener("contextmenu",e=>{if(penOn){e.preventDefault();e.stopPropagation()}},true);}
  const bar=document.getElementById("tlbar");
  let b=document.getElementById("bSel");
  if(!b){
   b=document.createElement("button");b.id="bSel";
   b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8"/><path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8"/><path d="M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16"/><path d="M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M9 12h6"/></svg> تحديد';
   b.title="تحديد عنصر بلون أو بشكل، والماسك يشتغل في المعاينة والتصدير";
   b.onclick=()=>{openPanel=!openPanel;
    if(openPanel){try{["penP","cam3P","cam3pP","b3dP"].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display="none"})}catch(e){}}
    P.style.display=openPanel?"block":"none";if(openPanel)paint();else setPick(false)};
   if(bar){const del=document.getElementById("bDel");if(del&&del.parentNode)bar.insertBefore(b,del);else bar.appendChild(b)}
   else document.body.appendChild(b);
  }
  paint();
 }

 setInterval(()=>{if(openPanel)denum()},600);
 try{install()}catch(e){console.error("gm-select install",e)}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(mount,520));
 else setTimeout(mount,520);
 setTimeout(mount,2200);
 try{addEventListener("load",()=>{try{MODS.register("sel",{label:"التحديد"})}catch(e){}}) }catch(e){}

 window.GMSEL={cfg,paint,pick:setPick,apply:applyColor,clear:clearMask,
  maskFor,state:()=>({picking,show:!!window.__selShowMask}),
  pen:setPen,closePath,clearPath,open:()=>{openPanel=true;if(P){P.style.display="block";paint()}},
  isOpen:()=>openPanel};
})();
