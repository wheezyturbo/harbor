/* engine.js : scroll, size, clock and picture quality for one full-screen WebGL canvas behind a tall page. Plain script, no dependencies.
   Made for a phone, inside a frame whose height changes while the page is being scrolled.

   USE
     css    .ch{height:calc(var(--vh, 1vh) * 290)}  .ch.long{height:calc(var(--vh, 1vh) * 360)}      never vh, svh, lvh or dvh for a height that the story is measured by
            html{overscroll-behavior:none; overflow-anchor:none}   #sea{touch-action:pan-y}          the engine places the canvas itself
            shape rules hang on html.tall and html.wide (set here), not on aspect-ratio media queries
     js     var E = HB.Engine.create({
              canvas: canvas, sections: document.querySelectorAll('.ch'), Lenis: window.Lenis,
              onSize: function (s) {                       // s.W, s.H = the frozen picture. s.SH >= s.H = what the canvas covers: extra rows below the picture
                renderer.setDrawingBufferSize(s.W, s.SH, s.dpr);
                camera.setViewOffset(s.W, s.H, 0, 0, s.W, s.SH);   // a shifted picture: setViewOffset(s.W, s.H, dx, dy, s.W, s.SH)
              },                                           // pin labels with s.W and s.H: x = (ndc.x*.5+.5)*s.W, y = (.5-ndc.y*.5)*s.SH
              onFrame: function (f) { draw(f.u, f.t, f.dt); veil.style.opacity = f.veil; },
              onLost: showStill, onRestored: hideStill });
            E.start(); ... first pictures drawn, shaders ready ... E.reveal();     // before reveal() the quality may change at any time, after it only at rest
            E.go(7.2)            jump or glide to a place in the story (links, keys)
            E.refresh()          sections changed (fonts, motion switch): measured again at the next rest, the reader keeps the same place
            E.report()           one line of numbers for a phone test. create({hud: true}) shows it on the page
     f      u: story position, chapter + fraction, smoothed. target: where the scroll is. v: chapters a second. i, p: chapter and fraction. t: clock that stops while hidden and never leaps.
            veil: 0..1, for a leap too long to fly: cover the picture with it. rest: true when nothing has moved for a moment
     words  var on = HB.Engine.gate(4.08, 4.47); if (on(f.u)) el.classList.add('on') ...  words come and go on their own clock (a CSS transition), never half way */
