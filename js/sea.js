/* sea.js : sky, water, the great wave, rain, lightning and spray, all drawn: clean shapes in two or three flat tones. Clouds, ripples, light net and puffs
   are painted once by the graphics chip into four small textures (H.seaBake), so nothing here has to be downloaded.
   Each frame, before the main draw:  H.light(u, storm) ... H.weather(...) ... H.reflectPass(renderer) ... H.shot(renderer). */
(function () {
'use strict';
var H = window.HB, T = window.THREE; if (!T || !H.U) return;
var U = H.U, K = H.K, scene = H.scene, lerp = H.lerp, smooth = H.smooth, sat = H.sat, hash = H.hash, fract = H.fract, PI = Math.PI;
var COL = function () { return { value: new T.Color(0.5, 0.5, 0.5) }; };
function rt(w, h, rep) { var r = new T.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); r.texture.wrapS = T.RepeatWrapping; r.texture.wrapT = rep ? T.RepeatWrapping : T.ClampToEdgeWrapping; return r; }

/* ---------- uniforms the hour sets (light.js) ---------- */
var skyU = H.skyU = {
  uTop: COL(), uMid: COL(), uLow: COL(), uGlow: COL(), uDiscC: COL(), uCl1: COL(), uCl2: COL(), uSunV: { value: new T.Vector3(0.7, 0.3, 0.6).normalize() },
  uDisc: { value: new T.Vector2(0.9990, 0.0004) },            // cosine of the disc's edge, softness
  uPano: { value: null }, uDrift: { value: 0 }, uClA: { value: 1 }, uVeil: { value: 0 }, uStars: { value: 0 }, uGlowH: { value: 0.6 }, uBoltD: { value: new T.Vector3(0, 0.3, 1) }, uBolt: { value: 0 }
}; skyU.uSun = skyU.uSunV;                                      // the old name: where the sun or moon stands in the sky
var hulls = [], i, k; for (i = 0; i < 6; i++) hulls.push(new T.Vector4(0, 0, 0, 0));
var seaU = H.seaU = {
  uAmp: { value: 0.26 }, uSwell: { value: 0 }, uDeep: COL(), uShal: COL(), uGlit: { value: 1 }, uHull: { value: hulls }, uRip: { value: new T.Vector4(0, 0, 9, 0) }, uRain: { value: 0 }, uWat: { value: null },
  uRef: { value: null }, uRefM: { value: new T.Matrix4() }, uRefK: { value: 0 }, uFan: { value: new T.Vector4(0, 0, 0, 1) }, uGw: { value: new T.Vector4(42, 62, 0, 0) }
};
for (k in skyU) seaU[k] = skyU[k]; for (k in U) { if (!seaU[k]) seaU[k] = U[k]; }
var skyAll = {}; for (k in skyU) skyAll[k] = skyU[k]; for (k in U) if (!skyAll[k]) skyAll[k] = U[k]; skyAll.uSun = U.uSun; seaU.uSun = U.uSun;

/* ---------- one description of the sky, used by the backdrop and by what the water mirrors ----------
   The clouds are a drawing, not a photograph: the panorama keeps a tone, a fade towards the foot, wisps, and how far it is to the outline.
   The outline and the steps between the tones are cut here, at the size of the screen, so they stay crisp however near the lens is */
var SKY = [
  'uniform vec3 uTop, uMid, uGlow, uDiscC, uCl1, uCl2, uSunV, uBoltD; uniform vec2 uDisc; uniform sampler2D uPano; uniform float uDrift, uClA, uVeil, uStars, uGlowH, uBolt;',
  'vec3 fogAt(vec3 d){ float s = max(dot(d, uSun), 0.0), s2 = s * s; vec3 c = mix(uFog, uFogS, s2 * s2 * s); float k = max(dot(d, uSunV), 0.0); return c + uGlow * (pow(k, 7.0) * 0.26 + pow(k, 48.0) * 0.34) * exp(-max(d.y, 0.0) * uGlowH); }',
  '#ifdef BIC',                                                                                                       // four looks make a soft curve of the coarse picture, so that its edges are arcs and not stairs
  'vec4 pano(vec2 uv, float lod){ vec2 sz = vec2(textureSize(uPano, 0)), x = uv * sz - 0.5, f = fract(x), i = x - f; vec2 f2 = f * f, f3 = f2 * f, w0 = (1.0 - f) * (1.0 - f) * (1.0 - f), w1 = 3.0 * f3 - 6.0 * f2 + 4.0, w2 = -3.0 * f3 + 3.0 * f2 + 3.0 * f + 1.0; vec2 g0 = w0 + w1, g1 = 6.0 - g0, a = (i - 0.5 + w1 / g0) / sz, b = (i + 1.5 + f3 / g1) / sz; g0 /= 6.0; g1 /= 6.0;',
  '  return (textureLod(uPano, a, 0.0) * g0.x + textureLod(uPano, vec2(b.x, a.y), 0.0) * g1.x) * g0.y + (textureLod(uPano, vec2(a.x, b.y), 0.0) * g0.x + textureLod(uPano, b, 0.0) * g1.x) * g1.y; }',
  '#else', 'vec4 pano(vec2 uv, float lod){ return textureLod(uPano, uv, lod); }', '#endif',
  'vec2 skyUV(vec3 d){ return vec2(atan(d.z, d.x) * 0.1591549 + uDrift, sqrt(max(d.y, 0.0))); }',
  /* w: how soft the cut is */
  'vec4 cloudAt(vec4 p, float w, float k, float gh){ float a = smoothstep(0.5 - w, 0.5 + w, p.a) * p.g; float s1 = smoothstep(0.26, 0.46, p.r), s2 = smoothstep(0.56 - w * 2.0, 0.66 + w * 2.0, p.r); vec3 md = mix(uCl2, uCl1, 0.56) * vec3(0.95, 1.0, 1.03);',
  '  vec3 c = mix(uCl2 * (0.90 + 0.30 * p.r), md * (0.86 + 0.28 * p.r), s1); c = mix(c, uCl1 * (0.84 + 0.18 * p.r), s2); float rim = smoothstep(0.5, 0.53, p.a) * (1.0 - smoothstep(0.55, 0.66, p.a)); c += (uGlow * 0.55 + uCl1 * 0.10) * rim * p.g * pow(k, 5.0) * gh; c += uGlow * 0.16 * pow(k, 4.0) * gh; return vec4(c, a * uClA); }',
  'vec3 skyOf(vec3 d, vec4 p, float w){ float y = max(d.y, 0.0), k = max(dot(d, uSunV), 0.0), gh = exp(-y * uGlowH); vec3 fc = fogAt(d); vec3 c = mix(uMid, uTop, smoothstep(0.02, 0.46, y)); c += uGlow * (pow(k, 7.0) * 0.26 + pow(k, 48.0) * 0.34) * gh; c = mix(fc, c, smoothstep(-0.02, 0.10, y));',
  '  c = mix(c, uCl1 * 0.98, p.b * 0.55 * uClA * smoothstep(0.05, 0.2, y)); vec4 cl = cloudAt(p, w, k, gh); c = mix(c, mix(c, uCl2, 0.8), uVeil); c = mix(c, mix(cl.rgb, fc, 0.50 * (1.0 - smoothstep(0.0, 0.12, y))), cl.a * smoothstep(0.0, 0.030, y));',
  '  if (uBolt > 0.001) { float f = max(dot(d, uBoltD), 0.0); c += uBolt * vec3(0.60, 0.80, 0.80) * (0.05 + cl.a * p.r * (pow(f, 4.0) * 0.5 + pow(f, 40.0) * 1.2) + pow(f, 60.0) * 0.25); } return c; }',
  'vec3 skyAt(vec3 d, float lod, vec2 wob){ return skyOf(d, pano(skyUV(d) + wob, lod), 0.05 + 0.05 * lod); }'
].join('\n') + '\n';
var sky = H.sky = new T.Mesh(new T.SphereGeometry(500, 32, 16), new T.ShaderMaterial({
  uniforms: skyAll, side: T.BackSide, depthWrite: false, defines: { BIC: 1 },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.999999, p.w); }',
  fragmentShader: H.LIGHT + SKY + [
    'varying vec3 vDir; float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    'void main(){ vec3 d = normalize(vDir); vec2 e = vec2(atan(d.z, d.x), d.y); vec4 b = textureLod(uDet, vec2(e.x * 1.273239 + uDrift * 8.0, sqrt(max(e.y, 0.0)) * 1.7), 0.0);',       // the hand of the backdrop painter: small bumps on every outline
    '  vec4 p = pano(skyUV(d) + (b.bg - 0.5) * vec2(0.0022, 0.0050), 0.0); float px = length(vec2(dFdx(d.y), dFdy(d.y))); vec3 c = skyOf(d, p, clamp(px * 9.0, 0.012, 0.06)); float al = smoothstep(0.46, 0.54, p.a) * p.g * uClA;',
    '  if (uStars > 0.01) { float el = asin(clamp(d.y, -1.0, 1.0)), pw = max(px, 0.0005); vec2 q = vec2(e.x * 26.0, el * 26.0), i = floor(q); float h = h2(i); vec2 o = (vec2(h2(i + 7.1), h2(i + 3.7)) - 0.5) * 0.7, f = abs((fract(q) - 0.5 - o) * vec2(cos(el), 1.0)) / 26.0 / pw; float m = fract(h * 71.0), R = 0.75 + 1.1 * m * m; float dot1 = 1.0 - smoothstep(R - 0.5, R + 0.6, length(f)); float big = step(0.985, h); f /= 6.5; float star = big * (1.0 - smoothstep(0.55, 1.0, sqrt(f.x) + sqrt(f.y)));',
    '    c += vec3(0.92, 0.96, 1.0) * max(step(0.80, h) * dot1 * (0.35 + 0.65 * m), star) * uStars * smoothstep(0.06, 0.30, d.y) * (1.0 - al); }',
    '  float s = dot(d, uSunV), rr = max(sqrt(1.0 - uDisc.x * uDisc.x), 0.001), di = smoothstep(uDisc.x - uDisc.y, uDisc.x + uDisc.y, s); vec3 mr = normalize(cross(uSunV, vec3(0.0, 1.0, 0.0))); vec2 mp = vec2(dot(d, mr), dot(d, cross(mr, uSunV))) / rr;',
    '  if (uStars > 0.5) { float ma = 0.0; ma = max(ma, 1.0 - smoothstep(0.26, 0.30, length(mp - vec2(-0.30, 0.28)))); ma = max(ma, 1.0 - smoothstep(0.17, 0.21, length(mp - vec2(0.34, -0.05)))); ma = max(ma, 1.0 - smoothstep(0.20, 0.24, length((mp - vec2(-0.10, -0.46)) * vec2(0.7, 1.0)))); ma = max(ma, 1.0 - smoothstep(0.08, 0.11, length(mp - vec2(0.30, 0.50)))); di = 1.0 - smoothstep(1.0 - px / rr * 1.4, 1.0 + px / rr * 0.4, length(mp) + step(s, 0.0) * 9.0); c += uDiscC * vec3(0.35, 0.55, 0.85) * (0.20 * exp(-max(length(mp) - 1.0, 0.0) * 1.1) + 0.05 * exp(-max(length(mp) - 1.0, 0.0) * 0.28)) * step(0.0, s) * (1.0 - al * 0.6); c = mix(c, uDiscC * mix(vec3(1.0), vec3(0.70, 0.82, 0.94), ma), di * (1.0 - al)); }',      // the moon: a clean disc with four flat seas and a soft ring of light
    '  else c = mix(c, uDiscC, di * (1.0 - al * 0.92) * smoothstep(-0.01, 0.03, d.y));',
    '  gl_FragColor = vec4(film(c), 1.0 - 0.10 * coc(700.0)); }'].join('\n')
}));
sky.renderOrder = 3;                     /* last of the solid things, at the back: only the pixels nothing else took */
 sky.frustumCulled = false; sky.layers.enable(2); scene.add(sky);

/* ---------- textures painted once ---------- */
var bq = new T.Mesh(new T.PlaneGeometry(2, 2)), bs = new T.Scene(), bc = new T.Camera(); bq.frustumCulled = false; bs.add(bq);
var NOISE = [
  'varying vec2 v; float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }',
  'float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }',
  'vec4 enc(vec4 c){ return clamp(c, 0.0, 1.0); }'
].join('\n');
function bakeMat(fs, u) { return new T.ShaderMaterial({ uniforms: u || {}, depthTest: false, depthWrite: false, blending: T.NoBlending, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: NOISE + fs }); }
/* water, drawn: slope of a few long smooth ripples in rg, a net of bright threads in b, rounded brush marks in a. Tiles */
var bWat = bakeMat([
  'float vor(vec2 p, float n, float sd, out float id){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; id = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, n); vec2 o = h22(c + sd) * 0.80 + 0.10; float d = length(g + o - f); if (d < a) { b = a; a = d; id = h22(c + sd + 5.0).x; } else if (d < b) b = d; } return b - a; }',
  /* long leaf-shaped marks, a few to the tile, each with its own size and bend */
  'float marks(vec2 p, vec2 n, float sd){ vec2 q = p * n, i = floor(q), f = fract(q); float m = 0.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), c = mod(i + g, n); vec2 o = h22(c + sd), r = h22(c + sd + 31.0); vec2 e = f - g - 0.5 - (o - 0.5) * 0.7; float L = 0.42 + 0.50 * r.x; e.y += (r.y - 0.5) * 0.9 * e.x * e.x + 0.10 * sin(e.x * 7.0 + o.x * 6.0); float s = abs(e.x) / L; float th = (0.20 + 0.26 * r.y) * max(1.0 - s * s, 0.0); m = max(m, clamp(1.0 - abs(e.y) / max(th, 0.001) * 0.5, 0.0, 1.0) * step(s, 1.0) * (1.0 - smoothstep(0.7, 1.0, s))); } return m; }',
  'void main(){ vec2 s = vec2(0.0); for (int i = 0; i < 14; i++) { float f = float(i), k = 2.0 + floor(f * 0.62); vec2 r = h22(vec2(f * 3.7 + 1.0, 9.1)); float an = 1.5708 + (r.x - 0.5) * 2.3; vec2 kv = floor(vec2(cos(an), sin(an)) * k + 0.5); float ph = dot(kv, v) * 6.28318 + r.y * 6.28318; s += kv * cos(ph) / pow(length(kv) + 0.6, 1.45); }',
  '  vec2 w = vec2(sin(v.y * 12.566 + sin(v.x * 12.566)), cos(v.x * 12.566 + 2.0 * sin(v.y * 6.283))) * 0.020 + vec2(sin(v.y * 37.7 + v.x * 6.283), cos(v.x * 31.416)) * 0.008; float id, i2; float e1 = vor((v + w) * 7.0, 7.0, 3.0, id), e2 = vor((v + w * 1.3) * 13.0, 13.0, 17.0, i2); float big = 0.5 + 0.25 * (sin(v.x * 12.566 + 3.0 * sin(v.y * 6.283)) + cos(v.y * 12.566 + 2.0 * sin(v.x * 12.566)));',
  '  float l1 = 1.0 - smoothstep(0.0, 0.50, e1), l2 = 1.0 - smoothstep(0.0, 0.46, e2); float net = clamp(max(l1, l2 * (0.45 + 0.45 * big)) * (0.72 + 0.36 * big), 0.0, 1.0); gl_FragColor = enc(vec4(s * 0.16 + 0.5, net, max(marks(v, vec2(4.0, 9.0), 3.0), marks(v + 0.37, vec2(7.0, 17.0), 23.0) * 0.86))); }'].join('\n'));
