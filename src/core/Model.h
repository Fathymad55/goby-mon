// Timeline model: the editor's data, with no UI or media dependency.
#pragma once

#include "core/Chart.h"
#include "../media/AudioFx.h"

#include <cmath>
#include <string>
#include <vector>

namespace goby {

using Seconds = double;

enum class TrackKind { Video, Audio };

// What a clip actually is. A track no longer implies the clip's type: a text or
// image clip can sit on any video track (and, once every layer drags onto every
// track, on any track at all).
enum class ClipType { Video, Audio, Image, Text, Chart };

// Incoming transitions. They run at the start of a clip and need the clip
// before them on the same track, which is what makes a cut into a move.
enum class TransitionType {
    None = 0, Fade, SlideL, SlideR, SlideU, SlideD,
    ZoomIn, ZoomOut, WipeL, WipeR, WipeD, Iris, BlindsH, BlindsV, Spin, Blur
};

// Colour grade and keying for one clip, applied in the compositor.
struct Grade {
    double exposure = 0.0;    // -2..2 stops
    double contrast = 0.0;    // -1..1
    double saturation = 0.0;  // -1..1
    double temperature = 0.0; // -1 cool .. 1 warm
    double tint = 0.0;        // -1 green .. 1 magenta
    double highlights = 0.0;  // -1 hold .. 1 lift, the bright end only
    double shadows = 0.0;     // -1 crush .. 1 lift, the dark end only
    double lift = 0.0;        // shadows
    double gamma = 1.0;       // 0.4..2.5
    double gain = 1.0;        // highlights
    // Chroma key: key on the green channel by default.
    double keyR = 0.0, keyG = 1.0, keyB = 0.0;
    double keyTolerance = 0.0;   // 0 = off
    double keySoftness = 0.15;
    double keySpill = 0.6;       // 0..1: how much of the key colour's cast is taken off
    // Grow or shrink the key's edge, in chroma units: positive keeps more of
    // the picture, negative takes more of it out.
    double keyGrow = 0.0;
    // How far from the key's hue the spill removal reaches, in radians of hue.
    // Narrow takes the cast off a green edge and leaves a red shirt alone;
    // wide reaches further round the colour wheel.
    double keySpillRange = 0.55;
    // Erode the key's edge by this many pixels: the matte shrinks, so the
    // backdrop's fringe on fine hair leaves with the backdrop instead of
    // staying as a green halo.
    double keyErode = 0.0;
    // Extra despill inside the matte's edge band (0..1), where the cast is
    // strongest. The inside of the subject keeps its own colour.
    double keyDespillEdge = 0.0;
    // How far inside the matte that extra despill reaches, in pixels of the
    // source frame: the band that follows the subject's outline.
    double keyDespillWidth = 0.0;
    // Which matte the key builds. 0 = the original: distance from the key
    // colour in the chroma plane, which holds a shadow on the backdrop but
    // cannot tell a dark olive backdrop from skin. 1 = hue angle: the direction
    // round the colour wheel, which is the same in shadow and in light, so a
    // muted or dark green keys out while skin stays. Projects saved before this
    // field existed load as 0 and keep their original look. The default is 0
    // until the hue-angle matte clears its own tests on real footage; the panel
    // switch picks it per clip and the value is saved with the project.
    int keyMode = 0;
    // Optional skin correction after the key: 0 = off. Takes the green cast of
    // the lit backdrop out of skin and adds a touch of magenta, keeping the
    // brightness where it was.
    double skinFix = 0.0;
    // Effects, each 0 = off.
    double blur = 0.0;
    double glow = 0.0;
    double vignette = 0.0;
    double grain = 0.0;
    double pixelate = 0.0;
    double vhs = 0.0;
    std::string lutPath;      // .cube 3D LUT applied to this clip
    double lumaKey = 0.0;     // 0 = off; keys out pixels darker than this
    double curveShadows = 0.0;   // -1..1 lift of the dark end
    double curveMids = 0.0;      // -1..1 lift of the midtones
    double curveHighlights = 0.0; // -1..1 lift of the bright end
    // The old single rectangle. It is read only to bring an older project into
    // the mask below, which is now the one place a mask lives.
    double maskX = 0.0, maskY = 0.0, maskW = 0.0, maskH = 0.0, maskFeather = 0.05;
};

// What a mask is cut to. Polygon is the pen: its points are its shape.
enum class MaskShape { None = 0, Rect, Ellipse, Polygon };

// One point of a polygon mask, in frame fractions.
struct MaskPoint {
    double x = 0.0, y = 0.0;
};

// Where the mask sits at one moment of the clip. Between two of these the mask
// glides, so a mask can follow a face across the frame.
struct MaskKey {
    double t = 0.0;              // seconds into the clip
    double x = 0.5, y = 0.5;     // centre of the shape, frame fractions
    double scale = 1.0;
    double rotation = 0.0;       // degrees
};

// What a mask does to the picture. Keep cuts everything outside the shape
// (the shape is a window); Remove cuts the inside; Dim leaves the inside at
// `dimTo` alpha; Restore puts back what a later op took away.
enum class MaskAction { Keep = 0, Remove, Dim, Restore };

// The mask on a clip: a shape, a feather, and the motion of the whole shape.
// One mask per clip, applied to whatever the clip draws (footage, text, chart).
struct Mask {
    MaskShape shape = MaskShape::None;
    double x = 0.25, y = 0.25, w = 0.5, h = 0.5;   // box for rect and ellipse
    std::vector<MaskPoint> points;                // polygon, frame fractions
    double feather = 0.02;                        // frame fractions
    bool invert = false;                          // keep the outside instead
    double opacity = 1.0;                         // how much the mask reveals
    MaskAction action = MaskAction::Keep;         // window, cut, dim or restore
    double dimTo = 0.25;                          // alpha left inside when Dim
    // Grow (positive) or shrink (negative) the edge, in frame fractions, so a
    // cut can be pushed a little past the fringe or pulled back inside it.
    double grow = 0.0;
    std::vector<MaskKey> keys;                    // empty = the mask holds still
    bool active() const { return shape != MaskShape::None; }
};

// The mask's transform at `local` seconds into the clip: interpolated between
// its keys, or the shape's own centre when it has none.
MaskKey maskAt(const Mask& m, double local);

// How much of the frame at (x, y) the mask keeps, 0..1, with the feather and
// the invert taken into account. One function, used by the preview, the export
// and the tests.
double maskCoverage(const Mask& m, double x, double y, double local);

// One of the four presets (portrait, cinema, circle, strip), and moving the
// mask's centre: with motion the move writes a key at `local` instead of
// sliding the whole shape. Both live here so the editor and the tests take the
// same path.
void applyMaskPreset(Mask& m, int preset);
void moveMaskCentre(Mask& m, double local, double cx, double cy);

// One animation keyframe for a clip's transform, times relative to the clip.
struct AnimKey {
    double t = 0.0;
    double posX = 0.5, posY = 0.5;
    double scale = 1.0;
    double rotation = 0.0;
    double opacity = 1.0;
};

// How a fade shapes its gain: a straight line, a slow start, a slow end, or an
// S that is slow at both ends.
enum class FadeCurve { Linear = 0, EaseIn, EaseOut, SCurve, Count };

// One point on a clip's pan envelope: where the sound sits between the speakers
// from this moment of the clip onwards. Between two points it moves gradually.
struct PanKey {
    double t = 0.0;     // seconds into the clip
    double pan = 0.0;   // -1 hard left .. +1 hard right
};

// One point on a clip's volume envelope, in the clip's own gain units.
struct VolKey {
    double t = 0.0;
    double gain = 1.0;   // 0..2
};

// One speed key: the playback rate from this point of the clip onwards. Between
// two keys the rate changes linearly, which is what makes a ramp.
struct SpeedKey {
    double t = 0.0;      // seconds into the clip
    double speed = 1.0;  // 0.1 .. 8
};

// One camera keyframe: where the frame's centre sits and how far it is zoomed,
// as fractions of the frame. Times are relative to the clip's start.
struct CameraKey {
    double t = 0.0;
    double posX = 0.5, posY = 0.5;
    double scale = 1.0;
};

// Text look and placement, stored in project units: sizePx is the font size at
// a 1080-pixel-tall frame, posX/posY are the centre of the text box as a
// fraction of the frame.
// How a caption comes in over its clip.
enum class TextAnim { None = 0, Typewriter, Karaoke, Credits };

struct TextStyle {
    std::string text = "نص جديد";
    int sizePx = 72;
    uint32_t color = 0xffffffff;
    int align = 1;   // 0 = left, 1 = centre, 2 = right
    double posX = 0.5;
    double posY = 0.80;
    bool bold = true;
    uint32_t paper = 0;       // background card behind the text, 0 = none
    int paperPad = 24;
    uint32_t paperColor = 0xff101318;
    int styleId = 0;          // index into the style presets
    TextAnim anim = TextAnim::None;
    // Callout shape behind the text: 0 none (paper card if paper is set),
    // 1 card, 2 speech bubble, 3 arrow, 4 badge (ellipse), 5 band.
    int shape = 0;
    // Callout pointer: 0 none, 1..4 pointing down/up/left/right at a target.
    int tip = 0;
    double tipX = 0.5;        // where the pointer points, in frame fractions
    double tipY = 0.9;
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
    int colorPreset = 0;            // which colour preset the grade came from
    TextStyle text;                 // used when type == ClipType::Text
    Chart chart;                    // used when type == ClipType::Chart

