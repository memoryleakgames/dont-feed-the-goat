/* Lava, animated in code. The churn comes from a small WebGL shader; without WebGL the same shapes are drawn in 2D.
 * GI.lava.draw(ctx, g, t, k): g is the board, t seconds, k pixels per block. Draw it inside the cave clip. */
(function () {
  "use strict";
  const GI = (window.GI = window.GI || {}), R = GI.rules, hs = GI.mine.hs, TAU = Math.PI * 2;
  const FS = `#extension GL_OES_standard_derivatives : enable
precision highp float;uniform vec4 B;uniform vec2 R;uniform float t;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float F(vec2 p){return n(p)*.6+n(p*2.03+7.)*.28+n(p*4.1+3.)*.12;}
vec3 c(float r,float g,float b){return vec3(r,g,b)/255.;}
void main(){vec2 p=B.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*B.zw;
 vec2 q0=p*vec2(1.5,2.1)+vec2(t*.05,t*.17);vec2 w=vec2(F(q0+vec2(0.,t*.05)),F(q0*1.1+vec2(5.2,1.3-t*.06)));vec2 w2=vec2(F(q0+w*2.2+vec2(1.7,9.2)),F(q0+w*2.2+vec2(8.3,2.8)));
 float f=F(q0+w2*1.9)+(w2.x-.5)*.35-.05;float fw=max(fwidth(f),.0001);
 #define S(e) smoothstep(e-fw,e+fw,f)
 vec3 col=mix(c(168.,26.,44.),c(222.,50.,30.),S(.36));col=mix(col,c(250.,104.,24.),S(.45));col=mix(col,c(255.,170.,40.),S(.54));col=mix(col,c(255.,232.,130.),S(.625));
 gl_FragColor=vec4(col,1.);}`;
  let gl, cv, U = {}, tried = false;
  function init() {
    tried = true;
    try {
      cv = document.createElement("canvas");
      gl = cv.getContext("webgl", { alpha: false, preserveDrawingBuffer: true });
      if (!gl || !gl.getExtension("OES_standard_derivatives")) { gl = null; return; }
      const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}")); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(p); gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      ["B", "R", "t"].forEach((k) => (U[k] = gl.getUniformLocation(p, k)));
      cv.addEventListener("webglcontextlost", () => { gl = null; });
    } catch (e) { gl = null; }
  }
  const wave = (x, t) => .1 + .035 * Math.sin(x * 4 + t * 1.1) + .02 * Math.sin(x * 9 - t * 1.7);
  function draw(c, g, t, k) {
    const at = (x, y) => (x < 0 || y < 0 || x >= R.W || y >= R.H ? "#" : g[R.idx(x, y)]), cells = [];
    let x0 = 99, y0 = 99, x1 = 0, y1 = 0;
    g.forEach((v, i) => { if (v === "l") { const x = i % R.W, y = (i / R.W) | 0; cells.push([x, y]); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); } });
    if (!cells.length) return;
    if (!tried) init();
    const top = cells.filter(([x, y]) => at(x, y - 1) !== "l"), pad = .15;
    c.save(); c.beginPath();
    for (const [x, y] of cells) { // a wavy top where it meets air, and a little overlap everywhere else
      const surf = at(x, y - 1) !== "l";
      c.moveTo(x - pad, y + 1 + pad);
      if (surf) for (let i = 0; i <= 8; i++) c.lineTo(x - (i ? 0 : .02) + i / 8 * 1.02, y + wave(x + i / 8, t)); else { c.lineTo(x - pad, y - pad); c.lineTo(x + 1 + pad, y - pad); }
      c.lineTo(x + 1 + pad, y + 1 + pad); c.closePath();
    }
    c.clip();
    const bx = x0 - pad, by = y0 - pad, bw = x1 - x0 + 2 * pad, bh = y1 - y0 + 2 * pad;
    if (gl) {
      const q = Math.min(k, 110), w = Math.min(1400, Math.round(bw * q)), h = Math.min(900, Math.round(bh * q));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform4f(U.B, bx, by, bw, bh); gl.uniform2f(U.R, w, h); gl.uniform1f(U.t, t + 20); gl.drawArrays(gl.TRIANGLES, 0, 3);
      c.drawImage(cv, bx, by, bw, bh);
    } else { // plain 2D: slow blobs in the same five colors
      c.fillStyle = "#de321e"; c.fillRect(bx, by, bw, bh);
      ["#fa6818", "#ffaa28", "#ffe882"].forEach((col, j) => { c.fillStyle = col; for (let i = 0; i < 9 * bw; i++) { const u = bx + hs(i, j) * bw + Math.sin(t * .5 + i) * .15, v = by + ((hs(i, j, 2) - t * (.05 + .02 * j)) % 1 + 1) % 1 * bh, r = (.24 - j * .065) * (.7 + .3 * Math.sin(t * .9 + i * 2)); c.beginPath(); c.ellipse(u, v, r * 1.6, r, 0, 0, TAU); c.fill(); } });
    }
    c.restore();
    c.lineCap = "round";
    for (const [x, y] of top) {
      c.strokeStyle = "#ffe882"; c.lineWidth = .06; c.beginPath();
      for (let i = 0; i <= 8; i++) c.lineTo(x + i / 8, y + wave(x + i / 8, t) + .02);
      c.stroke();
      for (let i = 0; i < 2; i++) { // bubbles that swell and pop
        const q = t * (.25 + .1 * hs(x, i)) + hs(x, y, i), p = q % 1, id = Math.floor(q), bx2 = x + .15 + .7 * hs(id, x, i), r = (.05 + .06 * hs(id, i)) * Math.min(1, p * 2) * (p > .92 ? 1.3 : 1);
        if (p < .96) { c.fillStyle = "#ff9622"; c.beginPath(); c.arc(bx2, y + wave(bx2, t) + .02 - r * .35, r, 0, TAU); c.fill(); c.strokeStyle = "#ffe278"; c.lineWidth = .02; c.stroke(); c.fillStyle = "#fffad7"; c.beginPath(); c.arc(bx2 - r * .35, y + wave(bx2, t) - r * .7, r * .25, 0, TAU); c.fill(); }
      }
      for (let i = 0; i < 3; i++) { // sparks
        const q = t * (.22 + hs(i, x) * .16) + hs(i, 3, x), p = q % 1, id = Math.floor(q), u = x + hs(i, id, x) + Math.sin(p * 5 + i) * .09, r = .032 * (1 - p);
        c.fillStyle = p < .4 ? "#ffe27a" : "#ff9a2e"; c.beginPath(); c.arc(u, y + .05 - p * (.7 + hs(i, 4) * .8), r, 0, TAU); c.fill();
      }
    }
    // glow on the cave
    const cx = (x0 + x1) / 2, rad = Math.max(1.6, bw * .75), glow = c.createRadialGradient(cx, y0, .1, cx, y0, rad);
    glow.addColorStop(0, `rgba(255,120,30,${.36 + .06 * Math.sin(t * 1.9) + .03 * Math.sin(t * 4.3)})`); glow.addColorStop(1, "rgba(255,90,20,0)");
    c.save(); c.globalCompositeOperation = "screen"; c.fillStyle = glow; c.fillRect(cx - rad, y0 - rad, rad * 2, rad * 2); c.restore();
  }
  GI.lava = { draw, plain: () => { tried = true; gl = null; } };
})();