/* spray and smoke, drawn: two heaps of round puffs below, two crowns of thrown water above. Normal in rg, crease in b, distance to the outline in a (0.5 = on it) */
var bCot = bakeMat([
  'vec2 P; float zb, sb; vec2 nb; void ball(vec2 c, float R, float z0){ vec2 e = P - c; float l = length(e), s = R - l; bool in1 = s > 0.0; float z = in1 ? z0 + sqrt(R * R - l * l) : -9.0; bool take = in1 ? z > zb : (zb < -8.0 && s > sb); sb = max(sb, s); if (take) { zb = z; nb = e / max(R, l); } }',
  /* a tongue of water: round at the end, thin at the root */
  'void tongue(vec2 a, vec2 b, float ra, float rb, float z0){ vec2 d = b - a; float h = clamp(dot(P - a, d) / dot(d, d), 0.0, 1.0); ball(mix(a, b, h), mix(ra, rb, h * h), z0); }',
  'void main(){ vec2 c = floor(v * 2.0); P = fract(v * 2.0) * 2.0 - 1.0; float sd = (c.x + c.y * 2.0) * 9.0 + 2.0; zb = -9.0; sb = -9.0; nb = vec2(0.0);',
  '  if (c.y > 0.5) { P.x += 0.04 * sin(P.y * 4.0 + sd); vec2 o = vec2(0.0, -1.02); for (int i = 0; i < 9; i++) { float f = (float(i) + 0.5) / 9.0 * 2.0 - 1.0; vec2 r = h22(vec2(float(i) * 1.9, sd)), r2 = h22(vec2(float(i) * 3.3 + 7.0, sd)); float an = f * 0.80 + (r.x - 0.5) * 0.14, L = (1.06 + 0.38 * r.y) * (1.0 - 0.34 * f * f); vec2 dir = vec2(sin(an), cos(an)); ball(o + dir * (0.28 + 0.60 * L * (0.34 + 0.34 * r2.x)), 0.15 + 0.10 * r2.y, 0.10 * r2.x); ball(o + dir * (0.26 + 0.20 * r.x), 0.22, 0.22);',
  '      tongue(o + dir * 0.50 * L, o + dir * L, 0.13, 0.042, 0.0); ball(o + dir * (L + 0.10 + 0.10 * r.x), 0.022 + 0.034 * r2.y, 0.0); if (i % 2 == 0) ball(o + vec2(sin(an + 0.09), cos(an + 0.09)) * (L * 0.86 + 0.10), 0.030 + 0.02 * r.x, 0.0); }',
  '    sb = min(sb, 0.98 - max(abs(P.x), abs(P.y))); nb = normalize(vec3(nb * 0.7 + vec2(P.x, P.y * 0.8 + 0.1) * 0.6, 0.62)).xy; }',
  '  else { ball(vec2(0.0, -0.04), 0.52, 0.05); for (int i = 0; i < 6; i++) { vec2 r = h22(vec2(float(i) * 1.7 + 0.3, sd * 3.1 + 2.0)); float an = (float(i) + 0.25 + 0.5 * r.x) * 1.0472, R = 0.25 + 0.17 * r.y; vec2 o = vec2(cos(an), sin(an) * 0.90) * (0.88 - R) * (0.74 + 0.26 * r.x); ball(o, R, 0.10 * r.x); vec2 g = h22(vec2(float(i) * 5.0, sd)); float a2 = an + (g.x - 0.5) * 1.8; ball(o + vec2(cos(a2), sin(a2)) * R * 0.72, R * (0.36 + 0.22 * g.y), 0.16); } sb = min(sb, 0.97 - length(P)); nb = normalize(vec3(nb * 0.75 + P * 0.55, 0.62)).xy; }',
  '  gl_FragColor = enc(vec4(clamp(nb, -1.0, 1.0) * 0.5 + 0.5, clamp(zb * 1.2 + 0.1, 0.0, 1.0), 0.5 + sb)); }'].join('\n'));
/* the clouds: painted once for each scene with that scene's sun. Each bank is a heap of balls that carry smaller balls on their shoulders; the nearest skin wins, which leaves the creases.
   r = tone, g = how solid (fades towards the foot), b = high wisps, a = distance to the outline (0.5 = on it). x: bearing, y: root of height */
var panU = { uL: { value: new T.Vector3() }, uC: { value: new T.Vector4(0.5, 1.2, 1, 0) }, uS: { value: 1 } };
var bPan = bakeMat([
  'uniform vec3 uL; uniform vec4 uC; uniform float uS;',                                                              // uC: cover, height of the heaps, size, storm
  'vec3 Lo; vec2 Q; float zb, sb, tb, wb, sw; float el;',
  'void ball(vec2 c, float R, float z0, vec2 cc, vec2 cr){ vec2 e = (Q - c) * vec2(cos(el), 1.0); float l = length(e), s = R - l; bool in1 = s > 0.0; float z = in1 ? z0 + sqrt(R * R - l * l) : -9.0; bool take = in1 ? z > zb : (zb < -8.0 && s > sb); sb = max(sb, s); if (!take && !in1) return; vec2 n = e / max(R, l); vec3 N = vec3(n, sqrt(max(1.0 - dot(n, n), 0.0))); vec2 m = clamp((Q - cc) / cr, -1.0, 1.0); vec3 M = normalize(vec3(m * vec2(0.8, 0.9), 0.55)); float tn = dot(normalize(N * 0.60 + M * 0.62), Lo) + 0.14 * m.y; if (in1) { float e1 = exp(z * 46.0); wb += e1; sw += e1 * tn; } if (take) { zb = z; tb = tn; } }',
  /* one row of banks. n: how many round the sky, b: height of the foot, w: half width, h: height */
  'void row(inout vec4 o, float az, float n, float b, float w, float h, float pres, float sd){ if (o.a > 0.01 && o.g > 0.97) return; float cw = 6.2831853 / n, ci = floor(az / cw); zb = -9.0; sb = -9.0; tb = 0.5; wb = sw = 0.0; float foot = b;',
  '  for (int k = -1; k <= 1; k++) { float id = mod(ci + float(k), n); vec2 r = h22(vec2(id * 1.7 + 0.5, sd + uS)), r2 = h22(vec2(id * 2.9 + 11.5, sd + uS)); if (r2.x > pres) continue; float sz = mix(0.62, 1.20, r.y * r.y); float cx = (ci + float(k) + 0.5 + (r.x - 0.5) * 0.55) * cw, W = w * sz, Hh = h * sz * mix(0.75, 1.25, r2.y); if (abs(az - cx) > W * 2.1 || el > b + Hh * 1.25 + W * 1.05) continue; vec2 cc = vec2(cx, b + Hh * 0.35), cr = vec2(W, Hh * 0.9); float lean = (r2.y - 0.5) * 0.8;',
  '    for (int i = 0; i < 7; i++) { float f = (float(i) + 0.5) / 7.0 * 2.0 - 1.0; vec2 q = h22(vec2(float(i) + id * 13.0, sd * 3.0 + uS)); float env = pow(max(1.0 - f * f, 0.0), 0.7) * (0.45 + 0.75 * q.x) * (1.0 + lean * f); float R = min(W * (0.20 + 0.14 * q.y), 0.2) * (0.62 + 0.5 * env); vec2 c = vec2(cx + f * W * 0.86, b + Hh * env * 0.72 + R * 0.1); float z0 = (q.y - 0.5) * W * 0.5 - (c.y - b) * 0.55; vec2 pq = vec2((Q.x - c.x) * cos(el), Q.y - c.y); if (abs(pq.x) > R * 1.7 + 0.03 || pq.y > R * 1.7 + 0.03) continue; ball(c, R, z0, cc, cr); if (Q.y < c.y && abs(Q.x - c.x) < R * 1.2) { ball(vec2(c.x, max(Q.y, b)), R * 0.94 * sqrt(clamp((Q.y - b) / max(c.y - b, 0.001), 0.0, 1.0)), z0 - R * 1.3, cc, cr); }',
  '      float pl = length(pq); if (pq.y < -0.95 * R || pl < R * 0.2 || pl > R * 1.62 + 0.02) continue; for (int j = 0; j < KIDS; j++) { vec2 g = h22(vec2(float(j) * 3.1 + float(i) * 17.0, id * 7.0 + sd + uS)); float an = 0.15 + 2.84 * (float(j) + 0.2 + 0.6 * g.x) / float(KIDS), r1 = R * mix(0.36, 0.62, g.y); vec2 c1 = c + vec2(cos(an), sin(an)) * R * 0.80; float z1 = z0 + R * 0.42; vec2 dq = Q - c1; dq.x *= cos(el); float lr = dot(dq, dq), rr = r1 * 1.5 + 0.03; if (lr > rr * rr) continue; ball(c1, r1, z1, cc, cr); if (lr < r1 * r1 * 0.10 || dot(dq, vec2(cos(an), sin(an))) < -0.35 * r1) continue;',
  '        for (int m = 0; m < 3; m++) { vec2 g2 = h22(vec2(float(m) * 5.3 + float(j) * 29.0, float(i) * 11.0 + id + sd + uS)); float a2 = an + (float(m) - 1.0 + (g2.x - 0.5) * 0.8) * 0.85, r3 = r1 * mix(0.30, 0.58, g2.y); ball(c1 + vec2(cos(a2), sin(a2)) * r1 * 0.84, r3, z1 + r1 * 0.40, cc, cr); } } } }',
  '  if (sb < -0.06 && o.a <= sb) { o.a = max(o.a, sb); return; } if (sb < -0.06) return; if (wb > 0.0) tb = mix(tb, sw / wb, 0.72); float hh = (el - foot) / max(h, 0.01), wv = n3(vec3(az * 9.0, el * 40.0, sd + uS)) * 0.7 + n3(vec3(az * 26.0, el * 90.0, sd)) * 0.3; float fade = smoothstep(-0.02, 0.62, hh + (wv - 0.5) * 0.42), tn = clamp(0.70 + (tb - 0.84) * 1.10 + (wv - 0.5) * 0.10 - 0.26 * (1.0 - smoothstep(0.05, 0.70, hh)) + 0.15 * uC.w, 0.0, 1.0); fade = mix(fade, max(fade, 0.55 * smoothstep(-0.1, 0.1, hh)), uC.w);',
  '  bool on = o.a > 0.0, nw = sb > 0.0; if (!on && !nw) { if (sb > o.a) { o = vec4(tn, fade, o.b, sb); } return; } if (!nw) return; float w1 = on ? o.g * smoothstep(0.0, 0.004, o.a) : 0.0; o.r = mix(tn, o.r, w1); o.g = w1 + fade * (1.0 - w1); o.a = max(o.a, sb); }',
  'void main(){ float az = v.x * 6.2831853, y = v.y * v.y; el = asin(clamp(y, 0.0, 1.0)); vec3 d = vec3(cos(az) * cos(el), y, sin(az) * cos(el)), rt = vec3(-sin(az), 0.0, cos(az)), up = cross(rt, d) * -1.0; if (up.y < 0.0) up = -up; vec3 l = normalize(uL); Lo = normalize(vec3(dot(l, rt), max(dot(l, up), 0.0) + 0.62, max(-dot(l, d), 0.0) * 0.4 + 0.42));',
  '  vec2 wa = vec2(n3(vec3(cos(az) * 9.0, sin(az) * 9.0, el * 16.0 + uS)), n3(vec3(cos(az) * 9.0 + 5.0, sin(az) * 9.0, el * 16.0 + uS + 9.0))) - 0.5, wc = vec2(n3(vec3(cos(az) * 34.0, sin(az) * 34.0, el * 50.0 + uS)), n3(vec3(cos(az) * 34.0 + 5.0, sin(az) * 34.0, el * 50.0))) - 0.5; Q = vec2(az, el) + wa * 0.030 + wc * 0.007; float S = 1.0 / uC.z, tl = uC.y * S, st = uC.w; vec4 o = vec4(0.5, 0.0, 0.0, -9.0);',
  '  row(o, Q.x, 6.0, mix(0.11, 0.24, st), 0.52 * S, 0.215 * tl, uC.x * 0.95, 47.0); row(o, Q.x, 9.0, mix(0.045, 0.10, st), 0.40 * S, 0.155 * tl, uC.x * 1.45, 21.0); row(o, Q.x, 15.0, 0.015, 0.26, 0.085 * tl, 0.95, 3.0);',
  /* long strokes of a dry brush, high up */
  '  float ws = 0.0; if (el < 1.0 && el > 0.12) for (int i = 0; i < 11; i++) { vec2 r = h22(vec2(float(i) * 4.1 + 0.7, uS + 5.0)), q = h22(vec2(float(i) * 2.3 + 8.0, uS)); float dx = az - (float(i) + r.x) * 0.5712; dx -= 6.2831853 * floor(dx / 6.2831853 + 0.5); dx *= cos(el); float yc = 0.24 + 0.62 * r.y, L = 0.22 + 0.34 * q.x, tl2 = 0.10 + 0.16 * (q.y - 0.3), s = dx / L; if (abs(s) > 1.0) continue; float n = el - yc - dx * tl2 - 0.10 * dx * dx + (n3(vec3(dx * 5.0, float(i), uS)) - 0.5) * 0.05; if (abs(n) > 0.075) continue; float th = 0.042 * (1.0 - s * s) * (0.35 + q.y) * (1.0 + 0.4 * s); float br = n3(vec3(dx * 3.0, n * 120.0, float(i) + uS)) * 0.7 + n3(vec3(dx * 7.0, n * 260.0, float(i))) * 0.3; ws = max(ws, smoothstep(0.28, 0.72, br + 0.30 - 0.66 * abs(n) / max(th, 0.002)) * (1.0 - smoothstep(0.35, 1.0, abs(s))) * (0.55 + 0.45 * q.x)); }',
  '  o.b = ws * (1.0 - 0.7 * st); gl_FragColor = enc(vec4(o.r, o.g, o.b, 0.5 + o.a * 10.0)); }'].join('\n'), panU);
