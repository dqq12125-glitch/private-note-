// 回声岛 · 烘翻页动画（对战第三版，BATTLE.md §5、§6）：真显卡的无头浏览器里用体积噪声着色器一帧一帧画，
// 拼成 6×6 = 36 帧的图集，存到 assets/fx/flip-<名字>.webp。全部是这里写的着色器算出来的，没有别人的素材。
// 爆炸、浓烟两张大的存 1024×1024（精致档用原图）；别的五张哪一档都只用一半，直接存 512×512（battle-fx-kit.js 的 halfOf）
//
// 用法：node tools/battle/bake.js [boom,smoke,…|all] [--q 质量] [--prev 目录]
//   --prev：顺便把每一张按游戏里的上色办法放大涂好存成 jpg，给人看（不进仓库）
//
// 图里存的不是「画好的颜色」，是两张柔和的场（battle-fx-kit.js 的 FLIP_FS 在游戏里再切成干脆的色块）：
//   R = G = B  明暗 / 冷热，0 最暗 … 1 最亮。爆炸特别一点：0–.32 是烟（暗面到亮面），.36–1 是火（深红到白热）
//   A          离轮廓多远：.5 正好是轮廓线，往里到 1、往外到 0。放大几倍以后边缘还是干脆的，两帧之间混合也不会重影，抬高门槛就是「被啃掉」
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
const L = require('../look/lib.js');
const argv = process.argv.slice(2), opt = { q: '82', aq: '70' }; let names = '';
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else names = argv[i];
const OUT = path.join(L.ROOT, 'assets', 'fx'), PY = path.join(__dirname, 'bake-webp.py');

