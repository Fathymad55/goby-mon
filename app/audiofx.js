/* ==========================================================
   audiofx.js — ٢٠ معالج صوت (Web Audio API + DSP على العينات)
   كل المعالجة بتتحسب offline مرة واحدة على بافر الكليب، والنتيجة
   واحدة في المعاينة وفي التصدير (نفس البافر).
   المعالجات: EQ ثلاثي، High-pass، Low-pass، Gate، Compressor،
   Limiter، De-esser، Normalize، Reverb، Echo، Drive، Width،
   Mono، DC block، Fade in، Fade out، Trim silence، Gain.
   ========================================================== */
const FXKEYS=["low","mid","high","hp","lp","gate","comp","lim","deess","norm","rev","echo","drive","width","mono","dc","fin","fout","trim","gain"];
const FXDEF={low:0,mid:0,high:0,hp:0,lp:0,gate:0,comp:0,lim:0,deess:0,norm:0,rev:0,echo:0,drive:0,width:1,mono:0,dc:0,fin:0,fout:0,trim:0,gain:0};
function fxNorm(fx){const o={};for(const k of FXKEYS)o[k]=fx&&fx[k]!==undefined?fx[k]:FXDEF[k];return o}
function fxHas(fx){
 if(!fx)return false;
 const d=fxNorm(fx);
 return FXKEYS.some(k=>k==="width"?Math.abs(d.width-1)>1e-3:!!d[k]);
}
function fxCount(fx){const d=fxNorm(fx);return FXKEYS.filter(k=>k==="width"?Math.abs(d.width-1)>1e-3:!!d[k]).length}
let _afxW=null,_afxSeq=0;const _afxPend=new Map();
function afxWorker(){
 if(_afxW)return _afxW;
 try{
  _afxW=new Worker("afxworker.js");
  _afxW.onmessage=e=>{const p=_afxPend.get(e.data.id);if(p){_afxPend.delete(e.data.id);p(e.data)}};
  _afxW.onerror=()=>{_afxW=null};
 }catch(e){_afxW=null}
 return _afxW;
}
function fxImpulse(oc,sec){const len=Math.max(1,Math.floor(oc.sampleRate*sec)),b=oc.createBuffer(2,len,oc.sampleRate);
 for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++){const t=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-t,2.6)}}return b}
function fxCurve(k){const n=1024,c=new Float32Array(n),d=1+k*24;for(let i=0;i<n;i++){const x=i*2/n-1;c[i]=Math.tanh(x*d)/Math.tanh(d)}return c}

