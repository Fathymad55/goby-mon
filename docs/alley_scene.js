// @ts-check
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
  /* المكتبة الجديدة (lib.js) بتبني فهرسها من BG وقت organize، فبنطلب منها
     تعيد بناء الفهرس بعد ما نسجّل الخلفية عشان تبان في «خلفيات» مع باقي
     الأنواع (المكتبة بتعرض ٤٨ عنصر ووراها زر «عرض المزيد»). */
  /* فهرس المكتبة (lib.js) بيتعمل قبل ما نسجّل، ومسجّل فيه ٤٨ عنصر بس للخلفيات.
     فبنعيد بناء الفهرس، وكمان بنتأكد إن بلاطتنا موجودة في الشبكة بعد أي رندر
     (بنفس استدعاء item/thumb/addClip اللي المكتبة بتستخدمه). */
  const ensureTile=function(){
   try{
    if(typeof tab==="undefined"||tab!=="bg")return;
    const g=document.getElementById("grid");if(!g)return;
    if([].some.call(g.querySelectorAll(".it"),function(d){return (d.textContent||"").indexOf(NAME)>=0}))return;
    if(typeof item!=="function"||typeof thumb!=="function"||typeof addClip!=="function")return;
    const el=item(NAME+" "+(window.PALN?PALN[0]:""),thumb(function(x,s){draw(x,s,s,1.5)}),function(){
      try{addClip({type:"bg",track:"bg",kind:"alley_egy",pal:0,dur:Math.max(S.defDur||5,S.dur-S.t)})}catch(e){}});
    if(el)g.appendChild(el);
   }catch(e){}
  };
  const regAll=function(){
   regLib();
   /* المكتبة بتفهرس العناصر من الشبكة نفسها وقت organize، والشبكة كانت
      اتبنت قبل ما ملفات المشاهد تسجّل بقية أنواع الخلفيات (كان الفهرس بيوقف
      عند ٤٨ عنصر). فبنعيد بناء الشبكة دلوقتي وبعدها نفهرس. */
   /* buildGrid نفسه ملفوف في lib.js عشان يعمل organize بعده، فمش بننادي
      organize تاني — النداء التاني بيفهرس الشبكة المرسومة (٤٨ عنصر) وبيمسح
      الفهرس الكامل. */
   try{if(typeof buildGrid==="function")buildGrid()}catch(e){}
   ensureTile();
  };
  regAll();
  window.addEventListener("load",regAll);
  setTimeout(regAll,1500);
 }catch(e){}
})();
