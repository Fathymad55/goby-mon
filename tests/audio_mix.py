#!/usr/bin/env python3
"""اختبار الصوت الآلي — Goby mon.

الاختبار ده بيغطي الحاجات اللي مكانش ليها أي اختبار قبل كده (الـaudit كان بيعلّم
كل صفوف الصوت «جزئي» بسبب كده):

  ١) فيدر المسار وبان المسار بيتحسبوا في التصدير زي المعاينة بالظبط
     (renderAudioOffline هو نفس المسار اللي بيغذي MP4 وWAV وMP3 وM4A وقياس LUFS).
  ٢) تسجيل تعليق صوتي من المايك بيدخل التايم لاين كليب صوت حقيقي (بمايك وهمي في كروم).
  ٣) سلسلة تنقية الكلام (ضوضاء ← بوابة ← تطبيع) بتنزّل أرضية الضوضاء فعليًا، بالنسب.

التشغيل: python3 tests/audio_mix.py            (محتاج playwright + chromium زي smoke.py)
"""
import json
import os
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import socket

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = os.path.join(ROOT, "tests", ".tmp")
RESULTS = []
CURRENT = {"step": "البداية"}


def record(name, ok, detail=""):
    RESULTS.append({"step": name, "ok": bool(ok), "detail": detail})
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" — {detail}" if detail else ""), flush=True)
    return ok


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    port = free_port()
    httpd = ThreadingHTTPServer(("127.0.0.1", port), lambda *a, **k: Quiet(*a, directory=ROOT, **k))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port


# ---------- ١) الميكسر في التصدير ----------
MIX_JS = r"""
async () => {
  const SR = 48000, D = 1;
  const mk = (amp) => {
    const o = new OfflineAudioContext(1, SR * D, SR);
    const b = o.createBuffer(1, SR * D, SR);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = amp * Math.sin(2 * Math.PI * 440 * i / SR);
    return b;
  };
  S.tracks = [{id: 1, k: "audio", n: "صوت 1", vol: 1}, {id: 2, k: "audio", n: "صوت 2", vol: 1}];
  const b1 = mk(0.5), b2 = mk(0.25);
  S.clips = [
    {id: 10, type: "audio", track: 1, start: 0, dur: D, buf: b1, p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"},
    {id: 11, type: "audio", track: 2, start: 0, dur: D, buf: b2, p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"}
  ];
  S.dur = D; S.master = 1; S.limit = false;
  const rms = async () => {
    const b = await renderAudioOffline(D, SR, 0);
    if (!b) return [0, 0];
    const out = [];
    for (let c = 0; c < b.numberOfChannels; c++) {
      const d = b.getChannelData(c); let s = 0;
      for (let i = 0; i < d.length; i++) s += d[i] * d[i];
      out.push(Math.sqrt(s / d.length));
    }
    return out;
  };
  const r = {};
  r.base = await rms();
  S.tracks[0].vol = 0.5; r.halfTrack = await rms(); S.tracks[0].vol = 1;
  S.tracks[0].pan = -1; r.panLeft = await rms(); S.tracks[0].pan = 0;
  S.master = 0.5; r.halfMaster = await rms(); S.master = 1;
  S.tracks[0].mute = true; r.muted = await rms(); S.tracks[0].mute = false;
  // نفس القيم لازم تبان في باص المعاينة كمان
  S.tracks[0].vol = 0.5; S.tracks[0].pan = -1;
  try { audTrackApply(S.tracks[0]); } catch (e) {}
  try {
    const o = audTrack(1);
    r.preview = {gain: o.g.gain.value, pan: o.p ? o.p.pan.value : null};
  } catch (e) { r.preview = {err: String(e)}; }
  S.tracks[0].vol = 1; S.tracks[0].pan = 0;
  try { audTrackApply(S.tracks[0]); } catch (e) {}
  return r;
}
"""

