import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const PORT = 8831, ORIGIN = `http://127.0.0.1:${PORT}`;
const MIME = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const ROOTS = {'/cur':'/workspace/goby-mon/app'};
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
const page = await newPage(browser, {w:1600,h:900});
await page.evaluateOnNewDocument(() => { window.__toasts=[]; const h=()=>{ if(typeof window.toast==='function'&&!window.toast.__hooked){const o=window.toast; window.toast=function(m){try{window.__toasts.push(String(m))}catch(e){} return o.apply(this,arguments)}; window.toast.__hooked=1; return true} return false};
  let n=0; const t=setInterval(()=>{ if(h()||++n>400) clearInterval(t)},25); });
await page.goto(`${ORIGIN}/cur/index.html`, {waitUntil:'load', timeout:180000});
await page.waitForFunction('window.S && window.PS', {timeout:180000});
await sleep(3000);
const diag = await page.evaluate(async () => {
  const all = await PS.all('projects');
  const vers = all.filter(p=>String(p.id).indexOf('ver:')===0).sort((a,b)=>b.ts-a.ts);
  const blobs = await PS.all('blobs');
  const blobNames = [...new Set(blobs.map(b=>b.name))];
  const out = { verCount: vers.length, blobNames, vers: [] };
  for (const v of vers.slice(0,4)) {
    const o = JSON.parse(v.json||'{}');
    const clipNames = [...new Set((o.clips||[]).map(c=>c.mediaName).filter(Boolean))];
    const declared = (v.media||[]).map(m=>m.name);
    out.vers.push({id:v.id, name:v.name, clips:(o.clips||[]).length, declared, clipNames, missingFromBlobs: [...new Set(declared.concat(clipNames))].filter(n=>blobNames.indexOf(n)<0)});
  }
  /* استرجاع أقدم نسخة وقياس */
  const v = vers.find(x=>x.clips>=28) || vers[0];
  window.__toasts=[];
  let err=null; try { await GMKEYS.versions.restore(v); } catch(e){ err=e.message; }
  await new Promise(z=>setTimeout(z,1200));
  const afterNames = (S.media||[]).map(m=>m.name);
  const wantNames = [...new Set(((JSON.parse(v.json||'{}').clips||[]).map(c=>c.mediaName).filter(Boolean)))];
  return {...out, err, restoredFrom: v.id, declared:v.media, clips:S.clips.length, media:S.media.length, afterNames, wantNames,
    stillMissing: wantNames.filter(n=>afterNames.indexOf(n)<0), toasts: window.__toasts.slice(), psMissing:(PS.missing||[])};
});
console.log(JSON.stringify(diag, null, 1).slice(0, 3000));
await browser.close(); srv.close();
