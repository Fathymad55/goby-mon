import fs from 'fs'; import path from 'path'; import http from 'http';
import { sendFile } from '/workspace/ui17/tools/serve-range.mjs';
const args=process.argv.slice(2); const opt=(k,d)=>{const i=args.indexOf('--'+k);return i>=0?args[i+1]:d};
const ROOT=opt('root','/workspace/ui17/app'); const OUT=opt('outdir','/workspace/shots4'); const PORT=+opt('port',8998);
const W=+opt('w',1600), H=+opt('h',900), TAG=opt('tag','stock'), LANG=opt('lang','en');
fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(PORT,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:W,height:H});
const errs=[]; page.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await page.evaluateOnNewDocument((lang)=>{try{localStorage.setItem('goby.lang',lang);const s=JSON.parse(localStorage.getItem('goby.ui16.settings')||'{}');s.lang=lang;localStorage.setItem('goby.ui16.settings',JSON.stringify(s))}catch(e){}},LANG);
await page.goto(`http://127.0.0.1:${PORT}/index.html`,{waitUntil:'load',timeout:180000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:180000});
await new Promise(r=>setTimeout(r,2500));
const tabsInfo=await page.evaluate(()=>[...document.querySelectorAll('#uiTabs .u-tab')].map(b=>b.dataset.t+':'+b.textContent));
await page.evaluate(async()=>{
  let b=document.querySelector('#uiTabs .u-tab[data-t="stock"]')||document.querySelector('#tabs button[data-t="stock"]');
  if(!b){const cat=[...document.querySelectorAll('#uiCats .u-cat')].find(c=>/خامات|stock|materials/i.test(c.textContent));if(cat)cat.click();await new Promise(r=>setTimeout(r,600));b=document.querySelector('#uiTabs .u-tab[data-t="stock"]')||document.querySelector('#tabs button[data-t="stock"]');}
  if(b)b.click();
  await new Promise(r=>setTimeout(r,1500));
});
await new Promise(r=>setTimeout(r,1500));
const data=await page.evaluate(()=>{
  const R=e=>{const r=e.getBoundingClientRect();return [Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)]};
  const g=document.getElementById('grid');
  const head=g&&g.querySelector('.stkHead'), chips=g&&g.querySelector('.stkChips'), body=g&&g.querySelector('.stkBody');
  const cs=e=>e?{pos:getComputedStyle(e).position,z:getComputedStyle(e).zIndex,h:e.getBoundingClientRect().height,sh:e.scrollHeight}:null;
  const out={tab:(typeof tab!=='undefined'?tab:null),gridKids:g?[...g.children].slice(0,6).map(c=>c.tagName+'.'+String(c.className).slice(0,24)):null,grid:R(g),head:head?R(head):null,headCS:cs(head),chips:chips?R(chips):null,chipsCS:cs(chips),body:body?R(body):null,
    chipCount:g?g.querySelectorAll('.stkChip').length:0, tileCount:g?g.querySelectorAll('.stkBody .it').length:0};
  /* تداخل الهيدر مع البلاطات */
  if(head&&body){
    const hr=head.getBoundingClientRect(); const tiles=[...body.querySelectorAll('.it')].slice(0,60);
    let cov=0, first=null;
    tiles.forEach(t=>{const r=t.getBoundingClientRect();
      const ox=Math.min(hr.right,r.right)-Math.max(hr.left,r.left), oy=Math.min(hr.bottom,r.bottom)-Math.max(hr.top,r.top);
      if(ox>2&&oy>2){cov++; if(!first)first={t:(t.textContent||'').trim().slice(0,18),r:R(t),ox:Math.round(ox),oy:Math.round(oy)}}});
    out.covered={count:cov,of:tiles.length,first};
  }
  out.gridScroll=[g.scrollTop,g.scrollHeight,g.clientHeight];
  return out;
});
await page.screenshot({path:path.join(OUT,TAG+'-full.png')});
const lib=await page.$('#lib'); if(lib) await lib.screenshot({path:path.join(OUT,TAG+'-lib.png')});
fs.writeFileSync(path.join(OUT,TAG+'.json'),JSON.stringify({data,errs},null,1));
console.log(JSON.stringify({tabsInfo,tag:TAG,view:[W,H],covered:data.covered,head:data.head,headPos:data.headCS&&data.headCS.pos,chips:data.chips,chipCount:data.chipCount,tiles:data.tileCount,scroll:data.gridScroll,errs:errs.slice(0,3)},null,1));
await b.close(); srv.close();
