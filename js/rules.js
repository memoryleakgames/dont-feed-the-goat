/* Don't Feed the Goat: the rules. No drawing and no sound in here, so tools/solve.js can play every level by itself.
 *
 * Board cells: ' ' open, 'd' dirt, 'r' rock, '#' the mine wall (never breaks), 'l' lava, 'c' cooled lava,
 * 'g' goat gas, 'X' the way out. Mine 2: 'i' ice (only heat melts it), 'o' a loose boulder, 'O' the same boulder
 * stuck in place with gum, 'b' a bubble to bounce on. Mine 3: 'm' a metal crate, 'h' a hanging rope. Mine 4: 'w' a portable hole. Boards are 10 wide and 7 tall, counting the outer wall.
 *
 * GI.rules.act(state, action) returns { S, ev } (the new state and a list of things to animate), or null when the
 * action isn't allowed. States are never changed in place, which is what makes undo free.
 */
(function (root) {
  "use strict";
  var W = 10, H = 7;
  var MAN_CLIMB = 1, GOAT_CLIMB = 2, LEDGE = 3; // LEDGE: how high beans lift you
  var GOLD_WAIT = 3; // turns until a swallowed nugget comes out the other end

  function idx(x, y) { return y * W + x; }
  function inb(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
  function open(c) { return c === " " || c === "w" || c === "g" || c === "X" || c === "b" || c === "h"; }
  function breaks(c) { return c === "d" || c === "r" || c === "c" || c === "o" || c === "O"; }
  function solid(c) { return breaks(c) || c === "#" || c === "i" || c === "m"; }
  function at(S, x, y) { return inb(x, y) ? S.g[idx(x, y)] : "#"; }
  function same(a, b) { return a[0] === b[0] && a[1] === b[1]; }

  // Level maps also use M (you), G (the goat), '.' (open), '*' (gold in the open), 'D' and 'R' (gold inside dirt or rock).
  function parse(L) {
    var g = [], m, k, ex, au = null;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var c = (L.map[y] || "")[x] || "#";
      if (c === "M") { m = [x, y]; c = " "; }
      if (c === "G") { k = [x, y]; c = " "; }
      if (c === "X") ex = [x, y];
      if (c === "*" || c === "D" || c === "R") { au = [x, y]; c = c === "*" ? " " : c.toLowerCase(); }
      g.push(c === "." ? " " : c);
    }
    return {
      g: g, m: m, k: k, ex: ex, f: L.face || 1, inv: Object.assign({ pick: 0, dyn: 0, beans: 0, water: 0, hot: 0, gum: 0, mag: 0, rope: 0, soda: 0, hole: 0 }, L.items),
      belly: [], full: false, // full: you ate the beans and are ready to toot
      au: au, wait: 0, got: false, // the nugget: where it is, turns left inside the goat, in your pocket
      won: false, lost: null, flat: false, // lost: who came to grief; flat: under a boulder, not in lava
    };
  }
  function clone(S) {
    var o = Object.assign({}, S);
    o.g = S.g.slice(); o.inv = Object.assign({}, S.inv); o.belly = S.belly.slice();
    return o;
  }

  // ---------- walking ----------
  function land(S, x, y, man) { // where something that steps off at x,y comes to rest; null when that's lava
    for (;;) {
      var b = at(S, x, y + 1);
      if (man && at(S, x, y) === "h") return [x, y]; // only you can hold a rope
      if (at(S, x, y) === "l" || b === "l") return null;
      if (solid(b)) return [x, y];
      y++;
    }
  }
  function steps(S, p, climb, flat) { // flat: pretend bubbles don't bounce
    var out = [], x = p[0], y = p[1], man = climb === MAN_CLIMB;
    if (man && at(S, x, y) === "h") {
      if (open(at(S, x, y + 1))) { var dn = land(S, x, y + 1, true); if (dn) out.push(dn); }
      if (at(S, x, y - 1) === "h") out.push([x, y - 1]);
    }
    if (at(S, x, y) === "b" && !flat) climb = LEDGE; // boing
    [-1, 1].forEach(function (d) {
      var nx = x + d, c = at(S, nx, y);
      if (open(c)) { var q = land(S, nx, y, man); if (q) out.push(q); return; }
      if (c === "l") return;
      for (var h = 1; h <= climb; h++) {
        if (!open(at(S, x, y - h))) break;
        if (open(at(S, nx, y - h))) { out.push([nx, y - h]); break; }
        if (at(S, nx, y - h) === "l") break;
      }
    });
    return out;
  }
  function reach(S, p, climb, flat) { // every cell that can be walked to, with the way there
    var prev = new Map([[idx(p[0], p[1]), null]]), q = [p];
    while (q.length) {
      var c = q.shift();
      steps(S, c, climb, flat).forEach(function (n) {
        var i = idx(n[0], n[1]);
        if (!prev.has(i)) { prev.set(i, c); q.push(n); }
      });
    }
    return prev;
  }
  function bounces(S) { // the ledges you can only get to by bouncing, and the bubble that takes you there
    var r = reach(S, S.m, MAN_CLIMB), plain = reach(S, S.m, MAN_CLIMB, true), o = [];
    r.forEach(function (from, i) { if (from && at(S, from[0], from[1]) === "b" && !plain.has(i)) o.push({ p: [i % W, (i / W) | 0], from: from }); });
    return o;
  }
  function way(prev, to) { var o = [], c = to; while (c) { o.unshift(c); c = prev.get(idx(c[0], c[1])); } return o; }

  // ---------- the goat's belly ----------
  var MIX = { dyn: "rocket", hot: "jet", gum: "balloon", soda: "both", hole: "cannon" }; // what beans turn into when they share a stomach
  function mixes(b) { return b.length === 2 && b[0] !== b[1] && (b[0] === "beans" ? MIX[b[1]] : b[1] === "beans" && MIX[b[0]]) || false; }
  function ordered(b) { return b.length === 2 && b[0] !== b[1] && !mixes(b); }
  function near(S) { return Math.max(Math.abs(S.m[0] - S.k[0]), Math.abs(S.m[1] - S.k[1])) <= 1; }

  // ---------- gold ----------
  function pocket(S, ev, cells, who) { // you pick the nugget up, the goat swallows it
    if (!S.au || S.got) return;
    for (var i = 0; i < cells.length; i++) if (same(cells[i], S.au)) {
      if (who === "m") { S.got = true; S.au = null; ev.push({ t: "gold" }); }
      else { S.au = null; S.wait = GOLD_WAIT + 1; ev.push({ t: "gulp" }); } // +1: the turn it was eaten doesn't count
      return;
    }
  }
  function dropGold(S, ev) {
    var x = S.k[0], y = S.k[1], bx = x - S.f;
    S.wait = 0; S.au = open(at(S, bx, y)) && land(S, bx, y) ? [bx, y] : [x, y];
    ev.push({ t: "plop", from: [x, y], to: S.au.slice() });
  }

  // ---------- gravity and lava ----------
  function settle(S, ev) {
    for (var n = 0; n < 60; n++) {
      var ch = false, who, p, y;
      for (var w = 0; w < 2; w++) {
        who = w ? "k" : "m"; p = S[who];
        if (at(S, p[0], p[1]) === "l") { S.lost = who; ev.push({ t: "singe", who: who }); return; }
        y = p[1];
        while (open(at(S, p[0], y + 1)) && !(who === "m" && at(S, p[0], y) === "h")) y++;
        if (at(S, p[0], y + 1) === "l" && !(who === "m" && at(S, p[0], y) === "h")) {
          S[who] = [p[0], y + 1]; S.lost = who;
          ev.push({ t: "move", who: who, path: [p, S[who]], fall: true }, { t: "singe", who: who });
          return;
        }
        if (y !== p[1]) {
          S[who] = [p[0], y]; ch = true;
          ev.push({ t: "move", who: who, path: [p, S[who]], fall: true });
          var drop = []; for (var v = p[1]; v <= y; v++) drop.push([p[0], v]);
          pocket(S, ev, drop, who);
        }
      }
      if (S.au && open(at(S, S.au[0], S.au[1]))) {
        y = S.au[1];
        while (open(at(S, S.au[0], y + 1))) y++;
        if (y !== S.au[1]) {
          var a = S.au; S.au = [a[0], y]; ch = true; ev.push({ t: "goldfall", from: a, to: S.au.slice() });
          if (same(S.au, S.k) && !same(S.au, S.m)) pocket(S, ev, [S.k], "k"); // right into its mouth
        }
        if (S.au && same(S.au, S.m)) pocket(S, ev, [S.m], "m");
      }
      if (fall(S, ev)) ch = true;
      if (S.lost) return;
      var add = [];
      for (y = 0; y < H; y++) for (var x = 0; x < W; x++) if (at(S, x, y) === "l") {
        if (open(at(S, x, y + 1))) add.push([x, y + 1]);
        else [-1, 1].forEach(function (d) { if (open(at(S, x + d, y))) add.push([x + d, y]); });
      }
      if (add.length) {
        ch = true;
        var hot = add.some(function (c) { return at(S, c[0], c[1]) === "g"; });
        add.forEach(function (c) { S.g[idx(c[0], c[1])] = "l"; });
        ev.push({ t: "lava", g: S.g.slice() });
        if (hot) blast(S, ev, add);
      }
      if (!ch) break;
    }
  }
  function fall(S, ev) { // boulders and crates drop when nothing holds them up, and plug any lava they land in
    var ch = false;
    for (var y = H - 2; y >= 0; y--) for (var x = 0; x < W; x++) {
      var c = at(S, x, y), v = y, under = null;
      if (c !== "o" && c !== "m" && c !== "b") continue;
      while (open(at(S, x, v + 1)) && at(S, x, v + 1) !== "X") {
        v++;
        if (c !== "b") { if (same(S.m, [x, v])) under = "m"; else if (same(S.k, [x, v])) under = under || "k"; }
      }
      var hot = at(S, x, v + 1) === "l";
      if (v === y && !hot) continue;
      ch = true; S.g[idx(x, y)] = " ";
      if (hot) { v++; if (c !== "b") S.g[idx(x, v)] = "c"; } else S.g[idx(x, v)] = c;
      ev.push({ t: "drop", c: c, from: [x, y], to: [x, v], hot: hot, g: S.g.slice() });
      if (under) { S.lost = under; S.flat = true; ev.push({ t: "squash", who: under }); return true; }
    }
    return ch;
  }
  function blast(S, ev, cells) { // clears cells; any gas they touch sets off the whole cloud
    var hit = new Set(), boom = new Set(), q = [];
    cells.forEach(function (c) { if (inb(c[0], c[1])) hit.add(idx(c[0], c[1])); });
    function touch(i) {
      var x = i % W, y = (i / W) | 0;
      [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var j = idx(x + d[0], y + d[1]);
        if (at(S, x + d[0], y + d[1]) === "g" && !boom.has(j)) { boom.add(j); q.push(j); }
      });
    }
    hit.forEach(touch);
    while (q.length) touch(q.shift());
    hit.forEach(function (i) { if (breaks(S.g[i]) || S.g[i] === "b" || S.g[i] === "h") S.g[i] = " "; });
    ev.push({ t: "boom", cells: Array.from(hit), g: S.g.slice() });
    if (!boom.size) return;
    var big = new Set();
    boom.forEach(function (i) {
      S.g[i] = " ";
      var x = i % W, y = (i / W) | 0;
      for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) if (inb(x + a, y + b)) big.add(idx(x + a, y + b));
    });
    big.forEach(function (i) { if (breaks(S.g[i])) S.g[i] = " "; });
    ev.push({ t: "boom", cells: Array.from(big), big: true, g: S.g.slice() });
  }
  function pool(S, x, y, max) { // the lava joined to x,y, nearest first
    var seen = new Set([idx(x, y)]), q = [[x, y]], o = [];
    while (q.length && o.length < max) {
      var c = q.shift(); o.push(c);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var u = c[0] + d[0], v = c[1] + d[1];
        if (at(S, u, v) === "l" && !seen.has(idx(u, v))) { seen.add(idx(u, v)); q.push([u, v]); }
      });
    }
    return o;
  }

  // ---------- pushing things along ----------
  function slide(S, x, y, d) { // where a sprayed boulder or crate ends up: the first gap, or the first thing in its way
    var c = at(S, x, y), u = x;
    if (c !== "o" && c !== "m") return null;
    for (;;) {
      var n = at(S, u + d, y);
      if (n === "l") { u += d; break; }
      if (!open(n) || n === "X" || same(S.k, [u + d, y])) break;
      u += d;
      if (!solid(at(S, u, y + 1))) break;
    }
    return u === x ? null : [u, y];
  }
  function blow(S, x, y, dirs, ev) { // everything loose in the row flies off, over any gap, until something stops it
    var moved = [], reach = [];
    dirs.forEach(function (f) {
      var line = [], things = [], taken = {}, i, c;
      for (i = x + f; inb(i, y); i += f) {
        c = at(S, i, y);
        if (c === "l" || (solid(c) && c !== "o" && c !== "m")) break;
        line.push(i);
        if (c === "o" || c === "m") things.push({ c: c, x: i });
        if (S.au && !S.got && same(S.au, [i, y])) things.push({ c: "gold", x: i });
        if (same(S.m, [i, y])) things.push({ c: "you", x: i });
      }
      things.forEach(function (t) { if (t.c === "o" || t.c === "m") S.g[idx(t.x, y)] = " "; });
      things.reverse().forEach(function (t) { // the farthest one goes first, and the next one stops behind it
        var j = line.indexOf(t.x), big = t.c === "o" || t.c === "m";
        while (j + 1 < line.length && !taken[line[j + 1]] && !(big && at(S, line[j + 1], y) === "X")) j++;
        t.to = line[j]; taken[t.to] = true;
        if (big) S.g[idx(t.to, y)] = t.c; else if (t.c === "you") S.m = [t.to, y]; else S.au = [t.to, y];
        moved.push({ c: t.c, from: [t.x, y], to: [t.to, y] });
      });
      reach.push(line.length);
    });
    ev.push({ t: "blow", f: dirs[0], n: reach, moved: moved, g: S.g.slice() });
    if (moved.some(function (t) { return t.c === "you"; })) pocket(S, ev, [S.m], "m");
  }

  // ---------- what you can do by hand ----------
  function targets(S, it) {
    var x = S.m[0], y = S.m[1], o = [];
    if (it === "beans" ? !S.full : !S.inv[it]) return o;
    if (it === "beans") {
      for (var h = 1; h <= LEDGE; h++) {
        if (!open(at(S, x, y - h))) break;
        [-1, 1].forEach(function (d) { if (open(at(S, x + d, y - h)) && solid(at(S, x + d, y - h + 1))) o.push([x + d, y - h]); });
      }
      return o;
    }
    if (it === "mag") {
      [-1, 1].forEach(function (d) {
        for (var u = x + d; open(at(S, u, y)) && !same(S.k, [u, y]); u += d);
        if (at(S, u, y) === "m" && Math.abs(u - x) > 1) o.push([u, y]);
      });
      return o;
    }
    if (it === "soda") {
      [-1, 1].forEach(function (d) { if (slide(S, x + d, y, d)) o.push([x + d, y]); });
      return o;
    }
    if (it === "hole") { // a wall beside you or the floor under you, but never the outside of the mine
      [[x - 1, y], [x + 1, y], [x, y + 1]].forEach(function (q) { if (q[0] > 0 && q[0] < W - 1 && q[1] < H - 1 && solid(at(S, q[0], q[1]))) o.push(q); });
      return o;
    }
    if (it === "rope") {
      [-1, 1].forEach(function (d) { if (solid(at(S, x, y + 1)) && open(at(S, x + d, y)) && open(at(S, x + d, y + 1))) o.push([x + d, y]); });
      return o;
    }
    for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) {
      if ((!a && !b) || !inb(x + a, y + b)) continue;
      var c = at(S, x + a, y + b);
      if (it === "pick" ? c === "d" : it === "dyn" ? c !== "#" && c !== "l" && c !== "X" : it === "hot" ? c === "i" : it === "gum" ? c === "o" : c === "l") o.push([x + a, y + b]);
    }
    return o;
  }

  // ---------- what comes out of the goat ----------
  function goatDo(S, it, ev) {
    var x = S.k[0], y = S.k[1], f = S.f, i, c;
    if (it === "rocket") {
      var ride = near(S), ny = y, cells = [], from = S.k, mf = S.m;
      while (ny > 0 && at(S, x, ny - 1) !== "l" && (open(at(S, x, ny - 1)) || breaks(at(S, x, ny - 1)))) { ny--; cells.push([x, ny]); }
      ev.push({ t: "rocket", from: from, to: [x, ny], ride: ride, mf: mf });
      cells.forEach(function (q) { if (breaks(at(S, q[0], q[1]))) S.g[idx(q[0], q[1])] = " "; });
      S.k = [x, ny]; if (ride) S.m = [x, ny];
      pocket(S, ev, cells, "k");
      ev.push({ t: "grid", g: S.g.slice() });
      var off = null;
      [f, -f].forEach(function (d) { if (!off && open(at(S, x + d, ny)) && solid(at(S, x + d, ny + 1))) off = [x + d, ny]; });
      if (off) {
        S.k = off; ev.push({ t: "move", who: "k", path: [[x, ny], off] });
        if (ride) { S.m = off; ev.push({ t: "move", who: "m", path: [[x, ny], off] }); }
      }
      return;
    }
    if (it === "jet") { // sideways, over any gap, through anything that breaks or melts
      var jr = near(S), jx = x, jc = [];
      while (inb(jx + f, y)) {
        c = at(S, jx + f, y);
        if (c === "l" || (solid(c) && !breaks(c) && c !== "i")) break;
        jx += f; jc.push([jx, y]); if (solid(c)) S.g[idx(jx, y)] = " ";
      }
      S.k = [jx, y]; if (jr) S.m = [jx, y];
      ev.push({ t: "jet", from: [x, y], to: [jx, y], ride: jr }); pocket(S, ev, jc, "k"); ev.push({ t: "grid", g: S.g.slice() });
      return;
    }
    if (it === "balloon") { // straight up, then along the ceiling until something stops it
      var br = near(S), by = y, bx = x, bp = [[x, y]];
      while (open(at(S, x, by - 1))) { by--; bp.push([x, by]); }
      while (open(at(S, bx + f, by))) {
        bx += f; bp.push([bx, by]);
        while (open(at(S, bx, by - 1))) { by--; bp.push([bx, by]); }
      }
      S.k = [bx, by]; if (br) S.m = [bx, by];
      ev.push({ t: "balloon", path: bp, ride: br }); pocket(S, ev, bp, "k");
      return;
    }
    if (it === "hot") { // a line of fire: melts ice, lights gas, burns ropes
      var fl = [], gas = [];
      for (i = x + f; inb(i, y); i += f) {
        c = at(S, i, y);
        if (c === "l" || (solid(c) && c !== "i")) break;
        fl.push([i, y]); if (c === "g") gas.push([i, y]); else if (c !== "X") S.g[idx(i, y)] = " ";
      }
      ev.push({ t: "fire", cells: fl, g: S.g.slice() });
      if (gas.length) blast(S, ev, gas);
      return;
    }
    if (it === "soda") { blow(S, x, y, [f], ev); return; }
    if (it === "both") { blow(S, x, y, [f, -f], ev); return; }
    if (it === "hole" || it === "cannon") { // in at the front, out at the back, no matter how much rock is behind it
      var in1 = null, w = null, out = null;
      in1 = x + f; c = at(S, in1, y);
      if (same(S.m, [in1, y])) w = "you"; else if (c === "o" || c === "m") w = c; else if (S.au && !S.got && same(S.au, [in1, y])) w = "gold";
      for (i = x - f; w && i > 0 && i < W - 1; i -= f) { c = at(S, i, y); if (w !== "you" && same(S.m, [i, y])) continue; if (c === "l" || (open(c) && !(c === "X" && w !== "you"))) { out = i; break; } }
      if (out === null) { ev.push({ t: "hic", g: S.g.slice() }); return; }
      if (it === "cannon") while (at(S, out, y) !== "l" && open(at(S, out - f, y)) && !(w !== "you" && same(S.m, [out - f, y])) && !(at(S, out - f, y) === "X" && w !== "you")) out -= f;
      if (w === "you") S.m = [out, y]; else if (w === "gold") S.au = [out, y]; else { S.g[idx(in1, y)] = " "; S.g[idx(out, y)] = at(S, out, y) === "l" ? "c" : w; }
      ev.push({ t: "through", c: w, from: [in1, y], to: [out, y], shot: it === "cannon", g: S.g.slice() });
      if (w === "you") pocket(S, ev, [S.m], "m");
      return;
    }
    if (it === "gum") {
      if (open(at(S, x + f, y)) && at(S, x + f, y) !== "X") S.g[idx(x + f, y)] = "b";
      ev.push({ t: "bubble", at: [x + f, y], g: S.g.slice() });
      return;
    }
    if (it === "mag") { // every crate in the row behind it, one after the other
      var spot = x - f, moved = [];
      for (i = x - f; inb(i, y); i -= f) {
        c = at(S, i, y);
        if (same(S.m, [i, y]) || (solid(c) && c !== "m") || c === "l") break;
        if (c === "m") { S.g[idx(i, y)] = " "; S.g[idx(spot, y)] = "m"; moved.push([i, spot]); spot -= f; }
      }
      ev.push({ t: "stick", moved: moved, y: y, g: S.g.slice() });
      return;
    }
    if (it === "rope") { // a very long tongue: brings back you, the gold or a loose boulder
      var got = null;
      for (i = x + f; inb(i, y) && !got; i += f) {
        c = at(S, i, y);
        if (same(S.m, [i, y])) { got = "m"; S.m = [x + f, y]; }
        else if (S.au && same(S.au, [i, y]) && open(c)) { got = "gold"; S.au = null; S.wait = GOLD_WAIT + 1; }
        else if (c === "o") { got = "o"; S.g[idx(i, y)] = " "; S.g[idx(x + f, y)] = "o"; }
        else if (!open(c)) break;
      }
      ev.push({ t: "tongue", to: [i - f, y], got: got, g: S.g.slice() });
      return;
    }
    if (it === "pick") {
      var p = [[x, y]], cx = x, seq = [];
      for (;;) {
        c = at(S, cx + f, y);
        if (c === "l" || (solid(c) && !breaks(c))) break;
        if (breaks(c)) S.g[idx(cx + f, y)] = " ";
        cx += f; p.push([cx, y]); seq.push(S.g.slice());
        if (!solid(at(S, cx, y + 1))) break;
      }
      S.k = [cx, y]; ev.push({ t: "ram", path: p, seq: seq });
      pocket(S, ev, p, "k");
      return;
    }
    if (it === "dyn") {
      var line = [];
      for (i = 1; i <= 4; i++) { if (at(S, x + f * i, y) === "#") break; line.push([x + f * i, y]); }
      ev.push({ t: "burp", n: line.length });
      if (line.length) blast(S, ev, line);
      return;
    }
    if (it === "beans") {
      ev.push({ t: "fart" });
      if (S.wait) dropGold(S, ev);
      var o = [], seen = new Set(), q = [[x - f, y]];
      while (q.length && o.length < 30) {
        c = q.shift();
        if (!inb(c[0], c[1]) || seen.has(idx(c[0], c[1])) || at(S, c[0], c[1]) !== " ") continue;
        seen.add(idx(c[0], c[1])); o.push(c);
        q.push([c[0] - f, c[1]], [c[0], c[1] - 1], [c[0], c[1] + 1], [c[0] + f, c[1]]);
      }
      o.forEach(function (n) { S.g[idx(n[0], n[1])] = "g"; });
      ev.push({ t: "gas", cells: o, g: S.g.slice() });
      return;
    }
    if (it === "water") {
      var hit = null, last = [x + f, y];
      for (i = 1; i <= 7 && !hit; i++) {
        c = [x + f * i, y];
        if (solid(at(S, c[0], c[1]))) break;
        last = c;
        while (open(at(S, c[0], c[1]))) c = [c[0], c[1] + 1];
        if (at(S, c[0], c[1]) === "l") hit = c;
      }
      ev.push({ t: "pee", to: hit || last, hit: !!hit });
      if (hit) { pool(S, hit[0], hit[1], 99).forEach(function (n) { S.g[idx(n[0], n[1])] = "c"; }); ev.push({ t: "cool", at: hit, g: S.g.slice() }); }
    }
  }

  function act(S0, a) {
    if (S0.won || S0.lost) return null;
    var S = clone(S0), ev = [], r, p, i;
    if (a.t === "walk") {
      r = reach(S, S.m, MAN_CLIMB); i = idx(a.p[0], a.p[1]);
      if (!r.has(i) || same(a.p, S.m)) return null;
      p = way(r, a.p); S.m = a.p;
      ev.push({ t: "move", who: "m", path: p }); pocket(S, ev, p, "m");
    } else if (a.t === "call") {
      r = reach(S, S.k, GOAT_CLIMB);
      var best = null, bd = 1e9;
      r.forEach(function (_, j) {
        var x = j % W, y = (j / W) | 0, d = Math.abs(x - S.m[0]) + Math.abs(y - S.m[1]) * 1.5;
        if (d < bd) { bd = d; best = [x, y]; }
      });
      if (same(best, S.k)) return null;
      p = way(r, best);
      for (i = 1; i < p.length; i++) if (p[i][0] !== p[i - 1][0]) S.f = p[i][0] > p[i - 1][0] ? 1 : -1;
      S.k = best;
      ev.push({ t: "move", who: "k", path: p }); pocket(S, ev, p.slice(1), "k");
    } else if (a.t === "turn") { S.f = -S.f; ev.push({ t: "turn", f: S.f });
    } else if (a.t === "eat") {
      if (!S.inv.beans || S.full) return null;
      S.inv.beans--; S.full = true; ev.push({ t: "eat" });
    } else if (a.t === "feed") {
      if (!S.inv[a.it] || S.belly.length >= 2 || !near(S)) return null;
      S.inv[a.it]--; S.belly.push(a.it); ev.push({ t: "feed", it: a.it, n: S.belly.length });
    } else if (a.t === "swap") {
      if (!ordered(S.belly)) return null;
      S.belly.reverse(); ev.push({ t: "swap" });
      return { S: S, ev: ev }; // changing your mind isn't a turn
    } else if (a.t === "go") {
      if (!S.belly.length) return null;
      var b = S.belly; S.belly = [];
      if (mixes(b)) goatDo(S, mixes(b), ev);
      else for (i = 0; i < b.length; i++) { goatDo(S, b[i], ev); settle(S, ev); if (S.lost) break; }
    } else if (a.t === "use") {
      if (!targets(S, a.it).some(function (q) { return same(q, a.p); })) return null;
      if (a.it === "beans") S.full = false; else S.inv[a.it]--;
      var x = a.p[0], y = a.p[1];
      if (a.it === "pick") { S.g[idx(x, y)] = " "; ev.push({ t: "chip", p: a.p, g: S.g.slice() }); }
      if (a.it === "dyn") {
        var c = [];
        for (var u = -1; u < 2; u++) for (var v = -1; v < 2; v++) c.push([x + u, y + v]);
        ev.push({ t: "fuse", p: a.p }); blast(S, ev, c);
      }
      if (a.it === "hot") { S.g[idx(x, y)] = " "; ev.push({ t: "melt", p: a.p, g: S.g.slice() }); }
      if (a.it === "gum") { S.g[idx(x, y)] = "O"; ev.push({ t: "stuck", p: a.p, g: S.g.slice() }); }
      if (a.it === "mag") { var to = S.m[0] + (x > S.m[0] ? 1 : -1); S.g[idx(x, y)] = " "; S.g[idx(to, y)] = "m"; ev.push({ t: "pull", from: a.p, to: [to, y], g: S.g.slice() }); }
      if (a.it === "soda") { var sd = x > S.m[0] ? 1 : -1, st = slide(S, x, y, sd), sc = at(S, x, y); S.g[idx(x, y)] = " "; S.g[idx(st[0], y)] = at(S, st[0], y) === "l" ? "c" : sc; ev.push({ t: "spray", c: sc, from: a.p, to: st, g: S.g.slice() }); }
      if (a.it === "hole") { S.g[idx(x, y)] = "w"; ev.push({ t: "hole", p: a.p, g: S.g.slice() }); }
      if (a.it === "rope") { for (var ry = y; open(at(S, x, ry)); ry++) if (at(S, x, ry) !== "X") S.g[idx(x, ry)] = "h"; ev.push({ t: "rope", p: a.p, g: S.g.slice() }); }
      if (a.it === "beans") { ev.push({ t: "boost", from: S.m, to: a.p }); S.m = a.p; pocket(S, ev, [a.p], "m"); }
      if (a.it === "water") { pool(S, x, y, 3).forEach(function (n) { S.g[idx(n[0], n[1])] = "c"; }); ev.push({ t: "splash", p: a.p }, { t: "cool", at: a.p, g: S.g.slice() }); }
    } else return null;

    if (!S.lost) settle(S, ev);
    if (!S.lost && S.wait) { S.wait--; if (!S.wait) { dropGold(S, ev); settle(S, ev); } else ev.push({ t: "rumble", n: S.wait }); }
    if (!S.lost && same(S.m, S.ex)) {
      r = reach(S, S.k, GOAT_CLIMB);
      if (r.has(idx(S.ex[0], S.ex[1]))) {
        p = way(r, S.ex); ev.push({ t: "move", who: "k", path: p, home: true }); S.k = S.ex.slice(); S.won = true;
        ev.push({ t: "win" });
      } else ev.push({ t: "wait" });
    }
    return { S: S, ev: ev };
  }

  var api = {
    W: W, H: H, MAN_CLIMB: MAN_CLIMB, GOAT_CLIMB: GOAT_CLIMB, idx: idx, at: at, open: open, solid: solid, breaks: breaks,
    parse: parse, act: act, reach: reach, bounces: bounces, steps: steps, targets: targets, near: near, mixes: mixes, ordered: ordered,
  };
  if (typeof module !== "undefined") module.exports = api;
  else { root.GI = root.GI || {}; root.GI.rules = api; }
})(this);
