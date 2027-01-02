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
var P=null,bodyEl=null,cur="gen",liveT=0;
/* التابات مبنية على نوافذ تفضيلات Camtasia 2024 (Program / Timing / Partners / Hotkeys / Canvas / Advanced)
   ومحوّلة للي البرنامج بيعمله فعلًا. اللي مش موجود عندنا مكتوب «مش مدعوم» ومش زرار ميت. */
var SECTS=[
 ["gen","عام","<path d='M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0'/><circle cx='16' cy='7' r='2'/><circle cx='10' cy='12' r='2'/><circle cx='18' cy='17' r='2'/>"],
 ["proj","المشروع","<rect x='3' y='4' width='18' height='16' rx='2'/><path d='M3 9h18M9 9v11'/>"],
 ["rec","التسجيل","<circle cx='12' cy='12' r='7'/><circle cx='12' cy='12' r='2.5'/>"],
 ["cap","الترجمة","<rect x='3' y='5' width='18' height='14' rx='2'/><path d='M7 11h4M7 15h10M13 11h4'/>"],
 ["exp","التصدير","<path d='M12 16V4M8 8l4-4 4 4M5 15v4h14v-4'/>"],
 ["perf","الأداء","<path d='M4 18a8 8 0 1 1 16 0'/><path d='M12 14l4-5'/><circle cx='12' cy='14' r='1.6'/>"],
 ["store","التخزين","<path d='M4 6h16v12H4zM4 12h16'/><circle cx='8' cy='9' r='1'/><circle cx='8' cy='15' r='1'/>"],
 ["share","المشاركة","<circle cx='6' cy='12' r='2.4'/><circle cx='18' cy='6' r='2.4'/><circle cx='18' cy='18' r='2.4'/><path d='M8.2 11l7.6-4M8.2 13l7.6 4'/>"],
 ["prev","المعاينة","<rect x='3' y='4' width='18' height='13' rx='2'/><path d='M8 21h8'/>"],
 ["keys","الاختصارات","<rect x='3' y='6' width='18' height='12' rx='2'/><path d='M7 10h.01M11 10h.01M15 10h.01M8 14h8'/>"],
 ["upd","التحديثات","<path d='M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5'/>"],
 ["asst","المساعد","<path d='M4 5h16v11H9l-5 4z'/><path d='M8 10h8'/>"],
 ["lic","التراخيص","<path d='M6 3h9l4 4v14H6z'/><path d='M9 12h7M9 16h5'/>"]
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
 #setPanel select.sin{max-width:240px}
 #setPanel .sbtn{height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--ln);background:#0007;color:var(--tx);font:700 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
 #setPanel .sbtn.pri{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
 #setPanel .sbtn.on{color:#ffd166;border-color:#ffd16666;background:#ffd1661a}
 #setPanel .lic{display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid #ffffff14;border-radius:11px;background:#0005}
 #setPanel .lic b{font:700 12px Cairo,Tajawal,sans-serif}
 #setPanel .lic small{font:600 10.5px/1.7 Cairo,Tajawal,sans-serif;color:var(--mu);word-break:break-word}
 #setPanel .lic .ok{color:#34d399}#setPanel .lic .no{color:#ffd166}
 #setPanel .kbd{display:grid;grid-template-columns:1fr auto;gap:6px 10px;font:600 11.5px Cairo,Tajawal,sans-serif}
 #setPanel .kbd b{background:#0007;border:1px solid var(--ln);border-radius:7px;padding:2px 8px;font-weight:700;direction:ltr}
 #setPanel .kv{display:flex;align-items:center;gap:8px;font:600 11px Cairo,Tajawal,sans-serif;color:var(--mu)}
 #setPanel .kv span{flex:1}#setPanel .kv b{color:var(--tx);font-weight:700;font-size:11px;max-width:64%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #setPanel .sbar{height:8px;border-radius:99px;background:#0007;border:1px solid var(--ln);overflow:hidden;margin:2px 0 4px}
 #setPanel .sbar i{display:block;height:100%;background:linear-gradient(90deg,var(--ac),var(--ac2))}
 #setPanel p.pre{white-space:pre-line}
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
 clearLive();
 var f={gen:renderGen,proj:renderProj,rec:renderRec,cap:renderCap,exp:renderExp,perf:renderPerf,store:renderStore,share:renderShare,prev:renderPrev,keys:renderKeys,upd:renderUpd,lic:renderLic,asst:renderAsst}[cur];
 if(!f)f=renderGen;
 try{f()}catch(e){card("خطأ في التاب","",String(e&&e.message||e))}
}
function clearLive(){if(liveT){clearInterval(liveT);liveT=0}}
/* أدوات صغيرة للصفوف */
function row(parent,label,ctrl){
 var r=document.createElement("div");r.className="row";
 if(label){var g=document.createElement("span");g.className="g";g.textContent=label;r.appendChild(g)}
 if(ctrl)r.appendChild(ctrl);
 parent.appendChild(r);return r;
}
function sbtn(txt,on,pri){var b=document.createElement("button");b.className="sbtn"+(pri?" pri":"");b.textContent=txt;b.onclick=on;return b}
function selBox(opts,val,onch){
 var s=document.createElement("select");s.className="sin";
 (opts||[]).forEach(function(o){var e=document.createElement("option");e.value=String(o[0]);e.textContent=o[1];s.appendChild(e)});
 try{s.value=String(val)}catch(e){}
 s.onchange=function(){try{onch(s.value)}catch(e){}};return s;
}
function numBox(val,onch,min,max,step){
 var i=document.createElement("input");i.type="number";i.className="sin";i.style.width="100px";
 if(min!=null)i.min=min;if(max!=null)i.max=max;i.step=step||1;i.value=val;
 i.onchange=function(){try{onch(+i.value)}catch(e){}};return i;
}
function kv(parent,label,value){
 var r=document.createElement("div");r.className="kv";
 r.innerHTML="<span>"+label+"</span><b dir=ltr>"+String(value)+"</b>";
 parent.appendChild(r);return r;
}
function bar(pct,col){
 var d=document.createElement("div");d.className="sbar";
 var f=document.createElement("i");f.style.width=Math.max(2,Math.min(100,pct))+"%";
 if(col)f.style.background=col;d.appendChild(f);return d;
}
function note(parent,txt,color){
 var p=document.createElement("p");p.className="pre";p.textContent=txt;
 if(color)p.style.color=color;parent.appendChild(p);return p;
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
 var mods=card("إدارة الموديولات","","موديول واحد شغال في اللحظة (التاب المفتوح) والباقي معلّق، ده اللي بيخلي التطبيق خفيف.");
 var rw=document.createElement("div");rw.className="row";
 var b1=document.createElement("button");b1.className="sbtn";b1.textContent="تلقائي";
 try{b1.classList.toggle("on",!!MODS.auto)}catch(e){}
 b1.onclick=function(){try{MODS.auto=!MODS.auto;b1.classList.toggle("on",!!MODS.auto);MODS.paint()}catch(e){}};
 var b2=document.createElement("button");b2.className="sbtn";b2.textContent="مؤشر الحالة في الشريط";
 try{b2.classList.toggle("on",!!MODS.pillOn)}catch(e){}
 b2.onclick=function(){try{MODS.togglePill();b2.classList.toggle("on",!!MODS.pillOn)}catch(e){}};
 rw.appendChild(b1);rw.appendChild(b2);mods.appendChild(rw);
 try{
  var rep=MODS.report();
  var p=document.createElement("p");
  p.textContent="الجهاز: "+(rep.dev.label||"?")+" · وزن المشروع: "+rep.weight.tier+" · الجودة الحالية: "+Math.round(rep.quality*100)+"% · الموديولات الشغالة: "+(rep.active.join(", ")||"لا شيء");
  mods.appendChild(p);
 }catch(e){}
 var lg=card("اللغة","","التبديل بيغيّر الواجهة كلها فورًا من غير ما يلمس المشروع.");
 var curL="ar";try{curL=I18N.lang}catch(e){}
 row(lg,"لغة الواجهة",selBox([["ar","العربية"],["en","English"]],curL,function(v){
  try{I18N.setLang(v);try{langPaint()}catch(e){};_rSig="";req()}catch(e){}
 }));
}

