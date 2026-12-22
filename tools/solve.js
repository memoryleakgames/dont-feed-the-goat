/* Plays every level by itself: node tools/solve.js [level number] [--all]
 * Proves each level can be finished, with and without the gold, and lists the different ways to do it. */
"use strict";
const R = require("../js/rules.js"), LV = require("../js/levels.js");
const key = (S) => S.g.join("") + S.m + "|" + S.k + "|" + S.f + "|" + Object.values(S.inv) + "|" + S.belly + S.full + "|" + S.au + S.wait + S.got;
function acts(S) {
  const o = [];
  for (const i of R.reach(S, S.m, R.MAN_CLIMB).keys()) o.push({ t: "walk", p: [i % R.W, (i / R.W) | 0] });
  o.push({ t: "call" }, { t: "turn" }, { t: "go" }, { t: "eat" }, { t: "swap" });
  for (const p of R.targets(S, "beans")) o.push({ t: "use", it: "beans", p });
  for (const it in S.inv) if (S.inv[it]) {
    o.push({ t: "feed", it });
    if (it !== "beans") for (const p of R.targets(S, it)) o.push({ t: "use", it, p });
  }
  return o;
}
function solve(L, opt = {}) {
  const cap = opt.cap || 400000, start = R.parse(L), nodes = [{ S: start, plan: "" }], id = new Map([[key(start), 0]]);
  if (opt.noGold) start.au = null;
  const plans = new Map(); let first = null, gold = null, crispy = 0;
  for (let n = 0; n < nodes.length && nodes.length < cap; n++) {
    const N = nodes[n]; if (N.S.won) continue;
    for (const a of acts(N.S)) {
      const r = R.act(N.S, a); if (!r) continue;
      if (r.S.lost) { crispy++; continue; }
      const k = key(r.S); if (id.has(k)) continue;
      const j = nodes.length; id.set(k, j);
      const tag = a.t === "feed" ? " goat:" + a.it : a.t === "use" ? " me:" + a.it : a.t === "go" ? " GO" : "";
      nodes.push({ S: r.S, from: n, a, plan: N.plan + tag });
      if (r.S.won) {
        if (first === null) first = j;
        if (r.S.got && gold === null) gold = j;
        const p = nodes[j].plan.trim(), o = plans.get(p) || { any: false, gold: false };
        o.any = true; o.gold = o.gold || r.S.got; plans.set(p, o);
      }
    }
  }
  const moves = (j) => { const o = []; while (nodes[j].a) { o.unshift(nodes[j].a); j = nodes[j].from; } return o; };
  return { states: nodes.length, full: nodes.length < cap, win: first !== null, moves: first === null ? null : moves(first), gold: gold === null ? null : moves(gold), plans, crispy };
}
module.exports = { solve, acts };
const show = (m) => m.map((a) => a.t + (a.it ? ":" + a.it : "") + (a.p ? "@" + a.p : "")).join(" > ");
if (require.main === module) {
  const only = +process.argv[2]; let bad = 0;
  LV.forEach((L, i) => {
    if (only && only !== i + 1) return;
    const r = solve(L);
    if (!r.win || !r.gold) bad++;
    console.log(`${i + 1}. ${L.name}: ${r.win ? "can be finished" : "CANNOT BE FINISHED"}, gold ${r.gold ? "yes" : "NO"} | ${r.states} states${r.full ? "" : " (stopped early)"}, ${r.crispy} ways to get crispy`);
    if (r.moves) console.log("   quickest:", show(r.moves));
    if (r.gold) console.log("   with gold:", show(r.gold));
    const P = [...r.plans]; P.slice(0, process.argv.includes("--all") ? 99 : 8).forEach(([p, o]) => console.log("     " + (o.gold ? "* " : "  ") + (p || "(just walk)")));
    if (P.length > 8) console.log("     ... " + P.length + " plans in all");
  });
  process.exit(bad ? 1 : 0);
}
