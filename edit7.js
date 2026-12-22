/* edit7.js — أدوات صوت للكليب: بالانس (pan)، تطبيع (normalize)، بوابة ضجيج (noise gate)، دكّ (ducking)، واسترجاع الأصل.
   المعالجة الثقيلة بتتعمل مرة واحدة على البافر (offline) فبتظهر في المعاينة والتصدير مع بعض. كود أصلي بتاعنا. */
(function(){
 const AUDX={};
 function bufOf(c){try{if(c.type==="audio")return c.buf||null;return c.abuf||null}catch(e){return null}}
 function setBuf(c,b){ if(c.type==="audio")c.buf=b; else c.abuf=b }
 function peakOf(b){let p=0;for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch);for(let i=0;i<d.length;i+=1){const v=d[i]<0?-d[i]:d[i];if(v>p)p=v}}return p}
 AUDX.pan=function(c,v){c.p.pan=Math.max(-1,Math.min(1,+v||0));try{S.dirty=true}catch(e){};return c.p.pan};
 AUDX.normalize=function(c){
  const b=bufOf(c); if(!b)return {ok:false,msg:"مفيش صوت في الكليب ده"};
  const p=peakOf(b); if(!p)return {ok:false,msg:"الكليب ساكت"};
  const target=0.891; // -1dBFS
  const g=Math.min(8,target/p);
  c.p.gain=(c.p.gain||1)*g;
  try{S.dirty=true}catch(e){}
  return {ok:true,peakDb:+(20*Math.log10(p)).toFixed(1),gainDb:+(20*Math.log10(g)).toFixed(1),gain:+g.toFixed(3)};
 };
 AUDX.gainReset=function(c){delete c.p.gain;try{S.dirty=true}catch(e){};return true};
 /* بوابة ضجيج: تحت العتبة الصوت بيتقفل، وفوقها بيفتح، مع هجوم/انفراج ناعم */
 AUDX.gate=function(c,thrDb){
  const b=bufOf(c); if(!b)return {ok:false,msg:"مفيش صوت في الكليب ده"};
  if(!c._orig){c._orig={audio:c.buf||null,media:c.abuf||null}}
  const sr=b.sampleRate,n=b.length,thr=Math.pow(10,(thrDb||-45)/20);
  const out=ac().createBuffer(b.numberOfChannels,n,sr);
  const atk=1-Math.exp(-1/(sr*0.004)),rel=1-Math.exp(-1/(sr*0.09));
  let open=0,cut=0;
  for(let ch=0;ch<b.numberOfChannels;ch++){
   const src=b.getChannelData(ch),dst=out.getChannelData(ch);
   open=0;
   for(let i=0;i<n;i++){
    const a=src[i]<0?-src[i]:src[i];
    const target=a>thr?1:0;
    const k=target>open?atk:rel;
    open+=(target-open)*k;
    if(target===0)cut++;
    dst[i]=src[i]*open;
   }
  }
  setBuf(c,out); try{S.dirty=true}catch(e){}
  return {ok:true,cutPct:+((cut/Math.max(1,n*b.numberOfChannels))*100).toFixed(1),thrDb:thrDb||-45};
 };
 /* دكّ: بيقلل صوت الموسيقى وقت الكلام (أي كليب صوتي تاني في التايم لاين) */
 AUDX.duck=function(c,amount,ramp){
  const b=bufOf(c); if(!b)return {ok:false,msg:"مفيش صوت في الكليب ده"};
  const amt=Math.max(0,Math.min(.95,+amount||0.45)),rp=Math.max(.05,+ramp||0.25);
  const others=S.clips.filter(o=>o!==c&&o.type==="audio"&&!o.p.mute&&!(o.p.vol===0));
  if(!others.length)return {ok:false,msg:"مفيش كليب صوت تاني يعمل دكّ"};
  if(!c._orig){c._orig={audio:c.buf||null,media:c.abuf||null}}
  const sr=b.sampleRate,n=b.length,sp=c.p.speed||1;
  /* نافذة الدكّ بالعينات بالنسبة لبداية الكليب */
  const wins=others.map(o=>({a:(o.start-c.start)/sp,b:(o.start+o.dur-c.start)/sp})).filter(w=>w.b>0&&w.a<c.dur/sp).map(w=>({a:Math.max(0,w.a),b:Math.min(c.dur/sp,w.b)}));
  const out=ac().createBuffer(b.numberOfChannels,n,sr),step=1/sr;
  for(let ch=0;ch<b.numberOfChannels;ch++){
   const src=b.getChannelData(ch),dst=out.getChannelData(ch);
   for(let i=0;i<n;i++){
    const t=i*step; let g=1;
    for(const w of wins){
     if(t>=w.a-rp&&t<=w.b+rp){
      const inA=t<w.a?1-(w.a-t)/rp:(t>w.b?1-(t-w.b)/rp:1);
      const k=Math.max(0,Math.min(1,inA));
      const gg=1-amt*k; if(gg<g)g=gg;
     }
    }
    dst[i]=src[i]*g;
   }
  }
  setBuf(c,out); try{S.dirty=true}catch(e){}
  return {ok:true,windows:wins.length,amount:amt};
 };
 AUDX.restore=function(c){
  if(!c._orig)return {ok:false,msg:"مفيش نسخة أصلية محفوظة"};
  if(c.type==="audio")c.buf=c._orig.audio||c.buf; else c.abuf=c._orig.media||c.abuf;
  c._orig=null; try{S.dirty=true}catch(e){}
  return {ok:true};
 };
 /* ---------- واجهة ---------- */
 function panel(c){
  let d=document.getElementById("audx");
  if(d)d.remove();
  d=document.createElement("div"); d.id="audx";
  d.style.cssText="position:fixed;inset:auto 8px 8px 8px;z-index:120;background:#121a2e;border:1px solid #ffffff26;border-radius:14px;padding:10px;direction:rtl;color:#e8eefc;font:700 12px Cairo,system-ui;box-shadow:0 -10px 40px #000b;max-height:70vh;overflow:auto";
  const row=(html)=>{const r=document.createElement("div");r.style.cssText="display:flex;align-items:center;gap:8px;margin:7px 0";r.innerHTML=html;d.appendChild(r);return r};
  const h=document.createElement("div");h.style.cssText="display:flex;align-items:center;gap:8px;margin-bottom:6px";
  h.innerHTML='<b style="flex:1">أدوات صوت — '+escT(c.name||"كليب")+'</b>';
  const x=document.createElement("button");x.textContent="✕";x.style.cssText="width:26px;height:26px;border-radius:8px;border:1px solid #ffffff2a;background:#0006;color:#cfd6ff";x.onclick=()=>d.remove();
  h.appendChild(x);d.appendChild(h);
  const st=document.createElement("div");st.style.cssText="color:#8fa0c8;font-size:11px;line-height:1.7;margin-bottom:4px";d.appendChild(st);
  const msg=t=>{st.textContent=t};
  const btn=(t,fn)=>{const b=document.createElement("button");b.textContent=t;b.style.cssText="flex:1;padding:7px 8px;border-radius:9px;border:1px solid #ffffff22;background:#1b2440;color:#e8eefc;font:700 12px Cairo,system-ui";b.onclick=()=>{try{fn()}catch(e){msg("خطأ: "+e.message)}};return b};
  /* بالانس */
  const pr=row('<span style="flex:0 0 74px">بالانس</span>');
  const pin=document.createElement("input");pin.type="range";pin.min="-1";pin.max="1";pin.step="0.05";pin.value=c.p.pan||0;pin.style.flex="1";
  const pv=document.createElement("b");pv.textContent=Math.round((c.p.pan||0)*100)+"%";pv.style.cssText="min-width:44px;text-align:center;direction:ltr";
  pin.oninput=()=>{AUDX.pan(c,+pin.value);pv.textContent=Math.round(c.p.pan*100)+"%";try{startAudio()}catch(e){}};
  pr.appendChild(pin);pr.appendChild(pv);
  /* تطبيع */
  const r2=row('<span style="flex:0 0 74px">تطبيع</span>');
  r2.appendChild(btn("طبّع الصوت",()=>{const r=AUDX.normalize(c);msg(r.ok?("القمة كانت "+r.peakDb+"dB → زوّدنا "+r.gainDb+"dB (الهدف -1dB)"):r.msg)}));
  r2.appendChild(btn("رجّع المستوى",()=>{AUDX.gainReset(c);msg("المستوى رجع زي ما كان")}));
  /* بوابة */
  const r3=row('<span style="flex:0 0 74px">بوابة ضجيج</span>');
  const gi=document.createElement("input");gi.type="range";gi.min="-70";gi.max="-20";gi.step="1";gi.value=-45;gi.style.flex="1";
  const gv=document.createElement("b");gv.textContent="-45dB";gv.style.cssText="min-width:52px;text-align:center;direction:ltr";
  gi.oninput=()=>gv.textContent=gi.value+"dB";
  r3.appendChild(gi);r3.appendChild(gv);r3.appendChild(btn("طبّق",()=>{const r=AUDX.gate(c,+gi.value);msg(r.ok?("البوابة قفلت "+r.cutPct+"% من العينات تحت "+r.thrDb+"dB"):r.msg);try{startAudio()}catch(e){}}));
  /* طبقة الصوت (pitch) — مستقلة عن سرعة الكليب */
  const r7=row('<span style="flex:0 0 74px">طبقة الصوت</span>');
  const pi=document.createElement("input");pi.type="range";pi.min="-12";pi.max="12";pi.step="1";pi.value=(c.p.pitch||0);pi.style.flex="1";
  const pv7=document.createElement("b");pv7.textContent=(c.p.pitch||0)+" نصف";pv7.style.cssText="min-width:52px;text-align:center;direction:rtl";
  pi.oninput=()=>pv7.textContent=pi.value+" نصف";
  r7.appendChild(pi);r7.appendChild(pv7);
  r7.appendChild(btn("طبّق",()=>{
   if(!window.PITCH)return msg("موديول الطبقة لسه بيحمّل");
   const r=PITCH.applyPitch(c,+pi.value);
   msg(r.ok?("الطبقة اتغيّرت "+r.semitones+" نصف نغمة · المدة "+(r.dur||0).toFixed(2)+"ث"):r.err);
   try{startAudio()}catch(e){}
  }));
  r7.appendChild(btn("رجّع",()=>{try{PITCH.reset(c);pi.value=0;pv7.textContent="0 نصف";msg("الطبقة رجعت للأصل")}catch(e){}}));
  /* تمديد الزمن — المدة تتغير والطبقة ثابتة */
  const r8=row('<span style="flex:0 0 74px">تمديد الزمن</span>');
  const ti=document.createElement("input");ti.type="range";ti.min="0.5";ti.max="2";ti.step="0.05";ti.value=(c.p.ts||1);ti.style.flex="1";
  const tv7=document.createElement("b");tv7.textContent="×"+(c.p.ts||1).toFixed(2);tv7.style.cssText="min-width:52px;text-align:center;direction:ltr";
  ti.oninput=()=>tv7.textContent="×"+Number(ti.value).toFixed(2);
  r8.appendChild(ti);r8.appendChild(tv7);
  r8.appendChild(btn("طبّق",()=>{
   if(!window.PITCH)return msg("موديول الطبقة لسه بيحمّل");
   const r=PITCH.applyStretch(c,+ti.value);
   msg(r.ok?("المدة بقت "+(r.dur||0).toFixed(2)+"ث والطبقة زي ما هي"):r.err);
   try{startAudio()}catch(e){}
  }));
  /* دكّ */
  const r4=row('<span style="flex:0 0 74px">دكّ</span>');
  const di=document.createElement("input");di.type="range";di.min="0";di.max="0.9";di.step="0.05";di.value=0.45;di.style.flex="1";
  const dv=document.createElement("b");dv.textContent="45%";dv.style.cssText="min-width:44px;text-align:center;direction:ltr";
  di.oninput=()=>dv.textContent=Math.round(di.value*100)+"%";
  r4.appendChild(di);r4.appendChild(dv);r4.appendChild(btn("دُكّ تحت الكلام",()=>{const r=AUDX.duck(c,+di.value);msg(r.ok?("اتعمل دكّ "+Math.round(r.amount*100)+"% على "+r.windows+" فترة كلام"):r.msg);try{startAudio()}catch(e){}}));
  /* دكّ حي (sidechain): مش بيحرق الصوت، بيحسب كل مرة من كليب الكلام */
  const r9=row('<span style="flex:0 0 74px">دكّ حي</span>');
  const sci=document.createElement("input");sci.type="range";sci.min="0.2";sci.max="0.95";sci.step="0.05";sci.value=(c.p.sc&&c.p.sc.amount)||0.6;sci.style.flex="1";
  const scv=document.createElement("b");scv.textContent=Math.round((sci.value)*100)+"%";scv.style.cssText="min-width:44px;text-align:center;direction:ltr";
  sci.oninput=()=>scv.textContent=Math.round(sci.value*100)+"%";
  r9.appendChild(sci);r9.appendChild(scv);
  r9.appendChild(btn("فعّل",()=>{
   if(!window.SIDECHAIN)return msg("موديول الدكّ لسه بيحمّل");
   const r=SIDECHAIN.set(c,{amount:+sci.value});
   msg(r.ok?("الدكّ الحي اتفعّل — بيتوطّى "+Math.round(r.sc.amount*100)+"% وقت الكلام على مسار تاني"):r.err);
   try{startAudio()}catch(e){}
  }));
  r9.appendChild(btn("إيقاف",()=>{try{SIDECHAIN.clear(c);msg("الدكّ الحي اتوقف")}catch(e){}}));
  /* أوتوميشن */
  const r6=row('<span style="flex:0 0 74px">أوتوميشن</span>');
  const cw=document.createElement("canvas");cw.width=300;cw.height=64;cw.style.cssText="flex:1;background:#0c1224;border:1px solid #ffffff1f;border-radius:8px;touch-action:none;direction:ltr";
  r6.appendChild(cw);
  const drawAuto=()=>{
   const g=cw.getContext("2d");g.clearRect(0,0,cw.width,cw.height);
   g.strokeStyle="#ffffff18";g.beginPath();g.moveTo(0,cw.height/2);g.lineTo(cw.width,cw.height/2);g.stroke();
   const A=c.p.autos||[],n=Math.max(1,A.length-1);
   g.strokeStyle="#6c8cff";g.lineWidth=2;g.beginPath();
   const px=t=>t/Math.max(.01,c.dur)*cw.width, py=v=>cw.height-6-v*(cw.height-12);
   g.moveTo(0,py(window.autoG(c,0)));
   for(let i=0;i<=40;i++){const t=c.dur*i/40;g.lineTo(px(t),py(window.autoG(c,t)))}
   g.stroke();
   A.forEach(p=>{g.fillStyle="#ffd166";g.beginPath();g.arc(px(p.t),py(p.v),4,0,7);g.fill()});
  };
  const hit=(x,y)=>{const A=c.p.autos||[];for(const p of A){const px=p.t/Math.max(.01,c.dur)*cw.width,py=cw.height-6-p.v*(cw.height-12);if(Math.hypot(px-x,py-y)<12)return p}return null};
  let drag=null;
  const pos=e=>{const r=cw.getBoundingClientRect();return {x:(e.clientX-r.left)*(cw.width/r.width),y:(e.clientY-r.top)*(cw.height/r.height)}};
  cw.addEventListener("pointerdown",e=>{
   const p=pos(e),h=hit(p.x,p.y);
   if(e.button===2||(h&&e.shiftKey)){if(h){c.p.autos=c.p.autos.filter(q=>q!==h);try{S.dirty=true}catch(_){};drawAuto();msg("نقطة اتشالت")}return}
   if(h){drag=h}
   else{const t=Math.max(0,Math.min(c.dur,p.x/cw.width*c.dur)),v=Math.max(0,Math.min(1,1-(p.y-6)/(cw.height-12)));drag=AUDX.autoAdd(c,t,v)}
   try{cw.setPointerCapture(e.pointerId)}catch(_){};drawAuto();
  });
  cw.addEventListener("pointermove",e=>{
   if(!drag)return; const p=pos(e);
   drag.t=Math.max(0,Math.min(c.dur,p.x/cw.width*c.dur));
   drag.v=Math.max(0,Math.min(1,1-(p.y-6)/(cw.height-12)));
   (c.p.autos||[]).sort((a,b)=>a.t-b.t); drawAuto();
  });
  cw.addEventListener("pointerup",()=>{if(drag){drag=null;try{S.dirty=true}catch(e){};try{startAudio()}catch(e){};msg("أوتوميشن: "+((c.p.autos||[]).length)+" نقطة")}});
  cw.addEventListener("contextmenu",e=>e.preventDefault());
  const ra=row(""); ra.appendChild(btn("امسح الأوتوميشن",()=>{AUDX.autoClear(c);drawAuto();msg("الأوتوميشن اتمسح")}));
  drawAuto();
  /* استرجاع */
  const r5=row("");
  r5.appendChild(btn("استرجاع الصوت الأصلي",()=>{const r=AUDX.restore(c);msg(r.ok?"الصوت رجع للأصل":"مفيش نسخة أصلية محفوظة");try{startAudio()}catch(e){}}));
  r5.appendChild(btn("قفل",()=>d.remove()));
  document.body.appendChild(d);
  return d;
 }

 /* ---------- أوتوميشن مستوى الصوت (keyframes) ---------- */
 window.autoG=function(c,t){
  const A=c&&c.p&&c.p.autos;
  if(!A||!A.length)return 1;
  if(t<=A[0].t)return A[0].v;
  if(t>=A[A.length-1].t)return A[A.length-1].v;
  for(let i=0;i<A.length-1;i++){
   if(t>=A[i].t&&t<=A[i+1].t){const d=A[i+1].t-A[i].t;if(d<=0)return A[i+1].v;const k=(t-A[i].t)/d;return A[i].v+(A[i+1].v-A[i].v)*k}
  }
  return 1;
 };
 AUDX.autoAdd=function(c,t,v){
  c.p.autos=c.p.autos||[];
  const q={t:Math.max(0,Math.min(c.dur,+t||0)),v:Math.max(0,Math.min(1,v==null?1:+v))};
  c.p.autos.push(q); c.p.autos.sort((a,b)=>a.t-b.t); try{S.dirty=true}catch(e){}; return q;
 };
 AUDX.autoClear=function(c){c.p.autos=[];try{S.dirty=true}catch(e){};return true};
 AUDX.autoAt=function(c,t){return window.autoG(c,t)};

 AUDX.panel=panel;
 /* زر في قائمة الزر الأيمن */
 function wrapCM(){
  if(typeof showCM!=="function"||showCM.__a7)return;
  const _s=showCM;const w=function(x,y,c){
   _s.apply(this,arguments);
   try{
    if(!c||(c.type!=="audio"&&c.type!=="media"))return;
    const el=document.getElementById("cm"); if(!el)return;
    const b=document.createElement("button");
    b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 12v3M8 8v9M12 5v14M16 9v7M20 11v3"/></svg><span>أدوات صوت</span>';
    b.onclick=()=>{try{hideCM()}catch(e){};panel(c)};
    el.insertBefore(b,el.lastElementChild?el.lastElementChild.previousElementSibling:null);
   }catch(e){}
  };w.__a7=1;showCM=w;window.showCM=w;
 }
 function boot(){wrapCM()}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(boot,340)); else setTimeout(boot,340);
 setTimeout(boot,1600);
 window.AUDX=AUDX;
})();
