/* unpack.js : opens a pack of models. Runs in a worker (js/load.js starts it) or, when there is none, on the page. Written by tools/pack.js; both walk over a model in the same way, so the order need not be stored.
   A model is rebuilt triangle by triangle: each new one hangs on an edge of an earlier one. A new point is guessed (the fourth corner of a parallelogram), its normal is worked out from the faces round it, its paint is that of its neighbour,
   and the file holds only by how much each guess was wrong. Only + - * / and square roots are used, which give the same bits on every machine. */
(function (g) {
'use strict';
var SEED = 0, NEW = 1, RIGHT = 2, LEFT = 3, OTHER = 4;                 // how a triangle hangs on: not at all, with a new point, with the next or the last point along the rim, with some other point
/* which directed edges are taken: a small hash table */
function Edges(tris) { var n = 64; while (n < tris * 6) n *= 2; this.m = n - 1; this.t = new Uint32Array(n); }
Edges.prototype.has = function (a, b) { var k = a * 65536 + b + 1, i = (Math.imul(k, 0x9E3779B1) >>> 7) & this.m, t = this.t; while (t[i]) { if (t[i] === k) return true; i = (i + 1) & this.m; } return false; };
Edges.prototype.add = function (a, b) { var k = a * 65536 + b + 1, i = (Math.imul(k, 0x9E3779B1) >>> 7) & this.m, t = this.t; while (t[i]) { if (t[i] === k) return; i = (i + 1) & this.m; } t[i] = k; };
/* the normals as the faces tell them. how: 0 every face by its size, 1 every face alike, 2 every face by its angle at the point. of = which sum a corner adds to, n = how many sums */
function guessNormals(P, S, at, of, n, how) {
  var N = new Float64Array(n * 3), i, j, sx = S[0], sy = S[1], sz = S[2], X = new Float64Array(9), out = new Int8Array(n * 3);
  for (i = 0; i < at.length; i += 3) {
    for (j = 0; j < 3; j++) { var p = at[i + j] * 3; X[j * 3] = P[p] * sx; X[j * 3 + 1] = P[p + 1] * sy; X[j * 3 + 2] = P[p + 2] * sz; }
    var ax = X[3] - X[0], ay = X[4] - X[1], az = X[5] - X[2], bx = X[6] - X[0], by = X[7] - X[1], bz = X[8] - X[2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-12) continue;
    if (how) { x /= l; y /= l; z /= l; }
    for (j = 0; j < 3; j++) {
      var o = of[i + j] * 3, w = 1; if (how === 2) { var a = j * 3, b = (j + 1) % 3 * 3, c = (j + 2) % 3 * 3, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2], k = Math.sqrt((ux * ux + uy * uy + uz * uz) * (vx * vx + vy * vy + vz * vz)); w = k > 0 ? arc((ux * vx + uy * vy + uz * vz) / k) : 0; }
      N[o] += x * w; N[o + 1] += y * w; N[o + 2] += z * w;
    }
  }
  for (i = 0; i < n; i++) { x = N[i * 3]; y = N[i * 3 + 1]; z = N[i * 3 + 2]; l = Math.sqrt(x * x + y * y + z * z); if (l > 1e-12) { l = 127 / l; out[i * 3] = Math.round(x * l); out[i * 3 + 1] = Math.round(y * l); out[i * 3 + 2] = Math.round(z * l); } else out[i * 3 + 2] = 127; }
  return out;
}
function arc(c) { var s = c < 0 ? -c : c, r = s > 1 ? 0 : Math.sqrt(1 - s) * (1.5707288 + s * (-0.2121144 + s * (0.0742610 - s * 0.0187293))); return c < 0 ? 3.14159265 - r : r; }
/* a normal is one long, so two of its numbers give the third but for its last bit */
function third(u, v, neg) { var r = 16129 - u * u - v * v; r = r > 0 ? Math.round(Math.sqrt(r)) : 0; return neg ? -r : r; }

/* streams: one after the other in the file, two byte ones as a plane of low and a plane of high bytes */
var NAMES = ['pal', 'how', 'far', 'who', 'px', 'py', 'pz', 'paint', 'ao', 'wear', 'nu', 'nv', 'nw', 'tu', 'tv', 'tw', 'tk', 'j0', 'j1', 'j2', 'j3', 'w0', 'w1', 'w2', 'w3'], WIDE = { far: 1, px: 1, py: 1, pz: 1, paint: 1 };
function Reader(b, p, n) { this.b = b; this.p = p; this.h = p + n; this.n = n; }
Reader.prototype.u8 = function () { return this.b[this.p++]; };
Reader.prototype.s8 = function () { var z = this.b[this.p++]; return (z >> 1) ^ -(z & 1); };
Reader.prototype.u16 = function () { return this.b[this.p++] | this.b[this.h++] << 8; };
Reader.prototype.s16 = function () { var z = this.b[this.p++] | this.b[this.h++] << 8; return (z >> 1) ^ -(z & 1); };

/* src = the file, gzip already opened. Hands each model to `give` as plain arrays. Returns a step function: call it until it answers false, one model a time */
function open(src, give) {
  var n = new DataView(src.buffer, src.byteOffset).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(src.subarray(4, 4 + n))), p = 4 + n, R = {}, at = 0;
  NAMES.forEach(function (k, i) { var c = J.s[i]; R[k] = new Reader(src, p, c); p += WIDE[k] ? c * 2 : c; });
  return function () { if (at >= J.m.length) return false; give(model(J.m[at++], R)); return at < J.m.length; };
}
function model(m, R) {
  var T = m.t, NV = m.v, NP = m.p, E = new Edges(T), P = new Int32Array(NP * 3), at = new Uint32Array(T * 3), ix = NV > 65535 ? new Uint32Array(T * 3) : new Uint16Array(T * 3), nxt = new Int32Array(NP), prv = new Int32Array(NP);
  var of = new Uint32Array(NV), head = new Int32Array(NP).fill(-1), more = new Int32Array(NV).fill(-1), paint = new Uint16Array(NV), col = new Uint8Array(NV * 4), msk = new Uint8Array(NV * 4), skin = m.skin ? new Uint8Array(NV * 8) : null, pal = new Uint8Array(m.pal * 6);
  var np = 0, nv = 0, t = 0, last = 0, stack = new Uint32Array(T * 3 + 9), sp = 0, i, k;                                         // stack: corners whose edge (to the next corner) is still open
  for (k = 0; k < 6; k++) for (i = 0; i < m.pal; i++) pal[i * 6 + k] = (i ? pal[i * 6 - 6 + k] : 0) + R.pal.u8();
  function point(x, y, z) { P[np * 3] = x + R.px.s16() & 65535; P[np * 3 + 1] = y + R.py.s16() & 65535; P[np * 3 + 2] = z + R.pz.s16() & 65535; return np++; }
  /* the vertex at corner c, which stands on point q. near = the vertex the neighbour uses there, or -1; ga, gb = two vertices to guess the shade from */
  function vertex(c, q, near, ga, gb) {
    var v = head[q], s; if (v >= 0) { s = R.who.u8(); if (s !== 1) { if (s === 0) { if (near >= 0) v = near; } else for (s -= 2; s > 0; s--) v = more[v]; ix[c] = v; last = v; return v; } }
    var h = v, e = nv++; of[e] = q; more[e] = h; head[q] = e; ix[c] = e; var pt = R.paint.u16(); pt = pt ? pt - 1 : nv > 1 ? paint[last] : 0; paint[e] = pt; last = e; pt *= 6; var o = e * 4;
    col[o] = pal[pt]; col[o + 1] = pal[pt + 1]; col[o + 2] = pal[pt + 2]; msk[o + 1] = pal[pt + 3]; msk[o + 2] = pal[pt + 4]; msk[o + 3] = pal[pt + 5]; if (h >= 0) ga = gb = h;
    col[o + 3] = qu((ga < 0 ? 0 : unq(col[ga * 4 + 3], m.qa) + unq(col[gb * 4 + 3], m.qa) >> 1) + R.ao.s8(), m.qa); msk[o] = qu((ga < 0 ? 0 : unq(msk[ga * 4], m.qw) + unq(msk[gb * 4], m.qw) >> 1) + R.wear.s8(), m.qw);
    if (skin) for (s = 0; s < 8; s++) skin[e * 8 + s] = (ga < 0 ? 0 : skin[ga * 8 + s]) + R[s < 4 ? 'j' + s : 'w' + (s - 4)].u8();
    return e;
  }
  function rim(a, b) { nxt[a] = b; prv[b] = a; }
  while (t < T) {
    if (!sp) { var c = t * 3, q0 = np ? np - 1 : -1, x0 = np ? P[q0 * 3] : 0, y0 = np ? P[q0 * 3 + 1] : 0, z0 = np ? P[q0 * 3 + 2] : 0, lv = nv - 1; for (i = 0; i < 3; i++) { k = R.far.u16(); if (k) at[c + i] = np - k; else { at[c + i] = point(x0, y0, z0); } k = at[c + i] * 3; x0 = P[k]; y0 = P[k + 1]; z0 = P[k + 2]; }
      for (i = 0; i < 3; i++) lv = vertex(c + i, at[c + i], -1, lv, lv); hang(c); t++; continue; }
    k = stack[--sp]; var ka = k, kb = k - k % 3 + (k + 1) % 3, kc = k - k % 3 + (k + 2) % 3, a = at[ka], b = at[kb], x; if (E.has(b, a)) continue; var s = R.how.u8(); if (s === SEED) continue;
    if (s === NEW) { x = at[kc]; x = point(P[a * 3] + P[b * 3] - P[x * 3], P[a * 3 + 1] + P[b * 3 + 1] - P[x * 3 + 1], P[a * 3 + 2] + P[b * 3 + 2] - P[x * 3 + 2]); } else x = s === RIGHT ? nxt[b] : s === LEFT ? prv[a] : np - R.far.u16();
    c = t * 3; at[c] = b; at[c + 1] = a; at[c + 2] = x; last = ix[kb]; var vb = vertex(c, b, ix[kb], -1, -1), va = vertex(c + 1, a, ix[ka], -1, -1); vertex(c + 2, x, -1, va, vb); if (s !== LEFT) rim(a, x); if (s !== RIGHT) rim(x, b);
    E.add(b, a); E.add(a, x); E.add(x, b); stack[sp++] = c + 2; stack[sp++] = c + 1; t++;
  }
  function hang(c) { var a = at[c], b = at[c + 1], x = at[c + 2]; E.add(a, b); E.add(b, x); E.add(x, a); rim(a, b); rim(b, x); rim(x, a); stack[sp++] = c + 2; stack[sp++] = c + 1; stack[sp++] = c; }
  var S = m.sc, pos = new Float32Array(NV * 3), nrm = new Int8Array(NV * 4), G = guessNormals(P, S, at, ix, NV, m.nh), tan = null, L = m.lo; normals(nrm, G, null, NV, R.nu, R.nv, R.nw);
  for (i = 0; i < NV; i++) { k = of[i] * 3; pos[i * 3] = L[0] + P[k] * S[0]; pos[i * 3 + 1] = L[1] + P[k + 1] * S[1]; pos[i * 3 + 2] = L[2] + P[k + 2] * S[2]; }
  if (m.tan) { tan = new Int8Array(NV * 4); G = m.tan === 1 ? guessNormals(P, S, at, at, NP, 2) : new Int8Array(NP * 3); normals(tan, G, of, NV, R.tu, R.tv, R.tw); for (i = 0; i < NV; i++) tan[i * 4 + 3] = R.tk.u8(); }
  return { name: m.n, lo: m.lo, hi: m.hi, pos: pos, nrm: nrm, col: col, msk: msk, tan: tan, skin: skin, idx: ix };
}
function unq(v, q) { return (v + (q >> 1)) / q | 0; }
function qu(l, q) { l = (l & 255) * q; return l > 255 ? 255 : l; }
function normals(out, G, of, n, ru, rv, rw) {
  for (var i = 0; i < n; i++) { var o = (of ? of[i] : i) * 3, x = G[o], y = G[o + 1], z = G[o + 2], ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, az = z < 0 ? -z : z, k = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2, u = G[o + (k + 1) % 3] + ru.s8() << 24 >> 24, v = G[o + (k + 2) % 3] + rv.s8() << 24 >> 24;
    out[i * 4 + k] = third(u, v, G[o + k] < 0) + rw.s8(); out[i * 4 + (k + 1) % 3] = u; out[i * 4 + (k + 2) % 3] = v; }
}
g.HBpack = { open: open, Edges: Edges, guessNormals: guessNormals, third: third, NAMES: NAMES, WIDE: WIDE };
/* in a worker: one message in (a file, still in gzip), one message out for each model, then one that says done */
if (typeof WorkerGlobalScope !== 'undefined' && g instanceof WorkerGlobalScope) g.onmessage = function (e) {
  var id = e.data.id; Promise.resolve(e.data.gz ? new Response(new Blob([e.data.b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : e.data.b).then(function (b) {
    var list = [], step = open(new Uint8Array(b), function (m) { list.push(m); }); while (step()); var buf = []; list.forEach(function (m) { ['pos', 'nrm', 'col', 'msk', 'tan', 'skin', 'idx'].forEach(function (k) { if (m[k]) buf.push(m[k].buffer); }); }); g.postMessage({ id: id, list: list }, buf);
  }).catch(function (x) { g.postMessage({ id: id, bad: String(x && x.message || x) }); });
};
})(typeof self !== 'undefined' ? self : globalThis);
