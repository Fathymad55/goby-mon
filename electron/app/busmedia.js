/* busmedia.js — أوامر الصوت والميديا والمكتبة الموسيقية على ناقل الأوامر (index.html).
   audio.add/media.add هنا بتنفّذ على محرّك index نفسه (أوامر bus.js كانت متوقعة تايم لاين shell2).
   music.list/music.add بيدوا موسيقى تصويرية من مكتبة مدمجة (تسجيلات حقيقية بترخيص حر). */
(function(){
 const R=(n,f,m)=>{try{window.BUS.register(n,f,m)}catch(e){}};
 if(!window.BUS||!window.BUS.register)return;

 const MUSIC=[
  {name:'first-light',file:'assets/music/first-light.mp3',dur:131,lic:'CC0 1.0',src:'OpenGameArt'}
 ];
 window.MUSICLIB=MUSIC;

 function audioTrack(){ let t=(S.tracks||[]).find(x=>x.k==='audio'); return t; }

 R('audio.add',function(a){
  const src=String((a&&a.src)||'').trim(); if(!src)throw new Error('need_src');
  const at=Math.max(0,Number(a&&a.at)||0);
  const dur=Math.max(.1,Number(a&&a.dur)||8);
  const c=addClip({type:'audio',src:src,name:src.split('/').pop(),dur:dur,p:{vol:(a&&a.vol!=null?Math.max(0,Math.min(1,+a.vol)):.5)}});
  c.start=at;
  buildTL();req();
  return {id:c.id,start:c.start,dur:c.dur,src:src};
 },{args:{src:'string: file path or https url',at:'seconds',dur:'seconds',vol:'0..1'},desc:'ضيف مقطع صوت (ملف أو رابط)'});

 R('media.add',function(a){
  const src=String((a&&a.src)||'').trim(); if(!src)throw new Error('need_src');
  const ext=(src.split('?')[0].split('.').pop()||'').toLowerCase();
  const isVid=['mp4','webm','mov','m4v'].indexOf(ext)>=0;
  const at=Math.max(0,Number(a&&a.at)||0);
  const dur=Math.max(.1,Number(a&&a.dur)||(isVid?5:4));
  const el=isVid?document.createElement('video'):document.createElement('img');
  el.crossOrigin='anonymous'; el.src=src; if(isVid){el.muted=true;el.playsInline=true;el.preload='auto'}
  const c=addClip({type:'media',el:el,name:src.split('/').pop(),dur:dur,p:{x:.5,y:.5,sc:1,op:1}});
  c.start=at;
  buildTL();req();
  return {id:c.id,start:c.start,dur:c.dur,kind:isVid?'video':'image',src:src};
 },{args:{src:'string: file path or https url',at:'seconds',dur:'seconds'},desc:'ضيف صورة أو فيديو من ملف أو رابط'});

 R('music.list',function(){
  return MUSIC.map(function(m){return {name:m.name,file:m.file,dur:m.dur,lic:m.lic,src:m.src}});
 },{desc:'مكتبة الموسيقى التصويرية المدمجة'});

 R('music.add',function(a){
  const name=String((a&&a.name)||'').trim();
  const m=MUSIC.filter(function(x){return x.name===name})[0]||MUSIC[0];
  const at=Math.max(0,Number(a&&a.at)||0);
  const dur=Math.max(.5,Number(a&&a.dur)||m.dur);
  const vol=(a&&a.vol!=null?Math.max(0,Math.min(1,+a.vol)):.35);
  const c=addClip({type:'audio',src:m.file,name:m.name,dur:dur,p:{vol:vol}});
  c.start=at;
  buildTL();req();
  return {id:c.id,name:m.name,start:c.start,dur:c.dur,vol:vol,file:m.file};
 },{args:{name:'string: music name (see music.list)',at:'seconds',dur:'seconds',vol:'0..1'},desc:'حط موسيقى تصويرية على التايم لاين'});
})();
