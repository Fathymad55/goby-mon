p = 'src/ui/App.h'
s = open(p, encoding='utf-8').read()

# ---- actions -------------------------------------------------------------
s = s.replace('''    ActMaskClearKeys = ActMaskKey + 4,
};''', '''    ActMaskClearKeys = ActMaskKey + 4,
    // Import, the media bin and the rows that act on a bin item.
    ActImportMedia,          // video or audio from disk
    ActImportTextFile,       // a text file into timed caption clips
    ActBinInsertHere,        // the bin's selection onto the timeline
    ActBinRemove,            // drop it from the bin, not from the timeline
    ActBinFocusSearch,
};''', 1)

# ---- media items ---------------------------------------------------------
s = s.replace('''    // A mask preset: a shape and a box that suit the shot.''', '''    // One file in the media bin: what it is, how long it is, and whether the
    // file is still on disk.
    struct MediaItem {
        std::string path;
        std::string name;
        int kind = 0;          // 0 video, 1 audio, 2 image, 3 text
        double duration = 0.0;
        bool missing = false;
        int uses = 0;          // how many clips in the project use it
    };
    std::vector<MediaItem> mediaBin_;
    int mediaSel_ = -1;
    std::string mediaQuery_;
    bool mediaSearchFocus_ = false;
    // Rebuilds the bin from the project, keeping files that were imported but
    // are not on the timeline yet.
    void refreshMediaBin();
    void addToBin(const std::string& path, int kind, double duration);
    // Puts a bin item on a track at a time; returns the new clip index or -1.
    int insertMedia(const std::string& path, int kind, int track, double at);
    // The track a new item of this kind belongs on, or -1.
    int trackForKind(int kind) const;
    void importPath(const std::string& path);
    // A mask preset: a shape and a box that suit the shot.''', 1)

s = s.replace('''        MaskBox      // dragging the mask inside the program monitor''',
'''        MaskBox,     // dragging the mask inside the program monitor
        MediaItem    // dragging a file out of the media bin onto a track''', 1)

s = s.replace('''    int openMenu_ = -1;''', '''    int openMenu_ = -1;
    // Right-click menu on a bin row: where it opened, and on which row.
    int binMenuRow_ = -1;
    int binMenuX_ = 0, binMenuY_ = 0;
    int dragMedia_ = -1;''', 1)
open(p, 'w', encoding='utf-8').write(s)
print('ok header')
