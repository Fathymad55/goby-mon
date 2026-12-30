/* ==========================================================
   st-styles40.js — مكتبة ٤٠ ستايل مونتاج (نسخة البيانات)
   كل ستايل = تركيبة من: ورق × كاميرا × ظهور نص × خط × بالِت.
   مفيش ستايلين بنفس التركيبة، والفرق لازم يبان في لقطة واحدة.
   الملف لسه مش موصول بـTOOLMAN — بيتحمّل للتجربة ويتراجع قبل التركيب.
   ========================================================== */
(function(){
 if(window.STYLES40) return;

 var P={
  navy:{bg:['#0F1F36','#10284A'],ink:'#FFFFFF',acc:'#EEAD86',paper:'#FFFFFF',badge:'#CA2142',dim:'#9FB0C6'},
  cream:{bg:['#EFE7D8','#E3D9C6'],ink:'#2B2B2B',acc:'#C62828',paper:'#FFFDF6',badge:'#2E7D32',dim:'#6A6A6A'},
  gold:{bg:['#DEA645','#C8901F'],ink:'#2F2D2B',acc:'#1E4A5A',paper:'#FBF3DF',badge:'#1E4A5A',dim:'#5B4A22'},
  dark:{bg:['#0B0709','#050103'],ink:'#FFFFFF',acc:'#ECC783',paper:'#241A1F',badge:'#C0392B',dim:'#B9AEA6'},
  steel:{bg:['#343A44','#22262D'],ink:'#FFFFFF',acc:'#4C7FD1',paper:'#E9EDF2',badge:'#2F6BD8',dim:'#BFC6D2'},
  mint:{bg:['#E8F5EC','#CFE9D8'],ink:'#0E3B2A',acc:'#2E9E5B',paper:'#FFFFFF',badge:'#C62828',dim:'#3D5A4C'},
  whatif:{bg:['#3A1F2B','#160B11'],ink:'#DFEDFF',acc:'#FFD84D',paper:'#5A3040',badge:'#FFD84D',dim:'#9A8A94'},
  facts:{bg:['#F0EADC','#E2D9C4'],ink:'#292823',acc:'#C84630',paper:'#FAF3E6',badge:'#C84630',dim:'#6B6459'},
  songs:{bg:['#F8F7F2','#EDE9FF'],ink:'#7357D8',acc:'#FFD84D',paper:'#FFFFFF',badge:'#5B44AD',dim:'#5B44AD'},
  doc:{bg:['#F3E9D2','#E4D6B8'],ink:'#292823',acc:'#2F6E6D',paper:'#FBF6E9',badge:'#C84630',dim:'#5F6B68'},
  noir:{bg:['#101010','#000000'],ink:'#F5F5F5',acc:'#D4AF37',paper:'#262626',badge:'#D4AF37',dim:'#9A9A9A'},
  sky:{bg:['#DFEDFF','#C3DCF7'],ink:'#0B2B4A',acc:'#0B84C4',paper:'#FFFFFF',badge:'#0B84C4',dim:'#3B5C7A'}
 };
 var F={cairo:'"Cairo Black","Cairo",sans-serif',cairo2:'"Cairo",sans-serif',
  almarai:'"Almarai",sans-serif',tajawal:'"Tajawal",sans-serif',lalezar:'"Lalezar",cursive',
  kufi:'"Reem Kufi",sans-serif',amiri:'"Amiri",serif',naskh:'"Noto Naskh Arabic",serif',
  hala:'"VIPHala",sans-serif'};
 var SAFE=0.075;

 function rr(x,a,b,w,h,r){r=Math.max(0,Math.min(r||0,Math.min(w,h)/2));
  x.beginPath();
  if(x.roundRect){x.roundRect(a,b,w,h,r);return}
  x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()}
 var ez=function(t){t=t<0?0:t>1?1:t;return 1-Math.pow(1-t,3)};
 var cl=function(t,a,b){return Math.max(0,Math.min(1,(t-a)/(b-a||1)))};
 function inkW(x,s){var m=x.measureText(s);return Math.max(m.width||0,Math.abs(m.actualBoundingBoxLeft||0)+Math.abs(m.actualBoundingBoxRight||0))}
 function wrap(x,txt,maxW){var out=[],line='';String(txt==null?'':txt).split(/\s+/).filter(Boolean).forEach(function(w){
  var t=line?line+' '+w:w; if(inkW(x,t)>maxW&&line){out.push(line);line=w}else line=t});
  if(line)out.push(line);return out}
 function fit(x,txt,maxW,maxLines,size,weight,fam){
  var s=size,lim=Math.max(2,maxW-Math.max(3,maxW*0.008));
  for(var i=0;i<50;i++){
   x.font=weight+' '+Math.round(s)+'px '+fam;
   var lines=wrap(x,txt,lim),widest=lines.reduce(function(m,l){return Math.max(m,inkW(x,l))},0);
   if(lines.length<=maxLines&&widest<=lim)return {size:Math.round(s),lines:lines};
   s*=0.94; if(s<14)break;
  }
  x.font=weight+' '+Math.round(s)+'px '+fam;
  return {size:Math.round(s),lines:wrap(x,txt,lim)};
 }
 function rnd(seed){var s=seed||7;return function(){s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff}}

 /* ---------- الكاميرا: تحويل على المشهد كله ---------- */
 function cam(x,cam,u,W,H){
  var k=1,dx=0,dy=0,rot=0;
  if(cam==='push')k=1+0.07*u;
  else if(cam==='pull')k=1.08-0.08*u;
  else if(cam==='panUp')dy=-H*0.035*u,k=1.04;
  else if(cam==='panDown')dy=H*0.035*u,k=1.04;
  else if(cam==='driftL')dx=-W*0.03*u,k=1.05;
  else if(cam==='driftR')dx=W*0.03*u,k=1.05;
  else if(cam==='tilt'){rot=-0.012+0.024*u;k=1.06}
  else if(cam==='breath')k=1+0.03*Math.sin(u*Math.PI);
  x.translate(W/2+dx,H/2+dy);x.rotate(rot);x.scale(k,k);x.translate(-W/2,-H/2);
 }
 window.STYLES40_CORE={P:P,F:F,rr:rr,ez:ez,cl:cl,inkW:inkW,wrap:wrap,fit:fit,rnd:rnd,cam:cam,SAFE:SAFE};
})();
/* ============ الورق: بيرسم الشكل ويرجّع مساحة النص جواه ============ */
(function(){
 var C=window.STYLES40_CORE,rr=C.rr,rnd=C.rnd;
 function lum(h){h=String(h||'');var m=h.match(/^#([0-9a-f]{6})$/i);if(!m)return .5;var n=parseInt(m[1],16);return (0.2126*((n>>16&255)/255)+0.7152*((n>>8&255)/255)+0.0722*((n&255)/255))}
 function paper(x,kind,a,b,w,h,pal,seed){
  var k=w/1080,R=rnd(seed||9);
  /* ورق غامق على خلفية غامقة مش بيتشاف: بنفتّح لون الورق لحد ما يبان */
  if(lum(pal.paper)<0.22) pal=Object.assign({},pal,{paper:'#3A3A3A'});
  x.save();
  function shadow(blur,oy,al){x.shadowColor='rgba(0,0,0,'+(al||0.35)+')';x.shadowBlur=blur*k;x.shadowOffsetY=oy*k}
  if(kind==='none'){x.restore();return {x:a,y:b,w:w,h:h}}
  if(kind==='torn'){
   shadow(16,10,.42);x.fillStyle=pal.paper;x.beginPath();x.moveTo(a,b);
   var px=a;while(px<a+w){var st=(26+R()*22)*k,nx=Math.min(a+w,px+st);x.lineTo(nx,b+(R()*8-4)*k);px=nx}
   var py=b;while(py<b+h){var s2=(26+R()*22)*k,ny=Math.min(b+h,py+s2);x.lineTo(a+w+(R()*8-4)*k,ny);py=ny}
   px=a+w;while(px>a){var s3=(26+R()*22)*k,nx2=Math.max(a,px-s3);x.lineTo(nx2,b+h+(R()*8-4)*k);px=nx2}
   py=b+h;while(py>b){var s4=(26+R()*22)*k,ny2=Math.max(b,py-s4);x.lineTo(a+(R()*8-4)*k,ny2);py=ny2}
   x.closePath();x.fill();x.restore();
   return {x:a+w*0.06,y:b+h*0.10,w:w*0.88,h:h*0.80};
  }
  if(kind==='polaroid'){
   var pad=w*0.05,bar=h*0.20;
   shadow(20,12,.30);x.fillStyle='#fff';rr(x,a,b,w,h,6*k);x.fill();
   x.fillStyle=pal.paper;x.fillRect(a+pad,b+pad,w-2*pad,h-2*pad-bar);
   x.restore();
   return {x:a+pad*2,y:b+pad*1.4,w:w-pad*4,h:h-2*pad-bar*1.2};
  }
  if(kind==='kraft'){
   shadow(14,8,.35);x.fillStyle='#C9B08A';x.fillRect(a,b,w,h);
   x.globalAlpha=.10;x.fillStyle='#6b5232';for(var i=0;i<w;i+=18*k)for(var j=0;j<h;j+=18*k)x.fillRect(a+i,b+j,2*k,2*k);
   x.globalAlpha=1;x.restore();
   return {x:a+w*0.07,y:b+h*0.09,w:w*0.86,h:h*0.82};
  }
  if(kind==='glass'){
   shadow(24,14,.30);x.fillStyle='rgba(255,255,255,.16)';rr(x,a,b,w,h,26*k);x.fill();
   x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=2*k;rr(x,a,b,w,h,26*k);x.stroke();
   var g=x.createLinearGradient(a,b,a+w,b+h);g.addColorStop(0,'rgba(255,255,255,.35)');g.addColorStop(.5,'rgba(255,255,255,0)');
   x.fillStyle=g;rr(x,a,b,w,h,26*k);x.fill();x.restore();
   return {x:a+w*0.08,y:b+h*0.12,w:w*0.84,h:h*0.76};
  }
  if(kind==='strip'){
   shadow(12,6,.35);x.fillStyle=pal.paper;x.fillRect(a,b,w,h);
   x.fillStyle=pal.badge;x.fillRect(a+w-w*0.02,b,w*0.02,h);
   x.restore();
   return {x:a+w*0.05,y:b+h*0.12,w:w*0.88,h:h*0.76};
  }
  if(kind==='sheet'){
   shadow(10,6,.28);x.fillStyle=pal.paper;x.fillRect(a,b,w,h);
   x.strokeStyle='rgba(0,0,0,.06)';x.lineWidth=1.5*k;
   for(var ly=b+h*0.18;ly<b+h;ly+=h*0.10){x.beginPath();x.moveTo(a+w*0.06,ly);x.lineTo(a+w*0.94,ly);x.stroke()}
   x.restore();
   return {x:a+w*0.09,y:b+h*0.06,w:w*0.82,h:h*0.88};
  }
  if(kind==='tape'){
   shadow(10,8,.30);x.fillStyle=pal.paper;x.fillRect(a,b+h*0.06,w,h*0.94);
   x.fillStyle='rgba(255,255,255,.55)';x.save();x.translate(a+w*0.5,b+h*0.02);x.rotate(-0.05);x.fillRect(-w*0.16,-h*0.03,w*0.32,h*0.07);x.restore();
   x.restore();
   return {x:a+w*0.08,y:b+h*0.14,w:w*0.84,h:h*0.78};
  }
  if(kind==='tag'){
   shadow(14,8,.35);x.fillStyle=pal.paper;x.beginPath();
   x.moveTo(a+w*0.10,b);x.lineTo(a+w,b);x.lineTo(a+w,b+h);x.lineTo(a+w*0.10,b+h);x.lineTo(a,b+h/2);x.closePath();x.fill();
   x.fillStyle=pal.badge;x.beginPath();x.arc(a+w*0.13,b+h/2,h*0.05,0,7);x.fill();
   x.restore();
   return {x:a+w*0.20,y:b+h*0.12,w:w*0.74,h:h*0.76};
  }
  if(kind==='card'){
   shadow(26,16,.38);x.fillStyle=pal.paper;rr(x,a,b,w,h,34*k);x.fill();
   x.strokeStyle=pal.acc;x.lineWidth=4*k;rr(x,a+10*k,b+10*k,w-20*k,h-20*k,28*k);x.stroke();
   x.restore();
   return {x:a+w*0.10,y:b+h*0.13,w:w*0.80,h:h*0.74};
  }
  if(kind==='poster'){
   shadow(20,12,.40);x.fillStyle=pal.paper;x.fillRect(a,b,w,h);
   x.fillStyle=pal.badge;x.fillRect(a,b,w,h*0.10);x.fillRect(a,b+h*0.90,w,h*0.10);
   x.restore();
   return {x:a+w*0.08,y:b+h*0.15,w:w*0.84,h:h*0.70};
  }
  if(kind==='film'){
   shadow(16,10,.40);x.fillStyle='#111';x.fillRect(a,b,w,h);
   x.fillStyle=pal.paper;x.fillRect(a+w*0.08,b,w*0.84,h);
   x.fillStyle='#111';
   for(var fy=b+h*0.04;fy<b+h*0.96;fy+=h*0.10){x.fillRect(a+w*0.015,fy,w*0.045,h*0.05);x.fillRect(a+w*0.94,fy,w*0.045,h*0.05)}
   x.restore();
   return {x:a+w*0.13,y:b+h*0.10,w:w*0.74,h:h*0.80};
  }
  if(kind==='notebook'){
   shadow(12,8,.30);x.fillStyle=pal.paper;x.fillRect(a,b,w,h);
   x.strokeStyle='rgba(0,0,0,.10)';x.lineWidth=2*k;
   for(var ny=b+h*0.15;ny<b+h;ny+=h*0.09){x.beginPath();x.moveTo(a+w*0.12,ny);x.lineTo(a+w,ny);x.stroke()}
   x.fillStyle=pal.badge;x.fillRect(a,b,w*0.035,h);
   x.restore();
   return {x:a+w*0.16,y:b+h*0.07,w:w*0.76,h:h*0.86};
  }
  if(kind==='stamp'){
   shadow(8,5,.25);x.fillStyle=pal.paper;x.beginPath();
   x.moveTo(a,b);x.lineTo(a+w*0.94,b);x.lineTo(a+w,b+h*0.12);x.lineTo(a+w*0.94,b+h);x.lineTo(a,b+h);x.lineTo(a+w*0.06,b+h*0.5);x.closePath();x.fill();
   x.strokeStyle=pal.acc;x.lineWidth=5*k;x.setLineDash([14*k,10*k]);x.stroke();x.setLineDash([]);
   x.restore();
   return {x:a+w*0.12,y:b+h*0.12,w:w*0.74,h:h*0.76};
  }
  if(kind==='bubble'){
   shadow(18,10,.32);x.fillStyle=pal.paper;rr(x,a,b,w,h*0.86,40*k);x.fill();
   x.beginPath();x.moveTo(a+w*0.28,b+h*0.85);x.lineTo(a+w*0.34,b+h);x.lineTo(a+w*0.46,b+h*0.85);x.closePath();x.fill();
   x.restore();
   return {x:a+w*0.10,y:b+h*0.10,w:w*0.80,h:h*0.64};
  }
  if(kind==='ribbon'){
   shadow(12,8,.30);x.fillStyle=pal.paper;x.fillRect(a+w*0.04,b,w*0.92,h);
   x.fillStyle=pal.badge;
   x.beginPath();x.moveTo(a,b+h*0.5);x.lineTo(a+w*0.10,b);x.lineTo(a+w*0.10,b+h);x.closePath();x.fill();
   x.beginPath();x.moveTo(a+w,b+h*0.5);x.lineTo(a+w*0.90,b);x.lineTo(a+w*0.90,b+h);x.closePath();x.fill();
   x.restore();
   return {x:a+w*0.15,y:b+h*0.12,w:w*0.70,h:h*0.76};
  }
  /* cut: كارت بحواف مقصوصة */
  shadow(16,10,.34);x.fillStyle=pal.paper;x.beginPath();
  var c=w*0.06;
  x.moveTo(a+c,b);x.lineTo(a+w-c,b);x.lineTo(a+w,b+c);x.lineTo(a+w,b+h-c);x.lineTo(a+w-c,b+h);x.lineTo(a+c,b+h);x.lineTo(a,b+h-c);x.lineTo(a,b+c);x.closePath();x.fill();
  x.restore();
  return {x:a+w*0.12,y:b+h*0.13,w:w*0.76,h:h*0.74};
 }
 window.STYLES40_CORE.paper=paper;
})();
/* ============ الرسم ============ */
(function(){
 var C=window.STYLES40_CORE,P=C.P,F=C.F,rr=C.rr,ez=C.ez,cl=C.cl,inkW=C.inkW,fit=C.fit;

 /* ٤٠ ستايل — كل واحد تركيبة مختلفة (ورق/كاميرا/ظهور/خط/بالِت) */
 var S=[
  {id:'n01',n:'كحلي Rèvai',        paper:'card',    pal:'navy',  font:'cairo',  cam:'push',    rev:'word', comp:'rule', oy:0.30, pwf:0.84},
  {id:'n02',n:'بولارويد المكتب',    paper:'polaroid',pal:'cream', font:'almarai',cam:'panUp',   rev:'line', comp:'stamp', oy:0.28, pwf:0.78},
  {id:'n03',n:'ذهبي تعليمي',        paper:'strip',   pal:'gold',  font:'cairo2', cam:'driftR',  rev:'type', comp:'num', oy:0.26, pwf:0.88},
  {id:'n04',n:'كرسي داكن',          paper:'glass',   pal:'dark',  font:'lalezar',cam:'breath',  rev:'mask', comp:'corner', oy:0.30, pwf:0.84},
  {id:'n05',n:'زجاج أزرق',          paper:'glass',   pal:'steel', font:'tajawal',cam:'pull',    rev:'slideUp', comp:'prog', oy:0.30, pwf:0.84},
  {id:'n06',n:'نعناعي مقارنة',      paper:'sheet',   pal:'mint',  font:'almarai',cam:'static',  rev:'word', comp:'icon', oy:0.28, pwf:0.84},
  {id:'n07',n:'قصاصة ورق',          paper:'torn',    pal:'facts', font:'cairo',  cam:'push',    rev:'line', comp:'dots', oy:0.30, pwf:0.84},
  {id:'n08',n:'شريط لاصق',          paper:'tape',    pal:'cream', font:'kufi',   cam:'tilt',    rev:'type', comp:'stamp', oy:0.30, pwf:0.84},
  {id:'n09',n:'فيلم سينما',         paper:'film',    pal:'noir',  font:'cairo2', cam:'panDown', rev:'mask', comp:'prog', oy:0.30, pwf:0.84},
  {id:'n10',n:'كرافت وثائقي',       paper:'kraft',   pal:'doc',   font:'naskh',  cam:'driftL',  rev:'slideUp', comp:'corner', oy:0.30, pwf:0.84},
  {id:'n11',n:'ماذا لو داكن',       paper:'card',    pal:'whatif',font:'cairo',  cam:'push',    rev:'word', comp:'num', oy:0.30, pwf:0.84},
  {id:'n12',n:'أغاني عاجي',         paper:'none',    pal:'songs', font:'lalezar',cam:'breath',  rev:'line', comp:'rule', oy:0.30, pwf:0.84},
  {id:'n13',n:'أزرق سماوي',         paper:'bubble',  pal:'sky',   font:'tajawal',cam:'pull',    rev:'type', comp:'dots', oy:0.34, pwf:0.76},
  {id:'n14',n:'تاج أحمر',           paper:'tag',     pal:'navy',  font:'cairo',  cam:'static',  rev:'mask', comp:'icon', oy:0.30, pwf:0.84},
  {id:'n15',n:'دفتر مسطر',          paper:'notebook',pal:'cream', font:'amiri',  cam:'panUp',   rev:'slideUp', comp:'prog', oy:0.30, pwf:0.84},
  {id:'n16',n:'بوستر مطبوع',        paper:'poster',  pal:'gold',  font:'kufi',   cam:'tilt',    rev:'word', comp:'corner', oy:0.32, pwf:0.74},
  {id:'n17',n:'ختم بريدي',          paper:'stamp',   pal:'facts', font:'naskh',  cam:'driftR',  rev:'line', comp:'dots', oy:0.30, pwf:0.84},
  {id:'n18',n:'شريط أحمر',          paper:'ribbon',  pal:'noir',  font:'cairo2', cam:'push',    rev:'type', comp:'num', oy:0.30, pwf:0.84},
  {id:'n19',n:'حواف مقصوصة',        paper:'cut',     pal:'steel', font:'almarai',cam:'pull',    rev:'mask', comp:'icon', oy:0.30, pwf:0.84},
  {id:'n20',n:'ورقة A4',            paper:'sheet',   pal:'cream', font:'naskh',  cam:'panDown', rev:'slideUp', comp:'corner', oy:0.34, pwf:0.86},
  {id:'n21',n:'جرافيت ناري',        paper:'strip',   pal:'dark',  font:'cairo',  cam:'driftL',  rev:'word', comp:'prog', oy:0.30, pwf:0.84},
  {id:'n22',n:'ليموني حاد',         paper:'tag',     pal:'mint',  font:'lalezar',cam:'tilt',    rev:'line', comp:'rule', oy:0.30, pwf:0.84},
  {id:'n23',n:'فيلم ذهبي',          paper:'film',    pal:'gold',  font:'kufi',   cam:'breath',  rev:'type', comp:'num', oy:0.22, pwf:0.80},
  {id:'n24',n:'وثائقي ورقي',        paper:'torn',    pal:'doc',   font:'amiri',  cam:'static',  rev:'mask', comp:'dots', oy:0.30, pwf:0.84},
  {id:'n25',n:'زجاج داكن',          paper:'glass',   pal:'whatif',font:'tajawal',cam:'push',    rev:'slideUp', comp:'prog', oy:0.30, pwf:0.84},
  {id:'n26',n:'كرافت أغاني',        paper:'kraft',   pal:'songs', font:'hala',   cam:'driftR',  rev:'word', comp:'stamp', oy:0.30, pwf:0.84},
  {id:'n27',n:'بولارويد سماوي',     paper:'polaroid',pal:'sky',   font:'almarai',cam:'panUp',   rev:'line', comp:'corner', oy:0.30, pwf:0.84},
  {id:'n28',n:'كارتينو',            paper:'card',    pal:'noir',  font:'kufi',   cam:'pull',    rev:'type', comp:'icon', oy:0.30, pwf:0.84},
  {id:'n29',n:'قصاصة كحلي',         paper:'torn',    pal:'navy',  font:'tajawal',cam:'tilt',    rev:'mask', comp:'dots', oy:0.30, pwf:0.84},
  {id:'n30',n:'دفتر ذهبي',          paper:'notebook',pal:'gold',  font:'cairo2', cam:'breath',  rev:'slideUp', comp:'prog', oy:0.34, pwf:0.68},
  {id:'n31',n:'ختم نعناعي',         paper:'stamp',   pal:'mint',  font:'cairo',  cam:'driftL',  rev:'word', comp:'rule', oy:0.24, pwf:0.88},
  {id:'n32',n:'بوستر أسود',         paper:'poster',  pal:'noir',  font:'lalezar',cam:'push',    rev:'line', comp:'corner', oy:0.30, pwf:0.84},
  {id:'n33',n:'شريط سينمائي',       paper:'ribbon',  pal:'facts', font:'amiri',  cam:'panDown', rev:'type', comp:'icon', oy:0.30, pwf:0.84},
  {id:'n34',n:'حواف مقصوصة فحمي',   paper:'cut',     pal:'dark',  font:'naskh',  cam:'static',  rev:'mask', comp:'num', oy:0.30, pwf:0.84},
  {id:'n35',n:'ورقة وثائقية',       paper:'sheet',   pal:'doc',   font:'cairo2', cam:'driftR',  rev:'slideUp', comp:'stamp', oy:0.24, pwf:0.70},
  {id:'n36',n:'فقاعة أزرق',         paper:'bubble',  pal:'steel', font:'kufi',   cam:'pull',    rev:'word', comp:'dots', oy:0.32, pwf:0.72},
  {id:'n37',n:'لاصق عاجي',          paper:'tape',    pal:'songs', font:'cairo',  cam:'breath',  rev:'line', comp:'corner', oy:0.30, pwf:0.84},
  {id:'n38',n:'بولارويد ماذا لو',   paper:'polaroid',pal:'whatif',font:'tajawal',cam:'driftL',  rev:'type', comp:'num', oy:0.30, pwf:0.84},
  {id:'n39',n:'كارتينو سماوي',      paper:'card',    pal:'sky',   font:'almarai',cam:'panUp',   rev:'mask', comp:'prog', oy:0.26, pwf:0.80},
  {id:'n40',n:'فيلم نعناعي',        paper:'film',    pal:'mint',  font:'amiri',  cam:'push',    rev:'slideUp'}
 ];
 var DEMO={title:'إزاي تختار تخصصك في ٣ خطوات',tag:'تمهيد سريع',sub:'اسأل نفسك، جرّب، واسأل حد شغال'};
 function byId(id){for(var i=0;i<S.length;i++)if(S[i].id===id)return S[i];return S[0]}
 /* عناصر التركيب: بيفرّق الستايلات من نظرة واحدة، مش بلون ولا خط */
 function comp(x,kind,pal,W,H,pa,pb,pw,ph,u,t,phase){
  var k=W/1080, col=pal.acc, ink=pal.ink;
  if(!kind)return;
  x.save();
  if(kind==='num'&&phase==='back'){
   x.globalAlpha=.16; x.fillStyle=col; x.textAlign='left'; x.textBaseline='top';
   x.font='900 '+Math.round(W*0.20)+'px '+F.cairo;
   x.fillText('01',pa-pw*0.02,pb-ph*0.42);
   x.globalAlpha=1;
  }else if(kind==='rule'&&phase==='back'){
   /* كان ملزوق في حرف الورق (14px) وطوله من قمة الورق، فكان بيتقص عند الكورنر
      المستدير ويبان كأرتيفاكت برتقالي طاير. بقى خط فاصل واضح بره الورق، متوسّط رأسيًا. */
   var rh=ph*(0.30+0.70*ez(u)), rw2=Math.max(4,8*k), rg=Math.max(20,36*k);
   x.fillStyle=col; x.fillRect(pa-rg-rw2,pb+(ph-rh)/2,rw2,rh);
  }else if(kind==='icon'&&phase==='back'){
   var r=W*0.055, cx=pa+pw*0.06, cy=pb-ph*0.06;
   x.fillStyle=col; x.beginPath(); x.arc(cx,cy,r,0,7); x.fill();
   x.fillStyle=pal.bg[1]; x.beginPath();
   x.moveTo(cx-r*0.28,cy-r*0.38); x.lineTo(cx-r*0.28,cy+r*0.38); x.lineTo(cx+r*0.44,cy); x.closePath(); x.fill();
  }else if(kind==='stamp'&&phase==='back'){
   x.globalAlpha=.55; x.save(); x.translate(pa+pw*0.80,pb-ph*0.05); x.rotate(-0.16);
   x.fillStyle=col; x.font='700 '+Math.round(W*0.030)+'px '+F.kufi; x.textAlign='center';
   x.fillText('افتكاسات',0,0); x.restore(); x.globalAlpha=1;
  }else if(kind==='film'&&phase==='back'){
   x.fillStyle=pal.badge;
   for(var i=0;i<pw;i+=W*0.055){ x.fillRect(pa+i,pb-ph*0.045,W*0.030,W*0.022); x.fillRect(pa+i,pb+ph+ph*0.023,W*0.030,W*0.022) }
  }else if(kind==='corner'&&phase==='front'){
   var L=W*0.045; x.strokeStyle=col; x.lineWidth=Math.max(2,5*k); x.lineCap='round';
   [[pa,pb],[pa+pw,pb],[pa,pb+ph],[pa+pw,pb+ph]].forEach(function(p){
    var sx=p[0]===pa?1:-1, sy=p[1]===pb?1:-1;
    x.beginPath(); x.moveTo(p[0]+sx*L,p[1]); x.lineTo(p[0],p[1]); x.lineTo(p[0],p[1]+sy*L); x.stroke();
   });
  }else if(kind==='prog'&&phase==='front'){
   var bw=pw*0.7, bx=pa+(pw-bw)/2, by=pb+ph+ph*0.14;
   x.fillStyle='rgba(255,255,255,.18)'; x.fillRect(bx,by,bw,6*k);
   x.fillStyle=col; x.fillRect(bx,by,bw*Math.min(1,u*1.05),6*k);
  }else if(kind==='dots'&&phase==='front'){
   var d=W*0.014, gap=W*0.038, y0=pb+ph+ph*0.13, x0=W/2-gap;
   for(var j=0;j<3;j++){ x.globalAlpha=j===0?1:.45; x.fillStyle=col; x.beginPath(); x.arc(x0+j*gap,y0,d,0,7); x.fill() }
   x.globalAlpha=1;
  }
  x.restore();
 }
 /* لون النص لازم يتقري على لون الورق: ورق فاتح = حبر غامق، ورق غامق = حبر فاتح */
 function lum(h){
  h=String(h||'');var m=h.match(/^#([0-9a-f]{6})$/i); if(!m)return 0.5;
  var n=parseInt(m[1],16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
  return 0.2126*r+0.7152*g+0.0722*b;
 }
 /* اتجاه النص يتبع أول حرف قوي فيه — زي dir="auto": عربي → RTL، لاتيني → LTR.
    الاتجاه الثابت rtl كان بيظبط العربي وبيكسر العنوان اللاتيني. */
 function dirOf(s){
  var t=String(s==null?'':s);
  for(var i=0;i<t.length;i++){
   var c=t.charCodeAt(i);
   if(c>=0x0590&&c<=0x08FF)return 'rtl';        /* عبري وعربي */
   if(c>=0xFB1D&&c<=0xFEFF)return 'rtl';        /* أشكال عرض عربية */
   if((c>=65&&c<=90)||(c>=97&&c<=122)||(c>=0xC0&&c<=0x24F))return 'ltr';
  }
  return 'rtl';
 }
 function inkFor(paperHex,inkHex){
  var Lp=lum(paperHex),Li=lum(inkHex);
  if(Lp>0.55) return Li>0.55?'#161616':inkHex;
  return Li<0.42?'#FFFFFF':inkHex;
 }

 /* كلمة-كلمة من اليمين للشمال */
 function rtlWords(x,line,cx,y,shown,ink,dim){
  var words=line.split(/\s+/).filter(Boolean),total=x.measureText(line).width;
  var sp=x.measureText(' ').width;
  /* السطر اللاتيني كان بيترسم من اليمين للشمال فكلماته بتطلع مقلوبة («test Eftekasat:»).
     الاتجاه بيتحدد من اتجاه الفقرة اللي اتحدد في render. */
  if(x.direction==='ltr'){
   var left=cx-total/2; x.textAlign='left';
   words.forEach(function(w,i){
    x.globalAlpha=i<shown?1:dim;
    x.fillStyle=ink;x.fillText(w,left,y);
    left+=(x.measureText(w).width+sp);
   });
   x.globalAlpha=1; return;
  }
  var right=cx+total/2;
  x.textAlign='right';
  words.forEach(function(w,i){
   x.globalAlpha=i<shown?1:dim;
   x.fillStyle=ink;x.fillText(w,right,y);
   right-=(x.measureText(w).width+sp);
  });
  x.globalAlpha=1;
 }
 function render(cv,p,t){
  var s=byId(p&&p.kind),pal=P[s.pal]||P.navy;
  var x=cv.getContext('2d'),W=cv.width,H=cv.height;
  var T=Math.max(1,p&&p.dur||6),u=Math.max(0,Math.min(1,t/T));
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,W,H);
  var g=x.createLinearGradient(0,0,W*.3,H);g.addColorStop(0,pal.bg[0]);g.addColorStop(1,pal.bg[1]);
  x.fillStyle=g;x.fillRect(0,0,W,H);
  x.save();C.cam(x,s.cam,u,W,H);
  var M=W*C.SAFE,IW=W-M*2;
  var pw=Math.min(IW,W*(s.pwf||0.84)),ph=H*(s.paper==='none'?0.30:0.34);
  var pa=(W-pw)/2,pb=H*(s.oy||0.30);
  comp(x,s.comp,pal,W,H,pa,pb,pw,ph,u,t,'back');
  var inner=C.paper(x,s.paper,pa,pb,pw,ph,pal,s.id.charCodeAt(1)+s.id.charCodeAt(2));
  comp(x,s.comp,pal,W,H,pa,pb,pw,ph,u,t,'front');
  var fam=F[s.font]||F.cairo;
  var inkC=inkFor(pal.paper,pal.ink);
  var ttl=String(p.title||DEMO.title);
  try{x.direction=dirOf(ttl)}catch(e){}
  var tf=fit(x,ttl,inner.w,3,W*0.082,900,fam);
  var lh=tf.size*1.28;
  var y0=inner.y+inner.h/2-(tf.lines.length-1)*lh/2;
  x.textBaseline='middle';
  /* الظهور */
  var total=tf.lines.reduce(function(n,l){return n+l.split(/\s+/).filter(Boolean).length},0);
  var shownW=Math.ceil(cl(u,.06,.55)*total),drawn=0;
  if(s.rev==='mask'){
   x.save();rr(x,inner.x-8,inner.y-8,(inner.w+16)*ez(cl(u,.05,.55)),inner.h+16,8);x.clip();
  }
  tf.lines.forEach(function(l,i){
   var yy=y0+i*lh;
   if(s.rev==='word'){var cnt=l.split(/\s+/).filter(Boolean).length,vis=Math.max(0,Math.min(cnt,shownW-drawn));rtlWords(x,l,inner.x+inner.w/2,yy,vis,inkC,.15);drawn+=cnt}
   else if(s.rev==='line'){var a=cl(u,.08+i*.10,.30+i*.10);x.globalAlpha=a;x.textAlign='center';x.fillStyle=inkC;x.fillText(l,inner.x+inner.w/2,yy+(1-a)*W*.02);x.globalAlpha=1}
   else if(s.rev==='type'){var frac=cl(u,.06,.62),chars=Math.round(frac*l.length),part=l.slice(0,chars);
    x.textAlign='center';x.fillStyle=inkC;x.fillText(part,inner.x+inner.w/2,yy);
    if(chars<l.length&&Math.floor(t*8)%2===0){var wpx=inkW(x,part);x.fillStyle=pal.acc;x.fillRect(inner.x+inner.w/2+wpx/2+4,yy-tf.size*0.35,tf.size*0.06,tf.size*0.7)}}
   else if(s.rev==='slideUp'){var b=ez(cl(u,.10+i*.10,.42+i*.10));x.globalAlpha=b;x.textAlign='center';x.fillStyle=inkC;x.fillText(l,inner.x+inner.w/2,yy+(1-b)*lh*.8);x.globalAlpha=1}
   else{x.textAlign='center';x.fillStyle=inkC;x.fillText(l,inner.x+inner.w/2,yy)}
  });
  if(s.rev==='mask')x.restore();
  /* بادج فوق الورق */
  if(p.tag){
   try{x.direction=dirOf(p.tag)}catch(e){}
   var bf=fit(x,String(p.tag),IW,1,W*0.032,700,F.tajawal),bt=cl(u,.02,.18);
   if(bt>0){x.save();x.globalAlpha=bt;x.font='700 '+bf.size+'px '+F.tajawal;
    var tw=Math.min(IW,inkW(x,String(p.tag))+W*0.05),th=bf.size*1.9;
    rr(x,W/2-tw/2,H*0.20,tw,th,th/2);x.fillStyle=pal.badge;x.fill();
    x.fillStyle=s.pal==='cream'||s.pal==='gold'||s.pal==='mint'||s.pal==='facts'||s.pal==='doc'||s.pal==='sky'||s.pal==='songs'?'#FFFFFF':pal.ink;
    x.textAlign='center';x.textBaseline='middle';x.fillText(String(p.tag),W/2,H*0.20+th/2);x.restore()}
  }
  /* سطر تحت */
  if(p.sub){
   /* الظهور كان متأخر (45%→75% من المدة): السطر كان بيتقري على آخر نص الكليب بس.
      بقى يظهر بدري ويكتمل عند 40%، ولو لونه قريب من لون الخلفية بياخد حبر الورق. */
   try{x.direction=dirOf(p.sub)}catch(e){}
   var sf=fit(x,String(p.sub),IW,2,W*0.040,700,F.tajawal),sa=cl(u,.16,.40);
   var subCol=pal.acc;
   if(Math.abs(lum(subCol)-lum(pal.bg[1]))<0.22)subCol=pal.ink;
   x.globalAlpha=sa;x.textAlign='center';x.textBaseline='top';x.fillStyle=subCol;
   sf.lines.forEach(function(l,i){x.fillText(l,W/2,pb+ph+W*0.055+i*sf.size*1.3)});
   x.globalAlpha=1;
  }
  x.restore();
 }

 function ui(h,ctx){
  var p=ctx.get(),cur=byId(p.kind);
  h.innerHTML='<label class="ds-lab">الستايل (٤٠)</label>'+
   '<div class="ds-seg" id="s40K" style="display:flex;flex-wrap:wrap;gap:4px">'+
   S.map(function(s){return '<button data-v="'+s.id+'" class="'+(p.kind===s.id?'on':'')+'" style="font-size:10.5px">'+s.n+'</button>'}).join('')+'</div>'+
   '<p class="ds-note" id="s40Note">ورق: '+cur.paper+' · كاميرا: '+cur.cam+' · ظهور: '+cur.rev+'</p>'+
   '<label class="ds-lab">العنوان</label><input class="ds-in" id="s40T" value="'+String(p.title||'').replace(/"/g,'&quot;')+'">'+
   '<label class="ds-lab">سطر تحت</label><input class="ds-in" id="s40S" value="'+String(p.sub||'').replace(/"/g,'&quot;')+'">'+
   '<label class="ds-lab">بادج</label><input class="ds-in" id="s40G" value="'+String(p.tag||'').replace(/"/g,'&quot;')+'">';
  var seg=h.querySelector('#s40K');
  seg.onclick=function(e){var b=e.target.closest('button');if(!b)return;
   Array.prototype.forEach.call(seg.children,function(x){x.classList.toggle('on',x===b)});
   var s=byId(b.dataset.v); h.querySelector('#s40Note').textContent='ورق: '+s.paper+' · كاميرا: '+s.cam+' · ظهور: '+s.rev;
   ctx.set({kind:b.dataset.v},true)};
  h.querySelector('#s40T').oninput=function(e){ctx.set({title:e.target.value})};
  h.querySelector('#s40S').oninput=function(e){ctx.set({sub:e.target.value})};
  h.querySelector('#s40G').oninput=function(e){ctx.set({tag:e.target.value})};
 }
 try{
  STC.reg({id:'styles40',name:'ستايلات مونتاج ٤٠',cat:'قوالب',icon:IG('palette',16),
   desc:'٤٠ ستايل: ورق × كاميرا × ظهور نص × خط × بالِت',
   help:'اختار الستايل، اكتب العنوان، وأضفه على التايم لاين. الستة القديمة لسه في أداة «ستايلات مونتاج جاهزة».',
   defaults:function(){return {kind:'n01',title:DEMO.title,sub:DEMO.sub,tag:DEMO.tag,dur:6}},
   size:function(){return {w:1080,h:1920}}, render:render, ui:ui, destroy:function(){}});
 }catch(e){}
 /* ---- عدّاد الاستخدام: أي ستايل بيتحط على التايم لاين بيتعد في قسم «الأكثر استخدامًا»
    جوه مكتبة البريستس. العدّاد نفسه مخزّن في presets-lib.js (PLIB.styleUsed). ---- */
 try{
  if(window.STCLIP&&STCLIP.addToTimeline&&!STCLIP.__use40){
   STCLIP.__use40=1;
   var _addT=STCLIP.addToTimeline;
   STCLIP.addToTimeline=function(proj){
    var c=_addT.apply(this,arguments);
    try{
     if(c&&proj&&proj.tool==="styles40"&&proj.params&&window.PLIB&&PLIB.styleUsed)PLIB.styleUsed(proj.params.kind,c.id);
    }catch(e){}
    return c;
   };
  }
 }catch(e){}
 /* ---- وسوم الستايل: بحث المكتبة بيفهمها (نص / دفع / آلة كاتبة / بولارويد / نعناعي) ---- */
 var TAGCAM={push:'دفع',pull:'سحب',panUp:'بان لفوق',panDown:'بان لتحت',driftL:'انزياح شمال',driftR:'انزياح يمين',tilt:'ميل',breath:'تنفّس',static:'ثابت'};
 var TAGREV={word:'كلمة كلمة',line:'سطر سطر',type:'آلة كاتبة',mask:'قناع',slideUp:'انزلاق'};
 var TAGTAPE={none:'من غير ورق',torn:'ورق ممزق',polaroid:'بولارويد',kraft:'كرافت',glass:'زجاج',strip:'شريط',sheet:'ورقة',tape:'شريط لاصق',tag:'تاج',card:'كارت',poster:'بوستر',film:'فيلم',notebook:'دفتر',stamp:'ختم',bubble:'فقاعة',ribbon:'شريط حرير',cut:'حواف مقصوصة'};
 var TAGPAL={navy:'كحلي',cream:'كريمي',gold:'ذهبي',dark:'داكن',steel:'ستيل',mint:'نعناعي',whatif:'ماذا لو',facts:'حقائق',songs:'أغاني',doc:'وثائقي',noir:'نوار',sky:'سماوي'};
 function tagsOf(s){
  var t=['نص','ستايل','text','style'];
  if(TAGCAM[s.cam])t.push(TAGCAM[s.cam],s.cam);
  if(TAGREV[s.rev])t.push(TAGREV[s.rev],s.rev);
  if(TAGTAPE[s.paper])t.push(TAGTAPE[s.paper],s.paper);
  if(TAGPAL[s.pal])t.push(TAGPAL[s.pal],s.pal);
  t.push(s.cam==='static'?'ثابت':'حركة كاميرا');
  return t;
 }
 window.STYLES40={list:function(){return S.map(function(s){return {id:s.id,name:s.n}})},defs:S,render:render,demo:DEMO,byId:byId,tags:tagsOf};
})();
