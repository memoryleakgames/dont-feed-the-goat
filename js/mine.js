/* The mine, drawn in code: flat bands of earth, the cave, dirt, rock, the way out and the jokes buried in the wall.
 * One unit is one block. GI.mine.scene(ctx, level) draws everything that never changes; GI.mine.blocks(ctx, g) the rest. */
(function () {
  "use strict";
  const GI = (window.GI = window.GI || {}), R = GI.rules, C = R.W, H = R.H, TAU = Math.PI * 2;
  const BANDS = ["#f0c06c", "#e39c50", "#cf7844", "#ad5644", "#863f4a", "#63304a", "#482544"], BAND_Y = [-.2, .85, 1.75, 2.75, 3.8, 4.85, 5.75];
  const CAVE = ["#1c4351", "#143240"], FAR = "#235161", RIM = "#5b2b37", LEDGE = "#ffdf94", ROCK = "#8fa9ba", STONE = "#5c5566", INK = "#171430";
  const DIRT = ["#7d4b30", "#a2683f", "#5a321f"], WOOD = "#9a5f35";

  // ---------- small helpers ----------
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
  const lit = (c, k) => (k > 0 ? mix(c, "#ffffff", Math.min(.75, k)) : mix(c, "#0a0620", Math.min(.75, -k)));
  const hs = (x, y = 0, s = 0) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y, s = 0) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = (t) => t * t * (3 - 2 * t);
    const a = hs(i, j, s), b = hs(i + 1, j, s), c = hs(i, j + 1, s), d = hs(i + 1, j + 1, s);
    return a + (b - a) * f(u) + (c - a + (a - b - c + d) * f(u)) * f(v);
  };
  let ctx;
  const fill = (f) => { if (f) { ctx.fillStyle = f; ctx.fill(); } };
  const poly = (P, f) => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); fill(f); };
  const smooth = (P, f) => {
    const n = P.length, m = (i) => [(P[i % n][0] + P[(i + 1) % n][0]) / 2, (P[i % n][1] + P[(i + 1) % n][1]) / 2];
    ctx.beginPath(); ctx.moveTo(...m(0));
    for (let i = 1; i <= n; i++) ctx.quadraticCurveTo(P[i % n][0], P[i % n][1], ...m(i));
    ctx.closePath(); fill(f);
  };
  const el = (x, y, a, b, f, r = 0) => { ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, TAU); fill(f); };
  const line = (P, s, w) => { ctx.strokeStyle = s; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke(); };
  const box = (x, y, w, h, r, c) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); fill(c); ctx.strokeStyle = INK; ctx.lineWidth = .02; ctx.stroke(); };

  // Outline of a group of cells as wobbly loops. Each point remembers its side: c(eiling), s(ide) or f(loor).
  function trace(inside, amp, seed) {
    const n = 6, E = {}, L = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (inside(x, y)) {
      const a = (x0, y0, x1, y1, k) => (E[x0 + "," + y0] ??= []).push([x1, y1, k]);
      if (!inside(x, y - 1)) a(x, y, x + 1, y, "c");
      if (!inside(x + 1, y)) a(x + 1, y, x + 1, y + 1, "s");
      if (!inside(x, y + 1)) a(x + 1, y + 1, x, y + 1, "f");
      if (!inside(x - 1, y)) a(x, y + 1, x, y, "s");
    }
    for (;;) {
      const k = Object.keys(E).find((q) => E[q].length);
      if (!k) return L;
      const l = [];
      let [x, y] = k.split(",").map(Number);
      const sx = x, sy = y;
      do {
        const e = E[x + "," + y].shift();
        for (let i = 1; i < n; i++) {
          const u = x + (e[0] - x) * i / n, v = y + (e[1] - y) * i / n, ay = e[2] === "f" ? amp * .35 : amp;
          l.push([u + (noise(u * 3.1, v * 3.1, seed) - .5) * 2 * amp, v + (noise(u * 3.1, v * 3.1, seed + 9) - .5) * 2 * ay, e[2]]);
        }
        [x, y] = e;
      } while (x !== sx || y !== sy);
      L.push(l);
    }
  }
  function loops(c, L) {
    c.beginPath();
    for (const l of L) {
      const n = l.length, m = (i) => [(l[i % n][0] + l[(i + 1) % n][0]) / 2, (l[i % n][1] + l[(i + 1) % n][1]) / 2];
      c.moveTo(...m(0));
      for (let i = 1; i <= n; i++) c.quadraticCurveTo(l[i % n][0], l[i % n][1], ...m(i));
      c.closePath();
    }
  }

  // ---------- the wall ----------
  function walls(seed, view) { // view: the part on screen, which on a sideways phone runs past the board
    const x0 = Math.min(0, view[0]) - .2, x1 = Math.max(10, view[0] + view[2]) + .2, y1 = Math.max(8, view[1] + view[3] + 1);
    ctx.fillStyle = lit(BANDS[0], .12); ctx.fillRect(x0, Math.min(0, view[1]), x1 - x0, 2);
    BANDS.forEach((c, i) => {
      const e = (x, o = 0) => BAND_Y[i] + o + Math.sin(x * .75 + i * 1.9 + seed) * .17 + Math.sin(x * 1.9 + i + seed * 2) * .05;
      const P = [];
      for (let i = Math.floor(x0 * 10); i <= x1 * 10 + 1; i++) P.push([i / 10, e(i / 10)]);
      poly([...P, [x1 + .1, y1], [x0 - .1, y1]], c);
      line(P.map((p) => [p[0], p[1] + .09]), lit(c, .22), .05);
      for (let k = 0; k < 2; k++) {
        let x = -.2 + hs(i, k, seed);
        for (let u = x; u > x0; u -= 2.1 + hs(k, i, u)) line([0, 1, 2, 3].map((n) => [u - 1.2 + n * .3, e(u - 1.2 + n * .3, .34 + k * .3)]), lit(c, k ? -.16 : .13), .035);
        while (x < x1) {
          const l = .5 + hs(x, i, k) * 1.3, Q = [];
          for (let u = x; u < x + l; u += .1) Q.push([u, e(u, .34 + k * .3)]);
          line(Q, lit(c, k ? -.16 : .13), .035);
          x += l + .4 + hs(x, i, 5) * 1.2;
        }
      }
      for (let k = 0, n = x0 < -1 ? 33 : 11; k < n; k++) {
        const x = hs(k % 11, i, 2 + seed + (k / 11 | 0)) * 10 + [0, -10, 10][k / 11 | 0], y = e(x, .22 + hs(k, i, 3) * .65), r = .035 + hs(k, i, 4) * .06;
        el(x, y, r * 1.5, r, lit(c, hs(k, i, 8) > .5 ? .28 : -.25), .2);
      }
    });
  }

  // ---------- jokes buried in the wall ----------
  // They read as fossils: tinted toward the rock, pressed in with a soft dark edge. No glow, no motion, not tappable.
  const pics = {};
  const bandAt = (y) => BANDS[Math.max(0, Math.min(6, Math.floor(y)))];
  function buried(e, k, draw) {
    const [, x, y, h, a] = e, q = Math.ceil(h * 2.6 * k) + 4, c = document.createElement("canvas"), m = document.createElement("canvas");
    c.width = c.height = m.width = m.height = q;
    const g = c.getContext("2d"), o = ctx, u = q / k;
    g.translate(q / 2, q / 2); g.scale(h * k, h * k); g.rotate(a);
    ctx = g; draw(g); ctx = o;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop"; g.globalAlpha = .5; g.fillStyle = bandAt(y); g.fillRect(0, 0, q, q);
    const n = m.getContext("2d");
    n.drawImage(c, 0, 0);
    g.globalCompositeOperation = "color"; g.globalAlpha = .6; g.fillRect(0, 0, q, q); g.globalCompositeOperation = "destination-in"; g.globalAlpha = 1; g.drawImage(m, 0, 0); // most of its own color has leached out
    n.globalCompositeOperation = "source-in"; n.fillStyle = lit(bandAt(y), -.42); n.fillRect(0, 0, q, q);
    for (let i = 0; i < 8; i++) ctx.drawImage(m, x - u / 2 + Math.cos(i * .785) * .03, y - u / 2 + Math.sin(i * .785) * .03, u, u);
    ctx.drawImage(c, x - u / 2, y - u / 2, u, u);
  }
  const words = (t, x, y, s, c) => { ctx.save(); ctx.scale(.01, .01); ctx.font = `800 ${s}px Nunito,sans-serif`; ctx.textAlign = "center"; ctx.fillStyle = c || INK; ctx.fillText(t, x * 100, y * 100); ctx.restore(); };
  // Every joke is drawn about one unit tall, centered on 0,0.
  const EGG = {
    cassette() { box(-.6, -.38, 1.2, .76, .08, "#2f2a3a"); box(-.49, -.28, .98, .42, .05, "#ffe9b0"); box(-.49, -.28, .98, .13, .03, "#ff6f61"); box(-.3, -.1, .6, .19, .09, "#4b4459"); for (const x of [-.19, .19]) { el(x, -.01, .07, .07, "#fff"); el(x, -.01, .03, .03, "#2f2a3a"); } box(-.32, .2, .64, .16, .03, "#4b4459"); },
    controller() { box(-.6, -.28, 1.2, .56, .24, "#b9b4c9"); ctx.fillStyle = "#4b4459"; ctx.fillRect(-.43, -.06, .29, .12); ctx.fillRect(-.345, -.145, .12, .29); el(.23, .07, .08, .08, "#d8483f"); el(.42, -.06, .08, .08, "#d8483f"); box(-.07, .03, .14, .06, .03, "#4b4459"); line([[-.03, -.28], [.03, -.48], [.28, -.54], [.42, -.7]], INK, .055); },
    phone() { box(-.2, -.5, .4, .5, .06, "#c3ccda"); box(-.14, -.43, .28, .28, .02, "#7fe0a0"); words("0 bars", 0, -.26, 8); box(-.2, .02, .4, .5, .06, "#aab5c6"); for (let i = 0; i < 9; i++) box(-.135 + (i % 3) * .1, .14 + ((i / 3) | 0) * .105, .07, .065, .02, "#fff"); line([[.14, -.5], [.14, -.66]], INK, .04); },
    bone() { line([[-.35, 0], [.35, 0]], "#f3e4c0", .17); for (const x of [-.4, .4]) for (const y of [-.1, .1]) el(x, y, .13, .13, "#f3e4c0"); },
    shell() { el(0, 0, .5, .5, "#e0b083"); const P = []; for (let a = 0; a < TAU * 2.6; a += .25) P.push([Math.cos(a) * .47 * a / 16.4, Math.sin(a) * .47 * a / 16.4]); line(P, "#8a5a48", .07); },
    floppy() { box(-.5, -.5, 1, 1, .07, "#4a5fa8"); box(-.24, -.5, .5, .33, .02, "#c9d2de"); box(.06, -.45, .11, .23, .01, "#4a5fa8"); box(-.37, -.04, .74, .54, .03, "#f6efdd"); words("essay_FINAL", 0, .14, 12); words("final2.doc", 0, .29, 12); },
    pizza() { poly([[-.5, -.36], [.5, -.36], [0, .55]], "#ffd37a"); ctx.beginPath(); ctx.roundRect(-.57, -.5, 1.14, .2, .1); fill("#c98545"); for (const [x, y] of [[-.18, -.1], [.17, -.13], [0, .16]]) el(x, y, .1, .1, "#c9483a"); },
    vhs() { box(-.68, -.4, 1.36, .8, .05, "#2b2733"); box(-.36, -.17, .72, .36, .03, "#55506a"); for (const x of [-.2, .2]) { el(x, .01, .13, .13, "#f3efe4"); el(x, .01, .05, .05, "#2b2733"); } box(-.55, -.35, 1.1, .13, .02, "#ffe9b0"); words("DO NOT TAPE OVER", 0, -.25, 9.5); },
    trophy() { line([[-.27, -.35], [-.44, -.33], [-.42, -.1], [-.2, -.04]], "#e3b13f", .06); line([[.27, -.35], [.44, -.33], [.42, -.1], [.2, -.04]], "#e3b13f", .06); poly([[-.3, -.48], [.3, -.48], [.22, -.05], [.06, .08], [.06, .2], [-.06, .2], [-.06, .08], [-.22, -.05]], "#f2c14e"); box(-.36, .2, .72, .3, .03, "#6a4a3a"); words("PARTICIPANT", 0, .385, 10, "#ffe9b0"); },
    duck() { smooth([[-.52, .05], [-.3, .02], [0, .1], [.3, -.02], [.42, .2], [.25, .46], [-.25, .46], [-.46, .3]], "#ffd84a"); el(.2, -.2, .25, .25, "#ffd84a"); el(.28, -.25, .045, .045, INK); el(.5, -.15, .13, .06, "#f08a2c"); line([[-.18, .2], [0, .3], [.14, .2]], "#d9a92a", .04); },
    petegg() { smooth([[0, -.55], [.32, -.38], [.44, .05], [.33, .42], [0, .54], [-.33, .42], [-.44, .05], [-.32, -.38]], "#6fc3c9"); box(-.24, -.23, .48, .42, .05, "#d9e6b8"); el(0, .01, .11, .1, "#4b4459"); el(-.04, -.01, .02, .02, "#fff"); el(.04, -.01, .02, .02, "#fff"); for (const x of [-.16, 0, .16]) el(x, .33, .045, .045, "#ffd84a"); },
    disc() { el(0, 0, .5, .5, "#cfd8e6"); el(0, 0, .5, .5); el(0, 0, .13, .13, "#8e97a8"); el(0, 0, .06, .06, INK); words("summer mix", 0, -.24, 13); words("(good one)", 0, .33, 13); },
    modem() { box(-.85, -.3, 1.7, .6, .07, "#d8cfb8"); for (let i = 0; i < 6; i++) el(-.66 + i * .17, -.06, .045, .045, i % 2 ? "#7ddc6a" : "#e0564a"); words("56K", .52, .03, 24); for (let i = 0; i < 5; i++) line([[-.7 + i * .17, .15], [-.62 + i * .17, .15]], INK, .025); line([[.85, .1], [1.0, .1], [1.05, -.25]], INK, .05); },
    sock() { smooth([[-.2, -.55], [.17, -.55], [.17, -.1], [.2, .08], [.5, .25], [.46, .5], [.08, .5], [-.22, .3], [-.2, 0]], "#f0ece2"); for (const y of [-.44, -.32]) line([[-.17, y], [.14, y]], y < -.4 ? "#d8483f" : "#4a6fc0", .06); },
    skate() { line([[-.85, -.17], [-.6, 0], [.6, 0], [.85, -.17]], "#d8743f", .13); for (const x of [-.45, .45]) { el(x, .2, .15, .15, "#f3efe4"); el(x, .2, .05, .05, INK); } line([[-.4, 0], [-.05, 0]], "#ffd84a", .05); },
    hourglass() { box(-.36, -.55, .72, .13, .03, "#8d8798"); box(-.36, .42, .72, .13, .03, "#8d8798"); poly([[-.28, -.42], [.28, -.42], [.04, 0], [.28, .42], [-.28, .42], [-.04, 0]], "#eef2f6"); poly([[-.16, -.2], [.16, -.2], [0, .02]], "#5a5568"); poly([[-.24, .42], [.24, .42], [0, .2]], "#5a5568"); },
    fortune() { const c = ["#ff8fa8", "#ffd84a", "#8fd4ff", "#a8e08a"]; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((d, i) => { poly([[0, 0], [d[0] * .5, 0], [d[0] * .5, d[1] * .5], [0, d[1] * .5]], c[i]); line([[0, 0], [d[0] * .5, d[1] * .5]], "#ffffffaa", .03); words("MASH"[i], d[0] * .28, d[1] * .28 + .08, 22); }); },
    alien() { felt("alien"); }, fossil() { felt("fossil"); },
  };
  function felt(k) { const im = pics[k]; if (im && im.complete && im.naturalWidth) { const w = im.naturalWidth / im.naturalHeight; ctx.drawImage(im, -w / 2, -.5, w, 1); } }

  // ---------- the cave ----------
  function wood(x, y, w, h) {
    const c = WOOD, v = h > w;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); fill(c); ctx.clip();
    ctx.fillStyle = lit(c, .24); v ? ctx.fillRect(x, y, w * .28, h) : ctx.fillRect(x, y, w, h * .3);
    ctx.fillStyle = lit(c, -.28); v ? ctx.fillRect(x + w * .76, y, w, h) : ctx.fillRect(x, y + h * .74, w, h);
    for (let k = 0; k < 3; k++) { const o = .38 + k * .14; line(v ? [[x + w * o, y + h * (.12 + k * .2)], [x + w * (o + .04), y + h * (.4 + k * .2)]] : [[x + w * (.1 + k * .25), y + h * o], [x + w * (.3 + k * .25), y + h * (o + .05)]], lit(c, -.4), .014); }
    ctx.restore();
  }
  function beam(b) {
    const [x0, x1, top, floor] = b, y = top + .2, L = [x0 + .42, y + .5];
    ctx.globalAlpha = .8;
    wood(x1 - .1, y + .1, .16, floor + 1 - y); wood(x0, y, x1 - x0 + .1, .16);
    line([[x1 - .03, y + .55], [x1 - .42, y + .16]], "#8a5530", .08);
    ctx.globalAlpha = 1;
    const q = ctx.createRadialGradient(...L, 0, ...L, 1.7);
    q.addColorStop(0, "#ffd98099"); q.addColorStop(1, "#ffd98000"); ctx.fillStyle = q; ctx.fillRect(L[0] - 2, L[1] - 2, 4, 4);
    line([[L[0], y + .16], [L[0], y + .33]], "#3a2a30", .03);
    ctx.fillStyle = "#3a2a30"; ctx.fillRect(L[0] - .1, L[1] - .19, .2, .05); ctx.fillRect(L[0] - .11, L[1] + .1, .22, .05);
    ctx.fillStyle = "#fff0a8"; ctx.fillRect(L[0] - .08, L[1] - .14, .16, .24); el(L[0], L[1], .04, .075, "#ff9d2e");
  }
  function wayOut(ex) { // daylight and grass, framed by timber
    ctx.save(); ctx.translate(ex[0] - 8, ex[1] - 4);
    ctx.save(); ctx.beginPath(); ctx.moveTo(8.17, 5.1); ctx.lineTo(8.17, 4.1); ctx.lineTo(9, 4.1); ctx.lineTo(9, 5.1); ctx.closePath(); ctx.clip();
    const g = ctx.createLinearGradient(0, 4.1, 0, 5); g.addColorStop(0, "#49b8f5"); g.addColorStop(1, "#d5f4ff"); ctx.fillStyle = g; ctx.fillRect(8, 4, 1.2, 1.2);
    el(8.78, 4.36, .19, .19, "#fff2a866"); el(8.78, 4.36, .115, .115, "#ffe04a");
    for (const [x, y, k] of [[8.38, 4.5, .8], [8.86, 4.62, .55]]) { el(x, y, .15 * k, .07 * k, "#fff"); el(x - .05 * k, y - .05 * k, .08 * k, .07 * k, "#fff"); el(x + .06 * k, y - .03 * k, .07 * k, .06 * k, "#fff"); }
    el(8.95, 5.05, .62, .32, "#3f9b52"); el(8.2, 5.1, .62, .32, "#66c24e"); poly([[8.44, 5.1], [8.84, 5.1], [8.72, 4.9], [8.66, 4.82], [8.61, 4.82], [8.62, 4.92]], "#f0d694");
    ctx.restore();
    wood(8.04, 4.12, .14, .93); wood(8.88, 4.12, .14, .93); wood(7.98, 4.02, 1.1, .16);
    ctx.restore();
  }

  let caveLoop = [], dirtLoop = [], stoneLoop = [];
  function scene(c, L, k, view = [0, 0, 10, 7]) { // k: pixels per block, for the buried jokes
    ctx = c;
    const wall = (x, y) => ((L.map[y] || "")[x] || "#") === "#", open = (x, y) => !wall(x, y), seed = GI.LEVELS.indexOf(L);
    caveLoop = trace(open, .06, 2);
    walls(seed, view);
    (L.eggs || []).forEach((e) => buried(e, k, EGG[e[0]]));
    ctx.save(); loops(ctx, caveLoop); ctx.clip();
    ctx.fillStyle = RIM; ctx.fillRect(0, 0, 10, 7);
    ctx.save(); ctx.translate(0, .13); loops(ctx, caveLoop); ctx.clip(); ctx.translate(0, -.13);
    const g = ctx.createLinearGradient(0, 1, 0, 6); g.addColorStop(0, CAVE[1]); g.addColorStop(1, CAVE[0]); ctx.fillStyle = g; ctx.fillRect(0, 0, 10, 7);
    for (const [f, h, sd, col] of [[1.2, .55, 3, mix(FAR, CAVE[0], .35)], [1.7, .28, 8, FAR]]) {
      const P = [[-1, 8]];
      for (let x = -1; x < 11; x += .22) P.push([x, 5.4 - h - noise(x * f, 1, sd + seed) * h * 2.4]);
      P.push([11, 8]); smooth(P, col);
    }
    if (L.beam) beam(L.beam);
    ctx.restore();
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (L.map[y][x] === "X") wayOut([x, y]);
    ctx.restore();
    // the walkable edge, with a little grass
    for (const l of caveLoop) {
      let run = [];
      const flush = () => { if (run.length > 1) { line(run.map((p) => [p[0], p[1] + .045]), LEDGE, .1); run.forEach((p) => hs(p[0], p[1]) > .55 && line([[p[0], p[1] + .02], [p[0] + (hs(p[0]) - .5) * .08, p[1] - .09]], "#79b356", .03)); } run = []; };
      for (const p of l) p[2] === "f" && (L.map[Math.round(p[1]) - 1] || "")[Math.floor(p[0])] !== "l" ? run.push(p) : flush();
      flush();
    }
    loops(ctx, caveLoop); ctx.strokeStyle = "#00000022"; ctx.lineWidth = .03; ctx.stroke();
    const v = ctx.createRadialGradient(5, 3.6, 2.5, 5, 3.6, 6.6); v.addColorStop(0, "#0b041800"); v.addColorStop(1, "#0b041877"); ctx.fillStyle = v; ctx.fillRect(Math.min(0, view[0]), Math.min(0, view[1]), Math.max(10, view[2]) + 10, 20);
  }

  // ---------- things that can break ----------
  function dirt(at) {
    ctx.save(); loops(ctx, dirtLoop); ctx.clip(); ctx.fillStyle = DIRT[0]; ctx.fillRect(0, 0, 10, 7);
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (at(x, y) === "d") {
      for (let k = 0; k < 7; k++) {
        const u = x + .12 + hs(x * 7 + k, y, 1) * .76, v = y + .15 + hs(x * 7 + k, y, 2) * .7, r = .05 + hs(k, x, y) * .075;
        smooth([[u - r * 1.4, v], [u - r * .7, v - r], [u + r * .8, v - r * .9], [u + r * 1.4, v + r * .1], [u + r * .6, v + r * .9], [u - r * .8, v + r * .8]], DIRT[1 + (k % 2 ? 0 : 1)]);
      }
      line([[x + .2, y + .04], [x + .25, y + .2], [x + .18, y + .36], [x + .24, y + .5]], "#d79d66", .026); line([[x + .24, y + .2], [x + .35, y + .3]], "#d79d66", .02);
    }
    loops(ctx, dirtLoop); ctx.strokeStyle = DIRT[2]; ctx.lineWidth = .09; ctx.stroke(); ctx.restore();
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (at(x, y) === "d") {
      if (at(x + 1, y) === "d") line([[x + 1, y + .1], [x + .95, y + .3], [x + 1.04, y + .5], [x + .97, y + .7], [x + 1.02, y + .9]], "#3d2012", .045);
      if (at(x, y + 1) === "d") line([[x + .1, y + 1], [x + .3, y + 1.04], [x + .5, y + .96], [x + .72, y + 1.03], [x + .9, y + 1]], "#3d2012", .045);
    }
  }
  function rock(x, y) {
    const n = 11, cx = x + .5, cy = y + .5, P = [];
    for (let i = 0; i < n; i++) {
      const a = (i + .5 * hs(i, x, y)) / n * TAU, c = Math.cos(a), d = Math.sin(a), q = Math.pow(Math.abs(c) ** 5 + Math.abs(d) ** 5, -.2), r = q * (.455 + hs(i, x * 3, y) * .035);
      P.push([cx + c * r, cy + d * r]);
    }
    const b = lit(ROCK, (hs(x, y, 4) - .5) * .16);
    ctx.save(); smooth(P, b); ctx.clip();
    smooth(P.map((p) => [p[0] + .07, p[1] + .1]), lit(b, -.3)); smooth(P.map((p) => [p[0] - .05, p[1] - .09]), b);
    smooth(P.map((p, i) => [cx - .08 + (p[0] - cx) * (.62 + hs(i, x, y + 3) * .12), cy - .17 + (p[1] - cy) * (.62 + hs(i, x, y + 5) * .12)]), lit(b, .24));
    for (let k = 0; k < 4; k++) el(x + .25 + hs(k, x, y) * .5, y + .35 + hs(k, y, x) * .45, .03, .02, lit(b, -.28));
    const a = hs(x, y, 6), v = (x * 2 + y) % 3;
    ctx.translate(cx, cy); if (v === 1) ctx.scale(-1, 1); else if (v === 2) ctx.rotate(2.1); ctx.translate(-cx, -cy);
    line([[x + .3 + a * .2, y + .22], [x + .42 + a * .12, y + .42], [x + .34 + a * .2, y + .55], [x + .46 + a * .12, y + .72]], lit(b, -.42), .03); line([[x + .42 + a * .12, y + .42], [x + .58 + a * .1, y + .48]], lit(b, -.42), .026);
    ctx.restore();
  }
  function stone(at) { // lava after a cold shower
    ctx.save(); loops(ctx, stoneLoop); ctx.clip(); ctx.fillStyle = STONE; ctx.fillRect(0, 0, 10, 7);
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (at(x, y) === "c") {
      for (let k = 0; k < 4; k++) { const u = x + .2 + hs(x + k, y, 3) * .6, v = y + .25 + hs(x + k, y, 4) * .55, r = .1 + hs(k, x, y) * .1; el(u, v, r * 1.3, r, lit(STONE, k % 2 ? .13 : -.16)); }
      line([[x + .12, y + .5], [x + .35, y + .42], [x + .5, y + .62], [x + .78, y + .5]], "#e2683a88", .03);
      if (R.open(at(x, y - 1))) line([[x - .05, y + .06], [x + .3, y + .08], [x + .65, y + .05], [x + 1.05, y + .07]], lit(STONE, .42), .09);
    }
    ctx.restore();
  }
  function blocks(c, g) {
    ctx = c;
    const at = (x, y) => (x < 0 || y < 0 || x >= C || y >= H ? "#" : g[R.idx(x, y)]);
    dirtLoop = trace((x, y) => at(x, y) === "d", .05, 5); stoneLoop = trace((x, y) => at(x, y) === "c", .04, 6);
    if (dirtLoop.length) dirt(at);
    if (stoneLoop.length) { ctx.save(); loops(ctx, caveLoop); ctx.clip(); stone(at); ctx.restore(); }
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (at(x, y) === "r") rock(x, y);
  }

  // ---------- drawn every frame ----------
  function nugget(c, x, y, s, t, halo) {
    ctx = c;
    const P = [[-.23, .06], [-.16, -.13], [.02, -.2], [.2, -.12], [.25, .07], [.1, .19], [-.12, .18]], F = ["#ffb51c", "#ffe06a", "#fff3b4", "#ffc93a", "#e08a12", "#c9720d", "#f0a018"];
    if (halo) el(x, y, .33 * s, .3 * s, "#0000004d");
    P.forEach((p, i) => { const q = P[(i + 1) % 7]; poly([[x + p[0] * s, y + p[1] * s], [x + q[0] * s, y + q[1] * s], [x - .03 * s, y - .03 * s]], F[i]); });
    const sp = (t * .45) % 1;
    if (sp < .35) { const q = Math.sin(sp / .35 * Math.PI) * .17 * s, Q = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? q * .22 : q; Q.push([x + .1 * s + Math.cos(a) * r, y - .12 * s + Math.sin(a) * r]); } poly(Q, "#fff"); }
  }
  function flag(c, ex, t) {
    ctx = c;
    const fx = ex[0] + .27, fy = ex[1] + .2, w = .52, h = .34, nx = 5, ny = 4, pt = (u, v) => [fx + u * w, fy + v * h + Math.sin(u * 5.2 - t * 3.4) * .045 * u + u * .03];
    line([[fx, ex[1] + 1], [fx, fy - .05]], INK, .08); line([[fx, ex[1] + 1], [fx, fy - .05]], "#ffe9b8", .042);
    const O = []; for (let i = 0; i <= 12; i++) O.push(pt(i / 12, 0)); for (let i = 12; i >= 0; i--) O.push(pt(i / 12, 1));
    poly(O, "#fff");
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if ((i + j) % 2 === 0) { const Q = []; for (let q = 0; q <= 3; q++) Q.push(pt((i + q / 3) / nx, j / ny)); for (let q = 3; q >= 0; q--) Q.push(pt((i + q / 3) / nx, (j + 1) / ny)); poly(Q, INK); }
    poly(O); ctx.strokeStyle = INK; ctx.lineWidth = .03; ctx.stroke(); el(fx, fy - .07, .055, .055, "#ffc933"); ctx.stroke();
  }

  GI.mine = {
    scene, blocks, nugget, flag, hs, lit,
    clipCave(c) { loops(c, caveLoop); c.clip(); },
    load(k, src) { const im = new Image(); pics[k] = im; im.src = src; return im.decode().catch(() => {}); },
    UI: ["#241423", "#3a2035", "#ffcf5c", "#f8ecd2"],
  };
})();
