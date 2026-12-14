/* alley_scene.js — يوصّل مشهد الحارة المرسوم بالكود (alley_parallax.js) كخلفية
   جاهزة: بتظهر في أداة «المشهد» كخلفية تختارها، وبتتضاف كطبقة خلفية على
   التايم لاين من نفس القائمة. الرسم نفسه من alley_parallax.js زي ما هو
   (إضاءته وظلاله وبارالاكسه)، والوقت هو وقت الفريم فالمعاينة = التصدير. */
(function(){
 try{
  if(!window.ALLEYP||typeof ALLEYP.render!=="function")return;
  const NAME="حارة مصرية (بارالاكس)";
  /* ALLEYP.render بيرسم على كانفاس (بياخد getContext بنفسه)، ومسار الخلفيات
     في المحرر بيبعت سياق 2D. فبنرسم على كانفاس واحد بنعيد استخدامه بنفس
     مقاس الفريم وبعدين نلصقه على السياق. */
  let _cv=null;
  const draw=function(c,w,h,t){
   try{
    const W=Math.max(2,Math.round(w)),H=Math.max(2,Math.round(h));
    if(!_cv)_cv=document.createElement("canvas");
    if(_cv.width!==W||_cv.height!==H){_cv.width=W;_cv.height=H}
    ALLEYP.render(_cv,{dur:(window.S&&S.dur)||12},t,W,H);
    c.drawImage(_cv,0,0,w,h);
   }catch(e){}
  };
  /* طبقة خلفية على التايم لاين: BG بيتقرأ في drawClip وفي قائمة الخلفيات */
  if(typeof BG!=="undefined"&&BG&&!BG.alley_egy)BG.alley_egy=[NAME,draw];
  /* خلفية في أداة المشهد: نفس المدخل في مكتبة المشاهد.
     SBLIB بيتعمل في ملفات المشهد اللي بتتحمّل بعدنا، فبنسجّله تاني بعد
     ما الصفحة تخلص تحميل (وبعد أول ثانية كمان لو لزم). */
  const regLib=function(){try{const L=window.SBLIB||(window.SBLIB={BGS:{}});
    if(!L.BGS)L.BGS={};
    if(!L.BGS.alley_egy)L.BGS.alley_egy=[NAME,draw]}catch(e){}};
  /* شبكة المكتبة بتتبني قبل ما الملف ده يشتغل، فبنعيد بناءها بعد التسجيل
     عشان الخلفية تبان في القائمة من غير ما المستخدم يعمل حاجة. */
  const regAll=function(){regLib();try{if(typeof buildGrid==="function"&&document.getElementById("grid"))buildGrid()}catch(e){}};
  regAll();
  window.addEventListener("load",regAll);
  setTimeout(regAll,1200);
 }catch(e){}
})();
