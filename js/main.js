/* main.js : the page round the film. Scroll -> u (chapter + fraction, engine.js) -> which shot, which words, which box passes the lens. */
(function () {
'use strict';
var H = window.HB || {}, T = window.THREE, root = document.documentElement, sat = H.sat, lerp = H.lerp; root.classList.remove('no-js');
var $ = function (i) { return document.getElementById(i); }, all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
var store = { get: function (k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} } };
var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false }, saved = store.get('harbour-motion'), wantFilm = saved ? saved === 'on' : !mq.matches, arg = window.location.search + window.location.hash, asked = saved === 'on' || /[?&#]tier=/.test(arg);          // asked: the reader wants the film, whatever it costs
var sections = all('.ch'), N = sections.length, canvas = $('sea'), poster = $('poster'), btn = $('motion'), clockEl = $('clock'), actualEl = $('actual'), ledgerEl = $('ledger'), tagsEl = $('tags'), staff = all('.staff a');

/* ---------- copy the address: works with or without the film ---------- */
(function () {
  var b = $('copy'), out = $('copied'), addr = $('email') ? $('email').textContent.trim() : ''; if (!b) return;
  b.addEventListener('click', function () {
    var done = function (ok) { out.textContent = ok ? 'Copied.' : 'Select the address and copy it.'; setTimeout(function () { out.textContent = ''; }, 2600); };
    var old = function () { try { var ta = document.createElement('textarea'); ta.value = addr; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); document.body.removeChild(ta); b.focus(); done(ok); } catch (e) { done(false); } };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(addr).then(function () { done(true); }, old); else old();
  });
})();
function label(on, text) { btn.setAttribute('aria-pressed', on ? 'true' : 'false'); btn.querySelector('span').textContent = text || (on ? 'on' : 'off'); }
/* the story as pages, with a photograph of each scene */
function pages(why) { H.paused = true; root.classList.remove('film', 'shown', 'lost', 'loading', 'lift'); root.classList.add('calm'); if (why) { btn.disabled = true; label(false, 'unavailable'); } }

