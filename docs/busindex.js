/* busindex.js — يوصّل أوامر bus.js اللي كانت متوقعة محرّك shell2 بالمحرّر الأساسي (index.html).
   توسيع للكتالوج مش استبدال: أوامر bus.js كلها موجودة، واللي بيعتمد على __tl/PB
   بياخد تنفيذ أصلي على محرّك index (draw + S). */
(function(){
 const R=(n,f,m)=>{try{window.BUS.register(n,f,m)}catch(e){}};
 if(!window.BUS||!window.BUS.register)return;

 R('selection.info',function(){
   const ids=(S.msel&&S.msel.length)?S.msel.slice():(S.sel!=null?[S.sel]:[]);
   return {ids:ids,count:ids.length,primary:S.sel!=null?S.sel:null};
 },{desc:'الكليب المحدد في المحرّر'});

 R('timeline.frame',function(a){
   const t=(a&&a.time!=null)?+a.time:(S.t||0);
   const w=(a&&a.w)||S.w||1080, h=(a&&a.h)||S.h||1920;
   const c2=document.createElement('canvas');c2.width=w;c2.height=h;
   const g=c2.getContext('2d');
   try{g.fillStyle='#000';g.fillRect(0,0,w,h)}catch(e){}
   if(typeof draw!=='function')throw new Error('no_renderer');
   draw(g,t,w,h,1);
   const clips=(S.clips||[]).filter(c=>t>=c.start&&t<c.start+c.dur).map(c=>c.id);
   return {w:w,h:h,time:t,clips:clips,png:c2.toDataURL('image/png')};
 },{args:{time:'seconds',w:'px',h:'px'},desc:'فريم من مسار الرسم نفسه'});

 R('timeline.info',function(){
   return {clips:(S.clips||[]).length,playhead:S.t||0,dur:S.dur||0,w:S.w||0,h:S.h||0,sel:S.sel!=null?S.sel:null};
 },{desc:'حالة التايم لاين'});

 R('selection.select',function(a){
   const id=(a&&a.id!=null)?+a.id:null;
   if(id==null)throw new Error('need_id');
   if(!(S.clips||[]).some(c=>c.id===id))throw new Error('clip_not_found');
   S.sel=id;S.msel=[id];buildTL();insp();req();return {selected:id};
 },{args:{id:'clip id'},desc:'اختَر كليب'});
})();
