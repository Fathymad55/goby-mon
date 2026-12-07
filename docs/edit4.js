/* edit4.js — علامات على التايم لاين (markers). كود أصلي بتاعنا.
   إضافة عند المؤشر، ظاهرة على المسطرة، دوس عليها تروحلها، كليك يمين تعدّل/تحذف، وبتتحفظ مع المشروع. */
(function(){
 S.marks=S.marks||[];
 const EDIT4={};
 const COL=["#ffd166","#6c8cff","#4ade80","#f472b6","#22d3ee","#fb923c"];
 const FLAG='<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M6 2.5a1 1 0 0 1 2 0V4h7.2a1.4 1.4 0 0 1 1.1 2.2L14.4 9l1.9 2.8A1.4 1.4 0 0 1 15.2 14H8v7a1 1 0 0 1-2 0Z"/></svg>';
 function ensure(){
  let L=document.getElementById("mkLayer");
  if(L)return L;
  const inner=document.getElementById("inner"); if(!inner)return null;
  L=document.createElement("div"); L.id="mkLayer";
  L.style.cssText="position:absolute;left:0;top:0;bottom:0;right:0;pointer-events:none;z-index:6";
  inner.appendChild(L); return L;
 }
 EDIT4.add=function(t,name){
  t=Math.max(0,+t||0);
  S.uid=(S.uid||1)||1;const mid=S.uid++;const m={id:mid,t,name:(name||"").trim()||("علامة "+(S.marks.length+1)),c:COL[S.marks.length%COL.length]};
  S.marks.push(m); S.marks.sort((a,b)=>a.t-b.t); paint(); try{S.dirty=true}catch(e){}
  return m;
 };
 EDIT4.remove=function(id){ const i=S.marks.findIndex(m=>m.id===id); if(i<0)return false; S.marks.splice(i,1); paint(); try{S.dirty=true}catch(e){} return true };
 EDIT4.rename=function(id,n){ const m=S.marks.find(x=>x.id===id); if(!m)return false; m.name=(n||"").trim()||m.name; paint(); return true };
 EDIT4.move=function(id,t){ const m=S.marks.find(x=>x.id===id); if(!m)return false; m.t=Math.max(0,+t||0); S.marks.sort((a,b)=>a.t-b.t); paint(); return true };
 function paint(){
  const L=ensure(); if(!L)return;
  const z=S.zoom||80;
  L.innerHTML="";
  for(const m of S.marks){
   const w=document.createElement("div");
   w.style.cssText="position:absolute;top:0;bottom:0;width:0;left:"+(m.t*z)+"px";
   const ln=document.createElement("div");
   ln.style.cssText="position:absolute;top:24px;bottom:0;width:0;border-left:1.5px dashed "+m.c+"99";
   const b=document.createElement("button");
   b.dataset.mk=m.id; b.title=m.name+" · "+m.t.toFixed(2)+"ث";
   const px=m.t*z;
   b.style.cssText="position:absolute;top:2px;left:"+(px<52?"2px":"-1px")+";transform:"+(px<52?"none":"translateX(-50%)")+";pointer-events:auto;display:flex;align-items:center;gap:3px;padding:2px 5px;height:20px;border-radius:6px;border:1px solid "+m.c+"aa;background:"+m.c+"22;color:"+m.c+";font:700 10px/1 Cairo,system-ui,sans-serif;cursor:pointer;white-space:nowrap";
   b.innerHTML=FLAG+"<span>"+m.name.replace(/[<>&]/g,"")+"</span>";
   b.onclick=ev=>{ev.stopPropagation();try{seek(m.t)}catch(e){S.t=m.t};};
   b.oncontextmenu=ev=>{ev.preventDefault();ev.stopPropagation();menu(ev.clientX,ev.clientY,m)};
   w.appendChild(ln); w.appendChild(b); L.appendChild(w);
  }
 }
 function menu(x,y,m){
  let d=document.getElementById("mkMenu");
  if(d)d.remove();
  d=document.createElement("div"); d.id="mkMenu";
  d.style.cssText="position:fixed;z-index:90;background:#141a2e;border:1px solid #ffffff22;border-radius:10px;padding:4px;display:flex;flex-direction:column;gap:2px;box-shadow:0 12px 30px #000b;min-width:150px";
  const mk=(t,f)=>{const b=document.createElement("button");b.textContent=t;b.style.cssText="text-align:right;padding:7px 9px;border-radius:7px;background:none;border:0;color:#e8eefc;font:700 12px Cairo,system-ui;cursor:pointer";b.onmouseenter=()=>b.style.background="#ffffff12";b.onmouseleave=()=>b.style.background="none";b.onclick=()=>{d.remove();f()};d.appendChild(b)};
  mk("روح للعلامة",()=>{try{seek(m.t)}catch(e){S.t=m.t}});
  mk("انقلها للمؤشر",()=>{EDIT4.move(m.id,S.t);toast("العلامة اتنقلت لـ "+S.t.toFixed(2)+"ث")});
  mk("غيّر الاسم",()=>{
   d.innerHTML="";
   const inp=document.createElement("input"); inp.value=m.name; inp.type="text";
   inp.style.cssText="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:7px;border:1px solid #ffffff33;background:#0d1224;color:#e8eefc;font:700 12px Cairo,system-ui;direction:rtl";
   const ok=document.createElement("button"); ok.textContent="حفظ"; ok.style.cssText="margin-top:4px;padding:7px 9px;border-radius:7px;border:0;background:#2b6cff;color:#fff;font:700 12px Cairo,system-ui;cursor:pointer";
   const done=()=>{EDIT4.rename(m.id,inp.value);d.remove();toast("اسم العلامة اتغيّر")};
   ok.onclick=done; inp.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();done()}else if(ev.key==="Escape"){ev.preventDefault();d.remove()}};
   d.appendChild(inp); d.appendChild(ok); document.body.appendChild(d); setTimeout(()=>{inp.focus();inp.select()},30);
  });
  mk("حذف العلامة",()=>{EDIT4.remove(m.id);toast("العلامة اتحذفت")});
  d.style.left=Math.min(innerWidth-170,x)+"px"; d.style.top=Math.min(innerHeight-160,y)+"px";
  document.body.appendChild(d);
  setTimeout(()=>document.addEventListener("pointerdown",function h(e){if(!d.contains(e.target)){d.remove();document.removeEventListener("pointerdown",h)}},{once:false}),0);
 }
 function btn(){
  if(document.getElementById("bMark"))return;
  const bar=document.getElementById("tlbar"); if(!bar)return;
  const b=document.createElement("button"); b.id="bMark"; b.title="علامة عند المؤشر (M)";
  b.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style="vertical-align:-2px"><path d="M6 2.5a1 1 0 0 1 2 0V4h7.2a1.4 1.4 0 0 1 1.1 2.2L14.4 9l1.9 2.8A1.4 1.4 0 0 1 15.2 14H8v7a1 1 0 0 1-2 0Z"/></svg> علامة';
  b.onclick=()=>{const m=EDIT4.add(S.t);toast("علامة «"+m.name+"» عند "+m.t.toFixed(2)+"ث")};
  const del=document.getElementById("bDel");
  if(del&&del.nextSibling)bar.insertBefore(b,del.nextSibling); else bar.appendChild(b);
 }
 document.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;
  if((e.key==="m"||e.key==="M"||e.key==="م")&&!e.shiftKey){e.preventDefault();const m=EDIT4.add(S.t);toast("علامة «"+m.name+"» عند "+m.t.toFixed(2)+"ث")}
 });
 function boot(){
  btn(); paint();
  const z=document.getElementById("zoom"); if(z)z.addEventListener("input",paint);
  if(typeof buildTL==="function"&&!buildTL.__mk){const _b=buildTL;const w=function(){const r=_b.apply(this,arguments);paint();return r};w.__mk=1;try{buildTL=w;window.buildTL=w}catch(e){}}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,300)); else setTimeout(boot,300);
 setTimeout(boot,1400);
 window.EDIT4=EDIT4;
})();
