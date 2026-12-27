/* Don't Feed the Goat: playing, menus, saving. The rules live in js/rules.js; this file shows what they decide. */
(function () {
  "use strict";
  const GI = window.GI, R = GI.rules, LV = GI.LEVELS, FX = GI.fx, snd = GI.snd, A = GI.actors, set = ML.input.settings;
  const $ = (id) => document.getElementById(id), now = () => performance.now() / 1000;
  const ORDER = ["pick", "dyn", "beans", "water", "hot", "gum", "mag", "rope", "soda", "hole"], NAME = { pick: "Pickaxe", dyn: "Dynamite", beans: "Beans", water: "Water", hot: "Hot sauce", gum: "Gum", mag: "Magnet", rope: "Rope", soda: "Soda", hole: "Portable hole" };
  const MINES = ["Mine 1: the hungry one", "Mine 2: the cold one", "Mine 3: the old machine room", "Mine 4: the fizzy one"], PER = 10;
  const TIP = {
    pick: "Tap dirt to chip it, or tap the goat to feed it.", dyn: "Tap a glowing spot to blow it up, or tap the goat to feed it.",
    beans: "Tap yourself to eat the beans, or tap the goat to feed it.", water: "Tap lava to cool a little, or tap the goat to feed it.",
    hot: "Tap ice to melt it, or tap the goat to feed it.", gum: "Tap a loose boulder to stick it in place, or tap the goat to feed it.",
    mag: "Tap a crate in your row to pull it over, or tap the goat to feed it.", rope: "Tap a drop to hang the rope down it, or tap the goat to feed it.",
    soda: "Tap a boulder or crate beside you to spray it away, or tap the goat to feed it.", hole: "Tap a wall or the floor to put the hole there, or tap the goat to feed it.",
  };

  // ---------- saving ----------
  const store = ML.save.create({ game: "gi", version: 1, build: "1.0", check: (d) => Array.isArray(d.done) && Array.isArray(d.gold) });
  const fresh = () => ({ lv: 0, open: 0, done: [], gold: [], moves: [], story: false });
  const loaded = store.load();
  let data = Object.assign(fresh(), loaded.data || {});
  for (let i = PER; i < LV.length; i += PER) if (data.done[i - 1]) data.open = Math.max(data.open, i); // finished a mine before the next one was added
  const top = () => (window.GI_ALL ? LV.length - 1 : data.open); // GI_ALL: a test copy with every level unlocked
  const save = () => { if (loaded.status !== "newer") store.write(data); };

  // ---------- state ----------
  let lv = 0, S, hist = [], sel = null, cur = -1, busy = false, run = 0, fast = false, ready = false;
  let V; // what's on screen while events play: { g, m, k, au, wait }
  let lid = 0; // how far the strip of text on top reaches down, in blocks
  let sharp = 3200, slow = 0, frames = 0, seen = 0, before = 0, was = 0; // canvas width limit; it drops on machines that can’t keep up
  let mode = "pc", small = false, T = 60, D = 1, shake = 0, dirty = true, msgTimer = 0, nameTimer = 0;
  let W0 = [0, 0, 10, 7]; // the part of the board on screen, in blocks: left, top, width, height
  const still = () => set.reducedMotion();
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const wait = (s) => new Promise((r) => setTimeout(r, fast ? 0 : s * 1000));

  function puppet(who, p) { return { who, x: p[0], y: p[1], f: 1, do: "idle", t0: 0, dur: 0, plump: 0, crispy: false }; }
  function snap() { // put the screen exactly where the rules say things are
    const mf = V ? V.m.f : 1;
    V = { g: S.g, m: puppet("man", S.m), k: puppet("goat", S.k), au: S.au && S.au.slice(), wait: S.wait };
    V.m.f = mf; V.k.f = S.f; V.m.plump = S.full ? 1 : 0; V.k.plump = S.belly.length;
    if (S.lost) { const a = S.lost === "m" ? V.m : V.k; a.crispy = !S.flat; a.do = S.flat ? "flat" : "crispy"; }
    V.m.do = rest(V.m); V.fly = [];
    dirty = true;
  }
  function rest(a) { // what a puppet does when it's left alone
    if (a.do === "crispy" || a.do === "flat") return a.do;
    const x = Math.round(a.x), y = Math.round(a.y);
    return a.who === "man" && R.at(V, x, y) === "h" && !R.solid(R.at(V, x, y + 1)) ? "hang" : "idle";
  }
  function acting(a, what, dur, extra) { a.do = what; a.t0 = now(); a.dur = dur || 0; Object.assign(a, extra || {}); }

  // ---------- layout: one arrangement each for upright, sideways and big screens ----------
  const c0 = $("c0"), c1 = $("c1"), c2 = $("c2");
  function layout() {
    const safe = document.documentElement.classList.contains("ml-tv") ? Math.min(innerWidth, innerHeight) * .05 : 0;
    const pad = getComputedStyle($("notch")), inset = ["Left", "Top", "Right", "Bottom"].map((k) => parseFloat(pad["padding" + k]) || 0); // notch and home bar
    const vw = innerWidth - safe * 2 - inset[0] - inset[2], vh = innerHeight - safe * 2 - inset[1] - inset[3], ts = { normal: 1, large: 1.25, tv: 1.6 }[set.get().text] || 1;
    mode = vw < vh * .95 && vw < 600 ? "up" : vh < 560 ? "sd" : "pc"; small = mode !== "pc";
    let v; lid = 0;
    if (mode === "up") {
      const s = vh < 700 ? .86 : 1, q = Math.min(ts, 1.2);
      T = Math.min(vw / (R.W - 1), (vh - (vh < 700 ? 340 : 400)) / (R.H - 1)); W0 = [.5, .5, R.W - 1, R.H - 1];
      v = { h: 27, f: 15 * q, fs: 13 * q, fg: 22, gap: 11 * s, g2: 8, ih: 88 * s, ic: 56 * s, bh: 50 * s, bi: 28, rd: 14, c: 0 };
    } else if (mode === "sd") {
      const bh = Math.max(44, Math.min(66, (vh - 34) / 5)), q = Math.min(ts, 1.15);
      v = { h: 17 * q, f: 14 * q, fs: 12 * q, fg: 13 * q, gap: 8, g2: vh < 330 ? 4 : 7, ih: bh, ic: bh * .8, bh, bi: bh * .52, rd: 12, c: Math.max(58, bh * 1.12), cr: Math.max(72, bh * 1.25) };
      // The rock runs to the edges of the screen. Only the cave has to stay clear of the buttons.
      const box = cave(), l = inset[0] + safe + v.c + 14, r = inset[2] + safe + v.cr + 14, w = innerWidth - l - r;
      T = Math.min(w / (box[2] - box[0] + .3), vh / (box[3] - box[1] + .75), 120);
      const w0 = innerWidth / T, h0 = innerHeight / T;
      W0 = [(box[0] + box[2]) / 2 - (l + w / 2) / T, (box[1] + box[3]) / 2 - (inset[1] + safe + vh / 2) / T, w0, h0];
    } else {
      // Tablets, computers and TVs: the same, with one row of buttons along the bottom (two on an upright tablet) and a strip of text on top.
      const two = vw < 900, big = ts > 1 ? 1.15 : 1, g = two ? 10 : Math.max(6, vw * .007), bh = Math.max(60, Math.min(190, vh * .088)) * big;
      const bw = Math.min(bh * 1.3, (vw - 28 - 11 * g) / (two ? 6.2 : 10.8)), f = Math.max(15, bh * .23) * (ts > 1.3 && vw > 1000 ? 1.12 : 1), top = Math.max(50, two || ts > 1 ? f * 2.5 + 24 : f * 1.25 + 26), low = (two ? 2 : 1) * (bh + g) + 14;
      const box = cave(), w = innerWidth - inset[0] - inset[2] - safe * 2 - 28, h = vh - top - low;
      v = { h: f * 1.5, f, fs: Math.max(12, f * .85), fg: Math.min(bh * .24, bw * .19), fb: Math.max(11.5, Math.min(bh * .19, bw * .165)), gap: g, g2: g, ih: bh, ic: bh * .62, bh, bw, bi: bh * .5, rd: bh * .2, c: 0 };
      T = Math.min(w / (box[2] - box[0] + .3), h / (box[3] - box[1] + .5), vh / 5.2);
      W0 = [(box[0] + box[2]) / 2 - (inset[0] + safe + 14 + w / 2) / T, (box[1] + box[3]) / 2 - .05 - (inset[1] + safe + top + h / 2) / T, innerWidth / T, innerHeight / T]; lid = top / T;
      document.body.style.setProperty("--low", low + "px");
    }
    v.t = T;
    for (const k in v) document.body.style.setProperty("--" + k, v[k] + "px");
    const title = document.body.classList.contains("at-title");
    document.body.className = mode + (mode === "pc" && vw < 900 ? " two" : "") + (title ? " at-title" : "");
    const L = $("pl"), Q = $("pr"), P = mode === "up" ? [["hd"], ["tip", "its", "act", "sys"]] : mode === "sd" ? [["me", "its"], ["act", "un"]] : [["hd", "tip"], ["sys", "its", "act"]];
    P[0].forEach((id) => L.append($(id))); P[1].forEach((id) => Q.append($(id)));
    if (mode === "sd") $("b").append($("tip"), $("hd")); else $("sys").append(...(mode === "pc" ? ["me", "un", "re"] : ["un", "re", "me"]).map($));
    $("b").style.width = W0[2] * T + "px"; $("b").style.height = W0[3] * T + "px"; FX.top = W0[1] + lid;
    D = Math.min(devicePixelRatio || 1, 3, (small ? 2600 : sharp) / (W0[2] * T));
    for (const c of [c0, c1, c2]) { c.width = Math.round(W0[2] * T * D); c.height = Math.round(W0[3] * T * D); }
    A.load(small ? "lo" : "hi"); dirty = true;
    if (S) { scene(); ui(); }
    if (title) titleScene();
  }
  function cave() { // the open part of this level: left, top, right, bottom
    const o = [9, 6, 1, 1];
    (S ? LV[lv].map : ["", ".........."]).forEach((r, y) => [...r].forEach((c, x) => { if (c !== "#") { o[0] = Math.min(o[0], x); o[1] = Math.min(o[1], y); o[2] = Math.max(o[2], x + 1); o[3] = Math.max(o[3], y + (c === "l" ? .75 : 1)); } }));
    return o;
  }
  function unit(c) { const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(T * D, 0, 0, T * D, -W0[0] * T * D, -W0[1] * T * D); return x; }
  function scene() { GI.mine.scene(unit(c0), LV[lv], T * D, W0); dirty = true; }

  // ---------- drawing ----------
  function board(t) {
    if (dirty) { GI.mine.blocks(unit(c1), V.g); dirty = false; }
    const c = unit(c2), m = V.m, k = V.k, quiet = still();
    if (shake > 0) { if (set.get().shake && !quiet) c.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake = Math.max(0, shake * .9 - .003); }
    c.save(); GI.mine.clipCave(c, V.g); GI.lava.draw(c, V.g, quiet ? t * .4 : t, T * D); c.restore();
    GI.mine.flag(c, S.ex, quiet ? 1 : t);
    if (V.au) { const stuck = !R.open(V.g[R.idx(Math.round(V.au[0]), Math.round(V.au[1]))]); GI.mine.nugget(c, V.au[0] + .5, V.au[1] + (stuck ? .5 : .78), stuck ? 1 : .9, t, stuck); }
    GI.mine.ropes(c, V.g, quiet ? 0 : t);
    for (const a of [m, k]) a.oy = !a.air && a.do !== "walk" && R.at(V, Math.round(a.x), Math.round(a.y)) === "b" ? -.44 : 0; // sitting on a bubble
    V.g.forEach((v, i) => { if (v === "b" && !(V.hide === i)) { const x = i % R.W, y = (i / R.W) | 0; GI.mine.bubble(c, x, y, quiet ? 0 : t, [m, k].some((a) => a.oy && Math.round(a.x) === x && Math.round(a.y) === y)); } });
    const near = Math.abs(m.x - k.x) < .4 && Math.abs(m.y - k.y) < .4 && k.do !== "rocket" && k.do !== "jet" && k.do !== "float";
    m.ox = near ? -.22 : 0; k.ox = near ? .2 : 0;
    A.draw(c, m, t, small, quiet); A.draw(c, k, t, small, quiet);
    for (const f of V.fly || []) f.c === "b" ? GI.mine.bubble(c, f.x, f.y, t, false, f.s) : f.c === "gold" ? GI.mine.nugget(c, f.x + .5, f.y + .78, .9 * (f.s ?? 1), t, false) : GI.mine.piece(c, f.c, f.x, f.y, f.turn, f.s);
    if (V.tongue) { const q = V.tongue; for (const [w, col] of [[.2, "#8e2a4a"], [.13, "#f0708f"], [.04, "#ffb3c4"]]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); for (let i = 0; i <= 16; i++) c.lineTo(q.x0 + (q.x1 - q.x0) * i / 16, q.y0 + (q.y1 - q.y0) * i / 16 + Math.sin(i * .9 - t * 22) * .035 * Math.sin(i / 16 * Math.PI) - (w === .04 ? .02 : 0)); c.stroke(); } }
    const gas = []; V.g.forEach((v, i) => { if (v === "g") gas.push([i % R.W, (i / R.W) | 0]); });
    if (gas.length) FX.gas(c, gas, quiet ? 0 : t);
    if (!busy) bubbles(c, t);
    if (!busy && !S.lost && !S.won) spots(c, t);
    FX.draw(c, t);
  }
  function bubbles(c, t) { // what's in the goat
    const b = S.belly, x = V.k.x + .5 + (V.k.ox || 0) - .05 * V.k.f, y = Math.max(W0[1] + lid + .42, V.k.y - .62), r = small ? .33 : .28;
    const ring = (px, py, q) => { c.fillStyle = "#241423"; c.strokeStyle = "#ffcf5c"; c.lineWidth = .05; c.beginPath(); c.arc(px, py, q, 0, 7); c.fill(); c.stroke(); };
    const txt = (s, px, py, size, col) => { c.save(); c.translate(px, py); c.scale(.01, .01); c.font = `800 ${size}px Nunito,sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = col; c.fillText(s, 0, 3); c.restore(); };
    b.forEach((it, i) => {
      const px = x + (i - (b.length - 1) / 2) * r * 2.25; ring(px, y, r);
      const im = GI.iconImg(it); if (im.complete) c.drawImage(im, px - r * .72, y - r * .76, r * 1.44, r * 1.5);
      if (b.length === 2 && R.ordered(b)) { const q = r * .5, bx = px + (i ? 1 : -1) * r * .75, by = y - r * .75; c.fillStyle = "#ffcf5c"; c.beginPath(); c.arc(bx, by, q, 0, 7); c.fill(); txt(i + 1, bx, by, r * 78, "#2b1a30"); }
    });
    if (b.length === 2 && R.mixes(b)) txt("+", x, y, 62 + Math.sin(t * 8) * 6, "#c9ee4f");
    if (V.wait) { const gx = V.k.x + .5 + (V.k.ox || 0) - .34 * V.k.f, gy = V.k.y + .42; ring(gx, gy, r * .9); GI.mine.nugget(c, gx - r * .28, gy, .62 * r / .28, t); txt(V.wait, gx + r * .42, gy, r * 110, "#fff"); }
  }
  function spots(c, t) { // where the thing in your hand can go
    if (S.belly.length && !sel) { const f = S.f, x = V.k.x + .5 + (V.k.ox || 0) + f * (.95 + Math.sin(t * 5) * .05), y = V.k.y + .5; c.fillStyle = "#ffcf5c"; c.strokeStyle = "#2b1a30"; c.lineWidth = .05; c.beginPath(); c.moveTo(x + f * .2, y); c.lineTo(x - f * .06, y - .17); c.lineTo(x - f * .06, y + .17); c.closePath(); c.stroke(); c.fill(); }
    const use = opts(), aim0 = use[cur]; // R.bounces: where a bubble can take you
    (sel ? [] : R.bounces(S).map((o) => ({ ...o, ledge: true }))).concat(use).forEach((o) => {
      const on = !!aim0 && same(o.p, aim0.p) && !!o.goat === !!aim0.goat, e = o.goat || o.self ? -.04 : .07, both = o.half, x = o.p[0] + (both === 2 ? .52 : e), w = both ? .46 : 1 - 2 * e, col = o.goat ? "#8dffa8" : "#ffe14d", pulse = .5 + .5 * Math.sin(t * 5);
      c.beginPath(); c.roundRect(x, o.p[1] + e, w, 1 - 2 * e, .16);
      c.globalAlpha = on ? .3 : .1 + .1 * pulse; c.fillStyle = col; c.fill(); c.globalAlpha = 1;
      c.setLineDash(on ? [] : [.16, .1]); c.lineDashOffset = -t * .3; c.lineWidth = on ? .16 : .11; c.strokeStyle = "#2b1a30"; c.stroke(); c.lineWidth = on ? .1 : .06; c.strokeStyle = col; c.stroke();
      if (o.ledge) { c.setLineDash([.08, .12]); c.lineWidth = .06; c.beginPath(); const [fx, fy] = o.from ? [o.from[0], o.from[1] - (same(o.from, S.m) ? .44 : 0)] : [V.m.x, V.m.y]; c.moveTo(fx + .5, fy); c.quadraticCurveTo(fx + .5, o.p[1] - .1, o.p[0] + .5, o.p[1] + .5); c.stroke(); }
      c.setLineDash([]);
    });
  }
  let zoomed = false;
  function closeUp(a, on = true) { // phones push in on the goat for the big moments
    const cam = $("cam");
    if (!on || !small || still() || fast) { if (zoomed) { cam.style.transform = ""; zoomed = false; } return; }
    const x = (a.x + .5 - W0[0]) / W0[2], y = (a.y + .3 - W0[1]) / W0[3], z = 1.6, lim = (v) => Math.max(1 - z, Math.min(0, .5 - v * z)) * 100;
    cam.style.transformOrigin = "0 0"; cam.style.transform = `translate(${lim(x)}%,${lim(y)}%) scale(${z})`; zoomed = true;
  }

  // ---------- playing back what happened ----------
  // Undo can cut in at any moment. A move that was cut short must never draw again, so its waits simply never end.
  function tween(s, f) {
    if (fast) { f(1); return Promise.resolve(); }
    const id = run, t0 = now();
    return new Promise((r) => { const go = () => { if (id !== run) return; const u = Math.min(1, (now() - t0) / s); f(u); touch(); u < 1 ? requestAnimationFrame(go) : r(); }; go(); });
  }
  // The rules say after a move that its gold was picked up. Here it goes the moment you or the goat reach it.
  function touch() {
    const e = V.next, a = e && (e.t === "gold" ? V.m : V.k);
    if (e && V.au && Math.abs(a.x - V.au[0]) < .45 && Math.abs(a.y - V.au[1]) < .6) { V.next = null; take(e.t); }
  }
  function take(t) {
    const [x, y] = V.au; V.au = null;
    if (t === "gold") { snd.gold(); FX.say("gold!", x + .5, y - .2, "#ffe06a"); } else { V.wait = 3; snd.gulp(); FX.say("gulp", x + .5, y - .2, "#ffe06a"); }
  }
  async function movePath(a, path, fall) {
    const id = run;
    for (let i = 1; i < path.length; i++) {
      if (id !== run) return;
      const [x0, y0] = path[i - 1], [x1, y1] = path[i], dx = x1 - x0, dy = y1 - y0;
      if (dx) a.f = dx > 0 ? 1 : -1;
      else if (!fall && a.who === "man" && (R.at(V, x0, y0) === "h" || R.at(V, x1, y1) === "h")) { acting(a, "climb"); snd.step(); await tween(.2 * Math.abs(dy), (u) => { a.y = y0 + dy * u; }); continue; }
      if (dy < 0 && R.at(V, x0, y0) === "b") { snd.boing(); FX.say("boing!", x0 + .5, y0 - .1, "#ff9ccb"); }
      if (a.do !== (fall || dy > 1 ? "fall" : "walk")) acting(a, fall || dy > 1 ? "fall" : "walk");
      a.who === "man" ? snd.step() : snd.clop();
      if (!dy) await tween(.17, (u) => { a.x = x0 + dx * u; });
      else if (dy < 0) await tween(.26 + .07 * -dy, (u) => { a.air = u < 1; const up = Math.min(1, u * 1.6); a.y = y0 + dy * (1 - (1 - up) * (1 - up)) - Math.sin(u * Math.PI) * .18; a.x = x0 + dx * Math.max(0, (u - .3) / .7); });
      else { await tween(.12 * Math.max(1, Math.sqrt(dy)) + (dx ? .13 : 0), (u) => { a.air = u < 1; const s = dx ? Math.max(0, (u - .35) / .65) : u; a.x = x0 + dx * Math.min(1, u * 2.2); a.y = y0 + dy * s * s; }); if (dy > 1 || fall) { snd.land(); shake = .1; } }
    }
    a.do = "idle"; a.do = rest(a); a.air = false;
  }
  async function play(ev) {
    const id = run, m = V.m, k = V.k, alive = () => id === run, wait = (s) => new Promise((r) => setTimeout(() => { if (alive()) r(); }, fast ? 0 : s * 1000)), grid = (g) => { V.g = g; dirty = true; };
    const look = (p) => { if (p[0] !== m.x) m.f = p[0] > m.x ? 1 : -1; };
    for (const [i, e] of ev.entries()) {
      if (!alive()) return;
      const late = V.next, soon = ev[i + 1]; V.next = soon && (soon.t === "gold" || soon.t === "gulp") ? soon : null;
      const kp = [k.x, k.y];
      switch (e.t) {
        case "move": closeUp(null, false); await movePath(e.who === "m" ? m : k, e.path, e.fall); break;
        case "turn": k.f = e.f; snd.clop(); acting(k, "walk"); await wait(.16); k.do = "idle"; break;
        case "swap": snd.swap(); break;
        case "feed":
          look(kp); acting(m, "offer", .4, { it: e.it }); await wait(.32); if (!alive()) return;
          acting(k, "eat", .95); snd.munch(); FX.say("nom nom", k.x + .5, k.y - .1, "#ffe9b8", .8); await wait(.3); m.do = "idle"; await wait(.45); k.plump = e.n; await wait(.2); k.do = "idle"; break;
        case "eat":
          acting(m, "eat", 1); snd.munch("m"); FX.say("nom nom", m.x + .5, m.y - .1, "#ffe9b8", .8); await wait(1); if (!alive()) return;
          acting(m, "swell", .7); snd.rumble(); m.plump = 1; await wait(.7); m.do = "idle"; break;
        case "chip": look(e.p); acting(m, "swing", .55); await wait(.36); if (!alive()) return; snd.chip(); grid(e.g); FX.dust([e.p]); shake = .07; await wait(.2); m.do = "idle"; break;
        case "fuse": look(e.p); acting(m, "toss", .5, { it: "dyn" }); await wait(.3); if (!alive()) return; V.fuse = 1; { const im = GI.iconImg("dyn"), p = e.p; snd.fuse(); acting(m, "duck"); await tween(.75, (u) => { V.fuse = { im, p, u }; }); V.fuse = null; } break;
        case "splash": look(e.p); acting(m, "toss", .45, { it: "water" }); await wait(.26); snd.splash(); FX.splash(e.p[0] + .5, e.p[1] + .1); await wait(.2); m.do = "idle"; break;
        case "boom": {
          const cells = e.cells.map((i) => [i % R.W, (i / R.W) | 0]), old = V.g;
          e.big ? snd.big() : snd.boom(); FX.flame(cells.filter(([x, y]) => old[R.idx(x, y)] !== "#" && old[R.idx(x, y)] !== "l"), e.big);
          FX.dust(cells.filter(([x, y]) => R.breaks(old[R.idx(x, y)]) && !R.breaks(e.g[R.idx(x, y)])), "#8fa9ba"); grid(e.g); shake = e.big ? .55 : .28;
          input.rumble(undefined, e.big ? 400 : 160, e.big ? 1 : .6);
          if (e.big) { snd.cough(); FX.say("KA-BOOOM!", 5, 3.4, "#ffcf5c", 1.6); m.crispy = k.crispy = true; m.do = "whoa"; k.do = "crispy"; FX.smoke(m, 1.4); FX.smoke(k, 1.4); }
          await wait(e.big ? 1.15 : .5); if (m.do === "duck") m.do = "idle"; break;
        }
        case "burp":
          closeUp(k); await wait(small ? .25 : 0); acting(k, "burp", 1.35); await wait(.5); if (!alive()) return;
          { snd.burp(); const p = A.spot(k, "mouth", small); FX.say("BUUUURP!", k.x + .5, k.y - .25, "#ffb13d", 1.25); FX.burp(p[0], p[1], k.f, Math.max(1, e.n)); shake = .15; if (m.do === "idle") { acting(m, "whoa"); snd.gasp(); }; }
          await wait(.42); closeUp(null, false); break;
        case "fart":
          closeUp(k); await wait(small ? .25 : 0); acting(k, "fart", 1.7); await wait(.58); if (!alive()) return;
          { snd.fart(); const p = A.spot(k, "butt", small); FX.say("PFFFRRRT!", k.x + .5, k.y - .25, "#c9ee4f", 1.2); FX.puff(p[0], p[1], k.f, 12); if (m.do === "idle") { acting(m, "whoa"); snd.gasp(); }; }
          await wait(.75); closeUp(null, false); break;
        case "gas": { const g = V.g.slice(); for (const p of e.cells) { if (!alive()) return; g[R.idx(p[0], p[1])] = "g"; grid(g.slice()); await wait(.035); } grid(e.g); await wait(.25); break; }
        case "boost": {
          look(e.to); m.f = e.to[0] > e.from[0] ? 1 : -1; snd.toot(); acting(m, "toot", .7); FX.say("toot!", e.from[0] + .5, e.from[1] - .2, "#c9ee4f"); FX.puff(e.from[0] + .5, e.from[1] + .7, m.f, 10); m.plump = 0; m.air = true;
          await tween(.7, (u) => { const up = Math.min(1, u * 1.45); m.y = e.from[1] + (e.to[1] - e.from[1]) * (1 - (1 - up) ** 2) - Math.sin(Math.max(0, u - .55) / .45 * Math.PI) * .3; m.x = e.from[0] + (e.to[0] - e.from[0]) * Math.max(0, (u - .5) * 2); }); m.air = false; m.do = "idle"; snd.land(); break;
        }
        case "pee": {
          closeUp(k); await wait(small ? .25 : 0); acting(k, "pee", 1.5); await wait(.28); if (!alive()) return;
          const p = A.spot(k, "pee", small); p[0] = k.x + .5 + k.f * .05 + (k.ox || 0); snd.pee(); FX.say(e.hit ? "ahhhhh" : "oops", k.x + .5, k.y - .25, "#ffe45c"); FX.stream(p[0], p[1], e.to[0] + .5, e.to[1] + (e.hit ? .1 : .95), 1.15); if (m.do === "idle") { acting(m, "whoa"); snd.gasp(); };
          await wait(.55); closeUp(null, false); await wait(.35); break;
        }
        case "cool": { const old = V.g, cells = []; e.g.forEach((v, i) => { if (v === "c" && old[i] === "l") cells.push([i % R.W, (i / R.W) | 0]); }); snd.cool(); FX.steam(cells); FX.say("tssssss", e.at[0] + .5, e.at[1] - .2, "#dff2ff"); await wait(.2); if (!alive()) return; grid(e.g); await wait(.5); break; }
        case "ram": {
          acting(k, "charge", .75); snd.baa(); FX.say("BAAAA!", k.x + .5, k.y - .25, "#fff", 1.15); await wait(.75); if (!alive()) return; acting(k, "ram");
          for (let i = 1; i < e.path.length; i++) {
            const a = e.path[i - 1], b = e.path[i], hit = R.breaks(V.g[R.idx(b[0], b[1])]);
            if (hit) { FX.dust([b], V.g[R.idx(b[0], b[1])] === "r" ? "#8fa9ba" : "#a2683f"); snd.boom(); shake = .22; input.rumble(undefined, 90, .7); }
            grid(e.seq[i - 1]); await tween(hit ? .13 : .085, (u) => { k.x = a[0] + (b[0] - a[0]) * u; }); if (!alive()) return;
          }
          acting(k, "bonk", .5); snd.thud(); shake = .12; FX.say("bonk", k.x + .5, k.y - .15, "#fff", .8); await wait(.45); k.do = "idle"; break;
        }
        case "rocket": {
          closeUp(k); acting(k, "swell", 1); snd.rumble(); FX.say("uh oh", k.x + .5, k.y - .25, "#c9ee4f"); if (m.do === "idle") { acting(m, "whoa"); snd.gasp(); }; await wait(1); if (!alive()) return; closeUp(null, false);
          if (e.ride) { const x = m.x, y = m.y; acting(m, "ride"); m.air = true; await tween(.22, (u) => { m.x = x + (k.x - x) * u; m.y = y + (k.y - .45 - y) * u; }); }
          acting(k, "rocket"); k.air = true; snd.rocket(); input.rumble(undefined, 700, .8);
          const y0 = e.from[1], y1 = e.to[1], x = e.from[0]; let last = y0;
          await tween(1.05, (u) => {
            const y = y0 + (y1 - y0) * u * u; k.x = x; k.y = y; if (e.ride) { m.x = x; m.y = Math.max(y1 - .1, y - .55); } shake = .16; FX.exhaust(x + .5, y + 1.15);
            while (last > Math.ceil(y - .4) && last > y1) { last--; const i = R.idx(x, last); if (R.breaks(V.g[i])) { const g = V.g.slice(); FX.dust([[x, last]], g[i] === "r" ? "#8fa9ba" : "#a2683f"); g[i] = " "; grid(g); snd.boom(); } }
          });
          if (!alive()) return; FX.say("WHEEEE!", x + .5, y1 + 1.2, "#ffcf5c", 1.2); await wait(.3); k.air = m.air = false; k.do = "idle"; if (e.ride) { m.y = y1; m.do = "idle"; } break;
        }
        case "jet": {
          closeUp(k); acting(k, "swell", 1); snd.rumble(); FX.say("uh oh", k.x + .5, k.y - .25, "#ff7a33"); if (m.do === "idle") { acting(m, "whoa"); snd.gasp(); }; await wait(1); if (!alive()) return; closeUp(null, false);
          const x0 = e.from[0], x1 = e.to[0], y = e.from[1], f = k.f; let last = x0;
          if (e.ride) { const x = m.x, my = m.y; m.f = f; acting(m, "ride"); m.air = true; await tween(.22, (u) => { m.x = x + (k.x - x) * u; m.y = my + (y - .5 - my) * u; }); if (!alive()) return; }
          acting(k, "jet"); k.air = true; snd.rocket(); snd.fire(); input.rumble(undefined, 600, .8); FX.say("SKRRRRT!", x0 + .5, y - .5, "#ff7a33", 1.2);
          await tween(.3 + Math.abs(x1 - x0) * .13, (u) => {
            k.x = x0 + (x1 - x0) * u * u; if (e.ride) m.x = k.x - f * .1; shake = .12; FX.exhaust(k.x + .5 - f * .55, y + .45, -f);
            while (last !== x1 && (k.x + f * .5 - last) * f >= 1) { last += f; const i = R.idx(last, y), v = V.g[i]; if (R.solid(v)) { const g = V.g.slice(); g[i] = " "; if (v === "i") { FX.steam([[last, y]]); snd.cool(); } else { FX.dust([[last, y]], v === "d" ? "#a2683f" : "#8fa9ba"); snd.boom(); } grid(g); } }
          });
          if (!alive()) return; snd.thud(); shake = .2; FX.say("bonk", k.x + .5, y - .3, "#fff", .8); k.air = m.air = false; k.do = "idle"; if (e.ride) { m.x = x1; m.y = y; m.do = "idle"; } await wait(.25); break;
        }
        case "balloon": {
          closeUp(k); acting(k, "swell", 1); snd.blow(); FX.say("uh oh", k.x + .5, k.y - .25, "#ff9ccb"); if (m.do === "idle") { acting(m, "whoa"); snd.gasp(); }; await wait(.9); if (!alive()) return; closeUp(null, false);
          acting(k, "float"); k.air = true; snd.float(); const f = k.f, hold = (x, y) => { k.x = x; k.y = y; if (e.ride) { m.x = x - f * .42; m.y = y; } };
          if (e.ride) { m.f = f; acting(m, "ride"); m.air = true; }
          for (let i = 1; i < e.path.length; i++) { const a = e.path[i - 1], b = e.path[i]; await tween(.24, (u) => hold(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)); if (!alive()) return; }
          await wait(.3); if (!alive()) return; snd.deflate(); FX.say("pffffft", k.x + .5, k.y - .1, "#ff9ccb"); FX.puff(k.x + .5, k.y + .5, f, 10); k.do = "idle"; await wait(.35); k.air = m.air = false; if (e.ride) { m.x = k.x; m.do = "idle"; } break;
        }
        case "fire": {
          closeUp(k); await wait(small ? .25 : 0); acting(k, "burp", 1.35); await wait(.5); if (!alive()) return;
          const p = A.spot(k, "mouth", small), old = V.g, n = e.cells.length, was = (v) => e.cells.filter((q) => old[R.idx(q[0], q[1])] === v);
          snd.fire(); FX.say("HAAAAAAH!", k.x + .5, k.y - .25, "#ff7a33", 1.2); FX.burp(p[0], p[1], k.f, Math.max(.4, n)); shake = .1; if (m.do === "idle") { acting(m, "whoa"); snd.gasp(); };
          await wait(.3); if (!alive()) return; closeUp(null, false);
          if (was("i").length) { snd.cool(); FX.steam(was("i")); FX.say("drip", was("i")[0][0] + .5, was("i")[0][1] + .3, "#dff2ff", .8); }
          if (was("b").length) { snd.pop(); was("b").forEach((q) => FX.bits(q[0] + .5, q[1] + .5, "#ff8cc4")); }
          grid(e.g); await wait(.45); break;
        }
        case "bubble": {
          const [x, y] = e.at, stays = e.g[R.idx(x, y)] === "b"; closeUp(k); acting(k, "blow", 1.1); snd.blow(); await wait(.25); if (!alive()) return;
          const p = { c: "b", x, y, s: 0 }; V.fly = [p]; const p0 = A.spot(k, "mouth", small);
          await tween(.7, (u) => { p.s = u * (stays ? 1 : .7); p.x = p0[0] - .5 + (stays ? x + .5 - p0[0] : k.f * .15) * u; p.y = p0[1] - 1 + (y + 1 - p0[1]) * u + .1; }); if (!alive()) return;
          V.fly = []; closeUp(null, false); if (stays) { grid(e.g); snd.boing(); FX.say("bloop", x + .5, y - .1, "#ff9ccb"); } else { snd.pop(); FX.bits(p0[0] + k.f * .2, p0[1], "#ff8cc4"); FX.say("pop", k.x + .5, k.y - .2, "#ff9ccb"); }
          await wait(.3); k.do = "idle"; break;
        }
        case "stick": {
          acting(k, "stick"); snd.hum(); FX.say(e.moved.length ? "bzzzzzZZT" : "bzzt", k.x + .5, k.y - .25, "#ffd43b"); FX.pullLines(k.x + .5, k.y + .5, -k.f, 2.5); await wait(.55); if (!alive()) return;
          if (e.moved.length) { const g = V.g.slice(); e.moved.forEach((q) => (g[R.idx(q[0], e.y)] = " ")); grid(g); V.fly = e.moved.map((q) => ({ c: "m", x: q[0], y: e.y })); await tween(.42, (u) => V.fly.forEach((p, i) => { const q = e.moved[i]; p.x = q[0] + (q[1] - q[0]) * u * u; })); if (!alive()) return; V.fly = []; snd.clang(); shake = .2; FX.say("CLANG", k.x + .5 - k.f, k.y - .2, "#dbe6ee", 1.1); input.rumble(undefined, 120, .7); }
          grid(e.g); await wait(.3); k.do = "idle"; break;
        }
        case "tongue": {
          closeUp(k); await wait(small ? .25 : 0); acting(k, "tongue"); await wait(.15); if (!alive()) return; closeUp(null, false);
          const p = A.spot(k, "mouth", small), far = e.to[0] + .5 - k.f * .2, ty = e.to[1] + .55, au = V.au && V.au.slice(), mx = m.x, q = (V.tongue = { x0: p[0], y0: p[1], x1: p[0], y1: p[1] }); snd.lick(); FX.say("BLEHHHH", k.x + .5, k.y - .25, "#f0708f", 1.1);
          const reach = (u) => { q.x1 = p[0] + (far - p[0]) * u; q.y1 = p[1] + (ty - p[1]) * u; };
          await tween(.16 + Math.abs(far - p[0]) * .05, reach); if (!alive()) return; await wait(.14);
          const home = k.x + k.f; let fly; if (e.got === "o") { const g = V.g.slice(); g[R.idx(e.to[0], e.to[1])] = " "; grid(g); fly = { c: "o", x: e.to[0], y: e.to[1], turn: 0 }; V.fly = [fly]; } if (e.got === "m") { m.f = -k.f; acting(m, "ride"); m.air = true; }
          snd.slurp();
          await tween(.2 + Math.abs(far - p[0]) * .07, (u) => { reach(1 - u); if (fly) { fly.x = e.to[0] + (home - e.to[0]) * u; fly.turn = -k.f * (e.to[0] - home) * k.f * u * 2; } else if (e.got === "m") m.x = mx + (home - mx) * u; else if (e.got === "gold") V.au = [e.to[0] + (k.x + k.f * .4 - e.to[0]) * u, au[1] - .25 * u]; }); if (!alive()) return;
          V.tongue = null; V.fly = []; m.air = false; if (e.got === "m") { m.do = "idle"; FX.say("ew", m.x + .5, m.y - .2, "#fff"); }
          if (e.got === "gold") { V.au = null; V.wait = 3; acting(k, "gulp", .6); snd.gulp(); FX.say("gulp", k.x + .5, k.y - .2, "#ffe06a"); await wait(.6); }
          grid(e.g); k.do = "idle"; await wait(.15); break;
        }
        case "melt": look(e.p); acting(m, "toss", .45, { it: "hot" }); await wait(.26); if (!alive()) return; snd.splash(); await wait(.12); snd.cool(); FX.steam([e.p]); FX.bits(e.p[0] + .5, e.p[1] + .5, "#c3ecfb"); FX.say("tssss", e.p[0] + .5, e.p[1] - .1, "#dff2ff"); grid(e.g); await wait(.35); m.do = "idle"; break;
        case "stuck": look(e.p); acting(m, "toss", .45, { it: "gum" }); await wait(.26); if (!alive()) return; snd.squish(); FX.bits(e.p[0] + .5, e.p[1] + .8, "#ff8cc4"); FX.say("splat", e.p[0] + .5, e.p[1] - .1, "#ff9ccb"); grid(e.g); await wait(.35); m.do = "idle"; break;
        case "pull": {
          look(e.from); acting(m, "pull"); snd.hum(); FX.pullLines(m.x + .5, m.y + .5, m.f, 2); await wait(.4); if (!alive()) return;
          const g = V.g.slice(); g[R.idx(e.from[0], e.from[1])] = " "; grid(g); const p = { c: "m", x: e.from[0], y: e.from[1] }; V.fly = [p]; await tween(.38, (u) => { p.x = e.from[0] + (e.to[0] - e.from[0]) * u * u; }); if (!alive()) return;
          V.fly = []; grid(e.g); snd.clang(); shake = .16; FX.say("CLANG", e.to[0] + .5, e.to[1] - .1, "#dbe6ee"); await wait(.25); m.do = "idle"; break;
        }
        case "hole": look(e.p); acting(m, "toss", .45, { it: "hole" }); await wait(.26); if (!alive()) return; snd.slap(); FX.say("fwop!", e.p[0] + .5, e.p[1] - .1, "#d9b8ff"); grid(e.g); await wait(.4); m.do = "idle"; break;
        case "spray": {
          const d = e.to[0] > e.from[0] ? 1 : -1, n = Math.abs(e.to[0] - e.from[0]), p = { c: e.c, x: e.from[0], y: e.from[1], turn: 0 };
          m.f = d; acting(m, "shake", 1.5, { it: "soda" }); snd.shake(); FX.say("shake shake", m.x + .5, m.y - .2, "#ffe0a8", .8); await wait(.82); if (!alive()) return;
          snd.spray(); FX.say("FSSSSSHT!", m.x + .5, m.y - .2, "#ffe0a8"); FX.fizz(m.x + .5 + d * .35, m.y + .45, d, .55, .7 + n * .06); shake = .06; await wait(.1); if (!alive()) return;
          const g = V.g.slice(); g[R.idx(p.x, p.y)] = " "; grid(g); V.fly = [p]; await tween(.3 + n * .11, (u) => { const v = 1 - (1 - u) ** 2; p.x = e.from[0] + (e.to[0] - e.from[0]) * v; if (e.c === "o") p.turn = (p.x - e.from[0]) * 2.1; }); if (!alive()) return;
          V.fly = []; grid(e.g); e.c === "m" ? snd.clang(true) : snd.thud(); await wait(.12); m.do = "idle"; break;
        }
        case "blow": {
          const two = e.n.length > 1, was = m.do; closeUp(k); if (two) { acting(k, "swell", .8); snd.rumble(); FX.say("uh oh", k.x + .5, k.y - .25, "#c9ee4f"); await wait(.8); if (!alive()) return; acting(k, "jet"); } else { await wait(small ? .25 : 0); acting(k, "burp", 1.35); await wait(.5); }
          if (!alive()) return; closeUp(null, false);
          const p = A.spot(k, "mouth", small), b = A.spot(k, "butt", small), far = Math.max(1, ...e.moved.map((q) => Math.abs(q.to[0] - q.from[0]))), g = V.g.slice(), y = k.y, my = m.y;
          snd.burp(); snd.gush(); shake = two ? .3 : .18; input.rumble(undefined, two ? 400 : 200, .8); FX.say(two ? "BLAAARRRT!" : "BUUUURP!", k.x + .5, k.y - .25, "#ffe0a8", 1.3); FX.fizz(p[0], p[1], k.f, Math.max(.8, e.n[0] - .2), 1);
          if (two) { snd.fart(); FX.fizz(b[0], b[1], -k.f, Math.max(.8, e.n[1] - .2), 1); }
          const ride = e.moved.find((q) => q.c === "you"), gold = e.moved.find((q) => q.c === "gold"); if (ride) { m.f = -Math.sign(ride.to[0] - ride.from[0]) || m.f; acting(m, "ride"); m.air = true; snd.gasp(); } else if (was === "idle") acting(m, "whoa");
          await wait(.12); if (!alive()) return;
          const fly = e.moved.filter((q) => q !== ride && q !== gold).map((q) => { g[R.idx(q.from[0], y)] = " "; return { c: q.c, x: q.from[0], y, turn: 0, q }; }); grid(g); V.fly = fly;
          await tween(.3 + far * .1, (u) => {
            const v = 1 - (1 - u) ** 1.7, at = (q) => q.from[0] + (q.to[0] - q.from[0]) * v;
            for (const o of fly) { o.x = at(o.q); if (o.c === "o") o.turn = (o.x - o.q.from[0]) * 2.1; }
            if (ride) { m.x = at(ride); m.y = my - Math.sin(u * Math.PI) * .12; } if (gold && V.au) V.au = [at(gold), V.au[1]];
          });
          if (!alive()) return; V.fly = []; grid(e.g); m.air = false; if (fly.length) fly.some((o) => o.c === "m") ? snd.clang() : snd.thud(); if (ride) { snd.land(); m.do = "idle"; FX.say("oof", m.x + .5, m.y - .1, "#fff", .8); }
          await wait(.35); k.do = "idle"; if (!ride) m.do = "idle"; break;
        }
        case "through": { // in one end and out the other
          const you = e.c === "you", f = k.f, y = k.y, x0 = e.from[0], x1 = e.to[0], far = Math.abs(x1 - k.x), o = you ? m : { c: e.c, x: x0, y, turn: 0, s: 1 }, size = (v) => { if (you) m.sc = v; else o.s = v; };
          closeUp(k); await wait(small ? .25 : 0); acting(k, "swallow", 1.3); snd.slurp(); FX.say("SHLOOOP!", k.x + .5, k.y - .25, "#d9b8ff", 1.2);
          if (you) { m.f = -f; acting(m, "ride"); m.air = true; snd.gasp(); } else { if (e.c === "gold") V.au = null; else { const g = V.g.slice(); g[R.idx(x0, y)] = " "; grid(g); } V.fly = [o]; }
          await tween(.5, (u) => { o.x = x0 + (k.x + f * .42 - x0) * u; o.y = y - .04 * u; size(1 - .88 * u * u); o.turn = -f * u * 2; }); if (!alive()) return;
          size(.001); V.fly = []; snd.gulp(); await wait(.35); if (!alive()) return; snd.rumble(); await wait(.45); if (!alive()) return; closeUp(null, false);
          acting(k, e.shot ? "jet" : "fart", .7); if (!e.shot) { k.t0 -= .24; } // straight to the good part
          snd.cork(); FX.say(e.shot ? "KA-POP!" : "POP!", k.x + .5, k.y - .25, "#d9b8ff", 1.3); const b = A.spot(k, "butt", small); FX.puff(b[0], b[1], f, 10); shake = e.shot ? .3 : .12; if (e.shot) { snd.rocket(); FX.exhaust(b[0], b[1], -f); }
          const rocky = !e.shot && far > 1; if (rocky) { snd.boom(); const l = []; for (let i = k.x - f; i !== x1; i -= f) l.push([i, y]); FX.dust(l, "#b8a0c8"); }
          if (!you) V.fly = [o]; o.x = k.x - f * .4;
          await tween(.3 + far * (e.shot ? .07 : .12), (u) => { o.x = k.x - f * .4 + (x1 - k.x + f * .4) * u; o.y = y - Math.sin(u * Math.PI) * (rocky ? 0 : .16); size(rocky ? (u < .7 ? .22 : .22 + .78 * (u - .7) / .3) : Math.min(1, .15 + u * 1.3)); o.turn = -f * u * 3; if (e.shot && u < .8) FX.exhaust(o.x + .5 + f * .4, y + .5, f); }); if (!alive()) return;
          V.fly = []; size(1); if (e.c === "gold") V.au = [x1, y]; grid(e.g); if (you) { m.y = y; m.air = false; m.do = "idle"; snd.land(); FX.say("ewwww", m.x + .5, m.y - .2, "#fff"); } else e.c === "m" ? snd.clang() : snd.thud();
          await wait(.35); k.do = "idle"; break;
        }
        case "hic": acting(k, "gulp", .6); snd.gulp(); FX.say("hic!", k.x + .5, k.y - .2, "#d9b8ff"); await wait(.6); k.do = "idle"; break;
        case "rope": look(e.p); acting(m, "toss", .45, { it: "rope" }); await wait(.26); if (!alive()) return; snd.creak(); grid(e.g); await wait(.4); m.do = "idle"; break;
        case "drop": {
          const g = V.g.slice(), p = { c: e.c, x: e.from[0], y: e.from[1], s: 1 }; g[R.idx(p.x, p.y)] = " "; grid(g); V.fly = [p]; const y0 = p.y, d = e.to[1] - y0;
          await tween(.13 * Math.sqrt(Math.max(1, d)) + .08, (u) => { p.y = y0 + d * u * u; }); if (!alive()) return; V.fly = [];
          if (e.hot) { snd.cool(); FX.steam([e.to]); snd.splash(); FX.splash(e.to[0] + .5, e.to[1]); if (e.c === "b") FX.bits(e.to[0] + .5, e.to[1], "#ff8cc4"); else FX.say("blorp", e.to[0] + .5, e.to[1] - .3, "#dff2ff"); }
          if (e.c === "m") snd.clang(true); else if (e.c === "o") snd.thud(); shake = e.c === "b" ? 0 : .18; grid(e.g); await wait(e.hot ? .4 : .12); break;
        }
        case "squash": { const a = e.who === "m" ? m : k; snd.squash(e.who); acting(a, "flat"); shake = .25; FX.say("SQUISH", a.x + .5, a.y - .3, "#fff", 1.2); await wait(.8); break; }
        case "grid": grid(e.g); break;
        case "lava": grid(e.g); await wait(.14); break;
        case "singe": {
          const a = e.who === "m" ? m : k; snd.singe(e.who); a.crispy = true; acting(a, "crispy", 1); a.air = true; FX.say("HOT HOT HOT!", a.x + .5, a.y - .4, "#ff8a4a", 1.1); const y = a.y; FX.smoke(a, 2.5);
          await tween(.75, (u) => { a.y = y - Math.abs(Math.sin(u * Math.PI * 2)) * (1.1 - u * .6) - .55 * u; }); break;
        }
        case "gold": if (late) { take("gold"); await wait(.25); } break; // not picked up on the way
        case "gulp": if (late) { take("gulp"); acting(k, "gulp", .6); await wait(.65); k.do = "idle"; } break;
        case "goldfall": { const [x0, y0] = e.from; V.au = [x0, y0]; await tween(.12 * Math.sqrt(e.to[1] - y0) + .06, (u) => { V.au = [x0, y0 + (e.to[1] - y0) * u * u]; }); snd.put(); break; }
        case "rumble": V.wait = e.n; snd.rumble(); await wait(.15); break;
        case "plop": V.wait = 0; acting(k, "fart", .8); await wait(.35); if (!alive()) return; snd.plop(); V.au = e.to.slice(); FX.say("plop", k.x + .5, k.y - .2, "#ffe06a"); await wait(.45); k.do = "idle"; break;
        case "win": snd.win(); acting(m, "win"); acting(k, "win"); m.f = 1; FX.confetti(); await wait(1.5); break;
        default:
      }
    }
  }

  // ---------- one move ----------
  function ledges() { // where a stomach full of beans can lift you
    if (!S.full) return [];
    const r = R.reach(S, S.m, R.MAN_CLIMB);
    return R.targets(S, "beans").filter((p) => !r.has(R.idx(p[0], p[1]))).map((p) => ({ p, ledge: true }));
  }
  function opts() { // everything the held item can be used on, in the order the arrows step through
    const goat = R.near(S) && S.belly.length < 2 ? { p: S.k, goat: true } : null, o = [];
    if (!sel) {
      return ledges();
    }
    if (sel === "beans") { if (!S.full) o.push({ p: S.m, self: true }); } else R.targets(S, sel).forEach((p) => o.push({ p }));
    if (goat && !o.some((q) => q.self)) { const i = o.findIndex((q) => same(q.p, S.k)); if (i >= 0) o.splice(i, 1); } // tapping a hungry goat always feeds it
    if (goat) { if (o[0] && o[0].self && same(S.m, S.k)) { o[0].half = 1; goat.half = 2; } o.push(goat); }
    return o;
  }
  function msg(t) { const m = $("msg"); if (m.textContent !== t) m.textContent = t; m.classList.remove("old"); clearTimeout(msgTimer); if (mode === "sd") msgTimer = setTimeout(() => m.classList.add("old"), 5200); }
  function advise(ev) {
    const has = (t) => ev && ev.some((e) => e.t === t);
    if (S.flat) msg(S.lost === "k" ? "The goat is fine, just flatter. Undo and try something else." : "You’re fine, just flatter. Undo and try something else.");
    else if (S.lost) msg(S.lost === "k" ? "The goat is fine, just crispy. Undo and try something else." : "You’re fine, just crispy. Undo and try something else.");
    else if (has("wait")) msg("You made it, but the goat can’t get to the flag. You’re not leaving without it.");
    else if (S.belly.length) msg(S.belly.length === 2 ? "The goat is full. Oh no." : "Something is rumbling in there. Press “Let it rip!” when you’re ready.");
    else if (S.wait) msg(`The gold is in the goat. It’ll be out in ${S.wait === 1 ? "one more turn" : S.wait + " turns"}. Walking counts.`);
    else if (S.full) msg(opts().length ? "You’re full of beans. Tap the glowing ledge to float up to it." : "You’re full of beans. Walk next to a ledge that’s too high to climb.");
    else if (R.bounces(S).length) msg(R.at(S, S.m[0], S.m[1]) === "b" ? "Boing! Tap the glowing ledge to bounce up to it." : "Tap the glowing ledge to bounce off the bubble.");
    else if (has("plop")) msg("There it is. You may want to wipe that off.");
    else msg(LV[lv].hint);
  }
  const KEEP = { walk: 1, call: 1, turn: 1, swap: 1 };
  async function doAct(a) {
    if (busy || !ready || S.won) return false;
    const r = R.act(S, a);
    if (!r) return false;
    const id = ++run;
    hist.push(S); data.moves.push(a); busy = true; cur = -1; S = r.S; if (!KEEP[a.t] || S.won || S.lost) sel = null; // walking doesn't put your tool away
    if (mode === "sd") $("msg").classList.add("old");
    const won = S.won; if (won) finished();
    save(); ui();
    await play(r.ev);
    if (id !== run) return true;
    const mf = V.m.f; busy = false; snap(); V.m.f = mf; closeUp(null, false);
    if (won) { acting(V.m, "win"); acting(V.k, "win"); winCard(); } else if (sel) grip(); else advise(r.ev);
    ui(); return true;
  }
  function undo() {
    if (!hist.length || !ready) return snd.no();
    run++; busy = false; FX.clear(); shake = 0; V.fuse = null; closeUp(null, false);
    S = hist.pop(); data.moves.pop(); save(); sel = null; cur = -1; $("win").hidden = true; menus(); snap(); snd.undo();
    S.belly.length || S.full || S.wait ? advise() : msg("Undone. That never happened."); ui();
  }
  function load(i, moves) {
    run++; busy = false; FX.clear(); shake = 0; closeUp(null, false);
    lv = i; S = R.parse(LV[i]); hist = []; sel = null; cur = -1; V = null; $("win").hidden = true;
    $("tip").classList.toggle("high", /[^#l]/.test(LV[i].map[5])); // keep the hint off anything at the bottom of a pit
    data.lv = i; data.moves = [];
    for (const a of moves || []) { const r = R.act(S, a); if (!r || r.S.won) break; hist.push(S); S = r.S; data.moves.push(a); }
    save(); snap(); layout(); advise(); ready = true;
    $("hd").classList.remove("old"); clearTimeout(nameTimer); nameTimer = setTimeout(() => $("hd").classList.add("old"), 4200);
  }
  function restart() { if (hist.length) snd.undo(); load(lv); }
  function finished() { data.done[lv] = true; if (S.got) data.gold[lv] = true; data.open = Math.max(data.open, Math.min(LV.length - 1, lv + 1)); }
  const lastOf = () => lv % PER === PER - 1;
  function winCard() {
    msg("");
    const left = S.wait > 0, last = lastOf();
    $("wt").textContent = "You both got out!"; $("wq").textContent = LV[lv].done;
    $("wg").innerHTML = GI.icon("gold") + "<span>" + (S.got ? "You got the gold." : left ? "The gold is still in the goat." : data.gold[lv] ? "You left the gold this time." : "The gold is still in there. It’s optional.") + "</span>";
    $("wback").hidden = !left; $("wnext").textContent = last ? `Leave mine ${LV[lv].mine + 1}` : "Next level";
    $("win").hidden = false; menus(); $("wnext").focus({ preventScroll: true });
  }
  function next() { if (lastOf()) { $("win").hidden = true; ending(LV[lv].mine); show("end"); } else load(lv + 1); }
  function ending(m) { // the card after each mine
    const all = m === MINES.length - 1, n = goldCount(m);
    $("etitle1").textContent = all ? "You’re out! For good!" : "You’re out!";
    $("etext").textContent = [`You and the goat made it through all ten levels, with ${n} of 10 gold nuggets.`, `You’re both a little frosty, with ${n} of 10 gold nuggets from this mine.`, `You both smell like machine oil, with ${n} of 10 gold nuggets from this mine.`, `Four mines, forty levels and ${goldCount()} of 40 gold nuggets.`][m];
    $("emore").innerHTML = ["Fresh air! Sunshine! Then the goat smells something. It’s hot sauce. It runs into <b>another mine.</b>", "You’re nearly home when the goat stops. Something shiny! It runs into <b>a third mine.</b>", "You sit down for a nice, quiet soda. The goat wants one too. It runs into <b>one more mine.</b>", "You sit down for a nice, quiet lunch."][m];
    $("elast").textContent = all ? "The goat ate it." : ""; $("elast").hidden = !all;
    $("enext").textContent = all ? "Title screen" : `On to mine ${m + 2}`; $("enext").onclick = () => (all ? toTitle() : start(lv + 1)); $("etitle").hidden = all;
  }

  // ---------- controls ----------
  function grip() { // you're holding something: say what it can do from here
    const o = opts(); cur = o.length && input.device() !== "touch" && input.device() !== "mouse" ? 0 : -1;
    msg(o.length ? TIP[sel] : S.belly.length > 1 && R.near(S) ? "The goat is full, and there’s nothing else here to use that on." : "Nothing here to use that on. Walk closer to the goat, or to something useful.");
  }
  function pick(it) {
    snd.wake();
    if (busy || !S.inv[it] || S.lost || S.won) return;
    sel = sel === it ? null : it; cur = -1; snd[sel ? "pick" : "put"]();
    if (sel) grip(); else advise();
    ui();
  }
  function choose(o) {
    if (o.self) return doAct({ t: "eat" });
    if (o.ledge) return doAct({ t: "use", it: "beans", p: o.p });
    return doAct(o.goat ? { t: "feed", it: sel } : { t: "use", it: sel, p: o.p });
  }
  function tap(x, y) { // x,y in blocks; snaps to the nearest thing that makes sense
    if (busy || S.won) return;
    if (S.lost) return msg("Tap Undo to try something else.");
    const mid = (o) => [o.p[0] + (o.half === 1 ? .25 : o.half === 2 ? .75 : .5), o.p[1] + .5], dist = (p) => Math.hypot(p[0] - x, p[1] - y);
    const closest = (l, max) => { let b = null, bd = max; l.forEach((o) => { const d = dist(mid(o)); if (d < bd) { bd = d; b = o; } }); return b; };
    const cx = Math.floor(x), cy = Math.floor(y), r = R.reach(S, S.m, R.MAN_CLIMB);
    if (sel || S.full) { // a spot you can use wins; next comes open floor, which you walk to with the tool still in hand
      const all = opts(), floor = r.has(R.idx(cx, cy)) && !same([cx, cy], S.m);
      const o = closest(all.filter((q) => same(q.p, [cx, cy])), 2) || closest(all, floor ? .6 : sel ? 1.05 : .8) || (sel && closest(ledges(), .8));
      if (o) return choose(o);
    }
    if (S.belly.length === 2 && Math.abs(x - S.k[0] - .5) < .8 && y > S.k[1] - 1.05 && y < S.k[1] - .15) return swap();
    const cells = [];
    r.forEach((_, i) => cells.push({ p: [i % R.W, (i / R.W) | 0] }));
    let below = cy; while (R.open(R.at(S, cx, below)) && R.open(R.at(S, cx, below + 1))) below++;
    const to = cells.find((o) => same(o.p, [cx, cy])) || (R.open(R.at(S, cx, cy)) && cells.find((o) => same(o.p, [cx, below]))) || closest(cells, .85);
    if (to && !same(to.p, S.m)) return doAct({ t: "walk", p: to.p });
    if (dist([S.k[0] + .5, S.k[1] + .5]) < .6) { if (sel) { snd.no(); return msg(S.belly.length > 1 ? "The goat is full." : "Get next to the goat to feed it."); } snd.baa(); FX.say("meh", S.k[0] + .5, S.k[1] - .1, "#fff", .8); return; }
    if (!to) { snd.no(); msg(sel ? "You can’t use that there." : R.solid(R.at(S, cx, cy)) ? "That’s solid. Pick a supply first." : "You can’t walk there from here."); }
  }
  async function call() { if (busy || S.lost) return; snd.bell(); if (!(await doAct({ t: "call" })) && !busy) { snd.no(); msg("The goat is as close as it can get."); } }
  function turn() { if (!S.lost) doAct({ t: "turn" }); }
  function rip() { if (busy || S.lost) return; if (!S.belly.length) { snd.no(); return msg("The goat is empty. Feed it something first."); } doAct({ t: "go" }); }
  function swap() { if (R.ordered(S.belly)) doAct({ t: "swap" }); }
  function walk(d) {
    if (busy || S.lost) return;
    const n = R.steps(S, S.m, R.MAN_CLIMB).find((p) => Math.sign(p[0] - S.m[0]) === d);
    if (n) doAct({ t: "walk", p: n }); else V.m.f = d;
  }
  function climb(d) { // up or down a rope
    if (busy || S.lost) return;
    const n = R.steps(S, S.m, R.MAN_CLIMB).find((p) => p[0] === S.m[0] && Math.sign(p[1] - S.m[1]) === d);
    if (n) doAct({ t: "walk", p: n });
  }
  function aim(dx, dy) { // move the highlight to the next thing in that direction; false if there is nothing that way
    const o = opts(); if (!o.length) return false;
    if (!o[cur]) { cur = 0; return true; }
    const mid = (q) => [q.p[0] + (q.half === 1 ? .25 : q.half === 2 ? .75 : .5), q.p[1]], a = mid(o[cur]); let b = -1, bd = 1e9;
    o.forEach((q, i) => { const p = mid(q), along = (p[0] - a[0]) * dx + (p[1] - a[1]) * dy, off = Math.abs((p[0] - a[0]) * dy) + Math.abs((p[1] - a[1]) * dx); if (i !== cur && along > .1 && along + off * 2 < bd) { bd = along + off * 2; b = i; } });
    if (b < 0) return false;
    cur = b; snd.put(); return true;
  }
  function cycle(d) {
    const l = ORDER.filter((k) => S.inv[k]); if (!l.length || busy) return;
    const i = l.indexOf(sel); if (i + d === l.length || (i < 0 && d < 0 ? false : i + d < 0)) { if (sel) pick(sel); return; }
    pick(i < 0 ? l[d > 0 ? 0 : l.length - 1] : l[i + d]);
  }

  // ---------- menus ----------
  const SHEETS = ["settings", "help", "levels", "end", "menu", "story"];
  let back = [];
  const openSheet = () => SHEETS.find((s) => !$(s).hidden);
  function menus() { spent = true; const s = openSheet(), t = !$("title").hidden; input.menu(s ? $(s) : t ? $("title") : !$("win").hidden ? $("win") : null); $("g").inert = !!(s || t); $("title").inert = !!s; }
  function show(id) { const o = openSheet(); if (o) { back.push(o); $(o).hidden = true; } $(id).hidden = false; $(id).scrollTop = 0; menus(); const f = $(id).querySelector("[data-ml-default]") || $(id).querySelector("button"); if (f) f.focus({ preventScroll: true }); snd.put(); }
  function close() { const o = openSheet(); if (o) $(o).hidden = true; const b = back.pop(); if (b) $(b).hidden = false; menus(); if (document.activeElement && !openSheet() && $("title").hidden) document.activeElement.blur(); }
  function shut() { back = []; SHEETS.forEach((s) => ($(s).hidden = true)); }
  const goldCount = (m) => LV.filter((L, i) => data.gold[i] && (m === undefined || L.mine === m)).length;
  function levelTiles(m = LV[data.lv].mine) {
    $("lmine").textContent = MINES[m]; $("lgold").innerHTML = GI.icon("gold") + goldCount(m) + " of 10";
    $("mtabs").innerHTML = ""; MINES.forEach((_, i) => { const b = document.createElement("button"); b.type = "button"; b.className = "bt"; b.textContent = `Mine ${i + 1}`; b.disabled = i * PER > top(); b.setAttribute("aria-pressed", i === m); b.onclick = () => { levelTiles(i); $("mtabs").children[i].focus({ preventScroll: true }); snd.put(); }; $("mtabs").append(b); });
    $("tiles").innerHTML = "";
    LV.forEach((L, i) => { if (L.mine !== m) return; const b = document.createElement("button"); b.type = "button"; b.disabled = i > top(); b.innerHTML = `<b>${i % PER + 1}</b><span>${i > top() ? "Locked" : L.name}</span><i>${data.gold[i] ? GI.icon("gold") : ""}${data.done[i] ? `<span class=ok>${GI.icon("check")}</span>` : ""}</i>`; b.setAttribute("aria-label", `Level ${i % PER + 1}, ${i > top() ? "locked" : L.name}${data.done[i] ? ", finished" : ""}${data.gold[i] ? ", gold found" : ""}`); if (i === data.lv) { b.setAttribute("aria-current", "true"); b.setAttribute("data-ml-default", ""); } b.onclick = () => start(i); $("tiles").append(b); });
  }
  // The not so secret way to open every level: press the button you were told not to press, three times.
  const NOPE = ["Definitely do not press", "Hey! It says do NOT press", "Last warning. Do not press!"];
  let dared = 0;
  function nope() { $("nope").textContent = NOPE[dared]; $("nope").dataset.n = dared; $("nope").hidden = top() >= LV.length - 1; $("noped").textContent = ["", "The goat looked up.", "The goat is walking over here."][dared] || ""; }
  function levels() { dared = 0; levelTiles(); nope(); show("levels"); }
  function start(i, moves) { shut(); $("title").hidden = true; document.body.classList.remove("at-title"); load(i, moves); menus(); if (document.activeElement) document.activeElement.blur(); }
  function toTitle() { run++; busy = false; shut(); $("win").hidden = true; $("title").hidden = false; document.body.classList.add("at-title"); titleUI(); titleScene(); menus(); }
  function titleUI() { $("tplay").textContent = data.done.length || data.moves.length || data.lv ? "Keep digging" : "Dig in"; }
  function resume() { snd.wake(); if (!data.story) { show("story"); tale.start(); } else start(data.lv, data.moves); }
  function storyDone() { if (tale.age() < .6) return; FX.clear(); data.story = true; save(); start(data.lv, data.moves); }
  function pause() { if (openSheet() === "end") return; if (back.includes("end")) return close(); if (openSheet()) return shut(), menus(); if (!$("title").hidden) return; if (sel) return pick(sel); show("menu"); $("mlv").textContent = `Mine ${LV[lv].mine + 1}, level ${lv % PER + 1}: ${LV[lv].name}`; $("mre").disabled = !hist.length; $("mskip").disabled = lv >= LV.length - 1; }

  // ---------- title picture ----------
  const TITLE = { map: ["##########", "#........#", "#........#", "#........#", "#........#", "##########", "##########"], beam: [1.2, 8.4, 0, 4], eggs: [] };
  let tk = 1, tx = 0, ty = 0, tz = 1;
  const tm = puppet("man", [0, 4]), tg = puppet("goat", [0, 4]), still0 = document.createElement("canvas");
  function backdrop(c, w, h, zoom) { // fill w by h with the title mine, floor near the bottom; returns blocks to pixels
    const k = Math.max(w / 7.4, h / 5.2) * zoom, x = c.getContext("2d"); c.width = w; c.height = h;
    x.setTransform(k, 0, 0, k, w / 2 - 5 * k, h * .84 - 5 * k); GI.mine.scene(x, TITLE, k); return k;
  }
  function titleScene() { const c = $("tc"), dp = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * dp), h = Math.round(innerHeight * dp); c.width = w; c.height = h; tk = backdrop(still0, w, h, 1); tx = w / 2 - 5 * tk; ty = h * .84 - 5 * tk; tz = Math.min(h * (w > h ? .42 : .3) / tk, w * .5 / tk) / 1.3; }
  function drawTitle(t) {
    const c = $("tc").getContext("2d"), wide = innerWidth > innerHeight; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(still0, 0, 0);
    const floor = wide ? 5 : 4.35, gap = wide ? innerWidth / innerHeight > 1.3 ? 1.75 : 1.1 : .62;
    const put = (a, cx) => { c.setTransform(tk * tz, 0, 0, tk * tz, tx + tk * cx, ty + tk * floor); a.x = -.5; a.y = -1; A.draw(c, a, t, false, still()); };
    if (!still() && t % 11 > 9.6) { if (tg.do !== "burp") acting(tg, "burp", 1.4); tm.do = "whoa"; } else { tg.do = "idle"; tm.do = "idle"; }
    const room = $("tc").width / (2 * tk * tz); // half the screen, in puppets: nobody gets cut off on a squarer one
    put(tm, 5 - Math.min(gap, room - .78) * tz); put(tg, 5 + Math.min(gap * .85, room - .95) * tz); c.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------- the opening cartoon: how the goat got you both stuck. No reading needed. ----------
  const tale = (() => {
    const MAP = { map: ["##########", "##########", "#........#", "#........#", "#X.......#", "##########", "##########"], eggs: [["fossil", 6.9, 6.0, 1.1, -.05], ["duck", 2.4, 5.9, .7, .15], ["cassette", 3.4, 1.1, .75, -.2], ["bone", 7.6, .9, .5, .5]] };
    const GOAT = 5.75, back = document.createElement("canvas");
    let m, k, t0 = 0, next = 0, sticks, rocks, dim, k0 = 1, ox = 0, oy = 0, size = "", jolt = 0;
    const go = (a, x, from, to) => (t) => { const u = Math.max(0, Math.min(1, (t - from) / (to - from))), x0 = a.x0 ?? (a.x0 = a.x); a.x = x0 + (x - x0) * u; if (u >= 1) { a.x0 = undefined; if (a.do === "walk") a.do = "idle"; return true; } };
    let moves = [];
    const walk = (a, x, dur) => { acting(a, "walk"); a.x0 = undefined; const t = age(); moves.push(go(a, x, t, t + dur)); };
    const bite = (n) => { sticks = n; acting(k, "eat", .95); snd.munch(); FX.say("nom nom", k.x + .7, 3.7, "#ffe9b8"); };
    const STEPS = [
      [.1, () => { walk(m, 3.4, 2); walk(k, GOAT, 2.7); }],
      [.5, () => snd.clop()], [.9, () => snd.step()], [1.3, () => snd.clop()], [1.7, () => snd.step()], [2.1, () => snd.clop()], [2.5, () => snd.clop()],
      [3.3, () => bite(2)], [3.9, () => { acting(m, "whoa"); snd.gasp(); }], [4.2, () => { k.plump = 1; bite(1); }], [5.1, () => { k.plump = 2; bite(0); }],
      [6.1, () => { acting(k, "swell", 1.2); snd.rumble(); FX.say("uh oh", k.x + .5, 3.7, "#ffb13d"); }],
      [6.8, () => { k.f = -1; snd.rumble(); }], [7.1, () => acting(m, "duck")],
      [7.3, () => { acting(k, "burp", 1.5); }],
      [7.85, () => { const p = A.spot(k, "mouth", false); snd.burp(); snd.big(); FX.say("BUUUUUURP!", 5, 2.9, "#ffb13d", 1.5); FX.burp(p[0], p[1], -1, 4.3); k.plump = 0; jolt = .3; m.crispy = true; input.rumble(undefined, 400, 1); }],
      [8.4, () => { snd.boom(); [[1, 4], [2, 4], [1, 3], [2, 3], [1, 2]].forEach(([x, y], i) => rocks.push({ x, y, at: age() + i * .16 })); }],
      [9.6, () => { acting(m, "crispy", .1); snd.cough(); FX.smoke(m, 3); }], [10.1, () => { k.do = "idle"; snd.baa(); FX.say("meh", k.x + .5, 3.7, "#fff"); }],
      [11, () => done()],
    ];
    const age = () => now() - t0;
    function done() { next = STEPS.length; $("scap").hidden = false; $("snext").textContent = "Start digging"; $("snext").classList.add("go"); }
    function start() { t0 = now(); next = 0; moves = []; rocks = []; sticks = 3; dim = 0; jolt = 0; size = ""; m = puppet("man", [1, 4]); k = puppet("goat", [.9, 4]); FX.clear(); $("scap").hidden = true; $("snext").textContent = "Skip"; $("snext").classList.remove("go"); }
    function fit() {
      const c = $("sc"), dp = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * dp), h = Math.round(innerHeight * dp);
      if (size === w + "x" + h) return;
      size = w + "x" + h; c.width = back.width = w; c.height = back.height = h; k0 = Math.min(w / 8.5, h / (w > h ? 5.1 : 6)); ox = w / 2 - 5 * k0; oy = h * (w > h ? .8 : .56) - 5 * k0;
      const x = back.getContext("2d"); x.setTransform(k0, 0, 0, k0, ox, oy); GI.mine.scene(x, MAP, k0, [-ox / k0, -oy / k0, w / k0, h / k0]); FX.top = -oy / k0;
    }
    function props(c) {
      const wood = GI.mine.board, b = GI.iconImg("beans"), d = GI.iconImg("dyn");
      wood(4.72, 3.9, .13, 1.1, c); wood(4.12, 2.72, 1.33, 1.28, c); c.strokeStyle = "#2b1a30"; c.lineWidth = .05; c.strokeRect(4.12, 2.72, 1.33, 1.28); // the sign nobody reads
      c.fillStyle = "#fff6e0"; c.fillRect(4.22, 2.82, 1.13, 1.08);
      if (b.complete) c.drawImage(b, 4.52, 2.85, .54, .57); c.strokeStyle = "#d8322f"; c.lineWidth = .08; c.beginPath(); c.arc(4.79, 3.14, .29, 0, 7); c.moveTo(4.59, 2.94); c.lineTo(4.99, 3.34); c.stroke();
      c.save(); c.scale(.01, .01); c.font = "800 17px Nunito,sans-serif"; c.textAlign = "center"; c.fillStyle = "#2b1a30"; c.fillText("DO NOT FEED", 478.5, 364, 106); c.fillText("THE GOAT", 478.5, 382, 106); c.restore();
      if (d.complete) for (let i = 0; i < sticks; i++) c.drawImage(d, 7.12 + [0, .5, .25][i], 3.84 - (i === 2 ? .2 : 0), .62, .65);
      wood(7.1, 4.3, 1.2, .7, c); c.lineWidth = .05; c.strokeStyle = "#2b1a30"; c.strokeRect(7.1, 4.3, 1.2, .7); c.beginPath(); c.moveTo(7.1, 4.65); c.lineTo(8.3, 4.65); c.stroke();
    }
    function draw() {
      fit(); const t = age(), T0 = now(), quiet = still(), c = $("sc").getContext("2d");
      while (next < STEPS.length && t >= STEPS[next][0]) STEPS[next++][1]();
      moves = moves.filter((f) => !f(t));
      c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(back, 0, 0); c.setTransform(k0, 0, 0, k0, ox, oy);
      if (jolt > 0) { if (set.get().shake && !quiet) c.translate((Math.random() - .5) * jolt, (Math.random() - .5) * jolt); jolt = Math.max(0, jolt * .94 - .003); }
      props(c);
      for (const r of rocks) { const u = (t - r.at) / .4; if (u < 0) continue; if (u >= 1 && !r.hit) { r.hit = true; snd.thud(); FX.dust([[r.x, r.y]], "#8fa9ba"); jolt = .2; } GI.mine.piece(c, "r", r.x, r.y - 3 * (1 - Math.min(1, u) ** 2)); }
      A.draw(c, m, T0, false, quiet); A.draw(c, k, T0, false, quiet); FX.draw(c, T0);
    }
    return { start, draw, age, get step() { return next; } };
  })();

  // ---------- the panel ----------
  const lab = (k, n) => GI.icon(k) + "<span>" + n + "</span>";
  function ui() {
    $("nm").textContent = LV[lv].name; $("lv").innerHTML = (mode !== "up" ? `${LV[lv].mine + 1}-${lv % PER + 1}` : `Mine ${LV[lv].mine + 1}, level ${lv % PER + 1}`) + (S.got || data.gold[lv] ? GI.icon("gold") : "");
    const items = ORDER.filter((k) => k in LV[lv].items), box = $("its"), key = items.join();
    if (box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = ""; items.forEach((k) => { const b = document.createElement("button"); b.type = "button"; b.className = "it"; b.dataset.it = k; b.onclick = () => pick(k); box.append(b); }); }
    for (const b of box.children) { const k = b.dataset.it, n = S.inv[k], h = GI.icon(k) + `<span>${NAME[k]}</span>` + (n > 1 ? `<b>${n}</b>` : ""); if (b.dataset.n !== String(n)) { b.innerHTML = h; b.dataset.n = n; } b.disabled = !n; b.setAttribute("aria-pressed", sel === k); b.setAttribute("aria-label", `${NAME[k]}, ${n} left`); }
    const B = S.belly, two = B.length === 2 && !S.lost && !sel && !busy, o = R.ordered(B); $("be").hidden = !two; $("msg").hidden = two;
    if (two) { $("be").disabled = !o; $("be").innerHTML = B.map((k, i) => `<b>${o ? `<em>${i + 1}</em>` : ""}${GI.icon(k)}</b>`).join(`<i>${o ? "then" : "+"}</i>`) + `<span>${o ? "Tap to swap" : R.mixes(B) ? "Uh oh, they’re mixing" : "Double helping"}</span>`; $("be").setAttribute("aria-label", o ? `The goat ate ${NAME[B[0]]}, then ${NAME[B[1]]}. Swap the order` : "The goat is full"); }
    $("go").disabled = !B.length && !busy; $("go").classList.toggle("hot", B.length > 0 && !busy && !S.lost);
    $("un").disabled = !hist.length; $("un").classList.toggle("hot", !!S.lost && !busy); $("re").disabled = !hist.length;
  }

  const input = ML.input.create({
    actions: {
      confirm: { keys: ["Enter", "NumpadEnter", "Space"], pad: [0], label: "Use what you’re holding", touch: "Tap a glowing spot" },
      left: { keys: ["ArrowLeft", "KeyA"], pad: [14], axis: [0, -1], label: "Walk left, or move the highlight", touch: "Tap the ground" }, right: { keys: ["ArrowRight", "KeyD"], pad: [15], axis: [0, 1], label: "Walk right, or move the highlight", touch: "Tap the ground" },
      next: { keys: ["KeyE", "PageDown"], pad: [5], label: "Next supply (or press 1 to 4)", touch: "Tap a supply" }, prev: { keys: ["KeyQ", "PageUp"], pad: [4] },
      rip: { keys: ["KeyG"], pad: [7], label: "Let it rip!", touch: "Tap Let it rip!" }, second: { keys: ["KeyC", "KeyX"], pad: [2], label: "Call the goat", touch: "Tap Call goat" },
      turn: { keys: ["KeyT"], pad: [3], label: "Turn the goat", touch: "Tap Turn goat" }, swap: { keys: ["KeyF"], pad: [6], label: "Swap the snack order", touch: "Tap 1 and 2" }, fine: null,
      undo: { keys: ["KeyU", "KeyZ", "Backspace"], pad: [1], label: "Undo", touch: "Tap Undo" }, redo: { keys: ["KeyR"], pad: [], label: "Restart the level", touch: "Tap Restart" },
      mute: { keys: ["KeyM"], pad: [], label: "Sound on or off", touch: "In Settings" }, help: { keys: ["KeyH", "Slash"], pad: [8], label: "How to play", touch: "In the menu" }, pause: { keys: ["Escape", "KeyP"], pad: [9], label: "Menu", touch: "Tap Menu" },
      one: { keys: ["Digit1", "Numpad1"], pad: [] }, two: { keys: ["Digit2", "Numpad2"], pad: [] }, three: { keys: ["Digit3", "Numpad3"], pad: [] }, four: { keys: ["Digit4", "Numpad4"], pad: [] },
    },
    onPauseKey: pause, onMenuBack: () => { if (openSheet() === "end") toTitle(); else if (openSheet()) close(); },
  });
  const hold = {}, aimed = {};
  let spent = false; // the press that closed a menu or started a level does nothing else until you let go
  function press(p) { // Enter presses a menu's main button even when nothing has the focus yet
    const box = openSheet() ? $(openSheet()) : $("title").hidden ? $("win") : $("title"), b = box.querySelector("[data-ml-default]");
    if (p("confirm") && b && input.device() === "keyboard" && document.activeElement === document.body) b.click();
  }
  function controls(t) {
    input.update();
    const p = (a) => input.pressed(a);
    if (p("mute")) { set.set({ sound: !set.get().sound }); if ($("title").hidden && !openSheet()) msg(set.get().sound ? "Sound on." : "Sound off."); }
    if (openSheet() || !$("title").hidden) { if (p("help") && !openSheet()) help(); else press(p); return; }
    if (!$("win").hidden) return press(p);
    if (spent && ["confirm", "undo"].some((a) => p(a) || input.down(a))) return;
    spent = false;
    if (p("help")) return help();
    const onBtn = document.activeElement && document.activeElement.matches("#g button") && input.device() === "keyboard";
    for (const [a, dx, dy] of [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]]) {
      const first = p(a), again = input.down(a) && t > (hold[a] || Infinity);
      if (first || again) { hold[a] = t + (first ? .3 : .02); 
        // Arrows step through the spots you can use. When there isn't one that way, you walk. Holding the key only ever walks.
        if (first) aimed[a] = (sel || (S.full && (dy || cur >= 0))) && aim(dx, dy);
        if (!aimed[a]) { if (dx) walk(dx); else climb(dy); } } else if (!input.down(a)) hold[a] = Infinity;
    }
    if (p("confirm") && !onBtn) { const o = opts(); const b = sel ? [] : R.bounces(S); if (o.length && !busy) choose(o[cur] || o[0]); else if (b.length && !busy) doAct({ t: "walk", p: b[0].p }); else if (!busy && !S.lost) { snd.no(); if (!sel) msg("Pick a supply first."); } }
    if (p("undo")) { if (sel) pick(sel); else undo(); }
    if (p("next")) cycle(1); if (p("prev")) cycle(-1);
    if (p("rip")) rip(); if (p("second")) call(); if (p("turn")) turn(); if (p("swap")) swap(); if (p("redo")) restart();
    const items = ORDER.filter((k) => k in LV[lv].items); ["one", "two", "three", "four"].forEach((a, i) => { if (p(a) && items[i]) pick(items[i]); });
  }
  function help() { document.querySelectorAll("#htab [data-m]").forEach((r) => (r.hidden = top() < r.dataset.m * PER));  $("ctl").innerHTML = ""; $("ctl").append(input.controlsTable({ actions: ["left", "right", "next", "confirm", "second", "turn", "rip", "swap", "undo", "redo", "pause", "help", "mute"] })); show("help"); }

  c2.addEventListener("pointerdown", (e) => { if (e.button) return; snd.wake(); if (document.activeElement) document.activeElement.blur(); const r = c2.getBoundingClientRect(); tap((e.clientX - r.left) / r.width * W0[2] + W0[0], (e.clientY - r.top) / r.height * W0[3] + W0[1]); });
  addEventListener("keydown", () => snd.wake()); addEventListener("pointerdown", () => snd.wake());
  $("go").innerHTML = lab("rip", "Let it rip!"); $("ca").innerHTML = lab("call", "Call goat"); $("tu").innerHTML = lab("turn", "Turn goat"); $("un").innerHTML = lab("undo", "Undo"); $("re").innerHTML = lab("redo", "Restart"); $("me").innerHTML = lab("menu", "Menu");
  [["un", "Undo"], ["re", "Restart"], ["me", "Menu"]].forEach(([i, n]) => $(i).setAttribute("aria-label", n));
  document.querySelectorAll("[data-ic]").forEach((t) => (t.innerHTML = GI.icon(t.dataset.ic) + t.textContent));
  const on = (id, f) => ($(id).onclick = (e) => { if (e.detail && e.currentTarget.closest("#g")) e.currentTarget.blur(); f(); });
  on("go", rip); on("ca", call); on("tu", turn); on("un", undo); on("re", restart); on("me", pause); on("be", swap);
  on("wnext", next); on("wagain", restart0); on("wback", undo);
  function restart0() { load(lv); menus(); }
  on("tplay", resume); on("tlev", () => { levels(); }); on("thelp", help); on("tset", () => show("settings"));
  on("snext", storyDone);
  on("mskip", () => { data.open = Math.max(data.open, lv + 1); start(lv + 1); msg("Skipped. The goat won’t tell anyone."); }); on("mlev", () => { levels(); }); on("mhelp", help); on("mset", () => show("settings")); on("mquit", toTitle); on("mre", () => { shut(); restart(); menus(); });
  on("nope", () => {
    if (++dared < NOPE.length) { nope(); return dared === 1 ? snd.baa() : snd.rumble(); }
    dared = 0; data.open = LV.length - 1; data.story = true; save(); levelTiles(MINES.indexOf($("lmine").textContent)); nope(); snd.munch(); snd.burp();
    $("noped").textContent = "You pressed it. The goat ate all the locks, so every level is open.";
    $("tiles").children[0].focus({ preventScroll: true });
  });
  on("elev", () => { levels(); }); on("etitle", toTitle);
  let sure = 0; on("wipe", () => { if (!sure) { sure = setTimeout(() => { sure = 0; $("wipe").textContent = "Start over from level 1"; }, 4000); $("wipe").textContent = "Erase everything? Tap again"; return; } clearTimeout(sure); sure = 0; $("wipe").textContent = "Start over from level 1"; data = fresh(); save(); toTitle(); });
  on("full", () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); }); if (!document.documentElement.requestFullscreen) $("full").hidden = true;
  document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = close));
  $("spanel").append(ML.input.settingsPanel());
  let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout, 100); });
  let text = set.get().text; set.onChange((s) => { if (s.text !== text) { text = s.text; layout(); } });

  function pace(ms) { // average time between frames
    if (before === Infinity) return;
    if (before && ms > before * .85) { sharp = was; before = Infinity; return layout(); } // fewer pixels didn't help (a 30 Hz screen, low power mode), so go back and stop trying
    if (ms < 26 || c2.width < 1100) { before = 0; return; }
    before = ms; was = sharp; sharp = c2.width * .75; layout();
  }
  let last = 0;
  function loop(ms) {
    requestAnimationFrame(loop);
    const t = ms / 1000; controls(t);
    if (document.hidden) { seen = 0; return; }
    if (seen && mode === "pc" && S && $("title").hidden) { slow += Math.min(200, ms - seen); if (++frames === 90) { pace(slow / 90); slow = frames = 0; } }
    seen = ms;
    if (!busy && !FX.busy && ms - last < 30) return; // half speed when nothing much is happening
    last = ms;
    if (!$("story").hidden) tale.draw();
    else if (!$("title").hidden) drawTitle(now());
    else if (S && V) { board(now()); if (V.fuse && V.fuse.im) { const { im, p, u } = V.fuse, c = c2.getContext("2d"), z = .8 + Math.sin(u * 40) * .06; c.drawImage(im, p[0] + .5 - z / 2, p[1] + .5 - z / 2, z, z * 1.04); } }
  }

  GI.game = { act: doAct, load, undo, tap, start, get S() { return S; }, get busy() { return busy; }, tale, get aimed() { return opts()[cur]; }, set fast(v) { fast = v; }, pace, get data() { return data; }, get view() { return { T, at: W0, mode, V }; } };
  document.body.classList.add("at-title"); titleUI(); layout(); menus();
  Promise.all([A.load("hi"), GI.mine.load("fossil", "art/fossil.webp"), GI.mine.load("alien", "art/alien.webp"), document.fonts.load("800 10px Nunito"), document.fonts.load('400 10px "Lilita One"')]).then(() => { titleScene(); if (S) scene(); document.documentElement.dataset.ready = "1"; });
  Object.keys(NAME).forEach(GI.iconImg);
  requestAnimationFrame(loop);
})();
