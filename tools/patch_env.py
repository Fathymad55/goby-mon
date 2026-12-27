import io

p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# --- params -------------------------------------------------------------
s = s.replace(
'''        case (int)NumParam::AudioGain: *value = c->audioGain; *lo = 0; *hi = 2; *step = 0.01; return true;''',
'''        case (int)NumParam::AudioGain: *value = c->audioGain; *lo = 0; *hi = 2; *step = 0.01; return true;
        case (int)NumParam::Pan: *value = c->pan; *lo = -1; *hi = 1; *step = 0.01; return true;''', 1)
s = s.replace(
'''        case (int)NumParam::AudioGain: c->audioGain = std::max(0.0, std::min(2.0, v)); break;''',
'''        case (int)NumParam::AudioGain: c->audioGain = std::max(0.0, std::min(2.0, v)); break;
        case (int)NumParam::Pan: c->pan = std::max(-1.0, std::min(1.0, v)); break;''', 1)
s = s.replace(
'''        case (int)NumParam::AudioGain: return c.audioGain;''',
'''        case (int)NumParam::AudioGain: return c.audioGain;
        case (int)NumParam::Pan: return c.pan;''', 1)

helper = r'''namespace {

// Where the three envelope strips sit inside a clip. One definition, used by the
// drawing and by the hit testing, so a point is always where it looks.
struct EnvBands {
    bool on[3] = {false, false, false};   // volume, pan, speed
    int y[3] = {0, 0, 0};
    int h[3] = {0, 0, 0};
};

EnvBands envBandsFor(int y0, int ch, bool vol, bool pan, bool speed) {
    EnvBands b;
    int count = (vol ? 1 : 0) + (pan ? 1 : 0) + (speed ? 1 : 0);
    int nameH = std::min(13, std::max(10, ch / 3));
    int bodyH = ch - nameH;
    if (count == 0 || bodyH < 20) return b;
    int bandH = std::max(9, std::min(16, bodyH / (count + 1)));
    int y = y0 + ch - bandH * count;
    int idx = 0;
    if (vol) { b.on[0] = true; b.y[0] = y + idx * bandH; b.h[0] = bandH; ++idx; }
    if (pan) { b.on[1] = true; b.y[1] = y + idx * bandH; b.h[1] = bandH; ++idx; }
    if (speed) { b.on[2] = true; b.y[2] = y + idx * bandH; b.h[2] = bandH; ++idx; }
    return b;
}

double envValueFromY(int kind, int my, int by, int bh) {
    double f = 1.0 - (double)(my - by) / std::max(1, bh - 1);   // 0 at the bottom, 1 at the top
    f = std::max(0.0, std::min(1.0, f));
    if (kind == 0) return f * 2.0;                       // volume 0..2
    if (kind == 1) return f * 2.0 - 1.0;                 // pan -1..1, top = right
    return 0.1 * std::pow(80.0, f);                      // speed 0.1x..8x, log scale
}

int envYFromValue(int kind, double v, int by, int bh) {
    double f = 0.0;
    if (kind == 0) f = v / 2.0;
    else if (kind == 1) f = (v + 1.0) / 2.0;
    else f = std::log(std::max(0.1, v) / 0.1) / std::log(80.0);
    f = std::max(0.0, std::min(1.0, f));
    return by + (int)std::lround((1.0 - f) * (bh - 1));
}

} // namespace

void App::drawClipEnvelopes(Painter& p, const Clip& c, int x0, int y0, int cw, int ch) {
    EnvBands b = envBandsFor(y0, ch, showVolStrip_, showPanStrip_, showSpeedStrip_);
    const uint32_t kVolCol = rgb(0x7d, 0xe6, 0xa8);
    const uint32_t kPanCol = rgb(0xf0, 0xc2, 0x6a);
    const uint32_t kSpdCol = rgb(0xb8, 0xa8, 0xf0);
    for (int kind = 0; kind < 3; ++kind) {
        if (!b.on[kind]) continue;
        uint32_t col = kind == 0 ? kVolCol : (kind == 1 ? kPanCol : kSpdCol);
        p.fillRect(x0 + 1, b.y[kind], cw - 2, b.h[kind], withAlpha(0x000000u, 120));
        int mid = envYFromValue(kind, kind == 0 ? 1.0 : (kind == 1 ? 0.0 : 1.0), b.y[kind], b.h[kind]);
        p.hline(x0 + 1, x0 + cw - 1, mid, withAlpha(col, 60));
        auto valueAt = [&](double local) {
            if (kind == 0) return volumeAt(c, local);
            if (kind == 1) return panAt(c, local);
            double v = c.speed;
            if (!c.speedKeys.empty()) {
                v = c.speedKeys.front().speed;
                for (const auto& k : c.speedKeys)
                    if (local >= k.t) v = k.speed;
            }
            return v;
        };
        int steps = std::max(2, std::min(80, cw / 3));
        int prevX = x0 + 1;
        int prevY = envYFromValue(kind, valueAt(0.0), b.y[kind], b.h[kind]);
        for (int i = 1; i <= steps; ++i) {
            double local = c.duration * i / steps;
            int px2 = x0 + 1 + (cw - 2) * i / steps;
            int py2 = envYFromValue(kind, valueAt(local), b.y[kind], b.h[kind]);
            p.hline(std::min(prevX, px2), std::max(prevX, px2) + 1, py2, col);
            int lo = std::min(prevY, py2), hi = std::max(prevY, py2);
            for (int yy = lo; yy <= hi; ++yy) p.fillRect(prevX, yy, 1, 1, col);
            prevX = px2;
            prevY = py2;
        }
        auto drawPoints = [&](const std::vector<double>& times, const std::vector<double>& values) {
            for (size_t i = 0; i < times.size() && i < values.size(); ++i) {
                int px2 = x0 + 1 + (int)std::lround(cw * times[i] / std::max(1e-6, c.duration));
                int py2 = envYFromValue(kind, values[i], b.y[kind], b.h[kind]);
                p.fillRect(px2 - 2, py2 - 2, 5, 5, col);
            }
        };
        std::vector<double> ts, vs;
        if (kind == 0) {
            for (const auto& k : c.volKeys) { ts.push_back(k.t); vs.push_back(k.gain); }
        } else if (kind == 1) {
            for (const auto& k : c.panKeys) { ts.push_back(k.t); vs.push_back(k.pan); }
        } else {
            for (const auto& k : c.speedKeys) { ts.push_back(k.t); vs.push_back(k.speed); }
        }
        drawPoints(ts, vs);
    }
    // The fade curve, drawn over the strips so its length is visible at a glance.
    int top = y0 + 1;
    int fadeInPx = (int)std::lround(c.fadeIn * zoom_);
    int fadeOutPx = (int)std::lround(c.fadeOut * zoom_);
    if (fadeInPx > 1) {
        for (int i = 0; i < fadeInPx; ++i) {
            double t = (double)i / std::max(1, fadeInPx);
            double g = fadeCurveValue(c.fadeInCurve, t);
            int yy = top + (int)std::lround((1.0 - g) * (ch - 2));
            p.fillRect(x0 + i, yy, 1, 2, rgb(0xff, 0xff, 0xff));
        }
        p.fillRect(x0, top, 2, 10, rgb(0xff, 0xd0, 0x60));
    }
    if (fadeOutPx > 1) {
        for (int i = 0; i < fadeOutPx; ++i) {
            double t = (double)i / std::max(1, fadeOutPx);
            double g = fadeCurveValue(c.fadeOutCurve, t);
            int yy = top + (int)std::lround((1.0 - g) * (ch - 2));
            p.fillRect(x0 + cw - 1 - i, yy, 1, 2, rgb(0xff, 0xff, 0xff));
        }
        p.fillRect(x0 + cw - 2, top, 2, 10, rgb(0xff, 0xd0, 0x60));
    }
}

bool App::clipEnvelopeHit(const Clip& c, int x0, int y0, int cw, int ch, int mx, int my,
                          EnvDrag* kind, int* point) {
    EnvBands b = envBandsFor(y0, ch, showVolStrip_, showPanStrip_, showSpeedStrip_);
    for (int k = 0; k < 3; ++k) {
        if (!b.on[k]) continue;
        if (my < b.y[k] || my >= b.y[k] + b.h[k]) continue;
        std::vector<double> times;
        if (k == 0) {
            for (const auto& key : c.volKeys) times.push_back(key.t);
        } else if (k == 1) {
            for (const auto& key : c.panKeys) times.push_back(key.t);
        } else {
            for (const auto& key : c.speedKeys) times.push_back(key.t);
        }
        *kind = k == 0 ? EnvDrag::Volume : (k == 1 ? EnvDrag::Pan : EnvDrag::Speed);
        *point = -1;
        for (size_t i = 0; i < times.size(); ++i) {
            int px2 = x0 + 1 + (int)std::lround(cw * times[i] / std::max(1e-6, c.duration));
            if (std::abs(px2 - mx) <= 5) {
                *point = (int)i;
                return true;
            }
        }
        return true;   // a click in the band with no point adds one where it landed
    }
    return false;
}

void App::drawTimeline(Painter& p, const Layout& L) {'''

s = s.replace('void App::drawTimeline(Painter& p, const Layout& L) {', helper, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
