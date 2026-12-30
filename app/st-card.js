/* Goby mon — أداة الكروت: لوح معلّق وسهم ليبل.
   المحرك في cards.js + physx.js. هنا الواجهة بس: نفس دالة الرسم في المعاينة والتصدير. */
(function(){
 if(window.STC&&STC.get&&STC.get("card"))return;
 const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const escT=function(v){return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")};
 const ASPECTS=[["16:9","عريض 16:9"],["9:16","طولي 9:16"],["1:1","مربع 1:1"],["free","نسبة حرة"]];
 const HANGS=[["none","بدون تعليق"],["chain","جنزير"],["chain2","جنزيرين"],["string","خيط"],["clip","مشبك"],["tape","لزق"],["nail","مسمار"]];
 const ALIGNS=[["top","فوق"],["center","نص"],["bottom","تحت"]];

 /* عنصر الميديا بالاسم: صورة أو فيديو. الفيديو عنصر <video> والرسم بـ drawImage بيشتغل عليه. */
 function mediaByName(nm){
  try{return (S.media||[]).find(x=>(x.kind==="image"||x.kind==="video")&&x.name===nm)||null}catch(e){return null}
 }
 /* صورة متحركة مفكوكة (GIF/WebP): بنرسم الفريم اللي عند الوقت t على كانفس صغير وبنسلّمه للكارت. */
 /* وقت الوسائط جوه المدة: يلف لآخر المدة (أو لعدد لفات محدد) وبعدها يقف على آخر فريم،
    عشان صورة متحركة قصيرة أو مقطع قصير ما يجمّدش بعد أول مرة. */
 function mediaT(p,t,dur){
  const loop=(p&&p.mLoop)!=0, rep=Math.max(0,+((p&&p.mRep)||0));
  const x=Math.max(0,t)*(+(p&&p.speed)||1);
  if(!loop||!(dur>0))return Math.max(0,Math.min(x,(dur||1e9)-0.001));
  if(rep>0){const max=dur*rep;return x>=max?dur-0.001:x%dur}
  return x%dur;
 }
 function frameAt(m,t,loop,rep){
  const F=m.frames;if(!F||!F.length)return null;
  const total=F.reduce((a,f)=>a+(f.dur||100),0)||1;
  let ms=Math.max(0,t*1000);
  if(loop!==false){
   const r=Math.max(0,+rep||0);
   if(r>0){const max=total*r;ms=ms>=max?max-1:ms%total}
   else ms=ms%total;
  } else ms=Math.min(ms,total-1);
  let acc=0;
  for(let i=0;i<F.length;i++){acc+=F[i].dur||100;if(ms<acc)return F[i]}
  return F[F.length-1];
 }
 function imgByName(nm,t,p){
  const m=mediaByName(nm);if(!m)return null;
  const loop=!(p&&p.mLoop==0), rep=+(p&&p.mRep||0);
  if((!m.frames||!m.frames.length)&&window.ANIMIMG&&m.el&&m.el.src&&!m._animTried){
   /* صورة متحركة وصلت من مشروع قديم أو من مكان تاني: بنفكها هنا مرة واحدة */
   m._animTried=1;
   ANIMIMG.fromURL(m.el.src,m.el.src).then(()=>{try{req&&req()}catch(e){}});
  }
  if((!m.frames||!m.frames.length)&&window.ANIMIMG&&m.el&&m.el.src){
   const cv=ANIMIMG.pick(m.el.src,t,loop);
   if(cv)return cv;
  }
  if(m.frames&&m.frames.length){
   const f=frameAt(m,t,loop,rep)||m.frames[0];
   const w=f.image.width||1,h=f.image.height||1;
   if(!m._cv)m._cv=document.createElement("canvas");
   if(m._cv.width!==w||m._cv.height!==h){m._cv.width=w;m._cv.height=h}
   const g=m._cv.getContext("2d");g.clearRect(0,0,w,h);g.drawImage(f.image,0,0);
   return m._cv;
  }
  return m.el||null;
 }
 /* سواقة وقت الفيديو في المعاينة. في التصدير primeAll بتظبطه بالظبط فالفرق بيبقى صفر. */
 function driveVideo(p,t){
  const m=mediaByName(p&&p.img);if(!m||m.kind!=="video"||!m.el)return;
  const v=m.el;if(!isFinite(v.duration))return;
  const want=mediaT(p,Math.max(0,t),v.duration);
  if(Math.abs(v.currentTime-want)>0.06&&!v.seeking)try{v.currentTime=want}catch(e){}
 }
 /* التصدير من الاستوديو: بنوقف فيديو الكارت على الوقت المطلوب ونستنى الـseek قبل الرسم */
 function primeOne(p,t){
  const m=mediaByName(p&&p.img);if(!m||m.kind!=="video"||!m.el)return Promise.resolve();
  const v=m.el;if(!isFinite(v.duration)||!v.duration)return Promise.resolve();
  const want=mediaT(p,Math.max(0,t),v.duration);
  if(Math.abs(v.currentTime-want)<0.002)return Promise.resolve();
  return new Promise(res=>{let done=false;
   const fin=()=>{if(done)return;done=true;try{v.removeEventListener("seeked",fin)}catch(e){}clearTimeout(tm);res()};
   try{v.addEventListener("seeked",fin);v.currentTime=want}catch(e){return fin()}
   const tm=setTimeout(fin,2000);
  });
 }
 /* فكّ الصورة المتحركة (GIF/WebP) بفريماتها. لو ImageDecoder مش موجود بنرجع null وبنقولها في البانل. */
 async function decodeAnimated(file){
  if(!window.ANIMIMG)return null;
  const r=await ANIMIMG.fromFile(file);
  if(!r)return null;
  return r.frames.map(f=>({image:f.cv,dur:f.dur}));
 }
 /* التصدير: نظبط فريم كل فيديو كارت قبل رسم الفريم. لو الـ seek ما ردّش في ٤ ثواني بنفشّل الفريم بدل ما نصدّر فريم غلط. */
 function primeAll(t){
  const seen=new Set(),jobs=[];
  const clips=(typeof S!=="undefined"&&S&&S.clips)||(window.S&&window.S.clips)||[];
  for(const c of clips){
   const pp=c.params||c.p||null;if(!pp||!pp.img)continue;
   const m=mediaByName(pp.img);if(!m||m.kind!=="video"||!m.el||seen.has(m))continue;
   seen.add(m);
   const v=m.el;
   if(!isFinite(v.duration)){
    /* مفيش metadata: بنستنى شوية، وبعدها بنفشل بصوت عالي بدل ما نتخطى بهدوء */
    jobs.push(new Promise((res,rej)=>{
     let done=false;
     const fin=ok=>{if(done)return;done=true;try{v.removeEventListener("loadedmetadata",on)}catch(e){}clearTimeout(tm);
      ok?res():rej(new Error("فيديو الكارت «"+m.name+"» محمّلش الـmetadata — الفريم مش هيتصدّر صح"))};
     const on=()=>fin(isFinite(v.duration));
     try{v.addEventListener("loadedmetadata",on)}catch(e){return fin(false)}
     const tm=setTimeout(()=>fin(isFinite(v.duration)),4000);
     try{if(v.preload!=="auto")v.preload="auto";if(v.networkState===0)v.load()}catch(e){}
    }));
    continue;
   }
   const local=Math.max(0,t-(+c.start||0));
   const want=Math.max(0,Math.min(v.duration-0.001,mediaT(pp,local,v.duration)+(+pp.in||0)));
   jobs.push(new Promise((res,rej)=>{
    if(Math.abs(v.currentTime-want)<0.002)return res();
    let done=false;
    const fin=ok=>{if(done)return;done=true;try{v.removeEventListener("seeked",on)}catch(e){}clearTimeout(tm);
     ok?res():rej(new Error("فيديو الكارت ما ردّش على الـ seek عند "+want.toFixed(3)+" ث — الفريم مش هيتصدّر غلط"))};
    const on=()=>fin(true);
    try{v.addEventListener("seeked",on);v.currentTime=want}catch(e){return fin(false)}
    const tm=setTimeout(()=>fin(false),4000);
   }));
  }
  return Promise.all(jobs);
 }
 function clipFromParams(p,t){
  const im=imgByName(p.img,t,p);
  const card={title:p.title||"",sub:p.sub||"",cap:p.cap||"",align:p.align||"top",
   lay:p.lay||"auto",big:p.big?1:0,tag:p.tag||"",tagCol:p.tagCol||"#c62828",
   scale:Math.max(.3,Math.min(2,+p.scale||1)),split:+p.split||.62,scrim:+p.scrim||.46,
   ph:((p.texts&&p.texts.length)||(p.shape&&p.shape!=="clean"))?0:1,
   ar:(p.aspect==="free"?Math.max(.35,Math.min(3.2,+p.ar||1.6)):0),
   hang:p.hang||"none",len:+p.len||.42,angle0:+p.angle0||0,damp:+p.damp||.11,
   idle:p.lock?0:(+p.idle||0),lock:p.lock?1:0,shadow:p.shadow?1:0,
   panel:p.panel||"#f4f1ea",ink:p.ink||"#151515",
   m3d:p.m3d?1:0,rotY:+p.rotY||0,rotSpd:+p.rotSpd||0.6,rotDir:(+p.rotDir<0?-1:1),yaw0:+p.yaw0||0,
   tiltX:+p.tiltX||0,rollK:p.rollK==null?1:+p.rollK,swAmp:+p.swAmp||1,swSpd:+p.swSpd||1,
   swDamp:p.swDamp==null?.5:+p.swDamp,chainFlex:p.chainFlex==null?.6:+p.chainFlex};
  return {start:0,dur:+p.dur||6,el:im,card:card,p:{x:.5,posx:+p.posx||.5,posy:+p.posy||.5}};
 }

 function trayArr(){if(!Array.isArray(S.cardTray))S.cardTray=[];return S.cardTray}
 function thumbOf(p){
  try{const sz=TOOL.size(p),k=150/Math.max(1,sz.w);const cv=document.createElement("canvas");
   cv.width=150;cv.height=Math.max(1,Math.round(sz.h*k));
   const g=cv.getContext("2d");g.fillStyle="#1b1b22";g.fillRect(0,0,cv.width,cv.height);
   TOOL.render(cv,p,.9,{dur:+p.dur||6});
   return cv.toDataURL("image/png")}catch(e){return""}
 }
 function trayAdd(p,label,group){
  const arr=trayArr();
  const rec={id:"ct"+Date.now().toString(36),label:(label||p.title||"كارت").slice(0,42),
   group:group||"",thumb:thumbOf(p),tpl:p.tpl||"board",params:JSON.parse(JSON.stringify(p))};
  arr.unshift(rec);if(arr.length>160)arr.pop();S.dirty=true;return rec;
 }
 function trayPlace(rec){
  if(!window.STCLIP||!STCLIP.addToTimeline)return null;
  const p=JSON.parse(JSON.stringify(rec.params||{}));
  return STCLIP.addToTimeline({tool:"card",params:p,dur:Math.max(.5,+p.dur||6)});
 }


 /* أدوات الخامة: كانفس مساعد + نويز متولّد مرة واحدة + خامة ورق (ألياف، كرمشة، كي، انحناء حواف) */
 let _off=null;
 function offCanvas(w,h){
  if(!_off)_off=document.createElement("canvas");
  if(_off.width!==w||_off.height!==h){_off.width=w;_off.height=h}
  return _off;
 }
 let _grain=null;
 function grainCanvas(){
  if(_grain)return _grain;
  const S=192;const cv=document.createElement("canvas");cv.width=S;cv.height=S;
  const g=cv.getContext("2d");const im=g.createImageData(S,S);const d=im.data;
  let seed=12345;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
  for(let i=0;i<S*S;i++){const v=200+rnd()*55;d[i*4]=v;d[i*4+1]=v;d[i*4+2]=v;d[i*4+3]=255}
  g.putImageData(im,0,0);
  g.globalAlpha=.18;g.strokeStyle="#8a8578";g.lineWidth=1;
  for(let i=0;i<26;i++){const y=rnd()*S;g.beginPath();g.moveTo(0,y);g.bezierCurveTo(S*.33,y+rnd()*6-3,S*.66,y+rnd()*6-3,S,y+rnd()*4-2);g.stroke()}
  _grain=cv;return cv;
 }
 const SHAPE_SRC={torn:"assets/paper/p5_torn.jpg",burn:"assets/paper/p6_burn.jpg"};
 let _shapes={};
 function keyCanvas(img,white){
  const c=document.createElement("canvas");c.width=img.width;c.height=img.height;
  const g=c.getContext("2d");g.drawImage(img,0,0);
  const im=g.getImageData(0,0,c.width,c.height),d=im.data,W=c.width,H=c.height;
  if(!white){
   for(let i=0;i<d.length;i+=4){
    const lum=(d[i]*.299+d[i+1]*.587+d[i+2]*.114);
    d[i+3]=Math.round(Math.max(0,Math.min(1,(lum-16)/34))*255);
   }
  }else{
   const bg=new Uint8Array(W*H);
   const isBg=function(i){const r=d[i*4],g2=d[i*4+1],b2=d[i*4+2];const mx=Math.max(r,g2,b2),mn=Math.min(r,g2,b2);return mx>232&&(mx-mn)<16};
   const q=[];
   for(let x=0;x<W;x++){q.push(x);q.push((H-1)*W+x)}
   for(let y=0;y<H;y++){q.push(y*W);q.push(y*W+W-1)}
   while(q.length){
    const i=q.pop();
    if(bg[i]||!isBg(i))continue;
    bg[i]=1;
    const x=i%W,y=(i-x)/W;
    if(x>0)q.push(i-1);
    if(x<W-1)q.push(i+1);
    if(y>0)q.push(i-W);
    if(y<H-1)q.push(i+W);
   }
   for(let i=0;i<W*H;i++)if(bg[i])d[i*4+3]=0;
  }
  g.putImageData(im,0,0);
  return c;
 }
 function shapeImg(kind){
  const src=SHAPE_SRC[kind];if(!src)return null;
  let e=_shapes[kind];
  if(e)return e.ok?e:null;
  e={img:new Image(),mask:null,ok:false};
  e.img.onload=function(){
   try{e.mask=keyCanvas(e.img,kind==="burn");e.ok=true}catch(_){e.ok=false}
  };
  e.img.onerror=function(){e.ok=false};
  e.img.src=src;_shapes[kind]=e;return null;
 }
 function drawNine(g,src,x,y,w,h,cf){
  const sw=src.width,sh=src.height;
  const cs=Math.round(Math.min(sw,sh)*(cf||0.22));
  const d0=Math.round(Math.min(w,h)*0.18);
  const sx=[0,cs,sw-cs],sW=[cs,sw-2*cs,cs];
  const dx=[x,x+d0,x+w-d0],dW=[d0,w-2*d0,d0];
  const sy=[0,cs,sh-cs],sH=[cs,sh-2*cs,cs];
  const dy=[y,y+d0,y+h-d0],dH=[d0,h-2*d0,d0];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   if(sW[i]<=0||sH[j]<=0||dW[i]<=0||dH[j]<=0)continue;
   g.drawImage(src,sx[i],sy[j],sW[i],sH[j],dx[i],dy[j],dW[i],dH[j]);
  }
 }
 let _sm={},_smN=0;
 function shapeMask(kind,w,h){
  const W=Math.max(1,Math.round(w)),H=Math.max(1,Math.round(h));
  const key=kind+"|"+W+"|"+H;
  if(_sm[key])return _sm[key];
  const te=shapeImg(kind);
  if(!te||!te.ok||!te.mask)return null;
  const mask=document.createElement("canvas");mask.width=W;mask.height=H;
  drawNine(mask.getContext("2d"),te.mask,0,0,W,H,0.22);
  if(_smN>28){_sm={};_smN=0}
  const e={mask:mask,te:te};_sm[key]=e;_smN++;return e;
 }
 const PAPER_BASE="assets/paper/p4_cream.jpg";
 const TONE={cream:{c:"#fffdf6",m:1.08},beige:{c:"#e6cba0",m:.95},kraft:{c:"#a9763f",m:.80},old:{c:"#83643e",m:.66}};
 let _base=null,_toneCache={};
 function basePaper(){
  if(_base)return _base.ok?_base.img:null;
  const e={img:new Image(),ok:false};
  e.img.onload=function(){e.ok=true};e.img.onerror=function(){e.ok=false};
  e.img.src=PAPER_BASE;_base=e;return null;
 }
 function toneTex(kind){
  const t=TONE[kind];if(!t)return null;
  if(_toneCache[kind])return _toneCache[kind];
  const base=basePaper();if(!base)return null;
  try{
   const c=document.createElement("canvas");c.width=base.width;c.height=base.height;
   const g=c.getContext("2d");g.drawImage(base,0,0);
   g.globalCompositeOperation="color";g.fillStyle=t.c;g.fillRect(0,0,c.width,c.height);
   const dk=Math.max(0,Math.min(.55,1.06-t.m));
   if(dk>0){g.globalCompositeOperation="multiply";g.globalAlpha=dk;g.fillStyle=t.c;g.fillRect(0,0,c.width,c.height)}
   g.globalAlpha=1;g.globalCompositeOperation="source-over";
   _toneCache[kind]=c;return c;
  }catch(e){return null}
 }
 let _box={f:-99,x0:0,y0:0,x1:0,y1:0};
 let _frameNo=0;
 function cardBox(g,w,h){
  if(_frameNo-_box.f<6&&_box.x1>_box.x0)return _box;
  try{
   const d=g.getImageData(0,0,w,h).data;
   let x0=w,y0=h,x1=0,y1=0;
   for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){
    if(d[(y*w+x)*4+3]>16){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
   }
   if(x1>x0&&y1>y0)_box={f:_frameNo,x0:x0,y0:y0,x1:x1,y1:y1};
  }catch(e){}
  return _box;
 }
 let _shc=null;
 function offShape(w,h){
  if(!_shc)_shc=document.createElement("canvas");
  if(_shc.width!==w||_shc.height!==h){_shc.width=w;_shc.height=h}
  return _shc;
 }
 function drawCover(g,img,x,y,w,h){
  const ir=img.width/img.height,br=w/h;
  let sw,sh,sx,sy;
  if(ir>br){sh=img.height;sw=sh*br;sx=(img.width-sw)/2;sy=0}
  else{sw=img.width;sh=sw/br;sx=0;sy=(img.height-sh)/2}
  g.drawImage(img,sx,sy,sw,sh,x,y,w,h);
 }
 function paperTexture(g,w,h,amt,kind,isTex,tm){
  kind=kind||"aged";
  const gr=grainCanvas();
  const K={
   aged :{grain:.13,scale:1,   crease:1,   burn:.30,sheen:.05,border:.20},
   kraft:{grain:.24,scale:2.6, crease:.5,  burn:.34,sheen:.02,border:.10},
   clean:{grain:.06,scale:.8,  crease:.15, burn:.10,sheen:.09,border:.34}
  }[kind]||{grain:.12,scale:1,crease:1,burn:.3,sheen:.05,border:.2};
  if(isTex){K={grain:0,scale:1,crease:.55,burn:.26,sheen:.07,border:.20}}
  g.save();
  g.globalCompositeOperation="source-atop";
  const pat=g.createPattern(gr,"repeat");
  g.save();g.scale(K.scale,K.scale);
  g.globalAlpha=K.grain*amt;g.fillStyle=pat;g.fillRect(0,0,w/K.scale,h/K.scale);
  g.restore();
  g.globalAlpha=1;
  if(K.crease>0){
   const crease=(cx,cy,ang,len,st)=>{
    g.save();g.translate(cx,cy);g.rotate(ang);
    const lg=g.createLinearGradient(0,-st,0,st);
    lg.addColorStop(0,"rgba(0,0,0,0)");lg.addColorStop(.45,"rgba(0,0,0,"+(0.10*amt*K.crease).toFixed(3)+")");
    lg.addColorStop(.55,"rgba(255,255,255,"+(0.20*amt*K.crease).toFixed(3)+")");lg.addColorStop(1,"rgba(0,0,0,0)");
    g.fillStyle=lg;g.fillRect(-len/2,-st,len,st*2);g.restore();
   };
   /* الكرمشة بتتحرك مع الطيّة: بتتشد ناحية خط الطيّة وترجع تستقر بعد ما الورق يتفرد */
   const kf=Math.max(0,Math.min(1,+tm||0));
   const k1=0.030*kf, k2=0.024*kf;
   crease(w*(.30+k1*Math.sin(kf*6.2)),h*(.62-k1*0.8*Math.cos(kf*5.1)),0.12+k1*0.9,w*.62,Math.max(3,h*.006));
   crease(w*(.68-k2*Math.sin(kf*5.4)),h*(.34+k2*0.9*Math.cos(kf*4.3)),-0.09-k2*0.8,w*.5,Math.max(2,h*.004));
  }
  const sh=g.createLinearGradient(0,0,0,h);
  sh.addColorStop(0,"rgba(255,255,255,"+(K.sheen*amt).toFixed(3)+")");
  sh.addColorStop(.35,"rgba(255,255,255,0)");
  sh.addColorStop(.72,"rgba(255,255,255,"+(K.sheen*.6*amt).toFixed(3)+")");
  sh.addColorStop(1,"rgba(0,0,0,"+(K.burn*.35*amt).toFixed(3)+")");
  g.fillStyle=sh;g.fillRect(0,0,w,h);
  const e=Math.max(6,Math.min(w,h)*(kind==="kraft"?0.075:0.05));
  const eg=(x0,y0,x1,y1,a)=>{
   const lg=g.createLinearGradient(x0,y0,x1,y1);
   lg.addColorStop(0,"rgba(0,0,0,"+(a*amt).toFixed(3)+")");lg.addColorStop(1,"rgba(0,0,0,0)");
   g.fillStyle=lg;
   if(x0===x1)g.fillRect(0,Math.min(y0,y1),w,e);else g.fillRect(Math.min(x0,x1),0,e,h);
  };
  eg(0,0,0,e,K.burn*.7);eg(0,h,0,h-e,K.burn*.85);eg(0,0,e,0,K.burn*.55);eg(w,0,w-e,0,K.burn*.55);
  if(kind==="aged"){
   g.globalAlpha=1;
   for(let i=0;i<26;i++){
    const side=i%4;const t=(i*37%100)/100;
    const x=side===0?w*t:side===1?w*t:side===2?0:w;
    const y=side===0?0:side===1?h:h*t;
    const rr=Math.min(w,h)*(0.02+((i*13)%7)/220);
    const rg=g.createRadialGradient(x,y,0,x,y,rr);
    rg.addColorStop(0,"rgba(120,80,35,"+(0.16*amt).toFixed(3)+")");rg.addColorStop(1,"rgba(120,80,35,0)");
    g.fillStyle=rg;g.beginPath();g.arc(x,y,rr,0,Math.PI*2);g.fill();
   }
  }
  g.strokeStyle="rgba(255,255,255,"+(K.border*amt).toFixed(3)+")";g.lineWidth=kind==="clean"?1.6:1.2;g.strokeRect(.8,.8,w-1.6,h-1.6);
  g.restore();
 }

 /* صوت تفريد الورق — توليد بالكود: نويز مفلتر (هاي باس + لو باس) بيتقسم لتلات مراحل
    متطابقة مع مراحل التفريدة، مع طقطقة ورق عشوائية خفيفة. بيطلع AudioBuffer جاهز. */
 function paperBuf(p){
  try{
   if(p.snd!=null&&+p.snd===0)return null;
   const unf=Math.max(0,+p.unf||0);
   if(!(unf>0.05))return null;
   const dur=Math.max(.3,+p.dur||6);
   const SR=48000,N=Math.ceil(dur*SR);
   const AC=window.AudioContext||window.webkitAudioContext;
   if(!AC)return null;
   const ac2=new AC();
   const buf=ac2.createBuffer(1,N,SR);
   try{ac2.close()}catch(e){}
   const d=buf.getChannelData(0);
   let seed=987654321;
   const rnd=function(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
   const ev=[[0,Math.min(dur,.62*unf),1],[.34*unf,Math.min(dur,.92*unf),.72],[Math.min(dur,.88*unf),Math.min(dur,unf+.38),.4]];
   for(let e2=0;e2<ev.length;e2++){
    const t0=Math.max(0,ev[e2][0]),t1=Math.max(t0+.02,ev[e2][1]),amp=ev[e2][2];
    const i0=Math.max(0,Math.floor(t0*SR)),i1=Math.min(N,Math.floor(t1*SR));
    let hp=0,lp=0,lp2=0,prev=0;
    for(let i=i0;i<i1;i++){
     const x=rnd()*2-1;
     hp=.94*(hp+x-prev);prev=x;
     lp=lp+.3*(hp-lp);
     lp2=lp2+.12*(lp-lp2);
     const u=(i-i0)/Math.max(1,i1-i0);
     const env=Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0,u))),1.5);
     const crack=(rnd()<.0018)?(rnd()*2-1)*1.8:0;
     d[i]+=(lp*0.7+lp2*0.5+crack)*env*amp*.42;
    }
   }
   let peak=0;
   for(let i=0;i<N;i++){const v=d[i]<0?-d[i]:d[i];if(v>peak)peak=v}
   if(peak>.0001){const k=Math.min(3,.5/peak);for(let i=0;i<N;i++)d[i]*=k}
   return buf;
  }catch(e){return null}
 }
 /* كانفسات مؤقتة بتتعاد بدل ما نعمل واحد جديد كل فريم */
 const _scr={};
 function scr(key,w2,h2){let c=_scr[key];if(!c)c=_scr[key]=document.createElement("canvas");
  w2=Math.max(2,Math.round(w2));h2=Math.max(2,Math.round(h2));
  if(c.width!==w2||c.height!==h2){c.width=w2;c.height=h2}
  return c}
 /* ذيل السهم: القالب «سهم ليبل» كان زرار من غير رسم — دلوقتي بيرسم ذيل ورقي تحت الكارت */
 function arrowTail(g,p,w,h){
  if((p.tpl||"board")!=="arrow") return;
  const r=(window.CARDS&&window.CARDS.lastRect)||{x:w*.2,y:h*.2,w:w*.6,h:h*.6};
  const PK=p.paperKind||"aged";
  const col={cream:"#f7f1e4",beige:"#e8d6b8",kraft:"#bb8b56",old:"#96754b"}[PK]||"#f4f1ea";
  const cx=r.x+r.w*.5, by=r.y+r.h-Math.max(1,h*.002);
  const half=Math.max(6,r.w*.1), tipY=Math.min(h-2, by+r.h*.3);
  g.save();
  g.beginPath(); g.moveTo(cx-half,by); g.lineTo(cx+half,by); g.lineTo(cx,tipY); g.closePath();
  g.fillStyle=col;
  g.shadowColor="rgba(0,0,0,.35)"; g.shadowBlur=Math.max(4,w*.012); g.shadowOffsetY=Math.max(2,h*.004);
  g.fill();
  g.restore();
 }
 const TOOL={
  id:"card",name:"كارت",cat:"كروت",icon:"▣",
  desc:"لوح معلّق أو سهم ليبل: صورة أو نص عربي، وحركة فيزيائية محسوبة بالوقت.",
  help:"الكارت بيترسم بنفس الكود في المعاينة والتصدير. الصورة بتتقصّ من غير تشويه، والنص العربي بيتصغّر ويلفّ لوحده جوه مساحته. الحركة كلها من الوقت مباشرة، فالتصدير بيطلع نفس الفريم اللي شفته.",
  defaults(){
   /* الكارت بيترسم على كانفس بمقاسه هو؛ لو خدناه من مقاس المشروع (رأسي/عريض)
      يبقى الكارت بيغطي الكادر بدل ما يطلع مربع صغير في النص */
   const PJ=(function(){try{return (typeof S!=="undefined"&&S)?S:null}catch(e){return null}})();
   const asp=PJ&&PJ.w&&PJ.h?(PJ.h>PJ.w*1.2?"9:16":(Math.abs(PJ.w-PJ.h)<PJ.w*.12?"1:1":"16:9")):"16:9";
   return {tpl:"board",aspect:asp,m3d:0,rotY:0,rotSpd:.6,rotDir:1,yaw0:0,tiltX:0,rollK:1,swAmp:1,swSpd:1,swDamp:.5,chainFlex:.6,ar:1.6,texts:[],title:"",sub:"",cap:"",align:"top",lay:"auto",scale:1,split:.62,scrim:.46,big:0,tag:"",tagCol:"#c62828",
   hang:"none",len:.42,angle0:24,damp:.11,idle:.35,lock:0,shadow:1,
   img:"",posx:.5,posy:.5,panel:"#f4f1ea",ink:"#151515",dur:6,mLoop:1,mRep:0,mEdge:.3,unf:0.8,snd:1,style:"clean",paper:.45,paperKind:"beige",torn:0,shape:"clean"}},
  size(p){
   const a=(p&&p.aspect)||"16:9";
   if(a==="free"){
    const LE=1280;
    const ar=Math.max(.35,Math.min(3.2,+((p&&p.ar)||1.6)||1.6));
    return ar>=1?{w:LE,h:Math.round(LE/ar)}:{w:Math.round(LE*ar),h:LE};
   }
   if(a==="9:16")return {w:1080,h:1920};
   if(a==="1:1")return {w:1080,h:1080};
   return {w:1280,h:720};
  },
  overlay(pv,cv,ctx){
   const SELF=this;
   try{pv.style.position=pv.style.position||"relative"}catch(e){}
   let ov=pv.querySelector("canvas.stOv");
   if(!ov){ov=document.createElement("canvas");ov.className="stOv";
    ov.style.cssText="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none";
    pv.appendChild(ov)}
   const paint=function(){
    try{
     ov.width=cv.width;ov.height=cv.height;
     const g=ov.getContext("2d");g.clearRect(0,0,ov.width,ov.height);
     const i=ctx.get().selText;const bx=(SELF._boxes||[])[i];
     if(bx){
      g.save();g.strokeStyle="#5ad1ff";g.lineWidth=Math.max(2,ov.width*.0035);
      g.setLineDash([Math.max(6,ov.width*.012),Math.max(4,ov.width*.008)]);
      g.strokeRect(bx.x,bx.y,bx.w,bx.h);
      g.setLineDash([]);g.fillStyle="#5ad1ff";
      for(const q of [[bx.x,bx.y],[bx.x+bx.w,bx.y],[bx.x,bx.y+bx.h],[bx.x+bx.w,bx.y+bx.h]]){
       g.fillRect(q[0]-ov.width*.006,q[1]-ov.width*.006,ov.width*.012,ov.width*.012)}
      g.restore();
     }
    }catch(e){}
   };
   SELF._ovPaint=paint;window.__cardOvPaint=paint;
   (function loop(){if(!ov.isConnected)return;try{paint()}catch(e){}requestAnimationFrame(loop)})();
   const toCv=function(e){const r=cv.getBoundingClientRect();
    return {x:(e.clientX-r.left)/r.width*cv.width,y:(e.clientY-r.top)/r.height*cv.height,r:r}};
   const hit=function(pt){
    const bs=SELF._boxes||[];const arr=ctx.get().texts||[];
    for(let i=bs.length-1;i>=0;i--){const b=bs[i];if(!b)continue;
     if(pt.x>=b.x-8&&pt.x<=b.x+b.w+8&&pt.y>=b.y-8&&pt.y<=b.y+b.h+8)return i}
    return -1;
   };
   let drag=null;
   cv.style.touchAction="none";cv.style.cursor="default";
   cv.onpointerdown=function(e){
    const pt=toCv(e),i=hit(pt);
    if(i<0){if(ctx.get().selText!=null){ctx.set({selText:null},true)}return}
    ctx.set({selText:i});
    const R=SELF._rect||{x:0,y:0,w:cv.width,h:cv.height};
    const arr=ctx.get().texts||[];const el=arr[i]||{};
    drag={i:i,dx:(el.x==null?.5:+el.x)*R.w-(pt.x-R.x),dy:(el.y==null?.5:+el.y)*R.h-(pt.y-R.y),R:R};
    try{cv.setPointerCapture(e.pointerId)}catch(_){}
    cv.style.cursor="grabbing";paint();
    e.preventDefault();
   };
   cv.onpointermove=function(e){
    const pt=toCv(e);
    if(!drag){const i=hit(pt);cv.style.cursor=i>=0?"grab":"default";return}
    const R=drag.R;
    const nx=Math.max(-.1,Math.min(1.1,((pt.x-R.x)+drag.dx)/R.w));
    const ny=Math.max(-.1,Math.min(1.1,((pt.y-R.y)+drag.dy)/R.h));
    const arr=(ctx.get().texts||[]).map(x=>Object.assign({},x));
    if(!arr[drag.i])return;
    arr[drag.i].x=+nx.toFixed(4);arr[drag.i].y=+ny.toFixed(4);
    ctx.set({texts:arr});
    paint();
    e.preventDefault();
   };
   cv.onpointerup=function(e){
    if(drag){drag=null;cv.style.cursor="grab";try{cv.releasePointerCapture(e.pointerId)}catch(_){}paint()}
   };
   paint();
  },
  render(cv,p,t,o){
   const g=cv.getContext("2d");
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);
   const w=cv.width,h=cv.height;
   if(!window.CARDS)return;
   driveVideo(p,Math.max(0,t||0));
   const c=clipFromParams(p,t);
   c.dur=(o&&o.dur)||p.dur||6;
   try{c.card.style=p.style||"clean"}catch(e){}
   try{const SH=(p.shape&&p.shape!=="clean")?p.shape:(p.torn?"torn":"");if(SH&&(p.tpl||"board")==="board"){c.card.panel="rgba(0,0,0,0)"}}
   catch(e){}
   try{const PK=p.paperKind||"aged";const PCOL={cream:{panel:"#f7f1e4",ink:"#2b2317"},beige:{panel:"#e8d6b8",ink:"#241a10"},kraft:{panel:"#bb8b56",ink:"#20160d"},old:{panel:"#96754b",ink:"#1a1208"}}[PK];
    const SHX=(p.shape&&p.shape!=="clean")?p.shape:(p.torn?"torn":"");if(PCOL){c.card.panel=SHX?"rgba(0,0,0,0)":PCOL.panel;c.card.ink=PCOL.ink}}catch(e){}
   /* ستايل بيفرض ورقته بنفسه (كرافت للخيط، سبورة غامقة، معدن) — غير كده لون المستخدم هو الحاكم */
   try{const fp=(window.CARDS&&window.CARDS.paperFor)?window.CARDS.paperFor(p.style||"clean"):null;
    if(fp){const PC2=fp.kind?{cream:{panel:"#f7f1e4",ink:"#2b2317"},beige:{panel:"#e8d6b8",ink:"#241a10"},kraft:{panel:"#bb8b56",ink:"#20160d"},old:{panel:"#96754b",ink:"#1a1208"}}[fp.kind]:null;
     const SHY=(p.shape&&p.shape!=="clean")?p.shape:(p.torn?"torn":"");
     if(PC2){c.card.panel=SHY?"rgba(0,0,0,0)":PC2.panel;c.card.ink=PC2.ink}
     if(fp.panel){c.card.panel=fp.panel;c.card.noTex=1}
     if(fp.ink)c.card.ink=fp.ink;
     if(fp.kind||fp.panel||fp.ink)c.card.paperLocked=1}}catch(e){}
   /* تصدير بشفافية (ألفا/كرومة): الكارت يفضل، وورقة الخلفية تتشال —
      قبل كده bgOn=0 مكانش بيتقرأ هنا خالص فالمخرج كان دايمًا فيه خلفية. */
   try{ if(p.bgOn===0||p.alphaBg||p.transparentBg){ c.card.panel="rgba(0,0,0,0)"; c.card.panelImg=null; c.card.noTex=1; } }catch(e){}
   const tt=Math.max(0,t||0);
   const unf=+p.unf||0;
   const paper=Math.max(0,Math.min(1,+p.paper||0));
   _frameNo++;
   const timg=toneTex(p.paperKind);
   try{if(timg&&timg.width)c.card.panelImg=timg}catch(e){}
   /* ستايل بيفرض لونه بنفسه: الخامة الورقية بتتشال عشان اللون يبان */
   try{if(c.card.noTex)c.card.panelImg=null}catch(e){}
   const needsOff=(unf>0&&tt<unf)||paper>0||!!timg;
   let src=cv;
   if(needsOff){
    src=offCanvas(w,h);
    const og=src.getContext("2d");
    og.setTransform(1,0,0,1,0,0);og.clearRect(0,0,w,h);
    try{CARDS.draw(og,c,tt,w,h,w*.5,h*.5)}catch(e){try{console.error("card render",e)}catch(_){}}
    try{arrowTail(og,p,w,h)}catch(e){}
    if(paper>0||timg)try{
     /* الخامة بتترسم على مساحة الكارت وظله بس، مش على الكادر كله — نفس البكسلات، مساحة أقل بكتر.
        برّه الكارت مفيش بكسلات، والـsource-atop مش بيلوّن غير اللي متلوّن. */
     const pamt=timg?Math.max(.35,paper):paper;
     const ptm=(unf>0&&tt<unf)?(1-tt/unf):0;
     const fr0=(window.CARDS&&window.CARDS.lastRect)||null;
     /* مع الأشكال (مقطوع/محروق) الماسك هو اللي بيحدد الشكل، فتقصيص الخامة على مستطيل الكارت
        كان بيسيب شرايط فاضية وسط الكارت وهو بيتحرك — بنرسم الخامة على الكادر كله وسيب الماسك يقص */
     const SHX0=(p.shape&&p.shape!=="clean")?p.shape:(p.torn?"torn":"");
     if(fr0&&fr0.w>8&&fr0.h>8&&!SHX0){
      const pd3=Math.max(10,Math.round(Math.min(fr0.w,fr0.h)*0.08));
      const x0=Math.max(0,Math.floor(fr0.x-pd3)), y0=Math.max(0,Math.floor(fr0.y-pd3));
      const x1=Math.min(w,Math.ceil(fr0.x+fr0.w+pd3));
      const y1=Math.min(h,Math.ceil(fr0.y+fr0.h*1.02+pd3+Math.max(24,fr0.h*0.12)));
      og.save();og.beginPath();og.rect(x0,y0,Math.max(2,x1-x0),Math.max(2,y1-y0));og.clip();
      paperTexture(og,w,h,pamt,p.paperKind,!!timg,ptm);
      og.restore();
     }else paperTexture(og,w,h,pamt,p.paperKind,!!timg,ptm);
    }catch(e){}
   }else{
    try{CARDS.draw(g,c,tt,w,h,w*.5,h*.5)}catch(e){try{console.error("card render",e)}catch(_){}}
   try{arrowTail(g,p,w,h)}catch(e){}
   }
   const SHK=(p.shape&&p.shape!=="clean")?p.shape:(p.torn?"torn":"");
   let skDraw=null;
   if(SHK&&SHAPE_SRC[SHK]&&(p.tpl||"board")==="board"){
    const fr0=(window.CARDS&&window.CARDS.lastRect)||null;
    let x,y,tw,th,rot=0,RAX0=0,RAY0=0;
    if(fr0&&fr0.w>8&&fr0.h>8){
     const pad=Math.max(6,Math.round(fr0.w*0.05));
     x=Math.round(fr0.x-pad);y=Math.round(fr0.y-pad);
     tw=Math.round(fr0.w+pad*2);th=Math.round(fr0.h+pad*2);
     rot=+fr0.ang||0;RAX0=fr0.ax;RAY0=fr0.ay;
    }else{
     const bx=cardBox(src.getContext("2d"),w,h);
     const pad=Math.max(6,Math.round((bx.x1-bx.x0)*0.06));
     x=Math.max(0,bx.x0-pad);y=Math.max(0,bx.y0-pad);
     tw=Math.min(w-x,(bx.x1-bx.x0)+pad*2);th=Math.min(h-y,(bx.y1-bx.y0)+pad*2);
    }
    const m=(tw>8&&th>8)?shapeMask(SHK,tw,th):null;
    if(m){
     const sg=src.getContext("2d");
     const withRot=function(fn){sg.save();if(rot){sg.translate(RAX0,RAY0);sg.rotate(rot);sg.translate(-RAX0,-RAY0)}try{fn()}finally{sg.restore()}};
     const clipMask=function(){sg.globalCompositeOperation="destination-in";sg.drawImage(m.mask,x,y);sg.globalCompositeOperation="source-over"};
     withRot(clipMask);
     if(timg&&timg.width){
      const tmp=offShape(w,h),tg=tmp.getContext("2d");
      tg.setTransform(1,0,0,1,0,0);tg.clearRect(0,0,w,h);
      tg.save();tg.beginPath();tg.rect(x,y,tw,th);tg.clip();drawCover(tg,timg,x,y,tw,th);tg.restore();
      tg.globalCompositeOperation="destination-in";tg.drawImage(m.mask,x,y);
      tg.globalCompositeOperation="source-over";
      withRot(function(){sg.globalCompositeOperation="destination-over";sg.drawImage(tmp,0,0)});
     }
     if(SHK==="burn"){
      const ch=offShape(w,h),cg=ch.getContext("2d");
      cg.setTransform(1,0,0,1,0,0);cg.clearRect(0,0,w,h);
      drawNine(cg,m.te.mask,x,y,tw,th,0.22);
      const er=document.createElement("canvas");er.width=Math.max(1,tw);er.height=Math.max(1,th);
      const eg=er.getContext("2d");eg.drawImage(m.mask,0,0);
      eg.globalCompositeOperation="destination-in";
      const rr=Math.max(2,Math.round(Math.min(tw,th)*0.035));
      for(let a2=0;a2<8;a2++){const an=a2*Math.PI/4;eg.drawImage(m.mask,Math.cos(an)*rr,Math.sin(an)*rr)}
      cg.globalCompositeOperation="destination-out";cg.drawImage(er,x,y);
      cg.globalCompositeOperation="source-atop";
      cg.globalAlpha=.45;cg.fillStyle="#3a2416";cg.fillRect(0,0,w,h);
      cg.globalAlpha=1;cg.globalCompositeOperation="source-over";
      withRot(function(){sg.drawImage(ch,0,0)});
     }
     skDraw=function(){withRot(clipMask)};
    }
   }
   const TXS=(p.texts&&p.texts.length)?p.texts:[];
   if(TXS.length){
    const tx2=src.getContext("2d");
    const fr=(window.__CARDFACE&&window.__CARDFACE.rect)||(window.CARDS&&window.CARDS.lastRect)||null;
    const rw=fr?fr.w:Math.min(w,h)*.62, rh=fr?fr.h:rw*1.28;
    const rx=fr?fr.x:(w-rw)/2, ry=fr?fr.y:(h-rh)/2;
    this._boxes=[];this._rect={x:rx,y:ry,w:rw,h:rh,cw:w,ch:h};
    tx2.save();
    tx2.direction="rtl";tx2.textAlign="center";tx2.textBaseline="middle";
    const RANG=(fr&&fr.ang)?fr.ang:0, RAX=(fr&&fr.ax!=null)?fr.ax:0, RAY=(fr&&fr.ay!=null)?fr.ay:0;
    for(let i=0;i<TXS.length;i++){
     const el=TXS[i]||{};const full=String(el.t==null?"":el.t);if(!full)continue;
     const sz=Math.max(4,Math.round(rw*(+el.s||.12)));
     const FL=(window.S&&S.fonts)||["Cairo"];
     const fam=FL[Math.max(0,Math.min(FL.length-1,+el.f||0))]||"sans-serif";
     tx2.font=(el.it?"italic ":"")+(+el.w||700)+" "+sz+"px "+fam;
     tx2.fillStyle=el.c||"#1a1208";
     const t0=Math.max(0,+el.st||0), spd=Math.max(1,+el.tws||16);
     let shown=full;
     if(el.tw==="letter"){const n=Math.max(0,Math.floor((tt-t0)*spd));shown=full.slice(0,n)}
     else if(el.tw==="word"){const ws=full.split(/\s+/).filter(Boolean);const n=Math.max(0,Math.floor((tt-t0)*spd));shown=ws.slice(0,n).join(" ")}
     else if(el.tw==="line"){const ls=full.split("\n");const n=Math.max(0,Math.floor((tt-t0)*spd));shown=ls.slice(0,n).join("\n")}
     const cxp=rx+rw*(el.x==null?.5:+el.x), cyp=ry+rh*(el.y==null?.5:+el.y);
     const pinned=(el.pin==null?1:el.pin)?1:0;
     const ROT=(pinned&&RANG)?1:0;
     if(ROT){tx2.save();tx2.translate(RAX,RAY);tx2.rotate(RANG);tx2.translate(-RAX,-RAY)}
     const olw=Math.max(0,+el.olw||0), shb=Math.max(0,+el.shb||0), shd=Math.max(0,+el.shd||0);
     const lines=String(shown).split("\n");
     const lh=sz*1.35;
     let mwMax=0;
     for(let li=0;li<lines.length;li++){
      const ln=lines[li];if(!ln)continue;
      const yy=cyp+(li-(lines.length-1)/2)*lh;
      if(shd>0||shb>0){
       tx2.save();tx2.shadowColor=el.shc||"#000000";
       tx2.shadowBlur=shb*rw/400;tx2.shadowOffsetY=shd*rw/400;
       tx2.fillText(ln,cxp,yy);tx2.restore();
      }
      if(olw>0){
       tx2.save();tx2.lineJoin="round";tx2.miterLimit=2;
       tx2.lineWidth=olw*rw/220;tx2.strokeStyle=el.olc||"#000000";
       tx2.strokeText(ln,cxp,yy);tx2.restore();
      }
      tx2.fillText(ln,cxp,yy);
      mwMax=Math.max(mwMax,tx2.measureText(ln).width);
     }
     if(this._boxes)this._boxes[i]={x:cxp-mwMax/2,y:cyp-lh*lines.length/2,w:mwMax,h:lh*lines.length};
     if(ROT)tx2.restore();
    }
    tx2.restore();
    if(skDraw)skDraw();
   }
   if(unf>0&&tt<unf){
    /* تفريدة على مرحلتين: الكارت بيبدأ مطوي، النص السفلي بيتفرد حوالين خط الطيّة الأفقي،
       وبعده النص اليمين حوالين خط طيّة رأسي، وبعدها رجّة ورق خفيفة بتستقر. الظل عند الطيّة بيخف مع الفتح. */
    const u=Math.max(0,Math.min(1,tt/unf));
    const eo=x=>1-Math.pow(1-Math.max(0,Math.min(1,x)),2.2);
    const ua=eo(u/0.55), ub=eo((u-0.38)/0.42), uc=Math.max(0,Math.min(1,(u-0.72)/0.28));
    /* الطيّة بتقع على مستطيل الكارت نفسه (CARDS.lastRect) مش على نص الكادر،
       عشان خط الطيّة والظل يفضلوا جوه حدود الورق. */
    const fr0=(window.CARDS&&window.CARDS.lastRect)||null;
    let brx,bry,brw,brh;
    if(fr0&&fr0.w>8&&fr0.h>8){brx=fr0.x;bry=fr0.y;brw=fr0.w;brh=fr0.h}
    else{brw=Math.min(w,h)*0.62;brh=brw*1.28;brx=(w-brw)*0.5;bry=(h-brh)*0.5}
    const pd2=Math.max(2,Math.min(brw,brh)*0.03);
    const X0=Math.max(0,Math.floor(brx-pd2)), X1=Math.min(w,Math.ceil(brx+brw+pd2));
    const Y0=Math.max(0,Math.floor(bry-pd2)), Y1=Math.min(h,Math.ceil(bry+brh+pd2));
    const CW=Math.max(4,X1-X0), CH=Math.max(4,Y1-Y0);
    const cX=X0+CW*0.5, cY=Y0+CH*0.5, halfH=CH*0.5, halfW=CW*0.5;
    const PANEL=(c&&c.card&&c.card.panel&&c.card.panel.indexOf("rgba(0,0,0,0)")<0)?c.card.panel:"#efe6d2";
    const rrPath=(g2,x2,y2,w2,h2,r2)=>{r2=Math.max(0,Math.min(r2,Math.min(w2,h2)*0.5));
     g2.moveTo(x2+r2,y2);g2.lineTo(x2+w2-r2,y2);g2.quadraticCurveTo(x2+w2,y2,x2+w2,y2+r2);
     g2.lineTo(x2+w2,y2+h2-r2);g2.quadraticCurveTo(x2+w2,y2+h2,x2+w2-r2,y2+h2);
     g2.lineTo(x2+r2,y2+h2);g2.quadraticCurveTo(x2,y2+h2,x2,y2+h2-r2);
     g2.lineTo(x2,y2+r2);g2.quadraticCurveTo(x2,y2,x2+r2,y2);g2.closePath()};
    /* كانفس خاص بالتفريدة — offCanvas مشترك ومستخدم للكارت نفسه، فلو استخدمناه هنا بنمسح الكارت */
    const fl=scr("fold",w,h);
    const fg=fl.getContext("2d");
    fg.setTransform(1,0,0,1,0,0);fg.clearRect(0,0,w,h);
    fg.drawImage(src,0,0,w,Math.round(cY),0,0,w,Math.round(cY));
    /* ورقة ظهر الكارت: النص اللي بيتشال بيورّي ضهر الورق مش صورة معكوسة */
    const backOf=(tg2,w2,h2,vert)=>{
     tg2.setTransform(1,0,0,1,0,0);tg2.clearRect(0,0,w2,h2);
     tg2.fillStyle=PANEL;tg2.fillRect(0,0,w2,h2);
     if(timg&&timg.width){try{tg2.globalAlpha=.18;tg2.drawImage(timg,0,0,w2,h2);tg2.globalAlpha=1}catch(e){}}
     const gr=vert?tg2.createLinearGradient(0,0,w2,0):tg2.createLinearGradient(0,0,0,h2);
     gr.addColorStop(0,"rgba(0,0,0,.09)");gr.addColorStop(.30,"rgba(255,255,255,.06)");gr.addColorStop(1,"rgba(255,255,255,.16)");
     tg2.fillStyle=gr;tg2.fillRect(0,0,w2,h2);
    };
    /* النص السفلي بيلف حوالين خط طيّة أفقي: من فوق (مطوي على وش الكارت) لحد تحت (مفرود) */
    const thA=Math.PI*ua, chA=Math.cos(thA), hb=Math.abs(chA)*halfH;
    if(hb>0.5){
     const dx=CW*0.035*Math.abs(chA)*0.5;
     const tfl=scr("foldTop",CW,hb);
     const tg=tfl.getContext("2d");
     if(chA>0)backOf(tg,tfl.width,tfl.height,false);
     else tg.drawImage(src,X0,Math.round(cY),CW,Math.round(halfH),0,0,tfl.width,tfl.height);
     tg.globalCompositeOperation="source-atop";
     tg.fillStyle="rgba(0,0,0,"+(0.13*Math.abs(Math.sin(thA))).toFixed(3)+")";
     tg.fillRect(0,0,tfl.width,tfl.height);
     tg.globalCompositeOperation="source-over";
     fg.save();
     fg.beginPath();rrPath(fg,brx,bry,brw,brh,Math.min(brw,brh)*0.03);fg.clip();
     fg.translate(0,cY);
     if(chA>0)fg.scale(1,-1);
     fg.drawImage(tfl,X0+dx,0,CW-dx*2,hb);
     fg.restore();
     /* حرف الورق عند نهاية النص المطوي */
     const eY=chA>0?cY-hb:cY+hb;
     fg.save();fg.beginPath();rrPath(fg,brx,bry,brw,brh,Math.min(brw,brh)*0.03);fg.clip();
     fg.fillStyle="rgba(255,255,255,"+(0.18*Math.abs(Math.sin(thA))+0.05).toFixed(3)+")";
     fg.fillRect(brx,eY-1,brw,1.6);
     fg.fillStyle="rgba(0,0,0,"+(0.20*Math.abs(Math.sin(thA))+0.06).toFixed(3)+")";
     fg.fillRect(brx,eY+0.6,brw,1.4);
     fg.restore();
     /* ظل الطيّة ولمعة الحرف — مقصوصين على عرض الورق */
     const band=Math.max(3,Math.min(halfH*0.14,hb*0.3));
     const sg2=fg.createLinearGradient(0,cY-band,0,cY+band);
     sg2.addColorStop(0,"rgba(0,0,0,0)");
     sg2.addColorStop(.45,"rgba(0,0,0,"+(0.46*Math.abs(Math.sin(thA))).toFixed(3)+")");
     sg2.addColorStop(.55,"rgba(255,255,255,"+(0.07*Math.abs(Math.sin(thA))).toFixed(3)+")");
     sg2.addColorStop(1,"rgba(0,0,0,0)");
     fg.save();fg.beginPath();fg.rect(X0+dx,cY-band,CW-dx*2,band*2);fg.clip();
     fg.fillStyle=sg2;fg.fillRect(X0+dx,cY-band,CW-dx*2,band*2);fg.restore();
    }
    /* النص اليمين بيلف حوالين خط طيّة رأسي: من الشمال (مطوي) لحد اليمين (مفرود) */
    if(ub>0){
     const thB=Math.PI*ub, chB=Math.cos(thB), wb=Math.abs(chB)*halfW;
     const fr2=scr("foldR",w,h);
     const rg2=fr2.getContext("2d");
     rg2.setTransform(1,0,0,1,0,0);rg2.clearRect(0,0,w,h);
     rg2.drawImage(fl,0,0);
     rg2.clearRect(cX-1,Y0-2,Math.ceil(halfW)+3,CH+4);
     if(wb>0.5){
      const tfr=scr("foldRT",wb,CH);
      const trg=tfr.getContext("2d");
      if(chB>0)backOf(trg,tfr.width,tfr.height,true);
      else trg.drawImage(fl,Math.round(cX),Y0,Math.round(halfW),CH,0,0,tfr.width,tfr.height);
      trg.globalCompositeOperation="source-atop";
      trg.fillStyle="rgba(0,0,0,"+(0.12*Math.abs(Math.sin(thB))).toFixed(3)+")";
      trg.fillRect(0,0,tfr.width,tfr.height);
      trg.globalCompositeOperation="source-over";
      rg2.save();
      rg2.beginPath();rrPath(rg2,brx,bry,brw,brh,Math.min(brw,brh)*0.03);rg2.clip();
      if(chB>0){rg2.translate(cX,0);rg2.scale(-1,1);rg2.drawImage(tfr,0,Y0,wb,CH)}
      else rg2.drawImage(tfr,cX,Y0,wb,CH);
      rg2.restore();
      const eX=chB>0?cX-wb:cX+wb;
      rg2.save();rg2.beginPath();rrPath(rg2,brx,bry,brw,brh,Math.min(brw,brh)*0.03);rg2.clip();
      rg2.fillStyle="rgba(255,255,255,"+(0.16*Math.abs(Math.sin(thB))+0.05).toFixed(3)+")";
      rg2.fillRect(eX-1,bry,1.6,brh);
      rg2.fillStyle="rgba(0,0,0,"+(0.18*Math.abs(Math.sin(thB))+0.06).toFixed(3)+")";
      rg2.fillRect(eX+0.6,bry,1.4,brh);
      rg2.restore();
      const b2=Math.max(3,Math.min(halfW*0.14,wb*0.34));
      const vg=rg2.createLinearGradient(cX-b2,0,cX+b2,0);
      vg.addColorStop(0,"rgba(0,0,0,0)");
      vg.addColorStop(.45,"rgba(0,0,0,"+(0.44*Math.abs(Math.sin(thB))).toFixed(3)+")");
      vg.addColorStop(.55,"rgba(255,255,255,"+(0.06*Math.abs(Math.sin(thB))).toFixed(3)+")");
      vg.addColorStop(1,"rgba(0,0,0,0)");
      rg2.save();rg2.beginPath();rg2.rect(cX-b2,Y0,b2*2,CH);rg2.clip();
      rg2.fillStyle=vg;rg2.fillRect(cX-b2,Y0,b2*2,CH);rg2.restore();
     }
     fg.setTransform(1,0,0,1,0,0);fg.clearRect(0,0,w,h);fg.drawImage(fr2,0,0);
    }
    const wob=uc<1?(1-uc)*Math.sin(u*Math.PI*9)*h*0.006:0;
    g.drawImage(fl,0,wob);
   }else if(needsOff){
    g.drawImage(src,0,0);
   }
   /* كي الورق: بعد ما الكارت يتفرد بيرتاح على الورق بموجة صغيرة بتخف لحد ما يستقر */
   const iron=(p.iron==null?0.45:Math.max(0,Math.min(1.5,+p.iron||0)));
   const ti=(tt-unf);
   if(iron>0&&unf>0&&ti>0&&ti<iron){
    const pr=1-ti/iron;
    const amp=Math.max(2.0,h*0.006)*pr*pr;
    const bands=30, bh2=Math.ceil(h/bands);
    const ou=scr("iron",w,h);
    const og2=ou.getContext("2d");
    og2.setTransform(1,0,0,1,0,0);og2.clearRect(0,0,w,h);
    for(let i2=0;i2<bands;i2++){
     const yy=i2*bh2, hh=Math.min(bh2,h-yy);
     if(hh<=0)break;
     const off=Math.sin(i2*0.85+ti*20)*amp;
     og2.drawImage(cv,0,yy,w,hh,off,yy,w,hh);
    }
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.drawImage(ou,0,0);
   }
  },
  /* أصوات الكارت: بتتحسب من نفس فيزياء الحركة اللي cards.js بيرسم بيها،
     فالضربة بتقع على الحركة نفسها مش على ساعة الحيط. */
  sounds(p,dur){
   const ev=[],anc={};
   if(!p||p.lock)return {events:ev,anchors:anc};
   dur=Math.max(.5,+dur||+p.dur||6);
   const g=9.81;
   const len=Math.max(.06,+p.len||.42);
   const L=len*1.7;                                   /* نفس طول البندول اللي cards.js بيحسبه */
   const w0=Math.sqrt(g/L);
   const z=Math.max(0,+p.damp||.11);
   const wd=w0*Math.sqrt(Math.max(0,1-z*z))||w0;
   const A=Math.abs(+p.angle0||0);
   ev.push({t:.02,id:"chain_drop",gain:1});            /* لحظة الفك: رنة الجنزير */
   anc.release=.02;
   if(A>=4){                                          /* الصرير عند أقصى تأرجح، بيخف مع التخميد */
    for(let k=0;k<4;k++){
     const t=(Math.PI/2+k*Math.PI)/wd;
     if(t>dur-.12)break;
     const amp=A*Math.exp(-z*w0*t);
     if(amp<2.5)break;
     ev.push({t:+t.toFixed(3),id:k%2?"swing_creak_b":"swing_creak_a",gain:+Math.min(1,amp/Math.max(6,A)*1.2).toFixed(2)});
    }
   }
   if(p.m3d&&+p.rotSpd>.05)ev.push({t:.06,id:"spin_whoosh",gain:+Math.min(1,.35+ +p.rotSpd*.3).toFixed(2)});
   anc.swing1=+(Math.PI/2/wd).toFixed(3);
   anc.swing2=+(3*Math.PI/2/wd).toFixed(3);
   anc.spin=.06;
   ev.sort((a,b)=>a.t-b.t);
   return {events:ev,anchors:anc};
  },
  ui(host,ctx){
   const p=ctx.get();
   const imgs=(()=>{try{return (S.media||[]).filter(m=>m.kind==="image"||m.kind==="video")}catch(e){return []}})();
   host.innerHTML=`
    <label class="ds-lab">الشكل</label>
    <div style="display:flex;gap:8px;align-items:center;margin:6px 0"><label class="ds-lab" style="margin:0;flex:1">نسبة الكارت (عرض ÷ طول) — للنسبة الحرة<input class="ds-in" type="range" min="0.35" max="3.2" step="0.01" id="cdAr" value="${(+p.ar||1.6).toFixed(2)}"></label><span id="cdArV" style="min-width:3.2em;text-align:center">${(+p.ar||1.6).toFixed(2)}</span></div>
<div class="ds-seg" id="cdAsp">${ASPECTS.map(([v,l])=>`<button type="button" data-v="${v}" class="${(p.aspect||"16:9")===v?"on":""}">${l}</button>`).join("")}</div>
    <label class="ds-lab" style="margin-top:8px">نوع الكارت</label>
    <div class="ds-seg" id="cdTpl">
     <button type="button" data-v="board" class="${(p.tpl||"board")==="board"?"on":""}">لوح معلّق</button>
     <button type="button" data-v="arrow" class="${p.tpl==="arrow"?"on":""}">سهم ليبل</button>
    </div>
    <label class="ds-lab" style="margin-top:8px">شكل الورق</label>
    <div class="ds-seg" id="cdShape">
     <button type="button" data-v="clean" class="${(p.shape||"clean")==="clean"?"on":""}">سليم</button>
     <button type="button" data-v="torn" class="${p.shape==="torn"?"on":""}">مقطوع الحواف</button>
     <button type="button" data-v="burn" class="${p.shape==="burn"?"on":""}">حواف محروقة</button>
    </div>
    <label class="ds-lab" style="margin-top:8px">الصورة</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <select class="ds-in" id="cdImg" style="flex:1;min-width:0">
      <option value="">بدون صورة (خانة فاضية)</option>
      ${imgs.map(m=>`<option value="${esc(m.name)}" ${p.img===m.name?"selected":""}>${esc(m.name)}${m.kind==="video"?" · فيديو":""}</option>`).join("")}
     </select>
     <button class="ds-btn" id="cdUp" style="flex:none">ارفع صورة</button>
    </div>
    <input type="file" id="cdFile" accept="image/*,video/*" style="display:none">
    <p class="ds-note" style="margin:4px 0 0">${window.ImageDecoder?"":"المتصفح ده مفيهوش ImageDecoder، فالصور المتحركة (GIF/WebP) هتطلع بأول فريم في التصدير. الفيديو مش متأثر."}</p>
    <label class="ds-lab" style="margin-top:8px">النص</label>
    <input class="ds-in" id="cdT" placeholder="العنوان" value="${esc(p.title)}">
    <input class="ds-in" id="cdS" placeholder="سطر تحت" value="${esc(p.sub)}" style="margin-top:6px">
    <input class="ds-in" id="cdC" placeholder="كابشن تحت الكارت" value="${esc(p.cap)}" style="margin-top:6px">
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">شريحة تصنيف (عاجل/تحذير)<input class="ds-in" id="cdTag" placeholder="مثال: عاجل" value="${esc(p.tag)}"></label>
     <label class="ds-lab" style="margin:0;flex:none">لونها<input class="ds-in" type="color" id="cdTagCol" value="${p.tagCol||"#c62828"}"></label>
    </div>
    <label class="ds-chk" style="margin-top:4px"><input type="checkbox" id="cdBig" ${p.big?"checked":""}><span>رقم كبير (للأرقام والإحصاءات)</span></label>
    <label class="ds-lab" style="margin-top:8px">تفريدة الكارت (ثانية — 0 = بدون تفريدة)</label>
    <input type="range" id="cdUnf" min="0" max="2.5" step="0.05" value="${+p.unf||0}" style="width:100%">
    <label class="ds-chk" style="margin-top:4px"><input type="checkbox" id="cdSnd" ${(+p.snd===0)?"":"checked"}><span>صوت تفريد الورق</span></label>
    <label class="ds-lab" style="margin-top:8px">درجة الورق</label>
    <div class="ds-seg" id="cdPaperK">
     <button type="button" data-v="cream" class="${(p.paperKind||"beige")==="cream"?"on":""}">فاتح كريمي</button>
     <button type="button" data-v="beige" class="${(p.paperKind||"beige")==="beige"?"on":""}">بيج دافي</button>
     <button type="button" data-v="kraft" class="${p.paperKind==="kraft"?"on":""}">بني كرافت</button>
     <button type="button" data-v="old" class="${p.paperKind==="old"?"on":""}">عتيق غامق</button>
    </div>
    <label class="ds-lab" style="margin-top:8px">ستايل الكارت</label>
    <select class="ds-in" id="cdStyle">${((window.CARDS&&window.CARDS.styles)||[["clean","نضيف"]]).map(([v,l])=>`<option value="${v}" ${((p.style||"clean")===v)?"selected":""}>${l}</option>`).join("")}</select>
    <label class="ds-lab" style="margin-top:6px">قوة الخامة</label>
    <input type="range" id="cdPaper" min="0" max="1" step="0.05" value="${p.paper==null?0.45:p.paper}" style="width:100%">
    <label class="ds-lab" style="margin-top:8px">محاذاة النص جوه اللوح</label>
    <div class="ds-seg" id="cdAl">${ALIGNS.map(([v,l])=>`<button type="button" data-v="${v}" class="${(p.align||"top")===v?"on":""}">${l}</button>`).join("")}</div>
    <label class="ds-lab" style="margin-top:8px">شكل الكارت (صورة + نص)</label>
    <div class="ds-seg" id="cdLay">
     <button type="button" data-v="auto" class="${(p.lay||"auto")==="auto"?"on":""}">تلقائي</button>
     <button type="button" data-v="over" class="${p.lay==="over"?"on":""}">عنوان فوق الصورة</button>
     <button type="button" data-v="under" class="${p.lay==="under"?"on":""}">صورة فوق وعنوان تحتها</button>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">حجم الكارت في الكادر<input class="ds-in" type="number" min="0.3" max="1.6" step="0.05" id="cdScale" value="${(+p.scale||1).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">نسبة الصورة<input class="ds-in" type="number" min="0.42" max="0.78" step="0.02" id="cdSplit" value="${(+p.split||.62).toFixed(2)}"></label>
    </div>
    <label class="ds-lab" style="margin-top:8px">الكارت 2D ولا 3D</label>
    <div class="ds-seg" id="cd3d">
     <button type="button" data-v="0" class="${p.m3d?"":"on"}">مسطّح 2D</button>
     <button type="button" data-v="1" class="${p.m3d?"on":""}">مجسّم 3D (النص على السطح)</button>
    </div>
    <div id="cd3dBox" style="display:${p.m3d?"block":"none"};margin-top:6px">
     <div class="ds-row" style="gap:6px;align-items:center">
      <label class="ds-lab" style="margin:0;flex:1">زاوية اللف (درجة)<input class="ds-in" type="number" min="0" max="80" step="1" id="cdRotY" value="${Math.round(+p.rotY||0)}"></label>
      <label class="ds-lab" style="margin:0;flex:1">سرعة اللف<input class="ds-in" type="number" min="0" max="4" step="0.05" id="cdRotSpd" value="${(+p.rotSpd||.6).toFixed(2)}"></label>
     </div>
     <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
      <label class="ds-lab" style="margin:0;flex:1">اتجاه اللف<input class="ds-in" type="number" min="-1" max="1" step="2" id="cdRotDir" value="${(+p.rotDir<0?-1:1)}"></label>
      <label class="ds-lab" style="margin:0;flex:1">زاوية ثابتة<input class="ds-in" type="number" min="-80" max="80" step="1" id="cdYaw0" value="${Math.round(+p.yaw0||0)}"></label>
     </div>
     <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
      <label class="ds-lab" style="margin:0;flex:1">ميل رأسي (درجة)<input class="ds-in" type="number" min="-70" max="70" step="1" id="cdTiltX" value="${Math.round(+p.tiltX||0)}"></label>
      <label class="ds-lab" style="margin:0;flex:1">مقدار الترجمح<input class="ds-in" type="number" min="0" max="3" step="0.05" id="cdSwAmp" value="${(+p.swAmp||1).toFixed(2)}"></label>
     </div>
     <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
      <label class="ds-lab" style="margin:0;flex:1">سرعة الترجمح<input class="ds-in" type="number" min="0" max="4" step="0.05" id="cdSwSpd" value="${(+p.swSpd||1).toFixed(2)}"></label>
      <label class="ds-lab" style="margin:0;flex:1">التخميد<input class="ds-in" type="number" min="0" max="1" step="0.05" id="cdSwDamp" value="${(+(p.swDamp==null?.5:p.swDamp)).toFixed(2)}"></label>
     </div>
     <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
      <label class="ds-lab" style="margin:0;flex:1">تفاعل السلسلة<input class="ds-in" type="number" min="0" max="1" step="0.05" id="cdChainF" value="${(+(p.chainFlex==null?.6:p.chainFlex)).toFixed(2)}"></label>
      <label class="ds-lab" style="margin:0;flex:1">دوران مع الترجمح<input class="ds-in" type="number" min="0" max="2" step="0.05" id="cdRollK" value="${(+(p.rollK==null?1:p.rollK)).toFixed(2)}"></label>
     </div>
     <label class="ds-lab" style="margin-top:8px">مفاتيح الحركة (حط المؤشر في الوقت اللي عايزه على التايم لاين)</label>
     <div class="ds-row" style="gap:6px;align-items:center">
      <button class="ds-btn" id="cdKf_rotY" style="flex:1;padding:3px 4px;font-size:11px">◆ لف</button>
      <button class="ds-btn" id="cdKf_swAmp" style="flex:1;padding:3px 4px;font-size:11px">◆ ترجمح</button>
      <button class="ds-btn" id="cdKf_chainFlex" style="flex:1;padding:3px 4px;font-size:11px">◆ سلسلة</button>
     </div>
    </div>
    <label class="ds-lab" style="margin-top:8px">الحركة</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <select class="ds-in" id="cdHang" style="flex:1;min-width:0">${HANGS.map(([v,l])=>`<option value="${v}" ${(p.hang||"chain")===v?"selected":""}>${l}</option>`).join("")}</select>
     <label class="ds-chk" style="margin:0;flex:none"><input type="checkbox" id="cdLock" ${p.lock?"checked":""}><span>ثابت</span></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">طول التعليق<input class="ds-in" type="number" min="0.05" max="0.9" step="0.02" id="cdLen" value="${(+p.len||.42).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">زاوية البداية<input class="ds-in" type="number" min="-80" max="80" step="1" id="cdAng" value="${+p.angle0||0}"></label>
    </div>
    <div class="ds-row" style="gap:6px;align-items:center;margin-top:6px">
     <label class="ds-lab" style="margin:0;flex:1">التخميد<input class="ds-in" type="number" min="0.02" max="1" step="0.01" id="cdDamp" value="${(+p.damp||.11).toFixed(2)}"></label>
     <label class="ds-lab" style="margin:0;flex:1">تمايل هادي<input class="ds-in" type="number" min="0" max="1" step="0.05" id="cdIdle" value="${(+p.idle||0).toFixed(2)}"></label>
    </div>
    <label class="ds-chk" style="margin-top:6px"><input type="checkbox" id="cdSh" ${p.shadow?"checked":""}><span>ظل تحت الكارت</span></label>
    <label class="ds-lab" style="margin-top:8px">ألوان</label>
    <div class="ds-row" style="gap:6px;align-items:center">
     <label class="ds-lab" style="margin:0;flex:1">ورق الكارت<input class="ds-in" type="color" id="cdPan" value="${p.panel||"#f4f1ea"}"></label>
     <label class="ds-lab" style="margin:0;flex:1">لون النص<input class="ds-in" type="color" id="cdInk" value="${p.ink||"#151515"}"></label>
    </div>
    <label class="ds-lab" style="margin-top:10px">نصوص على الورقة (${(p.texts||[]).length})</label>
    <div id="cdTx" style="display:flex;flex-direction:column;gap:8px;margin-top:4px"></div>
    <button class="ds-btn" id="cdTxAdd" style="width:100%;margin-top:6px">+ نص جديد على الورقة</button>
    <label class="ds-lab" style="margin-top:10px">الصينية (كروت محفوظة)</label>
    <div class="ds-acts"><button class="ds-btn pri" id="cdTrayAdd" style="flex:1">احفظ الكارت في الصينية</button>
     <button class="ds-btn" id="cdTrayFill" style="flex:none">املا بالقوالب</button></div>
    <div id="cdTrayList" style="display:flex;flex-direction:column;gap:6px;margin-top:6px"></div>
    <p class="ds-note">الكارت المحفوظ بيتنسخ على التايم لاين عند المؤشر، وتعديله بعد كده مش بيغيّر النسخ اللي اتحطت.</p>
    <p class="ds-note">الصورة بتتقصّ cover من غير تشويه. النص العربي بيتصغّر ويلفّ جوه مساحته لوحده. الحركة من الوقت مباشرة، فالمعاينة والتصدير نفس الحاجة.</p>`;

   const seg=(id,k)=>{const el=host.querySelector(id);if(!el)return;
    el.onclick=e=>{const b=e.target.closest("button");if(!b)return;
     el.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
     ctx.set({[k]:b.dataset.v},true)}};
   seg("#cdAsp","aspect");
   const arIn=host.querySelector("#cdAr");if(arIn){arIn.oninput=arIn.onchange=()=>{ctx.set({ar:+arIn.value||1.6});const v=host.querySelector("#cdArV");if(v)v.textContent=(+arIn.value||1.6).toFixed(2)}}seg("#cdTpl","tpl");seg("#cdAl","align");seg("#cdLay","lay");
   const txW=host.querySelector("#cdTx");
   const txRedraw=function(){
    if(!txW)return;
    const FL=(window.S&&S.fonts)||["Cairo"];
    const arr=(ctx.get().texts||[]);
    txW.innerHTML=arr.map(function(el,i){return `<div data-ti="${i}" style="background:rgba(255,255,255,.04);border-radius:9px;padding:6px">
      <div style="display:flex;gap:4px;align-items:center">
       <input class="ds-in" data-tk="t" value="${escT(el.t||"")}" style="flex:2;min-width:0">
       <select class="ds-in" data-tk="f" style="flex:1;min-width:0">${FL.map((f,fi)=>`<option value="${fi}" ${(+el.f||0)===fi?"selected":""}>${escT(f)}</option>`).join("")}</select>
       <input class="ds-in" type="number" data-tk="s" min="0.03" max="0.4" step="0.01" value="${(+el.s||.12).toFixed(2)}" style="width:58px">
       <input class="ds-in" type="color" data-tk="c" value="${el.c||"#1a1208"}" style="width:34px;padding:0">
       <button class="ds-btn" data-txdel="${i}" style="padding:2px 6px">✕</button>
      </div>
      <div style="display:flex;gap:4px;align-items:center;margin-top:4px">
       <span class="ds-lab" style="margin:0;flex:none;font-size:11px">حواف</span>
       <input class="ds-in" type="color" data-tk="olc" value="${el.olc||"#000000"}" style="width:34px;padding:0">
       <input class="ds-in" type="number" data-tk="olw" min="0" max="30" step="1" value="${Math.round(+el.olw||0)}" style="width:52px">
       <span class="ds-lab" style="margin:0;flex:none;font-size:11px">ظل</span>
       <input class="ds-in" type="color" data-tk="shc" value="${el.shc||"#000000"}" style="width:34px;padding:0">
       <input class="ds-in" type="number" data-tk="shd" min="0" max="60" step="1" value="${Math.round(+el.shd||0)}" style="width:48px" title="مسافة">
       <input class="ds-in" type="number" data-tk="shb" min="0" max="60" step="1" value="${Math.round(+el.shb||0)}" style="width:48px" title="بلور">
      </div>
      <div style="display:flex;gap:4px;align-items:center;margin-top:4px">
       <select class="ds-in" data-tk="w" style="flex:1;min-width:0">
        <option value="400" ${(+el.w||700)===400?"selected":""}>عادي</option>
        <option value="700" ${(+el.w||700)===700?"selected":""}>عريض</option>
        <option value="900" ${(+el.w||700)===900?"selected":""}>أسود</option>
       </select>
       <label class="ds-chk" style="margin:0;flex:none"><input type="checkbox" data-tk="it" ${el.it?"checked":""}><span>مائل</span></label>
       <label class="ds-chk" style="margin:0;flex:none"><input type="checkbox" data-tk="pin" ${(el.pin==null?1:el.pin)?"checked":""}><span>مثبّت</span></label>
       <select class="ds-in" data-tk="tw" style="flex:1;min-width:0">
        <option value="" ${!el.tw?"selected":""}>بدون كتابة</option>
        <option value="letter" ${el.tw==="letter"?"selected":""}>حرف حرف</option>
        <option value="word" ${el.tw==="word"?"selected":""}>كلمة كلمة</option>
        <option value="line" ${el.tw==="line"?"selected":""}>سطر سطر</option>
       </select>
       <input class="ds-in" type="number" data-tk="tws" min="1" max="60" step="1" value="${Math.round(+el.tws||16)}" style="width:52px" title="سرعة (وحدة/ث)">
       <input class="ds-in" type="number" data-tk="st" min="0" max="60" step="0.1" value="${(+el.st||0).toFixed(1)}" style="width:52px" title="يبدأ عند الثانية">
      </div>
     </div>`}).join("");
   };
   if(txW){
    const getT=()=>{const a=ctx.get().texts;return Array.isArray(a)?a.map(x=>Object.assign({},x)):[]};
    txW.oninput=txW.onchange=function(e){
     const row=e.target.closest("[data-ti]");if(!row)return;
     const i=+row.dataset.ti,k=e.target.dataset.tk;if(!k)return;
     const a=getT();if(!a[i])return;
     const NUM={s:1,f:1,olw:1,shd:1,shb:1,w:1,tws:1,st:1};
     if(k==="it"){a[i].it=e.target.checked?1:0}
     else if(k==="pin"){a[i].pin=e.target.checked?1:0}
     else{
      a[i][k]=NUM[k]?(+e.target.value||0):e.target.value;
      if(k==="s"&&!(+e.target.value>0))a[i][k]=.12;
      if(k==="w"&&!(+e.target.value>0))a[i][k]=700;
      if(k==="tws"&&!(+e.target.value>0))a[i][k]=16;
     }
     ctx.set({texts:a});
    };
    txRedraw();
    txW.onclick=function(e){const b=e.target.closest("[data-txdel]");if(!b)return;const a=getT();a.splice(+b.dataset.txdel,1);ctx.set({texts:a,selText:null});txRedraw()};
   }
   const txAdd=host.querySelector("#cdTxAdd");
   if(window.__cardOvPaint)setTimeout(window.__cardOvPaint,0);
   if(txAdd)txAdd.onclick=function(){
    const a=(ctx.get().texts||[]).map(x=>Object.assign({},x));
    /* كل نص جديد بيتحط تحت آخر نص بمسافة على قد ارتفاع سطره، مش فوقه في نفس النقطة */
    const s0=.12;
    const lhF=s=>Math.max(.02,+s||s0)*.94;   /* ارتفاع السطر كنسبة من ارتفاع الورقة */
    let y0=.5;
    if(a.length){
     let bot=-1;
     for(const el of a){const s=Math.max(.02,+el.s||s0),yy=(el.y==null?.5:+el.y);
      const b=yy+lhF(s)*.5;if(b>bot)bot=b}
     y0=Math.max(.08,Math.min(.92-lhF(s0)*.5,bot+lhF(s0)*.62));
    }
    a.push({t:"نص جديد",f:0,s:s0,c:"#1a1208",x:.5,y:+y0.toFixed(3)});
    ctx.set({texts:a,selText:a.length-1});txRedraw()};
   const sel=host.querySelector("#cdImg");if(sel)sel.onchange=()=>ctx.set({img:sel.value});
   /* طبقة الوسائط المشتركة: لف/تكرار + ملاءمة + حجم + تكبير + إزاحة */
   if(window.TMEDIA&&window.__TMUI!==0)try{
    const pv=document.querySelector("#stPv canvas");
    const mEl=()=>{const m=mediaByName(ctx.get().img);return (m&&(m.el||(m.frames&&m.frames[0]&&m.frames[0].image)))||null};
    if(window.__TMUI_UI!==0)TMEDIA.ui(host,ctx,{edgeDef:.3,title:"الصورة أو الفيديو",media:mEl,box:()=>{const b=TMEDIA.last;return b&&b.box}});
    if(window.__TMUI_WIRE!==0)TMEDIA.wire(document.querySelector("#stPv")||pv,ctx,{input:"#cdFile",media:mEl,box:()=>{const b=TMEDIA.last;return b&&b.box},
     sync:()=>{const c=host.querySelector("[data-tm]");if(c&&c.__sync)c.__sync()}});
   }catch(e){}


   const up=host.querySelector("#cdUp"),file=host.querySelector("#cdFile");
   if(up&&file){up.onclick=()=>file.click();
    file.onchange=async()=>{const f=file.files&&file.files[0];if(!f)return;
     try{
      const u=URL.createObjectURL(f);
      if(/^video\//i.test(f.type||"")){
       const v=document.createElement("video");v.src=u;v.muted=true;v.playsInline=true;v.preload="auto";
       await new Promise(res=>{v.onloadeddata=()=>res();v.onerror=()=>res();setTimeout(res,4000)});
       S.media.push({name:f.name,kind:"video",el:v,dur:isFinite(v.duration)?v.duration:5});
       ctx.set({img:f.name},true);
       if(sel){const o=document.createElement("option");o.value=f.name;o.textContent=f.name+" · فيديو";sel.appendChild(o);sel.value=f.name}
       try{toast("اتضاف الفيديو: "+f.name)}catch(e){}
       return;
      }
      const im=new Image();im.src=u;await im.decode();
      const rec={name:f.name,kind:"image",el:im};
      const frames=await decodeAnimated(f);
      if(frames)rec.frames=frames;
      S.media.push(rec);ctx.set({img:f.name},true);
      if(sel){const o=document.createElement("option");o.value=f.name;o.textContent=f.name+(frames?" · متحركة":"");sel.appendChild(o);sel.value=f.name}
      try{toast(frames?("صورة متحركة: "+frames.length+" فريم"):("اتضافت الصورة: "+f.name))}catch(e){}
     }catch(e){try{toast("مش قادر أقرا الملف ده")}catch(_){}}}};
   const bind=(id,k,num)=>{const el=host.querySelector(id);if(!el)return;
    el.oninput=el.onchange=()=>{const v=el.type==="checkbox"?(el.checked?1:0):(num?(+el.value||0):el.value);ctx.set({[k]:v})}};
   bind("#cdT","title");bind("#cdS","sub");bind("#cdC","cap");
  {const sEl=host.querySelector("#cdStyle");if(sEl)sEl.onchange=()=>ctx.set({style:sEl.value},true)}
  bind("#cdUnf","unf",1);const sndEl=host.querySelector("#cdSnd");if(sndEl)sndEl.onchange=()=>ctx.set({snd:sndEl.checked?1:0},true);bind("#cdPaper","paper",1);
  const shp=host.querySelector("#cdShape");
  if(shp)shp.onclick=function(e){const b=e.target.closest("button[data-v]");if(!b)return;ctx.set({shape:b.dataset.v,torn:b.dataset.v==="torn"?1:0},true);shp.querySelectorAll("button").forEach(function(x){x.classList.toggle("on",x===b)})};
  const pk=host.querySelector("#cdPaperK");
  if(pk)pk.onclick=(e)=>{const b=e.target.closest("button[data-v]");if(!b)return;ctx.set({paperKind:b.dataset.v},true);pk.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b))};
   bind("#cdTag","tag");bind("#cdTagCol","tagCol");bind("#cdBig","big");bind("#cdHang","hang");bind("#cdLock","lock");bind("#cdLen","len",1);bind("#cdAng","angle0",1);
   const list=host.querySelector("#cdTrayList");
   const paintTray=()=>{
    if(!list)return;
    const arr=trayArr();
    if(!arr.length){list.innerHTML=`<p class="ds-note" style="margin:0">لسه فاضي — ظبط الكارت واضغط «احفظ الكارت في الصينية».</p>`;return}
    let lastG=null;
    list.innerHTML=arr.map(r=>{
     const head=(r.group&&r.group!==lastG)?`<div style="font-size:11px;font-weight:700;opacity:.75;margin:6px 0 2px">${esc(r.group)}</div>`:"";
     lastG=r.group||lastG;
     return head+`<div style="display:flex;gap:6px;align-items:center;background:rgba(255,255,255,.04);border-radius:8px;padding:4px">
      <img src="${r.thumb||""}" style="width:56px;height:auto;border-radius:5px;flex:none" alt="">
      <div style="flex:1;min-width:0">
       <div style="font-size:11px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.label)}</div>
       <div style="display:flex;gap:4px;margin-top:3px">
        <button class="ds-btn" data-place="${r.id}" style="padding:2px 6px;font-size:11px">حط على التايم لاين</button>
        <button class="ds-btn" data-load="${r.id}" style="padding:2px 6px;font-size:11px">تعديل</button>
        <button class="ds-btn" data-del="${r.id}" style="padding:2px 6px;font-size:11px">×</button>
       </div>
      </div></div>`}).join("");
    list.querySelectorAll("[data-place]").forEach(b=>b.onclick=()=>{
     const r=trayArr().find(x=>x.id===b.dataset.place);if(!r)return;
     const c=trayPlace(r);
     try{toast(c?"اتحط كارت على التايم لاين (نسخة مستقلة)":"التايم لاين مش جاهز")}catch(e){}});
    list.querySelectorAll("[data-load]").forEach(b=>b.onclick=()=>{
     const r=trayArr().find(x=>x.id===b.dataset.load);if(!r)return;
     ctx.set(JSON.parse(JSON.stringify(r.params)),true)});
    list.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{
     S.cardTray=trayArr().filter(x=>x.id!==b.dataset.del);S.dirty=true;paintTray();
     try{toast("اتشال من الصينية — الصور اللي على التايم لاين زي ما هي")}catch(e){}});
   };
   const fillBtn=host.querySelector("#cdTrayFill");
   if(fillBtn)fillBtn.onclick=()=>{
    if(!window.CARDPRESETS){try{toast("مكتبة القوالب لسه بتحمّل")}catch(e){}return}
    const arr=trayArr();let n=0;
    CARDPRESETS.groups.forEach(g=>g.items.forEach(it=>{
     const id="cp:"+g.id+":"+it.label;
     if(arr.some(x=>x.id===id))return;
     const rec=trayAdd(it.params,it.label,g.name);rec.id=id;n++;
    }));
    S.dirty=true;paintTray();
    try{toast(n?("اتضاف "+n+" قالب للصينية"):"القوالب كلها موجودة في الصينية")}catch(e){}};
   const addBtn=host.querySelector("#cdTrayAdd");
   if(addBtn)addBtn.onclick=()=>{const r=trayAdd(ctx.get());paintTray();try{toast("اتحفظ في الصينية: "+r.label)}catch(e){}};
   paintTray();
   const seg3=host.querySelector("#cd3d");
   if(seg3)seg3.onclick=e=>{const b=e.target.closest("button");if(!b)return;
    seg3.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
    const on=b.dataset.v==="1";ctx.set({m3d:on?1:0},true);
    const box=host.querySelector("#cd3dBox");if(box)box.style.display=on?"block":"none"};
   bind("#cdRotY","rotY",1);bind("#cdRotSpd","rotSpd",1);bind("#cdRotDir","rotDir",1);bind("#cdYaw0","yaw0",1);
   bind("#cdTiltX","tiltX",1);bind("#cdSwAmp","swAmp",1);bind("#cdSwSpd","swSpd",1);bind("#cdSwDamp","swDamp",1);
   bind("#cdChainF","chainFlex",1);bind("#cdRollK","rollK",1);
   const kfBtn=k=>{const c=(S.clips||[]).find(x=>x.id===S.sel);
    if(!c||!c.st||c.st.tool!=="card"){try{toast("اختار الكارت على التايم لاين الأول")}catch(e){}return}
    try{if(typeof kfToggle==="function")kfToggle(c,"st."+k)}catch(e){try{toast("مش قادر أحط المفتاح")}catch(_){}}};
   ["rotY","swAmp","chainFlex"].forEach(k=>{const b=host.querySelector("#cdKf_"+k);if(b)b.onclick=()=>kfBtn(k)});
   bind("#cdScale","scale",1);bind("#cdSplit","split",1);bind("#cdDamp","damp",1);bind("#cdIdle","idle",1);bind("#cdSh","shadow");bind("#cdPan","panel");bind("#cdInk","ink");
  },
  /* صوت تفريد الورق: بيتولّد بالكود (نويز مفلتر + طقطقة) فمفيش ملف صوت مطلوب،
     وبيطلع بنفس توقيت التفريدة: فردة أولى، فردة تانية، وبعدها وقفة ورق خفيفة. */
  audioTrack(p){try{return Promise.resolve(paperBuf(p||{}))}catch(e){return Promise.resolve(null)}},
 };
 try{STC.reg(TOOL)}catch(e){}
 try{window.STC_CARD_PRIME=primeAll;TOOL.primeAll=primeAll;TOOL.primeOne=primeOne}catch(e){}
 window.CARDTOOL=TOOL;
})();
