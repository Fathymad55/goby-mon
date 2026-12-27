p = 'src/ui/Icons.h'
s = open(p, encoding='utf-8').read()
s = s.replace('''    Mask, Pen,
    Count''', '''    Mask, Pen, Help, Undo, Redo, Save, RedoArrow,
    Count''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/ui/Icons.cpp'
s = open(p, encoding='utf-8').read()
s = s.replace('''        default:
            break;''', '''        case Icon::Help:
            g.disc(8, 8, 6, false);
            g.line(6, 6, 8, 4);
            g.line(8, 4, 10, 6);
            g.line(10, 6, 8, 9);
            g.line(8, 9, 8, 10);
            g.fillRect(g.X(7.5), g.Y(11.5), std::max(1, (int)std::lround(g.s)),
                       std::max(1, (int)std::lround(g.s)), g.c);
            break;
        case Icon::Undo:
            g.line(4, 8, 12, 8);
            g.line(4, 8, 7, 5);
            g.line(4, 8, 7, 11);
            g.line(12, 8, 12, 12);
            break;
        case Icon::Redo:
        case Icon::RedoArrow:
            g.line(4, 8, 12, 8);
            g.line(12, 8, 9, 5);
            g.line(12, 8, 9, 11);
            g.line(4, 8, 4, 12);
            break;
        case Icon::Save:
            g.box(3, 3, 10, 10);
            g.line(6, 3, 6, 7);
            g.line(6, 7, 10, 7);
            g.line(5, 13, 11, 13);
            break;
        default:
            break;''', 1)
open(p, 'w', encoding='utf-8').write(s)

p = 'src/ui/App.cpp'
s = open(p, encoding='utf-8').read()

# one map from an action to the glyph it carries, so a menu entry and a button
# that do the same thing show the same icon
s = s.replace('''void App::drawDropdown(Painter& p, const Layout& L) {''', '''// One icon per action, used by the menus and by any button that runs the same
// action: the same job always shows the same glyph.
static Icon iconForAction(int action) {
    switch (action) {
        case ActSave: case ActSaveAs: case ActSaveTemplate: return Icon::Save;
        case ActLoad: case ActOpen: case ActLoadTemplate: return Icon::Folder;
        case ActExport: case ActExportGif: case ActExportMp3: case ActExportWav:
        case ActExportLut: case ActExportAss: return Icon::SecExport;
        case ActSplit: case ActRippleDelete: return Icon::Scissors;
        case ActDuplicate: case ActCopyFx: case ActPasteFxReplace: case ActPasteFxAdd:
            return Icon::Copy;
        case ActDelete: return Icon::Trash;
        case ActGroup: case ActUngroup: return Icon::Chain;
        case ActClipLock: return Icon::Lock;
        case ActAddText: case ActTextStyleFirst: return Icon::ItemText;
        case ActAddImage: return Icon::ItemImage;
        case ActAddKey: return Icon::Keyframe;
        case ActFreeze: return Icon::Freeze;
        case ActSettingsOpen: case ActThemeNext: return Icon::Settings;
        case ActZoomFit: return Icon::Fit;
        case ActSelectAll: case ActClearSel: return Icon::Select;
        case ActSafeAreas: return Icon::Eye;
        case ActScopes: return Icon::Waveform;
        case ActDetectBeats: return Icon::ItemAudio;
        case ActMaskKey: case ActMaskInvert: case ActMaskShapeFirst: return Icon::Mask;
        case ActToolModuleFirst: return Icon::ItemChart;
        case ActPlayPause: return Icon::Play;
        case ActUndo: return Icon::Undo;
        case ActRedo: return Icon::Redo;
        case ActHelp: case ActAbout: return Icon::Help;
        default: return Icon::Count;
    }
}

void App::drawDropdown(Painter& p, const Layout& L) {''', 1)

# the menu panel reserves an icon column
s = s.replace('''        int w = p.textWidth(it.label, 13) + 44;''',
              '''        int w = p.textWidth(it.label, 13) + 70;''', 1)
s = s.replace('''        p.textRight(it.label, px + panelW - 14, iy + 7, 13, it.enabled ? kText : kTextOff);''',
'''        // The icon sits on the reading side of the row, in the column the
        // panel reserves for it, so every menu lines up the same way.
        Icon gi = iconForAction(it.action);
        if (gi != Icon::Count)
            drawIcon(p, gi, px + panelW - 34, iy + 7, 14,
                     it.enabled ? kTextDim : rgb(0x4a, 0x52, 0x5c));
        p.textRight(it.label, px + panelW - 42, iy + 7, 13, it.enabled ? kText : kTextOff);''', 1)

# the header: a real mark, and an icon before each menu title
s = s.replace('''    p.fillRoundRect(width_ - 34, 12, 20, 20, 6, kAccent);
    p.fillRect(width_ - 27, 18, 6, 8, rgb(0x14, 0x18, 0x1d));''',
'''    p.fillRoundRect(width_ - 34, 12, 20, 20, 6, kAccent);
    drawIcon(p, Icon::Play, width_ - 32, 14, 16, kAccentText);''', 1)

old_menu = '''    int cursor = width_ - 300;
    for (int i = 0; i < (int)menus_.size(); ++i) {
        int w = p.textWidth(menus_[i].title, 12) + 22;
        bool open = (openMenu_ == i);
        if (open) p.fillRoundRect(cursor - w, 10, w, 24, 6, kPanelAlt);
        p.textCentered(menus_[i].title, cursor - w / 2, 15, 12, open ? kText : kTextDim);
        cursor -= w + 2;
    }'''
new_menu = '''    static const Icon menuIcons[7] = {Icon::Folder, Icon::Pen, Icon::Eye, Icon::ItemText,
                                      Icon::SecTools, Icon::SecExport, Icon::Help};
    int cursor = width_ - 300;
    for (int i = 0; i < (int)menus_.size(); ++i) {
        int w = p.textWidth(menus_[i].title, 12) + 40;
        bool open = (openMenu_ == i);
        if (open) p.fillRoundRect(cursor - w, 10, w, 24, 6, kPanelAlt);
        p.textCentered(menus_[i].title, cursor - w + 16 + (w - 16) / 2, 15, 12,
                       open ? kText : kTextDim);
        drawIcon(p, menuIcons[i % 7], cursor - 16, 16, 13, open ? kText : kTextDim);
        addHot(cursor - w, 10, w, 24, ActNone, false);
        cursor -= w + 2;
    }'''
assert old_menu in s
s = s.replace(old_menu, new_menu, 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok')
