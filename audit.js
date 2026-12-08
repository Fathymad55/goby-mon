/* audit.js — محرك التدقيق: بيفحص كل زرار وأداة في الواجهة ويقول الشغّال والميت.
   التدقيق بيقرا كود البرنامج نفسه (كل ملفات السكربت المحمّلة) وبيختبر فتح كل أداة فعلًا. */
(function(){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 let SRC=null;
 async function corpus(){
  if(SRC!==null)return SRC;
  const urls=[...document.scripts].map(s=>s.src).filter(Boolean);
  const parts=[];
  for(const u of urls){try{parts.push(await (await fetch(u)).text())}catch(e){}}
  SRC=parts.join('\n');return SRC;
 }
 function label(el){return (el.textContent||el.value||el.getAttribute('aria-label')||el.title||'').replace(/\s+/g,' ').trim().slice(0,40)}
 function key(el){return el.id?('#'+el.id):(el.dataset.act?('act:'+el.dataset.act):(el.className?('.'+String(el.className).split(' ')[0]):el.tagName.toLowerCase())+'|'+label(el))}
 window.AUDIT={
  liveDefault:true,
  async run(opt){
   opt=opt||{};const src=await corpus();
   const scope=opt.scope||document.body;
   const els=[...scope.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"]')]
     .filter(e=>!e.closest('#auditBox'));
   const dead=[],wired=[];
   for(const e of els){
    const inline=!!(e.onclick||e.getAttribute('onclick'));
    const k=key(e); const id=e.id; const act=e.dataset.act;
    const hit=inline||(id&&src.includes(id))||(act&&src.includes(act))||src.includes('closest(".'+String(e.className||'').split(' ')[0]+'"');
    (hit?wired:dead).push(k);
   }
   /* أدوات الاستوديو من السجل الحقيقي */
   let tl=[];try{tl=(window.STC&&STC.list)?STC.list():[]}catch(e){}
   const stubs=tl.filter(t=>t.stub).map(t=>t.id);
   const real=tl.filter(t=>!t.stub);
   const noImpl=real.filter(t=>!(t.build||t.mount||t.open||t.make||t.create)).map(t=>t.id);
   const cats={};for(const t of tl)cats[t.cat||'أخرى']=(cats[t.cat||'أخرى']||0)+1;
   /* فحص حي: افتح كل أداة في الاستوديو وشوف الملف بتاعها اتحمّل واتسجّل فعلًا */
   let live=[];
   if(opt.tools!==false&&window.STU){
    try{STU.open()}catch(e){}
    await sleep(1200);
    const btns=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='افتح');
    const list0=STC.list();
    for(const b of btns){
     const card=b.closest('div');const t=(card?card.textContent:'').replace('افتح','').trim().slice(0,40);
     const tool=list0.find(x=>t.includes(x.name)||x.name.includes(t.slice(0,10)));
     const id=tool?tool.id:t.slice(0,12);
     try{b.click()}catch(e){}
     await sleep(1100);
     live.push({tool:id,opened:!!(STC.tools[id])});
     const back=[...document.querySelectorAll('button')].find(x=>/رجوع|إغلاق|×/.test(x.textContent)&&x.offsetParent);
     if(back)try{back.click()}catch(e){}
     await sleep(250);
    }
   }
   const out={toolsTotal:tl.length,toolsReal:real.length,toolsStub:stubs.length,stubList:stubs.slice(0,30),toolsNoImpl:noImpl.slice(0,20),cats,
    buttons:els.length,wired:wired.length,dead:dead.length,deadList:dead.slice(0,40),tools:tRes.length,toolsOpened:tRes.filter(t=>t.opened).length,toolsFailed:tRes.filter(t=>!t.opened).slice(0,20),files:document.scripts.length};
   return out;
  },
  async panel(){
   let b=document.getElementById('auditBox');
   if(!b){b=document.createElement('div');b.id='auditBox';b.className='modal';
    b.style.cssText='position:fixed;inset:6% 8%;z-index:99999;background:#12161f;color:#e8eefc;border:1px solid #2b3a55;border-radius:14px;padding:14px;overflow:auto;direction:rtl;font-size:12px';
    document.body.appendChild(b);}
   b.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b>تدقيق الواجهة</b><button id="auditX">إغلاق</button></div><p>بيشتغل… بيفتح كل أداة ويختبرها، دقيقة تقريبًا.</p>';
   const x0=document.getElementById('auditX');if(x0)x0.onclick=()=>b.remove();
   const r=await this.run({tools:this.liveDefault!==false});
   b.style.zIndex='99999';
   b.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b>تدقيق الواجهة</b><button id="auditX">إغلاق</button></div>'
    +'<p style="line-height:1.8">أدوات في السجل:  <b>'+r.toolsTotal+'</b> · فيها تنفيذ حقيقي: <b style="color:#6ee7b7">'+r.toolsReal+'</b> · فاضية (stub): <b style="color:'+(r.toolsStub?'#fca5a5':'#6ee7b7')+'">'+r.toolsStub+'</b><br>أزرار: <b>'+r.buttons+'</b> · موصولة بالكود: <b style="color:#6ee7b7">'+r.wired+'</b> · ميتة: <b style="color:'+(r.dead?'#fca5a5':'#6ee7b7')+'">'+r.dead+'</b><br>أدوات: <b>'+r.tools+'</b> · فتحت فعلًا: <b style="color:#6ee7b7">'+r.toolsOpened+'</b> · فشلت: <b style="color:'+(r.toolsFailed.length?'#fca5a5':'#6ee7b7')+'">'+r.toolsFailed.length+'</b></p>'
    +'<p style="line-height:1.8">فحص حي: فتحت <b>'+r.live.length+'</b> أداة · نجحت: <b style="color:#6ee7b7">'+r.liveOk+'</b> · فشلت: <b style="color:'+(r.liveFail.length?'#fca5a5':'#6ee7b7')+'">'+r.liveFail.length+'</b></p>'
    +'<div style="max-height:38vh;overflow:auto"><table style="width:100%;border-collapse:collapse"><tr><th align="right">أداة</th><th>فتحت</th></tr>'
    +r.live.map(t=>'<tr><td>'+t.tool+'</td><td style="color:'+(t.opened?'#6ee7b7':'#fca5a5')+'">'+(t.opened?'✓':'لا')+'</td></tr>').join('')+'</table></div>'
    +(r.dead?'<p style="color:#fca5a5">أزرار بلا كود: '+r.deadList.join(' · ')+'</p>':'');
   const x=document.getElementById('auditX');if(x)x.onclick=()=>b.remove();
   return r;
  }
 };
 window.AUDIT_READY=1;
})();
