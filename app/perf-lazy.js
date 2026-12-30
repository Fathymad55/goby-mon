/* ==========================================================
   perf-lazy.js — تحميل الوحدات عند الحاجة (محور الأداء)
   ----------------------------------------------------------
   الفكرة: أي ملف مش محتاجينه وقت الإقلاع بيتحوّل في index.html من
   <script defer src="..."> لـ <script type="perf/deferred" data-src="...">
   والمتصفح بيتجاهله تمامًا (نوع غير معروف = مش بيتنفّذ ومش بيتحمّل).
   هنا بنحمّله عند أول استخدام حقيقي، وبنعمله prefetch في وقت الخمول
   عشان أول ضغطة على «تصدير» متستناش.

   مضاف كملف جديد بعد b9 — مش بيلغي أي سكربت، بس بيكمّل اللي اتأجّل.
   ========================================================== */
(function(){
 if(window.__PERFLZ)return; window.__PERFLZ=1;

 var REG={
  webmmuxer:{src:"_b/b2.js", when:"تصدير WebM"},
  /* مثال جاهز لأي ملف تاني يتأجّل بنفس الطريقة:
     name:{src:"_b/bX.js", when:"..."} */
 };
 var P={}, OK={}, WHY={};
 window.PERFLZ={reg:REG, loaded:OK, pending:P,
  need:need, prefetch:prefetch, stats:stats, list:list};

 function base(){ /* نفس مسار index.html حتى لو البرنامج شغّال من مجلد فرعي */
  try{var s=document.currentScript&&document.currentScript.src;if(s)return s.replace(/[^/]*$/,"")}catch(e){}
  return "";
 }

 function need(name){
  if(!REG[name])return Promise.resolve(false);
  if(OK[name])return Promise.resolve(true);
  if(P[name])return P[name];
  var src=REG[name].src;
  var abs=/^([a-z]+:)?\//i.test(src)?src:(base()+src);
  WHY[name]=Date.now();
  P[name]=new Promise(function(res,rej){
   var s=document.createElement("script");
   s.src=abs; s.async=true; s.setAttribute("data-perf-lazy",name);
   s.onload=function(){ OK[name]=1; try{window.PERFLOG&&PERFLOG("lazy: "+name+" اتحمّل ("+src+")")}catch(e){} res(true) };
   s.onerror=function(){ delete P[name]; rej(new Error("فشل تحميل الوحدة: "+name+" ("+abs+")")) };
   document.head.appendChild(s);
  });
  return P[name];
 }

 /* prefetch وقت الخمول: نحمّل الوحدات قبل ما المستخدم يحتاجها فعلاً */
 var pfDone={};
 function prefetch(){
  var names=Object.keys(REG).filter(function(n){return !OK[n]&&!pfDone[n]});
  if(!names.length)return;
  var run=function(){
   names.forEach(function(n,i){ setTimeout(function(){ pfDone[n]=1; need(n).catch(function(){}) }, 300*i) });
  };
  if(window.requestIdleCallback) requestIdleCallback(run,{timeout:4000}); else setTimeout(run,2500);
 }

 function list(){return Object.keys(REG).map(function(n){return {name:n,src:REG[n].src,loaded:!!OK[n],why:REG[n].when}})}

 /* عدد الكيلوبايتات اللي اتأجّلت فعلاً (من الريجستري) */
 function stats(){
  var out={modules:list(),deferredKB:0};
  out.modules.forEach(function(m){ if(m.src.indexOf("_b/b2")>=0)out.deferredKB+=68; });
  return out;
 }

 /* ---- الحرّاس: نضمن وجود الوحدة قبل أي مسار بيستخدمها ---- */
 function wrap(name, fnName, pick){
  var cur=window[fnName];
  if(typeof cur!=="function")return;
  window[fnName]=function(){
   var self=this, args=arguments, mods=pick?pick.apply(null,args):[];
   if(!mods.length)return cur.apply(self,args);
   return Promise.all(mods.map(need)).then(function(){ return cur.apply(self,args) },
    function(e){ try{console.warn("[perf-lazy]",e&&e.message)}catch(_){} return cur.apply(self,args) });
  };
 }
 /* expStart: الوحدة المطلوبة حسب الحاوية المختارة */
 function pickByContainer(norm){
  var c=norm&&norm.container;
  return (c==="webm")?["webmmuxer"]:[];
 }
 wrap("expStart","expStart",pickByContainer);
 wrap("fastExport","fastExport",function(o){ return pickByContainer(o||{}) });

 /* كمان لو حد نادى expRun على جلسة محضّرة قبل كده */
 var curRun=window.expRun;
 if(typeof curRun==="function") window.expRun=function(X){
  var self=this,args=arguments;
  return need("webmmuxer").then(function(){return curRun.apply(self,args)},function(){return curRun.apply(self,args)});
 };

 try{ if(window.requestIdleCallback) requestIdleCallback(prefetch,{timeout:5000}); else setTimeout(prefetch,3000) }catch(e){}
})();
