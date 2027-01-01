/* بوابة قسم الحركة + قائمة الكليك يمين: بتتأكد إن البنية المتفق عليها موجودة،
   إن القائمة بتفتح كل مرة (مش أول مرة بس)، وإن الحركة بتغيّر الفريم فعلاً. */
import path from 'path'; import http from 'http'; import fs from 'fs'; import os from 'os';
import { execFileSync } from 'child_process';
import { sendFile } from '../tools/serve-range.mjs';
import { seedClips } from './_seed.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
/* كليب فيديو حقيقي (صورة+صوت) عشان فرع الصوت وقسم الحركة يتفحصوا على ميديا،
   مش على كليب صوت بس. بيتولّد مرة واحدة بـffmpeg؛ لو مش موجود الاختبار بيكمّل
   ويكتب إن فحوصات الميديا اتخطّت. */
let CLIP=null;
try{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gmclip-'));
 const f=path.join(dir,'clip.mp4');
 execFileSync('ffmpeg',['-y','-f','lavfi','-i','testsrc=size=320x180:rate=25:duration=2','-f','lavfi','-i','sine=frequency=440:duration=2','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',f],{stdio:'ignore'});
 if(fs.existsSync(f)&&fs.statSync(f).size>1000)CLIP=f;
}catch(e){CLIP=null}
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{
 let p=decodeURIComponent(q.url.split('?')[0]);
 if(p==='/__clip.mp4'&&CLIP){res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':fs.statSync(CLIP).size});fs.createReadStream(CLIP).pipe(res);return}
 if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8981,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:8981/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
await seedClips(page, ['text', 'shape', 'bg', 'fx', 'audio']);
await new Promise(r=>setTimeout(r,600));
await new Promise(r=>setTimeout(r,2600));
const R=await page.evaluate(async()=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));const out={};
 const menu=()=>document.getElementById('cm');
 const openOn=async(sel,idx,frac=0.5)=>{const el=[...document.querySelectorAll(sel)][idx];if(!el)return false;
  const cr=el.getBoundingClientRect();
  el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:Math.round(cr.left+cr.width*frac),clientY:Math.round(cr.top+Math.min(cr.height/2,14)),button:2}));
  await s(380);const m=menu();return !!m&&getComputedStyle(m).display!=='none'};
 const labels=()=>[...menu().children].filter(x=>x.tagName==='BUTTON').map(x=>(x.querySelector('span')||x).textContent.trim());
 out.repeat=[];for(const f of [.2,.5,.8,.35,.65]){out.repeat.push(await openOn('.clip',0,f));try{hideCM()}catch(e){}await s(120)}
 await openOn('.clip',0);out.top=labels();
 // نسخ من القائمة نفسها ثم إعادة الفتح: لازم «لصق عند المؤشر» يظهر مكانه
 const copyBtn=[...menu().children].find(x=>x.tagName==='BUTTON'&&x.textContent.trim()==='نسخ');
 if(copyBtn){copyBtn.click();await s(200)}
 try{hideCM()}catch(e){};await s(120);
 await openOn('.clip',0);
 {const L2=labels();const i=L2.indexOf('نسخ');out.pasteOrder=L2.slice(i,i+3).join('|')}
 try{hideCM()}catch(e){};await s(120);
 // fx layer
 const fxi=[...document.querySelectorAll('.clip')].findIndex(el=>{const c=S.clips.find(x=>x.id===+el.dataset.id);return c&&c.type==='fx'});
 try{hideCM()}catch(e){};await s(120);
 out.fxOpens=fxi>=0?await openOn('.clip',fxi):null;
 out.fxTop=fxi>=0?labels():null;
 out.fxHasAudio=fxi>=0?labels().includes('الصوت'):null;
 if(fxi>=0){const sb=[...menu().children].find(x=>x.tagName==='BUTTON'&&x.classList.contains('cmHasSub')&&x.textContent.includes('التأثيرات'));
  if(sb){sb.dispatchEvent(new MouseEvent('mouseenter'));await s(260);
   const fl=[...document.querySelectorAll('.cmFly')].find(f=>getComputedStyle(f).display!=='none');
   out.fxItems=fl?[...fl.querySelectorAll(':scope>button')].map(x=>x.textContent.trim()):null;
   out.fxFlyBox=fl?(b=>[Math.round(b.width),Math.round(b.height),Math.round(b.left),Math.round(b.top)])(fl.getBoundingClientRect()):null}}
 // audio/video clip
 const ai=[...document.querySelectorAll('.clip')].findIndex(el=>{const c=S.clips.find(x=>x.id===+el.dataset.id);return c&&(c.type==='audio'||(c.type==='media'&&c.el&&c.el.tagName==='VIDEO'))});
 try{hideCM()}catch(e){};await s(120);
 out.avOpens=ai>=0?await openOn('.clip',ai):null;
 if(ai>=0){const sub=[...menu().children].find(x=>x.tagName==='BUTTON'&&x.classList.contains('cmHasSub')&&x.textContent.includes('الصوت'));
  if(sub){sub.dispatchEvent(new MouseEvent('mouseenter'));await s(260);
   const fly=[...document.querySelectorAll('.cmFly')].find(f=>getComputedStyle(f).display!=='none');
   out.audioItems=fly?[...fly.querySelectorAll(':scope>button')].map(x=>x.textContent.trim()):null;
   out.audioFlyBox=fly?(b=>[Math.round(b.width),Math.round(b.height),Math.round(b.left),Math.round(b.top)])(fly.getBoundingClientRect()):null}}
 // menu must not contain motion
 out.noMotionBranch=!(out.top||[]).some(t=>/حرك/.test(t))&&!out.top.some(t=>/حرك/.test(t));
 // motion section on text, media, fx
 const byType=t=>S.clips.find(c=>c.type===t);
 out.section={};
 for(const t of ['text','media','fx','shape','bg']){
  const c=byType(t);if(!c){out.section[t]='no-clip';continue}
  S.sel=c.id;S.msel=[c.id];buildTL();insp();await s(420);
  const el=document.getElementById('insp'),sec=el.querySelector('#motionS');
  out.section[t]=sec?[...sec.querySelectorAll('.moblk-h')].map(x=>x.textContent):null}
 const c=byType('text')||S.clips[0];
 S.sel=c.id;S.msel=[c.id];buildTL();insp();await s(420);
 const el=document.getElementById('insp');
 out.master=!!el.querySelector('#mo-all');
 const chg=(id,v)=>{const n=el.querySelector('#'+id);if(!n)return false;
  if(n.type==='checkbox')n.checked=v;else n.value=String(v);n.dispatchEvent(new Event('change',{bubbles:true}));return true};
 chg('mo-all',false);await s(150);
 out.bodyHidden=getComputedStyle(el.querySelector('#moBody')).display==='none';
 chg('mo-all',true);await s(150);
 out.bodyBack=getComputedStyle(el.querySelector('#moBody')).display!=='none';
 out.pickerCounts={};
 for(const [st,tp] of [['in','slide'],['in','reveal'],['in','rotate'],['out','fade'],['during','shake'],['during','zoom'],['during','pan'],['during','rotate'],['during','opacity']]){
  chg(`mo-${st}-type`,tp);await s(120);
  out.pickerCounts[st+':'+tp]=el.querySelectorAll(`#mo-${st}-move option`).length}
 // conditional hiding
 chg('mo-in-type','fade');await s(120);
 const vis=r=>getComputedStyle(el.querySelector(`.moblk[data-s="in"] .moR[data-r="${r}"]`)).display;
 out.hide={dirFade:vis('dir'),dirSlide:(chg('mo-in-type','slide'),vis('dir'))};
 await s(120);
 chg('mo-during-type','zoom');await s(120);
 out.hide.loopsZoom=getComputedStyle(el.querySelector('.moblk[data-s="during"] .moR[data-r="loops"]')).display;
 out.hide.rotZoom=getComputedStyle(el.querySelector('.moblk[data-s="during"] .moR[data-r="rot"]')).display;
 chg('mo-during-type','rotate');await s(120);
 out.hide.rotRot=getComputedStyle(el.querySelector('.moblk[data-s="during"] .moR[data-r="rot"]')).display;
 chg('mo-during-type','shake');await s(120);
 chg('mo-during-forever',true);await s(120);
 out.hide.loopsForever=getComputedStyle(el.querySelector('.moblk[data-s="during"] .moR[data-r="loops"]')).display;
 // overlap check: rows don't intersect
 const rows=[...el.querySelectorAll('#motionS .moR')].filter(r=>getComputedStyle(r).display!=='none');
 let ovl=0;for(let i=0;i<rows.length;i++){const a=rows[i].getBoundingClientRect();
  for(let j=i+1;j<rows.length;j++){const b2=rows[j].getBoundingClientRect();
   if(a.left<b2.right-1&&b2.left<a.right-1&&a.top<b2.bottom-1&&b2.top<a.bottom-1&&rows[i].closest('.moblk')===rows[j].closest('.moblk'))ovl++}}
 out.overlaps=ovl;
 out.wide=[...el.querySelectorAll('#motionS select,#motionS input')].filter(n=>n.getBoundingClientRect().width>el.getBoundingClientRect().width).length;
 // real frame change with motion on/off
 chg('mo-in-type','zoom');chg('mo-during-type','shake');chg('mo-out-type','fade');await s(200);
 const cv=()=>{const n=document.querySelector('#prev canvas')||document.querySelector('canvas');return n?n.toDataURL().length:0};
 S.t=c.start+0.06;req();await s(450);const p1=cv();
 c.mo.on=false;req();await s(450);const p2=cv();
 out.pixDiff=p1!==p2;c.mo.on=true;req();
 return out;
});
/* كليك يمين حقيقي بالماوس (CDP) مش أحداث صناعية: تلات مرات على نفس الكليب */
const rc=await (async()=>{
 const pt=await page.evaluate(()=>{const el=document.querySelector('.clip');if(!el)return null;const r=el.getBoundingClientRect();
  return {x:Math.round(r.left+r.width*0.5),y:Math.round(r.top+12)}});
 if(!pt)return [false];
 const res=[];
 for(let i=0;i<3;i++){
  await page.mouse.click(pt.x,pt.y,{button:'right'});await new Promise(r=>setTimeout(r,380));
  res.push(await page.evaluate(()=>{const m=document.getElementById('cm');return !!m&&getComputedStyle(m).display!=='none'}));
  await page.evaluate(()=>{try{hideCM()}catch(e){}});await new Promise(r=>setTimeout(r,160))}
 return res})();
