/* ==========================================================
   audiofx.js — أدوات صوت (Web Audio API) للمقاطع الصوتية
   EQ ثلاثي + Compressor + Reverb. المعالجة بتتم offline مرة واحدة
   على بافر الكليب، والنتيجة بتُستخدم في المعاينة وفي التصدير مع بعض.
   ========================================================== */
function fxHas(fx){return !!(fx&&(fx.low||fx.mid||fx.high||fx.comp>0||fx.rev>0))}
function fxImpulse(oc,sec){const len=Math.max(1,Math.floor(oc.sampleRate*sec)),b=oc.createBuffer(2,len,oc.sampleRate);
 for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++){const t=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-t,2.6)}}return b}
function fxRender(buf,fx){
 return new Promise((res,rej)=>{try{
  const oc=new OfflineAudioContext(buf.numberOfChannels||2,buf.length,buf.sampleRate);
  const src=oc.createBufferSource();src.buffer=buf;
  let node=src;
  if(fx.low||fx.mid||fx.high){
   const lo=oc.createBiquadFilter();lo.type="lowshelf";lo.frequency.value=200;lo.gain.value=fx.low||0;
   const mid=oc.createBiquadFilter();mid.type="peaking";mid.frequency.value=1200;mid.Q.value=1;mid.gain.value=fx.mid||0;
   const hi=oc.createBiquadFilter();hi.type="highshelf";hi.frequency.value=4500;hi.gain.value=fx.high||0;
   node.connect(lo);lo.connect(mid);mid.connect(hi);node=hi;
  }
  if(fx.comp>0){
   const cp=oc.createDynamicsCompressor();
   cp.threshold.value=-10-fx.comp*30;cp.ratio.value=1+fx.comp*11;cp.knee.value=12;cp.attack.value=.006;cp.release.value=.2;
   node.connect(cp);node=cp;
  }
  if(fx.rev>0){
   const w=Math.min(1,fx.rev);
   const dry=oc.createGain();dry.gain.value=1-w*.5;
   const wet=oc.createGain();wet.gain.value=w*.6;
   node.connect(dry);dry.connect(oc.destination);
   const pre=oc.createDelay(1);pre.delayTime.value=0.03;
   const d1=oc.createDelay(1);d1.delayTime.value=0.11;
   const d2=oc.createDelay(1);d2.delayTime.value=0.19;
   const fb=oc.createGain();fb.gain.value=0.42+w*0.25;
   const lp=oc.createBiquadFilter();lp.type="lowpass";lp.frequency.value=3200;
   node.connect(pre);pre.connect(d1);d1.connect(d2);d2.connect(lp);lp.connect(fb);fb.connect(d1);
   lp.connect(wet);wet.connect(oc.destination);
  }else{node.connect(oc.destination)}
  src.start(0);
  oc.startRendering().then(res).catch(rej);
 }catch(e){rej(e)}});
}
async function fxApply(c,quiet){
 if(!c)return null;const buf=c.type==="audio"?bufferOf(c):c.abuf;
 if(!buf)return null;
 if(!fxHas(c.p.fx)){delete c._fxbuf;c._fxkey=null;req();return null}
 const key=JSON.stringify(c.p.fx);
 if(c._fxkey===key&&c._fxbuf)return c._fxbuf;
 try{
  const out=await fxRender(buf,c.p.fx);
  c._fxbuf=out;c._fxkey=key;req();
  if(!quiet)toast("اتطبق الصوت");
  return out;
 }catch(e){if(!quiet)toast("فشلت معالجة الصوت: "+e.message);return null}
}
// المعاينة والتصدير يستخدموا نفس البافر المعالج
const _bufferOf0=bufferOf;
bufferOf=function(c){if(c&&c._fxbuf&&c._fxkey===JSON.stringify(c.p&&c.p.fx))return c._fxbuf;return _bufferOf0(c)};
// التصدير: كليب الفيديو كمان بياخد البافر المعالج لو موجود
if(typeof renderAudioOffline==="function"){
 const _rao=renderAudioOffline;
 renderAudioOffline=async function(dur,sr,off){
  for(const c of S.clips){if(c.p&&c.p.fx&&fxHas(c.p.fx)&&!c._fxbuf){try{await fxApply(c,true)}catch(e){}}}
  return _rao.apply(this,arguments);
 };
}
// ---- لوحة الصوت في خصائص العنصر ----
function fxCard(c){
 const fx=c.p.fx||{};const g=(k,d)=>fx[k]!==undefined?fx[k]:d;
 return DS.card({ic:IG("sliders",14),title:"أدوات الصوت",badge:"EQ · Comp · Reverb",
  sub:"المعالجة بتتحسب مرة واحدة على الكليب وبتتطبق في المعاينة والتصدير.",
  body:`<label class="ds-lab">EQ — ترددات منخفضة <span class="ds-slv" id="fxLv">${g("low",0)} dB</span></label>
   <input type="range" id="fxLow" min="-12" max="12" step="1" value="${g("low",0)}">
   <label class="ds-lab">EQ — متوسط <span class="ds-slv" id="fxMv">${g("mid",0)} dB</span></label>
   <input type="range" id="fxMid" min="-12" max="12" step="1" value="${g("mid",0)}">
   <label class="ds-lab">EQ — عالي <span class="ds-slv" id="fxHv">${g("high",0)} dB</span></label>
   <input type="range" id="fxHigh" min="-12" max="12" step="1" value="${g("high",0)}">
   <label class="ds-lab">ضغط (Compressor) <span class="ds-slv" id="fxCv">${Math.round(g("comp",0)*100)}%</span></label>
   <input type="range" id="fxComp" min="0" max="1" step="0.05" value="${g("comp",0)}">
   <label class="ds-lab">صدى (Reverb) <span class="ds-slv" id="fxRv">${Math.round(g("rev",0)*100)}%</span></label>
   <input type="range" id="fxRev" min="0" max="1" step="0.05" value="${g("rev",0)}">
   <div class="ds-row" style="margin-top:10px"><button class="ds-btn" id="fxGo">تطبيق</button><button class="ds-btn gh" id="fxClr">مسح</button></div>
   <p class="ds-note" id="fxMsg">${fxHas(fx)?"فيه معالجة متطبقة على الكليب ده":"مفيش معالجة"}</p>`});
}
const _inspA=insp;
insp=function(){
 _inspA();
 const c=sel();if(!c||(c.type!=="audio"&&!(c.type==="media"&&c.abuf)))return;
 const el=document.getElementById("insp");if(!el||document.getElementById("fxLow"))return;
 const wrap=document.createElement("div");wrap.innerHTML=fxCard(c);el.prepend(wrap.firstChild);
 const box=el.querySelector(".ds-card");
 c.p.fx=c.p.fx||{low:0,mid:0,high:0,comp:0,rev:0};
 const set=(k,v,lab,unit)=>{c.p.fx[k]=v;const e=el.querySelector(lab);if(e)e.textContent=unit==="db"?v+" dB":Math.round(v*100)+"%"};
 el.querySelector("#fxLow").oninput=e=>set("low",+e.target.value,"#fxLv","db");
 el.querySelector("#fxMid").oninput=e=>set("mid",+e.target.value,"#fxMv","db");
 el.querySelector("#fxHigh").oninput=e=>set("high",+e.target.value,"#fxHv","db");
 el.querySelector("#fxComp").oninput=e=>set("comp",+e.target.value,"#fxCv");
 el.querySelector("#fxRev").oninput=e=>set("rev",+e.target.value,"#fxRv");
 el.querySelector("#fxGo").onclick=async()=>{
  const m=el.querySelector("#fxMsg");m.textContent="بحسب…";
  try{MODS.wake("tone")}catch(e){}
  const r=await fxApply(c);m.textContent=r?"متطبقة على المعاينة والتصدير":"مفيش معالجة محددة";
 };
 el.querySelector("#fxClr").onclick=()=>{c.p.fx={low:0,mid:0,high:0,comp:0,rev:0};delete c._fxbuf;c._fxkey=null;insp();req()};
};
// موديول في المجدول
if(window.MODS&&MODS.register){
 MODS.register("audiofx",{label:"أدوات الصوت",wake:()=>{},sleep:()=>{try{if(window.actx&&actx.state==="running")actx.suspend()}catch(e){}}});
}
