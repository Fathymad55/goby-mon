#include "core/Versions.h"

#include "core/Project.h"

#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <string>

namespace fs = std::filesystem;

namespace goby {
namespace {

std::string versionPath(const std::string& dir, int n) {
    char name[64];
    std::snprintf(name, sizeof name, "version-%05d.goby", n);
    return dir + "/" + name;
}

} // namespace

int writeVersion(const TimelineModel& model, const std::string& dir, int keep, std::string* error) {
    std::error_code ec;
    fs::create_directories(dir, ec);
    auto existing = listVersions(dir);
    int next = existing.empty() ? 1 : existing.back().first + 1;
    std::string path = versionPath(dir, next);
    if (!saveProject(model, path, error)) return -1;
    // Keep the newest `keep` versions and remove the rest: a snapshot folder
    // that grows without end is its own kind of failure.
    if (keep > 0) {
        auto all = listVersions(dir);
        while ((int)all.size() > keep) {
            std::error_code rm;
            fs::remove(all.front().second, rm);
            all.erase(all.begin());
        }
    }
    return next;
}

std::vector<std::pair<int, std::string>> listVersions(const std::string& dir) {
    std::vector<std::pair<int, std::string>> out;
    std::error_code ec;
    if (!fs::is_directory(dir, ec)) return out;
    for (const auto& entry : fs::directory_iterator(dir, ec)) {
        const std::string name = entry.path().filename().string();
        if (name.rfind("version-", 0) != 0) continue;
        if (entry.path().extension() != ".goby") continue;
        int n = std::atoi(name.substr(8, 5).c_str());
        out.push_back({n, entry.path().string()});
    }
    std::sort(out.begin(), out.end(),
              [](const auto& a, const auto& b) { return a.first < b.first; });
    return out;
}

int loadNewestVersion(const std::string& dir, TimelineModel& out, std::string* error) {
    auto all = listVersions(dir);
    for (auto it = all.rbegin(); it != all.rend(); ++it) {
        TimelineModel loaded;
        if (loadProject(it->second, loaded, error)) {
            out = loaded;
            return it->first;
        }
    }
    return -1;
}

} // namespace goby
