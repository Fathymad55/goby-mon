/* ==========================================================
   lib.js — ENP مرحلة 2 (v0.96.8)
   تنظيم المكتبة: فئات لكل تبويب، بحث موحد عربي/إنجليزي، مفضلة،
   أحدث المستخدم، بريسيتات (حفظ/تطبيق/تصدير/استيراد آمن)، وقوائم
   كسولة للتبويبات الكبيرة. كل البيانات محلية في المتصفح، ومفيش
   أي تعديل على سلوك التبويبات الأصلية لما الفلاتر مطفية.
   ========================================================== */
(function(){
"use strict";

var LS="goby.lib.v1";
var LIM={fav:500,recent:24,presets:120};
var LIB={fav:{},recent:[],presets:[],cat:{},mode:"all",q:"",chunk:48,all:[],vis:[],tab:""};
window.LIB=LIB;

/* ---------- سجلات المحرر (const في ملفات تانية، فبنجيبها بحذر) ---------- */
var R_TRANS=null,R_FILT=null,R_SHAPES=null,R_BG=null,R_PALN=null,R_TXT=null,R_SOUNDS=null,R_TANIM=null;
try{R_TRANS=TRANS}catch(e){}
try{R_FILT=FILT}catch(e){}
try{R_SHAPES=SHAPES}catch(e){}
try{R_BG=BG}catch(e){}
try{R_PALN=PALN}catch(e){}
try{R_TXT=TXT}catch(e){}
try{R_SOUNDS=SOUNDS}catch(e){}
try{R_TANIM=TANIM}catch(e){}

var TABN={bg:"خلفيات",text:"نصوص",shape:"أشكال",trans:"انتقالات",filt:"فلاتر",sfx:"أصوات",media:"ميديا"};

/* ---------- أيقونات SVG أصلية (مفيش إيموجي) ---------- */
var I={
 search:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
 star:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 4.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 10.2l5.4-.8z"/></svg>',
 starOn:'<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M12 4.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 10.2l5.4-.8z"/></svg>',
 clock:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="7.5"/><path d="M12 8v4.4l3 1.8"/></svg>',
 sliders:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="17" r="2"/></svg>',
 x:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};

/* ---------- تخزين آمن ---------- */
function load(){
 try{
  var o=JSON.parse(localStorage.getItem(LS)||"{}");
  if(!o||typeof o!=="object")return;
  if(o.fav&&typeof o.fav==="object"){var n=0;for(var k in o.fav){if(o.fav[k]&&n<LIM.fav){LIB.fav[k]=1;n++}}}
  if(Object.prototype.toString.call(o.recent)==="[object Array]")LIB.recent=o.recent.filter(function(x){return typeof x==="string"}).slice(0,LIM.recent);
  if(Object.prototype.toString.call(o.presets)==="[object Array]")LIB.presets=o.presets.map(validPreset).filter(Boolean).slice(0,LIM.presets);
  if(o.cat&&typeof o.cat==="object")for(var t in o.cat)if(typeof o.cat[t]==="string")LIB.cat[t]=o.cat[t];
  if(o.mode==="fav"||o.mode==="recent"||o.mode==="all")LIB.mode=o.mode;
 }catch(e){}
}
function save(){
 try{localStorage.setItem(LS,JSON.stringify({fav:LIB.fav,recent:LIB.recent,presets:LIB.presets,cat:LIB.cat,mode:LIB.mode}))}catch(e){}
}

/* ---------- تطبيع عربي للبحث ---------- */
function norm(s){
 return String(s==null?"":s).toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g,"")
  .replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/ؤ/g,"و").replace(/ئ/g,"ي")
  .replace(/[^\w\u0600-\u06FF]+/g," ").trim();
}

