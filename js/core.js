/* THE HARBOUR MASTER. core.js : maths, geometry builder, the painted-model material, the key light's shadow, the film finish. */
(function () {
'use strict';
var T = window.THREE, H = window.HB = {};
/* ---------- small maths ---------- */
H.sat = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
H.lerp = function (a, b, f) { return a + (b - a) * f; };
H.smooth = function (a, b, x) { var f = H.sat((x - a) / (b - a)); return f * f * (3 - 2 * f); };
H.ease = function (f) { f = H.sat(f); return f * f * (3 - 2 * f); };
H.ease5 = function (f) { f = H.sat(f); return f * f * f * (f * (f * 6 - 15) + 10); };
H.out = function (f) { f = 1 - H.sat(f); return 1 - f * f * f; };
H.back = function (f) { f = H.sat(f) - 1; return 1 + 2.7 * f * f * f + 1.7 * f * f; };
H.hash = function (n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
H.fract = function (x) { return x - Math.floor(x); };
H.win = function (a, b, c, d, x) { return H.smooth(a, b, x) * (1 - H.smooth(c, d, x)); };
H.rng = function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
if (!T) return; T.ColorManagement.enabled = false;
/* ---------- constants of the place ---------- */
var K = H.K = { QY: 2, CZ: -4, BL: 4.6, BH: 2.1, BW: 2.1, DECK: 4.0, SHIPZ: 10.2, BERTH: [-10, 40, 90, 140], CONV: 2.3, YARDX: -150, RACKZ: -10.4, TX: -52, TZ: -18, LAMPY: 41.7, GAPX: 40, BWZ: 97 };
var C = H.C = {
  ink: 0x14232E, paper: 0xEFE4CC, red: 0xC8432B, must: 0xE0A526, teal: 0x2F7F86, cream: 0xF3EBD7,
  orange: 0xDE7B3A, navy: 0x24465A, green: 0x3F6B4F, conc: 0xD2C9B0, conc2: 0xB4AB94, struct: 0x1D3640,
  rock: 0x8C8672, rock2: 0x6F6A5B, olive: 0x8E9C6C, hill: 0x5A7A66, hill2: 0x46665A, rust: 0x9A4A2C, glass: 0xF6D27A,
  wood: 0xA9774A, wood2: 0x86593A, rope: 0xD8C08E, leaf: 0x4F7D4C, leaf2: 0x6E9A54
};
H.SVC = [C.red, C.must, C.teal, C.orange, C.green, C.navy];

/* ---------- quality. Models, shadows and crowd are fixed at the start; only the resolution moves later (engine.js) ---------- */
H.q = { tier: 2, shadow: 1536, taps: 5, post: 1, refl: 1, crowd: 1, aniso: 4 };
H.setTier = function (n) { var q = H.q; q.tier = n; q.shadow = [768, 1024, 2048, 2048][n]; q.taps = [1, 3, 5, 7][n]; q.post = [0, 0, 1, 1][n]; q.refl = [0, 0, 1, 1][n]; q.crowd = [0.5, 0.7, 1, 1][n]; q.aniso = [1, 2, 4, 4][n]; if (U && U.uDet.value) U.uDet.value.anisotropy = U.uDetN.value.anisotropy = q.aniso; };
/* ---------- geometry builder: many shapes, one mesh, vertex colours ---------- */
var _m = new T.Matrix4(), _q = new T.Quaternion(), _v = new T.Vector3(), _v2 = new T.Vector3(), _s = new T.Vector3(1, 1, 1), _c = new T.Color(), _n3 = new T.Matrix3();
function Geo() { this.p = []; this.n = []; this.c = []; }   // kept for small things made in code; models come from the packs
H.Geo = Geo;
/* em: 1 = lit window at night. Stored in the red channel, above 2 */
Geo.prototype.add = function (g, m, col, em) {
  if (g.index) g = g.toNonIndexed();
  if (m) g.applyMatrix4(m);
  var P = g.attributes.position.array, N = g.attributes.normal.array, o = em ? 2 : 0; _c.set(col); var r = _c.r + o, gg = _c.g, b = _c.b;
  for (var i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]); this.c.push(r, gg, b); }
  return this;
};
var CUBE = new T.BoxGeometry(1, 1, 1).toNonIndexed(), CP = CUBE.attributes.position.array, CN = CUBE.attributes.normal.array;
Geo.prototype.box = function (x, y, z, w, h, d, col, ry, em) {
  var cs = Math.cos(ry || 0), sn = Math.sin(ry || 0), o = em ? 2 : 0; _c.set(col); var r = _c.r + o, g = _c.g, b = _c.b;
  for (var i = 0; i < 108; i += 3) {
    var px = CP[i] * w, pz = CP[i + 2] * d, nx = CN[i], nz = CN[i + 2];
    this.p.push(x + px * cs + pz * sn, y + CP[i + 1] * h, z - px * sn + pz * cs); this.n.push(nx * cs + nz * sn, CN[i + 1], -nx * sn + nz * cs); this.c.push(r, g, b);
  }
  return this;
};
Geo.prototype.cyl = function (x, y, z, rt, rb, h, col, seg, em) { return this.add(new T.CylinderGeometry(rt, rb, h, seg || 10), _m.makeTranslation(x, y, z), col, em); };
Geo.prototype.cone = function (x, y, z, r, h, col, seg) { return this.add(new T.ConeGeometry(r, h, seg || 10), _m.makeTranslation(x, y, z), col); };
Geo.prototype.ball = function (x, y, z, r, col, sx, sy, sz, em) { _m.makeScale(sx || 1, sy || 1, sz || 1); _m.setPosition(x, y, z); return this.add(new T.SphereGeometry(r, 14, 10), _m, col, em); };
Geo.prototype.beam = function (a, b, th, col, round) {
  _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); var len = _v.length(); _v.normalize(); _q.setFromUnitVectors(_v2.set(0, 1, 0), _v);
  _m.compose(new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s);
  return this.add(round ? new T.CylinderGeometry(th / 2, th / 2, len, 6) : new T.BoxGeometry(th, len, th), _m, col);
};
/* a rope that sags between two points */
Geo.prototype.rope = function (a, b, sag, th, col, n, bulbs) {
  n = n || 8; var p = a, i; for (i = 1; i <= n; i++) { var f = i / n, q = [H.lerp(a[0], b[0], f), H.lerp(a[1], b[1], f) - sag * 4 * f * (1 - f), H.lerp(a[2], b[2], f)]; this.beam(p, q, th, col); if (bulbs && i < n) this.box(q[0], q[1] - 0.22, q[2], 0.26, 0.32, 0.26, C.glass, 0, true); p = q; } return this;
};
/* profile of [radius, height] pairs turned round the y axis */
Geo.prototype.lathe = function (pts, m, col, seg) { return this.add(new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 18), m, col); };
Geo.prototype.build = function () {
  var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); var n = this.p.length / 3, C4 = new Uint8Array(n * 4), K4 = new Uint8Array(n * 4); for (var i = 0; i < n; i++) { var r = this.c[i * 3], em = r > 1.5; if (em) r -= 2; C4[i * 4] = r * 255; C4[i * 4 + 1] = this.c[i * 3 + 1] * 255; C4[i * 4 + 2] = this.c[i * 3 + 2] * 255; C4[i * 4 + 3] = 255; K4[i * 4 + 1] = 160; K4[i * 4 + 3] = em ? 255 : 0; }
  g.setAttribute('color', new T.BufferAttribute(C4, 4, true)); g.setAttribute('aMask', new T.BufferAttribute(K4, 4, true)); return g;
};

