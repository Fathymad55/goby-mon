/* Goby mon — st-sound.js
   طبقة صوت المشهد. تسجيلات حقيقية بترخيص متحقق بس. مفيش صوت مولّد (no synthesis, no TTS).
   كل حدث له: مستوى، كتم، إزاحة تزامن، تبديل ملف، معاينة. والمتحرك المستمر بيشتغل loop
   بيقرا حالة الحركة كل فريم.

   الواجهة:
     SND.load(url)                 يقرا manifest.json (base + mix + events)
     SND.preload([ids])            يفك ترميز الملفات قبل التشغيل
     SND.fire(id,{gain,rate,when}) ضربة واحدة في لحظة
     SND.loopOn(id,{gain})         loop لمتحرك مستمر
     SND.loopOff(id) / SND.loopLevel(id,v)
     SND.setMix(v) SND.setOffset(ms) SND.mute(id,on) SND.setGain(id,v) SND.swap(id,src)
     SND.preview(id)
     SND.tick(t)                   يستدعي الأحداث المجدولة اللي عدّت بين آخر t و t الحالية
     SND.schedule(events,loops)    جدول المشهد: [{t,id,gain,rate}] و [{id,gain,from,to}]
     SND.renderOffline(dur,sr)     يخلط التراك كله لـ AudioBuffer للتصدير
   ملاحظة: أي حدث src بتاعه فاضي بيتخطى بهدوء، عشان المشهد يشتغل قبل ما الملفات توصل.
*/
(function(){
 if(window.SND)return;
 const SND={ver:"1.0",man:null,ctx:null,buf:{},mix:1,off:0,mute:{},gain:{},loops:{},log:[],lastT:null,ev:[],lp:[]};
 const AC=()=>window.AudioContext||window.webkitAudioContext;

 SND.load=async function(url){
  const r=await fetch(url,{cache:"no-store"});
  if(!r.ok)throw new Error("manifest "+r.status);
  SND.man=await r.json();
  if(SND.man.mix!=null)SND.mix=SND.man.mix;
  return SND.man;
 };
 function ctx(){ if(!SND.ctx)SND.ctx=new (AC())(); return SND.ctx }
 function def(id){ return ((SND.man&&SND.man.events)||{})[id]||{} }
 async function bufFor(id,src){
  const key=id+"|"+(src||"");
  if(SND.buf[key])return SND.buf[key];
  const e=def(id); const s0=src||e.src; if(!s0)return null;
  const c=ctx();
  const res=await fetch(((SND.man&&SND.man.base)||"")+s0,{cache:"force-cache"});
  if(!res.ok)return null;
  const ab=await res.arrayBuffer();
  const b=await c.decodeAudioData(ab);
  SND.buf[key]=b; return b;
 }
 SND.preload=async function(ids){
  for(const id of (ids||Object.keys((SND.man&&SND.man.events)||{}))){
   try{await bufFor(id)}catch(e){}
  }
  return Object.keys(SND.buf).length;
 };
 function level(id){
  const e=def(id);
  return (SND.gain[id]!=null?SND.gain[id]:(e.gain!=null?e.gain:1));
 }
 SND.fire=async function(id,o){
  o=o||{};
  if(SND.mute[id])return null;
  const b=await bufFor(id,o.src); if(!b)return null;
  const c=ctx();
  const s=c.createBufferSource(); s.buffer=b;
  s.playbackRate.value=o.rate||1;
  const g=c.createGain();
  g.gain.value=(o.gain!=null?o.gain:1)*level(id)*SND.mix;
  s.connect(g); g.connect(c.destination);
  const at=(o.when!=null?o.when:c.currentTime)+(SND.off/1000);
  const sl=o.slice||def(id).slice;
  if(sl)s.start(Math.max(at,c.currentTime),sl.start||0,sl.dur||undefined);
  else s.start(Math.max(at,c.currentTime));
  SND.log.push({id:Array.isArray(id)?id[0]:id,t:+(at).toFixed(3),g:+g.gain.value.toFixed(3)});
  if(SND.log.length>500)SND.log.shift();
  return {src:s,gain:g};
 };
 SND.loopOn=async function(id,o){
  o=o||{};
  if(SND.loops[id])return SND.loops[id];
  const b=await bufFor(id); if(!b)return null;
  const c=ctx();
  const s=c.createBufferSource(); s.buffer=b; s.loop=true;
  const g=c.createGain(); g.gain.value=(o.gain!=null?o.gain:1)*level(id)*SND.mix;
  s.connect(g); g.connect(c.destination); s.start();
  SND.loops[id]={src:s,gain:g}; return SND.loops[id];
 };
 SND.loopOff=function(id){
  const l=SND.loops[id]; if(!l)return false;
  try{l.src.stop()}catch(e){}
  delete SND.loops[id]; return true;
 };
 SND.loopLevel=function(id,v){ const l=SND.loops[id]; if(!l)return false; l.gain.gain.value=v*level(id)*SND.mix; return true };
 SND.setMix=function(v){ SND.mix=Math.max(0,Math.min(2,+v||0));
  for(const k in SND.loops)SND.loops[k].gain.gain.value=SND.loops[k].gain.gain.value; return SND.mix };
 SND.setOffset=function(ms){ SND.off=Math.round(+ms||0); return SND.off };
 SND.mute=function(id,on){ SND.mute[id]=!!on; if(on)SND.loopOff(id); return SND.mute[id] };
 SND.setGain=function(id,v){ SND.gain[id]=+v; return SND.gain[id] };
 SND.swap=function(id,src){ if(!SND.man)SND.man={events:{}}; SND.man.events[id]=SND.man.events[id]||{}; SND.man.events[id].src=src; delete SND.buf[id]; return src };
 SND.preview=function(id){ return SND.fire(id,{gain:1}) };
 SND.status=function(){ const e=(SND.man&&SND.man.events)||{}; const out=[];
  for(const k in e)out.push({id:k,src:e[k].src||null,licence:e[k].licence||null,loaded:Object.keys(SND.buf).some(x=>x===k||x.indexOf(k+"|")===0),gain:level(k),muted:!!SND.mute[k]});
  return {mix:SND.mix,offset:SND.off,events:out,fired:SND.log.length} };

 /* ---------- جدول المشهد والتزامن ---------- */
 SND.schedule=function(events,loops){
  SND.ev=(events||[]).slice().sort((a,b)=>a.t-b.t);
  SND.lp=(loops||[]).slice();
  SND.lastT=null;
  return {events:SND.ev.length,loops:SND.lp.length,span:SND.ev.length?[SND.ev[0].t,SND.ev[SND.ev.length-1].t]:null};
 };
 /* tick(t): بيتنادى كل فريم من حلقة المشهد. t هو نفس زمن المشهد، فالضربات بتقع على الحركة. */
 SND.tick=function(t){
  if(!SND.ev.length)return 0;
  if(SND.lastT==null){SND.lastT=t;return 0}
  if(t<SND.lastT-1e-6){SND.lastT=-1e-6}               /* رجوع بالزمن = إعادة تشغيل: بنعدّي على أول الأحداث */
  let n=0;
  const now=(SND.ctx?SND.ctx.currentTime:0);
  for(const e of SND.ev){
   if(e.t>SND.lastT+1e-6&&e.t<=t+1e-6){
    SND.log.push({id:e.id,t:+e.t.toFixed(3),g:+(e.gain||1).toFixed(3),scheduled:1});
    if(SND.log.length>500)SND.log.shift();
    SND.fire(e.id,{gain:e.gain,rate:e.rate,when:now+Math.max(0,e.t-now*0)}); n++ }
  }
  SND.lastT=t;
  return n;
 };
 /* الخلط لملف التصدير: نفس الجدول بالظبط، بس على OfflineAudioContext */
 SND.renderOffline=async function(dur,sr){
  const c=new OfflineAudioContext(2,Math.ceil((dur||20)*(sr||48000)),sr||48000);
  const cache={};
  const get=async(id,src)=>{ const key=id+"|"+(src||""); if(cache[key]!==undefined)return cache[key];
   const e=def(id); const s0=src||e.src; if(!s0){cache[key]=null;return null}
   try{ const r=await fetch(((SND.man&&SND.man.base)||"")+s0,{cache:"force-cache"});
    const ab=await r.arrayBuffer(); const b=await c.decodeAudioData(ab); cache[key]=b; return b }
   catch(err){ cache[key]=null; return null } };
  for(const l of SND.lp){
   if(SND.mute[l.id])continue;                       /* كتم الـloop لازم يسري على التصدير كمان */
   const b=await get(l.id,l.src); if(!b)continue;
   const s=c.createBufferSource(); s.buffer=b; s.loop=true;
   const g=c.createGain(); g.gain.value=(l.gain!=null?l.gain:1)*level(l.id)*SND.mix;
   s.connect(g); g.connect(c.destination);
   s.start(Math.max(0,l.from||0), 0, Math.max(.01,(l.to!=null?l.to:dur)-(l.from||0)));
  }
  for(const e of SND.ev){
   if(SND.mute[e.id])continue;
   const b=await get(e.id,e.src); if(!b)continue;
   const s=c.createBufferSource(); s.buffer=b; s.playbackRate.value=e.rate||1;
   const g=c.createGain(); g.gain.value=(e.gain!=null?e.gain:1)*level(e.id)*SND.mix;
   s.connect(g); g.connect(c.destination);
   const sl=e.slice||def(e.id).slice;
   const at=Math.max(0,e.t+(SND.off/1000));
   if(sl)s.start(at,sl.start||0,sl.dur||undefined); else s.start(at);
  }
  return c.startRendering();
 };
 SND.exportBuffer=function(dur){return SND.renderOffline(dur||20,48000)};
 window.SND=SND;
})();
