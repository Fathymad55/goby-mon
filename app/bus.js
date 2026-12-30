/* bus.js — ناقل أوامر واحد للتطبيق + نموذج شغل طويل (jobs).
   - كل أمر ليه اسم ثابت ووسائط واضحة؛ الواجهة والمساعد والجسر بينادوا نفس الناقل.
   - الأمر الطويل بيرجع jobId فورًا، والشغل بيكمل، وحالته بتتسأل بأمر تاني.
   - مفيش تقدّم وهمي: التقدّم بيتسجل بس لما الأمر نفسه يبلّغ عنه،
     ولو الأمر مش قادر يبلّغ بيدّي state="unknown" صريحة. */
(function(){
 const REG=new Map(), LOG=[], JOBS=new Map();
 let JOBSEQ=1;

 function register(name,fn,meta){
  if(typeof name!=='string'||!name)throw new Error('bad_command_name');
  if(typeof fn!=='function')throw new Error('bad_command_fn');
  REG.set(name,{name:name,fn:fn,meta:meta||{}});
 }
 function okLog(name){ LOG.push({t:Date.now(),name:name,ok:true}); if(LOG.length>300)LOG.shift(); }
 function errLog(name,msg){ LOG.push({t:Date.now(),name:name,ok:false,error:msg}); if(LOG.length>300)LOG.shift(); }

 function run(name,args){
  const e=REG.get(name);
  if(!e)return {ok:false,error:'unknown_command:'+name};
  if(e.meta&&e.meta.long)return start(name,args);
  let out;
  try{ out=e.fn(args||{}); }
  catch(err){ const m=String((err&&err.message)||err); errLog(name,m); return {ok:false,error:m}; }
  okLog(name); return {ok:true,result:out};
 }

 function snap(j){
  return {id:j.id,name:j.name,state:j.state,progress:j.progress,startedAt:j.started,endedAt:j.ended,
   durationMs:j.ended?j.ended-j.started:(Date.now()-j.started),error:j.error,result:j.result,notes:j.notes.slice(-20),args:j.args};
 }
 function start(name,args){
  const e=REG.get(name);
  if(!e)return {ok:false,error:'unknown_command:'+name};
  const id='job-'+JOBSEQ++;
  const j={id:id,name:name,args:args||{},state:'running',started:Date.now(),ended:null,progress:null,error:null,result:null,notes:[],cancel:false};
  JOBS.set(id,j);
  const api={
   id:id,
   progress:function(p,note){
    if(typeof p==='number'&&isFinite(p))j.progress=Math.max(0,Math.min(1,p));
    if(note)j.notes.push({t:Date.now(),note:String(note)});
   },
   note:function(m){ j.notes.push({t:Date.now(),note:String(m)}); },
   unknown:function(m){ j.state='unknown'; if(m)j.notes.push({t:Date.now(),note:String(m)}); },
   cancelled:function(){ return j.cancel; }
  };
  Promise.resolve().then(function(){ return e.fn(j.args,api); }).then(function(res){
   j.result=(res===undefined?null:res);
   if(j.state==='running')j.state='done';
   j.ended=Date.now(); okLog(name);
  }).catch(function(err){
   j.error=String((err&&err.message)||err); j.state='failed'; j.ended=Date.now(); errLog(name,j.error);
  });
  return {ok:true,jobId:id,state:'running'};
 }

 function jobInfo(id){ const j=JOBS.get(id); if(!j)return {ok:false,error:'unknown_job:'+id}; return {ok:true,job:snap(j)}; }
 function jobList(){ const a=Array.from(JOBS.values()).sort(function(x,y){return y.started-x.started;}).slice(0,50).map(snap); return {ok:true,count:a.length,jobs:a}; }
 function cancel(id){ const j=JOBS.get(id); if(!j)return {ok:false,error:'unknown_job:'+id};
  if(j.ended)return {ok:true,state:j.state,note:'already_finished'};
  j.cancel=true; j.notes.push({t:Date.now(),note:'cancel_requested'}); return {ok:true,state:j.state,note:'cancel_requested'};
 }

 function catalog(){ return Array.from(REG.values()).map(function(e){ return {name:e.name,args:e.meta.args||{},long:!!e.meta.long,desc:e.meta.desc||''}; }); }
 function click(id){ const el=document.getElementById(id); if(!el)throw new Error('no_element:'+id); el.click(); return id; }
 function num(v,d){ const n=Number(v); return isFinite(n)?n:d; }
 function TL(){ const t=(window.APP&&window.APP.tl)||window.tl; if(!t||!t.set)throw new Error('no_timeline'); return t; }

 window.BUS={register:register,run:run,start:start,job:jobInfo,jobs:jobList,cancel:cancel,catalog:catalog,click:click,log:function(){return LOG.slice();}};

 /* ---------- أوامر الواجهة ---------- */
 register('ui.click',function(a){ return click(a.id); },{args:{id:'string'},desc:'يضغط زرار الواجهة بنفس المسار اللي المستخدم بيضغطه'});

 /* ---------- التايم لاين ---------- */
 register('timeline.split',function(){ return click('tl2split'); },{desc:'قص عند رأس القراءة'});
 register('timeline.undo',function(){ return click('undo'); },{desc:'تراجع'});
 register('timeline.redo',function(){ return click('redo'); },{desc:'إعادة'});
 register('timeline.seek',function(a){
  const tl=TL(); const t=Math.max(0,num(a.t,0));
  tl.set({playhead:t}); if(tl.render)tl.render(); return t;
 },{args:{t:'seconds'},desc:'نقل رأس القراءة'});
 register('timeline.info',function(){
  const tl=TL(); const s=tl.state;
  const sel=s.sel?(typeof s.sel.slice==='function'?s.sel.slice():Array.from(s.sel)):[];
  return {playhead:s.playhead,tracks:(s.tracks||[]).length,clips:(s.clips||[]).length,sel:sel};
 },{desc:'حالة التايم لاين'});

 /* ---------- الكليبات ---------- */
 function findClip(id){
  const tl=TL(); const cs=(tl.state&&tl.state.clips)||[];
  for(let i=0;i<cs.length;i++) if(String(cs[i].id)===String(id)) return cs[i];
  throw new Error('no_clip:'+id);
 }
 register('clip.get',function(a){ const c=findClip(a.id); return {id:c.id,track:c.track,start:c.start,dur:c.dur,st:c.st||null}; },{args:{id:'clip id'},desc:'كليب بالمعرّف'});
 register('selection.info',function(){
   const t=TL(), s=t.state||{};
   const ids=s.sel?Array.from(s.sel):((s.selected||[]).slice());
   return {ids:ids,count:ids.length};
 },{desc:'الكليب المحدد — من حالة التايم لاين نفسها'});
 register('clip.delete',function(a){
   const tl=TL(), s=tl.state;
   let ids=(a&&a.ids)||[];
   if(!ids.length){ let sel=(s.selected&&s.selected.length)?s.selected.slice():((s.sel&&s.sel.size)?Array.from(s.sel):[]); if(sel.length)ids=sel; }
   if(!ids.length)throw new Error('nothing_selected');
   const before=s.clips.length;
   const keep=s.clips.filter(function(c){ return ids.indexOf(c.id)<0; });
   if(keep.length===before)throw new Error('clip_not_found');
   tl.set({clips:keep,selected:[]});
   return {deleted:before-keep.length,left:keep.length};
 },{args:{ids:'array of clip ids (default: the selection)'},desc:'حذف كليب — بيحتاج تأكيد من المساعد'});
 register('clip.setToolParam',function(a){
  const c=findClip(a.id); if(!c.st)throw new Error('clip_has_no_tool');
  const bag=c.st.params||c.st.p||c.st;
  if(!bag||typeof bag!=='object')throw new Error('no_params');
  if(!a.path)throw new Error('need_path');
  const parts=String(a.path).split('.');
  let o=bag; for(let i=0;i<parts.length-1;i++){ if(!o[parts[i]])o[parts[i]]={}; o=o[parts[i]]; }
  o[parts[parts.length-1]]=a.value;
  const tl=TL(); if(tl.render)tl.render();
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl&&tl.state.playhead)||0); }catch(e){}
  return {id:c.id,path:a.path,value:a.value};
 },{args:{id:'clip id',path:'a.b',value:'any'},desc:'تعديل إعداد في كليب أداة'});


 /* ---------- المدة والتريم ---------- */
 function commitClips(tl){ tl.set({clips:(tl.state.clips||[]).slice()}); if(tl.render)tl.render(); }
 register('clip.setDuration',function(a){
  const tl=TL(), c=findClip(a.id); const d=Number(a.dur);
  if(!isFinite(d)||d<0.1)throw new Error('bad_duration');
  c.dur=Math.round(d*1000)/1000; commitClips(tl);
  return {id:c.id,start:c.start,dur:c.dur};
 },{args:{id:'clip id',dur:'seconds'},desc:'طول الكليب بالثواني'});
 register('clip.trim',function(a){
  const tl=TL(), c=findClip(a.id); const by=Number(a.by);
  const edge=a.edge||'tail';
  if(!isFinite(by)||by<=0)throw new Error('bad_amount');
  if(edge!=='head'&&edge!=='tail')throw new Error('bad_edge');
  if(by>=c.dur-0.1)throw new Error('too_long');
  if(edge==='head'){ c.start=Math.round((c.start+by)*1000)/1000; c.dur=Math.round((c.dur-by)*1000)/1000; }
  else { c.dur=Math.round((c.dur-by)*1000)/1000; }
  commitClips(tl);
  return {id:c.id,start:c.start,dur:c.dur,edge:edge,by:by};
 },{args:{id:'clip id',edge:'head|tail',by:'seconds'},desc:'تريم من الأول أو الآخر'});

 /* ---------- الحجم والمكان ---------- */
 register('clip.transform',function(a){
  const tl=TL(), c=findClip(a.id); c.p=c.p||{x:.5,y:.5,sc:1,op:1,w:.6,rot:0};
  const out={id:c.id};
  if(a.sc!==undefined){ const v=Number(a.sc); if(!isFinite(v)||v<=0||v>8)throw new Error('bad_scale'); c.p.sc=v; out.sc=v; }
  if(a.x!==undefined){ const v=Number(a.x); if(!isFinite(v))throw new Error('bad_x'); c.p.x=Math.max(0,Math.min(1,v)); out.x=c.p.x; }
  if(a.y!==undefined){ const v=Number(a.y); if(!isFinite(v))throw new Error('bad_y'); c.p.y=Math.max(0,Math.min(1,v)); out.y=c.p.y; }
  if(out.sc===undefined&&out.x===undefined&&out.y===undefined)throw new Error('nothing_to_change');
  commitClips(tl);
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  return out;
 },{args:{id:'clip id',sc:'1 = original',x:'0..1',y:'0..1'},desc:'حجم ومكان الكليب في الكادر'});
 register('clip.fit',function(a){
  const tl=TL(), c=findClip(a.id); c.p=c.p||{x:.5,y:.5,sc:1,op:1,w:.6,rot:0};
  c.p.sc=1; c.p.x=.5; c.p.y=.5; commitClips(tl);
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  return {id:c.id,sc:1,x:.5,y:.5};
 },{args:{id:'clip id'},desc:'الكليب يملأ الكادر في النص'});

 /* ---------- الوسائط: فيديو وصور من مجلد الشغل ---------- */
 function mediaTrack(tl){
  const tr=(tl.state.tracks||[]).filter(function(x){return x.k==='media';})[0];
  if(tr)return tr;
  const nt={id:'md',k:'media',n:'وسائط'};
  tl.set({tracks:[nt].concat(tl.state.tracks||[])});
  return nt;
 }
 register('media.add',function(a){
  const tl=TL(); const src=String(a.src||'').trim();
  if(!src)throw new Error('need_src');
  const ext=(src.split('.').pop()||'').toLowerCase();
  const kind=(a.kind==='video'||['mp4','webm','mov','m4v'].indexOf(ext)>=0)?'video':'image';
  const tr=mediaTrack(tl);
  const dur=Math.max(.1,Number(a.dur)||(kind==='image'?4:5));
  const at=Math.max(0,Number(a.at)||0);
  const c={id:'md'+Date.now().toString(36),track:tr.id,start:at,dur:dur,n:[src.split('/').pop()],
   type:'media',kind:kind,src:src,p:{x:.5,y:.5,sc:1,op:1}};
  const cs=(tl.state.clips||[]).slice(); cs.push(c);
  tl.set({clips:cs,selected:[c.id]});
  if(tl.render)tl.render();
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  return {id:c.id,track:tr.id,start:c.start,dur:c.dur,kind:kind,src:src};
 },{args:{src:'file path',kind:'image|video',at:'seconds',dur:'seconds'},desc:'ضيف صورة أو فيديو على التايم لاين'});
 register('media.list',function(){
  const tl=TL();
  return (tl.state.clips||[]).filter(function(c){return c.type==='media';}).map(function(c){
   return {id:c.id,kind:c.kind,src:c.src,start:c.start,dur:c.dur};
  });
 },{desc:'كليبات الوسائط على التايم لاين'});
 /* ---------- الصوت على الكليب ---------- */
 function audioTrack(tl){
  const tr=(tl.state.tracks||[]).filter(function(x){return x.k==='audio';})[0];
  if(tr)return tr;
  const nt={id:'au',k:'audio',n:'صوت'};
  tl.set({tracks:[nt].concat(tl.state.tracks||[])});
  return nt;
 }
 register('audio.add',function(a){
  const tl=TL(); const src=String(a.src||'').trim(); if(!src)throw new Error('need_src');
  const tr=audioTrack(tl);
  const c={id:'au'+Date.now().toString(36),track:tr.id,start:Math.max(0,Number(a.at)||0),
   dur:Math.max(.1,Number(a.dur)||5),n:[src.split('/').pop()],type:'audio',src:src,'in':Math.max(0,Number(a.in)||0),
   vol:(a.vol===undefined?1:Math.max(0,Math.min(1,Number(a.vol)))),mute:false,fadeIn:0,fadeOut:0};
  const cs=(tl.state.clips||[]).slice(); cs.push(c); tl.set({clips:cs,selected:[c.id]});
  if(tl.render)tl.render();
  return {id:c.id,track:tr.id,start:c.start,dur:c.dur,vol:c.vol};
 },{args:{src:'file path',at:'seconds',dur:'seconds',in:'seconds',vol:'0..1'},desc:'ضيف مقطع صوت'});
 register('clip.setVolume',function(a){
  const tl=TL(), c=findClip(a.id); const v=Number(a.vol);
  if(!isFinite(v)||v<0||v>1)throw new Error('bad_volume');
  c.vol=v; commitClips(tl);
  return {id:c.id,vol:c.vol};
 },{args:{id:'clip id',vol:'0..1'},desc:'مستوى صوت الكليب'});
 register('clip.mute',function(a){
  const tl=TL(), c=findClip(a.id); const on=(a.on===undefined?true:!!a.on);
  c.mute=on; commitClips(tl);
  return {id:c.id,mute:c.mute};
 },{args:{id:'clip id',on:'true|false'},desc:'كتم الكليب'});
 register('clip.fade',function(a){
  const tl=TL(), c=findClip(a.id);
  const fi=Number(a['in']), fo=Number(a.out);
  if(!isFinite(fi)||!isFinite(fo)||fi<0||fo<0)throw new Error('bad_fade');
  if(fi+fo>c.dur)throw new Error('fade_longer_than_clip');
  c.fadeIn=fi; c.fadeOut=fo; commitClips(tl);
  return {id:c.id,fadeIn:fi,fadeOut:fo,dur:c.dur};
 },{args:{id:'clip id',in:'seconds',out:'seconds'},desc:'فيد إن وفيد آوت'});
 register('audio.list',function(){
  const tl=TL();
  return (tl.state.clips||[]).filter(function(c){return c.type==='audio';}).map(function(c){
   return {id:c.id,src:c.src,start:c.start,dur:c.dur,vol:c.vol,mute:!!c.mute,fadeIn:c.fadeIn||0,fadeOut:c.fadeOut||0};
  });
 },{desc:'مقاطع الصوت على التايم لاين'});
 /* ---------- بيئات المشهد (بلايتس) ---------- */
 register('plate.list',function(){
  const P=window.PLATES||[];
  return P.map(function(p){return {id:p.id,ar:p.ar,licence:p.licence};});
 },{desc:'بيئات المشهد المتاحة'});
 /* مسار البيئات: بيتحط في آخر المسارات = أعمق طبقة، فمهما حصل بيترسم الأول
    وكل حاجة تانية ترسم فوقه. ومش بيتشارك مع مسار الكليبات. */
 function plateTrack(tl){
  const trs=(tl.state.tracks||[]);
  let tr=trs.filter(function(x){return x.k==='plate';})[0];
  if(!tr){ tr={id:'pl',k:'plate',n:'بيئات'}; tl.set({tracks:trs.concat([tr])}); }
  return tr;
 }
 register('plate.add',function(a){
  const tl=TL(); const q=String(a.plate||'').trim();
  const p=window.PLATEBY?window.PLATEBY(q):null;
  if(!p)throw new Error('no_plate');
  const kind='image';
  const tr=plateTrack(tl);
  const dur=Math.max(.1,Number(a.dur)||5), at=Math.max(0,Number(a.at)||0);
  const c={id:'pl'+Date.now().toString(36),track:tr.id,start:at,dur:dur,n:[p.ar],type:'media',kind:kind,
   src:p.file,plate:p.id,p:{x:.5,y:.5,sc:1,op:1}};
  const cs=(tl.state.clips||[]).slice(); cs.push(c); tl.set({clips:cs,selected:[c.id]});
  if(tl.render)tl.render();
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  /* لو فيه كليب كامل الكادر فوق البلايت في نفس الوقت، بنقولها صريح بدل ما تختفي في السكات */
  const trs=(tl.state.tracks||[]), idx={}; trs.forEach(function(t,i){idx[t.id]=i;});
  const coveredBy=(tl.state.clips||[]).filter(function(o){
    return o.id!==c.id && idx[o.track]!==undefined && idx[o.track]<idx[c.track] &&
      o.start < c.start+c.dur && o.start+o.dur > c.start;
  }).map(function(o){return (o.n&&o.n[0])||o.type||o.id;});
  return {id:c.id,plate:p.id,ar:p.ar,start:c.start,dur:c.dur,src:c.src,track:tr.id,coveredBy:coveredBy};
 },{args:{plate:'plate id or name',at:'seconds',dur:'seconds'},desc:'حط بيئة مشهد على التايم لاين'});
 /* تبديل البلايت في خطوة واحدة: الصورة تتغير، والمشهد والحركة والكي فريمز ما يتلمسوش */
 register('plate.swap',function(a){
  const tl=TL(); const q=String(a.plate||'').trim(), to=String(a.to||'').trim();
  const from=window.PLATEBY?window.PLATEBY(q):null, dest=window.PLATEBY?window.PLATEBY(to):null;
  if(!from)throw new Error('no_plate');
  if(!dest)throw new Error('no_target_plate');
  const cs=(tl.state.clips||[]).slice(); let n=0;
  cs.forEach(function(c){
   if(c.plate===from.id||(c.type==='media'&&c.src===from.file)){ c.src=dest.file; c.plate=dest.id; c.n=[dest.ar]; n++; }
  });
  if(!n)throw new Error('plate_not_on_timeline');
  tl.set({clips:cs}); if(tl.render)tl.render();
  try{ if(window.PB&&PB.drawAt)PB.drawAt((tl.state.playhead)||0); }catch(e){}
  return {from:from.id,to:dest.id,swapped:n};
 },{args:{plate:'current plate',to:'new plate'},desc:'بدّل صورة بيئة من غير ما تلمس المشهد'});
 /* ---------- مؤثرات صوتية حقيقية (CC0) ---------- */
 register('sfx.list',function(){
  return (window.SFX||[]).map(function(s){return {id:s.id,ar:s.ar,file:s.file,dur:s.dur,licence:s.licence,author:s.author};});
 },{desc:'مكتبة المؤثرات الحقيقية بتراخيصها'});
 register('sfx.place',function(a){
  const tl=TL(); const q=String(a.name||'').trim();
  const s=window.SFXBY?window.SFXBY(q):null;
  if(!s)throw new Error('no_sfx');
  const tr=audioTrack(tl);
  const at=Math.max(0,Number(a.at)||0);
  const lvl=(a.level===undefined?0.35:Math.max(0,Math.min(1,Number(a.level))));
  if(!isFinite(lvl))throw new Error('bad_level');
  const c={id:'sx'+Date.now().toString(36),track:tr.id,start:at,dur:s.dur,n:[s.ar],type:'audio',
   src:s.file,'in':0,vol:lvl,mute:false,fadeIn:0,fadeOut:0,sfx:s.id};
  const cs=(tl.state.clips||[]).slice(); cs.push(c); tl.set({clips:cs,selected:[c.id]});
  if(tl.render)tl.render();
  try{ if(window.PB&&PB.preloadMedia)PB.preloadMedia(s.file,'audio'); }catch(e){}
  return {id:c.id,sfx:s.id,ar:s.ar,at:c.start,dur:c.dur,level:c.vol,licence:s.licence};
 },{args:{name:'sfx id or name',at:'seconds',level:'0..1'},desc:'حط مؤثر حقيقي على لحظة محددة تحت التعليق'});
 register('sfx.placed',function(){
  const tl=TL();
  return (tl.state.clips||[]).filter(function(c){return !!c.sfx;}).map(function(c){
   return {id:c.id,sfx:c.sfx,ar:(c.n&&c.n[0])||'',at:c.start,dur:c.dur,level:c.vol};
  });
 },{desc:'المؤثرات المحطوطة على التايم لاين'});
 register('sfx.remove',function(a){
  const tl=TL(); const id=String(a.id||'').trim();
  if(!id)throw new Error('need_id');
  const cs=(tl.state.clips||[]).filter(function(c){return c.id!==id;});
  if(cs.length===(tl.state.clips||[]).length)throw new Error('no_such_clip');
  tl.set({clips:cs}); if(tl.render)tl.render();
  return {removed:id};
 },{args:{id:'clip id'},desc:'شيل مؤثر واحد (رجوع)'});
 /* ---------- خطوة زمنية ---------- */
 register('playhead.nudge',function(a){
  const tl=TL(); const dir=Number(a.dir)<0?-1:1; const by=Math.abs(Number(a.by))||1/30;
  const t=Math.max(0,Math.min(tlEnd(tl),(Number(tl.state.playhead)||0)+dir*by));
  tl.set({playhead:Math.round(t*1000)/1000}); if(tl.render)tl.render();
  return {playhead:tl.state.playhead};
 },{args:{dir:'1|-1',by:'seconds'},desc:'قدّم أو رجّع رأس القراءة'});
 register('playhead.edge',function(a){
  const tl=TL(); const w=a.which==='end'?'end':'start';
  const t=w==='end'?tlEnd(tl):0;
  tl.set({playhead:t}); if(tl.render)tl.render();
  return {playhead:t,which:w};
 },{args:{which:'start|end'},desc:'أول المشروع أو آخره'});
 function tlEnd(tl){ const cs=(tl.state&&tl.state.clips)||[]; let e=0; cs.forEach(function(c){ e=Math.max(e,(c.start||0)+(c.dur||0)); }); return e; }

 /* ---------- حفظ المشروع وفتحه ---------- */
 const SAVE_KEY='goby.tl.v1';
 function plain(v){
   return JSON.parse(JSON.stringify(v,function(k,x){
     if(k==='thumbs')return undefined;
     if(x&&typeof x==='object'&&(x instanceof HTMLCanvasElement||x instanceof HTMLImageElement||x instanceof Image))return undefined;
     return x;
   }));
 }
 register('project.save',function(){
   const tl=TL(), s=tl.state;
   const data={v:1,at:Date.now(),proj:plain(window.PROJ||{}),tracks:plain(s.tracks),clips:plain(s.clips),playhead:s.playhead||0};
   const str=JSON.stringify(data);
   let stored=false,err=null;
   try{ localStorage.setItem(SAVE_KEY,str); stored=true; }catch(e){ err=String((e&&e.message)||e); }
   return {bytes:str.length,clips:data.clips.length,tracks:data.tracks.length,stored:stored,error:err};
 },{desc:'حفظ المشروع كله (مساراته وكليباته وإعدادات الأدوات)'});
 register('project.load',function(){
   let str=null; try{ str=localStorage.getItem(SAVE_KEY); }catch(e){ throw new Error('no_storage'); }
   if(!str)throw new Error('no_saved_project');
   const d=JSON.parse(str); const tl=TL();
   if(!d||!d.clips)throw new Error('bad_project');
   if(d.proj){ try{ window.PROJ=Object.assign(window.PROJ||{},d.proj); }catch(e){} }
   tl.set({tracks:d.tracks,clips:d.clips,playhead:d.playhead||0});
   try{ if(window.PB&&PB.drawAt)PB.drawAt(d.playhead||0); }catch(e){}
   /* the project settings just changed under the properties panel: repaint it so it never shows old numbers */
   try{ if(window.__repaintInsp)window.__repaintInsp(); }catch(e){}
   return {clips:d.clips.length,tracks:(d.tracks||[]).length,at:d.at,bytes:str.length};
 },{desc:'فتح آخر مشروع محفوظ'});
 register('project.info',function(){
   let str=null; try{ str=localStorage.getItem(SAVE_KEY); }catch(e){}
   if(!str)return {saved:false};
   const d=JSON.parse(str);
   return {saved:true,clips:(d.clips||[]).length,at:d.at,bytes:str.length};
 },{desc:'هل فيه مشروع محفوظ'});


 /* ---------- فريم للتصدير ---------- */
 register('timeline.frame',function(a){
   if(!window.PB||!PB.frameAt)throw new Error('no_playback');
   var s=TL().state;
   var t=(a&&a.time!=null)?+a.time:(s.playhead||0);
   var P=window.PROJ||{};
   var w=(a&&a.w)||P.w||1080, h=(a&&a.h)||P.h||1920;
   var r=PB.frameAt(t,w,h);
   return {w:r.canvas.width,h:r.canvas.height,time:t,clips:r.clips,png:r.canvas.toDataURL('image/png')};
 },{args:{time:'seconds',w:'px',h:'px'},desc:'يرسم فريم بمقاس المشروع من نفس مسار المعاينة'});

 /* ---------- تحميل صور كليبات الأدوات قبل التصدير ---------- */
 const PRE={started:false,total:0,ready:0,failed:[],pending:0};
 function preReset(){ PRE.started=false; PRE.total=0; PRE.ready=0; PRE.failed=[]; PRE.pending=0; }
 register('timeline.preload',function(a){
   const tl=TL();
   const clips=tl.state.clips.filter(function(c){ return c.st&&c.st.tool; });
   const timeoutMs=(a&&a.timeoutMs)||8000;
   preReset(); PRE.started=true; PRE.total=clips.length;
   clips.forEach(function(c){
     const p=c.st.params||{};
     if(!p.src){ PRE.failed.push({id:c.id,tool:c.st.tool,reason:'no_source'}); return; }
     PRE.pending++;
     let done=false;
     const im=new Image();
     const to=setTimeout(function(){ if(done)return; done=true; PRE.pending--; PRE.failed.push({id:c.id,tool:c.st.tool,reason:'timeout'}); },timeoutMs);
     im.onload=function(){ if(done)return; done=true; clearTimeout(to); p.__img=im; PRE.pending--; PRE.ready++; };
     im.onerror=function(){ if(done)return; done=true; clearTimeout(to); PRE.pending--; PRE.failed.push({id:c.id,tool:c.st.tool,reason:'load_failed'}); };
     im.src=p.src;
   });
   return {clips:clips.length,pending:PRE.pending,ready:PRE.ready,failed:PRE.failed.length};
 },{args:{timeoutMs:'ms'},desc:'يبدأ تحميل صور كليبات الأدوات'});
 register('timeline.preloadStatus',function(){
   return {started:PRE.started,total:PRE.total,ready:PRE.ready,pending:PRE.pending,
           failed:PRE.failed.slice(),done:PRE.started&&PRE.pending===0};
 },{desc:'حالة تحميل صور كليبات الأدوات'});

 /* ---------- تصدير التايم لاين: MediaRecorder من كانفس بمقاس المشروع ---------- */
 const EX={active:false,done:false,error:null,frames:0,total:0,mime:null,bytes:0,duration:0};
 register('timeline.exportStart',function(a){
   if(EX.active)throw new Error('export_running');
   if(!window.PB||!PB.composite)throw new Error('no_compositor');
   if(typeof MediaRecorder==='undefined')throw new Error('no_mediarecorder');
   const s=TL().state, P=window.PROJ||{};
   const toolClips=s.clips.filter(function(c){ return c.st&&c.st.tool; });
   if(toolClips.length){
     if(!PRE.started)throw new Error('preload_gate: not_started');
     if(PRE.pending>0)throw new Error('preload_gate: still_loading');
     if(PRE.failed.length){
       const names=PRE.failed.map(function(f){ return f.id+'('+f.reason+')'; }).join(', ');
       throw new Error('preload_gate: '+names);
     }
   }
   const w=(a&&a.w)||P.w||1080, h=(a&&a.h)||P.h||1920, fps=(a&&a.fps)||P.fps||30;
   let dur=0; s.clips.forEach(function(c){ dur=Math.max(dur,c.start+c.dur); });
   if(a&&a.maxSeconds) dur=Math.min(dur,+a.maxSeconds);
   if(!dur)throw new Error('empty_timeline');
   const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
   const manual=!!(a&&a.manual);
   const stream=cv.captureStream(manual?0:fps);
   const vtrack=stream.getVideoTracks()[0];
   const tries=['video/mp4;codecs=avc1.4d0028','video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
   let mime=null;
   for(let i=0;i<tries.length;i++){ try{ if(MediaRecorder.isTypeSupported(tries[i])){ mime=tries[i]; break; } }catch(e){} }
   if(!mime)throw new Error('no_recorder_codec');
   const rec=new MediaRecorder(stream,{mimeType:mime});
   const chunks=[]; rec.ondataavailable=function(e){ if(e.data&&e.data.size)chunks.push(e.data); };
   EX.active=true; EX.done=false; EX.error=null; EX.frames=0;
   EX.total=Math.max(1,Math.round(dur*fps)); EX.mime=mime; EX.bytes=0; EX.duration=dur;
   EX.w=w; EX.h=h; EX.fps=fps;
   rec.start(250);
   const t0=performance.now();
   (function(){
     (async function(){
       try{
         for(let i=0;i<EX.total;i++){
           PB.composite(cv, i/fps);
           if(manual&&vtrack&&vtrack.requestFrame)vtrack.requestFrame();
           EX.frames=i+1;
           const wait=(t0+(i+1)*1000/fps)-performance.now();
           if(wait>0)await new Promise(function(r){ setTimeout(r,wait); });
         }
         await new Promise(function(r){ rec.onstop=r; rec.stop(); });
         const blob=new Blob(chunks,{type:mime});
         EX.bytes=blob.size; window.__lastExportBlob=blob; EX.done=true;
         EX.elapsed=Math.round(performance.now()-t0);
       }catch(e){ EX.error=String((e&&e.message)||e); }
       EX.active=false;
     })();
   })();
   return {mime:mime,total:EX.total,duration:dur,w:w,h:h,fps:fps};
 },{args:{w:'px',h:'px',fps:'n',maxSeconds:'s'},desc:'يصدّر التايم لاين لملف فيديو'});
 register('timeline.exportStatus',function(){
   return {active:EX.active,done:EX.done,error:EX.error,frames:EX.frames,total:EX.total,
           mime:EX.mime,bytes:EX.bytes,duration:EX.duration,w:EX.w,h:EX.h,fps:EX.fps,elapsed:EX.elapsed||null};
 },{desc:'حالة التصدير'});

 /* ---------- تصدير بـffmpeg.wasm: فريمات PNG → x264 بـyuv420p/tv/faststart ---------- */
 const EXW={active:false,done:false,error:null,frames:0,total:0,bytes:0,mime:null,duration:0,w:0,h:0,fps:30,elapsed:null,stage:''};
 let _ff=null,_ffLoading=null;
 function ffLoad(){
   if(_ff)return Promise.resolve(_ff);
   if(_ffLoading)return _ffLoading;
   _ffLoading=(async function(){
     const B='vendor/ffmpeg/';
     if(!window.FFmpegWASM){
       await new Promise(function(ok,no){ const sc=document.createElement('script'); sc.src=B+'ffmpeg.js'; sc.onload=ok; sc.onerror=function(){no(new Error('ffmpeg_script_load_failed'));}; document.head.appendChild(sc); });
     }
     const FFC=['https://unpkg.com/@ffmpeg/core@0.12.10/dist/umd/','https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/'];
     let err=null;
     for(const base of FFC){
       const f=new FFmpegWASM.FFmpeg();
       try{ await f.load({coreURL:base+'ffmpeg-core.js',wasmURL:base+'ffmpeg-core.wasm'}); _ff=f; return f; }
       catch(e){ err=e; try{console.warn('ffmpeg core fallback',base,e&&e.message);}catch(_){} }
     }
     throw err||new Error('ffmpeg_core_unavailable');
   })();
   return _ffLoading;
 }
 register('timeline.exportWasm',function(a){
   if(EXW.active)throw new Error('export_running');
   if(!window.PB||!PB.composite)throw new Error('no_compositor');
   const s=TL().state, P=window.PROJ||{};
   const toolClips=s.clips.filter(function(c){ return c.st&&c.st.tool; });
   if(toolClips.length){
     if(!PRE.started)throw new Error('preload_gate: not_started');
     if(PRE.pending>0)throw new Error('preload_gate: still_loading');
     if(PRE.failed.length)throw new Error('preload_gate: '+PRE.failed.map(function(f){ return f.id+'('+f.reason+')'; }).join(', '));
   }
   const w=(a&&a.w)||P.w||1080, h=(a&&a.h)||P.h||1920, fps=(a&&a.fps)||P.fps||30;
   let dur=0; s.clips.forEach(function(c){ dur=Math.max(dur,c.start+c.dur); });
   if(a&&a.maxSeconds)dur=Math.min(dur,+a.maxSeconds);
   if(!dur)throw new Error('empty_timeline');
   const total=Math.max(1,Math.round(dur*fps));
   EXW.active=true; EXW.done=false; EXW.error=null; EXW.frames=0; EXW.total=total;
   EXW.duration=dur; EXW.w=w; EXW.h=h; EXW.fps=fps; EXW.stage='loading_ffmpeg'; EXW.elapsed=null;
   EXW.chunks=0; EXW.chunkLog=[]; EXW.partBytes=0; EXW.concatMethod=null; EXW.concatCode=null; EXW.bytes=null;
   const t0=performance.now();
   (function(){
     (async function(){
       const cv=document.createElement('canvas'); cv.width=w; cv.height=h;
       const CH=60;
       let f=null; const parts=[];
       try{
         f=await ffLoad();
         for(let c0=0;c0<total;c0+=CH){
           const c1=Math.min(total,c0+CH), made=[], ct=performance.now();
           EXW.stage='frames_'+(EXW.chunks+1);
           for(let i=c0;i<c1;i++){
             PB.composite(cv, i/fps);
             const blob=await new Promise(function(r){ cv.toBlob(r,'image/png'); });
             const nm='f'+String(i-c0).padStart(5,'0')+'.png';
             await f.writeFile(nm,new Uint8Array(await blob.arrayBuffer()));
             made.push(nm); EXW.frames=i+1;
           }
           EXW.stage='encode_'+(EXW.chunks+1);
           const pn='p'+String(EXW.chunks).padStart(3,'0')+'.mp4';
           const rc=await f.exec(['-framerate',String(fps),'-i','f%05d.png','-c:v','libx264','-preset','ultrafast','-crf','20',
             '-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
             '-y',pn]);
           if(rc!==0)throw new Error('ffmpeg_exit_'+rc+'_chunk'+(EXW.chunks+1));
           /* the frames of this chunk are gone before the next chunk is drawn: memory stays flat */
           for(const n of made){ try{ await f.deleteFile(n); }catch(e){} }
           const pb=await f.readFile(pn);
           parts.push(pn); EXW.chunks++;
           EXW.partBytes=(EXW.partBytes||0)+pb.length;
           EXW.chunkLog.push({chunk:EXW.chunks,frames:c1-c0,bytes:pb.length,ms:Math.round(performance.now()-ct)});
         }
         EXW.stage='concat';
         const txt=parts.map(function(x){ return "file '"+x+"'"; }).join('\n');
         await f.writeFile('list.txt', new TextEncoder().encode(txt));
         EXW.concatCode=await f.exec(['-f','concat','-safe','0','-i','list.txt','-c','copy','-movflags','+faststart','-y','out.mp4']);
         EXW.concatMethod='copy';
         if(EXW.concatCode!==0){
           /* concat -c copy refused it: re-mux by re-encoding the joined stream rather than shipping a broken file */
           EXW.concatMethod='reencode';
           EXW.concatCode=await f.exec(['-f','concat','-safe','0','-i','list.txt','-c:v','libx264','-preset','ultrafast','-crf','20',
             '-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
             '-movflags','+faststart','-y','out.mp4']);
         }
         if(EXW.concatCode!==0)throw new Error('concat_exit_'+EXW.concatCode);
         const data=await f.readFile('out.mp4');
         window.__lastExportBlob=new Blob([data.buffer],{type:'video/mp4'});
         EXW.bytes=window.__lastExportBlob.size; EXW.done=true; EXW.mime='video/mp4';
       }catch(e){ EXW.error=String((e&&e.message)||e); }
       finally{
         EXW.elapsed=Math.round(performance.now()-t0); EXW.stage='done'; EXW.active=false;
         if(f){
           for(const n of parts){ try{ await f.deleteFile(n); }catch(e){} }
           try{ await f.deleteFile('list.txt'); }catch(e){}
           try{ await f.deleteFile('out.mp4'); }catch(e){}
         }
       }
     })();
   })();
   return {engine:'ffmpeg.wasm',total:total,duration:dur,w:w,h:h,fps:fps};
 },{args:{w:'px',h:'px',fps:'n',maxSeconds:'s'},desc:'تصدير عبر ffmpeg.wasm (yuv420p/tv/faststart)'});
 register('timeline.exportWasmStatus',function(){
   return {active:EXW.active,done:EXW.done,error:EXW.error,frames:EXW.frames,total:EXW.total,
           bytes:EXW.bytes,mime:EXW.mime,duration:EXW.duration,w:EXW.w,h:EXW.h,fps:EXW.fps,elapsed:EXW.elapsed,stage:EXW.stage,
           chunks:EXW.chunks,chunkLog:EXW.chunkLog,partBytes:EXW.partBytes,concatMethod:EXW.concatMethod,concatCode:EXW.concatCode};
 },{desc:'حالة تصدير ffmpeg.wasm'});

 /* ---------- تدقيق تصنيفات الأدوات (من السجل نفسه مش من قايمة مكتوبة) ---------- */
 const CATMAP={carousel3d:'مؤثرات بصرية',objects3d:'مؤثرات بصرية',world:'مؤثرات بصرية',bgcut:'مؤثرات بصرية',
   charts:'تعليقات',datanews:'تعليقات',datacmp:'تعليقات',datachips:'تعليقات',map:'تعليقات',geo:'تعليقات',
   social:'تعليقات',socialsim:'تعليقات',card:'تعليقات',templates:'تعليقات',
   motion:'حركة',stickman:'حركة',rig2d:'حركة'};
 function arr(x){ return Array.isArray(x)?x.slice():(x&&typeof x==='object'?Object.keys(x).map(function(k){ return x[k]; }):[]); }
 function registry(){
   const a=arr(window.TOOLMAN); if(a.length)return Promise.resolve(a);
   const b=arr(window.__TOOLMAN); if(b.length)return Promise.resolve(b);
   const c=arr(window.SHTOOLS&&SHTOOLS.list?SHTOOLS.list():null); if(c.length)return Promise.resolve(c);
   return fetch('toolman.js').then(function(r){ return r.text(); }).then(function(t){
     const m=t.match(/=\s*(\[[\s\S]*\])\s*;?\s*$/);
     return m?arr(JSON.parse(m[1])):[];
   });
 }
 register('tools.auditAsync',function(){
   return registry().then(function(list){
     const all=list.map(function(t){ return {id:t.id,name:t.name,cat:t.cat}; });
     const placed=[],unplaced=[],byCat={};
     all.forEach(function(t){
       const c=CATMAP[t.id];
       if(c){ placed.push({id:t.id,name:t.name,cat:c}); byCat[c]=(byCat[c]||0)+1; }
       else unplaced.push(t);
     });
     return {registered:all.length,placed:placed.length,unplaced:unplaced,byCat:byCat,placedList:placed};
   });
 },{desc:'تدقيق التصنيفات (غير متزامن)'});
 register('tools.audit',function(){
   const all=(window.TOOLMAN||[]).map(function(t){ return {id:t.id,name:t.name,cat:t.cat}; });
   const placed=[],unplaced=[],byCat={};
   all.forEach(function(t){
     const c=CATMAP[t.id];
     if(c){ placed.push({id:t.id,name:t.name,cat:c}); byCat[c]=(byCat[c]||0)+1; }
     else unplaced.push(t);
   });
   return {registered:all.length,placed:placed.length,unplaced:unplaced,byCat:byCat,
           cats:['تعليقات','مؤثرات بصرية','انتقالات','حركة','سلوك','مؤشر','صوت','تعليق صوتي','ترجمة'],
           note:'التصنيفات اللي مفيهاش أدوات لسه فاضية — مش بتتخفي، بتظهر بعدد صفر'};
 },{desc:'يعدّ الأدوات المسجلة ويقول كل واحدة في أي تصنيف ومين مش متصنف'});
 /* ---------- التشغيل ---------- */
 register('playback.toggle',function(){ if(window.PB&&PB.toggle){PB.toggle();return 'pb';} throw new Error('no_playback'); },{desc:'تشغيل/إيقاف'});
 register('playback.stats',function(){ if(!window.PB||!PB.stats)throw new Error('no_playback'); return PB.stats(); },{desc:'أرقام التشغيل'});

 /* ---------- الأدوات ---------- */
 register('tool.open',function(a){
  if(!a.id)throw new Error('need_id');
  const ST=(window.APP&&window.APP.ST)||window.ST;
  if(ST&&ST.openTool){ ST.openTool(a.id); return a.id; }
  if(window.SHTOOLS&&SHTOOLS.open){ SHTOOLS.open(a.id); return a.id; }
  throw new Error('no_studio');
 },{args:{id:'tool id'},desc:'فتح أداة'});
 register('tool.list',function(){ return (window.TOOLMAN||[]).map(function(t){return {id:t.id,name:t.name,cat:t.cat};}); },{desc:'قائمة الأدوات'});

 /* ---------- الشغل الطويل ---------- */
 register('job.status',function(a){ if(!a.id)throw new Error('need_id'); const r=jobInfo(a.id); if(!r.ok)throw new Error(r.error); return r.job; },{args:{id:'job id'},desc:'حالة شغل طويل'});
 register('job.list',function(){ return jobList().jobs; },{desc:'آخر الشغل'});
 register('job.cancel',function(a){ if(!a.id)throw new Error('need_id'); return cancel(a.id); },{args:{id:'job id'},desc:'طلب إلغاء (تعاوني)'});

 /* أمر طويل مرجعي: بيثبت إن النموذج بيمشي من غير ما يدّعي تقدّم وهمي */
 register('job.selftest',function(a,api){
  const steps=Math.max(1,Math.min(20,num(a.steps,5))), ms=Math.max(10,num(a.ms,120));
  api.note('selftest start');
  let i=0;
  return new Promise(function(res,rej){
   const t=setInterval(function(){
    if(api.cancelled()){ clearInterval(t); rej(new Error('cancelled')); return; }
    i++; api.progress(i/steps,'step '+i+'/'+steps);
    if(i>=steps){ clearInterval(t); res({steps:steps}); }
   },ms);
  });
 },{args:{steps:'1..20',ms:'ms per step'},long:true,desc:'اختبار ذاتي لنموذج الشغل'});
})();

 /* ---------- زرار الحفظ + استرجاع آخر مشروع عند الفتح ---------- */
 (function(){
   function toast(msg){
     try{ if(typeof window.toast==='function')return window.toast(msg); }catch(e){}
     var d=document.createElement('div'); d.textContent=msg;
     d.style.cssText='position:fixed;inset-inline:0;bottom:16px;margin:auto;width:max-content;max-width:80vw;z-index:9999;background:#1b2230;color:#dfe9ff;border:1px solid #35507e;border-radius:10px;padding:10px 16px;font:800 13px CairoSB,sans-serif;box-shadow:0 8px 24px #0009';
     document.body.appendChild(d); setTimeout(function(){ try{d.remove()}catch(e){} },2800);
   }
   function wireSave(){
     var el=document.getElementById('tlsave');
     if(!el||el.__wired)return !!el;
     el.__wired=1;
     el.onclick=function(){
       try{ var r=window.BUS.run('project.save',{}).result;
         toast('اتحفظ المشروع: '+r.clips+' كليب، '+Math.round(r.bytes/1024)+' كيلوبايت'+(r.stored?'':' — مساحة التخزين مش كفاية'));
       }catch(e){ toast('مقدرتش أحفظ: '+((e&&e.message)||e)); }
     };
     return true;
   }
   function tryRestore(){
     try{
       if(!window.__tl||!window.BUS)return false;
       var info=window.BUS.run('project.info',{}).result;
       if(!info||!info.saved)return false;
       window.BUS.run('project.load',{});
       toast('رجّعت آخر مشروع محفوظ ('+info.clips+' كليب)');
       return true;
     }catch(e){ return false; }
   }
   var n=0, done=false;
   var iv=setInterval(function(){
     n++;
     var ok=wireSave();
     if(ok&&window.__tl&&!done){ done=true; tryRestore(); clearInterval(iv); }
     if(n>120)clearInterval(iv);
   },250);
 })();
