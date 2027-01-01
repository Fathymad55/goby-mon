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
 /* نص المعاينة: نفس مقاسات ومحاذاة كليب النص الحقيقي، مع لف السطر لو طويل */
 function paintText(x,tx,w,h,k){
  var size=(tx.size||90)*k;
  x.save(); x.direction='rtl'; x.textAlign='center'; x.textBaseline='middle';
  x.font=(tx.weight||800)+' '+size+'px '+fam(tx.font);
  var px=tx.x, py=tx.y, maxW=(tx.maxW||w*.9), lines=[tx.text];
  if(x.measureText(tx.text).width>maxW){
   var words=String(tx.text).split(' '), out=[], cur='';
   for(var i=0;i<words.length;i++){
    var tt=cur?cur+' '+words[i]:words[i];
    if(x.measureText(tt).width>maxW&&cur){ out.push(cur); cur=words[i] } else cur=tt;
   }
   if(cur)out.push(cur);
   if(out.length)lines=out;
  }
  var lh=txStep(tx.text,size,tx.font,tx.weight,maxW), y0=py-(lines.length-1)*lh/2;
  lines.forEach(function(l,i){
   var yy=y0+i*lh;
   if(tx.pill){ var ww=x.measureText(l).width; x.fillStyle=tx.pill; rr(x,px-ww/2-size*.4,yy-size*.62,ww+size*.8,size*1.24,size*.62); x.fill() }
   if(tx.stroke){ x.lineWidth=size*.11; x.strokeStyle=tx.stroke; x.lineJoin='round'; x.strokeText(l,px,yy) }
   x.fillStyle=tx.col||'#fff'; x.fillText(l,px,yy);
  });
  x.restore();
 }
 /* سلوت فاضي: بيبان مكان الفيديو لحد ما المستخدم يستبدله.
    بيترسم بنفس نسبة كادر القالب (مش نسبة السلوت) عشان الرسم بـ fit:'cover'
    يحطه بالظبط جوه نافذة السلوت. */
 function slotPlaceholder(spec,pw,ph){
  var PW=pw||1080, PH=ph||1920, L=layFor(PW,PH);
  var W=540, H=Math.round(W*PH/PW), k=W/PW;
  var sx=L.slot.x*k, sy=L.slot.y*k, sw=L.slot.w*k, sh=L.slot.h*k, r=Math.max(2,L.slot.rad*k);
  var cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  var x=cv.getContext('2d');
  var g=x.createLinearGradient(sx,sy,sx+sw,sy+sh);
  g.addColorStop(0,spec.ph1||'#101A22'); g.addColorStop(1,spec.ph2||'#0A1016');
  x.fillStyle=g; x.fillRect(sx,sy,sw,sh);
  x.save(); x.strokeStyle='rgba(255,255,255,.26)'; x.lineWidth=Math.max(1.5,6*k); x.setLineDash([14*k,10*k]);
  rr(x,sx+9*k,sy+9*k,sw-18*k,sh-18*k,Math.max(3,r-6*k)); x.stroke(); x.restore();
  var cy=sy+sh*.42, rad=Math.min(sw,sh)*.085;
  x.fillStyle='rgba(255,255,255,.14)'; x.beginPath(); x.arc(sx+sw/2,cy,rad,0,7); x.fill();
  x.fillStyle=spec.accent||'#E9A83A'; x.beginPath();
  x.moveTo(sx+sw/2-rad*.34,cy-rad*.46); x.lineTo(sx+sw/2-rad*.34,cy+rad*.46); x.lineTo(sx+sw/2+rad*.5,cy); x.closePath(); x.fill();
  x.textAlign='center'; x.textBaseline='middle'; x.direction='rtl';
  var fs=Math.max(14,Math.min(sw,sh)*.075);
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

 /* ================= مقاسات القوالب =================
    المستخدم طلب القوالب "wide and vertical and all sizes"، فالتخطيط بيتحسب
    من مقاس الكادر: رأسي 9:16 · أفقي 16:9 · مربع 1:1 · 4:5. */
 var SIZES=[
  {id:'v', label:'رأسي 9:16', short:'9:16', w:1080, h:1920},
  {id:'w', label:'أفقي 16:9', short:'16:9', w:1920, h:1080},
  {id:'s', label:'مربع 1:1',  short:'1:1',  w:1080, h:1080},
  {id:'f', label:'4:5',       short:'4:5',  w:1080, h:1350}
 ];
 var CUR='v';
 function sizeOf(id){ for(var i=0;i<SIZES.length;i++) if(SIZES[i].id===id) return SIZES[i]; return SIZES[0] }
 function sizeFor(w,h){ for(var i=0;i<SIZES.length;i++) if(SIZES[i].w===w&&SIZES[i].h===h) return SIZES[i]; return null }

 /* تخطيط واحد بيتحسب من المقاس. كل الأرقام بالبكسل في كادر المشروع. */
 function layFor(w,h){
  var ar=w/h, wide=ar>=1.2, mid=!wide&&ar>0.62, refW=wide?1920:1080;
  var L={w:w,h:h,wide:wide,mid:mid,refW:refW};
  if(wide){
   /* 16:9: عمود نص على الشمال (تاج + عنوان + مصدر) ونافذة الفيديو 16:9 على اليمين،
      والكابشن واللوجو واسم السلسلة تحت على العرض الكامل. قبل كده كان كل المحتوى
      متكدّس في نص الكادر (~٣٨٪ من العرض) ومسايب ٥٩٥ بكسل فاضي على كل جنب.
      اللي اتغيّر التوزيع بس — الورق والقصاصة والإطار والخطوط زي ما هما. */
   var sw16=Math.round(w*0.56);
   L.slot={x:Math.round(w*0.42), y:Math.round(h*0.06), w:sw16, h:Math.round(sw16*9/16), rad:Math.round(w*0.010)};
   L.textX=Math.round(w*0.226); L.textW=Math.round(w*0.36); L.colBottom=Math.round(h*0.615);
   L.tagY=Math.round(h*0.082); L.titleY=Math.round(h*0.30); L.srcY=Math.round(h*0.46);
   L.capY=Math.round(h*0.715); L.logoY=Math.round(h*0.885); L.seriesY=Math.round(h*0.955);
   L.card={x:Math.round(w*0.04), y:Math.round(h*0.63), w:Math.round(w*0.92), h:Math.round(h*0.17)};
   L.ts={tag:34,title:84,cap:52,logo:62,series:30,src:24};
  }else{
   var pad=Math.round(w*0.055), sw=w-2*pad;
   var sh=Math.round(Math.min(sw, h*(mid?0.40:0.47)));
   var sy=Math.round(h*(mid?0.255:0.198))+18;
   L.slot={x:pad,y:sy,w:sw,h:sh,rad:Math.round(w*0.024)};
   /* المربع و4:5 أقصر من الرأسي، فالارتفاع مش بيكفي نفس الفراغات:
      بادج السلسلة كان بيقع فوق سطر العنوان الأول. الفراغ فوق العنوان بيتحسب
      من مقاس البادج والعنوان (أسوأ حالة: عنوان على سطرين) مش بنسبة ثابتة. */
   L.tagY=Math.round(h*(mid?0.040:0.055));
   L.titleY=Math.round(h*(mid?0.155:0.138));
   L.capY=mid?Math.round(h*0.78):Math.round(h*0.795);
   L.srcY=Math.round(L.titleY+62);
   L.logoY=Math.round(h*(mid?0.925:0.918)); L.seriesY=Math.round(h*(mid?0.965:0.962));
   L.card={x:Math.round(w*0.07), y:Math.round(L.capY-(mid?h*0.045:h*0.05)), w:Math.round(w*0.86), h:Math.round(h*0.10)};
   L.ts=mid?{tag:30,title:70,cap:58,logo:62,series:30,src:24}
           :{tag:36,title:84,cap:58,logo:62,series:30,src:26};
  }
  return L;
 }

 /* حبر النص الحقيقي: بنقيس آخر بكسل فيه حبر تحت واول بكسل فوق، بنفس رندر التطبيق،
    عشان المسافة بين العنوان وسطر المصدر تتحسب بالبكسل مش بتخمين. القياس على مقاس المرجع
    (1080 او 1920) وبعدين بيتضرب في k زي باقي النصوص. */
 var INKCACHE={}, INKSTAT={n:0,hit:0};
 /* مفيش كاش والخطوط لسه بتتحمّل: القياس وقتها بيكون بخط بديل وممكن يفضل غلط */
 function fontsReady(){ try{ return !(document.fonts&&document.fonts.status&&document.fonts.status!=='loaded') }catch(e){ return true } }
 function inkOff(text,size,font,weight,col,refW){
  var fb={top:-size*.55,bottom:size*.42};
  var key=(text||'')+'|'+size+'|'+font+'|'+(weight||900)+'|'+(refW||1080);
  INKSTAT.n++;
  if(INKCACHE[key]){ INKSTAT.hit++; return INKCACHE[key] }
  try{
   if(!window.drawText||!text)return fb;
   var cw=Math.max(320,Math.round(refW||1080)), ch=Math.round(size*3.6);
   var cv=document.createElement('canvas'); cv.width=cw; cv.height=ch;
   var cx=cv.getContext('2d'); cx.clearRect(0,0,cw,ch);
   var clip={type:'text',text:text,start:0,dur:1,p:{x:.5,y:.5,size:size,col:col||'#000',font:font,weight:weight,sh:0,shc:'transparent',shb:0}};
   window.drawText(cx,clip,0,cw,ch,cw/2,ch/2);
   var d=cx.getImageData(0,0,cw,ch).data, top=1e9, bot=-1;
   for(var y=0;y<ch;y++){ var row=y*cw*4; for(var x2=0;x2<cw;x2++){ if(d[row+x2*4+3]>12){ if(y<top)top=y; if(y>bot)bot=y } } }
   if(bot<0){ if(fontsReady())INKCACHE[key]=fb; return fb }
   var res={top:top-ch/2, bottom:bot-ch/2};
   if(fontsReady())INKCACHE[key]=res;
   return res;
  }catch(e){ return fb }
 }

 /* محرّك الـfit: العنوان بيتحط تحت آخر حبر/آخر البيل بتاع التاج بمسافة محسوبة،
    ولو مش لاقي مكان قبل الفيديو بيصغّر بالتدريج. لو أي حاجة فشلت، التخطيط
    الثابت اللي فوق هو الـfallback — الدالة بترجع من غير ما تلمس L. */
 var FIT={};
 function fitKey(spec,L){
  var t=(spec&&spec.sample&&spec.sample.title)||'', h=0;
  for(var i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0;
  return spec.id+'|'+L.w+'x'+L.h+'|'+t.length+'|'+h;
 }
 function fitOf(spec,L){
  var t=L.ts, kk=L.w/L.refW;
  var tagB=inkOff(spec.sample.tag,t.tag,'Tajawal',700,spec.accent,L.refW);
  var tagBottom=L.tagY+tagB.bottom*kk;
  /* التاج على بيل، والبيل بيوصل تحت النص بحوالي ٠.٦٢ من المقاس،
     فالمسافة بتتحسب من آخر البيل مش من آخر حبر الكلمة. */
  if(spec.pill) tagBottom=Math.max(tagBottom, L.tagY+t.tag*.62*kk);
  var clearTag=Math.round(t.tag*(L.wide?1.35:.55)*kk);
  var slotTop=(L.wide&&L.colBottom?L.colBottom:L.slot.y)-Math.round((framePad(spec)+8)*kk);
  var wrapW=(L.wide&&L.textW)?Math.round(L.textW*0.92):null;
  function blockBottom(size){
   var bm=blockMetrics(spec.sample.title,size,'Cairo Black',900,spec.titleCol,L.refW,L.w,wrapW);
   return {top:bm.top*kk, bottom:bm.bottom*kk, n:bm.n};
  }
  var tb=blockBottom(t.title);
  var wantTop=tagBottom+clearTag;
  var ty=Math.max(L.titleY, wantTop-tb.top);
  /* الرأسي/المربع: العنوان بياخد سطرين لحد ما يملا المساحة فوق الصورة (الريلز
     بيتشاف على موبايل، فالعنوان لازم يبقى كبير)، وبيبدأ تحت التاج على طول. */
  {
   var srcNeed=spec.sample.src?Math.round(txStep(spec.sample.src,t.src,'Tajawal',700)+t.src*.9)*kk:0;
   var room=slotTop-wantTop-srcNeed, pick=null;
   for(var sz=t.title;sz>=56;sz-=2){
    var b2=blockBottom(sz);
    if(b2.bottom-b2.top<=room){ pick={size:sz,b:b2}; break }
   }
   if(pick){ t.title=pick.size; tb=pick.b; ty=Math.round(wantTop-tb.top) }
  }
  var n=0;
  while(ty+tb.bottom>slotTop&&n<10){
   t.title=Math.max(32,Math.round(t.title*.93));
   tb=blockBottom(t.title);
   ty=wantTop-tb.top; n++;
  }
  if(ty+tb.bottom>slotTop) ty=slotTop-tb.bottom;
  L.titleY=Math.round(ty);
  return {titleY:L.titleY, titleSize:t.title};
 }
 /* ===== الأفقي (١٦:٩) للسلاسل: كارت بمقاس النص + لوجو ١٤٪ + عمود شمال موزّع =====
    الترتيب مهم: عرض الكارت قبل capAdjust (لأن اللفّ بيعتمد عليه)، وتوزيع العمود
    بعد fitOf (لأن fitOf بيعيد حساب titleY/srcY من فوق). */
 function widePre(spec,L){
  if(!(L.wide&&L.card)) return;
  if(spec.id!=='facts'&&spec.id!=='whatif') return;
  var kk=L.w/L.refW;
  /* عرض الكارت من أعرض سطر بعد اللفّ + ٦٪ هوامش، وبيتوسّط */
  try{
   var px=Math.round(L.ts.cap*kk);
   var m=wrapMeasure(spec.sample.cap,px,'Tajawal',800,L.refW,Math.round(L.w*0.90*0.78));
   var need=Math.round(m.widest/0.78)+Math.round(0.06*L.w);
   L.card.w=Math.max(Math.round(L.w*0.42),Math.min(Math.round(L.w*0.92),need));
   L.card.x=Math.round((L.w-L.card.w)/2);
  }catch(e){}
  /* اللوجو بنسبة العرض: ١٤٪ من ١٩٢٠ ≈ ٢٦٩px */
  L.ts.logo=Math.round(L.w*0.0425);
 }
 function wideCol(spec,L){
  if(!(L.wide&&L.card)) return;
  if(spec.id!=='facts'&&spec.id!=='whatif') return;
  var kk=L.w/L.refW;
  var cardTop=Math.round(L.capY-(L.card.h||0)/2);
  var sI=spec.sample.src?inkOff(spec.sample.src,L.ts.src,'Tajawal',700,spec.srcCol,L.refW):null;
  if(sI) L.srcY=Math.round(cardTop-Math.round(84*kk)-sI.top*kk);
  try{
   var bT=blockMetrics(spec.sample.title,L.ts.title,'Cairo Black',900,spec.titleCol,L.refW,L.w,(L.textW?Math.round(L.textW*0.92):null));
   var gI=inkOff(spec.sample.tag,L.ts.tag,'Tajawal',700,spec.accent,L.refW);
   var topEdge=L.tagY+Math.round(gI.bottom*kk);
   var botEdge=sI?(L.srcY+Math.round(sI.top*kk)):cardTop;
   var mid=(topEdge+botEdge)/2;
   L.titleY=Math.round(mid-((bT.top+bT.bottom)/2)*kk);
   if(L.titleY<L.tagY+Math.round(34*kk)) L.titleY=L.tagY+Math.round(34*kk);
  }catch(e){}
  /* سطر السلسلة تحت اللوجو بمسافة متناسبة مع حجمه — لو مش داخل، نرفع اللوجو
     مش نقصّ المسافة (المسافة دي هي اللي بتخلي السطر ما يلمسش اللوجو). */
  var want=Math.round(L.logoY+Math.round(L.ts.logo*0.62)+Math.round(20*kk));
  var lim=Math.round(L.h-24);
  if(want>lim){
   var cardBot2=Math.round(L.capY+(L.card.h||0)/2);
   L.logoY=Math.max(cardBot2+Math.round(14*kk),L.logoY-(want-lim));
   want=L.logoY+Math.round(L.ts.logo*0.62)+Math.round(18*kk);
  }
  L.seriesY=Math.min(lim,want);
 }
 function applyFit(spec,L){
  try{ fixWide(spec,L,L.w,L.h) }catch(e){}
  try{ widePre(spec,L) }catch(e){}
  try{ capAdjust(spec,L) }catch(e){}
  try{ var f=fitOf(spec,L); if(f){ L.titleY=f.titleY; L.ts.title=f.titleSize; if(f.srcY!=null)L.srcY=f.srcY } }catch(e){}
  try{ wideCol(spec,L) }catch(e){}
  return L;
 }
 /* نصوص القالب: نفس المصدر للمعاينة وللكليبات الحقيقية عشان الشكل يطابق */
 function textsFor(spec,L){
  try{ fixWide(spec,L,L.w,L.h) }catch(e){}
  try{ widePre(spec,L) }catch(e){}
  var t=L.ts, cx=Math.round(L.w/2), sc=L.wide?1:(L.w/1080);
  /* في العريض التاج والعنوان والمصدر في عمود على الشمال، والتحاذي شمال من أول العمود
     (مش توسيط) عشان ما يتقصّش عند حرف الكادر ولا يدخل على الفيديو. */
  var txX=(L.wide&&L.textX!=null)?L.textX:cx;
  var txW=(L.wide&&L.textW)?Math.round(L.textW*0.96):null;
  var colL=(L.wide&&L.textX!=null)?Math.round(L.textX-L.textW/2):null;
  var align='c';
  var out=[];
  try{ fitOf(spec,L) }catch(e){}
  try{ wideCol(spec,L) }catch(e){}
  var tagX=txX;
  out.push({key:'tag',text:spec.sample.tag,x:tagX,y:L.tagY,size:t.tag,col:spec.accent,font:'Tajawal',weight:700,pill:spec.pill,maxW:txW||undefined,al:align,cw:cwW});
  /* العنوان: في العريض بيتكسر لسطرين على عرض العمود بدل ما يخرج منه */
  var titleLines=null, titleSize=t.title;
  /* في العريض: بنسيب المحرك يلفّ العنوان بعرض العمود نفسه (p.cw) — كده لو المستخدم
     عدّل النص بعدين يفضل جوّه العمود، بدل ما يتكسر عند ٨٦٪ من الكادر ويدخل على الفيديو. */
  var cwW=(L.wide&&txW)?+(txW*0.92/L.w).toFixed(4):null;
  /* التاج اللي بيلفّ سطرين بيطول لتحت، وtitleY كان نسبة ثابتة (٠٫٣٠h) —
     فبننزّل العنوان بس لما التاج يحتاج مساحة أكتر، ومبنلمسش مكانه لو فيه متسع. */
  try{
   var kkT=L.w/L.refW;
   var tgInk=inkOff(spec.sample.tag,t.tag,'Tajawal',700,spec.accent,L.refW);
   var tgBot=L.tagY+tgInk.bottom*kkT+(spec.pill?t.tag*kkT*0.62:0);
   var bmTT=blockMetrics(spec.sample.title,t.title,'Cairo Black',900,spec.titleCol,L.refW,L.w,(L.wide&&L.textW)?Math.round(L.textW*0.92):null);
   var wantTitleY=Math.round(tgBot+Math.round(34*kkT)-bmTT.top*kkT);
   if(wantTitleY>L.titleY){ var dY=wantTitleY-L.titleY; L.titleY=wantTitleY; L.srcY=Math.round(L.srcY+dY); }
  }catch(e){}
  var TITLE_OUT={key:'title',text:spec.sample.title,x:txX,y:L.titleY,size:titleSize,col:spec.titleCol,font:'Cairo Black',weight:900,maxW:txW||undefined,al:align,lines:titleLines,cw:cwW};
  out.push(TITLE_OUT);
  if(spec.sample.src){
   /* سطر المصدر بيتحط تحت آخر حبر في العنوان (بما فيه النقط النازلة زي ياء «الحيتان»
      اللي Cairo Black بيرسمها مربعات تحت السطر) + مسافة واضحة، مش رقم ثابت. */
   var kk=L.w/L.refW;
   var bmT=blockMetrics(spec.sample.title,t.title,'Cairo Black',900,spec.titleCol,L.refW,L.w,(L.wide&&L.textW)?Math.round(L.textW*0.92):null);
   var nLines=(titleLines&&titleLines.length>1)?titleLines.length:bmT.n;
   var tBottom=Math.round((bmT.bottom+(nLines-bmT.n)*txStep(spec.sample.title,t.title,'Cairo Black',900)/2)*kk);
   var sTop=inkOff(spec.sample.src,t.src,'Tajawal',700,spec.srcCol,L.refW).top*kk;
   /* قوالب بكارت عنوان: الكارت بيطول تحت حبر العنوان، فسطر المصدر لازم يستنى
      لحد ما الكارت يخلص. */
   var clear=Math.round(t.src*kk)+(spec.id==='doc'?Math.round(46*kk):0);
   L.srcY=Math.round(L.titleY+tBottom+clear-sTop);
   /* سطر المصدر لازم يخلص قبل إطار الصورة. في الرأسي/المربع الصورة بتتحرك لفوق
      طول الكليب، فالمسافة بتتحسب من أعلى نقطة بيوصلها الإطار مش من موضعه الثابت. */
   var minY=.5;
   try{ var kkf=spec.kf&&spec.kf(spec.dur||12); if(kkf&&kkf.y)kkf.y.forEach(function(q){ if(q[1]<minY)minY=q[1] }) }catch(e){}
   var frameTop=(L.wide&&L.colBottom?L.colBottom:Math.round(L.slot.y+(minY-.5)*L.slot.h))-Math.round((framePad(spec)+14)*kk);
   var srcInk=inkOff(spec.sample.src,t.src,'Tajawal',700,spec.srcCol,L.refW);
   var over=Math.round(L.srcY+srcInk.bottom*kk-frameTop);
   if(over>0){
    var tagInk=inkOff(spec.sample.tag,t.tag,'Tajawal',700,spec.accent,L.refW);
    var tagBot=L.tagY+tagInk.bottom*kk+(spec.pill?t.tag*.62*kk:0);
    var bmS=blockMetrics(spec.sample.title,t.title,'Cairo Black',900,spec.titleCol,L.refW,L.w);
    var room=Math.max(0,Math.round((L.titleY+bmS.top*kk)-(tagBot+t.tag*.55*kk)));
    var shift=Math.min(over,room);
    L.titleY-=shift; L.srcY-=shift; over-=shift;
    var guard=0;
    while(over>0&&guard<8){
     t.title=Math.max(40,Math.round(t.title*.94));
     bmS=blockMetrics(spec.sample.title,t.title,'Cairo Black',900,spec.titleCol,L.refW,L.w);
     L.titleY=Math.round(tagBot+t.tag*.55*kk-bmS.top*kk);
     L.srcY=Math.round(L.titleY+bmS.bottom*kk+clear-srcInk.top*kk);
     over=Math.round(L.srcY+srcInk.bottom*kk-frameTop); guard++;
    }
    /* لسه مش داخل: نصغّر العنوان شوية كمان — من غير ما نوصل لمقاس مش مقروء */
    var g2=0;
    while(over>0&&t.title>22&&g2<20){
     t.title-=2;
     bmS=blockMetrics(spec.sample.title,t.title,'Cairo Black',900,spec.titleCol,L.refW,L.w);
     L.titleY=Math.round(tagBot+t.tag*.55*kk-bmS.top*kk);
     L.srcY=Math.round(L.titleY+bmS.bottom*kk+clear-srcInk.top*kk);
     over=Math.round(L.srcY+srcInk.bottom*kk-frameTop); g2++;
    }
   }
   try{ if(TITLE_OUT){ TITLE_OUT.y=L.titleY; TITLE_OUT.size=t.title } }catch(e){}
   out.push({key:'src',text:spec.sample.src,x:txX,y:L.srcY,size:t.src,col:spec.srcCol,font:'Tajawal',weight:700,maxW:txW||undefined,al:align,cw:cwW});
  }
  /* ليبل صورة الأرشيف: تحت اللوح، على شريط ورقي (وثائقيات) */
  if(spec.sample&&spec.sample.label){
   out.push({key:'label',text:spec.sample.label,
    x:(L.wide?Math.round(L.slot.x+L.slot.w/2):cx), y:(typeof docLabelY==='function'?docLabelY(spec,L):Math.round(L.slot.y+L.slot.h+40)),
    size:t.src, col:spec.labelCol||spec.seriesCol, font:'Tajawal', weight:700,
    maxW:(L.wide?Math.round(L.slot.w*0.92):null)});
  }
  FIT[fitKey(spec,L)]={titleY:L.titleY,titleSize:t.title,srcY:spec.sample.src?L.srcY:null};
  /* الكابشن في العريض تحت الفيديو على العرض الكامل — مش جوّه عمود النص */
  var capX=cx, capW=null;
  try{ capAdjust(spec,L) }catch(e){}
  /* بعد capAdjust (اللي بيحدد الكارت واللوجو من جديد) نعيد توزيع العمود ونحدّث النصوص */
  if(L.wide){ try{ wideCol(spec,L);
   out.forEach(function(q){ if(q.key==='src')q.y=L.srcY; else if(q.key==='title')q.y=L.titleY; });
  }catch(e){} }
  var capCw=(L.card&&L.card.w)?+(L.card.w*0.94/L.w).toFixed(4):null;
  /* الكابشن بيتلفّ هنا بعرض الكارت، وكل سطر بيبقى كليب لوحده — بدل ما نسيب
     المحرك يلفّه ويقصّه عند صندوقه (كان بيطلع سطر واحد ناقص من النص). */
  var capLines=null;
  try{
   /* اللفّ بمقاس الرسم النهائي (بعد capAdjust) مش بمقاس النوع الخام */
   var capPx=Math.round(L.ts.cap*(L.w/L.refW));
   /* اللفّ عند ٠.٨٦ من عرض الكارت، والمحرك بيرسم عند ٠.٩٤ — كده كل سطر بيبقى
      أضيق من صندوقه وما بيتقصّش ولا بيتقسّم. */
   /* عرض اللفّ أضيق من صندوق الكليب (٠.٧٨ مقابل ٠.٨٦ عند المحرك) عشان المحرك ما يلفّش تاني */
   var mC=txM(spec.sample.cap,capPx,'Tajawal',800,L.card?Math.round(L.card.w*0.78):Math.round(L.w*0.78));
   if(L.card&&!(spec&&spec.id==='songs')&&mC&&mC.count>1) capLines=mC.lines;   /* القوالب اللي ليها كارت بس: كل سطر كليب */
  }catch(e){}
  out.push({key:'cap',text:spec.sample.cap,x:capX,y:L.capY,size:t.cap,col:spec.capCol,font:'Tajawal',weight:800,cap:true,karaoke:!!spec.sample.karaoke,maxW:capW||undefined,cw:capCw,lines:capLines});
  /* سطر السلسلة تحت آخر حبر اللوجو + ١٤px. كان logoY+30 ثابت، واللوجو نفسه
     ارتفاعه أكبر من ٣٠ فكانوا بيلزقوا في بعض (٣px تداخل في «الحقائق»). */
  try{
   var kkS=L.w/L.refW;
   var lgInk=inkOff('افتكاسات',Math.round(t.logo*kkS),'Lalezar',400,spec.logoCol,L.refW);
   var seInk=inkOff(String(spec.sample.series||''),Math.round(t.series*kkS),'Tajawal',700,spec.seriesCol,L.refW);
   var wantSeriesY=Math.round(L.logoY+lgInk.bottom*kkS+Math.max(10,Math.round(14*kkS))-seInk.top*kkS);
   if(wantSeriesY>L.seriesY) L.seriesY=wantSeriesY;
  }catch(e){}
  out.push({key:'logo',text:'افتكاسات',x:(L.logoX!=null?L.logoX:cx),y:L.logoY,size:t.logo,col:spec.logoCol,font:'Lalezar',weight:400});
  out.push({key:'series',text:spec.sample.series,x:(L.seriesX!=null?L.seriesX:cx),y:L.seriesY,size:t.series,col:spec.seriesCol,font:'Tajawal',weight:700});
  return out;
 }
 /* مكان خط الكابشن الأصفر: آخر حبر في الكابشن + فرجة صغيرة.
    القياس من محرك النص نفسه (نفس اللفّ ونفس المقاس اللي بيتحط بيه الكليب)،
    فسطر واحد وسطرين وتلاتة كلهم بيقعدوا فوق الخط من غير ما يلمسه. */
 function capUnderline(spec,L,w){
  var capPx=Math.round(((L.ts&&L.ts.cap)||52)*(w/(L.refW||1920)));
  var maxW=Math.round((((L.card&&L.card.w)||w*0.92))*0.78);
  var m=null;
  try{ m=TXTM.height(String((spec&&spec.sample&&spec.sample.cap)||''),{size:capPx,font:'Tajawal',weight:800,maxW:maxW}) }catch(e){}
  var half=m?((m.count-1)*(m.lineStep||capPx*1.3))/2:0;
  /* نزول آخر سطر بس (مش أقصى نزول في الكابشن كله) */
  var desc=capPx*0.22;
  if(m){
   if(m.rows&&m.rows.length)desc=m.rows[m.rows.length-1].D;
   else if(m.descent!=null)desc=m.descent;
  }
  var gap=Math.max(10,Math.round(14*(w/1920)));
  return Math.round(L.capY+half+desc+gap);
 }
 /* ارتفاع الكارت اللي الكابشن محتاجه: النص لحد آخر حبر + الخط + الفرجة،
    على الجنبين حوالين مركز النص. الكارت بيكبر لتحت (ومتماثل فوق) بدل ما
    الخط يقع على حرفه أو بره الكارت. السقف: حبر «افتكاسات» اللي تحت. */
 function capCardH(spec,L,w,barY,barH){
  var k=w/1080, chh=(L.card&&L.card.h)||Math.round(w*0.10), pad=12*k;
  var need=barY+barH+pad-L.capY;
  var out=chh;
  if(need>chh/2) out=Math.round(need*2);
  try{
   var lg=L.logoY!=null?L.logoY:Math.round(w*0.885);
   var ink=inkOff('افتكاسات',Math.round(((L.ts&&L.ts.logo)||62)*(w/(L.refW||1920))),'Lalezar',400,'#FFD84D',L.refW||1920);
   /* سقف النمو: أول حبر في «افتكاسات» (بفرجة صغيرة) — الكارت ما يلمسوش */
   var maxBottom=lg+ink.top-3*k, minBottom=barY+barH+4*k;
   if(L.capY+out/2>maxBottom) out=Math.round(2*(Math.max(minBottom,maxBottom)-L.capY));
  }catch(e){}
  return Math.max(chh,out);
 }
 /* ================= ١) ماذا لو ================= */
 var PWHAT=pal('s-whatif');
 var WHAT={
  id:'whatif', name:'ماذا لو', tag:'سلسلة ماذا لو', dur:12,
  accent:PWHAT.accent||'#FFD84D', titleCol:PWHAT.text_primary||'#DFEDFF', capCol:'#DFEDFF',
  logoCol:PWHAT.accent||'#FFD84D', seriesCol:PWHAT.text_secondary||'#9A8A94',
  ph1:'#2A1420', ph2:'#160B11', pill:'#FFD84D1f',
  desc:'سؤال كبير فوق + فيديو بإطار ذهبي + كابشن على كارت. متاح رأسي وأفقي ومربع.',
  sample:{tag:'ماذا لو', title:'ماذا لو اختفت الكهرباء سنة كاملة؟', cap:'العالم كله يرجع لعصر الظلام من تاني', series:'ماذا لو • حلقة جديدة'},
  /* نبضات الحلقة: عنوان + pill بيتغيّروا كل beatDur ثانية بدل عنوان واحد ثابت */
  beats:[{t:'لو الكهرباء اختفت', pill:'سنة كاملة'},
         {t:'أول ٢٤ ساعة', pill:'المستشفيات'},
         {t:'بعد أسبوع', pill:'المية والغذاء'},
         {t:'بعد سنة', pill:'عالم تاني'}],
  beatDur:3,
  rules:['السؤال هو العنوان الكبير فوق، والإجابة في الكابشن — حلقة = سؤال واحد.','زوم وحركة كاميرا بطيئة طول الحلقة، ومفيش ثانية ساكنة.','الكابشن بيتكتب كلمة كلمة مع صوت الراوي.','الصوت من تطبيقات المستخدم (صوت مصر)، ومفيش موسيقى.','الأرقام باللاتيني، والخط واحد واضح.'],
  kf:function(d){ return {sc:[[0,1,'ease'],[d,1.08,'ease']]} },
  paintBg:function(x,t,w,h,L){
   var g=x.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#2A1622'); g.addColorStop(.55,'#3A1F2B'); g.addColorStop(1,'#160B11');
   x.fillStyle=g; x.fillRect(0,0,w,h);
   var gx=w*(.5+.16*Math.sin(t*.55)), gy=h*(.34+.05*Math.cos(t*.7)), rad=Math.max(w,h)*.75;
   var rg=x.createRadialGradient(gx,gy,0,gx,gy,rad);
   rg.addColorStop(0,'rgba(255,216,77,.17)'); rg.addColorStop(.45,'rgba(255,216,77,.05)'); rg.addColorStop(1,'rgba(0,0,0,0)');
   x.fillStyle=rg; x.fillRect(0,0,w,h);
   x.save(); x.globalAlpha=.08; x.strokeStyle='#DFEDFF'; x.lineWidth=Math.max(.6,w/1080*1.1);
   var step=h/13;
   for(var i=-2;i<15;i++){ var yy=h*(i/13)+((t*16)%step); x.beginPath(); x.moveTo(0,yy); x.lineTo(w,yy-h*.16); x.stroke() }
   x.restore();
   /* ظل الفيديو */
   x.save(); x.shadowColor='rgba(0,0,0,.55)'; x.shadowBlur=34*(w/1080); x.shadowOffsetY=20*(w/1080);
   x.fillStyle='rgba(0,0,0,.55)'; rr(x,L.slot.x,L.slot.y,L.slot.w,L.slot.h,L.slot.rad); x.fill(); x.restore();
   /* كارت الكابشن */
   var k=w/1080, cy=L.capY, cw=L.card.w, chh=L.card.h;
   var cx0=(L.card&&L.card.x!=null)?L.card.x:(w-cw)/2;
   /* الخط من آخر حبر في الكابشن، والكارت بيكبر على قد ما النص + الخط + الفرجة
      محتاجين — كان رقم ثابت من قاع الكارت، فكان بيقطع نزلات آخر سطر. */
   var barH=6*k, barY=capUnderline(this,L,w);
   chh=capCardH(this,L,w,barY,barH);
   /* للفحص: حدود الكارت المرسوم (زي __capTooLong) */
   try{ window.__whatifCard={top:cy-chh/2,bottom:cy+chh/2,barY:barY,barH:barH} }catch(e){}
   x.save(); x.shadowColor='rgba(0,0,0,.35)'; x.shadowBlur=18*k; x.shadowOffsetY=8*k;
   x.fillStyle='rgba(90,48,64,.62)'; rr(x,cx0,cy-chh/2,cw,chh,26*k); x.fill(); x.restore();
   x.fillStyle='rgba(255,216,77,.85)'; rr(x,cx0+40*k,barY,cw-80*k,barH,3*k); x.fill();
   grain(x,w,h,200,.05,17);
  },
  paintTop:function(x,t,w,h,L){
   var k=w/1080, sx=L.slot.x, sy=L.slot.y, sw=L.slot.w, sh=L.slot.h, r=L.slot.rad;
   x.save(); rr(x,sx,sy,sw,sh,r); x.clip();
   var ig=x.createLinearGradient(0,sy,0,sy+sh*.22);
   ig.addColorStop(0,'rgba(0,0,0,.35)'); ig.addColorStop(1,'rgba(0,0,0,0)');
   x.fillStyle=ig; x.fillRect(sx,sy,sw,sh*.24); x.restore();
   x.save(); x.strokeStyle='rgba(255,216,77,.62)'; x.lineWidth=Math.max(1.5,3*k); rr(x,sx,sy,sw,sh,r); x.stroke();
   x.strokeStyle='rgba(255,216,77,.95)'; x.lineWidth=Math.max(2,6*k); x.lineCap='round';
   var Ln=42*k;
   [[sx+r,sy],[sx+sw-r,sy],[sx+r,sy+sh],[sx+sw-r,sy+sh]].forEach(function(p){
    x.beginPath(); x.moveTo(p[0]-Ln/2,p[1]); x.lineTo(p[0]+Ln/2,p[1]); x.stroke();
   });
   x.restore();
  }
 };
 /* ================= ٢) سلسلة الحقائق ================= */
 var PFACT=pal('s-facts');
 var FACT={
  id:'facts', name:'سلسلة الحقائق', tag:'سلسلة الحقائق / الأحداث', dur:14,
  accent:PFACT.accent||'#C84630', titleCol:PFACT.text_primary||'#292823', capCol:'#292823',
  logoCol:'#292823', seriesCol:PFACT.text_secondary||'#6B6459', srcCol:PFACT.text_secondary||'#6B6459',
  ph1:'#D9CFC0', ph2:'#BFB29C', pill:'#29282310',
  desc:'لوح ورق دافي + كومة صور + قصاصة كابشن كلمة كلمة. متاح رأسي وأفقي ومربع.',
  sample:{tag:'سلسلة الحقائق', title:'وادي الحيتان', src:'المصدر: هيئة المساحة الجيولوجية', cap:'قبل 40 مليون سنة كان هنا بحر', series:'سلسلة الحقائق'},
  rules:['لوح ورق دافي + صور أرشيف حقيقية، والكابشن على قصاصة ورق.','القصاصة بتكبر مع الكلمات: حوالي ٣ كلمات في السطر.','الصور بتتحرك لفوق مع الكلام (كاميرا من فوق لتحت).','المؤثرات الصوتية حقيقية وبحدود ٥٪ من صوت الراوي.','مفيش مواضيع مكررة، واللوجو آخر الحلقة حرف حرف.'],
  kf:function(d){ return {y:[[0,.505,'ease'],[d,.478,'ease']]} },
  paintBg:function(x,t,w,h,L){
   var k=w/1080;
   x.fillStyle=PFACT.background||'#F0EADC'; x.fillRect(0,0,w,h);
   var R=rnd(31); x.save(); x.globalAlpha=.05; x.strokeStyle='#8A7A5E'; x.lineWidth=Math.max(.5,k);
   for(var i=0;i<30;i++){ var yy=R()*h; x.beginPath(); x.moveTo(0,yy); x.lineTo(w,yy+(R()*18-9)*k); x.stroke() }
   x.restore();
   var vg=x.createRadialGradient(w/2,h*.45,Math.min(w,h)*.15,w/2,h*.5,Math.max(w,h)*.75);
   vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(96,74,40,.18)');
   x.fillStyle=vg; x.fillRect(0,0,w,h);
   var dy=(drift(t,this.dur,.505,.478)-.5)*L.slot.h;
   var cx=L.slot.x, cy=L.slot.y+dy, sw=L.slot.w, sh=L.slot.h;
   [[-3.4,-26*k,'#E2D5BD',18*k],[2.6,20*k,'#F8F1E3',12*k]].forEach(function(S2){
    x.save(); x.translate(cx+sw/2,cy+sh/2); x.rotate(S2[0]*Math.PI/180);
    x.shadowColor='rgba(60,45,20,.35)'; x.shadowBlur=16*k; x.shadowOffsetY=8*k;
    x.fillStyle=S2[2]; x.fillRect(-sw/2-8*k,-sh/2+S2[1],sw+16*k,sh+16*k);
    x.restore();
   });
   x.save(); x.shadowColor='rgba(50,38,18,.45)'; x.shadowBlur=26*k; x.shadowOffsetY=16*k;
   x.fillStyle='#FFFDF7'; x.fillRect(cx-14*k,cy-14*k,sw+28*k,sh+28*k); x.restore();
   /* قصاصة الكابشن */
   /* القصاصة متوسّطة على capY بالظبط — كانت متزحلقة لفوق بـ٠.٠٥ من ارتفاعها،
      فآخر سطر كابشن كان بينزل تحت حرف الورق. */
   var scw=L.card.w, schh=L.card.h, scx=(L.card&&L.card.x!=null)?L.card.x:(w-scw)/2, scy=L.capY-schh*.5;
   tornPaper(x,scx,scy,scw,schh,9,PFACT.surface||'#FAF3E6');
   /* الشرطة الحمرا اتشالت: كانت واقفة في نفس مكان مؤشر الكتابة فبتتقري كيرسر. */
   grain(x,w,h,260,.045,23);
  },
  paintTop:function(x,t,w,h,L){
   var k=w/1080, dy=(drift(t,this.dur,.505,.478)-.5)*L.slot.h;
   var sx=L.slot.x, sy=L.slot.y+dy, sw=L.slot.w, sh=L.slot.h;
   x.save();
   x.strokeStyle='#FFFDF7'; x.lineWidth=26*k; x.strokeRect(sx-13*k,sy-13*k,sw+26*k,sh+26*k);
   x.strokeStyle='rgba(0,0,0,.10)'; x.lineWidth=Math.max(1,2*k); x.strokeRect(sx,sy,sw,sh);
   x.restore();
  }
 };
 /* ================= ٣) سلسلة الأغاني ================= */
 var PSONG=pal('s-songs');
 var SONG={
  id:'songs', name:'سلسلة الأغاني', tag:'سلسلة الأغاني', dur:14,
  accent:PSONG.accent||'#FFD84D', titleCol:PSONG.text_primary||'#7357D8', capCol:PSONG.text_secondary||'#5B44AD',
  logoCol:PSONG.text_primary||'#7357D8', seriesCol:PSONG.text_secondary||'#5B44AD',
  ph1:'#EDE9FF', ph2:'#D9D0F8', pill:'#7357D814',
  desc:'ستايل فلات: بقع بنفسجي وذهبي بتتحرك + الكلمة اللي بتتقال بتتلون ذهبي.',
  sample:{tag:'سلسلة الأغاني', title:'اسم الأغنية', cap:'وبنحبك يا دنيا وبنحبك يا دنيا', series:'سلسلة الأغاني', karaoke:true},
  rules:['فلات أنيميشن وكاميرا ثابتة، ومشاهد كتير على كلمات الأغنية.','الكابشن سطر كامل، والكلمة اللي بتتقال بتتلون ذهبي.','في المقاطع الموسيقية تظهر الفرقة بالآلات المناسبة.','نفس خط السلسلة بستايل كتابة مختلف.'],
  kf:function(d){ return {sc:[[0,1.03,'ease'],[d,1,'ease']]} },
  paintBg:function(x,t,w,h,L){
   var k=w/1080;
   x.fillStyle=PSONG.background||'#F8F7F2'; x.fillRect(0,0,w,h);
   [[.16,.14,.30,'rgba(115,87,216,.20)'],[.86,.30,.34,'rgba(255,216,77,.32)'],
    [.10,.72,.36,'rgba(115,87,216,.16)'],[.92,.88,.30,'rgba(255,216,77,.26)']].forEach(function(b,i){
    var bx=w*(b[0]+.03*Math.sin(t*.42+i*1.7)), by=h*(b[1]+.022*Math.cos(t*.36+i));
    var rad=Math.max(w,h)*b[2]*.8;
    var g=x.createRadialGradient(bx,by,0,bx,by,rad);
    g.addColorStop(0,b[3]); g.addColorStop(1,'rgba(255,255,255,0)');
    x.fillStyle=g; x.beginPath(); x.arc(bx,by,rad,0,7); x.fill();
   });
   var ux=(L.wide&&L.textX!=null)?L.textX:w*.5;
   if(L.wide){ /* في العريض العنوان في عمود، فمفيش خط تحت الاسم */ } else {
   /* مكان الخط من آخر حبر العنوان بعد اللفّ (كان رقم ثابت فبقى يقطع الكلمة) */
   var uw2=220*k, uy2=L.titleY+70*k;
   try{
    var wW2=(L.wide&&L.textW)?Math.round(L.textW*0.96):null;
    var bmU=blockMetrics(spec.sample.title,L.ts.title,'Cairo Black',900,'#7357D8',L.refW,L.w,wW2);
    uy2=L.titleY+bmU.bottom*(L.w/L.refW)+14*k;
    uw2=Math.min(240*k,Math.max(120*k,Math.round(bmU.n>1?200*k:220*k)));
   }catch(e){}
   x.fillStyle='rgba(255,216,77,.9)'; rr(x,ux-uw2/2,uy2,uw2,7*k,4*k); x.fill(); }
   x.save(); x.shadowColor='rgba(58,43,120,.22)'; x.shadowBlur=30*k; x.shadowOffsetY=16*k;
   x.fillStyle='#EDE9FF'; rr(x,L.slot.x,L.slot.y,L.slot.w,L.slot.h,L.slot.rad); x.fill(); x.restore();
   if(!L.wide){ x.fillStyle='rgba(255,216,77,.75)'; rr(x,w*.5-70*k,L.capY+62*k,140*k,6*k,3*k); x.fill(); }
   else { x.fillStyle='rgba(255,216,77,.75)'; rr(x,w*.5-70*k,L.capY+24*k,140*k,6*k,3*k); x.fill(); }
  },
  paintTop:function(x,t,w,h,L){
   var k=w/1080, sx=L.slot.x, sy=L.slot.y, sw=L.slot.w, sh=L.slot.h, r=L.slot.rad;
   x.save();
   x.strokeStyle='rgba(255,255,255,.92)'; x.lineWidth=Math.max(2,9*k); rr(x,sx,sy,sw,sh,r); x.stroke();
   x.strokeStyle='rgba(115,87,216,.35)'; x.lineWidth=Math.max(1,2*k); rr(x,sx-2*k,sy-2*k,sw+4*k,sh+4*k,r+2*k); x.stroke();
   x.restore();
  }
 };
 /* ================= ٥) وثائقيات افتكاسات =================
    الحلقة الوثائقية على الشاشة: كارت عنوان على قصاصة، صورة أرشيف على لوح ورقي
    بليبل تحتها، تاج السلسلة على قصاصة، وشريط كابشن تحت. الألوان من ستايل
    السلسلة s-doc في GMPALETTES (ورق أرشيفي + جرافيت + تركواز صدئ). */
 var PDOC=pal('s-doc');
 function docLabelY(spec,L){ var k=L.w/L.refW; return Math.round(L.slot.y+L.slot.h+Math.round(46*k)) }
 var DOC={
  id:'doc', name:'وثائقيات افتكاسات', tag:'وثائقيات افتكاسات', dur:16, wideOnly:true,
  accent:PDOC.accent||'#2F6E6D', titleCol:PDOC.text_primary||'#292823', capCol:PDOC.text_primary||'#292823',
  logoCol:PDOC.text_primary||'#292823', seriesCol:PDOC.text_secondary||'#6E8A84', srcCol:PDOC.text_secondary||'#6E8A84',
  labelCol:PDOC.text_secondary||'#6E8A84', paper:PDOC.background||'#F3E9D2', surface:'#FFFDF6',
  ph1:'#C9BFA6', ph2:'#A99C82',
  desc:'حلقة وثائقية: كارت عنوان على قصاصة + صورة أرشيف على لوح بليبل + شريط كابشن. مصمم على 16:9.',
  sample:{tag:'وثائقيات افتكاسات', title:'اسم الحلقة', label:'الأرشيف: معبد الكرنك — ١٩٢٥',
          src:'المصدر: هيئة الآثار', cap:'الحلقة دي بتحكي حكاية مكان اتغيّر على مدى قرن', series:'وثائقيات افتكاسات • الحلقة ١'},
  rules:['كل حاجة على ورق أرشيفي فاتح، ومفيش شاشة سودة أو فاضي.','الرسم المتحرك 2D مع الصور: كل سطر بيتشرح بصورة أو جرافيك، مش صور ساكنة.','الأرقام على يمين النص، والقوائم بتتحوّل إنفوجرافيك بخط زمني وعدّاد سنين.','تزامن كلمة بكلمة مع الراوي: مفيش صورة أو جرافيك قبل ما يتقال.','مؤثرات حقيقية وهادية، حوالي ١٠٪ من صوت الراوي.','مفيش نص أو شكل متراكب، ومفيش حاجة خارجة عن الكادر.','أي نبي: مفيش شخصية، الاسم بس مع عليه السلام.','آخر الحلقة: لوجو افتكاسات + «انتظروا الحلقة القادمة من وثائقيات افتكاسات».'],
  kf:function(d){ return {sc:[[0,1.02,'ease'],[d,1,'ease']]} },
  paintBg:function(x,t,w,h,L){
   var k=w/L.refW;
   x.fillStyle=this.paper; x.fillRect(0,0,w,h);
   var R=rnd(41); x.save(); x.globalAlpha=.05; x.strokeStyle='#8A7A5E'; x.lineWidth=Math.max(.5,k);
   for(var i=0;i<36;i++){ var yy=R()*h; x.beginPath(); x.moveTo(0,yy); x.lineTo(w,yy+(R()*16-8)*k); x.stroke() }
   x.restore();
   x.save(); x.strokeStyle='rgba(47,110,109,.30)'; x.lineWidth=Math.max(1,2*k);
   x.strokeRect(Math.round(26*k),Math.round(26*k),w-Math.round(52*k),h-Math.round(52*k)); x.restore();
   var vg=x.createRadialGradient(w/2,h*.45,Math.min(w,h)*.2,w/2,h*.5,Math.max(w,h)*.8);
   vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(90,74,40,.16)');
   x.fillStyle=vg; x.fillRect(0,0,w,h);
   /* لوح الصورة: مات ورقي حوالين السلوت + ظل */
   var m=Math.round(16*k), sx=L.slot.x, sy=L.slot.y, sw=L.slot.w, sh=L.slot.h;
   x.save(); x.shadowColor='rgba(28,43,42,.34)'; x.shadowBlur=22*k; x.shadowOffsetY=10*k;
   x.fillStyle=this.surface; x.fillRect(sx-m,sy-m,sw+2*m,sh+2*m); x.restore();
   /* ليبل الأرشيف تحت الصورة: شريط ورقي بخط تركواز على الشمال */
   var lw=0, ls=Math.round(L.ts.src*k);
   try{ x.save(); x.direction='rtl'; x.font='700 '+ls+'px '+fam('Tajawal'); lw=x.measureText(String(this.sample.label||'')).width; x.restore() }catch(e){}
   if(lw>0){
    /* الليبل بياخد عرض اللوح كله — قياس عرض النص بيتغيّر مع تحميل الخطوط،
       فشريط بعرض اللوح ما بيتقصّش أبدًا وبيبان زي ليبل متحف. وارتفاعه من
       حبر النص الحقيقي (inkOff) مش من تقدير، عشان ما يتقصّش. */
    var li=inkOff(String(this.sample.label||''),L.ts.src,'Tajawal',700,this.labelCol||this.srcCol,L.refW);
    var lp=Math.round(9*k), lyy=docLabelY(this,L);
    var ltop=Math.round(lyy+li.top*k-lp), lbot=Math.round(lyy+li.bottom*k+lp);
    var lx=Math.round(sx-m), lww=Math.round(sw+2*m);
    x.save(); x.fillStyle='rgba(255,253,246,.88)'; x.fillRect(lx,ltop,lww,lbot-ltop);
    x.fillStyle='rgba(47,110,109,.85)'; x.fillRect(lx,ltop,Math.max(2,4*k),lbot-ltop); x.restore();
   }
   /* تاج السلسلة على قصاصة ورق ممزقة */
   var tsz=Math.round(L.ts.tag*k), tw=0;
   try{ x.save(); x.direction='rtl'; x.font='700 '+tsz+'px '+fam('Tajawal'); tw=x.measureText(String(this.sample.tag||'')).width; x.restore() }catch(e){}
   var tagX=(L.wide&&L.textX!=null)?L.textX:Math.round(w/2);
   var stripW=Math.round(Math.max(tw+58*k,150*k));
   var ti=inkOff(String(this.sample.tag||''),L.ts.tag,'Tajawal',700,this.accent,L.refW);
   var tp=Math.round(11*k);
   var stripTop=Math.round(L.tagY+ti.top*k-tp), stripBot=Math.round(L.tagY+ti.bottom*k+tp);
   var stripH=Math.max(Math.round(tsz*1.5),stripBot-stripTop);
   tornPaper(x,Math.round(tagX-stripW/2),stripTop,stripW,stripH,5,'#EFE4CB');
   /* كارت العنوان: قصاصة ورق تحت العنوان */
   try{
    var wrapW=(L.wide&&L.textW)?Math.round(L.textW*0.92):Math.round(w*0.82);
    var bm=blockMetrics(this.sample.title,L.ts.title,'Cairo Black',900,this.titleCol,L.refW,L.w,wrapW);
    var padX=Math.round(30*k), padY=Math.round(14*k);
    var tw2=0;
    try{ x.save(); x.direction='rtl'; x.font='900 '+Math.round(L.ts.title*k)+'px '+fam('Cairo Black'); tw2=x.measureText(String(this.sample.title||'')).width; x.restore() }catch(e){}
    var bw=Math.round(Math.min(wrapW,Math.max(tw2,60*k))+padX*2);
    var bh=Math.round((bm.bottom-bm.top)*k)+padY*2;
    var bx=Math.round(tagX-bw/2), by=Math.round(L.titleY+bm.top*k-padY);
    /* كارت العنوان ما يلمسش قصاصة التاج فوقه */
    var stripBottom=stripTop+stripH+Math.round(16*k);
    if(by<stripBottom) by=stripBottom;
    tornPaper(x,bx,by,bw,bh,13,'#FFFDF6');
   }catch(e){}
   /* شريط الكابشن: ورقة على العرض، خط تركواز فوق وعلامة حمرا تحت */
   var cw=L.card.w, chh=L.card.h, cx0=(L.card&&L.card.x!=null)?L.card.x:Math.round((w-cw)/2), cy=L.capY;
   x.save(); x.shadowColor='rgba(28,43,42,.20)'; x.shadowBlur=16*k; x.shadowOffsetY=6*k;
   x.fillStyle='rgba(255,253,246,.94)'; x.fillRect(cx0,Math.round(cy-chh/2),cw,chh); x.restore();
   x.fillStyle='rgba(47,110,109,.90)'; x.fillRect(cx0,Math.round(cy-chh/2),cw,Math.max(3,Math.round(5*k)));
   x.fillStyle='rgba(200,70,48,.85)'; x.fillRect(cx0,Math.round(cy+chh/2)-Math.max(2,Math.round(4*k)),Math.round(cw*0.18),Math.max(2,Math.round(4*k)));
   grain(x,w,h,240,.045,29);
  },
  paintTop:function(x,t,w,h,L){
   var k=w/L.refW, sx=L.slot.x, sy=L.slot.y, sw=L.slot.w, sh=L.slot.h;
   x.save(); x.strokeStyle='rgba(41,40,35,.26)'; x.lineWidth=Math.max(1,1.6*k); x.strokeRect(sx,sy,sw,sh);
   x.strokeStyle='rgba(47,110,109,.95)'; x.lineWidth=Math.max(2,5*k); x.lineCap='round';
   var Ln=Math.round(46*k);
   [[sx,sy],[sx+sw,sy],[sx,sy+sh],[sx+sw,sy+sh]].forEach(function(p){
    x.beginPath(); x.moveTo(p[0]-Ln/2,p[1]); x.lineTo(p[0]+Ln/2,p[1]); x.stroke();
   });
   x.restore();
  }
 };

 /* ================= ٤) دوبلاج كوميدى ================= */
 var DUB={
  id:'dub', name:'دوبلاج كوميدى', tag:'دوبلاج', dur:12, verticalOnly:true, w:1080, h:1920,
  accent:'#E9A83A', ph1:'#0F2224', ph2:'#07181A',
  desc:'مشهد جاهز: قصاصة ورق + إطار فيديو + لوجو + شريط الحلقة. الفيديو بيتستبدل والكادر بيفضل.',
  /* نافذة الفيديو جوه إطار gm-dub-slot2.png: الإطار من 108 لـ 972 ومن 300 لـ 1380،
     والخط الأخضر 2px جوه، فالفيديو بيمسك من 112 لـ 968 ومن 304 لـ 1376 */
  slot:{x:112/1080, y:304/1920, w:856/1080, h:1072/1920, rad:28},
  rules:['دوبلاج عامية بالكامل زي حوار المشهد.','لكل شخصية صوت من نفس جنسها.','كل جملة على حركة شفايفها في الصورة.','الصوت الأصلي بيتشال (mute) قبل التصدير.','الصورة copy بدون إعادة ترميز.','الكابشن جملة واحدة، ٤ كلمات كحد أقصى، نكتة مش وصف للمشهد.','التصدير: 1080×1920 · 25fps · H.264 CRF 24 · AAC 192k.']
 };
 /* ===== 16:9: توزيع خاص لكل قالب =====
    الأغاني هي القالب الوحيد اللي مفيهوش كارت كابشن (ستايل فلات)، فالنافذة بتاخد
    ٧٥٪ من الارتفاع والكابشن بينزل عمود النص على الشمال — توزيع مش ستايل. */
 function wideTune(spec,L,w,h){
  /* الوثائقيات: لوح الصورة مش واخد نص الكادر — بيسيب مكان لليبل تحته ولشريط
     الكابشن، والعمود الشمال أوسع عشان العنوان الطويل. */
  if(L.wide&&spec&&spec.id==='doc'){
   var dh=Math.round(h*0.54), dw=Math.round(dh*16/9);
   /* x=0.42 عشان fixWide ما يعيدش توزيع السلوت: قاعدته بتشتغل لو السلوت بدأ
      قبل 0.38+0.035 من العرض، وساعتها البناء والرسم بيتحسبوا على مقاسين. */
   L.slot={x:Math.round(w*0.42), y:Math.round(h*0.075), w:dw, h:dh, rad:Math.round(w*0.006)};
   L.textX=Math.round(w*0.20); L.textW=Math.round(w*0.32); L.colBottom=Math.round(h*0.575);
   L.tagY=Math.round(h*0.115); L.titleY=Math.round(h*0.34); L.srcY=Math.round(h*0.55);
   L.capY=Math.round(h*0.745); L.logoY=Math.round(h*0.905); L.seriesY=Math.round(h*0.965);
   L.card={x:Math.round(w*0.04), y:Math.round(h*0.67), w:Math.round(w*0.92), h:Math.round(h*0.145)};
   L.ts={tag:38,title:88,cap:56,logo:66,series:32,src:30};
   return L;
  }
  if(!L.wide||!spec||spec.id!=='songs')return L;
  var sh=Math.round(h*0.75), sw=Math.round(sh*16/9);
  L.slot={x:Math.max(Math.round(w*0.03),Math.round(w*0.96)-sw), y:Math.round(h*0.06), w:sw, h:sh, rad:Math.round(w*0.010)};
  L.textX=Math.round(w*0.115); L.textW=Math.max(240,Math.round(L.slot.x-Math.round(w*0.055)));
  L.colBottom=L.slot.y+L.slot.h;
  L.tagY=Math.round(h*0.082); L.titleY=Math.round(h*0.285);
  L.capY=Math.round(h*0.725); L.logoY=Math.round(h*0.932); L.seriesY=Math.round(h*0.975);
  return L;
 }
 /* معاينة عامة: خلفية القالب + بلوك الفيديو + النصوص + طبقة الفريم */
 function genericPreview(spec){
  return function(x,t,w,h){
   var L=fixWide(spec,wideTune(spec,layFor(w,h),w,h),w,h), k=w/L.refW, s=L.slot;
   spec.paintBg.call(spec,x,t,w,h,L);
   var g=x.createLinearGradient(s.x,s.y,s.x+s.w,s.y+s.h);
   g.addColorStop(0,spec.ph1||'#101A22'); g.addColorStop(1,spec.ph2||'#0A1016');
   x.save(); rr(x,s.x,s.y,s.w,s.h,s.rad); x.clip(); x.fillStyle=g; x.fillRect(s.x,s.y,s.w,s.h);
   var ph=(t%6)/6, lx=s.x-s.w*.5+s.w*2*ph;
   var lg=x.createLinearGradient(lx-s.w*.25,0,lx+s.w*.25,0);
   lg.addColorStop(0,'rgba(255,255,255,0)'); lg.addColorStop(.5,'rgba(255,255,255,.14)'); lg.addColorStop(1,'rgba(255,255,255,0)');
   x.fillStyle=lg; x.fillRect(s.x,s.y,s.w,s.h);
   var cy=s.y+s.h*.44, q=Math.min(s.w,s.h)*.10;
   x.fillStyle='rgba(255,255,255,.13)'; x.beginPath(); x.arc(s.x+s.w/2,cy,q,0,7); x.fill();
   x.fillStyle=spec.accent||'#E9A83A'; x.beginPath();
   x.moveTo(s.x+s.w/2-q*.32,cy-q*.44); x.lineTo(s.x+s.w/2-q*.32,cy+q*.44); x.lineTo(s.x+s.w/2+q*.48,cy); x.closePath(); x.fill();
   x.restore();
   setDefaultText(spec,L);
  textsFor(spec,L).forEach(function(tx){
   var lines=(tx.lines&&tx.lines.length>1)?tx.lines:[tx.text];
   var lh=Math.round(txStep(tx.text,tx.size||60,tx.font,tx.weight,tx.maxW||Math.round(w*0.86))), y0=tx.y-Math.round((lines.length-1)*lh/2);
   lines.forEach(function(ln,i){ paintText(x,Object.assign({},tx,{text:ln,y:y0+i*lh}),w,h,k) });
  });
   spec.paintTop.call(spec,x,t,w,h,L);
  }
 }
 WHAT.preview=genericPreview(WHAT); FACT.preview=genericPreview(FACT); SONG.preview=genericPreview(SONG); DOC.preview=genericPreview(DOC);
 /* معاينة الدوبلاج: بترسم نفس أصول القالب (الخلفية + الإطار) + قصاصة + لوجو */
 DUB.preview=function(x,t,w,h){
  var k=w/1080, s=this.slot;
  var bg=imgNow('assets/gm-dub-bg2.png');
  if(bg) x.drawImage(bg,0,0,w,h);
  else { var g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#0B2426'); g.addColorStop(1,'#061415'); x.fillStyle=g; x.fillRect(0,0,w,h) }
  var slot=imgNow('assets/gm-dub-slot2.png');
  var sx=s.x*w, sy=s.y*h, sw=s.w*w, sh=s.h*h;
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
  var capTxt='أنا أبيض بالليل';
  x.save(); x.font='700 '+(76*k)+'px '+fam('Tajawal'); x.direction='rtl';
  var capW=x.measureText(capTxt).width; x.restore();
  var scrW=Math.max(220*k,capW+150*k);
  tornPaper(x,(w-scrW)/2,96*k,scrW,158*k,7,'#F3E8CD');
  paintText(x,{text:capTxt,x:w/2,y:(96+44+76*.55)*k,size:76,col:'#261A0C',font:'Tajawal',weight:700},w,h,k);
  paintText(x,{text:'افتكاسات',x:w/2,y:(1610+104*.62)*k,size:104,col:'#E9A83A',font:'Lalezar',weight:400},w,h,k);
  paintText(x,{text:'الحلقة الأولى • مسرح مصر',x:w/2,y:(1752+32*.62)*k,size:32,col:'#B0AA9C',font:'Tajawal',weight:500},w,h,k);
  x.save(); x.strokeStyle='rgba(233,168,58,.43)'; x.lineWidth=Math.max(1,2*k);
  x.beginPath(); x.moveTo(w*.28,1724*k); x.lineTo(w*.72,1724*k); x.stroke();
  x.fillStyle='#E9A83A'; x.beginPath(); x.moveTo(w*.28-14*k,1724*k-8*k); x.lineTo(w*.28-14*k,1724*k+22*k); x.lineTo(w*.28+10*k,1724*k+7*k); x.closePath(); x.fill();
  x.restore();
 };


 /* ===== 16:9: عمود النص لازم يبقى عمود حقيقي =====
    توزيع 16:9 بيسيب على الشمال شريط ضيق (٢١٪ من العرض في الأغاني)، والنص بيتوسّط
    فيه فيتقصّ من حرف الكادر ويدخل على الفيديو. هنا: العمود بياخد ٣٤٪ من العرض على
    الأقل، ولو النافذة واخدة أكتر بنصغّرها بنفس نسبة 16:9، والنص بيتحاذى شمال من
    أول العمود. الرأسي والمربع مش بيدخلوا هنا خالص. */
 function fixWide(spec,L,w,h){
  if(!L.wide){
   if(spec&&spec.id==='songs'&&w===h) L.tagY=(L.tagY||0)+10;
   /* الرأسي/المربع: بننزّل نافذة الصورة شوية (لو فيه مكان قبل الكابشن) عشان العنوان
      ياخد سطرين بحجم كبير من غير ما يزحم الصورة. */
   var k=w/1080, sh2=Math.round(h*0.021);
   var capTop=L.capY-(L.card?L.card.h/2:0)-Math.round(10*k);
   if(L.slot.y+L.slot.h+sh2+Math.round(34*k)<capTop) L.slot.y+=sh2;
   return L;
  }
  /* عمود النص ٢٦٪ وكفاية: العنوان بيلفّ بعرضه (p.cw)، فالنافذة تفضل كبيرة
     والفراغ في الكادر يقل. */
  var minCol=Math.round(w*0.38), gap=Math.round(w*0.035);
  if(L.slot.x<minCol+gap){
   var sw=Math.round(w*0.96)-(minCol+gap), sh=Math.round(sw*9/16);
   if(sh>Math.round(h*0.78)){ sh=Math.round(h*0.78); sw=Math.round(sh*16/9) }
   L.slot={x:Math.round(w*0.96)-sw,y:L.slot.y,w:sw,h:sh,rad:L.slot.rad||Math.round(w*0.01)};
  }
  /* في الأغاني: نكبر النافذة لحد ٨٤٪ من الارتفاع عشان الشريط الفاضي تحت يقل */
  /* النافذة بتاخد اللي فاضل من العرض بنسبة 16:9 (بحد أقصى ٦٢٪ من الارتفاع) */
  var availW=Math.round(w*0.96)-gap-minCol;
  if(availW>Math.round(w*0.30)){
   var sw2=Math.min(availW,Math.round((h*0.62)*16/9)), sh2=Math.round(sw2*9/16);
   L.slot={x:Math.round(w*0.96)-sw2,y:Math.round(h*0.06),w:sw2,h:sh2,rad:L.slot.rad};
  }
  L.textW=Math.max(minCol,Math.round(L.slot.x-gap));
  L.textX=Math.round(w*0.03)+Math.round(L.textW/2);
  L.colBottom=Math.round(L.slot.y+L.slot.h);
  /* الكارت والوردمارك في العريض: ننزلهم شوية عشان الشريط الفاضي تحت النافذة يقل */
  if(L.card&&L.wide){
   if(spec&&spec.id==='songs'){
    var shs=Math.round(h*0.64), sws=Math.round(shs*16/9);
    L.slot={x:Math.round(w*0.96)-sws,y:Math.round(h*0.06),w:sws,h:shs,rad:L.slot.rad};
    L.textW=Math.max(Math.round(w*0.24),Math.round(L.slot.x-Math.round(w*0.035)));
    L.textX=Math.round(w*0.03)+Math.round(L.textW/2);
    L.colBottom=L.slot.y+L.slot.h;
    L.capY=Math.round(h*0.795);
    L.tagY=Math.round(h*0.064);
   } else {
    L.capY=Math.max(L.capY,Math.round(h*0.78));
   }
   L.logoY=Math.round(h*0.915); L.seriesY=Math.round(h*0.968);
  }
  if(L.card){ L.card.w=Math.round(w*0.92); L.card.x=Math.round(w*0.04) }
  return L;
 }
 var MWC=null;
 function measureW(text,size,font,weight){
  try{
   if(!MWC){ MWC=document.createElement('canvas').getContext('2d') }
   MWC.font=(weight||900)+' '+size+'px "'+(font||'Cairo Black')+'", Cairo, Tajawal, sans-serif';
   return MWC.measureText(text).width;
  }catch(e){ return String(text||'').length*size*.5 }
 }
 /* كسر العنوان لسطور بعرض العمود: أكبر مقاس ممكن، وبحد أقصى سطرين */
 function wrapTitle(text,size,maxW,font,weight,maxLines){
  var words=String(text||'').split(/\s+/).filter(Boolean), best=null;
  for(var sz=size;sz>=Math.max(24,Math.round(size*0.34));sz-=2){
   var lines=[],cur='';
   for(var i=0;i<words.length;i++){
    var t=cur?cur+' '+words[i]:words[i];
    if(measureW(t,sz,font,weight)>maxW&&cur){ lines.push(cur); cur=words[i] } else cur=t;
   }
   if(cur)lines.push(cur);
   var widest=0; lines.forEach(function(l){ widest=Math.max(widest,measureW(l,sz,font,weight)) });
   if(lines.length<=maxLines&&widest<=maxW){ best={size:sz,lines:lines}; break }
  }
  if(!best){
   var s2=Math.max(24,Math.round(size*0.34)), ls=[], c2='';
   for(var j=0;j<words.length;j++){ var t2=c2?c2+' '+words[j]:words[j]; if(measureW(t2,s2,font,weight)>maxW&&c2){ ls.push(c2); c2=words[j] } else c2=t2 }
   if(c2)ls.push(c2);
   best={size:s2,lines:ls};
  }
  return best;
 }


 /* ===== ارتفاع النص بعد اللفّ =====
    drawText بيلف السطر عند ٨٦٪ من عرض الكادر، فالعنوان الطويل بيطلع ٢–٣ سطور.
    أي حساب لمكان عنصر تاني (سطر المصدر، أو حدود نافذة الفيديو) لازم يتحسب من
    الارتفاع النهائي بعد اللفّ مش من سطر واحد. */
 var LH_DEF=1.3;
 function lhNow(){ try{ return (typeof window.GM_LH==='number'&&window.GM_LH>0)?window.GM_LH:(window.S&&window.S.lhDef)||LH_DEF }catch(e){ return LH_DEF } }
 /* ارتفاع السطر من محرك النص نفسه (TXTM) بدل رقم ثابت.
    صعود الحرف ونزوله في العربي أكبر من ١.٢٥× الحجم (والتشكيل بيزوّد فوق وتحت)،
    فالثابت بيخلي السطر الجاي يركب على النازل من اللي قبله = قص. */
 function txM(text,size,font,weight,maxW){
  try{ if(window.TXTM&&TXTM.height){ var h=TXTM.height(String(text==null?'':text),{size:size,font:font,weight:weight,maxW:maxW}); if(h&&h.lineStep>0)return h } }catch(e){}
  return null;
 }
 function txStep(text,size,font,weight,maxW){ var m=txM(text,size,font,weight,maxW); return m?m.lineStep:(size||60)*lhNow() }
 function txHgt(text,size,font,weight,maxW){ var m=txM(text,size,font,weight,maxW); return m?m.height:(size||60)*lhNow() }
 var WRAPC=null;
 function wrapMeasure(text,size,font,weight,w,maxWIn){
  /* المحرك بيلف عند ٠.٨٦ من العرض، بس قياسه بيمشي على الذرّات (تشكيل/وصل عربي)
     وبيلف أكتر من measureText. بنقيس على ٠.٧٨ وبنزوّد نص سطر احتياطي. */
  var maxW=maxWIn||w*0.78, words=String(text||'').split(/\s+/).filter(Boolean), lines=[], cur='';
  if(!WRAPC){ try{ WRAPC=document.createElement('canvas').getContext('2d') }catch(e){ WRAPC=null } }
  function mw(t){
   try{ WRAPC.font=(weight||900)+' '+size+'px "'+(font||'Cairo Black')+'", Cairo, Tajawal, sans-serif'; return WRAPC.measureText(t).width }
   catch(e){ return t.length*size*.5 }
  }
  for(var i=0;i<words.length;i++){
   var t=cur?cur+' '+words[i]:words[i];
   if(mw(t)>maxW&&cur){ lines.push(cur); cur=words[i] } else cur=t;
  }
  if(cur||!lines.length)lines.push(cur);
  var widest=0; lines.forEach(function(l){ var q=mw(l); if(q>widest)widest=q });
  return {n:lines.length,lines:lines,widest:widest,lh:txStep(text,size,font,weight,maxW)};
 }


 /* الكابشن: الكارت يكفي سطوره، وأعلى حبره ما يلزقش في إطار الصورة الأبيض
    (الإطار بيمتد ٢٦px تحت النافذة، فبنسيب ٨px كمان). */
 function capAdjust(spec,L){
  var kk=L.w/L.refW;
  var wm=wrapMeasure(spec.sample.cap,L.ts.cap,'Tajawal',800,L.w);
  /* ارتفاع الكارت الأساسي (سطر واحد) زي ما التوزيع حطه — كل الزيادة بتتحسب منه.
     بنخزنه مرة واحدة (__baseCard) عشان الدالة بتتنادى أكتر من مرة في نفس التوزيع،
     ولو حسبنا من L.card.h كل مرة الزيادة بتتراكم والكارت بينفجر. */
  var limit=L.slot.y+L.slot.h+Math.round((framePad(spec)+10)*kk);
  if(L.card&&L.__baseCard==null){ L.__baseCard=L.card.h; L.__baseCap=L.ts.cap }
  var baseH=L.card?L.__baseCard:0, baseCap=L.__baseCap||L.ts.cap;
  /* أغاني فلات مفيهاش كارت مرئي — الكارت عندها بس لعرض اللفّ، فمنحسبش عليه ارتفاع */
  if(L.card&&!(spec&&spec.id==='songs')){
   /* الكارت = ارتفاع سطر واحد (بمقاسه الحالي) + (عدد السطور − ١) × تباعد المحرك.
      الكارت بيكبر للسطور والنص بيفضل مقاسه. التصغير آخر حل، وبس لما الكارت
      مش قادر يدخل بين النافذة وآخر الكادر. */
   var guard=0;
   while(guard<16){
    var capPx2=Math.round(L.ts.cap*(L.w/L.refW));
    /* نفس عرض اللفّ اللي textsFor بيستخدمه (٠.٧٨) — وإلا عدد السطور المحسوب مختلف عن المرسوم */
    /* عرض اللفّ لازم يبقى نفس اللي الرندر بيلفّ بيه بالظبط: drawText بيلف على
       (P.cw||0.86)*w بتاع كليب الكابشن، والكارت هنا كان بيقيس على ٠.٧٨ من عرض
       الكارت — رقمين مختلفين، فالكارت بيتقاس على عمود أضيق من اللي النص بيترسم
       فيه. بناخد cw من الكليب نفسه، و٠.٧٨ تبقى fallback بس. */
    var capCw=(function(){try{var cs=(S.clips||[]).filter(function(c){return c&&c.type==='text'&&c.cap&&c.p&&c.p.cw});if(cs.length)return +cs[0].p.cw}catch(e){}return 0})();
    var capMaxW=capCw?Math.round(capCw*L.w):(L.card.w?Math.round(L.card.w*0.78):Math.round(L.w*0.78));
    var capTxtL=(function(){ try{ var cs=(S.clips||[]).filter(function(c){return c&&c.type==='text'&&c.cap&&String(c.text||'').trim()}); if(cs.length){ var t=cs.map(function(c){return String(c.text).trim()}).join(' '); if(t)return t } }catch(e){} return spec.sample.cap })();
    var mN=txM(capTxtL,capPx2,'Tajawal',800,capMaxW);
    var wmN={n:(mN&&mN.count)?mN.count:1};
    var stN=txStep(spec.sample.cap,capPx2,'Tajawal',800,capMaxW);
    var sc=baseCap>0?(L.ts.cap/baseCap):1;
    /* الكارت لازم يغطي حبر السطور: (n-1)×تباعد + ارتفاع سطر واحد + هامش */
    /* حبر السطور + هامش فوق وتحت بيسيب مكان لحرف الورق الممزّق */
    /* أغاني مفيهاش كارت مرئي، فمش محتاج نفس هامش الورق الممزّق */
    /* ارتفاع الكارت = حبر السطور من المحرك (lineBox) + هامش فوق وتحت */
    var boxN=(mN&&mN.lineBox)?mN.lineBox:Math.round(L.ts.cap*1.5);
    var padA=(spec&&spec.id==='songs')?6:16;
    var needH=Math.round(Math.max(baseH*sc,(wmN.n-1)*stN+boxN+Math.round(padA*2*kk)));
    var botLim=L.h-Math.round(14*kk);
    var maxH=Math.round(botLim-limit-Math.round(26*kk)-(L.ts.logo+L.ts.series*1.25));
    if(needH>maxH&&L.ts.cap>30){ L.ts.cap=Math.max(30,Math.round(L.ts.cap*.94)); guard++; continue }
    /* الكارت مرتكز على تحت وبيكبر لفوق: يكبر مع السطور، وياخد من منطقة الفيديو
       (قرار المنتج) بس ما يغطيهاش كلها — سقفه ٣٠٪ جوّه الفيديو. */
    var cardBot=botLim-Math.round(26*kk)-Math.round(L.ts.logo+L.ts.series*1.25);
    var topMin=L.slot?Math.round(L.slot.y+L.slot.h*0.70):limit;
    var availH=Math.max(Math.round(L.ts.cap*1.6), cardBot-topMin);
    L.card.h=Math.min(needH,availH);
    /* الكارت بيتوسّع حوالين مركز النص نفسه: كليب النص مكانه اتحدد وقت البناء،
       فلو الكارت كبر من تحت لفوق بس، النص بيفضل في نص الكارت القديم والسطر
       الأخير بيطلع بره. بنثبّت مركز النص ونوسّع حواليه. */
    var keepCapY=L.capY;
    L.card.y=Math.round(keepCapY-Math.round(L.card.h*0.5));
    if(L.card.y<topMin){ L.card.y=topMin; L.card.h=Math.min(L.card.h,Math.max(Math.round(L.ts.cap*1.6),cardBot-topMin)) }
    if(L.card.y+L.card.h>cardBot) L.card.h=Math.max(Math.round(L.ts.cap*1.6),cardBot-L.card.y);
    L.capY=keepCapY;
    /* المواضع بتتحسب هنا، لكن كليبات الكابشن مكانها اتخزن وقت البناء — وكل كليب
       فيه سطر لوحده، فمينفعش يتوحّد الـy (السطور بتتراكب). بنزحزحهم كلهم بنفس
       الفرق: الفرق بين مركز الكارت ومركز كليبات الكابشن الحالي. */
    try{
     var cs2=(S.clips||[]).filter(function(c){return c&&c.type==='text'&&c.cap&&c.p});
     /* الكليبات الفاضية بتسحب المتوسط لتحت فالنص بيتزحزح لفوق — بنحسب المتوسط
        على الكليبات اللي فيها نص بس. */
     var cs2t=cs2.filter(function(c){return String(c.text||'').trim()});
     if(cs2t.length) cs2=cs2t;
     if(cs2.length){
      var avgY=0; cs2.forEach(function(c){avgY+=c.p.y||0}); avgY=avgY/cs2.length;
      var dY=(L.capY/L.h)-avgY;
      if(Math.abs(dY)>0.0006) cs2.forEach(function(c){ c.p.y=+(c.p.y+dY).toFixed(5) });
     }
    }catch(e){}
    try{
      var wd=document.getElementById('gmCapWarn');
      if(!wd){ wd=document.createElement('div'); wd.id='gmCapWarn';
        wd.style.cssText='position:fixed;z-index:99999;max-width:230px;padding:10px 12px;border-radius:10px;background:#B3261E;color:#fff;font:600 13px/1.6 Tajawal,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.45);direction:rtl;text-align:right;pointer-events:none;display:none';
        document.body.appendChild(wd);
      }
      wd.textContent='النص طويل — قسّمه على كارتين';
      if(needH>L.card.h+1){ var cvEl=document.getElementById('cv');
        if(cvEl){ var rc=cvEl.getBoundingClientRect();
          wd.style.left=Math.round(rc.left-10)+'px'; wd.style.top=Math.round(rc.top+rc.height*0.55)+'px';
          wd.style.transform='translateX(-100%)'; wd.style.display='block';
        }
      } else wd.style.display='none';
      window.__capTooLong=needH>L.card.h+1;
    }catch(e){ try{ window.__capErr=String(e&&e.message||e) }catch(_e){} }
    L.logoY=Math.round(L.capY+L.card.h*0.5+Math.round(20*kk)+L.ts.logo*0.58);
    L.seriesY=Math.round(L.logoY+Math.round(30*kk));
    /* اللوجو والسيريز بيتحسبوا هنا (بعد الكارت)، فبنحرّك كليباتهم هنا كمان —
       مش قبل الحساب، وإلا أول فريم يطلع بمكانهم القديم. */
    /* كليبات اللوجو والسيريز مكانها اتخزن وقت البناء، فلو الكارت كبر اللوجو
       بيلزق في قاعه. بنحرّكهم مع بعض بنفس المسافة اللي كانت بينهم في البناء. */
    /* بس لما الكارت يكبر فعلًا: الكليبات مكانها متخزن وقت البناء، والزحزحة دي
       بتشتغل على كل رسمة، فلو اشتغلت والكارت ما اتغيّرش بتزحزح اللوجو كل فريم. */
    if(needH>baseH+1) try{
     var tx2=(S.clips||[]).filter(function(c){return c&&c.type==='text'&&c.p});
     var lo2=tx2.filter(function(c){return String(c.text||'').trim()==='افتكاسات'})[0];
     /* في «حقائق» التاج وسطر السلسلة نفس النص بالظبط، فالمطابقة بالنص لوحدها
        بتلقط كليب التاج وبتنزّله تحت اللوجو. بنستثني التاج (اللي عليه pill)
        وبنا خد آخر تطابق (السلسلة بتتبني بعد اللوجو). */
     var se2=tx2.filter(function(c){return String(c.text||'').trim()===String(spec.sample.series||'').trim()&&!(c.p&&c.p.pill)});
     se2=se2.length?se2[se2.length-1]:null;
     var gp2=0; if(lo2&&se2) gp2=Math.round((se2.p.y-lo2.p.y)*L.h);
     if(!(gp2>0)) gp2=Math.round(L.ts.logo*1.02);
     if(lo2) lo2.p.y=+(L.logoY/L.h).toFixed(5);
     if(se2) se2.p.y=+((L.logoY+gp2)/L.h).toFixed(5);
    }catch(e){}
    break;
   }
  } else {
   var bmC=blockMetrics(spec.sample.cap,L.ts.cap,'Tajawal',800,spec.capCol,L.refW,L.w);
   if(L.capY+bmC.top*kk<limit) L.capY=Math.round(limit-bmC.top*kk);
  }
  return L;
 }


 /* حدود كتلة النص بعد اللفّ: inkOff بيرسم النص كامل على كانفس القياس فبيلفّ
    هو كمان، فبنقيس سطر واحد (أول كلمة) ونزوّد نص ارتفاع السطور الزيادة. */
 function blockMetrics(text,size,font,weight,col,refW,w,maxWIn){
  var wm=wrapMeasure(text,size,font,weight,w,maxWIn);
  var first=String(text||'').split(/\s+/)[0]||String(text||'');
  var ink=inkOff(first,size,font,weight,col,refW);
  var st=txStep(text,size,font,weight,maxWIn||Math.round(w*0.78));
  var half=(wm.n-1)*st/2;
  return {n:wm.n, top:ink.top-half-st*0.25, bottom:ink.bottom+half+st*0.6, step:st};
 }


 /* مساحة الرسم الفعلية حوالين نافذة الفيديو (بالبكسل عند عرض ١٠٨٠):
    حقائق: إطار أبيض ٢٦ + كومة ورق مايلة بتطلع لفوق/تنزل تحت ~٤٠
    ماذا لو: خط ٣ + شرطات الأركان · أغاني: خط ٩ · دوبلاج: إطار الصورة */
 function framePad(spec){
  var id=(spec&&spec.id)||'';
  if(id==='facts')return 68;
  if(id==='whatif')return 18;
  if(id==='songs')return 16;
  return 26;
 }

 /* ================= الأوترو الموحّد للسلاسل =================
 /* ================= الأوترو الموحّد للسلاسل =================
 /* الأوترو مربوط بنهاية المحتوى: أي قص أو تمديد في الحلقة بيحرّكه معاها،
    ومش مربوط برقم فريم ثابت. */
 function syncOutro(){
  try{
   var clips=S.clips||[], has=false, end=0;
   for(var i=0;i<clips.length;i++){
    var c=clips[i];
    if(c.p&&c.p.followEnd){ has=true; continue }
    var e=(c.start||0)+(c.dur||0); if(e>end)end=e;
   }
   if(!has)return;
   var st=Math.round(end*1000)/1000;
   for(var j=0;j<clips.length;j++){
    var d=clips[j];
    if(d.p&&d.p.followEnd&&Math.abs((d.start||0)-st)>0.001)d.start=st;
   }
   var want=st+OUTRO_DUR;
   if(Math.abs((S.dur||0)-want)>0.02)S.dur=want;
  }catch(e){}
 }

 /* ================= الأوترو الموحّد للسلاسل =================
    المستخدم ثبّت أوترو واحد: دايرة حبر بتترسم على ورق الحلقة، وبعدها
    «افتكاسات» بتتكتب حرف حرف بخط Cairo Black — على نفس ورق وألوان السلسلة،
    ومقاسه بيتحسب من الكادر عشان يفضل نضيف في الرأسي والأفقي والمربع.
    في العريض (16:9) الاسم بياخد نص عرض الكادر تقريبًا، فالحلقة بتقرأ من بعيد
    على يوتيوب؛ والدايرة بتبقى بيضاوية بنفس نسبة الكادر عشان تفضل حوالي الاسم. */
 var OUTRO_DUR=3.2, PEN_SRC='assets/sfx/pen-writing-paper.ogg';
 var OUTRO={
  facts:{ink:'#292823', paper:'#F0EADC', grain:.045},
  whatif:{ink:'#DFEDFF', paper:'#2A1622', grain:.05},
  songs:{ink:'#7357D8', paper:'#F8F7F2', grain:.03}
 };
 function outroOf(spec){ return OUTRO[spec.id]||OUTRO.facts }
 function tplDur(spec){ return spec.verticalOnly?(spec.dur||12):((spec.dur||12)+OUTRO_DUR) }
 /* ورق الأوترو: نفس خلفية السلسلة من غير كومة الصور وقصاصة الكابشن */
 function outroPaper(x,w,h,spec){
  var o=outroOf(spec);
  if(spec.id==='whatif'){
   var g=x.createLinearGradient(0,0,0,h);
   g.addColorStop(0,'#2A1622'); g.addColorStop(.55,'#3A1F2B'); g.addColorStop(1,'#160B11');
   x.fillStyle=g; x.fillRect(0,0,w,h);
   var rg=x.createRadialGradient(w*.5,h*.44,0,w*.5,h*.44,Math.max(w,h)*.7);
   rg.addColorStop(0,'rgba(255,216,77,.12)'); rg.addColorStop(1,'rgba(0,0,0,0)');
   x.fillStyle=rg; x.fillRect(0,0,w,h);
  }else{
   x.fillStyle=o.paper; x.fillRect(0,0,w,h);
  }
  grain(x,w,h,240,o.grain,7);
  var vg=x.createRadialGradient(w/2,h/2,Math.min(w,h)*.10,w/2,h/2,Math.max(w,h)*.70);
  vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.20)');
  x.fillStyle=vg; x.fillRect(0,0,w,h);
 }
 /* مقاس الاسم والدايرة: رأسي/مربع دايرة، عريض بيضاوي أعرض عشان الاسم يبقى كبير */
 function outroGeom(w,h){
  var wide=(w/h)>=1.2, size, ww;
  var cv=document.createElement('canvas').getContext('2d');
  var fam2='"Cairo Black", Cairo, Tajawal, sans-serif';
  if(wide){
   size=Math.round(Math.min(w*.105,h*.20));
   cv.font='900 '+size+'px '+fam2; ww=cv.measureText('افتكاسات').width;
   var want=w*.47;
   if(ww>0||ww===0){ if(Math.abs(ww-want)>1){ size=Math.max(14,Math.round(size*want/ww)); cv.font='900 '+size+'px '+fam2; ww=cv.measureText('افتكاسات').width } }
   var rx=Math.max(ww*.70,size*2.0), ry=Math.min(h*.42,Math.max(ww*.40,size*1.85));
   return {size:size,ww:ww,rx:rx,ry:ry,wide:true};
  }
  var R=Math.min(w,h)*.30, maxW=R*1.34;
  size=Math.round(Math.min(w*.115,h*.13));
  cv.font='900 '+size+'px '+fam2; ww=cv.measureText('افتكاسات').width;
  if(ww>maxW){ size=Math.max(14,Math.round(size*maxW/ww)); cv.font='900 '+size+'px '+fam2; ww=cv.measureText('افتكاسات').width }
  return {size:size,ww:ww,rx:R,ry:R,wide:false};
 }
 function outroPaint(x,lt,w,h,spec){
  var o=outroOf(spec);
  outroPaper(x,w,h,spec);
  var t=Math.max(0,lt||0), cxp=w/2, cyp=h/2, G=outroGeom(w,h);
  var word='افتكاسات', size=G.size, ww=G.ww;
  x.save(); x.direction='rtl'; x.textBaseline='middle';
  x.font='900 '+size+'px "Cairo Black", Cairo, Tajawal, sans-serif';
  /* ١) حلقة الحبر بتترسم (٠ ← ١.٢ث) — بإيد مش بمسطرة:
     نصف القطر بيرعش، سماكة الستروك بتزيد وتقل مع ضغط القلم، والقلم بيكمّل شوط
     أطول من اللفة فيعدّي على بدايته ويرفع في الآخر. */
  var pC=Math.max(0,Math.min(1,t/1.2));
  if(pC>0){
   var tilt=-0.05, a0=-Math.PI*.62, sweep=Math.PI*2*1.055, steps=220;
   var n=Math.max(2,Math.round(steps*pC));
   x.save(); x.lineCap='round'; x.lineJoin='round'; x.strokeStyle=o.ink;
   var ct=Math.cos(tilt), stl=Math.sin(tilt);
   function ringPt(u){
    var a=a0+sweep*u;
    var wob=1+.017*Math.sin(u*7.1+.6)+.011*Math.sin(u*17.3+1.2)+.006*Math.sin(u*31.7+.4);
    var ox=Math.cos(a)*G.rx*wob, oy=Math.sin(a)*G.ry*wob;
    return [cxp+ox*ct-oy*stl, cyp+ox*stl+oy*ct];
   }
   for(var i=0;i<n;i++){
    var u0=i/steps, u1=(i+1)/steps;
    if(u0>pC)break;
    var uu=Math.min(pC,u1);
    var A=ringPt(u0), B=ringPt(uu);
    var press=.60+.40*Math.sin(Math.PI*Math.min(1,u0))+.09*Math.sin(u0*23.0+2.1);
    var lift=(u0>0.94)?(1-(u0-0.94)/0.06*.6):1;
    x.globalAlpha=.80+.20*Math.min(1,Math.max(.2,press));
    x.lineWidth=Math.max(1.3,size*.088*Math.max(.22,press*lift));
    x.beginPath(); x.moveTo(A[0],A[1]); x.lineTo(B[0],B[1]); x.stroke();
   }
   x.restore();
  }
  /* ٢) «افتكاسات» حرف حرف (١.٠ ← ٢.٧ث) — البادئة بتترسم والباقي بيتقصّ */
  var pL=Math.max(0,Math.min(1,(t-1.0)/1.7));
  if(pL>0){
   var chars=Array.from(word), shown=pL*chars.length, x0=cxp+ww/2, pwPrev=0;
   x.save(); x.fillStyle=o.ink; x.textAlign='right';
   for(var ci=1;ci<=chars.length;ci++){
    var frac=Math.min(1,Math.max(0,shown-(ci-1)));
    if(frac<=0)break;
    var pre=chars.slice(0,ci).join(''), pw=x.measureText(pre).width;
    var left=x0-pw, cut=left+(pw-pwPrev)*frac;
    x.save(); x.beginPath();
    x.rect(left-2,cyp-size*.95,(cut-left)+2,size*1.9);
    if(pwPrev>0)x.rect(x0-pwPrev-1,cyp-size*.95,pwPrev+2,size*1.9);
    x.clip(); x.fillText(pre,x0,cyp); x.restore();
    pwPrev=pw;
   }
   x.restore();
  }
  x.restore();
 }



 /* ================= ستايل النص الجديد =================
    المستخدم طلب: أي نص يضيفه في القالب ياخد ستايل القالب تلقائي، ويقدر يغيّر وزنه.
    بنحفظ ستايل الكابشن (الخط + الوزن + اللون + الظل) وقت تحميل القالب، وبنلفّ addClip
    عشان أي نص جديد يدخل بيه — من غير ما نلمس app.js. */
 var DEFTEXT=null;
 function setDefaultText(spec,L){
  var t=L.ts;
  DEFTEXT={font:'Cairo Black',weight:800,col:spec.capCol||'#292823',size:Math.round(t.cap*(L.w/L.refW)),
           sh:0,shc:'transparent',shb:0,lh:1.3};
  try{ window.GMTPL.defaultText=DEFTEXT }catch(e){}
 }
 function installTextStyleHook(){
  try{
   var orig=window.addClip;
   if(typeof orig!=='function'||orig.__gmtplStyle)return;
   var wrapped=function(o){
    try{
     if(o&&o.type==='text'&&DEFTEXT&&!o.__ownStyle){
      var p=o.p||(o.p={});
      ['font','weight','col','sh','shc','shb','lh'].forEach(function(k){ if(p[k]===undefined&&DEFTEXT[k]!==undefined)p[k]=DEFTEXT[k] });
     }
    }catch(e){}
    return orig.apply(this,arguments);
   };
   wrapped.__gmtplStyle=1;
   window.addClip=wrapped;
  }catch(e){}
 }

 var SPECS=[DUB,WHAT,FACT,SONG,DOC];
 function byId(id){ for(var i=0;i<SPECS.length;i++) if(SPECS[i].id===id) return SPECS[i]; return null }
 /* ================= بناء القوالب ================= */
 function pushClip(c){
  c.id=S.uid++; c.trIn=c.trIn||'none'; c.trOut=c.trOut||'none'; c.trD=c.trD||.5; c.filt=c.filt||'none'; c.p=c.p||{};
  S.clips.push(c); return c;
 }
 function textP(tx,L){
  /* الوزن بيتحفظ على الكليب (p.weight) عشان المفتش يقراه والمستخدم يغيّره من الرفيع للعريض.
     الخطوط حقيقية: Cairo Black variable (200–900) وTajawal 400/700/900 — مش bold مصطنع. */
  var p={x:tx.x/L.w,y:tx.y/L.h,size:Math.round(tx.size*(L.w/L.refW)),col:tx.col,font:tx.font,
         weight:(tx.weight||900),sh:0,shc:'transparent',shb:0};
  if(tx.al)p.al=tx.al;
  if(tx.cw)p.cw=tx.cw;
  if(tx.pill)p.pill=tx.pill;
  if(tx.stroke)p.stroke=tx.stroke;
  if(tx.karaoke){ p.karaoke=1; p.kcol='#FFD84D' }
  return p;
 }
 function slotP(L){
  return {fit:'cover',cl:L.slot.x/L.w,cr:1-(L.slot.x+L.slot.w)/L.w,
          ct:L.slot.y/L.h,cb:1-(L.slot.y+L.slot.h)/L.h,rad:L.slot.rad||0,vol:1};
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
  var size=spec.wideOnly?sizeOf('w'):(spec.verticalOnly?sizeOf('v'):sizeOf(CUR));
  var sp={id:spec.id,w:size.w,h:size.h,dur:spec.dur};
  resetProject(sp);
  var L=fixWide(spec,wideTune(spec,layFor(size.w,size.h),size.w,size.h),size.w,size.h);
  /* نفس حساب المحرر قبل بناء الكليبات، وإلا الكليبات بتاخد قيم قبل ما الكارت يتحدد */
  try{ if(L.wide) applyFit(spec,L) }catch(e){}
  var tr=makeLayers();
  pushClip({type:'code',kind:'gmtpl:'+spec.id,track:tr.bg,start:0,dur:S.dur,p:{role:'bg'}});
  var v=pushClip({type:'media',track:tr.video,start:0,dur:S.dur,name:'فيديو القالب',slot:1,tplId:spec.id,
                  el:slotPlaceholder(spec,size.w,size.h),p:slotP(L)});
  try{ if(spec.kf)v.kf=spec.kf(S.dur) }catch(e){}
  setDefaultText(spec,L);
  textsFor(spec,L).forEach(function(tx){
   var lines=(tx.lines&&tx.lines.length>1)?tx.lines:[tx.text];
   var lh=Math.round(txStep(tx.text,tx.size||60,tx.font,tx.weight,tx.maxW||Math.round(size.w*0.86))), y0=tx.y-Math.round((lines.length-1)*lh/2);
   lines.forEach(function(ln,i){
    var one=Object.assign({},tx,{text:ln,y:y0+i*lh,lines:null});
    /* المحرك بيكشف كلمة الكاراوكي لما وقتها يجي، فالسطر بيبان ناقص لحد آخر الكليب.
       عشان السطر يبقى كامل من أول فريم: نسخة ثابتة (نفس اللون والموضع) تحتها،
       ونسخة الكاراوكي فوقها بتلوّن اللي اتغنى. */
    if(tx.cap&&tx.karaoke){
     var base=pushClip({type:'text',track:tr.text,start:0,dur:S.dur,text:ln,p:textP(Object.assign({},one,{karaoke:false}),L)});
     base.cap=true; base.karaokeBase=1;
    }
    var c=pushClip({type:'text',track:tr.text,start:0,dur:S.dur,text:ln,p:textP(one,L)});
    /* الكلمات بتوقيتاتها بتخلي المحرك يكشف النص كلمة كلمة. التوقيتات دي للكاراوكي بس؛
       كابشن عادي لازم يظهر كامل من أول فريم. */
    if(tx.cap){ c.cap=true; if(tx.karaoke){ try{ c.words=capWords(ln,S.dur) }catch(e){ c.words=[] } c.p.cm='line' } }
   });
  });
  /* ---- نبضات: عنوان + pill لكل نبضة بدل عنوان واحد طول الحلقة ---- */
  if(spec.beats&&spec.beats.length){
   try{
    var txsB=textsFor(spec,L), txT=null, txG=null;
    txsB.forEach(function(t){ if(t.key==='title')txT=t; if(t.key==='tag')txG=t });
    (S.clips||[]).slice().forEach(function(c){
     if(c&&c.type==='text'&&(String(c.text)===String(spec.sample.title)||String(c.text)===String(spec.sample.tag))){
      var ii=S.clips.indexOf(c); if(ii>=0)S.clips.splice(ii,1);
     }
    });
    var nB=spec.beats.length, bd=Math.max(1.2,+(spec.beatDur||(S.dur/Math.max(1,nB))));
    spec.beats.forEach(function(b,bi){
     var st=+(bi*bd).toFixed(3); if(st>=S.dur)return;
     var du=+Math.min(bd,S.dur-st).toFixed(3);
     if(txG&&b.pill){ try{ pushClip({type:'text',track:tr.text,start:st,dur:du,text:b.pill,p:textP(Object.assign({},txG,{text:b.pill}),L)}) }catch(e){} }
     if(txT&&b.t){
      try{
       var cb=pushClip({type:'text',track:tr.text,start:st,dur:du,text:b.t,p:textP(Object.assign({},txT,{text:b.t}),L)});
       cb.kf={sc:[[0,0.94,'ease'],[0.28,1,'ease']]};
      }catch(e){}
     }
    });
   }catch(e){ try{ window.__beatErr=String(e&&e.message||e) }catch(_e){} }
  }

  pushClip({type:'code',kind:'gmtpl:'+spec.id,track:tr.top,start:0,dur:S.dur,p:{role:'top'}});
  /* الأوترو الموحّد: كليب واحد بيرسم ورق السلسلة + دايرة الحبر + الاسم حرف حرف،
     ومعاه تسجيل قلم حقيقي (Public domain) على مسار الصوت. */
  var bodyDur=S.dur;
  pushClip({type:'code',kind:'gmtpl-outro:'+spec.id,track:tr.top,start:bodyDur,dur:OUTRO_DUR,p:{role:'outro',followEnd:1}});
  var auT=(S.tracks||[]).filter(function(t){return t.k==='audio'})[0];
  if(auT)pushClip({type:'audio',track:auT.id,start:bodyDur,dur:OUTRO_DUR,name:'قلم على ورق',src:PEN_SRC,n:['pen-writing-paper.ogg'],'in':0,vol:.5,mute:false,fadeIn:0,fadeOut:0,p:{followEnd:1}});
  S.dur=bodyDur+OUTRO_DUR;
  finishBuild('القالب اتحمّل: '+spec.name+' · '+size.w+'×'+size.h+' — بدّل الفيديو من «استبدال ميديا القالب»');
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
  var v=pushClip({type:'media',track:tr.id,start:0,dur:Math.max(10,S.dur||12),name:'فيديو القالب',slot:1,tplId:'dub',el:slotPlaceholder(spec,1080,1920),p:slotP(layFor(1080,1920))});
  orderDubLayers();
  return v;
 }
 /* ترتيب طبقات الدوبلاج بشكل ثابت: النصوص فوق، بعدها القصاصة، بعدها الفيديو،
    بعدها صورة الإطار (اللي فيها الخط الأخضر والظل والانعكاس)، وفي الآخر الخلفية.
    كده القصاصة واللوجو وشريط الحلقة مش بيتغطّوا مهما كان اللي اتبني قبلهم. */
 try{ window.__orderDubLayers=orderDubLayers }catch(e){}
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
  /* كابشن الدوبلاج بيترسم جوّه القصاصة (كليب dubframe): القصاصة بتكبر مع السطور
     والنص بيتلفّ. الكليب النصي المكرر بيتخفي عشان ميبقاش فيه نسختين. */
  try{
   for(var di=0;di<S.clips.length;di++){
    var dc=S.clips[di];
    if(dc&&dc.type==='text'&&dc.name==='كابشن القصاصة'){ dc.p=dc.p||{}; dc.p.op=0 }
   }
  }catch(e){}
  /* ستايل النص الجديد في الدوبلاج: نفس قصاصة الحلقة (Tajawal عريض على ورق كريمي) */
  setDefaultText(DUB,layFor(DUB.w,DUB.h));
  if(DEFTEXT){ DEFTEXT.font='Tajawal'; DEFTEXT.weight=700; DEFTEXT.col='#261A0C' }
  finishBuild('القالب اتحمّل: دوبلاج كوميدى — بدّل الفيديو من «استبدال ميديا القالب»');
 }
 function load(id){
  try{
   var spec=byId(id);
   if(!spec)return;
   if(id==='dub'){
    if(CUR!=='v'){ toastIt('قالب الدوبلاج ريلز 1080×1920 بس — رجّعت المقاس الرأسي') ; setSize('v',true) }
    buildDub();
   } else buildSeries(spec);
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
   if(c&&c.p&&c.p.followEnd){ try{ syncOutro() }catch(e){} }
   if(c&&typeof c.kind==='string'&&c.kind.indexOf('gmtpl-outro:')===0){
    var osp=byId(c.kind.slice(12));
    if(osp){ ctx.save(); try{ outroPaint(ctx,lt,w,h,osp) }catch(e){} ctx.restore(); return }
   }
   if(c&&typeof c.kind==='string'&&c.kind.indexOf('gmtpl:')===0){
    var spec=byId(c.kind.slice(6));
    if(spec){
     ctx.save();
     try{
      /* الرسم لازم يستخدم نفس توزيع البناء (wideTune) — قبل كده كان بيرسم على
         layFor الخام، فأي قالب بيعمل توزيع خاص (الأغاني/الوثائقيات) كان
         الإطار بيتحسب على مقاس والكليبات على مقاس تاني. */
      var L=layFor(w,h);
      try{ L=wideTune(spec,L,w,h) }catch(e){}
      try{ applyFit(spec,L) }catch(e){}
      if(c.p&&c.p.role==='top') spec.paintTop.call(spec,ctx,lt,w,h,L);
      else spec.paintBg.call(spec,ctx,lt,w,h,L);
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
    else{ miss++; if(o.slot){ var sp=(o.tplId&&byId(o.tplId))||DUB; o.el=slotPlaceholder(sp,tpl.w||1080,tpl.h||1920) } }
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
 function pvDims(sz){ var W=200, H=Math.round(W*sz.h/sz.w); if(H>320){ H=320; W=Math.round(H*sz.w/sz.h) } return {w:W,h:H} }
 /* اختيار مقاس القوالب: بيتطبق على المعاينات وعلى التحميل */
 function setSize(id,silent){
  CUR=id;
  var sz=sizeOf(id);
  live.forEach(function(it){
   if(!it.spec||it.spec.verticalOnly)return;
   var dm=pvDims(sz);
   it.cv.width=dm.w; it.cv.height=dm.h;
   it.cv.style.aspectRatio=sz.w+'/'+sz.h;
  });
  var bar=document.getElementById('gmtplSizes');
  if(bar){
   Array.prototype.forEach.call(bar.querySelectorAll('button'),function(b){
    var on=b.dataset.s===CUR;
    b.style.background=on?'#2f6df6':'#1c2027';
    b.style.borderColor=on?'#2f6df6':'#2a2f38';
    b.style.color=on?'#fff':'#cfd3da';
   });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.gmcap'),function(el){
   var card=el.closest('[data-tpl]'); var sp=card&&byId(card.dataset.tpl);
   if(sp) el.textContent=(sp.verticalOnly?sizeOf('v'):sz).w+'×'+(sp.verticalOnly?sizeOf('v'):sz).h+' · '+tplDur(sp)+'ث';
  });
  drawAll();
  if(!silent)toastIt('مقاس القوالب: '+sz.label+' ('+sz.w+'×'+sz.h+')');
 }
 function sizeBar(){
  var d=document.createElement('div'); d.id='gmtplSizes';
  d.style.cssText='grid-column:1/-1;display:flex;gap:4px;align-items:center;flex-wrap:wrap;padding:2px 0 4px';
  var lab=document.createElement('span'); lab.textContent='المقاس';
  lab.style.cssText='font:800 10.5px Cairo,sans-serif;color:#8b90a0;margin-inline-end:2px';
  d.appendChild(lab);
  SIZES.forEach(function(sz){
   var b=document.createElement('button'); b.type='button'; b.dataset.s=sz.id; b.textContent=sz.short;
   b.title=sz.label+' — '+sz.w+'×'+sz.h;
   b.style.cssText='width:auto!important;flex:0 0 auto;padding:4px 8px;border-radius:8px;border:1px solid #2a2f38;background:#1c2027;color:#cfd3da;font:800 10px Cairo,sans-serif;cursor:pointer';
   if(sz.id===CUR){ b.style.background='#2f6df6'; b.style.borderColor='#2f6df6'; b.style.color='#fff' }
   b.onclick=function(e){ e.stopPropagation(); setSize(sz.id) };
   d.appendChild(b);
  });
  return d;
 }
 function cardFor(spec){
  var d=document.createElement('div');
  d.id='gmtplCard-'+spec.id; d.dataset.fav='1'; d.dataset.tpl=spec.id;
  if(spec.id==='dub'){ d.id='gmDubCard'; d.dataset.v='2' }
  d.style.cssText='position:relative;padding:0;text-align:center;background:#12151c;border:1px solid #2a2f38;border-radius:10px;overflow:hidden;cursor:pointer';
  d.onmouseenter=function(){ d.style.borderColor='#4f8cff' };
  d.onmouseleave=function(){ d.style.borderColor='#2a2f38' };
  d.title=spec.name+' — '+spec.desc+'\nدوس لتحميل القالب على المشروع';
  var sz=spec.verticalOnly?sizeOf('v'):(spec.wideOnly?sizeOf('w'):sizeOf(CUR));
  var dm=pvDims(sz);
  var cv=document.createElement('canvas'); cv.width=dm.w; cv.height=dm.h;
  cv.style.cssText='width:100%!important;height:auto!important;aspect-ratio:'+sz.w+'/'+sz.h+'!important;display:block;background:#0b0e14;object-fit:fill';
  d.appendChild(cv);
  var cap=document.createElement('div');
  cap.style.cssText='padding:3px 4px 4px;text-align:center';
  cap.innerHTML='<div style="font:800 10px/1.35 Cairo,sans-serif;color:#e6e8ee;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+spec.name+'</div>'+
   '<div class="gmcap" style="font:700 8.5px/1.3 Cairo,sans-serif;color:#6b7280">'+sz.w+'×'+sz.h+' · '+(spec.dur||12)+'ث</div>';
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
   '<div style="margin-top:10px;color:#6b7280;font-size:11px">'+spec.w+'×'+spec.h+' · '+tplDur(spec)+'ث'+(spec.tag?(' · '+spec.tag):'')+'</div>';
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
    if(c.slot&&!c.el){ var sp=byId(c.tplId||'dub')||DUB; c.el=slotPlaceholder(sp,S.w||1080,S.h||1920); changed=true }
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
   /* الصندوق ده كان ٦٤٥ بكسل فوق الشبكة، فأول بلاطة في تاب القوالب كانت بتقع على
      y=733 — يعني المستخدم بيفتح «قوالب» ومايشوفش ولا قالب. بقى سطر واحد مقفول،
      وبيفتح جوه التدفق (بيزق البلاطات لتحت، مش بيغطيها) زي قائمة فئات الخامات. */
   box.style.cssText='grid-column:1/-1;display:block;padding:6px;text-align:right;background:#0f1218;border:1px solid #ffffff1a;border-radius:12px;overflow:visible';
   var hd=document.createElement('button');
   hd.type='button'; hd.id='gmtplTog';
   hd.style.cssText='width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;background:#151a23;border:1px solid #ffffff1f;border-radius:9px;padding:6px 8px;font:800 11.5px Cairo,sans-serif;color:#cfd3da;cursor:pointer';
   hd.setAttribute('aria-expanded','false');
   box.appendChild(hd);
   var body=document.createElement('div');
   body.id='gmtplBody';
   body.style.cssText='display:none;grid-template-columns:1fr 1fr;gap:5px;margin-top:6px';
   box.appendChild(body);
   body.appendChild(sizeBar());
   SPECS.forEach(function(spec){ body.appendChild(cardFor(spec)) });
   var tb=toolbar(); tb.style.gridColumn='1/-1'; body.appendChild(tb);
   var mine=document.createElement('div'); mine.id='gmtplMine';
   mine.style.cssText='grid-column:1/-1;display:flex;flex-direction:column;gap:0';
   body.appendChild(mine);
   var open=!!(window.GMTPL_OPEN);
   function setOpen(v){
    open=!!v; window.GMTPL_OPEN=open;
    body.style.display=open?'grid':'none';
    hd.setAttribute('aria-expanded',open?'true':'false');
    hd.innerHTML='<span>قوالب افتكاسات</span><span>'+(open?'\u25B4':'\u25BE')+' '+SPECS.length+' قالب</span>';
    if(open){ try{ drawAll() }catch(e){} try{ renderMine() }catch(e){} }
   }
   hd.onclick=function(e){ e.preventDefault(); e.stopPropagation(); setOpen(!open) };
   setOpen(open);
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
  try{ installTextStyleHook(); setInterval(installTextStyleHook,3000) }catch(e){}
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
  dialog:{ save:saveDialog, replace:replaceDialog }, setSize:setSize, sizes:SIZES, cur:function(){return CUR}, preview:function(id,cv){ var s=byId(id); if(s&&cv)s.preview(cv.getContext('2d'),1.5,cv.width,cv.height) },
  defaultText:null, defText:function(){return DEFTEXT}, setLH:function(v){ try{ if(+v>0){ window.GM_LH=+v; FIT={} } }catch(e){} }, outroGeom:outroGeom, layoutFor:function(id){ try{ var sp=byId(id); if(!sp)return null; var L=fixWide(sp,wideTune(sp,layFor(S.w,S.h),S.w,S.h),S.w,S.h); applyFit(sp,L); return {slot:L.slot,card:L.card,capY:L.capY,logoY:L.logoY,seriesY:L.seriesY,ts:L.ts,titleY:L.titleY,srcY:L.srcY,wide:L.wide} }catch(e){ return null } }, _dbg:{wrap:wrapMeasure,block:blockMetrics,fit:fitOf,lay:layFor,ink:inkOff,lh:lhNow,texts:function(id){var sp=byId(id||(CUR&&CUR.id));if(!sp)return null;var L=fixWide(sp,wideTune(sp,layFor(S.w,S.h),S.w,S.h),S.w,S.h);return {list:textsFor(sp,L),titleY:L.titleY,tagY:L.tagY,ts:L.ts,wide:L.wide,textW:L.textW,colBottom:L.colBottom}}}, outroDur:function(){return OUTRO_DUR}, inkOff:inkOff, inkStats:function(){return {calls:INKSTAT.n, hits:INKSTAT.hit, keys:Object.keys(INKCACHE).length}}, inkReset:function(){ INKCACHE={}; INKSTAT.n=0; INKSTAT.hit=0 }
 };
 try{ setTimeout(mount,1200) }catch(e){}
})();
