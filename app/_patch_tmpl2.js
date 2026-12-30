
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
      var list=[['Tajawal','assets/fonts/Tajawal-Bold.ttf','700'],['Tajawal','assets/fonts/Tajawal-Medium.ttf','500'],['Lalezar','assets/fonts/Lalezar-Regular.ttf','400']];
      list.forEach(function(f){
        try{ var ff=new FontFace(f[0],'url('+f[1]+')',{weight:f[2]}); ff.load().then(function(l){ try{document.fonts.add(l)}catch(e){} }).catch(function(){}); }catch(e){}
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
      /* القصاصة */
      ctx.font='700 '+(SPEC.capSize*k)+'px Tajawal, Cairo, sans-serif';
      ctx.direction='rtl'; ctx.textAlign='center'; ctx.textBaseline='middle';
      var tw=ctx.measureText(cap||' ').width;
      var sw=Math.max(220*k, tw+SPEC.scrapPad*k), shh=SPEC.scrapH*k, sx=(w-sw)/2, sy=SPEC.scrapTop*k;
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
    try{ snap() }catch(e){}
    var bg=await loadImg('assets/gm-dub-bg2.png');
    var slot=await loadImg('assets/gm-dub-slot2.png');
    if(!bg){ toastIt('مش لاقي ملفات القالب'); return }
    var D=Math.max(10, Math.ceil(S.dur||10));
    try{ S.w=1080; S.h=1920; S.fps=25; S.dur=D; S.t=0 }catch(e){}
    try{ S.clips=[]; S.groups=[]; S.sel=null; S.msel=[] }catch(e){}
    function add(clip){ try{ var cc=addClip(clip,false); if(cc&&cc.type==='text'){ try{ cc.cap=0; delete cc.words; delete cc.cap }catch(e){} } return cc }catch(e){ return null } }
    add({type:'media',track:'bg',el:bg,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    if(slot) add({type:'media',track:'media',el:slot,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    var cap=add({type:'text',track:'text',start:0,dur:D,text:'أنا أبيض بالليل',
      p:{x:0.5,y:(SPEC.scrapTop+SPEC.capTopInScrap+SPEC.capSize*0.55)/1920,size:SPEC.capSize,col:SPEC.ink,font:'Tajawal',sh:0,shc:'transparent',shb:0}});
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
