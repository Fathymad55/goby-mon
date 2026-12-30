/* ==========================================================
   speedpanel.js — لوحة السرعة والتوقيت لكليب
   كليك يمين على كليب فيديو أو صوت → «السرعة والتوقيت…»
   اللوحة بتغيّر السرعة الحقيقية للكليب (c.p.speed) وتحافظ على نفس
   محتوى المصدر، فطول الكليب في التايم لاين بيتغيّر معاها فعلًا،
   والصوت بيتشغّل بنفس السرعة الجديدة في التشغيل والتصدير.
   Alt + سحب حرف الكليب = إعادة توقيت (retime) بنفس الحساب.
   ========================================================== */
(function(){
 const PR=[.25,.5,1,1.5,2,4];
 const num=v=>Math.round(v*100)/100;
 let box=null,cur=null,ref=null,chips=null,rst=null,retime=false,chipEl=null,cssDone=false;

 /* أقصى محتوى متاح من المصدر بعد نقطة البداية (ثانية) — أو null لو مش معروف */
 function limit(c){
  if(!c)return null;
  const in0=c.p.in||0;let d=null;
  if(c.type==="media"&&c.el&&c.el.tagName==="VIDEO")d=c.el.duration;
  else if(c.type==="audio"&&c.buf)d=c.buf.duration;
  if(!d||!isFinite(d)||d<=0)return null;
  return Math.max(.1,d-in0);
 }

 function elOf(c){return document.querySelector('.clip[data-id="'+c.id+'"]')}

 function paint(){
  if(!box||!cur)return;
  const c=cur,sp=num(c.p.speed||1);
  const d=box.querySelector("#spdD"),s=box.querySelector("#spdS"),v=box.querySelector("#spdV"),r=box.querySelector("#spdR");
  if(d)d.textContent=c.dur.toFixed(2)+"ث";
  if(s)s.textContent=(c.dur*(c.p.speed||1)).toFixed(2)+"ث";
  if(v)v.textContent=sp+"×";
  if(r&&document.activeElement!==r)r.value=Math.min(4,Math.max(.25,sp));
  if(chips)for(const k in chips)chips[k].className="ds-btn "+(Math.abs(sp-+k)<.001?"pri":"gh");
  if(rst)rst.style.display=Math.abs(sp-1)<.001?"none":"";
 }

 /* setSpeed: بيحسب المدة من طول المصدر الأصلي، مش من المدة الحالية */
 function setSpeed(n,commit){
  const c=cur;if(!c||!ref)return;
  if(!ref.snapped){try{snap()}catch(e){};ref.snapped=true}
  const lim=limit(c);
  let nn=clamp(+n||1,.25,8);
  if(lim!=null&&ref.src/nn>lim)nn=clamp(ref.src/lim,.25,8);
  c.p.speed=num(nn);
  c.dur=Math.max(.1,ref.src/nn);
  if(c.start+c.dur>S.dur-1)S.dur=Math.ceil(c.start+c.dur+1);
  const e2=elOf(c);if(e2){e2.style.width=Math.max(14,c.dur*S.zoom)+"px";const b=e2.querySelector(".bdg2");if(b){}}
  paint();
  if(commit){try{buildTL()}catch(e){};try{insp()}catch(e){}}
  try{req()}catch(e){}
 }

 function close(){
  if(box){box.remove();box=null}
  cur=null;ref=null;chips=null;rst=null;
  document.removeEventListener("pointerdown",outside,true);
  document.removeEventListener("keydown",escKey,true);
  document.removeEventListener("scroll",onScroll,true);
 }
 function outside(e){if(box&&!box.contains(e.target))close()}
 function escKey(e){if(e.key==="Escape"){if(retime){e.preventDefault();e.stopPropagation();disarm();return}if(box){e.preventDefault();e.stopPropagation();close()}}}
 function onScroll(){if(box)close()}

 function open(c){
  if(!c)return;
  if(c.type!=="media"&&c.type!=="audio")return toast("السرعة والتوقيت للفيديو والصوت بس");
  close();
  cur=c;const sp=c.p.speed||1;ref={dur:c.dur,sp,src:c.dur*sp,snapped:false};
  const e0=elOf(c),r=e0?e0.getBoundingClientRect():null;
  const W=272;
  box=document.createElement("div");
  box.id="spdP";box.className="ds-card";
  box.style.cssText="position:fixed;z-index:62;width:"+W+"px;direction:rtl;padding:12px 12px 10px;margin:0;visibility:hidden";
  box.innerHTML=
   '<div class="ds-hd" style="margin:0 26px 8px 0"><span class="ds-ic">⏱</span><b>السرعة والتوقيت</b></div>'+
   '<div id="spdPre" style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:0 0 10px"></div>'+
   '<label class="ds-lab" style="display:flex;justify-content:space-between;align-items:center">سرعة مخصصة <b id="spdV" style="color:var(--tx)">1×</b></label>'+
   '<input id="spdR" type="range" min=".25" max="4" step=".05" value="1">'+
   '<div class="ds-lab" style="display:flex;justify-content:space-between"><span>مدة الكليب</span><b id="spdD" style="color:var(--tx)">0</b></div>'+
   '<div class="ds-lab" style="display:flex;justify-content:space-between"><span>محتوى المصدر المستخدم</span><b id="spdS" style="color:var(--tx)">0</b></div>'+
   '<div class="ds-acts" style="display:flex;gap:6px;margin-top:9px"><button class="ds-btn gh" id="spdRst" style="display:none">سرعة طبيعية (1×)</button><button class="ds-btn pri" id="spdArm">إعادة التوقيت بالسحب</button></div>'+
   '<p class="ds-lab" style="line-height:1.75;margin:9px 0 0">«إعادة التوقيت بالسحب» بيشغّل وضع مؤقت: بعدها اسحب حرف أي كليب فيديو أو صوت، والطول والسرعة بيتغيّروا مع بعض. السحب العادي من غير الوضع ده = قص من غير ما السرعة تتغيّر.</p>'+
   '<button id="spdX" title="قفل اللوحة" style="position:absolute;top:6px;left:6px;width:26px;height:26px;padding:0;line-height:1;font-size:15px">×</button>';
  document.body.appendChild(box);
  const pre=box.querySelector("#spdPre");chips={};
  PR.forEach(v=>{const b=document.createElement("button");b.style.cssText="padding:6px 4px;font-size:12px;width:100%";
   b.textContent=v+"×";b.title="سرعة "+v+"×";b.onclick=()=>{setSpeed(v,true)};pre.appendChild(b);chips[v]=b});
  rst=box.querySelector("#spdRst");
  rst.onclick=()=>setSpeed(1,true);
  const armB=box.querySelector("#spdArm");
  if(armB)armB.onclick=()=>{close();arm()};
  box.querySelector("#spdX").onclick=()=>close();
  const rng=box.querySelector("#spdR");
  rng.oninput=()=>setSpeed(+rng.value,false);
  rng.onchange=()=>setSpeed(+rng.value,true);
  paint();
  /* المكان: فوق الكليب لو فيه مساحة، وإلا تحته — بمقاس اللوحة الحقيقي بعد ما اتبنت */
  const bh=box.offsetHeight||240,bw=box.offsetWidth||W;
  let left=r?r.left+Math.min(20,Math.max(0,r.width/2-40)):innerWidth/2-bw/2;
  left=Math.max(8,Math.min(left,innerWidth-bw-8));
  let top=r?r.top-bh-10:120;
  if(top<54)top=Math.min(innerHeight-bh-8,(r?r.bottom+10:120));
  box.style.left=left+"px";box.style.top=Math.max(54,top)+"px";box.style.visibility="";
  document.addEventListener("pointerdown",outside,true);
  document.addEventListener("keydown",escKey,true);
  document.addEventListener("scroll",onScroll,true);
 }

 /* ---- وضع إعادة التوقيت (زي أداة Rate Stretch) ---- */
 function style(){
  if(cssDone)return;cssDone=true;
  const st=document.createElement("style");st.id="spdCss";
  st.textContent="#lanes.rtmode .clip .h{background:var(--ac)!important;width:7px!important;opacity:1!important;cursor:ew-resize!important}#lanes.rtmode .clip{cursor:ew-resize}";
  document.head.appendChild(st);
 }
 function chip(on){
  const ln=document.getElementById("lanes");
  if(!on){if(chipEl){chipEl.remove();chipEl=null}if(ln)ln.classList.remove("rtmode");return}
  if(ln)ln.classList.add("rtmode");
  if(chipEl)return;
  chipEl=document.createElement("div");chipEl.id="rtChip";
  chipEl.style.cssText="position:fixed;z-index:63;left:50%;transform:translateX(-50%);bottom:152px;display:flex;align-items:center;gap:8px;background:#14161ff2;border:1px solid var(--ac);border-radius:999px;padding:6px 8px 6px 12px;box-shadow:0 10px 30px #000b;direction:rtl;font-size:11.5px;font-weight:700;color:var(--tx);white-space:nowrap";
  chipEl.innerHTML="<span>وضع إعادة التوقيت شغال — اسحب حرف الكليب</span>";
  const b=document.createElement("button");b.textContent="إيقاف";b.style.cssText="padding:4px 10px;font-size:11.5px";
  b.onclick=()=>{disarm();try{toast("وضع إعادة التوقيت اتوقف")}catch(e){}};
  chipEl.appendChild(b);document.body.appendChild(chipEl);
 }
 function arm(){style();retime=true;chip(true);try{toast("اسحب حرف أي كليب فيديو أو صوت — الطول والسرعة بيتغيّروا مع بعض")}catch(e){}}
 function disarm(){retime=false;chip(false)}

 window.SPEEDP={open,close,limit,arm,disarm,get retime(){return retime},get current(){return cur}};
})();
