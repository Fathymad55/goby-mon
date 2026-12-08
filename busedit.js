/* busedit.js — ناقل أوامر للمحرر الأساسي (index.html). نفس واجهة bus.js بالظبط
   (register/run/catalog/click/job/cancel/log) لكن الأوامر بتنفّذ على أدوات المحرر نفسه:
   البلاطات، المؤثرات الحقيقية، كاميرا المشهد، النص، والتايم لاين والتصدير. */
(function(){
 const REG=new Map(), LOG=[], JOBS=new Map(); let SEQ=1;
 function register(name,fn,meta){ if(typeof name!=='string'||!name)throw new Error('bad_command_name');
  if(typeof fn!=='function')throw new Error('bad_command_fn'); REG.set(name,{name:name,fn:fn,meta:meta||{}}); }
 function log(name,ok,error){ LOG.push({t:Date.now(),name:name,ok:ok,error:error||null}); if(LOG.length>300)LOG.shift(); }
 function run(name,args){ const e=REG.get(name); if(!e)return {ok:false,error:'unknown_command:'+name};
  if(e.meta&&e.meta.long)return start(name,args);
  try{ const out=e.fn(args||{}); log(name,true); return {ok:true,result:out}; }
  catch(err){ const m=String((err&&err.message)||err); log(name,false,m); return {ok:false,error:m}; } }
 function snap(j){ return {id:j.id,name:j.name,state:j.state,progress:j.progress,startedAt:j.started,endedAt:j.ended,
  durationMs:j.ended?j.ended-j.started:(Date.now()-j.started),error:j.error,result:j.result,notes:j.notes.slice(-20),args:j.args}; }
 function start(name,args){ const e=REG.get(name); if(!e)return {ok:false,error:'unknown_command:'+name};
  const id='job-'+SEQ++; const j={id:id,name:name,args:args||{},state:'running',started:Date.now(),ended:null,progress:null,error:null,result:null,notes:[],cancel:false};
  JOBS.set(id,j);
  const api={id:id,progress:function(p,n){if(typeof p==='number'&&isFinite(p))j.progress=Math.max(0,Math.min(1,p));if(n)j.notes.push({t:Date.now(),note:String(n)})},
   note:function(m){j.notes.push({t:Date.now(),note:String(m)})},unknown:function(m){j.state='unknown';if(m)j.notes.push({t:Date.now(),note:String(m)})},cancelled:function(){return j.cancel}};
  Promise.resolve().then(function(){return e.fn(j.args,api)}).then(function(r){j.result=(r===undefined?null:r);if(j.state==='running')j.state='done';j.ended=Date.now();log(name,true)})
   .catch(function(err){j.error=String((err&&err.message)||err);j.state='failed';j.ended=Date.now();log(name,false,j.error)});
  return {ok:true,jobId:id,state:'running'}; }
 function jobInfo(id){ const j=JOBS.get(id); if(!j)return {ok:false,error:'unknown_job:'+id}; return {ok:true,job:snap(j)}; }
 function jobList(){ const a=Array.from(JOBS.values()).sort(function(x,y){return y.started-x.started;}).slice(0,50).map(snap); return {ok:true,count:a.length,jobs:a}; }
 function cancel(id){ const j=JOBS.get(id); if(!j)return {ok:false,error:'unknown_job:'+id}; if(j.ended)return {ok:true,state:j.state,note:'already_finished'}; j.cancel=true; return {ok:true,state:j.state,note:'cancel_requested'}; }
 function catalog(){ return Array.from(REG.values()).map(function(e){return {name:e.name,args:e.meta.args||{},long:!!e.meta.long,desc:e.meta.desc||''}}); }
 function click(id){ const el=document.getElementById(id); if(!el)throw new Error('no_element:'+id); el.click(); return id; }
 function nrm(t){ return String(t||'').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g,'').replace(/\u0640/g,'')
  .replace(/[\u0623\u0625\u0622]/g,'\u0627').replace(/\u0629/g,'\u0647').replace(/\u0649/g,'\u064A').replace(/\u0621/g,'').replace(/\s+/g,' ').trim(); }
 function findIn(list,q,fields){ q=nrm(q); if(!q)return null; const F=fields||['id','ar'];
  let f=list.find(function(x){return F.some(function(k){return nrm(x[k])===q})}); if(f)return f;
  return list.find(function(x){return F.some(function(k){return nrm(x[k]).indexOf(q)>=0||q.indexOf(nrm(x[k]))>=0})})||null; }
 function num(v,d){ const n=Number(v); return isFinite(n)?n:d; }

 /* ---------- التايم لاين ---------- */
 register('timeline.info',function(){ return {clips:(S.clips||[]).length,tracks:(S.tracks||[]).length,playhead:+(S.t||0).toFixed(3),dur:+(S.dur||0).toFixed(3),w:S.w,h:S.h,fps:(typeof FPS==='function'?FPS():30)}; },{desc:'معلومات التايم لاين'});
 register('timeline.seek',function(a){ const t=Math.max(0,Math.min(S.dur,num(a.t,0))); seek(t); return {playhead:+(S.t||0).toFixed(3)}; },{args:{t:'seconds'},desc:'حرّك راس القراءة'});
 register('playback.toggle',function(){ if(S.playing){pause();return {playing:false}} play(); return {playing:true}; },{desc:'شغّل أو وقّف'});
 register('timeline.undo',function(){ undo(); return {ok:1}; },{desc:'رجوع'});
 register('timeline.redo',function(){ redoStep(); return {ok:1}; },{desc:'تكرار'});
 register('clip.delete',function(a){ const q=String(a.name||'').trim(); const c=(typeof sel==='function'&&sel())||null;
  let target=c; if(q&&(!target||((target.name||'')+(target.text||'')).indexOf(q)<0)){ target=(S.clips||[]).slice().reverse().find(function(x){return String((x.name||'')+(x.text||'')).indexOf(q)>=0})||target; }
  if(!target)throw new Error('no_clip'); const id=target.id; snap(); S.clips=S.clips.filter(function(x){return x.id!==id}); buildTL(); insp(); req(); return {removed:id}; },{args:{name:'clip name'},desc:'احذف كليب'});

 /* ---------- البلاطات ---------- */
 register('plate.list',function(){ return (window.PLATES||[]).map(function(p){return {id:p.id,ar:p.ar,licence:p.licence}}); },{desc:'مكتبة البيئات'});
 register('plate.add',function(a){ const q=String(a.plate||'').trim(); const L=window.PLATES||[];
  let p=findIn(L,q);
  if(!p)throw new Error('no_plate'); const at=num(a.at,S.t||0); const dur=num(a.dur,Math.max(S.defDur||5,S.dur-at));
  const r=addPlate(p); if(!r)throw new Error('plate_failed'); r.start=at; r.dur=dur; buildTL(); req();
  return {id:r.id,plate:p.id,ar:p.ar,at:at,dur:dur}; },{args:{plate:'plate id or name',at:'seconds',dur:'seconds'},desc:'حط بيئة مشهد على التايم لاين'});
 register('plate.swap',function(a){ const q=String(a.plate||'').trim(),to=String(a.to||'').trim(); const L=window.PLATES||[];
  const from=L.find(function(x){return x.id===q||x.ar===q}); const dest=L.find(function(x){return x.id===to||x.ar===to});
  if(!from)throw new Error('no_plate'); if(!dest)throw new Error('no_target_plate');
  const cs=(S.clips||[]).slice(); let n=0;
  cs.forEach(function(c){ if(c.plate===from.id||(c.type==='media'&&c.src===from.file)){ c.src=dest.file; c.plate=dest.id; c.n=[dest.ar]; n++; } });
  if(!n)throw new Error('plate_not_on_timeline'); snap(); S.clips=cs; buildTL(); req(); return {from:from.id,to:dest.id,swapped:n}; },{args:{plate:'current',to:'new'},desc:'بدّل صورة بيئة'});

 /* ---------- المؤثرات الحقيقية ---------- */
 register('sfx.list',function(){ return (window.SFX||[]).map(function(s){return {id:s.id,ar:s.ar,dur:s.dur,licence:s.licence,author:s.author}}); },{desc:'مكتبة المؤثرات الحقيقية'});
 register('sfx.place',function(a){ const q=String(a.name||'').trim(); const L=window.SFX||[];
  const s=findIn(L,q);
  if(!s)throw new Error('no_sfx'); const at=Math.max(0,num(a.at,S.t||0)); const lvl=Math.max(0,Math.min(1,num(a.level,0.35)));
  const r=addSfx(s,at,lvl); if(!r)throw new Error('sfx_failed'); buildTL(); req();
  return {id:r.id,sfx:s.id,ar:s.ar,at:at,dur:r.dur,level:lvl,licence:s.licence}; },{args:{name:'sfx id or name',at:'seconds',level:'0..1'},desc:'حط مؤثر حقيقي على لحظة'});
 register('sfx.placed',function(){ return (S.clips||[]).filter(function(c){return !!c.sfx}).map(function(c){return {id:c.id,sfx:c.sfx,at:+(c.start||0).toFixed(2),level:c.p&&c.p.vol}}); },{desc:'المؤثرات المحطوطة'});

 /* ---------- كاميرا المشهد ---------- */
 register('cam.list',function(){ return Object.keys(CAMPRESET).map(function(k){return {id:k,ar:CAMPRESET[k][0]}}); },{desc:'بريسِتس الكاميرا'});
 register('cam.preset',function(a){ const id=String(a.preset||a.name||'').trim(); const key=Object.keys(CAMPRESET).find(function(k){return k===id||nrm(CAMPRESET[k][0])===nrm(id)||nrm(CAMPRESET[k][0]).indexOf(nrm(id))>=0})||null;
  if(!key)throw new Error('no_preset'); let c=(typeof sel==='function'&&sel())||null;
  if(!c||['media','bg','shape','text','studio'].indexOf(c.type)<0)c=(S.clips||[]).slice().reverse().find(function(x){return ['media','bg','shape','text','studio'].indexOf(x.type)>=0})||null;
  if(!c)throw new Error('no_clip_selected');
  const r=camPreset(c,key); if(!r)throw new Error('cam_failed'); return {preset:key,ar:CAMPRESET[key][0],clip:c.id}; },{args:{preset:'preset id or arabic name'},desc:'طبّق حركة كاميرا على العنصر المحدد'});

 /* ---------- النص ---------- */
 register('text.params',function(a){ const c=(typeof sel==='function'&&sel())||null; if(!c||c.type!=='text')throw new Error('no_text_selected');
  snap(); const keys=['size','col','weight','it','al','lh','ls','shc','shb','stroke','stroke2','hollow','sw','glow','ext','pill','grad'];
  const done={}; keys.forEach(function(k){ if(a[k]!==undefined&&a[k]!==null){ c.p[k]=(k==='it'||k==='hollow')?!!a[k]:a[k]; done[k]=c.p[k]; } });
  if(a.text!==undefined)c.text=String(a.text); insp(); req(); return {clip:c.id,set:done}; },{args:{size:'px',col:'#hex',lh:'1.3',ls:'0',weight:'100..900',al:'c|l|r',hollow:'bool'},desc:'عدّل معاملات النص المحدد'});

 /* ---------- التصدير ---------- */
 register('timeline.exportWasm',function(a,api){ const t0=num(a.t0,0),t1=num(a.t1,S.dur); if(api)api.progress(0.02,'بدء التصدير');
  return fastExport({mul:100,container:'mp4',vc:S.vcodec||'avc',t0:t0,t1:t1}).then(function(r){ if(api)api.progress(1,'خلص'); return {exported:!!r}; }); },{long:true,args:{t0:'seconds',t1:'seconds'},desc:'صدّر فيديو MP4'});

 /* ---------- أدوات ---------- */
 register('tool.open',function(a){ const id=String(a.tool||'').trim(); if(!id)throw new Error('need_tool');
  if(window.SHTOOLS&&SHTOOLS.open){ SHTOOLS.open(id); return {opened:id}; } throw new Error('no_tool_rail'); },{args:{tool:'tool id'},desc:'افتح أداة'});

 /* طبقة توسيع فوق bus.js: لو الناقل موجود نسجّل أوامرنا عليه من غير ما نستبدله */
 if(window.BUS&&typeof window.BUS.register==='function'){
  var _n=0;
  REG.forEach(function(e){ try{ window.BUS.register(e.name,e.fn,e.meta); _n++; }catch(x){} });
  window.BUSEDIT_ADDED=_n;
 } else {
  window.BUS={register:register,run:run,start:start,catalog:catalog,click:click,job:jobInfo,jobs:jobList,cancel:cancel,log:function(){return LOG.slice()}};
 }
})();
