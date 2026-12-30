/* presets-lib.js — مكتبة البريستس الموحدة (بحث + معاينة حية قبل التطبيق)
   تابات: انتقالات / دخولات / خروجات / ألوان. كل عنصر ليه معاينة حية بتشتغل بنفس
   دالة الانتقال الحقيقية (TRANS[k].f) على عنصر نموذجي، والتطبيق بيروح على الكليب المحدد.
   PLIB.open(tab) — تفتح المكتبة. */
(function(){
 if(window.PLIB)return;
 var TABS=[["trans","انتقالات"],["in","دخولات"],["out","خروجات"],["anim","تحريك"],["pal","ألوان"]];
 var state={tab:"trans",q:"",sel:null,raf:0,t0:0};
 var ov=null,pv=null,pvg=null,pvName=null,grid=null,searchEl=null,tabEl=null,statEl=null,applyBtn=null;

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

 function items(){
  var q=state.q.trim();
  if(state.tab==="pal"){
   var L=palList();
   if(q)L=L.filter(function(x){return x.n.indexOf(q)>=0});
   return L;
  }
  if(state.tab==="anim"){
   var LP=window.LOOP||{},KA=[];
   for(var ka in LP)KA.push(ka);
   if(q)KA=KA.filter(function(k){return (LP[k].n||"").indexOf(q)>=0||k.indexOf(q)>=0});
   return KA.map(function(k){return {k:k,n:LP[k].n,kind:"anim"}});
  }
  var K=transKeys(state.tab==="in"?"in":state.tab==="out"?"out":null);
  if(q)K=K.filter(function(k){return (TRANS[k].n||"").indexOf(q)>=0||k.indexOf(q)>=0});
  return K.map(function(k){return {k:k,n:TRANS[k].n}});
 }

 /* ---- معاينة حية: بنرسم عنصر نموذجي بنفس حقول محرك الانتقال ---- */
 function drawPreview(t,p){
  if(!pvg)return;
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
  state.sel=it;state.t0=performance.now();
  if(pvName)pvName.textContent=it.n;
  if(applyBtn)applyBtn.disabled=false;
  if(!state.raf)state.raf=requestAnimationFrame(loop);
 }
 function apply(){
  var it=state.sel;if(!it)return;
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
  if(statEl)statEl.textContent=L.length+" بريسِت";
  grid.innerHTML="";
  var frag=document.createDocumentFragment();
  L.forEach(function(it){
   var b=el("button","display:flex;flex-direction:column;gap:4px;align-items:center;padding:8px 6px;border-radius:12px;cursor:pointer;border:1px solid #ffffff22;background:linear-gradient(160deg,#1b2036,#0f1322);color:#dfe9ff;font:700 11px CairoSB,sans-serif");
   var cv=document.createElement("canvas");cv.width=150;cv.height=84;
   cv.style.cssText="width:150px;height:84px;border-radius:8px;background:#0d1117";
   var n=el("span","font-size:11px;line-height:1.3;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",it.n);
   b.appendChild(cv);b.appendChild(n);
   /* معاينة مصغرة ثابتة عند منتصف الانتقال */
   try{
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
   }catch(e){}
   b.onclick=function(){pick(it);Array.prototype.forEach.call(grid.children,function(x){x.style.borderColor="#ffffff22"});b.style.borderColor="#6c8cff"};
   frag.appendChild(b);
  });
  grid.appendChild(frag);
 }
 function setTab(t){
  state.tab=t;state.sel=null;if(pvName)pvName.textContent="اختار بريسِت";
  if(applyBtn)applyBtn.disabled=true;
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
  searchEl.placeholder="ابحث بالاسم…";
  searchEl.style.cssText="flex:1;min-width:120px;padding:9px 12px;border-radius:10px;border:1px solid #ffffff26;background:#0f1424;color:#e8eefc;font:700 13px CairoSB,sans-serif";
  searchEl.oninput=function(){state.q=searchEl.value;paintGrid()};
  head.appendChild(searchEl);
  statEl=el("span","font:700 12px CairoSB,sans-serif;color:#9fb3c8","");
  head.appendChild(statEl);
  var x=el("button","padding:8px 14px;border-radius:10px;border:1px solid #ffffff26;background:#1b2230;color:#dfe9ff;cursor:pointer;font:700 12px CairoSB,sans-serif","إغلاق");
  x.onclick=close;head.appendChild(x);
  card.appendChild(head);
  tabEl=el("div","display:flex;gap:6px;padding:10px 14px;flex-wrap:wrap");
  TABS.forEach(function(t){
   var b=el("button","padding:8px 14px;border-radius:10px;border:1px solid #ffffff26;background:#131a2b;color:#cfdcf5;cursor:pointer;font:800 12px CairoSB,sans-serif",t[1]);
   b.dataset.t=t[0];b.onclick=function(){setTab(t[0])};
   tabEl.appendChild(b);
  });
  card.appendChild(tabEl);
  var body=el("div","display:flex;gap:12px;padding:0 14px 14px;flex:1;min-height:0");
  grid=el("div","flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:8px;align-content:start");
  body.appendChild(grid);
  var side=el("div","width:300px;flex:none;display:flex;flex-direction:column;gap:8px");
  pvName=el("div","font:800 13px CairoSB,sans-serif;color:#cfdcf5","اختار بريسِت");
  pv=document.createElement("canvas");pv.width=290;pv.height=170;
  pv.style.cssText="width:100%;border-radius:12px;background:#0d1117;border:1px solid #ffffff14";
  pvg=pv.getContext("2d");
  applyBtn=el("button","padding:11px 14px;border-radius:12px;border:0;background:#2f6df6;color:#fff;cursor:pointer;font:800 13px CairoSB,sans-serif","طبّق على الكليب");
  applyBtn.disabled=true;applyBtn.onclick=apply;
  var hint=el("p","font:700 11px CairoSB,sans-serif;color:#8fa3bf;margin:0","المعاينة بتشتغل بنفس دالة الحركة أو الانتقال الحقيقية. التطبيق بيروح على الكليب المحدد في التايم لاين. الحركة بتتداس تاني عشان تتشال.");
  side.appendChild(pvName);side.appendChild(pv);side.appendChild(applyBtn);side.appendChild(hint);
  body.appendChild(side);
  card.appendChild(body);
  ov.appendChild(card);
  document.body.appendChild(ov);
  setTab(tab||"trans");
 }
 function close(){
  if(state.raf)cancelAnimationFrame(state.raf);
  state.raf=0;state.sel=null;
  if(ov){ov.remove();ov=null}
  grid=null;pvg=null;
 }
 window.PLIB={open:open,close:close,state:state};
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
