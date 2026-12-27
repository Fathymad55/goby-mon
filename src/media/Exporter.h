// Export: walk the timeline at a fixed frame rate, composite each frame the
// same way the preview does, and pipe the raw frames into an FFmpeg encoder
// together with a mixed audio track built from the same clips.
#pragma once

#include "core/Model.h"

#include <atomic>
#include <string>

namespace goby {

struct ExportResult {
    bool ok = false;
    std::string path;
    int frames = 0;
    double duration = 0;
    std::string codec;
    std::string error;
};

ExportResult exportProject(const TimelineModel& model, const std::string& outPath, int width,
                           int height, double fps, std::atomic<float>* progress);

} // namespace goby
