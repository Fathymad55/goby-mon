h='src/ui/App.h'
s=open(h).read()

# Actions for the presets panel.
old="    ActLightToggle, ActLightReset, ActLightColourFirst, ActLightColourLast = ActLightColourFirst + 5,"
assert s.count(old)==1
s=s.replace(old, old+"""
    ActPresetsOpen, ActPresetsClose, ActPresetTabFirst, ActPresetTabLast = ActPresetTabFirst + 7,
    ActPresetApplyFirst, ActPresetApplyLast = ActPresetApplyFirst + 11,""",1)

# Members and helpers.
old2="    bool previewFull_ = false;   // the picture alone, the whole window\n"
assert s.count(old2)==1
s=s.replace(old2, old2+"""    bool presetOpen_ = false;    // the preset library, over the frame
    int presetTab_ = 0;          // which group is showing
    std::string presetQuery_;    // what was typed into the search box
    std::vector<Preset> presets_;
    bool presetsLoaded_ = false;
""",1)

old3="    void drawInspector(Painter& p, const Layout& L);"
if s.count(old3)!=1:
    old3="    void drawInspector(Painter& p, const Layout& L);\n"
    assert s.count(old3)==1
s=s.replace(old3, old3+"    void drawPresetPanel(Painter& p, const Layout& L);\n    void ensurePresets();\n    void applyPreset(const Preset& preset);\n",1)
open(h,'w').write(s)
print('h ok')
