p = '/workspace/goby-native/src/ui/App.cpp'
s = open(p).read()

old = """            // The canvas toolbar over the preview."""
new = """            // An open inspector dropdown owns its items: choosing one applies it
            // and closes the list in the same click.
            for (const auto& d : dropItems_) {
                if (ev.x < d.x || ev.x >= d.x + d.w || ev.y < d.y || ev.y >= d.y + d.h) continue;
                if (d.action < 0) {
                    inspDrop_ = inspDrop_ == d.id ? -1 : d.id;
                } else {
                    pushUndo();
                    runAction(d.action);
                    inspDrop_ = -1;
                }
                dirty_ = true;
                return;
            }
            // The canvas toolbar over the preview."""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# close the dropdown when the pointer leaves the inspector
old2 = """            if (drag_ == Drag::InspScroll) {"""
new2 = """            // Leaving the panel closes an open list: nothing stays open behind
            // the user's back.
            if (inspDrop_ >= 0 && ev.x < width_ - L.rightW - 4) {
                inspDrop_ = -1;
                dirty_ = true;
            }
            if (drag_ == Drag::InspScroll) {"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)
open(p, 'w').write(s)
print('click ok')
