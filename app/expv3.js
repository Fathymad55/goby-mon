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
