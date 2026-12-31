/* ==========================================================
   sect.js — ENP: إكمال الأقسام الجزئية (v0.96.9)
   ثلاثة أقسام مكتبة جديدة مربوطة بمحركات موجودة فعلًا:
   «صوت+» على محرك audiofx (EQ/ديناميكس/صدى)، «تلوين» على محرك
   GRADE (WebGL)، و«حركة» على محرك الانتقالات TANIM + الكيفريمز.
   كل عنصر بيطبق على العنصر المحدد، ومفيش عنصر شكلي.
   ========================================================== */
(function(){
"use strict";
if(window.SECT)return;

/* ---------- بيانات الأقسام ---------- */
var SECT={};

/* 1) مؤثرات صوتية: القيم هي نفس بارامترات محرك fxRender الموجود */
SECT.af=[
 {k:"eqPod",n:"وضوح بودكاست",c:"eq",fx:{low:-3,mid:2.5,high:3.5}},
 {k:"eqWarm",n:"دفء الصوت",c:"eq",fx:{low:4,mid:0,high:-2}},
 {k:"eqDeep",n:"صوت عميق",c:"eq",fx:{low:5,mid:-1,high:-3}},
 {k:"eqBright",n:"سطوع ونقاء",c:"eq",fx:{low:-2,mid:1,high:5}},
 {k:"eqTel",n:"زي التليفون",c:"eq",fx:{low:-12,mid:6,high:-9}},
 {k:"eqNight",n:"سماع ليلي",c:"eq",fx:{low:2,mid:3,high:-1}},
 {k:"cpSoft",n:"ضغط ناعم",c:"dyn",fx:{comp:.28}},
 {k:"cpMid",n:"ضغط متوسط",c:"dyn",fx:{comp:.55}},
 {k:"cpHard",n:"ليمتر قوي",c:"dyn",fx:{comp:.9,high:-1}},
 {k:"cpVoice",n:"تثبيت التعليق",c:"dyn",fx:{comp:.6,mid:2,low:-2}},
 {k:"revRoom",n:"غرفة صغيرة",c:"space",fx:{rev:.22}},
 {k:"revHall",n:"قاعة",c:"space",fx:{rev:.5}},
 {k:"revBig",n:"جامع كبير",c:"space",fx:{rev:.78}},
 {k:"mixPod",n:"بودكاست كامل",c:"mix",fx:{low:-2,mid:3,high:2.5,comp:.5,rev:.12}},
 {k:"mixCine",n:"تعليق سينمائي",c:"mix",fx:{low:3,mid:-1,high:1,comp:.35,rev:.35}},
 {k:"mixSong",n:"غناية واضحة",c:"mix",fx:{low:1,mid:2,high:3,comp:.4,rev:.18}},
 {k:"mixOff",n:"إلغاء المعالجة",c:"mix",fx:{}}
];

/* 2) لوكات تلوين: نفس بارامترات محرك GRADE (ex,ct,sa,tp,tn,gm,li,ga,vg) */
SECT.lk=[
 {k:"natural",n:"طبيعي",c:"fix",g:{}},
 {k:"fixSoft",n:"تصحيح ناعم",c:"fix",g:{ex:.03,ct:1.06,sa:1.04}},
 {k:"fixShadow",n:"رفع الظلال",c:"fix",g:{li:.06,ex:.05,ct:.96}},
 {k:"fixWarm",n:"توازن دافئ",c:"fix",g:{tp:.1,ct:1.02}},
 {k:"fixCool",n:"توازن بارد",c:"fix",g:{tp:-.1,ct:1.02}},
 {k:"cine",n:"سينمائي",c:"mood",g:{ex:.06,ct:1.14,sa:1.06,tp:-.06,li:-.015,ga:1.04,vg:.22}},
 {k:"teal",n:"تيل أورانج",c:"mood",g:{ct:1.12,sa:1.12,tp:-.22,tn:.06,li:-.025,ga:1.05,vg:.18}},
 {k:"dream",n:"حالم",c:"mood",g:{sa:1.02,li:.06,ga:.96,ct:.92,vg:.16,gm:1.12}},
 {k:"sunset",n:"غروب",c:"mood",g:{tp:.24,tn:.08,sa:1.14,ex:.04,vg:.2}},
 {k:"night",n:"ليلي أزرق",c:"mood",g:{tp:-.24,ex:-.06,ct:1.08,sa:1.04,li:.02,vg:.3}},
 {k:"fire",n:"ناري",c:"mood",g:{tp:.3,ct:1.2,sa:1.2,ex:.05,vg:.24}},
 {k:"vintage",n:"فينتاج",c:"film",g:{sa:.78,tp:.16,li:.05,ga:.94,ct:.94,vg:.28}},
 {k:"negOld",n:"نيجاتيف قديم",c:"film",g:{ct:1.18,sa:.86,li:.09,gm:.92,vg:.2}},
 {k:"bolly",n:"مشبع قوي",c:"film",g:{sa:1.3,tp:.14,ct:1.1,vg:.2}},
 {k:"action",n:"أكشن",c:"film",g:{ct:1.3,sa:1.06,ex:-.04,vg:.26}},
 {k:"drama",n:"دراما",c:"film",g:{ct:1.34,ex:-.1,sa:.94,vg:.4,li:-.02}},
 {k:"noir",n:"نوار",c:"mono",g:{sa:0,ct:1.3,ex:.05,vg:.34,ga:.98}},
 {k:"bwSoft",n:"أبيض وأسود ناعم",c:"mono",g:{sa:0,ct:1.06}},
 {k:"graphite",n:"جرافيت",c:"mono",g:{sa:0,ct:1.2,li:-.03,gm:.95}}
];

/* 3) حركات: دخول وخروج من TRANS، نصوص من TANIM، وحركة مستمرة بكيفريمز */
SECT.an=[
 {k:"in_fade",n:"دخول: تلاشي",c:"in",tr:"fade"},
 {k:"in_slideL",n:"دخول: انزلاق يسار",c:"in",tr:"slideL"},
 {k:"in_slideR",n:"دخول: انزلاق يمين",c:"in",tr:"slideR"},
 {k:"in_zoomIn",n:"دخول: تكبير",c:"in",tr:"zoomIn"},
 {k:"in_pop",n:"دخول: بوب",c:"in",tr:"pop"},
 {k:"in_bounce",n:"دخول: ارتداد",c:"in",tr:"bounce"},
 {k:"in_flip",n:"دخول: قلب 3D",c:"in",tr:"flip"},
 {k:"in_blur",n:"دخول: ضبابي",c:"in",tr:"blur"},
 {k:"in_wipeR",n:"دخول: مسح يمين",c:"in",tr:"wipeR"},
 {k:"in_iris",n:"دخول: فتحة دائرية",c:"in",tr:"iris"},
 {k:"out_fade",n:"خروج: تلاشي",c:"out",tr:"fade"},
 {k:"out_slideR",n:"خروج: انزلاق يمين",c:"out",tr:"slideR"},
 {k:"out_zoomOut",n:"خروج: تصغير",c:"out",tr:"zoomOut"},
 {k:"out_pop",n:"خروج: بوب",c:"out",tr:"pop"},
 {k:"out_blur",n:"خروج: ضبابي",c:"out",tr:"blur"},
 {k:"out_wipeL",n:"خروج: مسح يسار",c:"out",tr:"wipeL"},
 {k:"tx_fadeUp",n:"نص: ظهور لأعلى",c:"txt",tan:"fadeUp"},
 {k:"tx_pop",n:"نص: بوب",c:"txt",tan:"pop"},
 {k:"tx_type",n:"نص: كتابة",c:"txt",tan:"type"},
 {k:"tx_blurIn",n:"نص: ظهور ضبابي",c:"txt",tan:"blurIn"},
 {k:"tx_letters",n:"نص: حروف بسرعة",c:"txt",tan:"letters"},
 {k:"tx_flicker",n:"نص: وميض",c:"txt",tan:"flicker"},
 {k:"tx_drop",n:"نص: سقوط",c:"txt",tan:"drop"},
 {k:"tx_rubber",n:"نص: مطاط",c:"txt",tan:"rubber"},
 {k:"lp_pulse",n:"مستمر: نبض",c:"loop",kf:function(c){return {sc:[[0,1,kfEase],[c.dur/2,1.16,kfEase],[c.dur,1,kfEase]]}}},
 {k:"lp_float",n:"مستمر: طفو",c:"loop",kf:function(c){return {y:[[0,.55,kfEase],[c.dur/2,.45,kfEase],[c.dur,.55,kfEase]]}}},
 {k:"lp_spin",n:"مستمر: دوران",c:"loop",kf:function(c){return {rot:[[0,0,kfEase],[c.dur,360,kfEase]]}}},
 {k:"lp_sway",n:"مستمر: تمايل",c:"loop",kf:function(c){return {rot:[[0,-6,kfEase],[c.dur/2,6,kfEase],[c.dur,-6,kfEase]]}}},
 {k:"lp_shake",n:"مستمر: اهتزاز",c:"loop",kf:function(c){return {x:[[0,.5,kfEase],[c.dur*.25,.52,kfEase],[c.dur*.5,.48,kfEase],[c.dur*.75,.515,kfEase],[c.dur,.5,kfEase]]}}},
 {k:"lp_breathe",n:"مستمر: تنفس 3D",c:"loop",kf:function(c){return {ry:[[0,-10,kfEase],[c.dur/2,10,kfEase],[c.dur,-10,kfEase]]}}},
 {k:"lp_drift",n:"مستمر: انزلاق هادي",c:"loop",kf:function(c){return {x:[[0,.44,kfEase],[c.dur,.56,kfEase]]}}},
 {k:"lp_zoomloop",n:"مستمر: زوم بطيء",c:"loop",kf:function(c){return {sc:[[0,1,kfEase],[c.dur,1.18,kfEase]]}}}
];
window.SECT=SECT;

var SECTCAT={eq:"تعديل النغمة",dyn:"ديناميكس",space:"مساحة وصدى",mix:"مزيج جاهز",
 fix:"تصحيح",mood:"مزاج",film:"أفلام",mono:"أبيض وأسود",
 in:"دخول",out:"خروج",txt:"نص",loop:"حركة مستمرة"};
window.SECTCAT=SECTCAT;

/* ---------- إضافة التبويبات لشريط المكتبة ---------- */
try{
 var addTab=function(after,k,l){var i=TABS.findIndex(function(x){return x[0]===after});if(TABS.some(function(x){return x[0]===k}))return;TABS.splice(i+1,0,[k,l])};
 addTab("trans","an","حركة");
 addTab("filt","lk","تلوين");
 addTab("sfx","af","صوت+");
}catch(e){}

/* ---------- صور مصغرة ---------- */
function cv96(draw){
 var k=document.createElement("canvas");k.width=k.height=96;
 try{draw(k.getContext("2d"),96)}catch(e){}
 return k;
}
function afThumb(fx){
 return cv96(function(x,s){
  x.fillStyle="#141827";x.fillRect(0,0,s,s);
  x.strokeStyle="#ffffff14";x.lineWidth=1;
  for(var i=1;i<4;i++){x.beginPath();x.moveTo(0,s*i/4);x.lineTo(s,s*i/4);x.stroke()}
  var lo=(fx.low||0),mid=(fx.mid||0),hi=(fx.high||0);
  var pts=[[0,s*.5-lo*1.9],[s*.22,s*.5-lo*1.9],[s*.45,s*.5-mid*1.9],[s*.72,s*.5-hi*1.9],[s,s*.5-hi*1.9]];
  var g=x.createLinearGradient(0,0,0,s);g.addColorStop(0,"#6c8cffcc");g.addColorStop(1,"#6c8cff11");
  x.beginPath();x.moveTo(pts[0][0],s);
  for(var j=0;j<pts.length;j++)x.lineTo(pts[j][0],pts[j][1]);
  x.lineTo(s,s);x.closePath();x.fillStyle=g;x.fill();
  x.beginPath();for(var j2=0;j2<pts.length;j2++){j2?x.lineTo(pts[j2][0],pts[j2][1]):x.moveTo(pts[j2][0],pts[j2][1])}
  x.strokeStyle="#9db4ff";x.lineWidth=2;x.stroke();
  if(fx.comp>0){x.strokeStyle="#ffd166";x.setLineDash([4,3]);x.beginPath();x.moveTo(0,s*.5+fx.comp*s*.34);x.lineTo(s,s*.5+fx.comp*s*.34);x.stroke();x.setLineDash([])}
  if(fx.rev>0){x.strokeStyle="#7dd3fc";x.lineWidth=1.5;x.beginPath();x.arc(s*.78,s*.86,s*.2,Math.PI,Math.PI*1.9);x.stroke()}
 });
}
function lkThumb(g){
 return cv96(function(x,s){
  /* مشهد اصطناعي صغير: سما + أرض + كرة، بيتلوّن بنفس قيم اللوك تقريبًا */
  var sky=x.createLinearGradient(0,0,0,s*.62);sky.addColorStop(0,"#3b6ea8");sky.addColorStop(1,"#9fc3dd");
  x.fillStyle=sky;x.fillRect(0,0,s,s*.62);
  x.fillStyle="#6f8f52";x.fillRect(0,s*.62,s,s*.38);
  x.fillStyle="#d9a066";x.beginPath();x.arc(s*.66,s*.34,s*.13,0,7);x.fill();
  x.fillStyle="#c8d4e0";x.beginPath();x.moveTo(0,s*.62);x.lineTo(s*.3,s*.36);x.lineTo(s*.58,s*.62);x.closePath();x.fill();
  var ex=g.ex||0,ct=g.ct==null?1:g.ct,sa=g.sa==null?1:g.sa;
  var br=Math.pow(2,ex);
  x.filter="brightness("+br.toFixed(2)+") contrast("+ct.toFixed(2)+") saturate("+sa.toFixed(2)+")";
  x.drawImage(x.canvas,0,0);x.filter="none";
  var li=g.li||0,ga=g.ga==null?1:g.ga;
  if(li||ga!==1){x.globalCompositeOperation="lighter";x.fillStyle="rgba(255,255,255,"+Math.max(0,li*2).toFixed(3)+")";x.fillRect(0,0,s,s);
   if(ga<1){x.globalCompositeOperation="source-over";x.fillStyle="rgba(0,0,0,"+((1-ga)*.5).toFixed(3)+")";x.fillRect(0,0,s,s)}
   x.globalCompositeOperation="source-over"}
  var tp=g.tp||0,tn=g.tn||0;
  if(tp){x.globalCompositeOperation="overlay";x.fillStyle=tp>0?"rgba(255,150,60,"+(tp*.5).toFixed(3)+")":"rgba(60,150,255,"+(-tp*.5).toFixed(3)+")";x.fillRect(0,0,s,s);x.globalCompositeOperation="source-over"}
  if(tn){x.globalCompositeOperation="overlay";x.fillStyle="rgba(60,255,140,"+(tn*.4).toFixed(3)+")";x.fillRect(0,0,s,s);x.globalCompositeOperation="source-over"}
  var vg=g.vg||0;
  if(vg){var rg=x.createRadialGradient(s/2,s/2,s*.25,s/2,s/2,s*.72);rg.addColorStop(0,"rgba(0,0,0,0)");rg.addColorStop(1,"rgba(0,0,0,"+Math.min(.85,vg).toFixed(2)+")");x.fillStyle=rg;x.fillRect(0,0,s,s)}
 });
}
function anThumb(p){
 return cv96(function(x,s){
  x.fillStyle="#151a28";x.fillRect(0,0,s,s);
  var drawAt=function(pr,al){
   var o={};try{o=(p.tr&&TRANS[p.tr]?TRANS[p.tr].f(pr,s,s,1):{})||{}}catch(e){}
   if(p.tan){try{o=(TANIM[p.tan]?TANIM[p.tan][1](pr,s,s):{})||{}}catch(e){}}
   x.save();x.globalAlpha=Math.max(0,Math.min(1,(o.a==null?1:o.a)*al));
   x.translate(s/2+(o.tx||0)*.35,s/2+(o.ty||0)*.35);x.rotate(o.rot||0);
   var q=o.s||1;x.scale(q*(o.sx||1),q*(o.sy||1));
   if(o.blur){try{x.filter="blur("+Math.min(12,o.blur*.25)+"px)"}catch(e){}}
   var g=x.createLinearGradient(-20,-20,20,20);g.addColorStop(0,"#ffb04a");g.addColorStop(1,"#ff5d8f");
   x.fillStyle=g;x.beginPath();x.roundRect(-19,-19,38,38,9);x.fill();x.restore();
  };
  if(p.kf){drawAt(1,1);x.strokeStyle="#7dd3fc";x.lineWidth=1.4;x.setLineDash([3,3]);x.beginPath();x.arc(s/2,s/2,s*.36,0,5.2);x.stroke();x.setLineDash([])}
  else{drawAt(.15,.28);drawAt(.55,1)}
 });
}

/* ---------- التطبيق على العنصر المحدد ---------- */
function need(kinds,msg){
 var c=null;try{c=sel()}catch(e){}
 if(!c){toast("اختار عنصر في التايم لاين الأول");return null}
 if(kinds&&kinds.indexOf(c.type)<0){toast(msg||"النوع ده مش مناسب للعنصر المحدد");return null}
 return c;
}
function applyAf(p){
 var c=need(["audio","media"],"مؤثرات الصوت بتتطبق على كليب صوت أو فيديو");
 if(!c)return;
 try{snap()}catch(e){}
 c.p=c.p||{};
 c.p.fx=Object.assign({},p.fx);
 try{fxApply(c)}catch(e){}
 try{insp();req()}catch(e){}
 try{if(window.GMKEYS&&GMKEYS.commit)GMKEYS.commit()}catch(e){}
 toast("صوت: "+p.n);
}
function applyLk(p){
 var c=need(["media"],"التلوين بيتطبق على الفيديو والصور (للنص والشكل استخدم لون العنصر)");
 if(!c)return;
 try{snap()}catch(e){}
 var DEF=(window.GRADE&&GRADE.DEF)||{};
 c.g=Object.assign({},DEF,p.g);
 try{insp();req()}catch(e){}
 try{if(window.GMKEYS&&GMKEYS.commit)GMKEYS.commit()}catch(e){}
 toast("تلوين: "+p.n);
}
function applyAn(p){
 var c=need(null);
 if(!c)return;
 if(p.tr){
  if(c.type==="audio"||c.type==="fx")return toast("الحركة للعناصر المرئية");
  try{snap()}catch(e){}
  if(p.c==="in"){c.trIn=p.tr;c.trD=c.trD||.5}
  else{c.trOut=p.tr;c.trD=c.trD||.5}
 }else if(p.tan){
  if(c.type!=="text")return toast("حركات النص للنصوص بس");
  try{snap()}catch(e){}
  c.p=c.p||{};c.p.anim=p.tan;c.p.animD=.6;
 }else if(p.kf){
  if(c.type==="audio"||c.type==="fx")return toast("الحركة للعناصر المرئية");
  try{snap()}catch(e){}
  try{c.kf=p.kf(c)}catch(e){toast("الحركة محتاجة مدة أكبر");return}
  if(!c.kf||!Object.keys(c.kf).length){delete c.kf;return toast("مفيش حركة اتولدت")}
  try{buildTL()}catch(e){}
 }
 try{insp();req()}catch(e){}
 try{if(window.GMKEYS&&GMKEYS.commit)GMKEYS.commit()}catch(e){}
 toast("حركة: "+p.n);
}

/* ---------- بناء الشبكة ---------- */
function build(){
 var t="";try{t=tab}catch(e){}
 if(t!=="af"&&t!=="lk"&&t!=="an")return;
 var g=document.getElementById("grid");if(!g)return;
 var list=SECT[t]||[];
 g.innerHTML="";
 list.forEach(function(p){
  var th=p.c==="af"?null:null;
  var el;
  if(t==="af")el=item(p.n,afThumb(p.fx),function(){applyAf(p)});
  else if(t==="lk")el=item(p.n,lkThumb(p.g),function(){applyLk(p)});
  else el=item(p.n,anThumb(p),function(){applyAn(p)});
  g.appendChild(el);
 });
}

/* ---------- تركيب ---------- */
(function(){
 var _bg=buildGrid;
 buildGrid=function(){_bg.apply(this,arguments);try{build()}catch(e){}};
})();
(function(){
 var _bt=buildTabs;
 buildTabs=function(){
  _bt.apply(this,arguments);
  try{document.querySelectorAll("#tabs button").forEach(function(b){
   var f=TABS.filter(function(x){return x[0]===b.dataset.t})[0];
   if(f)b.title=f[1];
  })}catch(e){}
 };
})();
/* إعادة بناء الشريط مرة عشان التبويبات الجديدة تظهر */
(function(){
 /* boot كان بيتبنى مرتين (120 مللي و900 مللي)، وكل مرة buildGrid بتعيد بناء كل
    بلاطات المكتبة (158 مللي long task). التانية بقت بتبني بس لو التبويبات اتغيرت. */
 function sig(){try{return document.querySelectorAll("#tabs button").length+"|"+document.querySelectorAll("#grid .it").length}catch(e){return ""}}
 var last="";
 function boot(force){
  try{
   var now=sig();
   if(!force&&now===last)return;
   buildTabs();buildGrid();last=sig();
  }catch(e){}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(function(){boot(true)},120)});
 else setTimeout(function(){boot(true)},120);
 setTimeout(function(){boot(false)},900);
})();
})();
