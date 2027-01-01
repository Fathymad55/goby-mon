/* stock.js — مكتبة الخامات جوه البرنامج (تبويب «خامات» في المكتبة).
   السكربت والكتالوج بيتحمّلوا أول مرة المستخدم يفتح التبويب بس، والصور المصغّرة lazy،
   فمفيش أي وزن على بداية التشغيل.

   مصدرين:
   1) stock/catalog.json  — كتالوج محلي صغير (عينة/احتياطي بيشتغل أوفلاين).
   2) stock/sources.json  — {"catalogs":["https://…/stock-index.json"]} كتالوجات بعيدة
      (الدفعات الكبيرة: الميديا نفسها مستضافة بره التطبيق، مش جوّاه).
   البعيد بيتجاب في الخلفية بعد ما المحلي يترسم: مفيش انتظار، ولو فشل (شبكة/CORS)
   المكتبة بتفضل شغالة على المحلي وبتقول للمستخدم إن البعيد مش متاح.

   الكتالوج: {base, categories:[{id,ar,en}], items:[{id,ar,en,cat,use,kind,file,thumb,dur,alpha,lic}]}
   file/thumb ممكن يكونوا مسار نسبي (يتحسب من base) أو رابط كامل http(s). */
(function () {
  var CAT = null, LOCAL = null, P = null, Q = '', CUR = 'all', BASE = '';
  var REMOTE = [], REMOTE_ERR = '', REMOTE_STATE = 'idle';   /* idle | loading | ok | fail */
  var SHOWN = 0, LIST = [], CHUNK = 60, IO = null;
  var LS = 'goby.stockcat.', TTL = 12 * 3600 * 1000;

  function isEN() { return !!(window.I18N && I18N.lang === 'en'); }
  function label(it) { return (isEN() && it.en) ? it.en : it.ar; }
  function toast(m) { try { window.toast && window.toast(m); } catch (e) {} }
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064b-\u0652\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
  }
  function abs(u) {
    if (!u) return '';
    if (/^(https?:)?\/\//i.test(u) || /^data:/i.test(u)) return u;
    return BASE + u;
  }

  /* ---------- تحميل الكتالوج ---------- */
  function fetchJSON(u) {
    return fetch(u, { cache: 'no-cache', mode: 'cors' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function normalize(j) {
    var cat = j || {};
    cat.items = (cat.items || []).filter(function (it) { return it && (it.ar || it.en || it.id); });
    cat.categories = cat.categories || [];
    return cat;
  }
  function cacheGet(u) {
    try {
      var raw = localStorage.getItem(LS + u);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.d || (Date.now() - (o.t || 0)) > TTL) return null;
      return o.d;
    } catch (e) { return null; }
  }
  function cacheSet(u, d) {
    try { localStorage.setItem(LS + u, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
  }

  function load() {
    if (P) return P;
    P = fetchJSON('stock/catalog.json').then(function (j) {
      LOCAL = normalize(j);
      LOCAL.base = j.base || '';
      BASE = 'stock/' + LOCAL.base;
      CAT = LOCAL;
      /* مصادر بعيدة: ملف صغير منفصل، ولو مش موجود بنكمّل بالمحلي */
      return fetchJSON('stock/sources.json').catch(function () { return null; });
    }).then(function (src) {
      REMOTE = (src && (src.catalogs || src.remote)) || [];
      if (typeof REMOTE === 'string') REMOTE = [REMOTE];
      if (!REMOTE.length) return null;
      REMOTE_STATE = 'loading';
      /* كل الكتالوجات بتتدمج في قائمة واحدة: كل عنصر بيتحول لرابط كامل من base بتاع كتالوجه،
         عشان الدفعات المختلفة تعيش في مجلدات مختلفة على نفس الاستضافة */
      function merge(list) {
        var m = { title: '', categories: [], items: [] };
        list.forEach(function (j) {
          if (!j || !j.items) return;
          var b = j.base || '';
          if (b && !/^https?:/i.test(b)) b = 'stock/' + b;
          b = b ? b.replace(/\/?$/, '/') : '';
          (j.categories || []).forEach(function (c) {
            if (c && !m.categories.some(function (x) { return x.id === c.id; })) m.categories.push(c);
          });
          j.items.forEach(function (it) {
            if (!it) return;
            var c = {}, k;
            for (k in it) c[k] = it[k];
            if (b) {
              if (c.file && !/^(https?:)?\/\//i.test(c.file)) c.file = b + c.file;
              if (c.thumb && !/^(https?:)?\/\//i.test(c.thumb)) c.thumb = b + c.thumb;
            }
            m.items.push(c);
          });
        });
        m.base = '';
        return normalize(m);
      }
      /* الكاش بيرسم فورًا، والتحديث بيحصل في الخلفية */
      var cachedList = [], anyCache = false;
      REMOTE.forEach(function (u) { var c = cacheGet(u); if (c) { cachedList.push(c); anyCache = true; } });
      if (anyCache) applyRemote(merge(cachedList), true);
      return Promise.all(REMOTE.map(function (u) {
        return fetchJSON(u).then(function (j) { cacheSet(u, j); return j; }).catch(function () { return null; });
      })).then(function (list) {
        var got = list.filter(Boolean);
        if (!got.length) throw new Error('no catalog');
        REMOTE_STATE = 'ok'; REMOTE_ERR = '';
        applyRemote(merge(got), false);
      }).catch(function (e) {
        REMOTE_STATE = 'fail';
        REMOTE_ERR = String(e && e.message || e).slice(0, 80);
      });
    });
    return P;
  }
  function applyRemote(j, fromCache) {
    if (!j || !j.items || !j.items.length) return;
    j.base = j.base || '';
    j._remote = true;
    j._cached = !!fromCache;
    CAT = j;
    BASE = /^https?:/i.test(j.base) ? j.base.replace(/\/?$/, '/') : (j.base ? j.base.replace(/\/?$/, '/') : '');
    if (window.STOCK && STOCK.repaint) STOCK.repaint();
  }

  /* ---------- الإضافة للتايم لاين ---------- */
  function place(m) {
    if (typeof window.useMedia === 'function') { window.useMedia(m); return; }
    window.addClip({ type: 'media', track: 'media', el: m.el, name: m.name, dur: m.dur || 5, p: { fit: 'cover', kb: m.kind === 'image' } });
  }
  function fail(tile, it, why) {
    try {
      tile.classList.add('stkBad');
      var b = tile.querySelector('.stkState');
      if (!b) { b = document.createElement('i'); b.className = 'stkState'; tile.appendChild(b); }
      b.textContent = isEN() ? 'unavailable' : 'مش متاح';
      tile.title = (it.use ? it.use + ' — ' : '') + (isEN() ? 'file did not load: ' : 'الملف مش بيتحمّل: ') + (why || '');
    } catch (e) {}
  }
  function busy(tile, on) {
    try {
      var b = tile.querySelector('.stkState');
      if (on) {
        if (!b) { b = document.createElement('i'); b.className = 'stkState on'; tile.appendChild(b); }
        b.classList.add('on'); b.textContent = isEN() ? 'loading…' : 'بيحمّل…';
      } else if (b) { b.classList.remove('on'); if (!tile.classList.contains('stkBad')) b.remove(); }
    } catch (e) {}
  }
  function addItem(it, tile) {
    var url = abs(it.file), name = label(it);
    if (!url) { fail(tile, it, 'no file'); return; }
    if (it.kind === 'video') {
      var v = document.createElement('video');
      v.crossOrigin = 'anonymous';
      var done = false;
      busy(tile, true);
      var ok = function () {
        if (done) return; done = true; busy(tile, false);
        place({ kind: 'video', el: v, name: name, dur: it.dur || 2 });
      };
      v.addEventListener('loadeddata', ok);
      v.addEventListener('error', function () {
        if (done) return; done = true; busy(tile, false);
        fail(tile, it, 'video');
        toast((isEN() ? 'Could not load ' : 'مش قادر أحمّل ') + name);
      });
      v.src = url; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      setTimeout(function () { if (!done) { done = true; busy(tile, false); fail(tile, it, 'timeout'); } }, 8000);
    } else {
      var im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = function () { place({ kind: 'image', el: im, name: name }); };
      im.onerror = function () { fail(tile, it, 'image'); toast((isEN() ? 'Could not load ' : 'مش قادر أحمّل ') + name); };
      im.src = url;
    }
  }

  /* ---------- الرسم ---------- */
  function matches(it) {
    if (CUR !== 'all' && it.cat !== CUR) return false;
    if (!Q) return true;
    var hay = norm([it.ar, it.en, it.use, it.cat, it.id].join(' '));
    var parts = norm(Q).split(' ').filter(Boolean);
    for (var i = 0; i < parts.length; i++) if (hay.indexOf(parts[i]) < 0) return false;
    return true;
  }

  function render(g, add) {
    g.classList.add('stkgrid');
    g.querySelectorAll('.stkHead,.stkBody,.stkMsg').forEach(function (n) { n.remove(); });

    var head = document.createElement('div');
    head.className = 'stkHead'; head.style.gridColumn = '1/-1';
    /* الهيدر كان sticky وقائمة الفئات (٣٣ اسم) كانت مفتوحة دايمًا جواه، فكان
       ارتفاعه ٦٢٣ بكسل في لوح ٤٢٠ — يعني بيغطي الستوك كله ومش بيقفل.
       دلوقتي: سطر واحد (بحث + زرار الفئات) واللستة مقفولة، وبتتفتح جوه التدفق
       (بتزق البلاطات مش بتغطيها)، وبتتقفل أول ما يختار فئة أو يلمس الستوك أو يسكرول. */
    var row = document.createElement('div'); row.className = 'stkRow';
    var s = document.createElement('input');
    s.type = 'search'; s.className = 'stkSearch';
    s.placeholder = isEN() ? 'Search by name…' : 'دوّر بالاسم… مطر، دخان، بوكيه';
    s.oninput = function () { Q = s.value; paint(); };
    row.appendChild(s);
    var tog = document.createElement('button');
    tog.type = 'button'; tog.className = 'stkCatBtn'; tog.setAttribute('aria-expanded', 'false');
    row.appendChild(tog);
    head.appendChild(row);
    var chips = document.createElement('div'); chips.className = 'stkChips'; chips.hidden = true; head.appendChild(chips);
    var cnt = document.createElement('div'); cnt.className = 'stkCnt'; head.appendChild(cnt);
    var note = document.createElement('div'); note.className = 'stkNote'; head.appendChild(note);
    g.appendChild(head);
    var catsOpen = false, catsAt = 0;
    /* سقف اللستة بيتظبط على عدد صفوف صحيح: آخر صف مايتقصّش نصّه عند الحدّ
       (نفس اللي عملناه في أعمدة التايم لاين). السكرول جوه اللستة زي ما هو. */
    function snapChips() {
      if (chips.hidden) return;
      var f = chips.querySelector('.stkChip'); if (!f) return;
      var ch = f.getBoundingClientRect().height; if (!ch) return;
      var cs = getComputedStyle(chips);
      var gap = parseFloat(cs.rowGap) || 5;
      var pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
      var cap = 126;
      /* الصفوف لازم تدخل هي + البادينج جوه السقف */
      var n = Math.max(1, Math.floor((cap - pt - pb + gap) / (ch + gap)));
      var want = Math.round(pt + pb + n * ch + (n - 1) * gap);
      chips.style.setProperty('max-height', want + 'px', 'important');
    }
    function setCats(v) {
      catsOpen = !!v;
      if (catsOpen) catsAt = Date.now();
      chips.hidden = !catsOpen;
      tog.classList.toggle('on', catsOpen);
      tog.setAttribute('aria-expanded', catsOpen ? 'true' : 'false');
      if (catsOpen) { try { snapChips(); requestAnimationFrame(snapChips); } catch (e) {} }
    }
    tog.onclick = function () { setCats(!catsOpen); };
    /* أي لمسة على الستوك نفسه أو سكرول تقفل اللستة. الاستثناء: السكرول اللي بيتولّد
       من فتح اللستة نفسها (المحتوى بيطول فيتغيّر scrollTop) — ده مش «المستخدم اتحرك»,
       فبنستنى ٤٠٠ مللي قبل ما نسمح للسكرول يقفلها. */
    try { g.__stkClose = function (force) { if (!catsOpen) return; if (!force && Date.now() - catsAt < 400) return; setCats(false); }; } catch (e) {}
    if (!g.__stkHook) {
      g.__stkHook = 1;
      g.addEventListener('scroll', function () { try { g.__stkClose && g.__stkClose() } catch (e) {} }, { passive: true });
      g.addEventListener('pointerdown', function (e) {
        try { if (!e.target.closest('.stkHead')) g.__stkClose && g.__stkClose(true) } catch (_) {}
      }, true);
    }
    var body = document.createElement('div'); body.className = 'stkBody'; body.style.gridColumn = '1/-1';
    g.appendChild(body);
    var msg = document.createElement('div'); msg.className = 'stkMsg'; msg.style.gridColumn = '1/-1';
    g.appendChild(msg);

    function chip(id, txt) {
      var b = document.createElement('button');
      b.className = 'stkChip' + (CUR === id ? ' on' : '');
      b.textContent = txt;
      b.onclick = function () { CUR = id; paint(); try { setCats(false) } catch (e) {} };
      return b;
    }
    function tile(it) {
      var img = document.createElement('img');
      img.className = 'stkth'; img.loading = 'lazy'; img.decoding = 'async'; img.alt = label(it);
      img.onerror = function () {
        img.classList.add('stkthBad');
        img.removeAttribute('src');
      };
      img.src = abs(it.thumb);
      var t = (typeof window.item === 'function')
        ? window.item(label(it), img, function () { addItem(it, t); })
        : add(label(it), img, function () { addItem(it, t); });
      t.title = it.use ? it.use : label(it);
      var bd = t.querySelector('.itb');
      if (bd) bd.textContent = it.kind === 'video' ? (it.dur || 0) + 's' : (isEN() ? 'img' : 'صورة');
      return t;
    }
    /* الرسم على دفعات: ٥٠٠ عنصر مرة واحدة بيبطّأ اللوحة */
    function more() {
      var end = Math.min(LIST.length, SHOWN + CHUNK);
      var frag = document.createDocumentFragment();
      for (; SHOWN < end; SHOWN++) frag.appendChild(tile(LIST[SHOWN]));
      var sent = body.querySelector('.stkMore');
      if (sent) sent.remove();
      body.appendChild(frag);
      if (SHOWN < LIST.length) {
        var b = document.createElement('button');
        b.className = 'stkMore';
        b.textContent = (isEN() ? 'Show more (' : 'شوف كمان (') + (LIST.length - SHOWN) + ')';
        b.onclick = more;
        body.appendChild(b);
        if (IO) IO.observe(b);
      }
    }
    function paint() {
      if (!CAT) return;
      chips.innerHTML = '';
      var counts = {};
      CAT.items.forEach(function (it) { counts[it.cat] = (counts[it.cat] || 0) + 1; });
      chips.appendChild(chip('all', (isEN() ? 'All ' : 'الكل ') + CAT.items.length));
      CAT.categories.forEach(function (c) {
        if (!counts[c.id]) return;
        chips.appendChild(chip(c.id, (isEN() ? c.en || c.ar : c.ar) + ' ' + counts[c.id]));
      });
      body.innerHTML = '';
      LIST = CAT.items.filter(matches); SHOWN = 0;
      more();
      cnt.textContent = LIST.length + (isEN() ? ' items' : ' عنصر');
      /* اسم الفئة الحالية على الزرار — اللستة نفسها مقفولة */
      try { if (catsOpen) snapChips(); } catch (e) {}
      try {
        var curName = isEN() ? 'All' : 'الكل';
        if (CUR !== 'all') {
          var cc = CAT.categories.filter(function (c) { return c.id === CUR })[0];
          if (cc) curName = isEN() ? (cc.en || cc.ar) : cc.ar;
        }
        tog.textContent = curName + '  ·  ' + CAT.categories.length + (isEN() ? ' categories' : ' فئة') + '  \u25BE';
        tog.title = isEN() ? 'Show categories' : 'اعرض الفئات';
      } catch (e) {}
      msg.textContent = LIST.length ? '' : (isEN() ? 'Nothing matches this search' : 'مفيش عنصر بالاسم ده — جرّب كلمة تانية');
      note.textContent = REMOTE_STATE === 'loading' ? (isEN() ? 'Loading the full library…' : 'بيحمّل المكتبة الكاملة…')
        : REMOTE_STATE === 'fail' ? ((isEN() ? 'Full library unavailable (' : 'المكتبة الكاملة مش متاحة (') + REMOTE_ERR + ') — ' + (isEN() ? 'showing the built-in sample' : 'بتشوف العينة المدمجة'))
        : CAT._remote ? (isEN() ? 'Full library' : 'المكتبة الكاملة') + (CAT._cached ? (isEN() ? ' (cached)' : ' (محفوظة)') : '') : '';
      try { window.refreshLib && window.refreshLib(); } catch (e) {}
    }
    if (window.IntersectionObserver) {
      IO = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { IO.unobserve(e.target); more(); } });
      }, { root: g, rootMargin: '300px' });
    }

    cnt.textContent = isEN() ? 'Loading…' : 'بيحمّل…';
    load().then(paint).catch(function (e) {
      cnt.textContent = '';
      msg.textContent = (isEN() ? 'Catalog failed: ' : 'مشكلة في كتالوج الخامات: ') + (e && e.message || e);
    });
    window.STOCK.repaint = paint;
  }

  window.STOCK = {
    render: render,
    count: function () { return CAT ? CAT.items.length : 0; },
    catalog: function () { return CAT; },
    remote: function () { return { urls: REMOTE.slice(), state: REMOTE_STATE, err: REMOTE_ERR }; },
    repaint: null
  };
})();