/* ---------- الفئات ---------- */
var CATS={
 trans:[
  ["basic","أساسي",["none","fade"]],
  ["slide","انزلاق",["slideL","slideR","slideU","slideD","glideL","glideR","glideU","slideBounce"]],
  ["zoom","تكبير وبوب",["zoomIn","zoomOut","pop","bounce","dropBounce","zoomSpin","softCut"]],
  ["rot","دوران و3D",["flip","flipV","spin","swing","tiltIn","spiralIn","unfoldV","unfoldH"]],
  ["wipe","مسح وأقنعة",["wipeR","wipeL","wipeD","iris"]],
  ["spec","مؤثرات خاصة",["blur","glitch"]]
 ],
 filt:[
  ["color","ألوان",["warm","cool","vivid","neon","gold","teal","rose","hueA","hueB","hueC","punch"]],
  ["mono","أبيض وأسود وسيبيا",["bw","sepia","noir"]],
  ["tone","إضاءة ودرجة",["cine","bright","dark","fade","pastel","dream"]],
  ["blur","ضبابية",["blurS","blurL"]],
  ["inv","قلب الألوان",["invert"]]
 ],
 bg:[
  ["soft","ناعم",["blobs","aurora","bokeh","waves"]],
  ["geo","هندسي",["grid","rays","stripes","solid"]],
  ["d3","3D",["clay"]],
  ["scene","مشهد",["alley_egy"]]
 ],
 shape:[["all","كل الأشكال",null]],
 text:[["all","كل الأنماط",null]],
 sfx:[["all","كل الأصوات",null]]
};
function catOf(tab,key){
 if(window.SECT&&SECT[tab]){var L=SECT[tab];for(var z=0;z<L.length;z++)if(L[z].k===key)return L[z].c;return "other"}
 var base=String(key||"").split("#")[0];
 var list=CATS[tab];
 if(!list||list.length<2)return "all";
 for(var i=0;i<list.length;i++){var a=list[i][2];if(a&&a.indexOf(base)>=0)return list[i][0]}
 if(tab==="trans"&&R_TRANS&&R_TRANS[base]&&R_TRANS[base].gl!==undefined)return "gl";
 return "other";
}
function catList(tab){
 if(window.SECT&&SECT[tab]){var seen=[],out=[];SECT[tab].forEach(function(pp){if(seen.indexOf(pp.c)<0){seen.push(pp.c);out.push([pp.c,(window.SECTCAT&&SECTCAT[pp.c])||pp.c])}});if(SECT[tab].some(function(pp){return pp.c&&!SECTCAT[pp.c]}))out.push(["other","أخرى"]);return out}
 var list=CATS[tab]||[];
 var out=list.map(function(c){return [c[0],c[1]]});
 if(tab==="trans"&&R_TRANS){
  var hasGL=false;for(var k in R_TRANS)if(k!=="none"&&R_TRANS[k].gl!==undefined){hasGL=true;break}
  if(hasGL)out.push(["gl","انتقالات GL"]);
 }
 if(out.length>1)out.push(["other","أخرى"]);
 return out;
}

/* ---------- خريطة الاسم -> المفتاح ---------- */
function keyMap(tab){
 var m={};
 if(tab==="trans"&&R_TRANS){for(var k in R_TRANS)if(k!=="none")m[R_TRANS[k].n]=k}
 else if(tab==="filt"&&R_FILT){for(var k2 in R_FILT)m[R_FILT[k2][0]]=k2}
 else if(tab==="shape"&&R_SHAPES){for(var k3 in R_SHAPES)m[R_SHAPES[k3]]=k3}
 else if(tab==="text"&&R_TXT){for(var i=0;i<R_TXT.length;i++)m[R_TXT[i][0]]="t"+i}
 else if(tab==="bg"&&R_BG&&R_PALN){
  for(var k4 in R_BG)for(var p=0;p<R_PALN.length;p++)m[R_BG[k4][0]+" "+R_PALN[p]]=k4+"#"+p;
 }
 else if(tab==="sfx"&&R_SOUNDS){for(var k5 in R_SOUNDS)m[R_SOUNDS[k5]]=k5}
 else if(window.SECT&&SECT[tab]){for(var i3=0;i3<SECT[tab].length;i3++)m[SECT[tab][i3].n]=SECT[tab][i3].k}
 return m;
}

/* ---------- أحدث المستخدم ---------- */
function pushRecent(k){
 var i=LIB.recent.indexOf(k);if(i>=0)LIB.recent.splice(i,1);
 LIB.recent.unshift(k);
 if(LIB.recent.length>LIM.recent)LIB.recent.length=LIM.recent;
 save();
}
function isRecent(k){return LIB.recent.indexOf(k)>=0}

