import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const PORT = 8831, ORIGIN = `http://127.0.0.1:${PORT}`;
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const ROOTS = {'/cur':'/workspace/goby-mon/app','/fx':'/tmp/t/fixtures'};
const srv = http.createServer((q,r)=>{ let p = decodeURIComponent(q.url.split('?')[0]);
  const pre = Object.keys(ROOTS).find(k=>p===k||p.startsWith(k+'/'));
  if(!pre) return r.writeHead(404).end('nf');
  let rel = p.slice(pre.length); if(!rel||rel==='/') rel='/index.html';
  const f = path.join(ROOTS[pre], rel);
  fs.readFile(f,(e,b)=>{ if(e) return r.writeHead(404).end('nf');
    const mime = MIME[path.extname(f).toLowerCase()]||'application/octet-stream';
    const range=q.headers.range;
    if(range){ const m=/bytes=(\d*)-(\d*)/.exec(range)||[]; let st=m[1]?+m[1]:0,en=m[2]?+m[2]:b.length-1; if(en>=b.length)en=b.length-1;
      const c=b.subarray(st,en+1); return r.writeHead(206,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Range':`bytes ${st}-${en}/${b.length}`,'Content-Length':c.length,'Cache-Control':'no-store'}).end(c);}
    r.writeHead(200,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Length':b.length,'Cache-Control':'no-store'}); r.end(b); });
});
await new Promise((res,rej)=>{ srv.once('error',rej); srv.listen(PORT,'127.0.0.1',res); });
const browser = await launch('/tmp/t/profile-v24');
const page = await newPage(browser, {w:1680,h:1000});
await page.evaluateOnNewDocument(() => { window.__toasts=[]; const h=()=>{ if(typeof window.toast==='function'&&!window.toast.__hooked){const o=window.toast; window.toast=function(m){try{window.__toasts.push(String(m))}catch(e){} return o.apply(this,arguments)}; window.toast.__hooked=1; return true} return false};
  let n=0; const t=setInterval(()=>{ if(h()||++n>400) clearInterval(t)},25); });
await page.goto(`${ORIGIN}/cur/index.html`, {waitUntil:'load', timeout:180000});
await page.waitForFunction('window.S && window.PS', {timeout:180000});
await sleep(3000);
const r = await page.evaluate(async () => {
  const all = await PS.all('projects');
  const rec = all.filter(p=>String(p.id).startsWith('p:')).sort((a,b)=>b.ts-a.ts)[0];
  const j = JSON.parse(rec.json);
  const kindOf={}; for(const t of j.tracks) kindOf[t.id]=t.k;
  const before = {}; for(const c of j.clips){ before[c.track]=(before[c.track]||0)+1; }
  for(const c of j.clips) if(kindOf[c.track]) c.track = kindOf[c.track];
  const rec2 = Object.assign({}, rec, {id:'p:stringtrack-test2', name:'مسارات نصية ٢', json: JSON.stringify(j), ts: Date.now()});
  await PS.put('projects', rec2);
  window.__toasts=[];
  let err=null; try { await PS.openRec(rec2, true); } catch(e){ err=e.message; }
  await new Promise(z=>setTimeout(z,900));
  const tracksOf={}; for(const c of S.clips){ tracksOf[c.track]=(tracksOf[c.track]||0)+1; }
  /* تداخل: أي عنصرين على نفس المسار بيتقاطعوا في الوقت؟ */
  let overlaps=0; const byT={};
  for(const c of S.clips){ (byT[c.track]=byT[c.track]||[]).push(c); }
  for(const k in byT){ const a=byT[k].sort((x,y)=>x.start-y.start);
    for(let i=1;i<a.length;i++) if(a[i].start < a[i-1].start + a[i-1].dur - 1e-6) overlaps++; }
  return {err, beforeTracks:Object.keys(before).length, afterTracks:Object.keys(tracksOf).length, tracksOf, clips:S.clips.length, overlaps, toasts:window.__toasts.slice()};
});
console.log('STRING2', JSON.stringify(r));
const pix = await page.evaluate(async () => { const sleep=ms=>new Promise(z=>setTimeout(z,ms)); try{seek(1.2)}catch(e){} try{forcePaint()}catch(e){} await sleep(900);
  const cv=document.getElementById('cv'); const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data; let nb=0,sum=0,n=0;
  for(let i=0;i<d.length;i+=4*97){const l=(d[i]+d[i+1]+d[i+2])/3;sum+=l;n++;if(l>8)nb++;} return {nonBlackPct:Math.round(100*nb/n),avgLum:Math.round(sum/n)}; });
console.log('PIX', JSON.stringify(pix));
await page.screenshot({path:'/tmp/t/shots/v24-G-stringtracks-fixed.png'});
console.log('ERRS', page.__errs.slice(0,4));
await browser.close(); srv.close();
