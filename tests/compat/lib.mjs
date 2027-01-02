import fs from 'fs'; import path from 'path'; import http from 'http';
const MIME = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.mp3':'audio/mpeg','.wav':'audio/wav','.gobymon':'application/octet-stream','.txt':'text/plain','.md':'text/plain'};
export function serve(root, prefix, port) {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]);
      if (p.startsWith(prefix)) p = p.slice(prefix.length);
      if (p === '/' || p === '') p = '/index.html';
      const f = path.join(root, p);
      if (!f.startsWith(root)) return r.writeHead(403).end();
      fs.readFile(f, (e, b) => {
        if (e) return r.writeHead(404).end('nf');
        const mime = MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';
        const range = q.headers.range;
        if (range) {
          const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
          let st = m[1] ? +m[1] : 0, en = m[2] ? +m[2] : b.length - 1;
          if (en >= b.length) en = b.length - 1;
          if (st > en) return r.writeHead(416).end();
          const c = b.subarray(st, en + 1);
          return r.writeHead(206, {'Content-Type':mime,'Accept-Ranges':'bytes','Content-Range':`bytes ${st}-${en}/${b.length}`,'Content-Length':c.length,'Cache-Control':'no-store'}).end(c);
        }
        r.writeHead(200, {'Content-Type':mime,'Accept-Ranges':'bytes','Content-Length':b.length,'Cache-Control':'no-store'});
        r.end(b);
      });
    });
    s.listen(port||0, '127.0.0.1', () => res(s));
  });
}
export async function launch(profile) {
  const puppeteer = (await import('/workspace/goby-mon/node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js')).default;
  const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
    userDataDir: profile,
    args: ['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-gpu-sandbox','--js-flags=--max-old-space-size=4096'] });
  return browser;
}
export async function newPage(browser, {w=1600,h=900}={}) {
  const page = await browser.newPage();
  await page.setViewport({width:w,height:h});
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR ' + String(e).slice(0,300)));
  page.on('console', m => { if (m.type()==='error') errs.push('CONSOLE ' + m.text().slice(0,200)); });
  await page.setRequestInterception(true);
  page.on('request', req => { const u = req.url(); if (/\/sw\.js/.test(u)) return req.abort(); req.continue(); });
  page.__errs = errs;
  return page;
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
