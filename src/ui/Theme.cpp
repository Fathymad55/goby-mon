#include "ui/Theme.h"

namespace goby {
namespace {

// 1. Dark and quiet, close to Camtasia: charcoal panels, one soft blue accent,
//    clips in muted teal / violet / sand.
const Theme kDark = {
    "دارك هادي",
    /*bg*/ rgb(0x1b, 0x1e, 0x23),
    /*panel*/ rgb(0x23, 0x27, 0x2d),
    /*panelAlt*/ rgb(0x2a, 0x2f, 0x37),
    /*menuBg*/ rgb(0x2d, 0x33, 0x3b),
    /*border*/ rgb(0x36, 0x3d, 0x47),
    /*text*/ rgb(0xe4, 0xe8, 0xee),
    /*textDim*/ rgb(0x9a, 0xa3, 0xb0),
    /*textOff*/ rgb(0x6a, 0x73, 0x80),
    /*accent*/ rgb(0x5b, 0x8c, 0xc4),
    /*accentText*/ rgb(0x14, 0x18, 0x1d),
    /*playhead*/ rgb(0xc9, 0x7b, 0x5c),
    /*green*/ rgb(0x5f, 0x9e, 0x82),
    /*previewBg*/ rgb(0x2a, 0x2e, 0x34),
    /*clipVideo*/ rgb(0x3f, 0x6a, 0x7a),
    /*clipAudio*/ rgb(0x41, 0x6b, 0x59),
    /*clipText*/ rgb(0x5b, 0x53, 0x74),
    /*clipImage*/ rgb(0x6b, 0x5f, 0x4c),
    false,
};

// 2. Neutral grey, closer to Premiere: lighter greys, low contrast, clips as a
//    thin stroke over a translucent fill, and the accent is the only thing that
//    lights up.
const Theme kNeutral = {
    "رمادى محايد",
    /*bg*/ rgb(0x3a, 0x3a, 0x3a),
    /*panel*/ rgb(0x44, 0x44, 0x44),
    /*panelAlt*/ rgb(0x4c, 0x4c, 0x4c),
    /*menuBg*/ rgb(0x50, 0x50, 0x50),
    /*border*/ rgb(0x58, 0x58, 0x58),
    /*text*/ rgb(0xe8, 0xe8, 0xe8),
    /*textDim*/ rgb(0xb4, 0xb4, 0xb4),
    /*textOff*/ rgb(0x88, 0x88, 0x88),
    /*accent*/ rgb(0x6e, 0xa8, 0xfe),
    /*accentText*/ rgb(0x14, 0x14, 0x14),
    /*playhead*/ rgb(0xd8, 0x8a, 0x5e),
    /*green*/ rgb(0x7f, 0xa8, 0x8c),
    /*previewBg*/ rgb(0x2e, 0x2e, 0x2e),
    /*clipVideo*/ rgb(0x4c, 0x5a, 0x66),
    /*clipAudio*/ rgb(0x4c, 0x60, 0x54),
    /*clipText*/ rgb(0x5a, 0x54, 0x66),
    /*clipImage*/ rgb(0x66, 0x5e, 0x50),
    true,
};

// 3. Calm: one quiet palette for the whole window. Every section gets its own
//    muted hue so a panel is recognisable at a glance, and nothing shouts: the
//    brightest thing on screen stays the picture and the playhead.
const Theme kCalm = {
    "هادى",
    /*bg*/ rgb(0x16, 0x19, 0x1e),
    /*panel*/ rgb(0x1d, 0x21, 0x27),
    /*panelAlt*/ rgb(0x25, 0x2a, 0x32),
    /*menuBg*/ rgb(0x22, 0x27, 0x2e),
    /*border*/ rgb(0x31, 0x38, 0x42),
    /*text*/ rgb(0xe3, 0xe8, 0xee),
    /*textDim*/ rgb(0x93, 0x9e, 0xab),
    /*textOff*/ rgb(0x62, 0x6c, 0x79),
    /*accent*/ rgb(0x6e, 0x9f, 0xc9),
    /*accentText*/ rgb(0x12, 0x16, 0x1b),
    /*playhead*/ rgb(0xc4, 0x8a, 0x6a),
    /*green*/ rgb(0x6f, 0x9e, 0x86),
    /*previewBg*/ rgb(0x12, 0x15, 0x19),
    /*clipVideo*/ rgb(0x45, 0x6f, 0x82),
    /*clipAudio*/ rgb(0x45, 0x7d, 0x66),
    /*clipText*/ rgb(0x61, 0x59, 0x80),
    /*clipImage*/ rgb(0x76, 0x68, 0x52),
    false,
};

const Theme* gThemes[3] = {&kDark, &kNeutral, &kCalm};
int gCurrent = 0;

} // namespace

const Theme& theme() { return *gThemes[gCurrent]; }
void setTheme(int index) { if (index >= 0 && index < 3) gCurrent = index; }
int themeCount() { return 3; }

uint32_t clipColor(const Theme& t, int type, int trackIndex) {
    uint32_t base = type == 1 ? t.clipAudio : type == 2 ? t.clipText : type == 3 ? t.clipImage : t.clipVideo;
    // Small per-track shift so stacked tracks do not read as one block.
    int shift = (trackIndex % 3) * 6;
    int r = (int)((base >> 16) & 255) + shift;
    int g = (int)((base >> 8) & 255) + shift;
    int b = (int)(base & 255) + shift / 2;
    return rgb(r > 255 ? 255 : r, g > 255 ? 255 : g, b > 255 ? 255 : b);
}

// The colour each section of the window carries in the calm palette. One list,
// so a section can never be two colours in two places.
uint32_t sectionColor(int section) {
    switch (section) {
        case 0: return rgb(0x7f, 0xa6, 0xc6);   // الوسائط
        case 1: return rgb(0x8c, 0xb6, 0xa4);   // المعاينة
        case 2: return rgb(0xc4, 0xa6, 0x82);   // التايم لاين
        case 3: return rgb(0xa8, 0x9d, 0xc4);   // الخصائص
        case 4: return rgb(0xc4, 0xb2, 0x84);   // الأدوات
        default: return rgb(0xc4, 0x92, 0x8c);  // التصدير
    }
}

// The colour each kind of item carries, from the clip families the theme
// already sets, so an item is never one colour in the timeline and another in a
// menu.
uint32_t itemColor(int kind) {
    const Theme& t = theme();
    switch (kind) {
        case 0: return t.clipVideo;
        case 1: return t.clipAudio;
        case 2: return t.clipText;
        case 3: return t.clipImage;
        default: return rgb(0xa8, 0x84, 0x3e);  // chart
    }
}

} // namespace goby
