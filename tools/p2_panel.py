c='src/ui/App.cpp'
s=open(c).read()

# 1. The panel, drawn over everything else.
old="""    if (settingsOpen_) drawSettingsDialog(p, L);"""
assert s.count(old)==1
s=s.replace(old, """    if (settingsOpen_) drawSettingsDialog(p, L);
    if (presetOpen_) drawPresetPanel(p, L);""",1)

# 2. The panel itself, the loader and the apply, just before drawInspector.
anchor="void App::drawInspector(Painter& p, const Layout& L) {"
assert s.count(anchor)==1
panel = '''// The preset library: one panel, a row of groups, a search box and the presets
// themselves. The presets are read from a data file, so the list can grow
// without a build.
void App::ensurePresets() {
    if (presetsLoaded_) return;
    presetsLoaded_ = true;
    std::string err;
    if (!loadPresets("presets/presets.txt", presets_, &err))
        loadPresets(executableDir() + "presets/presets.txt", presets_, &err);
}

void App::applyPreset(const Preset& preset) {
    pushUndo();
    if (preset.group == "light") {
        if (model_.lights.empty()) model_.lights.push_back(LightSource{});
        applyLightPreset(preset, model_.lights[0]);
    } else if (preset.group == "colour") {
        if (Clip* c = selectedClip()) {
            if (preset.has("brightness")) c->grade.exposure = preset.get("brightness", 0.0) / 50.0;
            if (preset.has("contrast")) c->grade.contrast = preset.get("contrast", 0.0) / 50.0;
            if (preset.has("saturation")) c->grade.saturation = preset.get("saturation", 0.0) / 100.0;
            if (preset.has("temperature")) c->grade.temperature = preset.get("temperature", 0.0) / 100.0;
        }
    } else if (preset.group == "transition" || preset.group == "in" || preset.group == "out") {
        if (Clip* c = selectedClip()) {
            c->transitionDuration = std::max(0.1, preset.get("duration", 0.5));
            c->fadeIn = preset.get("duration", 0.5) * 0.5;
            c->fadeOut = preset.get("duration", 0.5) * 0.5;
        }
    } else if (preset.group == "camera") {
        if (Clip* c = selectedClip()) {
            c->scale = std::max(0.05, preset.get("zoom", 1.0));
        }
    } else if (preset.group == "audio") {
        if (Clip* c = selectedClip()) {
            c->audioGain = std::max(0.0, std::min(2.0, 1.0 + preset.get("gain", 0.0) / 12.0));
            c->gate = std::max(0.0, std::min(1.0, preset.get("gate", 0.0)));
            c->comp = std::max(0.0, std::min(1.0, preset.get("comp", 0.0)));
        }
    } else if (preset.group == "text") {
        if (Clip* c = selectedClip()) {
            c->text.sizePx = (int)std::lround(preset.get("size", c->text.sizePx));
            c->text.bold = preset.get("bold", 0.0) > 0.5;
            c->text.align = (int)std::lround(preset.get("align", 1.0));
        }
    }
    dirty_ = true;
}

void App::drawPresetPanel(Painter& p, const Layout& L) {
    ensurePresets();
    static const char* groups[8] = {"light", "colour", "transition", "in",
                                    "out",   "camera", "audio",      "text"};
    static const char* labels[8] = {"\\u0625\\u0636\\u0627\\u0621\\u0629", "\\u0623\\u0644\\u0648\\u0627\\u0646",
                                    "\\u0627\\u0646\\u062a\\u0642\\u0627\\u0644\\u0627\\u062a", "\\u062f\\u062e\\u0648\\u0644",
                                    "\\u062e\\u0631\\u0648\\u062c", "\\u0643\\u0627\\u0645\\u064a\\u0631\\u0627",
                                    "\\u0635\\u0648\\u062a", "\\u0646\\u0635"};
    int pw = std::min(760, width_ - 80);
    int ph = std::min(520, height_ - 120);
    int px = (width_ - pw) / 2, py = (height_ - ph) / 2;
    p.clearClip();
    p.fillRect(0, 0, width_, height_, rgb(0x06, 0x07, 0x09));
    p.fillRect(px, py, pw, ph, kPanel);
    p.strokeRect(px, py, pw, ph, kBorder);
    p.textRight("\\u0627\\u0644\\u0628\\u0631\\u064a\\u0633\\u062a\\u0627\\u062a", px + pw - 16, py + 12, 14,
                kText, true);
    // The search box: what is typed filters the list as it is typed.
    int sy = py + 40;
    p.fillRect(px + 16, sy, pw - 32, 28, kPanelAlt);
    p.textRight(presetQuery_.empty() ? "\\u0627\\u0643\\u062a\\u0628 \\u0644\\u0644\\u0628\\u062d\\u062b"
                                     : presetQuery_,
                px + pw - 26, sy + 6, 12, presetQuery_.empty() ? kTextDim : kText);
    // The groups.
    int ty = sy + 36, tx = px + pw - 16;
    for (int i = 0; i < 8; ++i) {
        int bw = p.textWidth(labels[i], 11, true) + 20;
        if (tx - bw < px + 12) break;
        bool on = presetTab_ == i;
        p.fillRoundRect(tx - bw, ty, bw, 24, 6, on ? kAccent : kPanelAlt);
        p.textCentered(labels[i], tx - bw / 2, ty + 4, 11, on ? rgb(0x0d, 0x10, 0x14) : kText, true);
        addHot(tx - bw, ty, bw, 24, ActPresetTabFirst + i, true);
        tx -= bw + 6;
    }
    // The list.
    std::vector<Preset> rows = presetsInGroup(presets_, groups[presetTab_], presetQuery_);
    int ry = ty + 34;
    int shown = 0;
    for (const auto& preset : rows) {
        if (shown >= 12 || ry + 30 > py + ph - 12) break;
        bool hot = mouseX_ >= px + 16 && mouseX_ < px + pw - 16 && mouseY_ >= ry &&
                   mouseY_ < ry + 28;
        p.fillRect(px + 16, ry, pw - 32, 28, hot ? rgb(0x2c, 0x31, 0x37) : kPanelAlt);
        p.textRight(preset.name, px + pw - 26, ry + 6, 12, kText);
        addHot(px + 16, ry, pw - 32, 28, ActPresetApplyFirst + shown, true);
        ry += 30;
        ++shown;
    }
    if (rows.empty())
        p.textRight("\\u0645\\u0641\\u064a\\u0634 \\u0628\\u0631\\u064a\\u0633\\u062a \\u0628\\u0627\\u0644\\u0627\\u0633\\u0645 \\u062f\\u0647",
                    px + pw - 26, ry + 6, 12, kTextDim);
    // Remember which preset each visible row is, for the click.
    presetRows_ = rows;
    p.textRight("Esc \\u0644\\u0644\\u0625\\u063a\\u0644\\u0627\\u0642", px + pw - 16, py + ph - 22, 11,
                kTextDim);
}

'''
s=s.replace(anchor, panel+anchor,1)
open(c,'w').write(s)
print('cpp panel ok')
