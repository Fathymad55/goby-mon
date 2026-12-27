// Timeline model: the editor's data, with no UI or media dependency.
#pragma once

#include <string>
#include <vector>

namespace goby {

using Seconds = double;

enum class TrackKind { Video, Audio };

struct Clip {
    std::string id;
    std::string name;
    std::string srcPath;   // media file on local disk
    Seconds start = 0.0;   // position on the timeline
    Seconds duration = 5.0;
    Seconds inPoint = 0.0; // offset into the source
    TrackKind kind = TrackKind::Video;
    unsigned int color = 0xff4a7fd4;
    double audioPeak = 0.0; // cached for waveform drawing
};

struct Track {
    std::string name;
    TrackKind kind = TrackKind::Video;
    std::vector<Clip> clips;
};

class TimelineModel {
public:
    std::vector<Track> tracks;
    Seconds playhead = 0.0;

    Seconds duration() const;
    Clip* clipAt(int trackIndex, Seconds t);
    int trackCount() const { return (int)tracks.size(); }

    // Snapping against the playhead, zero, and the edges of every other clip.
    Seconds snap(Seconds t, double toleranceSeconds, const Clip* ignore) const;

    // Moves a clip to a new start time, clamped at zero. Returns the applied time.
    Seconds moveClip(int trackIndex, int clipIndex, Seconds newStart);

    // Editing operations. Each returns true when it changed the project.
    bool splitClip(int trackIndex, int clipIndex, Seconds at);
    int duplicateClip(int trackIndex, int clipIndex);   // returns the new index, or -1
    bool removeClip(int trackIndex, int clipIndex);
    int addTrack(TrackKind kind);                        // returns the new index

    static TimelineModel demoProject(const std::string& mediaA, const std::string& mediaB);
};

} // namespace goby
