/* ==========================================================
   perf.js — قياسات حقيقية للأداء (كرت الشاشة، الذاكرة، قرص العمل)
   كل رقم في اللوحة بيتقاس من الجهاز وقت الفتح، مفيش رقم مكتوب بالإيد.
   - كرت الشاشة: WebGL renderer + فحص فعلي لقدرة فك/ترميز الفيديو،
     وفي نسخة الويندوز كمان app.getGPUFeatureStatus من العملية الرئيسية.
   - الذاكرة: performance.memory + process.getSystemMemoryInfo،
     وحد أقصى التطبيق بيتطبق فعليًا (تنزيل جودة المعاينة + وقف التجهيز المسبق).
   - قرص العمل: مجلد بيتختار، بمساحة محجوزة، ونسخ احتياطي حقيقي بيتكتب على القرص.
   ========================================================== */
(function(){
"use strict";
if(window.PERF)return;

var KG="goby.gpu",KR="goby.ramlimit",KD="goby.scratch",KV="goby.scratchres";
function lsg(k,d){try{var v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}}
function lss(k,v){try{localStorage.setItem(k,String(v))}catch(e){}}
function nperf(){try{return (window.montageNative&&window.montageNative.perf)||null}catch(e){return null}}
function mbb(b){return Math.round((+b||0)/1048576)}
function cl(v,a,b){return Math.max(a,Math.min(b,v))}

var cfg={gpu:lsg(KG,"auto"),ram:Math.max(0,+lsg(KR,0)||0),dir:lsg(KD,""),res:Math.max(64,+lsg(KV,512)||512)};
var ST={gpu:null,mem:null,scr:null};
var lvl=0,lastWarn=0,bkAt=0,bkT=0;

/* ---------------- كرت الشاشة ---------------- */
async function probeGPU(){
 var o={renderer:"",vendor:"",glv:"",dec:"?",enc:"?",encTest:"?",feature:null,devices:[],last:null,web:1};
 try{
  var c=document.createElement("canvas"),gl=c.getContext("webgl2")||c.getContext("webgl");
  if(gl){
   var ex=gl.getExtension("WEBGL_debug_renderer_info");
   o.renderer=String((ex?gl.getParameter(ex.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER))||"");
   o.vendor=String((ex?gl.getParameter(ex.UNMASKED_VENDOR_WEBGL):gl.getParameter(gl.VENDOR))||"");
   o.glv=String(gl.getParameter(gl.VERSION)||"");
   try{var dbg=gl.getExtension("WEBGL_debug_renderer_info");o.unmasked=!!dbg}catch(e){}
  }
 }catch(e){}
 try{
  var np=nperf();
  if(np&&np.gpu){var g=await np.gpu();if(g){o.feature=g.feature||null;o.devices=g.devices||[];o.web=0}}
 }catch(e){}
 try{
  if(window.VideoDecoder&&VideoDecoder.isConfigSupported){
   var d=await VideoDecoder.isConfigSupported({codec:"avc1.640028",codedWidth:1280,codedHeight:720,hardwareAcceleration:"prefer-hardware"});
   o.dec=(d&&d.supported)?"ok":"no";
  }else o.dec="na";
 }catch(e){o.dec="no"}
 try{
  if(window.VideoEncoder&&VideoEncoder.isConfigSupported){
   var e1=await VideoEncoder.isConfigSupported({codec:"avc1.640028",width:1280,height:720,bitrate:4e6,framerate:30,hardwareAcceleration:"prefer-hardware"});
   o.encTest=(e1&&e1.supported)?"ok":"no";
  }else o.encTest="na";
 }catch(e){o.encTest="no"}
 try{o.last=window.__lastExport||null}catch(e){}
 ST.gpu=o;return o;
}

/* ---------------- الذاكرة ---------------- */
function heap(){
 var o={used:0,cap:0};
 try{var m=performance.memory;if(m&&m.usedJSHeapSize){o.used=mbb(m.usedJSHeapSize);o.cap=mbb(m.jsHeapSizeLimit)}}catch(e){}
 return o;
}
async function probeMem(){
 var o=heap();o.total=0;o.free=0;o.sys=0;
 try{var np=nperf();if(np&&np.mem){var m=await np.mem();if(m&&m.total){o.total=Math.round(m.total/1024);o.free=Math.round(m.free/1024);o.sys=1}}}catch(e){}
 if(!o.total){var g=+(navigator.deviceMemory||0);if(g){o.total=g*1024}}
 if(!o.total&&o.cap)o.total=o.cap;
 ST.mem=o;return o;
}
function ramLimit(){
 if(cfg.ram>0)return cfg.ram;
 var t=(ST.mem&&ST.mem.total)||0;
 if(!t)return 1024;
 return Math.round(cl(t*0.35,384,2048));
}
function setRam(mb){cfg.ram=Math.max(0,Math.round(+mb||0));lss(KR,cfg.ram);lvl=0;try{window.__perfQCeil=0;window.__perfNoWarm=0}catch(e){}}

/* ---------------- حارس الذاكرة: تنزيل تدريجي بدل ما يقع ---------------- */
function guard(){
 var m=heap();if(!m.used)return;
 var lim=ramLimit(),r=m.used/lim;
 if(r>1&&lvl<2){
  lvl=2;
  try{window.__perfQCeil=Math.min(0.25,(typeof S!=="undefined"&&S.q)||0.25)}catch(_e){}
  try{if(window.pause)pause()}catch(e){}
  try{window.__perfNoWarm=1}catch(e){}
  if(Date.now()-lastWarn>20000){lastWarn=Date.now();try{toast("وصلنا لحد الذاكرة ("+lim+" م.ب) — وقفت المعاينة عشان ما يقفلش. اقفل تاب مفتوح أو نزّل جودة المعاينة.")}catch(e){}}
 }else if(r>0.85&&lvl<1){
  lvl=1;
  try{
   var q=(typeof S!=="undefined"&&S.q)||.5;
   var nq=q>.5?.5:(q>.25?.25:q);
   /* السقف ده محرك الجودة التلقائي في mods.js بيحترمه، فالتنزيل بيفضل ثابت */
   window.__perfQCeil=nq;
   if(nq<q){
    if(window.pqSet)pqSet(nq,false);else{try{S.q=nq;sizeCanvas();req()}catch(_e){}}
    if(Date.now()-lastWarn>20000){lastWarn=Date.now();try{toast("الذاكرة قربت من الحد — نزّلت جودة المعاينة لوحدي")}catch(e){}}
   }
  }catch(e){}
 }else if(r<0.6&&lvl>0){lvl=0;try{window.__perfNoWarm=0;window.__perfQCeil=0}catch(e){}}
}
function startGuard(){
 try{if(window.__perfGuardOn)return;window.__perfGuardOn=1;setInterval(function(){try{guard()}catch(e){}},4000)}catch(e){}
}

/* ---------------- قرص العمل ---------------- */
async function probeScratch(){
 var o={dir:cfg.dir,res:cfg.res,files:0,bytes:0,free:0,total:0,native:0};
 var np=nperf();
 if(np&&np.scratchInfo){o.native=1;
  if(cfg.dir){try{var r=await np.scratchInfo(cfg.dir);if(r&&r.ok){o.files=r.files|0;o.bytes=r.bytes|0;o.free=mbb(r.free);o.total=mbb(r.total);o.err=r.err||""}}catch(e){o.err=String(e&&e.message||e)}}
 }
 ST.scr=o;return o;
}
async function pickScratch(){
 var np=nperf();
 if(!np||!np.scratchPick)return {ok:false,why:"web"};
 var r=await np.scratchPick();
 if(r&&r.dir){cfg.dir=r.dir;lss(KD,r.dir);await probeScratch()}
 return r||{ok:false};
}
function clearScratch(){cfg.dir="";lss(KD,"");ST.scr=null}
function setReserve(mb){cfg.res=Math.max(64,Math.round(+mb||512));lss(KV,cfg.res)}
function snap(){
 try{
  var J=function(k,v){
   if(v&&typeof v==="object"){
    if(typeof File!=="undefined"&&v instanceof File)return {__file:v.name,size:v.size};
    if(typeof Blob!=="undefined"&&v instanceof Blob)return {__blob:v.size};
    if(typeof AudioBuffer!=="undefined"&&v instanceof AudioBuffer)return {__audio:Math.round(v.duration*1000)/1000};
    if(typeof ImageBitmap!=="undefined"&&v instanceof ImageBitmap)return {__bmp:v.width+"x"+v.height};
    if(typeof ArrayBuffer!=="undefined"&&v instanceof ArrayBuffer)return {__ab:v.byteLength};
    if(typeof ImageData!=="undefined"&&v instanceof ImageData)return {__img:v.width+"x"+v.height};
   }
   return v;
  };
  return JSON.stringify({v:1,app:"gobymon",t:Date.now(),name:(function(){try{return (window.PS&&PS.cur&&PS.cur()&&PS.cur().name)||"project"}catch(e){return "project"}})(),w:S.w,h:S.h,fps:(typeof FPS==="function"?FPS():30),dur:S.dur,clips:S.clips,tracks:S.tracks},J);
 }catch(e){return null}
}
async function backupNow(){
 var np=nperf();
 if(!np||!np.scratchWrite||!cfg.dir)return {ok:false,why:"noscratch"};
 var txt=snap();if(!txt)return {ok:false,why:"nostate"};
 var name="goby-autosave-"+new Date().toISOString().replace(/[:.]/g,"-")+".json";
 try{
  var r=await np.scratchWrite({dir:cfg.dir,name:name,text:txt,reserve:cfg.res*1048576});
  bkAt=Date.now();
  if(r&&r.ok){try{await probeScratch()}catch(e){}}
  return r||{ok:false};
 }catch(e){return {ok:false,err:String(e&&e.message||e)}}
}
async function purgeScratch(){
 var np=nperf();if(!np||!np.scratchPurge||!cfg.dir)return {ok:false};
 var r=await np.scratchPurge(cfg.dir);await probeScratch();return r||{ok:true}
}
function startBackup(){
 try{
  if(window.__perfBkOn)return;window.__perfBkOn=1;
  bkT=setInterval(function(){
   try{
    if(!cfg.dir)return;
    if(typeof S==="undefined"||!S.clips||!S.clips.length)return;
    if(!S.dirty)return;
    if(Date.now()-bkAt<55000)return;
    backupNow();
   }catch(e){}
  },60000);
 }catch(e){}
}

/* ---------------- الواجهة العامة ---------------- */
window.PERF={
 probeGPU:probeGPU,probeMem:probeMem,probeScratch:probeScratch,
 heap:heap,ramLimit:ramLimit,setRam:setRam,
 recommend:function(){var t=(ST.mem&&ST.mem.total)||0;return t?Math.round(cl(t*0.35,384,2048)):1024},
 isAuto:function(){return !(cfg.ram>0)},
 gpuMode:function(){return cfg.gpu},
 setGpu:function(m){cfg.gpu=(m==="max"||m==="off")?m:"auto";lss(KG,cfg.gpu)},
 pickScratch:pickScratch,clearScratch:clearScratch,setReserve:setReserve,
 scratchDir:function(){return cfg.dir},reserve:function(){return cfg.res},
 backupNow:backupNow,purgeScratch:purgeScratch,
 state:function(){return {gpu:ST.gpu,mem:ST.mem,scr:ST.scr,level:lvl}},
 prewarmOK:function(){return !window.__perfNoWarm&&lvl<2},
 boot:function(){startGuard();startBackup();try{var q=localStorage.getItem("goby_qbr");if(q)window.QBR=+q}catch(e){}}
};
setTimeout(function(){try{PERF.boot();probeMem();probeGPU()}catch(e){}},1500);
})();
