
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
    if(!bg||!ban||!mk){ toastIt('مش لاقي ملفات القالب (assets)'); return }
    var D=Math.max(10, Math.ceil(S.dur||10));
    try{ S.w=1080; S.h=1920; S.fps=25; S.dur=D; S.t=0 }catch(e){}
    /* مسح المشهد الحالي وبناء القالب من الأول */
    try{ S.clips=[]; S.groups=[]; S.sel=null; S.msel=[] }catch(e){}
    try{ S.tracks.forEach(function(t){ t.id=t.id }); }catch(e){}
    function add(clip){ try{ return addClip(clip,false) }catch(e){ return null } }
    add({type:'media',track:'bg',el:bg,start:0,dur:D,p:{fit:'contain',x:.5,y:.5,op:1}});
    add({type:'media',track:'media',el:ban,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    add({type:'media',track:'media',el:mk,start:0,dur:D,p:{fit:'contain',x:.5,y:.5}});
    add({type:'text',track:'text',start:0,dur:D,text:'أنا أبيض بالليل',
      p:{x:0.4944,y:0.0948,size:96,col:'#322911',font:'Alexandria',align:'center',sh:0}});
    add({type:'text',track:'text',start:0,dur:D,text:'افتكاسات',
      p:{x:0.4981,y:0.875,size:86,col:'#E7A639',font:'Alexandria',align:'center',sh:0}});
    add({type:'text',track:'text',start:0,dur:D,text:'الحلقة 2 • مسرح مصر',
      p:{x:0.516,y:0.9219,size:30,col:'#9AA19F',font:'Alexandria',align:'center',sh:0}});
    try{ S.sel=null; S.msel=[] }catch(e){}
    try{ buildTL() }catch(e){}
    try{ req() }catch(e){}
    try{ toast('القالب اتحمّل: '+NAME+' — غيّر النص ورقم الحلقة من الخصائص') }catch(e){}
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
  setInterval(mount,800); setTimeout(mount,1500);
  window.gmDubTemplate=build; window.gmDubNotes=notesOverlay;
})();
