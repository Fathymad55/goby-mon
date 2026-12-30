/* ==========================================================
   perf-boot.js — بوابة صغيرة بتحمّل قبل أي حاجة (محور الأداء)
   ----------------------------------------------------------
   st-prewarm في b7 بيسخّن ٣ مجسمات 3D (~٩.٤ ميجا) في وقت الخمول
   بعد ٢.٥ ثانية، والكود نفسه بيحترم بوابة PERF.prewarmOK() — بس
   PERF كان بيتعرّف بعد b7 فالبوابة ما كانتش موجودة أصلاً.

   هنا بنعرّف PERF بدري، والتسخين يبقى عند أول ما المستخدم يفتح
   تاب «عناصر 3D» بدل ما يتحمّل ٩.٤ ميجا وهو مش طالبها.
   للرجوع للسلوك القديم: localStorage["goby.prewarm"]="1"
   ========================================================== */
(function(){
 var P=window.PERF=window.PERF||{};
 P.forced=function(){try{return localStorage.getItem("goby.prewarm")==="1"}catch(e){return false}};
 P.prewarmOK=function(){ return P.forced() };
 P.prewarmNow=function(){ try{ window.__prewarmStarted=0; window.__prewarmForce=1 }catch(e){} };
 /* نفتح التسخين لما يفتح تاب 3D، مرة واحدة */
 function arm(){
  try{
   document.addEventListener("click",function(e){
    var t=e.target&&e.target.closest&&e.target.closest('#tabs button[data-t="shape"],#tabs button[data-t="shape3d"],#studioBtn,[data-studio="3d"]');
    if(!t)return;
    if(P.forced())return;
    if(window.__perfPrewarmArmed)return;
    window.__perfPrewarmArmed=1;
    try{ window.__prewarmStarted=0; if(window.__prewarmBoot)window.__prewarmBoot() }catch(_){}
   },true);
  }catch(e){}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",arm);else arm();
})();
