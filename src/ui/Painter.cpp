#include "ui/Painter.h"

#include "ui/TextShaper.h"

#include <algorithm>
#include <cmath>
#include <cstring>

#include <ft2build.h>
#include FT_FREETYPE_H

namespace goby {

Painter::Painter(uint32_t* buffer, int width, int height)
    : buf_(buffer), w_(width), h_(height) {}

void Painter::clear(uint32_t color) {
    for (int i = 0; i < w_ * h_; ++i) buf_[i] = color;
}

void Painter::fillRect(int x, int y, int w, int h, uint32_t color) {
    int x0 = std::max(0, x), y0 = std::max(0, y);
    int x1 = std::min(w_, x + w), y1 = std::min(h_, y + h);
    for (int yy = y0; yy < y1; ++yy) {
        uint32_t* row = buf_ + (size_t)yy * w_;
        for (int xx = x0; xx < x1; ++xx) row[xx] = color;
    }
}

void Painter::fillRectAlpha(int x, int y, int w, int h, uint32_t color, int alpha) {
    int x0 = std::max(0, x), y0 = std::max(0, y);
    int x1 = std::min(w_, x + w), y1 = std::min(h_, y + h);
    for (int yy = y0; yy < y1; ++yy) {
        uint32_t* row = buf_ + (size_t)yy * w_;
        for (int xx = x0; xx < x1; ++xx) row[xx] = blend(row[xx], color, alpha);
    }
}

void Painter::fillRoundRect(int x, int y, int w, int h, int r, uint32_t color) {
    r = std::min(r, std::min(w, h) / 2);
    if (r <= 0) { fillRect(x, y, w, h, color); return; }
    fillRect(x + r, y, w - 2 * r, h, color);
    fillRect(x, y + r, r, h - 2 * r, color);
    fillRect(x + w - r, y + r, r, h - 2 * r, color);
    for (int dy = 0; dy < r; ++dy) {
        for (int dx = 0; dx < r; ++dx) {
            double d = std::sqrt((double)((r - dx) * (r - dx) + (r - dy) * (r - dy)));
            if (d > r) continue;
            int px[4] = {x + r - dx - 1, x + w - r + dx, x + r - dx - 1, x + w - r + dx};
            int py[4] = {y + r - dy - 1, y + r - dy - 1, y + h - r + dy, y + h - r + dy};
            for (int i = 0; i < 4; ++i) {
                if (px[i] >= 0 && px[i] < w_ && py[i] >= 0 && py[i] < h_)
                    buf_[(size_t)py[i] * w_ + px[i]] = color;
            }
        }
    }
}

void Painter::fillEllipse(int cx, int cy, int rx, int ry, uint32_t color) {
    if (rx <= 0 || ry <= 0) return;
    for (int dy = -ry; dy <= ry; ++dy) {
        double f = 1.0 - (double)(dy * dy) / (double)(ry * ry);
        if (f < 0.0) continue;
        int half = (int)std::lround(rx * std::sqrt(f));
        int y = cy + dy;
        if (y < 0 || y >= h_) continue;
        int x0 = std::max(0, cx - half), x1 = std::min(w_ - 1, cx + half);
        uint32_t* row = buf_ + (size_t)y * w_;
        for (int x = x0; x <= x1; ++x) row[x] = color;
    }
}

void Painter::fillTriangle(int x0, int y0, int x1, int y1, int x2, int y2, uint32_t color) {
    int minY = std::min(y0, std::min(y1, y2)), maxY = std::max(y0, std::max(y1, y2));
    auto edge = [](int ax, int ay, int bx, int by, int y, double* out) {
        if (ay == by) return false;
        if (y < std::min(ay, by) || y > std::max(ay, by)) return false;
        double f = (double)(y - ay) / (double)(by - ay);
        *out = ax + (bx - ax) * f;
        return true;
    };
    for (int y = std::max(0, minY); y <= std::min(h_ - 1, maxY); ++y) {
        double xs[3];
        int n = 0;
        if (edge(x0, y0, x1, y1, y, &xs[n])) ++n;
        if (edge(x1, y1, x2, y2, y, &xs[n])) ++n;
        if (edge(x2, y2, x0, y0, y, &xs[n])) ++n;
        if (n < 2) continue;
        double lo = xs[0], hi = xs[0];
        for (int i = 1; i < n; ++i) { lo = std::min(lo, xs[i]); hi = std::max(hi, xs[i]); }
        int a = std::max(0, (int)std::floor(lo)), b = std::min(w_ - 1, (int)std::ceil(hi));
        uint32_t* row = buf_ + (size_t)y * w_;
        for (int x = a; x <= b; ++x) row[x] = color;
    }
}

void Painter::strokeRect(int x, int y, int w, int h, uint32_t color, int t) {
    fillRect(x, y, w, t, color);
    fillRect(x, y + h - t, w, t, color);
    fillRect(x, y, t, h, color);
    fillRect(x + w - t, y, t, h, color);
}

void Painter::hline(int x0, int x1, int y, uint32_t color) {
    if (y < 0 || y >= h_) return;
    x0 = std::max(0, x0); x1 = std::min(w_, x1);
    uint32_t* row = buf_ + (size_t)y * w_;
    for (int x = x0; x < x1; ++x) row[x] = color;
}

void Painter::vline(int x, int y0, int y1, uint32_t color) {
    if (x < 0 || x >= w_) return;
    y0 = std::max(0, y0); y1 = std::min(h_, y1);
    for (int y = y0; y < y1; ++y) buf_[(size_t)y * w_ + x] = color;
}

void Painter::drawImageFit(const uint32_t* src, int sw, int sh, int dx, int dy, int dw, int dh) {
    if (!src || sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) return;
    double scale = std::min((double)dw / sw, (double)dh / sh);
    int tw = (int)std::round(sw * scale), th = (int)std::round(sh * scale);
    int ox = dx + (dw - tw) / 2, oy = dy + (dh - th) / 2;
    for (int y = 0; y < th; ++y) {
        int py = oy + y;
        if (py < 0 || py >= h_) continue;
        int sy = std::min(sh - 1, (int)((double)y * sh / th));
        uint32_t* row = buf_ + (size_t)py * w_;
        for (int x = 0; x < tw; ++x) {
            int px = ox + x;
            if (px < 0 || px >= w_) continue;
            int sx = std::min(sw - 1, (int)((double)x * sw / tw));
            uint32_t s = src[(size_t)sy * sw + sx];
            row[px] = rgb((s >> 16) & 255, (s >> 8) & 255, s & 255);
        }
    }
}

// ------------------------------------------------------------------- Font

bool Font::load(const std::string& arabicRegular, const std::string& arabicBold,
                const std::string& latinRegular, const std::string& latinBold) {
    static FT_Library lib = nullptr;
    if (!lib && FT_Init_FreeType(&lib) != 0) return false;
    const std::string paths[SlotCount] = {arabicRegular, arabicBold, latinRegular, latinBold};
    for (int i = 0; i < SlotCount; ++i) {
        FT_Face face = nullptr;
        if (!paths[i].empty() && FT_New_Face(lib, paths[i].c_str(), 0, &face) == 0) {
            faces_[i] = face;
        } else {
            faces_[i] = faces_[i == 0 ? 0 : 0];  // filled in below
        }
    }
    // Any missing cut falls back to its regular partner, then to Arabic regular.
    if (!faces_[ArabicRegular]) return false;
    for (int i = 0; i < SlotCount; ++i)
        if (!faces_[i]) faces_[i] = faces_[i % 2 == 0 ? ArabicRegular : ArabicBold];
    if (!faces_[LatinRegular]) faces_[LatinRegular] = faces_[ArabicRegular];
    if (!faces_[LatinBold]) faces_[LatinBold] = faces_[LatinRegular];
    return true;
}

void* Font::face(int slot) const {
    if (slot < 0 || slot >= SlotCount) return nullptr;
    return faces_[slot];
}

int Font::lineHeight(int px, int slot) const {
    FT_Face f = (FT_Face)face(slot);
    if (!f) return px + 4;
    FT_Set_Pixel_Sizes(f, 0, (FT_UInt)px);
    return (int)(f->size->metrics.height >> 6);
}

int Font::ascent(int px, int slot) const {
    FT_Face f = (FT_Face)face(slot);
    if (!f) return px;
    FT_Set_Pixel_Sizes(f, 0, (FT_UInt)px);
    return (int)(f->size->metrics.ascender >> 6);
}

const Font::Glyph* Font::glyph(int slot, unsigned int glyphId, int px) {
    uint64_t key = ((uint64_t)slot << 48) ^ ((uint64_t)px << 32) ^ glyphId;
    auto it = cache_.find(key);
    if (it != cache_.end()) return &it->second;

    FT_Face f = (FT_Face)face(slot);
    if (!f) return nullptr;
    FT_Set_Pixel_Sizes(f, 0, (FT_UInt)px);
    if (FT_Load_Glyph(f, glyphId, FT_LOAD_RENDER) != 0) return nullptr;
    FT_GlyphSlot g = f->glyph;

    Glyph out;
    out.w = (int)g->bitmap.width;
    out.h = (int)g->bitmap.rows;
    out.bearingX = g->bitmap_left;
    out.bearingY = g->bitmap_top;
    out.bitmap.assign(g->bitmap.buffer, g->bitmap.buffer + (size_t)out.w * out.h);
    auto res = cache_.emplace(key, std::move(out));
    return &res.first->second;
}

// ------------------------------------------------------------------- text

int Painter::textWidth(const std::string& text, int px, bool bold) {
    if (!shaper_) return (int)text.size() * px / 2;
    float width = 0;
    shaper_->shape(text, px, bold, &width);
    return (int)std::ceil(width);
}

void Painter::drawGlyph(int slot, unsigned int glyphId, int penX, int baseline, int px, uint32_t color) {
    const Font::Glyph* g = font_ ? font_->glyph(slot, glyphId, px) : nullptr;
    if (!g) return;
    for (int gy = 0; gy < g->h; ++gy) {
        int py = baseline - g->bearingY + gy;
        if (py < 0 || py >= h_) continue;
        uint32_t* row = buf_ + (size_t)py * w_;
        for (int gx = 0; gx < g->w; ++gx) {
            int pxx = penX + g->bearingX + gx;
            if (pxx < 0 || pxx >= w_) continue;
            int a = g->bitmap[(size_t)gy * g->w + gx];
            if (!a) continue;
            if (layerMode_) {
                // Text over the card it sits on: blend the colours, but keep
                // the layer's own alpha at the stronger of the two.
                int existing = (int)(row[pxx] >> 24);
                row[pxx] = withAlpha(blend(row[pxx], color, a), std::max(existing, a));
            } else {
                row[pxx] = maskMode_ ? withAlpha(0x00ffffffu, a) : blend(row[pxx], color, a);
            }
        }
    }
}

std::string Painter::fitText(const std::string& text, int px, int maxW, bool bold) {
    if (maxW <= 4) return std::string();
    if (textWidth(text, px, bold) <= maxW) return text;
    std::string out = text;
    while (!out.empty()) {
        while (!out.empty() && ((unsigned char)out.back() & 0xC0) == 0x80) out.pop_back();
        if (!out.empty()) out.pop_back();
        std::string cand = out + "…";
        if (textWidth(cand, px, bold) <= maxW) return cand;
    }
    return std::string();
}

void Painter::text(const std::string& text, int x, int y, int px, uint32_t color, bool bold) {
    if (!font_ || !shaper_) return;
    int baseline = y + font_->ascent(px, bold ? Font::ArabicBold : Font::ArabicRegular);
    float width = 0;
    std::vector<PlacedGlyph> glyphs = shaper_->shape(text, px, bold, &width);
    for (const auto& g : glyphs)
        drawGlyph(g.face, g.glyph, x + (int)std::lround(g.x), baseline + (int)std::lround(g.y), px, color);
}

void Painter::textRight(const std::string& s, int rightX, int y, int px, uint32_t color, bool bold) {
    text(s, rightX - textWidth(s, px, bold), y, px, color, bold);
}

void Painter::textCentered(const std::string& s, int centerX, int y, int px, uint32_t color, bool bold) {
    text(s, centerX - textWidth(s, px, bold) / 2, y, px, color, bold);
}

} // namespace goby