# ---------- ٣) سلسلة تنقية الكلام ----------
CLEAN_JS = r"""
async () => {
  const SR = 48000, D = 2;
  const o = new OfflineAudioContext(1, SR * D, SR);
  const b = o.createBuffer(1, SR * D, SR);
  const d = b.getChannelData(0);
  let seed = 12345;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5;
  for (let i = 0; i < d.length; i++) {
    const t = i / SR;
    // «كلام»: نغمة متقطعة + ضوضاء خلفية ثابتة
    const voice = (Math.sin(2 * Math.PI * 220 * t) > 0 ? 0.35 : -0.35) * (Math.sin(2 * Math.PI * 1.5 * t) > -0.3 ? 1 : 0);
    d[i] = voice + rnd() * 0.12;
  }
  S.tracks = [{id: 1, k: "audio", n: "صوت 1", vol: 1}];
  const clip = {id: 20, type: "audio", track: 1, start: 0, dur: D, buf: b, p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"};
  S.clips = [clip];
  const before = NR.levels(b);
  const r = await NR.voiceChain(clip, {amount: 70});
  const after = NR.levels(clip.buf);
  return {before, after, r: {err: r.err || null, drop: r.drop == null ? null : r.drop, ms: r.ms || null},
          nr: clip.p.nr, gain: clip.p.gain || null};
}
"""

# ---------- ٥) الكروس فيد ----------
XF_JS = r"""
async () => {
  const SR = 48000;
  const mk = (f, d) => {
    const o = new OfflineAudioContext(1, Math.round(SR * d), SR);
    const b = o.createBuffer(1, Math.round(SR * d), SR);
    const g = b.getChannelData(0);
    for (let i = 0; i < g.length; i++) g[i] = 0.5 * Math.sin(2 * Math.PI * f * i / SR);
    return b;
  };
  S.tracks = [{id: 1, k: "audio", n: "صوت 1", vol: 1}];
  const A = {id: 40, type: "audio", track: 1, start: 0, dur: 1.5, buf: mk(440, 1.5), p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"};
  const B = {id: 41, type: "audio", track: 1, start: 1.0, dur: 1.5, buf: mk(700, 1.5), p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"};
  S.clips = [A, B]; S.dur = 2.5; S.master = 1; S.limit = false;
  const gains = {
    aStart: xfGain(A, 1.0), aMid: xfGain(A, 1.25), aEnd: xfGain(A, 1.5),
    bStart: xfGain(B, 1.0), bMid: xfGain(B, 1.25), bEnd: xfGain(B, 1.5)
  };
  const buf = await renderAudioOffline(2.5, SR, 0);
  const d = buf.getChannelData(0);
  const rmsAt = (t0, t1) => {
    let s = 0, n = 0;
    for (let i = Math.round(t0 * SR); i < Math.round(t1 * SR) && i < d.length; i++) { s += d[i] * d[i]; n++ }
    return Math.sqrt(s / Math.max(1, n));
  };
  const C = {id: 42, type: "audio", track: 1, start: 3, dur: 1, buf: mk(440, 1), p: {}, trIn: "none", trOut: "none", filt: "none"};
  return {gains, alone: rmsAt(0.2, 0.8), mid: rmsAt(1.15, 1.35), tail: rmsAt(1.7, 2.3),
          need: xfNeed(A), noXf: xfNeed(C)};
}
"""

