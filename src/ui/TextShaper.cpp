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

std::vector<PlacedGlyph> TextShaper::shape(const std::string& utf8, int px, bool bold, float* width) {
    std::vector<PlacedGlyph> out;
    if (width) *width = 0;
    if (!font_ || utf8.empty()) return out;

    std::u32string logical = utf8ToU32(utf8);
    if (logical.empty()) return out;

    // 1. Paragraph direction. FriBidi decides it from the bidi types; Arabic
    //    content always resolves RTL, which is the case every UI string here
    //    is in.
    std::vector<FriBidiCharType> types(logical.size());
    std::vector<FriBidiLevel> levels(logical.size());
    FriBidiParType base = FRIBIDI_PAR_ON;
    fribidi_get_bidi_types(reinterpret_cast<const FriBidiChar*>(logical.data()),
                           (FriBidiStrIndex)logical.size(), types.data());
    fribidi_get_par_embedding_levels(types.data(), (FriBidiStrIndex)logical.size(), &base,
                                     levels.data());
    bool paragraphRtl = FRIBIDI_IS_RTL(base) || isRtlText(utf8);

    // 2. Split into runs by script. Arabic runs are shaped and laid out right to
    //    left; Latin and digits keep their own order inside an Arabic line.
    struct Run { size_t start, len; bool arabic; };
    std::vector<Run> runs;
    for (size_t i = 0; i < logical.size();) {
        size_t j = i + 1;
        bool ar = isArabic(logical[i]);
        while (j < logical.size() && isArabic(logical[j]) == ar) ++j;
        runs.push_back(Run{i, j - i, ar});
        i = j;
    }

    // 3. Shape each run in logical order with HarfBuzz.
    struct ShapedRun { std::vector<PlacedGlyph> glyphs; bool rtl; };
    std::vector<ShapedRun> shaped;
    shaped.reserve(runs.size());

    for (const Run& run : runs) {
        int slot = run.arabic ? (bold ? Font::ArabicBold : Font::ArabicRegular)
                              : (bold ? Font::LatinBold : Font::LatinRegular);
        void* faceHandle = font_->face(slot);
        if (!faceHandle) continue;
        // hb-ft reads advances from the face's current size, so set it first.
        FT_Face ftFace = (FT_Face)faceHandle;
        FT_Set_Pixel_Sizes(ftFace, 0, (FT_UInt)px);
        FT_Select_Charmap(ftFace, FT_ENCODING_UNICODE);
        hb_font_t* hbfont = hb_ft_font_create_referenced(ftFace);
        if (!hbfont) continue;

        bool rtl = run.arabic;
        hb_buffer_t* buf = hb_buffer_create();
        hb_buffer_set_direction(buf, rtl ? HB_DIRECTION_RTL : HB_DIRECTION_LTR);
        hb_buffer_set_script(buf, run.arabic ? HB_SCRIPT_ARABIC : HB_SCRIPT_LATIN);
        hb_buffer_set_language(buf, hb_language_from_string(run.arabic ? "ar" : "en", -1));
        hb_buffer_add_utf32(buf, reinterpret_cast<const uint32_t*>(logical.data() + run.start),
                            (int)run.len, 0, (int)run.len);
        hb_shape(hbfont, buf, nullptr, 0);

        unsigned int count = 0;
        hb_glyph_info_t* info = hb_buffer_get_glyph_infos(buf, &count);
        hb_glyph_position_t* pos = hb_buffer_get_glyph_positions(buf, &count);

        ShapedRun sr;
        sr.rtl = rtl;
        for (unsigned int i = 0; i < count; ++i) {
            PlacedGlyph g;
            g.face = slot;
            g.glyph = info[i].codepoint;
            g.x = (float)pos[i].x_offset / 64.0f;
            g.y = (float)-pos[i].y_offset / 64.0f;
            g.advance = (float)pos[i].x_advance / 64.0f;
            sr.glyphs.push_back(g);
        }
        shaped.push_back(std::move(sr));
        hb_buffer_destroy(buf);
        hb_font_destroy(hbfont);
    }

    // 4. Visual order: for an RTL paragraph the runs are placed right to left,
    //    which is left-to-right reading of the reversed run list. HarfBuzz has
    //    already ordered the glyphs inside each run.
    if (paragraphRtl) std::reverse(shaped.begin(), shaped.end());

    float pen = 0;
    for (auto& run : shaped) {
        for (auto& g : run.glyphs) {
            PlacedGlyph p = g;
            p.x += pen;
            pen += g.advance;
            out.push_back(p);
        }
    }
    if (width) *width = pen;
    return out;
}

} // namespace goby
