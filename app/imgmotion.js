/* imgmotion.js — حركة جاهزة للصور بضغطة (زووم داخل/خارج، بان، باراللاكس، انجراف).
   بتشتغل بالكيفريمز الموجودة في المحرك: clip.kf = {sc:[[t,v,ease]], x:..., y:...}
   مدة الحركة: مدة الكليب نفسه، أو مدة تحددها (لو أقل من الكليب الحركة بتقف عند نهايتها). */
(function(){
 if(window.IMGMOTION)return;
 const PRESETS=[
  ["zoomin","زووم داخل",{sc:[[0,1],[1,1.16]],x:null,y:null}],
  ["zoomout","زووم خارج",{sc:[[0,1.16],[1,1]]}],
  ["panr","بان يمين",{sc:[[0,1.1],[1,1.1]],x:[[0,.45],[1,.55]]}],
  ["panl","بان شمال",{sc:[[0,1.1],[1,1.1]],x:[[0,.55],[1,.45]]}],
  ["panu","بان لفوق",{sc:[[0,1.1],[1,1.1]],y:[[0,.55],[1,.45]]}],
  ["drift","انجراف خفيف",{sc:[[0,1.03],[1,1.07]],x:[[0,.494],[1,.506]],y:[[0,.506],[1,.494]]}],
  ["parallax","باراللاكس",{sc:[[0,1.05],[1,1.18]],x:[[0,.52],[1,.46]],y:[[0,.5],[1,.52]],par:1}]
 ];
 const DUR_KEY="goby_motion_dur";
 function dur(){const v=+(localStorage.getItem(DUR_KEY)||0);return v>0?v:0}
 function clips(){
  const ids=(window.S&&S.multi&&S.multi.length)?S.multi:[S&&S.sel];
  return (S.clips||[]).filter(c=>ids.indexOf(c.id)>=0&&(c.type==="media"||c.kind==="image"||c.type==="text"));
 }
 function apply(id,forceDur){
  const p=PRESETS.find(x=>x[0]===id); if(!p)return {ok:false,err:"مش موجود"};
  const ids=clips().map(c=>c.id); if(!ids.length)return {ok:false,err:"اختار صورة أو كليب الأول"};
  /* snap() بتعمل نسخة للتراجع، فلازم نمسك العناصر من S.clips بعدها مش قبلها */
  try{window.snap&&snap()}catch(e){}
  const want=forceDur!=null?+forceDur:dur();
  let n=0;
  ids.map(id=>S.clips.find(x=>x.id===id)).filter(Boolean).forEach((c,idx)=>{
   const span=want>0?Math.min(want,c.dur):c.dur;
   const k=c.kf||(c.kf={});
   /* العمق الحقيقي لو الطبقة عليها z3 (كاميرا 3D): القريبة بتتحرك أكتر والبعيدة أقل.
      الطبقة اللي مالهاش عمق بتاخد ترتيب التحديد زي الأول (توافق مع المشاريع القديمة). */
   const _z=(c.p&&c.p.z3!=null&&isFinite(+c.p.z3))?+c.p.z3:null;
   const par=p[2].par?(_z!=null?Math.max(.25,Math.min(2.5,1+(_z/800)*.5)):1+idx*0.5):1;
   const set=(prop,pairs)=>{
    if(!pairs)return;
    k[prop]=pairs.map(([f,v])=>[+(f*span).toFixed(3),v==null?null:v,"smooth"]).filter(r=>r[1]!=null);
    if(!k[prop].length)delete k[prop];
   };
   const base={x:(c.p&&c.p.x!=null?c.p.x:.5),y:(c.p&&c.p.y!=null?c.p.y:.5)};
   set("sc",p[2].sc&&p[2].sc.map(([f,v])=>[f,1+(v-1)*(par)]));
   set("x",p[2].x&&p[2].x.map(([f,v])=>[f,base.x+(v-.5)*par]));
   set("y",p[2].y&&p[2].y.map(([f,v])=>[f,base.y+(v-.5)*par]));
   if(!Object.keys(k).length)delete c.kf;
   n++;
  });
  try{buildTL&&buildTL();insp&&insp();req&&req();save&&save()}catch(e){}
  return {ok:true,n,dur:want||"مدة الكليب"};
 }
 function ui(){
  let ov=document.getElementById("imgMotOv");
  if(ov){ov.remove()}
  ov=document.createElement("div");ov.id="imgMotOv";
  ov.style.cssText="position:fixed;inset:0;z-index:710;background:#0009;display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl";
  ov.innerHTML='<div style="width:min(460px,96vw);background:#141a24;border:1px solid #2b3a52;border-radius:16px;padding:14px;color:#e8eefc;font-family:Cairo,system-ui,sans-serif">'+
   '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><h3 style="margin:0;font-size:15px">حركة الصور</h3><button id="imxX" style="background:#1b2431;border:1px solid #2b3a52;color:#e8eefc;border-radius:8px;padding:4px 10px;cursor:pointer">إغلاق</button></div>'+
   '<div id="imxP" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">'+PRESETS.map(p=>'<button data-p="'+p[0]+'" style="padding:7px 11px;border-radius:10px;border:1px solid #2b3a52;background:#1b2431;color:#e8eefc;font:700 12px Cairo,sans-serif;cursor:pointer">'+p[1]+'</button>').join("")+'</div>'+
   '<div style="display:flex;gap:8px;align-items:center;font-size:12px"><label>مدة الحركة (ثانية)</label><input id="imxD" type="number" min="0.3" step="0.1" value="'+(dur()||"")+'" placeholder="مدة الكليب" style="width:110px;background:#0d131c;color:#e8eefc;border:1px solid #2b3a52;border-radius:9px;padding:6px">'+
   '<span style="color:#8fa2bd;font-size:11px">فاضي = مدة الكليب</span></div>'+
   '<div id="imxS" style="font-size:12px;color:#9fb0cc;margin-top:8px;min-height:18px"></div></div>';
  document.body.appendChild(ov);
  const $=s=>ov.querySelector(s);
  $("#imxX").onclick=()=>ov.remove();
  ov.addEventListener("click",e=>{if(e.target===ov)ov.remove()});
  $("#imxD").onchange=e=>{const v=+e.target.value;try{localStorage.setItem(DUR_KEY,v>0?String(v):"")}catch(x){}};
  $("#imxP").onclick=e=>{
   const b=e.target.closest("[data-p]"); if(!b)return;
   const r=apply(b.dataset.p);
   $("#imxS").textContent=r.ok?("اتطبقت «"+PRESETS.find(p=>p[0]===b.dataset.p)[1]+"» على "+r.n+" عنصر — شغّل المعاينة تشوف الحركة"):r.err;
  };
  return ov;
 }
 window.IMGMOTION={apply,ui,presets:()=>PRESETS.map(p=>p[0])};
 function mount(){
  const tb=document.getElementById("bImgMot");
  if(tb&&!tb.dataset.im){
   tb.dataset.im="1";tb.onclick=()=>ui();
   /* نفس معاملة زرار التوليد: لون مميز والاسم ظاهر جنب الأيقونة */
   if(!document.getElementById("imTbStyle")){
    const st=document.createElement("style");st.id="imTbStyle";
    st.textContent="#top #bImgMot{background:linear-gradient(135deg,#0f766e,#22d3ee)!important;border:1px solid #67e8f9!important;color:#fff!important;box-shadow:0 2px 10px #0f766e66!important}"+
     "#top #bImgMot .tlb{display:inline!important;font-weight:800!important}";
    document.head.appendChild(st);
   }
  }
  if(!window.__imKey){
   window.__imKey=1;
   document.addEventListener("keydown",e=>{
    if(!(e.ctrlKey||e.metaKey)||e.shiftKey||e.altKey)return;
    if(String(e.key).toLowerCase()!=="m")return;
    const t=e.target||{};if(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||"")||t.isContentEditable)return;
    e.preventDefault();ui();
   },true);
  }
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
 setInterval(mount,3000);
})();
