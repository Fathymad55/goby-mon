Goby mon - نسخة ويندوز
======================

للمستخدم النهائي: نزّل Goby-mon-Setup-x.y.z.exe ودوس دبل كليك. خلاص.
  - مثبت one-click: مفيش wizard، مفيش أسئلة، مفيش admin.
  - بيتثبت في %LOCALAPPDATA%\Programs\goby-mon (مش محتاج صلاحيات مدير).
  - اختصار على الديسكتوب وقائمة ابدأ، وبيفتح التطبيق بعد التثبيت.
  - التحديثات: بيدوّر بعد التشغيل، بينزّل في الخلفية، وبيسأل "تشغّل النسخة الجديدة دلوقتي؟".

بناء المثبت:
  cd electron
  npm install
  npm run dist
  الناتج في electron\release: Goby-mon-Setup-0.23.0.exe + portable + latest.yml

بناء في السحابة: .github/workflows/build-win.yml (windows-latest، artifact + release على tag v*).

للتحديث التلقائي: latest.yml لازم يكون على رابط ثابت (feed) — اتظبط في package.json → build.publish.
استبدل https://REPLACE-WITH-UPDATE-FEED/goby-mon/ بالرابط الحقيقي.
لو الريبو خاص: التحديث التلقائي محتاج توكن (مش آمن جوه التطبيق) — الأفضل ريبو عام للـreleases بس.