# ---------- ٦) أوتوميشن المسار ----------
TA_JS = r"""
async () => {
  const SR = 48000, D = 2;
  const o = new OfflineAudioContext(2, SR * D, SR);
  const b = o.createBuffer(2, SR * D, SR);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / SR);
  }
  S.tracks = [{id: 1, k: "audio", n: "صوت 1", vol: 1,
               av: [{t: 0, v: 1}, {t: 2, v: 0}],
               ap: [{t: 0, v: -1}, {t: 2, v: 1}]}];
  S.clips = [{id: 50, type: "audio", track: 1, start: 0, dur: D, buf: b, p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"}];
  S.dur = D; S.master = 1; S.limit = false;
  const out = await renderAudioOffline(D, SR, 0);
  const L = out.getChannelData(0), R = out.numberOfChannels > 1 ? out.getChannelData(1) : L;
  const rms = (d, t0, t1) => { let s = 0, n = 0; for (let i = Math.round(t0 * SR); i < Math.round(t1 * SR) && i < d.length; i++) { s += d[i] * d[i]; n++ } return Math.sqrt(s / Math.max(1, n)) };
  return {
    v0: TRACKAUTO.val(S.tracks[0], "av", 0), v1: TRACKAUTO.val(S.tracks[0], "av", 1), v2: TRACKAUTO.val(S.tracks[0], "av", 2),
    p0: TRACKAUTO.val(S.tracks[0], "ap", 0), p2: TRACKAUTO.val(S.tracks[0], "ap", 2),
    has: TRACKAUTO.has(S.tracks[0], "av"),
    startL: rms(L, 0.05, 0.35), endL: rms(L, 1.65, 1.95),
    startR: rms(R, 0.05, 0.35), endR: rms(R, 1.65, 1.95),
    saved: JSON.parse(JSON.stringify(S.tracks[0].av))
  };
}
"""

# ---------- ٧) الدكّ الحي ----------
SC_JS = r"""
async () => {
  const SR = 48000, D = 2;
  const mk = (f, d, amp) => {
    const o = new OfflineAudioContext(1, Math.round(SR * d), SR);
    const b = o.createBuffer(1, Math.round(SR * d), SR);
    const g = b.getChannelData(0);
    for (let i = 0; i < g.length; i++) g[i] = amp * Math.sin(2 * Math.PI * f * i / SR);
    return b;
  };
  // كليب «الكلام» ساكت (amp=0) عشان نقيس مستوى الموسيقى لوحده وهو متدكّك
  const music = mk(440, D, 0.5), voice = mk(300, 0.5, 0);
  S.tracks = [{id: 1, k: "audio", n: "موسيقى", vol: 1}, {id: 2, k: "audio", n: "كلام", vol: 1}];
  S.clips = [
    {id: 60, type: "audio", track: 1, start: 0, dur: D, buf: music, p: {vol: 1, sc: {amount: 0.6}}, trIn: "none", trOut: "none", filt: "none"},
    {id: 61, type: "audio", track: 2, start: 0.5, dur: 0.5, buf: voice, p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"}
  ];
  S.dur = D; S.master = 1; S.limit = false;
  const rms = (b, t0, t1) => {
    const d = b.getChannelData(0); let s = 0, n = 0;
    for (let i = Math.round(t0 * SR); i < Math.round(t1 * SR) && i < d.length; i++) { s += d[i] * d[i]; n++ }
    return Math.sqrt(s / Math.max(1, n));
  };
  const at0 = scGain(S.clips[0], 0.7), out0 = scGain(S.clips[0], 0.2);
  const r1 = await renderAudioOffline(D, SR, 0);
  const before = rms(r1, 0.1, 0.4), under1 = rms(r1, 0.65, 0.9);
  // «فتح المشروع من جديد»: نفس البيانات من JSON (اللي بيتحفظ) + إعادة ربط البافرات
  const saved = JSON.parse(JSON.stringify(S.clips));
  saved[0].buf = music; saved[1].buf = voice;
  S.clips = saved;
  const r2 = await renderAudioOffline(D, SR, 0);
  const under2 = rms(r2, 0.65, 0.9);
  // دكّ حي فعلاً: نحرّك كليب الكلام لآخر المشروع ونشوف النافذة بتتحرك
  S.clips[1].start = 1.3;
  const r3 = await renderAudioOffline(D, SR, 0);
  const movedOld = rms(r3, 0.65, 0.9), movedNew = rms(r3, 1.4, 1.7);
  return {before, under1, under2, movedOld, movedNew,
          need: scNeed(S.clips[0]), sc: S.clips[0].p.sc,
          at: at0, out: out0, movedAt: scGain(S.clips[0], 1.5)};
}
"""

