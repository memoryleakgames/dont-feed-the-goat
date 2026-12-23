#!/usr/bin/env python3
"""Cuts the recorded sounds out of their source files and writes js/clips.js.

All recordings are CC0, by Joseph Sardin, from https://bigsoundbank.com (page: /x-s<id>.html).
Usage: tools/sounds.py <folder with the source files, named <id>.mp3>   (needs ffmpeg, numpy, soundfile)
"""
import base64, json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf

RATE = 44100
# name: list of (source id, from, to, fade out). A name with several cuts plays a different one each time.
CUTS = {
    "baa": [("0279", 0, 1.23, .1), ("0280", 0, 1.07, .1), ("1378", 0, .79, .08), ("1379", 0, .89, .08), ("1377", 1.42, 2.25, .1), ("1377", 10.72, 11.75, .12)],
    "burp": [("2364", 0, 2.1, .15), ("0242", 0, 1.32, .12), ("3254", 0, 1.35, .12), ("3250", 0, 1.5, .15)],
    "fart": [("1031", 0, 1.25, .1)],
    "toot": [("0240", 0, .44, .05), ("0241", 0, .34, .05)],
    "hay": [("0497", .15, .4, .05), ("0497", 2.17, 2.42, .05), ("0497", 4.82, 5.12, .05), ("0497", 5.51, 5.8, .05), ("0862", 8.96, 9.2, .05), ("0862", 11.66, 11.98, .05)],
    "crunch": [("1594", .22, .42, .05), ("1114", .39, .74, .06), ("0862", 13.69, 13.82, .03)],
    "step": [("0085", .08, .38, .08), ("0085", 1.11, 1.44, .08), ("0085", 3.91, 4.2, .08), ("0085", 5.61, 5.92, .08)],
    "clop": [("0498", .81, .95, .05), ("0498", 1.72, 1.99, .06), ("0496", 5.05, 5.18, .05), ("0496", 8.14, 8.27, .05)],
    "land": [("2452", .1, .55, .1), ("2453", .2, .75, .12)],
    "rock": [("1022", 1.69, 1.95, .1), ("1022", 13.21, 13.55, .1), ("1022", 14.93, 15.25, .12), ("1022", 16.52, 16.85, .12)],
    "anvil": [("3590", .19, 1.0, .6)],
    "belly": [("1280", .14, 1.6, .2)],
    "pee": [("1717", 5.0, 6.4, .35)],
    "splash": [("1529", .05, .8, .2), ("1519", .12, 1.0, .3)],
    "fuse": [("1306", 3, 3.9, .1)],
    "boom": [("1023", 0, 2.4, 1.2)],
    "whoof": [("1340", .02, 1.1, .5)],
    "lick": [("0238", .03, .85, .1)],
    "slurp": [("1244", .4, 1.0, .1)],
    "rope": [("3421", .12, 1.18, .15)],
    "bell": [("0294", .03, 1.1, .6)],
    "burst": [("0551", .01, .3, .1)],
    "gasp": [("3534", .05, .36, .06)],
    "ow": [("2361", .1, .55, .08)],
    "can": [("0116", .05, .78, .15)],
    "fizz": [("0230", .1, 1.6, .5)],
    "cork": [("0211", 0, .15, .06), ("0211", 1.4, 1.6, .06), ("0648", .22, .4, .06)],
    "cough": [("2183", .1, 1.2, .1), ("0488", 2.63, 3.36, .08)],
}


def load(folder, k, cache={}):
    if k not in cache:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(folder, k + ".mp3"), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], capture_output=True, check=True).stdout
        cache[k] = np.frombuffer(raw, "<f4").copy()
    return cache[k]


def cut(x, a, b, fade):
    y = x[int(a * RATE):int(b * RATE)].copy()
    y -= y.mean()
    n = max(1, int(fade * RATE)); y[-n:] *= np.linspace(1, 0, n) ** 1.5
    i = int(.004 * RATE); y[:i] *= np.linspace(0, 1, i)
    w = min(len(y), RATE // 10)  # even out the loudness: every clip's loudest tenth of a second ends up the same
    loud = np.sqrt(np.convolve(y ** 2, np.ones(w) / w, "valid").max())
    y *= .22 / max(loud, 1e-5)
    return np.tanh(y * 1.05) * .95 if abs(y).max() > .95 else y


def main():
    parts, table, t, gap = [], {}, 0.0, .12
    for name, cuts in CUTS.items():
        table[name] = []
        for k, a, b, f in cuts:
            y = cut(load(sys.argv[1], k), a, b, f)
            table[name].append([round(t, 3), round(len(y) / RATE, 3)])
            parts += [y, np.zeros(int(gap * RATE), "f4")]; t = sum(map(len, parts)) / RATE
    with tempfile.TemporaryDirectory() as d:
        sf.write(d + "/a.wav", np.concatenate(parts), RATE)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", d + "/a.wav", "-b:a", "72k", d + "/a.mp3"], check=True)
        data = open(d + "/a.mp3", "rb").read()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "clips.js")
    with open(out, "w") as o:
        o.write("/* Made by tools/sounds.py; do not edit. Recordings: CC0, Joseph Sardin, BigSoundBank.com. */\n")
        o.write("window.GI = window.GI || {};\nGI.CLIPS = { at: " + json.dumps(table) + ",\n  mp3: \"" + base64.b64encode(data).decode() + "\" };\n")
    print(f"{t:.1f} seconds, {os.path.getsize(out) // 1024} KB")


main()
