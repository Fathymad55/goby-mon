#include "ui/Strings.h"

#include <cstring>

namespace goby {
namespace {

struct Entry {
    const char* ar;
    const char* en;
};

// One row per string. Order matches the enum in Strings.h.
const Entry kStrings[] = {
    {"ملف", "File"},
    {"تحرير", "Edit"},
    {"عرض", "View"},
    {"نصوص", "Text"},
    {"أدوات", "Tools"},
    {"تصدير", "Export"},
    {"مساعدة", "Help"},

    {"مشروع جديد", "New project"},
    {"فتح مشروع", "Open project"},
    {"حفظ المشروع", "Save project"},
    {"استيراد صورة", "Import image"},
    {"حفظ كقالب", "Save as template"},
    {"تطبيق قالب", "Apply template"},
    {"تبديل الميديا مع الحركة", "Swap media, keep motion"},
    {"خروج", "Quit"},

    {"تراجع", "Undo"},
    {"إعادة", "Redo"},
    {"تقسيم عند المؤشر", "Split at playhead"},
    {"نسخ المقطع", "Duplicate clip"},
    {"حذف المقطع", "Delete clip"},
    {"إضافة مسار فيديو", "Add video track"},
    {"إضافة مسار صوت", "Add audio track"},
    {"تحديد الكل", "Select all"},
    {"تجميع المحدد", "Group selected"},
    {"فك التجميع", "Ungroup"},
    {"حذف مع سحب الباقى", "Ripple delete"},
    {"فتح فراغ عند المؤشر", "Open gap at playhead"},

    {"تكبير التايم لاين", "Zoom in"},
    {"تصغير التايم لاين", "Zoom out"},
    {"المحاذاة التلقائية", "Snapping"},
    {"مساحات آمنة", "Safe areas"},
    {"سكوبس الألوان", "Colour scopes"},
    {"بالِت دارك هادي", "Calm dark palette"},
    {"بالِت رمادى محايد", "Neutral grey palette"},

    {"إضافة نص", "Add text"},
    {"نص طويل يتقسم", "Long text, auto-split"},
    {"تحرير النص", "Edit text"},
    {"استيراد SRT", "Import SRT"},
    {"تصدير ASS", "Export ASS"},

    {"مسار الحركة", "Motion path"},
    {"كول أوت (نص بمؤشر)", "Callout"},
    {"حفظ حركة كقالب", "Save motion preset"},
    {"تطبيق قالب الحركة", "Apply motion preset"},
    {"الإعدادات", "Settings"},
    {"استوديو", "Studio"},

    {"تصدير فيديو MP4", "Export MP4"},
    {"تصدير الصوت WAV", "Export WAV"},
    {"تصدير GIF", "Export GIF"},
    {"تصدير MP3", "Export MP3"},

    {"عن البرنامج", "About"},

    {"الوسائط", "Media"},
    {"الأدوات", "Tools"},
    {"الانتقالات", "Transitions"},
    {"النصوص", "Text"},
    {"الاستوديو", "Studio"},
    {"الوسائط", "Media"},
    {"المعاينة", "Preview"},
    {"الخصائص", "Properties"},

    {"تشغيل", "Play"},
    {"إيقاف مؤقت", "Pause"},
    {"تقسيم", "Split"},
    {"نسخ", "Duplicate"},
    {"حذف", "Delete"},
    {"محاذاة", "Snap"},
    {"ملاءمة", "Fit"},
    {"+ مسار جديد", "+ New track"},

    {"إلغاء", "Cancel"},
    {"ابدأ", "Start"},
    {"تم", "OK"},
    {"حفظ", "Save"},
    {"فتح", "Open"},
    {"إغلاق", "Close"},
    {"تصدير", "Export"},
    {"الإعدادات", "Settings"},
    {"اللغة", "Language"},
    {"العربية", "Arabic"},
    {"الإنجليزية", "English"},

    {"إغلاق الأداة (تحرير مواردها)", "Close tool (release its resources)"},
    {"إنفوجرافيك ورسوم بيانية", "Infographic charts"},
    {"التصدير", "Export"},
    {"ستايلات النص", "Text styles"},
    {"شكل الكول أوت", "Callout shape"},
    {"منحنى السرعة", "Speed curve"},
    {"قوالب الحركة", "Motion presets"},
    {"الانتقالات", "Transitions"},
    {"حركة الكاميرا", "Camera moves"},
    {"الصوت", "Audio"},
    {"التلوين", "Colour"},
    {"المؤثرات", "Effects"},
    {"النص", "Text"},

    {"جاهز", "Ready"},
    {"تم التصدير", "Exported"},
    {"فشل التصدير", "Export failed"},
    {"تم الحفظ", "Saved"},
    {"فشل الفتح", "Could not open"},

    {"إدراج فى التايم لاين", "Insert on the timeline"},
    {"صف جديد", "Add row"},
    {"حذف الصف", "Delete row"},
    {"ترتيب", "Sort"},
    {"مفرغ", "Transparent"},
    {"بخلفية", "Filled"},
    {"من اليمين", "Right to left"},
    {"شبكة", "Grid"},
    {"دخول", "In"},
    {"ثبات", "Hold"},
    {"خروج", "Out"},
    {"ثوانى", "sec"},
    {"البيانات", "Data"},
};

const int kCount = (int)(sizeof(kStrings) / sizeof(kStrings[0]));
int gLanguage = 0;   // 0 = Arabic, 1 = English

} // namespace

void setLanguage(const char* code) {
    gLanguage = (code && std::strcmp(code, "en") == 0) ? 1 : 0;
}

const char* languageCode() { return gLanguage == 1 ? "en" : "ar"; }

const char* T(Str key) {
    int i = (int)key;
    if (i < 0 || i >= kCount) return "";
    return gLanguage == 1 ? kStrings[i].en : kStrings[i].ar;
}

} // namespace goby
