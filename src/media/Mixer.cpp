#include "media/Mixer.h"

#include "media/Streams.h"
#include "platform/Process.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace goby {
namespace {

// One-pole shelf used for the bass and treble controls.
struct Tone {
    float lowState = 0.0f;
};

} // namespace

// Overlap-add stretching that keeps the pitch: every output window is taken
// from the source at the rate the clip needs, but its exact position is chosen
// by correlation with the window before it, so the waveform keeps its own
// period instead of being resampled into a higher or lower one.
std::vector<float> stretchKeepPitch(const std::vector<float>& in, size_t wantFrames,
                                    const std::vector<double>& sourceAt) {
    std::vector<float> out(wantFrames * kMixChannels, 0.0f);
    const size_t inFrames = in.size() / kMixChannels;
    if (inFrames < 64 || wantFrames == 0) return out;
    const int win = 1024;
    const int hop = win / 2;                       // output hop
    const int search = 256;                        // how far to look for a match
    std::vector<float> window(win);
    for (int i = 0; i < win; ++i)
        window[i] = (float)(0.5 - 0.5 * std::cos(2.0 * 3.14159265358979 * i / (win - 1)));
    long prevSrc = -1;
    for (size_t k = 0;; ++k) {
        size_t outStart = (size_t)k * hop;
        if (outStart >= wantFrames) break;   // the clip's own length is the end
        size_t at = std::min(sourceAt.size() - 1, outStart);
        long base = (long)std::lround(sourceAt[at]);
        if (base >= (long)inFrames) break;
        long pick = base;
        if (prevSrc >= 0) {
            // Pick the offset whose first samples line up best with what the
            // previous window already put down.
            double best = -1e30;
            long from = std::max(0L, base - search);
            long to = std::min((long)inFrames - 1, base + search);
            for (long cand = from; cand <= to; cand += 8) {
                double score = 0.0;
                for (int i = 0; i < 64; ++i) {
                    long a = cand + i;
                    long b = prevSrc + hop + i;
                    if (a >= (long)inFrames || b >= (long)inFrames) break;
                    score += (double)in[(size_t)a * kMixChannels] *
                             (double)in[(size_t)b * kMixChannels];
                }
                if (score > best) {
                    best = score;
                    pick = cand;
                }
            }
        }
        size_t outAt = k * hop;
        for (int i = 0; i < win; ++i) {
            size_t o = outAt + (size_t)i;
            if (o >= wantFrames) break;
            long s = pick + i;
            if (s < 0 || s >= (long)inFrames) continue;
            for (int ch = 0; ch < kMixChannels; ++ch)
                out[o * kMixChannels + ch] += in[(size_t)s * kMixChannels + ch] * window[i];
        }
        prevSrc = pick;
    }
    // The windows overlap by half, so the sum needs normalising back to unity.
    for (size_t i = 0; i < wantFrames * kMixChannels; ++i) out[i] *= 0.75f;
    return out;
}

bool decodeClipAudio(const Clip& c, std::vector<float>& out) {
    out.clear();
    if (c.srcPath.empty() || c.duration <= 0.0) return false;
    // A clip that runs at another speed covers more of its source than its own
    // length: at 2x it reads two seconds of source for every second of
    // timeline. The whole span is decoded here and fitted to the clip below, so
    // the sound and the picture stay the same length.
    const double span = std::max(0.001, clipSourceOffset(c, c.duration));
    std::vector<std::string> args = {
        ffmpegBinary(), "-nostdin", "-loglevel", "error",
        "-ss", num6(c.inPoint), "-t", num6(span), "-i", c.srcPath,
        "-vn", "-ac", std::to_string(kMixChannels), "-ar", std::to_string(kMixRate),
        "-f", "wav", "-",
    };
    ChildProcess proc;
    if (!spawnProcess(args, proc)) return false;
    if (!skipWavHeader(proc)) {
        closeProcess(proc);
        return false;
    }
    std::vector<int16_t> chunk(8192 * kMixChannels);
    for (;;) {
        long n = readProcess(proc, chunk.data(), chunk.size() * sizeof(int16_t));
        if (n <= 0) break;
        size_t samples = (size_t)n / sizeof(int16_t);
        for (size_t i = 0; i < samples; ++i) out.push_back((float)chunk[i] / 32768.0f);
    }
    closeProcess(proc);
    if (out.empty()) return false;
    // Fit the decoded span to the clip's own length. The pitch follows the
    // speed, which is what a speed change sounds like; keeping the pitch is a
    // separate choice on the clip and is done where the samples are stretched.
    const size_t inFrames = out.size() / kMixChannels;
    const size_t wantFrames = (size_t)std::lround(c.duration * kMixRate);
    if (inFrames > 0 && wantFrames > 0 && inFrames != wantFrames) {
        // Where in the decoded span each output frame reads from. With a speed
        // curve this is the curve's own integral at that instant, so a ramp
        // plays slowly where it is slow and fast where it is fast instead of
        // being flattened into one average rate.
        std::vector<double> sourceAt(wantFrames);
        for (size_t i = 0; i < wantFrames; ++i) {
            double local = (double)i / (double)kMixRate;
            double src = clipSourceOffset(c, local) * (double)kMixRate;
            sourceAt[i] = std::max(0.0, std::min((double)(inFrames - 1), src));
        }
        if (c.preservePitch) {
            // Keeping the pitch: the samples are laid down again in overlapping
            // windows, each one found by correlation with the last, so the
            // waveform repeats at its own rate while the length changes.
            out = stretchKeepPitch(out, wantFrames, sourceAt);
        } else {
            std::vector<float> fitted(wantFrames * kMixChannels, 0.0f);
            for (size_t i = 0; i < wantFrames; ++i) {
                double src = sourceAt[i];
                size_t i0 = (size_t)src;
                if (i0 >= inFrames) i0 = inFrames - 1;
                size_t i1 = std::min(inFrames - 1, i0 + 1);
                double f = src - (double)i0;
                for (int ch = 0; ch < kMixChannels; ++ch)
                    fitted[i * kMixChannels + ch] =
                        (float)(out[i0 * kMixChannels + ch] * (1.0 - f) +
                                out[i1 * kMixChannels + ch] * f);
            }
            out.swap(fitted);
        }
    }
    return true;
}