    // Layer transform, in frame fractions, plus how it mixes with what is under it.
    // Corner pin: each corner can be pulled anywhere, in fractions of the
    // frame, which turns the layer into a perspective quad. All zero means the
    // layer is the plain rectangle it always was.
    double pin[8] = {0, 0, 0, 0, 0, 0, 0, 0};   // dx,dy per corner: TL, TR, BR, BL
    bool pinActive() const {
        for (double v : pin)
            if (std::fabs(v) > 0.0005) return true;
        return false;
    }

    // Crop, as fractions of the source taken off each side. A crop never
    // touches the file: it changes the window the compositor samples.
    double cropL = 0.0, cropR = 0.0, cropT = 0.0, cropB = 0.0;
    double posX = 0.5, posY = 0.5;  // centre of the layer
    double scale = 1.0;
    double rotation = 0.0;          // degrees
    double opacity = 1.0;
    int blend = 0;                  // 0 normal, 1 add, 2 multiply, 3 screen
    // Audio, applied in the preview and in the exported mix.
    double audioGain = 1.0;         // 0..2
    double fadeIn = 0.0;            // seconds
    double fadeOut = 0.0;           // seconds
    FadeCurve fadeInCurve = FadeCurve::Linear;
    FadeCurve fadeOutCurve = FadeCurve::Linear;
    // Where the clip sits between the speakers, and its envelope. The track has
    // its own pan; the two add up, so a clip can sit right inside a track that
    // leans left.
    double pan = 0.0;               // -1 left .. +1 right
    // The audio effects rack for this clip: cleanup, EQ, dynamics and space,
    // all off by default so an untouched clip sounds exactly as before.
    ClipFx fx;
    std::vector<PanKey> panKeys;
    // The volume envelope. With no points the fader is flat, which is what the
    // strip shows as a straight line.
    std::vector<VolKey> volKeys;
    // Locked clips cannot be moved or trimmed by a drag, so a finished element
    // stays where it was put while the rest of the timeline is worked on.
    bool locked = false;
    double gate = 0.0;              // 0..1 noise gate threshold
    double bass = 0.0;              // dB, -12..12
    double treble = 0.0;            // dB, -12..12
    double comp = 0.0;              // 0..1 compression amount
    bool normalize = false;

