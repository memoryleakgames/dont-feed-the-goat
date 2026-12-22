/* Item and button icons, drawn as SVG. GI.icon(name) -> markup; GI.iconImg(name) -> an Image for the canvas. */
(function () {
// iOS 15 Safari has no roundRect. One radius for every corner is all this game needs.
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
"use strict";
const K='#2b1a30',SP=`stroke="${K}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`,ns=`fill="none" stroke-linecap="round" stroke-linejoin="round"`;
const ICON={
pick:`<g transform="rotate(42 50 50)"><path d="M45 20h11l2 72q-7 6-14 0z" fill="#c27a3e" ${SP}/><path d="M46.5 32l-1 58q3 3 5 3V32z" fill="#e6a35c"/><path d="M53 46v14M52 68v12" ${ns} stroke="#8e5128" stroke-width="2"/><path d="M4 45Q16 14 41 10h18q25 4 37 35Q78 29 60 31H40Q22 29 4 45z" fill="#9db4c6" ${SP}/><path d="M12 35Q24 17 42 14h17q14 3 24 14Q70 21 58 21H42Q24 23 12 35z" fill="#e9f3f8"/><path d="M41 8h18v26H41z" fill="#5f7488" ${SP}/><path d="M45 12h5v18h-5z" fill="#8fa6b8"/><circle cx="54" cy="21" r="2.6" fill="${K}"/></g>`,
dyn:`<path d="M52 30Q50 14 62 15T78 12" ${ns} stroke="${K}" stroke-width="7"/><path d="M52 30Q50 14 62 15T78 12" ${ns} stroke="#e8d3a2" stroke-width="3"/><path d="M82 0l3 8 8-3-4 8 8 4-9 2 2 9-7-6-6 6 1-9-9-2 8-4-3-8 7 4z" fill="#ffd43b" ${SP} stroke-width="3"/><circle cx="82" cy="14" r="4" fill="#fff"/><g ${SP}><path d="M12 34h24v56H12z" fill="#d8322f"/><path d="M64 34h24v56H64z" fill="#b8242b"/><path d="M36 28h28v65H36z" fill="#ef4a3c"/></g><path d="M16 38h6v48h-6zM41 32h7v57h-7z" fill="#ff8d78"/><path d="M78 38h7v50h-7zM56 32h5v58h-5zM29 38h5v48h-5z" fill="#8f1a26"/><g ${SP}><ellipse cx="24" cy="34" rx="12" ry="5" fill="#f7dfb0"/><ellipse cx="76" cy="34" rx="12" ry="5" fill="#e3c48d"/><ellipse cx="50" cy="29" rx="14" ry="6" fill="#ffeec8"/><path d="M9 52q41 12 82 0v17q-41 12-82 0z" fill="#3b2f52"/></g><path d="M12 56q38 11 76 0" ${ns} stroke="#7d6aa3" stroke-width="3"/><path d="M43 57h14l-2 6h5l-13 13 3-9h-7z" fill="#ffd43b"/>`,
beans:`<path d="M66 20q10-18 23-10 6 5-2 13L77 31z" fill="#c9d6de" ${SP}/><path d="M72 21q8-11 14-6" ${ns} stroke="#fff" stroke-width="3"/><path d="M18 28v54q32 18 64 0V28z" fill="#c3d0d9" ${SP}/><path d="M18 38q32 16 64 0v36q-32 17-64 0z" fill="#e8622c" ${SP}/><path d="M22 44q5 3 10 4v33q-5-1-10-4z" fill="#ff9a56"/><path d="M71 47l8-3v32l-8 4z" fill="#b8411d"/><ellipse cx="50" cy="28" rx="32" ry="12" fill="#eef4f7" ${SP}/><ellipse cx="50" cy="29" rx="26" ry="8.5" fill="#8a2d14"/><g fill="#c8552a" ${SP} stroke-width="3"><path d="M29 25q2-9 11-7t8 9q-3 5-8 2-4 4-11-4z"/><path d="M50 24q6-9 14-4t3 11q-6 3-8-2-7 2-9-5z"/><path d="M41 31q5-6 12-3t2 8q-8 3-14-5z" fill="#df7440"/></g><path d="M33 22q3-2 6 0M55 22q4-3 7 0" ${ns} stroke="#ffc09a" stroke-width="2.6"/><ellipse cx="51" cy="63" rx="19" ry="14" fill="#ffe7b3" ${SP} stroke-width="3"/><path d="M38 60q2-9 12-6t14 4q4 9-4 11-6 1-8-3-9 3-14-6z" fill="#b5451f" ${SP} stroke-width="3"/><path d="M43 58q3-2 6 0" ${ns} stroke="#ffb48c" stroke-width="3"/>`,
water:`<path d="M14 42Q12 4 50 4t36 38" ${ns} stroke="${K}" stroke-width="9"/><path d="M14 42Q12 4 50 4t36 38" ${ns} stroke="#b9c8d2" stroke-width="4"/><path d="M39 3h22v8H39z" fill="#c27a3e" ${SP} stroke-width="3"/><path d="M11 40l10 49q29 14 58 0l10-49z" fill="#8ea6b7" ${SP}/><path d="M17 50l7 36q5 3 10 4l-5-37z" fill="#d6e4ec"/><path d="M75 52l9-3-8 38-8 4z" fill="#5f788c"/><path d="M15 58q35 16 70 0l-2 9q-33 14-66 0z" fill="#64808f" ${SP} stroke-width="3"/><ellipse cx="50" cy="41" rx="39" ry="14" fill="#dbe7ee" ${SP}/><ellipse cx="50" cy="42" rx="32" ry="10" fill="#1f8fe0"/><path d="M19 41q8-5 15-1t15-1 16 1 16 0q-2-8-31-8t-31 9z" fill="#5cc6ff"/><path d="M29 39q6-3 11 0M56 38q7-3 12 0" ${ns} stroke="#fff" stroke-width="3"/><path d="M71 12q9 11 5 16t-10 0q-3-5 5-16z" fill="#5cc6ff" ${SP} stroke-width="3"/><path d="M31 17q6 8 3 11t-7 0q-2-3 4-11z" fill="#5cc6ff" ${SP} stroke-width="3"/>`,
call:`<g transform="translate(-12 -8) scale(1.24)"><path d="M26 66Q28 22 50 22t24 44l8 10H18z" fill="#ffc933" ${SP} stroke-width="5"/><path d="M34 62q2-28 14-32" ${ns} stroke="#fff2b0" stroke-width="6"/><circle cx="50" cy="83" r="9" fill="#e09a1f" ${SP} stroke-width="5"/><path d="M42 20q0-10 8-10t8 10" ${ns} stroke="${K}" stroke-width="6"/><path d="M10 40q-6-12 4-24M90 40q6-12-4-24" ${ns} stroke="${K}" stroke-width="6"/></g>`,
turn:`<path d="M20 58a31 31 0 0 1 56-20" ${ns} stroke="${K}" stroke-width="11"/><path d="M84 18v28H56z" fill="${K}"/><path d="M80 56a31 31 0 0 1-50 18" ${ns} stroke="${K}" stroke-width="11"/><path d="M16 92V64h28z" fill="${K}"/>`,
undo:`<path d="M34 40h28q22 0 22 20T62 80H40" ${ns} stroke="${K}" stroke-width="12"/><path d="M40 16v48L10 40z" fill="${K}"/>`,
redo:`<path d="M78 50A28 28 0 1 1 66 27" ${ns} stroke="${K}" stroke-width="12"/><path d="M58 6l30 20-28 20z" fill="${K}"/>`,
menu:`<path d="M20 28h60M20 50h60M20 72h60" ${ns} stroke="${K}" stroke-width="12"/>`,
sound:`<path d="M14 38h18l24-20v64L32 62H14z" fill="${K}"/><path d="M68 34q12 16 0 32M80 22q22 28 0 56" ${ns} stroke="${K}" stroke-width="9"/>`,
mute:`<path d="M14 38h18l24-20v64L32 62H14z" fill="${K}"/><path d="M68 38l24 24M92 38L68 62" ${ns} stroke="${K}" stroke-width="9"/>`,
gold:`<path d="M10 60l14-34 28-14 30 12 10 32-20 26H30z" fill="#ffc021" ${SP}/><path d="M10 60l14-34 24 22z" fill="#ffe06a"/><path d="M24 26l28-14-4 36z" fill="#fff3b4"/><path d="M82 24l10 32-44-8z" fill="#e08a12"/><path d="M92 56L72 82 48 48z" fill="#c9720d"/>`,
check:`<path d="M16 52l24 24 44-52" ${ns} stroke="${K}" stroke-width="14"/>`,
skip:`<path d="M14 20l34 30-34 30zM50 20l34 30-34 30z" fill="${K}"/><path d="M88 20v60" ${ns} stroke="${K}" stroke-width="10"/>`,
rip:`<path d="M50 4l10 20 20-12-5 23 23 3-18 16 14 18-24 0-3 24-17-17-19 14 0-23-25-3 17-16-15-18 24-1 2-23z" fill="#ffd43b" ${SP}/><path d="M50 26l6 13 13-6-4 14 12 4-12 8 5 13-14-3-6 12-6-13-14 4 5-13-11-8 13-4-3-13 12 5z" fill="#fff6d0"/>`};
// A second stroke-width on a shape replaces the shared one. Images are parsed as XML, which refuses doubles.
for (const k in ICON) ICON[k] = ICON[k].replace(/stroke-width="4"( stroke-linejoin="round" stroke-linecap="round" stroke-width=)/g, "$1").replace(/  +/g, " ");
const icon = (k) => `<svg viewBox="-3 -6 106 110" aria-hidden="true">${ICON[k]}</svg>`;
const imgs = {};
window.GI = window.GI || {};
GI.icon = icon;
GI.iconImg = (k) => {
  if (!imgs[k]) {
    imgs[k] = new Image();
    imgs[k].src = "data:image/svg+xml," + encodeURIComponent(icon(k).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg" width="212" height="220"'));
  }
  return imgs[k];
};
})();