/* ===== المشروع (Canvas / Timing في Camtasia) ===== */
function renderProj(){
 var d=card("افتراضيات المشروع","","القيم اللي مكتوب جنبها «فورًا» بتتطبق على المشروع المفتوح حالًا، والباقي على المشاريع الجديدة.");
 var AS=[["1080x1920","9:16 — 1080×1920"],["1920x1080","16:9 — 1920×1080"],["1080x1080","1:1 — 1080×1080"],["1080x1350","4:5 — 1080×1350"],["1440x1080","4:3 — 1440×1080"]];
 var curWH="1080x1920";try{curWH=S.w+"x"+S.h}catch(e){}
 row(d,"مقاس الكانفس (فورًا)",selBox(AS,curWH,function(v){
  try{var p=v.split("x");S.w=+p[0];S.h=+p[1];sizeCanvas();_rSig="";req();
   try{chromeSet("bAspect",aspLabel(),aspLabel())}catch(e){};toast("مقاس الكانفس "+v)}catch(e){}
 }));
 var fpsv=30;try{fpsv=FPS()}catch(e){}
 row(d,"معدل الإطارات (فورًا)",selBox([[20,"20"],[24,"24"],[25,"25"],[30,"30"],[50,"50"],[60,"60"]],fpsv,function(v){
  try{localStorage.montage_fps=v;toast("معدل الإطارات "+v+" — للمعاينة والتصدير")}catch(e){}
 }));
 var dd=5;try{dd=S.defDur||5}catch(e){}
 row(d,"مدة العنصر الجديد (فورًا)",numBox(dd,function(v){
  try{S.defDur=Math.max(.1,+v||5);toast("المدة الافتراضية "+S.defDur+" ثانية")}catch(e){}
 },.1,120,.1));
 var pq=".5";try{pq=localStorage.getItem("goby_pq")||String(S.q||.5)}catch(e){}
 row(d,"جودة المعاينة",selBox([[1,"كاملة"],[.5,"نصف"],[.25,"ربع"]],pq,function(v){
  try{if(window.pqSet)pqSet(+v,true);else{localStorage.setItem("goby_pq",v);localStorage.setItem("goby_pq_manual","1")}}catch(e){}
 }));
 note(d,"لو الجهاز بطيء البرنامج بينزل الجودة لوحده؛ الاختيار اليدوي هنا بيتغلب على التلقائي.");
}

