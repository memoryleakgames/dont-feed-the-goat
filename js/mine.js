/* The mine, drawn in code: flat bands of earth, the cave, dirt, rock, the way out and the jokes buried in the wall.
 * One unit is one block. GI.mine.scene(ctx, level) draws everything that never changes; GI.mine.blocks(ctx, g) the rest. */
(function () {
  "use strict";
  const GI = (window.GI = window.GI || {}), R = GI.rules, C = R.W, H = R.H, TAU = Math.PI * 2;
  // One look per mine: bands of earth, the cave, the shapes far away in it, its ceiling, the walkable edge and what grows there.
  const LOOK = [
    { bands: ["#f0c06c", "#e39c50", "#cf7844", "#ad5644", "#863f4a", "#63304a", "#482544"], cave: ["#1c4351", "#143240"], far: "#235161", rim: "#5b2b37", ledge: "#ffdf94", grass: "#79b356" },
    { bands: ["#d9eaf0", "#a8cbe0", "#7da7cf", "#6283b8", "#50639d", "#414980", "#313363"], cave: ["#27355f", "#192345"], far: "#34487a", rim: "#343a70", ledge: "#f1faff", grass: "#a9d8ec" },
    { bands: ["#dccf85", "#adb468", "#7b965a", "#587c5b", "#41635a", "#344c53", "#2b3946"], cave: ["#432a3b", "#2a1926"], far: "#5a3a4c", rim: "#291c2a", ledge: "#f2a24c", grass: "#b9c45a" },
    { bands: ["#ffd3c4", "#f5a3a8", "#dc7898", "#b35590", "#843f84", "#5a3073", "#38235a"], cave: ["#2a3f6b", "#1a2a4d"], far: "#38538a", rim: "#3f2358", ledge: "#ffe6a8", grass: "#7fd3c0" },
  ];
  let BANDS = LOOK[0].bands, look = LOOK[0];
  const BAND_Y = [-.2, .85, 1.75, 2.75, 3.8, 4.85, 5.75];
  const ROCK = "#8fa9ba", STONE = "#5c5566", INK = "#171430";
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
    ctx.fillStyle = lit(BANDS[0], .12); ctx.fillRect(x0, Math.min(0, view[1]), x1 - x0, 2 - Math.min(0, view[1]));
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
    icepop() { box(-.06, .2, .12, .36, .04, "#e8c48d"); box(-.24, -.55, .48, .8, .2, "#ff7f9e"); ctx.save(); ctx.beginPath(); ctx.roundRect(-.24, -.55, .48, .8, .2); ctx.clip(); ctx.fillStyle = "#fff"; ctx.fillRect(-.3, -.3, .6, .27); ctx.fillStyle = "#5aa9e6"; ctx.fillRect(-.3, -.03, .6, .4); ctx.restore(); for (const x of [-.09, .09]) line([[x, -.4], [x, .1]], "#0002", .04); },
    mitten() { smooth([[-.25, .3], [-.3, -.2], [-.12, -.52], [.18, -.48], [.28, -.1], [.42, -.22], [.52, -.05], [.3, .22], [.26, .3]], "#d8483f"); box(-.29, .26, .58, .22, .05, "#f0ece2"); for (const x of [-.14, 0, .14]) line([[x, .3], [x, .44]], "#b9b4a9", .03); line([[-.16, -.1], [-.04, -.22], [.08, -.1], [.18, -.2]], "#f0ece2", .05); },
    lamp() { poly([[-.17, -.5], [.17, -.5], [.27, .2], [-.27, .2]], "#8a5fc0"); poly([[-.27, .2], [.27, .2], [.12, .34], [.25, .52], [-.25, .52], [-.12, .34]], "#c3ccda"); poly([[-.15, -.6], [.15, -.6], [.17, -.5], [-.17, -.5]], "#c3ccda"); for (const [x, y, a, b] of [[-.03, -.3, .08, .1], [.06, -.06, .1, .08], [-.07, .1, .13, .07]]) el(x, y, a, b, "#ff9ccb"); },
    yoyo() { line([[.05, -.35], [.3, -.6], [.5, -.5], [.42, -.34]], "#f3efe4", .035); el(0, .05, .44, .44, "#e0564a"); el(0, .05, .44, .44); ctx.strokeStyle = INK; ctx.lineWidth = .03; ctx.stroke(); el(0, .05, .27, .27, "#ffd84a"); words("wow", 0, .1, 17); },
    pager() { box(-.6, -.36, 1.2, .72, .1, "#3c3a4a"); box(-.48, -.25, .96, .3, .04, "#a9c98a"); words("CALL MOM", 0, -.04, 16); for (const x of [-.38, -.2, .3]) el(x, .2, .06, .06, "#8e8aa0"); },
    gear() { const P = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = i % 5 < 2 ? .52 : .4; P.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(P, "#9aa3a8"); el(0, 0, .27, .27, "#7f888e"); el(0, 0, .12, .12, INK); },
    wrench() { line([[0, -.25], [0, .3]], "#aab4ba", .17); poly([[-.26, -.6], [-.1, -.6], [-.1, -.38], [.1, -.38], [.1, -.6], [.26, -.6], [.26, -.28], [.09, -.12], [-.09, -.12], [-.26, -.28]], "#aab4ba"); el(0, .4, .2, .2, "#aab4ba"); el(0, .4, .09, .09, INK); },
    cap() { const P = []; for (let i = 0; i < 42; i++) { const a = i / 42 * TAU, r = i % 2 ? .5 : .43; P.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(P, "#c3ccda"); el(0, 0, .37, .37, "#f3efe4"); words("SORRY", 0, -.02, 17); words("TRY AGAIN", 0, .14, 11); },
    boombox() { line([[-.5, -.3], [-.5, -.55], [.5, -.55], [.5, -.3]], "#8e8aa0", .08); box(-.8, -.34, 1.6, .8, .08, "#4b4a5c"); for (const x of [-.5, .5]) { el(x, .1, .25, .25, "#c3ccda"); el(x, .1, .18, .18, INK); el(x, .1, .07, .07, "#c3ccda"); } box(-.2, -.02, .4, .26, .03, "#ffe9b0"); for (let i = 0; i < 5; i++) box(-.2 + i * .085, -.24, .06, .1, .01, "#ff6f61"); },
    spring() { const P = []; for (let i = 0; i <= 90; i++) { const u = i / 90, a = u * TAU * 9, q = Math.PI * (1 - u); P.push([Math.cos(q) * .5 + Math.cos(a) * .1, .35 - Math.sin(q) * .62 + Math.sin(a) * .15]); } line(P, "#aab4ba", .045); },
    tv() { line([[-.05, -.4], [-.35, -.72]], INK, .04); line([[.05, -.4], [.35, -.72]], INK, .04); box(-.6, -.42, 1.2, .9, .1, "#9a6a45"); box(-.48, -.31, .75, .66, .12, "#4a5568"); words("PLEASE", -.105, -.02, 14, "#dfe8f0"); words("STAND BY", -.105, .14, 14, "#dfe8f0"); for (const y of [-.18, .06]) el(.43, y, .08, .08, "#e8d9b0"); },
    alien() { felt("alien"); }, fossil() { felt("fossil"); },
  };
  function felt(k) { const im = pics[k]; if (im && im.complete && im.naturalWidth) { const w = im.naturalWidth / im.naturalHeight; ctx.drawImage(im, -w / 2, -.5, w, 1); } }

  // ---------- the cave ----------
  function wood(x, y, w, h, on) {
    if (on) ctx = on;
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
  function machines(seed) { // mine 3: big still shapes in the dark behind everything
    for (let i = 0; i < 5; i++) {
      const x = 1 + i * 2.1 + hs(i, seed) * .8, y = 1.4 + hs(i, seed, 2) * 3.4, r = .7 + hs(i, seed, 3) * .7, n = 9 + i, P = [];
      for (let q = 0; q < n * 4; q++) { const a = (q + .5) / n / 4 * TAU, k = q % 4 < 2 ? r : r * .82; P.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); }
      poly(P, mix(look.far, look.cave[0], i % 2 ? .25 : .55)); el(x, y, r * .55, r * .55, look.cave[0]); el(x, y, r * .2, r * .2, look.far);
    }
  }
  function icicles(seed) { // mine 2: frost hanging off the ceilings
    for (const l of caveLoop) l.forEach((p, i) => { if (p[2] !== "c" || hs(i, seed) < .35) return; const h = .1 + hs(i, seed, 4) * .22; poly([[p[0] - .05, p[1] + .1], [p[0] + .06, p[1] + .1], [p[0], p[1] + .12 + h]], i % 2 ? "#8fb6dc" : "#b9d8ee"); });
  }
  function fizz(seed) { // mine 4: still bubbles hanging in the dark
    for (let i = 0; i < 46; i++) {
      const x = hs(i, seed, 1) * 10, y = 1 + hs(i, seed, 2) * 5, r = .04 + hs(i, seed, 3) ** 2 * .2;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = mix(look.far, look.cave[0], .45); ctx.fill(); el(x - r * .3, y - r * .35, r * .3, r * .22, look.far);
    }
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

  let plan = [], caveLoop = [], dirtLoop = [], stoneLoop = [];
  function scene(c, L, k, view = [0, 0, 10, 7]) { // k: pixels per block, for the buried jokes
    ctx = c;
    const wall = (x, y) => ((L.map[y] || "")[x] || "#") === "#", open = (x, y) => !wall(x, y), seed = GI.LEVELS.indexOf(L);
    plan = L.map; look = LOOK[L.mine || 0]; BANDS = look.bands;
    caveLoop = trace(open, .06, 2);
    walls(seed, view);
    (L.eggs || []).forEach((e) => buried(e, k, EGG[e[0]]));
    ctx.save(); loops(ctx, caveLoop); ctx.clip();
    ctx.fillStyle = look.rim; ctx.fillRect(0, 0, 10, 7);
    ctx.save(); ctx.translate(0, .13); loops(ctx, caveLoop); ctx.clip(); ctx.translate(0, -.13);
    const g = ctx.createLinearGradient(0, 1, 0, 6); g.addColorStop(0, look.cave[1]); g.addColorStop(1, look.cave[0]); ctx.fillStyle = g; ctx.fillRect(0, 0, 10, 7);
    for (const [f, h, sd, col] of [[1.2, .55, 3, mix(look.far, look.cave[0], .35)], [1.7, .28, 8, look.far]]) {
      const P = [[-1, 8]];
      for (let x = -1; x < 11; x += .22) P.push([x, 5.4 - h - noise(x * f, 1, sd + seed) * h * 2.4]);
      P.push([11, 8]); smooth(P, col);
    }
    if (L.mine === 2) machines(seed); else if (L.mine === 3) fizz(seed);
    if (L.beam) beam(L.beam);
    if (L.mine === 1) icicles(seed);
    ctx.restore();
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (L.map[y][x] === "X") wayOut([x, y]);
    ctx.restore();
    // the walkable edge, with a little grass
    for (const l of caveLoop) {
      let run = [];
      const flush = () => { if (run.length > 1) { line(run.map((p) => [p[0], p[1] + .045]), look.ledge, .1); run.forEach((p) => hs(p[0], p[1]) > .55 && line([[p[0], p[1] + .02], [p[0] + (hs(p[0]) - .5) * .08, p[1] - .09]], look.grass, .03)); } run = []; };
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
  function ice(x, y) {
    ctx.beginPath(); ctx.roundRect(x + .03, y + .03, .94, .94, .13); fill("#8fd3ee"); ctx.save(); ctx.clip();
    ctx.fillStyle = "#5fb0d8"; ctx.fillRect(x, y + .8, 1, .2); ctx.fillRect(x + .86, y, .14, 1); ctx.fillStyle = "#d8f5ff"; ctx.fillRect(x, y, 1, .13); ctx.fillRect(x, y, .11, 1);
    const o = hs(x, y, 3) * .16; poly([[x + .2, y + .62 + o], [x + .62 + o, y + .2], [x + .78 + o, y + .2], [x + .2, y + .78 + o]], "#c3ecfb"); poly([[x + .5, y + .76], [x + .78, y + .48], [x + .78, y + .56], [x + .58, y + .76]], "#c3ecfb");
    for (let k = 0; k < 3; k++) { const u = x + .25 + hs(k, x, y) * .5, v = y + .25 + hs(k, y, x) * .5; el(u, v, .035, .035, "#f1fcff"); }
    ctx.restore(); ctx.beginPath(); ctx.roundRect(x + .03, y + .03, .94, .94, .13); ctx.strokeStyle = "#2f7fae"; ctx.lineWidth = .05; ctx.stroke();
  }
  function boulder(x, y, turn = 0) { // round and warm, so it never looks like the square gray rock
    const cx = x + .5, cy = y + .52, P = [], n = 14, b = "#b58d74";
    for (let i = 0; i < n; i++) { const a = i / n * TAU, r = .475 + hs(i, 5) * .035; P.push([Math.cos(a) * r, Math.sin(a) * r]); }
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(turn); smooth(P, b); ctx.save(); ctx.clip(); ctx.rotate(-turn);
    el(.1, .14, .52, .5, lit(b, -.32)); el(-.06, -.07, .45, .43, b); el(-.13, -.17, .25, .2, lit(b, .24), -.5); ctx.rotate(turn);
    for (const [u, v, r] of [[.27, .14, .035], [-.3, .13, .03], [.06, -.36, .03], [.02, .36, .04]]) el(u, v, r * 1.3, r, lit(b, -.34));
    line([[.1, -.47], [.16, -.3], [.07, -.16], [.15, -.02], [.09, .08]], lit(b, -.45), .032); line([[.15, -.02], [.27, .02]], lit(b, -.45), .026); line([[-.47, .05], [-.36, .09], [-.3, .22]], lit(b, -.4), .028);
    ctx.restore(); smooth(P); ctx.strokeStyle = "#4d2d20"; ctx.lineWidth = .05; ctx.stroke(); ctx.restore();
  }
  function gummed(x, y) {
    boulder(x, y);
    smooth([[x - .02, y + .72], [x + .1, y + .58], [x + .3, y + .7], [x + .5, y + .6], [x + .7, y + .72], [x + .92, y + .58], [x + 1.02, y + .74], [x + .98, y + 1], [x + .8, y + .92], [x + .62, y + 1.03], [x + .4, y + .93], [x + .2, y + 1.03], [x + .02, y + 1]], "#ff7fbb"); ctx.strokeStyle = "#a82a6b"; ctx.lineWidth = .035; ctx.stroke();
    line([[x + .14, y + .72], [x + .28, y + .78]], "#ffd3e8", .04); line([[x + .66, y + .79], [x + .84, y + .72]], "#ffd3e8", .04);
  }
  function crate(x, y) {
    const b = "#7d93a6"; ctx.fillStyle = b; ctx.fillRect(x + .04, y + .04, .92, .92);
    ctx.fillStyle = lit(b, -.34); ctx.fillRect(x + .2, y + .2, .6, .6);
    ctx.save(); ctx.beginPath(); ctx.rect(x + .2, y + .2, .6, .6); ctx.clip(); line([[x + .15, y + .85], [x + .85, y + .15]], "#2c3947", .2); line([[x + .15, y + .85], [x + .85, y + .15]], lit(b, .08), .13); ctx.restore();
    ctx.fillStyle = lit(b, .32); ctx.fillRect(x + .04, y + .04, .92, .055); ctx.fillRect(x + .04, y + .04, .055, .92); ctx.fillStyle = lit(b, -.3); ctx.fillRect(x + .04, y + .9, .92, .06); ctx.fillRect(x + .9, y + .04, .06, .92);
    ctx.strokeStyle = "#263240"; ctx.lineWidth = .035; ctx.strokeRect(x + .2, y + .2, .6, .6); ctx.lineWidth = .055; ctx.lineJoin = "round"; ctx.strokeRect(x + .04, y + .04, .92, .92);
    for (const u of [.125, .875]) for (const v of [.125, .875]) { el(x + u, y + v, .042, .042, "#263240"); el(x + u - .01, y + v - .012, .025, .025, lit(b, .5)); }
  }
  const PIECE = { r(x, y) { ctx.save(); ctx.translate(x - Math.round(x), y); rock(Math.round(x), 0); ctx.restore(); }, i: ice, o: boulder, O: gummed, m: crate };
  function bubble(c, x, y, t, sat, s = 1) { // sat: somebody is on it
    ctx = c; ctx.save(); ctx.translate(x + .5, y + 1); const w = Math.sin(t * 3) * .015; ctx.scale(s * (sat ? 1.16 : 1 + w), s * (sat ? .52 : 1 - w)); ctx.translate(0, -.47);
    ctx.globalAlpha = .82; el(0, 0, .46, .46, "#ff8cc4"); ctx.globalAlpha = 1; ctx.strokeStyle = "#b52f74"; ctx.lineWidth = .04; ctx.stroke(); el(-.16, -.19, .13, .08, "#ffe6f2", -.6); el(-.27, -.02, .035, .05, "#ffe6f2"); ctx.beginPath(); ctx.arc(0, 0, .36, .3, 1.3); ctx.strokeStyle = "#ffc0de"; ctx.lineWidth = .05; ctx.stroke(); ctx.restore();
  }
  function ropes(c, g, t) { // tied to a peg on the ledge it hangs from
    ctx = c;
    const at = (x, y) => (x < 0 || y < 0 || x >= C || y >= H ? "#" : g[R.idx(x, y)]);
    for (let x = 0; x < C; x++) for (let y = 0; y < H; y++) if (at(x, y) === "h" && at(x, y - 1) !== "h") {
      let e = y; while (at(x, e + 1) === "h") e++;
      const d = R.open(at(x - 1, y)) && R.solid(at(x - 1, y + 1)) ? -1 : 1, P = [[x + .5 + d * .72, y + .93], [x + .5 + d * .42, y + .88], [x + .5 + d * .1, y + .98]];
      for (let v = y + 1.2; v < e + .95; v += .15) P.push([x + .5 + Math.sin(t * 1.3 + v) * .025, v]);
      if (e === y) P.push([x + .5, y + .98]);
      line(P, "#5a3a1e", .15); line(P, "#d9a45b", .095); ctx.setLineDash([.05, .09]); line(P, "#f7d99c", .05); ctx.setLineDash([]);
      line([[x + .5 + d * .74, y + 1.02], [x + .5 + d * .8, y + .72]], "#3a2418", .13); line([[x + .5 + d * .74, y + 1], [x + .5 + d * .8, y + .74]], "#a8693a", .075);
    }
  }
  // A portable hole stays open for good, so any solid wall that isn't there anymore shows one.
  const holed = (g, x, y) => g[R.idx(x, y)] === "w" || ((plan[y] || "")[x] === "#" && g[R.idx(x, y)] !== "#");
  function holes(g) {
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (holed(g, x, y)) {
      const cx = x + .5, cy = y + .5; el(cx, cy, .6, .56, "#f3e9ff"); el(cx, cy, .575, .53, "#7a4fb0"); el(cx, cy, .53, .49, "#150d22"); el(cx + .03, cy + .05, .44, .39, "#0a0612");
    }
  }
  function blocks(c, g) {
    ctx = c; holes(g);
    const at = (x, y) => (x < 0 || y < 0 || x >= C || y >= H ? "#" : g[R.idx(x, y)]);
    dirtLoop = trace((x, y) => at(x, y) === "d", .05, 5); stoneLoop = trace((x, y) => at(x, y) === "c", .04, 6);
    if (dirtLoop.length) dirt(at);
    if (stoneLoop.length) { ctx.save(); loops(ctx, caveLoop); ctx.clip(); stone(at); ctx.restore(); }
    for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) { const v = at(x, y); if (v === "r") rock(x, y); else if (PIECE[v]) PIECE[v](x, y); }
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
    board: wood, scene, blocks, nugget, flag, bubble, ropes, hs, lit,
    piece(c, k, x, y, turn, s = 1) { ctx = c; if (s === 1) return PIECE[k](x, y, turn); c.save(); c.translate(x + .5, y + .5); c.scale(s, s); c.translate(-.5, -.5); PIECE[k](0, 0, turn); c.restore(); }, // one that is on its way somewhere
    clipCave(c, g) { loops(c, caveLoop); if (g) for (let y = 0; y < H; y++) for (let x = 0; x < C; x++) if (holed(g, x, y)) c.rect(x, y, 1, 1); c.clip(); },
    load(k, src) { const im = new Image(); pics[k] = im; im.src = src; return im.decode().catch(() => {}); },
    UI: ["#241423", "#3a2035", "#ffcf5c", "#f8ecd2"],
  };
})();
