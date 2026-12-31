/* ==== expv3.js ==== */
/* ==========================================================
   expv3.js — محور التصدير (v3)
   1) بريستات تصدير جاهزة (يوتيوب / ريلز-تيك توك / مربع / واتساب) بمقاس ومعدل بت محددين
   2) تطبيع جهارة الصوت على −16 LUFS (BS.1770) مع سقف قمم −1 dBTP، من غير clipping
   3) شريط تقدم بالنسبة المئوية والوقت المتبقي في كل المراحل (فيديو + صوت + إنهاء)
   4) إلغاء حقيقي: بيوقف حتى في مرحلة الصوت (اللي كانت بتكمّل للآخر قبل كده)
   5) تصدير مقطع من التايم لاين: من/إلى المؤشر أو المقطع المحدد
   كل ده بيتوصّل بالكود الموجود (expStart / expRun / expProg / renderAudioOffline)
   من غير ما نلمس app.js — نفس أسلوب expres.js و expguard.js.
   ========================================================== */
(function(){
 if(window.__EXPV3)return; window.__EXPV3=1;
 const LRI="\u2066",PDI="\u2069",sz=(w,h)=>LRI+w+"×"+h+PDI;
 /* التطبيع على −16 LUFS مفتوح افتراضيًا: تصدير عادي كان بيطلع على مستوى المشروع الخام
    (اتقاس عند المستخدم ≈ −31 LUFS، أهدى من مستوى يوتيوب/تيك توك بـ15 dB). اللي عايز
    يتحكم في المستوى بنفسه يقفل الخانة من نافذة التصدير، والاختيار بيتحفظ. */
 /* سقف القمة −2 dBTP مش −1: الليميتر بيضمن −1 على عيّنات الـPCM، وبعد ترميز AAC القمة
    الحقيقية بتطلع أعلى (اتقاس: −1 على العيّنات ← +0.7 dBTP في الملف). −2 بتسيب هامش
    فالمخرج النهائي يفضل تحت −1 dBTP من غير قص. */
 const ST={preset:"proj",loud:true,target:-16,tp:-2.0};
 try{const j=JSON.parse(localStorage.getItem("goby.expv3")||"null");if(j&&typeof j==="object")Object.assign(ST,j)}catch(e){}
 const saveST=()=>{try{localStorage.setItem("goby.expv3",JSON.stringify(ST))}catch(e){}};
 window.EXPV3=ST;

 /* ---------- البريستات: مقاس + fps + بت ريت ---------- */
 const PRESETS=[
  {id:"proj",label:"مقاس المشروع",w:0,h:0,fps:0,mbps:0,
   note:"زي المشروع بالحرف — من غير أي تغيير في المقاس أو معدل البت"},
  {id:"youtube",label:"يوتيوب 1080p",w:1920,h:1080,fps:30,mbps:12,
   note:"16:9 — H.264 + AAC، 30fps، 12 ميجابت/ث (المستوى الموصى به ليوتيوب)"},
  {id:"reels",label:"ريلز / تيك توك",w:1080,h:1920,fps:30,mbps:10,
   note:"9:16 عمودي — 30fps، 10 ميجابت/ث (ريلز/تيك توك/شورتس)"},
  {id:"square",label:"مربع 1080",w:1080,h:1080,fps:30,mbps:8,
   note:"1:1 — 30fps، 8 ميجابت/ث (فيسبوك وإنستجرام مربع)"},
  {id:"whatsapp",label:"واتساب",w:1080,h:1920,fps:30,mbps:3.5,
   note:"9:16 مضغوط للإرسال — 30fps، 3.5 ميجابت/ث (تحت 16 ميجا للمحادثة)"}
];
const P=id=>PRESETS.find(x=>x.id===id)||PRESETS[0];
let PHASE="",SESS=null,A0=0;

/* ---------- 1) المقاس + معدل البت + الـfps وقت بدء التصدير ---------- */
const rawFPS=window.FPS;
window.FPS=function(){return (window.__EXPFPS||rawFPS.apply(this,arguments))};
const rawStart=window.expStart;
window.expStart=async function(norm){
 const p=P(ST.preset);
 if(!p||p.id==="proj"||!p.w||!p.h)return rawStart.apply(this,arguments);
 const ow=S.w,oh=S.h,oq=window.QBR,orm=window.EXPRES&&EXPRES.mode;
 S.w=p.w;S.h=p.h;
 /* بنقفل مسار expres مؤقتًا: إحنا اللي بنحط المقاس والبت ريت، وبعدين بنرجّع كل حاجة */
 try{if(window.EXPRES)EXPRES.mode="proj"}catch(e){}
 const base=(S.w*S.h>1.5e6?10e6:6e6);
 window.QBR=p.mbps*1e6/base;
 window.__EXPFPS=p.fps||null;
 try{
  const n=Object.assign({},norm||{});
  const t0=Math.max(0,Math.min(n.t0||0,S.dur)),t1=Math.min(S.dur,Math.max(t0+0.05,(n.t1==null?S.dur:n.t1)));
  SESS={t0,t1,ed:t1-t0,gain:null,lufs:null};
  return await rawStart.apply(this,[n]);
 }finally{
  S.w=ow;S.h=oh;window.QBR=oq;window.__EXPFPS=null;
  try{if(window.EXPRES&&orm)EXPRES.mode=orm}catch(e){}
 }
};

/* ---------- 2) تطبيع الجهارة −16 LUFS ---------- */
const rawRAO=window.renderAudioOffline;
/* K-weighting (BS.1770) بمقاسات 48kHz — نفس اللي في st-export */
function kWeight(d,sr){
 const B1=[1.53512485958697,-2.69169618940638,1.19839281085285],A1=[-1.69065929318241,.73248077421585];
 const B2=[1,-2,1],A2=[-1.99004745483398,.99007225036621];
 const pass=(x,b,a)=>{const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<x.length;i++){const v=b[0]*x[i]+b[1]*x1+b[2]*x2-a[0]*y1-a[1]*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}
  return y};
 return pass(pass(d,B1,A1),B2,A2);
}
/* بلوكات 400 مللي بخطوة 100 مللي (تراكب 75%) زي BS.1770 — من غير التراكب القياس
   بيتلخبط على مادة متقطعة (ضربة صوت واحدة بين سكوت) ويطلع فرق 4-5 dB. */
function blocksOf(buf,acc,sr){
 const srr=sr||buf.sampleRate,ch=Math.min(2,buf.numberOfChannels),n=buf.length;
 const BL=Math.max(1,Math.round(.4*srr)),HOP=Math.max(1,Math.round(.1*srr));
 const flt=[];for(let c=0;c<ch;c++)flt.push(kWeight(buf.getChannelData(c),srr));
 for(let o=0;o+BL<=n;o+=HOP){
  let sum=0;
  for(let c=0;c<ch;c++){const d=flt[c];let ms=0;for(let i=o;i<o+BL;i++)ms+=d[i]*d[i];sum+=ms/BL}
  acc.push({ms:sum});
 }
}
function integrated(blocks){
 const L=blocks.map(b=>-0.691+10*Math.log10((b.ms||1e-12)));
 const abs=L.filter(x=>x>-70);
 if(!abs.length)return null;
 const m1=abs.reduce((a,b)=>a+Math.pow(10,b/10),0)/abs.length;
 const rel=-0.691+10*Math.log10(m1)-10;
 const g=abs.filter(x=>x>rel);
 if(!g.length)return null;
 const m2=g.reduce((a,b)=>a+Math.pow(10,b/10),0)/g.length;
 return -0.691+10*Math.log10(m2);
}
function peakOf(buf){
 let p=0;for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);
  for(let i=0;i<d.length;i++){const a=d[i]<0?-d[i]:d[i];if(a>p)p=a}}
 return p;
}
/* قياس الجهارة على المدى كله، على نوافذ 20 ثانية زي ما المصدّر بيرسم */
async function measureRange(ed,t0,sr,onp){
 const WIN=20,acc=[];
 for(let w=0;w<ed-0.001;w+=WIN){
  const len=Math.min(WIN,ed-w);
  let b=null;try{b=await rawRAO(len,sr,t0+w)}catch(e){b=null}
  if(b&&b.length)blocksOf(b,acc,sr);
  if(onp)onp((w+len)/Math.max(.001,ed));
 }
 return {lufs:integrated(acc),blocks:acc.length};
}
/* التطبيق: كسب ثابت + ليميتر ناعم عند −1 dBTP */
function applyGain(buf,gainDb,tpDb){
 const g=Math.pow(10,gainDb/20),ceil=Math.pow(10,(tpDb==null?-1:tpDb)/20);
 const knee=ceil*0.72;
 let peak=0;
 for(let c=0;c<buf.numberOfChannels;c++){
  const d=buf.getChannelData(c);
  for(let i=0;i<d.length;i++){
   let v=d[i]*g,av=v<0?-v:v;
   if(av>knee){const over=(av-knee)/Math.max(1e-9,(ceil-knee));v=(v<0?-1:1)*(knee+(ceil-knee)*Math.tanh(over));av=v<0?-v:v}
   d[i]=v;if(av>peak)peak=av;
  }
 }
 /* سقف نهائي صارم: الليميتر الناعم بيقرب من السقف مش بيضمنه، وترميز AAC بيزوّد القمة
    الحقيقية في الملف ~1 dB فوق قمة العيّنات (اتقاس: −1 على العيّنات ← +0.7 dBTP).
    فبنحجز 1 dB هامش ونضرب الكل في معامل واحد لو القمة عدّت السقف الآمن. */
 const safe=Math.pow(10,((tpDb==null?-1:tpDb)-1.0)/20);
 if(peak>safe&&peak>0){
  const k=safe/peak;
  for(let c=0;c<buf.numberOfChannels;c++){const d=buf.getChannelData(c);for(let i=0;i<d.length;i++)d[i]*=k}
  peak=safe;
 }
 return peak;
}
window.renderAudioOffline=async function(dur,sr,off){
 const buf=await rawRAO.apply(this,arguments);
 if(!ST.loud||!buf||!buf.length)return buf;
 try{
  if(!SESS){SESS={t0:Math.max(0,off||0),t1:Math.max(.05,(off||0)+(dur||0)),ed:Math.max(.05,dur||0),gain:null,lufs:null}}
  if(SESS.gain==null){
   const m=await measureRange(SESS.ed,SESS.t0,sr,u=>{try{setPct(Math.round(u*8),null,"قياس الجهارة…")}catch(e){}});
   if(m.lufs==null||!isFinite(m.lufs)||m.lufs<-60){SESS.gain=0;SESS.lufs=m.lufs;SESS.skip=true}
   else{
    let g=ST.target-m.lufs;
    if(g>24)g=24;if(g<-24)g=-24;
    SESS.gain=+g.toFixed(2);SESS.lufs=+m.lufs.toFixed(2);
   }
   try{console.log("[LOUD]",JSON.stringify({lufs:SESS.lufs,gain:SESS.gain,ed:SESS.ed}))}catch(e){}
  }
  if(!SESS.gain)return buf;
  const pk=applyGain(buf,SESS.gain,ST.tp);
  SESS.peakDb=+(20*Math.log10(pk||1e-9)).toFixed(2);
  return buf;
 }catch(e){try{console.warn("loudnorm",e)}catch(_){};return buf}
};

