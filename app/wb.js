// ================= سبورة: رسم تلقائي من نص (Whiteboard mode) =================
// مكتبة الأيقونات: Tabler Icons (MIT) — الترخيص مذكور في قائمة المصادر داخل التطبيق.
const WBCACHE={};
function wbGet(name){
 if(WBCACHE[name])return WBCACHE[name];
 const d=(window.WBICONS||{})[name];if(!d)return null;
 let o={p2:null,len:1200,pe:null};
 try{o.p2=new Path2D(d)}catch(e){return null}
 try{
  const ns="http://www.w3.org/2000/svg";
  let host=document.getElementById("wbHost");
  if(!host){host=document.createElementNS(ns,"svg");host.id="wbHost";host.setAttribute("width","0");host.setAttribute("height","0");host.style.cssText="position:absolute;left:-9999px;top:-9999px";document.body.appendChild(host)}
  const pe=document.createElementNS(ns,"path");pe.setAttribute("d",d);host.appendChild(pe);
  o.pe=pe;o.len=pe.getTotalLength()||1200;
 }catch(e){o.len=1200}
 WBCACHE[name]=o;return o;
}
function wbNames(){return Object.keys(window.WBICONS||{})}
function wbHand(ctx,x,y,s){
 ctx.save();ctx.translate(x,y);ctx.rotate(-0.35);
 ctx.fillStyle="#f7cf8a";ctx.strokeStyle="#8a5a1e";ctx.lineWidth=.5;
 ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(s*1.6,s*.55);ctx.lineTo(s*1.35,s*1.05);ctx.lineTo(s*.55,s*.75);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.restore();
}
function drawWB(ctx,c,lt,w,h,px,py,P){
 P=P||{};
 const sz=(P.sc||.62)*Math.min(w,h);
 if(P.paper){ctx.save();ctx.fillStyle=P.paper;const _m=ctx.getTransform(),_i=_m.inverse? _m.inverse():null;let _a={x:0,y:0},_b={x:ctx.canvas.width,y:ctx.canvas.height};if(_i){const _p1=_i.transformPoint(new DOMPoint(0,0)),_p2=_i.transformPoint(new DOMPoint(ctx.canvas.width,ctx.canvas.height));_a=_p1;_b=_p2}ctx.fillRect(_a.x,_a.y,_b.x-_a.x,_b.y-_a.y);ctx.restore()}
 const ic=wbGet(c.icon||"bulb");if(!ic)return;
 const prog=clamp(lt/Math.max(.05,c.dur*(P.draw??.85)));
 ctx.save();
 ctx.translate(px,py);ctx.scale(sz/24,sz/24);ctx.translate(-12,-12);
 ctx.lineWidth=(P.lw||1.5);ctx.lineCap="round";ctx.lineJoin="round";
 ctx.strokeStyle=P.col||"#1b2430";
 if(P.glow){ctx.shadowColor=P.glow;ctx.shadowBlur=2.2}
 ctx.setLineDash([ic.len,ic.len]);ctx.lineDashOffset=ic.len*(1-prog);
 ctx.stroke(ic.p2);
 ctx.setLineDash([]);ctx.lineDashOffset=0;
 if(P.hand!==false&&prog>0.001&&prog<0.999&&ic.pe){try{const pt=ic.pe.getPointAtLength(ic.len*prog);wbHand(ctx,pt.x,pt.y,3.2)}catch(e){}}
 ctx.restore();
 if(c.cap){
  ctx.save();ctx.direction="rtl";ctx.textAlign="center";ctx.textBaseline="top";
  ctx.font="700 "+(h*(P.capSize||.055))+"px Cairo, sans-serif";
  ctx.fillStyle=P.capCol||P.col||"#1b2430";
  const a=clamp((lt-c.dur*.35)/Math.max(.2,c.dur*.2));
  ctx.globalAlpha*=a;
  ctx.fillText(c.cap,px,py+sz*.55,w*.86);
  ctx.restore();
 }
}
// ---- تقسيم النص إلى مشاهد ----
function wbSentences(txt){
 return String(txt||"").replace(/\r/g,"").split(/(?<=[.!?؟؛:])\s+|\n+/).map(s=>s.trim()).filter(Boolean);
}
function wbChunk(txt,maxChars){
 const sents=wbSentences(txt),out=[];let cur="";
 for(const s of sents){
  if(!cur){cur=s;continue}
  if((cur+" "+s).length<=maxChars)cur+=" "+s;else{out.push(cur);cur=s}
 }
 if(cur)out.push(cur);return out;
}
function wbPick(scene){
 const W=window.WBWORDS||{};
 const clean=String(scene||"").replace(/[\u064B-\u065F\u0670]/g,"");
 const words=clean.split(/[^\u0600-\u06FFa-zA-Z]+/).filter(Boolean);
 for(const w of words){
  if(W[w])return W[w];
  const k=w.replace(/^(وال|بال|فال|كال|ال)/,"");
  if(W[k])return W[k];
 }
 for(const key in W){if(key.length>2&&clean.includes(key))return W[key]}
 return "bulb";
}
function wbAutoScenes(txt,maxChars,perSec){
 const chunks=wbChunk(txt,maxChars||95);
 return chunks.map(t=>{
  const words=(t.match(/\S+/g)||[]).length;
  const dur=Math.max(2.2,Math.min(12,words/(perSec||2.4)));
  return {text:t,icon:wbPick(t),dur:Math.round(dur*10)/10};
 });
}
function wbAddClips(scenes,opt){
 opt=opt||{};if(!scenes||!scenes.length)return toast("مفيش مشاهد");
 snap();
 let t=opt.start!=null?opt.start:S.t;
 const gap=opt.gap??.25;
 const paper=opt.paper||"#ffffff";
 for(const s of scenes){
  addClip({type:"wb",track:"media",icon:s.icon,cap:s.text,start:t,dur:s.dur,p:{paper:paper,col:opt.col||"#16202b",hand:opt.hand!==false,sc:opt.sc||.62,lw:opt.lw||1.5,capSize:opt.capSize||.05,draw:.85}},false);
  t+=s.dur+gap;
 }
 buildTL();req();
 toast("اتضاف "+scenes.length+" مشهد سبورة");
}
// ---- لوحة السبورة ----
let WBSCENES=[];
function wbPanel(add,g){
 const box=document.createElement("div");box.className="ds-panel";
 box.innerHTML=DS.card({ic:IG("pen",14),title:"سبورة: نص → مشاهد مرسومة",badge:wbNames().length+" أيقونة",
  sub:"الصق نص الحلقة، والتطبيق يقسّمه مشاهد، ويختار لكل مشهد أيقونة، ويرسمها بالمؤشر مع التعليق، ومزامنة بالمدة.",
  body:`<label class="ds-lab">نص الحلقة أو وصف المشهد</label>
  <textarea id="wbTxt" class="ds-in" placeholder="الصق نص الحلقة أو وصف المشهد هنا…"></textarea>
  <div class="ds-row" style="margin-top:8px">
   <div><label class="ds-lab">حروف/مشهد</label><input id="wbMax" type="number" class="ds-in" value="95" min="40" max="220"></div>
   <div><label class="ds-lab">كلمة/ثانية</label><input id="wbWps" type="number" class="ds-in" value="2.4" step="0.2" min="1" max="6"></div>
   <div><label class="ds-lab">حجم الرسم</label><input id="wbSc" type="number" class="ds-in" value="0.62" step="0.05" min="0.2" max="1.6"></div>
  </div>
  <div class="ds-row" style="align-items:center;margin-top:6px">
   <label class="ds-chk">لون الرسم <input id="wbCol" type="color" value="#16202b" style="width:36px;height:26px;border:0;background:none;margin-inline-start:6px"></label>
   <label class="ds-chk"><input id="wbHand" type="checkbox" checked> مؤشر اليد</label>
  </div>
  <div class="ds-row" style="margin-top:10px"><button id="wbSplit" class="ds-btn">قسّم المشاهد</button><button id="wbAdd" class="ds-btn pri">أضف للتايم لاين</button></div>
  <div id="wbList" class="ds-col" style="margin-top:10px"></div>
  <p class="ds-note">الأيقونات من Tabler Icons (MIT) — ${wbNames().length} أيقونة داخلية مربوطة بكلمات عربية. تراخيص المصادر في زرار «المصادر».</p>`});
 g.appendChild(box);
 const el=id=>box.querySelector("#"+id);
 /* الترتيب: نص ← تقسيم ← إضافة. الزرار اللي لسه مش وقته بيتقفل بدل ما يدّي
    رسالة تقول للمستخدم يعمل حاجة مش متاحة لسه. */
 const syncBtns=()=>{
  const hasTxt=!!el("wbTxt").value.trim();
  el("wbSplit").disabled=!hasTxt;
  el("wbAdd").disabled=!WBSCENES.length;
 };
 el("wbTxt").oninput=syncBtns;
 el("wbSplit").onclick=()=>{
  const txt=el("wbTxt").value.trim();
  if(!txt){syncBtns();return toast("اكتب نص الأول")}
  WBSCENES=wbAutoScenes(txt,+el("wbMax").value||95,+el("wbWps").value||2.4);
  wbRenderList();syncBtns();
 };
 el("wbAdd").onclick=()=>{
  if(!WBSCENES.length){syncBtns();return toast("قسّم المشاهد الأول")}
  wbAddClips(WBSCENES,{col:el("wbCol").value,hand:el("wbHand").checked,sc:+el("wbSc").value||.62});
 };
 syncBtns();
 function wbRenderList(){
  const L=el("wbList");L.innerHTML="";
  WBSCENES.forEach((s,i)=>{
   const row=document.createElement("div");row.className="ds-scene";
   const ic=wbGet(s.icon);
   const cv=document.createElement("canvas");cv.width=cv.height=44;
   try{const x=cv.getContext("2d");x.strokeStyle="#16202b";x.lineWidth=1.6;x.translate(4,4);x.scale(36/24,36/24);x.stroke(ic.p2)}catch(e){}
   const ta=document.createElement("textarea");ta.value=s.text;
   ta.oninput=()=>{s.text=ta.value;s.icon=wbPick(s.text);refresh()};
   const durI=document.createElement("input");durI.type="number";durI.value=s.dur;durI.step=.1;durI.min=.8;
   durI.oninput=()=>{s.dur=Math.max(.8,+durI.value||3)};
   const sw=document.createElement("button");sw.textContent="تغيير الأيقونة";
   sw.onclick=()=>{
    const q=prompt("اسم الأيقونة (إنجليزي) أو كلمة عربية:\nمتاح: "+wbNames().slice(0,40).join(", ")+" …",s.icon);
    if(!q)return;
    if(window.WBICONS[q])s.icon=q;else s.icon=wbPick(q)||s.icon;
    refresh();
   };
   row.append(cv,ta,durI,sw);L.appendChild(row);
   function refresh(){try{const x=cv.getContext("2d");x.clearRect(0,0,44,44);x.fillStyle="#fff";x.fillRect(0,0,44,44);x.strokeStyle="#16202b";x.lineWidth=1.6;x.save();x.translate(4,4);x.scale(36/24,36/24);x.stroke(wbGet(s.icon).p2);x.restore()}catch(e){}}
  });
 }
}
// زر السبورة في شريط الأدوات
function wbBtn(){const top=document.querySelector("#top");if(!top||document.getElementById("bWB"))return;
 const b=document.createElement("button");b.id="bWB";b.className="ib";
 b.dataset.tip="سبورة: رسم تلقائي من نص";b.dataset.sc="";
 b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16"/><path d="M14.5 4.5l5 5L9 20H4v-5z"/></svg>';
 b.onclick=()=>{tab="wb";buildTabs();buildGrid();gPanel(true)};
 const exp=document.getElementById("bExp");
 if(exp&&exp.parentNode)exp.parentNode.insertBefore(b,exp);else top.appendChild(b)}
wbBtn();setTimeout(wbBtn,300);setTimeout(wbBtn,1500);
