/* st-cpp3d.js — «مكتبة cpp-3d» كأداة جوّه Goby mon.
   ٩٦ ستايل طباعة/جرافيك بتتسطّب كتأثيرات على أي layer/نص عن طريق cpp3d-fx.js،
   والأداة دي بتعرض شيت المعاينة + مقياس أداء على جهاز المستخدم.
   التسطيب: install.md */
(function(){
 if(window.STCPP3D) return;
 const ID='cpp3d';
 const DEF={ w:1080, h:1350, cols:6, ink:'#d8a94a', bg:'#0b0d11', label:1, dur:6 };

 function sheet(g, params, W, H){
  const p=Object.assign({},DEF,params||{});
  const fx=window.CPP3D;
  g.save();
  g.fillStyle=p.bg; g.fillRect(0,0,W,H);
  if(!fx){ g.fillStyle='#fff'; g.font='28px Cairo,sans-serif'; g.fillText('cpp3d-fx.js مش محمّل',40,80); g.restore(); return; }
  const list=fx.presets, cols=Math.max(2,Math.min(10,p.cols|0));
  const rows=Math.ceil(list.length/cols);
  const cw=W/cols, chh=(H-(p.label?110:0))/rows;
  const cell=document.createElement('canvas');
  cell.width=Math.max(2,Math.round(cw)); cell.height=Math.max(2,Math.round(chh));
  const cg=cell.getContext('2d');
  const demo=document.createElement('canvas'); demo.width=cell.width; demo.height=cell.height;
  const dg=demo.getContext('2d');
  const grd=dg.createLinearGradient(0,0,cell.width,cell.height);
  grd.addColorStop(0,'#f2e6d0'); grd.addColorStop(0.5,'#c9a24a'); grd.addColorStop(1,'#2b2f3a');
  dg.fillStyle=grd; dg.fillRect(0,0,cell.width,cell.height);
  dg.fillStyle='#12151c'; dg.beginPath(); dg.arc(cell.width*0.42,cell.height*0.5,cell.height*0.30,0,Math.PI*2); dg.fill();
  dg.fillStyle='#e8ecf3'; dg.font=Math.round(cell.height*0.42)+'px Cairo,sans-serif';
  dg.textAlign='center'; dg.textBaseline='middle'; dg.fillText('ن',cell.width*0.5,cell.height*0.52);
  list.forEach(function(pr,i){
    const x=(i%cols)*cw, y=Math.floor(i/cols)*chh;
    cg.clearRect(0,0,cell.width,cell.height);
    try{ fx.apply(cg, fx.defaults(pr.id), demo, cell.width, cell.height, 0, false); }
    catch(e){ cg.drawImage(demo,0,0); }
    g.drawImage(cell,x,y,cw,chh);
    if(p.label){
      g.fillStyle='rgba(0,0,0,.55)'; g.fillRect(x,y+chh-20,cw,20);
      g.fillStyle=p.ink; g.font='11px Cairo,sans-serif'; g.textAlign='left'; g.textBaseline='middle';
      g.fillText('#'+pr.n, x+4, y+chh-10);
    }
  });
  if(p.label){
    g.fillStyle=p.ink; g.font='700 40px Cairo,sans-serif'; g.textAlign='right'; g.textBaseline='middle';
    g.fillText('٩٦ ستايل طباعة/جرافيك — جاهزة كأدوات', W-32, H-46);
    g.fillStyle='#8b96a6'; g.font='22px Cairo,sans-serif';
    g.fillText('المعرض الكامل ٦٣٠: assets/cpp3d/index.html', W-32, H-16);
  }
  g.restore();
 }

 const TOOL={
  id:ID, name:'مكتبة cpp-3d', cat:'جرافيك', icon:'◆',
  desc:'٩٦ ستايل طباعة/جرافيك من cpp-3d-styles كتأثيرات جاهزة على أي عنصر، ومعرض الـ٦٣٠ كامل.',
  params:DEF,
  size:function(p){ const q=Object.assign({},DEF,p||{}); return {w:q.w,h:q.h}; },
  render:function(canvasEl, params, t, st){
   const g=canvasEl.getContext('2d');
   sheet(g, Object.assign({},DEF,params||{}), canvasEl.width, canvasEl.height);
  },
  /* مقياس أداء على جهاز المستخدم: متوسط ms/فريم لكل kernel عند 1080p */
  bench:function(){
   const fx=window.CPP3D; if(!fx) return null;
   const W=1920,H=1080;
   const src=document.createElement('canvas'); src.width=W; src.height=H;
   const sg=src.getContext('2d');
   const grd=sg.createLinearGradient(0,0,W,H);
   grd.addColorStop(0,'#f2e6d0'); grd.addColorStop(0.5,'#c9a24a'); grd.addColorStop(1,'#2b2f3a');
   sg.fillStyle=grd; sg.fillRect(0,0,W,H);
   const dst=document.createElement('canvas'); dst.width=W; dst.height=H;
   const dg=dst.getContext('2d');
   const out={}; const seen={};
   fx.presets.forEach(function(p){
    if(seen[p.k]) return; seen[p.k]=1;
    const f=fx.defaults(p.id);
    for(let i=0;i<3;i++) fx.apply(dg,f,src,W,H,0,false);
    const t0=performance.now();
    for(let i=0;i<6;i++){ fx.apply(dg,f,src,W,H,i*0.01,false); dg.getImageData(0,0,1,1); }
    out[p.k]=+((performance.now()-t0)/6).toFixed(2);
   });
   return out;
  }
 };

 try{ if(window.STC&&STC.reg) STC.reg(TOOL); }catch(e){}
 try{
  window.TOOLMAN=window.TOOLMAN||[];
  if(!window.TOOLMAN.some(function(x){return x.id===ID}))
   window.TOOLMAN.push({id:ID,file:'st-cpp3d.js',name:'مكتبة cpp-3d',cat:'جرافيك'});
 }catch(e){}
 window.STCPP3D=TOOL;
})();
