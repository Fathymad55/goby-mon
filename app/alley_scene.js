/* alley_scene.js — يوصّل مشهد الحارة المرسوم بالكود (alley_parallax.js) كخلفية
   جاهزة في مكتبة الخلفيات، وكل حاجة بترسم من نفس الكود: إضاءة وظلال وبارالاكس،
   وكله دالة في الوقت t، فالمعاينة = التصدير ومفيش أصول صور محتاجة.
   التسجيل على BG هو اللي بيخلي الخلفية تبان في تاب «خلفيات» (app.js)، وفي فهرس
   المكتبة والبحث (lib.js)، وفي drawClip وقت المعاينة والتصدير. */
(function(){
 try{
  if(!window.ALLEYP||typeof ALLEYP.render!=="function")return;
  var NAME="حارة مصرية (بارالاكس)";
  /* ALLEYP.render بيرسم على كانفاس (بياخد getContext بنفسه)، ومسار الخلفيات في
     المحرر بيبعت سياق 2D. فبنرسم على كانفاس واحد بنعيد استخدامه بنفس مقاس الفريم
     وبعدين نلصقه على السياق. */
  var _cv=null;
  function draw(c,w,h,t,pal){
   try{
    var W=Math.max(2,Math.round(w)),H=Math.max(2,Math.round(h));
    /* بنرسم بمقاس الفريم نفسه. جرّبنا نرسم على ١٢٨٠×٧٢٠ ونكبّر: التكلفة بتنزل
       للنص بس حواف الشبابيك والرايات والنخل بتبان ناعمة في التصدير ١٠٨٠p، وده
       باين جنب أي عنصر تاني في نفس الفريم. فالجودة الأول، والتمن مقاس تحت. */
    var iw=W,ih=H;
    if(!_cv)_cv=document.createElement("canvas");
    if(_cv.width!==iw||_cv.height!==ih){_cv.width=iw;_cv.height=ih}
    /* البارالاكس بيمشي على طول الكليب، وبحد أدنى ١٢ ثانية عشان المشهد ما يجمّدش
       بسرعة في مشروع قصير. بعد المدة البان بيثبت والباقي (ناس ودخان وضوء) بيفضل
       بيتحرك لأن وقته t نفسه. */
    var dur=Math.max(12,(typeof S!=="undefined"&&S&&S.dur)||12);
    ALLEYP.render(_cv,{dur:dur},t,iw,ih);
    tint(_cv.getContext("2d"),iw,ih,pal);
    c.drawImage(_cv,0,0,w,h);
   }catch(e){}
  }
  /* المشهد ليه باليتته الخاصة (غروب)، ومسار الخلفيات بيعرض كل خلفية بعدد باليتات
     البرنامج. من غير التلوين ده العشر بلاطات بيطلعوا نفس الصورة بالحرف، وده
     بيبان غلط في المكتبة. التلوين بيدي كل باليتة مزاج مختلف مع نفس الرسم. */
  function tint(g,w,h,pal){
   try{
    if(!pal||pal.length<3)return;
    var lg=g.createLinearGradient(0,0,w*.7,h);
    lg.addColorStop(0,pal[0]);lg.addColorStop(.55,pal[1]);lg.addColorStop(1,pal[2]);
    g.save();g.globalCompositeOperation="overlay";g.globalAlpha=.42;g.fillStyle=lg;g.fillRect(0,0,w,h);g.restore();
   }catch(e){}
  }
  /* كل خلفية في التطبيق بتترسم من كاش الفريم بتاع drawClip اللي بيتغير مرتين في
     الثانية. المشهد ده متحرك (ناس بتعدّي ودخان وضوء بيتنفس)، فلو مشي على نفس
     الكاش هيبان متقطّع. العلامة دي بتخلي drawClip يرسمه كل فريم. */
  draw.fullFps=true;
  if(typeof BG!=="undefined"&&BG&&!BG.alley_egy)BG.alley_egy=[NAME,draw];
 }catch(e){}
})();