/* ---------- a drawing context, or pages ---------- */
var R = null, TIER = 2, SOFT = false;
function context() {
  if (R) return true; if (!T || !H.mat || !HB.Engine || !window.fetch || !window.DecompressionStream) return false;
  TIER = tierOf(); if (SOFT && !asked) return false; try { R = new T.WebGLRenderer({ canvas: canvas, antialias: TIER < 2, alpha: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { R = null; return false; }
  if (!R.capabilities.isWebGL2) { R.dispose(); R = null; return false; } T.ColorManagement.enabled = false; R.outputColorSpace = T.LinearSRGBColorSpace; R.shadowMap.enabled = false; R.info.autoReset = false; R.setClearColor(0x16323A, 1); return true;
}
/* how rich the picture is. Decided once, before anything is drawn; after that only the resolution moves (engine.js) */
function tierOf() {
  var name = '', t = 2, cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4, m = /[?&#]tier=([0-3])/.exec(arg); if (m) return +m[1];
  try { var gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), lame = !gl; if (lame) gl = document.createElement('canvas').getContext('webgl2'); var ex = gl.getExtension('WEBGL_debug_renderer_info'); name = String(gl.getParameter(ex ? ex.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); ex = gl.getExtension('WEBGL_lose_context'); if (ex) ex.loseContext(); SOFT = /swiftshader|llvmpipe|basic render|softpipe|software/i.test(name) || (lame && !/intel|nvidia|geforce|radeon|amd|adreno|mali|apple|powervr|xclipse/i.test(name)); } catch (e) {}          // SOFT: no graphics chip behind it, the processor paints every pixel
  if (/apple m|rtx|radeon (rx|pro)|geforce gtx 1[06-9]|arc a/i.test(name)) t = 3; else if (SOFT) t = 0;
  else if (/adreno[^0-9]*([0-9]+)/i.test(name)) { var a = +RegExp.$1; t = a >= 640 && a < 1000 ? 2 : a >= 610 ? 1 : 0; } else if (/mali-(g|t)([0-9]+)/i.test(name)) { var g = +RegExp.$2; t = RegExp.$1 === 't' ? 0 : g >= 610 || g === 78 || g === 77 ? 2 : g >= 57 && g !== 68 && g !== 57 ? 1 : g === 68 || g === 57 ? 1 : 0; }
  else if (/intel/i.test(name)) t = /arc|iris.*xe/i.test(name) ? 2 : /hd graphics [2-5]\d\d\d|hd graphics$/i.test(name) ? 0 : 1; else if (/mx1[13]0|940m|930m/i.test(name)) t = 1;
  if (cores <= 2 || mem <= 2) t = Math.min(t, 0); else if (mem <= 3) t = Math.min(t, 1); return t;
}

/* ---------- loading: the first picture of the film is already on the page; the live one takes its place without a seam ---------- */
var ready = false, E = null, failed = false;
function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = function () { if (script.came) script.came(); ok(); }; s.onerror = function () { no(new Error(src)); }; document.head.appendChild(s); }); }
/* what the page shows till the film runs: the opening for this shape of window, or the picture of a later chapter. The first one is put in by index.html */
function still(i) { var im = poster.querySelector('img'), src = 'img/' + (i ? 'still-' + (i < 10 ? '0' : '') + i : 'open-' + (window.innerWidth / window.innerHeight < 0.9 ? 'tall' : 'wide')); if (!im) { im = document.createElement('img'); im.alt = ''; poster.appendChild(im); } if (im.getAttribute('src') === src + '.avif') return; im.onerror = function () { im.onerror = null; im.src = src + '.jpg'; }; im.src = src + '.avif'; }
function load() {
  var fonts = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('800 40px "Big Shoulders Display"'), document.fonts.ready]), new Promise(function (ok) { setTimeout(ok, 2500); })]).catch(function () {}) : Promise.resolve();
  var breathe = H.breathe, got = 0, came = function (x) { H.progress('files', ++got / 10); return x; }, packs = Promise.all(H.fetchPacks(['packs/port.bin', 'packs/joel.bin', 'packs/fleet.bin']).map(function (p) { return p.then(came); })); packs.catch(function () {}); H.setTier(TIER); script.came = came;
  return H.bits(H.brush).then(function () { return script('js/sea.js'); }).then(function () { return script('js/light.js'); }).then(function () { return script('js/atlas.js'); }).then(function () { return packs; }).then(function (three) {
    var list = [].concat(three[0], three[1], three[2]), i = 0; H.dismiss(); return H.bits(function () { H.adopt(list[i++]); return i < list.length; });
  }).then(breathe).then(function () { return script('js/port.js'); }).then(breathe).then(function () { return script('js/keeper.js'); }).then(breathe).then(function () { H.inPieces = true; return script('js/fleet.js'); }).then(breathe).then(function () { H.fleetInit(); }).then(breathe).then(function () { return script('js/direct.js'); }).then(function () { return fonts; }).then(function () {
    H.paintSigns(); H.remat(); makeTags(); return H.bits(function () { return !H.port.prepare(10); });
  }).then(function () { return Promise.all([H.warm(R, /[?&#]hud/.test(arg)), Promise.race([H.aoCame, new Promise(function (ok) { setTimeout(ok, 2500); })])]); }).then(rehearse);
}
/* ---------- the loading screen: a ship takes on twelve boxes, and each one stands for real work that is done. It lifts when the film has run evenly behind it ---------- */
var dock = (function () {
  var el = $('dock'), boxes = el ? Array.prototype.slice.call(el.querySelectorAll('.box')) : [], hook = el && el.querySelector('.hook'), num = $('aboard'), late = $('late'), N = boxes.length, part = {}, W8 = { files: 0.24, paints: 0.30, skies: 0.12, things: 0.17, shots: 0.12 }, on = 0, timer = 0, slow = 0, end = null, live = false;
  function want() { var k, s = 0; for (k in W8) s += W8[k] * (part[k] || 0); return end ? N : Math.min(N - 1, Math.floor(s / 0.95 * N + 0.02)); }
  function next() { timer = 0; if (!live) return; if (on < want()) { boxes[on++].classList.add('on'); num.textContent = on; el.setAttribute('aria-valuenow', on); if (hook) hook.style.transform = 'translateX(' + (on % 4) * 58 + 'px)'; timer = setTimeout(next, end ? 60 : 130); } else if (end) { var f = end; end = null; timer = setTimeout(function () { if (!live) return; live = false; clearTimeout(slow); f(); root.classList.add('lift'); setTimeout(function () { root.classList.remove('loading', 'lift'); }, 950); }, 320); } }
  function tick() { if (!timer) next(); }
  H.progress = function (k, p) { part[k] = Math.max(part[k] || 0, p); tick(); };
  /* the wheel, a finger or a key would run the story on unseen */
  function hold(e) { if (live && !(e.type === 'keydown' && !/^(Arrow|Page|Home|End| )/.test(e.key)) && !(e.target.closest && e.type === 'keydown' && e.target.closest('button, a'))) e.preventDefault(); } ['wheel', 'touchmove', 'keydown'].forEach(function (t) { window.addEventListener(t, hold, { passive: false }); });
  var quit = $('quit'); if (quit) quit.addEventListener('click', function () { live = false; stop(); });
  return { open: function () { if (!el) return; live = true; end = null; clearTimeout(slow); late.hidden = true; slow = setTimeout(function () { late.hidden = false; }, 9000); tick(); }, lift: function (f) { if (!el || !live) { root.classList.remove('loading'); f(); return; } end = f; tick(); } };
})();
/* ---------- small labels tied to the machinery: what each thing is in a cluster ---------- */
var TAGS = [], F, K = H.K, SN; function tag(fn) { var el = document.createElement('div'); el.className = 'tag'; tagsEl.appendChild(el); TAGS.push({ el: el, fn: fn, txt: '', cls: '', on: false, w: 0, lx: 0, ly: 0 }); }
function fixed(a, b, text, x, y, z) { tag(function (u, o) { if (u < a || u > b) return false; o.text = text; o.cls = ''; o.p.set(x, y, z); return true; }); }
function makeTags() {
  F = H.fleet; SN = H.SHIPNAMES; tag(function (u, o) { if (F.pending < 1 || u < 7.3 || u > 7.98) return false; o.text = 'Pending ×' + F.pending; o.cls = 'warn'; o.p.set(u < 7.86 ? 40 : 140, 9, -4); return true; });
  [1, 0, 2, 3, 4].forEach(function (s) { tag(function (u, o) {
    var S = F.ships[s], st = 'Ready', c = ''; if (!S.vis || !(u > 3.55 && u < 4 || u > 4.62 && u < 5 || u > 5.58 && u < 6 || u > 6.32 && u < 6.95 || u > 7.3 && u < 8 || u > 8.52 && u < 9)) return false;
    if (s === 1) { if (u > 6.9) return false; if (u > 6.62) { st = 'lost'; c = 'bad'; } else if (u > 5.80) { st = 'NotReady:NoExecute'; c = 'bad'; } else if (u > 5.68) { st = 'NotReady'; c = 'bad'; } else if (u > 5.05) { st = 'heartbeat late'; c = 'warn'; } } else if (u > 5 && u < 7.3) return false;
    if (s === 3) { if (u < 7.5) { st = 'joining'; c = 'warn'; } else if (u < 7.6) { st = 'NotReady'; c = 'warn'; } } if (s === 4) { if (u < 7.66) { st = 'joining'; c = 'warn'; } else if (u < 7.73) { st = 'NotReady'; c = 'warn'; } }
    if (u > 8.5 && u < 8.86) { var w = [0, 1, 2, 1, 3][s], uc = 8.12 + w * 0.18; if (u > uc && u < uc + 0.18) { st = 'draining'; c = 'warn'; } }
    o.text = SN[s].charAt(0) + SN[s].slice(1).toLowerCase() + '  ' + st + (st === 'Ready' ? ' ' + S.count + '/15' : ''); o.cls = c; o.p.set(S.x - (s === 1 && u > 6 ? 0 : 17), S.y + 19, S.z); return true; }); });
  fixed(1.70, 1.98, 'registry', -82, 21, -9); fixed(2.60, 2.97, 'control plane', K.TX, 50.5, K.TZ); fixed(3.56, 3.96, 'scheduler', 40, 50, -5); fixed(3.56, 3.96, 'scheduler', 90, 50, -5); fixed(4.52, 4.95, 'ingress', 54, 19, 97);
}

/* ---------- words: on or off. How they come and go is the stylesheet's, on its own clock ---------- */
var WORDS = all('.say, .docket').map(function (el) { var i = sections.indexOf(el.closest('.ch')), a = i + parseFloat(el.getAttribute('data-a')), b = i + parseFloat(el.getAttribute('data-b')); return { el: el, i: i, a: a, b: b, gate: HB.Engine ? HB.Engine.gate(a, b) : null, on: el.classList.contains('on'), l: 0, t: 0, r: 0, bt: 0 }; });
function words(u, hide) { for (var i = 0; i < WORDS.length; i++) { var w = WORDS[i], on = w.gate(u) && !hide; if (on !== w.on) { w.on = on; w.el.classList.toggle('on', on); } } }

/* ---------- the run of the film: shown chapter, shot, and the box that passes between chapters ---------- */
var film = { ch: 0, shot: 0, st: 0, k: 0, dir: 1, hold: 0, first: true }, CLOSE = 0.32, OPEN = 0.44;          // st: 0 open, 1 closing, 2 covered, 3 opening
var CLOCK = [[0, 340], [0.5, 340], [1.5, 370], [2.5, 450], [3.5, 525], [4.5, 630], [5.5, 780], [6.5, 860], [7.5, 880], [8.5, 1020], [9.5, 1110], [10.5, 1260], [11, 1262]];
var clockM = -1; function clockAt(u) { // the hour, or nothing when it is still the same minute
  var i = 0; while (i < CLOCK.length - 2 && u > CLOCK[i + 1][0]) i++; var a = CLOCK[i], b = CLOCK[i + 1], m = Math.round(lerp(a[1], b[1], sat((u - a[0]) / (b[0] - a[0])))), h = (m / 60) | 0, mm = m % 60; if (m === clockM) return ''; clockM = m; return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm; }
function ease(x) { return x * x * (3 - 2 * x); }
/* gives the moment to draw. Nothing of a new chapter shows before the box covers the lens */
var EDGE = 0.012, seen = 0;
function run(f) {
  var m = film, want = Math.min(N - 1, Math.floor(f.target)); if (m.st !== 2 && Math.abs(want - m.ch) === 1 && Math.abs(f.target - Math.max(want, m.ch)) < EDGE) want = m.ch; var away = want !== m.ch || f.veil > 0;
  if (m.st === 0) { if (away) { m.st = 1; m.k = 0; m.dir = want >= m.ch ? 1 : -1; m.next = want; } }
  else if (m.st === 1) { if (want !== m.ch) m.next = want; m.k += f.dt / CLOSE; if (m.k >= 1) { m.k = 1; m.st = 2; m.hold = 0; } }
  else if (m.st === 2) { if (m.ch !== want) { m.ch = want; m.hold = 0; } else m.hold += f.dt; m.next = want; if (m.hold > 0.08 && !(f.veil > 0) && Math.abs(f.v) < 2.2) { m.st = 3; m.k = 0; } }
  else { m.k += f.dt / OPEN; if (m.k >= 1 && !away) { m.st = 0; m.k = 0; } else if (away) { m.k = Math.min(m.k, 1); m.k = 1 - m.k; m.st = 1; m.dir = -m.dir; m.next = want; } }
  var u = Math.max(m.ch, Math.min(m.ch + 0.9999, f.u)); if (m.st === 1) u = seen; else seen = u; var n = H.shotAt(u); if (n !== m.shot) { var S = H.SHOTS[m.shot]; if (Math.floor(S.a + 1e-6) !== m.ch || m.st === 2 || (H.shotAt(Math.max(m.ch, u - 0.004)) === n && H.shotAt(Math.min(m.ch + 0.9999, u + 0.004)) === n)) m.shot = n; }
  return u;
}
/* where the box is: comes in from one side, stands still before the lens, leaves on the other */
function boxAt() { var m = film; if (m.st === 0) return undefined; if (m.st === 2) return 0; var e = m.st === 1 ? 1 - (1 - m.k) * (1 - m.k) : m.k * m.k; return (m.st === 1 ? e - 1 : e) * m.dir; }

/* ---------- one frame ---------- */
var W = 1, HH = 1, SH = 1, tall = false, mx = 0, my = 0, pmx = 0, pmy = 0, lastA = -1, lastS = false, lastO = true, cam = H.camera, now = 0, curU = 0, aimA = 0, aimK = 0, aimT = -99, rip = -99, opt = { tall: false, asp: 1, px: 0, py: 0, n: 0, pass: undefined, next: 0, spin: 0, still: false }, pp = T ? new T.Vector3() : null, tagO = { text: '', cls: '', p: T ? new T.Vector3() : null }, placed = new Float32Array(48), lastI = -1, moving = 0, posterAt = 0, turn = 0;
function onSize(s) { W = s.W; HH = s.H; SH = s.SH; tall = H.tall = s.tall; R.setDrawingBufferSize(s.W, s.SH, s.dpr); cam.aspect = W / HH; cam.setViewOffset(W, HH, 0, 0, W, SH); H.U.uPx.value = s.dpr; turn++; }
function onFrame(f) {
  now = f.t; curU = f.u; pmx += (mx - pmx) * Math.min(1, f.dt * 2.5); pmy += (my - pmy) * Math.min(1, f.dt * 2.5); if (Math.abs(f.v) > 0.05) moving = f.t;
  if (f.i !== lastI) { lastI = f.i; staff.forEach(function (a, i) { if (i === f.i) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); }); }
  var ck = clockAt(f.u); if (ck) clockEl.textContent = ck;
  if (!ready) return;
  var u = run(f), spin = f.t * 0.42; words(f.u, film.st === 1 || film.st === 2);
  if (f.t - aimT < 2.6) aimK += (1 - aimK) * Math.min(1, f.dt * 3); else aimK -= aimK * Math.min(1, f.dt * 1.2); if (aimK > 0.002) { var da = aimA - spin; spin += Math.atan2(Math.sin(da), Math.cos(da)) * aimK; }
  H.seaU.uRip.value.z = f.t - rip; opt.tall = tall; opt.asp = W / HH; opt.px = pmx; opt.py = pmy; opt.n = film.shot; opt.pass = boxAt(); opt.next = film.next || 0; opt.more = SH / HH - 1; opt.spin = spin;
  R.info.reset(); var n = H.draw(R, u, f.t, f.dt, opt);
  if (n !== lastA) { actualEl.textContent = n; lastA = n; } var ls = n < 36 && u > 3.9, lo = u < 2.05 || u > 9.5; if (ls !== lastS) { lastS = ls; ledgerEl.classList.toggle('short', ls); } if (lo !== lastO) { lastO = lo; ledgerEl.classList.toggle('off', lo); } labels(H.uw === undefined ? u : H.uw, film.st !== 0);
}
/* where Joel's head and chest are on the screen, so that no label lands on them */
var kb = [0, 0, 0, 0]; function joelBox() { var g = H.joel.root; if (!g.visible) return false; pp.set(0, 3.2, 0).applyMatrix4(g.matrixWorld).project(cam); if (pp.z > 1) return false; var x = (pp.x * 0.5 + 0.5) * W, y0 = (0.5 - pp.y * 0.5) * SH; pp.set(0, 1.2, 0).applyMatrix4(g.matrixWorld).project(cam); var y1 = (0.5 - pp.y * 0.5) * SH, h = y1 - y0; if (h < 30) return false; kb[0] = x - h * 0.5; kb[1] = y0; kb[2] = x + h * 0.5; kb[3] = y1; return true; }
function labels(u, hide) {
  var n = 0, i, j, hb = joelBox(), room = tall ? 3 : 6; for (i = 0; i < TAGS.length; i++) {
    var g = TAGS[i], on = !hide && n < room * 3 && g.fn(u, tagO), x = 0, y = 0; if (on) { pp.copy(tagO.p).project(cam); if (pp.z > 1 || pp.z < -1) on = false; else { if (tagO.text !== g.txt) { g.el.textContent = tagO.text; g.txt = tagO.text; g.w = g.txt.length * (tall ? 7.25 : 7.85) + 28; } if (tagO.cls !== g.cls) { g.el.className = 'tag ' + tagO.cls + (g.on ? ' on' : ''); g.cls = tagO.cls; } x = Math.round((pp.x * 0.5 + 0.5) * W - 9); y = Math.round((0.5 - pp.y * 0.5) * SH - 16); if (x < 6 || x + g.w > W - 6 || y < 104 || y > HH - 40) on = false; } }
    if (on && hb && x < kb[2] && x + g.w > kb[0] && y > kb[1] - 6 && y - 24 < kb[3]) on = false;
    if (on) for (j = 0; j < n; j += 3) if (x < placed[j] + placed[j + 2] + 8 && x + g.w + 8 > placed[j] && Math.abs(y - placed[j + 1]) < 32) { on = false; break; }
    if (on) for (j = 0; j < WORDS.length; j++) { var w = WORDS[j]; if (w.on && x < w.r && x + g.w > w.l && y > w.t - 8) { on = false; break; } }
    if (on) { placed[n++] = x; placed[n++] = y; placed[n++] = g.w; if (x !== g.lx || y !== g.ly) { g.lx = x; g.ly = y; g.el.style.transform = 'translate(' + x + 'px,' + y + 'px) translateY(-100%)'; } } if (on !== g.on) { g.on = on; g.el.classList.toggle('on', on); } }
}
function measureWords() { WORDS.forEach(function (w) { var b = w.el.getBoundingClientRect(); w.l = b.left - 10; w.r = b.right + 10; w.t = b.top - 10; w.bt = b.bottom; }); }

/* ---------- start, stop ---------- */
var loading = null, gone = 0;
function play() {
  if (!context()) { if (SOFT && !asked) { pages(); label(false); } else pages(true); return; } H.paused = false; root.classList.add('film'); root.classList.remove('calm', 'lost', 'lift'); label(true); if (ready) still(film.ch); else { root.classList.add('loading'); dock.open(); }
  E = HB.Engine.create({ canvas: canvas, sections: sections, Lenis: window.Lenis, maxPixels: SOFT ? 0.2e6 : [0.75e6, 1.25e6][TIER], onSlow: tooSlow, hud: /[?&#]hud/.test(arg), fixed: /[?&#]tier=/.test(arg) && /[?&#]fixed/.test(arg), onSize: function (s) { onSize(s); requestAnimationFrame(measureWords); }, onFrame: onFrame,
    onLost: function () { clearTimeout(gone); gone = setTimeout(function () { if (E) E.stop(); E = null; var i = film.ch; pages(true); window.scrollTo(0, sections[i].offsetTop - 70); }, 5000); root.classList.add('lost'); still(film.ch); }, onRestored: function () { clearTimeout(gone); try { H.seaDrop(); H.dropFilm(); H.resetClock(); H.paintSigns(); film.st = 2; film.k = 1; film.hold = -0.3; root.classList.remove('lost'); } catch (e) { E.stop(); pages(true); } } });
  E.start(); measureWords(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureWords); if (ready) { show(); return; }
  loading = loading || load(); loading.then(function () { if (!root.classList.contains('film')) { ready = true; return; } show(); }).catch(function (e) { failed = true; loading = null; var at = E ? E.frame.i : 0; if (window.console) console.warn('harbour: ' + (e && e.message)); if (E) E.stop(); E = null; pages(false); label(false); if (at) window.scrollTo(0, sections[at].offsetTop - 70); });
}
/* every shot is drawn once behind the opening picture; the one the reader stands in comes last */
function rehearse() {
  var o = { tall: tall, asp: W / HH, px: 0, py: 0, still: true, pass: undefined, next: 0, spin: 0, more: SH / HH - 1 }, n = H.SHOTS.length; H.shotNow = 0;
  return H.rehearse(R, function (i) { if (!E) return; o.tall = tall; o.asp = W / HH; o.pass = i === 1 ? 0.6 : undefined; var S = H.SHOTS[i]; o.n = i; R.info.reset(); H.draw(R, S.a + 0.002, 0, 0, o); }).then(null, function (e) { if (window.console) console.warn('harbour: rehearsal: ' + (e && e.message)); R.setRenderTarget(null); }).then(opening);
}
/* back to the first moment: the letters have not come down yet */
function opening() { H.resetClock(); H.barge.t0 = -1; }
function show() { film.ch = Math.min(N - 1, Math.floor(E.frame.u)); film.shot = H.shotAt(E.frame.u); film.st = 0; ready = true; E.refresh(); requestAnimationFrame(function () { requestAnimationFrame(function () { if (E) E.tune(function (ok) { if (!ok && !asked) { tooSlow(); return; } dock.lift(function () { if (!E) return; opening(); E.reveal(); root.classList.add('shown'); }); }); }); }); }
/* the film crawls even at its smallest: the pages tell the same story, and Motion still brings the film back */
function tooSlow() { if (asked) return; setTimeout(function () { if (E) { stop(); btn.title = 'Motion went off by itself: this computer draws the film too slowly. Press to bring it back.'; } }, 0); }
function stop() { var i = E ? E.frame.i : 0; if (E) E.stop(); E = null; pages(); label(false); if (i) window.scrollTo(0, sections[i].offsetTop - 70); }
btn.addEventListener('click', function () { var on = !root.classList.contains('film'), i = 0; if (on) { asked = true; btn.title = ''; sections.forEach(function (s, k) { if (s.getBoundingClientRect().top < window.innerHeight * 0.5) i = k; }); play(); if (E && i) E.go(i + 0.12, true); } else stop(); store.set('harbour-motion', on ? 'on' : 'off'); });

/* ---------- links: a chapter's name glides or cuts there; a link inside words that are off stage brings them on ---------- */
document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || !E) return; var i = sections.indexOf($(a.getAttribute('href').slice(1))); if (i < 0) return; e.preventDefault(); E.go(i ? i + 0.10 : 0); });
document.addEventListener('focusin', function (e) { if (!E) return; var w = e.target.closest && e.target.closest('.say, .docket'); if (!w || w.classList.contains('on')) return; var k = WORDS.filter(function (x) { return x.el === w; })[0]; E.go(Math.min(N - 0.01, (k.a + Math.min(k.b, k.i + 1)) / 2), true); });

/* ---------- hands on: the lamp follows the pointer; delete a box and the port puts it back; wave to Joel; ripple the water ---------- */
var hint = $('hint'), told = false, ray = T ? new T.Raycaster() : null, ndc = T ? new T.Vector2() : null, sea0 = T ? new T.Plane(new T.Vector3(0, 1, 0), 0) : null, sea6 = T ? new T.Plane(new T.Vector3(0, 1, 0), -6) : null, hit = T ? new T.Vector3() : null, sph = T ? new T.Sphere(new T.Vector3(), 2.0) : null, downX = 0, downY = 0, downAt = 0, downMoving = false;
function aim(e) { ndc.set(e.clientX / W * 2 - 1, -(e.clientY / SH) * 2 + 1); ray.setFromCamera(ndc, cam); }
window.addEventListener('pointermove', function (e) { if (e.pointerType === 'touch' || !ready || !E) return; mx = e.clientX / W * 2 - 1; my = e.clientY / HH * 2 - 1; aim(e); if (ray.ray.intersectPlane(sea6, hit)) { aimA = Math.atan2(-(hit.z - K.TZ), hit.x - K.TX); aimT = now; } }, { passive: true });
window.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; downMoving = now - moving < 0.3; }, { passive: true });
window.addEventListener('click', function (e) {
  if (!ready || !E || film.st || downMoving || Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > 12 || (e.target.closest && e.target.closest('a, button, .on p, .on h1, .on h2, .on h3, .on dl, .bar'))) return;
  aim(e); if (H.joel.root.visible) { sph.center.copy(H.focus); if (ray.ray.intersectsSphere(sph)) { H.hail = now; return; } }
  if (curU > 3.55 && (curU < 5.05 || curU > 7.3) && curU < 9.95) { var b = H.fleet.pick(ray); if (b >= 0 && H.evict(b, now)) { if (!told && hint) { told = true; hint.textContent = 'You deleted a pod. The ledger still says 36, so another one is on its way.'; hint.classList.add('on'); setTimeout(function () { hint.classList.remove('on'); }, 5200); } return; } }
  if (ray.ray.intersectPlane(sea0, hit) && hit.z > 1 && hit.distanceTo(cam.position) < 260) { H.seaU.uRip.value.set(hit.x, hit.z, 0, 0); rip = now; H.fx(hit.x, 0, hit.z, 1.2, 12, 0.9); }
});
window.__harbour = { get R() { return R; }, get E() { return E; }, film: film, frame: function () { return opt; }, get ready() { return ready; }, words: WORDS };
if (wantFilm) play(); else { pages(); label(false); }
})();
