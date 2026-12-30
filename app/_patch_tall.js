
/* ---- تكبير بانل الخصائص لطول البرنامج (زر ⤢ أو دبل كليك على الهيدر) + التايم لاين يقف قبله 8px ---- */
(function(){
  if(window.__GMTALL)return; window.__GMTALL=1;
  var KEY='gmInspTall';
  function on(){ try{ return localStorage.getItem(KEY)==='1' }catch(e){ return false } }
  function apply(v){
    document.body.classList.toggle('gmInspTall',!!v);
    try{ localStorage.setItem(KEY,v?'1':'0') }catch(e){}
    try{ GMS&&GMS.set&&GMS.set('panel.inspTall',!!v) }catch(e){}
    try{ req() }catch(e){}
  }
  window.gmInspTall=function(v){ apply(v===undefined?!on():!!v); return on(); };
  var st=document.createElement('style'); st.id='gmTallCss';
  st.textContent=[
   'body.gmInspTall #insp{grid-row:3 / 5!important;height:100%!important;align-self:stretch!important}',
   'body.gmInspTall #tl{grid-column:1 / 3!important;width:auto!important;margin-right:0!important}',
   'body.gmInspTall #tlwrap{max-height:none!important}',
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
})();