var rtWat = null, rtCot = null, rtPan = null, pans = {}, panKey = '', cotU = { value: null };
function paint(R, m, r) { var o = R.getRenderTarget(), ac = R.autoClear; bq.material = m; R.autoClear = false; R.setRenderTarget(r); R.render(bs, bc); R.setRenderTarget(o); R.autoClear = ac; }
/* H.clouds = { cover, tall, size, storm, seed, lx, ly, lz, id } is set by light.js; the picture is repainted only when its id changes, which happens at a cut */
H.clouds = { id: 'day', cover: 0.5, tall: 1.2, size: 1, storm: 0, seed: 3, lx: 0.5, ly: 0.6, lz: 0.6 };
H.seaBake = function (R) {
  if (!rtWat) { rtWat = rt(512, 512, true); rtCot = rt(512, 512, true); paint(R, bWat, rtWat); paint(R, bCot, rtCot); seaU.uWat.value = rtWat.texture; rtWat.texture.anisotropy = 4; cotU.value = rtCot.texture; gwU.uWat.value = rtWat.texture; gwU.uCot.value = rtCot.texture; }
  var C = H.clouds, q = H.q.sky || [1024, 1024, 1536, 2048][H.q.tier]; if (panKey === C.id + q) return; panKey = C.id + q; rtPan = pans[panKey];
  if (!rtPan) { rtPan = pans[panKey] = rt(q, q / 4, false); var st = H.q.tier < 2 ? 3 : 5; if (bPan.defines.KIDS !== st) { bPan.defines.KIDS = st; bPan.needsUpdate = true; } panU.uL.value.set(C.lx, C.ly, C.lz).normalize(); panU.uC.value.set(C.cover, C.tall, C.size, C.storm); panU.uS.value = C.seed; paint(R, bPan, rtPan); }
  skyU.uPano.value = rtPan.texture;
};
/* one job for each sky of the day: painted once and kept (about 2 MB each on a phone), so that no cut has to wait for its clouds */
H.skies = function (R) { return H.DAY.map(function (d, n) { return function () { H.light(n + 0.001); H.seaBake(R); }; }); };
bPan.defines = { KIDS: 5 }; H.bakes = function () { bPan.defines.KIDS = H.q.tier < 2 ? 3 : 5; return [bWat, bCot, bPan]; };
H.seaDrop = function () { [rtWat, rtCot, rtRef].concat(Object.keys(pans).map(function (k) { return pans[k]; })).forEach(function (r) { if (r) r.dispose(); }); rtWat = rtCot = rtPan = rtRef = null; pans = {}; panKey = ''; };   // after a lost context

/* ---------- the shape of the sea: four sharpened swells, the same sum here and in the shader ---------- */
var W4 = [[0.0375, 0.0650, 0.80, 0.50], [-0.0420, 0.1130, 1.05, 0.42], [0.1680, 0.1260, 1.45, 0.20], [-0.2600, 0.2600, 1.95, 0.09]];
function shape(p) { var q = 0.5 + 0.5 * Math.sin(p); return 2 * q * q - 0.75; }
H.waveH = function (x, z, t, A) {
  var sh = lerp(0.5, 1, smooth(84, 108, z)) * lerp(0.62, 1, smooth(0, 16, z)), h = 0; for (var j = 0; j < 4; j++) { var w = W4[j]; h += w[3] * shape(x * w[0] + z * w[1] + t * w[2]); }
  var s = Math.sin(z * 0.052 + t * 1.1 + Math.sin(x * 0.013) * 1.4) * 0.5 + 0.5; return A * sh * h + s * s * smooth(94, 170, z) * seaU.uSwell.value;
};
var f4 = function (x) { return x.toFixed(4); };
var WAVE = 'float shelter(float z){ return mix(0.5, 1.0, smoothstep(84.0, 108.0, z)) * mix(0.62, 1.0, smoothstep(0.0, 16.0, z)); }\nvec3 wv(vec2 p, vec2 k, float w, float a, float t){ float f = dot(p, k) + t * w; float q = 0.5 + 0.5 * sin(f); return vec3(2.0 * q * q - 0.75, 2.0 * q * cos(f) * k) * a; }\nvec3 waves(vec2 p, float t){ return ' + W4.map(function (w) { return 'wv(p, vec2(' + f4(w[0]) + ', ' + f4(w[1]) + '), ' + f4(w[2]) + ', ' + f4(w[3]) + ', t)'; }).join(' + ') + '; }\n' +
  'vec3 swell(vec2 p, float t){ float f = p.y * 0.052 + t * 1.1 + sin(p.x * 0.013) * 1.4, s = sin(f) * 0.5 + 0.5, m = smoothstep(94.0, 170.0, p.y); return vec3(s * s * m, 0.0, s * cos(f) * 0.052 * m); }\n';

