/* ==========================================================
   settings.js — لوحة الإعدادات الحقيقية + تثبيت «المعاينة السريعة»
   (v0.97.0)
   قسم الإعدادات بقى لوحة فيها: عام (جودة المعاينة والموديولات)،
   المعاينة (كارت المعاينة السريعة مثبّت هنا افتراضيًا مع خيار عائم)،
   التراخيص (كل مكتبة خارجية بترخيصها ومصدرها وحالتها)، والاختصارات.
   كود أصلي بتاعنا، مفيش أي أصل خارجي هنا.
   ========================================================== */
(function(){
"use strict";
if(window.SETP)return;

/* ---------- حالة تثبيت المعاينة السريعة ---------- */
var DOCKK="goby.qcdock";
var QCD={mode:"dock"};
try{var m0=localStorage.getItem(DOCKK);if(m0==="float"||m0==="dock")QCD.mode=m0}catch(e){}
function dockSave(){try{localStorage.setItem(DOCKK,QCD.mode)}catch(e){}}
function Q(){try{if(typeof qc!=="undefined"&&qc)return qc}catch(e){}return document.getElementById("qc")}
window.QCD=QCD;

/* ---------- لوحة الإعدادات ---------- */
var P=null,bodyEl=null,cur="gen";
var SECTS=[
 ["gen","عام","<path d='M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0'/><circle cx='16' cy='7' r='2'/><circle cx='10' cy='12' r='2'/><circle cx='18' cy='17' r='2'/>"],
 ["prev","المعاينة","<rect x='3' y='4' width='18' height='13' rx='2'/><path d='M8 21h8'/>"],
 ["lic","التراخيص","<path d='M6 3h9l4 4v14H6z'/><path d='M9 12h7M9 16h5'/>"],
 ["keys","الاختصارات","<rect x='3' y='6' width='18' height='12' rx='2'/><path d='M7 10h.01M11 10h.01M15 10h.01M8 14h8'/>"]
];
function icon(d){return '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'}

/* المكتبات الخارجية الموجودة فعلًا في مجلد vendor — الحالة «متأكد» فقط لما الترخيص مقروء من الملف نفسه */
var LIBS=[
 {n:"anime.js",f:"vendor/anime.min.js",lic:"MIT",src:"https://github.com/juliangarnier/anime",ok:1},
 {n:"KUTE.js",f:"vendor/kute.min.js",lic:"MIT",src:"https://github.com/thednp/kute.js",ok:1},
 {n:"wbicons",f:"vendor/wbicons.js",lic:"MIT",src:"مكتبة أيقونات داخلية في المشروع",ok:1},
 {n:"GSAP",f:"vendor/gsap.min.js",lic:"GSAP Standard License (مجاني للاستخدام العادي)",src:"https://gsap.com/standard-license",ok:0},
 {n:"lottie-web",f:"vendor/lottie.min.js",lic:"MIT (بيتحمّل من CDN عند الاستيراد فقط)",src:"https://github.com/airbnb/lottie-web",ok:0},
 {n:"lame.js (MP3)",f:"vendor/lame.min.js",lic:"LGPL",src:"https://github.com/zhuker/lamejs",ok:0},
 {n:"webm-muxer",f:"vendor/webm-muxer.js",lic:"MIT",src:"https://github.com/Vanilagy/webm-muxer",ok:0},
 {n:"Tone.js",f:"vendor/tone.min.js",lic:"MIT",src:"https://github.com/Tonejs/Tone.js",ok:0},
 {n:"Three.js",f:"vendor/three/",lic:"MIT",src:"https://github.com/mrdoob/three.js",ok:0},
 {n:"ffmpeg.wasm",f:"vendor/ffmpeg/",lic:"LGPL / GPL حسب البنية",src:"https://github.com/ffmpegwasm/ffmpeg.wasm",ok:0}
];

function panel(){
 if(P)return P;
 P=document.createElement("div");P.id="setPanel";
 P.innerHTML='<div class="sph"><b>الإعدادات</b><span class="sp"></span><button id="setX" class="spx" title="قفل">✕</button></div>'+
  '<div class="spb"><div class="spn" id="setNav"></div><div class="spc" id="setBody"></div></div>';
 document.body.appendChild(P);
 var st=document.createElement("style");
 st.textContent=`
 #setPanel{position:fixed;inset:0;z-index:350;display:none;flex-direction:column;background:linear-gradient(170deg,#0b1020,#121a2e 60%,#0a0e1a);
  direction:rtl;color:var(--tx);font-family:inherit}
 #setPanel.on{display:flex}
 #setPanel .sph{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln);background:#0b0f1ccc}
 #setPanel .sph b{font-size:14px}#setPanel .sph .sp{flex:1}
 #setPanel .spx{width:30px;height:30px;border-radius:9px;border:1px solid var(--ln);background:#0006;color:var(--mu);cursor:pointer}
 #setPanel .spb{flex:1;display:flex;min-height:0}
 #setPanel .spn{flex:0 0 148px;display:flex;flex-direction:column;gap:6px;padding:10px;border-inline-end:1px solid var(--ln);overflow:auto}
 #setPanel .spn button{display:flex;align-items:center;gap:7px;padding:9px 10px;border-radius:11px;border:1px solid var(--ln);
  background:#0006;color:var(--mu);font:700 12px Cairo,Tajawal,sans-serif;cursor:pointer;text-align:start}
 #setPanel .spn button.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
 #setPanel .spc{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:10px;min-width:0}
 #setPanel .sc{border:1px solid var(--ln);border-radius:14px;padding:11px 12px;background:#ffffff08;display:flex;flex-direction:column;gap:8px}
 #setPanel .sc h4{margin:0;font-size:12.5px;display:flex;align-items:center;gap:6px}
 #setPanel .sc p{margin:0;font:600 10.5px/1.8 Cairo,Tajawal,sans-serif;color:var(--mu)}
 #setPanel .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 #setPanel .row .g{flex:1;min-width:120px}
 #setPanel select,#setPanel .sin{height:32px;border-radius:10px;border:1px solid var(--ln);background:#0007;color:var(--tx);font:700 11.5px Cairo,Tajawal,sans-serif;padding:0 8px}
 #setPanel .sbtn{height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--ln);background:#0007;color:var(--tx);font:700 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
 #setPanel .sbtn.pri{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
 #setPanel .sbtn.on{color:#ffd166;border-color:#ffd16666;background:#ffd1661a}
 #setPanel .lic{display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid #ffffff14;border-radius:11px;background:#0005}
 #setPanel .lic b{font:700 12px Cairo,Tajawal,sans-serif}
 #setPanel .lic small{font:600 10.5px/1.7 Cairo,Tajawal,sans-serif;color:var(--mu);word-break:break-word}
 #setPanel .lic .ok{color:#34d399}#setPanel .lic .no{color:#ffd166}
 #setPanel .kbd{display:grid;grid-template-columns:1fr auto;gap:6px 10px;font:600 11.5px Cairo,Tajawal,sans-serif}
 #setPanel .kbd b{background:#0007;border:1px solid var(--ln);border-radius:7px;padding:2px 8px;font-weight:700;direction:ltr}
 #qcHost{display:flex;flex-direction:column;gap:8px;align-items:flex-start}
 #qcHost #qc{position:static!important;left:auto!important;top:auto!important;box-shadow:none;width:100%;max-width:320px;background:#0f1424;border:1px solid var(--ln)}
 #qcHost #qc .qcrs,#qcHost #qc .qchint{display:none!important}
 #qcHost #qc .qcgrip{display:none}
 @media(max-width:620px){#setPanel .spb{flex-direction:column}#setPanel .spn{flex:none;flex-direction:row;overflow-x:auto;border-inline-end:0;border-bottom:1px solid var(--ln)}
  #setPanel .spn button{flex:none}}
 `;
 document.head.appendChild(st);
 P.querySelector("#setX").onclick=close;
 buildNav();render();
 return P;
}
function buildNav(){
 var n=P.querySelector("#setNav");n.innerHTML="";
 SECTS.forEach(function(s){
  var b=document.createElement("button");b.innerHTML=icon(s[2])+"<span>"+s[1]+"</span>";
  b.className=(cur===s[0]?"on":"");b.onclick=function(){cur=s[0];buildNav();render()};
  n.appendChild(b);
 });
}
function render(){
 bodyEl=P.querySelector("#setBody");bodyEl.innerHTML="";
 if(cur==="gen")renderGen();
 else if(cur==="prev")renderPrev();
 else if(cur==="lic")renderLic();
 else renderKeys();
}
function card(title,html,note){
 var d=document.createElement("div");d.className="sc";
 d.innerHTML="<h4>"+title+"</h4>"+(html||"")+(note?"<p>"+note+"</p>":"");
 bodyEl.appendChild(d);return d;
}
function renderGen(){
 var q=card("جودة المعاينة","","المحرك بيقلل الجودة تلقائيًا لو الجهاز بطيء أو المشروع تقيل. القيمة اليدوية بتتغلب على التلقائي.");
 var sel=document.createElement("select");sel.className="sin";
 var QL=[];try{QL=window.QL||[]}catch(e){}
 (QL.length?QL:[[1,"كاملة"],[.5,"نصف"],[.25,"ربع"]]).forEach(function(x){
  var o=document.createElement("option");o.value=x[0];o.textContent=x[1];sel.appendChild(o);
 });
 try{sel.value=String(S.q)}catch(e){}
 sel.onchange=function(){try{window.pqSet?pqSet(+sel.value,true):(S.q=+sel.value,sizeCanvas(),req())}catch(e){}};
 var qr=document.createElement("div");qr.className="row";qr.appendChild(sel);q.appendChild(qr);
 var mods=card("إدارة الموديولات","","موديول واحد شغال في اللحظة (التاب المفتوح) والباقي معلّق، ده اللي بيخلي التطبيق خفيف على 4 جيجا.");
 var row=document.createElement("div");row.className="row";
 var b1=document.createElement("button");b1.className="sbtn";b1.textContent="تلقائي";
 try{b1.classList.toggle("on",!!MODS.auto)}catch(e){}
 b1.onclick=function(){try{MODS.auto=!MODS.auto;b1.classList.toggle("on",!!MODS.auto);MODS.paint()}catch(e){}};
 var b2=document.createElement("button");b2.className="sbtn";b2.textContent="مؤشر الحالة في الشريط";
 try{b2.classList.toggle("on",!!MODS.pillOn)}catch(e){}
 b2.onclick=function(){try{MODS.togglePill();b2.classList.toggle("on",!!MODS.pillOn)}catch(e){}};
 row.appendChild(b1);row.appendChild(b2);mods.appendChild(row);
 try{
  var rep=MODS.report();
  var p=document.createElement("p");
  p.textContent="الجهاز: "+(rep.dev.label||"?")+" · وزن المشروع: "+rep.weight.tier+" · الجودة الحالية: "+Math.round(rep.quality*100)+"% · الموديولات الشغالة: "+(rep.active.join(", ")||"لا شيء");
  mods.appendChild(p);
 }catch(e){}
}
function renderPrev(){
 var d=card("كارت «المعاينة السريعة»","","الكارت اللي فيه التكبير والشفافية للعنصر المحدد. الافتراضي إنه مثبّت هنا جوه الإعدادات، وتقدر تخليه عائم لو تحب.");
 var host=document.createElement("div");host.id="qcHost";d.appendChild(host);
 var row=document.createElement("div");row.className="row";
 var bd=document.createElement("button");bd.className="sbtn"+(QCD.mode==="dock"?" on":"");bd.textContent="مثبّت في الإعدادات";
 var bf=document.createElement("button");bf.className="sbtn"+(QCD.mode==="float"?" on":"");bf.textContent="عائم (يتسحب)";
 bd.onclick=function(){setMode("dock")};bf.onclick=function(){setMode("float")};
 row.appendChild(bd);row.appendChild(bf);
 var br=document.createElement("button");br.className="sbtn";br.textContent="رجّع مكانه الأصلي";
 br.onclick=function(){try{QCS.x=null;QCS.y=null;qcSave();toast("رجعت المعاينة لمكانها")}catch(e){}};
 row.appendChild(br);
 d.appendChild(row);
 var note=document.createElement("p");
 note.textContent="وضع العائم: اسحب الكارت من عنوانه، وكبّر من الزاوية. الاختيار بيتحفظ ويفضل زي ما هو بعد ما تقفل البرنامج.";
 d.appendChild(note);
 if(QCD.mode==="dock"&&host){
  var el=Q();
  if(el){host.appendChild(el);try{qcShow()}catch(e){}}
  if(!el||el.style.display==="none"){
   var msg=document.createElement("p");msg.id="qcHostMsg";
   msg.textContent="اختار عنصر نص أو شكل أو صورة في التايم لاين عشان الكارت يظهر هنا.";
   host.appendChild(msg);
  }
 }
}
function setMode(m){
 QCD.mode=m;dockSave();
 try{
  if(m==="float"){
   var el2=Q();
   if(el2&&el2.parentNode!==document.body)document.body.appendChild(el2);
   try{QCS.x=null;QCS.y=null;qcSave()}catch(e){}
  }
  render();
  try{qcShow()}catch(e){}
  toast(m==="dock"?"المعاينة السريعة اتثبتت في الإعدادات":"المعاينة السريعة بقت عائمة — اسحبها من عنوانها");
 }catch(e){toast("مش قادر أبدل الوضع")}
}
function renderLic(){
 card("الأصول والكود","","كل الأدوات والمؤثرات والانتقالات والستايلات في البرنامج مكتوبة بالكود عندنا. المكتبات الخارجية تحت، كل واحدة بمصدرها وترخيصها، واللي حالته «محتاج مراجعة» لسه بيتأكد قبل ما نعتمد عليه.");
 LIBS.forEach(function(L){
  var d=document.createElement("div");d.className="lic";
  d.innerHTML="<b>"+L.n+" <span class='"+(L.ok?"ok":"no")+"'>"+(L.ok?"✔ ترخيص مقروء من الملف":"⚠ محتاج مراجعة")+"</span></b>"+
   "<small>"+L.lic+"</small><small dir=ltr>"+L.f+"</small><small dir=ltr>"+L.src+"</small>";
  bodyEl.appendChild(d);
 });
}
function renderKeys(){
 var d=card("اختصارات الكيبورد","","");
 if(window.KEYS&&KEYS.renderInto){KEYS.renderInto(d);return}
 var rows=[["مسافة","تشغيل / إيقاف"],["S","قص عند المؤشر"],["Q","قص قبل المؤشر"],["W","قص بعد المؤشر"],["R","حذف وسد الفراغ"],["Delete","حذف المحدد"],["← →","إطار بإطار (Shift = ثانية)"],["+ / -","تكبير / تصغير التايم لاين"],["Ctrl+Z","تراجع"],["Ctrl+عجلة الماوس","تكبير التايم لاين"]];
 var g=document.createElement("div");g.className="kbd";
 rows.forEach(function(r){var a=document.createElement("span");a.textContent=r[1];var b=document.createElement("b");b.textContent=r[0];g.appendChild(a);g.appendChild(b)});
 d.appendChild(g);
}
function open(){panel().classList.add("on");render()}
function close(){if(P)P.classList.remove("on")}
window.SETP={open:open,close:close,setMode:setMode,get mode(){return QCD.mode}};

/* ---------- ربط كارت المعاينة السريعة بالوضع المختار ---------- */
(function(){
 var _qcShow=qcShow;
 qcShow=function(){
  _qcShow.apply(this,arguments);
  try{
   var el=Q();if(!el)return;
   /* زرار التبديل جوه عنوان الكارت */
   var hd=el.querySelector("#qcHd");
   if(hd&&!hd.querySelector("#qcDk")){
    var b=document.createElement("button");b.id="qcDk";b.type="button";
    b.style.cssText="margin-inline-start:auto;padding:1px 7px;border-radius:8px;border:1px solid #ffffff33;background:#0006;color:#fff;font:700 10px Cairo,Tajawal,sans-serif;cursor:pointer";
    b.textContent=QCD.mode==="dock"?"عائم":"تثبيت";
    b.onclick=function(e){e.stopPropagation();setMode(QCD.mode==="dock"?"float":"dock")};
    hd.appendChild(b);
   }
   if(QCD.mode==="dock"){
    var host=document.getElementById("qcHost");
    if(!host){el.style.display="none";return}
    if(el.parentNode!==host)host.appendChild(el);
    el.style.position="static";el.style.left="auto";el.style.top="auto";
    var rs=el.querySelector("#qcRs");if(rs)rs.style.display="none";
    if(hd)hd.onpointerdown=null;
    var hint=el.querySelector("#qcHint");if(hint)hint.textContent="مثبّت في الإعدادات";
   }else{
    if(el.parentNode!==document.body)document.body.appendChild(el);
    el.style.position="fixed";
    var rs2=el.querySelector("#qcRs");if(rs2)rs2.style.display="";
    var hint2=el.querySelector("#qcHint");if(hint2)hint2.textContent="اسحب من هنا للنقل · الزاوية للتكبير";
    try{qcWire()}catch(e){}
   }
  }catch(e){}
 };
})();

/* ---------- قسم الإعدادات في التنقل ---------- */
(function(){
 function boot(){
  try{
   try{var el0=document.getElementById("qc");if(el0&&QCD.mode==="dock")el0.style.display="none"}catch(e){}
   var b=document.getElementById("bKeys");
   if(b){
    var clone=b.cloneNode(true);b.parentNode.replaceChild(clone,b);
    clone.onclick=function(){open()};
   }
  }catch(e){}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(boot,200)});
 else setTimeout(boot,200);
 setTimeout(boot,1200);
})();
})();
