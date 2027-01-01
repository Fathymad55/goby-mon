import path from 'path'; import http from 'http';
import { sendFile } from '/workspace/ui17/tools/serve-range.mjs';
const ROOT='/workspace/ui17/app';
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
const srv=await new Promise(r=>{const s=http.createServer((q,res)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';sendFile(q,res,path.join(ROOT,p),MIME)});s.listen(8997,'127.0.0.1',()=>r(s))});
const puppeteer=(await import('puppeteer-core')).default;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await b.newPage(); await page.setViewport({width:1600,height:900});
const errs=[]; page.on('pageerror',e=>errs.push(String(e.stack||e).split('\n').slice(0,6).join(' | ')));
await page.goto('http://127.0.0.1:8997/index.html',{waitUntil:'load',timeout:180000});
await page.waitForFunction('window.S && window.buildTabs',{timeout:180000});
await new Promise(r=>setTimeout(r,2500));
const out=await page.evaluate(async()=>{
  const s=ms=>new Promise(r=>setTimeout(r,ms));
  const res=[];
  if(!(S.clips||[]).length){ try{ addClip({type:'text',track:'text',text:'x',start:0,dur:3,p:{size:80,col:'#fff',x:.5,y:.5}},false); buildTL(); }catch(e){res.push('seed:'+e.message)} }
  for(const tabId of ['trans','vfx','an','filt','fx']){
    try{ tab=tabId; buildTabs(); buildGrid(); await s(500); }catch(e){ res.push(tabId+' grid:'+e.message); continue }
    const tiles=[...document.querySelectorAll('#grid .it')].slice(0,2);
    for(const t of tiles){
      try{ const ev=new Event('dragstart',{bubbles:true}); Object.defineProperty(ev,'dataTransfer',{value:{setData(){},effectAllowed:'',types:[]}}); t.dispatchEvent(ev); await s(60);
        if(window.__TILEDRAG&&typeof window.__TILEDRAG.fn==='function'){ try{ window.__TILEDRAG.fn() }catch(e){ res.push(tabId+' fn:'+e.message+' @'+(e.stack||'').split('\n')[1]) } }
      }catch(e){ res.push(tabId+' drag:'+e.message) }
    }
  }
  return res;
});
console.log(JSON.stringify({out,errs:errs.slice(0,6)},null,1));
await b.close(); srv.close();
