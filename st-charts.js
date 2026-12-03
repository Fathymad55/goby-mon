/* ==========================================================
   st-charts.js — الإنفوجرافيك والرسوم البيانية
   أنواع: أعمدة / أعمدة أفقية / دائري / دونات / خطي / مساحي /
          عدادات (حلقات تقدم) / جدول / خط زمني
   البيانات: يدوي (سطر لكل عنصر) أو CSV ملصق
   ========================================================== */
(function(){
 const ID="charts";
 const DEF={w:1080,h:1080,type:"bars",
  data:"يناير,42\nفبراير,68\nمارس,55\nأبريل,81\nمايو,64",
  title:"عنوان الإنفوجرافيك",sub:"المصدر: بياناتك",suffix:"%",
  c1:"#6c8cff",c2:"#ff7ab6",bg:"#0b1020",fg:"#eef1ff",grid:"#ffffff22",
  anim:1,dur:5,pad:.09,round:.28,donut:.62,showVal:1,showLbl:1};

 function parse(str){
  const out=[];
  String(str||"").split(/[\n;]+/).forEach(line=>{
   const s=line.trim();if(!s)return;
   const m=s.match(/^(.*?)[,:\t]\s*(-?[\d.]+)\s*$/);
   if(m)out.push({l:m[1].trim().replace(/^"|"$/g,""),v:parseFloat(m[2])||0});
   else out.push({l:s,v:0});
  });
  return out.slice(0,24);
 }
 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 const ez=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
 const nf=(v,p)=>{const s=Math.abs(v)>=1000?Math.round(v).toLocaleString("en-US"):(Math.round(v*10)/10).toString();return s+(p.suffix||"")};

 function render(cv,p,t,st){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  x.fillStyle=p.bg;x.fillRect(0,0,W,H);
  const D=parse(p.data),n=D.length;
  const pad=Math.round(Math.min(W,H)*(p.pad||.09));
  const spd=Math.max(.05,p.anim||1);
  const k=ez(Math.min(1,Math.max(0,t*spd)));
  // title
  let top=pad;
  if(p.title){
   const fs=Math.round(Math.min(W,H)*.062);
   x.fillStyle=p.fg;x.font="800 "+fs+"px Cairo,Tajawal,system-ui,sans-serif";x.textAlign="center";x.textBaseline="top";
   x.fillText(p.title,W/2,pad, W-pad*2);top=pad+fs*1.45;
  }
  if(p.sub){const fs2=Math.round(Math.min(W,H)*.03);x.fillStyle=p.fg+"aa";x.font="500 "+fs2+"px Cairo,Tajawal,system-ui,sans-serif";
   x.fillText(p.sub,W/2,top,W-pad*2);top+=fs2*1.9}
  const box={x:pad,y:top+Math.round(Math.min(W,H)*.02),w:W-pad*2,h:H-top-pad-Math.round(Math.min(W,H)*.02)};
  if(!n){x.fillStyle=p.fg+"99";x.font="600 "+Math.round(W*.035)+"px Cairo,sans-serif";x.textAlign="center";
   x.fillText("اكتب البيانات: سطر لكل عنصر — الاسم,القيمة",W/2,H/2);return}
  const max=Math.max(...D.map(d=>d.v))||1;
  const grad=(i)=>{const g=x.createLinearGradient(box.x,box.y,box.x+box.w,box.y+box.h);
   g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);return g};

  if(p.type==="bars"||p.type==="hbars"){
   if(p.type==="bars"){
    const bw=box.w/(n*1.45),gap=(box.w-bw*n)/(n+1);
    D.forEach((d,i)=>{
     const h=Math.max(2,box.h*.78*(d.v/max)*k);
     const bx=box.x+gap+i*(bw+gap), by=box.y+box.h-h;
     x.fillStyle=grad(i);rr(x,bx,by,bw,h,bw*(p.round||.2));x.fill();
     if(p.showVal){x.fillStyle=p.fg;x.font="800 "+Math.round(bw*.42)+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="bottom";
      x.fillText(nf(d.v*k,p),bx+bw/2,by-8)}
     if(p.showLbl){x.fillStyle=p.fg+"cc";x.font="600 "+Math.round(Math.min(bw*.38,box.w*.026))+"px Cairo,sans-serif";
      x.textAlign="center";x.textBaseline="top";x.fillText(d.l,bx+bw/2,box.y+box.h+10,bw*1.4)}
    });
   }else{
    const rh=box.h/(n*1.5),gap=(box.h-rh*n)/(n+1);
    D.forEach((d,i)=>{
     const w=Math.max(2,box.w*.62*(d.v/max)*k);
     const by=box.y+gap+i*(rh+gap);
     x.fillStyle=p.fg+"cc";x.font="700 "+Math.round(rh*.5)+"px Cairo,sans-serif";x.textAlign="left";x.textBaseline="middle";
     x.fillText(d.l,box.x,by+rh/2,box.w*.34);
     x.fillStyle=grad(i);rr(x,box.x+box.w*.36,by,w,rh,rh*(p.round||.3));x.fill();
     if(p.showVal){x.fillStyle=p.fg;x.font="800 "+Math.round(rh*.5)+"px Cairo,sans-serif";
      x.fillText(nf(d.v*k,p),box.x+box.w*.36+w+12,by+rh/2)}
    });
   }
  }else if(p.type==="pie"||p.type==="donut"){
   const R=Math.min(box.w,box.h)*.44, cx=box.x+box.w/2, cy=box.y+box.h/2;
   const tot=D.reduce((a,b)=>a+Math.max(0,b.v),0)||1;
   let a0=-Math.PI/2;
   D.forEach((d,i)=>{
    const a1=a0+(Math.max(0,d.v)/tot)*Math.PI*2*k;
    x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,R,a0,a1);x.closePath();
    x.fillStyle=i===0?p.c1:i===1?p.c2:mix(p.c1,p.c2,i/(n-1||1));x.fill();
    a0=a1;
   });
   if(p.type==="donut"){x.save();x.globalCompositeOperation="destination-out";
    x.beginPath();x.arc(cx,cy,R*(p.donut||.6),0,7);x.fill();x.restore()}
   if(p.showVal){x.fillStyle=p.fg;x.font="800 "+Math.round(R*.3)+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";
    x.fillText(nf(tot*k,p),cx,cy)}
  }else if(p.type==="line"||p.type==="area"){
   const pts=D.map((d,i)=>[box.x+(box.w*(i/(n-1||1))),box.y+box.h-(box.h*.88*(d.v/max))]);
   const cur=pts.map(pt=>pt);
   const shown=Math.max(1,Math.ceil(pts.length*k));
   const vis=cur.slice(0,shown);
   if(p.type==="area"&&vis.length>1){
    const g=x.createLinearGradient(0,box.y,0,box.y+box.h);g.addColorStop(0,p.c2+"cc");g.addColorStop(1,p.c2+"00");
    x.beginPath();x.moveTo(vis[0][0],box.y+box.h);vis.forEach(pt=>x.lineTo(pt[0],pt[1]));
    x.lineTo(vis[vis.length-1][0],box.y+box.h);x.closePath();x.fillStyle=g;x.fill();
   }
   x.strokeStyle=p.c1;x.lineWidth=Math.max(3,Math.min(W,H)*.008);x.lineJoin="round";x.lineCap="round";
   x.beginPath();vis.forEach((pt,i)=>i?x.lineTo(pt[0],pt[1]):x.moveTo(pt[0],pt[1]));x.stroke();
   vis.forEach((pt,i)=>{x.beginPath();x.arc(pt[0],pt[1],Math.max(4,W*.008),0,7);x.fillStyle=p.c2;x.fill()});
   if(p.showLbl){x.fillStyle=p.fg+"cc";x.font="600 "+Math.round(W*.024)+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="top";
    D.forEach((d,i)=>{const pt=pts[i];if(i>=shown)return;x.fillText(d.l,pt[0],box.y+box.h+12,box.w/(n||1))})}
  }else if(p.type==="rings"){
   const cols=Math.min(n,Math.ceil(Math.sqrt(n))),rows=Math.ceil(n/cols);
   const cw=box.w/cols, ch=box.h/rows, R=Math.min(cw,ch)*.33;
   D.forEach((d,i)=>{
    const cxi=box.x+cw*(i%cols)+cw/2, cyi=box.y+ch*Math.floor(i/cols)+ch/2;
    const v=Math.max(0,Math.min(1,(d.v/max))*k);
    x.lineWidth=Math.max(8,R*.34);x.strokeStyle=p.fg+"1f";x.beginPath();x.arc(cxi,cyi,R,0,7);x.stroke();
    x.strokeStyle=p.c1;x.lineCap="round";x.beginPath();x.arc(cxi,cyi,R,-Math.PI/2,-Math.PI/2+Math.PI*2*v);x.stroke();
    x.fillStyle=p.fg;x.font="800 "+Math.round(R*.55)+"px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";
    x.fillText(nf(d.v*k,p),cxi,cyi);
    if(p.showLbl){x.font="600 "+Math.round(R*.3)+"px Cairo,sans-serif";x.fillStyle=p.fg+"cc";x.fillText(d.l,cxi,cyi+R*1.5,cw*.9)}
   });
  }else if(p.type==="table"){
   const rh=box.h/(n+1);
   x.fillStyle=p.c1;rr(x,box.x,box.y,box.w,rh*.86,rh*.28);x.fill();
   x.fillStyle="#0b1020";x.font="800 "+Math.round(rh*.44)+"px Cairo,sans-serif";x.textAlign="left";x.textBaseline="middle";
   x.fillText("العنصر",box.x+18,box.y+rh*.45);
   x.textAlign="right";x.fillText("القيمة",box.x+box.w-18,box.y+rh*.45);
   D.forEach((d,i)=>{
    const yy=box.y+rh*(i+1);
    if(i%2===0){x.fillStyle=p.fg+"0d";rr(x,box.x,yy,box.w,rh*.92,rh*.2);x.fill()}
    x.fillStyle=p.fg;x.font="600 "+Math.round(rh*.4)+"px Cairo,sans-serif";x.textAlign="left";x.textBaseline="middle";
    x.fillText(d.l,box.x+18,yy+rh*.46,box.w*.6);
    x.font="800 "+Math.round(rh*.42)+"px Cairo,sans-serif";x.textAlign="right";
    x.fillText(nf(d.v*k,p),box.x+box.w-18,yy+rh*.46);
   });
  }else{ // timeline
   const cy=box.y+box.h*.5;
   x.strokeStyle=p.fg+"33";x.lineWidth=Math.max(4,W*.006);
   x.beginPath();x.moveTo(box.x,cy);x.lineTo(box.x+box.w*k,cy);x.stroke();
   D.forEach((d,i)=>{
    const px=box.x+box.w*(i/(n-1||1));
    if(px>box.x+box.w*k+1)return;
    const up=i%2===0;
    x.beginPath();x.arc(px,cy,Math.max(7,W*.011),0,7);x.fillStyle=p.c1;x.fill();
    x.strokeStyle=p.c2;x.lineWidth=Math.max(2,W*.003);x.stroke();
    x.fillStyle=p.fg;x.font="700 "+Math.round(W*.026)+"px Cairo,sans-serif";
    x.textAlign=i===0?"left":i===n-1?"right":"center";x.textBaseline=up?"bottom":"top";
    x.fillText(d.l,px,cy+(up?-18:18),box.w/(n||1)*.95);
    if(p.showVal){x.fillStyle=p.fg+"bb";x.font="600 "+Math.round(W*.022)+"px Cairo,sans-serif";
     x.fillText(nf(d.v,p),px,cy+(up?-18-Math.round(W*.032):18+Math.round(W*.032)),box.w/(n||1)*.95)}
   });
  }
 }
 function mix(a,b,t){
  const h=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16)];
  const A=h(a.length>7?a.slice(0,7):a),B=h(b.length>7?b.slice(0,7):b);
  return "rgb("+A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(",")+")";
 }

 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  h.innerHTML=`
   <label class="ds-lab">نوع الرسم</label>
   <div class="ds-seg" id="chT">${[["bars","أعمدة"],["hbars","أعمدة أفقية"],["pie","دائري"],["donut","دونات"],["line","خطي"],["area","مساحي"],["rings","عدادات"],["table","جدول"],["timeline","خط زمني"]]
     .map(([v,l])=>`<button data-v="${v}" class="${p.type===v?"on":""}">${l}</button>`).join("")}</div>
   <label class="ds-lab">البيانات — سطر لكل عنصر (الاسم,القيمة)</label>
   <textarea class="ds-in" id="chD" rows="6" style="min-height:120px;font-family:ui-monospace,monospace">${String(p.data).replace(/</g,"&lt;")}</textarea>
   <label class="ds-lab">العنوان</label><input class="ds-in" id="chTi" value="${String(p.title).replace(/"/g,"&quot;")}">
   <label class="ds-lab">سطر المصدر</label><input class="ds-in" id="chSu" value="${String(p.sub).replace(/"/g,"&quot;")}">
   <label class="ds-lab">لاحقة القيمة (٪ أو ج.م ...)</label><input class="ds-in" id="chSf" value="${String(p.suffix).replace(/"/g,"&quot;")}">
   ${rng("anim","سرعة الحركة",.2,3,.1)}
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
     <div><label class="ds-lab">لون النص</label><input type="color" data-c="fg" value="${p.fg}"></div>
   </div>
   <div class="ds-acts" style="margin-top:8px">
     <button class="ds-btn" id="chV">إظهار القيم</button><button class="ds-btn" id="chL">إظهار الأسماء</button>
   </div>
   <p class="ds-note">البيانات ملكك — مفيش أي بيانات جاهزة ولا حقوق. الأرقام بتتحرك مع الوقت في المعاينة والتصدير.</p>`;
  const seg=h.querySelector("#chT");
  seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...seg.children].forEach(x=>x.classList.toggle("on",x===b));ctx.set({type:b.dataset.v},true)};
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;
   const lbl=h.querySelector(`[data-v="${k}"]`);if(lbl)lbl.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  const bind=(id,k)=>h.querySelector(id).oninput=e=>ctx.set({[k]:e.target.value});
  bind("#chD","data");bind("#chTi","title");bind("#chSu","sub");bind("#chSf","suffix");
  h.querySelector("#chV").onclick=()=>ctx.set({showVal:p.showVal?0:1});
  h.querySelector("#chL").onclick=()=>ctx.set({showLbl:p.showLbl?0:1});
 }

 STC.reg({id:ID,name:"إنفوجرافيك ورسوم بيانية",cat:"إنفوجرافيك",icon:"📊",
  desc:"أعمدة، دائري، دونات، خطي، مساحي، عدادات، جدول، وخط زمني — ببياناتك",
  help:"اكتب بياناتك سطر لكل عنصر بالشكل: الاسم,القيمة. اختار نوع الرسم والألوان، والأرقام بتتحرك لوحدها.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