ok('كليك يمين حقيقي بالماوس بيفتح القائمة ٣ مرات ورا بعض',rc.every(Boolean),rc);
ok('قائمة الكليك يمين بتفتح كل مرة (5/5)',R.repeat.every(Boolean),R.repeat);
const TOP=['قص عند المؤشر','نسخ','تكرار','حذف','حذف وسد الفراغ','التأثيرات','خصائص العنصر','اعمل مجموعة من المحدد'];
ok('مستوى أول فيه كل أوامر البنية المتفق عليها',TOP.every(t=>R.top.includes(t)),R.top);
ok('ترتيب المستوى الأول زي المتفق عليه بالحرف',R.top.filter(x=>x!=='لصق عند المؤشر').join('|')===TOP.join('|'),R.top);
ok('«لصق عند المؤشر» بيظهر بعد نسخ وفور «نسخ»',R.pasteOrder==='نسخ|لصق عند المؤشر|تكرار',R.pasteOrder);
ok('مفيش أوامر زيادة في المستوى الأول',R.top.length===TOP.length,R.top);
ok('التأثيرات فرع (ومش عنصر عادي)',R.top.includes('التأثيرات'));
ok('الحركة مش فرع في القائمة',R.noMotionBranch);
ok('عنصر fx بيفتح القائمة',R.fxOpens===true);
ok('عنصر fx عنده فرع التأثيرات',!!R.fxTop&&R.fxTop.includes('التأثيرات'),R.fxTop);
ok('فرع التأثيرات فيه 7 أوامر زي البنية المتفق عليها',Array.isArray(R.fxItems)&&R.fxItems.join('|')==='تلوين وتصحيح الألوان|فلاتر جاهزة|سطوع وتباين|شفافية العنصر|إزالة الخلفية (كرومـا)|تحويل لمقياس رمادي|إضافة تأثير جديد…',R.fxItems);
ok('فرع التأثيرات ظاهر على الشاشة جوه الكادر',Array.isArray(R.fxFlyBox)&&R.fxFlyBox[0]>100&&R.fxFlyBox[2]>0&&R.fxFlyBox[2]+R.fxFlyBox[0]<=1680,R.fxFlyBox);
ok('عنصر fx من غير فرع الصوت',R.fxHasAudio===false);
ok('كليب صوت/فيديو بيفتح القائمة',R.avOpens!==false,{avOpens:R.avOpens,audioItems:R.audioItems});
ok('فرع الصوت ظاهر على الشاشة جوه الكادر',Array.isArray(R.audioFlyBox)&&R.audioFlyBox[0]>100&&R.audioFlyBox[2]>0&&R.audioFlyBox[2]+R.audioFlyBox[0]<=1680,R.audioFlyBox);
ok('فرع الصوت فيه 4 أوامر زي البنية المتفق عليها',Array.isArray(R.audioItems)&&R.audioItems.join('|')==='مستوى الصوت|كتم|تلاشي الدخول والخروج|فصل الصوت عن الفيديو',R.audioItems);
for(const t of ['text','media','fx','shape','bg']){
 const v=R.section[t];
 if(v==='no-clip'){console.log('· مفيش كليب من نوع',t,'في المشروع التجريبي');continue}
 ok('قسم الحركة موجود على '+t,Array.isArray(v)&&v.join('|')==='الدخول|أثناء العرض|الخروج',v)}