/* ---------- البرESET ---------- */
var BUILT=[
 {id:"b1",name:"سينمائي هادي",tab:"filt",key:"cine",filt:"cine",trIn:"fade",trOut:"fade",built:true},
 {id:"b2",name:"بوب سريع",tab:"trans",key:"pop",trIn:"pop",trOut:"pop",built:true},
 {id:"b3",name:"حالم وناعم",tab:"filt",key:"dream",filt:"dream",trIn:"blur",trOut:"fade",built:true},
 {id:"b4",name:"درامي أبيض وأسود",tab:"filt",key:"noir",filt:"noir",trIn:"fade",trOut:"fade",built:true},
 {id:"b5",name:"نيون جليتش",tab:"filt",key:"neon",filt:"neon",trIn:"glitch",trOut:"fade",built:true},
 {id:"b6",name:"ذهبي فخم",tab:"filt",key:"gold",filt:"gold",trIn:"zoomIn",trOut:"fade",built:true},
 {id:"b7",name:"مسح نضيف",tab:"trans",key:"wipeR",trIn:"wipeR",trOut:"wipeL",built:true},
 {id:"b8",name:"قلب 3D",tab:"trans",key:"flip",trIn:"flip",trOut:"spin",built:true}
];
function validPreset(p){
 if(!p||typeof p!=="object")return null;
 var name=String(p.name==null?"":p.name).slice(0,60).replace(/[<>]/g,"").trim();
 if(!name)return null;
 var tab=String(p.tab||"");
 if(!TABN[tab])tab="trans";
 var key=String(p.key||"").slice(0,40);
 var filt=(p.filt&&R_FILT&&R_FILT[p.filt])?String(p.filt):null;
 var trIn=(p.trIn&&R_TRANS&&R_TRANS[p.trIn])?String(p.trIn):null;
 var trOut=(p.trOut&&R_TRANS&&R_TRANS[p.trOut])?String(p.trOut):null;
 if(!filt&&!trIn&&!trOut)return null;
 return {id:String(p.id||("u"+Date.now().toString(36)+Math.random().toString(36).slice(2,6))).slice(0,40),
  name:name,tab:tab,key:key,filt:filt,trIn:trIn,trOut:trOut,ts:+(p.ts||Date.now())};
}

/* ---------- واجهة الشريط ---------- */
var barEl=null,catsEl=null,qEl=null,cntEl=null;
function makeBar(){
 if(barEl)return barEl;
 barEl=document.createElement("div");barEl.id="libBar";
 barEl.innerHTML=
  '<div class="lb-r1">'+
   '<span class="lb-ic">'+I.search+'</span>'+
   '<input id="libQ" class="lb-q" type="search" placeholder="ابحث في المكتبة (عربي أو إنجليزي)">'+
   '<button id="libFav" class="lb-b" title="المفضلة فقط">'+I.star+'</button>'+
   '<button id="libRec" class="lb-b" title="أحدث المستخدم">'+I.clock+'</button>'+
   '<button id="libPre" class="lb-b lb-pre" title="البريسيتات">'+I.sliders+'</button>'+
  '</div>'+
  '<div class="lb-r2"><div id="libCats" class="lb-cats"></div><span id="libCnt" class="lb-cnt"></span></div>';
 qEl=barEl.querySelector("#libQ");catsEl=barEl.querySelector("#libCats");cntEl=barEl.querySelector("#libCnt");
 qEl.value=LIB.q;
 qEl.oninput=function(){LIB.q=this.value;render()};
 barEl.querySelector("#libFav").onclick=function(){LIB.mode=(LIB.mode==="fav")?"all":"fav";save();paintMode();render()};
 barEl.querySelector("#libRec").onclick=function(){LIB.mode=(LIB.mode==="recent")?"all":"recent";save();paintMode();render()};
 barEl.querySelector("#libPre").onclick=openPresets;
 paintMode();
 return barEl;
}
function paintMode(){
 if(!barEl)return;
 var f=barEl.querySelector("#libFav"),r=barEl.querySelector("#libRec");
 f.classList.toggle("on",LIB.mode==="fav");r.classList.toggle("on",LIB.mode==="recent");
 f.innerHTML=LIB.mode==="fav"?I.starOn:I.star;
}
function buildCats(tab){
 if(!catsEl)return;
 var list=catList(tab);
 catsEl.innerHTML="";
 if(list.length<2){catsEl.style.display="none";return}
 catsEl.style.display="flex";
 var cur=LIB.cat[tab]||"all";
 var all=document.createElement("button");all.className="lb-chip"+(cur==="all"?" on":"");all.textContent="الكل";
 all.onclick=function(){LIB.cat[tab]="all";save();render();buildCats(tab)};
 catsEl.appendChild(all);
 list.forEach(function(c){
  var b=document.createElement("button");b.className="lb-chip"+(cur===c[0]?" on":"");
  b.textContent=c[1];
  b.onclick=function(){LIB.cat[tab]=c[0];save();render();buildCats(tab);
   try{b.scrollIntoView({inline:"center",block:"nearest"})}catch(e){}};
  catsEl.appendChild(b);
 });
}

