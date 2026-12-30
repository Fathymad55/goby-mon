/* ==========================================================
   fxall.js — مكتبة المؤثرات الموحّدة (v0.97.3)
   بتجمع مصادر المؤثرات اللي كانت متفرقة (فلاتر الصورة FILT +
   تأثيرات العناصر EFX) في مكتبة واحدة بفئات وبحث ومفضلة، وتطبيق
   مباشر على العنصر المحدد. المصدر واحد لكل أداة: مفيش نسخة تانية
   من نفس التأثير، العنصر بيشاور على المحرك الأصلي.
   كود أصلي بتاعنا.
   ========================================================== */
(function(){
"use strict";
if(!window.SECT||window.FXALL)return;

var CATCOL={color:"ألوان ودرجة",mono:"أبيض وأسود",tone:"إضاءة",blur:"ضبابية",light:"ضوء وظل",dist:"تشويه",move:"حركة وأثر"};
if(window.SECTCAT)for(var c in CATCOL)if(!SECTCAT[c])SECTCAT[c]=CATCOL[c];

var items=[];
/* فلاتر الصورة: مفتاحها في FILT */
try{
 for(var k in FILT){
  if(k==="none")continue;
  var cat="color";
  if(["bw","sepia","noir"].indexOf(k)>=0)cat="mono";
  else if(["cine","bright","dark","fade","pastel","dream"].indexOf(k)>=0)cat="tone";
  else if(["blurS","blurL"].indexOf(k)>=0)cat="blur";
  items.push({k:"f_"+k,n:FILT[k][0],c:cat,kind:"filt",src:k});
 }
}catch(e){}
/* تأثيرات العناصر: مفتاحها في EFX.SPEC */
try{
 var spec=window.EFX&&EFX.SPEC;
 if(spec)for(var e in spec){
  var cat2="dist";
  if(e==="glow"||e==="shadow")cat2="light";
  else if(e==="trail")cat2="move";
  else if(e==="mirror")cat2="dist";
  items.push({k:"e_"+e,n:spec[e].n,c:cat2,kind:"efx",src:e});
 }
}catch(e){}
items.push({k:"f_none",n:"بدون فلتر",c:"color",kind:"filt",src:"none"});
window.SECT.afx=items;
window.FXALL={items:items};

/* ---------- صور مصغرة ---------- */
function base(x,s){
 x.fillStyle="#171b2a";x.fillRect(0,0,s,s);
 var g=x.createLinearGradient(0,0,s,s);g.addColorStop(0,"#ffb04a");g.addColorStop(1,"#ff5d8f");
 x.fillStyle=g;x.beginPath();x.arc(s*.42,s*.5,s*.24,0,7);x.fill();
 x.fillStyle="#7dd3fc";x.fillRect(s*.62,s*.3,s*.2,s*.4);
}
function thumbFilt(src){
 var k=document.createElement("canvas");k.width=k.height=96;
 var x=k.getContext("2d");
 try{x.filter=FILT[src][1]}catch(e){}
 base(x,96);
 x.filter="none";
 return k;
}
function thumbEfx(e){
 var k=document.createElement("canvas");k.width=k.height=96;
 var x=k.getContext("2d"),s=96;
 try{
  if(e==="glow"){base(x,s);x.save();x.globalCompositeOperation="lighter";x.filter="blur(6px) brightness(1.3)";base(x,s);x.restore()}
  else if(e==="shadow"){base(x,s);x.save();x.globalAlpha=.5;x.filter="blur(4px)";x.fillStyle="#000";x.beginPath();x.arc(s*.5,s*.58,s*.24,0,7);x.fill();x.restore();base(x,s)}
  else if(e==="mirror"){base(x,s);x.save();x.globalAlpha=.45;x.translate(0,s*.8);x.scale(1,-1);x.translate(0,-s*.8);base(x,s);x.restore()}
  else if(e==="trail"){for(var i=3;i>=0;i--){x.save();x.globalAlpha=i?.28:1;x.translate(-i*7,0);base(x,s);x.restore()}}
  else if(e==="glitch"){base(x,s);for(var j=0;j<5;j++){var y=Math.floor((j*17)%s);x.drawImage(k,0,y,s,5,(j%2?5:-5),y)}}
  else if(e==="wave"){var t=document.createElement("canvas");t.width=t.height=s;base(t.getContext("2d"),s);for(var yy=0;yy<s;yy+=3){x.drawImage(t,0,yy,s,3,Math.sin(yy/s*9)*4,yy,s,3)}}
  else base(x,s);
 }catch(err){base(x,s)}
 return k;
}

/* ---------- التطبيق ---------- */
function need(){
 var c=null;try{c=sel()}catch(e){}
 if(!c){toast("اختار عنصر في التايم لاين الأول");return null}
 if(c.type==="audio"||c.type==="fx"||c.type==="cap"){toast("المؤثرات دي للعناصر المرئية");return null}
 return c;
}
function applyFilt(src){
 var c=need();if(!c)return;
 try{snap()}catch(e){}
 c.filt=src;
 try{insp();req()}catch(e){}
 toast(src==="none"?"اتشال الفلتر":("فلتر: "+FILT[src][0]));
}
function applyEfx(e){
 var c=need();if(!c)return;
 var spec=window.EFX&&EFX.SPEC&&EFX.SPEC[e];
 if(!spec)return toast("التأثير ده مش متاح");
 try{snap()}catch(e){}
 c.p=c.p||{};
 c.p.efx=c.p.efx||{};
 var on=c.p.efx[e]&&c.p.efx[e].on;
 if(on){c.p.efx[e].on=false;toast("اتقفل: "+spec.n)}
 else{c.p.efx[e]=Object.assign({},spec.d,{on:true});toast("اتفعّل: "+spec.n)}
 try{insp();req()}catch(e){}
}

/* ---------- بناء الشبكة ---------- */
function build(){
 var t="";try{t=tab}catch(e){}
 if(t!=="afx")return;
 var g=document.getElementById("grid");if(!g)return;
 g.innerHTML="";
 items.forEach(function(p){
  var th=p.kind==="filt"?thumbFilt(p.src):thumbEfx(p.src);
  var el=item(p.n,th,function(){
   if(p.kind==="filt")applyFilt(p.src);else applyEfx(p.src);
  });
  g.appendChild(el);
 });
}

/* ---------- التبويب ---------- */
try{
 var addTab=function(after,k,l){
  if(TABS.some(function(x){return x[0]===k}))return;
  var i=TABS.findIndex(function(x){return x[0]===after});
  TABS.splice(i+1,0,[k,l]);
 };
 addTab("fx","afx","تأثيرات");
}catch(e){}

(function(){
 var _bg=buildGrid;
 buildGrid=function(){_bg.apply(this,arguments);try{build()}catch(e){}};
 var _bt=buildTabs;
 buildTabs=function(){
  _bt.apply(this,arguments);
  try{document.querySelectorAll("#tabs button").forEach(function(b){
   var f=TABS.filter(function(x){return x[0]===b.dataset.t})[0];
   if(f)b.title=f[1];
  })}catch(e){}
 };
})();
(function(){
 /* boot كان بيتبنى مرتين (140 مللي و1000 مللي) وكل مرة buildGrid بتعيد بناء كل البلاطات.
    التانية بقت بتبني بس لو التبويبات/البلاطات اتغيرت، ومش وقت تفاعل المستخدم. */
 function sig(){try{return document.querySelectorAll("#tabs button").length+"|"+document.querySelectorAll("#grid .it").length}catch(e){return ""}}
 var last="";
 function boot(force){
  try{
   if(window.__GM_URG&&window.__GM_URG()){ setTimeout(function(){boot(force)},200); return }
   var now=sig();
   if(!force&&now===last)return;
   buildTabs();buildGrid();last=sig();
  }catch(e){}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(function(){boot(true)},140)});
 else setTimeout(function(){boot(true)},140);
 setTimeout(function(){boot(false)},1000);
})();
})();
