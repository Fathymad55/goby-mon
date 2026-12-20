/* imgcache.js — نسخة مصغّرة للصور الكبيرة تتجهّز مرة واحدة وتُستخدم في كل فريم.
   المشكلة: صورة ٤٠٠٠×٣٠٠٠ كانت بتترسم كل فريم بمقاس ١٠٨٠×١٩٢٠ (تصغير ضخم في كل مرة)،
   فالتصدير يبطأ جدًا على الرندر البرمجي. بنعمل نسخة بمقاس أقصى (٢× المقاس المطلوب)
   ونرسم منها — النتيجة نفس الجودة تقريبًا وأسرع بكتير، والذاكرة أقل. */
(function(){
 if(window.IMGCACHE)return;
 const C=new WeakMap();
 const MAXPX=4096; /* أقصى ضلع للنسخة الوسيطة */
 function use(c,w,h){
  try{
   if(!c||c.type!=="media"||!c.el)return null;
   const el=c.el;
   if(el.tagName!=="IMG")return null;
   const nw=el.naturalWidth||el.width,nh=el.naturalHeight||el.height;
   if(!nw||!nh)return null;
   const want=Math.min(MAXPX,Math.max(2,Math.ceil(Math.max(w||0,h||0)*2)));
   if(Math.max(nw,nh)<=want*1.15)return null; /* مش كبيرة أوي — استخدم الأصل */
   let rec=C.get(el);
   if(rec&&rec.want>=want&&rec.canvas)return rec.canvas;
   const k=want/Math.max(nw,nh);
   const cw=Math.max(2,Math.round(nw*k)),ch=Math.max(2,Math.round(nh*k));
   const cv=document.createElement("canvas");cv.width=cw;cv.height=ch;
   const g=cv.getContext("2d");g.imageSmoothingQuality="high";
   g.drawImage(el,0,0,cw,ch);
   C.set(el,{canvas:cv,want,src:nw+"x"+nh});
   return cv;
  }catch(e){return null}
 }
 window.IMGCACHE={use,stats:()=>({n:C?1:0})};
})();