/* أدوات القياس مكشوفة للتست الآلي (tools/export-e2e.mjs) — مش جزء من الواجهة */
window.__EXPV3DBG={rawRAO,measureRange,blocksOf:function(b){const acc=[];blocksOf(b,acc,b.sampleRate);return acc},
 integrated,applyGain,peakOf};

/* ---------- 3) التقدم + 4) الإلغاء ---------- */
function pctEl(){
 let el=document.getElementById("exPct");
 if(!el){const pw=document.getElementById("exPW");if(!pw||!pw.parentElement)return null;
  el=document.createElement("div");el.id="exPct";
  el.style.cssText="margin-top:4px;font:700 11.5px Cairo,Tajawal,sans-serif;color:#9fd8ff;min-height:15px;display:flex;gap:10px;justify-content:space-between;direction:rtl";
  pw.parentElement.insertBefore(el,pw.nextSibling)}
 return el;
}
function setPct(pct,left,label){
 const el=pctEl();if(!el)return;
 const p=pct==null?null:Math.max(0,Math.min(100,pct));
 el.innerHTML='<span>'+String(label||(p==null?"":p+"%"))+'</span><span>'+(left==null?"":"فاضل ≈ "+left)+'</span>';
}
window.__EXPV3SETPCT=setPct;
function fmtT(s){s=Math.max(0,Math.round(s));if(s<60)return s+" ث";const m=Math.floor(s/60),r=s%60;return m+" د"+(r?" "+r+" ث":"")}
const rawProg=window.expProg;
window.expProg=function(t){
 const s=String(t==null?"":t);
 try{
  if(/^صوت\s/.test(s)){
   if(PHASE!=="audio"){PHASE="audio";A0=performance.now()}
   if(window.__EXPCANCEL)throw {__expCancel:true};
   const m=s.match(/صوت\s+(\d+)\s*\/\s*(\d+)/);
   if(m){const a=+m[1],b=Math.max(1,+m[2]);
    const rate=a/Math.max(.05,(performance.now()-A0)/1000);
    const left=a<b?((b-a)/Math.max(.05,rate)):null;
    setPct(Math.round(92+Math.min(7,(a/b)*7)),left==null?null:fmtT(left),"صوت "+a+" / "+b+" ث")}
  }else if(/^فريم\s/.test(s)){
   PHASE="video";
   const m=s.match(/(\d+)%/),f=s.match(/فاضل\s*≈\s*([^•]+)/);
   if(m)setPct(+m[1],f?f[1].trim():null);
  }else if(/اتلغى/.test(s)){window.__EXPCANCELLED=true;setPct(0,null,"");}
  else if(/تجهيز|تحويل|الترميز|اتكتب/.test(s)){PHASE=PHASE||"prep";setPct(null,null,s.length>70?s.slice(0,70)+"…":s)}
 }catch(e){if(e&&e.__expCancel)throw e}
 return rawProg.apply(this,arguments);
};
const rawStage=window.expStage;
window.expStage=function(n){
 const s=String(n||"");
 if(/^audio\s/.test(s))PHASE="audio";
 else if(/^video-flush/.test(s)||/^finalize/.test(s)||/^disk:/.test(s))PHASE="finalize";
 const r=rawStage.apply(this,arguments);
 /* الإلغاء في مرحلة الصوت/الإنهاء: حلقة الفيديو بس هي اللي كانت بتقرا علم الإلغاء،
    فكان الزرار بيقول «بيلغي» والتصدير بيكمّل ويحفظ الملف. */
 if(window.__EXPCANCEL&&(PHASE==="audio"||PHASE==="finalize"))throw {__expCancel:true};
 return r;
};
const rawRun=window.expRun;
window.expRun=async function(X){
 PHASE="start";A0=0;window.__EXPCANCELLED=false;
 try{return await rawRun.apply(this,arguments)}
 catch(e){
  if(e&&e.__expCancel)return await cancelNow(X);
  throw e;
 }
};
async function cancelNow(X){
 window.__EXPCANCEL=false;window.__EXPCANCELLED=true;window.__EXPPAUSE=false;
 try{await X.ve.flush()}catch(e){}
 try{X.ve.close()}catch(e){}
 try{if(X.dsk&&X.dsk.target&&X.dsk.target.abort)await X.dsk.target.abort()}catch(e){}
 try{if(X.dsk&&X.dsk.abort)await X.dsk.abort()}catch(e){}
 /* الملف المؤقت في تخزين المتصفح كان بيفضل بعد الإلغاء (16 ميجا مقاسة) */
 try{if(window.__EXDISKCLEAN)await window.__EXDISKCLEAN(X)}catch(e){}
 try{await EXPS.clear()}catch(e){}
 try{if(X.muxer&&X.muxer.finalize){} }catch(e){}
 try{expBarSet(null)}catch(e){}
 try{setPct(0,null,"")}catch(e){}
 try{expProg("اتلغى التصدير — مفيش ملف اتحفظ")}catch(e){}
 window.__EXPCANCELLED=true;
 try{if(typeof EXPUI!=="undefined"&&EXPUI&&EXPUI.st)EXPUI.st.textContent="اتلغى التصدير — مفيش ملف اتحفظ";}catch(e){}
 try{toast("اتلغى التصدير — مفيش ملف اتحفظ")}catch(e){}
 return "cancelled";
}
/* إلغاء في مرحلة الصوت: التصدير كان بيرجع false فيطلع «مش مدعوم» — بنصلح الرسالة */
const rawFast=window.fastExport;
window.fastExport=async function(o){
 window.__EXPCANCELLED=false;
 const r=await rawFast.apply(this,arguments);
 if(window.__EXPCANCELLED){
  const c=window.__EXPCANCELLED;window.__EXPCANCELLED=false;
  try{if(window.__captureExport){const f=window.__captureExport;window.__captureExport=null;f(null)}}catch(e){}
  if(c)return "cancelled";
 }
 return r;
};

