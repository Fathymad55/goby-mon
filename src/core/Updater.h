// Self-update: check a manifest, download only the files that changed, replace
// them, and restart the editor.
//
// The manifest is a small text file so it can be written by hand or by a build
// script, and so a broken line is visible instead of silently ignored:
//
//   version=1.0.1
//   base=http://example.com/goby/1.0.1/
//   file=goby-native.exe|7060155|<sha256 hex>
//   file=presets/presets.txt|2716|<sha256 hex>
//
// Downloading goes through curl when the machine has it (Windows 10/11 ship it
// in System32), which keeps HTTPS working without linking a TLS library.
#pragma once

#include <string>
#include <vector>

namespace goby {

struct UpdateFile {
    std::string path;    // relative to the install folder, '/' separated
    long long size = 0;
    std::string sha256;  // lowercase hex
};

struct UpdateManifest {
    bool ok = false;
    std::string error;
    std::string version;
    std::string base;
    std::vector<UpdateFile> files;
};

struct UpdatePlan {
    std::string version;
    std::vector<UpdateFile> changed;   // files whose local copy differs
    int sameCount = 0;
    bool upToDate = false;
};

// Parses the manifest text above. ok is false with a reason when a line is bad.
UpdateManifest parseManifest(const std::string& text);

// Compares the manifest with the files in installDir.
UpdatePlan planUpdate(const UpdateManifest& m, const std::string& installDir);

// Hex SHA-256 of a byte range.
std::string sha256Hex(const void* data, size_t size);
std::string sha256File(const std::string& path);

// Fetches a URL into a file with curl. Returns false and fills error otherwise.
bool fetchToFile(const std::string& url, const std::string& outPath, std::string& error);

// Whole flow: fetch manifest, plan, download changed files into a staging
// folder inside installDir, verify each hash, then swap them in. Leaves the
// app ready to restart. Files that fail verification are not swapped.
struct UpdateResult {
    bool checked = false;
    bool updated = false;
    std::string fromVersion, toVersion;
    int filesReplaced = 0;
    std::string error;
    std::vector<std::string> replaced;
};

UpdateResult runUpdate(const std::string& manifestUrl, const std::string& installDir,
                       const std::string& currentVersion);

// The folder this executable lives in, with no trailing separator.
std::string executableDir();

// Full path of this executable.
std::string executablePath();

} // namespace goby
