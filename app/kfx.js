// ===== per-parameter keyframes (كل معامل له كي فريم) =====
// يدعم: مبالغ عقد الفلاتر (fx.N)، معاملات التدريج (g.XX)، وأي مفتاح رقمي في c.p
(function(){
 if(window.KFX)return;

 // ---- تطبيق الكيفريمات على الكليب قبل الرسم ----
 function apply(c,t){
  if(!c||!c.kf)return c;
  const lt=t-c.start;let o=null,fxDone=false;
  for(const k in c.kf){
   const a=c.kf[k];if(!a||!a.length)continue;
   if(k.indexOf("fx.")===0){
    if(fxDone)continue;fxDone=true;
    if(!c.fx||!c.fx.length)continue;
    const fx=c.fx.map((n,j)=>{const kk="fx."+j;return (c.kf[kk]&&c.kf[kk].length)?Object.assign({},n,{amt:kfVal(c,kk,lt)}):n});
    o=o||Object.assign({},c);o.fx=fx;
   }else if(k.indexOf("g.")===0){
    const gk=k.slice(2);o=o||Object.assign({},c);o.g=Object.assign({},c.g||{});o.g[gk]=kfVal(c,k,lt);
   }
  }
  return o||c;
 }

 // ---- أسماء المعاملات المتاحة ----
 function fxOpts(c){const out=[];(c.fx||[]).forEach((n,i)=>{const N=(window.NODES&&NODES[n.k])||{};out.push(["fx."+i,(i+1)+". "+(N.n||n.k)])});return out}
 function labOf(i){
  let e=i.previousElementSibling;
  while(e&&e.tagName!=="LABEL")e=e.previousElementSibling;
  if(!e)return "";
  const q=e.cloneNode(true);q.querySelectorAll("b").forEach(b=>b.remove());
  return q.textContent.replace(/\s+/g," ").trim();
 }
 function gradeOpts(){
  const out=[];
  document.querySelectorAll("#insp [data-g]").forEach(i=>{
   out.push(["g."+i.dataset.g,"تدريج: "+(labOf(i)||i.dataset.g)]);
  });
  return out;
 }
 function pOpts(c){
  const out=[];
  document.querySelectorAll("#insp input[type=range][data-p]").forEach(i=>{
   const k=i.dataset.p;if(KFP[k])return;
   out.push([k,"خاصية: "+(labOf(i)||k)]);
  });
  return out;
 }
 const nice=k=>{
  if(k.indexOf("fx.")===0){const i=+k.slice(3);return "فلتر "+(i+1)}
  if(k.indexOf("g.")===0)return "تدريج "+k.slice(2);
  if(KFP[k])return KFP[k][0];
  return k;
 };

 // ---- لوحة الكيفريمات لكل معامل ----
 let pickKey="";
 (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
  const c=sel();
  if(!c)return;
  const el=document.getElementById("insp");if(!el)return;
  if(!el.querySelector("#kfxBox")){
   /* قسم واحد للكي فريم: قسم app.js بيحط #kfxBox جواه. لو العنصر نوعه صوت/مؤثر
      (مالوش قسم KFP) بنعمل القسم هنا بعنوانه. */
   if(c.type==="audio"||c.type==="fx")el.insertAdjacentHTML("beforeend",'<h3 style="margin-top:14px">◆ كي فريم</h3><div id="kfxBox"></div>');
   else el.insertAdjacentHTML("beforeend",'<div id="kfxBox"></div>');
  }
  const box=document.getElementById("kfxBox");if(!box)return;
  const lt=Math.max(0,Math.min(c.dur,S.t-c.start));
  const opts=fxOpts(c).concat(gradeOpts()).concat(pOpts(c));
  if(!pickKey||!opts.some(x=>x[0]===pickKey))pickKey=opts[0]?opts[0][0]:"";
  const cur=pickKey;
  let h="";
  if(opts.length){
   h+='<label>اختار المعامل</label><select id="kfxSel" style="width:100%">'+opts.map(([k,n])=>`<option value="${k}" ${k===cur?"selected":""}>${n}</option>`).join("")+'</select>';
   const on=c.kf&&c.kf[cur]&&c.kf[cur].some(a=>Math.abs(a[0]-lt)<.04);
   h+=`<div class="row" style="margin-top:6px"><button id="kfxAdd" style="flex:1;${on?"background:#ff5d8f":""}">◆ ${on?"شيل المفتاح":"حط مفتاح هنا"}</button><button id="kfxGo0" style="flex:1">${IG("refresh",12)} أول مفتاح</button></div>`;
  }
  const act=Object.keys(c.kf||{}).filter(k=>c.kf[k]&&c.kf[k].length);
  if(act.length){
   h+='<label style="margin-top:8px">مفاتيح موجودة ('+act.length+' معامل)</label>';
   for(const k of act){
    const n=c.kf[k].length;
    h+=`<div class="row" style="align-items:center;gap:4px;margin:2px 0"><span style="flex:3;font-size:11px">${nice(k)} <b style="color:#ff5d8f">${n}</b></span><button data-kfxgo="${k}" style="flex:1" title="أول مفتاح">${IG("refresh",12)}</button><button data-kfxdel="${k}" style="flex:1" title="امسح مفاتيح المعامل">${IG("close",12)}</button></div>`;
   }
  }else h+='<div class="ds-note" style="margin-top:6px">لسه مفيش مفاتيح على المعاملات — حط مفتاح، اتحرك في الزمن، غيّر القيمة، وهيتعمل مفتاح تاني تلقائي.</div>';
  box.innerHTML=h;
  const s=document.getElementById("kfxSel");
  if(s)s.onchange=()=>{pickKey=s.value;insp()};
  const add=document.getElementById("kfxAdd");
  if(add)add.onclick=()=>{kfxToggleAny(c,cur)};
  const g0=document.getElementById("kfxGo0");
  if(g0)g0.onclick=()=>{const a=c.kf&&c.kf[cur];if(!a||!a.length)return toast("مفيش مفاتيح للمعامل ده");S.t=c.start+a[0][0];buildTL();insp();req()};
  box.querySelectorAll("[data-kfxgo]").forEach(b=>b.onclick=()=>{const a=c.kf[b.dataset.kfxgo];if(!a||!a.length)return;S.t=c.start+a[0][0];buildTL();insp();req()});
  box.querySelectorAll("[data-kfxdel]").forEach(b=>b.onclick=()=>{snap();delete c.kf[b.dataset.kfxdel];if(c.kf&&!Object.keys(c.kf).length)delete c.kf;buildTL();insp();req();toast("اتشالت مفاتيح المعامل")});
 });

 function kfxToggleAny(c,k){
  if(!k)return;
  const lt=S.t-c.start;
  if(lt<0||lt>c.dur)return toast("حط المؤشر داخل العنصر");
  snap();c.kf=c.kf||{};const a=c.kf[k]=c.kf[k]||[];
  const i=a.findIndex(x=>Math.abs(x[0]-lt)<.04);
  if(i>=0){a.splice(i,1);if(!a.length)delete c.kf[k]}
  else{a.push([lt,kfVal(c,k,lt),kfEase]);a.sort((p,q)=>p[0]-q[0])}
  if(c.kf&&!Object.keys(c.kf).length)delete c.kf;
  buildTL();insp();req();
  toast(i>=0?"اتشال المفتاح":"اتضاف مفتاح — غيّر القيمة بعد ما تتحرك في الزمن");
 }

 window.KFX={apply,keys:()=>Object.keys(KFP)};
})();
