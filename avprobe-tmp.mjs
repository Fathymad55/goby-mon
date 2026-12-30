import puppeteer from 'puppeteer-core';
const b=await puppeteer.connect({browserURL:'http://127.0.0.1:9222'});
const p=(await b.pages()).find(x=>String(x.url()).includes('index.html'))||(await b.pages())[0];
const failed=[],glb=[];
p.on('requestfailed',r=>failed.push(r.url().split('/').slice(-2).join('/')));
p.on('response',r=>{const u=r.url();if(/\.glb(\?|$)/.test(u))glb.push(r.status()+' '+u.split('/').slice(-2).join('/'));});
await p.setRequestInterception(false).catch(()=>{});
await new Promise(r=>setTimeout(r,6000));
const cands=await p.evaluate(()=>{
  const out=[];document.querySelectorAll('button,[role=button],.tab,.tool,[data-tab],li,div').forEach(e=>{
    const t=(e.textContent||'').trim();
    if(t&&t.length<24&&/أفاتار|افاتار|شخصية|3D|ثلاثي/.test(t))out.push((e.id||e.className||e.tagName)+' :: '+t);
  });return [...new Set(out)].slice(0,8);
});
console.log('GLB_REQ:'+JSON.stringify(glb));
console.log('FAILED:'+JSON.stringify([...new Set(failed)].slice(0,8)));
console.log('CANDIDATES:'+JSON.stringify(cands));
await b.disconnect();
