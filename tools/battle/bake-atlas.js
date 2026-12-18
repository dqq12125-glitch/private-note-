// 回声岛 · 烘特效贴图集（对战第三版，BATTLE.md §6）：58 样 + 几样自己加的，一样一段着色器，1024 像素画一格再缩到 256，
// 存成 assets/fx/atlas.webp（2048×2048，8×8 格）+ atlas.json（名字 → [列, 行]）。全部是这里写的着色器画的，没有别人的素材。
//
// 用法：node tools/battle/bake-atlas.js [--prev 图.jpg] [--q 86]
//
// 灰白的可以染色（battle-fx-kit.js 的 SPR_FS）：0 = 最深的边，.5 = 主色，.75 = 亮色，1 = 白。A = 透明度。
// 以后换成画的图：保持同一个网格和同样的名字就行；带颜色的像素不会被染。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const L = require('../look/lib.js');
const argv = process.argv.slice(2), opt = { q: '88', prev: '' };
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
const OUT = path.join(L.ROOT, 'assets', 'fx');
const { SHADER } = require('./bake.js');

const LIB = `#version 300 es
precision highp float; precision highp int;
uniform vec2 O; uniform float CS; out vec4 o;
#define PI 3.14159265
#define TAU 6.2831853
float h11(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
float E(float d) { return smoothstep(-.005, .005, d); }              // 往里为正的距离 → 干脆的边
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float segT(vec2 p, vec2 a, vec2 b, float wa, float wb) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return mix(wa, wb, h) - length(pa - ba * h); }
float smax(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }
float band(float x, float a, float b, float c) { return .25 + .25 * ss(a - .03, a + .03, x) + .25 * ss(b - .03, b + .03, x) + .25 * ss(c - .03, c + .03, x); }  // 分成四档明暗
// 一条火舌：底在 (x0, y0)，往上收尖，往一边歪
float tongue(vec2 p, float x0, float y0, float w, float h, float bend, float sd) {
  float u = (p.y - y0) / h; if (u < -.2 || u > 1.2) return -1.; float uu = clamp(u, 0., 1.);
  float cx = x0 + bend * uu * uu + .055 * sin(uu * 7. + sd * 3.) * uu; float pr = pow(1. - uu, .85) * (.55 + .65 * sin(min(1., uu * 1.5 + .28) * PI * .62)); return w * pr - abs(p.x - cx) - .5 * max(0., -u) - .5 * max(0., u - 1.);
}
vec2 F(vec2 p);
void main() { vec2 uv = (gl_FragCoord.xy - O) / CS * 2. - 1.; vec2 r = F(uv * 1.06); float e = ss(1., .965, max(abs(uv.x), abs(uv.y))); o = vec4(vec3(clamp(r.x, 0., 1.)), clamp(r.y, 0., 1.) * e); }
`;
// 2D 的：vec2 F(vec2 p) → (明暗, 透明度)
const flame = (sd, parts) => `vec2 F(vec2 p) { p.x += (fbm(p * 2.2 + ${sd}) - .5) * .22 * (p.y + 1.); float d = -1.; ${parts.map(t => `d = smax(d, tongue(p, ${t.join(', ')}), .12);`).join(' ')}
  d = smax(d, .42 - length((p - vec2(0., -.5)) * vec2(1., 1.1)), .12); if (p.y < -.4) d = min(d, .56 - length((p - vec2(0., -.4)) * vec2(.88, 1.))); float k = d / .34 + .3 * (-.2 - p.y); return vec2(band(k, .2, .58, 1.), E(d)); }`;
const arc = (n, body) => `float bolt(vec2 p, vec2 a, vec2 b, float w, float jag, float sd) { vec2 dir = b - a, nn = vec2(-dir.y, dir.x), q = a; float d = -1.;
  for (int k = 1; k <= ${n}; k++) { float u = float(k) / ${n}.; vec2 e = a + dir * u + nn * (k < ${n} ? (h11(sd + float(k) * 3.7) - .5) * jag : 0.); float u0 = u - 1. / ${n}.; d = max(d, segT(p, q, e, w * (1. - u0 * .8), w * (1. - u * .8))); q = e; } return d; }
vec2 F(vec2 p) { float d = -1.; ${body} float a = E(d); float gl = ss(-.16, 0., d) * .55; return vec2(mix(.5, band(d / .05, .1, .3, .55), a), max(a, gl * gl)); }`;
// 一团云：cs = 球的表达式（给出 vec3(圆心, 半径)），从后往前一颗颗盖上去
const puffy = (n, cs, lit) => `vec2 F(vec2 p) { float al = 0., t = 0., D = -1.; vec2 q0 = p + (vec2(fbm(p * 3.1 + 3.), fbm(p * 3.1 + 31.)) - .5) * .07; for (int i = 0; i < ${n}; i++) { float f = float(i); vec3 b = ${cs}; vec2 q = (q0 - b.xy) / b.z; float l = length(q); D = max(D, (1. - l) * b.z); if (l < 1.) { float a = ss(0., .02, (1. - l) * b.z);
    float lo = length(q - vec2(-.2, .28)), hi = length(q - vec2(-.3, .42)); float k = .3 + .27 * ss(.96, .9, lo) + .25 * ss(.62, .56, hi); t = mix(t, k, a); al = max(al, a); } }
  ${lit || ''} return vec2(t, E(D)); }`;
const ray3 = k => ({ gl3: k });   // 用翻页动画里的某一帧
// 法阵：线条 + 一圈淡淡的光
const ringy = body => `vec2 F(vec2 p) { float r = length(p), a = atan(p.y, p.x), d = -1.; ${body} float al = E(d), gl = ss(-.06, 0., d); return vec2(mix(.55, .95, al), max(al, gl * gl * .38) * ss(1., .985, r)); }`;

