/* app/gm-autosave.js — نسخة الشغل على القرص.
   المشكلة اللي بيحلها: الحفظ التلقائي في التطبيق بيكتب في localStorage،
   ولوكال ستوريدج بيفضل في الذاكرة لحد ما كروميوم يفضّيها على القرص. فإغلاق
   مفاجئ (انهيار، End Task، انقطاع كهربا) بيضيّع الشغل كله.
   هنا بنكتب نسخة في ملف حقيقي (autosave.gobymon في userData) كل ٥ ثواني،
   وmain.js بيكتبها كمان لحظة الإغلاق، والـpreload بيقراها قبل أي سكربت
   فمسار الاسترجاع الموجود في التطبيق بيلاقيها.
   ملف مستقل مش جوه أي باندل — زي gm-selftest.js. */
(function(){
  var KEY="montage-autosave";
  var last=0;
  function api(){try{return window.montageNative&&montageNative.autosave}catch(e){return null}}
  /* المشروع التجريبي مايتكتبش على القرص أبدًا: كان ممكن يمسح شغل المستخدم */
  function serNow(){
    try{
      if(!window.S||!S.clips||!S.clips.length)return null;
      if(S.__demo)return null;
      if(typeof ser!=="function")return null;
      return ser();
    }catch(e){return null}
  }
  function flush(force){
    var a=api(); if(!a||!a.write)return false;
    var t=Date.now();
    if(!force&&t-last<5000)return false;
    var text=serNow();
    if(!text)return false;
    last=t;
    try{a.write(text)}catch(e){return false}
    return true;
  }
  window.__gmFlushSave=function(){return flush(true)};
  /* الحارس الوحيد: أي مسار عايز ياخد نسخة من المشروع (الحفظ الدوري، أو
     main.js لحظة الإغلاق) بيمر من هنا. المشروع التجريبي مايتكتبش أبدًا. */
  window.__gmSnapshot=function(){return serNow()};
  /* مش بنستنى S.dirty: التطبيق نفسه بيصفّرها كل ثانيتين فالحفظ على القرص
     كان بيبقى نادر. بنكتب كل ٥ ثواني طول ما فيه مشروع حقيقي مفتوح. */
  setInterval(function(){try{flush(false)}catch(e){}},2500);
  try{addEventListener("pagehide",function(){flush(true)})}catch(e){}
  try{addEventListener("beforeunload",function(){flush(true)})}catch(e){}
  /* حارس بعد الإقلاع: لو التطبيق فتح على مشروع فاضي (مسار IndexedDB بيرجع
     نجاح من غير كليبات فيقطع الطريق على الاسترجاع)، بنرجّع المحفوظ هنا.
     بنحاول كل ثانية لـ١٥ ثانية لأن init بتاع التطبيق ممكن يخلص بعدنا. */
  var tries=0;
  window.__gmGuardTries=0;
  var guard=setInterval(function(){
    tries++;window.__gmGuardTries=tries;
    try{
      if(window.S&&S.clips.length){clearInterval(guard);return}
      var raw=localStorage.getItem(KEY);
      if(raw){
        var j=JSON.parse(raw);
        if(j&&j.clips&&j.clips.length){
          if(typeof restoreAuto==="function")restoreAuto();
          else if(typeof restore==="function"&&j.tracks)restore(JSON.stringify({t:j.tracks,c:j.clips}));
        }
      }
    }catch(e){}
    if(tries>=40)clearInterval(guard);
  },500);
})();