/* ---------- 5) واجهة: بريستات + مدة المقطع + الجهارة ---------- */
function inject(el){
 if(!el||el.querySelector("#exPre"))return;
 const card=el.querySelector(".ds-card")||el;
 const box=document.createElement("div");box.id="exPre";
 box.innerHTML=
  '<label class="ds-lab" style="margin-top:2px">بريست التصدير</label>'+
  '<div class="ds-seg" id="exPreSeg">'+PRESETS.map(p=>'<button type="button" data-v="'+p.id+'" class="'+(p.id===ST.preset?"on":"")+'">'+p.label+'</button>').join("")+'</div>'+
  '<p class="ds-note" id="exPreNote" style="margin:4px 0 0"></p>';
 const hd=card.querySelector(".ds-hd");
 if(hd&&hd.nextSibling)card.insertBefore(box,hd.nextSibling);else card.insertBefore(box,card.firstChild);
 /* صف المدة: من/إلى المؤشر أو المقطع المحدد */
 const rngRow=el.querySelector("#exT1")&&el.querySelector("#exT1").parentElement;
 if(rngRow){
  const rr=document.createElement("div");rr.className="ds-row";rr.id="exRangeBtns";
  rr.style.cssText="gap:6px;margin-top:6px;flex-wrap:wrap";
  rr.innerHTML='<button type="button" class="ds-btn gh" id="exRIn" style="flex:1;padding:5px 6px;font-size:11px">البداية من المؤشر</button>'+
   '<button type="button" class="ds-btn gh" id="exROut" style="flex:1;padding:5px 6px;font-size:11px">النهاية عند المؤشر</button>'+
   '<button type="button" class="ds-btn gh" id="exRSel" style="flex:1;padding:5px 6px;font-size:11px">المقطع المحدد</button>';
  rngRow.parentElement.insertBefore(rr,rngRow.nextSibling);
 }
 /* خانة تطبيع الجهارة */
 const anchor=el.querySelector("#exResBox")||el.querySelector("#exRange")||el.querySelector("#exInfo");
 if(anchor){
  const lb=document.createElement("label");lb.className="ds-chk";lb.id="exLoudRow";
  lb.innerHTML='<input type="checkbox" id="exLoud"'+(ST.loud?" checked":"")+'><span>تطبيع الصوت على −16 LUFS بدون clipping (مستوى يوتيوب/تيك توك)</span>'+
   '<i id="exLoudNote" style="display:'+(ST.loud?'block':'none')+';width:100%;margin-top:4px;font-style:normal;font-size:10.5px;line-height:1.6;color:#ffd166">'+
   'لما تكون مفعّلة: البرنامج بيظبط الصوت كله على −16 LUFS لوحده، يعني الماستر ومستوى الكليب مش هيبانوا في الملف. سيبها مقفولة عشان تتحكم في المستوى بنفسك.</i>';
  const host=el.querySelector("#exResBox");
  if(host&&host.parentElement)host.parentElement.insertBefore(lb,host.nextSibling);
  else anchor.parentElement.insertBefore(lb,anchor);
 }
 /* شريط النسبة */
 const pw=el.querySelector("#exPW");
 if(pw&&!document.getElementById("exPct")){
  const d=document.createElement("div");d.id="exPct";
  d.style.cssText="margin-top:4px;font:700 11.5px Cairo,Tajawal,sans-serif;color:#9fd8ff;min-height:15px;display:flex;gap:10px;justify-content:space-between;direction:rtl";
  pw.parentElement.insertBefore(d,pw.nextSibling);
 }
 /* سلوك البريستات */
 el.querySelectorAll("#exPreSeg button").forEach(b=>{
  b.onclick=()=>{
   el.querySelectorAll("#exPreSeg button").forEach(x=>x.classList.toggle("on",x===b));
   ST.preset=b.dataset.v;saveST();
   const p=P(ST.preset);
   if(p.id!=="proj"){
    try{EXPRES.mode="custom";EXPRES.cw=p.w;EXPRES.ch=p.h;EXPRES.save()}catch(e){}
    const rw=el.querySelector("#exResW"),rh=el.querySelector("#exResH");
    if(rw)rw.value=String(p.w);if(rh)rh.value=String(p.h);
    el.querySelectorAll("#exResSeg button").forEach(x=>x.classList.toggle("on",x.dataset.v==="custom"));
    const kd=el.querySelector("#exKind");if(kd&&kd.value!=="mp4"){kd.value="mp4";kd.dispatchEvent(new Event("change"))}
    const vd=el.querySelector("#exVC");if(vd&&vd.value!=="avc"){vd.value="avc";vd.dispatchEvent(new Event("change"))}
    const md=el.querySelector("#exMul");if(md&&md.value!=="100"){md.value="100";md.dispatchEvent(new Event("change"))}
   }
   paintNote(el);
   try{const kd=el.querySelector("#exKind");kd.dispatchEvent(new Event("change"))}catch(e){}
  };
 });
 /* أزرار المدة */
 const setRange=(a,b)=>{
  const cb=el.querySelector("#exRange");if(!cb)return;
  cb.checked=true;cb.dispatchEvent(new Event("change"));
  const t0=el.querySelector("#exT0"),t1=el.querySelector("#exT1");
  if(a!=null)t0.value=Math.max(0,Math.min(+a||0,S.dur)).toFixed(2);
  if(b!=null)t1.value=Math.max(0.05,Math.min(+b||0,S.dur)).toFixed(2);
  t0.dispatchEvent(new Event("input"));t1.dispatchEvent(new Event("input"));
 };
 const rb=id=>el.querySelector(id);
 if(rb("#exRIn"))rb("#exRIn").onclick=()=>setRange(S.t,null);
 if(rb("#exROut"))rb("#exROut").onclick=()=>setRange(null,S.t);
 if(rb("#exRSel"))rb("#exRSel").onclick=()=>{
  const c=(S.clips||[]).find(x=>x.id===S.sel);
  if(!c)return toast("مفيش مقطع محدد على التايم لاين");
  setRange(c.start,c.start+c.dur);
 };
 if(rb("#exLoud"))rb("#exLoud").onchange=e=>{ST.loud=!!e.target.checked;saveST();
  const nt=document.getElementById("exLoudNote");if(nt)nt.style.display=ST.loud?"block":"none"};
 /* لو المستخدم غيّر الدقة من واجهة expres، البريست بيرجع «مقاس المشروع» */
 el.querySelectorAll("#exResSeg button").forEach(b=>{
  b.addEventListener("click",()=>{ST.preset="proj";saveST();
   el.querySelectorAll("#exPreSeg button").forEach(x=>x.classList.toggle("on",x.dataset.v==="proj"));paintNote(el)});
 });
 paintNote(el);
}
function paintNote(el){
 const n=el&&el.querySelector("#exPreNote");if(!n)return;
 const p=P(ST.preset);
 if(p.id==="proj"){n.textContent=p.note+" ("+sz(S.w,S.h)+")";return}
 let txt=p.note+" · "+sz(p.w,p.h)+" · "+p.fps+"fps";
 try{
  const ed=(()=>{const cb=el.querySelector("#exRange");if(!cb||!cb.checked)return S.dur;
   const a=+el.querySelector("#exT0").value||0,b=+el.querySelector("#exT1").value||S.dur;return Math.max(.05,b-a)})();
  const bytes=(p.mbps*1e6+128000)/8*ed;
  txt+=" · الحجم المتوقع ≈ "+(bytes>=1048576?(bytes/1048576).toFixed(1)+" ميجا":Math.max(1,Math.round(bytes/1024))+" كيلو");
  if(p.id==="whatsapp"&&bytes>16*1048576)txt+=" ⚠️ فوق 16 ميجا — قصّر المدة أو اختار جزء";
 }catch(e){}
 if(p.w!==S.w||p.h!==S.h)txt+="\nالمشروع "+sz(S.w,S.h)+" — التصدير "+sz(p.w,p.h)+": العناصر بتعيد ترتيبها على الكادر الجديد (زي أي تصدير بمقاس مختلف).";
 n.textContent=txt;
 n.style.whiteSpace="pre-wrap";
}
const rawDlg=window.expDialog;
window.expDialog=function(){
 const r=rawDlg.apply(this,arguments);
 try{
  const el=document.getElementById("expDlg");
  if(el&&!el.classList.contains("hide"))inject(el);
 }catch(e){try{console.warn("expv3 inject",e)}catch(_){}}
 return r;
};
/* بعد أي تصدير: بنكتب نتيجة الجهارة في ملخص التصدير */
const rawSummary=window.expSummary;
window.expSummary=function(kind,d){
 try{
  if(SESS&&SESS.lufs!=null){
   const extra="\nالصوت: "+SESS.lufs+" LUFS قبل التطبيع ← "+(SESS.gain?("اتطبّق "+SESS.gain+" dB ← "+ST.target+" LUFS"):"مفيش تغيير (المدى فاضي أو قريب من الهدف)")+(SESS.peakDb!=null?(" • أعلى قمة "+SESS.peakDb+" dBFS"):"");
   if(d&&typeof d==="object")d.sc=(d.sc||"")+extra;
  }
 }catch(e){}
 SESS=null;
 return rawSummary.apply(this,arguments);
};
})();
;
/* ==== efx-ae.js ==== */
/* ==========================================================
   efx-ae.js — تأثيرات على أي عنصر (صورة/فيديو/نص/شكل/كليب كامل)
   ----------------------------------------------------------
   التأثيرات دي بتشتغل على بكسل العنصر نفسه بعد ما يترسم، فمهما كان
   نوعه (صورة، كليب فيديو، نص، شكل، كليب استوديو) النتيجة واحدة —
   مش محتاجة نوع معين ولا إعداد مسبق.

   • نفس الدالة في المعاينة والتصدير (بتلف drawClip نفسها).
   • عشوائية بذرة ثابتة: نفس الفريم = نفس الشكل بالظبط كل مرة.
   • كل تأثير له مظروف دخول/خروج مع اختيار الإيز، ومقدار عام 0..1.
   • مفيش أي ملف تاني بيتعدل، ومفيش أصول خارجية: كله كود.

   البيانات بتتحفظ مع المشروع جوه العنصر:
     c.p.aefx = { turb:{on:true,amp:120,size:70,in:.6,out:.4,ease:"out"}, ... }

   الترتيب الثابت للسلسلة (زي AE: هندسة الأول، وبعدين أثر زمني، وبعدين ضوء):
     warp → turb → radio → cyl → cards → balls → echo → rblur → sweep
   ========================================================== */
