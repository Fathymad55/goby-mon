h='src/ui/App.h'
s=open(h).read()
a="    bool presetOpenForTest() const { return presetOpen_; }\n"
assert s.count(a)==1
s=s.replace(a, a+"""    // Every control the last draw registered, one per line: x y w h action.
    // This is how the manual round finds a control by name instead of guessing
    // where it is on screen.
    std::string hotsDumpForTest() {
        width_ = 1600;
        height_ = 900;
        resizeFramebufferForTest(width_, height_);
        dirty_ = true;
        draw();
        std::string out;
        for (const auto& h : hots_)
            out += std::to_string(h.x) + " " + std::to_string(h.y) + " " +
                   std::to_string(h.w) + " " + std::to_string(h.h) + " " +
                   std::to_string(h.action) + "\\n";
        return out;
    }
""",1)
open(h,'w').write(s)
print('h ok')

p='src/main.cpp'
s=open(p).read()
old='''        else if (a == "--preview-full") startPreviewFull = true;'''
assert s.count(old)==1
s=s.replace(old, '''        else if (a == "--preview-full") startPreviewFull = true;
        else if (a == "--dump-hots") dumpHots = true;''',1)
old2='''    bool startPreviewFull = false; // --preview-full: the picture alone at start'''
assert s.count(old2)==1
s=s.replace(old2, old2+"\n    bool dumpHots = false;         // --dump-hots: print every control and exit",1)
old3='''    if (startPreviewFull) app.setPreviewFullForTest(true);'''
assert s.count(old3)==1
s=s.replace(old3, '''    if (startPreviewFull) app.setPreviewFullForTest(true);
    if (dumpHots) {
        // The controls the interface registers, so a manual round can click them
        // by name. With a clip selected, so the clip's own controls are there too.
        app.selectFirstClipForTest();
        fputs(app.hotsDumpForTest().c_str(), stdout);
        return 0;
    }''',1)
open(p,'w').write(s)
print('main ok')
