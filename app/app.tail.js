/* باقي app.js الملزوق في آخر b5 (المصدر app.js مش بيوصله) — ده الكود الشغّال فعلاً؛
   متتحركش من مكانه: ترتيب التحميل بيعتمد على إنه بعد physx. */


/* ---- شريط علوي أيقونات فقط: كل زر بيبقى أيقونة موحّدة 26x26 والاسم في tooltip ---- */
(function(){
  if(window.__TOPICO)return; window.__TOPICO=1;
  var MAP={bDemoFast:'\u26A1',bDemoDoc:'\uD83C\uDF9E',bDemoTalk:'\uD83C\uDFAC',bCap:'\uD83D\uDCAC',bRec:'\u23FA',bASR:'\uD83C\uDF99',bImgMot:'\uD83D\uDDBC',bImgGen:'\u2728',bMore:'\u22EF',bSrt:'SRT'};
  var st=document.createElement('style'); st.id='topIco';
  st.textContent=
   '#top>button:not(#bExp){width:26px!important;min-width:26px!important;height:26px!important;padding:0!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;font-size:14px!important;line-height:1!important;border-radius:8px!important;background:#22242b!important;border:1px solid #33363e!important;color:#dfe2e8!important;overflow:hidden!important;flex:0 0 auto!important;box-shadow:none!important;background-image:none!important}'+
   '#top>button:not(#bExp):hover{background:#2c2f38!important;border-color:#4a4e58!important;color:#fff!important}'+
   '#top>#bSrt{font:800 8.5px/1 ui-monospace,monospace!important;letter-spacing:-.2px}'+
   '#top>#bExp{flex:0 0 auto!important;width:auto!important;min-width:118px!important;padding:4px 10px!important;height:26px!important;font-size:11.5px!important;border-radius:8px!important;white-space:nowrap!important}';
  document.head.appendChild(st);
  function fix(){
    Object.keys(MAP).forEach(function(k){
      var b=document.getElementById(k); if(!b)return;
      var t=(b.getAttribute('data-lab')||b.textContent||'').replace(/\s+/g,' ').trim();
      if(t&&t!==MAP[k])b.setAttribute('data-lab',t);
      var lab=b.getAttribute('data-lab')||k;
      if(b.title!==lab)b.title=lab;
      if(b.textContent!==MAP[k])b.textContent=MAP[k];
    });
  }
  fix(); setInterval(fix,700);
  document.addEventListener('DOMContentLoaded',fix);
})();


/* ---- أقسام لوحة الخصائص (زي كمتازيا) + شريط الكانفس العائم ---- */
(function(){
  if(window.__INSSEC)return; window.__INSSEC=1;
  var GROUPS=[
    ['توقيت',['start','dur','mdur','moff']],
    ['تحويل',['x','y','rot','w','h','size','al','weight','it','lh','ls']],
    ['النص',['text','font','numStyle']],
    ['تأثيرات بصرية',['col','stroke','sw','sw100','shc','shb','stroke2','hollow','filt','pal','c1','c2','sp','den']],
    ['تأثيرات صوتية',['vol','speed']],
    ['حركات',['anim','trIn','trOut','karaoke','kcol','roll','float','soft']]
  ];
  function keyOf(n){try{var e=n.querySelector&&n.querySelector('[data-p],[data-f]');if(e)return e.getAttribute('data-p')||e.getAttribute('data-f')||'';if(n.id)return n.id;}catch(_){}return '';}
  function groupOf(k){for(var i=0;i<GROUPS.length;i++)if(GROUPS[i][1].indexOf(k)>=0)return GROUPS[i][0];return '';}
  function mkhead(name){
    var d=document.createElement('div'); d.className='gmsec'; d.setAttribute('data-g',name);
    d.innerHTML='<span class="gmsc">▾</span><span class="gmst">'+name+'</span>';
    d.onclick=function(){
      var open=d.classList.toggle('closed'); var n=d.nextElementSibling;
      while(n&&!(n.classList&&n.classList.contains('gmsec'))){n.style.display=open?'none':'';n=n.nextElementSibling}
    };
    return d;
  }
  function run(){
    var el=document.getElementById('insp'); if(!el)return;
    var kids=Array.prototype.slice.call(el.children); if(!kids.length)return;
    if(kids.some(function(k){return k.classList&&k.classList.contains('gmsec')}))return;
    var ORDER=['توقيت','تحويل','النص','تأثيرات بصرية','تأثيرات صوتية','حركات','خصائص أخرى'];
    var frag=document.createDocumentFragment(), buckets={}, i=0, cur=null;
    for(;i<kids.length;i++){
      var k=kids[i];
      if(k.classList&&(k.classList.contains('inspSec')||k.classList.contains('inspName'))){frag.appendChild(k);continue}
      var isBox=(k.id==='insG')||(k.classList&&k.classList.contains('insG'))||!!(k.querySelector&&k.querySelector('.insG'));
      var g=isBox?'خصائص أخرى':(groupOf(keyOf(k))||cur||'خصائص أخرى'); cur=g;
      (buckets[g]=buckets[g]||[]).push(k);
    }
    ORDER.forEach(function(g){ if(!buckets[g])return; frag.appendChild(mkhead(g)); buckets[g].forEach(function(n){frag.appendChild(n)}) });
    Object.keys(buckets).forEach(function(g){ if(ORDER.indexOf(g)>=0)return; frag.appendChild(mkhead(g)); buckets[g].forEach(function(n){frag.appendChild(n)}) });
    el.innerHTML=''; el.appendChild(frag);
  }
  var pend=0,busy=0;
  function hook(){ if(pend||busy)return; pend=1; requestAnimationFrame(function(){pend=0;if(busy)return;busy=1;try{run()}catch(e){}busy=0}) }
  function attach(){ var el=document.getElementById('insp'); if(!el||el.__secObs)return; el.__secObs=1;
    new MutationObserver(hook).observe(el,{childList:true,subtree:false}); }
  attach(); setTimeout(attach,1500); setTimeout(attach,4000);
  var st=document.createElement('style'); st.id='secCss';
  st.textContent=
   '#insp .gmsec{display:flex;align-items:center;gap:6px;margin:8px -2px 4px;padding:4px 6px;border-radius:7px;background:#20222a;border:1px solid #2f323b;cursor:pointer;user-select:none}'+
   '#insp .gmsec:hover{background:#262932}'+
   '#insp .gmsec .gmsc{font-size:9px;color:#8b909b;transition:transform .15s}'+
   '#insp .gmsec.closed .gmsc{transform:rotate(-90deg)}'+
   '#insp .gmsec .gmst{font:800 11.5px/1.2 Cairo,sans-serif;color:#d8dbe2;letter-spacing:.2px}'+
   '@media(min-width:821px){#prev{position:relative!important}'+
   '#prev>#ctl{position:absolute!important;bottom:12px!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;width:auto!important;max-width:calc(100% - 28px)!important;background:#1b1d23f2!important;border:1px solid #3a3d45!important;border-radius:14px!important;box-shadow:0 10px 28px #000b!important;padding:4px 10px!important;z-index:20!important;overflow:visible!important}}';
  document.head.appendChild(st);
})();


/* ---- لوحات الشمال قابلة للقفل: X + Esc + سكرول جوه الحدود + حالة محفوظة ---- */
(function(){
  if(window.__PANELX)return; window.__PANELX=1;
  var LS='gmPanels';
  function st(){try{return JSON.parse(localStorage.getItem(LS)||'{}')||{}}catch(e){return{}}}
  function sv(o){try{localStorage.setItem(LS,JSON.stringify(o))}catch(e){}}
  var ST=st();

  var css=document.createElement('style'); css.id='panelxCss';
  css.textContent=
   /* سكرول جوه الحدود */
   'html body #lib>#grid{overflow-y:auto!important;overflow-x:hidden!important}'+
   'html body #lib>#medialib{overflow:hidden!important;min-height:0!important}'+
   'html body #lib>#medialib .ml-grid{overflow-y:auto!important;overflow-x:hidden!important;min-height:0!important}'+
   'html body #insp{overflow-y:auto!important;overflow-x:hidden!important}'+
   'html body #insp *{max-width:100%!important;box-sizing:border-box!important}'+
   'html body #insp label{white-space:normal!important;overflow-wrap:anywhere!important;line-height:1.35!important}'+
   'html body #insp .row{display:flex!important;gap:6px!important;flex-wrap:wrap!important}'+
   'html body #insp .row>div{flex:1 1 0!important;min-width:0!important}'+
   'html body #insp input,html body #insp select{min-width:0!important;width:100%!important}'+
   /* زر X */
   '.gmbar{display:flex;align-items:center;justify-content:space-between;gap:6px;position:sticky;top:0;z-index:39;background:#1c1e25;border-bottom:1px solid #2f323b;padding:3px 4px;margin:-4px -4px 4px;border-radius:6px}'+
   '.gmbar b{font:800 11.5px/1.2 Cairo,sans-serif;color:#d8dbe2}'+
   '.gmX{position:static;top:3px;inset-inline-end:3px;width:20px;height:20px;border-radius:6px;border:1px solid #3a3d45;background:#22242b;color:#cfd3da;font:700 12px/1 Cairo,sans-serif;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:40;padding:0;flex:0 0 auto}'+
   '.gmX:hover{background:#b3261e;border-color:#b3261e;color:#fff}'+
   'html body #lib>#grid{position:relative!important}'+
   'html body #medialib{position:relative!important}'+
   'html body #insp{position:relative!important}'+
   /* إغلاق لوحة اليمين */
   'body.noinsp #insp{display:none!important}'+
   '@media(min-width:821px){body.noinsp #app{grid-template-columns:76px 1fr 0!important}}'+
   /* إغلاق صندوق مكتبة الوسائط */
   'body.nomedialib #medialib{display:none!important}'+
   'html body.nomedialib #lib{grid-template-rows:minmax(0,1fr)!important}';
  document.head.appendChild(css);

  function mkX(id,fn,label){
    var b=document.createElement('button'); b.className='gmX'; b.id=id; b.type='button';
    b.textContent='\u2715'; b.title=label||'اقفل اللوحة';
    b.onclick=function(ev){ev.preventDefault();ev.stopPropagation();fn()};
    return b;
  }
  function closeGrid(){ try{gPanel(false)}catch(e){} document.body.classList.remove('gp'); ST.grid=0; sv(ST); }
  function closeMedialib(){ document.body.classList.add('nomedialib'); ST.mlib=0; sv(ST); }
  function closeInsp(){ document.body.classList.add('noinsp'); ST.insp=0; sv(ST); }

  function ensure(){
    var g=document.getElementById('grid');
    if(g&&!document.getElementById('gridX')){
      var bar=document.createElement('div'); bar.className='gmbar'; bar.id='gridBar';
      var t=document.createElement('b'); t.textContent=({media:'مكتبة الوسائط',text:'النصوص',fx:'التأثيرات',trans:'الانتقالات',filt:'الفلاتر',audio:'الأصوات',bg:'الخلفيات',shape:'الأشكال',cap:'الكابشن',icons:'الأيقونات',flags:'الأعلام'}[tab]||'المكتبة');
      bar.appendChild(t); bar.appendChild(mkX('gridX',closeGrid)); g.insertBefore(bar,g.firstChild);
    }
    var m=document.getElementById('medialib');
    if(m&&!document.getElementById('mlX')){ var hd=m.querySelector('.ml-hd'); (hd||m).appendChild(mkX('mlX',closeMedialib)); }
    var i=document.getElementById('insp');
    if(i&&!document.getElementById('inspX')){ var ib=document.createElement('div'); ib.className='gmbar'; ib.id='inspBar';
      ib.appendChild(mkX('inspX',closeInsp)); i.insertBefore(ib,i.firstChild); }
  }
  var busy=0;
  function hook(){ if(busy)return; busy=1; requestAnimationFrame(function(){busy=0;try{ensure()}catch(e){}}) }
  function attach(){
    ['grid','medialib','insp'].forEach(function(id){
      var el=document.getElementById(id); if(!el||el.__pxObs)return; el.__pxObs=1;
      try{new MutationObserver(hook).observe(el,{childList:true})}catch(e){}
    });
  }
  attach(); setTimeout(attach,800); setTimeout(attach,2500);

  /* Esc يقفل أعلى حاجة مفتوحة */
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    if(document.querySelector('dialog[open]'))return;
    if(document.body.classList.contains('gp')){closeGrid();e.stopPropagation();return}
    if(!document.body.classList.contains('noinsp')){closeInsp();e.stopPropagation();return}
  },true);

  /* استرجاع الحالة */
  try{
    if(ST.grid===1&&typeof tab==='string'){ document.body.classList.add('gp'); }
    if(ST.mlib===0)document.body.classList.add('nomedialib');
    if(ST.insp===0)document.body.classList.add('noinsp');
  }catch(e){}

  /* فتح تاب تاني يقفل اللي قبله: مكتبة الوسائط تظهر مع تاب الميديا بس */
  var _bt=window.buildTabs;
  if(typeof _bt==='function'){
    window.buildTabs=function(){
      _bt.apply(null,arguments);
      try{
        if(typeof tab==='string'&&tab!=='media')document.body.classList.add('nomedialib');
        else if(ST.mlib!==0)document.body.classList.remove('nomedialib');
      }catch(e){}
    };
  }
})();



/* ---- لوحة اليمين: تابات (الخصائص / التأثيرات / الأخطاء) — الخصائص بتاعة العنصر المحدد بس ---- */
(function(){
  if(window.__RIGHTTABS)return; window.__RIGHTTABS=1;
  var LSK='gmRightTab';
  var RT=localStorage.getItem(LSK)||'set';
  var NAMES={set:'الخصائص',fx:'التأثيرات',err:'الأخطاء'};
  var order=['set','fx','err'];

  var css=document.createElement('style'); css.id='rtCss';
  css.textContent=
   'html body #insp{padding-top:0!important;display:flex!important;flex-direction:column!important}'+
   '#rightTabs{display:flex;gap:2px;flex-wrap:nowrap;padding:4px 3px;position:sticky;top:0;z-index:38;background:#1c1e25;border-bottom:1px solid #2f323b;flex:0 0 auto}'+
   '#rightTabs button{flex:1 1 0;min-width:0;font:700 9.5px/1.2 Cairo,sans-serif;padding:3px 1px;border-radius:6px;border:1px solid #33363e;background:#22242b;color:#b9bec8;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
   '#rightTabs button.on{background:#2fd47a;border-color:#2fd47a;color:#08130c}'+
   '#rightBody{padding:6px 4px;display:flex;flex-direction:column;gap:5px;overflow-y:auto;min-height:0}'+
   '#rightBody .rr{display:flex;align-items:center;gap:5px;padding:5px;border:1px solid #2f323b;border-radius:7px;background:#171920;cursor:pointer}'+
   '#rightBody .rr:hover{border-color:#2fd47a}'+
   '#rightBody .rr b{font:700 11px/1.3 Cairo,sans-serif;color:#dde1e8;flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
   '#rightBody .rr i{font:400 9.5px/1 Cairo,sans-serif;color:#8b909b;flex:0 0 auto}'+
   '#rightBody .rrx{width:18px;height:18px;flex:0 0 auto;border-radius:5px;border:1px solid #3a3d45;background:#22242b;color:#cfd3da;font:700 11px/1 Cairo,sans-serif;cursor:pointer;padding:0}'+
   '#rightBody .rrx:hover{background:#b3261e;border-color:#b3261e;color:#fff}'+
   '#rightBody select{width:100%;font:700 11px/1.5 Cairo,sans-serif;border-radius:7px;border:1px solid #33363e;background:#22242b;color:#dfe2e8;padding:5px}'+
   '#rightBody .gmnone{font:400 11px/1.7 Cairo,sans-serif;color:#8b909b;padding:6px 2px}'+
   'body.rtx #insp>*:not(#rightTabs):not(#inspBar):not(#rightBody){display:none!important}';
  document.head.appendChild(css);

  function errlog(){ if(!window.__ERRLOG){window.__ERRLOG=[]; window.addEventListener('error',function(e){try{window.__ERRLOG.push(String(e.message||'error'))}catch(_){}});} return window.__ERRLOG }
  function row(name,sub,onx,onclick){
    var d=document.createElement('div'); d.className='rr';
    var b=document.createElement('b'); b.textContent=name; d.appendChild(b);
    if(sub){var i=document.createElement('i'); i.textContent=sub; d.appendChild(i)}
    if(onx){var x=document.createElement('button'); x.className='rrx'; x.textContent='\u2715'; x.title='شيل'; x.onclick=function(ev){ev.stopPropagation();onx()}; d.appendChild(x)}
    if(onclick)d.onclick=onclick;
    return d;
  }
  function body(){
    var b=document.createElement('div'); b.id='rightBody';
    if(RT==='fx'){
      var c=null; try{c=sel()}catch(e){}
      if(!c){b.innerHTML='<div class="gmnone">اختار عنصر من التايم لاين عشان تشوف تأثيراته.</div>';return b}
      var cur=[];
      if(c.filt&&c.filt!=='none')cur.push(['فلتر: '+((window.FILT&&FILT[c.filt]&&FILT[c.filt][0])||c.filt),function(){snap();c.filt='none';insp();req();render(true)}]);
      if(c.trIn&&c.trIn!=='none')cur.push(['دخول: '+((window.TRANS&&TRANS[c.trIn]&&TRANS[c.trIn].n)||c.trIn),function(){snap();c.trIn='none';insp();req();render(true)}]);
      if(c.p&&c.p.anim&&c.p.anim!=='none')cur.push(['حركة نص: '+c.p.anim,function(){snap();c.p.anim='none';insp();req();render(true)}]);
      if(c.trOut&&c.trOut!=='none')cur.push(['خروج: '+((window.TRANS&&TRANS[c.trOut]&&TRANS[c.trOut].n)||c.trOut),function(){snap();c.trOut='none';insp();req();render(true)}]);
      if(!cur.length)b.innerHTML='<div class="gmnone">مفيش تأثيرات على العنصر ده.</div>';
      else cur.forEach(function(p){b.appendChild(row(p[0],'مطبّق',p[1]))});
      var selEl=document.createElement('select');
      var o0=document.createElement('option'); o0.value=''; o0.textContent='+ ضيف تأثير…'; selEl.appendChild(o0);
      try{Object.keys(FILT).forEach(function(k){if(FILT[k][1]!=='none'){var o=document.createElement('option');o.value='filt:'+k;o.textContent='فلتر — '+FILT[k][0];selEl.appendChild(o)}})}catch(e){}
      try{Object.keys(TRANS).forEach(function(k){if(k!=='none'){var o=document.createElement('option');o.value='tr:'+k;o.textContent='انتقال — '+TRANS[k].n;selEl.appendChild(o)}})}catch(e){}
      try{(window.TANIM||[]).forEach(function(v){if(v[0]&&v[0]!=='none'){var o=document.createElement('option');o.value='an:'+v[0];o.textContent='حركة — '+(v[1]||v[0]);selEl.appendChild(o)}})}catch(e){}
      selEl.onchange=function(){
        var v=selEl.value; if(!v)return; var q=v.split(':'); var k=q[0],n=q.slice(1).join(':');
        try{ snap(); if(k==='filt')c.filt=n; else if(k==='tr')c.trIn=n; else if(k==='an')c.p.anim=n; insp(); req(); }catch(e){}
        selEl.value=''; render(true);
      };
      b.appendChild(selEl);
      return b;
    }
    if(RT==='err'){
      var E=errlog();
      if(!E.length){b.innerHTML='<div class="gmnone">مفيش أخطاء مسجّلة في الجلسة دي.</div>';return b}
      E.slice(-40).reverse().forEach(function(m){b.appendChild(row(m,''))});
      return b;
    }
    return null;
  }

  var lastSig='';
  function render(force){
    var i=document.getElementById('insp'); if(!i)return;
    var c=null; try{c=sel()}catch(e){}
    var sig=RT+'|'+(c?c.id:'-')+'|'+(c?[c.filt||'',c.trIn||'',c.trOut||'',(c.p&&c.p.anim)||''].join(','):'')+'|'+i.children.length;
    if(!force&&sig===lastSig&&document.getElementById('rightTabs')&&((RT==='set')||document.getElementById('rightBody')))return;
    lastSig=sig;
    var tabs=document.getElementById('rightTabs');
    if(!tabs){
      tabs=document.createElement('div'); tabs.id='rightTabs';
      order.forEach(function(k){var x=document.createElement('button');x.dataset.k=k;x.textContent=NAMES[k];x.onclick=function(){RT=k;try{localStorage.setItem(LSK,k)}catch(e){}render(true)};tabs.appendChild(x)});
      i.insertBefore(tabs,i.firstChild);
    }
    Array.prototype.forEach.call(tabs.children,function(x){x.classList.toggle('on',x.dataset.k===RT)});
    var old=document.getElementById('rightBody'); if(old)old.remove();
    document.body.classList.toggle('rtx',RT!=='set');
    if(RT!=='set'){ var bd=body(); if(bd)i.appendChild(bd) }
  }
  var busy=0;
  function hook(){ if(busy)return; busy=1; requestAnimationFrame(function(){busy=0;try{render()}catch(e){}}) }
  function attach(){ var i=document.getElementById('insp'); if(!i||i.__rtObs)return; i.__rtObs=1; try{new MutationObserver(hook).observe(i,{childList:true})}catch(e){} render(true); }
  attach(); setTimeout(attach,900); setTimeout(attach,2600); setTimeout(attach,5200);
})();

/* ---- اختصارات كمتازيا: أسهم تحرّك العنصر المحدد (Shift = خطوة كبيرة) — لو مفيش تحديد ترجع للشريط الزمني ---- */
(function(){
  if(window.__ARROWS)return; window.__ARROWS=1;
  function typing(t){ if(!t)return false; var n=(t.tagName||'').toLowerCase(); return n==='input'||n==='textarea'||n==='select'||t.isContentEditable }
  document.addEventListener('keydown',function(e){
    if(e.key.indexOf('Arrow')!==0)return;
    if(typing(e.target))return;
    var c=null; try{c=sel()}catch(_){}
    if(!c)return;
    var step=e.shiftKey?0.05:0.005;
    if(!c.p)c.p={};
    if(c.p.x===undefined)c.p.x=0.5;
    if(c.p.y===undefined)c.p.y=0.5;
    var dx=0,dy=0;
    if(e.key==='ArrowLeft')dx=-step; else if(e.key==='ArrowRight')dx=step;
    else if(e.key==='ArrowUp')dy=-step; else if(e.key==='ArrowDown')dy=step; else return;
    e.preventDefault(); e.stopPropagation();
    try{ if(typeof snap==='function')snap(); }catch(_){}
    c.p.x=Math.max(-0.5,Math.min(1.5,c.p.x+dx));
    c.p.y=Math.max(-0.5,Math.min(1.5,c.p.y+dy));
    try{req()}catch(_){}
    try{insp()}catch(_){}
  },true);
})();

/* ---- تاب بريسيتات الحركة: كاميرا / نص / انتقالات / تأثيرات — كل بريست بيولّد كيفريمز حقيقية على الكليب ---- */
(function(){
  if(window.__GMPRE)return; window.__GMPRE=1;
  function kf2(c,pairs){ var kf={}; Object.keys(pairs).forEach(function(k){ var a=pairs[k]; kf[k]=a.map(function(v){return [Math.round(v[0]*c.dur*1000)/1000, v[1], 'ease']}) }); return kf }
  function cam(c,mode){
    var d=c.dur;
    if(mode==='zin')  return kf2(c,{sc:[[0,1],[d,1.28]]});
    if(mode==='zout') return kf2(c,{sc:[[0,1.28],[d,1]]});
    if(mode==='push') return kf2(c,{sc:[[0,1],[d,1.18]],y:[[0,0.52],[d,0.47]]});
    if(mode==='pull') return kf2(c,{sc:[[0,1.18],[d,1]],y:[[0,0.47],[d,0.52]]});
    if(mode==='panlr')return kf2(c,{x:[[0,0.35],[d,0.65]],sc:[[0,1.12],[d,1.12]]});
    if(mode==='panrl')return kf2(c,{x:[[0,0.65],[d,0.35]],sc:[[0,1.12],[d,1.12]]});
    if(mode==='panud')return kf2(c,{y:[[0,0.35],[d,0.65]],sc:[[0,1.12],[d,1.12]]});
    if(mode==='rotr') return kf2(c,{rot:[[0,0],[d,3]],sc:[[0,1.05],[d,1.05]]});
    if(mode==='rotl') return kf2(c,{rot:[[0,0],[d,-3]],sc:[[0,1.05],[d,1.05]]});
    if(mode==='ken')  return kf2(c,{sc:[[0,1],[d,1.22]],x:[[0,0.42],[d,0.58]],y:[[0,0.58],[d,0.45]]});
    if(mode==='shake1'||mode==='shake2'||mode==='shake3'||mode==='hand'){
      var amp=mode==='shake1'?0.006:mode==='shake2'?0.012:mode==='shake3'?0.02:0.003;
      var n=mode==='hand'?6:12, xs=[], ys=[], seed=mode==='hand'?3:7;
      for(var i=0;i<=n;i++){
        var t=d*i/n, r=Math.sin(i*seed*1.7+1)*Math.cos(i*seed*0.9);
        var r2=Math.cos(i*seed*2.3+2)*Math.sin(i*seed*1.1);
        var decay=mode==='hand'?1:(1-i/n*0.35);
        xs.push([t,0.5+r*amp*decay]); ys.push([t,0.5+r2*amp*decay]);
      }
      return {x:xs.map(function(a){return[a[0],a[1],'linear']}),y:ys.map(function(a){return[a[0],a[1],'linear']})};
    }
    return null;
  }
  function txt(c,mode){
    var d=c.dur;
    if(mode==='fade') return kf2(c,{op:[[0,0],[Math.min(.6,d*.25),1],[d,1]]});
    if(mode==='fadeout')return kf2(c,{op:[[0,1],[Math.max(0,d-.6),1],[d,0]]});
    if(mode==='slideup')return kf2(c,{y:[[0,0.62],[Math.min(.8,d*.3),0.5]]});
    if(mode==='pop') return kf2(c,{sc:[[0,0.6],[Math.min(.5,d*.2),1.06],[Math.min(.7,d*.3),1]]});
    if(mode==='wobble'){var xs=[],ys=[];for(var i=0;i<=10;i++){var t=d*i/10;xs.push([t,0.5+Math.sin(i*1.3)*0.012]);ys.push([t,0.5+Math.cos(i*1.1)*0.008])}return {x:xs.map(function(a){return[a[0],a[1],'ease']}),y:ys.map(function(a){return[a[0],a[1],'ease']})}}
    return null;
  }
  var GROUPS={
    'كاميرا':[['Zoom In','zin'],['Zoom Out','zout'],['Push In','push'],['Pull Out','pull'],['Pan ←→','panlr'],['Pan →←','panrl'],['Pan ↑↓','panud'],['Rotate ↻','rotr'],['Rotate ↺','rotl'],['Ken Burns','ken'],['اهتزاز خفيف','shake1'],['اهتزاز متوسط','shake2'],['اهتزاز قوي','shake3'],['Handheld','hand']],
    'نص':[['Fade In','fade'],['Fade Out','fadeout'],['Slide Up','slideup'],['Pop','pop'],['Wobble','wobble']],
    'انتقالات':[['Fade','fade'],['Slide','slide'],['Zoom','zoom'],['Wipe','wipe'],['Push','push']],
    'تأثيرات':[['أبيض وأسود','bw'],['سيبيا','sepia'],['بلور خفيف','blurS'],['حلم','dream'],['تباين','contrast']]
  };
  function apply(kind,mode){
    var c=null; try{c=sel()}catch(e){}
    if(!c)return toast('اختار كليب من التايم لاين الأول');
    try{snap()}catch(e){}
    if(kind==='كاميرا'){ var k=cam(c,mode); if(k){c.kf=Object.assign(c.kf||{},k)} }
    else if(kind==='نص'){ var t=txt(c,mode); if(t){c.kf=Object.assign(c.kf||{},t)} }
    else if(kind==='انتقالات'){ c.trIn=mode }
    else if(kind==='تأثيرات'){ c.filt=mode }
    try{buildTL();insp();req()}catch(e){}
    toast('اتطبّق: '+mode);
  }
  function grid(){
    var g=document.getElementById('grid'); if(!g)return;
    g.innerHTML='';
    Object.keys(GROUPS).forEach(function(grp){
      var h=document.createElement('div'); h.textContent=grp; h.style.cssText='grid-column:1/-1;font:800 11px/1.4 Cairo,sans-serif;color:#9aa1ad;padding:6px 2px 2px';
      g.appendChild(h);
      GROUPS[grp].forEach(function(it){
        var b=document.createElement('button'); b.className='it'; b.type='button';
        b.style.cssText='display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;font:700 11px/1.3 Cairo,sans-serif;color:#dfe2e8;background:#191b22;border:1px solid #2f323b;border-radius:9px;cursor:pointer;padding:4px';
        b.textContent=it[0];
        b.onclick=function(){apply(grp,it[1])};
        g.appendChild(b);
      });
    });
  }
  function hook(){
    var tabs=document.getElementById('tabs');
    if(tabs&&!document.getElementById('tabPre')){
      var t=document.createElement('button'); t.id='tabPre'; t.dataset.t='gmpre'; t.textContent='بريسيتات';
      t.onclick=function(){ try{tab='gmpre';buildTabs();gPanel(true);grid()}catch(e){} };
      tabs.appendChild(t);
    }
    var _bg=window.buildGrid;
    if(_bg&&!_bg.__preWrapped){
      var w=function(){ _bg.apply(null,arguments); try{ if(tab==='gmpre') grid() }catch(e){} };
      w.__preWrapped=1; window.buildGrid=w;
    }
  }
  hook(); setTimeout(hook,1200); setTimeout(hook,3500);
})();