(function () {
  'use strict';
  if (window.AEFX) return;
  if (typeof window.drawClip !== 'function') return;

  var clamp = function (x, a, b) { a = a == null ? 0 : a; b = b == null ? 1 : b; return x < a ? a : x > b ? b : x; };
  var lerp = function (a, b, p) { return a + (b - a) * p; };
  var TAU = Math.PI * 2;

  /* ---------------- منحنيات الحركة ---------------- */
  var EASE = {
    lin: function (p) { return p; },
    out: function (p) { return 1 - Math.pow(1 - p, 2.4); },
    inout: function (p) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; },
    spring: function (p) { var k = 1 - Math.pow(1 - p, 3), s = Math.sin(p * Math.PI * 2.2) * Math.pow(1 - p, 2.2) * .45; return clamp(k + s, 0, 1.25); },
    step: function (p) { return p < 1 ? 0 : 1; }
  };
  var EASEN = { lin: "خطي", out: "إيز-أوت", inout: "إيز-إن-أوت", spring: "سبرينج", step: "ستيب" };

  /* مظروف التأثير: بيطلع من 0 لـ 1 في أول «in» ثانية، ويرجع لـ 0 في آخر «out» ثانية */
  function env(localT, dur, P) {
    var e = EASE[P.ease] || EASE.out, g = 1, i = +P.in || 0, o = +P.out || 0;
    if (i > .001 && localT < i) g = Math.min(g, e(clamp(localT / i)));
    if (o > .001) { var rem = dur - localT; if (rem < o) g = Math.min(g, e(clamp(rem / o))); }
    return clamp(g, 0, 1.25);
  }

  /* ---------------- ضوضاء (بذرة ثابتة) ---------------- */
  function hash2(x, y) { var s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fbm(x, y, t, oct) {
    var v = 0, a = .5, f = 1;
    for (var i = 0; i < oct; i++) { v += a * vnoise(x * f + i * 17.3 + t * f, y * f + i * 29.1 - t * f * .7); a *= .5; f *= 2; }
    return clamp(v);
  }
  function rnd1(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* ---------------- أدوات رسم ---------------- */
  var POOL = [];
  /* قياس حقيقي للأداء: آخر 30 نداء رسم للعنصر (ملي ثانية) */
  var PERF = { ms: [], calls: 0 };
  function take(w, h) {
    var c = POOL.pop();
    if (!c) c = document.createElement("canvas");
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    var g = c.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.filter = "none";
    g.clearRect(0, 0, w, h);
    return c;
  }
  function give(c) { if (c && POOL.length < 10) POOL.push(c); }
  /* حدود المحتوى الفعلي داخل البفر (العنصر مش دايمًا مالي الكادر) */
  function bboxOf(src, w, h) {
    var sw = 64, sh = Math.max(8, Math.round(64 * h / w));
    var c = take(sw, sh), g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(src, 0, 0, sw, sh);
    var d = g.getImageData(0, 0, sw, sh).data, x0 = sw, x1 = -1, y0 = sh, y1 = -1;
    for (var y = 0; y < sh; y++) for (var x = 0; x < sw; x++) {
      if (d[(y * sw + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    give(c);
    if (x1 < x0) return null;
    return { x: x0 / sw * w, y: y0 / sh * h, w: (x1 - x0 + 1) / sw * w, h: (y1 - y0 + 1) / sh * h };
  }
  function hexA(hex, a) {
    var s = String(hex || "#ffffff").trim();
    if (s.charAt(0) !== "#") s = "#ffffff";
    if (s.length === 4) s = "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    var r = parseInt(s.substr(1, 2), 16) || 0, g = parseInt(s.substr(3, 2), 16) || 0, b = parseInt(s.substr(5, 2), 16) || 0;
    return "rgba(" + r + "," + g + "," + b + "," + clamp(a).toFixed(3) + ")";
  }
  function rgbLighten(r, g, b, k) { return "rgb(" + Math.min(255, r + 255 * k | 0) + "," + Math.min(255, g + 255 * k | 0) + "," + Math.min(255, b + 255 * k | 0) + ")"; }
  function rgbDarken(r, g, b, k) { return "rgb(" + Math.max(0, r * (1 - k) | 0) + "," + Math.max(0, g * (1 - k) | 0) + "," + Math.max(0, b * (1 - k) | 0) + ")"; }

  /* ==========================================================
     ١) إزاحة مضطربة — Turbulent Displace
     شبكة خلايا كل واحدة بتتزحزح بمجال ضوضاء fBm متحرك في الزمن.
     ========================================================== */
  function fxTurb(src, w, h, t, P, g) {
    var amp = (+P.amp || 0) * g * (w / 1080);
    if (amp < .15) return src;
    var size = Math.max(8, +P.size || 80), oct = Math.max(1, Math.min(4, +P.oct || 2)), sp = +P.sp || .6;
    var pin = P.pin || "none";
    var kAt = function (u, v) {
      if (pin === "center") return clamp(1 - Math.hypot(u - .5, v - .5) / .71 * 1.25);
      if (pin === "edges") return clamp(Math.min(u, 1 - u, v, 1 - v) * 3.2);
      return 1;
    };
    /* تلات تمريرات قصّ (أعمدة رأسية، صفوف أفقية، أعمدة تانية أدق):
       كل تمرير بيزحزح شرائح رفيعة جدًا، فالنتيجة ناعمة زي التشويه المضطرب
       في AE — مش مربعات. أرخص بكتير من تحريك كل خلية على حدة. */
    /* تلات تمريرات قصّ (أعمدة رأسية، صفوف أفقية، أعمدة تانية أدق):
       كل تمرير بيزحزح شرائح رفيعة جدًا، فالنتيجة ناعمة زي التشويه المضطرب
       في AE — مش مربعات. */
    var S0 = take(w, h), s0 = S0.getContext("2d");
    s0.drawImage(src, -w * .02, -h * .02, w * 1.04, h * 1.04);
    var A = take(w, h), a = A.getContext("2d");
    for (var x = 0; x < w; x += 3) {
      var d1 = (fbm(x / size, 3.7, t * sp, oct) * 2 - 1) * amp * .3;
      a.drawImage(S0, x, 0, Math.min(3, w - x), h, x, d1 * kAt(x / w, .5), Math.min(3, w - x), h);
    }
    var B = take(w, h), b = B.getContext("2d");
    for (var y = 0; y < h; y += 3) {
      var d2 = (fbm(y / size + 31.7, 11.3, t * sp * 1.15, oct) * 2 - 1) * amp * .55;
      b.drawImage(A, 0, y, w, Math.min(3, h - y), d2 * kAt(.5, y / h), y, w, Math.min(3, h - y));
    }
    var C = take(w, h), c = C.getContext("2d");
    for (var x2 = 0; x2 < w; x2 += 4) {
      var d3 = (fbm(x2 / (size * .5) + 77.1, 23.9, t * sp * .8, oct) * 2 - 1) * amp * .22;
      c.drawImage(B, x2, 0, Math.min(4, w - x2), h, x2, d3 * kAt(x2 / w, .5), Math.min(4, w - x2), h);
    }
    give(S0); give(A); give(B); give(src);
    return C;
  }

  /* ==========================================================
     ٢) شعاع ضوء — Light Sweep
     شريط ضوء متدرّج بيمشي على العنصر، ومقصوص على شكل العنصر نفسه.
     ========================================================== */
  function fxSweep(src, w, h, t, P, g) {
    var inten = clamp(+P.int == null ? 1 : +P.int) * g;
    if (inten <= .01) return src;
    var dst = take(w, h), o = dst.getContext("2d");
    o.drawImage(src, 0, 0);
    var a = (+P.ang || 45) * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a);
    var sp = +P.sp || .45, prog = ((t * sp) % 1 + 1) % 1;
    var pos = -.35 + 1.7 * prog, bw = Math.max(.02, +P.width || .14), L = Math.hypot(w, h);
    var cx = w / 2, cy = h / 2, col = P.col || "#ffffff";
    var band = take(w, h), b = band.getContext("2d");
    var gx = cx + dx * pos * L, gy = cy + dy * pos * L;
    var grd = b.createLinearGradient(gx - dx * bw * L, gy - dy * bw * L, gx + dx * bw * L, gy + dy * bw * L);
    grd.addColorStop(0, hexA(col, 0)); grd.addColorStop(.34, hexA(col, .10 * inten));
    grd.addColorStop(.47, hexA(col, .55 * inten)); grd.addColorStop(.5, hexA(col, 1 * inten));
    grd.addColorStop(.53, hexA(col, .55 * inten)); grd.addColorStop(.66, hexA(col, .10 * inten)); grd.addColorStop(1, hexA(col, 0));
    b.fillStyle = grd; b.fillRect(0, 0, w, h);
    b.globalCompositeOperation = "destination-in";
    if (P.edge) {
      /* الحافة بس: العنصر ناقص نسخة مبلورة منه = شريط على الحدود */
      var m = take(w, h), mx = m.getContext("2d");
      mx.drawImage(src, 0, 0);
      mx.globalCompositeOperation = "destination-out";
      mx.filter = "blur(" + Math.max(1, (w / 1080) * (+P.edgeW || 10)) + "px)";
      mx.drawImage(src, 0, 0);
      mx.filter = "none";
      b.drawImage(m, 0, 0); give(m);
    } else b.drawImage(src, 0, 0);
    o.globalCompositeOperation = "lighter"; o.drawImage(band, 0, 0);
    give(band); give(src); return dst;
  }

  /* ==========================================================
     ٣) بلور شعاعي — Radial Fast Blur (زووم أو لف)
     متوسط نسخ مكبّرة/ملفوفة حوالين المركز.
     ========================================================== */
  function fxRblur(src, w, h, t, P, g) {
    var amt = clamp(+P.amt || 0) * g;
    if (amt < .004) return src;
    var n = Math.max(3, Math.min(20, +P.samples || 10));
    /* البلور الشعاعي منخفض التردد بطبيعته، فبنحسبه على نص المقاس ونكبّره —
       نفس الشكل بالعين وبأقل من ربع التكلفة. */
    var s0 = .55, sw = Math.max(8, Math.round(w * s0)), sh = Math.max(8, Math.round(h * s0));
    var small = take(sw, sh), sm = small.getContext("2d");
    sm.drawImage(src, 0, 0, sw, sh);
    var tmp = take(sw, sh), o = tmp.getContext("2d");
    var cx = (+P.cx == null ? .5 : +P.cx) * sw, cy = (+P.cy == null ? .5 : +P.cy) * sh;
    o.globalAlpha = 1 / n;
    for (var i = 0; i < n; i++) {
      var p = n > 1 ? i / (n - 1) : 0;
      o.save();
      if (P.type === "spin") { o.translate(cx, cy); o.rotate(amt * .5 * p); o.translate(-cx, -cy); }
      else { var s = 1 + amt * .9 * p; o.translate(cx, cy); o.scale(s, s); o.translate(-cx, -cy); }
      o.drawImage(small, 0, 0);
      o.restore();
    }
    o.globalAlpha = 1;
    give(small);
    var dst = take(w, h), d = dst.getContext("2d");
    d.drawImage(tmp, 0, 0, w, h);
    give(tmp); give(src); return dst;
  }

  /* ==========================================================
     ٤) صدى زمني — Echo
     نسخ من العنصر في أزمنة سابقة، بتراكم وتلاشي.
     ========================================================== */
  function fxEcho(dst, src, w, h, t, P, g, renderAt) {
    var n = Math.max(1, Math.min(8, +P.n || 3)), dt = +P.dt || .06, decay = clamp(+P.decay == null ? .6 : +P.decay, .05, 1);
    var drift = +P.drift || 0, rot = (+P.rot || 0) * Math.PI / 180, o = dst.getContext("2d");
    var add = P.blend === "add";
    for (var k = n; k >= 1; k--) {
      var a = Math.pow(decay, k) * g * .9;
      if (a < .012) continue;
      var r = renderAt(t - k * dt);
      if (!r || !r.c) continue;
      var q = r.c;
      o.save();
      o.globalAlpha = a;
      o.globalCompositeOperation = add ? "lighter" : "source-over";
      if (drift || rot) {
        var s = 1 + drift * .03 * k;
        o.translate(w / 2, h / 2); o.rotate(rot * k); o.scale(s, s); o.translate(-w / 2, -h / 2);
      }
      o.drawImage(q, 0, 0);
      o.restore();
      if (r.own) give(q);
    }
    o.globalCompositeOperation = "source-over"; o.globalAlpha = 1;
    o.drawImage(src, 0, 0);
    return dst;
  }

  /* ==========================================================
     ٥) تمويج — Wave Warp
     ========================================================== */
  function fxWarp(src, w, h, t, P, g) {
    var A = (+P.height || 0) * g * (w / 1080) * .5;
    if (A < .15) return src;
    var ang = (+P.dir || 0) * Math.PI / 180, wid = Math.max(4, +P.width || 200), sp = +P.sp || .5, typ = P.type || "sin";
    var wav = function (v) {
      var ph = v / wid + t * sp;
      if (typ === "sq") return Math.sin(ph * TAU) >= 0 ? 1 : -1;
      if (typ === "tri") return Math.asin(Math.sin(ph * TAU)) * 2 / Math.PI;
      if (typ === "noise") return fbm(v / wid * 2, t * sp * 2, 0, 2) * 2 - 1;
      return Math.sin(ph * TAU);
    };
    var st = 4, mid = take(w, h), mo = mid.getContext("2d");
    var cA = Math.cos(ang) * A, sA = Math.sin(ang) * A;
    for (var y = 0; y < h; y += st) { var d = cA * wav(y); mo.drawImage(src, 0, y, w, Math.min(st, h - y), d, y, w, Math.min(st, h - y)); }
    var dst = take(w, h), o = dst.getContext("2d");
    if (Math.abs(sA) > .05) {
      for (var x = 0; x < w; x += st) { var d2 = sA * wav(x); o.drawImage(mid, x, 0, Math.min(st, w - x), h, x, d2, Math.min(st, w - x), h); }
      give(mid);
    } else { give(dst); dst = mid; }
    give(src); return dst;
  }

  /* ==========================================================
     ٦) موجات راديو — Radio Waves
     حلقات بتطلع من المركز وبتزحزح بكسل العنصر، مع إمكانية رسم الحلقات.
     ========================================================== */
  function fxRadio(src, w, h, t, P, g) {
    var amp = (+P.amp || 0) * g * (w / 1080);
    var ring = (+P.ring || 0) * g;
    if (amp < .15 && ring < .01) return src;
    var cx = (+P.cx == null ? .5 : +P.cx) * w, cy = (+P.cy == null ? .5 : +P.cy) * h;
    var freq = +P.freq || 6, sp = +P.sp || .5, fall = Math.max(.05, +P.width || .55) * w;
    var dst = take(w, h), o = dst.getContext("2d");
    if (amp >= .15) {
      /* إزاحة شعاعية ناعمة: بكسل-بكسل على نص المقاس بمعاينة ثنائية الخطية */
      var q = .5, sw2 = Math.max(16, Math.round(w * q)), sh2 = Math.max(16, Math.round(h * q));
      var small = take(sw2, sh2), sm = small.getContext("2d", { willReadFrequently: true });
      sm.drawImage(src, 0, 0, sw2, sh2);
      var id = sm.getImageData(0, 0, sw2, sh2), d = id.data;
      var outId = sm.createImageData(sw2, sh2), od = outId.data;
      var cx2 = cx * q, cy2 = cy * q, fall2 = Math.max(4, fall * q), amp2 = amp * q, kk = freq * 6 / sw2;
      for (var y = 0; y < sh2; y++) {
        var dy = y - cy2;
        for (var x = 0; x < sw2; x++) {
          var dx = x - cx2, r = Math.sqrt(dx * dx + dy * dy) || 1;
          var off = Math.sin(r * kk - t * sp * 8) * amp2 * Math.exp(-r / fall2);
          var sxp = x + dx / r * off, syp = y + dy / r * off;
          if (sxp < 0) sxp = 0; else if (sxp > sw2 - 1.001) sxp = sw2 - 1.001;
          if (syp < 0) syp = 0; else if (syp > sh2 - 1.001) syp = sh2 - 1.001;
          var x0 = sxp | 0, y0 = syp | 0, fx2 = sxp - x0, fy2 = syp - y0;
          var i00 = (y0 * sw2 + x0) * 4, i10 = i00 + 4, i01 = i00 + sw2 * 4, i11 = i01 + 4;
          var w00 = (1 - fx2) * (1 - fy2), w10 = fx2 * (1 - fy2), w01 = (1 - fx2) * fy2, w11 = fx2 * fy2;
          var di = (y * sw2 + x) * 4;
          for (var cch = 0; cch < 4; cch++) {
            od[di + cch] = d[i00 + cch] * w00 + d[i10 + cch] * w10 + d[i01 + cch] * w01 + d[i11 + cch] * w11;
          }
        }
      }
      sm.putImageData(outId, 0, 0);
      o.drawImage(small, 0, 0, w, h);
      give(small); give(src);
    } else o.drawImage(src, 0, 0);
    if (ring >= .01) {
      o.save(); o.globalCompositeOperation = "lighter";
      var maxR = Math.hypot(w, h) * .75, spacing = maxR / Math.max(1, freq);
      var phase = ((t * sp * 2) % 1 + 1) % 1;
      for (var i = 0; i < freq + 1; i++) {
        var rr = (i + phase) * spacing;
        if (rr < 4) continue;
        var fade = clamp(1 - rr / maxR);
        o.strokeStyle = hexA(P.col || "#39ff88", ring * fade * .8);
        o.lineWidth = Math.max(1, (+P.th || 2) * (w / 1080));
        o.beginPath(); o.arc(cx, cy, rr, 0, TAU); o.stroke();
      }
      o.restore();
    }
    return dst;
  }

  /* ==========================================================
     ٧) أسطوانة — Cylinder
     ========================================================== */
  function fxCyl(src, w, h, t, P, g) {
    var amt = clamp(+P.amt == null ? 1 : +P.amt) * g;
    if (amt < .01) return src;
    var bb = bboxOf(src, w, h) || { x: 0, y: 0, w: w, h: h };
    var R = Math.max(.15, Math.min(1.2, +P.radius || .62)) * bb.w * .5;
    var phase = t * (+P.sp || .5) + (+P.angle0 || 0) / 360;
    var inside = !!P.inside, shade = +P.shade == null ? .8 : +P.shade;
    var dst = take(w, h), o = dst.getContext("2d");
    var cx = bb.x + bb.w / 2, step = 2;
    /* كل عمود على الشاشة بياخد شريحة من المصدر عرضها من المشتقة d(theta)/dx،
       واللف حوالين مركز العنصر نفسه مش مركز الكادر. */
    for (var x = Math.floor(cx - R); x < cx + R; x += step) {
      var u = (x + step / 2 - cx) / R;
      if (u <= -1 || u >= 1) continue;
      var th = Math.asin(u), cs = Math.max(.1, Math.cos(th));
      var su = th / TAU + phase; su -= Math.floor(su);
      var sx = bb.x + (inside ? su : 1 - su) * bb.w;
      var sw = Math.max(1, (step / (TAU * R * cs)) * bb.w);
      var sx0 = sx - sw / 2, ww = sw;
      if (sx0 < bb.x) { ww -= (bb.x - sx0); sx0 = bb.x; }
      if (sx0 + ww > bb.x + bb.w) ww = bb.x + bb.w - sx0;
      if (ww <= 0) continue;
      o.drawImage(src, sx0, bb.y, ww, bb.h, x, bb.y, step + 1, bb.h);
    }
    if (shade > 0) {
      var grd = o.createLinearGradient(cx - R, 0, cx + R, 0);
      grd.addColorStop(0, "rgba(0,0,0," + (shade * .85).toFixed(3) + ")");
      grd.addColorStop(.18, "rgba(0,0,0," + (shade * .35).toFixed(3) + ")");
      grd.addColorStop(.5, "rgba(255,255,255,0)");
      grd.addColorStop(.82, "rgba(0,0,0," + (shade * .35).toFixed(3) + ")");
      grd.addColorStop(1, "rgba(0,0,0," + (shade * .85).toFixed(3) + ")");
      o.globalCompositeOperation = "source-atop";
      o.fillStyle = grd; o.fillRect(0, 0, w, h);
      o.globalCompositeOperation = "source-over";
    }
    give(src); return dst;
  }

  /* ==========================================================
     ٨) شرائح 3D — Card Wipe
     ========================================================== */
  function fxCards(src, w, h, t, P, g) {
    var cols = Math.max(2, Math.min(40, +P.cols || 10)), rows = Math.max(1, Math.min(30, +P.rows || 10));
    var ang0 = (+P.angle || 90) * Math.PI / 180, dur = Math.max(.06, +P.dur || .5), stag = +P.stagger == null ? .45 : +P.stagger;
    var rep = P.repeat !== false;              /* الافتراضي: بيكرر نفسه */
    var per = dur + stag + .18;                /* طول الدورة الكاملة */
    /* لو التكرار مقفول: بنقف على آخر حالة بدل ما نرجع للصورة الأصلية فجأة */
    var tt = rep ? ((t % per) + per) % per : Math.min(t, per);
    var dst = take(w, h), o = dst.getContext("2d");
    var cw = w / cols, ch = h / rows, axisH = P.axis !== "v";
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var d = 0;
        if (P.order === "lr") d = i / cols * stag;
        else if (P.order === "rl") d = (cols - 1 - i) / cols * stag;
        else if (P.order === "tb") d = j / rows * stag;
        else if (P.order === "center") d = Math.hypot(i - (cols - 1) / 2, j - (rows - 1) / 2) / Math.hypot(cols / 2, rows / 2) * stag;
        else if (P.order === "random") d = rnd1(i * 3.7 + j * 11.3) * stag;
        var p = clamp((tt - d) / dur);
        var a = (1 - p) * ang0 * g;
        var kk = Math.cos(a), sk = Math.sin(a) * .22;
        var cx = cw * (i + .5), cy = ch * (j + .5);
        o.save();
        o.translate(cx, cy);
        if (axisH) o.transform(kk, 0, sk, 1, 0, 0); else o.transform(1, sk, 0, kk, 0, 0);
        if (kk < 0) { o.globalAlpha = Math.min(1, Math.abs(kk) * 2.2); }
        o.drawImage(src, i * cw, j * ch, cw, ch, -cw / 2 - .5, -ch / 2 - .5, cw + 1, ch + 1);
        o.restore();
        if (P.lines) { o.globalAlpha = .35 * g; o.strokeStyle = "#000"; o.lineWidth = 1; o.strokeRect(i * cw, j * ch, cw, ch); o.globalAlpha = 1; }
      }
    }
    give(src); return dst;
  }

  /* ==========================================================
     ٩) تفكيك كور — Ball Action
     ========================================================== */
  function fxBalls(src, w, h, t, P, g) {
    var cols = Math.max(4, Math.min(44, +P.cols || 16));
    var rows = Math.max(2, Math.round(cols * h / w));
    var cw = w / cols, ch = h / rows, out = take(w, h), o = out.getContext("2d");
    var spread = (+P.spread || 0) * g, size = +P.size || .9, sp = +P.sp || 1;
    var r0 = Math.min(cw, ch) * .5 * size;
    /* كل كورة شايلة شريحة الصورة اللي كانت مكانها، مش لون مسطح */
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        var ph = rnd1(i * 7.13 + j * 3.71) * TAU;
        var ang = ph + t * sp;
        var push = spread * (0.55 + 0.9 * rnd1(i + j * 17)) * Math.min(w, h) * .42;
        var px = cw * (i + .5) + Math.cos(ang) * push;
        var py = ch * (j + .5) + Math.sin(ang) * push;
        var rr = r0 * (1 + spread * .3 * Math.sin(t * sp * 2 + ph * 6));
        if (rr < .5) continue;
        o.save();
        o.beginPath(); o.arc(px, py, rr, 0, TAU); o.clip();
        /* الشريحة بتترسم أوسع من دايرة الكورة شوية عشان تغطي حافة القصّ
           المضادة للتعرّج — من غير كده بتفضل حلقة شفافة رفيعة حوالين الكورة. */
        var ov = rr * 1.08;
        /* تقييد مستطيل المصدر جوّه حدود الصورة: كسور البكسل في حواف الشريحة
           كانت بتسيب خط شفاف رفيع (بيبان كمربع شبكي). */
        var sx2 = Math.min(Math.max(0, i * cw), Math.max(0, w - cw));
        var sy2 = Math.min(Math.max(0, j * ch), Math.max(0, h - ch));
        o.drawImage(src, sx2, sy2, Math.min(cw, w - sx2), Math.min(ch, h - sy2), px - ov, py - ov, ov * 2, ov * 2);
        var grd = o.createRadialGradient(px - rr * .38, py - rr * .42, rr * .05, px, py, rr * 1.05);
        grd.addColorStop(0, "rgba(255,255,255,.55)");
        grd.addColorStop(.45, "rgba(255,255,255,.08)");
        grd.addColorStop(.72, "rgba(0,0,0,.18)");
        grd.addColorStop(1, "rgba(0,0,0,.62)");
        o.globalCompositeOperation = "source-atop";
        o.fillStyle = grd;
        o.fillRect(px - rr, py - rr, rr * 2, rr * 2);
        o.restore();
      }
    }
    give(src); return out;
  }

  /* ==========================================================
     المواصفات (اللي الواجهة بتقرأها)
     كل تأثير: n الاسم، d القيم الافتراضية، c الحقول.
     حقل = [مفتاح، اسم، نوع/مدى...]
     ========================================================== */
  var ENVF = [["str", "المقدار", 0, 1, .01], ["in", "دخول (ث)", 0, 3, .05], ["out", "خروج (ث)", 0, 3, .05], ["ease", "الإيز", { lin: "خطي", out: "إيز-أوت", inout: "إيز-إن-أوت", spring: "سبرينج", step: "ستيب" }]];
  var SPEC = {
    turb: {
      n: "إزاحة مضطربة", d: { amp: 120, size: 80, oct: 2, sp: .6, pin: "none", str: 1, in: .5, out: .4, ease: "out" },
      c: [["amp", "القوة (بكسل)", 0, 400, 5], ["size", "حجم الضوضاء", 8, 400, 2], ["oct", "التفاصيل", 1, 4, 1], ["sp", "سرعة التطور", 0, 3, .05], ["pin", "التثبيت", { none: "من غير", center: "المركز", edges: "الحواف" }]]
    },
    sweep: {
      n: "شعاع ضوء", d: { ang: 45, width: .11, int: 1, sp: .45, col: "#ffffff", edge: false, edgeW: 10, str: 1, in: 0, out: 0, ease: "out" },
      c: [["ang", "الزاوية °", 0, 360, 1], ["width", "عرض الشعاع", .02, .6, .01], ["int", "القوة", 0, 2, .05], ["sp", "السرعة", .05, 2, .05], ["col", "اللون", "color"], ["edge", "على الحافة بس", "check"], ["edgeW", "سُمك الحافة", 1, 40, 1]]
    },
    rblur: {
      n: "بلور شعاعي", d: { amt: .5, samples: 10, type: "zoom", cx: .5, cy: .5, str: 1, in: .35, out: .35, ease: "out" },
      c: [["amt", "المقدار", 0, 1, .01], ["samples", "عدد النسخ", 3, 20, 1], ["type", "النوع", { zoom: "زووم", spin: "لف" }], ["cx", "المركز أفقي", 0, 1, .01], ["cy", "المركز رأسي", 0, 1, .01]]
    },
    echo: {
      n: "صدى زمني", d: { n: 3, dt: .06, decay: .6, drift: 0, rot: 0, blend: "add", str: 1, in: 0, out: 0, ease: "out" },
      c: [["n", "عدد النسخ", 1, 8, 1], ["dt", "التباعد الزمني (ث)", .01, .3, .01], ["decay", "التلاشي", .05, 1, .05], ["drift", "تكبير النسخ", 0, 1, .05], ["rot", "لف النسخ °", -20, 20, 1], ["blend", "الدمج", { add: "جمع", normal: "عادي" }]]
    },
    warp: {
      n: "تمويج", d: { type: "sin", dir: 0, width: 220, height: 40, sp: .5, str: 1, in: .4, out: .4, ease: "out" },
      c: [["type", "شكل الموجة", { sin: "جيبي", sq: "مربع", tri: "مثلث", noise: "ضوضاء" }], ["dir", "الاتجاه °", 0, 360, 5], ["width", "طول الموجة", 20, 800, 10], ["height", "الارتفاع", 0, 300, 2], ["sp", "السرعة", 0, 3, .05]]
    },
    radio: {
      n: "موجات راديو", d: { amp: 40, freq: 6, sp: .5, width: .55, cx: .5, cy: .5, ring: .5, col: "#39ff88", th: 2, str: 1, in: .4, out: .4, ease: "out" },
      c: [["amp", "قوة الموجة", 0, 300, 5], ["freq", "عدد الحلقات", 1, 20, 1], ["sp", "السرعة", 0, 3, .05], ["width", "مدى الانتشار", .1, 2, .05], ["cx", "المركز أفقي", 0, 1, .01], ["cy", "المركز رأسي", 0, 1, .01], ["ring", "رسم الحلقات", 0, 1, .05], ["col", "لون الحلقة", "color"], ["th", "سُمك الحلقة", 1, 12, .5]]
    },
    cyl: {
      n: "أسطوانة", d: { radius: .62, sp: .5, angle0: 0, inside: false, shade: .75, str: 1, in: 0, out: 0, ease: "out" },
      c: [["radius", "نصف القطر", .12, 1.2, .01], ["sp", "سرعة اللف (لفة/ث)", -3, 3, .05], ["angle0", "بداية اللف °", 0, 360, 5], ["inside", "من جوه", "check"], ["shade", "التظليل", 0, 1, .05]]
    },
    cards: {
      n: "شرائح 3D", d: { cols: 10, rows: 10, axis: "h", angle: 90, dur: .5, stagger: .45, order: "lr", repeat: true, lines: false, str: 1, in: 0, out: 0, ease: "out" },
      c: [["cols", "أعمدة", 2, 40, 1], ["rows", "صفوف", 1, 30, 1], ["axis", "محور اللف", { h: "رأسي (يمين/شمال)", v: "أفقي (فوق/تحت)" }], ["angle", "زاوية اللف °", 0, 180, 5], ["dur", "مدة اللفة (ث)", .06, 3, .02], ["stagger", "التتابع", 0, 2, .05], ["order", "الترتيب", { lr: "يسار ← يمين", rl: "يمين ← يسار", tb: "فوق ← تحت", center: "من المركز", random: "عشوائي" }], ["repeat", "تكرار (يفضل شغال طول الكليب)", "check"], ["lines", "خطوط بين الشرائح", "check"]]
    },
    balls: {
      n: "تفكيك كور", d: { cols: 16, size: .9, spread: .35, sp: 1, str: 1, in: .5, out: .4, ease: "out" },
      c: [["cols", "عدد الكور أفقي", 4, 44, 1], ["size", "حجم الكورة", .2, 1.6, .05], ["spread", "الانتشار", 0, 2, .05], ["sp", "السرعة", 0, 3, .05]]
    }
  };
  var ORDER = ["turb", "sweep", "rblur", "echo", "warp", "radio", "cyl", "cards", "balls"];
  function defs(k) { var o = {}; for (var p in SPEC[k].d) o[p] = SPEC[k].d[p]; return o; }
  function params(c, k) { var v = (c && c.p && c.p.aefx && c.p.aefx[k]) || {}; var o = defs(k); for (var p in v) o[p] = v[p]; return o; }

  /* ==========================================================
     السلسلة: بتترسم على ناتج اللي قبلها
     ========================================================== */
  var INNER = 0;
  var PREV = window.drawClip;
  var FXF = { turb: fxTurb, sweep: fxSweep, rblur: fxRblur, warp: fxWarp, radio: fxRadio, cyl: fxCyl, cards: fxCards, balls: fxBalls };

  function activeKeys(c) {
    var A = c && c.p && c.p.aefx, out = [];
    if (!A) return out;
    for (var i = 0; i < ORDER.length; i++) { var k = ORDER[i], v = A[k]; if (v && v.on) out.push(k); }
    return out;
  }

  function renderOne(c, k, cur, t, w, h, dt) {
    var P = params(c, k), g = env(t - c.start, c.dur, P) * clamp(+P.str == null ? 1 : +P.str, 0, 1.25);
    if (g <= .004) return cur;
    if (k === "echo") {
      var dst = take(w, h);
      /* لو محتوى العنصر مش بيتغيّر بالزمن (صورة/نص/شكل) مفيش معنى نعيد رسمه:
         نفس البكسلات. بنعيد الرسم للفيديو والكليبات المتحركة بس. */
      var timeDep = (c.type === "media" && c.el && c.el.tagName === "VIDEO") ||
        c.type === "studio" || c.type === "card" || c.type === "seq" || c.type === "code" ||
        !!c.kf || !!c.bh || !!(c.p && (c.p.speed || c.p.mb));
      var renderAt = function (tt) {
        if (!timeDep) return { c: cur, own: false };
        var q = take(w, h);
        INNER++;
        try { PREV(q.getContext("2d"), c, Math.max(c.start, tt), w, h, dt); } catch (e) { }
        INNER--;
        return { c: q, own: true };
      };
      return fxEcho(dst, cur, w, h, t, P, g, renderAt);
    }
    var f = FXF[k];
    return f ? f(cur, w, h, t, P, g) : cur;
  }

  /* بيرسم العنصر لوحده (من غير تأثيراتنا) — بيستخدمه الصدى والاختبارات */
  function baseOf(c, t, w, h, dt) {
    var q = take(w, h);
    INNER++;
    try { PREV(q.getContext("2d"), c, t, w, h, dt); } catch (e) { }
    INNER--;
    return q;
  }

  function wrapped(ctx, c, t, w, h, dt) {
    if (INNER) return PREV(ctx, c, t, w, h, dt);
    var _p0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : 0;
    var keys = activeKeys(c);
    if (!keys.length) return PREV(ctx, c, t, w, h, dt);
    /* مقياس الرسم الحالي (CS): المعاينة بترسم بمقاس أصغر والتصدير بـ 1.
       بنشتغل بنفس مقياس الكادر فالمعاينة تبقى أسرع من غير أي فرق في الشكل،
       والتصدير بيطلع بالدقة الكاملة. */
    /* مفيش خفض دقة داخلي: بنشتغل على نفس مقاس الكانفس اللي التطبيق بيرسم عليه،
       فالمعاينة والتصدير بيعدّوا في نفس الكود بنفس البكسلات بالظبط (parity). */
    var bw = Math.max(2, Math.round(w)), bh = Math.max(2, Math.round(h));
    var cur = baseOf(c, t, bw, bh, dt);
    for (var i = 0; i < keys.length; i++) cur = renderOne(c, keys[i], cur, t, bw, bh, dt);
    ctx.drawImage(cur, 0, 0, w, h);
    give(cur);
    if (_p0) {
      var _d = performance.now() - _p0;
      PERF.ms.push(_d); if (PERF.ms.length > 30) PERF.ms.shift();
      PERF.calls++;
    }
  }
  window.drawClip = wrapped;
  try { drawClip = wrapped; } catch (e) { }

  /* ==========================================================
     واجهة اللوحة: قسم في لوحة الخصائص
     ========================================================== */
  function ui() {
    if (typeof insp !== "function" || insp.__aefx) return;
    (window.INSP_AFTER = window.INSP_AFTER || []).push(function () {
      var c = null; try { c = sel(); } catch (e) { }
      if (!c || c.type === "audio" || c.type === "fx" || c.type === "cap") return;
      var el = document.querySelector("#insp");
      if (!el || el.querySelector("#aefxbox")) return;
      var A = c.p.aefx || {}, anyOn = false;
      for (var k in A) if (A[k] && A[k].on) anyOn = true;
      var h = '<details id="aefxbox" ' + (anyOn ? "open" : "") + ' style="border:1px solid #444;border-radius:8px;padding:6px;margin:6px 0;max-height:min(52vh,560px);overflow:auto"><summary>تأثيرات العنصر · إزاحة مضطربة · شعاع · بلور · تمويج</summary>';
      /* عدّاد القياس أداة تطوير: بيظهر بس لما __GM_DEBUG يكون مفتوح */
      var DBG = false; try { DBG = !!window.__GM_DEBUG; } catch (e) { }
      if (DBG) h += '<div id="aefx-fps" style="font-size:11px;opacity:.85;padding:3px 6px;margin:2px 0 4px;background:#1b1b1f;border-radius:6px">القياس: —</div>';
      h += '<div style="font-size:11px;opacity:.7;padding:2px 0 6px">بتشتغل على أي عنصر: صورة، فيديو، نص، شكل، كليب كامل. نفس النتيجة في المعاينة والتصدير.</div>';
      ORDER.forEach(function (k) {
        var S = SPEC[k], V = params(c, k), on = !!(A[k] && A[k].on);
        h += '<details class="aefx-fx" ' + (on ? "open" : "") + ' style="border-top:1px solid #333;margin-top:5px;padding-top:3px">';
        h += '<summary style="cursor:pointer"><input type="checkbox" data-ae="' + k + '" data-p="on" ' + (on ? "checked" : "") + ' onclick="event.stopPropagation()" style="width:auto;margin-inline-end:6px"> <b>' + S.n + '</b></summary>';
        if (on) {
          var fields = S.c.concat(ENVF);
          fields.forEach(function (r) {
            if (r[2] === "color") h += '<label>' + r[1] + '</label><input type="color" data-ae="' + k + '" data-p="' + r[0] + '" value="' + (V[r[0]] || "#ffffff") + '" style="width:100%;height:26px;background:none;border:1px solid #444;border-radius:6px">';
            else if (r[2] === "check") h += '<label style="display:block;margin:9px 0 3px"><input type="checkbox" data-ae="' + k + '" data-p="' + r[0] + '" ' + (V[r[0]] ? "checked" : "") + ' style="width:auto;vertical-align:middle;margin-inline-end:6px">' + r[1] + '</label>';
            else if (typeof r[2] === "object") h += '<label>' + r[1] + ' <select data-ae="' + k + '" data-p="' + r[0] + '" style="width:auto">' + Object.keys(r[2]).map(function (o) { return '<option value="' + o + '"' + (String(V[r[0]]) === o ? " selected" : "") + '>' + r[2][o] + '</option>'; }).join("") + '</select></label>';
            else h += '<label>' + r[1] + '</label><input type="range" min="' + r[2] + '" max="' + r[3] + '" step="' + r[4] + '" data-ae="' + k + '" data-p="' + r[0] + '" value="' + V[r[0]] + '">';
          });
        }
        h += '</details>';
      });
      h += '</details>';
      /* بنحط القسم في مجموعة ظاهرة دايمًا: اللوحة بتقسّم أقسامها على تابات
         (صوت/مؤثرات/خصائص) وبتخفي اللي مش في التاب الحالي — قسم من غير
         مجموعة بيدفن تحت تاب مقفول وميبانش للمستخدم. */
      var wrap = document.createElement("div");
      wrap.id = "aefxsec";
      h = '<style>#aefxsec label{display:block;white-space:normal;overflow-wrap:anywhere;line-height:1.5;margin-top:5px;font-size:12px}'
        + '#aefxsec select,#aefxsec input[type=range],#aefxsec input[type=color]{width:100%;max-width:100%;box-sizing:border-box}'
        + '#aefxsec summary{white-space:normal;overflow-wrap:anywhere;line-height:1.5}</style>' + h;
      wrap.innerHTML = h;
      el.appendChild(wrap);
      /* لو التجميع التلقائي للوحة حط القسم جوه مجموعة مخفية، نطلّعه بره */
      var keepTop = function () { try { if (wrap.parentElement && wrap.parentElement !== el) el.appendChild(wrap); } catch (e) { } };
      keepTop();
      setTimeout(keepTop, 300); setTimeout(keepTop, 1200);
      el.querySelectorAll("[data-ae]").forEach(function (inp) {
        var k = inp.dataset.ae, p = inp.dataset.p;
        var set = function () {
          c.p.aefx = c.p.aefx || {};
          c.p.aefx[k] = Object.assign({}, defs(k), c.p.aefx[k] || {});
          c.p.aefx[k][p] = inp.type === "checkbox" ? inp.checked : (inp.tagName === "SELECT" || inp.type === "color" ? inp.value : parseFloat(inp.value));
        };
        if (inp.type === "checkbox") inp.onchange = function () { try { snap(); } catch (e) { } set(); req(); insp(); };
        else {
          inp.oninput = function () { set(); req(); };
          inp.onchange = function () { try { snap(); } catch (e) { } if (inp.tagName === "SELECT") { set(); req(); insp(); } };
        }
      });
    });
    /* قراءة حقيقية: معدل نداءات المتصفح (rAF) + وسيط زمن رسم العنصر */
    if (window.__GM_DEBUG) (function fpsLoop() {
      var last = performance.now(), n = 0, acc = 0;
      var tick = function (now) {
        n++; acc = now - last;
        if (acc >= 500) {
          var fps = n * 1000 / acc;
          var el = document.getElementById("aefx-fps");
          if (el) {
            var m = PERF.ms.slice().sort(function (a, b) { return a - b; });
            var med = m.length ? m[Math.floor(m.length / 2)] : 0;
            el.textContent = "FPS: " + fps.toFixed(0) + " · زمن رسم العنصر: " + med.toFixed(1) + "ms" + (m.length ? " (وسيط آخر " + m.length + " فريم)" : " — شغّل المعاينة");
          }
          n = 0; last = now;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })();
    insp.__aefx = 1;
  }
  addEventListener("load", function () {
    try { ui(); } catch (e) { console.error("aefx ui", e); }
    try { if (window.MODS) MODS.register("aefx", { label: "تأثيرات العنصر" }); } catch (e) { }
  });

  window.AEFX = {
    SPEC: SPEC, ORDER: ORDER, EASE: EASE, env: env, defs: defs, params: params,
    fx: FXF, renderOne: renderOne, baseOf: baseOf, wrapped: wrapped, orig: PREV,
    /* للاختبارات: تأثير واحد على كانفاس جاهز */
    one: function (k, src, w, h, t, P, g) { return renderOne({ start: 0, dur: 1e9, p: { aefx: {} } }, k, src, w, h, 0, Object.assign({}, defs(k), P || {})); }
  };
})();
;
