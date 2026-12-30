#!/usr/bin/env node
/* أداة تشخيص مؤقتة: تفتح نافذة التصدير وتطبع حالتها */
import fs from 'fs'; import path from 'path'; import http from 'http';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = 8912;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, b) => { if (e) return r.writeHead(404).end('nf'); r.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); r.end(b) }) }); s.listen(PORT, '127.0.0.1', () => res(s)) });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
page.on('pageerror', e => console.error('PAGEERR', String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction('window.S && window.S.clips && window.EXPV3', { timeout: 180000 });
await new Promise(r => setTimeout(r, 2500));
const out = await page.evaluate(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  document.getElementById('bExp').click(); await sleep(900);
  const q = id => document.getElementById(id);
  const before = {
    kind: q('exKind') && q('exKind').value,
    segKind: q('segKind') ? [...q('segKind').querySelectorAll('button')].map(b => b.dataset.v) : 'مفيش',
    profs: q('exProf') ? [...q('exProf').querySelectorAll('button')].map(b => b.dataset.p || b.textContent) : 'مفيش',
    preSeg: q('exPreSeg') ? [...q('exPreSeg').querySelectorAll('button')].map(b => b.dataset.v) : 'مفيش',
    mul: q('exMul') && q('exMul').value
  };
  const chip = document.querySelector('#exProf button[data-p="audio"]');
  if (chip) { chip.click(); await sleep(300) }
  const afterChip = { kind: q('exKind').value, mul: q('exMul').value, w: S.w, h: S.h };
  const wavBtn = document.querySelector('#segKind button[data-v="wav"]');
  const clicked = !!wavBtn; if (wavBtn) { wavBtn.click(); await sleep(200) }
  const afterWav = { kind: q('exKind').value, mul: q('exMul').value, clicked };
  /* البروفايلات اللي بتحط مقاس */
  const chip2 = document.querySelector('#exProf button[data-p="yt4k"]');
  if (chip2) { chip2.click(); await sleep(300) }
  const after4k = { kind: q('exKind').value, mul: q('exMul').value, w: S.w, h: S.h };
  const info = (q('exInfo') || {}).textContent || '';
  return { before, afterChip, afterWav, after4k, info };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); srv.close();
