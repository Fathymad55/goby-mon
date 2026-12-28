#!/usr/bin/env python3
"""Pack /downloads/GobyMon-win into payload.bin for the Windows installer.

Format: b"GMSETUP1" + u32 count + per entry: u16 nameLen, name utf8 ('/' seps),
u64 size, bytes.
"""
import os
import struct
import sys

SRC = sys.argv[1] if len(sys.argv) > 1 else "/downloads/GobyMon-win"
OUT = sys.argv[2] if len(sys.argv) > 2 else "/workspace/goby-native/tools/installer/payload.bin"
SKIP = {"install.bat", "uninstall.bat"}

files = []
for root, dirs, names in os.walk(SRC):
    dirs.sort()
    for n in sorted(names):
        full = os.path.join(root, n)
        rel = os.path.relpath(full, SRC).replace(os.sep, "/")
        if rel in SKIP:
            continue
        files.append((rel, full))

with open(OUT, "wb") as f:
    f.write(b"GMSETUP1")
    f.write(struct.pack("<I", len(files)))
    for rel, full in files:
        name = rel.encode("utf-8")
        data = open(full, "rb").read()
        f.write(struct.pack("<H", len(name)))
        f.write(name)
        f.write(struct.pack("<Q", len(data)))
        f.write(data)
        print(f"  {rel:48s} {len(data):>9,}")
print(f"{len(files)} files -> {OUT} ({os.path.getsize(OUT):,} bytes)")
