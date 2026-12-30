#!/usr/bin/env node
/* لقطة لواجهة أداة فيزياء 2D في وضع الانفجار — عشان تتشاف بعينها */
import path from 'path'; import http from 'http'; import fs from 'fs';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = process.argv[2] || '/tmp/p2d-ui.png';
const PORT = 8931;
const puppeteer = (await import('puppeteer-core')).default;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const srv = await new Promise(res => { const s = http.createServer((req, rep) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) return rep.writeHead(403).end();
  fs.readFile(f, (e, b) => { if (e) return rep.writeHead(404).end('nf');
    rep.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); rep.end(b); });
}); s.listen(PORT, '127.0.0.1', () => res(s)); });
const br = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const pg = await br.newPage();
await pg.setViewport({ width: 1680, height: 1000 });
await pg.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await pg.waitForFunction('window.STU && window.STC && window.STC.get("phys2d")', { timeout: 120000 });
await new Promise(r => setTimeout(r, 2000));
await pg.evaluate(() => { STU.open(); });
await new Promise(r => setTimeout(r, 500));
await pg.evaluate(() => { STU.openTool('phys2d'); });
await new Promise(r => setTimeout(r, 1200));
const labels = await pg.evaluate(() => {
  const sel = document.querySelector('#stPanel select[data-s="mode"]');
  if (sel) { sel.value = 'explode'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
  return true;
});
await new Promise(r => setTimeout(r, 900));
const shown = await pg.evaluate(() => [...document.querySelectorAll('#stPanel label')].map(l => l.textContent.trim()).filter(t => /ضربة|اصطدام|تقطيع|قطع/.test(t)));
/* نزّل اللوحة لحد خيارات الانفجار عشان تبان في اللقطة */
await pg.evaluate(() => {
  const lab = [...document.querySelectorAll('#stPanel label')].find(l => /اتجاه الضربة/.test(l.textContent));
  if (lab) lab.scrollIntoView({ block: 'center' });
  const pan = document.querySelector('#stPanel'); if (pan) pan.scrollTop = pan.scrollHeight;
});
await new Promise(r => setTimeout(r, 500));
await pg.screenshot({ path: OUT });
console.log('labels:', JSON.stringify(shown));
await br.close(); srv.close();