/* ---------- shared light. Colours are linear; H.lin turns a hex paint into light ---------- */
H.lin = function (hex, k) { var c = new T.Color(hex); k = k === undefined ? 1 : k; return new T.Color(Math.pow(c.r, 2.2) * k, Math.pow(c.g, 2.2) * k, Math.pow(c.b, 2.2) * k); };
var U = H.U = {
  uTime: { value: 0 }, uSun: { value: new T.Vector3(0.45, 0.62, 0.64).normalize() }, uKey: { value: H.lin(0xFFF2DC, 2.6) }, uSky: { value: H.lin(0xBFD6DE, 0.95) }, uGnd: { value: H.lin(0xB9A98C, 0.42) }, uHor: { value: H.lin(0xE4E6DC, 0.9) },
  uFog: { value: H.lin(0xD5DEDC, 0.9) }, uFogS: { value: H.lin(0xF6E7C8, 1.1) }, uFogD: { value: 0.0014 }, uExp: { value: 1 }, uNight: { value: 0 }, uFlash: { value: 0 }, uStorm: { value: 0 }, uStT: { value: 0 }, uWet: { value: 0 }, uPx: { value: 1 },
  uFocus: { value: new T.Vector3(20, 0, 0) },                                    // focus distance, blur strength (0 = everything sharp), 1 when the picture goes through the film finish
  uBeam: { value: new T.Vector4(1, 0, 0, 0) },                                   // the tower's lamp: direction on the ground, strength
  uLampP: { value: [new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0)] }, uLampC: { value: [new T.Color(0), new T.Color(0), new T.Color(0)] },     // three real lamps: xyz + reach
  uFoot: { value: new T.Vector4(0, -99, 0, 0.55) },                              // the soft dark patch under Joel: xyz + radius
  uSh: { value: null }, uShM: { value: new T.Matrix4() }, uShK: { value: 0 }, uShT: { value: 1 / 1536 }, uDet: { value: null }, uDetN: { value: null }
};
/* one tile of brushwork for the whole port: strokes, fine grain, smudges, height */
H.detail = (function () {
  var n = 512, d = new Uint8Array(n * n * 4), i, y, x;
  /* a layer of soft noise, cx by cy cells. row(y) works out one line of it; where every x falls between its cells is looked up once */
  function lay(cx, cy, seed) {
    var g = new Float32Array(cx * cy), r = H.rng(seed), q, A = new Uint16Array(n), B = new Uint16Array(n), F = new Float64Array(n), O = new Float64Array(n), f, a; for (q = 0; q < g.length; q++) g[q] = r();
    for (q = 0; q < n; q++) { a = Math.floor(q * (cx / n)); f = q * (cx / n) - a; F[q] = f * f * (3 - 2 * f); A[q] = a % cx; B[q] = (a + 1) % cx; }
    return { o: O, row: function (y) { y *= cy / n; var b = Math.floor(y), h = y - b, b1 = (b + 1) % cy * cx, f, a, a1; h = h * h * (3 - 2 * h); b = b % cy * cx; for (var x = 0; x < n; x++) { f = F[x]; a = A[x]; a1 = B[x]; O[x] = (g[b + a] * (1 - f) + g[b + a1] * f) * (1 - h) + (g[b1 + a] * (1 - f) + g[b1 + a1] * f) * h; } } };
  }
  var LL = [lay(10, 128, 3), lay(22, 256, 5), lay(5, 40, 9), lay(170, 170, 11), lay(80, 80, 13), lay(7, 7, 17), lay(19, 19, 19), lay(41, 41, 23)], s1 = LL[0].o, s2 = LL[1].o, s3 = LL[2].o, g1 = LL[3].o, g2 = LL[4].o, b1 = LL[5].o, b2 = LL[6].o, b3 = LL[7].o, st, gr, sm, z;
  function paint(y) { i = y * n * 4; for (x = 0; x < 8; x++) LL[x].row(y); for (x = 0; x < n; x++, i += 4) { st = s1[x] * 0.45 + s2[x] * 0.35 + s3[x] * 0.2; gr = g1[x] * 0.6 + g2[x] * 0.4; sm = b1[x] * 0.5 + b2[x] * 0.32 + b3[x] * 0.18; z = (st - 0.5) * 1.7 + 0.5; d[i] = (z < 0 ? 0 : z > 1 ? 1 : z) * 255; d[i + 1] = gr * 255; z = (sm - 0.5) * 1.9 + 0.5; d[i + 2] = (z < 0 ? 0 : z > 1 ? 1 : z) * 255; z = st * 0.6 + gr * 0.25 + sm * 0.15; d[i + 3] = (z < 0 ? 0 : z > 1 ? 1 : z) * 255; } }
  var t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = H.q.aniso; t.needsUpdate = true; U.uDet.value = t;
  var e = new Uint8Array(n * n * 4), SL = new Uint8Array(511); for (i = 0; i < 511; i++) SL[i] = 128 + H.sat(((i - 255) / 90) * 0.5 + 0.5) * 254 - 127;          // its slopes, for the relief
  function slope(y) { i = y * n * 4; var r0 = y * n * 4 + 3, up = (y + 1) % n * n * 4 + 3, dn = (y + n - 1) % n * n * 4 + 3; for (x = 0; x < n; x++, i += 4) { e[i] = SL[d[r0 + ((x + 1) & 511) * 4] - d[r0 + ((x + 511) & 511) * 4] + 255]; e[i + 1] = SL[d[up + x * 4] - d[dn + x * 4] + 255]; e[i + 2] = 255; e[i + 3] = 255; } }
  var t2 = new T.DataTexture(e, n, n, T.RGBAFormat); t2.wrapS = t2.wrapT = T.RepeatWrapping; t2.magFilter = T.LinearFilter; t2.minFilter = T.LinearMipmapLinearFilter; t2.generateMipmaps = true; t2.anisotropy = H.q.aniso; t2.needsUpdate = true; U.uDetN.value = t2;
  /* painted a few lines at a time: call it until it answers false. H.remat does whatever is left, so nothing is ever drawn without it */
  var at = 0; H.brush = function () { if (at >= n * 2) return false; for (var q = 0; q < 16; q++, at++) if (at < n) paint(at); else slope(at - n); return at < n * 2; }; return t;
})();
/* light that every material shares: declarations, shadow, sky, haze, film curve. `finish` is the last call of every shader in the port */
H.LIGHT = [
  'uniform vec3 uSun, uKey, uSky, uGnd, uHor, uFog, uFogS; uniform float uFogD, uExp, uNight, uFlash, uStorm, uStT, uWet, uTime, uPx; uniform vec3 uFocus; uniform vec4 uBeam; uniform vec4 uLampP[3]; uniform vec3 uLampC[3]; uniform vec4 uFoot;',
  'uniform highp sampler2DShadow uSh; uniform mat4 uShM; uniform float uShK, uShT; uniform sampler2D uDet, uDetN;',
  '#ifndef TAPS\n#define TAPS 5\n#endif\n#define NTAP TAPS',
  'float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }',
  'float shadow(vec3 w, vec3 n){ if (uShK < 0.001) return 1.0; vec3 p = (uShM * vec4(w + n * uShK, 1.0)).xyz * 0.5 + 0.5; vec2 e = min(p.xy, 1.0 - p.xy); float edge = min(e.x, e.y); if (edge < 0.0 || p.z > 1.0) return 1.0; p.z -= 0.0006;',
  '  #if TAPS == 1', '  float s = texture(uSh, p);', '  #else', '  float a = 0.7, s = 0.0; for (int i = 0; i < NTAP; i++) { float k = sqrt((float(i) + 0.5) / float(NTAP)), t = a + float(i) * 2.39996; s += texture(uSh, vec3(p.xy + vec2(cos(t), sin(t)) * k * uShT * 2.1, p.z)); } s /= float(NTAP);', '  #endif',
  '  return mix(1.0, s, smoothstep(0.0, 0.06, edge)); }',
  /* the studio round the set: sky dome, horizon, floor and one big soft light where the key is */
  'vec3 studio(vec3 r, float rough){ float h = r.y; vec3 c = mix(uHor, uSky * 1.15, smoothstep(0.0, 0.55 + rough * 0.4, h)); c = mix(c, uGnd * 0.8, smoothstep(0.06 + rough * 0.5, -0.12 - rough * 0.5, h)); float k = max(dot(r, uSun), 0.0); c += uKey * 0.55 * smoothstep(mix(0.965, 0.55, rough), mix(0.99, 1.0, rough), k) * (1.0 - rough * 0.75); return c; }',
  'float beamOn(vec3 w){ if (uBeam.z < 0.004) return 0.0; vec2 r = w.xz - vec2(-52.0, -18.0); float d = length(r) + 0.001; return smoothstep(0.990, 0.9992, abs(dot(r / d, uBeam.xy))) * smoothstep(5.0, 14.0, d) * uBeam.z; }',
  /* warm pools under the row of street lamps, every 26 units along the quay */
  'vec3 lamps(vec3 w, vec3 n){ vec3 c = vec3(0.0); if (uNight > 0.004) { float x = mod(w.x + 193.0, 26.0) - 13.0; vec3 L = vec3(-x, 11.8 - w.y, -11.7 - w.z); float d2 = dot(L, L); float nl = max(dot(n, L * inversesqrt(d2)), 0.0) * 0.85 + 0.15; c += vec3(1.0, 0.56, 0.24) * nl * uNight * 26.0 / (d2 + 6.0) * step(w.x, 232.0) * step(-206.0, w.x) * smoothstep(13.0, 10.5, w.y); }',
  '  if (uLampP[0].w + uLampP[1].w + uLampP[2].w > 0.0) for (int i = 0; i < 3; i++) { vec3 q = uLampP[i].xyz - w; float r = uLampP[i].w; if (r > 0.0) { float dd = dot(q, q); float f = max(0.0, 1.0 - dd / (r * r)); c += uLampC[i] * (max(dot(n, q * inversesqrt(dd + 1e-4)), 0.0) * 0.8 + 0.2) * f * f / (dd * 0.35 + 0.6); } } return c; }',
  'vec3 haze(vec3 c, vec3 w, float keep){ vec3 v = w - cameraPosition; float d = length(v); v /= d; float g = exp(-max(w.y, 0.0) * 0.012) * 0.75 + 0.25; float x = d * uFogD * g, f = 1.0 - exp(-x * sqrt(sqrt(x))), s = max(dot(v, uSun), 0.0), s2 = s * s; vec3 fc = mix(uFog, uFogS, s2 * s2 * s); float lum = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, vec3(lum), f * 0.45 * keep); return mix(c, fc, f * keep); }',
  /* film: exposure, a neutral shoulder that keeps the paint colours, then to the screen */
  'vec3 film(vec3 c){ c *= uExp; float x = min(c.r, min(c.g, c.b)); float o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o; float p = max(c.r, max(c.g, c.b)); const float s = 0.74; if (p > s) { float d = 1.0 - s; float np = 1.0 - d * d / (p + d - s); c *= np / p; float g = 1.0 - 1.0 / (0.15 * (p - np) + 1.0); c = mix(c, vec3(np), g); } return pow(max(c, 0.0), vec3(1.0 / 2.2)); }',
  'float band(float nl, float sh){ return smoothstep(0.10, 0.19, nl) * smoothstep(0.30, 0.62, sh); }',
  'vec3 shade(vec3 a){ float l = dot(a, vec3(0.3, 0.59, 0.11)); return max(mix(vec3(l), a, 1.18), 0.0) * vec3(0.90, 0.97, 1.16); }',
  'float coc(float d){ return clamp(abs(1.0 - uFocus.x / d) * uFocus.y, 0.0, 1.0); }',
  'vec4 finish(vec3 c, vec3 w, float keep){ c += uFlash * vec3(0.35, 0.42, 0.46); c = haze(c, w, keep); return vec4(film(c), 1.0 - coc(length(w - cameraPosition))); }'
].join('\n') + '\n';
/* ---------- the painted-model material. defines: SKIN, HAIR, CLOTH, GLASS, RIG (bones), INST_ID, DECAL, WATERLINE ---------- */
var PV = [
  'attribute vec4 aMask; varying vec4 vCol; varying vec3 vN; varying vec3 vW; varying vec4 vMask; varying vec3 vO; varying vec3 vON; varying float vId; uniform float uTime;', '#if TIER < 2', 'varying vec4 vFg; uniform vec3 uFog, uFogS, uSun; uniform float uFogD;', '#endif',
  '#ifdef HAIR', 'attribute vec4 aTan; uniform vec3 uWind;', '#endif',
  '#ifdef RIG', 'attribute vec4 aJ; attribute vec4 aWt; uniform mat4 uBone[RIG];', '#endif',
  '#ifdef DECAL', 'varying vec2 vUv;', '#endif',
  '#ifdef VERT_HEAD', 'VERT_HEAD', '#endif',
  'void main(){',
  '  vCol = vec4(1.0);', '  #if defined(USE_COLOR_ALPHA)', '  vCol = color;', '  #elif defined(USE_COLOR)', '  vCol = vec4(color, 1.0);', '  #endif',
  '  vMask = aMask; vec3 pos = position, n = normal; vO = position; vON = normal; vId = 0.0;',
  '  #ifdef RIG', '  mat4 bm = uBone[int(aJ.x)] * aWt.x + uBone[int(aJ.y)] * aWt.y + uBone[int(aJ.z)] * aWt.z + uBone[int(aJ.w)] * aWt.w; pos = (bm * vec4(pos, 1.0)).xyz; n = mat3(bm) * n;', '  #endif',
  '  #ifdef USE_INSTANCING_COLOR', '  vCol.rgb = mix(vCol.rgb, vCol.rgb * instanceColor * 1.6, step(0.75, vMask.b) * 0.0 + INSTCOL);', '  #endif',
  '  vec4 p = vec4(pos, 1.0);', '  #ifdef VERT_BODY', '  VERT_BODY', '  #endif',
  '  #ifdef DECAL', '  vUv = uv;', '  #endif',
  '  #ifdef USE_INSTANCING', '  p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vId = fract(float(gl_InstanceID) * 0.618034 + 0.13);', '  #endif',
  '  vec4 w = modelMatrix * p; vN = normalize(mat3(modelMatrix) * n);',
  '  #ifdef HAIR', '  float hk = aTan.w * aTan.w * 0.85; w.xyz += (uWind + vec3(uWind.z, 0.3 * length(uWind), -uWind.x) * sin(uTime * 4.0 + position.x * 7.0 + position.y * 6.0) * 0.25) * hk; w.y += sin(uTime * 1.7 + position.z * 8.0) * 0.004 * hk;', '  #endif',
  '  vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;',
  '  #if TIER < 2', '  { vec3 v = vW - cameraPosition; float d = length(v), x = d * uFogD * (exp(-max(vW.y, 0.0) * 0.012) * 0.75 + 0.25), s = max(dot(v / d, uSun), 0.0), s2 = s * s; vFg = vec4(mix(uFog, uFogS, s2 * s2 * s), 1.0 - exp(-x * sqrt(sqrt(x)))); }', '  #endif',
  '}'].join('\n').replace('step(0.75, vMask.b) * 0.0 + INSTCOL', 'INSTCOL');
