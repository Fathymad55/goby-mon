/* st-cpp3d.js — «مكتبة cpp-3d» كأداة جوّه Goby mon.
   ٩٦ ستايل طباعة/جرافيك بتتسطّب كتأثيرات على أي layer/نص عن طريق cpp3d-fx.js،
   والأداة دي بتعرض شيت المعاينة + مقياس أداء على جهاز المستخدم.
   التسطيب: install.md */
(function(){
 if(window.STCPP3D) return;
 const ID='cpp3d';
 const DEF={ w:1080, h:1350, cols:6, ink:'#d8a94a', bg:'#0b0d11', label:1, family:'print', dur:6, amt:1 };

 function sheet(g, params, W, H){
  const p=Object.assign({},DEF,params||{});
  const fx=p.family==='optics'?window.CPP3D2:window.CPP3D;
  g.save();
  g.fillStyle=p.bg; g.fillRect(0,0,W,H);
  if(!fx){ g.fillStyle='#fff'; g.font='28px Cairo,sans-serif'; g.fillText('cpp3d-fx.js مش محمّل',40,80); g.restore(); return; }
  const list=fx.presets, cols=Math.max(2,Math.min(10,p.cols|0));
  const rows=Math.ceil(list.length/cols);
  const footer=p.label?Math.round(H*.083):0;
  const cw=W/cols, chh=(H-footer)/rows;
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
      const bar=Math.max(7,Math.min(20,Math.round(chh*.35)));
      g.fillStyle='rgba(0,0,0,.55)'; g.fillRect(x,y+chh-bar,cw,bar);
      g.fillStyle=p.ink; g.font=Math.max(6,Math.round(bar*.68))+'px Cairo,sans-serif'; g.textAlign='left'; g.textBaseline='middle';
      g.fillText('#'+pr.n,x+3,y+chh-bar/2);
    }
  });
  if(p.label){
    const scale=W/1080;
    g.fillStyle=p.ink;g.font='700 '+Math.max(12,Math.round(38*scale))+'px Cairo,sans-serif';g.textAlign='right';
    g.fillText(list.length+(p.family==='optics'?' ستايل بصريات وخامات':' ستايل طباعة وجرافيك'),W-16*scale,H-footer*.6,W-32*scale);
    g.fillStyle='#8b96a6';g.font=Math.max(9,Math.round(22*scale))+'px Cairo,sans-serif';
    g.fillText('المعرض المرجعي الكامل: ٦٣٠ ستايل',W-16*scale,H-footer*.22,W-32*scale);
  }
  g.restore();
 }

 const sheets=new Map();
 function paintSheet(cv,params){
  const p=Object.assign({},DEF,params||{}),W=cv.width,H=cv.height;
  const fx=p.family==='optics'?window.CPP3D2:window.CPP3D;
  const key=JSON.stringify([W,H,p.family,p.cols,p.bg,p.ink,p.label,fx?.presets.length]);
  let sheetCv=sheets.get(key);
  if(!sheetCv){
   sheetCv=document.createElement('canvas');sheetCv.width=W;sheetCv.height=H;
   sheet(sheetCv.getContext('2d'),p,W,H);
   sheets.set(key,sheetCv);if(sheets.size>2)sheets.delete(sheets.keys().next().value);
  }
  const g=cv.getContext('2d');g.clearRect(0,0,W,H);g.drawImage(sheetCv,0,0);
 }
 /* تطبيق ستايل بضغطة على الشيت: كل خلية في الشيت = ستايل، والضغطة بتحوّلها لكليب تأثير */
 let lastFxClip=null;
 function applyStyleById(id,family,amt){
  try{
   const c=(typeof sel==='function')?sel():null;
   if(!window.addLibFxClip)return null;
   const start=c?c.start:(S.t||0);
   const dur=c?c.dur:Math.max(1,(S.dur||6)-(S.t||0));
   const a=(amt==null)?1:Math.max(0,Math.min(1,+amt));
   const clip=addLibFxClip([{type:'cpp3d',id:id,family:family||'print',amount:a}],start,dur);
   if(clip){lastFxClip=clip;try{clip.name='cpp-3d #'+id;buildTL();insp();req()}catch(e){}}
   if(typeof toast==='function')toast(clip?('اتطبّق ستايل cpp-3d #'+id+(c?' على الكليب المحدد':' على التايم لاين')):'مفيش مسار مؤثرات فاضي');
   return clip;
  }catch(e){return null}
 }
 function bindSheetClicks(){
  const pv=document.getElementById('stPv');
  if(!pv||pv.dataset.cppClick)return;
  pv.dataset.cppClick='1';
  pv.addEventListener('click',function(e){
   try{
    if(!window.STU||!STU.tool||STU.tool.id!==ID)return;
    const cv=pv.querySelector('canvas');if(!cv)return;
    const r=cv.getBoundingClientRect();if(!r.width||!r.height)return;
    const x=(e.clientX-r.left)/r.width*cv.width,y=(e.clientY-r.top)/r.height*cv.height;
    const q=Object.assign({},DEF,STU.params||{});
    const fx=q.family==='optics'?window.CPP3D2:window.CPP3D;if(!fx||!fx.presets)return;
    const cols=Math.max(2,Math.min(10,q.cols|0)),rows=Math.ceil(fx.presets.length/cols);
    const footer=q.label?Math.round(cv.height*.083):0;
    const cw=cv.width/cols,chh=(cv.height-footer)/rows;
    if(chh<=0)return;
    const col=Math.floor(x/cw),row=Math.floor(y/chh);
    if(row<0||row>=rows)return;
    const pr=fx.presets[row*cols+col];if(!pr)return;
    applyStyleById(pr.id,q.family,q.amt==null?1:q.amt);
   }catch(err){}
  });
 }
 const TOOL={
  id:ID, name:'مكتبة cpp-3d', cat:'جرافيك', icon:'◆',
  desc:'٣٠١ ستايل من cpp-3d-styles كتأثيرات، ومعرض مرجعي للـ٦٣٠ كامل.',
  params:DEF,
  size:function(p){ const q=Object.assign({},DEF,p||{}); return {w:q.w,h:q.h}; },
  render:paintSheet,
  ui:function(host,ctx){
   const p=ctx.get()||DEF;
   host.innerHTML='<label class="ds-lab" for="cppFamily">مجموعة المعاينة</label><select id="cppFamily" class="ds-in"><option value="print">طباعة وجرافيك (٩٦)</option><option value="optics">بصريات وخامات (٢٠٥)</option></select>'+
    '<label class="ds-lab" for="cppAmt">قوة الستايل <b id="cppAmtV"></b></label><input id="cppAmt" class="ds-in" type="range" min="0.05" max="1" step="0.05" value="'+(p.amt==null?1:p.amt)+'">'+
    '<label class="ds-lab" for="cppCols">الأعمدة</label><input id="cppCols" class="ds-in" type="number" min="2" max="10" value="6">'+
    '<p class="ds-note">دوس على أي ستايل في الشيت وهيتحط كتأثير على الكليب المحدد (أو على التايم لاين). سلايدر القوة بيحدد قوة الستايل الجديد، ولو كليب cpp-3d محدد بيتعدل معاه فورًا. المعرض المرجعي بيعرض كل الـ٦٣٠.</p>'+
    '<a href="assets/cpp3d/index.html" target="_blank" rel="noopener" class="ds-btn">افتح المعرض المرجعي</a>';
   const family=host.querySelector('#cppFamily'),cols=host.querySelector('#cppCols'),amtEl=host.querySelector('#cppAmt'),amtV=host.querySelector('#cppAmtV');family.value=p.family||'print';cols.value=p.cols||6;
   function paintAmt(){amtV.textContent=' '+Math.round((+amtEl.value)*100)+'%';}
   paintAmt();
   amtEl.oninput=function(){
    const v=Math.max(.05,Math.min(1,+amtEl.value||1));
    paintAmt();ctx.set({amt:v});
    try{
     const cands=[];
     try{ if(typeof sel==='function')cands.push(sel()); }catch(e){}
     if(lastFxClip&&(S.clips||[]).indexOf(lastFxClip)>=0)cands.push(lastFxClip);
     for(const c of cands){
      const fx=c&&c.p&&c.p.fx;
      if(fx&&fx.length&&fx[0].type==='cpp3d'){fx[0].amount=v;if(typeof req==='function')req();break;}
     }
    }catch(e){}
   };
   family.onchange=()=>ctx.set({family:family.value,cols:family.value==='optics'?10:6},true);
   cols.onchange=()=>ctx.set({cols:Math.max(2,Math.min(10,+cols.value||6))});
   bindSheetClicks();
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
