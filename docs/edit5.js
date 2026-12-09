/* edit5.js — مجموعات كليبات + سحب متعدد. كود أصلي بتاعنا.
   1) مجموعة: بتخلي الكليبات المحددة تتحرك وتتحدد مع بعض (gid بتتحفظ مع الكليب في المشروع).
   2) سحب متعدد: سحب أي كليب متحدد بيحرك كل المحدد معاه بنفس المسافة. */
(function(){
 const EDIT5={};
 const GC=["#6c8cff","#4ade80","#f472b6","#22d3ee","#fb923c","#ffd166"];
 function gcol(gid){return GC[Math.abs(+gid||0)%GC.length]}
 EDIT5.group=function(){
  const L=(typeof mselList==="function")?mselList():(S.clips.filter(c=>c.id===S.sel));
  if(L.length<2){toast("حدد كليبين على الأقل الأول");return null}
  const gid=(S.uid=(S.uid||1)||1)+0; S.uid++;
  for(const c of L)c.gid=gid;
  try{S.dirty=true}catch(e){}; paint(); try{buildTL()}catch(e){}; toast("مجموعة من "+L.length+" كليب — بيتحركوا مع بعض");
  return gid;
 };
 EDIT5.ungroup=function(){
  const L=(typeof mselList==="function")?mselList():(S.clips.filter(c=>c.id===S.sel));
  let n=0; for(const c of L)if(c.gid!=null){c.gid=null;n++}
  try{S.dirty=true}catch(e){}; paint(); try{buildTL()}catch(e){}; if(n)toast("فك المجموعة ("+n+" كليب)"); else toast("مفيش مجموعة في المحدد");
  return n;
 };
 EDIT5.members=function(c){ return c&&c.gid!=null?S.clips.filter(x=>x.gid===c.gid):(c?[c]:[]) };
 function paint(){
  document.querySelectorAll(".clip").forEach(el=>{
   const c=S.clips.find(x=>x.id==+el.dataset.id); if(!c)return;
   if(c.gid!=null){el.style.boxShadow="inset 0 3px 0 "+gcol(c.gid);el.dataset.gid=c.gid}else if(el.dataset.gid){el.style.boxShadow="";delete el.dataset.gid}
  });
 }
 /* اختيار المجموعة كلها + سحب متعدد */
 function down(e){
  if(e.button>0||e.altKey||e.shiftKey||e.ctrlKey||e.metaKey)return;
  const el=e.target.closest?e.target.closest(".clip"):null; if(!el)return;
  const c=S.clips.find(x=>x.id==+el.dataset.id); if(!c)return;
  const tr=S.tracks.find(t=>t.id===c.track); if(tr&&tr.lock)return;
  let list=[];
  if(c.gid!=null)list=EDIT5.members(c);
  else if((S.msel||[]).includes(c.id)&&(S.msel||[]).length>1)list=S.clips.filter(x=>(S.msel||[]).includes(x.id));
  if(!list.length)return;
  if(c.gid!=null){
   S.msel=list.map(x=>x.id); S.sel=c.id;
   try{buildTL()}catch(_){}; try{insp()}catch(_){}
   el=document.querySelector('.clip[data-id="'+c.id+'"]')||el;
  }
  e.preventDefault(); e.stopPropagation();
  const x0=e.clientX,starts=new Map(list.map(x=>[x.id,x.start])); let moved=false;
  const tip=document.getElementById("ed3Tip")||(()=>{const t=document.createElement("div");t.id="ed3Tip";t.style.cssText="position:fixed;z-index:80;pointer-events:none;background:#000d;color:#fff;font:700 11px/1 Cairo,system-ui,sans-serif;padding:4px 8px;border-radius:7px;border:1px solid #6c8cff;display:none;white-space:nowrap";document.body.appendChild(t);return t})();
  const mv=ev=>{
   let d=(ev.clientX-x0)/(S.zoom||80);
   if(Math.abs(d)>0.005)moved=true;
   const minStart=Math.min(...[...starts.values()]);
   d=Math.max(d,-minStart);
   for(const c2 of list)c2.start=starts.get(c2.id)+d;
   tip.style.display="block"; tip.textContent=list.length+" كليب · "+d.toFixed(2)+"ث";
   tip.style.left=Math.min(innerWidth-130,Math.max(6,ev.clientX-30))+"px"; tip.style.top=Math.max(6,ev.clientY-46)+"px";
   try{buildTL()}catch(_){}
  };
  const up=()=>{
   document.removeEventListener("pointermove",mv,true); document.removeEventListener("pointerup",up,true);
   tip.style.display="none";
   if(moved){try{S.dirty=true}catch(_){};try{buildTL()}catch(_){};try{insp()}catch(_){};try{req()}catch(_){};toast(list.length+" كليب اتحركوا مع بعض")}
  };
  document.addEventListener("pointermove",mv,true); document.addEventListener("pointerup",up,true);
 }
 /* أزرار + قائمة الزر الأيمن */
 function btns(){
  const bar=document.getElementById("tlbar"); if(!bar||document.getElementById("bGrp"))return;
  const mk=(id,txt,title,fn)=>{const b=document.createElement("button");b.id=id;b.title=title;b.textContent=txt;b.onclick=fn;return b};
  const del=document.getElementById("bDel"); const anchor=del&&del.nextSibling?del.nextSibling:null;
  const g=mk("bGrp","مجموعة","مجموعة من المحدد (Ctrl+G)",()=>EDIT5.group());
  const u=mk("bUng","فك","فك المجموعة",()=>EDIT5.ungroup());
  if(anchor){bar.insertBefore(u,anchor);bar.insertBefore(g,anchor)}else{bar.appendChild(g);bar.appendChild(u)}
 }
 function wrapCM(){
  if(typeof showCM!=="function"||showCM.__g5)return;
  const _s=showCM; const w=function(x,y,c){
   _s.apply(this,arguments);
   try{
    const cmEl=document.getElementById("cm"); if(!cmEl||!c)return;
    const add=(t,f)=>{try{if([...cmEl.querySelectorAll("button")].some(x=>(x.textContent||"").trim()===t))return}catch(e){}
     const b=document.createElement("button");b.innerHTML='<span>'+t+'</span>';b.onclick=()=>{try{hideCM()}catch(e){};f()};cmEl.insertBefore(b,cmEl.lastElementChild?cmEl.lastElementChild.previousElementSibling:null)};
    if(c.gid!=null)add("فك المجموعة",()=>EDIT5.ungroup()); else add("اعمل مجموعة من المحدد",()=>EDIT5.group());
   }catch(e){}
  }; w.__g5=1; showCM=w; window.showCM=w;
 }
 document.addEventListener("keydown",e=>{
  if(!(e.ctrlKey||e.metaKey)||e.key.toLowerCase()!=="g")return;
  const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable))return;
  e.preventDefault(); e.shiftKey?EDIT5.ungroup():EDIT5.group();
 });
 function boot(){
  btns(); paint(); wrapCM();
  if(typeof buildTL==="function"&&!buildTL.__g5){const _b=buildTL;const w=function(){const r=_b.apply(this,arguments);paint();return r};w.__g5=1;try{buildTL=w;window.buildTL=w}catch(e){}}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,320)); else setTimeout(boot,320);
 setTimeout(boot,1500);
 document.addEventListener("pointerdown",down,true);
 window.EDIT5=EDIT5;
})();
