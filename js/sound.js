/* The goat, the man, hooves, food and rocks are real recordings (js/clips.js); chimes, bubbles and rumbles are made in code.
   GI.snd.name() plays one; the shared Settings (sound on/off, volume) decide how loud. */
(function () {
  "use strict";
  const GI = (window.GI = window.GI || {});
  let ac, out;
  function wake() {
    if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); const g = ac.createGain(); wake.gain = g; out.connect(g).connect(ac.destination); level(); unpack(); } catch (e) { ac = null; }
    if (ac && ac.state !== "running") ac.resume().catch(() => {}); // Safari also says "interrupted", after a call
  }
  // Recordings: one MP3 holds them all, and GI.CLIPS.at says where each one starts and how long it lasts.
  let tape, last = {};
  function unpack() {
    if (tape || !GI.CLIPS) return;
    tape = {}; const s = atob(GI.CLIPS.mp3), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    ac.decodeAudioData(b.buffer, (d) => { tape.buf = d; }, () => {});
  }
  // Plays a recording, never the same version twice running, with the pitch nudged a little. False if it isn't ready, so a coded sound can stand in.
  function clip(name, { vol = 1, rate = 1, at = 0, vary = .06, which } = {}) {
    if (!ok()) return true;
    if (!tape || !tape.buf) return false;
    const list = GI.CLIPS.at[name]; let i = which ?? (Math.random() * list.length) | 0;
    if (which === undefined && list.length > 1 && i === last[name]) i = (i + 1) % list.length;
    last[name] = i;
    const s = ac.createBufferSource(), g = ac.createGain(), [t0, dur] = list[i];
    s.buffer = tape.buf; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = vol; s.connect(g).connect(out); s.start(ac.currentTime + at, t0, dur + .05);
    return true;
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
    // the man's voice, and a softer landing for people and goats
    gasp() { clip("gasp", { vol: .5, rate: .95, at: .25 }); }, cough() { clip("cough", { vol: .7, at: .35 }); }, land() { clip("land", { vol: .7 }) || GI.snd.thud(); }, bell() { clip("bell", { vol: .5, vary: 0 }); },
    wake, level,
    step() { if (clip("step", { vol: .4 })) return; hiss({ dur: .04, vol: .35, cut: 900 }); }, clop() { if (clip("clop", { vol: .45, rate: 1.25, vary: .12 })) return; hiss({ dur: .03, vol: .5, cut: 1900, type: "bandpass" }); },
    thud() { if (clip("rock", { vol: .9, rate: .8 })) { voice({ type: "sine", f: [90, 45], dur: .18, vol: .5, cut: 300 }); return; } hiss({ dur: .18, vol: 1.2, cut: 300 }); }, chip() { if (clip("rock", { vol: .9, rate: 1.15 })) { clip("anvil", { vol: .16, rate: 1.7 }); clip("rock", { vol: .4, at: .13 }); return; } hiss({ dur: .1, vol: .5, cut: 2600 }); note(1400, 0, .06, .1, "square"); hiss({ dur: .25, vol: .3, cut: 700, at: .06 }); },
    pick() { note(660, 0, .06, .1); }, put() { note(440, 0, .06, .08); }, swap() { voice({ type: "sine", f: [300, 540], dur: .16, vol: .2, cut: 2000 }); }, no() { voice({ type: "triangle", f: [190, 150], dur: .14, vol: .18, cut: 900 }); }, undo() { voice({ type: "sine", f: [560, 280], dur: .18, vol: .16, cut: 2000 }); },
    munch(who) { if (clip(who === "m" ? "crunch" : "hay", { vol: .8 })) { for (let i = 1; i < 4; i++) clip(who === "m" ? "crunch" : "hay", { vol: .8, at: i * .2 }); return; } for (let i = 0; i < 4; i++) hiss({ dur: .07, vol: .42, cut: 1300 + i * 120, at: i * .13 }); voice({ type: "sine", f: [240, 110], dur: .16, vol: .28, cut: 900, at: .56 }); },
    gulp() { voice({ type: "sine", f: [360, 120], dur: .22, vol: .4, cut: 900 }); note(1300, .22, .2, .1); }, rumble() { if (clip("belly", { vol: 1, rate: .85 })) return; voice({ type: "sine", f: [75, 52, 66], dur: .6, vol: .5, chop: 9, depth: .7, cut: 300 }); },
    burp() { if (clip("burp", { vol: 1.5, rate: .8 })) { voice({ type: "sine", f: [70, 85, 48], dur: .9, vol: .3, chop: 18, cut: 260 }); return; } voice({ f: [105, 135, 90, 64], dur: 1.15, vol: .55, chop: 26, depth: .55, cut: 900, q: 4, wob: .3 }); voice({ type: "square", f: [52, 60, 40], dur: 1.1, vol: .2, chop: 21, cut: 380 }); },
    fart() { if (clip("toot", { vol: 1.2, rate: .8, vary: .1 })) { clip("fart", { vol: 1.3, at: .3, vary: .1 }); clip("toot", { vol: 1, rate: 1.1, at: 1.35, vary: .2 }); return; } voice({ type: "square", f: [112, 84, 96, 58], dur: 1.25, vol: .36, chop: 37, depth: .9, cut: 520, q: 3, wob: .4 }); hiss({ dur: 1.2, vol: .08, cut: 1200, swell: .2 }); }, toot() { if (clip("toot", { vol: 1.1, vary: .12 })) return; voice({ type: "square", f: [165, 230, 260], dur: .5, vol: .32, chop: 31, depth: .8, cut: 760, q: 3 }); },
    baa() { if (clip("baa", { vol: .75, vary: .05 })) return; voice({ f: [330, 440, 400, 340], dur: .75, vol: .22, chop: 13, depth: .55, cut: 1700, q: 5, wob: .05 }); }, pee() { if (clip("pee", { vol: .6 })) return; hiss({ dur: 1.1, vol: .22, cut: 3600, type: "highpass", swell: .15 }); }, splash() { if (clip("splash", { vol: .8 })) return; hiss({ dur: .3, vol: .35, cut: 1600, swell: .1 }); },
    cool() { hiss({ dur: 1, vol: .32, cut: 4800, type: "highpass", swell: .08 }); }, fuse() { if (clip("fuse", { vol: .5 })) return; hiss({ dur: .75, vol: .16, cut: 5200, type: "highpass", swell: .8 }); },
    boom() { clip("boom", { vol: 1.1, rate: 1.1 }); hiss({ dur: .75, vol: .95, cut: 420 }); voice({ type: "sine", f: [110, 34], dur: .5, vol: .6, cut: 400 }); }, big() { clip("boom", { vol: 1.5, rate: .8 }); hiss({ dur: 1.5, vol: 1, cut: 300 }); voice({ type: "sine", f: [80, 24], dur: 1.1, vol: .8, cut: 300 }); hiss({ dur: 1.4, vol: .3, cut: 1500, at: .1 }); },
    rocket() { clip("fart", { vol: 1.1, rate: 1.25 }); hiss({ dur: 1.4, vol: .55, cut: 900, swell: .3 }); voice({ f: [70, 200, 430], dur: 1.3, vol: .24, chop: 40, depth: .5, cut: 1300 }); },
    fire() { if (clip("burp", { vol: .5, rate: .75 })) { clip("whoof", { vol: 1.5 }); hiss({ dur: 1.1, vol: .8, cut: 900, swell: .2 }); hiss({ dur: .9, vol: .3, cut: 2600, swell: .3 }); return; } hiss({ dur: 1, vol: .7, cut: 1100, swell: .25 }); voice({ f: [150, 230, 120], dur: .9, vol: .3, chop: 34, depth: .5, cut: 900, q: 3 }); }, blow() { voice({ type: "sine", f: [180, 620], dur: .7, vol: .22, cut: 1800, chop: 17, depth: .25 }); }, pop() { if (clip("burst", { vol: .7 })) return; hiss({ dur: .07, vol: .9, cut: 2600 }); note(720, 0, .06, .2, "sine"); },
    shake() { for (let i = 0; i < 5; i++) hiss({ dur: .07, vol: .3, cut: 2200, type: "bandpass", at: i * .11, swell: .4 }); },
    spray() { clip("can", { vol: .8 }); if (clip("fizz", { vol: .9, at: .08 })) { hiss({ dur: .7, vol: .28, cut: 3000, type: "highpass", swell: .1 }); return; } hiss({ dur: 1, vol: .4, cut: 3200, type: "highpass", swell: .1 }); },
    gush() { if (clip("fizz", { vol: 1, rate: .85 })) { hiss({ dur: 1.1, vol: .35, cut: 2400, type: "highpass", swell: .15 }); return; } hiss({ dur: 1.2, vol: .45, cut: 2600, type: "highpass", swell: .15 }); },
    cork() { if (clip("cork", { vol: 1 })) return; voice({ type: "sine", f: [300, 900], dur: .07, vol: .5, cut: 3000 }); }, slap() { voice({ type: "sine", f: [420, 90], dur: .22, vol: .4, cut: 1200 }); hiss({ dur: .08, vol: .5, cut: 900 }); },
    boing() { voice({ type: "triangle", f: [140, 420, 260, 520], dur: .42, vol: .34, chop: 22, depth: .35, cut: 1600 }); }, squish() { voice({ type: "sine", f: [260, 90, 180], dur: .24, vol: .4, cut: 900, chop: 30, depth: .5 }); hiss({ dur: .16, vol: .3, cut: 800 }); }, squash(who) { if (clip("land", { vol: 1.2 })) { who === "m" ? clip("ow", { vol: .5, rate: 1.1, at: .12 }) : clip("baa", { vol: .6, rate: 1.4, at: .12 }); return; } hiss({ dur: .2, vol: 1.2, cut: 320 }); voice({ type: "square", f: [700, 980, 520], dur: .3, vol: .13, cut: 2400, at: .08 }); },
    hum() { voice({ f: [58, 92, 74], dur: .8, vol: .4, chop: 48, depth: .7, cut: 520 }); }, clang(soft) { if (clip("anvil", { vol: soft ? .16 : .4, rate: soft ? .75 : .9 })) { if (soft) clip("rock", { vol: .5, rate: .7 }); return; } note(523, 0, .5, .14, "square"); note(1245, 0, .7, .12); note(1871, .01, .5, .07); hiss({ dur: .06, vol: .6, cut: 3200 }); }, lick() { if (clip("lick", { vol: .8, rate: 1.2 })) return; voice({ type: "sine", f: [240, 900], dur: .3, vol: .26, cut: 2400 }); }, slurp() { if (clip("slurp", { vol: .6 })) return; voice({ type: "sine", f: [880, 200], dur: .34, vol: .3, cut: 2000, chop: 24, depth: .4 }); }, creak() { if (clip("rope", { vol: .7 })) return; voice({ f: [170, 120, 190], dur: .4, vol: .16, chop: 19, depth: .8, cut: 900, q: 5 }); hiss({ dur: .1, vol: .5, cut: 700, at: .3 }); },
    float() { voice({ type: "sine", f: [260, 520, 440, 560], dur: 1.6, vol: .2, chop: 7, depth: .3, cut: 1800 }); }, deflate() { if (clip("fart", { vol: 1, rate: 1.6 })) return; voice({ type: "square", f: [420, 300, 120], dur: .7, vol: .24, chop: 42, depth: .9, cut: 1200, q: 3, wob: .4 }); },
    gold() { note(988, 0, .09, .2); note(1319, .09, .35, .2); }, plop() { voice({ type: "sine", f: [520, 160], dur: .12, vol: .35, cut: 1200 }); note(1319, .18, .2, .12); },
    singe(who) { hiss({ dur: .8, vol: .32, cut: 4500, type: "highpass" }); if (who === "m" ? clip("ow", { vol: .7 }) : clip("baa", { vol: .8, rate: 1.35 })) return; voice({ type: "triangle", f: [420, 760, 380], dur: .4, vol: .2, cut: 2500, chop: 11, depth: .3 }); },
    win() { clip("baa", { vol: .55, at: .55 }); [523, 659, 784, 1047].forEach((f, i) => note(f, i * .12, i === 3 ? .5 : .2, .22)); },
  };
  ML.input.settings.onChange(level);
})();
