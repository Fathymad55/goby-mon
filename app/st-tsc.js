/* ==========================================================
   st-tsc.js — «مشروع كمتازيا بطبقات» لمحاكي السوشيال
   بيصدّر zip فيه project.tscproj + media/: كل عنصر باين في اللقطة على تراك لوحده،
   والنصوص كليبات نص حقيقية قابلة للتعديل في كمتازيا، والصور ملفات منفصلة.
   الأبعاد والتوقيتات بتتحسب من نفس اللي المعاينة بترسمه، فالمكان مطابق.
   ========================================================== */
(function(){
 const LAYER_ID="tsclayers";
 function on(){try{const p=JSON.parse(localStorage.getItem("goby.exprof")||"null");return !!(p&&p.id===LAYER_ID)}catch(e){return false}}
 function socialClip(){
  const cl=(typeof S!=="undefined"&&S&&S.clips)?S.clips:[];
  const ok=c=>c&&c.type==="studio"&&c.st&&c.st.tool==="socialsim";
  const sel=cl.find(c=>c.id===S.sel&&ok(c));if(sel)return sel;
  const all=cl.filter(ok);return all.length?all[all.length-1]:null;
 }
 const hex=h=>{const m=/^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(h||"").trim());if(!m)return{r:1,g:1,b:1,a:1};
  const v=parseInt(m[1],16);return{r:((v>>16)&255)/255,g:((v>>8)&255)/255,b:(v&255)/255,a:m[2]?parseInt(m[2],16)/255:1}};

 function framePlate(clip,t){
  const cv=document.createElement("canvas");cv.width=Math.round(S.w);cv.height=Math.round(S.h);
  const keep=S.clips;S.clips=keep.filter(x=>x!==clip);
  try{draw(cv.getContext("2d"),t,S.w,S.h,1)}catch(e){}
  finally{S.clips=keep}
  return cv;
 }
 function plate(L,PS){
  const w=Math.max(1,Math.ceil(L.w*PS)),h=Math.max(1,Math.ceil(L.h*PS));
  const cv=document.createElement("canvas");cv.width=w;cv.height=h;
  const c=cv.getContext("2d");c.direction="ltr";c.scale(PS,PS);c.translate(-L.x,-L.y);
  try{L.paint(c)}catch(e){}
  return cv;
 }

 function project(o){
  const F=o.F,W=o.W,H=o.H,clips=o.clips;
  const meta={WinSubProjectDisplayName:"",clipSpeedAttribute:false,effectApplied:"none"};
  let nid=10;const nxt=()=>++nid;
  const bin=[],files=[],names=new Map();
  const addImg=(name,cv)=>{if(names.has(name))return names.get(name);
   const id=bin.length+1;names.set(name,id);
   bin.push({id,src:"media/"+name,rect:[0,0,cv.width,cv.height],lastMod:"20260101T000000",
    sourceTracks:[{range:[0,1],type:1,editRate:10000000,trackRect:[0,0,cv.width,cv.height],sampleRate:0,bitDepth:8,numChannels:0,integratedLUFS:100.0,peakLevel:-1.0,metaData:""}]});
   files.push({name:"media/"+name,cv});return id};
  const addVid=(name,w,h)=>{if(names.has(name))return names.get(name);
   const id=bin.length+1;names.set(name,id);
   bin.push({id,src:"media/"+name,rect:[0,0,Math.max(2,Math.round(w)),Math.max(2,Math.round(h))],lastMod:"20260101T000000",
    sourceTracks:[{range:[0,1],type:1,editRate:10000000,trackRect:[0,0,Math.max(2,Math.round(w)),Math.max(2,Math.round(h))],sampleRate:0,bitDepth:8,numChannels:0,integratedLUFS:100.0,peakLevel:-1.0,metaData:""}]});
   return id};
  const nt=clips.reduce((m,c)=>Math.max(m,c.track+1),0);
  const T=[];for(let i=0;i<nt;i++)T.push([]);
  const end=Math.max.apply(null,clips.map(c=>c.start+c.dur));
  for(const c of clips.slice().sort((a,b)=>(a.track-b.track)||(a.start-b.start))){
   const s=Math.round(c.start*F),d=Math.max(1,Math.round(c.dur*F));
   const par={translation0:c.x||0,translation1:c.y||0,scale0:c.scale==null?1:c.scale,scale1:c.scale==null?1:c.scale,opacity:c.opacity==null?1:c.opacity};
   const com=()=>({effects:[],start:s,duration:d,mediaStart:0,mediaDuration:d,scalar:1,metadata:Object.assign({},meta),animationTracks:{}});
   let m;
   if(c.type==="text"){
    const col=hex(c.color);
    m={id:nxt(),_type:"Callout",
     def:{kind:"remix",shape:"text",style:"basic",height:Math.max(24,Math.round(c.h)),width:Math.max(24,Math.round(c.w)),
      "line-spacing":0.0,"word-wrap":1.0,"horizontal-alignment":"center","vertical-alignment":"center","resize-behavior":"resizeText",
      text:String(c.text==null?"":c.text),
      font:{"color-blue":col.b,"color-green":col.g,"color-red":col.r,size:Math.max(6,Math.round(c.size*10)/10),tracking:0.0,name:"Arial",weight:"Regular"}},
     attributes:{autoRotateText:true},parameters:par,...com()};
    m.mediaStart=0;
   }else if(c.type==="video"){
    const sid=addVid(c.file,c.pxw,c.pxh);
    m={id:nxt(),_type:"IMFile",src:sid,trackNumber:0,trimStartSum:0,
     attributes:{ident:String(c.file).replace(/\.(mov|zip|mp4)$/i,"")},parameters:par,...com()};
    m.mediaStart=0;m.mediaDuration=Math.max(1,Math.round(c.mediaFrames||d));
    m.scalar=c.speed==null?1:c.speed;
   }else{
    const sid=addImg(c.file,c.cv);
    m={id:nxt(),_type:"IMFile",src:sid,trackNumber:0,trimStartSum:0,
     attributes:{ident:String(c.file).replace(/\.png$/i,"")},parameters:par,...com()};
    m.mediaStart=0;m.mediaDuration=1;
   }
   T[c.track].push(m);
  }
  const ta=i=>({ident:"Track "+(i+1),audioMuted:false,videoHidden:false,magnetic:false,matte:0,metadata:{IsLocked:"False",trackHeight:"48"}});
  return {proj:{title:"Goby mon — محاكي سوشيال",description:"",author:"",targetLoudness:-18.0,shouldApplyLoudnessNormalization:true,
    videoFormatFrameRate:F,audioFormatSampleRate:44100,width:W,height:H,version:"3.0",editRate:F,
    authoringClientName:{name:"Camtasia",platform:"Mac",version:"2019.0.9"},
    sourceBin:bin,
    timeline:{id:3,sceneTrack:{scenes:[{duration:end,title:"",type:"",csml:{tracks:T.map((ms,i)=>({trackIndex:i,medias:ms}))}}]},
     trackAttributes:T.map((_,i)=>ta(i)),
     captionAttributes:{enabled:true,fontName:"Arial",fontSize:64,backgroundColor:[0,0,0,191],foregroundColor:[255,255,255,255],lang:"en",alignment:0,defaultFontSize:true,opacity:0.5,backgroundEnabled:true,backgroundOnlyAroundText:true},
     backgroundColor:[0,0,0,255]},
    metadata:{CanvasZoom:100,Date:"2026-01-01 12:00:00 AM",IsAutoSave:"0",Language:"ENU",ProjectDimensionsChanged:"0"}},
   files};
 }

 function check(proj,files,medias){
  const errs=[];
  const bin=proj.sourceBin||[];
  const bids=new Set();bin.forEach(b=>{if(bids.has(b.id))errs.push("id مصدر مكرر: "+b.id);bids.add(b.id)});
  const have=new Set(files.map(f=>f.name));if(medias)medias.forEach(n=>have.add(n));
  bin.forEach(b=>{if(!have.has(b.src))errs.push("ملف ناقص: "+b.src)});
  const tracks=proj.timeline.sceneTrack.scenes[0].csml.tracks;
  if(!tracks.length)errs.push("مفيش تراكات");
  const cids=new Set();
  tracks.forEach(t=>t.medias.forEach(m=>{
   if(cids.has(m.id))errs.push("id كليب مكرر: "+m.id);cids.add(m.id);
   if(!(m.duration>0))errs.push("كليب بدون مدة");
   if(m._type==="Callout"){if(!m.def||typeof m.def.text!=="string")errs.push("كليب نص بدون نص");if(!m.def.font||!m.def.font.name)errs.push("كليب نص بدون خط")}
   if(m._type==="IMFile"&&!bids.has(m.src))errs.push("كليب صورة بدون مصدر");
  }));
  return errs;
 }

 async function build(){
  try{
   /* رسالة واحدة بدل اتنين: الموديول بيتحمّل عند الطلب، فـ«مش محمّل» كانت مضلّلة —
      المشكلة الحقيقية إن المشروع مفيهوش كليب محاكي سوشيال. */
   const clip=socialClip();
   if(!clip){toast("البروفايل ده بيشتغل على كليب «محاكي سوشيال» — ضيف الكليب على التايم لاين الأول");return}
   if(!window.SOCIALSIM||typeof SOCIALSIM.layers!=="function"){
    try{if(window.STU&&STU.loadTool)await STU.loadTool("socialsim")}catch(e){}
    if(!window.SOCIALSIM||typeof SOCIALSIM.layers!=="function"){toast("مش قادر أحمّل محاكي السوشيال — افتح الأداة من الاستوديو مرة واحدة وجرّب تاني");return}
   }
   toast("بجهّز مشروع كمتازيا بطبقات…");
   const W=Math.round(S.w),H=Math.round(S.h),F=FPS();
   const size={w:clip.st.w||1080,h:clip.st.h||1080};
   const dw=((clip.p&&clip.p.w)||.6)*W, dh=dw*size.h/size.w;
   const left=(((clip.p&&clip.p.x!=null)?clip.p.x:.5)*W)-dw/2;
   const top=(((clip.p&&clip.p.y!=null)?clip.p.y:.5)*H)-dh/2;
   const sc=dw/size.w;
   const dur=Math.max(.5,clip.dur||5);
   const params=JSON.parse(JSON.stringify(clip.st.params||{}));
   const layers=SOCIALSIM.layers(params,dur,size.w,size.h);
   if(!layers.length){toast("مفيش عناصر أتصدّرها");return}
   // ===== طبقات شفافة للحركات البرمجية (MOV بألفا) =====
   let ovs=[],made=[];
   try{ovs=(window.ALPHA&&ALPHA.list)?ALPHA.list(params,dur,size.w,size.h):[]}catch(e){}
   if(ovs.length){
    /* نقصّ طبقة الحركة عند مدة العنصر — مفيش طبقة تعدّي نهاية المشهد */
    ovs=ovs.filter(o=>o&&(+o.t0||0)<dur);
    ovs.forEach(o=>{o.span=Math.max(1/F,Math.min(+o.span||dur,(dur-(+o.t0||0))))});
    for(let i=0;i<ovs.length;i++){
     try{toast("طبقة حركة "+(i+1)+"/"+ovs.length+": "+ovs[i].name+"…")}catch(_){}
     try{made.push(await ALPHA.layer(ovs[i],F))}catch(e){try{toast("طبقة الحركة فشلت: "+ovs[i].name)}catch(_){}}
    }
    if(window.ALPHA&&ALPHA.apply)ALPHA.apply(layers,made,ovs);
   }
   const PS=Math.min(2.5,Math.max(1,sc));
   const clips=[];
   const totalDur=Math.max(S.dur||0,clip.start+dur);
   const bg=framePlate(clip,clip.start+Math.min(.7,dur));
   clips.push({track:0,type:"image",file:"bg.png",cv:bg,x:0,y:0,scale:1,opacity:1,start:0,dur:totalDur});
   let tr=1,n=0;
   for(const L of layers){
    const t0=Math.max(0,Math.min(dur-1/F,L.t0||0)), t1=(L.t1==null?dur:Math.min(dur,L.t1));
    if(t1<=t0+1e-6)continue;
    const du=Math.max(1/F,t1-t0);
    if(du<1/F)continue;
    if(L.type==="text"){
     if(!String(L.text||"").trim())continue;
     clips.push({track:tr++,type:"text",text:L.text,
      w:L.w*sc,h:L.h*sc,size:L.size*sc,color:L.color,
      x:left+L.cx*sc-W/2,y:top+L.cy*sc-H/2,
      start:clip.start+t0,dur:du,opacity:hex(L.color).a});
    }else{
     const cv=plate(L,PS);n++;
     clips.push({track:tr++,type:"image",file:"layer"+String(n).padStart(2,"0")+".png",cv,
      x:left+(L.x+L.w/2)*sc-W/2,y:top+(L.y+L.h/2)*sc-H/2,
      scale:(L.w*sc)/cv.width,start:clip.start+t0,dur:du,opacity:1});
    }
   }
   // ===== كليبات طبقات الحركة فوق عناصرها =====
   const alphaFiles=[],medias=[],alphaInfo=[];
   for(let i=0;i<made.length;i++){
    const M=made[i],nm="alpha_"+String(i+1).padStart(2,"0");
    const bw=Math.max(2,Math.ceil(M.box.w)),bh=Math.max(2,Math.ceil(M.box.h));
    const cx=(M.box.x+M.box.w/2)*sc+left, cy=(M.box.y+M.box.h/2)*sc+top;
    const durW=Math.max(1/F,Math.min(M.dur,Math.max(0,dur-(M.t0||0))));
    alphaInfo.push({layer:nm,name:M.name,mode:M.mode,start:+(M.t0.toFixed(3)),duration:+durW.toFixed(3),
     speed:M.speed,fps:M.fps,frames:M.frames,size:[M.w,M.h],codec:M.kind,box:[Math.round(M.box.x),Math.round(M.box.y),bw,bh],ms:M.ms});
    if(M.bytes){
     alphaFiles.push({name:"media/"+nm+".mov",data:M.bytes});medias.push("media/"+nm+".mov");
     clips.push({track:tr++,type:"video",file:nm+".mov",pxw:M.w,pxh:M.h,mediaFrames:M.frames,
      x:cx-W/2,y:cy-H/2,scale:(bw*sc)/M.w,start:clip.start+M.t0,dur:durW,speed:M.speed,opacity:1});
    }else if(M.seq&&M.seq.length){
     for(let j=0;j<M.seq.length;j++)alphaFiles.push({name:"media/"+nm+"/f"+String(j+1).padStart(4,"0")+".png",data:M.seq[j]});
     try{
      const bm=await createImageBitmap(new Blob([M.seq[0]],{type:"image/png"}));
      const cv=document.createElement("canvas");cv.width=bm.width;cv.height=bm.height;cv.getContext("2d").drawImage(bm,0,0);
      clips.push({track:tr++,type:"image",file:nm+".png",cv,x:cx-W/2,y:cy-H/2,scale:(bw*sc)/cv.width,start:clip.start+M.t0,dur:durW,opacity:1});
     }catch(e){}
    }
   }
   const {proj,files}=project({W,H,F,clips});
   const errs=check(proj,files,medias);
   if(errs.length)throw new Error(errs.slice(0,3).join(" · "));
   const zipFiles=[];
   for(const f of files){
    const blob=await new Promise(r=>f.cv.toBlob(r,"image/png"));
    zipFiles.push({name:f.name,data:new Uint8Array(await blob.arrayBuffer())});
   }
   for(const af of alphaFiles)zipFiles.push(af);
   if(alphaInfo.length)zipFiles.push({name:"alpha_timings.json",data:new TextEncoder().encode(JSON.stringify({fps:F,layers:alphaInfo},null,2))});
   const codecs=[...new Set(alphaInfo.map(a=>a.codec))].join("+")||"";
   const codecName=codecs.indexOf("prores")>=0&&codecs.indexOf("qtrle")<0?"ProRes 4444 بألفا":"QuickTime Animation بألفا";
   const readme="مشروع كمتازيا بطبقات — محاكي سوشيال (Goby mon)\n\n"+
    "1) افتح project.tscproj في Camtasia. لو ظهرت الميديا offline استعمل Relink ووجّه لمجلد media.\n"+
    "2) كل عنصر باين في اللقطة على تراك لوحده: الخلفية تحت، وبعدها الكارت/البابلز/الأفاتارات كصور، والنصوص كليبات نص حقيقية.\n"+
    "3) النصوص قابلة للتعديل: دوس على كليب النص وغيّر الكلام أو الخط أو المقاس من لوحة الخصائص. الأسماء والأرقام والوقت والتوقيتات كلها نصوص حقيقية، مش صورة.\n"+
    "4) التوقيت محفوظ: بداية ونهاية كل عنصر زي التايم لاين بالظبط. في التعليقات كل تعليق بيبدأ في وقته، وفي المكالمة الرد بيحصل في وقته.\n"+
    "5) الحركة البرمجية: اللي في البند 6 متخبزة كطبقة حركة شفافة. اللي لسه مش متخبز (سكرول الفيديو بالمفاتيح، دخول الكارت، نبض أيقونة الإعجاب) واصل بحالته النهائية زي الأول. لو عايز الحركة زي المعاينة بالظبط من غير طبقات، سيبها كفيديو (بروفايل «مشروع كمتازيا» العادي).\n"+
    (alphaInfo.length?("\n6) طبقات الحركة الشفافة: "+alphaInfo.length+" ملف MOV بألفا ("+codecName+") فوق كل عنصر متحرك، فوقيه بالظبط في مكانه، بنفس البداية والمدة والسرعة.\n"+
      "   - العدّاد بيعدّ من صفر للرقم النهائي جوه كمتازيا، ولما يخلص الطبقة بتبقى شفافة تمامًا فيبان كليب النص القابل للتعديل اللي تحتها.\n"+
      "   - كل طبقة ليها بدايتها ومدةها وسرعتها لوحدها، ومكتوبين في alpha_timings.json جوه الـzip.\n"+
      "   - لو الألفا مش باينة عندك (خلفية سودا): قولّي وأنا أطلّعها PNG sequence بدل MOV.\n"):"");
   zipFiles.push({name:"README.txt",data:new TextEncoder().encode(readme)});
   zipFiles.unshift({name:"project.tscproj",data:new TextEncoder().encode(JSON.stringify(proj,null,2))});
   if(window.__layDebug)try{window.__layDebugPkg={proj:JSON.parse(JSON.stringify(proj)),files:zipFiles.map(f=>({name:f.name,b64:f.data&&f.data.length?"":"",url:""}))}}catch(_){}
   if(window.__layDebug)try{window.__layDebugPkg={proj:JSON.parse(JSON.stringify(proj)),files:files.map(f=>({name:f.name,url:f.cv.toDataURL("image/png")}))}}catch(_){}
   const z=await TSCZ(zipFiles);
   const txt=clips.filter(c=>c.type==="text").length,img=clips.filter(c=>c.type==="image").length;
   toast("مشروع كمتازيا بطبقات: "+txt+" كليب نص + "+img+" صورة + "+alphaInfo.length+" طبقة حركة على "+tr+" تراك"+(codecs?" ("+codecs+")":""));
   await deliverBlob(z,"zip");
  }catch(e){toast("مشروع كمتازيا بطبقات فشل: "+((e&&e.message)||e))}
 }

 try{window.TSCLAY={build,on,ensureProfRow,layersOfClip:()=>{const c=socialClip();return c?SOCIALSIM.layers(JSON.parse(JSON.stringify(c.st.params)),c.dur,c.st.w,c.st.h):[]}}}catch(e){}


 /* صف البروفايلات في نافذة التصدير — بنضمن إنه يظهر (بيدخل جوه الكارت فوق) */
 function ensureProfRow(){
  try{
   const el=document.getElementById("expDlg");
   if(!el||el.classList.contains("hide")||el.querySelector("#exProf"))return;
   const list=(window.EXPROF&&window.EXPROF.list)||[{id:"camtasia",n:"مشروع كمتازيا"},{id:LAYER_ID,n:"مشروع كمتازيا بطبقات"}];
   let last=null;try{last=JSON.parse(localStorage.getItem("goby.exprof")||"null")}catch(e){}
   const box=document.createElement("div");box.id="exProf";box.style.cssText="margin:2px 0 10px";
   const lab=document.createElement("label");lab.className="ds-lab";lab.textContent="بروفايل تصدير جاهز";box.appendChild(lab);
   const row=document.createElement("div");row.style.cssText="display:flex;gap:6px;flex-wrap:wrap";box.appendChild(row);
   list.forEach(p=>{
    const b=document.createElement("button");b.type="button";b.textContent=p.n;b.dataset.p=p.id;
    const on=last&&last.id===p.id;
    b.style.cssText="padding:5px 9px;border-radius:9px;border:1px solid "+(on?"#6c8cff":"#ffffff26")+";background:"+(on?"#1b2a55":"#0e1424")+";color:#dbe3ff;font:700 11px Cairo,system-ui;cursor:pointer";
    if(p.id==="camtasia"||p.id===LAYER_ID)b.style.boxShadow="0 0 0 1px #a06cff88";
    b.onclick=()=>{try{(window.EXPROF&&window.EXPROF.apply)?EXPROF.apply(p):localStorage.setItem("goby.exprof",JSON.stringify(p))}catch(e){}
     row.querySelectorAll("button").forEach(x=>{const k=x===b;x.style.borderColor=k?"#6c8cff":"#ffffff26";x.style.background=k?"#1b2a55":"#0e1424"})};
    row.appendChild(b);
   });
   const head=el.querySelector(".ds-card");const first=head?head.querySelector(".ds-lab"):null;
   if(first&&first.parentNode===head)head.insertBefore(box,first);else el.appendChild(box);
  }catch(e){}
 }
 setInterval(()=>{if(document.hidden)return;const v=document.querySelector("#exWrap,#exPanel,#exportPanel");if(v&&!v.offsetParent)return;ensureProfRow()},2000);
 document.addEventListener("click",()=>{setTimeout(ensureProfRow,60);setTimeout(ensureProfRow,300)},true);

 /* الاختيار: بروفايل «مشروع كمتازيا بطبقات» في نافذة التصدير بيحوّل زرار التصدير للطبقات */
 document.addEventListener("click",e=>{
  const b=e.target&&e.target.closest?e.target.closest("#exGo"):null;
  if(!b||!on())return;
  e.preventDefault();e.stopPropagation();
  if(e.stopImmediatePropagation)e.stopImmediatePropagation();
  try{const x=document.getElementById("exX");if(x)x.click()}catch(_){}
  setTimeout(()=>{build()},60);
 },true);
})();
