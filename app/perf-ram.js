/* ==========================================================
   perf-ram.js — إدارة الرام (محور الأداء)
   ----------------------------------------------------------
   1) قياس: عدّاد حي للذاكرة (JS heap) + القمة + عدد الكانفس والفيديوهات.
      Ctrl+Alt+M يفتح/يقفل العدّاد.
   2) تفريغ: بعد كل تصدير بنحرّر مساحات التصدير (كانفس الفريم، المجمّع،
      مقاطع mediabunny، المشفّر) اللي كانت بتفضل ماسكة ذاكرة بعد ما التصدير يخلص.
   3) تفريغ كاش الصور (IMGCACHE) وفتح المشروع من جديد.
   ملف جديد — مش بيلمس أي محور تاني.
   ========================================================== */
(function(){
 if(window.__PERFRAM)return; window.__PERFRAM=1;

 var peak=0, base=0, last=0, samples=0;
 function heap(){ try{return performance.memory?performance.memory.usedJSHeapSize:0}catch(e){return 0} }
 function mb(b){ return Math.round(b/1048576*10)/10 }

 function counts(){
  return {
   canvases: document.getElementsByTagName("canvas").length,
   videos: document.getElementsByTagName("video").length,
   images: document.getElementsByTagName("img").length,
   nodes: document.getElementsByTagName("*").length,
   clips: (window.S&&S.clips)?S.clips.length:0
  };
 }

 function stats(){
  var h=heap(); if(h>peak)peak=h;
  return {heapMB:mb(h), peakMB:mb(peak), baseMB:mb(base), deltaMB:mb(h-base), samples:samples, counts:counts()};
 }
 window.PERF=Object.assign(window.PERF||{},{stats:stats, free:free, mark:mark, heap:heap});

 function mark(tag){
  var h=heap(); base=base||h; last=h; samples++;
  try{ window.PERFLOG && PERFLOG("ram: "+tag+" = "+mb(h)+" ميجا (القمة "+mb(peak)+")") }catch(e){}
  return mb(h);
 }

 /* تفريغ مساحات التصدير: دي اللي كانت بتفضل في الذاكرة بعد ما التصدير يخلص */
 function freeExportScratch(X){
  if(!X)return 0;
  var before=heap(), freed=0;
  try{ if(X.ec){ X.ec.width=1; X.ec.height=1; X.ec=null } }catch(e){}
  try{ if(X.ex){ X.ex=null } }catch(e){}
  try{ if(X.mb){ for(var k in X.mb){ var st=X.mb[k]; try{ st.it=null }catch(e){}
        try{ if(st.sink&&st.sink.canvases){ st.sink=null } }catch(e){}
        try{ if(st.input&&st.input.close) st.input.close() }catch(e){} }
      X.mb=null } }catch(e){}
  try{ if(X.ve&&X.ve.state!=="closed"){ X.ve.close() } }catch(e){}
  try{ X.muxer=null }catch(e){}
  try{ if(window.__EXPSKIP&&window.__EXPSKIP.length>40) window.__EXPSKIP.length=40 }catch(e){}
  freed=before-heap();
  return freed>0?freed:0;
 }

 /* تفريغ الكاشات اللي مش محتاجينها دلوقتي */
 function free(why){
  var before=heap();
  try{ if(window.IMGCACHE&&typeof IMGCACHE.clear==="function") IMGCACHE.clear() }catch(e){}
  try{ if(window.PERF_EXPORT_LAST) PERF_EXPORT_LAST=freeExportScratch(window.PERF_EXPORT_LAST) }catch(e){}
  try{ if(typeof window.gc==="function") window.gc() }catch(e){}
  var after=heap();
  mark("تفريغ"+(why?" ("+why+")":"")+": "+(before>after?"وفّر "+mb(before-after)+" ميجا":"مفيش تغيير"));
  return {freedMB:mb(Math.max(0,before-after)), afterMB:mb(after)};
 }

 /* ---- العدّاد الحي (Ctrl+Alt+M) ---- */
 var box=null, iv=null;
 function overlay(){
  if(box){ clearInterval(iv); box.remove(); box=null; return }
  box=document.createElement("div");
  box.id="perfRamBox";
  box.style.cssText="position:fixed;z-index:99998;inset-inline-start:10px;bottom:10px;background:#0d1117ee;border:1px solid #2f9e6e;border-radius:12px;padding:8px 11px;font:11.5px/1.7 ui-monospace,monospace;color:#d8e3ef;direction:ltr;box-shadow:0 8px 26px #000a;min-width:190px";
  document.body.appendChild(box);
  var paint=function(){
   var s=stats();
   box.innerHTML='<b style="color:#43d685">PERF · RAM</b><br>'+
    'heap <b>'+(+s.heapMB).toFixed(1)+'</b> MB &nbsp; peak <b>'+(+s.peakMB).toFixed(1)+'</b><br>'+
    'Δ '+(s.deltaMB>=0?"+":"")+(+s.deltaMB).toFixed(1)+' MB<br>'+
    'canvas '+s.counts.canvases+' · video '+s.counts.videos+'<br>'+
    'nodes '+s.counts.nodes+' · clips '+s.counts.clips+
    '<br><span style="color:#8b93a1">[Ctrl+Alt+M]</span>';
  };
  paint(); iv=setInterval(paint,1000);
 }
 document.addEventListener("keydown",function(e){
  if(e.ctrlKey&&e.altKey&&(e.key==="m"||e.key==="M"||e.code==="KeyM")){ e.preventDefault(); overlay() }
 },true);

 /* ---- الحرّاس: تفريغ بعد التصدير ---- */
 var curRun=window.expRun;
 if(typeof curRun==="function") window.expRun=function(X){
  var self=this,args=arguments;
  window.PERF_EXPORT_LAST=X;
  mark("بداية تصدير");
  var p=curRun.apply(self,args);
  if(p&&p.then) return p.then(function(r){ freeExportScratch(X); mark("نهاية تصدير"); return r },
                              function(e){ freeExportScratch(X); mark("تصدير فشل"); throw e });
  freeExportScratch(X); return p;
 };

 /* تحرير عند فتح مشروع جديد (المشروع القديم كان بيسيب كانفساته وكاشه) */
 ["openProj","newProject"].forEach(function(fn){
  var cur=window[fn];
  if(typeof cur!=="function")return;
  window[fn]=function(){ var r=cur.apply(this,arguments); try{ setTimeout(function(){ free("مشروع جديد") },1500) }catch(e){} return r };
 });
})();
