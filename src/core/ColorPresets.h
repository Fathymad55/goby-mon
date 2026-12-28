// Camera and look presets for the colour section: one click sets the whole
// grade, and the user tweaks from there. Values live here, not in the UI, so
// the preview, the export and the tests all read the same preset.
#pragma once

#include "core/Model.h"

#include <string>
#include <vector>

namespace goby {

struct ColorPreset {
    std::string id;
    std::string name;       // the label the panel shows
    double exposure = 0.0;
    double contrast = 0.0;
    double saturation = 0.0;
    double temperature = 0.0;
    double tint = 0.0;      // negative green, positive magenta
    double highlights = 0.0;
    double shadows = 0.0;
    double lift = 0.0;
    double gain = 1.0;
    double gamma = 1.0;
};

const std::vector<ColorPreset>& colorPresets();
// Writes the preset's values onto a clip's grade and remembers which preset it
// was, so the panel can offer a way back to it.
void applyColorPreset(Clip& c, int index);
// The preset a clip was last set to, or -1 when it has none.
int colorPresetOf(const Clip& c);

}  // namespace goby
