// Software painter: the app draws into its own 32-bit framebuffer, then the
// platform layer blits that buffer into the window. No GPU, no web engine.
#pragma once

#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

namespace goby {

class TextShaper;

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

// Two font families: an Arabic face for Arabic runs and a Latin face for
// everything else, each with a bold cut.
class Font {
public:
    enum Slot { ArabicRegular = 0, ArabicBold = 1, LatinRegular = 2, LatinBold = 3, SlotCount = 4 };

    bool load(const std::string& arabicRegular, const std::string& arabicBold,
              const std::string& latinRegular, const std::string& latinBold);
    void* face(int slot) const;   // FT_Face
    int ascent(int px, int slot) const;
    int lineHeight(int px, int slot) const;

    struct Glyph {
        int w = 0, h = 0;
        int bearingX = 0, bearingY = 0;
        std::vector<uint8_t> bitmap;
    };
    const Glyph* glyph(int slot, unsigned int glyphId, int px);

private:
    void* faces_[SlotCount] = {nullptr, nullptr, nullptr, nullptr};
    std::unordered_map<uint64_t, Glyph> cache_;
};

class Painter {
public:
    Painter(uint32_t* buffer, int width, int height);

    int width() const { return w_; }
    int height() const { return h_; }
    uint32_t* buffer() const { return buf_; }

    void clear(uint32_t color);
    void fillRect(int x, int y, int w, int h, uint32_t color);
    // One pixel, blended by coverage: this is what the smooth shapes are built
    // from, so an edge is a ramp of coverage and never a staircase.
    void blendPixel(int x, int y, uint32_t color, int coverage);
    void fillEllipseAA(int cx, int cy, int rx, int ry, uint32_t color);
    void fillRoundRectAA(int x, int y, int w, int h, int r, uint32_t color);
    void fillTriangleAA(int x0, int y0, int x1, int y1, int x2, int y2, uint32_t color);
    void fillTriangleRaw(int x0, int y0, int x1, int y1, int x2, int y2, uint32_t color);
    void fillRoundRectRaw(int x, int y, int w, int h, int r, uint32_t color);
    void fillEllipseRaw(int cx, int cy, int rx, int ry, uint32_t color);
    void fillRectAlpha(int x, int y, int w, int h, uint32_t color, int alpha);
    void fillRoundRect(int x, int y, int w, int h, int radius, uint32_t color);
    void strokeRect(int x, int y, int w, int h, uint32_t color, int thickness = 1);
    // Filled ellipse, used for badge callouts and round shapes.
    void fillEllipse(int cx, int cy, int rx, int ry, uint32_t color);
    // Filled triangle, used for pointers and arrow heads.
    void fillTriangle(int x0, int y0, int x1, int y1, int x2, int y2, uint32_t color);
    void hline(int x0, int x1, int y, uint32_t color);
    // A separator that sits in the panel rather than on it: a dark line with a
    // lighter one under it, so the row above reads as a separate block.
    void insetSeparator(int x0, int x1, int y);
    // A shallow bevel on a field or a button: one light pixel on the top edge
    // and one dark pixel on the bottom, no gloss.
    void bevel(int x, int y, int w, int h, int radius);
    void vline(int x, int y0, int y1, uint32_t color);
    // A straight line between two points, for the transform box and its arm.
    void line(int x0, int y0, int x1, int y1, uint32_t color);

    // Scales a packed RGBA frame (top-down) into the given rect, preserving
    // aspect ratio inside the rect.
    void drawImageFit(const uint32_t* src, int sw, int sh, int dx, int dy, int dw, int dh);

    void setFont(Font* f) { font_ = f; }
    // In mask mode glyphs are written as white coverage instead of the text
    // colour, so a caller can composite them over a picture.
    void setMaskMode(bool on) { maskMode_ = on; }
    // Layer mode: writes the colour with the glyph's coverage as its alpha
    // instead of blending into what is already there. A caller that paints a
    // whole text layer (card, pointer and text in their own colours) then
    // composites that layer once.
    void setLayerMode(bool on) { layerMode_ = on; }
    // Read by renderers that paint into the layer themselves (the chart does),
    // so their pixels carry coverage like the glyphs do.
    bool layerMode() const { return layerMode_; }
    Font* font() const { return font_; }
    void setShaper(TextShaper* s) { shaper_ = s; }

    // Fits a label into a reserved width: returns it unchanged when it fits,
    // otherwise cut with an ellipsis. Every label that shares a row with a badge
    // or an icon goes through this, so text can never spill onto a neighbour.
    std::string fitText(const std::string& text, int px, int maxW, bool bold = false);

    // Width of a shaped line, in pixels.
    int textWidth(const std::string& text, int px, bool bold = false);
    // y is the top of the line; the painter handles the baseline itself.
    // Every piece of text drawn is recorded with the box it took and the region
    // it was drawn into. That record is what the layout check reads: a text that
    // leaves its region or sits on top of another one is a layout fault.
    struct TextBox {
        int x = 0, y = 0, w = 0, h = 0;
        int region = 0;
        std::string what;   // what was written, for the layout trace
    };
    // A panel clips what it draws: content that has scrolled past its edge is
    // not drawn over the next panel, and the layout check does not see it.
    void setClip(int x, int y, int w, int h) {
        clip_ = true;
        clipX_ = x; clipY_ = y; clipW_ = w; clipH_ = h;
    }
    void clearClip() { clip_ = false; }
    bool clipped(int x, int y, int w, int h) const {
        if (!clip_) return false;
        return x + w <= clipX_ || y + h <= clipY_ || x >= clipX_ + clipW_ ||
               y >= clipY_ + clipH_;
    }
    bool clip_ = false;
    int clipX_ = 0, clipY_ = 0, clipW_ = 0, clipH_ = 0;
    void setTextRegion(int region) { textRegion_ = region; }
    const std::vector<TextBox>& textBoxes() const { return textBoxes_; }
    void clearTextBoxes() { textBoxes_.clear(); }
    // A region that scrolls: its content is meant to run past its edge, so a
    // row that is half out is normal there. Everything else must fit.
    void setRegionScrollable(int region, bool on) {
        if (region >= 0 && region < 16) regionScrollable_[region] = on;
    }
    bool regionScrollable(int region) const {
        return region >= 0 && region < 16 && regionScrollable_[region];
    }
    void setRegionRect(int region, int x, int y, int w, int h) {
        if (region >= 0 && region < 16) {
            regionX_[region] = x;
            regionY_[region] = y;
            regionW_[region] = w;
            regionH_[region] = h;
        }
    }
    int regionX_[16] = {0}, regionY_[16] = {0}, regionW_[16] = {0}, regionH_[16] = {0};
    int textRegion_ = 0;
    bool regionScrollable_[16] = {false};
    std::vector<TextBox> textBoxes_;

    void text(const std::string& text, int x, int y, int px, uint32_t color, bool bold = false);
    // Right-aligned and centred variants, which keep Arabic layout simple.
    void textRight(const std::string& s, int rightX, int y, int px, uint32_t color, bool bold = false);
    void textCentered(const std::string& s, int centerX, int y, int px, uint32_t color, bool bold = false);

private:
    void drawGlyph(int slot, unsigned int glyphId, int penX, int baseline, int px, uint32_t color);

    uint32_t* buf_;
    int w_, h_;
    Font* font_ = nullptr;
    bool maskMode_ = false;
    bool layerMode_ = false;
    TextShaper* shaper_ = nullptr;
};

} // namespace goby
