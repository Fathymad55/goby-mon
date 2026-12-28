h='src/ui/App.h'
s=open(h).read()
a="    std::vector<Preset> presets_;\n"
assert s.count(a)==1
s=s.replace(a, a+"    std::vector<Preset> presetRows_;   // the presets the visible rows stand for\n",1)
open(h,'w').write(s)

c='src/ui/App.cpp'
s=open(c).read()

# Actions for the panel.
old="        case ActLightToggle: {"
assert s.count(old)==1
s=s.replace(old, """        case ActPresetsOpen:
            presetOpen_ = true;
            ensurePresets();
            dirty_ = true;
            break;
        case ActPresetsClose:
            presetOpen_ = false;
            dirty_ = true;
            break;
        case ActPresetTabFirst:
        case ActPresetTabFirst + 1:
        case ActPresetTabFirst + 2:
        case ActPresetTabFirst + 3:
        case ActPresetTabFirst + 4:
        case ActPresetTabFirst + 5:
        case ActPresetTabFirst + 6:
        case ActPresetTabFirst + 7:
            presetTab_ = std::max(0, std::min(7, action - ActPresetTabFirst));
            dirty_ = true;
            break;
        case ActPresetApplyFirst:
        case ActPresetApplyFirst + 1:
        case ActPresetApplyFirst + 2:
        case ActPresetApplyFirst + 3:
        case ActPresetApplyFirst + 4:
        case ActPresetApplyFirst + 5:
        case ActPresetApplyFirst + 6:
        case ActPresetApplyFirst + 7:
        case ActPresetApplyFirst + 8:
        case ActPresetApplyFirst + 9:
        case ActPresetApplyFirst + 10:
        case ActPresetApplyFirst + 11: {
            int which = action - ActPresetApplyFirst;
            if (which >= 0 && which < (int)presetRows_.size()) applyPreset(presetRows_[which]);
            presetOpen_ = false;
            dirty_ = true;
            break;
        }
        case ActLightToggle: {""",1)

# Keys while the panel is open: Esc closes, typing searches, backspace deletes.
old2="""        case InputEvent::KeyDown: {
            // The picture on its own: F takes the whole window, Esc gives it back."""
assert s.count(old2)==1
s=s.replace(old2, """        case InputEvent::KeyDown: {
            // The preset panel owns the keyboard while it is open.
            if (presetOpen_) {
                if (ev.key == Key::Escape) {
                    presetOpen_ = false;
                } else if (ev.key == Key::Delete || ev.key == Key::Unknown && ev.ch == 8) {
                    presetQuery_.clear();
                } else if (ev.ch >= 0x20) {
                    presetQuery_ += (char)ev.ch;
                }
                dirty_ = true;
                break;
            }
            // The picture on its own: F takes the whole window, Esc gives it back.""",1)
open(c,'w').write(s)
print('ok')