/* ---- ١) السلسلة العقدية: الفلاتر والضغط والتأخير ---- */
function fxRender(buf,fx){
 return new Promise((res,rej)=>{try{
  const d=fxNorm(fx);
  const oc=new OfflineAudioContext(buf.numberOfChannels||2,buf.length,buf.sampleRate);
  const src=oc.createBufferSource();src.buffer=buf;
  let node=src;
  const put=(n)=>{node.connect(n);node=n;return n};
  if(d.gain){const g=oc.createGain();g.gain.value=Math.pow(10,d.gain/20);put(g)}
  /* Q هنا بالديسيبل في Web Audio: 0 dB = Butterworth من غير أي رنين.
    كان .7 dB فبيدّي رفعة صغيرة عند تردد القطع، ودي اللي كانت بتخلي RMS يعلى بدل ما ينزل. */
  if(d.hp>0){const f=oc.createBiquadFilter();f.type="highpass";f.frequency.value=Math.max(20,d.hp);f.Q.value=0;put(f)}
  if(d.low||d.mid||d.high){
   const lo=oc.createBiquadFilter();lo.type="lowshelf";lo.frequency.value=200;lo.gain.value=d.low||0;put(lo);
   const mid=oc.createBiquadFilter();mid.type="peaking";mid.frequency.value=1200;mid.Q.value=1;mid.gain.value=d.mid||0;put(mid);
   const hi=oc.createBiquadFilter();hi.type="highshelf";hi.frequency.value=4500;hi.gain.value=d.high||0;put(hi);
  }
  if(d.lp>0){const f=oc.createBiquadFilter();f.type="lowpass";f.frequency.value=Math.max(20,Math.min(20000,d.lp));f.Q.value=0;put(f)}
  if(d.deess>0){const f=oc.createBiquadFilter();f.type="highshelf";f.frequency.value=6200;f.gain.value=-d.deess*14;put(f)}
  if(d.drive>0){const ws=oc.createWaveShaper();ws.curve=fxCurve(d.drive);ws.oversample="2x";put(ws)}
  if(d.comp>0){const cp=oc.createDynamicsCompressor();
   cp.threshold.value=-10-d.comp*30;cp.ratio.value=1+d.comp*11;cp.knee.value=12;cp.attack.value=.006;cp.release.value=.2;put(cp)}
  if(d.echo>0){const dry=oc.createGain();dry.gain.value=1;node.connect(dry);
   const dl=oc.createDelay(2);dl.delayTime.value=.22;
   const fb=oc.createGain();fb.gain.value=.18+d.echo*.5;
   const wet=oc.createGain();wet.gain.value=d.echo*.55;
   node.connect(dl);dl.connect(fb);fb.connect(dl);dl.connect(wet);
   const mix=oc.createGain();dry.connect(mix);wet.connect(mix);node=mix}
  /* صدى حقيقي: ConvolverNode بيفتح بـimpulse بيتبني من fxImpulse (ضجيج
     بيتلاشى أُسّيًا). قبل كده كان شبكة تأخير (٣ تأخيرات + تغذية راجعة) —
     بتدّي تكرار مسموع مش صدى. القوة بتطول الذيل وبترفع المبلول. */
  if(d.rev>0){const w=Math.min(1,d.rev);
   const dry=oc.createGain();dry.gain.value=1-w*.35;
   const wet=oc.createGain();wet.gain.value=w*1.8;
   const pre=oc.createDelay(1);pre.delayTime.value=.02;
   const cv=oc.createConvolver();cv.normalize=true;
   cv.buffer=fxImpulse(oc,.55+w*1.8);
   node.connect(dry);dry.connect(oc.destination);
   node.connect(pre);pre.connect(cv);cv.connect(wet);wet.connect(oc.destination);
  }else{node.connect(oc.destination)}
  src.start(0);
  oc.startRendering().then(async b=>{
   try{
    const f=fxNorm(fx);
    /* مرحلة الأمان بتحتاج تمر على العينات دايمًا، حتى لو المستخدم مختارش معالج عيّنات */
    const needSample=true;
    const w=afxWorker();
    if(!w){res(fxDsp(b,f));return}
    /* معالجة العينات في worker: الـmain thread بيفضل مستجيب */
    const chans=[];for(let c=0;c<b.numberOfChannels;c++)chans.push(b.getChannelData(c).slice().buffer);
    const r=await new Promise((ok,no)=>{
     const id=++_afxSeq;_afxPend.set(id,ok);
     setTimeout(()=>{if(_afxPend.has(id)){_afxPend.delete(id);no(new Error("worker timeout"))}},4000);
     w.postMessage({id,chans,len:b.length,sr:b.sampleRate,fx:f},chans);
    });
    const out=new AudioBuffer({numberOfChannels:b.numberOfChannels,length:r.len,sampleRate:b.sampleRate});
    for(let c=0;c<b.numberOfChannels;c++){
     const src=new Float32Array(r.chans[c]);
     out.getChannelData(c).set(src.subarray(r.off,r.off+r.len));
    }
    res(out);
   }catch(e){try{res(fxDsp(b,fxNorm(fx)))}catch(_e){res(b)}}
  }).catch(rej);
 }catch(e){rej(e)}});
}

/* ---- ٢) معالجة على العينات: Gate، Normalize، Width، Mono، DC، Limiter، Fades، Trim ---- */
/* ليمتر ذروة حقيقي: السقف = -٣dBFS × قيمة الليمتر. بيحسب احتياج كل عيّنة من أعلى قيمة
   في القناتين، بياخد أقل احتياج في نافذة lookahead عشان يفتح ويقفل بنعومة، وبعدين بيطبّق
   مكسب نازل فورًا وطالع ببطء — فالذروة الخارجة مضمونة تحت السقف، مش تقدير بالـRMS. */
