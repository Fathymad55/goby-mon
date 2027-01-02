import fs from 'fs'; import http from 'http'; import path from 'path';
import { launch, newPage, sleep } from './lib.mjs';
const OLD='/tmp/old/v22', PORT=8834, ORIGIN=`http://127.0.0.1:${PORT}`;
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav','.apk':'application/octet-stream','.md':'text/plain'};
const ROOTS={'/cur':'/workspace/goby-mon/app','/old':OLD};
const srv=http.createServer((q,r)=>{ let p=decodeURIComponent(q.url.split('?')[0]);
  const pre=Object.keys(ROOTS).find(k=>p===k||p.startsWith(k+'/')); if(!pre) return r.writeHead(404).end('nf');
  let rel=p.slice(pre.length); if(!rel||rel==='/') rel='/index.html';
  const f=path.join(ROOTS[pre],rel);
  fs.readFile(f,(e,b)=>{ if(e) return r.writeHead(404).end('nf');
    const mime=MIME[path.extname(f).toLowerCase()]||'application/octet-stream'; const range=q.headers.range;
    if(range){const m=/bytes=(\d*)-(\d*)/.exec(range)||[]; let st=m[1]?+m[1]:0,en=m[2]?+m[2]:b.length-1; if(en>=b.length)en=b.length-1;
      const c=b.subarray(st,en+1); return r.writeHead(206,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Range':`bytes ${st}-${en}/${b.length}`,'Content-Length':c.length,'Cache-Control':'no-store'}).end(c);}
    r.writeHead(200,{'Content-Type':mime,'Accept-Ranges':'bytes','Content-Length':b.length,'Cache-Control':'no-store'}); r.end(b); });
});
await new Promise((res,rej)=>{ srv.once('error',rej); srv.listen(PORT,'127.0.0.1',res); });
fs.rmSync('/tmp/t/profile-v22b',{recursive:true,force:true});
const browser=await launch('/tmp/t/profile-v22b');
const pA=await newPage(browser,{w:1500,h:900});
await pA.goto(`${ORIGIN}/old/index.html`,{waitUntil:'load',timeout:180000});
await pA.waitForFunction('window.S && window.PS',{timeout:180000});
await sleep(3500);
const a=await pA.evaluate(async()=>{
  S.clips=[{id:1,type:'text',track:'text',start:0,dur:3,text:'شرح',p:{}},{id:2,type:'bg',kind:'clay',track:'bg',start:0,dur:12,p:{}}];
  S.dur=12;
  S.capStyle={font:'Cairo',size:44,color:'#ffcc00',outline:3};
  const rec=await PS.save('مشروع v22 بنمط شرح');
  return {json:rec.json, id:rec.id};
});
console.log('A saved, has capStyle in json:', /capStyle/.test(a.json));
const pB=await newPage(browser,{w:1600,h:900});
await pB.goto(`${ORIGIN}/cur/index.html`,{waitUntil:'load',timeout:180000});
await pB.waitForFunction('window.S && window.PS',{timeout:180000});
await sleep(3500);
const b=await pB.evaluate(async()=>{
  const all=await PS.all('projects'); const rec=all.filter(p=>String(p.id).startsWith('p:')).sort((x,y)=>y.ts-x.ts)[0];
  let err=null; try{ await PS.openRec(rec,true); }catch(e){err=e.message;}
  await new Promise(r=>setTimeout(r,700));
  return {err, clips:S.clips.length, capStyle:S.capStyle, tracks:S.clips.map(c=>c.type+'@'+c.track)};
});
console.log('B opened', JSON.stringify(b));
await browser.close(); srv.close();
