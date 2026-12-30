/* ==========================================================================
   gm-templates-hub.js — قوالب افتكاسات في مكتبة القوالب (تبويب «قوالب»)
   --------------------------------------------------------------------------
   ١. «دوبلاج كوميدى»: بيبني نفس مشهد القالب الرسمي (قصاصة + لوجو + شريط الحلقة)
      وبيضيف «سلوت فيديو» جوه الكادر — استبدال الفيديو بيغيّر الفيديو بس،
      والكادر والقصاصة واللوجو زي ما هما.
   ٢. قوالب السلاسل: «ماذا لو» + «سلسلة الحقائق» + «سلسلة الأغاني»، كل واحد
      بتصميمه وألوانه ومقاسه، ومبني على ستايلات السلاسل في GMPALETTES.
   ٣. «احفظ المشروع كقالب»: بياخد ترتيب المسارات والستايلات والحركات والتوقيتات
      ويعمل منهم قالب يتحمّل على مشروع جديد.
   ٤. «استبدال ميديا القالب»: بيغيّر الفيديو/الصورة في كل الكليبات اللي بتستخدمها
      مع الحفاظ على الحركة والتوقيت والكادر.
   ٥. كل قالب في الشبكة له معاينة مصغّرة متحركة (رسم حقيقي للقالب بيتحرك مع الوقت).
   ========================================================================== */
