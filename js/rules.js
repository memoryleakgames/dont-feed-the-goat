/* Goat Included: the rules. No drawing and no sound in here, so tools/solve.js can play every level by itself.
 *
 * Board cells: ' ' open, 'd' dirt, 'r' rock, '#' the mine wall (never breaks), 'l' lava, 'c' cooled lava,
 * 'g' goat gas, 'X' the way out. Boards are 10 wide and 7 tall, counting the outer wall.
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
  function open(c) { return c === " " || c === "g" || c === "X"; }
  function breaks(c) { return c === "d" || c === "r" || c === "c"; }
  function solid(c) { return breaks(c) || c === "#"; }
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
      g: g, m: m, k: k, ex: ex, f: L.face || 1, inv: Object.assign({ pick: 0, dyn: 0, beans: 0, water: 0 }, L.items),
      belly: [], full: false, // full: you ate the beans and are ready to toot
      au: au, wait: 0, got: false, // the nugget: where it is, turns left inside the goat, in your pocket
      won: false, lost: null,
    };
  }
  function clone(S) {
    var o = Object.assign({}, S);
    o.g = S.g.slice(); o.inv = Object.assign({}, S.inv); o.belly = S.belly.slice();
    return o;
  }

  // ---------- walking ----------
  function land(S, x, y) { // where something that steps off at x,y comes to rest; null when that's lava
    for (;;) {
      var b = at(S, x, y + 1);
      if (at(S, x, y) === "l" || b === "l") return null;
      if (solid(b)) return [x, y];
      y++;
    }
  }
  function steps(S, p, climb) {
    var out = [], x = p[0], y = p[1];
    [-1, 1].forEach(function (d) {
      var nx = x + d, c = at(S, nx, y);
      if (open(c)) { var q = land(S, nx, y); if (q) out.push(q); return; }
      if (c === "l") return;
      for (var h = 1; h <= climb; h++) {
        if (!open(at(S, x, y - h))) break;
        if (open(at(S, nx, y - h))) { out.push([nx, y - h]); break; }
        if (at(S, nx, y - h) === "l") break;
      }
    });
    return out;
  }
  function reach(S, p, climb) { // every cell that can be walked to, with the way there
    var prev = new Map([[idx(p[0], p[1]), null]]), q = [p];
    while (q.length) {
      var c = q.shift();
      steps(S, c, climb).forEach(function (n) {
        var i = idx(n[0], n[1]);
        if (!prev.has(i)) { prev.set(i, c); q.push(n); }
      });
    }
    return prev;
  }
  function way(prev, to) { var o = [], c = to; while (c) { o.unshift(c); c = prev.get(idx(c[0], c[1])); } return o; }

  // ---------- the goat's belly ----------
  function mixes(b) { return b.indexOf("beans") >= 0 && b.indexOf("dyn") >= 0; }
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
        while (open(at(S, p[0], y + 1))) y++;
        if (at(S, p[0], y + 1) === "l") {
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
    hit.forEach(function (i) { if (breaks(S.g[i])) S.g[i] = " "; });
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
    for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) {
      if ((!a && !b) || !inb(x + a, y + b)) continue;
      var c = at(S, x + a, y + b);
      if (it === "pick" ? c === "d" : it === "dyn" ? c !== "#" && c !== "l" && c !== "X" : c === "l") o.push([x + a, y + b]);
    }
    return o;
  }

  // ---------- what comes out of the goat ----------
  function goatDo(S, it, ev) {
    var x = S.k[0], y = S.k[1], f = S.f, i, c;
    if (it === "rocket") {
      var ride = near(S), ny = y, cells = [], from = S.k, mf = S.m;
      while (ny > 0 && at(S, x, ny - 1) !== "#" && at(S, x, ny - 1) !== "l") { ny--; cells.push([x, ny]); }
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
    if (it === "pick") {
      var p = [[x, y]], cx = x, seq = [];
      for (;;) {
        c = at(S, cx + f, y);
        if (c === "#" || c === "l") break;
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
      if (mixes(b)) goatDo(S, "rocket", ev);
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
    parse: parse, act: act, reach: reach, steps: steps, targets: targets, near: near, mixes: mixes, ordered: ordered,
  };
  if (typeof module !== "undefined") module.exports = api;
  else { root.GI = root.GI || {}; root.GI.rules = api; }
})(this);
