#include "AudioFx.h"

#include <algorithm>
#include <cmath>

namespace goby {
namespace {
constexpr double kPi = 3.14159265358979323846;

// Freeverb's tunings, at 44.1 kHz; they are scaled to the real rate on prepare.
const int kCombTuning[8] = {1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617};
const int kAllpassTuning[4] = {556, 441, 341, 225};
const int kStereoSpread = 23;
const double kFixedGain = 0.015;
const double kScaleRoom = 0.28;
const double kOffsetRoom = 0.7;

double dbToGain(double db) { return std::pow(10.0, db / 20.0); }
}  // namespace

bool ClipFx::anyOn() const {
    if (highPassOn || gateOn || denoiseOn || deEssOn || compOn || limiterOn) return true;
    if (delayOn || reverbOn) return true;
    for (const auto& b : eq) {
        if (!b.on) continue;
        if (b.kind >= 3) return true;   // a filter band needs no gain
        if (std::fabs(b.gainDb) > 0.01) return true;
    }
    return false;
}

// ---------------------------------------------------------------- biquads ---
// The cookbook formulas: every band is the same difference equation, only the
// coefficients differ, which is why one struct covers the whole equalizer.
void Biquad::set(int kind, double freq, double gainDb, double q, double rate) {
    const double nyquist = rate * 0.5;
    freq = std::max(10.0, std::min(nyquist * 0.98, freq));
    q = std::max(0.05, std::min(20.0, q));
    const double w0 = 2.0 * kPi * freq / rate;
    const double cw = std::cos(w0), sw = std::sin(w0);
    const double alpha = sw / (2.0 * q);
    const double A = std::pow(10.0, gainDb / 40.0);
    double b0 = 1.0, b1 = 0.0, b2 = 0.0, a0 = 1.0, a1 = 0.0, a2 = 0.0;
    switch (kind) {
        case 3:   // high pass
            b0 = (1.0 + cw) / 2.0;
            b1 = -(1.0 + cw);
            b2 = (1.0 + cw) / 2.0;
            a0 = 1.0 + alpha;
            a1 = -2.0 * cw;
            a2 = 1.0 - alpha;
            break;
        case 4:   // low pass
            b0 = (1.0 - cw) / 2.0;
            b1 = 1.0 - cw;
            b2 = (1.0 - cw) / 2.0;
            a0 = 1.0 + alpha;
            a1 = -2.0 * cw;
            a2 = 1.0 - alpha;
            break;
        case 5:   // band pass, constant peak gain
            b0 = alpha;
            b1 = 0.0;
            b2 = -alpha;
            a0 = 1.0 + alpha;
            a1 = -2.0 * cw;
            a2 = 1.0 - alpha;
            break;
        case 6:   // notch
            b0 = 1.0;
            b1 = -2.0 * cw;
            b2 = 1.0;
            a0 = 1.0 + alpha;
            a1 = -2.0 * cw;
            a2 = 1.0 - alpha;
            break;
        case 1:   // low shelf
            b0 = A * ((A + 1.0) - (A - 1.0) * cw + 2.0 * std::sqrt(A) * alpha);
            b1 = 2.0 * A * ((A - 1.0) - (A + 1.0) * cw);
            b2 = A * ((A + 1.0) - (A - 1.0) * cw - 2.0 * std::sqrt(A) * alpha);
            a0 = (A + 1.0) + (A - 1.0) * cw + 2.0 * std::sqrt(A) * alpha;
            a1 = -2.0 * ((A - 1.0) + (A + 1.0) * cw);
            a2 = (A + 1.0) + (A - 1.0) * cw - 2.0 * std::sqrt(A) * alpha;
            break;
        case 2:   // high shelf
            b0 = A * ((A + 1.0) + (A - 1.0) * cw + 2.0 * std::sqrt(A) * alpha);
            b1 = -2.0 * A * ((A - 1.0) + (A + 1.0) * cw);
            b2 = A * ((A + 1.0) + (A - 1.0) * cw - 2.0 * std::sqrt(A) * alpha);
            a0 = (A + 1.0) - (A - 1.0) * cw + 2.0 * std::sqrt(A) * alpha;
            a1 = 2.0 * ((A - 1.0) - (A + 1.0) * cw);
            a2 = (A + 1.0) - (A - 1.0) * cw - 2.0 * std::sqrt(A) * alpha;
            break;
        default:  // 0: peaking
            b0 = 1.0 + alpha * A;
            b1 = -2.0 * cw;
            b2 = 1.0 - alpha * A;
            a0 = 1.0 + alpha / A;
            a1 = -2.0 * cw;
            a2 = 1.0 - alpha / A;
            break;
    }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    this->b0 = b0; this->b1 = b1; this->b2 = b2; this->a1 = a1; this->a2 = a2;
}

double Biquad::run(double x) {
    // Transposed direct form II: one multiply-add per coefficient, stable for
    // the high-Q bands an equalizer can be pushed to.
    const double y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    return y;
}

// ------------------------------------------------------------------ chain ---
void ClipFxChain::prepare(double rate) {
    rate_ = rate > 0.0 ? rate : 48000.0;
    const double scale = rate_ / 44100.0;
    for (int ch = 0; ch < 2; ++ch) {
        for (int i = 0; i < 8; ++i) {
            size_t n = (size_t)((kCombTuning[i] + (ch == 1 ? kStereoSpread : 0)) * scale);
            comb_[ch][i].assign(std::max<size_t>(8, n), 0.0f);
            combPos_[ch][i] = 0;
            combStore_[ch][i] = 0.0;
        }
        for (int i = 0; i < 4; ++i) {
            size_t n = (size_t)((kAllpassTuning[i] + (ch == 1 ? kStereoSpread : 0)) * scale);
            allpass_[ch][i].assign(std::max<size_t>(8, n), 0.0f);
            allpassPos_[ch][i] = 0;
        }
        delay_[ch].assign((size_t)(rate_ * 2.0), 0.0f);   // up to two seconds
    }
    delayPos_ = 0;
    prepared_ = true;
}

void ClipFxChain::runDelay(const ClipFx& fx, float* stereo, size_t frames) {
    const size_t maxLen = delay_[0].size();
    if (maxLen < 8) return;
    const size_t len = std::max<size_t>(
        1, std::min(maxLen - 1, (size_t)(fx.delayMs * 0.001 * rate_)));
    const double fb = std::max(0.0, std::min(0.92, fx.delayFeedback));
    const double mix = std::max(0.0, std::min(1.0, fx.delayMix));
    for (size_t i = 0; i < frames; ++i) {
        for (int ch = 0; ch < 2; ++ch) {
            size_t readPos = (delayPos_ + maxLen - len) % maxLen;
            double delayed = delay_[ch][readPos];
            // A gentle low pass in the feedback path: repeats get darker, which
            // is what a real room does and what stops the delay turning harsh.
            delayLp_[ch] = delayLp_[ch] * 0.65 + delayed * 0.35;
            double wet = delayLp_[ch];
            delay_[ch][delayPos_] = (float)(stereo[i * 2 + ch] + wet * fb);
            stereo[i * 2 + ch] = (float)(stereo[i * 2 + ch] * (1.0 - mix * 0.5) + wet * mix);
        }
        delayPos_ = (delayPos_ + 1) % maxLen;
    }
}

void ClipFxChain::runReverb(const ClipFx& fx, float* stereo, size_t frames) {
    const double room = kOffsetRoom + fx.reverbRoom * kScaleRoom;
    const double damp = std::max(0.0, std::min(0.95, fx.reverbDamp)) * 0.4;
    const double damp1 = damp, damp2 = 1.0 - damp;
    const double wet = std::max(0.0, std::min(1.0, fx.reverbWet));
    const double dry = 1.0 - wet * 0.6;
    const double width = std::max(0.0, std::min(1.0, fx.reverbWidth));
    const double wet1 = wet * (width * 0.5 + 0.5), wet2 = wet * ((1.0 - width) * 0.5);
    for (size_t i = 0; i < frames; ++i) {
        double in = (stereo[i * 2] + stereo[i * 2 + 1]) * kFixedGain;
        double out[2] = {0.0, 0.0};
        for (int ch = 0; ch < 2; ++ch) {
            for (int c = 0; c < 8; ++c) {
                auto& buf = comb_[ch][c];
                if (buf.empty()) continue;
                size_t& pos = combPos_[ch][c];
                double y = buf[pos];
                combStore_[ch][c] = y * damp2 + combStore_[ch][c] * damp1;
                buf[pos] = (float)(in + combStore_[ch][c] * room);
                if (++pos >= buf.size()) pos = 0;
                out[ch] += y;
            }
            for (int a = 0; a < 4; ++a) {
                auto& buf = allpass_[ch][a];
                if (buf.empty()) continue;
                size_t& pos = allpassPos_[ch][a];
                double bufout = buf[pos];
                double y = -out[ch] + bufout;
                buf[pos] = (float)(out[ch] + bufout * 0.5);
                if (++pos >= buf.size()) pos = 0;
                out[ch] = y;
            }
        }
        const double l = stereo[i * 2], r = stereo[i * 2 + 1];
        stereo[i * 2] = (float)(l * dry + out[0] * wet1 + out[1] * wet2);
        stereo[i * 2 + 1] = (float)(r * dry + out[1] * wet1 + out[0] * wet2);
    }
}

void ClipFxChain::runDynamics(const ClipFx& fx, float* stereo, size_t frames) {
    const double attack = std::exp(-1.0 / (std::max(0.1, fx.compAttackMs) * 0.001 * rate_));
    const double release = std::exp(-1.0 / (std::max(1.0, fx.compReleaseMs) * 0.001 * rate_));
    const double thr = dbToGain(fx.compThresholdDb);
    const double ratio = std::max(1.0, fx.compRatio);
    const double makeup = dbToGain(fx.compMakeupDb);
    const double ceiling = dbToGain(std::min(0.0, fx.limiterCeilingDb));
    const double limRelease = std::exp(-1.0 / (0.05 * rate_));
    for (size_t i = 0; i < frames; ++i) {
        double peak = std::max(std::fabs(stereo[i * 2]), std::fabs(stereo[i * 2 + 1]));
        if (fx.compOn) {
            compEnv_ = peak > compEnv_ ? attack * compEnv_ + (1.0 - attack) * peak
                                       : release * compEnv_ + (1.0 - release) * peak;
            double want = 1.0;
            if (compEnv_ > thr) {
                double over = compEnv_ / thr;
                want = std::pow(over, 1.0 / ratio - 1.0);
            }
            compGain_ += (want - compGain_) * 0.25;
            for (int ch = 0; ch < 2; ++ch) stereo[i * 2 + ch] = (float)(stereo[i * 2 + ch] * compGain_ * makeup);
        }
        if (fx.limiterOn) {
            // Instant pull-down, slow release: the ceiling is never crossed and
            // the gain does not pump between words.
            double g = 1.0;
            if (peak > ceiling && peak > 0.0) g = ceiling / peak;
            limitGain_ = g < limitGain_ ? g : limitGain_ * limRelease + g * (1.0 - limRelease);
            if (limitGain_ < 1.0)
                for (int ch = 0; ch < 2; ++ch) stereo[i * 2 + ch] = (float)(stereo[i * 2 + ch] * limitGain_);
        }
    }
}

void ClipFxChain::process(const ClipFx& fx, float* stereo, size_t frames) {
    if (!prepared_) prepare(rate_);
    if (!fx.anyOn() || frames == 0) return;

    // 1. Cleanup: the rumble goes first so nothing downstream amplifies it.
    if (fx.highPassOn) {
        for (int ch = 0; ch < 2; ++ch) hp_[ch].set(3, fx.highPassHz, 0.0, 0.707, rate_);
        for (size_t i = 0; i < frames; ++i)
            for (int ch = 0; ch < 2; ++ch) stereo[i * 2 + ch] = (float)hp_[ch].run(stereo[i * 2 + ch]);
    }

    // 2. Denoise: a slow floor follower, and the amount the user picks is taken
    // off above it. A steady hiss drops; speech stays.
    if (fx.denoiseOn && fx.denoiseAmount > 0.001) {
        const double amt = std::max(0.0, std::min(1.0, fx.denoiseAmount));
        for (size_t i = 0; i < frames; ++i) {
            double peak = std::max(std::fabs(stereo[i * 2]), std::fabs(stereo[i * 2 + 1]));
            // Follow the quiet parts quickly and the loud parts slowly: the
            // result is an estimate of the noise bed under the voice.
            // Reach the bed in about 25 ms, then hold: a floor that rises too
            // slowly never learns the hiss and the denoiser does nothing.
            // A fast follower: it settles on the bed within a few milliseconds,
            // which is what makes the amount audible on the first word.
            noiseFloor_ += (peak - noiseFloor_) * (peak < noiseFloor_ ? 0.02 : 0.01);
            double g = 1.0;
            if (peak > 1e-6 && noiseFloor_ > 0.0) {
                double ratio = std::min(1.0, noiseFloor_ / peak);
                g = 1.0 - amt * ratio * 0.9;
            }
            for (int ch = 0; ch < 2; ++ch) stereo[i * 2 + ch] = (float)(stereo[i * 2 + ch] * g);
        }
    }

    // 3. Gate: a hard floor for silence between sentences, with a soft knee so
    // it does not chatter.
    if (fx.gateOn) {
        const double thr = dbToGain(fx.gateDb);
        const double atk = std::exp(-1.0 / (0.002 * rate_));
        const double rel = std::exp(-1.0 / (0.120 * rate_));
        for (size_t i = 0; i < frames; ++i) {
            double peak = std::max(std::fabs(stereo[i * 2]), std::fabs(stereo[i * 2 + 1]));
            gateEnv_ = peak > gateEnv_ ? atk * gateEnv_ + (1.0 - atk) * peak
                                       : rel * gateEnv_ + (1.0 - rel) * peak;
            double want = gateEnv_ > thr ? 1.0 : 0.0;
            if (gateEnv_ > thr * 0.7 && gateEnv_ <= thr) want = 0.5;
            gateGain_ += (want - gateGain_) * 0.01;
            for (int ch = 0; ch < 2; ++ch) stereo[i * 2 + ch] = (float)(stereo[i * 2 + ch] * gateGain_);
        }
    }

    // 4. De-esser: a band pass around the sibilance and a gain that only moves
    // when that band is louder than the rest.
    if (fx.deEssOn && fx.deEssAmount > 0.001) {
        for (int ch = 0; ch < 2; ++ch) deEss_[ch].set(5, 6500.0, 0.0, 1.2, rate_);
        const double amt = std::max(0.0, std::min(1.0, fx.deEssAmount));
        for (size_t i = 0; i < frames; ++i) {
            double peak = std::max(std::fabs(stereo[i * 2]), std::fabs(stereo[i * 2 + 1]));
            double band = std::fabs(deEss_[0].run(stereo[i * 2]));
            double g = 1.0;
            if (peak > 1e-5 && band > peak * 0.35) g = 1.0 - amt * 0.6;
            for (int ch = 0; ch < 2; ++ch) stereo[i * 2 + ch] = (float)(stereo[i * 2 + ch] * g);
        }
    }

    // 5. Equalizer.
    // A shelf or a peak needs a gain to do anything; a high pass, low pass,
    // band pass or notch is a shape on its own, so it runs at 0 dB.
    auto bandActive = [](const EqBand& b) {
        if (!b.on) return false;
        if (b.kind >= 3) return true;
        return std::fabs(b.gainDb) > 0.01;
    };
    bool anyEq = false;
    for (const auto& b : fx.eq)
        if (bandActive(b)) anyEq = true;
    if (anyEq) {
        for (int ch = 0; ch < 2; ++ch)
            for (int b = 0; b < 4; ++b)
                if (bandActive(fx.eq[b]))
                    eq_[ch][b].set(fx.eq[b].kind, fx.eq[b].freq, fx.eq[b].gainDb, fx.eq[b].q, rate_);
        for (size_t i = 0; i < frames; ++i)
            for (int ch = 0; ch < 2; ++ch) {
                double x = stereo[i * 2 + ch];
                for (int b = 0; b < 4; ++b)
                    if (bandActive(fx.eq[b])) x = eq_[ch][b].run(x);
                stereo[i * 2 + ch] = (float)x;
            }
    }

    // 6. Dynamics, 7. space, 8. protection.
    if (fx.compOn || fx.limiterOn) runDynamics(fx, stereo, frames);
    if (fx.delayOn && fx.delayMix > 0.001) runDelay(fx, stereo, frames);
    if (fx.reverbOn && fx.reverbWet > 0.001) runReverb(fx, stereo, frames);
    if (fx.limiterOn) {
        const double ceiling = dbToGain(std::min(0.0, fx.limiterCeilingDb));
        for (size_t i = 0; i < frames * 2; ++i)
            stereo[i] = (float)std::max(-ceiling, std::min(ceiling, (double)stereo[i]));
    }
}

}  // namespace goby
