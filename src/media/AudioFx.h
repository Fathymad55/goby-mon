// The audio effects that sit on a clip, in the order a mix engineer expects:
// clean up first, then shape, then space, then protect the output.
//
// Everything here is written from scratch in this file, so it carries no
// licence and needs no plugin: biquads from the standard cookbook formulas,
// Freeverb (public domain, Jezar at Dreampoint) for the room, a plain delay
// line, a noise gate, a downward compressor and a brick-wall limiter.
#pragma once

#include <cstddef>
#include <vector>

namespace goby {

// One biquad band. kind: 0 peak, 1 low shelf, 2 high shelf, 3 high pass,
// 4 low pass, 5 band pass, 6 notch.
struct EqBand {
    bool on = false;
    int kind = 0;
    double freq = 1000.0;   // Hz
    double gainDb = 0.0;    // dB, used by peak and shelves
    double q = 0.707;       // width
};

// Everything a clip can ask of its sound. A disabled effect is skipped, so a
// clip with default settings sounds exactly as it did before.
struct ClipFx {
    // Cleanup
    bool highPassOn = false;
    double highPassHz = 90.0;
    bool gateOn = false;
    double gateDb = -45.0;       // below this the gate closes
    bool denoiseOn = false;
    double denoiseAmount = 0.6;  // 0..1, how much of the floor is pulled out
    bool deEssOn = false;
    double deEssAmount = 0.5;

    // Equalizer: four bands, the first two are shelves and the last two peaks,
    // which is what "low / low-mid / high-mid / high" means in a preset.
    EqBand eq[4] = {{false, 1, 120.0, 0.0, 0.707},
                    {false, 0, 400.0, 0.0, 0.9},
                    {false, 0, 2500.0, 0.0, 0.9},
                    {false, 2, 8000.0, 0.0, 0.707}};

    // Dynamics
    bool compOn = false;
    double compThresholdDb = -18.0;
    double compRatio = 3.0;
    double compAttackMs = 10.0;
    double compReleaseMs = 120.0;
    double compMakeupDb = 0.0;
    bool limiterOn = true;
    double limiterCeilingDb = -1.0;

    // Space
    bool delayOn = false;
    double delayMs = 220.0;
    double delayFeedback = 0.3;
    double delayMix = 0.25;
    bool reverbOn = false;
    double reverbRoom = 0.6;    // 0..1 size
    double reverbDamp = 0.4;    // 0..1 damping
    double reverbWidth = 1.0;   // 0..1 stereo width
    double reverbWet = 0.2;     // 0..1

    bool anyOn() const;
};

// What a band does to one sample stream. Exposed so the tests can measure a
// single band without building a whole chain.
struct Biquad {
    double b0 = 1.0, b1 = 0.0, b2 = 0.0, a1 = 0.0, a2 = 0.0;
    double z1 = 0.0, z2 = 0.0;
    void set(int kind, double freq, double gainDb, double q, double rate);
    double run(double x);
    void reset() { z1 = z2 = 0.0; }
};

// The whole chain for one clip, stateful across blocks: a reverb tail has to
// carry from one buffer to the next or it clicks at every block boundary.
class ClipFxChain {
public:
    void prepare(double rate);
    // Applies the chain in place. Interleaved stereo, `frames` frames.
    void process(const ClipFx& fx, float* stereo, size_t frames);

private:
    void runReverb(const ClipFx& fx, float* stereo, size_t frames);
    void runDelay(const ClipFx& fx, float* stereo, size_t frames);
    void runDynamics(const ClipFx& fx, float* stereo, size_t frames);

    double rate_ = 48000.0;
    Biquad hp_[2];
    Biquad eq_[2][4];
    Biquad deEss_[2];
    // Delay line, one per side.
    std::vector<float> delay_[2];
    size_t delayPos_ = 0;
    double delayLp_[2] = {0.0, 0.0};
    // Freeverb: eight combs and four allpasses per side.
    std::vector<float> comb_[2][8];
    std::vector<float> allpass_[2][4];
    size_t combPos_[2][8] = {{0}};
    size_t allpassPos_[2][4] = {{0}};
    double combStore_[2][8] = {{0.0}};
    // Gate, denoise and dynamics state.
    double gateEnv_ = 0.0;
    double gateGain_ = 1.0;
    double noiseFloor_ = 0.0;
    double compEnv_ = 0.0;
    double compGain_ = 1.0;
    double limitGain_ = 1.0;
    bool prepared_ = false;
};

}  // namespace goby
