// Timeline model: the editor's data, with no UI or media dependency.
#pragma once

#include <string>
#include <vector>

namespace goby {

using Seconds = double;

enum class TrackKind { Video, Audio };

// What a clip actually is. A track no longer implies the clip's type: a text or
// image clip can sit on any video track (and, once every layer drags onto every
// track, on any track at all).
enum class ClipType { Video, Audio, Image, Text };

// Text look and placement, stored in project units: sizePx is the font size at
// a 1080-pixel-tall frame, posX/posY are the centre of the text box as a
// fraction of the frame.
struct TextStyle {
    std::string text = "نص جديد";
    int sizePx = 72;
    uint32_t color = 0xffffffff;
    int align = 1;   // 0 = left, 1 = centre, 2 = right
    double posX = 0.5;
    double posY = 0.80;
    bool bold = true;
};

struct Clip {
    std::string id;
    std::string name;
    std::string srcPath;   // media file on local disk
    Seconds start = 0.0;   // position on the timeline
    Seconds duration = 5.0;
    Seconds inPoint = 0.0; // offset into the source
    TrackKind kind = TrackKind::Video;
    ClipType type = ClipType::Video;
    TextStyle text;                 // used when type == ClipType::Text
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

    // Adds a text clip on a track at a timeline position. Returns its index, or -1.
    int addTextClip(int trackIndex, Seconds at, Seconds duration);

    // Adds a still-image clip. Returns its index, or -1.
    int addImageClip(int trackIndex, Seconds at, Seconds duration, const std::string& path);

    // Moves a clip to another track, keeping its timing. Returns its new index.
    int moveClipToTrack(int fromTrack, int clipIndex, int toTrack);

    static TimelineModel demoProject(const std::string& mediaA, const std::string& mediaB);
};

} // namespace goby