/* ---------- the water ---------- */
var seaMat = new T.ShaderMaterial({
  uniforms: seaU, defines: { TAPS: H.q.tier < 2 ? 1 : H.q.taps, TIER: H.q.tier },
  vertexShader: 'uniform float uTime, uAmp, uSwell; uniform vec4 uFan; uniform mat4 uRefM; varying vec3 vW; varying vec4 vR; varying float vH;\n' + WAVE + [
    /* a fan of rings round the lens, dense in front of it and near it */
    'void main(){ float s = position.x, a = uFan.z + 3.14159 * (s * 0.42 + s * s * s * 0.58); float r = position.y <= 0.0 ? 0.0 : uFan.w * pow(1300.0 / uFan.w, position.y); vec2 p = uFan.xy + vec2(cos(a), sin(a)) * r; p.y = max(p.y, -3.0);',
    '  float h = waves(p, uTime).x * shelter(p.y) * uAmp + swell(p, uTime).x * uSwell; float near = (1.0 - smoothstep(200.0, 500.0, r)); vH = h * near; vW = vec3(p.x, h * near, p.y); vR = uRefM * vec4(p.x, h * near * 0.4, p.y, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }'].join('\n'),
  fragmentShader: H.LIGHT + SKY + WAVE + [
    'uniform vec3 uDeep, uShal; uniform float uAmp, uSwell, uGlit, uRain, uRefK; uniform vec4 uHull[6]; uniform vec4 uRip, uGw; uniform sampler2D uWat, uRef; varying vec3 vW; varying vec4 vR; varying float vH;',
    'float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }',
    /* the mirror picture went through the film curve: take it back to light */
    'vec3 unfilm(vec3 c){ c = pow(max(c, 0.0), vec3(2.2)); float p = max(c.r, max(c.g, c.b)); const float s = 0.74; if (p > s) { float d = 1.0 - s, m = min(p, 0.985); c *= (d * d / (1.0 - m) + s - d) / p; } return (c + 0.02) / uExp; }',
    'float ring(vec2 p, float t, float sd, float w){ vec2 i = floor(p), f = fract(p) - 0.5; float h = h2(i + sd), a = fract(t + h), k = floor(t + h); f -= (vec2(h2(i + sd + 3.0 + k), h2(i + sd + 8.0 + k)) - 0.5) * 0.4; float d = abs(length(f) - 0.05 - a * 0.24), th = 0.030 * (1.0 - a); return (1.0 - smoothstep(th, th + w, d)) * step(a, 0.96) * step(0.62, h2(i * 1.3 + sd + k)); }',
    /* a drawn line: centre c, half width h, edge w. Thinner than a pixel it grows pale, it never breaks into dots */
    'float line(float e, float c, float h, float w){ h = max(h, 0.0); return (1.0 - smoothstep(max(h - w, 0.0), h + w, abs(e - c))) * clamp(h / w, 0.0, 1.0); }',
    'void main(){',
    '  vec3 V = cameraPosition - vW; float D = length(V); V /= D; vec2 p = vW.xz; float t = uTime, st = uStorm;',
    '  vec3 wa = waves(p, t); vec2 g = wa.yz * shelter(p.y) * uAmp + swell(p, t).yz * uSwell; g *= (1.0 - smoothstep(160.0, 500.0, D));',
    /* how far to the nearest thing the water touches */
    '  float hd = 40.0, hs = 1.0; vec2 hn = vec2(0.0); for (int i = 0; i < 6; i++) { vec4 h = uHull[i]; vec2 r = p - h.xy; float hr = 22.6 * h.w + 40.0; if (h.w > 0.02 && dot(r, r) < hr * hr) { float cs = cos(h.z), sn = sin(h.z); vec2 l = vec2(r.x * cs - r.y * sn, r.x * sn + r.y * cs); float hl = 22.0 * h.w, wd = 4.3 * min(h.w, 1.0); float bow = clamp((l.x - hl * 0.42) / (hl * 0.58), 0.0, 1.0); float ship = step(0.5, h.w) * step(h.w, 1.05), aft = clamp((-l.x - hl * 0.68) / (hl * 0.24), 0.0, 1.0), fwd = clamp((l.x - hl * 0.25) / (hl * 0.60), 0.0, 1.0); float w = mix(wd * (1.0 - bow * bow * 0.96), wd * (1.0 - fwd * fwd * 0.75 - 0.23 * fwd) * (1.0 - aft * aft * 0.9), ship); hl *= mix(1.0, 0.89, ship); vec2 q = vec2(abs(l.x) - hl, abs(l.y) - w); float d = length(max(q, 0.0)) + min(max(q.x, q.y * 0.9), 0.0); if (d < hd) { hd = d; hs = min(h.w * 1.3, 1.0); vec2 mq = max(q, 0.0) + vec2(0.0, 0.001), ln = mq / length(mq) * sign(l); ln.x += bow * 0.5 * step(q.x, q.y); hn = vec2(ln.x * cs + ln.y * sn, -ln.x * sn + ln.y * cs); } } }',
    '  float wall = p.y - 0.35; vec2 b = vec2(14.5 - abs(p.x - 40.0), abs(p.y - 97.0) - 5.2); float bw = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);',
    '  float pile = 30.0; if (p.x < -178.0 && p.x > -194.0 && p.y < 24.0) { vec2 q = vec2(abs(p.x + 186.0) - 2.0, p.y - 2.0 - 4.6 * clamp(floor((p.y - 2.0) / 4.6 + 0.5), 0.0, 3.0)); pile = length(q) - 0.3; }',
    '  float shore = min(wall, bw), sd = min(min(hd, shore), pile);',
    /* long smooth ripples: two layers of the same tile, turned and drifting apart; a third close to the lens */
    '  vec4 r1 = texture2D(uWat, p * 0.030 + vec2(0.006, 0.010) * (t + uStT * 2.0)), r2 = texture2D(uWat, mat2(0.94, 0.34, -0.34, 0.94) * p * 0.072 + vec2(-0.009, 0.013) * (t + uStT * 2.0)); float dfar = smoothstep(25.0, 150.0, D);',
    '  vec2 rip = (r1.xy - 0.5) * 0.10 + (r2.xy - 0.5) * 0.075 * (1.0 - 0.85 * dfar);',
    '  #if TIER > 0', '  float nr = (1.0 - smoothstep(8.0, 40.0, D)); vec4 r3 = texture2D(uWat, mat2(0.80, -0.60, 0.60, 0.80) * p * 0.19 + vec2(0.012, 0.017) * t); rip += (r3.xy - 0.5) * 0.045 * nr;', '  #else', '  vec4 r3 = r2.yxwz; float nr = 0.0;', '  #endif',
    '  rip *= (1.0 + st * 1.6) * mix(1.0, 0.6, exp(-max(sd, 0.0) * 0.4)); { vec2 q = p - uRip.xy; float l = length(q), a = uRip.z; if (a < 3.0) rip += q / max(l, 0.05) * sin((l - a * 3.2) * 5.0) * exp(-abs(l - a * 3.0) * 1.1) * 0.22 * (1.0 - a / 3.0); }',
    '  vec2 sl = g + rip; vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y)); float nv = max(dot(N, V), 0.03); vec2 vh = normalize(V.xz + 1e-4);',
    '  float sh = shadow(vec3(p.x, max(vW.y, 0.1), p.y), vec3(0.0, 1.0, 0.0)); sh = smoothstep(0.25, 0.75, sh);',
    /* the paint: turquoise by the wall and round every hull, deep blue further out, in three wide steps that run into each other */
    '  float wn = (r1.b - 0.5) * 0.22; float dep = 1.0 - exp(-max(shore, 0.0) * 0.060); dep = clamp(dep + (r1.a - 0.4) * 0.10 * (1.0 - dep), 0.0, 1.0); dep = clamp(dep + (texture2D(uDet, p * 0.0062 + t * 0.0004).b - 0.5) * 0.62 * smoothstep(8.0, 30.0, shore), 0.0, 1.0); dep = mix(dep, 0.35 * dep, exp(-max(min(hd, pile), 0.0) * 0.34) * 0.9); dep = max(dep, 0.62 * st);',
    '  vec3 md = mix(uShal, uDeep, 0.56) * vec3(0.70, 1.12, 1.10); vec3 alb = dep < 0.5 ? mix(uShal, md, dep * 2.0) : mix(md, uDeep, dep * 2.0 - 1.0);',
    '  vec3 kc = mix(uKey, vec3(dot(uKey, vec3(0.3, 0.55, 0.15))), 0.55), sc = mix(uSky, vec3(dot(uSky, vec3(0.3, 0.55, 0.15))), 0.5); vec3 lit = kc * 0.52 * mix(0.66, 1.0, sh) + sc * 0.52; vec3 body = alb * lit;',
    /* painted wave shapes: a darker back, a lighter face, each with a clean edge */
    '  float fw = max(fwidth(r2.a) * 0.9, 0.05), tilt = dot(sl, vh) * 5.0; float back = smoothstep(0.02, 0.24 + fw + 0.35 * dfar, tilt), face = smoothstep(0.50 - fw, 0.50 + fw, mix(r2.a * 0.62 + r1.a * 0.38, r1.a, 0.75 * dfar) - tilt * 0.35); body *= 1.0 - mix(0.17, 0.06, dfar) * back; body += (uShal * lit * 0.15 + sc * 0.035) * face * mix(1.0, 0.45, dfar) * (1.0 - 0.5 * st);',
    '  body *= 1.0 + wn * 0.5; float crest = smoothstep(0.25, 1.15, wa.x); body += uShal * lit * crest * st * 0.35; body *= mix(1.0, 0.70, st * (1.0 - smoothstep(-0.55, 0.0, wa.x)));',
    /* a net of light on the bed, where it is shallow */
    '  #if TIER > 0', '  { float sw = exp(-max(shore, 0.0) * 0.16) * 0.9 + exp(-max(min(hd, pile), 0.0) * 0.5) * 0.35; sw *= smoothstep(0.08, 0.45, V.y) * (1.0 - smoothstep(30.0, 90.0, D)) * (1.0 - st) * mix(0.25, 1.0, sh); if (sw > 0.01) { vec2 q = p - V.xz / max(V.y, 0.3) * 1.2 + rip * 7.0; float n1 = texture2D(uWat, q * 0.085 + vec2(0.008, -0.005) * t).b, n2 = texture2D(uWat, mat2(0.8, 0.6, -0.6, 0.8) * q * 0.071 + vec2(-0.006, 0.009) * t).b, n = min(n1, n2) * 0.7 + n1 * 0.3; float w = max(fwidth(n), 0.04); body += (uShal * 0.55 + 0.10) * lit * smoothstep(0.52 - w, 0.60 + w, n) * sw * 0.75; } }', '  #endif',
    /* what it mirrors: soft, tall, and only as strong as the slant allows */
    '  float f1 = max(1.0 - nv, 0.0), f2 = f1 * f1; float F = 0.02 + 0.98 * f2 * f2 * f1; F = min(F, mix(0.52, 0.44, smoothstep(30.0, 300.0, D))) * mix(1.0, 0.7, st); vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.03 + 0.06 * smoothstep(40.0, 300.0, D); R = normalize(R); vec3 rf = vec3(0.0); if (uRefK < 0.995) rf = skyAt(R, 2.2 + smoothstep(20.0, 200.0, D), vec2(0.0));',
    '  #if TIER > 1', '  if (uRefK > 0.01) { float al = dot(rip, vh), ac = dot(rip, vec2(-vh.y, vh.x)); vec2 uv = vR.xy / vR.w; uv += vec2(ac * 0.22, al * 0.55) * (0.35 + 0.65 * smoothstep(0.0, 3.0, sd)); float sp = 0.006 + 0.020 * smoothstep(4.0, 60.0, D), bi = 1.5 + 0.8 * smoothstep(15.0, 120.0, D); vec3 m = texture2D(uRef, clamp(uv, 0.002, 0.998), bi).rgb * 0.4 + texture2D(uRef, clamp(uv + vec2(0.0, sp), 0.002, 0.998), bi).rgb * 0.3 + texture2D(uRef, clamp(uv - vec2(0.0, sp), 0.002, 0.998), bi).rgb * 0.3; m = unfilm(m); m *= min(1.0, mix(1.05, 3.0, uNight) / max(max(m.r, m.g), 0.01)); m += m * smoothstep(1.2, 2.6, m.r) * uNight * 2.0; rf = mix(rf, m, uRefK); }', '  #endif',
    '  #if TIER < 2',                                                                                                 // no mirror picture: dark shapes under hulls and the quay, lamps drawn out in streaks
    '  { float tn = R.y / max(length(R.xz), 0.01); vec2 rd = normalize(R.xz); float into = (1.0 - smoothstep(-0.5, 0.1, dot(hn, rd))); float hh = hd * tn; vec3 dk = md * lit * 0.62; rf = mix(rf, dk, into * (1.0 - smoothstep(2.0, 6.5, hh / hs)) * (1.0 - smoothstep(14.0, 36.0, hd)) * (1.0 - smoothstep(90.0, 240.0, D))); if (R.z < -0.02) { float wt = vW.z / -R.z; float hy = wt * R.y; rf = mix(rf, dk * 1.2, (1.0 - smoothstep(1.7, 2.6, hy)) * 0.8 * (1.0 - smoothstep(100.0, 260.0, D))); vec3 tw = mix(dk, uFog, 0.55); rf = mix(rf, tw, (1.0 - smoothstep(9.0, 17.0, (vW.z + 46.0) / -R.z * R.y)) * 0.6 * step(-214.0, p.x)); } }', '  #endif',
    '  vec3 lampS = vec3(0.0); if (uNight > 0.2 && R.z < -0.02) { vec3 Q = reflect(-V, normalize(vec3(-sl.x * 0.55, 1.0, -sl.y))); Q.y = abs(Q.y); float k = (vW.z + 11.7) / max(-Q.z, 0.02), hx = vW.x + Q.x * k, lx = mod(hx + 193.0, 26.0) - 13.0, ly = k * Q.y; float tn = Q.y / max(length(Q.xz), 0.01), hid = (1.0 - smoothstep(-0.4, 0.1, dot(hn, normalize(Q.xz)))) * (1.0 - smoothstep(5.0, 9.0, hd * tn / hs)) * step(hd, 39.0); lampS = vec3(1.0, 0.66, 0.34) * exp(-lx * lx * 0.45) * exp(-abs(ly - 11.8) * 0.26) * uNight * step(abs(hx), 214.0) * (1.0 - hid); }',
    '  vec3 c = mix(body, rf, F) + lampS * (0.05 + 1.5 * F) * smoothstep(0.3, 0.9, uNight);',
    /* the way of the sun: a soft glow with clean flakes of light in it. The points of light are drawn apart (H.glints) */
    '  { vec3 hv = normalize(uSunV + V); vec3 N2 = normalize(vec3(-sl.x * 0.8, 1.0, -sl.y * 0.8)); float nh = max(dot(N2, hv), 0.0), gl = pow(max(1.0 - max(dot(V, hv), 0.0), 0.0), 1.5), sp = pow(nh, 60.0), mk = r2.a * 0.60 + r3.a * 0.48, pk = smoothstep(1.02 - fw, 1.10 + fw, mk + sp * 0.40) * smoothstep(0.03, 0.2, sp); c += uDiscC * (sp * 0.08 + pk * 0.26 * mix(1.0, 0.8, dfar)) * min(gl * 1.7, 1.0) * uGlit * mix(0.35, 1.0, sh) * smoothstep(-0.02, 0.06, uSunV.y); }',
    /* foam, drawn: one thick line that hugs the edge, one that breathes in and out, and two that leave it, thin and break */
    '  float fm = 0.0, fwE = max(fwidth(sd) * 0.8, 0.012);', '  #if TIER < 2', '  vec2 fp = fwidth(p); float fl = log2(max(max(fp.x, fp.y), 1e-4) * 512.0); if (sd < 7.5) { float nb = textureLod(uDet, p * 0.021 + vec2(0.0, t * 0.002), fl - 5.57).b, na = textureLod(uDet, p * 0.083 + vec2(t * 0.003, 0.0), fl - 3.59).b;', '  #else', '  { float nb = texture2D(uDet, p * 0.021 + vec2(0.0, t * 0.002)).b, na = texture2D(uDet, p * 0.083 + vec2(t * 0.003, 0.0)).b;', '  #endif', '  float e = sd + (nb - 0.5) * 0.9 + (na - 0.5) * 0.40 + (r2.a - 0.4) * 0.12, ew = min(fwE, 0.6); float big = 1.0 + st * 0.7; float breath = 0.5 + 0.5 * sin(t * 0.75 + nb * 9.0 + p.x * 0.05);',
    '  fm = (1.0 - smoothstep(0.20 * big - ew, 0.20 * big + ew, e)) * (1.0 - smoothstep(0.30, 5.0 * 0.30, fwE)); fm = max(fm, line(e, 0.62 * big + 0.34 * breath, (0.035 + 0.14 * smoothstep(0.30, 0.75, na)) * big, ew));',
    '  for (int i = 0; i < 2; i++) { float a = fract(t * 0.085 + float(i) * 0.5 + nb * 0.35), th = 0.085 * sin(3.1416 * a) * smoothstep(0.34 + 0.20 * a, 0.62 + 0.20 * a, i == 0 ? na : 1.0 - na) * big; fm = max(fm, line(e, 0.9 + 2.6 * a * big, th, ew) * (1.0 - a * 0.35)); }',
    '  fm *= mix(0.92, 0.55, smoothstep(60.0, 200.0, D)) * smoothstep(-0.9, -0.2, sd); }',
    /* storm: white caps with clean edges, and threads torn off by the wind */
    '  if (st > 0.03) { float cw = 0.07 + fw * 0.7, cap = wa.x * 0.62 + (r2.a - 0.4) * 0.75 + (r1.a - 0.4) * 0.45; float kk = smoothstep(0.92 - cw, 0.92 + cw, cap) * (0.65 + 0.35 * (1.0 - smoothstep(0.55, 0.75, r3.b))); kk = max(kk, smoothstep(0.35, 0.9, swell(p, t).x + (r1.a - 0.4)) * 0.8 * step(94.0, p.y)); vec4 sw = texture2D(uWat, vec2(dot(p, vec2(0.82, 0.57)) * 0.013, dot(p, vec2(-0.57, 0.82)) * 0.034) + vec2(t * 0.012, 0.0)); kk = max(kk, smoothstep(0.70, 0.76 + fw, sw.a) * 0.30 * smoothstep(-0.3, 0.7, wa.x)); fm = max(fm, kk * st * mix(0.9, 0.55, smoothstep(60.0, 260.0, D))); }',
    '  float gwd = p.y - uGw.y, gwx = (p.x - uGw.x) / 60.0; gwx = exp(-gwx * gwx); if (uGw.w > 0.01) { vec4 k = texture2D(uWat, vec2(p.x * 0.016 + 0.3, p.y * 0.030 - t * 0.02)); float a = uGw.w * gwx * smoothstep(-30.0, 0.0, gwd); fm = max(fm, smoothstep(0.95 - a * 0.62, 1.03 - a * 0.62 + fw, k.a * 0.55 + k.b * 0.5) * smoothstep(0.02, 0.2, a) * 0.95); } c *= 1.0 - uGw.z * gwx * 0.42 * smoothstep(-52.0, -14.0, gwd);',
    '  #if TIER > 0', '  if (uRain > 0.01) { float rk = uRain * (1.0 - smoothstep(14.0, 46.0, D)), rw = max(D * 0.0022, 0.02); if (rk > 0.01) fm = max(fm, max(ring(p * 0.8, t * 1.3, 1.0, rw), ring(p * 1.3 + 0.5, t * 1.6, 9.0, rw * 1.6)) * 0.42 * rk); }', '  #endif',
    '  vec3 fo = vec3(0.93, 0.98, 1.0) * (uKey * mix(0.42, 1.0, sh) * 0.46 + uSky * 0.62) * mix(1.0, 0.86, st); fo = max(fo, fo * (0.90 + 0.14 * r2.a)); c = mix(c, fo, clamp(fm, 0.0, 0.96));',
    '  vec3 lp = lamps(vec3(p.x, 0.0, p.y), N); c += lp * (alb * 0.9 + fm * 0.25 + 0.012) * smoothstep(-1.0, 1.0, p.y); float bm = beamOn(vW); c += vec3(1.0, 0.93, 0.75) * bm * (alb * 0.9 + 0.05 + 0.12 * F + fm * 0.2);',
    /* air: paler and bluer far out, and still a clean line under the sky */
    '  c += uBolt * vec3(0.10, 0.14, 0.15) * F; vec3 dir = -V; float gg = exp(-max(vW.y, 0.0) * 0.012) * 0.75 + 0.25; float fx = D * uFogD * gg, f = 1.0 - exp(-fx * sqrt(sqrt(fx))); f = min(max(f, 0.80 * smoothstep(170.0, 1100.0, D)), 0.90); c = mix(c, fogAt(vec3(dir.x, 0.0, dir.z) / max(length(dir.xz), 0.01)), f);',
    '  gl_FragColor = vec4(film(c), 1.0 - 0.35 * coc(D)); }'].join('\n')
}); seaMat.extensions.derivatives = true;
var seaMesh = H.seaMesh = (function () { var nx = [44, 56, 80, 96][H.q.tier], ny = [36, 44, 64, 84][H.q.tier], g = new T.BufferGeometry(), P = [], I = [], x, y; for (y = 0; y <= ny; y++) for (x = 0; x <= nx; x++) P.push(x / nx * 2 - 1, y === 0 ? 0 : (y - 1) / (ny - 1) + 1e-5, 0); for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) { var a = y * (nx + 1) + x, b = a + 1, c = a + nx + 1, d = c + 1; I.push(a, b, c, b, d, c); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); var m = new T.Mesh(g, seaMat); m.material.side = T.DoubleSide; m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; })();

/* ---------- the mirror picture. Things that should show in the water sit on layer 2 ---------- */
var rtRef = null, mc = new T.PerspectiveCamera(), Sm = new T.Matrix4().makeScale(1, -1, 1), Fm = new T.Matrix4().makeScale(-1, 1, 1), Bm = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), pl = new T.Plane(), nM = new T.Matrix3(), v4 = new T.Vector4(), q4 = new T.Vector4(), _d = new T.Vector3(), tick = 0;
mc.matrixAutoUpdate = false; mc.matrixWorldAutoUpdate = false; mc.layers.set(2); H.noMirror = false;
H.mirrorTarget = function () {
  var as = H.camera.aspect, w = Math.round(Math.sqrt((H.q.tier > 2 ? 300000 : 190000) * as) / 8) * 8, h = Math.round(w / as);
  if (!rtRef || rtRef.width !== w || rtRef.height !== h) { if (rtRef) rtRef.dispose(); rtRef = new T.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); }
  return rtRef;
};
H.reflectPass = function (R) {
  var cam = H.camera, q = H.q; H.seaBake(R);
  var tp = q.tier < 2 ? 1 : q.taps; if (seaMat.defines.TIER !== q.tier || seaMat.defines.TAPS !== tp) { seaMat.defines.TIER = q.tier; seaMat.defines.TAPS = tp; seaMat.needsUpdate = true; }
  cam.updateMatrixWorld(); cam.getWorldDirection(_d); var hgt = Math.max(1, cam.position.y); seaU.uFan.value.set(cam.position.x, cam.position.z, Math.atan2(_d.z, _d.x), Math.max(0.8, hgt * 0.35)); sky.position.copy(cam.position);
  var on = q.refl && !H.noMirror ? 1 - smooth(0.35, 0.7, U.uStorm.value) : 0; seaU.uRefK.value = on; if (on < 0.01 || cam.position.y < 0.3) { seaU.uRefK.value = 0; return; }
  if (q.tier === 2 && rtRef && !H.mirrorNow && (tick++ & 1)) return; H.mirrorNow = false;                                                                   // every second frame on the phone: uRefM remembers where it was taken from
  H.mirrorTarget();
  mc.matrixWorldInverse.copy(cam.matrixWorldInverse).multiply(Sm).premultiply(Fm); mc.matrixWorld.copy(mc.matrixWorldInverse).invert(); mc.projectionMatrix.copy(cam.projectionMatrix); var e = mc.projectionMatrix.elements; e[8] = -e[8]; mc.near = cam.near; mc.far = cam.far;
  seaU.uRefM.value.copy(Bm).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
  /* cut everything below the waterline: the near plane is laid along the water */
  pl.set(_d.set(0, 1, 0), 0.02).applyMatrix4(mc.matrixWorldInverse, nM.getNormalMatrix(mc.matrixWorldInverse)); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);
  q4.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(q4)); e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1 - 0.003; e[14] = v4.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
  var old = R.getRenderTarget(), z = U.uFocus.value.y; U.uFocus.value.y = 0; seaU.uRef.value = null; R.setRenderTarget(rtRef); R.clear(); R.render(scene, mc); R.setRenderTarget(old); U.uFocus.value.y = z; seaU.uRef.value = rtRef.texture;
};