var PF = [
  'varying vec4 vCol; varying vec3 vN; varying vec3 vW; varying vec4 vMask; varying vec3 vO; varying vec3 vON; varying float vId;', '#if TIER < 2', 'varying vec4 vFg;', '#endif',
  '#ifdef DECAL', 'varying vec2 vUv; uniform sampler2D uAtlas;', '#endif', '#ifdef FRAG_HEAD', 'FRAG_HEAD', '#endif',
  'vec3 vivid(vec3 c){ float l = dot(c, vec3(0.3, 0.59, 0.11)); c = max(mix(vec3(l), c, 1.32), 0.0); return c * (1.0 + 0.55 * (1.0 - c)); }',
  'vec3 lin(vec3 c){ return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }',
  '#if TIER < 2', '#define STUDIO(r, k) mix(uGnd * 0.8, mix(uHor, uSky * 1.15, smoothstep(0.0, 0.7, r.y)), smoothstep(-0.3, 0.2, r.y))', '#else', '#define STUDIO studio', '#endif',
  'void main(){',
  '  vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (!gl_FrontFacing) n = -n; float ao = vCol.a, rough = vMask.g, metal = vMask.b, em = vMask.a; vec3 alb = lin(vCol.rgb);',
  '  float dist = length(cameraPosition - vW);',
  '  #ifdef DECAL', '  vec4 tx = texture2D(uAtlas, vUv); alb = lin(tx.rgb / max(tx.a, 0.01)); float cover = tx.a;', '  #endif',
  /* brushwork: strokes, smudges and chipped edges, fixed to the model */
  '  vec3 an = abs(vON); vec2 q = an.y > an.x && an.y > an.z ? vO.xz : (an.x > an.z ? vO.zy : vO.xy); if (abs(vMask.b - 0.0157) < 0.0062) q = (vMask.b < 0.0157) == (an.y > an.x && an.y > an.z) ? q : q.yx; q = q * DET + vId * 7.13; vec4 d = texture2D(uDet, q);', '  #if TIER > 0', '  vec4 d2 = texture2D(uDet, q.yx * 0.23 + 0.37);', '  #else', '  vec4 d2 = d.gbra;', '  #endif',                     // the weakest machines look the brushwork up once
  '  #if !defined(HAIR) && !defined(SKIN)',
  '  #if TIER > 0', '  float pm = 1.0 - smoothstep(0.57, 0.63, vMask.g); ', '  #if TIER > 1', '  vec2 bn = (texture2D(uDetN, mix(q, q.yx * 0.19 + 0.21, pm)).rg * 255.0 - 128.0) / 127.0 * BUMP * mix(1.0, 0.24, pm);', '  #else', '  vec2 bn = vec2(0.0);', '  #endif', '  #else', '  float pm = 1.0; vec2 bn = vec2(0.0);', '  #endif', '  #ifndef CLOTH', '  float ps = smoothstep(0.80, 0.86, vMask.g); bn *= 1.0 - 0.75 * ps;', '  #else', '  const float ps = 0.0;', '  #endif', ' n = normalize(n - (an.y > an.x && an.y > an.z ? vec3(bn.x, 0.0, bn.y) : (an.x > an.z ? vec3(0.0, bn.y, bn.x) : vec3(bn.x, bn.y, 0.0))));',
  '  float br = mix(mix(0.90, 1.08, d.r) * mix(0.88, 1.08, d2.b), mix(0.98, 1.02, d2.r) * mix(0.88, 1.09, d2.b), pm); br = mix(br, mix(0.91, 1.07, d.g) * mix(0.90, 1.08, d2.b), ps); alb *= mix(1.0, br, BRUSH);', '  #else', '  float pm = 0.0;', '  #endif',                          // wood is combed along the grain; metal gets a few broad soft strokes of a flat brush
  '  #ifdef USE_INSTANCING', '  alb *= 0.93 + 0.14 * fract(vId * 5.7);', '  #endif',
  '  float c0 = vMask.r + (d.g - 0.5) * 0.25, chip = 0.0; float hi = smoothstep(0.42, 0.60, c0) * step(0.02, vMask.r); alb = vivid(alb); alb = mix(alb, alb * 1.35 + vec3(0.035, 0.034, 0.028), hi * 0.55 * (1.0 - smoothstep(18.0, 60.0, dist)));',
  /* containers (roughness code 112, or 110 on the light model whose ribs are painted): sun-fade, rust that runs from the rails, dust at the foot */
  '  if (abs(vMask.g - 0.4353) < 0.0065) { float side = step(abs(vON.y), 0.5), endw = step(0.7, abs(vON.x)), ex = endw > 0.5 ? vO.z : vO.x, by = vO.y > 1.2 ? fract((vO.y - 2.0) / 2.12) * 2.12 - 1.05 : vO.y, seed = vId * 5.0 + floor(vO.y > 1.2 ? vO.y * 0.4717 : 0.0) * 0.37;',
  '    if (vMask.g < 0.4353) { float hw = endw > 0.5 ? 0.89 : 2.17, per = endw > 0.5 ? 0.356 : 0.434, rf = fract((ex + hw) / per), ins = step(abs(ex), hw) * step(abs(by), 0.90 + 2.0 * (1.0 - side)) * step(vON.x, 0.7), k = ins * clamp(per / (fwidth(ex) * 5.0) - 0.3, 0.0, 1.0), ridge = 1.0 - smoothstep(0.26, 0.44, rf) + smoothstep(0.84, 1.0, rf), sl = smoothstep(0.24, 0.30, rf) * smoothstep(0.46, 0.40, rf) - smoothstep(0.82, 0.88, rf); n = normalize(n + cross(vec3(0.0, 1.0, 0.0), n) * (endw > 0.5 ? -sign(vON.x) : sign(vON.z)) * sl * 0.55 * k); ao *= mix(1.0, mix(0.74, 1.04, ridge), k); alb *= mix(1.0, mix(0.76, 1.04, ridge), k); float lw = fwidth(ex) + 0.02, fr = max(1.0 - smoothstep(0.02, 0.02 + lw, abs(abs(ex) - hw)), 1.0 - smoothstep(0.02, 0.02 + lw, abs(abs(by) - 0.92))) * clamp(0.12 / lw - 0.6, 0.0, 1.0) * side; alb *= 1.0 - 0.34 * fr; }',
  '    else if (vO.y < 1.2 && side > 0.5 && vON.x < 0.7) { float hw = endw > 0.5 ? 0.89 : 2.17, rf = fract((ex * (endw > 0.5 ? 1.0 : sign(vON.z)) + hw) / (endw > 0.5 ? 0.364 : 0.434)), ridge = 1.0 - smoothstep(0.28, 0.42, rf) + smoothstep(0.86, 1.0, rf); alb *= mix(1.0, mix(0.72, 1.05, ridge), step(abs(ex), hw) * step(abs(by), 0.90)); }',
  '    #if TIER > 1', '    vec4 s1 = texture2D(uDet, vec2(by * 0.026 + seed, ex * 0.17 + seed * 1.7)), s2 = texture2D(uDet, vec2(by * 0.05 + seed * 2.3, ex * 0.043 + seed));', '    #else', '    vec4 s1 = d, s2 = d2;', '    #endif', '    float lum = dot(alb, vec3(0.3, 0.59, 0.11)); alb = mix(alb, vec3(lum) * 0.75 + vec3(0.150, 0.144, 0.122), 0.04 * smoothstep(0.42, 0.72, s2.b));',
  '    float run = smoothstep(0.50, 0.78, s1.r) * smoothstep(0.50, 0.72, s2.r * 0.6 + s2.b * 0.4) * side * smoothstep(-1.05, 0.7, by), foot = smoothstep(-0.72 + (d2.b - 0.5) * 0.35, -1.03, by) * side; alb = mix(alb, alb * vec3(0.62, 0.50, 0.50), run * 0.22); alb = mix(alb, vec3(0.255, 0.222, 0.172), foot * 0.10); rough = mix(rough, 0.82, max(run, foot) * 0.8); }',
  '  alb = mix(alb * vec3(0.60, 0.58, 0.74), alb, smoothstep(0.18, 0.62, ao));',                                     // dark wash in the corners
  '  if (uWet > 0.001) { float wet = uWet * smoothstep(0.35, 0.95, n.y); alb *= mix(vec3(1.0), vec3(0.44, 0.60, 0.74), wet); rough = mix(rough, 0.10, wet * 0.85); n = normalize(mix(n, vec3(0.0, 1.0, 0.0), wet * 0.5)); }',
  '  #ifdef FRAG_BODY', '  FRAG_BODY', '  #endif',
  '  { vec3 fq = (vW - uFoot.xyz) * vec3(1.0, 1.6, 1.0); float f2 = dot(fq, fq), fr = 1.6 * uFoot.w; if (n.y >= 0.5 && f2 < fr * fr) ao *= smoothstep(0.15, 1.6, sqrt(f2) / uFoot.w) * 0.6 + 0.4; }',
  '  float nl = dot(n, uSun), nv = max(dot(n, v), 0.02); float sh = 1.0;', '  #if defined(SKIN) || defined(HAIR)', '  sh = shadow(vW + uSun * (SELF + uShK), normalize(vN)); nl = dot(n, normalize(uSun + v * 0.55));', '  #else', '  if (nl > -0.2) sh = shadow(vW + uSun * SELF, normalize(vN));', '  #endif',
  '  vec3 amb = mix(uGnd, uSky, n.y * 0.5 + 0.5) * ao; amb += uHor * 0.18 * ao * (1.0 - abs(n.y)); float kao = mix(1.0, ao, 0.35); vec3 key = uKey * sh * kao;',
  '  vec3 lp = lamps(vW, n) * ao + vec3(1.0, 0.93, 0.75) * beamOn(vW) * 1.4;',
  '  #if defined(HAIR)',
  /* hair: every curl is painted light on top and dark beneath (vMask.b), whatever the sun does; the sun then lifts one whole side of the head. One broken band of light, fine strand lines along each lock (vMask.r), a thin rim */
  '  float sb = smoothstep(-0.02, 0.07, nl + (vMask.g - 0.6) * 0.10) * smoothstep(0.35, 0.65, sh), kp = vMask.b, kw = fwidth(kp) + 0.015, top = smoothstep(0.36 - kw, 0.36 + kw, kp), hl = smoothstep(0.815 - kw, 0.815 + kw, kp), out1 = smoothstep(0.30, 0.62, vMask.g); amb = mix(uGnd, uSky, 0.72) + uHor * 0.2; amb = mix(amb, vec3(dot(amb, vec3(0.3, 0.59, 0.11))), 0.45); float b = sb;',
  '  vec3 pa = alb * mix(vec3(0.34, 0.30, 0.38), vec3(1.0), top * mix(0.35, 1.0, out1)) * mix(vec3(1.22, 1.20, 1.24), vec3(1.0), sb); float cr = vMask.r, cw = fwidth(cr) * 0.8, st = max(smoothstep(cw + 0.026, 0.0, abs(cr - 0.33)), 0.7 * smoothstep(cw + 0.016, 0.0, abs(cr - 0.60))) * smoothstep(0.22, 0.05, cw); pa *= 1.0 - 0.32 * st * top; vec3 c = pa * (uKey * mix(0.16, 0.66, sb) + amb * 1.15 + lp);',
  '  vec3 mv = vO - vec3(-0.028, 2.606, 0.0); float el = mv.y / (length(mv) + 1e-4), id = fract(vMask.a * 7.31), ed = fwidth(el) * 0.8 + 0.006, ring = smoothstep(ed, -ed, abs(el - 0.46 - (id - 0.5) * 0.22 - v.y * 0.10) - 0.13) * hl * step(0.15, id) * out1 * (1.0 - 0.8 * st); c += ring * vec3(0.085, 0.098, 0.128) * (uKey * mix(0.26, 0.62, sb) + amb * 0.8 + lp);',
  '  c += (uSky * 0.055 + uKey * 0.10 * sb) * vec3(0.30, 0.30, 0.36) * smoothstep(0.66, 0.82, 1.0 - nv) * out1;',
  '  #elif defined(SKIN)',
  /* skin: two flat tones with one clean edge; the shaded one goes to rose, never to grey; a warm blush where they meet */
  '  float wn = nl + 0.06, eg = max(fwidth(wn), 0.012), b = smoothstep(-eg, eg * 1.5 + 0.03, wn) * smoothstep(0.35, 0.65, sh); vec3 am = mix(uGnd, uSky, 0.66) + uHor * 0.2; float la = dot(am, vec3(0.3, 0.59, 0.11)); am = mix(am, vec3(la), 0.45); float bl = smoothstep(-0.30, 0.0, wn) * (1.0 - smoothstep(0.0, 0.34, wn)) * smoothstep(0.35, 0.65, sh);',
  '  vec3 sd = alb * vec3(1.0, 0.80, 0.92), lf = mix(sd, alb, 0.45) * (uKey * 0.24 + am * 0.46) * smoothstep(0.15, 0.75, nv) * (1.0 - b); vec3 c = alb * (uKey * b + lp) + mix(sd, alb, b * 0.7) * am * mix(1.45, 1.1, b) + sd * uKey * (1.0 - b) * 0.10 + lf; c += alb * vec3(0.26, 0.02, 0.02) * bl * uKey * 0.42; c += (uSky * 0.22 + uKey * 0.24 * b) * alb * smoothstep(0.66, 0.80, 1.0 - nv);',
  '  #else',
  '  float b = band(nl, sh); amb = mix(uGnd, uSky, smoothstep(-0.5, 0.35, n.y)) + uHor * 0.20; float oc = 0.72 + 0.28 * smoothstep(0.25, 0.65, ao); vec3 c = alb * (uKey * b * mix(0.86, 1.0, smoothstep(0.1, 0.8, nl)) + lp) + mix(shade(alb), alb, b * 0.6) * amb * oc;',
  '  vec3 h = normalize(uSun + v); float nh = max(dot(n, h), 0.0), gl = 1.0 - smoothstep(0.25, 0.62, rough), f1 = (1.0 - nv) * (1.0 - nv); f1 *= f1; vec3 r = reflect(-v, n);',
  '  if (metal > 0.3) { float m = smoothstep(0.10, 0.16, r.y) * (1.0 - smoothstep(0.50, 0.60, r.y)) + 0.6 * smoothstep(0.82, 0.88, r.y); c += alb * (uHor * 0.55 + uKey * 0.30 * b) * m * oc; }',
  '  if (gl > 0.0) c += (uKey * b * 0.55 * smoothstep(0.0, 0.03, nh - mix(0.999, 0.975, rough)) + STUDIO(r, rough) * f1 * 0.35 * oc) * gl; c += (uSky * 0.35 + uKey * 0.30 * b) * alb * smoothstep(0.62, 0.80, 1.0 - nv) * oc; ',
  '  #endif',
  /* windows and bulbs: dark glass by day, lit by night */
  '  if (em > 0.02) { vec3 g = vec3(0.02, 0.03, 0.035) + studio(reflect(-v, n), 0.08) * (0.10 + 0.5 * pow(max(1.0 - nv, 0.0), 4.0)); vec3 lit = alb * vec3(1.25, 0.86, 0.48) * (2.1 + d2.b) ; c = mix(mix(c, g, step(em, 0.9)), lit, clamp(uNight * 1.3 - fract(em * 13.7 + floor(vW.x * 0.37) * 0.31 + floor(vW.y * 0.4) * 0.17) * 0.3, 0.0, 1.0)); }',
  '  #ifdef FRAG_LAST', '  FRAG_LAST', '  #endif',
  '  #if TIER < 2 && !defined(FOGPIX)', '  { float keep = 1.0 - em * uNight * 0.6; c += uFlash * vec3(0.35, 0.42, 0.46); c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), vFg.a * 0.45 * keep); gl_FragColor = vec4(film(mix(c, vFg.rgb, vFg.a * keep)), 1.0); }', '  #else', '  gl_FragColor = finish(c, vW, 1.0 - em * uNight * 0.6);', '  #endif',
  '  #ifdef DECAL', '  float keep = smoothstep(0.30, 0.55, cover - chip * 0.6 - (d.r - 0.5) * 0.35 * DECAL); if (keep < 0.02) discard; gl_FragColor.a = keep;', '  #endif',
  '}'].join('\n');
