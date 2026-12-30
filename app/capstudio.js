/* capstudio.js — استوديو الكابشن والنصوص (شغل بيتنا، من غير مكتبات).
   بيغطي:
   1) ستايل كابشن لكل مشروع (خط، حجم، لون، ظل، خلفية، حد، مكان) بيتحفظ مع المشروع في S.capStyle.
   2) توقيت الكلمة: الكلام بيظهر كلمة كلمة مع الصوت، مفيش نص قبل ما يتقال، وبحد أقصى ٤ كلمات على الشاشة.
   3) استيراد SRT و VTT ولصق نص عادي، والتقسيم التلقائي على الجمل.
   4) لوحة خطوط عربية جاهزة (Cairo Black، Tajawal، Lalezar وغيرهم) وتحميل خط من جهاز المستخدم.
   5) توقيت تلقائي من الصوت: بنحلل الصوت ونطلع مقاطع الكلام والسكتات، وبعدين نوزّع الكلمات عليها.

   كل الدوال بتتنادي وقت الاستخدام (مش وقت التحميل) عشان الموديول يشتغل مهما كان ترتيب الملفات.
*/
(function(){
 if(window.CAPSTUDIO)return;

 /* ===== 1) ستايل المشروع ===== */
 const DEF={
  font:"Cairo Black",size:64,col:"#ffffff",
  pill:"#000000b3",pillOn:true,           /* الخلفية (الكبسولة) */
  stroke:"",sw:.12,                        /* الحد الخارجي */
  shc:"#000000",shb:.18,shy:.06,shx:0,     /* الظل */
  al:"c",lh:1.3,weight:900,it:false,
  anim:"fadeUp",animD:.22,
  y:.8,x:.5,cm:"line",                    /* cm: line = السطر كامل والكلمات بتظهر واحدة واحدة */
  maxWords:4                               /* أقصى كلمات على الشاشة */
 };
 const KEYS=Object.keys(DEF);
 function clampN(v,a,b){v=+v;if(!isFinite(v))v=a;return Math.max(a,Math.min(b,v))}
 function hexA(hex,a){ /* "#rrggbb" + شفافية -> #rrggbbaa */
  const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||""));if(!m)return hex;
  const al=Math.round(clampN(a,0,1)*255).toString(16).padStart(2,"0");
  return "#"+m[1].toLowerCase()+al;
 }
 function splitA(col){ /* "#rrggbbaa" -> {hex, a} */
  const s=String(col||"");
  const m8=/^#?([0-9a-f]{6})([0-9a-f]{2})$/i.exec(s);
  if(m8)return{hex:"#"+m8[1].toLowerCase(),a:parseInt(m8[2],16)/255};
  const m6=/^#?([0-9a-f]{6})$/i.exec(s);
  if(m6)return{hex:"#"+m6[1].toLowerCase(),a:1};
  return{hex:"#000000",a:1};
 }
 function style(){
  if(!S.capStyle||typeof S.capStyle!=="object")S.capStyle={};
  const o={};for(const k of KEYS)o[k]=S.capStyle[k]!==undefined?S.capStyle[k]:DEF[k];
  o.maxWords=clampN(o.maxWords,1,4);
  return o;
 }
 function setStyle(patch,opt){
  opt=opt||{};
  const st=style();
  for(const k in patch)if(KEYS.includes(k))st[k]=patch[k];
  S.capStyle=st;
  try{S.dirty=true}catch(e){}
  if(opt.apply==="all")applyTo(clipList("all"));
  else if(opt.apply==="sel")applyTo(clipList("sel"));
  if(opt.apply==="all"||opt.apply==="sel"){try{buildTL();insp()}catch(e){}}
  try{req()}catch(e){}
  return st;
 }
 /* خصائص الكليب اللي بتخص الستايل (الستايل نفسه مالوش دعوة بمكان الكليب في الزمن) */
 function styleProps(st){
  const p={
   font:st.font,size:st.size,col:st.col,al:st.al,lh:st.lh,weight:st.weight,it:!!st.it,
   anim:st.anim,animD:st.animD,cm:st.cm,y:st.y,x:st.x,
   pill:st.pillOn?st.pill:null,
   shc:st.shc,shb:st.shb,shy:st.shy,shx:st.shx
  };
  if(st.stroke)p.stroke=st.stroke;else delete p.stroke;
  if(st.stroke)p.sw=st.sw;
  return p;
 }
 function isCap(c){return c&&c.type==="text"&&c.cap}
 function clipList(which){
  const all=(S.clips||[]).filter(isCap);
  if(which==="sel"){const s=sel();if(s&&isCap(s))return[s];
   const ms=(S.msel||[]).map(id=>clipById(id)).filter(isCap);if(ms.length)return ms;
   return[]}
  return all;
 }
 function applyTo(list){
  if(!list||!list.length)return 0;
  const st=style();
  snap();
  list.forEach(c=>{
   const keepY=c.p&&c.p.y!==undefined?c.p.y:st.y, keepX=c.p&&c.p.x!==undefined?c.p.x:st.x;
   c.p=Object.assign({},c.p||{},styleProps(st),{y:keepY,x:keepX});
   if(!c.words||!c.words.length)c.words=spread(c.text,c.dur).map(w=>({s:w.s,t:w.t,d:w.d}));
   c.cap=true;
  });
  try{buildTL();insp();req()}catch(e){}
  return list.length;
 }

 /* ===== 2) تقسيم النص وتوقيت الكلمة ===== */
 const SENT_END=/[.!?؟۔…]+$/;
 const SOFT=/[،,؛;:]$/;
 function norm(t){return String(t||"").replace(/\u00a0/g," ").replace(/[\u200b\u200e\u200f]/g,"").replace(/\s+/g," ").trim()}
 function words(t){return norm(t).split(" ").filter(Boolean)}
 /* تقسيم على الجمل: نقطة/علامة استفهام/تعجب/نقطتين، وبعدين فواصل لو الجملة طويلة */
 function sentences(t){
  const s=norm(t);
  if(!s)return[];
  return s.split(/(?<=[.!?؟۔…])\s+|(?<=[؛:]\s)/).map(x=>norm(x)).filter(Boolean);
 }
 /* صفحة كابشن = مقطع بيتعرض مرة واحدة، وبحد أقصى maxWords كلمة */
 function pages(text,maxWords){
  const M=clampN(maxWords,1,4);
  const out=[];
  const pack=(ws)=>{ /* تعبئة كلمات في صفحات من غير ما نسيّب كلمة لوحدها */
   let i=0;
   while(i<ws.length){
    const rest=ws.length-i;
    let take=Math.min(M,rest);
    if(rest-take===1&&take>1)take--;         /* لو هيتبقى كلمة واحدة لوحدها، نقلّل واحدة */
    out.push(ws.slice(i,i+take).join(" "));
    i+=take;
   }
  };
  for(const sent of sentences(text)){
   const ws=sent.split(" ");
   if(ws.length<=M){out.push(sent);continue}
   /* جملة طويلة: نقسّمها على الفواصل الأول */
   const parts=sent.split(/(?<=[،,؛;:])\s+/).map(norm).filter(Boolean);
   let buf=[];
   for(const part of parts){
    const pw=part.split(" ");
    if(buf.length+pw.length<=M){buf=buf.concat(pw);continue}
    if(buf.length){pack(buf);buf=[]}
    if(pw.length<=M)buf=pw;else pack(pw);
   }
   if(buf.length)pack(buf);
  }
  return out.filter(Boolean);
 }
 /* توزيع كلمات على نافذة زمنية: كل كلمة بتاخد وقت بنسبة طولها */
 function spread(text,t0,t1){
  const ws=words(text);
  if(!ws.length)return[];
  t0=Math.max(0,+t0||0);
  const span=Math.max(0.2,(+t1||0)-t0);
  const W=ws.reduce((a,w)=>a+Math.max(2,w.length)+1,0);
  let t=t0;const out=[];
  for(const w of ws){
   const d=Math.max(0.1,(Math.max(2,w.length)+1)/W*span);
   out.push({s:w,t:+t.toFixed(3),d:+d.toFixed(3)});
   t+=d;
  }
  return out;
 }
 /* كليب كابشن من صفحة نص + نافذة زمنية */
 function makeClip(page,t0,t1,opt){
  opt=opt||{};
  const st=style();
  const ws=spread(page,t0,t1);
  if(!ws.length)return null;
  const start=ws[0].t;
  const end=Math.max(start+0.25,ws[ws.length-1].t+ws[ws.length-1].d);
  const clip={type:"text",track:"text",text:page,start:+start.toFixed(3),dur:+(end-start).toFixed(3),
   cap:true,words:ws.map(w=>({s:w.s,t:+(w.t-start).toFixed(3),d:w.d})),
   p:Object.assign({},styleProps(st),{y:st.y,x:st.x})};
  if(opt.name)clip.name=opt.name;
  return clip;
 }
 /* توزيع نص كامل على نافذة زمنية واحدة (لما مفيش تحليل صوت) */
 function distributeText(text,t0,t1,opt){
  const st=style();
  const pg=pages(text,st.maxWords);
  if(!pg.length)return[];
  const W=pg.map(p=>words(p).reduce((a,w)=>a+Math.max(2,w.length)+1,0));
  const Wsum=W.reduce((a,b)=>a+b,0)||1;
  const span=Math.max(0.5,(+t1||0)-(+t0||0));
  let t=+t0||0;const clips=[];
  pg.forEach((p,i)=>{
   const d=Math.max(0.35,W[i]/Wsum*span);
   const c=makeClip(p,t,t+d,opt);
   if(c)clips.push(c);
   t+=d;
  });
  return clips;
 }
 function addClips(list,opt){
  opt=opt||{};
  if(!list.length)return 0;
  snap();
  list.forEach(c=>{try{addClip(c,false)}catch(e){}});
  try{buildTL();req();insp()}catch(e){}
  if(!opt.quiet)toast("اتضاف "+list.length+" كابشن");
  return list.length;
 }


 /* تحويل كلمات محاذاة (بوقتها المطلق) لصفحات كابشن ≤ maxWords.
    بداية الصفحة = وقت أول كلمة فيها، ونهايتها = نهاية آخر كلمة + هامش صغير،
    ومش بتعدّي بداية الصفحة اللي بعدها. */
 function clipsFromWordTimes(text,wt,maxWords){
  const M=clampN(maxWords,1,4);
  const pg=pages(text,M);
  if(!pg.length)return [];
  const st=style();
  const flat=wt.slice();
  let idx=0;
  const list=[];
  pg.forEach((p,i)=>{
   const n=words(p).length;
   const ws=flat.slice(idx,idx+n);
   idx+=n;
   if(!ws.length)return;
   /* هامش بسيط بعد بداية الكلمة: النص يظهر بعد ما الكلمة تبدأ تتقال، مش قبلها */
   const BIAS=0;   /* كان ١٥ مللي تأخير زيادة على كل كلمة غير الأولى في السطر */
   const t0=Math.max(0,ws[0].t+BIAS);
   const last=ws[ws.length-1];
   const next=flat[idx];
   let end=last.t+Math.max(0.06,last.d)+BIAS+0.06;
   if(next&&next.t>t0)end=Math.min(end,next.t+BIAS);
   end=Math.max(t0+0.12,end);
   const rel=ws.map((w,i)=>({s:w.s,t:+Math.max(0,w.t-t0+(i?BIAS:0)).toFixed(3),d:+Math.max(0.05,w.d).toFixed(3)}));
   const clip={type:"text",track:"text",text:p,start:+t0.toFixed(3),dur:+(end-t0).toFixed(3),
    cap:true,words:rel,p:Object.assign({},styleProps(st),{y:st.y,x:st.x})};
   list.push(clip);
  });
  /* السطر يفضل على الشاشة لحد ما السطر اللي بعده يظهر: قبل كده كانت بتطلع فجوة
     سودا بين السطور والكلام لسه شغال (مدة آخر كلمة من CTC أقصر من الكلام). */
  for(let i=0;i<list.length-1;i++){
   const a=list[i],b=list[i+1];
   const e=a.start+a.dur;
   if(b.start>a.start+0.05&&b.start-e<0.5)a.dur=+(b.start-a.start).toFixed(3);
  }
  return list;
 }
 /* المحاذاة الكاملة: صوت -> كلمات موقّتة، بأفضل طريقة متاحة */
 async function alignTextToAudio(text,buf,opt){
  opt=opt||{};
  const onSt=opt.onStatus||function(){};
  const tAll=performance.now();
  const audio=await to16k(buf);
  const r=await alignWordsModel(text,audio,onSt);
  r.ms=Math.round(performance.now()-tAll);
  const off=+opt.offset||0;
  const wt=r.words.map(w=>({s:w.s,t:+(w.t+off).toFixed(3),d:w.d}));
  return {words:wt,method:r.method,ms:r.ms,frames:r.frames};
 }

 /* ===== 3) استيراد SRT / VTT / نص عادي ===== */
 function tsSec(h,m,s,ms){
  const f=String(ms||"0").padEnd(3,"0").slice(0,3);
  return (+h||0)*3600+(+m||0)*60+(+s||0)+ (+f)/1000;
 }
 const TSLINE=/(?:(\d{1,3}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(?:(\d{1,3}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;
 function cleanSub(t){
  return norm(String(t||"")
   .replace(/<br\s*\/?>/gi," ")
   .replace(/<[^>]*>/g," ")            /* وسوم VTT زي <c> و <00:00:01.000> */
   .replace(/\{\\[^}]*\}/g," "));      /* وسوم ASS لو حد لصقها */
 }
 function parseSubs(txt){
  const raw=String(txt||"").replace(/\r\n?/g,"\n");
  const isVTT=/^\s*WEBVTT/.test(raw);
  const blocks=raw.split(/\n{2,}/);
  const cues=[];
  for(const b of blocks){
   const lines=b.split("\n").filter(l=>l.trim()!=="");
   if(!lines.length)continue;
   if(/^(WEBVTT|NOTE|STYLE|REGION)\b/i.test(lines[0].trim())&&!/-->/.test(lines[0]))continue;
   let ti=lines.findIndex(l=>TSLINE.test(l));
   if(ti<0)continue;
   const m=TSLINE.exec(lines[ti]);
   const s=tsSec(m[1]||0,m[2],m[3],m[4]), e=tsSec(m[5]||0,m[6],m[7],m[8]);
   const body=cleanSub(lines.slice(ti+1).join(" "));
   if(body&&e>s)cues.push({start:+s.toFixed(3),end:+e.toFixed(3),text:body});
  }
  cues.sort((a,b)=>a.start-b.start);
  /* لو فيه تراكب: نقصّر النهاية عند بداية اللي بعده */
  for(let i=0;i<cues.length-1;i++)if(cues[i].end>cues[i+1].start)cues[i].end=Math.max(cues[i].start+0.08,cues[i+1].start-0.01);
  const fmt=cues.length?(isVTT?"vtt":"srt"):"text";
  return {format:fmt,cues};
 }
 /* تحويل السطور المستوردة لكابشنات بستايل المشروع، مع احترام حد ٤ كلمات */
 function importSubs(txt,opt){
  opt=opt||{};
  const st=style();
  const M=clampN(opt.maxWords||st.maxWords,1,4);
  const pr=parseSubs(txt);
  let list=[];
  if(pr.cues.length){
   for(const cue of pr.cues){
    const pg=pages(cue.text,M);
    if(!pg.length)continue;
    const W=pg.map(p=>words(p).reduce((a,w)=>a+Math.max(2,w.length)+1,0));
    const Ws=W.reduce((a,b)=>a+b,0)||1;
    let t=cue.start;
    pg.forEach((p,i)=>{
     const d=Math.max(0.2,W[i]/Ws*(cue.end-cue.start));
     const c=makeClip(p,t,Math.min(cue.end,t+d));
     if(c)list.push(c);
     t+=d;
    });
   }
  }else{
   /* نص عادي: من المؤشر، بسرعة قراءة تقريبية (~13 حرف/ثانية) أو على مدة الصوت المحدد */
   let t0=+(opt.startAt!==undefined?opt.startAt:S.t)||0, span=opt.span||0;
   const all=norm(txt);
   if(!all)return{added:0,format:"text"};
   if(!span)span=Math.max(1.5,words(all).reduce((a,w)=>a+w.length+1,0)/13);
   list=distributeText(all,t0,t0+span);
  }
  const n=addClips(list,{quiet:true});
  if(!opt.quiet)toast("اتضاف "+n+" كابشن"+(pr.cues.length?" من "+(pr.format==="vtt"?"VTT":"SRT"):" من النص"));
  return {added:n,format:pr.format,cues:pr.cues.length};
 }

 /* ===== 5) تحليل الصوت: مقاطع الكلام والسكتات ===== */
 function mono(buf){
  const ch=buf.numberOfChannels||1,n=buf.length;
  if(ch===1)return buf.getChannelData(0);
  const out=new Float32Array(n);
  for(let c=0;c<ch;c++){const d=buf.getChannelData(c);for(let i=0;i<n;i++)out[i]+=d[i]/ch}
  return out;
 }
 function vad(buf,opt){
  opt=opt||{};
  const sr=buf.sampleRate||48000, d=mono(buf), n=d.length;
  const fr=Math.max(32,Math.round(sr*0.02)), frames=Math.floor(n/fr);
  if(!frames)return{segs:[],dur:n/sr,speech:0,thr:0};
  const rms=new Float32Array(frames);
  for(let f=0;f<frames;f++){
   let s=0;const o=f*fr;
   for(let i=0;i<fr;i++){const v=d[o+i];s+=v*v}
   rms[f]=Math.sqrt(s/fr);
  }
  const sorted=Array.from(rms).sort((a,b)=>a-b);
  const pct=p=>sorted[Math.min(sorted.length-1,Math.max(0,Math.round(p*(sorted.length-1))))];
  const noise=pct(0.2), peak=pct(0.95);
  const thr=Math.max(peak*0.07, noise+(peak-noise)*0.16);
  const enter=thr, exit=thr*0.62;
  const minLen=opt.minLen||0.09, mergeGap=opt.mergeGap||0.18;
  const segs=[];
  let inS=false,st=0;
  for(let f=0;f<frames;f++){
   const v=rms[f];
   if(!inS&&v>=enter){inS=true;st=f}
   else if(inS&&v<exit){inS=false;segs.push([st,f])}
  }
  if(inS)segs.push([st,frames]);
  /* دمج المقاطع القريبة وشيل القصير جدًا (نقرات) */
  const merged=[];
  for(const s of segs){
   const last=merged[merged.length-1];
   if(last&&(s[0]-last[1])*0.02<mergeGap)last[1]=s[1];
   else merged.push([s[0],s[1]]);
  }
  const out=merged.filter(s=>(s[1]-s[0])*0.02>=minLen)
   .map(s=>({start:+(s[0]*0.02).toFixed(3),end:+(s[1]*0.02).toFixed(3)}));
  const speech=out.reduce((a,s)=>a+(s.end-s.start),0);
  return{segs:out,dur:+(n/sr).toFixed(3),speech:+speech.toFixed(3),thr:+thr.toFixed(5),noise:+noise.toFixed(5),peak:+peak.toFixed(5)};
 }
 /* توزيع صفحات الكابشن على مقاطع الكلام: كل صفحة بتاخد حتة من الكلام بنسبة طولها،
    وبداية كل صفحة بتتلزق في بداية مقطع كلام لو قريبة منه. */
 function alignPages(pg,segs){
  if(!pg.length||!segs.length)return[];
  const W=pg.map(p=>words(p).reduce((a,w)=>a+Math.max(2,w.length)+1,0));
  const Ws=W.reduce((a,b)=>a+b,0)||1;
  const speech=segs.reduce((a,s)=>a+(s.end-s.start),0);
  const out=[];let si=0,cursor=segs[0].start;
  for(let i=0;i<pg.length;i++){
   let need=speech*W[i]/Ws;
   const t0=cursor;let t1=t0;
   while(need>1e-6&&si<segs.length){
    const s=segs[si];
    if(cursor<s.start)cursor=s.start;
    const avail=s.end-cursor;
    if(avail<=1e-6){si++;continue}
    const take=Math.min(avail,need);
    t1=cursor+take;cursor=t1;need-=take;
    if(cursor>=s.end-1e-6)si++;
   }
   if(t1<=t0+0.05)t1=t0+Math.max(0.25,0.35);
   out.push({t0,t1});
  }
  /* لزق البدايات في بداية مقطع كلام */
  for(let i=0;i<out.length;i++){
   const s=segs.find(s=>s.start>=out[i].t0-0.16&&s.start<out[i].t0+0.16);
   if(s&&(i===0||s.start>=out[i-1].t0+0.2))out[i].t0=s.start;
   if(out[i].t1<=out[i].t0+0.05)out[i].t1=out[i].t0+0.3;
  }
  return out;
 }
 /* التوقيت التلقائي: نص + صوت -> كابشنات موزّعة على الكلام */
 function autoTime(text,opt){
  opt=opt||{};
  const st=style();
  const pg=pages(text,clampN(opt.maxWords||st.maxWords,1,4));
  if(!pg.length)throw new Error("مفيش نص");
  const ana=opt.analysis||null;
  if(!ana||!ana.segs||!ana.segs.length)throw new Error("مفيش مقاطع كلام في التحليل");
  const offset=+opt.offset||0;
  const segs=ana.segs.map(s=>({start:s.start+offset,end:s.end+offset}));
  const wins=alignPages(pg,segs);
  const list=[];
  pg.forEach((p,i)=>{
   const c=makeClip(p,wins[i].t0,wins[i].t1);
   if(c)list.push(c);
  });
  return list;
 }
 /* ===== تصحيح مشاريع قديمة: كل كابشن فيه أكتر من ٤ كلمات بيتقسّم ===== */
 function enforceMaxWords(which){
  const st=style(),M=clampN(st.maxWords,1,4);
  const list=clipList(which||"all").filter(c=>words(c.text).length>M);
  if(!list.length)return 0;
  snap();
  let made=0;
  for(const c of list){
   const pg=pages(c.text,M);
   if(pg.length<2)continue;
   const W=pg.map(p=>words(p).reduce((a,w)=>a+Math.max(2,w.length)+1,0));
   const Ws=W.reduce((a,b)=>a+b,0)||1;
   let t=c.start;const news=[];
   pg.forEach((p,i)=>{
    const d=Math.max(0.25,W[i]/Ws*c.dur);
    const nc=makeClip(p,t,t+d);
    if(nc){nc.p=Object.assign({},c.p,{y:c.p.y,x:c.p.x});news.push(nc)}
    t+=d;
   });
   const idx=S.clips.indexOf(c);
   if(idx<0)continue;
   S.clips.splice(idx,1);
   news.forEach(nc=>{nc.id=S.uid++;S.clips.push(nc);made++});
  }
  try{buildTL();req();insp()}catch(e){}
  return made;
 }



 /* ===== محاذاة كلمة بكلمة (forced alignment) =====
    بنستخدم موديل wav2vec2 العربي اللي جوه التطبيق (vendor/asr/ar-w2v2) بالـCTC:
    بنطلّع احتمالات الحروف لكل فريم، وبعدين Viterbi بين طابور حروف النص المعروف والفريمات.
    النتيجة: كل حرف عنده فريم بداية ونهاية، ومنهم وقت كل كلمة. ده محاذاة حقيقية
    على الكلام اللي اتقال، مش توزيع نسبي.
    لو الموديل مش متاح (مفيش نت للمكتبة، أو الملف ناقص) بنرجع لمحاذاة البدايات
    الصوتية (energy onsets) اللي بتحافظ على نفس الضمان: مفيش كلمة قبل وقتها. */
 const FRAME=0.02;                 /* 50 فريم في الثانية */
 const HAR=/[\u064B-\u0652\u0670\u0640\u06D6-\u06ED\u08F0-\u08FF]/g;
 function normAr(w){
  return String(w||"")
   .replace(HAR,"")
   .replace(/[أإآٱ]/g,"ا").replace(/[ىی]/g,"ي").replace(/ة/g,"ه")
   .replace(/ؤ/g,"و").replace(/ئ/g,"ي")
   .replace(/[^\u0621-\u064A\u0660-\u0669]/g,"");
 }
 let _asr=null;
 async function asrLib(onSt){
  if(_asr)return _asr;
  onSt&&onSt("بحمّل محرك المحاذاة…");
  const bases=["./vendor/asr/","https://goby-app.pages.dev/asr/"];
  let T=null,base=null,lastErr=null;
  for(const b of bases){
   try{ T=await import(b+"transformers.min.js"); base=b; break }catch(e){ lastErr=e }
  }
  if(!T)throw new Error("محرك المحاذاة مش موجود ("+(lastErr&&lastErr.message||"")+")");
  T.env.allowRemoteModels=false;T.env.allowLocalModels=true;T.env.localModelPath="vendor/asr/";
  T.env.backends.onnx.wasm.wasmPaths=base;T.env.backends.onnx.wasm.numThreads=1;
  _asr={T,base,proc:null,net:null,vocab:null};
  return _asr;
 }
 async function asrModel(onSt){
  const L=await asrLib(onSt);
  if(L.net)return L;
  onSt&&onSt("بحمّل موديل المحاذاة (أول مرة بس)…");
  L.proc=await L.T.AutoProcessor.from_pretrained("ar-w2v2");
  L.net=await L.T.AutoModelForCTC.from_pretrained("ar-w2v2",{dtype:"q4"});
  L.vocab=await (await fetch("vendor/asr/ar-w2v2/vocab.json")).json();
  return L;
 }
 function to16k(buf){
  if(Math.abs((buf.sampleRate||48000)-16000)<1)return buf.getChannelData(0);
  const n=Math.ceil(buf.duration*16000), off=new OfflineAudioContext(1,n,16000);
  const src=off.createBufferSource();src.buffer=buf;src.connect(off.destination);src.start();
  return off.startRendering().then(b=>b.getChannelData(0));
 }
 /* Viterbi بين حروف النص (بـ blank بينهم) والفريمات */
 function ctcAlign(probs,T,V,target,blank){
  const L=target.length, S=2*L+1;
  if(!L||!T)return null;
  const NEG=-1e30;
  let prev=new Float32Array(S).fill(NEG), cur=new Float32Array(S).fill(NEG);
  const back=new Uint8Array(T*S);
  const emis=(t,id)=>probs[t*V+id];
  prev[0]=emis(0,blank);
  if(S>1)prev[1]=emis(0,target[0]);
  for(let t=1;t<T;t++){
   const row=t*S;
   for(let s=0;s<S;s++){
    let best=prev[s],bp=0;
    if(s>0&&prev[s-1]>best){best=prev[s-1];bp=1}
    if(s>1&&(s%2===0)&&prev[s-2]>best){best=prev[s-2];bp=2}
    cur[s]=best+emis(t,s%2===0?blank:target[(s-1)>>1]);
    back[row+s]=bp;
   }
   const tmp=prev;prev=cur;cur=tmp;
  }
  /* نهاية المسار: آخر حالة ممكنة */
  let s=S-1;if(prev[S-2]>prev[S-1])s=S-2;
  const path=new Int32Array(T);path[T-1]=s;
  for(let t=T-1;t>0;t--){
   s-=back[t*S+s];
   path[t-1]=s;
  }
  return path;
 }
 /* بناء الطابور: حروف كل كلمة + فاصل | بين الكلمات */
 function buildTarget(words,vocab){
  const ids=[],wordOf=[];
  const wSep=vocab["|"]!==undefined?vocab["|"]:null;
  words.forEach((w,wi)=>{
   if(wi&&wSep!==null){ids.push(wSep);wordOf.push(wi-1)}
   for(const ch of normAr(w)){
    const id=vocab[ch];
    if(id===undefined)continue;
    ids.push(id);wordOf.push(wi);
   }
  });
  return {ids,wordOf};
 }
 /* لزق حدود الكلمات على حدود السكتات: لو بداية كلمة واقعة جوه سكتة، بنحرّكها لآخر
    السكتة (أول الكلام)، ولو نهايتها جوه سكتة بنقفلها على أول السكتة. ده بيصلّح
    الحالات اللي الموديل بيسبق أو يتأخر فيها حوالين الوقفات. */
 /* نقاط بداية الطاقة (onsets): بنحسب غلاف RMS كل ١٠ مللي، ونلاقي الصعود القوي.
    بنستخدمها عشان نلزق بداية كل كلمة على أول صوت فعلي بدل ما تفضل على تقدير الفريم. */
 function onsetsOf(audio16,sr){
  const fr=Math.round((sr||16000)*0.01), d=audio16, n=Math.floor(d.length/fr);
  const env=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;const o=i*fr;for(let k=0;k<fr;k++){const x=d[o+k];s+=x*x}env[i]=Math.sqrt(s/fr)}
  /* تنعيم */
  const sm=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0,c=0;for(let k=-2;k<=2;k++){const j=i+k;if(j>=0&&j<n){s+=env[j];c++}}sm[i]=s/c}
  let mx=0;for(let i=0;i<n;i++)mx=Math.max(mx,sm[i]);
  const thr=Math.max(mx*0.10,0.004);
  const out=[];
  for(let i=2;i<n-1;i++){
   /* صعود واضح فوق أدنى قيمة في آخر ٣٠ مللي = بداية مقطع صوتي (مقطع كلمة/حرف) */
   let lo=sm[i-1];
   for(let k=2;k<=3;k++)if(i-k>=0)lo=Math.min(lo,sm[i-k]);
   const rise=sm[i]-lo;
   if(sm[i]>thr&&rise>thr*0.45&&(!out.length||i*0.01-out[out.length-1]>0.05))out.push(i*0.01);
  }
  return out;
 }
 /* لزق بدايات الكلمات على أقرب onset، بشرط إن الحركة تكون ≤ ٦٠ مللي للأمام
    أو ≤ ٤٠ مللي للخلف (عشان ما نقدّمش كلمة قبل نطقها). */
 function snapStarts(words,onsets){
  if(!onsets||!onsets.length)return words;
  const out=words.map(w=>Object.assign({},w));
  for(let i=0;i<out.length;i++){
   const w=out[i];
   let best=null;
   for(const o of onsets){
    if(o<w.t-0.04||o>w.t+0.06)continue;
    if(!best||Math.abs(o-w.t)<Math.abs(best-w.t))best=o;
   }
   if(best===null)continue;
   const floor=i?out[i-1].t+0.02:0;
   const nt=Math.max(floor,best);
   if(nt<w.t+0.001&&nt>w.t-0.041)continue;
   const end=w.t+w.d;
   w.t=+nt.toFixed(3);
   w.d=+Math.max(0.05,end-w.t).toFixed(3);
  }
  return out;
 }
 function snapToSilence(words,segs,win){
  win=win||0.22;
  if(!segs||!segs.length)return words;
  const inSpeech=t=>segs.some(s=>t>=s.start-0.001&&t<=s.end+0.001);
  const gapAfter=t=>{for(let i=0;i<segs.length-1;i++)if(t>=segs[i].end&&t<segs[i+1].start)return{s:segs[i].end,e:segs[i+1].start};return null};
  const gapBefore=t=>{for(let i=0;i<segs.length-1;i++)if(t>segs[i].end&&t<=segs[i+1].start)return{s:segs[i].end,e:segs[i+1].start};return null};
  const out=words.map(w=>Object.assign({},w));
  /* كلمة بتمتد جوه سكتة: بنقصّها على أول السكتة، لأن الكلام وقف قبلها */
  const gapsList=[];for(let i=1;i<segs.length;i++)gapsList.push([segs[i-1].end,segs[i].start]);
  for(let i=0;i<out.length;i++){
   const w=out[i];
   if(!inSpeech(w.t)){
    const g=gapAfter(w.t)||gapBefore(w.t);
    /* السكتة الطويلة (>٠.٢٥ ث) مسموح نلزق فيها من مسافة أوسع، لأن الوقفة الطويلة
       معناها إن الكلمة اللي بعدها بتبدأ بعدها بالظبط */
    if(g){const wide=(g.e-g.s)>0.25?0.45:0.3;if((g.e-w.t)<=wide)w.t=+g.e.toFixed(3)}
   }
   let e=w.t+w.d;
   if(!inSpeech(e)){
    const g=gapBefore(e)||gapAfter(e);
    if(g){const wide=(g.e-g.s)>0.25?0.45:0.3;if((e-g.s)<=wide&&g.s>w.t+0.05)e=g.s}
   }
   w.d=+Math.max(0.05,e-w.t).toFixed(3);
   for(const g of gapsList){
    if(g[1]-g[0]>0.15&&w.t<g[0]-0.02&&w.t+w.d>g[1]+0.02){w.d=+Math.max(0.05,g[0]-w.t).toFixed(3);break}
   }
   /* آخر كلمة قبل سكتة: الكلام بيكمل بعد آخر حرف شوية (مدّ الحرف/زفير)، فبنمدّ
      نهايتها لحد ما الصوت يهدى فعلاً، بشرط ما تلمسش الكلمة اللي بعدها. */
   /* آخر كلمة جوه مقطع كلام: بنمدّ نهايتها لحد آخر المقطع (ناقص ٤٠ مللي)،
      بشرط إن مفيش كلمة بعدها جوه نفس المقطع. الكلام اللي مفيش عليه كلمة
      بيدخل في الكلمة اللي قبله بدل ما السطر يختفي والكلام لسه شغال. */
   const segEnd=segs.find(s=>w.t>=s.start-0.02&&w.t<=s.end+0.02);
   const nextW=out[i+1];
   if(segEnd&&(!nextW||nextW.t>segEnd.end)&&w.t+w.d<segEnd.end-0.04){
    w.d=+Math.max(0.05,segEnd.end-0.04-w.t).toFixed(3);
   }
   if(i&&w.t<out[i-1].t+out[i-1].d*0)w.t=Math.max(w.t,out[i-1].t+0.01);
  }
  /* مقطع كلام من غير أي كلمة عليه: الكلام بيتكلم فيه، فبنمدّ الكلمة اللي قبله
     لحد آخر المقطع بدل ما نسيبه فاضي (سطر يختفي والكلام لسه شغال). */
  for(const sg of segs){
   const inside=out.some(w=>w.t>=sg.start-0.02&&w.t<=sg.end+0.02);
   if(inside)continue;
   let prev=null,next=null;
   for(const w of out){
    if(w.t+w.d<=sg.start+0.06)prev=w;
    if(!next&&w.t>=sg.end-0.02)next=w;
   }
   if(prev&&(!next||next.t>=sg.end)&&prev.t+prev.d<sg.end-0.05){
    let endTo=sg.end-0.04;
    /* ما نعدّيش سكتة تانية */
    for(const g of gapsList){if(g[0]>prev.t+0.05&&g[0]<endTo)endTo=Math.min(endTo,g[0]-0.02)}
    if(endTo>prev.t+0.05)prev.d=+Math.max(0.05,endTo-prev.t).toFixed(3);
   }
  }
  return out;
 }

 /* ===== تصحيح حدود الكلمة على طاقة الصوت (محور الكابشن) =====
    CTC بيسجّل الحرف في أول فريم بيتأكد فيه، وده بيطلع بعد أول صوت مسموع بحوالي
    ٤٠–١٦٠ مللي (أكتر بعد السكتات وفي الكلمات اللي بتبدأ بحرف هامس)، ووصل ٥٧٥ مللي
    في كلمة بعد مقطع طويل. snapStarts بتحرّك ٦٠ مللي بس، فمش بتلحق الحالات دي.
    هنا بنقيس غلاف الطاقة (RMS كل ١٠ مللي) وبنرجّع بداية كل كلمة لأول ارتفاع حقيقي
    قبلها بحدود: بداية الكلمة اللي قبلها، وبداية مقطع الكلام اللي هي فيه. */
 function envOf(d,sr){
  const hop=Math.max(1,Math.round((sr||16000)*0.01)),win=Math.max(2,Math.round((sr||16000)*0.02));
  const n=Math.max(1,Math.floor((d.length-win)/hop)+1),e=new Float32Array(n);
  for(let f=0;f<n;f++){const o=f*hop;let a=0;for(let i=0;i<win;i++){const v=d[o+i];a+=v*v}e[f]=Math.sqrt(a/win)}
  return e;
 }
 function refineOnsets(list,env,hop,segs){
  if(!env||!env.length||!list||!list.length)return list;
  hop=hop||0.01;
  const n=env.length;
  const sm=new Float32Array(n);
  for(let f=0;f<n;f++){let a=0,c=0;for(let k=f-2;k<=f+2;k++){if(k>=0&&k<n){a+=env[k];c++}}sm[f]=a/c}
  const srt=Float32Array.from(env).sort();
  const pct=p=>srt[Math.min(srt.length-1,Math.max(0,Math.round(p*(srt.length-1))))];
  const noise=pct(0.2),peak=pct(0.95);
  if(!(peak>0))return list;
  const thr=Math.max(peak*0.03,noise*2.5,0.0035);
  let loud=0;for(let f=0;f<n;f++)if(sm[f]>=thr)loud++;
  if(loud/n>0.85)return list;              /* صوت متصل (موسيقى/ضجيج) — مفيش بدايات نضيفة */
  const out=list.map(w=>Object.assign({},w));
  const F=1/hop;
  let prevStart=-1;
  for(let i=0;i<out.length;i++){
   const w=out[i],cand=Math.round(w.t*F);
   let lo=Math.max(0,cand-Math.round(0.7*F));
   if(prevStart>=0)lo=Math.max(lo,Math.round((prevStart+0.02)*F));
   if(segs&&segs.length){
    const sg=segs.find(s=>w.t>=s.start-0.02&&w.t<=s.end+0.02);
    if(sg)lo=Math.max(lo,Math.round((sg.start-0.005)*F));
   }
   const hi=Math.min(n-1,cand+Math.round(0.05*F));
   if(hi>lo){
    let lmax=0;for(let f=Math.max(0,cand-3);f<=Math.min(n-1,cand+5);f++)if(sm[f]>lmax)lmax=sm[f];
    const on=Math.max(lmax*0.18,thr*0.7,0.0035),low=on*0.55;
    let f=cand;
    if(sm[f]<low){
     let g=f;while(g<hi&&sm[g]<low)g++;
     if(sm[g]>=low)f=g;
    }
    let g=f;while(g>lo&&sm[g-1]>=low)g--;
    if(g<f||f!==cand){
     const st=g*hop;
     if(st<=w.t+0.06&&st>=0)w.t=+st.toFixed(3);
    }
   }
   prevStart=w.t;
   const nx=out[i+1];
   if(nx){
    /* مدة الكلمة لازم تغطي لحد ما اللي بعدها يبدأ: مدة الحروف من CTC بتطلع أقصر
       من الكلام الفعلي، والسطر كان بيفضل فاضي والكلام شغال */
    const span=nx.t-w.t;
    if(span>0.05)w.d=+Math.max(0.06,Math.min(1.6,span)).toFixed(3);
    else w.d=+Math.max(0.05,Math.min(w.d,0.2)).toFixed(3);
   }
  }
  return out;
 }
 async function alignWordsModel(text,audio,onSt,opt){
  opt=opt||{};
  const words=wordsOf(text);
  if(!words.length)throw new Error("مفيش نص");
  const L=await asrModel(onSt);
  const blank=L.vocab["<pad>"]!==undefined?L.vocab["<pad>"]:0;
  const {ids,wordOf}=buildTarget(words,L.vocab);
  if(!ids.length)throw new Error("مفيش حروف عربية قابلة للمحاذاة في النص");
  const CH=60; /* ثانية لكل قطعة */
  const total=audio.length/16000;
  const chunks=Math.max(1,Math.ceil(total/CH));
  const spans=[];
  let frameBase=0;
  for(let c=0;c<chunks;c++){
   const a=Math.floor(c*CH*16000), b=Math.min(audio.length,Math.floor((c+1)*CH*16000));
   onSt&&onSt("بسمع الصوت… قطعة "+(c+1)+" من "+chunks);
   const slice=audio.subarray(a,b);
   const out=await L.net(await L.proc(slice));
   const dims=out.logits.dims, T=dims[1], V=dims[2], d=out.logits.data;
   /* log-softmax لكل فريم */
   const probs=new Float32Array(T*V);
   for(let t=0;t<T;t++){
    let mx=-1e30;
    for(let v=0;v<V;v++)if(d[t*V+v]>mx)mx=d[t*V+v];
    let sum=0;
    for(let v=0;v<V;v++)sum+=Math.exp(d[t*V+v]-mx);
    const lz=Math.log(sum);
    for(let v=0;v<V;v++)probs[t*V+v]=d[t*V+v]-mx-lz;
   }
   spans.push({probs,T,V,frameBase,start:a/16000,end:b/16000});
   frameBase+=T;
  }
  /* الطابور كله على الفريمات كلها */
  const allT=frameBase;
  const big=new Float32Array(allT*ids.length); /* مش هنستخدمه، بس للتذكير */
  /* نجمع probs بتاعة كل الفريمات لكل الحروف المطلوبة فقط (توفير ذاكرة) */
  const need=new Set(ids);need.add(blank);
  const needArr=[...need];
  const mapIdx=new Map(needArr.map((id,i)=>[id,i]));
  const emisArr=new Float32Array(allT*needArr.length);
  let fo=0;
  for(const sp of spans){
   for(let t=0;t<sp.T;t++){
    for(let k=0;k<needArr.length;k++)emisArr[(fo+t)*needArr.length+k]=sp.probs[t*sp.V+needArr[k]];
   }
   fo+=sp.T;
  }
  const target=ids.map(id=>mapIdx.get(id));
  const blankIdx=mapIdx.get(blank);
  const t0=performance.now();
  const path=ctcAlign(emisArr,allT,needArr.length,target,blankIdx);
  if(!path)throw new Error("المحاذاة فشلت");
  /* من المسار: بداية ونهاية كل حرف */
  const charStart=new Float32Array(ids.length).fill(-1), charEnd=new Float32Array(ids.length).fill(-1);
  for(let t=0;t<allT;t++){
   const s=path[t];
   if(s%2===1){const ci=(s-1)>>1;if(charStart[ci]<0)charStart[ci]=t;charEnd[ci]=t}
  }
  const wStart=new Float32Array(words.length).fill(-1), wEnd=new Float32Array(words.length).fill(-1);
  for(let i=0;i<ids.length;i++){
   if(charStart[i]<0)continue;
   const wi=wordOf[i];
   if(wStart[wi]<0)wStart[wi]=charStart[i];
   wEnd[wi]=charEnd[i];
  }
  /* كلمات من غير حروف معروفة: ناخد من الجيران */
  for(let i=0;i<words.length;i++){
   if(wStart[i]>=0)continue;
   const prev=wEnd[i-1]>=0?wEnd[i-1]:(i?0:0);
   wStart[i]=prev;wEnd[i]=Math.max(prev,prev);
  }
  let out=words.map((w,i)=>{
   const a=wStart[i]>=0?wStart[i]*FRAME:0;
   const b=wEnd[i]>=0?(wEnd[i]+1)*FRAME:a+0.12;
   return {s:w,t:+a.toFixed(3),d:+Math.max(0.06,b-a).toFixed(3)};
  });
  /* لزق الحدود على السكتات (تحسين بعد المحاذاة) */
  if(!opt.raw){
   try{
    const a16=audio;const vv=vad({sampleRate:16000,length:a16.length,duration:a16.length/16000,numberOfChannels:1,getChannelData:()=>a16});
    out=snapToSilence(out,vv.segs,0.22);
    out=snapStarts(out,onsetsOf(a16,16000));
    /* محور الكابشن: تصحيح بدايات الكلمات على الطاقة (بعد snapStarts عشان مايتلغيش) */
    out=refineOnsets(out,envOf(a16,16000),0.01,vv.segs);
   }catch(e){}
  }
  return {words:out,method:"ctc",ms:Math.round(performance.now()-t0),frames:allT};
 }
 function wordsOf(t){return normText(t).split(" ").filter(Boolean)}
 function normText(t){return String(t||"").replace(/\s+/g," ").trim()}

 /* ===== قياس دقة المحاذاة =====
    لكل كلمة: مسافة بدايتها من أقرب بداية طاقة (onset)، ومسافة نهايتها من أقرب
    نهاية طاقة (offset). بيرجّع الوسيط وp90 والأقصى بالثانية. */
 function offsetsOf(audio16,sr){
  const fr=Math.round((sr||16000)*0.01), d=audio16, n=Math.floor(d.length/fr);
  const env=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;const o=i*fr;for(let k=0;k<fr;k++){const x=d[o+k];s+=x*x}env[i]=Math.sqrt(s/fr)}
  const sm=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0,c=0;for(let k=-2;k<=2;k++){const j=i+k;if(j>=0&&j<n){s+=env[j];c++}}sm[i]=s/c}
  let mx=0;for(let i=0;i<n;i++)mx=Math.max(mx,sm[i]);
  const thr=Math.max(mx*0.10,0.004);
  const out=[];
  for(let i=1;i<n-2;i++){
   let hi=sm[i];
   for(let k=1;k<=3;k++)if(i+k<n)hi=Math.max(hi,sm[i+k]);
   const drop=hi-sm[i];
   if(sm[i]<thr*1.6&&drop>thr*0.45&&(!out.length||i*0.01-out[out.length-1]>0.05))out.push(i*0.01);
  }
  return out;
 }
 async function measureAlignment(text,buf,opt){
  opt=opt||{};
  const audio=await to16k(buf);
  const raw=await alignWordsModel(text,audio,opt.onStatus,{raw:!!opt.raw});
  const ons=onsetsOf(audio,16000);
  const ends=offsetsOf(audio,16000);
  const dist=(t,arr)=>{let b=1e9;for(const x of arr){const d=Math.abs(x-t);if(d<b)b=d}return b};
  const ds=[],de=[];
  raw.words.forEach(w=>{ds.push(dist(w.t,ons));de.push(dist(w.t+w.d,ends))});
  const stat=a=>{const b=a.slice().sort((x,y)=>x-y);return{n:b.length,median:+b[Math.floor(b.length/2)].toFixed(3),p90:+b[Math.floor(b.length*0.9)].toFixed(3),max:+b[b.length-1].toFixed(3)}};
  /* نسبة الكلمة اللي جوه صمت: بنقيس كل كلمة على مقاطع الكلام المكتشفة،
     والمطلوب إنها تبقى قريبة من صفر. ده المقياس الصحيح لنهاية الكلمة. */
  const vv=vad({sampleRate:16000,length:audio.length,duration:audio.length/16000,numberOfChannels:1,getChannelData:()=>audio});
  const fr=[];
  raw.words.forEach(w=>{
   const a=w.t,b=w.t+w.d;
   let inside=0;
   vv.segs.forEach(sg=>{inside+=Math.max(0,Math.min(b,sg.end)-Math.max(a,sg.start))});
   fr.push((b-a)>0?1-inside/(b-a):0);
  });
  const silenceFrac=stat(fr);
  return {words:raw.words.length,start:stat(ds),end:stat(de),silenceFrac};
 }

 /* ===== 4) الخطوط العربية ===== */
 const AR_FONTS=[
  ["Cairo Black","كايرو بلاك (الافتراضي)"],["Cairo","كايرو"],["Tajawal","تجوال"],["Lalezar","لاليزار"],
  ["Almarai","المراعي"],["Amiri","أميري"],["Changa","تشانجا"],["El Messiri","المسيري"],
  ["Reem Kufi","ريم كوفي"],["Noto Kufi Arabic","نوتو كوفي"],["Noto Naskh Arabic","نوتو نسخ"],
  ["Noto Sans Arabic","نوتو سانس"],["Alexandria","إسكندرية"],["Baloo Bhaijaan 2","بالو"],
  ["Readex Pro","ريدكس"],["Aref Ruqaa","عارف رقعة"],["Rakkas","رقّاص"],["Jomhuria","جمهورية"],
  ["Lemonada","ليمونادة"],["Kufam","كوفام"],["Marhey","مرحّي"],["Blaka","بلاكا"]
 ];
 function fontReady(fam){
  try{return document.fonts.check('900 40px "'+fam+'"')||document.fonts.check('400 40px "'+fam+'"')}catch(e){return false}
 }
 async function loadFont(fam){
  try{await document.fonts.load('900 40px "'+fam+'"');await document.fonts.load('700 40px "'+fam+'"');await document.fonts.load('400 40px "'+fam+'"')}catch(e){}
  return fontReady(fam);
 }
 function customFonts(){
  const set=new Set(AR_FONTS.map(x=>x[0]));
  return ((S&&S.fonts)||[]).filter(f=>!set.has(f));
 }
 /* حد التخزين: الخط اللي أكبر من كده بيتسجّل مرجع بس (اسمه) ومش بيتحمل بايتس،
    عشان المشروع مايكبرش. ٧٠٠ كيلو بايت بايتس = حوالي ٩٣٠ كيلو base64. */
 const FONT_MAX_ONE=700*1024, FONT_MAX_ALL=1500*1024;
 function b64Of(buf){
  const u8=new Uint8Array(buf);let bin="";
  for(let i=0;i<u8.length;i+=0x8000)bin+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));
  return btoa(bin);
 }
 function u8Of(b64){
  const bin=atob(b64),u8=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
  return u8.buffer;
 }
 function fontList(){
  const st=S.capStyle||{};
  if(!Array.isArray(st.fonts))st.fonts=[];
  return st.fonts;
 }
 async function embedFont(nm,buf){
  const st=style();
  const list=fontList();
  const used=list.reduce((a,f)=>a+(f.b64?f.b64.length:0),0);
  const b64=buf.byteLength<=FONT_MAX_ONE&&used+buf.byteLength*1.34<=FONT_MAX_ALL?b64Of(buf):null;
  const rec={family:nm,bytes:buf.byteLength,embedded:!!b64};
  if(b64)rec.b64=b64;
  const i=list.findIndex(f=>f.family===nm);
  if(i>=0)list[i]=rec;else list.push(rec);
  S.capStyle=Object.assign({},st,{fonts:list});
  try{S.dirty=true}catch(e){}
  return rec;
 }
 async function restoreFonts(){
  let list=[];
  try{list=fontList()}catch(e){return 0}
  let n=0;
  for(const f of list){
   if(!f||!f.family)continue;
   if(fontReady(f.family))continue;
   if(!f.b64)continue;
   try{
    const ff=new FontFace(f.family,u8Of(f.b64));await ff.load();document.fonts.add(ff);
    try{if(!S.fonts.includes(f.family))S.fonts.push(f.family)}catch(e){}
    n++;
   }catch(e){}
  }
  return n;
 }
 async function uploadFont(file){
  const nm=String(file.name||"خط").replace(/\.\w+$/,"");
  const buf=await file.arrayBuffer();
  const ff=new FontFace(nm,buf);await ff.load();document.fonts.add(ff);
  try{if(!S.fonts.includes(nm))S.fonts.push(nm)}catch(e){}
  const rec=await embedFont(nm,buf);
  try{toast(rec.embedded?("الخط "+nm+" اتحفظ جوه المشروع ("+Math.round(rec.bytes/1024)+" كيلو)"):("الخط "+nm+" كبير ("+Math.round(rec.bytes/1024)+" كيلو) فاتحفظ كمرجع بس"))}catch(e){}
  return nm;
 }
 /* بعد فتح أي مشروع: نرجّع خطوطه */
 function hookFontRestore(){
  const PS=window.PS;
  if(!PS||PS.__csFonts)return false;
  PS.__csFonts=1;
  const openRec=PS.openRec;
  if(typeof openRec==="function"){
   PS.openRec=async function(){
    const r=await openRec.apply(this,arguments);
    try{const n=await restoreFonts();if(n)try{insp();req()}catch(e){}}catch(e){}
    return r;
   };
  }
  return true;
 }

 /* ===== الواجهة ===== */
 let ov=null, cvP=null, playT=0, playing=false, lastAna=null, lastSrc=null, lastAudio=null;
 const $=s=>document.querySelector(s);
 function el(tag,css,html){const e=document.createElement(tag);if(css)e.style.cssText=css;if(html!==undefined)e.innerHTML=html;return e}
 function css(){
  if(document.getElementById("csCss"))return;
  const st=el("style","","");
  st.id="csCss";
  st.textContent=`
  #csOv{position:fixed;inset:0;z-index:9600;background:#000b;display:flex;align-items:center;justify-content:center;padding:10px;direction:rtl}
  #csBox{width:min(1060px,97vw);height:min(780px,93vh);display:flex;flex-direction:column;background:linear-gradient(165deg,#1b2130,#10141c);border:1px solid #ffffff22;border-radius:18px;box-shadow:0 24px 70px #000d;overflow:hidden;color:#e8eefc;font:600 13px/1.5 Cairo,Tajawal,sans-serif}
  #csHead{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #ffffff17;background:#151b26}
  #csHead b{font-size:15px}
  #csHead .sub{font-size:11.5px;color:#93a3c4}
  #csBody{flex:1;display:grid;grid-template-columns:1fr 440px;gap:0;min-height:0}
  #csLeft{display:flex;flex-direction:column;gap:8px;padding:10px;border-inline-start:1px solid #ffffff12;overflow:auto}
  #csRight{display:flex;flex-direction:column;gap:8px;padding:10px;overflow:auto}
  #csPvWrap{background:#0b0f16;border:1px solid #ffffff1a;border-radius:14px;padding:8px;display:flex;flex-direction:column;gap:8px}
  #csPv{width:100%;height:auto;border-radius:10px;display:block;background:#000}
  .csSec{background:#161d29;border:1px solid #ffffff14;border-radius:14px;padding:8px 10px}
  .csSec>h4{margin:0 0 8px;font-size:13px;color:#cfe0ff;display:flex;align-items:center;gap:6px}
  .csSec>h4 i{font-style:normal;background:#24406b;color:#bcd8ff;border-radius:7px;padding:1px 7px;font-size:11px}
  .csRow{display:flex;gap:7px;align-items:center;margin:4px 0;flex-wrap:nowrap;min-width:0}
  .csRow>label{flex:0 0 96px;font-size:12px;color:#9fb3d0}
  .csRow>input[type=range]{flex:1 1 auto;min-width:60px}
  .csRow>input[type=checkbox]{flex:0 0 auto;width:16px;height:16px;margin:0}
  .csRow>input[type=color]{width:38px;height:26px;padding:0;border:1px solid #ffffff2a;border-radius:6px;background:#0b0f16}
  .csRow>input[type=number]{width:64px;padding:3px 6px;background:#0b0f16;border:1px solid #ffffff26;border-radius:6px;color:#e8eefc}
  .csRow>select{flex:1;padding:4px 6px;background:#0b0f16;border:1px solid #ffffff26;border-radius:6px;color:#e8eefc;font-family:inherit}
  .csVal{font-size:11px;color:#8fa4c4;min-width:38px;text-align:center}
  .csBtn{background:#22304a;border:1px solid #ffffff26;color:#dbe7ff;border-radius:9px;padding:6px 11px;cursor:pointer;font-family:inherit;font-weight:700;font-size:12px}
  .csBtn:hover{border-color:#4f8cff}
  .csBtn.pri{background:linear-gradient(180deg,#3f7bf6,#2f5fd0);border-color:#4f8cff;color:#fff}
  .csBtn.go{background:linear-gradient(180deg,#43d685,#2aa866);border-color:#2aa866;color:#06240f}
  .csBtn:disabled{opacity:.45;cursor:default}
  #csTxt{width:100%;min-height:96px;resize:vertical;background:#0b0f16;border:1px solid #ffffff26;border-radius:10px;color:#e8eefc;padding:8px;font:600 13px/1.7 Cairo,Tajawal,sans-serif}
  #csInfo{font-size:11.5px;color:#8fa4c4}
  #csAna{font-size:11.5px;color:#9fd8b4;min-height:16px;line-height:1.6}
  .csFontGrid{display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:190px;overflow:auto;padding:2px}
  .csFont{text-align:right;padding:6px 8px;border-radius:9px;border:1px solid #ffffff1a;background:#0f141d;color:#e8eefc;cursor:pointer;font-size:15px;line-height:1.6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .csFont.on{border-color:#4ade80;background:#0b2a1c}
  .csFont small{display:block;font-size:10px;color:#8fa4c4;font-family:Cairo,sans-serif}
  .csNote{font-size:11px;color:#8b9bb8;line-height:1.7;margin-top:6px}
  `;
  document.head.appendChild(st);
 }
 function previewHeight(){const w=400;return Math.round(w*((S.h||1080)/(S.w||1920)))}
 function scaledStyle(){
  const st=style(), k=previewHeight()/(S.h||1080);
  const o=Object.assign({},st);
  o.size=Math.max(8,st.size*k);
  return o;
 }
 function sampleText(){const t=$("#csSample");return (t&&t.value.trim())||"افتكاسات بتقدم لك الكابشن كلمة كلمة"}
 function drawPreview(){
  if(!cvP)return;
  const g=cvP.getContext("2d"),W=cvP.width,H=cvP.height;
  g.clearRect(0,0,W,H);
  /* خلفية معاينة محايدة: مربعات خفيفة عشان الشفافية تبان */
  g.fillStyle="#12161f";g.fillRect(0,0,W,H);
  g.strokeStyle="#1b2230";g.lineWidth=1;
  for(let x=0;x<W;x+=24){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
  for(let y=0;y<H;y+=24){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  const st=scaledStyle();
  const pg=(pages(sampleText(),st.maxWords)[0])||sampleText();
  const dur=Math.max(1.6,playT||0);
  const wordsArr=spread(pg,0,dur).map(w=>({s:w.s,t:w.t,d:w.d}));
  const clip={type:"text",text:pg,cap:true,start:0,dur:dur,words:wordsArr,
   p:{font:st.font,size:st.size,col:st.col,al:st.al,lh:st.lh,weight:st.weight,it:!!st.it,anim:st.anim,animD:st.animD,cm:st.cm,
      pill:st.pillOn?st.pill:null,shc:st.shc,shb:st.shb,shy:st.shy,shx:st.shx,stroke:st.stroke||undefined,sw:st.sw}};
  try{drawText(g,clip,Math.max(0.001,playT||dur),W,H,(st.x??.5)*W,(st.y??.86)*H)}
  catch(e){g.fillStyle="#f88";g.font="14px sans-serif";g.fillText("معاينة مش جاهزة: "+e.message,10,20)}
 }
 function playPreview(){
  if(playing)return;
  const dur=2.6;playing=true;const t0=performance.now();
  const tick=()=>{
   if(!playing)return;
   playT=Math.min(dur,(performance.now()-t0)/1000*1.0);
   drawPreview();
   if(playT>=dur){playing=false;playT=dur;drawPreview();const b=$("#csPlay");if(b)b.textContent="▶ معاينة كلمة كلمة";return}
   requestAnimationFrame(tick);
  };
  const b=$("#csPlay");if(b)b.textContent="⏸ بيشتغل…";
  requestAnimationFrame(tick);
 }
 /* التطبيق عنده numwheel بتحوّل أي range لمربع رقم + شريط، فبنخفي الرقم اللي حطناه
    عشان مايبقاش فيه رقمين لنفس الحاجة. */
 function dedupeVals(){
  try{
   document.querySelectorAll('#csBox .csRow').forEach(r=>{
    const box=r.querySelector('.nw-box'),val=r.querySelector('.csVal');
    if(box&&val)val.style.display='none';
    else if(val)val.style.display='';
   });
  }catch(e){}
 }
 function refreshAll(){
  /* بعد أي تغيير: المعاينة + لوحة الخصائص + الفريم */
  drawPreview();dedupeVals();
  try{insp();buildTL();req()}catch(e){}
 }
 function syncControls(){
  const st=style();
  const set=(id,v)=>{const e=$(id);if(e)e.value=v};
  set("#csSize",st.size);set("#csSizeV",Math.round(st.size));
  set("#csCol",st.col);
  set("#csShc",st.shc);set("#csShb",st.shb);set("#csShbV",(+st.shb).toFixed(2));
  set("#csShy",st.shy);set("#csShyV",(+st.shy).toFixed(2));
  set("#csStroke",st.stroke||"#000000");set("#csSw",st.sw);set("#csSwV",(+st.sw).toFixed(2));
  set("#csY",st.y);set("#csYV",Math.round(st.y*100)+"%");
  set("#csAl",st.al);set("#csAnim",st.anim);set("#csMax",st.maxWords);
  const pc=splitA(st.pill||"#000000b3");
  set("#csPillOn",null);const po=$("#csPillOn");if(po)po.checked=!!st.pillOn;
  set("#csPillCol",pc.hex);set("#csPillA",Math.round(pc.a*100));set("#csPillAV",Math.round(pc.a*100)+"%");
  const fsel=$("#csFont");if(fsel)fsel.value=st.font;
  document.querySelectorAll(".csFont").forEach(b=>b.classList.toggle("on",b.dataset.f===st.font));
  const ta=$("#csTxt");if(ta)updateInfo();
 }
 function updateInfo(){
  const t=($("#csTxt")||{}).value||"";
  const w=words(t).length,pg=pages(t,style().maxWords).length;
  const e=$("#csInfo");if(e)e.textContent=t.trim()?(pg+" سطر كابشن · "+w+" كلمة"):"الصق نص أو استورد SRT/VTT";
 }

 function fontOptions(){
  const st=style();
  const list=AR_FONTS.slice();
  customFonts().forEach(f=>list.push([f,f]));
  if(!list.some(x=>x[0]===st.font))list.unshift([st.font,st.font]);
  return list.map(([f,l])=>`<option value="${f}"${f===st.font?" selected":""} style="font-family:'${f}'">${l===f?f:l+" · "+f}</option>`).join("");
 }
 function open(){
  css();
  if(ov){ov.style.display="flex";syncControls();drawPreview();return}
  const st=style();
  ov=el("div","","");
  ov.id="csOv";
  ov.innerHTML=`
  <div id="csBox">
   <div id="csHead">
    <b>🎬 استوديو الكابشن والنصوص</b>
    <span class="sub" id="csProj"></span>
    <span style="flex:1"></span>
    <button class="csBtn" id="csSrt">⬆ صدّر SRT</button>
    <button class="csBtn" id="csX">إغلاق</button>
   </div>
   <div id="csBody">
    <div id="csRight">
     <div id="csPvWrap">
      <canvas id="csPv"></canvas>
      <div class="csRow" style="margin:0">
       <input id="csSample" value="افتكاسات بتقدم لك الكابشن كلمة كلمة" style="flex:1;padding:5px 8px;background:#0b0f16;border:1px solid #ffffff26;border-radius:8px;color:#e8eefc;font-family:inherit">
       <button class="csBtn" id="csPlay">▶ معاينة كلمة كلمة</button>
      </div>
     </div>
     <div class="csSec">
      <h4><i>1</i> ستايل الكابشن للمشروع</h4>
      <div class="csRow"><button class="csBtn pri" id="csApplyAll">طبّق على كل الكابشنات</button><button class="csBtn" id="csApplySel">طبّق على المحدد</button></div>
      <div class="csRow"><label>الخط</label><select id="csFont">${fontOptions()}</select></div>
      <div class="csRow"><label>الحجم</label><input type="range" id="csSize" min="24" max="180" step="1"><span class="csVal" id="csSizeV"></span></div>
      <div class="csRow"><label>اللون</label><input type="color" id="csCol"></div>
      <div class="csRow"><label>الخلفية</label><input type="checkbox" id="csPillOn"><input type="color" id="csPillCol"></div>
      <div class="csRow"><label>شفافية الخلفية</label><input type="range" id="csPillA" min="0" max="100" step="1"><span class="csVal" id="csPillAV"></span></div>
      <div class="csRow"><label>الظل</label><input type="color" id="csShc"><input type="range" id="csShb" min="0" max="0.6" step="0.01"><span class="csVal" id="csShbV"></span></div>
      <div class="csRow"><label>نزول الظل</label><input type="range" id="csShy" min="-0.1" max="0.3" step="0.01"><span class="csVal" id="csShyV"></span></div>
      <div class="csRow"><label>الحد الخارجي</label><input type="color" id="csStroke"><input type="range" id="csSw" min="0" max="0.4" step="0.01"><span class="csVal" id="csSwV"></span></div>
      <div class="csRow"><label>المكان</label><input type="range" id="csY" min="0" max="1" step="0.01"><span class="csVal" id="csYV"></span><select id="csAl" style="flex:0 0 84px"><option value="c">في النص</option><option value="r">يمين</option><option value="l">شمال</option></select></div>
      <div class="csRow"><label>الحركة</label><select id="csAnim"></select></div>
      <div class="csRow"><label>أقصى كلمات</label><select id="csMax" style="flex:0 0 90px"><option value="2">2</option><option value="3">3</option><option value="4">4</option></select></div>
      <div class="csNote">الستايل ده بيتحفظ مع المشروع، وأي كابشن جديد بياخده تلقائيًا.</div>
     </div>
    </div>
    <div id="csLeft">
     <div class="csSec">
      <h4><i>2</i> نص وتوقيت</h4>
      <textarea id="csTxt" placeholder="الصق نص أو SRT/VTT هنا. النص العادي بيتقسم بالجمل، وSRT بيتقرأ بتوقيتاته."></textarea>
      <div class="csRow" id="csInfo"></div>
      <div class="csRow">
       <button class="csBtn go" id="csGoCursor">وزّع من المؤشر</button>
       <button class="csBtn go" id="csGoAudio">وزّع على الصوت المحدد</button>
      </div>
      <div class="csRow">
       <button class="csBtn" id="csImport">⬇ استيراد SRT / VTT</button>
       <button class="csBtn" id="csShorten">قصّر الأسطر لأربع كلمات</button>
       <input type="file" id="csFile" accept=".srt,.vtt,.txt,text/plain" style="display:none">
      </div>
      <div class="csNote">الكلمة بتظهر في ميعادها، ومفيش نص بيظهر قبل ما يتقال. الحد ٤ كلمات على الشاشة. لو لزقت SRT/VTT بيتقرأ بتوقيتاته هو، مش بتوزيع بالنص.</div>
     </div>
     <div class="csSec">
      <h4><i>3</i> توقيت تلقائي من الصوت</h4>
      <div class="csRow"><label>المصدر</label><span id="csSrc" style="font-size:11.5px;color:#9fb3d0">اختار كليب صوت في التايم لاين، أو ارفع ملف</span></div>
      <div class="csRow">
       <button class="csBtn go" id="csAlign">🎯 حاذي كلمة بكلمة</button>
       <button class="csBtn" id="csAuto" disabled>⚡ توزيع سريع</button>
      </div>
      <div class="csRow">
       <button class="csBtn" id="csAna">🎧 حلّل الصوت</button>
       <button class="csBtn" id="csAnaFile">ارفع صوت</button>
       <input type="file" id="csAudio" accept="audio/*,video/*" style="display:none">
      </div>
      <div id="csAnaOut"></div>
      <div class="csNote">التحليل بيلاقي مقاطع الكلام والسكتات ويوزّع الكلمات عليها بنسبة طول الكلمة. مش محاذاة صوتية دقيقة لكل حرف: ممكن تفرق عُشر ثانية جوه المقطع. للدقة الكاملة استخدم «🎙 تفريغ الصوت» في الشريط العلوي.</div>
     </div>
     <div class="csSec">
      <h4><i>4</i> خطوط عربية جاهزة</h4>
      <div class="csFontGrid" id="csFonts"></div>
      <div class="csRow"><button class="csBtn" id="csFontUp">⬆ حمّل خط من جهازك</button><input type="file" id="csFontFile" accept=".ttf,.otf,.woff,.woff2" style="display:none"></div>
      <div class="csNote">الخطوط المحمّلة بتفضل للجلسة الحالية. لو عايزها مع كل مشروع حطّها في فولدر خطوط الجهاز.</div>
     </div>
    </div>
   </div>
  </div>`;
  document.body.appendChild(ov);
  /* المعاينة */
  cvP=$("#csPv");
  cvP.width=400;cvP.height=previewHeight();
  try{const sc=sel();if(sc&&isCap(sc)){const sm=$("#csSample");if(sm)sm.value=sc.text}}catch(e){}
  const pj=$("#csProj");
  try{pj.textContent=(window.PS&&PS.cur&&PS.cur.name)?("المشروع: "+PS.cur.name):"مشروع غير محفوظ بعد"}
  catch(e){}
  /* قايمة الحركة */
  const an=$("#csAnim");
  an.innerHTML=Object.keys(window.TANIM||{}).map(k=>`<option value="${k}">${k}</option>`).join("");
  /* شبكة الخطوط */
  const grid=$("#csFonts");
  const paintFonts=()=>{
   grid.innerHTML="";
   AR_FONTS.concat(customFonts().map(f=>[f,"محمّل من جهازك"])).forEach(([f,l])=>{
    const b=el("button","","");
    b.className="csFont";b.dataset.f=f;
    b.style.fontFamily="'"+f+"',sans-serif";
    b.innerHTML=`<span>${f}</span><small>${l}</small>`;
    if(f===style().font)b.classList.add("on");
    b.onclick=async()=>{
     await loadFont(f);
     const hasSel=!!(sel()&&isCap(sel()));
     setStyle({font:f},{apply:hasSel?"sel":undefined});
     syncControls();refreshAll();
     toast("الخط: "+f);
    };
    grid.appendChild(b);
   });
   /* تحميل مسبق لشكل كل خط في الشبكة */
   AR_FONTS.forEach(([f])=>loadFont(f));
  };
  paintFonts();
  syncControls();
  drawPreview();
  setTimeout(dedupeVals,150);setTimeout(dedupeVals,700);
  /* ===== ربط الأحداث ===== */
  const on=(id,ev,fn)=>{const e=$(id);if(e)e[ev]=fn};
  on("#csX","onclick",()=>{ov.style.display="none"});
  ov.onclick=e=>{if(e.target===ov)ov.style.display="none"};
  on("#csPlay","onclick",playPreview);
  on("#csSample","oninput",()=>{playT=2.6;drawPreview()});
  const num=(id,key,conv,view)=>{
   const e=$(id);if(!e)return;
   e.oninput=()=>{
    const v=conv?conv(e.value):e.value;
    setStyle({[key]:v});
    const t=$(view);
    if(t)t.textContent=(key==="y")?Math.round(style().y*100)+"%":(Number.isInteger(+v)?(+v):(+v).toFixed(2));
    drawPreview();
   };
  };
  num("#csSize","size",v=>clampN(v,24,180),"#csSizeV");
  num("#csY","y",v=>clampN(v,0,1),"#csYV");
  num("#csShb","shb",v=>clampN(v,0,.6),"#csShbV");
  num("#csShy","shy",v=>clampN(v,-.1,.3),"#csShyV");
  num("#csSw","sw",v=>clampN(v,0,.4),"#csSwV");
  on("#csCol","oninput",e=>{setStyle({col:e.target.value});drawPreview()});
  on("#csShc","oninput",e=>{setStyle({shc:e.target.value});drawPreview()});
  on("#csStroke","oninput",e=>{setStyle({stroke:e.target.value});drawPreview()});
  on("#csPillOn","onchange",e=>{setStyle({pillOn:e.target.checked});drawPreview()});
  on("#csPillCol","oninput",e=>{setStyle({pill:hexA(e.target.value,splitA(style().pill).a)});drawPreview()});
  on("#csPillA","oninput",e=>{setStyle({pill:hexA(splitA(style().pill).hex,clampN(e.target.value,0,100)/100)});syncControls();drawPreview()});
  on("#csFont","onchange",async e=>{await loadFont(e.target.value);setStyle({font:e.target.value});syncControls();refreshAll()});
  on("#csAl","onchange",e=>{setStyle({al:e.target.value});drawPreview()});
  on("#csAnim","onchange",e=>{setStyle({anim:e.target.value});playPreview()});
  on("#csMax","onchange",e=>{setStyle({maxWords:clampN(e.target.value,1,4)});syncControls();updateInfo();drawPreview()});
  on("#csApplyAll","onclick",()=>{const n=applyTo(clipList("all"));toast(n?("اتطبق على "+n+" كابشن"):"مفيش كابشنات في المشروع");refreshAll()});
  on("#csApplySel","onclick",()=>{const n=applyTo(clipList("sel"));toast(n?("اتطبق على "+n+" كابشن"):"اختار كابشن من التايم لاين الأول");refreshAll()});
  on("#csTxt","oninput",updateInfo);
  on("#csSrt","onclick",()=>{try{window.SRTX&&SRTX.exportNow?SRTX.exportNow():toast("التصدير مش جاهز")}catch(e){toast("فشل التصدير")}});
  on("#csShorten","onclick",()=>{const n=enforceMaxWords("all");toast(n?("اتقسمت "+n+" سطر"):"كل الأسطر ٤ كلمات أو أقل");refreshAll()});
  on("#csImport","onclick",()=>$("#csFile").click());
  on("#csFile","onchange",async e=>{
   const f=e.target.files&&e.target.files[0];if(!f)return;
   try{
    const txt=await f.text();
    const pr=parseSubs(txt);
    const r=importSubs(txt,{});
    /* بعد الاستيراد بنعرض نص الكابشنات نفسه (من غير التوقيتات) عشان يفضل قابل للتعديل */
    $("#csTxt").value=(pr.cues.length?pr.cues.map(c=>c.text).join(" "):norm(txt)).slice(0,6000);
    updateInfo();
    toast("اتقرأ "+f.name+" · "+r.added+" كابشن");
    refreshAll();
   }catch(x){toast("فشل الاستيراد: "+x.message)}
   e.target.value="";
  });
  /* لو اللي في الصندوق SRT/VTT، التوقيتات هي اللي بتحكم — مش توزيع بالنص.
     نفس المسار اللي بيستورده من ملف، بس من غير ما تحتاج تحفظ ملف الأول. */
  const pasteSubs=(t,sub)=>{
   const r=importSubs(t,{});
   try{ $("#csTxt").value=sub.cues.map(c=>c.text).join(" ").slice(0,6000) }catch(e){}
   try{ refreshAll() }catch(e){}
   toast("اتقرأ كـ"+(sub.format==="vtt"?"VTT":"SRT")+": "+r.added+" كابشن بتوقيتاتها");
  };
  on("#csGoCursor","onclick",()=>{
   const t=$("#csTxt").value;if(!t.trim())return toast("الصق نص الأول");
   const sub=parseSubs(t);
   if(/-->/.test(t)&&sub.cues.length)return pasteSubs(t,sub);
   const w=words(t).length, span=Math.max(2,w/2.6);
   const list=distributeText(t,+S.t||0,(+S.t||0)+span);
   addClips(list,{});
  });
  on("#csGoAudio","onclick",()=>{
   const t=$("#csTxt").value;if(!t.trim())return toast("الصق نص الأول");
   const sub=parseSubs(t);
   if(/-->/.test(t)&&sub.cues.length)return pasteSubs(t,sub);
   const c=sel();
   if(!c||c.type!=="audio")return toast("اختار كليب صوت في التايم لاين");
   const list=distributeText(t,c.start,c.start+c.dur);
   addClips(list,{});
  });
  /* تحليل الصوت */
  const setSrc=(txt)=>{const e=$("#csSrc");if(e)e.textContent=txt};
  const showAna=(a,src)=>{
   lastAna=a;lastSrc=src;
   const out=$("#csAnaOut");
   if(out)out.innerHTML=`<div id="csAna" style="color:#9fd8b4">لقيت <b>${a.segs.length}</b> مقطع كلام · إجمالي الكلام <b>${a.speech.toFixed(1)}</b> ث من <b>${a.dur.toFixed(1)}</b> ث</div>`;
   const b=$("#csAuto");if(b)b.disabled=!a.segs.length;
   if(src)setSrc(src);
  };
  const analyzeBuf=async(buf,offset,label)=>{
   const a=vad(buf);
   a.offset=offset||0;
   showAna(a,label);
   return a;
  };
  const pickAudioClip=()=>{
   const c=sel();
   if(c&&c.type==="audio"&&c.buf){lastAudio={buf:c.buf,offset:c.start,label:"كليب: "+(c.name||"صوت")};return lastAudio}
   return lastAudio;
  };
  on("#csAna","onclick",async()=>{
   const src=pickAudioClip();
   if(src&&src.buf){
    try{await analyzeBuf(src.buf,src.offset,src.label+(src.offset?" من "+src.offset.toFixed(2)+" ث":""))}
    catch(e){toast("فشل التحليل: "+e.message)}
   }else toast("اختار كليب صوت في التايم لاين، أو ارفع ملف بالزرار اللي جنبه");
  });
  /* المحاذاة الحقيقية كلمة بكلمة */
  on("#csAlign","onclick",async()=>{
   const txt=$("#csTxt").value;
   if(!txt.trim())return toast("الصق نص الأول");
   const src=pickAudioClip();
   if(!src||!src.buf)return toast("اختار كليب صوت في التايم لاين أو ارفع ملف");
   const st=$("#csAnaOut");
   const setSt=(m)=>{if(st)st.innerHTML='<div id="csAna" style="color:#9fd8b4">'+m+'</div>'};
   const btn=$("#csAlign");if(btn)btn.disabled=true;
   try{
    setSt("بحاذي الكلام على الصوت… (أول مرة بيحمّل الموديل)");
    const r=await alignTextToAudio(txt,src.buf,{offset:src.offset,onStatus:setSt});
    const list=clipsFromWordTimes(txt,r.words,style().maxWords);
    addClips(list,{quiet:true});
    setSt("اتحاذت <b>"+r.words.length+"</b> كلمة على الصوت في <b>"+(r.ms/1000).toFixed(1)+"</b> ث · طلعت <b>"+list.length+"</b> سطر كابشن");
    toast("اتحاذت "+r.words.length+" كلمة · "+list.length+" سطر");
   }catch(e){
    setSt("المحاذاة مش متاحة هنا: "+e.message+" — استخدم «توزيع سريع»");
    toast("المحاذاة مش متاحة: "+e.message);
   }finally{if(btn)btn.disabled=false}
  });
  on("#csAnaFile","onclick",()=>$("#csAudio").click());
  on("#csAudio","onchange",async e=>{
   const f=e.target.files&&e.target.files[0];if(!f)return;
   try{
    const AC=(typeof window.ac==="function")?window.ac():new AudioContext();
    const buf=await AC.decodeAudioData(await f.arrayBuffer());
    lastAudio={buf,offset:0,label:"ملف: "+f.name};
    await analyzeBuf(buf,0,"ملف: "+f.name);
   }catch(x){toast("مش قادر أقرا الصوت: "+x.message)}
   e.target.value="";
  });
  on("#csAuto","onclick",()=>{
   const t=$("#csTxt").value;
   if(!t.trim())return toast("الصق نص الأول");
   if(!lastAna)return toast("حلّل الصوت الأول");
   try{
    const list=autoTime(t,{analysis:lastAna,offset:lastAna.offset||0});
    addClips(list,{});
   }catch(x){toast("فشل التوزيع: "+x.message)}
  });
  on("#csFontUp","onclick",()=>$("#csFontFile").click());
  on("#csFontFile","onchange",async e=>{
   const f=e.target.files&&e.target.files[0];if(!f)return;
   try{
    const nm=await uploadFont(f);
    setStyle({font:nm});
    paintFonts();syncControls();refreshAll();
    toast("اتحمّل الخط: "+nm);
   }catch(x){toast("الخط مش مقروء: "+x.message)}
   e.target.value="";
  });
 }

 /* ===== الربط مع التطبيق ===== */
 function card(){
  /* زرار كبير في تاب «ترجمة» */
  try{
   const g=document.getElementById("grid");
   if(!g||g.querySelector("#csCard"))return;
   const d=document.createElement("div");
   d.id="csCard";d.className="it";d.style.gridColumn="1/-1";d.style.cursor="default";
   /* الشبكة بتقصّ الكارت على ارتفاع صف واحد (.it فيها overflow:hidden)، فالزرار كان
      بيطلع برّه الكارت وضغطته بتضيع. بنحرّر الارتفاع والقص. */
   d.style.overflow="visible";d.style.height="auto";d.style.minHeight="104px";d.style.alignSelf="start";
   d.innerHTML='<div style="padding:10px;text-align:center"><button id="csOpen" onclick="try{CAPSTUDIO.open()}catch(e){}" style="width:100%;padding:10px;border-radius:12px;border:1px solid #4f8cff;background:linear-gradient(135deg,#2563eb,#0ea5e9);color:#fff;font:800 13px Cairo,sans-serif;cursor:pointer">🎬 استوديو الكابشن</button>'
    +'<div style="color:#8b9ecc;font-size:11px;line-height:1.7;margin-top:6px">ستايل لكل مشروع · توقيت كلمة كلمة · SRT و VTT · خطوط عربية · توقيت من الصوت</div></div>';
   g.insertBefore(d,g.firstChild);
   /* لو أي حاجة تانية أعادت بناء الشبكة الزر بيفضل شغال بالإنلاين + التفويض تحت */
  }catch(e){}
 }
 function hookGrid(){
  try{
   if(typeof window.buildGrid!=="function"||window.buildGrid.__cs)return;
   const old=window.buildGrid;
   const nf=function(){old.apply(this,arguments);try{if(typeof tab!=="undefined"&&tab==="cap")card()}catch(e){}};
   nf.__cs=1;window.buildGrid=nf;
  }catch(e){}
 }
 function mountTop(){
  /* زرار في الشريط العلوي جنب زرار الكابشن القديم، بأيقونة بس عشان الشريط مضغوط */
  try{
   const top=document.getElementById("top");
   if(!top||document.getElementById("bCapSt"))return;
   const b=document.createElement("button");
   b.id="bCapSt";b.textContent="🎬";b.title="استوديو الكابشن والنصوص (Ctrl+Shift+K)";
   b.style.cssText="background:linear-gradient(135deg,#7c3aed,#2563eb);color:#fff;border:0;border-radius:9px;padding:4px 9px;font-weight:800;cursor:pointer";
   b.onclick=open;
   const ref=document.getElementById("bCap");
   if(ref&&ref.parentNode===top)top.insertBefore(b,ref);else top.appendChild(b);
  }catch(e){}
 }
 function init(){hookFontRestore();hookGrid();mountTop();if(typeof tab!=="undefined"&&tab==="cap")card()}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else setTimeout(init,300);
 setTimeout(init,1600);
 document.addEventListener("click",function(e){
  try{const t=e.target&&e.target.closest?e.target.closest("#csOpen"):null;if(t){open()}}catch(err){}
 },true);
 /* الضغطة المبلوعة: بعد استيراد فيديو كبير بتطلع طبقة تحميل فوق كارت الاستوديو،
    فالضغطة بتروح عليها والكارت مايفتحش. بنمسك الضغطة من المستند (capture) وبنعتبر
    أي ضغط+رفع جوه مساحة الزرار ضغطة عليه، مهما كان فوقه إيه. */
 let _csPress=null;
 document.addEventListener("pointerdown",function(e){
  try{
   const c=document.getElementById("csOpen")||document.getElementById("csCard");
   if(!c){_csPress=null;return}
   const r=c.getBoundingClientRect();
   const inside=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
   _csPress=inside?{x:e.clientX,y:e.clientY,t:Date.now()}:null;
  }catch(err){_csPress=null}
 },true);
 document.addEventListener("pointerup",function(e){
  try{
   const p=_csPress;_csPress=null;
   if(!p)return;
   if(Math.abs(e.clientX-p.x)<14&&Math.abs(e.clientY-p.y)<14&&(Date.now()-p.t)<900)open();
  }catch(err){}
 },true);
 addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.shiftKey&&String(e.key).toLowerCase()==="k"){e.preventDefault();open()}
 });

 window.CAPSTUDIO={open,style,setStyle,restoreFonts,embedFont,fontList,fontReady,applyTo,clipList,pages,sentences,words,spread,distributeText,makeClip,
  parseSubs,importSubs,vad,alignPages,autoTime,alignTextToAudio,alignWordsModel,measureAlignment,offsetsOf,snapToSilence,snapStarts,onsetsOf,envOf,refineOnsets,clipsFromWordTimes,ctcAlign,enforceMaxWords,uploadFont,loadFont,hexA,splitA,AR_FONTS,
  version:1};
})();
