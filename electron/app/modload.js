/* modload.js — تحميل موديولات المكتبة الثقيلة عند الطلب، مش مع الإقلاع.
   fxall.js وsect.js وalley_scene.js كانوا بيتحمّلوا ويتنفّذوا مع فتح البرنامج
   وكانوا بياخدوا ≈٠.٩ ثانية من زمن الـmain thread (بناء شبكات المصغّرات)
   قبل ما حد يفتح تابهم. دلوقتي:
     - أزرار تاباتهم مسجّلة هنا فورًا عشان الشريط يبان زي ما هو،
     - الموديول بيتحمّل أول ما التاب يتفتح (أو أول ما مشروع فيه خلفية الحارة يتفتح)،
     - وفي الآخر بنحمّلهم في الخلفية بعد ما الصفحة تهدى، فمفيش حاجة تفضل ناقصة. */
(function(){
 if(window.MODload)return;
 var DONE={},LOADING={};
 function load(src){
  if(DONE[src])return Promise.resolve(src);
  if(LOADING[src])return LOADING[src];
  LOADING[src]=new Promise(function(res){
   var s=document.createElement("script");s.src=src;
   s.onload=function(){DONE[src]=1;res(src)};
   s.onerror=function(){LOADING[src]=null;res(null)};
   document.head.appendChild(s);
  });
  return LOADING[src];
 }
 window.MODload=load;
 /* تاب المكتبة → الموديول اللي بيرسمه */
 var MAP={afx:"fxall.js",an:"sect.js",lk:"sect.js",af:"sect.js",bg:"alley_scene.js"};
 /* fxall بيبني على sect (بيقرأ window.SECT)، فلازم يتعمل له تحميل بعده */
 var DEP={"fxall.js":["sect.js"]};
 function loadWith(src){
  var d=DEP[src]||[];
  return Promise.all(d.map(load)).then(function(){return load(src)});
 }
 window.MODforTab=function(t){return MAP[t]||null};
 /* مشروع محفوظ فيه خلفية الحارة: الموديول لازم يكون موجود قبل الرندر */
 window.MODneedForProject=function(clips){
  var need=[];
  (clips||[]).forEach(function(c){
   if(!c)return;
   if(c.type==="bg"&&c.kind==="alley_egy"&&need.indexOf("alley_scene.js")<0)need.push("alley_scene.js");
  });
  need.forEach(loadWith);
  return need.length;
 };
 /* أزرار التابات اللي الموديولات بتضيفها — بنسجّلها هنا بنفس الترتيب */
 try{
  var addTab=function(after,k,l){
   if(TABS.some(function(x){return x[0]===k}))return;
   var i=TABS.findIndex(function(x){return x[0]===after});if(i<0)i=TABS.length-1;
   TABS.splice(i+1,0,[k,l]);
  };
  addTab("fx","afx","تأثيرات");
  addTab("trans","an","حركة");
  addTab("filt","lk","تلوين");
  addTab("sfx","af","صوت+");
  /* الشريط كان اتبنى قبل ما نسجّل الأزرار دي، فبنعيد بناءه عشان تظهر وتشتغل */
  try{buildTabs()}catch(e){}
 }catch(e){}
 /* بنميّز ضغطة المستخدم على تاب من إعادة بناء برمجية وقت الإقلاع
    (فهرس المكتبة بيمر على التابات ويسيب تاب الخلفيات مفتوح لحظة). */
 var USER=0;
 try{
  document.addEventListener("click",function(e){
   var b=e.target&&e.target.closest?e.target.closest("#tabs button[data-t]"):null;
   if(!b)return;
   USER=1;setTimeout(function(){USER=0},600);
  },true);
 }catch(e){}
 /* أول ما تاب يتفتح: حمّل موديوله وبعدين أعد بناء الشبكة عشان بلاطاته تظهر */
 try{
  var _bg=buildGrid,busy={};
  buildGrid=function(){
   var t="";try{t=tab}catch(e){}
   var m=MAP[t];
   if(m&&!DONE[m]&&!busy[m]){
    busy[m]=1;
    /* بنستنى لحظة ونتأكد إن التاب لسه مفتوح: كده بناء الشبكة البرمجي وقت
       الإقلاع مش بيسحب الموديول بدري. */
    setTimeout(function(){
     busy[m]=0;
     var now="";try{now=tab}catch(e){}
     if(now!==t||!USER)return;
     loadWith(m).then(function(){try{buildGrid()}catch(e){}});
    },150);
   }
   return _bg.apply(this,arguments);
  };
 }catch(e){}
 /* شبكة أمان: بعد ما الصفحة تهدى، حمّلهم في الخلفية */
 try{setTimeout(function(){loadWith("sect.js").then(function(){return load("alley_scene.js")});loadWith("fxall.js")},8000)}catch(e){}
})();
