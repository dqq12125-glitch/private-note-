// 回声岛 · 3D 战斗画面：两只 3D 怪兽侧面对站（自己在左、对手在右），训练师站在后面，招式有按属性做的特效
// monsters.js 负责战斗规则，这里只负责画面：enter 出场、attack 放招（返回命中时刻）、hit 受击、faint 倒下、catchThrow 扔球
// 第三版（2026-12-17，合同 tools/battle/BATTLE.md）：在原地打。两种开法，同一套怪兽、镜头、特效：
//   · 有世界（opts.world = H）：不建渲染器、不建画布、不开 rAF。战斗是另一个 scene，用自己的坐标（原点在两只怪兽正中的地面，+x 从自己指向对手，+z 朝镜头），
//     挂上去的是 B = { step, render, cam, active }：世界每帧先叫 step（走一步、算好镜头），画完自己再叫 render（叠在同一个目标上），
//     变暗、扭曲、径向模糊、色差、发光、特效的光都写进 H.fx，世界的后期照着画；
//   · 没有世界：自己的渲染器 + 老布景（setEnv），自己的全屏合成（POST，认同一套 fx 字段）；低画质、自检不过就直接画到屏幕。
// 镜头是个「导演」（SHOTS / homePose）：停着的时候绕着两只怪兽慢慢走，出招时特写 → 跟着冲 → 推近 → 绕半圈；frame({ top, right, bottom, left })
// 说界面盖住哪几边，两只怪兽总在露出来的那一块正中。特效 2.0 的规矩（tools/FX_SPEC.md 的安全、防泄漏、预热）照旧。
// 各属性的招式特效登记在 window.BattleFX（battle-fx-elements / energy / physical.js），更多特效工具在 battle-fx-kit.js（BattleFX.tools，建 kit 时并进来），
// 音效在 battle-sfx.js（window.BattleSFX）。没登记的属性用这里保底的老特效
(function () {
  'use strict';
  const T3 = window.THREE;
  if (!T3 || !window.Mon3D) return;
  const V = (x, y, z) => new T3.Vector3(x, y, z);
  const TYPE_COL = {
    normal: ['#ffffff', '#d7d2b8'], fire: ['#ff7a2f', '#ffd54f'], water: ['#3fa9f5', '#bdefff'], grass: ['#5fd35f', '#d4ff8a'], spark: ['#ffe14d', '#ffffff'],
    ice: ['#9be7ff', '#ffffff'], fight: ['#ff7043', '#fff3e0'], poison: ['#b25ce6', '#e8b8ff'], ground: ['#c9964a', '#f0d7a0'], flying: ['#cfe3ff', '#ffffff'],
    psychic: ['#ff5ea8', '#ffd0e8'], bug: ['#a6d11f', '#eaff9a'], rock: ['#b09a50', '#e8dcb0'], ghost: ['#7d5ce6', '#2a1a4a'], dragon: ['#6a4dff', '#ff5ea8'],
    dark: ['#4a3a55', '#b388ff'], steel: ['#b0c4d4', '#ffffff'],
  };
  // 放招时整个世界暗下来、染成什么颜色：[染色, 天顶]（kit.mood）
  const MOOD_COL = {
    normal: ['#3a3f66', '#1b2142'], fire: ['#5a2420', '#230d1c'], water: ['#15407a', '#081c46'], grass: ['#1d5040', '#0a2430'], spark: ['#34316c', '#12123a'],
    ice: ['#2b5a8c', '#102850'], fight: ['#5a2c34', '#260f20'], poison: ['#43206a', '#1a0b34'], ground: ['#553d2e', '#231726'], flying: ['#35588e', '#142a54'],
    psychic: ['#5a2460', '#240d38'], bug: ['#3a5228', '#142218'], rock: ['#4c4238', '#1f1a28'], ghost: ['#261a5c', '#0c0830'], dragon: ['#2c2070', '#100a3c'],
    dark: ['#1e1636', '#080518'], steel: ['#34465e', '#141e34'],
  };
  // 画质（FX_SPEC §7）：粒子上限、粒子数量倍率、临时点光源个数、全屏合成（post：发光 / 扭曲 / 径向模糊 / 调色）和它的抗锯齿、
  // 残影（同时几个）、影子图大小、同时最多几块贴花、贴花和拖尾的长短（低画质减半）
  const QUAL = {
    high: { maxp: 2400, pmul: 1, lights: 2, bloom: true, post: true, msaa: 4, ghosts: 6, shadow: 2048, decals: 10, trail: 1 },
    mid: { maxp: 1100, pmul: .7, lights: 0, bloom: true, post: true, msaa: 2, ghosts: 4, shadow: 1024, decals: 8, trail: 1 },
    low: { maxp: 400, pmul: .45, lights: 0, bloom: false, post: false, msaa: 0, ghosts: 0, shadow: 1024, decals: 4, trail: .5 },
  };
  // 从开始蓄力到命中的时长上限（毫秒）：小招 / 中招 / 大招；辅助招式。出招超过上限 + 1.2 秒还没命中就当命中了（保险，别卡住战斗）
  const CAP = [1100, 1900, 3600], CAP_SUPPORT = 1300;
  const warn = (what, e) => { try { console.warn('[Battle3D] ' + what, e && e.message ? e.message : (e || '')); } catch (x) { /* 忽略 */ } };
  // 特效登记表：battle-fx-*.js 往 types / support 里登记，common 放所有属性共用的环节（编排用：charge / cutin / impact / after）
  const BFX = () => { const R = window.BattleFX = window.BattleFX || { types: {}, support: {} }; R.types = R.types || {}; R.support = R.support || {}; return R; };
  BFX();

  // ---------- 特效着色器 ----------
  // 公用的噪声：h21 哈希、vn 值噪声、fbm 叠 4 层
  const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
uniform float uCover;
void fxOut(vec3 c, float a) {
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
  a = clamp(a, 0., 1.);
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * uCover);
}
`;
  // 特效的混合方式统一用「预乘 alpha」：输出 (颜色 × a, a × uCover)。uCover = 0 是纯叠加发光（越叠越亮），1 是普通的不透明颜料，
  // 中间值既发光又能盖住一点背景——白天明亮的场地上颜色才不会被冲成一片白（暗颜色自动用 .9，看得见）
  // 地面的高低：战斗坐标里 ±GR 那一块的高度，一张 GN×GN 的数表（没有世界时全是 0）。贴着地的特效在顶点着色器里照着它起伏
  const GN = 49, GR = 6.4;
  const GND = { uHgt: { value: null }, uHg: { value: V(0, GR, GN) } };   // uHg.x：1 = 有高低
  const GROUND_GLSL = `
uniform highp sampler2D uHgt; uniform vec3 uHg;
float gndY(vec2 p) {
  if (uHg.x < .5) return 0.;
  vec2 q = clamp((p / uHg.y * .5 + .5) * (uHg.z - 1.), vec2(0.), vec2(uHg.z - 1.001)), f = fract(q); ivec2 i = ivec2(q);
  return mix(mix(texelFetch(uHgt, i, 0).r, texelFetch(uHgt, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uHgt, i + ivec2(0, 1), 0).r, texelFetch(uHgt, i + ivec2(1, 1), 0).r, f.x), f.y);
}
vec4 gndPos(vec3 p, float bias) {
  vec4 w = modelMatrix * vec4(p, 1.); w.y += gndY(w.xz) - gndY(modelMatrix[3].xz);
  vec4 m = viewMatrix * w, c = projectionMatrix * m; m.z += bias; vec4 b = projectionMatrix * m;   // 深度往镜头这边挪一点：压在矮草和起伏的地上面
  c.z = b.z / b.w * c.w; return c;
}`;
  // 方片（火焰、冲击波、命中星、贴花、魔法阵、周身光、柔光点）共用的顶点着色器：uBill=1 面向镜头（可以转 uRot、往镜头挪 uPush、按 uAnchor 移锚点），0 就按物体自己的朝向平铺在地上（跟着地面起伏）
  const QUAD_VS = GROUND_GLSL + `
uniform float uBill; uniform float uRot; uniform vec2 uAnchor; uniform float uPush;
varying vec2 vUv;
void main() {
  vUv = uv;
  if (uBill > .5) {
    vec2 p = position.xy + uAnchor;
    float c = cos(uRot), s = sin(uRot);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    vec2 sc = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
    vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
    mv.xy += p * sc;
    mv.z += uPush;
    gl_Position = projectionMatrix * mv;
  } else gl_Position = gndPos(position, .07);
}`;
  const QUAD_HEAD = `
uniform vec3 uCol; uniform vec3 uCol2; uniform float uOp; uniform float uK; uniform float uSeed; uniform float uTime; uniform vec4 uP;
varying vec2 vUv;
`;
  const QUAD_FS = {
    // 程序噪声火焰：往上卷的噪声、往上收窄，外圈 uCol、里面 uCol2、最热的地方发白
    flame: `
void main() {
  vec2 uv = vUv;
  float t = uTime + uSeed * 10.;
  float n = fbm(vec2(uv.x * 3. + uSeed * 7., uv.y * 2.2 - t * 2.4));
  float n2 = vn(vec2(uv.x * 6. - uSeed * 3., uv.y * 4. - t * 4.));
  float x = (uv.x - .5) * 2. + (n - .5) * .75 * uv.y;   // 越往上摆得越厉害
  float d = abs(x) / mix(.85, .08, pow(uv.y, .9));      // 往上收窄
  float top = uv.y + (n - .5) * .55 + (n2 - .5) * .2;
  float body = (1. - smoothstep(.5, 1., d)) * (1. - smoothstep(.5, .95, top)) * smoothstep(0., .06, uv.y);
  float heat = (1. - min(d, 1.)) * (1. - uv.y * .85) + (n2 - .5) * .3;   // 中间偏下最热
  vec3 c = mix(uCol * .8, uCol, smoothstep(0., .3, heat));
  c = mix(c, uCol2, smoothstep(.3, .62, heat));
  c = mix(c, vec3(1., .96, .86), smoothstep(.68, .95, heat) * .75);
  fxOut(c, body * uOp);
}`,
    // 冲击波：一圈亮环（粗细带噪声）+ 环里淡淡一层 + 放射状的速度线；uP.x = 环的相对粗细
    shock: `
void main() {
  vec2 p = vUv - .5; float d = length(p) * 2.; float a = atan(p.y, p.x);
  float th = max(uP.x, .02);
  float n = vn(vec2(a * 5. + uSeed * 20., d * 3. - uTime * 2.));
  float ring = exp(-pow((d - .86) / (th * (.55 + .7 * n)), 2.));
  float inner = smoothstep(.86, .2, d) * smoothstep(0., .5, d) * .22;
  float streak = pow(vn(vec2(a * 18. + uSeed * 40., uSeed)), 4.) * smoothstep(.45, .86, d) * (1. - smoothstep(.86, .98, d));
  float v = ring + (inner + streak * .8) * (1. - uK);
  vec3 c = mix(uCol, vec3(1.), clamp((ring - .55) * 1.2 * (1. - uK * .8), 0., 1.));
  fxOut(c, v * uOp * (1. - smoothstep(.97, 1., d)));
}`,
    // 命中星（动画式）：长短不一的尖刺 + 错开半格的小星 + 白芯；uP.x = 尖刺数，uP.y = 从里往外掏空的进度
    star: `
void main() {
  vec2 p = (vUv - .5) * 2.; float r = length(p); float a = atan(p.y, p.x) + 3.14159265;
  float N = max(3., uP.x);
  float s1 = a / 6.2831853 * N; float f1 = fract(s1);
  float L1 = mix(.55, 1., h21(vec2(floor(s1), uSeed * 13.)));
  float R1 = mix(.2, L1, pow(1. - abs(f1 - .5) * 2., 2.4));
  float s2 = s1 + .5; float f2 = fract(s2);
  float L2 = mix(.3, .6, h21(vec2(floor(s2), uSeed * 7. + 3.)));
  float R2 = mix(.16, L2, pow(1. - abs(f2 - .5) * 2., 2.6));
  float outer = 1. - smoothstep(R1 - .03, R1, r);
  float inner = 1. - smoothstep(R2 - .03, R2, r);
  float hole = smoothstep(uP.y - .04, uP.y, r / max(R1, .01));
  float core = (1. - smoothstep(0., .3, r)) * (1. - uK);
  vec3 c = mix(uCol, mix(uCol2, vec3(1.), .7), max(inner, core));
  fxOut(c, max(outer * hole, core) * uOp);
}`,
    // 地面贴花：uP.x = 0 焦痕 / 1 冰霜 / 2 地裂 / 3 水渍 / 4 光斑
    decal: `
void main() {
  vec2 p = (vUv - .5) * 2.; float r = length(p); float a = atan(p.y, p.x);
  float n = fbm(p * 2.2 + uSeed * 9.);
  float er = .8 + (n - .5) * .4;
  float disc = 1. - smoothstep(er - .14, er, r);
  int kd = int(uP.x + .5);
  vec3 c = uCol; float al = 0.;
  if (kd == 0) {
    c = mix(vec3(.04, .03, .02), uCol * .35, clamp(smoothstep(.1, .9, r / er) * .7 + (n - .5) * .3, 0., 1.));
    float ember = clamp(smoothstep(.1, 0., abs(r - er + .07)) * (1. - uK * 1.8) * (.6 + .8 * vn(vec2(a * 9., uTime * 3.))), 0., 1.);
    c = mix(c, uCol2, ember);
    al = disc * (.62 + .2 * n) + ember * .3;
  } else if (kd == 1) {
    float sp = pow(abs(cos(a * 5. + (n - .5) * 2.)), 24.) * (1. - smoothstep(.15, er + .1, r));
    float sp2 = pow(abs(cos(a * 9. + 1.3 + n * 3.)), 30.) * (1. - smoothstep(.1, er * .7, r));
    float glint = step(.97, h21(floor(p * 18.) + floor(uTime * 3.))) * disc;
    c = mix(mix(vec3(.85, .95, 1.), uCol, .35), vec3(1.), clamp(sp + sp2 + glint, 0., 1.));
    al = disc * (.32 + .25 * n) + (sp + sp2) * .55 + glint * .6;
  } else if (kd == 2) {
    float k = a / 6.2831853 * 7. + (n - .5) * .9 + r * .2;
    float f = abs(fract(k) - .5);
    float len = mix(.45, 1., h21(vec2(floor(k), uSeed)));
    float line = (1. - smoothstep(.02, .06 + .03 * (1. - r), f * (1. + r * 1.5))) * (1. - smoothstep(len - .1, len, r));
    float pit = 1. - smoothstep(.12, .32 + (n - .5) * .2, r);
    c = mix(uCol * .3, vec3(.06, .045, .03), .7);
    al = max(line * .85, pit * .6);
  } else if (kd == 3) {
    float rim = smoothstep(.1, 0., abs(r - er + .05));
    float drop = step(.9, h21(floor(p * 6.) + uSeed)) * (1. - smoothstep(.12, .2, length(fract(p * 6.) - .5))) * step(er, r) * (1. - smoothstep(.9, 1., r));
    c = mix(uCol * .55, mix(uCol, vec3(1.), .5), rim);
    al = disc * (.42 + .15 * n) + rim * .2 + drop * .5;
  } else if (kd == 5) {
    // 砸出来的坑：里面暗、一圈翻起来的土、往外的裂缝和碎土
    float rr = r / er, bowl = 1. - smoothstep(.30, .58, rr + (n - .5) * .25);
    float lip = smoothstep(.44, .58, rr + (n - .5) * .3) * (1. - smoothstep(.62, .80, rr + (n - .5) * .3));
    float k = a / 6.2831853 * 9. + (n - .5) * 1.1, f = abs(fract(k) - .5), len = mix(.62, 1.05, h21(vec2(floor(k), uSeed)));
    float line = (1. - smoothstep(.02, .075, f)) * smoothstep(.45, .6, rr) * (1. - smoothstep(len - .14, len, rr));
    float crumb = step(.80, h21(floor(p * 15.) + uSeed)) * smoothstep(.55, .7, rr) * (1. - smoothstep(.8, 1.05, rr));
    float lit = .5 + .5 * dot(normalize(p + 1e-4), vec2(-.6, .8));
    c = mix(uCol * .22, uCol * (.75 + .6 * lit), lip); c = mix(c, uCol * (.6 + .5 * h21(floor(p * 15.))), crumb * .7);
    c = mix(c, vec3(.05, .035, .03), line * .8);
    al = max(max(bowl * .72, lip * .85), max(line * .8, crumb * .65));
  } else if (kd == 6) {
    // 湿地：暗一块，边上有水光，里面映着天
    float e2 = er + .06 * sin(a * 3. + uSeed * 20.), d2 = 1. - smoothstep(e2 - .2, e2, r), rim = smoothstep(.09, 0., abs(r - e2 + .12));
    float rip = .5 + .5 * sin(r * 26. - uTime * 3. + n * 6.), gl = smoothstep(.55, .9, vn(p * 5. + uTime * .25 + uSeed * 9.));
    c = mix(uCol * .26, mix(uCol, vec3(1.), .55), clamp(rim * .6 + gl * .4 * rip, 0., 1.));
    al = d2 * (.46 + .12 * n) + rim * .25 + gl * d2 * .2;
  } else if (kd == 7) {
    // 毒沼：黏稠的一滩，鼓着泡
    float e2 = er + .09 * sin(a * 5. + uSeed * 30.), d2 = 1. - smoothstep(e2 - .08, e2, r);
    vec2 q = p * 4.5 + uSeed * 7., ic = floor(q); float ph = fract(h21(ic) + uTime * .35), br = .42 * ph;
    float bub = smoothstep(.05, 0., abs(length(fract(q) - .5) - br)) * (1. - ph) * step(.45, h21(ic + 3.));
    c = mix(uCol * .35, uCol, clamp(n * .9 + smoothstep(.16, 0., e2 - r) * .5, 0., 1.)); c = mix(c, uCol2, bub);
    al = d2 * (.72 + .15 * n) + bub * d2 * .3;
  } else {
    c = mix(uCol, vec3(1.), pow(max(0., 1. - r * 1.6), 3.));
    al = pow(max(0., 1. - r), 1.6) * (.75 + .5 * n) * .9;
  }
  fxOut(c, al * uOp);
}`,
    // 魔法阵：两道圆环、反着转的六边形和三角、（uP.z=1 时）一圈转动的符文；uP.y = 画出来的进度（从 0 度转一圈）
    circle: `
void main() {
  vec2 p = (vUv - .5) * 2.; float r = length(p); float a = atan(p.y, p.x);
  float ang = (a + 3.14159265) / 6.2831853;
  float reveal = step(ang, uP.y);
  float t = uTime;
  float line = (1. - smoothstep(0., .03, abs(r - .95))) + (1. - smoothstep(0., .022, abs(r - .8))) * .9;
  float band = 0.;
  if (uP.z > .5 && r > .815 && r < .935) {
    float cell = fract(ang + t * .03) * 28.;
    vec2 q = vec2(fract(cell), (r - .815) / .12) - .5;
    float hh = h21(vec2(floor(cell), uSeed * 5.));
    if (hh < .25) band = 1. - smoothstep(.12, .2, length(q));
    else if (hh < .5) band = (1. - smoothstep(.06, .12, abs(q.x))) * (1. - smoothstep(.28, .34, abs(q.y)));
    else if (hh < .75) band = (1. - smoothstep(0., .08, abs(abs(q.x) * 1.3 + q.y * .9 - .1))) * step(abs(q.y), .32);
    else band = (1. - smoothstep(.06, .12, abs(abs(q.x) - .18))) * (1. - smoothstep(.22, .28, abs(q.y)));
  }
  float seg = 1.0471976;
  float hx = r * cos(mod(a - t * .4, seg) - seg * .5) / cos(seg * .5);
  float hexl = 1. - smoothstep(0., .03, abs(hx - .62));
  float seg3 = 2.0943951;
  float tx = r * cos(mod(a + t * .6, seg3) - seg3 * .5) / cos(seg3 * .5);
  float tril = (1. - smoothstep(0., .03, abs(tx - .7))) * .7;
  float fill = (1. - smoothstep(.2, .98, r)) * .1;
  float v = (line + band + hexl * .8 + tril) * reveal + fill;
  vec3 c = mix(uCol, vec3(1.), clamp((line + band) * .35, 0., .6));
  fxOut(c, v * (1. - smoothstep(.97, 1., r)) * uOp);
}`,
    // 怪兽周身的光：带噪声的一圈外壳 + 往上飘的光丝
    aura: `
void main() {
  vec2 p = (vUv - .5) * 2.;
  // 往上窜的一层火苗样的气：下面圆、上面一绺绺收尖；边上两层硬一点的亮边，中间空着（不盖住怪兽）
  float hi = smoothstep(-.35, 1., p.y);
  float n = fbm(vec2(p.x * 2.8 + uSeed * 5., p.y * 1.3 - uTime * 2.4)), n2 = fbm(vec2(p.x * 7. + uSeed * 3., p.y * 2.2 - uTime * 4.4));
  float d = length(vec2(p.x * (1.12 + .75 * hi), (p.y + .14) * 1.02)) + (n - .5) * (.28 + .55 * hi) + (n2 - .5) * (.08 + .34 * hi);
  float body = smoothstep(.90, .78, d), rim = body * smoothstep(.60, .74, d), fil = body * smoothstep(.34, .66, d);
  float line = smoothstep(.07, .0, abs(d - .74)) * .5;
  float v = min(fil * .8 + rim * .5 + line, 1.) * smoothstep(-.98, -.5, p.y) * smoothstep(1., .82, p.y) * smoothstep(1., .84, abs(p.x));   // 四边都淡掉，没有直边
  vec3 c = mix(uCol, uCol2, clamp(rim * .75 + line, 0., 1.)) + vec3(.28) * line;
  fxOut(c, v * uOp);
}`,
    // 柔光点
    glow: `
void main() {
  float r = length(vUv - .5) * 2.;
  float v = pow(max(0., 1. - r), 2.2);
  float core = pow(max(0., 1. - r * 2.4), 2.);
  fxOut(mix(uCol, vec3(1.), core), (v + core) * uOp);
}`,
  };
  // 着色器光束：顶点着色器里沿 a→b 拉成一条永远面向镜头的带子，两头收细；uGrow 是光束已经伸出去多远（0–1）
  const BEAM_VS = `
uniform vec3 uA; uniform vec3 uB; uniform float uW; uniform float uGrow; uniform float uTaper;
varying vec2 vUv;
void main() {
  float y = position.y * uGrow;
  vec3 P = mix(uA, uB, y);
  vec3 ax = normalize(uB - uA);
  vec3 tc = normalize(cameraPosition - P);
  vec3 sd = cross(ax, tc);
  float sl = length(sd);
  sd = sl > .0001 ? sd / sl : vec3(0., 1., 0.);
  float tp = .35 + .65 * smoothstep(0., uTaper, y);
  float te = .25 + .75 * smoothstep(0., uTaper * .6, uGrow - y);
  P += sd * position.x * uW * tp * te;
  vUv = vec2(position.x + .5, y);
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
}`;
  const BEAM_FS = `
uniform vec3 uCol; uniform vec3 uCol2; uniform float uOp; uniform float uSeed; uniform float uTime; uniform float uLen; uniform float uNoise;
varying vec2 vUv;
void main() {
  float x = abs(vUv.x - .5) * 2.;
  float along = vUv.y * uLen;
  float t = uTime;
  float n = fbm(vec2(along * 2. - t * 9., vUv.x * 2.5 + uSeed * 10.));
  float n2 = vn(vec2(along * 5. - t * 15., vUv.x * 6. + uSeed));
  float wob = (n - .5) * .5 * uNoise;
  float xe = x - wob * .6;   // 边缘跟着噪声抖
  float body = 1. - smoothstep(.5, .78, xe);   // 属性色的光身
  float halo = pow(max(0., 1. - xe), 2.) * .4;   // 外面一层淡光
  float core = 1. - smoothstep(.1, .3, x + (n2 - .5) * .14);   // 白热的芯
  float stripes = smoothstep(.55, 1., sin(along * 6. - t * 28. + x * 2.) * .5 + .5) * .35 * body;
  float flick = .86 + .14 * vn(vec2(t * 38., uSeed * 7.));
  vec3 bc = mix(uCol, uCol2, clamp(n * 1.3 + n2 * .3 - .3, 0., 1.));
  bc = mix(bc * .65, bc, smoothstep(.78, .35, xe)) * (1. + stripes);   // 外缘深一点：亮背景上也有轮廓
  vec3 c = mix(bc, vec3(1.), core);
  fxOut(c, (max(body * .92, halo) + core) * flick * uOp);
}`;
  // 带子（闪电、拖尾）：CPU 每帧算好面向镜头的两排顶点，aUv.x 是横向 -1..1，aUv.y 沿着线 0..1，aI 是亮度
  const RIB_VS = `
attribute vec2 aUv; attribute float aI;
varying vec2 vUv; varying float vI;
void main() { vUv = aUv; vI = aI; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
  const RIB_FS = `
uniform vec3 uCol; uniform vec3 uCol2; uniform float uOp; uniform float uCore; uniform float uTime; uniform float uSeed;
varying vec2 vUv; varying float vI;
void main() {
  float v = vUv.x;
  float core = exp(-v * v * uCore);   // 白芯（uCore 越大越细）
  float body = exp(-v * v * 7.);      // 属性色的线身
  float halo = exp(-v * v * 1.6) * .35;
  float n = vn(vec2(vUv.y * 10. - uTime * 8. + uSeed * 30., v * 2.));
  vec3 bc = mix(uCol, uCol2, n * .5);
  bc = mix(bc * .65, bc, body);
  vec3 c = mix(bc, vec3(1.), clamp(core * 1.2, 0., 1.));
  fxOut(c, (max(body * .85, halo) + core) * vI * uOp);
}`;
  // 粒子：图集里 4 种样子（0 光点 / 1 四角星 / 2 烟团 / 3 泡泡环），可以自转；混合也是预乘 alpha，每颗粒子自己的 cover
  // （0 叠加发光、1 普通颜色——和以前「亮颜色叠加、暗颜色普通混合」的两组粒子画出来一样）
  const P_VS = `
attribute float size; attribute float alpha; attribute float tex; attribute float rot; attribute float cover; attribute vec3 color;
varying vec3 vC; varying float vA; varying float vT; varying vec2 vR; varying float vCv;
uniform float uScale;
void main() {
  vC = color; vA = alpha; vT = tex; vR = vec2(cos(rot), sin(rot)); vCv = cover;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
  // 深度往镜头这边挪半个身位：贴着地的烟、土不会被地面切出一条直边
  vec4 nr = projectionMatrix * vec4(mv.xy, min(mv.z + size * 0.6, -0.15), 1.0);
  gl_Position.z = nr.z / nr.w * gl_Position.w;
}`;
  // 叠加的粒子透明度打个折（.55）：一大团粒子叠在一起不会整片变成白色（水还是蓝的）
  const P_FS = `
uniform sampler2D uTex;
varying vec3 vC; varying float vA; varying float vT; varying vec2 vR; varying float vCv;
void main() {
  vec2 pc = gl_PointCoord - 0.5;
  pc = vec2(vR.x * pc.x - vR.y * pc.y, vR.y * pc.x + vR.x * pc.y);
  pc = clamp(pc + 0.5, 0.02, 0.98);
  float cx = mod(vT, 2.0), cy = floor(vT * 0.5 + 0.01);
  vec4 t = texture2D(uTex, vec2((cx + pc.x) * 0.5, 1.0 - (cy + pc.y) * 0.5));
  float wh = abs(vT - 2.0) < 0.5 ? 0.0 : 0.45;
  float core = smoothstep(0.55, 1.0, t.a);
  float A = t.a * vA * mix(0.55, 1.0, vCv);
  gl_FragColor = vec4(mix(vC, vec3(1.0), core * wh) * A, A * vCv);
}`;
  // ---------- 全屏合成（没有世界、高 / 中画质）：场景先画进一张 8 位的离屏缓冲，再从它提亮、模糊、合成到屏幕 ----------
  // 和大地图一个规矩：缓冲的颜色空间是 sRGB，着色器写线性颜色、显卡自己换算（混合也在线性颜色里算）——特效在两种开法里看起来一样
  const POST_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  // 屏幕级的特效（FXO 那一套字段 → 这几个 uniform，见 packFx）：扭曲（冲击波 / 热浪，最多 4 处）、径向模糊、色差、全屏淡色
  const FXP_GLSL = `
uniform vec4 fD[4]; uniform vec4 fDB[4]; uniform int fDN; uniform vec4 fRad; uniform float fChr; uniform vec2 fAsp; uniform float fT; uniform vec4 fVeil;
float fxH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// 扭曲以后该取哪儿的颜色；.z = 冲击波那一圈上的高光
vec3 fxWarp(vec2 u) {
  vec2 off = vec2(0.); float hl = 0.;
  for (int i = 0; i < 4; i++) {
    if (i >= fDN) break;
    vec4 D = fD[i], B = fDB[i];
    vec2 d = (u - D.xy) * fAsp; float r = length(d);
    if (B.x > .5) {
      float w = D.z * .16 + .012, x = (r - D.z) / w, g = exp(-x * x);
      off -= d / max(r, 1e-4) * g * x * D.w * w * 1.5; hl += g * D.w * .5 * smoothstep(-.6, 1.2, x);
    } else {
      float q = smoothstep(D.z, D.z * .2, r);
      off += vec2(sin(u.y * 70. + fT * 11. + B.y) + .6 * sin(u.y * 131. - fT * 17.), cos(u.x * 60. + fT * 8. + B.y)) * q * D.w * .0045;
    }
  }
  return vec3(clamp(u + off / fAsp, .001, .999), hl);
}
// 全屏的一层颜色（c 是 sRGB 的）：亮的颜色像曝光过头一样提亮、中间亮外面淡，暗处还是暗的，不会蒙一层灰；暗的颜色照常盖上去
vec3 fxVeil(vec3 c, vec2 u) {
  float a = fVeil.a; if (a < .002) return c;
  float m = 1.15 - .55 * smoothstep(.1, .8, length((u - fRad.xy) * fAsp));
  vec3 hi = 1. - (1. - min(c * (1. + 1.1 * a * m), 1.)) * (1. - fVeil.rgb * a * m * .8);
  return mix(mix(c, fVeil.rgb, a), hi, smoothstep(.3, .6, dot(fVeil.rgb, vec3(.299, .587, .114))));
}
// 取颜色：径向模糊（从 fRad.xy 往外拉）+ 色差
vec3 fxTap(sampler2D t, vec2 u, vec2 seed) {
  vec2 dr = u - fRad.xy; float fr = smoothstep(fRad.w, .9, length(dr * fAsp)) * fRad.z; vec3 c;
  if (fr > .002) {
    float j = fxH(seed + fT); c = vec3(0.);
    for (int i = 0; i < 9; i++) c += texture2D(t, u - dr * fr * (float(i) + j) * .111).rgb;
    c *= .11111;
  } else c = texture2D(t, u).rgb;
  if (fChr > .0002) { vec2 q = (u - .5) * fChr; vec3 c0 = texture2D(t, u).rgb; c.r = max(c.r + texture2D(t, u + q).r - c0.r, 0.); c.b = max(c.b + texture2D(t, u - q).b - c0.b, 0.); }   // 只加上「错开多少」：径向模糊开着时也不会把绿的单独糊出来一圈
  return c;
}`;
  // 提亮：缩到四分之一（一次取四块的平均）。亮而且鲜艳的（特效）整份留下，亮而发白的（云、天边）只留一点——白天的场地不会整个发雾
  const BRIGHT_FS = `
uniform sampler2D tSrc; uniform vec2 uPx; uniform vec2 uThr;
varying vec2 vUv;
void main() {
  vec3 s = (texture2D(tSrc, vUv + uPx * vec2(-1., -1.)).rgb + texture2D(tSrc, vUv + uPx * vec2(1., -1.)).rgb + texture2D(tSrc, vUv + uPx * vec2(-1., 1.)).rgb + texture2D(tSrc, vUv + uPx * vec2(1., 1.)).rgb) * .25;
  float m = max(s.r, max(s.g, s.b)), lo = min(s.r, min(s.g, s.b));
  float k = smoothstep(uThr.x, uThr.y, m) * (.22 + .78 * smoothstep(.12, .5, m - lo));
  gl_FragColor = vec4(s * k, 1.);
}`;
  // 可分离的高斯模糊（5 次取样 = 9 格）
  const BLUR_FS = `
uniform sampler2D tSrc; uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 s = texture2D(tSrc, vUv).rgb * .2270270270;
  s += texture2D(tSrc, vUv + uDir * 1.3846153846).rgb * .3162162162;
  s += texture2D(tSrc, vUv - uDir * 1.3846153846).rgb * .3162162162;
  s += texture2D(tSrc, vUv + uDir * 3.2307692308).rgb * .0702702703;
  s += texture2D(tSrc, vUv - uDir * 3.2307692308).rgb * .0702702703;
  gl_FragColor = vec4(s, 1.);
}`;
  // 合成：扭曲、径向模糊、色差 → 叠发光 → 调色（对比、饱和、暗部偏冷亮部偏暖）→ 暗角 → 全屏淡色 → 一点点抖动（8 位不出色带）
  const COMP_FS = `
uniform sampler2D tS; uniform sampler2D tA; uniform sampler2D tB; uniform vec2 uBl;
varying vec2 vUv;` + FXP_GLSL + `
void main() {
  vec3 w = fxWarp(vUv), c = fxTap(tS, w.xy, gl_FragCoord.xy);
  vec3 bl = texture2D(tA, w.xy).rgb * uBl.x + texture2D(tB, w.xy).rgb * uBl.y;
  c += bl * (1. - min(c, 1.) * .55) + w.z * .10;
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .22);
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(vec3(l), c, 1.1) * mix(vec3(.965, .985, 1.045), vec3(1.03, 1.005, .965), smoothstep(.12, .75, l));
  vec2 p = vUv - .5; c *= 1. - dot(p, p) * .34;
  c = fxVeil(c, vUv);
  gl_FragColor = vec4(pow(clamp(c + (fxH(gl_FragCoord.xy) - .5) / 255., 0., 1.), vec3(2.2)), 1.);
  #include <colorspace_fragment>
}`;
  const BLOOM_BASE = [.30, .40];   // 平时的发光强度 [近的一层, 远的一层]，kit.bloom 再临时加强
  // 屏幕级特效的 uniform 和怎么填：世界的后期也可以直接拿去用（Battle3D.POST）
  const fxUniforms = () => ({
    fD: { value: [0, 1, 2, 3].map(() => new T3.Vector4()) }, fDB: { value: [0, 1, 2, 3].map(() => new T3.Vector4()) }, fDN: { value: 0 },
    fRad: { value: new T3.Vector4(.5, .5, 0, .06) }, fChr: { value: 0 }, fAsp: { value: new T3.Vector2(1, 1) }, fT: { value: 0 }, fVeil: { value: new T3.Vector4(1, 1, 1, 0) },
  });
  const PV = V(0, 0, 0), PC = new T3.Color();
  // fx：那一套字段（位置是战斗坐标）；cam：战斗镜头（step 以后的）；U：fxUniforms()；w、h 画面大小；t 秒
  function packFx(fx, cam, U, w, h, t) {
    U.fAsp.value.set(w / h, 1); U.fT.value = t % 60;
    let n = 0;
    const D = fx.distort || [], foc = cam.projectionMatrix.elements[5] * .5;
    for (let i = 0; i < D.length && n < 4; i++) {
      const d = D[i]; if (!d || !(d.amt > .002)) continue;
      PV.set(d.x, d.y, d.z).applyMatrix4(cam.matrixWorldInverse); const z = -PV.z; if (z < .2) continue;
      PV.applyMatrix4(cam.projectionMatrix);
      U.fD.value[n].set(PV.x * .5 + .5, PV.y * .5 + .5, d.r * foc / z, d.amt); U.fDB.value[n].set(d.ring === false ? 0 : 1, i * 2.1, 0, 0); n++;
    }
    U.fDN.value = n;
    const r = fx.radial;
    if (r && r.k > .002) {
      PV.set(r.x, r.y, r.z).applyMatrix4(cam.matrixWorldInverse); const front = PV.z < -.1; PV.applyMatrix4(cam.projectionMatrix);
      U.fRad.value.set(front ? Math.max(-.2, Math.min(1.2, PV.x * .5 + .5)) : .5, front ? Math.max(-.2, Math.min(1.2, PV.y * .5 + .5)) : .5, r.k * .22, .06);
    } else U.fRad.value.z = 0;
    U.fChr.value = (fx.chroma || 0) * .014;
    const v = fx.veil;
    if (v && v.k > .002) { PC.set(v.col); PC.convertLinearToSRGB(); U.fVeil.value.set(PC.r, PC.g, PC.b, Math.min(.55, v.k)); } else U.fVeil.value.w = 0;
  }
  // speedTex(cb)：做好了调 cb(地址)（做不出来给 ''）。画完用 toBlob 在后台线程编码成 PNG——以前第一次放大招时同步 toDataURL，
  // 那一帧要多花十几毫秒（手机上更久）；现在开战预热时就做好（见 create 里的 warm）
  let SPEED_URL = null, SPEED_WAIT = null;
  function speedTex(cb) {
    if (SPEED_URL != null) { cb(SPEED_URL); return; }
    if (SPEED_WAIT) { SPEED_WAIT.push(cb); return; }
    SPEED_WAIT = [cb];
    const done = u => {
      if (SPEED_URL != null) return;
      SPEED_URL = u || '';
      const w = SPEED_WAIT; SPEED_WAIT = null;
      w.forEach(f => { try { f(SPEED_URL); } catch (e) { /* 忽略 */ } });
    };
    let c = null;
    try { c = speedDraw(); } catch (e) { done(''); return; }
    try {
      if (c.toBlob && window.URL && URL.createObjectURL) {
        c.toBlob(b => { try { done(b ? URL.createObjectURL(b) : c.toDataURL('image/png')); } catch (e) { done(''); } }, 'image/png');
        return;
      }
    } catch (e) { /* 不支持就同步编码 */ }
    try { done(c.toDataURL('image/png')); } catch (e) { done(''); }
  }
  function speedDraw() {
    const W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });   // 画布留在内存里：编码时不用先找显卡把像素要回来
    let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;   // 固定的随机数，每次画得一样
    for (let i = 0; i < 44; i++) {
      const y = 4 + r() * (H - 8), len = 50 + r() * 230, x0 = r() * W, th = .6 + r() * 2.4, al = .22 + r() * .6;
      [x0, x0 - W].forEach(x => {   // 超出右边的部分从左边再画一次：横向接得上
        const gr = g.createLinearGradient(x, 0, x + len, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.75, 'rgba(255,255,255,' + al.toFixed(2) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(x + len / 2, y, len / 2, th, 0, 0, Math.PI * 2); g.fill();
      });
    }
    return c;
  }

  // ---------- 怪兽、训练师的材质：和大地图一条路子 ----------
  // 贴图本来就是画好的，光影只负责「立得起来」：软的两档明暗（暗部往蓝紫偏、不发黑）、脚下暗一点（站在地上）、一圈轮廓光；颜色封顶，多亮的场地都不会发白。
  // uniform 全部共用一份（同时只有一场战斗），开战时按场地的 light 写一次，蓄力变暗 / 染色时每帧改
  const LK = {
    uSh: { value: new T3.Color(.64, .68, .9) }, uLi: { value: new T3.Color(1.05, 1.03, .98) },   // 暗部、亮部乘的颜色
    uRimC: { value: new T3.Color(1, .95, .82) }, uRimD: { value: V(-.42, .62, -.28).normalize() }, uRimK: { value: .55 },   // 太阳那边的轮廓光（方向是镜头坐标）
    uGlC: { value: new T3.Color(0, 0, 0) },   // 招式的光：两边都有的一圈（mood 时染上属性色）
  };
  const LOOK_PARS = `
uniform vec3 uSh; uniform vec3 uLi; uniform vec3 uRimC; uniform vec3 uRimD; uniform float uRimK; uniform vec3 uGlC; uniform vec4 uDis; uniform vec3 uDisC;
float dh3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float dn3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(dh3(i), dh3(i + vec3(1., 0., 0.)), f.x), mix(dh3(i + vec3(0., 1., 0.)), dh3(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(dh3(i + vec3(0., 0., 1.)), dh3(i + vec3(1., 0., 1.)), f.x), mix(dh3(i + vec3(0., 1., 1.)), dh3(i + vec3(1.)), f.x), f.y), f.z);
}`;
  const LOOK_MAIN = `
  {
    vec3 bd = diffuseColor.rgb, bn = normal, bv = normalize(vViewPosition);
    float blit = 1.; vec3 bpt = vec3(0.), bsh = uSh;
    #if NUM_DIR_LIGHTS > 0
      float bnl = dot(bn, directionalLights[0].direction);
      blit = .74 * smoothstep(-.16, .14, bnl) + .26 * smoothstep(.34, .62, bnl);
      bpt = max(reflectedLight.directDiffuse - getGradientIrradiance(bn, directionalLights[0].direction) * directionalLights[0].color * BRDF_Lambert(bd), 0.);
    #endif
    #ifdef MON_FLAT
      // Blender 新做的怪兽贴图是平涂的（老模型的贴图里画好了明暗）：镜头常常对着太阳，看得见的那面整个在暗部，
      // 浅色的肚皮、灰石头乘上偏蓝的暗部颜色会变成青紫色。朝镜头的那面补一点光，暗部的颜色只留三成蓝紫，亮度不变
      blit += (1. - blit) * .38 * clamp(dot(bn, bv), 0., 1.);
      bsh = mix(vec3(dot(uSh, vec3(.299, .587, .114))), uSh, .3);
    #endif
    float bwy = cameraPosition.y + dot(viewMatrix[1].xyz, -vViewPosition);
    float bao = mix(.74, 1., smoothstep(-.02, .42, bwy));
    float bf = 1. - clamp(dot(bn, bv), 0., 1.);
    float brim = smoothstep(.42, .78, bf) * smoothstep(-.15, .45, dot(bn, uRimD));
    float bgl = pow(bf, 2.2);
    outgoingLight = bd * mix(bsh, uLi, blit) * bao + min(bpt, bd * 1.1 + .08) + (bd * .55 + .45) * uRimC * brim * uRimK + (bd * .5 + .5) * uGlC * bgl + totalEmissiveRadiance * (.22 + 1.1 * bf * sqrt(bf));   // 泛白、属性光：边上亮、中间淡，身上的花纹和脸一直看得清
    if (uDis.x > 0.) {   // 化开 / 凑起来：一片片噪声、脚先来头先走，边上一圈亮
      vec3 wp = cameraPosition + vec3(dot(viewMatrix[0].xyz, -vViewPosition), dot(viewMatrix[1].xyz, -vViewPosition), dot(viewMatrix[2].xyz, -vViewPosition));
      float dv = (1. - clamp((wp.y - uDis.y) / uDis.z, 0., 1.)) * .55 + (dn3(wp * 7.) * .65 + dn3(wp * 17.) * .35) * .45, dt = uDis.x * 1.06 - .03;
      if (dv < dt) discard;
      float de = 1. - smoothstep(0., .10, dv - dt);
      outgoingLight = mix(outgoingLight, uDisC * (.8 + .5 * de), clamp(de * 1.2, 0., 1.));
    }
  }
#include <opaque_fragment>`;
  function lookPatch(mat) {
    if (!mat || !mat.isMeshToonMaterial || mat.userData.b3look) return mat;
    mat.userData.b3look = true;
    mat.userData.uDis = { value: new T3.Vector4(0, 0, 1, 0) }; mat.userData.uDisC = { value: new T3.Color(1, 1, 1) };   // 化开多少、脚底多高、多高；边上的光
    const prev = mat.onBeforeCompile, k0 = mat.customProgramCacheKey();   // 稀有色、幻彩已经改过着色器：接着它的改
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, LK, { uDis: mat.userData.uDis, uDisC: mat.userData.uDisC });
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + LOOK_PARS).replace('#include <opaque_fragment>', LOOK_MAIN);
    };
    mat.customProgramCacheKey = () => k0 + '|b3look';
    return mat;
  }
  // 训练师的材质（EchoPeople3D 按这个函数缓存，所以整个文件只有这一个；彻底释放渲染器时把显卡那份放掉，材质留着下次用）
  const PMATS = [];
  // 水上打的时候训练师泡在水里：人身上低于这个高度（战斗坐标的 y，水面 = 0）的部分不画——水面是透明的、不写深度，挡不住水下的腿。-1e4 = 不切（同时只有一场战斗，共用一份）
  const WCLIP = { value: -1e4 };
  const CLIP_FS = 'if (uWc > -1e3) { vec3 wq = cameraPosition + vec3(dot(viewMatrix[0].xyz, -vViewPosition), dot(viewMatrix[1].xyz, -vViewPosition), dot(viewMatrix[2].xyz, -vViewPosition)); if (wq.y < uWc) discard; }';
  function clipPatch(mat) {
    const prev = mat.onBeforeCompile, k0 = mat.customProgramCacheKey();
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      sh.uniforms.uWc = WCLIP;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWc;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + CLIP_FS);
    };
    mat.customProgramCacheKey = () => k0 + '|wclip';
    return mat;
  }
  const personMat = (kind, p) => {
    if (kind === 'line') {   // 新人物的描边（people3d.js 的 lineMat）：水上打时水下那截也切掉。
      // 描边是 MeshBasicMaterial，片元里没有 vViewPosition（CLIP_FS 用不了），世界高度自己从顶点带过来
      const b = p.base, m = b.clone(), prev = b.onBeforeCompile;
      m.onBeforeCompile = function (sh, r) {
        if (prev) prev.call(this, sh, r);
        sh.uniforms.uWc = WCLIP;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWcY;').replace('#include <project_vertex>', '#include <project_vertex>\n  vWcY = (modelMatrix * vec4(transformed, 1.0)).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWc; varying float vWcY;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (uWc > -1e3 && vWcY < uWc) discard;');
      };
      m.customProgramCacheKey = () => b.customProgramCacheKey() + '|wclip'; m.userData.pLine = true;
      return m;
    }
    const m = clipPatch(lookPatch(new T3.MeshToonMaterial(kind === 'face' || kind === 'model' ? Object.assign({ map: p && p.map }, (p && p.opts) || {}) : { vertexColors: true })));
    if (kind === 'model') m.defines.MON_FLAT = 1;   // Blender 做的人：褶子、衣服之间的影子都画在贴图里，和新怪兽一样补一点光，脸不发紫
    PMATS.push(m);
    return m;
  };

  // 上一场战斗用完留下来的 3D 画面（见 create 开头和里面的 park / revive / kill）；留着不用的时候挂在一个空壳上，不抓着上一场战斗的 DOM
  let PARKED = null;
  const PARK_HOST = document.createElement('div');

  function create(host, opts) {
    opts = opts || {};
    const Q = QUAL[opts.quality] ? opts.quality : 'mid', QS = QUAL[Q];
    let H = opts.world && opts.world.renderer ? opts.world : null;   // 大地图给的「住处」（合同 §3.1）；没有就自己有渲染器、自己有画布
    // 画面留着接着用（2026-11-15）：一场战斗 destroy() 以后，渲染器、画布、材质池、编译好的着色器、共用几何体都还留着（park），
    // 下一场画质一样就直接接手（revive）——不用新建 WebGL、不用重新编译着色器，开战不卡；也不会每打一场就漏一份：
    // 以前每场新建一个渲染器，three.js 挂在共用材质 / 模型上的 dispose 监听把旧渲染器、旧画布、连同整个旧战斗画面的 DOM 一直抓着不放
    // （30 场：页面节点 476 → 3347、监听 84 → 208、JS 内存 9 → 26MB）。画质不一样（很少见）才把留着的那个彻底释放（kill）、另建一个。
    // 有世界的时候留下来的是场景、池子和着色器（渲染器是世界的，不归这里放）
    const KEY = Q + (opts.shadows !== false ? '+s' : '') + (H ? '+w' : '');
    if (QUIET && QUIET.H !== H) QUIET.stop();   // 真的开战了：看不见的那一场（warmUp）当场收掉，下面直接接着用
    if (PARKED) { const p = PARKED; PARKED = null; const a = p.key === KEY ? p.revive(host, opts) : null; if (a) return a; p.kill(); }
    // drawAt 上一次画的时刻、wasAct 上一帧是不是「有东西在动」（见 active）、hostH 战场现在多高（0 = 没显示出来）、beat 没显示时只走逻辑的慢定时器
    // sized 上一次 resize 用的尺寸（没变就不重设画布：重设会把画面清空一帧）；stepAt 上一次走逻辑的时刻
    let raf = 0, last = 0, alive = true, nextDraw = 0, fxNow = 0, monT = 0, warmed = false, drawAt = 0, stepAt = 0, wasAct = true, hostH = 0, beat = 0, sized = '';
    // 战斗里的钟：平常和真的时间一样走，hurry（界面上「加快」）时走三倍。镜头、指挥、过场、等待都照它；只有闪屏的限频看真的时间
    const VC = { p: performance.now(), v: performance.now(), r: 1 };
    const vnow = () => VC.v + (performance.now() - VC.p) * VC.r;
    // 这一场战斗里的等待：destroy 时全部当到点了——还在跑的放招流程马上走完，不会拖到下一场战斗里去
    const naps = new Set();
    const napSet = n => { n.t = setTimeout(() => { naps.delete(n); n.res(); }, Math.max(0, (n.end - vnow()) / VC.r)); };
    const sleep = ms => new Promise(res => { if (!alive) { res(); return; } const n = { t: 0, res, end: vnow() + ms }; naps.add(n); napSet(n); });
    function setRate(r) {
      if (r === VC.r) return;
      const p = performance.now(); VC.v += (p - VC.p) * VC.r; VC.p = p; VC.r = r;
      naps.forEach(n => { clearTimeout(n.t); napSet(n); });
    }
    let canvas = null, renderer;
    // 有全屏合成的画质：抗锯齿在离屏缓冲里做（MSAA），画布自己不用再做一遍
    const GLOPT = { antialias: !QS.post, alpha: false, powerPreference: 'default' };
    if (H) renderer = H.renderer;
    else {
      canvas = document.createElement('canvas');   // 画面丢了重建时会换一张（见 glRebuild）
      canvas.className = 'b3d';
      try { renderer = new T3.WebGLRenderer(Object.assign({ canvas }, GLOPT)); } catch (e) { return null; }
      if (!renderer.getContext()) return null;
      renderer.shadowMap.enabled = opts.shadows !== false;
      renderer.shadowMap.type = T3.PCFShadowMap; renderer.shadowMap.autoUpdate = false;   // 影子什么时候重画由 renderScene 定
      renderer.info.autoReset = false;
    }
    // 贴图各向异性过滤的上限：现在就问显卡。等远景画载完再问，正赶上显卡在编译着色器，这一句要白等几十毫秒
    let ANISO = 1;
    try { ANISO = Math.min(4, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1); } catch (e) { /* 忽略 */ }
    // ---------- 画面丢了（webglcontextlost：切去微信再回来、系统收回显存）：不留黑屏（评估第 15 条）----------
    // 自己的画布：丢了先不画；恢复了（three.js 自己重建 GPU 资源）就重画影子、重新预编译特效；2.5 秒还没恢复，换一张新画布、新的 WebGL 接着画——
    // 场景、怪兽、特效都是 CPU 这边的对象，换一个渲染器照样能画，战斗不用重来。画在世界里的时候由世界重建渲染器，建好了叫 rehost()
    const GL = { lost: 0, n: 0 };
    const glLog = m => { try { if (window.EchoErr) EchoErr.log('gl', m, 'battle3d'); } catch (e) { /* 忽略 */ } };
    const WATCH = new Map();   // 画布 → 挂在它上面的两个监听（换画布、彻底释放时要摘掉：不然旧画布抓着整个战斗画面不放）
    function glWatch(c) {
      const lost = e => { e.preventDefault(); if (c === canvas && alive) { GL.lost = performance.now(); GL.n++; glLog('对战 3D 画面丢了'); } };   // 留着没在用时丢的不算（revive 时会查）
      const back = () => { if (c !== canvas) return; GL.lost = 0; glFresh(); renderer.shadowMap.needsUpdate = true; try { resize(); } catch (e) { /* 忽略 */ } };
      c.addEventListener('webglcontextlost', lost, false);
      c.addEventListener('webglcontextrestored', back, false);
      WATCH.set(c, [lost, back]);
    }
    function glUnwatch(c) {
      const w = WATCH.get(c); if (!w) return;
      c.removeEventListener('webglcontextlost', w[0], false); c.removeEventListener('webglcontextrestored', w[1], false);
      WATCH.delete(c);
    }
    // 换了渲染器 / 显存清空以后：预热、钉住的程序、合成用的缓冲都重来
    function glFresh() { warmed = false; pinned = 0; sized = ''; postReset(); if (RT1) { RT1.dispose(); RT1 = null; } }
    if (canvas) glWatch(canvas);
    // 现在画进哪：离屏缓冲（世界的、自己的）还是直接画到屏幕——着色器要不要自己换算颜色空间看它，预编译时要对得上
    const toRT = () => (H ? (H.tier ? H.tier !== 'low' : QS.post) : QS.post && POK);
    let POK = true, RT1 = null;   // POK：全屏合成自检过不过
    const rt1 = () => RT1 || (RT1 = new T3.WebGLRenderTarget(1, 1));
    // 后台编译着色器：显卡支持并行编译（KHR_parallel_shader_compile）才用 compileAsync，返回「编译好了」的 Promise；
    // 不支持的就只把程序建出来（第一次用到时才真的编译），返回 null。rt：true = 一定画进离屏缓冲（影子的深度材质）
    const compileA = (obj, c, sc, rt) => {
      let par = false;
      try { par = !!renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile'); } catch (e) { /* 忽略 */ }
      const r0 = renderer.getRenderTarget(), n0 = (renderer.info.programs || []).length;
      renderer.setRenderTarget(rt || toRT() ? rt1() : null);
      try {
        if (par) return renderer.compileAsync(obj, c, sc);
        renderer.compile(obj, c, sc);
        return null;
      } finally { renderer.setRenderTarget(r0); pinPrograms(n0); }
    };
    // 编译过的着色器程序都钉住（引用数 +1）：three.js 默认在最后一个用它的材质释放时把程序删掉，而怪兽、场地的材质每场战斗都换新的——
    // 钉住以后下一场直接用，不用重新编译。画在世界里时只钉自己画的时候新冒出来的那几个（n0 = 画之前有几个），世界的程序不碰
    let pinned = 0;
    function pinPrograms(n0) {
      const ps = renderer.info.programs || [];
      for (let i = H ? (n0 || 0) : 0; i < ps.length; i++) if (!ps[i].b3pin) { ps[i].b3pin = true; ps[i].usedTimes++; }
      pinned = ps.length;
    }
    function glRebuild() {
      const nc = document.createElement('canvas');
      nc.className = 'b3d';
      let nr = null;
      try { nr = new T3.WebGLRenderer(Object.assign({ canvas: nc }, GLOPT)); } catch (e) { nr = null; }
      if (!nr || !nr.getContext()) { GL.lost = performance.now(); return false; }   // 还是建不出来：过 2.5 秒再试
      nr.shadowMap.enabled = renderer.shadowMap.enabled; nr.shadowMap.type = renderer.shadowMap.type; nr.shadowMap.autoUpdate = false; nr.shadowMap.needsUpdate = true; nr.info.autoReset = false;
      const old = renderer, oc = canvas;
      renderer = nr; canvas = nc; glWatch(nc);
      glUnwatch(oc);
      try { old.dispose(); } catch (e) { /* 丢了的画面释放不干净也没关系 */ }
      if (oc.parentNode) oc.replaceWith(nc);
      GL.lost = 0; glFresh();
      try { resize(); } catch (e) { /* 忽略 */ }
      glLog('对战 3D 画面已重建');
      return true;
    }
    const scene = new T3.Scene();
    const cam = new T3.PerspectiveCamera(40, 1, .12, 240);
    const view = { w: 1, h: 1 };
    const CAMK = Object.assign({}, window.__CAMK || {});   // 调试时用 window.__CAMK 覆盖机位系数（el 俯角、fov、pad、az）
    const hemi = new T3.HemisphereLight(0xeaf6ff, 0x9fcf7a, 1.5);
    const sun = new T3.DirectionalLight(0xfff1d8, 2.2);
    sun.position.set(-3, 7, 4); sun.castShadow = opts.shadows !== false && renderer.shadowMap.enabled; sun.shadow.mapSize.set(QS.shadow, QS.shadow);
    Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 1, far: 24 }); sun.shadow.bias = -.001; sun.shadow.radius = 2.5;
    scene.add(hemi, sun);
    // 特效不往 alpha 里写东西（世界的后期拿 alpha 当描边的开关）：不透明的（怪兽、人）总是先画完，半透明的第一个画的是这个看不见的小三角，
    // 它把「写 alpha」锁上，这一遍画完再打开（renderScene）——一遍就画完，不用为了 alpha 把场景画两次
    const LOCK = new T3.Mesh(new T3.BufferGeometry(), new T3.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, depthTest: false, colorWrite: false }));
    LOCK.geometry.setAttribute('position', new T3.BufferAttribute(new Float32Array(9), 3));
    LOCK.frustumCulled = false; LOCK.renderOrder = -1e6; LOCK.userData.b3keep = true;
    LOCK.onBeforeRender = r => { try { r.getContext().colorMask(true, true, true, false); r.state.buffers.color.setLocked(true); } catch (e) { /* 忽略 */ } };
    LOCK.onAfterRender = () => {};
    scene.add(LOCK);
    const unlockA = () => { try { renderer.state.buffers.color.setLocked(false); renderer.getContext().colorMask(true, true, true, true); } catch (e) { /* 忽略 */ } };
    // 减少动态效果（系统设置）时只用默认机位；减少动态效果或关了运镜：不运镜、不放慢、不闪屏（FX_SPEC §6）
    let RM = false, CINE = true;
    const readOpts = () => { RM = opts.reduced != null ? !!opts.reduced : !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); CINE = opts.cinematic !== false && !RM; };
    readOpts();   // 每场战斗开头读一遍（revive 也读）
    const EZ = {
      io: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2,
      out: k => 1 - Math.pow(1 - k, 3),
      in: k => k * k * k,
      sine: k => .5 - Math.cos(k * Math.PI) / 2,
      expo: k => k >= 1 ? 1 : 1 - Math.pow(2, -9 * k),
      back: k => { const q = k - 1; return 1 + 2.4 * q * q * q + 1.4 * q * q; },   // 冲过头一点再回来
    };
    const rnd = (a, b) => a + Math.random() * (b - a);
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, k) => a + (b - a) * k;
    const sph = s => V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(s);
    const C = h => new T3.Color(h), C0 = C;
    const lum = c => c.r * .3 + c.g * .59 + c.b * .11;   // 线性颜色的亮度
    const DIM = .09;
    // 统计（给 tools/fx.html、tools/fx-shots.js 看）：同时最多多少粒子、闪屏次数、被限频跳过的闪屏、出招超时
    const stats = { peak: 0, flashes: 0, flashSkipped: 0, over: 0, move: null, drawn: 0, calls: 0, tris: 0, shadows: 0 };   // drawn：一共画了多少帧；calls / tris：画战斗那一遍（含影子）的绘制次数、三角形；shadows：影子图重画了几次

    // ---------- 屏幕级的特效：一套字段，世界的后期和自己的合成读的是同一份（合同 §3.1 的 H.fx） ----------
    const FX0 = { mood: { k: 0, col: C('#22305a'), sky: C('#101a3a') }, distort: [], radial: { x: 0, y: 0, z: 0, k: 0 }, chroma: 0, bloom: 1, veil: { col: C('#ffffff'), k: 0 }, lights: [] };
    let FXO = FX0;
    const useFx = () => {
      FXO = H ? (H.fx = H.fx || {}) : FX0;
      Object.keys(FX0).forEach(k => { if (FXO[k] == null) FXO[k] = k === 'distort' || k === 'lights' ? [] : typeof FX0[k] === 'object' ? Object.assign({}, FX0[k]) : FX0[k]; });
    };
    useFx();
    // 扭曲（最多 6 处，交出去最强的 4 处）、径向模糊、色差、全屏淡色；都按特效时间走，定住（freeze）时不走
    const SCR = { d: [], free: [], rad: null, chr: null, veil: null };
    function distort(at, o) {
      if (RM || !at) return;
      o = o || {};
      if (SCR.d.length >= 6) SCR.free.push(SCR.d.shift());
      const e = SCR.free.pop() || { x: 0, y: 0, z: 0, r: 1, amt: 0, ring: true };
      e.x = at.x; e.y = at.y; e.z = at.z; e.R = o.r || 1.2; e.A = o.amt == null ? 1 : o.amt; e.L = Math.max(.08, o.life || .5); e.ring = o.ring !== false; e.t = 0;
      e.follow = o.follow || null; e.r = .01; e.amt = 0;
      SCR.d.push(e);
    }
    const radial = (at, amt, ms) => { if (RM || !at) return; SCR.rad = { p: at.clone ? at.clone() : V(at.x, at.y, at.z), a: amt == null ? 1 : amt, L: (ms || 260) / 1000, t: 0 }; };
    const chroma = (amt, ms) => { if (RM) return; const a = amt == null ? 1 : amt; if (!SCR.chr || SCR.chr.a * (1 - SCR.chr.t / SCR.chr.L) < a) SCR.chr = { a, L: (ms || 220) / 1000, t: 0 }; };
    const veil = (col, k, ms) => { SCR.veil = { k: Math.min(.5, k), L: (ms || 300) / 1000, t: 0 }; if (FXO.veil.col && FXO.veil.col.isColor) FXO.veil.col.set(col); else FXO.veil.col = C(col); };
    function stepScreen(dt) {
      for (let i = SCR.d.length - 1; i >= 0; i--) {
        const e = SCR.d[i]; e.t += dt; const k = e.t / e.L;
        if (k >= 1) { SCR.d.splice(i, 1); SCR.free.push(e); continue; }
        if (e.follow) { e.x = e.follow.x; e.y = e.follow.y; e.z = e.follow.z; }
        if (e.ring) { e.r = e.R * (.26 + .74 * EZ.out(k)); e.amt = e.A * (1 - k) * (1 - k) * Math.min(1, k * 8); }   // 刚开始不画：打击停顿正好定在这一下，一个小白圈套着一个白点，像瞄准镜
        else { e.r = e.R; e.amt = e.A * Math.min(1, k * 5) * Math.min(1, (1 - k) * 3); }
      }
      const D = FXO.distort; D.length = 0; for (let i = Math.max(0, SCR.d.length - 4); i < SCR.d.length; i++) D.push(SCR.d[i]);
      const r = SCR.rad, R = FXO.radial; if (r) { r.t += dt; const k = r.t / r.L; if (k >= 1) SCR.rad = null; R.x = r.p.x; R.y = r.p.y; R.z = r.p.z; R.k = k >= 1 ? 0 : r.a * Math.min(1, k * 6) * (1 - k) * (1 - k * .4); } else R.k = 0;
      const c = SCR.chr; if (c) { c.t += dt; const k = c.t / c.L; FXO.chroma = k >= 1 ? 0 : c.a * (1 - k) * (1 - k); if (k >= 1) SCR.chr = null; } else FXO.chroma = 0;
      const v = SCR.veil; if (v) { v.t += dt; const k = v.t / v.L; FXO.veil.k = k >= 1 ? 0 : v.k * Math.min(1, k * 5) * (1 - k); if (k >= 1) SCR.veil = null; } else FXO.veil.k = 0;
    }
    function clearScreen() { SCR.d.length = 0; SCR.rad = SCR.chr = SCR.veil = null; stepScreen(0); }
    // ---------- 场地 ----------
    const env = new T3.Group(); scene.add(env);
    env.userData.noFx = true;   // 发光后期换材质时不用进去找（见 swapOn）
    let drifters = [];          // 会飘的云（每帧挪一点）
    // 站位：自己在左、对手在右，都在一条斜线上（自己近一点、对手远一点，有前后）；竖屏错得开一些。只在画面大小变了的时候重排
    const SIDES = ['me', 'foe'], ARENA_C = V(0, 0, 0);
    const POS = { me: V(-1.5, 0, .26), foe: V(1.5, 0, -.26) };
    // 训练师站在自己怪兽的后面、外面一点：不挡怪兽，也不出画面
    const TPOS = { me: V(-2.5, 0, -1.25), foe: V(2.5, 0, -1.55) };
    let layKey = '', LAY = { k: 'w', gap: .95, z: .28 };
    const GOAL = { me: V(-1.5, 0, .26), foe: V(1.5, 0, -.26) };   // 该站哪儿（POS 平滑地走过去）
    // 一只怪兽站着时往左、往右各伸出多远（尾巴、翅膀也算），写进 out
    const XT = [0, 0];
    function sideExt(side, out) {
      const m = M[side]; if (!m || !m.ext) { out[0] = -.6; out[1] = .6; return out; }
      const a = m.yaw + homeTurn(m), c = Math.cos(a), s = Math.sin(a), e = m.ext; let lo = 0, hi = 0;
      for (let i = 0; i < 4; i++) { const x = (e[i & 1] * c + e[2 + (i >> 1)] * s) * .86; lo = Math.min(lo, x); hi = Math.max(hi, x); }
      out[0] = Math.max(-1.25, lo); out[1] = Math.min(1.25, hi); return out;
    }
    // 两只隔多远：看它们各有多宽，中间留一条招式飞得开的空当；人站在自己怪兽的斜后面
    function spread(snap) {
      const a = sideExt('me', XT)[1], al = XT[0], b = -sideExt('foe', XT)[0], br = XT[1], x = clamp((a + b + LAY.gap) / 2, .86, 1.75);
      GOAL.me.set(-x, 0, LAY.z); GOAL.foe.set(x, 0, -LAY.z);
      if (snap) { POS.me.copy(GOAL.me); POS.foe.copy(GOAL.foe); }
      TW.me = -al; TW.foe = br; TW.c = 99; placeTr();
      SW.dirty = true;
    }
    // 训练师站哪儿：照镜头平常的方位（SW.c）算，从画面上看总在自己怪兽的外侧、后面一步，露出大半个人
    const TW = { me: .6, foe: .6, c: 99, fin: '', fy: 0 };   // fin：结算时镜头看着哪一边（主人站到怪兽旁边、脸朝镜头 fy）
    function placeTr() {
      if (TW.fin || Math.abs(SW.c - TW.c) < .07) return;
      TW.c = SW.c; const c = Math.cos(SW.c), s = Math.sin(SW.c), t = LAY.k === 't', P = TSE.pose || (TSE.pose = mkPose()), el = elBase(), more = t ? .72 : .9;
      SIDES.forEach((sd, i) => {
        // 怪兽比人的肩膀高（大块头、翅膀、壳）：人再往外挪一点，不然从画面上看只剩一顶帽子
        const tl = M[sd] ? clamp(((M[sd].top || M[sd].hgt) - .95) * (t ? 1.6 : 1.2), 0, .75) : 0, sg = i ? 1 : -1;
        let o = sg * ((t ? clamp(TW[sd] * .5 + .62, .8, 1.2) : clamp(TW[sd] * .6 + .58, .95, 1.4)) + tl); const d = t ? 1.75 : i ? 1.15 : 1.05;   // 竖屏窄，人往后站一大步：从怪兽肩膀上面露出头和胸口
        // 上面是估的。新做的怪兽翅膀往后、往两边张开（朝镜头的那片翅膀投到画面上比人站的地方还靠外），水上人又泡低了一截：常常只剩一个背包。
        // 照平常的镜头真的看一眼——镜头来回走的中间、一半和快到两头（怪兽也跟着往镜头转一半；减少动态效果时镜头不走，只看中间）——头和胸口露不出来就再往外挪，最多再挪 more（镜头取景带着人，会跟着退一点）
        for (let k = 0, n = Math.round(more / .06); ; k++) {
          TPOS[sd].set(GOAL[sd].x + c * o - s * d, 0, GOAL[sd].z - s * o - c * d);
          if (k >= n || !M[sd] || (RM ? TSE.az0 : TSE.az).every(f => trSeen(sd, TPOS[sd].x, TPOS[sd].z, homePose(SW.c + f * SW.amp, el, P), 0, (SW.c + f * SW.amp) * .5) === 1)) break;
          o += sg * .06;
        }
        if (TR[sd] && !TR[sd].run) TR[sd].go = true;
      });
    }
    // 训练师露不露脸：从 pose 看过去，站在 (x, z) 的人，头（和胸口）有没有落在自己怪兽的轮廓里。
    // 轮廓是一摞按高度分层的盒子（measure 量的 bands：翅膀、耳朵只在上面几层张开，下面几层窄），按这时怪兽转的方向摆好，每层投到画面上取外框。
    // 1 = 露出来了，0 = 被挡着，2 = 头已经出了画面（lim：画面左右边在投影里多远，0 = 不管；结算的镜头不带着人取景）
    // tw：怪兽这时多转了多少（镜头绕着走，它跟着往镜头转方位的一半，见 m.aim）；mh / mc：头、胸口外面留多宽的边（世界里的长度，不给就用 TSE 的）
    // az：镜头来回走到哪几处要看（幅度的几成；最两头停得最久，按 .85 看：再往外人要挪得太远，怪兽跟着变小）；az0：减少动态效果时镜头不走，只看中间
    // k：每层的四边按几成算（转过去的方盒子角比真的身子靠外）；fc：结算时站到旁边，胸口外面留得宽一些（大半个身子露出来）
    const TSE = { pose: null, az: [0, -.5, .5, -.85, .85], az0: [0], p: [0, 0, 0], r: new Float32Array(32), head: 1.18, chest: .86, mh: .14, mc: .06, k: .88, fc: .2 };   // 人 1.34 高：头、胸口多高
    function trSeen(sd, x, z, pose, lim, tw, mh, mc) {
      const m = M[sd]; if (!m || !m.ext) return 1;
      const E = m.ext, h = m.top || m.hgt, G = GOAL[sd], g = gy(G.x, G.z), a = m.yaw + homeTurn(m) + (tw || 0), ca = Math.cos(a), sa = Math.sin(a), q = TSE.p, C = pose.pos;
      let fx = pose.look.x - C.x, fy = pose.look.y - C.y, fz = pose.look.z - C.z; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      const rl = Math.hypot(fx, fz) || 1, rx = -fz / rl, rz = fx / rl, ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
      const pr = (px, py, pz) => { const ax = px - C.x, ay = py - C.y, az = pz - C.z, w = ax * fx + ay * fy + az * fz; if (w < .2) return false; q[0] = (ax * rx + az * rz) / w; q[1] = (ax * ux + ay * uy + az * uz) / w; q[2] = w; return true; };
      // 每一层（没量过就整只一层）投到画面上的框
      const BB = m.bands || [E], nb = BB.length, R4 = TSE.r; let nr = 0;
      for (let b = 0; b < nb; b++) {
        const F = BB[b]; if (!F) continue; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (let k = 0; k < 8; k++) {
          const ex = F[k & 1] * TSE.k, ez = F[2 + (k >> 1 & 1)] * TSE.k;
          if (!pr(G.x + ex * ca + ez * sa, g + h * (b + (k & 4 ? 1 : 0)) / nb, G.z - ex * sa + ez * ca)) return 1;
          x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
        }
        R4[nr++] = x0; R4[nr++] = x1; R4[nr++] = y0; R4[nr++] = y1;
      }
      const ty = gy(x, z) - (onWater() ? SINK : 0), M2 = [mh == null ? TSE.mh : mh, mc == null ? TSE.mc : mc];
      for (let j = 0; j < 2; j++) {   // 头留出小半个脑袋宽的边，胸口留一点
        if (!pr(x, ty + (j ? TSE.chest : TSE.head), z)) return 1;
        const e = M2[j] / q[2];
        if (!j && lim && Math.abs(q[0]) + e > lim) return 2;
        for (let i = 0; i < nr; i += 4) if (q[0] > R4[i] - e && q[0] < R4[i + 1] + e && q[1] > R4[i + 2] - e && q[1] < R4[i + 3] + e) return 0;
      }
      return 1;
    }
    function stepPos(dt) { const k = 1 - Math.exp(-dt * 5); for (let i = 0; i < 2; i++) { const p = POS[SIDES[i]], q = GOAL[SIDES[i]]; if (p.distanceToSquared(q) > 1e-6) p.lerp(q, k); } }
    // 朝向：总是侧身朝左右（我方朝右、对手朝左），再由 TURN 往镜头这边转一点露出 3/4 正脸。
    // 竖屏错开站时也不按「面朝对手」算——那样我方会背对镜头，脸就看不见了
    const yawOf = side => side === 'me' ? Math.PI / 2 : -Math.PI / 2;
    function setLayout() {
      const asp = view.w / view.h, k = asp < .8 ? 't' : asp < 1.35 ? 'm' : 'w';
      if (k === layKey) return false;
      layKey = k;
      LAY = { k, gap: k === 't' ? .62 : k === 'm' ? .8 : .95, z: k === 't' ? .42 : k === 'm' ? .36 : .28 };
      spread(true);
      SIDES.forEach(sd => { if (M[sd]) M[sd].yaw = yawOf(sd); if (TR[sd] && !TR[sd].run) { TR[sd].go = false; TR[sd].grp.position.copy(TPOS[sd]); } });
      kick();
      return true;
    }
    // 远景画（theme.backdrop）：像舞台布景一样画在最底层（不参与深度），贴在一圈很远的圆柱内壁上。
    // 竖直方向按角度摆（从场地中间、眼睛高 1.6 看）：画里的地平线在水平线往下 2.6°、地标顶（画高 15% 处）在往上 12.5°；
    // 横向一张画占 90°，左右镜像接成一整圈（镜头转到哪儿都有画）。画的下半截是平地，往下淡出，露出同色的 3D 地面
    const BD = { R: 60, AH: -.045, AT: .218, EYE: 1.6, LM: .15, FLOOR: .64, SEG: 48 };   // 半径、地平线/地标顶的角度、眼睛多高、画里地标顶和空地起点的高度比例
    const bdFail = {};   // 载不到的图记住，同一张不再反复请求
    let envTok = 0, bdCur = null, kit = null;
    const assetUrl = u => /^(https?:|data:|blob:|\/|\.\.?\/)/.test(u) ? u : (window.ECHO_BASE || '') + u;
    // file:// 打开时浏览器不让把本地图片当贴图用（跨域），就用程序画的背景
    const canLoad = url => !!url && !bdFail[url] && !(location.protocol === 'file:' && !/^(data:|blob:)/.test(url));
    // 载一张图。能行的话走 fetch → createImageBitmap：浏览器在后台线程把图解码成位图，主线程不用停下来等
    // （直接用 <img> 的话，第一次用到它的那一帧在主线程上解码：一张远景画取颜色解一次、传给显卡又解一次，各要几十毫秒）。
    // 位图要自己先上下翻好——three.js 贴图的 flipY 对位图不起作用，见 imgTex。不行（老浏览器、fetch 失败）就退回 <img>
    function loadImg(url, ok, fail) {
      if (!canLoad(url)) return;
      const viaImg = () => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => ok(img);
        img.onerror = () => { bdFail[url] = 1; if (fail) fail(); };
        img.src = url;
      };
      if (!window.createImageBitmap || !window.fetch) { viaImg(); return; }
      fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); })
        .then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none' }))
        .then(ok, viaImg);
    }
    const isBitmap = x => typeof ImageBitmap !== 'undefined' && x instanceof ImageBitmap;
    // 位图（loadImg 给的）已经自己上下翻好了，贴图就不用再翻
    const imgTex = img => { const tx = new T3.Texture(img); tx.colorSpace = T3.SRGBColorSpace; tx.anisotropy = ANISO; if (isBitmap(img)) tx.flipY = false; tx.needsUpdate = true; return tx; };
    // 释放贴图；位图占的内存也马上还掉
    const dropTex = tx => { if (!tx) return; const im = tx.image; tx.dispose(); if (isBitmap(im)) { try { im.close(); } catch (e) { /* 忽略 */ } } };
    // 把画缩成 64×64、读出像素（一张画只缩一次，后面取几块的平均色都用这一份；以前每取一块就缩一次）
    function imgPixels(img) {
      try {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64;
        const g = c.getContext('2d', { willReadFrequently: true });
        if (isBitmap(img)) { g.translate(0, 64); g.scale(1, -1); }   // 位图是上下翻过的，翻回来再读
        g.drawImage(img, 0, 0, 64, 64);
        return g.getImageData(0, 0, 64, 64).data;
      } catch (e) { return null; }
    }
    // 取画里一块区域的平均颜色（u0..u1、v0..v1 是 0–1 的比例，v 从上往下）；px = imgPixels(画)
    function avgColor(px, u0, u1, v0, v1) {
      if (!px) return null;
      const x0 = Math.floor(u0 * 64), y0 = Math.floor(v0 * 64), w = Math.max(1, Math.round((u1 - u0) * 64)), h = Math.max(1, Math.round((v1 - v0) * 64));
      let r = 0, gg = 0, b = 0;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { if (x < 0 || y < 0 || x > 63 || y > 63) continue; const i = (y * 64 + x) * 4; r += px[i]; gg += px[i + 1]; b += px[i + 2]; }
      const n = w * h; return new T3.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, T3.SRGBColorSpace);
    }
    // 圆柱的高低和大小
    function backdropGeo(hz, lm, fv) {
      const a0 = Math.PI, D = BD.R + 7;   // 画的正中在镜头正前方（-z）
      const yH = BD.EYE + D * Math.tan(BD.AH), yT = BD.EYE + D * Math.tan(BD.AT);
      const H = (yT - yH) / (hz - lm), top = yT + lm * H;   // 画的顶边在世界里的高度；v 往下每 1 就低 H
      const A = Math.PI / 2;   // 一张画占 90°（横向会按这个稍微拉伸/压缩一点），4 张接成一圈
      const f0 = fv + .03, f1 = Math.min(.99, fv + .21), vs = [0, .06, f0, f0 + (f1 - f0) * .33, f0 + (f1 - f0) * .67, f1];
      const alpha = v => v <= .06 ? v / .06 : v <= f0 ? 1 : v >= f1 ? 0 : (k => 1 - k * k * (3 - 2 * k))((v - f0) / (f1 - f0));
      // u 从 -1.5 到 2.5：[0,1] 是原图，两边镜像；首尾都落在原图正中那一列，接缝看不出来
      const fold = u => u < -1 ? u + 2 : u < 0 ? -u : u <= 1 ? u : u <= 2 ? 2 - u : u - 2;
      const NA = BD.SEG * 4, pos = [], uv = [], col = [], idx = [];
      for (let j = 0; j < vs.length; j++) {
        const v = vs[j], y = top - v * H, al = alpha(v);
        for (let i = 0; i <= NA; i++) {
          const u = -1.5 + i / BD.SEG, an = a0 + (u - .5) * A;   // 角度变大是往左转，所以贴图横向反过来
          pos.push(ARENA_C.x + Math.sin(an) * BD.R, y, ARENA_C.z + Math.cos(an) * BD.R);
          uv.push(1 - fold(u), 1 - v);
          col.push(1, 1, 1, al);
        }
      }
      for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < NA; i++) {
        const p = j * (NA + 1) + i, q = p + NA + 1;
        idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
      const geo = new T3.BufferGeometry();
      geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
      geo.setAttribute('color', new T3.Float32BufferAttribute(col, 4));
      geo.setIndex(idx);
      return geo;
    }
    // 远景画的材质：放在不透明队列里、紧跟地面画，不测深度；混合用 5 = CustomBlending（默认参数就是 SrcAlpha / OneMinusSrcAlpha），
    // 这样 3D 地面在它下面、台子和怪兽在它上面
    function backdropMat(tx) {
      const mat = new T3.MeshBasicMaterial({ map: tx, vertexColors: true, depthTest: false, depthWrite: false, fog: false, side: T3.DoubleSide });
      mat.blending = 5;
      return mat;
    }
    // bd = { tx, mat, mesh, fv, hz, lm }
    function backdropObj(bd) {
      const mesh = new T3.Mesh(backdropGeo(bd.hz, bd.lm, bd.fv), bd.mat);
      mesh.renderOrder = -1; mesh.frustumCulled = false; mesh.userData.backdrop = true;
      return mesh;
    }
    function placeBackdrop() {
      if (!bdCur) return;
      if (!bdCur.mesh) bdCur.mesh = backdropObj(bdCur);
      else { bdCur.mesh.geometry.dispose(); bdCur.mesh.geometry = backdropGeo(bdCur.hz, bdCur.lm, bdCur.fv); }   // 机位变了：只换几何体，材质（连同编译好的着色器）留着
      if (bdCur.mesh.parent !== env) env.add(bdCur.mesh);
      kick();
    }
    // 朝上的 3D 地面被半球光 + 太阳照着，颜色会偏一点（实测线性空间里约 ×0.96 / ×0.95 / ×0.87），反过来除掉，和画里的平地一个颜色
    const GROUND_L = [.964, .947, .865];
    // 把场地清掉（换场地、战斗结束）：远景画、地面、小山和云、天空的贴图都释放
    function clearEnv() {
      envTok++;
      if (bdCur) { if (bdCur.mesh && !bdCur.mesh.parent) { bdCur.mesh.geometry.dispose(); bdCur.mat.dispose(); } dropTex(bdCur.tx); bdCur = null; }
      while (env.children.length) { const o = env.children.pop(); o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) { dropTex(q.material.map); q.material.dispose(); } }); }
      drifters = [];
    }
    function setEnv(theme) {
      clearEnv();
      const tok = envTok;
      const t = Object.assign({ sky1: '#7fc8f8', sky2: '#e8f7ff', ground: '#8fd16a', hill: '#6fbf5a', pad: '#c8e6a0', rim: '#7aa85a' }, theme || {});
      const skyTex = (c1, c2) => {
        const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256;
        const g = sky.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, c1); gr.addColorStop(.7, c2); gr.addColorStop(1, c2);
        g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
        if (scene.background && scene.background.dispose) scene.background.dispose();
        const st = new T3.CanvasTexture(sky); st.colorSpace = T3.SRGBColorSpace; scene.background = st;
      };
      skyTex(t.sky1, t.sky2);
      // 有远景画的场地不要雾（画自己有空气感；3D 地面远处被画盖住）。以前先开着雾、等画载完再关：雾一开一关，场景里带雾的材质（地面、怪兽、水波）
      // 全要换一套着色器程序——开场画一出来就卡一下，预热时编译好的特效程序也白编了（之后新建的材质又得现编译）。
      // 现在一开始就按「会不会有远景画」定好；画载不到（很少见）再把雾加回来，预热重做一遍
      const bdUrl = t.backdrop ? assetUrl(t.backdrop) : '', hadFog = !!scene.fog;
      scene.fog = canLoad(bdUrl) ? null : new T3.Fog(t.sky2, 14, 34);
      if (warmed && hadFog !== !!scene.fog) warmed = false;
      const gMat = new T3.MeshLambertMaterial({ color: t.ground });
      const ground = new T3.Mesh(new T3.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), gMat);
      ground.receiveShadow = true; ground.renderOrder = -2; env.add(ground);
      // 地面贴图（可选，theme.groundTex）：一块能平铺的图
      if (t.groundTex) loadImg(assetUrl(t.groundTex), img => {
        if (tok !== envTok || !alive) { if (isBitmap(img)) img.close(); return; }
        const tx = imgTex(img); tx.wrapS = tx.wrapT = T3.RepeatWrapping; tx.repeat.set(t.groundRepeat || 14, t.groundRepeat || 14);
        gMat.map = tx; gMat.color.set('#ffffff'); gMat.needsUpdate = true;
        kick();
      });
      // 远处的小山和云（有远景画时藏起来）。小山按颜色并成两个网格，每朵云的三个球并成一个（五朵云共用一份几何体和材质）：
      // 以前 7 座山 + 15 个球是 22 个网格、22 个材质，每帧多画 22 次；现在 7 次，画出来一样
      const proc = [], hills = [[], []];
      for (let i = 0; i < 7; i++) {
        const g = new T3.SphereGeometry(3 + (i % 3), 16, 10);
        g.applyMatrix4(new T3.Matrix4().compose(V(-12 + i * 4.5, -.4, -14 - (i % 2) * 3), new T3.Quaternion(), V(1.4, .55, 1)));
        hills[i % 2].push(g);
      }
      hills.forEach((gs, k) => {
        const h = new T3.Mesh(T3.mergeGeometries(gs), new T3.MeshLambertMaterial({ color: k ? t.hill : new T3.Color(t.hill).offsetHSL(0, 0, .06) }));
        gs.forEach(g => g.dispose());
        env.add(h); proc.push(h);
      });
      const cloudG = T3.mergeGeometries([[0, 0, .8], [.8, .1, .6], [-.7, .05, .55]].map(([x, y, r]) => new T3.SphereGeometry(r, 12, 8).translate(x, y, 0)));
      const cloudM = new T3.MeshBasicMaterial({ color: '#ffffff' });
      for (let i = 0; i < 5; i++) {
        const cl = new T3.Mesh(cloudG, cloudM);
        cl.position.set(-9 + i * 5, 6 + (i % 2), -18); cl.userData.drift = .2 + i * .05; env.add(cl); proc.push(cl);
      }
      drifters = proc.filter(o => o.userData.drift);
      kick();
      if (t.backdrop) loadImg(bdUrl, img => {
        if (tok !== envTok || !alive) { if (isBitmap(img)) img.close(); return; }   // 已经换了场地
        // bdFloor：画里空地从多高开始（0–1，从上往下量）；地平线默认在它上面一点
        const fv = t.bdFloor || BD.FLOOR, tx = imgTex(img), px = imgPixels(img);
        const bd = { tx, mat: backdropMat(tx), mesh: null, fv, hz: t.horizon || fv - .06, lm: t.landmark || BD.LM };
        const show = () => {
          if (tok !== envTok || !alive) { if (bd.mesh) bd.mesh.geometry.dispose(); bd.mat.dispose(); dropTex(tx); return; }
          bdCur = bd;
          placeBackdrop();
          proc.forEach(o => { o.visible = false; });
          // 3D 地面：用画里平地那一块的平均色（theme.floor 可以强行指定）；天空：画最上面一条的颜色，镜头抬高时接得上
          const gc = t.floor ? new T3.Color(t.floor) : avgColor(px, .3, .7, fv + .05, Math.min(.98, fv + .22));
          if (gc && !t.groundTex) gMat.color.setRGB(gc.r / GROUND_L[0], gc.g / GROUND_L[1], gc.b / GROUND_L[2]);
          const top = avgColor(px, .2, .8, 0, .04);
          if (top) { const hx = '#' + top.getHexString(); skyTex(hx, hx); }
        };
        // 画先传给显卡、它的着色器在后台编译好（最多等 0.8 秒），再换上去：不然画一出来的那一帧要停下来等这两样（手机速度 200 毫秒上下）
        try {
          renderer.initTexture(tx);
          bd.mesh = backdropObj(bd);
          const p = compileA(bd.mesh, cam, scene);
          if (p) { Promise.race([p, sleep(800)]).then(show, show); return; }
        } catch (e) { /* 不行就直接换上 */ }
        show();
      }, () => { if (tok === envTok && !scene.fog) { scene.fog = new T3.Fog(t.sky2, 14, 34); warmed = false; kick(); } });
      env.userData.t = t;
      setLight(null);
    }


    // ---------- 脚下的地：世界的地（H.y）或者老布景的平地 ----------
    const gy = (x, z) => { if (!H || !H.y) return 0; const y = H.y(x, z); return y === y && y > -4 && y < 4 ? y : 0; };
    // 把地面高低抄进一张数表（特效的着色器贴地用，见 GROUND_GLSL），影子片的顶点也照着摆。开战时做一次；世界换了（rehost）再做
    let GTEX = null;
    function bakeGround() {
      const on = !!(H && H.y);
      if (!GTEX) { GTEX = new T3.DataTexture(new Float32Array(GN * GN), GN, GN, T3.RedFormat, T3.FloatType || 1015); GTEX.magFilter = GTEX.minFilter = T3.NearestFilter || 1003; GTEX.generateMipmaps = false; GTEX.needsUpdate = true; }
      GND.uHgt.value = GTEX; GND.uHg.value.set(on ? 1 : 0, GR, GN);
      if (!on) { if (PAD.m) PAD.m.visible = false; return; }
      const d = GTEX.image.data;
      for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) d[j * GN + i] = gy((i / (GN - 1) * 2 - 1) * GR, (j / (GN - 1) * 2 - 1) * GR);
      GTEX.needsUpdate = true;
      shadowPad();
    }
    // 影子片：世界的地已经画好了，这里只补一张「只有影子」的地——战斗里的怪兽、人投在上面（乘上去：暗下来、往蓝紫偏，不糊掉草的颜色）
    const PAD = { m: null };
    function shadowPad() {
      if (!sun.castShadow) return;
      if (!PAD.m) {
        const g = new T3.PlaneGeometry(GR * 1.7, GR * 1.7, 40, 40); g.rotateX(-Math.PI / 2);
        const mt = new T3.MeshLambertMaterial({ transparent: true, depthWrite: false });
        Object.assign(mt, { blending: 5, blendSrc: 200, blendDst: 202, blendSrcAlpha: 200, blendDstAlpha: 201, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -10 });
        mt.onBeforeCompile = sh => {
          sh.uniforms.uPadC = PAD.col;
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPad;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPad = position.xz;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPad; uniform vec4 uPadC;').replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
            .replace('#include <opaque_fragment>', 'float pk = (1. - getShadowMask()) * uPadC.a * (1. - smoothstep(3.6, 5.2, length(vPad))); gl_FragColor = vec4(mix(vec3(1.), uPadC.rgb, pk), 1.);')
            .replace('#include <colorspace_fragment>', '').replace('#include <dithering_fragment>', '');
        };
        mt.customProgramCacheKey = () => 'b3pad';
        PAD.m = new T3.Mesh(g, mt); PAD.m.receiveShadow = true; PAD.m.renderOrder = -50; PAD.m.frustumCulled = false; scene.add(PAD.m);
      }
      const p = PAD.m.geometry.attributes.position, a = p.array;
      for (let i = 0; i < p.count; i++) a[i * 3 + 1] = gy(a[i * 3], a[i * 3 + 2]) + .012;
      p.needsUpdate = true; PAD.m.visible = true;
    }
    PAD.col = { value: new T3.Vector4(.5, .54, .78, 1) };
    // 给特效库的场地（kit.stage，合同 §4）：有世界时草会倒、水会起浪；没有世界时也有，只是没有草
    const DUST0 = ['#e8dcb0', '#cdbb8c'], SCAR = { scorch: 'scorch', frost: 'frost', crack: 'crack', crater: 'crater', wet: 'wet', poison: 'poison', splash: 'splash', glow: 'glow' };
    const dustCol = () => { const s = H && H.surface; return s && s.dust && s.dust.length ? s.dust : DUST0; };
    const hDo = (k, ...a) => { if (!H || typeof H[k] !== 'function') return; try { H[k](...a); } catch (e) { warn('世界 ' + k + ' 出错', e); } };
    const stageObj = {
      get name() { return (H && H.surface && H.surface.name) || 'grass'; },
      get dust() { return dustCol(); },
      get chunk() { return (H && H.surface && H.surface.chunk) || '#8a6f4d'; },
      y: (x, z) => gy(x, z),
      shock(at, o) { o = o || {}; hDo('shock', at.x, at.z, { r: o.r || 3, amt: o.amt == null ? .8 : o.amt, ms: o.ms || 900, dir: o.dir || null }); },
      wind(x, z, amt, ms) { hDo('wind', x, z, amt == null ? .6 : amt, ms || 900); },
      // 留在地上的痕迹：水面上只有水花；海底、木地板、瓷砖不裂不塌（海底扬一片沙，屋里的焦痕浅一点、早点淡掉）
      scar(at, o) {
        o = o || {}; if (!kit) return null;
        const n = stageObj.name, brk = o.kind === 'crack' || o.kind === 'crater'; let kd = SCAR[o.kind] || 'scorch', life = o.life || 14, r = o.r || 1;
        if (n === 'water') { kd = 'splash'; life = Math.min(life, 2.2); }
        else if (brk && (n === 'wood' || n === 'tile' || n === 'seabed')) { puff(V(at.x, 0, at.z), 5, 1.2); return null; }
        else if (n === 'wood' || n === 'tile') life = Math.min(life, 4);
        return kit.decal(V(at.x, 0, at.z), { kind: kd, r, col: n === 'water' ? undefined : o.col, life });
      },
    };
    // ---------- 灯光 ----------
    // LB 是这块场地原来的亮度、颜色；mood 变暗、染色时在它上面算（stepMood）
    const LB = { hemi: 1.5, sun: 2.2, amb: 1, hs: C0(0xeaf6ff), hg: C0(0x9fcf7a), sc: C0(0xfff1d8), rim: C0(0xfff0cf), rk: .55, sh: C0('#ffffff'), li: C0('#ffffff') };
    function setLight(L) {
      const l = L || {}, h = l.hemi || [0xeaf6ff, 0x9fcf7a, 1.5], s = l.sun || [0xfff1d8, 2.2, [-3, 7, 4]], r = l.rim || [0xfff0cf, .55], amb = l.amb == null ? 1 : clamp(l.amb, 0, 1);
      LB.amb = amb;
      LB.hs.set(h[0]); LB.hg.set(h[1]); LB.hemi = h[2] == null ? 1.5 : h[2];
      LB.sc.set(s[0]); LB.sun = s[1] == null ? 2.2 : s[1];
      if (s[2]) { AV0.set(s[2][0], s[2][1], s[2][2]).normalize(); if (AV0.y < .34) { AV0.y = .34; AV0.normalize(); } sun.position.copy(AV0).multiplyScalar(11); }   // 太阳太低影子会拖得太长
      LB.rim.set(r[0]); LB.rk = r[1] == null ? .55 : r[1];
      // 怪兽和人：亮部跟一点太阳的颜色，暗部往天光偏（蓝紫），不会死黑；洞里（amb 小）整体暗一点，脸还看得清
      const mx = c => { const m = Math.max(c.r, c.g, c.b, .001); return c.multiplyScalar(1 / m); }, dk = .66 + .34 * amb;
      LB.li.copy(mx(LB.sc.clone())).lerp(C0('#ffffff'), .5).multiplyScalar(1.07 * dk);
      LB.sh.copy(mx(LB.hs.clone())).lerp(C0('#ffffff'), .3).multiply(AC0.setRGB(.60, .65, .90)).multiplyScalar(dk);
      PAD.col.value.set(.44 + .1 * (1 - amb), .49 + .1 * (1 - amb), .74, 1);
      MD.dirty = true; stepMood();
    }
    const AV0 = V(0, 0, 0), AC0 = C0('#ffffff');
    // ---------- 场地气氛：kit.mood(k, { col, sky, ms, hold }) ----------
    // k 0–1：场地暗下来、往 col 染，特效才亮得出来；怪兽只暗一点点，两边加一圈属性色的光。hold 毫秒后自己回来，0 = 到这一招结束。
    // 世界里由世界的「变暗」那一步画（H.fx.mood）；老布景靠灯、天空、远景画变暗。
    // 安全：变暗变亮不算闪屏，但一秒里不来回两次——刚暗下来不到 .5 秒就要亮回去的，晚一点再亮
    const MD = { k: 0, a: 0, b: 0, t0: 0, ms: 1, col: C0('#22305a'), sky: C0('#101a3a'), col0: C0('#22305a'), sky0: C0('#101a3a'), col1: C0('#22305a'), sky1: C0('#101a3a'), upAt: -9999, end: 0, dirty: true };
    function mood(k, o) {
      if (!alive) return;
      o = o || {};
      k = Math.max(0, Math.min(1, +k || 0));
      const now = vnow(), up = k > MD.b + .02;
      MD.col0.copy(MD.col); MD.sky0.copy(MD.sky);
      if (o.col) MD.col1.set(o.col);
      if (o.sky || o.col) MD.sky1.set(o.sky || o.col);
      if (MD.k < .02) { MD.col0.copy(MD.col1); MD.sky0.copy(MD.sky1); }
      MD.a = MD.k; MD.b = k; MD.ms = Math.max(120, o.ms == null ? 220 : o.ms); MD.t0 = now;
      if (up) MD.upAt = now;
      else if (k < .05 && now - MD.upAt < 500) MD.t0 = MD.upAt + 500;
      MD.end = k > 0 && o.hold > 0 ? now + o.hold : 0;
      MD.dirty = true;
    }
    function stepMood() {
      const now = vnow();
      if (MD.end && now >= MD.end) { MD.end = 0; mood(0, { ms: 420 }); }
      const e = Math.max(0, Math.min(1, (now - MD.t0) / MD.ms)), s = EZ.sine(e);
      const k = MD.a + (MD.b - MD.a) * s;
      if (!MD.dirty && k === MD.k) return;
      MD.dirty = e < 1; MD.k = k;
      MD.col.lerpColors(MD.col0, MD.col1, s); MD.sky.lerpColors(MD.sky0, MD.sky1, s);
      const F = FXO.mood; F.k = k; F.col = MD.col; F.sky = MD.sky;
      hemi.color.copy(LB.hs).lerp(MD.sky, k * .5); hemi.groundColor.copy(LB.hg).lerp(MD.col, k * .5);
      hemi.intensity = LB.hemi * (1 - k * .72); sun.color.copy(LB.sc).lerp(MD.col, k * .25); sun.intensity = LB.sun * (1 - k * .8);
      LK.uLi.value.copy(LB.li).multiplyScalar(1 - .17 * k); LK.uSh.value.copy(LB.sh).multiplyScalar(1 - .34 * k);
      LK.uRimC.value.copy(LB.rim); LK.uRimK.value = LB.rk * (1 - .3 * k);
      MDV.copy(MD.col1); const m = Math.max(MDV.r, MDV.g, MDV.b, .02); LK.uGlC.value.copy(MDV).multiplyScalar(1 / m).multiplyScalar(.85 * k);
      // 工具箱里的烟、石头跟着环境光和变暗一起暗（发光的不变）
      if (kit && kit.ambient) { const a = (.45 + .55 * LB.amb) * (1 - .55 * k), q = k * .22; try { kit.ambient(a * (1 - q) + MD.col.r * q, a * (1 - q) + MD.col.g * q, a * (1 - q) + MD.col.b * q); } catch (e) { /* 忽略 */ } }
      if (!H) {
        scene.backgroundIntensity = 1 - .72 * k;
        if (bdCur) { bdCur.mat.color.setRGB(1, 1, 1).lerp(MD.sky, k * .8); }
      }
    }
    const MDV = new T3.Color();



    // ---------- 怪兽 ----------
    const M = { me: null, foe: null };
    // 朝向：在「正对对手」的基础上再转多少。我方平时侧过身来、露出 3/4 正面（图生 3D 的模型背面最难看），
    // 出招时才转过去对着对手，打完再转回来
    const TURN = { me: -.62, foe: .62 }, TURN_ATK = .1;
    // 身子扁的（从侧面看只有一片叶子那么薄，比如鱼）：平时多朝镜头转一些，出招时也不完全侧过去。flat 0–1 有多扁
    const flat = m => { const E = m.ext; return E ? clamp((.82 - (E[3] - E[2]) / Math.max(.2, E[1] - E[0])) / .42, 0, 1) : 0; };
    const homeTurn = m => TURN[m.side] * (1 + .4 * flat(m)), atkTurn = m => { const f = flat(m); return TURN_ATK * (1 - f) + TURN[m.side] * 1.25 * f; };
    // 身高：按手册的大小（sz 0.8–1.3、第几阶、神兽）拉开一点差距，但最小的也看得清脸、最大的放得下；又长又扁的按身长收一点
    function sizeOf(sp, R) {
      const st = (sp.sz || 1) * (sp.stage === 1 ? .9 : sp.stage === 3 ? 1.1 : 1);   // 0.72–1.43
      let h = 1.0 + .42 * Math.max(0, Math.min(1, (st - .72) / .71));
      if (sp.legend) h = 1.5;
      const wd = R.wide || 1;   // 侧面看有多长（相对身高）
      if (h * wd > 1.75) h = Math.max(.92, 1.75 / wd);
      return h;
    }
    const BV = new T3.Vector3(), BANDS = 5;
    // 量一量这只有多宽（放在原地、没缩放时）：算镜头、脚下的影子、近身招停在哪都要用
    function measure(R) {
      const s0 = R.root.scale.x || 1, inv = new T3.Matrix4();
      R.root.updateMatrixWorld(true); inv.copy(R.root.matrixWorld).invert();
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; const pts = [];
      R.root.traverse(o => {
        if (!o.isMesh || !o.geometry || (o.material && o.material.side === T3.BackSide)) return;
        // 隔着取几百个顶点，按骨头现在的姿势算到哪儿（压缩过的模型，顶点是小整数，大小写在骨头的矩阵里——直接看几何体的框是错的）
        const n = o.geometry.attributes.position ? o.geometry.attributes.position.count : 0, st = Math.max(1, Math.floor(n / 260));
        for (let i = 0; i < n; i += st) {
          o.getVertexPosition(i, BV).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
          if (!isFinite(BV.x)) continue;
          x0 = Math.min(x0, BV.x); x1 = Math.max(x1, BV.x); z0 = Math.min(z0, BV.z); z1 = Math.max(z1, BV.z); y0 = Math.min(y0, BV.y); y1 = Math.max(y1, BV.y);
          pts.push(BV.x, BV.y, BV.z);
        }
      });
      const hu = (R.height / R.size) || 1, w = x1 > x0 ? Math.min(2.4, x1 - x0) : .9, d = z1 > z0 ? Math.min(2.6, z1 - z0) : .9;
      R.wide = Math.max(.5, Math.max(d * .86, w * .62, (d * .78 + w * .45) * .95)) / hu;   // 侧过来一点看到的宽度
      R.foot = Math.max(.42, (w + d) * .5) / hu;
      R.ext = x1 > x0 ? [Math.max(-1.3, x0) / hu, Math.min(1.3, x1) / hu, Math.max(-1.5, z0) / hu, Math.min(1.5, z1) / hu] : [-.45, .45, -.45, .45];   // 脚下那块地方的四边（自己的左右、后前）：尾巴长在后面，算镜头时两边不一样宽
      // 从下到上切 BANDS 层，每层也记四边：翅膀、耳朵只在上面几层张开（训练师站哪儿要看人头那么高的地方挡不挡，见 trSeen）
      R.bands = null;
      if (y1 - y0 > 1e-4) {
        const B = []; for (let k = 0; k < BANDS; k++) B.push([1e9, -1e9, 1e9, -1e9]);
        for (let i = 0; i < pts.length; i += 3) { const b = B[Math.min(BANDS - 1, Math.floor((pts[i + 1] - y0) / (y1 - y0) * BANDS))]; b[0] = Math.min(b[0], pts[i]); b[1] = Math.max(b[1], pts[i]); b[2] = Math.min(b[2], pts[i + 2]); b[3] = Math.max(b[3], pts[i + 2]); }
        R.bands = B.map(b => b[1] >= b[0] ? [Math.max(-1.3, b[0]) / hu, Math.min(1.3, b[1]) / hu, Math.max(-1.5, b[2]) / hu, Math.min(1.5, b[3]) / hu] : null);
      }
      return s0;
    }
    // ---------- 脚下：软的接触影 + 出招 / 轮到谁时才亮的属性色光圈（一只一块，一次画完） ----------
    const FOOT_FS = `
varying vec2 vUv; uniform vec3 uCol; uniform vec3 uCol2; uniform vec3 uSdw; uniform float uA; uniform float uR; uniform float uTime; uniform float uS;
void main() {
  vec2 p = (vUv - .5) * 2.; float r = length(p), an = atan(p.y, p.x);
  float q = r / uS, b = exp(-q * q * 5.5) * .62 + exp(-q * q * 1.6) * .22 * smoothstep(1.4, .4, q);
  b *= uA;
  float ring = 0., soft = 0.;
  if (uR > .003) {
    float R = .80 + .02 * sin(uTime * 2.6), w = .018;
    ring = smoothstep(w, w * .25, abs(r - R));
    float seg = smoothstep(.35, .55, abs(fract(an * .95493 + uTime * .16) - .5) * 2.);   // 外面一圈断开的短弧，慢慢转
    ring += smoothstep(.02, .006, abs(r - R - .085)) * seg * .8;
    float tick = smoothstep(.80, .96, cos(an * 24. - uTime * .9)) * smoothstep(.03, .0, abs(r - R + .06));
    ring += tick * .7;
    soft = smoothstep(.25, R, r) * smoothstep(R + .01, R - .02, r) * .34 + smoothstep(R + .2, R, r) * step(R, r) * .30;
    ring *= uR; soft *= uR;
  }
  vec3 c = mix(uCol, uCol2, clamp(ring, 0., 1.) * .55);
  float a = clamp(ring + soft, 0., 1.);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
  float e = smoothstep(1., .93, r);
  gl_FragColor = vec4((gl_FragColor.rgb * a + uSdw * b * (1. - a)) * e, clamp(b * (1. - a) + a * .55, 0., 1.) * e);
}`;
    const FOOT = {};   // me / foe（怪兽）、tme / tfoe（训练师）
    let TURNS = null, ACT = null;   // 轮到谁（turn）、谁在出招（act）
    function footOf(k) {
      if (FOOT[k]) return FOOT[k];
      const m = new T3.Mesh(geo('quad', () => new T3.PlaneGeometry(1, 1)), new T3.ShaderMaterial({
        uniforms: { uCol: { value: C('#ffffff') }, uCol2: { value: C('#ffffff') }, uSdw: { value: new T3.Vector3(.07, .06, .17) }, uA: { value: 0 }, uR: { value: 0 }, uS: { value: .6 }, uTime: UT },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FOOT_FS,
        transparent: true, depthWrite: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
      }));
      m.rotation.x = -Math.PI / 2; m.renderOrder = -.6; m.frustumCulled = false; m.visible = false; m.userData.noFx = m.userData.keepScene = true;
      scene.add(m);
      return (FOOT[k] = m);
    }
    function footCol(side, sp) {
      const T = window.DEX && DEX.TYPES, t = sp && sp.types && sp.types[0], col = (T && T[t] && T[t].color) || '#7aa85a', u = footOf(side).material.uniforms;
      u.uCol.value.set(col); const h = { h: 0, s: 0, l: 0 }; u.uCol.value.getHSL(h); u.uCol.value.setHSL(h.h, Math.min(1, h.s * 1.15), Math.max(.42, Math.min(.6, h.l)));
      u.uCol2.value.copy(u.uCol.value).lerp(C('#ffffff'), .75);
    }
    function stepFeet(dt) {
      for (let i = 0; i < 2; i++) {
        const side = SIDES[i], m = M[side], f = FOOT[side];
        if (f) {
          const on = !!(m && m.R.root.visible && !m.gone && m.dis < .9);
          const u = f.material.uniforms, want = on && (ACT ? ACT === side : TURNS === side) ? 1 : 0;
          u.uR.value += (want - u.uR.value) * Math.min(1, dt * (want ? 9 : 6)); if (u.uR.value < .004) u.uR.value = 0;
          f.visible = on || u.uR.value > 0;
          if (on) {
            const rs = m.R.root.scale.x / m.R.baseScale, w = Math.max(.5, m.foot) * rs, up = Math.max(0, m.air), R = Math.max(.85, w * 1.2);
            f.position.set(m.R.root.position.x, gy(m.R.root.position.x, m.R.root.position.z) + .022, m.R.root.position.z);
            f.scale.setScalar(R * 2 / .8);
            u.uS.value = Math.max(.12, w * .72 * (1 + up * .5) / (R / .8)); u.uA.value = Math.min(1, rs) / (1 + up * 2.2) * (1 - m.dis);
          } else u.uA.value = 0;
        }
        const t = TR[side], g = FOOT['t' + side];
        if (g) { g.visible = !!(t && t.grp.visible); if (g.visible) { const w = !!(H && H.water); g.position.set(t.grp.position.x, gy(t.grp.position.x, t.grp.position.z) + .02, t.grp.position.z); g.scale.setScalar(w ? .9 : 1.15); g.material.uniforms.uS.value = .52; g.material.uniforms.uA.value = w ? .45 : .9; } }
      }
    }
    // 轮到谁：脚下的光圈给谁亮着（界面可以在等玩家选招时叫 turn('me')；null = 都不亮）。出招时自己亮在出招的一方脚下
    function turn(side) { TURNS = side === 'me' || side === 'foe' ? side : null; kick(); }
    // 描边的材质大家共用一份；在世界里打时，世界里那只跟着走的和战斗里这两只不能用同一份——两个场景的灯不一样，
    // 每帧来回换着色器，第一次还会让画世界的那一遍停下来等。战斗自己留一份
    const LINES = new Map();
    function lineOf(mt) {
      let m = LINES.get(mt); if (m) return m;
      m = mt.clone(); m.onBeforeCompile = mt.onBeforeCompile; m.customProgramCacheKey = mt.customProgramCacheKey; m.userData.line = true; LINES.set(mt, m); LINES.set(m, m);
      return m;
    }
    function setMon(side, sp, hidden) {
      if (!alive) return null;   // 战斗已经结束了（晚到的调用）
      if (M[side]) dropMon(M[side]);
      const R = Mon3D.build(sp, { unique: true }), occ = [], shell = [];
      R.root.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = true;
        if (o.material && o.material.isMeshToonMaterial && !o.material.userData.own) o.material = o.material.clone();
        lookPatch(o.material);
        const mt = o.material;
        // 会动的模型：three.js 第一次画蒙皮网格时，要把每个顶点按骨骼算一遍来求包围球（只用来给物件排先后），出场那一帧白花十几到几十毫秒；
        // 直接用模型自己（绑骨骼时的姿势）的包围球
        if (o.isSkinnedMesh && o.boundingSphere === null && o.geometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o.boundingSphere = o.geometry.boundingSphere.clone(); }
        if (mt && mt.userData.sprite) o.castShadow = false;
        // 描边（只画背面的那一层）：和身子是同一个形状、同一副骨架——影子图里它画出来和身子完全重合，所以不投影子：每帧少画一半的怪兽网格，画面一样
        else if (mt && mt.side === T3.BackSide) { o.castShadow = false; shell.push(o); if (H) o.material = lineOf(mt); }
        else {
          occ.push(o);   // 身子（不算描边、纸片）：预编译影子、做残影时用
          // 贴在脸上的眼睛、嘴（带透明度裁剪的贴图）：影子落在头的影子里面，看不出来；让它投影子的话，three.js 要给每张贴图单独配一个
          // 深度材质，嘴第一次张开（第一次放招）的那一帧还得现编译一个着色器
          if (mt && mt.map && mt.alphaTest > 0) o.castShadow = false;
          o.userData.b3cast = o.castShadow;
        }
      });
      R.root.userData.noFx = true;
      const P = POS[side];
      R.root.position.set(P.x, gy(P.x, P.z), P.z);
      const yaw = yawOf(side);
      R.root.rotation.y = yaw + TURN[side];
      measure(R);
      const hgt = sizeOf(sp, R), k = hgt / Math.max(.01, R.height);
      R.root.scale.multiplyScalar(k);
      R.baseScale = R.root.scale.x;
      scene.add(R.root);
      // life：待机呼吸、重心、蹲下 / 拉长、往前倾都加在这一层（root 的缩放出场、收服要用；模型自己的骨骼动作在里面）。纸片自己会转着朝镜头，不加
      let life = null;
      if (!occ.length) life = null;
      else { life = new T3.Group(); const kids = R.root.children.slice(); kids.forEach(q => life.add(q)); R.root.add(life); }
      // tintCol / tintV：kit.aura 给怪兽身上加的属性色（自发光），每帧和受击闪白一起算；spin：大招特殊动作的原地转身（弧度，叠加在朝向上）
      // occ：身子的网格；hw：侧面看的半宽；foot：脚下的影子多大；sq / lean / roll：特效动作给的压扁拉长、前倾、侧倾（每帧和待机的叠在一起，见 stepLife）
      M[side] = {
        R, sp, side, off: V(0, 0, 0), flash: 0, talk: 0, gone: !!hidden, yaw, turn: TURN[side], spin: 0, tintCol: C('#ffffff'), tintV: 0, tinted: false, occ, shell,
        lu: V(0, 0, 0), kn: V(0, 0, 0), en: V(0, 0, 0), air: 0, leanK: 0, fk: 0, lie: 0, fy: 0, ry: 0, aim: 0, dis: 0, down: false, sqT: 0,   // 扑出去、被打退、出场的位移；离地多高；被打时往后仰；跟着镜头转；化开多少
        ext: R.ext.map(q => q * hgt), bands: R.bands && R.bands.map(b => b && b.map(q => q * hgt)), life, hgt, top: hgt * (R.top && R.height ? R.top / R.height : 1), hw: Math.max(.36, Math.min(.95, R.wide * hgt * .5)), foot: R.foot * hgt * .5, sqx: 1, sqy: 1, lean: 0, roll: 0,
        seed: Math.random() * 10, hopAt: 3 + Math.random() * 5, hopT: -1, look: 0, lookT: 0, lookAt: 2 + Math.random() * 3, bones: life ? lifeBones(R) : null, offTok: 0,
      };
      M[side].mats = mats(side);
      R.root.visible = !hidden;
      footCol(side, sp);
      spread(!introDone || !M[side === 'me' ? 'foe' : 'me']);
      // 它的着色器现在就开始在后台编译；还藏着的（等 enter() 出场的）编译完再缩得很小预画几帧——enter() 等这些做完才让它出来。
      // 没有编译出新程序（上一只同类的、上一场战斗已经编译过）就不用等、不用预画；另一只刚开始编译同一批程序的，跟着它一起等
      const mm = M[side], n0 = (renderer.info.programs || []).length, comp = monCompile(mm), fresh = (renderer.info.programs || []).length > n0;
      if (hidden && fresh) {
        const p = Promise.race([comp || Promise.resolve(), sleep(MON_WAIT)]).then(() => monPredraw(mm)).catch(e => warn('预画怪兽出错', e)).then(() => { if (PREP === p) PREP = null; });
        mm.ready = PREP = p;
      } else if (hidden && PREP) mm.ready = PREP;
      kick();
      return M[side];
    }
    const mats = side => { const a = []; M[side].R.root.traverse(o => { if (o.isMesh && o.material && (o.material.isMeshToonMaterial || o.material.userData.sprite)) a.push(o.material); }); return a; };
    // 把一只怪兽从场景里拿掉、释放。会动的模型每一只有自己的骨骼贴图（Mon3D.dispose 不管它），也在这里释放——
    // 渲染器现在一直留着，不释放的话每换一只怪兽就在显存里多留一张
    function dropMon(m) {
      dropGhosts(m);
      scene.remove(m.R.root);
      m.R.root.traverse(o => { if (o.isSkinnedMesh && o.skeleton && o.skeleton.dispose) o.skeleton.dispose(); });
      Mon3D.dispose(m.R);
    }
    // ---------- 怪兽自己的着色器：出场之前让显卡在后台编译 ----------
    // 一种怪兽模型第一次出现要好几个新程序：它自己的材质（会动的模型是蒙皮 + 贴图的卡通材质和描边）、投影子用的深度材质、残影的材质。
    // 以前是它出场、第一次被画到的那一帧现编译——整个画面停 0.3–0.5 秒（手机速度），正好是怪兽蹦出来的那一下。
    // 现在 setMon 时（怪兽还藏着）就用 compileAsync 开始编译（显卡驱动在后台线程做），enter() 等它编译完（最多 MON_WAIT 毫秒）再让怪兽出来：
    // 这段时间镜头照常走，不卡。程序按参数共用：同一类模型的第二只（比如双方都是会动的模型）不用再编译，一帧都不用等
    const MON_WAIT = 700, DEPTHW = {};   // DEPTHW：和 three.js 画影子用的深度材质参数一样的几份，只用来预编译
    let PREP = null;                     // 正在给某只怪兽编译 + 预画的那个 Promise（同时换上来的另一只跟着等）
    let noTex = null;                    // 预编译时用的占位贴图（只为了让参数对得上，不会真的画）
    // 「替身」：照着网格 o 造一个只换了材质的影子对象交给 compileAsync（不动真的网格，也不带它的子物件）
    const standIn = (o, mat) => { const p = Object.create(o); p.material = mat; p.traverse = function (f) { f(this); }; p.traverseVisible = p.traverse; return p; };
    function monCompile(m) {
      if (GL.lost) return null;
      const root = m.R.root, vis = root.visible, jobs = [], seen = {};
      try {
        root.visible = true;
        jobs.push(compileA(root, cam, scene));
        if (m.occ[0] && m.occ[0].isSkinnedMesh && QS.ghosts) jobs.push(compileA(standIn(m.occ[0], ghostMat()), cam, scene));   // 残影
        if (!noTex) noTex = new T3.Texture();
        {
          // 投影子的深度材质：画进阴影贴图（离屏缓冲、没有雾、正面的材质画背面）
          if (renderer.shadowMap.enabled) {
            const fog = scene.fog; scene.fog = null;
            try {
              m.occ.forEach(o => {
                const mt = o.material;
                if (!o.castShadow || !mt) return;
                const k = (o.isSkinnedMesh ? 'ds' : 'dm') + (mt.map ? 'u' + (mt.map.channel || 0) : '') + mt.side;
                if (seen[k]) return;
                seen[k] = 1;
                let d = DEPTHW[k];
                if (!d) { d = DEPTHW[k] = new T3.MeshDepthMaterial(); d.map = mt.map ? noTex : null; if (mt.map) noTex.channel = mt.map.channel || 0; d.side = mt.side === T3.FrontSide ? T3.BackSide : mt.side === T3.BackSide ? T3.FrontSide : T3.DoubleSide; }
                jobs.push(compileA(standIn(o, d), cam, scene, true));
              });
            } finally { scene.fog = fog; }
          }
        }
      } catch (e) { warn('预编译怪兽的着色器出错', e); }
      root.visible = vis;
      return Promise.all(jobs).then(() => {}, () => {});
    }
    // 着色器编译好了还不算完：显卡驱动「第一次真的用它画」时还要再做一部分工作，一帧里接连第一次用好几个着色器，主线程就得停下来等
    // （会动的模型出场那一帧约 150 毫秒，手机速度）；隔一帧用一个就不用等。所以怪兽出场前把它缩成千分之一大小（看不见）真的画几帧：
    // 按材质种类一帧亮出一组 → 再让它投影子（深度材质）。做完恢复原样、接着藏好
    async function monPredraw(m) {
      const root = m.R.root, meshes = [];
      root.traverse(o => { if (o.isMesh) meshes.push(o); });
      if (!alive || !m.gone || root.visible || !meshes.length || (M.me !== m && M.foe !== m)) return;
      const vis = meshes.map(o => o.visible), cast = meshes.map(o => o.castShadow), groups = [], byKey = {};
      const live = () => alive && m.gone && (M.me === m || M.foe === m);
      meshes.forEach((o, i) => {
        if (!vis[i]) return;
        const mt = o.material || {}, k = [mt.type, mt.side, !!mt.map, !!mt.transparent, mt.alphaTest > 0, !!o.isSkinnedMesh].join('|');
        if (!byKey[k]) groups.push(byKey[k] = []);
        byKey[k].push(o);
      });
      try {
        root.scale.setScalar(m.R.baseScale * .001);
        meshes.forEach(o => { o.visible = false; o.castShadow = false; });
        root.visible = true;
        for (let i = 0; i < groups.length && i < 8 && live(); i++) { groups[i].forEach(o => { o.visible = true; }); await drawn(2); }
        if (live()) { meshes.forEach((o, i) => { o.visible = vis[i]; o.castShadow = cast[i]; }); await drawn(2); }
      } finally {
        meshes.forEach((o, i) => { o.visible = vis[i]; o.castShadow = cast[i]; });
        if (m.gone) { root.visible = false; root.scale.setScalar(m.R.baseScale); }
      }
    }
    // 等画完 n 帧（画面没显示出来时按逻辑走了几步算，不会一直等下去）；destroy 时都当等到了
    const DR = [];
    const drawn = n => new Promise(res => { DR.push({ n, res }); });

    // ---------- 待机的「活」：呼吸、换重心、互相看、小跳、抖耳朵 ----------
    // 会动的模型自己有待机动作（骨骼），这里再叠一层：整个身子的呼吸和重心（life 那一层），和几根骨头的小动作（头、耳朵、尾巴）。
    // 骨头：动作每帧把算出来的姿势写进骨头；没写的（这根骨头在这个动作里不动，或者值没变）就是上一帧我们改过的样子——要先认出来、从原来的姿势重新加，不然越加越歪
    function lifeBones(R) {
      if (!R.mixer) return null;
      const L = [];
      R.root.traverse(o => {
        if (!o.isBone) return;
        const n = o.name.toLowerCase(), kind = /^head/.test(n) ? 'h' : /^ear/.test(n) ? 'e' : /^tail/.test(n) ? 't' : '';
        if (kind && L.length < 14) L.push({ b: o, kind, s: /[._]?r(\d|$|\.)/.test(n.replace(/^ear/, '')) ? -1 : 1, i: L.length, base: o.quaternion.clone(), last: new T3.Quaternion(9, 9, 9, 9) });
      });
      return L.length ? L : null;
    }
    const LQ = new T3.Quaternion(), LE = new T3.Euler(), FLV = new T3.Vector3();
    // 倒下时别陷进地里：模型自己的倒下动作是绕着脚底侧倒，身子宽的会有半边插到地下面（实测最多插进去半个身子）。
    // 倒下的那一两秒里每帧量一下蒙皮以后最低的那一点（抽三四百个顶点），低于地面就把整只往上托；在空中（被打飞）时不托
    function floorLift(m) {
      if (!m.fls) {
        const L = [], ms = []; let n = 0;
        m.R.root.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry && o.geometry.attributes.position) { ms.push(o); n += o.geometry.attributes.position.count; } });
        const st = Math.max(1, Math.ceil(n / 360));
        ms.forEach(o => { for (let i = 0, c = o.geometry.attributes.position.count; i < c; i += st) L.push(o, i); });
        m.fls = L; m.fl = 0;
      }
      const L = m.fls; if (!L.length) return 0;
      m.R.root.updateMatrixWorld(true);
      let lo = 1e9;
      for (let i = 0; i < L.length; i += 2) { const o = L[i]; if (!o.visible) continue; o.getVertexPosition(L[i + 1], FLV); FLV.applyMatrix4(o.matrixWorld); if (FLV.y < lo) lo = FLV.y; }
      if (lo > 1e8) return m.fl;
      const p = m.R.root.position, need = gy(p.x, p.z) - .02 - lo;   // 留 2 厘米陷进草里，看着是躺在地上
      m.fl = Math.max(0, m.fl + need);
      return m.fl;
    }
    function stepLife(m, t, dt) {
      const calm = !m.gone && (!m.R.mixer || m.R.cur === 'idle') && !m.talk && m.spin === 0, g = m.life, sg = m.side === 'me' ? 1 : -1, kRM = RM ? .35 : 1;
      // 看对手，偶尔往镜头 / 旁边瞟一眼
      m.lookAt -= dt; if (m.lookAt <= 0) { m.lookT = m.lookT ? 0 : (Math.random() < .5 ? -.2 : .16) * sg; m.lookAt = m.lookT ? .9 + Math.random() : 2.5 + Math.random() * 4; }
      m.look += ((calm ? m.lookT : 0) - m.look) * Math.min(1, dt * 5);
      if (g) {
        const br = Math.sin(t * 2.1 + m.seed), sw = Math.sin(t * .83 + m.seed * 2), w = kRM * (calm ? 1 : .3);
        let sy = 1 + br * .022 * w, sx = 1 - br * .013 * w, y = 0;
        // 隔几秒小跳一下（兴奋、等不及的样子）
        if (calm && !RM) { m.hopAt -= dt; if (m.hopAt <= 0 && m.hopT < 0) { m.hopT = 0; m.hopN = Math.random() < .4 ? 2 : 1; } }
        if (m.hopT >= 0) {
          m.hopT += dt / .42;
          const k = m.hopT % 1;
          if (m.hopT >= m.hopN || !calm) { m.hopT = -1; m.hopAt = 4 + Math.random() * 6; if (calm) puff(m.R.root.position, 5, .8, null, .7, true); }
          else {
            const cr = k < .22 ? Math.sin(k / .22 * Math.PI) : k > .84 ? Math.sin((k - .84) / .16 * Math.PI) : 0, ai = k > .18 && k < .86 ? Math.sin((k - .18) / .68 * Math.PI) : 0;
            y = ai * .16; sy *= 1 - cr * .085 + ai * .03; sx *= 1 + cr * .05 - ai * .015;
          }
        }
        g.scale.set(sx * m.sqx, sy * m.sqy, sx * m.sqx);
        // 倒下时往后仰（没有倒下动作的、身子长的）：绕着身子最后面贴地的那条边转，不绕脚底中间——绕中间的话后半截身子会插进地里（实测最多插进去半个身子）
        let py = y, pz = sw * .032 * w;
        if (m.down && m.leanK < 0 && m.ext) { const a = -m.leanK, ze = Math.min(0, m.ext[2]); py -= ze * Math.sin(a); pz += ze * (1 - Math.cos(a)); }
        if (m.down && !m.gone) py += floorLift(m);
        const ks = m.R.root.scale.y || 1;
        g.position.set(0, py / ks, m.down ? pz / ks : pz);
        g.rotation.set(m.lean + m.leanK + sw * .022 * w, 0, m.roll + Math.sin(t * .61 + m.seed) * .026 * w);
      }
      const L = m.bones;
      if (L && m.R.cur !== 'faint') {
        const k = kRM * (calm ? 1 : .25);
        for (let i = 0; i < L.length; i++) {
          const q = L[i], b = q.b.quaternion;
          if (!b.equals(q.last)) q.base.copy(b);
          if (q.kind === 'h') LE.set(Math.sin(t * 1.05 + m.seed) * .05 * k, m.look * 1.1, Math.sin(t * .7 + m.seed * 3) * .06 * k);
          else if (q.kind === 'e') { const p = (t * .37 + m.seed + q.i * .13) % 1, tw = p < .07 ? Math.sin(p / .07 * Math.PI * 3) * (1 - p / .07) : 0; LE.set(tw * .22 * k, 0, tw * .3 * q.s * k + Math.sin(t * 1.6 + q.i) * .03 * k); }
          else LE.set(Math.sin(t * 1.3 + q.i * .6) * .03 * k, Math.sin(t * 2.2 + m.seed - q.i * .55) * .15 * k, 0);
          b.copy(q.base).multiply(LQ.setFromEuler(LE)); q.last.copy(b);
        }
      }
    }
    // ---------- 残影：冲过去的时候，把这一刻的姿势定在原地淡掉（只有会动的模型、高 / 中画质） ----------
    // 残影和本体共用几何体，骨骼矩阵抄一份定住（不再更新）；每只怪兽最多 QS.ghosts 个，循环用，怪兽换掉时一起释放
    let GM = null;
    function ghostMat() {
      if (!GM) {
        GM = new T3.ShaderMaterial({
          uniforms: { uCol: { value: C('#ffffff') }, uOp: { value: 1 } }, transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
          vertexShader: `
#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vP;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  vN = normalize(normalMatrix * objectNormal); vP = -mvPosition.xyz;
}`,
          fragmentShader: `
uniform vec3 uCol; uniform float uOp; varying vec3 vN; varying vec3 vP;
void main() { float f = 1. - abs(dot(normalize(vN), normalize(vP))); gl_FragColor = vec4(uCol * (.22 + 1.1 * f * f), uOp); 
  #include <colorspace_fragment>
}`,
        });
      }
      return GM;
    }
    function ghost(m, col, life) {
      const src = m.occ[0];
      if (!QS.ghosts || RM || !src || !src.isSkinnedMesh || !m.R.root.visible) return;
      const G = m.gh || (m.gh = []);
      let g = G.find(x => !x.on);
      if (!g) {
        if (G.length >= QS.ghosts) { g = G.reduce((a, b) => (a.t > b.t ? a : b)); }
        else {
          const sk = new T3.Skeleton(src.skeleton.bones, src.skeleton.boneInverses), o = new T3.SkinnedMesh(src.geometry, ghostMat().clone());
          o.material.uniforms.uCol.value = C('#ffffff'); o.material.uniforms.uOp.value = 0;
          sk.update(); sk.update = () => {};   // 定住：画的时候不再跟着骨头走
          o.bind(sk, src.bindMatrix); o.frustumCulled = false; o.matrixAutoUpdate = false; o.boundingSphere = src.boundingSphere; o.userData.noFx = o.userData.keepScene = true; o.renderOrder = -.2;
          g = { o, sk, on: false, t: 0, life: 1 }; G.push(g);
        }
      }
      src.updateWorldMatrix(true, false);
      T3.Skeleton.prototype.update.call(src.skeleton);
      { const a = g.sk.boneMatrices, b = src.skeleton.boneMatrices; a.set(b.length > a.length ? b.subarray(0, a.length) : b); }   // 画过的骨架，数组补长到贴图那么大；没画过的短一点
      if (g.sk.boneTexture) g.sk.boneTexture.needsUpdate = true;
      g.o.matrix.copy(src.matrixWorld); g.o.matrixWorld.copy(src.matrixWorld); g.o.matrixWorldNeedsUpdate = true;
      g.o.material.uniforms.uCol.value.set(col || '#ffffff'); g.on = true; g.t = 0; g.life = life || .26;
      if (!g.o.parent) scene.add(g.o);
      g.o.visible = true;
    }
    function stepGhosts(m, dt) {
      const G = m.gh; if (!G) return;
      for (let i = 0; i < G.length; i++) { const g = G[i]; if (!g.on) continue; g.t += dt; const k = g.t / g.life; if (k >= 1) { g.on = false; g.o.visible = false; g.o.removeFromParent(); } else g.o.material.uniforms.uOp.value = .5 * (1 - k) * (1 - k); }
    }
    function dropGhosts(m) { if (!m.gh) return; m.gh.forEach(g => { g.o.removeFromParent(); g.o.material.dispose(); g.sk.dispose(); }); m.gh = null; }

    // ---------- 训练师：站在自己怪兽后面，出招时挥手指挥 ----------
    // 人是 people3d.js 的（EchoPeople3D.create：真的模型，没下完 / file:// 打开时是代码搭的小人），姿势用它自己的状态；
    // 指挥、扔球、垂头这几个动作它没有，等它摆好姿势再改几根骨头（poseArm）
    const TR = { me: null, foe: null }, CUE = { command: 1050, cheer: 2200, sad: 2600, throw: 900 };
    function dropTrainer(side) {
      const t = TR[side]; if (!t) return;
      TR[side] = null;
      try { t.inst.dispose(); } catch (e) { warn('收训练师出错', e); }
      t.grp.removeFromParent();
      if (FOOT['t' + side]) FOOT['t' + side].visible = false;
    }
    const restYaw = side => TW.fin === side ? TW.fy : yawOf(side) + (side === 'me' ? -.5 : .5);
    // 有世界的时候：人从大地图上站着的地方（H.at）跑到自己怪兽后面去
    function setTrainer(side, look) {
      if (side !== 'me' && side !== 'foe') return false;
      dropTrainer(side);
      const P3 = window.EchoPeople3D;
      if (!look || !alive || !P3 || !P3.create) { kick(); return false; }
      let inst = null;
      try { inst = !P3.has || P3.has(look) ? P3.create(look, { mat: personMat, detail: Q === 'low' ? 'low' : 'high', seed: side === 'me' ? .31 : .74 }) : null; } catch (e) { warn('训练师出错', e); inst = null; }
      if (!inst) { kick(); return false; }
      const grp = new T3.Group(), at = H && H.at && H.at[side], run = !!(at && !RM && Math.hypot(at.x - TPOS[side].x, at.z - TPOS[side].z) > .25); grp.position.copy(run ? at : TPOS[side]); grp.position.y = gy(grp.position.x, grp.position.z); grp.userData.noFx = grp.userData.keepScene = true; grp.add(inst.root);
      const t = TR[side] = { inst, grp, side, cue: '', at: 0, ms: 1, w: 0, run, yaw: run && at.yaw != null ? at.yaw : restYaw(side), wait: run ? .25 + (side === 'foe' ? .2 : 0) : 0, dip: run && !RM ? 0 : SINK, wet: false };
      const sh = () => { if (TR[side] !== t) return; grp.scale.setScalar(1.34 / Math.max(.6, inst.height || 1.3) * (1 + .06 * ((inst.height || 1.3) - 1.3))); [inst.body, inst.face].forEach(o => { if (o) { o.castShadow = true; o.receiveShadow = false; } }); kick(); };
      inst.onready = sh; sh();
      inst.set({ yaw: t.yaw, state: '', moving: false, snap: true });
      scene.add(grp); footOf('t' + side); kick();
      return true;
    }
    function cue(side, what) {
      const t = TR[side]; if (!t || !CUE[what]) return;
      t.cue = what; t.at = vnow(); t.ms = CUE[what];
      kick();
    }
    const AQ = new T3.Quaternion(), AQ2 = new T3.Quaternion(), AV = V(0, 0, 0), AV2 = V(0, 0, 0);
    // 把一段骨头转到指着世界里的 dir 方向（w = 转过去几成）
    function poseArm(b, child, dir, w) {
      if (!b || !child || w <= .001) return;
      b.parent.getWorldQuaternion(AQ).invert();
      AV.copy(child.position).applyQuaternion(b.quaternion).normalize();
      AV2.copy(dir).applyQuaternion(AQ).normalize();
      AQ2.setFromUnitVectors(AV, AV2).multiply(b.quaternion);
      b.quaternion.slerp(AQ2, w); b.updateWorldMatrix(false, false);
    }
    const TD = V(0, 0, 0), CQ = new T3.Quaternion();
    // 训练师脚底多高。水上打（H.water）：人泡在水里，只露出胸口往上（WCLIP 把水下那截切掉），跟着浪轻轻起伏；
    // 刚从坐骑背上下来 / 从远处游过来时先在水面上，dip 慢慢沉到 SINK，下水那一下溅起一圈水花。不在水上就是地面
    const SINK = .62, onWater = () => !!(H && H.water);
    function trY(t, dt) {
      const g = gy(t.grp.position.x, t.grp.position.z);
      if (!onWater()) return g;
      if (!t.wet) { t.wet = true; if (!RM) puff(t.grp.position, 7, 1.1, null, .8); }
      t.dip = Math.min(SINK, (t.dip || 0) + dt * 1.5);
      return g - t.dip + (RM ? 0 : Math.sin(UT.value * 1.5 + (t.side === 'me' ? .3 : 2.1)) * .03);
    }
    function stepTrainer(side, dt) {
      const t = TR[side]; if (!t) return;
      const now = vnow(), k = t.cue ? (now - t.at) / t.ms : 2, sg = side === 'me' ? 1 : -1, b = t.inst.bones || {};
      if (t.cue && k >= 1) t.cue = '';
      const c = t.cue, env = c ? Math.min(1, k / .14) * Math.min(1, (1 - k) / .22) : 0;
      if (t.go && !t.run && Math.hypot(TPOS[side].x - t.grp.position.x, TPOS[side].z - t.grp.position.z) > .06) { t.run = true; t.wait = 0; }   // 换了怪兽：挪两步
      t.go = false;
      if (t.run) {
        const P = TPOS[side], g = t.grp.position, dx = P.x - g.x, dz = P.z - g.z, ds = Math.hypot(dx, dz), sc = t.grp.scale.x || 1;
        t.wait -= dt;
        if (t.wait > 0) { t.grp.position.y = trY(t, dt); t.inst.set({ moving: false, state: '' }); t.inst.tick(dt); return; }
        const sp = Math.min(onWater() ? 2.4 : 4.2, .9 + ds * 3.2) * Math.min(1, .3 - t.wait * 3), st = Math.min(ds, sp * dt);   // 水里慢一点（蹚着水过去）
        if (ds < .03) { t.run = false; puff(g, 4, .8, null, .6); }
        else {
          g.x += dx / ds * st; g.z += dz / ds * st; g.y = trY(t, dt);
          t.yaw = Math.atan2(dx, dz); t.inst.set({ yaw: t.yaw, moving: true, speed: sp / sc, state: '' }); t.inst.tick(dt);
          t.dust = (t.dust || 0) - dt; if (t.dust <= 0 && sp > 2) { t.dust = .16; puff(g, 1, .5, null, .55); }
          return;
        }
      }
      { let dy = restYaw(side) - t.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; t.yaw += dy * Math.min(1, dt * 7); }
      t.inst.set({ yaw: t.yaw, moving: false, speed: 0, state: c === 'cheer' ? (b.chest ? 'wave' : 'hop') : c && !b.chest && c !== 'sad' ? 'wave' : '' });
      t.inst.tick(dt);
      t.grp.position.y = trY(t, dt) + (c === 'cheer' && !RM ? Math.abs(Math.sin(k * Math.PI * 5)) * .07 * env : 0);
      if (!c || !b.chest || !b.uarmR) return;
      t.grp.updateWorldMatrix(true, true);
      const e = EZ.out(Math.max(0, env));
      // 用朝着镜头这边的那条胳膊（我方朝右站，近的是左手那边……看身子朝向：朝右 → 右手在镜头这边）
      const u = sg > 0 ? b.uarmR : b.uarmL, f = sg > 0 ? b.farmR : b.farmL, h = sg > 0 ? b.handR : b.handL;
      if (c === 'command') { const wu = k < .16 ? k / .16 : 1; TD.set(sg * (.35 + .65 * EZ.out(wu)), .55 - .35 * EZ.out(wu), .42); poseArm(u, f, TD, e); TD.set(sg, .12 + .1 * (1 - wu), .18); poseArm(f, h, TD, e); }
      else if (c === 'throw') { const q = Math.min(1, k / .45), s = q < .5 ? 0 : EZ.out((q - .5) * 2); TD.set(sg * (-.55 + 1.5 * s), .85 - .75 * s, .3); poseArm(u, f, TD, e); TD.set(sg * (-.3 + 1.3 * s), 1 - .9 * s, .2); poseArm(f, h, TD, e); }
      // 欢呼：两只胳膊往上、往外举成 V 字。方向按人自己的左右（胸口的朝向；+X 是人自己的左边）——原来写的是世界的 ±x，
      // 人朝着对手（也是 ±x）站，胳膊就一前一后，大头的新人物看着像手搭在头上
      else if (c === 'cheer' && b.uarmL && b.uarmR) { const w = Math.sin(now * .016) * .12; b.chest.getWorldQuaternion(CQ); TD.set(.78 + w, .95, .12).applyQuaternion(CQ); poseArm(b.uarmL, b.farmL, TD, e); poseArm(b.farmL, b.handL, TD, e); TD.set(-.78 + w, .95, .12).applyQuaternion(CQ); poseArm(b.uarmR, b.farmR, TD, e); poseArm(b.farmR, b.handR, TD, e); }
      else if (c === 'sad' && b.head) { LQ.setFromEuler(LE.set(.5 * e, 0, 0)); b.head.quaternion.multiply(LQ); LQ.setFromEuler(LE.set(.2 * e, 0, 0)); b.chest.quaternion.multiply(LQ); }
    }

    // ---------- 共用的几何体和材质：特效反复用同一份，不每次 new（FX_SPEC §3、§7） ----------
    // geo(key, make)：按名字缓存的几何体（userData.shared，特效到期不释放，destroy 时才释放）
    const GEO = {};
    function geo(key, make) { let g = GEO[key]; if (!g) { g = GEO[key] = make(); g.userData.shared = true; } return g; }
    // 材质池：特效到期把材质还回池子（不 dispose），下次接着用——着色器程序一直在，放招不会因为重新编译卡一下
    const MP = {};
    function poolGet(key, make) {
      const p = MP[key] || (MP[key] = { free: [], all: [] });
      let m = p.free.pop();
      if (!m) { m = make(); m.userData.pool = key; p.all.push(m); }
      m.userData.free = false;
      return m;
    }
    function poolPut(m) { const p = MP[m.userData.pool]; if (p && !m.userData.free) { m.userData.free = true; p.free.push(m); } }
    // 发光材质（add：叠加混合，越叠越亮；暗颜色叠加看不见，还用普通混合）
    function glowMat(col, op, add) {
      const m = poolGet('basic', () => new T3.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.color.set(col == null ? '#ffffff' : col); m.opacity = op == null ? .9 : op;
      m.blending = add && lum(m.color) >= DIM ? T3.AdditiveBlending : T3.NormalBlending;
      return m;
    }
    // 卡通材质（石头、冰块、叶子……）：o = { transparent, opacity, side, emissive }
    function toonMat(col, o) {
      o = o || {};
      const dbl = o.side === T3.DoubleSide, tr = !!o.transparent || o.opacity != null;
      // forceSinglePass：双面的透明材质一遍画完（见 FXMAT 的说明）。双面的卡通材质只用在平的薄片上（叶子、花瓣、羽毛），一遍画和两遍画出来一样
      const m = poolGet('toon' + (tr ? 't' : '') + (dbl ? 'd' : ''), () => new T3.MeshToonMaterial({ transparent: tr, side: dbl ? T3.DoubleSide : T3.FrontSide, forceSinglePass: true }));
      m.color.set(col == null ? '#ffffff' : col); m.opacity = o.opacity == null ? 1 : o.opacity; m.emissive.set(o.emissive || '#000000');
      return m;
    }
    // 特效物件到期：共用几何体不动，池子里的材质还回去，其他的释放。
    // 子物件里有自己还活着的特效（addFx 管着、还没到期的）就不碰它：摘出来、让它自己的条目下一帧到期释放——
    // 不然它的材质被提前还回池子、别的特效拿去用了，它的 update 还在改 uniform，到期时又还一次（两个特效共用一个材质，乱闪乱跳）
    function releaseObj(obj) {
      const walk = o => {
        if (o !== obj) {
          const f = o.userData.fxe;
          if (f && !f.done) { o.removeFromParent(); o.visible = false; f.t = f.life; return; }
        }
        const g = o.geometry;
        if (g && !g.userData.shared) { if (g.userData.rib) ribPut(g); else g.dispose(); }
        const ms = o.material;
        if (ms) (Array.isArray(ms) ? ms : [ms]).forEach(m => { if (m.userData.pool) poolPut(m); else m.dispose(); });
        if (o.children.length) o.children.slice().forEach(walk);
      };
      walk(obj);
    }
    // 特效物件的统一处理（以前要标层；现在不透明的先画、半透明的后画，alpha 由 LOCK 锁着，不用标了）
    const fxLayer = obj => obj;

    // ---------- 粒子 ----------
    const MAXP = QS.maxp;   // 同时最多多少粒子（按画质：2000 / 900 / 400）
    const TEXI = { glow: 0, star: 1, smoke: 2, ring: 3 };
    // 粒子图集 2×2：光点（和以前一样的径向渐变）、四角星、烟团、泡泡环
    function makeAtlas() {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const rad = (x, y, r, stops) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([o, a]) => gr.addColorStop(o, 'rgba(255,255,255,' + a + ')')); return gr; };
      g.fillStyle = rad(32, 32, 32, [[0, 1], [.35, .7], [1, 0]]); g.fillRect(0, 0, 64, 64);
      g.save(); g.beginPath(); g.rect(64, 0, 64, 64); g.clip();
      g.fillStyle = rad(96, 32, 16, [[0, .9], [1, 0]]); g.fillRect(64, 0, 64, 64);
      for (let i = 0; i < 2; i++) {
        g.save(); g.translate(96, 32); g.rotate(i * Math.PI / 2);
        const lg = g.createLinearGradient(-30, 0, 30, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = lg; g.beginPath(); g.moveTo(-30, 0); g.quadraticCurveTo(0, -3.2, 30, 0); g.quadraticCurveTo(0, 3.2, -30, 0); g.fill(); g.restore();
      }
      g.restore();
      g.save(); g.beginPath(); g.rect(0, 64, 64, 64); g.clip();
      let sd = 7; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;   // 固定的随机数，每次画得一样
      for (let i = 0; i < 9; i++) { const x = 32 + (rr() - .5) * 22, y = 96 + (rr() - .5) * 22, r = 11 + rr() * 9; g.fillStyle = rad(x, y, r, [[0, .42], [.6, .2], [1, 0]]); g.fillRect(0, 64, 64, 64); }
      g.restore();
      g.save(); g.beginPath(); g.rect(64, 64, 64, 64); g.clip();
      const rg = g.createRadialGradient(96, 96, 0, 96, 96, 30); rg.addColorStop(0, 'rgba(255,255,255,.08)'); rg.addColorStop(.72, 'rgba(255,255,255,.18)'); rg.addColorStop(.86, 'rgba(255,255,255,1)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(64, 64, 64, 64);
      g.fillStyle = rad(86, 86, 7, [[0, .95], [1, 0]]); g.fillRect(64, 64, 64, 64);
      g.restore();
      return new T3.CanvasTexture(c);
    }
    const atlas = makeAtlas();
    // 一个粒子池（一次绘制）：每颗粒子带自己的 cover（亮颜色默认 0 = 叠加发光；暗颜色——幽灵、暗系的黑烟——叠加上去看不见，默认 1 = 普通颜色）
    const pUni = { uTex: { value: atlas }, uScale: { value: 300 } };
    const PP = (() => {
      const g = new T3.BufferGeometry();
      const P = { geo: g, parts: [], n: 0, pos: new Float32Array(MAXP * 3), col: new Float32Array(MAXP * 3), size: new Float32Array(MAXP), alpha: new Float32Array(MAXP), tex: new Float32Array(MAXP), rot: new Float32Array(MAXP), cover: new Float32Array(MAXP) };
      [['position', P.pos, 3], ['color', P.col, 3], ['size', P.size, 1], ['alpha', P.alpha, 1], ['tex', P.tex, 1], ['rot', P.rot, 1], ['cover', P.cover, 1]].forEach(([k, arr, n]) => g.setAttribute(k, new T3.BufferAttribute(arr, n)));
      P.mat = new T3.ShaderMaterial({ uniforms: pUni, vertexShader: P_VS, fragmentShader: P_FS, transparent: true, depthWrite: false, blending: T3.NormalBlending, premultipliedAlpha: true });
      const pts = new T3.Points(g, P.mat); pts.frustumCulled = false; scene.add(pts);
      // 没有粒子的时候整个不画（省掉每帧给它找程序、绑缓冲的开销）；warm：预热时空画几帧，把着色器「第一次使用」的开销先付掉
      pts.visible = false; P.pts = pts; P.warm = 0;
      P.attrs = ['position', 'color', 'size', 'alpha', 'tex', 'rot', 'cover'].map(k => g.attributes[k]);
      return P;
    })();
    // pLoud：其中不是「等着的时候」扬起来的粒子有几颗（小跳落地那一小撮土 calm，不为它按每秒 60 帧画，见 active）
    let pCount = 0, pLoud = 0;
    // p：{ pos, vel, col, size, life, grav, drag, grow（到最后大小是开始的几倍，默认 .5）, fade（前百分之几不淡，默认 0）,
    //      spin（每秒转几弧度，配 star / smoke 才看得出）, tex（'glow' | 'star' | 'smoke' | 'ring'）,
    //      cover（0 叠加发光 … 1 普通颜色；不写按颜色深浅）, blend（老写法：'add' = cover 0，'normal' = cover 1）, alpha }
    // n 按画质自动缩减（高 1 / 中 .7 / 低 .45），总数到上限就不再加
    function emit(n, fn) {
      if (!alive) return;
      n = n > 0 ? Math.max(1, Math.round(n * QS.pmul)) : 0;
      for (let i = 0; i < n && pCount < MAXP; i++) {
        const p = fn(i); if (!p) continue;
        if (!p.col || !p.col.isColor) p.col = C(p.col || '#ffffff');
        p.t = p.t || 0; p.life = p.life || .5;
        p.tx = typeof p.tex === 'number' ? p.tex : (TEXI[p.tex] || 0);
        p.r0 = p.spin ? rnd(0, 6.28) : (p.rot || 0);
        p.cv = p.cover != null ? p.cover : p.blend === 'normal' ? 1 : p.blend === 'add' ? 0 : lum(p.col) < DIM ? 1 : 0;
        PP.parts.push(p);
        pCount++; if (!p.calm) pLoud++;
      }
    }
    function stepParticles(dt) {
      const P = PP, parts = P.parts;
      let loud = 0;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.t += dt;
        if (p.t >= p.life) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
        p.vel.y += (p.grav || 0) * dt; if (p.drag) p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt)); p.pos.addScaledVector(p.vel, dt);
        if (!p.calm) loud++;
      }
      const n = parts.length;
      pCount = n; pLoud = loud;
      if (n > stats.peak) stats.peak = n;
      if (P.warm > 0) P.warm--;
      P.pts.visible = n > 0 || P.warm > 0;
      if (!n && P.warm > 0) {
        // 预热：真的画一颗看不见的粒子（全透明、在地面下面）。一颗都不画的话显卡驱动不会真的为它编译，第一次有粒子的那一帧显卡还是要停一下
        if (!P.dummy) {
          P.dummy = true;
          P.pos[0] = 0; P.pos[1] = -5; P.pos[2] = 0; P.size[0] = .01; P.alpha[0] = 0; P.tex[0] = 0; P.rot[0] = 0; P.cover[0] = 0;
          P.geo.setDrawRange(0, 1);
          for (let i = 0; i < P.attrs.length; i++) { const a = P.attrs[i]; a.clearUpdateRanges(); a.addUpdateRange(0, a.itemSize); a.needsUpdate = true; }
        }
        return;
      }
      if (P.dummy) { P.dummy = false; if (!n) P.geo.setDrawRange(0, 0); }
      if (!n && !P.n) return;
      for (let i = 0; i < n; i++) {
        const p = parts[i], k = p.t / p.life, i3 = i * 3, fd = Math.min(.99, p.fade || 0);
        P.pos[i3] = p.pos.x; P.pos[i3 + 1] = p.pos.y; P.pos[i3 + 2] = p.pos.z;
        P.col[i3] = p.col.r; P.col[i3 + 1] = p.col.g; P.col[i3 + 2] = p.col.b;
        P.size[i] = p.size * (1 + ((p.grow == null ? .5 : p.grow) - 1) * k);
        P.alpha[i] = (k <= fd ? 1 : 1 - (k - fd) / (1 - fd)) * (p.alpha == null ? 1 : p.alpha);
        P.tex[i] = p.tx; P.rot[i] = p.r0 + (p.spin || 0) * p.t; P.cover[i] = p.cv;
      }
      P.n = n;
      P.geo.setDrawRange(0, n);
      // 只把用到的那一段传给显卡（缓冲是按粒子上限开的：高画质 2000 颗，平时只有几十到几百颗）
      if (n) for (let i = 0; i < P.attrs.length; i++) { const a = P.attrs[i]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    }
    // 一团粒子炸开 / 从脚下往上飘
    function burst(at, cols, n, speed, size, life, grav) {
      emit(n, () => ({ pos: at.clone(), vel: sph(rnd(.4, 1) * speed), col: C(cols[Math.random() < .6 ? 0 : 1]), size: size * rnd(.6, 1.3), life: life * rnd(.7, 1.2), t: 0, grav: grav || 0, drag: 1.6 }));
    }
    function rise(at, cols, n, r, h, size, life) {
      emit(n, () => { const a = rnd(0, 6.28), rr = rnd(0, r); return { pos: at.clone().add(V(Math.cos(a) * rr, rnd(0, .2), Math.sin(a) * rr)), vel: V(0, rnd(.6, 1) * h, 0), col: C(cols[Math.random() < .5 ? 0 : 1]), size: size * rnd(.6, 1.2), life: life * rnd(.6, 1.1), t: 0, grav: 0, drag: .5 }; });
    }

    // ---------- 特效用的小物件（带生命周期的网格） ----------
    // addFx(obj, life 秒, update(obj, k 0–1, dt), end)：到期自动移走、释放；update 返回 true 表示提前结束
    const fx = [];
    function addFxE(obj, life, update, end) {
      if (!alive) { obj.removeFromParent(); releaseObj(obj); return { obj, t: 0, life: 1, update: null, end: null, done: true }; }   // 战斗已经结束了：不放进场景，材质还回池子
      fxLayer(obj);
      if (!obj.parent) scene.add(obj);
      const f = { obj, t: 0, life: Math.max(.001, life || .5), update, end };
      obj.userData.fxe = f;
      fx.push(f);
      return f;
    }
    function addFx(obj, life, update, end) { return addFxE(obj, life, update, end).obj; }
    function stepFx(dt) {
      for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i]; f.t += dt;
        const k = Math.min(1, f.t / f.life);
        let done = false;
        if (f.update) { try { done = f.update(f.obj, k, dt) === true; } catch (e) { warn('特效更新出错', e); done = true; } }
        if (k >= 1 || done) {
          const j = fx.indexOf(f); if (j >= 0) fx.splice(j, 1);
          f.done = true;
          f.obj.removeFromParent();
          if (f.end) { try { f.end(); } catch (e) { warn('特效结束出错', e); } }
          releaseObj(f.obj);
        }
      }
    }
    function ring(at, col, r0, r1, life, thick, flat) {
      const th = Math.round((thick || .06) * 100) / 100;
      const m = new T3.Mesh(geo('torus' + th, () => new T3.TorusGeometry(1, th, 6, 40)), glowMat(col));
      m.position.copy(at); if (flat !== false) m.rotation.x = Math.PI / 2;
      m.scale.setScalar(Math.max(.001, r0));
      return addFx(m, life, (o, k) => { const r = r0 + (r1 - r0) * k; o.scale.set(r, r, r); o.material.opacity = .9 * (1 - k); });
    }
    function orb(col, r) {
      const g = new T3.Group(), s = geo('sph14', () => new T3.SphereGeometry(1, 14, 10));
      const a = new T3.Mesh(s, glowMat(col, .95, true)), b = new T3.Mesh(s, glowMat(col, .35, true));
      a.scale.setScalar(r); b.scale.setScalar(r * 1.8); g.add(a, b);
      return g;
    }
    function bolt(a, b, col, width, jag) {
      const pts = [], n = 9;
      for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); if (i && i < n) p.add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(jag || .25)); pts.push(p); }
      const g = new T3.Group(), cg = geo('cyl5', () => new T3.CylinderGeometry(1, 1, 1, 5));
      for (let i = 0; i < n; i++) {
        const s = pts[i], e = pts[i + 1], len = s.distanceTo(e);
        const seg = new T3.Mesh(cg, glowMat(col, 1));
        seg.scale.set(width, len, width);
        seg.position.copy(s).lerp(e, .5); seg.quaternion.setFromUnitVectors(V(0, 1, 0), e.clone().sub(s).normalize()); g.add(seg);
      }
      return g;
    }
    function beam(a, b, col, width, life) {
      const len = a.distanceTo(b), m = new T3.Mesh(geo('cyl10o', () => new T3.CylinderGeometry(1, 1, 1, 10, 1, true)), glowMat(col, .85));
      m.position.copy(a).lerp(b, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
      m.scale.set(width, len, width);
      return addFx(m, life, (o, k) => { const s = Math.sin(Math.min(1, k * 1.2) * Math.PI); o.scale.set((s + .05) * width, len, (s + .05) * width); o.material.opacity = .9 * s; });
    }
    // 碎块：geoFn() 可以返回 kit.geo 的共用几何体（不会被释放），也可以每块 new 一个（到期释放）
    function chunks(geoFn, col, n, at, spread, life, fly) {
      for (let i = 0; i < n; i++) {
        const m = new T3.Mesh(geoFn(), toonMat(col, { transparent: true }));
        const v = fly ? fly(i) : sph(rnd(1.5, 3)).setY(rnd(1.5, 4));
        m.position.copy(at).add(sph(spread || .2));
        m.rotation.set(rnd(0, 6), rnd(0, 6), 0);
        addFx(m, life, (o, k, dt) => { v.y -= 9 * dt; o.position.addScaledVector(v, dt); o.rotation.x += dt * 6; const g0 = gy(o.position.x, o.position.z) + .05; if (o.position.y < g0) { o.position.y = g0; v.set(v.x * .5, -v.y * .3, v.z * .5); } o.material.opacity = k > .7 ? (1 - k) / .3 : 1; });
      }
    }
    const leafGeo = () => { const s = new T3.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.06, .05, 0, .16); s.quadraticCurveTo(-.06, .05, 0, 0); return new T3.ShapeGeometry(s); };

    // ---------- 新特效工具（FX_SPEC §3） ----------
    const UT = { value: 0 };   // 特效着色器公用的时间（秒，跟着 slowmo 放慢）
    // cover（见 NOISE 后面 fxOut 的说明）：给了就用；暗颜色用 .9（叠加看不见）；否则用这个工具自己的默认值
    const coverOf = (o, col, def) => o && o.cover != null ? o.cover : lum(col) < DIM ? .9 : def;
    // forceSinglePass：正反两面一遍画完。three.js 默认把「双面 + 透明」的材质拆成背面、正面画两遍，每一遍还把材质标成「改过了」重新找一次着色器程序
    // （一个特效物件一帧 2 次绘制 + 2 次找程序，高画质发光后期再翻一倍）。这里的方片、光束、带子都只有一层（没有前后两面叠在一起），一遍画出来完全一样
    const FXMAT = { transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.NormalBlending, premultipliedAlpha: true, forceSinglePass: true };
    function quadMat(kind) {
      const m = poolGet('q:' + kind, () => {
        const mt = new T3.ShaderMaterial(Object.assign({
          uniforms: { uTime: UT, uBill: { value: 1 }, uRot: { value: 0 }, uAnchor: { value: new T3.Vector2() }, uPush: { value: 0 }, uCol: { value: new T3.Color() }, uCol2: { value: new T3.Color() }, uOp: { value: 1 }, uK: { value: 0 }, uSeed: { value: 0 }, uP: { value: new T3.Vector4() }, uCover: { value: .4 }, uHgt: GND.uHgt, uHg: GND.uHg },
          vertexShader: QUAD_VS, fragmentShader: QUAD_HEAD + NOISE + QUAD_FS[kind],
        }, FXMAT));
        return mt;
      });
      const u = m.uniforms;
      u.uBill.value = 1; u.uRot.value = 0; u.uAnchor.value.set(0, 0); u.uPush.value = 0; u.uOp.value = 1; u.uK.value = 0; u.uSeed.value = Math.random(); u.uP.value.set(0, 0, 0, 0);
      m.depthTest = true;
      return m;
    }
    // 一块方片：bill 面向镜头，否则平放（躺在 xz 平面上）；cover 按 o.cover / 颜色深浅 / 默认值 def
    function quad(kind, bill, col, col2, o, def) {
      const m = new T3.Mesh(bill || !H ? geo('quad', () => new T3.PlaneGeometry(1, 1)) : geo('quadg', () => new T3.PlaneGeometry(1, 1, 14, 14)), quadMat(kind));   // 平放的在世界里要跟着地起伏：分细一点
      m.frustumCulled = false;
      const u = m.material.uniforms;
      u.uBill.value = bill ? 1 : 0; u.uCol.value.set(col || '#ffffff'); u.uCol2.value.set(col2 || col || '#ffffff');
      u.uCover.value = coverOf(o, u.uCol.value, def == null ? .4 : def);
      if (!bill) m.rotation.x = -Math.PI / 2;
      return m;
    }
    function beamMat() {
      const m = poolGet('beam', () => new T3.ShaderMaterial(Object.assign({
        uniforms: { uTime: UT, uA: { value: V(0, 0, 0) }, uB: { value: V(0, 1, 0) }, uW: { value: .3 }, uGrow: { value: 0 }, uTaper: { value: .25 }, uCol: { value: new T3.Color() }, uCol2: { value: new T3.Color() }, uOp: { value: 1 }, uNoise: { value: 1 }, uSeed: { value: 0 }, uLen: { value: 1 }, uCover: { value: .4 } },
        vertexShader: BEAM_VS, fragmentShader: NOISE + BEAM_FS,
      }, FXMAT)));
      m.uniforms.uSeed.value = Math.random(); m.uniforms.uOp.value = 1; m.uniforms.uGrow.value = 0;
      return m;
    }
    function ribMat(col, col2, core, o, def) {
      const m = poolGet('rib', () => new T3.ShaderMaterial(Object.assign({
        uniforms: { uTime: UT, uCol: { value: new T3.Color() }, uCol2: { value: new T3.Color() }, uOp: { value: 1 }, uCore: { value: 16 }, uSeed: { value: 0 }, uCover: { value: .3 } },
        vertexShader: RIB_VS, fragmentShader: NOISE + RIB_FS,
      }, FXMAT)));
      const u = m.uniforms; u.uCol.value.set(col); u.uCol2.value.set(col2); u.uCore.value = core; u.uOp.value = 1; u.uSeed.value = Math.random();
      u.uCover.value = coverOf(o, u.uCol.value, def == null ? .3 : def);
      return m;
    }
    // 带子几何体池（闪电、拖尾每帧改顶点）：一条最多 RIBN 个点
    const RIBN = 96, ribFree = [], ribAll = [];
    function ribGet() {
      let g = ribFree.pop();
      if (!g) {
        g = new T3.BufferGeometry();
        g.setAttribute('position', new T3.BufferAttribute(new Float32Array(RIBN * 2 * 3), 3));
        g.setAttribute('aUv', new T3.BufferAttribute(new Float32Array(RIBN * 2 * 2), 2));
        g.setAttribute('aI', new T3.BufferAttribute(new Float32Array(RIBN * 2), 1));
        g.setIndex(new T3.BufferAttribute(new Uint16Array((RIBN - 1) * 6), 1));
        g.userData.rib = true; ribAll.push(g);
      }
      g.userData.free = false; g.setDrawRange(0, 0);
      return g;
    }
    function ribPut(g) { if (!g.userData.free) { g.userData.free = true; ribFree.push(g); } }
    // 把一条折线（pts = [x,y,z,…] 共 n 个点）写进带子，面向镜头；半宽从 w0 渐变到 w1、亮度从 i0 到 i1。st = { v 已写点数, ix 已写索引数 }
    const RT = { d: V(0, 0, 0), e: V(0, 0, 0), s: V(0, 0, 0) };
    function ribLine(g, st, pts, n, w0, w1, i0, i1) {
      n = Math.min(n, RIBN - st.v);
      if (n < 2) return;
      const P = g.attributes.position.array, U = g.attributes.aUv.array, I = g.attributes.aI.array, X = g.index.array, cp = cam.position;
      for (let i = 0; i < n; i++) {
        const j = Math.max(0, i - 1) * 3, l = Math.min(n - 1, i + 1) * 3, c = i * 3;
        RT.d.set(pts[l] - pts[j], pts[l + 1] - pts[j + 1], pts[l + 2] - pts[j + 2]);
        RT.e.set(cp.x - pts[c], cp.y - pts[c + 1], cp.z - pts[c + 2]);
        RT.s.crossVectors(RT.d, RT.e);
        const k = i / (n - 1), w = (w0 + (w1 - w0) * k) / (RT.s.length() || 1), vi = (st.v + i) * 2, p3 = vi * 3, u2 = vi * 2;
        P[p3] = pts[c] + RT.s.x * w; P[p3 + 1] = pts[c + 1] + RT.s.y * w; P[p3 + 2] = pts[c + 2] + RT.s.z * w;
        P[p3 + 3] = pts[c] - RT.s.x * w; P[p3 + 4] = pts[c + 1] - RT.s.y * w; P[p3 + 5] = pts[c + 2] - RT.s.z * w;
        U[u2] = -1; U[u2 + 1] = k; U[u2 + 2] = 1; U[u2 + 3] = k;
        I[vi] = I[vi + 1] = i0 + (i1 - i0) * k;
        if (i < n - 1) { const x = st.ix; X[x] = vi; X[x + 1] = vi + 1; X[x + 2] = vi + 2; X[x + 3] = vi + 1; X[x + 4] = vi + 3; X[x + 5] = vi + 2; st.ix += 6; }
      }
      st.v += n;
    }
    function ribDone(g, st) {
      g.setDrawRange(0, st.ix);
      const at = g.attributes; at.position.needsUpdate = at.aUv.needsUpdate = at.aI.needsUpdate = true; g.index.needsUpdate = true;
    }

    const beamGeo = () => geo('beamq', () => new T3.PlaneGeometry(1, 1, 1, 24).translate(0, .5, 0));
    // 着色器光束 a → b：{ col, col2, width, life, taper（两头收细的长度比例）, noise（滚动噪声强弱）, grow（伸出去用的时间比例）, opacity }
    // 返回网格；要跟着动就改 mesh.material.uniforms.uA / uB；要随时改粗细就设 mesh.userData.wk（粗细的倍数，默认 1）
    function energyBeam(a, b, o) {
      o = o || {};
      const width = o.width || .3, life = o.life || .6, grow = o.grow == null ? .16 : o.grow;
      const m = new T3.Mesh(beamGeo(), beamMat());
      m.frustumCulled = false;
      const u = m.material.uniforms;
      u.uA.value.copy(a); u.uB.value.copy(b); u.uLen.value = a.distanceTo(b);
      u.uCol.value.set(o.col || '#ffffff'); u.uCol2.value.set(o.col2 || o.col || '#ffffff');
      u.uTaper.value = o.taper == null ? .25 : o.taper; u.uNoise.value = o.noise == null ? 1 : o.noise; u.uW.value = width;
      u.uCover.value = coverOf(o, u.uCol.value, .45);
      addFx(m, life, (q, k) => {
        u.uGrow.value = grow > 0 ? EZ.out(Math.min(1, k / grow)) : 1;
        const thin = k > .8 ? 1 - (k - .8) / .2 : 1;
        u.uW.value = width * (q.userData.wk == null ? 1 : q.userData.wk) * (.88 + .12 * Math.sin(k * 40)) * (.35 + .65 * thin);
        u.uOp.value = (o.opacity || 1) * Math.min(1, k * 10 + .2) * thin;
      });
      return m;
    }
    // 分叉闪电 a → b：{ col, col2, width, branches, life, jag（弯折程度）, rate（多少秒重新生成一次，默认每帧）, opacity }
    // 每帧重新生成路径；「闪」只是这根线自己忽明忽暗，不闪整屏
    const LT = { d: V(0, 0, 0), a: V(0, 0, 0), b: V(0, 0, 0), e: V(0, 0, 0) };
    function lightning(a, b, o) {
      o = o || {};
      const A = a.clone(), B = b.clone(), w = o.width || .05, nb = Math.min(8, o.branches == null ? 2 : o.branches), jag = o.jag == null ? .25 : o.jag, life = o.life || .3;
      const g = ribGet(), mat = ribMat(o.col || '#ffe14d', o.col2 || '#ffffff', 22, o, .45);
      const m = new T3.Mesh(g, mat); m.frustumCulled = false;
      const main = new Float32Array(26 * 3), br = new Float32Array(6 * 3), st = { v: 0, ix: 0 }, u = mat.uniforms;
      const gen = () => {
        st.v = 0; st.ix = 0;
        const L = A.distanceTo(B), N = Math.max(6, Math.min(24, Math.round(L * 5)));
        LT.d.subVectors(B, A).normalize();
        LT.a.set(0, 1, 0); if (Math.abs(LT.d.y) > .9) LT.a.set(1, 0, 0);
        LT.a.cross(LT.d).normalize(); LT.b.crossVectors(LT.d, LT.a);
        let o1 = 0, o2 = 0;
        for (let i = 0; i <= N; i++) {
          const t = i / N, env = Math.sin(t * Math.PI);
          o1 = o1 * .5 + rnd(-1, 1) * jag * L * .2; o2 = o2 * .5 + rnd(-1, 1) * jag * L * .2;
          main[i * 3] = A.x + (B.x - A.x) * t + (LT.a.x * o1 + LT.b.x * o2) * env;
          main[i * 3 + 1] = A.y + (B.y - A.y) * t + (LT.a.y * o1 + LT.b.y * o2) * env;
          main[i * 3 + 2] = A.z + (B.z - A.z) * t + (LT.a.z * o1 + LT.b.z * o2) * env;
        }
        ribLine(g, st, main, N + 1, w * 3, w * 2.2, 1, 1);
        for (let j = 0; j < nb; j++) {
          const s = 1 + Math.floor(rnd(.1, .7) * N), bl = L * rnd(.15, .32), step = bl / 5;
          LT.e.copy(LT.d).addScaledVector(LT.a, rnd(-1, 1) * .9).addScaledVector(LT.b, rnd(-1, 1) * .9).normalize();
          let x = main[s * 3], y = main[s * 3 + 1], z = main[s * 3 + 2];
          for (let i = 0; i < 6; i++) {
            br[i * 3] = x; br[i * 3 + 1] = y; br[i * 3 + 2] = z;
            x += LT.e.x * step + rnd(-1, 1) * step * jag * 1.5; y += LT.e.y * step + rnd(-1, 1) * step * jag * 1.5; z += LT.e.z * step + rnd(-1, 1) * step * jag * 1.5;
          }
          ribLine(g, st, br, 6, w * 2, w * .2, .75, .15);
        }
        ribDone(g, st);
      };
      gen();
      let acc = 0;
      addFx(m, life, (q, k, dt) => {
        acc += dt; if (acc >= (o.rate || 0)) { acc = 0; gen(); }
        u.uOp.value = (o.opacity || 1) * Math.min(1, k * 12 + .3) * (1 - Math.pow(k, 3)) * (RM ? .85 : .55 + .45 * Math.random());   // 减少动态效果时不忽明忽暗
      });
      return m;
    }
    // 跟着物体的拖尾带：getPos() 每帧返回位置（返回空就停）；{ col, col2, width, life（尾巴多长，秒）, max（最长存在几秒）, opacity }
    // 返回 { mesh, stop() }；低画质点数和长度减半
    function trail(getPos, o) {
      o = o || {};
      const N = Math.max(4, Math.round(24 * QS.trail)), life = (o.life || .35) * (QS.trail < 1 ? .6 : 1), hw = (o.width || .12) * .75;
      const hx = new Float32Array(N * 3), ht = new Float32Array(N), pts = new Float32Array(N * 3), st = { v: 0, ix: 0 };
      let n = 0, live = true, age = 0;
      const g = ribGet(), mat = ribMat(o.col || '#ffffff', o.col2 || o.col || '#ffffff', 12, o, .4), u = mat.uniforms;
      const m = new T3.Mesh(g, mat); m.frustumCulled = false;
      addFx(m, o.max || 8, (q, k, dt) => {
        age += dt;
        if (live) {
          let p = null; try { p = getPos(); } catch (e) { p = null; }
          if (p) {
            if (n === N) n--;
            hx.copyWithin(3, 0, n * 3); ht.copyWithin(1, 0, n);
            hx[0] = p.x; hx[1] = p.y; hx[2] = p.z; ht[0] = age; n++;
          } else live = false;
        }
        while (n && age - ht[n - 1] > life) n--;
        if (!live && !n) return true;
        st.v = 0; st.ix = 0;
        if (n >= 2) {
          for (let i = 0; i < n; i++) { const s = (n - 1 - i) * 3; pts[i * 3] = hx[s]; pts[i * 3 + 1] = hx[s + 1]; pts[i * 3 + 2] = hx[s + 2]; }
          ribLine(g, st, pts, n, 0, hw, 0, 1);
        }
        ribDone(g, st);
        u.uOp.value = o.opacity || 1;
      });
      return { mesh: m, stop() { live = false; } };
    }
    // 程序噪声火焰（面向镜头，底边在 at）：{ col 外圈, col2 里面, size, life, rise（往上飘多高）, opacity, push }
    function flame(at, o) {
      o = o || {};
      const size = o.size || .6, life = o.life || .8, rise = o.rise || 0, y0 = at.y;
      const m = quad('flame', true, o.col || '#ff7a2f', o.col2 || '#ffd54f', o, .55), u = m.material.uniforms;
      u.uAnchor.value.set(0, .5); u.uPush.value = o.push || 0;
      m.position.copy(at); m.scale.set(size * .55, size * .7, 1);
      addFx(m, life, (q, k) => {
        const g = EZ.out(Math.min(1, k / .18));
        q.scale.set(size * (.55 + .45 * g), size * 1.7 * (.4 + .6 * g) * (1 - .25 * Math.max(0, k - .6) / .4), 1);
        q.position.y = y0 + rise * k;
        u.uOp.value = (o.opacity || 1) * (k < .55 ? 1 : 1 - (k - .55) / .45);
      });
      return m;
    }
    // 冲击波环：{ col, r0, r1, life, flat（默认 true 平铺；false 面向镜头）, thick, opacity, push }
    function shockwave(at, o) {
      o = o || {};
      const r0 = o.r0 == null ? .2 : o.r0, r1 = o.r1 == null ? 1.6 : o.r1, life = o.life || .45, th = o.thick || .14, flat = o.flat !== false;
      const m = quad('shock', !flat, o.col || '#ffffff', o.col2, o, .35), u = m.material.uniforms;
      m.position.copy(at);
      if (flat) { m.rotation.z = rnd(0, 6.28); m.position.y = Math.max(at.y, gy(at.x, at.z) + .07); } else { u.uRot.value = rnd(0, 6.28); u.uPush.value = o.push == null ? .3 : o.push; }   // 贴地的不埋进坡里
      const sz = r => 2 * Math.max(.01, r) / .86;
      m.scale.set(sz(r0), sz(r0), 1);
      addFx(m, life, (q, k) => {
        const r = r0 + (r1 - r0) * EZ.out(k), s = sz(r);
        q.scale.set(s, s, 1);
        u.uP.value.x = Math.min(.5, th * .86 / Math.max(.05, r)); u.uK.value = k;
        u.uOp.value = (o.opacity || 1) * Math.pow(1 - k, 1.3) * Math.min(1, k * 12 + .2);
      });
      return m;
    }
    // 动画式命中星（面向镜头，往镜头挪一点盖在怪兽前面）：{ col, col2, size, life, spikes, push }
    function impactStar(at, o) {
      o = o || {};
      const size = o.size || .9, life = o.life || .3;
      const m = quad('star', true, o.col || '#ffffff', o.col2, o, .5), u = m.material.uniforms;
      u.uP.value.x = o.spikes || 10; u.uRot.value = rnd(0, 6.28); u.uPush.value = o.push == null ? .6 : o.push;
      m.position.copy(at); m.scale.set(size * .3, size * .3, 1);
      addFx(m, life, (q, k) => {
        const s = size * (.3 + .7 * EZ.out(Math.min(1, k / .2))) * (1 + k * .15);
        q.scale.set(s, s, 1);
        u.uK.value = k; u.uP.value.y = Math.max(0, (k - .3) / .7);
        u.uOp.value = k < .7 ? 1 : (1 - k) / .3;
      });
      return m;
    }
    // 地面贴花，慢慢淡出：{ kind: 'scorch' 焦痕 | 'frost' 冰霜 | 'crack' 地裂 | 'splash' 水渍 | 'glow' 光斑 | 'crater' 砸的坑 | 'wet' 湿地 | 'poison' 毒沼, col, col2, r, life, opacity }
    // 贴着地面的起伏；同时最多 QS.decals 块（多了让最老的快点淡掉）；低画质寿命减半
    const DECAL_K = { scorch: 0, frost: 1, crack: 2, splash: 3, glow: 4, crater: 5, wet: 6, poison: 7 };
    const DECAL_COL = [['#ff7a2f', '#ffcf70'], ['#9be7ff', '#ffffff'], ['#6b5030', '#3a2a1a'], ['#3fa9f5', '#bdefff'], ['#ffffff', '#ffffff'], ['#8a6f4d', '#ffffff'], ['#5b8fb0', '#ffffff'], ['#8f4fc0', '#e6c8ff']];
    const decals = [];
    function decal(at, o) {
      o = o || {};
      { const n = stageObj.name, brk = o.kind === 'crack' || o.kind === 'crater'; if (n === 'water' && (brk || o.kind === 'scorch')) o = Object.assign({}, o, { kind: 'splash', col: null, col2: null, life: Math.min(o.life || 3, 2.2) }); else if (brk && (n === 'wood' || n === 'tile' || n === 'seabed')) o = Object.assign({}, o, { opacity: .25, life: 1 }); }   // 水面不裂；木地板、海底只剩淡淡一点
      const kind = DECAL_K[o.kind] == null ? 0 : DECAL_K[o.kind], r = o.r || .9, life = (o.life || 3) * QS.trail;
      while (decals.length >= QS.decals) { const old = decals.shift(); old.t = Math.max(old.t, old.life * .9); }
      const m = quad('decal', false, o.col || (kind === 5 || kind === 2 ? stageObj.chunk : DECAL_COL[kind][0]), o.col2 || DECAL_COL[kind][1], o, 0), u = m.material.uniforms;
      u.uP.value.x = kind;
      if (kind !== 4 && o.cover == null) u.uCover.value = 1;   // 焦痕、冰霜、地裂、水渍是普通颜色；光斑是叠加发光
      m.renderOrder = -.5;
      m.position.set(at.x, gy(at.x, at.z) + .014, at.z); m.rotation.z = rnd(0, 6.28); m.scale.set(r * 2, r * 2, 1);
      const f = addFxE(m, life, (q, k) => { u.uK.value = k; u.uOp.value = (o.opacity || 1) * Math.min(1, k * 25) * (k < .5 ? 1 : 1 - (k - .5) / .5); }, () => { const i = decals.indexOf(f); if (i >= 0) decals.splice(i, 1); });
      decals.push(f);
      return m;
    }
    // 怪兽周身的属性光（蓄力用）：身后一片带噪声的光壳 + 身上泛属性色；{ col, col2, life, strength, tint（false 不给怪兽上色；数字 = 上色的强弱倍数）, size（光壳大小的倍数，默认 1） }
    function aura(side, o) {
      o = o || {};
      const mm = M[side]; if (!mm) return null;
      const life = o.life || .6, s = o.strength == null ? 1 : o.strength, col = C(o.col || '#ffffff'), h = monH(side), tmp = V(0, 0, 0), sz = o.size || 1;
      const q = quad('aura', true, col, o.col2 || '#ffffff', o, .55), u = q.material.uniforms;
      centerTo(side, q.position); q.scale.set(Math.max(h * 1.7, mm.hw * 2.9) * sz, h * 2.15 * sz, 1);
      addFx(q, life, (obj, k) => {
        centerTo(side, obj.position);
        tmp.copy(cam.position).sub(obj.position).normalize();
        obj.position.addScaledVector(tmp, -h * .3);   // 稍微放在怪兽后面：身前的部分挡住它，像从身后透出来的光
        obj.position.y += h * .3;
        const env = Math.min(1, k / .15) * (k > .75 ? (1 - k) / .25 : 1);
        u.uOp.value = Math.min(1, .9 * s) * env;
        if (o.tint !== false && M[side] === mm) { mm.tintCol.copy(col); mm.tintV = .45 * Math.min(1.5, s) * (typeof o.tint === 'number' ? o.tint : 1) * env * (.8 + .2 * Math.sin(UT.value * 18)); }
      }, () => { mm.tintV = 0; });
      return q;
    }
    // 脚下的魔法阵 / 光圈（跟着怪兽）：{ col, col2, r, life, runes（加一圈符文）, spin（每秒转多少）, opacity }
    function groundCircle(side, o) {
      o = o || {};
      const mm = M[side]; if (!mm) return null;
      const r = o.r || 1.1, life = o.life || .8, spin = (o.spin == null ? .6 : o.spin) * (Math.random() < .5 ? -1 : 1);
      const q = quad('circle', false, o.col || '#ffffff', o.col2, o, .3), u = q.material.uniforms;
      u.uP.value.z = o.runes ? 1 : 0;
      q.renderOrder = -.4;
      const place = obj => { obj.position.set(mm.R.root.position.x, gy(mm.R.root.position.x, mm.R.root.position.z) + .03, mm.R.root.position.z); };
      place(q); q.scale.set(r * 1.4, r * 1.4, 1);
      addFx(q, life, (obj, k, dt) => {
        place(obj);
        const g = EZ.out(Math.min(1, k / .2)), s = 2 * r * (.7 + .3 * g);
        obj.scale.set(s, s, 1); obj.rotation.z += spin * dt;
        u.uP.value.y = Math.min(1, k / .25); u.uK.value = k;
        u.uOp.value = (o.opacity || 1) * (k < .75 ? 1 : (1 - k) / .25);
      });
      return q;
    }
    // 柔光点（面向镜头）：{ col, size, life, grow（到最后是开始的几倍）, follow()（跟着走）, push, opacity }
    function glow(at, o) {
      o = o || {};
      const size = o.size || .6, life = o.life || .3;
      const q = quad('glow', true, o.col || '#ffffff', null, o, .15), u = q.material.uniforms;
      u.uPush.value = o.push || 0;
      q.position.copy(at); q.scale.set(size, size, 1);
      addFx(q, life, (obj, k) => {
        if (o.follow) { const p = o.follow(); if (p) obj.position.copy(p); }
        const s = size * (o.grow ? 1 + (o.grow - 1) * k : 1);
        obj.scale.set(s, s, 1);
        u.uOp.value = (o.opacity || 1) * Math.min(1, k * 10 + .3) * (1 - k);
      });
      return q;
    }
    // 特效的光：最多同时 6 处，最亮的 3 处写进 fx.lights（世界的地和草照着亮）；高画质另有 2 盏真的点光源照怪兽
    // （一直在场景里亮度为 0，用的时候点亮——灯的数量不变，材质不用重新编译）
    const LIGHTS = [], LTS = [], LTF = [];
    for (let i = 0; i < QS.lights; i++) { const L = new T3.PointLight(0xffffff, 0, 5, 2); L.userData.fx = null; scene.add(L); LIGHTS.push(L); }
    // { col, intensity, dist, life } 或者新写法 { col, r, k, life }；返回点光源（可以跟着挪），没有灯（中低画质）返回 null
    function light(at, o) {
      if (!alive || !at) return null;
      o = o || {};
      if (LTS.length >= 6) lightOff(0);
      const e = LTF.pop() || { x: 0, y: 0, z: 0, r: 1, col: C('#ffffff'), k: 0 };
      e.x = at.x; e.y = at.y; e.z = at.z; e.col.set(o.col || '#ffffff'); e.r = o.r || (o.dist || 5) * .62; e.t = 0; e.life = o.life || .4; e.L = null; e.k = 0;
      e.i0 = o.intensity == null ? (o.k == null ? 8 : o.k * 10) : o.intensity; e.K = o.k == null ? Math.min(1.2, e.i0 / 10) : o.k;
      LTS.push(e);
      if (!LIGHTS.length) return null;
      let L = LIGHTS.find(x => !x.userData.fx);
      if (!L) { L = LIGHTS.reduce((a, b) => (a.userData.fx.life - a.userData.fx.t < b.userData.fx.life - b.userData.fx.t ? a : b)); L.userData.fx.L = null; }
      L.position.set(e.x, e.y, e.z); L.color.copy(e.col); L.distance = o.dist || e.r * 1.7; L.userData.fx = e; e.L = L;
      return L;
    }
    // 真的点光源只照怪兽（衰减按距离平方）：灯贴着一只怪兽的身子（命中的灯就放在挨打的那只身体中间，它被打退以后灯就在它脸旁边）时，
    // 照到的那一面会亮成一片白、看不出是谁。离身子表面越近越暗：表面上最多照到「强度 3、隔一个单位」那么亮；远处照场景的灯不受影响
    function nearCap(p, I) {
      for (let i = 0; i < 2; i++) {
        const m = M[SIDES[i]]; if (!m || m.gone) continue;
        const q = m.R.root.position, h = m.hgt, dx = p.x - q.x, dy = p.y - (q.y + h * .5), dz = p.z - q.z, d = Math.max(.2, Math.sqrt(dx * dx + dy * dy + dz * dz) - Math.max(m.hw, h * .5) * .8);
        I = Math.min(I, 3 * d * d);
      }
      return I;
    }
    function lightOff(i) { const e = LTS[i]; LTS.splice(i, 1); if (e.L) { e.L.intensity = 0; e.L.userData.fx = null; e.L = null; } e.k = 0; LTF.push(e); }
    const byK = (a, b) => b.k - a.k;
    function stepLights(dt) {
      for (let i = LTS.length - 1; i >= 0; i--) {
        const e = LTS[i]; e.t += dt; const k = e.t / e.life;
        if (k >= 1) { lightOff(i); continue; }
        const v = k < .12 ? k / .12 : Math.pow(1 - (k - .12) / .88, 2);
        e.k = e.K * v; if (e.L) { e.L.intensity = nearCap(e.L.position, e.i0 * v); e.x = e.L.position.x; e.y = e.L.position.y; e.z = e.L.position.z; }
      }
      const A = FXO.lights; A.length = 0;
      if (LTS.length > 1) LTS.sort(byK);
      for (let i = 0; i < LTS.length && i < 3; i++) A.push(LTS[i]);
    }

    // ---------- 闪屏、震动、放慢、定住、发光、音效 ----------
    // 全屏闪（FX_SPEC §6）：每秒最多 3 次、两次至少隔 250ms，超了就跳过（改成发光亮一下）；不透明度 ≤ .55；
    // 饱和的红色改成很淡的颜色；减少动态效果 / 关了运镜时不闪。flash(col, { strength, ms }) 或老写法 flash(col, ms)；返回有没有闪
    const FL = { el: null, times: [], on: false, t0: 0, ms: 300, peak: 0 };
    const fc = new T3.Color(), fhsl = { h: 0, s: 0, l: 0 };
    function flash(col, o) {
      if (typeof o === 'number') o = { ms: o };
      o = o || {};
      if (RM || !CINE || !alive) { stats.flashSkipped++; return false; }
      const now = performance.now(), ts = FL.times;
      while (ts.length && now - ts[0] >= 1000) ts.shift();
      if (ts.length >= 3 || (ts.length && now - ts[ts.length - 1] < 250)) { stats.flashSkipped++; bloom(1.35, 260); return false; }
      ts.push(now); stats.flashes++;
      fc.set(col || '#ffffff'); fc.getHSL(fhsl, T3.SRGBColorSpace);
      if (fhsl.s > .45 && (fhsl.h < .07 || fhsl.h > .93)) fc.setHSL(fhsl.h, .35, Math.max(fhsl.l, .82), T3.SRGBColorSpace);
      if (toRT()) { veil('#' + fc.getHexString(T3.SRGBColorSpace), Math.min(.5, o.strength == null ? .42 : o.strength * .95), o.ms || 300); return true; }   // 有后期：画在后期里（像曝光过头，不蒙灰）；没有的才盖一层网页的颜色
      if (!FL.el) { FL.el = document.createElement('div'); FL.el.className = 'b3d-flash'; FL.el.style.willChange = 'opacity'; }   // 自己一层：淡出时只改透明度，不重画
      if (FL.el.parentNode !== host) host.appendChild(FL.el);
      FL.el.style.transition = 'none'; FL.el.style.background = '#' + fc.getHexString(T3.SRGBColorSpace);
      FL.peak = Math.min(.55, o.strength == null ? .45 : o.strength); FL.ms = o.ms || 300; FL.t0 = now; FL.on = true;
      FL.el.style.opacity = FL.peak.toFixed(3);
      return true;
    }
    function stepFlash() {
      if (!FL.on) return;
      const k = (performance.now() - FL.t0) / FL.ms;
      if (k >= 1) { FL.on = false; FL.el.style.opacity = '0'; } else FL.el.style.opacity = (FL.peak * (1 - k) * (1 - k)).toFixed(3);
    }
    // 震动：攒「劲」（0–1），抖多大看劲的平方——小的几乎没有，大的很实在；位置、朝向、一点点歪头都跟着平滑的噪声走，不是乱跳。
    // a 最大 .45；一招里 ≥ .2 的大震最多三次（再多就降成 .15）；减少动态效果时不震
    let trauma = 0, moveShakes = 0;
    function shake(a, force) {
      if (RM) return;
      a = Math.min(.45, Math.max(0, a || 0));
      if (a >= .2 && !force) { if (moveShakes >= 3) a = .15; else moveShakes++; }
      trauma = Math.min(1, Math.max(trauma, a * 2) + a * .35);
    }
    // 特效时间放慢（大招命中瞬间）：粒子、特效物件、kit.tween、着色器时间、怪兽动作都按这个倍数走；最后 30% 慢慢恢复
    let SM = null, FZ = 0;
    function slowmo(f, ms) { if (!CINE) return; SM = { f: Math.max(.1, Math.min(1, f == null ? .35 : f)), t0: vnow(), ms: ms || 260 }; }
    // 定住：打中的那一下，特效时间停 ms 毫秒（震动、镜头照常），劲才显得出来
    function freeze(ms) { if (CINE) FZ = Math.max(FZ, vnow() + Math.min(160, ms == null ? 70 : ms)); }
    function timeScale() {
      if (FZ) { if (vnow() < FZ) return 0; FZ = 0; }
      if (!SM) return VC.r;
      const k = (vnow() - SM.t0) / SM.ms;
      if (k >= 1) { SM = null; return VC.r; }
      return VC.r * (k < .7 ? SM.f : SM.f + (1 - SM.f) * (k - .7) / .3);
    }
    // 发光临时加强（1.6 = 强一倍）：写进 fx.bloom，后期照着加
    let BB = null;
    function bloom(s, ms) { if (!QS.bloom) return; s = s == null ? 1.6 : s; if (BB && BB.s > s && (vnow() - BB.t0) / BB.ms < .5) return; BB = { s, t0: vnow(), ms: ms || 400 }; }
    function stepBloom() {
      let v = 1;
      if (BB) { const k = (vnow() - BB.t0) / BB.ms; if (k >= 1) BB = null; else v = 1 + (BB.s - .5) * Math.min(1, k * 8) * Math.pow(1 - k, 1.2); }
      FXO.bloom = Math.min(3, v);
    }
    // 音效：phase = 'charge' | 'launch' | 'impact' | 'cutin' | 'crit' | 'support'；o 可传 { side, ms }；音效关着（opts.sfx() === false）就什么都不做
    // 合成一个音效要现搭几十个 WebAudio 节点（手机速度十几到二十几毫秒）。出招、命中都是在画一帧的当中调到这里的，
    // 所以不当场搭，排到这一帧之后马上做（setTimeout 0）：声音晚出来几毫秒（听不出来），这一帧的画面不被它拖长
    function sfx(type, phase, tier, o) {
      try {
        if (opts.sfx && opts.sfx() === false) return;
        const S = window.BattleSFX;
        if (!S || !S.play) return;
        setTimeout(() => { try { if (alive) S.play(type, phase, tier || 0, o); } catch (e) { /* 音效出错不影响画面 */ } }, 0);
      } catch (e) { /* 音效出错不影响画面 */ }
    }
    // 战斗第三版新增的动作音效（dash / knock / land / enter / faint / ko / catch-* / mood）：按 BattleSFX.CUES 检查有没有再播
    function sfxCue(name, o) {
      try {
        if (opts.sfx && opts.sfx() === false) return;
        const S = window.BattleSFX;
        if (!S || !S.play || !S.CUES || !S.CUES.includes(name)) return;
        setTimeout(() => { try { if (alive) S.play(name, o); } catch (e) { /* 音效出错不影响画面 */ } }, 0);
      } catch (e) { /* 音效出错不影响画面 */ }
    }

    // ---------- 自己的后期（没有世界、高 / 中画质） ----------
    // 场景画进一张 8 位、sRGB 的抗锯齿缓冲 → 四分之一大小提亮、两级模糊 → 合成到屏幕。缓冲在第一次画、换尺寸时建
    const PT = { rt: null, a: null, b: null, c: null, d: null, w: 0, h: 0, sc: null, cam: null, q: null, bright: null, blur: null, comp: null };
    const small = (w, h) => new T3.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: false });
    function postReset() { ['rt', 'a', 'b', 'c', 'd'].forEach(k => { if (PT[k]) { PT[k].dispose(); PT[k] = null; } }); PT.w = PT.h = 0; }
    function postDrop() { postReset(); ['bright', 'blur', 'comp'].forEach(k => { if (PT[k]) { PT[k].dispose(); PT[k] = null; } }); if (PT.q) PT.q.geometry.dispose(); PT.q = PT.sc = null; }
    function postMats() {
      if (PT.sc) return;
      const mk = (fs, u) => new T3.ShaderMaterial({ uniforms: u, vertexShader: POST_VS, fragmentShader: fs, depthTest: false, depthWrite: false });
      PT.bright = mk(BRIGHT_FS, { tSrc: { value: null }, uPx: { value: new T3.Vector2() }, uThr: { value: new T3.Vector2(.62, 1) } });
      PT.blur = mk(BLUR_FS, { tSrc: { value: null }, uDir: { value: new T3.Vector2() } });
      PT.comp = mk(COMP_FS, Object.assign({ tS: { value: null }, tA: { value: null }, tB: { value: null }, uBl: { value: new T3.Vector2() } }, fxUniforms()));
      PT.sc = new T3.Scene(); PT.cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      PT.q = new T3.Mesh(new T3.PlaneGeometry(2, 2), PT.comp); PT.q.frustumCulled = false; PT.sc.add(PT.q);
    }
    function postSize() {
      const v = renderer.getDrawingBufferSize(SZ), w = Math.max(2, v.x), h = Math.max(2, v.y);
      if (PT.rt && PT.w === w && PT.h === h) return;
      postReset(); postMats();
      PT.w = w; PT.h = h;
      PT.rt = new T3.WebGLRenderTarget(w, h, { samples: QS.msaa, colorSpace: T3.SRGBColorSpace, depthBuffer: true, generateMipmaps: false });
      const w4 = Math.max(2, w >> 2), h4 = Math.max(2, h >> 2), w8 = Math.max(2, w >> 3), h8 = Math.max(2, h >> 3);
      PT.a = small(w4, h4); PT.b = small(w4, h4); PT.c = small(w8, h8); PT.d = small(w8, h8);
      renderer.setRenderTarget(PT.rt);
      const gl = renderer.getContext();
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { renderer.setRenderTarget(null); postReset(); POK = false; warmed = false; warn('离屏缓冲建不出来，改成直接画'); }
    }
    const SZ = new T3.Vector2();
    const pass = (mat, rt) => { PT.q.material = mat; renderer.setRenderTarget(rt); renderer.render(PT.sc, PT.cam); };
    function postDraw() {
      const B = PT.bright.uniforms, L = PT.blur.uniforms, K = PT.comp.uniforms;
      B.tSrc.value = PT.rt.texture; B.uPx.value.set(1 / PT.w, 1 / PT.h); pass(PT.bright, PT.a);
      L.tSrc.value = PT.a.texture; L.uDir.value.set(1 / PT.a.width, 0); pass(PT.blur, PT.b);
      L.tSrc.value = PT.b.texture; L.uDir.value.set(0, 1 / PT.a.height); pass(PT.blur, PT.a);
      L.tSrc.value = PT.a.texture; L.uDir.value.set(1.6 / PT.c.width, 0); pass(PT.blur, PT.c);
      L.tSrc.value = PT.c.texture; L.uDir.value.set(0, 1.6 / PT.c.height); pass(PT.blur, PT.d);
      K.tS.value = PT.rt.texture; K.tA.value = PT.a.texture; K.tB.value = PT.d.texture; K.uBl.value.set(BLOOM_BASE[0] * FXO.bloom, BLOOM_BASE[1] * FXO.bloom);
      packFx(FXO, cam, K, PT.w, PT.h, UT.value);
      pass(PT.comp, null);
    }
    // 画战斗这一遍：影子 → 怪兽和人 → 特效（alpha 锁着，见 LOCK）。目标已经设好；世界里不清画面
    // 影子图：有东西在动（active：出招、特效、镜头在拍、动作没播完）、有一只正在小跳时，每画一帧都重画；
    // 只在等着（选招、说话：怪兽呼吸、东张西望）时隔一帧画一次——影子边是虚的，那点起伏隔一帧看不出来，影子这一遍少画一半
    // （2026-12 性能：iPhone 玩久了发烫）。自己画的时候也这样：自己的渲染器 autoUpdate 关着，全看 needsUpdate
    let shN = 0;
    const hopping = () => { for (let i = 0; i < 2; i++) { const m = M[SIDES[i]]; if (m && m.hopT >= 0) return true; } return false; };
    function renderScene() {
      const n0 = (renderer.info.programs || []).length, ac = renderer.autoClear, c0 = renderer.info.render.calls, t0 = renderer.info.render.triangles;
      if (sun.castShadow && (renderer.shadowMap.needsUpdate || !(shN++ & 1) || active() || hopping())) { renderer.shadowMap.needsUpdate = true; stats.shadows++; }
      WCLIP.value = H && H.water ? 0 : -1e4;   // 水上：训练师水下那截不画
      renderer.autoClear = !H;
      try { renderer.render(scene, cam); } finally { unlockA(); renderer.autoClear = ac; if ((renderer.info.programs || []).length !== n0) pinPrograms(n0); }
      stats.calls = renderer.info.render.calls - c0; stats.tris = renderer.info.render.triangles - t0;
    }
    function drawOwn() {
      renderer.info.reset();
      if (toRT()) {
        try { postSize(); } catch (e) { POK = false; warn('离屏缓冲出错，改成直接画', e); }
        if (POK) { renderer.setRenderTarget(PT.rt); renderScene(); postDraw(); return; }
      }
      renderer.setRenderTarget(null); renderScene();
    }


    // ---------- 运镜：镜头是个导演 ----------
    // 停着：homePose——从侧面看过去，自己在左、对手在右，距离按两只怪兽的大小和「没被界面盖住的那一块」反算，绕着场地中间慢慢来回走；
    // 出招、命中、倒下：shot(名字)，拍完回 home。怪兽动了镜头跟着动（镜头的目标是每帧重新算的函数）。
    const mkPose = () => ({ pos: V(0, 1.6, 6.9), look: V(0, .6, 0), fov: 40 });
    const CAM = mkPose(), cur = mkPose(), tgt = mkPose(), RAD = Math.PI / 180;
    const copyPose = (a, b) => { a.pos.copy(b.pos); a.look.copy(b.look); a.fov = b.fov; return a; };
    let shot = null, punch = null, camTimer = null, introDone = false, showing = false;
    // 界面盖住的四边（上右下左，像素）：cur 现在的，从 a 平滑走到 b；rest = 选招时的（show(false) 回到它）
    const INS = { cur: [0, 0, 0, 0], a: [0, 0, 0, 0], b: [0, 0, 0, 0], rest: [0, 0, 0, 0], t0: 0, ms: 0 };
    function insTo(v, ms) { for (let i = 0; i < 4; i++) { INS.a[i] = INS.cur[i]; INS.b[i] = v[i]; } INS.t0 = vnow(); INS.ms = Math.max(1, ms); kick(); }
    function frameIns(o, ms) {
      o = o || {};
      INS.rest = [o.top || 0, o.right || 0, o.bottom || 0, o.left || 0];
      if (!showing) insTo(INS.rest, ms == null ? 260 : ms);
      SW.dirty = true;
    }
    function show(on) { on = !!on; if (on === showing) return; showing = on; insTo(on ? [0, 0, 0, 0] : INS.rest, on ? 320 : 420); }
    function stepIns(now) { const k = clamp((now - INS.t0) / (INS.ms || 1), 0, 1), e = EZ.sine(k); for (let i = 0; i < 4; i++) INS.cur[i] = mix(INS.a[i], INS.b[i], e); return k < 1; }
    const freeW = () => Math.max(90, view.w - INS.cur[1] - INS.cur[3]), freeH = () => Math.max(90, view.h - INS.cur[0] - INS.cur[2]);
    const focal = fov => view.h / 2 / Math.tan(fov * RAD / 2);
    // 平时来回走的范围：以 c 为中心左右各 amp（弧度）。世界里先问哪些角度看得清（H.clear）、走得到（H.rect）
    const SW = { c: 0, amp: 24 * RAD, t: 0, dirty: true, cs: 0, as: 24 * RAD, dz: 1 };
    const elBase = () => { let e = CAMK.el != null ? CAMK.el : view.h > view.w ? 12.5 : 10.5; if (H) { const d = x => (Math.abs(x) < 1.6 ? x / RAD : x); if (H.lowCam != null) e = Math.max(e, d(H.lowCam)); if (H.highCam != null) e = Math.min(e, d(H.highCam)); } return e * RAD; };
    const seen = (x, y, z) => { if (!H) return 1; if (H.rect && (x < H.rect.x0 || x > H.rect.x1 || z < H.rect.z0 || z > H.rect.z1)) return 0; if (!H.clear) return 1; const v = H.clear(x, y, z); return v == null ? 1 : v; };
    function scanSway() {
      SW.dirty = false;
      if (CAMK.az != null) { SW.c = CAMK.az * RAD; SW.amp = 0; return; }
      if (!H) { SW.c = 0; SW.amp = 24 * RAD; return; }
      const N = 17, st = 6 * RAD, ok = [], P = tgt;
      for (let i = 0; i < N; i++) { homePose((i - 8) * st, elBase(), P); ok.push(seen(P.pos.x, P.pos.y, P.pos.z) > .62); }
      let best = null;
      for (let i = 0; i < N; i++) {
        if (!ok[i]) continue;
        let j = i; while (j + 1 < N && ok[j + 1]) j++;
        const lo = Math.max(i, 8 - 5), hi = Math.min(j, 8 + 5), a = hi >= lo ? lo : i, b = hi >= lo ? hi : j, mid = (a + b) / 2 - 8, wd = (b - a) / 2, sc = wd * 1.4 - Math.abs(mid);
        if (!best || sc > best.sc) best = { sc, c: mid * st, amp: Math.min(24 * RAD, Math.max(3 * RAD, wd * st - 2 * RAD)) };
        i = j;
      }
      if (best) { SW.c = best.c; SW.amp = best.amp; } else { SW.c = 0; SW.amp = 5 * RAD; }
      placeTr();
    }
    // 默认机位：从方位 az（0 = 正侧面）、俯角 el 看，两只怪兽正好占满露出来的那一块。fov 也跟着露出来多宽定：窄的地方用广角，镜头不用退太远
    const HP = { d: 6.4, l: V(0, .6, 0), dir: V(0, 0, 1), r: V(1, 0, 0), u: V(0, 1, 0), p: V(0, 0, 0) }, PAIRS = { d: 4, l: V(0, .6, 0) };
    const PADX = () => CAMK.pad || .90;
    function homePose(az, el, out) {
      const fw = freeW(), fh = freeH(), fov = CAMK.fov || clamp(2 * Math.atan(view.h / 2 / (fw / 2 / Math.tan(15 * RAD))) / RAD, 34, 57), f = focal(fov);
      fit(az, el, f, false, PADX(), LAY.k === 't' ? .62 : .72, CAMK.v == null ? .075 : CAMK.v, HP);
      out.look.copy(HP.l); out.pos.copy(HP.l).addScaledVector(HP.dir, HP.d * SW.dz); out.fov = fov;
      return out;
    }
    // 取景：从 (az, el) 看，两只（live = 它们现在跑到哪儿了；不然是站的位置，带训练师）占满露出来那一块的 px × py。S = { d, l } 记着上一帧的结果，接着往下算，画面不跳
    function fit(az, el, f, live, px, py, vy, S) {
      const fw = freeW(), fh = freeH(), ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
      HP.dir.set(sa * ce, se, ca * ce); HP.r.set(ca, 0, -sa); HP.u.set(-sa * se, ce, -ca * se);
      let d = S.d; const L = S.l;
      for (let n = 0; n < 5; n++) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (let s = 0; s < 2; s++) {
          const sd = SIDES[s], m = M[sd], P = live && m ? m.R.root.position : POS[sd], h = m ? m.top || m.hgt : 1.15, E = m && m.ext, a = m ? m.yaw + (live ? m.turn || 0 : homeTurn(m) + az * .5) : 0, cy = Math.cos(a), sy = Math.sin(a), g = live && m ? P.y : gy(P.x, P.z), tr = !live && TR[sd];
          for (let c = 0; c < (tr ? 10 : 8); c++) {
            if (c > 7) HP.p.set(TPOS[sd].x + (s ? .04 : -.04), g + (c & 1) * .9, TPOS[sd].z);   // 人：至少一大半要在画面里
            else if (E) { const ex = E[c & 1], ez = E[2 + (c >> 1 & 1)]; HP.p.set(P.x + ex * cy + ez * sy, g + (c & 4 ? h : 0), P.z - ex * sy + ez * cy); }
            else HP.p.set(P.x + (c & 1 ? .55 : -.55), g + (c & 4 ? h : 0), P.z);
            HP.p.sub(L);
            const z = Math.max(.6, d - HP.p.dot(HP.dir)), x = HP.p.dot(HP.r) / z * f, y = HP.p.dot(HP.u) / z * f;
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          }
        }
        const k = Math.max((x1 - x0) / (fw * px), (y1 - y0) / (fh * py)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + fh * vy;   // 怪兽在那一块里偏下一点：头上留出天
        d = clamp(d * mix(1, k, .92), 1.8, 16); L.addScaledVector(HP.r, cx / f * d * .9).addScaledVector(HP.u, cy / f * d * .9);
      }
      S.d = d;
    }
    // 两只都在画面里、跟着它们现在的位置走的机位：sw = 从正侧面往出招那一方背后转多少度（负的 = 往挨打的那边转），el 俯角，px / py 占几成
    function pair(side, sw, el, px, py, fov, out) {
      const P = POS.me, Q0 = POS.foe, b = Math.atan2(-(Q0.z - P.z), Q0.x - P.x), f = focal(fov);   // b：两只的连线歪了多少，转过去以后还是正侧面
      fit(b + (side === 'me' ? -1 : 1) * sw * RAD, el * RAD, f, true, px, py, .06, PAIRS);
      out.look.copy(PAIRS.l); out.pos.copy(PAIRS.l).addScaledVector(HP.dir, PAIRS.d); out.fov = fov;
      return out;
    }
    // 两个机位之间：看的点走直线，镜头绕着它转过去（方位、俯角、远近各走各的），不会从怪兽身上穿过去
    const BA = V(0, 0, 0), BB0 = V(0, 0, 0);
    function blendPose(a, b, k, out) {
      BA.copy(a.pos).sub(a.look); BB0.copy(b.pos).sub(b.look);
      const ra = BA.length() || 1, rb = BB0.length() || 1, ha = Math.atan2(BA.x, BA.z), hb = Math.atan2(BB0.x, BB0.z), ea = Math.asin(clamp(BA.y / ra, -1, 1)), eb = Math.asin(clamp(BB0.y / rb, -1, 1));
      let dh = hb - ha; if (dh > Math.PI) dh -= Math.PI * 2; if (dh < -Math.PI) dh += Math.PI * 2;
      const h = ha + dh * k, e = ea + (eb - ea) * k, r = Math.exp(Math.log(ra) + (Math.log(rb) - Math.log(ra)) * k), fov = a.fov + (b.fov - a.fov) * k;
      out.look.lerpVectors(a.look, b.look, k); out.pos.set(Math.sin(h) * Math.cos(e) * r, Math.sin(e) * r, Math.cos(h) * Math.cos(e) * r).add(out.look); out.fov = fov;
      return out;
    }
    const HOME = (t, out) => copyPose(out, CAM);
    // to(t 秒, out)：写进 out，或者（老写法）返回 { pos, look, fov }
    function camTo(to, ms, ez, o) {
      camTimer = null;
      if (!CINE && to !== HOME) return;
      shot = { a: copyPose(mkPose(), cur), to, t0: vnow(), ms: Math.max(1, ms || 1), ez: typeof ez === 'function' ? ez : EZ.io, name: (o && o.name) || '', lift: 0, chk: false };
      kick();
    }
    function camHome(ms, delay) {
      if (!shot || shot.to === HOME) { if (!delay) camTimer = null; return; }
      if (delay && shot.name === 'finale') return;   // 已经在看赢的那一只了（倒下慢的怪兽，收尾比结算还晚）：别再转回去
      if (delay) camTimer = { at: vnow() + delay, ms: ms || 650 }; else camTo(HOME, ms || 650, EZ.io);
    }
    function camPunch(at, amt, ms) { if (CINE) punch = { at, amt, t0: vnow(), ms: ms || 480 }; }

    const monH = side => { const m = M[side]; return m ? m.R.height * m.R.root.scale.x / m.R.size : 1; };
    const other = side => (side === 'me' ? 'foe' : 'me');
    // 以 side 这只怪兽为主角的机位。a0：从哪个方位看它（0 = 正对着它的脸那边、往观众这一侧偏为正，角度）；fill：它占露出来那一块高度的几成；el 俯角；up 看它身高几成的地方；lead 往它前面让出多少
    const SA = V(0, 0, 0), SB = V(0, 0, 0);
    function around(side, a0, el, fill, up, lead, fov, out) {
      centerTo(side, SA); const m = M[side], h = Math.max(.7, m ? m.hgt : 1.1), P = POS[side], Q0 = POS[other(side)], fa = Math.atan2(Q0.x - P.x, Q0.z - P.z), sg = side === 'me' ? -1 : 1;
      const fk = m ? m.fk : 0;   // 倒在地上的：它是往自己的左手边躺下去的，看它躺着的中间，横着也要放得下
      if (fk) { const b = m.lie === 2, q = h * .42 * fk; SA.x += (b ? -Math.sin(m.ry) : Math.cos(m.ry)) * q; SA.z -= (b ? Math.cos(m.ry) : Math.sin(m.ry)) * q; }
      const an = fa + sg * a0 * RAD, f = focal(fov), d = clamp(Math.max(h / (fill * freeH() / f), (m ? mix(m.hw * 2, Math.max(m.hw * 2, h * 1.25), fk) : 1.1) / (Math.min(1, fill * 1.25) * freeW() / f)), 1.15, 9);
      const g = gy(SA.x, SA.z); SA.y = Math.max(SA.y - h * .5, g * .5) + h * (up + (tall() ? .3 : 0));   // 竖屏：主角放低一点，上面留给往上窜的光柱、火、石头，下面不是一大片空地
      SA.x += Math.sin(fa) * lead; SA.z += Math.cos(fa) * lead;
      out.look.copy(SA); out.pos.set(SA.x + Math.sin(an) * Math.cos(el * RAD) * d, SA.y + Math.sin(el * RAD) * d, SA.z + Math.cos(an) * Math.cos(el * RAD) * d); out.fov = fov;
      return out;
    }
    const tall = () => freeH() > freeW() * 1.1;
    const SHOTS = {
      home: () => HOME,
      // 主角特写：低机位、正脸斜一点，慢慢推近
      hero: s => (t, o) => around(s, (tall() ? 46 : 58) - t * 7, 1 + t * 2, (tall() ? .46 : .60) + Math.min(.08, t * .07), .52, .12, 40, o),
      // 跟着冲：低低地在出招一方的斜后面，两只都在画面里；它一冲、两只挨近了，镜头自己就压上去，同时往侧面绕
      rush: s => { PAIRS.d = cur.pos.distanceTo(cur.look); PAIRS.l.copy(cur.look); return (t, o) => pair(s, (tall() ? 40 : 34) - Math.min(30, t * 44), 5 + t * 3, tall() ? .98 : .80, .74, tall() ? 54 : 44, o); },
      // 打在身上：贴着挨打的一方，从出招的那边斜着看过去
      // ult：大招打中以后推近的那一下松一点，挨打的那只占露出来那块的四成上下，推近了还看得出是谁、爆炸也放得下（以前和中招一样 .44 / .54，再叠上命中推镜头，怪兽和光把整个画面占满）
      impact: (s, q) => (t, o) => around(s, 60 + t * 9, 5, q && q.ult ? (tall() ? .38 : .46) : tall() ? .44 : .54, .5, tall() ? .04 : .16, 42, o),
      // 退开看全场：两只都在，天也在
      wide: () => (t, o) => { copyPose(o, CAM); BA.copy(o.pos).sub(o.look); o.pos.copy(o.look).addScaledVector(BA, tall() ? .86 - Math.min(.06, t * .05) : 1.06); o.pos.y += (tall() ? .1 : .5) + t * .12; o.look.y += tall() ? .62 : .3; o.fov = Math.min(62, CAM.fov + (tall() ? 3 : 8)); return o; },   // 竖屏窄：两边的人可以出画，怪兽要大；抬头看，天上有地方
      // 从上往下看
      top: s => (t, o) => { copyPose(o, CAM); const d = o.pos.distanceTo(o.look) * 1.12, a = SW.c + .25 + t * .12; if (s) { centerTo(s, SB); o.look.lerp(SB.setY(gy(SB.x, SB.z) + .3), .4); } o.pos.set(o.look.x + Math.sin(a) * d * .58, o.look.y + d * .82, o.look.z + Math.cos(a) * d * .58); return o; },
      // 绕着它转：收尾、倒下（一直在观众这一侧绕，打它的那只不会挡在前面；它倒下去镜头也跟着低下去）
      orbit: (s, q) => { const a0 = q.from == null ? 112 : q.from, w = q.turn == null ? -66 : q.turn, T = (q.T || 1800) / 1000; return (t, o) => { const m = M[s], lo = m && m.down ? EZ.io(clamp((vnow() - m.downT) / 900, 0, 1)) : 0; return around(s, a0 + w * EZ.sine(clamp(t / T, 0, 1)), 3 + 9 * Math.min(1, t / T) + 5 * lo, tall() ? .44 : .52, .55 - .24 * lo, 0, 42, o); }; },
    };
    // kit.shot(name, { side, ms 过去要多久, ease, hold 停多久以后自己回 home })
    function kshot(name, o) {
      o = o || {};
      const mk = SHOTS[name]; if (!mk) return;
      if (name === 'home') { camHome(o.ms || 600, o.delay || 0); return; }
      const side = o.side === 'me' || o.side === 'foe' ? o.side : 'me';
      if (!M[side] && name !== 'wide' && name !== 'top') return;
      camTo(mk(side, o), o.ms == null ? 420 : o.ms, typeof o.ease === 'function' ? o.ease : EZ[o.ease] || EZ.io, { name });
      if (o.hold) camTimer = { at: vnow() + (o.ms || 420) + o.hold, ms: o.back || 650 };
    }
    // 打完了（结算、收服成功）：镜头转到 side 这只身上慢慢地看，它蹦两下、主人在后面高兴。停在这儿，直到收摊
    function finale(side) {
      const m = M[side]; turn(null); camTimer = null;
      if (!m || m.down || m.gone || !alive) { camHome(800); camTimer = null; return; }
      const t = tall(); m.turnTok = (m.turnTok || 0) + 1; m.turn = homeTurn(m); m.talk = 0;
      camTo((q, o) => around(side, (t ? 40 : 50) + Math.sin(q * .42) * 9, 3 + Math.sin(q * .3) * 1.5, (t ? .50 : .58) + Math.min(.05, q * .02), t ? .30 : .50, 0, 40, o), RM ? 300 : 900, EZ.io, { name: 'finale' });
      // 主人从怪兽背后走到它旁边（画面靠左、稍微靠后），不然举起来的手像是从怪兽头上长出来的
      if (TR[side]) {
        const P = GOAL[side], Q0 = GOAL[other(side)], an = Math.atan2(Q0.x - P.x, Q0.z - P.z) + (side === 'me' ? -1 : 1) * (t ? 40 : 50) * RAD, bk = t ? .75 : .3, s = Math.sin(an), c = Math.cos(an);
        let w = t ? Math.min(.74, TW[side] * .5 + .18) : TW[side] * .5 + .46;
        // 竖屏只往旁边挪 .74 以内：肩膀宽的（新做的大块头）还是把人挡掉半个身子。照结算的镜头（推到最近、来回走的两头）看一眼，
        // 头和胸口露不出来就再往旁边挪，最多再挪 .66；头要出画面了就停在前一步（这个镜头不带着人取景）
        const cp = TSE.pose || (TSE.pose = mkPose()), lim = view.w / 2 / focal(40) * .94, fill = (t ? .50 : .58) + .05;
        for (let k = 0; k < 12; k++) {
          TPOS[side].set(P.x - c * w - s * bk, 0, P.z + s * w - c * bk);
          let hid = false, out = false;
          for (const f of TSE.az) { const r = trSeen(side, TPOS[side].x, TPOS[side].z, around(side, (t ? 40 : 50) + f * 9, 3, fill, t ? .30 : .50, 0, 40, cp), lim, SW.c * .5, TSE.mh, TSE.fc); if (r === 2) { out = true; break; } if (!r) hid = true; }
          if (out && k) { w -= .06; TPOS[side].set(P.x - c * w - s * bk, 0, P.z + s * w - c * bk); }
          if (out || !hid) break;
          w += .06;
        }
        TW.fin = side; TW.fy = an; TR[side].go = true;
      }
      const lv = lvFlush(side, 520);   // 镜头转过来一大半时放升级的金光；放了就不再画结算自己的那一圈（两圈叠在一起）
      if (RM) return;
      const on = () => alive && M[side] === m && !m.down, tc = AURA_ACC[(m.sp.types && m.sp.types[0]) || 'normal'] || TYPE_COL[(m.sp.types && m.sp.types[0]) || 'normal'] || TYPE_COL.normal;
      const hop = n => { if (on()) { m.hopT = 0; m.hopN = n; } };
      later(700, () => { if (!on()) return; hop(2); if (kit.circle && !lv) { kit.circle(side, { col: tc[0], col2: tc[1], type: (m.sp.types && m.sp.types[0]) || 'normal', r: .8 + m.hgt * .25, life: 1.8, wall: .45 }); kit.sprites(['star4', 'star8'], 16, () => ({ at: feet(side), orbit: [rnd(.4, .9), rnd(0, 6.28), rnd(.5, 1.2), rnd(-1.5, 1.5), .6], size: rnd(.08, .2), life: rnd(.9, 1.6), delay: rnd(0, .5), col: '#ffc53d', col2: '#fff6c8' })); } });
      later(2300, () => hop(1)); later(4200, () => hop(2));
    }
    // 老名字（特效库还在用）：都接到上面这几个机位
    const asOld = mk => { const p = mkPose(), t0 = vnow(); return () => { mk((vnow() - t0) / 1000, p); return p; }; };
    const shotShoulder = side => asOld(SHOTS.rush(side));
    const shotHero = side => asOld(SHOTS.hero(side));
    // 从默认机位推向一方：k 推近几成，lk 视线转过去几成
    const shotToward = (side, k, lk) => { const p = mkPose(); return () => { const c = centerTo(side, SB); p.pos.lerpVectors(CAM.pos, c, k); p.look.lerpVectors(CAM.look, c, lk); p.fov = CAM.fov; return p; }; };
    // 开场：从大地图那一刻的镜头（主角身后）绕到侧面；没有世界就从自己这边的低处绕过来
    function intro(ms) {
      introDone = true;
      if (H && H.cam0 && H.cam0.pos) { const c = H.cam0; cur.pos.set(c.pos.x, c.pos.y, c.pos.z); cur.look.set(c.look.x, c.look.y, c.look.z); cur.fov = c.fov || 56; camTo(HOME, ms || (RM ? 900 : 1700), k => { const q = Math.pow(k, .7); return q * q * (3 - 2 * q); }); return; }   // 前面走得快一点：我方出场时两边都已经在画面里
      if (!CINE) return;
      const a = -62 * RAD, d = CAM.pos.distanceTo(CAM.look) * 1.2;
      cur.look.copy(POS.foe).lerp(POS.me, .35).setY(.55); cur.pos.set(cur.look.x + Math.sin(a) * d, 1.1, cur.look.z + Math.cos(a) * d); cur.fov = CAM.fov + 4;
      camTo(HOME, ms || 1700, EZ.io);
    }
    const swing = (p, a) => { const c = Math.cos(a), s = Math.sin(a), x = p.pos.x - p.look.x, z = p.pos.z - p.look.z; p.pos.x = p.look.x + x * c + z * s; p.pos.z = p.look.z - x * s + z * c; };
    const DGP = mkPose(), DGA = [0, -14, 14, -28, 28];
    function dodge(s) {
      for (let j = 0; j < 4; j++) for (let i = 0; i < DGA.length; i++) {
        copyPose(DGP, tgt); swing(DGP, DGA[i] * RAD); const l = j * .22; if (l) { DGP.pos.lerp(DGP.look, l * .4); DGP.pos.y += l; }
        if (seen(DGP.pos.x, DGP.pos.y, DGP.pos.z) > .5) { s.yaw = DGA[i] * RAD; s.lift = l; return; }
      }
      s.lift = .66;
    }
    const CS = mkPose(), CSD = V(0, 0, 0), IMP = mkPose(), ULT = { ult: true };   // camStep 的结果和临时量（每帧复用，不新建）
    const nz = (t, s) => Math.sin(t * 1.7 + s) * .5 + Math.sin(t * 2.9 + s * 2.3) * .3 + Math.sin(t * 5.3 + s * 4.1) * .2;   // 平滑的噪声 -1..1
    function camStep(now, dt) {
      if (SW.dirty) scanSway();
      const e1 = 1 - Math.exp(-dt * 2.2); SW.cs += (SW.c - SW.cs) * e1; SW.as += (SW.amp - SW.as) * e1;
      const calm = RM ? 0 : 1; if (!shot) SW.t += dt; else SW.t += dt * .25;
      const ph = SW.t * Math.PI * 2 / 21, az = SW.cs + calm * SW.as * (Math.sin(ph) * .92 + Math.sin(ph * 2 + .6) * .08);
      SW.dz = 1 + calm * .035 * Math.sin(SW.t * .37 + 1); homePose(az, elBase() + calm * 1.6 * RAD * Math.sin(SW.t * .29), CAM); SW.az = az;
      if (camTimer && now >= camTimer.at) { const c = camTimer; camTimer = null; camHome(c.ms); }
      if (shot) {
        const t = (now - shot.t0) / 1000, k = Math.min(1, t * 1000 / shot.ms), r = shot.to(t, tgt); if (r && r !== tgt) { copyPose(tgt, { pos: r.pos, look: r.look, fov: r.fov || CAM.fov }); }
        if (shot.to !== HOME && H) {   // 特写的位置挡住了（树、房子）或者出了屋子：先往两边让一让，都不行再抬高一点、拉近一点
          if (!shot.chk) { shot.chk = true; shot.lift = shot.yaw = 0; dodge(shot); }
          if (shot.yaw) swing(tgt, shot.yaw);
          if (shot.lift) { tgt.pos.lerp(tgt.look, shot.lift * .4); tgt.pos.y += shot.lift; }
          if (H.rect) { tgt.pos.x = clamp(tgt.pos.x, H.rect.x0, H.rect.x1); tgt.pos.z = clamp(tgt.pos.z, H.rect.z0, H.rect.z1); }
        }
        blendPose(shot.a, tgt, shot.ez(k), cur);
        if (k >= 1 && shot.to === HOME) shot = null;
      } else copyPose(cur, CAM);
      const pos = CS.pos.copy(cur.pos), look = CS.look.copy(cur.look);
      CS.fov = cur.fov;
      if (punch) {
        const k = Math.min(1, (now - punch.t0) / punch.ms), env = k < .14 ? EZ.out(k / .14) : 1 - EZ.sine((k - .14) / .86);
        const at = typeof punch.at === 'function' ? punch.at() : punch.at; CSD.copy(at).sub(pos); const len = CSD.length();
        pos.addScaledVector(CSD.normalize(), Math.min(punch.amt, len * .3) * env); look.lerp(at, .2 * env); CS.fov -= 3.5 * env;
        if (k >= 1) punch = null;
      }
      const fl = gy(pos.x, pos.z) + .24; if (pos.y < fl) pos.y = fl;
      return CS;
    }
    // 把算好的机位写进镜头：手持的一点点晃、震动（带一点歪头）、投影偏移（画面中心挪到露出来的那一块正中）
    const CU = V(0, 1, 0);
    function camWrite(now, dt) {
      const P = camStep(now, dt), t = now / 1000;
      cam.position.copy(P.pos); cam.up.copy(CU); cam.lookAt(P.look);
      if (!RM) {
        const hh = shot && shot.to !== HOME ? .0052 : .0026;
        cam.rotateX(nz(t * .55, 1) * hh); cam.rotateY(nz(t * .5, 5) * hh * 1.2);
        trauma = Math.max(0, trauma - dt * 1.9);
        if (trauma > .01) { const q = trauma * trauma, n = now * .031; cam.rotateX(nz(n, 11) * q * .040); cam.rotateY(nz(n, 23) * q * .036); cam.rotateZ(nz(n * .8, 37) * q * .042); cam.translateX(nz(n, 51) * q * .11); cam.translateY(nz(n, 67) * q * .10); }
      }
      const c = INS.cur, ox = (c[1] - c[3]) / 2, oy = (c[2] - c[0]) / 2;
      cam.fov = P.fov; cam.aspect = view.w / view.h;
      if (Math.abs(ox) > .25 || Math.abs(oy) > .25) cam.setViewOffset(view.w, view.h, ox, oy, view.w, view.h); else if (cam.view && cam.view.enabled) cam.clearViewOffset(); else cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
    }


    // ---------- 动画（按特效时间走，slowmo 时一起放慢） ----------
    const anim = [];
    function tween(ms, fn) {
      if (!alive) return Promise.resolve();
      return new Promise(res => anim.push({ t0: fxNow, ms: Math.max(1, ms), fn, res }));
    }
    function stepAnim() {
      for (let i = anim.length - 1; i >= 0; i--) {
        const a = anim[i]; if (!a) continue;
        const k = Math.min(1, (fxNow - a.t0) / a.ms);
        try { a.fn(k); } catch (e) { warn('动画出错', e); }
        if (k >= 1) { const j = anim.indexOf(a); if (j >= 0) anim.splice(j, 1); a.res(); }
      }
    }

    // ---------- 招式特效 ----------
    const fallbackPos = side => { const p = POS[side] || POS.foe; return V(p.x, gy(p.x, p.z), p.z); };
    const center = side => { const m = M[side]; if (!m) return fallbackPos(side).add(V(0, .55, 0)); return m.R.root.position.clone().add(V(0, m.R.height * m.R.root.scale.x / m.R.size * .5, 0)); };
    const centerTo = (side, out) => { const m = M[side]; if (!m) { const p = POS[side] || POS.foe; out.set(p.x, gy(p.x, p.z) + .55, p.z); return out; } out.copy(m.R.root.position); out.y += monH(side) * .5; return out; };
    const feet = side => { const m = M[side], p = m ? m.R.root.position : (POS[side] || POS.foe); return V(p.x, gy(p.x, p.z) + .05, p.z); };
    const playAnim = (side, name, speed) => { const m = M[side]; return m && Mon3D.play ? (Mon3D.play(m.R, name, speed) || 0) : 0; };
    // 弹道：从 a 飞到 b（按特效时间），沿途 trail(p, k)；到了就移走——addFx 管着的交给它到期释放，userData.keep 的只移走不释放，其他的释放
    // o = { arc（弧高 = 距离 × arc，默认 .15）, ease(k), spin: [x, y, z]（每秒转多少弧度） }
    function fly(a, b, ms, obj, trail, o) {
      o = o || {};
      if (obj) { obj.position.copy(a); if (!obj.userData.keep) fxLayer(obj); if (!obj.parent) scene.add(obj); }
      const arc = a.distanceTo(b) * (o.arc == null ? .15 : o.arc), p = V(0, 0, 0), sp = o.spin;
      let lk = 0;
      return tween(ms, k => {
        const e = o.ease ? o.ease(k) : k;
        p.copy(a).lerp(b, e); p.y += Math.sin(e * Math.PI) * arc;
        if (obj) {
          obj.position.copy(p);
          if (sp) { const d = (k - lk) * ms / 1000; obj.rotation.x += sp[0] * d; obj.rotation.y += sp[1] * d; obj.rotation.z += sp[2] * d; }
        }
        lk = k;
        if (trail) trail(p.clone(), k);
        if (k >= 1 && obj) {
          const f = obj.userData.fxe;
          obj.removeFromParent();
          if (obj.userData.keep) return;
          if (f) f.t = f.life; else releaseObj(obj);
        }
      });
    }
    // 保底的老特效（没登记的属性用；各属性的特效在 battle-fx-*.js）
    const FX = {};
    FX.default = async (k, ctx) => {
      const { a, b, tier: t, cols } = ctx;
      const o = orb(cols[0], .12 + t * .05);
      await fly(a, b, 420, o, p => emit(2, () => ({ pos: p.clone(), vel: sph(.3), col: C(cols[1]), size: .25, life: .35, t: 0 })));
      burst(b, cols, 30 + t * 30, 3 + t, .5, .6);
      ring(b, cols[0], .2, 1.4 + t * .6, .45);
    };
    // 辅助招式的保底：原地发光一圈
    function supportDefault(k, ctx) { const p = M[ctx.side].R.root.position, c = ctx.cols; ring(p.clone().setY(.08), c[0], .3, 1.4, .6, .06); rise(p.clone(), c, 40, .5, 1.6, .45, .8); }
    // 过 ms 毫秒（战斗里的钟：加快时跟着快）再做一件事；战斗结束了就不做
    const later = (ms, fn) => { sleep(ms).then(() => { if (alive) fn(); }); };
    // ---------- 怪兽真的动起来：扑过去、被打飞（kit.mon(side).lunge / knock） ----------
    // 位置 = 站的地方 + off（特效库直接改的）+ lu（扑）+ kn（被打退）+ en（出场），各管各的，不会打架
    const flatDir = side => { const A = POS[side], B = POS[other(side)]; return V(B.x - A.x, 0, B.z - A.z).normalize(); };
    const gapOf = side => { const A = POS[side], B = POS[other(side)], a = M[side], b = M[other(side)]; return Math.max(.4, Math.hypot(B.x - A.x, B.z - A.z) - (a ? a.hw : .5) * .8 - (b ? b.hw : .5) * .6); };
    // 脚下扬起来的土：dir 往哪边喷（没有就往四周）
    // calm：等着的时候（小跳落地）扬的土，不算「有东西在动」（见 active）
    function puff(at, n, sp, dir, sz, calm) {
      const D = dustCol(), g = gy(at.x, at.z);
      emit(n, i => {
        const an = i / n * 6.28 + rnd(-.3, .3), q = rnd(.5, 1) * sp, v = dir ? V(dir.x * q + rnd(-.4, .4), rnd(.25, .8), dir.z * q + rnd(-.4, .4)) : V(Math.cos(an) * q, rnd(.15, .55), Math.sin(an) * q);
        return { pos: V(at.x + (dir ? rnd(-.18, .18) : Math.cos(an) * .22), g + rnd(.03, .12), at.z + (dir ? rnd(-.18, .18) : Math.sin(an) * .22)), vel: v, col: Math.random() < .5 ? D[0] : D[1] || D[0], size: rnd(.34, .6) * (sz || 1), life: rnd(.4, .7), drag: 3.2, tex: 'smoke', cover: .75, grow: 1.9, calm: !!calm };   // grow：越散越大
      });
    }
    // 蹦出来的小土块
    const bits = (at, n, up) => chunks(() => geo('ico0', () => new T3.IcosahedronGeometry(.055, 0)), stageObj.chunk, Math.round(n * QS.pmul), V(at.x, gy(at.x, at.z) + .08, at.z), .3, rnd(.6, .9), () => V(rnd(-1.6, 1.6), rnd(1.4, up || 3), rnd(-1.6, 1.6)));
    // 扑过去：{ to 冲到离对手多近（1 = 碰到）, ms, arc 跳多高, ease, stay 停多久再回来, back 回来要多久, col 残影颜色, ghosts }；冲到的那一刻 resolve，之后自己跳回原地
    function lunge(side, o) {
      const m = M[side]; if (!m || !alive) return Promise.resolve();
      o = o || {};
      const d = flatDir(side), far = gapOf(side) * clamp(o.to == null ? .85 : o.to, -1, 1.15), ms = o.ms || 170 + far * 45, tok = m.luT = (m.luT || 0) + 1, a0 = m.lu.clone(), b = d.clone().multiplyScalar(far), ez = typeof o.ease === 'function' ? o.ease : (k => k * k * (2.2 - 1.2 * k)), arc = o.arc || 0;
      const live = () => alive && M[side] === m && m.luT === tok;
      let gh = 0, dt = 0, lk = 0;
      if (far > .4) sfxCue('dash', { side, tier: far > 1.2 ? 1 : 0, surface: stageObj.name });
      puff(m.R.root.position, 8, 2.2, d.clone().negate(), .9);
      return tween(ms, k => {
        if (!live()) return;
        const e = ez(k); m.lu.lerpVectors(a0, b, e); m.lu.y = Math.sin(k * Math.PI) * arc; m.lean = RM ? 0 : .30 * Math.sin(Math.min(1, k * 1.5) * Math.PI / 2) * (far > 0 ? 1 : -.6); m.sqx = 1 - .06 * Math.sin(k * Math.PI); m.sqy = 1 + .03 * Math.sin(k * Math.PI);
        const el = (k - lk) * ms; lk = k; gh -= el; dt -= el;
        if (far > .5 && gh <= 0 && o.ghosts !== false) { gh = 34; ghost(m, o.col || '#bfe4ff', .24); }
        if (dt <= 0 && m.lu.y < .1 && far > .4) { dt = 42; puff(m.R.root.position, 2, 1.5, d.clone().negate(), .8); }
      }).then(() => {
        if (!live()) return;
        const c = m.lu.clone(), t1 = o.back || 360;
        sleep(o.stay == null ? 90 : o.stay).then(() => tween(t1, k => { if (!live()) return; m.lu.copy(c).multiplyScalar(1 - EZ.io(k)); m.lu.y = c.y * (1 - k) + Math.sin(k * Math.PI) * Math.min(.34, Math.abs(far) * .18); m.lean = -.14 * Math.sin(k * Math.PI) * (RM ? 0 : 1); m.sqx = m.sqy = 1; })).then(() => { if (live()) { m.lu.set(0, 0, 0); m.lean = 0; squash(m, .10, 220); if (far > .5) puff(m.R.root.position, 6, 1.1); } });
      });
    }
    // 被打飞：{ dist 退多远, up 飞多高, spin 往后翻几圈（0–1）, ms, stay 停多久再回来（0 = 不回来）}；落地（停下）那一刻 resolve，之后自己走回原地
    function knock(side, o) {
      const m = M[side]; if (!m || !alive) return Promise.resolve();
      o = o || {};
      const d = flatDir(side).negate(), far = (o.dist == null ? .45 : o.dist) / (.75 + .35 * m.hgt), up = RM ? 0 : o.up || 0, ms = o.ms || 300 + far * 240 + up * 260, tok = m.knT = (m.knT || 0) + 1, a0 = m.kn.clone(), b = d.clone().multiplyScalar(far), sp = RM ? 0 : o.spin || 0;
      const live = () => alive && M[side] === m && m.knT === tok;
      let dt = 0, lk = 0;
      if (far > .2) sfxCue('knock', { side, tier: up > .25 ? 2 : far > .5 ? 1 : 0, surface: stageObj.name });
      return tween(ms, k => {
        if (!live()) return;
        const e = EZ.out(k); m.kn.lerpVectors(a0, b, e); m.kn.y = Math.max(0, a0.y * (1 - k)) + 4 * k * (1 - k) * up;
        m.leanK = -(sp ? 6.283 * sp * EZ.io(k) : (.36 + Math.min(.25, far * .3)) * Math.sin(Math.pow(k, .5) * Math.PI)) * (RM ? .3 : 1);
        const el = (k - lk) * ms; lk = k; dt -= el;
        if (dt <= 0 && m.kn.y < .06 && k < .85 && !o.ko) { dt = 36; puff(m.R.root.position, 2, 1.9 * (1 - k) + .3, d.clone().negate(), .85); }   // 脚在地上拖：土往前喷
      }).then(() => {
        if (!live()) return;
        m.leanK = 0;
        // 被打倒的（ko）落地只压扁一下：等一会儿倒下去（faint）那一下才扬土，整个倒下只起一次尘
        if (up > .12 && !o.ko) { const p = m.R.root.position; puff(p, 12, 1.7, null, 1.1); bits(p, 5, 2.4); squash(m, .2, 300); shake(.12); stageObj.shock(p, { r: 1.8, amt: .5 }); if (!sp) ring0(p, 1.2); } else squash(m, up > .12 ? .14 : .08, 220);
        if (o.stay === 0 || m.down) return;
        const c = m.kn.clone();
        sleep(o.stay || 260).then(() => tween(460, k => { if (!live() || m.down) return; m.kn.copy(c).multiplyScalar(1 - EZ.io(k)); m.kn.y = Math.abs(Math.sin(k * Math.PI * 2)) * .06; })).then(() => { if (live() && !m.down) m.kn.set(0, 0, 0); });
      });
    }
    const ring0 = (p, r) => shockwave(V(p.x, gy(p.x, p.z) + .05, p.z), { col: dustCol()[0], col2: '#ffffff', r1: r, life: .42, thick: .12, opacity: .7, cover: .6 });
    // 落地 / 使劲时压扁再弹回来（a 压多少）
    function squash(m, a, ms) { if (RM) a *= .4; const tok = m.sqT = Math.max(0, m.sqT || 0) + 1; return tween(ms || 240, k => { if (m.sqT !== tok) return; const e = Math.exp(-k * 4) * Math.cos(k * 11) * (1 - k); m.sqy = 1 - a * e; m.sqx = 1 + a * .62 * e; }); }
    const mon = side => { const m = M[side]; return m ? { root: m.R.root, height: monH(side), R: m.R, off: m.off, sp: m.sp, side, hw: m.hw, lunge: o => lunge(side, o), knock: o => knock(side, o), ghost: (col, life) => ghost(m, col, life), squash: (a, ms) => squash(m, a, ms) } : null; };

    // ---------- kit：交给特效库的工具箱（FX_SPEC §3、BATTLE.md §4，名字定了别改） ----------
    const kit0 = {
      T3, scene, cam, get renderer() { return renderer; }, q: Q, qs: QS, RM, CINE, TYPE_COL, EZ,   // RM / CINE 每场战斗开头更新（revive）
      V, rnd, sph, C, sleep, tween, later,
      center, feet, mon, anim: playAnim,
      emit, burst, rise, addFx,
      ring, orb, bolt, beam, chunks, fly, geo, glowMat, toonMat, leafGeo,
      energyBeam, lightning, flame, shockwave, impactStar, decal, trail, aura, groundCircle, light, glow,
      flash, shake: a => shake(a), camTo: (fn, ms, ez) => camTo(fn, ms, ez), camPunch, shotShoulder, shotToward, shotHero, camHome, wide: () => !tall(), slowmo, bloom, sfx,
      distort, radial, chroma, veil, freeze, mood, shot: kshot, cue: (s, w) => cue(s, w), puff, bits,
      stage: stageObj, ground: GROUND_GLSL, uGround: GND, time: () => UT.value,
      get particles() { return pCount; },
    };
    // 更多工具在 battle-fx-kit.js（BattleFX.tools(core) 返回一堆函数，并进来；同名的用它的）
    kit = kit0;
    try { const more = window.BattleFX && typeof BattleFX.tools === 'function' ? BattleFX.tools(kit0) : null; if (more) Object.defineProperties(kit0, Object.getOwnPropertyDescriptors(more)); } catch (e) { warn('BattleFX.tools 出错', e); }

    // ---------- 对外：出场 / 放招 / 受击 / 倒下 / 扔球 ----------
    // 身体化开 / 凑起来：1 = 全不见，0 = 完整（着色器里照着一片片噪声、从上往下）
    function dissolve(m, v, col) {
      m.dis = v;
      for (let i = 0; i < m.mats.length; i++) { const q = m.mats[i], u = q.userData.uDis; if (u) { u.value.set(v, m.R.root.position.y, Math.max(.3, m.hgt), 0); if (col) q.userData.uDisC.value.set(col); } else { q.opacity = 1 - v; q.transparent = v > 0 || !!q.userData.sprite; } }
      for (let i = 0; i < m.shell.length; i++) m.shell[i].visible = v < .12;
      for (let i = 0; i < m.occ.length; i++) if (m.occ[i].userData.b3cast) m.occ[i].castShadow = v < .55;
    }
    async function enter(side, fromBall) {
      const m = M[side]; if (!m || !alive) return;
      if (!introDone) intro();
      // 它的着色器还在后台编译、预画（见 monCompile / monPredraw）：等做完再出来（编译最多等 MON_WAIT 毫秒，预画几帧）；镜头照常走，画面不卡
      if (m.ready) { const r = m.ready; m.ready = null; await r; if (!alive || M[side] !== m) return; }
      const d = flatDir(side), p0 = POS[side], g = gy(p0.x, p0.z), P = V(p0.x, g, p0.z), live = () => alive && M[side] === m, h = m.hgt;
      m.down = false; m.off.set(0, 0, 0); m.lu.set(0, 0, 0); m.kn.set(0, 0, 0); m.lean = m.leanK = m.fk = 0; m.R.root.scale.setScalar(m.R.baseScale);
      const appear = () => { m.gone = false; m.R.root.visible = true; if (Mon3D.play) Mon3D.play(m.R, 'idle'); };
      if (RM) { m.en.set(0, 0, 0); dissolve(m, 1); appear(); await tween(380, k => { if (live()) dissolve(m, 1 - k, '#ffffff'); }); if (live()) dissolve(m, 0); return; }
      if (fromBall) {
        // 训练师把回声球扔过来 → 在半空打开、一道光柱 → 怪兽从光里凑起来、掉到地上
        const T = TR[side], sg = side === 'me' ? -1 : 1, hand = T ? V(T.grp.position.x - sg * .2, T.grp.position.y + 1.15, T.grp.position.z + .1) : V(p0.x + sg * 1.7, 1.2, p0.z - .7), top = V(p0.x, g + h * .75 + .35, p0.z);
        if (T) { cue(side, 'throw'); await sleep(230); }
        if (!live()) return;
        const b = orb('#cbb4ff', .085); let n = 0;
        const tr = trail(() => (b.parent ? b.position : null), { col: '#e6dcff', col2: '#9f7bff', width: .12, life: .22 });
        await fly(hand, top, 330, b, q => { if (n++ % 2 === 0) emit(1, () => ({ pos: q.clone(), vel: sph(.4), col: '#efe6ff', size: .16, life: .3, tex: 'star', spin: 3 })); }, { arc: .34 });
        if (tr && tr.stop) tr.stop();
        if (!live()) return;
        // 颜色跟着它的属性走：脚下的法阵先亮、细细一道光托着它，身子从光里凑起来——光柱不能比它还宽、还白，不然出来的那一刻只看见一根白柱子
        const ty = (m.sp.types && m.sp.types[0]) || 'normal', tc = AURA_ACC[ty] || TYPE_COL[ty] || TYPE_COL.normal;
        m.en.set(0, h * .42, 0); m.R.root.position.copy(P).add(m.en); appear(); dissolve(m, 1, tc[1]);
        if (kit.pillar) {
          kit.circle(P, { type: ty, col: tc[0], col2: tc[1], r: .8 + h * .25, life: 1.05, wall: .5 });
          kit.pillar(P, { style: 'light', col: tc[0], col2: tc[1], r: .2 + h * .2, h: h * 1.9 + .6, life: .62 });
          kit.burstLines(top, { col: tc[0], r: h * 1.15, n: 18, life: .34 }); kit.sprite('halo', top, { size: h * 1.1, grow: 2.2, life: .34, col: tc[0], col2: tc[1] });
        } else energyBeam(P.clone(), V(P.x, P.y + h * 2.1 + .7, P.z), { col: tc[0], col2: tc[1], width: .24 + h * .16, life: .5, grow: .3, taper: .12 });
        glow(top, { col: tc[1], size: h * 1.2, life: .32, grow: 1.3, opacity: .55 }); light(top, { col: tc[0], intensity: 6, dist: 5, life: .55 }); bloom(1.2, 300); distort(top, { r: 1.5, amt: .6, life: .42 });
        burst(top, ['#ffffff', tc[0]], 16, 3, .36, .42);
        emit(14, () => ({ pos: top.clone(), vel: sph(rnd(1.5, 3)), col: Math.random() < .5 ? '#ffffff' : '#d9c8ff', size: rnd(.14, .24), life: rnd(.35, .5), drag: 2.5, tex: 'star', spin: rnd(-4, 4) }));
        m.sqx = .86; m.sqy = 1.12;
        await tween(260, k => { if (live()) dissolve(m, 1 - EZ.sine(k)); });
        if (!live()) return; dissolve(m, 0);
        await tween(150, k => { if (live()) m.en.y = h * .42 * (1 - k * k); });
      } else {
        // 从旁边一跃而出：高高跳起来、重重落地，草往外倒一圈
        const a = V(-d.x * 2.1 + d.z * .4, 0, -d.z * 2.1 - 1.5), up = .95 + h * .3;
        m.en.copy(a); m.R.root.position.copy(P).add(a); m.sqx = .92; m.sqy = 1.08; appear();
        let n = 0;
        await tween(540, k => { if (!live()) return; const e = k * (1.16 - .16 * k); m.en.copy(a).multiplyScalar(1 - e); m.en.y = Math.sin(Math.min(1, e) * Math.PI) * up; m.lean = .34 * (k - .35); if (k > .1 && k < .85 && n++ % 4 === 0) ghost(m, '#fff3d0', .2); });
      }
      if (!live()) return;
      // 落地：压扁弹回、扬土、草倒一圈、镜头一震；大的更重
      const w = clamp((h - .85) / .55, 0, 1); m.en.set(0, 0, 0); m.lean = 0; m.R.root.position.copy(P);
      sfxCue('enter', { side, surface: stageObj.name });
      if (kit.flip) kit.flip(stageObj.name === 'water' ? 'splash' : 'dust', side, { size: 1.3 + h * .7 + w * .5, life: .7, push: -.5, opacity: .9 });
      squash(m, .22 + .06 * w, 420); puff(P, 8 + Math.round(6 * w), 1.7 + w * .6, null, 1 + w * .25); bits(P, 4 + 4 * w, 2.4); ring0(P, 1.25 + w * .5);
      stageObj.shock(P, { r: 2.4 + w, amt: .6 + .3 * w }); shake(.12 + .09 * w); if (w > .4) stageObj.scar(P, { kind: 'crack', r: .75 * h, life: 5 });
      later(190, () => { if (live()) { m.talk = 1; later(460, () => { if (live()) m.talk = 0; }); } });   // 站稳了叫一声
      await sleep(240);
    }
    // 等一个 Promise，最多等 ms 毫秒（超时、出错都当它完成了，战斗不会卡住）
    // （战斗结束时还在等的也当完成了：和 sleep 一样登记在 naps 里，park 时一起放行）
    const guard = (p, ms, what) => new Promise(res => {
      if (!alive) { res(); return; }
      let done = false;
      const fin = () => { if (!done) { done = true; clearTimeout(n.t); naps.delete(n); res(); } };
      const n = { t: 0, end: vnow() + ms, res: () => { if (!done && alive) { stats.over++; warn(what + ' 超过 ' + ms + 'ms，当它完成了'); } fin(); } };
      naps.add(n); napSet(n);
      Promise.resolve(p).then(fin, e => { warn(what + ' 出错', e); fin(); });
    });
    // 下一帧再做、一帧只做一件：几样东西同一刻生出来时错开，慢的手机上那一帧不会超。drop：这一场先收摊了时调
    const SOON = [];
    const soon = (fn, drop) => { SOON.push([fn, drop]); kick(); };
    const callSafe = (fn, what) => { try { return fn(); } catch (e) { warn(what + ' 出错', e); return null; } };
    const bg = (fn, what) => { const r = callSafe(fn, what); if (r && r.catch) r.catch(e => warn(what + ' 出错', e)); };
    // ---------- 编排（FX_SPEC §4）：蓄力 → 大招过场 / 中招横幅 → 扑出去（大招换成特殊动作）→ 出招 → 命中 → 余韵 ----------
    // 时长（毫秒）：蓄力 CH_MS；大招蓄力到 CUT_AT 时横幅冲进来（蓄力剩下的部分在横幅底下接着放），横幅开始退场时就接特殊动作。
    // 会动的模型（小招 / 中招）：attack 动作在蓄力里提前开始（后仰那一段算蓄力，按 ATK_SP 加速），蓄力结束后 LEAD 毫秒扑到最前面（动作第 0.5 秒），这时出招
    const CH_MS = [270, 470, 700], CUT_AT = 400, LEAD = [110, 130], ATK_SP = [1.5, 1.25];
    // 大招特殊动作：leap 跳起转身砸地、dash 后缩再冲刺带残影、float（其他属性）浮起转身发光；登记时可以用 ult: 'leap' | 'dash' | 'float' 指定
    const ULT_STYLE = { fight: 'leap', ground: 'leap', rock: 'leap', steel: 'leap', normal: 'dash', flying: 'dash', bug: 'dash', dark: 'dash' };
    const isPhysical = (ctx, def) => def && def.physical != null ? !!def.physical : (ctx.type === 'fight' || ctx.type === 'normal');
    // 通用环节可以按属性关掉：登记时 generic: false（全关）或 { charge, star, wave, sparks, light, flash, slowmo, mood, shock, distort, after: false }
    // 很浅的属性色（一般、飞行、冰、电）：周身光减半、不给怪兽上色（白光一叠，怪兽就看不清了）
    const paleK = col => (lum(C(col)) > .6 ? .45 : 1);
    // 浅色属性的周身光换成饱和一点的点缀色（浅色本身当第二色）、cover 加大：很浅的颜色几乎是纯叠加，
    // 叠在绿色的草地场地上会透出一片淡绿，看着像草系招式
    const AURA_ACC = { normal: ['#ffc21a', '#fff1b0'], steel: ['#6f87a0', '#c9d6e0'], ice: ['#2f8cf0', '#bff0ff'], flying: ['#5aa6ee', '#dcefff'], spark: ['#ffc800', '#fff59d'] };
    // 打中那一下每种属性的样子：p 手画的主图（pc / pm = 重新上什么颜色、换掉几成）、f 翻页动画（low = 底边贴着脚下的那几种）、bits 往外飞的小图、geo 碎块、smoke 烟的颜色（false = 没有烟）、scar 大招留在地上的
    const HITS = {
      normal: { p: 'hitburst', pc: ['#e88a10', '#ffd860'], pm: .95, f: 'burst', smoke: false, geo: false, bits: ['star4', 'star8'], scar: false },
      fire: { p: 'explosion', f: 'boom', smoke: '#5c4a44', smoke2: '#b9a79b', geo: false, bits: ['embers', 'flame2'], scar: 'scorch' },
      water: { p: 'splash', f: 'splash', low: true, smoke: false, geo: false, bits: ['drop', 'splash1'], scar: 'wet', col: '#2f9bf0', col2: '#d8f4ff' },
      grass: { p: 'hitburst', pc: ['#3fae3a', '#c8f070'], f: 'burst', smoke: false, geo: false, bits: ['leaf1', 'leaf2'], scar: false, col: '#3fae3a', col2: '#c9f08a' },
      spark: { p: 'elecburst', f: 'zap', smoke: false, geo: false, bits: ['spark', 'arc2'], scar: 'scorch', col: '#f59e0b', col2: '#ffe47a', star: 1.15 },
      ice: { p: 'iceshards', f: 'frost', low: true, smoke: false, geo: 'ice', bits: ['flake', 'shard1'], scar: 'frost' },
      fight: { p: 'hitburst', pc: ['#e0481a', '#ffc060'], pm: .9, f: 'burst', smoke: false, geo: false, bits: ['star4', 'chip'], scar: 'crack' },
      poison: { p: 'poison', pc: ['#8a3fd0', '#f0c4ff'], pm: .9, f: 'burst', smoke: '#6a3f86', smoke2: '#c9a0e6', geo: false, bits: ['bubble', 'goo'], scar: 'poison' },
      ground: { p: 'rockburst', pc: ['#9a6a3a', '#f0d8a8'], pm: .6, f: 'dust', low: true, smoke: false, geo: 'rock', bits: ['chip', 'dust1'], scar: 'crater', col: '#b98a52', col2: '#f0dcb4' },
      flying: { p: 'gust', pc: ['#5a9fd8', '#eef9ff'], pm: .8, f: 'burst', smoke: false, geo: false, bits: ['feather', 'streak'], scar: false },
      psychic: { p: 'holyburst', pc: ['#e0409a', '#ffd0f0'], pm: .9, f: 'burst', smoke: false, geo: false, bits: ['star8', 'eye'], scar: false },
      bug: { p: 'hitburst', pc: ['#7fae1a', '#e0f060'], f: 'burst', smoke: false, geo: false, bits: ['leaf2', 'goo'], scar: false },
      rock: { p: 'rockburst', f: 'dust', low: true, smoke: false, geo: 'rock', bits: ['chip', 'speed'], scar: 'crack', col: '#9a8a70', col2: '#e8dcc0' },
      ghost: { p: 'darkburst', f: 'burst', smoke: '#4a3a78', smoke2: '#a58fe0', geo: false, bits: ['wisp1', 'wisp2'], scar: false },
      dragon: { p: 'elecburst', pc: ['#4a52e0', '#c8d4ff'], pm: .95, f: 'burst', smoke: '#4a3f78', smoke2: '#a8a0e0', geo: 'crystal', bits: ['scale', 'spark'], scar: 'scorch' },
      dark: { p: 'darkburst', pc: ['#3a2a66', '#c070ff'], pm: .6, f: 'burst', smoke: '#2c2440', smoke2: '#7a6a9a', geo: false, bits: ['void', 'shadow'], scar: false },
      steel: { p: 'steelburst', f: 'burst', smoke: false, geo: 'metal', bits: ['spark', 'chip'], scar: 'crack' },
    };
    const noGen = (def, k) => !!def && (def.generic === false || !!(def.generic && def.generic[k] === false));
    let BUSY = 0, moveId = 0;   // 正在放的招（编号；0 = 没有）
    // 加快：这一招放完以前走三倍，放完自己回到平常
    function hurry(on) { on = on !== false; if (on && !BUSY) return false; setRate(on ? 3 : 1); kick(); return on; }
    function moveDone(id) { if (BUSY !== id) return; BUSY = 0; ACT = null; setRate(1); if (MD.b > 0) mood(0, { ms: 380 }); }
    // 放招：attack(side, type, tier, support, info)，info = { name, zh, sp }（招式英文名、中文名、出招的物种，可以不给：不给就不显示名字，立绘用场上这只）。
    // 流程：蓄力 phaseCharge → 大招过场 phaseCutin → 扑出去 phaseLunge（大招 ultMove）→ 出招 phaseRelease（命中瞬间 resolve）
    // → 命中 phaseImpact、余韵 phaseAfter（都在后台，不挡流程）。每一段：内置的通用环节 → BattleFX.common（有登记的话）→ 这个属性登记的
    async function attack(side, type, tier, support, info) {
      const oth = other(side), m = M[side], o = M[oth];
      if (!m || !o || !alive) return;
      tier = Math.max(0, Math.min(2, tier | 0));
      const id = BUSY = ++moveId;
      ACT = side; m.spin = 0;   // 上一招的特殊动作被打断时留下的转身
      const R = BFX(), cols = TYPE_COL[type] || TYPE_COL.normal;
      const a = center(side), b = support ? center(side) : center(oth), dir = flatDir(side);
      // ctx：a 出招点（大招特殊动作做完会挪到怪兽当时的位置）、b 命中点（辅助招式两个都是自己的中心）、dir 朝对手的水平方向
      const ctx = { a: support ? a : a.clone().addScaledVector(dir, .3), b, dir, side, other: oth, tier, cols, info: info || null, type, support: !!support };
      moveShakes = 0;
      const t0 = vnow(), mv = stats.move = { type, tier, side, support: !!support, t0: performance.now(), impact: 0 };
      if (support) { await supportMove(ctx, R); mv.impact = vnow() - t0; later(500, () => moveDone(id)); return; }
      const def = R.types[type] && R.types[type].release ? R.types[type] : null;
      // 两边平时都侧过一点身子朝着观众，出招时转过去正对对手
      const st = { turned: true, tok: (m.turnTok = (m.turnTok || 0) + 1), rigAtk: false, lifted: false };
      // 文字和横幅的排版晚几帧再做：和蓄力的第一帧挤在一起，慢的手机上那一帧会超
      later(80, () => { if (BUSY !== id) return; if (tier === 2) prepCut(ctx); else if (tier === 1) banner(ctx); });   // 大招：过场立绘先开始加载；中招：右上角的招式名小横幅（不挡流程）
      cue(side, 'command');
      const charged = phaseCharge(ctx, def, st, R);
      if (tier === 2) { await sleep(CUT_AT); await Promise.all([charged, phaseCutin(ctx, def, R)]); }
      else { await charged; await phaseCutin(ctx, def, R); }
      if (!alive || M[side] !== m) { moveDone(id); return; }   // 蓄力到一半战斗结束了 / 换下场了：不再扑出去
      await phaseLunge(ctx, def, st);
      await phaseRelease(ctx, def);
      mv.impact = vnow() - t0;
      if (!alive) return;   // 放到一半战斗结束了
      phaseImpact(ctx, def, R);
      phaseAfter(ctx, def, R);
      camHome([620, 700, 900][tier], [430, 620, 980][tier]);   // 命中后停一下再回默认机位（hit 会再推一下）
      const mine = () => M[side] === m && m.turnTok === st.tok;
      if (st.lifted) { const y0 = m.off.y; tween(420, k => { if (mine()) m.off.y = y0 * (1 - EZ.io(k)); }).then(() => { if (mine()) { squash(m, .14, 260); puff(m.R.root.position, 8, 1.2); } }); }   // 浮起来的落回地上
      later(380, () => { if (mine()) tween(520, k => { if (mine()) { const a = atkTurn(m); m.turn = a + (homeTurn(m) - a) * EZ.io(k); } }); });
      later([620, 820, 1200][tier], () => { if (BUSY === id && !noGen(def, 'mood')) mood(0, { ms: 420 }); });
      later([900, 1100, 1500][tier], () => moveDone(id));
    }
    // 1. 蓄力：转过去对着对手、蹲下（往后一沉）、场地暗一点、光往身上吸；通用蓄力 chargeFx + BattleFX.common.charge + 这个属性的 charge。
    //    至少蓄 CH_MS[tier]，钩子返回的 Promise 也等（最多 1 秒）
    async function phaseCharge(ctx, def, st, R) {
      const m = M[ctx.side], t = ctx.tier, from = m.turn, to = atkTurn(m), live = () => M[ctx.side] === m && m.turnTok === st.tok;
      m.talk = 1;
      tween(240, k => { if (live()) m.turn = from + (to - from) * EZ.out(k); });
      sfx(ctx.type, 'charge', t, { side: ctx.side });
      if (t) kshot('hero', { side: ctx.side, ms: t === 2 ? 360 : 280, ease: EZ.out }); else kshot('rush', { side: ctx.side, ms: 420, ease: EZ.io });
      if (t === 1) later(CH_MS[1] - 170, () => { if (live()) kshot('rush', { side: ctx.side, ms: 260, ease: EZ.io }); });   // 冲出去以前镜头先退开、把对手放进来
      if (!noGen(def, 'mood')) { const c = MOOD_COL[ctx.type] || MOOD_COL.normal; mood([.22, .48, .78][t], { col: c[0], sky: c[1], ms: [200, 260, 420][t] }); if (t === 2) sfxCue('mood', { type: ctx.type }); }
      // 蹲：身子压低、往后仰一点，蓄到最后绷住发抖；放出去那一下弹起来（spring）
      const dep = [.10, .14, .17][t] * (RM ? .4 : 1);
      m.sqT = -1;
      tween(CH_MS[t] * .86, k => { if (!live() || m.sqT !== -1) return; const e = EZ.out(Math.min(1, k * 1.5)), j = !RM && k > .55 ? Math.sin(k * CH_MS[t] * .09) * .012 * (t + 1) : 0; m.sqy = 1 - dep * e + j; m.sqx = 1 + dep * .6 * e - j; m.lean = -.15 * e * (RM ? .3 : 1); });
      if (t && !noGen(def, 'shock')) {
        const f = feet(ctx.side); stageObj.shock(f, { r: 1.6 + t * .8, amt: .35 + t * .2 });
        if (t === 2) { puff(f, 10, 1.4); later(260, () => { if (live()) { stageObj.shock(f, { r: 3, amt: .5 }); distort(center(ctx.side), { r: .95, amt: .5, life: 1.5, ring: false }); } }); }
      }
      if (!noGen(def, 'charge')) callSafe(() => chargeFx(ctx), 'charge');
      // 会动的模型：attack 动作提前开始，扑到最前面的那一刻正好出招
      if (t < 2 && m.R.mixer && m.R.acts && m.R.acts.attack) {
        st.rigAtk = true;
        later(Math.max(0, CH_MS[t] + LEAD[t] - 500 / ATK_SP[t]), () => { if (live()) playAnim(ctx.side, 'attack', ATK_SP[t]); });
      }
      const parts = [sleep(CH_MS[t])];
      if (R.common && R.common.charge) parts.push(callSafe(() => R.common.charge(kit, ctx), 'common.charge'));
      if (def && def.charge) parts.push(new Promise(res => soon(() => Promise.resolve(callSafe(() => def.charge(kit, ctx), ctx.type + ' charge')).then(res, res), res)));
      await guard(Promise.all(parts), 1000, ctx.type + ' charge');
    }
    // 2. 大招过场（DOM 横幅，到开始退场时 resolve）+ BattleFX.common.cutin（有登记的话，最多等 1.3 秒）
    async function phaseCutin(ctx, def, R) {
      const parts = [];
      if (ctx.tier === 2) { sfx(ctx.type, 'cutin', 2, { side: ctx.side }); showCut(ctx); parts.push(sleep(CUT_IN + CUT_HOLD)); }
      if (R.common && R.common.cutin) parts.push(guard(callSafe(() => R.common.cutin(kit, ctx), 'cutin'), 1300, 'cutin'));
      if (parts.length) await Promise.all(parts);
    }
    // 绷着的身子弹开（蹲 → 拉长 → 平常）
    const spring = m => { m.sqT = -2; const l0 = m.lean; tween(260, k => { if (m.sqT !== -2) return; const e = Math.exp(-k * 3.4) * Math.cos(k * 9) * (1 - k); m.sqy = 1 + .13 * e; m.sqx = 1 - .08 * e; if (m.lean < 0) m.lean = l0 * (1 - k); }); };
    // 3. 扑出去：大招做特殊动作；登记时写了 lunge 的（true、lunge 的参数，或者按大小给的函数 t => …）、没登记的物理系真的冲过去，冲到了再出招；别的往前一窜
    async function phaseLunge(ctx, def, st) {
      const m = M[ctx.side], t = ctx.tier, phys = isPhysical(ctx, def), L0 = def ? def.lunge : phys, L = typeof L0 === 'function' ? L0(t) : L0;
      spring(m);
      if (t === 2) await ultMove(ctx, def, st);
      else if (L) { await lunge(ctx.side, Object.assign({ to: .88, ms: 190, col: ctx.cols[1], stay: 160 }, typeof L === 'object' ? L : null)); ctx.a.copy(center(ctx.side)); }
      else { lunge(ctx.side, { to: phys ? .12 : .16, ms: 130, stay: 120, back: 320, ghosts: false }); await sleep(st.rigAtk ? LEAD[t] - 30 : 110); }
      m.talk = 0;
    }
    // 4. 出招：镜头跟着招式甩过去；types[type].release(kit, ctx)（没登记用老特效）在命中瞬间 resolve。出错就退回保底特效
    async function phaseRelease(ctx, def) {
      const t = ctx.tier;
      if (t === 2) kshot('wide', { ms: 300, ease: EZ.expo }); else kshot('impact', { side: ctx.other, ms: t ? 620 : 460, ease: EZ.io });
      if (t) chroma(.25 + t * .2, 200);
      sfx(ctx.type, 'launch', t, { side: ctx.side, ms: [300, 520, 900][t] });
      let p;
      try { p = def ? def.release(kit, ctx) : (FX[ctx.type] || FX.default)(kit, ctx); } catch (e) { warn(ctx.type + ' release 出错', e); p = FX.default(kit, ctx); }
      p = Promise.resolve(p).catch(e => { warn(ctx.type + ' release 出错', e); return FX.default(kit, ctx); });
      await guard(p, CAP[t] + 1200, ctx.type + ' release');
    }
    // 5. 命中（不挡流程）：通用命中 impactFx + BattleFX.common.impact + 这个属性的 impact
    function phaseImpact(ctx, def, R) {
      sfx(ctx.type, 'impact', ctx.tier, { side: ctx.side });
      callSafe(() => impactFx(ctx, def), 'impact');
      if (R.common && R.common.impact) bg(() => R.common.impact(kit, ctx), 'common.impact');
      if (def && def.impact) soon(() => bg(() => def.impact(kit, ctx), ctx.type + ' impact'));   // 晚一帧：正好在打击停顿里，看不出来，慢的手机上不挤在一帧
    }
    // 6. 余韵（后台淡出）：通用 afterFx + BattleFX.common.after + 这个属性的 after（地面贴花、余烬、冰雾、烟……）
    function phaseAfter(ctx, def, R) {
      if (!noGen(def, 'after')) soon(() => callSafe(() => afterFx(ctx), 'after'));
      if (R.common && R.common.after) soon(() => bg(() => R.common.after(kit, ctx), 'common.after'));
      if (def && def.after) soon(() => bg(() => def.after(kit, ctx), ctx.type + ' after'));
    }

    // 通用蓄力：周身属性光 + 脚下光圈（大招带符文、转得快）+ 一圈光点螺旋着吸进怪兽；中招、大招脚下再推出一圈冲击波；
    // 大招再加从光圈往上冒的光点、点光源（高画质）。大招的光一直亮到特殊动作做完
    function chargeFx(ctx) {
      const { side, tier: t, cols } = ctx, h = monH(side), m = M[side];
      const life = [.5, .8, 2][t], pale = paleK(cols[0]), acc = AURA_ACC[ctx.type];   // 大招的周身光一直亮到特殊动作做完
      // 大招的上色淡一点（.25）：主角特写离得近，身上泛一层属性色就够了，再多就看不出它本来的颜色
      // 点缀色是饱和色、又带 cover，不会把怪兽冲白：强度只打 .75 折（不是浅色的 .45）
      // 新工具箱在的话：四周的光丝往里吸、脚下本属性的法阵，大招再罩一层往上窜的光；上色照旧由 aura 管（淡淡一层）
      const K3 = !!kit.charge;
      if (K3) kit.charge(side, { type: ctx.type, col: acc ? acc[0] : cols[0], col2: acc ? acc[1] : cols[1], tier: t, life: [.34, .52, 1.9][t], orb: 0 });
      aura(side, Object.assign({ col: acc ? acc[0] : cols[0], col2: acc ? acc[1] : cols[1], life, strength: [.5, .65, .72][t] * (acc ? .75 : pale), tint: pale === 1 && (t === 2 ? .25 : .4), size: t ? 1 : .86 }, acc ? { cover: .7 } : null));
      if (!K3) soon(() => { if (alive && M[side] === m) groundCircle(side, { col: cols[0], col2: cols[1], r: [.8, 1, 1.25][t], life: t === 2 ? 2.2 : life + .1, runes: t === 2, spin: t === 2 ? 1.3 : .8 }); });
      if (t) soon(() => { if (alive && M[side] === m) shockwave(feet(side).setY(.12), { col: cols[0], col2: cols[1], r0: .3, r1: t === 2 ? 1.9 : 1.3, life: .4, thick: .1 }); });
      // 吸进来的光点分几波（每波从外圈出发、到蓄力结束前收进中心）
      const waves = K3 ? t : [1, 2, 4][t], per = K3 ? 7 : [10, 11, 10][t], T = CH_MS[t] / 1000;
      const wave = w => {
        if (!alive || M[side] !== m) return;
        const c = center(side), left = T * (1 - w / waves);
        emit(per, i => {
          const an = rnd(0, 6.28), r = rnd(.75, 1.2) * (1 + t * .2), lf = Math.max(.14, left * rnd(.75, 1)), y = rnd(-.35, .55) * h;
          const p = c.clone().add(V(Math.cos(an) * r, y, Math.sin(an) * r));
          const v = c.clone().sub(p).multiplyScalar(1 / lf);
          v.x -= Math.sin(an) * r * 1.1; v.z += Math.cos(an) * r * 1.1;   // 横着绕一点：螺旋
          return { pos: p, vel: v, col: Math.random() < .55 ? cols[0] : cols[1], size: rnd(.14, .26) * (1 + t * .15), life: lf, grow: .3, fade: .5, tex: t === 2 && i % 3 === 0 ? 'star' : 'glow', spin: 4 };
        });
      };
      for (let w = 0; w < waves; w++) { if (w) later(CH_MS[t] / waves * w, () => wave(w)); else wave(0); }
      if (t === 2) {
        const f = feet(side);
        for (let i = 0; i < 4; i++) later(i * 180, () => { if (M[side] === m) rise(feet(side), cols, 14, 1.05, 2.6, .22, .7); });
        rise(f, ['#ffffff', cols[1]], 10, .5, 1.6, .18, .9);
        // 点光源放在怪兽身后上方当轮廓光（背对主角特写的镜头）：放在身体里会从正面把它照成一片浅黄 / 奶白，主角特写反而看不清
        const cp = CINE ? shotHero(side)().pos : cam.position, away = center(side).sub(cp).setY(0);
        if (away.lengthSq() < 1e-6) away.copy(ctx.dir).negate(); away.normalize();
        light(center(side).addScaledVector(away, h * .9).add(V(0, h * .5, 0)), { col: cols[0], intensity: 2.5, dist: 3, life: 1.8 });
      }
    }
    // 大招特殊动作（FX_SPEC §4.1）：物理系跳起转身砸地 / 后缩再冲刺带残影，特殊系浮起转身发光；会动的模型同时播 attack 动作
    // （扑到最前面 = 出招那一刻），程序模型和纸片靠位移、转身、压扁拉长。做完把 ctx.a（出招点）挪到怪兽现在的位置
    async function ultMove(ctx, def, st) {
      const side = ctx.side, m = M[side], cols = ctx.cols, h = monH(side), dir = ctx.dir, tok = st.tok, sg = side === 'me' ? 1 : -1;
      const live = () => alive && M[side] === m && m.turnTok === tok;
      const style = (def && def.ult) || ULT_STYLE[ctx.type] || 'float';
      const sq = (x, y) => { if (live()) { m.sqT = -3; m.sqx = x; m.sqy = y; } };   // 压扁 / 拉长
      const atk = ms => { if (m.R.mixer && live()) playAnim(side, 'attack', Math.min(2.2, Math.max(.7, 500 / ms))); };   // attack 动作扑到最前面落在 ms 毫秒后
      if (RM) {   // 减少动态效果：不跳不转，原地亮一下
        atk(300);
        glow(center(side), { col: cols[1], size: h * 1.4, life: .45, follow: () => (live() ? center(side) : null) });
        await sleep(300);
      } else if (style === 'leap') {
        kshot('rush', { side, ms: 220, ease: EZ.out });
        atk(470);
        await tween(100, k => sq(1 + .16 * EZ.out(k), 1 - .24 * EZ.out(k)));   // 蹲下
        let air = true, n = 0;
        const f0 = feet(side); puff(f0, 12, 2.1); bits(f0, 5, 2.6); stageObj.shock(f0, { r: 2, amt: .6 });
        const top = .75 + h * .5, tr = trail(() => (live() && air ? center(side) : null), { col: cols[1], col2: cols[0], width: h * .5, life: .2, max: 1 });
        await tween(230, k => { if (!live()) return; const e = EZ.out(k); m.off.copy(dir).multiplyScalar(.45 * e); m.off.y = top * e; m.spin = Math.PI * 2 * EZ.io(k) * sg; sq(1 - .12 * (1 - k), 1 + .2 * (1 - k)); if (n++ % 2 === 0) ghost(m, cols[1], .2); });   // 跳起来转一圈
        kshot('wide', { ms: 160, ease: EZ.out });
        await sleep(50);   // 在最高点停一拍
        await tween(105, k => { if (!live()) return; m.off.y = top * (1 - k * k * k); sq(1 - .1 * k, 1 + .18 * k); m.lean = .3 * k; });   // 砸下来
        air = false; tr.stop(); m.spin = 0; m.lean = 0;
        if (live()) {
          m.off.y = 0; const f = feet(side);
          sfxCue('land', { side, tier: 2, surface: stageObj.name });
          shockwave(f, { col: cols[0], col2: cols[1], r1: 2.1, life: .45, thick: .18 }); ring0(f, 2.4); distort(f, { r: 2, amt: .8, life: .45 }); radial(f, .5, 240);
          puff(f, 18, 2.6, null, 1.2); bits(f, 9, 3.6); stageObj.shock(f, { r: 4, amt: 1 }); stageObj.scar(f, { kind: 'crater', r: .95 * h, life: 9 });
          shake(.26); freeze(45); light(f, { col: cols[0], intensity: 8, dist: 5, life: .35 });
        }
        await tween(90, k => sq(1 + .2 * (1 - k), 1 - .26 * (1 - k)));   // 落地压扁再弹回
        const o0 = m.off.clone();
        tween(260, k => { if (live()) m.off.set(o0.x * (1 - EZ.io(k)), m.off.y, o0.z * (1 - EZ.io(k))); });
      } else if (style === 'dash') {
        kshot('rush', { side, ms: 200, ease: EZ.out });
        atk(300);
        await tween(150, k => { if (!live()) return; m.off.copy(dir).multiplyScalar(-.42 * EZ.out(k)); sq(1 + .12 * k, 1 - .14 * k); m.lean = -.22 * EZ.out(k); });   // 往后一缩
        const tr = trail(() => (live() ? center(side) : null), { col: cols[1], col2: cols[0], width: h * .75, life: .24, max: .75 }), f0 = feet(side), D = gapOf(side) * .62;
        sfxCue('dash', { side, tier: 2, surface: stageObj.name });
        radial(center(ctx.other), .8, 320); chroma(.6, 260); stageObj.wind(dir.x, dir.z, 1, 500); stageObj.shock(f0, { r: 2.6, amt: .8, dir: { x: dir.x, z: dir.z } });
        puff(f0, 14, 3, dir.clone().negate(), 1.2); m.lean = .4;
        await tween(150, k => { if (!live()) return; m.off.copy(dir).multiplyScalar(-.42 + (.42 + D) * EZ.out(k)); sq(.9, 1.06); ghost(m, cols[1], .26); });   // 冲出去
        if (live()) { const c = center(side); emit(20, () => ({ pos: c.clone().add(sph(h * .4)), vel: dir.clone().multiplyScalar(-rnd(3, 6)).add(sph(.4)), col: Math.random() < .5 ? '#ffffff' : cols[1], size: rnd(.12, .22), life: rnd(.2, .32), drag: 2, tex: 'star', spin: rnd(-3, 3) })); }
        await tween(150, k => { if (!live()) return; m.off.copy(dir).multiplyScalar(D * (1 - EZ.io(k))); m.lean = .4 * (1 - k); sq(1, 1); });   // 收回来
        tr.stop();
      } else {
        atk(470);
        const f = feet(side), L = .42 + h * .16;
        shockwave(f, { col: cols[0], col2: cols[1], r1: 1.9, life: .5 }); stageObj.shock(f, { r: 2.8, amt: .7 }); puff(f, 10, 1.6); bits(f, 5, 2.4);
        glow(center(side), { col: cols[1], size: h * 1.6, life: .8, opacity: .45, follow: () => (live() ? center(side) : null) });
        kshot('hero', { side, ms: 240, ease: EZ.out });
        distort(center(side), { r: h * .9, amt: .7, life: .7, ring: false });
        await tween(430, k => { if (!live()) return; m.off.y = L * EZ.back(Math.min(1, k / .7)); m.spin = Math.PI * 2 * EZ.io(k) * sg; sq(1 - .05 * Math.sin(k * Math.PI), 1 + .08 * Math.sin(k * Math.PI)); });
        m.spin = 0;
        if (live()) { st.lifted = true; const c = center(side); distort(c, { r: 1.5, amt: .6, life: .36 }); bloom(1.8, 360); emit(24, () => ({ pos: c.clone(), vel: sph(rnd(1.8, 3.6)), col: Math.random() < .5 ? '#ffffff' : cols[1], size: rnd(.12, .24), life: rnd(.3, .45), drag: 2.5, tex: 'star', spin: rnd(-4, 4) })); }
      }
      if (live()) { m.spin = 0; m.lean = 0; sq(1, 1); }
      ctx.a.copy(center(side)).addScaledVector(dir, .3);
    }
    // 通用命中：定住一拍、动画式命中星、冲击波（中招、大招脚下一圈，大招再加一圈面向镜头的）、往外迸的星光、光、属性色闪一下（中招淡、大招强；限频）、
    // 空气里的一圈扭曲、草往外倒；大招再放慢 + 径向模糊 + 色差 + 发光加强 + 大震。每一项都能用登记时的 generic 关掉
    function impactFx(ctx, def) {
      const { b, tier: t, cols, other: oth } = ctx, no = k => noGen(def, k), f = feet(oth);
      freeze([45, 70, 100][t]);
      // 命中的那一拍：场地再暗一下，光才跳得出来（亮的草地、沙滩上白光会糊成一片）；命中星外面是属性色、只有芯子发白，大小按镜头有多近封顶
      if (t && !no('mood')) { const b0 = MD.b; mood(Math.min(1, b0 + .3), { ms: 120 }); later(260, () => { if (BUSY && MD.b > b0) mood(b0, { ms: 340 }); }); }
      // 大招打中以后镜头会推近（下面的 kshot('impact')）：大小按推近以后的镜头封顶（以前按推近之前那个远镜头算，推近以后爆炸比画面还大、把挨打的那只整个糊住）
      const ip = t === 2 && CINE && M[oth] ? SHOTS.impact(oth, ULT)(0, IMP) : cur, cap = ip.pos.distanceTo(b) / focal(ip.fov) * Math.min(freeH(), freeW()) * [.34, .42, .52][t];
      const X = HITS[ctx.type] || HITS.normal, hc = AURA_ACC[ctx.type] || cols, hh = monH(oth), q = Math.min(1.15, .55 + hh * .4), pb = -Math.max(1, q * 1.2);   // pb：大招的几大团放在挨打的那只身后（轮廓挡在前面）
      if (!no('star')) {
        if (!kit.flip) impactStar(b, { col: '#fffbe6', col2: cols[0], size: Math.min([.85, 1.15, 1.5][t], cap), life: [.2, .24, .26][t], spikes: [8, 10, 12][t] });
        else {
          // 每种属性炸开的样子不一样（HITS）：翻页动画 + 放射线 + 几片这种属性的碎片；大招是整套的爆炸
          const at0 = X.low ? oth : b;
          // 主图：手画的那一张，一下子弹开、烧到一小半退到怪兽身后（挨打的那只很快就看得见）；镜头贴得近（对手打我、竖屏）时按画面封顶，不糊满屏；大招的从一开始就在它身后（pb），封顶按推近以后的镜头算
          if (X.p) kit.paint(X.p, X.p === 'splash' && t ? oth : b, { size: Math.min(q * [1.5, 2.3, 3.1][t], cap * [1.5, 1.5, 1.1][t]), from: .3, life: [.34, .46, .62][t], fadeOut: .62, rot: X.p === 'splash' || X.p === 'poison' ? 0 : rnd(-.5, .5), center: X.p !== 'splash' || !t, reveal: t < 2, col: X.pc && X.pc[0], col2: X.pc && X.pc[1], mix: X.pm, hot: (X.pc ? .45 : 1) * [1, .8, .4][t], push: t < 2 ? q * .5 : pb });
          if (t === 2) kit.boom(b, { col: hc[0], col2: hc[1], r: Math.min(q * .8, cap * .34), tier: 1, star: Math.min(X.star || 1.2, .85), flip: X.low ? 'burst' : X.f, smoke: X.smoke, smoke2: X.smoke2, geo: X.geo, scar: X.scar, back: true });
          else { kit.sprite('hit' + (1 + (Math.random() * 3 | 0)), b, { size: q * [.95, 1.25][t], grow: 1.5, life: [.16, .18][t], rot: rnd(0, 6), col: hc[0], col2: hc[1], push: .9, layer: 'top' }); kit.burstLines(b, { col: hc[0], r: q * [1, 1.5][t], n: [12, 18][t], life: [.24, .32][t] }); }
          if (X.f !== 'burst' && (t === 1 || X.low)) kit.flip(X.f, at0, { size: q * [1.2, 1.7, 2.8][t], life: [.42, .6, .9][t], col: X.col || hc[0], col2: X.col2 || hc[1], push: t < 2 ? .6 : pb, reveal: t < 2 && !X.low, opacity: [.85, 1, 1][t] });
          if (X.bits) kit.sprites(X.bits, [6, 12, 22][t], () => ({ at: b, vel: sph(rnd(1.6, 3.6) * (1 + t * .25)), grav: -3.2, drag: 1.3, size: rnd(.14, .3), spin: rnd(-7, 7), life: rnd(.5, 1), col: X.col || hc[0], col2: X.col2 || hc[1] }));
          if (X.geo && t < 2) kit.debris(b, [3, 8][t], { geo: X.geo, speed: 2 + t * .6, up: 2.4 + t, size: .09 + t * .03, life: 1 });
        }
      }
      if (!no('wave')) {
        if (t) shockwave(f, { col: cols[0], col2: cols[1], r1: t === 2 ? 2.8 : 1.7, life: t === 2 ? .6 : .44, thick: .16 });
        if (t === 2 && !kit.flip) shockwave(b, { col: cols[1], col2: cols[0], flat: false, r1: 1.9, life: .34, thick: .08 });
      }
      if (!no('sparks')) emit(kit.flip ? [6, 10, 14][t] : [12, 24, 40][t], () => ({ pos: b.clone(), vel: sph(rnd(2.5, 5) * (1 + t * .3)), col: Math.random() < .5 ? '#ffffff' : cols[1], size: rnd(.12, .22) * (1 + t * .2), life: rnd(.2, .35), drag: 3, tex: 'star', spin: rnd(-4, 4), grow: .2 }));
      if (!no('light')) light(b, { col: cols[0], intensity: [5, 8, 4][t], dist: 4 + t, life: [.28, .38, .6][t] });   // 大招的灯就在挨打的那只身体里：太亮会把它自己照成一片白（以前 13，另外 boom 还有一盏）
      if (!no('distort')) distort(b, { r: [1, 1.6, 2.8][t], amt: [.45, .75, 1][t], life: [.3, .4, .6][t] });
      if (!no('shock')) { stageObj.shock(f, { r: [1.8, 3, 5][t], amt: [.45, .75, 1][t] }); puff(f, [5, 9, 14][t], 1.4 + t * .6); if (t) bits(f, 3 + t * 4, 2.4 + t); }
      if (!no('flash') && t) flash(cols[0], { strength: t === 2 ? .2 : .14, ms: t === 2 ? 220 : 170 });
      if (t) { radial(b, t === 2 ? .6 : .4, t === 2 ? 360 : 240); chroma(t === 2 ? .7 : .4, t === 2 ? 340 : 200); bloom(t === 2 ? 1.3 : 1.1, t === 2 ? 400 : 260); }
      // 大招：先在原来的镜头里炸开（最亮的那一下不放大），过一小会儿再慢慢推近挨打的那只、放慢——推近的时候光已经退到它身后、散开了。
      // 以前命中那一刻就 150 毫秒猛推上去、190 毫秒开始放慢：出招留下的光柱、爆炸全被放大，又被放慢拖长，约半秒整个画面一片白，看不见挨打的是谁。
      // camTimer：受击（hit）已经约好了过一会儿转回来，推近不能把它冲掉
      if (t === 2) { const mid = BUSY; later(140, () => { if (!mid || BUSY !== mid) return; const ct = camTimer; kshot('impact', { side: oth, ms: 320, ease: EZ.out, ult: true }); camTimer = ct; }); if (!no('slowmo')) later(300, () => slowmo(.45, 300)); }   // 先炸开、再放慢：最亮的那一下不拖长
      shake([.10, .2, .36][t]);
    }
    // 通用余韵：中招、大招在挨打的一方周围留一些慢慢往上飘的星光；大招脚下再留一块淡淡的属性色光斑
    function afterFx(ctx) {
      const { b, tier: t, cols, other } = ctx;
      if (!t) return;
      emit(t === 2 ? 26 : 12, () => ({ pos: b.clone().add(sph(rnd(.2, .7))), vel: V(rnd(-.25, .25), rnd(.25, .7), rnd(-.25, .25)), col: Math.random() < .5 ? cols[1] : '#ffffff', size: rnd(.1, .18), life: rnd(.9, 1.5), drag: .6, tex: Math.random() < .4 ? 'star' : 'glow', spin: rnd(-2, 2), fade: .3, grow: .6 }));
      if (t === 2) decal(feet(other), { kind: 'glow', col: cols[0], r: 1.15, life: 1.6, opacity: .7 });
    }


    // 大招：斜切的属性色横幅从出招一方冲进来（速度线、网点、出招怪兽的立绘、招式英文名大字 + 中文小字），进 .22 s、停 .6 s、出 .2 s；
    // 中招：右上角一条小横幅（约 .9 s，不挡战场）。都按战斗里的钟（vnow）每帧驱动（不用 CSS 动画：假时钟截图对得上，切到后台回来也不乱）；
    // 减少动态效果 / 关了运镜时只淡入淡出。样式在 style.css 的「3D 战斗：大招过场」一节
    const CUT_IN = 220, CUT_HOLD = 600, CUT_OUT = 200, BAN_IN = 160, BAN_HOLD = 580, BAN_OUT = 160;
    const CUT = { el: null, run: null, sp: '', ban: null, banRun: null, zs: [], tile: 0, ro: null };
    const setText = (el, s) => { if (el.textContent !== s) el.textContent = s; };   // 字没变就不碰（碰了要重新排版）
    function cutDom() {
      if (CUT.el) return CUT.el;
      const el = document.createElement('div');
      // 建好以后一直留在战场里、排好版，平时只是 visibility: hidden（不画）。以前用 display: none ⇄ 显示：每次冲进来的那一帧都要把整棵子树
      // 重新算样式、重新排版（手机速度 40–50 毫秒；第一次还要找字体，更久）
      el.className = 'b3d-cut'; el.style.visibility = 'hidden'; el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="bc-dim"></div><div class="bc-band"><i class="bc-acc"></i><i class="bc-acc b"></i><div class="bc-bg"><i class="bc-lines"><i class="bc-run"></i></i><i class="bc-dots"></i></div>' +
        '<div class="bc-mon"><img alt="" decoding="async"></div><div class="bc-name"><b></b><small></small></div></div>';
      const q = s => el.querySelector(s);
      Object.assign(CUT, { el, dim: q('.bc-dim'), band: q('.bc-band'), lines: q('.bc-lines'), sl: q('.bc-run'), monEl: q('.bc-mon'), img: q('.bc-mon img'), name: q('.bc-name'), nb: q('.bc-name b'), ns: q('.bc-name small') });
      // 速度线单独一层（.bc-lines 里面再套一个，比横幅往左多伸出一张图的宽度，见 cutTile）：滚动只改 transform，由合成器平移。
      // 以前每帧改 background-position，整条横幅（渐变、网点、光晕）每帧都要重画
      const ls = CUT.sl.style;
      ls.position = 'absolute'; ls.top = ls.bottom = ls.left = '0'; ls.width = '100%'; ls.backgroundRepeat = 'repeat'; ls.backgroundSize = 'auto 100%'; ls.willChange = 'transform';
      CUT.dim.style.willChange = 'opacity';
      speedTex(u => { if (u) ls.backgroundImage = 'url(' + u + ')'; });
      if (window.ResizeObserver) { CUT.ro = new ResizeObserver(es => { cutTile(es[0].contentRect.height); }); CUT.ro.observe(CUT.lines); }
      return el;
    }
    // 速度线那张图是 512×128，按横幅的高铺开，一张的宽 = 高 × 4；滚动的那一层往左多伸出一张的宽度，往右滚的时候左边不会露出空白
    function cutTile(h) {
      const w = h * 4;
      if (!(w > 0) || Math.abs(w - CUT.tile) < .01) return;
      CUT.tile = w;
      CUT.sl.style.left = (-w).toFixed(2) + 'px'; CUT.sl.style.width = 'calc(100% + ' + w.toFixed(2) + 'px)';
    }
    // 放大招一开始（过场冲进来之前 0.4 秒）就把过场准备好——这时候它还藏着：朝向、颜色、招式名先填上（排版在这一帧做，
    // 不挤在冲进来的那一帧）；立绘：发布的 2D 图标（assets/mon2d/<id>.webp）；稀有色的、?art=proc 的、图标读不到的用 Mon3D.snapshot（稀有色图标 / 3D 截图）
    function prepCut(ctx) {
      const el = cutDom(), info = ctx.info, nm = (info && info.name) || '', zh = (nm && info.zh) || '', cls = 'b3d-cut ' + ctx.side + (CINE ? '' : ' rm');
      if (el.parentNode !== host) host.appendChild(el);
      if (el.className !== cls) el.className = cls;
      el.style.setProperty('--c1', ctx.cols[0]); el.style.setProperty('--c2', ctx.cols[1]);
      setText(CUT.nb, nm); setText(CUT.ns, zh);
      CUT.name.style.display = nm ? '' : 'none'; CUT.ns.style.display = zh ? '' : 'none';
      const sp = (ctx.info && ctx.info.sp) || M[ctx.side].sp, img = CUT.img;
      if (!sp || CUT.sp === sp.id) return;
      CUT.sp = sp.id;
      const snap = () => { try { return Mon3D.snapshot(sp, 256) || ''; } catch (e) { return ''; } };
      const shiny = !!(Mon3D.variant ? Mon3D.variant(sp) : sp.shiny || /_shiny$/.test(String(sp.id || '')));   // 稀有色、幻彩都要用转好色的图
      img.style.visibility = 'hidden';
      img.onload = () => { img.style.visibility = ''; };
      img.onerror = () => { img.onerror = null; const u = snap(); if (u && u !== img.src) img.src = u; };
      img.src = (shiny || Mon3D.mode === 'proc' ? snap() : '') || assetUrl('assets/mon2d/' + (Mon3D.baseId ? Mon3D.baseId(sp) : String(sp.id || '').replace(/_shiny$/, '')) + '.webp');
    }
    function showCut(ctx) {
      const el = cutDom();
      prepCut(ctx);
      if (!CUT.tile) cutTile(CUT.lines.clientHeight);   // 还没量过横幅多高（没有 ResizeObserver 的老浏览器）：现在量
      CUT.sl.style.transform = 'translateX(0px)';
      el.style.visibility = '';
      CUT.run = { t0: vnow(), s: ctx.side === 'me' ? 1 : -1, fade: !CINE };
      stepCut();
    }
    function stepCut() {
      const r = CUT.run;
      if (!r) return;
      const t = vnow() - r.t0, s = r.s;
      if (t >= CUT_IN + CUT_HOLD + CUT_OUT) { CUT.el.style.visibility = 'hidden'; CUT.run = null; return; }
      // bx 横幅沿自己的方向滑（% 横幅宽）、mx 立绘再错开一点（视差）、nx / ns / nop 招式名的位置、大小、透明度、dim 压暗、op 整体透明度（只淡入淡出时用）
      let bx = 0, mx = 0, nx = 0, ns = 1, nop = 1, dim = 1, op = 1;
      if (t < CUT_IN) {
        const k = t / CUT_IN, e = EZ.out(k);
        bx = -100 * (1 - e); mx = -45 * (1 - EZ.out(Math.max(0, (t - 50) / (CUT_IN - 50)))); nx = 30 * (1 - e); ns = 1.25 - .13 * e;
        nop = Math.max(0, (t - 70) / (CUT_IN - 70)); dim = e; op = k;
      } else if (t < CUT_IN + CUT_HOLD) {
        const k = (t - CUT_IN) / CUT_HOLD;
        mx = 5 * k; nx = -4 * k; ns = 1 + .12 * Math.max(0, 1 - k / .2);
      } else {
        const k = (t - CUT_IN - CUT_HOLD) / CUT_OUT, e = k * k;
        bx = 100 * e; mx = 5 + 30 * e; nx = -4 - 20 * e; nop = 1 - k; dim = 1 - k; op = 1 - k;
      }
      if (r.fade) { bx = mx = nx = 0; ns = 1; nop = 1; dim *= .7; } else op = 1;
      CUT.el.style.opacity = op.toFixed(3);
      CUT.dim.style.opacity = dim.toFixed(3);
      CUT.band.style.transform = 'translateY(-50%) rotate(' + (-7 * s) + 'deg) translateX(' + (bx * s).toFixed(2) + '%)';
      CUT.monEl.style.transform = 'translateX(' + (mx * s).toFixed(2) + '%)';
      CUT.name.style.transform = 'translate(' + (nx * s).toFixed(2) + '%, -50%) scale(' + ns.toFixed(3) + ')';
      CUT.name.style.opacity = nop.toFixed(3);
      if (!r.fade && CUT.tile) CUT.sl.style.transform = 'translateX(' + (t * 1.6 % CUT.tile).toFixed(1) + 'px)';
    }
    // 中招：右上角的招式名小横幅（英文名 + 中文名），从右边滑进来、扫一道高光、淡出；不挡流程
    function banDom() {
      if (!CUT.ban) {
        const el = document.createElement('div');
        // 和大招过场一样：建好以后留在战场里，平时 visibility: hidden
        el.className = 'b3d-ban'; el.style.visibility = 'hidden'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i class="bn-sheen"></i><b></b><small></small>';
        CUT.ban = el;
      }
      return CUT.ban;
    }
    function banner(ctx) {
      const info = ctx.info;
      if (!info || !info.name) return;
      const el = banDom();
      if (el.parentNode !== host) host.appendChild(el);
      el.style.setProperty('--c1', ctx.cols[0]); el.style.setProperty('--c2', ctx.cols[1]);
      setText(el.querySelector('b'), info.name);
      const zh = el.querySelector('small'); setText(zh, info.zh || ''); zh.style.display = info.zh ? '' : 'none';
      el.style.visibility = '';
      CUT.banRun = { t0: vnow(), fade: !CINE };
      stepBan();
    }
    function stepBan() {
      const r = CUT.banRun, el = CUT.ban;
      if (!r) return;
      const t = vnow() - r.t0;
      if (t >= BAN_IN + BAN_HOLD + BAN_OUT) { el.style.visibility = 'hidden'; CUT.banRun = null; return; }
      let x = 0, op = 1;
      if (t < BAN_IN) { const k = t / BAN_IN; x = r.fade ? 0 : 115 * (1 - EZ.out(k)); op = r.fade ? k : Math.min(1, k * 2); }
      else if (t > BAN_IN + BAN_HOLD) { const k = (t - BAN_IN - BAN_HOLD) / BAN_OUT; x = r.fade ? 0 : -8 * k; op = 1 - k; }
      el.style.transform = 'translateX(' + x.toFixed(1) + '%) skewX(-12deg)';
      el.style.opacity = op.toFixed(3);
      el.firstChild.style.backgroundPosition = (r.fade ? 100 : 130 - 260 * Math.min(1, t / (BAN_IN + 320))).toFixed(1) + '% 0';
    }
    // 睡着：头上飘起几个「Z」（DOM，CSS 动画；减少动态效果时只淡入淡出）
    function zzz(side) {
      if (!host) return;
      const [x, y] = screenPos(side);
      for (let i = 0; i < 3; i++) {
        const z = document.createElement('span');
        z.className = 'b3d-z'; z.textContent = 'Z'; z.setAttribute('aria-hidden', 'true');
        z.style.left = (x + 12 + i * 10) + 'px'; z.style.top = (y - 34 - i * 12) + 'px'; z.style.fontSize = (16 + i * 6) + 'px'; z.style.animationDelay = (i * 220) + 'ms';
        host.appendChild(z); CUT.zs.push(z);
        setTimeout(() => { z.remove(); const j = CUT.zs.indexOf(z); if (j >= 0) CUT.zs.splice(j, 1); }, 1700 + i * 220);
      }
    }
    async function supportMove(ctx, R) {
      const m = M[ctx.side], c = MOOD_COL[ctx.type] || MOOD_COL.normal, live = () => M[ctx.side] === m;
      m.talk = 1;
      cue(ctx.side, 'command');
      kshot('hero', { side: ctx.side, ms: 420, ease: EZ.out });
      mood(.26, { col: c[0], sky: c[1], ms: 260, hold: 900 });
      sfx(ctx.type, 'support', 0, { side: ctx.side });
      const fn = R.support[ctx.type] || supportDefault;
      m.sqT = -1;
      const hop = tween(160, k => { if (!live()) return; m.sqy = 1 - .12 * EZ.out(k); m.sqx = 1 + .07 * EZ.out(k); })
        .then(() => tween(440, k => { if (!live()) return; const s = Math.sin(k * Math.PI); m.off.y = s * .26; m.sqy = 1 + .08 * s; m.sqx = 1 - .05 * s; }))
        .then(() => { if (!live()) return; const f = feet(ctx.side); m.off.y = 0; squash(m, .16, 280); puff(f, 7, 1.1); stageObj.shock(f, { r: 1.6, amt: .4 }); });
      await Promise.all([hop, guard(callSafe(() => fn(kit, ctx), ctx.type + ' support'), CAP_SUPPORT + 600, ctx.type + ' support')]);
      m.talk = 0;
      camHome(700, 260);
    }
    // 受击：hit(side, { crit, ko, tier })。ko = 这一下打倒了（界面知道的话告诉我：放慢、绕着它转半圈）；tier 不给就看刚放的那一招
    function hit(side, opt) {
      const m = M[side]; if (!m) return;
      opt = opt || {};
      const mv = stats.move, t = opt.tier != null ? clamp(opt.tier | 0, 0, 2) : mv && !mv.support && mv.side !== side && performance.now() - mv.t0 < 9000 ? mv.tier : 0, crit = !!opt.crit, ko = !!opt.ko, stop = ko ? 130 : crit ? 110 : [50, 70, 90][t];
      m.flash = 1.6;
      freeze(stop);
      // 打击停顿：命中那一下先定住（暴击更久），再放慢一点播受击动作——「挨打」看得清楚
      if (m.R.mixer) { m.R.mixer.timeScale = 0; later(stop, () => { if (m.R.mixer) m.R.mixer.timeScale = 1; if (M[side] === m && !m.down && Mon3D.play) Mon3D.play(m.R, 'hit', .75); }); }
      else if (Mon3D.play) Mon3D.play(m.R, 'hit');
      const w = [.34, .55, .85][t] * (crit || ko ? 1.3 : 1) * (RM ? .4 : 1);
      knock(side, { dist: w, up: t === 2 || ko ? .34 + (ko ? .2 : 0) : crit ? .2 : 0, stay: ko ? 0 : 280, ko });
      const p = center(side);
      if (crit) {
        // 暴击：金色的放射线从身后炸开 + 一颗星（都不比怪兽大太多：镜头这时候贴得很近，再大就把它整个糊住、圈也出画）
        const q = monH(side);
        if (kit.burstLines) { kit.burstLines(p, { col: '#ffb52e', r: q * 1.2, n: 24, width: .05, life: .26, push: -.4 }); kit.sprite('star8', p, { size: q * .8, life: .18, grow: 1.5, col: '#ffb52e', col2: '#ffe9a0', push: .5, opacity: .8 }); }
        else { impactStar(p, { col: '#fff6c8', col2: '#ffc53d', size: 1, life: .3, spikes: 12 }); shockwave(p, { col: '#ffe082', col2: '#ffffff', flat: false, r1: q * .8, life: .3, thick: .08 }); }
        emit(16, () => ({ pos: p.clone(), vel: sph(rnd(2.5, 5)), col: Math.random() < .5 ? '#fff6c8' : '#ffc53d', size: rnd(.14, .26), life: rnd(.3, .5), drag: 2.6, tex: 'star', spin: rnd(-5, 5) }));
        // 暴击很常见（答得好就暴击）：全屏闪淡一点（.25），震动也算进这一招的大震次数里（不再 force）
        shake(.3); distort(p, { r: 1.8, amt: .8, life: .4 }); chroma(.7, 260); flash('#fff8e1', { strength: .25, ms: 260 }); sfx(mv ? mv.type : 'normal', 'crit', mv ? mv.tier : 0, { side, tier: t });
      }
      if (ko) sfxCue('ko', { side });
      if (ko && CINE) { slowmo(.2, 900); radial(p, .7, 420); kshot('orbit', { side, ms: 260, ease: EZ.out, from: 112, turn: -66, T: 2600 }); camHome(900, 2500); return; }
      // 命中：镜头往挨打的一方推近。大招这时候镜头已经推近过了（impactFx 的 kshot('impact')），这里只轻轻顶一下，不再叠一大截（叠上以后挨打的那只占满画面，光把它整个盖住）
      camPunch(() => center(side), (t === 2 ? .25 : [.35, .5, .7][t]) + (crit ? (t === 2 ? .1 : .3) : 0), crit ? 900 : 700);
      if (shot && shot.to !== HOME) camHome([650, 720, 900][t], [430, 600, 900][t] + (crit ? 200 : 0));
    }

    async function faint(side) {
      const m = M[side]; if (!m || m.down) return;
      const live = () => alive && M[side] === m;
      m.down = true; m.downT = vnow(); m.knT = (m.knT || 0) + 1; m.leanK = 0; m.hopT = -1;
      // 怎么倒：模型自己的动作是往左手边侧倒，脸朝着镜头就好看；身子扁长的（原画是侧着画的）侧倒会把脸埋进地里——站着的往后仰面倒，四脚的还是侧倒、留着侧一点
      const E = m.ext, long = E ? E[3] - E[2] : 0; m.lie = long > (E ? E[1] - E[0] : 1) * 1.2 ? (long < m.hgt * 1.15 ? 2 : 1) : 0;
      const fall = Mon3D.play && m.lie !== 2 ? Mon3D.play(m.R, 'faint', .85) : 0, T = fall ? fall / .85 * 1000 : 820;
      cue(side, 'sad'); cue(other(side), 'cheer');
      // 绕着它慢慢转半圈；倒下那一下放慢，落地有分量
      if (!(shot && shot.name === 'orbit')) kshot('orbit', { side, ms: 520, ease: EZ.io, from: 100, turn: -52, T: 2800 });
      camTimer = null;
      slowmo(.55, 620);
      if (fall || m.lie === 2) tween(T * .55, k => { if (live()) m.fk = EZ.io(k); });
      if (!fall) tween(T, k => { if (live()) { const e = k < .72 ? Math.pow(k / .72, 2.2) : 1 - Math.sin((k - .72) / .28 * Math.PI) * .06; m.leanK = -(m.lie === 2 ? 1.42 : 1.25) * e * (RM ? .3 : 1); m.sqy = 1 - .1 * e; } });   // 没有倒下动作的（程序拼的、纸片）也是往后倒：砸下去、弹一下
      later(T * (fall ? .62 : .72), () => { if (!live()) return; const p = m.R.root.position; sfxCue('faint', { side }); puff(p, 16, 1.9, null, 1.15); bits(p, 5, 2.2); ring0(p, 1.6); shake(.2, true); stageObj.shock(p, { r: 2.6, amt: .7 }); });
      await sleep(T + (fall ? 260 : 620));
      // 从上往下化成光点，往天上飘
      if (live()) {
        const h = m.hgt, p = m.R.root.position.clone(), cs = TYPE_COL[(m.sp.types && m.sp.types[0]) || 'normal'] || TYPE_COL.normal;
        light(p.clone().setY(p.y + h * .5), { col: cs[0], intensity: 4, dist: 4, life: .9 });
        rise(p.clone().setY(p.y + .15), ['#ffffff', cs[1]], 30, .5, 1.2, .24, 1);
        for (let i = 0; i < 4; i++) later(i * 120, () => emit(9, () => ({ pos: p.clone().add(V(rnd(-.45, .45) * h, rnd(.1, .8) * h, rnd(-.45, .45) * h)), vel: V(rnd(-.25, .25), rnd(.6, 1.3), rnd(-.25, .25)), col: Math.random() < .5 ? '#ffffff' : cs[1], size: rnd(.12, .22), life: rnd(.7, 1.2), drag: .4, tex: 'star', spin: rnd(-3, 3), fade: .3 })));
      }
      await tween(620, k => { if (live()) dissolve(m, EZ.sine(k), '#ffffff'); });
      lvFlush(other(side), 200);   // 对手倒完、还没结算（后面还有一只）：这时候镜头回到两只都看得见的地方，补放升级
      if (M[side] === m) { m.R.root.visible = false; m.gone = true; dissolve(m, 0); m.off.set(0, 0, 0); m.kn.set(0, 0, 0); m.lu.set(0, 0, 0); m.leanK = m.fk = 0; m.sqx = m.sqy = 1; m.down = false; }
      camHome(900, 260);
    }
    // 异常状态：烧伤小火苗、中毒泡泡 + 毒渍、麻痹电弧、睡眠烟团 + 飘起来的 Z、冰冻冰块 + 冰霜、混乱头上绕圈的星星
    const ST_COL = { brn: ['#ff5a1f', '#ffd54f'], psn: ['#9b4dca', '#e1bee7'], par: ['#ffe14d', '#ffffff'], slp: ['#7986cb', '#e8eaf6'], frz: ['#9be7ff', '#ffffff'], conf: ['#ff5ea8', '#fff59d'] };
    function status(side, kind) {
      const m = M[side]; if (!m) return;
      const c = ST_COL[kind] || ST_COL.conf, p = center(side), f = feet(side), h = monH(side);
      if (kind === 'brn') {
        if (kit.paints) kit.paints('flame', 7, i => ({ at: kit.around(side, .4 + h * .16, i, 7), size: rnd(.4, .7) * (.5 + h * .5), from: .2, life: rnd(.6, .95), delay: rnd(0, .18), mirror: i % 2 > 0 }));
        else for (let i = 0; i < 4; i++) flame(f.clone().add(V(rnd(-.4, .4), rnd(.05, h * .35), rnd(-.25, .25))), { col: c[0], col2: c[1], size: rnd(.28, .45), life: rnd(.55, .85), rise: .35, push: .2 });
        rise(f, c, 24, .45, 1.6, .3, .9);
        aura(side, { col: c[0], col2: c[1], life: .7, strength: .55 });
      } else if (kind === 'psn') {
        emit(22, () => ({ pos: f.clone().add(V(rnd(-.45, .45), rnd(.1, h * .6), rnd(-.3, .3))), vel: V(rnd(-.15, .15), rnd(.5, 1.1), rnd(-.15, .15)), col: Math.random() < .6 ? c[0] : c[1], size: rnd(.16, .34), life: rnd(.7, 1.2), tex: 'ring', cover: .35, grow: 1.3, fade: .5 }));
        if (kit.paint) kit.paint('poison', side, { size: 1 + h * .5, from: .2, life: .9, col: c[0], col2: c[1], mix: .9, push: -.3 });
        decal(f, { kind: 'splash', col: c[0], col2: c[1], r: .75, life: 1.4 });
        aura(side, { col: c[0], col2: c[1], life: .7, strength: .55 });
      } else if (kind === 'par') {
        if (kit.paints) kit.paints('arcs', 3, i => ({ at: p, size: .8 + h * .5, from: .6, rot: i * 2, spin: i % 2 ? 5 : -5, life: .34, delay: i * .16, push: i % 2 ? .4 : -.2 }));
        for (let i = 0; i < 3; i++) lightning(p.clone().add(sph(h * .45)), p.clone().add(sph(h * .45)), { col: c[0], width: .025, branches: 1, life: .35, jag: .45, rate: .05 });
        emit(18, () => ({ pos: p.clone(), vel: sph(rnd(1.5, 3)), col: Math.random() < .5 ? c[0] : '#ffffff', size: rnd(.12, .22), life: rnd(.25, .4), drag: 3, tex: 'star', spin: rnd(-6, 6) }));
        aura(side, { col: c[0], col2: c[1], life: .45, strength: .6 });
      } else if (kind === 'slp') {
        emit(12, () => ({ pos: p.clone().add(sph(.3)).add(V(0, h * .25, 0)), vel: V(rnd(-.12, .12), rnd(.25, .45), rnd(-.12, .12)), col: '#c5cae9', size: rnd(.5, .8), life: rnd(1, 1.4), tex: 'smoke', cover: .5, grow: 1.5 }));
        rise(m.R.root.position.clone().setY(.4), c, 16, .4, .8, .3, 1.2);
        zzz(side);
      } else if (kind === 'frz') {
        if (kit.paints) { kit.paints('icecrystal', 5, i => ({ at: kit.around(side, .42 + h * .16, i, 5), size: rnd(.55, .85) * (.5 + h * .5), from: .08, life: 1.2, delay: i * .03, mirror: i % 2 > 0 })); kit.paint('snowburst', p, { size: 1 + h * .5, from: .2, life: .6, spin: 2, push: -.4 }); }
        chunks(() => geo('oct.08', () => new T3.OctahedronGeometry(.08, 0)), '#bff3ff', 10, p, .3, .9);
        burst(p, c, 24, 2, .4, .6);
        decal(f, { kind: 'frost', r: .85, life: 1.6 });
        shockwave(f.clone().setY(.12), { col: c[0], col2: c[1], r1: 1.3, life: .45 });
        aura(side, { col: c[0], col2: c[1], life: .6, strength: .7 });
      } else if (kind === 'conf') {
        for (let i = 0; i < 3; i++) ring(p.clone().add(V(0, .5, 0)), c[i % 2], .1, .5, .8, .03).rotation.x = Math.PI / 2;
        // 头上绕圈的四颗星（按特效时间转）
        const top = () => (M[side] === m ? center(side).add(V(0, h * .62, 0)) : null);
        for (let i = 0; i < 4; i++) {
          const a0 = i / 4 * 6.28;
          glow(top(), { col: i % 2 ? c[1] : c[0], size: .34, life: 1.1, cover: .5, follow: () => { const q = top(); if (!q) return null; const an = a0 + UT.value * 5; return q.add(V(Math.cos(an) * .4, Math.sin(an * 2) * .04, Math.sin(an) * .4)); } });
        }
        emit(10, () => ({ pos: p.clone().add(V(0, h * .6, 0)), vel: sph(rnd(.6, 1.2)), col: c[1], size: rnd(.14, .22), life: rnd(.5, .8), tex: 'star', spin: rnd(-4, 4) }));
      } else burst(p, c, 40, 2.5, .45, .7, 1);
      m.flash = .6;
    }
    // 能力升降：脚下光圈 + 往上飘（升）/ 往下沉（降）的星光 + 三道一道接一道的光环
    function buff(side, up) {
      const m = M[side]; if (!m) return;
      const at = m.R.root.position.clone(), h = monH(side), col = up ? '#7dffb0' : '#6ab7ff', col2 = up ? '#eafff2' : '#e3f2ff';
      emit(34, () => { const a = rnd(0, 6.28), r = rnd(.2, .65); return { pos: at.clone().add(V(Math.cos(a) * r, up ? rnd(0, .4) : rnd(1, 1.5) * h, Math.sin(a) * r)), vel: V(0, (up ? 1 : -1) * rnd(1.4, 2.4), 0), col: Math.random() < .7 ? col : col2, size: rnd(.16, .3), life: rnd(.6, .9), tex: Math.random() < .5 ? 'star' : 'glow', grow: .4 }; });
      groundCircle(side, { col, col2, r: .95, life: .9, spin: up ? 1.4 : -1.4 });
      if (kit.paint) { if (up) kit.paint('pillar', side, { size: 1.3 + h * .9, from: .4, life: .7, col: '#2fc46a', col2: '#d8ffe4', mix: .9, hot: .3, opacity: .75, push: -.4 }); kit.sprites('streak', 12, i => ({ at: V(at.x + rnd(-.6, .6), at.y + (up ? rnd(0, .5) : h * rnd(.9, 1.4)), at.z + rnd(-.4, .4)), vel: V(0, (up ? 1 : -1) * rnd(2, 3.2), 0), stretch: .16, size: rnd(.14, .24), life: rnd(.4, .6), delay: i * .025, col: up ? '#2fc46a' : '#3a86e0', col2: up ? '#d8ffe4' : '#d0e6ff' })); }
      [0, 1, 2].forEach(i => later(i * 110, () => { if (M[side] === m) ring(m.R.root.position.clone().setY(up ? .15 + i * h * .38 : h * 1.05 - i * h * .38), col, .35, .85, .45, .045); }));
      aura(side, { col, col2, life: .6, strength: .5 });
    }
    // 回复：带符文的绿色光圈 + 往上冒的光点 + 从头上洒下来的星光 + 身上泛绿光
    function heal(side) {
      const m = M[side]; if (!m) return;
      const p = m.R.root.position.clone(), h = monH(side);
      rise(p, ['#7dffb0', '#ffffff'], 46, .6, 1.8, .4, 1);
      groundCircle(side, { col: '#7dffb0', col2: '#ffffff', r: 1, life: 1.1, runes: true, spin: .8 });
      emit(22, () => ({ pos: p.clone().add(V(rnd(-.5, .5), h * rnd(1.1, 1.5), rnd(-.4, .4))), vel: V(0, -rnd(.4, .8), 0), col: Math.random() < .5 ? '#ffffff' : '#b9ffd6', size: rnd(.14, .24), life: rnd(.8, 1.1), tex: 'star', spin: rnd(-2, 2), fade: .4 }));
      aura(side, { col: '#7dffb0', col2: '#ffffff', life: .9, strength: .6 });
    }
    // 升级：金光从脚下冲上去，星星绕着它转上天，再「嗡」地亮一圈（不挡流程）
    // 升级的金光：打倒对手那一刻就升级了，可这时候镜头正绕着倒下的对手转，这一只在画面外面——先记下来，等镜头转到这一只身上（finale）、
    // 或者对手倒完（还有下一只要上场）再放（以前直接放，金光放在没人看的地方）
    const LVQ = { me: 0, foe: 0 };
    function levelUp(side) {
      const m = M[side]; if (!m || !kit.paint) return;
      const o = M[other(side)];
      if (CINE && o && o.down && !o.gone) { LVQ[side]++; return; }
      lvFx(side);
    }
    function lvFlush(side, ms) { if (!LVQ[side]) return false; LVQ[side] = 0; const m = M[side]; later(ms || 0, () => { if (alive && M[side] === m && !m.down && !m.gone) lvFx(side); }); return true; }
    function lvFx(side) {
      const m = M[side]; if (!m || !kit.paint) return;
      const h = monH(side), q = .5 + h * .5, G2 = { col: '#f5a800', col2: '#fff0b0' };
      kit.circle(side, Object.assign({ type: 'normal', r: .85 + h * .4, life: 1.5, wall: .8 }, G2)); kit.pillar(side, Object.assign({ style: 'light', r: .45 * q, h: 2.8 * q, life: 1, rise: .2 }, G2));
      kit.sprites(['star4', 'star8'], 30, i => Object.assign({ at: feet(side), orbit: [.62 * q, i * .5, 2 * h, 5, .9], size: rnd(.16, .32), spin: 5, life: .8, delay: i * .02 }, G2));
      later(420, () => { if (M[side] !== m) return; const p = center(side); kit.paint('sparkswirl', p, Object.assign({ size: 2.2 * q, from: .3, life: .7, spin: 4, push: -.5, mix: .85 }, G2)); kit.burstLines(p, Object.assign({ r: 1.5 * q, n: 20, life: .4, push: -.4 }, G2)); shockwave(feet(side), Object.assign({ r1: 2.2, life: .5, thick: .12, cover: .6 }, G2)); light(p, { col: '#ffc53d', intensity: 6, life: .5 }); cue(side, 'cheer'); });
    }
    // ---------- 扔回声球收服 ----------
    // 回声球是一只尖顶朝上的螺旋海螺：开口朝镜头，开口里含着一颗发光的回声珠（2D 图标是 Cartoon.shell，颜色一致）。
    // 外层 ball 的原点在壳底：落地贴地、摇晃时以壳底为支点；里层 body 的原点在壳的中间：飞的时候绕自己翻滚
    // 轮廓（半径, 高）：圆底、肩膀最宽，往上三圈一圈比一圈小（圈和圈之间往里收一道缝），最后是尖顶
    const SHELL_H = .47, SHELL_MID = .21;
    const SHELL_PROF = [[0, 0], [.08, .008], [.135, .04], [.165, .09], [.172, .14], [.162, .182], [.134, .207], [.12, .215], [.127, .232], [.121, .258], [.098, .279], [.084, .286], [.089, .301], [.081, .326], [.06, .343], [.05, .349], [.053, .363], [.042, .39], [.024, .425], [0, SHELL_H]];
    const SHELL_SEAM = [.212, .284, .347];   // 圈和圈之间的缝（缝上压一道浅色的棱）
    // 颜色以 cartoon.js 的 Cartoon.SHELL 为准；单独打开（tools/fx.html 没载 cartoon.js）时用这里的一份
    const SHELL_COL = (window.Cartoon && Cartoon.SHELL) || {
      ball: { body: '#9b7cf2', rib: '#d3c2ff', lip: '#fff1dc', inner: '#f6b7c9', pearl: '#f3ecff', glow: '#b388ff' },
      gold: { body: '#f5b82e', rib: '#ffe59a', lip: '#fff6dc', inner: '#ffb48a', pearl: '#d9fdff', glow: '#26c6da' },
    };
    // 壳的几何体按名字缓存（kit.geo）：开场预热时建好（shellGeo），扔球的那一帧不用现算；用完不释放，下次接着用
    const shellR = y => { for (let i = 1; i < SHELL_PROF.length; i++) { const [x0, y0] = SHELL_PROF[i - 1], [x1, y1] = SHELL_PROF[i]; if (y1 >= y) return x0 + (x1 - x0) * (y - y0) / ((y1 - y0) || 1); } return 0; };
    const SHG = {
      body: () => geo('shell:body', () => new T3.LatheGeometry(SHELL_PROF.map(([x, y]) => new T3.Vector2(x, y)), 24)),
      seam: i => geo('shell:seam' + i, () => new T3.TorusGeometry(shellR(SHELL_SEAM[i]) + .006, .012 - i * .002, 5, 28)),
      knob: () => geo('shell:knob', () => new T3.ConeGeometry(.026, .07, 6)),
      lip: () => geo('shell:lip', () => new T3.TorusGeometry(.082, .022, 6, 22)),
      inner: () => geo('shell:inner', () => new T3.SphereGeometry(.084, 14, 10)),
      pearl: () => geo('shell:pearl', () => new T3.SphereGeometry(.046, 14, 10)),
    };
    function shellGeo() { SHG.body(); SHELL_SEAM.forEach((y, i) => SHG.seam(i)); SHG.knob(); SHG.lip(); SHG.inner(); SHG.pearl(); }
    function shellMesh(gold) {
      const c = SHELL_COL[gold ? 'gold' : 'ball'];
      const g = new T3.Group(), body = new T3.Group();
      body.position.y = SHELL_MID; g.add(body);
      const toon = col => new T3.MeshToonMaterial({ color: col, side: T3.DoubleSide });
      const put = (geo, mat, x, y, z) => { const o = new T3.Mesh(geo, mat); o.position.set(x || 0, (y || 0) - SHELL_MID, z || 0); o.castShadow = true; body.add(o); return o; };
      // 壳身
      put(SHG.body(), toon(c.body));
      // 每道缝上一圈浅色的棱，稍微斜一点，看起来是一圈圈盘上去的
      SHELL_SEAM.forEach((y, i) => { const o = put(SHG.seam(i), toon(c.rib), 0, y, 0); o.rotation.order = 'YXZ'; o.rotation.set(Math.PI / 2 + .1, .4 + i * 2.1, 0); });
      // 肩膀上一圈小疙瘩（正面留给开口）
      for (let k = 0; k < 5; k++) {
        const a = .95 + k * (Math.PI * 2 - 1.9) / 4, d = V(Math.sin(a), .6, Math.cos(a)).normalize();
        put(SHG.knob(), toon(c.rib), Math.sin(a) * .158, .178, Math.cos(a) * .158).quaternion.setFromUnitVectors(V(0, 1, 0), d);
      }
      // 开口（+z）：奶油色的唇边、粉色的里面、发光的回声珠
      const lip = put(SHG.lip(), toon(c.lip), .03, .125, .15); lip.scale.set(1, 1.22, 1); lip.rotation.set(-.15, .22, -.22);
      const inner = put(SHG.inner(), toon(c.inner), .03, .125, .146); inner.scale.set(.95, 1.18, .3); inner.rotation.set(-.15, .22, -.22);
      const pearl = put(SHG.pearl(), new T3.MeshBasicMaterial({ color: c.pearl }), .034, .118, .17);
      pearl.castShadow = false;
      g.userData.body = body; g.userData.col = c;
      return g;
    }
    let ball = null;
    const dropBall = () => { if (ball) { ball.removeFromParent(); releaseObj(ball); ball = null; } };
    // 壳的中间（开口、珠子差不多在这个高度）
    const ballMid = () => ball.position.clone().add(V(0, SHELL_MID, 0));
    // 回声：从壳里一圈圈往外扩的声波（面向镜头的圆环）；n 圈，每圈隔 gap 毫秒
    function echoRings(at, col, n, r1, gap) {
      for (let i = 0; i < n; i++) later(i * gap, () => shockwave(at.clone(), { col, col2: '#ffffff', flat: false, r0: .12, r1: r1 * (1 + i * .25), life: .42, thick: .045, push: .2, opacity: .85 }));
    }
    // 开口朝镜头（只转水平方向）
    const faceCam = o => { o.rotation.set(0, Math.atan2(cam.position.x - o.position.x, cam.position.z - o.position.z), 0); };
    async function catchThrow(sup) {
      const m = M.foe;
      dropBall();
      ball = shellMesh(sup); ball.userData.keep = true;
      const T = TR.me, b = center('foe'), bl = ball, body = ball.userData.body, tc = ball.userData.col.glow, G = V(b.x, gy(b.x, b.z), b.z), BIG = 1.25;   // 壳做大一点：镜头盯着它等两声回声，太小了画面是空的
      const a = T && T.grp.visible ? V(T.grp.position.x - .2, T.grp.position.y + 1.2, T.grp.position.z + .1) : center('me'); ball.scale.setScalar(BIG);
      cue('me', 'throw'); kshot('impact', { side: 'foe', ms: 620, ease: EZ.io }); await sleep(200);   // 从主角手里扔出来
      if (ball !== bl) return;
      const tr = trail(() => (bl.parent ? bl.position.clone().add(V(0, SHELL_MID, 0)) : null), { col: '#ffffff', col2: tc, width: .14, life: .22, max: 1.5 });   // 回声球飞过去的拖尾
      // 飞的时候壳绕着自己翻滚（里层转，外层只管位置）
      await fly(a.clone().setY(a.y - SHELL_MID), b.clone().setY(b.y - SHELL_MID + .2), 520, ball, (p, k) => { body.rotation.set(-k * 7, k * 11, 0); });
      tr.stop();
      if (ball !== bl) return;
      scene.add(ball); ball.position.copy(b).setY(b.y - SHELL_MID + .2); body.rotation.set(0, 0, 0); faceCam(ball);
      sfxCue('catch-open', { side: 'foe' });
      flash('#ffffff', 250);
      mood(.45, { ms: 260, sky: '#101838' });   // 四周暗一点，光才看得见；收好 / 挣脱时亮回来
      if (kit.circle) { kit.circle(G, { col: tc, col2: '#ffffff', type: 'normal', r: 1.05, life: 3.4, wall: .45 }); kit.burstLines(b, { col: tc, r: 1.1, n: 18, life: .34 }); }
      // 怪兽化成光，被吸进开口里的珠子；镜头压低，绕着壳慢慢转
      const bp = ballMid(), bz = Math.atan2(cur.pos.x - b.x, cur.pos.z - b.z);
      later(120, () => { if (ball !== bl) return; camTo((t, o) => { const q = tall(), d = (q ? 3.3 : 2.5) - Math.min(.4, t * .13), an = bz + .25 * Math.sin(t * .7); o.look.set(G.x, G.y + (q ? .62 : .36), G.z); o.pos.set(G.x + Math.sin(an) * d, G.y + .82, G.z + Math.cos(an) * d); o.fov = 42; return o; }, 620, EZ.io, { name: 'shell' }); });
      if (kit.sprites) kit.sprites(['streak'], 16, i => ({ at: bp, suck: [rnd(.9, 1.6), i / 16 * 6.28, rnd(-.2, .9), rnd(2, 4)], stretch: .3, size: rnd(.16, .3), life: rnd(.3, .45), delay: rnd(0, .16), fadeIn: .3, fadeOut: .85, col: tc, col2: '#ffffff' }));
      emit(34, () => { const p0 = center('foe').add(sph(rnd(.2, .6))), lf = rnd(.24, .34); return { pos: p0, vel: bp.clone().sub(p0).multiplyScalar(1 / lf), col: Math.random() < .5 ? '#ffffff' : tc, size: rnd(.12, .22), life: lf, grow: .3 }; });
      glow(bp, { col: '#e6dcff', size: .9, life: .45 });
      echoRings(bp, tc, 2, .7, 140);
      const s = m.R.baseScale;
      await tween(320, k => { m.R.root.scale.setScalar(s * (1 - k)); });
      m.R.root.visible = false;
      // 落到地上，再轻轻弹一下
      const y0 = ball ? ball.position.y : 0, g0 = gy(b.x, b.z) + .005;
      await tween(240, k => { if (ball) ball.position.y = g0 + (y0 - g0) * (1 - k * k); });
      puff(b, 6, .9, null, .7); stageObj.shock(b, { r: 1.4, amt: .35 });
      await tween(200, k => { if (ball) { ball.position.y = g0 + Math.sin(k * Math.PI) * .07; ball.rotation.z = Math.sin(k * Math.PI) * .12; } });
      if (ball) { ball.position.y = g0; ball.rotation.z = 0; }
    }
    // 传出一声回声：海螺不摇晃，而是轻轻鼓起来一下、亮一下，从开口冒出一圈声波（monsters.js 一共传两声）
    async function wobble() {
      const s0 = ball ? ball.scale.x : 1;
      if (ball) {
        const n = ball.userData.wob || 0; ball.userData.wob = n + 1;
        sfxCue('catch-wobble', { side: 'foe', n });
        const q = ballMid(), tc = ball.userData.col.glow, g = V(q.x, gy(q.x, q.z), q.z); echoRings(q, tc, 2, .8, 150); camPunch(() => q, .3, 620); light(V(q.x, q.y + .9, q.z + .5), { col: tc, intensity: 2, dist: 3.5, life: .6 }); stageObj.shock(g, { r: 1.8, amt: .4 });
        if (kit.sprites) { shockwave(g, { col: tc, col2: '#ffffff', r1: 1.5, life: .6, thick: .1 }); kit.sprite('halo', q, { size: .5, grow: 2.2, life: .5, col: tc, col2: '#ffffff', opacity: .8 }); kit.sprites(['star4', 'orb'], 9, i => ({ at: g, orbit: [rnd(.35, .8), i / 9 * 6.28, rnd(.5, 1.1), 1.4, .6], size: rnd(.07, .15), life: rnd(.6, .95), col: tc, col2: '#ffffff' })); }
      }
      await tween(560, k => { if (ball) ball.scale.setScalar(s0 * (1 + Math.sin(k * Math.PI) * .18)); });
      if (ball) ball.scale.setScalar(s0);
    }
    async function sealed() {
      if (!ball) return;
      const p = ballMid(), bl = ball;
      sfxCue('catch-done', { side: 'foe' });
      burst(p, ['#ffe082', '#ffffff'], 30, 2.5, .4, .7); ring(p, '#ffe082', .1, 1, .5);
      mood(0, { ms: 700 });
      if (kit.pillar) { const g = V(p.x, gy(p.x, p.z), p.z); kit.pillar(g, { style: 'light', col: '#ffb52e', col2: '#ffe9a0', r: .22, h: 1.65, life: .48, opacity: .34 }); kit.burstLines(p, { col: '#ffc53d', r: 1.5, n: 26, life: .45 }); kit.circle(g, { col: '#ffc53d', col2: '#fff3c0', type: 'normal', r: 1.2, life: 1.3, wall: .6 }); light(V(p.x, p.y + 1.2, p.z), { col: '#ffd27a', intensity: 3, dist: 5, life: .9 }); }
      else impactStar(p, { col: '#fff6c8', col2: '#ffc53d', size: .9, life: .4, spikes: 8 });
      shockwave(ball.position.clone().setY(.1), { col: '#ffe082', col2: '#ffffff', r1: 1.2, life: .5 });
      echoRings(p, ball.userData.col.glow, 3, .9, 110);   // 收好了：三圈回声
      emit(14, () => ({ pos: p.clone(), vel: sph(rnd(1, 2)).setY(rnd(1, 2.2)), col: Math.random() < .5 ? '#ffe082' : '#ffffff', size: rnd(.14, .24), life: rnd(.6, .9), grav: -2, tex: 'star', spin: rnd(-4, 4) }));
      // 壳高兴地跳一下
      await tween(300, k => { if (ball === bl) ball.position.y = gy(bl.position.x, bl.position.z) + .005 + Math.sin(k * Math.PI) * .22; });
      // 镜头留在这儿：monsters.js 接着叫 finale('me')，转到自己的怪兽身上
    }
    async function breakOut() {
      const m = M.foe; flash('#ffffff', 250); mood(0, { ms: 400 });
      if (ball && kit.burstLines) kit.burstLines(ballMid(), { col: ball.userData.col.glow, r: 1.3, n: 22, life: .36 });
      if (ball) { const p = ballMid(), tc = ball.userData.col.glow; burst(p, ['#ffffff', tc], 34, 3, .45, .5); shockwave(ball.position.clone().setY(.1), { col: '#ffffff', col2: tc, r1: 1.5, life: .4 }); impactStar(p, { col: '#ffffff', col2: tc, size: .8, life: .25 }); echoRings(p, tc, 2, .8, 90); }
      dropBall();
      m.R.root.visible = true;
      shake(.16); stageObj.shock(feet('foe'), { r: 2, amt: .6 }); squash(m, .16, 420);
      await tween(300, k => { m.R.root.scale.setScalar(m.R.baseScale * EZ.back(k)); });
      camHome(700, 200);
    }
    function removeBall() { dropBall(); }

    // ---------- 每帧 ----------
    const F60 = 1000 / 60, F30 = 1000 / 30;
    const AST = { talk: false };   // 传给 Mon3D.animate 的状态（每帧复用同一个）
    // 现在有没有「要按每秒 60 帧画」的东西在动：特效、粒子、补间动画（出场 / 扑击 / 受击 / 倒下 / 扔球）、运镜、震动、闪屏、大招过场、中招横幅、
    // 放慢、定住、屏幕级的特效、场地变暗变亮、点光源、受击泛白 / 属性色、训练师在做动作、怪兽在张嘴或者做待机以外的动作（出招 / 受击 / 倒下）、开场预热还没做完。
    // 都没有 = 只剩怪兽的待机动作、镜头很慢地绕（全按时间算，不按帧数）——等孩子读题、开口的那段时间。
    // 只剩地面贴花在慢慢淡出也不算（几秒才淡完）
    function active() {
      // 等着出招时的小动作（呼吸、东张西望、隔几秒小跳一下、小跳落地扬的一点土）每秒 30 帧就够了，不算在这里（2026-12 性能：iPhone 玩久了发烫）
      if (fx.length > decals.length || pLoud || anim.length || shot || punch || trauma > .01 || FL.on || CUT.run || CUT.banRun || SM || FZ || BB || WARM.on || DR.length || LTS.length || MD.dirty || insMove) return true;
      if (SCR.d.length || SCR.rad || SCR.chr || SCR.veil) return true;
      for (let i = 0; i < 2; i++) {
        const m = M[SIDES[i]], t = TR[SIDES[i]];
        if (t && (t.cue || t.run)) return true;
        if (m && (m.flash > 0 || m.tintV > 0 || m.tinted || m.talk || (!m.gone && m.R.mixer && m.R.cur && m.R.cur !== 'idle'))) return true;
      }
      return false;
    }
    let insMove = false;
    // 战斗画面有没有显示出来：画布在页面上、战场有高度（整个战斗画面被藏起来时高度是 0）
    const shown = () => canvas.isConnected && hostH > 0;
    // 世界里打的时候一帧一帧由世界来叫（B.step / B.render），自己不占 requestAnimationFrame
    function wake() { if (alive && !H && !raf && !document.hidden) raf = requestAnimationFrame(frame); }
    // 马上重画一次（换了怪兽、换了场地、尺寸变了），不等「没东西在动时每秒 30 帧」的下一拍
    function kick() { nextDraw = 0; wake(); }
    function beatStop() { if (beat) { clearInterval(beat); beat = 0; } }
    // 画面没显示出来的时候：不画，也不占着 requestAnimationFrame；但补间动画、特效的寿命还得往前走（monsters.js 在等 attack() 返回，
    // 不能卡住），用这个每秒 10 次的定时器只走逻辑。一显示出来就回到正常的循环。
    // 世界里打的时候它一直开着：世界有一阵没来叫（画面丢了在重建、被别的画面挡住），就替它把逻辑往前走
    function heartbeat() {
      if (!alive) { beatStop(); return; }
      if (document.hidden) return;
      const now = performance.now();
      if (H) { if (now - stepAt > 220) step(now, false); return; }
      if (!hostRO) hostH = host.clientHeight || 0;
      if (shown()) { beatStop(); kick(); return; }
      if (!GL.lost) step(now, false);
    }
    // 页面切到后台（切去微信、锁屏）：循环整个停下，回来再接着跑（回来的第一帧不补这段时间）
    const onVis = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { last = 0; kick(); } };
    document.addEventListener('visibilitychange', onVis);
    function frame(now) {
      raf = 0;
      if (!alive || H || document.hidden) return;
      raf = requestAnimationFrame(frame);
      // 画面丢了：等它恢复；2.5 秒还没恢复就换一个新的渲染器（glRebuild）
      if (GL.lost) { if (now - GL.lost > 2500) glRebuild(); if (GL.lost) return; }
      if (!hostRO) hostH = host.clientHeight || 0;   // 老浏览器没有 ResizeObserver：每帧自己量
      if (!shown()) { cancelAnimationFrame(raf); raf = 0; if (!beat) beat = setInterval(heartbeat, 100); return; }
      if (beat) beatStop();
      // 每秒最多画 60 次（120Hz 的屏幕不用画两倍，省电不烫手）；没有东西在动（见 active）时每秒 30 次——一场战斗大部分时间都在等孩子读题、开口，
      // 这时候只有待机动作和很慢的镜头，30 帧看不出区别，手机少干一半的活。一有东西开始动，下一帧就回到 60。动画都按时间算，不受影响
      const act = active();
      if (act && !wasAct) nextDraw = Math.min(nextDraw, drawAt + F60);
      wasAct = act;
      if (now < nextDraw - 2) return;
      const gap = act ? F60 : F30;
      nextDraw = Math.max(nextDraw + gap, now + gap - 6);
      drawAt = now;
      step(now, true);
      drawOwn();
      afterDraw();
    }
    // 走一步：draw = false 时只走逻辑（补间、粒子、特效寿命），不动镜头
    function step(now, draw) {
      const rdt = last ? Math.max(0, Math.min(250, now - last)) : 16; last = now; stepAt = performance.now();
      const ts = timeScale(), vt = vnow();
      fxNow += rdt * ts;   // 特效时间（毫秒）：slowmo 时走得慢，freeze 时停
      const dtR = Math.min(.05, rdt / 1000), dtC = dtR * VC.r, dt = dtR * ts;   // 真实 dt、镜头 dt（加快时跟着快）和特效 dt
      monT += dt; UT.value += dt;
      const t = now / 1000;
      if (SOON.length) callSafe(SOON.shift()[0], 'soon');
      stepAnim(); stepPos(dtC);
      for (let i = 0; i < 2; i++) {
        const side = SIDES[i], m = M[side]; if (!m) continue;
        AST.talk = m.talk ? Math.floor(t * 8) % 2 === 0 : false;
        Mon3D.animate(m.R, monT + (i ? 1.3 : 0), AST);
        const p = m.R.root.position, P = POS[side];
        p.x = P.x + m.off.x + m.lu.x + m.kn.x + m.en.x; p.z = P.z + m.off.z + m.lu.z + m.kn.z + m.en.z;
        m.air = m.off.y + m.lu.y + m.kn.y + m.en.y; p.y = gy(p.x, p.z) + m.air;
        if (!RM && H && !m.down) { const w = H.surface && H.surface.name, q = UT.value + m.seed; if (w === 'seabed') p.y += .07 + Math.sin(q * 1.15) * .045; else if (H.water) p.y += Math.sin(q * 1.5) * .022; }   // 海底浮着一点点，水面上跟着浪起伏
        // 镜头绕着走的时候，两只都跟着往镜头这边多转一点，脸一直看得见；正对着对手出招时不转
        const calm = clamp(Math.abs(m.turn) / Math.abs(TURN[side]), 0, 1);
        m.aim += ((SW.az || 0) * .5 * calm - m.aim) * Math.min(1, dtR * 3);
        let ry = m.yaw + m.turn + m.aim + m.spin;
        if (m.fk > 0) {   // 倒下的时候慢慢转过来朝着镜头（落地以后不再跟着转），侧躺着脸也看得见；身子长的、正面窄的（原画就是侧着画的）留着侧一点
          if (m.fk < 1) m.fy = Math.atan2(cam.position.x - p.x, cam.position.z - p.z);
          const off = m.lie === 2 ? 1.35 : m.lie === 1 ? 1.05 : .15, d0 = m.fy - ry, d = Math.atan2(Math.sin(d0), Math.cos(d0));
          ry += (m.lie === 2 ? d - Math.sign(d) * off : Math.sign(d) * Math.max(0, Math.abs(d) - off)) * m.fk;
        }
        m.R.root.rotation.y = m.ry = ry;
        stepLife(m, monT, dt);
        stepGhosts(m, dt);
        // 受击泛白 + kit.aura 的属性色。泛白是一次平滑淡出（不一亮一暗地闪：以前约 11Hz 的频闪对光敏的孩子不安全，FX_SPEC §6），
        // 最亮也到不了纯白（.55，减少动态效果时 .3）；hit() 给 1.6（约 .6 秒淡完），异常状态给 .6（淡一点、短一点）
        if (m.flash > 0 || m.tintV > 0 || m.tinted) {
          m.flash = Math.max(0, m.flash - dt * 2.6);
          const e = (RM ? .18 : .27) * Math.pow(Math.min(1, m.flash / 1.6), 2), tv = m.tintV || 0, tc = m.tintCol, ms = m.mats;
          m.tinted = e > 0 || tv > 0;
          for (let j = 0; j < ms.length; j++) { const q = ms[j]; if (q.emissive) q.emissive.setRGB(e + tc.r * tv, e + tc.g * tv, e + tc.b * tv); else q.color.setRGB(1 + e * 1.5 + tc.r * tv * 2, 1 + e * 1.5 + tc.g * tv * 2, 1 + e * 1.5 + tc.b * tv * 2); }
        }
      }
      stepTrainer('me', dtC); stepTrainer('foe', dtC);
      stepFeet(dtC);
      for (let i = 0; i < drifters.length; i++) { const o = drifters[i]; o.position.x += o.userData.drift * dtR; if (o.position.x > 14) o.position.x = -14; }
      stepParticles(dt);
      stepFx(dt);
      stepLights(dt);
      stepScreen(dt);
      stepMood();
      stepBloom();
      stepFlash();
      stepCut(); stepBan();   // 大招过场、中招横幅（DOM）
      insMove = stepIns(vt);
      if (!draw) { drawnTick(); return; }
      camWrite(vt, dtC);
      pUni.uScale.value = focal(cam.fov) * view.dpr * .9;   // 粒子大小按实际像素算（高像素比的手机上不会变小，广角镜头里也对得上）
    }
    // 画完一帧以后：数数、预热
    function afterDraw() {
      stats.drawn++;
      if (!warmed) { warmed = true; warmStart(); }   // 第一帧画完（阴影贴图有了）开始预热
      if (WARM.q) warmTick();
      drawnTick();
    }
    function drawnTick() {
      for (let i = DR.length - 1; i >= 0; i--) if (--DR[i].n <= 0) DR.splice(i, 1)[0].res();
    }
    // 交给世界的那一份（合同 §3.2）：世界每帧先叫 step，拿 cam 去画自己，再叫 render 把战斗画上去
    const B = {
      step(now) {
        if (!alive) return;
        const z = H && H.size && H.size(); if (z && (z.w !== view.w || z.h !== view.h || (z.dpr || 1) !== view.dpr)) resize();
        step(now == null ? performance.now() : now, true);
      },
      render(r) { if (!alive || !H) return; if (r && r !== renderer) renderer = r; renderScene(); afterDraw(); },
      cam, scene, active: () => alive && active(),
    };
    function resize() {
      OFF.t = -1e9;
      if (H) { const z = (H.size && H.size()) || { w: window.innerWidth, h: window.innerHeight, dpr: 1 }; view.w = Math.max(1, z.w); view.h = Math.max(1, z.h); view.dpr = z.dpr || renderer.getPixelRatio() || 1; hostH = view.h; }
      else {
        const w = host.clientWidth || 1, h = host.clientHeight || 1, pr = Math.min(window.devicePixelRatio || 1, window.EchoPad ? EchoPad.dpr(opts.dpr || 1.5) : opts.dpr || 1.5), key = w + 'x' + h + '@' + pr;
        hostH = host.clientHeight || 0;
        // 尺寸没变就不重设画布（重设会把画面清空；战场下面的面板变高变矮时 ResizeObserver 会连着叫好几次）
        if (key !== sized) {
          sized = key;
          renderer.setPixelRatio(pr);
          renderer.setSize(w, h, false);
          canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
        }
        view.w = w; view.h = h; view.dpr = pr;
      }
      cam.aspect = view.w / view.h;
      setLayout();
      SW.dirty = true;
      if (!H) placeBackdrop();
      kick();
    }
    // 怪兽现在在画面的哪里（给伤害数字、提示用），相对 host 左上角。按镜头现在看到的算（数字就冒在怪兽身上）；太靠边的往里收一点
    const SP = V(0, 0, 0);
    // 世界的画布和战斗这一层错开多少：两张都铺满屏幕，几乎不变。量一次要先把整页版面排一遍，跟着怪兽走的数字、气泡每帧都来问，所以 250 毫秒才真的量一次
    const OFF = { t: -1e9, x: 0, y: 0 };
    function offNow() { const t = performance.now(); if (t - OFF.t > 250) { OFF.t = t; const a = renderer.domElement.getBoundingClientRect(), b = host.getBoundingClientRect(); OFF.x = a.left - b.left; OFF.y = a.top - b.top; } return OFF; }
    // head = true：头顶外侧那一点（伤害数字用：不压在脸上）
    function screenPos(side, head) {
      const m = M[side]; if (!m) return [0, 0];
      const w = H ? view.w : host.clientWidth || view.w, h = H ? view.h : host.clientHeight || view.h;
      cam.updateMatrixWorld(); SP.copy(m.R.root.position); SP.y += monH(side) * (head ? 1.02 : .62); if (head) SP.addScaledVector(BV.set(1, 0, 0).applyQuaternion(cam.quaternion), (side === 'foe' ? 1 : -1) * m.hw * .62); SP.project(cam);
      let x = (SP.x + 1) / 2 * view.w, y = (1 - SP.y) / 2 * view.h;
      if (SP.z > 1 || !(x === x)) { x = view.w * (side === 'me' ? .3 : .7); y = view.h * .4; }
      if (H) { try { const q = offNow(); x += q.x; y += q.y; } catch (e) { /* 忽略 */ } }
      return [clamp(x, w * .07, w * .93), clamp(y, h * .10, h * .90)];
    }
    // 怪兽现在在画面上占的框 [左, 上, 右, 下]（相对 host，和 screenPos 一样）：伤害数字被挤进它身上时往旁边让（monsters.js 的 popAt）
    function screenBox(side) {
      const m = M[side]; if (!m) return null;
      cam.updateMatrixWorld(); BV.set(1, 0, 0).applyQuaternion(cam.quaternion);
      const r = [1e9, 1e9, -1e9, -1e9];
      for (let i = 0; i < 4; i++) {
        SP.copy(m.R.root.position).addScaledVector(BV, i & 1 ? m.hw : -m.hw); SP.y += i & 2 ? monH(side) : 0; SP.project(cam); if (SP.z > 1) return null;
        const x = (SP.x + 1) / 2 * view.w, y = (1 - SP.y) / 2 * view.h; r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y);
      }
      if (H) { try { const q = offNow(), dx = q.x, dy = q.y; r[0] += dx; r[2] += dx; r[1] += dy; r[3] += dy; } catch (e) { /* 忽略 */ } }
      return r;
    }
    // 战场的大小自己盯着（变了就 resize；整个战斗画面被藏起来 / 再显示出来也是从这里知道的，见 shown）
    const hostRO = window.ResizeObserver ? new ResizeObserver(() => { if (alive && !H) { try { resize(); } catch (e) { /* 忽略 */ } } }) : null;
    function mount(el) {
      host = el;
      if (!H) {
        el.prepend(canvas);
        if (hostRO) { hostRO.disconnect(); hostRO.observe(el); }
      }
      [CUT.el, CUT.ban, FL.el].forEach(d => { if (d && d.parentNode !== el) el.appendChild(d); });   // 已经建好的过场、横幅、闪屏（上一场战斗留下的也算）跟着搬过去
      resize();
    }
    // 接上世界：灯光、地面高低照它的；镜头交给我们
    function attachH() {
      useFx(); clearScreen();
      scene.background = null; scene.fog = null;
      setLight(H.light); bakeGround();
      if (window.BattleSFX && H.surface && H.surface.name) BattleSFX.surface = H.surface.name;
      sun.castShadow = opts.shadows !== false && !!(renderer.shadowMap && renderer.shadowMap.enabled);
      SW.dirty = true;
      try { H.attach(B); } catch (e) { warn('接不上世界', e); }
      stepAt = performance.now(); if (!beat) beat = setInterval(heartbeat, 100);
    }
    const whereNow = () => { const t = sd => TR[sd] && TR[sd].grp.visible ? { x: TR[sd].grp.position.x, z: TR[sd].grp.position.z } : null, m = M.me; return { me: t('me'), foe: t('foe'), pal: m && !m.down && m.R.root.visible ? { x: m.R.root.position.x, z: m.R.root.position.z } : null }; };
    const detachH = () => { if (!H) return; try { H.out = whereNow(); } catch (e) { /* 没有也行：人就直接站回原来的地方 */ } clearScreen(); FXO.mood.k = 0; FXO.bloom = 1; FXO.lights.length = 0; try { if (H.detach) H.detach(B); else if (H.attach) H.attach(null); } catch (e) { /* 世界可能已经没了 */ } };
    // 世界的渲染器重建了（画面丢过）：换到新的上，怪兽、镜头接着。null = 世界没了：自己建一张画布接着打
    function rehost(h) {
      if (!alive) return false;
      if (h && h.renderer) {
        if (H) clearScreen();
        H = h; renderer = h.renderer; beatStop(); glFresh(); attachH(); resize();
        return true;
      }
      if (!H) return true;
      const c = document.createElement('canvas'); c.className = 'b3d';
      let r = null;
      try { r = new T3.WebGLRenderer(Object.assign({ canvas: c }, GLOPT)); } catch (e) { r = null; }
      if (!r || !r.getContext()) return false;
      r.shadowMap.enabled = opts.shadows !== false; r.shadowMap.type = T3.PCFShadowMap; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true; r.info.autoReset = false;
      H = null; canvas = c; renderer = r; glWatch(c); beatStop(); glFresh(); useFx(); bakeGround();
      SELF.key = Q + (opts.shadows !== false ? '+s' : '');
      setEnv(opts.theme); mount(host); last = 0; wake();
      return true;
    }
    const dropBodies = () => SIDES.forEach(s => { dropTrainer(s); if (M[s]) { dropMon(M[s]); M[s] = null; } if (FOOT[s]) FOOT[s].visible = false; });
    // destroy()：这一场战斗结束。怪兽、人、特效、场地、挂在战场里的 DOM 都清掉，循环停下；渲染器和它名下的东西（画布、材质池、着色器、
    // 共用几何体、后期的缓冲）留着、缩到最小，下一场 create() 接着用（见 create 开头的说明）。世界里打的：从世界上摘下来
    function park() {
      if (!alive) return;
      detachH();
      alive = false; cancelAnimationFrame(raf); raf = 0; beatStop(); camTimer = null;
      document.removeEventListener('visibilitychange', onVis);
      if (hostRO) hostRO.disconnect();
      WARM.tok++; warmClear(); WARM.on = false;
      if (WARM.q) { WARM.q = null; warmed = false; }   // 预热没做完：下一场从头再排一遍（已经编译好的很快就过）
      DR.splice(0).forEach(d => d.res());
      SOON.splice(0).forEach(q => { if (q[1]) q[1](); });
      Array.from(naps).forEach(n => { clearTimeout(n.t); n.res(); }); naps.clear();
      dropBodies();
      // 特效物件：结束回调照样调（特效库在里面把自己的材质标成「没在用」、放行等着它的 Promise）
      fx.splice(0).forEach(f => { f.done = true; f.obj.removeFromParent(); if (f.end) { try { f.end(); } catch (e) { /* 忽略 */ } } releaseObj(f.obj); });
      decals.length = 0;
      while (LTS.length) lightOff(0);
      anim.splice(0).forEach(a => a.res());   // 还在等的动画都当完成了（别让放招一直卡着）
      dropBall();
      PP.parts.length = 0; pCount = 0; pLoud = 0; PP.n = 0; PP.geo.setDrawRange(0, 0); PP.pts.visible = false; PP.warm = 0;
      // 场景里只留常驻的（灯、场地的空壳、粒子、脚下的影子、影子片）：还在飞的弹道（fly 里的物件不归 addFx 管）之类全部拿掉、释放，不留到下一场
      const feetM = Object.keys(FOOT).map(k => FOOT[k]);
      scene.children.slice().forEach(o => { if (o !== env && o !== PP.pts && o !== PAD.m && o !== LOCK && !o.isLight && o !== sun.target && !feetM.includes(o)) { scene.remove(o); releaseObj(o); } });
      clearEnv();
      if (scene.background && scene.background.dispose) scene.background.dispose();
      scene.background = null;
      if (canvas) canvas.remove();
      if (FL.el) { FL.el.style.opacity = '0'; FL.el.remove(); }
      if (CUT.el) CUT.el.remove(); if (CUT.ban) CUT.ban.remove(); CUT.zs.splice(0).forEach(z => z.remove()); CUT.run = CUT.banRun = null; FL.on = false;
      host = PARK_HOST; opts = Object.assign({}, opts, { world: null });
      // 占显存的大块缩到最小：画布、后期的缓冲、阴影贴图（下一场 resize 时按新战场的大小重建）。世界的渲染器、后期不归我们管
      try {
        if (!H) { renderer.setSize(1, 1, false); postReset(); }
        sized = '';
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      } catch (e) { /* 忽略 */ }
      if (PARKED && PARKED !== SELF) PARKED.kill();   // 同时只留一个
      PARKED = SELF;
    }
    // 接手上一场留下来的画面：这一场的状态全部从头来。画面丢了（留着的时候系统收回了显存）就不要了，返回 null 让 create 新建
    function revive(h, o) {
      try {
        o = o || {};
        const nh = o.world && o.world.renderer ? o.world : null;
        if (alive || !!nh !== !!H) return null;
        if (nh) { if (nh.renderer !== renderer) { renderer = nh.renderer; glFresh(); } H = nh; }
        const gl = renderer.getContext();
        if (!gl || gl.isContextLost()) return null;
        opts = o; readOpts(); kit.RM = RM; kit.CINE = CINE;
        alive = true; raf = 0; last = 0; nextDraw = 0; drawAt = 0; wasAct = true; monT = 0; UT.value = 0; GL.lost = 0;
        M.me = M.foe = null; PREP = null; decals.length = 0; ACT = null; TURNS = null; BUSY = 0; setRate(1);
        FL.on = false; FL.times.length = 0; trauma = 0; moveShakes = 0; SM = null; BB = null; FZ = 0; LVQ.me = LVQ.foe = 0;
        shot = null; punch = null; camTimer = null; introDone = false; showing = false; INS.cur.fill(0); INS.a.fill(0); INS.b.fill(0); INS.rest.fill(0); INS.ms = 0;
        MD.k = MD.a = MD.b = 0; MD.end = 0; MD.upAt = -9999; MD.dirty = true; SW.t = 0; SW.dirty = true;
        useFx(); clearScreen();
        CUT.run = CUT.banRun = null; CUT.sp = '';
        Object.assign(stats, { peak: 0, flashes: 0, flashSkipped: 0, over: 0, move: null, drawn: 0 });
        WARM.on = !warmed;
        document.addEventListener('visibilitychange', onVis);
        if (H) attachH(); else setEnv(opts.theme);
        mount(h);
        camReset();
        wake();
        return api;
      } catch (e) { warn('接着用上一场的 3D 画面出错，重新建', e); return null; }
    }
    // 开战那一刻镜头放在默认机位（没放开场运镜就直接是它）
    function camReset() { homePose(0, elBase(), CAM); copyPose(cur, CAM); HP.d = CAM.pos.distanceTo(CAM.look); }
    // 彻底释放（画质换了、留着的画面丢了）：显存全部还掉，挂在画布上的监听摘掉。世界的渲染器不动，只还自己的几何体、材质、贴图
    function kill() {
      if (alive) park();
      if (PARKED === SELF) PARKED = null;
      if (kit && kit.fxDispose) { try { kit.fxDispose(); } catch (e) { /* 忽略 */ } }
      PP.geo.dispose(); PP.mat.dispose();
      atlas.dispose();
      Object.keys(GEO).forEach(k => GEO[k].dispose());
      Object.keys(MP).forEach(k => MP[k].all.forEach(m => m.dispose()));
      Object.keys(FOOT).forEach(k => FOOT[k].material.dispose());
      Object.keys(DEPTHW).forEach(k => { DEPTHW[k].dispose(); delete DEPTHW[k]; });
      if (GM) GM.dispose();
      LINES.forEach((m, k) => { if (k !== m) m.dispose(); }); LINES.clear();
      if (PAD.m) { PAD.m.geometry.dispose(); PAD.m.material.dispose(); }
      if (GTEX) { if (GND.uHgt.value === GTEX) GND.uHgt.value = null; GTEX.dispose(); }
      LOCK.geometry.dispose(); LOCK.material.dispose();
      if (RT1) RT1.dispose(); if (noTex) noTex.dispose();
      postDrop();
      ribAll.forEach(g => g.dispose());
      if (CUT.ro) { CUT.ro.disconnect(); CUT.ro = null; }
      if (!H) {
        glUnwatch(canvas);
        renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* 忽略 */ }
        canvas.remove();
      }
    }
    // ---------- 预热（FX_SPEC §7.1）：开场那几秒里，把放招要用的东西摊到很多帧里准备好，第一次放招就不卡 ----------
    // 以前只在第一帧画完后一口气编译几种着色器（那一帧卡一下），而且漏了不少。漏掉的都是第一次用到时现做，那一帧要 60–170 毫秒（手机速度）：
    //   双面的卡通材质（叶子、花瓣、羽毛）、特效库自己的着色器（水、龙卷风）、按名字缓存的几何体、大招过场的 DOM（第一次排版 + 字体）和速度线贴图、音效的噪音表。
    // 现在排成一串小步骤（WARM.q），每帧只做几毫秒：
    //   返回物件的步骤 → renderer.compileAsync 编译它的着色器（显卡驱动在后台线程编译，不占主线程；高画质再对着发光后期的离屏缓冲、用替身材质编译一份）
    //                   → 编译好了，缩得很小真的画一帧，高画质再画一帧让它进发光后期（着色器「第一次真的用」时显卡还要再做一部分工作，
    //                     一帧里只让一个新程序第一次上场，主线程就不用停下来等，见 monPredraw 的说明）→ 收走；
    //   不返回东西的步骤 → 只是把东西建好（几何体、DOM、音效）。
    // 特效库用 BattleFX.warm.push(kit => 物件 / 物件数组 / 不返回) 登记自己的步骤（自己的着色器材质、kit.geo 的几何体）。
    // 预热期间 WARM.on = true（画面按每秒 60 帧走，早点做完，一般不到 1 秒）；中途开始放招也没关系：还没准备好的照旧现做
    // q 还没做的步骤、wait 在等编译的物件数、ready 编译好了等着画的、cur 正在画的那一个 { o, stage 0 只进正常画面 / 1 也进发光后期, glow }
    const WARM = { on: true, q: null, wait: 0, ready: [], cur: null, tok: 0 };
    function warmClear() { WARM.ready.splice(0).forEach(warmDrop); if (WARM.cur) { warmDrop(WARM.cur.o); WARM.cur = null; } }
    const WARM_MS = 4;   // 每帧最多花多少毫秒起新的步骤
    function warmStart() {
      const q = [], sphG = () => geo('sph14', () => new T3.SphereGeometry(1, 14, 10)), mesh = (g, m) => new T3.Mesh(g, m);
      WARM.tok++;
      warmClear();
      // 先做出场要用的（冲击波、光束、粒子、柔光、命中星），再做别的
      const first = ['shock', 'glow', 'star'];
      first.forEach(k => q.push(() => quad(k, true)));
      q.push(() => mesh(beamGeo(), beamMat()));
      q.push(() => PP.pts);
      Object.keys(QUAD_FS).forEach(k => { if (!first.includes(k)) q.push(() => quad(k, true)); });
      // 带子：写一小段亮度为 0 的进去（一个三角形都不画的话，显卡驱动不会真的为它编译）
      q.push(() => { const g = ribGet(), st = { v: 0, ix: 0 }; ribLine(g, st, [0, 0, 0, 0, .5, 0], 2, .5, .5, 0, 0); ribDone(g, st); return mesh(g, ribMat('#ffffff', '#ffffff', 8)); });
      q.push(() => mesh(sphG(), glowMat('#ffffff')));
      [null, { transparent: true }, { side: T3.DoubleSide }, { transparent: true, side: T3.DoubleSide }].forEach(o => q.push(() => mesh(sphG(), toonMat('#ffffff', o))));
      if (!H && toRT()) q.push(postWarm);
      q.push(cutWarm, sfxWarm, shellGeo);
      (BFX().warm || []).forEach(fn => q.push(() => fn(kit)));
      WARM.q = q; WARM.on = true;
    }
    // 每帧画完以后调：刚画过的那一个收走 → 没有在画的就从编译好的里拿一个放进场景（下一帧画）→ 起新的步骤
    function warmTick() {
      if (WARM.cur) { warmDrop(WARM.cur.o); WARM.cur = null; }
      if (WARM.ready.length) {
        const o = WARM.ready.shift();
        if (o === PP.pts) PP.warm = 2; else scene.add(o);
        WARM.cur = { o };
      }
      const t0 = performance.now();
      while (WARM.q.length && WARM.wait < 4 && performance.now() - t0 < WARM_MS) {
        let r = null;
        try { r = WARM.q.shift()(); } catch (e) { warn('预热出错', e); }
        if (r) (Array.isArray(r) ? r : [r]).forEach(warmCompile);
      }
      if (!WARM.q.length && !WARM.wait && !WARM.ready.length && !WARM.cur) { WARM.q = null; WARM.on = false; }
    }
    function warmDrop(o) { if (o === PP.pts) return; o.removeFromParent(); releaseObj(o); }
    // 编译一个物件的着色器；编译好了进 WARM.ready
    function warmCompile(o) {
      if (!o || !o.isObject3D) return;
      const tok = WARM.tok, own = o !== PP.pts;
      if (own) { o.scale.setScalar(.001); o.position.y = -3; }   // 缩得很小、放到地面下面：画的时候看不见
      o.traverse(q => { q.frustumCulled = false; });
      WARM.wait++;
      const fin = () => { WARM.wait--; if (alive && tok === WARM.tok) WARM.ready.push(o); else if (own) releaseObj(o); };
      let p = null;
      try { p = compileA(o, cam, scene); } catch (e) { warn('预编译特效着色器出错', e); }
      Promise.resolve(p).then(fin, fin);
    }
    // 自己的后期（提亮、模糊、合成）：在后台编译。提亮、模糊画进离屏缓冲，合成画到屏幕
    function postWarm() {
      try {
        postMats();
        const r0 = renderer.getRenderTarget(), go = (m, rt) => { PT.q.material = m; renderer.setRenderTarget(rt); const p = renderer.compileAsync && renderer.extensions.has('KHR_parallel_shader_compile') ? renderer.compileAsync(PT.sc, PT.cam) : null; if (p && p.catch) p.catch(() => {}); };
        try { go(PT.bright, rt1()); go(PT.blur, rt1()); go(PT.comp, null); } finally { renderer.setRenderTarget(r0); pinPrograms(); }
      } catch (e) { warn('预编译后期的着色器出错', e); }
    }
    function cutWarm() {
      if (!host || !host.isConnected) return;
      const el = cutDom();
      if (el.parentNode !== host) host.appendChild(el);
      const bn = banDom();
      if (bn.parentNode !== host) host.appendChild(bn);
      if (CUT.run || CUT.banRun || CUT.pre) return;
      // 再让浏览器真的把它们画几帧（透明度 0.004，看不见）：这些样式（描边的字、模糊阴影、渐变、立绘的白边滤镜）第一次显示时，
      // 合成器要现编译自己的着色器，那一帧会晚出来 0.1 秒左右（主线程不忙，是显卡那边在等）；先画过一遍就不会了。画完藏回去
      CUT.pre = true;
      if (!CUT.nb.textContent) { CUT.nb.textContent = 'Echo'; CUT.ns.textContent = '回声'; }
      const b = bn.querySelector('b'), sm = bn.querySelector('small');
      if (!b.textContent) { b.textContent = 'Echo'; sm.textContent = '回声'; }
      if (!CUT.img.getAttribute('src')) CUT.img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';   // 1×1 透明图：让立绘的滤镜也跑一遍
      el.style.opacity = bn.style.opacity = '0.004';
      el.style.visibility = bn.style.visibility = '';
      drawn(4).then(() => { if (!CUT.run) el.style.visibility = 'hidden'; if (!CUT.banRun) bn.style.visibility = 'hidden'; });
    }
    // 音效：AudioContext、噪音表、波形表先建好（设置里关了音效就不建），第一招的蓄力声不用现做
    function sfxWarm() {
      try {
        if (opts.sfx && opts.sfx() === false) return;
        const S = window.BattleSFX;
        if (!S || !S.warm) return;
        const ts = opts.types && opts.types.length ? opts.types : [M.me, M.foe].reduce((a, m) => a.concat((m && m.sp && m.sp.types) || []), []);
        S.warm({ types: ts.length ? ts : undefined, surface: stageObj.name });
      } catch (e) { /* 音效出错不影响画面 */ }
    }
    if (H) attachH(); else setEnv(opts.theme);
    mount(host);
    camReset();
    wake();
    const api = {
      intro, setEnv: t => { opts.theme = t; if (!H) setEnv(t); }, setMon, enter, attack, hit, faint, heal, status, buff, levelUp, catchThrow, wobble, sealed, breakOut, removeBall, screenPos, screenBox, mount, resize, destroy: park,
      // 合同 §3.4：在世界里打、换世界、界面盖住多少、训练师、加快、放招时让出整屏、轮到谁
      get live() { return !!H; }, rehost, frame: frameIns, setTrainer, cue, hurry, show, finale, act: s => { ACT = s === 'me' || s === 'foe' ? s : null; kick(); }, turn, active,
      kit, quality: Q, compileAll: () => compileA(scene, cam),
      // 调试 / 工具用：粒子数和峰值、特效物件数、闪屏次数、显存对象数、着色器程序数
      // warm：开场预热还没做完；pace：现在每秒画几帧（没东西在动时 30，否则 60）；drawn：一共画了多少帧；calls / tris：战斗这一遍的绘制次数、三角形
      fxStats: () => ({ parts: pCount, peak: stats.peak, fx: fx.length, anim: anim.length, flashes: stats.flashes, flashSkipped: stats.flashSkipped, over: stats.over, lights: LTS.length, move: stats.move, mem: Object.assign({}, renderer.info.memory), programs: renderer.info.programs ? renderer.info.programs.length : 0, warm: WARM.on, pace: wasAct ? 60 : 30, drawn: stats.drawn, shadows: stats.shadows, calls: stats.calls, tris: stats.tris, live: !!H }),
      // 着色器程序清单（查「哪一招现编译了哪个程序」用）：[名字, 用的次数, 缓存键的长度和校验]
      glPrograms: () => (renderer.info.programs || []).map(p => { let h = 0; const k = String(p.cacheKey || ''); for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return [p.name, p.usedTimes, k.length + ':' + (h >>> 0).toString(36), k]; }),
      fxReset: () => { stats.peak = pCount; stats.flashes = stats.flashSkipped = stats.over = 0; },
      fxIdle: () => !fx.length && !pCount && !FL.on && !anim.length && !CUT.run && !CUT.banRun,
      get canvas() { return canvas; }, get camBusy() { return !!(shot || punch); },
      glInfo: () => ({ lost: !!GL.lost, n: GL.n }),   // 画面丢过几次、现在是不是丢着（测试 / 诊断用）
      // 看构图用（tools/battle/live.html）：每只怪兽现在在屏幕上占的框（像素）、露出来的那一块、镜头
      probe: () => {
        const box = s => { const m = M[s]; if (!m) return null; const f = focal(cam.fov), p = V(0, 0, 0); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; BV.set(1, 0, 0).applyQuaternion(cam.quaternion); for (let i = 0; i < 4; i++) { p.copy(m.R.root.position).addScaledVector(BV, i & 1 ? m.hw : -m.hw); p.y += i & 2 ? m.hgt : 0; p.project(cam); const x = (p.x + 1) / 2 * view.w, y = (1 - p.y) / 2 * view.h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1].map(v => Math.round(v)); };
        return { me: box('me'), foe: box('foe'), free: [INS.cur[3], INS.cur[0], view.w - INS.cur[1], view.h - INS.cur[2]].map(v => Math.round(v)), w: view.w, h: view.h, fov: cam.fov, pos: cam.position.toArray().map(v => +v.toFixed(2)), shot: shot ? shot.name || 'old' : '', sway: [SW.c, SW.amp, SW.az || 0].map(v => +(v / RAD).toFixed(1)), mood: MD.k, calls: stats.calls, tris: stats.tris };
      },
    };
    const SELF = { key: KEY, revive, kill, api };
    return api;
  }

  // ---------- 先打一场看不见的（2026-12-17） ----------
  // 第一次在原地打，人、怪兽、出场的光都是第一次画：显卡现编译着色器，主线程停下来等（这台电脑上一共半秒，手机更久），正好是镜头甩出去的那一下。
  // 所以进了大地图、没事的时候先悄悄打一场：画进一块 8×8 的离屏缓冲，人和怪兽都上场一次，做完收起来（park），真的开战直接接着用。
  // H 是世界给的假场地（world3d-battle.js 的 lend），o：{ quality, shadows, dpr, theme, look 主角的造型, sps [自己的怪兽, 对手的], sfx }
  let QUIET = null;
  function warmUp(H, o) {
    if (!H || !H.renderer || QUIET) return null;
    const T3 = window.THREE, r = H.renderer, t0 = performance.now(), w = { H, stop: null, done: null };
    let B = null, b = null, rt = null, id = 0, loud = true, at = 0, fin = null;
    w.done = new Promise(res => { fin = res; });
    w.stop = () => { if (QUIET !== w) return; QUIET = null; clearInterval(id); if (veil) veil.forEach(x => { x.visible = true; }); try { if (b) b.destroy(); } catch (e) { /* 收不干净也不影响开战 */ } if (rt) rt.dispose(); fin(); };
    H.attach = x => { B = x; return true; };
    QUIET = w;
    // 第一次画的东西一样一样地露出来（40 毫秒一样）：着色器编译好了，第一次真的用它画显卡还要停几十毫秒，挤在一帧里就看得出来
    let veil = null;
    const reveal = () => {
      if (!veil) { veil = []; B.scene.traverse(x => { if ((x.isMesh || x.isPoints) && x.visible) { let p = x.parent, own = false; while (p) { if (!p.visible) own = true; p = p.parent; } if (!own) { veil.push(x); x.visible = false; } } }); }
      const x = veil.shift(); if (x) x.visible = true;
    };
    const tick = () => {
      if (document.hidden) return;
      const gl = r.getContext(); if (!gl || gl.isContextLost() || performance.now() - t0 > 14000) { w.stop(); return; }
      const t = r.getRenderTarget(), ac = r.autoClear, sh = r.shadowMap.needsUpdate;
      try {
        B.step(performance.now()); if (!veil || veil.length) reveal(); r.setRenderTarget(rt); B.render(r);
        if (!at && !b.fxStats().warm) { at = performance.now(); loud = false; b.enter('foe').catch(() => {}); b.enter('me', true).catch(() => {}); }   // 特效都备好了：两只都出场一次（不出声）
      } catch (e) { w.stop(); } finally { r.setRenderTarget(t); r.autoClear = ac; r.shadowMap.needsUpdate = sh; }
      if (at && performance.now() - at > 2200) w.stop();
    };
    try {
      // 画板要和真打的时候一模一样（颜色格式、抗锯齿几倍、深度图）：苹果的显卡按「着色器 × 画板格式」现编，格式不一样这一场就白预热了——
      // 2026-12-26 老板的 iPhone「对战画面非常卡」：以前画进一块普通的 8×8，出场和第一次放招那 22 种全部在开打以后又编了一遍
      rt = (H.target && H.target()) || new T3.WebGLRenderTarget(8, 8);
      b = create(document.createElement('div'), Object.assign({}, o, { world: H, sfx: () => loud && (!o.sfx || o.sfx() !== false) }));
      if (!b || !B) { w.stop(); return null; }
      b.setTrainer('me', o.look); (o.sps || []).slice(0, 2).forEach((sp, i) => b.setMon(i ? 'foe' : 'me', sp, true));
      // 场景里有的先让显卡在后台编译好，再开始画——不然只是把卡的那一下挪到走路的时候
      const go = () => { if (QUIET === w && !id) id = setInterval(tick, 40); };
      const low = H.tier === 'low', go2 = () => { if (low) w.stop(); else go(); };   // 省电档直接画到屏幕上，颜色换算不一样：画进离屏缓冲反而多编译一套没用的，只在后台编译
      setTimeout(() => { if (QUIET === w) Promise.resolve(b.compileAll()).then(go2, go2); }, 400); setTimeout(go2, 5000);   // 晚一点：人的模型是下一拍才换上的
    } catch (e) { w.stop(); return null; }
    return w;
  }

  // release()：把留着没在用的那个 3D 画面彻底释放（平时不用调；换成 2D 流畅模式、测试里要看显存有没有还干净时用）
  // POST：屏幕级特效（扭曲、径向模糊、色差、淡色）的 GLSL 和往 uniform 里填的函数，世界的后期可以直接拿去用（合同 §3.1 的 H.fx）
  window.Battle3D = { create, warmUp, TYPE_COL, QUAL, CAP, POST: { GLSL: FXP_GLSL, uniforms: fxUniforms, pack: packFx }, release() { if (PARKED) { const p = PARKED; PARKED = null; p.kill(); } }, get parked() { return !!PARKED; } };
})();
