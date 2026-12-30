/* ==========================================================
   mods.js — دورة حياة الموديولات + الجدولة التكيفية (v0.29)
   قاعدة: موديول واحد شغّال في اللحظة (التاب المفتوح)، والباقي
   suspended: بيتقفل، بيتفضّى من الكاش/الذاكرة، ومابيستهلكش CPU.
   الجدولة بتقرر كمان جودة المعاينة حسب الجهاز والحمل ووزن المشروع.
   ========================================================== */
const MODS={
 reg:{}, active:new Set(), tab:"core", log:[], ft:0, heap:0, q:null, auto:true,
 dev:{cores:navigator.hardwareConcurrency||4, mem:navigator.deviceMemory||0, gpu:"", wc:!!(window.VideoEncoder)},
 register(id,def){this.reg[id]=Object.assign({state:"off",wake:null,sleep:null,label:id},def);return this.reg[id]},
 async wake(id){const m=this.reg[id];if(!m)return;if(m.state==="active")return;
  try{if(m.wake)await m.wake()}catch(e){}
  m.state="active";this.active.add(id);this.log.push(["wake",id,Date.now()]);this.paint()},
 async sleep(id){const m=this.reg[id];if(!m)return;if(m.state!=="active")return;
  try{if(m.sleep)await m.sleep()}catch(e){}
  m.state="suspended";this.active.delete(id);this.log.push(["sleep",id,Date.now()]);this.paint()},
 async sleepAllBut(keep){for(const id in this.reg)if(id!==keep&&this.reg[id].state==="active")await this.sleep(id)},
 probe(){
  try{const c=document.createElement("canvas");const gl=c.getContext("webgl")||c.getContext("experimental-webgl");
   if(gl){const d=gl.getExtension("WEBGL_debug_renderer_info");this.dev.gpu=d?String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)).slice(0,60):"webgl";
    const lc=gl.getExtension("WEBGL_lose_context");if(lc)lc.loseContext()}}catch(e){}
  this.dev.tier=this.dev.cores>=8&&(!this.dev.mem||this.dev.mem>=8)?"high":(this.dev.cores>=4?"mid":"low");
  this.dev.label=(this.dev.cores||"?")+" كور · "+(this.dev.mem?this.dev.mem+"GB RAM":"RAM غير معلن")+" · "+(this.dev.tier==="high"?"قوي":this.dev.tier==="mid"?"متوسط":"خفيف");
  return this.dev},
 weight(){const cl=S.clips||[];let fx=0,med=0;for(const c of cl){if(c.filt&&c.filt!=="none")fx++;if(c.type==="media")med++}
  const tracks=(S.tracks||[]).length||1;
  const w=tracks*2+cl.length+fx*2+med*2;
  return {tracks,clips:cl.length,fx,med,w,tier:w>120?"ثقيل":w>40?"متوسط":"خفيف"}},
 sample(){try{if(performance.memory)this.heap=Math.round(performance.memory.usedJSHeapSize/1048576)}catch(e){}},
 plan(){const d=this.dev,w=this.weight();let q=1;
  if(d.tier==="low")q=Math.min(q,.5);
  if(w.tier==="ثقيل")q=Math.min(q,.5);
  if(w.tier==="ثقيل"&&d.tier==="low")q=Math.min(q,.25);
  if(this.ft>34&&q>.25)q=q===1?.5:.25;
  else if(this.ft<18&&q<1&&d.tier==="high"&&w.tier!=="ثقيل")q=q===.25?.5:1;
  this.q=q;return q},
 applyQuality(){if(!this.auto)return;let q=this.plan();
  try{if(window.pqManual&&pqManual()){const c=+window.__pqCeil||S.q;q=Math.min(q,c)}}catch(e){}
  try{if(window.__perfQCeil)q=Math.min(q,+window.__perfQCeil)}catch(e){}
  const tgt=QL.find(x=>Math.abs(x[0]-q)<.01);
  if(tgt&&S.q!==tgt[0]){S.q=tgt[0];try{qLabel();sizeCanvas();req()}catch(e){}}},
 onTab(t){this.tab=t;const mod=t==="wb"?"wb":t==="quran"?"quran":"core";this.sleepAllBut(mod);this.wake(mod)},
 async tick(){this.sample();this.applyQuality();this.paint()},
 paint(){const p=document.getElementById("modPill");if(!p)return;
  const on=this.active.size,tot=Object.keys(this.reg).length;
  const qn=(QL.find(x=>x[0]===S.q)||[1,"كاملة"])[1];
  p.innerHTML=(this.auto?IG("gear",13)+" تلقائي · ":IG("gear",13)+" يدوي · ")+qn+" · "+on+"/"+tot;
  p.title="الموديولات الشغالة: "+(Array.from(this.active).join(", ")||"لا شيء")+"\nالمعلّقة: "+Object.keys(this.reg).filter(k=>this.reg[k].state==="suspended").join(", ")+"\nالجهاز: "+this.dev.label+"\nوزن المشروع: "+this.weight().tier+"\nضغط الزرار للتبديل بين تلقائي/يدوي";
  p.style.cssText="display:"+(this.pillOn?"inline-flex":"none")+";align-items:center;gap:6px;font:700 11px Cairo,Tajawal,sans-serif;padding:4px 10px;border-radius:999px;background:#0006;border:1px solid var(--ln);color:var(--mu);cursor:pointer;margin-inline-start:8px";
  p.onclick=()=>{this.auto=!this.auto;this.paint()}},
 pillOn:(()=>{try{return localStorage.getItem("goby.pill")==="1"}catch(e){return false}})(),
 togglePill(){this.pillOn=!this.pillOn;try{localStorage.setItem("goby.pill",this.pillOn?"1":"0")}catch(e){}this.paint()},
 report(){return {device:this.dev,weight:this.weight(),quality:S.q,ft:Math.round(this.ft*10)/10,heapMB:this.heap,
  active:Array.from(this.active),states:Object.fromEntries(Object.entries(this.reg).map(([k,v])=>[k,v.state]))}}
};
MODS.register("core",{label:"المحرر"});
MODS.register("wb",{label:"السبورة",sleep:()=>{try{for(const k in WBCACHE)delete WBCACHE[k]}catch(e){}}});
MODS.register("quran",{label:"القرآن"});
MODS.register("gl",{label:"انتقالات GL",wake:()=>{try{if(window.glInit)glInit()}catch(e){}},
 sleep:()=>{try{const gl=window.GLE&&GLE.gl;if(gl){const lc=gl.getExtension("WEBGL_lose_context");if(lc)lc.loseContext()}if(window.GLE){GLE.gl=null;GLE.c=null;GLE.progs={};GLE.tex=[null,null]}}catch(e){}}});
