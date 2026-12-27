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
    /*clipImage*/ rgb(0x64, 0x5c, 0x4e),
    true,
};

const Theme* gThemes[2] = {&kDark, &kNeutral};
int gCurrent = 0;

} // namespace

const Theme& theme() { return *gThemes[gCurrent]; }
void setTheme(int index) { if (index >= 0 && index < 2) gCurrent = index; }
int themeCount() { return 2; }

uint32_t clipColor(const Theme& t, int type, int trackIndex) {
    uint32_t base = type == 1 ? t.clipAudio : type == 2 ? t.clipText : type == 3 ? t.clipImage : t.clipVideo;
    // Small per-track shift so stacked tracks do not read as one block.
    int shift = (trackIndex % 3) * 6;
    int r = (int)((base >> 16) & 255) + shift;
    int g = (int)((base >> 8) & 255) + shift;
    int b = (int)(base & 255) + shift / 2;
    return rgb(r > 255 ? 255 : r, g > 255 ? 255 : g, b > 255 ? 255 : b);
}

} // namespace goby