/* H.mat({SKIN:1}, extraUniforms, materialOptions). VERT_HEAD, VERT_BODY, FRAG_HEAD, FRAG_BODY, FRAG_LAST take pieces of GLSL (one line each) */
H.mat = function (defs, extra, opt) {
  var u = {}, k, df = { DET: '0.42', BUMP: '0.12', BRUSH: '0.42', INSTCOL: '0.0', SELF: '0.0', TAPS: H.q.taps, TIER: H.q.tier }, vs = PV, fs = H.LIGHT + PF; for (k in U) u[k] = U[k]; for (k in (extra || {})) u[k] = extra[k];
  for (k in (defs || {})) { if (/^(VERT|FRAG)_/.test(k)) { var re = '#ifdef ' + k + '\n' + k + '\n#endif', re2 = '#ifdef ' + k + '\n  ' + k + '\n  #endif'; vs = vs.split(re).join(defs[k]).split('  ' + re2).join(defs[k]); fs = fs.split(re).join(defs[k]).split('  ' + re2).join(defs[k]); } else df[k] = defs[k]; }
  var m = new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, vertexColors: true, defines: df }); m.extensions.derivatives = true; for (k in (opt || {})) m[k] = opt[k]; H.mats.push(m); return m;
};
H.mats = [];
H.remat = function () { while (H.brush()); H.mats.forEach(function (m) { if (m.defines.TAPS !== H.q.taps || m.defines.TIER !== H.q.tier) { m.defines.TAPS = H.q.taps; m.defines.TIER = H.q.tier; m.needsUpdate = true; } }); };
/* everything the film will ever use is made ready behind the opening picture, so that no cut and no first touch of the page has to wait for it: programs, buffers, textures, skies.
   A phone's driver finishes a program only when it is first drawn with, into the kind of picture it will be used for, so each mesh is really drawn once into each of them, and then every shot of the film once.
   Little by little: the chip has the page to scroll meanwhile. beat() waits for the next picture of the page */
