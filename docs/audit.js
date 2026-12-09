/* audit.js — محرك التدقيق: بيفحص كل أزرار الواجهة وكل أداة في الاستوديو ويقول الشغّال والميت.
   - الأزرار: بيدوّر على كل زرار في الواجهة ويشوف هو موصول بكود البرنامج ولا لأ.
   - الأدوات: بيحمّل ملف كل أداة فعلًا ويتأكد إنها سجّلت نفسها في السجل.
   - لوحة النتيجة: زرار «تدقيق» تحت تاب الأدوات. */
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
   let tl=[];
   const scope=opt.scope||document.body;
   const els=[...scope.querySelectorAll('button,[role="button"],input[type="button"],input[type="submit"]')].filter(e=>!e.closest('#auditBox'));
   const dead=[],wired=[];
   for(const e of els){
    const inline=!!(e.onclick||e.getAttribute('onclick'));
    const k=key(e),id=e.id,act=e.dataset.act,cls=String(e.className||'').split(' ')[0];
    const hit=inline||(id&&src.includes(id))||(act&&src.includes(act))||(cls&&src.includes(cls));
    (hit?wired:dead).push(k);
   }
   /* فحص حي: حمّل ملف كل أداة وشوف اتسجّلت في STC ولا لأ */
   let live=[];
   if(opt.tools!==false){
    const man=(window.TOOLMAN||[]);
    for(const e of man){
     const id=e.id,file=e.file;
     if(window.STC&&STC.tools&&STC.tools[id]){live.push({tool:id,opened:true,cached:true});continue}
     let ok=false,err=null;
     try{
      const t=await (await fetch(file)).text();
      const s=document.createElement('script');s.textContent=t;document.head.appendChild(s);s.remove();
      ok=!!(window.STC&&STC.tools&&STC.tools[id]);
     }catch(x){err=String(x.message||x)}
     live.push({tool:id,opened:ok,err});
    }
   }
   tl=[];try{tl=(window.STC&&STC.list)?STC.list():[]}catch(e){}
   const stubs=tl.filter(t=>t.stub).map(t=>t.id);
   const real=tl.filter(t=>!t.stub);
   const noImpl=real.filter(t=>!(t.build||t.mount||t.open||t.make||t.create)).map(t=>t.id);
   const cats={};for(const t of tl)cats[t.cat||'أخرى']=(cats[t.cat||'أخرى']||0)+1;
   return {toolsTotal:tl.length,toolsReal:real.length,toolsStub:stubs.length,stubList:stubs.slice(0,30),toolsNoImpl:noImpl.slice(0,20),cats,
    buttons:els.length,wired:wired.length,dead:dead.length,deadList:dead.slice(0,40),
    live:live,liveOk:live.filter(t=>t.opened).length,liveFail:live.filter(t=>!t.opened).map(t=>t.tool),
    files:document.scripts.length};
  },
  async panel(){
   let b=document.getElementById('auditBox');
   if(!b){b=document.createElement('div');b.id='auditBox';
    b.style.cssText='position:fixed;inset:6% 8%;z-index:99999;background:#12161f;color:#e8eefc;border:1px solid #2b3a55;border-radius:14px;padding:14px;overflow:auto;direction:rtl;font-size:12px';
    document.body.appendChild(b);}
   b.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b>تدقيق الواجهة</b><button id="auditX">إغلاق</button></div><p>بيشتغل… بيفحص الأزرار ويحمّل كل أداة.</p>';
   const x0=document.getElementById('auditX');if(x0)x0.onclick=()=>b.remove();
   const r=await this.run({tools:this.liveDefault!==false});
   b.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b>تدقيق الواجهة</b><button id="auditX">إغلاق</button></div>'
    +'<p style="line-height:1.9">أدوات في السجل: <b>'+r.toolsTotal+'</b> · مسجّلة بحق: <b style="color:#6ee7b7">'+r.toolsReal+'</b> · ناقصة: <b style="color:'+(r.toolsStub?'#fca5a5':'#6ee7b7')+'">'+r.toolsStub+'</b><br>'
    +'فحص حي: حمّلت <b>'+r.live.length+'</b> أداة · نجحت: <b style="color:#6ee7b7">'+r.liveOk+'</b> · فشلت: <b style="color:'+(r.liveFail.length?'#fca5a5':'#6ee7b7')+'">'+r.liveFail.length+'</b><br>'
    +'أزرار: <b>'+r.buttons+'</b> · موصولة بالكود: <b style="color:#6ee7b7">'+r.wired+'</b> · ميتة: <b style="color:'+(r.dead?'#fca5a5':'#6ee7b7')+'">'+r.dead+'</b></p>'
    +'<div style="max-height:42vh;overflow:auto"><table style="width:100%;border-collapse:collapse"><tr><th align="right">أداة</th><th>اتسجّلت</th></tr>'
    +r.live.map(t=>'<tr><td>'+t.tool+'</td><td style="color:'+(t.opened?'#6ee7b7':'#fca5a5')+'">'+(t.opened?'✓':'لا')+'</td></tr>').join('')+'</table></div>'
    +(r.dead?'<p style="color:#fca5a5">أزرار بلا كود: '+r.deadList.join(' · ')+'</p>':'');
   const x=document.getElementById('auditX');if(x)x.onclick=()=>b.remove();
   return r;
  }
 };
 window.AUDIT_READY=1;
})();
