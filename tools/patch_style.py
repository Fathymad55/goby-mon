p = 'src/ui/App.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''    // A mask preset: a shape and a box that suit the shot.
    void applyMaskPreset(Clip& c, int preset);''', '''    // A mask preset: a shape and a box that suit the shot.
    void applyMaskPreset(Clip& c, int preset);
    // The style proposal: every icon, every section colour and the palette on
    // one card over the real window, so it can be judged before it is applied.
    void drawStyleSheet(Painter& p, const Layout& L);
    bool styleSheet_ = false;''', 1)
s = s.replace('''    bool m8_ = false;''', '''    bool m8_ = false;
public:
    // Shown only when the build is asked for the proposal (--style-sample).
    void showStyleSheet() { styleSheet_ = true; }''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''    if (openMenu_ >= 0) drawDropdown(p, L);''', '''    if (styleSheet_) drawStyleSheet(p, L);
    if (openMenu_ >= 0) drawDropdown(p, L);''', 1)

s = s.replace('''void App::drawStatusBar(Painter& p, const Layout& L) {''', '''// One card that answers three questions at once: what each icon looks like,
// which colour each section carries, and what the palette is. Drawn over the
// real window with the proposed theme already on, so it is judged as it will
// look, not as a separate picture.
void App::drawStyleSheet(Painter& p, const Layout& L) {
    int w = 980, h = 610;
    int x = (width_ - w) / 2, y = (height_ - h) / 2;
    p.fillRectAlpha(0, 0, width_, height_, 0x000000, 170);
    p.fillRoundRect(x, y, w, h, 10, kPanel);
    p.strokeRect(x, y, w, h, kBorder, 1);
    p.fillRoundRect(x, y, w, 42, 10, kPanelAlt);
    p.textRight("مقترح الأيقونات والألوان", x + w - 18, y + 10, 15, kText, true);
    p.text("للموافقة قبل التطبيق على البرنامج", x + 18, y + 13, 11, kTextDim);

    // Sections, each with its own quiet colour.
    struct Sec { const char* name; Icon icon; int index; };
    const Sec secs[6] = {{"الوسائط", Icon::SecMedia, 0},   {"المعاينة", Icon::SecPreview, 1},
                         {"التايم لاين", Icon::SecTimeline, 2}, {"الخصائص", Icon::SecInspector, 3},
                         {"الأدوات", Icon::SecTools, 4},   {"التصدير", Icon::SecExport, 5}};
    int cy = y + 56;
    p.textRight("لون لكل قسم", x + w - 18, cy, 11, kTextDim, true);
    cy += 22;
    int cx = x + w - 18;
    for (int i = 0; i < 6; ++i) {
        int cw = 142, ch = 44;
        if (cx - cw < x + 14) {
            cx = x + w - 18;
            cy += ch + 8;
        }
        uint32_t col = goby::sectionColor(secs[i].index);
        p.fillRoundRect(cx - cw, cy, cw, ch, 6, kPanelAlt);
        p.fillRoundRect(cx - 8, cy + 6, 5, ch - 12, 2, col);
        drawIcon(p, secs[i].icon, cx - cw + 8, cy + 12, 20, col);
        p.text(secs[i].name, cx - cw + 34, cy + 8, 12, kText, true);
        char hex[16];
        snprintf(hex, sizeof hex, "#%02X%02X%02X", (col >> 16) & 255, (col >> 8) & 255, col & 255);
        p.text(hex, cx - cw + 34, cy + 26, 10, kTextDim);
        cx -= cw + 8;
    }
    cy += 56;

    // Item kinds, each with the colour it carries everywhere.
    p.textRight("لون لكل نوع عنصر", x + w - 18, cy, 11, kTextDim, true);
    cy += 22;
    struct Kind { const char* name; Icon icon; int kind; };
    const Kind kinds[5] = {{"فيديو", Icon::ItemVideo, 0}, {"صوت", Icon::ItemAudio, 1},
                           {"نص", Icon::ItemText, 2},   {"صورة", Icon::ItemImage, 3},
                           {"شارت", Icon::ItemChart, 4}};
    int kx = x + w - 18;
    for (int i = 0; i < 5; ++i) {
        int kw = 104, kh = 40;
        uint32_t col = goby::itemColor(kinds[i].kind);
        p.fillRoundRect(kx - kw, cy, kw, kh, 6, kPanelAlt);
        p.fillRoundRect(kx - kw, cy, 4, kh, 2, col);
        drawIcon(p, kinds[i].icon, kx - kw + 10, cy + 10, 18, col);
        p.text(kinds[i].name, kx - kw + 34, cy + 11, 12, kText, true);
        kx -= kw + 8;
    }
    cy += 50;

    // Every tool icon, at the two sizes the window uses.
    p.textRight("أيقونات الأدوات — 16 و 24 بكسل", x + w - 18, cy, 11, kTextDim, true);
    cy += 24;
    struct ToolIcon { const char* name; Icon icon; };
    const ToolIcon tools[24] = {
        {"اختيار", Icon::Select},   {"مقص", Icon::Razor},      {"نص", Icon::ItemText},
        {"يد", Icon::Hand},         {"قفل", Icon::Lock},       {"فتح", Icon::Unlock},
        {"عين", Icon::Eye},         {"مخفى", Icon::EyeOff},    {"سماعة", Icon::Speaker},
        {"كتم", Icon::SpeakerOff},  {"ميكساج", Icon::Headphones}, {"مايك", Icon::Mic},
        {"تأثير", Icon::Fx},        {"مفتاح", Icon::Keyframe}, {"تجميد", Icon::Freeze},
        {"سرعة", Icon::Speed},      {"مجموعة", Icon::Chain},   {"تشغيل", Icon::Play},
        {"إيقاف", Icon::Pause},     {"تقسيم", Icon::Scissors}, {"نسخ", Icon::Copy},
        {"حذف", Icon::Trash},       {"ماسك", Icon::Mask},      {"قلم", Icon::Pen}};
    int gx = x + w - 18;
    int gy = cy;
    for (int i = 0; i < 24; ++i) {
        int cellW = 112, cellH = 56;
        if (gx - cellW < x + 14) {
            gx = x + w - 18;
            gy += cellH;
        }
        p.fillRoundRect(gx - cellW, gy, cellW - 6, cellH - 8, 5, rgb(0x1a, 0x1e, 0x24));
        drawIcon(p, tools[i].icon, gx - cellW + 10, gy + 8, 24, kText);
        drawIcon(p, tools[i].icon, gx - cellW + 40, gy + 12, 16, kTextDim);
        p.text(tools[i].name, gx - cellW + 62, gy + 14, 11, kText);
        gx -= cellW;
    }
    gy += 58;

    // The palette itself, in the order it is used.
    p.textRight("الباليتة", x + w - 18, gy, 11, kTextDim, true);
    gy += 22;
    struct Swatch { const char* name; uint32_t col; };
    const Swatch sw[9] = {{"خلفية", theme().bg},      {"لوحة", theme().panel},
                          {"سطح", theme().panelAlt},  {"حدود", theme().border},
                          {"نص", theme().text},       {"نص باهت", theme().textDim},
                          {"نص خافت", theme().textOff}, {"تحديد", theme().accent},
                          {"مؤشر", theme().playhead}};
    int sx2 = x + w - 18;
    for (int i = 0; i < 9; ++i) {
        int sw2 = 96;
        p.fillRoundRect(sx2 - sw2, gy, sw2 - 6, 34, 5, sw[i].col);
        p.strokeRect(sx2 - sw2, gy, sw2 - 6, 34, kBorder, 1);
        p.textCentered(sw[i].name, sx2 - sw2 / 2 - 3, gy + 22, 10,
                       ((sw[i].col >> 16) & 255) + ((sw[i].col >> 8) & 255) + (sw[i].col & 255) > 380
                           ? rgb(0x14, 0x17, 0x1c)
                           : kText);
        sx2 -= sw2;
    }
}

void App::drawStatusBar(Painter& p, const Layout& L) {''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
