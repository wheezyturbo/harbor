/* load.js : brings the models. Each file is gzip over differences, byte plane by byte plane (tools/pack.py); this puts the numbers back exactly as they were. */
(function () {
'use strict';
var H = window.HB; if (!H) return;
function plain(src) { // -> the packs inside one file, as they left the workshop
  var n = new DataView(src.buffer, src.byteOffset).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(src.subarray(4, 4 + n))), p = 4 + n;
  return J.map(function (f) {
    var out = new Uint8Array(f.n), o = 0; f.c.forEach(function (c) {
      var len = c[0], s = c[1], i, k, a, m, q, z; if (!c[2]) out.set(src.subarray(p, p + len), o);
      else if (c[2] === 1) { m = len / s; for (k = 0; k < s; k++) { a = 0; q = o + k; z = p + k * m; for (i = 0; i < m; i++, q += s) out[q] = a = (a + src[z + i]) & 255; } }
      else { m = len / 2 / s; var hi = p + len / 2, w; for (k = 0; k < s; k++) { a = 0; q = o + k * 2; z = k * m; for (i = 0; i < m; i++, q += s * 2) { w = src[p + z + i] | src[hi + z + i] << 8; a = (a + ((w >> 1) ^ -(w & 1))) & 65535; out[q] = a & 255; out[q + 1] = a >> 8; } } }
      o += len; p += len; }); return out.buffer;
  });
}
H.plain = plain;
/* fetches one file and hands over its packs. seen(bytes) tells how it goes */
H.fetchPack = function (url) {
  return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); }).then(function (b) {
    var u = new Uint8Array(b); if (u[0] !== 31 || u[1] !== 139) return u;                          // a server may already have opened the gzip
    if (!window.DecompressionStream) throw new Error('no gzip here'); return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(function (a) { return new Uint8Array(a); });
  }).then(plain);
};
})();
