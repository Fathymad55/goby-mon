# خامات Goby mon — كتالوج المكتبة

المكتبة جوه البرنامج بتقرا `stock/catalog.json` (نسبةً لـ`index.html`)، والسكربت
`stock.js` بيتحمّل أول مرة المستخدم يفتح تبويب **خامات** بس — مفيش أي حاجة بتتحمّل
في بداية التشغيل، والصور المصغّرة `loading="lazy"`.

## شكل الكتالوج

```json
{
  "version": 1,
  "generated": "2026-12-21",
  "base": "sample/",
  "title": "خامات Goby mon",
  "categories": [ { "id": "rain", "ar": "مطر", "en": "Rain" } ],
  "items": [
    {
      "id": "rain_med",
      "ar": "مطر متوسط",
      "en": "Medium rain",
      "cat": "rain",
      "use": "مشهد درامي",
      "kind": "video",
      "file": "media/rain_med.webm",
      "thumb": "thumbs/rain_med.jpg",
      "dur": 2,
      "w": 480, "h": 270,
      "alpha": true,
      "lic": "CC0",
      "src": "generated"
    }
  ]
}
```

- `base`: مسار نسبي من `stock/catalog.json` نفسه لكل الملفات (`file` و`thumb`).
- `cat`: لازم يكون `id` موجود في `categories`، وترتيب `categories` هو ترتيب الفلاتر في المكتبة.
- `kind`: `video` (WebM بألفا) أو `image`.
- `dur`: مدة العنصر بالثواني (للفيديو)، وبتتحط مدة الكليب على التايم لاين.
- `use`: سطر صغير بيظهر كتلميح (title) على البلاطة.
- `alpha`, `lic`, `src`: بيانات وصفية للترخيص والمصدر — تفضل مع العنصر.

## الدفعة الحالية

`sample/` عينة تجريبية: 35 عنصر مولّد (CC0) في 12 تصنيف، عشان الواجهة تتجرّب قبل
وصول الدفعة الحقيقية. لما الدفعة الحقيقية تجهز، بيتغيّر `base` و`items` بس —
`stock.js` مش محتاج أي تعديل.
