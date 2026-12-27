// A library of fade pairs: a name, a category (sound or picture), and the in
// and out the clip gets. The four quick fades are still there; this is the
// shelf they sit on, and the user's own saved pairs sit beside them.
#pragma once

#include "core/Model.h"

#include <string>
#include <vector>

namespace goby {

struct FadePreset {
    std::string name;
    bool audio = false;      // the shelf it is filed under
    double in = 0.0;         // seconds
    double out = 0.0;        // seconds
    FadeCurve curve = FadeCurve::Linear;
};

// Four on each shelf, so a new project has something to try.
std::vector<FadePreset> defaultFadePresets();

std::string defaultFadePresetsPath();

// Reads the saved library. A missing file leaves `out` as it was and returns
// false, which is how a first run keeps the defaults.
bool loadFadePresets(const std::string& path, std::vector<FadePreset>& out);
bool saveFadePresets(const std::string& path, const std::vector<FadePreset>& list);

// Puts the pair on the clip, with both ends clamped to half the clip so a
// preset can never fade past the middle.
void applyFadeTo(Clip& c, const FadePreset& fp);

// Tabs and newlines would break the file, so a name is flattened before it is
// written.
std::string fadePresetSafeName(const std::string& name);

} // namespace goby
