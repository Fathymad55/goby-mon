import path from 'path'; import http from 'http'; import fs from 'fs';
import { sendFile } from '/workspace/ui17/tools/serve-range.mjs';
const ROOT='/workspace/ui17/app';
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(9020,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:1600,height:900});
await page.goto('http://127.0.0.1:9020/index.html',{waitUntil:'load',timeout:180000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:180000});
await new Promise(r=>setTimeout(r,2600));
const info=await page.evaluate(async()=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  const g=document.getElementById('grid');
  window.gmPresets.open(); await s(900);
  const tiles=[...g.querySelectorAll('.it')];
  return {tiles:tiles.length, canvases:g.querySelectorAll('.it canvas').length,
    labels:tiles.slice(0,6).map(t=>t.textContent.trim()),
    firstCanvasPainted:(()=>{const c=g.querySelector('.it canvas');if(!c)return null;const d=c.getContext('2d').getImageData(0,0,96,96).data;let n=0;for(let i=0;i<d.length;i+=4){if(d[i]+d[i+1]+d[i+2]>40)n++}return n})()};
});
await page.screenshot({path:'/workspace/shots5/presets-full.png'});
const lib=await page.$('#lib'); if(lib) await lib.screenshot({path:'/workspace/shots5/presets-lib.png'});
console.log(JSON.stringify(info,null,1));
await b.close(); srv.close();
