/* st-bgcut.js — أداة «إزالة الخلفية» (MediaPipe Selfie Segmentation) — محلي بالكامل، مفيش شبكة.
   واجهة الأداة: زرار واحد + سلايدر شدة، والمتقدم (تنعيم/إيرود/لون بديل/عرض المات) جوه expander.
   النموذج: BGCUT = {init, render, maskFor, state} */
(function(){
 const ID="bgcut";
 const MP_DIR=(window.MP_BASE||"./vendor/mp/");
 /* المسار من عنوان الصفحة مش من عنوان السكربت — والأهم: فولدر الـwasm
    كان مكتوب 'vendor/mp/wasm' وهو مش موجود في الشحنة (الملفات جوه vendor/mp
    نفسها)، فالموديل ما كانش بيحمّل خالص. بنجرّب الاتنين. */
 const mpRoot=()=>{try{return new URL(MP_DIR,document.baseURI).href}catch(e){return MP_DIR}};
 const WASM_DIRS=()=>{const r=mpRoot().replace(/\/+$/,"");return [r,r+"/wasm"]};
 const DEF={w:1280,h:720,src:'',strength:0.6,matte:0,feather:1.5,erode:0,despill:1,bg:'',ready:0};
 let seg=null,loading=null,err=null,maskCache=null,maskKey='';

 /* ---- فيديو: ماسك مسبق الحساب في worker (بره الـmain thread) ---- */
 let vEl=null,vKey='',vMasks=null,vMeta=null,wk=null,wkReady=null,vCancel=false;
 const MASK_W=256,MASK_FPS=6;


 // Only repair a hole when its pixels do not look like the visible background.
 // Keep a conservative fallback for large regions on varied backgrounds.
 function repairHoles(mask,rgba,W,H){
  const seen=new Uint8Array(mask.length),q=new Int32Array(mask.length),bins=new Uint32Array(4096);
  let tail=0,head=0;
  const add=k=>{if(!seen[k]&&mask[k]<128){seen[k]=1;q[tail++]=k}};
  const grow=k=>{const x=k%W;if(x)add(k-1);if(x<W-1)add(k+1);if(k>=W)add(k-W);if(k<mask.length-W)add(k+W)};
  for(let x=0;x<W;x++){add(x);add((H-1)*W+x)}
  for(let y=0;y<H;y++){add(y*W);add(y*W+W-1)}
  while(head<tail)grow(q[head++]);
  const minCount=Math.max(4,Math.floor(tail/1800));
  for(let j=0;j<tail;j+=3){const k=q[j];if(mask[k]>16)continue;const p=k*4;
   bins[((rgba[p]>>4)<<8)|((rgba[p+1]>>4)<<4)|(rgba[p+2]>>4)]++}
  function looksLikeBg(k){
   const p=k*4,r=rgba[p]>>4,g=rgba[p+1]>>4,b=rgba[p+2]>>4;
   for(let rr=Math.max(0,r-1);rr<=Math.min(15,r+1);rr++)
    for(let gg=Math.max(0,g-1);gg<=Math.min(15,g+1);gg++)
     for(let bb=Math.max(0,b-1);bb<=Math.min(15,b+1);bb++)if(bins[(rr<<8)|(gg<<4)|bb]>=minCount)return true;
   return false;
  }
  let changed=0;
  for(let k=0;k<mask.length;k++){
   if(seen[k]||mask[k]>=128)continue;
   head=tail=0;add(k);while(head<tail)grow(q[head++]);
   if(tail>mask.length*.005)continue;
   // A real opening can contain a majority of mixed edge pixels when narrow.
   // A visible patch of exterior colour is sufficient evidence to preserve it.
   let matches=0;for(let j=0;j<tail;j++)if(looksLikeBg(q[j]))matches++;
   if(matches>=Math.min(4,Math.max(1,Math.ceil(tail*.20))))continue;
   for(let j=0;j<tail;j++)mask[q[j]]=255;
   changed+=tail;
  }
  return changed;
 }

 /* اتجاه قناة الثقة: بنقارن قيمتها جوه بكسلات «الشخص» في categoryMask
    بقيمتها برّه — مقارنة مزدوجة على نفس البكسلات، مش متوسطات (المتوسطات
    بتغش لما الشخص بياخد نص الكادر). ولو النتيجة مش واضحة بنرجع للكاتيجوري. */
 function polInv(a,cat){
  if(!a||!cat)return false;
  const u=cat.getAsUint8Array(),step=Math.max(1,Math.floor(a.length/20000));
  let sp=0,np=0,sb=0,nb=0;
  for(let k=0;k<a.length;k+=step){ if(u[k]){sp+=a[k];np++} else {sb+=a[k];nb++} }
  if(!np||!nb)return false;
  return (sp/np)<(sb/nb);
 }
 /* كتل صغيرة معزولة من «الشخص» (زي شرائح الكنبة على حد الكادر) بتتشال:
    المكوّن المتصل الأكبر بس هو اللي بيفضل لو الباقي أقل من حد نسبة الكادر. */
 function dropSmall(m,w,h,minFrac){
  const seen=new Uint8Array(w*h),q=new Int32Array(w*h);let best=0,bestN=0;const comps=[];
  for(let i=0;i<w*h;i++){
   if(!m[i]||seen[i])continue;
   let head=0,tail=0;q[tail++]=i;seen[i]=1;
   while(head<tail){const k=q[head++];const x=k%w;
    if(x>0&&m[k-1]&&!seen[k-1]){seen[k-1]=1;q[tail++]=k-1}
    if(x<w-1&&m[k+1]&&!seen[k+1]){seen[k+1]=1;q[tail++]=k+1}
    if(k>=w&&m[k-w]&&!seen[k-w]){seen[k-w]=1;q[tail++]=k-w}
    if(k<w*h-w&&m[k+w]&&!seen[k+w]){seen[k+w]=1;q[tail++]=k+w}}
   comps.push({n:tail,list:Array.from(q.subarray(0,tail))});
   if(tail>bestN){bestN=tail;best=comps.length-1}
  }
  const min=Math.max(24,Math.floor(w*h*minFrac));
  comps.forEach((c,idx)=>{if(idx===best||c.n>=min)return;for(const k of c.list)m[k]=0});
 }
 function wkBoot(){
  if(wkReady)return wkReady;
  wkReady=(async()=>{
   const txt=await (await fetch(new URL(MP_DIR+'vision_bundle.mjs',base()).href)).text();
   const code=`
    self.importScripts=function(u){try{const x=new XMLHttpRequest();x.open('GET',u,false);x.send();(0,eval)(x.responseText)}catch(e){self.postMessage({t:'err',where:'imp',m:String(e&&e.message||e)})}};
    ${repairHoles.toString()}
    ${dropSmall.toString()}
    ${polInv.toString()}
    let seg=null;
    self.onmessage=async(e)=>{const d=e.data||{};
     if(d.t==='init'){try{const b=URL.createObjectURL(new Blob([d.txt],{type:'text/javascript'}));const mod=await import(b);
      let last=null;
      for(const dir of (d.wasm||[])){
       try{
        const fs=await mod.FilesetResolver.forVisionTasks(dir);
        seg=await mod.ImageSegmenter.createFromOptions(fs,{baseOptions:{modelAssetPath:d.model,delegate:'CPU'},runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:true});
        last=null;break;
       }catch(e){last=e}
      }
      if(last)throw last;
      self.postMessage({t:'ready'})}catch(err){self.postMessage({t:'err',where:'init',m:String((err&&err.message)||err)})}return}
     if(d.t==='frame'){try{const oc=new OffscreenCanvas(d.bmp.width,d.bmp.height);const g=oc.getContext('2d',{willReadFrequently:!!d.fill});g.drawImage(d.bmp,0,0);d.bmp.close();
      const r=seg.segment(oc);const c=r.confidenceMasks&&r.confidenceMasks[0];const a=c?c.getAsFloat32Array():null;
      /* الحقيقة هي categoryMask (غير صفر = الشخص، متأكد بالقياس على الصور).
         قناة الثقة كانت بتطلع احتمال الخلفية في الموديل ده، فاستخدامها مباشرة
         كان بيقلب القناع. بنستخدمها بس لو الكاتيجوري مش موجود. */
      let cp=null,cpw=0,cph=0;
      if(r.categoryMask){
       const u=r.categoryMask.getAsUint8Array();cp=new Uint8Array(u.length);
       for(let k=0;k<u.length;k++)cp[k]=u[k]?0:255;
       cpw=r.categoryMask.width;cph=r.categoryMask.height;
      }else if(a){cp=new Uint8Array(a.length);for(let k=0;k<a.length;k++){const v=a[k];cp[k]=v<=0?0:(v>=1?255:(v*255)|0)}  /* قناة الثقة = احتمال الشخص */
       cpw=c.width;cph=c.height}
      if(cp)dropSmall(cp,oc.width,oc.height,0.004);
      const changed=d.fill&&cp&&c&&c.width===oc.width&&c.height===oc.height?repairHoles(cp,g.getImageData(0,0,oc.width,oc.height).data,oc.width,oc.height):0;
      self.postMessage({t:'mask',i:d.i,changed,mw:cpw,mh:cph,w:c?c.width:0,h:c?c.height:0,m:cp?cp.buffer:null},cp?[cp.buffer]:[])}catch(err){self.postMessage({t:'err',where:'frame',m:String((err&&err.message)||err)})}return}
    };`;
   const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
   wk=new Worker(u,{type:'module'});
   const ready=new Promise(function(res,rej){const on=function(e){const d=e.data||{};if(d.t==='ready'){wk.removeEventListener('message',on);res()}else if(d.t==='err'){wk.removeEventListener('message',on);rej(new Error(d.where+': '+d.m))}};wk.addEventListener('message',on)});
   wk.postMessage({t:'init',txt:txt,wasm:WASM_DIRS().map(u=>new URL(u,base()).href),model:new URL(MP_DIR+'selfie_segmenter.tflite',base()).href});
   await ready;return wk;
  })();
  return wkReady;
 }
 function videoFor(src){
  if(vKey===src&&vEl)return vEl;
  if(vEl)vEl.pause();
  vKey=src;vMasks=null;vMeta=null;vSnapKey=-1;vSnap=null;
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.loop=true;v.preload='auto';v.src=src;
  vEl=v;try{v.play().catch(function(){})}catch(e){}
  return v;
 }
 let vAudio=null,vAudioKey='';
 async function audioTrack(p){
  const src=p&&p.vsrc;if(!src)return null;
  const dur=Math.max(.1,+(p&&p.dur)||0);
  if(vAudioKey===src&&vAudio)return trimAudio(vAudio,dur);
  const r=await fetch(src);const ab=await r.arrayBuffer();
  const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC();
  let buf=null;
  try{buf=await ac.decodeAudioData(ab)}catch(e){return null}finally{try{await ac.close()}catch(e){}}
  if(!buf||!buf.length)return null;
  vAudioKey=src;vAudio=buf;
  return trimAudio(buf,dur);
 }
 function trimAudio(buf,dur){
  if(!dur||!buf||buf.duration<=dur+0.05)return buf;
  const n=Math.max(1,Math.min(buf.length,Math.round(dur*buf.sampleRate)));
  const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const oc=new OAC(buf.numberOfChannels,n,buf.sampleRate);
  const out=oc.createBuffer(buf.numberOfChannels,n,buf.sampleRate);
  for(let c=0;c<buf.numberOfChannels;c++)out.getChannelData(c).set(buf.getChannelData(c).subarray(0,n));
  return out;
 }
 function seekTo(v,t){
  return new Promise(function(res){let d=false,tm=null;
   const fin=function(){if(d)return;d=true;try{v.removeEventListener('seeked',fin)}catch(e){}if(tm)clearTimeout(tm);res()};
   if(Math.abs(v.currentTime-t)<0.002)return fin();
   try{v.addEventListener('seeked',fin);v.currentTime=t}catch(e){return fin()}
   tm=setTimeout(fin,2500)});
 }
 function maskAt(t){
  if(!vMasks||!vMeta||!vMasks.length)return null;
  const i=Math.max(0,Math.min(vMasks.length-1,Math.round(Math.max(0,t)*vMeta.fps)));
  return vMasks[i]||null;
 }
 /* وقت الماسك نفسه: الماسك محسوب ٦ مرات في الثانية، فلازم الفيديو يتوقف
    على نفس اللحظة بالظبط. قبل كده كنا بنسيك الفيديو على وقت المؤشر والماسك
    على أقرب فريم ليه — فرق لحد ٨٣ مللي، والشخص بيمشي فيهم مسافة، فالفيديو
    كان بيبان منه شريط خلفية فاتح حوالين الجسم (هالة شبح). */
 /* لقطة الفيديو عند لحظة الماسك بالظبط. المعاينة بترسم من اللقطة مش من
    عنصر الفيديو اللي بيلعب، فالفريم والماسك دايمًا من نفس اللحظة. */
 let vSnap=null,vSnapKey=-1,vSnapJob=null;
 function maskIndex(t){
  if(!vMasks||!vMeta||!vMasks.length)return -1;
  return Math.max(0,Math.min(vMasks.length-1,Math.round(Math.max(0,t)*vMeta.fps)));
 }
 async function ensureSnap(v,i,prime){
  if(i<0||v!==vEl||vSnapKey===i)return;
  if(vSnapJob){
   if(!prime)return;
   await vSnapJob;
   if(v!==vEl||vSnapKey===i)return;
   return ensureSnap(v,i,true);
  }
  const mt=Math.min((v.duration||1)-0.001,i/(vMeta?.fps||6));
  vSnapJob=(async()=>{
   v.pause();await seekTo(v,mt);
   if(v!==vEl||v.seeking||v.readyState<2||Math.abs(v.currentTime-mt)>.03)return;
   if(!vSnap)vSnap=document.createElement('canvas');
   const w=v.videoWidth,h=v.videoHeight;
   if(vSnap.width!==w)vSnap.width=w;if(vSnap.height!==h)vSnap.height=h;
   vSnap.getContext('2d').drawImage(v,0,0,w,h);vSnapKey=i;
  })();
  try{await vSnapJob}catch(e){}finally{vSnapJob=null}
  if(!prime&&v===vEl)try{window.STC?.refresh(ID)}catch(e){}
 }
 async function buildVideoMasks(v,onProg,shouldStop){
  // Use a separate, paused decoder. Preview and export may seek the visible video.
  const decoder=document.createElement('video');
  decoder.muted=true;decoder.playsInline=true;decoder.preload='auto';
  try{
   await new Promise(function(resolve,reject){
    const clean=()=>{clearTimeout(timer);decoder.onloadeddata=null;decoder.onerror=null};
    const timer=setTimeout(()=>{clean();reject(new Error('مهلة تحميل فيديو الماسك انتهت'))},10000);
    decoder.onloadeddata=()=>{clean();resolve()};
    decoder.onerror=()=>{clean();reject(new Error('مقدرتش أحمّل فيديو الماسك'))};
    decoder.src=v.currentSrc||v.src;
   });
   return await sampleMasks(decoder,onProg,shouldStop);
  }finally{decoder.removeAttribute('src');decoder.load()}
 }
 async function sampleMasks(v,onProg,shouldStop){
  const dur=isFinite(v.duration)?v.duration:0;if(!dur)throw new Error('مدة الفيديو لسه مش معروفة');
  const W=Math.min(MASK_W,Math.max(64,v.videoWidth||MASK_W));
  const H=Math.max(2,Math.round(W*((v.videoHeight||9)/(v.videoWidth||16))));
  const fps=Math.max(2,Math.min(MASK_FPS,Math.floor(240/Math.max(.5,dur))||2));
  const n=Math.max(1,Math.min(240,Math.round(dur*fps)));
  /* الفيديو لازم يكون واقف: لو بيلعب، السيك بيتم بس التشغيل بيكمّل، والفريم اللي
     بيترسم للموديل بيبقى متأخر عن وقت العيّنة — فالماسك بيطلع مزحول عن الفريم. */
  try{v.pause()}catch(e){}
  const w=await wkBoot();
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  const masks=new Array(n);let i=0,bad=0,filled=0,mw0=0,mh0=0;
  const doFill=fillOn;
  for(;i<n;i++){
   if(shouldStop&&shouldStop())throw new Error('__CANCEL__');
   const want=Math.min(dur-0.001,i/fps);
   await seekTo(v,want);
   if(v.seeking||v.readyState<2||Math.abs(v.currentTime-want)>0.03)throw new Error("فريم الفيديو مش جاهز");
   /* الفريم اللي بعد السيك ممكن يترسم فاضي (الفيديو لسه بيفكّ ترميز)، والموديل
      بيرجّع ماسك أصفار — فالخلفية تاكل الكادر كله. بنعيد الرسم والماسك لحد ٤ مرات
      لحد ما نلاقي ماسك فيه محتوى، وبنعدّ الفريمات اللي فشلت عشان نبلّغ المستخدم. */
   let m=null;
    for(let att=0;att<4;att++){
    g.drawImage(v,0,0,W,H);
    const bmp=await createImageBitmap(cv);
    m=await new Promise(function(res,rej){
     const on=function(e){const d=e.data||{};if(d.t==='mask'&&d.i===i){w.removeEventListener('message',on);res(d)}else if(d.t==='err'){w.removeEventListener('message',on);rej(new Error(d.m))}};
     w.addEventListener('message',on);w.postMessage({t:'frame',i:i,bmp:bmp,fill:doFill},[bmp]);
    });
    const arr=m&&m.m?new Uint8Array(m.m):null;
    let nz=0;if(arr)for(let k=0;k<arr.length;k+=7){if(arr[k]>8)nz++}
    if(m&&m.mw&&!mw0){mw0=m.mw;mh0=m.mh}
    if(arr&&nz*7>arr.length*0.01){masks[i]=arr;if(m.changed)filled++;break}
    masks[i]=arr||null;
    await new Promise(function(r){setTimeout(r,120)});
   }
   if(!masks[i]||masks[i].every(function(x){return x<=8}))bad++;
   if(onProg)onProg((i+1)/n);
  }
  vMasks=masks;vMeta={fps:fps,w:W,h:H,mw:mw0||W,mh:mh0||H,n:n,bad:bad,filled:filled};
  return vMeta;
 }
 /* تقليم الحافة: بنقشّر الماسك بكسل أو اتنين من برّه قبل التكبير،
    فالبكسلات المخلوطة (شخص + خلفية فاتحة) بتتشال بدل ما تبان هالة فاتحة. */
 function refineAlpha(a,w,h,erodePx){
  const ep=Math.max(0,Math.min(4,Math.round(erodePx||0)));
  if(!ep)return a;
  const out=new Uint8Array(w*h);
  for(let y=0;y<h;y++){
   const r0=Math.max(0,y-ep),r1=Math.min(h-1,y+ep);
   for(let x=0;x<w;x++){
    const c0=Math.max(0,x-ep),c1=Math.min(w-1,x+ep);
    let mn=255;
    for(let yy=r0;yy<=r1;yy++){const row=yy*w;for(let xx=c0;xx<=c1;xx++){const v=a[row+xx];if(v<mn){mn=v;if(!mn)break}}if(!mn)break}
    out[y*w+x]=mn;
   }
  }
  return out;
 }
 /* تقدير لون الشخص جوه الحافة: متوسط مرجّح بالعتامة + بلور.
    بكسلات الحافة النص-شفافة لونها في الأصل خليط (شخص + خلفية)، فبنستبدل
    لونها بلون الجسم القريب منه بدل ما تبان هالة فاتحة على الخلفية الغامقة. */
 function fgEstimate(srcImg,mw,mh,av){
  const c=document.createElement('canvas');c.width=mw;c.height=mh;
  const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(srcImg,0,0,mw,mh);
  const d=g.getImageData(0,0,mw,mh).data;
  const num=new Float32Array(mw*mh*3),den=new Float32Array(mw*mh);
  for(let i=0,p=0,j=0;i<mw*mh;i++,p+=3,j+=4){
   const wt=av[i]/255;
   num[p]=d[j]*wt;num[p+1]=d[j+1]*wt;num[p+2]=d[j+2]*wt;den[i]=wt;
  }
  /* بلور ضيّق: لما يكون واسع بيسحب لون الخلفية جوه تقدير لون الشخص، والهالة ترجع */
  const r=Math.max(2,Math.round(mw/160));
  const blur1=function(src,ch){
   const tmp=new Float32Array(src.length),out=new Float32Array(src.length);
   for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
    let s=0,n=0;for(let k=-r;k<=r;k++){const xx=x+k;if(xx<0||xx>=mw)continue;s+=src[(y*mw+xx)*ch];n++}
    tmp[(y*mw+x)*ch]=s/n;
   }
   for(let y=0;y<mh;y++)for(let x=0;x<mw;x++){
    let s=0,n=0;for(let k=-r;k<=r;k++){const yy=y+k;if(yy<0||yy>=mh)continue;s+=tmp[(yy*mw+x)*ch];n++}
    out[(y*mw+x)*ch]=s/n;
   }
   return out;
  };
  const bn=blur1(num,3),bd=blur1(den,1);
  const out=new Uint8ClampedArray(mw*mh*4);
  for(let i=0,p=0,j=0;i<mw*mh;i++,p+=3,j+=4){
   const dv=bd[i],k=dv>0.03?1/dv:0;
   out[j]=bn[p]*k;out[j+1]=bn[p+1]*k;out[j+2]=bn[p+2]*k;out[j+3]=255;
  }
  return out;
 }
 function alphaOf(cv){
  const w=cv.width,h=cv.height;
  const g=cv.getContext('2d',{willReadFrequently:true});
  const d=g.getImageData(0,0,w,h).data,out=new Uint8Array(w*h);
  for(let i=0,j=3;i<out.length;i++,j+=4)out[i]=d[j];
  return out;
 }
 /* نستبدل لون بكسلات الحافة بلون الجسم (F) بنسبة ما البكسل شفاف —
    البكسلات المعتمة تفضل زي ما هي، والنص-شفافة تاخد لون الجسم، فمفيش تسريب. */
 function despillEdge(layer,fgFull,W,H){
  const lg=layer.getContext('2d',{willReadFrequently:true});
  const im=lg.getImageData(0,0,W,H),d=im.data,F=fgFull;
  for(let i=0;i<d.length;i+=4){
   const a=d[i+3];
   if(!a||a>=235)continue;
   /* التصحيح كان 1.6 وبيقدر يوصل ١ (استبدال لون كامل) — ولما تقدير لون
      الشخص يطلع ملوّن غلط (خلفية صفرا + كنبة) بيسيب حلقة وردية على الشعر.
      خفّفناه وبقى بيبطّل عند 0.55 ومش بيلمس البكسلات شبه المعتمة. */
   let k=1.1*(1-a/255); if(k>0.55)k=0.55;
   for(let c=0;c<3;c++)d[i+c]=d[i+c]+(F[i+c]-d[i+c])*k;
  }
  lg.putImageData(im,0,0);
 }
 function maskCanvas(arr,w,h,strength,erodePx){
  const s=Math.max(0.01,Math.min(1,strength==null?0.6:strength));
  const lo=0.5-(s*0.45),hi=0.5+(s*0.45);
  const out=document.createElement('canvas');out.width=w;out.height=h;
  const og=out.getContext('2d');const im=og.createImageData(w,h);
  const u8=(arr instanceof Uint8Array)||(arr.BYTES_PER_ELEMENT===1);
  const av=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++){
   const raw=u8?arr[i]/255:arr[i];
   let a=(raw-lo)/Math.max(0.001,hi-lo);a=a<0?0:a>1?1:a;
   av[i]=Math.round(a*255);
  }
  const rv=refineAlpha(av,w,h,erodePx);
  for(let i=0,p2=0;i<w*h;i++,p2+=4){
   im.data[p2]=255;im.data[p2+1]=255;im.data[p2+2]=255;im.data[p2+3]=rv[i];
  }
  og.putImageData(im,0,0);return out;
 }

 /* ===== الحافة على مقاس الصورة النهائية =====
    الماسك بيطلع من الموديل بدقة 256، والتكبير المباشر كان بيعمل درج مربّع
    (كل بكسل ماسك = 5 بكسلات في 1280). هنا بنكبّره على مرحلتين بنعومة،
    والتقليم والريشة بقوا بالبكسل الحقيقي مش بكسل الماسك. */
 const AUP=document.createElement('canvas'),AUP2=document.createElement('canvas'),AFIN=document.createElement('canvas');
 function erodeA(a,w,h,r){
  const tmp=new Uint8Array(w*h),out=new Uint8Array(w*h);
  for(let y=0;y<h;y++){
   const row=y*w;
   for(let x=0;x<w;x++){
    let m=255;
    for(let k=-r;k<=r;k++){const xx=x+k<0?0:(x+k>w-1?w-1:x+k);const v=a[row+xx];if(v<m)m=v}
    tmp[row+x]=m;
   }
  }
  for(let x=0;x<w;x++){
   for(let y=0;y<h;y++){
    let m=255;
    for(let k=-r;k<=r;k++){const yy=y+k<0?0:(y+k>h-1?h-1:y+k);const v=tmp[yy*w+x];if(v<m)m=v}
    out[y*w+x]=m;
   }
  }
  return out;
 }
 /* لون الخلفية الموضعي: متوسط مرجّح لبكسلات الخلفية بس (alpha≈0)، ببلور
    منفصل على البسط والمقام (normalized convolution) على دقة صغيرة. */
 const BGC=document.createElement('canvas');
 function bgField(srcImg,al,w,h,W,H,fx,fy,fw,fh){
  /* الحقل ناعم بطبيعته، فبنحسبه على 320 بكسل بالكتير — على الدقة الكاملة
     كان بياكل ذاكرة ضخمة والريندرر بيقع عند التصدير 1080p. */
  const cap=320;
  if(Math.max(w,h)>cap){
   const k=cap/Math.max(w,h);
   const w2=Math.max(8,Math.round(w*k)),h2=Math.max(8,Math.round(h*k));
   const al2=new Uint8Array(w2*h2);
   for(let y=0;y<h2;y++){const sy=Math.min(h-1,Math.floor(y*h/h2));
    for(let x=0;x<w2;x++)al2[y*w2+x]=al[Math.min(w-1,Math.floor(x*w/w2))+sy*w]}
   al=al2;w=w2;h=h2;
  }
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(srcImg,fx||0,fy||0,fw||w,fh||h);
  const d=g.getImageData(0,0,w,h).data,N=w*h;
  const num=new Float32Array(N*3),den=new Float32Array(N);
  for(let i=0;i<N;i++){
   const wt=1-al[i]/255;if(wt<=0.01)continue;
   num[i*3]=d[i*4]*wt;num[i*3+1]=d[i*4+1]*wt;num[i*3+2]=d[i*4+2]*wt;den[i]=wt;
  }
  const r=Math.max(2,Math.round(w/20));
  const blur=(a,ch)=>{ /* box blur منفصل */
   const t=new Float32Array(a.length),o=new Float32Array(a.length),n=2*r+1;
   for(let y=0;y<h;y++){const row=y*w;let s=0;
    for(let k=-r;k<=r;k++)s+=a[row+(k<0?0:(k>w-1?w-1:k))];
    for(let x=0;x<w;x++){t[row+x]=s/n;
     const xa=x-r<0?0:(x-r>w-1?w-1:x-r),xb=x+r+1>w-1?w-1:x+r+1;
     s+=a[row+xb]-a[row+xa];}}
   for(let x=0;x<w;x++){let s=0;
    for(let k=-r;k<=r;k++)s+=t[(k<0?0:(k>h-1?h-1:k))*w+x];
    for(let y=0;y<h;y++){o[y*w+x]=s/n;
     const ya=y-r<0?0:(y-r>h-1?h-1:y-r),yb=y+r+1>h-1?h-1:y+r+1;
     s+=t[yb*w+x]-t[ya*w+x];}}
   return o;
  };
  const n0=blur(num,3);
  const n1=blur(num.subarray(N,2*N),3);
  const n2=blur(num.subarray(2*N,3*N),3);
  const dn=blur(den,1);
  const out=new Uint8ClampedArray(N*4);
  for(let i=0;i<N;i++){
   const k=dn[i]>0.05?1/dn[i]:0;
   out[i*4]=n0[i]*k;out[i*4+1]=n1[i]*k;out[i*4+2]=n2[i]*k;out[i*4+3]=255;
  }
  if(BGC.width!==w||BGC.height!==h){BGC.width=w;BGC.height=h}
  const bgc=BGC.getContext('2d');bgc.putImageData(new ImageData(out,w,h),0,0);
  const up=document.createElement('canvas');up.width=W;up.height=H;
  const ug=up.getContext('2d',{willReadFrequently:true});
  ug.imageSmoothingEnabled=true;ug.imageSmoothingQuality='high';
  ug.drawImage(BGC,0,0,W,H);
  return ug.getImageData(0,0,W,H).data;
 }
 /* color bleed / edge extend: البكسلات النص-شفافة على الحافة لونها في المصدر
    خليط (شعر + حيطة). بناخد لون أقرب بكسل معتم حقيقي ونحطه مكانه — الـalpha
    ما بتتلمسش خالص، فالشعر الرقيق بيفضل رقيق بلونه الصح. */
 function edgeExtend(layer,W,H,passes){
  const lg=layer.getContext('2d',{willReadFrequently:true});
  const im=lg.getImageData(0,0,W,H),d=im.data,N=W*H;
  const a=new Uint8Array(N);for(let i=0;i<N;i++)a[i]=d[i*4+3];
  const src=new Uint8Array(N);
  const band=[];
  for(let i=0;i<N;i++){
   if(a[i]>=250){src[i]=1;continue}
   if(a[i]>0)band.push(i);
  }
  if(!band.length)return;
  const NB=[-1,1,-W,W,-W-1,-W+1,W-1,W+1];
  let cur=band;
  for(let pass=0;pass<(passes||3);pass++){
   const next=[];
   for(const i of cur){
    if(src[i])continue;
    const x=i%W;
    let bi=-1,ba=-1;
    for(const o of NB){
     const j=i+o;if(j<0||j>=N)continue;
     if(o===-1||o===-W-1||o===W-1){if(x===0)continue}
     if(o===1||o===-W+1||o===W+1){if(x===W-1)continue}
     if(!src[j])continue;
     if(a[j]>ba){ba=a[j];bi=j}
    }
    if(bi<0){next.push(i);continue}
    d[i*4]=d[bi*4];d[i*4+1]=d[bi*4+1];d[i*4+2]=d[bi*4+2];
    src[i]=1;
   }
   cur=next;
   if(!cur.length)break;
  }
  lg.putImageData(im,0,0);
 }
 function unmixEdge(layer,Bf,W,H){
  const lg=layer.getContext('2d',{willReadFrequently:true});
  const im=lg.getImageData(0,0,W,H),d=im.data;
  for(let i=0;i<d.length;i+=4){
   const a=d[i+3];
   if(a<=8||a>=250)continue;
   const af=Math.max(a/255,0.4),iv=1-af;
   /* الفك الكامل بيعمل حلقة باردة (سماوي) لما a صغيرة، فبنخلط 0.75
      وبنسقّف التصحيح عند ±40 درجة عن اللون الأصلي. */
   for(let c=0;c<3;c++){
    let v=(d[i+c]-iv*Bf[i+c])/af;
    v=d[i+c]+(v-d[i+c])*0.35;
    const lo=Math.max(0,d[i+c]-25),hi=Math.min(255,d[i+c]+25);
    d[i+c]=v<lo?lo:(v>hi?hi:v);
   }
  }
  lg.putImageData(im,0,0);
 }
 function alphaAt(mask,W,H,featherPx,erodePx){
  if(AUP.width!==W||AUP.height!==H){AUP.width=W;AUP.height=H}
  const ga=AUP.getContext('2d',{willReadFrequently:true});
  ga.setTransform(1,0,0,1,0,0);ga.globalCompositeOperation='source-over';ga.globalAlpha=1;ga.filter='none';
  ga.clearRect(0,0,W,H);ga.imageSmoothingEnabled=true;ga.imageSmoothingQuality='high';
  const mw=mask.width,mh=mask.height;
  if(mw*2<W){
   const bw=Math.max(mw*2,2),bh=Math.max(mh*2,2);
   if(AUP2.width!==bw||AUP2.height!==bh){AUP2.width=bw;AUP2.height=bh}
   const gb=AUP2.getContext('2d');gb.clearRect(0,0,bw,bh);gb.imageSmoothingEnabled=true;gb.imageSmoothingQuality='high';
   gb.drawImage(mask,0,0,bw,bh);
   ga.drawImage(AUP2,0,0,W,H);
  }else ga.drawImage(mask,0,0,W,H);
  const ep=Math.max(0,Math.min(4,Math.round(erodePx||0)));
  if(ep){
   const im=ga.getImageData(0,0,W,H),d=im.data,A=new Uint8Array(W*H);
   for(let i=0;i<A.length;i++)A[i]=d[i*4+3];
   const E=erodeA(A,W,H,ep);
   for(let i=0,p2=0;i<E.length;i++,p2+=4){d[p2]=255;d[p2+1]=255;d[p2+2]=255;d[p2+3]=E[i]}
   ga.putImageData(im,0,0);
  }
  const fe=Math.max(0,Math.min(4,featherPx==null?0:+featherPx));
  if(!fe)return AUP;
  if(AFIN.width!==W||AFIN.height!==H){AFIN.width=W;AFIN.height=H}
  const gf=AFIN.getContext('2d');
  gf.setTransform(1,0,0,1,0,0);gf.globalCompositeOperation='source-over';gf.globalAlpha=1;
  gf.clearRect(0,0,W,H);
  gf.filter='blur('+fe.toFixed(1)+'px)';
  gf.drawImage(AUP,0,0);
  gf.filter='none';
  return AFIN;
 }
 let sidN=0;
 const stillCache={key:'',cv:document.createElement('canvas')};
 function base(){ return (document.baseURI||location.href).replace(/[^/]*$/,''); }
 async function init(){
  if(seg)return seg;
  if(loading)return loading;
  loading=(async()=>{
   const u=new URL(MP_DIR+'vision_bundle.mjs',base()).href;
   const txt=await (await fetch(u)).text();
   const burl=URL.createObjectURL(new Blob([txt],{type:'text/javascript'}));
   const mod=await import(burl);
   const model=new URL(MP_DIR+'selfie_segmenter.tflite',base()).href;
   let last=null;
   for(const dir of WASM_DIRS()){
    try{
     const fileset=await mod.FilesetResolver.forVisionTasks(new URL(dir,base()).href);
     seg=await mod.ImageSegmenter.createFromOptions(fileset,{
      baseOptions:{modelAssetPath:model,delegate:'CPU'},
      runningMode:'IMAGE',outputCategoryMask:true,outputConfidenceMasks:true});
     last=null;break;
    }catch(e){last=e}
   }
   if(last)throw last;
   return seg;
  })();
  try{ return await loading; }catch(e){
   const raw=String((e&&(e.message||e.type))||e);
   let webgl=false;
   try{const c=document.createElement('canvas');webgl=!!(c.getContext('webgl2')||c.getContext('webgl'))}catch(_){}
   err=webgl?('الملفات أو الـwasm مش قادرين يتحمّلوا: '+raw)
     :('جهازك مش بيدعم WebGL المطلوب لإزالة الخلفية (شغّل تسريع الرسومات) — '+raw);
   loading=null; throw new Error(err);
  }
 }

 function loadImg(src){ return new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=()=>rej(new Error('image_load_failed')); im.src=src; }); }

 function maskFor(srcCanvas,strength,feather,erode){
  const key=[srcCanvas.width,srcCanvas.height,strength,feather,erode,srcCanvas.__stamp||0].join(':');
  if(maskCache&&maskKey===key)return maskCache;
  const res=seg.segment(srcCanvas);
  const conf=res.confidenceMasks&&res.confidenceMasks[0];
  /* المقاس لازم ييجي من نفس الماسك اللي بنقراه. قبل كده كنا بنقرا
     categoryMask بمقاس confidenceMask — ولما المقاسين يختلفوا القراية
     بتتزحلق وبتطلع مستطيلات بدل حدود الشخص. */
  let data=null,mw=0,mh=0;
  if(res.categoryMask){
   const u=res.categoryMask.getAsUint8Array();
   mw=res.categoryMask.width;mh=res.categoryMask.height;
   data=new Float32Array(u.length);
   for(let k=0;k<u.length;k++)data[k]=u[k]?0:1;   /* غير صفر = خلفية */
  }else if(conf){
   data=conf.getAsFloat32Array();mw=conf.width;mh=conf.height;
  }else{
   mw=srcCanvas.width;mh=srcCanvas.height;data=new Float32Array(mw*mh);
  }
  const out=document.createElement('canvas'); out.width=mw; out.height=mh;
  const og=out.getContext('2d'); const im=og.createImageData(mw,mh);
  const s=Math.max(0.01,Math.min(1,strength==null?0.6:strength));
  const lo=0.5-(s*0.45), hi=0.5+(s*0.45);
  const av=new Uint8Array(mw*mh);
  for(let i=0;i<mw*mh;i++){
   const v=data?data[i]:0;
   let a=(v-lo)/Math.max(0.001,(hi-lo)); a=a<0?0:(a>1?1:a);
   av[i]=Math.round(a*255);
  }
  const rv=refineAlpha(av,mw,mh,0);  /* التقليم بقى على بكسل الصورة النهائية في alphaAt */
  for(let i=0,p=0;i<mw*mh;i++,p+=4){
   im.data[p]=255; im.data[p+1]=255; im.data[p+2]=255; im.data[p+3]=rv[i];
  }
  og.putImageData(im,0,0);
  if(res.categoryMask&&res.categoryMask.close)res.categoryMask.close();
  if(conf&&conf.close)conf.close();
  maskCache=out; maskKey=key;
  return out;
 }

 function drawable(im){
  try{
   if(!im)return false;
   if(im instanceof HTMLCanvasElement||im instanceof ImageBitmap||im instanceof OffscreenCanvas)return true;
   if(im instanceof HTMLVideoElement)return im.readyState>=2&&im.videoWidth>0;
   if(im instanceof HTMLImageElement)return !!im.complete&&im.naturalWidth>0;
   return false;
  }catch(e){return false}
 }
 function note(g,W,H,msg){
  try{ g.fillStyle='rgba(20,26,36,.82)'; g.fillRect(0,H-46,W,46);
   g.fillStyle='#cfe0f5'; g.font='700 17px CairoSB,sans-serif'; g.textAlign='center'; g.direction='rtl';
   g.fillText(msg,W/2,H-16); g.textAlign='left'; }catch(e){}
 }
 function draw(cv,srcImg,p,matteOnly,ma){
  const W=cv.width,H=cv.height,g=cv.getContext('2d');
  g.clearRect(0,0,W,H);
  if(!drawable(srcImg)){
   g.fillStyle='#1a1f2a'; g.fillRect(0,0,W,H);
   note(g,W,H,(p&&p.src)?'بيحمّل الصورة…':'اختار صورة الأول (زرار «اختار صورة»)');
   return;
  }
  if(!seg&&!ma){
   g.drawImage(srcImg,0,0,W,H);
   note(g,W,H,err?('الموديل مش اشتغل: '+String(err).slice(0,70)):'دوس «شيل الخلفية» لتشغيل الموديل');
   return;
  }
  /* للصور: النتيجة ثابتة طول ما الإعدادات والمقاس ما اتغيروش، فبنكاش الطبقة
     النهائية. من غير الكاش كانت المعاينة تعيد الحساب ٦٠ مرة في الثانية
     والتصدير يفضل يلف على نفس الشغل. */
  if(srcImg&&!srcImg.__sid)try{srcImg.__sid='s'+(++sidN)}catch(e){}
  const stKey=ma?null:['L',W,H,srcImg.__sid||'',p.strength,p.feather,p.erode,p.despill,p.bg].join('|');
  if(stKey&&stillCache.key===stKey){
   if(p.bg){ g.fillStyle=p.bg; g.fillRect(0,0,W,H); }
   g.drawImage(stillCache.cv,0,0); return;
  }
  /* القاعدة: ممنوع تمدد. المصدر بيتحط بنسبته الأصلية (fit) ومتمركز في الكانفس،
     والماسك بيتحسب على المحتوى نفسه وبعدين بيتحط في نفس المستطيل. */
  const iw=srcImg.naturalWidth||srcImg.videoWidth||srcImg.width||W;
  const ih=srcImg.naturalHeight||srcImg.videoHeight||srcImg.height||H;
  const fk=Math.min(W/iw,H/ih);
  const fw=Math.max(2,Math.round(iw*fk)),fh=Math.max(2,Math.round(ih*fk));
  const fx=Math.round((W-fw)/2),fy=Math.round((H-fh)/2);
  const sc=document.createElement('canvas'); sc.width=fw; sc.height=fh;
  sc.getContext('2d').drawImage(srcImg,0,0,fw,fh);
  const m0=ma?maskCanvas(ma,(vMeta&&vMeta.mw)||(vMeta&&vMeta.w)||W,(vMeta&&vMeta.mh)||(vMeta&&vMeta.h)||H,p.strength,0):maskFor(sc,p.strength,p.feather,0);
  let mask=m0;
  if(fx||fy||fw!==W||fh!==H){
   mask=document.createElement('canvas');mask.width=W;mask.height=H;
   const mg=mask.getContext('2d');mg.imageSmoothingEnabled=true;mg.imageSmoothingQuality='high';
   mg.drawImage(m0,fx,fy,fw,fh);
  }
  const alpha=alphaAt(mask,W,H,p.feather,p.erode);
  if(matteOnly){
   g.fillStyle='#000'; g.fillRect(0,0,W,H); g.drawImage(alpha,0,0,W,H); return;
  }
  if(p.bg){ g.fillStyle=p.bg; g.fillRect(0,0,W,H); }
  const layer=document.createElement('canvas'); layer.width=W; layer.height=H;
  const lg=layer.getContext('2d'); lg.drawImage(srcImg,fx,fy,fw,fh);
  lg.globalCompositeOperation='destination-in'; lg.drawImage(alpha,0,0,W,H);
  /* إزالة الهالة الفاتحة: بنقدّر لون الخلفية حوالين الشخص ونشيله من بكسلات الحافة */
  if(p.despill!==0){
   try{
    const mw=Math.max(2,Math.round(mask.width/4)),mh=Math.max(2,Math.round(mask.height/4));
    const mc=document.createElement('canvas');mc.width=mw;mc.height=mh;
    mc.getContext('2d').drawImage(mask,0,0,mw,mh);
    /* فك الخلط: لون البكسل = a*الشخص + (1-a)*الخلفية، فبنطرح لون الخلفية
       الحقيقي اللي حوالين البكسل ونقسم على a. ده بيشيل تسريب لون الحيطة
       الصفرا من الشعر من غير ما نخترع لون (اللي كان بيعمل الحلقة الوردية). */
    edgeExtend(layer,W,H,3);
    const Bf=bgField(srcImg,alphaOf(mc),mw,mh,W,H,fx,fy,fw,fh);
    unmixEdge(layer,Bf,W,H);
   }catch(e){}
  }
  if(stKey){stillCache.key=stKey;stillCache.cv.width=W;stillCache.cv.height=H;
   const sc2=stillCache.cv.getContext('2d');sc2.clearRect(0,0,W,H);sc2.drawImage(layer,0,0);}
  g.drawImage(layer,0,0);
 }

 const imgCache={src:'',img:null};
 function currentImg(p){
  if(!p.src)return null;
  if(imgCache.src!==p.src){ imgCache.src=p.src; imgCache.img=null;
   const im=new Image(); im.onload=function(){ imgCache.img=im; imgCache.src=p.src; try{ if(window.STC&&STC.refresh)STC.refresh(ID); }catch(e){} try{ if(window.PB&&PB.drawAt)PB.drawAt((window.__tl&&__tl.state.playhead)||0); }catch(e){} }; im.src=p.src; }
  return imgCache.img;
 }
 function load(src){ return new Promise(function(res,rej){ const im=new Image(); im.onload=function(){ imgCache.src=src; imgCache.img=im; res(im); }; im.onerror=function(){ rej(new Error('image_load_failed')); }; im.src=src; }); }
 function render(cv,p,t,opts){
  const v=(p&&p.vsrc)?videoFor(p.vsrc):null;
  let srcImg=(v&&drawable(v))?v:((p&&p.__img)||currentImg(p));
  let ma=(v&&vMasks)?maskAt(t):null;
  if(v&&vMasks){
   const i=maskIndex(t);
   if(vSnapKey!==i)ensureSnap(v,i);
   if(vSnap&&vSnap.width>1){
    srcImg=vSnap;
    /* اللقطة اللي في الإيد هي اللي بنرسم ماسكها — لو اللقطة الجديدة لسه
       بتتحضّر بنفضل على الزوج القديم (فريم + ماسكه) بدل ما نخلط فريم
       بماسك لحظة تانية، وده اللي كان بيسيّب رقعة خلفية على الحافة. */
    if(vSnapKey>=0&&vSnapKey!==i)ma=maskAt(vSnapKey/((vMeta&&vMeta.fps)||6));
   }
  }
  draw(cv,srcImg,p,!!p.matte,ma);
 }
 /* التصدير بينادي دي قبل كل فريم وبيستنى، فالفيديو بيبقى واقف على الفريم الصح قبل الرسم */
 async function primeOne(q,t){
  const src=q&&q.vsrc;if(!src)return;
  const v=videoFor(src);if(!v||!isFinite(v.duration)||!v.duration)return;
  if(!vMasks)await buildVideoMasks(v);
  await ensureSnap(v,maskIndex(t),true);
 }

 function ui(host,ctx){
  const p=ctx.get();
  host.innerHTML='';
  const bar=document.createElement('div'); bar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:6px 0';
  const btn=document.createElement('button'); btn.id='bcRun'; btn.textContent='شيل الخلفية';
  btn.style.cssText='font:800 14px CairoSB,sans-serif;padding:10px 18px;border:0;border-radius:10px;background:#2f7d5b;color:#fff;cursor:pointer';
  const file=document.createElement('input'); file.type='file'; file.accept='image/*,video/*'; file.id='bcFile'; file.style.display='none';
  const pick=document.createElement('button'); pick.textContent='اختار صورة'; pick.style.cssText='padding:8px 14px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#dfe9ff;cursor:pointer';
  pick.onclick=()=>file.click();
  file.onchange=()=>{ const f=file.files&&file.files[0]; if(!f)return;
   if(/^video\//.test(f.type||'')){
    const url=URL.createObjectURL(f);const v=videoFor(url);vMasks=null;vMeta=null;
    const go=()=>{st.textContent='فيديو جاهز — دوس «شيل الخلفية»';ctx.set({vsrc:url,src:'',w:(v.videoWidth||1280)-(v.videoWidth||1280)%2,h:(v.videoHeight||720)-(v.videoHeight||720)%2});try{if(window.STU&&isFinite(v.duration)&&v.duration>0){STU.dur=Math.max(.5,Math.min(60,Math.round(v.duration*100)/100));var sd=document.querySelector('#stDur');if(sd)sd.value=STU.dur;STU.saveDraft&&STU.saveDraft()}}catch(_){}};
    if(v.readyState>=1)go();else v.addEventListener('loadedmetadata',go,{once:true});
    return;
   }
   const r=new FileReader();
   r.onload=()=>{
    /* المقاس لازم ياخد نسبة الصورة نفسها — قبل كده الصورة كانت بتتمدد على
       كانفس 1280×720 فالشخص يطلع عريض في المعاينة والتصدير. */
    const im=new Image();
    im.onload=()=>{
     const maxSide=1280,k=Math.min(1,maxSide/Math.max(im.naturalWidth,im.naturalHeight));
     ctx.set({src:r.result,vsrc:'',w:Math.round(im.naturalWidth*k),h:Math.round(im.naturalHeight*k)});
    };
    im.onerror=()=>ctx.set({src:r.result,vsrc:''});
    im.src=r.result;
   };
   r.readAsDataURL(f); };
  const st=document.createElement('span'); st.id='bcStat'; st.style.cssText='font:700 12px CairoSB,sans-serif;color:#9fb3c8';
  const rng=document.createElement('input'); rng.type='range'; rng.id='bcStr'; rng.min='1'; rng.max='100'; rng.value=String(Math.round((p.strength==null?0.6:p.strength)*100));
  rng.style.cssText='flex:1;min-width:120px';
  const rl=document.createElement('span'); rl.textContent='الشدة'; rl.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff';
  rng.oninput=()=>ctx.set({strength:Number(rng.value)/100});
  const pw=document.createElement('div');pw.id='bcProg';pw.style.cssText='display:none;height:8px;border-radius:6px;background:#26303f;overflow:hidden;flex:1 1 100%';
  const pf=document.createElement('div');pf.id='bcProgF';pf.style.cssText='height:100%;width:0;background:#2f7d5b;transition:width .12s linear';pw.appendChild(pf);
  const cb=document.createElement('button');cb.id='bcCancel';cb.textContent='إلغاء';cb.style.cssText='display:none;padding:6px 12px;border-radius:10px;border:1px solid #4a5568;background:#1b2230;color:#ffb3b3;cursor:pointer';
  const fillLbl=document.createElement('label'); fillLbl.id='bcFillWrap';
  fillLbl.style.cssText='display:inline-flex;align-items:center;gap:6px;font:700 12.5px CairoSB,sans-serif;color:#dfe9ff;background:#1b2230;border:1px solid #4a5568;border-radius:10px;padding:8px 12px;cursor:pointer';
  const fillCb=document.createElement('input'); fillCb.type='checkbox'; fillCb.id='bcFill'; fillCb.style.cssText='width:16px;height:16px;accent-color:#2f7d5b;cursor:pointer';
  fillCb.checked=(window.BGCUT&&BGCUT.getFill)?BGCUT.getFill():true;
  fillCb.onchange=()=>{try{BGCUT.setFill(fillCb.checked)}catch(e){};try{st.textContent=fillCb.checked?'سد الفجوات الداخلية: شغال':'سد الفجوات الداخلية: مقفول'}catch(e){}};
  fillLbl.appendChild(fillCb); fillLbl.appendChild(document.createTextNode('سد الفجوات الداخلية'));
  bar.appendChild(btn); bar.appendChild(fillLbl); bar.appendChild(pick); bar.appendChild(file); bar.appendChild(rl); bar.appendChild(rng); bar.appendChild(st); bar.appendChild(pw); bar.appendChild(cb);
  cb.onclick=()=>{vCancel=true;cb.disabled=true;st.textContent='بيلغي…'};
  host.appendChild(bar);

  const adv=document.createElement('details'); adv.style.cssText='margin-top:6px';
  const sum=document.createElement('summary'); sum.textContent='إعدادات متقدمة'; sum.style.cssText='cursor:pointer;font:700 13px CairoSB,sans-serif;color:#cfe0f5';
  adv.appendChild(sum);
  const box=document.createElement('div'); box.style.cssText='display:flex;gap:10px;flex-wrap:wrap;padding:8px 0;align-items:center';
  const mkChk=(label,key,val)=>{ const l=document.createElement('label'); l.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
   const c=document.createElement('input'); c.type='checkbox'; c.checked=!!p[key]; c.onchange=()=>ctx.set({[key]:c.checked?1:0});
   l.appendChild(c); l.appendChild(document.createTextNode(label)); return l; };
  const bgLab=document.createElement('label'); bgLab.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
  const bg=document.createElement('input'); bg.type='color'; bg.value=p.bg||'#101820'; bg.oninput=()=>ctx.set({bg:bg.value});
  const trLab=document.createElement('label'); trLab.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
  const tr=document.createElement('input'); tr.type='checkbox'; tr.checked=!p.bg; tr.style.cssText='width:15px;height:15px;accent-color:#2f7d5b;cursor:pointer';
  tr.title='الشفافية بتتحفظ في PNG — الفيديو MP4 مابيدعمش شفافية';
  tr.onchange=()=>ctx.set({bg:tr.checked?'':(bg.value||'#101820')});
  trLab.appendChild(tr); trLab.appendChild(document.createTextNode('خلفية شفافة'));
  box.appendChild(trLab);
  box.appendChild(mkChk('عرض المات','matte'));
  box.appendChild(mkChk('إزالة الهالة الفاتحة','despill'));
  {const el=document.createElement('label');el.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
   const er=document.createElement('input');er.type='range';er.min='0';er.max='3';er.step='1';er.value=String(p.erode==null?0:p.erode);er.style.width='80px';
   er.title='بيقصّ الحافة للداخل بالبكسل الحقيقي — بيشيل الهالة الفاتحة بس بيقصّ من الشعر';
   er.oninput=()=>ctx.set({erode:Number(er.value)});
   el.appendChild(document.createTextNode('تقليم الحافة (بكسل)'));el.appendChild(er);box.appendChild(el);}
  {const el=document.createElement('label');el.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;display:flex;gap:6px;align-items:center';
   const fe=document.createElement('input');fe.type='range';fe.min='0';fe.max='3';fe.step='0.5';fe.value=String(p.feather==null?1.5:p.feather);fe.style.width='80px';
   fe.title='نعومة الحافة بالبكسل — الريشة هي اللي بتشيل درج الشعر المربّع';
   fe.oninput=()=>ctx.set({feather:Number(fe.value)});
   el.appendChild(document.createTextNode('ريشة الحافة (بكسل)'));el.appendChild(fe);box.appendChild(el);}
  box.appendChild(bgLab);
  adv.appendChild(box); host.appendChild(adv);

  btn.onclick=async()=>{
   const P0=ctx.get()||{};
   if(P0.vsrc){
    if(!P0.vsrc)return;
    const v=videoFor(P0.vsrc);
    if(!v||!isFinite(v.duration)){st.textContent='الفيديو لسه بيحمّل…';return}
    btn.disabled=true;vCancel=false;cb.disabled=false;
    pw.style.display='block';cb.style.display='inline-block';pf.style.width='0%';
    const t0=performance.now();
    try{
     await buildVideoMasks(v,(f)=>{pf.style.width=Math.round(f*100)+'%';st.textContent='بيشيل الخلفية… '+Math.round(f*100)+'%'},()=>vCancel);
     if(vMeta.bad&&vMeta.bad>Math.max(1,Math.floor(vMeta.n*0.3))){
      /* بلاغ صادق: لو أغلب الفريمات رجعت ماسك فاضي، ده فشل مش نجاح */
      st.textContent='فشل: '+vMeta.bad+' من '+vMeta.n+' فريم مفيش فيهم شخص اتعرّف عليه — جرّب فيديو فيه شخص واحد واضح قصاد الكاميرا';
      st.style.color='#ff9a9a';vMasks=null;vMeta=null;
     }else{
      st.textContent='تم — '+vMeta.n+' فريم في '+((performance.now()-t0)/1000).toFixed(1)+' ث'+(vMeta.bad?(' (فيه '+vMeta.bad+' فريم مش واضح)'):'')+(vMeta.filled?(' — اتسدّت فجوة في '+vMeta.filled+' فريم'):'');
     }
    }catch(e){
     const m=String((e&&e.message)||e);
     st.textContent=(m.indexOf('__CANCEL__')>=0)?'اتلغى — '+Math.round(performance.now()-t0)+'ms':'فشل: '+m;
     if(m.indexOf('__CANCEL__')>=0){vMasks=null;vMeta=null}
    }
    btn.disabled=false;pw.style.display='none';cb.style.display='none';ctx.rerender&&ctx.rerender();return;
   }
   st.textContent='بيحمّل الموديل…';
   try{ await init(); st.textContent='جاهز — اشتغل'; ctx.rerender&&ctx.rerender(); }
   catch(e){ st.textContent='فشل: '+String((e&&e.message)||e); }
  };
  if(seg)st.textContent='جاهز'; else if(err)st.textContent='فشل سابق: '+err;
 }

 if(window.STC&&STC.reg){
  STC.reg({id:ID,name:"إزالة الخلفية",cat:"مؤثرات",icon:(window.IG?IG('cut',16):''),
   desc:'تشيل الخلفية اللي ورا شخص واقف قصاد الكاميرا — صورة أو فيديو، محليًا بالكامل',
   help:'الموديل ده بيشتغل على شخص واحد قصاد الكاميرا (زي سيلفي أو فيديو لك). في مشهد فيه ناس كتير أو قاعة، بيمسك اللي قدام ويعتبر الباقي خلفية، فالنتيجة بتبقى خشنة. اختار صورة أو فيديو، اضغط «شيل الخلفية»، والشدة بتوسّع أو تضيّق اللي بيتشال. «عرض المات» بيوريك اللي اتشال بالظبط. التصدير من الاستوديو بياخد أول 60 ثانية من الفيديو.',
   defaults:()=>JSON.parse(JSON.stringify(DEF)),
   size:p=>({w:p.w||1280,h:p.h||720}),
   render:render, primeOne:primeOne, ui:ui, audioTrack:audioTrack, destroy(){}
  });
 }
 var fillOn=true;
 window.BGCUT={init:init,load:load,render:function(cv,src,opts){ draw(cv,src,opts||{},!!(opts&&opts.matte)); },state:function(){return {ready:!!seg,loading:!!loading,error:err};},video:function(){return vEl},masks:function(){return {list:vMasks,meta:vMeta}},setFill:function(v){fillOn=!!v;return fillOn},getFill:function(){return fillOn}};
})();
