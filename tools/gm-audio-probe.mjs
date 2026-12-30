#!/usr/bin/env node
/* tools/gm-audio-probe.mjs — تشخيص سريع: ليه المستوى المصدَّر مختلف عن المتوقع.
   بيطبع RMS المصدر، RMS بعد الخلط، وحالة تطبيع الجهارة. */
import path from 'path'; import http from 'http'; import fs from 'fs';
import { sendFile } from './serve-range.mjs';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const PORT = 8957, MEDIA = '/tmp/gm-audio/media';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = p.startsWith('/media/') ? path.join(MEDIA, p.slice(7)) : path.join(ROOT, p); sendFile(q, r, f, MIME); }); s.listen(PORT, '127.0.0.1', () => res(s)); });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERR', String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.S && window.GMAUD && window.EXPV3', { timeout: 120000 });
await new Promise(r => setTimeout(r, 1500));
const out = await page.evaluate(async () => {
  const r = await fetch('/media/voice.wav'); const ab = await r.arrayBuffer();
  const buf = await ac().decodeAudioData(ab);
  const d = buf.getChannelData(0); let s = 0, pk = 0;
  for (let i = 0; i < d.length; i++) { s += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); }
  const src = { ch: buf.numberOfChannels, sr: buf.sampleRate, dur: buf.duration, rmsDb: 20 * Math.log10(Math.sqrt(s / d.length)), peakDb: 20 * Math.log10(pk) };
  S.clips = [{ id: 'a1', type: 'audio', track: 'ta', buf, name: 'voice', start: 0, dur: 6, p: { vol: 1 } }];
  S.tracks = [{ id: 'ta', k: 'audio', n: 'ta', vol: 1, pan: 0 }];
  S.dur = 6; S.master = 1; S.limit = true;
  const raw = await GMAUD.rawRender(6, 48000, 0);
  const rawStat = (b) => { const c = b.getChannelData(0); let q = 0; for (let i = 0; i < c.length; i++) q += c[i] * c[i]; return { len: b.length, rmsDb: 20 * Math.log10(Math.sqrt(q / c.length)) } };
  const after = await renderAudioOffline(6, 48000, 0);
  return {
    src, raw: rawStat(raw), after: rawStat(after),
    loud: window.GMAUD.loud || null, stLoud: EXPV3.loud, target: EXPV3.target,
    isWrapped: String(renderAudioOffline).slice(0, 60),
    master: S.master, limit: S.limit
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); srv.close();
