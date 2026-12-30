/* presets-lib.js — مكتبة البريستس الموحدة (بحث + معاينة حية قبل التطبيق)
   تابات: انتقالات / دخولات / خروجات / ألوان. كل عنصر ليه معاينة حية بتشتغل بنفس
   دالة الانتقال الحقيقية (TRANS[k].f) على عنصر نموذجي، والتطبيق بيروح على الكليب المحدد.
   PLIB.open(tab) — تفتح المكتبة. */
(function(){
 if(window.PLIB)return;
 var TABS=[["trans","انتقالات"],["in","دخولات"],["out","خروجات"],["anim","تحريك"],["pal","ألوان"]];
 var state={tab:"trans",q:"",sel:null,raf:0,t0:0};
 var ov=null,pv=null,pvg=null,pvName=null,grid=null,searchEl=null,tabEl=null,statEl=null,applyBtn=null;
 var useBar=null,useRow=null,useNote=null,useTitle=null,useBtnTop=null,useBtnNew=null;

 function el(t,css,txt){var e=document.createElement(t);if(css)e.style.cssText=css;if(txt!=null)e.textContent=txt;return e}
 function transKeys(io){
  var out=[];
  for(var k in TRANS){
   if(k==="none"||TRANS[k].gl!==undefined)continue;
   var t=TRANS[k]||{};
   if(io){if(t.io!==io)continue}
   else if(t.io)continue;          /* الدخولات والخروجات ليها تابها لوحدها */
   out.push(k);
  }
  return out;
 }
 function palList(){return (window.PALETTES||[]).map(function(p,i){return {k:p.id||String(i),n:p.name,p:p,kind:"pal"}})}

 /* ---- ستايلاتك: عدّاد + آخر استخدام + مفضلة (الستايلات الأربعين) ----
    كل حاجة في مفتاح localStorage لوحدها (مش جوه goby.ui16.settings: حفظ الإعدادات
    بيكتب الأوبجكت كله فأي مفتاح جواه بيتمسح مع أول حفظ من نافذة الإعدادات):
      goby.plib.use40   {id:عدد مرات الاستخدام}
      goby.plib.last40  {id:وقت آخر استخدام}
      goby.plib.fav40   [ids المفضلة]
      goby.plib.mode40  "top" | "new"
    العدّاد بيزيد مرة واحدة لكل ستايل بيتحط على التايم لاين. */
 var USE_KEY="goby.plib.use40",LAST_KEY="goby.plib.last40",FAV_KEY="goby.plib.fav40",MODE_KEY="goby.plib.mode40",USE_MAX=8,LAST_CLIP=null;
 function readJSON(k,d){try{var v=JSON.parse(localStorage.getItem(k)||"null");return v==null?d:v}catch(e){return d}}
 function writeJSON(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
 function useMap(){var v=readJSON(USE_KEY,{});return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}
 function lastMap(){var v=readJSON(LAST_KEY,{});return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}
 function favArr(){var v=readJSON(FAV_KEY,[]);return Array.isArray(v)?v:[]}
 function isFav(id){return favArr().indexOf(id)>=0}
 function toggleFav(id){
  var a=favArr(),i=a.indexOf(id);
  if(i>=0)a.splice(i,1);else a.unshift(id);
  writeJSON(FAV_KEY,a);try{paintUsed()}catch(e){}
  return i<0;
 }
 function curMode(){return readJSON(MODE_KEY,"top")==="new"?"new":"top"}
 function setMode(m){writeJSON(MODE_KEY,m==="new"?"new":"top");try{paintUsed()}catch(e){}}
 function useCount(id){return +useMap()[id]||0}
 function lastUsed(id){return +lastMap()[id]||0}
 function styleUsed(id,clipId){
  if(!id)return;
  /* القسم ولوحة الأداة الاتنين بينادوا على نفس الإضافة — الكليب الواحد بيتعد مرة */
  if(clipId!=null){if(LAST_CLIP===clipId)return;LAST_CLIP=clipId}
  var m=useMap();m[id]=(+m[id]||0)+1;writeJSON(USE_KEY,m);
  var l=lastMap();l[id]=Date.now();writeJSON(LAST_KEY,l);
  try{paintUsed()}catch(e){}
 }
 function ago(ts){
  if(!ts)return "";
  var d=Date.now()-ts;if(d<0)d=0;
  var mi=Math.floor(d/60000);
  if(mi<1)return "الآن";
  if(mi<60)return "من "+mi+" دقيقة";
  var h=Math.floor(mi/60);
  if(h<24)return "من "+h+" ساعة";
  var dd=Math.floor(h/24);
  if(dd===1)return "امبارح";
  if(dd<7)return "من "+dd+" يوم";
  var w=Math.floor(dd/7);
  if(w<5)return "من "+w+" أسبوع";
  return "من "+Math.max(1,Math.floor(dd/30))+" شهر";
 }
 /* عناصر الستايلات الأربعين + العدّاد وآخر استخدام والمفضلة والوسوم */
 function styleItems(){
  var defs=(window.STYLES40&&window.STYLES40.defs)||[];
  if(!defs.length)return [];
  var m=useMap(),lm=lastMap(),fv=favArr();
  return defs.map(function(s,i){
   var tags=["نص","ستايل","style","text"];
   try{var t=window.STYLES40&&STYLES40.tags&&STYLES40.tags(s);if(t&&t.length)tags=tags.concat(t)}catch(e){}
   var c=+m[s.id]||0,fav=fv.indexOf(s.id)>=0;
   if(c>0)tags.push("مستخدم","اتستخدم");
   else tags.push("جديد","ما استخدمتش");
   if(fav)tags.push("مفضلة","مفضل");
   return {k:s.id,n:s.n,kind:"style",tags:tags,c:c,last:+lm[s.id]||0,fav:fav,i:i};
  });
 }
 /* ترتيب القسم: المفضلة الأول دايمًا، وبعدها حسب الوضع —
    «الأكثر» عدد المرات (والتعادل بترتيب الأربعين)، «الأحدث» وقت آخر استخدام (والتعادل بترتيب الأربعين). */
 function sectionList(){
  var L=styleItems();
  if(!L.length)return [];
  var nw=curMode()==="new";
  var cmp=nw
   ?function(a,b){return (b.last-a.last)||(a.i-b.i)}
   :function(a,b){return (b.c-a.c)||(a.i-b.i)};
  var fav=L.filter(function(x){return x.fav}).sort(cmp);
  var rest=L.filter(function(x){return !x.fav}).sort(cmp);
  return fav.concat(rest).slice(0,USE_MAX);
 }
 function usedList(){return sectionList()}
 function ensureStyles(){
  if(window.STYLES40)return Promise.resolve(true);
  if(window.__plibS40)return window.__plibS40;
  var pr;
  if(window.STU&&STU.loadTool)pr=STU.loadTool("styles40");
  else pr=new Promise(function(res){
   var s=document.createElement("script");s.src="st-styles40.js";s.async=true;
   s.onload=function(){res(!!window.STYLES40)};s.onerror=function(){res(false)};
   document.head.appendChild(s);
  });
  window.__plibS40=Promise.resolve(pr).then(function(ok){window.__plibS40=null;return ok});
  return window.__plibS40;
 }
 function addStyle(id){
  var tool=(window.STC&&STC.get)?STC.get("styles40"):null;
  if(!tool){ensureStyles().then(function(ok){if(ok)addStyle(id);else toast&&toast("الستايلات مش متحمّلة")});return null}
  var params={kind:id};
  try{params=Object.assign({},tool.defaults?tool.defaults():{},{kind:id})}catch(e){}
  var c=null;
  try{c=window.STCLIP&&STCLIP.addToTimeline({tool:"styles40",params:params,dur:params.dur||6})}catch(e){}
  if(!c){toast&&toast("مش قادر أضيف — التايم لاين لسه مش جاهز");return null}
  styleUsed(id,c.id);
  return c;
 }
 function paintModeBtns(){
  var nw=curMode()==="new";
  [[useBtnTop,!nw],[useBtnNew,nw]].forEach(function(p){
   var b=p[0];if(!b)return;
   b.style.background=p[1]?"#ffd166":"#131a2b";
   b.style.color=p[1]?"#20180a":"#cfdcf5";
   b.style.borderColor=p[1]?"transparent":"#ffffff26";
  });
 }
 function paintUsed(){
  if(!useRow)return;
  var L=sectionList();
  if(!L.length){if(useBar)useBar.style.display="none";return}
  useBar.style.display="";
  useRow.innerHTML="";
  var nw=curMode()==="new";
  if(useTitle)useTitle.textContent=nw?"الأحدث استخدامًا":"الأكثر استخدامًا";
  paintModeBtns();
  var used=L.filter(function(x){return x.c>0}).length;
  if(useNote)useNote.textContent=nw
   ?(used?"مرتب بالأحدث استخدامًا":"لسه مفيش استخدام — أول "+L.length+" من الـ٤٠")
   :(used?"مرتب بعدد المرات على التايم لاين":"أول "+L.length+" من الـ٤٠ لحد ما تبدأ تستخدم");
  var frag=document.createDocumentFragment();
  L.forEach(function(it){
   var b=el("div","position:relative;flex:none;display:flex;flex-direction:column;gap:3px;align-items:center;padding:6px 6px 5px;border-radius:12px;cursor:pointer;border:1px solid "+(it.fav?"#ffd16688":"#ffffff22")+";background:linear-gradient(160deg,#1b2036,#0f1322);color:#dfe9ff;font:700 11px CairoSB,sans-serif");
   b.tabIndex=0;b.setAttribute("role","button");
   var cv=document.createElement("canvas");cv.width=118;cv.height=66;
   cv.style.cssText="width:118px;height:66px;border-radius:8px;background:#0d1117";
   try{if(window.STYLES40&&STYLES40.render)STYLES40.render(cv,{kind:it.k,dur:6},2.4)}catch(e){}
   b.appendChild(cv);
   var nm=el("span","font-size:11px;line-height:1.3;text-align:center;max-width:118px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",it.n);
   b.appendChild(nm);
   var meta=it.c?((it.c+"×")+(it.last?(" · "+ago(it.last)):"")):"لسه ما استخدمتش";
   b.appendChild(el("span","font:700 9.5px CairoSB,sans-serif;color:"+(it.c?"#ffd166":"#7c8ba3")+";max-width:118px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",meta));
   var star=el("button","position:absolute;top:4px;inset-inline-end:4px;width:22px;height:22px;display:grid;place-items:center;border-radius:8px;border:1px solid "+(it.fav?"#ffd166":"#ffffff2a")+";background:#0007;color:"+(it.fav?"#ffd166":"#9fb3c8")+";font-size:13px;line-height:1;cursor:pointer;padding:0",it.fav?"★":"☆");
   star.title=it.fav?"شيلها من المفضلة":"ضيفها للمفضلة";
   star.setAttribute("data-fav",it.k);
   star.onclick=function(e){if(e){e.preventDefault();e.stopPropagation()}toggleFav(it.k)};
   b.appendChild(star);
   b.title=it.n+" — "+(it.c?("اتستخدمت "+it.c+" مرة، آخر مرة "+ago(it.last)):"لسه ما استخدمتش")+(it.fav?" · مفضلة":"");
   b.dataset.id=it.k;
   b.onclick=function(){addStyle(it.k)};
   b.onkeydown=function(e){if(e&&(e.key==="Enter"||e.key===" ")){e.preventDefault();addStyle(it.k)}};
   frag.appendChild(b);
  });
  useRow.appendChild(frag);
 }
 function qhas(q,x){return x!=null&&String(x).toLowerCase().indexOf(q)>=0}
 function qtags(q,arr){for(var i=0;i<arr.length;i++)if(qhas(q,arr[i]))return true;return false}
 function items(){
  var q=state.q.trim().toLowerCase();
  var out=[];
  if(state.tab==="pal"){
   var L=palList().map(function(x){x.tags=["ألوان","لون","pal"];return x});
   if(q)L=L.filter(function(x){return qhas(q,x.n)||qtags(q,x.tags)});
   out=L;
  }else if(state.tab==="anim"){
   var LP=window.LOOP||{},KA=[];
   for(var ka in LP)KA.push(ka);
   var LA=KA.map(function(k){return {k:k,n:LP[k].n,kind:"anim",tags:["تحريك","حركة","anim"]}});
   if(q)LA=LA.filter(function(x){return qhas(q,x.n)||qhas(q,x.k)||qtags(q,x.tags)});
   out=LA;
  }else{
   var tg=state.tab==="in"?["دخول","in"]:state.tab==="out"?["خروج","out"]:["انتقال","trans"];
   var K=transKeys(state.tab==="in"?"in":state.tab==="out"?"out":null);
   var LT=K.map(function(k){return {k:k,n:TRANS[k].n,tags:tg}});
   if(q)LT=LT.filter(function(x){return qhas(q,x.n)||qhas(q,x.k)||qtags(q,x.tags)});
   out=LT;
  }
  /* البحث كمان بيروح للستايلات الأربعين بوسومها: نص / بولارويد / آلة كاتبة / دفع / مفضلة / مستخدم */
  if(q){
   var LS=styleItems().filter(function(x){return qhas(q,x.n)||qhas(q,x.k)||qtags(q,x.tags)});
   if(LS.length)out=out.concat(LS);
  }
  return out;
 }

 /* ---- معاينة حية: بنرسم عنصر نموذجي بنفس حقول محرك الانتقال ---- */
 function drawPreview(t,p){
  if(!pvg)return;
  /* ستايل من الأربعين: بنرسمه بدالته الحقيقية — تقيلة شوية فبنرسمها ١٠ مرات في الثانية */
  if(p.kind==="style"){
   var nw2=performance.now();
   if(nw2-(state.sl||0)<100)return;
   state.sl=nw2;
   try{if(window.STYLES40&&STYLES40.render)STYLES40.render(pv,{kind:p.k,dur:6},((nw2-state.t0)/1000)%6)}catch(e){}
   return;
  }
  var W=pv.width,H=pv.height;
  pvg.setTransform(1,0,0,1,0,0);pvg.clearRect(0,0,W,H);
  pvg.fillStyle="#0d1117";pvg.fillRect(0,0,W,H);
  /* خلفية ثابتة عشان يبان الفرق */
  for(var i=0;i<7;i++){
   pvg.fillStyle=i%2?"#16233a":"#122033";
   pvg.fillRect((i*W/7)|0,0,Math.ceil(W/7)+1,H);
  }
  var r={};
  if(p.kind==="pal"){
   var c=p.p;
   pvg.fillStyle=c.fill;pvg.fillRect(W*.1,H*.12,W*.8,H*.76);
   pvg.fillStyle=c.glow;pvg.fillRect(W*.18,H*.2,W*.64,H*.12);
   pvg.fillStyle=c.stroke;pvg.fillRect(W*.18,H*.62,W*.64,H*.1);
   return;
  }
  if(p.kind==="anim"){ try{ r=(window.LOOP[p.k].f(t*1.6,1.6,W,H))||{} }catch(e){ r={} } }
  else try{ r=TRANS[p.k].f(t,W,H)||{} }catch(e){ r={} }
  var a=r.a===undefined?1:r.a,s=r.s===undefined?1:r.s,sx=r.sx===undefined?1:r.sx,sy=r.sy===undefined?1:r.sy;
  pvg.save();
  if(r.clip){pvg.beginPath();pvg.rect(r.clip[0],r.clip[1],r.clip[2]-r.clip[0],r.clip[3]-r.clip[1]);pvg.clip()}
  if(r.circ!==null&&r.circ!==undefined){pvg.beginPath();pvg.arc(W/2,H/2,Math.hypot(W,H)*r.circ,0,7);pvg.clip()}
  pvg.globalAlpha=Math.max(0,Math.min(1,a));
  pvg.translate(W/2+(r.tx||0),H/2+(r.ty||0));
  pvg.rotate(r.rot||0);
  pvg.scale(s*sx,s*sy);
  if(r.blur)pvg.filter="blur("+Math.min(14,r.blur)+"px)";
  var bw=W*.62,bh=H*.62;
  var gr=pvg.createLinearGradient(-bw/2,-bh/2,bw/2,bh/2);
  gr.addColorStop(0,"#7ee0ff");gr.addColorStop(1,"#c86bff");
  pvg.fillStyle=gr;
  var rad=Math.min(bw,bh)*.12;
  pvg.beginPath();
  pvg.moveTo(-bw/2+rad,-bh/2);
  pvg.arcTo(bw/2,-bh/2,bw/2,bh/2,rad);
  pvg.arcTo(bw/2,bh/2,-bw/2,bh/2,rad);
  pvg.arcTo(-bw/2,bh/2,-bw/2,-bh/2,rad);
  pvg.arcTo(-bw/2,-bh/2,bw/2,-bh/2,rad);
  pvg.closePath();pvg.fill();
  pvg.filter="none";
  pvg.fillStyle="#0b1020";pvg.font="bold "+Math.round(H*.14)+"px CairoSB,sans-serif";
  pvg.textAlign="center";pvg.textBaseline="middle";
  pvg.fillText("معاينة",0,0);
  pvg.restore();
 }
 function loop(){
  if(!ov){state.raf=0;return}
  var dur=1100,u=((performance.now()-state.t0)%dur)/dur;
  var p=(state.tab==="anim")?u:(u<0.62?u/0.62:1);
  if(state.sel)drawPreview(Math.min(1,p),state.sel);
  state.raf=requestAnimationFrame(loop);
 }
 function pick(it){
  state.sel=it;state.t0=performance.now();state.sl=0;
  if(pvName)pvName.textContent=it.n;
  if(applyBtn){applyBtn.disabled=false;applyBtn.textContent=it.kind==="style"?"ضيف على التايم لاين":"طبّق على الكليب"}
  if(!state.raf)state.raf=requestAnimationFrame(loop);
 }
 function apply(){
  var it=state.sel;if(!it)return;
  if(it.kind==="style"){addStyle(it.k);return}
  if(state.tab==="pal"){
   try{
    var pl=(window.PALETTES||[]).filter(function(x){return (x.id||"")===it.k})[0];
    if(window.palApply&&pl)window.palApply(pl);
    toast&&toast("اتطبقت اللوحة: "+it.n);
   }catch(e){}
   return;
  }
  if(state.tab==="anim"){
   var ca=null;try{ca=sel&&sel()}catch(e){}
   if(!ca){toast&&toast("اختار كليب في التايم لاين الأول");return}
   try{snap&&snap()}catch(e){}
   ca.an=(ca.an===it.k)?null:it.k;
   try{buildTL&&buildTL();req&&req();insp&&insp()}catch(e){}
   toast&&toast(ca.an?("اتطبّقت الحركة: "+it.n):"اتشالت الحركة");
   return;
  }
  var c=null;try{c=sel&&sel()}catch(e){}
  if(!c){toast&&toast("اختار كليب في التايم لاين الأول");return}
  try{snap&&snap()}catch(e){}
  var field=state.tab==="out"?"trOut":"trIn";
  if(state.tab==="trans")field=(c.trIn&&c.trIn!=="none")?"trOut":"trIn";
  c[field]=it.k;
  if(!(c.trD>0))c.trD=.6;
  try{buildTL&&buildTL();req&&req();insp&&insp()}catch(e){}
  toast&&toast("اتطبّق: "+it.n);
 }
 function paintGrid(){
  if(!grid)return;
  var L=items();
  var ns=0;L.forEach(function(x){if(x.kind==="style")ns++});
  if(statEl)statEl.textContent=state.q.trim()?((L.length-ns)+" بريسِت + "+ns+" ستايل"):(L.length+" بريسِت");
  grid.innerHTML="";
  var frag=document.createDocumentFragment();
  L.forEach(function(it){
   var b=el("button","position:relative;display:flex;flex-direction:column;gap:4px;align-items:center;padding:8px 6px;border-radius:12px;cursor:pointer;border:1px solid "+(it.kind==="style"&&it.fav?"#ffd16688":"#ffffff22")+";background:linear-gradient(160deg,#1b2036,#0f1322);color:#dfe9ff;font:700 11px CairoSB,sans-serif");
   var cv=document.createElement("canvas");cv.width=150;cv.height=84;
   cv.style.cssText="width:150px;height:84px;border-radius:8px;background:#0d1117";
   var n=el("span","font-size:11px;line-height:1.3;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",it.n);
   b.appendChild(cv);b.appendChild(n);
   /* نجمة المفضلة على بلاطات الستايلات في نتايج البحث */
   if(it.kind==="style"){
    var fs=el("span","position:absolute;top:6px;inset-inline-end:6px;width:22px;height:22px;display:grid;place-items:center;border-radius:8px;border:1px solid "+(it.fav?"#ffd166":"#ffffff2a")+";background:#0007;color:"+(it.fav?"#ffd166":"#9fb3c8")+";font-size:13px;line-height:1;cursor:pointer;z-index:2",it.fav?"★":"☆");
    fs.title=it.fav?"شيلها من المفضلة":"ضيفها للمفضلة";
    fs.setAttribute("data-fav",it.k);
    fs.onclick=function(e){if(e){e.preventDefault();e.stopPropagation()}toggleFav(it.k);try{paintGrid()}catch(_){}};
    b.appendChild(fs);
   }
   /* معاينة مصغرة ثابتة عند منتصف الانتقال */
   try{
    if(it.kind==="style"){
     if(window.STYLES40&&STYLES40.render)STYLES40.render(cv,{kind:it.k,dur:6},2.4);
    }else{
    var g=cv.getContext("2d");
    var W=cv.width,H=cv.height;
    g.fillStyle="#0d1117";g.fillRect(0,0,W,H);
    for(var si=0;si<7;si++){g.fillStyle=si%2?"#16233a":"#122033";g.fillRect((si*W/7)|0,0,Math.ceil(W/7)+1,H)}
    if(state.tab==="pal"){
     var c=it.p;g.fillStyle=c.fill;g.fillRect(W*.1,H*.12,W*.8,H*.76);
     g.fillStyle=c.glow;g.fillRect(W*.18,H*.2,W*.64,H*.12);
     g.fillStyle=c.stroke;g.fillRect(W*.18,H*.62,W*.64,H*.1);
    }else{
     var r={};
     if(it.kind==="anim"){try{r=(window.LOOP[it.k].f(0.8,1.6,W,H))||{}}catch(e){}}
     else try{r=TRANS[it.k].f(0.45,W,H)||{}}catch(e){}
     g.save();
     if(r.clip){g.beginPath();g.rect(r.clip[0],r.clip[1],r.clip[2]-r.clip[0],r.clip[3]-r.clip[1]);g.clip()}
     if(r.circ!==null&&r.circ!==undefined){g.beginPath();g.arc(W/2,H/2,Math.hypot(W,H)*r.circ,0,7);g.clip()}g.globalAlpha=Math.max(0,Math.min(1,r.a===undefined?1:r.a));
     g.translate(W/2+(r.tx||0),H/2+(r.ty||0));g.rotate(r.rot||0);
     g.scale((r.s===undefined?1:r.s)*(r.sx===undefined?1:r.sx),(r.s===undefined?1:r.s)*(r.sy===undefined?1:r.sy));
     if(r.blur)g.filter="blur("+Math.min(10,r.blur)+"px)";
     var bw2=W*.5,bh2=H*.56;
     var gr=g.createLinearGradient(-bw2/2,-bh2/2,bw2/2,bh2/2);gr.addColorStop(0,"#7ee0ff");gr.addColorStop(1,"#c86bff");
     g.fillStyle=gr;g.fillRect(-bw2/2,-bh2/2,bw2,bh2);g.restore();
    }
    }
   }catch(e){}
   b.onclick=function(){pick(it);Array.prototype.forEach.call(grid.children,function(x){x.style.borderColor="#ffffff22"});b.style.borderColor="#6c8cff"};
   frag.appendChild(b);
  });
  grid.appendChild(frag);
 }
 function setTab(t){
  state.tab=t;state.sel=null;if(pvName)pvName.textContent="اختار بريسِت";
  if(applyBtn){applyBtn.disabled=true;applyBtn.textContent="طبّق على الكليب"}
  if(tabEl)Array.prototype.forEach.call(tabEl.children,function(b){b.classList.toggle("on",b.dataset.t===t)});
  paintGrid();
 }
 function open(tab){
  if(ov){setTab(tab||state.tab);return}
  ov=el("div","position:fixed;inset:0;z-index:9600;background:#000c;backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:12px;direction:rtl");
  var card=el("div","background:linear-gradient(170deg,#0c1020,#141a2e 60%,#0a0e1a);border:1px solid #ffffff1f;border-radius:16px;width:min(1100px,96vw);height:min(86vh,760px);display:flex;flex-direction:column;color:#e8eefc;font-family:CairoSB,sans-serif;box-shadow:0 30px 80px #000b;overflow:hidden");
  var head=el("div","display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #ffffff1a");
  head.appendChild(el("b","font-size:15px","مكتبة البريستس"));
  searchEl=document.createElement("input");
  searchEl.id="plibSearch";
  searchEl.placeholder="ابحث بالاسم أو الوسم (نص، دخول، بولارويد، مفضلة)…";
  searchEl.style.cssText="flex:1;min-width:120px;padding:9px 12px;border-radius:10px;border:1px solid #ffffff26;background:#0f1424;color:#e8eefc;font:700 13px CairoSB,sans-serif";
  searchEl.oninput=function(){
   state.q=searchEl.value;paintGrid();
   if(state.q.trim()&&!window.STYLES40)ensureStyles().then(function(ok){if(ok){try{paintUsed()}catch(e){}paintGrid()}});
  };
  head.appendChild(searchEl);
  statEl=el("span","font:700 12px CairoSB,sans-serif;color:#9fb3c8","");
  statEl.id="plibStat";
  head.appendChild(statEl);
  var x=el("button","padding:8px 14px;border-radius:10px;border:1px solid #ffffff26;background:#1b2230;color:#dfe9ff;cursor:pointer;font:700 12px CairoSB,sans-serif","إغلاق");
  x.onclick=close;head.appendChild(x);
  card.appendChild(head);
  /* قسم ستايلاتك فوق المكتبة — الستايلات الأربعين اللي بتتستخدم كل يوم */
  useBar=el("div","display:flex;flex-direction:column;gap:6px;padding:10px 14px 0;flex:none");
  var uh=el("div","display:flex;align-items:center;gap:8px;flex-wrap:wrap");
  useTitle=el("b","font-size:12.5px;color:#ffd166","الأكثر استخدامًا");
  uh.appendChild(useTitle);
  var useSeg=el("div","display:flex;gap:4px");
  useBtnTop=el("button","padding:4px 10px;border-radius:8px;border:1px solid #ffffff26;background:#131a2b;color:#cfdcf5;cursor:pointer;font:800 10.5px CairoSB,sans-serif","الأكثر");
  useBtnNew=el("button","padding:4px 10px;border-radius:8px;border:1px solid #ffffff26;background:#131a2b;color:#cfdcf5;cursor:pointer;font:800 10.5px CairoSB,sans-serif","الأحدث");
  useBtnTop.id="plibModeTop";useBtnTop.onclick=function(){setMode("top")};
  useBtnNew.id="plibModeNew";useBtnNew.onclick=function(){setMode("new")};
  useSeg.appendChild(useBtnTop);useSeg.appendChild(useBtnNew);
  uh.appendChild(useSeg);
  useNote=el("span","font:700 10.5px CairoSB,sans-serif;color:#8fa3bf","");
  useNote.id="plibUseNote";
  uh.appendChild(useNote);
  useBar.appendChild(uh);
  useRow=el("div","display:flex;gap:8px;overflow:auto;padding-bottom:4px");
  useRow.id="plibUse";
  useBar.appendChild(useRow);
  card.appendChild(useBar);
  tabEl=el("div","display:flex;gap:6px;padding:10px 14px;flex-wrap:wrap");
  TABS.forEach(function(t){
   var b=el("button","padding:8px 14px;border-radius:10px;border:1px solid #ffffff26;background:#131a2b;color:#cfdcf5;cursor:pointer;font:800 12px CairoSB,sans-serif",t[1]);
   b.dataset.t=t[0];b.onclick=function(){setTab(t[0])};
   tabEl.appendChild(b);
  });
  card.appendChild(tabEl);
  var body=el("div","display:flex;gap:12px;padding:0 14px 14px;flex:1;min-height:0");
  grid=el("div","flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:8px;align-content:start");
  grid.id="plibGrid";body.appendChild(grid);
  var side=el("div","width:300px;flex:none;display:flex;flex-direction:column;gap:8px");
  pvName=el("div","font:800 13px CairoSB,sans-serif;color:#cfdcf5","اختار بريسِت");
  pv=document.createElement("canvas");pv.width=290;pv.height=170;
  pv.style.cssText="width:100%;border-radius:12px;background:#0d1117;border:1px solid #ffffff14";
  pvg=pv.getContext("2d");
  applyBtn=el("button","padding:11px 14px;border-radius:12px;border:0;background:#2f6df6;color:#fff;cursor:pointer;font:800 13px CairoSB,sans-serif","طبّق على الكليب");
  applyBtn.id="plibApply";applyBtn.disabled=true;applyBtn.onclick=apply;
  var hint=el("p","font:700 11px CairoSB,sans-serif;color:#8fa3bf;margin:0","المعاينة بتشتغل بنفس دالة الحركة أو الانتقال الحقيقية. التطبيق بيروح على الكليب المحدد في التايم لاين. الحركة بتتداس تاني عشان تتشال.");
  side.appendChild(pvName);side.appendChild(pv);side.appendChild(applyBtn);side.appendChild(hint);
  body.appendChild(side);
  card.appendChild(body);
  ov.appendChild(card);
  document.body.appendChild(ov);
  setTab(tab||"trans");
  if(window.STYLES40)paintUsed();
  else{useRow.textContent="بيتحمّل…";ensureStyles().then(function(ok){if(ok)paintUsed();else if(useRow)useRow.textContent="مش قادر أحمّل الستايلات"})}
 }
 function close(){
  if(state.raf)cancelAnimationFrame(state.raf);
  state.raf=0;state.sel=null;
  if(ov){ov.remove();ov=null}
  grid=null;pvg=null;useBar=null;useRow=null;useNote=null;useTitle=null;useBtnTop=null;useBtnNew=null;
 }
 window.PLIB={open:open,close:close,state:state,styleUsed:styleUsed,used:usedList,addStyle:addStyle,useCount:useCount,useCountOf:useCount,lastUsed:lastUsed,toggleFav:toggleFav,isFav:isFav,favs:favArr,setMode:setMode,mode:curMode,styles:styleItems,USE_KEY:USE_KEY,LAST_KEY:LAST_KEY,FAV_KEY:FAV_KEY,MODE_KEY:MODE_KEY};
 /* زرار المكتبة في الشريط العلوي */
 function mount(){
  var top=document.getElementById("top");
  if(!top||document.getElementById("bPLIB"))return;
  var b=document.createElement("button");
  b.id="bPLIB";b.title="مكتبة البريستس (انتقالات، دخولات، خروجات، تحريك، ألوان)";b.textContent="المكتبة";
  var ref0=document.getElementById("bTTS")||document.getElementById("bQ")||document.getElementById("bSet");
  var ref=(ref0&&ref0.parentNode===top)?ref0:null;   /* على الموبايل ممكن تكون جوه قايمة مش ابن مباشر للشريط */
  top.insertBefore(b,ref);
  b.onclick=function(){open("trans")};
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();
