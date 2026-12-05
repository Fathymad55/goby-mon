/* ==========================================================
   st-datacmp.js — مقارنة رقمين (A ضد B) + شرائح تراكب
   عناصر: كارتين بيتحركوا، أرقام بتعدّ، نسبة بينهم، شريط نصيب متحرك،
   جيج، شريط أخبار، كول أوت، سطر مصدر — وخلفية تتقفل لو حبيت تراكبه على فيديو.
   كل حاجة بتتعدّل من اللوحة، والحركة كلها محسوبة من وقت الكليب.
   ========================================================== */
(function(){
 const ID="datacmp";
 const DEF={
  w:1080,h:1920,
  kicker:"مقارنة",title:"قبل وبعد",
  aLabel:"الشهر ده",aVal:81,aSub:"أبريل",bLabel:"الشهر اللي فات",bVal:64,bSub:"مارس",
  suffix:"%",ratioLabel:"الفرق",
  showCards:1,showRatio:1,showBar:1,
  gauge:72,gaugeLabel:"نسبة الإنجاز",showGauge:1,
  ticker:"الرقم زاد 26% • أعلى قراءة في 6 شهور • التفاصيل تحت",showTicker:1,
  callout:"أعلى قراءة",calloutSub:"أبريل — 81%",showCallout:1,
  cite:"المصدر: بيانات الحلقة — تجميع بكود المحرر",showCite:1,
  bgOn:1,bg:"#080b14",fg:"#eef1ff",dim:"#8b93a7",c1:"#6c8cff",c2:"#ff7ab6",ok:"#4ade80",warn:"#ffc442",
  dur:6,spd:1
 };
 const ez=t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3);
 const nf=v=>{
  const a=Math.abs(v);
  if(a>=1e9)return (v/1e9).toFixed(a>=1e10?0:1).replace(/\.0$/,"")+" مليار";
  if(a>=1e6)return (v/1e6).toFixed(a>=1e7?0:1).replace(/\.0$/,"")+" مليون";
  if(a>=1e4)return Math.round(v/1e3)+" ألف";
  return String(Math.round(v*10)/10).replace(/\.0$/,"");
 };
 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}

 function render(cv,p,t,st){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  if(p.bgOn){x.fillStyle=p.bg;x.fillRect(0,0,W,H)}
  const u=Math.min(W,H)/100;
  const pad=Math.round(u*7);
  const spd=Math.max(.1,p.spd||1),tt=t*spd;
  const A=+p.aVal||0,B=+p.bVal||0;
  const hi=Math.max(A,B,1);

  /* ---------- هيدر ---------- */
  if(p.title||p.kicker){
   x.textAlign="right";x.direction="rtl";
   x.fillStyle=p.dim;x.font="600 "+Math.round(u*2.1)+"px Cairo,Tajawal,sans-serif";
   x.fillText(p.kicker||"",W-pad,pad+u*2);
   x.fillStyle=p.fg;x.font="800 "+Math.round(u*4.2)+"px Cairo,Tajawal,sans-serif";
   x.fillText(p.title||"",W-pad,pad+u*7.4);
   const k=ez(Math.min(1,tt/1.1));
   x.strokeStyle=p.c1;x.lineWidth=Math.max(2,u*.5);x.beginPath();
   x.moveTo(W-pad,pad+u*9.2);x.lineTo(W-pad-u*12*k,pad+u*9.2);x.stroke();
  }

  /* ---------- الكارتين ---------- */
  const cardTop=pad+u*14, cardH=u*33, gap=u*4;
  const cardW=(W-pad*2-gap)/2;
  const cw=[A,B];
  const cards=[
   {lbl:p.aLabel,v:A,sub:p.aSub,x:W-pad-cardW,col:p.c1,delay:0},
   {lbl:p.bLabel,v:B,sub:p.bSub,x:pad,col:p.c2,delay:.18}
  ];
  if(p.showCards!==0)cards.forEach((c,i)=>{
   const a=ez(Math.max(0,Math.min(1,(tt-c.delay)/0.55)));
   if(a<=0)return;
   const dy=(1-a)*u*3;
   x.save();x.globalAlpha=a;
   x.fillStyle="#ffffff0a";rr(x,c.x,cardTop+dy,cardW,cardH,u*2.4);x.fill();
   x.strokeStyle=c.col+"55";x.lineWidth=Math.max(1,u*.2);x.stroke();
   /* شريط لون فوق الكارت */
   x.fillStyle=c.col;rr(x,c.x+u*2.4,cardTop+dy+u*2.2,cardW-u*4.8,u*.5,u*.25);x.fill();
   x.textAlign="right";x.direction="rtl";
   x.fillStyle=p.dim;x.font="600 "+Math.round(u*1.9)+"px Cairo,Tajawal,sans-serif";
   x.fillText(c.lbl||"",c.x+cardW-u*2.4,cardTop+dy+u*6.4);
   /* رقم بيعدّ */
   const kv=c.v*ez(Math.max(0,Math.min(1,(tt-c.delay)/1.3)));
   x.fillStyle=p.fg;x.font="800 "+Math.round(u*7.2)+"px Cairo,Tajawal,sans-serif";
   x.fillText(nf(kv)+(p.suffix||""),c.x+cardW-u*2.4,cardTop+dy+u*14.4);
   x.fillStyle=p.dim;x.font="600 "+Math.round(u*1.8)+"px Cairo,Tajawal,sans-serif";
   x.fillText(c.sub||"",c.x+cardW-u*2.4,cardTop+dy+u*18.4);
   /* ميكرو بار جوه الكارت */
   const bw=cardW-u*4.8, bp=Math.min(1,c.v/hi)*ez(Math.max(0,Math.min(1,(tt-c.delay-.25)/1.1)));
   x.fillStyle="#ffffff12";rr(x,c.x+u*2.4,cardTop+dy+cardH-u*7,bw,u*1.5,u*.75);x.fill();
   x.fillStyle=c.col;rr(x,c.x+u*2.4,cardTop+dy+cardH-u*7,bw*bp,u*1.5,u*.75);x.fill();
   x.restore();
  });

  /* ---------- النسبة في النص ---------- */
  let y=p.showCards!==0?cardTop+cardH+u*4:pad+u*2;
  if(p.showRatio){
   const a=ez(Math.max(0,Math.min(1,(tt-.45)/.6)));
   if(a>0){
    const r=B>0?(A/B):0;
    const txt=(p.ratioLabel||"")+"  ×"+(Math.round(r*100)/100).toFixed(2).replace(/0$/,"").replace(/\.$/,"");
    x.textAlign="center";x.direction="rtl";
    x.globalAlpha=a;
    const fs=Math.round(u*2.3);x.font="800 "+fs+"px Cairo,Tajawal,sans-serif";
    const tw=x.measureText(txt).width+u*7;
    const cxm=W/2, cy=y+u*3;
    x.fillStyle=p.warn+"22";rr(x,cxm-tw/2,cy-u*2.6,tw,u*5.2,u*2.6);x.fill();
    x.strokeStyle=p.warn+"66";x.lineWidth=Math.max(1,u*.15);x.stroke();
    x.fillStyle=p.warn;x.fillText(txt,cxm,cy+fs*.36);
    x.globalAlpha=1;
    y+=u*7;
   }
  }

  /* ---------- شريط النصيب ---------- */
  if(p.showBar){
   const a=ez(Math.max(0,Math.min(1,(tt-.6)/.9)));
   const bh=u*2.4, tot=Math.max(1,A+B);
   const share=A/tot;
   x.fillStyle="#ffffff10";rr(x,pad,y+u*1,W-pad*2,bh,bh/2);x.fill();
   const full=W-pad*2;
   const ga=x.createLinearGradient(pad,0,W-pad,0);ga.addColorStop(0,p.c2);ga.addColorStop(1,p.c1);
   const fw=Math.max(u*1.2,full*share*a);
   x.fillStyle=ga;rr(x,W-pad-fw,y+u*1,fw,bh,bh/2);x.fill();
   x.textAlign="center";x.direction="rtl";
   x.fillStyle="#0a0d14";x.font="800 "+Math.round(u*1.5)+"px Cairo,Tajawal,sans-serif";
   if(share*a>.18)x.fillText(Math.round(share*100)+"%",W-pad-fw/2,y+u*1+bh/2+u*.55);
   y+=u*1+bh+u*3;
  } else y+=u*2;

  /* ---------- الكول أوت ---------- */
  if(p.showCallout&&p.callout){
   const a=ez(Math.max(0,Math.min(1,(tt-1.0)/.6)));
   if(a>0){
    const fs=Math.round(u*2.1), fs2=Math.round(u*1.7);
    x.font="800 "+fs+"px Cairo,Tajawal,sans-serif";
    const t1=String(p.callout||""), t2=String(p.calloutSub||"");
    const w1=x.measureText(t1).width;
    x.font="600 "+fs2+"px Cairo,Tajawal,sans-serif";
    const w2=x.measureText(t2).width;
    const bw=Math.max(w1,w2)+u*5, bh=u*8.6;
    const bx=W-pad-bw, by=y+u*1;
    x.globalAlpha=a;
    x.fillStyle="#131a2b";rr(x,bx,by,bw,bh,u*1.8);x.fill();
    x.strokeStyle=p.c1;x.lineWidth=Math.max(1,u*.2);x.stroke();
    /* سنّ المؤشر */
    x.beginPath();x.moveTo(bx+bw-u*6,by+bh);x.lineTo(bx+bw-u*4,by+bh+u*1.6);x.lineTo(bx+bw-u*2.4,by+bh);x.closePath();
    x.fillStyle="#131a2b";x.fill();
    x.textAlign="right";x.direction="rtl";
    x.fillStyle=p.fg;x.font="800 "+fs+"px Cairo,Tajawal,sans-serif";
    x.fillText(t1,bx+bw-u*2.5,by+u*3.4);
    x.fillStyle=p.dim;x.font="600 "+fs2+"px Cairo,Tajawal,sans-serif";
    x.fillText(t2,bx+bw-u*2.5,by+u*6.4);
    x.globalAlpha=1;
    y+=bh+u*3;
   }
  }

  /* ---------- الجيج ---------- */
  const citeH=p.showCite?u*4:0;
  const tickH=p.showTicker?u*5.4+u*2:0;
  const freeTop=y, freeBot=H-pad-citeH-tickH;
  if(p.showGauge){
   const avail=Math.max(u*18,freeBot-freeTop);
   const R=Math.max(u*7,Math.min(u*13,avail*0.33));
   const cx=W/2, cy=freeTop+avail*0.5;
   const a0=Math.PI*0.75,a1=Math.PI*2.25;
   x.lineWidth=Math.max(2,R*.19);x.lineCap="round";
   x.strokeStyle="#ffffff14";x.beginPath();x.arc(cx,cy,R,a0,a1);x.stroke();
   const gv=Math.max(0,Math.min(100,p.gauge||0))*ez(Math.min(1,tt/1.4))/100;
   const g2=x.createLinearGradient(cx-R,0,cx+R,0);g2.addColorStop(0,p.c1);g2.addColorStop(1,p.ok);
   x.strokeStyle=g2;x.beginPath();x.arc(cx,cy,R,a0,a0+(a1-a0)*gv);x.stroke();
   x.textAlign="center";x.fillStyle=p.fg;x.font="800 "+Math.round(R*.44)+"px Cairo,Tajawal,sans-serif";
   x.fillText(Math.round(gv*100)+"%",cx,cy+R*.1);
   x.fillStyle=p.dim;x.font="600 "+Math.round(R*.2)+"px Cairo,Tajawal,sans-serif";
   x.fillText(String(p.gaugeLabel||""),cx,cy+R*.62);
  }

  /* ---------- شريط الأخبار ---------- */
  if(p.showTicker){
   const th=u*5.4,ty=H-pad-citeH-th;
   x.fillStyle="#0e1422";rr(x,pad,ty,W-pad*2,th,th*.28);x.fill();
   x.strokeStyle=p.c1;x.lineWidth=Math.max(1,u*.15);x.stroke();
   x.save();rr(x,pad,ty,W-pad*2,th,th*.28);x.clip();
   const items=String(p.ticker||"").split(/[•\n]+/).map(s=>s.trim()).filter(Boolean);
   const line=items.join("   •   ");
   const fs=Math.round(u*2.1);x.font="700 "+fs+"px Cairo,Tajawal,sans-serif";
   const lw=x.measureText(line).width+u*8;
   const off=((tt*W*0.10)%lw);
   x.textAlign="right";x.fillStyle=p.fg;
   for(let i=0;i<3;i++)x.fillText(line,W-pad-u*2-off+i*lw,ty+th/2+fs*.36);
   x.restore();
  }

  /* ---------- سطر المصدر ---------- */
  if(p.showCite){
   x.textAlign="right";x.fillStyle=p.dim;
   x.font="600 "+Math.round(u*1.7)+"px Cairo,Tajawal,sans-serif";
   x.fillText(String(p.cite||""),W-pad,H-pad*.7);
  }
 }

 function ui(h,ctx){
  const p=ctx.p;
  const box=document.createElement("div");
  const v=k=>String(p[k]==null?"":p[k]).replace(/"/g,"&quot;");
  box.innerHTML=`
   <label class="ds-lab">العنوان</label><input class="ds-in" id="dcT" value="${v("title")}">
   <label class="ds-lab">سطر فوق العنوان</label><input class="ds-in" id="dcK" value="${v("kicker")}">
   <div class="ds-row" style="gap:6px">
    <div style="flex:1"><label class="ds-lab">اسم أ</label><input class="ds-in" id="dcAL" value="${v("aLabel")}"></div>
    <div style="flex:1"><label class="ds-lab">رقم أ</label><input class="ds-in" id="dcAV" type="number" value="${p.aVal||0}"></div>
   </div>
   <div class="ds-row" style="gap:6px">
    <div style="flex:1"><label class="ds-lab">تحت رقم أ</label><input class="ds-in" id="dcAS" value="${v("aSub")}"></div>
    <div style="flex:1"><label class="ds-lab">تحت رقم ب</label><input class="ds-in" id="dcBS" value="${v("bSub")}"></div>
   </div>
   <div class="ds-row" style="gap:6px">
    <div style="flex:1"><label class="ds-lab">اسم ب</label><input class="ds-in" id="dcBL" value="${v("bLabel")}"></div>
    <div style="flex:1"><label class="ds-lab">رقم ب</label><input class="ds-in" id="dcBV" type="number" value="${p.bVal||0}"></div>
   </div>
   <div class="ds-row" style="gap:6px">
    <div style="flex:1"><label class="ds-lab">الوحدة</label><input class="ds-in" id="dcS" value="${v("suffix")}"></div>
    <div style="flex:1"><label class="ds-lab">اسم النسبة</label><input class="ds-in" id="dcRL" value="${v("ratioLabel")}"></div>
   </div>
   <div class="ds-row" style="gap:6px">
    <div style="flex:1"><label class="ds-lab">الجيج (0–100)</label><input class="ds-in" id="dcG" type="number" min="0" max="100" value="${p.gauge||0}"></div>
    <div style="flex:1"><label class="ds-lab">اسم الجيج</label><input class="ds-in" id="dcGL" value="${v("gaugeLabel")}"></div>
   </div>
   <label class="ds-lab">شريط الأخبار (افصل بـ •)</label><textarea class="ds-in" id="dcTK" rows="2">${p.ticker||""}</textarea>
   <label class="ds-lab">كول أوت</label><input class="ds-in" id="dcCO" value="${v("callout")}">
   <input class="ds-in" id="dcCO2" value="${v("calloutSub")}">
   <label class="ds-lab">سطر المصدر</label><input class="ds-in" id="dcCite" value="${v("cite")}">
   <div class="ds-row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
    <button class="ds-btn" id="dcO0">الكروت</button><button class="ds-btn" id="dcO1">النسبة</button><button class="ds-btn" id="dcO2">شريط النصيب</button>
    <button class="ds-btn" id="dcO3">الجيج</button><button class="ds-btn" id="dcO4">شريط الأخبار</button>
    <button class="ds-btn" id="dcO5">كول أوت</button><button class="ds-btn" id="dcO6">سطر المصدر</button>
    <button class="ds-btn" id="dcO7">الخلفية</button>
   </div>`;
  h.appendChild(box);
  const g=id=>box.querySelector("#"+id);
  const set=(k,val)=>{p[k]=val;ctx.touch&&ctx.touch()};
  g("dcT").oninput=e=>set("title",e.target.value);
  g("dcK").oninput=e=>set("kicker",e.target.value);
  g("dcAL").oninput=e=>set("aLabel",e.target.value);
  g("dcAV").oninput=e=>set("aVal",+e.target.value||0);
  g("dcAS").oninput=e=>set("aSub",e.target.value);
  g("dcBL").oninput=e=>set("bLabel",e.target.value);
  g("dcBV").oninput=e=>set("bVal",+e.target.value||0);
  g("dcBS").oninput=e=>set("bSub",e.target.value);
  g("dcS").oninput=e=>set("suffix",e.target.value);
  g("dcRL").oninput=e=>set("ratioLabel",e.target.value);
  g("dcG").oninput=e=>set("gauge",Math.max(0,Math.min(100,+e.target.value||0)));
  g("dcGL").oninput=e=>set("gaugeLabel",e.target.value);
  g("dcTK").oninput=e=>set("ticker",e.target.value);
  g("dcCO").oninput=e=>set("callout",e.target.value);
  g("dcCO2").oninput=e=>set("calloutSub",e.target.value);
  g("dcCite").oninput=e=>set("cite",e.target.value);
  [["dcO0","showCards"],["dcO1","showRatio"],["dcO2","showBar"],["dcO3","showGauge"],["dcO4","showTicker"],["dcO5","showCallout"],["dcO6","showCite"],["dcO7","bgOn"]].forEach(([id,k])=>{
   const b=g(id);const paint=()=>b.classList.toggle("on",!!p[k]);
   paint();b.onclick=()=>{set(k,p[k]?0:1);setTimeout(paint,30)};
  });
 }

 STC.reg({id:ID,name:"مقارنة رقمين (تراكب)",cat:"إنفوجرافيك",icon:IG("chart",16),
  desc:"كارتين A ضد B بأرقام بتعدّ + النسبة بينهم + شريط النصيب + جيج + شريط أخبار + كول أوت + سطر مصدر",
  help:"حط رقم أ ورقم ب والوحدة، والنسبة بتتحسب لوحدها (أ ÷ ب). الشريط بيوضّح نصيب كل رقم من الإجمالي. زر «الخلفية» بيشيل الخلفية الغامقة لو عايز تراكب الشكل فوق فيديو تاني. كل عنصر تقدر تقفله من الزراير تحت.",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
