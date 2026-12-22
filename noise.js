// ===== تقليل ضوضاء الصوت (Noise reduction) =====
// طرح طيفي (spectral subtraction) بكود أصلي: FFT راديکس-2 بتاعنا، نافذة Hann،
// تداخل 75% (hop = N/4)، تقدير بصمة الضوضاء من أهدأ الإطارات (أو من مقطع تحدده)،
// وبوابة ربح لكل بنّد مع تنعيم زمني/ترددي عشان «الموسيقى المعدنية» تقل.
// مفيش أي مكتبة خارجية.
(function(){
 if(window.NR)return;

 function makeFFT(n){
  const levels=Math.round(Math.log(n)/Math.LN2);
  const rev=new Uint32Array(n);
  for(let i=0;i<n;i++){let r=0;for(let b=0;b<levels;b++)r|=((i>>b)&1)<<(levels-1-b);rev[i]=r}
  const half=n>>1,cos=new Float32Array(half),sin=new Float32Array(half);
  for(let i=0;i<half;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=Math.sin(2*Math.PI*i/n)}
  return function(re,im,inv){
   for(let i=0;i<n;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
   for(let size=2;size<=n;size<<=1){
    const h=size>>1,step=n/size;
    for(let i=0;i<n;i+=size){
     for(let j=0,k=0;j<h; j++,k+=step){
      const c=cos[k],s=inv?sin[k]:-sin[k];
      const a=i+j,b=a+h;
      const tr=re[b]*c-im[b]*s, ti=re[b]*s+im[b]*c;
      re[b]=re[a]-tr; im[b]=im[a]-ti; re[a]+=tr; im[a]+=ti;
     }
    }
   }
   if(inv){for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}}
  }
 }

 const N=1024, HOP=256, BINS=(N>>1)+1;
 const WIN=(()=>{const w=new Float32Array(N);for(let i=0;i<N;i++)w[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);return w})();
 const FFT=makeFFT(N);

 // بصمة الضوضاء: متوسط المقدار لكل بنّد في أهدأ الإطارات
 function profileOf(data,sr,range){
  const nF=Math.max(1,Math.floor((data.length-N)/HOP)+1);
  const from=range?Math.max(0,Math.floor(range[0]*sr)):0;
  const to=range?Math.min(data.length,Math.ceil(range[1]*sr)):data.length;
  const re=new Float32Array(N),im=new Float32Array(N);
  const mags=[];const energy=new Float32Array(nF);
  for(let f=0;f<nF;f++){
   const off=f*HOP;if(off+N>data.length)break;
   if(off+N<from||off>to)continue;
   let e=0;
   for(let i=0;i<N;i++){re[i]=data[off+i]*WIN[i];im[i]=0;e+=re[i]*re[i]}
   energy[f]=e;
   FFT(re,im,false);
   const m=new Float32Array(BINS);
   for(let k=0;k<BINS;k++)m[k]=Math.sqrt(re[k]*re[k]+im[k]*im[k]);
   mags.push({f,m});
  }
  if(!mags.length)return null;
  const prof=new Float32Array(BINS);
  if(range){
   for(const it of mags)for(let k=0;k<BINS;k++)prof[k]+=it.m[k];
   for(let k=0;k<BINS;k++)prof[k]/=mags.length;
   return prof;
  }
  // أهدأ 20% من الإطارات = الضوضاء الخلفية
  const sorted=mags.slice().sort((a,b)=>energy[a.f]-energy[b.f]);
  const take=Math.max(1,Math.round(sorted.length*0.2));
  for(let i=0;i<take;i++)for(let k=0;k<BINS;k++)prof[k]+=sorted[i].m[k];
  for(let k=0;k<BINS;k++)prof[k]/=take;
  return prof;
 }

 // التنفيذ الفعلي على قناة واحدة
 function channel(data,prof,alpha,floorAmt,dst,acc){
  const nF=Math.max(1,Math.floor((data.length-N)/HOP)+1);
  const re=new Float32Array(N),im=new Float32Array(N);
  const gPrev=new Float32Array(BINS);
  for(let f=0;f<nF;f++){
   const off=f*HOP;if(off+N>data.length)break;
   for(let i=0;i<N;i++){re[i]=data[off+i]*WIN[i];im[i]=0}
   FFT(re,im,false);
   const g=new Float32Array(BINS);
   for(let k=0;k<BINS;k++){
    const m=Math.sqrt(re[k]*re[k]+im[k]*im[k]);
    let v=m>1e-9?Math.max(floorAmt,(m-alpha*prof[k])/m):floorAmt;
    if(v>1)v=1;
    // تنعيم ترددي (3 بنّدات)
    g[k]=v;
    gPrev[k]=0.55*gPrev[k]+0.45*v;   // تنعيم زمني: يقلل الموسيقى المعدنية
   }
   for(let k=1;k<BINS-1;k++){const sm=(gPrev[k-1]+2*gPrev[k]+gPrev[k+1])/4;g[k]=sm}
   g[0]=gPrev[0];g[BINS-1]=gPrev[BINS-1];
   for(let k=0;k<BINS;k++){
    re[k]*=g[k];im[k]*=g[k];
    if(k>0&&k<N-k){re[N-k]*=g[k];im[N-k]*=g[k]}
   }
   FFT(re,im,true);
   for(let i=0;i<N;i++){
    const p=off+i;if(p>=dst.length)break;
    dst[p]+=re[i]*WIN[i];
    acc[p]+=WIN[i]*WIN[i];
   }
  }
 }

 async function reduce(buf,opt,onProg){
  opt=opt||{};
  const amt=Math.max(0,Math.min(100,opt.amount===undefined?60:opt.amount));
  const alpha=1.0+(amt/100)*1.7;         // 1.0 → 2.7 قوة الطرح
  const floorAmt=0.20-(amt/100)*0.17;    // .20 → .03 أرضية الربح
  const out=new AudioBuffer({length:buf.length,numberOfChannels:buf.numberOfChannels,sampleRate:buf.sampleRate});
  const prof=opt.profile||profileOf(buf.getChannelData(0),buf.sampleRate,opt.range||null);
  if(!prof)return {err:"مفيش بيانات كفاية لتحليل الضوضاء"};
  const t0=(typeof performance!=="undefined"&&performance.now)?performance.now():Date.now();
  for(let ch=0;ch<buf.numberOfChannels;ch++){
   const dst=out.getChannelData(ch),acc=new Float32Array(buf.length);
   channel(buf.getChannelData(ch),prof,alpha,floorAmt,dst,acc);
   for(let i=0;i<dst.length;i++){const a=acc[i];dst[i]=a>1e-6?dst[i]/a:dst[i]}
   if(onProg)onProg((ch+1)/buf.numberOfChannels);
   await new Promise(r=>setTimeout(r,0));   // نسيب الواجهة تتنفس
  }
  const ms=((typeof performance!=="undefined"&&performance.now)?performance.now():Date.now())-t0;
  return {buf:out,ms:Math.round(ms),alpha:Math.round(alpha*100)/100,floor:Math.round(floorAmt*100)/100};
 }

 function bufFor(c){
  if(!c)return null;
  if(c.type==="audio")return (window.bufferOf?bufferOf(c):c.buf)||null;
  return c.abuf||c.buf||null;
 }

 // قياس بسيط: مستوى الضوضاء في أهدأ 20% مقابل أعلى 20% (RMS)
 function levels(b){
  if(!b)return null;
  const d=b.getChannelData(0),w=Math.max(1,Math.round(b.sampleRate*0.05));
  const arr=[];
  for(let i=0;i+w<=d.length;i+=w){let s=0;for(let j=0;j<w;j++)s+=d[i+j]*d[i+j];arr.push(Math.sqrt(s/w))}
  if(!arr.length)return null;
  arr.sort((a,b)=>a-b);
  const q=(p)=>arr[Math.min(arr.length-1,Math.floor(arr.length*p))];
  const db=x=>x>0?Math.round(20*Math.log10(x)*10)/10:-120;
  return {noiseDb:db(q(.2)),loudDb:db(q(.95))};
 }

 async function apply(c,opt){
  const b=bufFor(c);
  if(!b)return {err:"مفيش صوت في العنصر ده"};
  const before=levels(b);
  const r=await reduce(b,opt);
  if(r.err)return r;
  snap();
  if(c.type==="audio"){c.buf=r.buf;c.rb=null;c.p.nr=opt&&opt.amount!==undefined?opt.amount:60}
  else {c.abuf=r.buf;c.p.nr=opt&&opt.amount!==undefined?opt.amount:60}
  const after=levels(r.buf);
  return {ms:r.ms,alpha:r.alpha,floor:r.floor,before,after,restore:true};
}

 // بعد ما المشروع يفتح ويعمل ديكود للصوت، نعيد تطبيق التقليل على الكليبات اللي كانت متقفلة
 async function reapplyAll(){
  if(typeof S==="undefined"||!S||!S.clips)return 0;
  let n=0;
  for(const c of S.clips){
   const amt=c.p&&c.p.nr;
   if(!amt||c._nrDone)continue;
   const b=bufFor(c);if(!b)continue;
   c._nrDone=1;
   try{
    const r=await reduce(b,{amount:amt});
    if(r.err)continue;
    if(c.type==="audio"){c.buf=r.buf;c.rb=null}else{c.abuf=r.buf}
    n++;
   }catch(e){}
  }
  if(n){try{buildTL();req()}catch(e){}}
  return n;
 }

 /* سلسلة صوت كلام في خطوة واحدة: تقليل ضوضاء ← بوابة ضجيج ← تطبيع المستوى.
    بترجّع القياس قبل وبعد بالأرقام (مش «بصّ وانت شايف»)، والتراجع شغال لأن apply() بتعمل snap. */
 async function voiceChain(c,opt){
  opt=opt||{};
  const b0=bufFor(c); if(!b0)return {err:"مفيش صوت في العنصر ده"};
  const before=levels(b0);
  const r=await apply(c,{amount:opt.amount===undefined?60:opt.amount});
  if(r.err)return r;
  let gate=null,norm=null;
  try{if(window.AUDX&&AUDX.gate)gate=AUDX.gate(c,opt.gate===undefined?-50:opt.gate)}catch(e){}
  try{if(window.AUDX&&AUDX.normalize)norm=AUDX.normalize(c)}catch(e){}
  const after=levels(bufFor(c));
  try{req()}catch(e){}
  return {ok:true,ms:r.ms,before,after,gate,norm,
   drop:(before&&after)?Math.round((before.noiseDb-after.noiseDb)*10)/10:null};
 }

 window.NR={reduce,apply,levels,profileOf,reapplyAll,voiceChain};

 const _insp0=window.insp;
 window.insp=function(){
  _insp0();
  const el=document.getElementById("insp");if(!el||el.querySelector("#nrBox"))return;
  const c=(typeof sel==="function")?sel():null;
  if(!c||(c.type!=="audio"&&c.type!=="media"))return;
  if(!bufFor(c))return;
  el.insertAdjacentHTML("beforeend",'<div id="nrBox"><h3 style="margin-top:14px">'+IG('speaker',14)+' تقليل ضوضاء الصوت</h3><div class="ds-note">بيشيل الهسيس/الدوشة من صوت العنصر بطرح طيفي، من غير ما يغيّر الصورة. بيشتغل على الصوت المدمج في الفيديو كمان.</div><label>قوة التنقية <span id="nrAmtV">60</span></label><input type="range" id="nrAmt" min="0" max="100" step="5" value="60"><div class="row" style="margin-top:6px"><button id="nrGo">نقّي الصوت</button><button id="nrVoice" class="ds-btn">تنقية صوت كلام (سلسلة)</button><button id="nrChk" class="ds-btn">قِس الضوضاء</button></div><div id="nrOut" class="ds-note" style="margin-top:6px"></div></div>');
  const amtEl=document.getElementById("nrAmt"),amtV=document.getElementById("nrAmtV");
  if(amtEl)amtEl.oninput=()=>{amtV.textContent=amtEl.value};
  const out=document.getElementById("nrOut");
  const chk=document.getElementById("nrChk");
  if(chk)chk.onclick=()=>{
   const l=levels(bufFor(c));
   out.textContent=l?("الضوضاء الحالية ~"+l.noiseDb+" dB · أعلى مستوى ~"+l.loudDb+" dB (الفرق "+(Math.round((l.loudDb-l.noiseDb)*10)/10)+" dB)"):"مفيش صوت";
  };
  const vc=document.getElementById("nrVoice");
  if(vc)vc.onclick=async()=>{
   vc.disabled=true;out.textContent="بينقّي (ضوضاء + بوابة + مستوى)…";
   try{
    const r=await voiceChain(c,{amount:+amtEl.value});
    out.textContent=r.err?r.err:("تم في "+r.ms+"ms · الضوضاء "+(r.before?r.before.noiseDb:"?")+" → "+(r.after?r.after.noiseDb:"?")+" dB (نزلت "+r.drop+" dB) · أعلى مستوى "+(r.after?r.after.loudDb:"?")+" dB"+(r.norm&&r.norm.ok?(" · تطبيع "+r.norm.gainDb+" dB"):""));
    try{req()}catch(e){}
   }catch(e){out.textContent="فشل: "+e.message}
   vc.disabled=false;
  };
  const go=document.getElementById("nrGo");
  if(go)go.onclick=async()=>{
   go.disabled=true;out.textContent="جاري التنقية…";
   try{
    const r=await apply(c,{amount:+amtEl.value});
    if(r.err){out.textContent=r.err}
    else{
     out.textContent="اتنقّى في "+r.ms+"ms · الضوضاء "+(r.before?r.before.noiseDb:"?")+" → "+(r.after?r.after.noiseDb:"?")+" dB · الفرق "+(r.before&&r.after?Math.round((r.after.loudDb-r.after.noiseDb)*10)/10:"?")+" dB (Ctrl+Z للرجوع)";
     try{req()}catch(e){}
    }
   }catch(e){out.textContent="فشل: "+e.message}
   go.disabled=false;
  };
 };
})();
