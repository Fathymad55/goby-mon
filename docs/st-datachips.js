/* ==========================================================
   st-datachips.js — شرائح أرقام (تراكب شفاف)
   عناصر مستقلة تقدر تشغّل أي واحدة لوحدها فوق أي فيديو:
   رقم كبير بيعدّ + جيج + شرائح فرق + كول أوت + شريط أخبار + سطر مصدر.
   الخلفية شفافة افتراضيًا. كل حاجة بتتعدّل من اللوحة.
   ========================================================== */
(function(){
 const ID="datachips";
 const DEF={
  w:1080,h:1920,
  anchor:"bottom",           // top | center | bottom
  bgOn:0,bg:"#080b14",
  fg:"#eef1ff",dim:"#8b93a7",c1:"#6c8cff",c2:"#ff7ab6",ok:"#4ade80",warn:"#ffc442",
  showStat:1,statLabel:"إجمالي الحلقة",statVal:310,statSuffix:"%",statFrom:0,
  showGauge:1,gauge:72,gaugeLabel:"نسبة الإنجاز",
  showChips:1,chips:"+12% عن الشهر اللي فات\n+34% عن نفس الفترة",
  showCallout:1,callout:"أعلى رقم",calloutSub:"أبريل — 81%",
  showTicker:1,ticker:"نمو الشهر ده • أعلى رقم في 6 شهور • الحصة من السوق بتزيد",
  showCite:1,cite:"المصدر: بيانات الحلقة — تجميع بكود المحرر",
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
  const anchor=String(p.anchor||"bottom");

  /* نقيس ارتفاع كل عنصر الأول عشان نظبط مكان الكتلة */
  const chips=String(p.chips||"").split(/\n+/).filter(Boolean).slice(0,3);
  const tickItems=String(p.ticker||"").split(/[•\n]+/).map(s=>s.trim()).filter(Boolean);
  const hStat=p.showStat?u*15:0;
  const hGauge=p.showGauge?u*19:0;
  const hChips=p.showChips?chips.length*u*5.6+u*1.4:0;
  const hCall=p.showCallout?u*10:0;
  const hTick=(p.showTicker&&tickItems.length)?u*7:0;
  const hCite=p.showCite?u*4:0;
  const total=hStat+hGauge+hChips+hCall+hTick+hCite;
  const top=anchor==="top"?pad:anchor==="center"?(H-total)/2:H-pad-total;
  let y=top;

  /* ---------- رقم كبير ---------- */
  if(p.showStat){
   const a=ez(Math.min(1,tt/1.0));
   x.save();x.globalAlpha=Math.min(1,tt/.4+0.001);
   x.textAlign="right";x.direction="rtl";
   x.fillStyle=p.dim;x.font="600 "+Math.round(u*2.2)+"px Cairo,Tajawal,sans-serif";
   x.fillText(String(p.statLabel||""),W-pad,y+u*2.4);
   const v=(+p.statFrom||0)+((+p.statVal||0)-(+p.statFrom||0))*a;
   x.fillStyle=p.fg;x.font="800 "+Math.round(u*8.4)+"px Cairo,Tajawal,sans-serif";
   x.fillText(nf(v)+(p.statSuffix||""),W-pad,y+u*11.6);
   x.strokeStyle=p.c1;x.lineWidth=Math.max(2,u*.45);x.beginPath();
   x.moveTo(W-pad,y+u*13.6);x.lineTo(W-pad-u*14*a,y+u*13.6);x.stroke();
   x.restore();
   y+=hStat;
  }

  /* ---------- جيج ---------- */
  if(p.showGauge){
   const R=u*7.4;
   const cx=W/2, cy=y+R*1.08;
   const a0=Math.PI*0.75,a1=Math.PI*2.25;
   x.lineWidth=Math.max(2,u*1.6);x.lineCap="round";
   x.strokeStyle="#ffffff1f";x.beginPath();x.arc(cx,cy,R,a0,a1);x.stroke();
   const gv=Math.max(0,Math.min(100,p.gauge||0))*ez(Math.min(1,tt/1.4))/100;
   const g2=x.createLinearGradient(cx-R,0,cx+R,0);g2.addColorStop(0,p.c1);g2.addColorStop(1,p.ok);
   x.strokeStyle=g2;x.beginPath();x.arc(cx,cy,R,a0,a0+(a1-a0)*gv);x.stroke();
   x.textAlign="center";x.fillStyle=p.fg;x.font="800 "+Math.round(u*3.1)+"px Cairo,Tajawal,sans-serif";
   x.fillText(Math.round(gv*100)+"%",cx,cy+u*.7);
   x.fillStyle=p.dim;x.font="600 "+Math.round(u*1.6)+"px Cairo,Tajawal,sans-serif";
   x.fillText(String(p.gaugeLabel||""),cx,cy+u*3.2);
   y+=hGauge;
  }

  /* ---------- شرائح الفرق ---------- */
  if(p.showChips&&chips.length){
   let cx=W-pad;
   chips.forEach((txt,i)=>{
    const a=ez(Math.max(0,Math.min(1,(tt-.35-i*.2)/.5)));
    if(a<=0)return;
    const fs=Math.round(u*2.0);
    x.font="700 "+fs+"px Cairo,Tajawal,sans-serif";
    const tw=x.measureText(txt).width,chW=tw+u*4.2,chH=u*4.4;
    const dx=(1-a)*u*6;
    x.globalAlpha=a;
    x.fillStyle=i===0?p.ok:p.warn;
    rr(x,cx-chW+dx,y+u*.6,chW,chH,chH/2);x.fill();
    x.fillStyle="#0a0d14";x.textAlign="center";
    x.fillText(txt,cx-chW/2+dx,y+u*.6+chH/2+fs*.36);
    x.globalAlpha=1;x.textAlign="right";
    cx-=chW+u*1.6;
   });
   y+=hChips;
  }

  /* ---------- كول أوت ---------- */
  if(p.showCallout&&p.callout){
   const a=ez(Math.max(0,Math.min(1,(tt-.7)/.55)));
   if(a>0){
    const fs=Math.round(u*2.1),fs2=Math.round(u*1.7);
    x.font="800 "+fs+"px Cairo,Tajawal,sans-serif";
    const t1=String(p.callout||""),t2=String(p.calloutSub||"");
    const w1=x.measureText(t1).width;
    x.font="600 "+fs2+"px Cairo,Tajawal,sans-serif";
    const w2=x.measureText(t2).width;
    const bw=Math.max(w1,w2)+u*5,bh=u*8.4;
    const bx=W-pad-bw;
    x.globalAlpha=a;
    x.fillStyle="#131a2b";rr(x,bx,y+u*.6,bw,bh,u*1.8);x.fill();
    x.strokeStyle=p.c1;x.lineWidth=Math.max(1,u*.2);x.stroke();
    x.beginPath();x.moveTo(bx+bw-u*6,y+u*.6+bh);x.lineTo(bx+bw-u*4,y+u*.6+bh+u*1.6);x.lineTo(bx+bw-u*2.4,y+u*.6+bh);x.closePath();
    x.fillStyle="#131a2b";x.fill();
    x.textAlign="right";x.direction="rtl";
    x.fillStyle=p.fg;x.font="800 "+fs+"px Cairo,Tajawal,sans-serif";
    x.fillText(t1,bx+bw-u*2.5,y+u*3.6);
    x.fillStyle=p.dim;x.font="600 "+fs2+"px Cairo,Tajawal,sans-serif";
    x.fillText(t2,bx+bw-u*2.5,y+u*6.6);
    x.globalAlpha=1;
   }
   y+=hCall;
  }

  /* ---------- شريط الأخبار ---------- */
  if(p.showTicker&&tickItems.length){
   const th=u*5.4;
   x.fillStyle="#0e1422f2";rr(x,pad,y+u*.6,W-pad*2,th,th*.28);x.fill();
   x.strokeStyle=p.c1;x.lineWidth=Math.max(1,u*.15);x.stroke();
   x.save();rr(x,pad,y+u*.6,W-pad*2,th,th*.28);x.clip();
   const line=tickItems.join("   •   ");
   const fs=Math.round(u*2.1);x.font="700 "+fs+"px Cairo,Tajawal,sans-serif";
   const lw=x.measureText(line).width+u*8;
   const off=((tt*W*0.10)%lw);
   x.textAlign="right";x.fillStyle=p.fg;
   for(let i=0;i<3;i++)x.fillText(line,W-pad-u*2-off+i*lw,y+u*.6+th/2+fs*.36);
   x.restore();
   y+=hTick;
  }

  /* ---------- سطر المصدر ---------- */
  if(p.showCite){
   x.textAlign="right";x.fillStyle=p.dim;
   x.font="600 "+Math.round(u*1.7)+"px Cairo,Tajawal,sans-serif";
   x.fillText(String(p.cite||""),W-pad,y+u*2.8);
  }
 }

 function ui(h,ctx){
  const p=ctx.get();
  const box=document.createElement("div");
  const v=k=>String(p[k]==null?"":p[k]).replace(/"/g,"&quot;");
  const opt=(val,label)=>'<option value="'+val+'"'+(String(p.anchor||"bottom")===val?" selected":"")+'>'+label+'</option>';
  box.innerHTML=`
   <label class="ds-lab">مكان الكتلة</label>
   <select class="ds-in" id="dxA">${opt("top","فوق")}${opt("center","وسط")}${opt("bottom","تحت")}</select>
   <div class="ds-row" style="gap:6px">
    <div style="flex:1"><label class="ds-lab">اسم الرقم</label><input class="ds-in" id="dxSL" value="${v("statLabel")}"></div>
    <div style="flex:1"><label class="ds-lab">الرقم</label><input class="ds-in" id="dxSV" type="number" value="${p.statVal||0}"></div>
   </div>
   <div class="ds-row" style="gap:6px">
    <div style="flex:1"><label class="ds-lab">الوحدة</label><input class="ds-in" id="dxSS" value="${v("statSuffix")}"></div>
    <div style="flex:1"><label class="ds-lab">يبدأ العدّ من</label><input class="ds-in" id="dxSF" type="number" value="${p.statFrom||0}"></div>
   </div>
   <div class="ds-row" style="gap:6px">
    <div style="flex:1"><label class="ds-lab">الجيج (0–100)</label><input class="ds-in" id="dxG" type="number" min="0" max="100" value="${p.gauge||0}"></div>
    <div style="flex:1"><label class="ds-lab">اسم الجيج</label><input class="ds-in" id="dxGL" value="${v("gaugeLabel")}"></div>
   </div>
   <label class="ds-lab">شرائح الفرق (سطر لكل شريحة)</label><textarea class="ds-in" id="dxC" rows="2">${p.chips||""}</textarea>
   <label class="ds-lab">كول أوت</label><input class="ds-in" id="dxCO" value="${v("callout")}">
   <input class="ds-in" id="dxCO2" value="${v("calloutSub")}">
   <label class="ds-lab">شريط الأخبار (افصل بـ •)</label><textarea class="ds-in" id="dxTK" rows="2">${p.ticker||""}</textarea>
   <label class="ds-lab">سطر المصدر</label><input class="ds-in" id="dxCite" value="${v("cite")}">
   <div class="ds-row" style="gap:6px;flex-wrap:wrap;margin-top:8px">
    <button class="ds-btn" id="dxO1">الرقم</button><button class="ds-btn" id="dxO2">الجيج</button>
    <button class="ds-btn" id="dxO3">شرائح الفرق</button><button class="ds-btn" id="dxO4">كول أوت</button>
    <button class="ds-btn" id="dxO5">شريط الأخبار</button><button class="ds-btn" id="dxO6">سطر المصدر</button>
    <button class="ds-btn" id="dxO7">الخلفية</button>
   </div>`;
  h.appendChild(box);
  const g=id=>box.querySelector("#"+id);
  const set=(k,val)=>{p[k]=val;ctx.set({[k]:val})};
  g("dxA").onchange=e=>set("anchor",e.target.value);
  g("dxSL").oninput=e=>set("statLabel",e.target.value);
  g("dxSV").oninput=e=>set("statVal",+e.target.value||0);
  g("dxSS").oninput=e=>set("statSuffix",e.target.value);
  g("dxSF").oninput=e=>set("statFrom",+e.target.value||0);
  g("dxG").oninput=e=>set("gauge",Math.max(0,Math.min(100,+e.target.value||0)));
  g("dxGL").oninput=e=>set("gaugeLabel",e.target.value);
  g("dxC").oninput=e=>set("chips",e.target.value);
  g("dxCO").oninput=e=>set("callout",e.target.value);
  g("dxCO2").oninput=e=>set("calloutSub",e.target.value);
  g("dxTK").oninput=e=>set("ticker",e.target.value);
  g("dxCite").oninput=e=>set("cite",e.target.value);
  [["dxO1","showStat"],["dxO2","showGauge"],["dxO3","showChips"],["dxO4","showCallout"],["dxO5","showTicker"],["dxO6","showCite"],["dxO7","bgOn"]].forEach(([id,k])=>{
   const b=g(id);const paint=()=>b.classList.toggle("on",!!p[k]);
   paint();b.onclick=()=>{set(k,p[k]?0:1);setTimeout(paint,30)};
  });
 }

 STC.reg({id:ID,name:"شرائح أرقام (تراكب)",cat:"إنفوجرافيك",icon:IG("chart",16),
  desc:"عناصر مستقلة على خلفية شفافة: رقم كبير بيعدّ، جيج، شرائح فرق، كول أوت، شريط أخبار، سطر مصدر — شغّل اللي تحبه بس",
  help:"ده قالب تراكب: الخلفية شفافة افتراضيًا، فبيتحط فوق أي فيديو في التايم لاين. اختار مكان الكتلة (فوق/وسط/تحت) وشغّل العناصر اللي عايزها من الزراير تحت. لو عايز خلفية غامقة شغّل زر «الخلفية».",
  defaults:()=>JSON.parse(JSON.stringify(DEF)),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
