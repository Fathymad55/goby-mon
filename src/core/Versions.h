// Project versions: every autosave also leaves a numbered snapshot, so a long
// session can always go back to what it had ten minutes ago. They are ordinary
// project files, so they open with the same loader.
#pragma once

#include "core/Model.h"

#include <string>
#include <utility>
#include <vector>

namespace goby {

// Writes the model as the next numbered version in dir, then drops the oldest
// ones so at most `keep` remain. Returns the version number it wrote, or -1.
int writeVersion(const TimelineModel& model, const std::string& dir, int keep, std::string* error);

// The versions on disk, oldest first: (number, path).
std::vector<std::pair<int, std::string>> listVersions(const std::string& dir);

// Loads the newest version into out. Returns its number, or -1 when there is
// none that loads.
int loadNewestVersion(const std::string& dir, TimelineModel& out, std::string* error);

} // namespace goby
