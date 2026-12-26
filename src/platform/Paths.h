// Where the program and the files it ships with live. Keeps absolute sandbox
// paths out of the app: everything is resolved next to the executable first.
#pragma once

#include <string>

namespace goby {

// Directory of the running executable, with a trailing separator.
std::string executableDir();

// Looks for rel next to the executable, then in a few standard places.
// Returns an empty string when nothing is found.
std::string findAsset(const std::string& rel);

} // namespace goby
