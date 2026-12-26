#include "platform/Paths.h"

#include <unistd.h>

#include <cstdlib>
#include <vector>

namespace goby {

std::string executableDir() {
    char buf[4096];
    ssize_t n = readlink("/proc/self/exe", buf, sizeof buf - 1);
    if (n <= 0) return "./";
    buf[n] = '\0';
    std::string path(buf);
    size_t slash = path.find_last_of('/');
    if (slash == std::string::npos) return "./";
    return path.substr(0, slash + 1);
}

std::string findAsset(const std::string& rel) {
    std::vector<std::string> candidates = {executableDir() + rel};
    if (const char* root = std::getenv("GOBY_ROOT")) candidates.push_back(std::string(root) + "/" + rel);
    candidates.push_back("/usr/share/fonts/truetype/dejavu/" + rel);
    for (const auto& c : candidates)
        if (access(c.c_str(), R_OK) == 0) return c;
    return std::string();
}

} // namespace goby