function fxLimit(chans,n,sr,amount,ceilDb){
 const th=ceilDb==null?Math.pow(10,-3*Math.max(.05,Math.min(1,amount))/20):Math.pow(10,ceilDb/20);
 const ch=chans.length,look=Math.max(1,Math.floor(sr*.003)),rel=Math.exp(-1/(sr*.08));
 const req=new Float32Array(n);
 for(let i=0;i<n;i++){let p=0;for(let c=0;c<ch;c++){const a=Math.abs(chans[c][i]);if(a>p)p=a}
  req[i]=p>th?th/p:1}
 const m=new Float32Array(n),dq=new Int32Array(n+1);let h=0,t=0;
 for(let i=n-1;i>=0;i--){
  if(h===t){h=0;t=0}
  while(h<t&&dq[h]>i+look)h++;
  while(t>h&&req[dq[t-1]]>=req[i])t--;
  dq[t++]=i;m[i]=req[dq[h]];
 }
 let g=1;
 for(let i=0;i<n;i++){
  if(m[i]<g)g=m[i];else g=rel*g+(1-rel)*m[i];
  for(let c=0;c<ch;c++)chans[c][i]*=g;
 }
}
/* لو الذروة عدّت السقف، نمرّرها على نفس الليمتر بسقف −0.1 dBFS؛ ولو تحت السقف مفيش أي لمس. */
function fxSafety(chans,n,sr,ceilDb){
 const th=Math.pow(10,(ceilDb==null?-0.1:ceilDb)/20);
 let pk=0;for(let c=0;c<chans.length;c++){const d=chans[c];for(let i=0;i<n;i++){const a=Math.abs(d[i]);if(a>pk)pk=a}}
 if(pk<=th)return false;
 fxLimit(chans,n,sr,1,ceilDb==null?-0.1:ceilDb);
 return true;
}
function fxDsp(b,fx){
 const ch=b.numberOfChannels,n=b.length;
 const data=[];for(let c=0;c<ch;c++)data.push(b.getChannelData(c));
 // DC block (high-pass 20Hz على العينات)
 if(fx.dc){for(let c=0;c<ch;c++){const d=data[c];let px=0,py=0;const R=.995;
  for(let i=0;i<n;i++){const x=d[i];const y=x-px+R*py;px=x;py=y;d[i]=y}}}
 // Gate
 if(fx.gate>0){const th=Math.pow(10,-(70-fx.gate*60)/20);
  for(let c=0;c<ch;c++){const d=data[c];let env=0;const atk=Math.exp(-1/(b.sampleRate*.002)),rel=Math.exp(-1/(b.sampleRate*.08));
   for(let i=0;i<n;i++){const a=Math.abs(d[i]);env=a>env?atk*env+(1-atk)*a:rel*env+(1-rel)*a;const g=env<th?0:1;d[i]*=g}}}
 // Normalize (peak إلى -1 dBFS)
 if(fx.norm){let pk=0;for(let c=0;c<ch;c++){const d=data[c];for(let i=0;i<n;i++){const a=Math.abs(d[i]);if(a>pk)pk=a}}
  if(pk>1e-6){const g=.891/pk;for(let c=0;c<ch;c++){const d=data[c];for(let i=0;i<n;i++)d[i]*=g}}}
 // Mono
 if(fx.mono&&ch>1){const d0=data[0],d1=data[1];for(let i=0;i<n;i++){const m=(d0[i]+d1[i])*.5;d0[i]=m;d1[i]=m}
  for(let c=2;c<ch;c++){const d=data[c],s=data[0];for(let i=0;i<n;i++)d[i]=s[i]}}
 // Stereo width (mid/side)
 if(ch>1&&Math.abs(fx.width-1)>1e-3){const w=Math.max(0,Math.min(2,fx.width));
  const L=data[0],R=data[1];
  for(let i=0;i<n;i++){const m=(L[i]+R[i])*.5,s=(L[i]-R[i])*.5*w;L[i]=m+s;R[i]=m-s}}
 // Limiter (آخر مرحلة قبل الفيدات: بيضمن إن الذروة المصدَّرة تحت السقف)
 if(fx.lim>0)fxLimit(data,n,b.sampleRate,fx.lim);
 /* مرحلة أمان: من غير ليمتر من المستخدم، أي معالج بيرفع المستوى (تشبّع، EQ، ضغط)
    مايقدرش يطلّع الملف مقصوص — الذروة الخارجة ≤ −0.1 dBFS. */
 else fxSafety(data,n,b.sampleRate);
 /* Fades: التلاشي بيتطبق على حدود الكليب (fadeG) مش على بافر الملف كله.
    لو اتطبق هنا كان بيحصل في آخر الملف الأصلي (١٣١ ثانية مثلاً) ومالوش أي أثر
    في أول ٦ ثواني — ده اللي كان بيخلي مفتاح التلاشي يبان ميت. */
 // Trim silence (سيب 40ms حواف)
 let out=b;
 if(fx.trim){
  const thr=Math.pow(10,-45/20);let a=0,z=n-1;
  const test=i=>{for(let c=0;c<ch;c++)if(Math.abs(data[c][i])>thr)return true;return false};
  while(a<n&&!test(a))a++;while(z>a&&!test(z))z--;
  if(z>a){const pad=Math.floor(b.sampleRate*.04);a=Math.max(0,a-pad);z=Math.min(n-1,z+pad);
   const len=z-a+1;const nb=new AudioBuffer({numberOfChannels:ch,length:len,sampleRate:b.sampleRate});
   for(let c=0;c<ch;c++)nb.getChannelData(c).set(data[c].subarray(a,z+1));
   out=nb}
 }
 return out;
}