    double motionBlur = 0.0;        // 0..1, samples the move across the frame
    double glow = 0.0;              // 0..1, light falling on the layer

    Grade grade;
    // The clip's mask: shapes, pen points, feather and its own motion.
    Mask mask;
    // Extra manual regions, applied in order after the mask above. The colour
    // key is the base; each region then refines it, so an automatic matte can
    // be cleaned up by hand on top of it.
    std::vector<Mask> maskLayers;

    // Transition into this clip, and the camera move across it.
    TransitionType transition = TransitionType::None;
    double transitionDuration = 0.6;
    std::vector<CameraKey> camera;
    std::vector<AnimKey> anim;   // transform keyframes; empty = static clip

    // Speed and freeze: the source time is inPoint + the integral of the speed.
    // With no speedKeys that integral is just (t - start) * speed.
    double speed = 1.0;
    std::vector<SpeedKey> speedKeys;
    bool freeze = false;
    // Whether a speed change keeps the pitch: off, the sound speeds up with the
    // picture; on, the length changes and the pitch stays where it was.
    bool preservePitch = false;
    // Clips that share a group (0 = none) move together, keeping their offsets.
    int group = 0;
    unsigned int color = 0xff4a7fd4;
    double audioPeak = 0.0; // cached for waveform drawing
};

// How much of a pixel the colour key keeps, 0..1. The distance is measured in
// colour alone (luma is ignored), so a shadow on the backdrop keys out too.
double chromaAlpha(const Grade& g, double r, double g_, double b);

// Takes the key colour's cast off a pixel that survives the key, so a green
// fringe on hair or clothing goes instead of staying.
void chromaDespill(const Grade& g, double& r, double& g_, double& b, double keep,
                   double extra = 0.0);
// The keyed matte at one pixel, eroded by keyErode pixels: the smallest alpha
// in a ring around the pixel, so a fringe on the subject's edge is cut with the
// backdrop. Reads the source frame itself, so preview and export agree.
double chromaErodeAlpha(const Grade& g, const uint32_t* px, int w, int h, int x, int y);

// The shipped default for background removal, in one place: the panel's reset
// button, the key on/off switch and every measurement run read this, so the
// setting that was tested is the setting people get.
void applyChromaDefaults(Grade& g);
// The optional skin correction: pulls the green out of skin tones and pushes a
// little magenta, keeping the pixel's brightness. A no-op at amount 0.
void chromaSkinFix(double amount, double& r, double& g, double& b);

// The clip's whole matte at one pixel: the colour key first, then the mask and
// each manual region in order. 1 = keep the pixel, 0 = drop it. The preview,
// the export and the tests all take this one path.
double matteAlpha(const Clip& c, double x, double y, double local,
                  double r, double g, double b);

struct Track {
    std::string name;
    TrackKind kind = TrackKind::Video;
    std::vector<Clip> clips;
    double volume = 1.0;   // fader, 0..2
    double pan = 0.0;      // -1 left .. +1 right
    bool mute = false;
    bool solo = false;
    bool locked = false;   // clips cannot be moved or trimmed
    bool hidden = false;   // clips are not drawn and not composited
};

// How a whole group mixes with the picture under it. The group's clips are
// drawn together first and the result meets the frame once, so opacity 0.5 on a
// group of three captions fades the set, not each caption separately.
struct GroupFx {
    int group = 0;
    double opacity = 1.0;
    int blend = 0;
};

// Marker on the timeline, from beat detection or placed by hand.
struct Marker {
    double t = 0.0;
    std::string name;
};

// The pan a clip asks for at `local` seconds into itself: the envelope when it
// has points, the static value otherwise.
double panAt(const Clip& c, double local);
// The gain a fade curve gives at `p` (0 = start of the fade, 1 = end).
double fadeCurveValue(FadeCurve curve, double p);
// The combined fade gain at `local` seconds into the clip, 0..1.
double fadeGainAt(const Clip& c, double local);
// The volume a clip asks for at `local` seconds into itself.
double volumeAt(const Clip& c, double local);
// Seconds into the source that a clip shows at `local` seconds into itself:
// the integral of the speed curve, so a ramp reads faster and faster.
double clipSourceOffset(const Clip& c, double local);

// A light on the canvas: where it sits (0..1 across the frame), its colour, how
// strong it is, how far it reaches and how soft its edge is. It lights the
// frame in the same compositor the preview and the export both run.
struct LightSource {
    double x = 0.5;
    double y = 0.35;
    double intensity = 1.0;   // 0 .. 2
    unsigned int color = 0xffffe8c0u;
    double radius = 0.75;     // of the frame's diagonal, 0.05 .. 2
    double softness = 0.5;    // 0 hard edge .. 1 very soft
    int blend = 0;            // 0 screen, 1 overlay, 2 soft light
    bool enabled = false;
};

class TimelineModel {
public:
    std::vector<Track> tracks;
    std::vector<Marker> markers;
    std::vector<GroupFx> groupFx;
    std::vector<LightSource> lights;   // canvas lights, in the order they are lit
    Seconds playhead = 0.0;
    double masterVolume = 1.0;

