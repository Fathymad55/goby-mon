p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# --- the inspector: sound, fades, blend, the strips and the clipboard -----
anchor = '''    // Animation: keyframes, behaviours, speed and freeze.'''
assert anchor in s

block = r'''    // Sound: the pan, the two fades and their shape, on one clip.
    {
        p.textRight("الصوت والبان", x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 24;
        drawSlider(p, x, ry, w - 24, "بان (شمال - يمين)", (int)NumParam::Pan, true);
        int panPct = (int)std::lround(c->pan * 100.0);
        std::string panLabel = panPct == 0 ? "وسط C" : (panPct < 0 ? "شمال L " : "يمين R ") +
                                                                  std::to_string(std::abs(panPct));
        p.text(panLabel, x + 16, ry + 2, 11, kText);
        ry += 26;
        drawSlider(p, x, ry, w - 24, "تلاشى الدخول (ث)", (int)NumParam::FadeIn, true);
        ry += 26;
        drawSlider(p, x, ry, w - 24, "تلاشى الخروج (ث)", (int)NumParam::FadeOut, true);
        ry += 26;
        // The shape of each fade, and four presets that set both ends at once.
        static const char* kCurveNames[4] = {"خط", "بداية هادية", "نهاية هادية", "S"};
        int bx4 = x + w - 14;
        int bw4 = 76;
        p.fillRoundRect(bx4 - bw4, ry - 2, bw4, 22, 5, kPanelAlt);
        p.textCentered(std::string("دخول: ") + kCurveNames[(int)c->fadeInCurve], bx4 - bw4 / 2, ry + 3,
                       10, kText);
        addHot(bx4 - bw4, ry - 2, bw4, 22, ActFadeCurveIn, true);
        bx4 -= bw4 + 6;
        p.fillRoundRect(bx4 - bw4, ry - 2, bw4, 22, 5, kPanelAlt);
        p.textCentered(std::string("خروج: ") + kCurveNames[(int)c->fadeOutCurve], bx4 - bw4 / 2,
                       ry + 3, 10, kText);
        addHot(bx4 - bw4, ry - 2, bw4, 22, ActFadeCurveOut, true);
        ry += 28;
        struct Preset { const char* label; int action; };
        Preset presets[4] = {{"قصير", ActFadePresetShort}, {"متوسط", ActFadePresetMedium},
                             {"طويل", ActFadePresetLong}, {"ناعم", ActFadePresetSoft}};
        int px4 = x + w - 14;
        for (const auto& pr : presets) {
            int pw4 = p.textWidth(pr.label, 10) + 16;
            p.fillRoundRect(px4 - pw4, ry - 2, pw4, 22, 5, kPanelAlt);
            p.textCentered(pr.label, px4 - pw4 / 2, ry + 3, 10, kText);
            addHot(px4 - pw4, ry - 2, pw4, 22, pr.action, true);
            px4 -= pw4 + 5;
        }
        ry += 28;
        // Which strips are shown, each on its own.
        int sx4 = x + w - 14;
        struct Strip { const char* label; int action; bool on; };
        Strip strips[3] = {{"فوليوم", ActStripVolume, showVolStrip_},
                           {"بان", ActStripPan, showPanStrip_},
                           {"سرعة", ActStripSpeed, showSpeedStrip_}};
        for (const auto& st : strips) {
            int sw4 = p.textWidth(st.label, 10) + 16;
            p.fillRoundRect(sx4 - sw4, ry - 2, sw4, 22, 5,
                            st.on ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
            p.textCentered(st.label, sx4 - sw4 / 2, ry + 3, 10,
                           st.on ? rgb(0xa8, 0xe6, 0xc2) : kText);
            addHot(sx4 - sw4, ry - 2, sw4, 22, st.action, true);
            sx4 -= sw4 + 5;
        }
        ry += 28;
    }

    // Blend: the full list, one button each, applied the moment it is chosen.
    {
        p.textRight("الدمج", x + w - 14, ry, 11, kTextDim, true);
        p.hline(x + 14, x + w - 14, ry + 16, rgb(0x25, 0x2b, 0x34));
        ry += 22;
        static const char* kBlend[17] = {"عادى",   "إضافة", "ضرب",   "شاشة",  "أوفرلاى",
                                         "ضوء ناعم", "ضوء قوى", "دودج", "بيرن", "أغمق",
                                         "أفتح",  "فرق",   "استبعاد", "تدرج", "تشبع",
                                         "لون",   "إضاءة"};
        int bx5 = x + w - 14;
        int used5 = 0;
        for (int i = 0; i < 17; ++i) {
            int bw5 = p.textWidth(kBlend[i], 10) + 14;
            if (used5 && bx5 - bw5 < x + 10) {
                bx5 = x + w - 14;
                ry += 24;
                used5 = 0;
            }
            bool on = c->blend == i;
            p.fillRoundRect(bx5 - bw5, ry, bw5, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(kBlend[i], bx5 - bw5 / 2, ry + 4, 10, kText, on);
            addHot(bx5 - bw5, ry, bw5, 21, ActBlendFirst + i, true);
            bx5 -= bw5 + 4;
            ++used5;
        }
        ry += 30;
    }

    // Effects between elements: copy the whole stack, paste it over or on top.
    {
        int bx6 = x + w - 14;
        struct FxBtn { const char* label; int action; bool on; };
        FxBtn fxb[3] = {{"نسخ التأثيرات", ActCopyFx, fxCopied_},
                        {"لزق واستبدل", ActPasteFxReplace, false},
                        {"لزق وأضف", ActPasteFxAdd, false}};
        for (const auto& b : fxb) {
            int bw6 = p.textWidth(b.label, 10) + 16;
            p.fillRoundRect(bx6 - bw6, ry, bw6, 22, 5, b.on ? rgb(0x2c, 0x4a, 0x38) : kPanelAlt);
            p.textCentered(b.label, bx6 - bw6 / 2, ry + 4, 10, kText);
            addHot(bx6 - bw6, ry, bw6, 22, b.action, true);
            bx6 -= bw6 + 5;
        }
        int lw6 = p.textWidth("قفل المقطع", 10) + 16;
        p.fillRoundRect(x + w - 14 - lw6, ry + 26, lw6, 22, 5,
                        c->locked ? rgb(0x5a, 0x3d, 0x3d) : kPanelAlt);
        p.textCentered("قفل المقطع", x + w - 14 - lw6 / 2, ry + 30, 10, kText);
        addHot(x + w - 14 - lw6, ry + 26, lw6, 22, ActClipLock, true);
        ry += 56;
    }

'''
s = s.replace(anchor, block + anchor, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
