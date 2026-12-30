/* otrk-ui.js — واجهة التتبّع العام: بتسحب مستطيل حوالين أي عنصر على الفريم،
   والبرنامج بيتبعه في الكليب ويولّد شكل بيتحرك معاه (كيفريمات x/y).
   التتبّع نفسه في objtrack.js (مطابقة قالب NCC على نسخة مصغّرة). */
(function(){
 if(!window.OTRK)return;
 const prevEl=()=>document.getElementById('prev');
 const cvEl=()=>document.getElementById('cv');

 /* أشكال الاستيكر المتتبَّع — بنستخدم أشكال المحرر نفسها (effects.js) */
 const KIND_KEY='goby.otrk.kind';
 /* SHAPES معرّفة في effects.js بـconst، يعني مش على window — بنقراها كمعرّف عام */
 function shapesObj(){try{if(typeof SHAPES!=='undefined')return SHAPES}catch(e){}return (window.SHAPES||{star:'نجمة',circle:'دائرة'})}
 function kindList(){try{return Object.keys(shapesObj())}catch(e){return ['star']}}
 function shapeName(k){try{return shapesObj()[k]||k}catch(e){return k}}
 function kindGet(){try{const k=localStorage.getItem(KIND_KEY);return (k&&kindList().includes(k))?k:'star'}catch(e){return 'star'}}
 function kindSet(k){try{localStorage.setItem(KIND_KEY,k)}catch(e){}}
 function kindRow(cur,cb){
  const wrap=document.createElement('div');
  wrap.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:6px 0';
  kindList().forEach(function(k){
   const b=document.createElement('button');
   b.type='button';b.title=shapeName(k);
   b.style.cssText='width:34px;height:34px;padding:0;border-radius:9px;cursor:pointer;background:#15161e;border:2px solid '+(k===cur?'#7c3aed':'#2a3444');
   const cv=document.createElement('canvas');cv.width=34;cv.height=34;
   try{drawShape(cv.getContext('2d'),k,17,17,23,23,'#ffd166',true)}catch(e){}
   b.appendChild(cv);
   b.onclick=function(){cb(k)};
   wrap.appendChild(b);
  });
  return wrap;
 }

 /* مستطيل الفيديو جوه المشهد (منسوب للمشهد 0..1) — نفس حساب الرسم في app.js
    للميديا: الفيديو بيترسم في النص بمقياس fit×(sc). بنستخدمه في الاتجاهين:
    من المشهد لفريم الفيديو (وقت السحب) ومن فريم الفيديو للمشهد (وقت الكيفريمات). */
 function mediaRect(c){
  const el=c&&c.el;if(!el)return null;
  const iw=el.videoWidth||el.naturalWidth||el.width||0,ih=el.videoHeight||el.naturalHeight||el.height||0;
  if(!iw||!ih)return null;
  const w=S.w,h=S.h,P=c.p||{};
  const k=(P.fit==="width"?w/iw:(P.fit==="contain"?Math.min:Math.max)(w/iw,h/ih))*(P.sc||1);
  const dw=iw*k,dh=ih*k;
  return {x:(w/2-dw/2+((P.x??.5)-.5)*w)/w,y:(h/2-dh/2+((P.y??.5)-.5)*h)/h,w:dw/w,h:dh/h};
 }

 /* سحب المستطيل على المعاينة. بترجع مستطيل بِنِسَب فريم الفيديو أو null. */
 function pickBox(c){
  return new Promise(function(res){
   const cv=cvEl(),host=prevEl()||cv&&cv.parentElement;
   if(!cv||!host)return res(null);
   const mr=mediaRect(c);
   if(!mr)return res(null);
   const ov=document.createElement('div');
   ov.id='otrkPick';
   ov.style.cssText='position:absolute;inset:0;z-index:70;cursor:crosshair;background:rgba(6,10,18,.42);touch-action:none';
   const rc=document.createElement('div');
   rc.style.cssText='position:absolute;display:none;border:2px solid #ff2d55;background:rgba(255,45,85,.14);box-shadow:0 0 0 9999px rgba(6,10,18,.28)';
   const tip=document.createElement('div');
   tip.style.cssText='position:absolute;top:10px;left:50%;transform:translateX(-50%);background:#0e131c;color:#dfe9ff;font:800 13px CairoSB,sans-serif;padding:7px 12px;border-radius:9px;white-space:nowrap;direction:rtl';
   tip.textContent='اسحب مستطيل حوالين العنصر اللي عايز تربطه (Esc للإلغاء)';
   ov.appendChild(rc);ov.appendChild(tip);
   host.appendChild(ov);
   const b0=cv.getBoundingClientRect(),o0=ov.getBoundingClientRect();
   let st=null;
   const norm=function(e){
    const b=cv.getBoundingClientRect();
    return {x:Math.max(0,Math.min(1,(e.clientX-b.left)/Math.max(1,b.width))),y:Math.max(0,Math.min(1,(e.clientY-b.top)/Math.max(1,b.height)))};
   };
   const drawRect=function(a,b){
    const o=ov.getBoundingClientRect(),bb=cv.getBoundingClientRect();
    const x0=bb.left-o.left+Math.min(a.x,b.x)*bb.width,y0=bb.top-o.top+Math.min(a.y,b.y)*bb.height;
    const w=Math.abs(a.x-b.x)*bb.width,h=Math.abs(a.y-b.y)*bb.height;
    rc.style.display='block';rc.style.left=x0+'px';rc.style.top=y0+'px';rc.style.width=w+'px';rc.style.height=h+'px';
   };
   const done=function(v){try{ov.remove()}catch(e){}document.removeEventListener('keydown',key);res(v)};
   const key=function(e){if(e.key==='Escape')done(null)};
   document.addEventListener('keydown',key);
   ov.addEventListener('pointerdown',function(e){e.preventDefault();st=norm(e);ov.setPointerCapture(e.pointerId);drawRect(st,st)});
   ov.addEventListener('pointermove',function(e){if(!st)return;drawRect(st,norm(e))});
   ov.addEventListener('pointerup',function(e){
    if(!st)return done(null);
    const en=norm(e);
    const x=Math.min(st.x,en.x),y=Math.min(st.y,en.y),w=Math.abs(en.x-st.x),h=Math.abs(en.y-st.y);
    st=null;
    if(w<0.02||h<0.02){tip.textContent='المستطيل صغير أوي — جرّب تاني';setTimeout(function(){done(null)},900);return}
    /* من المشهد لفريم الفيديو */
    const vx=(x-mr.x)/mr.w,vy=(y-mr.y)/mr.h,vw=w/mr.w,vh=h/mr.h;
    const cl=function(v){return Math.max(0,Math.min(1,v))};
    const v={x:cl(vx),y:cl(vy),w:Math.min(1-cl(vx),vw),h:Math.min(1-cl(vy),vh)};
    done(v);
   });
  });
 }

 /* ينفّذ التتبّع ويولّد الشكل المتتبَّع */
 async function go(c){
  if(!c||c.type!=='media')return toast('اختار كليب فيديو الأول');
  if(!c.el||!c.el.videoWidth)return toast('الفيديو لسه مش محمّل');
  const vbox=await pickBox(c);
  if(!vbox)return;
  const mr=mediaRect(c);
  /* بنتبّع على عنصر فيديو مستقل بنفس المصدر، مش على عنصر المعاينة —
     عنصر المعاينة بيتحرّك مع الرسم فالسيك بيتلخبط والتتبّع بيعلّق. */
  const src=(c.el&&(c.el.currentSrc||c.el.src))||c.src||'';
  if(!src)return toast('مش لاقي مصدر الفيديو');
  const tv=document.createElement('video');
  tv.muted=true;tv.playsInline=true;tv.preload='auto';tv.src=src;
  const okLoad=await new Promise(function(res){
   const tm=setTimeout(function(){res(false)},15000);
   tv.onloadedmetadata=function(){clearTimeout(tm);res(true)};
   tv.onerror=function(){clearTimeout(tm);res(false)};
  });
  if(!okLoad)return toast('مقدرتش أحمّل الفيديو للتتبّع');
  const tip=document.createElement('div');
  tip.style.cssText='position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:9999;background:#0e131c;color:#dfe9ff;font:800 14px CairoSB,sans-serif;padding:10px 16px;border-radius:10px;direction:rtl';
  tip.textContent='بيتتبّع… 0%';document.body.appendChild(tip);
  let r=null;
  try{
   r=await OTRK.track(tv,vbox,{fps:8,width:320,onProgress:function(f){tip.textContent='بيتتبّع… '+Math.round(f*100)+'%'}});
  }catch(e){tip.remove();try{tv.remove()}catch(_){}return toast('التتبّع فشل: '+((e&&e.message)||e))}
  tip.remove();try{tv.remove()}catch(_){}
  const sp=c.p.speed||1,inT=c.p.in||0;
  const kx=[],ky=[];
  (r.samples||[]).forEach(function(s){
   const lt=(s.t-inT)/sp;
   if(lt<-0.001||lt>c.dur+0.001)return;
   const t=+Math.max(0,Math.min(c.dur,lt)).toFixed(3);
   const sx=+(mr.x+s.x*mr.w).toFixed(4),sy=+(mr.y+s.y*mr.h).toFixed(4);
   if(kx.length&&Math.abs(kx[kx.length-1][0]-t)<0.02){kx[kx.length-1][1]=sx;ky[ky.length-1][1]=sy;return}
   kx.push([t,sx,'lin']);ky.push([t,sy,'lin']);
  });
  if(kx.length<2)return toast('التتبّع رجع أقل من عيّمتين — جرّب مستطيل أوضح');
  /* حجم الشكل نص حجم المستطيل اللي اتسحب، عشان يبان استيكر على الجسم مش يغطيه */
  const bw=Math.max(.04,Math.min(.35,vbox.w*mr.w*.5)),bh=Math.max(.04,Math.min(.35,vbox.h*mr.h*.5*S.h/S.w));
  const n={type:'shape',track:'shape',kind:kindGet(),start:c.start,dur:c.dur,
   p:{col:'#ffd166',w:+bw.toFixed(3),h:+bh.toFixed(3),x:kx[0][1],y:ky[0][1],soft:true,float:false},trIn:'none'};
  n.kf={x:kx,y:ky};
  addClip(n,true);
  try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}
  const bad=(r.n||0)-(r.good||0);
  toast('تم التتبّع — '+(r.good||0)+' من '+(r.n||0)+' عيّنة'+(bad?(' ('+bad+' ضعيفة)'):''));
 }

 /* زرار التتبّع في لوحة الخصائص لأي كليب فيديو */
 function addBtn(){
  const c=(typeof sel==='function')?sel():null;
  const el=document.getElementById('insp');
  if(!el)return;
  const old=document.getElementById('otrkBtn');
  if(!c||c.type!=='media'){if(old)old.remove();return}
  if(old)return;
  const wrap=document.createElement('div');
  wrap.id='otrkBtn';
  wrap.style.cssText='margin:8px 0 10px';
  const b=document.createElement('button');
  b.id='otrkGo';
  b.textContent='🎯 تتبّع عنصر — اربط شكل بحركة الجسم';
  b.style.cssText='width:100%;padding:11px 10px;border:0;border-radius:10px;background:#7c3aed;color:#fff;font:800 13px CairoSB,sans-serif;cursor:pointer';
  b.onclick=function(){go(c)};
  const lab=document.createElement('div');
  lab.textContent='شكل الاستيكر';
  lab.style.cssText='font:700 11px CairoSB,sans-serif;color:#9fb3c8;margin:8px 0 2px;direction:rtl';
  wrap.appendChild(lab);
  wrap.appendChild(kindRow(kindGet(),function(k){kindSet(k);try{insp()}catch(e){}}));
  wrap.appendChild(b);
  const hint=document.createElement('div');
  hint.textContent='اسحب مستطيل حوالين العنصر على الفريم، والبرنامج يتبعه ويحط نجمة بتتحرك معاه.';
  hint.style.cssText='font:700 11px CairoSB,sans-serif;color:#9fb3c8;margin-top:5px;line-height:1.5;direction:rtl';
  wrap.appendChild(hint);
  el.insertBefore(wrap,el.firstChild);
 }
 /* أي إعادة رسم للوحة الخصائص بتمسح الزرار، فالمراقب بيرجّعه بعد كل تحديث —
    وده مستقل عن أي غلاف تاني بيلف insp في باقي الملفات. */
 /* شكل أي كليب شكل (منهم الاستيكر المتتبَّع) يتغيّر من لوحة الخصائص */
 function kindPick(){
  const el=document.getElementById('insp');
  if(!el)return;
  let c=null;try{c=(typeof sel==='function')?sel():null}catch(e){}
  const sig=(c&&c.type==='shape')?(c.id+':'+(c.kind||'')):'';
  if(el.dataset.otrkKind===sig&&document.getElementById('otrkKind'))return;
  el.dataset.otrkKind=sig;
  const old=document.getElementById('otrkKind');
  if(old)old.remove();
  if(!sig)return;
  const box=document.createElement('div');box.id='otrkKind';
  const lab=document.createElement('div');lab.textContent='الشكل';
  lab.style.cssText='font:700 12px CairoSB,sans-serif;color:#dfe9ff;margin:8px 0 2px;direction:rtl';
  box.appendChild(lab);
  box.appendChild(kindRow(c.kind||'star',function(k){
   c.kind=k;kindSet(k);
   try{buildTL()}catch(e){}try{insp()}catch(e){}try{req()}catch(e){}
   try{toast('الشكل: '+shapeName(k))}catch(e){}
  }));
  el.insertBefore(box,el.firstChild);
 }

 function watch(){
  const el=document.getElementById('insp');
  if(!el){setTimeout(watch,400);return}
  try{new MutationObserver(function(){try{addBtn()}catch(e){}try{kindPick()}catch(e){}}).observe(el,{childList:true})}catch(e){}
  try{addBtn()}catch(e){}try{kindPick()}catch(e){}
 }
 watch();
 window.OTRKUI={go:go,mediaRect:mediaRect,pickBox:pickBox};
})();
