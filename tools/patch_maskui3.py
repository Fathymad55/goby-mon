p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

old = '''    // Audio controls for this clip.'''
new = '''    // The mask: a shape, its feather, its presets, and the key that starts its
    // motion. One mask per clip, drawn by the same function the preview uses.
    {
        p.textRight("الماسك", x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 22;
        static const char* kShapes[4] = {"بدون", "مستطيل", "بيضاوى", "بوليجون"};
        int sx = x + w - 14;
        for (int i = 0; i < 4; ++i) {
            int bw = p.textWidth(kShapes[i], 10, true) + 14;
            if (sx - bw < x + 10) {
                sx = x + w - 14;
                ry += 24;
            }
            bool on = (int)c->mask.shape == i;
            p.fillRoundRect(sx - bw, ry, bw, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(kShapes[i], sx - bw / 2, ry + 4, 10, kText, on);
            addHot(sx - bw, ry, bw, 21, ActMaskShapeFirst + i, true);
            sx -= bw + 4;
        }
        ry += 26;
        if (c->mask.active()) {
            drawSlider(p, x, ry, w - 24, "نعومة الحافة", (int)NumParam::MaskFeather, true);
            ry += 28;
            drawSlider(p, x, ry, w - 24, "قوة الماسك", (int)NumParam::MaskOpacity, true);
            ry += 28;
            static const char* kMaskPre[4] = {"بورتريه", "سينمائى", "دائرة", "شريط"};
            int px3 = x + w - 14;
            for (int i = 0; i < 4; ++i) {
                int bw = p.textWidth(kMaskPre[i], 10, true) + 14;
                if (px3 - bw < x + 10) {
                    px3 = x + w - 14;
                    ry += 24;
                }
                p.fillRoundRect(px3 - bw, ry, bw, 21, 4, kPanelAlt);
                p.textCentered(kMaskPre[i], px3 - bw / 2, ry + 4, 10, kText, true);
                addHot(px3 - bw, ry, bw, 21, ActMaskPresetFirst + i, true);
                px3 -= bw + 4;
            }
            ry += 26;
            struct MBtn {
                const char* label;
                int action;
                bool on;
            };
            MBtn mb[3] = {{"عكس", ActMaskInvert, c->mask.invert},
                          {"مفتاح هنا", ActMaskKey, false},
                          {"مسح الحركة", ActMaskClearKeys, false}};
            int bx7 = x + w - 14;
            for (auto& b : mb) {
                int bw = p.textWidth(b.label, 10, true) + 14;
                if (bx7 - bw < x + 10) {
                    bx7 = x + w - 14;
                    ry += 24;
                }
                p.fillRoundRect(bx7 - bw, ry, bw, 21, 4, b.on ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
                p.textCentered(b.label, bx7 - bw / 2, ry + 4, 10, kText, b.on);
                addHot(bx7 - bw, ry, bw, 21, b.action, true);
                bx7 -= bw + 4;
            }
            ry += 26;
            if (!c->mask.keys.empty()) {
                p.textRight(std::to_string((int)c->mask.keys.size()) + " مفتاح حركة", x + w - 14,
                            ry, 10, kTextDim, true);
                ry += 20;
            }
        }
        ry += 8;
    }

    // Audio controls for this clip.'''
assert old in s
s = s.replace(old, new, 1)

old = '''        case (int)NumParam::GroupOpacity: {'''
new = '''        case (int)NumParam::MaskFeather: *value = c->mask.feather; *lo = 0; *hi = 0.3; *step = 0.005; return true;
        case (int)NumParam::MaskOpacity: *value = c->mask.opacity; *lo = 0; *hi = 1; *step = 0.01; return true;
        case (int)NumParam::GroupOpacity: {'''
assert old in s
s = s.replace(old, new, 1)

old = '''        case (int)NumParam::GroupOpacity:
            if (c->group != 0) model_.fxFor(c->group).opacity = std::max(0.0, std::min(1.0, v));
            break;'''
new = old + '''
        case (int)NumParam::MaskFeather: c->mask.feather = std::max(0.0, std::min(0.3, v)); break;
        case (int)NumParam::MaskOpacity: c->mask.opacity = std::max(0.0, std::min(1.0, v)); break;'''
assert old in s
s = s.replace(old, new, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
