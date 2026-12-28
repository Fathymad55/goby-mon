#!/usr/bin/env python3
"""Build a minimal Camtasia .tscproj probe from a known-good 2025 sample.

Derived from a real Camtasia 2025.0.1 project (version "9.0"), so every field
shape comes from a file TechSmith itself wrote. We only patch geometry, timing
and the source reference, and drop the 4K thumbnail/autosave metadata.

usage: make-tscproj-probe.py SAMPLE.tscproj OUT.tscproj MEDIA_NAME WIDTH HEIGHT FPS FRAMES
"""
import json, sys, copy, datetime

sample, out, media, W, H, FPS, FRAMES = sys.argv[1:8]
W, H, FPS, FRAMES = int(W), int(H), int(FPS), int(FRAMES)

d = json.load(open(sample))
d = copy.deepcopy(d)

d["title"] = "goby-probe"
d["description"] = "goby-mon native probe"
d["author"] = "goby-mon"
d["width"] = float(W)
d["height"] = float(H)
d["videoFormatFrameRate"] = FPS

stamp = datetime.datetime.now().strftime("%Y%m%dT%H%M%S")

# one source, pointing at the media file that sits next to this project
src = d["sourceBin"][0]
src["id"] = 1
src["src"] = media
src["rect"] = [0, 0, W, H]
src["lastMod"] = stamp
st = src["sourceTracks"][0]
st["range"] = [0, FRAMES]
st["editRate"] = FPS
st["trackRect"] = [0, 0, W, H]
st["sampleRate"] = "48000"
st["bitDepth"] = 24
st["numChannels"] = 2
st["metaData"] = media
src["metadata"] = {"timeAdded": stamp + ".000000"}
d["sourceBin"] = [src]

# one clip on the first track, empty second track (video + audio tracks)
er = d["editRate"]
dur = int(round(FRAMES / FPS * er))
media0 = d["timeline"]["sceneTrack"]["scenes"][0]["csml"]["tracks"][0]["medias"][0]
media0["id"] = 4
media0["start"] = 0
media0["duration"] = dur
media0["mediaStart"] = 0
media0["mediaDuration"] = dur
media0["scalar"] = 1
media0["video"]["id"] = 5
media0["video"]["src"] = 1
media0["video"]["trackNumber"] = 0
media0["video"]["attributes"] = {"ident": media.rsplit(".", 1)[0]}
media0["audio"]["id"] = 6
media0["audio"]["src"] = 1
media0["audio"]["trackNumber"] = 1
media0["audio"]["start"] = 0
media0["audio"]["duration"] = dur
media0["audio"]["mediaStart"] = 0
media0["audio"]["mediaDuration"] = dur
media0["audio"]["attributes"]["ident"] = ""

tracks = d["timeline"]["sceneTrack"]["scenes"][0]["csml"]["tracks"]
tracks[0] = {"trackIndex": 0, "medias": [media0]}
tracks[1] = {"trackIndex": 1, "medias": []}
d["timeline"]["trackAttributes"] = d["timeline"]["trackAttributes"][:2]

meta = d["metadata"]
meta.pop("AutoSaveFile", None)
meta.pop("ProjectThumbnail", None)
meta["Title"] = "goby-probe"
meta["Date"] = datetime.datetime.now().strftime("%Y-%m-%d %I:%M:%S %p")
meta["IsAutoSave"] = {"type": "bool", "value": False}
meta["IsStandalone"] = {"type": "bool", "value": True}

json.dump(d, open(out, "w"), indent=1)
print("wrote", out, "sources=1 clips=1 duration_s=", round(FRAMES / FPS, 3))
