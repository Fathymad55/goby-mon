/* ==========================================================
   trans6.js — دخولات وخروجات (٢٠٠ دخول + ٢٠٠ خروج)
   كل بريسِت دالة نقية في p بترجع حقول محرك الانتقالات نفسها
   ({a,tx,ty,s,sx,sy,rot,blur,clip,circ}), بترجع للحالة الطبيعية عند p=1،
   والخروج هو نفسه الدخول معكوس في الزمن (p → 1-p).
   التوليد من عائلات بمعاملات — مفيش أسماء أو أصول من أي مشروع تاني.
   ========================================================== */
(function(){
 function go(){
  if(window.__T6DONE)return;window.__T6DONE=1;
  if(typeof TRANS!=="object"||!TRANS)return;
  var E={
   lin:function(t){return t},
   smooth:function(t){return t*t*(3-2*t)},
   out:function(t){return 1-Math.pow(1-t,3)},
   in:function(t){return t*t*t},
   back:function(t){var c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2)},
   elastic:function(t){if(t<=0)return 0;if(t>=1)return 1;return Math.pow(2,-10*t)*Math.sin((t*10-.75)*(2*Math.PI/3))+1}
  };
  var CL=function(v,a,b){return v<a?a:(v>b?b:v)};
  var OWN=[];
  var add=function(k,n,f,io){
   if(TRANS[k])return;
   TRANS[k]={n:n,f:f,io:io};
   OWN.push(k);
  };
  var mirror=function(f){return function(p,w,h){return f(1-p,w,h)}};

  /* ===== ١) انزلاق من ٨ اتجاهات × ٥ إيقاعات = ٤٠ ===== */
  var DIRS=[[-1,0,"يسار"],[1,0,"يمين"],[0,-1,"فوق"],[0,1,"تحت"],[-1,-1,"يسار فوق"],[1,-1,"يمين فوق"],[-1,1,"يسار تحت"],[1,1,"يمين تحت"]];
  var EASE=[["ناعم","out"],["خطي","lin"],["مرتد","back"],["مرن","elastic"],["بطيء","in"]];
  DIRS.forEach(function(d){EASE.forEach(function(e){
   var key="in_slide_"+Math.abs(d[0])+Math.abs(d[1])+(d[0]<0?"l":d[0]>0?"r":"")+(d[1]<0?"u":d[1]>0?"d":"")+"_"+e[1];
   var f=function(p,w,h){var t=1-E[e[1]](p);return {a:CL(p*2.5,0,1),tx:t*w*.6*d[0],ty:t*h*.6*d[1]}};
   add(key,"دخول انزلاق "+d[2]+" "+e[0],f,"in");
   add(key.replace("in_","out_"),"خروج انزلاق "+d[2]+" "+e[0],mirror(f),"out");
  })});

  /* ===== ٢) انزلاق بضبابية: ٨ اتجاهات × ٣ شدات = ٢٤ ===== */
  DIRS.forEach(function(d){[5,12,22].forEach(function(bl){
   var key="in_slideblur_"+d[2].replace(/ /g,"")+"_"+bl;
   var f=function(p,w,h){var t=1-E.out(p);return {a:CL(p*2.2,0,1),tx:t*w*.5*d[0],ty:t*h*.5*d[1],blur:(1-p)*bl}};
   add(key,"دخول ضبابي "+d[2]+" "+bl,f,"in");
   add(key.replace("in_","out_"),"خروج ضبابي "+d[2]+" "+bl,mirror(f),"out");
  })});

  /* ===== ٣) تكبير من مقياس ابتدائي × ٤ إيقاعات = ٢٠ ===== */
  [.15,.35,.55,.75,.9].forEach(function(s0){["out","back","elastic","smooth"].forEach(function(e){
   var key="in_scale_"+Math.round(s0*100)+"_"+e;
   var f=function(p){var k=E[e](p);return {a:CL(p*3,0,1),s:s0+(1-s0)*k}};
   add(key,"دخول تكبير من "+Math.round(s0*100)+"% — "+e,f,"in");
   add(key.replace("in_","out_"),"خروج تصغير لـ"+Math.round(s0*100)+"% — "+e,mirror(f),"out");
  })});

  /* ===== ٤) دوران دخول: ٤ زوايا × ٣ إيقاعات = ١٢ ===== */
  [-90,90,180,270].forEach(function(ang){["out","back","smooth"].forEach(function(e){
   var key="in_rot_"+ang+"_"+e;
   var f=function(p){var k=E[e](p);return {a:CL(p*2,0,1),rot:(1-k)*ang*Math.PI/180,s:.6+.4*k}};
   add(key,"دخول دوران "+ang+"° "+e,f,"in");
   add(key.replace("in_","out_"),"خروج دوران "+ang+"° "+e,mirror(f),"out");
  })});

  /* ===== ٥) دوران + تكبير: ٣ سرعات × ٤ = ١٢ ===== */
  [1,2,3].forEach(function(sp){["out","back","elastic","smooth"].forEach(function(e){
   var key="in_spin_"+sp+"_"+e;
   var f=function(p){var k=E[e](p);return {a:CL(p*2,0,1),rot:(1-k)*Math.PI*sp,s:.3+.7*k}};
   add(key,"دخول لف وتكبير "+sp+"x "+e,f,"in");
   add(key.replace("in_","out_"),"خروج لف وتصغير "+sp+"x "+e,mirror(f),"out");
  })});

  /* ===== ٦) ظهور مع صعود/هبوط: ٤ اتجاهات × ٣ مسافات = ١٢ ===== */
  [[0,-1,"من تحت"],[0,1,"من فوق"],[-1,0,"من اليمين"],[1,0,"من الشمال"]].forEach(function(d){
   [.08,.18,.3].forEach(function(k){
    var key="in_fade_"+d[2].replace(/ /g,"")+"_"+Math.round(k*100);
    var f=function(p,w,h){var t=1-E.out(p);return {a:CL(p*1.6,0,1),tx:t*w*k*d[0],ty:t*h*k*d[1]}};
    add(key,"دخول تلاشي "+d[2]+" "+Math.round(k*100),f,"in");
    add(key.replace("in_","out_"),"خروج تلاشي "+d[2]+" "+Math.round(k*100),mirror(f),"out");
   })});

  /* ===== ٧) كشف بقناع مستطيل من ٤ جهات × ٣ إيقاعات = ١٢ ===== */
  [[0,"من اليمين"],[1,"من الشمال"],[2,"من فوق"],[3,"من تحت"]].forEach(function(side){
   ["out","smooth","lin"].forEach(function(e){
    var key="in_wipe_"+side[0]+"_"+e;
    var f=function(p,w,h){var k=E[e](p),r;
     if(side[0]===0)r=[0,0,k*w,h];else if(side[0]===1)r=[w-k*w,0,k*w,h];
     else if(side[0]===2)r=[0,0,w,k*h];else r=[0,h-k*h,w,k*h];
     return {a:1,clip:r}};
    add(key,"دخول كشف "+side[1]+" "+e,f,"in");
    add(key.replace("in_","out_"),"خروج كشف "+side[1]+" "+e,mirror(f),"out");
   })});

  /* ===== ٨) قزحية/دائرة: ٣ مقاسات × ٢ = ٦ ===== */
  [.6,.9,1.4].forEach(function(k0){["out","smooth"].forEach(function(e){
   var key="in_iris_"+Math.round(k0*100)+"_"+e;
   var f=function(p,w,h){var k=E[e](p);return {a:1,circ:{x:w/2,y:h/2,r:Math.hypot(w,h)*.55*k*k0}}};
   var fo=function(p,w,h){var k=E[e](p);return {a:1,circ:{x:w/2,y:h/2,r:Math.hypot(w,h)*.55*k*k0*.7}}};
   add(key,"دخول قزحية "+Math.round(k0*100)+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج قزحية "+Math.round(k0*100)+" "+e,mirror(fo),"out");
  })});

  /* ===== ٩) ارتداد واستقرار: ٤ مسافات × ٣ = ١٢ ===== */
  [.1,.2,.3,.45].forEach(function(d){["back","elastic","out"].forEach(function(e){
   var key="in_bounce_"+Math.round(d*100)+"_"+e;
   var f=function(p,w,h){var t=1-E[e](p);return {a:CL(p*2,0,1),ty:t*h*d,s:1-Math.abs(t)*.06}};
   add(key,"دخول ارتداد "+Math.round(d*100)+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج ارتداد "+Math.round(d*100)+" "+e,mirror(f),"out");
  })});

  /* ===== ١٠) ستائر/شرائح: ٤ اتجاهات × ٣ = ١٢ ===== */
  [[0,"رأسي"],[1,"أفقي"]].forEach(function(o){
   [3,5,8].forEach(function(n){["out","smooth"].forEach(function(e){
    var key="in_blinds_"+o[0]+"_"+n+"_"+e;
    var f=function(p,w,h){var k=E[e](p),rs=[];
     for(var i=0;i<n;i++){var band=(o[0]===0)?[0,i*h/n,w,k*h/n]:[i*w/n,0,k*w/n,h];rs.push(band)}
     return {a:1,rects:rs}};
    add(key,"دخول ستارة "+o[1]+" "+n+" "+e,f,"in");
    add(key.replace("in_","out_"),"خروج ستارة "+o[1]+" "+n+" "+e,mirror(f),"out");
   })});
  });

  /* ===== ١١) قلب: محورين × ٢ = ٤ ===== */
  [["x","أفقي"],["y","رأسي"]].forEach(function(ax){["out","smooth"].forEach(function(e){
   var key="in_flip_"+ax[0]+"_"+e;
   var f=function(p){var k=E[e](p),c=Math.abs(Math.cos((1-k)*Math.PI/2));
    return {a:CL(p*2,0,1),sx:ax[0]==="x"?Math.max(.02,c):1,sy:ax[0]==="y"?Math.max(.02,c):1}};
   add(key,"دخول قلب "+ax[1]+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج قلب "+ax[1]+" "+e,mirror(f),"out");
  })});

  /* ===== ١٢) سحق وتمدد: ٣ نسب × ٢ = ٦ ===== */
  [.3,.5,.7].forEach(function(k0){["out","back"].forEach(function(e){
   var key="in_squash_"+Math.round(k0*100)+"_"+e;
   var f=function(p){var k=E[e](p);return {a:CL(p*2,0,1),sx:k0+(1-k0)*k,sy:1.25-.25*k}};
   add(key,"دخول سحق "+Math.round(k0*100)+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج سحق "+Math.round(k0*100)+" "+e,mirror(f),"out");
  })});

  /* ===== ١٣) ميل ودخول: ٤ زوايا = ٤ ===== */
  [-20,-10,10,20].forEach(function(deg){
   var key="in_tilt_"+deg;
   var f=function(p){var k=E.out(p);return {a:CL(p*2,0,1),rot:(1-k)*deg*Math.PI/180,tx:(1-k)*40,s:.85+.15*k}};
   add(key,"دخول ميل "+deg+"°",f,"in");
   add(key.replace("in_","out_"),"خروج ميل "+deg+"°",mirror(f),"out");
  });

  /* ===== ١٤) انزلاق مع تجاوز: ٤ اتجاهات × ٢ = ٨ ===== */
  DIRS.slice(0,4).forEach(function(d){[1.12,1.3].forEach(function(ov){
   var key="in_overshoot_"+d[2].replace(/ /g,"")+"_"+Math.round(ov*100);
   var f=function(p,w,h){var k=E.back(p),t=(1-k)*ov;return {a:CL(p*2.5,0,1),tx:t*w*.5*d[0],ty:t*h*.5*d[1]}};
   add(key,"دخول تجاوز "+d[2]+" "+Math.round(ov*100),f,"in");
   add(key.replace("in_","out_"),"خروج تجاوز "+d[2]+" "+Math.round(ov*100),mirror(f),"out");
  })});

  /* ===== ١٥) سقوط من فوق بارتداد: ٤ مسافات = ٤ ===== */
  [.6,.9,1.3,1.8].forEach(function(hh){
   var key="in_drop_"+Math.round(hh*100);
   var f=function(p,w,h){var t=1-E.back(p);return {a:CL(p*3,0,1),ty:-t*h*hh*.4,s:1-Math.abs(t)*.04}};
   add(key,"دخول سقوط "+Math.round(hh*100),f,"in");
   add(key.replace("in_","out_"),"خروج سقوط "+Math.round(hh*100),mirror(f),"out");
  });

  /* ===== ١٦) دفعة مع تعتيم: ٤ اتجاهات = ٤ ===== */
  DIRS.slice(0,4).forEach(function(d){
   var key="in_push_"+d[2].replace(/ /g,"");
   var f=function(p,w,h){var t=1-E.smooth(p);return {a:.35+.65*CL(p*1.6,0,1),tx:t*w*.9*d[0],ty:t*h*.9*d[1],s:1+.12*t}};
   add(key,"دخول دفعة "+d[2],f,"in");
   add(key.replace("in_","out_"),"خروج دفعة "+d[2],mirror(f),"out");
  });

  /* ===== ١٧) ظهور متدرج (خطوات): ٣ خطوات × ٢ = ٦ ===== */
  [3,5,8].forEach(function(n){["lin","smooth"].forEach(function(e){
   var key="in_steps_"+n+"_"+e;
   var f=function(p){var k=E[e](p);return {a:Math.min(1,Math.ceil(k*n)/n),s:.94+.06*k}};
   add(key,"دخول خطوات "+n+" "+e,f,"in");
   add(key.replace("in_","out_"),"خروج خطوات "+n+" "+e,mirror(f),"out");
  })});

  /* ===== ١٨) تكبير مع ضبابية: ٤ شدات = ٤ ===== */
  [4,8,14,22].forEach(function(bl){
   var key="in_zoomb_"+bl;
   var f=function(p){var k=E.out(p);return {a:CL(p*2,0,1),s:.7+.3*k,blur:(1-k)*bl}};
   add(key,"دخول تكبير ضبابي "+bl,f,"in");
   add(key.replace("in_","out_"),"خروج تصغير ضبابي "+bl,mirror(f),"out");
  });

  window.__T6={in:OWN.filter(function(k){return k.indexOf("in_")===0}).length,
               out:OWN.filter(function(k){return k.indexOf("out_")===0}).length,
               keys:OWN};
 }
 if(typeof TRANS==="object"&&TRANS)go();
 else{var n=0,t=setInterval(function(){n++;if((typeof TRANS==="object"&&TRANS)||n>200){clearInterval(t);go()}},40)}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else setTimeout(go,0);
})();
