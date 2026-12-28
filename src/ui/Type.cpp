#include "ui/Type.h"

#include "ui/Painter.h"

#include <string>
#include <vector>

namespace goby {

TypeStyle typeStyle(TypeRole role) {
    // The scale: 20 / 15 / 13 / 12 / 11, one step apart where it matters, and
    // numbers share one size so a column of them lines up.
    switch (role) {
        case TypeRole::Display:     return {20, true, 0xf2f6fbu, false};
        case TypeRole::WindowTitle: return {15, true, 0xf2f6fbu, false};
        case TypeRole::Section:     return {13, true, 0xa9b6c6u, false};
        case TypeRole::Body:        return {12, false, 0xdfe6eeu, false};
        case TypeRole::Small:       return {11, false, 0x8b97a6u, false};
        case TypeRole::Numeric:     return {12, false, 0xdfe6eeu, true};
        default:                    return {12, false, 0xdfe6eeu, false};
    }
}

void drawText(Painter& p, TypeRole role, const std::string& text, int x, int y) {
    TypeStyle s = typeStyle(role);
    p.text(text, x, y, s.size, s.color, s.bold);
}

void drawTypeSample(Painter& p, int w, int h) {
    p.fillRect(0, 0, w, h, 0x1b1f25u);
    int x = 40, y = 28;

    drawText(p, TypeRole::Display, "GM", x, y);
    drawText(p, TypeRole::Small, "IBM Plex Sans Arabic + IBM Plex Sans  ·  OFL 1.1", x + 70, y + 6);
    y += 44;
    p.hline(x, w - 40, y, 0x2b323cu);
    y += 18;

    // Every role, in Arabic, then in English, then the numbers that the
    // interface is full of. The point of the sheet is that the two languages sit
    // at the same sizes and the numbers line up under each other.
    struct Row { TypeRole role; const char* label; };
    Row rows[] = {
        {TypeRole::WindowTitle, "عنوان نافذة"},
        {TypeRole::Section, "عنوان قسم"},
        {TypeRole::Body, "نص عادى"},
        {TypeRole::Small, "نص صغير / وحدة"},
    };
    for (const auto& r : rows) {
        TypeStyle s = typeStyle(r.role);
        drawText(p, TypeRole::Small, std::string(r.label) + "  (" + std::to_string(s.size) + "px)",
                 x, y);
        drawText(p, r.role, "مشروع افتكاسات ٠١ — تحرير الفيديو", x + 230, y - 2);
        drawText(p, r.role, "Project settings and export", x + 620, y - 2);
        y += s.size + 16;
    }

    y += 6;
    p.hline(x, w - 40, y, 0x2b323cu);
    y += 16;
    drawText(p, TypeRole::Small, "الأرقام (نفس العرض لكل رقم)", x, y);
    y += 18;
    const char* numbers[] = {"00:00:04.12", "00:00:12.00", "100%", "-6.0 dB", "1920 × 1080"};
    for (const char* n : numbers) {
        drawText(p, TypeRole::Numeric, n, x + 230, y);
        y += 20;
    }

    // The same sentence at body size in both languages, to show the two fonts
    // carry the same weight on the same line height.
    y += 10;
    p.hline(x, w - 40, y, 0x2b323cu);
    y += 18;
    drawText(p, TypeRole::Body, "لوحة حذف الخلفية: اختار اللون من الصورة، وبعدين ظبط نعومة الحافة.",
             x, y);
    y += 22;
    drawText(p, TypeRole::Body, "Background removal: pick the colour from the picture, then soften the edge.",
             x, y);
    y += 30;

    // A short hierarchy, the way a panel uses it: heading, value, hint.
    p.fillRect(x, y, w - 80, 112, 0x232932u);
    int px = x + 16, py = y + 14;
    drawText(p, TypeRole::Section, "حذف الخلفية", px, py);
    py += 26;
    drawText(p, TypeRole::Body, "تسامح اللون", px, py);
    drawText(p, TypeRole::Numeric, "35%", px + 180, py);
    py += 22;
    drawText(p, TypeRole::Small, "قد إيه قريب من اللون يتحسب خلفية", px, py);
}

}  // namespace goby
