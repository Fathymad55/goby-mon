#include "core/ColorPresets.h"

namespace goby {

const std::vector<ColorPreset>& colorPresets() {
    static const std::vector<ColorPreset> presets = {
        {"neutral", "محايد", 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 1.0},
        // A warm film look: gentle contrast, lifted shadows, held highlights.
        {"cinema-warm", "سينمائي دافئ", 0.0, 0.12, 0.05, 0.25, 0.05, -0.10, 0.10, 0.0, 1.0, 1.0},
        // A clean cool look for daylight footage.
        {"clean-cool", "بارد نظيف", 0.0, 0.08, -0.05, -0.22, -0.02, 0.05, 0.0, 0.0, 1.0, 1.0},
        // Flat, for footage that will be graded further or matched to a LUT.
        {"flat-log", "فلات (لوج)", 0.0, -0.35, -0.25, 0.0, 0.0, -0.15, 0.18, 0.06, 0.96, 1.0},
        // A punchy look for social video.
        {"vivid", "حيوي", 0.05, 0.15, 0.30, 0.05, 0.0, 0.08, 0.0, 0.0, 1.02, 1.0},
        // What a phone already does to a clip, for matching phone footage.
        {"phone", "كاميرا هاتف", 0.05, 0.18, 0.12, 0.10, 0.02, -0.08, 0.05, 0.0, 1.0, 1.0},
    };
    return presets;
}

void applyColorPreset(Clip& c, int index) {
    const auto& presets = colorPresets();
    if (index < 0 || index >= (int)presets.size()) return;
    const ColorPreset& p = presets[(size_t)index];
    c.grade.exposure = p.exposure;
    c.grade.contrast = p.contrast;
    c.grade.saturation = p.saturation;
    c.grade.temperature = p.temperature;
    c.grade.tint = p.tint;
    c.grade.highlights = p.highlights;
    c.grade.shadows = p.shadows;
    c.grade.lift = p.lift;
    c.grade.gain = p.gain;
    c.grade.gamma = p.gamma;
    c.colorPreset = index;
}

int colorPresetOf(const Clip& c) { return c.colorPreset; }

}  // namespace goby