    Seconds duration() const;
    // The project's own frame size. The preview and the export both use it, so
    // a vertical project looks vertical everywhere.
    int projectWidth = 1920;
    int projectHeight = 1080;
    // The surface the frame sits on in the preview: 0 the theme's dark, 1 mid
    // grey, 2 light. It belongs to the project, so it is saved with it.
    int canvasBg = 0;

    // The span that actually holds something: the first clip's start and the
    // last clip's end. Exporting, playing and the GIF all work on this, so a
    // timeline that is longer than its content never exports empty time.
    struct Range { Seconds start = 0.0, end = 0.0; };
    Range contentRange() const;

    // A clip id nothing else in the project uses. Ids were built from the
    // track's own clip count, so two clips on two tracks could share one and
    // a selection or a group could grab the wrong clip.
    std::string newClipId(const std::string& prefix) const;

    // A group's mix. Asking for one that has none creates a neutral entry, so
    // the editor can adjust it; findFx answers null and never creates.
    GroupFx& fxFor(int group);
    const GroupFx* findFx(int group) const;
    bool groupHasMix(int group) const;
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

    // Adds a chart clip, with the chart it draws. Returns its index, or -1.
    int addChartClip(int trackIndex, Seconds at, Seconds duration, const Chart& chart);

    // Adds a still-image clip. Returns its index, or -1.
    int addImageClip(int trackIndex, Seconds at, Seconds duration, const std::string& path);