/* ===== التسجيل ===== */
function renderRec(){
 var d=card("التسجيل","","");
 note(d,"مفيش تسجيل شاشة ولا مايك جوّه البرنامج، ومش هنحط زرار بيعمل حاجة وهمية. اللي موجود فعلًا:\n• استيراد فيديو/صوت جاهز من جهازك.\n• تعليق صوتي من أدوات الصوت بتاعتك (VoiceStudio / نطق / صوت مصر) بيتسحب على المسار الصوتي.\n• استيراد ترجمة SRT جاهزة من المكتبة.","#ffd166");
 row(d,"استيراد ملفات",sbtn("+ ملفات",function(){try{document.getElementById("file").click()}catch(e){}}));
}

/* ===== الترجمة ===== */
function renderCap(){
 var pr={};try{pr=window.SRTX?SRTX.prefs():{}}catch(e){}
 var d=card("الترجمة (SRT)","","الترجمة بتتبني من نصوص التايم لاين، والقيم دي محفوظة وبتتطبق وقت التصدير.");
 row(d,"أقصى حروف في السطر",numBox(pr.wrap||42,function(v){
  try{var p=SRTX.prefs();p.wrap=Math.max(10,Math.min(80,+v||42));SRTX.save(p);toast("أقصى حروف "+p.wrap)}catch(e){}
 },10,80,1));
 row(d,"إزاحة التوقيت (ثانية)",numBox(pr.offset||0,function(v){
  try{var p=SRTX.prefs();p.offset=+v||0;SRTX.save(p);toast("إزاحة "+p.offset+"ث")}catch(e){}
 },-10,10,.1));
 row(d,"",sbtn("صدّر SRT دلوقتي",function(){try{SRTX.exportNow()}catch(e){toast("تعذّر التصدير")}},1));
}

