/* ==========================================================
   st-alpha.js — طبقة شفافة لكل حركة برمجية (MOV بألفا / بديل PNG)
   كل عنصر متحرك (عدّاد، نبض رنين، كتابة بحث، …) بيطلع لوحده على ملف MOV
   بمقاسه بالظبط، فوق عنصره في كمتازيا. الحركة بتتخبز في الملف (مفيش render)،
   ولما الحركة تخلص الطبقة بتبقى شفافة تمامًا فيبان النص الأصلي القابل للتعديل
   اللي تحتها. البداية والمدة والسرعة لكل عنصر لوحده، والكساء (easing) متخبز.
   لو الترميز فشل، بنرجع PNG sequence جوه الـzip بدل الـMOV.
   ========================================================== */
(function(){
 const FPSD=30, MAXPX=24e6;   // سقف بكسلات لكل طبقة (يقلّل الـfps لو الحجم كبير)

 /* ---------- أدوات ---------- */
 function ss(){return window.SOCIALSIM||null}
 const sm=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
 const lin=t=>Math.max(0,Math.min(1,t));
 const easeOf=n=>n==="linear"?lin:sm;
 const midY=L=>L.base-L.size*.36;
 const slug=s=>String(s||"layer").replace(/[^\w\u0600-\u06FF-]+/g,"_").slice(0,40);

 function pngBytes(cv){return new Promise((ok,no)=>cv.toBlob(b=>{if(!b)return no(new Error("toBlob"));const r=new FileReader();
  r.onload=()=>ok(new Uint8Array(r.result));r.onerror=()=>no(new Error("read"));r.readAsArrayBuffer(b)},"image/png"))}

 /* ---------- الرسم: نص بنفس مكان المعاينة بالظبط ---------- */
 function drawTxt(c,L,str){
  const S=ss();c.save();c.direction=(L.align==="right")?"rtl":"ltr";c.font=(L.weight||"600")+" "+L.size+"px "+(S?S.FONT:"sans-serif");
  c.fillStyle=L.color;c.textAlign=L.align||"left";c.textBaseline="middle";c.fillText(String(str==null?"":str),L.ax,midY(L));c.restore();
 }

 /* ---------- خطة الطبقات الشفافة ---------- */
 /* كل عنصر: {name, mode:'replace'|'cover', targets:[اسم الطبقة الثابتة], t0, span, speed, box, draw(c,t)} */
 function list(params,dur,W,H){
  const S=ss();if(!S||typeof S.layers!=="function")return [];
  const p=JSON.parse(JSON.stringify(params||{}));
  const kind=p.kind||"post", C=S.PLAT[p.platform]||S.PLAT.fb, fmt=S.fmt;
  const layers=S.layers(p,dur,W,H);
  const byName={};layers.forEach(L=>{byName[L.name]=L});
  const out=[];
  const padBox=(L,px)=>({x:L.cx-L.w/2-(px||8),y:L.cy-L.h/2-(px||6),w:L.w+(px||8)*2,h:L.h+(px||6)*2});
  const kAt=(t,e)=>{const rt=Math.max(0,Math.min(1,(t-(+p.reactT0||0))/Math.max(.2,+p.reactDur||1.6)));return e(rt)};

  if(kind==="post"&&(+p.reactAnim!==0)){
   const t0=Math.max(0,+p.reactT0||0), span=Math.max(.2,+p.reactDur||1.6);
   const statL=byName["stats"];
   if(statL){
    const e=easeOf(p.ease||"smooth");
    out.push({name:"عدّاد الأرقام",mode:"replace",targets:["stats"],t0,span,speed:1,box:padBox(statL,10),
     draw:(c,t)=>{const k=kAt(t,e),L=statL;
      const str=p.platform==="ig"?fmt(p.likes*k)+" إعجاب":fmt(p.likes*k)+"  ·  "+fmt(p.comments*k)+" تعليق  ·  "+fmt(p.shares*k)+" مشاركة";
      drawTxt(c,L,str)}});
   }
   const withNum=(p.platform==="x"||p.platform==="tt");
   if(withNum)C.act.forEach((a2,i)=>{
    const L=byName["act"+(i+1)];if(!L)return;
    const val=a2[0]==="heart"||a2[0]==="like"?p.likes:a2[0]==="comment"?p.comments:a2[0]==="eye"?p.likes*7:p.shares;
    const e=easeOf(p.ease||"smooth");
    out.push({name:"عدّاد "+(a2[1]||a2[0]),mode:"replace",targets:["act"+(i+1)],t0:t0+.07*(i+1),span,speed:1,box:padBox(L,8),
     draw:(c,t)=>{drawTxt(c,L,fmt(val*kAt(t,e)))}});
   });
  }

  if(kind==="search"){
   const L=byName["query"],q=String(p.query||"");
   if(L&&q.trim()){
    const cps=Math.max(1,+p.cps||9),n=[...q].length,span=Math.max(1/FPSD,n/cps),t0=Math.max(0,+p.t0||0);
    const rtl=p.dir!=="ltr",D=p.dark;
    out.push({name:"كتابة البحث",mode:"replace",targets:["query"],t0,span,speed:1,box:padBox(L,18),
     draw:(c,t)=>{
      const typed=Math.min(n,Math.floor(Math.max(0,t-t0)*cps)),shown=[...q].slice(0,typed).join("");
      drawTxt(c,L,shown);
      const w=(()=>{c.save();c.font=(L.weight||"600")+" "+L.size+"px "+S.FONT;const ww=c.measureText(shown).width;c.restore();return ww})();
      if(Math.floor(t*2.2)%2===0||typed<n){c.save();c.fillStyle=L.color;c.fillRect(rtl?L.ax-w-4:L.ax+w+3,midY(L)-L.size*.6,3,L.size*1.2);c.restore()}
     }});
   }
  }

  if(kind==="call"){
   const R=byName["rings"];
   const acc=(+p.acceptAt>0?+p.acceptAt:null);
   if(R){
    const rtl=p.dir!=="ltr",cx=W/2,cy=H*.36,r=170;
    out.push({name:"نبض الرنين",mode:"cover",targets:["rings"],t0:0,span:Math.min(dur,acc==null?dur:acc),speed:1,box:{x:R.x,y:R.y,w:R.w,h:R.h},
     draw:(c,t)=>{for(let i=0;i<3;i++){const ph=((t*.9+i/3)%1);c.strokeStyle="#6c8cff";c.globalAlpha=(1-ph)*.55;c.lineWidth=6;
      c.beginPath();c.arc(cx,cy,r+20+ph*190,0,7);c.stroke()}c.globalAlpha=1}});
   }
  }
  return out;
 }

 /* ---------- رندر إطار بإطار ---------- */
 function framesOf(ov,fps){
  let bw=Math.max(2,Math.ceil(ov.box.w)),bh=Math.max(2,Math.ceil(ov.box.h));
  const f=Math.max(1,Math.round(ov.span/ov.speed*fps));
  // لو الطبقة كبيرة: نرندر بمقاس أصغر والكامتازيا بتكبّرها (الحركة ناعمة والملف أخف)
  let q=1;
  while(bw*q*bh*q*f>MAXPX&&q>0.3)q=Math.max(0.3,q*0.72);
  if(q<1){bw=Math.max(2,Math.ceil(bw*q));bh=Math.max(2,Math.ceil(bh*q))}
  const cv=document.createElement("canvas");cv.width=bw;cv.height=bh;
  const c=cv.getContext("2d");c.direction="ltr";
  return {bw,bh,f,q,cv,c,render(i){
   c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,bw,bh);
   c.save();c.scale(q,q);c.translate(-ov.box.x,-ov.box.y);c.beginPath();c.rect(ov.box.x,ov.box.y,bw/q+2,bh/q+2);c.clip();
   try{ov.draw(c,ov.t0+(i/fps)*ov.speed)}catch(e){}
   c.restore();c.globalAlpha=1;return cv}};
 }

 async function encode(fr,ov,fps){
  const F=await FFIMP.load(()=>{});
  const dir="al"+Math.random().toString(36).slice(2,8);
  const o=dir+".mov";
  try{await F.createDir(dir)}catch(e){}
  try{
   for(let i=0;i<fr.f;i++){fr.render(i);const b=await pngBytes(fr.cv);await F.writeFile(dir+"/f"+String(i).padStart(4,"0")+".png",b)}
   const tryCodec=async(codec,args)=>{
    try{await F.deleteFile(o)}catch(e){}
    const rc=await F.exec(["-y","-framerate",String(fps),"-i",dir+"/f%04d.png"].concat(args,["-vendor","apl0","-an",o]));
    if(rc!==0)return null;
    try{const d=await F.readFile(o);return (d&&d.length)?d:null}catch(e){return null}
   };
   const pref=window.ALPHA_FORCE||"qtrle";
   const pr=()=>tryCodec("prores",["-c:v","prores_ks","-profile:v","4444","-pix_fmt","yuva444p10le"]);
   const qr=()=>tryCodec("qtrle",["-c:v","qtrle","-pix_fmt","argb"]);
   let bytes=null,codec=pref;
   if(pref==="qtrle"){bytes=await qr();if(!bytes){bytes=await pr();codec="prores"}}
   else{bytes=await pr();if(!bytes){bytes=await qr();codec="qtrle"}}
   return {bytes,codec};
  }finally{
   try{const L=await F.listDir(dir);for(const e of L)await F.deleteFile(dir+"/"+e.name).catch(()=>{})}catch(e){}
   try{await F.deleteDir(dir)}catch(e){}
   try{await F.deleteFile(o)}catch(e){}
  }
 }

 /* ---------- طبقة واحدة ---------- */
 async function layer(ov,fps){
  fps=Math.max(1,Math.round(fps||FPSD));
  const fr=framesOf(ov,fps);
  const t0=performance.now();
  const enc=await encode(fr,ov,fps);
  const ms=Math.round(performance.now()-t0);
  if(enc&&enc.bytes){
   return {name:ov.name,mode:ov.mode,codec:enc.codec,kind:enc.codec==="prores"?"mov-prores":"mov-qtrle",
    bytes:enc.bytes,w:fr.bw,h:fr.bh,frames:fr.f,fps:fps,fpsUsed:Math.round(fps*(fr.f/Math.max(1,ov.span/ov.speed))/fps),q:fr.q,
    dur:ov.span/ov.speed,t0:ov.t0,speed:ov.speed,ms,box:ov.box,ext:"mov"};
  }
  // بديل: PNG sequence
  const seq=[];
  for(let i=0;i<fr.f;i++){fr.render(i);seq.push(await pngBytes(fr.cv))}
  return {name:ov.name,mode:ov.mode,kind:"pngseq",frames:fr.f,fps,w:fr.bw,h:fr.bh,dur:ov.span/ov.speed,t0:ov.t0,
   speed:ov.speed,ms:Math.round(performance.now()-t0),box:ov.box,ext:"zip",seq};
 }


 /* ---------- تطبيق قواعد الطبقات على الخطة الثابتة ---------- */
 function apply(layers,made,ovs){
  for(const M of made){
   const o=(ovs||[]).find(x=>x.name===M.name)||{},tg=o.targets||[];
   for(const nm of tg){
    const ix=layers.findIndex(L=>L.name===nm);if(ix<0)continue;
    if(M.mode==="cover")layers.splice(ix,1);
    else layers[ix].t0=Math.max(+layers[ix].t0||0,M.t0+M.dur);
   }
  }
  return layers;
 }
 try{window.ALPHA={list,layer,apply,drawTxt,framesOf,version:1}}catch(e){}
})();
