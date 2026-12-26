// @ts-check
// Network-first مع إعادة تحقق من السيرفر: أونلاين = آخر نسخة دايمًا، أوفلاين = نسخة محفوظة.
// cache:"no-cache" بيتخطى كاش HTTP (max-age=600 بتاع Pages) وبيعمل 304 لو الملف ما اتغيرش،
// فمفيش تنزيل زيادة وبرضه مفيش ملف قديم بيتخدم من غير ما نعرف.
const C="montage-v2",F=["./","index.html","app.js","effects.js","manifest.json"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)).catch(()=>{}))});
self.addEventListener("activate",e=>{e.waitUntil((async()=>{try{const ks=await caches.keys();await Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))}catch(_){}try{await self.clients.claim()}catch(_){}})())});
self.addEventListener("fetch",e=>{
 const r=e.request;if(r.method!=="GET"||!/^https?:$/.test(r.url))return;
 let same=false;try{same=new URL(r.url).origin===self.location.origin}catch(_){}
 e.respondWith(fetch(r,same?{cache:"no-cache"}:undefined).then(res=>{
  if(same&&res&&res.ok){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp)).catch(()=>{})}
  return res
 }).catch(()=>caches.match(r)));
});
