// Software painter: the app draws into its own 32-bit framebuffer, then the
// platform layer blits that buffer into the window. No GPU, no web engine.
#pragma once

#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

namespace goby {

inline uint32_t rgb(int r, int g, int b) {
    return (uint32_t)((r & 255) << 16 | (g & 255) << 8 | (b & 255));
}
inline uint32_t withAlpha(uint32_t c, int a) {
    return (c & 0x00ffffffu) | ((uint32_t)(a & 255) << 24);
}
inline uint32_t blend(uint32_t dst, uint32_t src, int alpha) {
    int a = alpha & 255;
    int r = (((src >> 16) & 255) * a + ((dst >> 16) & 255) * (255 - a)) / 255;
    int g = (((src >> 8) & 255) * a + ((dst >> 8) & 255) * (255 - a)) / 255;
    int b = ((src & 255) * a + (dst & 255) * (255 - a)) / 255;
    return rgb(r, g, b);
}

class Font;

class Painter {
public:
    Painter(uint32_t* buffer, int width, int height);

    int width() const { return w_; }
    int height() const { return h_; }
    uint32_t* buffer() const { return buf_; }

    void clear(uint32_t color);
    void fillRect(int x, int y, int w, int h, uint32_t color);
    void fillRectAlpha(int x, int y, int w, int h, uint32_t color, int alpha);
    void fillRoundRect(int x, int y, int w, int h, int radius, uint32_t color);
    void strokeRect(int x, int y, int w, int h, uint32_t color, int thickness = 1);
    void hline(int x0, int x1, int y, uint32_t color);
    void vline(int x, int y0, int y1, uint32_t color);

    // Scales a packed RGBA frame (top-down) into the given rect with bilinear
    // filtering, preserving aspect ratio inside the rect.
    void drawImageFit(const uint32_t* src, int sw, int sh, int dx, int dy, int dw, int dh);

    void setFont(Font* f) { font_ = f; }
    Font* font() const { return font_; }

    int textWidth(const std::string& text, int px, bool bold = false) const;
    // y is the top of the line; the painter handles the baseline itself.
    void text(const std::string& text, int x, int y, int px, uint32_t color, bool bold = false);

private:
    uint32_t* buf_;
    int w_, h_;
    Font* font_ = nullptr;
};

// FreeType-backed text. Only Latin shaping for now; Arabic shaping (HarfBuzz)
// is the next milestone, so the first build keeps its chrome in Latin script.
class Font {
public:
    bool load(const std::string& regularPath, const std::string& boldPath);
    struct Glyph {
        int w = 0, h = 0;
        int bearingX = 0, bearingY = 0;
        int advance = 0;
        std::vector<uint8_t> bitmap;
    };
    const Glyph* glyph(char32_t c, int px, bool bold);
    int lineHeight(int px, bool bold);
    int ascent(int px, bool bold);

private:
    struct Face;
    Face* faces_[2] = {nullptr, nullptr};
    std::unordered_map<uint64_t, Glyph> cache_;
};

} // namespace goby
