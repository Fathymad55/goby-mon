/* ==========================================================
   st-templates.js — القوالب الجاهزة (مقدمة/خاتمة/عنوان/إحصائية/
   اقتباس/شريط سفلي/بودكاست/وثائقي/تعريفي) — كل قالب رسم بالكود
   بيتحرك مع الوقت، ومفيش أي أصل محمي بحقوق.
   ========================================================== */
(function(){
 const ID="templates";
 const DEF={w:1080,h:1080,kind:"intro",title:"اسم البرنامج",sub:"سطر توضيحي",tag:"",
  c1:"#6c8cff",c2:"#ff7ab6",bg:"#0b1020",fg:"#ffffff",speed:1,dur:5};
 const KINDS=[["intro","مقدمة"],["outro","خاتمة"],["title","عنوان"],["stats","إحصائية"],
  ["quote","اقتباس"],["lower","شريط سفلي"],["podcast","بودكاست"],["doc","وثائقي"]];
 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r,Math.min(w,h)/2));
  x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 const ez=t=>t<0?0:t>1?1:1-Math.pow(1-t,3);
 function render(cv,p,t){
  const x=cv.getContext("2d"),W=cv.width,H=cv.height;
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  x.fillStyle=p.bg;x.fillRect(0,0,W,H);
  const sp=Math.max(.05,p.speed||1),tt=t*sp,k=ez(Math.min(1,tt/.8));
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,p.c1);g.addColorStop(1,p.c2);
  const font=(px,w)=>`${w||800} ${px}px Cairo,Tajawal,system-ui,sans-serif`;
  const K=p.kind;
  if(K==="intro"||K==="outro"){
   x.save();x.globalAlpha=.9;x.fillStyle=g;x.fillRect(0,H*.5*(1-k),W,H*.5*k*2*0+ (K==="intro"?H*k:0));x.restore();
   if(K==="intro"){x.fillStyle=g;x.fillRect(0,0,W,H*k)}
   else{x.fillStyle=g;x.fillRect(0,H*(1-k),W,H*k)}
   x.textAlign="center";x.textBaseline="middle";
   const fs=Math.round(W*.1);
   x.font=font(fs,900);x.fillStyle=K==="intro"?"#0b1020":p.fg;
   x.fillText(p.title,W/2,H*.5+(K==="intro"?0:0),W*.9);
   if(p.sub){x.font=font(Math.round(fs*.34),600);x.globalAlpha=.85;
    x.fillText(p.sub,W/2,H*.5+fs*.85,W*.85);x.globalAlpha=1}
   x.strokeStyle=K==="intro"?"#0b1020":p.c2;x.lineWidth=Math.max(3,W*.006);
   const lw=W*.4*k;x.beginPath();x.moveTo(W/2-lw/2,H*.5+fs*1.35);x.lineTo(W/2+lw/2,H*.5+fs*1.35);x.stroke();
  }else if(K==="title"){
   x.fillStyle=g;x.fillRect(0,H*(.44),W,H*.12*k);
   x.textAlign="center";x.textBaseline="middle";x.font=font(Math.round(W*.085),900);x.fillStyle=p.fg;
   x.fillText(p.title,W/2,H*.4,W*.9);
   if(p.sub){x.font=font(Math.round(W*.03),600);x.globalAlpha=.8;x.fillText(p.sub,W/2,H*.62,W*.85);x.globalAlpha=1}
  }else if(K==="stats"){
   x.textAlign="center";x.textBaseline="middle";
   const big=String(p.title||"0");
   x.font=font(Math.round(W*.22),900);x.fillStyle=g;
   const shown=big.replace(/[0-9]/g,(d)=>String(Math.round(+d*k)));
   x.fillText(shown,W/2,H*.45,W*.9);
   x.font=font(Math.round(W*.045),700);x.fillStyle=p.fg;x.fillText(p.sub,W/2,H*.66,W*.85);
   x.fillStyle=p.c1+"33";x.fillRect(W*.2,H*.72,W*.6*k,Math.max(4,H*.008));
  }else if(K==="quote"){
   x.save();x.globalAlpha=k;x.translate(0,(1-k)*H*.04);
   x.textAlign="right";x.textBaseline="top";
   x.font=font(Math.round(W*.14),900);x.fillStyle=p.c2+"66";x.fillText("”",W*.9,H*.12);
   x.font=font(Math.round(W*.055),700);x.fillStyle=p.fg;
   const words=String(p.title).split(" ");let line="",lines=[];
   for(const w of words){const te=line?line+" "+w:w;if(x.measureText(te).width>W*.78){lines.push(line);line=w}else line=te}
   if(line)lines.push(line);
   lines.slice(0,5).forEach((l,i)=>x.fillText(l,W*.9,H*.3+i*W*.075));
   x.font=font(Math.round(W*.032),600);x.fillStyle=p.fg+"aa";x.fillText("— "+p.sub,W*.9,H*.3+lines.length*W*.075+W*.05);
   x.restore();
  }else if(K==="lower"){
   x.fillStyle=p.bg;x.fillRect(0,0,W,H);
   const bw=W*.62*k,bx=W-bw-W*.06, by=H*.72;
   x.fillStyle=g;rr(x,bx,by,bw,H*.14,10);x.fill();
   x.fillStyle="#0b1020";x.textAlign="right";x.textBaseline="middle";
   x.font=font(Math.round(W*.05),900);x.fillText(p.title,bx+bw-18,by+H*.05,bw-36);
   if(p.sub){x.font=font(Math.round(W*.028),600);x.fillText(p.sub,bx+bw-18,by+H*.105,bw-36)}
  }else if(K==="podcast"){
   x.fillStyle=g;x.fillRect(0,0,W*.34,H);
   x.beginPath();x.arc(W*.17,H*.42,W*.1,0,7);x.fillStyle="#ffffff33";x.fill();
   x.fillStyle="#ffffff";x.font=font(Math.round(W*.08),900);x.textAlign="center";x.textBaseline="middle";
   x.fillText("G",W*.17,H*.42);
   x.textAlign="left";x.fillStyle=p.fg;x.font=font(Math.round(W*.06),900);
   x.fillText(p.title,W*.4,H*.4,W*.55);
   x.font=font(Math.round(W*.03),600);x.fillStyle=p.fg+"bb";x.fillText(p.sub,W*.4,H*.48,W*.55);
   for(let i=0;i<28;i++){const h=(.2+.8*Math.abs(Math.sin(i*.7+tt*3)))*H*.12;
    x.fillStyle=i%2?p.c1:p.c2;x.fillRect(W*.4+i*(W*.018),H*.62-h/2,W*.011,h)}
  }else{ // doc
   x.fillStyle="#000000aa";x.fillRect(0,H*.78,W,H*.22);
   x.fillStyle=p.c2;x.fillRect(W*.06,H*.83,W*.05*k,H*.006);
   x.fillStyle=p.fg;x.textAlign="right";x.textBaseline="middle";
   x.font=font(Math.round(W*.055),800);x.fillText(p.title,W*.94,H*.86,W*.8);
   if(p.sub){x.font=font(Math.round(W*.028),500);x.fillStyle=p.fg+"cc";x.fillText(p.sub,W*.94,H*.93,W*.8)}
   if(p.tag){x.textAlign="left";x.fillStyle=p.c1;x.font=font(Math.round(W*.03),800);x.fillText(p.tag,W*.06,H*.86,W*.3)}
  }
 }
 function ui(h,ctx){
  const p=ctx.get();
  const rng=(k,lbl,mn,mx,st)=>`<label class="ds-lab">${lbl}<span class="ds-slv" data-v="${k}">${p[k]}</span></label>
   <input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${p[k]}">`;
  h.innerHTML=`<label class="ds-lab">القالب</label>
   <div class="ds-seg" id="tpK">${KINDS.map(([v,l])=>`<button data-v="${v}" class="${p.kind===v?"on":""}">${l}</button>`).join("")}</div>
   <label class="ds-lab">العنوان</label><input class="ds-in" id="tpT" value="${String(p.title).replace(/"/g,"&quot;")}">
   <label class="ds-lab">سطر تحت</label><input class="ds-in" id="tpS" value="${String(p.sub).replace(/"/g,"&quot;")}">
   <label class="ds-lab">كلمة صغيرة (الوثائقي)</label><input class="ds-in" id="tpG" value="${String(p.tag).replace(/"/g,"&quot;")}">
   ${rng("speed","سرعة الحركة",.2,2.5,.05)}
   <div class="ds-row" style="margin-top:8px">
     <div><label class="ds-lab">لون 1</label><input type="color" data-c="c1" value="${p.c1}"></div>
     <div><label class="ds-lab">لون 2</label><input type="color" data-c="c2" value="${p.c2}"></div>
     <div><label class="ds-lab">الخلفية</label><input type="color" data-c="bg" value="${p.bg}"></div>
   </div>
   <p class="ds-note">كل قالب رسم بالكود وبيتحرك مع الوقت — مفيش صور أو خطوط محمية.</p>`;
  const seg=h.querySelector("#tpK");
  seg.onclick=e=>{const b=e.target.closest("button");if(!b)return;
   [...seg.children].forEach(x=>x.classList.toggle("on",x===b));ctx.set({kind:b.dataset.v},true)};
  h.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;
   const lbl=h.querySelector(`[data-v="${k}"]`);if(lbl)lbl.textContent=r.value;ctx.set({[k]:+r.value})});
  h.querySelectorAll("input[type=color]").forEach(c=>c.oninput=()=>ctx.set({[c.dataset.c]:c.value}));
  h.querySelector("#tpT").oninput=e=>ctx.set({title:e.target.value});
  h.querySelector("#tpS").oninput=e=>ctx.set({sub:e.target.value});
  h.querySelector("#tpG").oninput=e=>ctx.set({tag:e.target.value});
 }
 STC.reg({id:ID,name:"قوالب جاهزة",cat:"قوالب",icon:IG("film",16),
  desc:"مقدمة، خاتمة، عنوان، إحصائية، اقتباس، شريط سفلي، بودكاست، وثائقي",
  help:"اختار القالب واكتب العنوان والسطر، وظبط الألوان والسرعة. القالب بيتحرك مع الوقت.",
  defaults:()=>Object.assign({},DEF),
  size:p=>({w:p.w,h:p.h}),
  render,ui,destroy(){}
 });
})();
