# مصفوفة المطابقة: master prompt (6:27، 4 ديسمبر 2026) ضد المحرر

المصدر: رسالة واتساب من Fathy، 10,834 حرف، 15 قسم / 214 بند.
الستاك المطلوب في الـprompt: C++17 + Qt6 + FFmpeg + MLT + frei0r + OpenFX + OpenCV + Rubber Band + LADSPA/LV2 + SQLite.
ستاكنا: ويب + Windows exe (Electron) بمحرك خاص. المطابقة:

| المطلوب | عندنا |
|---|---|
| FFmpeg | ffmpeg.wasm محلي في vendor/ffmpeg — مطابق |
| OpenCV | opencv.js محلي في vendor/cv — مطابق |
| MLT (تايم لاين/انتقالات/فلاتر/كيفريمز/ريندر) | محركنا الخاص: app.js + gltrans.js + grade.js + a12.js |
| SQLite | IndexedDB + localStorage (pstore.js) |
| frei0r / OpenFX / LADSPA / LV2 | مستحيل في المتصفح (بلجنات أصلية). البديل: سجل موديولات MODS + بريسيتات JSON |
| ProRes / H.265 / AV1 hardware | غير متاح في المتصفح. H.264 عبر WebCodecs، WebM/VP9 متاح |

## الحصيلة بالأرقام (تقدير مبني على فحص الكود)

| القسم | موجود | جزئي | ناقص | غير متاح |
|---|---|---|---|---|
| 1 أساسيات | 8 | 3 | 0 | 0 |
| 2 مونتاج | 12 | 5 | 4 | 0 |
| 3 انتقالات | 14 | 6 | 2 | 0 |
| 4 مؤثرات | 33 | 15 | 12 | 0 |
| 5 تلوين | 15 | 5 | 2 | 0 |
| 6 صوت | 10 | 5 | 9 | 0 |
| 7 نصوص | 16 | 5 | 2 | 0 |
| 8 أنيميشن | 11 | 4 | 3 | 0 |
| 9 AI | 4 | 3 | 13 | 0 |
| 10 بلجنات | 0 | 0 | 0 | 17 |
| 11 بريسيتات وقوالب | 4 | 6 | 5 | 0 |
| 12 تصدير | 14 | 6 | 10 | 0 |
| 13 واجهة | 12 | 3 | 2 | 0 |
| 14 أداء | 8 | 3 | 1 | 0 |

## الناقص المحدد (قابل للتنفيذ)

- مونتاج: slip، slide، nested sequences، multicam، فريز فريم، speed ramp، frame interpolation، كشف مشاهد، markers، تجميع كليبات.
- انتقالات: dip to black/white، luma wipe، radial wipe، flash، RGB split، film burn، light leak، motion blur.
  ملاحظة: معظمها محتاج توسيع الريندرer (luma mask / channel offset / overlay)، مش مجرد دالة TRANS.
- مؤثرات: gaussian blur مستقل، unsharp mask، track mattes، كيفريمز لكل بارامتر.
- تلوين: HDR tone mapping، HSL secondary، تصدير LUT.
- صوت: noise gate، noise reduction، pitch shift، ducking، normalize، channel mapping، beat detection، أتوميشن فوليوم.
- نصوص: ASS، تصدير SRT، كاريوكي، كريديت متحرك، مساحات آمنة.
- أنيميشن: مسارات حركة، أب/ابن، محرر منحنيات (graph editor)، SVG animation.
- تصدير: MOV/MKV، AAC/FLAC، H.265/AV1، تسلسل PNG/JPEG، تقدير الحجم، استكمال بعد التوقف.
- واجهة: محرر اختصارات، تخصيص مساحات العمل.
- أداء: فهرسة وسائط في الخلفية، incremental render.

## التكرار الذي يجب دمجه (مصدر واحد لكل أداة)

1. المؤثرات موزعة على 4 سجلات: FILT (effects.js)، EFX (efx.js)، A12 (a12.js)، GL (gltrans.js) + grade.js → مكتبة واحدة بفئات وبحث.
2. التلوين: «فلاتر» CSS مقابل «تلوين» WebGL → قسم واحد بعنوانين واضحين (سريع / حقيقي).
3. حركات النص بين TRANS و TANIM → تظهر مرة واحدة حسب نوع العنصر.
4. قوالب العناوين بين TXT و st-templates → مصدر واحد.

## الترتيب المتفق عليه

- 0.97.1: دمج المؤثرات في مكتبة واحدة + توسيع الريندرer للانتقالات الناقصة.
- 0.97.2: أدوات مونتاج ناقصة (slip/slide، فريز، speed ramp، markers، groups، محرر اختصارات، تصدير SRT، مساحات آمنة).
- 0.97.3: صوت (gate، pan، normalize، ducking، أتوميشن).
- 0.97.4: تصدير وبروفايلات ناقصة.
- 0.98.x: محرك «رسم بالكود» (12 ثم 34 ستايل).
