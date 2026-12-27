p = 'src/ui/App.h'
s = open(p, encoding='utf-8').read()
s = s.replace('#include "core/Model.h"', '#include "core/FadePresets.h"\n#include "core/Model.h"', 1)
s = s.replace('''    void applyDemoM6();''', '''    void applyDemoM6();
    // Puts a library fade pair on the selection.
    void applyFadePreset(const FadePreset& fp);''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---- one list of blend names for the clip and for the group --------------
old = '''    // Blend: the full list, one button each, applied the moment it is chosen.
    {
        p.textRight("الدمج", x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 22;
        static const char* kBlend[17] = {"عادى",   "إضافة", "ضرب",   "شاشة",  "أوفرلاى",
                                         "ضوء ناعم", "ضوء قوى", "دودج", "بيرن", "أغمق",
                                         "أفتح",  "فرق",   "استبعاد", "تدرج", "تشبع",
                                         "لون",   "إضاءة"};
'''
new = '''    // Blend: the full list, one button each, applied the moment it is chosen.
    {
        p.textRight("الدمج", x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 22;
'''
assert old in s
s = s.replace(old, new, 1)
s = s.replace('''            bool on = c->blend == i;
            p.fillRoundRect(bx5 - bw5, ry, bw5, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(kBlend[i], bx5 - bw5 / 2, ry + 4, 10, kText, on);''',
'''            bool on = c->blend == i;
            p.fillRoundRect(bx5 - bw5, ry, bw5, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(kBlendNames[i], bx5 - bw5 / 2, ry + 4, 10, kText, on);''', 1)
s = s.replace('''            int bw5 = p.textWidth(kBlend[i], 10) + 14;''',
'''            int bw5 = p.textWidth(kBlendNames[i], 10) + 14;''', 1)

# file-scope name table, right after the theme colours include block
anchor = '''namespace goby {'''
idx = s.index(anchor) + len(anchor)
s = s[:idx] + '''

// The seventeen mixes, named once: the clip's mix row and the group's mix row
// both read this list, so a mode can never mean two things.
static const char* kBlendNames[17] = {"عادى",   "إضافة", "ضرب",   "شاشة",  "أوفرلاى",
                                      "ضوء ناعم", "ضوء قوى", "دودج", "بيرن", "أغمق",
                                      "أفتح",  "فرق",   "استبعاد", "تدرج", "تشبع",
                                      "لون",   "إضاءة"};
''' + s[idx:]

# ---- the group's own mix, right after the clip's blend row ---------------
old = '''    // Effects between elements: copy the whole stack, paste it over or on top.'''
new = '''    // The group as one element: its opacity and its mix, on top of each clip's
    // own. Three captions grouped then faded to half go to half together.
    if (c->group != 0) {
        const GroupFx* gfx = model_.findFx(c->group);
        double gop = gfx ? gfx->opacity : 1.0;
        int gbl = gfx ? gfx->blend : 0;
        p.textRight("المجموعة " + std::to_string(c->group) + " · " +
                        std::to_string(model_.groupSize(c->group)) + " مقاطع",
                    x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 22;
        drawSlider(p, x, ry, w - 24, "شفافية المجموعة", (int)NumParam::GroupOpacity, true);
        ry += 28;
        int gx = x + w - 14;
        int usedG = 0;
        for (int i = 0; i < 17; ++i) {
            int bw = p.textWidth(kBlendNames[i], 10) + 14;
            if (usedG && gx - bw < x + 10) {
                gx = x + w - 14;
                ry += 24;
                usedG = 0;
            }
            bool on = gbl == i;
            p.fillRoundRect(gx - bw, ry, bw, 21, 4, on ? rgb(0x5f, 0x4a, 0x86) : kPanelAlt);
            p.textCentered(kBlendNames[i], gx - bw / 2, ry + 4, 10, kText, on);
            addHot(gx - bw, ry, bw, 21, ActGroupBlendFirst + i, true);
            gx -= bw + 4;
            ++usedG;
        }
        ry += 30;
        (void)gop;
    }

''' + old
assert old in s
s = s.replace(old, new, 1)

# ---- the fade shelf in the audio block -----------------------------------
old = '''        int bw3 = 78;
        p.fillRoundRect(x + w - 14 - bw3, ry, bw3, 26, 6, c->normalize ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);'''
new = '''        // The fade shelf: the presets filed under this clip's kind, then the
        // chip that saves the current pair for next time.
        {
            bool audioShelf = c->kind == TrackKind::Audio || c->type == ClipType::Audio;
            p.textRight(audioShelf ? "انتقالات الصوت" : "انتقالات الصورة", x + w - 14, ry, 11,
                        kTextDim, true);
            ry += 22;
            int chipX = x + w - 14;
            int shown = 0;
            for (int i = 0; i < (int)fadePresets_.size() && shown < 10; ++i) {
                const FadePreset& fp = fadePresets_[i];
                if (fp.audio != audioShelf) continue;
                int cw = p.textWidth(fp.name, 10, true) + 18;
                if (chipX - cw < x + 10) {
                    chipX = x + w - 14;
                    ry += 26;
                }
                bool on = std::fabs(c->fadeIn - fp.in) < 0.001 &&
                          std::fabs(c->fadeOut - fp.out) < 0.001 && c->fadeInCurve == fp.curve;
                p.fillRoundRect(chipX - cw, ry, cw, 22, 5, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
                p.textCentered(fp.name, chipX - cw / 2, ry + 4, 10, kText, on);
                addHot(chipX - cw, ry, cw, 22, ActFadeLibFirst + i, true);
                chipX -= cw + 5;
                ++shown;
            }
            if (chipX - 88 < x + 10) {
                chipX = x + w - 14;
                ry += 26;
            }
            p.fillRoundRect(chipX - 88, ry, 88, 22, 5, rgb(0x2c, 0x4a, 0x38));
            p.textCentered("حفظ بالمكتبة", chipX - 44, ry + 4, 10, rgb(0xa8, 0xe6, 0xc2), true);
            addHot(chipX - 88, ry, 88, 22, ActFadeLibSave, true);
            ry += 30;
        }

''' + old
assert old in s
s = s.replace(old, new, 1)

# ---- params ---------------------------------------------------------------
old = '''        case (int)NumParam::FadeOut: *value = c->fadeOut; *lo = 0; *hi = 10; *step = 0.05; return true;'''
new = old + '''
        case (int)NumParam::GroupOpacity: {
            const GroupFx* fx = c->group != 0 ? model_.findFx(c->group) : nullptr;
            *value = fx ? fx->opacity : 1.0;
            *lo = 0; *hi = 1; *step = 0.01;
            return true;
        }'''
assert old in s
s = s.replace(old, new, 1)
old = '''        case (int)NumParam::FadeOut: c->fadeOut = std::max(0.0, v); break;'''
new = old + '''
        case (int)NumParam::GroupOpacity:
            if (c->group != 0) model_.fxFor(c->group).opacity = std::max(0.0, std::min(1.0, v));
            break;'''
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