/* ===== التصدير ===== */
function renderExp(){
 var d=card("الترميز والجودة","","الإعدادات دي بتتدخل في ملف التصدير نفسه، مش في المعاينة.");
 var vc="avc";try{vc=S.vcodec||"avc"}catch(e){}
 row(d,"الترميز",selBox([["avc","H.264 (AVC)"],["hevc","H.265 (HEVC)"],["av1","AV1"]],vc,function(v){
  try{S.vcodec=v;toast("الترميز "+((window.VC_NAMES&&VC_NAMES[v])||v))}catch(e){}
 }));
 var qb=1;try{qb=+(window.QBR||1)}catch(e){}
 row(d,"جودة الصورة (مضاعف البِت ريت)",selBox([[0.6,"موفّر — 60%"],[1,"عادي — 100%"],[1.5,"عالي — 150%"],[2,"أقصى — 200%"]],qb,function(v){
  try{window.QBR=+v;localStorage.setItem("goby_qbr",v);toast("جودة التصدير "+Math.round(+v*100)+"%")}catch(e){}
 }));
 var br=6e6;try{br=(S.w*S.h>1.5e6?10e6:6e6)*qb}catch(e){}
 kv(d,"أقصى بِت ريت للفيديو",Math.round(br/1e6*10)/10+" ميجابت/ث");
 var fp=30;try{fp=FPS()}catch(e){}
 kv(d,"معدل الإطارات",fp+" fps");
 note(d,"مسار العتاد (هاردوير) بيتظبط من تاب «الأداء». لو الجهاز مش بيدعم الترميز المختار، البرنامج بيقولك وبيصدّر بـH.264.");
}

