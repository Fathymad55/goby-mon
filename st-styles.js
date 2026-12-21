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
   chips:"خرافة،حقيقة",
   title:"٣ أسباب بتخلي المونتاج ياخد وقتك",tag:"السبب الأول",sub2:"تعالى نشوف الفرق في ٤٠ ثانية"},
  {id:"D",name:"ورق المكتب — بولارويد وشرايط",
   note:"خلفية كريمي · بولارويد + شرايط ورق مايلة · صفوف ✓ · ماركر أحمر · حركة يد بسيطة",
   pal:{id:"sp_desk",name:"ورق المكتب",fill:"#2B2B2B",glow:"#EFE7D8",stroke:"#C62828",icon:"#2E7D32"},
   bg:"#EFE7D8",ink:"#2B2B2B",accent:"#C62828",badge:"#2E7D32",sub:"#5A5A5A",
   title:"خطة المذاكرة اللي بتفرق فعلًا",tag:"٣ خطوات",sub2:"مراجعة قصيرة، تركيز، نوم كفاية"},
  {id:"B",name:"الذهبي — سلايد تعليمي",
   note:"ذهبي #DEA645 · كيكر فوق العنوان · عنوان غامق مع بلوك كحلي ورا آخر كلمة · كارت كحلي بمعلومات وعلامات صح · دايرة ذهبية",
   pal:{id:"sp_gold",name:"الذهبي",fill:"#2F2D2B",glow:"#DEA645",stroke:"#C08A2E",icon:"#DEA645"},
   bg:"#DEA645",ink:"#2F2D2B",accent:"#C08A2E",badge:"#1E4A5A",sub:"#2F2D2B",
   title:"إزاي تختار تخصصك في ٣ خطوات",tag:"تمهيد سريع",sub2:"اسأل نفسك، جرّب، واسأل حد شغال"},
  {id:"C",name:"الكرسي الذهبي — كادر داكن",
   note:"داكن دافئ #050103 مع ضوء أباجورة #ECC783 · كلمة عرض حمراء #C0392B ورا العنصر · كابشن أبيض صغير",
   pal:{id:"sp_chair",name:"الكرسي الذهبي",fill:"#FFFFFF",glow:"#C0392B",stroke:"#40271B",icon:"#ECC783"},
   bg:"#050103",ink:"#FFFFFF",accent:"#ECC783",badge:"#C0392B",sub:"#FFFFFF",
   title:"الطريق الصح",tag:"حلقة ١",sub2:"مش كل اللي بيلمع دهب"},
  {id:"E",name:"الزجاج الأزرق — لوار ثيرد",
   note:"بارد رمادي #343A44 · كلمة عرض زرقاء #2F6BD8 · شريط اسم زجاجي أزرق #4C7FD1 تحت · كابشن أبيض",
   pal:{id:"sp_glass",name:"الزجاج الأزرق",fill:"#FFFFFF",glow:"#2F6BD8",stroke:"#4C7FD1",icon:"#2F6BD8"},
   bg:"#343A44",ink:"#FFFFFF",accent:"#4C7FD1",badge:"#2F6BD8",sub:"#D6D7DC",
   title:"دليل المبتدئين",tag:"د. سارة — أخصائي",sub2:"٣ حاجات تعملها من أول يوم"},
  {id:"F",name:"النعناعي — مقارنة ✓/✗",
   note:"أخضر نعناعي · قالب مقارنة ✗/✓ · هايلايت أخضر · دايجرام صغير · حركة نظيفة",
   pal:{id:"sp_mint",name:"النعناعي",fill:"#0E3B2A",glow:"#E8F5EC",stroke:"#2E9E5B",icon:"#2E9E5B"},
   bg:"#E8F5EC",ink:"#0E3B2A",accent:"#2E9E5B",badge:"#C62828",sub:"#3D5A4C",
   title:"الطريقة الصح والطريقة الغلط",tag:"مقارنة",sub2:"نفس المهمة — نتيجتين مختلفتين"}
 ];
 const DEF={kind:"A",title:S[0].title,tag:S[0].tag,sub:S[0].sub2,chips:"خرافة،حقيقة",speed:1,dur:6};
 const cur=k=>S.find(x=>x.id===k)||S[0];

 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 const ez=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
 const cl=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));

 /* عرض الحبر الحقيقي للسطر. measureText().width عرض تقدّم بس، والعربي بيتجاوز
    صندوق التقدّم (ج، ح، ي والوصلات)، فكان آخر حرف يخرج بره هامش الأمان. */
 function inkW(x,txt){
  const m=x.measureText(txt);
  const l=Math.abs(m.actualBoundingBoxLeft||0), r=Math.abs(m.actualBoundingBoxRight||0);
  return Math.max(m.width||0,l+r);
 }
 /* لف النص على عرض معيّن */
 function wrap(x,txt,maxW){const out=[];let line="";
  String(txt==null?"":txt).split(/\s+/).filter(Boolean).forEach(w=>{
   const test=line?line+" "+w:w;
   if(inkW(x,test)>maxW&&line){out.push(line);line=w}else line=test});
  if(line)out.push(line);return out}

 /* مقاس خط بيدخل في maxLines سطر جوّه maxW — بيقيس عرض الحبر بعد اللف (أعرض سطر) مش التقدّم */
 function fit(x,txt,maxW,maxLines,size,weight,family){
  const lim=Math.max(2,maxW-Math.max(3,maxW*.008));   /* هامش أمان إضافي صغير */
  let s=size;
  for(let i=0;i<60;i++){
   x.font=weight+" "+Math.round(s)+"px "+family;
   const lines=wrap(x,txt,lim);
   const widest=lines.reduce((m,l)=>Math.max(m,inkW(x,l)),0);
   if(lines.length<=maxLines&&widest<=lim)return {size:Math.round(s),lines:lines};
   s*=0.94;
   if(s<16)break;
  }
  x.font=weight+" "+Math.round(s)+"px "+family;
  return {size:Math.round(s),lines:wrap(x,txt,lim)};
 }

 /* رسم سطر كلمة-كلمة من اليمين للشمال (العربي) مع إظهار تدريجي */
 function drawLineRTL(x,line,cx,y,shown,ink,alphaDim){
  const words=line.split(/\s+/).filter(Boolean);
  const total=x.measureText(line).width;
  let right=cx+total/2;
  const pos=[];
  x.textAlign="right";
  words.forEach(w=>{
   const ww=x.measureText(w).width, sp=x.measureText(" ").width;
   const on=shown>0;
   x.globalAlpha=on?1:alphaDim;
   x.fillStyle=ink;
   x.fillText(w,right,y);
   pos.push({w:w,x:right,width:ww,on:on});
   right-=(ww+sp);
   shown--;
  });
  x.globalAlpha=1;
  return pos;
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
   /* شيبس — اختيارية: بتتكتب في خانة «شرايط» (فاصلة بين كل واحدة)، ولو فاضية مش بتترسم */
   const chips=String(p.chips==null?"":p.chips).split(/[،,|]/).map(t=>t.trim()).filter(Boolean).slice(0,3);
   if(chips.length){
    x.globalAlpha=cl(u,.6,.85);
    x.font='700 '+Math.round(W*.032)+'px "Almarai",sans-serif';
    let cw=0;chips.forEach(c=>cw+=Math.min(IW/2,inkW(x,c)+W*.045)+W*.02);
    let cxp=Math.max(M,(W-cw)/2);
    x.textBaseline="middle";
    chips.forEach((c,i)=>{const w=Math.min(IW/2,inkW(x,c)+W*.045);
     rr(x,cxp,H*.82,w,W*.06,8);x.fillStyle=i?"#fff":s.badge;x.fill();
     x.fillStyle=i?"#10284A":"#fff";x.textAlign="center";x.fillText(c,cxp+w/2,H*.82+W*.03);cxp+=w+W*.02});
    x.globalAlpha=1;
   }
  }

  /* ================= D ================= */
  if(s.id==="D"){
   const pt=cl(u,.04,.3),pop=ez(pt);
   /* بولارويد مضغوط: مساحة الصورة قصيرة ومقصودة، العنوان جواها، والكابشن في الشريط الأبيض تحت */
   const pw=Math.min(W*.82,IW*1.1),ph=pw*0.90,px=(W-pw)/2,py=H*.24;
   x.save();x.translate(px+pw/2,py+ph/2);x.rotate(-0.035);x.scale(.94+.06*pop,.94+.06*pop);
   x.shadowColor="rgba(0,0,0,.22)";x.shadowBlur=W*.05;x.shadowOffsetY=W*.015;
   x.fillStyle="#fff";x.fillRect(-pw/2,-ph/2,pw,ph);x.shadowColor="transparent";
   const innerX=-pw/2+W*.03, innerY=-ph/2+W*.03, innerW=pw-W*.06, innerH=ph-W*.13;
   /* مساحة الصورة: كرافت فاتح + إطار داخلي رفيع عشان تبان مقصودة مش فاضية */
   x.fillStyle="#DCD3C1";x.fillRect(innerX,innerY,innerW,innerH);
   x.strokeStyle="rgba(120,105,80,.35)";x.lineWidth=Math.max(1,W*.002);
   x.strokeRect(innerX+W*.012,innerY+W*.012,innerW-W*.024,innerH-W*.024);
   /* العنوان في نص مساحة الصورة */
   const tf=fit(x,title,innerW-W*.06,3,W*.052,700,'"Cairo",sans-serif');
   const lh=tf.size*1.30, cy=innerY+innerH/2-(tf.lines.length-1)*lh/2;
   x.fillStyle="#2B2B2B";x.textAlign="center";x.textBaseline="middle";
   tf.lines.forEach((ln,i)=>x.fillText(ln,0,cy+i*lh));
   /* كابشن البولارويد في الشريط الأبيض تحت */
   if(tag){const gf=fit(x,tag,innerW,1,W*.032,700,'"Cairo",sans-serif');
    x.fillStyle="#6A6A6A";x.fillText(tag,0,ph/2-W*.065)}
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
    const m=x.measureText(ln);
    const ink=Math.max(m.width||0,Math.abs(m.actualBoundingBoxLeft||0)+Math.abs(m.actualBoundingBoxRight||0));
    const padX=Math.max(W*.03,hf.size*.16), padY=Math.max(W*.014,hf.size*.12), hl=cl(u,.35,.6);
    if(hl>0){x.globalAlpha=hl;x.fillStyle="#BFE8CB";
     const bx=Math.max(M,(W-ink)/2-padX), bx1=Math.min(W-M,(W+ink)/2+padX);
     rr(x,bx,yy-padY,Math.max(W*.10,bx1-bx),Math.min(hf.size+padY*2,hf.size*1.30),W*.018);x.fill();x.globalAlpha=1}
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

  /* ================= B — سلايد ذهبي تعليمي ================= */
  if(s.id==="B"){
   x.fillStyle="#DEA645";x.fillRect(0,0,W,H);
   x.fillStyle="rgba(255,255,255,.16)";x.beginPath();x.arc(W*.88,H*.10,W*.30,0,7);x.fill();
   x.fillStyle="rgba(192,138,46,.32)";x.fillRect(0,H*.60,W,H*.085);
   x.textAlign="center";x.textBaseline="top";
   /* كيكر */
   if(tag){const kf=fit(x,tag,IW,1,W*.038,700,'"Cairo",sans-serif');
    x.globalAlpha=cl(u,.02,.18);x.fillStyle="#2F2D2B";x.fillText(tag,W/2,H*.19);x.globalAlpha=1}
   /* العنوان: سطر-سطر، وآخر كلمة ببلوك كحلي */
   const hf=fit(x,title,IW,3,W*.082,900,'"Cairo Black","Cairo",sans-serif');
   const totalW=hf.lines.reduce((n,l)=>n+l.split(/\s+/).filter(Boolean).length,0);
   const shownNow=Math.ceil(cl(u,.06,.5)*totalW);
   let yy=H*.27,drawn=0;
   hf.lines.forEach((ln,i)=>{
    const cnt=ln.split(/\s+/).filter(Boolean).length;
    const vis=Math.max(0,Math.min(cnt,shownNow-drawn));
    const last=(i===hf.lines.length-1);
    let pos=null;
    if(last&&vis>0){
     /* نقيس مكان آخر كلمة قبل الرسم عشان البلوك الكحلي */
     const probe=drawLineRTL(x,ln,W/2,yy,0,"#00000000",0);
     const lastW=probe[probe.length-1];
     x.globalAlpha=cl(u,.15,.35);
     x.fillStyle="#1E4A5A";
     rr(x,lastW.x-lastW.width-W*.014,yy-hf.size*.07,lastW.width+W*.028,hf.size*1.16,10);x.fill();
     x.globalAlpha=1;
     pos=drawLineRTL(x,ln,W/2,yy,vis,"#2F2D2B",.18);
     /* آخر كلمة بلون أبيض فوق البلوك */
     if(vis>=cnt){
      const lw=pos[pos.length-1];
      x.textAlign="right";x.fillStyle="#FFFFFF";x.globalAlpha=1;
      x.fillText(lw.w,lw.x,yy);
     }
    }else{
     pos=drawLineRTL(x,ln,W/2,yy,vis,"#2F2D2B",.18);
    }
    drawn+=cnt;yy+=hf.size*1.30;
   });
   /* كارت كحلي بمعلومات */
   const ct=cl(u,.35,.6);
   if(ct>0){
    const cy=H*.66,chh=H*.20;
    x.globalAlpha=ct;x.fillStyle="#1E4A5A";
    rr(x,M,cy,IW,chh,W*.025);x.fill();x.globalAlpha=1;
    const rows=sub.split(/[،,]/).map(r=>r.trim()).filter(Boolean).slice(0,3);
    rows.forEach((r,i)=>{
     const a=cl(u,.42+i*.10,.58+i*.10);if(a<=0)return;
     const ry=cy+chh*(0.26+i*0.26);
     x.globalAlpha=a;
     x.fillStyle="#DEA645";x.textAlign="center";x.textBaseline="middle";
     x.font='900 '+Math.round(W*.030)+'px "Cairo",sans-serif';
     x.fillText("✓",W-M-W*.045,ry);
     const rf=fit(x,r,IW-W*.16,1,W*.040,700,'"Cairo",sans-serif');
     x.fillStyle="#FFFFFF";x.textAlign="right";x.fillText(r,W-M-W*.085,ry);
     x.globalAlpha=1;
    });
   }
   /* دايرة ذهبية */
   x.globalAlpha=cl(u,.7,.9);
   x.strokeStyle="#C08A2E";x.lineWidth=W*.010;
   x.beginPath();x.arc(W/2,H*.925,W*.048,0,7);x.stroke();
   x.fillStyle="#C08A2E";x.beginPath();x.arc(W/2,H*.925,W*.030,0,7);x.fill();
   x.globalAlpha=1;
  }

  /* ================= C — كادر داكن دافئ ================= */
  if(s.id==="C"){
   x.fillStyle="#050103";x.fillRect(0,0,W,H);
   const g=x.createRadialGradient(W*.20,H*.10,0,W*.20,H*.10,W*.95);
   g.addColorStop(0,"rgba(236,199,131,.42)");g.addColorStop(.42,"rgba(64,39,27,.60)");g.addColorStop(1,"rgba(5,1,3,0)");
   x.fillStyle=g;x.fillRect(0,0,W,H);
   /* كلمة العرض الحمراء (طبقة ورا) */
   const df=fit(x,title,IW,2,W*.150,900,'"Lalezar","Cairo Black","Cairo",sans-serif');
   x.globalAlpha=cl(u,.05,.3)*.94;x.fillStyle="#C0392B";x.textAlign="center";x.textBaseline="top";
   let dy=H*.33;
   df.lines.forEach(ln=>{x.fillText(ln,W/2,dy);dy+=df.size*1.16});
   x.globalAlpha=1;
   /* كيكر ذهبي */
   if(tag){const kf=fit(x,tag,IW,1,W*.034,700,'"Cairo",sans-serif');
    x.globalAlpha=cl(u,.02,.2);x.fillStyle="#ECC783";x.textAlign="center";x.textBaseline="top";
    x.fillText(tag,W/2,H*.23);x.globalAlpha=1}
   /* كابشن أبيض صغير وسط الشاشة */
   if(sub){const cf=fit(x,sub,IW,2,W*.040,700,'"Cairo",sans-serif');
    x.globalAlpha=cl(u,.38,.58);x.fillStyle="#FFFFFF";x.textAlign="center";x.textBaseline="top";
    let sy=H*.62;cf.lines.forEach(ln=>{x.fillText(ln,W/2,sy);sy+=cf.size*1.35});
    x.globalAlpha=1}
  }

  /* ================= E — زجاج أزرق + لوار ثيرد ================= */
  if(s.id==="E"){
   const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"#343A44");g.addColorStop(1,"#545257");
   x.fillStyle=g;x.fillRect(0,0,W,H);
   x.fillStyle="rgba(214,215,220,.10)";x.beginPath();x.arc(W*.82,H*.18,W*.42,0,7);x.fill();
   /* كلمة العرض الزرقاء */
   const df=fit(x,title,IW,2,W*.140,900,'"Cairo Black","Cairo",sans-serif');
   x.globalAlpha=cl(u,.05,.3)*.90;x.fillStyle="#2F6BD8";x.textAlign="center";x.textBaseline="top";
   let dy=H*.32;
   df.lines.forEach(ln=>{x.fillText(ln,W/2,dy);dy+=df.size*1.18});
   x.globalAlpha=1;
   /* كابشن أبيض */
   if(sub){const cf=fit(x,sub,IW,2,W*.042,700,'"Cairo",sans-serif');
    x.globalAlpha=cl(u,.35,.55);x.fillStyle="#FFFFFF";x.textAlign="center";x.textBaseline="top";
    let sy=H*.56;cf.lines.forEach(ln=>{x.fillText(ln,W/2,sy);sy+=cf.size*1.35});
    x.globalAlpha=1}
   /* لوار ثيرد زجاجي */
   const lf=cl(u,.25,.45);
   if(lf>0){
    const by=H*.78,bh=H*.135;
    x.globalAlpha=lf;
    x.fillStyle="rgba(76,127,209,.88)";
    rr(x,M,by,IW,bh,W*.030);x.fill();
    x.strokeStyle="rgba(255,255,255,.35)";x.lineWidth=W*.004;
    rr(x,M,by,IW,bh,W*.030);x.stroke();
    /* أيقونة */
    x.fillStyle="rgba(255,255,255,.9)";
    x.beginPath();x.arc(M+W*.055,by+bh/2,W*.026,0,7);x.fill();
    x.fillStyle="#4C7FD1";x.textAlign="center";x.textBaseline="middle";
    x.font='900 '+Math.round(W*.026)+'px "Cairo",sans-serif';
    x.fillText("♥",M+W*.055,by+bh/2);
    /* الاسم والتخصص */
    const parts=tag.split(/[—–-]/).map(t=>t.trim()).filter(Boolean);
    const nm=parts[0]||tag, sp=parts[1]||"";
    const nf=fit(x,nm,IW-W*.16,1,W*.042,900,'"Cairo",sans-serif');
    x.fillStyle="#FFFFFF";x.textAlign="right";x.textBaseline="middle";
    x.fillText(nm,W-M-W*.035,by+bh*(sp?0.36:0.5));
    if(sp){const sf=fit(x,sp,IW-W*.16,1,W*.030,700,'"Cairo",sans-serif');
     x.fillStyle="#D6D7DC";x.fillText(sp,W-M-W*.035,by+bh*0.70)}
    x.globalAlpha=1;
   }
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
   <label class="ds-lab">شرايط تحت (اختياري — فاصلة بين كل واحدة، فاضي = مش بتظهر)</label><input class="ds-in" id="spC" value="${String(p.chips==null?"":p.chips).replace(/"/g,"&quot;")}">
   <div class="ds-acts" style="margin-top:10px">
     <button class="ds-btn pri" id="spApply">طبّق ألوان الستايل على المشروع</button>
   </div>
   <p class="ds-note">كل نص بيتلف ويصغّر أوتوماتيك جوّه هامش أمان ٨٪ — مفيش حرف بيتقص على أي حافة.</p>`;
  const seg=h.querySelector("#spK");
  seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...seg.children].forEach(x=>x.classList.toggle("on",x===b));
   const s=cur(b.dataset.v);
   h.querySelector("#spT").value=s.title;h.querySelector("#spS").value=s.sub2;h.querySelector("#spG").value=s.tag;
   h.querySelector("#spC").value=s.chips||"";
   h.querySelector("#spNote").textContent=s.note;
   ctx.set({kind:b.dataset.v,title:s.title,sub:s.sub2,tag:s.tag,chips:s.chips||""},true)};
  h.querySelector("#spT").oninput=e=>ctx.set({title:e.target.value});
  h.querySelector("#spS").oninput=e=>ctx.set({sub:e.target.value});
  h.querySelector("#spG").oninput=e=>ctx.set({tag:e.target.value});
  h.querySelector("#spC").oninput=e=>ctx.set({chips:e.target.value});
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
