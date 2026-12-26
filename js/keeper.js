/* keeper.js : Joel, the puppet. The sculpt comes from packs/joel.bin (art/joel.py); here are the joints, the poses, the hands on things, and the gull.
   Forward at yaw 0 is +x, right is +z, the ground is y 0 of the root.
   H.pose(o) / H.mix(a, b, f) / H.walk(phase, k, base) hand out poses from a pool that is emptied by every Keeper.set: a pose lives for one frame. Keep one for longer with H.pose.keep(o).
   Fields (all optional): x y z = hips moved; lean, side, twist = the chest over the hips; ht, hs = the hips alone (turn, tilt); hy hp hr = head turn, nod (+ down), roll; L R = wrists, from the chest (0.06,-0.12,-+0.42 = hanging);
   pl pr = where the elbows point; FL FR = feet on the ground; tl tr = heel lifted (+) or toe lifted (-), the foot rolls on its toe or heel; brow 0 raised .. 1 drawn; lid 0 wide .. 1 shut; worry 0..1 = the inner ends of the brows go up; lx ly = eyes right, up; open, smile = mouth; oil = the coat;
   gL gR = hand shape: 'relax' 'grip' 'hold' 'point' 'open' 'pinch'. hold(prop) chooses the shape by itself.
   H.TWOS = true: body and face are posed 12 times a second; feet, blink, curls and the place on the ground stay smooth, so nothing slides. */