/* ===== الأداء: GPU / RAM / قرص العمل ===== */
function renderPerf(){
 var g=card("كرت الشاشة (GPU)","","الأرقام دي مقروءة من الجهاز دلوقتي، مش مكتوبة.");
 var gBox=document.createElement("div");g.appendChild(gBox);
 note(gBox,"بيتحقق من الجهاز…");
 var mode="auto";try{mode=PERF.gpuMode()}catch(e){}
 row(g,"مسار ترميز التصدير",selBox([["auto","تلقائي — البرنامج يختار"],["max","أقصى تسريع عتاد"],["off","برمجي فقط"]],mode,function(v){
  try{PERF.setGpu(v);toast(v==="max"?"التصدير هيطلب عتاد":v==="off"?"التصدير برمجي":"التصدير تلقائي")}catch(e){}
 }));
 /* بروكسي المعاينة: نسخة فيديو خفيفة وقت التشغيل بس. مكانه هنا لأن المستخدم لازم
    يلاقيه من غير ما يدوّر في مكتبة الوسائط، والتصدير مايتأثرش بيه أبدًا. */
 row(g,"بروكسي المعاينة وقت التشغيل",(function(){
  var on=true;try{on=!(window.PXY&&PXY.auto===false)}catch(e){}
  var b=sbtn(on?"مفتوح":"مقفول",function(){
   on=!on;try{if(window.PXY)PXY.setAuto(on)}catch(e){}
   b.textContent=on?"مفتوح":"مقفول";b.classList.toggle("on",on);
   try{toast(on?"بروكسي المعاينة شغال — وقت التشغيل بس":"بروكسي المعاينة مقفول — المعاينة بالأصل")}catch(e){}
  },false);
  b.classList.toggle("on",on);return b})());
 note(g,"البروكسي نسخة فيديو خفيفة (عرض 480) بتستخدم وقت التشغيل بس. أول ما التشغيل يقف المعاينة ترجع للأصل في نفس الفريم، والتصدير بيستخدم الأصلي دايماً.");
 try{PERF.probeGPU().then(function(o){
  gBox.innerHTML="";
  kv(gBox,"كرت الشاشة",o.renderer||"مش مقروء");
  if(o.devices&&o.devices.length)kv(gBox,"اسم الكرت من النظام",o.devices[0].deviceString||o.devices[0].vendorId||"—");
  kv(gBox,"فك الفيديو بالعتاد",(o.feature&&o.feature.video_decode)?o.feature.video_decode:(o.dec==="ok"?"مدعوم (فحص WebCodecs)":o.dec==="no"?"غير مدعوم — فك برمجي":"مش متاح الفحص"));
  kv(gBox,"ترميز الفيديو بالعتاد",(o.feature&&o.feature.video_encode)?o.feature.video_encode:(o.encTest==="ok"?"مدعوم (فحص WebCodecs)":o.encTest==="no"?"غير مدعوم — ترميز برمجي":"مش متاح الفحص"));
  if(o.last)kv(gBox,"آخر تصدير استخدم",(o.last.hw?"عتاد":"برمجي")+" · "+(o.last.codec||"")+" · "+Math.round(o.last.secs||0)+"ث");
  else kv(gBox,"آخر تصدير استخدم","مفيش تصدير في الجلسة دي");
  var hwOK=(o.feature&&o.feature.video_encode==="enabled")||o.encTest==="ok";
  if(!hwOK)note(gBox,"الجهاز ده مش بيعرض ترميز فيديو بالعتاد. لو اخترت «أقصى تسريع عتاد» هنا، التصدير هيقع على مسار برمجي — الأرقام فوق من الفحص الحقيقي للجهاز.","#ffd166");
 }).catch(function(e){gBox.innerHTML="";note(gBox,"تعذّر قراءة كرت الشاشة: "+String(e&&e.message||e),"#ffd166")});}catch(e){}

 var m=card("الذاكرة (RAM)","","البرنامج بيلتزم بالحد ده: لما الذاكرة تقرب منه بينزّل جودة المعاينة لوحده، ولما يوصله بيوقف المعاينة بدل ما يقفل.");
 var mBox=document.createElement("div");m.appendChild(mBox);
 var lim=1024;try{lim=PERF.ramLimit()}catch(e){}
 row(m,"حد التطبيق (م.ب)",numBox(lim,function(v){
  /* الرقم بيتحفظ على القرص. لو اترفض (أقل من الحد الأدنى أو أكبر من ذاكرة
     الجهاز) بنقول السبب وبنسيب القيمة القديمة زي ما هي — مفيش تغيير صامت. */
  var r=null;try{r=PERF.setRam(v)}catch(e){r={ok:false,reason:String(e&&e.message||e)}}
  if(r&&r.ok===false)toast("مرفوض: "+(r.reason||"قيمة غير صالحة")+" — الحد لسه "+PERF.ramLimit()+" م.ب");
  else toast("حد الذاكرة "+PERF.ramLimit()+" م.ب — اتحفظ");
  render();
 },128,null,1));
 var rec=1024,auto=true;try{rec=PERF.recommend();auto=PERF.isAuto()}catch(e){}
 kv(m,"الموصى به لجهازك",rec+" م.ب (35% من ذاكرة الجهاز)");
 kv(m,"النمط",auto?"تلقائي — بيتبع ذاكرة الجهاز":"يدوي — الرقم اللي كتبته");
 kv(m,"محفوظ في","perf-settings.json في مجلد بيانات البرنامج — بيفضل بعد القفل والفتح");
 row(m,"",sbtn("رجّع الموصى به",function(){
  try{PERF.setRam(0);toast("رجعت لحد الموصى به: "+PERF.ramLimit()+" م.ب");render()}catch(e){}
 }));
 note(m,"الرقم الافتراضي بيتحسب من ذاكرة الجهاز نفسه: 35% منها، وبين 512 و2048 م.ب. أي رقم تكتبه بيتحفظ على جهازك ويفضل بعد ما تقفل البرنامج وتفتحه. لو الرقم مرفوض، البرنامج بيقولك ليه وبيسيب الحد القديم — مش بيغيّره من وراك.");
 function paintMem(){
  try{
   /* PERF.heap() بيرجع رقم بالبايت، مش كائن — السطر القديم كان بيعرض "undefined".
      المصدر الصح هو PERF.state() اللي فيه المستخدم والحد والحالة مع بعض. */
   var st=PERF.state()||{},lm=st.limit||PERF.ramLimit(),used=(st.mem&&+st.mem.used)||0,lv=st.level||0;
   mBox.innerHTML="";
   kv(mBox,"المستخدم الآن",used.toFixed(1)+" م.ب من "+lm+" م.ب");
   mBox.appendChild(bar(Math.round(used/Math.max(1,lm)*100),used>lm?"#ff6b6b":used>lm*.85?"#ffd166":"#34d399"));
   var dv=st.mem||{};
   if(dv.sys&&dv.total)kv(mBox,"ذاكرة الجهاز",dv.free+" م.ب متاحة من "+dv.total+" م.ب");
   kv(mBox,"الحالة",lv===0?"طبيعي":lv===1?"نزّلت جودة المعاينة":"وقفت المعاينة — الحد وصل");
   if(window.__lastExport&&window.__lastExport.bytes)kv(mBox,"آخر تصدير",Math.round(window.__lastExport.bytes/1048576*10)/10+" م.ب · "+(window.__lastExport.frames||0)+" فريم");
  }catch(e){}
 }
 try{PERF.probeMem().then(paintMem).catch(paintMem)}catch(e){}
 paintMem();
 liveT=setInterval(function(){try{if(!document.body.contains(mBox)){clearLive();return}paintMem()}catch(e){}},2000);

 var s=card("قرص العمل المؤقت (Scratch)","","مجلد من اختيارك بيتكتب فيه نسخة احتياطية للمشروع، وبيتمسح الأقدم لوحده لما يوصل للمساحة المحجوزة.");
 var sBox=document.createElement("div");s.appendChild(sBox);
 function paintScr(){
  try{PERF.probeScratch().then(function(o){
   sBox.innerHTML="";
   if(!o.native){note(sBox,"نسخة المتصفح ملهاش وصول لمجلدات على القرص، فقرص العمل مش متاح هنا. النسخ الاحتياطي شغال في ملفات المشروع على الجهاز نفسه.","#ffd166");return}
   kv(sBox,"المجلد",o.dir||"مفيش مجلد مختار");
   if(o.dir){
    kv(sBox,"نسخ محفوظة",(o.files|0)+" ملف · "+(Math.round((o.bytes|0)/1048576*10)/10)+" م.ب");
    if(o.total)kv(sBox,"مساحة القرص",o.free+" م.ب متاحة من "+o.total+" م.ب");
    if(o.err)kv(sBox,"خطأ",o.err);
   }
  }).catch(function(e){sBox.innerHTML="";note(sBox,"تعذّر قراءة المجلد: "+String(e&&e.message||e),"#ffd166")})}catch(e){}
 }
 paintScr();
 row(s,"",sbtn("اختار مجلد",function(){try{PERF.pickScratch().then(function(r){paintScr();toast(r&&r.dir?"قرص العمل: "+r.dir:"مفيش تغيير")})}catch(e){}}));
 var rsv=512;try{rsv=PERF.reserve()}catch(e){}
 row(s,"المساحة المحجوزة (م.ب)",numBox(rsv,function(v){
  var r=null;try{r=PERF.setReserve(v)}catch(e){r={ok:false,reason:String(e&&e.message||e)}}
  if(r&&r.ok===false)toast("مرفوض: "+(r.reason||"قيمة غير صالحة")+" — المحجوز لسه "+PERF.reserve()+" م.ب");
  else toast("محجوز "+PERF.reserve()+" م.ب — اتحفظ");
  render();
 },64,null,1));
 row(s,"",sbtn("نسخة احتياطية دلوقتي",function(){try{PERF.backupNow().then(function(r){paintScr();toast(r&&r.ok?"اتكتبت نسخة في قرص العمل":"مفيش قرص عمل متاح")})}catch(e){}}));
 row(s,"",sbtn("امسح نسخي من المجلد",function(){try{PERF.purgeScratch().then(function(){paintScr();toast("اتمسحت")})}catch(e){}}));
}

