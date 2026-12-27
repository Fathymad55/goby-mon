p = 'CMakeLists.txt'
s = open(p, encoding='utf-8').read()
s = s.replace('  src/core/Settings.cpp\n', '  src/core/Settings.cpp\n  src/core/FadePresets.cpp\n', 1)
open(p, 'w', encoding='utf-8').write(s)

# ===================== App.h ==============================================
p = 'src/ui/App.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''    ActAnimPresetApplyFirst = ActAnimPresetSaveFirst + 4,
};''', '''    ActAnimPresetApplyFirst = ActAnimPresetSaveFirst + 4,
    // A fade from the library, by index, and the button that saves the current
    // pair as a new one. After every fixed action so nothing shifts.
    ActFadeLibFirst = ActAnimPresetApplyFirst + 8,   // + 0..31
    ActGroupBlendFirst = ActFadeLibFirst + 32,       // + blend mode
    ActFadeLibSave = ActGroupBlendFirst + 32,
};''', 1)
s = s.replace('''        Gamma, Lift, Gain, AudioGain, FadeIn, FadeOut, Pan
    };''', '''        Gamma, Lift, Gain, AudioGain, FadeIn, FadeOut, Pan, GroupOpacity
    };''', 1)
s = s.replace('''    int inspectorScroll_ = 0;     // pixels scrolled inside the inspector''',
'''    int inspectorScroll_ = 0;     // pixels scrolled inside the inspector
    // The fade shelf: the four built-in pairs, plus whatever the user saved.
    std::vector<FadePreset> fadePresets_;
    int savedPresetCount_ = 0;''', 1)
open(p, 'w', encoding='utf-8').write(s)

# ===================== App.cpp ============================================
p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# includes
import re
old_inc = '#include "core/Project.h"\n'
assert old_inc in s
s = s.replace(old_inc, old_inc + '#include "core/FadePresets.h"\n', 1)

# load the library at boot: next to the settings load
old = '''    if (base.empty()) base = executableDir() + "goby-export";'''
assert old in s
s = s.replace(old, '''    // The fade shelf is per install, not per project, so a saved pair is
    // there for the next video too.
    fadePresets_ = defaultFadePresets();
    loadFadePresets(defaultFadePresetsPath(), fadePresets_);
''' + old, 1)

# ---- actions -------------------------------------------------------------
old = '''    } else if (action >= ActFadePresetShort && action <= ActFadePresetSoft) {'''
new = '''    } else if (action >= ActFadeLibFirst && action < ActFadeLibFirst + 32) {
        int index = action - ActFadeLibFirst;
        if (index >= 0 && index < (int)fadePresets_.size()) {
            const FadePreset& fp = fadePresets_[index];
            pushUndo();
            applyFadePreset(fp);
            exportStatus_ = "انتقال: " + fp.name;
        }
    } else if (action == ActFadeLibSave) {
        if (Clip* c = selectedClip()) {
            pushUndo();
            FadePreset fp;
            ++savedPresetCount_;
            fp.name = fadePresetSafeName(c->name);
            if (fp.name.empty()) fp.name = "مخصص";
            fp.name += " " + std::to_string(savedPresetCount_);
            fp.audio = c->kind == TrackKind::Audio || c->type == ClipType::Audio;
            fp.in = c->fadeIn;
            fp.out = c->fadeOut;
            fp.curve = c->fadeInCurve;
            fadePresets_.push_back(fp);
            saveFadePresets(defaultFadePresetsPath(), fadePresets_);
            exportStatus_ = "تم حفظ الانتقال في المكتبة: " + fp.name;
        }
    } else if (action >= ActGroupBlendFirst && action < ActGroupBlendFirst + 32) {
        Clip* c = selectedClip();
        if (c && c->group != 0) {
            pushUndo();
            model_.fxFor(c->group).blend = action - ActGroupBlendFirst;
            exportStatus_ = "دمج المجموعة: " + std::to_string(action - ActGroupBlendFirst);
        }
    } else if (action >= ActFadePresetShort && action <= ActFadePresetSoft) {'''
assert old in s
s = s.replace(old, new, 1)

# ---- applyFadePreset helper (one implementation for the shelf) ----------
old = '''void App::handleEvent(const InputEvent& ev) {'''
assert old in s
s = s.replace(old, '''// Puts a library pair on every selected clip, so a multi-selection gets the
// same fade at both ends without opening the numbers.
void App::applyFadePreset(const FadePreset& fp) {
    auto applyTo = [&fp](Clip& c) {
        double half = std::max(0.05, c.duration * 0.5);
        c.fadeIn = std::min(fp.in, half);
        c.fadeOut = std::min(fp.out, half);
        c.fadeInCurve = fp.curve;
        c.fadeOutCurve = fp.curve;
    };
    int done = 0;
    if (!selIds_.empty()) {
        for (const auto& id : selIds_)
            if (Clip* c = model_.findById(id)) {
                if (c->locked) continue;
                applyTo(*c);
                ++done;
            }
    }
    if (done == 0) {
        if (Clip* c = selectedClip()) {
            if (c->locked) return;
            applyTo(*c);
        }
    }
    dirty_ = true;
}

''' + old, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