(function(){
 if(window.__GMTPLHUB) return; window.__GMTPLHUB=1;
 var LS='goby.mytemplates', LSMAX=24;
 var FONTS={ 'Cairo Black':'Cairo Black', 'Tajawal':'Tajawal', 'Lalezar':'Lalezar', 'Cairo':'Cairo', 'Alexandria':'Alexandria' };
 function fam(f){ return '"'+(FONTS[f]||f||'Cairo Black')+'", Cairo, Tajawal, sans-serif' }
 function toastIt(m){ try{ toast(m) }catch(e){} }
 function rr(x,a,b,w,h,r){
  r=Math.max(0,Math.min(r||0,Math.min(w,h)/2));
  x.beginPath();
  if(x.roundRect){ x.roundRect(a,b,w,h,r); return }
  x.moveTo(a+r,b); x.arcTo(a+w,b,a+w,b+h,r); x.arcTo(a+w,b+h,a,b+h,r); x.arcTo(a,b+h,a,b,r); x.arcTo(a,b,a+w,b,r); x.closePath();
 }
 /* حبيبات ورق ثابتة (seed) عشان ما ترقصش مع الوقت */
 function rnd(seed){ var s=seed||7; return function(){ s=(s*1103515245+12345)&0x7fffffff; return s/0x7fffffff } }
 function grain(x,w,h,n,a,seed){
  var R=rnd(seed||11); x.save(); x.globalAlpha=a||.05; x.fillStyle='#000';
  for(var i=0;i<(n||220);i++){ var gx=R()*w, gy=R()*h, s=Math.max(.6,w/1080*1.3); x.fillRect(gx,gy,s,s) }
  x.restore();
 }
 /* قصاصة ورق ممزقة — نفس شكل القصاصة المستخدم في قالب الدوبلاج */
 function tornPaper(x,a,b,w,h,seed,fill){
  var R=rnd(seed||7), k=w/1080;
  x.save();
  x.shadowColor='rgba(0,0,0,.42)'; x.shadowBlur=14*k; x.shadowOffsetX=3*k; x.shadowOffsetY=12*k;
  x.fillStyle=fill||'#FAF3E6'; x.beginPath(); x.rect(a,b,w,h); x.fill();
  x.restore();
  x.save(); x.fillStyle=fill||'#FAF3E6'; x.beginPath(); x.moveTo(a,b);
  var px=a;
  while(px<a+w){ var st=(30+R()*26)*k, nx=Math.min(a+w,px+st); x.lineTo(nx,b+(R()*10-5)*k); px=nx }
  var py=b;
  while(py<b+h){ var st2=(30+R()*26)*k, ny=Math.min(b+h,py+st2); x.lineTo(a+w+(R()*10-5)*k,ny); py=ny }
  px=a+w;
  while(px>a){ var st3=(30+R()*26)*k, nx2=Math.max(a,px-st3); x.lineTo(nx2,b+h+(R()*10-5)*k); px=nx2 }
  py=b+h;
  while(py>b){ var st4=(30+R()*26)*k, ny2=Math.max(b,py-st4); x.lineTo(a+(R()*10-5)*k,ny2); py=ny2 }
  x.closePath(); x.fill(); x.restore();
 }
 /* صور القالب بتتحمّل مرة واحدة وبتتخزّن */
 var IMG={};
 function loadImg(src){
  if(IMG[src]) return IMG[src];
  IMG[src]=new Promise(function(res){ var i=new Image(); i.onload=function(){res(i)}; i.onerror=function(){res(null)}; i.src=src });
  return IMG[src];
 }
 function imgNow(src){ var p=IMG[src]; return (p&&p.__done)?p.__img:null }
 function warmImgs(list){ (list||[]).forEach(function(s){ loadImg(s).then(function(i){ if(i){ IMG[s].__done=1; IMG[s].__img=i; try{ if(window.GMTPL&&GMTPL.repaint)GMTPL.repaint() }catch(e){} } }) }) }
 /* نص المعاينة: نفس مقاسات ومحاذاة كليب النص الحقيقي */
 function paintText(x,tx,w,h,k){
  var size=(tx.size||90)*k;
  x.save(); x.direction='rtl'; x.textAlign='center'; x.textBaseline='middle';
  x.font=(tx.weight||800)+' '+size+'px '+fam(tx.font);
  var tw0=x.measureText(tx.text).width, maxW=w*.9;
  if(tw0>maxW){ size=Math.max(8,size*maxW/tw0); x.font=(tx.weight||800)+' '+size+'px '+fam(tx.font) }
  var px=tx.x*w, py=tx.y*h;
  if(tx.pill){ x.fillStyle=tx.pill; var tw=x.measureText(tx.text).width; rr(x,px-tw/2-size*.35,py-size*.62,tw+size*.7,size*1.24,size*.6); x.fill() }
  if(tx.stroke){ x.lineWidth=size*.11; x.strokeStyle=tx.stroke; x.lineJoin='round'; x.strokeText(tx.text,px,py) }
  x.fillStyle=tx.col||'#fff'; x.fillText(tx.text,px,py);
  x.restore();
 }
 /* سلوت فاضي: بيبان مكان الفيديو لحد ما المستخدم يستبدله.
    بيترسم بنفس نسبة كادر القالب (مش نسبة السلوت) عشان الرسم بـ fit:'cover'
    يحطه بالظبط جوه نافذة السلوت. */
 function slotPlaceholder(spec){
  var W=540, H=Math.round(W*(spec.h||1920)/(spec.w||1080)), k=W/1080;
  var s=spec.slot, sx=s.x*W, sy=s.y*H, sw=s.w*W, sh=s.h*H, r=(s.rad||0)*k;
  var cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  var x=cv.getContext('2d');
  var g=x.createLinearGradient(sx,sy,sx+sw,sy+sh);
  g.addColorStop(0,spec.ph1||'#101A22'); g.addColorStop(1,spec.ph2||'#0A1016');
  x.fillStyle=g; x.fillRect(sx,sy,sw,sh);
  x.save(); x.strokeStyle='rgba(255,255,255,.26)'; x.lineWidth=3*k*2; x.setLineDash([14*k*2,10*k*2]);
  rr(x,sx+9*k,sy+9*k,sw-18*k,sh-18*k,Math.max(4,r-6*k)); x.stroke(); x.restore();
  var cy=sy+sh*.42, rad=Math.min(sw,sh)*.085;
  x.fillStyle='rgba(255,255,255,.14)'; x.beginPath(); x.arc(sx+sw/2,cy,rad,0,7); x.fill();
  x.fillStyle=spec.accent||'#E9A83A'; x.beginPath();
  x.moveTo(sx+sw/2-rad*.34,cy-rad*.46); x.lineTo(sx+sw/2-rad*.34,cy+rad*.46); x.lineTo(sx+sw/2+rad*.5,cy); x.closePath(); x.fill();
  x.textAlign='center'; x.textBaseline='middle'; x.direction='rtl';
  var fs=Math.max(20*k,Math.min(sw,sh)*.072);
  x.fillStyle='rgba(255,255,255,.94)'; x.font='800 '+Math.round(fs)+'px '+fam('Tajawal');
  x.fillText('بدّل الفيديو من هنا',sx+sw/2,cy+rad*1.85);
  x.fillStyle='rgba(255,255,255,.58)'; x.font='700 '+Math.round(fs*.66)+'px '+fam('Tajawal');
  x.fillText('قوالب ← استبدال ميديا القالب',sx+sw/2,cy+rad*2.6);
  return cv;
 }
 /* ستايلات السلاسل جاهزة في index.html (GMPALETTES) — بنستخدمها بدل ما نكتب ألوان تانية */
 function pal(id){
  try{
   var P=(window.GMPALETTES&&window.GMPALETTES.series)||[];
   for(var i=0;i<P.length;i++) if(P[i].id===id){
    var o={}; (P[i].roles||[]).forEach(function(r){ o[r.r]=r.h }); return o;
   }
  }catch(e){}
  return {}
 }
 function lsGet(){
  try{ var a=JSON.parse(localStorage.getItem(LS)||'[]'); return Array.isArray(a)?a:[] }catch(e){ return [] }
 }
 function lsSet(a){
  try{ localStorage.setItem(LS,JSON.stringify(a)); return true }
  catch(e){ try{ localStorage.setItem(LS,JSON.stringify(a.slice(-6))); toastIt('مساحة الحفظ امتلت — شيلت أقدم قوالب') ; return true }catch(e2){ return false } }
 }
 /* ---- حركة ناعمة مشتركة: نفس منحنى الكي فريم اللي على كليب الميديا ---- */
 function smooth(p){ p=p<0?0:p>1?1:p; return p*p*(3-2*p) }
 function drift(t,dur,from,to){ return from+(to-from)*smooth(t/Math.max(.001,dur||1)) }
 /* ================= ١) ماذا لو ================= */
 var PWHAT=pal('s-whatif');
 var WHAT={
  id:'whatif', name:'ماذا لو', tag:'سلسلة ماذا لو', w:1080, h:1920, dur:12,
  accent:PWHAT.accent||'#FFD84D', ph1:'#2A1420', ph2:'#160B11',
  desc:'سؤال كبير فوق + فيديو مربّع بإطار ذهبي + كابشن على كارت. زوم بطيء.',
  slot:{x:90/1080, y:380/1920, w:900/1080, h:900/1920, rad:26},
  rules:['السؤال هو العنوان الكبير فوق، والإجابة في الكابشن — حلقة = سؤال واحد.','زوم وحركة كاميرا بطيئة طول الحلقة، ومفيش ثانية ساكنة.','الكابشن بيتكتب كلمة كلمة مع صوت الراوي.','الصوت من تطبيقات المستخدم (صوت مصر)، ومفيش موسيقى.','الأرقام باللاتيني، والخط واحد واضح.'],
  kf:function(d){ return {sc:[[0,1,'ease'],[d,1.08,'ease']]} },
  texts:[
   {key:'tag', text:'ماذا لو', x:.5, y:.055, size:36, col:PWHAT.accent||'#FFD84D', font:'Tajawal', weight:700, pill:'#FFD84D1f'},
   {key:'title', text:'ماذا لو اختفت الكهرباء سنة كاملة؟', x:.5, y:.138, size:84, col:PWHAT.text_primary||'#DFEDFF', font:'Cairo Black', weight:900},
   {key:'caption', text:'العالم كله يرجع لعصر الظلام من تاني', x:.5, y:.795, size:58, col:'#DFEDFF', font:'Tajawal', weight:800, cap:true},
   {key:'logo', text:'افتكاسات', x:.5, y:.918, size:62, col:PWHAT.accent||'#FFD84D', font:'Lalezar', weight:400},
   {key:'series', text:'ماذا لو • حلقة جديدة', x:.5, y:.962, size:30, col:PWHAT.text_secondary||'#9A8A94', font:'Tajawal', weight:700}
  ],
  paintBg:function(x,t,w,h){
   var k=w/1080, s=this.slot;
   var g=x.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#2A1622'); g.addColorStop(.55,'#3A1F2B'); g.addColorStop(1,'#160B11');
   x.fillStyle=g; x.fillRect(0,0,w,h);
   /* وهج بيتنفّس ورا الفيديو */
   var gx=w*(.5+.16*Math.sin(t*.55)), gy=h*(.34+.05*Math.cos(t*.7)), rad=w*.95;
   var rg=x.createRadialGradient(gx,gy,0,gx,gy,rad);
   rg.addColorStop(0,'rgba(255,216,77,.17)'); rg.addColorStop(.45,'rgba(255,216,77,.05)'); rg.addColorStop(1,'rgba(0,0,0,0)');
   x.fillStyle=rg; x.fillRect(0,0,w,h);
   /* خطوط قطرية خفيفة */
   x.save(); x.globalAlpha=.08; x.strokeStyle='#DFEDFF'; x.lineWidth=Math.max(.6,1.1*k);
   var step=h/13;
   for(var i=-2;i<15;i++){ var yy=h*(i/13)+((t*16)%step); x.beginPath(); x.moveTo(0,yy); x.lineTo(w,yy-h*.16); x.stroke() }
   x.restore();
   /* ظل الفيديو */
   x.save(); x.shadowColor='rgba(0,0,0,.55)'; x.shadowBlur=34*k; x.shadowOffsetY=20*k;
   x.fillStyle='rgba(0,0,0,.55)'; rr(x,s.x*w,s.y*h,s.w*w,s.h*h,s.rad*k); x.fill(); x.restore();
   /* كارت الكابشن */
   var cy=.795*h, chh=190*k, cw=Math.min(w*.88,940*k);
   x.save(); x.shadowColor='rgba(0,0,0,.35)'; x.shadowBlur=18*k; x.shadowOffsetY=8*k;
   x.fillStyle='rgba(90,48,64,.62)'; rr(x,(w-cw)/2,cy-chh/2,cw,chh,26*k); x.fill(); x.restore();
   x.fillStyle='rgba(255,216,77,.85)'; rr(x,(w-cw)/2+40*k,cy+chh/2-26*k,cw-80*k,6*k,3*k); x.fill();
   grain(x,w,h,200,.05,17);
  },
  paintTop:function(x,t,w,h){
   var k=w/1080, s=this.slot, sx=s.x*w, sy=s.y*h, sw=s.w*w, sh=s.h*h, r=s.rad*k;
   x.save();
   rr(x,sx,sy,sw,sh,r); x.clip();
   var ig=x.createLinearGradient(0,sy,0,sy+sh*.22);
   ig.addColorStop(0,'rgba(0,0,0,.35)'); ig.addColorStop(1,'rgba(0,0,0,0)');
   x.fillStyle=ig; x.fillRect(sx,sy,sw,sh*.24);
   x.restore();
   x.save(); x.strokeStyle='rgba(255,216,77,.62)'; x.lineWidth=Math.max(1.5,3*k); rr(x,sx,sy,sw,sh,r); x.stroke();
   /* أركان ذهبية */
   x.strokeStyle='rgba(255,216,77,.95)'; x.lineWidth=Math.max(2,6*k); x.lineCap='round';
   var L=42*k;
   [[sx+r,sy],[sx+sw-r,sy],[sx+r,sy+sh],[sx+sw-r,sy+sh]].forEach(function(p,i){
    var dir=i<2?1:-1; x.beginPath(); x.moveTo(p[0]-L/2,p[1]); x.lineTo(p[0]+L/2,p[1]); x.stroke();
   });
   x.restore();
  }
 };
 /* ================= ٢) سلسلة الحقائق ================= */
 var PFACT=pal('s-facts');
 var FACT={
  id:'facts', name:'سلسلة الحقائق', tag:'سلسلة الحقائق / الأحداث', w:1080, h:1920, dur:14,
  accent:PFACT.accent||'#C84630', ph1:'#D9CFC0', ph2:'#BFB29C',
  desc:'لوح ورق دافي + كومة صور بتحرّك لفوق + قصاصة كابشن كلمة كلمة + اللوجو.',
  slot:{x:130/1080, y:430/1920, w:820/1080, h:900/1920, rad:6},
  rules:['لوح ورق دافي + صور أرشيف حقيقية، والكابشن على قصاصة ورق.','القصاصة بتكبر مع الكلمات: حوالي ٣ كلمات في السطر.','الصور بتتحرك لفوق مع الكلام (كاميرا من فوق لتحت).','المؤثرات الصوتية حقيقية وبحدود ٥٪ من صوت الراوي.','مفيش مواضيع مكررة، واللوجو آخر الحلقة حرف حرف.'],
  kf:function(d){ return {y:[[0,.505,'ease'],[d,.478,'ease']]} },
  texts:[
   {key:'title', text:'وادي الحيتان', x:.5, y:.115, size:78, col:PFACT.text_primary||'#292823', font:'Cairo Black', weight:900},
   {key:'source', text:'المصدر: هيئة المساحة الجيولوجية', x:.5, y:.168, size:28, col:PFACT.text_secondary||'#6B6459', font:'Tajawal', weight:700},
   {key:'caption', text:'قبل 40 مليون سنة كان هنا بحر', x:.5, y:.775, size:62, col:'#292823', font:'Tajawal', weight:800, cap:true},
   {key:'logo', text:'افتكاسات', x:.5, y:.895, size:64, col:'#292823', font:'Lalezar', weight:400},
   {key:'series', text:'سلسلة الحقائق', x:.5, y:.94, size:30, col:PFACT.text_secondary||'#6B6459', font:'Tajawal', weight:700}
  ],
  paintBg:function(x,t,w,h){
   var k=w/1080, s=this.slot;
   x.fillStyle=PFACT.background||'#F0EADC'; x.fillRect(0,0,w,h);
   var R=rnd(31); x.save(); x.globalAlpha=.05; x.strokeStyle='#8A7A5E'; x.lineWidth=Math.max(.5,k);
   for(var i=0;i<30;i++){ var yy=R()*h; x.beginPath(); x.moveTo(0,yy); x.lineTo(w,yy+(R()*18-9)*k); x.stroke() }
   x.restore();
   var vg=x.createRadialGradient(w/2,h*.45,h*.15,w/2,h*.5,h*.95);
   vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(96,74,40,.18)');
   x.fillStyle=vg; x.fillRect(0,0,w,h);
   /* كومة الصور: ورق مايل ورا الصورة، بيتحرك معاها لفوق */
   var dy=(drift(t,this.dur,.505,.478)-.5)*h;
   var cx=s.x*w, cy=s.y*h+dy, sw=s.w*w, sh=s.h*h;
   var stack=[[-3.4,-26*k,'#E2D5BD',18*k],[2.6,20*k,'#F8F1E3',12*k]];
   stack.forEach(function(L){
    x.save(); x.translate(cx+sw/2,cy+sh/2); x.rotate(L[0]*Math.PI/180);
    x.shadowColor='rgba(60,45,20,.35)'; x.shadowBlur=16*k; x.shadowOffsetY=8*k;
    x.fillStyle=L[2]; x.fillRect(-sw/2-8*k+L[3]*0,-sh/2+L[1],sw+16*k,sh+16*k);
    x.restore();
   });
   /* ظل الصورة نفسها */
   x.save(); x.shadowColor='rgba(50,38,18,.45)'; x.shadowBlur=26*k; x.shadowOffsetY=16*k;
   x.fillStyle='#FFFDF7'; x.fillRect(cx-14*k,cy-14*k,sw+28*k,sh+28*k); x.restore();
   /* قصاصة الكابشن */
   var scw=Math.min(w*.86,880*k), schh=210*k, scx=(w-scw)/2, scy=.775*h-90*k;
   tornPaper(x,scx,scy,scw,schh,9,PFACT.surface||'#FAF3E6');
   /* علامة الأكسنت على شمال القصاصة */
   x.save(); x.fillStyle=PFACT.accent||'#C84630'; rr(x,scx+34*k,scy+schh*.5-30*k,8*k,60*k,4*k); x.fill(); x.restore();
   grain(x,w,h,260,.045,23);
  },
  paintTop:function(x,t,w,h){
   var k=w/1080, s=this.slot, dy=(drift(t,this.dur,.505,.478)-.5)*h;
   var sx=s.x*w, sy=s.y*h+dy, sw=s.w*w, sh=s.h*h;
   x.save();
   x.strokeStyle='#FFFDF7'; x.lineWidth=26*k; x.strokeRect(sx-13*k,sy-13*k,sw+26*k,sh+26*k);
   x.strokeStyle='rgba(0,0,0,.10)'; x.lineWidth=Math.max(1,2*k); x.strokeRect(sx,sy,sw,sh);
   x.restore();
  }
 };
 /* ================= ٣) سلسلة الأغاني ================= */
 var PSONG=pal('s-songs');
 var SONG={
  id:'songs', name:'سلسلة الأغاني', tag:'سلسلة الأغاني', w:1080, h:1920, dur:14,
  accent:PSONG.accent||'#FFD84D', ph1:'#EDE9FF', ph2:'#D9D0F8',
  desc:'ستايل فلات: بقع بنفسجي وذهبي بتتحرك + الكلمة اللي بتتقال بتتلون ذهبي.',
  slot:{x:40/1080, y:340/1920, w:1000/1080, h:1000/1920, rad:30},
  rules:['فلات أنيميشن وكاميرا ثابتة، ومشاهد كتير على كلمات الأغنية.','الكابشن سطر كامل، والكلمة اللي بتتقال بتتلون ذهبي.','في المقاطع الموسيقية تظهر الفرقة بالآلات المناسبة.','نفس خط السلسلة بستايل كتابة مختلف.'],
  kf:function(d){ return {sc:[[0,1.03,'ease'],[d,1,'ease']]} },
  texts:[
   {key:'title', text:'اسم الأغنية', x:.5, y:.105, size:74, col:PSONG.text_primary||'#7357D8', font:'Cairo Black', weight:900},
   {key:'lyric', text:'وبنحبك يا دنيا وبنحبك يا دنيا', x:.5, y:.795, size:62, col:PSONG.text_secondary||'#5B44AD', font:'Tajawal', weight:800, cap:true, karaoke:true},
   {key:'logo', text:'افتكاسات', x:.5, y:.895, size:58, col:PSONG.text_primary||'#7357D8', font:'Lalezar', weight:400}
  ],
  paintBg:function(x,t,w,h){
   var k=w/1080, s=this.slot;
   x.fillStyle=PSONG.background||'#F8F7F2'; x.fillRect(0,0,w,h);
   /* بقع فلات بتتحرك */
   var blobs=[[.16,.14,.30,'rgba(115,87,216,.20)'],[.86,.30,.34,'rgba(255,216,77,.32)'],
              [.10,.72,.36,'rgba(115,87,216,.16)'],[.92,.88,.30,'rgba(255,216,77,.26)']];
   blobs.forEach(function(b,i){
    var bx=w*(b[0]+.03*Math.sin(t*.42+i*1.7)), by=h*(b[1]+.022*Math.cos(t*.36+i));
    var rad=w*b[2];
    var g=x.createRadialGradient(bx,by,0,bx,by,rad);
    g.addColorStop(0,b[3]); g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g; x.beginPath(); x.arc(bx,by,rad,0,7); x.fill();
   });
   /* خط ذهبي تحت العنوان */
   x.fillStyle='rgba(255,216,77,.9)'; rr(x,w*.5-110*k,.152*h,220*k,7*k,4*k); x.fill();
   /* خط ذهبي رفيع تحت سطر الكلمات */
   x.fillStyle='rgba(255,216,77,.75)'; rr(x,w*.5-70*k,.845*h,140*k,6*k,3*k); x.fill();
   /* ظل الفيديو */
   x.save(); x.shadowColor='rgba(58,43,120,.22)'; x.shadowBlur=30*k; x.shadowOffsetY=16*k;
   x.fillStyle='#EDE9FF'; rr(x,s.x*w,s.y*h,s.w*w,s.h*h,s.rad*k); x.fill(); x.restore();
  },
  paintTop:function(x,t,w,h){
   var k=w/1080, s=this.slot, sx=s.x*w, sy=s.y*h, sw=s.w*w, sh=s.h*h, r=s.rad*k;
   x.save();
   x.strokeStyle='rgba(255,255,255,.92)'; x.lineWidth=Math.max(2,9*k); rr(x,sx,sy,sw,sh,r); x.stroke();
   x.strokeStyle='rgba(115,87,216,.35)'; x.lineWidth=Math.max(1,2*k); rr(x,sx-2*k,sy-2*k,sw+4*k,sh+4*k,r+2*k); x.stroke();
   x.restore();
  }
 };
 /* ================= ٤) دوبلاج كوميدى ================= */
 var DUB={
  id:'dub', name:'دوبلاج كوميدى', tag:'دوبلاج', w:1080, h:1920, dur:12,
  accent:'#E9A83A', ph1:'#0F2224', ph2:'#07181A',
  desc:'مشهد جاهز: قصاصة ورق + إطار فيديو + لوجو + شريط الحلقة. الفيديو بيتستبدل والكادر بيفضل.',
  rules:['دوبلاج عامية بالكامل زي حوار المشهد.','لكل شخصية صوت من نفس جنسها.','كل جملة على حركة شفايفها في الصورة.','الصوت الأصلي بيتشال (mute) قبل التصدير.','الصورة copy بدون إعادة ترميز.','الكابشن جملة واحدة، ٤ كلمات كحد أقصى، نكتة مش وصف للمشهد.','التصدير: 1080×1920 · 25fps · H.264 CRF 24 · AAC 192k.'],
  /* نافذة الفيديو جوه إطار gm-dub-slot2.png: الإطار من 108 لـ 972 ومن 300 لـ 1380،
     والخط الأخضر 2px جوه، فالفيديو بيمسك من 112 لـ 968 ومن 304 لـ 1376 */
  slot:{x:112/1080, y:304/1920, w:856/1080, h:1072/1920, rad:28}
 };
 /* معاينة عامة لأي قالب: خلفية القالب + بلوك الفيديو + النصوص + طبقة الفريم */
 function genericPreview(spec){
  return function(x,t,w,h){
   var k=w/1080, s=spec.slot;
   spec.paintBg.call(spec,x,t,w,h);
   var sx=s.x*w, sy=s.y*h, sw=s.w*w, sh=s.h*h, r=(s.rad||0)*k;
   var g=x.createLinearGradient(sx,sy,sx+sw,sy+sh);
   g.addColorStop(0,spec.ph1||'#101A22'); g.addColorStop(1,spec.ph2||'#0A1016');
   x.save(); rr(x,sx,sy,sw,sh,r); x.clip(); x.fillStyle=g; x.fillRect(sx,sy,sw,sh);
   var ph=(t%6)/6, lx=sx-sw*.5+sw*2*ph;
   var lg=x.createLinearGradient(lx-sw*.25,0,lx+sw*.25,0);
   lg.addColorStop(0,'rgba(255,255,255,0)'); lg.addColorStop(.5,'rgba(255,255,255,.14)'); lg.addColorStop(1,'rgba(255,255,255,0)');
   x.fillStyle=lg; x.fillRect(sx,sy,sw,sh);
   var cy=sy+sh*.44, rr2=Math.min(sw,sh)*.10;
   x.fillStyle='rgba(255,255,255,.13)'; x.beginPath(); x.arc(sx+sw/2,cy,rr2,0,7); x.fill();
   x.fillStyle=spec.accent||'#E9A83A'; x.beginPath();
   x.moveTo(sx+sw/2-rr2*.32,cy-rr2*.44); x.lineTo(sx+sw/2-rr2*.32,cy+rr2*.44); x.lineTo(sx+sw/2+rr2*.48,cy); x.closePath(); x.fill();
   x.restore();
   spec.texts.forEach(function(tx){ paintText(x,tx,w,h,k) });
   spec.paintTop.call(spec,x,t,w,h);
  }
 }
 WHAT.preview=genericPreview(WHAT); FACT.preview=genericPreview(FACT); SONG.preview=genericPreview(SONG);
 /* معاينة الدوبلاج: بترسم نفس أصول القالب (الخلفية + الإطار) + قصاصة + لوجو */
 DUB.preview=function(x,t,w,h){
  var k=w/1080, s=this.slot;
  var bg=imgNow('assets/gm-dub-bg2.png');
  if(bg) x.drawImage(bg,0,0,w,h);
  else { var g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#0B2426'); g.addColorStop(1,'#061415'); x.fillStyle=g; x.fillRect(0,0,w,h) }
  var slot=imgNow('assets/gm-dub-slot2.png');
  var sx=s.x*w, sy=s.y*h, sw=s.w*w, sh=s.h*h;
  /* بلوك الفيديو جوه الإطار */
  var vg=x.createLinearGradient(sx,sy,sx+sw,sy+sh); vg.addColorStop(0,'#16292c'); vg.addColorStop(1,'#0b1a1c');
  x.save(); rr(x,sx,sy,sw,sh,s.rad*k); x.clip(); x.fillStyle=vg; x.fillRect(sx,sy,sw,sh);
  var ph=(t%6)/6, lx=sx-sw*.5+sw*2*ph;
  var lg=x.createLinearGradient(lx-sw*.25,0,lx+sw*.25,0);
  lg.addColorStop(0,'rgba(255,255,255,0)'); lg.addColorStop(.5,'rgba(255,255,255,.12)'); lg.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=lg; x.fillRect(sx,sy,sw,sh);
  var cy=sy+sh*.45, q=Math.min(sw,sh)*.09;
  x.fillStyle='rgba(255,255,255,.12)'; x.beginPath(); x.arc(sx+sw/2,cy,q,0,7); x.fill();
  x.fillStyle='#E9A83A'; x.beginPath(); x.moveTo(sx+sw/2-q*.32,cy-q*.44); x.lineTo(sx+sw/2-q*.32,cy+q*.44); x.lineTo(sx+sw/2+q*.48,cy); x.closePath(); x.fill();
  x.restore();
  if(slot) x.drawImage(slot,0,0,w,h);
  /* القصاصة + الكابشن + اللوجو + الشريط */
  var capTxt='أنا أبيض بالليل';
  x.save(); x.font='700 '+(76*k)+'px '+fam('Tajawal'); x.direction='rtl';
  var capW=x.measureText(capTxt).width; x.restore();
  var scrW=Math.max(220*k,capW+150*k);
  tornPaper(x,(w-scrW)/2,96*k,scrW,158*k,7,'#F3E8CD');
  paintText(x,{text:capTxt,x:.5,y:(96+44+76*.55)/1920,size:76,col:'#261A0C',font:'Tajawal',weight:700},w,h,k);
  paintText(x,{text:'افتكاسات',x:.5,y:(1610+104*.62)/1920,size:104,col:'#E9A83A',font:'Lalezar',weight:400},w,h,k);
  paintText(x,{text:'الحلقة الأولى • مسرح مصر',x:.5,y:(1752+32*.62)/1920,size:32,col:'#B0AA9C',font:'Tajawal',weight:500},w,h,k);
  x.save(); x.strokeStyle='rgba(233,168,58,.43)'; x.lineWidth=Math.max(1,2*k);
  x.beginPath(); x.moveTo(w*.28,1724*k/1); x.lineTo(w*.72,1724*k/1); x.stroke();
  x.fillStyle='#E9A83A'; x.beginPath(); x.moveTo(w*.28-14*k,1724*k/1-8*k); x.lineTo(w*.28-14*k,1724*k/1+22*k); x.lineTo(w*.28+10*k,1724*k/1+7*k); x.closePath(); x.fill();
  x.restore();
 };
 var SPECS=[DUB,WHAT,FACT,SONG];
 function byId(id){ for(var i=0;i<SPECS.length;i++) if(SPECS[i].id===id) return SPECS[i]; return null }
 /* ================= بناء القوالب ================= */
 function pushClip(c){
  c.id=S.uid++; c.trIn=c.trIn||'none'; c.trOut=c.trOut||'none'; c.trD=c.trD||.5; c.filt=c.filt||'none'; c.p=c.p||{};
  S.clips.push(c); return c;
 }
 function textP(tx){
  var p={x:tx.x,y:tx.y,size:tx.size,col:tx.col,font:tx.font,sh:0,shc:'transparent',shb:0};
  if(tx.pill)p.pill=tx.pill;
  if(tx.stroke)p.stroke=tx.stroke;
  if(tx.karaoke){ p.karaoke=1; p.kcol='#FFD84D' }
  return p;
 }
 function slotP(spec){
  var s=spec.slot;
  return {fit:'cover',cl:s.x,cr:1-(s.x+s.w),ct:s.y,cb:1-(s.y+s.h),rad:s.rad||0,vol:1};
 }
 /* ترتيب المسارات = ترتيب الطبقات: الأول في المصفوفة بيتـرسم آخر حاجة (فوق).
    عشان كده: طبقة القالب فوق، بعدها النص، بعدها الفيديو، وفي الآخر الخلفية. */
 function makeLayers(){
  var top={id:S.tid++,k:'fx',n:'طبقة القالب'}, text={id:S.tid++,k:'text',n:'نص القالب'},
      video={id:S.tid++,k:'media',n:'فيديو القالب'}, bg={id:S.tid++,k:'bg',n:'خلفية القالب'};
  S.tracks=[top,text,video,bg].concat(S.tracks||[]);
  return {top:top.id,text:text.id,video:video.id,bg:bg.id};
 }
 /* مشروع القالب لازم يبدأ من مسارات نضيفة: بناء «دوبلاج كوميدى» بيعتمد على
    ترتيب المسارات (الخلفية تحت، القصاصة فوق، الإطار فوق الفيديو). لو سيبتا
    مسارات القوالب اللي اتحمّلت قبله، الخلفية بترجع تترسم فوق القصاصة
    والنص يفضل لوحده على الخلفية الغامقة — ده اللي حصل في 62-dub-video. */
 function baseTracks(){
  return [{id:1,k:'fx',n:'مؤثرات',op:1,blend:'normal'},{id:2,k:'text',n:'نص'},
          {id:3,k:'shape',n:'عناصر'},{id:4,k:'media',n:'فيديو 1'},
          {id:5,k:'bg',n:'خلفية'},{id:6,k:'audio',n:'صوت 1'}];
 }
 function resetProject(spec){
  try{ pause() }catch(e){}
  snap();
  S.clips=[]; S.sel=null; S.msel=[]; S.t=0; S.playing=false;
  S.tracks=baseTracks(); S.tid=7;
  S.w=spec.w; S.h=spec.h; S.dur=spec.dur||12;
  try{ S.cam3=null; S.camK3=[]; S.camK=[]; S.camMode=null }catch(e){}
  try{ S.__demo=false }catch(e){}
 }
 function finishBuild(msg){
  try{ var sl=(S.clips||[]).filter(function(c){return c.slot}); if(sl.length)S.sel=sl[0].id }catch(e){}
  try{ sizeCanvas() }catch(e){}
  try{ buildTL() }catch(e){}
  try{ insp() }catch(e){}
  try{ if(window.reqFull)reqFull(); else req() }catch(e){}
  setTimeout(function(){ try{ sizeCanvas(); if(window.reqFull)reqFull(); else req() }catch(e){} },350);
  if(msg)toastIt(msg);
 }
 function buildSeries(spec){
  resetProject(spec);
  var L=makeLayers();
  pushClip({type:'code',kind:'gmtpl:'+spec.id,track:L.bg,start:0,dur:S.dur,p:{role:'bg'}});
  var v=pushClip({type:'media',track:L.video,start:0,dur:S.dur,name:'فيديو القالب',slot:1,tplId:spec.id,el:slotPlaceholder(spec),p:slotP(spec)});
  try{ if(spec.kf)v.kf=spec.kf(S.dur) }catch(e){}
  spec.texts.forEach(function(tx){
   var c=pushClip({type:'text',track:L.text,start:0,dur:S.dur,text:tx.text,p:textP(tx)});
   if(tx.cap){ c.cap=true; try{ c.words=capWords(tx.text,S.dur) }catch(e){ c.words=[] } c.p.cm='line' }
  });
  pushClip({type:'code',kind:'gmtpl:'+spec.id,track:L.top,start:0,dur:S.dur,p:{role:'top'}});
  finishBuild('القالب اتحمّل: '+spec.name+' — بدّل الفيديو من «استبدال ميديا القالب»');
 }
 /* دوبلاج: بنستخدم بناء القالب الرسمي زي ما هو، وبنضيف فوقه سلوت الفيديو
    على مسار تحت مسار الإطار بالظبط، فالكادر والقصاصة واللوجو ما بيتغيّروش. */
 function dubAddSlot(spec){
  var slotClip=null;
  (S.clips||[]).forEach(function(c){
   if(!slotClip&&c.type==='media'&&c.el&&/gm-dub-slot2?\.png/.test(String(c.el.src||'')))slotClip=c;
  });
  var trId=(slotClip&&slotClip.track);
  if(!trId){ var mt=(S.tracks||[]).filter(function(t){return t.k==='media'}); trId=mt.length?mt[0].id:null }
  var idx=-1; for(var i=0;i<S.tracks.length;i++) if(S.tracks[i].id===trId) idx=i;
  var tr={id:S.tid++,k:'media',n:'فيديو القالب'};
  /* الفيديو فوق صورة الإطار (المسار اللي فوقه في المصفوفة بيترسم بعده)،
     فالخط الأخضر والظل والانعكاس بتاع الإطار بيفضلوا باينين حواليه */
  if(idx>=0) S.tracks.splice(idx,0,tr); else S.tracks.push(tr);
  var v=pushClip({type:'media',track:tr.id,start:0,dur:Math.max(10,S.dur||12),name:'فيديو القالب',slot:1,tplId:'dub',el:slotPlaceholder(spec),p:slotP(spec)});
  orderDubLayers();
  return v;
 }
 /* ترتيب طبقات الدوبلاج بشكل ثابت: النصوص فوق، بعدها القصاصة، بعدها الفيديو،
    بعدها صورة الإطار (اللي فيها الخط الأخضر والظل والانعكاس)، وفي الآخر الخلفية.
    كده القصاصة واللوجو وشريط الحلقة مش بيتغطّوا مهما كان اللي اتبني قبلهم. */
 function orderDubLayers(){
  try{
   var bgT=null,slotT=null,paperT=null,videoT=null,texts=[];
   (S.clips||[]).forEach(function(c){
    var src=String((c.el&&c.el.src)||'');
    if(c.type==='media'&&/gm-dub-bg2?\.png/.test(src))bgT=c.track;
    else if(c.type==='media'&&/gm-dub-slot2?\.png/.test(src))slotT=c.track;
    else if(c.type==='code'&&c.kind==='dubframe')paperT=c.track;
    if(c.slot)videoT=c.track;
    if(c.type==='text'&&texts.indexOf(c.track)<0)texts.push(c.track);
   });
   var byId={}; (S.tracks||[]).forEach(function(t){ byId[t.id]=t });
   var used={}, order=[];
   function push(id){ if(id==null||used[id]||!byId[id])return; used[id]=1; order.push(byId[id]) }
   texts.forEach(push); push(paperT); push(videoT); push(slotT); push(bgT);
   var rest=(S.tracks||[]).filter(function(t){ return !used[t.id] });
   var fxTop=rest.filter(function(t){ return t.k==='fx' }), others=rest.filter(function(t){ return t.k!=='fx' });
   S.tracks=fxTop.concat(order,others);
  }catch(e){}
 }
 var origDub=window.gmDubTemplate||null;
 async function buildDub(){
  if(typeof origDub!=='function'){ toastIt('قالب الدوبلاج مش موجود في النسخة دي'); return }
  resetProject(DUB);
  try{ await origDub() }catch(e){ toastIt('بناء قالب الدوبلاج فشل: '+(e&&e.message||e)); return }
  try{ S.w=DUB.w; S.h=DUB.h }catch(e){}
  dubAddSlot(DUB);
  finishBuild('القالب اتحمّل: دوبلاج كوميدى — بدّل الفيديو من «استبدال ميديا القالب»');
 }
 function load(id){
  try{
   var spec=byId(id);
   if(!spec)return;
   if(id==='dub')buildDub(); else buildSeries(spec);
  }catch(e){ toastIt('تحميل القالب فشل: '+(e&&e.message||e)) }
 }
 /* ================= رسم طبقات القوالب جوه الرندر ================= */
 /* بنلفّ DRAW.render ونحترم اللي قبله. لو موديول تاني استبدل DRAW بعدينا
    (زي إصلاح draw.js في محور التصدير) بنعيد التركيب بدل ما نضيع. */
 function installDraw(){
  var prev=window.DRAW&&window.DRAW.render;
  if(prev&&prev.__gmtpl) return;
  window.DRAW=window.DRAW||{};
  var hook=function(ctx,c,lt,w,h,P){
   if(c&&typeof c.kind==='string'&&c.kind.indexOf('gmtpl:')===0){
    var spec=byId(c.kind.slice(6));
    if(spec){
     ctx.save();
     try{
      if(c.p&&c.p.role==='top') spec.paintTop.call(spec,ctx,lt,w,h);
      else spec.paintBg.call(spec,ctx,lt,w,h);
     }catch(e){}
     ctx.restore(); return;
    }
   }
   if(prev) return prev.apply(this,arguments);
  };
  hook.__gmtpl=1;
  window.DRAW.render=hook;
 }
 /* ================= استبدال الميديا مع الحفاظ على كل حاجة ================= */
 function mediaGroups(){
  var g={}, out=[];
  (S.clips||[]).forEach(function(c){
   if(c.type!=='media')return;
   var nm=c.mediaName||c.name||(c.el&&c.el.src)||('كليب '+c.id);
   if(!g[nm]){ g[nm]={name:nm,clips:[],slot:false}; out.push(g[nm]) }
   g[nm].clips.push(c); if(c.slot)g[nm].slot=true;
  });
  return out;
 }
 function sigOf(clips){
  return JSON.stringify((clips||[]).map(function(c){
   var o={}; for(var k in c){ if(k==='el'||k==='file'||k==='mediaName'||k==='name')continue; if(typeof c[k]==='function')continue; o[k]=c[k] }
   return o;
  }));
 }
 async function loadMediaFile(file){
  var url=URL.createObjectURL(file), ext=String(file.name||'').split('.').pop().toLowerCase();
  if(/^(mp4|webm|mov|mkv|m4v|avi|ogv)$/.test(ext)||/^video\//.test(file.type||'')){
   var v=document.createElement('video'); v.src=url; v.playsInline=true; v.preload='auto'; v.muted=true;
   var ok=await new Promise(function(r){ v.onloadeddata=function(){r(true)}; v.onerror=function(){r(false)}; setTimeout(function(){r(false)},12000) });
   if(!ok)throw new Error('الفيديو مش بيتقرأ في المتصفح');
   return {el:v,kind:'video',dur:v.duration||0,file:file,url:url};
  }
  if(/^image\//.test(file.type||'')||/^(png|jpe?g|webp|gif|bmp|avif)$/.test(ext)){
   var im=new Image(); im.src=url;
   await new Promise(function(r){ im.onload=r; im.onerror=r; setTimeout(r,8000) });
   if(!im.naturalWidth)throw new Error('الصورة مش بتتقرأ');
   return {el:im,kind:'image',dur:0,file:file,url:url};
  }
  throw new Error('نوع الملف مش مدعوم هنا — فيديو أو صورة');
 }
 async function replaceGroup(group,file){
  var m=await loadMediaFile(file);
  var before=sigOf(group.clips);
  group.clips.forEach(function(c){
   c.el=m.el; c.file=file; c.mediaName=file.name;
   if(c.slot)c.name='فيديو القالب'; else if(c.name&&/فيديو القالب/.test(c.name))c.name=file.name;
   if(m.kind==='video'&&c.p){ c.p.in=0 }
  });
  /* بنضيف الملف للمكتبة كمان لو مش موجود */
  try{
   var ex=(S.media||[]).filter(function(x){return x.name===file.name});
   if(!ex.length) S.media.push({name:file.name,kind:m.kind,el:m.el,file:file,dur:m.dur||0});
   else ex.forEach(function(x){ x.el=m.el; x.file=file; x.dur=m.dur||x.dur });
  }catch(e){}
  var after=sigOf(group.clips);
  try{ buildTL(); insp(); if(window.reqFull)reqFull(); else req() }catch(e){}
  var shortWarn='';
  if(m.kind==='video'){
   var cd=group.clips[0]&&group.clips[0].dur||0;
   if(m.dur&&cd&&m.dur<cd-.05)shortWarn=' — الفيديو ('+m.dur.toFixed(1)+'ث) أقصر من القالب ('+cd.toFixed(1)+'ث)، التوقيت زي ما هو';
  }
  toastIt((before===after?'اتبدلت الميديا — التوقيتات والحركات زي ما هي':'اتبدلت الميديا')+' · '+group.clips.length+' كليب'+shortWarn);
  return {same:before===after,n:group.clips.length,dur:m.dur};
 }
 /* ================= حفظ/تطبيق قوالب المستخدم ================= */
 function cleanClip(c){
  var o={};
  for(var k in c){
   if(k==='el'||k==='file'||k==='buf'||k==='abuf'||k==='rb'||k==='th'||k==='lot'||k==='seq'||k==='_bb'||k==='_bgc'||k==='_bgc2'||k==='_bgk')continue;
   if(typeof c[k]==='function')continue;
   o[k]=c[k];
  }
  return o;
 }
 function captureFrames(n){
  var out=[]; if(typeof window.__drawFrame!=='function')return out;
  var oldT=S.t;
  try{
   var W=126, H=Math.max(40,Math.round(126*(S.h||1920)/(S.w||1080)));
   for(var i=0;i<n;i++){
    var tt=(S.dur||10)*i/Math.max(1,n);
    var cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    try{ window.__drawFrame(cv.getContext('2d'),tt,W,H) }catch(e){}
    out.push(cv.toDataURL('image/webp',.7));
   }
  }catch(e){}
  try{ S.t=oldT; if(window.reqFull)reqFull() }catch(e){}
  return out;
 }
 function saveTemplate(name){
  try{
   var elName=new Map();
   (S.media||[]).forEach(function(m){ if(m.el)elName.set(m.el,m.name) });
   (S.clips||[]).forEach(function(c){
    if((c.type==='media'||c.type==='audio')&&!c.mediaName){ var nm=c.name||elName.get(c.el); if(nm)c.mediaName=nm }
   });
   var tpl={ id:'my'+Date.now().toString(36), name:name||('قالبي '+(lsGet().length+1)), at:Date.now(),
    w:S.w,h:S.h,dur:S.dur, fps:(typeof FPS==='function'?FPS():30), accent:'#4f8cff',
    tracks:JSON.parse(JSON.stringify(S.tracks||[])), tid:S.tid,
    clips:(S.clips||[]).map(cleanClip), frames:captureFrames(5),
    media:(S.media||[]).map(function(m){return {name:m.name,kind:m.kind,dur:m.dur}}) };
   var a=lsGet(); a.push(tpl); if(a.length>LSMAX)a=a.slice(-LSMAX);
   if(!lsSet(a)){ toastIt('مفيش مساحة لحفظ القالب'); return null }
   renderMine();
   toastIt('القالب اتحفظ: '+tpl.name+' — '+tpl.clips.length+' عنصر · '+tpl.w+'×'+tpl.h);
   return tpl;
  }catch(e){ toastIt('حفظ القالب فشل: '+(e&&e.message||e)); return null }
 }
 function applyUserTemplate(tpl){
  try{ pause() }catch(e){}
  snap();
  S.clips=[]; S.sel=null; S.msel=[]; S.t=0;
  S.w=tpl.w||1080; S.h=tpl.h||1920; S.dur=tpl.dur||12;
  try{ S.cam3=null; S.camK3=[]; S.camK=[]; S.camMode=null }catch(e){}
  S.tracks=(tpl.tracks||[]).map(function(t){ return Object.assign({},t) });
  var byName={}; (S.media||[]).forEach(function(m){ byName[m.name]=m });
  var miss=0, tmax=0;
  (tpl.clips||[]).forEach(function(c){
   var o=JSON.parse(JSON.stringify(c)); o.id=S.uid++;
   if(o.type==='media'||o.type==='audio'){
    var m=o.mediaName&&byName[o.mediaName];
    if(m){ o.el=m.el; o.file=m.file }
    else{ miss++; if(o.slot){ var sp=(o.tplId&&byId(o.tplId))||DUB; o.el=slotPlaceholder(sp) } }
   }
   S.clips.push(o);
  });
  S.tracks.forEach(function(t){ if(+t.id>tmax)tmax=+t.id });
  S.clips.forEach(function(c){ if(+c.track>tmax)tmax=+c.track });
  S.tid=tmax+1;
  finishBuild('القالب اتحمّل: '+tpl.name+(miss?(' — فيه '+miss+' ميديا مش موجودة، استخدم «استبدال ميديا القالب»'):''));
 }
 /* ================= الواجهة: كروت القوالب + المعاينات المتحركة ================= */
 var live=[];
 var BTN='font:800 10.5px Cairo,sans-serif;padding:5px 9px;border-radius:8px;border:1px solid #2a2f38;background:#1c2027;color:#cfd3da;cursor:pointer';
 var BTNP='font:800 10.5px Cairo,sans-serif;padding:5px 9px;border-radius:8px;border:1px solid #2f6df6;background:#2f6df6;color:#fff;cursor:pointer';
 function mkPreview(w,h){
  var c=document.createElement('canvas'); c.width=w||72; c.height=h||128;
  c.style.cssText='width:'+(w||72)+'px!important;height:'+(h||128)+'px!important;aspect-ratio:auto!important;object-fit:fill;border-radius:8px;flex:0 0 auto;background:#0b0e14;display:block';
  return c;
 }
 function cardFor(spec){
  var d=document.createElement('div');
  d.id='gmtplCard-'+spec.id; d.dataset.fav='1'; d.dataset.tpl=spec.id;
  if(spec.id==='dub'){ d.id='gmDubCard'; d.dataset.v='2' }
  d.style.cssText='position:relative;padding:0;text-align:center;background:#12151c;border:1px solid #2a2f38;border-radius:10px;overflow:hidden;cursor:pointer';
  d.onmouseenter=function(){ d.style.borderColor='#4f8cff' };
  d.onmouseleave=function(){ d.style.borderColor='#2a2f38' };
  d.title=spec.name+' — '+spec.desc+'\nدوس لتحميل القالب على المشروع';
  var cv=document.createElement('canvas'); cv.width=180; cv.height=320;
  cv.style.cssText='width:100%!important;height:auto!important;aspect-ratio:9/16!important;display:block;background:#0b0e14;object-fit:fill';
  d.appendChild(cv);
  var cap=document.createElement('div');
  cap.style.cssText='padding:3px 4px 4px;text-align:center';
  cap.innerHTML='<div style="font:800 10px/1.35 Cairo,sans-serif;color:#e6e8ee;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+spec.name+'</div>'+
   '<div style="font:700 8.5px/1.3 Cairo,sans-serif;color:#6b7280">'+spec.w+'×'+spec.h+' · '+(spec.dur||12)+'ث</div>';
  d.appendChild(cap);
  var q=document.createElement('button'); q.type='button'; q.textContent='؟';
  q.title='قواعد القالب';
  q.style.cssText='position:absolute;top:3px;left:3px;z-index:4;width:18px!important;height:18px!important;min-width:0;padding:0;border-radius:6px;border:1px solid #ffffff33;background:#000a;color:#cfd3da;font:800 11px/1 Cairo,sans-serif;cursor:pointer';
  q.onclick=function(e){ e.stopPropagation(); rulesDialog(spec) };
  d.appendChild(q);
  d.onclick=function(e){ e.stopPropagation(); load(spec.id) };
  live.push({cv:cv,spec:spec});
  return d;
 }
 function toolbar(){
  var d=document.createElement('div');
  d.style.cssText='display:flex;flex-direction:column;gap:5px;padding:2px 0 4px';
  var b1=document.createElement('button'); b1.type='button'; b1.id='gmtplSave'; b1.textContent='احفظ المشروع كقالب';
  b1.title='بيحفظ ترتيب المسارات والستايلات والحركات والتوقيتات، ويتحمّل على مشروع جديد';
  b1.style.cssText=BTN+'width:auto!important'; b1.onclick=function(e){ e.stopPropagation(); saveDialog() };
  var b2=document.createElement('button'); b2.type='button'; b2.id='gmtplRepl'; b2.textContent='استبدال ميديا القالب';
  b2.title='بيغيّر الفيديو أو الصورة ويسيب الحركة والتوقيت والكادر زي ما هم';
  b2.style.cssText=BTN+'width:auto!important'; b2.onclick=function(e){ e.stopPropagation(); replaceDialog() };
  d.appendChild(b1); d.appendChild(b2);
  return d;
 }
 function renderMine(){
  var box=document.getElementById('gmtplMine'); if(!box)return;
  box.innerHTML='';
  var list=lsGet();
  var hd=document.createElement('div');
  hd.style.cssText='font:800 11px Cairo,sans-serif;color:#8b90a0;padding:4px 0 2px';
  hd.textContent=list.length?('قالبي ('+list.length+')'):'قالبي — لسه مفيش. احفظ مشروعك كقالب.';
  box.appendChild(hd);
  list.slice().reverse().forEach(function(tpl){
   var d=document.createElement('div');
   d.dataset.fav='1'; d.id='gmtplMy-'+tpl.id;
   d.style.cssText='display:flex;gap:7px;align-items:center;padding:5px;border:1px solid #ffffff1f;border-radius:10px;background:#141821;margin-bottom:5px;cursor:pointer';
   var cv=mkPreview(56,100);
   d.appendChild(cv);
   var imgs=(tpl.frames||[]).map(function(u){ var i=new Image(); i.src=u; return i });
   if(imgs.length)live.push({cv:cv,frames:tpl.frames,imgs:imgs});
   var t=document.createElement('div'); t.style.cssText='flex:1 1 auto;min-width:0';
   t.innerHTML='<div style="font:800 11.5px Cairo,sans-serif;color:#e6e8ee;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(tpl.name)+'</div>'+
    '<div style="font:600 9.5px/1.5 Cairo,sans-serif;color:#8b90a0">'+(tpl.clips||[]).length+' عنصر · '+tpl.w+'×'+tpl.h+' · '+Math.round(tpl.dur||0)+'ث</div>';
   d.appendChild(t);
   var b=document.createElement('button'); b.type='button'; b.textContent='حمّل'; b.style.cssText=BTNP+'flex:0 0 auto';
   b.onclick=function(e){ e.stopPropagation(); applyUserTemplate(tpl) };
   d.appendChild(b);
   var x=document.createElement('button'); x.type='button'; x.textContent='×'; x.title='امسح القالب';
   x.style.cssText=BTN+'flex:0 0 auto;padding:4px 7px';
   x.onclick=function(e){
    e.stopPropagation();
    if(!confirm('تمسح القالب «'+tpl.name+'»؟'))return;
    lsSet(lsGet().filter(function(q){return q.id!==tpl.id}));
    renderMine(); toastIt('القالب اتمسح');
   };
   d.appendChild(x);
   d.onclick=function(e){ e.stopPropagation(); applyUserTemplate(tpl) };
   box.appendChild(d);
  });
 }
 function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]}) }
 var rafId=0, lastDraw=0;
 function drawAll(){
  var now=performance.now()/1000;
  live=live.filter(function(it){ return it.cv&&it.cv.isConnected });
  live.forEach(function(it){
   var cv=it.cv, x;
   try{ x=cv.getContext('2d') }catch(e){ return }
   var w=cv.width, h=cv.height;
   x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,w,h);
   if(it.spec){ try{ it.spec.preview(x,now%(it.spec.dur||12),w,h) }catch(e){} }
   else if(it.imgs&&it.imgs.length){
    var im=it.imgs[Math.floor(now*2)%it.imgs.length];
    if(im&&im.complete&&im.naturalWidth){ try{ x.drawImage(im,0,0,w,h) }catch(e){} }
    else { x.fillStyle='#12151c'; x.fillRect(0,0,w,h) }
   }
  });
 }
 function tick(ts){
  rafId=requestAnimationFrame(tick);
  if(document.hidden) return;
  var onTmpl=false;
  try{ onTmpl=(typeof tab!=='undefined'&&tab==='tmpl') }catch(e){}
  if(!onTmpl){ stopLoop(); return }
  if(ts-lastDraw<70) return;
  lastDraw=ts; drawAll();
 }
 function startLoop(){ if(!rafId){ lastDraw=0; rafId=requestAnimationFrame(tick) } }
 function stopLoop(){ if(rafId){ try{cancelAnimationFrame(rafId)}catch(e){}; rafId=0 } }
 /* ================= حوارات ================= */
 function modal(title,bodyHtml,onOk,okLabel){
  var ov=document.createElement('div'); ov.className='gmtplOv';
  ov.style.cssText='position:fixed;inset:0;z-index:9999;background:#000000b8;display:flex;align-items:center;justify-content:center;direction:rtl;padding:14px';
  var card=document.createElement('div');
  card.style.cssText='width:min(520px,94vw);max-height:84vh;overflow:auto;background:#161a20;border:1px solid #2a2f38;border-radius:14px;padding:14px 16px;color:#e6e8ee;font:600 12.5px/1.7 Tajawal,Cairo,sans-serif';
  card.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'+
   '<b style="font:800 14px Cairo,sans-serif">'+title+'</b>'+
   '<button class="gmtplX" style="background:#23272f;border:0;color:#cfd3da;border-radius:8px;padding:3px 10px;cursor:pointer;font:800 14px Cairo">×</button></div>'+
   '<div class="gmtplBody">'+bodyHtml+'</div>';
  ov.appendChild(card);
  document.body.appendChild(ov);
  ov.onclick=function(e){ if(e.target===ov)ov.remove() };
  card.querySelector('.gmtplX').onclick=function(){ ov.remove() };
  if(onOk){
   var bar=document.createElement('div'); bar.style.cssText='display:flex;gap:8px;margin-top:12px';
   var ok=document.createElement('button'); ok.type='button'; ok.id='gmtplOk'; ok.textContent=okLabel||'تمام'; ok.style.cssText=BTNP+'padding:8px 16px;font-size:12px';
   var no=document.createElement('button'); no.type='button'; no.textContent='إلغاء'; no.style.cssText=BTN+'padding:8px 14px;font-size:12px';
   no.onclick=function(){ ov.remove() };
   ok.onclick=function(){ onOk(card,ov) };
   bar.appendChild(ok); bar.appendChild(no); card.appendChild(bar);
  }
  return {ov:ov,card:card};
 }
 function rulesDialog(spec){
  if(spec.id==='dub'&&typeof window.gmDubNotes==='function'){ try{ window.gmDubNotes(); return }catch(e){} }
  var html='<ol style="margin:0;padding-inline-start:18px">'+(spec.rules||[]).map(function(r){ return '<li style="margin-bottom:4px">'+esc(r)+'</li>' }).join('')+'</ol>'+
   '<div style="margin-top:10px;color:#6b7280;font-size:11px">'+spec.w+'×'+spec.h+' · '+(spec.dur||12)+'ث'+(spec.tag?(' · '+spec.tag):'')+'</div>';
  modal('قواعد «'+spec.name+'»',html,null);
 }
 function saveDialog(){
  if(!(S.clips||[]).length){ toastIt('مفيش مشروع مفتوح تحفظه'); return }
  var def='قالبي '+(lsGet().length+1);
  var m=modal('احفظ المشروع كقالب',
   '<div style="color:#9aa0ac;margin-bottom:6px">بيتحفظ: ترتيب المسارات، الستايلات، الحركات (الكي فريمات)، التوقيتات، ومقاس المشروع.</div>'+
   '<label style="font:700 11px Cairo;color:#8b90a0">اسم القالب</label>'+
   '<input id="gmtplName" value="'+esc(def)+'" style="width:100%;background:#0f1319;border:1px solid #2a2f38;border-radius:8px;padding:8px 10px;color:#e6e8ee;font:700 13px Cairo;margin-top:4px">'+
   '<div style="color:#6b7280;margin-top:8px;font-size:11px">'+(S.clips||[]).length+' عنصر · '+S.w+'×'+S.h+' · '+Math.round(S.dur||0)+'ث</div>',
   function(card,ov){
    var nm=(card.querySelector('#gmtplName').value||def).trim()||def;
    ov.remove(); saveTemplate(nm);
   },'احفظ');
  setTimeout(function(){ var i=m.card.querySelector('#gmtplName'); if(i){ i.focus(); i.select() } },60);
 }
 function replaceDialog(){
  var groups=mediaGroups();
  if(!groups.length){ toastIt('مفيش ميديا في المشروع — حمّل قالب الأول'); return }
  var html='<div style="color:#9aa0ac;margin-bottom:8px">اختار الملف الجديد جنب كل ميديا. الحركة والتوقيت والكادر مش هيتغيّروا.</div>';
  groups.forEach(function(g,i){
   html+='<div style="display:flex;gap:8px;align-items:center;padding:7px;border:1px solid #ffffff17;border-radius:10px;margin-bottom:6px;background:#12161d">'+
    '<div style="flex:1 1 auto;min-width:0">'+
     '<div style="font:800 11.5px Cairo;color:#e6e8ee;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(g.name)+'</div>'+
     '<div style="font:600 10px Cairo;color:#8b90a0">'+g.clips.length+' كليب'+(g.slot?' · سلوت القالب':'')+'</div></div>'+
    '<input class="gmtplFile" data-g="'+i+'" type="file" accept="video/*,image/*" style="max-width:170px;font:600 10px Cairo;color:#9aa0ac">'+
   '</div>';
  });
  var m=modal('استبدال ميديا القالب',html,null);
  m.card.querySelectorAll('.gmtplFile').forEach(function(inp){
   inp.onchange=function(){
    var f=inp.files&&inp.files[0]; if(!f)return;
    var g=groups[+inp.dataset.g];
    replaceGroup(g,f).then(function(){ m.ov.remove(); renderMine() }).catch(function(e){ toastIt('الاستبدال فشل: '+(e&&e.message||e)) });
   };
  });
 }
 /* بعد إعادة تحميل الصفحة أو فتح مشروع، الكليبات بترجع من غير عناصر الميديا.
    سلوت القالب بيرجّعله البلاسهولدر عشان يفضل باين مكان الفيديو. */
 function ensurePlaceholders(){
  try{
   var changed=false;
   (S.clips||[]).forEach(function(c){
    if(c.slot&&!c.el){ var sp=byId(c.tplId||'dub')||DUB; c.el=slotPlaceholder(sp); changed=true }
   });
   if(changed){ try{ if(window.reqFull)reqFull(); else req() }catch(e){} }
  }catch(e){}
 }
 /* ================= التركيب في تبويب القوالب ================= */
 function mount(){
  try{
   var onTmpl=false;
   try{ onTmpl=(typeof tab!=='undefined'&&tab==='tmpl') }catch(e){}
   if(!onTmpl){ stopLoop(); return }
   var g=document.getElementById('grid'); if(!g)return;
   var sec=document.getElementById('gmtplSec');
   if(sec&&sec.parentNode===g){ startLoop(); return }
   if(sec)sec.remove();
   var od=document.getElementById('gmDubCard');
   if(od&&od.dataset.v!=='2')od.remove();
   var box=document.createElement('div');
   box.id='gmtplSec'; box.dataset.fav='1';
   box.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:6px;text-align:right;background:#0f1218;border:1px solid #ffffff1a;border-radius:12px;overflow:visible';
   var hd=document.createElement('div');
   hd.style.cssText='grid-column:1/-1;font:800 11.5px Cairo,sans-serif;color:#cfd3da';
   hd.textContent='قوالب افتكاسات';
   box.appendChild(hd);
   SPECS.forEach(function(spec){ box.appendChild(cardFor(spec)) });
   var tb=toolbar(); tb.style.gridColumn='1/-1'; box.appendChild(tb);
   var mine=document.createElement('div'); mine.id='gmtplMine';
   mine.style.cssText='grid-column:1/-1;display:flex;flex-direction:column;gap:0';
   box.appendChild(mine);
   var bar=g.querySelector('.libBar');
   if(bar&&bar.nextSibling) g.insertBefore(box,bar.nextSibling); else g.insertBefore(box,g.firstChild);
   renderMine(); startLoop(); drawAll();
  }catch(e){}
 }
 function installHooks(){
  try{
   var obg=window.buildGrid;
   if(typeof obg==='function'&&!obg.__gmtpl){
    window.buildGrid=function(){ var r=obg.apply(this,arguments); try{ setTimeout(mount,0) }catch(e){} return r };
    window.buildGrid.__gmtpl=1;
   }
  }catch(e){}
  try{ setInterval(mount,900) }catch(e){}
  try{ setInterval(ensurePlaceholders,2500) }catch(e){}
  try{ setInterval(installDraw,3000) }catch(e){}
  try{ document.addEventListener('visibilitychange',function(){ if(!document.hidden)mount() }) }catch(e){}
  try{
   if(typeof origDub==='function') window.gmDubTemplate=buildDub;
  }catch(e){}
  try{
   ['900 40px "Cairo Black"','800 40px "Tajawal"','400 40px "Lalezar"'].forEach(function(f){
    try{ document.fonts.load(f).then(function(){ drawAll() }).catch(function(){}) }catch(e){}
   });
   if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ drawAll() });
  }catch(e){}
 }
 warmImgs(['assets/gm-dub-bg2.png','assets/gm-dub-slot2.png']);
 installDraw();
 installHooks();
 window.GMTPL={
  specs:SPECS, load:load, buildDub:buildDub, save:saveTemplate, apply:applyUserTemplate,
  replace:replaceGroup, groups:mediaGroups, mine:lsGet, mount:mount, repaint:drawAll,
  dialog:{ save:saveDialog, replace:replaceDialog }, preview:function(id,cv){ var s=byId(id); if(s&&cv)s.preview(cv.getContext('2d'),1.5,cv.width,cv.height) }
 };
 try{ setTimeout(mount,1200) }catch(e){}
})();
