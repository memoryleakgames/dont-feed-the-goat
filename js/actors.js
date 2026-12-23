/* The felt puppets. Each is a sheet of parts (js/parts.js) hung on joints, so every move is made in code.
 * A puppet: { who, x, y, f (1 right, -1 left), do (what it's doing), t0, plump, crispy, ... }; x,y is a board cell.
 * GI.actors.draw(ctx, puppet, now, small): small uses the phone set, with a bigger head. */
(function () {
  "use strict";
  const GI = (window.GI = window.GI || {}), P = GI.PARTS, sheets = {}, burnt = {};
  const S = Math.sin, PI = Math.PI, clamp = (v) => Math.max(0, Math.min(1, v)), ease = (u) => u * u * (3 - 2 * u);
  const SIZE = { man: { big: [.325, 1], small: [.292, 1.42] }, goat: { big: [.335, 1], small: [.322, 1.32] } }; // blocks per felt unit, head size

  function load(size, base) {
    return Promise.all(["man", "goat"].map((w) => {
      const k = w + size;
      if (sheets[k]) return sheets[k].ready;
      const im = new Image(); sheets[k] = im;
      im.src = (base || "art/") + w + "-" + size + ".webp";
      return (im.ready = im.decode().catch(() => {}));
    }));
  }
  function sheet(w, size, crispy) {
    const k = w + size, im = sheets[k];
    if (!im || !im.naturalWidth) return null;
    if (!crispy) return im;
    if (!burnt[k]) { // the same sheet, well done
      const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext("2d");
      g.drawImage(im, 0, 0); g.globalCompositeOperation = "multiply"; g.fillStyle = "#54453f"; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "destination-in"; g.drawImage(im, 0, 0);
      burnt[k] = c;
    }
    return burnt[k];
  }

  // ---------- one pose from what the puppet is doing ----------
  function manPose(a, t, u, still) {
    const p = { head: "idle", torso: a.plump ? 1 : 0, aN: ["low", 0], aF: ["low", 0], lN: 0, lF: 0, hr: 0, hy: 0, lean: 0, sy: 1, dy: 0, item: null };
    const br = still ? 0 : S(t * 2.4);
    p.sy = 1 + br * .008; p.hr = br * .012;
    if (!still && (t + 1.3) % 4.1 < .13) p.head = "blink";
    p.aN[1] = .05 + br * .03; p.aF[1] = -.05 - br * .03;
    if (a.plump) { p.aN[1] = .32 + br * .05; p.aF[1] = -.3 - br * .05; p.sy = 1 + br * .02; }
    switch (a.do) {
      case "idle": if (!a.plump) { p.aN = ["idle", br * .04]; p.aF = ["idle", br * .03]; } break;
      case "walk": { const w = S(t * 13); p.lN = w * .5; p.lF = -w * .5; p.aN[1] = -w * .5; p.aF[1] = w * .5; p.dy = Math.abs(S(t * 13)) * .1; p.lean = .05; p.hr = S(t * 13 + 1) * .04; break; }
      case "fall": p.aN = ["low", 2.4 + S(t * 30) * .3]; p.aF = ["low", -2.4 - S(t * 30) * .3]; p.head = "shock"; p.lN = .3; p.lF = -.3; break;
      case "swing": { const v = u < .55 ? -2.5 * ease(u / .55) : -2.5 + 1.9 * clamp((u - .55) / .16); p.aF = ["low", v]; p.aN = ["low", v * .9]; p.lean = u < .55 ? -.12 * ease(u / .55) : .16; p.item = ["pick", "F", v]; p.head = u < .55 ? "open" : "happy"; break; }
      case "offer": { const v = -1.55 * ease(clamp(u * 3)); p.aF = ["low", v]; p.item = u < .75 ? [a.it, "F", 0] : null; p.head = "happy"; break; }
      case "toss": { const v = u < .4 ? .9 * ease(u / .4) : .9 - 2.8 * ease(clamp((u - .4) / .25)); p.aF = ["low", v]; p.item = u < .55 ? [a.it, "F", 0] : null; p.lean = u < .4 ? -.08 : .1; p.head = "open"; break; }
      case "shake": { const s = u < .55, v = s ? -1.5 + S(t * 42) * .3 : -1.5; p.aF = ["low", v]; p.aN = ["low", v * .8]; p.item = [a.it, "F", s ? S(t * 42) * .3 : 1.5]; p.lean = s ? S(t * 42) * .03 : -.14; p.head = s ? "happy" : "shock"; break; }
      case "duck": p.sy = .82 + S(t * 40) * .008; p.aN = ["low", 2.75]; p.aF = ["low", -2.75]; p.head = "blink"; break;
      case "eat": { const v = -2.0 * ease(clamp(u * 4)); p.aF = ["low", v]; p.item = u < .85 ? ["beans", "F", .5] : null; p.head = u < .2 ? "open" : S(t * 24) > 0 ? "chew" : "open"; p.hr = S(t * 24) * .04; break; }
      case "swell": p.torso = 1; p.head = "shock"; p.sy = 1 + S(u * PI * 5) * .05 * (1 - u); p.aN = ["low", .5]; p.aF = ["low", -.5]; break;
      case "toot": p.torso = u < .3 ? 1 : 0; p.head = "shock"; p.aN = ["low", 2.6 + S(t * 26) * .15]; p.aF = ["low", -2.6 - S(t * 26) * .15]; p.lN = .35; p.lF = -.3; p.sy = u < .3 ? .88 : 1.08; break;
      case "ride": p.head = "shock"; p.aN = ["low", 2.7 + S(t * 34) * .2]; p.aF = ["low", -2.7 - S(t * 34) * .2]; p.lN = .5; p.lF = .2; break;
      case "hang": case "climb": { const w = a.do === "climb" ? S(t * 14) : S(t * 1.6) * .15; p.aN = ["low", 2.75 + w * .25]; p.aF = ["low", -2.75 + w * .25]; p.lN = .25 + w * .3; p.lF = -.1 - w * .3; p.lean = still ? 0 : S(t * 1.6) * .04; p.head = a.do === "climb" ? "strain" : p.head; if (p.head === "strain") p.head = "open"; break; }
      case "pull": p.aF = ["low", -1.45 + S(t * 45) * .03]; p.aN = ["low", -1.2]; p.item = ["mag", "F", 1.5]; p.lean = -.16; p.lN = .2; p.lF = -.2; p.head = "shock"; break;
      case "flat": p.sy = .3 + S(t * 2.4) * .008; p.aN = ["low", 1.2]; p.aF = ["low", -1.2]; p.head = t % 1.6 < .16 ? "blink" : "shock"; break;
      case "crispy": p.head = u < .5 ? "shock" : (t % 1.6 < .16 ? "blink" : "shock"); p.aN[1] = .2; p.aF[1] = -.2; break;
      case "whoa": p.head = "shock"; p.aN = ["idle", .1]; p.aF = ["low", -.4]; p.lean = -.1; break;
      case "win": { const h = Math.abs(S(t * 6)); p.dy = h * .5; p.head = "happy"; p.aN = ["low", 2.6 + S(t * 12) * .25]; p.aF = ["low", -2.6 - S(t * 12) * .25]; p.sy = 1 - .06 * (1 - h); break; }
      default:
    }
    return p;
  }
  function goatPose(a, t, u, still) {
    const p = { head: "idle", horns: "horns", body: Math.min(2, a.plump || 0), bs: 1, tail: 0, hr: 0, hx: 0, hy: 0, l: [0, 0, 0, 0], lean: 0, sy: 1, dy: 0 }; // l: back near, back far, front near, front far
    const br = still ? 0 : S(t * 2.1 + 1);
    p.sy = 1 + br * .008; p.hr = br * .025; p.tail = still ? 0 : S(t * 7) * .12 * (S(t * .9) > 0 ? 1 : .2);
    const cud = !still && t % 9 > 6; // chewing on something, probably nothing
    if (cud) { p.head = "chew"; p.hr += S(t * 9) * .02; }
    if (!still && t % 5.3 < .13) p.head = cud ? "strain" : "blink";
    if (a.plump) { p.bs = 1 + S(t * 5) * .012 * a.plump; if (!still && t % 3.1 < .3) p.bs += .04 * S((t % 3.1) / .3 * PI); }
    switch (a.do) {
      case "walk": { const w = S(t * 15); p.l = [w * .42, -w * .42, -w * .42, w * .42]; p.dy = Math.abs(w) * .09; p.hr = S(t * 15 + .8) * .06; p.tail = w * .2; p.head = "chew"; break; }
      case "fall": p.l = [.5, .3, -.5, -.3]; p.head = "shock"; p.tail = .5; break;
      case "eat": p.head = u < .22 ? "burp" : S(t * 24) > 0 ? "chew" : "idle"; p.hr = u < .22 ? .12 : S(t * 24) * .05; p.hy = u > .8 ? -.05 : 0; p.sy = 1 + (u > .8 ? S((u - .8) * 5 * PI) * .06 : 0); break;
      case "gulp": p.head = "strain"; p.hr = -.25 * S(u * PI); p.bs = 1 + .1 * S(u * PI); break;
      case "swallow": if (u < .45) { p.head = "burp"; p.hr = .1; p.hx = .14 + S(u * 7) * .06; p.lean = .06; p.bs = .96; } else { const v = (u - .45) / .55; p.head = "strain"; p.hr = -.3 * S(v * PI); p.body = 2; p.bs = 1 + .3 * ease(clamp(v * 2)) + S(t * 40) * .015; p.l = [.12, .1, -.12, -.1]; } break;
      case "burp": if (u < .38) { p.head = "strain"; p.hr = -.42 * ease(u / .38); p.bs = 1 + .13 * ease(u / .38); p.lean = -.05; } else { p.head = "burp"; p.hr = .13 + S(t * 60) * .02; p.hx = .12; p.lean = .05; p.bs = .97 + S(t * 50) * .012; p.tail = -.4; } break;
      case "fart": if (u < .34) { p.head = "strain"; p.bs = 1 + .14 * ease(u / .34) + S(t * 60) * .01; p.hr = S(t * 55) * .02; p.sy = 1 - .05 * (u / .34); p.tail = .2; } else { p.head = u < .8 ? "shock" : "blink"; p.tail = -1.1 + S(t * 50) * .22; p.dy = Math.abs(S(t * 30)) * .05; p.bs = .98; p.l = [-.12, -.12, 0, 0]; } break;
      case "pee": p.head = "blink"; p.hr = -.14; p.l[0] = 1.15 * ease(clamp(u * 5)) * ease(clamp((1 - u) * 6)); p.lean = -.03; p.tail = .3 + S(t * 8) * .1; break;
      case "charge": p.horns = "iron"; p.head = "strain"; p.hr = .5 * ease(clamp(u * 2.5)); p.l = [0, 0, S(t * 22) * .5 - .2, 0]; p.lean = -.04; break;
      case "ram": { const w = S(t * 32); p.horns = "iron"; p.head = "strain"; p.hr = .68; p.hx = .1; p.l = [w * .7, -w * .7, -w * .7, w * .7]; p.lean = .07; p.dy = Math.abs(w) * .1; p.tail = -.5; break; }
      case "bonk": p.horns = "iron"; p.head = "shock"; p.hr = -.2 + S(t * 18) * .1 * (1 - u); p.lean = -.05 * (1 - u); break;
      case "swell": p.head = "shock"; p.body = 2; p.bs = 1 + .16 * ease(u) + S(t * 50) * .02; p.l = [.12, .1, -.12, -.1]; p.hr = S(t * 40) * .03; break;
      case "rocket": p.head = "shock"; p.body = 1; p.lean = -1.2; p.l = [.7, .5, -.6, -.4]; p.tail = .6; p.hr = .5; p.bs = 1 + S(t * 60) * .02; break;
      case "blow": p.head = u < .3 ? "strain" : "burp"; p.hr = u < .3 ? -.25 * ease(u / .3) : .05; p.hx = u < .3 ? 0 : .06; p.bs = 1 + (u < .3 ? .1 * u / .3 : .1 * (1 - u)); break;
      case "stick": p.head = "shock"; p.lean = .06; p.bs = 1 + S(t * 60) * .015; p.tail = -1 + S(t * 50) * .2; p.l = [.2, .15, -.15, -.2]; break;
      case "tongue": p.head = "burp"; p.hr = .1 + S(t * 40) * .015; p.hx = .1; p.lean = .05; p.tail = S(t * 30) * .3; break;
      case "jet": p.head = "burp"; p.body = 1; p.hr = .1; p.lean = .1; p.l = [.9, .7, -.9, -.7]; p.tail = -.9 + S(t * 50) * .2; p.bs = 1 + S(t * 60) * .02; p.dy = .25; break;
      case "float": p.head = t % 1.7 < .2 ? "blink" : "shock"; p.body = 2; p.bs = 1.3 + S(t * 5) * .03; p.l = [.35 + S(t * 4) * .15, .2, -.3 - S(t * 4) * .15, -.2]; p.lean = S(t * 3) * .08; p.tail = S(t * 9) * .2; p.dy = .15; break;
      case "flat": p.sy = .3 + S(t * 2.1) * .008; p.head = t % 1.8 < .16 ? "blink" : "shock"; p.l = [.5, .4, -.5, -.4]; break;
      case "crispy": p.head = "shock"; p.hr = S(t * 3) * .04; break;
      case "win": { const h = Math.abs(S(t * 6 + 1)); p.dy = h * .4; p.head = h > .5 ? "idle" : "blink"; p.l = [h * .3, h * .3, -h * .3, -h * .3]; p.tail = S(t * 20) * .4; break; }
      default:
    }
    return p;
  }

  // ---------- drawing ----------
  function draw(c, a, t, small, still) {
    const size = small ? "lo" : "hi", im = sheet(a.who, size, a.crispy);
    if (!im) return;
    const D = P[a.who], F = D[size], J = D.piv, [K, HS] = SIZE[a.who][small ? "small" : "big"], u = a.dur ? clamp((t - a.t0) / a.dur) : 1;
    const p = (a.who === "man" ? manPose : goatPose)(a, t, u, still);
    const part = (n, piv, rot, sc, dx = 0, dy = 0, sx = sc) => {
      const f = F[n], j = J[piv];
      c.save(); c.translate(j[0] + dx, -j[1] - dy); if (rot) c.rotate(rot); if (sc !== 1 || sx !== 1) c.scale(sx, sc);
      c.drawImage(im, f[0], f[1], f[2], f[3], f[4] - j[0], j[1] - f[5], f[2] / f[6], f[3] / f[6]);
      c.restore();
    };
    c.save();
    c.translate(a.x + .5 + (a.ox || 0), a.y + 1.02 + (a.oy || 0));
    if (!a.air && a.do !== "hang" && a.do !== "climb") { c.fillStyle = "#00000050"; c.beginPath(); c.ellipse(0, -.01, a.who === "man" ? .3 : .42, .05, 0, 0, PI * 2); c.fill(); }
    const z = a.sc ?? 1; // on its way through a goat
    if (z !== 1) c.translate(0, -.5 * (1 - z));
    c.scale(K * a.f * z, K * p.sy * z);
    c.translate(a.who === "goat" ? -.5 : -.05, -p.dy);
    if (p.lean) { const cx = a.who === "goat" ? .3 : 0, cy = a.do === "rocket" ? -1.4 : 0; c.translate(cx, cy); c.rotate(p.lean); c.translate(-cx, -cy); }
    if (a.who === "man") {
      const far = () => part("armF_" + p.aF[0], "armF", p.aF[1], 1), near = () => part("armN_" + p.aN[0], "armN", p.aN[1], 1);
      const hand = () => { if (!p.item) return; const j = J.armF, h = J.handF, r = p.aF[1], x = h[0] - j[0], y = -(h[1] - j[1]), I = GI.iconImg(p.item[0]); c.save(); c.translate(j[0] + x * Math.cos(r) - y * S(r), -j[1] + x * S(r) + y * Math.cos(r)); c.rotate(p.item[0] === "pick" ? r + 1.4 : p.item[2]); if (I.complete) { const z = p.item[0] === "pick" ? 1.9 : 1.25; p.item[0] === "pick" ? c.drawImage(I, -z * .3, -z * .74, z, z * 1.04) : c.drawImage(I, -z / 2, -z * .62, z, z * 1.04); } c.restore(); };
      const over = p.aF[0] === "idle" || Math.abs(p.aF[1]) > 1.2;
      if (!over) { hand(); far(); }
      part("legF", "legF", p.lF, 1); part("legN", "legN", p.lN, 1);
      part("torso" + p.torso, "root", 0, 1);
      if (over && Math.abs(p.aF[1]) > 2.3) far();
      part("head_" + p.head, "head", p.hr, HS, 0, p.hy);
      if (over && Math.abs(p.aF[1]) <= 2.3) { hand(); far(); }
      near();
    } else {
      part("legBf", "legBf", p.l[1], 1); part("legFf", "legFf", p.l[3], 1);
      part("tail", "tail", p.tail, 1, -(p.bs - 1) * .9);
      part("legBn", "legBn", p.l[0], 1); part("legFn", "legFn", p.l[2], 1);
      part("body" + p.body, "belly", 0, p.bs);
      const hx = p.hx + (HS - 1) * .1, hy = p.hy + (p.bs - 1) * .5;
      part(p.horns, "head", p.hr, HS, hx, hy); part("head_" + p.head, "head", p.hr, HS, hx, hy);
    }
    c.restore();
  }
  // where a joint is on the board right now, for things that come out of it
  function spot(a, joint, small) {
    const j = P[a.who].piv[joint], K = SIZE[a.who][small ? "small" : "big"][0];
    return [a.x + .5 + (a.ox || 0) + (j[0] - (a.who === "goat" ? .5 : .05)) * K * a.f, a.y + 1 + (a.oy || 0) - j[1] * K];
  }
  GI.actors = { load, draw, spot };
})();