/* ---------- عرض ---------- */
var rendered=0;
function render(){
 var g=document.getElementById("grid");if(!g)return;
 var q=norm(LIB.q),mode=LIB.mode,cat=LIB.cat[LIB.tab]||"all",tab=LIB.tab;
 var vis=LIB.all.filter(function(it){
  if(mode==="fav"&&!LIB.fav[tab+"|"+it.key])return false;
  if(mode==="recent"&&!isRecent(tab+"|"+it.key))return false;
  if(cat!=="all"&&it.cat!==cat)return false;
  if(q&&it.t.indexOf(q)<0)return false;
  return true;
 });
 if(mode==="recent")vis.sort(function(a,b){return LIB.recent.indexOf(tab+"|"+a.key)-LIB.recent.indexOf(tab+"|"+b.key)});
 LIB.vis=vis;rendered=0;
 /* تاب مفيهوش عناصر مكتبة أصلًا (فورم زي موشن/قرآن/سبورة/ترجمة) مش لازم يبان فوقه
    شريط بحث و«0 عنصر» وفلتر مفضلة — الشريط ده كان بيوهم إن التاب ناقص وهو سليم. */
 var hasLib=LIB.all.length>0&&LIB.tab===tab;
 g.innerHTML="";
 var bar=makeBar();
 bar.style.display=hasLib?"":"none";
 g.appendChild(bar);
 more();
 if(!vis.length&&q&&hasLib)crossHint(g,q);
}
function more(){
 var g=document.getElementById("grid");if(!g)return;
 var old=g.querySelector("#libMore");if(old)old.remove();
 var end=Math.min(rendered+LIB.chunk,LIB.vis.length);
 for(var i=rendered;i<end;i++){var _el=LIB.vis[i].el;g.appendChild(_el);
  /* البلاطة المؤجّلة بترسم مصغّرها أول مرة تظهر في الشبكة بس */
  try{if(window.__drawLazyTile)window.__drawLazyTile(_el)}catch(e){}}
 rendered=end;
 var left=LIB.vis.length-end;
 if(left>0){
  var b=document.createElement("button");b.id="libMore";b.className="lb-more";
  b.textContent="عرض المزيد ("+left+" فاضل)";b.onclick=more;g.appendChild(b);
 }
 if(!LIB.vis.length&&!(qEl&&norm(qEl.value))&&LIB.all.length){
  var d=document.createElement("div");d.className="lb-empty";d.textContent="مفيش عناصر في الفلتر ده";g.appendChild(d);
 }
 cntEl&&(cntEl.textContent=(LIB.vis.length===LIB.all.length?LIB.all.length+" عنصر":LIB.vis.length+" من "+LIB.all.length));
}
function crossHint(g,q){
 var hits=cross(q);
 if(!hits.length)return;
 var box=document.createElement("div");box.className="lb-cross";
 var h=document.createElement("b");h.textContent="نتائج في تبويبات تانية:";box.appendChild(h);
 hits.forEach(function(x){
  var b=document.createElement("button");b.className="lb-crossrow";
  b.textContent=x.label+" — "+(TABN[x.t]||x.t);
  b.onclick=function(){goTab(x.t,x.label)};
  box.appendChild(b);
 });
 g.appendChild(box);
}
function cross(q){
 var out=[];
 function push(t,label,key){if(norm(label+" "+key).indexOf(q)>=0)out.push({t:t,label:label,key:key})}
 if(R_TRANS)for(var k in R_TRANS)if(k!=="none")push("trans",R_TRANS[k].n,k);
 if(R_FILT)for(var k2 in R_FILT)push("filt",R_FILT[k2][0],k2);
 if(R_SHAPES)for(var k3 in R_SHAPES)push("shape",R_SHAPES[k3],k3);
 if(R_BG)for(var k4 in R_BG)push("bg",R_BG[k4][0],k4);
 if(R_SOUNDS)for(var k5 in R_SOUNDS)push("sfx",R_SOUNDS[k5],k5);
 return out.slice(0,10);
}
function goTab(t,label){
 try{tab=t;buildTabs();LIB.q="";LIB.mode="all";LIB.cat[t]="all";buildGrid();
  if(qEl)qEl.value="";
  toast&&toast("روحنا لتبويب "+(TABN[t]||t)+" — دور على «"+label+"»");
 }catch(e){}
}