/* ---------- the great wave ----------
   Its section is drawn by heading: how steep the skin is at each point along its length. Joined up, that rolls into a true barrel. A table holds 40 steps from swell to barrel to broken bore */
var NU = 192, NS = 48, HALF = T.DataUtils.toHalfFloat;
var KS = [[[0, 0], [0.24, 20], [0.48, 0], [0.74, -21], [1, 0]],
  [[0, 0], [0.14, 32], [0.33, 40], [0.45, 8], [0.56, -48], [0.70, -74], [0.84, -34], [1, 0]],
  [[0, 0], [0.11, 34], [0.29, 45], [0.39, 14], [0.47, -30], [0.53, -66], [0.575, -84], [0.590, -170], [0.605, -254], [0.645, -238], [0.70, -196], [0.77, -120], [0.86, -48], [1, 0]],
  [[0, 0], [0.11, 33], [0.27, 42], [0.36, 12], [0.44, -36], [0.50, -72], [0.590, -92], [0.602, -180], [0.614, -268], [0.68, -250], [0.735, -190], [0.80, -112], [0.88, -44], [1, 0]]];
function head(K, u) { for (var i = 0; i < K.length - 2 && u > K[i + 1][0]; i++); var a = K[i], b = K[i + 1], f = sat((u - a[0]) / (b[0] - a[0])); f = f * f * (3 - 2 * f); return lerp(a[1], b[1], f); }
var prof = (function () {
  var d = new Uint16Array(NU * NS * 4), s, u, X = new Float32Array(NU), Y = new Float32Array(NU);
  for (s = 0; s < NS; s++) { var st = s / (NS - 1) * 3, a = Math.min(2, Math.floor(st)), f = st - a, x = 0, y = 0, n = 1536, top = 0; for (var q = 0; q < n; q++) { var uu = q / n, hd = lerp(head(KS[a], uu), head(KS[a + 1], uu), f) * PI / 180; if (q % (n / NU) === 0) { X[q * NU / n] = x; Y[q * NU / n] = y; } x += Math.cos(hd) / n; y += Math.sin(hd) / n; }
    for (u = 0; u < NU; u++) { Y[u] -= y * u / NU; top = Math.max(top, Y[u]); }
    for (u = 0; u < NU; u++) { var o = (s * NU + u) * 4, k = Math.min(38 / top, 172); d[o] = HALF((X[u] - 0.55) * k); d[o + 1] = HALF(Y[u] * k); d[o + 2] = HALF(Y[u] / top); d[o + 3] = HALF(1); } }
  var t = new T.DataTexture(d, NU, NS, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; H.waveTable = d; return t;
})();
var gwU = { uRise: { value: 0 }, uCurl: { value: 0 }, uFall: { value: 0 }, uAt: { value: new T.Vector3(44, 0, 62) }, uProf: { value: prof }, uWat: { value: null }, uCot: { value: null }, uDeep: seaU.uDeep, uShal: seaU.uShal, uGlow: skyU.uGlow, uSunV: skyU.uSunV }; for (k in U) gwU[k] = U[k];
/* where the skin of the wave is: x along the crest (-0.5..0.5 of 190 units), u round the section */
var GW = [
  'uniform float uTime, uRise, uCurl, uFall; uniform vec3 uAt; uniform highp sampler2D uProf; float gwEnv(float x){ float e = exp(-(x - 0.01) * (x - 0.01) * 18.49) * 0.74 + exp(-(x + 0.02) * (x + 0.02) * 4.84) * 0.33; return e * (1.0 - smoothstep(0.34, 0.5, abs(x))) * (1.0 + 0.045 * sin(x * 31.0 + 0.6) + 0.02 * sin(x * 77.0)); }',
  'float gwStage(float x){ float n = sin(x * 17.0 + 1.0) * 0.16 + sin(x * 41.0 + 2.0) * 0.07; return clamp(0.05 + uRise * 0.60 + uCurl * 1.75 * (0.7 + 0.3 * uRise) + smoothstep(0.0, 0.4, uFall) * 0.9 - pow(abs(x - 0.01) * 2.0, 1.5) * 2.3 + n * uCurl, 0.0, 3.0) / 3.0; }',
  'vec3 gwAt(float x, float u){ float e = gwEnv(x), s = gwStage(x); vec4 p = texture2D(uProf, vec2((u * 191.0 + 0.5) / 192.0, (s * 47.0 + 0.5) / 48.0)); float sq = 1.0 - smoothstep(0.16, 0.92, uFall), hs = mix(0.55, 1.0, e); float y = p.y * e * uRise * sq; float z = -p.x * hs * (0.7 + 0.3 * uRise) * (1.0 + 0.25 * uFall) - 20.0; z = z > 20.0 ? 20.0 + (z - 20.0) * 0.28 : z;',
  '  float lipn = smoothstep(0.42, 0.57, u) * (1.0 - smoothstep(0.61, 0.70, u)) * e * uRise * sq; y += (sin(x * 96.0 + uTime * 0.9) * 0.5 + sin(x * 211.0 - uTime * 1.3) * 0.25) * lipn; z += (sin(x * 23.0 + uTime * 0.5) * 1.6 + sin(x * 9.0 + 2.0) * 4.0) * e + sin(x * 64.0) * 0.8 * lipn; return vec3(uAt.x + x * 190.0, uAt.y + y - 1.4 - 6.0 * smoothstep(0.45, 1.0, uFall) - 2.6 * (1.0 - smoothstep(0.0, 0.12, e * uRise)), uAt.z + z); }'
].join('\n') + '\n';
var great = H.great = new T.Mesh(new T.PlaneGeometry(1, 1, [64, 80, 108, 128][H.q.tier], [44, 56, 74, 88][H.q.tier]), new T.ShaderMaterial({
  uniforms: gwU, side: T.DoubleSide, defines: { TAPS: 1 },
  vertexShader: GW + [
    'varying vec2 vQ; varying vec3 vW; varying vec3 vN; varying vec3 vP;',
    'void main(){ float x = position.x, s = position.y + 0.5; float u = s < 0.16 ? s * 2.125 : s < 0.84 ? 0.34 + (s - 0.16) * 0.794118 : 0.88 + (s - 0.84) * 0.75; vQ = vec2(x, u); vec3 w = gwAt(x, u); float du = 0.006, dx = 0.006; vec3 a = gwAt(x, min(u + du, 1.0)) - gwAt(x, max(u - du, 0.0)), b = gwAt(x + dx, u) - gwAt(x - dx, u); vN = normalize(cross(b, a)); if (dot(a, a) < 1e-8) vN = vec3(0.0, 1.0, 0.0);',
    '  float e = gwEnv(x); vP = vec3(e, gwStage(x) * 3.0, w.y); vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }'].join('\n'),
  fragmentShader: H.LIGHT + [
    'uniform vec3 uDeep, uShal, uGlow, uSunV; uniform float uRise, uCurl, uFall; uniform sampler2D uWat, uCot; varying vec2 vQ; varying vec3 vW; varying vec3 vN; varying vec3 vP;',
    'float h1(float n){ return fract(sin(n * 91.345 + 3.1) * 4745.5453); }',
    /* a row of round lobes of unequal width: 0 in the notch, 1 on the crown */
    'float lobes(float x, float n){ x += 0.30 * sin(x * 1.7 + n) + 0.16 * sin(x * 4.1 + n * 2.0); float f = fract(x) * 2.0 - 1.0; return sqrt(max(1.0 - f * f, 0.0)) * (0.55 + 0.45 * h1(floor(x) + n)); }',
    /* a row of brush strokes that run along v. k: 0 where a stroke has not begun, 1 at its full width */
    'float strokes(float x, float v, float n, float k0, float dir){ float i = floor(x), f = fract(x) - 0.5, h = h1(i + n), h2 = h1(i * 1.7 + n + 5.0); float at = clamp((v - h * 0.55) / 0.45, 0.0, 1.0); float hw = (0.035 + 0.17 * h2 * h2) * pow(at, 1.3) * k0; float c = (h2 - 0.5) * 0.24 + 0.13 * sin(v * 5.0 + h * 6.28 + dir); float w = max(fwidth(x) * 0.8, 0.015); return (1.0 - smoothstep(hw - w, hw + w, abs(f - c))) * step(0.001, hw) * clamp(hw / w, 0.0, 1.0); }',
    'void main(){ float u = vQ.y, x = vQ.x * 190.0, e = vP.x, st = vP.y; vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (!gl_FrontFacing) N = -N; float t = uTime, roll = smoothstep(1.0, 1.7, st), fall = smoothstep(0.12, 0.85, uFall);',
    '  float n1 = texture2D(uDet, vec2(x * 0.0062, u * 0.35 + t * 0.004)).b - 0.5, n2 = texture2D(uDet, vec2(x * 0.021 + 0.4, u * 1.2 - t * 0.010)).b - 0.5; float L1 = lobes(x * 0.115 + t * 0.012, 3.0), L2 = lobes(x * 0.29 - t * 0.02, 11.0), L3 = lobes(x * 0.62 + t * 0.03, 17.0);',
    /* the falling edge: round lobes with notches between them */
    '  float tip = abs(u - 0.597), torn = roll * (0.0015 + 0.009 * (1.0 - L1) * (0.5 + 0.5 * L2) + 0.006 * (1.0 - L2)); if (tip < torn) discard;',
    '  float out1 = step(u, 0.597), hgt = clamp(vP.z / 35.0, 0.0, 1.15), w = max(fwidth(u), 0.0015), under = smoothstep(0.600, 0.625, u) * (1.0 - smoothstep(0.70, 0.80, u)) * roll;',
    /* the paint in clean steps: deep at the foot, teal on the wall, a clear band where the sun gets through under the lip */
    '  float lv = hgt + n1 * 0.34 + n2 * 0.10, hw = fwidth(lv) + 0.012; vec3 dk = uDeep * 0.82, tl = mix(uDeep, uShal, 0.42) * vec3(0.72, 1.12, 1.10), cl = mix(uShal, vec3(0.55, 0.95, 0.86), 0.22) * 1.12; vec3 alb = mix(dk, mix(dk, tl, 0.62), smoothstep(0.16 - hw, 0.20 + hw, lv)); alb = mix(alb, tl, smoothstep(0.36 - hw, 0.42 + hw, lv));',
    '  float lipk = smoothstep(0.40, 0.56, u + n1 * 0.05) * out1; float thin = max(smoothstep(0.62 - hw, 0.70 + hw, lv) * (1.0 - under * 0.75) * 0.75, lipk * smoothstep(0.475 - w, 0.485 + w, u + n1 * 0.05 + n2 * 0.02) * roll); alb = mix(alb, mix(tl, cl, 0.65), thin); float thin2 = lipk * roll * smoothstep(0.515 - w, 0.522 + w, u + n1 * 0.05 + n2 * 0.02); alb = mix(alb, cl, thin2);',
    '  float nl = dot(N, uSun), b = smoothstep(-0.10, 0.25, nl); vec3 lit = uKey * 0.78 * mix(0.40, 1.0, b) + uSky * 0.62; lit *= (1.0 - 0.42 * under) * mix(0.78, 1.0, smoothstep(0.0, 0.3, hgt)); vec3 c = alb * lit; float back = max(dot(-V, normalize(vec3(uSunV.x, 0.30, uSunV.z))), 0.0); c += cl * (uGlow * 0.55 + uKey * 0.10) * max(thin * 0.6, thin2) * (0.35 + 0.65 * back * back) * (1.0 - fall);',
    /* ribbons of foam. On the lip they run down into the white edge, on the wall they climb out of the foot */
    '  float bx = x + 3.2 * sin(u * 7.0 + x * 0.035) + n1 * 7.0; float vo = clamp((u - 0.36) / 0.20, 0.0, 1.0), vi = clamp((u - 0.70) / 0.24, 0.0, 1.0); float r = 0.0;',
    '  if (out1 > 0.5) { r = max(strokes(bx * 0.125, vo, 3.0, 1.15, -t * 0.5), strokes(bx * 0.31 + 0.3, vo, 19.0, 0.72, -t * 0.7)) * smoothstep(0.7, 1.5, st); } else r = max(strokes((bx + 10.0 * vi) * 0.105, vi, 41.0, 1.0, t * 0.4), strokes((bx + 14.0 * vi) * 0.27, vi, 57.0, 0.70, t * 0.6)) * smoothstep(0.5, 1.2, st) * 0.92;',
    '  r *= smoothstep(0.12, 0.35, e);',
    /* the white: a thick lip with a round upper edge, a cap on the crest, a heap at the foot, and all of it when it breaks */
    '  float top = mix(0.612, 0.584, smoothstep(0.9, 1.7, st)) - 0.026 * L1 * roll - 0.011 * L2 * roll - 0.004 * L3; top -= fall * (0.10 + 0.10 * L1 + 0.05 * L2); float wl = smoothstep(top - w, top + w, u) * out1 * smoothstep(0.10, 0.30, e); wl = max(wl, (1.0 - smoothstep(0.606 + 0.006 * L2 - w, 0.606 + 0.006 * L2 + w, u)) * (1.0 - out1) * roll);',
    '  float capk = smoothstep(0.35, 1.0, st) * (1.0 - smoothstep(1.2, 1.7, st)), cu = 0.44 - 0.03 * L1 - 0.012 * L2, cap = smoothstep(cu - w, cu + w, u) * (1.0 - smoothstep(0.50 + 0.02 * L3 - w, 0.50 + 0.02 * L3 + w, u)) * step(0.2, capk) * step(0.30, e); float ft = 0.945 - (0.050 * L1 + 0.022 * L2) * smoothstep(0.2, 0.7, e) - 0.30 * fall; float foot = smoothstep(ft - w, ft + w, u) * smoothstep(0.08, 0.2, e);',
    '  float wt = max(max(wl, cap), foot), fm = max(wt, r * (1.0 - 0.4 * under)); fm = max(fm, step(0.597, u) * smoothstep(0.80, 0.86, texture2D(uWat, vec2(bx * 0.02, u * 2.0)).a + fall * 0.9)) * step(0.0, uFall);',
    /* two tones on the white: lit crowns, blue-grey laps */
    '  float lap = smoothstep(-w, w, u - (0.590 - 0.008 * L2 - 0.005 * L3)) * out1 * (1.0 - fall) + (1.0 - out1) * step(u, 0.62), dap = smoothstep(0.50, 0.58, lobes(x * 0.19 + u * 9.0, 23.0) * lobes(u * 26.0 + n2 * 2.0, 5.0)); lap = max(lap, dap * 0.55 * wt * (0.3 + 0.7 * fall)); lap = max(lap, foot * smoothstep(-w, w, ft + 0.018 + 0.012 * L3 - u) * 0.0); lap = max(lap, (1.0 - wt) * (0.30 + 0.5 * step(0.597, u))); lap = max(lap, foot * 0.35);',
    '  vec3 wh = vec3(1.0, 1.0, 0.98) * (uKey * 1.05 + uSky * 0.70), sd = vec3(0.66, 0.86, 0.96) * (uKey * 0.62 + uSky * 0.70); vec3 fo = mix(wh, sd, clamp(lap, 0.0, 1.0)) * (1.0 - 0.30 * under); c = mix(c, fo, clamp(fm, 0.0, 1.0));',
    '  c += vec3(1.0, 0.93, 0.75) * beamOn(vW) * (alb * 0.8 + fm * 0.16 + 0.01); c += uFlash * vec3(0.16, 0.24, 0.23) * thin; gl_FragColor = finish(c, vW, 0.75); }'].join('\n')
}));
great.material.extensions.derivatives = true; great.frustumCulled = false; great.visible = false; great.renderOrder = 1; scene.add(great);
/* rise 0..1, curl 0..1, fall 0..1, z of the crest. At fall 1 every point lies more than 3 below the water, and only then is it put away */
H.setGreat = function (rise, curl, fall, z) { gwU.uRise.value = rise; gwU.uCurl.value = curl; gwU.uFall.value = fall; gwU.uAt.value.z = z; great.visible = rise > 0.002 && fall < 0.999; var e = great.visible ? rise * (1 - smooth(0.6, 1, fall)) : 0; seaU.uGw.value.set(gwU.uAt.value.x, z - 15 - fall * 10, smooth(0.05, 0.6, e), smooth(0.1, 0.8, e) * 0.55 + (great.visible ? H.win(0.05, 0.35, 0.8, 1, fall) * 0.5 : 0)); };
/* the same skin on the processor, for cotton and drops on the crest */
var _tab = H.waveTable, fromHalf = T.DataUtils.fromHalfFloat;
function gwEnv(x) { return (Math.exp(-Math.pow((x - 0.01) * 4.3, 2)) * 0.74 + Math.exp(-Math.pow((x + 0.02) * 2.2, 2)) * 0.33) * smooth(0.5, 0.34, Math.abs(x)) * (1 + 0.045 * Math.sin(x * 31 + 0.6) + 0.02 * Math.sin(x * 77)); }
function gwStage(x) { var r = gwU.uRise.value, c = gwU.uCurl.value; return Math.min(3, Math.max(0, 0.05 + r * 0.60 + c * 1.75 * (0.7 + 0.3 * r) + smooth(0, 0.4, gwU.uFall.value) * 0.9 - Math.pow(Math.abs(x - 0.01) * 2, 1.5) * 2.3 + (Math.sin(x * 17 + 1) * 0.16 + Math.sin(x * 41 + 2) * 0.07) * c)) / 3; }
H.greatAt = function (x, u, out) { var e = gwEnv(x), s = Math.round(gwStage(x) * (NS - 1)), o = (s * NU + Math.round(u * (NU - 1))) * 4, px = fromHalf(_tab[o]), py = fromHalf(_tab[o + 1]), r = gwU.uRise.value, f = gwU.uFall.value, sq = 1 - smooth(0.16, 0.92, f), at = gwU.uAt.value, t = U.uTime.value; var zz = -px * lerp(0.55, 1, e) * (0.7 + 0.3 * r) * (1 + 0.25 * f) - 20; if (zz > 20) zz = 20 + (zz - 20) * 0.28; return out.set(at.x + x * 190, at.y + py * e * r * sq - 1.4 - 6 * smooth(0.45, 1, f), at.z + zz + (Math.sin(x * 23 + t * 0.5) * 1.6 + Math.sin(x * 9 + 2) * 4) * e); };

/* ---------- cotton: soft tufts of spray, steam and spindrift. Lit like little balls, blended, never sorted ---------- */
var NC = 360, cotGeo = new T.InstancedBufferGeometry(), cA = new T.InstancedBufferAttribute(new Float32Array(NC * 4), 4), cB = new T.InstancedBufferAttribute(new Float32Array(NC * 4), 4), cn = 0;
cotGeo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); cotGeo.setIndex([0, 1, 2, 0, 2, 3]); cA.setUsage(T.DynamicDrawUsage); cB.setUsage(T.DynamicDrawUsage); cotGeo.setAttribute('aA', cA); cotGeo.setAttribute('aB', cB);
var cotU2 = { uCot: cotU }; for (k in U) cotU2[k] = U[k];
var MIX = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };   // leaves the focus value of what lies behind
function mixed(o) { for (var q in MIX) o[q] = MIX[q]; return new T.ShaderMaterial(o); }
var cotton = new T.Mesh(cotGeo, mixed({ uniforms: cotU2, defines: { TAPS: 1 },
  vertexShader: 'attribute vec4 aA, aB; varying vec2 vU, vP; varying vec3 vW; varying vec4 vB; void main(){ vP = position.xy; float c = cos(aB.y), s = sin(aB.y); vB = aB; float cell = floor(fract(aB.z) * 4.0); vU = (position.xy * 0.485 + 0.5 + vec2(mod(cell, 2.0), floor(cell * 0.5))) * 0.5; vec4 v = viewMatrix * vec4(aA.xyz, 1.0); vec2 o = vec2(position.x * aB.w, position.y); o = vec2(o.x * c - o.y * s, o.x * s + o.y * c) * aA.w; v.xy += o; vec4 w = vec4(aA.xyz + vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * o.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * o.y, 1.0); vW = w.xyz; gl_Position = projectionMatrix * v; }',
  /* it does not turn to fog: as it thins, the outline draws in and the piece gets smaller. Two flat tones, light on the crowns and blue in the laps */
  fragmentShader: H.LIGHT + ['uniform sampler2D uCot; varying vec2 vU, vP; varying vec3 vW; varying vec4 vB; void main(){ vec4 q = texture2D(uCot, vU); float so = clamp(vB.x, 0.0, 1.0), w = clamp(fwidth(q.a) * 0.9, 0.006, 0.12), th = 0.5 + (vB.z > 0.5 ? 0.13 : 0.48) * pow(1.0 - so, 1.5); float a = smoothstep(th - w, th + w, q.a + (texture2D(uDet, vP * 0.12 + vB.z * 3.1).b - 0.5) * 0.55 * (1.0 - so)) * min(so * 6.0, 1.0); if (a < 0.01) discard; vec2 n = q.rg * 2.0 - 1.0; float c = cos(vB.y), s = sin(vB.y); n.x *= sign(vB.w); n = vec2(n.x * c - n.y * s, n.x * s + n.y * c); vec3 N = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * n.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * n.y + vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) * sqrt(max(1.0 - dot(n, n), 0.06)));',
    '  float nl = dot(N, normalize(uSun + vec3(0.0, 0.9, 0.0))), b = smoothstep(0.02, 0.30, nl + (q.b - 0.4) * 0.25); float bo = 1.0 + 0.6 * uStorm; vec3 lt = vec3(0.96, 0.99, 1.0) * (uKey * 0.54 * bo + uSky * 0.62), dk = vec3(0.80, 0.90, 1.0) * (uKey * 0.30 * bo + uSky * 0.66); vec3 col = mix(dk, lt, b) + lamps(vW, N) * 0.5; col = haze(col + uFlash * 0.2, vW, 0.9); gl_FragColor = vec4(film(col), a * 0.96 * smoothstep(0.5, 2.0, length(cameraPosition - vW))); }'].join('\n') }));