async function fxApply(c,quiet){
 if(!c)return null;
 /* لوحة المؤثرات فيها «تلاشي داخلي/خارجي» — بنوصلهم على مسار التلاشي بتاع الكليب نفسه
    (p.fi/p.fo) عشان يبقى في مسار واحد بس، ويشتغلوا في المعاينة والتصدير بنفس الشكل. */
 try{const f=c.p&&c.p.fx;if(f){if("fin" in f){c.p.fi=Math.max(0,+f.fin||0)}if("fout" in f){c.p.fo=Math.max(0,+f.fout||0)}}}catch(e){}if(c.type!=="audio"&&c._abuf0===undefined)c._abuf0=c.abuf||null;
 const buf=c.type==="audio"?bufferOf(c):c._abuf0;
 if(!buf)return null;
 if(!fxHas(c.p.fx)){delete c._fxbuf;c._fxkey=null;if(c.type!=="audio"&&c._abuf0)c.abuf=c._abuf0;req();return null}
 const key=JSON.stringify(fxNorm(c.p.fx));
 if(c._fxkey===key&&c._fxbuf)return c._fxbuf;
 try{
  const out=await fxRender(buf,c.p.fx);
  c._fxbuf=out;c._fxkey=key;
  if(c.type!=="audio")c.abuf=out;
  req();
  if(!quiet)toast("اتطبّق "+fxCount(c.p.fx)+" معالج");
  return out;
 }catch(e){if(!quiet)toast("فشلت معالجة الصوت: "+e.message);return null}
}
// المعاينة والتصدير يستخدموا نفس البافر المعالج
const _bufferOf0=bufferOf;
bufferOf=function(c){if(c&&c._fxbuf&&c._fxkey===JSON.stringify(fxNorm(c.p&&c.p.fx)))return c._fxbuf;return _bufferOf0(c)};
if(window.renderAudioOffline){
 const _rao=renderAudioOffline;
 renderAudioOffline=async function(dur,sr,off){
  for(const c of S.clips){if(c.p&&c.p.fx&&fxHas(c.p.fx)&&!c._fxbuf){try{await fxApply(c,true)}catch(e){}}}
  return _rao.apply(this,arguments);
 };
}