function beat(gl) {          // waits for the next picture of the page, and then until the chip has done all it was given: what is asked of it never piles up, and the loading screen keeps moving
  return new Promise(function (ok) {
    var done = false, f = function () {
      if (done) return; done = true; if (!gl || !gl.fenceSync || gl.isContextLost()) { ok(); return; } var s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); if (!s) { ok(); return; } gl.flush();
      (function look() { var r = gl.clientWaitSync(s, 0, 0); if (r === gl.TIMEOUT_EXPIRED && performance.now() - t0 < 4000) setTimeout(look, 4); else { gl.deleteSync(s); ok(); } })();
    }; if (window.requestAnimationFrame) window.requestAnimationFrame(f); setTimeout(f, 120);
  });
}
H.paused = false; function awake() { return H.paused ? new Promise(function (ok) { (function look() { if (H.paused) setTimeout(look, 250); else ok(); })(); }) : null; }          // the reader went to the pages: the rest waits
H.progress = function () {};          // (part, 0..1) for the loading screen
function each(list, some, fn, till, gl, part) { var i = 0; return new Promise(function (ok, no) { (function on() { try { var t0 = performance.now(); for (var k = 0; k < some && i < list.length && performance.now() - t0 < 6; k++) fn(list[i++]); } catch (e) { no(e); return; } if (part) H.progress(part, i / list.length); if (i < list.length && !(till && performance.now() > till)) beat(gl).then(awake).then(on); else ok(); })(); }); }
function shadowMat(m) { return m.userData.shMat || (m.isInstancedMesh ? shMatI : m.isBatchedMesh ? shMatB : shMat); }
/* the programs. three.js would ask after each one's health, and every question stops the page until the chip answers: only on a test (?hud) */
H.warm = function (R, ask) {
  var jobs = [], seen = {}, progs = []; R.debug.checkShaderErrors = !!ask;
  function kind(m, mat) { var g = m.geometry.attributes, k = mat.uuid + (m.isInstancedMesh ? 'i' + (m.instanceColor ? 'c' : '') : m.isBatchedMesh ? 'b' : '') + (g.color ? g.color.itemSize : 0); if (seen[k]) return false; seen[k] = 1; return true; }
  function make(m, mat, cam, sc) { var was = m.material; m.material = mat; try { R.compile(m, cam, sc); } finally { m.material = was; } var p = R.properties.get(mat).currentProgram; if (p && progs.indexOf(p) < 0) progs.push(p); }
  scene.traverse(function (m) { if (!m.isMesh) return; if ((m.layers.mask & 5) && kind(m, m.material)) jobs.push([m, m.material, camera, scene]); if (m.layers.isEnabled(1) && kind(m, shadowMat(m))) jobs.push([m, shadowMat(m), camera, scene]); });
  (H.q.post ? [pBlur, pSoft, pGlow, pOut] : []).concat(H.bakes ? H.bakes() : []).forEach(function (mat) { jobs.push([quad, mat, qc, qs]); });
  /* a few at a time: a driver that builds them all at once leaves nothing of a small processor for the page */
  var gl = R.getContext(), room = (navigator.hardwareConcurrency || 4) > 4 ? 4 : 2, at = 0, t0 = performance.now();
  return new Promise(function (ok, no) { (function on() {
    try { progs = progs.filter(function (p) { return !p.isReady(); }); while (at < jobs.length && progs.length < room) { var j = jobs[at++]; make(j[0], j[1], j[2], j[3]); if (progs.length && progs[progs.length - 1].isReady()) break; } } catch (e) { no(e); return; }
    H.progress('paints', (at - progs.length) / jobs.length); if ((at < jobs.length || progs.length) && performance.now() - t0 < 45000) (gl.getExtension('KHR_parallel_shader_compile') ? new Promise(function (go) { setTimeout(go, 10); }) : beat(gl)).then(awake).then(on); else ok();
  })(); });
};
/* the rehearsal. draw(shot) draws the start of a shot the way the film does */
H.rehearse = function (R, draw) {
  var till = performance.now() + 25000 /* a machine that can't finish by then won't hold the film either: it goes on without */, gl = R.getContext(), few = H.q.tier < 2 ? 1 : 2, M = [], tex = [], had = {}, alone = new T.Scene(); alone.matrixWorldAutoUpdate = false; scene.updateMatrixWorld();
  scene.traverse(function (m) { if (!m.isMesh || m.isBatchedMesh) return; M.push(m); var u = m.material.uniforms, k, v; for (k in u) { v = u[k].value; if (v && v.isDataTexture && !had[v.uuid]) { had[v.uuid] = 1; tex.push(v); } else if (v && v.isCanvasTexture && !had[v.uuid]) { had[v.uuid] = 1; tex.push(v); } } });
  var refl = H.mirrorTarget && H.q.refl ? H.mirrorTarget() : null, kinds = {};
  function one(m) {
    var hold = [m.visible, m.frustumCulled, m.count, m.material, m.geometry, m.parent, m.layers.mask], ac = R.autoClear, kids = m.children, sh = U.uSh.value, rf = H.seaU && H.seaU.uRef.value; m.visible = true; m.frustumCulled = false; m.children = []; if (m.isInstancedMesh && !m.count) m.count = 1; alone.children = [m]; R.autoClear = false;
    try {
      if (hold[6] & 1) { R.setRenderTarget(H.q.post ? filmTargets(R) : null); R.render(alone, camera); }
      if (refl && hold[6] & 4) { if (H.seaU) H.seaU.uRef.value = null; m.layers.mask = 1; R.setRenderTarget(refl); R.render(alone, camera); }
      if (hold[6] & 2) { m.material = shadowMat(m); if (m.userData.shGeo) m.geometry = m.userData.shGeo; m.layers.mask = 1; U.uSh.value = null; R.setRenderTarget(shadowTarget()); R.render(alone, camera); }
    } finally { m.visible = hold[0]; m.frustumCulled = hold[1]; if (m.isInstancedMesh) m.count = hold[2]; m.material = hold[3]; m.geometry = hold[4]; m.children = kids; m.layers.mask = hold[6]; alone.children = []; U.uSh.value = sh; if (H.seaU) H.seaU.uRef.value = rf; R.setRenderTarget(null); R.autoClear = ac; }
  }
  /* only a corner of 16 points is painted: what takes time the first time is everything before the points */
  function corner(on) { [shRT, rtA, rtB, rtC, rtD, refl].forEach(function (t) { if (t) { t.scissorTest = on; if (on) t.scissor.set(0, 0, 16, 16); else t.scissor.set(0, 0, t.width, t.height); } }); R.setRenderTarget(null); R.setScissor(0, 0, on ? 16 : 1e5, on ? 16 : 1e5); R.setScissorTest(on); }
  /* a paint that has not been drawn with yet is a slow first draw: one or two of those to a picture, the others as they come */
  if (shadowTarget()) { R.setRenderTarget(shRT); R.clear(); R.setRenderTarget(null); } if (H.q.post) filmTargets(R); corner(true); var fresh = [], known = []; M.forEach(function (m) { var k = m.material.uuid + (m.isInstancedMesh ? 'i' : ''); if (kinds[k]) known.push(m); else { kinds[k] = 1; fresh.push(m); } });
  return each(tex, 3, function (t) { R.initTexture(t); }, 0, gl).then(function () { return H.skies ? each(H.skies(R), few, function (f) { f(); }, till, gl, 'skies') : 0; }).then(function () { return each(fresh, few, one, till, gl, 'things'); }).then(function () { return each(known, 14, one, till, gl); }).then(function () { return each(H.SHOTS.map(function (_, i) { return i; }), few, draw, till, gl, 'shots'); }).then(function () { corner(false); return beat(gl); }, function (e) { corner(false); throw e; });
};
H.MAT = H.mat(); H.MAT2 = H.mat({}, {}, { side: T.DoubleSide }); H.CLOTH = H.mat({ CLOTH: 1, DET: '1.6', BUMP: '0.8' });

