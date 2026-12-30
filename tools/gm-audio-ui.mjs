#!/usr/bin/env node
/* tools/gm-audio-ui.mjs — لقطات + فحص واجهة محور الصوت:
   كارت «أدوات الصوت» وزرار «مستوى تلقائي»، والميكسر وزرار «دك».
   بيحفظ اللقطات في --outdir وبيطبع JSON بالنتيجة. */
import path from 'path'; import http from 'http'; import fs from 'fs';
import { sendFile } from './serve-range.mjs';
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'app');
const OUT = process.argv.includes('--outdir') ? process.argv[process.argv.indexOf('--outdir') + 1] : '/tmp/gm-audio/ui';
fs.mkdirSync(OUT, { recursive: true });
const PORT = 8961, MEDIA = '/tmp/gm-audio/media';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.wasm': 'application/wasm' };
const srv = await new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = p.startsWith('/media/') ? path.join(MEDIA, p.slice(7)) : path.join(ROOT, p); sendFile(q, r, f, MIME); }); s.listen(PORT, '127.0.0.1', () => res(s)); });
const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--window-size=1680,1000'] });
const page = await browser.newPage();
await page.setViewport({ width: 1680, height: 1000 });
const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction('window.S && window.GMAUD', { timeout: 120000 });
await new Promise(r => setTimeout(r, 2000));

const out = await page.evaluate(async () => {
  const dec = async n => ac().decodeAudioData(await (await fetch('/media/' + n)).arrayBuffer());
  const voice = await dec('voice.wav'), music = await dec('music.wav');
  S.clips = [
    { id: 'v1', type: 'audio', track: 'ta', buf: voice, name: 'كلام', start: 0, dur: 6, p: { vol: 0.25 } },
    { id: 'm1', type: 'audio', track: 'tm', buf: music, name: 'موسيقى', start: 0, dur: 6, p: { vol: 0.5 } }
  ];
  S.tracks = [{ id: 'ta', k: 'audio', n: 'كلام', vol: 1, pan: 0 }, { id: 'tm', k: 'audio', n: 'موسيقى', vol: 1, pan: 0 }];
  S.dur = 6;
  const r = { before: S.clips[0].p.vol };
  try { S.sel = 'v1'; S.msel = ['v1']; } catch (e) { }
  try { buildTL(); } catch (e) { r.tlErr = String(e && e.message || e); }
  try { insp(); } catch (e) { r.inspErr = String(e && e.message || e); }
  await new Promise(z => setTimeout(z, 400));
  r.hasInsp = !!document.getElementById('insp');
  r.selId = (typeof sel === 'function' && sel()) ? sel().id : null;
  const auto = document.getElementById('fxAuto');
  r.hasAutoBtn = !!auto;
  if (auto) { auto.click(); await new Promise(z => setTimeout(z, 400)); }
  r.after = S.clips[0].p.vol;
  r.msg = (document.getElementById('fxMsg') || {}).textContent || '';
  r.hasFxCard = !!document.getElementById('fx_gain');
  return r;
});
await page.evaluate(() => { const el = document.getElementById('insp'); if (el) el.scrollTop = 620; });
await new Promise(r => setTimeout(r, 300));
await page.screenshot({ path: path.join(OUT, 'audio-fx-card.png') });
try { const h = await page.$('#insp'); if (h) await h.screenshot({ path: path.join(OUT, 'audio-fx-card-panel.png') }); } catch (e) { }

const mix = await page.evaluate(async () => {
  const r = {};
  try { audOpen(); } catch (e) { r.openErr = String(e && e.message || e); }
  await new Promise(z => setTimeout(z, 500));
  const el = document.getElementById('audMix');
  r.visible = !!(el && el.style.display !== 'none');
  r.rows = el ? el.querySelectorAll('.gm-row').length : 0;
  r.duckBtn = !!(el && el.querySelector('[data-duck]'));
  return r;
});
await page.screenshot({ path: path.join(OUT, 'audio-mixer.png') });

const duck = await page.evaluate(async () => {
  const el = document.getElementById('audMix');
  const rows = el ? [...el.querySelectorAll('.gm-row')] : [];
  const musicRow = rows.find(x => /موسيقى/.test(x.textContent));
  const r = { rows: rows.length };
  if (musicRow) {
    const b = musicRow.querySelector('[data-duck]');
    if (b) { b.click(); await new Promise(z => setTimeout(z, 400)); }
    r.rackOn = !!musicRow.querySelector('.gm-duck.on');
    r.duck = JSON.parse(JSON.stringify((S.tracks.find(t => t.id === 'tm') || {}).duck || null));
    r.hasSelect = !!musicRow.querySelector('[data-dby]');
    r.hasAmount = !!musicRow.querySelector('[data-dam]');
  }
  return r;
});
await page.screenshot({ path: path.join(OUT, 'audio-duck.png') });

const prev = await page.evaluate(async () => {
  const r = { ok: false };
  try { play(); } catch (e) { r.playErr = String(e && e.message || e); }
  await new Promise(z => setTimeout(z, 1500));
  try {
    r.playing = !!S.playing;
    const ch = window.GMAUD && GMAUD.chains ? GMAUD.chains.get('tm') : null;
    r.hasChain = !!ch;
    r.hasDuckNode = !!(ch && ch.duck);
    r.duckGain = ch && ch.duck ? +ch.duck.gain.value.toFixed(3) : null;
    r.chains = GMAUD.chains ? [...GMAUD.chains.keys()] : [];
  } catch (e) { r.err = String(e && e.message || e); }
  try { pause(); } catch (e) { }
  r.ok = !r.playErr && !r.err;
  return r;
});
await page.screenshot({ path: path.join(OUT, 'audio-preview-playing.png') });
console.log(JSON.stringify({ out, mix, duck, prev, errs }, null, 1));
await browser.close(); srv.close();
