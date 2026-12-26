/* fleet.js : everything in the port that moves, except Joel, the gull and the water. Ships, the Herons, boxes and their schedule, the ledger's plates, small craft in their
   own lanes, dockers, road, smoke, ropes, the title barge, the launch HELM.
   Models: packs/fleet_ships.bin fleet_heron.bin fleet_boats.bin fleet_crew.bin, and `container`, `container_lo` from the port's props. Unpack them before this file runs, or call H.fleetInit() after.
   Which twin (near or far) a thing wears belongs to the SCENE (whole part of u, or H.fleet.scene when the lead sets it) and changes only there, under the cut. */
(function () {
'use strict';
var H = window.HB, T = window.THREE; if (!T || !H.K) return;
var K = H.K, U = H.U, scene = H.scene, sat = H.sat, lerp = H.lerp, smooth = H.smooth, ease = H.ease, hash = H.hash, fract = H.fract, ZERO = H.ZERO, PI = Math.PI;
var QY = K.QY, CZ = K.CZ, BL = K.BL, BH = K.BH, BW = K.BW, DECK = K.DECK, SHIPZ = K.SHIPZ, BERTH = K.BERTH, CONV = K.CONV, YARDX = K.YARDX, RACKZ = K.RACKZ, TX = K.TX, TZ = K.TZ, GAPX = K.GAPX, BWZ = K.BWZ;
var SVC = H.SVC = [0x845048, 0xA08A66, 0x3B5D5D, 0x7E8C8A, 0x466556, 0x36485B];            // coral, honey, teal, mist, sea green, harbour blue, as the shader wants them (it raises colour)
var FADE = [[0x845048, 0x754A41, 0x9A6A60], [0xA08A66, 0x917A57, 0xBBA88A], [0x3B5D5D, 0x324E50, 0x567874], [0x7E8C8A, 0x71807E, 0x9AA5A0], [0x466556, 0x3B574A, 0x5F7C6B], [0x36485B, 0x2C3D4D, 0x51667A]];   // each as delivered, repainted dark, bleached by the sun
H.SHIPNAMES = ['MISTRAL', 'SIROCCO', 'ZEPHYR', 'LEVANTER', 'BORA'];
H.platePos = H.platePos || function (i) { var c = i % 6, r = (i / 6) | 0; return [-33 + (c - 2.5) * 2.62, 11.9 + (2.5 - r) * 1.85]; };
var F = H.fleet = { ready: false, scene: null, ships: [], cranes: [], boxes: [], running: [], pending: 0, rack: 0, boxMesh: null }, CUT = H.CUT = new T.Vector3(58.5, QY + 0.85, -0.9);
var waveH = function (x, z, t, A) { return H.waveH ? H.waveH(x, z, t, A) : 0; };
/* ---------- the fleet's own paintwork, on top of core's material. A small number in the metal channel says what a surface is: .04 hull plate, .08 deckhouse, .12 takes the instance colour, .16 crane leg ---------- */
var FH = [
  'varying float vLen; uniform vec4 uBand; uniform vec3 uBoot;',
  'float dotAt(vec2 p, float r, float w){ return 1.0 - smoothstep(r - w, r + w, length(p)); }',
  'float sheer(float x){ return 4.42 + 2.0 * pow(max(0.0, (x - 9.0) / 13.5), 1.7) + 0.75 * pow(max(0.0, (-x - 13.0) / 9.0), 1.6); }',
  'float h21(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }'
].join('\n');
var FB = [ H.SOFT || '',
  'if (em > 0.02) { n = normalize(vN); if (!gl_FrontFacing) n = -n; } float fl = vMask.b; float fw = max(fwidth(vO.x) + fwidth(vO.z), fwidth(vO.y)) + 0.001; float fine = 1.0 - smoothstep(0.02, 0.055, fw);',
  /* hull: one broad wash from a deep foot to a light sheer, a pale rubbing band under the rail, a running wave over the boot line. Plates show only as a breath near by */
  'if (fl > 0.02 && fl < 0.06) { metal = 0.0; float tp = sheer(vO.x), hy = clamp((vO.y - 0.6) / (tp - 0.6), 0.0, 1.0), outer = step(0.03, abs(vON.z) + abs(vON.x)), along = vO.x + vO.z * 0.35 * sign(vO.z) * step(18.0, abs(vO.x)); n = normalize(mix(n, normalize(gl_FrontFacing ? vN : -vN), 0.85));',
  '  alb *= mix(vec3(1.0), mix(vec3(0.74, 0.80, 0.90), vec3(1.20, 1.15, 1.08), hy), outer); float ky = (vO.y + 2.3) / (tp + 2.3) * 7.0, px = along / 6.6 + floor(ky) * 0.37, jd = min((0.5 - abs(fract(px) - 0.5)) * 6.6, min(fract(ky), 1.0 - fract(ky)) * (tp + 2.3) / 7.0); alb *= 1.0 - 0.13 * (1.0 - smoothstep(0.012, 0.030 + fw, jd)) * (1.0 - smoothstep(0.014, 0.035, fw)) * outer;',
  '  float bt = smoothstep(0.52 + fw, 0.52 - fw, vO.y), ln = smoothstep(0.62 - fw, 0.62 + fw, vO.y) * smoothstep(0.80 + fw, 0.80 - fw, vO.y); vec3 crm = vec3(0.45, 0.42, 0.345); float wx = (fract(along / 1.3) - 0.5) * 1.3, wr = length(vec2(wx, vO.y - 0.80)), wv = smoothstep(0.52 + fw, 0.52 - fw, wr) * smoothstep(0.34 - fw, 0.34 + fw, wr) * step(0.80, vO.y); wv = mix(0.42 * smoothstep(1.34, 1.30, vO.y) * step(0.80, vO.y), wv, clamp(0.16 / fw - 0.4, 0.0, 1.0)); alb = mix(alb, uBoot, bt); alb = mix(alb, crm, max(ln, wv * 0.85) * outer * 0.94); alb = mix(alb, crm, smoothstep(0.34 + fw, 0.34 - fw, tp - vO.y) * smoothstep(0.16 - fw, 0.16 + fw, tp - vO.y) * outer * 0.8); }',
  /* deckhouse: white with a cooler foot, a coloured skirting, wide panels */
  'else if (fl > 0.06 && fl < 0.10) { metal = 0.0; float wall = step(abs(vON.y), 0.4), al = abs(vON.z) > abs(vON.x) ? vO.x : vO.z, hy = clamp((vO.y - 3.6) / 7.0, 0.0, 1.0); n = normalize(mix(n, normalize(gl_FrontFacing ? vN : -vN), 0.85)); alb *= mix(vec3(1.0), mix(vec3(0.80, 0.86, 0.95), vec3(1.07, 1.05, 1.02), hy), wall); float jd = (0.5 - abs(fract(al / 3.1 + 0.24) - 0.5)) * 3.1; alb *= 1.0 - 0.13 * (1.0 - smoothstep(0.014, 0.034 + fw, jd)) * wall * (1.0 - smoothstep(0.016, 0.05, fw)); float lev = (vO.y - 3.62) / 2.26, sk = smoothstep(0.42 + fw, 0.42 - fw, vO.y - 3.62) * wall; alb = mix(alb, uBoot * 0.9 + vec3(0.02, 0.03, 0.035), sk * 0.9);',
  '  if (uBand.y > uBand.x && vON.z > 0.7 && vO.z > 3.7 && vO.z < 3.84) { float e = (d.r - 0.5) * 0.30 + (d2.r - 0.5) * 0.25; float on = smoothstep(uBand.x - 0.02, uBand.x + 0.02, vO.x) * smoothstep(uBand.y + e + 0.10, uBand.y + e, vO.x) * smoothstep(uBand.z, uBand.z + 0.03 + fw, vO.y) * smoothstep(uBand.w, uBand.w - 0.03 - fw, vO.y); vec3 bc = vec3(0.36, 0.095, 0.060) * (0.94 + 0.12 * texture2D(uDet, vec2(vO.y * 0.05, vO.x * 0.55)).r); alb = mix(alb, bc, on); rough = mix(rough, 0.16 + 0.2 * d.r, on); ao = mix(ao, 1.0, on * 0.4); } }',
  'else if (fl > 0.10 && fl < 0.14) metal = 0.0;',
  /* the Herons' iron: deep teal rising into a lighter one, a brass garter and a pale one on every leg */
  'else if (fl > 0.14 && fl < 0.19) { metal = 0.0; n = normalize(mix(n, normalize(gl_FrontFacing ? vN : -vN), 0.85)); float hy = clamp(vO.y / 27.0, 0.0, 1.0); alb *= mix(vec3(0.80, 0.86, 0.95), vec3(1.42, 1.36, 1.22), hy); vec2 c = vec2(abs(vO.x) - 5.5, vO.z + (vO.z < -5.55 ? 9.5 : 1.6)); float leg = step(max(abs(c.x), abs(c.y)), 0.70) * step(abs(vON.y), 0.4); float g1 = smoothstep(0.42 + fw, 0.42 - fw, abs(vO.y - 5.2)), g2 = smoothstep(0.13 + fw, 0.13 - fw, abs(abs(vO.y - 5.2) - 0.72)), g3 = smoothstep(0.42 + fw, 0.42 - fw, abs(vO.y - 21.5)); alb = mix(alb, vec3(0.42, 0.38, 0.30), max(g1, g3) * leg); alb = mix(alb, vec3(0.38, 0.265, 0.115), g2 * leg); }'
].join('\n');
/* ---------- paint and crowds ---------- */
function fmat(defs, un, opt) { defs = defs || {}; var d = { DET: '0.22', BUMP: '0.05', BRUSH: '0.30', FRAG_HEAD: FH + (defs.FRAG_HEAD || ''), FRAG_BODY: FB + (defs.FRAG_BODY ? '\n' + defs.FRAG_BODY : ''), FRAG_LAST: (H.PANE || '') + (defs.FRAG_LAST ? '\n' + defs.FRAG_LAST : '') }, k; for (k in defs) if (!/^FRAG_(HEAD|BODY|LAST)$/.test(k)) d[k] = defs[k]; var u = { uBand: { value: new T.Vector4(0, 0, 0, 0) }, uBoot: { value: H.lin(0xA5533F) } }; for (k in (un || {})) u[k] = un[k]; var m = H.mat(d, u, opt); return m; }
/* crowds are packed each frame (only what the lens or its shadow can see), so every one carries its own number: the brushwork must not change hands */
var shared = {};
function pooled(defs, un, opt) { var key = un || opt ? '' : JSON.stringify(defs || {}); if (key && shared[key]) return shared[key]; var m = fmat(defs, un, opt); if (key) shared[key] = m; m.vertexShader = ('attribute float aId;\n' + m.vertexShader).replace('float(gl_InstanceID)', 'aId'); return m; }
var TINTED = 'step(abs(vMask.b - 0.1216), 0.012)';                          // only the parts painted `tint` take the instance's colour
function shell(g) { var n = new T.BufferGeometry(), k; for (k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(g.index); n.boundingSphere = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere); n.boundingBox = g.boundingBox; return n; }
/* Every pool can change its model at a cut (wear) and throw the shadow of a simpler one (shade). In the lists, what throws a shadow into the picture comes first, so the shadow pass draws only that many */
function Pool(name, mat, cap, extra, cast, mirror) {
  var g = shell(typeof name === 'string' ? H.model[name] : name), k; this.r = g.boundingSphere.radius + g.boundingSphere.center.length(); this.id = new T.InstancedBufferAttribute(new Float32Array(cap), 1); this.id.setUsage(T.DynamicDrawUsage); g.setAttribute('aId', this.id); this.ex = {};
  for (k in (extra || {})) { var a = this.ex[k] = new T.InstancedBufferAttribute(new Float32Array(cap * extra[k]), extra[k]); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); }
  var m = this.mesh = new T.InstancedMesh(g, mat, cap); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); if (cast !== false) m.layers.enable(1); if (mirror) m.layers.enable(2); m.count = 0; m.visible = false; m.matrixAutoUpdate = false; scene.add(m); this.dm = this.dc = this.di = false; this.n = 0; this.nc = 0; this.cap = cap; this.tri = g.index ? g.index.count / 3 : 0; this.cast = cast !== false; this.mir = !!mirror; this.g0 = g; this.tw = {};
}
Pool.prototype.twin = function (name) { if (!H.model[name]) return this.g0; var g = this.tw[name], k; if (!g) { g = this.tw[name] = shell(H.model[name]); g.setAttribute('aId', this.id); for (k in this.ex) g.setAttribute(k, this.ex[k]); } return g; };
Pool.prototype.wear = function (name) { this.mesh.geometry = name ? this.twin(name) : this.g0; return this; };
Pool.prototype.shade = function (name) { this.mesh.userData.shGeo = this.twin(name); return this; };
Pool.prototype.begin = function () { this.n = this.nc = 0; };
Pool.prototype.move = function (a, b) { var M = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array, k, q, w, i; M.copyWithin(b * 16, a * 16, a * 16 + 16); C.copyWithin(b * 3, a * 3, a * 3 + 3); this.id.array[b] = this.id.array[a]; this.dm = this.dc = this.di = true; for (k in this.ex) { q = this.ex[k]; w = q.itemSize; for (i = 0; i < w; i++) q.array[b * w + i] = q.array[a * w + i]; } };
var fround = Math.fround;                                          // what is the same as last time doesn't go to the chip again
Pool.prototype.add = function (m, col, id, all) { // returns the slot, or -1 when nobody can see it
  var e = m.elements, s, k = false; if (this.n >= this.cap || e[0] === 0 && e[1] === 0 && e[2] === 0) return -1; s = Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]) * this.r; k = this.cast && (!H.casts || H.casts(e[12], e[13], e[14], s)); if (!all && !k && !seen(e[12], e[13], e[14], s) && !(this.mir && H.q.refl && seen(e[12], -e[13], e[14], s))) return -1;
  var i = this.n++; if (k) { if (this.nc < i) this.move(this.nc, i); i = this.nc++; } var A = this.mesh.instanceMatrix.array, j = i * 16, q, v; for (q = 0; q < 16; q++) { v = e[q]; if (A[j + q] !== fround(v)) { A[j + q] = v; this.dm = true; } } if (this.id.array[i] !== id) { this.id.array[i] = id; this.di = true; }
  if (col) { A = this.mesh.instanceColor.array; j = i * 3; if (A[j] !== fround(col.r) || A[j + 1] !== fround(col.g) || A[j + 2] !== fround(col.b)) { A[j] = col.r; A[j + 1] = col.g; A[j + 2] = col.b; this.dc = true; } } return i;
};
Pool.prototype.end = function () { var m = this.mesh, k; m.count = this.n; m.userData.nc = this.nc; m.visible = this.n > 0; if (!this.n) return; if (this.dm) H.send(m.instanceMatrix, this.n); if (this.dc) H.send(m.instanceColor, this.n); if (this.di) H.send(this.id, this.n); this.dm = this.dc = this.di = false; for (k in this.ex) H.send(this.ex[k], this.n); };
/* what the lens can see. What only throws a shadow into the picture is H.casts' business (port.js) */
var fr = new T.Frustum(), _pv = new T.Matrix4(), MARGIN = 0.5;
function seen(x, y, z, r) { var p = fr.planes, i, q; for (i = 0; i < 6; i++) { q = p[i]; if (q.normal.x * x + q.normal.y * y + q.normal.z * z + q.constant < -r - MARGIN) return false; } return true; }
var _m = new T.Matrix4(), _mm = new T.Matrix4(), _m2 = new T.Matrix4(), _v = new T.Vector3(), _v2 = new T.Vector3(), _e = new T.Euler(0, 0, 0, 'YXZ'), _q = new T.Quaternion(), _c = new T.Color(), UP = new T.Vector3(0, 1, 0), trs = H.trs;
var hexCol = function (h) { return new T.Color(h); }, COL = SVC.map(function (h) { return hexCol(h).multiplyScalar(1.12); }), BOXC = FADE.map(function (a) { return a.map(function (h) { return new T.Color(h).multiplyScalar(1.02); }); });
/* the scene, and what changes with it */
var CREWNEAR = [null, [0, 8], [8, 13], null, null, null, null, [8, 13], null, [27, 40], null], sc = -1;
/* what each shot wears: ships in full, ships in their middling twin, cranes in theirs (the rest are light), and letters: g the gull, L the launch, b small boats, p pilots, s smoke, d the ledger's plates, c crew, t the far boxes and the title in ribs. Lower tiers take less (dress) */
var LV = { dawn: ['', '', '', 'gt'], walk: ['', '', '', 'gt'], yard: ['', '', '', 'gct'], rack: ['', '', '', 'ct'], ledger: ['', '0', '0', 'gdct'], lamp: ['', '0', '0', 'dt'], roof: ['0', '', '0', 'gst'], herons: ['', '01', '0123', 't'], helm: ['', '', '', 'gLbt'], gap: ['', '01', '1', 'Lbpt'], gallery: ['', '0', '0', 'gt'], glass: ['', '1', '1', 't'],
  axe: ['1', '', '1', 'gt'], wave: ['1', '', '1', 'gt'], lever: ['', '0', '0', 'gct'], bay: ['', '3', '1', 't'], chair: ['2', '', '2', 'gst'], livery: ['', '24', '2', 'bt'], evening: ['', '4', '3', 'gct'], harbour: ['', '', '', 't'], lantern: ['', '', '', 'g'] }, wearF = '', wearM = '', wearC = '', wearL = '', shotIs = -1;