/* ---------- الرسم فوق كل تبويب ---------- */
var UNIFORM={trans:1,filt:1,shape:1,text:1,bg:1,sfx:1,flags:1,icons:1,af:1,lk:1,an:1,afx:1};
LIB.organize=function(){
 var g=document.getElementById("grid");if(!g)return;
 var t="";try{t=tab}catch(e){}
 LIB.tab=t;
 if(!UNIFORM[t])return;
 var km=keyMap(t),items=[];
 Array.prototype.slice.call(g.children).forEach(function(el){
  if(!el.classList||!el.classList.contains("it"))return;
  /* الاسم في بلاطة المكتبة جوه <span>، وآخر عنصر في البلاطة هو زر النجمة.
     الكود كان بياخد آخر عنصر فكان بيفهرس كل البلاطات باسم "★"، وبالتالي
     البحث والتصنيفات والمفضلة كانوا كلهم على نفس المفتاح. */
  var sp=el.querySelector("span")||el.lastElementChild;
  var label=sp&&sp.textContent?String(sp.textContent).trim():"";
  var key=km[label]||label;
  items.push({el:el,label:label,key:key,cat:catOf(t,key),t:norm(label+" "+key)});
 });
 LIB.all=items;
 items.forEach(function(it){
  var k=t+"|"+it.key,b=document.createElement("button");
  b.type="button";b.className="lb-star"+(LIB.fav[k]?" on":"");
  b.innerHTML=LIB.fav[k]?I.starOn:I.star;
  b.onclick=function(e){
   e.stopPropagation();e.preventDefault();
   if(LIB.fav[k])delete LIB.fav[k];else LIB.fav[k]=1;
   save();b.classList.toggle("on",!!LIB.fav[k]);b.innerHTML=LIB.fav[k]?I.starOn:I.star;
   if(LIB.mode==="fav")render();
  };
  it.el.appendChild(b);
 });
 buildCats(t);
 render();
};

