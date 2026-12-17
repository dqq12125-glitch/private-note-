// 回声岛 · 假的大地图（只给 tools/battle/live.html 和截图脚本用，不进游戏）
// 战斗住在世界里打（tools/battle/BATTLE.md §3）。真的世界在 world3d-*.js；这里搭一块小小的替身：起伏的草地、会倒的草、几棵树、
// 石头、远山、海、天、太阳，帧的先后、后期（描边、发光、扭曲、径向模糊、色差、变暗）都照合同来，好单独调战斗的镜头和特效
(function () {
  'use strict';
  const T3 = window.THREE;
  const V = (x, y, z) => new T3.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  let seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

  // 场地的样子（?surf=）：草地、沙滩、雪地、洞里
  const SURF = {
    grass: { top: ['#8fcf5c', '#5fae4e', '#b7dc74'], dust: ['#e8dcb0', '#cdbb8c'], chunk: '#8a6f4d', grass: ['#4f9a45', '#a9dc62'], sky: ['#4fa6ee', '#bfe6ff', '#fff3d6'], hemi: [0xdce1ff, 0xefe2c4, 1.35], sun: [0xfff0b8, 2.3], rim: [0xfff2cf, .6], amb: 1 },
    sand: { top: ['#f3dfa4', '#e6c987', '#f8ebc0'], dust: ['#f6e6ba', '#dcc48c'], chunk: '#c9a66a', grass: null, sky: ['#39a0ee', '#c8efff', '#fff0cf'], hemi: [0xdfe9ff, 0xfbe9c4, 1.4], sun: [0xfff0c0, 2.4], rim: [0xfff4d8, .6], amb: 1 },
    snow: { top: ['#eef5ff', '#cfe0f4', '#ffffff'], dust: ['#ffffff', '#d7e6f6'], chunk: '#a9bfd6', grass: null, sky: ['#7db4e6', '#dceeff', '#fff6ea'], hemi: [0xdfe9ff, 0xe6eefc, 1.35], sun: [0xfff3dc, 2.0], rim: [0xffffff, .5], amb: 1 },
    rock: { top: ['#6d6a86', '#4c4964', '#8e8aa6'], dust: ['#9a94ae', '#6f6a86'], chunk: '#5c5874', grass: null, sky: ['#171a33', '#2b2f52', '#4a4468'], hemi: [0x9fb0ff, 0x6a5c86, 1.0], sun: [0xbfd0ff, 1.1], rim: [0x9fe0ff, .9], amb: .4, dark: true },
  };
  const COMMON = `
uniform vec4 uL[3]; uniform vec4 uLC[3];
vec3 fxLit(vec3 wp) { vec3 s = vec3(0.); for (int i = 0; i < 3; i++) { float d = distance(wp, uL[i].xyz) / max(uL[i].w, .01); float a = max(0., 1. - d); s += uLC[i].rgb * uLC[i].a * a * a; } return s; }`;
  const POST_VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

  function create(box, o) {
    o = o || {};
    const tier = o.tier || 'high', S = SURF[o.surf] || SURF.grass, yaw = o.yaw == null ? .7 : o.yaw, s = o.s || .85;
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; box.prepend(cv);
    const renderer = new T3.WebGLRenderer({ canvas: cv, antialias: tier === 'low', alpha: false, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = tier !== 'low'; renderer.shadowMap.type = T3.PCFShadowMap; renderer.info.autoReset = false; renderer.shadowMap.autoUpdate = false;
    const scene = new T3.Scene(), wcam = new T3.PerspectiveCamera(56, 1, .1, 400);
    const C = V(20, 0, 30);   // 场地中心（世界坐标）
    const sunW = V(-.64, .66, .4).normalize();
    // 地面高低：场地那一圈是平的，外面慢慢起伏
    const hill = (x, z) => { const dx = x - C.x, dz = z - C.z, d = Math.hypot(dx, dz), k = ss(3.4, 13, d); return (Math.sin(x * .21 + 1) * Math.cos(z * .17) * 1.1 + Math.sin(x * .08 - z * .11) * 2.2 + .8) * k * (1 - ss(30, 60, d) * .4) + Math.sin(x * 1.3) * Math.cos(z * 1.1) * .03; };
    C.y = hill(C.x, C.z);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const toWorld = v => V(C.x + s * (cy * v.x + sy * v.z), C.y + s * (v.y || 0), C.z + s * (-sy * v.x + cy * v.z));
    const toLocal = (x, z, h) => { const dx = (x - C.x) / s, dz = (z - C.z) / s; return { x: cy * dx - sy * dz, y: ((h == null ? hill(x, z) : h) - C.y) / s, z: sy * dx + cy * dz }; };

    const LU = { uL: { value: [0, 1, 2].map(() => new T3.Vector4(0, -99, 0, 1)) }, uLC: { value: [0, 1, 2].map(() => new T3.Vector4()) } };
    const SH = { uSh: { value: new T3.Vector4(0, 0, 99, 0) }, uShR: { value: new T3.Vector2(3, 0) }, uT: { value: 0 }, uWind: { value: new T3.Vector3(.2, .1, 0) } };
    // ---- 灯 ----
    const hemi = new T3.HemisphereLight(S.hemi[0], S.hemi[1], S.hemi[2]), sun = new T3.DirectionalLight(S.sun[0], S.sun[1]);
    sun.position.copy(C).addScaledVector(sunW, 30); sun.target.position.copy(C); scene.add(hemi, sun, sun.target);
    sun.castShadow = tier !== 'low'; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03;
    // ---- 天 ----
    const sky = new T3.Mesh(new T3.SphereGeometry(180, 32, 18), new T3.ShaderMaterial({
      side: T3.BackSide, depthWrite: false, uniforms: { a: { value: new T3.Color(S.sky[0]) }, b: { value: new T3.Color(S.sky[1]) }, c: { value: new T3.Color(S.sky[2]) }, sd: { value: sunW }, uT: SH.uT, uDark: { value: S.dark ? 1 : 0 } },
      vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
      fragmentShader: `varying vec3 vD; uniform vec3 a, b, c, sd; uniform float uT, uDark;
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1.)), f.x), f.y); }
float fb(vec2 p) { return n2(p) * .5 + n2(p * 2.1 + 3.) * .27 + n2(p * 4.3 + 9.) * .15 + n2(p * 8.7) * .08; }
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.);
  vec3 col = mix(c, b, smoothstep(0., .16, y)); col = mix(col, a, smoothstep(.1, .75, y));
  if (uDark < .5) {
    vec2 q = vec2(atan(d.x, d.z) * 2.2 + uT * .004, d.y * 5.); float n = fb(q * vec2(1., 1.5)), m = smoothstep(.5, .6, n + .16 * smoothstep(.5, .1, d.y) - .05) * smoothstep(.02, .1, d.y) * (1. - smoothstep(.35, .6, d.y));
    float sh = smoothstep(.5, .75, fb(q * vec2(1., 1.5) + vec2(.06, .16))); col = mix(col, mix(vec3(1.), vec3(.72, .8, .95), sh), m * .95);
    col += vec3(1., .9, .6) * pow(max(dot(d, normalize(sd)), 0.), 60.) * .5;
  }
  gl_FragColor = vec4(col, 0.);
  #include <colorspace_fragment>
}` }));
    sky.renderOrder = -10; scene.add(sky);
    scene.fog = new T3.Fog(S.sky[1], 38, 130);
    // 世界的材质：软的两档明暗 + 特效的光照上来；alpha = 描边的开关（近处 1、远处 0）
    const soft = (mat, outl, extra) => {
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, LU, SH);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + (extra ? extra.vp : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (extra ? extra.v : '')).replace('#include <project_vertex>', `#include <project_vertex>
vec4 wq = vec4(transformed, 1.);
#ifdef USE_INSTANCING
wq = instanceMatrix * wq;
#endif
vWP = (modelMatrix * wq).xyz;`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;' + COMMON + (extra ? extra.fp : '')).replace('#include <color_fragment>', '#include <color_fragment>\n' + (extra ? extra.f : ''))
          .replace('#include <opaque_fragment>', `{ vec3 base = diffuseColor.rgb; float lum = clamp(dot(outgoingLight, vec3(.333)) / max(dot(base, vec3(.333)), .001), 0., 1.6);
float k = smoothstep(.42, .78, lum); outgoingLight = mix(base * vec3(.60, .66, .92), base * vec3(1.08, 1.05, .98), k) * ${S.dark ? '.62' : '1.'}; outgoingLight += base * fxLit(vWP) * 1.6 + fxLit(vWP) * .12; }
gl_FragColor = vec4(outgoingLight, ${outl ? '1.' : '0.'});`);
      };
      return mat;
    };
    // ---- 地 ----
    {
      const N = 150, R = 75, g = new T3.PlaneGeometry(R * 2, R * 2, N, N); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T3.Color(), c0 = new T3.Color(S.top[0]), c1 = new T3.Color(S.top[1]), c2 = new T3.Color(S.top[2]);
      for (let i = 0; i < p.count; i++) {
        let x = p.getX(i) / R, z = p.getZ(i) / R; x = Math.sign(x) * Math.pow(Math.abs(x), 1.7) * R; z = Math.sign(z) * Math.pow(Math.abs(z), 1.7) * R;
        const wx = x + C.x, wz = z + C.z, d = Math.hypot(x, z); let y = hill(wx, wz); if (d > 46) y = mix(y, -3, ss(46, 60, d));
        p.setXYZ(i, wx, y, wz); const n = Math.sin(wx * .5) * Math.cos(wz * .43) * .5 + .5; c.copy(c0).lerp(c1, n * .55).lerp(c2, ss(.6, 1, Math.sin(wx * .23 + wz * .31) * .5 + .5) * .5);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new T3.BufferAttribute(col, 3)); g.computeVertexNormals();
      const m = new T3.Mesh(g, soft(new T3.MeshLambertMaterial({ vertexColors: true }), false, { vp: '', v: '', fp: `
float gh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1., 0.)), f.x), mix(gh(i + vec2(0., 1.)), gh(i + vec2(1.)), f.x), f.y); }`,
      f: 'float gg = gn(vWP.xz * 1.3) * .5 + gn(vWP.xz * 5.) * .3 + gn(vWP.xz * 17.) * .2; diffuseColor.rgb *= .90 + .2 * smoothstep(.35, .65, gg);' }));
      m.receiveShadow = true; scene.add(m);
      const sea = new T3.Mesh(new T3.PlaneGeometry(500, 500), soft(new T3.MeshLambertMaterial({ color: S.dark ? '#22264a' : '#3fb0e0' }), false)); sea.rotation.x = -Math.PI / 2; sea.position.set(C.x, -1.6, C.z); scene.add(sea);
    }
    // ---- 树、石头（挡在镜头和场地中间的慢慢缩没）----
    const trees = [], tg = (() => {
      const paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), q = new T3.Color(c); for (let i = 0; i < n; i++) { const y = g.attributes.position.getY(i); const k = 1 + .12 * Math.sin(y * 5); a[i * 3] = q.r * k; a[i * 3 + 1] = q.g * k; a[i * 3 + 2] = q.b * k; } g.setAttribute('color', new T3.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
      const cn = o.surf === 'snow' ? ['#dfeaf6', '#f4f9ff'] : o.surf === 'rock' ? ['#5b5f8e', '#7a7fb0'] : ['#3f9a4c', '#6cc257'];
      const L = [paint(new T3.CylinderGeometry(.13, .22, 1.5, 7).translate(0, .75, 0), '#8a5f3c')];
      [[0, 2.2, 0, 1.05], [.6, 1.8, .2, .72], [-.55, 1.9, -.2, .78], [.1, 1.75, -.6, .7], [0, 2.9, .05, .7]].forEach((b, i) => L.push(paint(new T3.IcosahedronGeometry(b[3], 2).translate(b[0], b[1], b[2]), cn[i % 2])));
      return T3.mergeGeometries(L);
    })();
    const tm = soft(new T3.MeshLambertMaterial({ vertexColors: true }), true);
    for (let i = 0; i < 46; i++) {
      const a = rnd(0, 6.28), d = rnd(4.6, 34), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, t = new T3.Mesh(tg, tm), k = rnd(.85, 1.5);
      t.position.set(x, hill(x, z) - .05, z); t.scale.setScalar(k); t.rotation.y = rnd(0, 6); t.castShadow = true; t.receiveShadow = true; t.userData = { k, v: 1 }; scene.add(t); trees.push(t);
    }
    const rg = new T3.IcosahedronGeometry(.5, 1), rm = soft(new T3.MeshLambertMaterial({ color: '#a3a0a8', flatShading: true }), true);
    for (let i = 0; i < 18; i++) { const a = rnd(0, 6.28), d = rnd(3.8, 24), x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, r = new T3.Mesh(rg, rm); r.position.set(x, hill(x, z) + .05, z); r.scale.set(rnd(.6, 1.5), rnd(.5, 1), rnd(.6, 1.3)); r.rotation.y = rnd(0, 6); r.castShadow = r.receiveShadow = true; r.userData = { k: 1, v: 1, rock: r.scale.clone() }; scene.add(r); trees.push(r); }
    // ---- 草：一片片叶子，场地里矮、外面高；冲击波一圈圈推倒再弹回来 ----
    let grass = null;
    if (S.grass && tier !== 'low') {
      const n = tier === 'high' ? 34000 : 12000, g = new T3.BufferGeometry();
      const TUFT = new Float32Array([-.5, 0, 0, .1, 0, .2, -1.1, .8, .3, -.2, 0, -.3, .4, 0, -.2, .3, 1, -.5, .1, 0, .3, .6, 0, .1, 1.5, .7, .6, -.5, 0, .5, 0, 0, .7, -.2, .6, 1.5]);   // 一小簇：四片细叶子往四边歪
      g.setAttribute('position', new T3.BufferAttribute(TUFT, 3)); g.setAttribute('normal', new T3.BufferAttribute(new Float32Array(TUFT.length).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      const m = new T3.MeshLambertMaterial({ color: '#ffffff', side: T3.DoubleSide }); grass = new T3.InstancedMesh(g, soft(m, false, {
        vp: 'uniform vec4 uSh; uniform vec2 uShR; uniform float uT; uniform vec3 uWind; varying float vGy; varying float vGr;',
        v: `vec3 ro = instanceMatrix[3].xyz; vGy = position.y; vGr = fract(ro.x * 7.31 + ro.z * 3.17); float q2 = position.y * position.y, hgt = length(instanceMatrix[1].xyz);
vec2 bd = vec2(sin(uT * 1.6 + ro.x * .9 + ro.z * .5), cos(uT * 1.3 + ro.z * .8)) * (.10 + .25 * uWind.z) + uWind.xy * uWind.z * (.6 + .4 * sin(uT * 9. + ro.x * 2.));
vec2 sd = ro.xz - uSh.xy; float sr = length(sd), w = exp(-pow((sr - uSh.z) / .7, 2.)) * uSh.w; bd += sd / max(sr, .01) * w * 1.5;
transformed.x += dot(instanceMatrix[0].xz, bd) / max(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), 1e-5) * q2 * hgt; transformed.z += dot(instanceMatrix[2].xz, bd) * q2 * hgt; transformed.y *= 1. - min(.65, length(bd) * .35 * q2);`,
        fp: 'varying float vGy; varying float vGr;', f: `diffuseColor.rgb = mix(vec3(${new T3.Color(S.grass[0]).lerp(new T3.Color(S.top[0]), .6).toArray().map(x => x.toFixed(3)).join(',')}), vec3(${new T3.Color(S.grass[1]).toArray().map(x => x.toFixed(3)).join(',')}), smoothstep(0., 1., vGy)) * (.86 + .28 * vGr);`,
      }), n);
      const M4 = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler();
      for (let i = 0; i < n; i++) {
        const a = rnd(0, 6.28), d = Math.pow(rnd(0, 1), .72) * 19, x = C.x + Math.cos(a) * d, z = C.z + Math.sin(a) * d, k = mix(.07, .34, ss(2.2 * s, 5.2 * s, d)) * rnd(.7, 1.3);
        E.set(0, rnd(0, 6.28), 0); Q.setFromEuler(E); M4.compose(V(x, hill(x, z) - .01, z), Q, V(.035 + k * .07, k, .035 + k * .07)); grass.setMatrixAt(i, M4);
      }
      grass.receiveShadow = true; grass.frustumCulled = false; scene.add(grass);
    }
    // ---- 后期 ----
    const QS = new T3.Scene(), QC = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2), null); quad.frustumCulled = false; QS.add(quad);
    const mk = (fs, u, x) => new T3.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: POST_VS, fragmentShader: fs, depthTest: false, depthWrite: false }, x || {}));
    let dimOK = 0;   // 调暗那一层先空画一次：不然第一招的第一帧才编译它
    const dim = mk('varying vec2 vUv; uniform vec3 c, t; uniform float k; void main() { gl_FragColor = vec4(mix(c, t, smoothstep(.45, 1., vUv.y)), k); \n#include <colorspace_fragment>\n}', { c: { value: new T3.Color() }, t: { value: new T3.Color() }, k: { value: 0 } },
      { transparent: true, blending: 5, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 201 });
    const P = window.Battle3D && Battle3D.POST, U = P ? P.uniforms() : null, RTS = {};
    const bright = mk('varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main() { vec3 s = (texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb) * .25; gl_FragColor = vec4(s * smoothstep(.74, 1., max(s.r, max(s.g, s.b))), 1.); }', { t: { value: null }, px: { value: new T3.Vector2() } });
    const blur = mk('varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main() { vec3 s = texture2D(t, vUv).rgb * .227 + (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316 + (texture2D(t, vUv + d * 3.23).rgb + texture2D(t, vUv - d * 3.23).rgb) * .07; gl_FragColor = vec4(s, 1.); }', { t: { value: null }, d: { value: new T3.Vector2() } });
    const comp = P && mk(`varying vec2 vUv; uniform sampler2D tS, tB, tD; uniform vec2 px, nf; uniform float uB;` + P.GLSL + `
float lz(vec2 u) { float z = texture2D(tD, u).r * 2. - 1.; return 2. * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }
void main() {
  vec3 w = fxWarp(vUv), c = fxTap(tS, w.xy, gl_FragCoord.xy); vec2 u = w.xy;
  float d0 = lz(u), dl = lz(u - vec2(px.x, 0.)), dr = lz(u + vec2(px.x, 0.)), du = lz(u + vec2(0., px.y)), dd = lz(u - vec2(0., px.y)), dm = min(d0, min(min(dl, dr), min(du, dd)));
  float e = max(abs(dl + dr - 2. * d0), abs(du + dd - 2. * d0)) / (.022 * max(dm, .5)), fN = max(texture2D(tS, u).a, max(max(texture2D(tS, u - vec2(px.x, 0.)).a, texture2D(tS, u + vec2(px.x, 0.)).a), max(texture2D(tS, u + vec2(0., px.y)).a, texture2D(tS, u - vec2(0., px.y)).a)));
  float k = smoothstep(1., 2.4, e) * step(.6, fN) * (1. - smoothstep(26., 120., dm)); c = mix(c, c * vec3(.30, .27, .42), k * .82);
  c += texture2D(tB, u).rgb * .30 * uB * (1. - min(c, 1.) * .6) + w.z * .10;
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .30); float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, 1.13);
  vec2 q = (vUv - .5) * 2.; c *= 1. - dot(q, q) * .05; c = fxVeil(c, vUv);
  gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(2.2)), 1.);
  #include <colorspace_fragment>
}`, Object.assign({ tS: { value: null }, tB: { value: null }, tD: { value: null }, px: { value: new T3.Vector2() }, nf: { value: new T3.Vector2(.1, 400) }, uB: { value: 1 } }, U));
    const pass = (m, rt) => { quad.material = m; renderer.setRenderTarget(rt); renderer.render(QS, QC); };
    const sz = { w: 1, h: 1, dpr: 1 };
    function resize() {
      sz.w = box.clientWidth || 1; sz.h = box.clientHeight || 1; sz.dpr = Math.min(window.devicePixelRatio || 1, o.dpr || (tier === 'high' ? 2 : tier === 'mid' ? 1.5 : 1));
      renderer.setPixelRatio(sz.dpr); renderer.setSize(sz.w, sz.h, false);
      Object.keys(RTS).forEach(k => { if (RTS[k].depthTexture) RTS[k].depthTexture.dispose(); RTS[k].dispose(); delete RTS[k]; });
      if (tier === 'low') return;
      const w = Math.round(sz.w * sz.dpr), h = Math.round(sz.h * sz.dpr), q = (a, b) => new T3.WebGLRenderTarget(a, b, { depthBuffer: false });
      RTS.m = new T3.WebGLRenderTarget(w, h, { samples: tier === 'high' ? 4 : 2, colorSpace: T3.SRGBColorSpace }); RTS.m.depthTexture = new T3.DepthTexture(w, h);
      RTS.a = q(w >> 2, h >> 2); RTS.b = q(w >> 2, h >> 2);
    }
    // ---- 平常的镜头：主角背后 ----
    const hero = { x: C.x - 1.6, z: C.z + 3.4, yaw: Math.atan2(1.6, -3.4) }, foeAt = { x: C.x + 1.7, z: C.z - 2.4 };
    const fc = { pos: V(0, 0, 0), look: V(0, 0, 0), fov: 56 };
    { const d = V(Math.sin(hero.yaw), 0, Math.cos(hero.yaw)), y = hill(hero.x, hero.z); fc.look.set(hero.x + d.x * 1.2, y + 1.1, hero.z + d.z * 1.2); fc.pos.set(hero.x - d.x * 4.2, y + 2.7, hero.z - d.z * 4.2); }
    let H = null, BT = null, raf = 0, shock = null, wind = null, back = null, last = 0, drawAt = 0, stopped = false;
    const ms = { step: 0, draw: 0, n: 0, max: 0, calls: 0, tris: 0, bcalls: 0 }, M0 = new T3.Matrix4(), EU = new T3.Euler(0, yaw, 0), YQ = new T3.Quaternion().setFromEuler(EU), TW = new T3.Matrix4().compose(C, YQ, V(1, 1, 1));
    function worldCam() {
      if (BT) {
        const c = BT.cam; M0.copy(c.matrixWorld); const e = M0.elements; e[12] *= s; e[13] *= s; e[14] *= s;
        wcam.matrixAutoUpdate = false; wcam.matrixWorldAutoUpdate = false; wcam.matrixWorld.multiplyMatrices(TW, M0); wcam.matrixWorldInverse.copy(wcam.matrixWorld).invert(); wcam.matrix.copy(wcam.matrixWorld); wcam.position.setFromMatrixPosition(wcam.matrixWorld);
        wcam.projectionMatrix.copy(c.projectionMatrix); wcam.projectionMatrix.elements[14] *= s; wcam.projectionMatrixInverse.copy(wcam.projectionMatrix).invert(); wcam.near = c.near * s; wcam.far = c.far * s;
        return;
      }
      wcam.matrixAutoUpdate = true; wcam.matrixWorldAutoUpdate = true;
      if (back) { const k = Math.min(1, (performance.now() - back.t0) / back.ms), e = k * k * (3 - 2 * k); wcam.position.lerpVectors(back.pos, fc.pos, e); wcam.quaternion.slerpQuaternions(back.q, back.q1, e); wcam.fov = mix(back.fov, fc.fov, e); if (k >= 1) { const r = back.res; back = null; r(); } }
      else { wcam.position.copy(fc.pos); wcam.lookAt(fc.look); wcam.fov = fc.fov; }
      wcam.near = .1; wcam.far = 400; wcam.aspect = sz.w / sz.h; wcam.updateProjectionMatrix(); wcam.updateMatrixWorld();
    }
    const AP = V(0, 0, 0), CC = new T3.Color(), up = C.y + 1;
    function draw(now, dt) {
      const t0 = performance.now();
      if (BT) BT.step(now, dt);
      const t1 = performance.now();
      worldCam(); SH.uT.value = now / 1000 % 1000; sky.position.copy(wcam.position);
      if (shock) { const k = (now - shock.t0) / shock.ms; if (k >= 1) { shock = null; SH.uSh.value.w = 0; } else SH.uSh.value.set(shock.x, shock.z, shock.r * s * (1 - Math.pow(1 - k, 2)), shock.amt * (1 - k)); }
      if (wind) { const k = (now - wind.t0) / wind.ms; if (k >= 1) { wind = null; SH.uWind.value.z = 0; } else SH.uWind.value.set(wind.x, wind.z, wind.amt * Math.sin(k * Math.PI)); }
      // 场地里的、挡在镜头和场地中间的树收掉
      trees.forEach(t => {
        let v = 1;
        if (BT) { const dx = t.position.x - C.x, dz = t.position.z - C.z, d = Math.hypot(dx, dz); if (d < 4.4) v = 0; AP.copy(wcam.position).sub(C).setY(0); const L = AP.length() || 1; AP.multiplyScalar(1 / L); const a = dx * AP.x + dz * AP.z, b = Math.abs(dx * AP.z - dz * AP.x); if (a > 0 && a < L + 2.6 && b < (t.userData.rock ? .8 : 1.9 * t.userData.k) + (L - a) * .44) v = 0; if (Math.hypot(t.position.x - wcam.position.x, t.position.z - wcam.position.z) < 2.6 * (t.userData.k || 1)) v = 0; }
        t.userData.v += (v - t.userData.v) * Math.min(1, dt * (v < t.userData.v ? 26 : 5)); t.visible = t.userData.v > .02; if (t.userData.rock) t.scale.copy(t.userData.rock).multiplyScalar(Math.max(.01, t.userData.v)); else t.scale.setScalar(t.userData.k * Math.max(.01, t.userData.v));
      });
      const F = H && BT ? H.fx : null;
      for (let i = 0; i < 3; i++) { const l = F && F.lights && F.lights[i]; if (l && l.k > 0) { const w = toWorld(l); LU.uL.value[i].set(w.x, w.y, w.z, l.r * s); CC.set(l.col); LU.uLC.value[i].set(CC.r, CC.g, CC.b, l.k); } else LU.uLC.value[i].w = 0; }
      renderer.info.reset(); renderer.shadowMap.needsUpdate = true;
      const rt = tier === 'low' || !comp ? null : RTS.m;
      renderer.setRenderTarget(rt); renderer.autoClear = true; renderer.render(scene, wcam);
      const c0 = renderer.info.render.calls;
      renderer.autoClear = false;
      if (F && F.mood && (F.mood.k > .002 || !dimOK)) { dimOK = 1; dim.uniforms.k.value = F.mood.k * .82; CC.set(F.mood.col); dim.uniforms.c.value.copy(CC); CC.set(F.mood.sky || F.mood.col); dim.uniforms.t.value.copy(CC); pass(dim, rt); }
      if (BT) { renderer.setRenderTarget(rt); BT.render(renderer); }
      ms.bcalls = renderer.info.render.calls - c0;
      renderer.autoClear = true;
      if (rt) {
        bright.uniforms.t.value = rt.texture; bright.uniforms.px.value.set(1 / rt.width, 1 / rt.height); pass(bright, RTS.a);
        blur.uniforms.t.value = RTS.a.texture; blur.uniforms.d.value.set(1.5 / RTS.a.width, 0); pass(blur, RTS.b); blur.uniforms.t.value = RTS.b.texture; blur.uniforms.d.value.set(0, 1.5 / RTS.a.height); pass(blur, RTS.a);
        if (F) P.pack(F, BT.cam, U, sz.w, sz.h, now / 1000); else { U.fDN.value = 0; U.fRad.value.z = 0; U.fChr.value = 0; U.fVeil.value.w = 0; U.fAsp.value.set(sz.w / sz.h, 1); }
        const K = comp.uniforms; K.tS.value = rt.texture; K.tB.value = RTS.a.texture; K.tD.value = rt.depthTexture; K.px.value.set(1 / rt.width, 1 / rt.height); K.nf.value.set(wcam.near, wcam.far); K.uB.value = F ? F.bloom || 1 : 1; pass(comp, null);
      }
      const t2 = performance.now(); ms.step += t1 - t0; ms.draw += t2 - t1; ms.n++; ms.max = Math.max(ms.max, t2 - t0); ms.calls = renderer.info.render.calls; ms.tris = renderer.info.render.triangles;
    }
    function loop(now) {
      if (stopped) return;
      raf = requestAnimationFrame(loop);
      const act = !BT || !BT.active || BT.active(); if (!act && now - drawAt < 1000 / 30 - 4) return;
      const dt = Math.min(.1, (now - (last || now)) / 1000); last = now; drawAt = now;
      if (!R.hold) draw(now, dt);
    }
    const R = {
      hold: false, renderer, scene, cam: wcam, tier, ms, S, size: () => sz,
      battle() {
        const g0 = k => { const a = toLocal(k.x, k.z), o = { x: a.x, z: a.z, yaw: 0 }; return o; }, me = g0(hero), foe = g0(foeAt), cam0 = { pos: V(0, 0, 0), look: V(0, 0, 0), fov: fc.fov };
        me.yaw = hero.yaw - yaw; foe.yaw = me.yaw + Math.PI; { const a = toLocal(fc.pos.x, fc.pos.z, fc.pos.y), b = toLocal(fc.look.x, fc.look.z, fc.look.y); cam0.pos.set(a.x, a.y, a.z); cam0.look.set(b.x, b.y, b.z); }
        const l = V(0, 0, 0); l.set(cy * sunW.x - sy * sunW.z, sunW.y, sy * sunW.x + cy * sunW.z);
        H = {
          renderer, tier, s, yaw, center: { x: C.x, y: C.y, z: C.z }, toLocal, toWorld, size: () => sz,
          light: { hemi: S.hemi, sun: [S.sun[0], S.sun[1], [l.x, l.y, l.z]], rim: S.rim, amb: S.amb }, surface: { name: o.surf || 'grass', dust: S.dust, chunk: S.chunk },
          y: (x, z) => { const w = toWorld({ x, y: 0, z }); return (hill(w.x, w.z) - C.y) / s; }, at: { me, foe: o.foe === false ? null : foe, pal: null }, heroH: 1.2 / s, cam0,
          attach(b) { BT = b; }, detach(b) { if (BT === b) { R.lastCam = { pos: wcam.position.clone(), q: new T3.Quaternion().setFromRotationMatrix(wcam.matrixWorld), fov: wcam.fov }; R.lastCam.fov = b.cam.fov; BT = null; } },
          fx: { mood: { k: 0, col: '#000', sky: '#000' }, distort: [], radial: { x: 0, y: 0, z: 0, k: 0 }, chroma: 0, bloom: 1, veil: { col: '#fff', k: 0 }, lights: [] },
          shock(x, z, q) { const w = toWorld({ x, y: 0, z }); shock = { x: w.x, z: w.z, r: (q && q.r) || 3, amt: (q && q.amt) || 1, ms: (q && q.ms) || 900, t0: performance.now() }; },
          wind(dx, dz, amt, t) { wind = { x: cy * dx + sy * dz, z: -sy * dx + cy * dz, amt, ms: t || 900, t0: performance.now() }; },
          rect: o.room ? { x0: -5, x1: 5, z0: -4, z1: 5 } : { x0: -40, x1: 40, z0: -40, z1: 40 }, lowCam: 4, highCam: 62,
          clear(x, y, z) {
            const w = toWorld({ x, y, z }); if (w.y < hill(w.x, w.z) + .15) return 0;
            let v = 1; trees.forEach(t => { const d = Math.hypot(t.position.x - C.x, t.position.z - C.z); if (d < 4.4) return; const q = Math.hypot(w.x - t.position.x, w.z - t.position.z); if (q < 1.5 * t.userData.k) v = Math.min(v, .2); }); return v;
          },
          info: () => ({ calls: ms.calls, tris: ms.tris, ms: ms.n ? (ms.step + ms.draw) / ms.n : 0 }),
          end(t) { const c = R.lastCam || { pos: fc.pos.clone(), q: wcam.quaternion.clone(), fov: 56 }; const q1 = new T3.PerspectiveCamera(); q1.position.copy(fc.pos); const m = new T3.Matrix4().lookAt(fc.pos, fc.look, V(0, 1, 0)); H = null; return new Promise(res => { back = { t0: performance.now(), ms: Math.max(1, t == null ? 700 : t), pos: c.pos, q: c.q, q1: new T3.Quaternion().setFromRotationMatrix(m), fov: c.fov, res }; }); },
        };
        return H;
      },
      // 截图脚本用：时间自己拨
      draw, resetMs() { ms.step = ms.draw = ms.n = ms.max = 0; },
      stop() { stopped = true; cancelAnimationFrame(raf); },
    };
    if (window.ResizeObserver) new ResizeObserver(resize).observe(box);
    resize(); raf = requestAnimationFrame(loop);
    return R;
  }
  window.FakeHost = { create, SURF };
})();