/* ---- قوايم كليك يمين (كمتازيا): كليب / مساحة فاضية / الكانفس / رأس تراك — بلغتين ---- */
(function(){
  if(window.__GMCM)return; window.__GMCM=1;
  function EN(){ try{ return (window.LANG==='en')||String(document.documentElement.lang||'').toLowerCase().indexOf('en')===0 }catch(e){return false} }
  function L(a,e){ return EN()?e:a }
  var M=null;
  function close(){ if(M){M.remove();M=null} }
  function open(x,y,items){
    close();
    var m=document.createElement('div'); m.id='gmCM';
    m.style.cssText='position:fixed;z-index:99999;min-width:200px;background:#1b1d24;border:1px solid #3a3d45;border-radius:10px;box-shadow:0 16px 40px #000c;padding:4px;direction:'+(EN()?'ltr':'rtl');
    items.forEach(function(it){
      if(it==='-'){var hr=document.createElement('div');hr.style.cssText='height:1px;background:#2f323b;margin:3px 2px';m.appendChild(hr);return}
      var b=document.createElement('button'); b.type='button';
      b.style.cssText='display:flex;width:100%;align-items:center;justify-content:space-between;gap:10px;padding:6px 8px;border:0;background:transparent;color:#e3e6ec;font:600 12px/1.3 Cairo,sans-serif;border-radius:7px;cursor:pointer;text-align:'+(EN()?'left':'right');
      var t=document.createElement('span'); t.textContent=it[0]; b.appendChild(t);
      if(it[2]&&it[2]!==it[0]){var k=document.createElement('i');k.style.cssText='font:400 10px/1 ui-monospace,monospace;color:#8b909b;font-style:normal';k.textContent=it[2];b.appendChild(k)}
      b.onmouseenter=function(){b.style.background='#2fd47a';b.style.color='#08130c'};
      b.onmouseleave=function(){b.style.background='transparent';b.style.color='#e3e6ec'};
      b.onclick=function(){ close(); try{ it[1]() }catch(e){ try{toast('مش متاح: '+e.message)}catch(_){} } };
      m.appendChild(b);
    });
    document.body.appendChild(m); M=m;
    var r=m.getBoundingClientRect();
    m.style.left=Math.max(4,Math.min(x,innerWidth-r.width-6))+'px';
    m.style.top=Math.max(4,Math.min(y,innerHeight-r.height-6))+'px';
  }
  document.addEventListener('pointerdown',function(e){ if(M&&!e.target.closest('#gmCM'))close() },true);
  document.addEventListener('keydown',function(e){ if(e.key==='Escape')close() },true);

  function patchCM(){
    if(typeof showCM!=='function'||showCM.__gmPatched)return;
    var _s=showCM;
    window.showCM=function(x,y,c){
      _s.apply(null,arguments);
      try{
        var cm=document.getElementById('cm'); if(!cm||!c)return;
        var add=function(label,fn,key){
          var b=document.createElement('button'); b.type='button';
          b.innerHTML='<span>'+label+'</span>'+(key?'<i style="font-style:normal;color:#8b909b;font-size:10px">'+key+'</i>':'');
          b.onclick=function(){ try{hideCM()}catch(e){}; try{fn()}catch(e){try{toast('مش متاح')}catch(_){}} };
          cm.insertBefore(b,cm.firstChild);
        };
        if(c.type==='media'||c.type==='audio'){
          add(L('سرعة ٢x','Clip speed 2x'),function(){ snap(); c.p=c.p||{}; c.p.speed=2; buildTL(); insp(); req(); });
          add(L('سرعة ١.٥x','Clip speed 1.5x'),function(){ snap(); c.p=c.p||{}; c.p.speed=1.5; buildTL(); insp(); req(); });
          add(L('سرعة ٠.٥x','Clip speed 0.5x'),function(){ snap(); c.p=c.p||{}; c.p.speed=0.5; buildTL(); insp(); req(); });
        }
        add(L('حذف وسد الفراغ','Ripple delete'),function(){ ripple() },'Ctrl+Del');
        add(L('قص عند المؤشر','Split at playhead'),function(){ split() },'S');
      }catch(e){}
    };
    showCM.__gmPatched=1;
  }
  patchCM(); setTimeout(patchCM,1500); setTimeout(patchCM,4000);


  function clipItems(c){
    var it=[];
    it.push([L('قص عند المؤشر','Split at playhead'),function(){ try{S.sel=c.id}catch(e){} split() },'S']);
    it.push([L('نسخة','Duplicate'),function(){ try{S.sel=c.id;S.msel=[c.id]}catch(e){} dup() },'Ctrl+D']);
    it.push([L('حذف','Delete'),function(){ try{S.sel=c.id;S.msel=[c.id]}catch(e){} delSel() },'Delete']);
    it.push([L('حذف وسد الفراغ','Ripple delete'),function(){ try{S.sel=c.id}catch(e){} ripple() },'Ctrl+Del']);
    if(c.type==='media'||c.type==='audio'){
      it.push('-');
      [2,1.5,0.5].forEach(function(v){
        it.push([L('سرعة '+v+'x','Clip speed '+v+'x'),function(){ try{snap()}catch(e){} c.p=c.p||{}; c.p.speed=v; try{buildTL();insp();req();toast('السرعة '+v+'x')}catch(e){} }]);
      });
    }
    it.push('-');
    it.push([L('بريسيتات الحركة','Motion presets'),function(){ try{tab='gmpre';buildTabs();gPanel(true)}catch(e){} }]);
    return it;
  }

  function emptyItems(){
    return [
      [L('مسار فيديو جديد','Insert video track'),function(){ addTrack('media') }],
      [L('مسار صوت جديد','Insert audio track'),function(){ addTrack('audio') }],
      '-',
      [L('تحديد الكل','Select all'),function(){ selectAllClips() },'Ctrl+A'],
      [L('إلغاء التحديد','Deselect all'),function(){ setSel([],null) },'Ctrl+Shift+D']
    ];
  }
  function canvasItems(){
    return [
      [L('نسخة فوق الأصل','Duplicate'),function(){ dupStack() },'Ctrl+D'],
      [L('حذف','Delete'),function(){ delSel() },'Delete'],
      '-',
      [L('خصائص المشروع','Project settings'),function(){ try{setSel([],null);insp()}catch(e){} }]
    ];
  }
  function trackItems(tr){
    return [
      [L('مسار فوق','Insert track above'),function(){ addTrack(tr&&tr.k==='audio'?'audio':'media') }],
      [L('شيل المسار','Remove track'),function(){ if(tr)delTrack(tr.id) }]
    ];
  }
  document.addEventListener('contextmenu',function(e){
    try{
      if(e.target.closest('#cm')||e.target.closest('#gmCM'))return;
      var inTL=e.target.closest('#tl'), inNames=e.target.closest('#names'), inStage=e.target.closest('#stage')||e.target.closest('#cv');
      if(inNames){
        var kids=Array.prototype.slice.call(inNames.children).filter(function(n){return n.offsetHeight>0});
        var idx=kids.indexOf(e.target.closest('#names > *'));
        var tr=(idx>=0&&S.tracks[idx])?S.tracks[idx]:null;
        e.preventDefault(); e.stopPropagation(); open(e.clientX,e.clientY,trackItems(tr)); return;
      }
      if(inTL){
        var clipEl=e.target.closest('.clip');
        if(clipEl&&clipEl.dataset&&clipEl.dataset.id){
          var cid=+clipEl.dataset.id; var cc=S.clips.find(function(z){return z.id===cid});
          if(cc){ try{S.sel=cc.id;S.msel=[cc.id];buildTL();insp()}catch(_){}
            e.preventDefault(); e.stopPropagation(); open(e.clientX,e.clientY,clipItems(cc)); return; }
        }
        setTimeout(function(){ var cm=document.getElementById('cm'); if(cm&&cm.offsetParent)return;
          open(e.clientX,e.clientY,emptyItems()); },0);
        return;
      }
      if(inStage){
        e.preventDefault(); e.stopPropagation(); open(e.clientX,e.clientY,canvasItems()); return;
      }
    }catch(err){}
  },true);
})();

/* ---- أدوات الكانفس: تحديد / كروب / حجم / تدوير — المقابض بتتغيّر حسب الأداة ---- */
(function(){
  if(window.__CTOOLS)return; window.__CTOOLS=1;
  var KEY='gmCanvasTool';
  var T=(function(){try{return localStorage.getItem(KEY)||'scale'}catch(e){return 'scale'}})();
  window.__CTOOL=T;
  var NAMES={sel:'تحديد',group:'كروب',scale:'حجم',rot:'تدوير'};
  var ICON={sel:'➤',group:'▣',scale:'⤢',rot:'↻'};
  function setTool(t){ T=t; window.__CTOOL=t; try{localStorage.setItem(KEY,t)}catch(e){} paint(); try{req()}catch(e){} }
  window.__setCTool=setTool;
  window.__getCTool=function(){return T};

  var bar=document.createElement('div'); bar.id='ctools';
  bar.style.cssText='position:absolute;z-index:22;left:10px;bottom:64px;display:flex;gap:3px;padding:3px;border-radius:10px;background:#1b1d23f2;border:1px solid #3a3d45;box-shadow:0 8px 22px #000a;direction:rtl';
  Object.keys(NAMES).forEach(function(k){
    var b=document.createElement('button'); b.type='button'; b.dataset.tool=k;
    b.title=NAMES[k];
    b.style.cssText='width:30px;height:26px;border-radius:7px;border:1px solid #33363e;background:#22242b;color:#cfd3da;font:700 13px/1 Cairo,sans-serif;cursor:pointer;padding:0';
    b.textContent=ICON[k];
    b.onclick=function(){ setTool(k) };
    bar.appendChild(b);
  });
  function mount(){ var p=document.getElementById('prev'); if(!p||document.getElementById('ctools'))return; p.appendChild(bar); paint(); }
  function paint(){
    Array.prototype.forEach.call(bar.children,function(b){
      var on=b.dataset.tool===T;
      b.style.background=on?'#2fd47a':'#22242b'; b.style.color=on?'#08130c':'#cfd3da'; b.style.borderColor=on?'#2fd47a':'#33363e';
    });
  }
  mount(); setTimeout(mount,800); setTimeout(mount,2500);

  /* إخفاء/إظهار المقابض حسب الأداة */
  var _sb=window.selBox;
  if(typeof _sb==='function'){
    window.selBox=function(){
      if(T==='rot'){
        var c=null;try{c=sel()}catch(e){}
        if(!c)return;
        var b=null;try{b=gbox(c)}catch(e){}
        if(!b)return;
        var k=kcss();
        cx.save();cx.setTransform(S.q,0,0,S.q,0,0);
        var tp=toWorld(b,0,-b.h/2), rp=toWorld(b,0,rotOff(b,k));
        cx.beginPath();cx.moveTo(tp[0],tp[1]);cx.lineTo(rp[0],rp[1]);cx.strokeStyle="#2fd47a";cx.lineWidth=1.2*k;cx.stroke();
        var rr=6.5*k;cx.beginPath();cx.arc(rp[0],rp[1],rr,Math.PI*0.25,Math.PI*1.9);cx.strokeStyle="#2fd47a";cx.lineWidth=1.8*k;cx.stroke();
        var ang=Math.PI*0.25,ax=rp[0]+rr*Math.cos(ang),ay=rp[1]+rr*Math.sin(ang);
        cx.beginPath();cx.moveTo(ax-3.2*k,ay-1.6*k);cx.lineTo(ax+1.2*k,ay-0.4*k);cx.lineTo(ax-1.6*k,ay+3.0*k);cx.closePath();cx.fillStyle="#2fd47a";cx.fill();
        cx.restore();return;
      }
      if(T==='sel'){
        var c2=null;try{c2=sel()}catch(e){}
        if(!c2)return;
        var b2=null;try{b2=gbox(c2)}catch(e){}
        if(!b2)return;
        var k2=kcss();
        cx.save();cx.setTransform(S.q,0,0,S.q,0,0);
        var p2=[[-1,-1],[1,-1],[1,1],[-1,1]].map(function(a){return toWorld(b2,a[0]*b2.w/2,a[1]*b2.h/2)});
        cx.lineWidth=1.2*k2;cx.strokeStyle="#2fd47a";cx.setLineDash([]);
        cx.beginPath();p2.forEach(function(q,i){i?cx.lineTo(q[0],q[1]):cx.moveTo(q[0],q[1])});cx.closePath();cx.stroke();
        cx.restore();return;
      }
      return _sb.apply(null,arguments);
    };
  }

  /* منع التقاط المقابض في وضع التحديد/التدوير */
  document.addEventListener('pointerdown',function(e){
    if(!e.target||e.target.id!=='cv')return;
    if(T==='scale'||T==='group')return;
    /* في وضع التدوير: نسمح فقط بالمقبض، وفي وضع التحديد: نمنع أي التقاط مقبض */
    if(T==='sel'){ window.__NO_HANDLES=1; setTimeout(function(){window.__NO_HANDLES=0},0) }
  },true);
})();

/* مؤشرات المقابض: تحريك / تكبير زاوية / تمديد حافة / تدوير */
(function(){
  if(window.__HCUR)return; window.__HCUR=1;
  var cvEl=document.getElementById('cv'); if(!cvEl)return;
  function setC(c){ if(cvEl.style.cursor!==c)cvEl.style.cursor=c }
  cvEl.addEventListener('pointermove',function(e){
    var tool=window.__CTOOL||'scale';
    var c=null;try{c=sel()}catch(_){}
    if(!c||!boxy(c)){setC('');return}
    var b=null;try{b=gbox(c)}catch(_){}
    if(!b){setC('');return}
    var r=cvEl.getBoundingClientRect();
    var x=(e.clientX-r.left)/r.width*S.w, y=(e.clientY-r.top)/r.height*S.h, k=kcss();
    var hs=hdPts(b);
    var near=function(p){return Math.hypot(x-p[0],y-p[1])<13*k};
    var rp=toWorld(b,0,rotOff(b,k));
    if(tool==='rot'){ setC(near(rp)?'grab':''); return }
    if(tool==='sel'){ setC(Math.abs(x-b.x)<b.w/2&&Math.abs(y-b.y)<b.h/2?'move':''); return }
    if(near(rp)){setC('grab');return}
    if(near(hs.c[0])||near(hs.c[2])){setC('nwse-resize');return}
    if(near(hs.c[1])||near(hs.c[3])){setC('nesw-resize');return}
    if(near(hs.e[0])||near(hs.e[1])){setC('ew-resize');return}
    if(near(hs.e[2])||near(hs.e[3])){setC('ns-resize');return}
    setC(Math.abs(x-b.x)<b.w/2&&Math.abs(y-b.y)<b.h/2?'move':'');
  },{passive:true});
})();

/* ---- إعدادات مقابض التحديد: حجم/سمك/لون/طول الخطوط/أيقونة التدوير/الشفافية + حفظ ---- */
(function(){
  if(window.__HCFGP)return; window.__HCFGP=1;
  var KEY='gmHandleCfg';
  var DEF={size:1,bw:1,color:'#2fd47a',edge:1,rot:1,dist:1,alpha:1};
  var CFG=Object.assign({},DEF);
  try{var s=JSON.parse(localStorage.getItem(KEY)||'{}');Object.keys(DEF).forEach(function(k){if(typeof s[k]==='number'||typeof s[k]==='string')CFG[k]=s[k]})}catch(e){}
  window.__HCFG=CFG;
  function save(){try{localStorage.setItem(KEY,JSON.stringify(CFG))}catch(e){}}
  window.__hcfg=function(){return CFG};

  var btn=null;
  var pnl=null;
  function row(label,key,min,max,step){
    var w=document.createElement('label'); w.style.cssText='display:flex;align-items:center;gap:6px;font:600 11px/1.3 Cairo,sans-serif;color:#cfd3da';
    var t=document.createElement('span'); t.textContent=label; t.style.cssText='flex:0 0 86px';
    var i=document.createElement('input'); i.type='range'; i.min=min; i.max=max; i.step=step; i.value=CFG[key]; i.style.cssText='flex:1';
    var v=document.createElement('b'); v.textContent=(typeof CFG[key]==='number'?CFG[key].toFixed(2):CFG[key]); v.style.cssText='flex:0 0 38px;text-align:center;font:700 10px/1 ui-monospace,monospace;color:#9aa1ad';
    i.oninput=function(){CFG[key]=parseFloat(i.value);v.textContent=CFG[key].toFixed(2);save();try{req()}catch(e){}};
    w.appendChild(t);w.appendChild(i);w.appendChild(v);return w;
  }
  function build(){
    pnl=document.createElement('div'); pnl.id='hcfg';
    pnl.className='sc';
    pnl.style.cssText='position:static;width:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:7px;padding:12px 14px;border-radius:12px;background:transparent;border:0;direction:rtl;margin:0 0 8px';
    var hd=document.createElement('div'); hd.textContent='إعدادات المقابض'; hd.style.cssText='font:800 11.5px/1.3 Cairo,sans-serif;color:#e3e6ec;display:flex;justify-content:space-between;align-items:center';
    pnl.appendChild(hd);
    pnl.appendChild(row('حجم المقبض','size',0.5,2.5,0.1));
    pnl.appendChild(row('سمك الحدود','bw',0.5,3,0.1));
    pnl.appendChild(row('طول خط الحافة','edge',0.4,2.5,0.1));
    pnl.appendChild(row('حجم أيقونة الدوران','rot',0.5,2.5,0.1));
    pnl.appendChild(row('بُعد أيقونة الدوران','dist',0.4,3,0.1));
    pnl.appendChild(row('الشفافية','alpha',0.2,1,0.05));
    var col=document.createElement('label'); col.style.cssText='display:flex;align-items:center;gap:6px;font:600 11px/1.3 Cairo,sans-serif;color:#cfd3da';
    var ct=document.createElement('span'); ct.textContent='لون الحدود'; ct.style.cssText='flex:0 0 86px';
    var ci=document.createElement('input'); ci.type='color'; ci.value=CFG.color; ci.style.cssText='flex:1;height:22px;background:transparent;border:0';
    ci.oninput=function(){CFG.color=ci.value;save();try{req()}catch(e){}};
    col.appendChild(ct);col.appendChild(ci);pnl.appendChild(col);
    var rs=document.createElement('button'); rs.type='button'; rs.textContent='رجّع الافتراضي';
    rs.style.cssText='margin-top:2px;height:24px;border-radius:7px;border:1px solid #33363e;background:#22242b;color:#cfd3da;font:700 11px/1 Cairo;cursor:pointer';
    rs.onclick=function(){Object.keys(DEF).forEach(function(k){CFG[k]=DEF[k]});save();pnl.remove();pnl=null;build();try{req()}catch(e){}};
    pnl.appendChild(rs);
  }
  function mount(){
    var sp=document.getElementById('setPanel');
    if(!sp)return;
    var vis=getComputedStyle(sp).display!=='none'&&sp.offsetHeight>100;
    if(!vis)return;
    var host=sp.querySelector('.setBody')||document.getElementById('setBody')||sp;
    if(!pnl)build();
    if(pnl.parentNode!==host)host.appendChild(pnl);
  }
  setInterval(mount,600); mount();
})();

/* ---- كروب حقيقي: تجميع/فك تجميع، بيتحفظ مع المشروع، وأي عضو بيحدد المجموعة كلها ---- */
(function(){
  if(window.__GMGROUP)return; window.__GMGROUP=1;
  function ensure(){ if(!Array.isArray(S.groups))S.groups=[]; }
  window.gmGroupOf=function(id){
    ensure();
    for(var i=0;i<S.groups.length;i++){ if(S.groups[i].ids.indexOf(id)>=0) return S.groups[i] }
    return null;
  };
  window.gmGroup=function(){
    var L=[];try{L=mselList()}catch(e){}
    if(L.length<2)return toast('اختار عنصرين على الأقل');
    ensure();
    var ids=L.map(function(c){return c.id});
    S.groups.forEach(function(g){ g.ids=g.ids.filter(function(x){return ids.indexOf(x)<0}) });
    S.groups=S.groups.filter(function(g){return g.ids.length>1});
    S.groups.push({id:(S.gid=(S.gid||1)+1),n:'مجموعة '+(S.groups.length+1),ids:ids});
    try{snap()}catch(e){}
    try{buildTL();insp();req()}catch(e){}
    toast('اتجمعوا في مجموعة ('+ids.length+' عناصر) — Ctrl+G');
  };
  window.gmUngroup=function(c){
    ensure();
    var g=gmGroupOf((c&&c.id)||((sel()||{}).id));
    if(!g)return toast('العنصر مش جوه مجموعة');
    S.groups=S.groups.filter(function(x){return x!==g});
    try{snap()}catch(e){}
    try{buildTL();insp();req()}catch(e){}
    toast('اتفكت المجموعة');
  };
  /* توسيع التحديد لأعضاء المجموعة عند الضغط على أي عضو */
  var _sf=window.selFast;
  if(typeof _sf==='function'){
    window.selFast=function(id){
      _sf(id);
      try{ var g=gmGroupOf(id); if(g){ S.msel=g.ids.slice(); } }catch(e){}
    };
  }
  /* بنود القايمة */
  var _cm=window.showCM;
  if(typeof _cm==='function'&&!_cm.__grp){
    window.showCM=function(x,y,c){
      _cm.apply(null,arguments);
      try{
        var cm=document.getElementById('cm'); if(!cm||!c)return;
        var mk=function(label,fn,key){
          var b=document.createElement('button'); b.type='button';
          b.innerHTML='<span>'+label+'</span>'+(key?'<i style="font-style:normal;color:#8b909b;font-size:10px">'+key+'</i>':'');
          b.onclick=function(){try{hideCM()}catch(e){};fn()};
          cm.insertBefore(b,cm.firstChild);
        };
        if(gmGroupOf(c.id))mk('فك التجميع',function(){gmUngroup(c)},'Ctrl+U');
        else if((S.msel||[]).length>1)mk('تجميع',function(){gmGroup()},'Ctrl+G');
      }catch(e){}
    };
    window.showCM.__grp=1;
  }
  document.addEventListener('keydown',function(e){
    if(!(e.ctrlKey||e.metaKey))return;
    var k=String(e.key||'').toLowerCase();
    if(k!=='g'&&k!=='u')return;
    var t=e.target&&e.target.tagName; if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT')return;
    e.preventDefault(); e.stopPropagation();
    if(k==='g')gmGroup(); else gmUngroup(sel());
  },true);
})();

/* ---- مسافات متساوية بين البانلات زي كمتازيا ---- */
(function(){
  if(window.__GMGAPS)return; window.__GMGAPS=1;
  var st=document.createElement('style'); st.id='gmGaps';
  st.textContent=
   '@media(min-width:821px){'+
   'html #app{gap:8px!important;padding:8px!important;box-sizing:border-box!important}'+
   'html #app>#prev,html #app>#insp,html #app>#lib,html #app>#tl{border-radius:10px!important;overflow:hidden!important}'+
   'html #app>#tl{margin-top:2px!important}'+
   'html #insp{border-radius:10px!important}'+
   '}';
  document.head.appendChild(st);
})();

