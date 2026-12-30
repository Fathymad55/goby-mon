/* ==========================================================
   anim7.js — ٢٠٠ حركة مستمرة (تحريك)
   كل حركة دالة نقية f(lt,dur,w,h) بترجع نفس حقول محرك الانتقال
   ({a,tx,ty,s,sx,sy,rot,blur,clip,circ})، والزمن جاي من التايم لاين
   بتاعنا مش من ساعة النظام، فالمعاينة والتصدير بيدّوا نفس الشكل فريم فريم.
   الحركات كلها دورية وبتبدأ من الحالة الطبيعية عند lt=0 عشان مفيش قفزة.
   مفيش أي أصل أو كود من مشروع تاني — كلها معادلات.
   ========================================================== */
(function(){
 if(window.__A7)return;
 var L={},OWN=[];
 var TAU=Math.PI*2;
 function add(k,n,f){if(L[k])return;L[k]={n:n,f:f};OWN.push(k)}
 function osc(lt,sp){return Math.sin(TAU*sp*lt)}          /* -1..1 */
 function pos(lt,sp){return .5+.5*Math.sin(TAU*sp*lt)}    /* 0..1 */
 function rad(d){return d*Math.PI/180}

 /* ١) نبض تكبير: ٤ شِدّات × ٤ سرعات = ١٦ */
 [.04,.09,.15,.22].forEach(function(a){[.8,1.4,2.2,3.2].forEach(function(sp){
  add("an_pulse_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "نبض تكبير "+Math.round(a*100)+"% سرعة "+sp,function(lt){return {s:1+a*osc(lt,sp)}});
 })});

 /* ٢) نبض أفقي (عرض): ٣ × ٣ = ٩ */
 [.05,.1,.16].forEach(function(a){[1,1.8,2.8].forEach(function(sp){
  add("an_pulsex_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "نبض عرض "+Math.round(a*100)+"% سرعة "+sp,function(lt){return {sx:1+a*osc(lt,sp)}});
 })});

 /* ٣) نبض رأسي (طول): ٣ × ٣ = ٩ */
 [.05,.1,.16].forEach(function(a){[1,1.8,2.8].forEach(function(sp){
  add("an_pulsey_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "نبض طول "+Math.round(a*100)+"% سرعة "+sp,function(lt){return {sy:1+a*osc(lt,sp)}});
 })});

 /* ٤) اهتزاز أفقي: ٣ × ٣ = ٩ */
 [.01,.02,.035].forEach(function(a){[6,9,13].forEach(function(sp){
  add("an_shakex_"+Math.round(a*1000)+"_"+sp,
   "اهتزاز أفقي "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w){return {tx:a*w*osc(lt,sp)}});
 })});

 /* ٥) اهتزاز رأسي: ٣ × ٣ = ٩ */
 [.01,.02,.035].forEach(function(a){[6,9,13].forEach(function(sp){
  add("an_shakey_"+Math.round(a*1000)+"_"+sp,
   "اهتزاز رأسي "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w,h){return {ty:a*h*osc(lt,sp)}});
 })});

 /* ٦) مدار دائري: ٣ أنصاف × ٣ سرعات = ٩ */
 [.02,.04,.07].forEach(function(a){[.8,1.6,2.6].forEach(function(sp){
  add("an_orbit_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "مدار دائري "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w,h){
    return {tx:a*w*(Math.cos(TAU*sp*lt)-1),ty:a*h*Math.sin(TAU*sp*lt)}});
 })});

 /* ٧) دوران مستمر: ٣ سرعات × ٢ اتجاه = ٦ */
 [.15,.35,.7].forEach(function(sp){[1,-1].forEach(function(dr){
  add("an_spin_"+String(sp).replace(".","")+"_"+(dr>0?"cw":"ccw"),
   "دوران مستمر "+sp+" لفة/ث "+(dr>0?"مع عقارب":"عكس عقارب"),
   function(lt){return {rot:TAU*sp*lt*dr}});
 })});

 /* ٨) تمايل دوران: ٣ زوايا × ٣ سرعات = ٩ */
 [4,9,16].forEach(function(a){[1,1.8,2.8].forEach(function(sp){
  add("an_wob_"+a+"_"+String(sp).replace(".",""),
   "تمايل دوران "+a+"° سرعة "+sp,function(lt){return {rot:rad(a)*osc(lt,sp)}});
 })});

 /* ٩) طفو: ٣ مسافات × ٣ سرعات = ٩ */
 [.015,.03,.055].forEach(function(a){[.4,.8,1.4].forEach(function(sp){
  add("an_float_"+Math.round(a*1000)+"_"+String(sp).replace(".",""),
   "طفو "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w,h){return {ty:-a*h*osc(lt,sp)}});
 })});

 /* ١٠) وميض: ٣ عُمق × ٣ سرعات = ٩ */
 [.35,.6,.85].forEach(function(dp){[1.5,3,5].forEach(function(sp){
  add("an_flick_"+Math.round(dp*100)+"_"+String(sp).replace(".",""),
   "وميض "+Math.round(dp*100)+"% سرعة "+sp,function(lt){return {a:1-dp*.5*(1-Math.cos(TAU*sp*lt))}});
 })});

 /* ١١) نبض ضبابي: ٣ شِدّات × ٣ سرعات = ٩ */
 [4,9,16].forEach(function(b){[.8,1.6,2.6].forEach(function(sp){
  add("an_blur_"+b+"_"+String(sp).replace(".",""),
   "نبض ضبابي "+b+"px سرعة "+sp,function(lt){return {blur:b*.5*(1-Math.cos(TAU*sp*lt))}});
 })});

 /* ١٢) زوم دريفت: ٣ شِدّات × ٢ اتجاه = ٦ */
 [.08,.16,.28].forEach(function(a){[1,-1].forEach(function(dr){
  add("an_zoom_"+Math.round(a*100)+"_"+(dr>0?"in":"out"),
   "زوم مستمر "+Math.round(a*100)+"% "+(dr>0?"داخل":"خارج"),
   function(lt){return {s:1+dr*a*.5*(1-Math.cos(TAU*.25*lt))}});
 })});

 /* ١٣) بانوراما: ٤ اتجاهات × ٢ مسافات = ٨ */
 [[-1,0,"يسار"],[1,0,"يمين"],[0,-1,"فوق"],[0,1,"تحت"]].forEach(function(d){
  [.03,.07].forEach(function(a){
   add("an_pan_"+(d[2])+"_"+Math.round(a*100),
    "بانوراما "+d[2]+" "+Math.round(a*100)+"%",function(lt,du,w,h){
     return {tx:a*w*d[0]*osc(lt,.5),ty:a*h*d[1]*osc(lt,.5)}});
  })
 });

 /* ١٤) ارتداد: ٣ ارتفاعات × ٣ سرعات = ٩ */
 [.02,.045,.08].forEach(function(a){[1.2,2.2,3.4].forEach(function(sp){
  add("an_bounce_"+Math.round(a*1000)+"_"+String(sp).replace(".",""),
   "ارتداد "+Math.round(a*100)+"% سرعة "+sp,function(lt,d,w,h){
    return {ty:-a*h*Math.abs(Math.sin(Math.PI*sp*lt))}});
 })});

 /* ١٥) تأرجح من القاعدة: ٣ زوايا × ٣ سرعات = ٩ */
 [5,10,18].forEach(function(a){[.9,1.6,2.6].forEach(function(sp){
  add("an_swing_"+a+"_"+String(sp).replace(".",""),
   "تأرجح "+a+"° سرعة "+sp,function(lt,d,w){
    var r=rad(a)*osc(lt,sp);return {rot:r,tx:-Math.sin(r)*w*.18}});
 })});

 /* ١٦) ضغط وتمدد: ٣ شِدّات × ٣ سرعات = ٩ */
 [.06,.12,.2].forEach(function(a){[1,1.8,2.8].forEach(function(sp){
  add("an_squash_"+Math.round(a*100)+"_"+String(sp).replace(".",""),
   "ضغط وتمدد "+Math.round(a*100)+"% سرعة "+sp,function(lt){
    var v=osc(lt,sp);return {sx:1+a*v,sy:1-a*v}});
 })});

 /* ١٧) رجفة: ٣ شِدّات × ٣ سرعات = ٩ */
 [.006,.012,.02].forEach(function(a){[7,11,16].forEach(function(sp){
  var OX=.6*Math.sin(1.3),OY=1+.6*Math.sin(.7);
  add("an_jitter_"+Math.round(a*1000)+"_"+sp,
   "رجفة "+(a*100).toFixed(1)+"% سرعة "+sp,function(lt,d,w,h){
    return {tx:a*w*(Math.sin(TAU*sp*lt)+.6*Math.sin(TAU*sp*2.7*lt+1.3)-OX),
            ty:a*h*(Math.cos(TAU*sp*1.7*lt)+.6*Math.sin(TAU*sp*3.1*lt+.7)-OY)}});
 })});

 /* ١٨) مسح ضوئي: ٣ سرعات × ٢ محور = ٦ */
 [.5,1,1.8].forEach(function(sp){[0,1].forEach(function(ax){
  add("an_wipe_"+String(sp).replace(".","")+"_"+(ax?"v":"h"),
   "مسح "+(ax?"رأسي":"أفقي")+" سرعة "+sp,function(lt,d,w,h){
    var k=1-.35*.5*(1-Math.cos(TAU*sp*lt));
    if(k>=.999)return {};
    return ax?{clip:[0,0,w,h*k]}:{clip:[0,0,w*k,h]}});
 })});

 /* ١٩) قزحية نبض: ٣ سرعات × ٣ عُمق = ٩ */
 [.5,1,1.8].forEach(function(sp){[.55,.72,.88].forEach(function(dp){
  add("an_iris_"+String(sp).replace(".","")+"_"+Math.round(dp*100),
   "قزحية "+Math.round(dp*100)+"% سرعة "+sp,function(lt){
    return {circ:1-dp*.5*(1-Math.cos(TAU*sp*lt))}});
 })});

 /* ٢٠) تلاشي مع نبض: ٣ سرعات × ٣ عُمق = ٩ */
 [1,2,3].forEach(function(sp){[.3,.5,.7].forEach(function(dp){
  add("an_fadep_"+sp+"_"+Math.round(dp*100),
   "تلاشي نابض "+Math.round(dp*100)+"% سرعة "+sp,function(lt){
    return {a:1-dp*.5*(1-Math.cos(TAU*sp*lt)),s:1+.15*dp*osc(lt,sp)}});
 })});

 /* ٢١) دوران مع نبض: ٣ سرعات × ٣ شِدّات = ٩ */
 [.5,1,2].forEach(function(sp){[.05,.1,.16].forEach(function(a){
  add("an_spinp_"+String(sp).replace(".","")+"_"+Math.round(a*100),
   "دوران نابض "+sp+" لفة/ث "+Math.round(a*100)+"%",function(lt){
    return {rot:TAU*sp*lt,s:1+a*osc(lt,sp*2)}});
 })});

 /* ٢٢) ارتداد دوران: ٣ سرعات × ٣ زوايا = ٩ */
 [1.2,2.2,3.4].forEach(function(sp){[6,12,20].forEach(function(a){
  add("an_rotb_"+String(sp).replace(".","")+"_"+a,
   "ارتداد دوران "+a+"° سرعة "+sp,function(lt,d,w,h){
    var k=Math.abs(Math.sin(Math.PI*sp*lt));
    return {rot:rad(a)*k,ty:-h*.012*k}});
 })});

 /* ٢٣) نبضة قلب: ٥ سرعات = ٥ */
 function beat(ph){
  var p1=Math.max(0,Math.sin(Math.PI*Math.min(1,ph/.22)));
  var p2=Math.max(0,Math.sin(Math.PI*Math.min(1,Math.max(0,ph-.3)/.22)));
  return p1+.55*p2;
 }
 [.9,1.3,1.8,2.4,3.2].forEach(function(sp){
  add("an_beat_"+String(sp).replace(".",""),
   "نبضة قلب سرعة "+sp,function(lt){return {s:1+.1*beat((lt*sp)%1)}});
 });

 window.LOOP=L;
 window.__A7={count:OWN.length,keys:OWN,names:OWN.map(function(k){return L[k].n})};

 /* ---- الوصل بمحرك الرسم: نلفّ trState عشان الحركة تدخل في المعاينة والتصدير ---- */
 function wire(){
  if(typeof trState!=="function"||trState.__a7)return false;
  var _ts=trState;
  var w=function(c,t,w2,h){
   var o=_ts.apply(this,arguments);
   if(c&&c.an&&L[c.an]){
    var r=null;
    try{r=L[c.an].f(t-c.start,c.dur||1,w2,h)}catch(e){r=null}
    if(r){
     if(r.a!==undefined)o.a*=r.a;
     if(r.tx)o.tx+=r.tx;
     if(r.ty)o.ty+=r.ty;
     if(r.s)o.s*=r.s;
     if(r.sx)o.sx*=r.sx;
     if(r.sy)o.sy*=r.sy;
     if(r.rot)o.rot+=r.rot;
     if(r.blur)o.blur+=r.blur;
     if(r.clip)o.clip=r.clip;
     if(r.circ!==undefined&&r.circ!==null)o.circ=r.circ;
    }
   }
   return o;
  };
  w.__a7=1;
  trState=w;
  return true;
 }
 if(!wire()){var n=0,iv=setInterval(function(){n++;if(wire()||n>200)clearInterval(iv)},40)}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wire);else setTimeout(wire,0);
})();
