#!/usr/bin/env python3
"""Minimal XWD -> PNG converter (ImageMagick here has no xwd delegate)."""
import struct
import sys
from PIL import Image


def convert(src, dst):
    data = open(src, "rb").read()
    hdr = struct.unpack(">25I", data[:100])
    header_size, version = hdr[0], hdr[1]
    depth, width, height = hdr[3], hdr[4], hdr[5]
    byte_order, bpp, bpl = hdr[7], hdr[11], hdr[12]
    rmask, gmask, bmask = hdr[14], hdr[15], hdr[16]
    ncolors = hdr[19]
    offset = header_size + ncolors * 12
    if version != 7:
        raise SystemExit(f"unsupported xwd version {version}")
    bytes_per_pixel = bpl // width if width else 0
    if bytes_per_pixel not in (3, 4):
        raise SystemExit(f"unsupported bpp {bpp} bpl {bpl}")
    px = data[offset:offset + bpl * height]
    if len(px) < bpl * height:
        px = px + bytes(bpl * height - len(px))
    endian = "<" if byte_order == 0 else ">"  # XWD: 0 = LSBFirst, 1 = MSBFirst
    per_row = bpl // 4
    words = struct.unpack(f"{endian}{per_row * height}I", px)

    def shift_of(mask):
        if mask == 0:
            return 0, 0
        s = 0
        while not (mask >> s) & 1:
            s += 1
        bits = 0
        while (mask >> (s + bits)) & 1:
            bits += 1
        return s, bits

    rs, rb = shift_of(rmask)
    gs, gb = shift_of(gmask)
    bs, bb = shift_of(bmask)
    out = bytearray(width * height * 3)
    o = 0
    for y in range(height):
        row = words[y * per_row:(y + 1) * per_row]
        for x in range(width):
            v = row[x]
            out[o] = ((v & rmask) >> rs) * 255 // ((1 << rb) - 1) if rb else 0
            out[o + 1] = ((v & gmask) >> gs) * 255 // ((1 << gb) - 1) if gb else 0
            out[o + 2] = ((v & bmask) >> bs) * 255 // ((1 << bb) - 1) if bb else 0
            o += 3
    Image.frombytes("RGB", (width, height), bytes(out)).save(dst)
    print(f"{dst}: {width}x{height}, depth {depth}, bpp {bpp}")


if __name__ == "__main__":
    convert(sys.argv[1], sys.argv[2])
