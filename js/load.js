/* load.js : brings the models. Fetches the packs, has them opened in a worker (js/unpack.js) so that the page stays smooth, and on the page itself, a model at a time, when no worker will run: an old browser, or a frame that forbids them. */
(function () {
'use strict';
var H = window.HB, T = window.THREE; if (!H) return;
var CODE = 'js/unpack.js', LATE = 6000, hands = [], jobs = {}, no = 0, given = false;
function breathe() { return new Promise(function (ok) { setTimeout(ok, 0); }); }                                                    // the browser may draw or answer a finger in between. Not a wait for the next frame: that would cost more time than the work
H.breathe = breathe;
/* does work() until it answers false, in pieces of a few milliseconds */
H.bits = function (work, ms) { var t0 = performance.now(); while (work()) if (performance.now() - t0 > (ms || 10)) return breathe().then(function () { return H.bits(work, ms); }); return Promise.resolve(); };
/* two workers: the port is as large as the rest together. A worker that can't be started from the file is tried once more from its text; after that nobody asks again */
function hire(src, second) {
  var w; try { w = new Worker(src); } catch (e) { w = null; } if (!w) { if (second) quit(); else plead(); return; }
  w.onmessage = function (e) { var j = jobs[e.data.id]; if (!j) return; delete jobs[e.data.id]; if (e.data.bad) j.no(new Error(e.data.bad)); else j.ok(e.data.list); };
  w.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); if (hands.indexOf(w) < 0) return; hands.splice(hands.indexOf(w), 1); w.terminate(); if (second) quit(); else if (!hands.length) plead(); }; hands.push(w);
}
function plead() { if (plead.done) return; plead.done = true; fetch(CODE).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (s) { var u = URL.createObjectURL(new Blob([s], { type: 'text/javascript' })); hire(u, true); Object.keys(jobs).forEach(function (k) { send(jobs[k]); }); }).catch(quit); }
function quit() { given = true; hands.forEach(function (w) { w.terminate(); }); hands = []; Object.keys(jobs).forEach(function (k) { var j = jobs[k]; delete jobs[k]; here(j.b).then(j.ok, j.no); }); }
function send(j) { if (hands.length) hands[j.id % hands.length].postMessage({ id: j.id, b: j.b, gz: gz(j.b) }); }          // a copy goes, so that the page still has the file if the worker is lost
function gz(b) { var u = new Uint8Array(b, 0, 2); return u[0] === 31 && u[1] === 139; }                                    // a server may already have opened the gzip
function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error(src)); }; document.head.appendChild(s); }); }
/* the same work on the page */
var code = null; function here(b) {
  return (code = code || (window.HBpack ? Promise.resolve() : script(CODE))).then(function () { return gz(b) ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; }).then(function (a) { var list = [], step = window.HBpack.open(new Uint8Array(a), function (m) { list.push(m); }); return H.bits(step).then(function () { return list; }); });
}
function work(b) { return new Promise(function (ok, no) { if (given || !window.Worker) { here(b).then(ok, no); return; } var j = { id: no9(), b: b, ok: ok, no: no }; jobs[j.id] = j; send(j); setTimeout(function () { if (jobs[j.id]) quit(); }, LATE); }); }
function no9() { return no++; }
/* fetches files and answers a list of promises, one for each: the models in it, as plain arrays */
H.fetchPacks = function (urls) { if (window.Worker && !hands.length && !given) { hire(CODE); if (hands.length) hire(CODE); } return urls.map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); }).then(work); }); };
H.dismiss = function () { given = true; hands.forEach(function (w) { w.terminate(); }); hands = []; };
/* a model from the packs becomes a geometry. The arrays are used as they are */
H.adopt = function (m) {
  var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(m.nrm, 4), 3, 0, true)); g.setAttribute('color', new T.BufferAttribute(m.col, 4, true)); g.setAttribute('aMask', new T.BufferAttribute(m.msk, 4, true)); if (m.tan) g.setAttribute('aTan', new T.BufferAttribute(m.tan, 4, true));
  if (m.skin) { var ib = new T.InterleavedBuffer(m.skin, 8); g.setAttribute('aJ', new T.InterleavedBufferAttribute(ib, 4, 0, false)); g.setAttribute('aWt', new T.InterleavedBufferAttribute(ib, 4, 4, true)); }
  g.setIndex(new T.BufferAttribute(m.idx, 1)); g.boundingBox = new T.Box3(new T.Vector3().fromArray(m.lo), new T.Vector3().fromArray(m.hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()); H.model[m.name] = g;
};
})();
