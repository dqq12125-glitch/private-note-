// 回声岛 · 开阔草原的画面样品（tools/field.html）。只是给老板看方向的样品，游戏不加载它。
// 想回答的问题：还用现在的 three.js（不换引擎），能不能做出「手绘光影 + 大草原 + 远山 + 自由跑」的感觉，手机跑不跑得动。
//
// 和 world3d-open.js 的不同：
//   · 没有格子：640 米见方的一整块高低起伏的地（高度图 uH：R 高度、G 长多少草、B 小路、A 花），主角想往哪跑就往哪跑；
//   · 镜头在背后、平视，主角是正常身材（约五个半头高）；
//   · 草是一张跟着主角走的「草毯」：位置在顶点着色器里按主角的位置绕回来，所以只有一份数据，走到哪都有草；
//   · 明暗全是自己写的：软的两档（ramp），亮处暖、暗处冷，远处往天的颜色里化（airFog），草上有风吹过去的一道道亮光。
// 网址参数：q=high|mid|low 画质；tod=dawn|day|dusk 时间；shot=1 不显示按钮、不自己跑（截图和录像用 __field.step）
(function () {
  'use strict';
  const T = THREE, Q = new URLSearchParams(location.search), SHOT = Q.get('shot') === '1';
  const $ = s => document.querySelector(s);
  const touch = matchMedia('(pointer: coarse)').matches;
  const TIER = {
    high: { near: 60000, mid: 64000, far: 46000, flowers: 5200, shadow: 2560, dpr: 2, bloom: 1, msaa: 4 },
    mid: { near: 34000, mid: 38000, far: 26000, flowers: 2600, shadow: 2048, dpr: 1.6, bloom: 1, msaa: 4 },
    low: { near: 16000, mid: 18000, far: 12000, flowers: 1000, shadow: 1024, dpr: 1.15, bloom: 0, msaa: 0 },
  };
  const QN = TIER[Q.get('q')] ? Q.get('q') : touch ? 'mid' : 'high', G = TIER[QN];

  // ---------- 小工具 ----------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const gs = (x, z, r) => Math.exp(-(x * x + z * z) / (r * r));
  let seed = 20261216;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const C = hex => new T.Color(hex);
  // 值噪声：一张 256×256 的随机表，头尾相接
  const RT = new Float32Array(65536); for (let i = 0; i < 65536; i++) RT[i] = rnd();
  const vn = (x, z, m) => {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
    const M = m || 256, a = ((xi % M) + M) % M, b = ((zi % M) + M) % M, a1 = (a + 1) % M, b1 = (b + 1) % M;
    return lerp(lerp(RT[b * 256 + a], RT[b * 256 + a1], u), lerp(RT[b1 * 256 + a], RT[b1 * 256 + a1], u), w);
  };
  const fbm = (x, z, o) => { let s = 0, a = .5, n = 0; for (let i = 0; i < (o || 4); i++) { s += a * vn(x, z); n += a; x = x * 2.03 + 17.1; z = z * 2.03 + 9.2; a *= .5; } return s / n; };

  // ---------- 地形 ----------
  const W = 640, N = 641;   // 一格一米
  const RIVER = [[30, 0], [92, 52], [150, 64], [215, 108], [330, 150]];
  const PATH = [[4, 176], [-6, 140], [-34, 112], [-58, 84], [-52, 50], [-30, 62], [0, 78], [40, 84], [78, 96]];
  const TOWER = [112, -62], FALL = { cx: -104, cz: -14, R: 50, top: 41 }, STREAM = [[-104, -14], [-20, -3.3]];
  const segD = (x, z, L) => { let d = 1e9; for (let i = 0; i < L.length - 1; i++) { const ax = L[i][0], az = L[i][1], bx = L[i + 1][0] - ax, bz = L[i + 1][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1); d = Math.min(d, Math.hypot(x - ax - bx * t, z - az - bz * t)); } return d; };
  function hRaw(x, z) {
    const wx = (fbm(x * .011 + 31, z * .011 + 5, 3) - .5) * 46, wz = (fbm(x * .011 + 77, z * .011 + 41, 3) - .5) * 46, X = x + wx, Z = z + wz;
    let h = 8 + (fbm(x * .0105 + 3, z * .0105 + 8, 4) - .5) * 26 + (vn(x * .055, z * .055) - .5) * 1.5;
    h += 21 * gs(x - 4, z - 172, 58) + 9 * gs(x + 70, z - 120, 40) + 13 * gs(x - 120, z - 130, 52);
    // 北边的雪山：脊状的噪声
    const m = gs(x - 52, z + 232, 104), m2 = gs(x + 120, z + 230, 78), rd = 1 - Math.abs(2 * fbm(X * .012 + 9, Z * .012 + 4, 5) - 1);
    h += m * (62 + 120 * rd * rd) + m2 * (34 + 62 * rd * rd);
    // 平顶崖：一圈陡坎，顶上是平的
    const mesa = (cx, cz, R, top, w) => { const d = Math.hypot(X - cx, Z - cz), k = 1 - sst(R - 4, R + (w || 6), d); if (k > 0) h = lerp(h, Math.max(h, top + (vn(x * .06 + 5, z * .06) - .5) * 3.4), k); };
    mesa(FALL.cx - 18, FALL.cz - 6, FALL.R + 22, 23, 9);
    mesa(FALL.cx - 8, FALL.cz, FALL.R - 8, FALL.top);
    mesa(-176, 66, 34, 30);
    mesa(176, -118, 38, 46, 8);
    { const d = segD(x, z, STREAM) + (vn(x * .12, z * .12) - .5) * 2.2; if (d < 9) h -= (h < 24 ? 1.7 : .8) * (1 - sst(2.2, 7, d)) * sst(.5, 4, h); }
    h += 21 * gs(x - TOWER[0], z - TOWER[1], 34);
    h = lerp(h, 33, (1 - sst(6, 16, Math.hypot(x - TOWER[0], z - TOWER[1]))) * .9);
    // 湖和河（水面就是 y = 0 的海平面）
    h = lerp(h, -5.5, 1 - sst(24, 58, Math.hypot((x - 22) * .82, z - 2) + (vn(x * .05, z * .05) - .5) * 14));
    h = lerp(h, -2.4, 1 - sst(5, 30, segD(x, z, RIVER) + (vn(x * .06 + 9, z * .06) - .5) * 7));
    { const d = Math.hypot(x - 30, z + 2) + (vn(x * .16 + 3, z * .16) - .5) * 4; if (d < 20) h = Math.max(h, lerp(3.1, -6, sst(5, 22, d))); }   // 湖心的小岛
    // 岛的边：落进海里，有的地方是沙滩、有的地方是崖
    const r = Math.hypot(x * .95, z) / 292 + (fbm(x * .009 + 50, z * .009, 3) - .5) * .34;
    return lerp(h, -16, sst(.80, 1.02, r));
  }
  const HT = new Float32Array(N * N * 4);
  const hi = (i, j) => HT[(clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)) * 4];
  function hAt(x, z) {
    const gx = clamp(x + W / 2, 0, N - 1.001), gz = clamp(z + W / 2, 0, N - 1.001), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, w = gz - j;
    return lerp(lerp(hi(i, j), hi(i + 1, j), u), lerp(hi(i, j + 1), hi(i + 1, j + 1), u), w);
  }
  const nAt = (x, z, o) => { const e = 1.2; return (o || V3()).set(hAt(x - e, z) - hAt(x + e, z), 2 * e, hAt(x, z - e) - hAt(x, z + e)).normalize(); };
  function bake() {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) HT[(j * N + i) * 4] = hRaw(i - W / 2, j - W / 2);
    const n = V3(), cells = (x, z, r, fn) => { for (let j = Math.max(0, Math.floor(z - r + W / 2)); j <= Math.min(N - 1, z + r + W / 2); j++) for (let i = Math.max(0, Math.floor(x - r + W / 2)); i <= Math.min(N - 1, x + r + W / 2); i++) { const d = Math.hypot(i - W / 2 - x, j - W / 2 - z); if (d < r) fn((j * N + i) * 4, d); } };
    Object.values(IT.SITE).forEach(q => { const c = hAt(q[0], q[1]); cells(q[0], q[1], q[2] * 1.5, (k, d) => { HT[k] = lerp(HT[k], c, (1 - sst(q[2] * .75, q[2] * 1.5, d)) * .88); }); }); IT.plan();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - W / 2, z = j - W / 2, k = (j * N + i) * 4, h = HT[k]; nAt(x, z, n);
      const p = 1 - sst(1.1, 2.3, segD(x, z, PATH) + (vn(x * .35, z * .35) - .5) * 1.1);
      let g = sst(.74, .86, n.y) * sst(1.5, 2.6, h + (vn(x * .2, z * .2) - .5)) * (1 - sst(46, 62, h + (vn(x * .1, z * .1) - .5) * 18));
      HT[k + 1] = g * (1 - p) * (.74 + .26 * sst(.3, .55, fbm(x * .05, z * .05, 3)));
      HT[k + 2] = p * sst(.6, .8, n.y);
      HT[k + 3] = g * (1 - p) * sst(.60, .70, fbm(x * .034 + 21, z * .034 + 60, 3));
    }
    IT.BARE.forEach(q => cells(q[0], q[1], q[2], (k, d) => { const t = 1 - sst(q[2] * .5, q[2], d); HT[k + 1] *= lerp(1, q[3], t); HT[k + 3] *= 1 - t; HT[k + 2] = Math.max(HT[k + 2], t * q[4]); }));
  }

  // ---------- 渲染器 ----------
  const canvas = $('#gl');
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: SHOT });
  renderer.toneMapping = T.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const gl = renderer.getContext(), HALF = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, 1, .2, 4200);
  const sun = new T.DirectionalLight(0xffffff, 1), hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1);
  sun.castShadow = true; sun.shadow.mapSize.set(G.shadow, G.shadow); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
  { const s = sun.shadow.camera; s.left = s.bottom = -44; s.right = s.top = 44; s.near = 1; s.far = 260; }
  // 影子图自己先建好（和 three 建的一样）：着色器里从第一帧就要查它，空着显卡会报错
  { const q = sun.shadow.map = new T.WebGLRenderTarget(G.shadow, G.shadow), d = q.depthTexture = new T.DepthTexture(G.shadow, G.shadow, 1014); d.format = 1026; d.compareFunction = 515; d.minFilter = d.magFilter = T.LinearFilter; }
  scene.add(sun, sun.target, hemi);

  // ---------- 贴图 ----------
  // 四个频道的噪声（能平铺、有 mipmap）：R 大块、G 中等、B 细碎、A 脊状。着色器里都查它，不现算
  function noiseTex() {
    const S = 256, d = new Uint8Array(S * S * 4), tile = (x, y, f, o) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x * f + i * 13, y * f + i * 29, f); n += a; f *= 2; a *= .55; } return s / n; };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = i / S, y = j / S, k = (j * S + i) * 4;
      d[k] = 255 * clamp((tile(x, y, 8, 4) - .5) * 1.9 + .5, 0, 1); d[k + 1] = 255 * clamp((tile(x + .31, y + .7, 16, 4) - .5) * 1.9 + .5, 0, 1);
      d[k + 2] = 255 * clamp((tile(x + .77, y + .13, 32, 3) - .5) * 1.9 + .5, 0, 1); d[k + 3] = 255 * (1 - Math.abs(2 * tile(x + .5, y + .2, 8, 5) - 1));
    }
    const t = new T.DataTexture(d, S, S); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  // 一片树叶团：中间密、边上散。R 亮度、A 形状
  const leafT = cv(256, 256, (g, w) => {
    g.translate(w / 2, w / 2);
    for (let i = 0; i < 74; i++) {
      const r = Math.sqrt(i / 74) * 98, a = i * 2.4, s = 17 + rnd() * 8, l = 150 + rnd() * 105;
      g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + (rnd() - .5) * 1.6); g.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')';
      g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(-s * .1, -s * .62, s, 0); g.quadraticCurveTo(-s * .1, s * .62, -s, 0); g.fill(); g.restore();
    }
  });
  const pineT = cv(256, 256, (g, w) => {
    g.translate(w / 2, w / 2);
    for (let i = 0; i < 260; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(i / 260) * 80, l = 130 + rnd() * 120, s = 28 + rnd() * 20; g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(a + (rnd() - .5) * .9); g.fillStyle = 'rgb(' + l + ',' + l + ',' + l + ')'; g.beginPath(); g.moveTo(0, -5.6); g.lineTo(s, 0); g.lineTo(0, 5.6); g.fill(); g.restore(); }
  });
  const rampT = (() => { const n = 128, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, v = 255 * ramp(x); d.set([v, v, v, 255], i * 4); } const t = new T.DataTexture(d, n, 1); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
  const rampS = (() => { const n = 128, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, v = 255 * (.42 + .58 * sst(-.45, .55, x)); d.set([v, v, v, 255], i * 4); } const t = new T.DataTexture(d, n, 1); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; })();
  function ramp(x) { return sst(-.06, .16, x) * .74 + sst(.34, .8, x) * .26; }

  // ---------- 共用的着色器 ----------
  const U = {
    uTime: { value: 0 }, uSun: { value: V3(0, 1, 0) }, uSunC: { value: C('#fff') }, uSkyC: { value: C('#fff') }, uGndC: { value: C('#fff') },
    uZen: { value: C('#fff') }, uHor: { value: C('#fff') }, uGlow: { value: C('#fff') }, uFogK: { value: 1 }, uWarm: { value: 0 },
    uH: { value: null }, uNz: { value: noiseTex() }, uShMap: { value: sun.shadow.map.depthTexture }, uShMat: { value: new T.Matrix4() },
    uP: { value: V3() }, uCF: { value: V3(0, 0, -1) }, uCR: { value: V3(1, 0, 0) }, uMon: { value: V3(0, -99, 0) }, uWind: { value: new T.Vector2(.86, -.5).normalize() },
  };
  const GL = `
  uniform float uTime, uFogK, uWarm; uniform vec3 uSun, uSunC, uSkyC, uGndC, uZen, uHor, uGlow, uP, uCF, uCR, uMon; uniform vec2 uWind;
  uniform highp sampler2D uH; uniform sampler2D uNz; uniform highp sampler2DShadow uShMap; uniform highp mat4 uShMat;
  const float WW = ${W}.0; const int NN = ${N};
  vec4 hAt(vec2 xz) {
    vec2 g = clamp(xz + WW * .5, vec2(0.), vec2(float(NN) - 1.001)); ivec2 i = ivec2(g); vec2 f = g - vec2(i);
    return mix(mix(texelFetch(uH, i, 0), texelFetch(uH, i + ivec2(1, 0), 0), f.x), mix(texelFetch(uH, i + ivec2(0, 1), 0), texelFetch(uH, i + ivec2(1, 1), 0), f.x), f.y);
  }
  vec3 nAt(vec2 p, float e) { return normalize(vec3(hAt(p - vec2(e, 0.)).x - hAt(p + vec2(e, 0.)).x, 2. * e, hAt(p - vec2(0., e)).x - hAt(p + vec2(0., e)).x)); }
  float ramp(float x) { return smoothstep(-.06, .16, x) * .74 + smoothstep(.34, .8, x) * .26; }
  // 云的影子：大块的、慢慢走
  float cloudSh(vec2 p) { float c = textureLod(uNz, p * .0011 + uWind * uTime * .0016, 0.).r; return mix(.56, 1., smoothstep(.36, .54, c)); }
  float shade1(vec3 q) { return texture(uShMap, q); }
  float shadow(vec3 wp, float b) {
    vec4 s = uShMat * vec4(wp, 1.); vec3 q = s.xyz / s.w; q.z -= b;
    if (q.x < .01 || q.x > .99 || q.y < .01 || q.y > .99 || q.z > 1.) return 1.;
    float t = 1.1 / ${G.shadow}.;
    float v = (shade1(q + vec3(-t, -t, 0.)) + shade1(q + vec3(t, -t, 0.)) + shade1(q + vec3(-t, t, 0.)) + shade1(q + vec3(t, t, 0.))) * .25;
    vec2 e = abs(q.xy - .5) * 2.; return mix(v, 1., smoothstep(.82, .98, max(e.x, e.y)));
  }
  vec3 lit(vec3 alb, vec3 n, float nl, float sh) {
    vec3 amb = mix(uGndC, uSkyC, n.y * .5 + .5);
    return alb * (amb + uSunC * nl * sh);
  }
  // 远处往天边的颜色里化：低的地方雾重一点，朝着太阳的那边偏暖
  vec3 airFog(vec3 c, vec3 wp) {
    vec3 v = wp - cameraPosition; float d = length(v); vec3 r = v / max(d, .001);
    float lo = exp(-max(wp.y, 0.) * .011);
    float f = 1. - exp(-pow(d * .00175 * uFogK, 1.25) * mix(.55, 1.15, lo));
    float s = pow(max(dot(r, uSun), 0.), 6.);
    vec3 fc = mix(mix(uHor, uZen, .34) * .94, uGlow, s * .65);
    return mix(c, fc, clamp(f, 0., .97));
  }
  // 草的颜色：一大片一大片地偏黄、偏绿
  vec3 grassC(vec2 p, float h) {
    float a = textureLod(uNz, p * .0031, 0.).r, b = textureLod(uNz, p * .013 + .4, 0.).g;
    vec3 c = mix(vec3(.098, .208, .042), vec3(.262, .352, .066), smoothstep(.28, .72, a));
    c = mix(c, vec3(.420, .400, .120), smoothstep(.56, .86, b) * .46);
    return mix(c, vec3(.330, .360, .140), smoothstep(26., 58., h) * .7);
  }
  // 风：一道一道往前推的浪
  float gust(vec2 p) {
    float al = dot(p, uWind), ac = dot(p, vec2(-uWind.y, uWind.x));
    float a = textureLod(uNz, vec2(al * .0052 - uTime * .040, ac * .0021), 0.).r;
    float b = textureLod(uNz, vec2(al * .019 - uTime * .085, ac * .008 + .3), 0.).g;
    return smoothstep(.46, .78, a * .72 + b * .34);
  }`;
  const mat = (vs, fs, o) => new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, (o && o.uni) || {}), vertexShader: GL + vs, fragmentShader: GL + fs }, (() => { const q = Object.assign({}, o); delete q.uni; return q; })()));

  // 现成的卡通材质（人、怪兽、塔、房子用），补上同样的雾、云影和逆光的亮边
  // glow：自己亮一点（能捡的东西在背光里也看得见）
  function toon(o, rim, glow) {
    const m = new T.MeshToonMaterial(Object.assign({ gradientMap: rampT }, o));
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWq = (modelMatrix * wq).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq;\n' + GL.replace('float ramp(float x)', 'float ramp2(float x)'))
        .replace('#include <opaque_fragment>', `
        { vec3 vd = normalize(vViewPosition); float rm = 1. - max(dot(normalize(normal), vd), 0.);
          vec3 ws = normalize((viewMatrix * vec4(uSun, 0.)).xyz);
          float back = smoothstep(-.2, .75, dot(normalize(normal), ws));
          outgoingLight *= mix(.72, 1., cloudSh(vWq.xz));
          outgoingLight += diffuseColor.rgb * uSkyC * ${(glow || 0).toFixed(2)} * 2.2;
          outgoingLight += uSunC * smoothstep(.55, .86, rm) * back * ${(rim == null ? .34 : rim).toFixed(2)} * (diffuseColor.rgb * .6 + .25); }
        #include <opaque_fragment>
        gl_FragColor.rgb = airFog(gl_FragColor.rgb, vWq);`);
    };
    m.customProgramCacheKey = () => 'field' + (rim == null ? .34 : rim) + '/' + (glow || 0);
    return m;
  }

  // ---------- 地面 ----------
  const ROCK = `
  vec3 rockC(vec3 p, vec3 n, out vec3 nn) {
    vec2 a = vec2(p.x + p.z * .35, p.y), b = vec2(p.z - p.x * .35, p.y); float k = smoothstep(.3, .7, abs(n.x) / (abs(n.x) + abs(n.z) + .001));
    vec4 t1 = mix(texture(uNz, a * vec2(.020, .034)), texture(uNz, b * vec2(.020, .034)), k), t2 = mix(texture(uNz, a * vec2(.10, .055)), texture(uNz, b * vec2(.10, .055)), k);
    float lay = texture(uNz, vec2(p.y * .060 + t1.r * .16, .37)).r;
    vec3 c = mix(vec3(.165, .138, .118), vec3(.400, .338, .262), smoothstep(.26, .78, lay * .60 + t1.r * .42));
    c = mix(c, vec3(.480, .415, .325), smoothstep(.60, .86, t2.g) * .34);
    c *= mix(.72, 1.06, smoothstep(.22, .56, t1.a));
    nn = normalize(n + (vec3(t1.r, t2.r, t1.g) - .5) * vec3(1.15, .7, 1.15));
    return c;
  }`;
  function ground() {
    const S = 32, mk = n => {   // n×n 格，四周往下垂一圈裙边（不同精细度拼在一起不漏缝）
      const p = [], ix = [], m = n + 3;
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = clamp(i - 1, 0, n), b = clamp(j - 1, 0, n), sk = i === 0 || j === 0 || i === m - 1 || j === m - 1; p.push(a / n * S, sk ? -1 : 0, b / n * S); }
      for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; ix.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
    };
    const m = mat(`varying vec3 vP; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position.x, 0., position.z, 1.); w.y = hAt(w.xz).x + position.y * 4.; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      `varying vec3 vP; ${ROCK}
      void main() {
        float d = distance(vP, cameraPosition); vec3 n = nAt(vP.xz, mix(1., 2.6, smoothstep(60., 300., d))); vec4 H = hAt(vP.xz);
        vec4 z1 = texture(uNz, vP.xz * .021), z2 = texture(uNz, vP.xz * .16);
        vec3 rn, rk = rockC(vP, n, rn);
        float steep = smoothstep(.84, .70, n.y + (z1.g - .5) * .16);
        vec3 gr = grassC(vP.xz, vP.y); float gu = gust(vP.xz), far = smoothstep(22., 90., d);
        gr *= mix(.60, .96, far) * mix(.84, 1.12, z2.g); gr += gr * gu * far * .46;
        vec3 sand = mix(vec3(.60, .50, .315), vec3(.74, .64, .43), z2.r), dirt = mix(vec3(.345, .250, .145), vec3(.500, .385, .235), z2.g);
        sand *= mix(.55, 1., smoothstep(.0, .7, vP.y));
        vec3 c = mix(gr, dirt, smoothstep(.25, .75, H.z + (z2.b - .5) * .4));
        c = mix(sand, c, smoothstep(1.3, 2.3, vP.y + (z1.r - .5) * 1.4));
        vec3 nn = mix(n, rn, steep); c = mix(c, rk, steep);
        float snow = smoothstep(66., 84., vP.y + (z1.r - .5) * 26.) * smoothstep(.46, .62, n.y + (z1.r - .5) * .22);
        c = mix(c, vec3(.86, .90, .98), snow);
        float sh = shadow(vP, .0007) * cloudSh(vP.xz), nl = ramp(dot(nn, uSun));
        vec3 o = lit(c, nn, nl, sh);
        if (vP.y < .3) o = mix(o, o * vec3(.35, .75, .80), smoothstep(.3, -3., vP.y));
        gl_FragColor = vec4(airFog(o, vP), 1.);
      }`);
    const L = [mk(32), mk(16), mk(8)].map(g => { const q = new T.InstancedMesh(g, m, 420); q.frustumCulled = false; q.receiveShadow = true; scene.add(q); return q; });
    const M = new T.Matrix4(), R = W / 2;
    return () => {
      const k = [0, 0, 0], cx = camera.position.x, cz = camera.position.z, f = U.uCF.value;
      for (let z = -R; z < R; z += S) for (let x = -R; x < R; x += S) {
        const dx = x + 16 - cx, dz = z + 16 - cz, d = Math.hypot(dx, dz); if (d > 60 && dx * f.x + dz * f.z < d * .25) continue;
        const l = d < 78 ? 0 : d < 190 ? 1 : 2; L[l].setMatrixAt(k[l]++, M.makeTranslation(x, 0, z));
      }
      L.forEach((q, i) => { q.count = k[i]; q.instanceMatrix.needsUpdate = true; });
    };
  }

  // ---------- 草毯 ----------
  function grass() {
    const layer = (n, L, w, h, segs, wide, inner) => {
      const p = [], ix = [];
      for (let i = 0; i < segs; i++) p.push(-1, i / segs, 0, 1, i / segs, 0); p.push(0, 1, 0);
      for (let i = 0; i < segs - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } ix.push(segs * 2 - 2, segs * 2 - 1, segs * 2);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
      const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = rnd(); g.setAttribute('aO', new T.InstancedBufferAttribute(a, 4));
      const m = mat(`attribute vec4 aO; varying vec3 vC;
      void main() {
        float L = ${L.toFixed(1)}; vec2 ce = uP.xz + uCF.xz * L * .33, p = mod(aO.xy * L - ce + L * .5, L) - L * .5 + ce;
        vec4 H = hAt(p); float di = distance(p, ce), dp = distance(p, cameraPosition.xz), ed = smoothstep(L * .5, L * .37, di);
        ${inner ? `ed *= smoothstep(${inner.toFixed(1)}, ${(inner * 1.35).toFixed(1)}, distance(p, uP.xz - uCF.xz * 2.));` : ''}
        vec2 tc = p - cameraPosition.xz;
        if (aO.w > H.y * 1.02 || ed < .02 || dot(tc, uCF.xz) < -2.) { gl_Position = vec4(0., 0., 3., 1.); vC = vec3(0.); return; }
        float t = position.y, g = gust(p), r = aO.z, tall = textureLod(uNz, p * .017 + .2, 0.).r;
        float hh = ${h.toFixed(2)} * (.55 + .75 * r) * mix(.62, 1.28, smoothstep(.3, .75, tall)) * mix(.25, 1., smoothstep(.25, .9, H.y)) * ed;
        float an = aO.w * 91.; vec2 ra = vec2(cos(an), sin(an));
        vec2 sd = normalize(mix(vec2(-ra.y, ra.x), uCR.xz, .62));
        float wi = ${w.toFixed(3)} * (.7 + .6 * r) * (1. + dp * ${wide.toFixed(4)}) * (1. - t * t * .82);
        // 弯：自己长歪的 + 风 + 被人和怪兽踩开的
        float fl = sin(uTime * (2.6 + r * 1.8) + p.x * 1.3 + p.y * .9) * .07;
        vec2 bd = ra * (.18 + .22 * r) + uWind * (.16 + g * .95 + fl);
        vec2 q = p - uP.xz; float ps = smoothstep(1.05, .15, length(q)) * step(abs(H.x - uP.y), 1.2); bd += normalize(q + .001) * ps * 1.5;
        vec2 q2 = p - uMon.xz; float p2 = smoothstep(.85, .1, length(q2)); bd += normalize(q2 + .001) * p2 * 1.3;
        float bl = length(bd), tt = t * t; vec3 wp = vec3(p.x, H.x - .03, p.y);
        wp.xz += sd * position.x * wi + bd * tt * hh; wp.y += hh * t * (1. - .30 * min(bl, 1.6) * t);
        wp.y *= 1.;
        vec3 n = nAt(p, 1.6); float sh = shadow(vec3(p.x, H.x + hh * .5 * t + .08, p.y), .0009) * cloudSh(p), nl = ramp(dot(n, uSun) * .9 + .06);
        vec3 b = grassC(p, H.x); b *= mix(.84, 1.16, r);
        vec3 al = mix(b * vec3(.40, .50, .46), b * vec3(1.18, 1.14, 1.02), smoothstep(.0, .95, t));
        vec3 o = lit(al, n, nl, sh);
        vec3 vd = normalize(wp - cameraPosition); float tr = pow(max(dot(vd, uSun), 0.), 3.);
        o += b * uSunC * sh * t * (tr * .85 + .04);                        // 逆着光时草尖透亮
        o += (uSunC * .30 + uSkyC * .16) * b * 2.1 * g * tt * mix(.45, 1., sh);       // 风浪的亮光
        vC = airFog(o, wp); gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
      }`, `varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.); }`, { side: T.DoubleSide });
      const q = new T.InstancedMesh(g, m, n); q.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); q.frustumCulled = false; scene.add(q);
      // 位置在着色器里自己算，不用每棵一个矩阵
      m.vertexShader = m.vertexShader; return q;
    };
    layer(G.near, 25, .015, .50, 4, .012, 0);
    layer(G.mid, 64, .026, .54, 2, .016, 8);
    layer(G.far, 170, .060, .62, 1, .013, 24);
  }
  function flowers() {
    const n = G.flowers, L = 70, p = [], ix = [], c = [], P = 5;
    // 一朵花：一根茎 + 五片花瓣 + 花心（朝上、稍微歪）
    const add = (a, b, d, col) => { const k = p.length / 3; p.push(...a, ...b, ...d); c.push(...col, ...col, ...col); ix.push(k, k + 1, k + 2); };
    add([-.008, 0, 0], [.008, 0, 0], [0, 1, 0], [0, 0, 0]);
    for (let i = 0; i < P; i++) { const a = i / P * 6.283, w = .52, f = (r, an, y) => [Math.cos(an) * r, 1 + y, Math.sin(an) * r]; add(f(.01, a, 0), f(.062, a - w, .012), f(.085, a, .004), [1, 0, 0]); add(f(.01, a, 0), f(.085, a, .004), f(.062, a + w, .012), [1, 0, 0]); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = (i + 1) / 5 * 6.283; add([0, 1.028, 0], [Math.cos(b) * .022, 1.012, Math.sin(b) * .022], [Math.cos(a) * .022, 1.012, Math.sin(a) * .022], [0, 1, 0]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix);
    const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = rnd(); g.setAttribute('aO', new T.InstancedBufferAttribute(a, 4));
    const m = mat(`attribute vec4 aO; attribute vec3 aK; varying vec3 vC;
      void main() {
        float L = ${L.toFixed(1)}; vec2 ce = uP.xz + uCF.xz * L * .3, p = mod(aO.xy * L - ce + L * .5, L) - L * .5 + ce; vec4 H = hAt(p);
        float ed = smoothstep(L * .5, L * .4, distance(p, ce)), dp = distance(p, cameraPosition.xz);
        if (aO.w > H.w * .9 + .035 * H.y || ed < .02 || dp < 2.6) { gl_Position = vec4(0., 0., 3., 1.); vC = vec3(0.); return; }
        float s = (.52 + .36 * aO.z) * (1. + dp * .030), hh = .34 + .24 * aO.z, g = gust(p), y = position.y;
        vec3 wp = vec3(p.x, H.x, p.y); vec2 of = position.xz * s; float up = min(y, 1.);
        wp.xz += of; wp.y += hh * up + (y > 1. ? (y - 1.) * s : 0.) + (y >= 1. ? of.x * .35 : 0.); wp.xz += uWind * up * up * hh * (.15 + g * .6 + .06 * sin(uTime * 3. + aO.x * 40.));
        float k = textureLod(uNz, p * .009, 0.).g + (aO.z - .5) * .22;
        vec3 pet = k < .44 ? vec3(.92, .92, .86) : k < .54 ? vec3(.95, .66, .12) : k < .64 ? vec3(.42, .46, .92) : vec3(.92, .34, .40);
        vec3 al = aK.x > .5 ? pet : aK.y > .5 ? vec3(.95, .62, .06) : vec3(.12, .24, .05);
        vec3 n = vec3(0., 1., 0.); float sh = shadow(wp, .001) * cloudSh(p);
        vC = airFog(lit(al, n, ramp(dot(n, uSun)), sh) * 1.06, wp); gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
      }`, `varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.); }`, { side: T.DoubleSide });
    const q = new T.InstancedMesh(g, m, n); q.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); q.frustumCulled = false; scene.add(q);
  }

  // ---------- 树 ----------
  const SOLID = [], BOXES = [];   // 撞得到的东西：圆的 { x, z, r, top 顶多高, stand 站得上去, dome 圆顶的底 }、方的 { x, z, c, s 转了多少, hw, hd, top, bot }
  const taken = (x, z, e) => IT.RES.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + e) || Object.values(IT.SITE).some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] * .9 + e);
  function trees() {
    // 树冠：一团团叶子片，每片永远朝着镜头，法线按树冠的球面来，所以明暗是圆的
    const crown = (n, pine) => {
      const p = [], u = [], nn = [], ix = [], cn = [];
      const bl = pine ? null : [[0, 4.7, 0, 1.75], [1.35, 4.0, .35, 1.35], [-1.3, 4.15, -.3, 1.4], [.2, 3.95, -1.4, 1.3], [-.15, 3.85, 1.35, 1.3], [.5, 5.6, .3, 1.15]];
      for (let i = 0; i < n; i++) {
        let x, y, z, N2, s;
        if (pine) { const t = 1 - Math.sqrt(1 - (i + .5) / n), a = i * 2.4, w7 = t * 7, sw = 1 - (w7 - Math.floor(w7)), r = (1 - t) * 2.05 * (.46 + .54 * sw) * (.82 + rnd() * .3); y = 1.25 + t * 6.5 - r * .16; x = Math.cos(a) * r; z = Math.sin(a) * r; N2 = V3(Math.cos(a), .35 + .5 * sw, Math.sin(a)).normalize(); s = lerp(1.02, .30, Math.pow(t, .8)); }
        else { const b = bl[i % bl.length], v = V3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), r = b[3] * (.72 + rnd() * .3); if (v.y < -.35) v.y *= .4; x = b[0] + v.x * r; y = b[1] + v.y * r * .84; z = b[2] + v.z * r; N2 = v.clone().multiplyScalar(.55).add(V3(x, (y - 4.2) * 1.1, z).normalize().multiplyScalar(.62)).normalize(); s = .92 + rnd() * .5; }
        const k = p.length / 3, ro = rnd() * 6.283, cR = Math.cos(ro) * s, sR = Math.sin(ro) * s;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(q => { p.push(q[0] * cR - q[1] * sR, q[0] * sR + q[1] * cR, rnd()); u.push(q[0] * .5 + .5, q[1] * .5 + .5); nn.push(N2.x, N2.y, N2.z); cn.push(x, y, z); });
        ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(cn, 3)); g.setIndex(ix); return g;
    };
    const VS = `attribute vec3 aC; varying vec2 vU; varying vec3 vN, vP, vK; varying float vY;
      void main() {
        mat4 im = modelMatrix * instanceMatrix; vec3 o = im[3].xyz; float sc = length(im[1].xyz), g = gust(o.xz); vec4 c = im * vec4(aC, 1.);
        float ph = aC.x * 1.7 + aC.z * 2.1 + o.x; c.xz += uWind * (g * .34 + .10 * sin(uTime * 1.7 + ph)) * aC.y * .09 * sc; c.y += sin(uTime * 2.3 + ph * 1.4) * .035 * sc;
        vK = vec3(fract(o.x * .137 + o.z * .071), fract(o.z * .213), 0.); vY = aC.y; vN = normalize(mat3(im) * normal); vU = uv; vP = c.xyz;
        vec4 v = viewMatrix * c; float ro = sin(uTime * 1.9 + ph) * .10 * (.4 + g); vec2 q = mat2(cos(ro), sin(ro), -sin(ro), cos(ro)) * position.xy; v.xy += q * sc * .62; gl_Position = projectionMatrix * v;
      }`;
    const fs = pine => `uniform sampler2D uL; varying vec2 vU; varying vec3 vN, vP, vK; varying float vY;
      void main() {
        vec4 t = texture2D(uL, vU); float d = distance(vP, cameraPosition); if (t.a < mix(.5, .28, smoothstep(30., 140., d))) discard;
        vec3 n = normalize(vN + (t.r - .78) * .55);
        vec3 a = ${pine ? 'mix(vec3(.040, .112, .070), vec3(.100, .205, .082), vK.x)' : 'mix(vec3(.095, .205, .034), vec3(.245, .335, .052), vK.x)'};
        a *= mix(.62, 1.22, t.r) * ${pine ? 'mix(.66, 1.15, smoothstep(1., 7., vY))' : 'mix(.60, 1.16, smoothstep(2.6, 5.8, vY))'};
        float sh = mix(.42, 1., shadow(vP + uSun * .7, .002)) * cloudSh(vP.xz), nl = ramp(dot(n, uSun) * .82 + .12);
        vec3 o = lit(a, n, nl, sh); vec3 vd = normalize(vP - cameraPosition);
        o += a * uSunC * pow(max(dot(vd, uSun), 0.), 3.) * .9 * t.r * sh;
        gl_FragColor = vec4(airFog(o, vP), 1.);
      }`;
    const dfs = `uniform sampler2D uL; varying vec2 vU; varying vec3 vN, vP, vK; varying float vY; void main() { if (texture2D(uL, vU).a < .5) discard; gl_FragColor = vec4(1.); }`;
    const bark = toon({ color: 0x6d5138 }, .16), barkP = toon({ color: 0x5b4332 }, .16);
    // 树干：下粗上细、根张开，分两根杈
    const limb = (pts, rs, seg) => { const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 8, 1, seg || 7, false), a = g.attributes.position, P = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * (rs.length - 1), k = Math.min(rs.length - 2, Math.floor(t)); P.push(lerp(rs[k], rs[k + 1], t - k)); } const c = new T.CatmullRomCurve3(pts), v = V3(); for (let i = 0; i <= 8; i++) { c.getPointAt(i / 8, v); for (let j = 0; j <= (seg || 7); j++) { const k = i * ((seg || 7) + 1) + j; a.setXYZ(k, v.x + (a.getX(k) - v.x) * P[i], v.y + (a.getY(k) - v.y) * P[i], v.z + (a.getZ(k) - v.z) * P[i]); } } g.computeVertexNormals(); return g; };
    const trunk = T.mergeGeometries([limb([V3(0, -.5, 0), V3(.08, .5, 0), V3(-.05, 1.9, .05), V3(.06, 3.9, 0)], [.46, .25, .2, .1]), limb([V3(0, 1.8, .02), V3(.5, 2.7, .2), V3(1.2, 3.6, .35)], [.14, .1, .05], 5), limb([V3(-.02, 2, .04), V3(-.5, 2.9, -.1), V3(-1.1, 3.8, -.3)], [.14, .1, .05], 5)]);
    const trunkP = limb([V3(0, -.5, 0), V3(.03, 1, 0), V3(0, 3, 0), V3(0, 6.6, 0)], [.34, .2, .14, .03]);
    const L = { oak: [], pine: [] };
    const free = (x, z) => { const h = hAt(x, z), n = nAt(x, z); return h > 2.6 && n.y > .84 && segD(x, z, PATH) > 4 && Math.hypot(x - TOWER[0], z - TOWER[1]) > 18 && !taken(x, z, 1); };
    const spawnView = (x, z) => { const dx = x - 4, dz = z - 172, d = Math.hypot(dx, dz); return d < 13 || (dz < 0 && Math.abs(dx) < 14 + -dz * .42 && d < 120); };
    const put = (kind, x, z, s) => { L[kind].push({ x, z, y: hAt(x, z), s, a: rnd() * 6.28 }); SOLID.push({ x, z, r: .42 * s }); };
    for (let i = 0; i < 9000 && L.oak.length + L.pine.length < 620; i++) {
      const x = (rnd() - .5) * 560, z = (rnd() - .5) * 560, f = fbm(x * .017 + 70, z * .017 + 13, 3);
      if (f < .53 && rnd() > .035) continue; if (!free(x, z) || spawnView(x, z)) continue; if (SOLID.some(t => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
      const h = hAt(x, z); if (h > 52) continue; put(h > 24 || z < -90 ? 'pine' : 'oak', x, z, (.85 + rnd() * .6) * (h > 24 || z < -90 ? 1.15 : 1));
    }
    put('oak', -14.2, 156, 1.35); put('oak', 24, 156, 1.1); put('oak', 34.2, -4.6, .8);
    const mk = (g, m, dep, cap) => { const q = new T.InstancedMesh(g, m, cap); q.frustumCulled = false; q.castShadow = !!dep; if (dep && dep !== true) q.customDepthMaterial = dep; q.count = 0; scene.add(q); return q; };
    const kinds = ['oak', 'pine'].map(k => {
      const pine = k === 'pine', uni = { uL: { value: pine ? pineT : leafT } }, m = mat(VS, fs(pine), { uni, side: T.DoubleSide }), dm = mat(VS, dfs, { uni, side: T.DoubleSide }), tr = pine ? trunkP : trunk, bm = pine ? barkP : bark;
      return { L: L[k], near: mk(crown(pine ? 190 : 250, pine), m, dm, 90), far: mk(crown(pine ? 64 : 76, pine), m, null, 700), tn: mk(tr, bm, true, 90), tf: mk(tr, bm, null, 700) };
    });
    const M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = V3(), v = V3(); let lx = 1e9, lz = 0, lf = V3(); trees.L = L;
    return () => {
      const c = camera.position, f = U.uCF.value; if (Math.hypot(c.x - lx, c.z - lz) < 2.5 && lf.dot(f) > .985) return; lx = c.x; lz = c.z; lf.copy(f);
      kinds.forEach(K => {
        let a = 0, b = 0, t2 = 0;
        K.L.forEach(t => {
          const dx = t.x - c.x, dz = t.z - c.z, d = Math.hypot(dx, dz); if (d > 48 && dx * f.x + dz * f.z < d * .2) return;
          M.compose(v.set(t.x, t.y, t.z), q.setFromEuler(e.set(0, t.a, 0)), s.setScalar(t.s));
          if (d < 46 && a < 90) { K.near.setMatrixAt(a, M); K.tn.setMatrixAt(a++, M); } else { if (d > 90) { M.scale(s.setScalar(1)); } K.far.setMatrixAt(b++, M); if (d < 170) K.tf.setMatrixAt(t2++, M); }
        });
        K.near.count = K.tn.count = a; K.far.count = b; K.tf.count = t2; [K.near, K.tn, K.far, K.tf].forEach(x => { x.instanceMatrix.needsUpdate = true; });
      });
    };
  }

  // ---------- 石头 ----------
  function rocks() {
    const m = mat(`varying vec3 vP, vN; void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      `varying vec3 vP, vN; ${ROCK} void main() { vec3 n = normalize(vN), rn, c = rockC(vP * 1.6, n, rn) * 1.12; rn = normalize(mix(n, rn, .45)); float mo = smoothstep(.62, .86, rn.y + (texture(uNz, vP.xz * .12).g - .5) * .5); c = mix(c, grassC(vP.xz, vP.y) * .72, mo * .8);
        gl_FragColor = vec4(airFog(lit(c, rn, ramp(dot(rn, uSun)), shadow(vP, .001) * cloudSh(vP.xz)), vP), 1.); }`);
    const geo = k => { const g = new T.IcosahedronGeometry(1, 4), a = g.attributes.position, v = V3(), pl = [...Array(13)].map((_, i) => ({ n: V3(rnd() - .5, (rnd() - .4) * .9, rnd() - .5).normalize(), d: .66 + rnd() * .22 })); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); pl.forEach(p => { const d = v.dot(p.n); if (d > p.d) v.addScaledVector(p.n, (p.d - d) * .92); }); v.multiplyScalar(1 + (fbm(v.x * 2 + k * 9, v.y * 2 + v.z * 2.3, 3) - .5) * .22); v.y *= .78; a.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
    const M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    [0, 1, 2].forEach(k => {
      const L = [];
      for (let i = 0; i < 1600 && L.length < 60; i++) { const x = (rnd() - .5) * 540, z = (rnd() - .5) * 540, h = hAt(x, z), n = nAt(x, z); if (h < -1 || h > 80 || n.y > .9 && rnd() > .12 || segD(x, z, PATH) < 4 || Math.hypot(x - 4, z - 172) < 9 || taken(x, z, 1.5)) continue; L.push([x, h, z, (.35 + Math.pow(rnd(), 2.4) * 2.5)]); }
      if (k === 0) L.push([20.8, hAt(20.8, 161), 161, 1.15], [21.6, hAt(21.6, 159.4), 159.4, .6]);
      if (k === 1) L.push([-8.5, hAt(-8.5, 167), 167, .7]);
      const r = new T.InstancedMesh(geo(k), m, L.length); r.castShadow = true; r.frustumCulled = false;
      L.forEach((o, i) => { r.setMatrixAt(i, M.compose(V3(o[0], o[1] + o[3] * .16, o[2]), q.setFromEuler(e.set((rnd() - .5) * .4, rnd() * 6.28, (rnd() - .5) * .4)), V3(o[3] * (.9 + rnd() * .5), o[3], o[3] * (.9 + rnd() * .4)))); if (o[3] > .5) SOLID.push({ x: o[0], z: o[2], r: o[3] * .95, top: o[1] + o[3] * .9, dome: o[1] - o[3] * .1, stand: 1 }); });
      scene.add(r);
    });
  }

  // ---------- 水、瀑布、天 ----------
  const SKYF = `
  float n3(vec3 p) { vec3 a = abs(p); vec2 u = texture(uNz, p.xz * .25 + p.y * .11).rg; return u.r * .68 + u.g * .32; }
  vec3 skyC(vec3 d) {
    float e = max(d.y, 0.); vec3 c = mix(uHor, uZen, 1. - exp(-e * 3.4)); float s = max(dot(d, uSun), 0.);
    c = mix(c, uGlow, pow(s, 5.) * .42 * (1. - e * .5)); c += uGlow * pow(s, 60.) * .35; return c;
  }`;
  function water() {
    const m = mat(`varying vec3 vP; void main() { vec4 w = vec4(position, 1.); w.xz += floor(cameraPosition.xz / 8.) * 8.; vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      `varying vec3 vP; ${SKYF}
      void main() {
        vec2 p = vP.xz; float ins = step(max(abs(p.x), abs(p.y)), WW * .5 - 1.), dep = ins > .5 ? -hAt(p).x : 16.; if (dep < -.35) discard; vec3 v = vP - cameraPosition; float d = length(v); v /= d;
        vec2 f1 = uWind * uTime * .012, f2 = vec2(-uWind.y, uWind.x) * uTime * .009;
        vec4 a = texture(uNz, p * .030 + f1), b = texture(uNz, p * .071 - f2 + a.rg * .05), b2 = texture(uNz, p * .0085 + f1 * .4);
        float am = mix(1., .25, smoothstep(40., 500., d)); vec3 n = normalize(vec3((a.r + b.g - 1.) * .30 * am, 1., (a.g + b.r - 1.) * .30 * am));
        vec3 dc = mix(vec3(.130, .420, .390), vec3(.030, .200, .270), smoothstep(.4, 5., dep)); dc = mix(dc, vec3(.018, .115, .205), smoothstep(5., 15., dep)); dc *= mix(.84, 1.16, b2.r);
        float cl = cloudSh(p) * shadow(vP, .001); vec3 o = dc * (uSkyC * 1.1 + uSunC * .72 * cl);
        vec3 r = reflect(v, n); r.y = abs(r.y); float fr = .04 + .96 * pow(1. - max(dot(-v, n), 0.), 4.); o = mix(o, skyC(r), clamp(fr, 0., 1.) * .78);
        float sp = pow(max(dot(normalize(reflect(v, normalize(n + vec3(b.b - .5, 0., a.b - .5) * .5))), uSun), 0.), 180.); o += uSunC * smoothstep(.25, .6, sp) * 1.6 * cl;
        // 岸边一圈圈往上推的白沫
        float w1 = fract(dep * .85 + uTime * .16 + a.g * .55), fo = smoothstep(.80, .95, w1) * smoothstep(2., .25, dep) * smoothstep(.36, .56, b.g), ed = smoothstep(.34 + a.g * .22, .12, dep);
        float fm = clamp(max(fo * .8, ed), 0., 1.); o = mix(o, vec3(.92, .97, 1.) * (uSkyC + uSunC * .75 * cl), fm);
        float al = mix(smoothstep(-.2, 1.9, dep) * .72 + .26, 1., smoothstep(12., 70., d)); al = max(al, fm);
        gl_FragColor = vec4(airFog(o, vP), al);
      }`, { transparent: true, depthWrite: false });
    const g = new T.BufferGeometry(), R = [0, 40, 120, 400, 1200, 4000], p = [], ix = [], K = 40;
    R.forEach(r => { for (let i = 0; i < K; i++) p.push(Math.cos(i / K * 6.2832) * r, 0, Math.sin(i / K * 6.2832) * r); });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < K; i++) { const a = j * K + i, b = j * K + (i + 1) % K; ix.push(a, b, a + K, b, b + K, a + K); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 5; m.side = T.DoubleSide; scene.add(q);
  }
  function fall() {
    // 从平顶崖往湖这边找一条下坡的线，水帘就贴着它挂下来
    const lines = []; const D = V3(22 - FALL.cx, 0, 2 - FALL.cz).normalize(), S = V3(-D.z, 0, D.x); let t0 = 0;
    for (let t = 10; t < 130; t += .5) if (hAt(FALL.cx + D.x * t, FALL.cz + D.z * t) < FALL.top - 4) { t0 = t - 6; break; }
    const pts = []; let y = 1e9, t = t0; for (; t < t0 + 120; t += .7) { const h = hAt(FALL.cx + D.x * t, FALL.cz + D.z * t) + .35; y = Math.min(y - .02, h); if (y < .1) { pts.push([t, .05]); break; } pts.push([t, y]); }
    const p = [], u = [], ix = [], K = 8, sl = [], st = []; let len = 0;
    pts.forEach((q, j) => { const a = pts[Math.max(0, j - 2)], b = pts[Math.min(pts.length - 1, j + 2)]; sl.push(clamp((a[1] - b[1]) / Math.max(.1, b[0] - a[0]), 0, 3)); });
    pts.forEach((q, j) => { if (j) len += Math.hypot(q[0] - pts[j - 1][0], q[1] - pts[j - 1][1]); for (let i = 0; i <= K; i++) { const s = (i / K - .5) * (6.4 + j / pts.length * 3), x = FALL.cx + D.x * q[0] + S.x * s, z = FALL.cz + D.z * q[0] + S.z * s; p.push(x + D.x * .5, Math.max(q[1] + .25, Math.min(hAt(x, z) + .22, q[1] + .9)), z + D.z * .5); u.push(i / K, len); st.push(sst(.25, 1.1, sl[j])); } });
    for (let j = 0; j < pts.length - 1; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i; ix.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('aS', new T.Float32BufferAttribute(st, 1)); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    scene.add(new T.Mesh(g, mat(`attribute float aS; varying float vS; varying vec2 vU; varying vec3 vP; void main() { vS = aS; vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      `varying float vS; varying vec2 vU; varying vec3 vP; void main() { float q = mix(.10, 1., vS), a = texture(uNz, vec2(vU.x * .42, vU.y * mix(.05, .012, vS) - uTime * .30 * q)).r, b = texture(uNz, vec2(vU.x * 1.1 + .3, vU.y * mix(.11, .03, vS) - uTime * .52 * q)).g; float s = smoothstep(mix(.62, .30, vS), mix(.90, .72, vS), a * .55 + b * .5), e = smoothstep(0., .16, vU.x + (b - .5) * .14) * smoothstep(1., .84, vU.x + (a - .5) * .14);
        vec3 c = mix(mix(vec3(.06, .27, .32), vec3(.36, .62, .70), vS), vec3(.96, 1., 1.), s) * (uSkyC * 1.1 + uSunC * .8 * cloudSh(vP.xz)); gl_FragColor = vec4(airFog(c, vP), e * mix(.80, 1., s)); }`, { transparent: true, depthWrite: false, side: T.DoubleSide })));
    const q = pts[pts.length - 1], x = FALL.cx + D.x * (q[0] + 1), z = FALL.cz + D.z * (q[0] + 1);
    const mist = mat(`varying vec2 vU; varying float vA; varying vec3 vP; attribute vec4 aO; void main() { float t = fract(uTime * .12 + aO.w); vec3 c = vec3(${x.toFixed(1)}, .4, ${z.toFixed(1)}) + vec3((aO.x - .5) * 13., t * 7. * aO.y, (aO.z - .5) * 13.); vP = c; vU = position.xy; vA = sin(t * 3.1416); vec4 v = viewMatrix * vec4(c, 1.); v.xy += position.xy * (2.4 + t * 4.2); gl_Position = projectionMatrix * v; }`,
      `varying vec2 vU; varying float vA; varying vec3 vP; void main() { float r = smoothstep(1., .1, length(vU)); gl_FragColor = vec4(airFog(vec3(.95, .98, 1.) * (uSkyC + uSunC * .6), vP), r * r * vA * .20); }`, { transparent: true, depthWrite: false });
    const pg = new T.PlaneGeometry(2, 2), a = new Float32Array(26 * 4).map(() => rnd()); pg.setAttribute('aO', new T.InstancedBufferAttribute(a, 4)); const im = new T.InstancedMesh(pg, mist, 26); im.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); im.frustumCulled = false; im.renderOrder = 6; scene.add(im);
  }
  function sky() {
    const m = mat(`varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 100., 1.); gl_Position = p.xyww; }`,
      `varying vec3 vD; ${SKYF}
      float cl(vec3 d, float e) { vec2 u = vec2(atan(d.z, d.x), 0.); vec2 q = d.xz / (e + .20); float a = texture(uNz, q * .062 + uTime * .00035).r, b = texture(uNz, q * .21 + uTime * .0006 + .3).g, c = texture(uNz, q * .62 + .1).b; return a * .66 + b * .26 + c * .10; }
      void main() {
        vec3 d = normalize(vD); vec3 c = skyC(d); float e = max(d.y, .0);
        float s = max(dot(d, uSun), 0.); c += uSunC * smoothstep(.99935, .99965, s) * 3.; c += uGlow * pow(s, 900.) * 1.2;
        // 一朵朵的云：下面平、上面鼓，朝着太阳的那边亮
        float k = cl(d, e), cov = .60, a = smoothstep(cov, cov + .16, k) * smoothstep(.16, .42, e) * .55;
        float k2 = cl(normalize(d + uSun * .10 + vec3(0., .035, 0.)), max(d.y + .05, 0.)); float li = smoothstep(.10, -.10, k2 - k) * .75 + smoothstep(cov + .02, cov + .16, k) * .12;
        vec3 wc = mix(mix(uZen, uHor, .55) * .86, uSkyC * .55 + uSunC * .74, clamp(li + .22, 0., 1.)); wc = mix(wc, mix(uHor, uGlow, pow(s, 4.) * .8), smoothstep(.30, .03, e) * .72);
        c = mix(c, wc, a * .95); gl_FragColor = vec4(c, 1.);
      }`, { side: T.BackSide, depthWrite: false });
    const q = new T.Mesh(new T.SphereGeometry(1, 48, 32), m); q.frustumCulled = false; q.renderOrder = -10; scene.add(q);
    const CW = 384, CH = 224, puff = k => {
      const B = [], n = 15; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, x = t * 128 + (rnd() - .5) * 22, top = (1 - t * t) * (46 + rnd() * 34), R = 24 + (1 - Math.abs(t)) * 20 + rnd() * 9; B.push([x, 0, 0, R]); for (let q = 1; q * 20 < top; q++) B.push([x + (rnd() - .5) * 34, q * 20, (rnd() - .4) * 22, R * (1.02 - q * .10) * (.78 + rnd() * .34)]); }
      const d = new Uint8Array(CW * CH * 4);
      for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
        const wob = (fbm(i * .045 + k * 40, j * .045, 4) - .5), x = i - CW / 2 + wob * 26, y = CH - 60 - j + (fbm(i * .04, j * .04 + k * 31, 3) - .5) * 20; let nx = 0, ny = 0, nz = 0, w = 0, cov = 0;
        for (const b of B) { const dx = x - b[0], dy = (y - b[1]) * (y < b[1] && b[1] === 0 ? 2.3 : 1), r2 = b[3] * b[3], dd = dx * dx + dy * dy; if (dd < r2) { const z = Math.sqrt(r2 - dd), e = Math.exp((z + b[2]) * .16); nx += dx / b[3] * e; ny += dy / b[3] * e; nz += z / b[3] * e; w += e; cov = Math.max(cov, 1 - Math.sqrt(dd) / b[3]); } }
        const q = (j * CW + i) * 4; if (!w) { d[q] = d[q + 1] = 128; continue; } const f = (fbm(i * .09 + 9, j * .09 + k * 17, 3) - .5) * .5; d[q] = 127.5 + 127 * clamp(nx / w + f, -1, 1); d[q + 1] = 127.5 + 127 * clamp(ny / w + f, -1, 1); d[q + 2] = 255 * clamp(y / 110, 0, 1); d[q + 3] = 255 * sst(.02, .26, cov + wob * .16);
      }
      const t = new T.DataTexture(d, CW, CH); t.flipY = true; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
    };
    const cm = [0, 1, 2, 3].map(k => mat(`uniform vec3 uC; varying vec2 vU; varying vec3 vR, vS; attribute vec4 aO;
      void main() { float a = aO.x + uTime * .0011, e = aO.y; vec3 d = vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e)), R = normalize(vec3(cos(a), 0., sin(a))), Up = cross(R, d) ; vU = uv; if (aO.w > .5) vU.x = 1. - vU.x;
        vec3 p = d * 1500. + (R * position.x * 1.72 + Up * position.y) * aO.z; vR = d; vS = vec3(dot(uSun, R) * (aO.w > .5 ? -1. : 1.), dot(uSun, Up), -dot(uSun, d)); vec4 c = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(p, 1.); gl_Position = c.xyww; }`,
      `uniform sampler2D uL; varying vec2 vU; varying vec3 vR, vS; void main() { vec4 t = texture2D(uL, vU); vec2 q = t.rg * 2. - 1.; vec3 n = normalize(vec3(q, sqrt(max(.05, 1. - dot(q, q)))));
        float l = dot(n, normalize(vS)), s = max(dot(normalize(vR), uSun), 0.), li = smoothstep(-.35, .75, l * .8 + t.b * .42);
        vec3 c = mix(mix(uZen, uHor, .62) * .84, uSkyC * .50 + uSunC * .76, li); c += uGlow * pow(s, 8.) * (1. - t.a * .6) * .9; c = mix(c, mix(uHor, uGlow, pow(s, 4.) * .7), smoothstep(.22, .02, vR.y) * .55); gl_FragColor = vec4(c, t.a * smoothstep(0., .05, vR.y + .02) * .97); }`, { uni: { uL: { value: puff(k) } }, transparent: true, depthWrite: false }));
    cm.forEach((m2, k) => { const n = 7, g = new T.PlaneGeometry(2, 2), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const lo = i % 3 !== 2; a.set([(i + k / 4) / n * 6.283 + (rnd() - .5) * .5, lo ? .10 + rnd() * .09 : .19 + rnd() * .08, lo ? 190 + rnd() * 170 : 120 + rnd() * 80, rnd()], i * 4); } g.setAttribute('aO', new T.InstancedBufferAttribute(a, 4)); const im = new T.InstancedMesh(g, m2, n); im.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); im.frustumCulled = false; im.renderOrder = -9; scene.add(im); });
    // 海上远远的几座岛
    const fm = mat(`varying vec3 vP, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, `varying vec3 vP, vN; void main() { vec3 n = normalize(vN); vec3 a = mix(vec3(.30, .27, .22), vec3(.17, .27, .09), smoothstep(.5, .8, n.y)); gl_FragColor = vec4(airFog(lit(a, n, ramp(dot(n, uSun)), 1.), vP), 1.); }`);
    [[-620, -720, 260, 150], [520, -900, 340, 210], [980, -260, 300, 120], [-1050, 80, 380, 170], [760, 620, 300, 130], [-560, 900, 330, 150], [130, 1150, 380, 120]].forEach((o, i) => {
      const g = new T.PlaneGeometry(2, 2, 46, 46).rotateX(-Math.PI / 2), a = g.attributes.position; for (let k = 0; k < a.count; k++) { const x = a.getX(k), z = a.getZ(k), r = Math.hypot(x, z) + (fbm(x * 2 + i * 7, z * 2, 3) - .5) * .6, f = 1 - sst(.15, .95, r); a.setY(k, (f * (.35 + .95 * (1 - Math.abs(2 * fbm(x * 2.2 + i * 11, z * 2.2 + 4, 4) - 1))) - .06) * .9); } g.computeVertexNormals();
      const q = new T.Mesh(g, fm); q.position.set(o[0], -4, o[1]); q.scale.set(o[2], o[3], o[2]); scene.add(q);
    });
  }

  // ---------- 灯塔、房子、石头拱门 ----------
  const part = (g, m, x, y, z, p) => { const q = new T.Mesh(g, m); q.position.set(x || 0, y || 0, z || 0); q.castShadow = q.receiveShadow = true; (p || scene).add(q); return q; };
  const fuse = (root, side) => {
    const all = []; root.traverse(o => { if (!o.isMesh) all.push(o); }); const col = new T.Color();
    all.forEach(o => { const L = o.children.filter(q => q.isMesh && q.material.isMeshToonMaterial && q.material.gradientMap === rampT && !q.material.map && !q.material.transparent); if (L.length < 2) return;
      const m = T.mergeGeometries(L.map(q => { q.updateMatrix(); let g = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry.clone(); Object.keys(g.attributes).forEach(k => { if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); }); g.applyMatrix4(q.matrix); const n = g.attributes.position.count, c = new Float32Array(n * 3); col.copy(q.material.color); for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g; }));
      L.forEach(q => o.remove(q)); part(m, toon({ vertexColors: true, side: side || T.FrontSide }, .34), 0, 0, 0, o); });
  };
  function props() {
    const wh = toon({ color: 0xf2ead8 }), red = toon({ color: 0xc8502f }), st = toon({ color: 0x9a9080 }), wood = toon({ color: 0x7b5636 }), gl2 = new T.MeshBasicMaterial({ color: 0xffe9a8 }), blue = toon({ color: 0x2f7fa0 });
    const tw = new T.Group(), ty = hAt(TOWER[0], TOWER[1]); tw.position.set(TOWER[0], ty - .6, TOWER[1]); scene.add(tw);
    const lat = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 28);
    part(lat([[5.4, 0], [5.2, 1.6], [4.2, 2.2], [4.1, 2.6]]), st, 0, 0, 0, tw);
    for (let i = 0; i < 6; i++) { const r = y => 3.5 - y * .072; const a = 2.5 + i * 3.4; part(lat([[r(a), a], [r(a + 3.4), a + 3.4]]), i % 2 ? red : wh, 0, 0, 0, tw); }
    part(lat([[2, 22.6], [3.3, 23.1], [3.3, 23.6], [1.6, 23.6]]), st, 0, 0, 0, tw); part(new T.CylinderGeometry(1.5, 1.5, 2.6, 12), gl2, 0, 24.9, 0, tw).castShadow = false;
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; part(new T.CylinderGeometry(.09, .09, 2.7, 5), st, Math.cos(a) * 1.8, 24.9, Math.sin(a) * 1.8, tw); }
    part(lat([[2.5, 26.1], [1.5, 27.6], [.25, 28.7], [.18, 30], [0, 30.1]]), red, 0, 0, 0, tw); SOLID.push({ x: TOWER[0], z: TOWER[1], r: 5.2 }); fuse(tw);
    // 红瓦白墙的小房子（和现在游戏里第一座岛的一样）
    const tile = cv(128, 128, (g, w) => { g.fillStyle = '#c4512f'; g.fillRect(0, 0, w, w); for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++) { const x = i * 16 - (j % 2) * 8, y = j * 16, l = rnd(); g.fillStyle = 'rgb(' + (182 + l * 46 | 0) + ',' + (72 + l * 26 | 0) + ',' + (40 + l * 20 | 0) + ')'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 15, y); g.lineTo(x + 15, y + 9); g.quadraticCurveTo(x + 7.5, y + 18, x, y + 9); g.fill(); } }); tile.wrapS = tile.wrapT = T.RepeatWrapping;
    const roofM = toon({ map: tile, side: T.DoubleSide }, .2);
    const house = (x, z, a, w, d) => {
      const g = new T.Group(), y = hAt(x, z); g.position.set(x, y - .35, z); g.rotation.y = a; scene.add(g); const H = 3;
      part(new T.BoxGeometry(w + .3, .9, d + .3), st, 0, .25, 0, g); part(new T.BoxGeometry(w, H, d), wh, 0, .6 + H / 2, 0, g);
      const R = 2.1, ov = .55, sl = Math.hypot(d / 2 + ov, R), an = Math.atan2(R, d / 2 + ov);
      const gb = new T.Shape(); gb.moveTo(-d / 2, 0); gb.lineTo(d / 2, 0); gb.lineTo(0, R * d / (d + ov * 2)); const gg = new T.ExtrudeGeometry(gb, { depth: w - .02, bevelEnabled: false }); part(gg, wh, -w / 2 + .01, .6 + H, 0, g).rotation.y = Math.PI / 2;
      [1, -1].forEach(s => { const rg = new T.BoxGeometry(w + 1, .16, sl), uv = rg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 2.4), uv.getY(i) * 1.6); const q = part(rg, roofM, 0, .6 + H + R / 2 + .04, s * (d / 2 + ov) / 2, g); q.rotation.x = s * an; });
      part(new T.BoxGeometry(1.15, 2.1, .16), blue, -w * .12, 1.62, d / 2 + .02, g); part(new T.BoxGeometry(1.4, .16, .3), wood, -w * .12, 2.76, d / 2 + .04, g);
      [.27, -.38].forEach(k => { part(new T.BoxGeometry(1.15, 1.1, .12), gl2, w * k, 2.1, d / 2 + .02, g).castShadow = false; part(new T.BoxGeometry(1.4, .14, .3), wood, w * k, 1.5, d / 2 + .06, g); part(new T.BoxGeometry(.08, 1.1, .16), wood, w * k, 2.1, d / 2 + .03, g); part(new T.BoxGeometry(1.15, .08, .16), wood, w * k, 2.1, d / 2 + .03, g); });
      // 背面两扇、两头各一扇，绕着房子走一圈哪面都不秃
      [[w * .24, -d / 2 - .02, 0], [-w * .24, -d / 2 - .02, 0], [w / 2 + .02, 0, 1], [-w / 2 - .02, 0, 1]].forEach(q => { const B = (x2, y2, z2) => new T.BoxGeometry(q[2] ? z2 : x2, y2, q[2] ? x2 : z2); part(B(1.0, 1.0, .12), gl2, q[0], 2.12, q[1], g).castShadow = false; part(B(1.25, .13, .30), wood, q[0], 1.56, q[1], g); part(B(1.18, .11, .20), wood, q[0], 2.66, q[1], g); part(B(.07, 1.0, .17), wood, q[0], 2.12, q[1], g); part(B(1.0, .07, .17), wood, q[0], 2.12, q[1], g); });
      part(new T.BoxGeometry(.8, 1.8, .8), st, w * .28, .6 + H + R + .1, -.5, g); BOXES.push({ x, z, c: Math.cos(a), s: Math.sin(a), hw: w / 2 + .15, hd: d / 2 + .15, top: y + 99, bot: -99 }); fuse(g);
    };
    house(52, 92, .35, 7.4, 5); house(66, 84, -.25, 6.2, 4.6); house(70, 102, .9, 7, 5); house(38, 99, .1, 5.6, 4.4);
    // 草坡上的旧石拱：一根断了
    const rk = toon({ color: 0xa39a86 }, .25), arch = new T.Group(); arch.position.set(-42, hAt(-42, 100) - .4, 100); arch.rotation.y = .5; scene.add(arch);
    const bl = (w, h, d, x, y, z, r) => { const g = new T.BoxGeometry(w, h, d, 2, 2, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) + (vn(a.getX(i) * 9 + x * 3, a.getY(i) * 9) - .5) * .12, a.getY(i) + (vn(a.getZ(i) * 9, a.getX(i) * 9 + y) - .5) * .1, a.getZ(i) + (vn(a.getY(i) * 9 + z, a.getZ(i) * 9) - .5) * .12); g.computeVertexNormals(); const q = part(g, rk, x, y, z, arch); q.rotation.z = r || 0; return q; };
    for (let i = 0; i < 5; i++) { bl(1.3, 1.05, 1.25, -2.6, .6 + i * 1.03, 0, (rnd() - .5) * .05); if (i < 3) bl(1.3, 1.05, 1.25, 2.6, .6 + i * 1.03, 0, (rnd() - .5) * .05); }
    for (let i = 0; i < 4; i++) { const a = Math.PI - i * .33; bl(1.15, 1, 1.2, Math.cos(a) * 2.6, 5.5 + Math.sin(a) * 2.2, 0, a - Math.PI / 2); } bl(1.3, 1, 1.2, 4.6, .3, 1.5, 1.2); bl(1.2, .9, 1.1, 1.1, .2, 2.6, .5); SOLID.push({ x: -42 - 2.6 * Math.cos(.5), z: 100 + 2.6 * Math.sin(.5), r: 1 }, { x: -42 + 2.6 * Math.cos(.5), z: 100 - 2.6 * Math.sin(.5), r: 1 }); fuse(arch);
    // 天上的鸟
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute([0, 0, .5, 0, 0, -.4, 1.9, 0, -.5, 0, 0, .5, -1.9, 0, -.5, 0, 0, -.4], 3)); const ba = new Float32Array(14 * 4).map(() => rnd()); bg.setAttribute('aO', new T.InstancedBufferAttribute(ba, 4));
    const bm = mat(`attribute vec4 aO; varying vec3 vP; void main() { float t = uTime * (.07 + aO.w * .04) + aO.x * 6.28, R = 26. + aO.y * 34.; vec3 c = vec3(16. + cos(t) * R, 46. + aO.z * 20., 12. + sin(t) * R); float f = sin(uTime * 5. + aO.y * 30.) * smoothstep(-.2, .6, sin(uTime * .6 + aO.x * 9.)); vec3 p = position * .9; p.y += abs(p.x) * (f * .7 + .12); float a = -t; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; vP = c + p; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, `varying vec3 vP; void main() { gl_FragColor = vec4(airFog(vec3(.85, .88, .9) * (uSkyC * .8 + uSunC * .4), vP), 1.); }`, { side: T.DoubleSide });
    const bi = new T.InstancedMesh(bg, bm, 14); bi.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); bi.frustumCulled = false; scene.add(bi);
    // 空气里飘的小绒毛
    const dg = new T.PlaneGeometry(1, 1), da = new Float32Array(160 * 4).map(() => rnd()); dg.setAttribute('aO', new T.InstancedBufferAttribute(da, 4));
    const dm = mat(`attribute vec4 aO; varying vec2 vU; varying float vA; void main() { vec3 L = vec3(34., 9., 34.), p = aO.xyz * L + vec3(uWind.x * uTime * 1.1, sin(uTime * .5 + aO.w * 30.) * .8, uWind.y * uTime * 1.1); vec3 c = uP + uCF * 9. + vec3(0., 3.4, 0.); p = mod(p - c + L * .5, L) - L * .5 + c; vA = .5 + .5 * sin(uTime * 1.3 + aO.w * 50.); vU = uv * 2. - 1.; vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * (.035 + .035 * aO.w); gl_Position = projectionMatrix * v; }`, `varying vec2 vU; varying float vA; void main() { float r = smoothstep(1., .2, length(vU)); gl_FragColor = vec4((uSunC + uSkyC) * .9, r * vA * .7); }`, { transparent: true, depthWrite: false });
    const di = new T.InstancedMesh(dg, dm, 160); di.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); di.frustumCulled = false; di.renderOrder = 8; scene.add(di);
  }

  // ---------- 主角：正常身材（约五个半头高），配色和游戏里的一样 ----------
  function hero() {
    const root = new T.Group(), M = {}, mt = (k, c, r) => M[k] || (M[k] = toon({ color: c }, r == null ? .5 : r));
    const skin = M.s = toon({ color: 0xe9b592, gradientMap: rampS }, .3), jac = mt('j', 0x35807a, .3), jd = mt('jd', 0x23595a, .3), trim = mt('w', 0xe9dfc4, .3), pant = mt('p', 0x4b4a5c, .2), boot = mt('b', 0x80553a, .25), bootD = mt('bd', 0x553523, .2), hair = mt('h', 0x47301f, .5), bag = mt('g', 0xcf9a3c, .3), bagD = mt('gd', 0x7d5330, .25), scarf = mt('r', 0xd9573a, .4), belt = mt('e', 0x5d3d26, .2), gold = mt('au', 0xe8c15a, .5);
    const G2 = (p, x, y, z) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); p.add(g); return g; };
    const lat = (pts, sx, sz, seg) => { if (pts[0][1] > pts[pts.length - 1][1]) pts = pts.slice().reverse(); const g = new T.LatheGeometry(new T.CatmullRomCurve3(pts.map(p => V3(p[0], p[1], 0))).getPoints(pts.length * 4).map(p => new T.Vector2(Math.max(p.x, .0005), p.y)), seg || 20); g.scale(sx || 1, 1, sz || 1); g.computeVertexNormals(); return g; };
    const ball = (r, sx, sy, sz) => new T.SphereGeometry(r, 20, 16).scale(sx || 1, sy || 1, sz || 1);
    const hips = G2(root, 0, .84, 0), chest = G2(hips, 0, .06, 0), neck = G2(chest, 0, .43, 0), head = G2(neck, 0, .070, .012); head.scale.setScalar(1.24);
    part(ball(.118, 1.08, .86, .84), pant, 0, -.03, 0, hips);
    // 上身：束腰的外衣，下摆盖到大腿，皮带、滚边
    part(lat([[.128, .41], [.152, .33], [.146, .22], [.118, .10], [.114, .055]], 1.12, .80, 26), jac, 0, 0, 0, chest); part(lat([[.03, .462], [.078, .448], [.112, .425], [.132, .395]], 1.12, .80, 26), jac, 0, 0, 0, chest);
    const skirt = G2(chest, 0, .05, 0); part(lat([[.116, .015], [.134, -.03], [.164, -.12], [.188, -.205]], 1.06, .86, 26), toon({ color: 0x35807a, side: T.DoubleSide }, .3), 0, 0, 0, skirt); part(lat([[.186, -.188], [.194, -.206], [.188, -.222]], 1.06, .86, 26), trim, 0, 0, 0, skirt);
    part(lat([[.116, .028], [.126, .050], [.116, .074]], 1.12, .84, 24), belt, 0, 0, 0, chest); part(new T.TorusGeometry(.022, .007, 6, 14), gold, 0, .050, .106, chest); part(ball(.045, 1.0, 1.15, .6), bagD, .125, -.005, .035, chest);
    part(new T.BoxGeometry(.018, .30, .012), trim, 0, .235, .118, chest).rotation.x = -.04; part(lat([[.040, .42], [.038, .47], [.038, .54]]), skin, 0, 0, 0, chest);
    // 围巾：脖子上两圈 + 后面两条飘带
    part(new T.TorusGeometry(.070, .030, 10, 24).rotateX(Math.PI / 2).scale(1.08, 1, 1), scarf, 0, .452, .004, chest); part(new T.TorusGeometry(.060, .026, 10, 24).rotateX(Math.PI / 2).scale(1.08, 1, 1.05), scarf, 0, .480, .010, chest).rotation.x = .16;
    const tails = [0, 1].map(k => { const n = 9, g = new T.PlaneGeometry(1, 1, 1, n), q = new T.Mesh(g, toon({ color: k ? 0xc94c32 : 0xd9573a, side: T.DoubleSide }, .4)); q.castShadow = true; q.frustumCulled = false; scene.add(q); return { q, n, k, P: [...Array(n + 1)].map(() => V3()), V: [...Array(n + 1)].map(() => V3()), len: k ? .050 : .066, w: k ? .036 : .046 }; });
    // 背包：小一点，皮盖子、两个扣、上面卷着毯子
    const pk = G2(chest, 0, .215, -.150); part(lat([[.0, -.125], [.072, -.122], [.098, -.06], [.100, .04], [.086, .105], [.0, .118]], 1.06, .64, 22), bag, 0, 0, 0, pk); part(new T.SphereGeometry(.106, 20, 10, 0, 6.2832, 0, 1.45).scale(1.02, .86, .72), bagD, 0, .040, -.004, pk); part(new T.CapsuleGeometry(.034, .17, 4, 12).rotateZ(Math.PI / 2), mt('roll', 0x8a9a66, .3), 0, .158, .002, pk); [1, -1].forEach(s => { part(new T.TorusGeometry(.036, .006, 6, 14).rotateY(Math.PI / 2), bagD, s * .06, .158, .002, pk); part(new T.BoxGeometry(.016, .085, .008), belt, s * .042, .000, -.070, pk); part(ball(.009), gold, s * .042, -.030, -.074, pk); });
    [1, -1].forEach(s => { const q = part(new T.TorusGeometry(.128, .011, 6, 22, Math.PI * 1.1), bagD, s * .080, .262, -.004, chest); q.rotation.set(0, Math.PI / 2, -.16); q.scale.set(.92, 1.14, 1); });
    // 头：脸往下收一点，眼睛大，帽子往后戴
    { const g = new T.SphereGeometry(.112, 30, 24), a = g.attributes.position; for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const t = clamp(-y / .112, 0, 1); x *= .97 - .30 * t * t; z *= 1 - .12 * t * t; if (z > 0) z *= .96; y *= 1.06; a.setXYZ(i, x, y, z); } g.computeVertexNormals(); part(g, skin, 0, .105, 0, head); }
    [1, -1].forEach(s => part(ball(.024, .5, 1, .8), skin, s * .107, .098, -.006, head)); part(ball(.0085, 1, .8, 1), skin, 0, .078, .108, head);
    const eye = cv(512, 256, g => { const E = (x, m) => { g.save(); g.translate(x, 118); g.scale(m, 1); g.fillStyle = '#fffaf4'; g.beginPath(); g.ellipse(0, 0, 37, 46, 0, 0, 7); g.fill(); g.fillStyle = '#4a2c1c'; g.beginPath(); g.ellipse(-3, 4, 27, 39, 0, 0, 7); g.fill(); g.fillStyle = '#9a5c30'; g.beginPath(); g.ellipse(-3, 18, 19, 22, 0, 0, 7); g.fill(); g.fillStyle = '#23130c'; g.beginPath(); g.ellipse(-3, 4, 11, 17, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-13, -14, 10, 0, 7); g.fill(); g.beginPath(); g.arc(9, 20, 5, 0, 7); g.fill(); g.strokeStyle = '#2d1b14'; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.moveTo(-38, -16); g.quadraticCurveTo(-8, -62, 38, -22); g.lineTo(46, -30); g.stroke(); g.lineWidth = 10; g.strokeStyle = '#47301f'; g.beginPath(); g.moveTo(-32, -78); g.quadraticCurveTo(4, -92, 38, -74); g.stroke(); g.restore(); g.fillStyle = 'rgba(232,116,92,.30)'; g.beginPath(); g.ellipse(x + (x > 256 ? 34 : -34), 182, 34, 18, 0, 0, 7); g.fill(); }; E(344, 1); E(168, -1); g.strokeStyle = '#a4503c'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(236, 226); g.quadraticCurveTo(256, 238, 278, 225); g.stroke(); });
    { const g = new T.SphereGeometry(.1135, 30, 20, Math.PI / 2 - .86, 1.72, 1.16, .92), a = g.attributes.position; for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const t = clamp(-y / .112, 0, 1); x *= .97 - .30 * t * t; z *= (1 - .12 * t * t) * .96; y *= 1.06; a.setXYZ(i, x, y, z); } g.computeVertexNormals(); part(g, toon({ map: eye, transparent: true, depthWrite: false, gradientMap: rampS }, 0), 0, .105, .0012, head).castShadow = false; }
    const cap = G2(head, 0, .128, -.012); cap.rotation.x = -.20; part(new T.SphereGeometry(.1235, 26, 14, 0, 6.2832, 0, 1.46).scale(1, 1.10, 1.08), mt('c', 0x2d8a84, .35), 0, 0, 0, cap); part(new T.TorusGeometry(.1235, .0075, 6, 32).rotateX(Math.PI / 2).scale(1, 1, 1.08), jd, 0, .013, 0, cap); part(ball(.012), jd, 0, .138, 0, cap);
    { const g = new T.SphereGeometry(.128, 20, 5, Math.PI / 2 - .95, 1.9, 1.38, .20), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = clamp((1.58 - Math.acos(clamp(y / .128, -1, 1))) / .20, 0, 1); a.setXYZ(i, x * (1 + (1 - k) * .02), .016 - (1 - k) * .020 - x * x * 1.4, z * 1.06 + (1 - k) * .072 * (1 - Math.pow(Math.abs(x) / .13, 2.4))); } g.computeVertexNormals(); part(g, toon({ color: 0x23595a, side: T.DoubleSide }, .3), 0, 0, 0, cap); }
    { const b = cv(64, 64, g => { g.strokeStyle = '#fff6dc'; g.lineWidth = 7; g.lineCap = 'round'; [8, 17, 26].forEach(q => { g.beginPath(); g.arc(18, 46, q, -Math.PI * .5, 0); g.stroke(); }); }); part(new T.SphereGeometry(.1245, 10, 8, Math.PI / 2 - .26, .52, .84, .46).scale(1, 1.10, 1.08), toon({ map: b, transparent: true, depthWrite: false }, 0), 0, 0, .0008, cap).castShadow = false; }
    // 头发：后脑勺一整块 + 一圈往外翘的尖，两边鬓角
    part(new T.SphereGeometry(.119, 24, 14, Math.PI - .25, Math.PI + .5, 1.05, .98).scale(1.0, 1.06, 1.04), toon({ color: 0x47301f, side: T.DoubleSide }, .4), 0, .108, -.004, head);
    const lock = (x, y, z, l, w, ax, az) => { const g = new T.ConeGeometry(w, l, 6, 3).translate(0, l * .5, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const t = a.getY(i) / l; a.setZ(i, a.getZ(i) * .62 - t * t * l * .30); } g.computeVertexNormals(); const q = part(g, hair, x, y, z, head); q.rotation.set(0, Math.atan2(-x, -z), 0); q.rotateX(Math.PI - ax); q.rotateZ(az); return q; };
    for (let i = 0; i < 11; i++) { const a = Math.PI * (-.06 + 1.12 * i / 10), x = -Math.cos(a) * .108, z = -Math.sin(a) * .110 - .002; lock(x, .080 + ((i * 5) % 3) * .006, z, .085 + ((i * 7) % 4) * .012, .036, .34 + ((i * 3) % 3) * .10, ((i * 5) % 3 - 1) * .22); }
    [1, -1].forEach(s => { const q = lock(s * .100, .118, .052, .085, .021, .05, s * .10); q.rotation.set(Math.PI, 0, s * -.06); });
    for (let i = 0; i < 4; i++) { const q = lock((i - 1.5) * .034, .172, .102, .050, .020, 0, 0); q.rotation.set(Math.PI - .42, 0, (i - 1.5) * .22 + .12); }
    // 手和脚：两节，关节处垫一个球，弯的时候不露缝
    const seg = (p, m, l, a, b) => { part(lat([[a, 0], [a * 1.03, -l * .22], [(a + b) / 2, -l * .6], [b, -l]], 1, 1, 14), m, 0, 0, 0, p); part(ball(a), m, 0, 0, 0, p); };
    const arm = s => { const u = G2(chest, s * .150, .378, 0); seg(u, jac, .215, .048, .037); const f = G2(u, 0, -.215, 0); seg(f, jac, .115, .037, .043); part(lat([[.043, -.10], [.050, -.116], [.046, -.132]], 1, 1, 14), trim, 0, 0, 0, f); part(lat([[.036, -.12], [.034, -.17], [.029, -.205]], 1, 1, 12), bootD, 0, 0, 0, f); part(ball(.032, .80, 1.22, 1), skin, 0, -.232, .004, f); part(ball(.011, 1, 1.9, 1), skin, -s * .023, -.220, .018, f); return { u, f }; };
    const leg = s => { const u = G2(hips, s * .070, -.035, 0); seg(u, pant, .375, .076, .054); const f = G2(u, 0, -.375, 0); seg(f, pant, .20, .054, .056); part(lat([[.060, -.125], [.066, -.14], [.061, -.26], [.050, -.352], [.048, -.37]], 1, 1, 16), boot, 0, 0, 0, f); part(lat([[.060, -.118], [.073, -.130], [.074, -.150], [.064, -.168]], 1, 1, 16), bootD, 0, 0, 0, f); const t = G2(f, 0, -.375, 0); part(ball(.053, .94, .74, 1.75), boot, 0, -.006, .040, t); part(ball(.054, .98, .26, 1.80), bootD, 0, -.036, .040, t); return { u, f, t }; };
    const A = [arm(1), arm(-1)], L = [leg(1), leg(-1)];
    // 蒲公英伞：跳起来按住就撑开，慢慢飘
    const puff = G2(chest, 0, 1.02, .06); part(new T.CylinderGeometry(.012, .018, .9, 6), mt('st', 0x7ba24a), 0, -.1, 0, puff); { const n = 90, g = [], r1 = new T.CylinderGeometry(.0022, .0022, .5, 4).translate(0, .25, 0), tp = new T.ConeGeometry(.055, .035, 7, 1, true).rotateX(Math.PI).translate(0, .5, 0); for (let i = 0; i < n; i++) { const y = 1 - i / n * 1.55, a = i * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)), q = new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(Math.cos(a) * r, y, Math.sin(a) * r)), m = new T.Matrix4().makeRotationFromQuaternion(q); g.push(r1.clone().applyMatrix4(m), tp.clone().applyMatrix4(m)); } part(T.mergeGeometries(g), toon({ color: 0xfffdf3, side: T.DoubleSide }, .5), 0, .36, 0, puff); part(ball(.05), bagD, 0, .36, 0, puff); } puff.visible = false;
    fuse(root, T.DoubleSide); scene.add(root);
    const S = { ld: 0, sw: 0, rc: 0, ph: 0, run: 0, mv: 0, air: 0, gl: 0, lean: 0, land: 0, v: 0, acc: 0, vy: 0 }, w1 = V3(), w2 = V3();
    // ---- 走和跑 ----
    // 先定脚在哪、再反过来算腿怎么弯（两节骨头的反算）：脚着地那一段，脚尖跟着地面往后走，走多快退多快，所以不打滑；离地那一段走一条曲线：
    // 跑是「蹬离 → 脚跟收到屁股后面 → 膝盖带着往前提 → 小腿放下去」，走是贴着地往前送。每秒几步按速度算（跑一秒三步出头，走一秒两步）。
    const L1 = .375, HIPY = .805, FL = .115, FH = .05;   // 大腿 = 小腿、髋关节多高、脚踝到脚尖多长、脚踝离地多高
    const herm = (K, x) => { let n = 0; while (n < K.length - 2 && x > K[n + 1][0]) n++; const a = K[n], b = K[n + 1], h = b[0] - a[0], t = (x - a[0]) / h, p = K[n - 1] || a, q = K[n + 2] || b, o = []; for (let c = 1; c <= 3; c++) { const m0 = a[c + 3] != null ? a[c + 3] : (b[c] - p[c]) / (b[0] - p[0] || 1), m1 = b[c + 3] != null ? b[c + 3] : (q[c] - a[c]) / (q[0] - a[0] || 1), t2 = t * t, t3 = t2 * t; o.push((2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * h * m1); } return o; };
    // 一条腿在一个循环的第 q 处（0 = 刚着地）：[脚踝往前多远, 脚踝多高, 脚的俯仰（正 = 脚跟抬起来）]
    function foot(q, v, run) {
      const f = cad(v), duty = run ? clamp(.40 - .016 * v, .27, .36) : .62, D = v * duty / f, zc = D * (run ? .40 : .50) + (run ? .02 : .01);
      const st = t => { const toe = zc + FL - D * t, pit = run ? (t < .12 ? lerp(-.16, 0, t / .12) : 1.02 * Math.pow(sst(.42, 1.04, t), 1.2)) : (t < .16 ? lerp(-.34, 0, t / .16) : .72 * Math.pow(sst(.55, 1.06, t), 1.3)), c = Math.cos(pit), n = Math.sin(pit); return pit < 0 ? [toe - FL, FH + .004, pit] : [toe - FL * c + FH * n * .4, FH * c + FL * n, pit]; };
      if (q < duty) return st(q / duty);
      const k = (q - duty) / (1 - duty), A = st(1), B = st(0), g = -v / f * (1 - duty), a = clamp(v / 5.4, .55, 1.15);
      const K = run ? [[0, A[0], A[1], A[2], g * .9, .55, .6], [.26, -.43 * a, .37 + .10 * a, 1.35], [.52, -.02, .36 + .05 * a, .75], [.76, .36 * a, .28 + .02 * a, .10], [1, B[0], B[1], B[2], g * .55, -.55, -.1]]
        : [[0, A[0], A[1], A[2], g * .7, .2, .4], [.34, -.12, .155, .62], [.66, .16, .085, .05], [1, B[0], B[1], B[2], g * .2, -.12, -.2]];
      return herm(K, k);
    }
    const cad = v => (v > 2.5 ? 1.30 + .055 * v : lerp(.62, 1.12, clamp(v / 2.5, 0, 1)));   // 一秒几个循环（一个循环两步）
    const D0 = [0, 0, 0];
    const set = (l, hz, hy, hx, ank) => {   // 把脚踝放到 ank 去
      const dz = ank[0] - hz, dy = ank[1] - hy, d = Math.min(Math.hypot(dz, dy), L1 * 2 - .003), k = Math.acos(clamp((d * d - 2 * L1 * L1) / (2 * L1 * L1), -1, 1)), ph = Math.atan2(dz, -dy), a = -(ph + k / 2);
      l.u.rotation.x = a - hx; l.f.rotation.x = k; l.t.rotation.x = ank[2] - (a + k);
    };
    return {
      root, S, foot, cad, tick(dt, o) {   // o: { v 水平速度, ground, vy, glide, turn }
        const t = U.uTime.value, k = 1 - Math.exp(-dt * 9); S.acc += ((o.v - S.v) / Math.max(dt, .001) - S.acc) * (1 - Math.exp(-dt * 6)); S.v = o.v;
        S.run += ((o.v > 2.5 ? 1 : 0) - S.run) * (1 - Math.exp(-dt * 12)); S.mv += (clamp(o.v / .9, 0, 1) - S.mv) * (1 - Math.exp(-dt * 14)); S.air += ((o.ground ? 0 : 1) - S.air) * (1 - Math.exp(-dt * 14)); S.gl += ((o.glide ? 1 : 0) - S.gl) * k; S.lean += (clamp(o.turn * .075, -.24, .24) - S.lean) * k; S.land = Math.max(0, S.land - dt * 3.6); S.vy += (o.vy - S.vy) * k; S.sw += ((o.swim ? 1 : 0) - S.sw) * k; if (o.reach) S.rc = 1; S.rc = Math.max(0, S.rc - dt * 2.4);
        skirt.rotation.x = -.16 * S.run * S.mv - S.air * .12; skirt.scale.set(1 + S.run * .05, 1 - S.run * .05, 1 + S.run * .42 * S.mv + S.air * .12);
        const R = S.run, g = 1 - S.air, m = S.mv * g, v = Math.max(o.v, .35); S.ph = (S.ph + lerp(cad(v) * (S.mv > .02 ? 1 : 0), .34 + .36 * S.mv, o.swim ? 1 : 0) * dt) % 1;
        const p = S.ph, TAU = 6.2832, duty = lerp(.62, clamp(.40 - .016 * v, .27, .36), R), br = Math.sin(t * 1.8), bob = Math.cos(TAU * 2 * (p - duty / 2));
        // 髋：跑的时候踩实那一下最低、腾空最高；走正好反过来
        const sp = clamp(v / 5.4, .6, 1.2), crouch = Math.sin(Math.min(1, S.land) * 3.1416 * .5) * .20, hy = lerp(-.004 + br * .003, lerp(-.022 + .014 * bob, -.040 - .034 * sp * bob, R), m) - crouch * g;
        const lean = lerp(.02, lerp(.035, .13 + .055 * sp, R), m) + clamp(S.acc * .006, -.10, .10) * m + crouch * .9, hx = lean * .42;
        hips.position.set(Math.sin(TAU * (p - duty / 2) + Math.PI / 2) * lerp(.018, .010, R) * m, .84 + hy + S.air * .02, 0);
        const tw = Math.cos(TAU * (p + .02));   // 左脚在最前面 = 1
        hips.rotation.set(hx + S.air * lerp(lerp(-.02, .16, sst(-.7, .5, S.vy / 5)), .10 + Math.min(S.v, 6) * .022, S.gl), -tw * lerp(.07, .13, R) * m, Math.cos(TAU * (p - duty / 2)) * lerp(.035, .05, R) * m);
        root.rotation.z = -S.lean * m; if (!o.ground && S.air < .12) S.ld = tw > 0 ? 0 : 1;   // 起跳时哪条腿在前，就提哪条
        chest.rotation.set(lean * .58 - S.gl * .10 + br * .008, tw * lerp(.13, .30, R) * m, -hips.rotation.z * .9);
        neck.rotation.set(-lean * .45, 0, 0); head.rotation.set(-lean * .42 - S.air * clamp(S.vy * .03, -.16, .12), -(hips.rotation.y + chest.rotation.y) * .85 + Math.sin(t * .37) * .20 * (1 - S.mv) * g, 0);
        // 脚：站着 / 走跑 / 空中，三种位置混起来
        const cy = Math.cos(root.rotation.y), sy = Math.sin(root.rotation.y), q0 = root.position;
        L.forEach((l, i) => {
          const s = i ? -1 : 1, q = (p + i * .5) % 1, W = foot(q, v, 0), N = R > .01 ? foot(q, Math.max(v, 2.6), 1) : W, a = [0, 1, 2].map(c => lerp(lerp([s * .018, FH, 0][c], W[c], S.mv), lerp([s * .018, FH, 0][c], N[c], S.mv), R));
          if (g > .05) { const x = q0.x + cy * s * .07 + sy * (a[0] + .04), z = q0.z - sy * s * .07 + cy * (a[0] + .04); a[1] += clamp(hAt(x, z) - q0.y, -.16, .22) * g * lerp(1, .5, sst(.06, .3, a[1])); }   // 踩在坡上：脚跟着地面高低
          if (S.air > .01) { const w = sst(-.7, .5, S.vy / 5), J = i !== S.ld ? [lerp(-.12, -.40, w), lerp(.13, .20, w), lerp(.45, 1.25, w)] : [lerp(.15, .27, w), lerp(.06, .40, w), lerp(-.08, .22, w)], H = [(i ? -.24 : -.07) + Math.sin(t * 1.6 + i * .9) * .06, i ? .20 : .08, i ? 1.0 : .6]; [0, 1, 2].forEach(c => { a[c] = lerp(a[c], lerp(J[c], H[c], S.gl), S.air); }); }
          set(l, 0, hips.position.y - .035, hips.rotation.x, a); l.u.rotation.y = -hips.rotation.y * .85; l.u.rotation.z = -hips.rotation.z + s * lerp(.035, -.015, R * m) + s * S.air * .06 * (1 - S.gl);
        });
        // 手：和对面那条腿一起往前；跑的时候胳膊肘弯着，往前收到胸口、往后到腰
        A.forEach((a, i) => {
          const s = i ? -1 : 1, c = Math.cos(TAU * (p + (i ? 0 : .5) + .03)), fw = .5 + .5 * c;   // fw：1 = 甩到最前面
          const ux = lerp(-c * .34 + .05, lerp(.92, -.52, fw) + lean * .3, R), fx = lerp(-(.16 + .20 * fw), -(1.32 + .46 * fw + .10 * Math.sin(TAU * (p + (i ? 0 : .5)))), R), uz = lerp(.10, lerp(.22, .05, fw), R);
          const w = sst(-.7, .5, S.vy / 5), fr = i !== S.ld, ax = lerp(-.30, fr ? -1.45 : .70, w), az = lerp(1.18, .26, w);   // 往上跳：和提起来的膝盖相反的那只手往前；往下落：两只手张开稳住
          a.u.rotation.set(lerp(lerp(lerp(.03, ux, S.mv), ax, S.air), -3.00, S.gl), lerp(0, -s * .30 * fw * R, m), lerp(lerp(s * (.11 + br * .010), s * uz, m), lerp(s * az, s * -.20, S.gl), S.air));
          a.f.rotation.set(lerp(lerp(lerp(-.16, fx, S.mv), lerp(-.40, fr ? -1.20 : -.80, w), S.air), -.12, S.gl), 0, lerp(0, -s * .34 * fw * R, m));
        });
        // 伸手：捡东西、开箱子、摇树
        if (S.rc > 0) { const w = Math.sin(S.rc * 3.1416); A[1].u.rotation.x = lerp(A[1].u.rotation.x, -1.42, w); A[1].u.rotation.z = lerp(A[1].u.rotation.z, 0, w); A[1].f.rotation.x = lerp(A[1].f.rotation.x, -.22, w); chest.rotation.x += w * .14; }
        // 游泳：往前游身子放平、两只手轮流划；停下来立着踩水
        if (S.sw > .01) {
          const w = S.sw, f = S.mv, B = (a, b) => lerp(a, b, w), c = p * TAU; hips.position.y = B(hips.position.y, lerp(.86, .95, f) + Math.sin(t * 1.9) * .02); hips.rotation.x = B(hips.rotation.x, lerp(.10, 1.24, f)); hips.rotation.y = B(hips.rotation.y, 0); chest.rotation.set(B(chest.rotation.x, lerp(.04, -.06, f)), B(chest.rotation.y, Math.sin(c) * .34 * f), 0); neck.rotation.x = B(neck.rotation.x, -.52 * f); head.rotation.set(B(head.rotation.x, -.46 * f), B(head.rotation.y, 0), 0);
          L.forEach((l, i) => { const a = c * 3 + i * 3.1416, b = c * 1.5 + i * 3.1416; l.u.rotation.set(B(l.u.rotation.x, lerp(-.52 + Math.sin(b) * .34, Math.sin(a) * .26, f)), 0, B(l.u.rotation.z, (i ? -1 : 1) * lerp(.16, .03, f))); l.f.rotation.x = B(l.f.rotation.x, lerp(.95 + Math.cos(b) * .45, .22 + .18 * Math.cos(a), f)); l.t.rotation.x = B(l.t.rotation.x, lerp(.35, .75, f)); });
          A.forEach((a, i) => { const s = i ? -1 : 1, q = (p + i * .5) % 1, an = -3.1416 + q * TAU, up = Math.max(0, Math.sin(an)); a.u.rotation.set(B(a.u.rotation.x, lerp(-.75 + Math.sin(t * 2.4) * .12, an, f)), 0, B(a.u.rotation.z, s * lerp(.85 + Math.sin(t * 2.4 + 1) * .22, .10 + up * .55, f))); a.f.rotation.set(B(a.f.rotation.x, lerp(-.55, -.25 - up * 1.2 - Math.max(0, -Math.sin(an)) * .55, f)), 0, 0); });
        }
        puff.visible = S.gl > .04; puff.scale.setScalar(clamp(S.gl * 1.15, .01, 1)); puff.rotation.set(Math.sin(t * 1.7) * .06, 0, Math.sin(t * 1.3) * .08);
        // 围巾飘带：一串小球，被风和跑动往后带
        root.updateMatrixWorld(true);
        tails.forEach(T2 => { const b = w1.set(T2.k ? .022 : -.026, .462, -.078).applyMatrix4(chest.matrixWorld), n = T2.n, vx = -Math.sin(root.rotation.y) * o.v, vz = -Math.cos(root.rotation.y) * o.v; if (T2.P[0].distanceTo(b) > 3) T2.P.forEach((q, i) => q.copy(b).add(w2.set(0, -i * T2.len, 0))); T2.P[0].copy(b);
          for (let i = 1; i <= n; i++) { const q = T2.P[i], v = T2.V[i], fl = Math.sin(t * 9 - i * .9 + T2.k * 2) * (1.1 + o.v * .42), wx = U.uWind.value.x, wz = U.uWind.value.y, gx = 1.4 + 1.2 * Math.sin(t * .8); v.x += (vx * 1.9 + wx * gx * 1.8 + fl * Math.cos(root.rotation.y) - v.x * 3.2) * dt * 3; v.z += (vz * 1.9 + wz * gx * 1.8 - fl * Math.sin(root.rotation.y) - v.z * 3.2) * dt * 3; v.y += (-6.4 - o.vy * .5 + Math.sin(t * 7 - i) * .9 - v.y * 3.2) * dt * 3; q.addScaledVector(v, dt); w2.copy(q).sub(T2.P[i - 1]); const l = w2.length() || 1; w2.multiplyScalar(T2.len / l); w2.y += Math.sin(t * 10.5 - i * 1.05 + T2.k * 1.7) * T2.len * (.16 + .30 * clamp(o.v / 6, 0, 1)) * Math.min(1, i / 3); w2.x += Math.cos(root.rotation.y) * Math.sin(t * 8 - i * .8 + T2.k) * T2.len * .22; w2.z -= Math.sin(root.rotation.y) * Math.sin(t * 8 - i * .8 + T2.k) * T2.len * .22; q.copy(T2.P[i - 1]).add(w2); w2.set(q.x - root.position.x, 0, q.z - root.position.z); const bk = w2.x * Math.sin(root.rotation.y) + w2.z * Math.cos(root.rotation.y); if (bk > -.14) { q.x += Math.sin(root.rotation.y) * (-.14 - bk); q.z += Math.cos(root.rotation.y) * (-.14 - bk); } }
          const a = T2.q.geometry.attributes.position, rx = Math.cos(root.rotation.y), rz = -Math.sin(root.rotation.y); for (let i = 0; i <= n; i++) { const q = T2.P[i], w = T2.w * (.55 + .45 * i / n), tw = Math.sin(t * 5 - i * .8 + T2.k) * .012 * i / n; a.setXYZ(i * 2, q.x - rx * w, q.y + tw, q.z - rz * w); a.setXYZ(i * 2 + 1, q.x + rx * w, q.y - tw, q.z + rz * w); } a.needsUpdate = true; T2.q.geometry.computeVertexNormals(); });
      }, land(v) { S.land = clamp(v * .09, 0, 1); },
    };
  }

  // ---------- 怪兽：游戏里发布的会动的模型 ----------
  const MON = [];
  function monster(id, o) {
    const ld = new T.GLTFLoader(); ld.setMeshoptDecoder(T.MeshoptDecoder);
    const src = (window.FIELD_GLB && window.FIELD_GLB[id]) || '../assets/mon3d/' + id + '.glb';
    return new Promise(res => {
      const ok = g => {
        const root = new T.Group(), s = g.scene; root.add(s); s.traverse(q => { if (q.isMesh) { const mp = q.material.map; q.material = toon({ map: mp }, .45); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; } });
        const mx = new T.AnimationMixer(s), act = {}; g.animations.forEach(c => { act[c.name] = mx.clipAction(c); }); if (act.idle) act.idle.play(); if (act.walk) { act.walk.play(); act.walk.setEffectiveWeight(0); }
        root.scale.setScalar(o.s || 1); root.position.set(o.x, hAt(o.x, o.z), o.z); scene.add(root);
        const m = Object.assign({ id, root, mx, act, w: 0, yaw: rnd() * 6, hx: o.x, hz: o.z, t: rnd() * 4, tx: o.x, tz: o.z }, o); MON.push(m); res(m);
      };
      if (src instanceof ArrayBuffer) ld.parse(src, '', ok, () => res(null)); else ld.load(src, ok, undefined, () => res(null));
    });
  }
  function monTick(dt) {
    MON.forEach(m => {
      const p = m.root.position; let sp = 0, dx, dz;
      if (m.follow) { const b = HERO.pos, bx = b.x + Math.sin(HERO.yaw) * 1.5 - Math.cos(HERO.yaw) * 1.7, bz = b.z + Math.cos(HERO.yaw) * 1.5 + Math.sin(HERO.yaw) * 1.7; dx = bx - p.x; dz = bz - p.z; const d = Math.hypot(dx, dz); if (d > 30) { p.x = bx; p.z = bz; } sp = d > (m.w > .3 ? .12 : .9) ? Math.min(d * 3.2, 9) : 0; }
      else { m.t -= dt; if (m.t < 0) { m.t = 3 + rnd() * 5; if (rnd() < .6) { const a = rnd() * 6.28, r = rnd() * 7; m.tx = m.hx + Math.cos(a) * r; m.tz = m.hz + Math.sin(a) * r; } } dx = m.tx - p.x; dz = m.tz - p.z; sp = Math.hypot(dx, dz) > .4 ? 1.1 : 0; }
      const d = Math.hypot(dx, dz) || 1; if (sp > .05) { p.x += dx / d * sp * dt; p.z += dz / d * sp * dt; const a = Math.atan2(dx, dz); m.yaw += Math.atan2(Math.sin(a - m.yaw), Math.cos(a - m.yaw)) * (1 - Math.exp(-dt * 8)); }
      p.y = lerp(p.y, Math.max(m.follow ? floor(p.x, p.z, p.y) : hAt(p.x, p.z), -.35), 1 - Math.exp(-dt * 14)); m.root.rotation.y = m.yaw; m.w += ((sp > .2 ? 1 : 0) - m.w) * (1 - Math.exp(-dt * 8));
      if (m.act.walk) { m.act.walk.setEffectiveWeight(m.w); m.act.walk.timeScale = clamp(sp / 1.9, .7, 2.6); if (m.act.idle) m.act.idle.setEffectiveWeight(1 - m.w); } m.mx.update(dt);
      { const c = camera.position, k = m.s || 1; m.root.visible = Math.hypot(c.x - p.x, c.y - p.y - .8 * k, c.z - p.z) > 1.5 * k + .5; }   // 贴到镜头跟前的不画，免得挡住一整片
      if (m.follow) U.uMon.value.copy(p);
    });
  }

  // ---------- 时间：清晨 / 白天 / 傍晚 ----------
  const TOD = {
    dawn: { az: -62, el: 16, sun: '#ffcf96', si: 1.35, sky: '#8fb0d8', ski: .50, gnd: '#7d7a6c', gi: .28, zen: '#4f8fcb', hor: '#f3dcc0', glow: '#ffcf8c', fog: .95 },
    day: { az: -74, el: 47, sun: '#fff0cf', si: 1.42, sky: '#a8cbea', ski: .50, gnd: '#8c9a62', gi: .27, zen: '#2f7fcc', hor: '#b4d9e8', glow: '#fff3cf', fog: .60 },
    dusk: { az: 48, el: 11, sun: '#ff9a52', si: 1.45, sky: '#8590c8', ski: .50, gnd: '#7a5a5c', gi: .28, zen: '#3d63a6', hor: '#f3b27c', glow: '#ff9c48', fog: .60 },
  };
  let todFrom = null, todTo = null, todT = 1; const cur = {};
  const todOf = k => { const t = TOD[k], m = (h, i) => C(h).multiplyScalar(i == null ? 1 : i); return { az: t.az, el: t.el, uSunC: m(t.sun, t.si), uSkyC: m(t.sky, t.ski * 1.25), uGndC: m(t.gnd, t.gi), uZen: m(t.zen), uHor: m(t.hor), uGlow: m(t.glow), fog: t.fog }; };
  function setTod(k, now) { todFrom = Object.keys(cur).length ? Object.assign({}, cur, { uSunC: cur.uSunC.clone(), uSkyC: cur.uSkyC.clone(), uGndC: cur.uGndC.clone(), uZen: cur.uZen.clone(), uHor: cur.uHor.clone(), uGlow: cur.uGlow.clone() }) : todOf(k); todTo = todOf(k); todT = now ? 1 : 0; document.querySelectorAll('#tod button').forEach(b => b.classList.toggle('on', b.dataset.tod === k)); todTick(now ? 1 : 0); }
  function todTick(dt) {
    if (todT >= 1 && cur.uSunC && !dt) return; todT = Math.min(1, todT + dt / 2.2); const t = todT * todT * (3 - 2 * todT), a = todFrom, b = todTo;
    ['uSunC', 'uSkyC', 'uGndC', 'uZen', 'uHor', 'uGlow'].forEach(k => { cur[k] = a[k].clone().lerp(b[k], t); U[k].value.copy(cur[k]); }); cur.az = lerp(a.az, b.az, t); cur.el = lerp(a.el, b.el, t); cur.fog = lerp(a.fog, b.fog, t); U.uFogK.value = cur.fog;
    const A = cur.az * Math.PI / 180, E = cur.el * Math.PI / 180; U.uSun.value.set(Math.sin(A) * Math.cos(E), Math.sin(E), -Math.cos(A) * Math.cos(E)).normalize();
    sun.color.copy(cur.uSunC); sun.intensity = Math.PI; hemi.color.copy(cur.uSkyC); hemi.groundColor.copy(cur.uGndC); hemi.intensity = Math.PI;
  }

  // ---------- 主角怎么动、镜头怎么跟 ----------
  const HERO = { pos: V3(4, 0, 172), vel: V3(), yaw: Math.PI, turn: 0, ground: true, glide: false, jump: false, hold: false };
  const CAM = { yaw: 0, pitch: .13, dist: 4.6, at: V3(), idle: 0 };   // yaw 0 = 朝北（-z）看
  const IN = { x: 0, y: 0, run: 1 }; const keys = {};
  function heroTick(dt) {
    let ix = IN.x, iy = IN.y; if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1; if (keys.KeyW || keys.ArrowUp) iy += 1; if (keys.KeyS || keys.ArrowDown) iy -= 1;
    const l = Math.hypot(ix, iy), m = l < .45 ? .27 : Math.min(l, 1), top = keys.ShiftLeft ? 1.5 : 5.3, p = HERO.pos, v = HERO.vel; let wx = 0, wz = 0;
    if (l > .08) { ix /= l; iy /= l; const s = Math.sin(CAM.yaw), c = Math.cos(CAM.yaw); wx = (c * ix - s * -iy * -1) * 1; wz = 0; const fx = -s, fz = -c, rx = c, rz = -s; wx = (rx * ix + fx * iy) * m * top; wz = (rz * ix + fz * iy) * m * top; }
    const inW = p.y < -.35, ac = HERO.ground ? 10 : HERO.glide ? 2.6 : 3.2, k = 1 - Math.exp(-dt * (HERO.swim ? 3 : ac)), sl = HERO.swim ? .50 : inW ? .62 : 1; v.x += (wx * sl * (HERO.glide ? 1.25 : 1) - v.x) * k; v.z += (wz * sl * (HERO.glide ? 1.25 : 1) - v.z) * k;
    const sp = Math.hypot(v.x, v.z); if (sp > .25) { const a = Math.atan2(v.x, v.z), d = Math.atan2(Math.sin(a - HERO.yaw), Math.cos(a - HERO.yaw)); const st = d * (1 - Math.exp(-dt * (HERO.swim ? 5 : 11))); HERO.yaw += st; HERO.turn = lerp(HERO.turn, st / Math.max(dt, .001), 1 - Math.exp(-dt * 8)); } else HERO.turn *= .9;
    // 太陡的坡（约 45 度以上）上不去：往上的那一份速度去掉，沿着崖边滑过去；已经在陡坡上的往下滑。树、石头、房子绕开
    let nx = p.x + v.x * dt, nz = p.z + v.z * dt; const h0 = hAt(p.x, p.z), run = Math.hypot(nx - p.x, nz - p.z) || 1e-5, N = nAt(p.x, p.z, nn), gl = Math.hypot(N.x, N.z) || 1e-5, sl2 = gl / N.y, ux = N.x / gl, uz = N.z / gl;
    if ((hAt(nx, nz) - h0) / run > 1.02 && p.y < hAt(nx, nz) + .4) { const up = -(v.x * ux + v.z * uz); if (up > 0) { v.x += ux * up; v.z += uz * up; } nx = p.x + v.x * dt; nz = p.z + v.z * dt; const r2 = Math.hypot(nx - p.x, nz - p.z); if (r2 > 1e-5 && (hAt(nx, nz) - h0) / r2 > 1.3 && p.y < hAt(nx, nz) + .4) { nx = p.x; nz = p.z; } }
    if (sl2 > 1.25 && p.y < h0 + .3 && h0 > -.6) { const q = (1.5 + Math.min(1.5, sl2 - 1.25) * 4) * dt; nx += ux * q; nz += uz * q; }
    p.x = nx; p.z = nz;
    SOLID.forEach(o => { const dx = p.x - o.x, dz = p.z - o.z, r = o.r + .28, d = Math.hypot(dx, dz); if (o.r > 0 && d < r && (o.top == null || p.y < o.top - (o.stand ? STEP : .1))) { const ux = dx / (d || 1), uz = dz / (d || 1), sd = (v.x * uz - v.z * ux) >= 0 ? 1 : -1, k2 = Math.max(0, -(v.x * ux + v.z * uz)) * .75 * dt; p.x = o.x + ux * r + uz * sd * k2; p.z = o.z + uz * r - ux * sd * k2; } });
    BOXES.forEach(b => { const dx = p.x - b.x, dz = p.z - b.z; if (Math.abs(dx) + Math.abs(dz) > b.hw + b.hd + 1 || p.y >= b.top - STEP || p.y + 1.6 < b.bot) return; const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ex = b.hw + .28 - Math.abs(lx), ez = b.hd + .28 - Math.abs(lz); if (ex <= 0 || ez <= 0) return; if (ex < ez) { const q = lx < 0 ? -ex : ex; p.x += b.c * q; p.z -= b.s * q; } else { const q = lz < 0 ? -ez : ez; p.x += b.s * q; p.z += b.c * q; } });
    { const d = Math.hypot(p.x, p.z), R = W / 2 - 12; if (d > R) { p.x *= R / d; p.z *= R / d; } }
    let g = floor(p.x, p.z, p.y); HERO.wood = floor.on; const deep = g < -1.05, was = HERO.ground; if (deep) g = -1.02 + Math.sin(U.uTime.value * 1.7) * .03; HERO.swim = deep && HERO.ground;
    if (HERO.jump && HERO.ground) { v.y = HERO.swim ? 8.6 : 6.6; HERO.ground = HERO.swim = false; IT.sfx('jump'); } HERO.jump = false;
    if (HERO.ground && HERO.lift && HERO.hold && !HERO.swim) { HERO.ground = false; v.y = Math.max(v.y, 3); }   // 站在风里按住「跳」：直接托起来
    if (!HERO.ground) {
      HERO.glide = (HERO.hold || !!HERO.lift) && (v.y < 1.2 || !!HERO.lift) && p.y - g > (HERO.lift ? .12 : .5); v.y = HERO.glide ? lerp(v.y, HERO.lift ? lerp(-1.35, 9.5, HERO.lift) : -1.35, 1 - Math.exp(-dt * (HERO.lift ? 2.6 : 6))) : v.y - 17 * dt; p.y += v.y * dt;
      if (p.y <= g && v.y <= 0) { const hit = -v.y; p.y = g; v.y = 0; HERO.ground = true; HERO.glide = false; if (hAt(p.x, p.z) < -.12 && !HERO.wood) { IT.burst(p.x, .05, p.z, 34, 0, '#c4e6ee', 2.6, .085); IT.sfx('splash'); } else if (hit > 4) IT.sfx('land'); if (!deep) H3.land(hit); }
    } else { if (p.y - g > .55 && (sp > 3 || p.y - g > 1.2)) { HERO.ground = false; v.y = 0; } else { p.y = lerp(p.y, g, 1 - Math.exp(-dt * (deep ? 7 : 22))); v.y = 0; } }
    H3.root.position.copy(p); H3.root.rotation.y = HERO.yaw; const ph = H3.S.ph; H3.tick(dt, { v: Math.hypot(v.x, v.z), ground: HERO.ground, vy: v.y, glide: HERO.glide, turn: HERO.turn, swim: HERO.swim, reach: HERO.reach }); HERO.reach = 0; U.uP.value.copy(p);
    if (was && HERO.ground && sp > .6 && Math.floor(ph * 2) !== Math.floor(H3.S.ph * 2)) { if (HERO.swim) { IT.sfx('swim'); IT.burst(p.x + Math.sin(HERO.yaw) * .7, .03, p.z + Math.cos(HERO.yaw) * .7, 7, 0, '#c4e6ee', 1, .06); } else { IT.sfx('step'); if (inW) IT.burst(p.x, .05, p.z, 8, 0, '#c4e6ee', 1.3, .06); else if (sp > 3 && !HERO.wood) IT.burst(p.x, p.y + .06, p.z, 2, 0, hAt(p.x, p.z) < 2 ? '#d8c08a' : '#b7b47c', .5, .16); } }
  }
  // 脚下有多高：地面，或者站得住的东西的顶（箱子、草垛、石头、栈桥、桥面）。比现在高出 STEP 以内的一步就上去，再高要跳
  const STEP = .5, nn = V3();
  function floor(x, z, y) {
    let g = hAt(x, z); floor.on = 0;
    SOLID.forEach(o => { if (!o.stand || !o.r || o.top <= g) return; const dx = x - o.x, dz = z - o.z, d = dx * dx + dz * dz, r = o.r + .10; if (d > r * r) return; const t = o.dome == null ? o.top : o.dome + (o.top - o.dome) * Math.sqrt(1 - d / (r * r)); if (t > g && t <= y + STEP) { g = t; floor.on = o.dome == null; } });
    BOXES.forEach(b => { if (b.top <= g || b.top > y + STEP) return; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hw + .1 && Math.abs(dx * b.s + dz * b.c) < b.hd + .1) { g = b.top; floor.on = 1; } });
    return g;
  }
  const tmp = V3(), look = V3();
  function camTick(dt, snap) {
    const port = camera.aspect < 1, k = snap ? 1 : 1 - Math.exp(-dt * 9), sp = Math.hypot(HERO.vel.x, HERO.vel.z); CAM.idle += dt;
    // 跑起来不碰镜头时，镜头慢慢转到身后
    if (CAM.idle > 1.2 && sp > 2) { const want = HERO.yaw + Math.PI, d = Math.atan2(Math.sin(want - CAM.yaw), Math.cos(want - CAM.yaw)); if (Math.abs(d) < 2.4) CAM.yaw += d * (1 - Math.exp(-dt * .75)); }
    CAM.at.lerp(tmp.copy(HERO.pos).add(V3(0, 1.28, 0)), k); const D = (port ? 5.6 : CAM.dist) * (HERO.glide ? 1.35 : 1); const cp = Math.cos(CAM.pitch), sy = Math.sin(CAM.yaw), cy = Math.cos(CAM.yaw);
    // 主角和镜头之间隔着树干、石头、墙：镜头往前收，不穿进去
    let dm = D; SOLID.forEach(o => { const dx = o.x - CAM.at.x, dz = o.z - CAM.at.z, al = dx * sy + dz * cy, R = o.r + .34; if (al < .2 || al > D * cp + R) return; const of = Math.abs(dx * cy - dz * sy); if (of < R && (o.top == null || o.top > CAM.at.y)) dm = Math.min(dm, Math.max(1.5, (al - Math.sqrt(R * R - of * of)) / cp)); });
    BOXES.forEach(b => { if (b.top < CAM.at.y) return; const dx = CAM.at.x - b.x, dz = CAM.at.z - b.z; if (Math.abs(dx) + Math.abs(dz) > D + b.hw + b.hd) return; const o = [dx * b.c - dz * b.s, dx * b.s + dz * b.c], e = [sy * b.c - cy * b.s, sy * b.s + cy * b.c], h = [b.hw + .24, b.hd + .24]; let t0 = -1e9, t1 = 1e9; for (let i = 0; i < 2; i++) { const iv = 1 / (e[i] || 1e-6), a = (-h[i] - o[i]) * iv, c = (h[i] - o[i]) * iv; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); } if (t1 > t0 && t0 > -.1 && t0 < dm * cp) dm = Math.max(.9, t0 / cp - .05); });
    CAM.d = snap || !CAM.d ? dm : lerp(CAM.d, dm, 1 - Math.exp(-dt * (dm < CAM.d ? 14 : 2.4))); look.copy(CAM.at).add(V3(cy * .0, .12, 0));
    camera.position.set(CAM.at.x + sy * cp * CAM.d, CAM.at.y + Math.sin(CAM.pitch) * CAM.d + .18, CAM.at.z + cy * cp * CAM.d);
    { const c = camera.position; BOXES.forEach(b => { if (c.y > b.top + .2 || c.y < b.bot) return; const dx = c.x - b.x, dz = c.z - b.z; if (Math.abs(dx) + Math.abs(dz) > (b.hw + b.hd) * 1.5 + 1) return; const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ex = b.hw + .22 - Math.abs(lx), ez = b.hd + .22 - Math.abs(lz); if (ex <= 0 || ez <= 0) return; if (ex < ez) { const q = lx < 0 ? -ex : ex; c.x += b.c * q; c.z -= b.s * q; } else { const q = lz < 0 ? -ez : ez; c.x += b.s * q; c.z += b.c * q; } }); }   // 镜头跟得慢，绕墙角时可能落在墙里：推到最近的墙面外头
    const g = Math.max(hAt(camera.position.x, camera.position.z) + .42, .35); if (camera.position.y < g) camera.position.y = g;
    look.y += port ? .55 : .38; camera.lookAt(look); camera.updateMatrixWorld(); U.uCF.value.set(look.x - camera.position.x, 0, look.z - camera.position.z).normalize(); U.uCR.value.set(-U.uCF.value.z, 0, U.uCF.value.x);
    // 太阳的影子跟着主角走，对齐到影子图的格子（不抖）
    const f = U.uCF.value, tx = 88 / G.shadow, c = tmp.copy(HERO.pos).addScaledVector(f, 22); c.x = Math.round(c.x / tx / 8) * tx * 8; c.z = Math.round(c.z / tx / 8) * tx * 8; c.y = Math.round(c.y); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(U.uSun.value, 130); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  }

  // ---------- 后期：亮处晕开一点、调色 ----------
  let RT0, B1, B2; const fsq = new T.Mesh(new T.PlaneGeometry(2, 2), null), fcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsc = new T.Scene(); fsc.add(fsq); fsq.frustumCulled = false;
  const PV = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }', pm = (f, u) => new T.ShaderMaterial({ vertexShader: PV, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
  const mB = pm(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) c += min(texture2D(t, vU + vec2(float(i), float(j)) * px * 1.5).rgb, vec3(6.)); c /= 9.; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.72, 1.5, l), 1.); }`, { t: { value: null }, px: { value: new T.Vector2() } });
  const mG = pm(`varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main() { vec3 c = texture2D(t, vU).rgb * .2; for (int i = 1; i <= 4; i++) { float w = .2 - float(i) * .034; c += (texture2D(t, vU + px * float(i) * 1.6).rgb + texture2D(t, vU - px * float(i) * 1.6).rgb) * w; } gl_FragColor = vec4(c / 1.12, 1.); }`, { t: { value: null }, px: { value: new T.Vector2() } });
  const mF = pm(`varying vec2 vU; uniform sampler2D t, b; uniform float k; vec3 tm(vec3 x) { return clamp((x * (2.1 * x + .10)) / (x * (1.72 * x + .62) + .135), 0., 1.); }
    void main() { vec3 c = texture2D(t, vU).rgb + texture2D(b, vU).rgb * k; c = tm(c * .98); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.12); c = mix(c * vec3(.97, 1., 1.05), c * vec3(1.03, 1., .95), smoothstep(.12, .62, l)); vec2 q = vU - .5; c *= 1. - dot(q, q) * .26;
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, b: { value: null }, k: { value: .55 } });
  const pass = (m, rt) => { fsq.material = m; renderer.setRenderTarget(rt); renderer.render(fsc, fcam); };
  let dprK = 1;
  function resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, +Q.get('dpr') || G.dpr) * dprK; renderer.setPixelRatio(d); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 58 : 46; camera.updateProjectionMatrix();
    const W2 = Math.max(2, Math.round(w * d)), H2 = Math.max(2, Math.round(h * d)), ty = HALF ? T.HalfFloatType : T.UnsignedByteType; [RT0, B1, B2].forEach(r => r && r.dispose()); RT0 = new T.WebGLRenderTarget(W2, H2, { type: ty, samples: G.msaa }); const q = { type: ty, depthBuffer: false }; B1 = new T.WebGLRenderTarget(W2 >> 2 || 1, H2 >> 2 || 1, q); B2 = new T.WebGLRenderTarget(W2 >> 2 || 1, H2 >> 2 || 1, q);
  }
  function draw() {
    renderer.info.reset(); renderer.setRenderTarget(RT0); renderer.clear(); renderer.render(scene, camera); U.uShMap.value = sun.shadow.map ? sun.shadow.map.depthTexture : null; U.uShMat.value.copy(sun.shadow.matrix);
    if (G.bloom) { mB.uniforms.t.value = RT0.texture; mB.uniforms.px.value.set(1 / RT0.width, 1 / RT0.height); pass(mB, B1); for (let i = 0; i < 2; i++) { mG.uniforms.t.value = B1.texture; mG.uniforms.px.value.set((1 + i) / B1.width, 0); pass(mG, B2); mG.uniforms.t.value = B2.texture; mG.uniforms.px.value.set(0, (1 + i) / B1.height); pass(mG, B1); } }
    mF.uniforms.t.value = RT0.texture; mF.uniforms.b.value = B1.texture; mF.uniforms.k.value = G.bloom ? .5 : 0; pass(mF, null);
  }

  // ---------- 输入 ----------
  function input() {
    addEventListener('keydown', e => { if (e.code === 'Space') { if (!e.repeat) { HERO.jump = true; HERO.hold = true; } e.preventDefault(); } if (!e.repeat && (e.code === 'KeyE' || e.code === 'Enter')) IT.act(); if (!e.repeat && (e.code === 'KeyB' || e.code === 'Escape' && !$('#sheet').hidden)) IT.bagSheet(); keys[e.code] = 1; IT.audio(); tipOff(); }); addEventListener('keyup', e => { keys[e.code] = 0; if (e.code === 'Space') HERO.hold = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; IN.x = IN.y = 0; HERO.hold = false; });
    const joy = $('#joy'), nub = joy.firstElementChild, P = {}; let jid = null;
    addEventListener('pointerdown', () => IT.audio(), true); addEventListener('touchend', () => IT.audio(), true);
    $('#act').addEventListener('pointerdown', e => { e.preventDefault(); IT.act(); }); $('#bag').addEventListener('click', () => IT.bagSheet()); $('#close').addEventListener('click', () => IT.bagSheet()); $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') IT.bagSheet(); const b = e.target.closest('button[data-k]'); if (b && !b.classList.contains('no')) IT.voice(IT.en(b.dataset.k)); }); $('#snd').addEventListener('click', e => { const m = IT.toggle(); e.currentTarget.textContent = m ? '声音关' : '声音开'; e.currentTarget.setAttribute('aria-pressed', String(!m)); });
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId); const mo = e.pointerType === 'mouse'; tipOff(); if (!mo && e.clientX < innerWidth * .5 && jid == null) { jid = e.pointerId; P[jid] = { x: e.clientX, y: e.clientY }; joy.style.display = 'block'; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; nub.style.transform = ''; } else P[e.pointerId] = { x: e.clientX, y: e.clientY, cam: 1 }; });
    canvas.addEventListener('pointermove', e => { const q = P[e.pointerId]; if (!q) return; if (q.cam) { const k = 3.1 / Math.min(innerWidth, 900); CAM.yaw -= (e.clientX - q.x) * k; CAM.pitch = clamp(CAM.pitch + (e.clientY - q.y) * k * .8, -.32, 1.15); q.x = e.clientX; q.y = e.clientY; CAM.idle = 0; } else { let dx = e.clientX - q.x, dy = e.clientY - q.y; const l = Math.hypot(dx, dy), m = 46; if (l > m) { dx *= m / l; dy *= m / l; } nub.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; IN.x = dx / m; IN.y = -dy / m; } });
    const end = e => { if (e.pointerId === jid) { jid = null; IN.x = IN.y = 0; joy.style.display = 'none'; } delete P[e.pointerId]; }; canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('wheel', e => { CAM.dist = clamp(CAM.dist + e.deltaY * .004, 2.4, 11); e.preventDefault(); }, { passive: false });
    const jb = $('#jump'); jb.addEventListener('pointerdown', e => { HERO.jump = true; HERO.hold = true; jb.setPointerCapture && jb.setPointerCapture(e.pointerId); tipOff(); }); ['pointerup', 'pointercancel'].forEach(n => jb.addEventListener(n, () => { HERO.hold = false; }));
    document.querySelectorAll('#tod button').forEach(b => b.addEventListener('click', () => setTod(b.dataset.tod))); addEventListener('resize', resize); $('#tip').textContent = touch ? '左边推着跑，右边拖着看，按住「跳」能飘' : 'WASD 跑，鼠标拖着看，空格跳（按住能飘），E 动手，B 背包';
  }
  let tipT = 0; const tipOff = () => { if (!tipT) tipT = setTimeout(() => { $('#tip').style.opacity = 0; }, 5000); };

  // ---------- 道具（items.js） ----------
  const IT = window.FieldItems({ T, C, V3, clamp, lerp, sst, vn, toon, mat, cv, U, scene, camera, renderer, rampT, hAt, nAt, segD, PATH, RIVER, TOWER, FALL, SOLID, BOXES, HERO, SHOT, ground: floor, late: [] });

  // ---------- 开始 ----------
  let upG, upT, H3;
  function step(dt) { U.uTime.value += dt; todTick(todT < 1 ? dt : 0); heroTick(dt); monTick(dt); camTick(dt); IT.tick(dt); upG(); upT(); draw(); }
  async function start() {
    const t0 = performance.now(); bake(); const ht = new T.DataTexture(HT, N, N, 1023, 1015); ht.needsUpdate = true; U.uH.value = ht;   // 1023 RGBA、1015 32 位浮点（只用 texelFetch 取，不用能过滤）
    sky(); upG = ground(); upT = trees(); rocks(); grass(); flowers(); water(); fall(); props(); IT.scatter(trees.L.oak, trees.L.pine); IT.build(); IT.warm(); H3 = hero(); HERO.pos.y = hAt(HERO.pos.x, HERO.pos.z); CAM.at.copy(HERO.pos).y += 1.28;
    setTod(TOD[Q.get('tod')] ? Q.get('tod') : 'day', true); resize();
    const jobs = [monster('emberpup', { x: 5.6, z: 171, s: .62, follow: true }), monster('breezelet', { x: -6, z: 158, s: .8 }), monster('bulbling', { x: 11, z: 150, s: .85 }), monster('autumndeer', { x: -22, z: 138, s: 1.5 }), monster('cheerpuff', { x: 20, z: 168, s: .7 }), monster('autumndeer', { x: -30, z: 142, s: 1.25 })]; await Promise.all(jobs);
    camTick(0, true); step(1 / 60); step(1 / 60); window.__field = { draw, step, HERO, CAM, IN, keys, setTod, H3, period: () => 1 / H3.cad(Math.max(Math.hypot(HERO.vel.x, HERO.vel.z), .35)), info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, trees: SOLID.length }), camera, U, hAt, nAt, IT, floor, SOLID, BOXES, renderer, ready: performance.now() - t0, q: QN, size: () => [RT0.width, RT0.height], MON, draw, resize };
    $('#load').style.opacity = 0; setTimeout(() => $('#load').remove(), 700); document.body.classList.toggle('shot', SHOT); input(); if (SHOT) return;
    let last = performance.now(), n = 0, acc = 0, slow = 0; const loop = now => { requestAnimationFrame(loop); if (document.hidden) { last = now; return; } const dt = Math.min(.05, (now - last) / 1000); last = now; step(dt || .001); n++; acc += dt; if (acc > 1) { const f = n / acc; $('#fps').textContent = Math.round(f) + ' 帧/秒 · ' + ({ high: '精美', mid: '标准', low: '省电' })[QN] + ' · ' + RT0.width + '×' + RT0.height; slow = f < 42 ? slow + 1 : 0; if (slow > 2 && dprK > .6) { dprK *= .85; slow = 0; resize(); } n = acc = 0; } }; requestAnimationFrame(loop);
  }
  start().catch(e => { $('#load').textContent = '画不出来：' + e.message; console.error(e); });
})();