/* ---- إعدادات مركزية بإصدار + ترحيل (GMS) — أي إعداد جديد يتسجل هنا قبل ما يتستخدم ---- */
(function(){
  if(window.GMS)return;
  var KEY='goby.settings';
  var SCHEMA={
    v:2,
    defaults:{
      'handle.size':1,'handle.bw':1,'handle.color':'#2fd47a','handle.edge':1,
      'handle.rot':1,'handle.dist':1,'handle.alpha':1,
      'canvas.tool':'scale',
      'panel.rightTab':'set',
      'panel.leftOpen':1,'panel.rightOpen':1,'panel.inspW':300
    }
  };
  var vals=Object.assign({},SCHEMA.defaults);
  function load(){
    var raw=null;try{raw=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
    if(raw&&raw.v===SCHEMA.v&&raw.values){Object.keys(SCHEMA.defaults).forEach(function(k){if(raw.values[k]!==undefined)vals[k]=raw.values[k]});return}
    /* ترحيل من المفاتيح القديمة */
    try{
      var old=JSON.parse(localStorage.getItem('gmHandleCfg')||'{}');
      ['size','bw','color','edge','rot','dist','alpha'].forEach(function(k){if(old[k]!==undefined)vals['handle.'+k]=old[k]});
    }catch(e){}
    try{var t=localStorage.getItem('gmCanvasTool');if(t)vals['canvas.tool']=t}catch(e){}
    try{var r=localStorage.getItem('gmRightTab');if(r)vals['panel.rightTab']=r}catch(e){}
    save();
  }
  function save(){try{localStorage.setItem(KEY,JSON.stringify({v:SCHEMA.v,values:vals}))}catch(e){}}
  window.GMS={
    version:SCHEMA.v,
    defaults:function(){return Object.assign({},SCHEMA.defaults)},
    get:function(k){return vals[k]!==undefined?vals[k]:SCHEMA.defaults[k]},
    set:function(k,v){ if(SCHEMA.defaults[k]===undefined)return false; vals[k]=v; save(); return true },
    all:function(){return Object.assign({},vals)},
    reset:function(){vals=Object.assign({},SCHEMA.defaults);save()}
  };
  load();
  /* مزامنة الإعدادات القديمة مع الوحدات اللي بتقراها */
  try{
    if(window.__HCFG){window.__HCFG.size=GMS.get('handle.size');window.__HCFG.bw=GMS.get('handle.bw');window.__HCFG.color=GMS.get('handle.color');window.__HCFG.edge=GMS.get('handle.edge');window.__HCFG.rot=GMS.get('handle.rot');window.__HCFG.dist=GMS.get('handle.dist');window.__HCFG.alpha=GMS.get('handle.alpha')}
    if(window.__setCTool&&GMS.get('canvas.tool'))window.__setCTool(GMS.get('canvas.tool'));
  }catch(e){}
})();

/* ---- شيل شريط الأوامر وزر سيكربتس من الواجهة (وظائفهم: شريط الأوامر بيتنقل لإعدادات البرنامج) ---- */
(function(){
  if(window.__GMHIDE)return; window.__GMHIDE=1;
  var st=document.createElement('style'); st.id='gmHideCss';
  st.textContent='#asstIn,#asstGo,#asstBar,.asstBar,.asst,.arow,#nestBtn{display:none!important}'+
   'html body #asstWrap,html body .asstWrap{display:none!important}'+
   'html body #prev>#asst,html body #prev .asst{display:none!important}';
  document.head.appendChild(st);
  function sweep(){
    try{
      document.querySelectorAll('#prev button,#prev div,#prev span').forEach(function(e){
        var t=(e.textContent||'').trim();
        if(t==='سيكربتس'||t==='سكريبتس'){ e.style.display='none'; var p=e.parentElement; if(p&&p.id!=='prev'&&p.children.length<4)p.style.display='none'; }
      });
      ['asstIn','asstGo'].forEach(function(id){var e=document.getElementById(id);if(e){var p=e.parentElement;if(p&&p.id!=='prev'&&p.id!=='app'&&p.children.length<=2)p.style.display='none'}});
      document.querySelectorAll('#prev *').forEach(function(e){var t=(e.textContent||'').trim();var ti=(e.getAttribute&&(e.getAttribute('title')||e.getAttribute('aria-label')))||'';var cl=String(e.className||'');if(t.indexOf('سيكر')>=0||ti.indexOf('سيكر')>=0||/script/i.test(cl)){e.style.display='none'}});
    }catch(e){}
  }
  sweep(); setInterval(sweep,800);
})();

/* ---- سكشن «المساعد والتسلسل» جوه إعدادات البرنامج (الوظيفة محفوظة، الواجهة الرئيسية نضيفة) ---- */
(function(){
  if(window.__GMSEC)return; window.__GMSEC=1;
  var box=null;
  function build(){
    box=document.createElement('div'); box.id='gmAssistSec'; box.className='sc';
    box.style.cssText='display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:12px;direction:rtl;margin:0 0 8px';
    box.innerHTML='<h4 style="margin:0;font:800 12px/1.4 Cairo,sans-serif">المساعد والتسلسل</h4>'+
      '<p style="margin:0;font:400 11px/1.6 Cairo,sans-serif;color:#8b909b">الوظيفتين دول اتشالوا من الواجهة الرئيسية. شغّالين من هنا.</p>';
    var row=document.createElement('div'); row.style.cssText='display:flex;gap:6px';
    var inp=document.createElement('input'); inp.type='text'; inp.placeholder='اكتب أمر… مثال: روح لـ 10';
    inp.style.cssText='flex:1;height:30px;border-radius:8px;border:1px solid #33363e;background:#14161c;color:#e3e6ec;padding:0 8px;font:600 12px/1 Cairo,sans-serif';
    var go=document.createElement('button'); go.type='button'; go.textContent='نفّذ';
    go.style.cssText='height:30px;padding:0 14px;border-radius:8px;border:1px solid #2fd47a;background:#2fd47a;color:#08130c;font:800 12px/1 Cairo,sans-serif;cursor:pointer';
    go.onclick=function(){
      try{
        var a=document.getElementById('asstIn'), b=document.getElementById('asstGo');
        if(!a||!b)return;
        a.value=inp.value; a.dispatchEvent(new Event('input',{bubbles:true}));
        b.click();
      }catch(e){}
    };
    row.appendChild(inp); row.appendChild(go); box.appendChild(row);
    var seq=document.createElement('button'); seq.type='button'; seq.textContent='تسلسل / سيكوينس';
    seq.style.cssText='height:30px;padding:0 14px;border-radius:8px;border:1px solid #33363e;background:#22242b;color:#dfe2e8;font:700 12px/1 Cairo,sans-serif;cursor:pointer;align-self:flex-start';
    seq.onclick=function(){ try{var n=document.getElementById('nestBtn'); if(n)n.click()}catch(e){} };
    box.appendChild(seq);
  }
  function mount(){
    var sp=document.getElementById('setPanel'); if(!sp)return;
    if(getComputedStyle(sp).display==='none'||sp.offsetHeight<100)return;
    var host=sp.querySelector('.setBody')||document.getElementById('setBody'); if(!host)return;
    if(!box)build();
    if(box.parentNode!==host)host.appendChild(box);
  }
  setInterval(mount,600); mount();
})();

/* ---- زر طي شريط النسخة (chevron) — الشريط مايتشالش، بيتطوى ويفتح ---- */
(function(){
  if(window.__GMVER)return; window.__GMVER=1;
  var KEY='gmVerCollapsed';
  var collapsed=false; try{collapsed=localStorage.getItem(KEY)==='1'}catch(e){}
  function findBar(){
    var els=Array.prototype.slice.call(document.querySelectorAll('#top *,body>div,body>*'));
    for(var i=0;i<els.length;i++){
      var e=els[i]; if(!e||e.id==='gmVerBtn')continue;
      var t=(e.textContent||'');
      if(t.length<160&&/v\d+\.\d+\.\d+/.test(t)&&e.offsetHeight>0&&e.offsetHeight<70&&e.children.length<=6)return e;
    }
    return null;
  }
  function apply(){
    var bar=findBar(); if(!bar)return;
    if(!document.getElementById('gmVerBtn')){
      var b=document.createElement('button'); b.id='gmVerBtn'; b.type='button'; b.title='طي/فتح شريط النسخة';
      b.style.cssText='width:20px;height:18px;border-radius:5px;border:1px solid #33363e;background:#22242b;color:#cfd3da;font:700 11px/1 Cairo,sans-serif;cursor:pointer;padding:0;margin-inline-start:4px;vertical-align:middle';
      b.onclick=function(){ collapsed=!collapsed; try{localStorage.setItem(KEY,collapsed?'1':'0')}catch(e){}; apply(); };
      bar.appendChild(b);
    }
    var btn=document.getElementById('gmVerBtn');
    if(btn){ btn.textContent=collapsed?'▸':'▾'; }
    Array.prototype.forEach.call(bar.childNodes,function(n){
      if(n===btn)return;
      if(n.nodeType===3){n.__gmHidden=collapsed; return}
      if(n.nodeType===1){ n.style.display=collapsed?'none':'' }
    });
    bar.style.height=collapsed?'18px':'';
    bar.style.minHeight=collapsed?'18px':'';
    bar.style.overflow=collapsed?'hidden':'';
    bar.style.padding=collapsed?'0 4px':'';
  }
  setInterval(apply,900); apply(); setTimeout(apply,1500); setTimeout(apply,3500);
})();

/* ---- توسيع بانل الخصائص بالسحب + حفظ العرض ---- */
(function(){
  if(window.__GMRES)return; window.__GMRES=1;
  var MIN=200,MAX=520;
  function cur(){ try{ return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--inspw'))||300 }catch(e){ return 300 } }
  function setW(px){ px=Math.max(MIN,Math.min(MAX,px)); document.documentElement.style.setProperty('--inspw',px+'px');
    try{var a=document.getElementById('app');var rtl=document.documentElement.dir==='rtl';
      if(a)a.style.gridTemplateColumns=rtl?(px+'px minmax(0,1fr) 76px'):('76px minmax(0,1fr) '+px+'px');
    }catch(e){}
    try{GMS&&GMS.set&&GMS.set('panel.inspW',px)}catch(e){} }
  function init(){
    var w=null; try{ w=GMS&&GMS.get&&GMS.get('panel.inspW') }catch(e){}
    if(!w){ try{ w=parseInt(localStorage.getItem('gmInspW'))||0 }catch(e){} }
    if(w)setW(w);
    var oldSt=document.getElementById('gmResCss'); if(oldSt)oldSt.remove();
    var st=document.createElement('style'); st.id='gmResCss';
    st.textContent=
     '@media(min-width:821px){'+
     'html:root{--inspw:'+(w||300)+'px}'+
     'html body[dir=ltr] #app{grid-template-columns:76px minmax(0,1fr) var(--inspw)!important}'+
     'html body[dir=rtl] #app{grid-template-columns:var(--inspw) minmax(0,1fr) 76px!important}'+
     'html body #insp{position:relative!important;height:100%!important}'+
     '#gmResize{position:absolute;top:0;bottom:0;width:8px;cursor:col-resize;z-index:30;background:transparent}'+
     'html[dir=ltr] #gmResize{right:0}html[dir=rtl] #gmResize{left:0}'+
     '#gmResize:hover{background:#2fd47a55}'+
     '}';
    document.head.appendChild(st);
    var insp=document.getElementById('insp'); if(!insp||document.getElementById('gmResize'))return;
    var h=document.createElement('div'); h.id='gmResize';
    h.onpointerdown=function(e){
      e.preventDefault(); h.setPointerCapture(e.pointerId);
      var x0=e.clientX, w0=insp.getBoundingClientRect().width;
      var ltr=document.documentElement.dir!=='rtl';
      var mv=function(ev){ var d=ev.clientX-x0; if(!ltr)d=-d; setW(w0+d); };
      var up=function(){ window.removeEventListener('pointermove',mv); window.removeEventListener('pointerup',up); try{localStorage.setItem('gmInspW',String(cur()))}catch(e){}; try{req()}catch(e){} };
      window.addEventListener('pointermove',mv); window.addEventListener('pointerup',up);
    };
    insp.appendChild(h);
  }
  setInterval(init,1000); init(); setTimeout(init,1500);
})();

/* ---- منطقة سحب/إفلات في المسافة بين المكتبة والمعاينة ---- */
(function(){
  if(window.__GMDROP)return; window.__GMDROP=1;
  var strip=null;
  function inGap(x,y){
    var lib=document.getElementById('lib'), prev=document.getElementById('prev');
    if(!lib||!prev)return false;
    var a=lib.getBoundingClientRect(), b=prev.getBoundingClientRect();
    var left=Math.min(a.right,b.right), right=Math.max(a.left,b.left);
    var top=Math.min(a.top,b.top), bottom=Math.max(a.bottom,b.bottom);
    var l=Math.min(a.right,b.right), r=Math.max(a.left,b.left);
    return x>=l-6 && x<=r+6 && y>=top && y<=bottom;
  }
  function ensureStrip(){
    if(strip)return strip;
    strip=document.createElement('div'); strip.id='gmDropStrip';
    strip.style.cssText='position:fixed;z-index:25;pointer-events:none;display:none;border-radius:8px;background:#2fd47a22;border:1px dashed #2fd47a';
    document.body.appendChild(strip); return strip;
  }
  function show(x,y){
    var lib=document.getElementById('lib'), prev=document.getElementById('prev'); if(!lib||!prev)return;
    var a=lib.getBoundingClientRect(), b=prev.getBoundingClientRect();
    var s=ensureStrip();
    s.style.left=Math.min(a.right,b.right)+'px';
    s.style.width=Math.max(4,Math.abs(a.left-b.right))+'px';
    s.style.top=Math.min(a.top,b.top)+'px';
    s.style.height=Math.max(a.height,b.height)+'px';
    s.style.display='block';
  }
  function hide(){ if(strip)strip.style.display='none' }
  document.addEventListener('dragstart',function(){ setTimeout(function(){ if(window.__TILEDRAG)show() },0) },true);
  document.addEventListener('dragend',hide,true);
  document.addEventListener('dragover',function(e){
    if(!window.__TILEDRAG)return;
    if(!inGap(e.clientX,e.clientY)){hide();return}
    e.preventDefault(); e.dataTransfer.dropEffect='copy'; show();
  },true);
  document.addEventListener('drop',function(e){
    if(!window.__TILEDRAG)return;
    if(!inGap(e.clientX,e.clientY))return;
    e.preventDefault(); e.stopPropagation(); hide();
    var d=window.__TILEDRAG; window.__TILEDRAG=null;
    try{ if(typeof d.fn==='function'){ d.fn(); try{toast('اتضاف من منطقة السحب: '+(d.label||''))}catch(_){} } }catch(err){}
  },true);
})();
/* شريط أدوات التايم لاين في سطر واحد دايمًا */
(function(){ if(window.__TLNOWRAP)return; window.__TLNOWRAP=1;
 var st=document.createElement('style'); st.id='tlNowrap';
 st.textContent='html body #tlbar{flex-wrap:nowrap!important;overflow:visible!important;white-space:nowrap!important}'+
  'html body #tlbar>button,html body #tlbar>select,html body #tlbar>span{flex:0 0 auto!important;white-space:nowrap!important}'+
  'html body #tlbar{padding:2px 4px!important;gap:3px!important}'+
  'html body #tlbar>button{padding:2px 6px!important;font-size:11px!important}'+
  'html body #tlbar>button.tlHide{display:inline-flex!important}';
 document.head.appendChild(st);
})();

/* شريط الحالة (ساعات العمل) كان متراكب على المحتوى — يتحط في الركن الشمال تحت بحجم صغير */
(function(){ if(window.__GMSTAT)return; window.__GMSTAT=1;
 var st=document.createElement('style'); st.id='gmStatCss';
 st.textContent='#statsBar,#workStats,.workstats,.statusbar,#statusBar{left:10px!important;right:auto!important;bottom:6px!important;top:auto!important;font-size:9.5px!important;opacity:.75;pointer-events:none;z-index:5!important;background:transparent!important}';
 document.head.appendChild(st);
 function sweep(){ try{ document.querySelectorAll('div,span').forEach(function(e){ var t=(e.textContent||''); if(t.length<80&&/ساعات العمل/.test(t)&&e.children.length<=4){ e.style.cssText+=';position:fixed!important;left:10px!important;right:auto!important;bottom:6px!important;top:auto!important;font-size:9.5px!important;opacity:.7;pointer-events:none;z-index:5!important;background:transparent!important'; } }); }catch(e){} }
 sweep(); setInterval(sweep,1200);
})();


/* ---- تكبير بانل الخصائص لطول البرنامج (زر ⤢ أو دبل كليك على الهيدر) + التايم لاين يقف قبله 8px ---- */
(function(){
  if(window.__GMTALL)return; window.__GMTALL=1;
  var KEY='gmInspTall';
  function on(){ try{ return localStorage.getItem(KEY)==='1' }catch(e){ return false } }
  function apply(v){
    document.body.classList.toggle('gmInspTall',!!v);
    try{ localStorage.setItem(KEY,v?'1':'0') }catch(e){}
    try{ GMS&&GMS.set&&GMS.set('panel.inspTall',!!v) }catch(e){}

    var rebuild=function(){ try{ buildTL() }catch(e){}; try{ req() }catch(e){} };
    rebuild(); setTimeout(rebuild,120); setTimeout(rebuild,420);
    var syncLbl=function(){ try{[].slice.call(document.querySelectorAll('#tlbar input')).forEach(function(n){ if(n.type!=='range') n.value=Math.round(S.zoom); });}catch(e){} };
    setTimeout(syncLbl,80); setTimeout(syncLbl,300); setTimeout(syncLbl,700);
  }
  window.gmInspTall=function(v){ apply(v===undefined?!on():!!v); return on(); };
  var st=document.createElement('style'); st.id='gmTallCss';
  st.textContent=[
   'body.gmInspTall #insp{grid-row:3 / 5!important;height:100%!important;align-self:stretch!important}',
   'body.gmInspTall #tl{grid-column:1 / 3!important;width:auto!important;margin-right:0!important}',
   'body.gmInspTall #tlwrap{max-height:none!important}',
   'body.gmInspTall #tlbar{flex-wrap:nowrap!important;overflow:visible!important}',
   'body.gmInspTall #tlbar{gap:1px!important;padding:1px 3px!important;flex-wrap:wrap!important;row-gap:2px!important}',
   'body.gmInspTall #tlbar>button{padding:1px 4px!important;font-size:10px!important;min-width:0!important;gap:2px!important}',
   'body.gmInspTall #tlbar>button span{font-size:10px!important}',
   'body.gmInspTall #tlbar>input[type=range]{flex:0 0 84px!important;min-width:84px!important}',
   'body.gmInspTall #tlbar>input[type=number]{width:44px!important;min-width:44px!important}',
   'body.gmInspTall #tlbar>select{font-size:10px!important;padding:1px 4px!important}',
   'body.gmInspTall #tlbar>button.tlHide{display:inline-flex!important}',
   'body.gmInspTall #tlbar.tlExpanded{flex-wrap:wrap!important;height:auto!important;row-gap:3px!important}',
   '#gmTallBtn{margin-inline-start:6px;width:22px;height:22px;border-radius:6px;border:1px solid #33363e;background:#22242b;color:#cfd3da;font:700 13px/1 Cairo,sans-serif;cursor:pointer;flex:0 0 auto;padding:0}',
   '#gmTallBtn:hover{background:#2a2d36;color:#2fd47a}'
  ].join('');
  document.head.appendChild(st);
  function mount(){
    var top=document.querySelector('#insp .inspTop'); if(!top)return;
    if(!document.getElementById('gmTallBtn')){
      var b=document.createElement('button'); b.id='gmTallBtn'; b.type='button';
      b.textContent='\u2922';
      b.title='\u062a\u0643\u0628\u064a\u0631 \u0627\u0644\u0628\u0627\u0646\u0644 \u0644\u0637\u0648\u0644 \u0627\u0644\u0628\u0631\u0646\u0627\u0645\u062c (\u062f\u0628\u0644 \u0643\u0644\u064a\u0643 \u0639\u0644\u0649 \u0627\u0644\u0647\u064a\u062f\u0631)';
      b.onclick=function(e){ e.stopPropagation(); apply(!on()); };
      top.appendChild(b);
      top.addEventListener('dblclick',function(e){ if(e.target&&e.target.closest&&e.target.closest('button'))return; apply(!on()); });
    }
  }
  function boot(){ mount(); document.body.classList.toggle('gmInspTall',on()); }
  setInterval(function(){ mount(); var v=on(); if(document.body.classList.contains('gmInspTall')!==v) document.body.classList.toggle('gmInspTall',v); },900);
  boot(); setTimeout(boot,1200);
  function syncExpanded(){ try{ var m=document.getElementById('tlMore'), b=document.getElementById('tlbar'); if(m&&b) b.classList.toggle('tlExpanded', m.textContent!=='\u22ef'); }catch(e){} }
  setInterval(syncExpanded,700);

})();

/* ---- selects الإعدادات: كانت بتظهر كمستطيل فاضي (نص بلون الخلفية) ---- */
(function(){ if(window.__GMSIN)return; window.__GMSIN=1;
 var st=document.createElement('style'); st.id='gmSinCss';
 st.textContent='html body #setBody select.sin,html body .spc select.sin,html body #setPanel select.sin{color:#e6e8ee!important;-webkit-text-fill-color:#e6e8ee!important;background:#17181b!important;border:1px solid #3a3e48!important;border-radius:8px!important;appearance:auto!important;-webkit-appearance:auto!important;padding:3px 8px!important;min-width:150px!important;height:26px!important;font:600 11.5px/1.2 Cairo,sans-serif!important;text-indent:0!important;line-height:20px!important}html body select.sin option{color:#e6e8ee!important;background:#17181b!important}';
 document.head.appendChild(st);
})();

/* ---- إصلاح هندسة شريط الفراغ + مسار إفلات احتياطي على window ---- */
(function(){ if(window.__GMDROP2)return; window.__GMDROP2=1;
 function gap(){ var lib=document.getElementById('lib'), prev=document.getElementById('prev'); if(!lib||!prev)return null;
   var a=lib.getBoundingClientRect(), b=prev.getBoundingClientRect();
   var l=a.right, r=b.left; if(r<l){var t=l;l=r;r=t}
   return {l:l,r:r,top:Math.min(a.top,b.top),h:Math.max(a.height,b.height)}; }
 function fixStrip(){ var s=document.getElementById('gmDropStrip'), g=gap(); if(!s||!g)return;
   if(getComputedStyle(s).display==='none')return;
   s.style.left=g.l+'px'; s.style.width=Math.max(4,g.r-g.l)+'px'; s.style.top=g.top+'px'; s.style.height=g.h+'px'; }
 setInterval(fixStrip,120);
 function inGap(x,y){ var g=gap(); if(!g)return false; return x>=g.l-8 && x<=g.r+8 && y>=g.top && y<=g.top+g.h; }
 window.addEventListener('drop',function(e){ if(!window.__TILEDRAG)return; if(!inGap(e.clientX,e.clientY))return;
   e.preventDefault(); var d=window.__TILEDRAG; window.__TILEDRAG=null;
   var s=document.getElementById('gmDropStrip'); if(s)s.style.display='none';
   try{ if(typeof d.fn==='function'){ d.fn(); try{toast('اتضاف من منطقة السحب: '+(d.label||''))}catch(_){} } }catch(err){}
 },false);
})();


/* ---- محرر المنحنى والكي فريمز: صوت/سرعة/بان/شفافية/حجم/دوران لأي عنصر ---- */
(function(){
  if(window.__GMCURVE)return; window.__GMCURVE=1;
  var PROPS=[['vol','الصوت',0,2],['speed','السرعة',0.25,4],['x','الموضع X',0,1],['y','الموضع Y',0,1],['op','الشفافية',0,1],['sc','الحجم',0.1,3],['rot','الدوران',-180,180]];
  var cur='vol', wrap=null, cv=null, g=null, dragIdx=-1, hoverIdx=-1;
  function selC(){ try{ return (typeof sel==='function')?sel():null }catch(e){ return null } }
  function prop(){ for(var i=0;i<PROPS.length;i++) if(PROPS[i][0]===cur) return PROPS[i]; return PROPS[0] }
  function baseVal(c,k){ try{ return kfVal(c,k,0) }catch(e){ return 0 } }
  function arr(c,make){ c.kf=c.kf||{}; if(!c.kf[cur]&&make){ c.kf[cur]=[[0,baseVal(c,cur)],[c.dur,baseVal(c,cur)]] } return c.kf[cur]||[] }
  function clampN(v,a,b){ return Math.max(a,Math.min(b,v)) }
  function px2t(x,c){ var r=cv.getBoundingClientRect(); return clampN((x-r.left)/r.width,0,1)*c.dur }
  function px2v(y){ var r=cv.getBoundingClientRect(), P=prop(); var f=clampN((y-r.top)/r.height,0,1); return P[3]-(P[3]-P[2])*f }
  function draw(){
    var c=selC(); if(!cv) return; var r=cv.getBoundingClientRect(); if(!r.width) return;
    var dpr=window.devicePixelRatio||1; cv.width=Math.round(r.width*dpr); cv.height=Math.round(r.height*dpr);
    g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,r.width,r.height);
    g.fillStyle='#14161b'; g.fillRect(0,0,r.width,r.height);
    var P=prop();
    g.strokeStyle='#23262e'; g.lineWidth=1;
    for(var i=0;i<=4;i++){ var yy=Math.round(i*r.height/4)+0.5; g.beginPath(); g.moveTo(0,yy); g.lineTo(r.width,yy); g.stroke() }
    for(var j=0;j<=6;j++){ var xx=Math.round(j*r.width/6)+0.5; g.beginPath(); g.moveTo(xx,0); g.lineTo(xx,r.height); g.stroke() }
    g.fillStyle='#8b90a0'; g.font='9px Cairo,sans-serif'; g.textAlign='left';
    g.fillText(String(P[3]),3,10); g.fillText(String(P[2]),3,r.height-3);
    if(!c){ g.fillStyle='#6b7080'; g.textAlign='center'; g.fillText('اختار عنصر الأول',r.width/2,r.height/2); return }
    var a=arr(c,false), dur=c.dur||1;
    function X(t){ return t/dur*r.width }
    function Y(v){ return r.height-((v-P[2])/(P[3]-P[2]||1))*r.height }
    g.strokeStyle='#2fd47a'; g.lineWidth=2; g.beginPath();
    if(!a.length){ var v0=baseVal(c,cur); g.moveTo(0,Y(v0)); g.lineTo(r.width,Y(v0)) }
    else{
      g.moveTo(0,Y(kfVal(c,cur,0)));
      for(var t=0;t<=dur;t+=dur/60){ g.lineTo(X(t),Y(kfVal(c,cur,t))) }
    }
    g.stroke();
    if(a.length){
      a.forEach(function(k,i){
        var x=X(k[0]), y=Y(k[1]), rr=(i===dragIdx||i===hoverIdx)?5.5:4;
        g.beginPath(); g.fillStyle=i===dragIdx?'#ffd166':'#c4b5fd'; g.arc(x,y,rr,0,Math.PI*2); g.fill();
        g.strokeStyle='#0b0c10'; g.lineWidth=1; g.stroke();
      });
    }
    var ct=clampN(S.t-c.start,0,c.dur), cvv=kfVal(c,cur,ct);
    g.strokeStyle='#ffffff55'; g.beginPath(); g.moveTo(X(ct),0); g.lineTo(X(ct),r.height); g.stroke();
    g.fillStyle='#e6e8ee'; g.textAlign='right'; g.fillText(P[1]+' = '+(Math.round(cvv*100)/100)+'  ◆ '+(a?a.length:0),r.width-4,10);
  }
  function hit(x,y){
    var c=selC(); if(!c) return -1; var a=arr(c,false), r=cv.getBoundingClientRect(), P=prop(), dur=c.dur||1;
    for(var i=0;i<a.length;i++){
      var px=a[i][0]/dur*r.width, py=r.height-((a[i][1]-P[2])/(P[3]-P[2]||1))*r.height;
      if(Math.abs(px-(x-r.left))<7 && Math.abs(py-(y-r.top))<7) return i;
    }
    return -1;
  }
  function setPt(c,i,t,v){
    var a=arr(c,true), P=prop(); v=clampN(v,P[2],P[3]);
    a[i][0]=clampN(t,0,c.dur); a[i][1]=v;
    a.sort(function(p,q){return p[0]-q[0]});
    try{ buildTL() }catch(e){}; try{ req() }catch(e){}
  }
  function build(){
    var insp=document.getElementById('insp'); if(!insp) return;
    if(document.getElementById('gmcWrap')){ wrap=document.getElementById('gmcWrap'); cv=document.getElementById('gmcCv'); g=cv.getContext('2d'); return }
    wrap=document.createElement('div'); wrap.id='gmcWrap';
    wrap.style.cssText='direction:rtl;margin:6px 8px 10px;padding:8px;border:1px solid #2a2d36;border-radius:10px;background:#101216';
    var hd=document.createElement('div'); hd.textContent='محرر المنحنى والكي فريمز';
    hd.style.cssText='font:800 11.5px/1.4 Cairo,sans-serif;color:#e3e6ec;margin-bottom:6px';
    wrap.appendChild(hd);
    var chips=document.createElement('div'); chips.style.cssText='display:flex;flex-wrap:wrap;gap:3px;margin-bottom:6px';
    PROPS.forEach(function(P){
      var b=document.createElement('button'); b.type='button'; b.textContent=P[1]; b.dataset.p=P[0];
      b.style.cssText='font:700 10px/1 Cairo,sans-serif;padding:4px 6px;border-radius:6px;border:1px solid #33363e;background:#22242b;color:#cfd3da;cursor:pointer';
      b.onclick=function(){ cur=P[0]; syncChips(); draw() };
      chips.appendChild(b);
    });
    wrap.appendChild(chips);
    cv=document.createElement('canvas'); cv.id='gmcCv';
    cv.style.cssText='width:100%;height:120px;display:block;border-radius:8px;cursor:crosshair';
    wrap.appendChild(cv); g=cv.getContext('2d');
    var row=document.createElement('div'); row.style.cssText='display:flex;gap:4px;margin-top:6px';
    function mk(t,fn,tip){ var b=document.createElement('button'); b.type='button'; b.textContent=t; b.title=tip||t;
      b.style.cssText='flex:1;font:700 10px/1 Cairo,sans-serif;padding:5px 4px;border-radius:6px;border:1px solid #33363e;background:#22242b;color:#cfd3da;cursor:pointer';
      b.onclick=fn; row.appendChild(b); return b }
    mk('◆ أضف عند المؤشر',function(){
      var c=selC(); if(!c) return;
      var lt=clampN(S.t-c.start,0,c.dur); var a=arr(c,true);
      try{ snap() }catch(e){}
      if(a.some(function(k){return Math.abs(k[0]-lt)<0.02})) return;
      a.push([lt,kfVal(c,cur,lt),'ease']); a.sort(function(p,q){return p[0]-q[0]});
      try{ buildTL() }catch(e){}; try{ req() }catch(e){}; draw();
    });
    mk('بداية/نهاية',function(){ var c=selC(); if(!c) return; try{ snap() }catch(e){}
      var v=kfVal(c,cur,0); c.kf=c.kf||{}; c.kf[cur]=[[0,v], [c.dur,v]];
      try{ buildTL() }catch(e){}; try{ req() }catch(e){}; draw();
    });
    mk('امسح',function(){ var c=selC(); if(!c) return; try{ snap() }catch(e){}
      if(c.kf) delete c.kf[cur]; if(c.kf&&!Object.keys(c.kf).length) delete c.kf;
      try{ buildTL() }catch(e){}; try{ req() }catch(e){}; draw();
    });
    wrap.appendChild(row);
    var tip=document.createElement('div'); tip.id='gmcTip';
    tip.style.cssText='font:600 9.5px/1.4 Cairo,sans-serif;color:#8b90a0;margin-top:5px';
    tip.textContent='اسحب النقطة لتغيير الوقت والقيمة · دبل كليك على النقطة يمسحها · كليك فاضي يضيف نقطة';
    wrap.appendChild(tip);
    insp.appendChild(wrap);
    function syncChips(){ [].slice.call(chips.children).forEach(function(b){ var on=b.dataset.p===cur;
      b.style.background=on?'#2fd47a':'#22242b'; b.style.color=on?'#08120c':'#cfd3da' }) }
    syncChips();
    cv.addEventListener('pointerdown',function(e){
      var c=selC(); if(!c) return;
      var i=hit(e.clientX,e.clientY);
      if(i>=0){ dragIdx=i; cv.setPointerCapture(e.pointerId); draw(); return }
      try{ snap() }catch(e){}
      var a=arr(c,true), t=px2t(e.clientX,c), v=px2v(e.clientY);
      a.push([t,v,'ease']); a.sort(function(p,q){return p[0]-q[0]});
      dragIdx=a.findIndex(function(k){return Math.abs(k[0]-t)<1e-6});
      try{ buildTL() }catch(e){}; try{ req() }catch(e){}; draw();
    });
    cv.addEventListener('pointermove',function(e){
      if(dragIdx<0){ var h=hit(e.clientX,e.clientY); if(h!==hoverIdx){ hoverIdx=h; draw() } return }
      var c=selC(); if(!c) return;
      setPt(c,dragIdx,px2t(e.clientX,c),px2v(e.clientY)); draw();
    });
    cv.addEventListener('pointerup',function(e){ if(dragIdx>=0){ dragIdx=-1; try{snap()}catch(_){} draw() } });
    cv.addEventListener('dblclick',function(e){
      var c=selC(); if(!c) return; var i=hit(e.clientX,e.clientY); if(i<0) return;
      var a=arr(c,false); if(a.length<=1) return;
      try{ snap() }catch(_){}
      a.splice(i,1); try{ buildTL() }catch(_){}; try{ req() }catch(_){}; draw();
    });
    window.addEventListener('resize',function(){ setTimeout(draw,80) });
  }
  setInterval(function(){ build(); draw() },700);
  build(); setTimeout(function(){ build(); draw() },1200);
})();


/* ---- قالب «دوبلاج كوميدى»: مشهد جاهز بمقاسات مأخوذة بالبكسل من الفيديو المرجعي ---- */
(function(){
  if(window.__GMDUBTPL)return; window.__GMDUBTPL=1;
  var NAME='دوبلاج كوميدى';
  var RULES=[
    'دوبلاج عامية بالكامل زي حوار المشهد.',
    'لكل شخصية صوت من نفس جنسها: Fenrir للأثقل، Puck للأصغر.',
    'كل جملة على حركة شفايفها في الصورة.',
    'الصوت الأصلي بيتشال (mute) قبل التصدير.',
    'الصورة copy بدون إعادة ترميز.',
    'أقصى سرعة للتسريع ١٫٣٥×.'
  ];
  function loadImg(src){ return new Promise(function(res){ var i=new Image(); i.onload=function(){res(i)}; i.onerror=function(){res(null)}; i.src=src }) }
  function toastIt(t){ try{ toast(t) }catch(e){} }
  function notesOverlay(){
    var old=document.getElementById('gmDubNotes'); if(old){old.remove();return}
    var o=document.createElement('div'); o.id='gmDubNotes';
    o.style.cssText='position:fixed;inset:0;z-index:9999;background:#000000aa;display:flex;align-items:center;justify-content:center;direction:rtl';
    var c=document.createElement('div');
    c.style.cssText='width:min(520px,92vw);max-height:80vh;overflow:auto;background:#161a20;border:1px solid #2a2f38;border-radius:14px;padding:16px 18px;color:#e6e8ee;font:600 13px/1.8 Cairo,sans-serif';
    c.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'+
      '<b style="font:800 15px Cairo,sans-serif">قواعد «'+NAME+'»</b>'+
      '<button id="gmDubX" style="background:#23272f;border:0;color:#cfd3da;border-radius:8px;padding:3px 10px;cursor:pointer;font:800 14px Cairo">×</button></div>'+
      '<ol style="margin:0;padding-inline-start:18px">'+RULES.map(function(r){return '<li>'+r+'</li>'}).join('')+'</ol>'+
      '<div style="margin-top:10px;color:#8b90a0;font-size:11.5px">المقاسات: ١٠٨٠×١٩٢٠ · ٢٥ فريم/ث · البانر #EAE3C6 · النص #322911 · البرتقالي #E7A639 · الخلفية من #07181A لـ #061216</div>';
    o.appendChild(c); document.body.appendChild(o);
    o.onclick=function(e){ if(e.target===o)o.remove() };
    c.querySelector('#gmDubX').onclick=function(){ o.remove() };
  }
  async function build(){
    try{ snap() }catch(e){}
    var bg=await loadImg('assets/gm-dub-bg.png');
    var ban=await loadImg('assets/gm-dub-banner.png');
    var mk=await loadImg('assets/gm-dub-mark.png');
    var slot=await loadImg('assets/gm-dub-slot.png');
    if(!bg||!ban||!mk){ toastIt('مش لاقي ملفات القالب (assets)'); return }
    var D=Math.max(10, Math.ceil(S.dur||10));
    try{ S.w=1080; S.h=1920; S.fps=25; S.dur=D; S.t=0 }catch(e){}
    /* مسح المشهد الحالي وبناء القالب من الأول */
    try{ S.clips=[]; S.groups=[]; S.sel=null; S.msel=[] }catch(e){}
    try{ S.tracks.forEach(function(t){ t.id=t.id }); }catch(e){}
    function add(clip){ try{ var cc=addClip(clip,false); if(cc&&cc.type==='text'){ try{ cc.cap=0; delete cc.words; delete cc.cap }catch(e){} } return cc }catch(e){ return null } }
    add({type:'media',track:'bg',el:bg,start:0,dur:D,p:{fit:'contain',x:.5,y:.5,op:1}});
    if(slot) add({type:'media',track:'media',el:slot,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    add({type:'media',track:'media',el:ban,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    add({type:'media',track:'media',el:mk,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    add({type:'text',track:'text',start:0,dur:D,text:'أنا أبيض بالليل',
      p:{x:0.4944,y:0.0948,size:65,col:'#322911',font:'Alexandria',sh:0,shc:'transparent',shb:0}});
    add({type:'text',track:'text',start:0,dur:D,text:'افتكاسات',
      p:{x:0.4981,y:0.875,size:64,col:'#E7A639',font:'Alexandria',sh:0,shc:'transparent',shb:0}});
    add({type:'text',track:'text',start:0,dur:D,text:'الحلقة 2 • مسرح مصر',
      p:{x:0.5157,y:0.9219,size:32,col:'#9AA19F',font:'Alexandria',sh:0,shc:'transparent',shb:0}});
    try{ S.sel=null; S.msel=[] }catch(e){}
    try{ if(typeof sizeCanvas==='function')sizeCanvas() }catch(e){}
    try{ buildTL() }catch(e){}
    try{ if(window.reqFull)reqFull(); else req() }catch(e){}
    setTimeout(function(){ try{ if(typeof sizeCanvas==='function')sizeCanvas(); if(window.reqFull)reqFull() }catch(e){} },300);
    try{ toast('القالب اتحمّل: '+NAME+' — غيّر النص ورقم الحلقة من الخصائص') }catch(e){}
  }
  function applyFrame(){
    var c=null; try{ c=(typeof sel==='function')?sel():null }catch(e){}
    if(!c) return toastIt('اختار كليب الفيديو الأول');
    try{ snap() }catch(e){}
    c.p.rad=32; c.p.sh=26; c.p.refl=0.5; c.p.reflH=180;
    c.p.x=0.5; c.p.y=0.4372; c.p.fit='cover';
    try{ buildTL() }catch(e){}; try{ req() }catch(e){}
    toastIt('اتطبّق إطار المرجع على: '+((c.text||c.name||'الكليب')).slice(0,24));
  }
  function card(){
    var d=document.createElement('div'); d.className='it'; d.id='gmDubCard';
    d.style.cssText='grid-column:1/-1;display:flex;gap:10px;align-items:center;padding:8px;border:1px solid #2fd47a55;border-radius:12px;background:#12211a;cursor:pointer';
    var th=document.createElement('canvas'); th.width=th.height=64;
    var x=th.getContext('2d');
    x.fillStyle='#07181A'; x.fillRect(0,0,64,64);
    x.fillStyle='#EAE3C6'; x.beginPath(); x.moveTo(12,8); x.lineTo(54,8); x.lineTo(52,20); x.lineTo(15,20); x.closePath(); x.fill();
    x.fillStyle='#2b3b3f'; x.fillRect(12,24,40,26);
    x.fillStyle='#E7A639'; x.fillRect(20,54,24,3);
    th.style.cssText='width:64px;height:64px;border-radius:8px;flex:0 0 auto';
    d.appendChild(th);
    var t=document.createElement('div');
    t.innerHTML='<div style="font:800 12.5px Cairo,sans-serif;color:#e6e8ee">'+NAME+'</div><div style="font:600 10.5px/1.6 Cairo,sans-serif;color:#8b90a0">مشهد ١٠٨٠×١٩٢٠ جاهز: بانر ورقي + إطار فيديو + لوجو. النص ورقم الحلقة يتعدّلوا.</div>';
    d.appendChild(t);
    d.onclick=function(e){ e.stopPropagation(); build() };
    var fb=document.createElement('button'); fb.type='button'; fb.textContent='إطار الفيديو';
    fb.title='يطبّق إطار المرجع على العنصر المحدد: حواف 32px + ظل + انعكاس';
    fb.style.cssText='margin-inline-start:auto;flex:0 0 auto;font:700 10.5px Cairo,sans-serif;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#1c2027;color:#cfd3da;cursor:pointer';
    fb.onclick=function(e){ e.stopPropagation(); applyFrame() };
    d.appendChild(fb);
    var nb=document.createElement('button'); nb.type='button'; nb.textContent='القواعد';
    nb.style.cssText='margin-inline-start:auto;flex:0 0 auto;font:700 10.5px Cairo,sans-serif;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#1c2027;color:#cfd3da;cursor:pointer';
    nb.onclick=function(e){ e.stopPropagation(); notesOverlay() };
    d.appendChild(nb);
    return d;
  }
  function mount(){
    try{
      if(typeof tab==='undefined'||tab!=='tmpl') return;
      var g=document.getElementById('grid'); if(!g) return;
      if(document.getElementById('gmDubCard')) return;
      g.insertBefore(card(), g.firstChild);
    }catch(e){}
  }

  /* ضبط تلقائي: الكابشن ما يخرجش بره القصاصة — بنقيس النص ونصغّر الخط لو احتاج */
  function fitCaption(){
    try{ window.__fitRuns=(window.__fitRuns||0)+1;
      var fr=null,cap=null;
      for(var i=0;i<S.clips.length;i++){ var c=S.clips[i]; if(c.type==='code'&&c.kind==='dubframe') fr=c }
      if(!fr) return;
      cap=clipById(fr.p.capId); if(!cap) return;
      var w=S.w||1080;
      var g=document.createElement('canvas').getContext('2d');
      var size=cap.p.size||76;
      var guard=0;
      while(guard++<24){
        g.font='900 '+size+'px "Tajawal","Cairo",sans-serif';
        var tw=g.measureText(cap.text||'').width;
        if(tw+150*(w/1080) <= w-90) break;
        size-=2; if(size<=44) break;
      }
      if(Math.round(size)!==Math.round(cap.p.size)){ cap.p.size=size; try{buildTL()}catch(e){}; try{req()}catch(e){} }
      window.__fitLast={size:Math.round(size),tw:Math.round(tw||0)};
    }catch(e){ window.__fitErr=String(e&&e.message||e) }
  }
  try{ window.fitCaption=fitCaption }catch(e){}
  setInterval(fitCaption,900);

  setInterval(mount,800); setTimeout(mount,1500);
  window.gmDubTemplate=build; window.gmDubNotes=notesOverlay;
})();


/* ---- قالب «دوبلاج كوميدى» — نسخة المواصفات الرسمية (aftkakat style spec, 29 Dec 2026) ---- */
(function(){
  if(window.__GMDUB2)return; window.__GMDUB2=1;
  var NAME='دوبلاج كوميدى';
  var SPEC={
    bgTop:'#0B2426', bgBottom:'#061415', accent:'#E9A83A', paper:'#F3E8CD', ink:'#261A0C',
    barText:'#B0AA9C', light:'#F5EEE2',
    scrapH:158, scrapTop:96, scrapPad:150,
    capFont:'Tajawal', capSize:76, capTopInScrap:44,
    logoFont:'Lalezar', logoSize:104, logoTop:1610,
    barFont:'Tajawal', barSize:32, lineY:1724, barTextY:1752, barPad:54,
    vidX:108, vidY:300, vidW:864, vidH:1080, vidR:30,
    shDX:8, shDY:22, shBlur:24, shA:0.63,
    reflH:110, reflGap:6, reflA:0.30
  };
  var RULES=[
    'دوبلاج عامية بالكامل زي حوار المشهد.',
    'لكل شخصية صوت من نفس جنسها: Fenrir للأثقل، Puck للأصغر.',
    'كل جملة على حركة شفايفها في الصورة.',
    'الصوت الأصلي بيتشال قبل التصدير.',
    'الصورة copy بدون إعادة ترميز.',
    'أقصى سرعة للتسريع ١٫٣٥×.',
    'الكابشن: جملة واحدة، ٤ كلمات كحد أقصى، نكتة مش وصف للمشهد.',
    'التصدير: 1080×1920 · 25fps · H.264 CRF 24 · AAC 192k · -16 LUFS · قمة -1.5 dBTP.'
  ];
  function toastIt(t){ try{ toast(t) }catch(e){} }
  /* الخطوط المضمّنة */
  (function fonts(){
    try{
      var list=[['Tajawal','assets/fonts/Tajawal-Bold.ttf','700'],['Tajawal','assets/fonts/Tajawal-Bold.ttf','900'],['Tajawal','assets/fonts/Tajawal-Bold.ttf','bold'],['Tajawal','assets/fonts/Tajawal-Medium.ttf','500'],['Tajawal','assets/fonts/Tajawal-Medium.ttf','600'],['Lalezar','assets/fonts/Lalezar-Regular.ttf','400'],['Lalezar','assets/fonts/Lalezar-Regular.ttf','900']];
      window.__GMFONTP=[];
      /* ملف الخط الواحد كان بيتجاب لحد ٣ مرات (وزن ٧٠٠/٩٠٠/bold على نفس الملف) —
         بنجيب البايتات مرة واحدة ونعمل منها FontFace لكل وزن. */
      var __ffCache={};
      var fetchBuf=function(url){ if(!__ffCache[url])__ffCache[url]=fetch(url).then(function(r){return r.arrayBuffer()}); return __ffCache[url] };
      list.forEach(function(f){
        try{
          var pr=fetchBuf(f[1]).then(function(buf){
            var ff=new FontFace(f[0],buf,{weight:f[2]});
            return ff.load().then(function(l){ try{document.fonts.add(l)}catch(e){}; return l });
          }).catch(function(){ return null });
          window.__GMFONTP.push(pr);
        }catch(e){}
      });
    }catch(e){}
  })();
  function loadImg(src){ return new Promise(function(res){ var i=new Image(); i.onload=function(){res(i)}; i.onerror=function(){res(null)}; i.src=src }) }
  /* كليب «كود» بيرسم القصاصة + الخط الفاصل + مثلث التشغيل، مقاساته من النص الفعلي */
  function ensureDraw(){
    if(window.__GMDRAW) return;
    window.__GMDRAW=1;
    var old=window.DRAW&&window.DRAW.render;
    window.DRAW=window.DRAW||{};
    window.DRAW.render=function(ctx,c,lt,w,h,P){
      if(!c||c.kind!=='dubframe'){ if(old) return old.apply(window.DRAW,arguments); return }
      var k=w/1080;
      var cap='',bar='';
      try{ cap=(clipById(c.p.capId)||{}).text||''; }catch(e){}
      try{ bar=(clipById(c.p.barId)||{}).text||''; }catch(e){}
      ctx.save();
      /* القصاصة — العرض = عرض الكابشن + 150، والخط بيصغر لو النص طويل */
      ctx.direction='rtl'; ctx.textAlign='center'; ctx.textBaseline='middle';
      try{ ctx.letterSpacing='0px' }catch(e){}
      var base=SPEC.capSize*k;
      ctx.font='700 '+base+'px Tajawal, Cairo, sans-serif';
      var twBase=Math.max(1, ctx.measureText(cap||' ').width);
      var maxText=Math.max(120*k, w-60-150*k);
      var fitK=Math.min(1, maxText/twBase);
      var capSize=Math.max(30*k, base*fitK);
      ctx.font='700 '+capSize+'px Tajawal, Cairo, sans-serif';
      var tw=ctx.measureText(cap||' ').width;
      var sw=Math.min(w-60, Math.max(220*k, tw+SPEC.scrapPad*k)), shh=SPEC.scrapH*k, sx=(w-sw)/2, sy=SPEC.scrapTop*k;
      /* ظل القصاصة */
      ctx.save();
      ctx.shadowColor='rgba(0,0,0,.47)'; ctx.shadowBlur=16*k; ctx.shadowOffsetX=4*k; ctx.shadowOffsetY=14*k;
      ctx.fillStyle=SPEC.paper; ctx.beginPath(); ctx.rect(sx,sy,sw,shh); ctx.fill();
      ctx.restore();
      /* حواف ممزقة: قطع 36–64px بانحراف حتى 5px */
      var seed=c.p.seed||7;
      function rnd(){ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff }
      function torn(x0,y0,x1,y1,horiz){
        ctx.beginPath();
        if(horiz){ ctx.moveTo(x0,y0); var x=x0; while(x<x1){ var step=(36+rnd()*28)*k; var nx=Math.min(x1,x+step); ctx.lineTo(nx,y0+(rnd()*10-5)*k); x=nx } ctx.lineTo(x1,y0); }
        else{ ctx.moveTo(x0,y0); var y=y0; while(y<y1){ var step2=(36+rnd()*28)*k; var ny=Math.min(y1,y+step2); ctx.lineTo(x0+(rnd()*10-5)*k,ny); y=ny } ctx.lineTo(x0,y1); }
      }
      ctx.fillStyle=SPEC.paper;
      ctx.beginPath();
      ctx.moveTo(sx,sy);
      var x=sx; var s2=c.p.seed||7;
      function rnd2(){ s2=(s2*1103515245+12345)&0x7fffffff; return s2/0x7fffffff }
      while(x<sx+sw){ var st=(36+rnd2()*28)*k; var nx=Math.min(sx+sw,x+st); ctx.lineTo(nx,sy+(rnd2()*10-5)*k); x=nx }
      var y=sy;
      while(y<sy+shh){ var st2=(36+rnd2()*28)*k; var ny=Math.min(sy+shh,y+st2); ctx.lineTo(sx+sw+(rnd2()*10-5)*k,ny); y=ny }
      x=sx+sw;
      while(x>sx){ var st3=(36+rnd2()*28)*k; var nx2=Math.max(sx,x-st3); ctx.lineTo(nx2,sy+shh+(rnd2()*10-5)*k); x=nx2 }
      y=sy+shh;
      while(y>sy){ var st4=(36+rnd2()*28)*k; var ny2=Math.max(sy,y-st4); ctx.lineTo(sx+(rnd2()*10-5)*k,ny2); y=ny2 }
      ctx.closePath(); ctx.fill();
      /* حبيبات 5% */
      try{
        ctx.globalAlpha=.05; ctx.fillStyle='#000';
        for(var i=0;i<90;i++){ var gx=sx+rnd2()*sw, gy=sy+rnd2()*shh; ctx.fillRect(gx,gy,1.2*k,1.2*k) }
        ctx.globalAlpha=1;
      }catch(e){}
      /* الكابشن نفسه (مرسوم هنا عشان يفضل جوه القصاصة مهما طال) */
      try{
        ctx.fillStyle=SPEC.ink; ctx.direction='rtl'; ctx.textAlign='center'; ctx.textBaseline='middle';
        try{ ctx.letterSpacing='0px' }catch(e){}
        ctx.font='700 '+capSize+'px Tajawal, Cairo, sans-serif';
        ctx.fillText(cap||'', w/2, sy+SPEC.capTopInScrap*k+capSize*0.62);
      }catch(e){}
      /* الخط الفاصل + مثلث التشغيل */
      ctx.font='500 '+(SPEC.barSize*k)+'px Tajawal, Cairo, sans-serif';
      var bw=ctx.measureText(bar||' ').width+SPEC.barPad*k;
      var lx=(w-bw)/2, ly=SPEC.lineY*k;
      ctx.strokeStyle='rgba(233,168,58,.43)'; ctx.lineWidth=Math.max(1,2*k);
      ctx.beginPath(); ctx.moveTo(lx,ly); ctx.lineTo(lx+bw,ly); ctx.stroke();
      /* المثلث على شمال الخط: 24×30 */
      var tx=lx-14*k, ty=ly-8*k;
      ctx.fillStyle=SPEC.accent; ctx.beginPath();
      ctx.moveTo(tx,ty); ctx.lineTo(tx,ty+30*k); ctx.lineTo(tx+24*k,ty+15*k); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
  }
  async function build(){
    ensureDraw();
    try{ if(window.__GMFONTP) await Promise.all(window.__GMFONTP); }catch(e){}
    try{ await Promise.all([document.fonts.load('700 76px Tajawal'),document.fonts.load('500 32px Tajawal'),document.fonts.load('400 104px Lalezar')]); }catch(e){}
    try{ snap() }catch(e){}
    var V='?v='+Date.now();
    var bg=await loadImg('assets/gm-dub-bg2.png'+V);
    var slot=await loadImg('assets/gm-dub-slot2.png'+V);
    if(!bg){ toastIt('مش لاقي ملفات القالب'); return }
    var D=Math.max(10, Math.ceil(S.dur||10));
    try{ S.w=1080; S.h=1920; S.fps=25; S.dur=D; S.t=0 }catch(e){}
    try{ S.clips=[]; S.groups=[]; S.sel=null; S.msel=[] }catch(e){}
    function add(clip){ try{ var cc=addClip(clip,false); if(cc&&cc.type==='text'){ try{ cc.cap=0; delete cc.words; delete cc.cap }catch(e){} } return cc }catch(e){ return null } }
    add({type:'media',track:'bg',el:bg,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    if(slot) add({type:'media',track:'media',el:slot,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    var cap=add({type:'text',track:'text',start:0,dur:D,text:'أنا أبيض بالليل',
      p:{x:0.5,y:(SPEC.scrapTop+SPEC.capTopInScrap+SPEC.capSize*0.55)/1920,size:SPEC.capSize,col:SPEC.ink,font:'Tajawal',sh:0,shc:'transparent',shb:0,op:0}});
    try{ if(cap){ cap.p.op=0; cap.name='كابشن القصاصة' } }catch(e){}
    var logoT=add({type:'text',track:'text',start:0,dur:D,text:'افتكاسات',
      p:{x:0.5,y:(SPEC.logoTop+SPEC.logoSize*0.62)/1920,size:SPEC.logoSize,col:SPEC.accent,font:'Lalezar',sh:0,shc:'transparent',shb:0}});
    var bar=add({type:'text',track:'text',start:0,dur:D,text:'الحلقة الأولى • مسرح مصر',
      p:{x:0.5,y:(SPEC.barTextY+SPEC.barSize*0.62)/1920,size:SPEC.barSize,col:SPEC.barText,font:'Tajawal',sh:0,shc:'transparent',shb:0}});
    var frame=add({type:'code',track:'media',start:0,dur:D,kind:'dubframe',p:{capId:cap&&cap.id,barId:bar&&bar.id,seed:7}});
    try{ if(cap)cap.p.op=1 }catch(e){}
    try{ S.sel=null; S.msel=[] }catch(e){}
    try{ if(typeof sizeCanvas==='function')sizeCanvas() }catch(e){}
    try{ buildTL() }catch(e){}
    try{ if(window.reqFull)reqFull(); else req() }catch(e){}
    setTimeout(function(){ try{ if(typeof sizeCanvas==='function')sizeCanvas(); if(window.reqFull)reqFull() }catch(e){} },400);
    try{ toast('القالب اتحمّل: '+NAME+' — عدّل الكابشن وشريط الحلقة من الخصائص') }catch(e){}
  }
  function notesOverlay(){
    var old=document.getElementById('gmDubNotes'); if(old){old.remove();return}
    var o=document.createElement('div'); o.id='gmDubNotes';
    o.style.cssText='position:fixed;inset:0;z-index:9999;background:#000000aa;display:flex;align-items:center;justify-content:center;direction:rtl';
    var c=document.createElement('div');
    c.style.cssText='width:min(540px,92vw);max-height:80vh;overflow:auto;background:#161a20;border:1px solid #2a2f38;border-radius:14px;padding:16px 18px;color:#e6e8ee;font:600 13px/1.8 Tajawal,Cairo,sans-serif';
    c.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'+
      '<b style="font:700 15px Tajawal,Cairo,sans-serif">قواعد «'+NAME+'»</b>'+
      '<button id="gmDubX" style="background:#23272f;border:0;color:#cfd3da;border-radius:8px;padding:3px 10px;cursor:pointer;font:800 14px Cairo">×</button></div>'+
      '<ol style="margin:0;padding-inline-start:18px">'+RULES.map(function(r){return '<li>'+r+'</li>'}).join('')+'</ol>'+
      '<div style="margin-top:10px;color:#8b90a0;font-size:11.5px">المقاسات من حزمة الستايل: 1080×1920 · الفيديو 864×1080 عند (108,300) · استدارة 30px · الظل (+8,+22) تمويه 24 أسود 63% · الانعكاس 110px بشفافية 30% · القصاصة #F3E8CD ارتفاع 158 أعلاها 96 · كابشن Tajawal Bold 76 #261A0C · لوجو Lalezar 104 #E9A83A · شريط الحلقة Tajawal Medium 32 #B0AA9C</div>';
    o.appendChild(c); document.body.appendChild(o);
    o.onclick=function(e){ if(e.target===o)o.remove() };
    c.querySelector('#gmDubX').onclick=function(){ o.remove() };
  }
  function card(){
    var d=document.createElement('div'); d.className='it'; d.id='gmDubCard';
    d.style.cssText='grid-column:1/-1;display:flex;gap:10px;align-items:center;padding:8px;border:1px solid #2fd47a55;border-radius:12px;background:#12211a;cursor:pointer';
    var th=document.createElement('canvas'); th.width=th.height=64;
    var x=th.getContext('2d');
    x.fillStyle='#0B2426'; x.fillRect(0,0,64,64);
    x.fillStyle='#F3E8CD'; x.fillRect(12,6,40,11);
    x.fillStyle='#1a2024'; x.fillRect(12,22,40,26);
    x.fillStyle='#E9A83A'; x.fillRect(20,54,24,3);
    th.style.cssText='width:64px;height:64px;border-radius:8px;flex:0 0 auto';
    d.appendChild(th);
    var t=document.createElement('div');
    t.innerHTML='<div style="font:800 12.5px Cairo,sans-serif;color:#e6e8ee">'+NAME+'</div><div style="font:600 10.5px/1.6 Cairo,sans-serif;color:#8b90a0">مطابق لحزمة الستايل: قصاصة #F3E8CD + إطار 864×1080 + لوجو Lalezar + شريط الحلقة.</div>';
    d.appendChild(t);
    d.onclick=function(e){ e.stopPropagation(); build() };
    var nb=document.createElement('button'); nb.type='button'; nb.textContent='القواعد';
    nb.style.cssText='margin-inline-start:auto;flex:0 0 auto;font:700 10.5px Cairo,sans-serif;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#1c2027;color:#cfd3da;cursor:pointer';
    nb.onclick=function(e){ e.stopPropagation(); notesOverlay() };
    d.appendChild(nb);
    return d;
  }
  function mount(){
    try{
      if(typeof tab==='undefined'||tab!=='tmpl') return;
      var g=document.getElementById('grid'); if(!g) return;
      var old=document.getElementById('gmDubCard'); if(old&&old.dataset.v!=='2') old.remove();
      if(document.getElementById('gmDubCard')) return;
      var c=card(); c.dataset.v='2'; g.insertBefore(c, g.firstChild);
    }catch(e){}
  }
  setInterval(mount,800); setTimeout(mount,1500);
  window.gmDubTemplate=build; window.gmDubNotes=notesOverlay;
})();


/* ---- أشكال جاهزة (زجاج) + بانل حركة بـ٨ اتجاهات ---- */
(function(){
  if(window.__GMGSHAPE)return; window.__GMGSHAPE=1;
  var VAR={
    slab:{n:'لوح زجاج فاضي',w:.62,h:.30,r:26,tint:'#cfe9dd'},
    card:{n:'كارت زجاج',w:.46,h:.26,r:22,tint:'#d8ecff'},
    chip:{n:'شريحة لوجو',w:.30,h:.13,r:18,tint:'#e6f5ea'},
    bar:{n:'شريط باسم',w:.56,h:.10,r:14,tint:'#f2f7ee'}
  };
  var DIRS=[['↖',-1,-1],['↑',0,-1],['↗',1,-1],['←',-1,0],['•',0,0],['→',1,0],['↙',-1,1],['↓',0,1],['↘',1,1]];
  var DIST=[['من بره الفريم',1.15],['مسافة قصيرة',0.22],['نقطة على الكانفس',0.0]];
  function toastIt(t){ try{ toast(t) }catch(e){} }
  /* رسم الشكل الزجاجي */
  (function draw(){
    if(window.__GMGDRW) return; window.__GMGDRW=1;
    var old=window.DRAW&&window.DRAW.render;
    window.DRAW=window.DRAW||{};
    window.DRAW.render=function(ctx,c,lt,w,h,P){
      if(!c||c.kind!=='gshape'){ if(old) return old.apply(window.DRAW,arguments); return }
      var V=VAR[c.variant]||VAR.slab, k=w/1080;
      var bw=(P.w||V.w)*w, bh=(P.h||V.h)*h, r=(P.r||V.r)*k;
      var cx=(P.x??.5)*w, cy=(P.y??.5)*h;
      ctx.save();
      /* ظل */
      ctx.shadowColor='rgba(0,0,0,.42)'; ctx.shadowBlur=26*k; ctx.shadowOffsetY=12*k;
      /* زجاج: تدرج أبيض شفاف */
      var g=ctx.createLinearGradient(cx-bw/2,cy-bh/2,cx+bw/2,cy+bh/2);
      g.addColorStop(0,'rgba(255,255,255,.30)');
      g.addColorStop(.45,'rgba(255,255,255,.13)');
      g.addColorStop(1,'rgba(255,255,255,.22)');
      ctx.fillStyle=g;
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh,r); else ctx.rect(cx-bw/2,cy-bh/2,bw,bh);
      ctx.fill();
      /* لمعة أعلى */
      ctx.shadowColor='transparent';
      var g2=ctx.createLinearGradient(0,cy-bh/2,0,cy-bh/2+bh*.42);
      g2.addColorStop(0,'rgba(255,255,255,.38)'); g2.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=g2; ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh*.42,[r,r,0,0]); else ctx.rect(cx-bw/2,cy-bh/2,bw,bh*.42); ctx.fill();
      /* حدود رقيقة + تينت goby */
      ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.lineWidth=Math.max(1,1.6*k);
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh,r); else ctx.rect(cx-bw/2,cy-bh/2,bw,bh); ctx.stroke();
      ctx.strokeStyle='rgba(47,212,122,.45)'; ctx.lineWidth=Math.max(1,2*k);
      ctx.beginPath(); if(ctx.roundRect) ctx.roundRect(cx-bw/2+3*k,cy-bh/2+3*k,bw-6*k,bh-6*k,Math.max(2,r-3*k)); else ctx.rect(cx-bw/2,cy-bh/2,bw,bh); ctx.stroke();
      /* نص إن وجد */
      if(c.text){ ctx.fillStyle='rgba(10,24,18,.82)'; ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.font='700 '+(Math.min(bh*.42,44*k))+'px Tajawal, Cairo, sans-serif';
        ctx.fillText(c.text,cx,cy) }
      ctx.restore();
    };
  })();
  function addShape(variant){
    var V=VAR[variant]; if(!V) return;
    try{ snap() }catch(e){}
    var c=addClip({type:'code',track:'media',kind:'gshape',variant:variant,start:S.t,dur:Math.max(3,S.defDur||5),
      text:variant==='chip'?'GOBY':variant==='bar'?'اسم الضيف':'',
      p:{x:.5,y:.42,w:V.w,h:V.h,r:V.r,op:1}});
    try{ if(c){ c.name='شكل: '+V.n } }catch(e){}
    try{ buildTL() }catch(e){}; try{ req() }catch(e){}
    toastIt('اتضاف: '+V.n+' — افتح بانل الحركة من الخصائص');
  }
  /* ---- بانل الحركة ---- */
  function cfg(c){ c.gmMotion=c.gmMotion||{inDir:4,inDist:0,outDir:4,outDist:0,inDur:.6,outDur:.6,same:true}; return c.gmMotion }
  function offset(dirIdx,distVal,w,h){
    var d=DIRS[dirIdx]||DIRS[4]; return {dx:d[1]*distVal, dy:d[2]*distVal};
  }
  function applyMotion(c){
    if(!c||c.kind!=='gshape') return;
    var m=cfg(c), base={x:(c.p.x??.5), y:(c.p.y??.5)};
    var din=offset(m.inDir,DIST[m.inDist][1]);
    var dout=offset(m.same?m.inDir:m.outDir, DIST[m.same?m.inDist:m.outDist][1]);
    var kf={};
    var tin=Math.max(.05,+m.inDur||.6), tout=Math.max(.05,+m.outDur||.6);
    if(m.inDist===2 && m.inDir===4){ /* نقطة على الكانفس: ظهور بالشفافية */
      kf.op=[[0,0],[tin,1]];
    } else {
      kf.x=[[0, base.x+din.dx],[tin, base.x]];
      kf.y=[[0, base.y+din.dy],[tin, base.y]];
      kf.op=[[0,0],[tin*.6,1]];
    }
    var end=Math.max(tin+.1, c.dur-tout);
    if(m.outDist===2 && (m.same?m.inDir:m.outDir)===4){
      kf.op=kf.op.concat([[end,1],[c.dur,0]]);
    } else {
      kf.x=kf.x.concat([[end, base.x],[c.dur, base.x+dout.dx]]);
      kf.y=kf.y.concat([[end, base.y],[c.dur, base.y+dout.dy]]);
      kf.op=kf.op.concat([[end,1],[c.dur,0]]);
    }
    c.kf=kf;
    try{ buildTL() }catch(e){}; try{ req() }catch(e){}
  }
  function panel(){
    var c=null; try{ c=(typeof sel==='function')?sel():null }catch(e){}
    var insp=document.getElementById('insp'); if(!insp) return;
    var old=document.getElementById('gmMotionPanel'); if(old) old.remove();
    if(!c||c.kind!=='gshape') return;
    var m=cfg(c);
    var box=document.createElement('div'); box.id='gmMotionPanel';
    box.style.cssText='direction:rtl;margin:6px 8px 10px;padding:9px;border:1px solid #2a2d36;border-radius:10px;background:#101216;font:600 11px Cairo,sans-serif;color:#dfe3ea';
    box.innerHTML='<div style="font:800 12px Cairo;margin-bottom:6px">حركة الشكل</div>';
    function grid(title,cur,cb){
      var wrap=document.createElement('div'); wrap.style.cssText='margin-bottom:6px';
      var t=document.createElement('div'); t.textContent=title; t.style.cssText='font:700 10.5px Cairo;color:#9aa1ad;margin-bottom:3px';
      wrap.appendChild(t);
      var g=document.createElement('div'); g.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:3px;max-width:132px';
      DIRS.forEach(function(d,i){
        var b=document.createElement('button'); b.type='button'; b.textContent=d[0];
        b.style.cssText='height:26px;border-radius:6px;border:1px solid '+(i===cur?'#2fd47a':'#33363e')+';background:'+(i===cur?'#173626':'#1b1e25')+';color:'+(i===cur?'#7ef0b0':'#cfd3da')+';font:700 13px Cairo;cursor:pointer';
        b.onclick=function(){ cb(i) };
        g.appendChild(b);
      });
      wrap.appendChild(g); return wrap;
    }
    function distRow(title,cur,cb){
      var w=document.createElement('div'); w.style.cssText='margin-bottom:6px';
      var t=document.createElement('div'); t.textContent=title; t.style.cssText='font:700 10.5px Cairo;color:#9aa1ad;margin-bottom:3px';
      w.appendChild(t);
      var row=document.createElement('div'); row.style.cssText='display:flex;gap:3px;flex-wrap:wrap';
      DIST.forEach(function(d,i){
        var b=document.createElement('button'); b.type='button'; b.textContent=d[0];
        b.style.cssText='padding:4px 6px;border-radius:6px;border:1px solid '+(i===cur?'#2fd47a':'#33363e')+';background:'+(i===cur?'#173626':'#1b1e25')+';color:'+(i===cur?'#7ef0b0':'#cfd3da')+';font:700 10px Cairo;cursor:pointer';
        b.onclick=function(){ cb(i) };
        row.appendChild(b);
      });
      w.appendChild(row); return w;
    }
    function num(label,val,cb){
      var w=document.createElement('div'); w.style.cssText='display:flex;align-items:center;gap:6px;margin-bottom:6px';
      var l=document.createElement('span'); l.textContent=label; l.style.cssText='flex:1;color:#9aa1ad;font:700 10.5px Cairo';
      var i=document.createElement('input'); i.type='number'; i.step='0.1'; i.min='0.1'; i.value=val;
      i.style.cssText='width:64px;height:24px;border-radius:6px;border:1px solid #33363e;background:#171a20;color:#e6e8ee;font:700 11px Cairo;padding:0 6px';
      i.onchange=function(){ cb(+i.value) };
      w.appendChild(l); w.appendChild(i); return w;
    }
    box.appendChild(grid('الدخول',m.inDir,function(i){ m.inDir=i; if(m.same)m.outDir=i; applyMotion(c); panel() }));
    box.appendChild(distRow('مسافة الدخول',m.inDist,function(i){ m.inDist=i; applyMotion(c); panel() }));
    box.appendChild(grid('الخروج',m.same?m.inDir:m.outDir,function(i){ m.outDir=i; applyMotion(c); panel() }));
    box.appendChild(distRow('مسافة الخروج',m.same?m.inDist:m.outDist,function(i){ m.outDist=i; applyMotion(c); panel() }));
    box.appendChild(num('مدة الدخول (ث)',m.inDur,function(v){ m.inDur=v; applyMotion(c); panel() }));
    box.appendChild(num('مدة الخروج (ث)',m.outDur,function(v){ m.outDur=v; applyMotion(c); panel() }));
    var row=document.createElement('div'); row.style.cssText='display:flex;gap:4px;margin-top:4px';
    var same=document.createElement('button'); same.type='button'; same.textContent='الخروج نفس الدخول بالعكس';
    same.style.cssText='flex:1;padding:5px 6px;border-radius:7px;border:1px solid '+(m.same?'#2fd47a':'#33363e')+';background:'+(m.same?'#173626':'#1b1e25')+';color:'+(m.same?'#7ef0b0':'#cfd3da')+';font:700 10px Cairo;cursor:pointer';
    same.onclick=function(){ m.same=!m.same; if(m.same)m.outDir=m.inDir; applyMotion(c); panel() };
    row.appendChild(same); box.appendChild(row);
    insp.insertBefore(box, insp.firstChild.nextSibling);
  }
  /* تاب «أشكال جاهزة» في المكتبة */
  function card(variant){
    var V=VAR[variant];
    var d=document.createElement('div'); d.className='it'; d.style.cssText='cursor:pointer;display:flex;flex-direction:column;gap:4px;padding:6px';
    var th=document.createElement('canvas'); th.width=th.height=96;
    var x=th.getContext('2d');
    x.fillStyle='#0d1a18'; x.fillRect(0,0,96,96);
    var bw=Math.round(96*V.w), bh=Math.round(96*V.h), bx=(96-bw)/2, by=(96-bh)/2, r=Math.min(12,V.r/2);
    x.shadowColor='rgba(0,0,0,.5)'; x.shadowBlur=8; x.shadowOffsetY=4;
    var g=x.createLinearGradient(bx,by,bx+bw,by+bh);
    g.addColorStop(0,'rgba(255,255,255,.42)'); g.addColorStop(1,'rgba(255,255,255,.16)');
    x.fillStyle=g; x.beginPath(); x.roundRect ? x.roundRect(bx,by,bw,bh,r) : x.rect(bx,by,bw,bh); x.fill();
    x.shadowColor='transparent'; x.strokeStyle='rgba(47,212,122,.5)'; x.lineWidth=1.5;
    x.beginPath(); x.roundRect ? x.roundRect(bx,by,bw,bh,r) : x.rect(bx,by,bw,bh); x.stroke();
    th.style.cssText='width:100%;border-radius:8px';
    d.appendChild(th);
    var t=document.createElement('div'); t.textContent=V.n; t.style.cssText='font:700 10.5px Cairo,sans-serif;color:#cfd3da;text-align:center';
    d.appendChild(t);
    d.onclick=function(e){ e.stopPropagation(); addShape(variant) };
    return d;
  }
  function mount(){
    try{
      if(typeof tab==='undefined'||tab!=='gshape') return;
      var g=document.getElementById('grid'); if(!g) return;
      if(document.getElementById('gmShapeWrap')) return;
      var wrap=document.createElement('div'); wrap.id='gmShapeWrap';
    var srch=document.createElement('input'); srch.id='gmShapeSearch'; srch.type='text'; srch.placeholder='ابحث في الأشكال…'; srch.value=window.__gmShapeQ||'';
    srch.style.cssText='grid-column:1/-1;width:100%;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:2px';
    srch.oninput=function(){ window.__gmShapeQ=this.value; var w=document.getElementById('gmShapeWrap'); if(w){ w.remove(); window.__gmGridSig=null; grid(); var n2=document.getElementById('gmShapeSearch'); if(n2){ n2.focus(); n2.setSelectionRange(n2.value.length,n2.value.length); } } };
    wrap.appendChild(srch);
      wrap.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:4px 0 8px';
      ['slab','card','chip','bar'].forEach(function(v){ wrap.appendChild(card(v)) });
      g.insertBefore(wrap,g.firstChild);
    }catch(e){}
  }
  setInterval(mount,800); setTimeout(mount,1500);
  setInterval(panel,900);
  window.gmAddShape=addShape; window.gmApplyMotion=applyMotion;
  /* تسجيل التاب — عبر window.LIBTABS/LIBGROUPS لأنها نفس مصفوفات التطبيق */
  try{
    var LT=window.LIBTABS, LG=window.LIBGROUPS;
    if(LT && !LT.some(function(t){return t[0]==='gshape'})){
      LT.push(['gshape','أشكال جاهزة']);
      if(LG && !LG.some(function(g){return g[0]==='أشكال'})) LG.push(['أشكال',['gshape']]);
      var prevTab=(typeof tab!=='undefined')?tab:null;
      try{ if(window.openLibTab){ window.openLibTab('gshape'); if(prevTab) window.openLibTab(prevTab); } }catch(e){}
    }
  }catch(e){}
})();

/* ---- إصلاح: أزرار شريط التايم لاين تفقد كلامها بعد قفل الإنسبكتور الطويل ---- */
(function(){ if(window.__GMTLLBL)return; window.__GMTLLBL=1;
  var orig=window.hideLabels;
  if(typeof orig==='function'){
    window.hideLabels=function(){
      var r=orig.apply(this,arguments);
      try{ document.querySelectorAll('#tlbar button').forEach(function(b){ if(b.querySelector(':scope > span.tlb')) b.dataset.gmtlb='1' }); }catch(e){}
      return r;
    };
  }
  function restore(){
    try{
      if(document.body.classList.contains('gmInspTall')) return;
      document.querySelectorAll('#tlbar button[data-gmtlb]').forEach(function(b){
        var sp=b.querySelector(':scope > span.tlb'); if(!sp) return;
        b.replaceChild(document.createTextNode(sp.textContent), sp);
        b.classList.remove('ib');
        delete b.dataset.gmtlb;
      });
    }catch(e){}
  }
  try{ new MutationObserver(function(){ restore() }).observe(document.body,{attributes:true,attributeFilter:['class']}); }catch(e){}
  setTimeout(restore,4000);
  setInterval(restore,900);
  window.gmRestoreTL=restore;
})();


/* ===== gmShapesV2 — مكتبة «أشكال جاهزة» (40 شكل) + 40 بريست حركة ===== */
(function(){ if(window.__GMSH2)return; window.__GMSH2=1;
var ACC='#2fd47a', INK='#0B1410', TXT='#EAF3EE';
function rr(x,cx,cy,w,h,r){ x.beginPath(); if(x.roundRect)x.roundRect(cx,cy,w,h,Math.min(r,w/2,h/2)); else x.rect(cx,cy,w,h); }
function glassBox(x,cx,cy,w,h,r,alpha){
  var g=x.createLinearGradient(0,cy-h/2,0,cy+h/2);
  g.addColorStop(0,'rgba(255,255,255,'+(0.30*alpha)+')');
  g.addColorStop(.45,'rgba(255,255,255,'+(0.12*alpha)+')');
  g.addColorStop(1,'rgba(255,255,255,'+(0.05*alpha)+')');
  rr(x,cx-w/2,cy-h/2,w,h,r); x.fillStyle=g; x.fill();
  x.strokeStyle='rgba(255,255,255,'+(0.55*alpha)+')'; x.lineWidth=Math.max(1.2,w*0.006); x.stroke();
  rr(x,cx-w/2+2,cy-h/2+2,w-4,h*0.30,r*0.7); x.fillStyle='rgba(255,255,255,'+(0.10*alpha)+')'; x.fill();
}
function label(x,t,cx,cy,size,col,weight){
  x.save(); x.fillStyle=col||TXT; x.textAlign='center'; x.textBaseline='middle';
  x.font=(weight||700)+' '+size+'px Tajawal, Cairo, sans-serif';
  try{ x.direction='rtl'; }catch(e){}
  x.fillText(t,cx,cy); x.restore();
}
function accentBar(x,cx,cy,w,h,r){ rr(x,cx-w/2,cy-h/2,w,h,r||h/2); x.fillStyle=ACC; x.fill(); }

var SH=[
 ['g-slab','لوح زجاج','زجاج','glass',{r:26,ratio:.66,text:'لوح'}],
 ['g-card','كارت زجاج','زجاج','glass',{r:20,ratio:.56,text:'كارت'}],
 ['g-chip','شريحة لوجو','زجاج','glass',{r:999,ratio:.26,text:'LOGO'}],
 ['g-bar','شريط باسم','زجاج','glass',{r:14,ratio:.18,text:'اسم الحلقة'}],
 ['g-circle','دايرة زجاج','زجاج','circle',{text:'دايرة'}],
 ['c-up','كارت طالع من تحت','كروت','cardUp',{text:'طالع'}],
 ['c-split','كارت بينقسم','كروت','cardSplit',{text:'بينقسم'}],
 ['c-fold','كارت بيتلم','كروت','cardFold',{text:'بيتلم'}],
 ['c-circle','دايرة بتفتح كارت','كروت','circleCard',{text:'بتفتح'}],
 ['c-liquid','إرجاع سائل','كروت','liquidBack',{text:'سائل'}],
 ['q-line','اقتباس بخط','اقتباس','quote',{style:0,text:'«الجملة هنا»'}],
 ['q-marks','اقتباس بعلامات','اقتباس','quote',{style:1,text:'«الجملة هنا»'}],
 ['q-box','اقتباس في صندوق','اقتباس','quote',{style:2,text:'«الجملة هنا»'}],
 ['q-side','اقتباس جانبي','اقتباس','quote',{style:3,text:'«الجملة هنا»'}],
 ['i-chip','شريحة معلومة','معلومة','info',{style:0,text:'معلومة'}],
 ['i-panel','بانل معلومة','معلومة','info',{style:1,text:'معلومة'}],
 ['i-icon','أيقونة معلومة','معلومة','info',{style:2,text:'معلومة'}],
 ['i-stat','رقم وإحصائية','معلومة','info',{style:3,text:'85%'}],
 ['s-pill','زر اشترك كبسولة','اشتراك','sub',{style:0,text:'اشترك'}],
 ['s-red','زر اشترك أحمر','اشتراك','sub',{style:1,text:'اشترك'}],
 ['s-glass','زر اشترك زجاج','اشتراك','sub',{style:2,text:'اشترك'}],
 ['b-new','شارة جديد','شارة','badge',{style:0,text:'جديد'}],
 ['b-live','شارة مباشر','شارة','badge',{style:1,text:'مباشر'}],
 ['b-verify','شارة موثّق','شارة','badge',{style:2,text:'موثّق'}],
 ['d-burst','خصم انفجاري','خصم','discount',{style:0,text:'50%'}],
 ['d-tag','تاج خصم','خصم','discount',{style:1,text:'خصم 30%'}],
 ['d-strip','شريط خصم','خصم','discount',{style:2,text:'خصم 20%'}],
 ['n-big','عدّاد رقم كبير','عدّاد','counter',{style:0,text:'1000'}],
 ['n-card','عدّاد في كارت','عدّاد','counter',{style:1,text:'250'}],
 ['n-ring','عدّاد في حلقة','عدّاد','counter',{style:2,text:'75%'}],
 ['p-bar','شريط تقدم','تقدم','progress',{style:0,text:'60%'}],
 ['p-steps','خطوات تقدم','تقدم','progress',{style:1,text:'3/5'}],
 ['p-ring','حلقة تقدم','تقدم','progress',{style:2,text:'80%'}],
 ['a-right','سهم يمين','سهم','arrow',{style:0}],
 ['a-curve','سهم منحني','سهم','arrow',{style:1}],
 ['a-dot','مؤشر نقطة','سهم','arrow',{style:2}],
 ['f-photo','إطار صورة','إطار','frame',{style:0,text:'صورة'}],
 ['f-polaroid','إطار بولارويد','إطار','frame',{style:1,text:'صورة'}],
 ['t-mini','جدول صغير','جدول','table',{style:0}],
 ['t-rows','جدول صفوف','جدول','table',{style:1}],
];
window.GMSHAPES=SH;

function drawShape(x,c,lt,w,h,P){
  var id=c.shapeId||'g-slab', s=null;
  for(var i=0;i<SH.length;i++) if(SH[i][0]===id){ s=SH[i]; break }
  if(!s) s=SH[0];
  var kind=s[3], pr=s[4]||{}, t=s[1];
  var AC=(c&&c.shapeColor)||ACC;
  if(c.shapeText) pr=Object.assign({},pr,{text:c.shapeText});
  var cx=(P.x==null?.5:P.x)*w, cy=(P.y==null?.5:P.y)*h;
  var bw=(P.w||0.62)*w, bh=bw*0.55;
  x.save(); x.translate(cx,cy);
  try{ x.direction='rtl'; }catch(e){}
  var fs=Math.max(12,bw*0.10);
  if(kind==='glass'){ bh=bw*pr.ratio; glassBox(x,0,0,bw,bh,pr.r*(bw/540),1); label(x,pr.text,0,0,fs*1.1,TXT); }
  else if(kind==='circle'){ var r=bw*0.34; x.beginPath(); x.arc(0,0,r,0,7); var g=x.createRadialGradient(0,-r*.4,r*.1,0,0,r); g.addColorStop(0,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,.08)'); x.fillStyle=g; x.fill(); x.strokeStyle='rgba(255,255,255,.55)'; x.lineWidth=2; x.stroke(); label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='cardUp'){ bh=bw*.62; rr(x,-bw/2,-bh/2,bw,bh,18); x.fillStyle='rgba(12,26,22,.86)'; x.fill(); x.strokeStyle=AC; x.lineWidth=2; x.stroke(); accentBar(x,0,bh/2-10,bw*.5,6); label(x,pr.text,0,-bh*.1,fs,TXT); }
  else if(kind==='cardSplit'){ bh=bw*.6; var gp=bw*.03; rr(x,-bw/2,-bh/2,bw/2-gp,bh,14); x.fillStyle='rgba(14,30,25,.9)'; x.fill(); rr(x,gp,-bh/2,bw/2-gp,bh,14); x.fill(); x.strokeStyle=AC; x.lineWidth=2; x.stroke(); label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='cardFold'){ bh=bw*.58; rr(x,-bw/2,-bh/2,bw,bh*.8,16); x.fillStyle='rgba(14,30,25,.9)'; x.fill(); x.beginPath(); x.moveTo(-bw/2,bh*.3); x.lineTo(bw/2,bh*.3); x.lineTo(bw/2,bh*.45); x.lineTo(-bw/2,bh*.45); x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,-bh*.1,fs,TXT); }
  else if(kind==='circleCard'){ var rr2=bw*.2; x.beginPath(); x.arc(0,0,rr2,0,7); x.fillStyle='rgba(47,212,122,.9)'; x.fill(); rr(x,-bw*.35,-bh*.18,bw*.7,bh*.36,10); x.fillStyle='rgba(255,255,255,.92)'; x.fill(); label(x,pr.text,0,-bh*.34,fs*.85,TXT); }
  else if(kind==='liquidBack'){ x.beginPath(); x.moveTo(-bw/2,0); x.bezierCurveTo(-bw*.2,-bw*.34,bw*.2,bw*.34,bw/2,0); x.lineTo(bw/2,bw*.26); x.bezierCurveTo(bw*.2,bw*.5,-bw*.2,-bw*.1,-bw/2,bw*.26); x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,bw*.05,fs*1.05,INK,800); }
  else if(kind==='cardStack'){ bh=bw*.5; for(var k=2;k>=0;k--){ rr(x,-bw/2+k*10,-bh/2-k*10,bw,bh,14); x.fillStyle=k?'rgba(255,255,255,'+(0.10+k*0.05)+')':'rgba(12,26,22,.9)'; x.fill(); if(!k){ x.strokeStyle=AC; x.lineWidth=2; x.stroke(); } } label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='quote'){ var st=pr.style; if(st===2){ rr(x,-bw/2,-bw*.2,bw,bw*.4,14); x.fillStyle='rgba(12,26,22,.85)'; x.fill(); } if(st===3){ x.fillStyle=AC; x.fillRect(-bw/2-8,-bw*.2,6,bw*.4); } if(st===0){ x.fillStyle=AC; x.fillRect(-bw*.4,bw*.22,bw*.8,4); } if(st===1){ label(x,'❝',-bw/2+fs,-bw*.18,fs*2.4,AC); } label(x,pr.text,0,0,fs*1.15,TXT); }
  else if(kind==='info'){ var st2=pr.style; if(st2===1){ rr(x,-bw/2,-bw*.22,bw,bw*.44,16); x.fillStyle='rgba(12,26,22,.88)'; x.fill(); x.strokeStyle='rgba(255,255,255,.18)'; x.stroke(); } if(st2===2){ x.beginPath(); x.arc(-bw*.32,0,fs*.9,0,7); x.fillStyle=AC; x.fill(); label(x,'i',-bw*.32,0,fs*1.2,INK); } label(x,pr.text,st2===2?bw*.06:0,0,fs*1.2,TXT); }
  else if(kind==='sub'){ var st3=pr.style, bg=st3===1?'#E23B3B':(st3===2?'rgba(255,255,255,.16)':AC); var col=st3===2?TXT:INK; rr(x,-bw*.3,-fs*.95,bw*.6,fs*1.9,999); x.fillStyle=bg; x.fill(); if(st3===2){ x.strokeStyle='rgba(255,255,255,.6)'; x.lineWidth=2; x.stroke(); } label(x,pr.text,0,0,fs*1.05,col,700); }
  else if(kind==='badge'){ var st4=pr.style, bg2=st4===0?AC:(st4===1?'#E23B3B':'#3B82F6'); rr(x,-bw*.26,-fs*.9,bw*.52,fs*1.8,999); x.fillStyle=bg2; x.fill(); label(x,pr.text,0,0,fs*.95,st4===0?INK:'#fff',700); }
  else if(kind==='discount'){ var st5=pr.style; if(st5===0){ x.beginPath(); for(var a=0;a<24;a++){ var ang=a*Math.PI/12, rad=a%2?bw*.34:bw*.26; x.lineTo(Math.cos(ang)*rad,Math.sin(ang)*rad);} x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,0,fs*1.1,INK,800); } else if(st5===1){ rr(x,-bw*.3,-fs*1.1,bw*.6,fs*2.2,10); x.fillStyle=AC; x.fill(); label(x,pr.text,0,0,fs*1.0,INK,800); } else { rr(x,-bw/2,-fs*.85,bw,fs*1.7,6); x.fillStyle='rgba(226,59,59,.92)'; x.fill(); label(x,pr.text,0,0,fs,  '#fff',700); } }
  else if(kind==='counter'){ var st6=pr.style; if(st6===1){ rr(x,-bw*.32,-bw*.2,bw*.64,bw*.4,14); x.fillStyle='rgba(12,26,22,.9)'; x.fill(); } if(st6===2){ x.beginPath(); x.arc(0,0,bw*.26,0,7); x.strokeStyle='rgba(255,255,255,.2)'; x.lineWidth=10; x.stroke(); x.beginPath(); x.arc(0,0,bw*.26,-Math.PI/2,-Math.PI/2+Math.PI*1.6); x.strokeStyle=AC; x.stroke(); } label(x,pr.text,0,0,fs*(st6===0?2.0:1.5),TXT,800); }
  else if(kind==='progress'){ var st7=pr.style; if(st7===0){ rr(x,-bw/2,-7,bw,14,7); x.fillStyle='rgba(255,255,255,.16)'; x.fill(); rr(x,-bw/2,-7,bw*.6,14,7); x.fillStyle=AC; x.fill(); label(x,pr.text,0,-fs*.9,fs*.9,TXT); } else if(st7===1){ for(var s2=0;s2<5;s2++){ x.beginPath(); x.arc(-bw*.4+s2*bw*.2,0,9,0,7); x.fillStyle=s2<3?AC:'rgba(255,255,255,.2)'; x.fill(); } label(x,pr.text,0,fs*1.2,fs*.9,TXT); } else { x.beginPath(); x.arc(0,0,bw*.26,0,7); x.strokeStyle='rgba(255,255,255,.18)'; x.lineWidth=12; x.stroke(); x.beginPath(); x.arc(0,0,bw*.26,-Math.PI/2,-Math.PI/2+Math.PI*1.6); x.strokeStyle=AC; x.stroke(); label(x,pr.text,0,0,fs*1.1,TXT,800); } }
  else if(kind==='arrow'){ var st8=pr.style; x.strokeStyle=AC; x.lineWidth=Math.max(6,fs*.5); x.lineCap='round'; x.beginPath(); if(st8===1){ x.moveTo(-bw*.3,fs*.8); x.quadraticCurveTo(0,-fs*1.4,bw*.28,-fs*.2); } else if(st8===2){ x.moveTo(-bw*.05,0); x.lineTo(bw*.05,0); } else { x.moveTo(-bw*.28,0); x.lineTo(bw*.26,0); } x.stroke(); if(st8!==2){ x.beginPath(); x.moveTo(bw*.26,-fs*.6); x.lineTo(bw*.42,0); x.lineTo(bw*.26,fs*.6); x.closePath(); x.fillStyle=AC; x.fill(); } else { x.beginPath(); x.arc(0,0,fs*1.05,0,7); x.fillStyle=AC; x.fill(); x.beginPath(); x.arc(0,0,fs*1.9,0,7); x.strokeStyle=AC; x.lineWidth=3; x.stroke(); } }
  else if(kind==='frame'){ var st9=pr.style; var fw=bw*.62, fh=fw*1.1; rr(x,-fw/2,-fh/2,fw,fh,st9===1?6:16); x.fillStyle='rgba(255,255,255,.10)'; x.fill(); x.strokeStyle=st9===1?'#fff':AC; x.lineWidth=st9===1?8:3; x.stroke(); if(st9===1){ rr(x,-fw/2,-fh/2-fh*.16,fw,fh*.16,4); x.fillStyle='#fff'; x.fill(); } label(x,pr.text,0,fh*.28,fs*.9,TXT); }
  else if(kind==='table'){ var st10=pr.style, cols=st10===2?3:2, rows=st10===1?4:3; var tw=bw*.9, th=rows*fs*1.5; rr(x,-tw/2,-th/2,tw,th,8); x.fillStyle='rgba(22,38,33,.96)'; x.fill(); x.strokeStyle='rgba(255,255,255,.42)'; x.lineWidth=1.6; x.stroke(); x.fillStyle='rgba(47,212,122,.22)'; x.fillRect(-tw/2,-th/2,tw,th/rows); for(var r2=1;r2<rows;r2++){ x.beginPath(); x.moveTo(-tw/2,-th/2+r2*(th/rows)); x.lineTo(tw/2,-th/2+r2*(th/rows)); x.stroke(); } for(var c2=1;c2<cols;c2++){ x.beginPath(); x.moveTo(-tw/2+c2*(tw/cols),-th/2); x.lineTo(-tw/2+c2*(tw/cols),th/2); x.stroke(); } }
  x.restore();
}

/* ---- 40 بريست حركة: 8 اتجاهات × 5 منحنيات ---- */
var DIRS=[['يمين',1,0],['شمال',-1,0],['فوق',0,-1],['تحت',0,1],['يمين فوق',1,-1],['يمين تحت',1,1],['شمال فوق',-1,-1],['شمال تحت',-1,1]];
var CURVES=[['سريع',1],['ناعم',2],['ارتداد',3],['دوران',6],['تكبير',4],['تلاشي',5]];
var PRE=[];
DIRS.forEach(function(d,di){ CURVES.forEach(function(cv,ci){
  PRE.push({id:'m'+di+'_'+ci, name:'دخول من '+d[0]+' — '+cv[0], dx:d[1], dy:d[2], curve:cv[1]});
});});
window.GMPRESETS=PRE;

function buildKf(c,pre,dist){
  var dur=(c.gmMotion&&c.gmMotion.inDur)||0.8, outDur=(c.gmMotion&&c.gmMotion.outDur)||0.6;
  var tot=c.dur||5, d=dist==null?1.15:dist;
  var sx=0.5+pre.dx*d, sy=0.5+pre.dy*d;
  var kx=[[0,sx],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
  var ky=[[0,sy],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
  var op=[[0,0],[dur*0.6,1],[tot-outDur,1],[tot,0]];
  var kf={x:kx,y:ky,op:op};
  if(pre.curve===3){ // ارتداد: زيادة بسيطة بعد الوصول
    kx=[[0,sx],[dur*0.75,0.5-0.06*(pre.dx||1)],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.75,0.5-0.06*(pre.dy||1)],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  } else if(pre.curve===6){ // دوران
    kf.rot=[[0,-0.35],[dur,0],[tot-outDur,0],[tot,0.35]];
    kf.op=[[0,0],[dur*0.5,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===4){ // تكبير
    kf.sc=[[0,0.6],[dur,1],[tot-outDur,1],[tot,0.6]];
    kf.op=[[0,0],[dur*0.5,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===5){ // تلاشي فقط
    kf.x=[[0,0.5],[dur,0.5],[tot-outDur,0.5],[tot,0.5]];
    kf.y=[[0,0.5],[dur,0.5],[tot-outDur,0.5],[tot,0.5]];
    kf.op=[[0,0],[dur,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===1){ // سريع: معظم الحركة في أول ٣٠٪
    kx=[[0,sx],[dur*0.3,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.3,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  } else if(pre.curve===2){ // ناعم: نقطة وسط
    kx=[[0,sx],[dur*0.55,0.5+(sx-0.5)*0.35],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.55,0.5+(sy-0.5)*0.35],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  }
  return kf;
}
window.gmApplyPreset=function(c,pid){
  var pre=null; for(var i=0;i<PRE.length;i++) if(PRE[i].id===pid){ pre=PRE[i]; break }
  if(!pre) return null;
  var dist=0.5;
  try{ var m=c.gmMotion||{}; dist=(m.inDist!=null?m.inDist:1.15) }catch(e){}
  c.kf=buildKf(c,pre,dist); c.presetId=pid;
  try{ if(typeof buildTL==='function')buildTL(); if(typeof insp==='function')insp(); }catch(e){}
  return c.kf;
};

/* ---- واجهة المكتبة ---- */
function thumb(canvas,id,e){
  var x=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
  var k=(e==null?1:e);
  x.clearRect(0,0,w,h);
  var g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#123'); g.addColorStop(1,'#0a1512');
  x.fillStyle=g; x.fillRect(0,0,w,h);
  x.save();
  x.globalAlpha=0.25+0.75*k;
  var dy=(1-k)*h*0.35, sc=0.86+0.14*k;
  x.translate(w/2,h/2+dy); x.scale(sc,sc); x.translate(-w/2,-h/2);
  drawShape(x,{shapeId:id},0,w,h,{x:.5,y:.5,w:.62});
  x.restore();
}
function thumbLoop(){
  try{
    var w=document.getElementById('gmShapeWrap'); if(!w) return;
    var cv=w.querySelectorAll('canvas'), now=Date.now()/1000;
    for(var i=0;i<cv.length;i++){
      var c=cv[i], r=c.getBoundingClientRect();
      if(r.bottom<-40||r.top>innerHeight+40) continue;
      var ph=(now*0.55+i*0.11)%1;
      var e=ph<0.5?ph*2:(1-ph)*2;
      thumb(c,c.dataset.sid,e);
    }
  }catch(e){}
}
function grid(){
  try{
    if(typeof tab==='undefined'||tab!=='gshape') return;
    var g=document.getElementById('grid'); if(!g) return;
    var sig=(typeof tab!=='undefined'?tab:'')+'|'+(window.__gmShapeQ||'');
    var old=document.getElementById('gmShapeWrap');
    if(old && window.__gmGridSig===sig) return;
    window.__gmGridSig=sig;
    if(old) old.remove();
    var wrap=document.createElement('div'); wrap.id='gmShapeWrap';
    wrap.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:6px;padding:6px 2px 10px';
    var srch=document.createElement('input'); srch.id='gmShapeSearch'; srch.type='text'; srch.placeholder='ابحث في الأشكال…'; srch.value=window.__gmShapeQ||'';
    srch.style.cssText='grid-column:1/-1;width:100%;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:2px';
    srch.oninput=function(){ window.__gmShapeQ=this.value; var w=document.getElementById('gmShapeWrap'); if(w){ w.remove(); window.__gmGridSig=null; grid(); var n2=document.getElementById('gmShapeSearch'); if(n2){ n2.focus(); n2.setSelectionRange(n2.value.length,n2.value.length); } } };
    wrap.appendChild(srch);
    var fams={}; var Q=(window.__gmShapeQ||'').trim();
    SH.forEach(function(s){ if(Q && s[1].indexOf(Q)<0 && s[0].indexOf(Q)<0) return; (fams[s[2]]=fams[s[2]]||[]).push(s) });
    Object.keys(fams).forEach(function(f){
      var hd=document.createElement('div');
      hd.textContent=f+' ('+fams[f].length+')';
      hd.style.cssText='grid-column:1/-1;font:700 11px Cairo,sans-serif;color:#2fd47a;padding:6px 2px 2px';
      wrap.appendChild(hd);
      fams[f].forEach(function(s){
        var d=document.createElement('div'); d.className='it'; d.style.cssText='cursor:pointer;display:flex;flex-direction:column;gap:4px;padding:5px;border-radius:10px';
        var cv=document.createElement('canvas'); cv.width=120; cv.height=90; cv.dataset.sid=s[0]; cv.style.cssText='width:100%;border-radius:8px;background:#0a1512';
        thumb(cv,s[0]);
        d.appendChild(cv);
        var t=document.createElement('div'); t.textContent=s[1]; t.style.cssText='font:700 10px Cairo,sans-serif;color:#cfd3da;text-align:center;line-height:1.25';
        d.appendChild(t);
        d.onclick=function(e){ e.stopPropagation(); window.gmAddShape(s[0]) };
        wrap.appendChild(d);
      });
    });
    g.insertBefore(wrap,g.firstChild);
  }catch(e){}
}
window.gmShapesGrid=grid;
window.gmAddShape=function(id){
  var s=null; for(var i=0;i<SH.length;i++) if(SH[i][0]===id){ s=SH[i]; break }
  if(!s) s=SH[0];
  var c={type:'code',kind:'gshape',shapeId:s[0],name:s[1],track:'media',start:Math.max(0,S.t||0),dur:S.defDur||5,p:{x:.5,y:.5,w:.62,op:1},gmMotion:{inDir:5,inDist:1.15,outDir:5,outDist:1.15,inDur:.8,outDur:.6,same:true}};
  try{ addClip(c); }catch(e){ try{ S.clips.push(c); }catch(e2){} }
  try{ S.sel=c.id; buildTL(); insp(); }catch(e){}
  return c;
};
var oldRender=window.DRAW&&DRAW.render;
if(window.DRAW&&typeof oldRender==='function'){
  DRAW.render=function(ctx,c,lt,w,h,P){
    if(c.kind==='gshape'){ try{ drawShape(ctx,c,lt,w,h,P||c.p||{}); return }catch(e){} }
    return oldRender.apply(this,arguments);
  };
}
var oldGrid=window.buildGrid;
if(typeof oldGrid==='function'){ window.buildGrid=function(){ var r=oldGrid.apply(this,arguments); setTimeout(grid,0); return r; }; }
setInterval(grid,350);
setInterval(thumbLoop,90);

/* ---- بانل الـ40 بريست داخل الإنسبكتور ---- */
function presetPanel(){
  try{
    var host=document.getElementById('gmMotionPanel')||document.getElementById('insp');
    if(!host) return;
    if(document.getElementById('gmPreGrid')) return;
    var box=document.createElement('div'); box.id='gmPreGrid';
    box.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
    var hd=document.createElement('div'); hd.textContent='بريستات الحركة ('+PRE.length+')'; hd.style.cssText='font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px';
    box.appendChild(hd);
    var byDir={}; PRE.forEach(function(pr){ var k=pr.name.split(' — ')[0]; (byDir[k]=byDir[k]||[]).push(pr) });
    Object.keys(byDir).forEach(function(dir){
      var row=document.createElement('div'); row.style.cssText='display:flex;align-items:center;gap:4px;margin-bottom:3px';
      var lb=document.createElement('div'); lb.textContent=dir.replace('دخول من ',''); lb.style.cssText='flex:0 0 62px;font:700 9px Cairo,sans-serif;color:#8d99a8;text-align:right';
      row.appendChild(lb);
      var gw=document.createElement('div'); gw.style.cssText='display:grid;grid-template-columns:repeat(6,1fr);gap:3px;flex:1';
      byDir[dir].forEach(function(pr){
        var b=document.createElement('button'); b.type='button'; b.textContent=pr.name.split(' — ')[1]||'';
        b.title=pr.name;
        b.style.cssText='font:700 9px Cairo,sans-serif;padding:4px 1px;border-radius:6px;border:1px solid #2a2f38;background:#171b22;color:#cfd3da;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        b.onclick=function(e){ e.stopPropagation(); var c=null; try{c=sel()}catch(_){}; if(!c)return; window.gmApplyPreset(c,pr.id); b.style.background='#2fd47a'; b.style.color='#08130c'; setTimeout(function(){b.style.background='#171b22'; b.style.color='#cfd3da'},700); };
        gw.appendChild(b);
      });
      row.appendChild(gw); box.appendChild(row);
    });
    var note=document.createElement('div'); note.textContent='٨ اتجاهات × ٦ منحنيات — المدة من الحقول فوق'; note.style.cssText='font:400 9.5px Cairo,sans-serif;color:#8d99a8;margin-top:5px';
    box.appendChild(note);
    // خصائص الشكل المحدد
    var selc=null; try{ selc=sel() }catch(_){}
    if(selc&&selc.kind==='gshape'){
      var pr2=document.createElement('div'); pr2.id='gmShapeProps';
      pr2.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
      pr2.innerHTML='<div style="font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px">خصائص الشكل</div>'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">نص الشكل</label>'+
        '<input id="gmSText" type="text" value="'+String(selc.shapeText||'').replace(/"/g,'&quot;')+'" placeholder="اكتب النص" style="width:100%;padding:5px;border-radius:7px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:6px">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">عرض الشكل</label>'+
        '<input id="gmSW" type="range" min="20" max="95" value="'+Math.round(((selc.p&&selc.p.w)||0.62)*100)+'" style="width:100%">';
      host.appendChild(pr2);
      var ti=document.getElementById('gmSText');
      if(ti) ti.oninput=function(){ selc.shapeText=this.value; try{ renderNow() }catch(e){} };
      var sw=document.getElementById('gmSW');
      if(sw) sw.oninput=function(){ selc.p=selc.p||{}; selc.p.w=(+this.value)/100; try{ renderNow() }catch(e){} };
    }
    host.appendChild(box);
  }catch(e){}
}
setInterval(presetPanel,1100);

/* ---- خصائص الشكل المحدد (نص + عرض) ---- */
function shapeProps(){
  try{
    var host=document.getElementById('gmMotionPanel')||document.getElementById('insp');
    if(!host) return;
    var c=null; try{ c=sel() }catch(e){}
    if(c&&c.kind==='gshape') window.__gmLastShape=c.id;
    if(!c||c.kind!=='gshape'){ var lid=window.__gmLastShape; if(lid){ try{ var kk=S.clips.filter(function(x){return x.id===lid})[0]; if(kk&&kk.kind==='gshape') c=kk }catch(e){} } }
    var box=document.getElementById('gmShapeProps');
    if(!c||c.kind!=='gshape'){ if(box) box.remove(); return }
    if(!box){
      box=document.createElement('div'); box.id='gmShapeProps';
      box.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
      box.innerHTML='<div style="font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px">خصائص الشكل</div>'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">نص الشكل</label>'+
        '<input id="gmSText" type="text" style="width:100%;padding:5px;border-radius:7px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:6px">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">عرض الشكل</label>'+
        '<input id="gmSW" type="range" min="20" max="95" style="width:100%">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin:6px 0 3px">لون الشكل</label>'+
        '<input id="gmSC" type="color" value="#2fd47a" style="width:100%;height:26px;border-radius:7px;border:1px solid #2a2f38;background:#171b22">';
      host.appendChild(box);
    }
    var ti=document.getElementById('gmSText'), sw=document.getElementById('gmSW');
    if(ti&&document.activeElement!==ti){ ti.value=c.shapeText||''; ti.oninput=function(){ c.shapeText=this.value; try{ renderNow() }catch(e){} }; }
    if(sw&&document.activeElement!==sw){ sw.value=Math.round(((c.p&&c.p.w)||0.62)*100); sw.oninput=function(){ c.p=c.p||{}; c.p.w=(+this.value)/100; try{ renderNow() }catch(e){} }; }
    var sc=document.getElementById('gmSC');
    if(sc&&document.activeElement!==sc){ sc.value=c.shapeColor||'#2fd47a'; sc.oninput=function(){ c.shapeColor=this.value; try{ renderNow() }catch(e){} }; }
  }catch(e){}
}
setInterval(shapeProps,700);

})();

/* ===== gmLibTiles — تصغير بلاطات المكتبة + معاينة عند الهوفر ===== */
(function(){ if(window.__GMLIBT)return; window.__GMLIBT=1;
  var st=document.createElement('style'); st.id='gmLibTilesCss';
  st.textContent=[
   'html body #grid{grid-template-columns:repeat(auto-fill,minmax(62px,1fr))!important;gap:5px!important;padding:6px!important}',
   'html body #grid>.it{padding:3px!important;border-radius:8px!important;gap:3px!important}',
   'html body #grid>.it>canvas,html body #grid>.it>img{max-height:54px!important;height:auto!important;border-radius:6px!important}',
   'html body #grid>.it>div{font-size:8.5px!important;line-height:1.15!important;max-height:2.3em;overflow:hidden}',
   'html body #gmShapeWrap{grid-template-columns:repeat(auto-fill,minmax(62px,1fr))!important;gap:5px!important}',
   'html body #gmShapeWrap .it{padding:3px!important}',
   'html body #gmShapeWrap canvas{max-height:54px!important}',
   'html body #gmShapeWrap .it>div{font-size:8.5px!important;line-height:1.15!important}',
   '#gmHoverPrev{position:fixed;z-index:99998;pointer-events:none;display:none;padding:6px;border-radius:10px;background:#0f151c;border:1px solid #2fd47a;box-shadow:0 8px 24px #000a}',
   '#gmHoverPrev canvas,#gmHoverPrev img{display:block;width:150px;height:auto;border-radius:6px}',
   '#gmHoverPrev .nm{margin-top:4px;font:700 10px Cairo,sans-serif;color:#dfe7ee;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
  ].join('');
  document.head.appendChild(st);

  var box=null;
  function ensure(){ if(box&&document.body.contains(box))return box;
    box=document.createElement('div'); box.id='gmHoverPrev'; document.body.appendChild(box); return box; }
  function hide(){ if(box) box.style.display='none'; }
  function show(it,x,y){
    var b=ensure(); b.innerHTML='';
    var cv=it.querySelector('canvas');
    var img=it.querySelector('img');
    var nm=(it.textContent||'').trim().split('\n')[0].slice(0,40);
    if(cv){ var c2=document.createElement('canvas'); c2.width=cv.width; c2.height=cv.height; c2.getContext('2d').drawImage(cv,0,0); b.appendChild(c2); }
    else if(img){ var i2=document.createElement('img'); i2.src=img.src; b.appendChild(i2); }
    else return hide();
    var d=document.createElement('div'); d.className='nm'; d.textContent=nm; b.appendChild(d);
    b.style.display='block';
    var w=170,h=b.getBoundingClientRect().height||170;
    b.style.left=Math.min(x+16,innerWidth-w-8)+'px';
    b.style.top=Math.min(Math.max(8,y-h/2),innerHeight-h-8)+'px';
  }
  document.addEventListener('mousemove',function(e){
    var it=e.target.closest&&e.target.closest('#grid .it,#gmShapeWrap .it');
    if(!it){ hide(); return }
    show(it,e.clientX,e.clientY);
  },true);
  document.addEventListener('mouseleave',hide,true);
  document.addEventListener('scroll',hide,true);
  var _LIBCOLS='repeat(auto-fill,minmax(62px,1fr))';
  /* القيم بتتحط مرة واحدة وبس لما تتغير فعلاً. قبل كده كانت بتتحط كل ٤٠٠ مللي
     فبتعمل relayout لشبكة فيها أكتر من ألف بلاطة من غير أي داعي — وده كان
     إحساس «التاب تقيل» وهو مفتوح. */
  function fixCols(force){
    try{
      var g=document.getElementById('grid');
      if(g&&(force||g.__libCols!==_LIBCOLS)){
        g.__libCols=_LIBCOLS;
        g.style.setProperty('grid-template-columns',_LIBCOLS,'important');
        g.style.setProperty('gap','5px','important');
        g.style.setProperty('padding','6px','important');
      }
      var w=document.getElementById('gmShapeWrap');
      if(w&&(force||w.__libCols!==_LIBCOLS)){
        w.__libCols=_LIBCOLS;
        w.style.setProperty('grid-template-columns',_LIBCOLS,'important');
        w.style.setProperty('gap','5px','important');
      }
    }catch(e){}
  }
  setInterval(function(){fixCols(false)},2000); setTimeout(function(){fixCols(true)},1200); setTimeout(function(){fixCols(true)},3000);
  try{window.addEventListener('resize',function(){fixCols(true)})}catch(e){}
  window.gmLibTiles=function(){ return true };
})();

/* ===== gmScroll — مقبض سكرول ظاهر في المكتبة والإنسبكتور وكل القوايم ===== */
(function(){ if(window.__GMSCROLL)return; window.__GMSCROLL=1;
  var st=document.createElement('style'); st.id='gmScrollCss';
  st.textContent=[
   'html body ::-webkit-scrollbar{width:9px!important;height:9px!important}',
   'html body ::-webkit-scrollbar-track{background:#0d1218!important;border-radius:6px!important}',
   'html body ::-webkit-scrollbar-thumb{background:#46525f!important;border-radius:6px!important;border:2px solid #0d1218!important;min-height:36px!important}',
   'html body ::-webkit-scrollbar-thumb:hover{background:#2fd47a!important}',
   'html body ::-webkit-scrollbar-corner{background:#0d1218!important}',
   'html body #grid{overflow-y:auto!important;scrollbar-width:thin;scrollbar-color:#46525f #0d1218}',
   'html body #insp{overflow-y:auto!important;scrollbar-width:thin;scrollbar-color:#46525f #0d1218}',
   'html body #tabs{scrollbar-width:thin;scrollbar-color:#46525f #0d1218}'
  ].join('');
  document.head.appendChild(st);
})();

/* ===== gmThumb — مقبض سكرول ظاهر (مش معتمد على سكرولبار المتصفح) ===== */
(function(){ if(window.__GMTHUMB)return; window.__GMTHUMB=1;
  function mk(el){
    if(!el||!el.parentElement) return;
    var id='gmThumb_'+(el.id||'x');
    var t=document.getElementById(id);
    if(!t){ t=document.createElement('div'); t.id=id;
      t.style.cssText='position:absolute;width:6px;border-radius:4px;background:#5a6b7a;pointer-events:none;z-index:60;opacity:0;transition:opacity .15s';
      el.parentElement.style.position=el.parentElement.style.position||'relative';
      el.parentElement.appendChild(t);
    }
    function upd(){
      try{
        var r=el.getBoundingClientRect(), hr=el.parentElement.getBoundingClientRect();
        var can=el.scrollHeight>el.clientHeight+4 && r.height>20;
        t.style.opacity=can?'0.95':'0';
        if(!can) return;
        var hh=Math.max(28, r.height*(el.clientHeight/el.scrollHeight));
        t.style.height=hh+'px';
        var max=el.scrollHeight-el.clientHeight;
        var pos=(max>0?el.scrollTop/max:0)*(r.height-hh);
        t.style.top=Math.round(r.top-hr.top+pos)+'px';
        t.style.left=Math.round(r.right-hr.left-8)+'px';
      }catch(e){}
    }
    if(!el.__gmThumbBound){ el.__gmThumbBound=1; el.addEventListener('scroll',upd,{passive:true}); window.addEventListener('resize',upd); }
    upd(); return upd;
  }
  function all(){
    ['grid','insp','tabs'].forEach(function(id){
      var el=document.getElementById(id);
      if(el){ el.style.setProperty('overflow-y','auto','important'); mk(el); }
    });
  }
  setInterval(all,600); setTimeout(all,1200); setTimeout(all,3000);
})();

/* ===== gmPrev — معاينات حية للبلاطات (lazy: بس الظاهر والباندل مفتوح) ===== */
(function(){ if(window.__GMPREV)return; window.__GMPREV=1;
  var raf=null, t0=performance.now();
  function panelOpen(){
    var p=document.getElementById('grid');
    if(!p) return false;
    var r=p.getBoundingClientRect();
    return r.width>40 && r.height>40 && r.bottom>0 && r.top<innerHeight;
  }
  function visible(el){
    var r=el.getBoundingClientRect();
    return r.bottom>-20 && r.top<innerHeight+20 && r.width>0;
  }
  function prep(it){
    if(it.__gmp) return it.__gmp;
    var cv=it.querySelector('canvas');
    if(cv && cv.width>2){
      var buf=document.createElement('canvas'); buf.width=cv.width; buf.height=cv.height;
      buf.getContext('2d').drawImage(cv,0,0);
      it.__gmp={kind:'canvas',buf:buf,target:cv};
      return it.__gmp;
    }
    var img=it.querySelector('img');
    if(img && img.complete && img.naturalWidth>2){
      it.__gmp={kind:'img',src:img,target:null};
      return it.__gmp;
    }
    it.__gmp={kind:'none'};
    return it.__gmp;
  }
  function draw(p,ph){
    var e=ph<0.5?ph*2:(1-ph)*2;
    if(p.kind==='canvas'){
      var c=p.target, x=c.getContext('2d');
      x.clearRect(0,0,c.width,c.height);
      var sc=1+0.10*e, w=c.width*sc, h=c.height*sc;
      x.drawImage(p.buf,(c.width-w)/2,(c.height-h)/2+(1-e)*c.height*0.06,w,h);
    } else if(p.kind==='img'){
      var s=p.src; s.style.transformOrigin='50% 50%';
      s.style.transform='scale('+(1+0.06*e)+') translateY('+((1-e)*2).toFixed(1)+'px)';
    }
  }
  function tick(){
    raf=null;
    if(!panelOpen()){ setTimeout(loop,700); return }
    var now=performance.now(), ph=((now-t0)/2200)%1;
    var its=[].slice.call(document.querySelectorAll('#grid .it')).slice(0,120);
    var n=0;
    its.forEach(function(it,i){
      if(!visible(it)) return;
      var p=prep(it); if(p.kind==='none') return;
      draw(p,(ph+i*0.08)%1); n++;
    });
    window.__gmPrevCount=n;
    setTimeout(loop,90);
  }
  function loop(){ if(!raf) raf=setTimeout(tick,0) }
  setTimeout(loop,2500);
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) loop() });
})();

/* ===== gmPrev2 — معاينة حقيقية للانتقالات بمحرّك التطبيق نفسه (TRANS[k].f) ===== */
(function(){ if(window.__GMPREV2)return; window.__GMPREV2=1;
  function keys(){ var out=[]; try{ for(var k in TRANS){ if(k!=='none') out.push(k) } }catch(e){} return out }
  function draw(cv,key,p){
    var x=cv.getContext('2d'), sz=cv.width;
    x.clearRect(0,0,sz,sz);
    x.fillStyle='#15161e'; x.fillRect(0,0,sz,sz);
    var base=x.createLinearGradient(0,0,sz,sz); base.addColorStop(0,'#243044'); base.addColorStop(1,'#131a26');
    x.fillStyle=base; x.fillRect(sz*.1,sz*.15,sz*.8,sz*.7);
    var o={}; try{ o=TRANS[key].f(p,sz,sz,1)||{} }catch(e){}
    x.save(); x.globalAlpha=(o.a==null?1:o.a);
    x.translate(sz/2+(o.tx||0), sz/2+(o.ty||0)); x.rotate(o.r||0);
    var q=o.s||1; x.scale(q*(o.sx||1), q*(o.sy||1));
    var g=x.createLinearGradient(-30,-30,30,30); g.addColorStop(0,'#ffb04a'); g.addColorStop(1,'#ff5d8f');
    x.fillStyle=g; x.beginPath();
    if(x.roundRect) x.roundRect(-30,-30,60,60,12); else x.rect(-30,-30,60,60);
    x.fill(); x.restore();
  }
  function tick(){
    try{
      if(typeof tab==='undefined'||tab!=='trans'){ window.__gmPrev2Count=0; return }
      var g=document.getElementById('grid'); if(!g) return;
      var r=g.getBoundingClientRect(); if(r.width<40||r.height<40) return;
      var ks=keys(); if(!ks.length) return;
      var its=[].slice.call(g.querySelectorAll('.it'));
      var now=performance.now(), p=((now%1400)/1400);
      var n=0;
      its.forEach(function(it,i){
        var cv=it.querySelector('canvas'); if(!cv) return;
        var b=it.getBoundingClientRect(); if(b.bottom<-10||b.top>innerHeight+10) return;
        var k=ks[i]; if(!k) return;
        draw(cv,k,p); n++;
      });
      window.__gmPrev2Count=n;
    }catch(e){}
  }
  setInterval(tick,80);
})();

/* ===== gmAudioPrev — معاينة صوت حقيقية عند الهوفر على بلاطات الأصوات ===== */
(function(){ if(window.__GMAUDIO)return; window.__GMAUDIO=1;
  var ctx=null, src=null, gain=null, timer=null, plays=0;
  window.__gmAudioPlays=0;
  function keys(){ var out=[]; try{ for(var k in SOUNDS) out.push(k) }catch(e){} return out }
  function stop(){ try{ if(src){ src.stop(0) } }catch(e){} src=null; clearTimeout(timer); }
  function play(k){
    try{
      stop();
      ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
      if(ctx.state==='suspended') ctx.resume();
      var d=synth(k,8000); if(!d||!d.length) return;
      var buf=ctx.createBuffer(1,d.length,8000); buf.copyToChannel(d,0);
      src=ctx.createBufferSource(); src.buffer=buf;
      gain=ctx.createGain(); gain.gain.value=0.9;
      src.connect(gain); gain.connect(ctx.destination); src.start(0);
      plays++; window.__gmAudioPlays=plays;
      timer=setTimeout(stop,1400);
    }catch(e){}
  }
  document.addEventListener('mouseover',function(e){
    try{
      if(typeof tab==='undefined'||tab!=='sfx') return;
      var it=e.target.closest&&e.target.closest('#grid .it'); if(!it) return;
      var txt=(it.textContent||'').replace(' · مولّد','').trim();
      var ks=keys(), k=null;
      for(var j=0;j<ks.length;j++){ var nm=SOUNDS[ks[j]]; if(nm && (txt===nm || txt.indexOf(nm)===0)){ k=ks[j]; break } }
      if(!k) return;
      if(it.__gmAudioKey===k) return;
      it.__gmAudioKey=k; play(k);
    }catch(e){}
  },true);
  document.addEventListener('mouseleave',stop,true);
  window.gmAudioStop=stop; window.gmAudioPlay=play;
})();

/* ===== gms-library-animation v6 (ملحق في آخر الملف) ===== */

/* ---- إصلاح: أزرار شريط التايم لاين تفقد كلامها بعد قفل الإنسبكتور الطويل ---- */
(function(){ if(window.__GMTLLBL)return; window.__GMTLLBL=1;
  var orig=window.hideLabels;
  if(typeof orig==='function'){
    window.hideLabels=function(){
      var r=orig.apply(this,arguments);
      try{ document.querySelectorAll('#tlbar button').forEach(function(b){ if(b.querySelector(':scope > span.tlb')) b.dataset.gmtlb='1' }); }catch(e){}
      return r;
    };
  }
  function restore(){
    try{
      if(document.body.classList.contains('gmInspTall')) return;
      document.querySelectorAll('#tlbar button[data-gmtlb]').forEach(function(b){
        var sp=b.querySelector(':scope > span.tlb'); if(!sp) return;
        b.replaceChild(document.createTextNode(sp.textContent), sp);
        b.classList.remove('ib');
        delete b.dataset.gmtlb;
      });
    }catch(e){}
  }
  try{ new MutationObserver(function(){ restore() }).observe(document.body,{attributes:true,attributeFilter:['class']}); }catch(e){}
  setTimeout(restore,4000);
  setInterval(restore,900);
  window.gmRestoreTL=restore;
})();


/* ===== gmShapesV2 — مكتبة «أشكال جاهزة» (40 شكل) + 40 بريست حركة ===== */
(function(){ if(window.__GMSH2)return; window.__GMSH2=1;
var ACC='#2fd47a', INK='#0B1410', TXT='#EAF3EE';
function rr(x,cx,cy,w,h,r){ x.beginPath(); if(x.roundRect)x.roundRect(cx,cy,w,h,Math.min(r,w/2,h/2)); else x.rect(cx,cy,w,h); }
function glassBox(x,cx,cy,w,h,r,alpha){
  var g=x.createLinearGradient(0,cy-h/2,0,cy+h/2);
  g.addColorStop(0,'rgba(255,255,255,'+(0.30*alpha)+')');
  g.addColorStop(.45,'rgba(255,255,255,'+(0.12*alpha)+')');
  g.addColorStop(1,'rgba(255,255,255,'+(0.05*alpha)+')');
  rr(x,cx-w/2,cy-h/2,w,h,r); x.fillStyle=g; x.fill();
  x.strokeStyle='rgba(255,255,255,'+(0.55*alpha)+')'; x.lineWidth=Math.max(1.2,w*0.006); x.stroke();
  rr(x,cx-w/2+2,cy-h/2+2,w-4,h*0.30,r*0.7); x.fillStyle='rgba(255,255,255,'+(0.10*alpha)+')'; x.fill();
}
function label(x,t,cx,cy,size,col,weight){
  x.save(); x.fillStyle=col||TXT; x.textAlign='center'; x.textBaseline='middle';
  x.font=(weight||700)+' '+size+'px Tajawal, Cairo, sans-serif';
  try{ x.direction='rtl'; }catch(e){}
  x.fillText(t,cx,cy); x.restore();
}
function accentBar(x,cx,cy,w,h,r){ rr(x,cx-w/2,cy-h/2,w,h,r||h/2); x.fillStyle=ACC; x.fill(); }

var SH=[
 ['g-slab','لوح زجاج','زجاج','glass',{r:26,ratio:.66,text:'لوح'}],
 ['g-card','كارت زجاج','زجاج','glass',{r:20,ratio:.56,text:'كارت'}],
 ['g-chip','شريحة لوجو','زجاج','glass',{r:999,ratio:.26,text:'LOGO'}],
 ['g-bar','شريط باسم','زجاج','glass',{r:14,ratio:.18,text:'اسم الحلقة'}],
 ['g-circle','دايرة زجاج','زجاج','circle',{text:'دايرة'}],
 ['c-up','كارت طالع من تحت','كروت','cardUp',{text:'طالع'}],
 ['c-split','كارت بينقسم','كروت','cardSplit',{text:'بينقسم'}],
 ['c-fold','كارت بيتلم','كروت','cardFold',{text:'بيتلم'}],
 ['c-circle','دايرة بتفتح كارت','كروت','circleCard',{text:'بتفتح'}],
 ['c-liquid','إرجاع سائل','كروت','liquidBack',{text:'سائل'}],
 ['q-line','اقتباس بخط','اقتباس','quote',{style:0,text:'«الجملة هنا»'}],
 ['q-marks','اقتباس بعلامات','اقتباس','quote',{style:1,text:'«الجملة هنا»'}],
 ['q-box','اقتباس في صندوق','اقتباس','quote',{style:2,text:'«الجملة هنا»'}],
 ['q-side','اقتباس جانبي','اقتباس','quote',{style:3,text:'«الجملة هنا»'}],
 ['i-chip','شريحة معلومة','معلومة','info',{style:0,text:'معلومة'}],
 ['i-panel','بانل معلومة','معلومة','info',{style:1,text:'معلومة'}],
 ['i-icon','أيقونة معلومة','معلومة','info',{style:2,text:'معلومة'}],
 ['i-stat','رقم وإحصائية','معلومة','info',{style:3,text:'85%'}],
 ['s-pill','زر اشترك كبسولة','اشتراك','sub',{style:0,text:'اشترك'}],
 ['s-red','زر اشترك أحمر','اشتراك','sub',{style:1,text:'اشترك'}],
 ['s-glass','زر اشترك زجاج','اشتراك','sub',{style:2,text:'اشترك'}],
 ['b-new','شارة جديد','شارة','badge',{style:0,text:'جديد'}],
 ['b-live','شارة مباشر','شارة','badge',{style:1,text:'مباشر'}],
 ['b-verify','شارة موثّق','شارة','badge',{style:2,text:'موثّق'}],
 ['d-burst','خصم انفجاري','خصم','discount',{style:0,text:'50%'}],
 ['d-tag','تاج خصم','خصم','discount',{style:1,text:'خصم 30%'}],
 ['d-strip','شريط خصم','خصم','discount',{style:2,text:'خصم 20%'}],
 ['n-big','عدّاد رقم كبير','عدّاد','counter',{style:0,text:'1000'}],
 ['n-card','عدّاد في كارت','عدّاد','counter',{style:1,text:'250'}],
 ['n-ring','عدّاد في حلقة','عدّاد','counter',{style:2,text:'75%'}],
 ['p-bar','شريط تقدم','تقدم','progress',{style:0,text:'60%'}],
 ['p-steps','خطوات تقدم','تقدم','progress',{style:1,text:'3/5'}],
 ['p-ring','حلقة تقدم','تقدم','progress',{style:2,text:'80%'}],
 ['a-right','سهم يمين','سهم','arrow',{style:0}],
 ['a-curve','سهم منحني','سهم','arrow',{style:1}],
 ['a-dot','مؤشر نقطة','سهم','arrow',{style:2}],
 ['f-photo','إطار صورة','إطار','frame',{style:0,text:'صورة'}],
 ['f-polaroid','إطار بولارويد','إطار','frame',{style:1,text:'صورة'}],
 ['t-mini','جدول صغير','جدول','table',{style:0}],
 ['t-rows','جدول صفوف','جدول','table',{style:1}],
];
window.GMSHAPES=SH;

function drawShape(x,c,lt,w,h,P){
  var id=c.shapeId||'g-slab', s=null;
  for(var i=0;i<SH.length;i++) if(SH[i][0]===id){ s=SH[i]; break }
  if(!s) s=SH[0];
  var kind=s[3], pr=s[4]||{}, t=s[1];
  var AC=(c&&c.shapeColor)||ACC;
  if(c.shapeText) pr=Object.assign({},pr,{text:c.shapeText});
  var cx=(P.x==null?.5:P.x)*w, cy=(P.y==null?.5:P.y)*h;
  var bw=(P.w||0.62)*w, bh=bw*0.55;
  x.save(); x.translate(cx,cy);
  try{ x.direction='rtl'; }catch(e){}
  var fs=Math.max(12,bw*0.10);
  if(kind==='glass'){ bh=bw*pr.ratio; glassBox(x,0,0,bw,bh,pr.r*(bw/540),1); label(x,pr.text,0,0,fs*1.1,TXT); }
  else if(kind==='circle'){ var r=bw*0.34; x.beginPath(); x.arc(0,0,r,0,7); var g=x.createRadialGradient(0,-r*.4,r*.1,0,0,r); g.addColorStop(0,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,.08)'); x.fillStyle=g; x.fill(); x.strokeStyle='rgba(255,255,255,.55)'; x.lineWidth=2; x.stroke(); label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='cardUp'){ bh=bw*.62; rr(x,-bw/2,-bh/2,bw,bh,18); x.fillStyle='rgba(12,26,22,.86)'; x.fill(); x.strokeStyle=AC; x.lineWidth=2; x.stroke(); accentBar(x,0,bh/2-10,bw*.5,6); label(x,pr.text,0,-bh*.1,fs,TXT); }
  else if(kind==='cardSplit'){ bh=bw*.6; var gp=bw*.03; rr(x,-bw/2,-bh/2,bw/2-gp,bh,14); x.fillStyle='rgba(14,30,25,.9)'; x.fill(); rr(x,gp,-bh/2,bw/2-gp,bh,14); x.fill(); x.strokeStyle=AC; x.lineWidth=2; x.stroke(); label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='cardFold'){ bh=bw*.58; rr(x,-bw/2,-bh/2,bw,bh*.8,16); x.fillStyle='rgba(14,30,25,.9)'; x.fill(); x.beginPath(); x.moveTo(-bw/2,bh*.3); x.lineTo(bw/2,bh*.3); x.lineTo(bw/2,bh*.45); x.lineTo(-bw/2,bh*.45); x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,-bh*.1,fs,TXT); }
  else if(kind==='circleCard'){ var rr2=bw*.2; x.beginPath(); x.arc(0,0,rr2,0,7); x.fillStyle='rgba(47,212,122,.9)'; x.fill(); rr(x,-bw*.35,-bh*.18,bw*.7,bh*.36,10); x.fillStyle='rgba(255,255,255,.92)'; x.fill(); label(x,pr.text,0,-bh*.34,fs*.85,TXT); }
  else if(kind==='liquidBack'){ x.beginPath(); x.moveTo(-bw/2,0); x.bezierCurveTo(-bw*.2,-bw*.34,bw*.2,bw*.34,bw/2,0); x.lineTo(bw/2,bw*.26); x.bezierCurveTo(bw*.2,bw*.5,-bw*.2,-bw*.1,-bw/2,bw*.26); x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,bw*.05,fs*1.05,INK,800); }
  else if(kind==='cardStack'){ bh=bw*.5; for(var k=2;k>=0;k--){ rr(x,-bw/2+k*10,-bh/2-k*10,bw,bh,14); x.fillStyle=k?'rgba(255,255,255,'+(0.10+k*0.05)+')':'rgba(12,26,22,.9)'; x.fill(); if(!k){ x.strokeStyle=AC; x.lineWidth=2; x.stroke(); } } label(x,pr.text,0,0,fs,TXT); }
  else if(kind==='quote'){ var st=pr.style; if(st===2){ rr(x,-bw/2,-bw*.2,bw,bw*.4,14); x.fillStyle='rgba(12,26,22,.85)'; x.fill(); } if(st===3){ x.fillStyle=AC; x.fillRect(-bw/2-8,-bw*.2,6,bw*.4); } if(st===0){ x.fillStyle=AC; x.fillRect(-bw*.4,bw*.22,bw*.8,4); } if(st===1){ label(x,'❝',-bw/2+fs,-bw*.18,fs*2.4,AC); } label(x,pr.text,0,0,fs*1.15,TXT); }
  else if(kind==='info'){ var st2=pr.style; if(st2===1){ rr(x,-bw/2,-bw*.22,bw,bw*.44,16); x.fillStyle='rgba(12,26,22,.88)'; x.fill(); x.strokeStyle='rgba(255,255,255,.18)'; x.stroke(); } if(st2===2){ x.beginPath(); x.arc(-bw*.32,0,fs*.9,0,7); x.fillStyle=AC; x.fill(); label(x,'i',-bw*.32,0,fs*1.2,INK); } label(x,pr.text,st2===2?bw*.06:0,0,fs*1.2,TXT); }
  else if(kind==='sub'){ var st3=pr.style, bg=st3===1?'#E23B3B':(st3===2?'rgba(255,255,255,.16)':AC); var col=st3===2?TXT:INK; rr(x,-bw*.3,-fs*.95,bw*.6,fs*1.9,999); x.fillStyle=bg; x.fill(); if(st3===2){ x.strokeStyle='rgba(255,255,255,.6)'; x.lineWidth=2; x.stroke(); } label(x,pr.text,0,0,fs*1.05,col,700); }
  else if(kind==='badge'){ var st4=pr.style, bg2=st4===0?AC:(st4===1?'#E23B3B':'#3B82F6'); rr(x,-bw*.26,-fs*.9,bw*.52,fs*1.8,999); x.fillStyle=bg2; x.fill(); label(x,pr.text,0,0,fs*.95,st4===0?INK:'#fff',700); }
  else if(kind==='discount'){ var st5=pr.style; if(st5===0){ x.beginPath(); for(var a=0;a<24;a++){ var ang=a*Math.PI/12, rad=a%2?bw*.34:bw*.26; x.lineTo(Math.cos(ang)*rad,Math.sin(ang)*rad);} x.closePath(); x.fillStyle=AC; x.fill(); label(x,pr.text,0,0,fs*1.1,INK,800); } else if(st5===1){ rr(x,-bw*.3,-fs*1.1,bw*.6,fs*2.2,10); x.fillStyle=AC; x.fill(); label(x,pr.text,0,0,fs*1.0,INK,800); } else { rr(x,-bw/2,-fs*.85,bw,fs*1.7,6); x.fillStyle='rgba(226,59,59,.92)'; x.fill(); label(x,pr.text,0,0,fs,  '#fff',700); } }
  else if(kind==='counter'){ var st6=pr.style; if(st6===1){ rr(x,-bw*.32,-bw*.2,bw*.64,bw*.4,14); x.fillStyle='rgba(12,26,22,.9)'; x.fill(); } if(st6===2){ x.beginPath(); x.arc(0,0,bw*.26,0,7); x.strokeStyle='rgba(255,255,255,.2)'; x.lineWidth=10; x.stroke(); x.beginPath(); x.arc(0,0,bw*.26,-Math.PI/2,-Math.PI/2+Math.PI*1.6); x.strokeStyle=AC; x.stroke(); } label(x,pr.text,0,0,fs*(st6===0?2.0:1.5),TXT,800); }
  else if(kind==='progress'){ var st7=pr.style; if(st7===0){ rr(x,-bw/2,-7,bw,14,7); x.fillStyle='rgba(255,255,255,.16)'; x.fill(); rr(x,-bw/2,-7,bw*.6,14,7); x.fillStyle=AC; x.fill(); label(x,pr.text,0,-fs*.9,fs*.9,TXT); } else if(st7===1){ for(var s2=0;s2<5;s2++){ x.beginPath(); x.arc(-bw*.4+s2*bw*.2,0,9,0,7); x.fillStyle=s2<3?AC:'rgba(255,255,255,.2)'; x.fill(); } label(x,pr.text,0,fs*1.2,fs*.9,TXT); } else { x.beginPath(); x.arc(0,0,bw*.26,0,7); x.strokeStyle='rgba(255,255,255,.18)'; x.lineWidth=12; x.stroke(); x.beginPath(); x.arc(0,0,bw*.26,-Math.PI/2,-Math.PI/2+Math.PI*1.6); x.strokeStyle=AC; x.stroke(); label(x,pr.text,0,0,fs*1.1,TXT,800); } }
  else if(kind==='arrow'){ var st8=pr.style; x.strokeStyle=AC; x.lineWidth=Math.max(6,fs*.5); x.lineCap='round'; x.beginPath(); if(st8===1){ x.moveTo(-bw*.3,fs*.8); x.quadraticCurveTo(0,-fs*1.4,bw*.28,-fs*.2); } else if(st8===2){ x.moveTo(-bw*.05,0); x.lineTo(bw*.05,0); } else { x.moveTo(-bw*.28,0); x.lineTo(bw*.26,0); } x.stroke(); if(st8!==2){ x.beginPath(); x.moveTo(bw*.26,-fs*.6); x.lineTo(bw*.42,0); x.lineTo(bw*.26,fs*.6); x.closePath(); x.fillStyle=AC; x.fill(); } else { x.beginPath(); x.arc(0,0,fs*1.05,0,7); x.fillStyle=AC; x.fill(); x.beginPath(); x.arc(0,0,fs*1.9,0,7); x.strokeStyle=AC; x.lineWidth=3; x.stroke(); } }
  else if(kind==='frame'){ var st9=pr.style; var fw=bw*.62, fh=fw*1.1; rr(x,-fw/2,-fh/2,fw,fh,st9===1?6:16); x.fillStyle='rgba(255,255,255,.10)'; x.fill(); x.strokeStyle=st9===1?'#fff':AC; x.lineWidth=st9===1?8:3; x.stroke(); if(st9===1){ rr(x,-fw/2,-fh/2-fh*.16,fw,fh*.16,4); x.fillStyle='#fff'; x.fill(); } label(x,pr.text,0,fh*.28,fs*.9,TXT); }
  else if(kind==='table'){ var st10=pr.style, cols=st10===2?3:2, rows=st10===1?4:3; var tw=bw*.9, th=rows*fs*1.5; rr(x,-tw/2,-th/2,tw,th,8); x.fillStyle='rgba(22,38,33,.96)'; x.fill(); x.strokeStyle='rgba(255,255,255,.42)'; x.lineWidth=1.6; x.stroke(); x.fillStyle='rgba(47,212,122,.22)'; x.fillRect(-tw/2,-th/2,tw,th/rows); for(var r2=1;r2<rows;r2++){ x.beginPath(); x.moveTo(-tw/2,-th/2+r2*(th/rows)); x.lineTo(tw/2,-th/2+r2*(th/rows)); x.stroke(); } for(var c2=1;c2<cols;c2++){ x.beginPath(); x.moveTo(-tw/2+c2*(tw/cols),-th/2); x.lineTo(-tw/2+c2*(tw/cols),th/2); x.stroke(); } }
  x.restore();
}

/* ---- 40 بريست حركة: 8 اتجاهات × 5 منحنيات ---- */
var DIRS=[['يمين',1,0],['شمال',-1,0],['فوق',0,-1],['تحت',0,1],['يمين فوق',1,-1],['يمين تحت',1,1],['شمال فوق',-1,-1],['شمال تحت',-1,1]];
var CURVES=[['سريع',1],['ناعم',2],['ارتداد',3],['دوران',6],['تكبير',4],['تلاشي',5]];
var PRE=[];
DIRS.forEach(function(d,di){ CURVES.forEach(function(cv,ci){
  PRE.push({id:'m'+di+'_'+ci, name:'دخول من '+d[0]+' — '+cv[0], dx:d[1], dy:d[2], curve:cv[1]});
});});
window.GMPRESETS=PRE;

function buildKf(c,pre,dist){
  var dur=(c.gmMotion&&c.gmMotion.inDur)||0.8, outDur=(c.gmMotion&&c.gmMotion.outDur)||0.6;
  var tot=c.dur||5, d=dist==null?1.15:dist;
  var sx=0.5+pre.dx*d, sy=0.5+pre.dy*d;
  var kx=[[0,sx],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
  var ky=[[0,sy],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
  var op=[[0,0],[dur*0.6,1],[tot-outDur,1],[tot,0]];
  var kf={x:kx,y:ky,op:op};
  if(pre.curve===3){ // ارتداد: زيادة بسيطة بعد الوصول
    kx=[[0,sx],[dur*0.75,0.5-0.06*(pre.dx||1)],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.75,0.5-0.06*(pre.dy||1)],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  } else if(pre.curve===6){ // دوران
    kf.rot=[[0,-0.35],[dur,0],[tot-outDur,0],[tot,0.35]];
    kf.op=[[0,0],[dur*0.5,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===4){ // تكبير
    kf.sc=[[0,0.6],[dur,1],[tot-outDur,1],[tot,0.6]];
    kf.op=[[0,0],[dur*0.5,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===5){ // تلاشي فقط
    kf.x=[[0,0.5],[dur,0.5],[tot-outDur,0.5],[tot,0.5]];
    kf.y=[[0,0.5],[dur,0.5],[tot-outDur,0.5],[tot,0.5]];
    kf.op=[[0,0],[dur,1],[tot-outDur,1],[tot,0]];
  } else if(pre.curve===1){ // سريع: معظم الحركة في أول ٣٠٪
    kx=[[0,sx],[dur*0.3,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.3,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  } else if(pre.curve===2){ // ناعم: نقطة وسط
    kx=[[0,sx],[dur*0.55,0.5+(sx-0.5)*0.35],[dur,0.5],[tot-outDur,0.5],[tot,sx]];
    ky=[[0,sy],[dur*0.55,0.5+(sy-0.5)*0.35],[dur,0.5],[tot-outDur,0.5],[tot,sy]];
    kf.x=kx; kf.y=ky;
  }
  return kf;
}
window.gmApplyPreset=function(c,pid){
  var pre=null; for(var i=0;i<PRE.length;i++) if(PRE[i].id===pid){ pre=PRE[i]; break }
  if(!pre) return null;
  var dist=0.5;
  try{ var m=c.gmMotion||{}; dist=(m.inDist!=null?m.inDist:1.15) }catch(e){}
  c.kf=buildKf(c,pre,dist); c.presetId=pid;
  try{ if(typeof buildTL==='function')buildTL(); if(typeof insp==='function')insp(); }catch(e){}
  return c.kf;
};

/* ---- واجهة المكتبة ---- */
function thumb(canvas,id,e){
  var x=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
  var k=(e==null?1:e);
  x.clearRect(0,0,w,h);
  var g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#123'); g.addColorStop(1,'#0a1512');
  x.fillStyle=g; x.fillRect(0,0,w,h);
  x.save();
  x.globalAlpha=0.25+0.75*k;
  var dy=(1-k)*h*0.35, sc=0.86+0.14*k;
  x.translate(w/2,h/2+dy); x.scale(sc,sc); x.translate(-w/2,-h/2);
  drawShape(x,{shapeId:id},0,w,h,{x:.5,y:.5,w:.62});
  x.restore();
}
function thumbLoop(){
  try{
    var w=document.getElementById('gmShapeWrap'); if(!w) return;
    var cv=w.querySelectorAll('canvas'), now=Date.now()/1000;
    for(var i=0;i<cv.length;i++){
      var c=cv[i], r=c.getBoundingClientRect();
      if(r.bottom<-40||r.top>innerHeight+40) continue;
      var ph=(now*0.55+i*0.11)%1;
      var e=ph<0.5?ph*2:(1-ph)*2;
      thumb(c,c.dataset.sid,e);
    }
  }catch(e){}
}
function grid(){
  try{
    if(typeof tab==='undefined'||tab!=='gshape') return;
    var g=document.getElementById('grid'); if(!g) return;
    var sig=(typeof tab!=='undefined'?tab:'')+'|'+(window.__gmShapeQ||'');
    var old=document.getElementById('gmShapeWrap');
    if(old && window.__gmGridSig===sig) return;
    window.__gmGridSig=sig;
    if(old) old.remove();
    var wrap=document.createElement('div'); wrap.id='gmShapeWrap';
    wrap.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:6px;padding:6px 2px 10px';
    var srch=document.createElement('input'); srch.id='gmShapeSearch'; srch.type='text'; srch.placeholder='ابحث في الأشكال…'; srch.value=window.__gmShapeQ||'';
    srch.style.cssText='grid-column:1/-1;width:100%;padding:5px 8px;border-radius:8px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:2px';
    srch.oninput=function(){ window.__gmShapeQ=this.value; var w=document.getElementById('gmShapeWrap'); if(w){ w.remove(); window.__gmGridSig=null; grid(); var n2=document.getElementById('gmShapeSearch'); if(n2){ n2.focus(); n2.setSelectionRange(n2.value.length,n2.value.length); } } };
    wrap.appendChild(srch);
    var fams={}; var Q=(window.__gmShapeQ||'').trim();
    SH.forEach(function(s){ if(Q && s[1].indexOf(Q)<0 && s[0].indexOf(Q)<0) return; (fams[s[2]]=fams[s[2]]||[]).push(s) });
    Object.keys(fams).forEach(function(f){
      var hd=document.createElement('div');
      hd.textContent=f+' ('+fams[f].length+')';
      hd.style.cssText='grid-column:1/-1;font:700 11px Cairo,sans-serif;color:#2fd47a;padding:6px 2px 2px';
      wrap.appendChild(hd);
      fams[f].forEach(function(s){
        var d=document.createElement('div'); d.className='it'; d.style.cssText='cursor:pointer;display:flex;flex-direction:column;gap:4px;padding:5px;border-radius:10px';
        var cv=document.createElement('canvas'); cv.width=120; cv.height=90; cv.dataset.sid=s[0]; cv.style.cssText='width:100%;border-radius:8px;background:#0a1512';
        thumb(cv,s[0]);
        d.appendChild(cv);
        var t=document.createElement('div'); t.textContent=s[1]; t.style.cssText='font:700 10px Cairo,sans-serif;color:#cfd3da;text-align:center;line-height:1.25';
        d.appendChild(t);
        d.onclick=function(e){ e.stopPropagation(); window.gmAddShape(s[0]) };
        wrap.appendChild(d);
      });
    });
    g.insertBefore(wrap,g.firstChild);
  }catch(e){}
}
window.gmShapesGrid=grid;
window.gmAddShape=function(id){
  var s=null; for(var i=0;i<SH.length;i++) if(SH[i][0]===id){ s=SH[i]; break }
  if(!s) s=SH[0];
  var c={type:'code',kind:'gshape',shapeId:s[0],name:s[1],track:'media',start:Math.max(0,S.t||0),dur:S.defDur||5,p:{x:.5,y:.5,w:.62,op:1},gmMotion:{inDir:5,inDist:1.15,outDir:5,outDist:1.15,inDur:.8,outDur:.6,same:true}};
  try{ addClip(c); }catch(e){ try{ S.clips.push(c); }catch(e2){} }
  try{ S.sel=c.id; buildTL(); insp(); }catch(e){}
  return c;
};
var oldRender=window.DRAW&&DRAW.render;
if(window.DRAW&&typeof oldRender==='function'){
  DRAW.render=function(ctx,c,lt,w,h,P){
    if(c.kind==='gshape'){ try{ drawShape(ctx,c,lt,w,h,P||c.p||{}); return }catch(e){} }
    return oldRender.apply(this,arguments);
  };
}
var oldGrid=window.buildGrid;
if(typeof oldGrid==='function'){ window.buildGrid=function(){ var r=oldGrid.apply(this,arguments); setTimeout(grid,0); return r; }; }
setInterval(grid,350);
setInterval(thumbLoop,90);

/* ---- بانل الـ40 بريست داخل الإنسبكتور ---- */
function presetPanel(){
  try{
    var host=document.getElementById('gmMotionPanel')||document.getElementById('insp');
    if(!host) return;
    if(document.getElementById('gmPreGrid')) return;
    var box=document.createElement('div'); box.id='gmPreGrid';
    box.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
    var hd=document.createElement('div'); hd.textContent='بريستات الحركة ('+PRE.length+')'; hd.style.cssText='font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px';
    box.appendChild(hd);
    var byDir={}; PRE.forEach(function(pr){ var k=pr.name.split(' — ')[0]; (byDir[k]=byDir[k]||[]).push(pr) });
    Object.keys(byDir).forEach(function(dir){
      var row=document.createElement('div'); row.style.cssText='display:flex;align-items:center;gap:4px;margin-bottom:3px';
      var lb=document.createElement('div'); lb.textContent=dir.replace('دخول من ',''); lb.style.cssText='flex:0 0 62px;font:700 9px Cairo,sans-serif;color:#8d99a8;text-align:right';
      row.appendChild(lb);
      var gw=document.createElement('div'); gw.style.cssText='display:grid;grid-template-columns:repeat(6,1fr);gap:3px;flex:1';
      byDir[dir].forEach(function(pr){
        var b=document.createElement('button'); b.type='button'; b.textContent=pr.name.split(' — ')[1]||'';
        b.title=pr.name;
        b.style.cssText='font:700 9px Cairo,sans-serif;padding:4px 1px;border-radius:6px;border:1px solid #2a2f38;background:#171b22;color:#cfd3da;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        b.onclick=function(e){ e.stopPropagation(); var c=null; try{c=sel()}catch(_){}; if(!c)return; window.gmApplyPreset(c,pr.id); b.style.background='#2fd47a'; b.style.color='#08130c'; setTimeout(function(){b.style.background='#171b22'; b.style.color='#cfd3da'},700); };
        gw.appendChild(b);
      });
      row.appendChild(gw); box.appendChild(row);
    });
    var note=document.createElement('div'); note.textContent='٨ اتجاهات × ٦ منحنيات — المدة من الحقول فوق'; note.style.cssText='font:400 9.5px Cairo,sans-serif;color:#8d99a8;margin-top:5px';
    box.appendChild(note);
    // خصائص الشكل المحدد
    var selc=null; try{ selc=sel() }catch(_){}
    if(selc&&selc.kind==='gshape'){
      var pr2=document.createElement('div'); pr2.id='gmShapeProps';
      pr2.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
      pr2.innerHTML='<div style="font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px">خصائص الشكل</div>'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">نص الشكل</label>'+
        '<input id="gmSText" type="text" value="'+String(selc.shapeText||'').replace(/"/g,'&quot;')+'" placeholder="اكتب النص" style="width:100%;padding:5px;border-radius:7px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:6px">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">عرض الشكل</label>'+
        '<input id="gmSW" type="range" min="20" max="95" value="'+Math.round(((selc.p&&selc.p.w)||0.62)*100)+'" style="width:100%">';
      host.appendChild(pr2);
      var ti=document.getElementById('gmSText');
      if(ti) ti.oninput=function(){ selc.shapeText=this.value; try{ renderNow() }catch(e){} };
      var sw=document.getElementById('gmSW');
      if(sw) sw.oninput=function(){ selc.p=selc.p||{}; selc.p.w=(+this.value)/100; try{ renderNow() }catch(e){} };
    }
    host.appendChild(box);
  }catch(e){}
}
setInterval(presetPanel,1100);

/* ---- خصائص الشكل المحدد (نص + عرض) ---- */
function shapeProps(){
  try{
    var host=document.getElementById('gmMotionPanel')||document.getElementById('insp');
    if(!host) return;
    var c=null; try{ c=sel() }catch(e){}
    if(c&&c.kind==='gshape') window.__gmLastShape=c.id;
    if(!c||c.kind!=='gshape'){ var lid=window.__gmLastShape; if(lid){ try{ var kk=S.clips.filter(function(x){return x.id===lid})[0]; if(kk&&kk.kind==='gshape') c=kk }catch(e){} } }
    var box=document.getElementById('gmShapeProps');
    if(!c||c.kind!=='gshape'){ if(box) box.remove(); return }
    if(!box){
      box=document.createElement('div'); box.id='gmShapeProps';
      box.style.cssText='margin-top:8px;border-top:1px solid #ffffff18;padding-top:8px';
      box.innerHTML='<div style="font:700 11px Cairo,sans-serif;color:#2fd47a;margin-bottom:6px">خصائص الشكل</div>'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">نص الشكل</label>'+
        '<input id="gmSText" type="text" style="width:100%;padding:5px;border-radius:7px;border:1px solid #2a2f38;background:#171b22;color:#e6eef5;font:700 11px Cairo,sans-serif;margin-bottom:6px">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin-bottom:3px">عرض الشكل</label>'+
        '<input id="gmSW" type="range" min="20" max="95" style="width:100%">'+
        '<label style="display:block;font:400 10px Cairo,sans-serif;color:#9aa7b5;margin:6px 0 3px">لون الشكل</label>'+
        '<input id="gmSC" type="color" value="#2fd47a" style="width:100%;height:26px;border-radius:7px;border:1px solid #2a2f38;background:#171b22">';
      host.appendChild(box);
    }
    var ti=document.getElementById('gmSText'), sw=document.getElementById('gmSW');
    if(ti&&document.activeElement!==ti){ ti.value=c.shapeText||''; ti.oninput=function(){ c.shapeText=this.value; try{ renderNow() }catch(e){} }; }
    if(sw&&document.activeElement!==sw){ sw.value=Math.round(((c.p&&c.p.w)||0.62)*100); sw.oninput=function(){ c.p=c.p||{}; c.p.w=(+this.value)/100; try{ renderNow() }catch(e){} }; }
    var sc=document.getElementById('gmSC');
    if(sc&&document.activeElement!==sc){ sc.value=c.shapeColor||'#2fd47a'; sc.oninput=function(){ c.shapeColor=this.value; try{ renderNow() }catch(e){} }; }
  }catch(e){}
}
setInterval(shapeProps,700);

})();

/* ===== gmLibTiles — تصغير بلاطات المكتبة + معاينة عند الهوفر ===== */
(function(){ if(window.__GMLIBT)return; window.__GMLIBT=1;
  var st=document.createElement('style'); st.id='gmLibTilesCss';
  st.textContent=[
   'html body #grid{grid-template-columns:repeat(auto-fill,minmax(62px,1fr))!important;gap:5px!important;padding:6px!important}',
   'html body #grid>.it{padding:3px!important;border-radius:8px!important;gap:3px!important}',
   'html body #grid>.it>canvas,html body #grid>.it>img{max-height:54px!important;height:auto!important;border-radius:6px!important}',
   'html body #grid>.it>div{font-size:8.5px!important;line-height:1.15!important}',
   'html body #grid>.it>div{font-size:9px!important;line-height:1.2!important;display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;white-space:normal!important;text-overflow:clip!important;max-height:2.5em}',
   'html body #gmShapeWrap{grid-template-columns:repeat(auto-fill,minmax(62px,1fr))!important;gap:5px!important}',
   'html body #gmShapeWrap .it{padding:3px!important}',
   'html body #gmShapeWrap canvas{max-height:54px!important}',
   'html body #gmShapeWrap .it>div{font-size:8.5px!important;line-height:1.15!important}',
   '#gmHoverPrev{position:fixed;z-index:99998;pointer-events:none;display:none;padding:6px;border-radius:10px;background:#0f151c;border:1px solid #2fd47a;box-shadow:0 8px 24px #000a}',
   '#gmHoverPrev canvas,#gmHoverPrev img{display:block;width:150px;height:auto;border-radius:6px}',
   '#gmHoverPrev .nm{margin-top:4px;font:700 10px Cairo,sans-serif;color:#dfe7ee;text-align:center;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
  ].join('');
  document.head.appendChild(st);

  var box=null;
  function ensure(){ if(box&&document.body.contains(box))return box;
    box=document.createElement('div'); box.id='gmHoverPrev'; document.body.appendChild(box); return box; }
  function hide(){ if(box) box.style.display='none'; }
  function show(it,x,y){
    var b=ensure(); b.innerHTML='';
    var cv=it.querySelector('canvas');
    var img=it.querySelector('img');
    var nm=(it.textContent||'').trim().split('\n')[0].slice(0,40);
    if(cv){ var c2=document.createElement('canvas'); c2.width=cv.width; c2.height=cv.height; c2.getContext('2d').drawImage(cv,0,0); b.appendChild(c2); }
    else if(img){ var i2=document.createElement('img'); i2.src=img.src; b.appendChild(i2); }
    else return hide();
    var d=document.createElement('div'); d.className='nm'; d.textContent=nm; b.appendChild(d);
    b.style.display='block';
    var w=170,h=b.getBoundingClientRect().height||170;
    b.style.left=Math.min(x+16,innerWidth-w-8)+'px';
    b.style.top=Math.min(Math.max(8,y-h/2),innerHeight-h-8)+'px';
  }
  document.addEventListener('mousemove',function(e){
    var it=e.target.closest&&e.target.closest('#grid .it,#gmShapeWrap .it');
    if(!it){ hide(); return }
    show(it,e.clientX,e.clientY);
  },true);
  document.addEventListener('mouseleave',hide,true);
  document.addEventListener('scroll',hide,true);
  var _LIBCOLS='repeat(auto-fill,minmax(62px,1fr))';
  /* القيم بتتحط مرة واحدة وبس لما تتغير فعلاً. قبل كده كانت بتتحط كل ٤٠٠ مللي
     فبتعمل relayout لشبكة فيها أكتر من ألف بلاطة من غير أي داعي — وده كان
     إحساس «التاب تقيل» وهو مفتوح. */
  function fixCols(force){
    try{
      var g=document.getElementById('grid');
      if(g&&(force||g.__libCols!==_LIBCOLS)){
        g.__libCols=_LIBCOLS;
        g.style.setProperty('grid-template-columns',_LIBCOLS,'important');
        g.style.setProperty('gap','5px','important');
        g.style.setProperty('padding','6px','important');
      }
      var w=document.getElementById('gmShapeWrap');
      if(w&&(force||w.__libCols!==_LIBCOLS)){
        w.__libCols=_LIBCOLS;
        w.style.setProperty('grid-template-columns',_LIBCOLS,'important');
        w.style.setProperty('gap','5px','important');
      }
    }catch(e){}
  }
  setInterval(function(){fixCols(false)},2000); setTimeout(function(){fixCols(true)},1200); setTimeout(function(){fixCols(true)},3000);
  try{window.addEventListener('resize',function(){fixCols(true)})}catch(e){}
  window.gmLibTiles=function(){ return true };
})();

/* ===== gmScroll — مقبض سكرول ظاهر في المكتبة والإنسبكتور وكل القوايم ===== */
(function(){ if(window.__GMSCROLL)return; window.__GMSCROLL=1;
  var st=document.createElement('style'); st.id='gmScrollCss';
  st.textContent=[
   'html body ::-webkit-scrollbar{width:9px!important;height:9px!important}',
   'html body ::-webkit-scrollbar-track{background:#0d1218!important;border-radius:6px!important}',
   'html body ::-webkit-scrollbar-thumb{background:#46525f!important;border-radius:6px!important;border:2px solid #0d1218!important;min-height:36px!important}',
   'html body ::-webkit-scrollbar-thumb:hover{background:#2fd47a!important}',
   'html body ::-webkit-scrollbar-corner{background:#0d1218!important}',
   'html body #grid{overflow-y:auto!important;scrollbar-width:thin;scrollbar-color:#46525f #0d1218}',
   'html body #insp{overflow-y:auto!important;scrollbar-width:thin;scrollbar-color:#46525f #0d1218}',
   'html body #tabs{scrollbar-width:thin;scrollbar-color:#46525f #0d1218}'
  ].join('');
  document.head.appendChild(st);
})();

/* ===== gmThumb — مقبض سكرول ظاهر (مش معتمد على سكرولبار المتصفح) ===== */
(function(){ if(window.__GMTHUMB)return; window.__GMTHUMB=1;
  function mk(el){
    if(!el||!el.parentElement) return;
    var id='gmThumb_'+(el.id||'x');
    var t=document.getElementById(id);
    if(!t){ t=document.createElement('div'); t.id=id;
      t.style.cssText='position:absolute;width:6px;border-radius:4px;background:#5a6b7a;pointer-events:none;z-index:60;opacity:0;transition:opacity .15s';
      el.parentElement.style.position=el.parentElement.style.position||'relative';
      el.parentElement.appendChild(t);
    }
    function upd(){
      try{
        var r=el.getBoundingClientRect(), hr=el.parentElement.getBoundingClientRect();
        var can=el.scrollHeight>el.clientHeight+4 && r.height>20;
        t.style.opacity=can?'0.95':'0';
        if(!can) return;
        var hh=Math.max(28, r.height*(el.clientHeight/el.scrollHeight));
        t.style.height=hh+'px';
        var max=el.scrollHeight-el.clientHeight;
        var pos=(max>0?el.scrollTop/max:0)*(r.height-hh);
        t.style.top=Math.round(r.top-hr.top+pos)+'px';
        t.style.left=Math.round(r.right-hr.left-8)+'px';
      }catch(e){}
    }
    if(!el.__gmThumbBound){ el.__gmThumbBound=1; el.addEventListener('scroll',upd,{passive:true}); window.addEventListener('resize',upd); }
    upd(); return upd;
  }
  function all(){
    ['grid','insp','tabs'].forEach(function(id){
      var el=document.getElementById(id);
      if(el){ el.style.setProperty('overflow-y','auto','important'); mk(el); }
    });
  }
  setInterval(all,600); setTimeout(all,1200); setTimeout(all,3000);
})();

/* ===== gmPrev — معاينة متحركة بالـCSS (keyframes على الـcompositor) — من غير أي شغل JS لكل فريم ===== */
(function(){ if(window.__GMPREV)return; window.__GMPREV=1;
  var st=document.createElement('style'); st.id='gmPrevCss';
  st.textContent='@keyframes gmPrevPulse{0%{transform:scale(1)}50%{transform:scale(1.06)}100%{transform:scale(1)}}'+
    '#grid .it canvas,#grid .it img{transform-origin:50% 50%;backface-visibility:hidden}'+
    '#grid .it.gmPrevOn canvas,#grid .it.gmPrevOn img{animation:gmPrevPulse 2.2s ease-in-out infinite}'+
    'html body.gmPrevPaused #grid .it canvas,html body.gmPrevPaused #grid .it img{animation:none!important}';
  document.head.appendChild(st);
  function panelOpen(){
    var p=document.getElementById('grid');
    if(!p) return false;
    var r=p.getBoundingClientRect();
    return r.width>40 && r.height>40 && r.bottom>0 && r.top<innerHeight;
  }
  function apply(){
    var open=panelOpen() && !window.__gmPrevOff;
    var trans=(typeof tab!=='undefined'&&tab==='trans');
    if(!open||trans){
      var on=document.querySelectorAll('#grid .it.gmPrevOn');
      for(var k=0;k<on.length;k++) on[k].classList.remove('gmPrevOn');
      window.__gmPrevCount=0; return;
    }
    var idle=(Date.now()-(window.__gmLastMove||0))>20000;
    if(idle){
      var on2=document.querySelectorAll('#grid .it.gmPrevOn');
      for(var k2=0;k2<on2.length;k2++) on2[k2].classList.remove('gmPrevOn');
      window.__gmPrevCount=0; return;
    }
    var its=[].slice.call(document.querySelectorAll('#grid .it')).slice(0,120), n=0;
    for(var i=0;i<its.length;i++){
      var it=its[i], r=it.getBoundingClientRect();
      var vis=r.bottom>-20&&r.top<innerHeight+20&&r.width>0&&n<8;
      if(vis){
        if(!it.classList.contains('gmPrevOn')){
          it.classList.add('gmPrevOn');
          it.style.setProperty('--gmd',(-(i%7)*0.31)+'s');
          var c=it.querySelector('canvas,img');
          if(c){ c.style.animationDelay=(-(i%7)*0.31)+'s' }
        }
        n++;
      } else if(it.classList.contains('gmPrevOn')) it.classList.remove('gmPrevOn');
    }
    window.__gmPrevCount=n;
  }
  ['mousemove','wheel','keydown','pointerdown'].forEach(function(ev){ document.addEventListener(ev,function(){ window.__gmLastMove=Date.now() },{passive:true}) });
  window.__gmLastMove=Date.now();
  setInterval(apply,800); setTimeout(apply,2500);
})();

/* ===== gmPrev2 — معاينة حقيقية للانتقالات بمحرّك التطبيق نفسه (TRANS[k].f) ===== */
(function(){ if(window.__GMPREV2)return; window.__GMPREV2=1;
  function keys(){ var out=[]; try{ for(var k in TRANS){ if(k!=='none') out.push(k) } }catch(e){} return out }
  /* سبريت جاهز: التدرّج والزوايا بيتعملوا مرة واحدة، وبعدها drawImage بس (مفيش تخصيص لكل فريم) */
  var SPR=null;
  function sprite(){
    if(SPR) return SPR;
    SPR=document.createElement('canvas'); SPR.width=60; SPR.height=60;
    var s=SPR.getContext('2d');
    var g=s.createLinearGradient(0,0,60,60); g.addColorStop(0,'#ffb04a'); g.addColorStop(1,'#ff5d8f');
    s.fillStyle=g; s.beginPath();
    if(s.roundRect) s.roundRect(0,0,60,60,12); else s.rect(0,0,60,60);
    s.fill();
    return SPR;
  }
  var BG=null;
  function bgTile(sz){
    if(BG&&BG.width===sz) return BG;
    BG=document.createElement('canvas'); BG.width=sz; BG.height=sz;
    var x=BG.getContext('2d');
    x.fillStyle='#15161e'; x.fillRect(0,0,sz,sz);
    var base=x.createLinearGradient(0,0,sz,sz); base.addColorStop(0,'#243044'); base.addColorStop(1,'#131a26');
    x.fillStyle=base; x.fillRect(sz*.1,sz*.15,sz*.8,sz*.7);
    return BG;
  }
  function draw(cv,key,p){
    var x=cv.getContext('2d'), sz=cv.width;
    var bg=bgTile(sz);
    x.clearRect(0,0,sz,sz);
    x.drawImage(bg,0,0);
    var o={}; try{ o=TRANS[key].f(p,sz,sz,1)||{} }catch(e){}
    x.save(); x.globalAlpha=(o.a==null?1:o.a);
    x.translate(sz/2+(o.tx||0), sz/2+(o.ty||0)); x.rotate(o.r||0);
    var q=o.s||1; x.scale(q*(o.sx||1), q*(o.sy||1));
    /* التدرّج بيتعمل مرة واحدة لكل كانفس ويتعاد استخدامه — نفس شكل الرسم القديم بالظبط */
    var g=cv.__gmGrad;
    if(!g){ g=cv.__gmGrad=x.createLinearGradient(-30,-30,30,30); g.addColorStop(0,'#ffb04a'); g.addColorStop(1,'#ff5d8f'); }
    x.fillStyle=g; x.beginPath();
    if(x.roundRect) x.roundRect(-30,-30,60,60,12); else x.rect(-30,-30,60,60);
    x.fill(); x.restore();
  }
  function tick(){
    try{
      if(typeof tab==='undefined'||tab!=='trans'){ window.__gmPrev2Count=0; return }
      var g=document.getElementById('grid'); if(!g) return;
      var r=g.getBoundingClientRect(); if(r.width<40||r.height<40) return;
      var ks=keys(); if(!ks.length) return;
      var its=[].slice.call(g.querySelectorAll('.it'));
      var now=performance.now(), p=((now%1400)/1400);
      var MAXP=14;
      if(window.__gmPrevPause){ p=(window.__gmPrevP!==undefined?window.__gmPrevP:0.5) }
      var n=0;
      its.forEach(function(it,i){
        var cv=it.querySelector('canvas'); if(!cv) return;
        var b=it.getBoundingClientRect(); if(b.bottom<-10||b.top>innerHeight+10) return;
        var k=ks[i]; if(!k) return;
        if(n>=MAXP) return;
        draw(cv,k,p); n++;
      });
      window.__gmPrev2Count=n;
    }catch(e){}
  }
  window.gmPrevDraw=draw;
  setInterval(tick,110);
})();

/* ===== gmAudioPrev — معاينة صوت حقيقية عند الهوفر على بلاطات الأصوات ===== */
(function(){ if(window.__GMAUDIO)return; window.__GMAUDIO=1;
  var ctx=null, src=null, gain=null, timer=null, plays=0;
  window.__gmAudioPlays=0;
  function keys(){ var out=[]; try{ for(var k in SOUNDS) out.push(k) }catch(e){} return out }
  function stop(){ try{ if(src){ src.stop(0) } }catch(e){} src=null; clearTimeout(timer); }
  function play(k){
    try{
      stop();
      ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();
      if(ctx.state==='suspended') ctx.resume();
      var d=synth(k,8000); if(!d||!d.length) return;
      var buf=ctx.createBuffer(1,d.length,8000); buf.copyToChannel(d,0);
      src=ctx.createBufferSource(); src.buffer=buf;
      gain=ctx.createGain(); gain.gain.value=0.9;
      src.connect(gain); gain.connect(ctx.destination); src.start(0);
      plays++; window.__gmAudioPlays=plays;
      timer=setTimeout(stop,1400);
    }catch(e){}
  }
  document.addEventListener('mouseover',function(e){
    try{
      if(typeof tab==='undefined'||tab!=='sfx') return;
      var it=e.target.closest&&e.target.closest('#grid .it'); if(!it) return;
      var txt=(it.textContent||'').replace(' · مولّد','').trim();
      var ks=keys(), k=null;
      for(var j=0;j<ks.length;j++){ var nm=SOUNDS[ks[j]]; if(nm && (txt===nm || txt.indexOf(nm)===0)){ k=ks[j]; break } }
      if(!k) return;
      if(it.__gmAudioKey===k) return;
      it.__gmAudioKey=k; play(k);
    }catch(e){}
  },true);
  document.addEventListener('mouseleave',stop,true);
  window.gmAudioStop=stop; window.gmAudioPlay=play;
})();

/* ===== gmTxtStyles — ستايلات خطوط جاهزة (عربي/إنجليزي) للتاب نصوص ===== */
(function(){ if(window.GMTXTSTY)return; window.GMTXTSTY=1;
  var ST=[
    ['عنوان عربي ثقيل','ar','Alexandria',900,120,'#FFFFFF',{stroke:'#000000',strokeW:6}],
    ['عنوان عربي ذهبي','ar','Lalezar',400,118,'#E9A83A',{}],
    ['كابشن أبيض','ar','Tajawal',700,76,'#FFFFFF',{pill:'#000000aa'}],
    ['اقتباس فخم','ar','Amiri',700,92,'#F3E8CD',{}],
    ['كوفي هندسي','ar','Reem Kufi',700,104,'#FFFFFF',{stroke:'#2fd47a',strokeW:5}],
    ['نص ساخر','ar','Marhey',700,96,'#FFD95E',{}],
    ['English headline','en','Montserrat',800,110,'#FFFFFF',{}],
    ['Bold impact','en','Bungee',400,104,'#FFD95E',{stroke:'#000000',strokeW:6}],
    ['Serif quote','en','Playfair Display',700,88,'#F3E8CD',{}],
    ['Script accent','en','Caveat Brush',400,110,'#FFFFFF',{}],
    ['Tech mono','en','Press Start 2P',400,64,'#7dd3fc',{}],
    ['Poster slab','en','Alfa Slab One',400,96,'#FFFFFF',{stroke:'#ff5d8f',strokeW:5}]
  ];
  window.GMTXTSTYLES=ST;
  function apply(st){
    var name=st[0], script=st[1], font=st[2], w=st[3], size=st[4], col=st[5], extra=st[6]||{};
    var c=null; try{ c=sel() }catch(e){}
    if(!c || c.type!=='text'){
      try{
        c=addClip({type:'text',track:'text',text:(script==='ar'?'اكتب نصك هنا':'Your text here'),start:Math.max(0,S.t||0),dur:S.defDur||5,p:{x:.5,y:.5}});
      }catch(e){ return null }
    }
    try{ snap() }catch(e){}
    c.p=c.p||{};
    c.p.font=font; c.p.fw=w; c.p.size=size; c.p.col=col;
    if(extra.stroke){ c.p.stroke=extra.stroke; c.p.strokeW=extra.strokeW||5 } else { c.p.stroke=null }
    if(extra.pill){ c.p.pill=extra.pill } else { c.p.pill=null }
    try{ S.sel=c.id; buildTL(); insp(); req() }catch(e){}
    try{ toast('ستايل: '+name+' — '+font) }catch(e){}
    return c;
  }
  window.gmApplyTxtStyle=function(i){ var st=ST[i]; if(st) return apply(st); return null };
  function mount(){
    try{
      if(typeof tab==='undefined'||tab!=='text') return;
      var g=document.getElementById('grid'); if(!g) return;
      if(document.getElementById('gmTxtWrap')) return;
      var wrap=document.createElement('div'); wrap.id='gmTxtWrap';
      wrap.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px;padding:6px 2px 8px';
      var hd=document.createElement('div'); hd.textContent='ستايلات خطوط جاهزة ('+ST.length+')'; hd.style.cssText='grid-column:1/-1;font:700 11px Cairo,sans-serif;color:#2fd47a;padding:2px';
      wrap.appendChild(hd);
      ST.forEach(function(st,i){
        var d=document.createElement('div'); d.className='it'; d.style.cssText='cursor:pointer;padding:5px;border-radius:10px;background:#121821;border:1px solid #232b36';
        var cv=document.createElement('canvas'); cv.width=180; cv.height=64; cv.style.cssText='width:100%;border-radius:8px;background:#0a1017';
        var x=cv.getContext('2d');
        x.fillStyle='#0a1017'; x.fillRect(0,0,180,64);
        x.fillStyle=st[5]; x.textAlign='center'; x.textBaseline='middle';
        x.font=(st[3]||700)+' '+Math.min(30,st[4]*0.26)+'px "'+st[2]+'", Cairo, sans-serif';
        try{ x.direction = st[1]==='ar'?'rtl':'ltr' }catch(e){}
        x.fillText(st[1]==='ar'?'نموذج الخط':'Sample', 90, 32);
        d.appendChild(cv);
        var t=document.createElement('div'); t.textContent=st[0]; t.style.cssText='font:700 9.5px Cairo,sans-serif;color:#cfd3da;text-align:center;margin-top:3px';
        d.appendChild(t);
        d.onclick=function(e){ e.stopPropagation(); apply(st) };
        wrap.appendChild(d);
      });
      g.insertBefore(wrap,g.firstChild);
    }catch(e){}
  }
  setInterval(mount,700);
})();