(function (win) {
'use strict';
var HB = win.HB = win.HB || {};
function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

/* A critically damped follow, solved exactly for a target that moves in a straight line during the frame: 30, 60 and 120 pictures a second give the same path.
   It can't pass the target, and it can't go faster than max. */
function Follow(w, max) { this.w = w; this.max = max || Infinity; this.x = 0; this.v = 0; }
Follow.prototype.set = function (x) { this.x = x; this.v = 0; return x; };
Follow.prototype.step = function (g0, g1, dt) {
  if (!(dt > 0)) return this.x;
  var w = this.w, r = (g1 - g0) / dt, x0 = this.x, lag = 2 * r / w, e = x0 - g0 + lag, k = this.v - r + w * e, ex = Math.exp(-w * dt), x1 = g1 - lag + (e + k * dt) * ex, v1 = r + (k - w * (e + k * dt)) * ex, m = this.max * dt;
  if (Math.abs(x1 - x0) > m) { x1 = x0 + (x1 > x0 ? m : -m); v1 = x1 > x0 ? this.max : -this.max; }
  if ((x0 <= g0 && x0 <= g1 && x1 > g1) || (x0 >= g0 && x0 >= g1 && x1 < g1)) { x1 = g1; v1 = clamp(r, -this.max, this.max); }     // never past the target
  this.x = x1; this.v = v1; return x1;
};

/* On between a and b, with a little play at both ends so that a thumb resting on the edge can't make it blink */
function gate(a, b, play) { var on = false; play = play === undefined ? 0.012 : play; return function (u) { on = on ? u > a - play && u < b + play : u >= a && u <= b; return on; }; }

function create(o) {
  var doc = win.document, html = doc.documentElement, canvas = o.canvas, secs = Array.prototype.slice.call(o.sections), N = secs.length, end = N - 1e-4;
  var mm = function (q) { return !!(win.matchMedia && win.matchMedia(q).matches); }, touch = o.touch !== undefined ? o.touch : mm('(hover: none) and (pointer: coarse)');
  var framed = true; try { framed = win.self !== win.top; } catch (e) {} if (o.framed !== undefined) framed = o.framed;
  var levels = o.levels || (touch ? [2, 1.6, 1.3, 1, 0.8] : [2, 1.5, 1.2, 1, 0.8, 0.65]), level = clamp(o.level || 0, 0, levels.length - 1), maxPx = o.maxPixels || (touch ? 2.2e6 : 3.7e6);
  var CUT = o.cutAt || 1.75, REST = 350, QUIET = 140;
  var S = { W: 1, H: 1, SH: 1, vis: 1, dpr: 1, tall: false, touch: touch, framed: framed }, F = { u: 0, target: 0, v: 0, i: 0, p: 0, t: 0, dt: 0, veil: 0, rest: false, size: S };
  var tops = [], hs = [], total = 0, fol = new Follow(o.omega || (touch ? 11 : 16), o.maxRate || 1.6), g = 0, held = null, sizeT = 0, dirty = false, tier = false, fresh = true;
  var id = 0, on = false, lost = false, asleep = false, last = 0, moved = 0, lastY = -1, fingers = 0, phase = 0, covered = true, lenis = null, probe = null, off = [], hud = null;
  var n = { size: 0, buffer: 0, small: 0, cuts: 0, sleeps: 0 };

  /* ---------- size ---------- */
  function wide() { return html.clientWidth || win.innerWidth || 1; }
  function high() { return win.innerHeight || html.clientHeight || 1; }
  function turned(w, h) { return Math.abs(w - S.W) > 1 || Math.abs(h - S.H) > S.H * 0.25 || (w > h) !== (S.W > S.H); }
  function cover() { // how far down the canvas goes. Alone in a tab the browser knows its tallest height (lvh); in a frame nobody does, so some is kept in hand
    var tallest = 0; if (probe) tallest = probe.offsetHeight || 0; if (tallest > S.H * 1.25) tallest = 0;
    var c = Math.max(S.H, S.vis, tallest); if (touch && framed) c = Math.max(c, S.H + Math.round(Math.min(120, S.H * 0.12))); return Math.ceil(c);
  }
  function freeze() { S.W = wide(); S.H = S.vis = high(); S.tall = S.W / S.H < 0.9; S.SH = cover(); html.style.setProperty('--vh', S.H / 100 + 'px'); html.classList.toggle('tall', S.tall); html.classList.toggle('wide', !S.tall); }
  function read() { tops = secs.map(function (s) { return s.offsetTop; }); hs = secs.map(function (s) { return s.offsetHeight; }); total = tops[N - 1] + hs[N - 1]; }
  function dprAt(l) { return Math.round(Math.min(win.devicePixelRatio || 1, levels[l], Math.sqrt(maxPx / (S.W * S.SH))) * 100) / 100; }
  function lower(l, by) { var d = S.dpr; for (; by > 0 && l < levels.length - 1; by--) { do l++; while (l < levels.length - 1 && dprAt(l) > d - 0.05); d = dprAt(l); } return l; }        // the next step that really has fewer pixels
  function higher(l) { do l--; while (l > 0 && dprAt(l) < S.dpr + 0.05); return l; }
  function buffer() {
    S.dpr = dprAt(level); S.level = level; html.style.setProperty('--stage-h', S.SH + 'px');
    canvas.style.height = 'max(100%, ' + S.SH + 'px)'; n.buffer++; if (o.onSize) o.onSize(S); fresh = true;
  }
  /* the only place where the page's own measures change. The reader stays at the same point of the story */
  function remeasure() { var u = held === null ? g : held; clearTimeout(sizeT); sizeT = 0; held = null; dirty = false; freeze(); read(); n.size++; buffer(); place(u); land(u); if (awake()) draw(0); }
  function resized() {
    var w = wide(), h = high(); if (!turned(w, h)) { if (h !== S.vis) { S.vis = h; n.small++; } if (sizeT) { clearTimeout(sizeT); sizeT = 0; held = null; } return; }     // an address bar. The page doesn't move, the canvas already covers it
    if (held === null) held = g; clearTimeout(sizeT); sizeT = setTimeout(function () { if (turned(wide(), high())) remeasure(); else { sizeT = 0; held = null; } }, QUIET);
  }

  /* ---------- scroll <-> story ---------- */
  function yNow() { return clamp(win.scrollY || win.pageYOffset || 0, 0, Math.max(0, total - S.H * 0.5)); }
  function slot(i) { var h = S.H * 0.5, a = i ? tops[i] : h, b = tops[i] + hs[i] - (i === N - 1 ? h + S.H * 0.25 : 0); return [a, Math.max(1, b - a)]; }      // the last chapter ends early, so its end is in reach however tall the window is
  function toU(y) { var m = y + S.H * 0.5, i = 0, q; while (i < N - 1 && m >= tops[i + 1]) i++; q = slot(i); return Math.min(end, i + clamp((m - q[0]) / q[1], 0, 0.99999)); }
  function toY(u) { u = clamp(u, 0, end); var i = Math.floor(u), q = slot(i); return Math.max(0, q[0] + (u - i) * q[1] - S.H * 0.5); }
  function place(u) { var y = Math.round(toY(u)); if (lenis) { if (lenis.resize) lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); } else if (Math.abs(y - (win.scrollY || 0)) > 1) win.scrollTo({ left: 0, top: y, behavior: 'instant' }); lastY = win.scrollY || 0; }
  function land(u) { g = fol.set(clamp(u, 0, end)); F.veil = 0; phase = 0; }
  function go(u, now) { var y = toY(u); if (lenis) lenis.scrollTo(y, { immediate: !!now || Math.abs(u - g) > CUT }); else win.scrollTo({ left: 0, top: y, behavior: now || Math.abs(u - g) > CUT ? 'instant' : 'smooth' }); if (now) land(u); }

  /* ---------- quality: judged all the time, changed only when the picture stands still (or is still covered) ---------- */
  var ms = [], bad = 0, good = 0, back = 1, skip = 20, tuning = null, tries = 0, rough = 0, crawl = 0, stall = 0, SLOW = 75;
  function judge(d) {
    if (o.fixed || (covered && !tuning)) return; if (skip > 0) { skip--; return; } ms.push(d); var need = d > 150 ? (tuning ? 3 : 9) : tuning ? 9 : 60; if (ms.length < need) return; var worst = tuning ? Math.max.apply(null, ms) : 0; ms.sort(function (a, b) { return a - b; }); var mid = ms[ms.length >> 1]; S.ms = mid; ms.length = 0;
    if (tuning) { if (mid > 21 && level < levels.length - 1 && ++tries < 5) { want(lower(level, mid > 38 ? 2 : 1)); return; } if (worst > Math.max(60, mid * 3) && mid <= SLOW && ++rough < 5) return; var f = tuning; tuning = null; f(mid <= SLOW); return; }
    if (mid > SLOW && level === levels.length - 1) { if (++crawl > 2 && o.onSlow) { crawl = 0; o.onSlow(); return; } } else crawl = 0;
    if (mid > 21) { good = 0; if (++bad >= (mid > 26 ? 1 : 2) && level < levels.length - 1) { bad = 0; want(lower(level, mid > 38 ? 2 : 1)); } } else { bad = 0; if (mid < 18 && ++good > 6 && back && level > 0) { good = 0; back = 0; want(higher(level)); } }         // one try at going back up, then it stays
  }
  var next = -1; function want(l) { next = l; tier = true; }
  function settle() { // everything that may reallocate the canvas or move the page's measures waits for this
    if (dirty) { remeasure(); tier = false; if (next >= 0) { level = next; next = -1; buffer(); } return; }
    var c = S.vis > S.SH; if (c) S.SH = cover(); if (tier || c) { tier = false; if (next >= 0) { level = next; next = -1; } skip = tuning ? 3 : 20; ms.length = 0; buffer(); }
  }

  /* ---------- the loop: one, never two ---------- */
  function awake() { return on && !lost && !asleep; }
  function run() { if (!id && awake()) id = win.requestAnimationFrame(tick); }
  function halt() { if (id) win.cancelAnimationFrame(id); id = 0; }
  function tick(now) {
    id = 0; run(); var d = last ? now - last : 0; last = now; if (d < 0) d = 0; if (d > 250) { if (tuning || ++stall > 4) judge(d); else { skip = 20; ms.length = 0; } d = 0; } else if (d) { stall = 0; judge(d); }          // one long gap is a nap or a hiccup; five in a row are a machine that can't keep up
    if (lenis) lenis.raf(now); var y = yNow(); if (y !== lastY) { lastY = y; moved = now; } if (fingers) moved = now;
    var g0 = g, dt = d / 1000; if (held === null) g = toU(y);
    if (fresh && !d) fol.set(g); else if (phase === 0) { fol.step(g0, g, dt); if (Math.abs(g - fol.x) > CUT) { phase = 1; n.cuts++; } }
    else if (phase === 1) { fol.step(g0, g, dt); F.veil = Math.min(1, F.veil + dt / 0.16); if (F.veil === 1) { fol.set(g); phase = 2; } }
    else { fol.step(g0, g, dt); F.veil = Math.max(0, F.veil - dt / 0.24); if (!F.veil) phase = 0; }
    if (Math.abs(g - fol.x) < 2e-5 && Math.abs(fol.v) < 1e-3) fol.set(g);
    F.rest = now - moved > REST && Math.abs(g - fol.x) < 5e-4 && held === null && !phase; if (F.rest || covered) settle();
    draw(dt);
  }
  function draw(dt) { fresh = false; F.dt = Math.min(dt, 0.05); F.t += F.dt; F.u = clamp(fol.x, 0, end); F.target = g; F.v = fol.v; F.i = Math.floor(F.u); F.p = F.u - F.i; o.onFrame(F); if (hud && (n.f = (n.f || 0) + 1) % 15 === 0) hud.textContent = report(); }
  function sleep() { if (!asleep) n.sleeps++; asleep = true; halt(); fingers = 0; }
  function wake() { if (doc.hidden) return; asleep = false; if (!on || lost) return; last = 0; skip = 40; ms.length = 0; if (turned(wide(), high())) { if (held === null) held = g; remeasure(); } else { S.vis = high(); g = toU(yNow()); land(g); } run(); }

  function listen(t, e, f, opt) { t.addEventListener(e, f, opt || false); off.push(function () { t.removeEventListener(e, f, opt || false); }); }
  var api = {
    size: S, frame: F, go: go, toY: toY, toU: toU, report: report,
    start: function () {
      if (on) return api; on = true; asleep = !!doc.hidden; canvas.style.cssText += ';position:fixed;left:0;top:0;width:100%;object-fit:cover;object-position:50% 0';
      probe = doc.createElement('div'); probe.style.cssText = 'position:absolute;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none'; doc.body.appendChild(probe);
      freeze(); read(); buffer();
      if (o.Lenis && !touch && !mm('(prefers-reduced-motion: reduce)')) { try { lenis = new o.Lenis({ lerp: 0.14, autoRaf: false, syncTouch: false }); } catch (e) { lenis = null; } }
      listen(win, 'resize', resized); listen(win, 'orientationchange', resized);
      listen(win, 'touchstart', function (e) { fingers = e.touches.length; }, { passive: true }); ['touchend', 'touchcancel'].forEach(function (k) { listen(win, k, function (e) { fingers = e.touches.length; }, { passive: true }); });
      listen(doc, 'visibilitychange', function () { if (doc.hidden) sleep(); else wake(); }); listen(win, 'pagehide', sleep); listen(win, 'pageshow', wake); listen(doc, 'freeze', sleep); listen(doc, 'resume', wake);
      listen(canvas, 'webglcontextlost', function (e) { e.preventDefault(); lost = true; halt(); if (o.onLost) o.onLost(); });
      listen(canvas, 'webglcontextrestored', function () { lost = false; if (o.onRestored) o.onRestored(); buffer(); wake(); });
      if (o.hud) { hud = doc.createElement('pre'); hud.style.cssText = 'position:fixed;left:6px;top:64px;z-index:99;margin:0;padding:6px 8px;background:#000c;color:#fff;font:11px/1.4 monospace;white-space:pre-wrap;max-width:92vw;pointer-events:none'; doc.body.appendChild(hud); }
      last = 0; lastY = yNow(); land(toU(lastY)); run(); return api;
    },
    /* a few pictures timed while the still one covers them, so that the film opens at a size this machine can hold. done(false): even the smallest is far too slow */
    tune: function (done) { if (o.fixed) { done(true); return; } tuning = done; tries = rough = 0; skip = 4; ms.length = 0; },
    reveal: function () { covered = false; skip = 20; ms.length = 0; }, refresh: function () { dirty = true; },
    stop: function () { on = false; halt(); clearTimeout(sizeT); sizeT = 0; held = null; off.forEach(function (f) { f(); }); off = []; if (lenis) { lenis.destroy(); lenis = null; } if (probe) probe.remove(); if (hud) { hud.remove(); hud = null; } html.classList.remove('tall', 'wide'); html.style.removeProperty('--vh'); }
  };
  function report() { return 'u ' + F.u.toFixed(3) + ' of ' + g.toFixed(3) + '  ' + (S.ms ? S.ms.toFixed(1) + ' ms' : '-') + '\npicture ' + S.W + 'x' + S.H + '+' + (S.SH - S.H) + ' @' + S.dpr + '  window now ' + S.vis + (framed ? ' (framed)' : '') + '\nbar moves ' + n.small + '  re-measured ' + n.size + '  buffers ' + n.buffer + '  cuts ' + n.cuts + '  sleeps ' + n.sleeps; }
  api.counts = n; return api;
}
HB.Engine = { create: create, Follow: Follow, gate: gate };
})(typeof window !== 'undefined' ? window : globalThis);
