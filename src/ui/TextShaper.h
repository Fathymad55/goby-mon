// Arabic text: FriBidi puts the runs in visual order, HarfBuzz does the
// joining and shaping, and a Latin fallback face covers characters the Arabic
// font does not have (digits, file names, timecodes).
#pragma once

#include <string>
#include <vector>

namespace goby {

class Font;

struct PlacedGlyph {
    int face = 0;         // Font face slot
    unsigned int glyph = 0;
    float x = 0, y = 0;   // offset from the pen position, in pixels
    float advance = 0;
};

class TextShaper {
public:
    void setFont(Font* font) { font_ = font; }
    // Returns glyphs already in visual order, left to right, with the total
    // advance written to width.
    std::vector<PlacedGlyph> shape(const std::string& utf8, int px, bool bold, float* width);
    static bool isRtlText(const std::string& utf8);

private:
    Font* font_ = nullptr;
};

} // namespace goby
