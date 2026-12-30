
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