# ---------- ٨) توجيه القنوات ----------
CH_JS = r"""
async () => {
  const SR = 48000, D = 1;
  const o = new OfflineAudioContext(2, SR * D, SR);
  const b = o.createBuffer(2, SR * D, SR);
  const L = b.getChannelData(0), R = b.getChannelData(1);
  for (let i = 0; i < L.length; i++) {
    L[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / SR);   // شمال ٤٤٠
    R[i] = 0.5 * Math.sin(2 * Math.PI * 880 * i / SR);   // يمين ٨٨٠
  }
  S.tracks = [{id: 1, k: "audio", n: "صوت 1", vol: 1}];
  S.clips = [{id: 70, type: "audio", track: 1, start: 0, dur: D, buf: b, p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"}];
  S.dur = D; S.master = 1; S.limit = false;
  const zc = (d) => {
    const n = d.length, a = Math.floor(n * 0.3), z = n - Math.floor(n * 0.3);
    let c = 0;
    for (let i = a + 1; i < z; i++) if ((d[i - 1] < 0) !== (d[i] < 0)) c++;
    return c / (2 * ((z - a) / SR));
  };
  const rms = (d) => { let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length) };
  const diffRms = (buf) => {
    const a = buf.getChannelData(0), b2 = buf.getChannelData(1);
    let s = 0;
    for (let i = 0; i < a.length; i++) { const v = a[i] - b2[i]; s += v * v }
    return Math.sqrt(s / a.length);
  };
  const run = async (ch) => {
    if (ch) S.tracks[0].ch = ch; else delete S.tracks[0].ch;
    const out = await renderAudioOffline(D, SR, 0);
    return {L: zc(out.getChannelData(0)), R: zc(out.getChannelData(1)), diff: diffRms(out),
            rL: rms(out.getChannelData(0)), rR: rms(out.getChannelData(1)),
            label: (window.CHAN ? CHAN.label(S.tracks[0]) : "")};
  };
  const stereo = await run(null);
  const mono = await run({mode: "mono", width: 1});
  const swap = await run({mode: "swap", width: 1});
  const wide = await run({mode: "stereo", width: 2});
  const matrix = CHAN.matrix({mode: "mono", width: 1});
  return {stereo, mono, swap, wide, matrix};
}
"""

# ---------- ٤) الطبقة والزمن ----------
PITCH_JS = r"""
async () => {
  const SR = 48000, D = 1.0;
  const mk = (f) => {
    const o = new OfflineAudioContext(1, Math.round(SR * D), SR);
    const b = o.createBuffer(1, Math.round(SR * D), SR);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = 0.5 * Math.sin(2 * Math.PI * f * i / SR);
    return b;
  };
  // تقدير التردد من عدّ مرات قطع الصفر في النص الأوسط (إشارة نغمة نضيفة)
  const zc = (b) => {
    const d = b.getChannelData(0), n = d.length;
    const a = Math.floor(n * 0.3), z = n - Math.floor(n * 0.3);
    let c = 0;
    for (let i = a + 1; i < z; i++) if ((d[i - 1] < 0) !== (d[i] < 0)) c++;
    return c / (2 * ((z - a) / b.sampleRate));
  };
  const base = mk(440);
  const up = PITCH.shift(base, 2);
  const down = PITCH.shift(base, -5);
  const st = PITCH.stretch(base, 1.5);
  // على مستوى الكليب: الإعداد بيتحفظ في c.p وبيتعاد تطبيقه على الصوت الأصلي
  S.tracks = [{id: 1, k: "audio", n: "صوت 1", vol: 1}];
  const clip = {id: 30, type: "audio", track: 1, start: 0, dur: D, buf: base, p: {vol: 1}, trIn: "none", trOut: "none", filt: "none"};
  S.clips = [clip];
  const r = PITCH.applyPitch(clip, 2);
  const saved = JSON.parse(JSON.stringify(clip.p));
  clip._pitchBase = null; clip._pitchDone = 0; clip.buf = base;   // نحاكي فتح المشروع من جديد
  await PITCH.reapplyAll();
  return {
    base: zc(base), up: zc(up), down: zc(down),
    stFreq: zc(st), stDur: st.duration, baseDur: base.duration,
    clipFreq: zc(clip.buf), saved: saved, reapplied: zc(clip.buf), ok: !!r.ok
  };
}
"""

