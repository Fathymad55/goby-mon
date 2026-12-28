// Presets as data, not code: a plain text file next to the program lists them,
// so more can be added without a build. One line per preset:
//   group <TAB> name <TAB> key=value;key=value;...
// The groups are: transition, in, out, camera, colour, light, audio, text.
#pragma once

#include "core/Model.h"

#include <string>
#include <utility>
#include <vector>

namespace goby {

struct Preset {
    std::string group;
    std::string name;
    std::vector<std::pair<std::string, double>> values;

    bool has(const std::string& key) const;
    double get(const std::string& key, double fallback) const;
};

// Reads the file. A missing file is an empty list, not a crash: the editor
// still runs, it just has no presets to offer.
bool loadPresets(const std::string& path, std::vector<Preset>& out, std::string* error);

// The presets of one group whose name matches the search text (empty = all).
std::vector<Preset> presetsInGroup(const std::vector<Preset>& all, const std::string& group,
                                   const std::string& query);

// Writes a light preset onto a light. Only the values the preset names change,
// so a preset can set a colour and leave the position where the user put it.
void applyLightPreset(const Preset& p, LightSource& L);

} // namespace goby
