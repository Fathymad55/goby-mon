p = 'src/ui/App.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''    ActFadeLibSave = ActGroupBlendFirst + 32,
};''', '''    ActFadeLibSave = ActGroupBlendFirst + 32,
    // The mask: a shape, a preset, a key at the playhead.
    ActMaskShapeFirst = ActFadeLibSave + 4,     // + 0 none, 1 rect, 2 ellipse, 3 pen
    ActMaskPresetFirst = ActMaskShapeFirst + 8, // + preset
    ActMaskInvert = ActMaskPresetFirst + 8,
    ActMaskKey = ActMaskInvert + 4,
    ActMaskClearKeys = ActMaskKey + 4,
};''', 1)
s = s.replace('''        Gamma, Lift, Gain, AudioGain, FadeIn, FadeOut, Pan, GroupOpacity
    };''', '''        Gamma, Lift, Gain, AudioGain, FadeIn, FadeOut, Pan, GroupOpacity,
        MaskFeather, MaskOpacity
    };''', 1)
s = s.replace('''        InspScroll   // dragging the inspector's scrollbar
    };''', '''        InspScroll,  // dragging the inspector's scrollbar
        MaskBox      // dragging the mask inside the program monitor
    };''', 1)
s = s.replace('''    // Puts a library fade pair on the selection.
    void applyFadePreset(const FadePreset& fp);''', '''    // Puts a library fade pair on the selection.
    void applyFadePreset(const FadePreset& fp);
    // Moves the mask's centre, writing a key at the playhead when the mask has
    // motion, so a dragged mask is a keyframed mask.
    void setMaskCentre(Clip& c, double local, double cx, double cy);
    // A mask preset: a shape and a box that suit the shot.
    void applyMaskPreset(Clip& c, int preset);''', 1)
s = s.replace('''    int savedPresetCount_ = 0;''', '''    int savedPresetCount_ = 0;
    double maskDragGrabX_ = 0.0, maskDragGrabY_ = 0.0;''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
