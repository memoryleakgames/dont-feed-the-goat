/* Short-lived drawings on top of the board: flames, gas, dust, streams and shouted words. Units are blocks. */
(function () {
  "use strict";
  const GI = (window.GI = window.GI || {}), hs = GI.mine.hs, TAU = Math.PI * 2, INK = "#2b1a30";
  let list = [];
  const add = (dur, draw, wait = 0) => list.push({ t0: performance.now() / 1000 + wait, dur, draw });
  const dot = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  function blob(c, x, y, r, f, seed, spikes = 9, k = .28) { // a flat cartoon puff
    c.fillStyle = f; c.beginPath();
    for (let i = 0; i <= spikes * 2; i++) { const a = i / spikes / 2 * TAU + seed, q = r * (i % 2 ? 1 - k * (.6 + .4 * hs(i, seed)) : 1); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.closePath(); c.fill();
  }
  const FX = {
    top: 0, // the first row on screen, so shouted words stay in view
    clear() { list = []; },
    draw(c, now) { list = list.filter((f) => now - f.t0 < f.dur); for (const f of list) if (now >= f.t0) { c.save(); f.draw(c, (now - f.t0) / f.dur, now); c.restore(); } },
    get busy() { return list.length > 0; },
    say(text, x, y, color = "#fff", big = 1) {
      add(1.35, (c, u) => {
        c.globalAlpha = u > .75 ? (1 - u) * 4 : 1;
        const pop = u < .12 ? u / .12 * 1.15 : 1 + .15 * Math.max(0, 1 - (u - .12) * 12), s = 60 * big;
        c.font = `400 ${s}px "Lilita One",Impact,sans-serif`; c.textAlign = "center"; c.lineJoin = "round";
        const w = c.measureText(text).width / 100 / 2 + .12, cx = Math.max(.55 + w, Math.min(9.45 - w, x)), cy = Math.max(FX.top + .6, y - u * .35);
        c.translate(cx, cy); c.scale(.01 * pop, .01 * pop); c.rotate(-.04);
        c.lineWidth = s * .24; c.strokeStyle = INK; c.strokeText(text, 0, 0); c.fillStyle = color; c.fillText(text, 0, 0);
      });
    },
    flame(cells, big) {
      cells.forEach(([x, y], i) => {
        const s = hs(x, y) * 6;
        add(big ? .75 : .55, (c, u) => { const g = Math.min(1, u * 5), r = (big ? .95 : .8) * (1 - .35 * u) * g; c.globalAlpha = u > .6 ? (1 - u) / .4 : 1; blob(c, x + .5, y + .5, r, "#d8322f", s + u); blob(c, x + .5, y + .5, r * .76, "#ff7a33", s + 1 - u); blob(c, x + .5, y + .5, r * .52, "#ffcf5c", s + 2 + u); if (u < .3) blob(c, x + .5, y + .5, r * .3, "#fffbe6", s); }, (i % 4) * .025);
        add(1.1, (c, u) => { c.globalAlpha = .55 * (1 - u); dot(c, x + .5 + (hs(x, y, 2) - .5) * u, y + .4 - u * .7, .2 + u * .35, "#5a4860"); }, .25);
      });
    },
    dust(cells, color = "#a2683f") { cells.forEach(([x, y]) => { for (let i = 0; i < 9; i++) { const a = hs(x, y, i) * TAU, v = .5 + hs(i, x, y) * .9, r = .05 + hs(y, i, x) * .07; add(.55, (c, u) => { c.translate(x + .5 + Math.cos(a) * v * u, y + .5 + Math.sin(a) * v * u + u * u * .8); c.rotate(a + u * 5); c.fillStyle = i % 3 ? color : GI.mine.lit(color, -.35); c.fillRect(-r, -r, r * 2 * (1 - u * .5), r * 2 * (1 - u * .5)); }); } }); },
    burp(x, y, f, n) { // a blast down a straight line
      add(.7, (c, u) => {
        const L = n * Math.min(1, u * 3.4), w = .42 * (1 - u * .3); c.globalAlpha = u > .65 ? (1 - u) / .35 : 1; c.translate(x, y); c.scale(f, 1);
        for (const [k, col] of [[1, "#d8322f"], [.76, "#ff7a33"], [.5, "#ffcf5c"], [.24, "#fffbe6"]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, -.03); for (let i = 1; i <= 12; i++) c.lineTo(L * k ** .3 * i / 12, -w * k * (.35 + .65 * i / 12) * (1 + .2 * Math.sin(i * 2.3 + u * 40))); c.lineTo(L * k ** .3 + .3 * k, 0); for (let i = 12; i >= 1; i--) c.lineTo(L * k ** .3 * i / 12, w * k * (.35 + .65 * i / 12) * (1 + .2 * Math.sin(i * 2.9 + u * 37))); c.lineTo(0, .03); c.fill(); }
      });
    },
    fizz(x, y, f, n, dur = .8) { // a jet of shaken soda
      add(dur, (c, u) => { // a chain of foam blobs, thin at the mouth and fat at the far end
        const L = n * Math.min(1, u * 3), N = Math.max(5, Math.ceil(n * 6)); c.globalAlpha = u > .7 ? (1 - u) / .3 : 1; c.translate(x, y); c.scale(f, 1);
        for (const [grow, up, col] of [[.045, 0, "#9a5a2e"], [0, 0, "#f3cf9a"], [-.05, -.03, "#fffaf0"]]) for (let q = 0; q <= N; q++) {
          const v = q / N, r = (.1 + .24 * Math.min(1, v * L * .8 + .1)) * (.8 + .35 * hs(q, 11)) * (1 - u * .35) + grow;
          if (r > 0) dot(c, L * v, up + Math.sin(q * 2.3 - u * 34) * .08 * (.3 + v), r, col);
        }
      });
      for (let i = 0; i < 8 + n * 5; i++) { const q = hs(i, x, y), v = (hs(i, y, 2) - .5) * .9; add(.7, (c, u) => { c.globalAlpha = 1 - u * u; dot(c, x + f * n * q + f * u * .3, y + v * u - Math.sin(u * 3) * .15 + u * u * .5, .03 + hs(i, 7) * .05, i % 3 ? "#ffe9c4" : "#d98a3d"); }, dur * .2 + q * .25); }
    },
    puff(x, y, f, n = 7) { for (let i = 0; i < n; i++) { const a = (hs(i, x) - .5) * 1.6; add(.8, (c, u) => { c.globalAlpha = .75 * (1 - u); dot(c, x - f * Math.cos(a) * u * (.4 + hs(i) * .6), y + Math.sin(a) * u * .5, .08 + u * .2, i % 2 ? "#b8dc4a" : "#8fbf3a"); }, i * .03); } },
    stream(x0, y0, x1, y1, dur) { // you know what this is
      add(dur, (c, u) => {
        const a = Math.min(1, u * 5), z = Math.max(0, (u - .85) / .15), top = Math.min(y0, y1) - .35, at = (q) => { const i = 1 - q; return [i * i * x0 + 2 * i * q * (x0 + x1) / 2 + q * q * x1, i * i * y0 + 2 * i * q * top + q * q * y1]; };
        const P = []; for (let q = z; q <= a + .001; q += .05) P.push(at(Math.min(q, a)));
        if (P.length < 2) return;
        c.lineCap = c.lineJoin = "round";
        for (const [w, col] of [[.15, "#c99512"], [.1, "#ffd83d"], [.035, "#fff6bf"]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); P.forEach((p, i) => c.lineTo(p[0], p[1] + Math.sin(i * 1.3 - u * 50) * .015)); c.stroke(); }
        if (a === 1 && !z) for (let i = 0; i < 4; i++) { const q = (u * 9 + i / 4) % 1; dot(c, x1 + (hs(i, 3) - .5) * q * .7, y1 - Math.sin(q * 3.1) * .25, .035, "#ffe777"); }
      });
    },
    splash(x, y) { for (let i = 0; i < 12; i++) { const a = -Math.PI * hs(i, x), v = .5 + hs(i, y) * .6; add(.6, (c, u) => { c.globalAlpha = 1 - u * u; dot(c, x + Math.cos(a) * v * u, y + Math.sin(a) * v * u + u * u, .07 * (1 - u * .5), i % 2 ? "#5cc6ff" : "#1f8fe0"); }); } },
    bits(x, y, color, n = 9) { for (let i = 0; i < n; i++) { const a = hs(i, x, y) * TAU, v = .4 + hs(i, y) * .5; add(.5, (c, u) => { c.globalAlpha = 1 - u * u; dot(c, x + Math.cos(a) * v * u, y + Math.sin(a) * v * u + u * u * .4, .08 * (1 - u * .6), color); }); } },
    pullLines(x, y, f, len) { for (let i = 0; i < 7; i++) add(.35, (c, u) => { c.globalAlpha = 1 - u; c.strokeStyle = i % 2 ? "#ffd43b" : "#fff"; c.lineWidth = .05; c.beginPath(); for (let q = 0; q <= 4; q++) c.lineTo(x + f * (len * (1 - u) + .3) * (.6 + q * .1), y + (hs(i, 4) - .5) * .6 + (q % 2 ? .05 : -.05)); c.stroke(); }, i * .09); },
    steam(cells) { cells.forEach(([x, y]) => { for (let i = 0; i < 4; i++) add(1.2, (c, u) => { c.globalAlpha = .6 * (1 - u) * Math.min(1, u * 5); dot(c, x + .2 + hs(i, x, y) * .6 + Math.sin(u * 5 + i) * .08, y + .2 - u * 1.1, .12 + u * .22, "#eef4f7"); }, i * .09); }); },
    smoke(who, dur) { for (let i = 0; i < dur * 7; i++) add(1, (c, u) => { c.globalAlpha = .6 * (1 - u); dot(c, who.x + .5 + (hs(i, 9) - .5) * .5 + Math.sin(u * 4 + i) * .06, who.y - .1 - u * .8, .06 + u * .14, "#6a5a66"); }, i / 7); },
    exhaust(x, y, d = 0) { // d: which way it blows, 0 for straight down
      for (let i = 0; i < 3; i++) { const h = Math.random(); add(.4, (c, u) => { c.globalAlpha = 1 - u; blob(c, x + (d ? d * u * .9 : (h - .5) * .5), y + (d ? (h - .5) * .4 : u * .9), .34 * (1 - u * .4), ["#ff7a33", "#ffcf5c", "#b8dc4a"][i], h * 6); }); } },
    confetti() { for (let i = 0; i < 46; i++) { const x = .8 + hs(i, 1) * 8.4, col = ["#ffcf5c", "#ff7a33", "#5cc6ff", "#7ed957", "#ff8fa8"][i % 5]; add(2.2, (c, u) => { c.translate(x + Math.sin(u * 7 + i) * .3, .3 + u * 6.4 * (.6 + hs(i, 2) * .4)); c.rotate(u * 9 + i); c.globalAlpha = u > .8 ? (1 - u) * 5 : 1; c.fillStyle = col; c.fillRect(-.07, -.04, .14, .08); }, hs(i, 5) * .5); } },
    gas(c, cells, t) { // the cloud itself, drawn while it hangs around
      for (const [x, y] of cells) for (let i = 0; i < 3; i++) { c.globalAlpha = .42; dot(c, x + .25 + i * .25 + Math.sin(t * .9 + x * 2 + i * 2) * .09, y + .3 + hs(x, y, i) * .45 + Math.cos(t * .7 + y + i) * .06, .27 + hs(i, x, y) * .1, i % 2 ? "#a9d646" : "#86b83a"); }
      c.globalAlpha = 1;
    },
  };
  GI.fx = FX;
})();
