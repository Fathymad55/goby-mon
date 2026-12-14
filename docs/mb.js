/* mb.js — تحميل mediabunny (MPL-2.0) عند الطلب فقط، وتوفيره للتطبيق كـwindow.MB.
   الملف 765KB ومش محتاجينه غير وقت التصدير، فمش بنحمّله مع إقلاع البرنامج.
   استخدم window.MBload() في أي مكان محتاج mediabunny؛ لو فشل التحميل التطبيق يكمّل
   على المسار القديم (seek بعنصر <video>). */
(function(){
  if(window.MBload)return;
  var p=null;
  window.MBload=function(){
    if(window.MB)return Promise.resolve(window.MB);
    if(p)return p;
    p=new Promise(function(res,rej){
      var s=document.createElement('script');
      s.type="module";
      s.textContent="import * as MB from './vendor/mediabunny.min.mjs';window.MB=MB;window.dispatchEvent(new Event('mb-ready'));";
      s.onerror=function(){p=null;try{console.warn('mediabunny load failed')}catch(e){}rej(new Error('mediabunny load failed'))};
      window.addEventListener('mb-ready',function(){res(window.MB)},{once:true});
      document.head.appendChild(s);
      setTimeout(function(){if(!window.MB){p=null;rej(new Error('mediabunny timeout'))}},20000);
    });
    return p;
  };
})();
