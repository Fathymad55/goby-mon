/* char2d.js — شخصية 2D متصدّرة كسلسلة PNG شفافة، عنصر في مكتبة المشاهد.
   المقياس ونقطة التلامس بيقروا من char_meta.json اللي جوه الحزمة، مش مخمّنين:
   الطول الحقيقي بالمتر، وارتفاع الشخصية بالبكسل جوه الكانفس، ونقطة تلامس القدمين.
   الحزمة متضمّنة في البناء (assets/char): مفيش أي طلب نت ولا كاش — الصور من الأصول المحلية. */
window.CHAR2D=(()=>{
 const META_URL="assets/char/char_meta.json";
 /* نفس قيم char_meta.json مكتوبة هنا كأصل ثابت: الصور بتتحمّل من ملفات محلية،
    ولو قراءة الـJSON اتمنعت (file:// في ويندوز أو WebView) الشغّال بيكمل بالقياسات دي. */
 const DEFAULTS={fps:30,canvas:[512,1024],anchorX:256,anchorY:953,characterHeightPx:803,characterHeightMeters:1.65,
  sequences:{idle:{dir:"idle/",prefix:"char_",start:1,count:120,loop:true},talk:{dir:"talk/",prefix:"char_",start:1,count:145,loop:true}}};
 const S={meta:JSON.parse(JSON.stringify(DEFAULTS)),seqs:{},ready:false,err:null};
 for(const k in S.meta.sequences)S.seqs[k]={meta:S.meta.sequences[k],frames:[],loaded:false};
 S.ready=true;
 const loadImg=src=>new Promise(ok=>{
  const im=new Image();im.onload=()=>ok(im);im.onerror=()=>ok(null);
  im.decoding="async";im.src=src;
 });

 async function init(){
  if(S.p)return S.p;
  S.p=(async()=>{
   try{
    const r=await fetch(META_URL);if(!r.ok)throw new Error("meta "+r.status);
    const m=await r.json();
    if(m&&m.sequences){S.meta=Object.assign(S.meta,m);S.seqs={};
     for(const k in S.meta.sequences)S.seqs[k]={meta:S.meta.sequences[k],frames:[],loaded:false}}
   }catch(e){S.err=String(e&&e.message||e)}
   return S;
  })();
  return S.p;
 }

 async function preload(k){
  await init();
  const q=S.seqs[k];if(!q||q.loaded)return q;
  const m=q.meta,pad=n=>String(n).padStart(4,"0");
  const jobs=[];
  for(let i=0;i<m.count;i++)jobs.push(loadImg("assets/char/"+m.dir+m.prefix+pad(m.start+i)+".png"));
  q.frames=await Promise.all(jobs);
  q.loaded=q.frames.filter(Boolean).length>0;
  return q;
 }

 function frame(seq,t,fps){
  const q=S.seqs[seq||"idle"];if(!q||!q.frames.length)return null;
  const n=q.frames.length,i=((Math.floor(t*(fps||S.meta.fps||30))%n)+n)%n;
  const im=q.frames[i];
  return im&&im.complete&&im.naturalWidth?im:null;
 }

 /* الرسم: p.h = طول الشخصية كنسبة من ارتفاع الكادر، p.y = خط الأرض، p.x = مركز القدمين.
     الاتنين بيتحسبوا من إسقاط المشهد عند التركيب، فالشخصية بتقف على الأرض بمقياسها. */
 function draw(x,w,h,t,P){
  P=P||{};const meta=S.meta;if(!meta)return;
  /* الفم بيتحرك بس لو فيه صوت بيرعاه: talk محتاج speaking:true صريح، وإلا idle (فم مقفول) */
  const wantTalk=(P.seq==="talk"&&P.speaking===true&&S.seqs.talk&&S.seqs.talk.frames.length);
  const im=frame(wantTalk?"talk":"idle",t,P.fps);if(!im)return;
  const H=Math.max(2,(P.h!=null?P.h:0.24)*h);
  const sc=H/(meta.characterHeightPx||800);
  const dw=((meta.canvas&&meta.canvas[0])||512)*sc, dh=((meta.canvas&&meta.canvas[1])||1024)*sc;
  const fx=(P.x!=null?P.x:.5)*w, fy=(P.y!=null?P.y:.9)*h;
  const dx=fx-(meta.anchorX||dw/2)*sc, dy=fy-(meta.anchorY||dh)*sc;
  x.save();x.globalAlpha=(P.op!=null?P.op:1);
  if(P.flip){x.translate(fx,0);x.scale(-1,1);x.translate(-fx,0)}
  x.drawImage(im,dx,dy,dw,dh);
  x.restore();
 }

 function reg(){
  if(!window.DRAW||!DRAW.register)return false;
  const ok=DRAW.register("char2d","شخصية 2D (صور شفافة)","char",(x,w,h,t,P)=>draw(x,w,h,t,P),{h:.24,x:.5,y:.9,seq:"idle",fps:30});
  init();
  return ok;
 }

 return {init,preload,draw,reg,frame,state:()=>S,meta:()=>S.meta,
  info:()=>({ready:S.ready,err:S.err,seqs:Object.keys(S.seqs).map(k=>k+":"+(S.seqs[k].frames.length||0)).join(",")})};
})();
try{if(window.addEventListener)window.addEventListener("load",()=>{try{CHAR2D.reg()}catch(e){}});setTimeout(()=>{try{CHAR2D.reg()}catch(e){}},300)}catch(e){}
