p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()

# --- 1. replace the four preset tiles with one dropdown -----------------------
old = """        struct Preset { const char* label; int action; };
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
        ry += 28;"""
new = """        // One dropdown instead of four tiles: the value it will apply is in the
        // button, and the list only exists while it is open.
        {
            struct Preset { const char* label; int action; };
            Preset presets[4] = {{"قصير", ActFadePresetShort}, {"متوسط", ActFadePresetMedium},
                                 {"طويل", ActFadePresetLong}, {"ناعم", ActFadePresetSoft}};
            int dw = 120;
            int dx2 = x + w - 14 - dw;
            p.fillRoundRect(dx2, ry - 2, dw, 22, 5,
                            inspDrop_ == 0 ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered("مدة التلاشى ▾", dx2 + dw / 2, ry + 3, 10, kText);
            dropItems_.push_back({0, -1, dx2, ry - 2, dw, 22});
            ry += 26;
            if (inspDrop_ == 0) {
                for (const auto& pr : presets) {
                    p.fillRoundRect(dx2, ry, dw, 21, 4, rgb(0x2a, 0x30, 0x38));
                    p.textCentered(pr.label, dx2 + dw / 2, ry + 4, 10, kText);
                    dropItems_.push_back({0, pr.action, dx2, ry, dw, 21});
                    ry += 23;
                }
                ry += 4;
            }
        }"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# --- 2. replace the three strip tiles with one dropdown ----------------------
old2 = """        struct Strip { const char* label; int action; bool on; };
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
        ry += 28;"""
new2 = """        struct Strip { const char* label; int action; bool on; };
        Strip strips[3] = {{"فوليوم", ActStripVolume, showVolStrip_},
                           {"بان", ActStripPan, showPanStrip_},
                           {"سرعة", ActStripSpeed, showSpeedStrip_}};
        {
            int dw = 120;
            int dx2 = x + w - 14 - dw;
            int onCount = (int)showVolStrip_ + (int)showPanStrip_ + (int)showSpeedStrip_;
            p.fillRoundRect(dx2, ry - 2, dw, 22, 5,
                            inspDrop_ == 1 ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered("شرائط: " + std::to_string(onCount) + " ▾", dx2 + dw / 2, ry + 3, 10,
                           kText);
            dropItems_.push_back({1, -1, dx2, ry - 2, dw, 22});
            ry += 26;
            if (inspDrop_ == 1) {
                for (const auto& st : strips) {
                    p.fillRoundRect(dx2, ry, dw, 21, 4,
                                    st.on ? rgb(0x2c, 0x4a, 0x38) : rgb(0x2a, 0x30, 0x38));
                    p.textCentered((st.on ? "✓ " : "") + std::string(st.label), dx2 + dw / 2,
                                   ry + 4, 10, st.on ? rgb(0xa8, 0xe6, 0xc2) : kText);
                    dropItems_.push_back({1, st.action, dx2, ry, dw, 21});
                    ry += 23;
                }
                ry += 4;
            }
        }
        ry += 4;"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)

# --- 3. replace the 17 blend tiles with one dropdown -------------------------
old3 = """        int bx5 = x + w - 14;
        int used5 = 0;
        for (int i = 0; i < 17; ++i) {
            int bw5 = p.textWidth(kBlendNames[i], 10) + 14;
            if (used5 && bx5 - bw5 < x + 10) {
                bx5 = x + w - 14;
                ry += 24;
                used5 = 0;
            }
            bool on = c->blend == i;
            p.fillRoundRect(bx5 - bw5, ry, bw5, 21, 4, on ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(kBlendNames[i], bx5 - bw5 / 2, ry + 4, 10, kText, on);
            addHot(bx5 - bw5, ry, bw5, 21, ActBlendFirst + i, true);
            bx5 -= bw5 + 4;
            ++used5;
        }
        ry += 30;"""
new3 = """        {
            int dw = 150;
            int dx2 = x + w - 14 - dw;
            int cur = std::max(0, std::min(16, c->blend));
            p.fillRoundRect(dx2, ry, dw, 22, 5,
                            inspDrop_ == 2 ? rgb(0x3d, 0x5f, 0x86) : kPanelAlt);
            p.textCentered(std::string("الدمج: ") + kBlendNames[cur] + " ▾", dx2 + dw / 2,
                           ry + 4, 10, kText);
            dropItems_.push_back({2, -1, dx2, ry, dw, 22});
            ry += 26;
            if (inspDrop_ == 2) {
                for (int i = 0; i < 17; ++i) {
                    bool on = c->blend == i;
                    p.fillRoundRect(dx2, ry, dw, 21, 4,
                                    on ? rgb(0x3d, 0x5f, 0x86) : rgb(0x2a, 0x30, 0x38));
                    p.textCentered(kBlendNames[i], dx2 + dw / 2, ry + 4, 10, kText, on);
                    dropItems_.push_back({2, ActBlendFirst + i, dx2, ry, dw, 21});
                    ry += 22;
                }
                ry += 4;
            }
        }
        ry += 6;"""
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)

# --- 4. clear the list at the start of the inspector draw --------------------
old4 = """void App::drawInspector(Painter& p, const Layout& L) {
    p.setClip(width_ - L.rightW, L.contentTop, L.rightW, L.contentBottom - L.contentTop);"""
new4 = """void App::drawInspector(Painter& p, const Layout& L) {
    p.setClip(width_ - L.rightW, L.contentTop, L.rightW, L.contentBottom - L.contentTop);
    dropItems_.clear();"""
assert s.count(old4) == 1
s = s.replace(old4, new4, 1)

open(p, 'w').write(s)
print('draw ok')