/* ---- ٣) لوحة الصوت: ٢٠ معالج في مجموعات ---- */
const FXUI=[
 ["تسوية",[["gain","مكسب",-24,12,1,"db"],["norm","تطبيع الذروة",0,1,.05,"pct"],["lim","ليمتر",0,1,1,"pct"]]],
 ["فلاتر",[["hp","قطع المنخفض (Hz)",0,400,10,"hz"],["low","EQ منخفض",-12,12,1,"db"],["mid","EQ متوسط",-12,12,1,"db"],["high","EQ عالي",-12,12,1,"db"],["lp","قطع العالي (Hz)",0,20000,100,"hz"]]],
 ["ديناميك",[["gate","بوابة ضجيج",0,1,.05,"pct"],["comp","ضغط",0,1,.05,"pct"],["deess","إزالة صفير",0,1,.05,"pct"]]],
 ["مكان",[["rev","صدى",0,1,.05,"pct"],["echo","إيكو",0,1,.05,"pct"],["width","اتساع ستيريو",0,2,.05,"x"],["mono","مونو",0,1,1,"pct"]]],
 ["نهاية",[["fin","تلاشي داخلي (ث)",0,3,.1,"sec"],["fout","تلاشي خارجي (ث)",0,3,.1,"sec"],["trim","قص الصمت",0,1,1,"pct"],["dc","إزالة DC",0,1,1,"pct"],["drive","تشبّع",0,1,.05,"pct"]]]
];
const FXFMT=(k,v,u)=>u==="db"?v+" dB":u==="hz"?(v>0?v+" Hz":"مقفول"):u==="sec"?v.toFixed(1)+" ث":u==="x"?v.toFixed(2)+"×":Math.round(v*100)+"%";
function fxCard(c){
 const fx=fxNorm(c.p.fx);
 const rows=FXUI.map(([g,items])=>`<div class="ds-grp"><b>${g}</b>${items.map(([k,lab,mi,ma,st,u])=>
  `<label class="ds-lab">${lab} <span class="ds-slv" id="fxv_${k}">${FXFMT(k,fx[k],u)}</span></label>
   <input type="range" id="fx_${k}" data-k="${k}" data-u="${u}" min="${mi}" max="${ma}" step="${st}" value="${fx[k]}">`).join("")}</div>`).join("");
 return DS.card({ic:IG("sliders",14),title:"أدوات الصوت — ٢٠ معالج",badge:fxHas(fx)?(fxCount(fx)+" شغّال"):"مفيش",
  sub:"المعالجة بتتحسب مرة واحدة على الكليب وبتتطبق في المعاينة والتصدير بنفس البافر.",
  body:rows+`<div class="ds-row" style="margin-top:10px"><button class="ds-btn" id="fxGo">تطبيق</button><button class="ds-btn gh" id="fxClr">مسح</button><button class="ds-btn gh" id="fxAuto">مستوى تلقائي</button></div>
   <p class="ds-note" id="fxMsg">${fxHas(fx)?fxCount(fx)+" معالج متطبّق على الكليب ده":"مفيش معالجة"}</p>`});
}
/* ضبط المستوى التلقائي: بيقيس جهارة الكليب (LUFS) ويكتب p.vol اللي يوصلها للهدف.
   بيغيّر رقم الكليب نفسه، فالمعاينة والتصدير بياخدوا نفس القيمة بالظبط. */
