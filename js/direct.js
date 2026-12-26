/* direct.js : the film. Shots, the lens, what Joel, the gull and the launch do, and the order in which one picture is drawn.
   u = chapter + fraction. A chapter begins under cover (a container passes the lens); inside a chapter there are plain cuts between composed shots. In a shot the lens only slides.
   Scroll chooses the moment; the clock plays the acting. */
(function () {
'use strict';
var H = window.HB, T = window.THREE; if (!T || !H.model || !H.Keeper) return;
var K = H.K, U = H.U, QY = K.QY, TX = K.TX, TZ = K.TZ, sat = H.sat, lerp = H.lerp, smooth = H.smooth, fract = H.fract, hash = H.hash, win = H.win, PI = Math.PI, sin = Math.sin, V3 = T.Vector3, F = H.fleet;
var DECK = QY + 0.13;                                                        // the jetty's planks
/* ---------- Joel's walk: where Joel is along the quay at every u ---------- */
function track(a, x) { var i = 0; while (i < a.length - 2 && x > a[i + 1][0]) i++; var p = a[i], q = a[i + 1]; return lerp(p[1], q[1], sat((x - p[0]) / (q[0] - p[0]))); }
var WALK0 = [[0.5, -177], [1.0, -160]], WALK1 = [[1.0, -147], [1.26, -136.5], [1.44, -125.5], [1.62, -121], [1.70, -112], [2.0, -101]];
function walkX(u) { return u < 1 ? track(WALK0, u) : track(WALK1, u); }
var jx = 0, jv = 0; H.jx = function () { return jx; }; H.walkAt = walkX;
function pace(u, dt, snap) { var to = walkX(u); to = (Math.round(to / 0.68 - 0.5) + 0.5) * 0.68; if (snap || !(dt > 0)) { jx = to; jv = 0; return; } var g = to - jx, w = Math.min(2.7, Math.sqrt(2 * 3.2 * Math.abs(g))) * (g < 0 ? -1 : 1), a = 5 * dt; jv += Math.max(-a, Math.min(a, w - jv)); if (Math.abs(g) < 0.012 && Math.abs(jv) < 0.3) { jx = to; jv = 0; } else jx += jv * dt; }

/* ---------- shots. Each end of a shot: [x, y, z of what we look at, bearing, height angle, distance, lens, where it sits on the picture x, y (-1..1)]
   w = wide window, t = tall phone. on = the point moves with Joel. foc = what is sharp when it isn't the point itself. r = reach of the shadow, dof = how soft the rest is ---------- */
var SHOTS = [
  { id: 'dawn', dofT: 0.25, a: 0, b: 0.5, r: 24, dof: 0.38, w: [[-186.3, 3.7, 16.1, -71, 5, 18.5, 31, -0.60, -0.16], [-186.3, 3.7, 16.1, -69, 6, 15.6, 31, -0.60, -0.16]], t: [[-186.3, 3.7, 16.1, -75, 6, 13.4, 38, -0.46, 0.12], [-186.3, 3.7, 16.1, -74, 7, 12.2, 38, -0.46, 0.12]] },
  { id: 'walk', a: 0.5, b: 1, r: 20, dof: 0.9, on: 1, w: [[0, 3.6, -1.6, 62, 8, 14, 30, 0.34, -0.05], [0, 3.6, -1.6, 48, 6, 12.5, 30, 0.34, -0.05]], t: [[0, 3.6, -1.6, 74, 7, 12.6, 40, 0.10, -0.16], [0, 3.9, -1.6, 62, 5, 10.2, 40, 0.10, -0.20]] },
  { id: 'yard', a: 1, b: 1.62, r: 21, dof: 0.8, on: 1, w: [[0, 3.9, -1.6, 24, 7, 13.5, 32, 0.30, -0.06], [0, 3.9, -1.6, 8, 8, 14.5, 32, 0.30, -0.06]], t: [[0, 3.9, -1.6, 22, 9, 14, 40, 0.08, 0.10], [0, 3.9, -1.6, 6, 10, 14.5, 40, 0.08, 0.10]] },
  { id: 'rack', a: 1.62, b: 2, r: 34, dof: 0.6, w: [[-94, 9, -6, 30, 6, 36, 32, 0.22, 0.05], [-90, 9, -6, 20, 5, 34, 32, 0.22, 0.05]], t: [[-93, 12, -7, 30, 3, 44, 44, 0, 0.12], [-91, 12, -7, 20, 3, 42, 44, 0, 0.12]] },
  { id: 'ledger', a: 2, b: 2.54, r: 20, dof: 0.7, w: [[-35.0, 9.0, -12.4, -24, -2, 17.0, 42, -0.24, -0.04], [-34.4, 9.0, -12.4, -14, -1, 16.2, 42, -0.24, -0.04]], t: [[-37.0, 8.0, -12.4, -20, -1, 13.6, 50, -0.12, 0.22], [-36.8, 8.0, -12.4, -10, 0, 13.0, 50, -0.12, 0.22]] },
  { id: 'lamp', a: 2.54, b: 3, r: 70, dof: 0.35, w: [[-52, 34, -18, 34, -7, 66, 34, 0.32, 0.22], [-52, 34, -18, 24, -9, 60, 34, 0.32, 0.22]], t: [[-52, 34, -18, 32, -7, 74, 44, 0, 0.36], [-52, 34, -18, 22, -9, 68, 44, 0, 0.36]] },
  { id: 'roof', a: 3, b: 3.5, r: 20, dof: 0.9, w: [[-26.4, 16.9, 10.6, 26, 7, 16.4, 31, 0.34, -0.06], [-26.4, 16.9, 10.6, 36, 9, 15.6, 31, 0.34, -0.06]], t: [[-26.4, 16.7, 10.6, 24, 8, 15.4, 40, 0.0, 0.20], [-26.4, 16.7, 10.6, 34, 10, 14.8, 40, 0.0, 0.20]] },
  { id: 'herons', a: 3.5, b: 4, r: 80, dof: 0.3, w: [[36, 19, 2, 330, 4, 96, 34, 0.0, 0.04], [44, 19, 2, 342, 6, 92, 34, 0.0, 0.04]], t: [[16, 20, 2, 325, 5, 92, 48, 0.0, 0.20], [28, 20, 2, 338, 7, 90, 48, 0.0, 0.20]] },
  { id: 'helm', a: 4, b: 4.46, r: 16, dof: 0.9, on: 2, w: [[0, 3.6, 0, 144, 5, 15, 32, 0.30, -0.08], [0, 3.6, 0, 158, 7, 14.5, 32, 0.30, -0.08]], t: [[0, 3.7, 0, 146, 8, 15.5, 42, 0.05, 0.12], [0, 3.7, 0, 160, 10, 15, 42, 0.05, 0.12]] },
  { id: 'gap', a: 4.46, b: 5, r: 80, dof: 0.35, w: [[40, 4, 84, 348, 14, 74, 34, 0.08, -0.05], [41, 4, 66, 354, 17, 76, 34, 0.08, -0.05]], t: [[40, 6, 84, 352, 17, 100, 46, 0, 0.16], [41, 6, 66, 357, 20, 104, 46, 0, 0.16]] },
  { id: 'gallery', a: 5, b: 5.56, r: 12, dof: 0.9, w: [[-50.6, 42.0, -13.8, 66, 3, 10.4, 32, 0.28, -0.08], [-50.6, 42.0, -13.8, 50, 4, 9.8, 32, 0.28, -0.08]], t: [[-50.7, 42.1, -13.8, 64, 4, 11.0, 42, 0.18, 0.18], [-50.9, 42.8, -13.7, 47, 3, 8.4, 42, 0.18, 0.26]] },
  { id: 'glass', a: 5.56, b: 6, r: 70, dof: 0.4, w: [[40, 9, 10, 318, 7, 60, 33, 0.06, -0.10], [40, 9, 10, 326, 6, 54, 33, 0.06, -0.10]], t: [[27, 10, 10, 318, 8, 72, 46, 0, 0.16], [27, 10, 10, 326, 8, 66, 46, 0, 0.16]] },
  { id: 'axe', a: 6, b: 6.36, r: 16, dof: 0.7, w: [[57.5, 3.9, -1.7, 94, 4, 10.6, 34, -0.26, -0.06], [57.5, 3.9, -1.7, 84, 5, 9.8, 34, -0.26, -0.06]], t: [[57.7, 3.9, -1.7, 94, 6, 11.4, 44, -0.05, 0.12], [57.7, 3.9, -1.7, 86, 7, 10.6, 44, -0.05, 0.12]] },
  { id: 'wave', a: 6.36, b: 7, r: 60, dof: 0.25, w: [[57.1, 3.6, -2.05, 184, 4, 13.5, 40, -0.42, -0.50], [57.1, 3.6, -2.05, 176, 5, 14.5, 40, -0.42, -0.50]], t: [[57.1, 3.6, -2.05, 184, 5, 15, 52, -0.42, -0.66], [57.1, 3.6, -2.05, 176, 5, 16, 52, -0.42, 0.08]] },
  { id: 'lever', a: 7, b: 7.26, r: 16, dof: 0.6, w: [[-20.8, 4.0, -7.0, 66, 5, 11.2, 33, 0.30, -0.08], [-20.8, 4.0, -7.0, 72, 6, 10.6, 33, 0.30, -0.08]], t: [[-20.8, 4.0, -7.0, 104, 8, 12.4, 42, 0.05, 0.18], [-20.8, 4.0, -7.0, 98, 8, 11.8, 42, 0.05, 0.18]] },
  { id: 'bay', a: 7.26, b: 8, r: 100, dof: 0.35, w: [[34, 4, 24, 318, 17, 100, 34, 0.0, 0.0], [62, 4, 20, 326, 15, 96, 34, 0.0, 0.0]], t: [[29, 8, 18, 322, 19, 94, 46, 0, 0.20], [36, 8, 18, 328, 18, 90, 46, 0, 0.20]] },
  { id: 'chair', on: 3, a: 8, b: 8.5, r: 13, dof: 0.8, w: [[75.7, 8.6, 15.4, 46, 2, 14, 31, -0.30, -0.02], [75.7, 8.6, 15.4, 58, 3, 13.2, 31, -0.30, -0.02]], t: [[75.7, 8.4, 15.4, 46, 3, 13.0, 40, -0.04, 0.18], [75.7, 8.4, 15.4, 58, 4, 12.4, 40, -0.04, 0.18]] },
  { id: 'livery', a: 8.5, b: 9, r: 80, dof: 0.35, w: [[96, 8, 10, 330, 7, 62, 34, 0.10, -0.05], [108, 8, 10, 336, 8, 62, 34, 0.10, -0.05]], t: [[80, 9, 10, 329, 9, 66, 46, 0, 0.16], [83, 9, 10, 335, 9, 66, 46, 0, 0.16]] },
  { id: 'evening', a: 9, b: 10, r: 22, dof: 0.9, w: [[187.0, 4.8, -1.0, 80, 5, 14, 32, 0.34, -0.10], [187.0, 4.8, -1.0, 66, 6, 12.6, 32, 0.34, -0.10]], t: [[187.2, 5.0, -0.8, 72, 8, 11.4, 42, 0.06, 0.20], [187.3, 5.7, -0.8, 50, 6, 7.2, 42, 0.06, 0.42]] },
  { id: 'harbour', a: 10, b: 10.32, r: 100, dof: 0.3, w: [[-52, 20, -10, 14, 6, 112, 34, -0.10, 0.10], [-52, 20, -10, 6, 7, 108, 34, -0.10, 0.10]], t: [[-52, 24, -10, 14, 3, 84, 44, 0, 0.06], [-52, 24, -10, 6, 4, 80, 44, 0, 0.06]] },
  { id: 'lantern', dofT: 0.2, a: 10.32, b: 11, r: 24, dof: 0.38, w: [[-186.3, 3.7, 16.1, -69, 5, 17.5, 32, -0.60, -0.16], [-186.3, 3.7, 16.1, -71, 5, 16, 32, -0.60, -0.16]], t: [[-186.3, 3.7, 16.1, -74, 6, 13, 38, -0.46, 0.18], [-186.3, 3.7, 16.1, -75, 6, 12.4, 38, -0.46, 0.18]] }
];
H.SHOTS = SHOTS; H.shotAt = function (u) { for (var i = SHOTS.length - 1; i > 0; i--) if (u >= SHOTS[i].a) return i; return 0; };
var live = false, CAM = H.CAM = { p: new V3(), s: new V3(), f: 32, d: 10, yaw: 0, pitch: 0, dir: new V3(), right: new V3() }, k9 = new Float32Array(9);
/* put the lens so that the point sits where the shot wants it, with a level horizon */
H.lensAt = function (u, i, tall, asp, px, py, t) {
  var S = SHOTS[i], q = tall ? S.t : S.w, x = sat((u - S.a) / (S.b - S.a)), e = lerp(x, x * x * (3 - 2 * x), 0.5), j, C = CAM; for (j = 0; j < 9; j++) k9[j] = lerp(q[0][j], q[1][j], e);
  C.s.set(k9[0], k9[1], k9[2]); if (S.on === 1) C.s.x += jx; else if (S.on === 2) { C.s.x += 40; C.s.z += F.launchZ(u); } else if (S.on === 3) C.s.x += 6.45 * (smooth(8.04, 8.52, live ? uw : u) - 1);          // with the chair, which keeps its own pace when the page is flung
  var ref = tall ? 0.46 : 1.6, wide = asp < ref ? Math.pow(ref / asp, 0.6) : 1, near = k9[5] < 30 ? 1 : 0.35, az = (k9[3] + px * 2.4 * near) * PI / 180, el = (k9[4] - py * 1.2 * near) * PI / 180, d = k9[5] * wide, f = k9[6]; C.f = f; C.d = d; C.tall = tall;
  C.p.set(C.s.x + sin(az) * Math.cos(el) * d, C.s.y + sin(el) * d, C.s.z + Math.cos(az) * Math.cos(el) * d); if (C.p.y < 1.9 && C.p.z > 0) C.p.y = 1.9;
  if (S.dy) C.p.y += S.dy;
  var dx = C.s.x - C.p.x, dy = C.s.y - C.p.y, dz = C.s.z - C.p.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz), th = Math.tan(f * PI / 360), rx = k9[7] * th * Math.min(asp, tall ? 0.6 : 1.9), ry = k9[8] * th, n = 1 / Math.sqrt(rx * rx + ry * ry + 1); dx /= l; dy /= l; dz /= l; rx *= n; ry *= n; var rz = -n;
  var A = Math.sqrt(ry * ry + rz * rz), p = Math.asin(Math.max(-1, Math.min(1, dy / A))) - Math.atan2(ry, -rz), vz = ry * sin(p) + rz * Math.cos(p), yw = Math.atan2(dx, dz) - Math.atan2(rx, vz); C.pitch = p; C.yaw = yw; return S;
};

/* moor the barge with the big word where the opening and the closing shot can read it whole */
var moored = '', V9 = new V3();
function moor(i, tall, asp) { var key = i + (tall ? 't' : 'w') + asp.toFixed(3); if (moored === key) return; moored = key; var S = SHOTS[i], C = CAM; if (S.id !== 'dawn' && S.id !== 'lantern') return; H.lensAt((S.a + S.b) / 2, i, tall, asp, 0, 0, 0);
  var D = tall ? 66 : 116, cx = tall ? 0.405 : 0.37, half = tall ? 0.535 : 0.50, th = Math.tan(C.f * PI / 360) * asp, W = S.id === 'dawn' ? 61 : 76.7, a = C.yaw - Math.atan(cx * th); H.barge.x = C.p.x - sin(a) * D; H.barge.z = C.p.z - Math.cos(a) * D; H.barge.yaw = a + (tall ? 0.10 : 0.16); H.barge.s = Math.min(1.05, half * th * D / (W / 2)); }

/* ---------- things that turn on and off by the clock: 0..1 over so many seconds. A new shot, or a still, starts settled ---------- */
var SW = {}, settle = true, DT = 0, held = false, back = false, still0 = false, uw = 0; function sw(name, on, secs) { var s = SW[name] || (SW[name] = { k: on ? 1 : 0 }), d = DT / (secs || 0.35); if (settle) s.k = on && (still0 || back) ? 1 : 0; else if (held) d = 0; else s.k = on ? Math.min(1, s.k + d) : Math.max(0, s.k - d); return s.k * s.k * (3 - 2 * s.k); }
/* ---------- who is on stage ---------- */
var J = H.joel = new H.Keeper(), gull = H.gull = new H.Gull(), A9 = H.ACT, mix = H.mix, _v = new V3(), _w = new V3(), boat = H.boat, chair = H.chair, wind = [0, 0], gait = 0, lastX = null, speed = 0;
H.focus = new V3(); H.hail = -9; var shakeT = -9, landT = -9, wavT = 0, fired = {}, lastU = 0;
if (gull.bang) gull.bang.visible = false;
/* fires once when the story passes a line forwards; armed again well before it */
function once(name, line, u, fn) { if (lastU < line && u >= line && u - lastU < 0.3 && !fired[name]) { fired[name] = 1; fn(); } if (u < line - 0.1) fired[name] = 0; }
function strides(x, dt) { if (settle || lastX === null) { speed = 0; gait = 0; } else if (dt > 0) { var v = Math.abs(x - lastX) / dt; speed += (v - speed) * Math.min(1, dt * 8); gait += (sat(speed / 0.9) - gait) * Math.min(1, dt * 7); } lastX = x; return gait; }
H.ropeT = -1; var AXE = { a: 0, hold: function (J) { J.hold('axe', 0, 0.35 * sat(1 - Math.abs(AXE.a + 0.75)), 0, AXE.a); } }, MUG = { a: 0, hold: function (J) { J.hold('mug', 0, 0, 0.3, MUG.a); } }, BOARD = { k: 0, hold: function (J) { J.hold('board', 1, 0, lerp(0.20, 0.12, BOARD.k), lerp(-0.70, -0.45, BOARD.k)); } };
function legs(p, a) { p.x = a.x; p.y = a.y; p.z = a.z; p.ht = a.ht; p.hs = a.hs; p.tl = a.tl; p.tr = a.tr; for (var i = 0; i < 3; i++) { p.FL[i] = a.FL[i]; p.FR[i] = a.FR[i]; } }
/* from stance a to stance b: the left foot goes, then the right. Call it only on a pose that mix made */
function stepTo(p, a, b, f, h) { var l = smooth(0, 0.5, f), r = smooth(0.5, 1, f), i; for (i = 0; i < 3; i++) { p.FL[i] = lerp(a.FL[i], b.FL[i], l); p.FR[i] = lerp(a.FR[i], b.FR[i], r); } p.FL[1] += h * sin(PI * l); p.FR[1] += h * sin(PI * r); p.tl = lerp(a.tl, b.tl, l); p.tr = lerp(a.tr, b.tr, r); }
var G = { x: 0, y: 0, z: 0, yaw: 0, fly: 0, cry: 0 }; function gullAt(x, y, z, yaw, fly, cry) { G.x = x; G.y = y; G.z = z; G.yaw = yaw; G.fly = fly || 0; G.cry = cry || 0; }
/* a soft card of light beside the lens, in the shots where the day leaves the face dark: r, g, b, strength, how far to the left */
var FILL = { gallery: [1.0, 0.96, 0.88, 1.6, 1.8], axe: [0.96, 0.97, 0.94, 5.8, 2.2], lever: [1.0, 0.95, 0.84, 5.0, 1.5], evening: [1.0, 0.88, 0.70, 6.0, 2.6], roof: [1.0, 0.97, 0.92, 2.2, 1.6], dawn: [1.0, 0.94, 0.84, 2.0, 2.2], helm: [1.0, 0.95, 0.88, 3.4, 1.6], lantern: [0.85, 0.94, 1.0, 1.1, 2.4], wave: [0.8, 0.94, 1.0, 2.6, 2] };
var LP = U.uLampP.value, LC = U.uLampC.value;
H.stage = function (u, si, t, dt, mx, my, A, storm, still) {
  var cry = 0, id = SHOTS[si].id, x = 0, y = QY, z = 0, yaw = 0, p = null, act = null, act2 = null, f, g, i, S, on = true; DT = dt; J.drop(); boat.visible = false; chair.visible = false; wind[0] = 0.05 + sin(t * 0.9) * 0.03; wind[1] = 0.04; LP[0].w = LP[1].w = LP[2].w = 0;
  var hail = !still && t - H.hail < 2.4 && t >= H.hail, wv = 0;
  if (id === 'dawn') {
    x = -186.3; z = 16.1; y = DECK; yaw = -2.62; f = fract(t * 0.075 + 0.35); g = still ? 0 : win(0.70, 0.76, 0.86, 0.92, f) * (1 - sw('hush', hail, 0.35)); p = mix(A9.mug(t), A9.sip(t), g); act = MUG; MUG.a = lerp(0.03, 0.75, g); wv = sw('hail', hail, 0.3);
    if (wv > 0) { p.L[0] = lerp(p.L[0], 0.16, wv); p.L[1] = lerp(p.L[1], 1.04, wv); p.L[2] = lerp(p.L[2], -0.74 - sin(t * 8) * 0.12, wv); p.pl[1] = lerp(p.pl[1], -0.7, wv); p.smile = lerp(p.smile, 0.9, wv); p.open = 0.1 * wv; if (wv > 0.5) p.gL = 'open'; }
    gullAt(-184.15, QY + 1.42, 9.4, 2.2 + sin(t * 0.3) * 0.2); wv = 0;
  } else if (id === 'walk') {
    x = jx; z = -1.6; g = strides(x, dt); p = mix(A9.mug(t), H.walk(x / 1.36, 1, { R: [0.30, 0.37, 0.13], pr: [-0.6, -0.9, 0.55] }), g); act = A9.mug; yaw = lerp(-0.35, 0, g); f = (u - 0.5) / 0.5; gullAt(x + 6 + sin(t * 0.7) * 1.5, 7.4 + sin(t * 1.3) * 0.4, -5 - f * 3, 0.1, 1);
  } else if (id === 'yard') {
    x = jx; z = -1.6; g = strides(x, dt); var call = sw('call', uw > 1.455 && uw < 1.585, 0.4); p = mix(A9.read(t), A9.boardwalk(x / 1.36), g); act = BOARD; BOARD.k = g; yaw = lerp(-0.62, 0, g); if (call > 0) { S = p; p = mix(p, A9.call(t), call); if (p !== S) legs(p, S); yaw = lerp(yaw, -0.45, call * (1 - g)); p.hy = lerp(p.hy, 0.30 - 0.38 * g, call); BOARD.k = Math.max(g, call); }
    gullAt(-133.6, QY + 5.02, -2.4, 1.2 + sin(t * 0.4) * 0.3);
  } else if (id === 'rack') { on = false; gullAt(-80, 24 + sin(t * 0.8), 6, 0.3, 1); }
  else if (id === 'ledger' || id === 'lamp') { x = -38.4; y = 5.42; z = -11.95; yaw = -1.12; p = A9.pole(t); act = A9.pole; gullAt(-26.5, 21.36, -12.8, -1.9 + sin(t * 0.7) * 0.3); }
  else if (id === 'roof' || id === 'herons') {
    S = F.ships[0]; _v.set(-16.4, 13.105, 0.4).applyMatrix4(S.m); x = _v.x; y = _v.y; z = _v.z; yaw = id === 'roof' ? -0.62 : 0.05; p = A9.conduct(t); act = A9.conduct; wind[0] = 0.12; _w.set(-15.2, 13.1, 3.1).applyMatrix4(S.m); gullAt(_w.x, _w.y, _w.z, -0.4);
  } else if (id === 'helm' || id === 'gap') {
    var bz = F.launchZ(u), bx = 40 + sin(bz * 0.05) * 1.2, by = H.waveH(bx, bz, t, A) * 0.7, tw = sin(t * 0.8) * 0.5; boat.visible = true; boat.position.set(bx, by, bz); boat.rotation.set(sin(t * 1.3) * 0.05, PI / 2, sin(t * 1.7) * 0.045 + 0.04, 'YXZ'); boat.scale.setScalar(1.12); boat.updateMatrix(); boat.userData.wheel.rotation.z = tw;
    _v.set(-0.05, 1.36, 0).applyMatrix4(boat.matrix); x = _v.x; y = _v.y; z = _v.z; yaw = PI / 2; p = A9.wheel(t, tw); act = A9.wheel; wind[0] = 0.02; wind[1] = 0.30 + sin(t * 2.1) * 0.05;
    for (i = 0; i < 6; i++) { f = fract(t * 0.85 + i / 6); _w.set(4.3 - f * 2.1, 0, (i % 2 ? 1 : -1) * (0.75 + f * 1.15)).applyMatrix4(boat.matrix); H.splash(_w.x, H.waveH(_w.x, _w.z, t, A) - 0.06, _w.z, f, 0.62, 5, i + Math.floor(t * 0.85 + i / 6) * 7, 0.95, (i % 2 ? 1 : -1) * 0.12); }
    _w.copy(boat.userData.perch).applyMatrix4(boat.matrix); gullAt(_w.x, _w.y, _w.z, PI / 2 + PI + 0.3); H.seaU.uHull.value[5].set(bx, bz, PI / 2, 0.24);
  } else if (id === 'gallery' || id === 'glass') {
    x = TX + 1.41; z = TZ + 4.30; y = QY + 38.05; f = sw('gull', u > 5.10, 1.7); g = sw('radio', u > 5.30 && SW.gull.k === 1, 1.0); if (SW.gull.k < 1) landT = t; cry = still ? 0 : win(0.05, 0.15, 0.8, 1.0, t - landT); yaw = lerp(-0.9, -1.60, g); p = A9.radio(t); if (g < 1) { var hip = mix(A9.rail(t), p, sat(g / 0.42)); hip.R[0] = lerp(hip.R[0], -0.02, smooth(0, 0.42, g)); hip.R[1] = lerp(hip.R[1], -0.10, smooth(0, 0.42, g)); hip.R[2] = lerp(hip.R[2], 0.36, smooth(0, 0.42, g)); hip.hp += 0.22 * smooth(0, 0.3, g); p = g < 0.42 ? hip : mix(hip, A9.radio(t), smooth(0.42, 1, g)); } if (g > 0.42) act = A9.radio; if (g > 0 && g < 1) stepTo(p, A9.rail(t), A9.radio(t), g, 0.08);
    wind[0] = 0.10 + storm * 0.24; wind[1] = 0.06 + storm * 0.2 + sin(t * 5) * 0.08 * storm; gullAt(lerp(TX - 22, TX - 0.15, f), lerp(60, QY + 39.52, f), lerp(TZ + 34, TZ + 5.23, f), lerp(1.1, 0.3, f), 1 - smooth(0.94, 1, f), cry); on = id === 'gallery';
  } else if (id === 'axe') {
    x = 57.1; z = -2.05; yaw = -0.62; f = sw('up', u > 6.05, 0.42); g = sw('chop', u > 6.17 && SW.up.k === 1, 0.15); p = mix(mix(A9.brace(t, 1), A9.axeup(t), f), A9.axedown(t), g * g); act = AXE; AXE.a = lerp(lerp(-0.75, 1.15, f), -1.72, g * g); if (SW.chop.k === 1 && H.ropeT < 0) { H.ropeT = t; if (!still) shakeT = t - 0.35; } if (SW.chop.k < 0.5) H.ropeT = -1; if (!still) { var wu = smooth(6.11, 6.17, u) * SW.up.k * (1 - g), rc = H.ropeT > 0 ? t - H.ropeT : 9; p.lean -= 0.07 * wu; p.hp -= 0.05 * wu; AXE.a += 0.16 * wu; if (rc < 1.2) { rc = Math.exp(-5.5 * rc) * sin(17 * rc); p.lean -= 0.13 * rc; p.y += 0.035 * rc; p.hp += 0.10 * rc; AXE.a += 0.16 * rc; } } wind[0] = -0.18 - sin(t * 3.1) * 0.1; wind[1] = -0.34 - sin(t * 4.3) * 0.12; gullAt(45.5, QY + 1.06, -0.9, -1.2);
  } else if (id === 'wave') {
    x = 57.1; z = -2.05; yaw = -1.35; f = sw('shield', u > 6.48 && !(SW.fall && SW.fall.k > 0.85), 0.35); p = mix(A9.brace(t, 0.8), A9.shield(t), f); act = f > 0.5 ? null : A9.brace; wind[0] = -0.18 - sin(t * 3.1) * 0.1; wind[1] = -0.34 - sin(t * 4.3) * 0.12; gullAt(55.6, QY, -3.4, -1.3);
  } else if (id === 'lever' || id === 'bay') {
    x = -20.92; z = -7.02; yaw = 0.93; f = sw('pull', u > 7.07, 0.45); g = sw('phew', u > 7.15 && SW.pull.k === 1, 0.9); S = mix(A9.leverup(t), A9.leverdown(t), f); if (f > 0 && f < 1) stepTo(S, A9.leverup(t), A9.leverdown(t), f, 0.05); p = mix(S, A9.phew(t), g); if (g > 0 && g < 1) stepTo(p, S, A9.phew(t), g, 0.10); H.lever.userData.arm.rotation.z = lerp(0.18, 1.02, f); wind[0] = -0.12; wind[1] = -0.08; gullAt(-22.6, QY, -5.2, -0.4); on = id === 'lever';
  } else if (id === 'chair' || id === 'livery') {
    S = F.ships[2]; f = smooth(8.04, 8.52, uw); var sg = sin(t * 0.9) * 0.10, lx = -20.8 + f * 6.45; _v.set(lx + sg * 0.5, 6.15, 5.05).applyMatrix4(S.m); yaw = PI / 2 - 0.35; x = _v.x; z = _v.z; y = _v.y - H.SIT; p = A9.swing(t); act = A9.swing;
    chair.visible = true; chair.position.copy(_v); chair.rotation.set(0, yaw, 0); _w.set(lx, 13.0, 4.2).applyMatrix4(S.m); _v.y += F.chairTop; H.ropeSeg(_v, _w, 0.08); _w.set(-14.6, 10.62, 3.8).applyMatrix4(S.m); gullAt(_w.x, _w.y, _w.z, -1.5);
  } else if (id === 'evening') {
    x = 187.55; y = QY + K.BH - H.SIT; z = -0.70; yaw = -PI / 2 + 0.25; p = A9.sit(t); act = A9.sit; f = sw('look', !still && fract(t / 13) > 0.72, 0.7); p.hp = lerp(p.hp, -0.06, f); p.hy = lerp(p.hy, 0.55, f); p.lid = lerp(p.lid, 0.46, f); p.ly = lerp(p.ly, 0, f); p.smile += 0.3 * f; gullAt(186.9, QY + K.BH, -2.1, -1.2); wind[0] = 0.07;
  } else {
    x = -186.3; z = 16.1; y = DECK; yaw = -2.62; if (settle || held || u < 10.38) wavT = t + 0.3; f = sw('wave', t > wavT && (fract((t - wavT) / 9) < 0.42 || hail), 0.35); if (still) f = 1; p = mix(A9.lantern(t), A9.wave(t), f); act = A9.lantern; gullAt(-184.15, QY + 1.42, 9.4, 2.4); on = id === 'lantern';
  }
  J.root.visible = on; H.focus.set(x, y + 2.1, z); lastX = x;
  f = FILL[id]; if (on && f) { _v.copy(CAM.p).sub(H.focus).normalize(); LP[1].set(x + _v.x * 3.4 - CAM.right.x * f[4], y + 3.6, z + _v.z * 3.4 - CAM.right.z * f[4], 8.5); LC[1].setRGB(f[0] * f[3], f[1] * f[3], f[2] * f[3]); if (id === 'evening') { LP[2].set(x - _v.x * 2.6 - CAM.right.x * 1.6, y + 4.4, z - _v.z * 2.6 - CAM.right.z * 1.6, 7); LC[2].setRGB(5.2, 4.0, 2.4); } }
  if (on && p) {
    if (!still) { p.hy += mx * 0.22; p.hp += my * 0.08; p.lx += mx * 0.6; }
    J.set(p, x, y, z, yaw, t, settle || still ? 99 : dt, wind); if (act && act.hold) act.hold(J, t); if (act2 && !act && act2.hold) J.hold('board', 1, 0, 0.20, -0.70); U.uFoot.value.set(x, y + 0.02, z, 0.55); if (id === 'chair') U.uFoot.value.y = -99;
    if (id === 'dawn' || id === 'walk') for (i = 0; i < 4; i++) { f = fract(t * 0.35 + i / 4); _v.copy(J.arm[0].at).applyMatrix4(J.root.matrixWorld); H.puff(_v.x + 0.10 + f * 0.30 + sin(t + i * 2) * 0.04 * f, _v.y + 0.16 + f * 0.30, _v.z + f * 0.22, 0.035 + 0.05 * f, 0.17 * sin(f * 3.14)); }
    if (id === 'lantern') { _v.copy(J.arm[1].at).applyMatrix4(J.root.matrixWorld); LP[0].set(_v.x, _v.y - 0.45, _v.z, 11); f = 1 + 0.06 * sin(t * 9) + 0.04 * sin(t * 23); LC[0].setRGB(3.0 * f, 1.85 * f, 0.85 * f); }
  } else U.uFoot.value.y = -99;
  gull.set(G.x, G.y, G.z, G.yaw, t, G.fly, G.cry, H.camera.position); if (gull.bang) gull.bang.visible = false;
  if (storm > 0.7) for (i = 0; i < 4; i++) { var Pn = 2.6 + hash(i) * 1.4, pa = t / Pn + hash(i * 3), a = Math.min(1, fract(pa) * Pn / 1.7), n = Math.floor(pa); H.splash(44 + hash(n * 7.7 + i) * 36, 1.2, 0.9, a, 2.8 + 2.4 * hash(n + i), 20, n * 5 + i, 0.55, -0.1); }
  if (id === 'wave') { sw('fall', u > 6.60, 2.6); f = SW.fall.k; f = f * (1.35 - 0.35 * f); } else f = 0; H.setGreat(u > 6.15 && u < 7 ? smooth(6.18, 6.42, u) * (1 + sin(t * 1.4) * 0.02) : 0, smooth(6.24, 6.50, u), f, lerp(84, 45, smooth(6.2, 6.62, u)));
  if (!still) once('hit', 6.60, u, function () { shakeT = t; }); lastU = u;
};

/* ---------- the box that passes the lens between chapters ---------- */
var over = { uExp: { value: 1 }, uShK: { value: 0 }, uFogD: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uFocus: { value: new V3(6, 0, 0) }, uFoot: { value: new T.Vector4(0, -99, 0, 0.5) }, uBeam: { value: new T.Vector4(1, 0, 0, 0) }, uSun: { value: new V3() }, uKey: { value: new T.Color() }, uSky: { value: new T.Color() }, uGnd: { value: new T.Color() }, uHor: { value: new T.Color() }, uTintP: { value: new T.Color() } };
var pm = H.mat({ FRAG_HEAD: 'uniform vec3 uTintP;', FRAG_BODY: 'if (min(vCol.r, min(vCol.g, vCol.b)) > max(vCol.r, max(vCol.g, vCol.b)) * 0.80) alb = vec3(dot(alb, vec3(0.3, 0.59, 0.11))) * uTintP;' }, over, { transparent: true, blending: T.NoBlending }), passer = new T.Mesh(H.model.container, pm); passer.renderOrder = 900; passer.frustumCulled = false; passer.visible = false; passer.matrixAutoUpdate = false; H.scene.add(passer);
passer.onBeforeRender = function (r) { r.state.buffers.depth.setMask(true); r.clearDepth(); };
var hour = H.sign('h0', 1, 0, 0, K.BW / 2 + 0.03, 0, passer), hm = H.ATLAS.clone(); H.mats.push(hm); (function () { var k, a = H.ATLAS.uniforms; hm.uniforms = {}; for (k in a) hm.uniforms[k] = over[k] || a[k]; })(); hour.material = hm; hour.renderOrder = 901;
var KEY9 = new T.Color(), PC = [0x35505E, 0x4A6E66, 0x3C6470, 0x7E8F8C, 0x2F4F5C, 0x6E4A40], pq = new T.Quaternion(), pe = new T.Euler(0, 0, 0, 'YXZ'), ps = new V3(), pp = new V3(), pq2 = new T.Quaternion();
/* s: -1 off to the right, 0 the whole picture covered, 1 off to the left. n = the chapter it brings */
H.passBox = function (s, n, asp, more) {
  var was = passer.visible; passer.visible = Math.abs(s) < 0.999; if (!passer.visible) return; var ek = was && !still0 ? 1 - Math.exp(-DT * 7) : 1; var c = H.camera, D = 7, hh = D * Math.tan(c.fov * PI / 360) * 1.16, hw = hh * asp, k = Math.max(hh * 2 * (1 + 2 * (more || 0)) / K.BH, hw * 2 / K.BL) * 1.04, tr = hw + K.BL * k / 2 + 0.4;
  pe.set(0.02 * s, 0.10 * s, -0.035 * s); pq2.setFromEuler(pe); pq.copy(c.quaternion).multiply(pq2); pp.set(-s * tr, Math.abs(s) * hh * 0.10, -D - K.BW * k / 2).applyQuaternion(c.quaternion).add(c.position); passer.matrix.compose(pp, pq, ps.set(k, k, k)); passer.matrixWorldNeedsUpdate = true;
  over.uSun.value.set(-0.45, 0.62, 0.64).normalize().applyQuaternion(c.quaternion); KEY9.copy(U.uKey.value).multiplyScalar(0.9); over.uKey.value.lerp(KEY9, ek); over.uSky.value.lerp(U.uSky.value, ek); over.uGnd.value.lerp(U.uGnd.value, ek); over.uHor.value.lerp(U.uHor.value, ek); over.uExp.value += (U.uExp.value - over.uExp.value) * ek; over.uTintP.value.set(PC[n % 6]); var q = over.uTintP.value; q.setRGB(Math.pow(q.r, 2.2) * 2.6, Math.pow(q.g, 2.2) * 2.6, Math.pow(q.b, 2.2) * 2.6);
  if (hour.userData.n !== n || hour.userData.k !== asp) { hour.userData.n = n; hour.userData.k = asp; H.reword(hour, 'h' + n, Math.min(1.15, hw * 1.5 / k / H.wordAsp('h' + n))); }
};

/* ---------- one picture. o: tall, asp, still, px, py (pointer), n (n = shot, or left out), pass (-1..1), next (chapter on the box), beam (function: where the lamp points) ---------- */
var PACE = { yard: 0.09, rack: 0.05, roof: 0.06, herons: 0.08, lever: 0.10, bay: 0.10 };
var foc = new V3(), qC = new T.Quaternion(), eC = new T.Euler(0, 0, 0, 'YXZ'), shot = -1, baked = '', lastSc = -1;
H.draw = function (R, u, t, dt, o) {
  var i = H.shotNow = o.n === undefined ? H.shotAt(u) : o.n, S = SHOTS[i], storm = H.stormAt(u), A, c = H.camera, C = CAM; back = i < shot; settle = i !== shot || !!o.still || still0; still0 = !!o.still; shot = i; held = o.pass !== undefined && Math.abs(o.pass) < 0.55; var gp = u - uw; if (settle) uw = u; else { var cap = PACE[S.id] || 0.16; uw += Math.max(-cap, Math.min(cap, gp * 2.2)) * dt; } if (Math.abs(u - uw) < 1e-4) uw = u; H.uw = uw; pace(u, dt, settle); U.uTime.value = t; if (dt > 0) U.uStT.value += storm * dt;
  H.light(u, storm); A = H.seaU.uAmp.value; if (settle) H.mirrorNow = true;
  moor(i, o.tall, o.asp); live = true; H.lensAt(u, i, o.tall, o.asp, o.px || 0, o.py || 0, t); live = false; var near = C.d < 30, sk = storm * (near ? 0.035 : 0.10), a = t - shakeT, hit = a >= 0 && a < 0.7 ? (1 - a / 0.7) * (1 - a / 0.7) * 0.28 : 0;
  eC.set(C.pitch, C.yaw, 0); if (!o.still) { eC.x += sin(t * 0.43) * 0.0010 + (sin(t * 5.3) * sk + sin(t * 27) * hit) * 0.012; eC.y += sin(t * 0.31 + 1) * 0.0014 + (sin(t * 4.1 + 2) * sk + sin(t * 31) * hit) * 0.012; eC.z = sin(t * 0.9) * storm * 0.006; } c.quaternion.setFromEuler(eC); c.position.copy(C.p);
  if (c.fov !== C.f || c.near !== 1) { c.fov = C.f; c.near = 1; c.far = 1400; c.updateProjectionMatrix(); } c.updateMatrixWorld(); C.dir.set(0, 0, -1).applyQuaternion(c.quaternion); C.right.set(1, 0, 0).applyQuaternion(c.quaternion);
  H.uLens = u; var n = H.updateFleet(uw, t, dt, A, storm, !!o.still); H.stage(u, i, t, dt, o.px || 0, o.py || 0, A, storm, !!o.still); H.fleetEnd(); H.weather(u, t, storm, C.dir, C.right, c);
  var spin = o.spin === undefined ? t * 0.42 : o.spin, N = U.uNight.value, bk = N * 0.34 + storm * 0.25; H.beam.rotation.y = spin; H.beam.material.uniforms.uO.value = Math.min(0.4, bk); H.beam.visible = bk > 0.02 && S.id !== 'gallery'; U.uBeam.value.set(Math.cos(spin), -sin(spin), sat(N * 1.2 + storm - 0.3) * (near ? 0.35 : 1), 0);
  H.port.update(u, t); if (o.pass !== undefined) H.passBox(o.pass, o.next, o.asp, o.more); else passer.visible = false;
  foc.copy(C.s); if (S.r > 40) foc.addScaledVector(C.dir, S.r * 0.15); 
  if (H.sky) H.sky.position.copy(c.position); H.scene.matrixWorldAutoUpdate = false; H.scene.updateMatrixWorld();          // everything stands: once for all the passes, not once in each
  H.shadowPass(R, foc, S.r); U.uFocus.value.set(C.d, H.q.post ? ((o.tall && S.dofT) || S.dof) * 0.17 : 0, 0);
  H.reflectPass(R); H.shot(R); return n;
};
H.resetClock = function () { shakeT = -9; shot = -1; };
})();