/* ===== التخزين ===== */
function renderStore(){
 var d=card("مساحة التخزين","","أرقام حقيقية من المتصفح عن مساحة مشاريعك وملفاتك.");
 var b=document.createElement("div");d.appendChild(b);
 note(b,"بيتحسب…");
 try{
  navigator.storage.estimate().then(function(e){
   b.innerHTML="";
   kv(b,"مستخدم",Math.round(e.usage/1048576)+" م.ب");
   kv(b,"متاح للتطبيق",Math.round(e.quota/1048576)+" م.ب");
   b.appendChild(bar(Math.round(e.usage/Math.max(1,e.quota)*100)));
  }).catch(function(){b.innerHTML="";note(b,"المتصفح مش بيسمح بقياس المساحة هنا.","#ffd166")});
 }catch(e){b.innerHTML="";note(b,"المتصفح مش بيسمح بقياس المساحة هنا.","#ffd166")}
}

/* ===== المشاركة ===== */
function renderShare(){
 var d=card("المشاركة","","");
 note(d,"النسخة دي مش بترفع على يوتيوب ولا سيرفر ولا شبكة اجتماعية، ومش هنحط زرار نشر بيوهمك بغير كده.\nاللي بيشتغل فعلًا: تصدير الملف على جهازك ثم ترفعه بنفسك، أو تفتح مجلد التصدير من البرنامج.","#ffd166");
}

