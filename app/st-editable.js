/* Goby mon — st-editable.js
   طبقة «كل قالب قابل للتعديل»: وزن الخط لأي أداة، إضافة نص عريض حقيقي، وميديا مشتركة.
   ملف مستقل عشان كل الأدوات تاخده من غير ما نعدّل أي ملف أداة أو نعيد بناء حزمة b6.
   بيحمّل من index.html بعد الحزم وقبل أي أداة (الأدوات بتتسجل عند أول فتح). */
/* ==========================================================
   STED — طبقة «كل قالب قابل للتعديل»
   المستخدم طلب: كل قالب لازم يسمح بتبديل الميديا (صورة أو فيديو مع حفظ
   الحركة)، وتعديل أي نص وإضافة نص جديد، وتحكم في الوزن لحد العريض.
   أدوات الاستوديو بترسم نصها على كانفس، فمفيش كليب نص نتعدّله — فالتغطية
   هنا مركزية وبتشتغل على كل أداة من غير ما نلمس ملفاتها:
   ١) الوزن: بنلفّ خاصية font على سياق رسم الأداة، فأي خط بتكتبه بيتحوّل
      لوزن المستخدم (٦٠٪–٢٠٠٪). نفس الكود بيرسم المعاينة والتصدير.
   ٢) نص جديد: زرار بيضيف كليب نص حقيقي على التايم لاين بلون القالب
      ووزنه العريض — يتعدّل ويتحرّك ويتغيّر وزنه من المفتش.
   ٣) ميديا: STED.media بياخد صورة أو فيديو من مكتبة المشروع ويرسمه
      بـ TMEDIA (نفس حساب الملاءمة والقص في المعاينة والتصدير).
   ========================================================== */
