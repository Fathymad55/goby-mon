/* ==========================================================
   presets.js — 100 لوحة ألوان جاهزة (Visual identities)
   كل لوحة بتحدد: لون النص + لون الهالة/الجلو + لون الحد الخارجي
   + لون الأيقونات. التوليد من موديل واحد فمفيش لوحات مكررة.
   ========================================================== */
const PAL_FAMS=[
 {k:"warm",n:"دافي",h0:8,h1:44,s0:72,s1:96,l0:64,l1:82,gl:52,st:12},
 {k:"cool",n:"بارد",h0:190,h1:252,s0:62,s1:92,l0:66,l1:84,gl:50,st:10},
 {k:"neon",n:"نيون",h0:120,h1:330,s0:96,s1:100,l0:70,l1:90,gl:58,st:5},
 {k:"pastel",n:"باستيل",h0:10,h1:330,s0:44,s1:62,l0:86,l1:94,gl:72,st:34},
 {k:"cinema",n:"سينمائي",hs:[22,32,190,200,28,182,206,36,196,24],h0:18,h1:206,s0:58,s1:86,l0:62,l1:80,gl:44,st:8},
 {k:"egypt",n:"مصري تحريري",hs:[42,48,36,198,206,190,30,212,45,200],h0:34,h1:212,s0:48,s1:78,l0:60,l1:78,gl:42,st:14},
 {k:"mono",n:"مونو",h0:220,h1:220,s0:0,s1:8,l0:78,l1:96,gl:56,st:6},
 {k:"contrast",n:"تباين عالي",h0:0,h1:60,s0:88,s1:100,l0:72,l1:88,gl:50,st:0},
 {k:"candy",n:"كاندي",h0:288,h1:360,s0:70,s1:94,l0:70,l1:86,gl:56,st:12},
 {k:"earth",n:"ترابي",h0:24,h1:120,s0:34,s1:56,l0:62,l1:78,gl:40,st:16},
 {k:"ocean",n:"محيط",h0:186,h1:216,s0:70,s1:96,l0:48,l1:66,gl:36,st:8},
 {k:"ice",n:"جليدي",h0:172,h1:196,s0:36,s1:58,l0:86,l1:95,gl:74,st:30},
 {k:"mint",n:"نعناعي",h0:150,h1:172,s0:52,s1:74,l0:74,l1:88,gl:60,st:18},
 {k:"forest",n:"غابة",h0:96,h1:140,s0:44,s1:68,l0:52,l1:70,gl:34,st:10},
 {k:"sand",n:"رملي",h0:32,h1:44,s0:26,s1:44,l0:78,l1:90,gl:64,st:26},
 {k:"rust",n:"صدأ",h0:10,h1:26,s0:58,s1:80,l0:44,l1:60,gl:30,st:6},
 {k:"berry",n:"توت",h0:306,h1:338,s0:56,s1:82,l0:56,l1:74,gl:38,st:10},
 {k:"violet",n:"بنفسجي",h0:262,h1:288,s0:60,s1:88,l0:62,l1:80,gl:44,st:8},
 {k:"royal",n:"ملكي",h0:246,h1:264,s0:74,s1:96,l0:40,l1:58,gl:28,st:6},
 {k:"sunset",n:"غروب",hs:[12,20,28,336,344,352,8,16,340,348],h0:16,h1:348,s0:76,s1:98,l0:58,l1:76,gl:44,st:8}
];
const PAL_VARS=["فاتح","غامق","هادئ","جريء","كلاسيك","عصري","ناعم","قوي","مضيء","عميق"];
const PALETTES=(()=>{
 const out=[];
 /* فاصل بسيط بين لونين على عجلة HSL — بيستخدم عشان نضمن مفيش لوحة مكررة */
 const hd=(a,b)=>{let d=Math.abs(a-b)%360;return d>180?360-d:d};
 const clash=(h,s,l)=>{
  for(const p of out){
   const q=p._hsl;
   if(hd(h,q[0])<9&&Math.abs(s-q[1])<9&&Math.abs(l-q[2])<5)return true;
  }
  return false;
 };
 PAL_FAMS.forEach((f,fi)=>{
  for(let i=0;i<10;i++){
   const t=i/9;
   const h0=f.hs?f.hs[i]:Math.round(f.h0+(f.h1-f.h0)*t);
   const s0=Math.round(f.s0+(f.s1-f.s0)*((i%3)/2));
   const l0=Math.round(f.l0+(f.l1-f.l0)*(i/9));
   let h=h0,s=s0,l=l0,tries=0;
   /* لو اللون قريب من لوحة موجودة، نبعّد الإضاءة شوية لحد ما يبقى مختلف */
   while(fi>=10&&clash(h,s,l)&&tries<8){l=Math.max(28,Math.min(94,l+(tries%2?7:-7)-Math.floor(tries/2)*2));tries++}
   const fill=`hsl(${h} ${s}% ${l}%)`;
   const glow=`hsl(${(h+16)%360} ${Math.min(100,s+8)}% ${Math.max(30,f.gl)}%)`;
   const stroke=`hsl(${h} ${Math.max(12,s-38)}% ${f.st}%)`;
   const icon=`hsl(${(h+34)%360} ${Math.min(100,s+12)}% ${Math.min(78,Math.max(52,l-6))}%)`;
   const p={id:f.k+"-"+(i+1),fam:f.k,famN:f.n,name:f.n+" · "+PAL_VARS[i],fill,glow,stroke,icon,_hsl:[h,s,l]};
   out.push(p);
  }
 });
 out.forEach(p=>{delete p._hsl});
 return out;
})();
let _palSel=null,_palQ="",_palFam="all";
function palApply(p,quiet){
 if(!p)return 0;
 let n=0;
 S.clips.forEach(c=>{
  if(c.type==="text"){c.p.col=p.fill;c.p.glow=p.glow;c.p.stroke=p.stroke;if(!c.p.sw)c.p.sw=.12;n++}
  else if(c.type==="shape"){c.p.col=p.icon;n++}
 });
 S.palId=p.id;
 try{req();buildTL()}catch(e){}
 if(!quiet)toast("اتطبقت اللوحة: "+p.name);
 return n;
}
function palCard(){
 const cur=PALETTES.find(p=>p.id===S.palId);
 return `<div class="ds-card" id="palCard"><div class="ds-hd"><span class="ds-ic">${IG('palette',14)}</span><b>لوحة الألوان</b><span class="ds-badge">${PALETTES.length} لوحة</span></div>
  <p class="ds-note" style="margin-top:0">${cur?("الحالية: <b>"+cur.name+"</b>"):"اختار لوحة تطبّق على كل النصوص (لون + هالة + حد) والأيقونات مرة واحدة."}</p>
  <div class="ds-acts"><button class="ds-btn pri" id="palOpen">${cur?"تغيير اللوحة":"افتح اللوحات"}</button></div></div>`;
}
function palOpen(){
 if(document.getElementById("palOv")){document.getElementById("palOv").remove();return}
 const ov=document.createElement("div");ov.id="palOv";
 ov.style.cssText="position:fixed;inset:0;z-index:330;background:#000b;backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:14px";
 const fams=[["all","الكل"]].concat(PAL_FAMS.map(f=>[f.k,f.n]));
 ov.innerHTML=`<div class="ds-card" style="max-width:760px;width:100%;max-height:90vh;display:flex;flex-direction:column">
  <div class="ds-hd"><span class="ds-ic">${IG('palette',14)}</span><b>لوحات الألوان</b><span class="ds-badge">${PALETTES.length} هوية</span></div>
  <div class="ds-row" style="gap:8px;align-items:center"><input class="ds-in" id="palSearch" placeholder="ابحث بالاسم أو العائلة…" style="flex:1"><button class="ds-btn gh" id="palX" style="flex:0 0 auto">إغلاق</button></div>
  <div class="ds-seg" id="palFams" style="margin-top:8px;flex-wrap:wrap"></div>
  <div id="palGrid" style="margin-top:10px;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(126px,1fr));gap:8px;padding:2px"></div>
  <div class="ds-row" style="margin-top:10px;align-items:center"><span class="ds-note" id="palSelN" style="margin:0;flex:1">اختار لوحة…</span><button class="ds-btn pri" id="palGo" style="flex:0 0 auto" disabled>طبّق على الكل</button></div>
 </div>`;
 document.body.appendChild(ov);
 const grid=ov.querySelector("#palGrid"),famBox=ov.querySelector("#palFams"),selN=ov.querySelector("#palSelN"),go=ov.querySelector("#palGo");
 const paintFams=()=>{famBox.innerHTML="";fams.forEach(([k,l])=>{const b=document.createElement("button");b.textContent=l;if(k===_palFam)b.classList.add("on");b.onclick=()=>{_palFam=k;paintFams();paint()};famBox.appendChild(b)})};
 const paint=()=>{
  const q=_palQ.trim();
  const list=PALETTES.filter(p=>(_palFam==="all"||p.fam===_palFam)&&(!q||p.name.includes(q)||p.famN.includes(q)));
  grid.innerHTML="";
  list.forEach(p=>{
   const b=document.createElement("button");
   b.style.cssText="display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border-radius:14px;cursor:pointer;border:1px solid "+(_palSel===p.id?"#fff":"#ffffff1f")+";background:linear-gradient(160deg,#1b2036,#0f1322);box-shadow:0 6px 14px #0007,inset 0 1px 0 #ffffff1a";
   b.innerHTML=`<span style="font-size:19px;font-weight:800;color:${p.fill};text-shadow:0 0 9px ${p.glow},0 0 2px ${p.glow};-webkit-text-stroke:1px ${p.stroke}">أبجد</span>
    <span style="font-size:10px;color:#a9b7d4">${p.name}</span>
    <span style="display:flex;gap:4px;margin-top:2px"><i style="width:12px;height:12px;border-radius:4px;background:${p.fill};box-shadow:0 0 6px ${p.glow}"></i><i style="width:12px;height:12px;border-radius:4px;background:${p.stroke};border:1px solid #ffffff33"></i><i style="width:12px;height:12px;border-radius:4px;background:${p.icon}"></i></span>`;
   b.onclick=()=>{_palSel=p.id;selN.innerHTML="اللوحة: <b>"+p.name+"</b>";go.disabled=false;paint()};
   grid.appendChild(b);
  });
  if(!list.length)grid.innerHTML='<div class="ds-note" style="grid-column:1/-1;text-align:center;padding:16px">مفيش لوحة بالبحث ده.</div>';
 };
 ov.querySelector("#palSearch").oninput=e=>{_palQ=e.target.value;paint()};
 ov.querySelector("#palX").onclick=()=>ov.remove();
 go.onclick=()=>{const p=PALETTES.find(x=>x.id===_palSel);if(!p)return;const n=palApply(p);ov.remove();try{insp()}catch(e){};toast("اتطبقت على "+n+" عنصر")};
 paintFams();paint();
}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 const c=sel();if(!c||c.type!=="text")return;
 const el=document.getElementById("insp");if(!el||document.getElementById("palCard"))return;
 const wrap=document.createElement("div");wrap.innerHTML=palCard();el.appendChild(wrap.firstChild);
 const b=el.querySelector("#palOpen");if(b)b.onclick=()=>palOpen();
});
window.palOpen=palOpen;window.palApply=palApply;window.PALETTES=PALETTES;
