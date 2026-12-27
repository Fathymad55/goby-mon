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

// One run of text as it will be drawn: where it starts, how wide it is, and
// whether its own direction is right to left. Exposed because the visual order
// of runs is the thing that goes wrong with mixed Arabic and digits, and it is
// worth testing directly rather than by looking at pixels.
struct TextRun {
    std::string text;
    bool rtl = false;
    bool arabic = false;
    float x = 0.0f;
    float width = 0.0f;
};

class TextShaper {
public:
    void setFont(Font* font) { font_ = font; }
    // The runs of a line in the order they are drawn, left to right. The
    // Unicode bidirectional algorithm decides the order and each run's
    // direction; the script decides which face shapes it.
    std::vector<TextRun> layoutRuns(const std::string& utf8, int px, bool bold);
    // One run shaped on its own: used by layoutRuns and by shape(), so the runs
    // a test sees are the runs that get drawn.
    std::vector<PlacedGlyph> shapeRun(const std::u32string& piece, bool rtl, bool arabic, int px,
                                      bool bold, float* width);
    // Whether a face has a glyph for a character, and which face draws it: a
    // character the chosen face lacks falls back instead of drawing a box.
    bool faceHas(int slot, char32_t c);
    int slotFor(char32_t c, int preferred);
    // Returns glyphs already in visual order, left to right, with the total
    // advance written to width.
    std::vector<PlacedGlyph> shape(const std::string& utf8, int px, bool bold, float* width);
    static bool isRtlText(const std::string& utf8);

private:
    Font* font_ = nullptr;
};

} // namespace goby
