import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const PORT = 8832, ORIGIN = `http://127.0.0.1:${PORT}`;
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const ROOT='/workspace/goby-mon/app';
const srv = http.createServer((q,r)=>{ let p = decodeURIComponent(q.url.split('?')[0]); if(p==='/')p='/index.html';
  const f = path.join(ROOT,p);
  fs.readFile(f,(e,b)=>{ if(e) return r.writeHead(404).end('nf');
    const mime = MIME[path.extname(f).toLowerCase()]||'application/octet-stream';
    const range=q.headers.range;
    if(range){ const m=/bytes=(\d*)-(\d*)/.exec(range)||[]; let st=m[1]?+m[1]:0,en=m[2]?+m[2]:b.length-1; if(en>=b.length)en=b.length-1;
      const c=b.subarray(st,en+1); return r.writeHead(206,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Range':`bytes ${st}-${en}/${b.length}`,'Content-Length':c.length,'Cache-Control':'no-store'}).end(c);}
    r.writeHead(200,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Length':b.length,'Cache-Control':'no-store'}); r.end(b); });
});
await new Promise((res,rej)=>{ srv.once('error',rej); srv.listen(PORT,'127.0.0.1',res); });
fs.rmSync('/tmp/t/profile-fresh',{recursive:true,force:true});
const browser = await launch('/tmp/t/profile-fresh');
const page = await newPage(browser, {w:1600,h:900});
const hook = () => { window.__toasts=[]; const h=()=>{ if(typeof window.toast==='function'&&!window.toast.__hooked){const o=window.toast; window.toast=function(m){try{window.__toasts.push(String(m))}catch(e){} return o.apply(this,arguments)}; window.toast.__hooked=1; return true} return false};
  let n=0; const t=setInterval(()=>{ if(h()||++n>400) clearInterval(t)},25); };
await page.evaluateOnNewDocument(hook);
await page.goto(`${ORIGIN}/index.html`, {waitUntil:'load', timeout:180000});
await page.waitForFunction('window.S && window.PS', {timeout:180000});
await sleep(3000);
/* نزرع سجلات بصيغة حساب قديم قبل ما migrate يشتغل: نمسح العلامة، نحط السجلات، ونعيد التحميل */
const old = JSON.parse(fs.readFileSync('/tmp/t/fixtures/v24.json','utf8'));
const seeded = await page.evaluate(async (j) => {
  const json = JSON.stringify(j);
  /* مشروع لحساب قديم + حفظ تلقائي لحساب قديم + إعدادات قديمة */
  await PS.put('projects', {id:'p:oldacc-1', prof:'oldacc', name:'مشروع من حساب قديم', ts:Date.now()-5000, json, media:[], w:j.w, h:j.h, dur:j.dur, clips:j.clips.length});
  await PS.put('projects', {id:'auto:oldacc', prof:'oldacc', name:'حفظ تلقائي', auto:true, ts:Date.now()-4000, json, media:[], w:j.w, h:j.h, dur:j.dur, clips:j.clips.length});
  localStorage.setItem('gm_settings:oldacc', JSON.stringify({gm_gemini_key:'x'}));
  localStorage.removeItem('gm_migrated_v1');
  return {seeded:true};
}, old);
await page.reload({waitUntil:'load'});
await page.waitForFunction('window.S && window.PS', {timeout:120000});
await sleep(4000);
const res = await page.evaluate(async () => {
  const all = await PS.all('projects');
  return { flag: !!localStorage.getItem('gm_migrated_v1'), toasts: window.__toasts.slice(),
    recs: all.map(p=>({id:p.id, prof:p.prof, name:p.name, clips:p.clips})),
    gemini: localStorage.getItem('gm_gemini_key') };
});
console.log('MIGRATE-FRESH', JSON.stringify(res, null, 1));
await page.screenshot({path:'/tmp/t/shots/fresh-migrate.png'});

/* الميديا المفقودة: مشروع يشاور على ملف مش في المخزن */
const miss = await page.evaluate(async () => {
  const all = await PS.all('projects');
  const rec = all.find(p=>p.id==='p:oldacc-1');
  const j = JSON.parse(rec.json);
  const rec2 = Object.assign({}, rec, {id:'p:missingmedia', name:'ميديا ناقصة', json: JSON.stringify(j),
    media:[{name:'alley_bg.png',kind:'image',key:'default|ghost.png|123',dur:0},{name:'test.mp4',kind:'video',key:'default|test.mp4|99999',dur:3}]});
  await PS.put('projects', rec2);
  window.__toasts=[];
  let err=null; try { await PS.openRec(rec2, true); } catch(e){ err=e.message; }
  await new Promise(z=>setTimeout(z,700));
  return {err, clips:S.clips.length, media:S.media.length, missing:(PS.missing||[]), toasts:window.__toasts.slice(),
    mediaEls:S.clips.filter(c=>c.type==='media').map(c=>({n:c.mediaName, el:!!c.el}))};
});
console.log('MISSING-MEDIA', JSON.stringify(miss));
await page.screenshot({path:'/tmp/t/shots/missing-media.png'});
await browser.close(); srv.close();
