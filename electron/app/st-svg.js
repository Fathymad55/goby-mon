/* ==========================================================
   st-svg.js — مشاهد SVG قابلة للتعديل (استيراد + تصدير)
   المشهد بيتكتب كود مش بكسلات: بتستورد ملف SVG فيدخل على التايم لاين
   كعنصر، وكل شكل/مسار/تدرّج/نص جواه بيتعدّل لوحده (لون، شفافية، موضع،
   إظهار/إخفاء، وحركة دخول)، وبتصدّره SVG نضيف يفتح في المتصفح وأي
   برنامج تصميم. العربي بيتكتب من اليمين لليمين (direction rtl).
   ========================================================== */
(function(){
 const ID="svgscene";
 const DEF={w:1080,h:1920,bg:"#0b0f16",showBg:1,scale:1,stagger:.35,anim:"fade",
  src:"",els:[],ov:{},dur:6};

 /* ---------- أدوات ---------- */
 const num=v=>{const n=parseFloat(v);return isFinite(n)?n:0};
 function isArabic(s){return /[\u0600-\u06FF]/.test(String(s||""))}
 function mat(a,b,c,d,e,f){return {a:a,b:b,c:c,d:d,e:e,f:f}}
 const I=()=>mat(1,0,0,1,0,0);
 function mul(m,n){ /* m ∘ n */
  return mat(m.a*n.a+m.c*n.b, m.b*n.a+m.d*n.b, m.a*n.c+m.c*n.d, m.b*n.c+m.d*n.d,
             m.a*n.e+m.c*n.f+m.e, m.b*n.e+m.d*n.f+m.f);
 }
 function parseTransform(str){
  let m=I(); if(!str)return m;
  const re=/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;let g;
  while((g=re.exec(str))){
   const k=g[1],v=g[2].split(/[\s,]+/).filter(Boolean).map(Number);
   let t=I();
   if(k==="translate")t=mat(1,0,0,1,num(v[0]),num(v[1]));
   else if(k==="scale")t=mat(v.length>1?num(v[0]):num(v[0]),0,0,v.length>1?num(v[1]):num(v[0]),0,0);
   else if(k==="rotate"){const a=num(v[0])*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
    t=mat(co,si,-si,co,0,0);
    if(v.length>2){const cx=num(v[1]),cy=num(v[2]);t=mul(mat(1,0,0,1,cx,cy),mul(t,mat(1,0,0,1,-cx,-cy)))}
   }else if(k==="matrix")t=mat(num(v[0]),num(v[1]),num(v[2]),num(v[3]),num(v[4]),num(v[5]));
   else if(k==="skewX")t=mat(1,0,Math.tan(num(v[0])*Math.PI/180),1,0,0);
   else if(k==="skewY")t=mat(1,Math.tan(num(v[0])*Math.PI/180),0,1,0,0);
   m=mul(m,t);
  }
  return m;
 }
 function styleOf(el){
  const s=el.getAttribute("style")||"";const o={};
  s.split(";").forEach(kv=>{const i=kv.indexOf(":");if(i>0)o[kv.slice(0,i).trim()]=kv.slice(i+1).trim()});
  return o;
 }
 function attr(el,n){const v=el.getAttribute(n);return v==null?"":v}

 /* ---------- قراءة الملف ---------- */
 function parseSvg(txt){
  const doc=new DOMParser().parseFromString(String(txt||""),"image/svg+xml");
  const root=doc.documentElement;
  if(!root||String(root.nodeName).toLowerCase()!=="svg")throw new Error("الملف مش SVG صالح");
  const vb=(attr(root,"viewBox")||"").split(/[\s,]+/).filter(Boolean).map(Number);
  const W=vb[2]||num(attr(root,"width"))||1080, H=vb[3]||num(attr(root,"height"))||1080;
  const VX=vb[0]||0, VY=vb[1]||0;
  const grads={};
  Array.from(root.querySelectorAll("linearGradient,radialGradient")).forEach(g=>{
   const id=g.getAttribute("id");if(!id)return;
   const stops=Array.from(g.querySelectorAll("stop")).map(s=>{
    const st=styleOf(s);
    return {o:num(s.getAttribute("offset")||st["stop-offset"]||0),
            c:s.getAttribute("stop-color")||st["stop-color"]||"#000",
            a:s.getAttribute("stop-opacity")!=null?num(s.getAttribute("stop-opacity")):(st["stop-opacity"]!=null?num(st["stop-opacity"]):1)};
   });
   grads[id]={type:String(g.nodeName).toLowerCase(),x1:num(g.getAttribute("x1")),y1:num(g.getAttribute("y1")),
    x2:g.getAttribute("x2")!=null?num(g.getAttribute("x2")):1,y2:g.getAttribute("y2")!=null?num(g.getAttribute("y2")):0,
    cx:g.getAttribute("cx")!=null?num(g.getAttribute("cx")):.5,cy:g.getAttribute("cy")!=null?num(g.getAttribute("cy")):.5,
    r:g.getAttribute("r")!=null?num(g.getAttribute("r")):.5,
    units:g.getAttribute("gradientUnits")||"objectBoundingBox",stops:stops};
  });
  const els=[];
  function push(el,tf){
   const tag=String(el.nodeName).toLowerCase();
   const st=styleOf(el);
   const fill=el.getAttribute("fill")||st.fill||"";
   const stroke=el.getAttribute("stroke")||st.stroke||"";
   const e={tag:tag,tf:tf,d:attr(el,"d"),
    fill:fill,stroke:stroke,
    sw:num(el.getAttribute("stroke-width")||st["stroke-width"]||0),
    op:el.getAttribute("opacity")!=null?num(el.getAttribute("opacity")):(st.opacity!=null?num(st.opacity):1),
    fo:el.getAttribute("fill-opacity")!=null?num(el.getAttribute("fill-opacity")):(st["fill-opacity"]!=null?num(st["fill-opacity"]):1),
    x:num(el.getAttribute("x")),y:num(el.getAttribute("y")),
    w:num(el.getAttribute("width")),h:num(el.getAttribute("height")),
    cx:num(el.getAttribute("cx")),cy:num(el.getAttribute("cy")),
    rx:num(el.getAttribute("rx")),ry:num(el.getAttribute("ry")),
    r:num(el.getAttribute("r")),x1:num(el.getAttribute("x1")),y1:num(el.getAttribute("y1")),
    x2:num(el.getAttribute("x2")),y2:num(el.getAttribute("y2")),
    pts:el.getAttribute("points")||"",
    text:tag==="text"?(el.textContent||""):"",
    fs:num(el.getAttribute("font-size")||st["font-size"]||0),
    fw:el.getAttribute("font-weight")||st["font-weight"]||"700",
    ff:el.getAttribute("font-family")||st["font-family"]||"Cairo",
    anchor:el.getAttribute("text-anchor")||st["text-anchor"]||"start",
    grad:fill&&fill.indexOf("url(")===0?(fill.replace(/^url\(#?/,"").replace(/\)$/,"")):"",
    line:false};
   if(tag==="line")e.line=true;
   els.push(e);
  }
  (function walk(node,tf){
   Array.from(node.children).forEach(el=>{
    const tag=String(el.nodeName).toLowerCase();
    if(["defs","style","title","desc","metadata","clippath","mask","filter"].indexOf(tag)>=0)return;
    const t2=mul(tf,parseTransform(el.getAttribute("transform")));
    if(tag==="g"||tag==="a"||tag==="svg"){walk(el,t2);return}
    if(["path","rect","circle","ellipse","line","polyline","polygon","text","tspan","image","use"].indexOf(tag)<0)return;
    push(el,t2);
   });
  })(root,I());
  return {W:W,H:H,vx:VX,vy:VY,els:els,grads:grads};
 }

 /* ---------- الرسم ---------- */
 function pathFor(e){
  if(e.tag==="path")return e.d?new Path2D(e.d):null;
  if(e.tag==="rect"){const p=new Path2D();const r=Math.max(0,Math.min(e.rx||0,Math.min(e.w,e.h)/2));
   if(r>0){p.moveTo(e.x+r,e.y);p.arcTo(e.x+e.w,e.y,e.x+e.w,e.y+e.h,r);p.arcTo(e.x+e.w,e.y+e.h,e.x,e.y+e.h,r);
    p.arcTo(e.x,e.y+e.h,e.x,e.y,r);p.arcTo(e.x,e.y,e.x+e.w,e.y,r);p.closePath()}
   else p.rect(e.x,e.y,e.w,e.h);
   return p}
  if(e.tag==="circle"){const p=new Path2D();p.arc(e.cx,e.cy,e.r,0,7);return p}
  if(e.tag==="ellipse"){const p=new Path2D();p.ellipse(e.cx,e.cy,Math.max(.01,e.rx),Math.max(.01,e.ry||e.rx),0,0,7);return p}
  if(e.tag==="line"){const p=new Path2D();p.moveTo(e.x1,e.y1);p.lineTo(e.x2,e.y2);return p}
  if(e.tag==="polyline"||e.tag==="polygon"){
   const n=(e.pts||"").trim().split(/[\s,]+/).map(Number);if(n.length<4)return null;
   const p=new Path2D();p.moveTo(n[0],n[1]);
   for(let i=2;i+1<n.length;i+=2)p.lineTo(n[i],n[i+1]);
   if(e.tag==="polygon")p.closePath();
   return p}
  return null;
 }
 function paint(x,fill,grad,grads,bbox){
  if(grad&&grads[grad]){
   const g=grads[grad];
   let gr;
   if(g.units==="userSpaceOnUse"){
    gr=g.type==="radialgradient"?x.createRadialGradient(g.cx,g.cy,0,g.cx,g.cy,Math.max(1,g.r))
      :x.createLinearGradient(g.x1,g.y1,g.x2,g.y2);
   }else{
    const bx=bbox.x,by=bbox.y,bw=Math.max(1,bbox.w),bh=Math.max(1,bbox.h);
    gr=g.type==="radialgradient"?x.createRadialGradient(bx+g.cx*bw,by+g.cy*bh,0,bx+g.cx*bw,by+g.cy*bh,Math.max(1,g.r*Math.max(bw,bh)))
      :x.createLinearGradient(bx+g.x1*bw,by+g.y1*bh,bx+g.x2*bw,by+g.y2*bh);
   }
   (g.stops||[]).forEach(s=>{try{gr.addColorStop(Math.max(0,Math.min(1,s.o)),s.c)}catch(e){}});
   return gr;
  }
  return fill||"#888";
 }
 function render(cv,p,t){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  if(p.showBg){x.fillStyle=p.bg||"#0b0f16";x.fillRect(0,0,W,H)}
  const sc=Math.min(W/(p.w||W),H/(p.h||H))*(p.scale||1);
  const ox=(W-(p.w||W)*sc)/2, oy=(H-(p.h||H)*sc)/2;
  const els=p.els||[],ov=p.ov||{};
  const T=(p.dur||6),u=Math.max(0,Math.min(1,t/T));
  x.save();x.translate(ox,oy);x.scale(sc,sc);
  els.forEach((e,i)=>{
   const o=ov[i]||{};
   if(o.hide)return;
   const n=els.length||1;
   const stg=(p.stagger==null?.35:p.stagger);
   const span=Math.max(.15,1-stg*(n-1)/Math.max(1,n));
   const a0=Math.min(.95,i*stg/Math.max(1,n)), a1=Math.min(1,a0+span/Math.max(1,n)+.18);
   const k=(p.anim==="none")?1:Math.max(0,Math.min(1,(u-a0)/(a1-a0||1)));
   if(k<=0)return;
   const ez=1-Math.pow(1-k,3);
   x.save();
   const m=e.tf||I();
   x.transform(m.a,m.b,m.c,m.d,m.e,m.f);
   const dx=(o.dx||0)+(p.anim==="slide"?(1-ez)*(p.w||W)*.12:0);
   const dy=o.dy||0;
   x.translate(dx,dy);
   x.globalAlpha=(e.op==null?1:e.op)*(o.op==null?1:o.op)*ez;
   const fill=o.fill||e.fill;
   if(e.tag==="text"){
    const fs=e.fs||Math.max(16,(p.h||H)*.05);
    x.font=(e.fw||"700")+" "+fs+"px "+(e.ff||"Cairo")+', "Cairo", "Almarai", sans-serif';
    x.textBaseline="alphabetic";
    const rtl=isArabic(e.text);
    if(rtl)x.direction="rtl";
    x.textAlign=e.anchor==="middle"?"center":(e.anchor==="end"?"right":"left");
    if(rtl&&e.anchor==="start")x.textAlign="right";
    x.fillStyle=fill||"#fff";
    String(e.text||"").split("\n").forEach((ln,j)=>x.fillText(ln,e.x,e.y+j*fs*1.25));
   }else{
    const path=pathFor(e);
    if(path){
     const bb=(e.tag==="rect")?{x:e.x,y:e.y,w:e.w,h:e.h}
       :(e.tag==="circle")?{x:e.cx-e.r,y:e.cy-e.r,w:e.r*2,h:e.r*2}
       :(e.tag==="ellipse")?{x:e.cx-e.rx,y:e.cy-(e.ry||e.rx),w:e.rx*2,h:(e.ry||e.rx)*2}
       :{x:0,y:0,w:p.w||W,h:p.h||H};
     x.globalAlpha*=(e.fo==null?1:e.fo);
     if(fill&&fill!=="none"){x.fillStyle=paint(x,fill,e.grad,p.grads||{},bb);x.fill(path)}
     if(e.stroke&&e.stroke!=="none"&&e.sw>0){x.strokeStyle=e.stroke;x.lineWidth=e.sw;x.lineJoin="round";x.lineCap="round";x.stroke(path)}
    }
   }
   x.restore();
  });
  x.restore();
 }

 /* ---------- تصدير SVG ---------- */
 function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}
 function exportSvg(p){
  const W=Math.round(p.w||1080),H=Math.round(p.h||1920);
  const els=p.els||[],ov=p.ov||{};
  const out=[];
  out.push('<?xml version="1.0" encoding="UTF-8"?>');
  out.push('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">');
  if(p.showBg)out.push('<rect width="'+W+'" height="'+H+'" fill="'+esc(p.bg||"#0b0f16")+'"/>');
  /* التدرّجات */
  const grads=p.grads||{},gids=Object.keys(grads);
  if(gids.length){
   out.push('<defs>');
   gids.forEach(id=>{const g=grads[id];
    const st=(g.stops||[]).map(s=>'<stop offset="'+(Math.round(s.o*1000)/1000)+'" stop-color="'+esc(s.c)+'"'+(s.a!=null&&s.a<1?' stop-opacity="'+s.a+'"':'')+'/>').join("");
    if(g.type==="radialgradient")out.push('<radialGradient id="'+esc(id)+'" cx="'+g.cx+'" cy="'+g.cy+'" r="'+g.r+'">'+st+'</radialGradient>');
    else out.push('<linearGradient id="'+esc(id)+'" x1="'+g.x1+'" y1="'+g.y1+'" x2="'+g.x2+'" y2="'+g.y2+'">'+st+'</linearGradient>');
   });
   out.push('</defs>');
  }
  els.forEach((e,i)=>{
   const o=ov[i]||{};if(o.hide)return;
   const tf=(e.tf&&(e.tf.a!==1||e.tf.b||e.tf.c||e.tf.d!==1||e.tf.e||e.tf.f))
     ?' transform="matrix('+[e.tf.a,e.tf.b,e.tf.c,e.tf.d,e.tf.e+(o.dx||0),e.tf.f+(o.dy||0)].map(v=>Math.round(v*10000)/10000).join(" ")+')"'
     :((o.dx||o.dy)?' transform="translate('+(o.dx||0)+' '+(o.dy||0)+')"':'');
   const fill=o.fill||e.fill||"none";
   const op=((e.op==null?1:e.op)*(o.op==null?1:o.op));
   const opa=op<1?' opacity="'+(Math.round(op*100)/100)+'"':'';
   if(e.tag==="text"){
    const rtl=isArabic(e.text);
    /* في RTL بداية النص (start) هي الحافة اليمين — فبنصدّر الـanchor زي ما هو
       ومش بنقلبه، وإلا النص بيطلع بره الكادر في المتصفح */
    const anc=(e.anchor==="middle")?"middle":(e.anchor==="end")?"end":"start";
    out.push('<text x="'+e.x+'" y="'+e.y+'" font-family="'+esc(e.ff||"Cairo")+', sans-serif" font-size="'+(e.fs||36)+'" font-weight="'+esc(e.fw||"700")+'" fill="'+esc(fill==="none"?"#fff":fill)+'" text-anchor="'+anc+'"'+(rtl?' direction="rtl"':'')+opa+tf+'>'+esc(e.text)+'</text>');
   }else if(e.tag==="path"){
    out.push('<path d="'+esc(e.d)+'" fill="'+esc(fill)+'"'+(e.stroke&&e.stroke!=="none"?' stroke="'+esc(e.stroke)+'" stroke-width="'+(e.sw||1)+'"':'')+opa+tf+'/>');
   }else if(e.tag==="rect"){
    out.push('<rect x="'+e.x+'" y="'+e.y+'" width="'+e.w+'" height="'+e.h+'"'+(e.rx?' rx="'+e.rx+'"':'')+' fill="'+esc(fill)+'"'+(e.stroke&&e.stroke!=="none"?' stroke="'+esc(e.stroke)+'" stroke-width="'+(e.sw||1)+'"':'')+opa+tf+'/>');
   }else if(e.tag==="circle"){
    out.push('<circle cx="'+e.cx+'" cy="'+e.cy+'" r="'+e.r+'" fill="'+esc(fill)+'"'+opa+tf+'/>');
   }else if(e.tag==="ellipse"){
    out.push('<ellipse cx="'+e.cx+'" cy="'+e.cy+'" rx="'+e.rx+'" ry="'+(e.ry||e.rx)+'" fill="'+esc(fill)+'"'+opa+tf+'/>');
   }else if(e.tag==="line"){
    out.push('<line x1="'+e.x1+'" y1="'+e.y1+'" x2="'+e.x2+'" y2="'+e.y2+'" stroke="'+esc(e.stroke||fill)+'" stroke-width="'+(e.sw||2)+'"'+opa+tf+'/>');
   }else if(e.tag==="polyline"||e.tag==="polygon"){
    out.push('<'+e.tag+' points="'+esc(e.pts)+'" fill="'+esc(e.tag==="polygon"?fill:"none")+'"'+(e.stroke&&e.stroke!=="none"?' stroke="'+esc(e.stroke)+'" stroke-width="'+(e.sw||1)+'"':'')+opa+tf+'/>');
   }
  });
  out.push('</svg>');
  return out.join("\n");
 }
 function download(name,txt){
  const b=new Blob([txt],{type:"image/svg+xml;charset=utf-8"});
  const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=name;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
 }

 /* ---------- واجهة الأداة ---------- */
 function ui(h,ctx){
  const p=ctx.get();
  const els=p.els||[],ov=p.ov||{};
  const rows=els.map((e,i)=>{
   const o=ov[i]||{};
   const nm=e.tag+(e.text?(" · "+String(e.text).slice(0,16)):"");
   return `<div class="ds-row" style="align-items:center;gap:6px;margin:4px 0">
     <label class="ds-chk" style="flex:none"><input type="checkbox" data-hide="${i}" ${o.hide?"checked":""}><span></span></label>
     <span style="flex:1;font-size:11.5px;opacity:.9">${esc(nm)}</span>
     <input type="color" data-fill="${i}" value="${/^#/.test(o.fill||e.fill||"")?(o.fill||e.fill):"#888888"}" style="width:34px;height:24px;padding:0;border:none;background:none">
     <input type="range" data-op="${i}" min="0" max="1" step="0.05" value="${o.op==null?1:o.op}" style="width:64px">
   </div>`;
  }).join("");
  h.innerHTML=`<div class="ds-acts"><button class="ds-btn pri" id="svIn">استورد ملف SVG</button>
    <input type="file" id="svF" accept=".svg,image/svg+xml" style="display:none">
    <button class="ds-btn" id="svOut">صدّر SVG</button></div>
   <p class="ds-note" style="margin:6px 0 2px">${els.length?("العناصر: "+els.length+" — كل واحد بيتعدّل لوحده"):"لسه مفيش مشهد — استورد ملف SVG."}</p>
   <label class="ds-lab">خلفية المشهد</label><input type="color" data-c="bg" value="${p.bg||"#0b0f16"}">
   <label class="ds-chk"><input type="checkbox" id="svBg" ${p.showBg?"checked":""}><span>ارسم الخلفية</span></label>
   <label class="ds-lab">حركة الدخول</label>
   <div class="ds-seg" id="svAnim">${[["fade","ظهور"],["slide","انزلاق"],["none","بدون"]].map(([v,l])=>`<button data-v="${v}" class="${p.anim===v?"on":""}">${l}</button>`).join("")}</div>
   <label class="ds-lab">تباعد الدخول <span class="ds-slv">${p.stagger}</span></label>
   <input type="range" data-k="stagger" min="0" max="1.2" step="0.05" value="${p.stagger}">
   <label class="ds-lab">مقاس المشهد <span class="ds-slv">${p.scale}</span></label>
   <input type="range" data-k="scale" min="0.4" max="1.6" step="0.02" value="${p.scale}">
   <div style="max-height:220px;overflow:auto;margin-top:6px">${rows||""}</div>`;
  const file=h.querySelector("#svF");
  h.querySelector("#svIn").onclick=()=>file.click();
  file.onchange=async e=>{
   const f=e.target.files&&e.target.files[0];if(!f)return;
   try{
    const txt=await f.text();
    const sc=parseSvg(txt);
    ctx.set({src:txt,els:sc.els,grads:sc.grads,w:sc.W,h:sc.H,ov:{}},true);
    try{ui(h,ctx)}catch(_){}
    if(typeof window.toast==="function")window.toast("اتحمّل المشهد: "+sc.els.length+" عنصر");
   }catch(err){if(typeof window.toast==="function")window.toast("مش قادر أقرا الملف: "+err.message)}
   finally{e.target.value=""}
  };
  h.querySelector("#svOut").onclick=()=>{
   try{
    const svg=exportSvg(ctx.get());
    download("scene-"+(Date.now())+".svg",svg);
    if(typeof window.toast==="function")window.toast("اتصدّر SVG نضيف");
   }catch(e){if(typeof window.toast==="function")window.toast("التصدير فشل: "+e.message)}
  };
  h.querySelector("#svBg").onchange=e=>ctx.set({showBg:e.target.checked?1:0},true);
  h.querySelectorAll("input[data-k]").forEach(r=>{
   r.oninput=()=>{const k=r.dataset.k;const lbl=r.previousElementSibling;
    if(lbl&&lbl.querySelector(".ds-slv"))lbl.querySelector(".ds-slv").textContent=r.value;
    ctx.set({[k]:+r.value})}});
  const seg=h.querySelector("#svAnim");
  seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...seg.children].forEach(x=>x.classList.toggle("on",x===b));ctx.set({anim:b.dataset.v},true)};
  h.querySelectorAll("input[type=color][data-c]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  h.querySelectorAll("input[data-fill]").forEach(c=>c.oninput=()=>{
   const i=+c.dataset.fill;const ov2=Object.assign({},ctx.get().ov||{});ov2[i]=Object.assign({},ov2[i]||{},{fill:c.value});
   ctx.set({ov:ov2})});
  h.querySelectorAll("input[data-op]").forEach(c=>c.oninput=()=>{
   const i=+c.dataset.op;const ov2=Object.assign({},ctx.get().ov||{});ov2[i]=Object.assign({},ov2[i]||{},{op:+c.value});
   ctx.set({ov:ov2})});
  h.querySelectorAll("input[data-hide]").forEach(c=>c.onchange=()=>{
   const i=+c.dataset.hide;const ov2=Object.assign({},ctx.get().ov||{});ov2[i]=Object.assign({},ov2[i]||{},{hide:c.checked?1:0});
   ctx.set({ov:ov2},true)});
 }

 window.SVGX={parse:parseSvg,export:exportSvg,download:download};
 STC.reg({id:ID,name:"مشهد SVG قابل للتعديل",cat:"قوالب",icon:IG("code",16),
  desc:"استيراد SVG كعنصر على التايم لاين بعناصره القابلة للتعديل، وتصديره SVG نضيف",
  help:"استورد ملف SVG: كل شكل ومسار ونص جواه بيبقى عنصر لوحده (لون، شفافية، إخفاء، وحركة دخول). زر «صدّر SVG» بينزّل نسخة نضيفة تفتح في المتصفح وأي برنامج تصميم.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>({w:p.w||1080,h:p.h||1920}),
  render,ui,destroy(){}
 });
})();
