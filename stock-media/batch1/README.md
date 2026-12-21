# خامات افتكاسات — دفعة 1 / Eftekasat Stock — Batch 1

٤٩٨ عنصر جاهز للمونتاج (اتشالوا ٢ مقاطع تالفة من الدفعة: transitions_165 و transitions_166 — ملفاتهم طلعت فاضية ٤٧٤ بايت واتعاد رندرهم بعد كده)، كلها مولّدة عندنا برمجيًا (مش مسروقة ومش من مواقع ستوك)،
فمفيش حقوق نشر على حد. الترخيص: CC0 1.0 (استخدمها زي ما تحب، تجاري أو شخصي، بدون نسب).

498 editing assets (2 broken clips from the batch, transitions_165/166, were dropped and are being re-rendered), all generated procedurally by us. Licence: CC0 1.0 — free for
personal and commercial use, no attribution required.

## المحتوى / Contents

| النوع | العدد | الصيغة |
|---|---|---|
| مؤثرات فيديو مفرغة (WebM VP9 + ألفا حقيقية) | 178 | `.webm` |
| صور (PNG، شفافية حقيقية) | 322 | `.png` |

- كل مقاطع الفيديو لوب سلس: نسبة السلاسة (فرق البكسل عند اللف ÷ فرق الفريمات العادية) بين 0.94 و1.37،
  أي أن نقطة اللف غير ملحوظة.
- المطر والتلج والدخان والبخار والسحاب والنار والغبار كلها بنسخ بزوايا واتجاه ريح مختلفة.
- المقاسات: أفقي 1280×720، رأسي 720×1280، خلفيات 4K (3840×2160 أو 2160×3840).
- المدد: 2.5–6 ثوانٍ حسب العنصر (مكتوبة في الكتالوج في `dur`).

## هيكل المجلد / Repo layout

```
batch1/
  catalog.json              # كتالوج المكتبة (base نسبي = هذا المجلد)
  videos/<family>/<id>.webm # 178 مقطع مفرغ
  images/<category>/<id>.png# 322 صورة
  thumbs/<id>.jpg           # 498 مصغّرة (300–440 بكسل)
  LICENCE.txt
```

- `videos/` بيتقسم داخليًا على: rain, snow, smoke, vapour, fog, clouds, fire, sparks,
  dust, glitch, leaks, glow, confetti, water, transitions, magic, stars, aurora
- `images/` بيتقسم على: bg, paper, shape, title, icon
- كل `id` فريد ومستخدم في اسم الملف وفي الكتالوج، والمصغّرة دائمًا `thumbs/<id>.jpg`.

## الاستخدام / Usage

**في البرنامج (Goby mon):** المكتبة بتقرا `stock/catalog.json`؛ غيّر `base` لمسار
هذا المجلد (نسبي أو رابط CDN) والباقي زي ما هو.

**في كمتازيا 2026:** اسحب ملف `.webm` على التايم لاين مباشرة — الألفا بتتقرا من غير
أي إعداد. الصور `.png` بنفس الطريقة.

## ملاحظة على الألفا / Alpha note

بعض برامج المعاينة (ومشغل ffmpeg الافتراضي) بتعرض WebM كأنه خلفية سوداء لأنها مش
بتقرا قناة الألفا. الملفات سليمة: فك الترميز بمفكّك libvpx-vp9 أو افتحها في المتصفح
أو في كمتازيا وهتشوف الشفافية.

Some previewers (and ffmpeg's default VP9 decoder) show these as black because they
ignore the alpha plane. The files are fine — decode with libvpx-vp9, or open them in a
browser or Camtasia.
