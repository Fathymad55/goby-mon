p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# ---------- dialog titles and confirm for the two new modes --------------
s = s.replace('''    } else if (dialogMode_ == DialogMode::SwapMedia) {
        title = "تبديل الميديا مع الحفاظ على الحركة";
        hint = "مسار الملف الجديد — الحركة والقص بيفضلوا زي ما هما";
    }''', '''    } else if (dialogMode_ == DialogMode::SwapMedia) {
        title = "تبديل الميديا مع الحفاظ على الحركة";
        hint = "مسار الملف الجديد — الحركة والقص بيفضلوا زي ما هما";
    } else if (dialogMode_ == DialogMode::Media) {
        title = "استيراد فيديو أو صوت";
        hint = "مسار الملف — بيتحط عند المؤشر وبيدخل المكتبة";
    } else if (dialogMode_ == DialogMode::TextFile) {
        title = "استيراد نص من ملف";
        hint = "ملف .txt — بيتقسم لمقاطع نصية";
    }''', 1)

s = s.replace('''    if (mode == DialogMode::Image && track >= 0 && !value.empty()) {''',
'''    if ((mode == DialogMode::Media || mode == DialogMode::TextFile) && !value.empty()) {
        importPath(value);
    } else if (mode == DialogMode::Image && track >= 0 && !value.empty()) {''', 1)

s = s.replace('''    if (mode == DialogMode::Image || mode == DialogMode::Srt) {''',
'''    if (mode == DialogMode::Image || mode == DialogMode::Srt || mode == DialogMode::Media ||
        mode == DialogMode::TextFile) {''', 1)

# ---------- the media bin -------------------------------------------------
old = '''    if (activeTab_ == 0) {
        row("opening.mp4", "00:08.00", ActNone, false, kAccent);
        row("second.mp4", "00:06.50", ActNone, false, kAccent);
        row("test-image.jpg", "صورة", ActNone, false, kAccent);
    }'''
new = '''    if (activeTab_ == 0) {
        // The bin is the project's own files: what is on the timeline is in the
        // bin, and what is imported but not placed yet stays too.
        refreshMediaBin();
        p.fillRoundRect(12, cy, w - 24, 28, 6, rgb(0x2c, 0x4a, 0x38));
        drawIcon(p, Icon::Plus, 20, cy + 7, 14, rgb(0xa8, 0xe6, 0xc2));
        p.textRight("استيراد فيديو أو صوت", w - 30, cy + 7, 12, rgb(0xa8, 0xe6, 0xc2), true);
        addHot(12, cy, w - 24, 28, ActImportMedia, true);
        cy += 34;

        p.fillRoundRect(12, cy, w - 24, 26, 6,
                        mediaSearchFocus_ ? rgb(0x2e, 0x3a, 0x48) : kPanelAlt);
        p.textRight(mediaQuery_.empty() ? "بحث في المكتبة" : mediaQuery_, w - 22, cy + 6, 11,
                    mediaQuery_.empty() ? kTextOff : kText);
        addHot(12, cy, w - 24, 26, ActBinFocusSearch, true);
        cy += 32;

        binRows_.clear();
        int shown = 0;
        for (int i = 0; i < (int)mediaBin_.size(); ++i) {
            const MediaItem& m = mediaBin_[i];
            if (!mediaQuery_.empty() && m.name.find(mediaQuery_) == std::string::npos) continue;
            int rh = 48;
            if (cy + rh > L.contentBottom) break;
            bool sel = mediaSel_ == i;
            p.fillRoundRect(12, cy, w - 24, rh - 6, 6,
                            sel ? rgb(0x2e, 0x3a, 0x48) : kPanelAlt);
            int tw = 54, th = 30, tx = w - 76, ty = cy + 5;
            p.fillRect(tx, ty, tw, th, rgb(0x12, 0x15, 0x19));
            const std::vector<Thumb>* strip = nullptr;
            for (const auto& tr : model_.tracks) {
                for (const auto& c : tr.clips)
                    if (c.srcPath == m.path && c.type != ClipType::Text) {
                        strip = &thumbStripFor(c);
                        break;
                    }
                if (strip) break;
            }
            if (strip && !strip->empty()) {
                const Thumb& th0 = strip->front();
                p.drawImageFit(th0.px.data(), th0.w, th0.h, tx + 1, ty + 1, tw - 2, th - 2);
            } else {
                Icon ki = m.kind == 1 ? Icon::ItemAudio : m.kind == 2 ? Icon::ItemImage
                        : m.kind == 3 ? Icon::ItemText : Icon::ItemVideo;
                drawIcon(p, ki, tx + tw / 2 - 8, ty + th / 2 - 8, 16, kTextDim);
            }
            p.fillRoundRect(tx + tw - 12, ty + th - 12, 11, 11, 2, goby::itemColor(m.kind));
            p.textRight(m.name, w - 86, cy + 5, 11,
                        m.missing ? rgb(0xe0, 0x9a, 0x9a) : kText, true);
            char hint[64];
            if (m.kind == 3) snprintf(hint, sizeof hint, "نص");
            else if (m.kind == 2) snprintf(hint, sizeof hint, "صورة");
            else snprintf(hint, sizeof hint, "%02d:%05.2f", (int)(m.duration / 60), m.duration - (int)(m.duration / 60) * 60);
            p.textRight(hint, w - 86, cy + 24, 10, kTextDim);
            p.text(std::to_string(m.uses) + "×", 18, cy + 24, 10,
                   m.uses > 0 ? kTextDim : kTextOff);
            if (m.missing) p.fillEllipse(24, cy + 10, 3, 3, rgb(0xe0, 0x9a, 0x9a));
            binRows_.push_back(BinRow{12, cy, w - 24, rh - 6, i});
            cy += rh;
            ++shown;
        }
        if (shown == 0) {
            p.textRight(mediaQuery_.empty() ? "المكتبة فاضية — استورد ملف" : "مفيش نتيجة",
                        w - 22, cy + 6, 11, kTextOff);
            cy += 26;
        }
    }'''
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
