/* Goby mon — دقة التصدير: من مقاس المشروع لحد 4K، زائد مقاس مخصص وقفل النسبة */
(function(){
 if(window.__EXPRES)return;window.__EXPRES=1;
 const ev=n=>Math.max(2,Math.round((+n||0)/2)*2);
 const R={mode:"proj",cw:1920,ch:1080};
 window.EXPRES=R;
 try{const j=JSON.parse(localStorage.getItem("goby.expres")||"null");
  if(j&&typeof j==="object"){if(["proj","1080","1440","2160","custom"].indexOf(j.mode)>=0)R.mode=j.mode;
   if(j.cw>0)R.cw=ev(j.cw);if(j.ch>0)R.ch=ev(j.ch)}}catch(e){}
 R.compat=true;
 try{if(localStorage.getItem("goby.expcompat")==="0")R.compat=false}catch(e){}
 window.EXPCOMPAT=R.compat;
 R.save=()=>{try{localStorage.setItem("goby.expres",JSON.stringify({mode:R.mode,cw:R.cw,ch:R.ch}))}catch(e){}};
 R.saveCompat=()=>{try{localStorage.setItem("goby.expcompat",R.compat?"1":"0")}catch(e){}};
 /* المقاس الحقيقي للتصدير: الضلع الأصغر = الهدف، والنسبة تفضل زي المشروع */
 R.target=function(){
  const w=Math.max(2,S.w|0),h=Math.max(2,S.h|0);
  if(R.mode==="custom"){const t={w:ev(R.cw),h:ev(R.ch)};return (t.w===w&&t.h===h)?null:t}
  if(R.mode==="proj")return null;
  const short=+R.mode||0;if(!short)return null;
  const s=short/Math.min(w,h),t={w:ev(w*s),h:ev(h*s)};
  if(t.w===w&&t.h===h)return null;
  return t;
 };
 R.label=function(t){if(!t)return S.w+"×"+S.h+" (مقاس المشروع)";
  const name=R.mode==="2160"?"4K":(R.mode==="1440"?"1440p":(R.mode==="1080"?"1080p":"مخصص"));
  return t.w+"×"+t.h+" ("+name+")"};
 R.px=t=>(t?t.w*t.h:(S.w*S.h));
 /* التصدير نفسه: بنبدّل مقاس المشروع لحظة بدء التصدير بس (كل الرسم والترميز بيقرأ منه) */
 const rawStart=window.expStart;
 window.expStart=async function(norm){
  const t=R.target();if(!t)return rawStart.apply(this,arguments);
  const ow=S.w,oh=S.h,oq=window.QBR;
  S.w=t.w;S.h=t.h;
  try{window.QBR=Math.max(oq||1,Math.min(3,(t.w*t.h)/3.5e6))}catch(e){}
  try{return await rawStart.apply(this,arguments)}
  finally{
   S.w=ow;S.h=oh;try{window.QBR=oq}catch(e){}
   /* تحقق: حالة المشروع لازم ترجع زي ما كانت بالحرف — لو اختلفت بنقولها في سجل التصدير */
   try{ if((S.w!==ow||S.h!==oh)&&window.EXPLOGPUSH) EXPLOGPUSH("تحذير: مقاس المشروع ما رجعش لحاله ("+S.w+"×"+S.h+" بدل "+ow+"×"+oh+")",'err') }catch(e){}
  }
 };
 /* صف الدقة جوه نافذة التصدير */
 const PRES=[["proj","المشروع"],["1080","1080p"],["1440","1440p"],["2160","4K"],["custom","مخصص"]];
 function build(el){
  if(el.querySelector("#exResSeg"))return;
  const box=document.createElement("div");box.id="exResBox";
  box.innerHTML=`<label class="ds-lab">دقة التصدير</label>
   <div class="ds-seg" id="exResSeg">${PRES.map(([v,l])=>`<button type="button" data-v="${v}" class="${v===R.mode?"on":""}">${l}</button>`).join("")}</div>
   <div class="ds-row" id="exResCustom" style="display:${R.mode==="custom"?"flex":"none"};gap:6px;align-items:center">
    <input id="exResW" class="ds-in" type="number" min="16" max="7680" step="2" value="${R.cw}" style="flex:1;min-width:0">
    <span style="opacity:.7">×</span>
    <input id="exResH" class="ds-in" type="number" min="16" max="7680" step="2" value="${R.ch}" style="flex:1;min-width:0">
    <label class="ds-chk" style="margin:0;flex:0 0 auto"><input type="checkbox" id="exResLock" checked><span>قفل النسبة</span></label>
   </div>
   <label class="ds-lab" style="margin-top:8px">توافق الملف</label>
   <label class="ds-chk" style="margin:0"><input type="checkbox" id="exCompat" ${R.compat?"checked":""}><span>يفتح ويتبعت في أي مكان (H.264 + AAC)</span></label>
   <p class="ds-note" id="exCompatNote" style="margin:2px 0 0"></p>
   <p class="ds-note" id="exResNote" style="margin:4px 0 0"></p>`;
  const anchor=el.querySelector("#exInfo");
  if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(box,anchor);else el.appendChild(box);
  const seg=box.querySelector("#exResSeg"),cus=box.querySelector("#exResCustom");
  const note=box.querySelector("#exResNote");
  const cbox=box.querySelector("#exCompat"),cnote=box.querySelector("#exCompatNote");
  let aacOk=null;
  const compatNote=()=>{
   if(!cnote)return;
   if(!R.compat){cnote.textContent="من غير التحويل: الصوت بيتكتب Opus جوه MP4 — أسرع شوية، بس واتساب وبعض برامج المونتاج بترفضه.";return}
   if(aacOk===null){cnote.textContent="بنتأكد من ترميز الصوت…";return}
   cnote.textContent=aacOk
    ? "المتصفح بيدعم AAC: الفيديو H.264 والصوت AAC، والملف بيبدأ يشتغل من أول ثانية (faststart)."
    : "المتصفح مش بيدعم ترميز AAC، فهنحوّل الصوت بعد التصدير بمحرك ffmpeg المدمج (ثواني، وأول مرة بس بيحمّل المحرك). الملف النهائي H.264 + AAC زي أي فيديو عادي.";
  };
  if(cbox)cbox.onchange=()=>{R.compat=!!cbox.checked;window.EXPCOMPAT=R.compat;R.saveCompat();compatNote()};
  compatNote();
  (async()=>{try{aacOk=(await AudioEncoder.isConfigSupported({codec:"mp4a.40.2",sampleRate:48000,numberOfChannels:2,bitrate:128000})).supported}catch(e){aacOk=false}compatNote()})();
  const refresh=()=>{
   const t=R.target(),px=R.px(t),base=S.w*S.h,ratio=px/Math.max(1,base);
   let s=R.label(t);
   if(t)s+=" • "+((px/1e6).toFixed(1))+" ميجا بكسل للفريم"+(ratio>1.05?(" • وقت أطول ~"+(ratio>4?(Math.round(ratio)):(Math.round(ratio*10)/10))+"× من مقاس المشروع"):"");
   if(!FASTOK)s+=" — التصدير السريع (WebCodecs) مش متاح على الجهاز ده، فالدقة دي هتترجع لمقاس المشروع";
   else if(t&&t.w*t.h>4.2e6&&(S.dur||0)>90)s+=" — 4K على مشروع طويل: الأفضل تصدّر جزء الأول وتتأكد";
   note.textContent=s;
   seg.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===R.mode));
   cus.style.display=R.mode==="custom"?"flex":"none";
   try{const k=el.querySelector("#exKind");if(k)k.dispatchEvent(new Event("change"))}catch(e){}
  };
  seg.querySelectorAll("button").forEach(b=>b.onclick=()=>{
   R.mode=b.dataset.v;R.save();
   if(R.mode==="custom"&&R.cw===1920&&R.ch===1080){const t=R.target();R.cw=ev(S.w);R.ch=ev(S.h);box.querySelector("#exResW").value=R.cw;box.querySelector("#exResH").value=R.ch}
   dropPaused();refresh()});
  const wIn=box.querySelector("#exResW"),hIn=box.querySelector("#exResH"),lk=box.querySelector("#exResLock");
  const ar=()=>S.w/S.h;
  wIn.oninput=()=>{R.cw=ev(wIn.value);if(lk.checked)R.ch=ev(R.cw/ar()),hIn.value=R.ch;R.save();dropPaused();refresh()};
  hIn.oninput=()=>{R.ch=ev(hIn.value);if(lk.checked)R.cw=ev(R.ch*ar()),wIn.value=R.cw;R.save();dropPaused();refresh()};
  lk.onchange=()=>{if(lk.checked){R.ch=ev(R.cw/ar()),hIn.value=R.ch;R.save();dropPaused();refresh()}};
  el.__exResRefresh=refresh;

  /* خلي سطر المعلومات فوق يقول الدقة الحقيقية للتصدير مش دقة المشروع */
  try{
   const inf=el.querySelector("#exInfo");
   if(inf&&!inf.__exResObs){
    inf.__exResObs=1;
    const fix=()=>{
     const t=R.target();if(!t)return;
     const cur=inf.textContent||"";
     const want="الدقة "+t.w+"×"+t.h;
     const bad=new RegExp("الدقة "+S.w+"×"+S.h);
     if(bad.test(cur)&&cur.indexOf(want)<0){
      const qbr=Math.max(1,Math.min(3,(t.w*t.h)/3.5e6));
      let out=cur.replace(bad,want);
      out=out.replace(/(الحجم المتوقع ~ )([0-9.]+)/,(m,a,n)=>a+(Math.round(parseFloat(n)*qbr*10)/10));
      inf.textContent=out;
     }
    };
    new MutationObserver(()=>{try{fix()}catch(e){}}).observe(inf,{childList:true,characterData:true,subtree:true});
   }
  }catch(e){}
  refresh();
 }
 function dropPaused(){ /* تصدير متوقف بدقة تانية مايكملش بالدقة الجديدة */
  if(window.__EXPORTING)return;
  try{EXPPAUSED=null}catch(e){}
  try{if(window.EXPS)EXPS.clear()}catch(e){}
 }
 const rawDlg=window.expDialog;
 window.expDialog=function(){
  const r=rawDlg.apply(this,arguments);
  try{if(typeof EXPUI!=="undefined"&&EXPUI&&EXPUI.el)build(EXPUI.el)}catch(e){console.warn("expres",e)}
  return r;
 };
 window.EXPRES_INFO=()=>({mode:R.mode,target:R.target(),label:R.label(R.target())});
})();
