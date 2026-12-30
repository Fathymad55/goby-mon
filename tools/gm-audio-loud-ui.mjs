#!/usr/bin/env node
/* tools/gm-audio-loud-ui.mjs — لقطة نافذة التصدير: خانة «تطبيع −16 LUFS» مقفولة افتراضيًا،
   ولما تتفتح يظهر سطر بيقول إنها بتلغي الماستر. */
import path from 'path'; import http from 'http'; import fs from 'fs';
import { sendFile } from './serve-range.mjs';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = process.argv.includes('--outdir') ? process.argv[process.argv.indexOf('--outdir') + 1] : '/tmp/gm-audio/ui';
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8965;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; sendFile(q, r, path.join(ROOT, p), MIME); }); s.listen(PORT, '127.0.0.1', () => res(s)); });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--window-size=1680,1000'] });
const page = await browser.newPage(); await page.setViewport({ width: 1680, height: 1000 });
const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.S && window.EXPV3', { timeout: 120000 });
await new Promise(r => setTimeout(r, 2000));
const r = await page.evaluate(async () => {
  const o = { defaultLoud: EXPV3.loud };
  document.getElementById('bExp').click();
  await new Promise(z => setTimeout(z, 900));
  const cb = document.getElementById('exLoud'), note = document.getElementById('exLoudNote');
  o.checked = !!(cb && cb.checked); o.noteVisible = !!(note && note.style.display !== 'none');
  o.noteText = note ? note.textContent.trim().slice(0, 120) : null;
  o.noteHtml = note ? note.outerHTML.slice(0, 160) : null;
  return o;
});
await page.screenshot({ path: path.join(OUT, 'export-loud-off.png') });
const r2 = await page.evaluate(async () => {
  const cb = document.getElementById('exLoud');
  cb.click();
  await new Promise(z => setTimeout(z, 300));
  const note = document.getElementById('exLoudNote');
  const o = { afterClick: EXPV3.loud, noteVisible: !!(note && note.style.display !== 'none'), noteText: note ? note.textContent.trim() : null };
  const box = document.getElementById('exLoudRow');
  if (box) box.scrollIntoView({ block: 'center' });
  return o;
});
await new Promise(r => setTimeout(r, 300));
await page.screenshot({ path: path.join(OUT, 'export-loud-on.png') });
try { const h = await page.$('#exLoudRow'); if (h) await h.screenshot({ path: path.join(OUT, 'export-loud-row.png') }); } catch (e) { }
console.log(JSON.stringify({ ...r, ...r2, errs }, null, 1));
await browser.close(); srv.close();
