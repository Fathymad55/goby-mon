// The audio path: decode a clip, process it (gain, fades, gate, tone,
// compression), sum the tracks with their faders and pans, and hand the result
// to the encoder or to a WAV file. The preview and the export share it.
#pragma once

#include "core/Model.h"

#include <string>
#include <vector>

namespace goby {

constexpr int kMixRate = 48000;
constexpr int kMixChannels = 2;

// Decodes a clip's own audio window into interleaved stereo floats.
bool decodeClipAudio(const Clip& c, std::vector<float>& out);

// Gain, fades, gate, tone and compression, in place.
void processClipAudio(const Clip& c, std::vector<float>& samples);

// Sums every audio-bearing clip through its track's fader, pan, mute and solo.
void mixTimeline(const TimelineModel& model, std::vector<float>& mix);

// The gain a track's pan puts on each side, with its fader folded in. Constant
// power: centre is 0.707 on both sides, hard left is 1 and 0. A track pan is
// per layer, on top of whatever each clip's own pan already did.
void trackPanGains(double volume, double pan, double* left, double* right);

bool writeWav16(const std::string& path, const std::vector<float>& samples, int rate, int channels);

// Beat times (seconds) found in a mono-summed buffer.
std::vector<double> detectBeats(const std::vector<float>& samples, int rate);

// Adds timeline markers at the beats of one clip. Returns how many were added.
int addBeatMarkers(TimelineModel& model, const Clip& c);

} // namespace goby