const A = {
  flame1: flame('3.1', [['-.02', '-.95', '.5', '1.9', '.18', '1.'], ['-.34', '-.8', '.26', '1.05', '-.2', '2.'], ['.36', '-.8', '.24', '1.2', '.14', '4.']]),
  flame2: flame('9.4', [['.05', '-.95', '.46', '1.75', '-.3', '5.'], ['.36', '-.75', '.24', '1.35', '.05', '7.'], ['-.4', '-.8', '.2', '.8', '-.04', '3.']]),
  flame3: flame('15.7', [['-.12', '-.95', '.42', '1.55', '.36', '8.'], ['.3', '-.85', '.3', '1.8', '-.12', '6.'], ['-.45', '-.75', '.2', '1.15', '.1', '9.']]),
  // 火球：头在右，尾巴往左甩
  fireball: `vec2 F(vec2 p) { vec2 q = p - vec2(.36, 0.); float x = -q.x; float n = fbm(vec2(p.x * 2.4 + 3., p.y * 4.5)) - .5; float y = q.y + n * .34 * ss(-.1, 1., x);
    float d = .46 - length(q + n * .06); float tl = -1.; for (int i = 0; i < 5; i++) { float f = float(i), yy = (f - 2.) * .17, ln = 1.28 - abs(f - 2.) * .2 - .22 * h11(f + 3.); float u = clamp(x / ln, 0., 1.); tl = smax(tl, (.2 - .02 * abs(f - 2.)) * pow(1. - u, .8) - abs(y - yy * (1. - u * .3)) - .6 * max(0., -x) - max(0., x - ln), .05); }
    d = smax(d, tl, .1); float k = d / .38 + .28 * q.x + .12; return vec2(band(k, .14, .42, .78), E(d)); }`,
  // 爆开的一团：尖刺 + 云边
  blast1: `vec2 F(vec2 p) { float r = length(p), a = atan(p.y, p.x) + PI; float n = 13., s = a / TAU * n, i = floor(s), f = fract(s); float l = mix(.62, .99, h11(i + 2.)); float sp = mix(.5, l, pow(1. - abs(f - .5) * 2., 1.4));
    float cl = .6 + .09 * abs(sin(a * 4.5 + 1.)) + .05 * abs(sin(a * 7. + 2.)); float d = max(sp, cl) - r; d += (fbm(p * 5.) - .5) * .06; float k = (d * 1.5 + .08 + (fbm(p * 3.5 + 8.) - .5) * .34); return vec2(band(k, .16, .42, .72), E(d)); }`,
  blast2: `vec2 F(vec2 p) { float d = -1., sh = 0.; for (int i = 0; i < 13; i++) { float f = float(i), a = f * 2.39996, rr = .56 * sqrt((f + .6) / 13.) * 1.1; vec2 c = vec2(cos(a), sin(a)) * rr; float s = mix(.2, .33, h11(f + 5.)); float q = s - length(p - c); if (q > d) { d = q; sh = q / s; } }
    float r = length(p); float k = 1.05 - r * 1.05 + sh * .35 + (p.y - p.x) * .08; return vec2(band(k, .46, .74, 1.02), E(d)); }`,
  embers: `vec2 F(vec2 p) { float d = -1., g = 0.; for (int i = 0; i < 26; i++) { float f = float(i); vec2 c = (vec2(h11(f + 1.), h11(f * 3. + 7.)) - .5) * 1.8; float s = mix(.025, .1, pow(h11(f + 11.), 3.)); vec2 q = rot(h11(f) * 3.) * (p - c); d = max(d, s - abs(q.x) * 1.4 - abs(q.y) * .8); g += .0022 * s * 12. / (dot(p - c, p - c) + .003); } float a = E(d); return vec2(mix(.48, band(d / .06, .15, .4, .7), a), max(a, min(g * .1, .4))); }`,
  puff1: puffy(13, 'vec3(vec2(cos(f * 2.4 + .4), sin(f * 2.4 + .4) * .9) * .5 * sqrt(1. - f / 13.), mix(.26, .42, h11(f + 3.)) * (1. + f * .012))'),
  puff2: puffy(15, 'vec3(vec2(cos(f * 2.4 + 2.1), sin(f * 2.4 + 2.1)) * vec2(.46, .56) * sqrt(1. - f / 15.) + vec2(.06 * sin(f), .0), mix(.2, .42, h11(f + 17.)))'),
  puff3: puffy(9, 'vec3(vec2(cos(f * 2.4 + 5.), sin(f * 2.4 + 5.)) * .42 * sqrt(1. - f / 9.), mix(.34, .5, h11(f + 41.)))'),
  dust1: puffy(16, 'vec3(mix(-.72, .72, fract(f * .618)), -.5 + .42 * h11(f + 5.) * (1. - abs(fract(f * .618) - .5) * 1.3) * (1. - f / 22.), mix(.17, .32, h11(f + 9.)) * (1.1 - abs(fract(f * .618) - .5) * .7))'),
  dust2: puffy(22, 'vec3(mix(-.76, .76, fract(f * .618 + .3)), -.5 + .62 * h11(f + 25.) * h11(f + 25.) * (1.2 - 1.5 * abs(fract(f * .618 + .3) - .5)), mix(.1, .27, h11(f + 29.)) * (1.15 - abs(fract(f * .618 + .3) - .5)))'),
  smokering: puffy(26, 'vec3(vec2(cos(f / 26. * TAU * 11.), sin(f / 26. * TAU * 11.)) * (.68 + .07 * (h11(f) - .5)), mix(.15, .25, h11(f + 3.)))'),
  splash1: ray3(['splash', .36, 13]),
  splash2: ray3(['splash', .6, 21]),
  drop: `vec2 F(vec2 p) { float y = p.y + .34; float r = .44; vec2 q = vec2(p.x, y); float d = r - length(q); float u = clamp((y - .2) / 1.02, 0., 1.); if (y > .2) { float w = .392 * pow(1. - u, 1.3); d = min((w - abs(p.x)) * .75, (1.02 - y + .12)); } float k = dot(normalize(q + .0001), normalize(vec2(.5, -.8))) * length(q) / r; float hl = E(.1 - length((p - vec2(-.16, -.2)) * vec2(1.5, .8))); float t = .52 - .2 * ss(.38, .46, k) + .3 * ss(.06, .03, d); return vec2(max(t, hl), E(d)); }`,
  // 一道卷起来的浪（侧面）：往左卷的月牙 + 底下的水身 + 顶上一排白沫
  wave: `vec2 F(vec2 p) { vec2 c = vec2(-.02, .1); vec2 q = p - c; float r = length(q), a = atan(q.y, q.x);
    float an = a < -1.9 ? a + TAU : a; float u = clamp((an + 1.5) / 4.6, 0., 1.); float w = .42 * pow(1. - u, .75) + .02; float d1 = min(.86 - r, r - (.86 - w)); if (u >= 1.) d1 = -1.;
    float top = -.46 + .5 * ss(-.2, .95, p.x) * .6 - .06 * sin(p.x * 5.); float base = min(top - p.y, (.93 - length((p - vec2(.02, -.36)) * vec2(1., 1.55))) * .8); float d = smax(d1, base, .16);
    float fo = -1.; for (int i = 0; i < 15; i++) { float f = float(i), t = mix(.55, 3.2, f / 14.); float s = mix(.05, .13, h11(f + 4.)); fo = max(fo, s - length(q - vec2(cos(t), sin(t)) * (.84 + .07 * h11(f + 1.)))); } for (int i = 0; i < 9; i++) { float f = float(i); vec2 z = vec2(mix(-.95, -.3, h11(f + 21.)), mix(-.3, .75, h11(f + 31.))); fo = max(fo, mix(.02, .055, h11(f + 41.)) - length(p - z)); }
    float al = max(E(d), E(fo)); float st = ss(.42, .55, sin((.86 - r) * 46. + fbm(p * 3.) * 5.) * .5 + .5); float t = .36 + .2 * st * E(d1) + .2 * ss(.06, .03, d); return vec2(mix(t, .97, E(fo)), al); }`,
  bubble: `vec2 F(vec2 p) { float r = length(p), a = atan(p.y, p.x); float rim = exp(-pow((r - .82) / .045, 2.)); float in1 = ss(.35, .85, r) * E(.85 - r) * .34; float h = E(.07 - abs(r - .62)) * ss(.5, .62, cos(a - 2.25)); float h2 = E(.06 - length(p - vec2(.42, -.45))); return vec2(mix(.6, 1., max(h, max(h2, rim * .6))), max(max(rim, in1 + .06 * E(.85 - r)), max(h, h2) * .95)); }`,
  foam: puffy(34, 'vec3(vec2(cos(f * 2.4), sin(f * 2.4) * .8) * .8 * sqrt((f + .5) / 34.), mix(.07, .24, pow(h11(f + 2.), 2.)) * (1.2 - .5 * sqrt((f + .5) / 34.)))', 't += .22;'),
  shard1: `vec2 F(vec2 p) { float w = .34 * (p.y > -.1 ? 1. - (p.y + .1) / 1.07 : 1. - (-.1 - p.y) / .86); float d = w - abs(p.x); float r1 = p.x + .05 + .06 * p.y; float t = r1 < 0. ? .78 : .42; float cut = p.y + .1 - p.x * .5; t += (cut < 0. ? -.14 : 0.); t = mix(t, 1., ss(.03, .012, abs(r1)) * .8); t = mix(t, 1., ss(.045, .02, d) * .55); return vec2(t, E(d * .8)); }`,
  shard2: `vec2 F(vec2 p) { vec2 v[5]; v[0] = vec2(-.2, .95); v[1] = vec2(.42, .35); v[2] = vec2(.28, -.5); v[3] = vec2(-.12, -.95); v[4] = vec2(-.5, -.1); float d = 9.; for (int i = 0; i < 5; i++) { vec2 a = v[i], b = v[(i + 1) % 5]; vec2 e = normalize(b - a); d = min(d, dot(p - a, vec2(-e.y, e.x)) * -1.); } vec2 c = vec2(-.02, .08); float a = atan(p.y - c.y, p.x - c.x); float t = a > 1.1 && a < 1.95 ? .88 : a > 1.95 || a < -2.2 ? .68 : a < -1.15 ? .38 : a < .4 ? .5 : .3; float e2 = 9.; for (int i = 0; i < 5; i++) e2 = min(e2, seg(p, c, v[i])); t = mix(t, 1., ss(.022, .01, e2) * .75); t = mix(t, 1., ss(.04, .018, d) * .5); return vec2(t, E(d)); }`,
  crystal: ray3(['frost', .26, 9]),
  flake: `vec2 F(vec2 p) { float a = atan(p.y, p.x), r = length(p); a = mod(a + TAU / 12., TAU / 6.) - TAU / 12.; vec2 q = vec2(cos(a), abs(sin(a))) * r; float d = min(.042 - abs(q.y), .93 - q.x); for (int i = 0; i < 3; i++) { float x = .34 + .22 * float(i), l = .27 - .07 * float(i); d = max(d, .034 - seg(q, vec2(x, 0.), vec2(x, 0.) + vec2(.5, .866) * l)); } d = max(d, .03 - abs(q.x * .866 + q.y * .5 - .2)); d = max(d, .07 - abs(q.x - .93) - abs(q.y)); float gl = ss(.3, 0., -d) * .25; float k = E(d); return vec2(mix(.6, .78 + .22 * ss(.01, .03, d), k), max(k, gl * ss(1., .4, r))); }`,
  // 地上的霜花：七根主枝，羽毛一样分叉
  frost: `vec2 F(vec2 p) { float r = length(p); vec2 w = p + (vec2(fbm(p * 2.6), fbm(p * 2.6 + 9.)) - .5) * .16; float a = atan(w.y, w.x); float id = floor((a + PI) / TAU * 7.); a = mod(a + PI, TAU / 7.) - TAU / 14.; float L2 = mix(.72, .98, h11(id + 3.)); vec2 q = vec2(cos(a), abs(sin(a))) * length(w); float d = min(.03 * (1.2 - q.x) - q.y, L2 - q.x); float x = q.x - q.y * .75; float per = .105; float f = (fract(x / per) - .5) * per; float ln = .44 * (1. - x / L2) * ss(.06, .25, x); float br = min(.016 + .012 * (1. - q.y / max(ln, .01)) - abs(f), ln - q.y); if (x > .05) d = max(d, br); float x2 = q.x + q.y * .5; float f2 = (fract(x2 / .052) - .5) * .052; d = max(d, min(.007 - abs(f2), min(ln * .7 - q.y, .9 - r))); float base = ss(1., .1, r + (fbm(p * 5.) - .5) * .5) * .34; float al = E(d); return vec2(mix(.62, .95, al), max(al * ss(1.02, .8, r), base)); }`,
  arc1: arc(5, `d = max(bolt(p, vec2(0.), vec2(-.98, .06), .07, .42, 4.), bolt(p, vec2(0.), vec2(.98, -.04), .07, .42, 9.)); d = max(d, bolt(p, vec2(-.3, .05), vec2(.2, .55), .036, .5, 8.)); d = max(d, bolt(p, vec2(.25, -.05), vec2(.75, -.5), .036, .5, 13.)); d = max(d, bolt(p, vec2(-.4, 0.), vec2(-.66, -.46), .03, .5, 21.));`),
  arc2: arc(6, `for (int i = 0; i < 8; i++) { float f = float(i), t = (f + h11(f + 2.) * .7) / 8. * TAU; d = max(d, bolt(p, vec2(cos(t), sin(t)) * .1, vec2(cos(t), sin(t)) * mix(.6, .98, h11(f + 5.)), mix(.04, .08, h11(f + 9.)), .42, f * 5.3)); } d = max(d, .17 - length(p));`),
  arc3: `vec2 F(vec2 p) { float d = -1.; for (int i = 0; i < 20; i++) { float f = float(i); if (mod(f, 7.) > 4.5) continue; float a0 = f / 20. * TAU, a1 = (f + 1.) / 20. * TAU; vec2 u = vec2(cos(a0), sin(a0)) * (.76 + .2 * (h11(f + 1.) - .5)), v = vec2(cos(a1), sin(a1)) * (.76 + .2 * (h11(mod(f + 1., 20.) + 1.) - .5)); d = max(d, .042 + .018 * sin(f) - seg(p, u, v)); } float al = E(d), g = ss(-.16, 0., d) * .55; return vec2(mix(.5, band(d / .05, .1, .3, .55), al), max(al, g * g)); }`,
  spark: `vec2 F(vec2 p) { float r = length(p); float d = -1.; for (int i = 0; i < 7; i++) { float f = float(i), t = (f + (h11(f + 4.) - .5) * .5) / 7. * TAU, l = mix(.5, .97, h11(f * 3. + 2.)); vec2 e = vec2(cos(t), sin(t)); float x = dot(p, e), y = abs(dot(p, vec2(-e.y, e.x))); d = max(d, min(.085 * (1. - x / l), x + .1) - y); } d = max(d, .15 - r); float g = exp(-r * r * 7.) * .5; float al = E(d); return vec2(mix(.5, band(d / .06 + (1. - r) * .5, .35, .55, .8), al), max(al, g)); }`,
  orb: `vec2 F(vec2 p) { float r = length(p); float a = ss(1., .0, r); float core = ss(.5, .2, r); return vec2(.4 + .35 * ss(.9, .4, r) + .25 * core, pow(a, 1.7) * .9 + core * .25); }`,
  swirl: `vec2 F(vec2 p) { float r = length(p), a = atan(p.y, p.x); float v = 0.; for (int i = 0; i < 2; i++) { float s = fract((a + log(r + .06) * (2.4 + float(i) * .6) + float(i) * 1.1) / TAU * (3. + float(i) * 2.)); float w = mix(.55, .14, r) * (1. - float(i) * .35); float e = 1. - abs(s - .5) * 2.; float b = ss(1. - w, 1. - w + .1, e); v = max(v, b * (1. - float(i) * .3)); } float env = ss(.98, .62, r); float core = ss(.32, .1, r); float al = max(v * env, core); return vec2(.42 + .3 * ss(.9, .2, r) + .3 * core, al); }`,
  flare: `vec2 F(vec2 p) { float r = length(p); float h = exp(-abs(p.y) * 30.) * pow(max(0., 1. - abs(p.x)), 1.5); float v = exp(-abs(p.x) * 36.) * pow(max(0., 1. - abs(p.y) * 1.6), 2.); float g = exp(-r * r * 16.); float g2 = exp(-r * 5.) * .35; float s = h + v * .8 + g + g2 * ss(1., .3, r); return vec2(.45 + .55 * ss(.25, .9, s), min(1., s)); }`,
  streak: `vec2 F(vec2 p) { float x = p.x; float w = .13 * max(0., 1. - pow(abs(x * .62 - .36), 1.6)) * ss(-1., .55, x) * ss(1., .78, x); float d = w - abs(p.y); float g = exp(-pow(p.y / (.02 + w * 1.6), 2.)) * ss(-1., .4, x) * ss(1., .8, x) * .4; return vec2(band(d / .1, .06, .3, .56), max(E(d), g)); }`,
  star4: `vec2 F(vec2 p) { vec2 q = abs(p); float k = pow(q.x, .55) + pow(q.y, .55); float d = (.98 - k) * .5; float r = length(p); float g = exp(-r * r * 9.) * .5; float al = E(d * .6); return vec2(mix(.55, .8 + .2 * ss(.05, .2, d), al), max(al, g)); }`,
  star8: `vec2 F(vec2 p) { vec2 q = abs(p), q2 = abs(rot(PI / 4.) * p) * 1.6; float d = max(.98 - pow(q.x, .53) - pow(q.y, .53), .98 - pow(q2.x, .53) - pow(q2.y, .53)) * .5; float r = length(p); float g = exp(-r * r * 8.) * .6; float al = E(d * .6); return vec2(mix(.52, .76 + .24 * ss(.04, .18, d), al), max(al, g)); }`,
  halo: `vec2 F(vec2 p) { float r = length(p), a = atan(p.y, p.x); float ring = exp(-pow((r - .74) / .035, 2.)); float soft = exp(-pow((r - .72) / .15, 2.)) * .42; float ry = pow(vn(vec2((a + PI) / TAU * 46., 1.)), 3.) * ss(.98, .78, r) * ss(.68, .76, r) * .7; return vec2(.5 + .5 * ring, min(1., ring + soft + ry)); }`,
  // 打击：手画感觉的不规则爆星
  hit1: `float st(vec2 p, float n, float lo, float hi, float sd, float pw) { float r = length(p), a = (atan(p.y, p.x) + PI) / TAU * n; float i = floor(a), f = fract(a); float m = .5 + (h11(i + sd + 30.) - .5) * .4; float k = 1. - (f < m ? (m - f) / m : (f - m) / (1. - m)); return mix(lo, mix(lo * 1.5, hi, h11(i + sd)), pow(k, pw)) - r; }
    vec2 F(vec2 p) { float d = st(p, 15., .24, .99, 3., 1.7); float d2 = st(rot(.2) * p, 11., .17, .66, 9., 1.6); float d3 = st(rot(.5) * p, 9., .12, .42, 5., 1.5); return vec2(.36 + .3 * E(d2) + .34 * E(d3), E(d)); }`,
  hit2: `vec2 F(vec2 p) { float r = length(p); float n = 22., s = (atan(p.y, p.x) + PI) / TAU * n, i = floor(s); float m = .5 + (h11(i + 13.) - .5) * .5; float f = abs(fract(s) - m); float l0 = mix(.36, .5, h11(i + 2.)), l1 = mix(.6, 1.02, pow(h11(i + 8.), .8)); float u = clamp((r - l0) / (l1 - l0), 0., 1.); float w = mix(.14, .34, h11(i + 5.)) * pow(1. - u, .8) * ss(0., .12, u); float ray = min((w - f) * r * .285, min(r - l0, l1 - r)); float a = atan(p.y, p.x); float c = .24 + .035 * sin(a * 7. + 1.) + .02 * sin(a * 13.) - r; float d = max(ray, c); float g = exp(-pow(r / .42, 2.)) * .55; float t = mix(mix(.86, .42, u), 1., E(c)); return vec2(mix(.5, t, E(d)), max(E(d), g)); }`,
  hit3: `vec2 F(vec2 p) { float d = -1.; for (int i = 0; i < 3; i++) { float f = float(i); vec2 q = rot(.62 + f * 1.09 + .2 * h11(f)) * p; float l = i == 0 ? .99 : mix(.6, .86, h11(f + 3.)), w = i == 0 ? .16 : .1; d = max(d, w * pow(max(0., 1. - abs(q.x) / l), 1.15) - abs(q.y + .05 * q.x * q.x)); } float r = length(p); for (int i = 0; i < 9; i++) { float f = float(i), a = h11(f + 7.) * TAU; vec2 c = vec2(cos(a), sin(a)) * mix(.4, .85, h11(f + 1.)); vec2 q = rot(a) * (p - c); d = max(d, mix(.02, .05, h11(f + 4.)) - abs(q.y) - abs(q.x) * .3); } float g = exp(-r * r * 10.) * .5; return vec2(mix(.48, band(d / .09, .12, .34, .6), E(d)), max(E(d), g)); }`,
  // 刀光：月牙，外沿锋利，里面拖着丝
  // 刀光：一弯占满格子的月牙（开口朝下），两头收尖，外沿一道白刃，里面一层层往后拖的丝
  slash1: `vec2 F(vec2 p) { vec2 q = p - vec2(0., -.5); float r = length(q), a = atan(q.x, q.y) / 1.32; float k = max(0., 1. - a * a); float R = 1.3 - .1 * a * a; float o1 = R - r; float w = .62 * pow(k, .8) * (1. + .18 * a); float d = min(o1, w - o1); if (abs(a) > 1.) d = -1.; float u = o1 / max(w, .01); float st = vn(vec2(u * 15. + 2., a * 1.7 + 3.)), st2 = vn(vec2(u * 34., a * 2.6)); float cut = u - .42 - .62 * st; float al = E(d) * ss(.06, -.03, cut); float t = u < .13 ? 1. : mix(.9, .3, ss(.12, .85, u)) + (st - .5) * .3 + (st2 - .5) * .16; return vec2(t, al); }`,
  slash2: `vec2 F(vec2 p) { float l = max(0., 1. - p.x * p.x); float d = .095 * pow(l, 1.3) * (1. + .5 * p.x) - abs(p.y); for (int i = 0; i < 6; i++) { float f = float(i), y = (h11(f + 2.) - .5) * .66, x0 = (h11(f + 5.) - .5) * .7, ln = mix(.25, .6, h11(f + 9.)); d = max(d, .022 * max(0., 1. - abs(p.x - x0) / ln) - abs(p.y - y)); } float g = exp(-pow(p.y * 5.5, 2.)) * l * .42; return vec2(mix(.46, band(d / .075, .08, .28, .5), E(d)), max(E(d), g)); }`,
  claw: `vec2 F(vec2 p) { float d = -1., m = 0.; for (int i = 0; i < 3; i++) { float f = float(i) - 1.; vec2 q = rot(.42) * (p - vec2(f * .46, -f * .1)); float l = .92 - abs(f) * .12; float u = q.y / l; if (abs(u) > .985) continue; float x = q.x - .16 * (1. - u * u) + .06 * u; float w = .135 * pow(max(0., 1. - u * u), .8) * (.75 + .4 * u); float e = w - abs(x); if (e > d) { d = e; m = x / max(w, .01); } } float n = (vn(p * 14.) - .5) * .02 * ss(-.0, .05, d); float t = .4 + .3 * ss(-.2, .1, -m) + .3 * ss(.04, .075, d); return vec2(t, E(d + n)); }`,
  crack: `vec2 F(vec2 p) { float d = -1.; float r = length(p); for (int i = 0; i < 9; i++) { float f = float(i), a = (f + (h11(f + 3.) - .5) * .7) / 9. * TAU; vec2 q = vec2(0.); float l = mix(.62, .97, h11(f + 6.)); for (int k = 0; k < 6; k++) { float u = float(k) / 6.; float a2 = a + (h11(f * 7. + float(k) * 3.1) - .5) * 1.3; vec2 e = q + vec2(cos(a2), sin(a2)) * l / 6. * 1.12; d = max(d, segT(p, q, e, .062 * (1. - u) + .008, .062 * (1. - u - .166) + .006)); if (k == 2 || k == 3) { float b = a2 + (h11(f + float(k) * 9.) < .5 ? 1. : -1.) * .85; vec2 g = e + vec2(cos(b), sin(b)) * l * .26; d = max(d, segT(p, e, g, .026, .002)); } q = e; } } d = max(d, .13 + .05 * sin(atan(p.y, p.x) * 5.) - r); float al = E(d); float rim = ss(-.05, -.012, d) * (1. - al); return vec2(mix(.62, .1, al), max(al, rim * .75)); }`,
  leaf1: `vec2 F(vec2 p) { float u = (p.y + .95) / 1.9; float cx = .12 * sin(u * 3.); float w = .46 * pow(sin(clamp(u, 0., 1.) * PI), .8) * (1.25 - u * .6); float x = p.x - cx; float d = (u > 0. && u < 1.) ? (w - abs(x)) * .8 : -1.; float v = abs(x) - .012 * (1.4 - u); float sv = abs(fract((p.y - abs(x) * .85) * 4.6) - .5) / 4.6; float t = x < 0. ? .66 : .46; t = mix(t, .88, E(-v)); t = mix(t, x < 0. ? .8 : .34, ss(.012, .004, sv) * E(d - .04)); t = mix(t, .3, ss(.025, .005, d)); return vec2(t, E(d)); }`,
  leaf2: `vec2 F(vec2 p) { float d = -1., best = 0., vv = 9.; for (int i = 0; i < 5; i++) { float f = float(i) - 2.; float a = f * .62 + PI / 2.; vec2 e = vec2(cos(a), sin(a)), q = p - vec2(0., -.42); float x = dot(q, e), y = dot(q, vec2(-e.y, e.x)); float l = 1.28 - abs(f) * .3; float u = x / l; float w = .235 * pow(sin(clamp(u, 0., 1.) * PI), .75) * (1.1 - .2 * abs(f)) * (1. + .16 * abs(sin(u * 11.))); float z = (u > 0. && u < 1.) ? w - abs(y) : -1.; if (z > d) { d = z; best = y; } vv = min(vv, u > 0. && u < .86 ? abs(y) : 9.); } d = max(d, .022 - seg(p, vec2(0., -.45), vec2(.05, -.97))); float t = best < 0. ? .42 : .64; t = mix(t, .88, ss(.018, .008, vv)); t = mix(t, .3, ss(.025, .006, d)); return vec2(t, E(d)); }`,
  petal1: `vec2 F(vec2 p) { float u = (p.y + .9) / 1.75; float w = .56 * pow(max(0., sin(pow(clamp(u, 0., 1.), 1.35) * PI * .93 + .02)), .85); float d = (u > 0. && u < 1.) ? w - abs(p.x) : -1.; float n = .17 - length((p - vec2(0., .97)) * vec2(.8, 1.)); d = min(d, -n); float t = .56 + .34 * ss(.2, .95, u) - .12 * ss(.0, .25, p.x); t = mix(t, .96, ss(.03, .012, d) * .6); t -= .1 * ss(.5, .0, u); return vec2(t, E(d * .8)); }`,
  petal2: `vec2 F(vec2 p) { p = rot(.5) * p; p.y += .25 * p.x * p.x * 1.6 - .14; float u = (p.x + .92) / 1.84; float w = .3 * pow(sin(clamp(u, 0., 1.) * PI), .7) * (.7 + .6 * u); float d = (u > 0. && u < 1.) ? w - abs(p.y) : -1.; float t = p.y > .04 * sin(u * 5.) ? .86 : .56; t = mix(t, .42, ss(.03, .008, d)); return vec2(t, E(d * .85)); }`,
  // 藤：一根卷起来的须子带几片叶
  vine: `vec2 F(vec2 p) { float d = -1., lf = -1., sh = 0., ly = 0.; vec2 q = vec2(-.72, -.98); for (int i = 1; i <= 46; i++) { float u = float(i) / 46.; vec2 e; if (u < .5) { float k = u * 2.; e = vec2(-.72 + .9 * k * k, -.98 + 1.5 * k); } else { float a = (u - .5) * 2.; float R = .46 * (1. - a * .82), t = .12 - a * 8.2; t = -t; e = vec2(-.28, .52) + vec2(cos(t), sin(t)) * R; } float w = mix(.11, .03, u); float s = segT(p, q, e, w, w); if (s > d) { d = s; vec2 dr = normalize(e - q + .0001); sh = dot(p - q, vec2(-dr.y, dr.x)) / w; }
      if (i == 6 || i == 12 || i == 19) { float sd = i == 12 ? -1. : 1.; vec2 g = normalize(vec2(sd * .9, i == 19 ? -.25 : .35)); vec2 z = p - e; float x = dot(z, g), y = dot(z, vec2(-g.y, g.x)); float uu = x / .56; float ww = .17 * pow(sin(clamp(uu, 0., 1.) * PI), .8); float l = uu > 0. && uu < 1. ? ww - abs(y) : -1.; if (l > lf) { lf = l; ly = y * sd; } } q = e; }
    float t = sh > .1 ? .68 : .4; float al = E(d); if (lf > d && lf > 0.) { t = ly > 0. ? .74 : .5; t = mix(t, .9, ss(.02, .008, abs(ly))); t = mix(t, .3, ss(.022, .006, lf)); al = E(lf); } return vec2(t, max(al, E(d))); }`,
  feather: `vec2 F(vec2 p) { p = rot(.35) * p; float u = (p.y + .98) / 1.96; float cx = .16 * sin(u * 2.6) - .08; float x = p.x - cx; float w = .3 * pow(max(0., sin(pow(clamp(u - .14, 0., 1.) / .86, .75) * PI)), .62); float bb = (p.y - abs(x) * 1.15) * 9.; float br = fract(bb); float nt = h11(floor(bb) + (x > 0. ? 50. : 0.)); float d = u > .14 && u < 1. ? (nt > .78 ? w * .74 : w) - abs(x) : -1.; float q = u > 0. && u < .97 ? .022 * (1.3 - u) - abs(x) : -1.; float t = (x < 0. ? .82 : .62) - .16 * ss(.86, .98, br); t = mix(t, .98, E(q)); t = mix(t, t - .18, ss(.75, .95, u)); return vec2(t, max(E(d * .7), E(q))); }`,
  // 鬼火：往上飘的一缕，头上打卷
  wisp1: `vec2 F(vec2 p) { float u = (p.y + .95) / 1.82; float cx = .3 * sin(u * 4.2 + .6) * (.35 + u * .75) * (1. - .35 * u) - .02; float w = .34 * pow(max(0., 1. - u), .8) * ss(-.02, .2, u); float d = (u > -.02 && u < 1.) ? w - abs(p.x - cx) * .9 : -1.; float b = .36 - length((p - vec2(.06, -.56)) * vec2(1., 1.1)); d = smax(d, b, .1); d += (fbm(p * 4.) - .5) * .05; float k = d / .3; return vec2(band(k, .26, .6, .95), max(E(d), ss(-.2, 0., d) * .35)); }`,
  wisp2: `vec2 F(vec2 p) { vec2 q = p + (vec2(fbm(p * 1.9 + 4.), fbm(p * 1.9 + 20.)) - .5) * .75; float r = length(q), a = atan(q.y, q.x); float s = fract((a - log(r + .12) * 2.1) / TAU * 2.); float e = 1. - abs(s - .5) * 2.; float w = mix(.72, .16, r); float d = e - (1. - w); float al = ss(0., .1, d) * ss(.92, .5, length(p)); return vec2(.3 + .5 * ss(.12, .5, d) * ss(.9, .3, r), al); }`,
  eye: `vec2 F(vec2 p) { p *= 1.12; float y = p.y + .12 * p.x; float l = max(0., 1. - p.x * p.x); float up = .5 * pow(l, .72) + .1 * p.x * l, lo = .34 * pow(l, 1.1); float d = min(up - y, lo + y); d = min(d, (1. - abs(p.x)) * .5); float r = length(p - vec2(0., .03)); float sl = .085 * pow(max(0., 1. - pow(abs(p.y - .03) / .34, 2.)), .8) - abs(p.x); float t = .3; t = mix(t, .62, E(.36 - r)); t = mix(t, .82, E(.22 - r)); t = mix(t, 0., E(sl)); t = mix(t, 1., E(.07 - length(p - vec2(-.15, .17)))); t = mix(t, 1., ss(.06, .035, d)); float g = ss(-.3, 0., d) * .6; return vec2(E(d) > .5 ? t : .5, max(E(d), g * g)); }`,
  void: `vec2 F(vec2 p) { float r = length(p), a = atan(p.y, p.x); float n = fbm(vec2(cos(a), sin(a)) * 2.4 + r * 2.); float R = .54 + (n - .5) * .24; float arms = fract((a + r * 4.5) / TAU * 5.); float ar = 1. - abs(arms - .5) * 2.; float arm = ss(.4 + r * .42, .5 + r * .42, ar) * ss(1., .7, r); float hole = E(R - r); float rim = exp(-pow((r - R) / .045, 2.)); float t = mix(mix(.42, .03, hole * ss(.02, .12, R - r)), .85, rim); return vec2(t, max(hole, max(arm * .95, rim * .95))); }`,
  // 法阵：全是「回声」的花样——声波带、叠起来的弧、贝壳的螺旋、往外走的箭头。没有字，也没有任何宗教、神秘学的图形
  circle1: ringy(`d = max(d, .014 - abs(r - .965)); d = max(d, .01 - abs(r - .925)); d = max(d, .012 - abs(r - .66)); float am = .058 * (.55 + .45 * sin(a * 4.)); float w = .793 + am * sin(a * 20.); d = max(d, .014 - abs(r - w) / sqrt(1. + pow(am * 20. / r * cos(a * 20.), 2.))); for (int i = 0; i < 8; i++) { float t = float(i) / 8. * TAU + PI / 8.; float l = length(p - vec2(cos(t), sin(t)) * .793); d = max(d, .034 - l); d = max(d, .008 - abs(l - .062)); } float tk = abs(fract(a / TAU * 72.) - .5) / 72. * TAU * r; float lg = mod(floor(a / TAU * 72.), 6.) < .5 ? .07 : .03; d = max(d, min(.007 - tk, min(r - (.66 - lg), .66 - r)));`),
  circle2: ringy(`float sp = fract((a + log(max(r, .02)) * 1.25) / TAU * 16.); float la = abs(sp - .5) / 16. * TAU * r * .62; d = max(d, min((.0135 - la), min(r - .34, .86 - r))); float sq = fract((a - log(max(r, .02)) * 1.25) / TAU * 8. + .5); float lb = abs(sq - .5) / 8. * TAU * r * .62; d = max(d, min(.009 - lb, min(r - .34, .62 - r))); d = max(d, .014 - abs(r - .955)); d = max(d, .01 - abs(r - .86)); d = max(d, .012 - abs(r - .34)); d = max(d, .007 - abs(r - .62)); for (int i = 0; i < 16; i++) { float t = (float(i) + .5) / 16. * TAU; vec2 c = vec2(cos(t), sin(t)); vec2 q = vec2(dot(p, c) - .905, dot(p, vec2(-c.y, c.x))); d = max(d, .019 - length(q * vec2(.6, 1.))); } float lr = log(max(r, .001) / .02) / log(1.9); float se = .5 - abs(fract(a / TAU - lr) - .5); d = max(d, min((.13 - se) * r * .6, min(.27 - r, r - .02)));`),
  circle3: ringy(`float n = 12., s = fract(a / TAU * n + .5) - .5; float y = s / n * TAU * r; d = max(d, min(.02 - abs(r - .84 + abs(y) * .9) * .75, .14 - abs(y))); d = max(d, min(.013 - abs(r - .74 + abs(y) * .9) * .75, .1 - abs(y))); float sg = fract(a / TAU * 4. + .1); d = max(d, min(.017 - abs(r - .955), min(sg, .72 - sg) * r)); float s2 = fract(a / TAU * 4. + .55); d = max(d, min(.013 - abs(r - .54), min(s2, .6 - s2) * r)); d = max(d, .009 - abs(r - .6)); for (int i = 0; i < 4; i++) { float t = (float(i) + .86) / 4. * TAU - .21; d = max(d, .032 - length(p - vec2(cos(t), sin(t)) * .955)); }`),
  circle4: ringy(`for (int i = 0; i < 5; i++) { float t = float(i) / 5. * TAU + PI / 2.; vec2 c = vec2(cos(t), sin(t)); vec2 q = p - c * .36; float qa = atan(dot(q, vec2(-c.y, c.x)), dot(q, c)), qr = length(q); for (int k = 0; k < 4; k++) { float R = .15 + .12 * float(k); d = max(d, min(.016 - .002 * float(k) - abs(qr - R), (.6 - .03 * float(k) - abs(qa)) * qr)); } d = max(d, .038 - length(q)); } d = max(d, .012 - abs(r - .26)); d = max(d, .007 - abs(r - .22)); d = max(d, .01 - abs(r - .965));`),
  // 一摊黏糊糊的
  goo: `vec2 F(vec2 p) { float d = .42 - length((p - vec2(0., .12)) * vec2(.82, 1.1)); for (int i = 0; i < 11; i++) { float f = float(i), a = f / 11. * TAU + h11(f) * .4, l = mix(.45, .84, h11(f + 3.)); vec2 c = vec2(cos(a), sin(a) * .8) * l + vec2(0., .06); d = smax(d, mix(.07, .17, h11(f + 7.)) - length(p - c), .22); } for (int i = 0; i < 4; i++) { float f = float(i), x = -.48 + f * .31, l = mix(-.5, -.92, h11(f + 12.)); d = smax(d, .07 - seg(p, vec2(x, 0.), vec2(x, l)), .16); d = smax(d, .1 - length(p - vec2(x, l + .04)), .06); } float t = .5 - .16 * ss(.0, -.5, p.y); t = mix(t, .74, ss(.085, .05, d) * ss(-.4, .3, p.y - p.x * .5)); float hl = max(.06 - length((p - vec2(-.22, .34)) * vec2(.5, 1.2)), .04 - length(p - vec2(.2, .3))); t = mix(t, 1., E(hl)); t = mix(t, .26, ss(.03, .01, d) * ss(.2, -.2, p.y)); return vec2(t, E(d)); }`,
  scale: `vec2 F(vec2 p) { float u = (p.y + .92) / 1.84; float w = u < .42 ? .78 * pow(max(u, 0.) / .42, .62) : .78 * pow(max(0., 1. - pow((u - .42) / .62, 2.6)), .6); float d = u > 0. && u < 1.04 ? (w - abs(p.x)) * .8 : -1.; d = min(d, .9 - p.y); float t = p.x < 0. ? .62 : .42; t += .16 * ss(.3, 1., u); t = mix(t, .95, ss(.03, .012, abs(p.x)) * .8 * ss(.06, .12, d)); t = mix(t, .28, ss(.02, .008, abs(d - .13))); t = mix(t, .88, ss(.035, .012, d)); return vec2(t, E(d)); }`,
  // —— 合同以外自己加的几样 ——
  ring: `vec2 F(vec2 p) { float r = length(p), a = atan(p.y, p.x); float w = .075 * (.55 + .75 * vn(vec2(cos(a), sin(a)) * 2.6 + 5.)); float d = w - abs(r - .86 + w * .4); float in1 = ss(.35, .86, r) * E(.86 - r) * .3; float st = pow(vn(vec2((a + PI) / TAU * 60., 3.)), 2.5) * ss(.45, .84, r) * E(.84 - r) * .7; return vec2(mix(.45, band(d / .06, .0, .25, .5), E(d)), max(E(d), max(in1, st))); }`,
  shadow: `vec2 F(vec2 p) { return vec2(0., pow(ss(1., .0, length(p)), 1.3)); }`,
  glow: `vec2 F(vec2 p) { float r = length(p); return vec2(.5 + .3 * ss(.5, 0., r), pow(max(0., 1. - r), 2.1)); }`,
  speed: `vec2 F(vec2 p) { float r = length(p), a = (atan(p.y, p.x) + PI) / TAU * 46.; float i = floor(a), f = abs(fract(a) - .5); float l0 = mix(.42, .72, h11(i + 1.)); float w = mix(.1, .42, pow(h11(i + 5.), 2.)) * ss(l0, 1., r); float d = (w - f) * r * .13 - .012 * ss(l0 + .06, l0, r); return vec2(.8, E(d) * ss(.98, .9, r) * step(.25, h11(i + 9.))); }`,
  chip: `vec2 F(vec2 p) { p = p * 1.2 + vec2(.04, .06); float d = min(min(p.y + .55, .62 - p.x * .9 - p.y * .75), .62 + p.x * 1.15 - p.y * .5); float t = p.x + p.y * .3 < .06 ? .74 : .4; t = mix(t, 1., ss(.07, .03, d) * .5); return vec2(t, E(d * .7)); }`,
  ripple: `vec2 F(vec2 p) { float r = length(p), a = atan(p.y, p.x), d = -1.; for (int i = 0; i < 3; i++) { float f = float(i), R = .92 - f * .25; float w = (.05 - .01 * f) * (.35 + .8 * vn(vec2(cos(a), sin(a)) * 2.2 + f * 7.)); d = max(d, w - abs(r - R)); } return vec2(.55 + .4 * ss(.0, .02, d), max(E(d), ss(1., .2, r) * .14)); }`,
};
const NAMES = Object.keys(A);   // 按这个顺序排进格子