const STED={
 ver:1,
 /* ---------- ١) وزن الخط ---------- */
 hook(cv,p){
  if(!cv||!cv.getContext)return;
  let x=null;try{x=cv.getContext("2d")}catch(e){return}
  if(!x)return;
  x.__stP=p||x.__stP||null;
  if(x.__stFont)return;
  let d=null;try{d=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,"font")}catch(e){}
  if(!d||!d.set||!d.get)return;
  x.__stFont=1;
  Object.defineProperty(x,"font",{configurable:true,enumerable:true,
   get(){return this.__stF||""},
   set(v){
    let s=String(v==null?"":v);
    const src=(STED.cur&&STED.cur.wgt!=null)?STED.cur:(this.__stP||null);
    const w=+(src&&src.wgt)||100;
    /* نفس سلسلة الخط بتتكرر كتير كل فريم — مذكّرة صغيرة بتشيل إعادة الحساب */
    const m=this.__stM;
    if(m&&m[0]===s&&m[1]===w){this.__stF=m[2];d.set.call(this,m[2]);return}
    if(w!==100){
     let hit=0;
     s=s.replace(/(^|[\s,])([1-9]00)(?=\s+\d)/,function(m,a,n){hit=1;return a+Math.round(Math.max(100,Math.min(900,+n*w/100)))});
     if(/^\s*bold\s+/i.test(s))s=s.replace(/^(\s*)bold(\s+)/i,"$1"+(w>100?900:400)+"$2");
     else if(!hit&&w>100)s=Math.round(Math.min(900,400*w/100))+" "+s;   /* خط من غير وزن مكتوب */
    }
    this.__stF=s;this.__stM=[String(v==null?"":v),w,s];d.set.call(this,s);
   }});
 },
 /* كانفس الأداة الداخلية (تكستشر/كاش نص) بيتصنع جوه الرسم، فبناخده بالاعتراض ده
    عشان الوزن يوصل لكل نص بترسمه الأداة، مش الكانفس الرئيسي بس. */
 cur:null,
 watch(){
  if(STED.__w)return;STED.__w=1;
  try{
   /* التثبيت على مستوى النوع مش الكانفس الرئيسي: أدوات كتير بترسم نصها على
      كانفس داخلي/كاش (كارت، SVG، ليبولات 3D، فقاعات الحوار). بناخد أي كانفس
      بيتطلب سياقه وقت رسم أداة، فالوزن يوصله برضه. بره رسم الأدوات مفيش لفّ. */
   const proto=HTMLCanvasElement.prototype,gc=proto.getContext;
   proto.getContext=function(a,b){
    const c=gc.call(this,a,b);
    try{if(c&&(a==null||a==="2d")&&STED.cur&&!c.__stFont&&!window.__STED_OFF)STED.hook(this,STED.cur)}catch(e){}
    return c;
   };
  }catch(e){}
 },
 /* ---------- ٢) نص جديد على التايم لاين ---------- */
 lum(c){
  const s=String(c||"").trim();
  let m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if(!m)return .5;
  let h=m[1];if(h.length===3)h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  const r=parseInt(h.slice(0,2),16)/255,g=parseInt(h.slice(2,4),16)/255,b=parseInt(h.slice(4,6),16)/255;
  return .2126*r+.7152*g+.0722*b;
 },
 bgOf(p){p=p||{};return p.bg||p.panel||p.bgc||p.background||"#101014"},
 inkOf(p){p=p||{};return STED.lum(STED.bgOf(p))>.55?("#"+(p.ink?String(p.ink).replace("#",""):"151515")):"#ffffff"},
 /* أوسع شريط فاضي في الكادر: بنرسم الأداة مصغّرة ونقيس نشاط كل صف (فرق البكسل
    عن اللي جنبه). الصفوف اللي فيها نص/أعمدة/محور نشاطها عالي، والفاضي واطي.
    النص المضاف بيتحط في نص أوسع شريط فاضي — عشان ما يلبسش على محتوى القالب. */
 freeBand(tool,p){
  try{
   if(!tool||!tool.render)return null;
   const sz=tool.size?tool.size(p||{}):{w:1080,h:1080};
   const k=Math.min(1,220/Math.max(sz.w||1,sz.h||1));
   const tw=Math.max(24,Math.round((sz.w||1080)*k)),th=Math.max(24,Math.round((sz.h||1080)*k));
   const tc=document.createElement("canvas");tc.width=tw;tc.height=th;
   tool.render(tc,Object.assign({},p,{w:sz.w,h:sz.h}),(+p&&+p.dur||5)*0.75,{});
   /* الأداة بتترسم في كادر المشروع بنفس قاعدة STCLIP (عرض ١٠٠٪ لو النسبة قريبة،
      و٦٠٪ لو مختلفة ومتمركزة). الشريط بيتقاس في كادر المشروع نفسه، عشان y
      اللي بيتحط على كليب النص يبقى في نفس المساحة اللي المستخدم شايفها. */
   const PW=Math.max(2,+S.w||1080),PH=Math.max(2,+S.h||1080);
   const wf=(Math.abs((sz.w/sz.h)/(PW/PH)-1)<.06)?1:.6;
   const dw=PW*wf, dh=dw*(sz.h/sz.w);
   const sc=Math.min(1,220/Math.max(PW,PH));
   const w=Math.max(24,Math.round(PW*sc)),h=Math.max(24,Math.round(PH*sc));
   const cv=document.createElement("canvas");cv.width=w;cv.height=h;
   const cg=cv.getContext("2d");
   try{cg.drawImage(tc,(w-dw*sc)/2,(h-dh*sc)/2,Math.max(1,dw*sc),Math.max(1,dh*sc))}catch(e){}
   const d=cg.getImageData(0,0,w,h).data;
   /* الصف مشغول لو فيه «حبر»: بكسلات لونها بعيد عن لون خلفية الصف نفسه.
      ده بيمسك النص الرفيع والأعمدة، مش بس الحواف — التدرّج الهادي مش حبر. */
   const busy=new Uint8Array(h);
   for(let y=0;y<h;y++){
    const row=y*w,lums=new Float32Array(w);
    for(let x=0;x<w;x++){
     const i=(row+x)*4;
     lums[x]=(d[i]*0.299+d[i+1]*0.587+d[i+2]*0.114)*(d[i+3]/255);
    }
    const sorted=Array.prototype.slice.call(lums).sort((a,b)=>a-b);
    const med=sorted[Math.floor(w/2)];
    let ink=0;
    for(let x=0;x<w;x++)if(Math.abs(lums[x]-med)>45)ink++;
    busy[y]=(ink/w>0.02)?1:0;
   }
   let best=null,cur=null;
   const score=b=>((b.b-b.a+1)/h)+0.35*(((b.a+b.b)/2)/h);   /* الشريط الأطول، ولو في تعادل نفضّل اللي تحت */
   const take=()=>{if(cur){const c={a:cur.a,b:cur.b};if(!best||score(c)>score(best))best=c}cur=null};
   for(let y=0;y<h;y++){ if(!busy[y]){ if(!cur)cur={a:y,b:y}; else cur.b=y } else take() }
   take();
   if(!best)return null;
   const n=best.b-best.a+1;
   if(n<h*0.05)return null;
   return {y0:best.a/h,y1:(best.b+1)/h,cy:(best.a+best.b)/2/h,bh:n/h};
  }catch(e){return null}
 },
 addText(tool,p){
  if(typeof addClip!=="function"||typeof S==="undefined"||!S)return null;
  const H=(+S.h||1080),W=(+S.w||1080);
  /* المقاس نسبة من الفريم، بس بيتظبط على طول النص: ٦٪ من الارتفاع على سطر
     من ١٢ حرف بيعدّي عرض الفريم كله ويركب على محتوى القالب. فبنقيس ونصغّر
     لحد ما يدخل في ٧٠٪ من العرض. */
  const TXT="اكتب نصك هنا";
  const band=STED.freeBand(tool,p||{});
  const Y=band?Math.max(.06,Math.min(.94,band.cy)):.82;
  let size=Math.round(H*.05);
  if(band)size=Math.max(14,Math.min(size,Math.round(H*band.bh*0.62)));
  try{
   /* القياس بنفس سلسلة الخطوط اللي المحرر بيرسم بيها، وإلا القياس بيطلع أضيق
      من الرسم الحقيقي (خط عربي بديل) والنص يعدّي عرض الفريم. */
   const fam=(typeof fontStack==="function")?fontStack("Cairo Black"):'"Cairo Black","Cairo","Arial",sans-serif';
   const m=document.createElement("canvas").getContext("2d");
   m.font="900 "+size+"px "+fam;
   const w=(m.measureText(TXT).width||1)*2.2;   /* القياس على كانفس منفصل أضيق من رسم المحرر — معامل تجريبي */
   const max=W*.62;
   if(w>max)size=Math.max(14,Math.round(size*max/w));
  }catch(e){}
  /* النص المضاف بيقع على كادر المشروع، مش جوه تصميم الأداة: لو خدنا لون الأداة،
     كارت فاتح على مشروع أسود بيطلع نص غامق مش مقروء. أبيض + بلاطة غامقة = مقروء
     على أي خلفية، والبلاطة تتشال من المفتش لو مش عاجباه. */
  const col="#ffffff";
  const plate="#000000a6";
  const dur=Math.max(1,(typeof STU!=="undefined"&&STU.dur)||(p&&+p.dur)||5);
  const c=addClip({type:"text",track:"text",text:TXT,start:Math.max(0,+S.t||0),dur:dur,
   p:{x:.5,y:Y,size:size,col:col,font:"Cairo Black",weight:900,al:"c",lh:1.3,
      sh:.35,shc:"#000000",shb:.22,anim:"fadeUp",animD:.3,pill:plate||undefined}});
  /* فوق كليب الأداة: كليب الاستوديو بيترسم على أول مسار في القائمة، فالنص لازم
     يبقى في مسار نص فوقه — غير كده الأداة بتغطيه وميبانش. */
  try{
   const tr={id:(typeof S.tid==="number"?S.tid++:("st"+Date.now().toString(36))),k:"text",n:"نص فوق القوالب"};
   S.tracks.unshift(tr);c.track=tr.id;
   if(typeof buildTL==="function")buildTL();
   if(typeof insp==="function")insp();
   if(typeof req==="function")req();
  }catch(e){}
  try{toast("اتضاف كليب نص — عدّله من المفتش، والوزن من ١٠٠ لـ ٩٠٠")}catch(e){}
  return c;
 },
 /* ---------- ٣) ميديا مشتركة ---------- */
 mediaList(){try{return ((S&&S.media)||[]).filter(m=>m&&(m.kind==="image"||m.kind==="video"))}catch(e){return[]}},
 mediaEl(nm){const m=STED.mediaList().find(x=>x.name===nm);return (m&&(m.el||(m.frames&&m.frames[0]&&m.frames[0].image)))||null},
 /* بطاقة ميديا لأداة مفيهاش ميديا: اختيار من مكتبة المشروع أو من الجهاز */
 mediaUI(h,ctx,opt){
  opt=opt||{};const key=opt.key||"img",p=ctx.get()||{};
  const card=document.createElement("div");card.className="ds-card";card.style.margin="10px 0 0";card.setAttribute("data-sted-media","1");
  const list=STED.mediaList();
  card.innerHTML=`<div class="ds-hd"><span class="ds-ic">▣</span><b>${opt.title||"الميديا"}</b></div>
   <label class="ds-lab" style="margin-top:0">صورة أو فيديو من مكتبة المشروع</label>
   <select class="ds-in" data-med>
    <option value="">— بدون —</option>
    ${list.map(m=>`<option value="${String(m.name).replace(/"/g,"&quot;")}" ${p[key]===m.name?"selected":""}>${String(m.name).replace(/</g,"&lt;")}${m.kind==="video"?" · فيديو":""}</option>`).join("")}
   </select>
   <div class="ds-acts" style="margin-top:6px"><button class="ds-btn" data-pick style="flex:1">استورد من الجهاز</button></div>
   <input type="file" data-file accept="image/*,video/*" style="display:none">
   <p class="ds-note" data-note style="margin:6px 0 0"></p>`;
  h.appendChild(card);
  const sel=card.querySelector("[data-med]"),file=card.querySelector("[data-file]"),note=card.querySelector("[data-note]");
  const fill=()=>{const cur=p[key]||"";
   sel.innerHTML='<option value="">— بدون —</option>'+STED.mediaList().map(m=>
    '<option value="'+String(m.name).replace(/"/g,"&quot;")+'"'+(cur===m.name?" selected":"")+'>'+
    String(m.name).replace(/</g,"&lt;")+(m.kind==="video"?" · فيديو":"")+'</option>').join("")};
  const say=()=>{const m=STED.mediaList().find(x=>x.name===p[key]);
   note.textContent=m?("المستخدم دلوقتي: "+m.name+(m.kind==="video"?" (فيديو)":" (صورة)")):"مفيش ميديا — القالب شغال بشكله الافتراضي."};
  say();
  sel.onchange=()=>{ctx.set({[key]:sel.value},true);say()};
  card.querySelector("[data-pick]").onclick=()=>file.click();
  file.onchange=()=>{
   const f=file.files&&file.files[0];if(!f)return;
   const u=URL.createObjectURL(f);
   const take=(rec)=>{try{S.media.push(rec)}catch(e){}fill();ctx.set({[key]:rec.name},true);say()};
   if(/^video\//i.test(f.type||"")){
    const v=document.createElement("video");v.src=u;v.muted=true;v.playsInline=true;v.preload="auto";
    v.onloadedmetadata=()=>take({name:f.name,kind:"video",el:v,dur:isFinite(v.duration)?v.duration:5});
   }else{
    const im=new Image();im.onload=()=>take({name:f.name,kind:"image",el:im});im.src=u;
   }
  };
  return {card,sync:say};
 },
 /* ---------- البانل اللي بيتضاف لكل أداة ---------- */
 panel(h,ctx,tool){
  if(!h||!ctx||!tool)return;
  try{if(h.querySelector&&h.querySelector("[data-sted]"))return}catch(e){}
  const p=ctx.get()||{};
  /* النص مش دايمًا في render نفسها — كتير من الأدوات بترسمه في دالة مساعدة،
     فالكشف على مصدر render بيغفلها. بنعرض الوزن لكل أداة، والنتيجة هي الحكم. */
  const draws=true;
  const card=document.createElement("div");
  card.className="ds-card";card.style.margin="10px 0 0";card.setAttribute("data-sted","1");
  card.innerHTML=`<div class="ds-hd"><span class="ds-ic">Aa</span><b>النص والوزن</b></div>
   ${draws?`<label class="ds-lab" style="margin-top:0">وزن خط القالب <span data-v="wgt">${+p.wgt||100}%</span></label>
   <input type="range" data-rng="wgt" min="60" max="200" step="5" value="${+p.wgt||100}">
   <p class="ds-note" style="margin:2px 0 8px">١٠٠٪ = وزن القالب الأصلي · لحد ٢٠٠٪ = العريض · لحد ٦٠٪ = الرفيع.</p>`:""}
   <button class="ds-btn" data-addtext style="width:100%">أضف نص عريض على التايم لاين</button>
   <p class="ds-note" style="margin:6px 0 0">النص الجديد كليب نص حقيقي: تحرّكه وتغيّر لونه وحجمه ووزنه من المفتش.</p>`;
  h.appendChild(card);
  const r=card.querySelector('[data-rng="wgt"]');
  if(r)r.oninput=()=>{const v=+r.value;const lab=card.querySelector('[data-v="wgt"]');if(lab)lab.textContent=v+"%";
   try{STCLIP.free(tool.id)}catch(e){}
   ctx.set({wgt:v})};
  const b=card.querySelector("[data-addtext]");
  if(b)b.onclick=()=>{try{STED.addText(tool,ctx.get())}catch(e){try{toast("مش قادر أضيف نص: "+(e&&e.message||e))}catch(_){}}};
  return card;
 }
};
try{window.STED=STED}catch(e){}

/* كل أداة بتتسجل بعد كده بتاخد الطبقة تلقائيًا: render بيتلف عشان الوزن،
   وui بيتلف عشان البانل يضاف بعد إعدادات الأداة. */
try{
 const _reg=STC.reg.bind(STC);
 STC.reg=function(def){
  if(def&&typeof def.render==="function"&&!def.__stedR){
   const r=def.render;
   def.render=function(cv,p,t,st){
    try{STED.watch();STED.cur=p;STED.hook(cv,p)}catch(e){}
    try{return r.call(this,cv,p,t,st)}finally{STED.cur=p}
   };
   def.__stSrc=String(r);def.__stedR=1;
  }
  if(def&&typeof def.ui==="function"&&!def.__stedU){
   const u=def.ui;
   def.ui=function(h,ctx){u.call(this,h,ctx);try{STED.panel(h,ctx,def)}catch(e){}};
   def.__stedU=1;
  }
  return _reg(def);
 };
 /* الأدوات اللي اتسجلت قبل ما الملف يتحمّل (زي اللي متحزّمة في b6) مش هتلتقط
    اللفّ فوق، فبنلفّها هنا مرة واحدة، وبعد كده كل تسجيل جديد بياخد اللفّ من فوق. */
 STED.retro=function(){
  try{
   const ids=(STC.order||[]).slice();
   for(const id of ids){
    const d=STC.tools[id];if(!d||d.__stedR&&d.__stedU)continue;
    if(typeof d.render==="function"&&!d.__stedR){
     const r=d.render;
     d.render=function(cv,p,t,st){try{STED.watch();STED.cur=p;STED.hook(cv,p)}catch(e){}return r.call(this,cv,p,t,st)};
     d.__stSrc=String(r);d.__stedR=1;
    }
    if(typeof d.ui==="function"&&!d.__stedU){
     const u=d.ui;
     d.ui=function(h,ctx){u.call(this,h,ctx);try{STED.panel(h,ctx,d)}catch(e){}};
     d.__stedU=1;
    }
   }
  }catch(e){}
 };
 STED.retro();
}catch(e){}
