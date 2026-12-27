#include "media/ImageCache.h"

namespace goby {

ImageCache& ImageCache::instance() {
    static ImageCache cache;
    return cache;
}

const VideoFrame* ImageCache::load(const std::string& path) {
    auto it = frames_.find(path);
    if (it != frames_.end()) return it->second.ok ? &it->second.frame : nullptr;

    Entry e;
    VideoStream stream;
    // Images decode as a single frame; ask for a generous size and let the
    // painter scale from there.
    if (stream.start(path, 0.0, 1920, 1080, 30.0)) {
        VideoFrame f;
        if (stream.pull(f) && f.w > 0 && f.h > 0) {
            e.frame = std::move(f);
            e.ok = true;
        }
        stream.stop();
    }
    auto res = frames_.emplace(path, std::move(e));
    return res.first->second.ok ? &res.first->second.frame : nullptr;
}

} // namespace goby