(async () => {
  const br = await L.launch(), p = await br.newPage();
  p.on('console', m => { if (m.type() === 'error') console.log('[页面]', m.text().slice(0, 900)); });
  await p.setContent('<!doctype html>');
  const jobs = NAMES.map(n => {
    const a = A[n];
    if (a.gl3) {   // 翻页动画里的一帧：轮廓场切成干脆的边
      const tone = a.gl3[3] === 'sm' ? '.1 + .86 * pow(dot(n, normalize(vec3(-.45, .8, .5))) * .5 + .5, 1.5)' : 'tone(p, n, -dep)';
      const fs0 = SHADER[a.gl3[0]].replace('o = vec4(vec3(clamp(tone(p, n, -dep), 0., 1.)), a);', 'o = vec4(vec3(clamp(' + tone + ', 0., 1.)), smoothstep(.46, .54, a));');
      return { n, fs: fs0, T: a.gl3[1], F: a.gl3[2] };
    }
    return { n, fs: LIB + a, T: 0, F: 0 };
  });
  if (jobs.length > 64) throw new Error('放不下：' + jobs.length);
  const r = await p.evaluate(async jobs => {
    const C = 1024, gl = document.createElement('canvas').getContext('webgl2', { alpha: true, premultipliedAlpha: false }), bad = [];
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = f => { const o = gl.createProgram(); gl.attachShader(o, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }')); gl.attachShader(o, sh(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(o, 0, 'a'); gl.linkProgram(o); if (!gl.getProgramParameter(o, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(o)); return o; };
    const rt = s => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, s, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const cell = rt(C), out = rt(2048);
    // 4×4 平均缩到 256：明暗按透明度加权（透明的地方不把边拉黑）；完全透明的给附近的明暗
    const Q = prog('#version 300 es\nprecision highp float; uniform sampler2D t; uniform vec2 O; out vec4 o; void main() { ivec2 q = ivec2(gl_FragCoord.xy - O) * 4; vec4 s = vec4(0.); vec3 m = vec3(0.); for (int i = 0; i < 16; i++) { vec4 c = texelFetch(t, q + ivec2(i % 4, i / 4), 0); s += vec4(c.rgb * c.a, c.a); m += c.rgb; } o = vec4(s.a > .02 ? s.rgb / s.a : m / 16., s.a / 16.); }');
    for (let i = 0; i < jobs.length; i++) {
      const j = jobs[i]; let P;
      try { P = prog(j.fs); } catch (e) { bad.push(j.n + ': ' + e.message); continue; }
      const u = k => gl.getUniformLocation(P, k);
      gl.useProgram(P); gl.bindFramebuffer(gl.FRAMEBUFFER, cell.f); gl.viewport(0, 0, C, C);
      gl.uniform2f(u('O'), 0, 0); gl.uniform1f(u('CS'), C); gl.uniform1f(u('T'), j.T); gl.uniform1f(u('F'), j.F);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
      const x = (i % 8) * 256, y = (7 - Math.floor(i / 8)) * 256;
      gl.useProgram(Q); gl.bindFramebuffer(gl.FRAMEBUFFER, out.f); gl.viewport(x, y, 256, 256); gl.uniform2f(gl.getUniformLocation(Q, 'O'), x, y); gl.bindTexture(gl.TEXTURE_2D, cell.t); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteProgram(P); await new Promise(r => setTimeout(r, 2));
    }
    const px = new Uint8Array(2048 * 2048 * 4); gl.readPixels(0, 0, 2048, 2048, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let s = ''; for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode.apply(null, px.subarray(i, i + 32768));
    const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    return { b64: btoa(s), bad };
  }, jobs);
  r.bad.forEach(b => { console.log('着色器不对', b.slice(0, 500)); process.exitCode = 1; });
  fs.mkdirSync(OUT, { recursive: true });
  const raw = path.join(os.tmpdir(), 'echo-atlas-' + process.pid + '.raw'), out = path.join(OUT, 'atlas.webp');
  fs.writeFileSync(raw, Buffer.from(r.b64, 'base64'));
  const w = spawnSync('python', [path.join(__dirname, 'bake-webp.py'), raw, '2048', out, opt.q, '92', opt.prev], { encoding: 'utf8' });
  fs.unlinkSync(raw);
  if (w.status) { console.log('FAIL', w.stderr); process.exit(1); }
  const map = {}; NAMES.forEach((n, i) => { map[n] = [i % 8, Math.floor(i / 8)]; });
  fs.writeFileSync(path.join(OUT, 'atlas.json'), '{\n' + NAMES.map(n => ' ' + JSON.stringify(n) + ': ' + JSON.stringify(map[n])).join(',\n') + '\n}\n');
  console.log('图集', NAMES.length, '样', (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
  await br.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
