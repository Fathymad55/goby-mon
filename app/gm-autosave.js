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
  /* ===== صحة الحفظ: شارة حمرا ثابتة + توست مرة واحدة =====
     الكتابة على القرص بترجع {ok:false} والنتيجة كانت بتترمي في الأرض، فالمستخدم
     بيفضل شايف «حفظ تلقائي» وهو مش بيتحفظ. الحارس هنا بيجمع حالة كل مصادر الحفظ
     (القرص، مخزن المشاريع) ويعرض شارة ثابتة طول ما فيه فشل، وتوست مرة واحدة
     أول ما الفشل يبدأ — مش كل ٢٫٥ ثانية. */
  var HKEY="gmSaveHealth", failing={}, toldOnce={};
  function isEn(){try{return typeof window.isEn==="function"?!!isEn():/^en/i.test(document.documentElement.lang||"")}catch(e){return false}}
  /* الشارة بتقعد في الشريط العلوي جنب مؤشر الاتصال (يمين الشريط)، مش في نصه:
     في النص كانت بتغطي أيقونات. لو المساحة ضاقت لدرجة إنها اتقصّت، بترجع لصف
     تحت التولبار على اليمين — باينة برضه ومن غير ما تخفي حاجة. */
  function badge(){
    var el=document.getElementById(HKEY); if(el)return el;
    if(!document.body)return null;
    el=document.createElement("span"); el.id=HKEY; el.setAttribute("role","status");
    el.style.cssText="display:inline-flex;align-items:center;gap:6px;background:#7f1d1d;color:#fff;border:1px solid #f87171;border-radius:999px;padding:2px 10px;font:11px/1.6 inherit;direction:rtl;vertical-align:middle;margin-inline-end:6px;flex:0 0 auto;white-space:nowrap;max-width:min(42vw,420px);overflow:hidden;text-overflow:ellipsis;pointer-events:none;z-index:9800";
    var conn=document.getElementById("conn"), brand=document.getElementById("brand");
    if(conn&&conn.parentNode)conn.parentNode.insertBefore(el,conn);
    else if(brand)brand.appendChild(el);
    else document.body.appendChild(el);
    return el;
  }
  /* هل الشريط بقى مزنوق بسبب الشارة؟ بنقيس أزرار التولبار نفسها: أي زرار خرج
     من حدود الشريط (شمال أو يمين) معناه إننا واخدين مساحة حد تاني. */
  function crowded(){
    try{
      var top=document.getElementById("top"); if(!top)return false;
      var W=window.innerWidth;
      var bs=top.querySelectorAll("button");
      for(var i=0;i<bs.length;i++){
        var r=bs[i].getBoundingClientRect();
        if(r.width<1)continue;
        if(r.left<-0.5||r.right>W+0.5)return true;
      }
      return false;
    }catch(e){return false}
  }
  function toBar(el){
    el.style.position=""; el.style.top=""; el.style.right=""; el.style.left="";
    el.style.boxShadow=""; el.style.maxWidth="min(42vw,420px)";
  }
  function toBelow(el){
    el.style.position="fixed"; el.style.top="46px"; el.style.right="10px";
    el.style.left="auto"; el.style.margin="0"; el.style.boxShadow="0 3px 14px #0008";
    el.style.maxWidth="min(86vw,560px)";
  }
  /* الترتيب: جنب مؤشر الاتصال بالنص الكامل → لو زنق الشريط، نفس المكان بنص
     قصير → لو لسه زانق، صف تحت التولبار على اليمين. الشارة باينة في التلاتة. */
  function place(el,full,short){
    var inBar=!!(el.parentNode&&el.parentNode.id==="brand");
    el.textContent=full;
    if(inBar&&!crowded())return "bar-full";
    el.textContent=short;
    if(inBar&&!crowded())return "bar-short";
    /* أضيق حالة: علامة بس في الشريط — باينة، ومش واخدة مساحة حد. النص الكامل
       في title. لو حتى دي زنقت الشريط، بننزل لصف تحت التولبار. */
    el.textContent="⚠";
    if(inBar&&!crowded())return "bar-icon";
    toBelow(el);
    el.textContent=full;
    return "below";
  }
  function paint(){
    var bad=Object.keys(failing).filter(function(k){return failing[k]});
    var el=document.getElementById(HKEY);
    if(!bad.length){if(el)el.remove();return}
    var disk=bad.indexOf("disk")>=0;
    var full=isEn()?(disk?"⚠ Saving is failing — your work is NOT saved to disk":"⚠ Saving is failing — your work is NOT saved in the project store")
                  :(disk?"⚠ الحفظ مش شغال — الشغل مش محفوظ على القرص":"⚠ الحفظ مش شغال — الشغل مش محفوظ في مخزن المشاريع");
    var short=isEn()?"⚠ Not saving":"⚠ الحفظ مش شغال";
    el=badge(); if(!el)return;
    if(el.parentNode&&el.parentNode.id!=="brand")toBar(el);
    place(el,full,short);
    el.title=isEn()?"Check free space and folder permissions":"اتأكد من المساحة الفاضية وصلاحيات المجلد";
  }
  try{window.addEventListener("resize",function(){try{if(document.getElementById(HKEY))paint()}catch(e){}})}catch(e){}
  function report(src,ok){
    src=String(src||"disk");
    if(ok){ if(failing[src]){delete failing[src];toldOnce[src]=0;paint()} return }
    failing[src]=1; paint();
    if(toldOnce[src])return;
    toldOnce[src]=1;
    try{
      var m=isEn()?"Can't save to disk — your work is not saved. Check free space or folder permissions."
                  :"مش قادر أحفظ على القرص — الشغل مش محفوظ. اتأكد من المساحة أو صلاحيات المجلد.";
      if(typeof stNote==="function")stNote(m,8000);
      else if(typeof toast==="function")toast(m);
    }catch(e){}
  }
  window.__gmSaveHealth={report:report,failing:function(){return Object.keys(failing).slice()}};
  function flush(force){
    var a=api(); if(!a||!a.write)return false;
    var t=Date.now();
    if(!force&&t-last<5000)return false;
    var text=serNow();
    if(!text)return false;
    last=t;
    /* نتيجة الكتابة كانت بتترمي: أي فشل (قرص ممتلئ، صلاحيات، ملف مقفول) كان
       بيعدّي في صمت. بنقرا الرد ونبلّغ الحارس. */
    try{
      var r=a.write(text);
      if(r&&typeof r.then==="function")r.then(function(res){report("disk",!(res&&res.ok===false))}).catch(function(){report("disk",false)});
      else report("disk",r!==false);
    }catch(e){report("disk",false);return false}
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
