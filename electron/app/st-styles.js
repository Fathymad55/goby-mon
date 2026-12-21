/* ==========================================================
   st-styles.js — ستايلات مونتاج جاهزة (من تحليل ستايلات مرجعية)
   كل ستايل = ألوان + تايبوجرافي + عناصر (بادج/كارت/✓/ماركر) + حركة،
   وبيتطبق على المشروع كله بضغطة (ألوان النصوص + خلفية المشروع).
   كل الرسم بالكود: مفيش صور أو خطوط محمية.

   قاعدة النص: كل نص بيتقاس ويتصغّر ويتلف لحد ما يدخل جوّه هامش الأمان
   (٨٪ من العرض على الأقل) — مفيش حرف بيتقص على أي حافة، والعربي بيتكتب
   كلمة-كلمة من اليمين للشمال صح.
   ========================================================== */
(function(){
 const ID="styles";
 const SAFE=0.08;                 /* هامش الأمان: ٨٪ من العرض على كل حافة */
 const S=[
  {id:"A",name:"Rèvai — كحلي وخمري",
   note:"كحلي #10284A + خمري #EEAD86 + أحمر #CA2142 · عنوان بيتغيّر كلمة-كلمة · بادج أحمر · كروت وشيبس",
   pal:{id:"sp_revai",name:"Rèvai كحلي/خمري",fill:"#FFFFFF",glow:"#10284A",stroke:"#EEAD86",icon:"#EEAD86"},
   bg:"#10284A",ink:"#FFFFFF",accent:"#EEAD86",badge:"#CA2142",sub:"#E7E2E3",
   title:"٣ أسباب بتخلي المونتاج ياخد وقتك",tag:"السبب الأول",sub2:"تعالى نشوف الفرق في ٤٠ ثانية"},
  {id:"D",name:"ورق المكتب — بولارويد وشرايط",
   note:"خلفية كريمي · بولارويد + شرايط ورق مايلة · صفوف ✓ · ماركر أحمر · حركة يد بسيطة",
   pal:{id:"sp_desk",name:"ورق المكتب",fill:"#2B2B2B",glow:"#EFE7D8",stroke:"#C62828",icon:"#2E7D32"},
   bg:"#EFE7D8",ink:"#2B2B2B",accent:"#C62828",badge:"#2E7D32",sub:"#5A5A5A",
   title:"خطة المذاكرة اللي بتفرق فعلًا",tag:"٣ خطوات",sub2:"مراجعة قصيرة، تركيز، نوم كفاية"},
  {id:"F",name:"النعناعي — مقارنة ✓/✗",
   note:"أخضر نعناعي · قالب مقارنة ✗/✓ · هايلايت أخضر · دايجرام صغير · حركة نظيفة",
   pal:{id:"sp_mint",name:"النعناعي",fill:"#0E3B2A",glow:"#E8F5EC",stroke:"#2E9E5B",icon:"#2E9E5B"},
   bg:"#E8F5EC",ink:"#0E3B2A",accent:"#2E9E5B",badge:"#C62828",sub:"#3D5A4C",
   title:"الطريقة الصح والطريقة الغلط",tag:"مقارنة",sub2:"نفس المهمة — نتيجتين مختلفتين"}
 ];
 const DEF={kind:"A",title:S[0].title,tag:S[0].tag,sub:S[0].sub2,speed:1,dur:6};
 const cur=k=>S.find(x=>x.id===k)||S[0];

 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 const ez=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
 const cl=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));

 /* لف النص على عرض معيّن */
 function wrap(x,txt,maxW){const out=[];let line="";
  String(txt==null?"":txt).split(/\s+/).filter(Boolean).forEach(w=>{
   const test=line?line+" "+w:w;
   if(x.measureText(test).width>maxW&&line){out.push(line);line=w}else line=test});
  if(line)out.push(line);return out}

 /* مقاس خط بيدخل في maxLines سطر جوّه maxW — بيصغّر لحد ما يدخل */
 function fit(x,txt,maxW,maxLines,size,weight,family){
  let s=size;
  for(let i=0;i<60;i++){
   x.font=weight+" "+Math.round(s)+"px "+family;
   const lines=wrap(x,txt,maxW);
   const widest=lines.reduce((m,l)=>Math.max(m,x.measureText(l).width),0);
   if(lines.length<=maxLines&&widest<=maxW)return {size:Math.round(s),lines:lines};
   s*=0.94;
   if(s<16)break;
  }
  x.font=weight+" "+Math.round(s)+"px "+family;
  return {size:Math.round(s),lines:wrap(x,txt,maxW)};
 }

 /* رسم سطر كلمة-كلمة من اليمين للشمال (العربي) مع إظهار تدريجي */
 function drawLineRTL(x,line,cx,y,shown,ink,alphaDim){
  const words=line.split(/\s+/).filter(Boolean);
  const total=x.measureText(line).width;
  let right=cx+total/2;
  x.textAlign="right";
  words.forEach(w=>{
   const ww=x.measureText(w).width, sp=x.measureText(" ").width;
   const on=shown>0;
   x.globalAlpha=on?1:alphaDim;
   x.fillStyle=ink;
   x.fillText(w,right,y);
   right-=(ww+sp);
   shown--;
  });
  x.globalAlpha=1;
 }

 function render(cv,p,t){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height,s=cur(p.kind);
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  const M=Math.max(W*SAFE,24),IW=W-M*2;      /* هامش الأمان وعرض النص المتاح */
  const T=(p.dur||6),u=Math.max(0,Math.min(1,t/T));
  const title=String(p.title==null?"":p.title),sub=String(p.sub==null?"":p.sub),tag=String(p.tag==null?"":p.tag);

  /* ---------- خلفية ---------- */
  if(s.id==="A"){
   const g=x.createLinearGradient(0,0,W*.4,H);g.addColorStop(0,"#0F1F36");g.addColorStop(1,"#10284A");
   x.fillStyle=g;x.fillRect(0,0,W,H);
   x.fillStyle="rgba(238,173,134,.10)";x.beginPath();x.arc(W*.85,H*.18,W*.42,0,7);x.fill();
  }else if(s.id==="D"){
   x.fillStyle="#EFE7D8";x.fillRect(0,0,W,H);
   x.fillStyle="rgba(0,0,0,.045)";for(let i=0;i<W;i+=26)for(let j=0;j<H;j+=26)x.fillRect(i,j,2,2);
  }else{
   x.fillStyle="#E8F5EC";x.fillRect(0,0,W,H);
   x.fillStyle="rgba(46,158,91,.10)";x.beginPath();x.arc(W*.15,H*.9,W*.5,0,7);x.fill();
  }

  /* ================= A ================= */
  if(s.id==="A"){
   x.textBaseline="middle";
   /* بادج أحمر — بيتصغّر لو الكلمة طويلة */
   const bt=cl(u,.02,.16);
   if(bt>0&&tag){
    const bf=fit(x,tag,IW-W*.08,1,W*.038,700,'"Almarai","Cairo",sans-serif');
    const tw=Math.min(IW,x.measureText(tag).width+W*.07), th=W*.075;
    x.save();x.globalAlpha=bt;
    rr(x,M,H*.14,tw,th,10);x.fillStyle=s.badge;x.fill();
    x.fillStyle="#fff";x.textAlign="center";
    x.fillText(tag,M+tw/2,H*.14+th/2);
    x.restore();
   }
   /* العنوان: بيتلف ويصغّر لحد ما يدخل، وبيرسم كلمة-كلمة من اليمين */
   x.textBaseline="top";
   const hf=fit(x,title,IW,3,W*.085,900,'"Almarai","Cairo Black",sans-serif');
   const lh=hf.size*1.32;
   let yy=H*.30;
   const totalWords=hf.lines.reduce((n,l)=>n+l.split(/\s+/).filter(Boolean).length,0);
   const shownNow=Math.ceil(cl(u,.08,.55)*totalWords);
   let drawn=0;
   hf.lines.forEach(ln=>{
    const cnt=ln.split(/\s+/).filter(Boolean).length;
    const vis=Math.max(0,Math.min(cnt,shownNow-drawn));
    drawLineRTL(x,ln,W/2,yy,vis,s.ink,.16);
    drawn+=cnt;yy+=lh;
   });
   /* كابشن خمري */
   if(sub){
    const sf=fit(x,sub,IW,2,W*.042,700,'"Almarai",sans-serif');
    x.globalAlpha=cl(u,.45,.7);x.textAlign="center";x.fillStyle=s.accent;x.textBaseline="top";
    sf.lines.forEach((ln,i)=>x.fillText(ln,W/2,yy+W*.045+i*sf.size*1.3));
    x.globalAlpha=1;
   }
   /* شيبس */
   x.globalAlpha=cl(u,.6,.85);
   const chips=["خرافة","حقيقة"];
   const cf=fit(x,"خرافة",IW/2-W*.04,1,W*.032,700,'"Almarai",sans-serif');
   let cw=0;chips.forEach(c=>cw+=Math.min(IW/2,x.measureText(c).width+W*.045)+W*.02);
   let cxp=Math.max(M,(W-cw)/2);
   x.textBaseline="middle";
   chips.forEach((c,i)=>{const w=Math.min(IW/2,x.measureText(c).width+W*.045);
    rr(x,cxp,H*.82,w,W*.06,8);x.fillStyle=i?"#fff":s.badge;x.fill();
    x.fillStyle=i?"#10284A":"#fff";x.textAlign="center";x.fillText(c,cxp+w/2,H*.82+W*.03);cxp+=w+W*.02});
   x.globalAlpha=1;
  }

  /* ================= D ================= */
  if(s.id==="D"){
   const pt=cl(u,.04,.3),pop=ez(pt);
   const pw=Math.min(W*.78,IW*1.1),ph=pw*1.18,px=(W-pw)/2,py=H*.20;
   x.save();x.translate(px+pw/2,py+ph/2);x.rotate(-0.035);x.scale(.94+.06*pop,.94+.06*pop);
   x.shadowColor="rgba(0,0,0,.22)";x.shadowBlur=W*.05;x.shadowOffsetY=W*.015;
   x.fillStyle="#fff";x.fillRect(-pw/2,-ph/2,pw,ph);x.shadowColor="transparent";
   x.fillStyle="#D9D2C4";x.fillRect(-pw/2+W*.03,-ph/2+W*.03,pw-W*.06,pw*.92);
   /* العنوان جوه البولارويد — بيتلف ويصغّر جوّه هامشه الداخلي */
   const innerW=pw-W*.10;
   const tf=fit(x,title,innerW,4,W*.048,700,'"Cairo",sans-serif');
   x.fillStyle="#2B2B2B";x.textAlign="center";x.textBaseline="middle";
   let ty=-ph*.22;
   tf.lines.forEach(ln=>{x.fillText(ln,0,ty);ty+=tf.size*1.32});
   if(tag){const gf=fit(x,tag,innerW,1,W*.030,700,'"Cairo",sans-serif');
    x.fillStyle="#5A5A5A";x.fillText(tag,0,ph*.30)}
   x.restore();
   /* شرايط ورق */
   const ta=cl(u,.18,.4);
   [[W*.16,H*.22,-0.5],[W*.66,H*.30,0.42]].forEach(([sx,sy,rot])=>{
    x.save();x.globalAlpha=ta*.9;x.translate(sx,sy);x.rotate(rot);
    x.fillStyle="rgba(214,199,166,.85)";x.fillRect(-W*.10,-W*.022,W*.20,W*.044);
    x.restore();
   });
   /* صفوف ✓ */
   const rows=sub.split(/[،,]/).map(r=>r.trim()).filter(Boolean).slice(0,3);
   rows.forEach((r,i)=>{
    const a=cl(u,.45+i*.12,.62+i*.12);if(a<=0)return;
    const yy=H*.755+i*W*.080;
    const rf=fit(x,r,IW-W*.09,1,W*.040,700,'"Cairo",sans-serif');
    x.globalAlpha=a;
    x.fillStyle="#2E7D32";x.beginPath();x.arc(M+W*.028,yy,W*.028,0,7);x.fill();
    x.fillStyle="#fff";x.font='900 '+Math.round(W*.032)+'px "Cairo",sans-serif';x.textAlign="center";x.textBaseline="middle";
    x.fillText("✓",M+W*.028,yy+2);
    x.fillStyle="#2B2B2B";x.textAlign="right";x.textBaseline="middle";
    x.fillText(r,W-M,yy);
    x.globalAlpha=1;
   });
   /* ماركر أحمر */
   x.globalAlpha=cl(u,.75,.95);
   x.strokeStyle="#C62828";x.lineWidth=W*.012;x.lineCap="round";
   x.beginPath();x.moveTo(M,H*.915);x.lineTo(W-M,H*.910);x.stroke();
   x.globalAlpha=1;
  }

  /* ================= F ================= */
  if(s.id==="F"){
   const ct=cl(u,.05,.28),pop=ez(ct);
   const cw=IW,ch=H*.34,cx=M,cy=H*.20;
   x.save();x.globalAlpha=pop;x.translate(0,(1-pop)*W*.03);
   x.shadowColor="rgba(14,59,42,.16)";x.shadowBlur=W*.04;x.shadowOffsetY=W*.01;
   x.fillStyle="#fff";rr(x,cx,cy,cw,ch,W*.035);x.fill();x.shadowColor="transparent";
   const rf=fit(x,"الطريقة الغلط",cw-W*.18,1,W*.036,700,'"Cairo",sans-serif');
   x.textAlign="right";x.textBaseline="middle";
   x.fillStyle="#C62828";x.fillText("✗",cx+cw-W*.05,cy+ch*.30);
   x.fillStyle="#0E3B2A";x.fillText("الطريقة الغلط",cx+cw-W*.11,cy+ch*.30);
   x.fillStyle="#2E9E5B";x.fillText("✓",cx+cw-W*.05,cy+ch*.70);
   x.fillStyle="#0E3B2A";x.fillText("الطريقة الصح",cx+cw-W*.11,cy+ch*.70);
   x.restore();
   /* العنوان + الهايلايت */
   const hf=fit(x,title,IW,2,W*.070,900,'"Cairo Black","Cairo",sans-serif');
   let yy=H*.60;
   x.textAlign="center";x.textBaseline="top";
   hf.lines.forEach(ln=>{
    const lw=x.measureText(ln).width, hl=cl(u,.35,.6);
    if(hl>0){x.globalAlpha=hl;x.fillStyle="#BFE8CB";
     rr(x,(W-lw)/2-W*.02,yy-hf.size*.08,lw+W*.04,hf.size*1.18,W*.012);x.fill();x.globalAlpha=1}
    x.fillStyle="#0E3B2A";x.fillText(ln,W/2,yy);yy+=hf.size*1.32;
   });
   /* دايجرام */
   x.globalAlpha=cl(u,.6,.85);
   const dy=H*.84;
   for(let i=0;i<3;i++){
    const dx=M+W*.10+i*W*.18;
    x.strokeStyle="#2E9E5B";x.lineWidth=W*.006;
    if(i<2){x.beginPath();x.moveTo(dx+W*.03,dy);x.lineTo(dx+W*.15,dy);x.stroke()}
    x.fillStyle=i===2?"#2E9E5B":"#fff";x.beginPath();x.arc(dx,dy,W*.030,0,7);x.fill();
    x.strokeStyle="#2E9E5B";x.lineWidth=W*.006;x.stroke();
   }
   /* الكلمة الصغيرة تحت — جوه الهامش */
   if(tag){const tf=fit(x,tag,IW,1,W*.036,700,'"Cairo",sans-serif');
    x.globalAlpha=cl(u,.7,.9);x.fillStyle=s.sub;x.textAlign="center";x.textBaseline="top";
    x.fillText(tag,W/2,H*.90);x.globalAlpha=1}
  }
 }

 function ui(h,ctx){
  const p=ctx.get();
  h.innerHTML=`<label class="ds-lab">الستايل</label>
   <div class="ds-seg" id="spK">${S.map(s=>`<button data-v="${s.id}" class="${p.kind===s.id?"on":""}">${s.name}</button>`).join("")}</div>
   <p class="ds-note" id="spNote">${cur(p.kind).note}</p>
   <label class="ds-lab">العنوان</label><input class="ds-in" id="spT" value="${String(p.title).replace(/"/g,"&quot;")}">
   <label class="ds-lab">سطر تحت / نقاط</label><input class="ds-in" id="spS" value="${String(p.sub).replace(/"/g,"&quot;")}">
   <label class="ds-lab">بادج / كلمة صغيرة</label><input class="ds-in" id="spG" value="${String(p.tag).replace(/"/g,"&quot;")}">
   <div class="ds-acts" style="margin-top:10px">
     <button class="ds-btn pri" id="spApply">طبّق ألوان الستايل على المشروع</button>
   </div>
   <p class="ds-note">كل نص بيتلف ويصغّر أوتوماتيك جوّه هامش أمان ٨٪ — مفيش حرف بيتقص على أي حافة.</p>`;
  const seg=h.querySelector("#spK");
  seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...seg.children].forEach(x=>x.classList.toggle("on",x===b));
   const s=cur(b.dataset.v);
   h.querySelector("#spT").value=s.title;h.querySelector("#spS").value=s.sub2;h.querySelector("#spG").value=s.tag;
   h.querySelector("#spNote").textContent=s.note;
   ctx.set({kind:b.dataset.v,title:s.title,sub:s.sub2,tag:s.tag},true)};
  h.querySelector("#spT").oninput=e=>ctx.set({title:e.target.value});
  h.querySelector("#spS").oninput=e=>ctx.set({sub:e.target.value});
  h.querySelector("#spG").oninput=e=>ctx.set({tag:e.target.value});
  h.querySelector("#spApply").onclick=()=>applyStyle(ctx.get().kind);
 }

 function applyStyle(id){
  const s=cur(id);let n=0;
  try{
   if(typeof window.palApply==="function"){
    const P=window.PALETTES||[];
    let pal=P.find(x=>x.id===s.pal.id);
    if(!pal){pal=s.pal;P.push(pal);window.PALETTES=P}
    n=window.palApply(pal,true)||0;
   }else if(window.S&&window.S.clips){
    window.S.clips.forEach(c=>{if(c.type==="text"){c.p.col=s.pal.fill;c.p.glow=s.pal.glow;c.p.stroke=s.pal.stroke;n++}});
   }
   if(window.S){window.S.bgCol=s.bg;window.S.styleId=s.id}
   if(typeof window.req==="function")window.req();
   if(typeof window.buildTL==="function")window.buildTL();
   if(typeof window.toast==="function")window.toast("اتطبق ستايل «"+s.name+"» على المشروع ("+n+" عنصر نص)");
  }catch(e){try{window.toast&&window.toast("مش قادر أطبق الستايل: "+e.message)}catch(_){}}
  return n;
 }
 window.STYLEPRESETS=S;
 window.STYLES={list:()=>S.map(s=>({id:s.id,name:s.name})),apply:applyStyle};

 STC.reg({id:ID,name:"ستايلات مونتاج جاهزة",cat:"قوالب",icon:IG("palette",16),
  desc:"Rèvai كحلي · ورق المكتب · النعناعي — ألوان وتايبوجرافي وعناصر وحركة",
  help:"اختار الستايل، اكتب العنوان، وأضفه على التايم لاين. زر «طبّق» بيوحّد ألوان المشروع كله على الستايل.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:1080,h:1920}),
  render,ui,destroy(){}
 });
})();
