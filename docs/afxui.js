/* afxui.js — كارت «معالجات الصوت (٢٠)» في لوحة الكليب الصوتي.
   بيحط القيم في c.p.fx، والمحرك (audiofx.js) بيرندرها مرة واحدة وبيستخدمها في المعاينة والتصدير. */
(function(){
 const DEF=[
  ['low','EQ منخفض (dB)',-24,24,1],['mid','EQ وسط (dB)',-24,24,1],['high','EQ عالي (dB)',-24,24,1],
  ['hp','High-pass (Hz)',0,1000,10],['lp','Low-pass (Hz)',0,20000,100],
  ['gate','بوابة الضوضاء',0,1,0.01],['comp','ضغط',0,1,0.01],['lim','ليمتر',0,1,0.01],
  ['deess','De-esser',0,1,0.01],['norm','تطبيع',0,1,0.01],
  ['rev','صدى الغرفة',0,1,0.01],['echo','إيكو',0,1,0.01],['drive','دفء/تشبّع',0,1,0.01],
  ['width','اتساع ستيريو',0,2,0.01],['mono','مونو',0,1,0.01],['dc','قطع DC',0,1,0.01],
  ['fin','فيد دخول (ث)',0,3,0.01],['fout','فيد خروج (ث)',0,3,0.01],['trim','قص السكوت',0,1,0.01],
  ['gain','مكسب (dB)',-24,24,1]
 ];
 function hasAud(c){return !!c&&(c.type==='audio'||(c.type==='media'&&(c._abuf0||c.abuf)))}
 window.AFXDEFUI=DEF;
 window.hasAud=hasAud;window.openAfx=function(c){try{c=c||sel();if(!hasAud(c)){toast('اختار كليب فيه صوت الأول');return}S.sel=c.id;S.msel=[c.id];insp();setTimeout(()=>{const b=document.getElementById('afxB');if(b){b.scrollIntoView({block:'center'});b.style.outline='2px solid var(--ac,#4fc3f7)';setTimeout(()=>{b.style.outline=''},1400)}},120)}catch(e){}};
 const _tb=()=>{const bar=document.getElementById('tlbar');if(!bar||document.getElementById('bAfx'))return bar?true:false;const b=document.createElement('button');b.id='bAfx';b.textContent='معالجات الصوت';b.title='٢٠ معالج على كليب الصوت المحدد';b.onclick=()=>window.openAfx();const k=document.getElementById('bDel');k?k.after(b):bar.appendChild(b);return true};
 if(!_tb()){const t0=setInterval(()=>{if(_tb())clearInterval(t0)},300)}
 function hook(){
 if(typeof _inspBuild!=='function'||_inspBuild.__afx)return false;
 const w=_inspBuild;
 _inspBuild=function(){
  w.apply(this,arguments);
  let c=null;try{c=sel()}catch(e){c=null}
  if(!hasAud(c))return;
  const el=document.getElementById('insp'); if(!el||el.querySelector('#afxB'))return;
  window.__AFXUI=1;
  const fx=c.p.fx||{};
  const row=d=>`<div style="margin:4px 0 7px"><div style="display:flex;justify-content:space-between;align-items:center;gap:4px"><label style="font-size:11px">${d[1]}</label><b class="ds-slv" id="afxv_${d[0]}" style="font-size:10px">${fx[d[0]]!==undefined?fx[d[0]]:(d[0]==='width'?1:0)}</b></div><div style="display:grid;grid-template-columns:minmax(45px,1fr) auto auto;align-items:center;gap:3px"><input style="width:100%;max-width:100%" type="range" min="${d[2]}" max="${d[3]}" step="${d[4]}" data-afx="${d[0]}" value="${fx[d[0]]!==undefined?fx[d[0]]:(d[0]==='width'?1:0)}"></div></div>`;
  el.insertAdjacentHTML('beforeend',`<div class="tcard" id="afxB" style="margin-top:10px"><h3>♫ معالجات الصوت (٢٠) · <b id="afxN">${(window.fxCount?fxCount(c.p.fx):0)}</b> شغّال</h3><div style="max-height:320px;overflow:auto">${DEF.map(row).join('')}</div><div class="tb" style="margin-top:6px"><button class="pri" id="afxGo">طبّق المعالجة</button><button id="afxClr">صفّر الكل</button></div><p style="color:var(--mu);font-size:11px;line-height:1.6;margin:4px 0 0">المعالجة بتتحسب مرة واحدة على بافر الكليب، ونفس النتيجة بتتسمع في المعاينة وبتتكتب في الملف المصدَّر.</p></div>`);
  el.querySelectorAll('[data-afx]').forEach(i=>{i.oninput=()=>{const k=i.dataset.afx;c.p.fx=c.p.fx||{};c.p.fx[k]=+i.value;const v=el.querySelector('#afxv_'+k);if(v)v.textContent=i.value;const n=el.querySelector('#afxN');if(n)n.textContent=String(window.fxCount?fxCount(c.p.fx):0);clearTimeout(c._afxT);c._afxT=setTimeout(()=>{try{fxApply(c,true)}catch(e){}},250)};});
  const go=el.querySelector('#afxGo'); if(go)go.onclick=async()=>{try{await fxApply(c)}catch(e){}};
  const clr=el.querySelector('#afxClr'); if(clr)clr.onclick=()=>{delete c.p.fx;delete c._fxbuf;c._fxkey=null;if(c.type!=='audio'&&c._abuf0)c.abuf=c._abuf0;insp();req();};
 };
 _inspBuild.__afx=1;return true}
 if(!hook()){const t=setInterval(()=>{if(hook())clearInterval(t)},200)}
})();
