/* atlas.js : everything written on a wall or a board, drawn once on one sheet and laid on the models as clean sign-painter's paint. */
(function () {
'use strict';
var H = window.HB, T = window.THREE; if (!T || !H.mat) return;
var S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; var g = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.minFilter = T.LinearMipmapLinearFilter; tex.anisotropy = 8; tex.premultiplyAlpha = false;
H.atlasU = { uAtlas: { value: tex } };
var R = {}, x = 0, y = 0, rowH = 0, LIST = [], CREAM = '#FFF6E2', INK = '#1E3A44', RED = '#A5402E';
/* a painted word: name, words, ink, ground (null = straight on the wall), height in sheet pixels */
function word(name, txt, ink, bg, h, font) { LIST.push([name, txt, ink, bg, h, font || '800']); }
word('yard', 'BUILD YARD', CREAM, null, 70); word('registry', 'REGISTRY', CREAM, null, 76); word('postgres', 'POSTGRES DRY STORE', CREAM, null, 50); word('kafka', 'KAFKA ROPEWORKS', INK, null, 50);
word('etcd', 'ETCD & SONS', CREAM, null, 50); word('nats', 'NATS POSTAL', INK, null, 50); word('go', 'GO BUILD ./...', CREAM, null, 50); word('ice', 'COLD STARTS ICE CO.', INK, null, 46);
word('latest', 'NO “LATEST” TAGS PAST THIS POINT', INK, null, 44); word('days', 'DAYS SINCE LAST PAGE: 0', CREAM, null, 44);
word('vet', 'VET', INK, null, 60); word('test', 'TEST', INK, null, 60); word('scan', 'SCAN', INK, null, 60); word('failed', 'FAILED', CREAM, null, 56); word('sign', 'SIGN', INK, null, 60);
word('ledger', 'LEDGER', CREAM, null, 70); word('bang', '!', RED, null, 96, '900');
/* the box that passes the lens between chapters carries the hour */
var HOURS = H.HOURS = ['05:40', '06:10', '07:30', '08:45', '10:30', '13:00', '14:20', '14:40', '17:00', '18:30', '21:00']; HOURS.forEach(function (h, i) { word('h' + i, h, CREAM, null, 92, '800'); });
function paint() {
  g.clearRect(0, 0, S, S); x = y = 4; rowH = 0; g.textBaseline = 'middle';
  LIST.forEach(function (w) {
    var h = w[4]; g.font = w[5] + ' ' + Math.round(h * 0.94) + 'px "Big Shoulders Display", "Arial Narrow", sans-serif'; var tw = Math.ceil(g.measureText(w[1]).width), W = tw + 10;
    if (x + W > S - 4) { x = 4; y += rowH + 8; rowH = 0; } g.fillStyle = w[2]; g.fillText(w[1], x + 5, y + h * 0.54);
    var r = R[w[0]] = R[w[0]] || {}; r.u0 = x / S; r.u1 = (x + W) / S; r.v0 = 1 - (y + h) / S; r.v1 = 1 - y / S; r.asp = W / h; x += W + 8; rowH = Math.max(rowH, h);
  });
  if (y + rowH > S) console.warn('atlas is full'); lay(still); own.forEach(function (o) { lay(o); }); tex.needsUpdate = true;
}
var mat = H.ATLAS = H.mat({ DECAL: '0.0', DET: '0.3', BUMP: '0.0', BRUSH: '0.15', FRAG_BODY: '{ float mx = max(alb.r, max(alb.g, alb.b)); if (mx > 0.30) alb *= (0.30 + 0.34 * (mx - 0.30) / (mx + 0.12)) / mx; }', FRAG_LAST: 'c += alb * vec3(1.0, 0.68, 0.36) * uNight * 0.85;' }, H.atlasU, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
/* a set of signs in one mesh */
function sheet(n, parent) {
  var q = new T.BufferGeometry(), k = [], i; q.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 12), 3)); q.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 12), 3)); q.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 8), 2)); q.setAttribute('color', new T.BufferAttribute(new Uint8Array(n * 16).fill(255), 4, true)); var mk = new Uint8Array(n * 16); for (i = 0; i < n * 4; i++) { mk[i * 4] = 60; mk[i * 4 + 1] = 190; } q.setAttribute('aMask', new T.BufferAttribute(mk, 4, true));
  for (i = 0; i < n; i++) k.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 2, i * 4 + 3, i * 4 + 1); q.setIndex(k); var m = new T.Mesh(q, mat); m.renderOrder = 2; m.frustumCulled = false; (parent || H.scene).add(m); return { m: m, at: [], n: n };
}
var still = sheet(24), own = [], _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ'), _v = new T.Vector3(), _p = new T.Vector3(), _o = new T.Vector3(1, 1, 1);
function lay(o) {
  var P = o.m.geometry.attributes.position, N = o.m.geometry.attributes.normal, V = o.m.geometry.attributes.uv; o.at.forEach(function (s, i) {
    var r = R[s[0]], h = s[1], w = h * r.asp; _m.compose(_p.set(s[2], s[3], s[4]), _q.setFromEuler(_e.set(s[6] || 0, s[5] || 0, 0)), _o);
    for (var c = 0; c < 4; c++) { _v.set((c & 1 ? 0.5 : -0.5) * w, (c & 2 ? -0.5 : 0.5) * h, 0).applyMatrix4(_m); P.setXYZ(i * 4 + c, _v.x, _v.y, _v.z); _v.set(0, 0, 1).applyQuaternion(_q); N.setXYZ(i * 4 + c, _v.x, _v.y, _v.z); V.setXY(i * 4 + c, c & 1 ? r.u1 : r.u0, c & 2 ? r.v0 : r.v1); }
  }); P.needsUpdate = N.needsUpdate = V.needsUpdate = true; o.m.geometry.setDrawRange(0, o.at.length * 6);
}
/* a sign: word, height in units, where, which way it faces (ry), optional parent. Signs with no parent share one mesh */
H.sign = function (name, h, px, py, pz, ry, parent, opt) { var o = parent ? sheet(1, parent) : still; if (parent) own.push(o); o.at.push([name, h, px, py, pz, ry || 0, (opt && opt.rx) || 0]); return o.m; };
/* change the word on a sign that has a mesh of its own */
H.reword = function (mesh, name, h) { own.forEach(function (o) { if (o.m === mesh) { o.at[0][0] = name; if (h) o.at[0][1] = h; lay(o); } }); };
H.wordAsp = function (n) { return R[n].asp; };
H.paintSigns = paint;
})();
