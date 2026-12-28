// One type scale for the whole interface. Every size, weight and colour a piece
// of text uses comes from here, so a section title looks the same in the panel,
// the timeline and a dialog, and Arabic and English are set at the same sizes.
#pragma once

#include <cstdint>
#include <string>

namespace goby {

class Painter;

enum class TypeRole {
    Display = 0,   // the program's own name
    WindowTitle,   // a dialog's title
    Section,       // a section heading in a panel
    Body,          // ordinary label or value
    Small,         // a hint, a unit, a secondary line
    Numeric,       // timecode, duration, zoom, level: tabular figures
    Count
};

struct TypeStyle {
    int size;          // pixels
    bool bold;
    uint32_t color;    // the colour the role is drawn in
    bool tabular;      // digits all the same width
};

// The one place the scale is written down.
TypeStyle typeStyle(TypeRole role);

// Draws text in a role. Everything in the interface should go through this (or
// through the same style), so a role cannot drift between two screens.
void drawText(Painter& p, TypeRole role, const std::string& text, int x, int y);

// The scale and the two fonts shown on one screen, for approval before it is
// applied across the interface.
void drawTypeSample(Painter& p, int w, int h);

}  // namespace goby