/* ---------- the packs: models made in Blender (art/*.py), one binary each ---------- */
H.model = {};
H.unpack = function (buf) {
  var dv = new DataView(buf), n = dv.getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), o = 8 + n, k;
  for (k in J.meshes) { var m = J.meshes[k], g = new T.BufferGeometry(), q = new Uint16Array(buf, o + m.pos, m.v * 4), p = new Float32Array(m.v * 3), i, a, s = [0, 1, 2].map(function (a) { return (m.hi[a] - m.lo[a]) / 65535 || 1e-9; });
    for (i = 0; i < m.v; i++) for (a = 0; a < 3; a++) p[i * 3 + a] = m.lo[a] + q[i * 4 + a] * s[a];
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(buf, o + m.nrm, m.v * 4), 4), 3, 0, true)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(buf, o + m.col, m.v * 4), 4, true)); g.setAttribute('aMask', new T.BufferAttribute(new Uint8Array(buf, o + m.msk, m.v * 4), 4, true));
    if (m.tan !== undefined) g.setAttribute('aTan', new T.BufferAttribute(new Int8Array(buf, o + m.tan, m.v * 4), 4, true));
    if (m.skin !== undefined) { var ib = new T.InterleavedBuffer(new Uint8Array(buf, o + m.skin, m.v * 8), 8); g.setAttribute('aJ', new T.InterleavedBufferAttribute(ib, 4, 0, false)); g.setAttribute('aWt', new T.InterleavedBufferAttribute(ib, 4, 4, true)); }
    g.setIndex(new T.BufferAttribute(m.i32 ? new Uint32Array(buf, o + m.idx, m.i) : new Uint16Array(buf, o + m.idx, m.i), 1)); g.boundingBox = new T.Box3(new T.Vector3().fromArray(m.lo), new T.Vector3().fromArray(m.hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); H.model[k] = g; }
  return J.extra;
};

