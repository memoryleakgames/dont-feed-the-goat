/* Every sound is made in code. GI.snd.name() plays one; the shared Settings (sound on/off, volume) decide how loud. */
(function () {
  "use strict";
  const GI = (window.GI = window.GI || {});
  let ac, out;
  function wake() {
    if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); const g = ac.createGain(); wake.gain = g; out.connect(g).connect(ac.destination); level(); } catch (e) { ac = null; }
    if (ac && ac.state === "suspended") ac.resume();
  }
  function level() { if (wake.gain) { const s = ML.input.settings.get(); wake.gain.gain.value = s.sound ? s.volume : 0; } }
  const ok = () => ac && ac.state === "running" && ML.input.settings.get().sound;
  // A wobbly voice: the pitch slides from f0 to f1 while a slower square wave chops it (that's the flutter).
  function voice({ type = "sawtooth", f = [120, 70], dur = .9, vol = .5, chop = 0, depth = .6, cut = 800, q = 1, wob = .25, at = 0 }) {
    if (!ok()) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(), n = 10;
    o.type = type; o.frequency.setValueAtTime(f[0], t);
    for (let i = 1; i <= n; i++) { const k = i / n * (f.length - 1), a = Math.min(f.length - 2, k | 0); o.frequency.linearRampToValueAtTime((f[a] + (f[a + 1] - f[a]) * (k - a)) * (1 + (Math.random() - .5) * (chop ? wob : 0)), t + dur * i / n); }
    l.type = "lowpass"; l.frequency.setValueAtTime(cut, t); l.frequency.linearRampToValueAtTime(cut * .6, t + dur); l.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .025); g.gain.setValueAtTime(vol, t + dur * .75); g.gain.linearRampToValueAtTime(0, t + dur);
    if (chop) { const m = ac.createOscillator(), mg = ac.createGain(); m.type = "square"; m.frequency.setValueAtTime(chop, t); m.frequency.linearRampToValueAtTime(chop * .5, t + dur); mg.gain.setValueAtTime(vol * depth, t); mg.gain.setValueAtTime(vol * depth, t + dur * .75); mg.gain.linearRampToValueAtTime(0, t + dur); m.connect(mg).connect(g.gain); m.start(t); m.stop(t + dur); }
    o.connect(l).connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  function hiss({ dur = .2, vol = .5, cut = 1000, type = "lowpass", at = 0, swell = 0 }) {
    if (!ok()) return;
    const n = (ac.sampleRate * dur) | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    for (let i = 0; i < n; i++) { const u = i / n; d[i] = (Math.random() * 2 - 1) * (u < swell ? u / swell : (1 - u) / (1 - swell)); }
    s.buffer = b; f.type = type; f.frequency.value = cut; g.gain.value = vol; s.connect(f).connect(g).connect(out); s.start(ac.currentTime + at);
  }
  const note = (f, at, dur = .22, vol = .2, type = "triangle") => voice({ type, f: [f, f], dur, vol, cut: 4500, at });
  GI.snd = {
    wake, level,
    step() { hiss({ dur: .04, vol: .35, cut: 900 }); }, clop() { hiss({ dur: .03, vol: .5, cut: 1900, type: "bandpass" }); },
    thud() { hiss({ dur: .18, vol: 1.2, cut: 300 }); }, chip() { hiss({ dur: .1, vol: .5, cut: 2600 }); note(1400, 0, .06, .1, "square"); hiss({ dur: .25, vol: .3, cut: 700, at: .06 }); },
    pick() { note(660, 0, .06, .1); }, put() { note(440, 0, .06, .08); }, swap() { voice({ type: "sine", f: [300, 540], dur: .16, vol: .2, cut: 2000 }); }, no() { voice({ type: "triangle", f: [190, 150], dur: .14, vol: .18, cut: 900 }); }, undo() { voice({ type: "sine", f: [560, 280], dur: .18, vol: .16, cut: 2000 }); },
    munch() { for (let i = 0; i < 4; i++) hiss({ dur: .07, vol: .42, cut: 1300 + i * 120, at: i * .13 }); voice({ type: "sine", f: [240, 110], dur: .16, vol: .28, cut: 900, at: .56 }); },
    gulp() { voice({ type: "sine", f: [360, 120], dur: .22, vol: .4, cut: 900 }); note(1300, .22, .2, .1); }, rumble() { voice({ type: "sine", f: [75, 52, 66], dur: .6, vol: .5, chop: 9, depth: .7, cut: 300 }); },
    burp() { voice({ f: [105, 135, 90, 64], dur: 1.15, vol: .55, chop: 26, depth: .55, cut: 900, q: 4, wob: .3 }); voice({ type: "square", f: [52, 60, 40], dur: 1.1, vol: .2, chop: 21, cut: 380 }); },
    fart() { voice({ type: "square", f: [112, 84, 96, 58], dur: 1.25, vol: .36, chop: 37, depth: .9, cut: 520, q: 3, wob: .4 }); hiss({ dur: 1.2, vol: .08, cut: 1200, swell: .2 }); }, toot() { voice({ type: "square", f: [165, 230, 260], dur: .5, vol: .32, chop: 31, depth: .8, cut: 760, q: 3 }); },
    baa() { voice({ f: [330, 440, 400, 340], dur: .75, vol: .22, chop: 13, depth: .55, cut: 1700, q: 5, wob: .05 }); }, pee() { hiss({ dur: 1.1, vol: .22, cut: 3600, type: "highpass", swell: .15 }); }, splash() { hiss({ dur: .3, vol: .35, cut: 1600, swell: .1 }); },
    cool() { hiss({ dur: 1, vol: .32, cut: 4800, type: "highpass", swell: .08 }); }, fuse() { hiss({ dur: .75, vol: .16, cut: 5200, type: "highpass", swell: .8 }); },
    boom() { hiss({ dur: .75, vol: .95, cut: 420 }); voice({ type: "sine", f: [110, 34], dur: .5, vol: .6, cut: 400 }); }, big() { hiss({ dur: 1.5, vol: 1, cut: 300 }); voice({ type: "sine", f: [80, 24], dur: 1.1, vol: .8, cut: 300 }); hiss({ dur: 1.4, vol: .3, cut: 1500, at: .1 }); },
    rocket() { hiss({ dur: 1.4, vol: .55, cut: 900, swell: .3 }); voice({ f: [70, 200, 430], dur: 1.3, vol: .24, chop: 40, depth: .5, cut: 1300 }); },
    fire() { hiss({ dur: 1, vol: .7, cut: 1100, swell: .25 }); voice({ f: [150, 230, 120], dur: .9, vol: .3, chop: 34, depth: .5, cut: 900, q: 3 }); }, blow() { voice({ type: "sine", f: [180, 620], dur: .7, vol: .22, cut: 1800, chop: 17, depth: .25 }); }, pop() { hiss({ dur: .07, vol: .9, cut: 2600 }); note(720, 0, .06, .2, "sine"); },
    boing() { voice({ type: "triangle", f: [140, 420, 260, 520], dur: .42, vol: .34, chop: 22, depth: .35, cut: 1600 }); }, squish() { voice({ type: "sine", f: [260, 90, 180], dur: .24, vol: .4, cut: 900, chop: 30, depth: .5 }); hiss({ dur: .16, vol: .3, cut: 800 }); }, squash() { hiss({ dur: .2, vol: 1.2, cut: 320 }); voice({ type: "square", f: [700, 980, 520], dur: .3, vol: .13, cut: 2400, at: .08 }); },
    hum() { voice({ f: [58, 92, 74], dur: .8, vol: .4, chop: 48, depth: .7, cut: 520 }); }, clang() { note(523, 0, .5, .14, "square"); note(1245, 0, .7, .12); note(1871, .01, .5, .07); hiss({ dur: .06, vol: .6, cut: 3200 }); }, lick() { voice({ type: "sine", f: [240, 900], dur: .3, vol: .26, cut: 2400 }); }, slurp() { voice({ type: "sine", f: [880, 200], dur: .34, vol: .3, cut: 2000, chop: 24, depth: .4 }); }, creak() { voice({ f: [170, 120, 190], dur: .4, vol: .16, chop: 19, depth: .8, cut: 900, q: 5 }); hiss({ dur: .1, vol: .5, cut: 700, at: .3 }); },
    float() { voice({ type: "sine", f: [260, 520, 440, 560], dur: 1.6, vol: .2, chop: 7, depth: .3, cut: 1800 }); }, deflate() { voice({ type: "square", f: [420, 300, 120], dur: .7, vol: .24, chop: 42, depth: .9, cut: 1200, q: 3, wob: .4 }); },
    gold() { note(988, 0, .09, .2); note(1319, .09, .35, .2); }, plop() { voice({ type: "sine", f: [520, 160], dur: .12, vol: .35, cut: 1200 }); note(1319, .18, .2, .12); },
    singe() { hiss({ dur: .8, vol: .32, cut: 4500, type: "highpass" }); voice({ type: "triangle", f: [420, 760, 380], dur: .4, vol: .2, cut: 2500, chop: 11, depth: .3 }); },
    win() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * .12, i === 3 ? .5 : .2, .22)); voice({ f: [330, 440, 350], dur: .7, vol: .16, chop: 13, depth: .55, cut: 1700, q: 5, wob: .05, at: .55 }); },
  };
  ML.input.settings.onChange(level);
})();
