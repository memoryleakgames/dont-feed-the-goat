/* Goat Included: playing, menus, saving. The rules live in js/rules.js; this file shows what they decide. */
(function () {
  "use strict";
  const GI = window.GI, R = GI.rules, LV = GI.LEVELS, FX = GI.fx, snd = GI.snd, A = GI.actors, set = ML.input.settings;
  const $ = (id) => document.getElementById(id), now = () => performance.now() / 1000;
  const ORDER = ["pick", "dyn", "beans", "water"], NAME = { pick: "Pickaxe", dyn: "Dynamite", beans: "Beans", water: "Water" };
  const TIP = {
    pick: "Tap dirt to chip it, or tap the goat to feed it.", dyn: "Tap a glowing spot to blow it up, or tap the goat to feed it.",
    beans: "Tap yourself to eat the beans, or tap the goat to feed it.", water: "Tap lava to cool a little, or tap the goat to feed it.",
  };

  // ---------- saving ----------
  const store = ML.save.create({ game: "gi", version: 1, build: "1.0", check: (d) => Array.isArray(d.done) && Array.isArray(d.gold) });
  const fresh = () => ({ lv: 0, open: 0, done: [], gold: [], moves: [], story: false });
  const loaded = store.load();
  let data = Object.assign(fresh(), loaded.data || {});
  const save = () => { if (loaded.status !== "newer") store.write(data); };

  // ---------- state ----------
  let lv = 0, S, hist = [], sel = null, cur = -1, busy = false, run = 0, fast = false, ready = false;
  let V; // what's on screen while events play: { g, m, k, au, wait }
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
    if (S.lost === "m") { V.m.crispy = true; V.m.do = "crispy"; }
    if (S.lost === "k") { V.k.crispy = true; V.k.do = "crispy"; }
    dirty = true;
  }
  function acting(a, what, dur, extra) { a.do = what; a.t0 = now(); a.dur = dur || 0; Object.assign(a, extra || {}); }

  // ---------- layout: one arrangement each for upright, sideways and big screens ----------
  const c0 = $("c0"), c1 = $("c1"), c2 = $("c2");
  function layout() {
    const safe = document.documentElement.classList.contains("ml-tv") ? Math.min(innerWidth, innerHeight) * .05 : 0;
    const pad = getComputedStyle($("notch")), inset = ["Left", "Top", "Right", "Bottom"].map((k) => parseFloat(pad["padding" + k]) || 0); // notch and home bar
    const vw = innerWidth - safe * 2 - inset[0] - inset[2], vh = innerHeight - safe * 2 - inset[1] - inset[3], ts = { normal: 1, large: 1.25, tv: 1.6 }[set.get().text] || 1;
    mode = vw < vh * .95 ? "up" : vh < 560 ? "sd" : "pc"; small = mode !== "pc";
    const trim = small || vw < 1100 ? .5 : 0;
    const cw = R.W - 2 * trim, rh = R.H - 2 * trim;
    let v;
    if (mode === "up") {
      const wide = vw > 600, k = wide ? 1.5 : 1, s = vh < 700 ? .86 : 1, rest = wide ? 610 : vh < 700 ? 340 : 400, q = Math.min(ts, 1.2);
      T = Math.min(vw / cw, (vh - rest) / rh);
      v = { h: 27 * k, f: 15 * k * q, fs: 13 * k * q, fg: 22 * k, gap: 11 * k * s, g2: 8 * k, ih: 88 * k * s, ic: 56 * k * s, bh: 50 * k * s, bi: 22 * k, rd: 14 * k, c: 0 };
    } else if (mode === "sd") {
      const bh = Math.max(44, Math.min(66, (vh - 34) / 5)), q = Math.min(ts, 1.15);
      v = { h: 17 * q, f: 14 * q, fs: 12 * q, fg: 13 * q, gap: 8, g2: vh < 330 ? 4 : 7, ih: bh, ic: bh * .8, bh, bi: bh * .42, rd: 12, c: Math.max(58, bh * 1.12), cr: Math.max(72, bh * 1.25) };
      // The rock runs to the edges of the screen. Only the cave has to stay clear of the buttons.
      const box = cave(), l = inset[0] + safe + v.c + 14, r = inset[2] + safe + v.cr + 14, w = innerWidth - l - r;
      T = Math.min(w / (box[2] - box[0] + .3), vh / (box[3] - box[1] + .75), 120);
      const w0 = innerWidth / T, h0 = innerHeight / T;
      W0 = [(box[0] + box[2]) / 2 - (l + w / 2) / T, (box[1] + box[3]) / 2 - (inset[1] + safe + vh / 2) / T, w0, h0];
    } else {
      const c = Math.max(310, Math.min(560, vw * .2)) * (ts > 1 ? 1.25 : 1), k = Math.min(c / 360, vh / 790);
      T = Math.min((vw - c - 90 * Math.min(1, k)) / cw, (vh - 40) / rh);
      v = { h: 40 * k, f: 18 * k * (ts > 1 ? 1.1 : 1), fs: 15.5 * k, fg: 32 * k, gap: 20 * k, g2: 12 * k, ih: 134 * k, ic: 92 * k, bh: 58 * k, bi: 28 * k, rd: 18 * k, c };
    }
    if (mode !== "sd") W0 = [trim, trim, cw, rh];
    v.t = T;
    for (const k in v) document.body.style.setProperty("--" + k, v[k] + "px");
    const title = document.body.classList.contains("at-title");
    document.body.className = mode + (title ? " at-title" : "");
    const L = $("pl"), Q = $("pr"), P = mode === "up" ? [["hd"], ["tip", "its", "act", "sys"]] : mode === "sd" ? [["me", "its"], ["act", "un"]] : [[], ["hd", "tip", "its", "act", "sys"]];
    P[0].forEach((id) => L.append($(id))); P[1].forEach((id) => Q.append($(id)));
    if (mode === "sd") $("b").append($("tip"), $("hd")); else $("sys").append($("un"), $("re"), $("me"));
    $("b").style.width = W0[2] * T + "px"; $("b").style.height = W0[3] * T + "px"; FX.top = W0[1];
    D = Math.min(devicePixelRatio || 1, 3, 2600 / (W0[2] * T));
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
    c.save(); GI.mine.clipCave(c); GI.lava.draw(c, V.g, quiet ? t * .4 : t, T * D); c.restore();
    GI.mine.flag(c, S.ex, quiet ? 1 : t);
    if (V.au) { const stuck = !R.open(V.g[R.idx(Math.round(V.au[0]), Math.round(V.au[1]))]); GI.mine.nugget(c, V.au[0] + .5, V.au[1] + (stuck ? .5 : .78), stuck ? 1 : .9, t, stuck); }
    const near = Math.abs(m.x - k.x) < .4 && Math.abs(m.y - k.y) < .4 && k.do !== "rocket";
    m.ox = near ? -.22 : 0; k.ox = near ? .2 : 0;
    A.draw(c, m, t, small, quiet); A.draw(c, k, t, small, quiet);
    const gas = []; V.g.forEach((v, i) => { if (v === "g") gas.push([i % R.W, (i / R.W) | 0]); });
    if (gas.length) FX.gas(c, gas, quiet ? 0 : t);
    if (!busy) bubbles(c, t);
    if (!busy && !S.lost && !S.won) spots(c, t);
    FX.draw(c, t);
  }
  function bubbles(c, t) { // what's in the goat
    const b = S.belly, x = V.k.x + .5 + (V.k.ox || 0) - .05 * V.k.f, y = Math.max(W0[1] + .42, V.k.y - .62), r = small ? .33 : .28;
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
    if (!sel && !S.full) return;
    opts().forEach((o, i) => {
      const on = i === cur, e = o.goat || o.self ? -.04 : .07, both = o.half, x = o.p[0] + (both === 2 ? .52 : e), w = both ? .46 : 1 - 2 * e, col = o.goat ? "#8dffa8" : "#ffe14d", pulse = .5 + .5 * Math.sin(t * 5);
      c.beginPath(); c.roundRect(x, o.p[1] + e, w, 1 - 2 * e, .16);
      c.globalAlpha = on ? .3 : .1 + .1 * pulse; c.fillStyle = col; c.fill(); c.globalAlpha = 1;
      c.setLineDash(on ? [] : [.16, .1]); c.lineDashOffset = -t * .3; c.lineWidth = on ? .16 : .11; c.strokeStyle = "#2b1a30"; c.stroke(); c.lineWidth = on ? .1 : .06; c.strokeStyle = col; c.stroke();
      if (o.ledge) { c.setLineDash([.08, .12]); c.lineWidth = .06; c.beginPath(); c.moveTo(V.m.x + .5, V.m.y); c.quadraticCurveTo(V.m.x + .5, o.p[1] - .1, o.p[0] + .5, o.p[1] + .5); c.stroke(); }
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
  function tween(s, f) {
    if (fast) { f(1); return Promise.resolve(); }
    const id = run, t0 = now();
    return new Promise((r) => { const go = () => { if (id !== run) return r(); const u = Math.min(1, (now() - t0) / s); f(u); u < 1 ? requestAnimationFrame(go) : r(); }; go(); });
  }
  async function movePath(a, path, fall) {
    const id = run;
    for (let i = 1; i < path.length; i++) {
      if (id !== run) return;
      const [x0, y0] = path[i - 1], [x1, y1] = path[i], dx = x1 - x0, dy = y1 - y0;
      if (dx) a.f = dx > 0 ? 1 : -1;
      if (a.do !== (fall || dy > 1 ? "fall" : "walk")) acting(a, fall || dy > 1 ? "fall" : "walk");
      a.who === "man" ? snd.step() : snd.clop();
      if (!dy) await tween(.17, (u) => { a.x = x0 + dx * u; });
      else if (dy < 0) await tween(.26 + .07 * -dy, (u) => { a.air = u < 1; const up = Math.min(1, u * 1.6); a.y = y0 + dy * (1 - (1 - up) * (1 - up)) - Math.sin(u * Math.PI) * .18; a.x = x0 + dx * Math.max(0, (u - .3) / .7); });
      else { await tween(.12 * Math.max(1, Math.sqrt(dy)) + (dx ? .13 : 0), (u) => { a.air = u < 1; const s = dx ? Math.max(0, (u - .35) / .65) : u; a.x = x0 + dx * Math.min(1, u * 2.2); a.y = y0 + dy * s * s; }); if (dy > 1 || fall) { snd.thud(); shake = .1; } }
    }
    a.do = "idle"; a.air = false;
  }
  async function play(ev) {
    const id = run, m = V.m, k = V.k, alive = () => id === run, grid = (g) => { V.g = g; dirty = true; };
    const look = (p) => { if (p[0] !== m.x) m.f = p[0] > m.x ? 1 : -1; };
    for (const e of ev) {
      if (!alive()) return;
      const kp = [k.x, k.y];
      switch (e.t) {
        case "move": closeUp(null, false); await movePath(e.who === "m" ? m : k, e.path, e.fall); break;
        case "turn": k.f = e.f; snd.clop(); acting(k, "walk"); await wait(.16); k.do = "idle"; break;
        case "swap": snd.swap(); break;
        case "feed":
          look(kp); acting(m, "offer", .4, { it: e.it }); await wait(.32); if (!alive()) return;
          acting(k, "eat", .95); snd.munch(); FX.say("nom nom", k.x + .5, k.y - .1, "#ffe9b8", .8); await wait(.3); m.do = "idle"; await wait(.45); k.plump = e.n; await wait(.2); k.do = "idle"; break;
        case "eat":
          acting(m, "eat", 1); snd.munch(); FX.say("nom nom", m.x + .5, m.y - .1, "#ffe9b8", .8); await wait(1); if (!alive()) return;
          acting(m, "swell", .7); snd.rumble(); m.plump = 1; await wait(.7); m.do = "idle"; break;
        case "chip": look(e.p); acting(m, "swing", .55); await wait(.36); if (!alive()) return; snd.chip(); grid(e.g); FX.dust([e.p]); shake = .07; await wait(.2); m.do = "idle"; break;
        case "fuse": look(e.p); acting(m, "toss", .5, { it: "dyn" }); await wait(.3); if (!alive()) return; V.fuse = 1; { const im = GI.iconImg("dyn"), p = e.p; snd.fuse(); acting(m, "duck"); await tween(.75, (u) => { V.fuse = { im, p, u }; }); V.fuse = null; } break;
        case "splash": look(e.p); acting(m, "toss", .45, { it: "water" }); await wait(.26); snd.splash(); FX.splash(e.p[0] + .5, e.p[1] + .1); await wait(.2); m.do = "idle"; break;
        case "boom": {
          const cells = e.cells.map((i) => [i % R.W, (i / R.W) | 0]), old = V.g;
          e.big ? snd.big() : snd.boom(); FX.flame(cells.filter(([x, y]) => old[R.idx(x, y)] !== "#" && old[R.idx(x, y)] !== "l"), e.big);
          FX.dust(cells.filter(([x, y]) => R.breaks(old[R.idx(x, y)]) && !R.breaks(e.g[R.idx(x, y)])), "#8fa9ba"); grid(e.g); shake = e.big ? .55 : .28;
          input.rumble(undefined, e.big ? 400 : 160, e.big ? 1 : .6);
          if (e.big) { FX.say("KA-BOOOM!", 5, 3.4, "#ffcf5c", 1.6); m.crispy = k.crispy = true; m.do = "whoa"; k.do = "crispy"; FX.smoke(m, 1.4); FX.smoke(k, 1.4); }
          await wait(e.big ? 1.15 : .5); if (m.do === "duck") m.do = "idle"; break;
        }
        case "burp":
          closeUp(k); await wait(small ? .25 : 0); acting(k, "burp", 1.35); await wait(.5); if (!alive()) return;
          { snd.burp(); const p = A.spot(k, "mouth", small); FX.say("BUUUURP!", k.x + .5, k.y - .25, "#ffb13d", 1.25); FX.burp(p[0], p[1], k.f, Math.max(1, e.n)); shake = .15; if (m.do === "idle") acting(m, "whoa"); }
          await wait(.42); closeUp(null, false); break;
        case "fart":
          closeUp(k); await wait(small ? .25 : 0); acting(k, "fart", 1.7); await wait(.58); if (!alive()) return;
          { snd.fart(); const p = A.spot(k, "butt", small); FX.say("PFFFRRRT!", k.x + .5, k.y - .25, "#c9ee4f", 1.2); FX.puff(p[0], p[1], k.f, 12); if (m.do === "idle") acting(m, "whoa"); }
          await wait(.75); closeUp(null, false); break;
        case "gas": { const g = V.g.slice(); for (const p of e.cells) { if (!alive()) return; g[R.idx(p[0], p[1])] = "g"; grid(g.slice()); await wait(.035); } grid(e.g); await wait(.25); break; }
        case "boost": {
          look(e.to); m.f = e.to[0] > e.from[0] ? 1 : -1; snd.toot(); acting(m, "toot", .7); FX.say("toot!", e.from[0] + .5, e.from[1] - .2, "#c9ee4f"); FX.puff(e.from[0] + .5, e.from[1] + .7, m.f, 10); m.plump = 0; m.air = true;
          await tween(.7, (u) => { const up = Math.min(1, u * 1.45); m.y = e.from[1] + (e.to[1] - e.from[1]) * (1 - (1 - up) ** 2) - Math.sin(Math.max(0, u - .55) / .45 * Math.PI) * .3; m.x = e.from[0] + (e.to[0] - e.from[0]) * Math.max(0, (u - .5) * 2); }); m.air = false; m.do = "idle"; snd.thud(); break;
        }
        case "pee": {
          closeUp(k); await wait(small ? .25 : 0); acting(k, "pee", 1.5); await wait(.28); if (!alive()) return;
          const p = A.spot(k, "pee", small); p[0] = k.x + .5 + k.f * .05 + (k.ox || 0); snd.pee(); FX.say(e.hit ? "ahhhhh" : "oops", k.x + .5, k.y - .25, "#ffe45c"); FX.stream(p[0], p[1], e.to[0] + .5, e.to[1] + (e.hit ? .1 : .95), 1.15); if (m.do === "idle") acting(m, "whoa");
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
          closeUp(k); acting(k, "swell", 1); snd.rumble(); FX.say("uh oh", k.x + .5, k.y - .25, "#c9ee4f"); if (m.do === "idle") acting(m, "whoa"); await wait(1); if (!alive()) return; closeUp(null, false);
          if (e.ride) { const x = m.x, y = m.y; acting(m, "ride"); m.air = true; await tween(.22, (u) => { m.x = x + (k.x - x) * u; m.y = y + (k.y - .45 - y) * u; }); }
          acting(k, "rocket"); k.air = true; snd.rocket(); input.rumble(undefined, 700, .8);
          const y0 = e.from[1], y1 = e.to[1], x = e.from[0]; let last = y0;
          await tween(1.05, (u) => {
            const y = y0 + (y1 - y0) * u * u; k.x = x; k.y = y; if (e.ride) { m.x = x; m.y = Math.max(y1 - .1, y - .55); } shake = .16; FX.exhaust(x + .5, y + 1.15);
            while (last > Math.ceil(y - .4) && last > y1) { last--; const i = R.idx(x, last); if (R.breaks(V.g[i])) { const g = V.g.slice(); FX.dust([[x, last]], g[i] === "r" ? "#8fa9ba" : "#a2683f"); g[i] = " "; grid(g); snd.boom(); } }
          });
          if (!alive()) return; FX.say("WHEEEE!", x + .5, y1 + 1.2, "#ffcf5c", 1.2); await wait(.3); k.air = m.air = false; k.do = "idle"; if (e.ride) { m.y = y1; m.do = "idle"; } break;
        }
        case "grid": grid(e.g); break;
        case "lava": grid(e.g); await wait(.14); break;
        case "singe": {
          const a = e.who === "m" ? m : k; snd.singe(); a.crispy = true; acting(a, "crispy", 1); a.air = true; FX.say("HOT HOT HOT!", a.x + .5, a.y - .4, "#ff8a4a", 1.1); const y = a.y; FX.smoke(a, 2.5);
          await tween(.75, (u) => { a.y = y - Math.abs(Math.sin(u * Math.PI * 2)) * (1.1 - u * .6) - .55 * u; }); break;
        }
        case "gold": V.au = null; snd.gold(); FX.say("gold!", m.x + .5, m.y - .2, "#ffe06a"); await wait(.25); break;
        case "gulp": V.au = null; V.wait = 3; acting(k, "gulp", .6); snd.gulp(); FX.say("gulp", k.x + .5, k.y - .2, "#ffe06a"); await wait(.65); k.do = "idle"; break;
        case "goldfall": { const [x0, y0] = e.from; V.au = [x0, y0]; await tween(.12 * Math.sqrt(e.to[1] - y0) + .06, (u) => { V.au = [x0, y0 + (e.to[1] - y0) * u * u]; }); snd.put(); break; }
        case "rumble": V.wait = e.n; snd.rumble(); await wait(.15); break;
        case "plop": V.wait = 0; acting(k, "fart", .8); await wait(.35); if (!alive()) return; snd.plop(); V.au = e.to.slice(); FX.say("plop", k.x + .5, k.y - .2, "#ffe06a"); await wait(.45); k.do = "idle"; break;
        case "win": snd.win(); acting(m, "win"); acting(k, "win"); m.f = 1; FX.confetti(); await wait(1.5); break;
        default:
      }
    }
  }

  // ---------- one move ----------
  function opts() { // everything the held item can be used on, in the order the arrows step through
    const goat = R.near(S) && S.belly.length < 2 ? { p: S.k, goat: true } : null, o = [];
    if (!sel) {
      if (!S.full) return o;
      const r = R.reach(S, S.m, R.MAN_CLIMB);
      return R.targets(S, "beans").filter((p) => !r.has(R.idx(p[0], p[1]))).map((p) => ({ p, ledge: true }));
    }
    if (sel === "beans") { if (!S.full) o.push({ p: S.m, self: true }); } else R.targets(S, sel).forEach((p) => o.push({ p }));
    if (goat && !o.some((q) => q.self)) { const i = o.findIndex((q) => same(q.p, S.k)); if (i >= 0) o.splice(i, 1); } // tapping a hungry goat always feeds it
    if (goat) { if (o[0] && o[0].self && same(S.m, S.k)) { o[0].half = 1; goat.half = 2; } o.push(goat); }
    return o;
  }
  function msg(t) { const m = $("msg"); if (m.textContent !== t) m.textContent = t; m.classList.remove("old"); clearTimeout(msgTimer); if (mode === "sd") msgTimer = setTimeout(() => m.classList.add("old"), 5200); }
  function advise(ev) {
    const has = (t) => ev && ev.some((e) => e.t === t);
    if (S.lost) msg(S.lost === "k" ? "The goat is fine, just crispy. Undo and try something else." : "You’re fine, just crispy. Undo and try something else.");
    else if (has("wait")) msg("You made it, but the goat can’t get to the flag. You bought it. It’s coming.");
    else if (S.belly.length) msg(S.belly.length === 2 ? "The goat is full. Oh no." : "Something is rumbling in there. Press “Let it rip!” when you’re ready.");
    else if (S.wait) msg(`The gold is in the goat. It’ll be out in ${S.wait === 1 ? "one more turn" : S.wait + " turns"}. Walking counts.`);
    else if (S.full) msg(opts().length ? "You’re full of beans. Tap the glowing ledge to float up to it." : "You’re full of beans. Walk next to a ledge that’s too high to climb.");
    else if (has("plop")) msg("There it is. You may want to wipe that off.");
    else msg(LV[lv].hint);
  }
  async function doAct(a) {
    if (busy || !ready || S.won) return false;
    const r = R.act(S, a);
    if (!r) return false;
    const id = ++run;
    hist.push(S); data.moves.push(a); busy = true; sel = null; cur = -1; S = r.S;
    if (mode === "sd") $("msg").classList.add("old");
    const won = S.won; if (won) finished();
    save(); ui();
    await play(r.ev);
    if (id !== run) return true;
    const mf = V.m.f; busy = false; snap(); V.m.f = mf; closeUp(null, false);
    if (won) { acting(V.m, "win"); acting(V.k, "win"); winCard(); } else advise(r.ev);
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
  function winCard() {
    const left = S.wait > 0, last = lv === LV.length - 1;
    $("wt").textContent = "You both got out!"; $("wq").textContent = LV[lv].done;
    $("wg").innerHTML = GI.icon("gold") + "<span>" + (S.got ? "You got the gold." : left ? "The gold is still in the goat." : data.gold[lv] ? "You left the gold this time." : "The gold is still in there. It’s optional.") + "</span>";
    $("wback").hidden = !left; $("wnext").textContent = last ? "Finish" : "Next level";
    $("win").hidden = false; menus(); $("wnext").focus({ preventScroll: true });
  }
  function next() { if (lv < LV.length - 1) load(lv + 1); else { $("win").hidden = true; $("etext").textContent = `You and the goat made it through all ten levels, with ${goldCount()} of 10 nuggets. After fees, that comes to about eleven dollars.`; show("end"); } }

  // ---------- controls ----------
  function pick(it) {
    snd.wake();
    if (busy || !S.inv[it] || S.lost || S.won) return;
    sel = sel === it ? null : it; cur = -1; snd[sel ? "pick" : "put"]();
    if (sel) { const o = opts(); if (o.length && input.device() !== "touch" && input.device() !== "mouse") cur = 0; msg(o.length ? TIP[sel] : S.belly.length > 1 && R.near(S) ? "The goat is full, and there’s nothing else here to use that on." : "Nothing here to use that on. Get closer to the goat, or to something useful."); } else advise();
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
    if (sel || S.full) {
      const o = closest(opts(), sel ? 1.05 : .8);
      if (o) return choose(o);
      if (sel) { sel = null; advise(); ui(); if (dist([S.k[0] + .5, S.k[1] + .5]) < .7) { snd.no(); return msg(S.belly.length > 1 ? "The goat is full." : "Get next to the goat to feed it."); } }
    }
    if (S.belly.length === 2 && Math.abs(x - S.k[0] - .5) < .8 && y > S.k[1] - 1.05 && y < S.k[1] - .15) return swap();
    const cx = Math.floor(x), cy = Math.floor(y), r = R.reach(S, S.m, R.MAN_CLIMB), cells = [];
    r.forEach((_, i) => cells.push({ p: [i % R.W, (i / R.W) | 0] }));
    let below = cy; while (R.open(R.at(S, cx, below)) && R.open(R.at(S, cx, below + 1))) below++;
    const to = cells.find((o) => same(o.p, [cx, cy])) || (R.open(R.at(S, cx, cy)) && cells.find((o) => same(o.p, [cx, below]))) || closest(cells, .85);
    if (to && !same(to.p, S.m)) return doAct({ t: "walk", p: to.p });
    if (dist([S.k[0] + .5, S.k[1] + .5]) < .6) { snd.baa(); FX.say("meh", S.k[0] + .5, S.k[1] - .1, "#fff", .8); return; }
    if (!to) { snd.no(); msg(R.solid(R.at(S, cx, cy)) ? "That’s solid. Pick a supply first." : "You can’t walk there from here."); }
  }
  async function call() { if (busy || S.lost) return; if (!(await doAct({ t: "call" })) && !busy) { snd.no(); msg("The goat is as close as it can get."); } }
  function turn() { if (!S.lost) doAct({ t: "turn" }); }
  function rip() { if (busy || S.lost) return; if (!S.belly.length) { snd.no(); return msg("The goat is empty. Feed it something first."); } doAct({ t: "go" }); }
  function swap() { if (R.ordered(S.belly)) doAct({ t: "swap" }); }
  function walk(d) {
    if (busy || S.lost) return;
    const n = R.steps(S, S.m, R.MAN_CLIMB).find((p) => Math.sign(p[0] - S.m[0]) === d);
    if (n) doAct({ t: "walk", p: n }); else V.m.f = d;
  }
  function aim(dx, dy) { // move the highlight to the next thing in that direction
    const o = opts(); if (!o.length) return;
    if (!o[cur]) { cur = 0; return; }
    const mid = (q) => [q.p[0] + (q.half === 1 ? .25 : q.half === 2 ? .75 : .5), q.p[1]], a = mid(o[cur]); let b = -1, bd = 1e9;
    o.forEach((q, i) => { const p = mid(q), along = (p[0] - a[0]) * dx + (p[1] - a[1]) * dy, off = Math.abs((p[0] - a[0]) * dy) + Math.abs((p[1] - a[1]) * dx); if (i !== cur && along > .1 && along + off * 2 < bd) { bd = along + off * 2; b = i; } });
    cur = b >= 0 ? b : (cur + (dx + dy > 0 ? 1 : o.length - 1)) % o.length; snd.put();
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
  function menus() { const s = openSheet(), t = !$("title").hidden; input.menu(s ? $(s) : t ? $("title") : !$("win").hidden ? $("win") : null); $("g").inert = !!(s || t); $("title").inert = !!s; }
  function show(id) { const o = openSheet(); if (o) { back.push(o); $(o).hidden = true; } $(id).hidden = false; $(id).scrollTop = 0; menus(); const f = $(id).querySelector("[data-ml-default]") || $(id).querySelector("button"); if (f) f.focus({ preventScroll: true }); snd.put(); }
  function close() { const o = openSheet(); if (o) $(o).hidden = true; const b = back.pop(); if (b) $(b).hidden = false; menus(); if (document.activeElement && !openSheet() && $("title").hidden) document.activeElement.blur(); }
  function shut() { back = []; SHEETS.forEach((s) => ($(s).hidden = true)); }
  const goldCount = () => LV.filter((_, i) => data.gold[i]).length;
  function levelTiles() {
    $("lgold").innerHTML = GI.icon("gold") + goldCount() + " of 10";
    $("tiles").innerHTML = "";
    LV.forEach((L, i) => { const b = document.createElement("button"); b.type = "button"; b.disabled = i > data.open; b.innerHTML = `<b>${i + 1}</b><span>${i > data.open ? "Locked" : L.name}</span><i>${data.gold[i] ? GI.icon("gold") : ""}${data.done[i] ? `<span class=ok>${GI.icon("check")}</span>` : ""}</i>`; b.setAttribute("aria-label", `Level ${i + 1}, ${i > data.open ? "locked" : L.name}${data.done[i] ? ", finished" : ""}${data.gold[i] ? ", gold found" : ""}`); if (i === data.lv) { b.setAttribute("aria-current", "true"); b.setAttribute("data-ml-default", ""); } b.onclick = () => start(i); $("tiles").append(b); });
  }
  function start(i, moves) { shut(); $("title").hidden = true; document.body.classList.remove("at-title"); load(i, moves); menus(); if (document.activeElement) document.activeElement.blur(); }
  function toTitle() { run++; busy = false; shut(); $("win").hidden = true; $("title").hidden = false; document.body.classList.add("at-title"); titleUI(); titleScene(); menus(); }
  function titleUI() { $("tplay").textContent = data.done.length || data.moves.length || data.lv ? "Keep digging" : "Dig in"; }
  function resume() { snd.wake(); if (!data.story) { card = 0; cards(); show("story"); photo(); } else start(data.lv, data.moves); }
  let card = 0;
  function cards() { document.querySelectorAll("[data-card]").forEach((c, i) => (c.hidden = i !== card)); $("snext").textContent = card === 2 ? "Start digging" : "Next"; }
  function storyDone() { data.story = true; save(); start(data.lv, data.moves); }
  function pause() { if (openSheet()) return shut(), menus(); if (!$("title").hidden) return; if (sel) return pick(sel); show("menu"); $("mlv").textContent = `Level ${lv + 1}: ${LV[lv].name}`; $("mre").disabled = !hist.length; $("mskip").disabled = lv >= LV.length - 1; }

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
    put(tm, 5 - gap * tz); put(tg, 5 + gap * tz * .85); c.setTransform(1, 0, 0, 1, 0, 0);
  }
  function photo() { const c = $("photo"), r = c.getBoundingClientRect(), w = Math.max(200, Math.round(r.width * 2)), h = Math.max(120, Math.round(r.height * 2)), k = backdrop(c, w, h, 1.1), x = c.getContext("2d"), g = puppet("goat", [0, 0]), z = Math.min(w, h * 1.25) * .8; x.setTransform(z, 0, 0, z, w * .36, h * 1.32); g.x = -.5; g.y = -1; A.draw(x, g, 1, false, true); x.setTransform(1, 0, 0, 1, 0, 0); const v = x.createRadialGradient(w * .6, h * .4, h * .1, w * .6, h * .4, w * .75); v.addColorStop(0, "#fff6d055"); v.addColorStop(1, "#1a0e1999"); x.fillStyle = v; x.fillRect(0, 0, w, h); void k; }

  // ---------- the panel ----------
  const lab = (k, n) => GI.icon(k) + "<span>" + n + "</span>";
  function ui() {
    $("nm").textContent = LV[lv].name; $("lv").innerHTML = (mode === "sd" ? `${lv + 1}` : `Mine 1, level ${lv + 1}`) + (S.got || data.gold[lv] ? GI.icon("gold") : "");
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
    onPauseKey: pause, onMenuBack: () => { if (openSheet()) close(); },
  });
  const hold = {};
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
    if (p("help")) return help();
    const onBtn = document.activeElement && document.activeElement.matches("#g button") && input.device() === "keyboard";
    for (const [a, dx, dy] of [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]]) {
      const first = p(a), again = input.down(a) && t > (hold[a] || Infinity);
      if (first || again) { hold[a] = t + (first ? .3 : .02); if (sel || (S.full && (dy || cur >= 0) && opts().length)) { if (first) aim(dx, dy); } else if (dx) walk(dx); } else if (!input.down(a)) hold[a] = Infinity;
    }
    if (p("confirm") && !onBtn) { const o = opts(); if (o.length && !busy) choose(o[cur] || o[0]); else if (!busy && !S.lost) { snd.no(); if (!sel) msg("Pick a supply first."); } }
    if (p("undo")) { if (sel) pick(sel); else undo(); }
    if (p("next")) cycle(1); if (p("prev")) cycle(-1);
    if (p("rip")) rip(); if (p("second")) call(); if (p("turn")) turn(); if (p("swap")) swap(); if (p("redo")) restart();
    const items = ORDER.filter((k) => k in LV[lv].items); ["one", "two", "three", "four"].forEach((a, i) => { if (p(a) && items[i]) pick(items[i]); });
  }
  function help() { $("ctl").innerHTML = ""; $("ctl").append(input.controlsTable({ actions: ["left", "right", "next", "confirm", "second", "turn", "rip", "swap", "undo", "redo", "pause", "help", "mute"] })); show("help"); }

  c2.addEventListener("pointerdown", (e) => { if (e.button) return; snd.wake(); if (document.activeElement) document.activeElement.blur(); const r = c2.getBoundingClientRect(); tap((e.clientX - r.left) / r.width * W0[2] + W0[0], (e.clientY - r.top) / r.height * W0[3] + W0[1]); });
  addEventListener("keydown", () => snd.wake()); addEventListener("pointerdown", () => snd.wake());
  $("go").innerHTML = lab("rip", "Let it rip!"); $("ca").innerHTML = lab("call", "Call goat"); $("tu").innerHTML = lab("turn", "Turn goat"); $("un").innerHTML = lab("undo", "Undo"); $("re").innerHTML = lab("redo", "Restart"); $("me").innerHTML = lab("menu", "Menu");
  [["un", "Undo"], ["re", "Restart"], ["me", "Menu"]].forEach(([i, n]) => $(i).setAttribute("aria-label", n));
  document.querySelectorAll("[data-ic]").forEach((t) => (t.innerHTML = GI.icon(t.dataset.ic) + t.textContent));
  const on = (id, f) => ($(id).onclick = (e) => { if (e.detail && e.currentTarget.closest("#g")) e.currentTarget.blur(); f(); });
  on("go", rip); on("ca", call); on("tu", turn); on("un", undo); on("re", restart); on("me", pause); on("be", swap);
  on("wnext", next); on("wagain", restart0); on("wback", undo);
  function restart0() { load(lv); menus(); }
  on("tplay", resume); on("tlev", () => { levelTiles(); show("levels"); }); on("thelp", help); on("tset", () => show("settings"));
  on("snext", () => { if (card === 2) storyDone(); else { card++; cards(); snd.put(); } }); on("sskip", storyDone);
  on("mskip", () => { data.open = Math.max(data.open, lv + 1); start(lv + 1); msg("Skipped. The goat won’t tell anyone."); }); on("mlev", () => { levelTiles(); show("levels"); }); on("mhelp", help); on("mset", () => show("settings")); on("mquit", toTitle); on("mre", () => { shut(); restart(); menus(); });
  on("elev", () => { levelTiles(); show("levels"); }); on("etitle", toTitle);
  let sure = 0; on("wipe", () => { if (!sure) { sure = setTimeout(() => { sure = 0; $("wipe").textContent = "Start over from level 1"; }, 4000); $("wipe").textContent = "Erase everything? Tap again"; return; } clearTimeout(sure); sure = 0; $("wipe").textContent = "Start over from level 1"; data = fresh(); save(); toTitle(); });
  on("full", () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {}); }); if (!document.documentElement.requestFullscreen) $("full").hidden = true;
  document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = close));
  $("spanel").append(ML.input.settingsPanel());
  let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout, 100); });
  let text = set.get().text; set.onChange((s) => { if (s.text !== text) { text = s.text; layout(); } });

  let last = 0;
  function loop(ms) {
    requestAnimationFrame(loop);
    const t = ms / 1000; controls(t);
    if (document.hidden) return;
    if (!busy && !FX.busy && ms - last < 30) return; // half speed when nothing much is happening
    last = ms;
    if (!$("title").hidden) drawTitle(now());
    else if (S && V) { board(now()); if (V.fuse && V.fuse.im) { const { im, p, u } = V.fuse, c = c2.getContext("2d"), z = .8 + Math.sin(u * 40) * .06; c.drawImage(im, p[0] + .5 - z / 2, p[1] + .5 - z / 2, z, z * 1.04); } }
  }

  GI.game = { act: doAct, load, undo, tap, start, get S() { return S; }, get busy() { return busy; }, get aimed() { return opts()[cur]; }, set fast(v) { fast = v; }, get data() { return data; }, get view() { return { T, at: W0, mode, V }; } };
  document.body.classList.add("at-title"); titleUI(); layout(); menus();
  Promise.all([A.load("hi"), GI.mine.load("fossil", "art/fossil.webp"), GI.mine.load("alien", "art/alien.webp"), document.fonts.load("800 10px Nunito"), document.fonts.load('400 10px "Lilita One"')]).then(() => { titleScene(); if (S) scene(); document.documentElement.dataset.ready = "1"; });
  Object.keys(NAME).forEach(GI.iconImg);
  requestAnimationFrame(loop);
})();
