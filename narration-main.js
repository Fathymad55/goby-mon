/* narration-main.js — توليد صوت عربي مجاني بدون مفتاح ولا حساب، من الـmain process.
   ليه من هنا مش من الصفحة: خدمة الصوت دي مش بتبعت CORS headers، فالصفحة مش مسموح
   لها تقرا الرد (fetch بيتمنع، و<audio> cross-origin مش بيتفك لـAudioBuffer).
   من Node مفيش CORS خالص، فبنطلب الصوت هنا وبنرجّعه للصفحة بايتات.
   مفيش مفتاح، مفيش حساب، مفيش أي حاجة بتتخزن على القرص. */
const https = require("https");

const HOST = "translate.google.com";
const MAXCHUNK = 180;          /* الخدمة بترفض النص الطويل — بنقسّم على الجمل */
const TIMEOUT = 20000;

function chunkText(text, max) {
  max = max || MAXCHUNK;
  const sents = String(text || "").replace(/\r/g, "").split(/(?<=[.!?؟۔…\n])\s*/);
  const out = [];
  let cur = "";
  const push = () => { const t = cur.trim(); if (t) out.push(t); cur = ""; };
  for (let s of sents) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    if (!s) continue;
    while (s.length > max) {
      let cut = s.lastIndexOf("،", max);
      if (cut < max * 0.4) cut = s.lastIndexOf(",", max);
      if (cut < max * 0.4) cut = s.lastIndexOf(" ", max);
      if (cut < max * 0.3) cut = max;
      out.push(s.slice(0, cut + 1).trim());
      s = s.slice(cut + 1).trim();
    }
    if ((cur ? cur + " " : "") .length + s.length > max) push();
    cur = (cur ? cur + " " : "") + s;
  }
  push();
  return out.length ? out : [];
}

function fetchOnce(text, lang, speed) {
  return new Promise((resolve) => {
    const q = new URLSearchParams({
      ie: "UTF-8", client: "tw-ob", tl: lang, q: text,
      total: "1", idx: "0", textlen: String(text.length),
      ttsspeed: String(speed)
    });
    const req = https.request({
      host: HOST, path: "/translate_tts?" + q.toString(), method: "GET", timeout: TIMEOUT,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        "Accept": "audio/mpeg,audio/*;q=0.9,*/*;q=0.8",
        "Accept-Language": "ar,en;q=0.8",
        "Referer": "https://translate.google.com/",
        "Connection": "close"
      }
    }, (res) => {
      const ch = [];
      res.on("data", (d) => ch.push(d));
      res.on("end", () => {
        const body = Buffer.concat(ch);
        const ct = String(res.headers["content-type"] || "");
        if (res.statusCode !== 200) return resolve({ ok: false, err: "HTTP " + res.statusCode + " من خدمة الصوت", code: res.statusCode });
        if (!/audio|mpeg|octet/i.test(ct) || body.length < 512) return resolve({ ok: false, err: "الخدمة رجّعت رد مش صوت (" + ct + "، " + body.length + " بايت)" });
        resolve({ ok: true, data: body, mime: "audio/mpeg" });
      });
    });
    req.on("timeout", () => { try { req.destroy(new Error("timeout")) } catch (e) { } });
    req.on("error", (e) => resolve({ ok: false, err: "مش قادر أوصل لخدمة الصوت: " + String((e && e.message) || e) }));
    req.end();
  });
}

/* إعادة محاولة واحدة — الخدمة أحيانًا بترمي 500 عشوائي */
async function fetchPart(text, lang, speed) {
  let r = await fetchOnce(text, lang, speed);
  if (!r.ok && (!r.code || r.code >= 500)) {
    await new Promise((res) => setTimeout(res, 350));
    r = await fetchOnce(text, lang, speed);
  }
  return r;
}

async function say(o) {
  const text = String((o && o.text) || "").trim();
  if (!text) return { ok: false, err: "النص فاضي" };
  const lang = (String(o.lang || "ar").match(/^[a-zA-Z-]{2,12}$/) || ["ar"])[0];
  let speed = Number(o.speed);
  if (!isFinite(speed) || speed <= 0) speed = 1;
  speed = Math.max(0.24, Math.min(1, speed));       /* الخدمة بتقبل من 0.24 لـ 1 */
  const parts = chunkText(text);
  if (!parts.length) return { ok: false, err: "مفيش نص يتقرا" };
  const bufs = [];
  for (const p of parts) {
    const r = await fetchPart(p, lang, speed);
    if (!r.ok) return { ok: false, err: r.err, part: bufs.length + 1, parts: parts.length };
    bufs.push(r.data);
  }
  const data = Buffer.concat(bufs);
  return { ok: true, mime: "audio/mpeg", data, parts: parts.length, bytes: data.length };
}

/* الربط بالـmain: كل معالج بيتنادى من صفحتنا المحلية بس (guarded عند main.js) */
function wire(ipcMain, guarded, log) {
  ipcMain.handle("narr-say", guarded(async (e, o) => {
    try {
      const r = await say(o || {});
      if (!r.ok && log) log("narr-say-fail", { err: r.err, parts: r.parts, part: r.part });
      return r;
    } catch (err) {
      return { ok: false, err: String((err && err.message) || err) };
    }
  }));
  ipcMain.handle("narr-ping", guarded(() => ({ ok: true, langs: ["ar", "ar-EG", "en"] })));
}

module.exports = { say, wire, chunkText };
