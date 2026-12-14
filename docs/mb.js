/* mb.js — تحميل mediabunny (MPL-2.0) كـESM وتوفيره للتطبيق كـwindow.MB.
   لو التحميل فشل التطبيق يكمّل عادي على المسار القديم. */
(function(){
  if(window.MB||window.__mbLoading)return;
  window.__mbLoading=1;
  var s=document.createElement('script');
  s.type="module";
  s.textContent="import * as MB from './vendor/mediabunny.min.mjs';window.MB=MB;window.dispatchEvent(new Event('mb-ready'));";
  s.onerror=function(){try{console.warn('mediabunny load failed')}catch(e){}};
  document.head.appendChild(s);
})();
