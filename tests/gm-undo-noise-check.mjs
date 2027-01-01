/* سجل التراجع ما ياخدش خطوات من الشغل اللي مش شغل: فتح تابات المكتبة أو تحديد
   كليب صوت كان بيكتب قيم افتراضية على الكليب (kf فاضي، p.fx كله أصفار)، والحالة
   بتتغيّر، فالمراقب بياخد خطوة زيادة اسمها «خصائص» وهي مفيش حاجة اتعملت.
   الفحص بيثبت كمان إن التعديل الحقيقي لسه بيعمل خطوة — يعني مفيش تعطيل للتراجع. */
import path from 'path'; import http from 'http';
import { sendFile } from '../tools/serve-range.mjs';
import { seedClips } from './_seed.mjs';
const ROOT=new URL('../app',import.meta.url).pathname;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.wav':'audio/wav','.mp3':'audio/mpeg'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9028,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
let pass=0,fail=0;const ok=(n,c,d)=>{if(c){pass++;console.log('✔',n)}else{fail++;console.log('✘',n,d===undefined?'':'→ '+JSON.stringify(d))}};
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:1680,height:1000});
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await page.goto('http://127.0.0.1:9028/index.html',{waitUntil:'load',timeout:120000});
await page.waitForFunction('window.S && window.buildTabs && window.GMKEYS && GMKEYS.state',{timeout:120000});
await new Promise(r=>setTimeout(r,1200));
await seedClips(page, ['text', 'shape', 'bg', 'audio', 'fx']);
await new Promise(r=>setTimeout(r,600));
await new Promise(r=>setTimeout(r,2600));

const run=await page.evaluate(async()=>{
 const s=ms=>new Promise(r=>setTimeout(r,ms));
 const out={};
 const H=()=>GMKEYS.state();
 const pick=(type)=>{const c=S.clips.find(x=>x.type===type);if(!c)return null;S.sel=c.id;S.msel=[c.id];buildTL();try{insp()}catch(e){};return c};
 const tabs=()=>[...document.querySelectorAll('#tabs [data-t]')];
 const sweep=async()=>{
  for(const id of ['filt','gmpre','trans','an','vfx','media','text']){
   const t=tabs().find(x=>x.dataset.t===id); if(!t)continue;
   t.click(); await s(900);
  }
  await s(1700);   /* المراقب بيفحص كل ١٫٥ ثانية */
 };
 /* نقطة نظيفة: بعد الزرع والسكون، عدد خطوات التراجع اللي المفروض يفضل زي ما هو */
 await s(2200);
 out.hSeed=H().count;
 /* ١) كليب صوت: التحديد وفتح التابات ما يكتبوش حاجة على الكليب */
 const a=pick('audio'); if(!a)return {err:'مفيش كليب صوت'};
 await s(2000);
 out.hAudioAfterSelect=H().count;
 out.audioKeysBefore=Object.keys(a).sort().join(',');
 out.audioPBefore=Object.keys(a.p||{}).sort().join(',');
 out.hAudioStart=H().count;
 await sweep();
 out.hAudioEnd=H().count;
 out.audioKeysAfter=Object.keys(a).sort().join(',');
 out.audioPAfter=Object.keys(a.p||{}).sort().join(',');
 out.audioKf=JSON.stringify(a.kf||null);
 out.audioFx=(a.p&&a.p.fx)?Object.keys(a.p.fx).length:null;
 out.audioLabels=H().labels.slice(-3);
 /* ٢) كليب نص: نفس الحكاية */
 const t=pick('text'); if(t){
  await s(2000);
  out.hTxtStart=H().count;
  await sweep();
  out.hTxtEnd=H().count;
  out.txtKf=JSON.stringify(t.kf||null);
  /* ٣) تعديل حقيقي لازم يعمل خطوة (التراجع لسه شغال) */
  const tb=tabs().find(x=>x.dataset.t==='gmpre'); if(tb){tb.click();await s(900)}
  const tile=[...document.querySelectorAll('#grid .it')].find(x=>x.textContent.trim()==='تكبير للداخل');
  if(tile){tile.click();await s(1800)}
  out.hAfterEdit=H().count;
  out.txtKfAfter=JSON.stringify(t.kf?Object.keys(t.kf):null);
 }
 return out;
});
ok('كليب صوت: تحديد الكليب ما بيضيفش خطوة في التراجع',run.hAudioAfterSelect===run.hSeed,run);
ok('كليب صوت: فتح تابات المكتبة ما بيضيفش خطوة في التراجع',run.hAudioEnd===run.hSeed,run);
ok('كليب صوت: مفيش كيفريمز ولا معالجات بتتكتب لوحدها',run.audioKf==='null'&&run.audioFx===null,run);
ok('كليب صوت: مفاتيح الكليب زي ما هي',run.audioKeysBefore===run.audioKeysAfter&&run.audioPBefore===run.audioPAfter,run);
ok('كليب نص: فتح تابات المكتبة ما بيضيفش خطوة في التراجع',run.hTxtEnd===run.hSeed,run);
ok('كليب نص: مفيش كيفريمز بتتكتب لوحده',run.txtKf==='null',run);
ok('تعديل حقيقي لسه بيعمل خطوة في التراجع (مش معطّل)',run.hAfterEdit>run.hTxtEnd&&!!(run.txtKfAfter&&run.txtKfAfter!=='null'),run);
ok('مفيش أخطاء JS',errs.length===0,errs);
console.log(`\n${pass} ناجح / ${fail} فاشل`);
await b.close();srv.close();process.exit(fail?1:0);