MODS.register("audio",{label:"الصوت",sleep:()=>{try{if(window.actx&&actx.state==="running")actx.suspend()}catch(e){}}});
MODS.register("logo",{label:"حركة الشعار",wake:()=>{try{logoStart()}catch(e){}},sleep:()=>{try{const c=document.getElementById("logo3d");if(c&&c._raf)cancelAnimationFrame(c._raf);if(c)c._raf=0}catch(e){}}});
(function(){
 MODS.probe();
 if(typeof buildGrid==="function"){const _bg=buildGrid;buildGrid=function(){const r=_bg.apply(this,arguments);try{MODS.onTab(tab)}catch(e){}return r}}
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden){MODS.sleep("logo");MODS.sleep("gl");MODS.sleep("audio")}
  else{MODS.wake("logo");MODS.wake("gl")}
 });
 setInterval(()=>MODS.tick(),2500);
 function dock(){const top=document.querySelector("#top");if(!top||document.getElementById("modPill"))return;
  const s=document.createElement("span");s.id="modPill";top.appendChild(s);MODS.paint()}
 setTimeout(()=>{MODS.wake("core");MODS.wake("gl");MODS.wake("logo");dock()},1200);
 setTimeout(dock,2400);
 addEventListener("keydown",e=>{if(e.ctrlKey&&e.altKey&&(e.key==="d"||e.key==="D")){e.preventDefault();MODS.togglePill()}},true);
})();
window.MODS=MODS;
