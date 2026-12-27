#include "ui/TextShaper.h"

#include "ui/Painter.h"

#include <ft2build.h>
#include FT_FREETYPE_H

#include <fribidi/fribidi.h>
#include <harfbuzz/hb-ft.h>
#include <harfbuzz/hb.h>

#include <algorithm>
#include <cstring>

namespace goby {

namespace {

std::u32string utf8ToU32(const std::string& s) {
    std::u32string out;
    for (size_t i = 0; i < s.size();) {
        unsigned char c = (unsigned char)s[i];
        char32_t cp;
        int extra;
        if (c < 0x80) { cp = c; extra = 0; }
        else if ((c >> 5) == 0x6) { cp = c & 0x1f; extra = 1; }
        else if ((c >> 4) == 0xe) { cp = c & 0x0f; extra = 2; }
        else if ((c >> 3) == 0x1e) { cp = c & 0x07; extra = 3; }
        else { ++i; continue; }
        if (i + extra >= s.size()) break;
        for (int k = 1; k <= extra; ++k) cp = (cp << 6) | ((unsigned char)s[i + k] & 0x3f);
        out.push_back(cp);
        i += extra + 1;
    }
    return out;
}

std::string utf32ToUtf8(char32_t c) {
    std::string out;
    if (c < 0x80) {
        out.push_back((char)c);
    } else if (c < 0x800) {
        out.push_back((char)(0xC0 | (c >> 6)));
        out.push_back((char)(0x80 | (c & 0x3F)));
    } else if (c < 0x10000) {
        out.push_back((char)(0xE0 | (c >> 12)));
        out.push_back((char)(0x80 | ((c >> 6) & 0x3F)));
        out.push_back((char)(0x80 | (c & 0x3F)));
    } else {
        out.push_back((char)(0xF0 | (c >> 18)));
        out.push_back((char)(0x80 | ((c >> 12) & 0x3F)));
        out.push_back((char)(0x80 | ((c >> 6) & 0x3F)));
        out.push_back((char)(0x80 | (c & 0x3F)));
    }
    return out;
}

std::string utf32ToUtf8(const std::u32string& s) {
    std::string out;
    for (char32_t c : s) out += utf32ToUtf8(c);
    return out;
}

bool isArabic(char32_t c) {
    return (c >= 0x0600 && c <= 0x06FF) || (c >= 0x0750 && c <= 0x077F) ||
           (c >= 0x08A0 && c <= 0x08FF) || (c >= 0xFB50 && c <= 0xFDFF) ||
           (c >= 0xFE70 && c <= 0xFEFF);
}

} // namespace

bool TextShaper::isRtlText(const std::string& utf8) {
    std::u32string s = utf8ToU32(utf8);
    for (char32_t c : s) {
        if (isArabic(c)) return true;
        if ((c >= U'A' && c <= U'Z') || (c >= U'a' && c <= U'z')) return false;
    }
    return false;
}

namespace {

struct RunPlan {
    size_t start = 0;   // first character in the logical string
    size_t len = 0;
    bool rtl = false;
    bool arabic = false;
};

// The runs of a line in the order they are drawn. The Unicode bidirectional
// algorithm (FriBidi) decides both the order and each run's direction; the
// script only decides which face shapes it. This is the part that used to be
// wrong: the levels were computed and then ignored, so a number after an Arabic
// word landed on the wrong side of it.
std::vector<RunPlan> planRuns(const std::u32string& logical, std::vector<FriBidiLevel>* levelsOut) {
    std::vector<RunPlan> plans;
    size_t n = logical.size();
    if (n == 0) return plans;

    std::vector<FriBidiCharType> types(n);
    std::vector<FriBidiLevel> levels(n);
    FriBidiParType base = FRIBIDI_PAR_ON;
    fribidi_get_bidi_types(reinterpret_cast<const FriBidiChar*>(logical.data()),
                           (FriBidiStrIndex)n, types.data());
    fribidi_get_par_embedding_levels(types.data(), (FriBidiStrIndex)n, &base, levels.data());
    if (levelsOut) *levelsOut = levels;

    // Runs of equal embedding level: neutral characters (spaces, punctuation)
    // already carry the paragraph's level from the algorithm, so they group with
    // the words around them instead of forming a run of their own.
    std::vector<int> runOf(n, 0);
    int runId = 0;
    for (size_t i = 1; i < n; ++i) {
        if (levels[i] != levels[i - 1]) ++runId;
        runOf[i] = runId;
    }

    // The visual order of the characters, from FriBidi itself.
    std::vector<FriBidiStrIndex> visual(n);
    for (size_t i = 0; i < n; ++i) visual[i] = (FriBidiStrIndex)i;
    fribidi_reorder_line(FRIBIDI_FLAGS_DEFAULT, types.data(), (FriBidiStrIndex)n, 0, base,
                         levels.data(), nullptr, visual.data());

    // Neutral characters (spaces, punctuation) belong to the word they sit next
    // to, not to a run of their own: otherwise a space splits an Arabic sentence
    // in two and the words come out in the wrong order.
    auto strongClass = [&](size_t k) -> int {
        if (isArabic(logical[k])) return 1;
        char32_t c = logical[k];
        if ((c >= U'0' && c <= U'9') || (c >= U'A' && c <= U'Z') || (c >= U'a' && c <= U'z'))
            return 0;
        return -1;
    };
    std::vector<int> cls(n, 0);
    for (size_t k = 0; k < n; ++k) cls[k] = strongClass(k);
    for (size_t k = 0; k < n; ++k) {
        if (cls[k] != -1) continue;
        int found = -1;
        for (size_t b = k; b > 0; --b) {
            if (runOf[b - 1] != runOf[k]) break;
            if (cls[b - 1] != -1) { found = cls[b - 1]; break; }
        }
        if (found < 0)
            for (size_t f = k + 1; f < n; ++f) {
                if (runOf[f] != runOf[k]) break;
                if (cls[f] != -1) { found = cls[f]; break; }
            }
        cls[k] = found < 0 ? 0 : found;
    }

    // Walk the visual order and cut each level run into script runs, keeping the
    // order they are drawn in. Inside a right-to-left run the visual order is the
    // reverse of the logical order, which this walk reproduces by construction.
    std::vector<char> taken(n, 0);
    for (size_t v = 0; v < n; ++v) {
        size_t i = (size_t)visual[v];
        if (taken[i]) continue;
        bool rtl = (levels[i] & 1) != 0;
        bool arabic = cls[i] == 1;
        // Extend over the run in its own logical direction.
        size_t lo = i, hi = i;
        auto same = [&](size_t k) {
            return k < n && !taken[k] && runOf[k] == runOf[i] && cls[k] == cls[i];
        };
        if (rtl) {
            while (lo > 0 && same(lo - 1)) --lo;
        } else {
            while (hi + 1 < n && same(hi + 1)) ++hi;
        }
        for (size_t k = lo; k <= hi; ++k) taken[k] = 1;
        RunPlan rp;
        rp.start = lo;
        rp.len = hi - lo + 1;
        rp.rtl = rtl;
        rp.arabic = arabic;
        plans.push_back(rp);
    }
    return plans;
}

} // namespace

namespace {

// A run of one face: the pieces a bidi run is cut into when a character is
// missing from the face that would otherwise draw it. A parenthesis in an Arabic
// run, for instance, comes from the Latin face because the Arabic face has no
// glyph for it, instead of being drawn as an empty box.
struct FacePiece {
    size_t start = 0;
    size_t len = 0;
    int slot = 0;
};

} // namespace

bool TextShaper::faceHas(int slot, char32_t c) {
    if (!font_) return false;
    void* faceHandle = font_->face(slot);
    if (!faceHandle) return false;
    return FT_Get_Char_Index((FT_Face)faceHandle, (FT_ULong)c) != 0;
}

int TextShaper::slotFor(char32_t c, int preferred) {
    if (faceHas(preferred, c)) return preferred;
    int other = (preferred == Font::ArabicRegular || preferred == Font::ArabicBold)
                    ? (preferred == Font::ArabicBold ? Font::LatinBold : Font::LatinRegular)
                    : (preferred == Font::LatinBold ? Font::ArabicBold : Font::ArabicRegular);
    if (faceHas(other, c)) return other;
    return preferred;
}

// Shapes one bidi run into glyphs, left to right, starting at x = 0.
std::vector<PlacedGlyph> TextShaper::shapeRun(const std::u32string& piece, bool rtl, bool arabic,
                                              int px, bool bold, float* width) {
    std::vector<PlacedGlyph> out;
    if (width) *width = 0;
    if (!font_ || piece.empty()) return out;

    int preferred = arabic ? (bold ? Font::ArabicBold : Font::ArabicRegular)
                           : (bold ? Font::LatinBold : Font::LatinRegular);
    std::vector<FacePiece> pieces;
    for (size_t k = 0; k < piece.size(); ++k) {
        int slot = slotFor(piece[k], preferred);
        if (pieces.empty() || pieces.back().slot != slot) {
            FacePiece fp;
            fp.start = k;
            fp.len = 1;
            fp.slot = slot;
            pieces.push_back(fp);
        } else {
            pieces.back().len++;
        }
    }
    // Inside a right-to-left run the pieces are drawn in reverse logical order.
    if (rtl) std::reverse(pieces.begin(), pieces.end());

    float pen = 0.0f;
    for (const FacePiece& fp : pieces) {
        void* faceHandle = font_->face(fp.slot);
        if (!faceHandle) continue;
        FT_Face ftFace = (FT_Face)faceHandle;
        FT_Set_Pixel_Sizes(ftFace, 0, (FT_UInt)px);
        FT_Select_Charmap(ftFace, FT_ENCODING_UNICODE);
        hb_font_t* hbfont = hb_ft_font_create_referenced(ftFace);
        if (!hbfont) continue;

        bool pieceArabic = fp.slot == Font::ArabicRegular || fp.slot == Font::ArabicBold;
        hb_buffer_t* buf = hb_buffer_create();
        hb_buffer_set_direction(buf, rtl ? HB_DIRECTION_RTL : HB_DIRECTION_LTR);
        hb_buffer_set_script(buf, pieceArabic ? HB_SCRIPT_ARABIC : HB_SCRIPT_LATIN);
        hb_buffer_set_language(buf, hb_language_from_string(pieceArabic ? "ar" : "en", -1));
        hb_buffer_add_utf32(buf, reinterpret_cast<const uint32_t*>(piece.data() + fp.start),
                            (int)fp.len, 0, (int)fp.len);
        hb_shape(hbfont, buf, nullptr, 0);

        unsigned int count = 0;
        hb_glyph_info_t* info = hb_buffer_get_glyph_infos(buf, &count);
        hb_glyph_position_t* pos = hb_buffer_get_glyph_positions(buf, &count);
        for (unsigned int i = 0; i < count; ++i) {
            PlacedGlyph g;
            g.face = fp.slot;
            g.glyph = info[i].codepoint;
            g.x = pen + (float)pos[i].x_offset / 64.0f;
            g.y = (float)-pos[i].y_offset / 64.0f;
            g.advance = (float)pos[i].x_advance / 64.0f;
            pen += g.advance;
            out.push_back(g);
        }
        hb_buffer_destroy(buf);
        hb_font_destroy(hbfont);
    }
    if (width) *width = pen;
    return out;
}

std::vector<TextRun> TextShaper::layoutRuns(const std::string& utf8, int px, bool bold) {
    std::vector<TextRun> out;
    if (!font_ || utf8.empty()) return out;
    std::u32string logical = utf8ToU32(utf8);
    std::vector<FriBidiLevel> levels;
    std::vector<RunPlan> plans = planRuns(logical, &levels);
    float pen = 0.0f;
    for (const RunPlan& rp : plans) {
        std::u32string piece = logical.substr(rp.start, rp.len);
        // Mirroring is left to HarfBuzz: it applies the font's own right-to-left
        // mirroring, and doing it here as well swapped the brackets back.
        float w = 0.0f;
        shapeRun(piece, rp.rtl, rp.arabic, px, bold, &w);
        TextRun r;
        r.rtl = rp.rtl;
        r.arabic = rp.arabic;
        r.text = utf32ToUtf8(piece);
        r.x = pen;
        r.width = w;
        pen += w;
        out.push_back(r);
    }
    return out;
}

std::vector<PlacedGlyph> TextShaper::shape(const std::string& utf8, int px, bool bold, float* width) {
    std::vector<PlacedGlyph> out;
    if (width) *width = 0;
    if (!font_ || utf8.empty()) return out;
    std::u32string logical = utf8ToU32(utf8);
    if (logical.empty()) return out;
    std::vector<FriBidiLevel> levels;
    std::vector<RunPlan> plans = planRuns(logical, &levels);

    float pen = 0.0f;
    for (const RunPlan& rp : plans) {
        std::u32string piece = logical.substr(rp.start, rp.len);
        // Mirroring is left to HarfBuzz: it applies the font's own right-to-left
        // mirroring, and doing it here as well swapped the brackets back.
        float w = 0.0f;
        std::vector<PlacedGlyph> glyphs = shapeRun(piece, rp.rtl, rp.arabic, px, bold, &w);
        for (PlacedGlyph g : glyphs) {
            g.x += pen;
            out.push_back(g);
        }
        pen += w;
    }
    if (width) *width = pen;
    return out;
}

} // namespace goby