/* ---------- بريسيتات ---------- */
var preEl=null;
function openPresets(){
 if(preEl){preEl.remove();preEl=null;return}
 preEl=document.createElement("div");preEl.id="libPrePanel";preEl.className="modal";
 var list=BUILT.concat(LIB.presets);
 var html='<div class="lp-h"><b>البريسيتات</b><span class="sp"></span><button id="lpClose" class="lp-x" title="قفل">'+I.x+'</button></div>'+
  '<div class="lp-b"><div class="lp-save"><input id="lpName" class="lp-in" placeholder="اسم البريسيت الجديد" maxlength="60">'+
  '<button id="lpAdd" class="lp-btn pri">حفظ من العنصر المحدد</button></div>'+
  '<div class="lp-note">البريسيت بياخد الفلتر وحركة الدخول والخروج من العنصر المحدد، وبيتطبق على أي عنصر تاني.</div>'+
  '<div id="lpList" class="lp-list"></div>'+
  '<div class="lp-f"><button id="lpExp" class="lp-btn">تصدير ملف</button><button id="lpImp" class="lp-btn">استيراد ملف</button><input id="lpFile" type="file" accept="application/json,.json" style="display:none"></div>'+
  '<div class="lp-note">الاستيراد بيتحقق من كل بريسيت قبل ما يتحفظ: مفيش أكواد، مفيش مفاتيح غريبة، والحد 120 بريسيت.</div></div>';
 preEl.innerHTML=html;
 document.body.appendChild(preEl);
 var lp=preEl.querySelector("#lpList");
 function paintList(){
  lp.innerHTML="";
  if(!list.length){lp.innerHTML='<div class="lp-note">لسه مفيش بريسيتات محفوظة.</div>';return}
  list.forEach(function(p){
   var row=document.createElement("div");row.className="lp-row";
   var n=document.createElement("b");n.textContent=p.name;row.appendChild(n);
   var d=document.createElement("span");d.className="lp-tag";
   d.textContent=[p.filt?("فلتر: "+((R_FILT&&R_FILT[p.filt])?R_FILT[p.filt][0]:p.filt)):"",p.trIn?("دخول: "+((R_TRANS&&R_TRANS[p.trIn])?R_TRANS[p.trIn].n:p.trIn)):"",p.trOut?("خروج: "+((R_TRANS&&R_TRANS[p.trOut])?R_TRANS[p.trOut].n:p.trOut)):""].filter(Boolean).join(" · ");
   row.appendChild(d);
   var ap=document.createElement("button");ap.className="lp-btn pri";ap.textContent="تطبيق";ap.onclick=function(){applyPreset(p)};
   row.appendChild(ap);
   if(!p.built){
    var del=document.createElement("button");del.className="lp-btn";del.textContent="حذف";
    del.onclick=function(){LIB.presets=LIB.presets.filter(function(x){return x.id!==p.id});save();
     list=BUILT.concat(LIB.presets);paintList()};
    row.appendChild(del);
   }
   lp.appendChild(row);
  });
 }
 paintList();
 preEl.querySelector("#lpClose").onclick=function(){preEl.remove();preEl=null};
 preEl.querySelector("#lpAdd").onclick=function(){
  var c=null;try{c=sel()}catch(e){}
  if(!c)return toast&&toast("اختار عنصر في التايم لاين الأول");
  var nm=(preEl.querySelector("#lpName").value||"").trim();
  if(!nm)nm="بريسيت "+(LIB.presets.length+1);
  var p=validPreset({name:nm,tab:"trans",key:"",filt:(c.filt&&c.filt!=="none")?c.filt:null,
   trIn:(c.trIn&&c.trIn!=="none")?c.trIn:null,trOut:(c.trOut&&c.trOut!=="none")?c.trOut:null});
  if(!p)return toast&&toast("العنصر ده مفيهوش فلتر ولا حركة تتحفظ");
  LIB.presets.unshift(p);if(LIB.presets.length>LIM.presets)LIB.presets.length=LIM.presets;
  save();list=BUILT.concat(LIB.presets);paintList();
  preEl.querySelector("#lpName").value="";
  toast&&toast("اتحفظ البريسيت");
 };
 preEl.querySelector("#lpExp").onclick=function(){
  try{
   var data=JSON.stringify({app:"goby-mon",kind:"lib-presets",v:1,presets:LIB.presets},null,1);
   var b=new Blob([data],{type:"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");
   a.href=u;a.download="goby-presets.json";document.body.appendChild(a);a.click();a.remove();
   setTimeout(function(){URL.revokeObjectURL(u)},1500);
   toast&&toast("اتصدّر ملف البريسيتات");
  }catch(e){toast&&toast("التصدير فشل")}
 };
 preEl.querySelector("#lpImp").onclick=function(){preEl.querySelector("#lpFile").click()};
 preEl.querySelector("#lpFile").onchange=function(){
  var f=this.files&&this.files[0];if(!f)return;
  if(f.size>512000)return toast&&toast("الملف كبير أوي (الحد 500 كيلو)");
  var fr=new FileReader();
  fr.onload=function(){
   var ok=0,bad=0;
   try{
    var o=JSON.parse(String(fr.result||""));
    var arr=Object.prototype.toString.call(o)==="[object Array]"?o:(o&&Object.prototype.toString.call(o.presets)==="[object Array]"?o.presets:null);
    if(!arr)throw 0;
    arr.slice(0,300).forEach(function(x){
     var p=validPreset(x);
     if(!p){bad++;return}
     var dup=LIB.presets.some(function(y){return y.name===p.name&&y.filt===p.filt&&y.trIn===p.trIn});
     if(!dup){LIB.presets.push(p);ok++}
    });
    if(LIB.presets.length>LIM.presets)LIB.presets=LIB.presets.slice(0,LIM.presets);
    save();list=BUILT.concat(LIB.presets);paintList();
    toast&&toast("استيراد: "+ok+" بريسيت"+(bad?(" · اتجاهل "+bad):""));
   }catch(e){toast&&toast("الملف مش صالح")}
  };
  fr.readAsText(f);
  this.value="";
 };
}
function applyPreset(p){
 var c=null;try{c=sel()}catch(e){}
 if(!c)return toast&&toast("اختار عنصر في التايم لاين الأول");
 if(c.type==="audio"||c.type==="fx")return toast&&toast("البريسيت ده للعناصر المرئية بس");
 try{snap&&snap()}catch(e){}
 if(p.filt&&R_FILT&&R_FILT[p.filt])c.filt=p.filt;
 if(p.trIn&&R_TRANS&&R_TRANS[p.trIn])c.trIn=p.trIn;
 if(p.trOut&&R_TRANS&&R_TRANS[p.trOut])c.trOut=p.trOut;
 try{insp();req()}catch(e){}
 toast&&toast("اتطبق: "+p.name);
}

/* ---------- تثبيت الشريط فوق buildGrid ---------- */
(function(){
 var orig=null;
 try{orig=window.buildGrid}catch(e){}
 if(typeof orig!=="function")return;
 window.buildGrid=function(){
  var r=orig.apply(this,arguments);
  try{LIB.organize()}catch(e){}
  return r;
 };
})();

/* تسجيل أحدث المستخدم بنقرة (capture قبل معالج العنصر) */
(function(){
 var g=document.getElementById("grid");
 if(!g)return;
 g.addEventListener("click",function(e){
  var t=e.target;
  while(t&&t!==g){if(t.classList&&t.classList.contains("it"))break;t=t.parentNode}
  if(!t||t===g)return;
  for(var i=0;i<LIB.all.length;i++)if(LIB.all[i].el===t){pushRecent(LIB.tab+"|"+LIB.all[i].key);return}
 },true);
})();

/* ---------- CSS ---------- */
(function(){
 var st=document.createElement("style");
 st.textContent=`
#libBar{grid-column:1/-1;position:sticky;top:-6px;z-index:7;display:flex;flex-direction:column;gap:6px;
 margin:-6px -6px 2px;padding:8px 6px 6px;background:linear-gradient(#111730,#0c1120);border-bottom:1px solid var(--ln);
 box-shadow:0 8px 18px #000b}
#libBar .lb-r1{display:flex;align-items:center;gap:5px}
#libBar .lb-ic{color:var(--mu);display:flex;align-items:center;flex:none}
#libBar .lb-q{flex:1;min-width:40px;height:30px;padding:0 9px;border-radius:999px;border:1px solid var(--ln);
 background:#0007;color:var(--tx);font:600 12px Cairo,Tajawal,sans-serif;outline:none}
#libBar .lb-q:focus{border-color:var(--ac)}
#libBar .lb-b{flex:none;height:30px;width:30px;display:inline-flex;align-items:center;justify-content:center;
 border-radius:9px;border:1px solid var(--ln);background:#0007;color:var(--mu);cursor:pointer;padding:0}
#libBar .lb-b.on{color:#ffd166;border-color:#ffd16666;background:#ffd1661f}
#libBar .lb-r2{display:flex;align-items:center;gap:6px;min-width:0}
#libBar .lb-cats{display:flex;flex-wrap:wrap;gap:5px;overflow-x:visible;flex:1;min-width:0;padding-bottom:2px}
#libBar .lb-cnt{flex:none;font:700 10px Cairo,Tajawal,sans-serif;color:var(--mu);white-space:nowrap}
#libBar .lb-chip{flex:none;padding:4px 9px;border-radius:999px;border:1px solid var(--ln);background:#0007;color:var(--mu);
 font:700 10.5px Cairo,Tajawal,sans-serif;cursor:pointer;white-space:nowrap}
#libBar .lb-chip.on{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
#grid .it{position:relative}
#grid .lb-star{position:absolute;inset-inline-start:4px;top:4px;width:22px;height:22px;display:grid;place-items:center;
 border-radius:7px;border:1px solid #ffffff1f;background:#0009;color:#ffffff9c;cursor:pointer;padding:0;z-index:3}
#grid .lb-star.on{color:#ffd166;border-color:#ffd16666;background:#000c}
#grid .lb-more{grid-column:1/-1;margin:6px auto;padding:8px 16px;border-radius:999px;border:1px dashed var(--ln);
 background:#0006;color:var(--mu);font:700 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
#grid .lb-empty{grid-column:1/-1;padding:14px;text-align:center;color:var(--mu);font:700 12px Cairo,Tajawal,sans-serif}
#grid .lb-cross{grid-column:1/-1;display:flex;flex-direction:column;gap:4px;padding:8px;border:1px solid var(--ln);border-radius:12px;background:#0005}
#grid .lb-cross b{font:700 11.5px Cairo,Tajawal,sans-serif;color:var(--mu);margin-bottom:2px}
#grid .lb-crossrow{text-align:start;padding:6px 8px;border-radius:9px;border:1px solid #ffffff14;background:#0006;
 color:var(--tx);font:600 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
#libPrePanel{position:fixed;inset:auto 8px 8px 8px;max-width:520px;margin:0 auto;z-index:380;display:flex;flex-direction:column;
 max-height:74vh;border-radius:16px;border:1px solid var(--ln);background:linear-gradient(170deg,#101527,#0a0e1a);
 box-shadow:0 24px 60px #000c;direction:rtl;color:var(--tx);font-family:inherit;overflow:hidden}
#libPrePanel .lp-h{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--ln)}
#libPrePanel .lp-h .sp{flex:1}
#libPrePanel .lp-x{width:28px;height:28px;border-radius:9px;border:1px solid var(--ln);background:#0006;color:var(--mu);cursor:pointer;display:grid;place-items:center}
#libPrePanel .lp-b{padding:10px 12px;overflow:auto;display:flex;flex-direction:column;gap:8px}
#libPrePanel .lp-save{display:flex;gap:6px}
#libPrePanel .lp-in{flex:1;min-width:0;height:32px;padding:0 10px;border-radius:10px;border:1px solid var(--ln);background:#0006;color:var(--tx);font:600 12px Cairo,Tajawal,sans-serif}
#libPrePanel .lp-btn{flex:none;height:32px;padding:0 12px;border-radius:10px;border:1px solid var(--ln);background:#0006;color:var(--tx);font:700 11.5px Cairo,Tajawal,sans-serif;cursor:pointer}
#libPrePanel .lp-btn.pri{background:linear-gradient(135deg,var(--ac),var(--ac2));color:#0b0d16;border-color:transparent}
#libPrePanel .lp-list{display:flex;flex-direction:column;gap:6px}
#libPrePanel .lp-row{display:flex;align-items:center;gap:8px;padding:8px;border-radius:11px;border:1px solid #ffffff14;background:#0005;flex-wrap:wrap}
#libPrePanel .lp-row b{font:700 12px Cairo,Tajawal,sans-serif}
#libPrePanel .lp-tag{flex:1;min-width:100px;font:600 10.5px Cairo,Tajawal,sans-serif;color:var(--mu)}
#libPrePanel .lp-note{font:600 10.5px Cairo,Tajawal,sans-serif;color:var(--mu);line-height:1.7}
#libPrePanel .lp-f{display:flex;gap:6px}
`;
 document.head.appendChild(st);
})();

/* ---------- إقلاع ---------- */
load();
(function(){
 function boot(){try{buildGrid()}catch(e){}}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(boot,60)});
 else setTimeout(boot,60);
 setTimeout(boot,700);
})();
})();