# ---------- ٢) تسجيل التعليق ----------
REC_START = r"""
async () => {
  document.getElementById("bVoiceRec").click();
  const p = document.getElementById("voP");
  p.querySelector("#voPlay").checked = false;   // من غير معاينة عشان الاختبار يبقى ثابت
  p.querySelector("#voClean").checked = true;
  p.querySelector("#voGo").click();
  return true;
}
"""
REC_STATE = r"""() => (window.VOREC ? VOREC.state() : null)"""
REC_CLIPS = r"""
() => {
  const a = S.clips.filter(c => c.type === "audio" && c.buf);
  const c = a[a.length - 1];
  if (!c) return null;
  const d = c.buf.getChannelData(0);
  let s = 0, pk = 0;
  for (let i = 0; i < d.length; i++) { s += d[i] * d[i]; const v = Math.abs(d[i]); if (v > pk) pk = v; }
  return {dur: c.buf.duration, rms: Math.sqrt(s / d.length), peak: pk, track: c.track, start: c.start, nr: c.p.nr || null, clean: c.p.gain || null};
}
"""


def main():
    from playwright.sync_api import sync_playwright

    os.makedirs(TMP, exist_ok=True)
    httpd, port = serve()
    base = f"http://127.0.0.1:{port}/index.html"
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=[
            "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage",
            "--autoplay-policy=no-user-gesture-required",
            "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream",
        ])
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        try:
            ctx.grant_permissions(["microphone"])
        except Exception:
            pass
        page = ctx.new_page()
        page.set_default_timeout(60000)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)[:200]))
        try:
            page.goto(base, wait_until="domcontentloaded")
            page.wait_for_function("() => !!window.S && !!window.addClip", timeout=30000)
            page.wait_for_function("() => !!window.VOREC && !!window.NR && !!window.renderAudioOffline", timeout=30000)

            # ---------- ١) الميكسر في التصدير ----------
            CURRENT["step"] = "١) فيدر وبان المسار في التصدير"
            m = page.evaluate(MIX_JS)
            # المستوى المتوقع محسوب من السعات: كليب 0.5 + كليب 0.25 على نفس التردد
            # (بيتجمعوا طوريًا) → 0.75/√2 = 0.530، وبعد نصّ الفيدر 0.5/√2 = 0.354
            exp_base = 0.75 / (2 ** 0.5)
            exp_half = 0.5 / (2 ** 0.5)
            exp_mute = 0.25 / (2 ** 0.5)
            base_l, base_r = m["base"]
            ok1 = abs(base_l - exp_base) < 0.02 and abs(base_r - exp_base) < 0.02
            record("١أ) المشروع المرجعي بيرندر بالمستوى الصح", ok1, f"L={base_l:.3f} R={base_r:.3f} (متوقع ~{exp_base:.3f})")

            hl, hr = m["halfTrack"]
            ok2 = abs(hl - exp_half) < 0.02 and abs(hr - exp_half) < 0.02
            record("١ب) فيدر المسار ٥٠٪ بينصّف الصوت المصدَّر", ok2, f"L={hl:.3f} (متوقع ~{exp_half:.3f})")

            pl, pr = m["panLeft"]
            ok3 = pl > 0.40 and pr < 0.25
            record("١ج) بان المسار بيفصل القنوات في التصدير", ok3, f"L={pl:.3f} R={pr:.3f}")

            ml, mr = m["halfMaster"]
            ok4 = abs(ml / base_l - 0.5) < 0.03
            record("١د) فيدر الماستر بيأثر على الملف المصدَّر", ok4, f"L={ml:.3f} (نسبة {ml / base_l:.2f})")

            ul, ur = m["muted"]
            ok5 = abs(ul - exp_mute) < 0.02   # المسار المكتموم اتشال، فاضل كليب 0.25 بس
            record("١هـ) كتم المسار بيشيله من التصدير", ok5, f"L={ul:.3f}")

            pv = m.get("preview") or {}
            ok6 = abs((pv.get("gain") or 0) - 0.5) < 0.01 and abs((pv.get("pan") or 0) + 1) < 0.01
            record("١و) باص المعاينة بياخد نفس الفيدر والبان", ok6, json.dumps(pv, ensure_ascii=False))

            # ---------- ٢) تسجيل تعليق ----------
            CURRENT["step"] = "٢) تسجيل تعليق صوتي"
            page.evaluate(REC_START)
            page.wait_for_timeout(1600)
            page.evaluate("() => document.getElementById('voGo').click()")
            page.wait_for_function("() => { const s = window.VOREC && VOREC.state(); return s && !s.on && s.last && s.last.dur > 0 }", timeout=30000)
            st = page.evaluate(REC_STATE)
            clip = page.evaluate(REC_CLIPS)
            ok7 = bool(clip) and 0.8 <= clip["dur"] <= 6.0
            record("٢أ) التسجيل دخل التايم لاين كليب صوت بالمدة الصح", ok7,
                   f"مدة={clip and round(clip['dur'], 2)}ث" if clip else "مفيش كليب")
            ok8 = bool(clip) and clip["rms"] > 0.001
            record("٢ب) الكليب المسجّل فيه صوت حقيقي (مش سكوت)", ok8,
                   f"RMS={clip and round(clip['rms'], 4)} peak={clip and round(clip['peak'], 3)}" if clip else "—")
            ok9 = bool(clip) and clip["nr"] is not None
            record("٢ج) سلسلة التنقية اشتغلت على التسجيل", ok9, f"nr={clip and clip['nr']} gain={clip and clip['clean']}")
            ok10 = st and not st["on"]
            record("٢د) المايك اتقفل بعد التسجيل", ok10, json.dumps({"on": st and st["on"]}, ensure_ascii=False))

            # ---------- ٣) سلسلة التنقية ----------
            CURRENT["step"] = "٣) تنقية الكلام"
            c = page.evaluate(CLEAN_JS)
            before, after, rr = c["before"], c["after"], c["r"]
            ok11 = bool(before) and bool(after) and (before["noiseDb"] - after["noiseDb"]) >= 6
            record("٣أ) التنقية بتنزّل أرضية الضوضاء ٦dB+", ok11,
                   f"{before and before['noiseDb']} → {after and after['noiseDb']} dB (نزلت {rr.get('drop')})")
            ok12 = bool(after) and after["loudDb"] > -30
            record("٣ب) الكلام/النغمة فضلت مسموعة بعد التنقية", ok12, f"أعلى مستوى {after and after['loudDb']} dB")

            # ---------- ٤) الطبقة والزمن ----------
            CURRENT["step"] = "٤) الطبقة والزمن"
            pz = page.evaluate(PITCH_JS)
            ok13 = abs(pz["up"] - 493.9) / 493.9 < 0.03 and abs(pz["base"] - 440) / 440 < 0.03
            record("٤أ) رفع الطبقة نصف نغمتين: 440Hz → ~493.9Hz", ok13,
                   f"{pz['base']:.1f} → {pz['up']:.1f} Hz (متوقع 493.9)")
            ok14 = abs(pz["down"] - 329.6) / 329.6 < 0.03
            record("٤ب) تنزيل الطبقة ٥ أنصاف: 440Hz → ~329.6Hz", ok14, f"{pz['down']:.1f} Hz (متوقع 329.6)")
            ok15 = abs(pz["stFreq"] - 440) / 440 < 0.03 and abs(pz["stDur"] / pz["baseDur"] - 1.5) < 0.02
            record("٤ج) تمديد الزمن ×1.5 بيطوّل المدة والطبقة ثابتة", ok15,
                   f"طبقة {pz['stFreq']:.1f} Hz · مدة {pz['stDur']:.2f}ث من {pz['baseDur']:.2f}ث")
            ok16 = abs(pz["clipFreq"] - 493.9) / 493.9 < 0.03 and pz["saved"].get("pitch") == 2
            record("٤د) الإعداد محفوظ على الكليب وبيتعاد بعد فتح المشروع", ok16,
                   f"pitch={pz['saved'].get('pitch')} · بعد الإعادة {pz['reapplied']:.1f} Hz")

            # ---------- ٥) الكروس فيد ----------
            CURRENT["step"] = "٥) الكروس فيد"
            xf = page.evaluate(XF_JS)
            g = xf["gains"]
            ok17 = (abs(g["aStart"] - 1) < 0.02 and abs(g["aEnd"]) < 0.02
                    and abs(g["bStart"]) < 0.02 and abs(g["bEnd"] - 1) < 0.02
                    and abs(g["aMid"] - 0.707) < 0.03 and abs(g["bMid"] - 0.707) < 0.03)
            record("٥أ) منحنى متساوي القدرة (sin/cos) على فترة التداخل", ok17,
                   f"A: {g['aStart']:.2f}→{g['aMid']:.2f}→{g['aEnd']:.2f} · B: {g['bStart']:.2f}→{g['bMid']:.2f}→{g['bEnd']:.2f}")
            ref = xf["alone"]
            ok18 = (abs(xf["mid"] / ref - 1) < 0.12) and (abs(xf["tail"] / ref - 1) < 0.12)
            record("٥ب) مستوى الصوت ثابت في التداخل (مفيش هبدة ولا نقلة)", ok18,
                   f"بره {ref:.3f} · وسط التداخل {xf['mid']:.3f} · بعد {xf['tail']:.3f}")
            record("٥ج) كليب لوحده مالوش كروس فيد", (xf["need"] is True) and (xf["noXf"] is False),
                   f"متداخل={xf['need']} · منفصل={xf['noXf']}")

            # ---------- ٦) أوتوميشن المسار ----------
            CURRENT["step"] = "٦) أوتوميشن المسار"
            ta = page.evaluate(TA_JS)
            ok19 = (abs(ta["v0"] - 1) < 0.01 and abs(ta["v1"] - 0.5) < 0.02 and abs(ta["v2"]) < 0.01
                    and abs(ta["p0"] + 1) < 0.01 and abs(ta["p2"] - 1) < 0.01 and ta["has"] is True)
            record("٦أ) منحنى الفوليوم/البان بيتحسب بالتدريج الصح", ok19,
                   f"فوليوم 0→1: {ta['v0']:.2f}/{ta['v1']:.2f}/{ta['v2']:.2f} · بان {ta['p0']:+.2f}→{ta['p2']:+.2f}")
            ok20 = (ta["endL"] < ta["startL"] * 0.25) and (ta["startL"] > 0.3)
            record("٦ب) الفوليوم بيتنفّذ في التصدير (آخر المقطع أهدى بكتير)", ok20,
                   f"L أول {ta['startL']:.3f} → آخر {ta['endL']:.3f}")
            ok21 = (ta["startR"] < ta["startL"] * 0.5) and (ta["endR"] > ta["endL"] * 1.3)
            record("٦ج) البان بيتحرك في التصدير (شمال → يمين)", ok21,
                   f"R/L أول {ta['startR']:.3f}/{ta['startL']:.3f} → آخر {ta['endR']:.3f}/{ta['endL']:.3f}")
            record("٦د) النقاط محفوظة مع المسار (بتتحفظ في المشروع)", len(ta["saved"]) == 2,
                   json.dumps(ta["saved"], ensure_ascii=False))

            # ---------- ٧) الدكّ الحي ----------
            CURRENT["step"] = "٧) الدكّ الحي"
            sc = page.evaluate(SC_JS)
            ratio = sc["under1"] / max(1e-6, sc["before"])
            ok22 = abs(ratio - 0.4) < 0.12 and sc["at"] < 0.45 and abs(sc["out"] - 1) < 0.02
            record("٧أ) الدكّ بيوطّي الموسيقى تحت الكلام (٤٠٪ من المستوى)", ok22,
                   f"بره {sc['before']:.3f} · تحت الكلام {sc['under1']:.3f} (نسبة {ratio:.2f}) · scGain {sc['at']:.2f}/{sc['out']:.2f}")
            ok23 = abs(sc["under2"] / max(1e-6, sc["before"]) - ratio) < 0.06 and (sc["sc"] or {}).get("amount") == 0.6
            record("٧ب) بيعيش بعد فتح المشروع (الإعداد محفوظ على الكليب)", ok23,
                   f"قبل {ratio:.2f} · بعد {sc['under2'] / max(1e-6, sc['before']):.2f} · amount={(sc['sc'] or {}).get('amount')}")
            ok24 = (sc["movedOld"] > sc["before"] * 0.8) and (sc["movedNew"] < sc["before"] * 0.6) and sc["movedAt"] < 0.45
            record("٧ج) دكّ حي فعلاً: تحريك كليب الكلام بيحرّك الدكّ", ok24,
                   f"النافذة القديمة {sc['movedOld']:.3f} · الجديدة {sc['movedNew']:.3f}")

            # ---------- ٨) توجيه القنوات ----------
            CURRENT["step"] = "٨) توجيه القنوات"
            ch = page.evaluate(CH_JS)
            st, mo, sw, wd = ch["stereo"], ch["mono"], ch["swap"], ch["wide"]
            ok25 = abs(st["L"] - 440) / 440 < 0.03 and abs(st["R"] - 880) / 880 < 0.03
            record("٨أ) الوضع الافتراضي: كل قناة زي ما هي", ok25, f"L {st['L']:.0f}Hz · R {st['R']:.0f}Hz")
            ok26 = abs(sw["L"] - 880) / 880 < 0.03 and abs(sw["R"] - 440) / 440 < 0.03
            record("٨ب) تبديل L/R بيبدل القناتين فعلاً", ok26, f"L {sw['L']:.0f}Hz · R {sw['R']:.0f}Hz")
            ok27 = mo["diff"] < 0.02 and abs(mo["L"] - mo["R"]) < 20
            record("٨ج) مونو: القناتين بقوا واحد (جمع في النص)", ok27,
                   f"فرق القناتين {mo['diff']:.4f} · L {mo['L']:.0f}Hz = R {mo['R']:.0f}Hz")
            ok28 = abs(wd["diff"] / max(1e-6, st["diff"]) - 2) < 0.15
            record("٨د) العرض ٢٠٠٪ بيوسّع الفرق بين القناتين ×٢", ok28,
                   f"فرق {st['diff']:.3f} → {wd['diff']:.3f} (×{wd['diff'] / max(1e-6, st['diff']):.2f})")
            record("٨هـ) مصفوفة المونو صح", ch["matrix"] == [0.5, 0.5, 0.5, 0.5], json.dumps(ch["matrix"]))

            CURRENT["step"] = "٩) أخطاء الصفحة"
            record("٩) مفيش أخطاء صفحة أثناء الاختبار", not errs, " • ".join(errs[:3]))
        except Exception as e:
            record(f'فشل في {CURRENT["step"]}', False, f"{type(e).__name__}: {e}"[:300])
        finally:
            browser.close()
            httpd.shutdown()

    total = len(RESULTS)
    passed = sum(1 for r in RESULTS if r["ok"])
    failed = [r for r in RESULTS if not r["ok"]]
    print("\n== النتيجة: %d/%d عدّى ==" % (passed, total), flush=True)
    with open(os.path.join(TMP, "audio-report.json"), "w", encoding="utf-8") as f:
        json.dump({"total": total, "passed": passed, "results": RESULTS}, f, ensure_ascii=False, indent=1)
    if failed:
        print("فشل: " + "، ".join(r["step"] for r in failed), flush=True)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
