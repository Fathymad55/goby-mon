c='src/ui/App.cpp'
s=open(c).read()

# The title was written with the wrong number of letters: use the word itself.
old = 'p.textRight("\\u0627\\u0644\\u0628\\u0631\\u064a\\u0633\\u062a\\u0627\\u062a", px + pw - 16, py + 12, 14,'
if s.count(old) == 1:
    s = s.replace(old, 'p.textRight("البريسيتات", px + pw - 16, py + 12, 14,', 1)
    print('title fixed')
else:
    print('title pattern not found')

# Typed characters are code points, so they are stored as UTF-8: a plain char
# cast would cut an Arabic letter in half.
old2 = """                } else if (ev.ch >= 0x20) {
                    presetQuery_ += (char)ev.ch;
                }"""
assert s.count(old2) == 1
s = s.replace(old2, """                } else if (ev.ch >= 0x20) {
                    // A code point, written as UTF-8 so Arabic letters survive.
                    char32_t cp = ev.ch;
                    if (cp < 0x80) {
                        presetQuery_ += (char)cp;
                    } else if (cp < 0x800) {
                        presetQuery_ += (char)(0xC0 | (cp >> 6));
                        presetQuery_ += (char)(0x80 | (cp & 0x3F));
                    } else {
                        presetQuery_ += (char)(0xE0 | (cp >> 12));
                        presetQuery_ += (char)(0x80 | ((cp >> 6) & 0x3F));
                        presetQuery_ += (char)(0x80 | (cp & 0x3F));
                    }
                }""", 1)
open(c, 'w').write(s)
print('utf8 ok')
