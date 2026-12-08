/* bus.js — ناقل أوامر واحد للتطبيق.
   كل أمر ليه اسم ثابت ووسائط واضحة. الواجهة والمساعد والجسر كلهن بينادوا نفس الناقل.
   قاعدة ضد الانحراف: الأوامر بتنادي نفس العناصر/الدوال اللي الزرار بينادي عليها،
   فمفيش طريق تاني بيعمل نفس الحاجة. */
(function(){
 const REG=new Map(), LOG=[];
 function register(name,fn,meta){
  if(typeof name!=='string'||!name)throw new Error('bad_command_name');
  if(typeof fn!=='function')throw new Error('bad_command_fn');
  REG.set(name,{name:name,fn:fn,meta:meta||{}});
 }
 function run(name,args){
  const e=REG.get(name);
  if(!e)return {ok:false,error:'unknown_command:'+name};
  let out;
  try{ out=e.fn(args||{}); }
  catch(err){ const msg=String((err&&err.message)||err); LOG.push({t:Date.now(),name:name,ok:false,error:msg}); return {ok:false,error:msg}; }
  LOG.push({t:Date.now(),name:name,ok:true});
  if(LOG.length>300)LOG.shift();
  return {ok:true,result:out};
 }
 function catalog(){ return Array.from(REG.values()).map(function(e){ return {name:e.name,args:e.meta.args||{},desc:e.meta.desc||''}; }); }
 function click(id){ const el=document.getElementById(id); if(!el)throw new Error('no_element:'+id); el.click(); return id; }
 function num(v,d){ const n=Number(v); return isFinite(n)?n:d; }
 window.BUS={register:register,run:run,catalog:catalog,click:click,log:function(){return LOG.slice()}};

 /* أوامر عامة: أي زرار في الواجهة */
 register('ui.click',function(a){ return click(a.id); },{args:{id:'string'},desc:'يضغط زرار الواجهة بنفس المسار اللي المستخدم بيضغطه'});

 /* التايم لاين */
 register('timeline.split',function(){ return click('tl2split'); },{desc:'قص عند رأس القراءة'});
 register('timeline.undo',function(){ return click('undo'); },{desc:'تراجع'});
 register('timeline.redo',function(){ return click('redo'); },{desc:'إعادة'});
 register('timeline.seek',function(a){
  if(!window.tl||!tl.set)throw new Error('no_timeline');
  const t=Math.max(0,num(a.t,0));
  tl.set({playhead:t}); if(tl.render)tl.render();
  return t;
 },{args:{t:'seconds'},desc:'نقل رأس القراءة'});
 register('timeline.info',function(){
  if(!window.tl||!tl.state)throw new Error('no_timeline');
  const s=tl.state;
  return {playhead:s.playhead,tracks:(s.tracks||[]).length,clips:(s.clips||[]).length,sel:(s.sel||[]).slice()};
 },{desc:'حالة التايم لاين'});

 /* التشغيل */
 register('playback.toggle',function(){
  if(window.PB&&PB.toggle){PB.toggle();return 'pb';}
  throw new Error('no_playback');
 },{desc:'تشغيل/إيقاف'});
 register('playback.stats',function(){
  if(!window.PB||!PB.stats)throw new Error('no_playback');
  return PB.stats();
 },{desc:'أرقام التشغيل'});

 /* الأدوات */
 register('tool.open',function(a){
  if(!a.id)throw new Error('need_id');
  if(!window.ST||!ST.openTool)throw new Error('no_studio');
  ST.openTool(a.id); return a.id;
 },{args:{id:'tool id'},desc:'فتح أداة'});
 register('tool.list',function(){
  return (window.TOOLMAN||[]).map(function(t){return {id:t.id,name:t.name,cat:t.cat};});
 },{desc:'قائمة الأدوات'});
})();
