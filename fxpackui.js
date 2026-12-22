/* fxpackui.js — تاب المؤثرات الشفافة (WebM VP9 alpha): بيعرض حزمة FXPACK مجمّعة بالفئة،
   وبيضيف المؤثر كليب ميديا عادي (نفس الترانسفورم والدخول/الخروج والتكديس)، من غير أي كي. */
(function(){
 var CAT={"blood":"دم","impacts":"اصطدامات","horror":"رعب","lower-thirds":"لوَر ثيرد","titles":"عناوين","transitions":"انتقالات","shape-wipes":"مسحات أشكال","light-leaks":"تسريب ضوء","bokeh":"بوكيه","particles":"جسيمات","dust-grain":"غبار وحبيبات","hud":"HUD","countdowns":"عدّادات","arrows":"أسهم","social":"سوشيال","fire":"نار","smoke":"دخان","sparks":"شرر","explosions":"انفجارات","weather":"طقس","water":"ماء","energy":"طاقة","lightning":"برق"};
 function alphaOK(){
  try{
   var ua=navigator.userAgent||"";
   if(/iPhone|iPad|iPod/.test(ua))return false;
   if(/Safari/.test(ua)&&!/Chrome|Chromium|Edg|Android/.test(ua))return false;
   return !!document.createElement("video").canPlayType('video/webm; codecs="vp9"');
  }catch(e){return false}
 }
 var CACHE={};
 async function addFx(it){
  if(!alphaOK()){toast("المتصفح ده مش بيفك شفافية WebM (سفاري/آيفون). استخدم نسخة ويندوز أو أندرويد أو كروم.");return null}
  try{
   var v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=it.file;
   var alt=window.FXPACK_ALT&&window.FXPACK_ALT[it.id+"|file"];
   // المعاينة بترسم بعد ما الـseek يخلص؛ لازم نعيد الرسم لما الفريم يوصل وإلا الكليب يبان فاضي
   var redraw=function(){try{if(window.S&&S.playing)return;try{_rSig=""}catch(e2){}req()}catch(e){}};
   v.addEventListener("seeked",redraw);v.addEventListener("loadeddata",redraw);
   var wait=function(){return new Promise(function(r){v.onloadeddata=function(){r(true)};v.onerror=function(){r(false)};setTimeout(function(){r(false)},10000)})};
   var ok=await wait();
   if(!ok&&alt){try{window.fxpackCdnDead&&window.fxpackCdnDead()}catch(e){}v.src=alt;ok=await wait()}
   if(!ok){toast("مقدرتش أحمّل المؤثر");return null}
   // الافتراضي: لو نسبة المشروع زي نسبة المؤثر نستخدم fit الحزمة، ولو مختلفة (مشروع أفقي مثلاً) نحتوي المؤثر
   var pa=(S.w||16)/(S.h||9),ia=(it.w||540)/(it.h||960),fitD=Math.abs(pa-ia)/ia<0.06?(it.fit||"cover"):"contain";
   var c=addClip({type:"media",track:"media",el:v,src:it.file,name:it.ar,dur:it.dur||3,p:{fit:fitD,anc:it.anchor||"center",vol:0,bm:(it.blend==="add"?"lighter":(it.blend&&it.blend!=="normal"?it.blend:undefined))}});
   if(c){c.fxpack=it.id;c.licence=it.licence;c.alpha=true;toast("المؤثر «"+it.ar+"» اتحط على التايم لاين")}
   return c;
  }catch(e){toast("مقدرتش أضيف المؤثر");return null}
 }
 window.addFxPack=addFx;
 window.fxPackGrid=function(add,g){
  var L=window.FXPACK||[];if(!L.length)return;if(!window.__TH){window.__TH={};var pend=0;L.forEach(function(it){if(it.thumb){var im=new Image(),fin=0;var done=function(){if(fin)return;fin=1;if(--pend===0){try{_rSig=""}catch(e){}try{buildGrid()}catch(e){}}};im.onload=function(){window.__TH[it.thumb]=im;done()};im.onerror=function(){var a=window.FXPACK_ALT&&window.FXPACK_ALT[it.id+"|thumb"];if(a&&im.src.indexOf(a)<0){try{window.fxpackCdnDead&&window.fxpackCdnDead()}catch(e){}im.src=a;return}done()};im.src=it.thumb;pend++}})}var TH=window.__TH||{};
  var ok=alphaOK();
  var hd=document.createElement("div");hd.style.cssText="grid-column:1/-1;font-size:12px;color:#8fe0a8;padding:6px 2px";
  hd.textContent="مؤثرات شفافة ("+L.length+") — فيديو WebM بقناة شفافية، من غير كي"+(ok?"":" — المتصفح ده مش بيفك الشفافية");
  if(!ok)hd.style.color="#ffd166";
  g.appendChild(hd);
  var last="";
  L.forEach(function(it){
   if(it.cat!==last){last=it.cat;var h=document.createElement("div");h.style.cssText="grid-column:1/-1;font-size:11px;color:#8a97a8;padding:4px 2px;border-top:1px solid #1f2733";h.textContent=CAT[it.cat]||it.cat;g.appendChild(h)}
   add(it.ar,thumb(function(x,s){x.fillStyle="#141c2b";x.fillRect(0,0,s,s);var im2=TH[it.thumb];if(!im2&&it.thumb){im2=new Image();im2.onload=function(){try{x.clearRect(0,0,s,s);x.fillStyle="#141c2b";x.fillRect(0,0,s,s);x.drawImage(im2,0,0,s,s)}catch(e){}};im2.onerror=function(){var a=window.FXPACK_ALT&&window.FXPACK_ALT[it.id+"|thumb"];if(a&&im2.src.indexOf(a)<0){try{window.fxpackCdnDead&&window.fxpackCdnDead()}catch(e){}im2.src=a}};im2.src=it.thumb;TH[it.thumb]=im2}if(im2&&im2.complete&&im2.naturalWidth){x.drawImage(im2,0,0,s,s);return}x.strokeStyle="#39d0ff55";for(var i=0;i<s;i+=8){x.beginPath();x.moveTo(i,0);x.lineTo(i,s);x.stroke()}x.fillStyle="#39d0ff";x.font="700 11px Cairo,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText(CAT[it.cat]||it.cat,s/2,s/2-6);x.fillStyle="#8fb6d6";x.font="700 9px Cairo,sans-serif";x.fillText((it.dur||3)+" ث · شفاف",s/2,s/2+12)}),function(){return addFx(it)});
  });
 };
})();