var scene = H.scene = new T.Scene(), camera = H.camera = new T.PerspectiveCamera(32, 1.6, 0.6, 1400);
/* layer 1 throws a shadow */
H.mesh = function (geo, mat, cast) { var m = new T.Mesh(geo.build ? geo.build() : geo, mat || H.MAT); if (cast !== false) m.layers.enable(1); scene.add(m); return m; };
H.inst = function (geo, mat, n, cast) { var m = new T.InstancedMesh(geo.build ? geo.build() : geo, mat || H.MAT, n); m.frustumCulled = false; if (cast !== false) m.layers.enable(1); m.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(m); return m; };
/* sends only the first n places of a buffer to the chip, and only when it is asked to. What was asked for and has not gone yet (its mesh was not drawn) goes with the next */
H.send = function (a, n) { var r = a._updateRange; n *= a.itemSize; if (n > r.count) r.count = n; a.needsUpdate = true; };          // three.js (r160) sets the count back to -1 once it has gone. Its newer list of ranges would make rubbish in every picture
var dummy = new T.Object3D(); dummy.rotation.order = 'YXZ';
H.ZERO = new T.Matrix4().makeScale(0, 0, 0);
H.trs = function (x, y, z, ry, rz, sx, sy, sz, rx) { dummy.position.set(x, y, z); dummy.rotation.set(rx || 0, ry || 0, rz || 0); dummy.scale.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz); dummy.updateMatrix(); return dummy.matrix; };

