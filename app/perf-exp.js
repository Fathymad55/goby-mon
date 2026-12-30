/* ==========================================================
   perf-exp.js — مفتاح سرعة التصدير (محور الأداء)
   ----------------------------------------------------------
   الترميز هو اللي بيحدد زمن التصدير (القياس: الرسم ٢ مللي/فريم،
   الترميز ~٧٠ مللي/فريم). الملف ده بيدي مفتاح واحد:
     window.PERFENC.mode = "quality" (الافتراضي، زي الأصل بالظبط)
     window.PERFENC.mode = "realtime" (أسرع — بيقلّل الاستشراف)
   و window.PERFENC.hw = "prefer" بيجبر مشفّر الجهاز لو موجود.
   مفيش أي تغيير في السلوك الافتراضي.
   ========================================================== */
(function(){
 if(window.__PERFENC)return; window.__PERFENC=1;
 var ST=window.PERFENC={mode:"quality",hw:"auto"};
 try{var j=JSON.parse(localStorage.getItem("goby.perfenc")||"null");if(j&&j.mode)ST.mode=j.mode}catch(e){}
 var Orig=window.VideoEncoder;
 if(!Orig)return;
 function Wrapped(cfg){
  var ve=new Orig(cfg);
  var conf=ve.configure.bind(ve);
  ve.configure=function(c){
   var o=Object.assign({},c);
   if(ST.mode==="realtime"){ o.latencyMode="realtime"; if(!o.bitrateMode)o.bitrateMode="variable" }
   if(ST.hw==="prefer")o.hardwareAcceleration="prefer-hardware";
   if(ST.hw==="software")o.hardwareAcceleration="prefer-software";
   try{console.log("[perf-enc]",o.codec,o.width+"x"+o.height,"latency:",o.latencyMode||"quality","hw:",o.hardwareAcceleration||"no-preference")}catch(e){}
   return conf(o);
  };
  return ve;
 }
 Wrapped.isConfigSupported=Orig.isConfigSupported.bind(Orig);
 try{Object.defineProperty(Wrapped,"name",{value:"VideoEncoder"})}catch(e){}
 window.VideoEncoder=Wrapped;
 window.PERFENC.set=function(mode){ ST.mode=mode; try{localStorage.setItem("goby.perfenc",JSON.stringify({mode:mode}))}catch(e){} return ST };
})();