function on(c) { return wearL.indexOf(c) >= 0; }
function dress(i) {
  var id = H.SHOTS ? H.SHOTS[i].id : ['dawn', 'yard', 'ledger', 'roof', 'helm', 'gallery', 'wave', 'lever', 'livery', 'evening', 'lantern'][sc], L = LV[id] || LV.dawn, q = H.q.tier, s, S, k; shotIs = i; wearF = L[0]; wearM = L[1]; wearC = L[2]; wearL = L[3];
  if (q < 3) { wearC = wearC.slice(0, 2); if (id === 'evening' && !(H.CAM && H.CAM.tall)) wearL = 'gt'; if (id === 'herons') wearL = 'pt'; if (id === 'gap') wearL = 'Lbt'; }
  if (q < 2) { wearM = (wearF + wearM).slice(0, 1); wearF = ''; wearC = q ? wearC.slice(0, 1) : ''; wearL = (q && id === 'helm' ? 'L' : '') + (q && /yard|ledger|roof|helm/.test(id) ? 'g' : '') + (/ledger|yard|harbour/.test(id) ? 't' : ''); }
  for (s = 0; s < 5; s++) { S = ships[s]; k = String(s); S.near = S.full && wearF.indexOf(k) >= 0 ? 2 : S.mid && (wearM + wearF).indexOf(k) >= 0 ? 1 : 0; S.hero.geometry = S.near > 1 ? S.full : S.mid || S.light; S.hero.userData.shGeo = S.near > 1 && S.mid || S.light; S.lo.layers.set(2); if (!S.near) { S.lo.layers.enable(0); S.lo.layers.enable(1); } }
  k = on('t') ? '' : 'container_dim'; bx.l.wear(k); title.wear(k); bx.h.wear(q === 3 || q === 2 && /evening|axe/.test(id) ? '' : 'container_mid'); bx.h.shade(q > 1 ? 'container_mid' : 'container_lo'); life.smoke.wear(on('s') ? '' : 'smoke_lo'); plate.wear(on('d') ? '' : 'ledger_plate_lo'); pil.wear(on('p') ? '' : 'pilot_lo');
  crewLo.wear(/dawn|gap|gallery|harbour|lamp/.test(id) || q < 2 || q === 2 && id === 'evening' && !(H.CAM && H.CAM.tall) ? 'crew_dim' : '');
  if (H.boat) { k = on('L'); H.boat.userData.hull.layers.set(0); H.boat.userData.hull.layers.enable(1); H.boat.userData.hull.visible = k; H.boat.userData.wheel.visible = k; S = H.boat.userData.low; S.layers.set(2); if (!k) { S.layers.enable(0); S.layers.enable(1); } }
  if (H.joel && H.joel.near) for (k = 0; k < H.joel.near.length; k++) { S = H.joel.near[k]; S[0].userData.shGeo = S[2]; if (q < 2 && S[1] !== S[2]) { S[1] = S[2]; S[0].geometry = S[2]; } }          // Joel throws the shadow of the lighter body, and wears it on weak machines
  if (H.gull && H.gull.mesh && H.model.gull_lo) { S = H.gull.mesh; if (!S.userData.hi) { S.userData.hi = S.geometry; H.model.gull_lo.boundingSphere = S.geometry.boundingSphere; S.userData.shGeo = H.model.gull_lo; } S.geometry = on('g') ? S.userData.hi : H.model.gull_lo; if (H.gull.line) { H.gull.line.geometry = S.geometry; H.gull.line.visible = q > 0; } }
}
function has(a, x) { for (var i = 0; i < a.length; i++) if (a[i] === x) return true; return false; }