void processClipAudio(const Clip& c, std::vector<float>& s) {
    if (s.empty()) return;
    const size_t frames = s.size() / kMixChannels;

    // Noise gate: anything under the threshold is pushed down, with a short
    // release so it does not chatter.
    if (c.gate > 0.001) {
        float threshold = (float)c.gate * 0.25f;
        float env = 0.0f;
        for (size_t i = 0; i < frames; ++i) {
            float peak = std::max(std::fabs(s[i * 2]), std::fabs(s[i * 2 + 1]));
            env = peak > env ? peak : env * 0.9995f;
            if (env < threshold) {
                float g = env / std::max(1e-5f, threshold);
                s[i * 2] *= g;
                s[i * 2 + 1] *= g;
            }
        }
    }

    // Tone: a one-pole split into low and high bands, each with its own gain.
    if (std::fabs(c.bass) > 0.01 || std::fabs(c.treble) > 0.01) {
        float lowGain = std::pow(10.0f, (float)c.bass / 20.0f);
        float highGain = std::pow(10.0f, (float)c.treble / 20.0f);
        float low = 0.0f, low2 = 0.0f;
        for (size_t i = 0; i < frames; ++i) {
            for (int ch = 0; ch < 2; ++ch) {
                float x = s[i * 2 + ch];
                float& state = ch == 0 ? low : low2;
                state += 0.05f * (x - state);      // ~300 Hz at 48 kHz
                float lowBand = state;
                float highBand = x - state;
                s[i * 2 + ch] = lowBand * lowGain + highBand * highGain;
            }
        }
    }

    // Compression: pull the loud parts down towards a 0.7 ceiling.
    if (c.comp > 0.001) {
        float amount = (float)c.comp;
        for (size_t i = 0; i < s.size(); ++i) {
            float x = s[i];
            float ax = std::fabs(x);
            if (ax > 0.5f) {
                float target = 0.5f + (ax - 0.5f) * (1.0f - 0.7f * amount);
                x = x < 0 ? -target : target;
            }
            s[i] = x;
        }
    }

    // Fades, the clip's own fader, and its pan: the pan follows the clip's
    // envelope, so the sound can move across the stereo field inside one clip.
    // The clip's own effects rack runs first, on the whole clip at once, so the
    // reverb and delay tails belong to the clip and follow it when it moves.
    if (c.fx.anyOn() && s.size() >= 2) {
        ClipFxChain chain;
        chain.prepare(kMixRate);
        chain.process(c.fx, s.data(), s.size() / 2);
    }

    // A balance law, not a boost: turning toward one side never makes that side
    // louder than the clip already was, so the mix does not jump when a pan
    // point moves.
    for (size_t i = 0; i < frames; ++i) {
        double local = (double)i / (double)kMixRate;
        float g = (float)(volumeAt(c, local) * fadeGainAt(c, local));
        double pan = std::max(-1.0, std::min(1.0, panAt(c, local)));
        float lg = (float)(g * (pan > 0.0 ? 1.0 - pan : 1.0));
        float rg = (float)(g * (pan < 0.0 ? 1.0 + pan : 1.0));
        s[i * 2] *= lg;
        s[i * 2 + 1] *= rg;
    }

    // Normalise: bring the loudest peak up to 0.89 (about -1 dBFS).
    if (c.normalize) {
        float peak = 0.0f;
        for (float v : s) peak = std::max(peak, std::fabs(v));
        if (peak > 0.001f) {
            float k = 0.89f / peak;
            for (float& v : s) v *= k;
        }
    }
}

void trackPanGains(double volume, double pan, double* left, double* right) {
    double p = std::max(-1.0, std::min(1.0, pan));
    double g = std::max(0.0, volume);
    *left = g * std::cos((p + 1.0) * 3.14159265358979 / 4.0);
    *right = g * std::sin((p + 1.0) * 3.14159265358979 / 4.0);
}

