// Still images (PNG/JPEG/WebP/...) decoded once and kept as a frame the painter
// can scale into the project frame. FFmpeg does the decoding, so every format
// the bundled build understands works here too.
#pragma once

#include "media/Streams.h"

#include <string>
#include <unordered_map>

namespace goby {

class ImageCache {
public:
    static ImageCache& instance();
    // Returns nullptr when the file cannot be decoded. The pointer stays valid
    // for the life of the cache.
    const VideoFrame* load(const std::string& path);
    void clear() { frames_.clear(); }

private:
    struct Entry {
        VideoFrame frame;
        bool ok = false;
    };
    std::unordered_map<std::string, Entry> frames_;
};

} // namespace goby
