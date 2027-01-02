import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const PORT=8870, ORIGIN=`http://127.0.0.1:${PORT}`, ROOT='/workspace/goby-mon/app';
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=http.createServer((q,r)=>{
  if(q.method==='POST'&&q.url.startsWith('/upload')){ const p=new URL(q.url,'http://x').searchParams.get('path'); const ch=[]; q.on('data',c=>ch.push(c)); q.on('end',()=>{ fs.mkdirSync(path.dirname(p),{recursive:true}); fs.writeFileSync(p,Buffer.concat(ch)); r.writeHead(200).end('ok'); }); return; }
  let p=decodeURIComponent(q.url.split('?')[0]); if(p==='/')p='/index.html';
  const f=path.join(ROOT,p);
  fs.readFile(f,(e,b)=>{ if(e) return r.writeHead(404).end('nf');
    const mime=MIME[path.extname(f).toLowerCase()]||'application/octet-stream'; const range=q.headers.range;
    if(range){const m=/bytes=(\d*)-(\d*)/.exec(range)||[]; let st=m[1]?+m[1]:0,en=m[2]?+m[2]:b.length-1; if(en>=b.length)en=b.length-1;
      const c=b.subarray(st,en+1); return r.writeHead(206,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Range':`bytes ${st}-${en}/${b.length}`,'Content-Length':c.length,'Cache-Control':'no-store'}).end(c);}
    r.writeHead(200,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Length':b.length,'Cache-Control':'no-store'}); r.end(b); });
});
await new Promise((res,rej)=>{ srv.once('error',rej); srv.listen(PORT,'127.0.0.1',res); });
fs.rmSync('/tmp/t/profile-probe2',{recursive:true,force:true});
const browser=await launch('/tmp/t/profile-probe2');
const page=await newPage(browser,{w:1680,h:1000});
const fails=[];
page.on('requestfailed', r => fails.push(r.url().slice(-40) + ' ' + (r.failure()||{}).errorText));
await page.goto(`${ORIGIN}/index.html`,{waitUntil:'load',timeout:180000});
await page.waitForFunction('window.S && window.EXPV3',{timeout:180000});
await sleep(3000);
console.log('FONTS', JSON.stringify(await page.evaluate(()=>({
  cairoBlack: document.fonts.check('900 40px "Cairo Black"'), cairo: document.fonts.check('700 20px Cairo'),
  status: document.fonts.status, size: document.fonts.size,
  loaded: [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).slice(0,8)
}))));
console.log('REQFAIL', fails.slice(0,6));
await page.evaluate(()=>{ window.__testHook = async (blob) => { const r=await fetch('/upload?path='+encodeURIComponent(window.__OUTPATH),{method:'POST',body:blob}); window.__UP=await r.text(); return true; }; });
await page.evaluate(async ()=>{ addClip({type:'bg',kind:'clay',track:'bg',start:0,dur:6}); await new Promise(r=>setTimeout(r,500)); window.__OUTPATH='/tmp/t/out/probe.mp4'; window.__EXPCANCEL=false; window.__P=fastExport({preset:'proj'}).then(v=>window.__PR={ok:v}).catch(e=>window.__PR={err:e.message}); });
for (let i=0;i<9;i++){
  await sleep(5000);
  const st = await page.evaluate(()=>({stage:window.__EXPSTAGE||'', stg:window.__stage||'', pr:window.__PR||null, stall:window.__EXPSTALL||0,
    egB0: !!document.getElementById('egB0'), exSt:(document.getElementById('exSt')||{}).textContent||'',
    exp: !!window.__EXPORTING, fonts:document.fonts.status}));
  console.log('T+' + (i+1)*5 + 's', JSON.stringify(st));
  if (st.pr) break;
}
console.log('FINAL', JSON.stringify(await page.evaluate(()=>window.__PR||null)));
await browser.close(); srv.close();
