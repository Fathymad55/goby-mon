/* tpl-ui.js — واجهة القوالب: التلات سلاسل، المقاس، الميديا، الكاميرا، النص
   ==================================================================
   كل حاجة من هنا بتستخدم نفس أدوات المحرر (importFiles / buildTL / req / SRTX)،
   فمفيش مسار تاني ممكن يختلف عن المسار الحقيقي.
   ================================================================== */
(function(){
 if(window.TPLUI)return;
 const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 let ov=null,curSeries="reel",curRatio="9x16";

 function seriesCards(){
  const S=window.TPLSPEC;
  return S.ORDER.map(id=>{
   const s=S.SERIES[id];
   return `<button data-s="${id}" class="tplS ${id===curSeries?"on":""}">
     <b>${esc(s.short)}</b><span>${esc(s.name)}</span></button>`;
  }).join("");
 }
 function ratioCards(){
  const S=window.TPLSPEC;
  return S.RATIOS.map(r=>`<button data-r="${r.id}" class="tplR ${r.id===curRatio?"on":""}" title="${esc(r.note)}">
    <i>${esc(r.id.replace("x",":"))}</i><span>${esc(r.name)}</span></button>`).join("");
 }

 function panel(){
  if(ov){ov.remove();ov=null;return}
  const S=window.TPLSPEC;
  ov=document.createElement("div");ov.id="tplOv";
  ov.style.cssText="position:fixed;inset:0;z-index:9100;background:#000b;display:flex;align-items:center;justify-content:center;padding:12px;direction:rtl";
  ov.innerHTML=`<div style="width:min(720px,96vw);max-height:88vh;overflow:auto;background:#141a24;border:1px solid #2b3a52;border-radius:16px;padding:14px;color:#e8eefc;font-family:Cairo,system-ui,sans-serif">
   <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px">
     <b style="font-size:15px">قوالب السلاسل</b>
     <span style="font-size:11px;color:#8fa2bd">بتفتح كمشروع جديد في كل مرة — القالب نفسه ما بيتغيرش</span>
     <span style="flex:1"></span><button id="tplX" style="background:#1b2431;border:1px solid #2b3a52;color:#e8eefc;border-radius:8px;padding:4px 10px;cursor:pointer">إغلاق</button>
   </div>
   <div id="tplSRow" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${seriesCards()}</div>
   <div id="tplRRow" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${ratioCards()}</div>
   <div id="tplLook" style="font-size:11.5px;color:#9fb0cc;margin-bottom:8px;line-height:1.7"></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
     <button id="tplOpen" style="background:linear-gradient(180deg,#43d685,#2aa866);border:1px solid #2aa866;color:#07230f;font-weight:800;border-radius:10px;padding:8px 14px;cursor:pointer">افتح كمشروع جديد</button>
     <button id="tplSeed" style="background:#1b2431;border:1px solid #2b3a52;color:#cbd6ea;border-radius:10px;padding:8px 12px;cursor:pointer">حدّث القوالب</button>
   </div>
   <div style="border-top:1px solid #2b3a52;padding-top:10px">
     <b style="font-size:13px">الميديا والنص</b>
     <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
       <button id="tplPick" style="background:#1b2431;border:1px solid #2b3a52;color:#e8eefc;border-radius:10px;padding:8px 12px;cursor:pointer">اختار صور/فيديو</button>
       <button id="tplPickDir" style="background:#1b2431;border:1px solid #2b3a52;color:#e8eefc;border-radius:10px;padding:8px 12px;cursor:pointer">اختار فولدر</button>
       <input type="file" id="tplFiles" accept="image/*,video/*" multiple style="display:none">
       <input type="file" id="tplDir" webkitdirectory directory multiple style="display:none">
     </div>
     <div id="tplCamRow" style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"></div>
     <textarea id="tplTxt" rows="3" placeholder="الصق النص هنا — بيتقسم سطور على قاعدة القالب" style="width:100%;background:#0d131c;color:#e8eefc;border:1px solid #2b3a52;border-radius:9px;padding:8px;font-family:Cairo,sans-serif"></textarea>
     <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
       <button id="tplSplit" style="background:#1b2431;border:1px solid #2b3a52;color:#e8eefc;border-radius:10px;padding:7px 11px;cursor:pointer">وزّع النص</button>
       <button id="tplSRT" style="background:#1b2431;border:1px solid #2b3a52;color:#e8eefc;border-radius:10px;padding:7px 11px;cursor:pointer">استورد SRT</button>
       <input type="file" id="tplSRTF" accept=".srt,text/plain" style="display:none">
       <button id="tplSRTX" style="background:#1b2431;border:1px solid #2b3a52;color:#cbd6ea;border-radius:10px;padding:7px 11px;cursor:pointer">صدّر SRT</button>
     </div>
     <div id="tplMsg" style="font-size:11.5px;color:#9fb0cc;min-height:18px;line-height:1.7"></div>
   </div></div>`;
  document.body.appendChild(ov);
  ov.addEventListener("mousedown",e=>{if(e.target===ov)panel()});
  const q=s=>ov.querySelector(s);
  q("#tplX").onclick=panel;
  q("#tplSRow").onclick=e=>{const b=e.target.closest("[data-s]");if(!b)return;curSeries=b.dataset.s;
   ov.querySelectorAll("[data-s]").forEach(x=>x.classList.toggle("on",x===b));look()};
  q("#tplRRow").onclick=e=>{const b=e.target.closest("[data-r]");if(!b)return;curRatio=b.dataset.r;
   ov.querySelectorAll("[data-r]").forEach(x=>x.classList.toggle("on",x===b));look()};
  q("#tplOpen").onclick=()=>doOpen();
  q("#tplCamRow").onclick=e=>{const b=e.target.closest("[data-cam]");if(!b)return;
   ov.querySelectorAll("[data-cam]").forEach(x=>x.style.borderColor=x===b?"#43d685":"#2b3a52");
   applyCam(b.dataset.cam)};
  q("#tplSeed").onclick=async()=>{try{const r=await TPLSTORE.seed();msg("القوالب اتحدّثت ("+r.made.length+" سجل)")}catch(e){msg(e.message)}};
  q("#tplPick").onclick=()=>q("#tplFiles").click();
  q("#tplPickDir").onclick=()=>q("#tplDir").click();
  q("#tplFiles").onchange=async e=>{const f=[...e.target.files];e.target.value="";if(f.length)await dropMedia(f)};
  q("#tplDir").onchange=async e=>{const f=[...e.target.files].filter(x=>/^image\/|^video\//.test(x.type));e.target.value="";if(f.length)await dropMedia(f)};
  q("#tplSplit").onclick=()=>doSplit();
  q("#tplSRT").onclick=()=>q("#tplSRTF").click();
  q("#tplSRTF").onchange=async e=>{const f=e.target.files[0];e.target.value="";if(f)await doSRT(f)};
  q("#tplSRTX").onclick=()=>doSRTExport();
  look();
 }

 function msg(t){const m=document.getElementById("tplMsg");if(m)m.textContent=t||""}
 function look(){
  if(!ov||!window.TPLSPEC)return;
  const S=TPLSPEC.series(curSeries),L=TPLSPEC.layoutFor(curRatio,curSeries);
  const d=document.getElementById("tplLook");
  if(d)d.innerHTML=`<b style="color:#dbe4f7">${esc(S.name)}</b><br>${esc(S.look)}<br>
   المقاس <b>${L.w}×${L.h}</b> · برنتس ${L.printW}×${L.printH}px · ${L.cols} كولوم × ${L.rows} صف (${L.perScreen} في الشاشة) · كابشن ${L.capSize}px على ${(S.caption.y*100).toFixed(1)}% · نزول الكاميرا ${L.travel}px · تصدير ${L.export.w}×${L.export.h}`;
  const cam=document.getElementById("tplCamRow");
  if(cam){
   const list=window.TPLCAM?TPLCAM.list(curSeries):[];
   cam.innerHTML=list.map(id=>`<button data-cam="${id}" style="background:#16202e;border:1px solid #2b3a52;color:#dbe4f7;border-radius:10px;padding:6px 10px;cursor:pointer;font:700 11px Cairo,sans-serif">${esc(camName(id))}</button>`).join("");
  }
 }
 function camName(id){return (window.TPLCAM&&TPLCAM.names[id])||id}

 async function doOpen(){
  try{
   msg("بفتح القالب…");
   await TPLSTORE.ensure(curSeries,curRatio);
   const r=await TPLSTORE.open(TPLSTORE.recId(curSeries,curRatio));
   msg("اتفتح «"+(PS().cur&&PS().cur.name||"قالب")+"» كمشروع جديد"+(r.miss.length?" — "+r.miss.length+" ملف مفقود":"")+" · اختار صورك أو فيديوهاتك");
   if(ov)panel();
  }catch(e){msg(e.message||"فشل الفتح")}
 }

 function layoutNow(){
  try{return TPLSPEC.layoutFor({w:S.w,h:S.h},curSeries)}catch(e){return TPLSPEC.layoutFor(curRatio,curSeries)}
 }
 function tplClips(){return (S.clips||[]).filter(c=>c.tplPrint||c.tplBoard)}
 function pinFrame(c){return !!c.pinFrame}

 async function dropMedia(files){
  try{
   msg("بستورد "+files.length+" ملف…");
   const before=new Set((S.media||[]).map(m=>m.name));
   if(typeof importFiles==="function")await importFiles(files);
   const added=(S.media||[]).filter(m=>!before.has(m.name)&&(m.kind==="image"||m.kind==="video"));
   if(!added.length)return msg("مفيش صور أو فيديو في اللي اخترته");
   const L=layoutNow();
   const items=added.map(m=>({name:m.name,kind:m.kind,el:m.el,dur:m.dur,label:String(m.name).replace(/\.[^.]+$/,"")}));
   const roleTrack=r=>{const t=(S.tracks||[]).find(x=>x.role===r)||(S.tracks||[]).find(x=>x.k===r);return t?t.id:trackFor(r)};
   const res=TPLBOARD.place(items,{series:curSeries,layout:L,uid:S.uid,slot:L.slot,trackFor:roleTrack});
   /* شيل برنتس قديمة بنفس الأسماء (إعادة الاستخدام) وبعدين ضيف الجديدة */
   const names=new Set(items.map(i=>i.name));
   S.clips=(S.clips||[]).filter(c=>!(c.tplPrint&&names.has(c.mediaName)));
   const base=S.tplFrom?0:0;
   res.clips.forEach(c=>{c.tplPrint=1;if(typeof c.track!=="number")c.track=trackFor(c.type,c.track);c.start=+base;S.clips.push(c)});
   S.uid=Math.max(S.uid||1,res.uid);
   const need=Math.max(...res.clips.map(c=>c.start+c.dur),S.dur);
   if(need>S.dur)S.dur=Math.ceil(need+1);
   /* البرنتس بتفضل على اللوح طول المشروع، والكاميرا بتنزل عليهم على طوله */
   S.clips.forEach(c=>{if(c.tplPrint)c.dur=+S.dur});
   /* كاميرا القالب الافتراضية على اللوح الجديد */
   applyCam(defaultCam(),true);
   try{buildTL();insp();req()}catch(e){}
   msg(TPLBOARD.reportText(res.report));
  }catch(e){msg(e.message||"فشل وضع الميديا")}
 }
 function defaultCam(){
  const list=window.TPLCAM?TPLCAM.list(curSeries):[];
  return list[0]||"still";
 }
 function trackFor(kind,fallback){
  const want=(kind==="media"||kind==="image"||kind==="video")?"media":kind==="text"?"text":kind==="bg"?"bg":kind==="audio"?"audio":"shape";
  const t=(S.tracks||[]).find(t=>t.k===want);
  return t?t.id:(fallback!=null?fallback:1);
 }
 function applyCam(id,silent){
  try{
   const L=layoutNow();
   const clips=(S.clips||[]).filter(c=>c.type!=="audio"&&c.type!=="fx");
   const boardH=TPLBOARD.boardHeight(L,(S.clips||[]).filter(c=>c.type==="media").length);
   const travelPx=Math.max(L.travel,Math.round(boardH-L.h+L.travel*0.1));
   const r=TPLCAM.apply(id,{clips:clips,layout:L,span:+S.dur||L.slot,travelPx:travelPx,skip:c=>pinFrame(c)});
   try{buildTL();req()}catch(e){}
   if(!silent)msg("كاميرا «"+(TPLCAM.names[id]||id)+"»: "+TPLCAM.label(id,L)+" — اتطبقت على "+r.n+" عنصر");
   return r;
  }catch(e){msg(e.message||"فشل تطبيق الكاميرا")}
 }

 function doSplit(){
  try{
   const t=document.getElementById("tplTxt");
   const txt=t?t.value:"";
   if(!String(txt).trim())return msg("اكتب أو الصق النص الأول");
   const L=layoutNow();
   const st=S.tplFrom?0:0;
   const r=TPLTEXT.splitToClips(txt,curSeries,{layout:L,start:st,uid:S.uid});
   r.clips.forEach(c=>{c.track=trackFor("text");S.clips.push(c)});
   S.uid=Math.max(S.uid||1,r.uid);
   if(r.end>S.dur)S.dur=Math.ceil(r.end+.5);
   try{buildTL();insp();req()}catch(e){}
   msg(r.count+" سطر كابشن على قاعدة القالب ("+TPLSPEC.series(curSeries).split.minWords+"–"+TPLSPEC.series(curSeries).split.maxWords+" كلمة/سطر) — تقدر تحرك كل سطر بيدك");
  }catch(e){msg(e.message||"فشل التقسيم")}
 }
 async function doSRT(file){
  try{
   const txt=await file.text();
   const L=layoutNow();
   const r=TPLTEXT.fromSRT(txt,curSeries,{layout:L,start:0,uid:S.uid});
   if(!r.count)return msg("الملف مفيهوش سطور SRT صالحة");
   r.clips.forEach(c=>{c.track=trackFor("text");S.clips.push(c)});
   S.uid=Math.max(S.uid||1,r.uid);
   try{buildTL();insp();req()}catch(e){}
   msg("اتستورد "+r.count+" سطر من SRT بنفس التوقيتات، والنص زي ما هو");
  }catch(e){msg(e.message||"فشل استيراد SRT")}
 }
 function doSRTExport(){
  try{
   const r=TPLTEXT.toSRT(S.clips||[]);
   if(!r.count)return msg("مفيش كابشنات للتصدير");
   const nm=((PS().cur&&PS().cur.name)||"captions").replace(/[\\/:*?"<>|]+/g,"-").slice(0,60);
   const u=URL.createObjectURL(new Blob(["\ufeff"+r.text],{type:"text/plain;charset=utf-8"}));
   const a=document.createElement("a");a.href=u;a.download=nm+".srt";a.click();
   setTimeout(()=>URL.revokeObjectURL(u),2000);
   msg("اتصدّر SRT: "+r.count+" سطر"+(r.fixed?" · "+r.fixed+" تراكب اتصلح":""));
  }catch(e){msg(e.message||"فشل التصدير")}
 }

 function mount(){
  const top=document.getElementById("top");if(!top||document.getElementById("bTpl"))return;
  const b=document.createElement("button");b.id="bTpl";b.textContent="قوالب";b.title="قوالب السلاسل (كاركترات / ماذا لو / أغاني)";
  b.onclick=()=>{if(!window.TPLSPEC)return;panel()};
  const anchor=document.getElementById("bProj");
  if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(b,anchor);
  else top.insertBefore(b,top.firstChild);
  /* زرع القوالب والترحيل مرة عند الفتح */
  (async()=>{try{await TPLSTORE.migrate();await TPLSTORE.seed()}catch(e){}})();
 }
 window.TPLUI={panel:panel,mount:mount,applyCam:applyCam,dropMedia:dropMedia,setSeries:s=>{curSeries=s},setRatio:r=>{curRatio=r}};
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else setTimeout(mount,600);
 setTimeout(mount,2000);
})();