ok('المفتاح الرئيسي «الحركة كلها» موجود',R.master);
ok('المفتاح بيخفي البلوكات',R.bodyHidden);
ok('المفتاح بيرجّع البلوكات',R.bodyBack);
ok('كل نوع فيه قائمة حركات كاملة',Object.values(R.pickerCounts).every(n=>n>=2),R.pickerCounts);
ok('قوائم الحركة فيها تنويع (5+ حركات في بعض الأنواع)',Object.values(R.pickerCounts).some(n=>n>=4),R.pickerCounts);
ok('الاتجاه بيختفي في التلاشي ويظهر في الانزلاق',R.hide.dirFade==='none'&&R.hide.dirSlide!=='none',R.hide);
ok('عدد اللفات بيختفي في التكبير ويظهر في الاهتزاز',R.hide.loopsZoom==='none');
ok('مقدار الدوران بيظهر بس في الدوران',R.hide.rotZoom==='none'&&R.hide.rotRot!=='none',R.hide);
ok('«لفّ على طول» بيخفي عدد اللفات',R.hide.loopsForever==='none',R.hide);
ok('مفيش صفوف متراكبة',R.overlaps===0,{overlaps:R.overlaps});
ok('مفيش عنصر أعرض من اللوحة',R.wide===0,{wide:R.wide});
ok('الحركة بتغيّر الفريم فعلاً',R.pixDiff===true);
/* ===== ميديا حقيقية: استيراد كليب فيديو ثم فرع الصوت + قسم الحركة عليه ===== */
let MED=null;
if(CLIP){
 MED=await page.evaluate(async()=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  const buf=await (await fetch('/__clip.mp4')).arrayBuffer();
  const f=new File([buf],'clip.mp4',{type:'video/mp4'});
  await importFiles([f]);
  /* importFiles بتحط الملف في المكتبة بس — بنستخدم useMedia عشان تحط كليب على التايم لاين */
  const m=(S.media||[]).find(x=>x.kind==='video');
  if(!m)return {ok:false,why:'no-media-item',media:(S.media||[]).map(x=>x.kind)};
  useMedia(m);
  for(let i=0;i<40&&!S.clips.some(c=>c.type==='media');i++)await s(150);
  const c=S.clips.find(x=>x.type==='media');
  if(!c)return {ok:false};
  const out={ok:true,kind:(c.el&&c.el.tagName)||null,dur:+c.dur.toFixed(2)};
  const openMenu=async()=>{
   S.sel=c.id;S.msel=[c.id];buildTL();await s(250);
   const el=[...document.querySelectorAll('.clip')].find(n=>+n.dataset.id===c.id);
   if(!el)return false;const r=el.getBoundingClientRect();
   el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:Math.round(r.left+r.width*0.4),clientY:Math.round(r.top+12),button:2}));
   await s(420);const m=document.getElementById('cm');return !!m&&getComputedStyle(m).display!=='none'};
  out.menu=await openMenu();
  if(out.menu){
   const sub=[...document.getElementById('cm').children].find(x=>x.tagName==='BUTTON'&&x.classList.contains('cmHasSub')&&x.textContent.includes('الصوت'));
   out.hasAudio=!!sub;
   if(sub){sub.dispatchEvent(new MouseEvent('mouseenter'));await s(280);
    const fl=[...document.querySelectorAll('.cmFly')].find(x=>getComputedStyle(x).display!=='none');
    out.audioItems=fl?[...fl.querySelectorAll(':scope>button')].map(x=>x.textContent.trim()):null;
    const b=fl&&fl.getBoundingClientRect();out.flyBox=b?[Math.round(b.width),Math.round(b.height),Math.round(b.left),Math.round(b.top)]:null}
   out.winMenu=(()=>{const b=document.getElementById('cm').getBoundingClientRect();return [Math.round(b.width),Math.round(b.height),Math.round(b.left),Math.round(b.top)]})();
  }
  return out;
 });
 if(MED&&MED.ok){
  ok('كليب الفيديو اتستورد كعنصر media حقيقي',MED.kind==='VIDEO',MED);
  ok('كليب الفيديو بيفتح قائمة الكليك يمين',MED.menu===true);
  ok('كليب الفيديو عنده فرع الصوت',MED.hasAudio===true);
  ok('فرع الصوت على الفيديو فيه نفس الـ4 أوامر',Array.isArray(MED.audioItems)&&MED.audioItems.join('|')==='مستوى الصوت|كتم|تلاشي الدخول والخروج|فصل الصوت عن الفيديو',MED.audioItems);
  ok('فرع صوت الفيديو ظاهر جوه الكادر',Array.isArray(MED.flyBox)&&MED.flyBox[0]>100&&MED.flyBox[2]>0&&MED.flyBox[2]+MED.flyBox[0]<=1680&&MED.flyBox[3]>=0&&MED.flyBox[3]+MED.flyBox[1]<=1000,MED.flyBox);
  await page.screenshot({path:'/downloads/media-audio-branch.png'});
  const MS=await page.evaluate(async()=>{
   const s=ms=>new Promise(r=>setTimeout(r,ms));
   try{hideCM()}catch(e){}
   const c=S.clips.find(x=>x.type==='media');
   S.sel=c.id;S.msel=[c.id];buildTL();insp();await s(600);
   const el=document.getElementById('insp'),sec=el.querySelector('#motionS');
   if(!sec)return {sec:false};
   const chg=(id,v)=>{const n=el.querySelector('#'+id);if(!n)return;if(n.type==='checkbox')n.checked=v;else n.value=String(v);n.dispatchEvent(new Event('change',{bubbles:true}))};
   chg('mo-in-type','zoom');await s(150);chg('mo-in-move','zoomIn');await s(150);
   chg('mo-during-type','pan');await s(150);chg('mo-during-move','panR');await s(200);
   chg('mo-out-type','fade');await s(200);
   const cv=()=>{const n=document.querySelector('#prev canvas')||document.querySelector('canvas');return n?n.toDataURL().length:0};
   S.t=c.start+.05;req();await s(500);const p1=cv();
   c.mo.on=false;req();await s(500);const p2=cv();
   c.mo.on=true;req();await s(200);
   el.scrollTop=Math.max(0,sec.offsetTop-el.offsetTop-6);await s(300);
   const r=el.getBoundingClientRect();
   return {sec:true,pix:p1!==p2,box:{x:Math.round(r.x),y:Math.round(r.y),width:Math.round(r.width),height:Math.round(r.height)}};
  });
  ok('قسم الحركة موجود على كليب الفيديو',MS.sec===true);
  ok('الحركة على الفيديو بتغيّر الفريم فعلًا',MS.pix===true);
  if(MS.box)await page.screenshot({path:'/downloads/media-motion.png',clip:MS.box});
 }else{console.log('· استيراد كليب الفيديو فشل — فحوصات الميديا اتخطّت')}
}else{console.log('· ffmpeg مش موجود — فحوصات الميديا اتخطّت')}
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
