/* pitch.js — تغيير طبقة الصوت (pitch) وتمديد الزمن (time-stretch) مستقلين عن بعض
   ومستقلين عن سرعة الكليب. الطريقة: WSOLA (تداخل وإضافة مع بحث عن أفضل تطابق)
   — كود أصلي، مفيش مكتبة زيادة. التطبيق على بافر الكليب مرة واحدة، فالنتيجة واحدة
   في المعاينة والتصدير، والإعداد بيتحفظ على الكليب (c.p.pitch / c.p.ts) وبيتعاد
   تطبيقه على الصوت الأصلي بعد فتح المشروع. */
(function(){
 if(window.PITCH)return;
 const N=2048,HS=N>>1,TOL=N>>2;

 function bufOf(c){try{return c.type==="audio"?c.buf:(c.abuf||c.buf)}catch(e){return null}}
 function setBuf(c,b){ if(c.type==="audio")c.buf=b; else c.abuf=b; if(c.rb)c.rb=null }

 function mono(src){
  const n=src.length,ch=src.numberOfChannels,out=new Float32Array(n);
  for(let c=0;c<ch;c++){const d=src.getChannelData(c);for(let i=0;i<n;i++)out[i]+=d[i]/ch}
  return out;
 }

 /* WSOLA: factor > 1 = الصوت يطول (أبطأ) بنفس الطبقة، factor < 1 = يقصر */
 function wsola(buf,factor){
  factor=Math.max(.25,Math.min(4,+factor||1));
  const sr=buf.sampleRate,ch=buf.numberOfChannels,n=buf.length;
  if(Math.abs(factor-1)<1e-6)return buf;
  const outLen=Math.max(1,Math.round(n*factor));
  const ref=mono(buf);
  const win=new Float32Array(N);
  for(let i=0;i<N;i++)win[i]=0.5-0.5*Math.cos(2*Math.PI*i/N);
  const Ha=Math.max(1,Math.round(HS/factor));
  const outCh=[];for(let c=0;c<ch;c++)outCh.push(new Float32Array(outLen));
  let prevTail=null,f=0;
  for(let s=0;s<outLen;s+=HS,f++){
   const p=Math.round(f*Ha);
   let best=0,bestScore=-1;
   if(prevTail){
    for(let d=-TOL;d<=TOL;d+=2){
     const q=p+d;if(q<0||q+N>ref.length)continue;
     let sc=0;
     for(let k=0;k<HS;k+=4)sc+=ref[q+k]*prevTail[k];
     if(sc>bestScore){bestScore=sc;best=d}
    }
   }
   const q=Math.max(0,Math.min(Math.max(0,ref.length-N),p+best));
   for(let c=0;c<ch;c++){
    const src=buf.getChannelData(c),dst=outCh[c];
    for(let k=0;k<N;k++){const idx=s+k;if(idx>=outLen)break;dst[idx]+=src[Math.min(n-1,q+k)]*win[k]}
   }
   prevTail=new Float32Array(HS);
   for(let k=0;k<HS;k++)prevTail[k]=ref[Math.min(n-1,q+HS+k)];
  }
  const out=new AudioBuffer({length:outLen,numberOfChannels:ch,sampleRate:sr});
  for(let c=0;c<ch;c++)out.copyToChannel(outCh[c],c);
  return out;
 }

 /* إعادة أخذ عينات بخطية: ratio > 1 = أسرع وأقصر (وبيرفع الطبقة) */
 function resample(buf,ratio){
  const n=Math.max(1,Math.round(buf.length/ratio));
  const out=new AudioBuffer({length:n,numberOfChannels:buf.numberOfChannels,sampleRate:buf.sampleRate});
  for(let c=0;c<buf.numberOfChannels;c++){
   const src=buf.getChannelData(c),dst=out.getChannelData(c);
   for(let i=0;i<n;i++){
    const x=i*ratio,i0=Math.floor(x),fr=x-i0,a=src[i0]||0,b=(i0+1<src.length)?src[i0+1]:a;
    dst[i]=a+(b-a)*fr;
   }
  }
  return out;
 }

 /* طبقة أعلى/أوطى بعدد أنصاف النغمات، والمدة زي ما هي: نطوّل بـf وبعدين نسرّع بـf */
 function shift(buf,semitones){
  const f=Math.pow(2,(+semitones||0)/12);
  if(Math.abs(f-1)<1e-6)return buf;
  return resample(wsola(buf,f),f);
 }
 /* المدة ×factor والطبقة زي ما هي */
 function stretch(buf,factor){ return wsola(buf,Math.max(.25,Math.min(4,+factor||1))) }

 /* الأصل اللي بنشتغل منه: أول بافر قبل أي معالجة طبقة/زمن */
 function base(c){
  if(!c._pitchBase){
   const b=bufOf(c);
   if(!b)return null;
   c._pitchBase=b;
  }
  return c._pitchBase;
 }

 function process(c){
  const b=base(c);
  if(!b)return {err:"مفيش صوت في العنصر ده"};
  const semi=+((c.p&&c.p.pitch)||0), ts=+((c.p&&c.p.ts)||1);
  let out=b;
  if(Math.abs(semi)>1e-6)out=shift(out,semi);
  if(Math.abs(ts-1)>1e-6)out=stretch(out,ts);
  setBuf(c,out);
  try{S.dirty=true}catch(e){}
  return {ok:true,semitones:semi,ts:ts,dur:out.duration,baseDur:b.duration};
 }

 function applyPitch(c,semitones){
  if(!c)return {err:"مفيش عنصر"};
  c.p=c.p||{};c.p.pitch=Math.max(-24,Math.min(24,+semitones||0));
  return process(c);
 }
 function applyStretch(c,factor){
  if(!c)return {err:"مفيش عنصر"};
  const f=Math.max(.25,Math.min(4,+factor||1));
  const b=base(c);if(!b)return {err:"مفيش صوت في العنصر ده"};
  c.p=c.p||{};c.p.ts=f;
  const r=process(c);
  /* المدة على التايم لاين بتتغير مع التمديد (نفس المحتوى بس أطول/أقصر) */
  if(r.ok){try{c.dur=Math.max(.05,b.duration*f)}catch(e){}}
  try{buildTL();req()}catch(e){}
  return r;
 }
 function reset(c){
  if(!c)return {err:"مفيش عنصر"};
  const b=base(c);
  if(b)setBuf(c,b);
  delete (c.p||{}).pitch;delete (c.p||{}).ts;c._pitchBase=null;
  try{S.dirty=true}catch(e){}
  return {ok:true};
 }

 /* بعد فتح المشروع: الملف بيتفك ترميز من جديد، فبنعيد تطبيق الإعدادات المحفوظة */
 async function reapplyAll(){
  if(typeof S==="undefined"||!S||!S.clips)return 0;
  let n=0;
  for(const c of S.clips){
   const semi=+((c.p&&c.p.pitch)||0), ts=+((c.p&&c.p.ts)||1);
   if((!semi&&Math.abs(ts-1)<1e-6)||c._pitchDone)continue;
   const b=bufOf(c);if(!b)continue;
   c._pitchBase=b;c._pitchDone=1;
   const r=process(c);
   if(r.ok)n++;
  }
  if(n){try{buildTL();req()}catch(e){}}
  return n;
 }

 window.PITCH={shift,stretch,wsola,resample,applyPitch,applyStretch,reset,reapplyAll};
})();