cotton.material.extensions.derivatives = true;
cotton.frustumCulled = false; cotton.renderOrder = 6; scene.add(cotton);
/* one tuft: place, radius, how solid (0..1), a number that picks its shape and turn, how wide */
H.tuft = function (x, y, z, r, solid, seed, wide, rot) { if (cn >= NC || solid < 0.02 || r < 0.004) return; var j = cn * 4; cA.array[j] = x; cA.array[j + 1] = y; cA.array[j + 2] = z; cA.array[j + 3] = r; cB.array[j] = solid; cB.array[j + 1] = rot === undefined ? (hash(seed + 0.7) - 0.5) * 2.4 : rot; cB.array[j + 2] = hash(seed) * 0.499; cB.array[j + 3] = wide || 1; cn++; };
/* ---------- what a small boat does to the water: a dark contact shade, a thin broken rim of foam, two arms of wake and the wash behind. One flat patch each that rides the swell, all in one draw ---------- */
var NW = 48, wakeG = new T.InstancedBufferGeometry(), wA = new T.InstancedBufferAttribute(new Float32Array(NW * 4), 4), wB = new T.InstancedBufferAttribute(new Float32Array(NW * 4), 4), wn = 0;
(function () { var P = [], I = [], nx = 7, nz = 4, i, j; for (i = 0; i <= nx; i++) for (j = 0; j <= nz; j++) P.push(i / nx, 0, j / nz * 2 - 1); for (i = 0; i < nx; i++) for (j = 0; j < nz; j++) { var a = i * (nz + 1) + j; I.push(a, a + 1, a + nz + 1, a + 1, a + nz + 2, a + nz + 1); } wakeG.setAttribute('position', new T.Float32BufferAttribute(P, 3)); wakeG.setIndex(I); wA.setUsage(T.DynamicDrawUsage); wB.setUsage(T.DynamicDrawUsage); wakeG.setAttribute('aA', wA); wakeG.setAttribute('aB', wB); })();
var wakU = { uWat: seaU.uWat, uDeep: seaU.uDeep, uShal: seaU.uShal, uAmp: seaU.uAmp, uSwell: seaU.uSwell }; for (k in U) wakU[k] = U[k];
var wakeM = new T.Mesh(wakeG, mixed({ uniforms: wakU, defines: { TAPS: 1 }, side: T.DoubleSide,
  /* aA: x, z, heading, strength. aB: half length, half beam, speed (below 0: no rim of its own), a number */
  vertexShader: 'attribute vec4 aA, aB; uniform float uTime, uAmp, uSwell; varying vec2 vL; varying vec3 vW; varying vec4 vB; varying float vF;\n' + WAVE + 'void main(){ float sp = abs(aB.z), back = aB.x + 1.0 + sp * 2.6, fr = aB.x + 1.3; vL = vec2(mix(fr, -back, position.x), position.z * (aB.y + 1.3 + sp * 0.75)); vB = aB; vF = aA.w; float c = cos(aA.z), s = sin(aA.z); vec2 p = aA.xy + vec2(vL.x * c + vL.y * s, -vL.x * s + vL.y * c); float h = waves(p, uTime).x * shelter(p.y) * uAmp + swell(p, uTime).x * uSwell; vW = vec3(p.x, h + 0.03, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); vec3 e = cameraPosition - vW; vec4 q = projectionMatrix * viewMatrix * vec4(vW + e / length(e) * 0.6, 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }',      // drawn where it lies, but tested a little nearer, or the coarse mesh of the sea would bite pieces out of it
  fragmentShader: H.LIGHT + ['uniform sampler2D uWat; uniform vec3 uDeep, uShal; varying vec2 vL; varying vec3 vW; varying vec4 vB; varying float vF;',
    'void main(){ float hl = vB.x, sp = abs(vB.z), x = vL.x, y = abs(vL.y), D = length(cameraPosition - vW); float bow = clamp(x / hl, 0.0, 1.0), aft = clamp(-x / hl, 0.0, 1.0), w = vB.y * (1.0 - bow * bow * 0.95) * (1.0 - aft * aft * 0.30); vec2 q = vec2(abs(x) - hl, (y - w) * (1.0 - 0.35 * bow)); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);',
    '  vec2 p = vW.xz; vec4 r1 = texture2D(uDet, p * 0.055 + vec2(0.0, 0.006) * uTime), r2 = texture2D(uWat, p * 0.10 + vec2(0.01, 0.012) * uTime); float n = r1.b - 0.5, px = max(fwidth(y), 0.008); float k = clamp(sp / 2.6, 0.0, 1.25), rim = step(0.0, vB.z);',
    /* a line round the hull, swelling and thinning */
    '  float hw = (0.07 + 0.13 * k) * (0.75 + 1.2 * n + 0.5 * bow) , l1 = (1.0 - smoothstep(hw - px, hw + px, d)) * rim; float l0 = (1.0 - smoothstep(0.025, 0.025 + px * 1.5, abs(d - 0.36 - 0.10 * sin(uTime * 0.9 + vB.w * 3.0 + x) - n * 0.3) - 0.02 * smoothstep(-0.05, 0.12, n))) * rim * 0.8 * smoothstep(-0.12, 0.02, n);',
    /* two arms: blades that open from the bow, scalloped on the outer side, with a second fainter one inside */
    '  float back = max(hl * 0.9 - x, 0.0), reach = 1.0 + sp * 2.6 + hl * 1.9, age = clamp(back / reach, 0.0, 1.0), arm = back * 0.30 + 0.10 + n * 0.25 * min(back, 1.0); float th = (0.05 + 0.32 * k * age * (1.0 - age) * 3.0) * (0.75 + 0.55 * sin(back * 3.2 - uTime * 2.0 * k + n * 6.0) * 0.6) * (1.0 - age * age) * smoothstep(0.0, 0.35, back); float v1 = (1.0 - smoothstep(th - px, th + px, abs(y - arm))) * clamp(th / px, 0.0, 1.0); float t2 = th * 0.42 * smoothstep(0.42, 0.52, r2.a + 0.1), v2 = (1.0 - smoothstep(t2 - px, t2 + px, abs(y - arm * 0.62 - 0.10))) * clamp(t2 / px, 0.0, 1.0) * 0.8; float v = max(v1, v2) * step(0.02, k);',
    /* the wash behind: leaf-shaped patches that shrink */
    '  float stern = max(-hl - x, 0.0), ws = 1.0 - pow(abs(y) / (vB.y * (0.75 + stern * 0.12)), 2.0) - stern / max(reach - hl * 1.9, 0.5) * 0.9 + (r2.a - 0.35) * 0.9 + n; float wash = smoothstep(0.42 - px, 0.50 + px, ws) * smoothstep(-0.05, 0.15, -hl - x) * min(k * 1.5, 1.0);',
    '  float fm = max(max(l1, l0), max(v, wash)); float sh = 0.42 * exp(-max(d, 0.0) * 1.3) * rim; float hole = smoothstep(-0.22, 0.0, d), ed = 1.0 - smoothstep((reach - hl * 0.9) * 0.6, reach - hl * 0.9, -x); float vis = vF * hole * (1.0 - smoothstep(130.0, 300.0, D)); fm *= vis * mix(1.0, ed, step(0.0, -x)) * 0.94; sh *= vis;',
    '  float a = 1.0 - (1.0 - fm) * (1.0 - sh); if (a < 0.012) discard; vec3 dk = mix(uDeep, uShal, 0.35) * (uKey * 0.30 + uSky * 0.45) * 0.62; vec3 fo = vec3(0.93, 0.98, 1.0) * (uKey * 0.46 + uSky * 0.62) * mix(1.0, 0.86, uStorm); vec3 c = (dk * sh * (1.0 - fm) + fo * fm) / a; c = haze(c, vW, 1.0); gl_FragColor = vec4(film(c), a); }'].join('\n') }));
