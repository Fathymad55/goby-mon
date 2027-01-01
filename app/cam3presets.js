/* ==========================================================
   cam3presets.js — مكتبة حركات كاميرا 3D (٥٦ بريسيت) + اقتراحات من المشهد نفسه
   كل بريسيت = كي فريمات حقيقية على كاميرا CAM3 (az/el/d/roll/fov/tx/ty/tz)
   بإعدادات قابلة للتعديل: المدة، المسافة، الزاوية، التخفيف، نقطة التركيز.
   مفيش أنيميشن ثابت: الحركة بتتحسب من المشهد (عدد الطبقات، أعماقها، العنصر المركّز عليه).
   + إصلاح تلقائي (قلب جيمبال، قفزة، سرعة مستحيلة، كاميرا جوّه عنصر)
   + خانة اقتراح جمب كل إعداد: القيمة الغلط/الأوفر بيظهر جنبها الاقتراح وضغطة تطبقه.
   ========================================================== */
(function(){
 if(window.CAM3P||!window.CAM3)return;
 const P={dur:0,dist:1,angle:45,ease:"ease",focus:-1};
 const DEFP={dur:0,dist:1,angle:45,ease:"ease",focus:-1};

 function st(){try{return (typeof S!=="undefined")?S:((window.S)||{})}catch(e){return (window.S)||{}}}
 function layers(){const s=st();return (s.clips||[]).filter(c=>c.p&&c.p.d3&&c.type!=="audio"&&c.type!=="fx")}
 function focusClip(){
  const L=layers();if(!L.length)return null;const s=st();
  if(P.focus>=0&&L[P.focus])return L[P.focus];
  if(s.sel!=null){const c=L.find(x=>x.id===s.sel);if(c)return c}
  return L.slice().sort((a,b)=>(+b.p.z3||0)-(+a.p.z3||0))[0];
 }
 function world(c){const s=st(),w=s.w||1080,h=s.h||1920,p=c.p||{};
  return {x:((p.x!=null?p.x:.5)-.5)*w,y:-((p.y!=null?p.y:.5)-.5)*h,z:(+p.z3||0)}}
 function scene(){const L=layers(),zs=L.map(c=>+c.p.z3||0);
  return {n:L.length,spread:zs.length?Math.max(...zs)-Math.min(...zs):0,
   minZ:zs.length?Math.min(...zs):0,maxZ:zs.length?Math.max(...zs):0,
   near:zs.length?Math.max(...zs):0,far:zs.length?Math.min(...zs):0,layers:L}}
 function D(){const s=st();return P.dur>0?P.dur:Math.max(.8,+s.dur||6)}
 function base(){const b=(CAM3.state&&CAM3.state())||{};
  return Object.assign({on:true,az:0,el:5,d:1,roll:0,fov:50,tx:0,ty:0,tz:0},b||{},{on:true})}
 function V(o){return Object.assign(base(),o)}
 function K(t,o,e){return {t:+t.toFixed(3),v:V(o),e:e||P.ease}}
 const A=()=>P.angle*P.dist;          /* مدى الزاوية */
 const W=()=>{const c=focusClip();return c?world(c):{x:0,y:0,z:0}};

 /* ====== العائلات ====== */
 const FAM=[
  {id:"fly",n:"طيران بين الطبقات"},
  {id:"orbit",n:"مدار حوالين عنصر"},
  {id:"dolly",n:"دولي (قرب/بعد)"},
  {id:"crane",n:"كرين (طلوع/نزول)"},
  {id:"parallax",n:"بارالاكس أفقي"},
  {id:"push",n:"تعدية عناصر"},
  {id:"reveal",n:"كشف"},
  {id:"arc",n:"أقواس"},
  {id:"hand",n:"إحساس كاميرا يد"},
  {id:"follow",n:"متابعة عنصر"},
  {id:"depth",n:"رحلة عمق"},
  {id:"roll",n:"ميل ورول"},
  {id:"zoom",n:"زوم ناعم"},
  {id:"end",n:"ختام وكارت نهائي"},
  {id:"dof",n:"عمق الميدان (فوكس)"}
 ];

 /* ====== المكتبة ====== */
 const LIST=[
  /* --- طيران --- */
  {id:"flyL2R",fam:"fly",n:"طيران يسار ← يمين",hint:"بتعدّي بين الطبقات من الشمال لليمين",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — الطيران بينهم بيكشف البارالاكس",
   make:()=>{const a=A();return [K(0,{az:-a/2,el:4,d:1.38,tx:-W().x*.5,tz:-200}),K(D(),{az:a/2,el:7,d:1.08,tx:W().x*.5,tz:200})]}},
  {id:"flyR2L",fam:"fly",n:"طيران يمين ← يسار",hint:"نفس الطيران بالعكس",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — اتجاه معاكس لنفس الإحساس",
   make:()=>{const a=A();return [K(0,{az:a/2,el:4,d:1.38,tx:W().x*.5,tz:200}),K(D(),{az:-a/2,el:7,d:1.08,tx:-W().x*.5,tz:-200})]}},
  {id:"flyIn",fam:"fly",n:"طيران للداخل",hint:"من بعيد لجوّه المشهد",
   need:s=>s.n>=2,why:s=>"فروق العمق "+Math.round(s.spread)+" — الدخول بيبان فيه العمق",
   make:()=>[K(0,{az:-8,el:6,d:1.7,tx:0,tz:0}),K(D(),{az:8,el:6,d:.78,tx:W().x*.4,tz:W().z})]},
  {id:"flyOut",fam:"fly",n:"طيران للخارج",hint:"بيطلع بره المشهد ويكشفه كله",
   need:s=>s.n>=2,why:s=>"مناسب لختام مشهد فيه "+s.n+" طبقات",
   make:()=>[K(0,{az:6,el:6,d:.8,tx:W().x*.4,tz:W().z}),K(D(),{az:-6,el:8,d:1.72,tx:0,tz:0})]},
  {id:"flyDiag",fam:"fly",n:"طيران قطري",hint:"قطري مع طلوع خفيف",
   need:s=>s.n>=2,why:s=>"قطري بيمشي على قطر الكادر — حيوي لأي عدد عناصر",
   make:()=>{const a=A();return [K(0,{az:-a/2,el:0,d:1.4}),K(D()*.5,{az:0,el:10,d:1.05}),K(D(),{az:a/2,el:18,d:.92})]}},
  {id:"flyZigzag",fam:"fly",n:"طيران متعرّج",hint:"يمين/شمال/يمين — حركة غنية",
   need:s=>s.n>=3,why:s=>s.n+" عناصر — التعرّج بيمر على أكتر من عنصر",
   make:()=>{const a=A()/2;return [K(0,{az:-a,el:4,d:1.3}),K(D()/2,{az:a,el:12,d:1.0}),K(D(),{az:-a/2,el:6,d:1.15})]}},
  /* --- مدار --- */
  {id:"orbitR",fam:"orbit",n:"مدار يمين",hint:"لفة حوالين العنصر المركّز",
   need:s=>s.n>=1,why:()=>"العنصر المركّز عليه بيلف حواليه — بيدي إحساس مجسّم",
   make:()=>{const w=W(),a=Math.max(60,A());return [K(0,{az:0,el:4,d:P.dist*.95,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:a,el:6,d:P.dist*.88,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"orbitL",fam:"orbit",n:"مدار شمال",hint:"نفس المدار بالعكس",
   need:s=>s.n>=1,why:()=>"اتجاه معاكس — مناسب لو العنصر على يمين الكادر",
   make:()=>{const w=W(),a=Math.max(60,A());return [K(0,{az:0,el:4,d:P.dist*.95,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:-a,el:6,d:P.dist*.88,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"orbitFull",fam:"orbit",n:"مدار ٣٦٠° كامل",hint:"لفة كاملة بترجع لنفس الزاوية",
   need:s=>s.n>=1,why:()=>"لفة كاملة — الأنسب لعنصر لوحده في الكادر",
   make:()=>{const w=W();return [K(0,{az:0,el:6,d:P.dist,tx:w.x,ty:w.y,tz:w.z},"lin"),K(D(),{az:360,el:6,d:P.dist,tx:w.x,ty:w.y,tz:w.z},"lin")]}},
  {id:"orbitQuarter",fam:"orbit",n:"مدار ربع لفة",hint:"٩٠° بس — هادي",
   need:s=>s.n>=1,why:()=>"ربع لفة هادي مش بيشوّش القراية",
   make:()=>{const w=W();return [K(0,{az:0,el:4,d:P.dist,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:90,el:8,d:P.dist*.92,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"orbitTilt",fam:"orbit",n:"مدار بميل",hint:"مدار مع طلوع",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — الميل بيكشف فرق العمق",
   make:()=>{const w=W(),a=Math.max(50,A());return [K(0,{az:-a/2,el:2,d:P.dist,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:a/2,el:24,d:P.dist*.9,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"orbitClose",fam:"orbit",n:"مدار قريب",hint:"مدار وإنت قريب من العنصر",
   need:s=>s.n>=1,why:()=>"قرب + مدار = إحساس مجسّم قوي",
   make:()=>{const w=W();return [K(0,{az:0,el:3,d:.78,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:Math.max(45,A()*.7),el:9,d:.66,tx:w.x,ty:w.y,tz:w.z})]}},
  /* --- دولي --- */
  {id:"dollyIn",fam:"dolly",n:"دولي للداخل",hint:"قرب ناعم على العنصر",
   need:s=>s.n>=1,why:()=>"قرب ناعم على العنصر المركّز عليه",
   make:()=>{const w=W();return [K(0,{az:0,el:5,d:1.6*P.dist,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:0,el:5,d:.62*P.dist,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"dollyOut",fam:"dolly",n:"دولي للخارج",hint:"يبعد ويكشف المشهد",
   need:s=>s.n>=2,why:s=>"الكشف للخارج بيبيّن "+s.n+" عناصر مرة واحدة",
   make:()=>{const w=W();return [K(0,{az:0,el:5,d:.7*P.dist,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:0,el:7,d:1.55*P.dist,tx:0,ty:0,tz:0})]}},
  {id:"dollyInSlow",fam:"dolly",n:"دولي بطيء",hint:"قرب طويل هادي",
   need:s=>s.n>=1,why:()=>"حركة بطيئة للفيديو الطويل — مش بتتعب العين",
   make:()=>{const w=W();return [K(0,{az:0,el:4,d:1.45,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:0,el:4,d:.85,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"dollyPunch",fam:"dolly",n:"دولي سريع (بانش)",hint:"قرب سريع في نص المدة",
   need:s=>s.n>=1,why:()=>"بانش سريع مناسب لبداية قوية",
   make:()=>{const w=W();return [K(0,{az:0,el:5,d:1.5,tx:w.x,ty:w.y,tz:w.z}),K(D()*.45,{az:0,el:5,d:.6,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"dollyReveal",fam:"dolly",n:"دولي كاشف",hint:"يبعد مع طلوع خفيف",
   need:s=>s.n>=2,why:s=>"بيكشف "+s.n+" طبقات بإحساس عمق",
   make:()=>[K(0,{az:0,el:2,d:.8}),K(D(),{az:0,el:14,d:1.6})]},
  /* --- كرين --- */
  {id:"craneUp",fam:"crane",n:"كرين لفوق",hint:"طلوع بالكاميرا مع ثبات الهدف",
   need:()=>1,why:()=>"حركة رأسية ناعمة مناسبة لأي مشهد",
   make:()=>[K(0,{el:-4,d:1.1}),K(D(),{el:26,d:1.05})]},
  {id:"craneDown",fam:"crane",n:"كرين لتحت",hint:"نزول بالكاميرا",
   need:()=>1,why:()=>"نزول بيدي إحساس ثقل ورزانة",
   make:()=>[K(0,{el:24,d:1.1}),K(D(),{el:-6,d:1.05})]},
  {id:"craneUpSlow",fam:"crane",n:"كرين لفوق بطيء",hint:"طلوع طويل",
   need:()=>1,why:()=>"مناسب للمشاهد الطويلة والهدوء",
   make:()=>[K(0,{el:0,d:1.2}),K(D(),{el:18,d:1.15})]},
  {id:"craneDropIn",fam:"crane",n:"نزول ودخول",hint:"من فوق لجوّه المشهد",
   need:s=>s.n>=2,why:s=>"نزول + قرب — بيدخل على "+s.n+" عناصر",
   make:()=>[K(0,{el:32,d:1.5,tz:0}),K(D(),{el:4,d:.9,tz:W().z})]},
  /* --- بارالاكس --- */
  {id:"parallaxL",fam:"parallax",n:"مسح بارالاكس شمال",hint:"مسح أفقي بيكشف فروق العمق",
   need:s=>s.n>=2&&s.spread>=150,why:s=>"فروق عمق "+Math.round(s.spread)+" وحدة — المسح بيبان فيه",
   make:()=>[K(0,{az:Math.min(30,A()/2),el:2,d:1}),K(D(),{az:-Math.min(30,A()/2),el:2,d:1})]},
  {id:"parallaxR",fam:"parallax",n:"مسح بارالاكس يمين",hint:"نفس المسح بالعكس",
   need:s=>s.n>=2&&s.spread>=150,why:s=>"نفس البارالاكس في الاتجاه التاني",
   make:()=>[K(0,{az:-Math.min(30,A()/2),el:2,d:1}),K(D(),{az:Math.min(30,A()/2),el:2,d:1})]},
  {id:"parallaxDeep",fam:"parallax",n:"بارالاكس عميق",hint:"مسح واسع مع تحريك الهدف",
   need:s=>s.spread>=350,why:s=>"عمق كبير ("+Math.round(s.spread)+") — يستاهل مسح واسع",
   make:()=>[K(0,{az:-A()/2,el:3,d:1.15,tx:-W().x*.6,tz:-150}),K(D(),{az:A()/2,el:3,d:1.15,tx:W().x*.6,tz:150})]},
  {id:"parallaxShallow",fam:"parallax",n:"بارالاكس هادي",hint:"مسح ضيق جدًا",
   need:s=>s.n>=2,why:s=>"عمق متوسط — مسح ضيق أنضف",
   make:()=>[K(0,{az:-12,el:2,d:1}),K(D(),{az:12,el:2,d:1})]},
  {id:"parallaxDiag",fam:"parallax",n:"بارالاكس قطري",hint:"مسح مع طلوع",
   need:s=>s.n>=2,why:()=>"مسح + طلوع = إحساس عمق أكتر",
   make:()=>[K(0,{az:-A()/2,el:-2,d:1.05}),K(D(),{az:A()/2,el:14,d:1.05})]},
  /* --- تعدية --- */
  {id:"pushPastL",fam:"push",n:"تعدية عنصر قدام (شمال)",hint:"بتعدّي طبقة قريبة على الشمال",
   need:s=>s.spread>=300,why:s=>"فيه طبقة قريبة (عمق "+Math.round(s.near)+") — التعدية بيدي عمق قوي",
   make:()=>[K(0,{az:18,el:4,d:1.5,tx:-140,tz:0}),K(D(),{az:-8,el:6,d:.9,tx:120,tz:-120})]},
  {id:"pushPastR",fam:"push",n:"تعدية عنصر قدام (يمين)",hint:"نفس التعدية بالعكس",
   need:s=>s.spread>=300,why:()=>"نفس الفكرة في الاتجاه التاني",
   make:()=>[K(0,{az:-18,el:4,d:1.5,tx:140,tz:0}),K(D(),{az:8,el:6,d:.9,tx:-120,tz:-120})]},
  {id:"pushPastCenter",fam:"push",n:"تعدية من النص",hint:"دخول مباشر بين الطبقات",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — الدخول من النص أوضح",
   make:()=>[K(0,{az:0,el:3,d:1.65,tz:0}),K(D(),{az:0,el:6,d:.72,tz:W().z})]},
  {id:"pushPastFast",fam:"push",n:"تعدية سريعة",hint:"نفس التعدية في نص الوقت",
   need:s=>s.spread>=300,why:()=>"سريعة — مناسبة للانتقالات",
   make:()=>[K(0,{az:14,el:4,d:1.45,tx:-100}),K(D()*.5,{az:-6,el:6,d:.85,tx:100,tz:-100})]},
  /* --- كشف --- */
  {id:"revealTilt",fam:"reveal",n:"كشف بميل",hint:"ميل بيكشف الطبقات",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — الميل بيكشف اللي ورا",
   make:()=>[K(0,{az:0,el:2,d:1.05,roll:0}),K(D(),{az:6,el:16,d:1.05,roll:-4})]},
  {id:"revealTurn",fam:"reveal",n:"كشف بالدوران",hint:"لفة بتكشف العناصر",
   need:s=>s.n>=2,why:()=>"لفة أفقية بتكشف العناصر المخفية",
   make:()=>[K(0,{az:-40,el:4,d:1.1}),K(D(),{az:10,el:6,d:1})]},
  {id:"revealRise",fam:"reveal",n:"كشف بطلوع",hint:"طلوع من تحت",
   need:()=>1,why:()=>"طلوع بيكشف من تحت لفوق",
   make:()=>[K(0,{el:-14,d:1.1}),K(D(),{el:10,d:1})]},
  {id:"revealSettle",fam:"reveal",n:"كشف واستقرار",hint:"دخول سريع ثم ثبات",
   need:()=>1,why:()=>"دخول ثم ثبات — بيخلّي العين ترتاح",
   make:()=>[K(0,{az:-24,el:8,d:1.35}),K(D()*.5,{az:0,el:5,d:1}),K(D(),{az:0,el:5,d:1})]},
  /* --- أقواس --- */
  {id:"arcRise",fam:"arc",n:"قوس وطلوع",hint:"قوس أفقي مع طلوع واقتراب",
   need:s=>s.n>=3,why:s=>s.n+" عناصر — قوس واسع بيلمّ المشهد كله",
   make:()=>{const a=A()/2;return [K(0,{az:-a,el:0,d:1.3}),K(D(),{az:a,el:22,d:.95})]}},
  {id:"arcFall",fam:"arc",n:"قوس ونزول",hint:"قوس مع نزول",
   need:s=>s.n>=2,why:()=>"قوس بنزول — إحساس انسيابي",
   make:()=>{const a=A()/2;return [K(0,{az:-a,el:20,d:1.25}),K(D(),{az:a,el:-2,d:1})]}},
  {id:"arcWide",fam:"arc",n:"قوس واسع",hint:"قوس على كامل الزاوية",
   need:s=>s.n>=2,why:s=>"زاوية "+Math.round(A())+"° — قوس بيغطي الكادر",
   make:()=>[K(0,{az:-A(),el:4,d:1.35}),K(D(),{az:A(),el:10,d:1.05})]},
  {id:"arcTight",fam:"arc",n:"قوس ضيق",hint:"قوس صغير هادي",
   need:()=>1,why:()=>"قوس صغير — مش بيشتت",
   make:()=>[K(0,{az:-A()/4,el:4,d:1.1}),K(D(),{az:A()/4,el:9,d:1})]},
  /* --- كاميرا يد --- */
  {id:"handSoft",fam:"hand",n:"هزة ناعمة",hint:"هزة يد بسيطة (٤ كي فريم)",
   need:()=>1,why:()=>"هزة خفيفة بتدي إحساس كاميرا حقيقية مش جرافيك",
   make:()=>[K(0,{az:0,el:5}),K(D()/3,{az:1.2,el:5.8}),K(D()*2/3,{az:-1,el:5.2}),K(D(),{az:.6,el:5.6})]},
  {id:"handWalk",fam:"hand",n:"هزة مشي",hint:"بوب رأسية زي المشي",
   need:()=>1,why:()=>"بوب رأسية بسيطة — إحساس كاميرا محمولة",
   make:()=>[K(0,{el:5}),K(D()/2,{el:7.4}),K(D(),{el:5.2})]},
  {id:"handDrift",fam:"hand",n:"انجراف يد",hint:"انجراف بطيء + قرب خفيف",
   need:()=>1,why:()=>"انجراف هادي مناسب للمشاهد اللي فيها كلام",
   make:()=>[K(0,{az:-3,el:4,d:1.05}),K(D(),{az:4,el:5.5,d:.95})]},
  /* --- متابعة --- */
  {id:"followL",fam:"follow",n:"متابعة عنصر (شمال)",hint:"الهدف يتحرك مع العنصر",
   need:s=>s.n>=2,why:()=>"العنصر المركّز عليه بيتابع في الكادر",
   make:()=>{const w=W();return [K(0,{az:10,el:4,d:1.15,tx:-w.x*.5,ty:w.y,tz:w.z}),K(D(),{az:-6,el:6,d:.98,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"followR",fam:"follow",n:"متابعة عنصر (يمين)",hint:"متابعة بالعكس",
   need:s=>s.n>=2,why:()=>"نفس المتابعة في الاتجاه التاني",
   make:()=>{const w=W();return [K(0,{az:-10,el:4,d:1.15,tx:w.x*.5,ty:w.y,tz:w.z}),K(D(),{az:6,el:6,d:.98,tx:w.x,ty:w.y,tz:w.z})]}},
  /* --- رحلة عمق --- */
  {id:"depthJourney",fam:"depth",n:"رحلة عمق للداخل",hint:"من الأبعد للأقرب",
   need:s=>s.n>=2&&s.spread>=250,why:s=>"عمق "+Math.round(s.spread)+" — رحلة من الأبعد للأقرب",
   make:()=>[K(0,{d:1.7,tz:s0().far}),K(D(),{d:.8,tz:s0().near})]},
  {id:"depthReturn",fam:"depth",n:"رجوع من العمق",hint:"من الأقرب للأبعد",
   need:s=>s.n>=2&&s.spread>=250,why:()=>"بيكشف المشهد كله بالرجوع",
   make:()=>[K(0,{d:.82,tz:s0().near}),K(D(),{d:1.7,tz:s0().far})]},
  {id:"depthBounce",fam:"depth",n:"غوص ورجوع",hint:"قرب ثم بعد",
   need:s=>s.n>=2,why:()=>"حركة تنفّس بين القريب والبعيد",
   make:()=>[K(0,{d:1.3}),K(D()*.5,{d:.78}),K(D(),{d:1.25})]},
  /* --- رول --- */
  {id:"rollCw",fam:"roll",n:"ميل مع عقارب الساعة",hint:"رول بسيط",
   need:()=>1,why:()=>"ميل خفيف بيدي حيوية",
   make:()=>[K(0,{roll:0}),K(D(),{roll:8})]},
  {id:"rollCcw",fam:"roll",n:"ميل عكس عقارب الساعة",hint:"رول بالعكس",
   need:()=>1,why:()=>"نفس الميل في الاتجاه التاني",
   make:()=>[K(0,{roll:0}),K(D(),{roll:-8})]},
  {id:"rollLevel",fam:"roll",n:"تعديل الميل",hint:"بيرجّع الكادر مستوي",
   need:()=>1,why:()=>"بيصحّح ميل الكادر — مناسب لو الكاميرا مايلة",
   make:()=>[K(0,{roll:10}),K(D(),{roll:0})]},
  /* --- زوم --- */
  {id:"zoomInSoft",fam:"zoom",n:"زوم للداخل",hint:"تضييق مجال الرؤية",
   need:()=>1,why:()=>"زوم بصري من غير حركة مكان — هادي",
   make:()=>Z(56,38)},
  {id:"zoomOutSoft",fam:"zoom",n:"زوم للخارج",hint:"توسيع مجال الرؤية",
   need:()=>1,why:()=>"توسيع بيكشف حوالين العنصر",
   make:()=>Z(38,60)},
  /* --- ختام --- */
  {id:"endCardIn",fam:"end",n:"ختام على الكارت",hint:"يستقر على العنصر",
   need:s=>s.n>=1,why:()=>"استقرار على العنصر — نهاية نضيفة",
   make:()=>{const w=W();return [K(0,{az:12,el:7,d:1.2,tx:w.x*.6,ty:w.y,tz:w.z}),K(D(),{az:0,el:5,d:.95,tx:w.x,ty:w.y,tz:w.z})]}},
  {id:"endCardOut",fam:"end",n:"ختام واسع",hint:"يبعد عن الكارت",
   need:s=>s.n>=1,why:()=>"بعد هادي عن الكارت في الآخر",
   make:()=>{const w=W();return [K(0,{az:0,el:5,d:.95,tx:w.x,ty:w.y,tz:w.z}),K(D(),{az:-12,el:8,d:1.35,tx:0,tz:0})]}},
  /* --- عمق الميدان --- */
  {id:"dofPull",fam:"dof",n:"سحب فوكس (قريب ← بعيد)",hint:"التركيز بينتقل من طبقة قريبة لطبقة بعيدة",
   need:s=>s.n>=2&&s.spread>=250,why:s=>"عمق "+Math.round(s.spread)+" وحدة — سحب الفوكس بيبان لما الطبقات متباعدة",
   make:()=>{const sc=s0();return [K(0,{dof:.75,dofF:sc.near}),K(D(),{dof:.75,dofF:sc.far})]}},
  {id:"dofPullBack",fam:"dof",n:"سحب فوكس (بعيد ← قريب)",hint:"نفس السحب بالعكس",
   need:s=>s.n>=2&&s.spread>=250,why:()=>"اتجاه معاكس لسحب الفوكس",
   make:()=>{const sc=s0();return [K(0,{dof:.75,dofF:sc.far}),K(D(),{dof:.75,dofF:sc.near})]}},
  {id:"dofSoft",fam:"dof",n:"عمق ميدان ناعم",hint:"بلور خفيف يفصل العنصر عن الخلفية",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — البلور بيفصل العنصر المركّز عن اللي وراه",
   make:()=>{const w=W();return [K(0,{dof:.45,dofF:w.z}),K(D(),{dof:.45,dofF:w.z})]}},
  {id:"whipPan",fam:"fly",n:"بان سريع (موشن بلور)",hint:"لفة سريعة — الحواف بتسيح مع اتجاه الحركة",
   need:s=>s.n>=1,why:s=>"بيشتغل مع "+s.n+" طبقة — البلور بيطلع من سرعة الكاميرا نفسها",
   make:()=>[K(0,{az:-70,mblur:.75}),K(D(),{az:70,mblur:.75})]},
  {id:"depthPush",fam:"dolly",n:"دخول في العمق (يعدّي القريبة)",hint:"الكاميرا تدخل وتعدّي الطبقة القريبة وترجع — أقوى إحساس بالدخول",
   need:s=>s.n>=2&&s.spread>=250,why:s=>"عمق "+Math.round(s.spread)+" وحدة بين "+s.n+" طبقات — الدخول بيبان لما الطبقات متباعدة",
   make:()=>[K(0,{d:1.7,proj:1}),K(D()*.45,{d:.55,proj:1}),K(D(),{d:1.7,proj:1})]},
  {id:"depthPushSoft",fam:"dolly",n:"دخول في العمق (يقف قبل القريبة)",hint:"دخول أهدى: يقف قبل ما يعدّي الطبقة القريبة ويرجع",
   need:s=>s.n>=2&&s.spread>=250,why:s=>"عمق "+Math.round(s.spread)+" وحدة — الدخول الهادي محتاج مسافة بين الطبقات",
   make:()=>[K(0,{d:1.6,proj:1}),K(D()*.45,{d:.95,proj:1}),K(D(),{d:1.6,proj:1})]},
  {id:"dollyZoom",fam:"dolly",n:"دولي زوم (فيرتيجو)",hint:"يقرب ويفتح مجال الرؤية في نفس الوقت — الخلفية بتتمد",
   need:s=>s.n>=2,why:s=>s.n+" طبقات — دولي زوم بيبان لما فيه خلفية بعمق",
   make:()=>[K(0,{d:1.9,fov:32}),K(D(),{d:.75,fov:76})]},
  /* --- مركّبات --- */
  {id:"craneOrbitUp",fam:"crane",n:"كرين + مدار",hint:"طلوع مع لف",
   need:s=>s.n>=2,why:()=>"مركّب: طلوع ولفة مع بعض",
   make:()=>[K(0,{az:-A()/2,el:0,d:1.2}),K(D(),{az:A()/2,el:24,d:1})]},
  {id:"parallaxZoom",fam:"parallax",n:"بارالاكس + زوم",hint:"مسح مع تضييق",
   need:s=>s.n>=2,why:()=>"مسح مع زوم — عمق مضاعف",
   make:()=>[K(0,{az:-A()/2,el:3,d:1.1,fov:58}),K(D(),{az:A()/2,el:3,d:1.1,fov:42})]},
  {id:"pushOrbit",fam:"push",n:"تعدية ثم مدار",hint:"تعدية وبعدها لفة",
   need:s=>s.n>=2&&s.spread>=250,why:()=>"تعدية ثم مدار — حركة غنية",
   make:()=>[K(0,{az:16,el:4,d:1.45}),K(D()*.55,{az:-4,el:6,d:.85}),K(D(),{az:34,el:8,d:.85})]}
 ];
 /* زوم عدسة حقيقي: تغيير fov لوحده مش بيكبّر حاجة، لأن مسافة الكاميرا d0 بتتحسب من
    نفس fov (d0=(h/2)/tan(fov/2)) فالاتنين بيعوّضو بعض والصورة تفضل بنفس المقاس
    بالظبط — اتقاس على فيديو 1080×1920 وفرق الفريم كان 0.01. فبنربط fov بمسافة d
    اللي بتعوّضه (الكاميرا بتفضل في مكانها والكادر بيكبر) = زوم عدسة مش دولي. */
 function Z(f0,f1){
  let d0=1;try{d0=+(CAM3.state&&CAM3.state()||{}).d||1}catch(e){}
  const r=Math.tan(f1*Math.PI/360)/Math.tan(f0*Math.PI/360);
  return [K(0,{fov:f0,d:d0}),K(D(),{fov:f1,d:+(d0*r).toFixed(3)})];
 }
 function s0(){return scene()}
 function pr(id){return LIST.find(x=>x.id===id)}

 /* ====== إصلاح تلقائي ====== */
 function fix(keys){
  const notes=[];if(!keys||!keys.length)return {keys:[],notes};
  const out=keys.map(k=>({t:+k.t,v:Object.assign({},k.v),e:k.e||P.ease}));
  out.forEach(k=>{const v=k.v;
   if(v.el>85){notes.push("ارتفاع "+Math.round(v.el)+"° بيتحول 85° (كان هيقلب الكادر)");v.el=85}
   if(v.el<-85){notes.push("ارتفاع "+Math.round(v.el)+"° بيتحول -85°");v.el=-85}
   if(v.d>5){notes.push("مسافة "+v.d.toFixed(2)+" بعيدة جدًا → 5");v.d=5}
   if(v.d<.2){notes.push("مسافة "+v.d.toFixed(2)+" جوّه العنصر → 0.2");v.d=.2}
  });
  for(let i=1;i<out.length;i++){
   let d=out[i].v.az-out[i-1].v.az;
   if(Math.abs(d)>170){const sh=d-Math.sign(d)*(Math.abs(d)-Math.abs(((d+540)%360)-180));notes.push("قفزة زاوية "+Math.round(d)+"° بين كي فريمين → أقصر مسار");out[i].v.az=out[i-1].v.az+(((d+540)%360)-180)}
   if(out[i].t-out[i-1].t<.35){out[i].t=+(out[i-1].t+.35).toFixed(3);notes.push("المدة بين كي فريمين أقل من 0.35 ث → سرعة مستحيلة، اتظبطت")}
  }
  return {keys:out,notes};
 }
 /* ====== تطبيق ====== */
 /* هدف البريسيت: الكليب المحدد (مقاس المدة/التوقيت منه) + كاميرا المشروع.
    ليه مش كاميرا الكليب؟ لأن draw بيرسم كل كليب عنده كاميرا خاصة في مسار لوحده
    **بعد** باقي الطبقات، فالفيديو كان بيغطّي النص والعناصر اللي فوقه في التايم لاين
    (اتأكد بالقياس: الفريم بعد البريسيت فقد كل الطبقات التانية). كاميرا المشروع +
    تعليم الطبقات 3D بتخلي كل حاجة تترسم في مسار واحد بترتيب العمق زي الأصل. */
 function tgt(){
  try{const c=(typeof sel==="function")?sel():null;if(!c||c.type==="audio"||c.type==="fx")return null;return c}catch(e){return null}
 }
 function apply(id){
  const p=pr(id);if(!p)return;
  const c=tgt();
  /* الكاميرا 3D مش بتأثر غير على الطبقات اللي عليها p.d3 (الفلتر في draw بيرمي
     الباقي)، فبريسيت على كليب فيديو عادي كان بيتطبق على الفاضي. */
  if(c){c.p=c.p||{};if(!c.p.d3)c.p.d3=true;if(c.p.z3===undefined)c.p.z3=0}
  /* مدة الحركة: لو سايبة 0 بناخد طول الكليب مش طول المشروع — فيديو ٣ ث في مشروع
     طويل كانت الحركة بتخلص في أول ١٥٪ منه فتبان ثابتة. */
  const durSave=P.dur;
  if(c&&!(P.dur>0))P.dur=Math.max(.4,+c.dur||0);
  let f;try{f={keys:p.make()}}catch(e){P.dur=durSave;toast("البريسيت محتاج طبقة 3D الأول");return}
  P.dur=durSave;
  const fx=fix(f.keys);
  /* الكيفريمات بتوقيت التايم لاين: at(t) بتتنادى بالتوقيت العام، فكليب بيبدأ عند ٥ ث
     كان بيوصل لآخر قيمة قبل ما يظهر أصلًا. */
  if(c&&+c.start)for(const k of fx.keys)k.t=+(k.t+ +c.start).toFixed(3);
  /* كاميرا خاصة على الكليب كانت بتخفيه ورا مسار الرسم بتاعه، فبنشيلها — الكاميرا
     بقت على المشروع، وكل الطبقات المرئية بتتعلم 3D عشان تتحرك مع بعض.
     مهم: base() بتقرأ كاميرا الكليب وبتعمل واحدة فاضية لو مش موجودة، فلازم تتحسب
     قبل الحذف — من غير كده الكاميرا الفاضية بترجع وتغطّي كاميرا المشروع. */
  const bs=base();
  if(c){try{delete c.cam3}catch(e){c.cam3=undefined}try{delete c.cam3Own}catch(e){}c.camK3=[]}
  try{if(window.CAM3&&CAM3.ensure3D)CAM3.ensure3D(true)}catch(e){}
  /* كتابة مباشرة على S: st() بترجّع كاميرا الـOVR وقت الرسم لو موجودة، فالكتابة
     عليها كانت بتضيع الحركة تمامًا. */
  /* بريسيتات عائلة «عمق الميدان» بتسحب مسافة التركيز بنفسها (dofF في الكيفريمات)،
     فبنطفي التتبع التلقائي وإلا الفوكس يفضل على الكليب والسحب ما يبانش. */
  S.cam3=Object.assign(bs,{on:true});if(p.fam==="dof")S.cam3.dofAF=0;S.camK3=fx.keys;
  try{buildTL()}catch(e){}try{req()}catch(e){}
  toast("بريسيت «"+p.n+"» اتطبق"+(fx.notes.length?" — "+fx.notes.length+" إصلاح تلقائي":""));
  paint();
 }
 function clearAll(){try{snap&&snap()}catch(e){}st().camK3=[];try{req()}catch(e){}paint();toast("اتمسحت حركة الكاميرا")}

 /* ====== اقتراحات حسب المشهد ====== */
 function suggest(){
  const sc=scene();
  if(!sc.n)return [{id:null,n:"مفيش طبقات 3D",why:"فعّل «طبقة 3D» على عنصرين على الأقل وحدّد عمق كل واحد (عمق Z) — بعدها الاقتراحات هتظهر."}];
  const out=[];
  LIST.forEach(p=>{let ok=false;try{ok=!!p.need(sc)}catch(e){ok=false}
   if(!ok)return;let why="";try{why=p.why(sc)}catch(e){why=p.hint}
   let score=1;
   if(sc.n>=3)score+=1; if(sc.n>=6)score+=1;
   if(sc.spread>=400)score+=1.5; if(sc.spread>=800)score+=1;
   if(p.fam==="fly"||p.fam==="depth")score+=sc.n>=2?1:0;
   if(p.fam==="push"||p.fam==="parallax")score+=sc.spread>=300?1:0;
   if(p.fam==="hand"||p.fam==="end")score+=.4;
   out.push({id:p.id,n:p.n,fam:p.fam,why,score:+score.toFixed(2)});
  });
  out.sort((a,b)=>b.score-a.score);
  /* تنويع: مفيش أكتر من اتنين من نفس العائلة في أول الاقتراحات */
  const cnt={},pick=[];
  for(const x of out){cnt[x.fam]=(cnt[x.fam]||0);if(cnt[x.fam]>=2)continue;cnt[x.fam]++;pick.push(x);if(pick.length>=8)break}
  return pick;
 }
 function groups(){return FAM.map(f=>({id:f.id,n:f.n,items:LIST.filter(p=>p.fam===f.id).map(p=>({id:p.id,n:p.n,hint:p.hint}))}))}

 /* ====== خانة الاقتراح (شيب) ====== */
 const RULES={
  el:v=>(v>60?45:v<-60?-45:null),
  d:v=>(v>2.2?1.4:v<0.35?0.5:null),
  fov:v=>(v>85?60:v<20?35:null),
  dur:v=>(v>8?5:null),
  dist:v=>(v>1.8?1.2:v<0.5?1:null),
  angle:v=>(v>120?60:null),
  focal:v=>(v>120?50:null),
  fnum:v=>(v<1.4?2.8:null),
  mblur:v=>(v>.9?.6:null)
 };
 const CHIPSTYLE="display:inline-block;margin-inline-start:6px;padding:1px 7px;border-radius:9px;border:1px solid #f0a33c;background:#3a2a12;color:#ffd08a;font-size:10px;font-weight:800;cursor:pointer;vertical-align:middle";
 function chip(label,onTap){
  const b=document.createElement("button");b.type="button";b.className="cpsug";b.textContent="اقتراح "+label;
  b.title="القيمة دي أوفر — اضغط لتطبيق "+label+" فورًا";b.style.cssText=CHIPSTYLE;
  b.onclick=e=>{e.stopPropagation();e.preventDefault();onTap()};return b;
 }
 const PRN={az:"مدار أفقي",el:"ارتفاع",d:"المسافة",roll:"ميل جانبي",fov:"مجال الرؤية",tx:"هدف X",ty:"هدف Y",tz:"هدف Z",mblur:"موشن بلور"};
 function wrapCam3(){
  if(!window.CAM3||CAM3.__cpWrap)return;const orig=CAM3.paint;if(typeof orig!=="function")return;
  CAM3.paint=function(){
   const r=orig.apply(this,arguments);
   try{
    const panel=document.getElementById("cam3P");if(!panel)return r;
    panel.querySelectorAll("[data-c3]").forEach(inp=>{
     const k=inp.dataset.c3,rule=RULES[k];if(!rule)return;
     const sug=rule(+inp.value);if(sug==null)return;
     const lab=panel.querySelector("#c3v_"+k);if(!lab||lab.parentNode.querySelector(".cpsug"))return;
     lab.appendChild(chip((k==="d"?sug.toFixed(2):Math.round(sug))+(k==="d"?"×":(k==="fov"||k==="el")?"°":""),()=>{
      try{CAM3.setVal(k,sug)}catch(e){}
      CAM3.paint();try{req()}catch(e){}try{toast("اتظبط: "+PRN[k]+" = "+sug)}catch(e){}
     }));
    });
   }catch(e){}
   return r;
  };CAM3.__cpWrap=1;
  /* الحقن المستمر: أي إعادة رسم للوحة أثناء التشغيل بتمسح الشيب، فبنرجعه كل ٣٠٠ مللي */
  setInterval(()=>{
   if(document.hidden)return;
   try{
    const panel=document.getElementById("cam3P");if(!panel||panel.style.display==="none")return;
    panel.querySelectorAll("[data-c3]").forEach(inp=>{
     const k=inp.dataset.c3,rule=RULES[k];if(!rule)return;
     const sug=rule(+inp.value);if(sug==null)return;
     const lab=panel.querySelector("#c3v_"+k);if(!lab||lab.parentNode.querySelector(".cpsug"))return;
     lab.appendChild(chip((k==="d"?sug.toFixed(2):Math.round(sug))+(k==="d"?"×":(k==="fov"||k==="el")?"°":""),()=>{
      try{CAM3.setVal(k,sug)}catch(e){}
      CAM3.paint();try{req()}catch(e){}try{toast("اتظبط: "+PRN[k]+" = "+sug)}catch(e){}
     }));
    });
   }catch(e){}
  },700);
 }

 /* ====== واجهة البريسيتس ====== */
 let Pn=null;
 function paint(){
  if(!Pn)return;try{if(window.DOCK)DOCK(Pn)}catch(e){}const sc=scene(),sg=suggest();
  const row=(k,lab,min,max,step,val,suf)=>'<label style="display:flex;justify-content:space-between;font-size:11px;color:#cbd6ea;margin-top:6px"><span>'+lab+'</span><b id="cp_'+k+'v" style="direction:ltr">'+val+suf+'</b></label><input type="range" data-cp="'+k+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'" style="width:100%">';
  let fams="";
  FAM.forEach(f=>{const items=LIST.filter(p=>p.fam===f.id);if(!items.length)return;
   fams+='<div style="font-size:10px;color:#8b9bb8;margin-top:7px;font-weight:700">'+f.n+' <span style="opacity:.6">('+items.length+')</span></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:3px">'+
    items.map(p=>'<button class="ds-btn" data-pr="'+p.id+'" title="'+p.hint+'" style="font-size:12px;padding:8px 4px;min-height:34px;line-height:1.2">'+p.n+'</button>').join("")+'</div>'});
  Pn.innerHTML='<div id="cpHdr" style="display:flex;align-items:center;gap:6px;position:sticky;top:-8px;background:#1a2035;padding:2px 0;z-index:2"><b style="font-size:13px;color:#fff">بريسيتس الكاميرا</b><span style="flex:1"></span><span style="font-size:10px;color:#8b9bb8">'+LIST.length+' بريسيت · '+sc.n+' طبقة</span><button class="ds-btn" id="cpX" style="min-width:32px;min-height:32px;padding:0 8px">×</button></div>'+
   '<div style="font-size:10px;color:#8b9bb8;margin-top:3px">عمق المشهد: '+Math.round(sc.minZ)+' → '+Math.round(sc.maxZ)+'</div>'+
   row("dur","المدة (ث، 0 = طول المشروع)",0,20,.5,P.dur,"")+
   row("dist","المسافة ×",.4,2.5,.05,P.dist,"×")+
   row("angle","الزاوية °",10,160,5,P.angle,"°")+
   '<label style="display:flex;justify-content:space-between;font-size:11px;color:#cbd6ea;margin-top:6px"><span>التخفيف</span></label><select id="cpEase" class="ds-in" style="width:100%">'+Object.keys(EASE).map(k=>'<option value="'+k+'" '+(k===P.ease?"selected":"")+'>'+EASE[k][0]+'</option>').join("")+'</select>'+
   '<div style="font-size:11px;color:#cbd6ea;margin-top:8px;border-top:1px solid #ffffff22;padding-top:6px">اقتراحات لمشهدك ده (مش قايمة ثابتة):</div>'+
   sg.map((x,i)=>'<div style="margin-top:5px"><button class="ds-btn" data-sg="'+i+'" style="width:100%;text-align:right;font-size:11px">'+(x.id?"◈ ":"")+x.n+'</button><div style="font-size:10px;color:#8b9bb8;margin-top:2px">'+x.why+'</div></div>').join("")+
   '<div style="font-size:11px;color:#cbd6ea;margin-top:8px;border-top:1px solid #ffffff22;padding-top:6px">المكتبة كاملة:</div>'+fams+
   '<div style="display:flex;gap:6px;margin-top:8px"><button class="ds-btn" id="cpClr" style="flex:1">مسح الحركة</button><button class="ds-btn" id="cpRst" style="flex:1">إعدادات البريسيت</button></div>';
  function paintChips(){
   Pn.querySelectorAll(".cpsug").forEach(x=>x.remove());
   Pn.querySelectorAll("[data-cp]").forEach(inp=>{
    const k=inp.dataset.cp,rule=RULES[k];if(!rule)return;
    const sug=rule(+inp.value);if(sug==null)return;
    const lab=Pn.querySelector("#cp_"+k+"v");if(!lab)return;
    lab.appendChild(chip((k==="dist"?sug.toFixed(2):sug)+(k==="dist"?"×":k==="angle"?"°":""),()=>{
     P[k]=sug;const sl=Pn.querySelector('[data-cp="'+k+'"]');if(sl)sl.value=sug;
     const v=Pn.querySelector("#cp_"+k+"v");if(v)v.textContent=sug+(k==="dist"?"×":k==="angle"?"°":"");
     paintChips();try{toast("اتظبط: "+k+" = "+sug)}catch(e){}
    }));
   });
  }
  Pn.querySelectorAll("[data-cp]").forEach(i=>{i.oninput=()=>{P[i.dataset.cp]=+i.value;const v=Pn.querySelector("#cp_"+i.dataset.cp+"v");if(v)v.textContent=(+i.value)+(i.dataset.cp==="dist"?"×":i.dataset.cp==="angle"?"°":"");paintChips()}});
  paintChips();
  const cpX=Pn.querySelector("#cpX");if(cpX)cpX.onclick=()=>{Pn.style.display="none"};
  const es=Pn.querySelector("#cpEase");if(es)es.onchange=e=>{P.ease=e.target.value};
  Pn.querySelectorAll("[data-pr]").forEach(b=>b.onclick=()=>apply(b.dataset.pr));
  Pn.querySelectorAll("[data-sg]").forEach(b=>b.onclick=()=>{const x=suggest()[+b.dataset.sg];if(x&&x.id)apply(x.id);else if(x)toast(x.why)});
  const c1=Pn.querySelector("#cpClr");if(c1)c1.onclick=clearAll;
  const c2=Pn.querySelector("#cpRst");if(c2)c2.onclick=()=>{Object.assign(P,DEFP);paint()};
 }
 function mount(){
  if(document.getElementById("cam3pP"))return;
  Pn=document.createElement("div");Pn.id="cam3pP";
  Pn.style.cssText="position:fixed;left:228px;bottom:56px;z-index:42;width:252px;max-height:76vh;overflow:auto;padding:8px;border-radius:14px;background:linear-gradient(160deg,#20263f,#121722);border:1px solid #ffffff22;box-shadow:0 12px 26px #000a;direction:rtl;display:none";
  document.body.appendChild(Pn);
  const b=document.createElement("button");b.id="bCam3P";b.textContent="بريسيتس";b.title="بريسيتس حركة الكاميرا 3D";
  /* الزر كان عائم (position:fixed;left:110px;bottom:12px) فوق عمود أسماء المسارات،
     فبيقطع آخر صف. مكانه الطبيعي في شريط التايم لاين مع باقي الأدوات. */
  b.style.cssText="height:26px;padding:0 9px;border-radius:8px;border:1px solid var(--ln,#34363c);background:var(--p2,#26272c);color:var(--tx,#e7e8ea);font-weight:700;cursor:pointer;font-size:11.5px;white-space:nowrap";
  b.onclick=()=>{const c3=document.getElementById("cam3P");if(c3)c3.style.display="none";const open=Pn.style.display==="none";Pn.style.display=open?"flex":"none";if(open&&window.DOCK)DOCK(Pn);paint()};
  const bar=document.getElementById("tlbar");
  if(bar){ bar.appendChild(b); } else { b.style.position="fixed"; b.style.right="14px"; b.style.bottom="14px"; b.style.zIndex="43"; document.body.appendChild(b); }
 }
 setTimeout(mount,800);setTimeout(wrapCam3,1200);setInterval(wrapCam3,4000);
 addEventListener("load",()=>{try{MODS.register("cam3presets",{label:"بريسيتس كاميرا 3D"})}catch(e){}});
 window.CAM3P={apply,clearAll,suggest,scene,fix,LIST,params:P,fixList:fix,paint,chips:wrapCam3,groups,count:LIST.length};
})();