const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform float T; uniform float F; uniform vec2 O; uniform float CS;   // T 这一帧在整段里的位置 0–1，F 第几帧，O 这一格的左下角，CS 一格多少像素
out vec4 o;
#define PI 3.14159265
float h11(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h31(float n) { return vec3(h11(n + 1.7), h11(n + 5.3), h11(n + 9.1)); }
float vn3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm3(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn3(p); p = p * 2.03 + 11.7; a *= .5; } return s; }
// 一团一团鼓起来的噪声（云、烟的轮廓）：圆的朝外、缝朝里
float billow(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 3; i++) { s += a * (1. - abs(vn3(p) * 2. - 1.)); p = p * 2.1 + 7.3; a *= .5; } return s; }
// 圆鼓鼓的云朵噪声：每个小格里一颗球，球面朝外、球和球之间是缝（0 缝 … 1 球顶）。m = 动画用的偏移
float puffs(vec3 p) { vec3 i = floor(p), f = fract(p); float m = 1.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z), c = i + g; vec3 r = g + .5 + (vec3(h13(c), h13(c + 19.1), h13(c + 47.3)) - .5) * .8 - f; m = min(m, dot(r, r)); } return 1. - m; }
float puff2(vec3 p) { return puffs(p) * .7 + puffs(p * 2.15 + 9.3) * .3; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float cap(vec3 p, vec3 a, vec3 b, float ra, float rb) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0., 1.); return length(pa - ba * h) - mix(ra, rb, h); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float eo(float k) { k = clamp(k, 0., 1.); return 1. - pow(1. - k, 3.); }
float ss(float a, float b, float x) { return smoothstep(a, b, x); }
`;
// 3D 的：各自写 float map(vec3 p) 和 float tone(vec3 p, vec3 n, float depth)，这里负责照着走光线、算轮廓场
const MARCH = (tilt, wide) => `
vec3 nrm(vec3 p) { vec2 e = vec2(.006, 0.); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
void main() {
  vec2 uv = (gl_FragCoord.xy - O) / CS * 2. - 1.;
  vec3 ro = vec3(uv, 2.4), rd = vec3(0., 0., -1.);
  ro.yz = rot(${tilt}) * ro.yz; rd.yz = rot(${tilt}) * rd.yz;
  float t = .6, md = 9., mt = 0.; bool hit = false;
  for (int i = 0; i < 90; i++) { float d = map(ro + rd * t); if (d < md) { md = d; mt = t; } if (d < .002) { hit = true; break; } t += max(d * .62, .004); if (t > 4.2) break; }
  vec3 p = ro + rd * mt; float dep = 0.;
  if (hit) { for (int i = 1; i <= 22; i++) dep = min(dep, map(p + rd * float(i) * .05)); md = dep; }
  vec3 n = nrm(p);
  float edge = ss(1., .9, max(abs(uv.x), abs(uv.y)));   // 贴近格子边的压成空的：不串到隔壁那一帧
  float a = clamp(.5 - md / ${wide}, 0., 1.) * edge;
  o = vec4(vec3(clamp(tone(p, n, -dep), 0., 1.)), a);
}`;
// 平面的：各自写 void field(vec2 p, out float d, out float tone)，d 往里为正
const FLAT = wide => `
void main() {
  vec2 uv = (gl_FragCoord.xy - O) / CS * 2. - 1.; float d, tn; field(uv, d, tn);
  float edge = ss(1., .9, max(abs(uv.x), abs(uv.y)));
  o = vec4(vec3(clamp(tn, 0., 1.)), clamp(.5 + d / ${wide}, 0., 1.) * edge);
}`;
const LGT = 'normalize(vec3(-.45, .8, .5))';

const FX = {
  // 爆炸：一堆往外冲的火球先白后黄后红；外皮先冷成烟，火只剩在缝里一条条的，最后一团一团往上散开、缩没
  boom: HEAD + `
const int N = 28; vec4 B[N];
void setup() {
  for (int i = 0; i < N; i++) { float f = float(i); vec3 r = h31(f * 3.1 + 2.);
    float a = f * 2.39996, y = mix(-.9, 1., (f + .5) / float(N)); float q = sqrt(max(0., 1. - y * y));
    vec3 d = normalize(vec3(cos(a) * q, y, sin(a) * q) + (r - .5) * .6);
    float e = eo(T * (1.6 + .8 * r.x)); float R = mix(.2, .7, r.y * r.y * .6 + .4 * r.y) * e;
    vec3 c = d * R * vec3(1.06, .9, 1.) * (1. + .16 * T); c.y += .2 * T * T + .1 * r.z * T - .05;
    float s = mix(.3, .16, r.y) * mix(.85, 1.15, r.z) * (.5 + .72 * eo(T * 3.4));
    s *= 1. - ss(.5 + .34 * r.x, 1.03, T);           // 各自在不同时候缩没
    B[i] = vec4(c, s); } }
float base(vec3 p) { float d = 9.; for (int i = 0; i < N; i++) if (B[i].w > .01) d = smin(d, length(p - B[i].xyz) - B[i].w, .05); return d; }
float crev(vec3 p) { return puff2(p * 3.1 * (1.2 - .4 * T) - normalize(p + .001) * T * .9 + vec3(0., -T * .7, 3.)); }
float map(vec3 p) { float d = base(p); if (d > .24) return d - .12; return d - (crev(p) - .5) * mix(.2, .12, T); }
float tone(vec3 p, vec3 n, float dep) {
  float c = crev(p), l = dot(n, ${LGT}) * .5 + .5, r = length(p - vec3(0., .1 * T, 0.));
  float heat = 1.52 - T * 1.75 + (.66 - c) * (.35 + 2.1 * T) - r * (.3 + .1 * T) + dot(n, normalize(vec3(-.25, -.55, .6))) * .3 * ss(.08, .3, T) - .1;
  heat = mix(1.2, heat, ss(.02, .12, T)); heat = min(heat, 1.3 - .75 * ss(.4, .7, T));
  float smoke = .03 + .3 * pow(l, 1.3) * ss(.2, .6, c);
  return mix(smoke, .36 + .64 * clamp(heat, 0., 1.), ss(-.02, .05, heat));
}` ,
  // 浓烟：一颗颗圆鼓鼓的球叠成的云团（和贴图里的 puff 一个画法），从一小团滚着往上长大，翻卷，最后一颗颗散开
  smoke: HEAD + `
const int N = 36; vec4 B[N];
void setup() { for (int i = 0; i < N; i++) { float f = float(i); vec3 r = h31(f * 5.7 + 11.);
    float a = f * 2.39996 + T * (r.x - .5) * 2.2, k = (f + .5) / float(N), e = eo(T * 1.15), y = mix(-.4, .5, r.y);
    float wide = mix(.34, .62, sin(clamp((y + .4) / .9, 0., 1.) * 2.4 + .3));
    vec3 c = vec3(cos(a) * wide * sqrt(k), y * (.35 + .75 * e) - .2 * (1. - e) + .16 * T, sin(a) * wide * .8 * sqrt(k)) * vec3(.28 + .74 * e, 1., .28 + .74 * e);
    float s = mix(.13, .29, r.z * r.z) * (.42 + .74 * eo(T * 2.)); s *= 1. - ss(.45 + .42 * r.x, 1.04, T);
    B[i] = vec4(c * (1. + .2 * ss(.5, 1., T)), s); } }
float base(vec3 p) { float d = 9.; for (int i = 0; i < N; i++) if (B[i].w > .01) d = smin(d, length(p - B[i].xyz) - B[i].w, .016); return d; }
float map(vec3 p) { float d = base(p); if (d > .2) return d - .04; return d - (vn3(p * 3.4 + vec3(0., -T * 2., 8.)) - .5) * .02; }
float tone(vec3 p, vec3 n, float dep) { float l = dot(n, ${LGT}) * .5 + .5; float u = length(p.xy - vec2(-.1, .2)); return .02 + .84 * pow(l, 1.5) + .16 * p.y - .1 * u; }`,
  // 扬尘：贴着地往四面推开的一圈圆鼓鼓的土（底边在格子高 25% 处），前面几团大、后面几团小
  dust: HEAD + `
const int N = 38; vec4 B[N]; const float Y0 = -.5;
void setup() { for (int i = 0; i < N; i++) { float f = float(i); vec3 r = h31(f * 4.3 + 23.);
    float a = (f + (r.x - .5) * .9) / float(N) * 6.2831, e = eo(T * 1.3), R = (.08 + .68 * e) * mix(.55, 1.04, r.y);
    float s = mix(.075, .21, r.z * r.z) * (.5 + .8 * eo(T * 2.8)); s *= 1. - ss(.25 + .5 * r.x, 1.04, T);
    B[i] = vec4(cos(a) * R, Y0 + s * .5 + (.42 * r.y * r.y + .05) * eo(T * .9) * (1. - .3 * abs(cos(a))), sin(a) * R * .85, s); } }
float base(vec3 p) { float d = 9.; for (int i = 0; i < N; i++) if (B[i].w > .008) d = smin(d, length(p - B[i].xyz) - B[i].w, .014); return d; }
float map(vec3 p) { float d = base(p); if (d < .2) d -= (vn3(p * 4. + vec3(5., -T * 2., 2.)) - .5) * .02; else d -= .04; return max(d, Y0 - .03 - p.y); }
float tone(vec3 p, vec3 n, float dep) { float l = dot(n, ${LGT}) * .5 + .5; return .08 + .84 * pow(l, 1.3); }`,
  // 水花：一圈薄薄的水冠弹起来、往外翻，边上一根根水指头甩出水珠，中间再顶出一根水柱，全部按抛物线落回去（底边在格子高 14% 处）
  splash: HEAD + `
const float Y0 = -.72; const int D = 44; vec4 DR[D]; float gR, gB, gC, gCH, gH, gW;
float fing(float a) { float s = a / 6.2831853 * 11. + .3 * sin(a * 3.), i = floor(s), f = fract(s); float r = h11(mod(i, 11.) + 3.); float k = 1. - abs(f - .5) * 2.; return mix(.5, 1., r) * pow(k, 1.4) + .12 * sin(a * 2. + 1.); }
void setup() { float t = T * 1.1;
  for (int i = 0; i < D; i++) { float f = float(i); vec3 r = h31(f * 7.7 + 31.); float a = f * 2.39996; vec3 d = vec3(cos(a), 0., sin(a));
    float vy = mix(2.2, 4.2, r.y), vr = mix(.35, 1.15, r.z); float y = vy * t - 2.95 * t * t; float far = min(.2 + vr * t, .84);
    DR[i] = vec4(d * far + vec3(0., Y0 + min(y, 1.5), 0.), y < 0. ? 0. : mix(.02, .062, r.x * r.x) * ss(.02, .1, T) * (1. - ss(.72, 1., T))); }
  gR = .14 + .56 * eo(T * 1.35); gB = .07 * ss(0., .06, T) * (1. - ss(.35, .98, T));
  gH = 1.16 * sin(clamp(T * 1.7 + .06, 0., 1.) * PI * .93) * ss(0., .08, T) * (1. - ss(.62, .97, T)); gW = mix(.075, .012, ss(.1, .62, T));
  float u = clamp((T - .24) / .66, 0., 1.); gCH = sin(u * PI) * .92; gC = .085 * sin(u * PI); }
float map(vec3 p) { float d = 9., h = p.y - Y0, rr = length(p.xz), a = atan(p.z, p.x);
  if (gH > .02) { float u = clamp(h / max(gH, .05), 0., 1.2), R = gR * (.5 + .42 * u * u) + .03 * sin(a * 7. + h * 6.);
    float top = gH * (.42 + .58 * fing(a)); float w = gW * (1. - .35 * u) + .035 * ss(.16, 0., abs(h - top)) * ss(0., .2, T);   // 水边一圈厚一点
    float wall = (abs(rr - R) - w) * .62; d = smin(d, max(wall, (h - top) * .62), .05); }
  if (gC > .004) { d = smin(d, cap(p, vec3(0., Y0, 0.), vec3(.02, Y0 + gCH, 0.), gC * 1.7, gC * .6), .16); d = smin(d, length(p - vec3(.02, Y0 + gCH + .07, 0.)) - gC * 1.3, .05); }
  if (gB > .004) { vec2 q = vec2(rr - gR * 1.12, h); d = smin(d, length(q * vec2(.75, 1.4)) - gB, .1); if (T < .4) d = smin(d, (length(vec3(p.x, h * 6., p.z)) - gR * (1. - 1.7 * ss(.15, .4, T))) * .3, .08); }
  for (int i = 0; i < D; i++) if (DR[i].w > .004) d = smin(d, length(p - DR[i].xyz) - DR[i].w, .03);
  d -= (vn3(p * 6. + vec3(0., -T * 6., 0.)) - .5) * .03;
  return max(d, Y0 - .05 - p.y); }
float tone(vec3 p, vec3 n, float dep) { vec3 v = vec3(0., .2, .98); float f = 1. - max(0., dot(n, v)); float s = pow(max(0., dot(n, normalize(${LGT} + v))), 34.);
  float l = dot(n, ${LGT}) * .5 + .5; float st = vn3(vec3(atan(p.z, p.x) * 7., p.y * 1.6 - T * 3., 3.));   // 往上的水纹
  return .14 + .4 * l + .42 * pow(f, 2.2) + s * .9 + .2 * ss(Y0 + .1, Y0 + 1., p.y) + .26 * (st - .5); }`,
  // 冰爆：一簇冰锥一下子顶出来，停住，碎成小片飞开
  frost: HEAD + `
const int N = 34; const int M = 17; vec4 D[N]; vec3 C[N]; vec3 S[N];
void setup() { float up = eo(T * 5.5), br = ss(.46, 1., T);
  for (int i = 0; i < N; i++) { float f = float(i); vec3 r = h31(f * 8.3 + 17.); float a = f * 2.39996, y = mix(-.3, 1., (f + .5) / float(M)), q = sqrt(max(0., 1. - y * y));
    vec3 d = normalize(vec3(cos(a) * q, y * 1.1 + .16, sin(a) * q * .9) + (r - .5) * .34);
    float len = mix(.42, .98, r.y * r.y * .7 + .3 * max(y, 0.)) * up * (1. - .75 * br), w = mix(.07, .14, r.z) * (.4 + .6 * up) * (1. - br * mix(.55, 1.02, r.x));
    if (i >= M) { d = normalize(h31(f * 2.9) - .5 + vec3(0., .25, 0.)); len = mix(.06, .14, r.y) * ss(.3, .5, T) * (1. - ss(.75, 1., T)); w = len * .42; float far = mix(.2, .95, r.z) * eo((T - .34) * 1.6); C[i] = d * (.2 + far * .7) + vec3(0., .1 - .5 * br * br * r.x, 0.); D[i] = vec4(normalize(d + (r - .5) * 2.), a); S[i] = vec3(len, w, r.x * 6.); continue; }
    C[i] = d * (len * .62 + br * mix(.16, .62, r.y)) + vec3(0., -.22 - .16 * br * br, 0.); D[i] = vec4(d, a); S[i] = vec3(len * .52, w, r.x * 6.); } }
// 两头尖的六棱柱：侧面 6 个平面 + 尖头
float shard(vec3 p, vec3 d, vec3 s) { vec3 u = normalize(cross(d, vec3(.31, .22, .93))), v = cross(d, u); float h = dot(p, d); vec2 q = vec2(dot(p, u), dot(p, v)); q = rot(s.z) * q;
  float m = 0.; for (int k = 0; k < 3; k++) { float a = float(k) * PI / 3.; m = max(m, abs(dot(q, vec2(cos(a), sin(a))))); }
  float tip = (h > 0. ? h / s.x : -h / (s.x * .7)); float w = s.y; return max(m - w, (m + (tip - .42) / .58 * w) - w) * .8; }
float map(vec3 p) { float d = 9.; for (int i = 0; i < N; i++) if (S[i].y > .005) d = min(d, shard(p - C[i], D[i].xyz, S[i])); return d; }
float tone(vec3 p, vec3 n, float dep) { float l = dot(n, ${LGT}) * .5 + .5; float r = length(p); float f = pow(1. - max(0., n.z), 3.);
  float e = 0.; vec3 n2; vec2 q = vec2(.016, 0.); n2 = normalize(vec3(map(p + q.xyy) - map(p - q.xyy), map(p + q.yxy) - map(p - q.yxy), map(p + q.yyx) - map(p - q.yyx))); e = ss(.02, .18, 1. - dot(n, n2));
  return .12 + .62 * l * l + .3 * e + .16 * ss(.15, .7, r) + .2 * f; }`,
  // 能量爆：带钩的火舌往外甩，中间先是一团亮的、很快掏空，最后只剩外圈几缕
  burst: HEAD + `
float tongue(float a, float n, float sd) { float s = a / 6.2831 * n; float i = floor(s), f = fract(s); float r = h11(mod(i, n) + sd), c = .5 + (h11(mod(i, n) + sd + 40.) - .5) * .3; float k = 1. - abs(f - c) / (f < c ? c : 1. - c); return mix(.36, 1., r) * pow(max(k, 0.), 1.5); }
void field(vec2 p, out float d, out float tn) {
  float r = length(p), e = eo(T * 1.6), R = .2 + .76 * e;
  float n = fbm3(vec3(p * 3.2, T * 3.)) - .47;
  float a = atan(p.y, p.x) + PI + (r - .3) * (1.05 - .85 * T) + n * .8;
  a = mod(a, 6.2831853);
  float l1 = tongue(a, 11., 3.), l2 = tongue(mod(a + .31, 6.2831853), 17., 9.);
  float L = R * (.46 + .56 * max(l1, l2 * .72));
  float H = R * (1.12 * ss(.14, 1.2, T) - .16) * (.82 + .5 * (fbm3(vec3(p * 4., 9. + T * 2.)) - .4));   // 里面掏空到哪
  float out1 = (L - r) * .75, in1 = (r - H) * .8;
  d = min(out1, in1) - .16 * ss(.8, 1., T) * (.4 + fbm3(vec3(p * 6., 4.)));
  float str = fbm3(vec3(a * 5., r * 2. - T * 5., 2.));
  tn = 1.18 - r / max(R, .01) * (.72 + .25 * T) + (str - .5) * .75 + .3 * ss(.12, .0, in1) * ss(.15, .4, T) - .25 * T;
}`,
  // 电爆：从中间往外劈的电弧，每 3 帧换一组姿势；外面一圈断断续续的电环
  zap: HEAD + `
float seg(vec2 p, vec2 a, vec2 b, out float h) { vec2 pa = p - a, ba = b - a; h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
void field(vec2 p, out float d, out float tn) {
  float pose = floor(F / 2.), sub = fract(F / 2.); d = -1.; float R = .3 + .64 * eo(T * 2.4), fade = 1. - ss(.5, 1.04, T);
  for (int i = 0; i < 9; i++) { float f = float(i), sd = f * 13.7 + pose * 5.31; if (h11(sd + 2.) > fade * 1.25 + .05) continue;
    float a = (f + h11(sd) * .8) / 9. * 6.2831; vec2 dir = vec2(cos(a), sin(a)), nn = vec2(-dir.y, dir.x), q = dir * .04; float len = R * mix(.66, 1., h11(sd + 7.)), w0 = mix(.03, .075, pow(h11(sd + 3.), 2.)) * (.5 + .5 * fade);
    float off = 0.;
    for (int k = 1; k <= 7; k++) { float u = float(k) / 7.; off = (h11(sd + float(k) * 3.3) - .5) * .26 * sin(min(1., u * 1.25) * PI * .85 + .3); vec2 b = dir * len * u + nn * off; float h, w; float ds = seg(p, q, b, h); w = w0 * (1. - (u - (1. - h) / 7.) * .86);
      d = max(d, w - ds);
      if (k == 3 || k == 5) { float g = (h11(sd + float(k)) - .5) * 2.; vec2 e = normalize(dir + nn * sign(g) * .9), m1 = b + e * len * .16 + nn * g * .03, m2 = m1 + normalize(dir * 1.3 + nn * g) * len * .15; float h1, h2, d1 = seg(p, b, m1, h1), d2 = seg(p, m1, m2, h2); d = max(d, max(w * .62 - d1, w * .5 * (1. - h2 * .8) - d2)); }
      q = b; } }
  // 中间的电团
  float r = length(p), a0 = atan(p.y, p.x); float rr = .17 * fade * (1. + .5 * (vn3(vec3(cos(a0) * 2.5, sin(a0) * 2.5, pose * 3.7)) - .5) * 2.); d = max(d, (rr - r) * .7);
  // 外圈的断环
  float br = vn3(vec3(cos(a0) * 2.2 + pose, sin(a0) * 2.2, 7.)), jr = R * .86 + (vn3(vec3(cos(a0) * 9., sin(a0) * 9., pose * 2.1)) - .5) * .12; d = max(d, (.022 * fade + .01) * ss(.5, .62, br) - abs(r - jr) - (br < .5 ? .1 : 0.));
  tn = .42 + d * 17.; }`,
};
const SHADER = {
  boom: FX.boom.replace('if (T < .001) setup();', '') + MARCH('.16', '.2'), smoke: FX.smoke + MARCH('.1', '.2'), dust: FX.dust + MARCH('.3', '.16'), splash: FX.splash + MARCH('.3', '.1'), frost: FX.frost + MARCH('.12', '.09'),
  burst: FX.burst + FLAT('.16'), zap: FX.zap + FLAT('.085'),
};
// 有 setup() 的：在 main 一开头先算好每一团在哪
Object.keys(SHADER).forEach(k => { if (/void setup\(\)/.test(SHADER[k])) SHADER[k] = SHADER[k].replace('void main() {', 'void main() { setup();'); });

module.exports = { SHADER };   // bake-atlas.js 拿其中几帧当贴图
if (require.main === module) (async () => {
  const want = !names || names === 'all' ? Object.keys(SHADER) : names.split(',');
  const br = await L.launch(), p = await br.newPage();
  p.on('console', m => { if (m.type() === 'error') console.log('[页面]', m.text().slice(0, 900)); });
  await p.setContent('<!doctype html><canvas id=c></canvas>');
  for (const n of want) {
    if (!SHADER[n]) { console.log('没有', n); continue; }
    const t0 = Date.now();
    const b64 = await p.evaluate(async fs0 => {
      const C = 512, S = C * 6, gl = document.createElement('canvas').getContext('webgl2', { alpha: true, premultipliedAlpha: false });
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const prog = f => { const o = gl.createProgram(); gl.attachShader(o, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }')); gl.attachShader(o, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(o); if (!gl.getProgramParameter(o, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(o)); return o; };
      const rt = s => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, s, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; };
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0);
      const P = prog(fs0), big = rt(S), u = k => gl.getUniformLocation(P, k);
      gl.bindAttribLocation(P, 0, 'a'); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(P); gl.bindFramebuffer(gl.FRAMEBUFFER, big.f);
      for (let i = 0; i < 36; i++) {
        const x = (i % 6) * C, y = (5 - Math.floor(i / 6)) * C;   // 第 1 帧在左上角
        gl.viewport(x, y, C, C); gl.uniform1f(u('T'), i / 35); gl.uniform1f(u('F'), i); gl.uniform2f(u('O'), x, y); gl.uniform1f(u('CS'), C);
        gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
        await new Promise(r => setTimeout(r, 4));   // 别一口气占着显卡（还有别人在用）
      }
      // 3×3 取平均缩到 1024
      const Q = prog('#version 300 es\nprecision highp float; uniform sampler2D t; out vec4 o; void main() { ivec2 q = ivec2(gl_FragCoord.xy) * 3; vec4 s = vec4(0.); for (int i = 0; i < 9; i++) s += texelFetch(t, q + ivec2(i % 3, i / 3), 0); o = s / 9.; }');
      const sm = rt(1024); gl.useProgram(Q); gl.bindTexture(gl.TEXTURE_2D, big.t); gl.viewport(0, 0, 1024, 1024); gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint8Array(1024 * 1024 * 4); gl.readPixels(0, 0, 1024, 1024, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (gl.getError()) throw new Error('WebGL 出错');
      let s = ''; for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode.apply(null, px.subarray(i, i + 32768));
      const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
      return btoa(s);
    }, SHADER[n]);
    fs.mkdirSync(OUT, { recursive: true });
    const raw = path.join(os.tmpdir(), 'echo-flip-' + process.pid + '.raw'), out = path.join(OUT, 'flip-' + n + '.webp');
    fs.writeFileSync(raw, Buffer.from(b64, 'base64'));
    const r = spawnSync('python', [PY, raw, '1024', out, opt.q, opt.aq, opt.prev ? path.join(opt.prev, 'flip-' + n + '.jpg') : '', n === 'boom' || n === 'smoke' ? '1024' : '512'], { encoding: 'utf8' });
    fs.unlinkSync(raw);
    if (r.status) { console.log('FAIL', n, r.stderr); process.exitCode = 1; continue; }
    console.log(n.padEnd(8), (fs.statSync(out).size / 1024).toFixed(0) + ' KB', ((Date.now() - t0) / 1000).toFixed(1) + ' 秒', r.stdout.trim());
  }
  await br.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
