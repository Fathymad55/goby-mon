/* tests/_seed.mjs — يزرع كليبات حقيقية في المشروع بعد التحميل.
   البرنامج بقى بيفتح بمشروع فاضي، والاختبارات القديمة كانت بتفترض مشروع تجريبي
   فيه كليبات فبتقع بـ«Cannot read properties of undefined». الفحص نفسه ما بيتغيّرش:
   بنجهّز الحالة اللي الفحص محتاجها من خلال API التطبيق الحقيقي (addClip). */
export async function seedClips(page, kinds = ['text', 'shape', 'bg']) {
  return await page.evaluate((kinds) => {
    if (!window.S) return { ok: false, err: 'مفيش S' };
    const had = (S.clips || []).length;
    if (had) return { ok: true, had, made: 0 };
    if (typeof window.addClip !== 'function') return { ok: false, err: 'مفيش addClip' };
    const spec = {
      text: () => ({ type: 'text', track: 'text', text: 'اختبار', start: 0, dur: 4, p: { size: 80, col: '#ffffff', x: .5, y: .5 } }),
      shape: () => ({ type: 'shape', track: 'shape', kind: 'rect', start: 1, dur: 3, p: { col: '#6c8cff', w: .3, h: .3, x: .5, y: .5 } }),
      bg: () => ({ type: 'bg', track: 'bg', kind: Object.keys(window.BG || {})[0] || 'grad', start: 0, dur: 5, p: {} }),
      /* كليب صوت: الاختبارات بتفحص فرع الصوت في قائمة الكليك يمين */
      audio: () => {
        let buf = null;
        try {
          const AC = window.AudioContext || window.webkitAudioContext;
          const ac = new AC();
          buf = ac.createBuffer(1, Math.floor(ac.sampleRate * 3), ac.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.sin(i / 20) * 0.2;
        } catch (e) {}
        return buf ? { type: 'audio', track: 'audio', name: 'seed-tone', buf: buf, dur: 3, p: { vol: .5 } } : null;
      },
      /* كليب مؤثرات: الاختبارات بتفحص قائمة الكليك يمين على عنصر fx */
      fx: () => ({ type: 'fx', track: 'fx', kind: 'vignette', start: 0, dur: 5, p: {} })
    };
    const made = [];
    kinds.forEach((k) => {
      if (!spec[k]) return;
      try { const c = window.addClip(spec[k](), false); if (c && c.id != null) made.push(c.id) } catch (e) {}
    });
    try { if (window.buildTL) buildTL(); } catch (e) {}
    try { if (window.insp) insp(); } catch (e) {}
    try { if (window.req) req(); } catch (e) {}
    return { ok: made.length > 0, had, made: made.length, ids: made, clips: (S.clips || []).length };
  }, kinds);
}