wakeM.material.extensions.derivatives = true; wakeM.frustumCulled = false; wakeM.renderOrder = 4; wakeM.visible = false; scene.add(wakeM);
/* place, heading, half length and half beam at the waterline, speed, strength */
H.wake = function (x, z, yaw, hl, hw, speed, k, seed) { if (wn >= NW) return; var j = wn++ * 4; wA.array[j] = x; wA.array[j + 1] = z; wA.array[j + 2] = yaw; wA.array[j + 3] = k; wB.array[j] = hl; wB.array[j + 1] = hw; wB.array[j + 2] = speed; wB.array[j + 3] = seed || 0; };
/* a fan of thrown water standing on (x,y,z): half width, height */
H.fan = function (x, y, z, w, h, solid, seed, lean) { if (cn >= NC || solid < 0.02) return; var j = cn * 4; h *= 0.5; cA.array[j] = x + Math.sin(lean || 0) * h; cA.array[j + 1] = y + h; cA.array[j + 2] = z; cA.array[j + 3] = h; cB.array[j] = solid; cB.array[j + 1] = -(lean || 0); cB.array[j + 2] = 0.5 + hash(seed) * 0.499; cB.array[j + 3] = w / h * (hash(seed + 3) > 0.5 ? 1 : -1); cn++; };
H.puff = function (x, y, z, s, solid) { H.tuft(x, y, z, s * 1.6, solid === undefined ? 0.55 : solid, Math.floor(x * 3 + z * 5), 1); };

/* ---------- jets: sheets and beads of water that fly on true arcs. One shape, bent along each arc by its age ---------- */
function jetGeo(nj, sides, segs, nb, ball) {      // threads of water, then beads
  var P = [], E = [], I = [], a, b, j, base; for (j = 0; j < nj; j++) { base = P.length / 3; for (a = 0; a <= segs; a++) for (b = 0; b < sides; b++) { var an = b / sides * 2 * PI; P.push(Math.cos(an), a / segs, Math.sin(an)); E.push((j + 0.5) / nj, 0); } for (a = 0; a < segs; a++) for (b = 0; b < sides; b++) { var q = base + a * sides + b, r = base + a * sides + (b + 1) % sides; I.push(q, q + sides, r, r, q + sides, r + sides); } }
  var bg = new T.IcosahedronGeometry(1, ball), BP = bg.attributes.position.array, map = {}; for (j = 0; j < nb; j++) { base = P.length / 3; map = {}; for (a = 0; a < BP.length; a += 3) { var key = BP[a].toFixed(3) + BP[a + 1].toFixed(3) + BP[a + 2].toFixed(3); if (map[key] === undefined) { map[key] = P.length / 3; P.push(BP[a], BP[a + 1], BP[a + 2]); E.push((j + 0.5) / nb, 1); } I.push(map[key]); } }
  var g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aE', new T.Float32BufferAttribute(E, 2)); g.setIndex(I); return g;
}
var jetU = { uDeep: seaU.uDeep, uShal: seaU.uShal }; for (k in U) jetU[k] = U[k];
var jetMat = new T.ShaderMaterial({ uniforms: jetU, defines: { TAPS: 1 },
  vertexShader: [
    'attribute vec4 aA, aB; attribute vec2 aE; varying vec3 vW, vN; varying float vT; varying float vK; float h(float n){ return fract(sin(n * 91.345 + aB.y * 7.13) * 4745.5453); }',
    'void main(){ float i = aE.x * 37.0 + aE.y * 61.0, a = aB.x, s = aA.w, spread = aB.z; float th = (aE.x + h(i) * 0.09) * 6.2832 * (aE.y > 0.5 ? 3.0 : 1.0); float el = aE.y > 0.5 ? 0.55 + 0.45 * h(i + 1.0) : 0.62 + 0.38 * h(i + 1.0); vec2 dir = vec2(cos(th), sin(th) * 0.8); float out1 = (0.35 + 0.75 * h(i + 2.0)) * (aE.y > 0.5 ? 1.25 : 0.9) * spread, up = el * sqrt(1.55 * 2.0 * 5.2) ;',
    '  vec3 v0 = vec3(dir.x * out1 + aB.w * 0.8, up, dir.y * out1), G = vec3(0.0, -10.4, 0.0); float T0 = 1.25, sz = min(1.0, 2.2 / s + 0.05); vec3 c, nn; float t = a * T0;',
    '  if (aE.y < 0.5) { float len = 0.36 * smoothstep(0.0, 0.16, a) * (0.5 + 0.5 * h(i + 4.0)); float tt = max(t - len * (1.0 - position.y), 0.0); c = v0 * tt + G * tt * tt * 0.5; vec3 d = normalize(v0 + G * tt + vec3(1e-4)); vec3 sd = normalize(cross(d, vec3(-dir.y, 0.0, dir.x) + 1e-3)), sw = cross(d, sd); float y = position.y; float r = (0.012 + 0.016 * h(i + 5.0)) * (0.22 + 0.78 * sin(3.14159 * pow(y, 0.62))) * (1.0 - smoothstep(0.86, 1.0, y) * 0.65) * smoothstep(0.0, 0.10, a) * (1.0 - smoothstep(0.55, 1.0, a) * 0.55); r *= 1.0 + 0.45 * sin(y * 15.0 + i * 3.0); float flat1 = mix(1.7, 1.0, smoothstep(0.3, 0.9, y)); nn = normalize(sd * position.x + sw * position.z / flat1); c += (sd * position.x * 0.7 + sw * position.z * flat1) * r * sz; vT = 1.0 - y; }',
    '  else { float dl = h(i + 6.0) * 0.10; float tt = max(t - dl, 0.0); vec3 v1 = v0 * vec3(1.15, 0.80 + 0.34 * h(i + 3.0), 1.15); c = v1 * tt + G * tt * tt * 0.5; vec3 d = normalize(v1 + G * tt + vec3(1e-4)); float r = (0.005 + 0.013 * h(i + 7.0) * h(i + 8.0) * h(i + 9.0)) * sz * smoothstep(0.02, 0.15, a) * (1.0 - smoothstep(0.8, 1.0, a)); nn = position; c += (position + d * dot(position, d) * 3.2 * smoothstep(0.5, 3.0, length(v1 + G * tt))) * r; vT = 0.0; }',
    '  vK = i; vec3 w = aA.xyz + c * s; vW = w; vN = nn; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }'].join('\n'),
  fragmentShader: H.LIGHT + ['uniform vec3 uDeep, uShal; varying vec3 vW, vN; varying float vT, vK; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N; float nl = dot(N, uSun), nv = max(dot(N, V), 0.03); float b = smoothstep(0.0, 0.25, dot(N, normalize(uSun + vec3(0.0, 0.9, 0.0)))), bo = 1.0 + 0.6 * uStorm; vec3 c = mix(vec3(0.78, 0.90, 1.0) * (uKey * 0.30 * bo + uSky * 0.66), vec3(0.96, 0.99, 1.0) * (uKey * 0.54 * bo + uSky * 0.62), b) + lamps(vW, N) * 0.5; gl_FragColor = finish(c, vW, 1.0); }'].join('\n') });
function jets(n, g) { var a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); b.setUsage(T.DynamicDrawUsage); g.setAttribute('aA', a); g.setAttribute('aB', b); g.instanceCount = 0; var m = new T.Mesh(g, jetMat); m.frustumCulled = false; scene.add(m); return { m: m, a: a, b: b, n: 0, max: n }; }
var jBig = jets(34, jetGeo(0, 4, 8, [8, 12, 18, 18][H.q.tier], H.q.tier > 1 ? 1 : 0)), jSmall = jets(80, jetGeo(0, 4, 6, [5, 7, 10, 10][H.q.tier], 0));
function jet(J, x, y, z, s, a, seed, spread, lean) { if (J.n >= J.max) return; var j = J.n++ * 4; J.a.array[j] = x; J.a.array[j + 1] = y; J.a.array[j + 2] = z; J.a.array[j + 3] = s; J.b.array[j] = a; J.b.array[j + 1] = fract(seed * 0.618) * 10; J.b.array[j + 2] = spread; J.b.array[j + 3] = lean; }
H.dropsStart = function () { cn = 0; wn = 0; jBig.n = jSmall.n = 0; };
function flush(J) { J.m.visible = J.n > 0; J.m.geometry.instanceCount = J.n; if (J.n) { H.send(J.a, J.n); H.send(J.b, J.n); } }
H.dropsEnd = function () { if (great.visible) crest(U.uTime.value); flush(jBig); flush(jSmall); cotton.visible = cn > 0; cotGeo.instanceCount = cn; if (cn) { H.send(cA, cn); H.send(cB, cn); } wakeM.visible = wn > 0; wakeG.instanceCount = wn; if (wn) { H.send(wA, wn); H.send(wB, wn); } };
/* a burst of water at (x,y,z). a = age 0..1, s = size (it reaches about 1.5 s high), n = how rich, seed fixes its shape for its whole life. A pure function of age */
H.splash = function (x, y, z, a, s, n, seed, spread, lean) {
  if (a <= 0 || a >= 1) return; spread = spread || 1; lean = lean || 0; var big = n > 14 || s > 2.4, tt = a * 1.25; jet(big ? jBig : jSmall, x, y - 0.12 * s, z, s, a, seed, spread, lean);
  plume(x, y, z, a, s, big ? (s > 4 ? 9 : 7) : 3, seed, spread, lean, big ? 1 : 0.55);
};
/* the white of a splash: tufts that ride the same arcs as the jets, stretched along their way, opening like a fan and thinning as they fall */
function plume(x, y, z, a, s, m, seed, spread, lean, k) {
  m = Math.min(m, [3, 4, 6, 9][H.q.tier]); var t = a * 1.25, gone = Math.pow(1 - a, 1.1), up1 = Math.min(1, t * 9) * 0.22 + 2.75 * t - 2.6 * t * t; if (up1 > 0.02 && s > 1.5) { var wf = s * (0.56 + 0.95 * t) * spread, hf = s * (0.20 + up1 * 1.62) * (0.9 + 0.2 * hash(seed)); H.fan(x + lean * t * 0.5 * s, y - 0.10 * s, z, wf, hf, Math.min(1, a * 12) * Math.min(1, gone * 2.4) * k, seed, lean * 0.35); if (k > 0.8 && H.q.tier > 1) H.fan(x + 0.14 * s, y - 0.10 * s, z + 0.22 * s, wf * 0.8, hf * 0.72, Math.min(1, a * 9) * Math.min(1, gone * 2) * k, seed + 5, lean * 0.4 + 0.12); }
  if (s <= 1.5) k = 1; for (var j = 0; j < m; j++) { var h = hash(seed * 3.1 + j * 1.7), g = hash(seed * 1.3 + j * 5.1), f = m > 1 ? (j + 0.5) / m * 2 - 1 : 0, vx = f * 0.85 * spread + (h - 0.5) * 0.3 + lean * 0.8, up = (0.5 + 1.0 * g) * (1 - 0.35 * f * f), tt = Math.max(0, t - 0.10 * g), py = up * tt - 0.95 * tt * tt;
    H.tuft(x + vx * tt * s, y + Math.max(0.02, py) * s, z + (g - 0.5) * 0.7 * tt * s, s * (0.07 + 0.40 * Math.pow(a, 0.7)) * (0.7 + 0.5 * h), gone * Math.min(1, a * 6) * k * 0.95, seed * 7 + j, 1.15); }
}
/* mist along the torn lip, spindrift blown back off the crest, and the crash */
var _g = new T.Vector3(), _g2 = new T.Vector3();
function crest(t) {
  var r = gwU.uRise.value, f = gwU.uFall.value, j, n = H.q.tier < 1 ? 26 : 52;
  for (j = 0; j < n; j++) { var x = (j + 0.5) / n * 0.60 - 0.29 + (hash(j) - 0.5) * 0.012, e = gwEnv(x), st = gwStage(x) * 3, on = smooth(0.7, 1.6, st) * smooth(0.25, 0.6, e) * smooth(0.25, 0.7, r) * (1 - smooth(0.3, 0.7, f)); if (on < 0.03) continue;
    if (j % 3) { var a1 = fract(t * 0.42 + hash(j * 1.9)); H.greatAt(x, 0.575 + 0.02 * hash(j + 50), _g); H.tuft(_g.x + (hash(j + 9) - 0.5) * 4, _g.y + 0.9 - a1 * a1 * 11, _g.z - 0.6 - a1 * 3.2, (0.55 + 1.15 * hash(j + 9)) * (1.15 - 0.75 * a1), on * Math.min(1, a1 * 6) * (1 - a1 * a1), j + 1, 1, (hash(j + 3) - 0.5) * 2); }
    else { var a = fract(t * 0.21 + hash(j * 3)); H.greatAt(x, 0.40, _g2); H.tuft(_g2.x + a * 7, _g2.y + 0.2 + a * 5, _g2.z + 1 + a * 10, 1.1 + a * 2.6, on * (1 - a) * Math.min(1, a * 5) * 0.95, j * 5 + 2, 1.35, 0.2); } }
  /* where the lip lands a wall of water goes up along the whole front, highest in the middle, and settles with the wave */
  if (f > 0.03 && f < 1) { var nc = [9, 12, 15, 17][H.q.tier]; for (j = 0; j < nc; j++) { var q = (j + 0.5) / nc, xx = q * 0.56 - 0.27 + (hash(j * 1.3) - 0.5) * 0.02, ee = gwEnv(xx), a2 = sat((f - 0.05 - 0.10 * hash(j * 2.3) - 0.22 * Math.abs(q - 0.5)) / 0.78); if (ee < 0.3 || a2 <= 0 || a2 >= 1) continue; var px = gwU.uAt.value.x + xx * 190, pz = gwU.uAt.value.z - 15 - 9 * f + (hash(j + 5) - 0.5) * 7, sz = (6.5 + 7.5 * hash(j * 4.7 + 4)) * ee; plume(px, 0, pz, a2, sz, 9, j * 3.3 + 1, 1.05, 0.12, 1); jet(jBig, px, 0, pz, sz, a2, j * 3.3 + 1, 0.9, 0.12); } }
}
/* walls of spray along the breakwater, on the beat of the swell. Each keeps its shape for its whole life */
var calm = -9; H.breakers = function (t, storm) {
  if (t < calm) calm = -9; if (storm < 0.3) return; if (great.visible && gwU.uRise.value > 0.5) { calm = t; return; }
  for (var i = 0; i < 7; i++) { var P = 3.6 + hash(i) * 1.8, ph = t / P + hash(i * 7), a = fract(ph) * 1.6, n = Math.floor(ph); if ((n - hash(i * 7)) * P < calm) continue; var x = 40 + (hash(n * 3.3 + i) - 0.5) * 210; if (Math.abs(x - 40) < 18) x += 36; H.splash(x, 1.5, 93, a, (6 + 6 * hash(n + i)) * storm, 26, n * 13 + i, 0.75, 0.35); }
};