/* ================================================================ SHIPS ================================================================ */
var PAL = [['#37505F', '#F6E9D2', '#F6E9D2', '#845048', '#8B7965', '#9C4A3A', '#30454C'], ['#885148', '#FFF3DC', '#A38E6B', '#36485B', '#7C705F', '#1E4A57', '#30454C'], ['#416357', '#FFF3DC', '#F6E9D2', '#845048', '#8B7965', '#9C4A3A', '#30454C'], ['#A08A66', '#FFF6E6', '#2F4850', '#2F4850', '#7C705F', '#1E4A57', '#A38E6B'], ['#5A6B79', '#FFF3DC', '#845048', '#845048', '#8B7965', '#9C4A3A', '#30454C']];
/* one hull for all five, dressed in its owner's colours and joined with its owner's funnel, name and flags: one draw each */
function fuse(a, b, pal) {
  var A = H.model[a], B = H.model[b], n = A.attributes.position.count, m = B.attributes.position.count, g = new T.BufferGeometry(), P = new Float32Array((n + m) * 3), N = new Int8Array((n + m) * 4), C = new Uint8Array((n + m) * 4), M = new Uint8Array((n + m) * 4), I = new Uint16Array(A.index.count + B.index.count), i, k, code = { 10: 0, 20: 1, 50: 2, 55: 3, 60: 4, 65: 0, 70: 6 }, to = { 10: 10, 20: 20, 65: 20 }, CT = new Int8Array(256).fill(-1), pc = pal.map(hexCol); for (k in code) CT[k] = code[k];
  [[A, 0], [B, n]].forEach(function (q) { var G = q[0], o = q[1], c = G.attributes.position.count, p = G.attributes.position.array, nn = G.attributes.normal, cc = G.attributes.color.array, mm = G.attributes.aMask.array; P.set(p, o * 3); C.set(cc, o * 4); M.set(mm, o * 4); N.set(nn.data.array, o * 4); for (i = 0; i < c; i++) { k = (o + i) * 4; var f = M[k + 2], h = CT[f]; if (h >= 0) { var t = pc[h]; C[k] = Math.min(255, C[k] / 176 * t.r * 255); C[k + 1] = Math.min(255, C[k + 1] / 176 * t.g * 255); C[k + 2] = Math.min(255, C[k + 2] / 176 * t.b * 255); M[k + 2] = to[f] || 0; } } });
  I.set(A.index.array, 0); for (i = 0; i < B.index.count; i++) I[A.index.count + i] = B.index.array[i] + n;
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(N, 4), 3, 0, true)); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); g.setAttribute('aMask', new T.BufferAttribute(M, 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}
var ships = F.ships, hulls;
function buildShips() {
  hulls = H.seaU ? H.seaU.uHull.value : [0, 1, 2, 3, 4, 5].map(function () { return new T.Vector4(); });
  for (var s = 0; s < 5; s++) { var key = H.SHIPNAMES[s].toLowerCase(), mat = fmat({}, { uBoot: { value: H.lin(PAL[s][5]) } }), S = { x: 0, y: 0, z: 0, yaw: 0, vis: true, count: 0, band: 0, mat: mat, m: new T.Matrix4(), near: 0, light: fuse('ship_base_lo', 'ship_' + key + '_lo', PAL[s]), mid: H.model.ship_base_mid ? fuse('ship_base_mid', 'ship_' + key + '_mid', PAL[s]) : null, full: s < 3 && H.q.tier > 1 || !H.model.ship_base_mid ? fuse('ship_base', 'ship_' + key, PAL[s]) : null }; S.lo = new T.Mesh(S.light, mat); S.hero = new T.Mesh(S.mid || S.full, mat); S.hero.layers.enable(1);
    [S.hero, S.lo].forEach(function (m) { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; scene.add(m); }); S.mesh = { matrix: S.m }; ships.push(S); }
}
function P3(a) { return new T.CatmullRomCurve3(a.map(function (p) { return new T.Vector3(p[0], 0, p[1]); }), false, 'centripetal'); }
/* the two that come in: down the middle of the gap, round clear of their neighbours, then sideways to the quay. q:yaw is set apart from the track, as tugs would */
var ARR = [P3([[52, 262], [44, 160], [40.5, 100], [36, 70], [27, 46], [27, 30], [31, 22.5], [36.5, 18.5], [BERTH[1], SHIPZ]]), P3([[34, 282], [38.5, 160], [40.5, 100], [54, 68], [88, 45], [114, 31], [128, 23], [136, 18.5], [BERTH[3], SHIPZ]])], _p3 = new T.Vector3(), _t3 = new T.Vector3();
/* kept as a table, so that a frame makes no garbage */
var TRK = ARR.map(function (c) { c.arcLengthDivisions = 400; var n = 600, P = new Float32Array((n + 1) * 2), i, v = new T.Vector3(); for (i = 0; i <= n; i++) { c.getPointAt(i / n, v); P[i * 2] = v.x; P[i * 2 + 1] = v.z; } return { P: P, n: n, L: c.getLength() }; });
function onTrack(i, e, out) { var R = TRK[i], q = sat(e) * R.n, a = Math.min(R.n - 1, Math.floor(q)), f = q - a; out.x = lerp(R.P[a * 2], R.P[a * 2 + 2], f); out.z = lerp(R.P[a * 2 + 1], R.P[a * 2 + 3], f); }
function arrive(i, u) { return i ? (u - 7.18) / 0.54 : (u - 7.03) / 0.52; }
function trackPoint(i, q, out) { var e = 1 - Math.pow(1 - sat(q), 1.9); onTrack(i, e, out); return e; }
var YAW = [0.42, 0.95];
function shipState(s, u, t, A, storm) {
  var S = ships[s], x, z, yaw = 0, roll = 0, pitch = 0, dy = 0; S.vis = true;
  if (s < 3) { x = BERTH[s]; z = SHIPZ;
    if (s === 1) {
      var nr = smooth(5.35, 6.0, u), dr = ease(smooth(6.28, 6.66, u)), sk = sat((u - 6.66) / 0.3); sk = sk * sk; z += Math.sin(t * 1.1) * 1.3 * nr * (1 - dr); x += Math.sin(t * 0.7 + 1) * 1.2 * nr * (1 - dr); x += dr * 12; z += dr * 27; yaw = -dr * 0.42;
      roll = -(nr * 0.06 + dr * 0.40 + sk * 0.3) + Math.sin(t * 1.3) * 0.09 * nr * (1 - sk); pitch = sk * 0.75; dy = -sk * 25 - dr * 1.2; if (u > 6.985) S.vis = false; }
  } else {
    var i = s - 3, q = arrive(i, u); if (q <= 0) { S.vis = false; q = 0; } q = sat(q); var e = trackPoint(i, q, _p3); var e2 = Math.min(e, 0.86); onTrack(i, e2 - 0.085, _t3); var tx = _t3.x, tz = _t3.z; onTrack(i, e2 + 0.085, _t3); tx = _t3.x - tx; tz = _t3.z - tz; x = _p3.x; z = _p3.z; yaw = Math.atan2(-tz, tx) * (1 - smooth(YAW[0], YAW[1], e));
  }
  var w = waveH(x, z, t, A), k = 0.75 + storm * 0.5; roll += (waveH(x, z + 4, t, A) - waveH(x, z - 4, t, A)) / 8 * k + Math.sin(t * 0.9 + s * 2.1) * (0.008 + storm * 0.05); pitch += (waveH(x + 12, z, t, A) - waveH(x - 12, z, t, A)) / 24 * k;
  S.x = x; S.z = z; S.y = w * 0.55 + dy; S.yaw = yaw; hulls[s].set(x, z, yaw, S.vis ? 1 - sat(-dy / 9) : 0); _e.set(roll, yaw, pitch); S.m.makeRotationFromEuler(_e); S.m.setPosition(x, S.y, z);
  var hero = S.near > 0; S.hero.visible = S.vis && hero; S.lo.visible = S.vis; if (S.vis) { if (hero) { S.hero.matrix.copy(S.m); S.hero.matrixWorld.copy(S.m); } S.lo.matrix.copy(S.m); S.lo.matrixWorld.copy(S.m); }
  if (s === 2) S.band = sc < 8 ? 0 : sc > 8 ? 1 : smooth(8.04, 8.52, u);                                  // Joel's roller: the paint ends at x = -20.62 + 6.45 * band, local
  if (S.band > 0.001) S.mat.uniforms.uBand.value.set(-20.62, -20.62 + 6.45 * S.band, 6.85, 8.10); else S.mat.uniforms.uBand.value.set(0, 0, 0, 0);
}

/* ================================================================ THE HERONS ================================================================ */
var cranes = F.cranes, cr = {}, CN = ['0', '1', '2', '3'];
function buildCranes() {
  var M = pooled(); cr.f = new Pool(H.model.heron_mid ? 'heron_mid' : 'heron', M, 4).shade('heron_lo'); cr.fl = new Pool('heron_lo', M, 4, null, true, true); cr.fs = new Pool('heron_lo', M, 4, null, false, true); cr.fs.mesh.layers.set(2);   // a near crane is mirrored as its simple twin
  cr.h = new Pool(H.model.heron_head_mid ? 'heron_head_mid' : 'heron_head', M, 4).shade('heron_head_lo'); cr.hl = new Pool('heron_head_lo', M, 4, null, true, true); cr.t = new Pool(H.model.heron_trolley_lo ? 'heron_trolley_lo' : 'heron_trolley', M, 12); cr.s = new Pool(H.model.heron_spreader_lo ? 'heron_spreader_lo' : 'heron_spreader', M, 12);   // the four Herons' and the registry's eight
  for (var i = 0; i < 4; i++) cranes.push({ lifts: [], act: 0, x: BERTH[i], bx: 0, by: 0, bz: 0, tz: CZ, y: 0 });
}
var LIFTY = 21.5, BY = CONV + BH / 2, HOME = CZ + 3;
/* one lift, tau 0..1: trolley home, down to the belt, up, out over the ship, down, let go, up. The grab is never anywhere it did not travel to */
function liftPose(c, b, tau, sx, sy, sz) {
  var f, px = b.x0, pz = b.z0; c.act = 0;
  if (tau < 0.15) { f = ease(tau / 0.15); c.x = lerp(px, b.pickX, f); c.tz = lerp(pz, CZ, f); c.y = LIFTY; }
  else if (tau < 0.27) { c.x = b.pickX; c.tz = CZ; c.y = lerp(LIFTY, BY, ease((tau - 0.15) / 0.12)); }
  else if (tau < 0.42) { c.act = 1; c.x = b.pickX; c.tz = CZ; c.y = lerp(BY, LIFTY, ease((tau - 0.27) / 0.15)); }
  else if (tau < 0.68) { f = ease((tau - 0.42) / 0.26); c.act = 1; c.x = lerp(b.pickX, sx, f); c.tz = lerp(CZ, sz, f); c.y = LIFTY; }
  else if (tau < 0.87) { c.act = 1; c.x = sx; c.tz = sz; c.y = lerp(LIFTY, sy, ease((tau - 0.68) / 0.19)); }
  else { c.x = sx; c.tz = sz; c.y = lerp(sy, LIFTY, ease((tau - 0.87) / 0.13)); }
}
function updateCranes(u, t) {
  var i, c, L, k, b, prev, next, mv, hx; for (i = 0; i < 4; i++) {
    c = cranes[i]; L = c.lifts; prev = next = null;
    if (!c.busy) { c.act = 0; for (k = 0; k < L.length; k++) { if (L[k].liftE <= u) prev = L[k]; else if (!next && L[k].liftS > u) next = L[k]; } c.x = next ? next.x0 : prev ? prev.endX : BERTH[i]; c.tz = next ? next.z0 : prev ? prev.endZ : HOME; c.y = LIFTY - Math.sin(t * 0.5 + i) * 0.15 * 0;
      if (i === 0) c.x = lerp(c.x, 3, smooth(5.98, 6.6, u) * (1 - smooth(7.235, 7.35, u)));                         // out of the lens's way at the lever: it walks off during the storm and walks back after
      if (i === 1) c.x = lerp(c.x, 20, smooth(5.55, 5.95, u) * (1 - smooth(7.02, 7.3, u))); }                       // stowed for the storm
    var hero = wearC.indexOf(CN[i]) >= 0; _m.makeTranslation(c.x, QY, 0); if (hero) { cr.f.add(_m, null, i); if (H.q.refl) cr.fs.add(_m, null, i); } else cr.fl.add(_m, null, i);
    /* a heron keeps still, then looks elsewhere */
    var T0 = 7.3 + i * 1.9, ph = t / T0 + hash(i * 5.1), n = Math.floor(ph), f = smooth(0, 0.16, ph - n), yaw = lerp(hash(n + i * 17), hash(n + 1 + i * 17), f) * 1.0 - 0.5, nod = lerp(hash(n * 3 + i), hash(n * 3 + 3 + i), f) * 0.16 - 0.03; if (c.act) nod += 0.10;
    _e.set(nod, yaw, 0); _mm.makeRotationFromEuler(_e); _mm.setPosition(c.x, QY + 42.7, -5.8); (hero ? cr.h : cr.hl).add(_mm, null, i);
    _mm.makeTranslation(c.x, QY + 26.4, c.tz); cr.t.add(_mm, null, i); hx = c.act ? Math.sin(t * 1.7 + i) * 0.02 : 0; var sy = c.y + BH / 2; _mm.copy(trs(c.x, sy, c.tz, 0, hx, 1, 1, 1)); cr.s.add(_mm, null, i);
    for (k = 0; k < 4; k++) { ra.set(c.x + (k & 1 ? 1.45 : -1.45), QY + 26.3, c.tz + (k & 2 ? 0.55 : -0.55)); rb.set(c.x + (k & 1 ? 1.45 : -1.45), sy + 0.86, ra.z); fall(i * 4 + k, ra, rb); }
  }
}

/* ================================================================ BOXES + SCHEDULE ================================================================ */
/* the belt runs at two steady speeds (units of ground for each u), in the yard and to the ships. Every box owns a place on it, so none can run into another */
var VIN = 320, VOUT = 1071, STEP = 0.028, SHELF = 0.04, DUDAT = 10;
var BOXES = F.boxes, NB = 48, running = F.running, bx = {}, boxM = [], kill = new Float32Array(NB).fill(-1), splashed = new Uint8Array(NB);
function slotLocal(c, r, l) { return [-11 + c * 4.85, DECK + BH / 2 + l * (BH + 0.04), r ? 1.15 : -1.15]; }
(function () {
  var i, b, m, j;
  for (i = 0; i < 36; i++) { var s = i % 3, k = (i / 3) | 0, col = k < 6 ? k : 11 - k; b = { i: i, rep: false, ship: s, svc: (i / 6) | 0, plate: i, slot: slotLocal(col, (k / 6) | 0, 0), c: col, liftS: 3.06 + k * 0.07, dur: 0.066, crane: s, uB: 1.02 + (i + (i >= DUDAT ? 1 : 0)) * STEP }; b.lost = s === 1; BOXES.push(b); }
  var cc = [1, 3, 4], rr = [0, 1, 0], c2 = [1, 2, 4];
  for (m = 0; m < 12; m++) {
    b = { i: 36 + m, rep: true, svc: ((3 * m + 1) / 6) | 0, plate: 3 * m + 1, uA: 6.5 + m * 0.008, lost: false };
    if (m < 6) { j = (m / 2) | 0; b.ship = (m % 2) ? 2 : 0; b.slot = slotLocal(cc[j], rr[j], 1); b.c = cc[j]; b.liftS = 7.02 + j * 0.1; b.dur = 0.09; b.crane = b.ship; }
    else if (m < 9) { j = m - 6; b.ship = 3; b.slot = slotLocal(c2[j], rr[j], 0); b.c = c2[j]; b.liftS = 7.62 + j * 0.085; b.dur = 0.08; b.crane = 1; }
    else { j = m - 9; b.ship = 4; b.slot = slotLocal(c2[j], rr[j], 0); b.c = c2[j]; b.liftS = 7.74 + j * 0.075; b.dur = 0.07; b.crane = 3; }
    if (b.ship === 0) b.liftS = 7.37 + j * 0.1;                                                                     // these three come past the lever, so they come once the lens has left
    b.line = b.ship === 0 ? 7.30 + (2 - j) * 0.012 : 6.80 + (b.ship === 4 ? 2 - j : b.ship === 2 ? 5 - j : 8 - j) * 0.012; BOXES.push(b);     // the farthest first, so nobody has to pass anybody who waits
  }
  var berthOf = [0, 1, 2, 1, 3]; BOXES.forEach(function (b) { b.liftE = b.liftS + b.dur; b.pickX = BERTH[berthOf[b.ship]] + b.slot[0]; var rk = b.rep ? b.i - 36 : b.i; b.rackX = -99 + (7 - rk % 8) * 2.7; b.lev = 1 + ((rk / 8) | 0); b.rackY = QY + 1.55 + b.lev * 2.5;
    b.uStop = b.uB + 0.04 + (b.rackX - YARDX) / VIN; if (!b.rep) { b.uArr = b.liftS + b.dur * 0.2; b.uOn = b.uArr - (b.pickX - b.rackX) / VOUT; } else { b.uOn = b.line + b.rackX / VOUT; b.uArr = b.line + b.pickX / VOUT; } b.uOut = b.uOn - SHELF; });
  for (i = 0; i < NB; i++) { running[i] = false; boxM.push(new T.Matrix4().copy(ZERO)); }
  var fin = BOXES.filter(function (b) { return !b.lost; }); fin.sort(function (a, b) { return (a.pickX - b.pickX) || (a.slot[2] - b.slot[2]) || (a.slot[1] - b.slot[1]); }); fin.forEach(function (b, q) { b.uq = 8.12 + q / 36 * 0.72; });
})();
var BOXV = { VERT_HEAD: 'attribute float aVer; varying float vVer; varying float vPx;', VERT_BODY: 'vVer = aVer; vPx = position.x;', INSTCOL: '1.0', FRAG_HEAD: '\nvarying float vVer; varying float vPx;',
  /* the new livery: a cream belt with two bars, rolled on along the box as it is relabelled */
  FRAG_BODY: 'if (vVer > 0.001) { float en = abs(vON.x) > 0.7 ? 1.0 : 0.0; float at = en > 0.5 ? sign(vO.x) * 2.3 + vO.z * 0.2 : vO.x; float front = mix(-2.9, 3.1, vVer) + (d.r - 0.5) * 0.5; float side = step(abs(vON.y), 0.5); float y = vO.y + (d.g - 0.5) * 0.02; float belt = smoothstep(0.40 + fw, 0.40 - fw, abs(y - 0.12)); float bars = smoothstep(0.055 + fw, 0.055 - fw, abs(abs(y - 0.12) - 0.54)); float on = max(belt, bars) * side * smoothstep(front + 0.03, front - 0.03, at); alb = mix(alb, vec3(0.83, 0.76, 0.62) * (0.92 + 0.12 * d.r), on * (1.0 - chip * 0.8)); rough = mix(rough, 0.4, on); }' };
function buildBoxes() {
  var M = pooled(BOXV), hi = H.model.container, lo = H.model.container_lo || hi; bx.h = new Pool(hi, M, NB + 4, { aVer: 1 }, true, false); bx.l = new Pool(lo, M, NB + 4, { aVer: 1 }, true, true).shade('container_dim'); F.boxMesh = bx.l.mesh;
  BOXES.forEach(function (b) { cranes[b.crane].lifts.push(b); });
  cranes.forEach(function (c, i) { var x = BERTH[i], z = HOME; c.lifts.sort(function (a, b) { return a.liftS - b.liftS; }); c.lifts.forEach(function (b) { b.x0 = x; b.z0 = z; x = b.endX = b.pickX; z = b.endZ = SHIPZ + b.slot[2]; }); });
}
H.evict = function (i, t) { if (i < 0 || !running[i] || kill[i] >= 0) return false; kill[i] = t; splashed[i] = 0; return true; };
/* which box is under the pointer: F.pick(raycaster) -> number or -1 */
var _inv = new T.Matrix4(), _ray = new T.Ray(), _bb = new T.Box3(new T.Vector3(-BL / 2, -BH / 2, -BW / 2), new T.Vector3(BL / 2, BH / 2, BW / 2));
F.pick = function (rc) { var best = -1, bd = 1e9, i, d; for (i = 0; i < NB; i++) { if (!running[i] || !boxM[i].elements[0] && !boxM[i].elements[2]) continue; _ray.copy(rc.ray).applyMatrix4(_inv.copy(boxM[i]).invert()); if (_ray.intersectBox(_bb, _v)) { _v.applyMatrix4(boxM[i]); d = _v.distanceTo(rc.ray.origin); if (d < bd) { bd = d; best = i; } } } return best; };
function isNear(b, m) { // boxes that stand close to the lens in this scene. In the yard they change twins under the stamp press, out of sight
  if (sc === 1) return (m.elements[12] < -107 || !!H.SHOTS && H.SHOTS[shotIs] && H.SHOTS[shotIs].id === 'rack') && !b.rep; if (sc === 3) return b.ship === 0 && b.c < 1; if (sc === 6) return b.ship === 1 && b.c > 3 && b.slot[2] < 0; if (sc === 8) return b.ship === 2 && b.c < 2 && b.slot[2] > 0; if (sc === 9) return b.ship === 4 && b.c > 3 && b.slot[2] < 0; return false;
}
function putBox(m, col, id, ver, near) { var P = near ? bx.h : bx.l, i = P.add(m, col, id); if (i >= 0) P.ex.aVer.array[i] = ver; return i; }
function updateBoxes(u, t) {
  var i, b, f, a, m, c; F.pending = 0; F.rack = 0; for (i = 0; i < 4; i++) { cranes[i].act = 0; cranes[i].busy = false; } for (i = 0; i < 5; i++) ships[i].count = 0;
  for (i = 0; i < NB; i++) {
    b = BOXES[i]; running[i] = false; var ver = 0, rackF = -1, s1 = 1, S = ships[b.ship]; m = null;
    if (!b.rep) { a = u - b.uB; if (a < 0.027) m = ZERO; else if (a < 0.04) { f = ease((a - 0.027) / 0.013); m = trs(YARDX, CONV - BH / 2 - 0.9 + (BH + 0.9) * f, CZ, 0, 0, 1, 1, 1); } else if (u < b.uStop) m = trs(YARDX + (a - 0.04) * VIN, BY, CZ, 0, 0, 1, 1, 1); else if (u < b.uOut) rackF = sat((u - b.uStop) / SHELF); }
    else { if (u < b.uA) m = ZERO; else if (u < b.uOut) { rackF = 1; s1 = ease((u - b.uA) / 0.05); } }
    if (!m && rackF < 0) { if (u < b.uOn) rackF = 1 - sat((u - b.uOut) / SHELF); else if (u < b.uArr && u < b.liftS) m = trs(b.rackX + (u - b.uOn) * VOUT, BY, CZ, 0, 0, 1, 1, 1); else if (u < b.liftS) { if (b.ship > 2) F.pending++; a = Math.sin(t * 2.6 + i * 1.7) * smooth(b.uArr, b.uArr + 0.02, u) * (1 - smooth(b.liftS - 0.02, b.liftS, u)); m = trs(b.pickX, BY + Math.abs(a) * 0.22, CZ, 0, a * 0.05, 1, 1, 1); } }
    if (!m && rackF >= 0) { // off the belt first, quickly, then up and in. The same way back
      var yy, zz; if (rackF > 0.5) F.rack++; yy = rackF < 0.25 ? lerp(BY, BY + 2.3, ease(rackF * 4)) : lerp(BY + 2.3, b.rackY, ease((rackF - 0.25) * 4)); zz = ease((rackF - 0.31) / 0.62);
      m = s1 <= 0 ? ZERO : trs(b.rackX, yy, lerp(CZ, RACKZ, zz) - (1 - s1) * 3.4, ease(zz / 0.24) * PI / 2, 0, 1, 1, 1); }          // a new image slides out from the back of its shelf
    if (!m) { var sl = b.slot;
      if (u < b.liftE) {
        c = cranes[b.crane]; _v.set(sl[0], sl[1], sl[2]).applyMatrix4(S.m); var tau = (u - b.liftS) / b.dur; liftPose(c, b, tau, _v.x, _v.y, _v.z); c.busy = true;
        if (c.act) { var air = sat((c.y - BY) / 6) * (tau < 0.68 ? 1 : sat((c.y - _v.y) / 5)), land = smooth(0.72, 0.87, tau); _mm.copy(trs(c.x, c.y, c.tz, Math.sin(t * 0.8 + i * 2) * 0.03 * air, Math.sin(t * 1.7 + b.crane) * 0.02 * air, 1, 1, 1)); m = _mm; }
        else if (tau < 0.5) m = trs(u < b.uArr ? b.pickX - (b.uArr - u) * VOUT : b.pickX, BY, CZ, 0, 0, 1, 1, 1); else { m = _mm.copy(S.m).multiply(trs(sl[0], sl[1], sl[2], 0, 0, 1, 1, 1)); }
        if (tau >= 0.87) { running[i] = true; S.count++; }
      } else {
        var lx = sl[0], ly = sl[1], lz = sl[2], rz = 0, rx = 0, on = true;
        if (b.lost) { var us = 6.40 + b.c * 0.045 + (sl[2] > 0 ? 0.03 : 0), e1 = sat((u - us) / 0.10), e2 = sat((u - us - 0.06) / 0.2); lz -= e1 * e1 * 7.5; ly += Math.sin(Math.min(1, e1 * 1.2) * PI) * 0.9 - e2 * e2 * 17; rx = -e1 * 1.1 - e2 * 1.4; rz = e2 * 0.6 * (b.c % 2 ? 1 : -1); if (u > 6.3) on = false; if (u > 6.985) m = ZERO; }
        if (!m) { if (on) { running[i] = true; S.count++; }
          if (b.uq !== undefined) { f = sat((u - b.uq) / 0.05); if (f > 0 && f < 1) ly += Math.sin(f * PI) * 0.42; ver = ease(f); }                     // one at a time: a small hop, and the new belt runs along it
          m = _mm.copy(S.m).multiply(trs(lx, ly, lz, 0, rz, 1, 1, 1, rx)); }
      } }
    var kt = kill[i]; if (kt >= 0 && running[i]) { var ka = t - kt; if (ka > 3.4 || ka < 0) kill[i] = -1; else { _v.setFromMatrixPosition(m); var X = _v.x, Y = _v.y, Z = _v.z; S.count--; running[i] = false;
        if (ka < 1.15) { var kz = Z + ka * 11, ky = Y + 13 * ka - 17 * ka * ka; m = trs(X + ka * 1.5, ky, kz, ka * 2.2, ka * 3.1, 1, 1, 1, ka * 5); if (ky < 0.4 && !splashed[i]) { splashed[i] = 1; H.fx(X + ka * 1.5, 0, kz, 5, 34, 1.1); } }
        else if (ka < 2.1) m = ZERO; else { f = (ka - 2.1) / 0.9; if (f >= 1) { running[i] = true; S.count++; f = 1; } var bo = 1 - H.out(f), sq = f > 0.8 ? Math.sin((f - 0.8) * 15.7) * 0.05 * (1 - f) * 5 : 0; m = trs(X, Y + bo * 30, Z, S.yaw + bo * 0.5, bo * 0.1, 1, 1 - sq, 1); } } }
    boxM[i].copy(m); if (m !== ZERO && !(sc === 9 && b.ship === 0) && !(sc === 6 && b.rep)) putBox(m, BOXC[b.svc][BOXSUN[i % 11]], i, ver, isNear(b, m));
  }
}

/* ---------- the registry's hoists: one crab to each stack of shelves, on a rail that reaches out over the belt (art/port_bld.py, rack). It takes the box off the belt, turns it, lets go once the box has a hold of its shelf, and hangs its grab up till the next one ---------- */
var CRABY = 17.95, HUNG = 15.3, HANDOFF = 0.60;
function updateHoists(u) {
  if (sc !== 1) return; var k, i, b, n, r, x, y, z, a, f, w; for (k = 0; k < 8; k++) {
    b = null; for (i = k; i < 36; i += 8) if (u < BOXES[i].uStop + SHELF * 1.6) { b = BOXES[i]; break; } x = BOXES[k].rackX; y = HUNG; z = -5.6; a = PI / 2;
    if (b) { r = (u - b.uStop) / SHELF;
      if (r >= 0 && r < 1 && !running[b.i]) { w = Math.min(r, HANDOFF); y = (w < 0.25 ? lerp(BY, BY + 2.3, ease(w * 4)) : lerp(BY + 2.3, b.rackY, ease((w - 0.25) * 4))) + BH / 2; f = ease((w - 0.31) / 0.62); z = lerp(CZ, RACKZ, f); a = ease(f / 0.24) * PI / 2; if (r > HANDOFF) y = lerp(y, HUNG, ease((r - HANDOFF) / 0.38)); }
      else if (r >= 1) { f = ease((HANDOFF - 0.31) / 0.62); z = lerp(lerp(CZ, RACKZ, f), -5.6, ease((r - 1) / 0.6)); }
      else if (r > -1.0) { f = ease((r + 1.0) / 0.6); w = ease((r + 0.34) / 0.30); y = lerp(lerp(HUNG, 8.6, f), BY + BH / 2, w); z = lerp(-5.6, CZ, f); a = (1 - w) * PI / 2; } }       // it waits above the belt, clear of the boxes that go by, and drops as its own comes to rest
    _mm.copy(trs(x, CRABY, z, -PI / 2, 0, 0.56, 0.6, 0.56)); if (cr.t.add(_mm, null, 10 + k) < 0) continue; _mm.copy(trs(x, y, z, a, 0, 1, 1, 1)); cr.s.add(_mm, null, 10 + k); var c = Math.cos(a), s = Math.sin(a);
    for (i = 0; i < 4; i++) { var p = i & 1 ? 1.45 : -1.45, q = i & 2 ? 0.55 : -0.55; ra.set(x + q * 0.56, CRABY - 0.05, z - p * 0.56); rb.set(x + p * c + q * s, y + 0.86, z - p * s + q * c); if (rn < NR) { run = 0; seg(rn++, ra, rb, 0.08, 1); } }
  }
}
/* ---------- the ledger's plates ---------- */
var plate, BOXSUN = [0, 1, 0, 2, 0, 1, 1, 0, 2, 0, 1], plateFill = new Float32Array(36), plateOn = new Uint8Array(36), OFF = hexCol(0x2F464C), platePz = -12.70;
function updateBoard(dt, still) {
  var i, n = 0, show = sc === 2 || sc === 3 || sc === 5 || sc === 7 || sc === 10; plateOn.fill(0); for (i = 0; i < NB; i++) if (running[i]) { plateOn[BOXES[i].plate] = 1; n++; }
  for (i = 0; i < 36; i++) { plateFill[i] = still ? plateOn[i] : plateFill[i] + (plateOn[i] - plateFill[i]) * Math.min(1, dt * 7); if (!show) continue; var f = plateFill[i], p = F.plateAt[i], tip = f * (1 - f) * 4; _c.copy(OFF).lerp(COL[(i / 6) | 0], 0.42 + 0.58 * f); _mm.copy(trs(p[0], p[1], platePz + f * 0.10, 0, 0, 1, 1, 1, tip * 0.5)); plate.add(_mm, _c, i); }
  return n;
}

/* ================================================================ SMALL CRAFT, each in its own lane ================================================================ */
/* closed rounds, sailed nose to tail at one speed, so nobody can meet anybody. In by the inner lane, out by the outer: 34.2 / 31 and 45.8 / 49, and the middle of the gap stays free */
function ring(a) { var c = new T.CatmullRomCurve3(a.map(function (p) { return new T.Vector3(p[0], 0, p[1]); }), true, 'centripetal'); c.arcLengthDivisions = 400; var L = c.getLength(), n = Math.round(L), P = new Float32Array(n * 2), i, v = new T.Vector3(); for (i = 0; i < n; i++) { c.getPointAt(i / n, v); P[i * 2] = v.x; P[i * 2 + 1] = v.z; } return { P: P, n: n, L: L }; }
function onRing(R, s, out) { s = fract(s) * R.n; var i = Math.floor(s), f = s - i, j = (i + 1) % R.n, k = (i + 3) % R.n; out.x = lerp(R.P[i * 2], R.P[j * 2], f); out.z = lerp(R.P[i * 2 + 1], R.P[j * 2 + 1], f); out.yaw = Math.atan2(-(R.P[k * 2 + 1] - out.z), R.P[k * 2] - out.x); return out; }
function ell(x, z, a, b, back) { var r = [], i, q; for (i = 0; i < 14; i++) { q = i / 14 * 2 * PI * (back ? -1 : 1); r.push([x + Math.cos(q) * a, z + Math.sin(q) * b]); } return ring(r); }
var LANE = {
  west: ring([[34.2, 125], [34.2, 108], [34.2, 92], [30, 70], [16, 45], [4, 26], [-6, 19.6], [-24, 19.6], [-38, 27], [-34, 46], [-6, 64], [20, 81], [31, 93], [31, 108], [30, 125], [22, 155], [-4, 190], [-14, 212], [4, 228], [26, 212], [33.4, 165]]),
  east: ring([[45.8, 125], [45.8, 108], [45.8, 92], [50, 70], [65, 45], [76, 26], [87, 19.8], [104, 19.8], [118, 28], [113, 47], [86, 64], [60, 81], [49, 93], [49, 108], [50, 125], [58, 155], [84, 190], [94, 212], [76, 228], [54, 212], [46.6, 165]]),
  queue: ell(40, 190, 96, 25), far: ell(40, 226, 92, 22), side: ell(128, 152, 42, 15), pw: ell(0, 45, 6.5, 5), pe: ell(90, 43, 6.5, 5, true)
};
/* who sails where in each scene: [lane, boats, metres a second] */
var TRAFFIC = [[['queue', 14, 2.2]], [], [['queue', 12, 2.2]], [['queue', 12, 2.2]], [['far', 9, 2.0]], [['west', 10, 4.2], ['east', 10, 4.2]], [], [['side', 9, 2.2]], [['west', 11, 3.4], ['east', 11, 3.4]], [['east', 8, 3.0]], [['west', 9, 3.0], ['east', 9, 3.0]]];
/* scene 4: the launch leads them in. Lane (x), distance behind the launch, which craft */
var CONVOY = [[34.0, -13, 1], [33.9, 3.5, 0], [34.1, 17, 2], [33.9, 32, 3], [46.0, 15, 3], [46.2, 29, 0], [45.9, 43, 1]];
F.launchZ = function (u) { return u < 4.42 ? lerp(143, 104, sat((u - 4.0) / 0.42)) : lerp(104, 58, sat((u - 4.42) / 0.53)); };
var SK = ['dory', 'dinghy', 'ferry', 'fisher'], sk = [], skl = [], pil, buo, _s = { x: 0, z: 0, yaw: 0 }, SKC = [0x41625F, 0x845048, 0xA08A66, 0x4E6C5C, 0x3A5265, 0xCDBFA8].map(hexCol), REDB = hexCol(0x845048), GRNB = hexCol(0x466556);
function buildBoats() { var M = pooled({ INSTCOL: TINTED }); SK.forEach(function (n) { sk.push(new Pool('skiff_' + n, M, 6)); skl.push(new Pool('skiff_' + n + '_lo', M, 8, null, false, false)); }); pil = new Pool('pilot', M, 2); buo = [new Pool('buoy', M, 8), new Pool('buoy_lo', M, 8, null, false)]; }
var SIZE = [1.05, 1.05, 0.95, 0.95];
/* half length and half beam at the waterline: the four skiffs, the pilots, the buoys */
var WL = [[2.5, 0.85], [2.2, 0.82], [3.25, 1.22], [3.4, 1.18], [3.85, 1.35], [0.92, 0.92]];
function float(P, x, z, yaw, t, A, storm, id, col, s, dip, kind, speed) { var y = waveH(x, z, t, A) * 0.8 - (dip || 0), c = Math.cos(yaw), n = Math.sin(yaw), px = (waveH(x + c * 2.4, z - n * 2.4, t, A) - waveH(x - c * 2.4, z + n * 2.4, t, A)) / 4.8, rl = (waveH(x + n * 1.1, z + c * 1.1, t, A) - waveH(x - n * 1.1, z - c * 1.1, t, A)) / 2.2; _mm.copy(trs(x, y, z, yaw, px * 0.8 + Math.sin(t * 1.9 + id) * 0.03, s, s, s, -rl * 0.8 + Math.sin(t * 1.5 + id * 2) * 0.05 * (1 + storm))); if (P.add(_mm, col, id) >= 0 && kind !== undefined && H.wake) H.wake(x, z, yaw, WL[kind][0] * s, WL[kind][1] * s, speed, 1, id); }
var STEER = [{ y: 0, t: -9, s: -1 }, { y: 0, t: -9, s: -1 }];
var BUOYS = []; (function () { for (var i = 0; i < 3; i++) for (var s = -1; s < 2; s += 2) BUOYS.push([GAPX + s * (21 + i * 5), 113 + i * 14, s]); BUOYS.push([-58, 52, -1], [156, 54, 1]); })();
function updateBoats(u, t, A, storm) {
  var T0 = TRAFFIC[sc], k, i, id = 0, j; for (k = 0; k < T0.length; k++) { var R = LANE[T0[k][0]], n = T0[k][1], q = t * T0[k][2] / R.L; for (i = 0; i < n; i++, id++) { onRing(R, q + i / n, _s); j = (i * 3 + k * 2 + (i >> 2)) % 4; float(sc === 8 && k === 1 && on('b') ? sk[j] : skl[j], _s.x, _s.z, _s.yaw, t, A, storm, id, SKC[(i * 5 + k) % 6], SIZE[j], 0, j, T0[k][2]); } }
  if (sc === 4) { var bz = F.launchZ(H.uLens === undefined ? u : H.uLens); for (i = 0; i < CONVOY.length; i++) { var C = CONVOY[i]; float(on('b') ? sk[C[2]] : skl[C[2]], C[0] + Math.sin(t * 0.23 + i * 2) * 0.35, bz + C[1] + Math.sin(t * 0.17 + i * 1.3) * 0.9, PI / 2 + Math.sin(t * 0.21 + i) * 0.05, t, A, storm, 40 + i, SKC[(i * 2 + 1) % 6], SIZE[C[2]], 0, C[2], 3.2); } }
  for (i = 0; i < 2; i++) { // the pilots keep to their own small rounds; when a ship comes in, one follows off its quarter
    onRing(i ? LANE.pe : LANE.pw, t * 2.4 / LANE.pw.L, _s); var px = _s.x, pz = _s.z, py = _s.yaw, S = ships[3 + i]; if (!S) continue; var hd = py;
    if (sc === 7) { var qa = arrive(i, u), esc = 1 - smooth(1.02, 1.45, qa); if (esc > 0) { var eb = trackPoint(i, qa, _p3) - 33 / TRK[i].L; onTrack(i, eb, _p3); var ex = _p3.x + 6 * smooth(70, 40, _p3.z), ez = _p3.z - Math.min(0, eb) * 420; if (qa > 0.9) ez = Math.max(ez, 18.5); px = lerp(px, ex, esc); pz = lerp(pz, ez, esc); if (esc > 0.5) hd = S.yaw; } }
    var st = STEER[i], sd = t - st.t, tn = hd - st.y; tn -= Math.round(tn / 6.2832) * 6.2832; if (st.s !== shotIs || sd < 0 || sd > 0.3) st.y = hd; else { var mxs = sd * 1.1; st.y += Math.max(-mxs, Math.min(mxs, tn)); } st.s = shotIs; st.t = t; py = st.y;
    if (sc !== 6 && sc !== 1) float(pil, px, pz, py, t, A, storm, 60 + i, null, 1, 0.05, 4, 2.4); }
  if (sc !== 1) for (i = 0; i < 8; i++) float(buo[on('b') && sc === 4 ? 0 : 1], BUOYS[i][0], BUOYS[i][1], i, t, A, storm + 1, 70 + i, BUOYS[i][2] < 0 ? REDB : GRNB, 1.15, 0.05, 5, 0);
}

/* ================================================================ DOCKERS ================================================================ */
/* rigid wooden parts turned in the vertex shader. aA: stride phase, stride, arm on +z, arm on -z. aB: seat (0 stand, 1 sit), head, elbows, lean */
var RIGV = ['attribute vec4 aTan; attribute vec4 aA; attribute vec4 aB;', 'void turn(inout vec3 p, inout vec3 n, vec2 o, float a){ float c = cos(a), s = sin(a); mat2 r = mat2(c, s, -s, c); p.xy = o + r * (p.xy - o); n.xy = r * n.xy; }',
  'void puppet(inout vec3 p, inout vec3 n){ int k = int(aTan.x * 20.0 + 0.5); float si = k == 2 || k == 3 || k == 6 || k == 7 ? 1.0 : -1.0, sw = sin(aA.x) * aA.y * si;',
  '  if (k > 1 && k < 6) { float th = sw * 0.52 + aB.x * 1.45, kn = max(0.0, cos(aA.x) * si) * aA.y * 0.95 + aB.x * 1.40; if (k == 3 || k == 5) turn(p, n, vec2(0.0, 0.58), -kn); turn(p, n, vec2(0.0, 1.06), th); }',
  '  else if (k > 5) { float a = -sw * 0.55 + (si > 0.0 ? aA.z : aA.w), el = aB.z + aA.y * 0.25; if (k == 7 || k == 9) turn(p, n, vec2(0.0, 1.40), el); turn(p, n, vec2(0.0, 1.86), a); }',
  '  else if (k == 1) { float c = cos(aB.y), s = sin(aB.y); p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x); turn(p, n, vec2(0.0, 2.02), -aB.w * 0.6); }',
  '  if (k < 2 || k > 5) turn(p, n, vec2(0.0, 1.0), -aB.w); }'].join('\n');
/* the crew's faces are painted like Joel's, only simpler: tall dark eyes with one light in them, a lash, a brow, a small smile. Skin is known by its roughness */
var FACES = ['varying float vFace; float dab(float d, float px){ return smoothstep(px, -px, d); }',
  'if (abs(vMask.g - 0.55) < 0.04) c = mix(c * vec3(1.18, 0.90, 1.02) + alb * uSky * vec3(0.12, 0.08, 0.08), c, b); if (vFace > 0.5 && vO.x > 0.08 && abs(vMask.g - 0.55) < 0.04) { vec2 f = vec2(abs(vO.z), vO.y - 2.300); float px = max(fwidth(vO.z), fwidth(vO.y)) * 0.8 + 1e-5, mood = fract(vId * 7.7); vec3 lv = uKey * mix(0.40, 0.62, b) + amb * 0.8; vec2 e = (f - vec2(0.098, 0.006)) / vec2(0.037, 0.047); vec3 k = c; k = mix(k, vec3(0.78, 0.74, 0.70) * lv, dab((length(e * vec2(0.80, 1.0)) - 1.0) * 0.040, px)); k = mix(k, mix(vec3(0.16, 0.055, 0.022), vec3(0.022, 0.010, 0.010), smoothstep(-0.7, 0.3, e.y)) * lv, dab((length((f - vec2(0.095, 0.006)) / vec2(0.0265, 0.043)) - 1.0) * 0.030, px)); k = mix(k, vec3(1.1) * lv, dab(length(vec2(vO.z - sign(vO.z) * 0.095 - 0.009, f.y - 0.022)) - 0.0085, px)); float la = 0.050 - e.x * e.x * 0.020; k = mix(k, vec3(0.020, 0.010, 0.010) * lv, dab(abs(f.y - la) - 0.0075, px) * step(abs(e.x), 1.25)); k = mix(k, vec3(0.045, 0.024, 0.020) * lv, dab(abs(f.y - 0.098 - 0.010 * mood + (f.x - 0.09) * (f.x - 0.09) * 5.0) - 0.0085, px) * step(abs(f.x - 0.098), 0.046)); k = mix(k, vec3(0.13, 0.030, 0.022) * lv, dab(abs(f.y + 0.118 - f.x * f.x * (4.0 + 4.0 * mood)) - 0.0050, px) * step(f.x, 0.050)); k = mix(k, k * vec3(0.72, 0.50, 0.48), dab(length((f - vec2(0.0, -0.060)) / vec2(0.021, 0.011)) * 0.01 - 0.01, px)); c = k; c += alb * vec3(0.16, 0.0, 0.0) * uKey * smoothstep(1.0, 0.2, length((f - vec2(0.150, -0.060)) / vec2(0.055, 0.035))); }'];
var crew = [], crewLo, kit = {}, TINT = [0xA08A66, 0x845048, 0x41625F, 0xCDBFA8, 0x4E6C5C, 0x7E8C8A, 0x6E5949].map(hexCol);
/* everyone has a beat of their own: act, puppet, colour, then x0,x1,z,speed for those who walk, or x,z,facing for those who stay. Free ground only, the lanes of H.port.paths: z -7.2 beside the belt, z -11.2 behind the cranes, and the yard's own; nobody shares a stretch with anybody */
var CREW = [
  ['walk', 1, 1, -170, -152, -8.4, 1.5], ['walk', 3, 0, -150.5, -141, -8.35, 1.2], ['wave', 0, 2, -129.3, -9.3, -1.2], ['sit', 4, 5, -133.2, -9.35, -1.35], ['carry', 2, 0, -121, -110, -16.6, 1.0], ['idle', 2, 3, -107.5, -11.4, -1.9], ['idle', 1, 4, -103.6, -7.3, -1.9], ['wave', 0, 6, -123.9, -12.6, -1.3],
  ['walk', 0, 3, -74, -60, -7.35, 1.4], ['truck', 2, 1, -57, -42, -7.3, 1.3], ['idle', 3, 2, -39.6, -7.25, 2.4], ['wave', 1, 0, -27.4, -7.2, -1.0], ['walk', 4, 4, -37.5, -29.5, -7.2, 1.2],
  ['carry', 0, 1, 0, 20, -11.2, 1.1], ['walk', 3, 5, -10, 14, -7.2, 1.5], ['idle', 2, 3, 24, -11.2, 1.2], ['truck', 1, 2, 27, 46, -11.2, 1.3], ['walk', 0, 0, 17, 42, -7.2, 1.4], ['sit', 4, 2, 50, -11.3, -1.2], ['carry', 2, 4, 56, 80, -11.2, 1.1], ['walk', 3, 1, 46, 72, -7.2, 1.5], ['wave', 1, 3, 84, -11.2, -1.4], ['walk', 4, 5, 76, 104, -7.2, 1.2], ['truck', 0, 6, 88, 116, -11.2, 1.3], ['idle', 2, 0, 120, -11.2, -1.0], ['walk', 3, 2, 108, 134, -7.2, 1.5],
  ['carry', 1, 0, 126, 146, -11.2, 1.1], ['walk', 0, 4, 138, 163, -7.2, 1.4], ['idle', 4, 1, 167.3, -7.3, -0.9], ['sit', 1, 6, 171.6, -9.4, -0.6], ['wave', 3, 2, 165.5, -11.2, 0.4], ['truck', 2, 3, 178, 196, -11.1, 1.1]
];
function buildCrew() {
  var ex = { aA: 4, aB: 4 }, M = pooled({ CLOTH: 1, DET: '1.1', BUMP: '0.0', BRUSH: '0.12', INSTCOL: TINTED, VERT_HEAD: 'varying float vFace; ' + RIGV, VERT_BODY: 'puppet(p.xyz, n); vFace = abs(aTan.x * 20.0 - 1.0) < 0.5 ? 1.0 : 0.0; vCol.a = 0.45 + 0.55 * vCol.a;', FRAG_HEAD: FACES[0], FRAG_LAST: FACES[1] }), S = new T.ShaderMaterial({ vertexShader: RIGV + '\nvoid main(){ vec3 q = position, n = vec3(0.0, 1.0, 0.0); puppet(q, n); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(q, 1.0); }', fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', colorWrite: false, side: T.DoubleSide });
  for (var i = 0; i < 5; i++) { crew.push(new Pool('crew_' + i, M, 14, ex).shade('crew_lo')); crew[i].mesh.userData.shMat = S; } crewLo = new Pool('crew_lo', M, 40, ex).shade('crew_dim'); crewLo.mesh.userData.shMat = S;
  var K1 = pooled(); kit.truck = new Pool(H.model.crew_truck_lo ? 'crew_truck_lo' : 'crew_truck', K1, 6); kit.box = new Pool('crew_box', K1, 4); kit.stool = new Pool('crew_stool', K1, 4);
}
var HGT = [0.98, 1.10, 0.90, 0.97, 1.02];
function person(k, x, y, z, yaw, col, id, ph, amp, a1, a2, seat, head, el, lean) {
  var nr = on('c') ? CREWNEAR[sc] : null, ci = id >= 50 ? id - 50 : id, P = nr && ci >= nr[0] && ci < nr[1] ? crew[k] : crewLo, h = HGT[k] * (0.97 + 0.06 * hash(id)), w = (2 - HGT[k]) * 0.98, i; if (amp > 0) y += Math.abs(Math.cos(ph)) * 0.05 * amp - 0.04 * amp; if (seat) y -= 0.36 * h; _mm.copy(trs(x, y, z, yaw, 0, w, h, w)); i = P.add(_mm, col, id); if (i < 0) return;
  var a = P.ex.aA.array, b = P.ex.aB.array, j = i * 4; a[j] = ph; a[j + 1] = amp; a[j + 2] = a1; a[j + 3] = a2; b[j] = seat; b[j + 1] = head; b[j + 2] = el; b[j + 3] = lean;
}
function updateCrew(u, t, storm) {
  if (sc === 0 || sc === 4 || sc === 6 || sc === 10) return; var tp = Math.floor(t * 12) / 12, i, n = sc === 3 ? 22 : CREW.length, thin = H.q.crowd < 1, hurry = sc === 5 ? 1.5 : 1;               // puppets are moved on twos
  for (i = 0; i < n; i++) { if (thin && i % 4 === 2 || sc === 9 && i > 7 && i < 18) continue;
    var c = CREW[i], k = c[1], col = TINT[c[2]], h = hash(i + 0.5), x, z, yaw, act = c[0], T1 = 5 + h * 4, q = tp / T1 + h * 7, nn = Math.floor(q), look = lerp(hash(nn + i * 7) - 0.5, hash(nn + 1 + i * 7) - 0.5, smooth(0, 0.18, q - nn)) * 1.4;
    if (act === 'walk' || act === 'truck' || act === 'carry') {
      var x0 = c[3], x1 = c[4], sp = c[6] * hurry, L = x1 - x0, turn = 1.6, P = 2 * (L / sp + turn), w = fract(tp / P + h) * P, half = P / 2, dir = w < half ? 1 : -1, r = w % half, go = r < L / sp, d = go ? r * sp : L; x = dir > 0 ? x0 + d : x1 - d; z = c[5] + (act === 'walk' ? Math.sin(i * 3.1) * 0.12 : 0); yaw = dir > 0 ? 0 : PI; if (!go) yaw += PI * ease((r - L / sp) / turn);
      var ph = tp * sp * 2.55 + i, st = go ? Math.min(1, Math.min(d, L - d) * 3 + 0.25) : 0.35, cy = Math.cos(yaw), sy = Math.sin(yaw);
      if (act === 'walk') person(k, x, QY, z, yaw, col, i, ph, st * 0.95, 0, 0, 0, look * 0.4, 0.1, 0.05 * hurry);
      else if (act === 'truck') { person(k, x, QY, z, yaw, col, i, ph, st * 0.8, 0.52, 0.52, 0, 0, 0.75, 0.10); _mm.copy(trs(x + cy * 1.10, QY + 0.02, z - sy * 1.10, yaw, 0.0, 1.05, 1.05, 1.05)); kit.truck.add(_mm, null, i); }
      else { person(k, x - cy * 1.18, QY, z + sy * 1.18, yaw, col, i, ph, st * 0.7, 0.42, 0.42, 0, 0, 0.95, 0.02); person((k + 3) % 5, x + cy * 1.18, QY, z - sy * 1.18, yaw, TINT[(c[2] + 2) % 7], i + 50, ph + PI, st * 0.7, -0.55, -0.55, 0, 0, 0.12, 0.02); _mm.copy(trs(x, QY + 0.92 + Math.abs(Math.cos(ph)) * 0.04 * st, z, yaw, 0, 1.12, 1.12, 1.12)); kit.box.add(_mm, null, i); }
    } else {
      x = c[3]; z = c[4]; yaw = c[5]; var br = Math.sin(tp * 1.7 + i) * 0.03;
      if (act === 'wave') { var wv = smooth(0.0, 0.10, q - nn) * (1 - smooth(0.62, 0.74, q - nn)) * (nn % 2 ? 1 : 0.0); person(k, x, QY, z, yaw, col, i, 0, 0, 0.05 + br, lerp(0.1, 2.75, wv), 0, look * 0.5 * (1 - wv), 0.12 + wv * (0.25 + Math.sin(tp * 9) * 0.35), br); }
      else if (act === 'sit') { person(k, x, QY + 0.02, z, yaw, col, i, 0, 0, 0.75 + br, 0.70, 1, look * 0.8, 0.55, 0.10 + br); _mm.copy(trs(x - Math.cos(yaw) * 0.05, QY, z + Math.sin(yaw) * 0.05, yaw + 0.3, 0, 1, 1, 1)); kit.stool.add(_mm, null, i); }
      else person(k, x, QY, z, yaw + look * 0.25, col, i, 0, 0, 0.25 + br, i % 2 ? 0.95 : 0.15, 0, look, i % 2 ? 1.5 : 0.2, 0.03 + br);
    } }
}

/* ================================================================ ROAD, SMOKE, FAR GULLS, SPARKS ================================================================ */
var life = {};
function buildLife() {
  var M = pooled({ INSTCOL: TINTED }); life.lorry = new Pool(H.model.lorry_lo ? 'lorry_lo' : 'lorry', M, 5); life.van = new Pool(H.model.van_lo ? 'van_lo' : 'van', M, 5); var W = pooled({ CLOTH: 1, DET: '0.9', BUMP: '1.3', BRUSH: '0.25', FRAG_LAST: 'float wr2 = dot(normalize(vN), uSun) * 0.5 + 0.5; c = mix(c, alb * (uSky * (0.75 + 0.35 * n.y) + uGnd * 0.3 + uKey * 0.52 * wr2 * wr2) * (0.93 + 0.14 * d.g), 0.72);' }); life.smoke = new Pool('smoke', W, 26, null, false);
  life.gull = new Pool('gull_far', pooled({ VERT_HEAD: 'attribute float aFl;', VERT_BODY: 'float wg = abs(position.z); p.y += wg * aFl * 0.7 - wg * wg * 0.12 * (1.0 + aFl);' }, {}, { side: T.DoubleSide }), 20, { aFl: 1 }, false);
  var g = new H.Geo(); g.add(new T.OctahedronGeometry(0.11, 0), null, 0xFFE2A8); life.spark = new Pool(index(g.build()), pooled({ FRAG_LAST: 'c = mix(vec3(4.0, 2.4, 0.9), vec3(1.6, 0.42, 0.08), vId);' }), 16, null, false);
}
function index(g) { var n = g.attributes.position.count, I = new Uint16Array(n), i; for (i = 0; i < n; i++) I[i] = i; g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g; }
/* 1 while the whole ball is in the picture, 0 before the frame would cut it */
function inFrame(x, y, z, r) { var i, p, d, m = 1e9; for (i = 0; i < 4; i++) { p = fr.planes[i]; d = p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant; if (d < m) m = d; } return smooth(r * 0.55, r * 1.25, m); }
var LCOL = [0x845048, 0x41625F, 0xA08A66, 0x4E6C5C, 0xCDBFA8, 0x3A5265].map(hexCol), WHITE = hexCol(0xffffff);
function updateLife(u, t, storm) {
  var i, s, k; if (sc !== 6 && sc !== 1) for (i = 0; i < 8; i++) { var dir = i % 2 ? 1 : -1, x = fract(t * 9.5 * dir / 660 + (i >> 1) / 4 + (i % 2) * 0.13 + hash((i >> 1) + 3) * 0.08) * 660 - 330; _mm.copy(trs(x, QY + 0.06, -38.5 + dir * 1.6, dir > 0 ? 0 : PI, 0, 1, 1, 1)); (i % 4 < 2 ? life.lorry : life.van).add(_mm, LCOL[i % 6], i); }
  if (sc !== 1 && storm < 0.75) for (s = 0; s < 5; s++) { var S = ships[s]; if (!S.vis || sc === 9 && s < 2) continue; var way = s > 2 ? smooth(1.2, 0.7, arrive(s - 3, u)) : 0, P = life.smoke, pw = 0.5 + way * 0.5;
    for (k = 0; k < 7; k++) { var ag = fract(t * 0.06 + k / 7 + s * 0.13), sz = (0.55 + ag * 1.9) * (1 - ag * ag * ag) * pw * smooth(0, 0.06, ag) * 1.25; _v.set(-19.4, 16.3, 0).applyMatrix4(S.m); _mm.copy(trs(_v.x - ag * (9 + storm * 26) * pw, _v.y + ag * (10 - storm * 6) * pw + Math.sin(ag * 6 + k) * 0.4, _v.z + ag * (2.5 - storm * 9), k * 2.1 + ag * 1.4, ag * 0.7, sz, sz * 0.92, sz)); H.tuft(_v.x - ag * (9 + storm * 26) * pw, _v.y + ag * (10 - storm * 6) * pw + Math.sin(ag * 6 + k) * 0.4, _v.z + ag * (2.5 - storm * 9), (0.75 + ag * 2.9) * pw * 1.3, smooth(0, 0.05, ag) * 1.45 * (1 - Math.pow(ag, 1.6)) * inFrame(_v.x - ag * (9 + storm * 26) * pw, _v.y + ag * (10 - storm * 6) * pw, _v.z + ag * (2.5 - storm * 9), (0.75 + ag * 2.9) * pw * 1.3), s * 9 + k, 1.08); } }
  var gone = smooth(4.7, 5.5, u) * (1 - smooth(7.7, 8.4, u)); if (gone < 0.98) for (i = 0; i < 18; i++) { var c = i % 4, cx = c === 0 ? TX : c === 1 ? 20 : c === 2 ? 80 : -120, cz = c === 0 ? TZ + 20 : c === 1 ? 40 : c === 2 ? 30 : 20, r = 14 + hash(i) * 26, w = (0.16 + hash(i + 9) * 0.14) * (i % 2 ? 1 : -1), an = t * w + i * 2.4, gy = 22 + hash(i + 3) * 22 + Math.sin(t * 0.4 + i) * 3 + gone * 160, q = fract(t * 0.13 + i * 0.37), fl = Math.sin(t * 9 + i) * (1 - smooth(0.35, 0.45, q)) + 0.25 * smooth(0.35, 0.45, q);
    _mm.copy(trs(cx + Math.cos(an) * r * 1.5 + gone * 300, gy, cz + Math.sin(an) * r - gone * 200, Math.atan2(-Math.cos(an) * w, -Math.sin(an) * w * 1.5), 0, 1.15, 1.15, 1.15, (w > 0 ? 1 : -1) * 0.3)); { var gd = Math.pow(_mm.elements[12] - H.CAM.p.x, 2) + Math.pow(_mm.elements[13] - H.CAM.p.y, 2) + Math.pow(_mm.elements[14] - H.CAM.p.z, 2); if (gd < 1600) continue; if (gd < 3844) _mm.scale(_v2.setScalar(smooth(40, 62, Math.sqrt(gd)))); } k = life.gull.add(_mm, WHITE, i); if (k >= 0) life.gull.ex.aFl.array[k] = fl; }
  var weld = smooth(0.2, 0.6, u) * (1 - smooth(2.2, 2.9, u)); if (weld > 0.01) for (i = 0; i < 16; i++) { var ph = t * (1.6 + hash(i)) + hash(i + 2) * 10, a = fract(ph), bn = Math.floor(ph); if (hash(Math.floor(t * 0.7) * 1.7) < 0.35 || hash(bn + i * 13) < 0.4) continue; var ss = weld * (1 - a) * 1.2; _mm.copy(trs(YARDX - 1.2 + (hash(i * 9 + bn) - 0.5) * 4 * a, CONV + 1.6 + a * 3.0 - a * a * 5.2, CZ - 1.1 + (hash(i * 5 + bn) - 0.7) * 3.4 * a, ph, ph, ss, ss, ss)); life.spark.add(_mm, WHITE, i); }
  if (H.ram && sc < 3) { var best = 9, hit = 9; for (i = 0; i < 36; i++) { var b = BOXES[i], a2 = u - b.uB; if (a2 > 0.04 && u < b.uStop) { a2 = YARDX + (a2 - 0.04) * VIN; best = Math.min(best, Math.abs(a2 + 107)); hit = Math.min(hit, Math.abs(a2 + 125)); } } H.ram.position.y = CONV + BH + 0.4 + smooth(0.6, 3.2, best) * 3.6; if (H.port) H.port.hammerK = sc === 1 ? 1 - smooth(0.7, 3.4, hit) : null; }     // the press comes down on every box that passes, and so does the test hammer
}

/* ================================================================ ROPES ================================================================ */
/* laid rope: three strands that wind, drawn on short straight lengths. aL = metres along the line, length, thickness, 1 = steel wire */
var NR = 190, FALLS = 16, ropeP, rn = FALLS, _a3 = new T.Vector3(), _b3 = new T.Vector3(), _d3 = new T.Vector3(), _w3 = new T.Vector3(), ra = new T.Vector3(), rb = new T.Vector3(), rc = new T.Vector3(), run = 0;
function buildRopes() {
  var g = new T.CylinderGeometry(0.5, 0.5, 1, 8, 1, true), n = g.attributes.position.count, C = new Uint8Array(n * 4), K4 = new Uint8Array(n * 4), i; for (i = 0; i < n; i++) { C[i * 4] = 205; C[i * 4 + 1] = 182; C[i * 4 + 2] = 138; C[i * 4 + 3] = 255; K4[i * 4 + 1] = 235; } g.deleteAttribute('uv'); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); g.setAttribute('aMask', new T.BufferAttribute(K4, 4, true)); g.boundingSphere = new T.Sphere(new T.Vector3(), 0.7);
  ropeP = new Pool(g, pooled({ VERT_HEAD: 'attribute vec4 aL; varying vec4 vL; varying vec3 vAx;', VERT_BODY: 'vL = vec4(aL.x + (position.y + 0.5) * aL.y, aL.z, aL.w, 0.0); vAx = normalize(mat3(modelMatrix) * (instanceMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);', FRAG_HEAD: '\nvarying vec4 vL; varying vec3 vAx;',
    FRAG_BODY: 'float tw = vL.x / (vL.y * 3.1) * 6.2832 + atan(vO.z, vO.x) * 3.0; float far = 1.0 - smoothstep(0.6, 2.2, fwidth(vL.x / (vL.y * 3.1) * 6.2832)); float cs = cos(tw), sn = sin(tw); vec3 sd = normalize(cross(vAx, normalize(vN)) + 1e-4); n = normalize(normalize(vN) - (vAx * 0.75 + sd * 0.55) * sn * 0.75 * far); alb *= mix(0.86, 0.62 + 0.46 * smoothstep(-1.0, 0.7, cs), far) * (0.9 + 0.2 * texture2D(uDet, vec2(tw * 0.08, vL.x * 0.9)).g); ao *= mix(0.9, 0.55 + 0.45 * smoothstep(-1.0, 0.3, cs), far); if (vL.z > 0.5) { alb = vec3(0.035, 0.045, 0.05); rough = 0.45; }' }), NR, { aL: 4 });
}
function seg(i, a, b, th, wire) { _d3.subVectors(b, a); var l = _d3.length(); if (l < 1e-4) { ropeP.mesh.instanceMatrix.array.fill(0, i * 16, i * 16 + 16); return; } _q.setFromUnitVectors(UP, _d3.divideScalar(l)); _m2.compose(_w3.addVectors(a, b).multiplyScalar(0.5), _q, _v2.set(th, l * 1.015, th)); _m2.toArray(ropeP.mesh.instanceMatrix.array, i * 16); var L = ropeP.ex.aL.array, j = i * 4; L[j] = run; L[j + 1] = l; L[j + 2] = th; L[j + 3] = wire; if (ropeP.id.array[i] !== i) { ropeP.id.array[i] = i; ropeP.di = true; } run += l; }
function fall(i, a, b) { run = 0; seg(i, a, b, 0.10, 1); }
H.ropeSeg = function (a, b, th) { if (rn < NR) { run = 0; seg(rn++, a, b, th, 0); } };
H.rope = function (a, b, sag, th, n, wob, t) { n = n || 10; run = 0; _a3.copy(a); for (var i = 1; i <= n; i++) { var f = i / n, k = Math.sin(f * PI); _b3.lerpVectors(a, b, f); _b3.y -= sag * k; if (wob) { _b3.x += Math.sin(f * 9 + t * 17) * wob * k; _b3.y += Math.cos(f * 11 + t * 21) * wob * k; } if (rn < NR) seg(rn++, _a3, _b3, th, 0); _a3.copy(_b3); } };
/* bow and stern lines for every hull that is alongside. Sirocco's bow line is the one that gets cut */
function mooring(u, t, storm) {
  for (var s = 0; s < 5; s++) { var S = ships[s]; if (!S.vis || s > 2 && arrive(s - 3, u) < 1) continue; var near = sc === 6 && s === 1 || sc === 8 && s === 2;
    for (var e = 0; e < 2; e++) { ra.set(e ? -20.0 : 16.7, e ? 5.0 : 5.27, e ? -4.22 : -3.5).applyMatrix4(S.m); var px = Math.round((S.x + (e ? -27 : 18.5) + 200) / 12.5) * 12.5 - 200;
      if (s === 1) { px = e ? 12.5 : CUT.x; if (u > 6.30 || H.ropeT > 0) { var w = H.ropeT > 0 ? sat((t - H.ropeT) / 0.8) : 1; if (e) { if (u < 6.32) { rb.set(px, QY + 0.9, -0.9); H.rope(rb, ra, 0, 0.2, 9, 0.1, t); } else if (u < 6.5) { rb.copy(ra); rb.y -= 6; rb.x -= 2; H.rope(ra, rb, 0, 0.2, 5, 0.5, t); } } else if (u < 6.6) { rb.copy(ra); rb.y = lerp(ra.y + 7, 0, H.out(w)); rb.x += lerp(-7, 1, w); rb.z -= lerp(6, 1.5, w); H.rope(ra, rb, -lerp(3, 0, w), 0.16, 16, (1 - w) * 0.55, t * 2); } continue; } }
      rb.set(px, QY + 0.9, -0.9); var tight = s === 1 ? smooth(5.6, 6.1, u) : 0; H.rope(rb, ra, lerp(1.6 + Math.sin(t * 0.9 + s + e) * 0.3, 0.05, Math.max(tight, storm * 0.5)), 0.2, near ? 14 : 8, tight * 0.09, t);
    } }
}

/* ================================================================ THE TITLE, spelled in containers on a barge ================================================================ */
var FONT = { J: ['..X', '..X', '..X', 'X.X', 'XXX'], O: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'], E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'], L: ['X..', 'X..', 'X..', 'X..', 'XXX'], H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'] };
function spell(w) { var r = [], n = w.length, W = n * 3 * BL + (n - 1) * 1.9; for (var i = 0; i < n; i++) for (var c = 0; c < 3; c++) for (var y = 4; y >= 0; y--) if (FONT[w[i]][4 - y][c] === 'X') r.push([-W / 2 + BL / 2 + i * (3 * BL + 1.9) + c * BL, 3.0 + BH / 2 + y * (BH + 0.02), 0, i, y]); r.sort(function (a, b) { return a[4] - b[4] || a[0] - b[0]; }); return r; }
var JOEL = spell('JOEL'), HELLO = spell('HELLO'), NT = HELLO.length, barge = H.barge = { x: 0, z: 0, yaw: 0, y: 0, t0: -1 }, bargeMesh, title, flood = { value: 0 };
var LC = [[0x9A6056, 0x885148], [0xB39C78, 0xA08A66], [0x4F7674, 0x41625F], [0xAE7A6A, 0x9A6056], [0xA3AFAB, 0x8E9C99]].map(function (a) { return a.map(function (h) { return new T.Color(h).multiplyScalar(1.0); }); }), LN = [0x7DA8A2, 0x6A9690].map(function (h) { return new T.Color(h).multiplyScalar(1.0); });
function buildTitle() { bargeMesh = new T.Mesh(H.model.barge_lo || H.model.barge, fmat()); bargeMesh.matrixAutoUpdate = false; bargeMesh.matrixWorldAutoUpdate = false; bargeMesh.layers.enable(1); bargeMesh.layers.enable(2); bargeMesh.frustumCulled = false; scene.add(bargeMesh); var d = {}, k; for (k in BOXV) d[k] = BOXV[k]; d.FRAG_HEAD = '\nvarying float vVer; varying float vPx; uniform float uFlood;'; d.FRAG_LAST = 'c += alb * vec3(1.0, 0.84, 0.62) * uFlood * (0.55 + 0.45 * smoothstep(14.0, 2.0, vW.y)) * (0.55 + 0.45 * abs(n.x));'; title = new Pool(H.model.container_lo || H.model.container, pooled(d, { uFlood: flood }), NT, { aVer: 1 }, true, true).shade('container_dim'); }
function updateTitle(u, t, A, still) {
  var night = sc > 5, W = night ? HELLO : JOEL, i, b = barge, vis = sc === 0 || sc === 10 && H.SHOTS[H.shotNow].id !== 'harbour'; bargeMesh.visible = vis; if (!vis) { hulls[5].w = 0; b.t0 = sc === 1 ? b.t0 : -1; return; } if (b.t0 < 0) b.t0 = t;
  var bs = b.s || 1;                                                                                               // the director moors it (x, z, yaw, size) so that the word fits the lens
  var it = still ? 9 : t - b.t0; hulls[5].set(b.x, b.z, b.yaw, 1.78 * bs); flood.value = U.uNight.value * (night ? 2.6 : 0.5) + (night ? 0 : 0.30);
  b.y = waveH(b.x, b.z, t, A) * 0.4; _e.set(Math.sin(t * 0.6) * 0.012, b.yaw, Math.sin(t * 0.5 + 1) * 0.006); _mm.makeRotationFromEuler(_e); _mm.scale(_v.set(bs, bs, bs)); _mm.setPosition(b.x, b.y, b.z); bargeMesh.matrix.copy(_mm); bargeMesh.matrixWorld.copy(_mm);
  for (i = 0; i < W.length; i++) { var p = W[i], d = 0.35 + p[4] * 0.34 + (p[0] + 40) * 0.006 + hash(i) * 0.12, f = sat((it - d) / 0.62); if (f <= 0) continue; var fallY = f < 0.72 ? 1 - (f / 0.72) * (f / 0.72) : Math.sin((f - 0.72) / 0.28 * PI) * 0.018, tilt = (1 - sat(f / 0.72)) * (hash(i + 3) - 0.5) * 0.7, sq = 1 - Math.max(0, Math.sin(sat((f - 0.72) / 0.12) * PI)) * 0.06;
    _m.multiplyMatrices(_mm, trs(p[0], p[1] + fallY * (H.CAM && H.CAM.tall ? 80 : 46), p[2], tilt, tilt * 0.6, 1, sq, 1)); var c = (i * 7) % 3 ? 0 : 1; title.add(_m, night && p[3] === 2 ? LN[c] : LC[p[3]][c], i, true); }
}

/* ================================================================ THINGS THAT HAPPEN ONCE. They run on the clock, and only going forward ================================================================ */
var FX = [], fxn = 0; for (var fi = 0; fi < 16; fi++) FX.push({ on: false, x: 0, y: 0, z: 0, s: 0, n: 0, d: 1, t: 0, spread: 1, lean: 0, seed: 0 });
H.fx = function (x, y, z, s, n, dur, spread, lean) { var f = FX[fxn % 16]; f.on = true; f.x = x; f.y = y; f.z = z; f.s = s; f.n = n; f.d = dur; f.t = H.now || 0; f.spread = spread; f.lean = lean; f.seed = fxn * 7 + 3; fxn++; };
function runFx(t) { if (!H.splash) return; for (var i = 0; i < 16; i++) { var f = FX[i]; if (!f.on) continue; var a = (t - f.t) / f.d; if (a > 1 || a < 0) f.on = false; else H.splash(f.x, f.y, f.z, a, f.s, f.n, f.seed, f.spread, f.lean); } }
var stamp, FAILC = hexCol(0x845048);
var DUDB = 1.02 + DUDAT * STEP, DUDU = DUDB + 0.04 + (-119.4 - YARDX) / VIN;
function updateDud(u) { // the box that fails its test: it rides the belt in its own place, TEST prints the word on it as it passes under, SCAN throws it out
  stamp.visible = false; if (sc !== 1 || u < DUDB + 0.027) return; var x = Math.min(-119.4, YARDX + Math.max(0, u - DUDB - 0.04) * VIN), g = sat((u - DUDU) / 0.075), rise = ease((u - DUDB - 0.027) / 0.013), y1 = F.skipY;
  _mm.copy(trs(x, lerp(CONV - BH / 2 - 0.9, BY, rise) + (g > 0 ? 17 * g * (1 - g) + (y1 - BY) * g : 0), lerp(CZ, -10.6, g), g * 0.5, g * 0.22, 1, 1, 1, -g * 5.9)); putBox(_mm, FAILC, 99, 0, true); if (x > -129) { stamp.visible = true; stamp.matrix.copy(_mm); stamp.matrixWorld.copy(_mm); }
}
var lastU = -1;
function moments(u, t) { var f = lastU, i, b, us; lastU = u; if (sc === 1 && f >= 0 && f < DUDU && u >= DUDU && u - f < 0.35 && H.port && H.port.ring) H.port.ring(t); if (f < 0 || u <= f || u - f > 0.35 || sc !== 6) return;
  for (i = 0; i < 36; i++) { b = BOXES[i]; if (!b.lost) continue; us = 6.40 + b.c * 0.045 + (b.slot[2] > 0 ? 0.03 : 0) + 0.15; if (f < us && u >= us) { _v.set(b.slot[0], 0, b.slot[2] - 9).applyMatrix4(ships[1].m); H.fx(_v.x, 0, _v.z, 7, 40, 1.4); } }
  if (f < 6.60 && u >= 6.60) for (i = 0; i < 5; i++) H.fx(18 + i * 13, 1, 30 - (i % 2) * 8, 15 + (i % 3) * 3, 60, 2.1, 0.8, 0.1); if (f < 6.9 && u >= 6.9) H.fx(ships[1].x, 0, ships[1].z, 13, 80, 2.0, 0.8); }

/* ---------- the launch HELM. The director places it: H.boat is a group, H.boat.userData.wheel turns round z ---------- */
function buildLaunch() {
  var G = H.boat = new T.Group(), M = fmat(), m = new T.Mesh(H.model.launch, M), w = new T.Mesh(H.model.launch_wheel, M); [m, w].forEach(function (q) { q.layers.enable(1); G.add(q); }); G.userData.hull = m; G.userData.low = new T.Mesh(H.model.launch_lo || H.model.launch, M); G.add(G.userData.low); if (H.model.launch_lo) m.userData.shGeo = H.model.launch_lo; w.position.set(0.66, 2.55, 0); w.rotation.y = PI / 2; G.userData.wheel = w; G.userData.perch = new T.Vector3(4.35, 3.13, 0); G.visible = false; scene.add(G);
  H.chair = H.mesh(H.model.bosun_seat, M); H.chair.visible = false;                 // the bosun's chair: 0 = top of the seat, hang the fall from y 2.92 (F.chairTop)
}
F.boxM = boxM; F.tracks = { arrive: arrive, lanes: LANE, buoys: BUOYS };
F.chairTop = 2.92; F.perch = { roof: [-15.2, 13.1, 3.1], boatdeck: [-14.6, 10.56, 3.8], stage: [-16.4, 13.105, 0.4] };           // places on a ship to stand or sit, local to it

/* ================================================================ */
var pools = [];
H.fleetInit = function () {
  if (F.ready || !H.model.ship_base) return; F.plateAt = []; for (var i = 0; i < 36; i++) F.plateAt.push(H.platePos(i));
  buildShips(); buildCranes(); buildBoxes(); buildBoats(); buildCrew(); buildLife(); buildRopes(); buildTitle(); buildLaunch(); plate = new Pool('ledger_plate', pooled({ INSTCOL: TINTED }), 36);
  stamp = new T.Mesh(H.model.failed_stamp, fmat({ FRAG_BODY: 'if (vW.x < -124.95 + (d.g - 0.5) * 0.12) discard;' })); stamp.matrixAutoUpdate = false; stamp.matrixWorldAutoUpdate = false; stamp.frustumCulled = false; scene.add(stamp);
  var add = function (p) { pools.push(p); }, k; for (k in cr) add(cr[k]); add(bx.h); add(bx.l); sk.concat(skl).forEach(add); add(pil); buo.forEach(add); crew.forEach(add); add(crewLo); for (k in kit) add(kit[k]); for (k in life) add(life[k]); add(title); add(plate); F.pools = pools; if (H.q.tier < 2) [cr.t, cr.s, plate, kit.truck, kit.box, kit.stool, buo[0], buo[1]].concat(H.q.tier ? [] : [pil, crewLo, life.lorry, life.van, cr.h, cr.hl], H.q.tier ? [] : sk, H.q.tier ? [] : skl).forEach(function (p) { p.cast = false; });          /* weak machines: no shade from small things */ F.ready = true; sc = -1;
};
H.updateFleet = function (u, t, dt, A, storm, still) {
  if (!F.ready) return 0; H.now = t; var s, want = F.scene === null ? Math.max(0, Math.min(10, Math.floor(u))) : F.scene, i, cam = H.camera, si = H.shotNow !== undefined ? H.shotNow : H.shotAt ? H.shotAt(u) : want; if (want !== sc || si !== shotIs) { sc = want; dress(si); } if (H.castSet) H.castSet(u); fr.setFromProjectionMatrix(_pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (i = 0; i < pools.length; i++) pools[i].begin();
  rn = FALLS; run = 0; if (H.dropsStart) H.dropsStart(); for (s = 0; s < 5; s++) shipState(s, u, t, A, storm); updateBoxes(u, t); updateHoists(u); updateCranes(u, t); var n = updateBoard(dt, still); updateBoats(u, t, A, storm); updateLife(u, t, storm); updateTitle(u, t, A, still); updateDud(u); updateCrew(u, t, storm); if (F.seat && sc === 9) { _mm.copy(trs(F.seat[0], QY + BH / 2, F.seat[1], 0, 0, 1, 1, 1)); putBox(_mm, BOXC[2][0], 98, 0, true); } mooring(u, t, storm); if (!still) moments(u, t); runFx(t); if (H.breakers) H.breakers(t, storm);
  if (H.splash) for (s = 3; s < 5; s++) { var S = ships[s], q = arrive(s - 3, u); if (S.vis && q < 0.8) for (var k = 0; k < 5; k++) { var a = fract(t * 1.1 + k / 5); _v.set(18.6 - a * 8, 0.4, (k % 2 ? 1 : -1) * (1.2 + a * 3.8)).applyMatrix4(S.m); H.splash(_v.x, 0.3, _v.z, a, 3.0 * (1 - q * 0.6), 10, k * 9 + Math.floor(t * 1.1 + k / 5), 0.8); } }
  for (i = 0; i < pools.length; i++) pools[i].end(); return n;
};
F.skipY = 5.0; F.seat = [186, -1.7];                                                          // the box Joel sits on in the evening
H.fleetEnd = function () { if (!F.ready) return; ropeP.n = rn; ropeP.dm = true; ropeP.end(); if (H.boat && H.boat.visible && H.wake) H.wake(H.boat.position.x, H.boat.position.z, H.boat.rotation.y, 5.3, 1.75, -4.2, 1, 9); if (H.dropsEnd) H.dropsEnd(); };
if (H.model && H.model.ship_base && !H.inPieces) H.fleetInit();                          // the page calls it itself, after a pause (main.js)
})();
