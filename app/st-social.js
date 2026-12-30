/* ==========================================================
   st-social.js — تصميمات السوشيال (منشور / ستوري / غلاف / إعلان)
   كل التصميم بالكود: خلفية متدرجة أو لون، عنوان، سطر، حساب،
   دائرة صورة رمزية، وخطوط أمان للمقاسات. مفيش صور محمية.
   ========================================================== */
(function(){
 const ID="social";
 const DEF={w:1080,h:1080,fmt:"post",title:"عنوان المنشور",sub:"سطر توضيحي قصير",handle:"@goby.mon",
  c1:"#6c8cff",c2:"#ff7ab6",bg:"#0b1020",fg:"#ffffff",style:"gradient",align:"right",safe:1,logo:0,dur:5};
 const FMTS={post:{w:1080,h:1080,n:"منشور مربع 1:1"},story:{w:1080,h:1920,n:"ستوري 9:16"},
  cover:{w:1920,h:1080,n:"غلاف 16:9"},ad:{w:1200,h:628,n:"إعلان 1.91:1"}};

 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}

 function render(cv,p,t){
  const F=FMTS[p.fmt]||FMTS.post;
  if(cv.width!==F.w||cv.height!==F.h){cv.width=F.w;cv.height=F.h}
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  // خلفية
  if(p.style==="gradient"){
   const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);
   x.fillStyle=g;x.fillRect(0,0,W,H);
   for(let i=0;i<3;i++){const r=W*(.35+i*.18);
    const rg=x.createRadialGradient(W*(.2+i*.3),H*(.15+i*.28),0,W*(.2+i*.3),H*(.15+i*.28),r);
    rg.addColorStop(0,"#ffffff22");rg.addColorStop(1,"#ffffff00");x.fillStyle=rg;x.fillRect(0,0,W,H)}
  }else if(p.style==="split"){
   x.fillStyle=p.bg;x.fillRect(0,0,W,H);
   x.fillStyle=p.c1;x.fillRect(0,0,W,H*.42);
   x.fillStyle=p.c2;x.fillRect(0,H*.42,W,H*.06);
  }else{
   x.fillStyle=p.bg;x.fillRect(0,0,W,H);
   x.fillStyle=p.c1+"22";x.beginPath();x.arc(W*.9,H*.1,W*.5,0,7);x.fill();
   x.fillStyle=p.c2+"1c";x.beginPath();x.arc(W*.1,H*.95,W*.45,0,7);x.fill();
  }
  const pad=Math.round(W*.08);
  const right=p.align!=="left";
  x.textAlign=right?"right":"left";
  const ax=right?W-pad:pad;
  // دائرة الحساب
  if(p.logo){
   const r=Math.round(W*.055), cy=pad+r;
   x.beginPath();x.arc(right?W-pad-r:pad+r,cy,r,0,7);x.fillStyle="#ffffff22";x.fill();
   x.lineWidth=Math.max(3,W*.006);x.strokeStyle="#ffffff88";x.stroke();
   x.fillStyle=p.fg;x.font="800 "+Math.round(r*.9)+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";
   x.fillText("G",right?W-pad-r:pad+r,cy+2);x.textAlign=right?"right":"left";
  }
  // العنوان
  const tsize=Math.round(W*(p.fmt==="story"?.085:.075));
  x.textBaseline="alphabetic";
  x.font="900 "+tsize+"px Cairo,Tajawal,system-ui,sans-serif";
  const words=String(p.title||"").split(/\s+/);const lines=[];let line="";
  for(const w of words){const test=line?line+" "+w:w;if(x.measureText(test).width>W-pad*2){lines.push(line);line=w}else line=test}
  if(line)lines.push(line);
  let ty=H*(p.fmt==="story"?.42:.46);
  /* ستايل «مقسوم» بيرسم شريط عند 42–48% من الارتفاع. في 1:1 العنوان كان بيبدأ عند 0.46H
     فالشريط بيقطعه نصين. بننزّل أول سطر تحت الشريط + مسافة عنوان كاملة. */
  if(p.style==="split"){const bandEnd=H*.48;ty=Math.max(ty,bandEnd+tsize*1.15)}
  const gradTxt=()=>{const g=x.createLinearGradient(0,ty-tsize,0,ty);g.addColorStop(0,"#ffffff");g.addColorStop(1,"#ffffffdd");return g};
  lines.slice(0,4).forEach((l,i)=>{
   x.save();
   x.shadowColor="#00000055";x.shadowBlur=W*.02;x.shadowOffsetY=W*.004;
   x.fillStyle=p.style==="gradient"?"#ffffff":p.fg;
   x.fillText(l,ax,ty+i*tsize*1.18);
   x.restore();
  });
  ty+=lines.length*tsize*1.18;
  // سطر تحت
  if(p.sub){
   const ss=Math.round(tsize*.42);
   x.font="600 "+ss+"px Cairo,Tajawal,system-ui,sans-serif";
   x.globalAlpha=.92;x.fillStyle=p.style==="gradient"?"#ffffff":p.fg+"dd";
   x.fillText(p.sub,ax,ty+ss*.6);x.globalAlpha=1;
  }
  // الهاندل
  if(p.handle){
   const hs=Math.round(tsize*.34);
   x.font="700 "+hs+"px system-ui,sans-serif";x.textBaseline="bottom";
   x.fillStyle=p.style==="gradient"?"#ffffffcc":p.fg+"aa";
   x.fillText(p.handle,ax,H-pad);
  }
  // خطوط أمان
  if(p.safe){
   x.setLineDash([W*.02,W*.015]);x.lineWidth=Math.max(2,W*.003);x.strokeStyle="#ffffff44";
   const m=Math.round(W*.05);x.strokeRect(m,m,W-m*2,H-m*2);x.setLineDash([]);
  }
 }

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  h.innerHTML=`<label class="ds-lab">المقاس</label>
   <div class="ds-seg" id="sF">${Object.keys(FMTS).map(k=>`<button data-v="${k}" class="${p.fmt===k?"on":""}">${FMTS[k].n}</button>`).join("")}</div>
   <label class="ds-lab">الستايل</label>
   <div class="ds-seg" id="sS">${[["gradient","متدرج"],["split","مقسوم"],["blobs","دوائر"]].map(([v,l])=>`<button data-v="${v}" class="${p.style===v?"on":""}">${l}</button>`).join("")}</div>
   <label class="ds-lab">العنوان</label><input class="ds-in" id="sT" value="${String(p.title).replace(/"/g,"&quot;")}">
   <label class="ds-lab">سطر تحت</label><input class="ds-in" id="sS2" value="${String(p.sub).replace(/"/g,"&quot;")}">
   <label class="ds-lab">الحساب</label><input class="ds-in" id="sH" value="${String(p.handle).replace(/"/g,"&quot;")}">
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
   </div>
   <div class="ds-acts" style="margin-top:8px">
     <button class="ds-btn" id="sA">محاذاة</button><button class="ds-btn" id="sSf">خطوط الأمان</button><button class="ds-btn" id="sL">دائرة الحساب</button>
   </div>
   <p class="ds-note">تصميم بالكود بالكامل — مفيش صور أو خطوط محمية بحقوق. خطوط الأمان بتساعدك تحط النص بعيد عن حواف المنصات.</p>`;
  const seg=(id,key)=>{const s=h.querySelector(id);s.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...s.children].forEach(x=>x.classList.toggle("on",x===b));ctx.set({[key]:b.dataset.v},true)}};
  seg("#sF","fmt");seg("#sS","style");
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;
   const lbl=h.querySelector(`[data-v="${k}"]`);if(lbl)lbl.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  h.querySelector("#sT").oninput=e=>ctx.set({title:e.target.value});
  h.querySelector("#sS2").oninput=e=>ctx.set({sub:e.target.value});
  h.querySelector("#sH").oninput=e=>ctx.set({handle:e.target.value});
  h.querySelector("#sA").onclick=()=>ctx.set({align:p.align==="left"?"right":"left"},true);
  h.querySelector("#sSf").onclick=()=>ctx.set({safe:p.safe?0:1},true);
  h.querySelector("#sL").onclick=()=>ctx.set({logo:p.logo?0:1},true);
 }

 STC.reg({id:ID,name:"تصميمات سوشيال",cat:"سوشيال",icon:IG("phone",16),
  desc:"منشور مربع، ستوري 9:16، غلاف 16:9، وإعلان — بعنوان وحساب وخطوط أمان",
  help:"اختار المقاس والستايل، اكتب العنوان والحساب. التصميم كله بالكود وجاهز للتصدير أو الإضافة للتايم لاين.",
  defaults:()=>Object.assign({},DEF),
  size:p=>{const F=FMTS[p.fmt]||FMTS.post;return {w:F.w,h:F.h}},
  render,ui,destroy(){}
 });
})();
