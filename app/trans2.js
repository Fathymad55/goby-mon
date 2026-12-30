/* ==========================================================
   trans2.js — توسيع مكتبة الانتقالات (v0.97.1)
   10 انتقالات جديدة مكتوبة بالكود، كلها بتستخدم نفس حقول
   محرك الانتقالات الموجود (a, tx, ty, s, sx, sy, rot, blur)
   فبتشتغل في المعاينة والتصدير من غير أي تعديل في الريندر.
   مفيش أي كود أو أسماء من أي مشروع تاني.
   ========================================================== */
(function(){
 if(typeof TRANS!=="object")return;
 var add=function(k,n,f){if(!TRANS[k])TRANS[k]={n:n,f:f}};

 /* انزلاق ضبابي: بيدخل من الجنب مع ضبابية بتخف */
 add("glideL","انزلاق ضبابي يسار",function(p,w){return {a:clamp(p*2),tx:-(1-eOut(p))*w*.55,blur:(1-p)*11}});
 add("glideR","انزلاق ضبابي يمين",function(p,w){return {a:clamp(p*2),tx:(1-eOut(p))*w*.55,blur:(1-p)*11}});
 add("glideU","صعود ضبابي",function(p,w,h){return {a:clamp(p*2),ty:(1-eOut(p))*h*.4,blur:(1-p)*9}});

 /* ميل دخول: بيلف ويصغر شوية وهو داخل */
 add("tiltIn","ميل دخول",function(p,w){return {a:clamp(p*3),rot:(1-eOut(p))*-.35,s:.82+.18*eOut(p),tx:-(1-eOut(p))*w*.12}});

 /* حلزون: لف مع تكبير */
 add("spiralIn","حلزون",function(p){return {a:clamp(p*2),rot:(1-eOut(p))*2.2,s:.35+.65*eOut(p)}});

 /* فرد رأسي/أفقي */
 add("unfoldV","فرد رأسي",function(p){return {a:clamp(p*2),sy:Math.max(.02,eOut(p))}});
 add("unfoldH","فرد أفقي",function(p){return {a:clamp(p*2),sx:Math.max(.02,eOut(p))}});

 /* سقوط مرتد */
 add("dropBounce","سقوط مرتد",function(p,w,h){return {a:clamp(p*5),ty:-(1-eBounce(p))*h*.35,s:.9+.1*eBounce(p)}});

 /* تكبير لولبي */
 add("zoomSpin","تكبير لولبي",function(p){return {a:clamp(p*2),s:.5+.5*eOut(p),rot:(1-eOut(p))*-1.1}});

 /* انزلاق مرتد */
 add("slideBounce","انزلاق مرتد",function(p,w){return {a:clamp(p*3),tx:(1-eBounce(p))*w}});

 /* قطع ناعم: ظهور سريع جدًا بتكبير خفيف */
 add("softCut","قطع ناعم",function(p){return {a:clamp(p*6),s:.96+.04*p}});
})();
