p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# 1. draw the strips inside the clip, after the waveform block -------------
anchor = '''            // Waveform in the body band, never under the name strip.'''
assert anchor in s
s = s.replace(anchor, '''            // The three envelope strips and the fade curve, drawn last so they
            // sit on top of the picture band and never under the name strip.
            drawClipEnvelopes(p, c, x0, cy, cw, ch);

            // Waveform in the body band, never under the name strip.''', 1)

# 2. actions ---------------------------------------------------------------
anchor2 = '''    if (action >= ActToolModuleFirst && action < ActToolModuleFirst + 32) {'''
assert anchor2 in s
new_actions = '''    if (action == ActStripVolume) showVolStrip_ = !showVolStrip_;
    else if (action == ActStripPan) showPanStrip_ = !showPanStrip_;
    else if (action == ActStripSpeed) showSpeedStrip_ = !showSpeedStrip_;
    else if (action >= ActBlendFirst && action < ActBlendFirst + 24) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            c->blend = action - ActBlendFirst;
        }
    } else if (action == ActClipLock) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            c->locked = !c->locked;
        }
    } else if (action == ActCopyFx) {
        copyEffects();
    } else if (action == ActPasteFxReplace) {
        pasteEffects(true);
    } else if (action == ActPasteFxAdd) {
        pasteEffects(false);
    } else if (action == ActFadeCurveIn || action == ActFadeCurveOut) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            FadeCurve& f = action == ActFadeCurveIn ? c->fadeInCurve : c->fadeOutCurve;
            f = (FadeCurve)(((int)f + 1) % (int)FadeCurve::Count);
        }
    } else if (action >= ActFadePresetShort && action <= ActFadePresetSoft) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            int which = action - ActFadePresetShort;
            // One tap sets both ends: a length and a shape, audio or picture.
            static const double kLengths[4] = {0.25, 0.6, 1.5, 1.0};
            static const FadeCurve kCurves[4] = {FadeCurve::Linear, FadeCurve::SCurve,
                                                 FadeCurve::EaseOut, FadeCurve::EaseIn};
            c->fadeIn = std::min(kLengths[which], c->duration * 0.5);
            c->fadeOut = c->fadeIn;
            c->fadeInCurve = kCurves[which];
            c->fadeOutCurve = kCurves[which];
        }
    }
'''
s = s.replace(anchor2, new_actions + anchor2, 1)

# 3. copy / paste ----------------------------------------------------------
anchor3 = '''void App::drawClipEnvelopes(Painter& p, const Clip& c, int x0, int y0, int cw, int ch) {'''
assert anchor3 in s
copy_paste = '''void App::copyEffects() {
    // The whole stack of an element: its grade, its effects, its blend, its pan
    // and its fades. One object, so pasting cannot pick up half of it.
    Clip* c = selectedClip();
    if (!c) return;
    fxClipboard_ = Clip();
    fxClipboard_.grade = c->grade;
    fxClipboard_.blend = c->blend;
    fxClipboard_.audioGain = c->audioGain;
    fxClipboard_.pan = c->pan;
    fxClipboard_.panKeys = c->panKeys;
    fxClipboard_.volKeys = c->volKeys;
    fxClipboard_.fadeIn = c->fadeIn;
    fxClipboard_.fadeOut = c->fadeOut;
    fxClipboard_.fadeInCurve = c->fadeInCurve;
    fxClipboard_.fadeOutCurve = c->fadeOutCurve;
    fxClipboard_.glow = c->glow;
    fxClipboard_.motionBlur = c->motionBlur;
    fxCopied_ = true;
    exportStatus_ = "تم نسخ التأثيرات";
}

void App::pasteEffects(bool replace) {
    if (!fxCopied_) {
        exportStatus_ = "مفيش تأثيرات منسوخة";
        return;
    }
    // Every selected clip takes it, on any track and of any type: the fields
    // that do not apply to a type are simply never read by that type.
    int pasted = 0;
    auto applyTo = [&](Clip& c) {
        pushUndo();
        if (replace) {
            c.grade = fxClipboard_.grade;
            c.blend = fxClipboard_.blend;
            c.audioGain = fxClipboard_.audioGain;
            c.pan = fxClipboard_.pan;
            c.panKeys = fxClipboard_.panKeys;
            c.volKeys = fxClipboard_.volKeys;
            c.fadeIn = fxClipboard_.fadeIn;
            c.fadeOut = fxClipboard_.fadeOut;
            c.fadeInCurve = fxClipboard_.fadeInCurve;
            c.fadeOutCurve = fxClipboard_.fadeOutCurve;
            c.glow = fxClipboard_.glow;
            c.motionBlur = fxClipboard_.motionBlur;
        } else {
            // Add: the strongest of each effect wins and nothing the target had is
            // lost, so a paste never quietly erases work.
            const Grade& g = fxClipboard_.grade;
            auto pick = [](double a, double b) { return std::fabs(a) >= std::fabs(b) ? a : b; };
            c.grade.exposure = pick(c.grade.exposure, g.exposure);
            c.grade.contrast = pick(c.grade.contrast, g.contrast);
            c.grade.saturation = pick(c.grade.saturation, g.saturation);
            c.grade.temperature = pick(c.grade.temperature, g.temperature);
            c.grade.blur = std::max(c.grade.blur, g.blur);
            c.grade.glow = std::max(c.grade.glow, g.glow);
            c.grade.vignette = std::max(c.grade.vignette, g.vignette);
            c.grade.grain = std::max(c.grade.grain, g.grain);
            c.grade.pixelate = std::max(c.grade.pixelate, g.pixelate);
            if (g.keyTolerance > 0.0) c.grade.keyTolerance = std::max(c.grade.keyTolerance, g.keyTolerance);
            if (!g.lutPath.empty()) c.grade.lutPath = g.lutPath;
            c.pan = c.pan == 0.0 ? fxClipboard_.pan : c.pan;
            if (c.volKeys.empty()) c.volKeys = fxClipboard_.volKeys;
            if (c.panKeys.empty()) c.panKeys = fxClipboard_.panKeys;
            c.fadeIn = std::max(c.fadeIn, fxClipboard_.fadeIn);
            c.fadeOut = std::max(c.fadeOut, fxClipboard_.fadeOut);
            c.glow = std::max(c.glow, fxClipboard_.glow);
            c.motionBlur = std::max(c.motionBlur, fxClipboard_.motionBlur);
        }
        ++pasted;
    };
    if (!selIds_.empty()) {
        for (const auto& id : selIds_) {
            int ti = -1, ci = -1;
            if (Clip* c = model_.findById(id, &ti, &ci)) {
                if (model_.locked(ti)) continue;
                applyTo(*c);
            }
        }
    } else if (Clip* c = selectedClip()) {
        if (!c->locked) applyTo(*c);
    }
    exportStatus_ = replace ? "تم لزق التأثيرات (استبدال)" : "تم لزق التأثيرات (إضافة)";
    dirty_ = true;
    (void)pasted;
}

'''
s = s.replace(anchor3, copy_paste + anchor3, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
