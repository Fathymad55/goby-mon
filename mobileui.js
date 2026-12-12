/* ===== وضع الموبايل المبسّط =====
   شريط أساسيات صغير تحت (ميديا، قص، مؤثر، تصدير، المزيد)، وكل الأدوات التانية
   بتتنقل في درج واحد من غير ما نشيلها من الـDOM — الأزرار نفسها بتتحرك،
   فكل اللي كان شغال بيفضل شغال بنفس الـid ونفس المعالج. على الشاشة الكبيرة
   كل حاجة بترجع مكانها الأصلي. */
(function(){
 if(window.__MUI_ON)return; window.__MUI_ON=1;
 var MQ=window.matchMedia?window.matchMedia('(max-width:820px)'):null;
 var moved=[],bar=null,sheet=null,body=null,built=0;

 function mk(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
 function ico(n,sz){try{if(window.ICON)return ICON(n,sz||21);if(window.IG)return IG(n,sz||21)}catch(e){}return ''}

 /* التايم لاين والخصائص: أزرار موجودة بالـid */
 var TL_IDS=['bAddV','bAddA','bSplit','bTL','bTR','bRip','bDup','bDel','bSnapT','bZo','bZi','bFit','bKeys','zoom'];
 /* الشريط العلوي: كل الأزرار اللي فيه ما عدا الشعار وزر الواجهة الجديدة */
 var TOP_KEEP={brand:1};

 function moveIn(el){
  if(!el||el.dataset.muiHome)return false;
  el.dataset.muiHome='1';
  moved.push({el:el,parent:el.parentElement,next:el.nextSibling});
  return true;
}
 function captionFor(el){
  var t=(el.textContent||'').trim();
  if(t&&t.length>1)return t;
  return (el.getAttribute('data-tip')||el.getAttribute('title')||'');
 }
 function cell(el,wide){
  var c=mk('div','mui-cell');
  var cap=captionFor(el);
  if(cap&&cap.length<=26)c.appendChild(mk('span','mui-cap',cap));
  moveIn(el);
  c.appendChild(el);
  if(wide)c.style.gridColumn='1/-1';
  return c;
 }

 function buildSheet(){
  if(sheet)return sheet;
  sheet=mk('div');sheet.id='muiSheet';
  var hd=mk('div','mui-hd');
  var ttl=mk('b',null,'كل الأدوات');ttl.style.cssText='font-size:15px;color:#fff';
  var sp=mk('span');sp.style.flex='1';
  var x=mk('button',null,'إغلاق');x.id='muiX';
  x.style.cssText='padding:10px 16px;border-radius:12px;background:#2a2f42;color:#fff;border:1px solid #ffffff22;font-weight:800;font-size:14px';
  x.onclick=function(){closeSheet()};
  hd.appendChild(ttl);hd.appendChild(sp);hd.appendChild(x);
  body=mk('div','mui-body');
  sheet.appendChild(hd);sheet.appendChild(body);
  document.body.appendChild(sheet);
  return sheet;
 }

 function restoreAll(){
  moved.forEach(function(m){
   try{
    if(m.parent&&m.el.parentElement!==m.parent){
     if(m.next&&m.next.parentElement===m.parent)m.parent.insertBefore(m.el,m.next);
     else m.parent.appendChild(m.el);
    }
    delete m.el.dataset.muiHome;
   }catch(e){}
  });
  moved=[];
 }

 function fill(){
  try{window.__MUI_FILLS=(window.__MUI_FILLS||0)+1;}catch(e){}
  if(!body){try{window.__MUI_ERR='nobody'}catch(e){}return;}
  restoreAll();
  body.innerHTML='';
  var secs=[];

  /* ١) التايم لاين */
  var tl=mk('div','mui-grid');
  TL_IDS.forEach(function(id){
   var el=document.getElementById(id);if(!el)return;
   tl.appendChild(cell(el,id==='zoom'));
  });
  if(tl.children.length)secs.push(['التايم لاين',tl]);

  /* ٢) المشروع والمعاينة والخصائص: أزرار الشريط العلوي + الخصائص */
  var pr=mk('div','mui-grid');
  var top=document.getElementById('top');
  if(top){
   Array.prototype.forEach.call(top.querySelectorAll('button,select,input'),function(el){
    if(el.id&&TOP_KEEP[el.id])return;
    if(el.closest('#muiSheet')||el.closest('#brand'))return;
    pr.appendChild(cell(el));
   });
  }
  var inspBtn=document.getElementById('mvTog');if(inspBtn)pr.appendChild(cell(inspBtn));
  var b3=document.getElementById('bNew3D');if(b3)pr.appendChild(cell(b3,true));
  var cam=document.getElementById('bCam3');if(cam)pr.appendChild(cell(cam));
  if(pr.children.length)secs.push(['المشروع والمعاينة والخصائص',pr]);

  /* ٣) المكتبة: تبويباتها الحقيقية */
  var lg=mk('div','mui-grid');
  ['media|الميديا','fx|المؤثرات','text|النصوص','shape|الأشكال','trans|الانتقالات','filt|الفلاتر','sfx|الصوت','cap|الترجمة'].forEach(function(p){
   var kv=p.split('|');
   var b=mk('button','mui-jump',kv[1]);
   b.onclick=function(){
    var t=document.querySelector('#tabs button[data-t="'+kv[0]+'"]');
    if(t)t.click();
    closeSheet();
   };
   lg.appendChild(b);
  });
  var as=mk('button','mui-jump','المساعد');
  as.onclick=function(){closeSheet();document.body.classList.toggle('mui-asst-on');};
  lg.appendChild(as);
  secs.push(['المكتبة',lg]);

  /* ٤) أزرار شريط الموبايل العلوي (المكتبة/تنفيذ/القائمة) — بتتنقل زي ما هي */
  var mb=mk('div','mui-grid');
  var mbar=document.getElementById('mobbar');
  if(mbar){
   Array.prototype.forEach.call(mbar.querySelectorAll('button'),function(el){
    if(el.closest('#muiSheet'))return;
    mb.appendChild(cell(el));
   });
  }
  if(mb.children.length)secs.push(['شريط الموبايل',mb]);

  try{window.__MUI_CELLS=body.querySelectorAll('.mui-cell').length}catch(e){}
  secs.forEach(function(s){
   var w=mk('div','mui-sec');
   w.appendChild(mk('h4',null,s[0]));
   w.appendChild(s[1]);
   body.appendChild(w);
  });
 }

 function openSheet(){buildSheet();fill();sheet.classList.add('on');document.body.classList.add('mui-sheet-open')}
 function closeSheet(){if(sheet)sheet.classList.remove('on');document.body.classList.remove('mui-sheet-open')}

 function syncPP(){
  var pp=document.querySelector('#muiTransport .mui-tr-pp');if(!pp)return;
  var playing=false;try{playing=!!S.playing}catch(e){}
  var st=playing?'1':'0';if(pp.dataset.on===st)return;
  pp.dataset.on=st;
  pp.innerHTML=ico(playing?'pause':'play',30)+'<span>'+(playing?'إيقاف':'تشغيل')+'</span>';
 }

 function buildTransport(){
  if(document.getElementById('muiTransport'))return;
  var prev=document.getElementById('prev');if(!prev)return;
  var row=mk('div','mui-tr');row.id='muiTransport';
  var back=mk('button','mui-tr-b');
  back.innerHTML=ico('first',24)+'<span>البداية</span>';
  back.onclick=function(){var b=document.getElementById('bStart');if(b)b.click();syncPP()};
  var pp=mk('button','mui-tr-pp');
  pp.innerHTML=ico('play',30)+'<span>تشغيل</span>';
  pp.onclick=function(){var b=document.getElementById('play');if(b)b.click();setTimeout(syncPP,60)};
  row.appendChild(pp);row.appendChild(back);
  var ctl=document.getElementById('ctl');
  if(ctl)prev.insertBefore(row,ctl);else prev.appendChild(row);
  try{setInterval(syncPP,250)}catch(e){}
  syncPP();
 }

 function buildBar(){
  if(bar)return bar;
  bar=mk('div');bar.id='muiBar';
  var items=[
   ['ميديا','media',function(){closeSheet();var b=document.querySelector('#tabs button[data-t="media"]');if(b)b.click();}],
   ['قص','split',function(){closeSheet();var b=document.getElementById('bSplit');if(b)b.click();}],
   ['مؤثر','fx',function(){closeSheet();var b=document.querySelector('#tabs button[data-t="fx"]');if(b)b.click();}],
   ['تصدير','exp',function(){closeSheet();var b=document.getElementById('bExp');if(b)b.click();}],
   ['المزيد','plus',function(){openSheet()}]
  ];
  items.forEach(function(it){
   var b=mk('button','mui-b');
   b.innerHTML=ico(it[1],21)+'<span>'+it[0]+'</span>';
   b.onclick=it[2];bar.appendChild(b);
  });
  document.body.appendChild(bar);
  return bar;
 }

 function enable(){
  if(!built){buildBar();buildSheet();built=1}
  document.body.classList.add('mui');
  bar.style.display='flex';
  buildTransport();
  /* نلمّ الشريط العلوي والزراير العائمة على طول، مش لما الدرج يتفتح بس */
  fill();
  setTimeout(function(){if(MQ&&MQ.matches)fill()},1800);
 }
 function disable(){
  if(!built)return;
  document.body.classList.remove('mui');
  bar.style.display='none';
  closeSheet();
  moved.forEach(function(m){
   try{
    if(m.parent&&m.el.parentElement!==m.parent){
     if(m.next&&m.next.parentElement===m.parent)m.parent.insertBefore(m.el,m.next);
     else m.parent.appendChild(m.el);
    }
    delete m.el.dataset.muiHome;
   }catch(e){}
  });
  moved=[];
 }
 function apply(){ if(MQ&&MQ.matches)enable(); else disable(); }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply); else apply();
 if(MQ){try{MQ.addEventListener('change',apply)}catch(e){MQ.addListener(apply)}}
 addEventListener('orientationchange',function(){setTimeout(apply,250)});
})();
