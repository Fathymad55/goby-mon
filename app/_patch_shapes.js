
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
      wrap.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:4px 0 8px';
      ['slab','card','chip','bar'].forEach(function(v){ wrap.appendChild(card(v)) });
      g.insertBefore(wrap,g.firstChild);
    }catch(e){}
  }
  setInterval(mount,800); setTimeout(mount,1500);
  setInterval(panel,900);
  window.gmAddShape=addShape; window.gmApplyMotion=applyMotion;
  /* تسجيل التاب */
  try{ if(typeof TABS!=='undefined'&&!TABS.some(function(t){return t[0]==='gshape'})){ TABS.push(['gshape','أشكال جاهزة']); try{TGROUPS.push(['أشكال',['gshape']])}catch(e){}; try{buildTabs()}catch(e){} } }catch(e){}
})();