/* ===== التحديثات ===== */
function renderUpd(){
 var v="—";try{v=window.BUILD_VERSION||window.VERSION||"—"}catch(e){}
 var d=card("التحديثات","","التحديث بيتجاب من صفحة إصدارات GitHub، والبرنامج بيقولك إن في نسخة جديدة وتشغّلها بنفسك.");
 kv(d,"النسخة الحالية",v);
 kv(d,"المصدر","GitHub releases");
 var n=null;try{n=window.montageNative}catch(e){}
 row(d,"",sbtn("اتأكد من التحديث",function(){
  try{if(n&&n.update){n.update.check();toast("بيتحقق من التحديثات…")}else toast("نسخة المتصفح بتتحدّث لوحدها من السيرفر")}catch(e){}
 },1));
 if(n&&n.update)row(d,"",sbtn("شغّل النسخة الجديدة بعد التنزيل",function(){try{n.update.restart()}catch(e){}}));

 var el2=card("سجل الأخطاء","","أي خطأ يحصل جوه البرنامج بيتسجل هنا بالرسالة والستاك والنسخة. نزّله وابعته لو حصلت مشكلة.");
 try{
  var cnt=(window.ERRLOG&&ERRLOG.count())||0;
  var row2=document.createElement("div");row2.className="st-row";
  var t2=document.createElement("span");t2.textContent=cnt?("فيه "+cnt+" خطأ مسجل"):"مفيش أخطاء مسجلة";
  row2.appendChild(t2);
  var b1=document.createElement("button");b1.className="st-btn";b1.textContent="نزّل السجل";b1.disabled=!cnt;
  b1.onclick=function(){try{ERRLOG.download()?toast("السجل اتنزّل"):toast("مش قادر أنزّل السجل")}catch(e){}};
  var b2=document.createElement("button");b2.className="st-btn";b2.textContent="امسح السجل";b2.disabled=!cnt;
  b2.onclick=function(){try{ERRLOG.clear();render()}catch(e){}};
  row2.appendChild(b1);row2.appendChild(b2);
  el2.appendChild(row2);
  if(cnt){
   var pre=document.createElement("pre");pre.style.cssText="max-height:180px;overflow:auto;font-size:11px;direction:ltr;text-align:left;white-space:pre-wrap;background:#0b0e14;padding:8px;border-radius:8px";
   pre.textContent=ERRLOG.text().slice(-3000);el2.appendChild(pre);
  }
  d.appendChild(el2);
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
   /* زرار الإعدادات في الشريط العلوي + Ctrl+, زي Camtasia */
   var sb=document.getElementById("bSet");
   if(sb)sb.onclick=function(){open()};
   if(!window.__setKeyOn){
    window.__setKeyOn=1;
    addEventListener("keydown",function(e){
     try{if((e.ctrlKey||e.metaKey)&&(e.key===","||e.code==="Comma")){e.preventDefault();open()}}catch(_e){}
    },true);
   }
  }catch(e){}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(boot,200)});
 else setTimeout(boot,200);
 setTimeout(boot,1200);
})();
function renderAsst(){
 var vis=true;try{vis=localStorage.getItem("goby.asst.vis")!=="0"}catch(e){}
 var ico=true;try{ico=localStorage.getItem("goby.asst.icon")!=="0"}catch(e){}
 var c1=card("المساعد","","أيقونة المساعد في الشريط العلوي، ونافذته. الاتنين بيتحفظوا ويفضلوا زي ما هما بعد ما تقفل البرنامج وتفتحه.");
 row(c1,"أيقونة المساعد",selBox([["1","ظاهرة"],["0","مخفية"]],ico?"1":"0",function(v){
  try{window.asstIcon(v==="1")}catch(e){}
 }));
 row(c1,"نافذة المساعد",selBox([["1","مفتوحة"],["0","مقفولة"]],vis?"1":"0",function(v){
  try{window.asstShow(v==="1")}catch(e){}
 }));
 var L=[];try{L=(window.ASSTCMD&&ASSTCMD.list())||[]}catch(e){}
 var c2=card("قاموس الأوامر","","كل أمر معروض هنا بينفّذ فعلاً — القايمة بتتولّد من نفس قواعد التنفيذ، مش قايمة مكتوبة بإيد.");
 var inp=document.createElement("input");inp.className="sin";inp.placeholder="دوّر على أمر…";inp.style.width="100%";c2.appendChild(inp);
 var list=document.createElement("div");c2.appendChild(list);
 var cnt=document.createElement("p");cnt.className="pre";c2.appendChild(cnt);
 function paint(){
  list.innerHTML="";var q=inp.value.trim(),n=0;
  L.forEach(function(x){
   if(q&&x.ex.indexOf(q)<0&&!(x.ar||[]).some(function(a){return a.indexOf(q)>=0}))return;
   n++;
   var r=document.createElement("div");r.className="st-row";
   var sp=document.createElement("span");sp.textContent=x.ex+"  ·  "+x.kind+"  ·  "+x.src;
   r.appendChild(sp);list.appendChild(r);
  });
  cnt.textContent=n+" أمر من "+L.length;
 }
 inp.oninput=paint;paint();
}
})();
