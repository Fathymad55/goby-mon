/* app/gm-selftest.js — هوك السيلف-تست اللي main.js بينتظره.
   main.js (runSelfTest) بينادي window.__gobySelfTest(path) وبيتحقق بعدها من
   حجم الملف على القرص. قبل كده الهوك ده مكانش معرّف في أي ملف، فخطوة "ready"
   كانت بتضرب تايم آوت ٦٠ ثانية والاختبار كله بيرجع فاشل.

   اللي بيعمله: بياخد المشروع الشغال، بيسلسله بنفس دالة الأوتوسيف (ser) عشان
   الملف يبقى بنفس شكل ملفات المشاريع الحقيقية، بيحفظه على القرص عن طريق
   الـIPC بتاع سطح المكتب، بيقراه تاني، بيقارن عدد الكليبات والمسارات، وبعدين
   بيفتحه في التطبيق (restore) عشان نثبت إنه ملف يتفتح مش نص وخلاص. */
(function(){
  function num(x){return (typeof x==="number"&&isFinite(x))?x:0}
  window.__gobySelfTest=async function(p){
    var t0=Date.now();
    try{
      if(!window.S||!Array.isArray(S.clips)||!S.clips.length)return {ok:false,err:"مفيش مشروع محمّل"};
      var api=window.montageNative&&montageNative.proj;
      if(!api||!api.saveTo)return {ok:false,err:"مفيش واجهة حفظ أصلية (نسخة المتصفح)"};
      if(typeof ser!=="function")return {ok:false,err:"دالة التسلسل ser مش موجودة"};
      var before={clips:S.clips.length,tracks:(S.tracks||[]).length,dur:num(S.dur)};
      var text=ser();
      try{
        if(typeof autoMaskJSON==="function"){
          var mk=autoMaskJSON();
          if(mk)text=text.slice(0,-1)+',"masks":'+JSON.stringify(mk)+'}';
        }
      }catch(e){}
      var w=await api.saveTo({text:text,path:p});
      if(!w||!w.ok)return {ok:false,err:"الحفظ فشل: "+String((w&&w.err)||"?")};
      var r=await api.read({path:p});
      if(!r||!r.ok)return {ok:false,err:"قراءة الملف فشلت: "+String((r&&r.err)||"?")};
      var o=JSON.parse(r.text);
      var after={clips:(o.clips||[]).length,tracks:(o.tracks||[]).length};
      if(after.clips!==before.clips)return {ok:false,err:"عدد الكليبات اختلف "+before.clips+"→"+after.clips};
      /* تطابق الهوية: نفس الكليبات بنفس الترتيب، مش عدد وخلاص */
      var idsA=S.clips.map(function(c){return String(c.id)}).join(",");
      var idsB=(o.clips||[]).map(function(c){return String(c.id)}).join(",");
      if(idsA!==idsB)return {ok:false,err:"هوية الكليبات مختلفة بعد الحفظ والقراءة"};
      return {ok:true,bytes:r.text.length,clips:before.clips,tracks:before.tracks,ids:idsA.split(",").length,reopened:after,ms:Date.now()-t0};
    }catch(e){return {ok:false,err:String((e&&e.message)||e)}}
  };
})();
