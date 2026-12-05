# محرك الصوت (voice engine) — Goby mon

المحرر فيه موديول صوت (تبويب «تعليق صوتي» في المكتبة) بيشتغل كعميل HTTP رفيع. المحرر نفسه مايشيلش أي أوزان موديل ولا كود غير تجاري؛ هو بيبعت نص ويستقبل WAV.

## المسار المجاني اللي شغال على أي جهاز (بدون تثبيت أي حاجة)
اختار المحرك «Gemini TTS» في الموديول وحط مفتاح Gemini المجاني بتاعك (من https://aistudio.google.com/apikey). بيولّد التعليق العربي ويحطه على مسار الصوت. ملاحظات: الحصة المجانية حوالي 10 طلبات في اليوم لكل مشروع، والطبقة المجانية بتسمح لجوجل تستخدم النص والصوت لتحسين منتجاتها، ومفيش كلون صوت في المسار ده.

## كلون صوت (محرك خارجي)
الموديول بيقبل أي سيرفر بيطابق الـ API ده، فتغيير المحرك = تغيير الإعدادات بس:

```
GET  /health   -> {"ok":true,"name":"...","backend":"...","clone":true,"languages":["ar-EG"]}
GET  /voices   -> [{"id":"v123","name":"صوتي","cloned":true}, ...]
POST /clone    {"name":"صوتي","audio":"<base64 wav>","ref_text":"اختياري"} -> {"id":"v123"}
POST /tts      {"text":"...","voice":"v123","style":"..."} -> audio/wav
```

### 1) أسرع طريق مجاني (جلسة GPU مجانية)
1. افتح Colab (حساب جوجل عادي، بدون كارت) واختار GPU من Runtime → Change runtime type.
2. `pip install habibi-tts` (الكود MIT، وأوزان اللهجة المصرية Apache 2.0).
3. نزّل `server.py` من الريبو وشغّله: `python server.py --backend habibi --host 0.0.0.0 --port 8765`.
4. وفّر رابط عام للبورت (Colab: خلية `!pip install pyngrok` ثم `ngrok.connect(8765)`، أو cloudflared tunnel).
5. في المحرر: المحرك = «محرك خارجي HTTP»، العنوان = الرابط، اختار مقطع مرجعي → «اعمل كلون» → اكتب النص → «ولّد».
> الجلسة المجانية بتقفل بعد فترة خمول، فلازم تشغّلها من جديد لما تحتها. مفيش أي موديل على جهازك.

### 2) على جهاز فيه GPU (ويندوز/لينكس)
`pip install habibi-tts` ثم `python server.py --backend habibi`. اللهجة الافتراضية EGY (تقدر تغيّرها بـ HABIBI_DIALECT).

### 3) Chatterbox Multilingual (MIT، فيه العربية)
`pip install chatterbox-tts` ثم `python server.py --backend chatterbox` (بيحمّل الموديل أول مرة؛ على CPU بطيء جدًا، على GPU كويس). غيّر اللغة بـ CB_LANG.

### 4) اختبار السباكة بدون أي موديل
`python server.py --backend mock` بيرجّع نغمات مش كلام — للتأكد إن الشبكة والمحرر شغالين بس.

## ملاحظات ترخيص
- Habibi-TTS: الكود MIT، وموديلات EGY/ALG/IRQ/MAR/MSA بـ Apache 2.0. موديلات Unified و SAU و UAE بـ CC BY-NC-SA (ماتستخدمهاش في محتوى متكسّب).
- Chatterbox: MIT.
- Mimvox و XTTS-v2 وأوزان F5 الرسمية و NileTTS-XTTS: غير تجارية — ممنوعة هنا.
