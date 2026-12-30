/* ==========================================================
   trans5.js — مكتبة الانتقالات الكبيرة (٢٠٠ انتقال)
   كل انتقال دالة نقية في p (0..1) بترجع نفس حقول محرك الانتقالات:
   {a, tx, ty, s, sx, sy, rot, blur} — فبتشتغل في المعاينة والتصدير
   بنفس الكود، وكلها بترجع للحالة الطبيعية عند p=1.
   التوليد من عائلات بمعاملات، مفيش أسماء أو أصول من أي مشروع تاني.
   ========================================================== */
(function(){
 /* التحميل بيختلف بين نسخة الريبو والبيلد (effects.js ممكن تتحمّل defer)،
    فبنشغّل التوليد أول ما TRANS يبقى موجود. */
 function go(){
  if(window.__T5DONE)return;window.__T5DONE=1;
  if(typeof TRANS!=="object"||!TRANS)return;
 var E={
  lin:function(t){return t},
  smooth:function(t){return t*t*(3-2*t)},
  out:function(t){return 1-Math.pow(1-t,3)},
  expo:function(t){return t<=0?0:Math.pow(2,10*(t-1))},
  back:function(t){var c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)},
  bounce:function(t){return typeof eBounce==="function"?eBounce(t):E.out(t)}
 };
 var CL=function(v,a,b){return v<a?a:(v>b?b:v)};
 var A=function(p,k){return CL(p*(k||2),0,1)};
 var OWN=[];
 var add=function(k,n,f){if(!TRANS[k]){TRANS[k]={n:n,f:f};OWN.push(k)}};

 /* ١) انزلاق من ٨ اتجاهات × ٣ إيقاعات = ٢٤ */
 var DIRS=[[-1,0,"يسار"],[1,0,"يمين"],[0,-1,"فوق"],[0,1,"تحت"],[-1,-1,"يسار فوق"],[1,-1,"يمين فوق"],[-1,1,"يسار تحت"],[1,1,"يمين تحت"]];
 var EA=[["ناعم","out"],["خطي","lin"],["مرتد","back"]];
 DIRS.forEach(function(d){EA.forEach(function(e){
  add("sld_"+Math.abs(d[0])+Math.abs(d[1])+(d[0]<0?"l":d[0]>0?"r":"")+(d[1]<0?"u":d[1]>0?"d":"")+"_"+e[1],
   "انزلاق "+d[2]+" "+e[0],function(p,w,h){var t=1-E[e[1]](p);return {a:A(p*2),tx:t*w*.55*d[0],ty:t*h*.55*d[1]}});
 })});

 /* ٢) انزلاق بضبابية من ٨ اتجاهات × شدتين = ١٦ */
 DIRS.forEach(function(d){[6,16].forEach(function(bl){
  add("blur_"+d[2].replace(/ /g,"")+"_"+bl,"انزلاق ضبابي "+d[2]+" "+bl,
   function(p,w,h){var t=1-E.out(p);return {a:A(p*2),tx:t*w*.5*d[0],ty:t*h*.5*d[1],blur:(1-p)*bl}});
 })});

 /* ٣) تكبير/تصغير × ٤ شدة × ٢ إيقاع = ١٦ */
 [["تكبير",0.35],["تكبير",0.6],["تصغير",1.7],["تصغير",2.6]].forEach(function(z,i){
  ["out","back"].forEach(function(e){
   add("zoom_"+i+"_"+e,(z[0]==="تكبير"?"دخول بتكبير ":"دخول بتصغير ")+z[1]+" — "+e,
    function(p){var t=E[e](p);return {a:A(p*2),s:z[0]==="تكبير"?(1-z[1])+z[1]*t:1+(z[1]-1)*(1-t)}});
  });
 });

 /* ٤) دوران دخول من ٨ زوايا × اتجاهين = ١٦ */
 [[-0.4,0.4],[-0.8,0.8],[-1.4,1.4],[-2.2,2.2],[-3.14,3.14],[-0.2,0.2],[-1.0,1.0],[-2.8,2.8]].forEach(function(r,i){
  [1,-1].forEach(function(sgn){
   add("rotin_"+i+(sgn>0?"a":"b"),"دوران دخول "+(i+1)+" "+(sgn>0?"يمين":"شمال"),
    function(p){var t=1-E.out(p);return {a:A(p*2.5),rot:t*r[0]*sgn,s:.85+.15*E.out(p)}});
  });
 });

 /* ٥) سحق/تمدد ٦ أشكال */
 [["x",0.1],["x",0.35],["y",0.1],["y",0.35],["xy",0.2],["xy",0.5]].forEach(function(q,i){
  add("squash_"+i,"سحق "+(q[0]==="x"?"أفقي":q[0]==="y"?"رأسي":"ثنائي")+" "+q[1],
   function(p){var t=Math.max(0.02,E.out(p));var o={a:A(p*3)};
    if(q[0]==="x"||q[0]==="xy")o.sx=q[1]+(1-q[1])*t;
    if(q[0]==="y"||q[0]==="xy")o.sy=q[1]+(1-q[1])*t;return o});
 });

 /* ٦) سقوط مرتد ٦ شدات */
 [0.15,0.25,0.4,0.55,0.7,1.0].forEach(function(k,i){
  add("drop_"+i,"سقوط مرتد "+Math.round(k*100),function(p,w,h){var t=1-E.bounce(p);return {a:A(p*4),ty:-t*h*k,s:.94+.06*E.bounce(p)}});
 });

 /* ٧) قلب ٤ */
 [["x",1],["x",-1],["y",1],["y",-1]].forEach(function(q,i){
  add("flip_"+i,"قلب "+(q[0]==="x"?"أفقي":"رأسي")+(q[1]>0?" يمين":" شمال"),
   function(p){var t=Math.sin(p*Math.PI/2);var o={a:1};if(q[0]==="x")o.sx=Math.max(0.02,Math.abs(t));else o.sy=Math.max(0.02,Math.abs(t));return o});
 });

 /* ٨) قزحية من ٨ زوايا */
 DIRS.forEach(function(d,i){
  add("iris_"+i,"قزحية من "+d[2],function(p){var t=Math.max(0.02,E.out(p));return {a:A(p*3),s:t*.95+.05,tx:(1-t)*d[0]*20,ty:(1-t)*d[1]*20}});
 });

 /* ٩) جليتش ٦ */
 [8,14,20,28,36,46].forEach(function(amp,i){
  add("glitch_"+i,"جليتش "+amp,function(p,w){
   var t=1-p,ph=Math.sin(p*Math.PI*6+0.9);
   return {a:A(p*3),tx:ph*amp*1.4*t,sx:1+(ph*amp/700)*t,blur:t*2.5};
  });
 });

 /* ١٠) لف + تكبير ١٠ */
 [0.5,0.8,1.1,1.5,1.9,2.3,2.7,3.1,3.6,4.2].forEach(function(r,i){
  add("spin_"+i,"لف وتكبير "+r,function(p){var t=1-E.out(p);return {a:A(p*2),rot:t*r,s:.6+.4*E.out(p)}});
 });

 /* ١١) تلاشي بتكبير ناعم ١٠ */
 [1.04,1.08,1.12,1.18,1.25,0.96,0.92,0.88,0.82,0.75].forEach(function(z,i){
  add("soft_"+i,"ظهور ناعم "+z,function(p){var t=E.out(p);return {a:CL(p*1.6,0,1),s:1+(z-1)*(1-t)}});
 });

 /* ١٢) دوران + انزلاق ١٢ */
 [[-0.6,-1,0],[-0.6,1,0],[0.6,-1,0],[0.6,1,0],[-0.9,0,-1],[0.9,0,-1],[-0.9,0,1],[0.9,0,1],[-1.4,-1,-1],[1.4,1,1],[-1.4,1,-1],[1.4,-1,1]].forEach(function(q,i){
  add("rotsld_"+i,"دوران وانزلاق "+(i+1),function(p,w,h){var t=1-E.out(p);return {a:A(p*2.5),rot:t*q[0],tx:t*w*.4*q[1],ty:t*h*.4*q[2]}});
 });

 /* ١٣) خطوات/تقطيع ٨ */
 [2,3,4,5,6,8,10,12].forEach(function(n,i){
  add("step_"+i,"ظهور على "+n+" خطوات",function(p){var q=Math.min(1,Math.floor(p*n+0.0001)/n);return {a:q<=0?0.001:q,s:1}});
 });

 /* ١٤) ميل/قص ٨ */
 [[1,-0.35],[1,0.35],[-1,-0.35],[-1,0.35],[1,-0.6],[1,0.6],[-1,-0.6],[-1,0.6]].forEach(function(q,i){
  add("skew_"+i,"ميل "+(i+1),function(p,w){var t=1-E.out(p);return {a:A(p*2.5),rot:t*q[1]*.5,sx:Math.max(.05,1-Math.abs(t*q[1])),tx:t*w*.25*q[0]}});
 });

 /* ١٥) انزلاق مرتد ٨ اتجاهات */
 DIRS.forEach(function(d,i){
  add("sldb_"+i,"انزلاق مرتد "+d[2],function(p,w,h){var t=1-E.bounce(p);return {a:A(p*3),tx:t*w*.5*d[0],ty:t*h*.5*d[1]}});
 });

 /* ١٦) ضبابية دخول من ٤ جهات × شدتين */
 [["x",-1],["x",1],["y",-1],["y",1]].forEach(function(q,i){[8,18].forEach(function(bl){
  add("bl_"+i+"_"+bl,"دخول ضبابي "+(q[0]==="x"?"أفقي":"رأسي")+" "+bl,
   function(p,w,h){var t=1-E.out(p);var o={a:CL(p*1.8,0,1),blur:t*bl};
    if(q[0]==="x")o.tx=t*w*.25*q[1];else o.ty=t*h*.25*q[1];return o});
 })});

 /* ١٧) من الزاوية للوسط ٨ */
 DIRS.forEach(function(d,i){
  add("corner_"+i,"من "+d[2]+" للوسط",function(p,w,h){var t=1-E.out(p);return {a:A(p*2),tx:t*w*.45*d[0],ty:t*h*.45*d[1],s:.7+.3*E.out(p)}});
 });

 /* ١٨) سقوط مع دوران ٨ */
 [0.4,0.8,1.2,1.6,-0.4,-0.8,-1.2,-1.6].forEach(function(r,i){
  add("droprot_"+i,"سقوط ودوران "+(i+1),function(p,h){var t=1-E.bounce(p);return {a:A(p*3),ty:-t*(h||1)*.3,rot:t*r}});
 });

 /* ١٩) نبض ٨ */
 [0.06,0.1,0.16,0.22,0.3,0.4,0.5,0.65].forEach(function(k,i){
  add("pulse_"+i,"نبض "+Math.round(k*100),function(p){var s=1+k*Math.sin(p*Math.PI);return {a:A(p*3),s:s}});
 });

 /* ٢٠) ستارة ٨ */
 [[1,0],[1,1],[0,0],[0,1],[1,2],[1,3],[0,2],[0,3]].forEach(function(q,i){
  add("curtain_"+i,"ستارة "+(i+1),function(p){var t=Math.max(.02,E.out(p));var o={a:A(p*2)};
   if(q[0])o.sy=t;else o.sx=t;
   o.tx=(1-t)*8*(q[1]%2?1:-1);return o});
 });

 /* ٢١) انزلاق + تكبير ١٢ */
 var ZO=[[0.7,"تصغير"],[1.25,"تكبير"],[1.6,"تكبير قوي"]];
 [[-1,0,"يسار"],[1,0,"يمين"],[0,-1,"فوق"],[0,1,"تحت"]].forEach(function(d){
  ZO.forEach(function(z){
   add("sldz_"+d[2].replace(/ /g,"")+"_"+z[0],"انزلاق "+d[2]+" "+z[1],
    function(p,w,h){var t=1-E.out(p);return {a:A(p*2),tx:t*w*.45*d[0],ty:t*h*.45*d[1],s:1+(z[0]-1)*(1-E.out(p))}});
  });
 });

 /* تنظيف: أي انتقال مالوش تأثير مرئي أو مش بيرجع للحالة الطبيعية بيتشال */
 try{
  var bad=[],W=1000,H=600;
  for(var oi=0;oi<OWN.length;oi++){
   var k=OWN[oi],e=TRANS[k];if(!e||typeof e.f!=="function"){bad.push(k);continue}
   var p5=e.f(0.5,W,H),p1=e.f(1,W,H);
   if(!p5||!p1){bad.push(k);continue}
   var vis=Math.abs((p5.a===undefined?1:p5.a)-1)>0.05||Math.abs(p5.tx||0)>2||Math.abs(p5.ty||0)>2||
     Math.abs((p5.s===undefined?1:p5.s)-1)>0.02||Math.abs((p5.sx===undefined?1:p5.sx)-1)>0.02||
     Math.abs((p5.sy===undefined?1:p5.sy)-1)>0.02||Math.abs(p5.rot||0)>0.02||(p5.blur||0)>1;
   var rest=Math.abs((p1.a===undefined?1:p1.a)-1)<0.01&&Math.abs(p1.tx||0)<0.5&&Math.abs(p1.ty||0)<0.5&&
     Math.abs((p1.s===undefined?1:p1.s)-1)<0.01&&Math.abs((p1.sx===undefined?1:p1.sx)-1)<0.01&&
     Math.abs((p1.sy===undefined?1:p1.sy)-1)<0.01&&Math.abs(p1.rot||0)<0.01;
   if(!vis||!rest)bad.push(k);
  }
  bad.forEach(function(k){try{delete TRANS[k]}catch(e){}});
  window.__TRANS5={mine:OWN.length,alive:OWN.filter(function(k){return !!TRANS[k]}).length,bad:bad.length,badKeys:bad.slice(0,20)};
 }catch(e){try{console.error("trans5 clean",e)}catch(_){}}
}
 if(typeof TRANS==="object"&&TRANS)go();
 else{document.addEventListener("DOMContentLoaded",go);addEventListener("load",go);}
})();