/* ---------- points of light on the water, towards the sun: small four-pointed stars that stand still on the sea, open and close. One draw ---------- */
var glU = { uC: { value: new T.Vector3() }, uPxl: { value: 1 / 900 }, uGlit: seaU.uGlit, uAmp: seaU.uAmp, uSwell: seaU.uSwell, uSunV: skyU.uSunV, uDiscC: skyU.uDiscC }; for (k in U) glU[k] = U[k];
var NG = 150, glints = H.glints = (function () {
  var g = new T.InstancedBufferGeometry(), s = new Float32Array(NG * 4), r = H.rng(29); for (var i = 0; i < NG; i++) { s[i * 4] = r(); s[i * 4 + 1] = r(); s[i * 4 + 2] = r(); s[i * 4 + 3] = i % 4 === 0 ? 0 : i % 4 === 1 ? 1 : 2; }
  g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = NG;
  var m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: glU, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: 'attribute vec4 aS; uniform vec3 uC, uSunV; uniform float uTime, uAmp, uSwell, uPxl, uGlit; varying vec2 vP; varying float vA;\n' + WAVE + 'void main(){ vP = position.xy; float B = aS.w < 0.5 ? 34.0 : aS.w < 1.5 ? 90.0 : 260.0; vec2 o = uC.xz + normalize(uSunV.xz + 1e-4) * B * 0.42, q = fract(aS.xy - o / B) - 0.5, p = o + q * B; vec2 r = p - cameraPosition.xz; float d = length(r), al = dot(r / max(d, 0.1), normalize(uSunV.xz + 1e-4)); float ph = uTime * (0.16 + 0.14 * aS.z) + aS.z * 17.0, a = fract(ph), op = sin(3.14159 * clamp(a / 0.42, 0.0, 1.0)); op *= op; float ed = max(abs(q.x), abs(q.y)) * 2.0; vA = op * (1.0 - smoothstep(0.80, 1.0, ed)) * smoothstep(0.70, 0.985, al) * smoothstep(1.2, 2.2, p.y) * smoothstep(5.0, 11.0, d) * uGlit; if (vA < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 w = vec3(p.x, waves(p, uTime).x * shelter(p.y) * uAmp + swell(p, uTime).x * uSwell + 0.05, p.y); vec4 c = viewMatrix * vec4(w, 1.0); float R = max(-c.z * uPxl * (8.0 + 12.0 * aS.z * aS.z), 0.12) * (0.45 + 0.55 * op); c.xy += position.xy * R; c.xyz *= 1.0 - 0.8 / max(-c.z, 2.0); gl_Position = projectionMatrix * c; }',
    fragmentShader: 'uniform vec3 uDiscC; uniform float uExp; varying vec2 vP; varying float vA; void main(){ vec2 f = abs(vP); float s = sqrt(f.x) + sqrt(f.y), w = max(fwidth(s), 0.02) * 0.8; float a = 1.0 - smoothstep(1.0 - w * 1.5, 1.0, s); if (a < 0.02) discard; vec3 c = min(uDiscC * uExp * 0.8 + 0.25, vec3(1.0)); gl_FragColor = vec4(pow(c, vec3(0.4545)), a * min(vA * 1.6, 1.0)); }' }));
  m.material.extensions.derivatives = true; m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m;
})();

/* ---------- rain: long thin strokes in three depths, slanted by the wind ---------- */
var rainU = { uC: { value: new T.Vector3() }, uOp: { value: 0 }, uWind: { value: 1 }, uAspP: { value: new T.Vector2(1 / 800, 1 / 1100) } }; for (k in U) rainU[k] = U[k];
var NR = 1300, rain = (function () {
  var g = new T.InstancedBufferGeometry(), s = new Float32Array(NR * 4), r = H.rng(11); for (var i = 0; i < NR; i++) { s[i * 4] = r(); s[i * 4 + 1] = r(); s[i * 4 + 2] = r(); s[i * 4 + 3] = i % 13 === 0 ? 0 : i % 3 === 0 ? 1 : 2; }
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = NR;
  var m = new T.Mesh(g, mixed({ uniforms: rainU, side: T.DoubleSide,
    vertexShader: 'attribute vec4 aS; uniform vec3 uC; uniform float uTime, uStT, uWind; uniform vec2 uAspP; varying vec2 vP; varying float vA, vD; void main(){ vP = position.xy; float L = aS.w; vec3 B = L < 0.5 ? vec3(16.0, 14.0, 16.0) : L < 1.5 ? vec3(38.0, 30.0, 38.0) : vec3(96.0, 56.0, 96.0); float sp = 34.0 + 12.0 * fract(aS.x * 7.3); vec3 vel = vec3(9.0 * uWind, -sp, -5.0 * uWind); vec3 q = fract(aS.xyz + (vec3(vec2(9.0, -5.0) * (0.5 * uTime + 0.7 * uStT), -sp * uTime).xzy - uC) / B) - 0.5; vec3 a = uC + q * B, b = a - vel * (L < 0.5 ? 0.016 : L < 1.5 ? 0.030 : 0.050); vec4 ca = viewMatrix * vec4(a, 1.0), cb = viewMatrix * vec4(b, 1.0); vec4 c = mix(ca, cb, position.y); float d = -c.z; vec2 n = normalize(vec2(-(cb.y - ca.y), cb.x - ca.x) + 1e-5); float w = max(0.011, d * uAspP.y * 0.7); c.xy += n * w * position.x; vec3 e = abs(q) * 2.0; float ed = max(e.x, max(e.y, e.z)); vA = (1.0 - smoothstep(0.8, 1.0, ed)) * smoothstep(1.2, 3.0, d) * (L < 0.5 ? 0.55 : L < 1.5 ? 0.62 : 0.50) * min(1.0, 0.011 / (d * uAspP.y * 0.7) + 0.35); vD = d; gl_Position = -c.z < 0.4 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * c; }',
    fragmentShader: 'uniform vec3 uSky, uHor, uKey, uFog; uniform float uOp, uExp, uFlash; varying vec2 vP; varying float vA, vD; void main(){ float x = 1.0 - abs(vP.x); float a = x * smoothstep(0.0, 0.25, vP.y) * (1.0 - smoothstep(0.45, 1.0, vP.y)); vec3 c = (uHor * 0.9 + uSky * 0.8 + uKey * 0.10) * uExp + uFlash * 0.4; gl_FragColor = vec4(pow(min(c, vec3(1.0)), vec3(0.4545)), a * vA * uOp); }' }));
  m.frustumCulled = false; m.renderOrder = 8; m.visible = false; scene.add(m); return m;
})();
/* drops that strike the quay: a ring that opens and a tiny crown */
var NH = 150, hits = (function () {
  var g = new T.InstancedBufferGeometry(), s = new Float32Array(NH * 2), P = [], I = []; for (var i = 0; i < NH; i++) { s[i * 2] = i; s[i * 2 + 1] = hash(i * 1.7); }
  P.push(-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, -1, 0, 2, 1, 0, 2, 1, 1, 2, -1, 1, 2); I.push(0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 2)); g.instanceCount = NH;
  var m = new T.Mesh(g, mixed({ uniforms: rainU, side: T.DoubleSide,
    vertexShader: 'attribute vec2 aS; uniform vec3 uC; uniform float uTime; varying vec3 vP; varying float vA, vD; float h(float n){ return fract(sin(n * 12.9898) * 43758.5453); } void main(){ vP = position; float ph = uTime * 2.1 + aS.y * 9.0, n = floor(ph), a = fract(ph); float k = aS.x * 3.1 + n * 17.7; vec3 c = vec3(uC.x + (h(k) - 0.5) * 34.0, 2.045, -0.25 - 13.0 * h(k + 1.3) * h(k + 1.3)); vec3 w; if (position.z < 1.5) w = c + vec3(position.x, 0.0, position.z) * (0.05 + 0.26 * sqrt(a)); else { vec3 r = vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]); w = c + r * position.x * (0.05 + 0.11 * a) + vec3(0.0, position.y * 0.24 * sin(min(a * 1.6, 1.0) * 3.1416), 0.0); } vA = a; vD = length(w - cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
    fragmentShader: 'uniform vec3 uSky, uHor, uKey; uniform float uOp, uExp; varying vec3 vP; varying float vA, vD; void main(){ float a; if (vP.z < 1.5) { float r = length(vP.xz); a = smoothstep(0.62, 0.80, r) * (1.0 - smoothstep(0.86, 1.0, r)) * (1.0 - vA) * 0.30; } else { float x = abs(vP.x), y = vP.y; a = (1.0 - smoothstep(0.0, 0.55, abs(x - y * 0.45))) * (1.0 - smoothstep(0.1, 1.0, y)) * (1.0 - smoothstep(0.25, 0.5, vA)) * 0.45; } a *= (1.0 - smoothstep(16.0, 38.0, vD)); if (a < 0.01) discard; vec3 c = (uHor * 1.1 + uSky * 1.1 + uKey * 0.16) * uExp; gl_FragColor = vec4(pow(min(c, vec3(1.0)), vec3(0.4545)), a * uOp); }' }));
  m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m); return m;
})();

/* ---------- lightning. It runs on the clock: crossing the line once fires it once, and it re-arms only when the reader has gone well back ---------- */
var bolts = []; (function () {
  var rnd = H.rng(77);
  for (var k = 0; k < 3; k++) {
    var v = [], ribbon = function (pts, w0, w1) { var n = pts.length, L = [], j; for (j = 0; j < n; j++) { var a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1, w = lerp(w0, w1, j / (n - 1)); L.push([pts[j][0] - dy / l * w, pts[j][1] + dx / l * w, pts[j][0] + dy / l * w, pts[j][1] - dx / l * w]); } for (j = 0; j < n - 1; j++) { var p = L[j], q = L[j + 1]; v.push(p[0], p[1], -1, p[2], p[3], 1, q[2], q[3], 1, p[0], p[1], -1, q[2], q[3], 1, q[0], q[1], -1); } };
    var walk = function (x, y, y1, st, dr) { var o = [[x, y]]; while (y > y1) { y -= st * (0.5 + rnd()); x += (rnd() - 0.5) * st * 1.7 + dr * st; o.push([x, y]); } return o; }; var main = walk(0, 230, -4, 7, (rnd() - 0.5) * 0.3); ribbon(main, 1.5, 0.5); for (var br = 0; br < 5; br++) { var q = main[4 + Math.floor(rnd() * (main.length - 12))]; ribbon(walk(q[0], q[1], q[1] - 20 - rnd() * 50, 5, (br % 2 ? 1 : -1) * (0.7 + rnd() * 0.6)), 0.6, 0.12); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
    var m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { uFlash: skyU.uBolt }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, vertexShader: 'varying float x, y; void main(){ x = position.z; y = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float uFlash; varying float x, y; void main(){ float a = 1.0 - abs(x); gl_FragColor = vec4(vec3(0.93, 0.98, 0.96), smoothstep(0.0, 0.5, a) * min(1.0, uFlash * 2.6) * (1.0 - smoothstep(120.0, 230.0, y))); }' }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = -5; scene.add(m); bolts.push(m);
  }
})();
var STRIKE = 6.27, armed = true, struck = -9, sheet = -9, nextSheet = 0, lastU = 0, which = 0, _az = 0;
/* fire one now, for the lead's own beats */
H.strike = function (t) { struck = t; which = (which + 1) % 3; };
H.weather = function (u, t, storm, dir, right, cam) {
  if (u >= STRIKE && lastU < STRIKE && armed && lastU > STRIKE - 0.3) { H.strike(t); armed = false; } if (u < STRIKE - 0.15) armed = true; lastU = u; if (t < struck) struck = -9;
  if (storm > 0.55 && t > nextSheet) { if (nextSheet > 0) { sheet = t; _az = hash(Math.floor(t * 7)) - 0.5; } nextSheet = t + 5 + 6 * hash(Math.floor(t * 3)); } if (t < nextSheet - 20) nextSheet = 0;
  var a = t - struck, b = t - sheet, main = a < 0.32 ? (a < 0.05 ? 1 : a < 0.09 ? 0.35 : Math.pow(1 - (a - 0.09) / 0.23, 2) * 0.9) : 0, soft = b < 0.45 ? Math.sin(b / 0.45 * PI) * (0.6 + 0.4 * Math.sin(b * 60)) * 0.22 * storm : 0, fl = Math.max(main * 0.62, soft); skyU.uBolt.value = fl; U.uFlash.value = fl * 0.07; if (fl > 0.001) { U.uSky.value.r += fl * 0.62; U.uSky.value.g += fl * 0.80; U.uSky.value.b += fl * 0.84; U.uHor.value.multiplyScalar(1 + fl * 1.5); }
  for (var j = 0; j < 3; j++) bolts[j].visible = false; var side = main > 0 ? (hash(which + 2) - 0.5) * 0.5 : _az * 1.2; if (fl > 0.001) skyU.uBoltD.value.copy(dir).addScaledVector(right, side).setY(0.22).normalize();
  if (main > 0.02) { var m = bolts[which]; m.visible = true; m.position.copy(cam.position).addScaledVector(dir, 520).addScaledVector(right, side * 520); m.position.y = 0; m.rotation.y = Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z); }
  var op = smooth(0.42, 0.95, storm); rainU.uOp.value = op; seaU.uRain.value = op; rain.visible = op > 0.01; rain.geometry.instanceCount = Math.round(NR * [0.45, 0.7, 1, 1][H.q.tier]); rainU.uWind.value = 0.5 + storm * 0.7; rainU.uC.value.copy(cam.position).addScaledVector(dir, 6); rainU.uAspP.value.y = Math.tan(cam.fov * PI / 360) * 2 / 900;
  glU.uC.value.copy(cam.position).addScaledVector(skyU.uSunV.value, 12); glU.uPxl.value = Math.tan(cam.fov * PI / 360) * 2 / 900 * (cam.aspect < 0.9 ? 1.15 : 1); glints.visible = seaU.uGlit.value > 0.15 && storm < 0.3; glints.geometry.instanceCount = H.q.tier < 1 ? 80 : NG;
  hits.visible = op > 0.05 && cam.position.y < 12 && cam.position.z < 20; return fl;
};
})();
