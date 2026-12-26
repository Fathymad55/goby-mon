#include "ui/Painter.h"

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
        double syf = (double)y * sh / th;
        int sy = std::min(sh - 1, (int)syf);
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

struct Font::Face {
    FT_Face face = nullptr;
};

bool Font::load(const std::string& regularPath, const std::string& boldPath) {
    static FT_Library lib = nullptr;
    if (!lib && FT_Init_FreeType(&lib) != 0) return false;
    const std::string paths[2] = {regularPath, boldPath};
    for (int i = 0; i < 2; ++i) {
        auto* f = new Face();
        if (FT_New_Face(lib, paths[i].c_str(), 0, &f->face) != 0) {
            delete f;
            if (i == 0) return false;
            faces_[1] = faces_[0];
            continue;
        }
        faces_[i] = f;
    }
    if (!faces_[1]) faces_[1] = faces_[0];
    return true;
}

const Font::Glyph* Font::glyph(char32_t c, int px, bool bold) {
    uint64_t key = ((uint64_t)px << 20) ^ ((uint64_t)c << 1) ^ (bold ? 1u : 0u);
    auto it = cache_.find(key);
    if (it != cache_.end()) return &it->second;

    Face* f = faces_[bold ? 1 : 0];
    if (!f || !f->face) return nullptr;
    FT_Set_Pixel_Sizes(f->face, 0, px);
    if (FT_Load_Char(f->face, c, FT_LOAD_RENDER) != 0) return nullptr;
    FT_GlyphSlot g = f->face->glyph;

    Glyph out;
    out.w = g->bitmap.width;
    out.h = g->bitmap.rows;
    out.bearingX = g->bitmap_left;
    out.bearingY = g->bitmap_top;
    out.advance = g->advance.x >> 6;
    out.bitmap.assign(g->bitmap.buffer, g->bitmap.buffer + out.w * out.h);
    auto res = cache_.emplace(key, std::move(out));
    return &res.first->second;
}

int Font::lineHeight(int px, bool bold) {
    Face* f = faces_[bold ? 1 : 0];
    if (!f || !f->face) return px + 4;
    FT_Set_Pixel_Sizes(f->face, 0, px);
    return (int)(f->face->size->metrics.height >> 6);
}

int Font::ascent(int px, bool bold) {
    Face* f = faces_[bold ? 1 : 0];
    if (!f || !f->face) return px;
    FT_Set_Pixel_Sizes(f->face, 0, px);
    return (int)(f->face->size->metrics.ascender >> 6);
}

// Decodes one UTF-8 code point and advances i past it.
static char32_t nextCodePoint(const std::string& s, size_t& i) {
    unsigned char c = (unsigned char)s[i];
    if (c < 0x80) { ++i; return c; }
    int extra = (c >> 5) == 0x6 ? 1 : (c >> 4) == 0xe ? 2 : (c >> 3) == 0x1e ? 3 : 0;
    if (extra == 0 || i + extra >= s.size()) { ++i; return c; }
    char32_t cp = c & (0x3f >> extra);
    for (int k = 1; k <= extra; ++k) cp = (cp << 6) | ((unsigned char)s[i + k] & 0x3f);
    i += extra + 1;
    return cp;
}

int Painter::textWidth(const std::string& text, int px, bool bold) const {
    if (!font_) return (int)text.size() * px / 2;
    int w = 0;
    for (size_t i = 0; i < text.size();) {
        char32_t cp = nextCodePoint(text, i);
        const Font::Glyph* g = const_cast<Font*>(font_)->glyph(cp, px, bold);
        w += g ? g->advance : px / 2;
    }
    return w;
}

void Painter::text(const std::string& text, int x, int y, int px, uint32_t color, bool bold) {
    if (!font_) return;
    int baseline = y + font_->ascent(px, bold);
    int penX = x;
    for (size_t ci = 0; ci < text.size();) {
        char32_t cp = nextCodePoint(text, ci);
        const Font::Glyph* g = font_->glyph(cp, px, bold);
        if (!g) { penX += px / 2; continue; }
        for (int gy = 0; gy < g->h; ++gy) {
            int py = baseline - g->bearingY + gy;
            if (py < 0 || py >= h_) continue;
            uint32_t* row = buf_ + (size_t)py * w_;
            for (int gx = 0; gx < g->w; ++gx) {
                int pxx = penX + g->bearingX + gx;
                if (pxx < 0 || pxx >= w_) continue;
                int a = g->bitmap[(size_t)gy * g->w + gx];
                if (!a) continue;
                row[pxx] = blend(row[pxx], color, a);
            }
        }
        penX += g->advance;
    }
}

} // namespace goby
