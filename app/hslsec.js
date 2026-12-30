/* ==========================================================
   hslsec.js — تصحيح ثانوي HSL (Secondary)
   بيعدّل نطاق لون معيّن بس (هيو/تشبع/سطوع) من غير ما يلمس باقي الصورة،
   وبيديك معاينة ماسك حقيقية تشوف بيها النطاق اللي اتحدد.
   بيشتغل على أي كليب (فيديو/صورة/خلفية/نص/شكل) من غير ما يغيّر أي أداة تانية:
   بيلفّ drawClip وبيشتغل بس لما التصحيح الثانوي متشغّل على الكليب.
   الإعدادات بتتخزن جوه الكليب (c.sec) فبتتحفظ مع المشروع والأوتوسيف.
   ========================================================== */
(function(){
 if(window.HSLSEC||typeof drawClip!=="function")return;
 const css=document.createElement("style");css.id="hslCss";
 css.textContent="#hslsec .hslr{display:flex!important;flex-direction:row!important;justify-content:space-between;align-items:center;font-size:11px;color:var(--mu);margin:8px 0 3px}"+
  "#hslsec .hslr span{display:inline-block!important;color:var(--mu)}"+
  "#hslsec .hslr b{display:inline-block!important;color:var(--tx);font-weight:800;font-size:12px}";
 document.head.appendChild(css);
 const DEF={on:false,h0:195,h1:255,s0:.15,s1:1,l0:0,l1:1,soft:.12,sa:1.4,ex:1,hd:0,show:false};
 const norm=v=>Object.assign({},DEF,v||{});
 const pool=[];

 const orig=drawClip;
 /* الرسم: الكليب بيترسم كامل الجودة، وبعدها نسخة مصحّحة بتتحسب على مقاس صغير
    (عشان السرعة على الأجهزة الضعيفة) وبتتركّب فوق الأصل بحدود ناعمة.
    النتيجة: النطاق المختار بس هو اللي بيتغيّر، والتصحيح بيتحفظ مع الكليب. */
 drawClip=function(ctx,c,t,w,h,dt){
  const sc=c&&c.sec;
  if(!sc||!sc.on||!(w>0)||!(h>0))return orig.apply(this,arguments);
  if(c.p&&c.p.bm)return orig.apply(this,arguments); /* البليند مود بيتم على الطبقة نفسها — التصحيح الثانوي بيقف هنا بدل ما يكسره */
  const P=norm(sc);
  const W=Math.max(2,Math.round(w)),H=Math.max(2,Math.round(h));
  const k=Math.min(1,360/Math.max(W,H)),mw=Math.max(2,Math.round(W*k)),mh=Math.max(2,Math.round(H*k));
  while(pool.length<1)pool.push(document.createElement("canvas"));
  const M=pool[0];
  if(M.width!==mw)M.width=mw;if(M.height!==mh)M.height=mh;
  const mx=M.getContext("2d");
  if(!mx)return orig.apply(this,arguments);
  mx.setTransform(1,0,0,1,0,0);mx.globalAlpha=1;mx.globalCompositeOperation="source-over";mx.filter="none";mx.clearRect(0,0,mw,mh);
  /* الكليب بيترسم على مقاس صغير مرة واحدة، والتصحيح والماسك بيتحسبوا عليه،
     وبعدين بيتكبّروا فوق الفريم بحدود ناعمة. مفيش نسخة كاملة الجودة من الكليب
     عشان السرعة تفضل كويسة على الأجهزة الضعيفة. */
  mx.setTransform(k,0,0,k,0,0);
  try{orig.call(this,mx,c,t,w,h,dt)}catch(e){return orig.apply(this,arguments)}
  mx.setTransform(1,0,0,1,0,0);
  let img;try{img=mx.getImageData(0,0,mw,mh)}catch(e){return orig.apply(this,arguments)}
  const d=img.data;
  const hA=P.h0,hB=P.h0>P.h1?P.h0+.5:P.h1;
  const sA=P.s0,sB=P.s0+.02>P.s1?P.s0+.02:P.s1;
  const lA=P.l0,lB=P.l0+.02>P.l1?P.l0+.02:P.l1;
  const hs=P.soft*70>.01?P.soft*70:.01, ss=P.soft*.7>.001?P.soft*.7:.001, ls=ss;
  const sa=P.sa==null?1:+P.sa, ex=P.ex==null?1:+P.ex, show=!!P.show;
  for(let i=0;i<d.length;i+=4){
   const a0=d[i+3];
   if(a0<2){d[i+3]=0;continue}
   const r=d[i],g=d[i+1],b=d[i+2];
   let mxv=r, mnv=r;
   if(g>mxv)mxv=g; if(b>mxv)mxv=b;
   if(g<mnv)mnv=g; if(b<mnv)mnv=b;
   const dif=mxv-mnv;
   if(!dif){d[i+3]=0;continue}
   const l=(mxv+mnv)/510;
   const st=l>.5?dif/(510-mxv-mnv):dif/(mxv+mnv);
   const dr=(mxv-r)/dif,dg=(mxv-g)/dif,db=(mxv-b)/dif;
   let hu=mxv===r?db-dg:(mxv===g?2+dr-db:4+dg-dr);
   hu*=60;if(hu<0)hu+=360;
   let m=1;
   if(hu<hA)m=hu<=hA-hs?0:1-(hA-hu)/hs;
   else if(hu>hB)m=hu>=hB+hs?0:1-(hu-hB)/hs;
   if(m<=0){d[i+3]=0;continue}
   if(st<sA){m*=st<=sA-ss?0:1-(sA-st)/ss}
   else if(st>sB){m*=st>=sB+ss?0:1-(st-sB)/ss}
   if(m<=0){d[i+3]=0;continue}
   if(l<lA){m*=l<=lA-ls?0:1-(lA-l)/ls}
   else if(l>lB){m*=l>=lB+ls?0:1-(l-lB)/ls}
   if(m<=0){d[i+3]=0;continue}
   const al=Math.round(a0*(m>1?1:m));
   if(show){d[i]=255;d[i+1]=255;d[i+2]=255;d[i+3]=al;continue}
   const y=.299*r+.587*g+.114*b;
   let rr=y+(r-y)*sa, gg=y+(g-y)*sa, bb=y+(b-y)*sa;
   if(ex!==1){rr*=ex;gg*=ex;bb*=ex}
   d[i]=rr<0?0:rr>255?255:rr;
   d[i+1]=gg<0?0:gg>255?255:gg;
   d[i+2]=bb<0?0:bb>255?255:bb;
   d[i+3]=al;
  }
  try{mx.putImageData(img,0,0)}catch(e){return orig.apply(this,arguments)}
  /* الكليب الأصلي بيترسم الأول بجودة كاملة، وبعدها النسخة المصحّحة بتتركّب فوقه.
     قبل كده ما كانش بيترسم خالص، فالبكسلات اللي برّه النطاق كانت بتطلع شفافة
     (الماسك بيحط ألفا 0) — يعني تفعيل التصحيح كان بيمسح الكليب كله ما عدا شريحة لون واحدة.
     ده كان بيخالف وصف الأداة نفسه إن باقي الصورة ما بتتغيّرش. */
  try{orig.call(this,ctx,c,t,w,h,dt)}catch(e){}
  ctx.save();
  try{ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="low";ctx.drawImage(M,0,0,w,h)}catch(e){}
  ctx.restore();
 };

 /* ---------- الواجهة ---------- */
 function ui(){
  if(typeof insp!=="function"||insp.__hsl)return;
  (window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
   let c=null;try{c=sel()}catch(e){}
   if(!c||c.type==="audio"||c.type==="fx")return;
   const el=document.querySelector("#insp");if(!el||el.querySelector("#hslsec"))return;
   const P=norm(c.sec);
   const row=(id,lab,min,max,step,val)=>`<div class="hslr"><span>${lab}</span><b id="${id}v">${(+val).toFixed(2)}</b></div><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
   el.insertAdjacentHTML("beforeend",
    '<div id="hslsec" class="ds-card" style="margin-top:8px"><div class="ds-hd" style="margin-bottom:6px"><span class="ds-ic">◑</span><b>تصحيح ثانوي HSL</b><span class="ds-badge">نطاق لون معيّن</span></div>'+
    '<div style="display:flex;align-items:center;gap:6px;font-size:12px"><input id="hslOn" type="checkbox" '+(P.on?"checked":"")+' style="width:auto"><span>تشغيل التصحيح الثانوي</span></div>'+
    row("hslH0","بداية الهيو °",0,359,1,P.h0)+row("hslH1","نهاية الهيو °",1,360,1,P.h1)+
    row("hslS0","أقل تشبع",0,1,.01,P.s0)+row("hslL0","أقل سطوع",0,1,.01,P.l0)+row("hslL1","أعلى سطوع",0,1,.01,P.l1)+
    row("hslSoft","نعومة الحواف",0,.5,.01,P.soft)+
    row("hslSa","تشبع النطاق",0,2.5,.02,P.sa)+row("hslEx","تعريض النطاق",.4,2,.02,P.ex)+row("hslHd","تدوير الهيو °",-60,60,1,P.hd)+
    '<div style="display:flex;align-items:center;gap:6px;font-size:12px;margin-top:6px"><input id="hslShow" type="checkbox" '+(P.show?"checked":"")+' style="width:auto"><span>شوف الماسك (أبيض = النطاق المحدد)</span></div>'+
    '<p class="ds-lab" style="line-height:1.7;margin:6px 0 0">التصحيح بيتطبق على النطاق المحدد بس، وباقي الصورة ما بتتغيّرش. الإعدادات بتتحفظ مع الكليب في المشروع.</p>'+
    (c.p&&c.p.bm?'<p class="ds-lab" style="color:var(--ds-warn);line-height:1.7;margin:6px 0 0">الكليب ده عليه بليند مود، والتصحيح الثانوي مش بيشتغل معاه (البليند بيتم على الطبقة كلها).</p>':'')+
    '</div>');
   const set=()=>{const q=norm(c.sec);
    q.on=el.querySelector("#hslOn").checked;q.show=el.querySelector("#hslShow").checked;
    [["hslH0","h0"],["hslH1","h1"],["hslS0","s0"],["hslL0","l0"],["hslL1","l1"],["hslSoft","soft"],["hslSa","sa"],["hslEx","ex"],["hslHd","hd"]].forEach(([id,k])=>{
     const v=+el.querySelector("#"+id).value;q[k]=v;const b=el.querySelector("#"+id+"v");if(b)b.textContent=v.toFixed(2)});
    if(q.h1<=q.h0)q.h1=q.h0+1;
    c.sec=q;req()};
   let once=false;
   const onIn=()=>{if(!once){once=true;snap()}set()};
   el.querySelectorAll("#hslsec input").forEach(i=>{
    i.addEventListener("input",onIn);
    if(i.type==="checkbox")i.addEventListener("change",()=>{once=false;onIn()});
   });
  });
  insp.__hsl=1;window.insp=insp;
 }

 try{ui()}catch(e){console.error("hslsec ui",e)}
 window.HSLSEC={DEF,norm};
 try{addEventListener("load",()=>{try{MODS.register("hslsec",{label:"تصحيح ثانوي HSL"})}catch(e){}})}catch(e){}
})();
