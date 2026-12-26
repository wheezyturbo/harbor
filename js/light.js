/* light.js : the colours of the day. H.light(u, storm) sets every light in the port: key, sky, bounce, haze, water, clouds, film.
   Each scene has two keys, its start and its end. Colours move between them; directions belong to the scene and change only at a whole u, where the picture is cut. */
(function () {
'use strict';
var H = window.HB, T = window.THREE; if (!T || !H.U) return;
var U = H.U, PI = Math.PI, smooth = H.smooth, lerp = H.lerp, sat = H.sat;
/* colour = [paint, strength]. sun = [bearing, height] of the light seen in the sky, lamp = the same for the key light */
var DAY = [
  { id: 'dawn', sun: [8, 6.5], lamp: [120, 25], cl: [0.40, 1.0, 1.25, 0, 3], disc: [1.75, 0.10],
    a: { key: [0xFFE2B8, 1.25], sky: [0xA9C6EE, 0.62], gnd: [0xA8B4D0, 0.50], hor: [0xFFE9CC, 0.55], fog: [0xCFE0EE, 0.92], fogS: [0xFFE7C2, 1.05], top: [0x4E93D6, 0.92], mid: [0xBFE0EE, 1.0], glow: [0xFFDDA6, 0.70], disk: [0xFFF6D8, 2.4], cl1: [0xFFF1DC, 1.08], cl2: [0x9CB4DC, 0.92], deep: [0x1F6FA6, 1], shal: [0x6CCFCB, 1], fogD: 0.0021, exp: 1.0, night: 0.30, clA: 0.9, veil: 0.05, glit: 1, wet: 0.1, sat: 1.10, vig: 0.05 },
    b: { key: [0xFFEBC8, 1.45], sky: [0xB4D2F4, 0.70], top: [0x3F8FDC, 0.95], fogD: 0.0017, night: 0.06, wet: 0 } },
  { id: 'yard', sun: [14, 22], lamp: [62, 40], cl: [0.44, 1.35, 1.15, 0, 11], disc: [1.3, 0.08],
    a: { key: [0xFFF1D6, 1.62], sky: [0xAFD0F6, 0.74], gnd: [0xC4C4C8, 0.60], hor: [0xEAF6FA, 0.62], fog: [0xCDE9F6, 0.98], fogS: [0xFFF3D6, 1.05], top: [0x2C82DE, 0.96], mid: [0xA6DDF4, 1.02], glow: [0xFFF0C8, 0.30], disk: [0xFFFBE8, 2.6], cl1: [0xFFFFFF, 1.15], cl2: [0x9CC0EA, 0.98], deep: [0x1579B4, 1], shal: [0x5CD6CE, 1], fogD: 0.0013, exp: 1.0, night: 0.0, clA: 1, veil: 0, glit: 1, wet: 0, sat: 1.12, vig: 0.04 },
    b: { key: [0xFFF3DC, 1.68], fogD: 0.0011 } },
  { id: 'ledger', sun: [30, 36], lamp: [50, 45], cl: [0.46, 1.45, 1.1, 0, 23], disc: [1.2, 0.08],
    a: { key: [0xFFF5E0, 1.72], sky: [0xACD0F8, 0.76], gnd: [0xC8C8CA, 0.62], hor: [0xEAF6FC, 0.64], fog: [0xCBE9F8, 1.0], fogS: [0xFDF6E0, 1.04], top: [0x2179DC, 0.96], mid: [0x9CDAF6, 1.04], glow: [0xFFF5DA, 0.20], disk: [0xFFFDF0, 2.6], cl1: [0xFFFFFF, 1.18], cl2: [0x98C0EE, 1.0], deep: [0x1275B2, 1], shal: [0x54D6CE, 1], fogD: 0.0010, exp: 1.0, night: 0, clA: 1, veil: 0, glit: 1, wet: 0, sat: 1.12, vig: 0.04 }, b: {} },
  { id: 'cranes', sun: [40, 42], lamp: [48, 46], cl: [0.48, 1.55, 1.0, 0, 37], disc: [1.2, 0.08],
    a: { key: [0xFFF6E4, 1.76], sky: [0xAACFF8, 0.78], gnd: [0xC8CACC, 0.62], hor: [0xEAF6FC, 0.64], fog: [0xC8E8F8, 1.0], fogS: [0xFBF6E4, 1.03], top: [0x1C74DA, 0.96], mid: [0x96D8F6, 1.04], glow: [0xFFF7E0, 0.18], disk: [0xFFFDF2, 2.6], cl1: [0xFFFFFF, 1.18], cl2: [0x96C0EE, 1.0], deep: [0x0F73B2, 1], shal: [0x50D8CE, 1], fogD: 0.0009, exp: 1.0, night: 0, clA: 1, veil: 0, glit: 1, wet: 0, sat: 1.12, vig: 0.04 }, b: {} },
  { id: 'breakwater', sun: [-62, 46], lamp: [38, 46], cl: [0.50, 1.6, 1.0, 0, 57], disc: [1.2, 0.08],
    a: { key: [0xFFF7E6, 1.76], sky: [0xACD2F8, 0.80], gnd: [0xA6CCD8, 0.62], hor: [0xEAF8FC, 0.64], fog: [0xC6E8F8, 1.0], fogS: [0xF8F6E8, 1.02], top: [0x1A72D8, 0.96], mid: [0x94D8F4, 1.04], glow: [0xFFF8E4, 0.18], disk: [0xFFFDF4, 2.5], cl1: [0xFFFFFF, 1.18], cl2: [0x94BEEC, 1.0], deep: [0x0E72B0, 1], shal: [0x4ED8CE, 1], fogD: 0.0010, exp: 1.0, night: 0, clA: 1, veil: 0, glit: 1, wet: 0, sat: 1.12, vig: 0.04 },
    b: { key: [0xFFF4DE, 1.60], top: [0x2C78CC, 0.90], fogD: 0.0012 } },
  { id: 'glass', sun: [100, 46], lamp: [86, 40], cl: [0.62, 1.45, 0.85, 0.20, 71], disc: [1.2, 0.3],
    a: { key: [0xFFF3D8, 1.62], sky: [0xAACDF2, 0.76], gnd: [0xBCC4CC, 0.58], hor: [0xE2EEF4, 0.60], fog: [0xBEDFEE, 0.96], fogS: [0xEFEAD4, 0.98], top: [0x2F78CC, 0.90], mid: [0x98D0EA, 0.98], glow: [0xF8EFCC, 0.18], disk: [0xFFF8E0, 1.4], cl1: [0xFBFBF6, 1.12], cl2: [0x86A8D4, 0.90], deep: [0x136A9E, 1], shal: [0x52C6BE, 1], fogD: 0.0012, exp: 1.0, night: 0.0, clA: 1, veil: 0.1, glit: 0.6, wet: 0, sat: 1.08, vig: 0.05 },
    b: { key: [0xEEF0D6, 1.16], sky: [0x86B0D6, 0.64], gnd: [0x88A0B4, 0.44], hor: [0xB4CCD0, 0.44], fog: [0x86B8CC, 0.70], fogS: [0xC8D8C8, 0.72], top: [0x2A5E92, 0.64], mid: [0x68A6C0, 0.72], cl1: [0xD0E0DC, 0.80], cl2: [0x4A6C90, 0.60], deep: [0x125A80, 1], shal: [0x48AEA6, 1], fogD: 0.0018, night: 0.20, veil: 0.4, glit: 0.1, sat: 1.12, vig: 0.05 } },
  { id: 'storm', sun: [92, 20], lamp: [215, 34], cl: [0.80, 1.5, 0.85, 0.20, 87], disc: [0.1, 0.1],
    a: { key: [0xD6EEF6, 1.12], sky: [0x7AA4DC, 0.56], gnd: [0x5C80A4, 0.38], hor: [0x8EC0D4, 0.34], fog: [0x4E7C98, 0.42], fogS: [0x7EA8B8, 0.48], top: [0x143A70, 0.44], mid: [0x3E88B0, 0.58], glow: [0x86D2DC, 0.24], disk: [0, 0], cl1: [0xB0D8E8, 0.62], cl2: [0x38699A, 0.54], deep: [0x0F4668, 1], shal: [0x38A8A4, 1], fogD: 0.0028, exp: 1.12, night: 0.55, clA: 1, veil: 0.2, glit: 0, wet: 0.7, sat: 1.10, vig: 0.12 }, b: {} },
  { id: 'clearing', sun: [60, 15], lamp: [52, 32], cl: [0.58, 1.5, 0.95, 0.30, 97], disc: [1.5, 0.25],
    a: { key: [0xFFE9C0, 1.42], sky: [0x92BAEA, 0.68], gnd: [0xA2ACBA, 0.52], hor: [0xE0DCC4, 0.48], fog: [0xA4CCDE, 0.82], fogS: [0xFBE4B4, 0.90], top: [0x2E76C0, 0.82], mid: [0x92CADF, 0.90], glow: [0xFFE2A4, 0.60], disk: [0xFFF0C8, 1.9], cl1: [0xFFF2D4, 1.0], cl2: [0x6088B4, 0.76], deep: [0x126494, 1], shal: [0x50C0B8, 1], fogD: 0.0020, exp: 1.0, night: 0.22, clA: 1, veil: 0.15, glit: 0.8, wet: 0.7, sat: 1.09, vig: 0.07 },
    b: { key: [0xFFEFCC, 1.62], sky: [0xA8CCF4, 0.72], gnd: [0xBCBCC2, 0.58], hor: [0xF2F2E4, 0.60], fog: [0xC6E4F0, 0.96], fogS: [0xFFF0CC, 1.04], top: [0x2A80DA, 0.94], mid: [0xA2DCF2, 1.02], glow: [0xFFECBC, 0.40], disk: [0xFFF8DC, 2.4], cl1: [0xFFFFFA, 1.14], cl2: [0x94B8E4, 0.96], deep: [0x1478B2, 1], shal: [0x58D4CC, 1], fogD: 0.0012, night: 0, veil: 0, glit: 1, wet: 0.2, sat: 1.12, vig: 0.04 } },
  { id: 'repaint', sun: [168, 19], lamp: [112, 32], cl: [0.44, 1.3, 1.15, 0, 113], disc: [1.5, 0.12],
    a: { key: [0xFFECC4, 1.62], sky: [0xA8CAF2, 0.72], gnd: [0xC6C0BC, 0.60], hor: [0xF8F0DC, 0.60], fog: [0xCCE4EE, 0.96], fogS: [0xFFECC4, 1.04], top: [0x2F84D8, 0.94], mid: [0xAEDCEE, 1.02], glow: [0xFFE6B0, 0.48], disk: [0xFFF6D4, 2.5], cl1: [0xFFFAEC, 1.12], cl2: [0x96B6E0, 0.96], deep: [0x1674AC, 1], shal: [0x5ED0C8, 1], fogD: 0.0012, exp: 1.0, night: 0, clA: 1, veil: 0, glit: 1, wet: 0, sat: 1.12, vig: 0.04 },
    b: { key: [0xFFE6B8, 1.56], night: 0.06 } },
  { id: 'evening', sun: [184, 3.2], lamp: [150, 22], cl: [0.44, 1.05, 1.1, 0.10, 131], disc: [1.7, 0.1],
    a: { key: [0xFFDCA6, 1.60], sky: [0x90B6EA, 0.74], gnd: [0x9CACD0, 0.58], hor: [0xFFE2B4, 0.50], fog: [0xA6C8DC, 0.78], fogS: [0xFFDCA0, 0.95], top: [0x2C74C6, 0.82], mid: [0x9AD2E0, 0.92], glow: [0xFFD890, 0.85], disk: [0xFFEEC0, 2.2], cl1: [0xFFECC6, 1.08], cl2: [0x86A6DA, 0.88], deep: [0x17608E, 1], shal: [0x5CBCBC, 1], fogD: 0.0016, exp: 1.0, night: 0.45, clA: 1, veil: 0, glit: 1, glowH: 7, wet: 0, sat: 1.10, vig: 0.06 },
    b: { key: [0xFBD29C, 1.30], sky: [0x7AA2DC, 0.66], gnd: [0x7C92C0, 0.50], hor: [0xE4CEB0, 0.44], fog: [0x86B0D0, 0.64], fogS: [0xF0CC98, 0.70], top: [0x1E559E, 0.62], mid: [0x76B0CE, 0.72], glow: [0xFFD088, 0.66], cl1: [0xF0CFA4, 0.76], cl2: [0x4C70AC, 0.60], night: 0.85, exp: 1.08 } },
  { id: 'night', sun: [8, 9.5], lamp: [118, 40], cl: [0.36, 1.1, 1.1, 0, 151], disc: [1.9, 0.05],
    a: { key: [0xB4D4FF, 0.52], sky: [0x5C86D0, 0.36], gnd: [0x486294, 0.24], hor: [0x7CA4D4, 0.18], fog: [0x2E5890, 0.34], fogS: [0x6C98C4, 0.36], top: [0x0E2658, 0.36], mid: [0x2C5C98, 0.40], glow: [0xB4D8F0, 0.16], disk: [0xFFFBE4, 1.6], cl1: [0x8CB0DC, 0.46], cl2: [0x244880, 0.34], deep: [0x0C3A6A, 1], shal: [0x2E8C9E, 1], fogD: 0.0012, exp: 1.10, night: 1, clA: 0.9, veil: 0, glit: 0.6, wet: 0, sat: 1.08, vig: 0.10, stars: 1 }, b: {} }
];
/* both ends of each scene, as plain numbers in linear light */
var CK = ['key', 'sky', 'gnd', 'hor', 'fog', 'fogS', 'top', 'mid', 'glow', 'disk', 'cl1', 'cl2', 'deep', 'shal'], NK = ['fogD', 'exp', 'night', 'clA', 'veil', 'glit', 'wet', 'sat', 'vig', 'stars', 'glowH'], S = H.skyU, E = H.seaU;
var DST = [U.uKey, U.uSky, U.uGnd, U.uHor, U.uFog, U.uFogS, S.uTop, S.uMid, S.uGlow, S.uDiscC, S.uCl1, S.uCl2, E.uDeep, E.uShal];
DAY.forEach(function (d) { d.P = [d.a, d.b].map(function (k) { var o = new Float32Array(CK.length * 3 + NK.length); CK.forEach(function (n, i) { var v = k[n] || d.a[n], c = H.lin(v[0], v[1]); o[i * 3] = c.r; o[i * 3 + 1] = c.g; o[i * 3 + 2] = c.b; }); NK.forEach(function (n, i) { var v = k[n] === undefined ? d.a[n] : k[n]; o[CK.length * 3 + i] = v || 0; }); return o; });
  var v = function (p) { var a = p[0] * PI / 180, e = p[1] * PI / 180; return new T.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); }; d.vs = v(d.sun); d.vl = v(d.lamp); });
H.DAY = DAY;
H.stormAt = function (u) { return smooth(5.15, 5.98, u) * (1 - smooth(6.99, 7.45, u)); };
var last = -1, _a, _b, _f, _j; function g(q) { return lerp(_a[_j + q], _b[_j + q], _f); }
H.light = function (u, storm) {
  if (storm === undefined) storm = H.stormAt(u); var n = Math.max(0, Math.min(DAY.length - 1, Math.floor(u + 1e-6))), d = DAY[n], f = sat(u - n), a = d.P[0], b = d.P[1], i, j; f = n === 5 ? smooth(0.12, 0.92, f) : n === 7 ? smooth(0.05, 0.6, f) : f;
  for (i = 0; i < DST.length; i++) { j = i * 3; DST[i].value.setRGB(lerp(a[j], b[j], f), lerp(a[j + 1], b[j + 1], f), lerp(a[j + 2], b[j + 2], f)); }
  _a = a; _b = b; _f = f; _j = DST.length * 3;
  U.uFogD.value = g(0); U.uExp.value = g(1); U.uNight.value = g(2); S.uClA.value = g(3); S.uVeil.value = g(4); E.uGlit.value = g(5); U.uWet.value = Math.max(g(6), smooth(0.5, 0.95, storm)); H.film.grade.value.y = g(7); H.film.grade.value.w = g(8); S.uStars.value = g(9); S.uGlowH.value = g(10);
  U.uSun.value.copy(d.vl); S.uSunV.value.copy(d.vs); U.uStorm.value = storm; S.uDrift.value = U.uTime.value * 0.00012 + U.uStT.value * 0.0009;
  E.uAmp.value = 0.22 + storm * 2.7; E.uSwell.value = 0.5 + storm * 10.5;
  if (n !== last) { last = n; var C = H.clouds, c = d.cl; C.id = d.id; C.cover = c[0]; C.tall = c[1]; C.size = c[2]; C.storm = c[3]; C.seed = c[4]; var s = d.vs.y > 0.05 ? d.vs : d.vl; C.lx = s.x; C.ly = Math.max(0.1, s.y); C.lz = s.z; var r = d.disc[0] * PI / 180; S.uDisc.value.set(Math.cos(r), Math.sin(r) * r * d.disc[1]); }
  return d;
};
})();
