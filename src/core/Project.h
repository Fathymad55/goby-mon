// Project files: the whole timeline in a small tab-separated text file, so a
// saved project stays readable and diffable, and loading it never needs a
// parser library.
#pragma once

#include "core/Model.h"

#include <string>

namespace goby {

bool saveProject(const TimelineModel& model, const std::string& path, std::string* error);
bool loadProject(const std::string& path, TimelineModel& model, std::string* error);

// Default project location next to the executable.
std::string defaultProjectPath();

} // namespace goby
