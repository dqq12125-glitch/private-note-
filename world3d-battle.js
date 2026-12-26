// 回声岛 · 在原地打（对战第三版，2026-12-17）：把大地图的 3D 世界借给战斗用。接口见 tools/battle/BATTLE.md §3
//
// 户外（world3d-open.js）和屋里（world3d-in.js）的渲染器共用这一份：
//   uniforms(T3)          着色器里要用的一组数，渲染器放进自己那组公用的数里，每种材质从一开始就接上——开战的时候只改数，不重新编译
//   GLSL                  几段现成的着色器：场地、挡住镜头的东西、草往外倒、变暗、特效的光、后期（扭曲 / 径向模糊 / 色差 / 满屏淡色）
//   findSpot(地图的样子, 要求)  在主角附近挑一块能打的地方（纯函数，不碰画面，tools/battle/spots.js 拿它把每张地图查一遍）
//   create(ctx)           管一场战斗从开到收：begin(o) → H（给 battle3d.js 的那一份），每帧 step → aim → fx → paint
//   enabled()             要不要在原地打（开关在 localStorage['echo-live']）
//
// 坐标：战斗坐标的原点在两只怪兽正中的地面，+x 从自己指向对手，+z 朝平常的镜头那一边，一单位 = 世界里 s 格。
//   世界 x = 中心 x + s · (x cosθ + z sinθ)，世界 z = 中心 z + s · (z cosθ − x sinθ)，θ = H.yaw。
// 世界镜头 = 这个变换 × 战斗镜头，near / far 乘上 s，投影矩阵的别的数照抄 → 两遍画出来的深度值一模一样，能直接比远近
(function (root) {
  'use strict';
  const PI = Math.PI;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  const STAND = 1.75;           // 两只怪兽各站在离中心多远（战斗坐标）
  const LN = 32, LSPAN = 12;    // 地面找平的那张小图：多少格 × 多少格，盖住多宽（世界里的格）
  const LMAX = .38;             // 最多抬高 / 压低多少
  const NEARW = .25;            // 世界镜头的近平面

  // ---------- 着色器里要用的数 ----------
  const NAMES = ['uArC', 'uArX', 'uArW', 'uArL', 'uArS', 'uArG', 'uArH', 'uArM', 'uArMs', 'uArLp', 'uArLc', 'uArN', 'uArP'];
  function uniforms(T3) {
    const V4 = (a, b, c, d) => new T3.Vector4(a || 0, b || 0, c || 0, d || 0);
    const data = new Uint8Array(LN * LN * 4).fill(127), tex = new T3.DataTexture(data, LN, LN, T3.RGBAFormat);
    tex.minFilter = tex.magFilter = T3.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    return {
      uArC: { value: V4(0, 0, 0, 0) },                     // 场地中心 x、地面高度、z、开了多少（0 平常 … 1 全开）
      uArX: { value: V4(1, 0, 1.75, 1) },                  // 自己 → 对手的方向（x, z）、半场多长（世界）、s
      uArW: { value: V4(0, -1, 0, .25) },                  // 镜头 → 场地的水平方向（x, z）、近处那只怪兽前面一点离镜头多远、脚边的过渡
      uArL: { value: V4(0, 0, 0, 1) },                     // 那个距离上：左边界、右边界、脚下多高、左右的过渡
      uArS: { value: [V4(), V4(), V4()] },                 // 三圈往外跑的浪：中心 x、z、跑到多远了、多强
      uArG: { value: V4(0, 0, 0, 0) },                     // 一阵风：往哪吹（x, z，长短 = 多强）；w 挡镜头的人藏多少
      uArH: { value: tex },                                // 地面找平
      uArM: { value: V4(0, 0, 0, 0) },                     // 变暗：染成什么颜色、多少
      uArMs: { value: V4(0, 0, 0, 0) },                    // 天空染成什么颜色
      uArLp: { value: [V4(0, 0, 0, 1), V4(0, 0, 0, 1), V4(0, 0, 0, 1)] },   // 特效的光：在哪、照多远
      uArLc: { value: [V4(), V4(), V4()] },                // 特效的光：颜色 × 强度
      uArN: { value: 0 },                                  // 现在有几盏
      uArP: { value: V4(1e4, 1e4, 1e4, 1e4) },             // 主角、正在打的训练师站在哪（x、z、x、z）：他们不跟着别人一起淡掉（战斗自己的人接上以后整个藏起来）
    };
  }
  const bind = (u, U) => { NAMES.forEach(n => { u[n] = U[n]; }); return u; };

  // ---------- 着色器 ----------
  const GLSL = {};
  // 顶点、片元都要的：离场地那条线多远（战斗单位）；这一点挡不挡镜头看两只怪兽（把它投到近处那只前面一点的平面上，落在两只怪兽那一块里就是挡着）
  const BASE = 'uniform vec4 uArC; uniform vec4 uArX; uniform vec4 uArW; uniform vec4 uArL;\n' +
    'float arSeg(vec2 p) { vec2 q = p - uArC.xz; float t = clamp(dot(q, uArX.xy), -uArX.z, uArX.z); return length(q - uArX.xy * t) / uArX.w; }\n' +
    'float arBlk(vec3 p) { vec2 q = p.xz - cameraPosition.xz; float d = dot(q, uArW.xy); if (d > uArW.z) return 0.0; float k = uArW.z / max(d, 0.15); float l = dot(q, vec2(-uArW.y, uArW.x)) * k; float h = cameraPosition.y + (p.y - cameraPosition.y) * k;\n' +
    '  l += (sin(h * 3.1 + uArL.x) * 0.5 + sin(h * 7.3)* 0.28 + sin(h * 1.3) * 0.5) * 0.2 * uArX.w; h += (sin(l * 2.3) + sin(l * 5.9) * 0.5) * 0.05 * uArX.w;\n' +   // 边上歪歪扭扭的，像化开的，不是一刀切
    '  vec2 e = vec2(max(uArL.x - l, l - uArL.y) / uArL.w + 0.5, (uArL.z + 0.08 - h) / (uArL.w * 0.7) + 0.5); e = max(e, 0.0); return (1.0 - smoothstep(0.2, 0.9, length(e))) * smoothstep(0.0, 0.25, uArW.z - d); }\n' +
    // 不管多高，只看左右：落在镜头到两只怪兽那个扇形里
    'float arSide(vec3 p) { vec2 q = p.xz - cameraPosition.xz; float d = dot(q, uArW.xy); if (d > uArW.z + 0.3) return 0.0; float l = dot(q, vec2(-uArW.y, uArW.x)) * uArW.z / max(d, 0.15); return smoothstep(uArL.x - uArL.w, uArL.x, l) * (1.0 - smoothstep(uArL.y, uArL.y + uArL.w, l)) * smoothstep(-0.3, 0.1, uArW.z - d); }\n';
  // 往外跑的浪经过这里：xy = 往哪推、推多少，z = 浪有多大（浪头往外推，后面跟着一道往回弹的）
  const SHOCK = 'uniform vec4 uArS[3];\n' +
    'vec3 arShock(vec2 p) { vec3 r = vec3(0.0); for (int i = 0; i < 3; i++) { vec4 s = uArS[i]; if (s.w <= 0.0) continue; vec2 q = p - s.xy; float d = length(q); float e = (d - s.z) / (0.5 + s.z * 0.09); float f = exp(-e * e) - 0.5 * exp(-(e + 1.9) * (e + 1.9)) + 0.2 * exp(-(e + 3.6) * (e + 3.6)); r += vec3(q / max(d, 0.05) * f, abs(f)) * s.w; } return r; }\n';
  GLSL.vpars = BASE +
    'uniform vec4 uArG; uniform vec4 uArP; uniform sampler2D uArH;\n' +
    // 地面找平：场地那一小片抬高 / 压低一点点，变成平的（地面、草、小东西一起动）
    'float arLift(vec2 p) { vec2 q = (p - uArC.xz) * ' + (1 / LSPAN).toFixed(6) + '; if (max(abs(q.x), abs(q.y)) > 0.48) return 0.0; return (texture2D(uArH, q + 0.5).r * 255.0 - 127.0) * ' + (LMAX / 127).toFixed(6) + ' * uArC.w; }\n' +
    SHOCK +
    // 长在地上的矮东西（根在 p、有多高）夹在镜头和怪兽的脚中间：最多能留几成高，免得挡住
    'float arLow(vec3 p, float tall) { vec2 cq = p.xz - cameraPosition.xz; float cd = dot(cq, uArW.xy); if (cd > uArW.z || cd < -0.4) return 1.0; float k = uArW.z / max(cd, 0.3), l = dot(cq, vec2(-uArW.y, uArW.x)) * k; float w = smoothstep(uArL.x - uArL.w * 2.0, uArL.x, l) * (1.0 - smoothstep(uArL.y, uArL.y + uArL.w * 2.0, l));\n' +
    '  float hm = (mix(cameraPosition.y, uArC.y, max(cd, 0.0) / uArW.z) - p.y) * 0.72 + 0.05; return mix(1.0, clamp(hm / tall, 0.0, 1.0), w); }\n' +
    // 一棵树（树根在哪、树冠多宽）挡不挡；站在场地里的也算
    'float arRoot(vec2 p, float rad) { float a = 1.0 - smoothstep(0.75 + rad / uArX.w, 1.25 + rad / uArX.w, arSeg(p)); vec2 q = p - cameraPosition.xz; float d = dot(q, uArW.xy); a = max(a, 1.0 - smoothstep(1.5 + rad, 2.2 + rad, length(q)));\n' +
    '  if (d < uArW.z + rad * 0.5) { float k = uArW.z / max(d, 0.7); float l = dot(q, vec2(-uArW.y, uArW.x)) * k; float w = rad * k; a = max(a, smoothstep(uArL.x - w - uArL.w * 0.6, uArL.x - w * 0.8, l) * (1.0 - smoothstep(uArL.y + w * 0.8, uArL.y + w + uArL.w * 0.6, l)) * smoothstep(-rad, 0.0, d)); }\n' +
    '  return smoothstep(0.4, 0.6, a) * min(1.0, uArC.w * 2.2); }\n' +
    // 平常给主角让路的那条道（老的规矩）还留几成：两套换手的时候有一段重叠，树不会中间露一下
    'float arOld() { return clamp((1.0 - uArC.w) * 2.2, 0.0, 1.0); }\n' +
    // 看热闹的人离两只怪兽远一点（贴着身后站着，看起来像粘在怪兽头上）
    'float arPerson(vec2 p) { return min(length(p - uArP.xy), length(p - uArP.zw)) < 0.45 ? 0.0 : max(max(arRoot(p, 0.3), (1.0 - smoothstep(2.5, 2.8, arSeg(p))) * min(1.0, uArC.w * 2.2)) * uArG.w, (1.0 - smoothstep(2.4, 3.2, length(p - cameraPosition.xz))) * min(1.0, uArC.w * 6.0)); }\n';   // 收摊时人先回来，可镜头飞回去的路上贴着脸的还是藏着
  // 草：接在「缩回地里」后面。场地里剪短（长草剪得多），往外慢慢长回来；夹在镜头和怪兽脚之间的压到视线下面；岩壁顶上挡着的缩没
  GLSL.grass = 'if (uArC.w > 0.0) { float ad = arSeg(ip.xz) + (ic.r - 0.5) * 0.8; float lo = mix(1.0, mix(0.50, 0.17, tallK), 1.0 - smoothstep(1.0, 3.3, ad));\n' +
    '  lo = min(lo, arLow(ip.xyz, mix(0.36, 0.66, tallK) * isc));\n' +
    '  lo = mix(1.0, lo, uArC.w); transformed *= vec3(mix(1.0, lo, 0.4), lo, mix(1.0, lo, 0.4)); if (lo < 0.1) transformed *= lo * 10.0; }';
  // 草被浪推倒、被风压弯（hy = 这一点离地多高）；浪头经过时草尖亮一下
  GLSL.grassMove = '{ vec3 ss = arShock(ip.xz); float gk = length(uArG.xy); oW.xz += ss.xy * hy * 1.5 + uArG.xy * hy * (1.0 + 0.25 * fl); oW.y -= (ss.z * 0.5 + min(gk, 1.0) * 0.34) * hy; vGust += (ss.z * 0.85 + min(gk, 1.0) * 0.22) * aB.x * aB.x; }';
  // 树、花跟着晃（wy = 离地多高）
  GLSL.windMove = '{ vec3 ss = arShock(ip.xz); oW.xz += (ss.xy * 0.10 + uArG.xy * 0.085 * (1.0 + 0.35 * sin(uTime * 7.0 + ph))) * wy; }';
  // 小花、石子：场地里缩没
  GLSL.small = 'if (uArC.w > 0.0) { float sm = min(smoothstep(1.0, 1.9, arSeg(ip.xz)), min(smoothstep(0.35, 0.8, arLow(ip.xyz, 0.6)), smoothstep(0.9, 1.7, length(ip.xz - cameraPosition.xz)))); transformed *= mix(1.0, sm, uArC.w); }';
  // 片元：挡住的、落在场地里的东西用网点淡掉。岩壁（fcutRock）只淡挡住怪兽的那一截，墙脚留着；别的东西（牌子、栅栏、小喷泉）整个淡掉，不留半截木桩
  const fcut = blk => '  if (uArC.w > 0.0) { float ah = smoothstep(uArC.y + 0.02, uArC.y + 0.06, vWp.y); float ab = ' + blk + '; ab = max(ab, (1.0 - smoothstep(0.85, 1.35, arSeg(vWp.xz))) * ah); ab = smoothstep(0.4, 0.62, ab) * uArC.w; if (ab > 0.03 && bayer4(gl_FragCoord.xy + 1.0) < ab) discard; }';
  GLSL.fcut = fcut('arSide(vWp) * ah'); GLSL.fcutRock = fcut('arBlk(vWp)');
  GLSL.fpars = BASE + 'uniform vec4 uArM; uniform vec4 uArMs; uniform vec4 uArLp[3]; uniform vec4 uArLc[3]; uniform float uArN;\n' +
    // 变暗：世界的颜色压下去、染上一点颜色；sky = 1 的用天空那个颜色。战斗自己的东西不走这里，所以还是亮的
    'vec3 arMood(vec3 c, float sky) { if (uArM.w <= 0.0) return c; float l = dot(c, vec3(0.3, 0.59, 0.11)); vec3 d = mix(c * 0.15 + uArM.rgb * (l * 0.42 + 0.012), c * 0.05 + uArMs.rgb * (0.16 + 0.85 * l), sky); float k = uArM.w; return mix(c, d, k * (2.0 - k)); }\n' +
    // 特效的光照在世界上（n：世界坐标里的法线）
    'vec3 arLit(vec3 p, vec3 n) { vec3 s = vec3(0.0); for (int i = 0; i < 3; i++) { vec3 c = uArLc[i].rgb; if (c.r + c.g + c.b <= 0.0) continue; vec3 d = uArLp[i].xyz - p; float l2 = dot(d, d), r = uArLp[i].w; float a = max(0.0, 1.0 - l2 / (r * r)); s += c * a * a * (0.4 + 0.6 * max(0.0, dot(n, d / sqrt(l2 + 0.01)))); } return s; }\n';
  // 接在雾后面（toon 材质：diffuseColor、normal 都有）
  GLSL.fend = '  gl_FragColor.rgb = arMood(gl_FragColor.rgb, 0.0); if (uArN > 0.5) gl_FragColor.rgb += (diffuseColor.rgb * 0.92 + 0.03) * arLit(vWp, inverseTransformDirection(normal, viewMatrix));';

  // 水面：浪经过的地方一圈白沫、水面歪一下（n = 水面的法线，p = 世界的 x、z）
  GLSL.waterPars = SHOCK;
  GLSL.waterN = '  vec3 arS3 = arShock(p); n = normalize(n + vec3(arS3.x, 0.0, arS3.y) * 0.9); float arF = smoothstep(0.2, 0.75, arS3.z) * 0.8;';

  // 后期：接在世界自己的那一遍满屏后期里（户外、屋里共用）。uFx = 0 的时候一点都不多算
  GLSL.post = 'uniform float uFx; uniform vec4 uFxD[4]; uniform float uFxR[4]; uniform vec4 uFxB; uniform vec4 uFxV; uniform vec3 uFxA;\n' +   // uFxB：径向模糊的中心、多强、色差；uFxV：满屏淡色；uFxA：宽高比、时间、没用
    // 画面这一点往哪挪：一圈冲击波（像透过一圈水）、一团热浪（细细地晃）
    'vec2 fxWarp(vec2 uv) { vec2 o = vec2(0.0); for (int i = 0; i < 4; i++) { vec4 d = uFxD[i]; if (d.w <= 0.0) continue; vec2 q = (uv - d.xy) * vec2(uFxA.x, 1.0); float l = length(q) / d.z; vec2 n = q / max(length(q), 0.0001);\n' +
    '  if (uFxR[i] > 0.5) { float e = (l - 0.84) / 0.15; o -= n * e * exp(-e * e * 1.4) * d.w * 0.075; }\n' +
    '  else if (l < 1.0) { float k = (1.0 - l) * (1.0 - l) * d.w; o += vec2(sin(uv.y * 64.0 + uFxA.y * 9.0) + sin(uv.y * 27.0 - uFxA.y * 6.1 + uv.x * 19.0), cos(uv.x * 41.0 + uFxA.y * 7.3) * 0.6) * k * 0.0065; } }\n' +
    '  return uv + o * vec2(1.0 / uFxA.x, 1.0); }\n' +
    // 取这一点的颜色：径向模糊（往中心拉几下；有色差时近的几下偏红、远的偏蓝，拖出来的边带一点彩）；没有径向模糊时色差 = 红蓝往两边错开一点
    'vec3 fxCol(sampler2D t, vec2 uv, vec3 c0) { vec3 c = c0; vec2 q = uv - uFxB.xy;\n' +
    '  if (uFxB.z > 0.0) { float ka = min(uFxB.w, 1.0) * 0.8; vec3 s = c0 * vec3(1.0 + ka, 1.0, 1.0 - ka); vec2 st = q * uFxB.z * 0.022; vec2 p = uv - st * (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5); for (int i = 0; i < 8; i++) { p -= st; float f = ka * (1.0 - float(i + 1) * 0.25); s += texture2D(t, p).rgb * vec3(1.0 + f, 1.0, 1.0 - f); } c = mix(c0, s / 9.0, smoothstep(0.12, 0.56, length(q * vec2(uFxA.x, 1.0)) / max(1.0, uFxA.x * 0.85))); }\n' +
    '  if (uFxB.w > 0.0) { vec2 ca = (uv - 0.5) * uFxB.w * 0.011 * (1.0 - min(1.0, uFxB.z * 3.0)); if (dot(ca, ca) > 0.0000001) { c.r = texture2D(t, uv + ca).r; c.b = texture2D(t, uv - ca).b; } } return c; }\n' +
    // 满屏淡色。浅的 = 一下子被照亮：出招的地方最亮、往边上弱下去，画面本身也跟着亮，不是蒙一层灰；深的 = 整片压暗
    'vec3 fxVeil(vec3 c, vec2 uv) { if (uFxV.w <= 0.0) return c; float l = dot(uFxV.rgb, vec3(0.3, 0.59, 0.11)); vec3 dk = mix(c, uFxV.rgb, uFxV.w); float q = uFxV.w * mix(1.0, 0.3, smoothstep(0.05, 0.95, length((uv - uFxB.xy) * vec2(uFxA.x, 1.0))));\n' +
    '  vec3 lt = c * (1.0 + 1.6 * q) + uFxV.rgb * q * q * 0.75; return mix(dk, lt, smoothstep(0.05, 0.2, l)); }\n';
  const postUniforms = T3 => ({
    uFx: { value: 0 }, uFxD: { value: [0, 1, 2, 3].map(() => new T3.Vector4(0, 0, 1, 0)) }, uFxR: { value: [0, 0, 0, 0] },
    uFxB: { value: new T3.Vector4(.5, .5, 0, 0) }, uFxV: { value: new T3.Vector4(0, 0, 0, 0) }, uFxA: { value: new T3.Vector3(1, 0, 0) },
  });

  // ---------- 找地方 ----------
  // D（地图的样子，都按世界坐标的 x、z 问）：
  //   cls(x, z)  0 能站的空地 / 1 会让开的东西（树、花、道具、牌子、栅栏、石头）/ 2 不行（岩壁、房子、水——水上打的时候反过来——、地图外面）
  //   y(x, z)    地面多高；top(x, z) 挡视线的硬东西顶上多高（岩壁、房子；没有给 -99）；tree(x, z) 有没有树；wet(x, z) 是不是水；people [{ x, z }]
  // o：{ x, z 主角, dir: [dx, dz] 面朝哪, foe: { x, z } | null 训练师, orb 现在镜头在主角的哪一边（弧度）, dist 镜头离多远（战斗单位）, sun: [x, z] 太阳在哪边, max 最远去多远 }
  // 返回 { x, z, yaw, s, score, why } 或 null（连凑合的地方都没有）
  const SG = .5, SR = 17, SN = SR * 2 / SG + 1;
  function findSpot(D, o) {
    const ox = Math.round(o.x / SG) * SG - SR, oz = Math.round(o.z / SG) * SG - SR;
    const cls = new Int8Array(SN * SN).fill(-1), gy = new Float32Array(SN * SN), gt = new Float32Array(SN * SN), gf = new Uint8Array(SN * SN);
    const idx = (x, z) => { const i = Math.round((x - ox) / SG), j = Math.round((z - oz) / SG); return i < 0 || j < 0 || i >= SN || j >= SN ? -1 : j * SN + i; };
    const fill = k => { if (cls[k] >= 0) return k; const x = ox + (k % SN) * SG, z = oz + Math.floor(k / SN) * SG; cls[k] = D.cls(x, z); gy[k] = D.y(x, z); gt[k] = D.top(x, z); gf[k] = (D.tree(x, z) ? 1 : 0) | (D.wet(x, z) ? 2 : 0); return k; };
    const at = (x, z) => { const k = idx(x, z); return k < 0 ? -1 : fill(k); };
    // 从主角那里走得到的地方（隔着悬崖的不算，免得人打完「飞」回来）：一步半格，坡太陡过不去
    const far = new Int16Array(SN * SN).fill(-1), q = [];
    let k0 = at(o.x, o.z);
    if (k0 < 0) return null;
    if (cls[k0] !== 0) {   // 主角站的地方不能打（岸边钓鱼、要在水上打）：从最近的能打的地方开始
      let best = 1e9;
      for (let dz = -3; dz <= 3; dz += SG) for (let dx = -3; dx <= 3; dx += SG) { const k = at(o.x + dx, o.z + dz), d = dx * dx + dz * dz; if (k >= 0 && cls[k] === 0 && d < best) { best = d; k0 = k; } }
      if (best === 1e9 && cls[k0] === 2) return null;
    }
    far[k0] = 0; q.push(k0);
    for (let h = 0; h < q.length; h++) {
      const k = q[h], d = far[k]; if (d >= 26) continue;
      const i = k % SN, j = (k - i) / SN;
      for (let e = 0; e < 4; e++) {
        const a = i + (e === 0 ? 1 : e === 1 ? -1 : 0), b = j + (e === 2 ? 1 : e === 3 ? -1 : 0);
        if (a < 0 || b < 0 || a >= SN || b >= SN) continue;
        const n = fill(b * SN + a); if (far[n] >= 0 || cls[n] === 2 || Math.abs(gy[n] - gy[k]) > .2) continue;
        far[n] = d + 1; q.push(n);
      }
    }
    let free = false;   // 最后一招：连着走得到的地方都不行（缩在角落里、小岛上），就近换一块走不到的
    const dist = o.dist || 7, fd = o.foe ? (() => { const x = o.foe.x - o.x, z = o.foe.z - o.z, l = Math.hypot(x, z) || 1; return [x / l, z / l]; })() : (() => { const l = Math.hypot(o.dir[0], o.dir[1]) || 1; return [o.dir[0] / l, o.dir[1] / l]; })();
    const maxR = o.max || 6.5, why = [];
    const LAT = [-.6, 0, .6], ALO = [-2.5, -2.1, -1.75, -1.15, -.55, 0, .55, 1.15, 1.75, 2.1, 2.5];
    // 硬条件：两只怪兽脚下和中间都能站、差不多平、都走得到。返回扣多少分，不行 = null
    function hard(cx, cz, ax, az, s, loose) {
      let pen = 0, lo = 1e9, hi = -1e9;
      const kc = at(cx, cz); if (kc < 0 || cls[kc] === 2) return null;
      for (let i = 0; i < ALO.length; i++) {
        const al = ALO[i] * s, stand = Math.abs(ALO[i]) === STAND, end = Math.abs(ALO[i]) > 2.2;
        for (let j = 0; j < 3; j++) {
          const la = LAT[j] * s * (stand ? 1.05 : 1), k = at(cx + ax * al - az * la, cz + az * al + ax * la);
          if (k < 0) return null;
          const c = cls[k];
          if (c === 2) { if (end || (loose && !(gf[k] & 2) && (j !== 1 || !stand) && gt[k] < gy[kc] + .3)) { pen += end ? .35 : 1.1; continue; } return null; }
          if (far[k] < 0 && !free) { if (!end) return null; pen += .3; continue; }
          if (c === 1) pen += stand ? (j === 1 ? .5 : .28) : .14;
          if (gy[k] < lo) lo = gy[k]; if (gy[k] > hi) hi = gy[k];
        }
      }
      const spread = hi - lo;
      if (spread > (loose ? .62 : .34)) return null;
      return pen + Math.max(0, spread - .1) * 3.2;
    }
    // 上面是按半格一个点查的；两只怪兽脚下再照准确的位置查一遍，边上蹭到墙、踩到水边都不行（只有眼看要选中的才查）
    function exact(cx, cz, ax, az, s, loose) {
      for (let e = -1; e <= 1; e += 2) for (let j = 0; j < 5; j++) { const al = (e * STAND + (j === 1 ? .42 : j === 2 ? -.42 : 0)) * s, la = (j === 3 ? .42 : j === 4 ? -.42 : 0) * s, x = cx + ax * al - az * la, z = cz + az * al + ax * la; if (D.cls(x, z) === 2 && (!loose || D.wet(x, z) !== !!o.wet)) return false; }
      return true;
    }
    // 看得见看不见、好不好看
    function soft(cx, cz, yaw, s, det) {
      const gy0 = gy[at(cx, cz)], D1 = dist * s; let v = 0, cam = 0, back = 0;
      // 镜头那一边：从怪兽胸口往镜头看过去，地形不能挡（挡住就看不见了），岩壁、房子、树会淡掉、少挡一点更好
      for (let i = -2; i <= 2; i++) {
        const a = yaw + i * .2, sa = Math.sin(a), ca = Math.cos(a), w = i === 0 ? 1.5 : Math.abs(i) === 1 ? 1.1 : .7;
        let hitT = 0, hitC = 0, hitF = 0, hitP = 0;
        for (let d = 1.2 * s; d <= D1 + .6; d += .5) {
          const x = cx + sa * d, z = cz + ca * d, k = at(x, z); if (k < 0) break;
          const line = gy0 + (.35 + .95 * Math.min(1, d / D1)) * s + (d > D1 - .5 ? -.35 : 0), g = gy[k] - line, t = gt[k] - line;
          if (g > -.1) hitT = Math.max(hitT, clamp((g + .1) * 1.6, .35, 1.6));
          if (t > 0) hitC += .5 * clamp(t, .2, 1);
          if (gf[k] & 1) hitF += .25;
        }
        cam += w * (hitT * 2.4 + Math.min(1.5, hitC * .55) + Math.min(.6, hitF * .3) + hitP);
      }
      v -= cam * .8;
      // 背后：贴脸的墙不要；空的、有水、远处有树有房子（三五格以外）的好
      let wall = 0, vista = 0, water = 0, green = 0, build = 0;
      for (let i = -2; i <= 2; i++) {
        const a = yaw + PI + i * .3, sa = Math.sin(a), ca = Math.cos(a); let cut = 99;
        for (let d = 1.4 * s; d < 14; d += .75) {
          const x = cx + sa * d, z = cz + ca * d, k = d > 3.5 ? at(Math.round(x), Math.round(z)) : at(x, z); if (k < 0) break;   // 远处一格看一个点就够
          const h = Math.max(gt[k], gy[k]) - gy0;
          if (cut === 99 && h > .8 + d * .17) cut = d;
          if (d > 3.2 && d < cut + 2) { if (gf[k] & 2) water++; if (gf[k] & 1) green++; if (gt[k] > gy0 + 1 && cut >= 4) build++; }
        }
        if (cut < 4.6) wall += (4.6 - cut) / 3.2; if (cut > 9) vista++;
      }
      back = -wall * .62 + vista * .16 + Math.min(1, water / 14) * .55 + Math.min(1, green / 12) * .3 + Math.min(1, build / 5) * .35;
      v += back;
      // 场地四周空不空（站得开训练师、特效铺得开）
      let shut = 0, clut = 0;
      for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; for (let r = 2; r <= 3.4; r += 1.4) { const k = at(cx + Math.cos(a) * r * s * 1.2, cz + Math.sin(a) * r * s); if (k < 0 || cls[k] === 2) shut++; else if (cls[k] === 1) clut++; else if (Math.abs(gy[k] - gy0) > .45) shut += .6; } }
      v -= shut * .075 + clut * .02;
      if (det) det.push('cam ' + cam.toFixed(2) + ' back ' + back.toFixed(2) + ' shut ' + shut.toFixed(1) + '/' + clut);
      return v;
    }
    const cosF = (ax, az) => ax * fd[0] + az * fd[1];
    function rate(cx, cz, yaw, s, loose, det) {
      const ax = Math.cos(yaw), az = -Math.sin(yaw), need = bar + cost - BEST_SOFT; let v = 10;
      // 离主角近、主角差不多就在自己那只怪兽身后；训练师 → 自己指向 TA
      const hx = o.x - cx, hz = o.z - cz, hd = Math.hypot(hx, hz), k = at(cx, cz);
      v -= Math.max(0, hd - 1.6) * .34 + Math.max(0, hd - 4) * .5 + Math.max(0, far[k] * SG - hd * 1.45) * .25;
      v += cosF(ax, az) * (o.foe ? 1.5 : .55);
      if (o.foe) { const fx = o.foe.x - cx, fz = o.foe.z - cz; v -= Math.max(0, Math.hypot(fx, fz) - 3.2) * .3; if (fx * ax + fz * az < 0) v -= .5; v -= Math.hypot((hx + fx) / 2, (hz + fz) / 2) * .12; }   // 分差不多的时候，场地摆在两个人中间
      if (hx * ax + hz * az > .8 * s) v -= .4;
      // 镜头少转一点；太阳在镜头这一边（脸是亮的）好看
      const turn = Math.abs(wrapA(yaw - o.orb)); v -= Math.max(0, turn - .5) * .26;
      if (o.sun) v += (Math.sin(yaw) * o.sun[0] + Math.cos(yaw) * o.sun[1]) * .42;
      // 场地里的人越少越好（会藏起来）
      for (let i = 0; i < D.people.length; i++) { const p = D.people[i], dx = p.x - cx, dz = p.z - cz, al = dx * ax + dz * az, la = -dx * az + dz * ax; if (o.foe && Math.abs(p.x - o.foe.x) + Math.abs(p.z - o.foe.z) < .1) continue; if (Math.abs(al) < 2.4 * s && Math.abs(la) < 1.1 * s) v -= .5; else { const cd = dx * Math.sin(yaw) + dz * Math.cos(yaw); if (cd > 0 && cd < dist * s && Math.abs(al) < 2.2 * s) v -= .18; else if (cd < 0 && cd > -3.4 * s && Math.abs(al) < 2.6 * s) v -= .3; } }
      // 便宜的先算：就算风景拿满分也比不过现在最好的，就不往下看了（开战那一下要在一两帧里找完）
      if (v <= need) return -1e9;
      const pen = hard(cx, cz, ax, az, s, loose); if (pen == null) return -1e9;
      v -= pen; if (v <= need) return -1e9;
      if (det) det.push('pen ' + pen.toFixed(2) + ' hd ' + hd.toFixed(1) + ' turn ' + turn.toFixed(2) + ' cos ' + cosF(ax, az).toFixed(2));
      v += soft(cx, cz, yaw, s, det);
      return v > bar + cost && !exact(cx, cz, ax, az, s, loose) ? -1e9 : v;
    }
    const BEST_SOFT = 2.01;   // soft() 最多给多少分：远处空旷 .8 + 水 .55 + 树 .3 + 房子 .35
    let best = null, bar = -1e9, cost = 0, tried = 0;
    const side = Math.atan2(-fd[1], fd[0]);   // 自己 → 对手正好是主角面朝的方向时的 yaw
    // 从近到远一格一格看（近的分高，先看近的，远的大多一眼就能跳过）
    const ring = R => { const a = []; for (let dz = -R; dz <= R; dz += 1) for (let dx = -R; dx <= R; dx += 1) { const d = dx * dx + dz * dz; if (d <= R * R) a.push([dx, dz, d]); } return a.sort((p, q) => p[2] - q[2]); };
    const pass = (s, loose, c) => {
      cost = c;
      for (const [dx, dz] of ring(free ? SR - 8 : Math.min(maxR, SR - 8))) {
        const cx = o.x + dx, cz = o.z + dz, k = at(cx, cz); if (k < 0 || (far[k] < 0 && !free)) continue;
        for (let a = 0; a < 18; a++) {
          const yaw = a < 16 ? a / 16 * PI * 2 : side + (a === 17 ? PI : 0), v = rate(cx, cz, yaw, s, loose) - cost; tried++;
          if (v > bar) { bar = v; best = { x: cx, z: cz, yaw, s, v, loose }; }
        }
      }
    };
    pass(1, false, 0);
    if (!best || best.v < 8.4) pass(.85, false, .7);
    if (!best || best.v < 7.6) pass(.7, false, 1.5);
    if (!best) { pass(.85, true, 2.5); if (!best) pass(.7, true, 3); if (!best) pass(.6, true, 4); }
    if (!best && !o.strict) { free = true; pass(1, false, 5); if (!best) pass(.7, false, 6); }
    if (!best) return null;
    // 在最好的那个附近再细细挪一挪
    const B0 = best; cost = B0.s === 1 ? 0 : B0.s === .85 ? .7 : 1.5; bar = B0.v;
    for (let it = 0; it < 2; it++) { const b = best, st = it ? .25 : .5, sa = it ? .07 : .16; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (let a = -2; a <= 2; a++) { const x = b.x + dx * st, z = b.z + dz * st, yaw = b.yaw + a * sa, v = rate(x, z, yaw, b.s, b.loose) - cost; if (v > best.v + .01) { best = { x, z, yaw, s: b.s, v, loose: b.loose }; bar = v; } } }
    if (o.det) { bar = -1e9; rate(best.x, best.z, best.yaw, best.s, best.loose, why); why.push('tried ' + tried); }
    return { x: best.x, z: best.z, yaw: wrapA(best.yaw), s: best.s, score: best.v, loose: !!best.loose, why: why.join(' | ') };
  }

  // ---------- 一场战斗 ----------
  // ctx（渲染器给的）：{ T3, renderer, camera, tier, U（含 uniforms 那一组）, far（远平面，世界）,
  //   size() → { w, h, dpr }, base() → 平常镜头的 fov, hero() → { x, y, z, h, yaw, pal: { x, z, yaw } | null }, orb(),
  //   desc(water) → findSpot 用的地图样子 + ground(x, z)（地图外面也有）, light() → { hemi, sun, rim, amb }（太阳方向按世界坐标）, surface(x, z, water), sun, rect(spot) | null, home | null }
  let LAST = null;   // 上一场在哪打的：画面丢了重建以后接着在原地打（R.battle({ same: true })）
  // 打架时画进去的那张图缩成几成（每一档画质从左往右试，见 create 里的 pace）；PACE：这次打开游戏记着的，换一场、换渲染器都接着用。数是我定的
  const SCALES = { high: [.85, .7, .55], mid: [1, .85, .7], low: [1] };
  const PACE = { i: 0, was: 0, from: 0, slow: false, at: 0 };
  // 自动化测试的浏览器里不自己调（那里快慢没有意义），要测的写 window.__echoPace = true
  const paceOn = () => root.__echoPace === true || !(root.navigator && navigator.webdriver);
  // 量了 1.5 秒，平均一帧 avg 毫秒，接下来怎么办：够快（50 帧以上）就不动；慢了先把画面缩小一档；缩了没用（快不到 7%，那就不是像素的事）退回去、改成稳稳的 30 帧
  function decide(P, avg, n, t) {
    if (P.slow) { if (avg > 42 && P.i < n - 1) P.i++; return P; }
    if (avg <= 20) { P.was = 0; return P; }
    if (P.was && avg > P.was * .93) { P.i = P.from; P.was = 0; P.slow = true; P.at = t; return P; }
    if (P.i < n - 1) { P.was = avg; P.from = P.i++; } else { P.was = 0; P.slow = true; P.at = t; }
    return P;
  }
  function create(ctx) {
    const { T3, renderer, camera, U } = ctx, C = { U };
    const V = () => new T3.Vector3(), Qn = () => new T3.Quaternion();
    const UP = new T3.Vector3(0, 1, 0), _a = V(), _b = V(), _m = new T3.Matrix4(), _c = new T3.Color();
    const calm = () => { try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
    let S = null;   // 这一场；null = 没在打

    const follow = { p: V(), q: Qn(), P: [1, 1, 0, 0] }, last = { p: V(), q: Qn(), P: [1, 1, 0, 0] }, want = { p: V(), q: Qn(), P: [1, 1, 0, 0] }, from = { p: V(), q: Qn(), P: [1, 1, 0, 0] };
    const copy = (a, b) => { a.p.copy(b.p); a.q.copy(b.q); for (let i = 0; i < 4; i++) a.P[i] = b.P[i]; };
    const PI4 = [0, 5, 8, 9];

    // 世界 ⇄ 战斗
    const toLocal = (x, y, z, o) => { const dx = x - S.cx, dz = z - S.cz; o = o || {}; o.x = (dx * S.c - dz * S.n) / S.s; o.y = (y - S.cy) / S.s; o.z = (dx * S.n + dz * S.c) / S.s; return o; };
    const toWorld = (x, y, z, o) => { o = o || {}; o.x = S.cx + (x * S.c + z * S.n) * S.s; o.y = S.cy + y * S.s; o.z = S.cz + (z * S.c - x * S.n) * S.s; return o; };

    // 地面找平的小图：中间全平，往外慢慢回到原来的样子；水里的不动
    function level(D) {
      const tex = U.uArH.value, d = tex.image.data, s = S.s, r0 = 2.95 * s, r1 = 4.5 * s; S.lift = new Float32Array(LN * LN);
      for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) {
        const x = S.cx + ((i + .5) / LN - .5) * LSPAN, z = S.cz + ((j + .5) / LN - .5) * LSPAN, r = Math.hypot(x - S.cx, z - S.cz);
        let v = 0;
        if (!S.water && r < r1 && !D.wet(x, z)) v = clamp(S.cy - D.y(x, z), -LMAX, LMAX) * (1 - sstep(r0, r1, r));
        const b = Math.round(v / LMAX * 127) + 127, k = j * LN + i; S.lift[k] = (b - 127) * LMAX / 127; d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = b; d[k * 4 + 3] = 255;
      }
      tex.needsUpdate = true;
    }
    function liftAt(x, z) {
      const u = ((x - S.cx) / LSPAN + .5) * LN - .5, v = ((z - S.cz) / LSPAN + .5) * LN - .5; if (u < 0 || v < 0 || u >= LN - 1 || v >= LN - 1) return 0;
      const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, L = S.lift, k = j * LN + i;
      return (L[k] * (1 - f) + L[k + 1] * f) * (1 - g) + (L[k + LN] * (1 - f) + L[k + LN + 1] * f) * g;
    }
    const groundW = (x, z) => { const D = S.D; if (S.water) return S.cy; const g = D.ground(x, z) + liftAt(x, z); return D.wet(x, z) ? Math.max(g, D.water(x, z)) : g; };

    // 在哪打：先找干的地方；干的只剩凑合的（小码头、巴掌大的小岛）、旁边水面又开阔，就站到水面上打；主角本来就在水上 = 只找水面
    function seek(req, foe, water, det, dist) {
      const ask = wet => { const D = ctx.desc(wet, req), p = findSpot(D, { x: req.x + .5, z: req.y + .5, dir: req.dir || [0, -1], foe, orb: ctx.orb(), dist: dist || homeDist(), sun: ctx.sun, det, wet, strict: wet && water !== true }); if (p) p.water = wet; return { spot: p, D }; };
      if (water === true) return ask(true);
      const a = ask(false); if (a.spot && !a.spot.loose && a.spot.score > 3) return a;
      const b = ask(true); return b.spot && !b.spot.loose && b.spot.score > (a.spot ? a.spot.score : -99) ? b : a;
    }
    // 镜头离多远（战斗单位）：竖着的屏幕窄，要退远
    function homeDist() { const { w, h } = ctx.size(), a = w / Math.max(1, h); return clamp(6.9 * (1 + .8 * (1 - a) / .54), 6.9, 12.6); }

    // 只挑地方、不开打（tools/battle/spots.js 把每张地图查一遍用）→ { spot, D }
    function probe(o) {
      return seek(o, o.foe ? { x: o.foe.x + .5, z: o.foe.y + .5 } : null, ctx.wantWater(o), true, o.dist);
    }
    const homeFov = () => { const { w, h } = ctx.size(), a = w / Math.max(1, h); return 2 * Math.atan(Math.max(Math.tan(19 * PI / 180), 2.5 / (homeDist() * a))); };   // 两只都装得下（弧度）

    function begin(o) {
      const same = !!(o && o.same);
      if (same && (!LAST || LAST.map !== ctx.map())) return null;
      if (S) reset();
      if (PACE.slow && now() - PACE.at > 300000) PACE.slow = false;
      const req = same ? LAST.o : o, hero = ctx.hero(), water = same ? LAST.spot.water : ctx.wantWater(req);
      if (req.x != null) { hero.x = req.x + .5; hero.z = req.y + .5; }   // 主角站在哪听 world.js 的（画面可能晚一帧）
      const foe = req.foe ? { x: req.foe.x + .5, z: req.foe.y + .5 } : null;
      let spot = same ? LAST.spot : null, D = null;
      const t0 = now();
      if (spot) D = ctx.desc(spot.water, req);
      else { const q = seek(req, foe, water, !!root.__echoArena); spot = q.spot; D = q.D; }
      if (!spot) return null;
      if (!same) LAST = { map: ctx.map(), spot, o: Object.assign({}, req) };
      const c = Math.cos(spot.yaw), n = Math.sin(spot.yaw);
      S = { H: null, B: null, D, t: 0, k: same ? 1 : 0, kT: 1, phase: 'in', cx: spot.x, cz: spot.z, cy: 0, c, n, s: spot.s, yaw: spot.yaw, water: spot.water, spot, foe: req.foe || null, find: now() - t0, shocks: [], gale: null, g: [0, 0], lift: null, hold: false, endT: 0, endMs: 1, done: null, prom: null, calm: calm(), same, info: { calls: 0, tris: 0, ms: 0 }, f: { x: 0, z: -1 } };
      // 场地多高：水上 = 水面，不然取两只脚下和中间的平均
      if (S.water) S.cy = D.water(spot.x, spot.z);
      else { let h = 0, w = 0; [[-STAND, 2], [0, 2], [STAND, 2], [-.9, 1], [.9, 1]].forEach(([a, k]) => { const p = toWorld(a, 0, 0); h += D.ground(p.x, p.z) * k; w += k; }); S.cy = h / w; }
      level(D);
      U.uArX.value.set(c, -n, STAND * S.s, S.s);
      S.auto = req.auto !== false; S.win = { n: 0, sum: 0 };
      // 角标只留数值，别让取值函数在销毁后还抓着整个渲染器。
      S.stat = API.last = { n: 0, sum: 0, max: 0, jank: 0, tier: ctx.tier, k: scale(), slow: slow() };
      copyBase(); readPose(last);
      const H = S.H = makeH(req, hero, foe);
      U.uArC.value.set(S.cx, S.cy, S.cz, 0);
      cam0();
      return H;
    }
    const now = () => (root.performance && performance.now ? performance.now() : Date.now());

    // 0) 打着的时候自己看画不画得动（2026-12-26 老板的 iPhone：「对战画面非常卡」）。大地图的自动画质（world.js 的 autoTune）打架时不量——换档要重建画面，正打着不能停。
    // 这里只把画进去的那张图缩小一点（画布、界面、字都不变，SCALES）；缩了也没快，说明慢的不是像素，放回去，改成稳稳的每秒 30 帧（忽快忽慢比一直 30 帧难看）。
    // 记在 PACE 里：下一场从上次的大小开始，5 分钟以后再试一次 60 帧。玩的人自己选了画质（req.auto === false）就不动它
    const steps = SCALES[ctx.tier] || [1];
    const scale = () => (S && S.auto ? steps[Math.min(PACE.i, steps.length - 1)] : 1), slow = () => !!(S && S.auto && PACE.slow);
    function pace(t) {
      const act = !!(S.H && !S.H.powerSave && S.H.active()), was = S.pAct, gap = S.pT ? t - S.pT : 0, st = S.stat; S.pT = t; S.pAct = act;
      if (!(gap > 0) || gap > 3000) return;
      if (gap > st.max) st.max = gap; if (gap > 100) st.jank++;   // 面板弹出来、点开题那几下的停顿也要记到
      if (!act || !was) return;   // 发热、低电量或放着没动时会主动限到 30 帧，不拿来算快慢
      st.n++; st.sum += gap;
      if (gap > 250 || S.t < 1.2 || !S.auto || !paceOn()) return;
      const w = S.win; w.n++; w.sum += gap; if (w.sum < 1500) return;
      const avg = w.sum / w.n; w.n = w.sum = 0;
      decide(PACE, avg, steps.length, t); st.k = scale(); st.slow = slow();
    }

    function makeH(req, hero, foe) {
      const s = S.s, me = S, li = ctx.light(), sd = li.sun[2];
      const alive = () => S === me && S.phase !== 'out';
      const stand = (x, z, yaw) => { const p = toLocal(x, 0, z); return { x: p.x, z: p.z, yaw: wrapA((yaw || 0) - me.yaw) }; };
      const at = me.same && LAST.at ? LAST.at : { me: stand(hero.x, hero.z, hero.yaw), foe: foe ? stand(foe.x, foe.z, Math.atan2(hero.x - foe.x, hero.z - foe.z)) : null, pal: hero.pal ? stand(hero.pal.x, hero.pal.z, hero.pal.yaw) : null };
      LAST.at = at;
      const rot = v => [v[0] * me.c - v[2] * me.n, v[1], v[0] * me.n + v[2] * me.c];
      const H = {
        renderer, tier: ctx.tier, s, yaw: me.yaw, center: { x: me.cx, y: me.cy, z: me.cz }, water: me.water, spot: me.spot,
        toLocal: (x, y, h) => toLocal(x + .5, h == null ? groundW(x + .5, y + .5) : h, y + .5),
        toWorld: v => toWorld(v.x, v.y || 0, v.z),
        size: () => ctx.size(), slow,
        light: { hemi: li.hemi, sun: [li.sun[0], li.sun[1], rot(sd)], rim: li.rim, amb: li.amb },
        surface: ctx.surface(me.cx, me.cz, me.water),
        y: (x, z) => (S === me ? (groundW(me.cx + (x * me.c + z * me.n) * s, me.cz + (z * me.c - x * me.n) * s) - me.cy) / s : 0),
        at, heroH: hero.h / s,
        cam0: { pos: { x: 0, y: 0, z: 0 }, look: { x: 0, y: .75, z: 0 }, fov: 50 },
        // 下面两个是合同外加的，可以不理：hide —— attach 以后世界里藏不藏主角 / 训练师 / 跟着走的（战斗自己的人还没准备好时可以先写 false）；
        // out —— 收摊那一刻他们在战斗里站在哪（{ me, foe, pal }，战斗坐标），有的话世界里的人从那里跑回原来的地方
        hide: { me: true, foe: true, pal: true }, out: null,
        attach(B) {
          if (!alive()) return false;
          me.B = B || null; me.hold = false; copy(from, last); me.hand = 0;
          return true;
        },
        detach() { if (S === me && me.B) { copy(from, last); me.B = null; me.hold = true; } },   // 战斗先拆了、还没叫 end：镜头停在最后那一下等着
        fx: { mood: { k: 0, col: null, sky: null }, distort: [], radial: { x: 0, y: .8, z: 0, k: 0 }, chroma: 0, bloom: 1, veil: { col: null, k: 0 }, lights: [] },
        shock(x, z, p) {
          if (S !== me) return; p = p || {};
          const w = toWorld(x, 0, z), d = p.dir, list = me.shocks;
          if (list.length >= 3) { let i = 0; for (let j = 1; j < 3; j++) if (list[j].t / list[j].ms > list[i].t / list[i].ms) i = j; list.splice(i, 1); }
          const e = { x: w.x, z: w.z, r: (p.r || 5) * s, amt: clamp(p.amt == null ? 1 : p.amt, 0, 2), ms: p.ms || 700, t: 0 };
          if (d) { const dx = d.x == null ? d[0] : d.x, dz = d.z == null ? d[1] : d.z, l = Math.hypot(dx, dz) || 1, bx = dx / l * .9, bz = dz / l * .9; e.x -= (bx * me.c + bz * me.n) * s; e.z -= (bz * me.c - bx * me.n) * s; }   // 有方向的：中心往后挪一点，前面那半圈更有劲
          list.push(e);
        },
        wind(dx, dz, amt, ms) { if (S !== me) return; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; me.gale = { x: dx * me.c + dz * me.n, z: dz * me.c - dx * me.n, amt: clamp(amt == null ? 1 : amt, 0, 1.6), ms: ms || 900, t: 0 }; },
        rect: null, lowCam: .04, highCam: 1.2,
        clear(x, y, z) { return S === me ? clearTo(x, y, z) : 1; },
        info: () => me.info,
        active: () => !me.B || !me.B.active || !!me.B.active() || me.phase === 'out',   // 画面里有东西在动（world.js 拿它定每秒 60 帧还是 30 帧）
        end(ms) { return finish(me, ms == null ? 700 : ms); },
      };
      H.rect = (ctx.rect && ctx.rect(me, toLocal)) || { x0: -30, x1: 30, z0: -30, z1: 30 };
      if (ctx.lowCam != null) H.lowCam = ctx.lowCam; if (ctx.highCam != null) H.highCam = ctx.highCam;
      return H;
    }
    // 从战斗坐标里的一点看场地中心（怪兽胸口那么高）挡不挡：1 = 一点不挡，0 = 隔着山。岩壁、房子会淡掉，算挡一半
    function clearTo(x, y, z) {
      const w = toWorld(x, y, z), D = S.D, n = Math.ceil(Math.hypot(w.x - S.cx, w.z - S.cz) / .45); let v = 1;
      if (w.y < groundW(w.x, w.z) + .2) return 0;
      for (let i = 1; i < n; i++) {
        const k = i / n, px = lerp(w.x, S.cx, k), pz = lerp(w.z, S.cz, k), py = lerp(w.y, S.cy + .7 * S.s, k);
        if ((1 - k) * n * .45 < .7 * S.s) break;
        if (groundW(px, pz) > py + .03) return 0;
        if (D.top(px, pz) > py) v = Math.min(v, D.build && D.build(px, pz) ? .6 : .4);
      }
      return v;
    }
    function finish(me, ms) {
      if (S !== me) return Promise.resolve();
      if (me.prom && !(ms <= 0)) return me.prom;
      if (!me.prom) me.prom = new Promise(res => { me.done = res; });
      const p = me.prom;
      if (ms <= 0) { reset(); return p; }
      me.phase = 'out'; me.endT = 0; me.endMs = ms; me.B = null; me.out = me.H.out; copy(from, last);
      fxClear(me.H.fx);
      setTimeout(() => { if (S === me) reset(); }, ms + 450);   // 画面停着（切后台、画面丢了）也要收得掉
      return p;
    }
    function fxClear(f) { f.mood.k = 0; f.distort.length = 0; f.radial.k = 0; f.chroma = 0; f.bloom = 1; f.veil.k = 0; f.lights.length = 0; }
    // 马上回到平常的样子（换地图、拆渲染器、收摊收完了）
    function reset() {
      const me = S; S = null;
      C.k = 0;   // 场地收没了：张开了几成也归零（不归零的话，收摊最后一帧没走到 0 时——机器慢、或者靠 setTimeout 收的——世界那边还以为在打，去读已经没了的 S）
      U.uArC.value.w = 0; U.uArM.value.w = 0; U.uArN.value = 0; U.uArG.value.set(0, 0, 0, 0);
      for (let i = 0; i < 3; i++) { U.uArS.value[i].w = 0; U.uArLc.value[i].set(0, 0, 0, 0); }
      if (me) { baseCam(); if (ctx.onReset) ctx.onReset(); if (me.done) me.done(); }
    }

    // ---------- 镜头 ----------
    // 平常那个镜头的投影（resize 以后、开战时记一次）
    function copyBase() { const f = camera.fov; baseCam(); PI4.forEach((e, i) => { follow.P[i] = camera.projectionMatrix.elements[e]; }); if (S) camera.fov = f; }
    function baseCam() { const z = ctx.size(); camera.fov = ctx.base(); camera.aspect = z.w / Math.max(1, z.h); camera.near = NEARW; camera.far = ctx.far; camera.updateProjectionMatrix(); }
    function readPose(o) { o.p.copy(camera.position); o.q.copy(camera.quaternion); for (let i = 0; i < 4; i++) o.P[i] = camera.projectionMatrix.elements[PI4[i]]; }
    function setPose(o) {
      camera.position.copy(o.p); camera.quaternion.copy(o.q);
      const e = camera.projectionMatrix.elements; for (let i = 0; i < 4; i++) e[PI4[i]] = o.P[i];
      const n = NEARW, f = ctx.far; e[10] = -(f + n) / (f - n); e[14] = -2 * f * n / (f - n); e[11] = -1; e[15] = 0;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.near = n; camera.far = f; camera.fov = 2 * Math.atan(1 / o.P[1]) * 180 / PI; camera.aspect = o.P[1] / o.P[0];
      camera.updateMatrixWorld();
      copy(last, o);
    }
    const _f = { x: 0, y: 0, z: 0 }, _g = { x: 0, y: 0, z: 0 };
    // H.cam0：现在这个镜头在战斗坐标里的样子（attach 之前每帧更新，之后就不动了）
    function cam0() {
      const c = S.H.cam0; toLocal(last.p.x, last.p.y, last.p.z, c.pos);
      _a.set(0, 0, -1).applyQuaternion(last.q); const d = Math.max(1.5, Math.hypot(last.p.x - S.cx, last.p.z - S.cz));
      toLocal(last.p.x + _a.x * d, last.p.y + _a.y * d, last.p.z + _a.z * d, c.look); c.fov = 2 * Math.atan(1 / last.P[1]) * 180 / PI;
    }
    // 战斗自己的镜头还没接手（怪兽在下载）：世界自己先往侧面绕过去，绕到了就慢慢左右飘，不干等
    function swing(dt) {
      const T = S.calm ? .9 : 1.25; S.sw = (S.sw || 0) + dt; const e0 = clamp(S.sw / T, 0, 1), e = e0 * e0 * e0 * (e0 * (e0 * 6 - 15) + 10), Dh = homeDist(), idle = S.calm ? 0 : Math.max(0, S.sw - T * .8);
      toLocal(follow.p.x, follow.p.y, follow.p.z, _f); _a.set(0, 0, -1).applyQuaternion(follow.q); const d = Math.max(1.5, Math.hypot(follow.p.x - S.cx, follow.p.z - S.cz));
      toLocal(follow.p.x + _a.x * d, follow.p.y + _a.y * d, follow.p.z + _a.z * d, _g);
      const r0 = Math.hypot(_f.x, _f.z), a0 = Math.atan2(_f.x, _f.z), a1 = .3 * Math.sin(idle * .42) , hs = ctx.home ? ctx.home(S) : null;
      const a = a0 + wrapA((hs ? hs.a : 0) + a1 - a0) * e, r = lerp(r0, hs ? hs.r : Dh, e), h = lerp(_f.y, hs ? hs.h : 1.55 + Dh * .045, e), p = toWorld(Math.sin(a) * r, h, Math.cos(a) * r);
      const l = toWorld(lerp(_g.x, 0, e), lerp(_g.y, .82, e), lerp(_g.z, 0, e));
      p.y = Math.max(p.y, groundW(p.x, p.z) + .45);
      want.p.set(p.x, p.y, p.z); _b.set(l.x, l.y, l.z); _m.lookAt(want.p, _b, UP); want.q.setFromRotationMatrix(_m);
      const f1 = 1 / Math.tan(homeFov() / 2), { w, h: hh } = ctx.size(), f = lerp(follow.P[1], f1, e);
      want.P[1] = f; want.P[0] = f / (w / hh); want.P[2] = want.P[3] = 0;
    }
    // 世界镜头 = 变换 × 战斗镜头
    function mirror() {
      const b = S.B.cam, e = b.projectionMatrix.elements; b.updateMatrixWorld(true); b.matrixWorld.decompose(_a, want.q, _b);
      const p = toWorld(_a.x, _a.y, _a.z); want.p.set(p.x, p.y, p.z); _qy.setFromAxisAngle(UP, S.yaw); want.q.premultiply(_qy);
      for (let i = 0; i < 4; i++) want.P[i] = e[PI4[i]];
    }
    const _qy = Qn(), _qi = Qn();
    // 世界镜头改过了（不钻进地里、刚接手时从原来的位置接过去）：写回战斗的镜头，两边才对得上
    function writeBack(full) {
      const b = S.B.cam; if (b.parent) return; toLocal(want.p.x, want.p.y, want.p.z, _f); b.position.set(_f.x, _f.y, _f.z);
      if (full) { _qi.setFromAxisAngle(UP, -S.yaw); b.quaternion.copy(want.q).premultiply(_qi); const e = b.projectionMatrix.elements; for (let i = 0; i < 4; i++) e[PI4[i]] = want.P[i]; b.projectionMatrixInverse.copy(b.projectionMatrix).invert(); }
      b.updateMatrixWorld(true);
    }
    function mix(a, b, k, o) { o.p.lerpVectors(a.p, b.p, k); o.q.slerpQuaternions(a.q, b.q, k); for (let i = 0; i < 4; i++) o.P[i] = lerp(a.P[i], b.P[i], k); }

    // 1) 一帧开头：战斗自己走一步；场地张开 / 收起
    function step(t, dt) {
      if (!S) return false;
      S.t += dt; S.now = t;
      if (S.phase !== 'out') pace(t);
      S.kT = S.phase === 'out' ? 0 : 1;
      if (S.phase === 'out') {
        S.endT += dt * 1000;
        if (S.endT >= S.endMs) { reset(); return false; }
        S.k = Math.min(S.k, 1 - sstep(.1, .95, S.endT / S.endMs));
      } else S.k = Math.min(1, S.k + dt / .6);
      const ek = S.k * S.k * (3 - 2 * S.k);
      U.uArC.value.set(S.cx, S.cy, S.cz, ek); C.k = ek;
      if (S.B) {
        // 近、远平面由世界定（深度才对得上）；影子要不要重画，两边各管各的
        const b = S.B.cam, nr = NEARW / S.s, fr = ctx.far / S.s;
        if (Math.abs(b.near - nr) > 1e-6 || Math.abs(b.far - fr) > 1e-3) { b.near = nr; b.far = fr; b.updateProjectionMatrix(); }
        const was = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false;
        S.B.step(t, dt);
        if (!S) return false;   // 这一步里自己收摊了
        if (S.B) { const e = b.projectionMatrix.elements, a10 = -(fr + nr) / (fr - nr), a14 = -2 * fr * nr / (fr - nr); if (Math.abs(e[14] - a14) > 1e-6) { e[10] = a10; e[14] = a14; b.projectionMatrixInverse.copy(b.projectionMatrix).invert(); } }
        S.wantSh = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = was;
      }
      // 往外跑的浪、一阵风
      for (let i = S.shocks.length - 1; i >= 0; i--) { const q = S.shocks[i]; q.t += dt * 1000; if (q.t >= q.ms) S.shocks.splice(i, 1); }
      for (let i = 0; i < 3; i++) { const q = S.shocks[i], u = U.uArS.value[i]; if (!q) { u.w = 0; continue; } const k = q.t / q.ms; u.set(q.x, q.z, q.r * (1 - Math.pow(1 - k, 2.1)) + .15, q.amt * Math.pow(1 - k, 1.25) * Math.min(1, q.t / 40)); }
      let gx = 0, gz = 0;
      if (S.gale) { const q = S.gale; q.t += dt * 1000; const k = q.t / q.ms; if (k >= 1) S.gale = null; else { const a = q.amt * sstep(0, .16, k) * (1 - sstep(.5, 1, k)) * (.86 + .14 * Math.sin(t * .019)); gx = q.x * a; gz = q.z * a; } }
      { const kk = 1 - Math.exp(-dt * 14); S.g[0] += (gx - S.g[0]) * kk; S.g[1] += (gz - S.g[1]) * kk; U.uArG.value.set(S.g[0], S.g[1], 0, S.phase === 'out' ? 1 - sstep(0, 200, S.endT) : 1); }   // w：人藏多少（收摊时先让主角回来，草和树慢一点）
      return true;
    }
    // 2) 平常的镜头算好以后（camera 里是它的位置和朝向）：换成战斗的
    function aim(dt) {
      if (!S) return;
      follow.p.copy(camera.position); follow.q.copy(camera.quaternion);
      if (S.phase === 'out') { const k0 = clamp(S.endT / S.endMs, 0, 1), e = k0 * k0 * (3 - 2 * k0); mix(from, follow, e, want); want.p.y += Math.sin(e * PI) * .35; want.p.y = Math.max(want.p.y, groundW(want.p.x, want.p.z) + .35); }
      else if (S.B) {
        mirror();
        let fix = 0;
        // 刚接手：战斗的镜头要是没从 H.cam0 开始，三分之一秒里接过去，不硬切
        if (S.hand < .35) { if (!S.hand) S.jump = from.p.distanceTo(want.p) > .25 || from.q.angleTo(want.q) > .06; S.hand += dt; if (S.jump) { const e = sstep(0, .35, S.hand); mix(from, want, e, want2); copy(want, want2); fix = 2; } }
        const g = groundW(want.p.x, want.p.z) + .28; if (want.p.y < g) { want.p.y = g; fix = Math.max(fix, 1); }
        if (fix) writeBack(fix === 2);
      } else if (S.hold) copy(want, last);
      else swing(dt);
      setPose(want);
      if (!S.B && S.phase !== 'out') cam0();
      wedge();
    }
    const want2 = { p: V(), q: Qn(), P: [1, 1, 0, 0] };
    // 镜头和两只怪兽之间那一块：算给着色器和淡房子用
    // 拿一个立着的面挡在两只怪兽前面一点点：镜头在场地侧面时，这个面和两只的连线平行（这样一前一后两只都在面后面）；镜头绕到一头去时，慢慢转成正对镜头。
    // 面前面的东西，从镜头看过去落在两只那一截里的就是挡着
    function wedge() {
      const c = camera.position, dx = c.x - S.cx, dz = c.z - S.cz, s = S.s, ax = S.c, az = -S.n;   // (ax, az) 自己 → 对手
      let px = S.n, pz = S.c; if (dx * px + dz * pz < 0) { px = -px; pz = -pz; }                   // 朝镜头那一侧的垂线
      const fi = Math.atan2(dx * ax + dz * az, Math.max(1e-4, dx * px + dz * pz)), an = fi * sstep(.7, 1.3, Math.abs(fi)), ca = Math.cos(an), sa = Math.sin(an);
      const fx = -(px * ca + ax * sa), fz = -(pz * ca + az * sa); S.f.x = fx; S.f.z = fz;
      let d = 1e9; const P = [];
      for (let i = -1; i <= 1; i += 2) { const x = S.cx + ax * STAND * s * i - c.x, z = S.cz + az * STAND * s * i - c.z, de = x * fx + z * fz; P.push([-x * fz + z * fx, de]); d = Math.min(d, de); }
      const dF = Math.max(.8, d - .6 * s); let lo = 1e9, hi = -1e9;
      P.forEach(([la, de]) => { const q = la * dF / Math.max(.4, de); lo = Math.min(lo, q); hi = Math.max(hi, q); });
      const w = S.w = { lo: lo - 1.35 * s, hi: hi + 1.35 * s, d: dF, y: S.cy + .05, m: .7 * s };
      U.uArW.value.set(fx, fz, dF, .22); U.uArL.value.set(w.lo, w.hi, w.y, w.m);
    }
    // 和着色器里的 arBlk 同一个算法（淡房子用）
    function blk(x, y, z) {
      if (!S || !S.w) return 0; const c = camera.position, qx = x - c.x, qz = z - c.z, d = qx * S.f.x + qz * S.f.z, w = S.w; if (d > w.d) return 0;
      const k = w.d / Math.max(d, .15), l = (-qx * S.f.z + qz * S.f.x) * k, h = c.y + (y - c.y) * k;
      return l > w.lo - w.m * .4 && l < w.hi + w.m * .4 && h > w.y + .1 ? 1 : 0;
    }
    const seg = (x, z) => { if (!S) return 99; const dx = x - S.cx, dz = z - S.cz, t = clamp(dx * S.c - dz * S.n, -STAND * S.s, STAND * S.s); return Math.hypot(dx - S.c * t, dz + S.n * t) / S.s; };

    // 3) 镜头定了以后：把 H.fx 抄给着色器（变暗、光）和后期（pu = postUniforms 那一组；省电档没有，给 null）
    const col = (v, d) => { try { if (v == null) return _c.set(d); if (Array.isArray(v)) return _c.setRGB(v[0], v[1], v[2]); return v.isColor ? _c.copy(v) : _c.set(v); } catch (e) { return _c.set(d); } };
    function project(x, y, z) { const w = toWorld(x, y, z); _a.set(w.x, w.y, w.z).applyMatrix4(camera.matrixWorldInverse); const d = -_a.z; if (d < .2) return null; const P = camera.projectionMatrix.elements; return { x: .5 + (_a.x * P[0] / d - P[8]) * .5, y: .5 + (_a.y * P[5] / d - P[9]) * .5, k: P[5] / d * .5 * S.s }; }
    function fx(pu) {
      const M = U.uArM.value;
      if (!S) { if (pu) { pu.uFx.value = 0; pu.bloomK = 1; } return; }
      const f = S.H.fx, mk = clamp(f.mood.k || 0, 0, 1) * C.k;
      if (mk > .002) { col(f.mood.col, '#1c2148'); M.set(_c.r, _c.g, _c.b, mk); col(f.mood.sky == null ? f.mood.col : f.mood.sky, '#141a3c'); U.uArMs.value.set(_c.r, _c.g, _c.b, 0); } else M.w = 0;
      let n = 0;
      for (let i = 0; i < 3; i++) { const q = f.lights[i], c = U.uArLc.value[i]; if (!q || !(q.k > .004)) { c.set(0, 0, 0, 0); continue; } n = i + 1; const w = toWorld(q.x, q.y, q.z); U.uArLp.value[i].set(w.x, w.y, w.z, Math.max(.2, (q.r || 4) * S.s)); col(q.col, '#ffffff'); c.set(_c.r * q.k, _c.g * q.k, _c.b * q.k, 0); }
      U.uArN.value = n;
      if (!pu) return;
      let on = 0; const mv = S.calm ? .3 : 1, { w, h } = ctx.size(); pu.uFxA.value.set(w / h, (S.now || 0) / 1000 % 100, 0);
      for (let i = 0; i < 4; i++) { const q = f.distort[i], u = pu.uFxD.value[i]; u.w = 0; if (!q || !(q.amt > .004)) continue; const p = project(q.x, q.y, q.z); if (!p) continue; u.set(p.x, p.y, Math.max(.01, (q.r || 1) * p.k), clamp(q.amt, 0, 1.5) * mv); pu.uFxR.value[i] = q.ring ? 1 : 0; on = 1; }
      const B = pu.uFxB.value; B.set(.5, .5, 0, 0);
      if (f.radial && f.radial.k > .004) { const p = project(f.radial.x || 0, f.radial.y || 0, f.radial.z || 0); if (p) { B.x = clamp(p.x, -.2, 1.2); B.y = clamp(p.y, -.2, 1.2); B.z = clamp(f.radial.k, 0, 1) * mv; on = 1; } }
      if (!(B.z > 0) && f.veil && f.veil.k > .004) { const q = f.lights.reduce((a, v) => (v && (!a || v.k * v.r > a.k * a.r) ? v : a), null), p = q && project(q.x, q.y, q.z); if (p) { B.x = clamp(p.x, 0, 1); B.y = clamp(p.y, 0, 1); } }
      if (f.chroma > .004) { B.w = clamp(f.chroma, 0, 1) * mv; on = 1; }
      if (veil(pu.uFxV.value, f)) on = 1;
      pu.uFx.value = on; pu.bloomK = clamp(f.bloom || 1, 0, 3);
    }
    // 满屏淡色：浅颜色最多盖住 55%（闪屏的规矩，tools/FX_SPEC.md §6；多久一次由战斗管）
    function veil(u, f) { const k = f.veil ? f.veil.k || 0 : 0; if (!(k > .004)) { u.w = 0; return false; } col(f.veil.col, '#ffffff'); const l = _c.r * .3 + _c.g * .59 + _c.b * .11; u.set(_c.r, _c.g, _c.b, Math.min(k, l > .12 ? .55 : .92)); return true; }

    // 世界这一遍画完先不急着把抗锯齿的那份压成普通图（three 每次 render 完都压一遍，颜色和深度一起）：战斗马上接着往同一张上画，画完再压一次就够。
    // 省一遍满屏的搬运，手机的显卡最怕这个。没有战斗要画（S.B 还没来）的那几帧照常压
    function keep(draw) {
      if (!S || !S.B) { draw(); return; }
      const gl = renderer.getContext(); gl.blitFramebuffer = () => {};
      try { draw(); } finally { delete gl.blitFramebuffer; }
    }
    // 4) 世界画完了：画战斗。同一张画布、同一份深度；画完把借来的东西都还回去
    let vq = null;
    function paintB(target) {
      if (!S) return;
      if (S.B) {
        const ac = renderer.autoClear, sh = renderer.shadowMap.needsUpdate;
        renderer.autoClear = false; renderer.shadowMap.needsUpdate = !!S.wantSh; S.wantSh = false;
        try { S.B.render(renderer); } finally { renderer.autoClear = ac; renderer.shadowMap.needsUpdate = sh; if (renderer.getRenderTarget() !== target) renderer.setRenderTarget(target); }
      }
    }
    // 省电档没有后期：满屏淡色另外盖一张（浅的是加亮，深的是盖住）
    function flat() {
      if (!S) return; const f = S.H.fx; if (!(f.veil && f.veil.k > .004)) return;
      if (!vq) {
        const m = new T3.ShaderMaterial({ uniforms: { uV: { value: new T3.Vector4() } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform vec4 uV; void main(){ gl_FragColor = vec4(uV.rgb, 1.0);\n#include <colorspace_fragment>\n gl_FragColor = dot(uV.rgb, vec3(0.3, 0.59, 0.11)) > 0.12 ? vec4(gl_FragColor.rgb * uV.w * 0.42, uV.w * 0.1) : vec4(gl_FragColor.rgb * uV.w, uV.w); }', premultipliedAlpha: true, transparent: true, depthTest: false, depthWrite: false });
        const q = new T3.Mesh(new T3.PlaneGeometry(2, 2), m); q.frustumCulled = false; vq = { s: new T3.Scene(), c: new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), q, m }; vq.s.add(q);
      }
      if (veil(vq.m.uniforms.uV.value, f)) { const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(vq.s, vq.c); renderer.autoClear = ac; }
    }
    // 收摊时人往回跑：从战斗里站的地方（H.out）到原来的地方。给 null = 不用管
    const _o = { x: 0, z: 0, yaw: 0, k: 0 };
    function back(who, x, z) {
      if (!S || S.phase !== 'out' || !S.out || !S.out[who]) return null;
      const q = S.out[who], k = clamp(S.endT / (S.endMs * .9), 0, 1); if (k >= 1) return null;
      const w = toWorld(q.x, 0, q.z), e = k * k * (3 - 2 * k); _o.x = lerp(w.x, x, e); _o.z = lerp(w.z, z, e); _o.yaw = Math.atan2(x - w.x, z - w.z); _o.k = k; _o.v = Math.hypot(x - w.x, z - w.z) / (S.endMs / 1000) * 1.2; return _o;
    }

    // 给「先打一场看不见的」（battle3d.js 的 warmUp）用的假场地：渲染器、画质、灯和真的一样，别的什么都不往世界里写
    function lend() {
      if (S || !ctx.map()) return null;
      const li = ctx.light(), hero = ctx.hero(), no = () => {};
      return {
        renderer, tier: ctx.tier, s: 1, yaw: 0, center: { x: 0, y: 0, z: 0 }, water: false, warm: true, target: ctx.target,
        size: () => ctx.size(), light: { hemi: li.hemi, sun: li.sun, rim: li.rim, amb: li.amb }, surface: ctx.surface(hero.x, hero.z, false), y: () => 0,
        at: {}, hide: {}, out: null, cam0: { pos: { x: 0, y: 1.6, z: 5 }, look: { x: 0, y: .75, z: 0 }, fov: 50 }, rect: { x0: -30, x1: 30, z0: -30, z1: 30 }, lowCam: .04, highCam: 1.2,
        attach: no, detach: no, shock: no, wind: no, clear: () => 1, info: () => ({}), active: () => false, end: () => Promise.resolve(),
        fx: { mood: { k: 0, col: null, sky: null }, distort: [], radial: { x: 0, y: .8, z: 0, k: 0 }, chroma: 0, bloom: 1, veil: { col: null, k: 0 }, lights: [] },
      };
    }

    Object.defineProperty(C, 'c', { get: () => S });   // 这一场（没在打 = null）
    return Object.assign(C, {
      k: 0, begin, lend, probe, reset, step, aim, fx, keep, paintB, flat, blk, seg, back, base: copyBase,
      on: () => !!S, scale,
      live: () => !!(S && S.phase !== 'out'),
      // 世界里现在藏不藏这个人
      hidden: who => !!(S && S.B && S.phase !== 'out' && S.H.hide[who] !== false),
      isFoe: (x, y) => !!(S && S.foe && S.foe.x === x && S.foe.y === y),
      count(calls, tris, ms) { if (S) { const i = S.info; i.calls = calls; i.tris = tris; i.ms = i.ms ? i.ms * .9 + ms * .1 : ms; } },
      destroy() { reset(); if (vq) { vq.q.geometry.dispose(); vq.m.dispose(); vq = null; } U.uArH.value.dispose(); },
    });
  }

  // ---------- 开关 ----------
  // 默认开。localStorage['echo-live'] = 'off' 关掉（查问题用）；自动化测试的浏览器里默认关着，要测的写 window.__echoLive = true 或者网址带 ?live=1
  function enabled() {
    try {
      if (root.localStorage && localStorage.getItem('echo-live') === 'off') return false;
      if (root.__echoLive === true || /[?&]live=1\b/.test(root.location ? location.search : '')) return true;
      return !(root.navigator && navigator.webdriver);
    } catch (e) { return true; }
  }

  const API = { on: true, NAMES, uniforms, bind, GLSL, postUniforms, findSpot, create, enabled, STAND, NEARW, PACE, SCALES, decide, last: null };
  root.EchoArena = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
