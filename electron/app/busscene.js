/* busscene.js — أوامر المشهد 3D على ناقل الأوامر (للجسر والمساعد).
   scene.open / scene.camera.keyframes / scene.effect.add / scene.state
   الكاميرا هي كاميرا المحرّك الحقيقية (S.cam3 + S.camK3 من cam3d.js)، والأرض طبقة مستطيل
   متعلّمة 3D، والمؤثرات من طبقات OVER نفسها. */
(function(){
 const R=(n,f,m)=>{try{window.BUS.register(n,f,m)}catch(e){}};
 if(!window.BUS||!window.BUS.register)return;
 const R2D=180/Math.PI;

 function camState(){const c=(typeof S!=='undefined'&&S.cam3)||{};return {on:!!c.on,az:+(c.az||0),el:+(c.el||0),d:+(c.d||1),roll:+(c.roll||0),fov:(c.fov!=null?+c.fov:50)}}
 function keys(){return (S.camK3||[]).map(function(k){return {t:+k.t,v:Object.assign({},k.v),e:k.e||'ease',position:k.pos||null,target:k.target||null}})}
 function effList(){return (S.clips||[]).filter(function(c){return c.type==='fx'}).map(function(c){return {id:c.id,kind:c.kind,start:c.start,dur:c.dur}})}
 function ground(){const g=(S.clips||[]).find(function(c){return c.p&&c.p._ground});return g?{id:g.id,kind:g.kind,start:g.start,dur:g.dur}:null}


 /* حماية: لو buildTL وقع بسبب كليب ناقص بيانات، نصلّح الكليبات الناقصة ونعيد المحاولة مرة. */
 function sanitizeClips(){
  const fixed=[];
  S.tracks=Array.isArray(S.tracks)?S.tracks:[];
  (S.clips||[]).forEach(function(c){
   let ch=0;
   if(!c.p||typeof c.p!=='object'){c.p={};ch=1}
   if(!isFinite(+c.start)){c.start=0;ch=1}
   if(!isFinite(+c.dur)||+c.dur<=0){c.dur=S.defDur||5;ch=1}
   if(!S.tracks.some(function(t){return t.id===c.track})){
    const k=c.type==='audio'?'audio':(c.type==='text'?'text':(c.type==='shape'?'shape':(c.type==='fx'?'fx':'media')));
    let t=S.tracks.find(function(x){return x.k===k});
    if(!t){try{t=newTrack(k)}catch(e){t=null}}
    if(t){c.track=t.id;ch=1}
   }
   if(ch)fixed.push(c.id);
  });
  return fixed;
 }
 function safeBuild(){
  try{buildTL();return null}catch(e1){
   let fx=[];try{fx=sanitizeClips()}catch(e){}
   try{buildTL();return {repaired:fx,first:String(e1&&e1.message||e1)}}catch(e2){
    const err=new Error('buildTL_failed: '+String(e2&&e2.message||e2)+' | at '+String((e2&&e2.stack)||'').split('\n').slice(1,4).join(' < ').slice(0,300));
    throw err;
   }
  }
 }

 function openImpl(a){
  const tool=(a&&a.tool)||'objects3d';
  let opened=false;
  try{ if(window.STU&&STU.open){STU.open();opened=true} }catch(e){}
  let g=(S.clips||[]).find(function(c){return c.p&&c.p._ground});
  if(!g){
   g=addClip({type:'shape',kind:'rect',dur:Math.max(4,S.dur||6),p:{x:.5,y:.82,w:1.6,h:.42,col:'#2a3444',_ground:1,d3:true,z3:0}});
   g.start=0; g.p.d3=true; g.p.z3=0;
  }
  for(const c of (S.clips||[])){
   if(c===g)continue;
   if(c.type!=='audio'&&c.type!=='fx'){ c.p=c.p||{}; c.p.d3=true; if(c.p.z3===undefined)c.p.z3=0; }
  }
  S.cam3=Object.assign({on:true,az:-18,el:8,d:5.2,roll:0,fov:50},(S.cam3||{}),{on:true});
  try{ if(window.CAM3&&CAM3.paint)CAM3.paint(); }catch(e){}
  const rep=safeBuild();req();
  S.cam3.on=true;
  return {repaired:rep,opened:opened,tool:tool,camera:camState(),ground:ground(),keyframes:keys()};
 }
 R('scene.open',function(a){try{return openImpl(a)}catch(e){throw new Error(String(e&&e.message||e)+' | at '+String((e&&e.stack)||'').split('\n').slice(1,4).join(' < ').slice(0,300))}},{args:{tool:'string: tool id'},desc:'افتح مشهد 3D: كاميرا + أرض افتراضية'});

 R('scene.camera.keyframes',function(a){
  const list=(a&&(a.keys||a.keyframes))||[];
  if(!Array.isArray(list)||list.length<2)throw new Error('need_two_keyframes');
  const out=[];
  for(const k of list){
   const t=+(k.t||0);
   let v={az:0,el:0,d:1,roll:0,fov:50};
   if(k.position){
    const p=k.position, tg=k.target||{x:0,y:0,z:0};
    const dx=(+p.x||0)-(+tg.x||0), dy=(+p.y||0)-(+tg.y||0), dz=(+p.z||0)-(+tg.z||0);
    const d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
    v.d=+(d/((a&&a.unit)||1)).toFixed(3);
    v.az=+(Math.atan2(dx,dz)*R2D).toFixed(2);
    v.el=+(Math.asin(Math.max(-1,Math.min(1,dy/d)))*R2D).toFixed(2);
   } else {
    v={az:+(k.az||0),el:+(k.el||0),d:(k.d!=null?+k.d:1),roll:+(k.roll||0),fov:(k.fov!=null?+k.fov:50)};
   }
   out.push({t:t,v:v,e:(k.ease||k.e||'ease'),pos:k.position||null,target:k.target||null});
  }
  out.sort(function(x,y){return x.t-y.t});
  S.camK3=out;
  /* نفس الحركة على كاميرا المعاينة 2D كمان، عشان المشهد يتحرك فعليًا في المعاينة والتصدير
     حتى لو مسار WebGL مش شغال على الجهاز */
  const W=S.w||1080, H=S.h||1920;
  S.camK=out.map(function(k){
   const az=+k.v.az||0, el=+k.v.el||0, d=+k.v.d||1;
   return {t:k.t, x:+(W/2 + (az/45)*W*.18).toFixed(2), y:+(H/2 - (el/45)*H*.12).toFixed(2),
    z:+Math.max(.6,Math.min(2.2,1.9/d)).toFixed(3), rot:0};
  });
  S.cam={x:W/2,y:H/2,z:1,rot:0};
  S.cam3=Object.assign({on:true,az:0,el:0,d:1,roll:0,fov:50},(S.cam3||{}),{on:true});
  req();
  return {keyframes:keys(),camera:camState()};
 },{args:{keys:'array: [{t,position:{x,y,z},target:{x,y,z},ease}]'},desc:'كي فريمات كاميرا (وقت + مكان + هدف)'});

 R('scene.effect.add',function(a){
  const kind=String((a&&a.kind)||'rain');
  const OV=(typeof OVER!=='undefined'&&OVER)?OVER:(window.OVER||null);
  if(!OV||!OV[kind])throw new Error('unknown_effect:'+kind);
  const at=(a&&a.at!=null)?+a.at:(S.t||0);
  const dur=(a&&a.dur!=null)?+a.dur:Math.max(2,(S.dur||4)-at);
  const c=addClip({type:'fx',kind:kind,dur:dur,p:{}}); c.start=at;
  buildTL();req();
  return {id:c.id,kind:kind,start:c.start,dur:c.dur};
 },{args:{kind:'string: rain|snow|fog|sunrays|flare|daynight|lightning',at:'seconds',dur:'seconds'},desc:'أضف مؤثر بصري على المشهد'});

 R('scene.state',function(){
  return {camera:camState(),keyframes:keys(),effects:effList(),ground:ground(),
   clips3d:(S.clips||[]).filter(function(c){return c.p&&c.p.d3}).map(function(c){return {id:c.id,type:c.type,kind:c.kind||null,z3:c.p.z3||0}})};
 },{desc:'حالة المشهد: الكاميرا والكي فريمات والمؤثرات والأرض'});
})();