/* ---------- the key light's shadow: one map, one radius for each scene, held on whole texels ---------- */
var shCam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 700), shRT = null, shC = new T.Vector3(), shD = new T.Vector3(), shX = new T.Vector3(), shY = new T.Vector3(), shCol = new T.Color();
var shV = 'void main(){ vec4 p = vec4(position, 1.0);\n#ifdef RIG\nmat4 bm = uBone[int(aJ.x)] * aWt.x + uBone[int(aJ.y)] * aWt.y + uBone[int(aJ.z)] * aWt.z + uBone[int(aJ.w)] * aWt.w; p = bm * p;\n#endif\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\ngl_Position = projectionMatrix * viewMatrix * modelMatrix * p; }';
var shMat = new T.ShaderMaterial({ vertexShader: shV, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', colorWrite: false, side: T.DoubleSide }), shMatI = shMat.clone(), shMatB = shMat.clone(), swapped = [];   // one paint for each kind of mesh: three looks its program up again whenever one paint goes from kind to kind
H.shadowRig = function (mesh, bones, n) { mesh.userData.shMat = new T.ShaderMaterial({ defines: { RIG: n }, uniforms: { uBone: bones }, vertexShader: 'attribute vec4 aJ; attribute vec4 aWt; uniform mat4 uBone[RIG];\n' + shV, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', colorWrite: false, side: T.DoubleSide }); };
shCam.layers.set(1);
/* for the length of the pass a caster wears the plain depth paint and, when it has one, its simple twin (userData.shGeo). What cannot throw a shadow into the picture (H.casts, port.js) steps off the layer */
var nsw = 0, _c1 = new T.Vector3(); function dress(m) {
  if (!m.isMesh || !m.layers.isEnabled(1)) return; swapped[nsw++] = m; swapped[nsw++] = m.material; swapped[nsw++] = m.geometry; m.material = m.userData.shMat || (m.isInstancedMesh ? shMatI : m.isBatchedMesh ? shMatB : shMat); if (m.userData.shGeo) m.geometry = m.userData.shGeo;
  if (m.userData.nc !== undefined) { m.userData.n = m.count; m.count = m.userData.nc; if (!m.count) m.layers.disable(1); }
  if (H.casts && !m.isInstancedMesh && !m.isBatchedMesh && m.geometry.boundingSphere) { var b = m.geometry.boundingSphere, e = m.matrixWorld.elements; _c1.copy(b.center).applyMatrix4(m.matrixWorld); if (!H.casts(_c1.x, _c1.y, _c1.z, b.radius * Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]) + 0.3)) m.layers.disable(1); }
}
function shadowTarget() { var n = H.q.shadow; if (n && (!shRT || shRT.width !== n)) { if (shRT) shRT.dispose(); var dt = new T.DepthTexture(n, n, T.UnsignedIntType); dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter; shRT = new T.WebGLRenderTarget(n, n, { depthTexture: dt, generateMipmaps: false }); U.uSh.value = dt; U.uShT.value = 1 / n; } return shRT; }
H.shadowPass = function (renderer, focus, r) {
  var n = H.q.shadow; if (!n) { U.uShK.value = 0; return; }
  shadowTarget();
  shD.copy(U.uSun.value).normalize(); if (shD.y < 0.2) { shD.y = 0.2; shD.normalize(); }
  shX.set(shD.z, 0, -shD.x).normalize(); shY.crossVectors(shD, shX); var tx = 2 * r / n, a = Math.round(focus.dot(shX) / tx) * tx, b = Math.round(focus.dot(shY) / tx) * tx, c = focus.dot(shD);
  shC.set(0, 0, 0).addScaledVector(shX, a).addScaledVector(shY, b).addScaledVector(shD, c);
  shCam.left = -r; shCam.right = r; shCam.top = r; shCam.bottom = -r; shCam.near = 1; shCam.far = 260 + r * 2; shCam.position.copy(shC).addScaledVector(shD, 130 + r); shCam.up.copy(shY); shCam.lookAt(shC); shCam.updateProjectionMatrix(); shCam.updateMatrixWorld();
  U.uShM.value.multiplyMatrices(shCam.projectionMatrix, shCam.matrixWorldInverse); var hold = U.uSh.value; U.uShK.value = 0;
  nsw = 0; scene.traverseVisible(dress);
  var bg = scene.background; scene.background = null; renderer.setRenderTarget(shRT); renderer.clear(); renderer.render(scene, shCam); renderer.setRenderTarget(null); scene.background = bg;
  for (var i = 0; i < nsw; i += 3) { swapped[i].material = swapped[i + 1]; swapped[i].geometry = swapped[i + 2]; swapped[i].layers.enable(1); if (swapped[i].userData.nc !== undefined) swapped[i].count = swapped[i].userData.n; } U.uSh.value = hold; U.uShK.value = Math.max(0.02, tx * 1.6);
};

/* ---------- the film finish: soft focus behind and in front of the subject, a little halation, grade, grain ---------- */
var F = H.film = { grade: { value: new T.Vector4(1, 1.03, 0, 0.16) }, lift: { value: new T.Color(0.006, 0.008, 0.012) }, gain: { value: new T.Color(1, 1, 1) } }, rtA = null, rtB = null, rtC = null, rtD = null, quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.Camera(); quad.frustumCulled = false; qs.add(quad);
function pass(fs, u) { return new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 v; ' + fs }); }
/* 1: gather a disc at half size. Alpha holds sharpness (1 = in focus); a sharp thing never bleeds into the blur behind it */
var pBlur = pass('uniform sampler2D tA; uniform vec2 px; uniform float rad; void main(){ vec4 c0 = texture2D(tA, v); float b0 = 1.0 - c0.a, tw = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832; vec3 s = c0.rgb; float w = 1.0, mb = b0; for (int i = 0; i < 16; i++) { float k = sqrt((float(i) + 0.5) / 16.0), t = float(i) * 2.39996 + tw; vec2 o = vec2(cos(t), sin(t)) * k; vec4 c = texture2D(tA, v + o * px * rad); float b = 1.0 - c.a; float q = smoothstep(k - 0.25, k + 0.05, b) + 0.001; q *= 1.0 + 2.0 * dot(c.rgb, c.rgb) * 0.33; s += c.rgb * q; w += q; mb += b; } gl_FragColor = vec4(s / w, max(b0, mb / 17.0)); }', { tA: { value: null }, px: { value: new T.Vector2() }, rad: { value: 9 } });
var pSoft = pass('uniform sampler2D tA; uniform vec2 px; void main(){ vec4 b = texture2D(tA, v) * 0.16; for (int i = 0; i < 12; i++) { float q = float(i) * 2.39996, k = i < 5 ? 2.1 : 4.2; b += texture2D(tA, v + vec2(cos(q), sin(q)) * k * px) * 0.07; } gl_FragColor = b; }', { tA: { value: null }, px: { value: new T.Vector2() } });
var pGlow = pass('uniform sampler2D tA; uniform vec2 px; void main(){ vec3 s = vec3(0.0); float w = 0.0; for (int i = 0; i < 12; i++) { float k = sqrt((float(i) + 0.5) / 12.0), t = float(i) * 2.39996; vec3 c = texture2D(tA, v + vec2(cos(t), sin(t)) * k * px * 22.0).rgb; float l = max(c.r, max(c.g, c.b)); s += c * smoothstep(0.78, 1.0, l) * (1.2 - k); w += 1.2 - k; } gl_FragColor = vec4(s / w, 1.0); }', { tA: { value: null }, px: { value: new T.Vector2() } });
var pOut = pass('uniform sampler2D tA, tB, tC; uniform vec4 grade; uniform vec3 lift, gain; uniform float uT, uAsp, dof; float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); } void main(){ vec4 a = texture2D(tA, v); vec4 b = texture2D(tB, v); float k = smoothstep(0.08, 0.45, max(1.0 - a.a, (b.a - 0.12) * 0.9)) * dof; vec3 c = mix(a.rgb, b.rgb, k); vec3 g = texture2D(tC, v).rgb; c = 1.0 - (1.0 - c) * (1.0 - g * 0.42); float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, grade.y); c = c * gain + lift * (1.0 - c); c = mix(c, c * c * (3.0 - 2.0 * c), 0.16); vec2 q = (v - 0.5) * vec2(min(uAsp, 1.4), 1.0); c *= 1.0 - grade.w * smoothstep(0.35, 0.95, length(q)); c += (h(gl_FragCoord.xy + fract(uT) * 61.0) - 0.5) * 0.006; gl_FragColor = vec4(c * grade.x, 1.0); }', { tA: { value: null }, tB: { value: null }, tC: { value: null }, grade: F.grade, lift: F.lift, gain: F.gain, uT: U.uTime, uAsp: { value: 1 }, dof: { value: 1 } });
var _sz = new T.Vector2(), prev = new T.Vector4();
function filmTargets(renderer) {
  renderer.getDrawingBufferSize(_sz); var w = _sz.x, h = _sz.y;
  if (!rtA || rtA.width !== w || rtA.height !== h) { [rtA, rtB, rtC, rtD].forEach(function (r) { if (r) r.dispose(); }); rtA = new T.WebGLRenderTarget(w, h, { samples: 4, generateMipmaps: false }); renderer.properties.get(rtA).__ignoreDepthValues = true; rtB = new T.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }); rtD = new T.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false });  rtC = new T.WebGLRenderTarget(w >> 3, h >> 3, { depthBuffer: false }); }
  return rtA;
}
H.shot = function (renderer) {   // draw the scene to the screen, through the film when there is power for it
  if (!H.q.post) { U.uFocus.value.z = 0; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  filmTargets(renderer); var w = rtA.width, h = rtA.height;
  renderer.setRenderTarget(rtA); renderer.clear(); renderer.render(scene, camera);
  quad.material = pBlur; pBlur.uniforms.tA.value = rtA.texture; pBlur.uniforms.px.value.set(1 / h * h / w, 1 / h); pBlur.uniforms.rad.value = h * 0.0098; renderer.setRenderTarget(rtB); renderer.render(qs, qc);
  quad.material = pSoft; pSoft.uniforms.tA.value = rtB.texture; pSoft.uniforms.px.value.set(1 / (w >> 1), 1 / (h >> 1)); renderer.setRenderTarget(rtD); renderer.render(qs, qc);
  quad.material = pGlow; pGlow.uniforms.tA.value = rtD.texture; pGlow.uniforms.px.value.set(1 / w * 2, 1 / h * 2); renderer.setRenderTarget(rtC); renderer.render(qs, qc);
  quad.material = pOut; pOut.uniforms.tA.value = rtA.texture; pOut.uniforms.tB.value = rtD.texture; pOut.uniforms.tC.value = rtC.texture; pOut.uniforms.uAsp.value = w / h; pOut.uniforms.dof.value = U.uFocus.value.y > 0 ? 1 : 0; renderer.setRenderTarget(null); renderer.render(qs, qc);
};
H.dropFilm = function () { [rtA, rtB, rtC, rtD].forEach(function (r) { if (r) r.dispose(); }); rtA = rtB = rtC = rtD = null; if (shRT) { shRT.dispose(); shRT = null; } };
})();