    // Text work: presets, auto-splitting a long text into timed clips, SRT in
    // and ASS out.
    void applyTextStyle(Clip& c, int styleId);
    int addTextBlock(int trackIndex, Seconds at, const std::string& text, int charsPerClip,
                     Seconds clipDuration);
    int importSrt(int trackIndex, const std::string& path, std::string* error);

    // Camera presets write keyframes; the empty vector means no camera move.
    void applyCameraPreset(Clip& c, int preset);
    // Camera state at a timeline time (interpolated between keyframes).
    void cameraAt(const Clip& c, double t, double* posX, double* posY, double* scale) const;

    // Moves a clip to another track, keeping its timing. Returns its new index.
    int moveClipToTrack(int fromTrack, int clipIndex, int toTrack);

    // --- selection, ripple editing and groups -----------------------------
    Clip* findById(const std::string& id, int* trackIndex = nullptr,
                   int* clipIndex = nullptr);
    // Every clip overlapping [t0, t1]; an empty track list means all tracks.
    std::vector<std::string> clipsInRange(Seconds t0, Seconds t1,
                                         const std::vector<int>& tracks = {}) const;
    // Delete and pull the rest of the track left, so no hole is left behind.
    bool rippleRemoveClip(int trackIndex, int clipIndex);
    // Push everything at or after `at` right by `gap`, splitting a clip the
    // playhead sits inside. Returns how many clips moved.
    int openGap(int trackIndex, Seconds at, Seconds gap);
    int nextGroupId() const;
    // Puts every id in one group and returns the group number (0 if no id).
    int assignGroup(const std::vector<std::string>& ids);
    bool moveGroup(int group, Seconds delta);
    int groupSize(int group) const;
    // A locked track refuses every edit; the UI asks this before it moves a clip.
    bool locked(int trackIndex) const;

    static TimelineModel demoProject(const std::string& mediaA, const std::string& mediaB);
};

} // namespace goby