(function () {
'use strict';
var H = window.HB, T = window.THREE; if (!T) return;
var lerp = H.lerp, smooth = H.smooth, sat = H.sat, hash = H.hash, V3 = T.Vector3, Q4 = T.Quaternion, M4 = T.Matrix4;
var RIG = /*RIG*/{"joel":{"bones":["hips","spine","chest","neck","head","shoR","upR","elbR","loR","shoL","upL","elbL","loL","hipR","thR","kneR","shR","ftR","hipL","thL","kneL","shL","ftL","skFR","skFL","skBR","skBL","jaw"],"HIP":[-0.015,1.34,0.0],"CH":[0.0,1.4,0.0],"NECK":[-0.075,2.13,0.0],"HEAD":[-0.05,2.39,0.0],"SHO":[-0.012,2.055,0.3],"ELB":[-0.0026,1.65687,0.54961],"WRI":[0.08538,1.27856,0.75636],"HJ":[-0.015,1.3,0.105],"KN":[0.012,0.715,0.125],"AN":[-0.01,0.125,0.14],"H0":[0.012,2.268,0.0],"HINGE":[-0.018,2.428,0.0]},"gull":{"bones":["gb","gh","gu","gl","foR","foL","w1R","w2R","w1L","w2L","leR","leL"],"sh":[0.07,0.505,0.115],"wr":[0.1,0.505,0.6],"nk":[0.215,0.565,0.0],"bk":[0.375,0.725,0.0],"lg":[-0.02,0.285,0.075]}}/*END*/;
var J = RIG.joel, GU = RIG.gull, N = J.bones.length, BI = {}, GI = {}; J.bones.forEach(function (b, i) { BI[b] = i; }); GU.bones.forEach(function (b, i) { GI[b] = i; });
function v3(a, s) { return new V3(a[0], a[1], a[2] * (s === undefined ? 1 : s)); }
/* ---------- the look: change it here ---------- */
var LOOK = H.LOOK = { hands: 1, lens: 0.32, head: 1.0, line: 1.45, lineMax: 0.0105 };                          // head = its size; line = the drawn outline in pixels of a 1080 picture, lineMax = its widest in units
H.TWOS = false; H.HIP = J.HIP[1];                                                                     // hip height when standing: to sit on something at height h, put the root at h - H.HIP + 0.10
/* ---------- materials ---------- */
var hairU = { uWind: { value: new V3() }, uTuck: { value: 0 } }, JM = H.JM = {}, lineU = { uLine: { value: new T.Vector2(1.45, 0.0105) }, uTuck: hairU.uTuck, uWind: hairU.uWind }, faceU = { uF1: { value: new T.Vector4(0.3, 0, 0.1, 0.46) }, uF2: { value: new T.Vector4() }, uHL: { value: new V3(1, 0, 0) }, uHV: { value: new V3(1, 0, 0) } };
/* skin without a face: the hands */
JM.skin = { SKIN: 1, DET: '1.0', SELF: '0.05', FRAG_BODY: 'n = normalize(vN); alb = vivid(lin(vCol.rgb)); rough = 0.6;' };
/* the face. Eyes, brows, mouth and the little shade of the nose are drawn here, in the head's own measures (chin 0, crown .52), so every edge stays clean at any distance.
   uF1 = smile, open, lid (0 open 1 shut), brow (0 up 1 drawn). uF2 = look right, look up, worry, teeth. uHL uHV = sun and lens seen from the head */
JM.face = { SKIN: 1, DET: '1.0', SELF: 'selfK',
  FRAG_HEAD: ['uniform vec4 uF1, uF2; uniform vec3 uHL, uHV; float selfK = 0.0; vec4 ink = vec4(0.0); float toneN = 0.0;',
    'float E2(vec2 p, vec2 c, vec2 r){ return length((p - c) / r); }',
    'void put(vec3 col, float a){ a = clamp(a, 0.0, 1.0); ink.rgb = mix(ink.rgb, col, a / max(a + ink.a * (1.0 - a), 1e-4)); ink.a = a + ink.a * (1.0 - a); }',
    'float seg(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0.0, 1.0); return length(q - d * h) - mix(r0, r1, h); }',
    'void drawFace(vec3 q){ if (q.x < 0.02 || q.y < 0.0 || q.y > 0.36) return; float s = q.z < 0.0 ? -1.0 : 1.0, z = abs(q.z), y = q.y, px = max(length(vec2(dFdx(q.z), dFdy(q.z))), length(vec2(dFdx(y), dFdy(y)))) * 0.75 + 1e-5; vec2 p = vec2(z, y);',
    /* the eye */
    '  float t = (z - 0.0790) / 0.0445, a = max(1.0 - t * t, 0.0), k = clamp(uF1.z, -0.2, 1.0), hap = smoothstep(0.75, 1.0, uF1.x) * smoothstep(0.6, 1.0, k); float slant = 0.0042 * t, yt = 0.2215 + slant + 0.0280 * pow(a + 1e-5, 0.52), yb = 0.2215 + slant * 0.6 - 0.0225 * pow(a + 1e-5, 0.60) - 0.0025 * t; float shut = mix(yb + 0.003, 0.2130 + 0.016 * a, hap); yt = mix(yt, shut, k); yb = mix(yb, shut - 0.001, smoothstep(0.5, 1.0, k) * hap); float ins = min(yt - y, y - yb), w1 = step(abs(t), 1.0), op = smoothstep(-px, px, ins) * w1;',
    '  if (op > 0.0) { vec2 e = vec2(q.z, y) - vec2(uHV.z, uHV.y - 0.05) / max(uHV.x, 0.35) * 0.0075 * step(0.0, uHV.x); vec2 c = vec2(s * 0.0765 + uF2.x * 0.0165, 0.2205 + uF2.y * 0.012); vec2 r = vec2(0.0228, 0.0268); float d = E2(e, c, r), v = (e.y - c.y) / r.y, ep = px / 0.026;',
    '    vec3 col = mix(vec3(0.80, 0.74, 0.70), vec3(0.42, 0.38, 0.42), smoothstep(0.016, 0.002, yt - y)); col = mix(col, vec3(0.62, 0.50, 0.46), smoothstep(0.75, 1.0, abs(t)) * 0.6);',
    '    vec3 ir = mix(vec3(0.082, 0.031, 0.016), vec3(0.022, 0.008, 0.007), smoothstep(-0.75, 0.45, v)); ir += vec3(0.062, 0.026, 0.012) * smoothstep(0.40, 0.16, E2(e, c + vec2(0.0, -0.0150), vec2(0.040, 0.026))) * smoothstep(0.35, 0.5, d); ir = mix(ir, vec3(0.016, 0.006, 0.005), smoothstep(0.80 - ep, 0.92 + ep, d)); ir = mix(ir, vec3(0.010, 0.004, 0.004), smoothstep(0.46 + ep, 0.38 - ep, E2(e, c + vec2(0.0, 0.001), r * vec2(0.92, 1.0)))); ir *= mix(1.0, 0.45, smoothstep(0.013, 0.004, yt - y)); col = mix(col, ir, smoothstep(1.0 + ep, 1.0 - ep, d));',
    '    float sl = uHL.z > 0.0 ? 1.0 : -1.0; float g1 = E2(e, c + vec2(sl * 0.0088, 0.0098), vec2(0.0070, 0.0082)), g2 = E2(e, c + vec2(-sl * 0.0095, -0.0125), vec2(0.0040, 0.0034)); col = mix(col, vec3(1.25, 1.22, 1.18), max(smoothstep(1.0 + px / 0.007, 1.0 - px / 0.007, g1), 0.75 * smoothstep(1.0 + px / 0.004, 1.0 - px / 0.004, g2))); put(col, op); }',
    /* lashes: heavy above, thickening to the outer corner and running past it; a short thin line below */
    '  float lt = mix(0.0040, 0.0098, smoothstep(-0.9, 0.7, t)) * mix(1.0, 0.72, max(k, 0.0)), lash = smoothstep(-px, px, min(y - yt + mix(0.0025, 0.0120, smoothstep(0.62, 1.0, t)), yt + lt * mix(0.55, 1.0, sqrt(a)) - y)) * smoothstep(1.03, 0.99, abs(t)); vec2 oc = vec2(0.1225, mix(0.2275, shut + 0.002, max(k, 0.0))); lash = max(lash, smoothstep(px, -px, seg(p, oc + vec2(-0.0020, 0.0010), oc + vec2(0.0062, 0.0036), 0.0034, 0.0006))); put(vec3(0.016, 0.008, 0.008), lash);',
    '  put(vec3(0.090, 0.030, 0.020), 0.85 * smoothstep(px + 0.0004, -px, abs(y - yb + 0.0006) - 0.0011 * smoothstep(-0.2, 0.7, t)) * step(-0.2, t) * step(t, 1.0)); put(vec3(0.20, 0.070, 0.042), 0.75 * smoothstep(px, -px, abs(y - (yt + lt + 0.0075 + 0.003 * t)) - 0.0012 * a) * step(abs(t - 0.05), 0.80) * (1.0 - max(k, 0.0)));',
    /* the brow */
    '  float bz = (z - 0.0285) / 0.0980, dr = uF1.w - 0.46, up = -dr * 0.016 + uF1.z * -0.003; float by = 0.2935 + up + 0.0050 * bz * (1.0 - bz) * 2.6 - 0.0040 * bz * bz; by += (1.0 - bz) * (-max(dr, 0.0) * 0.024 + uF2.z * 0.018) - bz * uF2.z * 0.008; float bw = mix(0.0088, 0.0098, smoothstep(0.0, 0.3, bz)) * (1.0 - smoothstep(0.50, 1.02, bz) * 0.80); put(vec3(0.020, 0.012, 0.013), smoothstep(px, -px, abs(y - by) - bw) * smoothstep(-px, px, z - 0.0285 - (y - by) * 0.55) * step(bz, 1.02));',
    /* the mouth */
    '  float sm = uF1.x, mo = uF1.y, mw = 0.0285 + 0.0130 * sm - 0.0015 * mo * (1.0 - sm) + 0.004 * uF2.w, mt = z / mw, ma = max(1.0 - mt * mt, 0.0), mc = 0.0825 + 0.0085 * sm - (0.0135 * sm - 0.0035 * smoothstep(0.75, 1.0, uF1.w)) * ma + 0.0012 * exp(-z * z / 0.00003), mh = 0.0500 * mo * (1.0 - 0.45 * uF2.w); float yu = mc + 0.10 * mh * sqrt(ma), yl = mc - mh * pow(ma + 1e-5, 0.55);',
    '  if (mo > 0.02) { float im = smoothstep(-px, px, min(yu - y, y - yl)) * step(mt, 1.0); vec3 m = mix(vec3(0.095, 0.016, 0.016), vec3(0.36, 0.075, 0.065), smoothstep(1.05, 0.95, E2(vec2(z, y), vec2(0.0, yl - 0.002), vec2(mw * 0.72, mh * 0.50)))); float th = mix(0.26, 0.9, uF2.w) * mh; m = mix(m, vec3(0.80, 0.76, 0.72), smoothstep(px, -px, abs(y - yu + th * 0.5) - th * 0.5) * smoothstep(0.96, 0.86, mt) * smoothstep(0.08, 0.2, mo)); m = mix(m, vec3(0.20, 0.07, 0.06), uF2.w * smoothstep(px, -px, abs(y - yu + th * 0.52) - 0.0004)); put(m, im); }',
    '  float ln = smoothstep(px, -px, abs(y - yu) - mix(0.0013 + 0.25 * px, 0.0021 + 0.25 * px, smoothstep(0.5, 0.95, mt)) * smoothstep(1.10, 0.9, mt)) * step(mt, 1.10); put(vec3(0.115, 0.026, 0.020), ln); float l2 = smoothstep(0.02, 0.08, mo) * smoothstep(px, -px, abs(y - yl) - 0.0012) * step(mt, 1.0); put(vec3(0.13, 0.03, 0.022), l2 * 0.9);',
    '  float lip = smoothstep(0.0030, -0.0015, abs(y - (yl - 0.0072)) - 0.0040 * sqrt(max(1.0 - z * z / (mw * mw * 0.52), 0.0))) * step(z, mw * 0.72); toneN = max(toneN, 0.55 * lip); toneN = max(toneN, 0.62 * smoothstep(px, -px, abs(y - (yl - 0.0138 + z * z * 9.0)) - 0.0013 * (1.0 - z / 0.012)) * step(z, 0.012));',
    /* two short lines between the brows when they are drawn together */
    '  toneN = max(toneN, 0.9 * smoothstep(0.62, 0.95, uF1.w) * smoothstep(px, -px, abs(z - 0.0105 - (y - 0.283) * 0.10) - 0.0011 * (1.0 - pow(abs(y - 0.283) / 0.014, 2.0))) * step(abs(y - 0.283), 0.014));',
    /* the nose: its shaded side is one small wedge away from the sun, with a short line under the tip */
    '  float ns = q.z * (uHL.z > 0.0 ? -1.0 : 1.0); float we = min(min(y - 0.1230, ns - 0.0015 - (y - 0.1385) * 0.09), 0.0185 - ns - max(y - 0.1330, 0.0) * 0.21); toneN = max(toneN, smoothstep(-px * 0.7, px * 0.7 + 0.0006, we) * step(y, 0.215) * smoothstep(0.215, 0.185, y) * 0.95); toneN = max(toneN, smoothstep(px, -px, abs(y - 0.1220 - z * z * 14.0) - 0.0014 * (1.0 - z / 0.017)) * step(z, 0.017)); }'
  ].join('\n'),
  FRAG_BODY: 'vec3 hq = vO - vec3(' + J.H0[0].toFixed(4) + ', ' + J.H0[1].toFixed(4) + ', 0.0); n = normalize(vN); alb = vivid(lin(vCol.rgb)); rough = 0.6; drawFace(hq); selfK = hq.y < -0.3 ? 0.05 : 0.42; { float ne = hq.y + 0.062 + 0.030 * uHL.z * hq.z / 0.08 - 5.0 * hq.z * hq.z + 0.25 * (hq.x + 0.02), pw = fwidth(ne) + 1e-5; toneN = max(toneN, smoothstep(-pw, pw, ne) * smoothstep(0.014, 0.002, hq.y - 0.20 * max(0.110 - hq.x, 0.0) - 0.22 * max(abs(hq.z) - 0.03, 0.0))); } alb = mix(alb, vec3(0.020, 0.010, 0.010), smoothstep(0.0062, 0.0046, length(hq - vec3(-0.004, -0.050, 0.079))));',
  FRAG_LAST: 'c = mix(c, sd * (uKey * 0.14 + am * 1.45 + lp) + sd * uKey * b * 0.42, toneN * mix(0.35, 1.0, b)); float tip = smoothstep(1.0, 0.7, E2(vec2(hq.z, hq.y), vec2(sign(uHL.z) * 0.0035, 0.1470), vec2(0.0034, 0.0042))) * b * step(0.15, hq.x); c = mix(c, vec3(1.0, 0.80, 0.66) * (uKey * 0.62 + am * 0.4), tip * 0.7); vec3 lv = uKey * (0.32 + 0.34 * sh * mix(0.6, 1.0, b)) + am * 0.72 + lp; c = mix(c, ink.rgb * lv, ink.a);' };
var TUCK = 'if (uTuck > 0.5) { vec2 tk = p.xz + vec2(0.070, 0.0); float tr = length(tk) + 1e-4; p.xz += tk * (min(tr, mix(0.42, 0.120, smoothstep(2.42, 2.28, p.y))) / tr - 1.0); }';
JM.hair = { HAIR: 1, SELF: '0.10', VERT_HEAD: 'uniform float uTuck;', VERT_BODY: TUCK, FRAG_BODY: 'metal = 0.0; em = 0.0; n = normalize(vN); alb = lin(vCol.rgb);' };
var CLEAN = 'n = normalize(vN); alb = vivid(lin(vCol.rgb)) * (0.965 + 0.07 * d2.b); rough = max(rough, 0.63);';                       // cloth keeps its flat tones: no grain, only a breath of the brush
JM.cloth = { CLOTH: 1, SELF: '0.11', DET: '1.1', BUMP: '0.0', BRUSH: '0.0', FRAG_BODY: CLEAN, FRAG_LAST: 'c += (1.0 - b) * alb * vec3(0.34, 0.20, 0.22) * uSky;' };
JM.coat = { CLOTH: 1, SELF: '0.11', DET: '1.1', BUMP: '0.0', BRUSH: '0.0', FRAG_BODY: 'n = normalize(vN); alb = vivid(lin(vCol.rgb)) * (0.97 + 0.06 * d2.b); rough = mix(0.64, 0.36, clamp(uWet, 0.0, 1.0));', FRAG_LAST: 'c = mix(c * vec3(1.42, 0.86, 0.9) + uSky * vec3(0.010, 0.005, 0.012), c, b);' };
JM.hard = { DET: '1.3', BUMP: '0.12', BRUSH: '0.25' };
JM.prop = { DET: '1.2', BUMP: '0.0', BRUSH: '0.22' };
JM.gull = { CLOTH: 1, DET: '1.6', BUMP: '0.0', BRUSH: '0.14' };
function rigged(d, n) { var o = {}, k; for (k in d) o[k] = d[k]; o.RIG = n; return o; }
var DS = { side: T.DoubleSide };
/* glass only ever adds light: it can't darken an eye */
JM.lens = new T.ShaderMaterial({ uniforms: { uSun: H.U.uSun, uKey: H.U.uKey, uSky: H.U.uSky, uK: { value: LOOK.lens } }, vertexShader: 'varying vec3 vN, vW, vP; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform vec3 uSun, uKey, uSky; uniform float uK; varying vec3 vN, vW, vP; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.0) n = -n; vec3 r = reflect(-v, n); float f = 0.05 + 0.30 * pow(1.0 - max(dot(n, v), 0.0), 5.0); vec3 c = uSky * f * (0.25 + 0.5 * smoothstep(-0.1, 0.7, r.y)); c += uKey * smoothstep(0.86, 0.985, dot(r, uSun)) * 0.16; float s = (vP.y - 2.475) + vP.z * 0.75 - (vP.z > 0.0 ? 0.105 : -0.015); c += (uSky * 0.16 + uKey * 0.05) * (smoothstep(0.0125, 0.0105, abs(s)) + 0.7 * smoothstep(0.0045, 0.0030, abs(s + 0.022))); gl_FragColor = vec4(pow(max(c * uK, 0.0), vec3(0.75)), 0.0); }',
  transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
/* ---------- the joints ---------- */
var SH = [v3(J.SHO), v3(J.SHO, -1)], EL = [v3(J.ELB), v3(J.ELB, -1)], WR = [v3(J.WRI), v3(J.WRI, -1)], HJ = [v3(J.HJ), v3(J.HJ, -1)], KN = [v3(J.KN), v3(J.KN, -1)], AN = [v3(J.AN), v3(J.AN, -1)], HI = v3(J.HIP), CH = v3(J.CH), NE = v3(J.NECK), HE = v3(J.HEAD), HG = v3(J.HINGE), SK = [new V3(0.02, 1.38, 0.12), new V3(0.02, 1.38, -0.12)];
var UL = SH[0].distanceTo(EL[0]), LL = EL[0].distanceTo(WR[0]), TL = HJ[0].distanceTo(KN[0]), CL = KN[0].distanceTo(AN[0]), X1 = new V3(1, 0, 0), Y1 = new V3(0, 1, 0), Z1 = new V3(0, 0, 1);
var _x = new V3(), _y = new V3(), _z = new V3(), _m = new M4(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _q = new Q4(), _q2 = new Q4(), _q3 = new Q4(), _e = new T.Euler(), ID = new Q4();
/* the turn whose +y runs along u and whose +z runs along the hinge h */
function frame(u, h, out) { _y.copy(u); _z.copy(h).addScaledVector(_y, -h.dot(_y)).normalize(); _x.crossVectors(_y, _z); _m.makeBasis(_x, _y, _z); return out.setFromRotationMatrix(_m); }
/* how the bones lie in the sculpt, undone */
var UQ = [], LQ = [], TQ = [], CQ = [];
[0, 1].forEach(function (i) {
  var u = EL[i].clone().sub(SH[i]).normalize(), l = WR[i].clone().sub(EL[i]).normalize(), h = new V3().crossVectors(u, l).normalize(); UQ[i] = frame(u, h, new Q4()).invert(); LQ[i] = frame(l, h, new Q4()).invert();
  u = KN[i].clone().sub(HJ[i]).normalize(); l = AN[i].clone().sub(KN[i]).normalize(); h = new V3(0, 0, -1); TQ[i] = frame(u, h, new Q4()).invert(); CQ[i] = frame(l, h, new Q4()).invert();
});
function setB(m, q, P, R) { /* bone matrix: turn by q about the resting point R, which now lies at P */ m.makeRotationFromQuaternion(q); _d.copy(R).applyQuaternion(q); var e = m.elements; e[12] = P.x - _d.x; e[13] = P.y - _d.y; e[14] = P.z - _d.z; return m; }
/* two bones and a bend from S to G (moved closer if out of reach). E = the bend, HN = its hinge */
var E = new V3(), D = new V3(), PV = new V3(), HN = new V3(), Ud = new V3(), Ld = new V3();
function bend(S, G, l1, l2, pole) {
  D.subVectors(G, S); var d = D.length(), mx = (l1 + l2) * 0.9985; if (d > mx) { G.copy(S).addScaledVector(D, mx / d); d = mx; } d = Math.max(d, Math.abs(l1 - l2) + 0.02); D.normalize();
  var a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); PV.copy(pole).addScaledVector(D, -pole.dot(D)); if (PV.lengthSq() < 1e-5) PV.set(-0.3, 0, 0.1).addScaledVector(D, 0.3 * D.x); PV.normalize(); HN.crossVectors(PV, D); E.copy(S).addScaledVector(D, a).addScaledVector(PV, h); Ud.subVectors(E, S).normalize(); Ld.subVectors(G, E).normalize();
}
/* where things sit in a hand: [shape, axis kind, axis, point of the thing that is held, offset that direct.js passes by habit] */
var GRIP = {
  mug: ['hold', 'bar', [0, 1, 0], [0, -0.005, 0], [0.08, 0.02, 0], 0.092], radio: ['hold', 'bar', [0, 1, 0], [0, -0.02, 0], [0.02, 0.05, -0.03], 0.058], board: ['hold', 'flat', [-1, 0, 0], [0.009, -0.13, -0.10], [0.05, 0.12, 0.10], 0.004], pole: ['grip', 'bar', [0, 1, 0], [0, 1.70, 0], [0, -1.7, 0], 0], flagL: ['grip', 'bar', [0, 1, 0], [0, -0.09, 0], [0, 0, 0], 0], flagR: ['grip', 'bar', [0, 1, 0], [0, -0.09, 0], [0, 0, 0], 0],
  axe: ['grip', 'bar', [0, 1, 0], [-0.008, 0.12, 0], [0, 0, 0], 0], roller: ['grip', 'bar', [0, 1, 0], [0, 0.0, 0], [0, 0, 0], 0], lantern: ['grip', 'bar', [1, 0, 0], [0, 0.004, 0], [0, -0.04, 0], 0], book: ['open', 'flat', [0, 1, 0], [-0.02, -0.036, -0.13], [0.10, 0.04, 0.14], 0.0], pencil: ['pinch', 'free', [0, 1, 0], [0, 0.045, 0], [0, 0, 0], 0]
};
var GP = { grip: new V3(0, -0.118, -0.046), hold: new V3(0.004, -0.112, -0.020), flat: new V3(0, -0.125, -0.030), pinch: new V3(0.030, -0.205, -0.085) };

H.Keeper = function () {
  var K = this, i, k; function need(n) { if (!H.model[n]) throw new Error('joel.bin is not loaded: ' + n); return H.model[n]; }
  var root = K.root = new T.Group(); root.rotation.order = 'YXZ'; H.scene.add(root);
  K.bone = []; for (i = 0; i < N; i++) K.bone.push(new M4()); K.uB = { value: K.bone }; var ball = new T.Sphere(new V3(0, 1.7, 0), 2.1);
  function rig(n, def, opt, uni) { var g = need(n), u = { uBone: K.uB }, q; for (q in (uni || {})) u[q] = uni[q]; var m = new T.Mesh(g, H.mat(rigged(def, N), u, opt)); g.boundingSphere = ball; m.layers.enable(1); H.shadowRig(m, K.uB, N); root.add(m); return m; }
  function line(src, def, uni) { var m = new T.Mesh(src.geometry, inkMat(def, uni)); m.matrixAutoUpdate = false; m.matrix = src.matrix; m.userData.of = src; m.renderOrder = 1; root.add(m); K.lines.push(m); return m; }
  function plain(g, mat, cast) { var m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; if (cast) m.layers.enable(1); root.add(m); return m; }
  K.lines = []; K.skin = rig('joel_skin', JM.face, null, faceU); K.cloth = rig('joel_cloth', JM.cloth); K.shirt = rig('joel_shirt', JM.cloth); K.coat = rig('joel_coat', JM.coat); K.coat.visible = false; K.skin.onBeforeRender = function (r, sc, cam) { faceLight(K, cam); };
  K.hair = plain(need('joel_hair'), H.mat(JM.hair, hairU), true); K.lens = plain(need('joel_lens'), JM.lens, false); K.lens.renderOrder = 6;
  K.near = []; ['skin', 'hair', 'cloth', 'shirt', 'coat'].forEach(function (n) { var m = H.model['mid_' + n]; if (m) { m.boundingSphere = K[n].geometry.boundingSphere; K.near.push([K[n], K[n].geometry, m]); if (n === 'hair') K.hair.userData.shGeo = m; } }); K.far = false;
  K.shape = {}; ['relax', 'grip', 'hold', 'point', 'open', 'pinch'].forEach(function (n) { K.shape[n] = need('hand_' + n); }); var sm = H.mat(JM.skin);
  K.arm = [1, -1].map(function (s, i) { var m = plain(K.shape.relax, sm, true); return { s: s, hand: m, at: new V3(), wrist: new V3(), q: new Q4(), dir: new V3(), hinge: new V3(), sh: new V3(), elb: new V3(), shape: 'relax', pole: new V3() }; });
  ['skin', 'cloth', 'shirt', 'coat'].forEach(function (n) { line(K[n], { RIG: N }, { uBone: K.uB }); }); line(K.hair, { HAIR: 1 }); K.arm.forEach(function (a) { a.line = line(a.hand, {}); a.line.matrix = a.hand.matrix; });
  var P = K.props = {}, pm = H.mat(JM.prop), pf = H.mat(JM.cloth); for (k in GRIP) { P[k] = new T.Mesh(need('prop_' + k), /flag/.test(k) ? pf : pm); if (k !== 'pole') P[k].layers.enable(1); P[k].visible = false; root.add(P[k]); }
  var gl = new T.Mesh(need('prop_glass'), JM.lens); gl.renderOrder = 6; P.lantern.add(gl);
  K.p = make(); K.sm = { wx: 0, wz: 0, px: 0, pz: 0, hy: 0, hp: 0, ey: 0, sx: 0, sz: 0, vx: 0, vz: 0, yaw: 0, ry: 0, tick: -1, on: false }; K.qC = new Q4(); K.qH = new Q4(); K.qN = new Q4(); K.qHd = new Q4(); K.ank = [new V3(), new V3()]; K.C = new V3(); K.hipP = new V3(); K.nk = new V3(); K.hd = new V3();
};
/* ---------- poses ---------- */
var REST = { x: 0, y: 0, z: 0, lean: 0, side: 0, twist: 0, ht: 0, hs: 0, hy: 0, hp: 0, hr: 0, L: [0.05, -0.115, -0.40], R: [0.05, -0.115, 0.40], pl: [-0.8, -0.1, -0.35], pr: [-0.8, -0.1, 0.35], FL: [0, 0, -0.14], FR: [0, 0, 0.14], tl: 0, tr: 0, brow: 0.46, worry: 0, open: 0, smile: 0, oil: 0, lid: 0.44, onWheel: 0, onLever: 0, onRail: 0, onRope: 0, lx: 0, ly: 0 };
var NUM = [], VEC = []; for (var kk in REST) (REST[kk].slice ? VEC : NUM).push(kk);
function make() { var r = { prop: null, gL: null, gR: null }, i; for (i = 0; i < NUM.length; i++) r[NUM[i]] = REST[NUM[i]]; for (i = 0; i < VEC.length; i++) r[VEC[i]] = REST[VEC[i]].slice(); return r; }
var pool = [], used = 0, live = false; function fresh() { if (!live) return make(); if (used === pool.length) pool.push(make()); return pool[used++]; }
function fill(r, o) { var i, k, a, b; for (i = 0; i < NUM.length; i++) { k = NUM[i]; r[k] = o && o[k] !== undefined ? o[k] : REST[k]; } for (i = 0; i < VEC.length; i++) { k = VEC[i]; a = o && o[k] !== undefined ? o[k] : REST[k]; b = r[k]; b[0] = a[0]; b[1] = a[1]; b[2] = a[2]; } r.prop = (o && o.prop) || null; r.gL = (o && o.gL) || null; r.gR = (o && o.gR) || null; return r; }
H.pose = function (o) { return fill(fresh(), o); }; H.pose.keep = function (o) { return fill(make(), o); };
H.mix = function (a, b, f) { if (f <= 0) return a; if (f >= 1) return b; var r = fresh(), i, k, u, v, w; for (i = 0; i < NUM.length; i++) { k = NUM[i]; r[k] = a[k] + (b[k] - a[k]) * f; } for (i = 0; i < VEC.length; i++) { k = VEC[i]; u = a[k]; v = b[k]; w = r[k]; w[0] = u[0] + (v[0] - u[0]) * f; w[1] = u[1] + (v[1] - u[1]) * f; w[2] = u[2] + (v[2] - u[2]) * f; } var s = f < 0.5 ? a : b; r.prop = s.prop; r.gL = s.gL; r.gR = s.gR; return r; };
/* walking: ph runs with the distance covered (one turn = 1.36 units), so the feet stay put on the ground */
var STEP = 0.34;
function foot(F, f, k, z) { // f 0 .. .5 on the ground, .5 .. 1 in the air. returns the roll
  var st = STEP * k, s, h; F[2] = z; if (f < 0.5) { F[0] = lerp(st, -st, f * 2); F[1] = 0; return k * (-0.30 * (1 - smooth(0, 0.07, f)) + 0.62 * H.sat((f - 0.33) / 0.17) * H.sat((f - 0.33) / 0.17)); }
  s = (f - 0.5) * 2; h = s * s * (3 - 2 * s); F[0] = -st + 2 * st * h - 2 * st * (s * (1 - s) * (1 - s) - s * s * (1 - s)); F[1] = k * 0.105 * Math.sin(Math.PI * Math.pow(s, 0.8)); return k * lerp(0.62, -0.30, smooth(0.0, 0.85, s));
}
H.walk = function (ph, k, base) {
  var p = H.pose(base), a = ph * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), cl = Math.cos(a - 0.35); p.tl = foot(p.FL, H.fract(ph), k, -0.115); p.tr = foot(p.FR, H.fract(ph + 0.5), k, 0.115);
  p.y -= (0.012 + Math.cos(a * 2 - 0.35) * 0.020) * k; p.z -= s * 0.026 * k; p.ht -= c * 0.16 * k; p.hs += s * 0.045 * k; p.twist += c * 0.15 * k; p.side -= s * 0.030 * k; p.lean += (0.055 + 0.015 * Math.cos(a * 2)) * k; p.hy -= cl * 0.07 * k; p.hp += (0.02 - 0.03 * Math.cos(a * 2 - 0.9)) * k; p.hr += s * 0.02 * k;
  if (!base || !base.L) { p.L[0] = 0.03 - cl * 0.23 * k; p.L[1] = -0.125 + (0.05 * Math.max(0, -cl) + 0.02 * cl * cl) * k; p.L[2] = -0.395 - cl * 0.035 * k; p.pl[0] = -0.9; p.pl[1] = -0.15; p.pl[2] = -0.25; } if (!base || !base.R) { p.R[0] = 0.03 + cl * 0.23 * k; p.R[1] = -0.125 + (0.05 * Math.max(0, cl) + 0.02 * cl * cl) * k; p.R[2] = 0.395 - cl * 0.035 * k; p.pr[0] = -0.9; p.pr[1] = -0.15; p.pr[2] = 0.25; } return p;
};
/* ---------- setting the puppet ---------- */
var BOD = NUM.filter(function (k) { return k !== 'x' && k !== 'y' && k !== 'z' && k !== 'tl' && k !== 'tr' && k !== 'lid' && k !== 'oil'; }), BOV = ['L', 'R', 'pl', 'pr'];
var W = new V3(), HX = new V3(), HY = new V3(), HZ = new V3(), MIR = new M4().makeScale(1, 1, -1);
/* the bones of one arm, once its bend is known */
function armBones(K, i) {
  var a = K.arm[i], B = K.bone, o = 5 + i * 4; frame(Ud, HN, _q).multiply(UQ[i]); _q3.slerpQuaternions(K.qC, _q, 0.5); setB(B[o], _q3, a.sh, SH[i]); setB(B[o + 1], _q, a.sh, SH[i]); frame(Ld, HN, _q2).multiply(LQ[i]); _q3.slerpQuaternions(_q, _q2, 0.5); setB(B[o + 2], _q3, E, EL[i]); setB(B[o + 3], _q2, E, EL[i]); a.dir.copy(Ld); a.hinge.copy(HN); a.elb.copy(E);
}
/* the hand on the wrist: X = thumb side, -Y = fingers, palm = -Z on the right, +Z on the left */
function handAt(a) { a.hand.matrix.compose(a.wrist, a.q, _one); if (a.s < 0) a.hand.matrix.multiply(MIR); a.at.set(0, -0.115, -0.045 * a.s).applyQuaternion(a.q).add(a.wrist); a.hand.matrixWorldNeedsUpdate = true; }
var _one = new V3(1, 1, 1);
function basis(q) { _m.makeBasis(HX, HY, HZ); return q.setFromRotationMatrix(_m); }
function restHand(a, turn, drop) { HY.copy(a.dir).negate(); HX.crossVectors(a.hinge, a.dir).normalize(); HZ.crossVectors(HX, HY); basis(a.q); _q.setFromAxisAngle(Y1, -turn * a.s); a.q.multiply(_q); if (drop) { _q.setFromAxisAngle(X1, drop * a.s); a.q.multiply(_q); } }
function shape(K, a, n) { a.shape = n; a.hand.geometry = K.shape[n] || K.shape.relax; if (a.line) a.line.geometry = a.hand.geometry; }
H.Keeper.prototype.set = function (src, x, y, z, yaw, t, dt, wind) {
  var K = this, S = K.sm, p = K.p, i, k, B = K.bone, jump = !dt || dt > 0.25 || !S.on; live = true; used = 0;
  /* on twos the body keeps its pose for a twelfth of a second */
  var tick = Math.floor(t * 12), step = !H.TWOS || jump || tick !== S.tick; if (step) { for (i = 0; i < BOD.length; i++) p[BOD[i]] = src[BOD[i]]; for (i = 0; i < BOV.length; i++) { k = BOV[i]; p[k][0] = src[k][0]; p[k][1] = src[k][1]; p[k][2] = src[k][2]; } p.gL = src.gL; p.gR = src.gR; S.tick = tick; }
  p.x = src.x; p.y = src.y; p.z = src.z; p.tl = src.tl; p.tr = src.tr; p.lid = src.lid; p.oil = src.oil; for (i = 0; i < 3; i++) { p.FL[i] = src.FL[i]; p.FR[i] = src.FR[i]; } var tq = H.TWOS ? S.tick / 12 : t;
  K.root.position.set(x, y, z); K.root.rotation.set(0, yaw, 0);
  /* far from the lens a lighter body, same outline. It only changes on a cut, never in view */
  if (jump) { var fr = H.camera && H.camera.position.distanceTo(K.root.position) > 26; K.miles = H.camera && H.camera.position.distanceTo(K.root.position) > 45; if (fr !== K.far) { K.far = fr; for (i = 0; i < K.near.length; i++) K.near[i][0].geometry = K.near[i][fr ? 2 : 1]; } }
  /* how fast it goes, for what hangs and trails */
  var vx = 0, vz = 0, wy = 0; if (!jump) { vx = (x - S.px) / dt; vz = (z - S.pz) / dt; wy = yaw - S.yaw; wy = (wy - Math.round(wy / 6.2832) * 6.2832) / dt; if (Math.abs(vx) + Math.abs(vz) > 30) vx = vz = 0; if (Math.abs(wy) > 14) wy = 0; } S.px = x; S.pz = z; S.yaw = yaw; var kf = jump ? 1 : 1 - Math.exp(-dt * 7); S.vx += (vx - S.vx) * kf; S.vz += (vz - S.vz) * kf;
  if (step) { /* eyes lead, the head follows */ var hk = jump ? 1 : 1 - Math.exp(-(H.TWOS ? 0.083 : dt) * 9); S.hy += (p.hy - S.hy) * hk; S.hp += (p.hp - S.hp) * hk; if (Math.abs(p.hy - S.hy) > 1.2) S.hy = p.hy; }
  /* hips and chest */
  var idz = Math.sin(tq * 0.53) * 0.007 + Math.sin(tq * 0.31 + 1) * 0.005, br = Math.sin(tq * 1.7); var sp0 = Math.abs(S.vx) + Math.abs(S.vz), wg = p.FL[1] < 0.02 && p.FR[1] < 0.02 ? Math.sin(tq * 0.37 + 0.6) : 0; wg = wg * (1.5 - 0.5 * wg * wg) * 0.030 * (1 - smooth(0.05, 0.4, sp0)) * (1 - smooth(0.02, 0.12, Math.abs(p.lean)) * 0.7); idz += wg; K.hipP.set(HI.x + p.x, HI.y - 0.012 + p.y - Math.abs(wg) * 0.25, HI.z + p.z + idz);
  K.qH.setFromEuler(_e.set(p.side * 0.4 + p.hs - wg * 1.6, p.twist * 0.25 + p.ht + wg * 0.8, -p.lean * 0.35, 'XYZ'));
  /* no foot out of reach: the hips give way first */
  for (i = 0; i < 2; i++) { var F = i ? p.FL : p.FR, tp = i ? p.tl : p.tr; footAt(_a, F, tp, i); K.ank[i].copy(_a); _b.copy(HJ[i]).sub(HI).applyQuaternion(K.qH).add(K.hipP); var hx = _a.x - _b.x, hz = _a.z - _b.z, mx = (TL + CL) * 0.997, hh = mx * mx - hx * hx - hz * hz, top = _a.y + Math.sqrt(Math.max(0.02, hh)); if (_b.y > top) K.hipP.y -= Math.min(0.3, _b.y - top); }
  _q.setFromEuler(_e.set(p.side + br * 0.002 + wg * 2.6, p.twist - p.ht - wg * 1.2, -p.lean + br * 0.006, 'YZX')); K.qC.copy(K.qH).multiply(_q); K.C.copy(CH).sub(HI).applyQuaternion(K.qH).add(K.hipP);
  setB(B[0], K.qH, K.hipP, HI); _q2.slerpQuaternions(K.qH, K.qC, 0.5); setB(B[1], _q2, K.C, CH); setB(B[2], K.qC, K.C, CH); var ce = B[2].elements, bs = 1 + br * 0.011; ce[0] *= bs; ce[1] *= bs; ce[2] *= bs;
  /* neck and head */
  _q.setFromEuler(_e.set(p.hr - p.side * 0.5 - wg * 1.4, S.hy, -S.hp + p.lean * 0.6 - br * 0.004, 'YZX')); K.qHd.copy(K.qC).multiply(_q); K.qN.copy(K.qC).slerp(K.qHd, 0.42); K.nk.copy(NE).sub(CH).applyQuaternion(K.qC).add(K.C); K.hd.copy(HE).sub(NE).applyQuaternion(K.qN).add(K.nk); setB(B[3], K.qN, K.nk, NE); setB(B[4], K.qHd, K.hd, HE); swell(B[4], HE, HS); var hm = B[4];
  /* arms */
  for (i = 0; i < 2; i++) {
    var a = K.arm[i], T0 = i ? p.L : p.R; if (jump) a.gk = '';
    var pl = i ? p.pl : p.pr; _a.copy(SH[i]).sub(CH); k = T0[1] - _a.y; _a.y += 0.050 * smooth(-0.10, 0.42, k); _a.z -= a.s * 0.020 * smooth(0.0, 0.45, k); _a.x += 0.035 * smooth(0.35, 0.75, T0[0] - _a.x); a.sh.copy(_a).applyQuaternion(K.qC).add(K.C);
    a.pole.set(pl[0], pl[1], pl[2]).applyQuaternion(K.qC); a.wrist.set(T0[0], T0[1], T0[2]).applyQuaternion(K.qC).add(K.C); bend(a.sh, a.wrist, UL, LL, a.pole); armBones(K, i); k = i ? p.gL : p.gR; shape(K, a, k || 'relax'); restHand(a, k === 'open' ? 0 : 0.30, k ? 0 : -0.06); handAt(a); reach(K, a, i, p);
  }
  /* legs */
  for (i = 0; i < 2; i++) {
    var s = i ? -1 : 1, o = 13 + i * 5, tq2 = i ? p.tl : p.tr; _a.copy(HJ[i]).sub(HI).applyQuaternion(K.qH).add(K.hipP); _c.copy(K.ank[i]); _b.set(1, 0.1, 0.13 * s).applyQuaternion(K.qH); bend(_a, _c, TL, CL, _b); frame(Ud, HN, _q).multiply(TQ[i]); _q3.slerpQuaternions(K.qH, _q, 0.5); setB(B[o], _q3, _a, HJ[i]); setB(B[o + 1], _q, _a, HJ[i]); if (p.oil >= 0.5) { slim(B[o], HJ[i], 0.84); slim(B[o + 1], HJ[i], 0.84); } frame(Ld, HN, _q2).multiply(CQ[i]); _q3.slerpQuaternions(_q, _q2, 0.5); setB(B[o + 2], _q3, E, KN[i]); setB(B[o + 3], _q2, E, KN[i]);
    _q.setFromEuler(_e.set(0, -0.12 * s, -tq2, 'YXZ')); setB(B[o + 4], _q, _c, AN[i]);
    /* the skirts of shirt and coat ride on the thighs, and swing after the hips */
    _b.copy(Ud).applyQuaternion(_q2.copy(K.qH).invert()); var th = Math.atan2(_b.x, -_b.y), ta = Math.atan2(_b.z * s, -_b.y) - 0.035; th = Math.max(-0.9, Math.min(1.9, th)); var ff = th > 0 ? th * 0.93 : th * 0.30, fb = th > 0 ? th * 0.30 : th * 0.85, c0 = Math.cos(yaw), s0 = Math.sin(yaw); var lx = -(S.vx * c0 - S.vz * s0), lz = -(S.vx * s0 + S.vz * c0), wx = (wind[0] * c0 - wind[1] * s0), wz = (wind[0] * s0 + wind[1] * c0); lx = Math.max(-1, Math.min(1, lx * 0.05 + wx * 0.7)); lz = Math.max(-1, Math.min(1, lz * 0.05 + wz * 0.7 - wy * 0.01));
    if (!i) { S.sx += (lx - S.sx) * kf; S.sz += (lz - S.sz) * kf; } var fl = Math.sin(t * 6.1 + i * 1.3) * 0.12 * Math.min(1, Math.abs(S.sx) + Math.abs(S.sz)), sp = Math.max(0, ta) * 1.05 + Math.abs(th) * 0.06; _a.copy(SK[i]).sub(HI).applyQuaternion(K.qH).add(K.hipP);
    _q.setFromEuler(_e.set(-s * sp - S.sz * 0.22 - fl * 0.4, 0, ff + Math.max(-0.05, S.sx * 0.30) + fl * 0.4, 'XYZ')); _q3.copy(K.qH).multiply(_q); setB(B[23 + i], _q3, _a, SK[i]); _q.setFromEuler(_e.set(-s * sp - S.sz * 0.30 - fl * 0.5, 0, fb + Math.min(0.05, S.sx * 0.45) + fl, 'XYZ')); _q3.copy(K.qH).multiply(_q); setB(B[25 + i], _q3, _a, SK[i]);
  }
  var coat = p.oil >= 0.5; K.coat.visible = coat; K.shirt.visible = !coat; hairU.uTuck.value = coat ? 1 : 0;
  /* face: the jaw is a joint, all the rest is painted by the shader from these numbers */
  var op = p.open, sm = Math.max(p.smile, 0.62 * (1 - smooth(0.50, 0.90, p.brow)) * (1 - op)); _q.setFromAxisAngle(Z1, -op * 0.13); local(K, 27, _q, HG, HG);
  var bl = H.fract(t * 0.23 + 0.1), bk = Math.max(1 - Math.abs(bl - 0.016) / 0.016, 1 - Math.abs(bl - 0.94) / 0.014); bk = smooth(0.1, 0.75, bk) * (jump ? 0 : 1); var lid = p.lid, n = Math.floor(tq * 0.8), sac = (hash(n * 3.7) - 0.5) * 0.10, sac2 = (hash(n * 5.1) - 0.5) * 0.05, ey = Math.max(-0.6, Math.min(0.6, p.lx * 0.6 + sac + (p.hy - S.hy) * 0.8)), ez = Math.max(-0.5, Math.min(0.5, p.ly * 0.6 + sac2 - (p.hp - S.hp) * 0.6));
  lid = lid < 0.44 ? lerp(-0.12, 0.11, lid / 0.44) : lerp(0.11, 1, Math.pow(Math.min(1, (lid - 0.44) / 0.56), 1.7)); faceU.uF1.value.set(sm, op, lerp(lid - Math.min(0, ez) * 0.25, 1, bk), p.brow); faceU.uF2.value.set(ey, ez, p.worry, smooth(0.72, 1, p.brow) * smooth(0.06, 0.2, op) * (1 - smooth(0.42, 0.6, op)));
  /* the curls lag behind the head and go with the wind */
  var sv = Math.sqrt(vx * vx + vz * vz), dg = sv > 0.01 ? 0.10 * (1 - Math.exp(-sv * 0.09)) / sv : 0; if (jump) { S.wx = wind[0]; S.wz = wind[1]; S.ry = 0; } else { S.wx += (wind[0] - vx * dg - S.wx) * kf; S.wz += (wind[1] - vz * dg - S.wz) * kf; S.ry += (Math.max(-0.09, Math.min(0.09, -wy * 0.03)) - S.ry) * kf; }
  var wl = Math.sqrt(S.wx * S.wx + S.wz * S.wz), wk = wl > 1e-4 ? 0.13 * (1 - Math.exp(-wl / 0.13)) / wl : 1; hairU.uWind.value.set(S.wx * wk, 0, S.wz * wk); _q.setFromAxisAngle(Y1, S.ry); _q2.copy(K.qHd).multiply(_q); setB(K.hair.matrix, _q2, K.hd, HE); swell(K.hair.matrix, HE, HS); K.hair.matrixWorldNeedsUpdate = true; K.lens.matrix.copy(hm); K.lens.matrixWorldNeedsUpdate = true; ink(K); S.on = true; K.root.updateMatrixWorld();
  lineU.uLine.value.set(LOOK.line / 540 * Math.tan(H.camera.fov * 0.008726646), LOOK.lineMax);
};
/* hands on the port's own things: a pose with onWheel, onLever, onRail or onRope (0..1, blends in H.mix) sends the hands to where that thing really is, and closes them round it */
var _g2 = new V3(), _a2 = new V3(), _w0 = new V3(), _w1 = new V3(), _q0 = new Q4(), _iv = new M4();
function site(K, p, i, G, A) { // the point and the bar's direction in the world, for hand i (0 right). false = nothing to hold
  var k, a, m;
  if (p.onWheel > 0 && H.boat && H.boat.userData.wheel) { m = H.boat.userData.wheel; m.updateWorldMatrix(true, false); a = 0.42 + (i ? 0.10 : 0); k = i ? 1 : -1; if (K.flip === undefined) K.flip = 1; G.set(Math.cos(a) * 0.42 * k * K.flip, Math.sin(a) * 0.42, 0).applyMatrix4(m.matrixWorld); A.set(-Math.sin(a) * k * K.flip, Math.cos(a), 0).transformDirection(m.matrixWorld); _w1.copy(G).applyMatrix4(_iv); if (_w1.z * (i ? -1 : 1) < 0 && !K.flipped) { K.flipped = true; K.flip = -K.flip; return site(K, p, i, G, A); } return p.onWheel; }
  if (p.onLever > 0 && H.lever) { m = H.lever.userData.arm; m.updateWorldMatrix(true, false); G.set(0, i ? 1.31 : 1.10, 0.33).applyMatrix4(m.matrixWorld); A.set(0, 1, 0).transformDirection(m.matrixWorld); return p.onLever; }
  if (p.onRail > 0 && H.K) { var tx = H.K.TX, tz = H.K.TZ, r = K.root.position, f = Math.atan2(r.z - tz, r.x - tx); a = f + (i ? 0.074 : -0.070) * -1; k = 5.19; G.set(tx + Math.cos(a) * k, H.K.QY + 39.44, tz + Math.sin(a) * k); _w1.copy(G).applyMatrix4(_iv); if (_w1.z * (i ? -1 : 1) < 0) { a = 2 * f - a; G.x = tx + Math.cos(a) * k; G.z = tz + Math.sin(a) * k; } A.set(-Math.sin(a), 0, Math.cos(a)); return p.onRail; }
  if (p.onRope > 0 && i) { G.set(0, H.SIT + 0.90, -0.62).applyMatrix4(K.root.matrix); A.set(0, 1, 0); return p.onRope; }
  return 0;
}
function reach(K, a, i, p) {
  if (!(p.onWheel + p.onLever + p.onRail + p.onRope > 0)) return; if (!i) { K.root.updateMatrix(); _iv.copy(K.root.matrix).invert(); } var w = site(K, p, i, _g2, _a2), r; if (!w) return; _g2.applyMatrix4(_iv); if (_g2.distanceTo(a.sh) > 1.5) { a.miss = 9; return; } _a2.transformDirection(_iv); _w0.copy(a.wrist); _q0.copy(a.q);
  for (r = 0; r < 3; r++) { _ax.copy(_a2); orient(a, 'bar', _ax, 'site'); a.wrist.set(GP.grip.x, GP.grip.y, GP.grip.z * a.s).applyQuaternion(a.q).negate().add(_g2); bend(a.sh, a.wrist, UL, LL, a.pole); a.dir.copy(Ld); a.hinge.copy(HN); }
  if (w < 1) { a.wrist.lerpVectors(_w0, a.wrist, w); _q0.slerp(a.q, w); a.q.copy(_q0); bend(a.sh, a.wrist, UL, LL, a.pole); } if (w > 0.5) shape(K, a, 'grip'); armBones(K, i); handAt(a); _w1.set(GP.grip.x, GP.grip.y, GP.grip.z * a.s).applyQuaternion(a.q).add(a.wrist); a.miss = _w1.distanceTo(_g2);
}
/* under the coat the trousers' thighs are drawn in, so they never come through it */
function slim(m, P, k) { var e = m.elements, i, x = P.x * (1 - k), z = P.z * (1 - k); for (i = 0; i < 3; i++) { e[12 + i] += e[i] * x + e[8 + i] * z; e[i] *= k; e[8 + i] *= k; } }
/* the drawn outline: the same model once more, inside out and a hair's breadth larger. Its width is measured on the picture; it goes on every cut with the model it belongs to */
var LINEV = ['attribute vec4 aTan, aMask; varying vec3 vC, vW; uniform vec2 uLine; uniform float uTime;', '#ifdef RIG', 'attribute vec4 aJ, aWt; uniform mat4 uBone[RIG];', '#endif', '#ifdef HAIR', 'uniform float uTuck; uniform vec3 uWind;', '#endif', 'void main(){ vec4 p = vec4(position, 1.0); vec3 n = aTan.xyz; float k = aTan.w; vC = color.rgb;',
  '#ifdef RIG', 'mat4 bm = uBone[int(aJ.x)] * aWt.x + uBone[int(aJ.y)] * aWt.y + uBone[int(aJ.z)] * aWt.z + uBone[int(aJ.w)] * aWt.w; p = bm * p; n = mat3(bm) * n;', '#endif', '#ifdef HAIR', 'k = 0.9; ' + TUCK, '#endif', 'vec4 w = modelMatrix * p; n = normalize(mat3(modelMatrix) * n);',
  '#ifdef HAIR', 'float hk = aTan.w * aTan.w * 0.85; w.xyz += (uWind + vec3(uWind.z, 0.3 * length(uWind), -uWind.x) * sin(uTime * 4.0 + position.x * 7.0 + position.y * 6.0) * 0.25) * hk; w.y += sin(uTime * 1.7 + position.z * 8.0) * 0.004 * hk;', '#endif',
  'vec3 v = w.xyz - cameraPosition; float d = length(v); w.xyz += n * k * min(uLine.x * d, uLine.y) * mix(1.0, 0.6, smoothstep(12.0, 40.0, d)) + v / d * 0.010; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }'].join('\n');
var LINEF = H.LIGHT + 'varying vec3 vC, vW; void main(){ vec3 a = vC * vC; vec3 c = mix(vec3(0.024, 0.010, 0.009), a * vec3(0.34, 0.22, 0.22), 0.6) * (uKey * 0.35 + uSky * 0.9); gl_FragColor = finish(c, vW, 1.0); }';
function inkMat(def, uni) { var u = {}, k; for (k in H.U) u[k] = H.U[k]; for (k in lineU) u[k] = lineU[k]; for (k in (uni || {})) u[k] = uni[k]; return new T.ShaderMaterial({ defines: def, uniforms: u, vertexShader: LINEV, fragmentShader: LINEF, vertexColors: true, side: T.BackSide }); }
function ink(K) { for (var i = 0; i < K.lines.length; i++) { var m = K.lines[i], o = m.userData.of; m.visible = H.q.tier > 0 && !K.miles && o.visible; if (m.geometry !== o.geometry) m.geometry = o.geometry; m.matrixWorldNeedsUpdate = true; } }
/* just before the face is drawn: where the sun and the lens are, seen from the head; and how large a pixel is */
function faceLight(K, cam) { if (cam.isOrthographicCamera) return; _hm.multiplyMatrices(K.root.matrixWorld, K.bone[4]); _hi.copy(_hm).invert(); faceU.uHL.value.copy(H.U.uSun.value).transformDirection(_hi); faceU.uHV.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(_hi); faceU.uHV.value.sub(FC).normalize(); }
var _hm = new M4(), _hi = new M4(), FC = new V3(J.H0[0] + 0.15, J.H0[1] + 0.2, 0);
/* a head's size against its body: grown about the joint it nods on */
var HS = H.LOOK.head;
function swell(m, P, k) { var e = m.elements, i, d = 1 - k; for (i = 0; i < 3; i++) { e[12 + i] += d * (e[i] * P.x + e[4 + i] * P.y + e[8 + i] * P.z); e[i] *= k; e[4 + i] *= k; e[8 + i] *= k; } }
function local(K, n, q, P, R) { setB(K.bone[n], q, P, R).premultiply(K.bone[4]); }
var TOE = 0.215, HEEL = -0.070;
function footAt(out, F, tp, i) { var pv = tp > 0 ? TOE : HEEL, ax = AN[i].x - pv, ay = AN[i].y, c = Math.cos(tp), s = Math.sin(tp); out.set(F[0] + pv + ax * c + ay * s, F[1] + ay * c - ax * s, F[2]); }
/* put a thing in a hand: which = 0 right, 1 left; rx ry rz = how the thing is turned, in the figure's own space; the hand closes round it. ox oy oz = nudge */
var _g = new V3(), _ax = new V3(), _pq = new Q4();
var THUMB = { flagL: 1, flagR: 1, roller: 1, radio: 1, axe: 1 };                      // held with the thumb towards the head of the thing
function orient(a, kind, ax, key) {
  if (kind === 'bar') { restHand(a, 0, 0); HX.set(1, 0, 0).applyQuaternion(a.q); var dt = HX.dot(ax); if (a.gk !== key) { a.gk = key; a.gs = dt < (THUMB[key] ? -0.65 : 0) ? -1 : 1; } else if (dt * a.gs < -0.65) a.gs = -a.gs; if (a.gs < 0) ax.negate();          /* the hand keeps the way round it took hold; it turns over only when the wrist could not go on */ HY.copy(a.dir).negate().addScaledVector(ax, a.dir.dot(ax)); if (HY.lengthSq() < 0.10) { _c.set(0, 1, 0).applyQuaternion(a.q); HY.addScaledVector(_c, 0.6).addScaledVector(ax, -HY.dot(ax)); } HY.normalize(); HX.copy(ax); HZ.crossVectors(HX, HY); basis(a.q); }
  else if (kind === 'flat') { HZ.copy(ax).multiplyScalar(-a.s); HY.copy(a.dir).negate().addScaledVector(HZ, a.dir.dot(HZ)); if (HY.lengthSq() < 0.05) HY.set(0, -1, 0).addScaledVector(HZ, HZ.y); HY.normalize(); HX.crossVectors(HY, HZ); basis(a.q); }
  else restHand(a, 0.9, 0);
}
H.Keeper.prototype.hold = function (n, which, rx, ry, rz, ox, oy, oz) {
  var K = this, o = K.props[n], a = K.arm[which], g = GRIP[n], hb = g[4]; o.visible = true; o.quaternion.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0, 'YZX')); shape(K, a, g[0]);
  if (g[1] === 'free') { restHand(a, 1.15, 0.35); _pq.setFromEuler(_e.set(0.5 * a.s, 0, 0.45, 'YZX')); o.quaternion.copy(a.q).multiply(_pq); } else { _ax.set(g[2][0], g[2][1], g[2][2]).applyQuaternion(o.quaternion); orient(a, g[1], _ax, n); }
  handAt(a); var gp = g[1] === 'flat' ? GP.flat : GP[g[0]] || GP.grip; _g.set(gp.x, gp.y, (gp.z - g[5]) * a.s).applyQuaternion(a.q).add(a.wrist); _a.set(g[3][0], g[3][1], g[3][2]).applyQuaternion(o.quaternion); o.position.copy(_g).sub(_a); o.position.x += (ox || 0) - (ox === undefined ? 0 : hb[0]); o.position.y += (oy || 0) - (oy === undefined ? 0 : hb[1]); o.position.z += (oz || 0) - (oz === undefined ? 0 : hb[2]);
  if (n === 'axe') K.grab('axe', 1 - which, -0.13); if (n === 'book' && !K.props.pencil.visible) K.hold('pencil', 1 - which, 0, 0, 0); o.updateMatrixWorld(true); return o;
};
/* the other hand goes to the same handle, at height `along` on it, if it can get there */
H.Keeper.prototype.grab = function (n, which, along) {
  var K = this, o = K.props[n], a = K.arm[which], g = GRIP[n], r; _g.set(g[3][0], along, g[3][2]).applyQuaternion(o.quaternion).add(o.position); if (_g.distanceTo(a.at) > 0.75) return false; shape(K, a, 'grip');
  for (r = 0; r < 3; r++) { _ax.set(0, 1, 0).applyQuaternion(o.quaternion); orient(a, 'bar', _ax, n + '2'); a.wrist.set(GP.grip.x, GP.grip.y, GP.grip.z * a.s).applyQuaternion(a.q).negate().add(_g); bend(a.sh, a.wrist, UL, LL, a.pole); a.dir.copy(Ld); a.hinge.copy(HN); } armBones(K, which); handAt(a); return true;
};
H.Keeper.prototype.drop = function () { for (var k in this.props) this.props[k].visible = false; };

/* ---------- poses tuned on this puppet. H.ACT.mug(t) gives the pose (free to change before use); after J.set, H.ACT.mug.hold(J, t) puts the things in the hands.
   Mix them with H.mix. For sit and swing the seat's top is H.SIT above the root ---------- */
H.SIT = 1.24;
var ACT = H.ACT = {}, sn = Math.sin; function act(n, f, h) { ACT[n] = f; f.hold = h || function () {}; }
var S0 = { FL: [0.09, 0, -0.17], FR: [-0.05, 0, 0.13], side: 0.03, hs: 0.03, twist: -0.06, brow: 0.46 };                                    // standing easy, the weight on the right leg
act('stand', function (t) { var p = H.pose(S0); p.hy = sn(t * 0.31) * 0.16; return p; });
var MU = { R: [0.30, 0.37, 0.13], pr: [-0.6, -0.9, 0.55], L: [0.07, -0.09, -0.385], pl: [-0.9, -0.1, -0.35], FL: [0.10, 0, -0.17], FR: [-0.05, 0, 0.13], side: 0.035, hs: 0.035, twist: -0.05, brow: 0.44, lid: 0.42 };
act('mug', function (t) { var p = H.pose(MU); p.hy = -0.04 + sn(t * 0.31) * 0.14; p.R[1] += sn(t * 1.7) * 0.006; return p; }, function (J, t) { J.hold('mug', 0, 0, 0.3, 0.03); });
var SI = { R: [0.322, 0.985, 0.085], pr: [-0.1, -0.75, 0.8], L: MU.L, pl: MU.pl, FL: MU.FL, FR: MU.FR, side: 0.035, hs: 0.035, twist: -0.05, hp: -0.13, hy: 0.04, lid: 0.60, brow: 0.34, open: 0.12, ly: -0.1 };
act('sip', function () { return H.pose(SI); }, function (J) { J.hold('mug', 0, 0, 0.3, 0.75); });
var RE = { L: [0.33, 0.30, -0.17], pl: [-0.5, -0.8, -0.5], R: [0.39, 0.45, 0.10], pr: [-0.4, -0.8, 0.6], hp: 0.34, hy: -0.10, lid: 0.60, lean: 0.03, FL: [0.08, 0, -0.16], FR: [-0.05, 0, 0.14], hs: 0.03, side: 0.02, brow: 0.52, gR: 'point' };
act('read', function (t) { var p = H.pose(RE); p.R[1] += sn(t * 5) * 0.010 - 0.05 * H.fract(t * 0.35); p.R[2] += sn(t * 2.1) * 0.03; p.lx = sn(t * 2.1) * 0.3; p.ly = -0.5; return p; }, function (J) { J.hold('board', 1, 0, 0.20, -0.70); });
var BW = { L: [0.31, 0.20, -0.22], pl: [-0.6, -0.8, -0.5], hp: 0.02 }; act('boardwalk', function (ph) { return H.walk(ph, 1, BW); }, function (J) { J.hold('board', 1, 0, 0.12, -0.45); });
var CA = { L: [0.31, 0.20, -0.22], pl: [-0.6, -0.8, -0.5], R: [0.20, 0.90, 0.60], pr: [-0.2, -0.9, 0.7], gR: 'open', hy: 0.55, hp: -0.12, brow: 0.2, open: 0.5, twist: 0.30, lid: 0.35 }; act('call', function (t) { var p = H.pose(CA); p.R[2] += sn(t * 7) * 0.06; return p; });
var PO = { L: [0.44, 0.50, -0.42], pl: [-0.3, -1, -0.6], R: [0.02, -0.06, 0.41], pr: [-0.9, 0, 0.5], hp: -0.10, twist: -0.06, brow: 0.45, FL: [0.10, 0, -0.18], FR: [-0.06, 0, 0.16], side: -0.03 };
act('pole', function (t) { var p = H.pose(PO); p.hy = sn(t * 0.5) * 0.30 - 0.05; p.twist += sn(t * 0.8) * 0.05; p.L[1] += sn(t * 0.8) * 0.03; p.open = 0.06 + 0.10 * Math.max(0, sn(t * 6)); return p; }, function (J, t) { J.hold('pole', 1, -0.10 - sn(t * 0.8) * 0.04, 0, 0.16); });
var CO2 = { pr: [-0.4, -1, 0.5], pl: [-0.4, -1, -0.5], hp: -0.12, lean: -0.03, FL: [0.04, 0, -0.20], FR: [0.0, 0, 0.20], brow: 0.52, open: 0.12 };
act('conduct', function (t) { var p = H.pose(CO2), a = sn(t * 2.2), b = sn(t * 2.2 + 1.9); p.R[0] = 0.16; p.R[1] = 0.56 + a * 0.28; p.R[2] = 0.80 + b * 0.04; p.L[0] = 0.24; p.L[1] = 0.56 + b * 0.28; p.L[2] = -0.72 - a * 0.05; p.twist = sn(t * 1.1) * 0.16; p.ht = -sn(t * 1.1) * 0.05; p.hy = sn(t * 1.1 + 0.4) * 0.35; p.y = -0.02 + Math.abs(a) * 0.015; p.side = (a - b) * 0.03; return p; }, function (J, t) { var a = sn(t * 2.2), b = sn(t * 2.2 + 1.9); J.hold('flagR', 0, 0.80 - a * 0.35, 0, -0.10 + a * 0.10); J.hold('flagL', 1, -0.70 + b * 0.35, 0, -0.25 + b * 0.15); });
var WH = { R: [0.56, 0.20, 0.27], L: [0.56, 0.20, -0.27], pr: [-0.3, -0.8, 0.7], pl: [-0.3, -0.8, -0.7], FL: [0.06, 0, -0.22], FR: [-0.08, 0, 0.22], y: -0.03, hp: -0.04, smile: 0.5, brow: 0.35, lean: 0.15, x: 0.05, onWheel: 1, gL: 'grip', gR: 'grip' }; act('wheel', function (t, tw) { var p = H.pose(WH); tw = tw || 0; p.R[1] += tw * 0.10; p.L[1] -= tw * 0.10; p.hy = sn(t * 0.37) * 0.3 - 0.1; p.side = tw * 0.06; return p; });
var RL = { L: [0.40, 0.0, -0.36], R: [0.40, 0.0, 0.36], pl: [-0.7, 0, -0.8], pr: [-0.7, 0, 0.8], lean: 0.17, x: 0, onRail: 1, brow: 0.5, FL: [-0.14, 0, -0.16], FR: [0.05, 0, 0.16], hs: 0.03, gL: 'grip', gR: 'grip' }; act('rail', function (t) { var p = H.pose(RL); p.hy = -0.2 + sn(t * 0.4) * 0.2; return p; });
var RA = { worry: 0.4, R: [0.265, 0.80, 0.23], pr: [-0.3, -0.9, 0.8], L: [0.06, -0.06, -0.40], brow: 0.78, lid: 0.32, hy: 0.28, hp: 0.02, open: 0.25, FL: [0.08, 0, -0.17], FR: [-0.05, 0, 0.14], side: 0.03 }; act('radio', function (t) { var p = H.pose(RA); p.open = 0.10 + 0.22 * Math.max(0, sn(t * 9)) * (0.5 + 0.5 * sn(t * 2.3)); return p; }, function (J) { J.hold('radio', 0, 0.12, 0.6, 0.35); });
var BC = { lean: 0.24, side: -0.08, y: -0.13, x: -0.02, FL: [-0.33, 0, -0.20], FR: [0.32, 0, 0.22], tl: 0.35, brow: 1, lid: 0.55, hp: 0.05, oil: 1, R: [0.34, 0.16, 0.10], L: [0.18, -0.02, -0.12], pr: [-0.6, -0.4, 0.8], pl: [-0.6, -0.3, -0.8] };
act('brace', function (t, g) { var p = H.pose(BC); p.lean += sn(t * 2.3) * 0.03 * (g === undefined ? 1 : g); p.side += sn(t * 1.7) * 0.02; return p; }, function (J) { J.hold('axe', 0, 0.35, 0, -0.75); });
var AU = { lean: -0.16, y: -0.10, x: -0.05, FL: [-0.33, 0, -0.20], FR: [0.32, 0, 0.22], tl: 0.35, brow: 1, lid: 0.4, hp: -0.02, open: 0.5, oil: 1, side: -0.04, twist: 0.12, R: [-0.04, 1.14, 0.66], L: [0.12, 0.98, 0.50], pr: [-0.3, -0.3, 1], pl: [0.6, -0.9, -0.3] }; act('axeup', function (t) { var p = H.pose(AU); t = t || 0; p.R[1] += sn(t * 2.3) * 0.02 + sn(t * 23) * 0.004; p.L[1] += sn(t * 2.3) * 0.02; p.side += sn(t * 1.7) * 0.03; return p; }, function (J) { J.hold('axe', 0, 0.10, 0, 1.15); });
var AD = { lean: 0.66, y: -0.25, x: 0.04, FL: [-0.33, 0, -0.20], FR: [0.34, 0, 0.22], tl: 0.55, brow: 1, lid: 0.55, hp: -0.30, open: 0.7, oil: 1, twist: -0.10, R: [0.58, 0.16, 0.10], L: [0.44, 0.18, -0.04], pr: [-0.3, -0.2, 1], pl: [-0.3, -0.2, -1] }; act('axedown', function (t) { var p = H.pose(AD); p.lean += sn((t || 0) * 2.6) * 0.025; p.y += sn((t || 0) * 2.6) * 0.008; return p; }, function (J) { J.hold('axe', 0, 0, 0, -1.72); });
var SD = { worry: 0.8, lean: -0.03, side: -0.10, y: -0.20, x: -0.04, twist: -0.25, FL: [-0.34, 0, -0.20], FR: [0.32, 0, 0.22], tl: 0.35, brow: 1, lid: 0.8, hp: 0.30, hy: -0.2, oil: 1, R: [0.40, 0.92, 0.02], L: [0.42, 0.66, -0.20], pr: [0.1, -0.6, 1], pl: [0.1, -0.6, -1], gL: 'open', gR: 'open' }; act('shield', function (t) { var p = H.pose(SD); p.y += sn(t * 3.1) * 0.01; return p; });
var L1 = { R: [0.62, 0.78, 0.06], L: [0.64, 0.92, -0.10], pr: [-0.3, -1, 0.35], pl: [0, -0.6, -1], lean: 0.14, onLever: 1, brow: 1, FL: [-0.28, 0, -0.18], FR: [0.24, 0, 0.18], tl: 0.25, hy: -0.40, hp: -0.04, oil: 1, gL: 'grip', gR: 'grip' }, L2 = { x: -0.16, onLever: 1, R: [0.42, 0.34, 0.06], L: [0.44, 0.46, -0.10], pr: [-0.4, -1, 0.5], pl: [-0.4, -0.6, -1], lean: -0.34, y: -0.2, FL: [-0.12, 0, -0.18], FR: [0.40, 0, 0.18], tr: -0.18, brow: 1, open: 0.4, smile: 0.4, lid: 0.68, hp: 0.08, hy: -0.35, oil: 1, gL: 'grip', gR: 'grip' };
act('leverup', function () { return H.pose(L1); }); act('leverdown', function () { return H.pose(L2); });
var OK = { x: -0.62, R: [0.37, 1.27, 0.12], pr: [0.1, -0.5, 1], L: [0.05, -0.05, -0.42], hy: -0.5, hp: -0.10, brow: 0.3, smile: 0.5, oil: 1, FL: [-0.56, 0, -0.18], FR: [-0.70, 0, 0.14], hs: 0.04, side: 0.03 }; act('phew', function (t) { var p = H.pose(OK); p.y = -0.01 + sn(t * 2.4) * 0.006; return p; });
var SW = { FL: [0.46, 0.60, -0.15], FR: [0.44, 0.52, 0.15], tl: 0.25, tr: 0.15, pr: [-0.2, -1, 0.6], L: [0.16, 0.70, -0.40], pl: [-0.3, -0.8, -0.7], hy: 0.1, smile: 0.35, brow: 0.35, open: 0.08, gL: 'grip', onRope: 1 }; act('swing', function (t) { var p = H.pose(SW), f = sn(t * 2.6), g = smooth(-0.75, -0.35, sn(t * 0.45 + 0.6)); p.hy = lerp(0.1, -1.02, g); p.hr = -0.06 * g; p.lx = 0.35 * g; p.smile = lerp(0.35, 0.75, g); p.R[0] = 0.50; p.R[1] = 0.70 + f * 0.34; p.R[2] = 0.20; p.FL[1] += sn(t * 1.9) * 0.05; p.FR[1] += sn(t * 1.9 + 2) * 0.05; p.hp = -0.05 - f * 0.08; return p; }, function (J, t) { J.hold('roller', 0, 0, 0, -0.55 + sn(t * 2.6) * 0.2); });
var ST = { x: -0.05, lean: 0.12, FL: [0.52, 0.02, -0.15], FR: [0.50, 0.06, 0.15], tr: 0.15, L: [0.36, 0.13, -0.17], R: [0.36, 0.23, 0.15], pl: [-0.4, -0.6, -0.8], pr: [-0.4, -0.7, 0.7], hp: 0.36, hy: -0.03, lid: 0.68, brow: 0.35, smile: 0.4, ly: -0.4 }; act('sit', function (t) { var p = H.pose(ST); p.FR[1] += Math.max(0, sn(t * 1.4)) * 0.04; p.R[2] += sn(t * 4.1) * 0.018 + sn(t * 0.7) * 0.03; p.R[1] += sn(t * 9) * 0.006; return p; }, function (J) { J.hold('book', 1, 0, 0, 0.30); });
var LA = { L: [0.20, 0.02, -0.42], pl: [-0.8, -0.3, -0.6], R: [0.10, -0.08, 0.41], FL: [0.10, 0, -0.17], FR: [-0.05, 0, 0.14], hs: 0.03, side: 0.02, brow: 0.25, smile: 0.55 }; act('lantern', function (t) { var p = H.pose(LA); p.hy = 0.05 + sn(t * 0.4) * 0.1; return p; }, function (J, t) { J.hold('lantern', 1, sn(t * 1.4) * 0.08, 0, sn(t * 1.1) * 0.06); });
var WA = { L: LA.L, pl: LA.pl, pr: [-0.1, -0.7, 1], FL: LA.FL, FR: LA.FR, hs: 0.03, side: -0.03, brow: 0.1, smile: 0.9, open: 0.12, lid: 0.45, gR: 'open' }; act('wave', function (t) { var p = H.pose(WA), g = sn(t * 5.2); p.R[0] = 0.20; p.R[1] = 1.02; p.R[2] = 0.74 + g * 0.13; p.hr = g * 0.03; p.hy = 0.05; return p; }, ACT.lantern.hold);

/* ---------- the gull. It is the pager ---------- */
var GS = [v3(GU.sh), v3(GU.sh, -1)], GW = [v3(GU.wr), v3(GU.wr, -1)], GN = v3(GU.nk), GK = v3(GU.bk), GL = [v3(GU.lg), v3(GU.lg, -1)];
H.Gull = function () {
  var G = this, i, g = H.model.gull, n = GU.bones.length; if (!g) throw new Error('joel.bin is not loaded: gull'); G.root = new T.Group(); G.root.rotation.order = 'YXZ'; H.scene.add(G.root); G.bone = []; for (i = 0; i < n; i++) G.bone.push(new M4()); G.uB = { value: G.bone }; g.boundingSphere = new T.Sphere(new V3(0, 0.5, 0), 1.5); G.mesh = new T.Mesh(g, H.mat(rigged(JM.gull, n), { uBone: G.uB })); G.mesh.layers.enable(1); H.shadowRig(G.mesh, G.uB, n); G.root.add(G.mesh); hullNormals(g); if (H.model.gull_lo) hullNormals(H.model.gull_lo); G.line = new T.Mesh(g, inkMat({ RIG: n }, { uBone: G.uB })); G.line.renderOrder = 1; G.root.add(G.line); G.hy = 0; G.hp = 0;
  G.bang = H.sign ? H.sign('bang', 1.15, 0, 1.6, 0, 0, G.root) : null; if (G.bang) G.bang.visible = false;
};
function shrink(m, k, P) { /* scale a bone about its joint */ var e = m.elements, i; for (i = 0; i < 12; i++) e[i] *= k; _d.copy(P).multiplyScalar(1); e[12] += 0; _m.makeTranslation(P.x * (1 / k - 1), P.y * (1 / k - 1), P.z * (1 / k - 1)); m.multiply(_m); }
/* one smooth normal for every place, for the outline of a model that was packed without one */
function hullNormals(g) { if (g.attributes.aTan) return; var P = g.attributes.position.array, I = g.index.array, n = P.length / 3, m = {}, id = new Int32Array(n), S = new Float32Array(P.length), i, k, q = new Int8Array(n * 4); for (i = 0; i < n; i++) { k = Math.round(P[i * 3] * 4000) + '_' + Math.round(P[i * 3 + 1] * 4000) + '_' + Math.round(P[i * 3 + 2] * 4000); id[i] = m[k] === undefined ? (m[k] = i) : m[k]; } for (i = 0; i < I.length; i += 3) { _a.fromArray(P, I[i] * 3); _b.fromArray(P, I[i + 1] * 3).sub(_a); _c.fromArray(P, I[i + 2] * 3).sub(_a); _b.cross(_c); for (k = 0; k < 3; k++) { var o = id[I[i + k]] * 3; S[o] += _b.x; S[o + 1] += _b.y; S[o + 2] += _b.z; } } for (i = 0; i < n; i++) { _a.fromArray(S, id[i] * 3).normalize(); q[i * 4] = _a.x * 127; q[i * 4 + 1] = _a.y * 127; q[i * 4 + 2] = _a.z * 127; q[i * 4 + 3] = 96; } g.setAttribute('aTan', new T.BufferAttribute(q, 4, true)); }
/* fly 0..1, scream 0..1 */
H.Gull.prototype.set = function (x, y, z, yaw, t, fly, scream, cam) {
  var G = this, B = G.bone, i, s, W2 = smooth(0.02, 0.35, Math.max(fly, scream * 0.9)), beat = Math.sin(t * 9.0), gl = 0.35 + 0.65 * smooth(-0.35, 0.25, Math.sin(t * 0.9)), am = fly * gl; G.root.position.set(x, y, z); G.root.rotation.set(0, yaw, 0); G.line.visible = H.q.tier > 0 && (!H.camera || H.camera.position.distanceToSquared(G.root.position) < 1200);
  var walk = fly < 0.05 && scream < 0.05 ? 1 : 0; _q.setFromEuler(_e.set(0, 0, fly * -0.10 + scream * 0.42 + Math.sin(t * 1.9) * 0.012 * walk, 'XYZ')); _a.copy(GL[0]); _a.z = 0; _b.copy(_a); _b.y += scream * Math.abs(Math.sin(t * 13)) * 0.05 - beat * 0.045 * am; setB(B[0], _q, _b, _a);
  /* the head: quick little turns, then still, now and then a look at the lens */
  var n = Math.floor(t * 0.9), f = H.fract(t * 0.9), e = smooth(0, 0.16, f), h0 = look(n - 1, yaw, x, z, cam), h1 = look(n, yaw, x, z, cam), hy = lerp(h0, h1, e) * (1 - scream) * (1 - fly * 0.8), hr = lerp(hash(n * 2.3 - 2.3) - 0.5, hash(n * 2.3) - 0.5, e) * 0.35 * (1 - fly), hz = -scream * 0.18 + fly * 0.12 + (hash(n * 9.1) - 0.5) * 0.12 * walk;
  _q.setFromEuler(_e.set(hr, hy, hz, 'YZX')); setB(B[1], _q, GN, GN).premultiply(B[0]); var o = scream * (0.65 + 0.35 * Math.sin(t * 22)); _q.setFromAxisAngle(Z1, o * 0.22); setB(B[2], _q, GK, GK).premultiply(B[1]); _q.setFromAxisAngle(Z1, -o * 0.55); setB(B[3], _q, GK, GK).premultiply(B[1]);
  for (i = 0; i < 2; i++) { s = i ? -1 : 1; ID.set(0, 0, 0, 1); setB(B[4 + i], ID, GS[i], GS[i]); if (W2 > 0.001) shrink(B[4 + i], Math.max(0.001, 1 - W2), GS[i]); B[4 + i].premultiply(B[0]);
    var up = beat * 0.62 * am + 0.10 * fly + scream * (0.75 + Math.sin(t * 16) * 0.28), u2 = Math.sin(t * 9.0 - 1.0) * 0.62 * am - 0.06 * fly - scream * 0.35; _q.setFromEuler(_e.set(-s * up, s * (1 - W2) * 1.1, 0.06, 'YXZ')); setB(B[6 + i * 2], _q, GS[i], GS[i]); shrink(B[6 + i * 2], Math.max(0.001, W2), GS[i]); B[6 + i * 2].premultiply(B[0]); _q.setFromEuler(_e.set(-s * u2, s * 0.12 * (1 - beat * am), 0, 'YXZ')); setB(B[7 + i * 2], _q, GW[i], GW[i]).premultiply(B[6 + i * 2]);
    var tk = smooth(0.3, 0.8, fly); _q.setFromAxisAngle(Z1, -1.45 * tk - (1 - tk) * (scream * 0.42) * 0); setB(B[10 + i], _q, GL[i], GL[i]); if (tk > 0) B[10 + i].premultiply(B[0]); }
  if (G.bang) { G.bang.visible = scream > 0.4; if (G.bang.visible) { G.bang.position.y = 1.65 + Math.sin(t * 14) * 0.06; if (cam) G.bang.rotation.y = Math.atan2(cam.x - x, cam.z - z) - yaw; } }
};
function look(n, yaw, x, z, cam) { var r = hash(n * 7.7); if (r > 0.72 && cam) { var a = Math.atan2(-(cam.z - z), cam.x - x) - yaw; a -= Math.round(a / 6.2832) * 6.2832; return Math.max(-1.25, Math.min(1.25, a)); } return (hash(n * 4.3) - 0.5) * 1.9; }
})();
