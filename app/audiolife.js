/* audiolife.js — دورة حياة الصوت: سياق واحد مشترك + تسجيل كل مصدر صوت
   وإيقافه وفصله عند الخروج من الأداة أو التبديل أو قفل المشروع.
   السبب: كل أداة كانت بتعمل AudioContext خاص بيها وتشغّل مصادر من غير ما تقفلها،
   فالصوت كان بيفضل شغال في الخلفية ويتراكم مع كل دخول وخروج. */
(function(){
 if(window.AUDIOLIFE)return;
 const NativeAC=window.AudioContext||window.webkitAudioContext;
 if(!NativeAC)return;
 let shared=null;
 function Shared(){ if(!shared){ shared=new NativeAC(); } return shared }
 Shared.prototype=NativeAC.prototype;
 try{ window.AudioContext=Shared; window.webkitAudioContext=Shared }catch(e){}
 window.GAUDIO=()=>Shared();

 const LIVE=new Set();
 let openMark=0;
 function owner(){ try{
   if(window.STU&&STU.tool&&STU.tool.id)return STU.tool.id;
   if(window.STU&&STU.el&&STU.el.classList&&STU.el.classList.contains('on'))return (STU.tool&&STU.tool.id)||'studio';
   return '';
  }catch(e){ return '' } }
 function stopRec(r){
  try{ if(!r.stopped) r.s.stop() }catch(e){}
  try{ r.s.disconnect() }catch(e){}
  try{ if(r.s.buffer){ r.s.buffer=null } }catch(e){}
  LIVE.delete(r);
 }
 const P=NativeAC.prototype;
 if(!P.createBufferSource.__al){
  const csb=P.createBufferSource;
  const wrapped=function(){
   const s=csb.apply(this,arguments);
   const rec={s,owner:owner(),started:false,stopped:false,t:performance.now()};
   LIVE.add(rec);
   try{
    const st=s.start.bind(s);
    s.start=function(){ rec.started=true; rec.t=performance.now();
     try{ s.addEventListener('ended',()=>{ LIVE.delete(rec) }) }catch(e){}
     return st.apply(s,arguments) };
    const sp=s.stop.bind(s);
    s.stop=function(){ rec.stopped=true; return sp.apply(s,arguments) };
   }catch(e){}
   return s;
  };
  wrapped.__al=1;
  P.createBufferSource=wrapped;
 }
 window.AUDIOLIFE={
  mark(){ openMark=performance.now() },
  /* بيمسك كل مصدر اتولد من لحظة فتح الأداة — حتى اللي جاي من كولباكات متأخرة */
  stopSince(mark){ const m=mark||openMark; for(const r of [...LIVE]) if(r.t>=m) stopRec(r) },
  stopTool(id){ for(const r of [...LIVE]) if(r.owner&&(!id||r.owner===id||r.owner==='studio')) stopRec(r); AUDIOLIFE.stopSince() },
  stopAll(){ for(const r of [...LIVE]) stopRec(r) },
  stats(){ const by={}; for(const r of LIVE){ const k=r.owner||'app'; by[k]=(by[k]||0)+1 } return {live:LIVE.size,by} },
  get shared(){ return !!shared }
 };
 /* خطّافات: عند فتح أداة تانية، وعند قفل الأداة */
 function hookSTU(){
  if(!window.STU||STU.__alHooked)return false;
  STU.__alHooked=1;
  const _open=STU.openTool, _close=STU.close;
  STU.openTool=function(){ try{ AUDIOLIFE.stopTool() }catch(e){}; const r=_open.apply(this,arguments); try{ AUDIOLIFE.mark() }catch(e){}; return r };
  STU.close=function(){ const id=(this.tool&&this.tool.id)||''; const m=openMark; try{ AUDIOLIFE.stopTool(id) }catch(e){}; const r=_close.apply(this,arguments);
   try{ AUDIOLIFE.stopSince(m) }catch(e){}
   /* كنّاس متأخر: مصادر بتتولد من كولباكات بعد القفل */
   setTimeout(()=>{try{AUDIOLIFE.stopSince(m)}catch(e){}},250);
   setTimeout(()=>{try{AUDIOLIFE.stopSince(m)}catch(e){}},900);
   return r };
  return true;
 }
 if(!hookSTU()){ const t=setInterval(()=>{ if(hookSTU()) clearInterval(t) },200) }
 /* مشروع جديد / قفل: وقف كل حاجة */
 try{
  document.addEventListener('click',e=>{
   const t=e.target&&e.target.closest&&e.target.closest('#bNew,#bOpenProj,#bCloseProj');
   if(t){ try{ AUDIOLIFE.stopAll() }catch(_){} }
  },true);
 }catch(e){}
})();