function gmAutoLevel(c,target){
 if(!c||!c.p)return null;
 target=target==null?-16:target;
 const buf=(typeof bufferOf==="function")?(bufferOf(c)||c.buf):(c.buf||null);
 if(!buf||typeof audLufs!=="function")return null;
 const m=audLufs(buf);
 if(!m||!isFinite(m.lufs))return null;
 /* البافر بيدخل الخلط من غير p.vol (الفوليوم بيتطبق في الميكسر)، فالمطلوب
    هو القيمة المطلقة اللي توصل البافر للهدف — مش ضربها في المستوى الحالي. */
 let next=Math.pow(10,(target-m.lufs)/20);
 next=Math.max(0,Math.min(2,next));
 c.p.vol=Math.round(next*1000)/1000;
 try{S.dirty=true}catch(e){}
 return {before:m.lufs,after:target,vol:c.p.vol,target:target};
}
try{window.gmAutoLevel=gmAutoLevel}catch(e){}
(window.INSP_AFTER=window.INSP_AFTER||[]).push(function(){
 const c=sel();if(!c||(c.type!=="audio"&&!(c.type==="media"&&c.abuf)))return;
 const el=document.getElementById("insp");if(!el||document.getElementById("fx_gain"))return;
 const wrap=document.createElement("div");wrap.innerHTML=fxCard(c);el.prepend(wrap.firstChild);
 const box=el.querySelector(".ds-card");
 /* القراءة مش كتابة: الكارت بيعرض fxNorm في fxCard، ومش من حقه يحط
    سلسلة معالجة كلها أصفار على الكليب لمجرد إن لوحة الخصائص اترسمت —
    ده كان بيسجّل خطوة تراجع وهمية بعد أي اختيار لكليب صوت. */
 const _fx0=fxNorm(c.p.fx);
 el.querySelectorAll(".ds-card input[type=range]").forEach(inp=>{
  inp.oninput=e=>{const k=e.target.dataset.k,u=e.target.dataset.u,v=+e.target.value;
   if(!c.p.fx)c.p.fx=_fx0;
   c.p.fx[k]=v;const lab=el.querySelector("#fxv_"+k);if(lab)lab.textContent=FXFMT(k,v,u);
   delete c._fxbuf;c._fxkey=null;
   /* من غير كده المعاينة تفضل على البافر الجاف لحد ما المستخدم يدوس «تطبيق» */
   clearTimeout(c._fxT);c._fxT=setTimeout(()=>{try{fxApply(c,true).then(()=>{try{req()}catch(e){}})}catch(e){}},350);};
 });
 el.querySelector("#fxGo").onclick=async()=>{
  const m=el.querySelector("#fxMsg");m.textContent="بحسب…";
  try{MODS.wake("tone")}catch(e){}
  const r=await fxApply(c);m.textContent=r?(fxCount(c.p.fx||_fx0)+" معالج متطبّق على المعاينة والتصدير"):"مفيش معالجة محددة";
  insp();req();
 };
 el.querySelector("#fxClr").onclick=()=>{c.p.fx=Object.assign({},FXDEF);delete c._fxbuf;c._fxkey=null;insp();req()};
 /* مستوى تلقائي: بيقيس جهارة الكليب (LUFS) ويظبط p.vol عشان يوصل لهدف.
    بيكتب رقم في الكليب نفسه، فالمعاينة والتصدير بياخدوا نفس القيمة. */
 const ab=el.querySelector("#fxAuto");
 if(ab)ab.onclick=()=>{
  const m=el.querySelector("#fxMsg");
  const r=gmAutoLevel(c,-16);
  if(!r){if(m)m.textContent="مفيش صوت في الكليب ده";return}
  try{toast("مستوى الكليب اتظبط تلقائيًا على "+r.target+" LUFS")}catch(e){}
  req();insp();
  /* insp() بيعيد بناء الكارت، فالرسالة بتتحط بعده */
  const m2=document.getElementById("fxMsg");
  if(m2)m2.textContent="المستوى اتظبط: "+r.before.toFixed(1)+" LUFS ← "+r.target+" LUFS (المستوى "+Math.round(r.vol*100)+"%)";
 };
});
if(window.MODS&&MODS.register){
 MODS.register("audiofx",{label:"أدوات الصوت",wake:()=>{},sleep:()=>{try{if(window.actx&&actx.state==="running")actx.suspend()}catch(e){}}});
}
window.FXKEYS=FXKEYS;window.FXDEF=FXDEF;window.fxNorm=fxNorm;window.fxCount=fxCount;