void mixTimeline(const TimelineModel& model, std::vector<float>& mix) {
    size_t frames = (size_t)std::ceil(model.duration() * kMixRate);
    mix.assign(frames * kMixChannels, 0.0f);

    bool anySolo = false;
    for (const auto& tr : model.tracks)
        if (tr.solo) anySolo = true;

    for (const auto& tr : model.tracks) {
        if (tr.kind != TrackKind::Audio && tr.kind != TrackKind::Video) continue;
        if (tr.mute || tr.hidden) continue;
        if (anySolo && !tr.solo) continue;

        std::vector<float> bus(frames * kMixChannels, 0.0f);
        bool busUsed = false;
        for (const auto& c : tr.clips) {
            if (c.type == ClipType::Text) continue;
            std::vector<float> samples;
            if (!decodeClipAudio(c, samples)) continue;
            processClipAudio(c, samples);
            size_t startFrame = (size_t)std::max(0.0, c.start * kMixRate);
            for (size_t i = 0; i + 1 < samples.size(); i += 2) {
                size_t frame = startFrame + i / 2;
                if (frame >= frames) break;
                bus[frame * 2] += samples[i];
                bus[frame * 2 + 1] += samples[i + 1];
            }
            busUsed = true;
        }
        if (!busUsed) continue;

        // Fader, pan (constant power) and the master fader on the way out.
        double leftGain = 0.0, rightGain = 0.0;
        trackPanGains(tr.volume * model.masterVolume, tr.pan, &leftGain, &rightGain);
        for (size_t i = 0; i < frames; ++i) {
            mix[i * 2] += (float)(bus[i * 2] * leftGain);
            mix[i * 2 + 1] += (float)(bus[i * 2 + 1] * rightGain);
        }
    }

    // Keep the sum inside the format's range without hard clipping the whole mix.
    for (float& v : mix) v = std::max(-1.0f, std::min(1.0f, v));
}

bool writeWav16(const std::string& path, const std::vector<float>& samples, int rate, int channels) {
    FILE* f = fopen(path.c_str(), "wb");
    if (!f) return false;
    uint32_t dataBytes = (uint32_t)(samples.size() * 2);
    uint32_t byteRate = (uint32_t)(rate * channels * 2);
    uint16_t blockAlign = (uint16_t)(channels * 2);
    auto u32 = [&](uint32_t v) { fwrite(&v, 4, 1, f); };
    auto u16 = [&](uint16_t v) { fwrite(&v, 2, 1, f); };
    fwrite("RIFF", 1, 4, f);
    u32(36 + dataBytes);
    fwrite("WAVEfmt ", 1, 8, f);
    u32(16);
    u16(1);
    u16((uint16_t)channels);
    u32((uint32_t)rate);
    u32(byteRate);
    u16(blockAlign);
    u16(16);
    fwrite("data", 1, 4, f);
    u32(dataBytes);
    for (float v : samples) {
        int s = (int)std::lround(std::max(-1.0f, std::min(1.0f, v)) * 32767.0f);
        int16_t s16 = (int16_t)s;
        fwrite(&s16, 2, 1, f);
    }
    fclose(f);
    return true;
}

std::vector<double> detectBeats(const std::vector<float>& samples, int rate) {
    std::vector<double> beats;
    if (samples.size() < (size_t)rate) return beats;
    const size_t hop = (size_t)rate / 100;   // 10 ms windows
    std::vector<float> energy;
    for (size_t i = 0; i + hop <= samples.size(); i += hop) {
        float sum = 0.0f;
        for (size_t k = 0; k < hop; ++k) sum += samples[i + k] * samples[i + k];
        energy.push_back(std::sqrt(sum / (float)hop));
    }
    if (energy.empty()) return beats;

    // A beat is a local peak clearly above the running average, with a minimum
    // spacing so a single hit does not register twice.
    float avg = 0.0f;
    int sinceLast = 1000;
    for (size_t i = 0; i < energy.size(); ++i) {
        avg = avg * 0.96f + energy[i] * 0.04f;
        if (i > 2 && i + 2 < energy.size() && sinceLast > 18) {
            bool peak = energy[i] > energy[i - 1] && energy[i] >= energy[i + 1];
            if (peak && energy[i] > avg * 1.6f && energy[i] > 0.02f) {
                beats.push_back((double)i * (double)hop / (double)rate);
                sinceLast = 0;
            }
        }
        ++sinceLast;
    }
    return beats;
}

int addBeatMarkers(TimelineModel& model, const Clip& c) {
    std::vector<float> samples;
    if (!decodeClipAudio(c, samples)) return 0;
    // detectBeats wants one channel; the left channel is enough for tempo.
    std::vector<float> mono;
    mono.reserve(samples.size() / 2);
    for (size_t i = 0; i + 1 < samples.size(); i += 2) mono.push_back(samples[i]);
    std::vector<double> beats = detectBeats(mono, kMixRate);
    for (double b : beats) {
        Marker m;
        m.t = c.start + b;
        m.name = "beat";
        model.markers.push_back(m);
    }
    return (int)beats.size();
}

} // namespace goby
