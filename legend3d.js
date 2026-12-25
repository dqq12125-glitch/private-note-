// 回声岛 · 神兽岛在新画风里的样子（EchoLegend3D）：狮头石和它嘴里的热水瀑布、一级一级的白石头水台、石鼓、满岛的白汽；
// 还有传闻那张图上的头顶泡泡、地图碎片、海上那个影子。world3d-open.js 建好一张图以后叫 build(t)，拿回来的函数每帧叫一次。
// t 是那边给的工具（几何体袋子、材质、地面高度……），这里不另开材质库；自己做的几何体、材质放进 t.own，换图时一起放掉。
// 三角形：狮头石 高 ≤ 5200 / 中 ≤ 2200 / 低 ≤ 700；鼓每面 260 上下；水台、白石头边按档位减
(function (root) {
  'use strict';
  const LG = () => root.EchoLegend, TAU = Math.PI * 2;
  const COL = { red: ['#e4513f', '#9c2a20'], blue: ['#3d86dc', '#1f4f94'], yellow: ['#fac43a', '#c17f12'] };

  function build(t) {
    const L = LG(), m = t.m, d = m.def || {}; if (!L) return null;
    // 装饰坏了也不能让整张图建不出来：记一笔，图照样走
    try { return parts(t, L, m, d); } catch (e) { if (root.EchoErr) root.EchoErr.log('look', String((e && (e.stack || e.message)) || e), 'legend3d ' + m.id); if (root.__echoLegendTest) throw e; return null; }
  }
  function parts(t, L, m, d) {
    const isle = !!L.LIST[m.id] && !!d.lion, far = L.shade(m.id), hear = Object.values(L.LIST).some(q => q.rumour === m.id);
    if (!isle && !hear) return null;
    const K = kit(t), ticks = [];
    if (isle) ticks.push(island(t, K, L.solved(m.id)));
    if (far) ticks.push(shadow(t, K));
    if (hear) ticks.push(rumour(t, K));
    return (now, V, cam) => ticks.forEach(f => f && f(now, V, cam));
  }

  // ---------- 小工具 ----------
  function kit(t) {
    const { T3, tier } = t, q = tier === 'high' ? 1 : tier === 'mid' ? .6 : .34, seg = (n, lo) => Math.max(lo || 4, Math.round(n * q)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const mesh = (bag, mat, o) => { const g = t.bake(bag); t.own.push(g); const e = new T3.Mesh(g, mat); e.castShadow = !!(o && o.cast) && t.shadow; e.receiveShadow = t.shadow; if (o && o.at) e.position.set(...o.at); (o && o.in || t.world).add(e); return e; };
    // 白汽：一团团软软的，从 pts 每一点往上冒。p：{ x, y, z, r 散多宽, h 冒多高, s 多大, a 多浓, w 往旁边飘多少 }
    const steam = (pts, per) => {
      const n = pts.length * per, P = new Float32Array(n * 3), A = new Float32Array(n * 4), B = new Float32Array(n * 2);
      pts.forEach((p, i) => { for (let k = 0; k < per; k++) { const j = i * per + k, a = t.hash2(j, 71) * TAU, r = Math.sqrt(t.hash2(j, 72)) * (p.r || .3); P.set([p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r], j * 3); A.set([(k + t.hash2(j, 73) * .8) / per, p.h || 2, p.s || .8, p.a || .3], j * 4); B.set([p.w == null ? .5 : p.w, p.v || .1], j * 2); } });
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(P, 3)); g.setAttribute('aA', new T3.BufferAttribute(A, 4)); g.setAttribute('aB', new T3.BufferAttribute(B, 2));
      const mat = new T3.ShaderMaterial({
        uniforms: { uTime: t.U.uTime, uPx: t.steamMat.uniforms.uPx, uCol: { value: t.C('#f3eee6') } },
        vertexShader: 'attribute vec4 aA; attribute vec2 aB; uniform highp float uTime; uniform float uPx; varying float vA; varying float vR;\nvoid main(){ float k = fract(uTime * aB.y + aA.x); vec3 p = position; p.y += aA.y * k; p.x += aB.x * k * (0.6 + 0.4 * sin(aA.x * 21.0)) + sin(uTime * 0.5 + aA.x * 30.0) * 0.12 * aA.y * k; p.z -= aB.x * 0.35 * k; vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(720.0, uPx * aA.z * (0.55 + k * 1.15) * 2.0 / max(0.5, -mv.z)); vA = aA.w * smoothstep(0.0, 0.18, k) * (1.0 - smoothstep(0.45, 1.0, k)) * smoothstep(1.2, 4.0, -mv.z); vR = aA.x * 6.28 + uTime * 0.08; }',
        fragmentShader: 'uniform vec3 uCol; varying float vA; varying float vR;\nvoid main(){ vec2 u = gl_PointCoord - 0.5; float a = atan(u.y, u.x) + vR; float r = length(u) * (1.0 + 0.10 * sin(a * 3.0) + 0.07 * sin(a * 5.0 + 1.7)); float d = 1.0 - smoothstep(0.08, 0.5, r); gl_FragColor = vec4(uCol, d * d * (3.0 - 2.0 * d) * vA);\n#include <colorspace_fragment>\n}',
        transparent: true, depthWrite: false,
      });
      t.own.push(g, mat); const o = new T3.Points(g, mat); o.frustumCulled = false; o.renderOrder = 6; t.world.add(o); return o;
    };
    // 一缕鬃毛：从 a 往 b 甩、尾巴往上勾的一条石头，越到尖越细；扁的那面朝外
    const lock = (bag, col, a, b, c, w, ns, nr) => {
      const pos = [], idx = [], at = (k, e) => (1 - k) * (1 - k) * a[e] + 2 * k * (1 - k) * b[e] + k * k * c[e];
      for (let i = 0; i <= ns; i++) {
        const k = i / ns, p = [at(k, 0), at(k, 1), at(k, 2)], q = [at(Math.min(1, k + .02), 0) - at(Math.max(0, k - .02), 0), at(Math.min(1, k + .02), 1) - at(Math.max(0, k - .02), 1), at(Math.min(1, k + .02), 2) - at(Math.max(0, k - .02), 2)];
        const l = Math.hypot(...q) || 1, tx = q[0] / l, ty = q[1] / l, tz = q[2] / l; let sx = ty, sy = -tx, sz = 0; const sl = Math.hypot(sx, sy) || 1; sx /= sl; sy /= sl; const ux = sy * tz - sz * ty, uy = sz * tx - sx * tz, uz = sx * ty - sy * tx;
        const r = w * (i === ns ? .04 : Math.pow(1 - k, .62) * (.78 + .5 * Math.sin(Math.min(1, k * 1.5) * Math.PI) * .6));
        for (let j = 0; j < nr; j++) { const u = j / nr * TAU, e = Math.cos(u) * r, f = Math.sin(u) * r * .72; pos.push(p[0] + sx * e + ux * f, p[1] + sy * e + uy * f, p[2] + sz * e + uz * f); }
      }
      for (let i = 0; i < ns; i++) for (let j = 0; j < nr; j++) { const A = i * nr + j, B = i * nr + (j + 1) % nr, C2 = A + nr, D = B + nr; idx.push(A, B, C2, B, D, C2); }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); t.put(bag, g, col, 0, 0, 0);
    };
    // 转出来的形状：[半径, 高]……
    const lat = (pts, n) => new T3.LatheGeometry(pts.map(p => new T3.Vector2(p[0], p[1])), n);
    return { q, seg, clamp, mesh, steam, lock, lat };
  }

  // ---------- 狮头石（影子也用它的低档） ----------
  // 原点在嘴正下方的水边、脸朝 +z；大约 11 宽、11 高
  function lionRock(t, K, det, flatC) {
    const { T3, C } = t, bag = t.Bag(), S = (n, lo) => Math.max(lo, Math.round(n * det)), G = (x, y, r) => Math.exp(-(x * x + y * y) / (r * r));
    const face0 = C('#c8603c'), face1 = C('#efa06a'), face2 = C('#ffd3a0'), deep = C('#7c3222'), man0 = C('#8f3a26'), man1 = C('#c95a37'), man2 = C('#f0a062');
    const tone = f => (flatC ? (o => o.set(flatC)) : f);
    // 脸：一个大圆石头（腮、鼻子、眼皮另外加），按「正面看过去的 x、y」往外拱、往里挖：眉骨、眼窝、鼻梁、两团腮、额头
    const FX = 2.75, FY = 3.05, FZ = 2.3, CY = 5.55, g = new T3.SphereGeometry(1, S(44, 14), S(34, 10)), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), fr = t.sstep(-.05, .5, z), ax = Math.abs(x);
      let push = 0;
      push += .52 * G(ax - .36, (y - .36) * 1.5, .27);                    // 眉骨
      push -= .46 * G(ax - .38, y - .13, .19);                            // 眼窝
      push += .3 * G(x, y - .74, .34);                                    // 额头
      push += .3 * G(ax - .66, y + .1, .24);                              // 颧骨
      const n = (t.vnoise(x * 3.1 + 5, y * 3.1 + z * 2 + 9) - .5) * .16, flat = 1 - .1 * Math.max(0, -y);
      P.setXYZ(i, x * FX * flat * (1 + n * .5), CY + y * FY * (1 + n * .4), (z * FZ + push * fr) * (1 + n * .3));
    }
    g.computeVertexNormals();
    t.put(bag, g, flatC ? '#a8a8a8' : ((o, nx, ny, nz, px, py) => { const b = .5 + .5 * Math.sin(py * 3.1 + Math.sin(px * 1.3) * .7); o.copy(face0).lerp(face1, .3 + .5 * b * .7 + .2 * Math.max(0, nz)); o.lerp(face2, t.sstep(.25, .9, ny) * .8); o.lerp(deep, t.sstep(-.1, -.75, ny) * .55); }), 0, 0, 0);
    const ball = (rx, ry, rz, x, y, z, col, a, b) => t.put(bag, new T3.SphereGeometry(1, S(a || 16, 6), S(b || 11, 4)).scale(rx, ry, rz), tone(typeof col === 'string' ? (o => o.set(col)) : col), x, y, z);
    if (!flatC) {
      // 鼻梁到嘴边一大块浅色、鼻子、嘴（黑洞洞的一口）、上牙两颗、眼睛（半闭着，温和的老狮子）
      const pale = (o, nx, ny, nz, px, py) => { o.copy(face1).lerp(face2, .62 + .3 * Math.max(0, ny)); o.lerp(deep, t.sstep(-.2, -.95, ny) * .45); };
      ball(1.62, 1.5, .95, 0, 3.3, 1.75, '#3a140d', 18, 11);
      [-1, 1].forEach(s => {
        ball(1.02, .8, .86, s * .82, 4.62, 2.56, pale, 16, 11);                                       // 两团腮
        t.put(bag, new T3.ConeGeometry(.17, .5, S(8, 5)).rotateX(Math.PI), t.byY('#fffaf0', '#f1dcb8', -.25, .25), s * 1.02, 3.78, 2.66);
        ball(.6, .43, .3, s * 1.2, 6.5, 1.93, '#ffd873', 16, 10); ball(.3, .35, .15, s * 1.2, 6.47, 2.17, '#4a1f12', 12, 8); ball(.1, .1, .05, s * 1.2 + .1, 6.6, 2.31, '#fffdf4', 6, 5);
        t.put(bag, new T3.SphereGeometry(1, S(14, 6), S(8, 4)).scale(.78, .27, .4).rotateZ(s * .04), (o, nx, ny) => { o.copy(face0).lerp(face2, t.sstep(.1, .9, ny) * .6).lerp(deep, t.sstep(0, -.7, ny) * .6); }, s * 1.24, 6.9, 1.99);   // 上眼皮
        ball(.62, .15, .28, s * 1.2, 6.13, 1.98, face1.clone ? (o => o.copy(face1).lerp(face0, .3)) : '#dd8c5a', 12, 7);                                                     // 下眼皮
        for (let k = 0; k < 3; k++) ball(.055, .055, .04, s * (.72 + k * .3), 4.5 - (k % 2) * .2, 3.36 - k * .1, '#8a4030', 6, 4);                                         // 胡子的小点
        ball(.62, .95, .42, s * 2.2, 8.35, .55, (o, nx, ny, nz) => { o.copy(face0).lerp(nz > .35 ? deep : face2, nz > .35 ? .55 : Math.max(0, ny) * .6); }, 12, 9);   // 耳朵
      });
      ball(.46, .95, .5, 0, 6.05, 2.35, (o, nx, ny, nz) => { o.copy(face1).lerp(face2, .5 + .3 * nz); }, 12, 10);                                                          // 鼻梁
      ball(.72, .4, .46, 0, 5.32, 3.14, '#6b281b', 16, 9); ball(.34, .13, .16, -.16, 5.55, 3.42, '#a2553f', 8, 6);
    } else {   // 影子：只留五官的深浅，远远认得出是一头狮子
      const dk = '#ffffff', lt = '#8c8c8c', put = (a, c) => t.put(bag, new T3.SphereGeometry(1, 10, 7).scale(a[0], a[1], a[2]), c, a[3], a[4], a[5]);
      put([1.6, 1.4, .9, 0, 3.2, 1.8], dk); put([.8, .42, .5, 0, 5.4, 3.2], dk);
      [-1, 1].forEach(s => { put([1.05, .82, .86, s * .84, 4.62, 2.6], lt); put([.62, .3, .3, s * 1.2, 6.5, 2.0], dk); put([.8, 1.15, .5, s * 2.3, 8.7, .75], '#c4c4c4'); });
    }
    // 下巴：一块往外伸的大石头，水从上面翻过来
    ball(1.62, .6, 1.2, 0, 2.28, 1.95, (o, nx, ny) => { o.copy(face0).lerp(face2, t.sstep(.2, .9, ny) * .7).lerp(deep, t.sstep(0, -.8, ny) * .6); }, 18, 9);
    // 鬃毛：三圈，从脸边往外、往后甩，越外圈越长越暗；嘴下面留出水的位置，两边的一直垂到水边——「毛还长长的」
    const ns = S(7, 3), nr = S(7, 4), rings = flatC ? [[19, 2.6, 2.5, 1.0, .1]] : [[19, 2.35, 1.9, .82, .95], [21, 2.75, 2.75, .92, .1], [19, 2.9, 3.5, 1.05, -.95]];
    rings.forEach(([n, r0, len, w, z0], k) => {
      for (let i = 0; i < n; i++) {
        const u = (i + (k % 2) * .5) / (n - (k % 2 ? 0 : 1)), a = -Math.PI * .5 + .66 + u * (TAU - 1.32), h = t.hash2(i, 31 + k * 7), ca = Math.cos(a), sa = Math.sin(a), down = Math.max(0, -sa), l = len * (.86 + .3 * h) * (1 + down * .5);
        const x0 = ca * r0 * .95, y0 = CY + sa * r0 * 1.06, sw = (ca >= 0 ? 1 : -1) * (.28 + .2 * h), x1 = x0 + ca * l * .72, y1 = y0 + sa * l * .72 + .28 * l * (1 - down), x2 = x0 + (ca + sw * .22 * (1 + down)) * l * (1 - down * .25), y2 = Math.max(.12, y0 + sa * l * 1.02 - .2 * l * (1 - Math.abs(sa)) - down * .5);
        const c = (o, nx, ny, nz, px, py) => { const f = K.clamp(Math.hypot(px, py - CY) / 6.2, 0, 1); o.copy(man1).lerp(man0, K.clamp(.15 + k * .22 - f * .1 + (h - .5) * .5, 0, 1)); o.lerp(man2, t.sstep(.1, .95, ny) * .75 + t.sstep(.55, 1, f) * .22); if (nz < -.2) o.lerp(deep, .4); };
        K.lock(bag, tone(c), [x0, y0, z0 + .15], [x1, y1, z0 + .55 - k * .1], [x2, y2, z0 - .35 + down * .7], w * (.86 + .26 * h), ns, nr);
      }
    });
    return bag;
  }

  // ---------- 岛 ----------
  function island(t, K, solved) {
    const { T3, C, tier } = t, m = t.m, d = m.def, LA = t.LAND, high = tier === 'high', low = tier === 'low', L = LG();
    const lx = d.lion.x, lz = d.lion.z, pool = LA.waterLevel(d.lion.from[0], d.lion.from[1]);
    const cream = C('#fff6e6'), cream2 = C('#ead2ac'), rust = C('#d8935c'), white = C('#ffffff');
    // 泉华：水留下来的白石头。顶上雪白，侧面一道道奶油色、铁锈色
    const trav = (o, nx, ny, nz, px, py, pz) => { const v = t.vnoise(px * 2.3 + pz * 1.7, py * 9); o.copy(cream2).lerp(rust, .55 * t.sstep(.55, .8, v)); o.lerp(cream, .35 + .5 * v); o.lerp(white, t.sstep(.35, .8, ny)); };

    // 1) 狮头石
    const rock = K.mesh(lionRock(t, K, high ? 1 : tier === 'mid' ? .62 : .34), t.rockMat, { cast: true, at: [lx, pool - .55, lz - 2.05] });
    rock.scale.setScalar(1.04);

    // 2) 嘴里的热水：顺着下巴翻下来，落进水潭
    const W0 = solved ? .42 : 1.18, nX = high ? 12 : low ? 4 : 7, pos = [], aF = [], aV = [], aFo = [], idx = [], top = pool - .55 + 2.86 * 1.04, zz = lz - 2.05;
    const pts = [[zz + 1.5, top + .1, 0, 0, 1], [zz + 2.5, top + .06, .2, .1, 1], [zz + 3.1, top - .1, .6, .1, 1]]; for (let k = 1; k <= 7; k++) { const s = k / 7; pts.push([zz + 3.1 + .55 * Math.sqrt(s), top - .1 - (top - .1 - pool - .03) * Math.pow(s, 1.55), 1, s > .7 ? (s - .7) * 3 : 0, 1 + s * .16]); }
    pts.push([zz + 4.2, pool + .035, 0, 1, 1.5], [zz + 5.2, pool + .03, 0, .6, 1.95], [zz + 6.4, pool + .025, 0, -1, 2.3]);
    let v = 0; pts.forEach((p, i) => { if (i) v += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); for (let k = 0; k <= nX; k++) { const u = k / nX * 2 - 1; pos.push(lx + u * W0 * p[4], p[1] + (p[2] > .5 ? .06 * Math.cos(u * 4) : 0), p[0] + (p[2] > .5 ? .2 * (1 - u * u) : 0)); aF.push(p[2]); aV.push(v); aFo.push(p[2] < .5 && i > 3 && Math.abs(u) > .9 ? -1 : p[3]); } });
    for (let r = 0; r < pts.length - 1; r++) for (let k = 0; k < nX; k++) { const a = r * (nX + 1) + k, c = a + nX + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const fg = new T3.BufferGeometry(); fg.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); fg.setAttribute('aF', new T3.Float32BufferAttribute(aF, 1)); fg.setAttribute('aV', new T3.Float32BufferAttribute(aV, 1)); fg.setAttribute('aFo', new T3.Float32BufferAttribute(aFo, 1)); fg.setIndex(idx); t.own.push(fg);
    const fall = new T3.Mesh(fg, t.fallsMat); fall.frustumCulled = false; fall.renderOrder = 4; t.world.add(fall);

    // 3) 一级一级的白石头水台：一圈边、里面一汪青绿的水
    const stone = t.Bag(), wPos = [], wSh = [], wIdx = [], ns = K.seg(26, 9);
    const basin = (x, y, z, r, h, half) => {   // half：靠着石壁的，只有朝南的半边
      // 往外鼓的碗，外面一道道往下淌的石头帘子
      const g = K.lat([[r * .46, -h], [r * .62, -h * .74], [r * .84, -h * .42], [r * .97, -h * .16], [r * 1.07, .015], [r * 1.02, .085], [r * .87, .05], [r * .82, -.03]], ns), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const px = P.getX(i), pz = P.getZ(i), a = Math.atan2(pz, px), w = 1 + .1 * Math.sin(a * 3 + x) + .06 * Math.sin(a * 7 + z * 2) + (P.getY(i) < -.05 ? .09 * Math.sin(a * 13 + x * 3) : 0); P.setX(i, px * w); P.setZ(i, pz * w * (half && pz < 0 ? .3 : 1)); }
      g.computeVertexNormals(); t.put(stone, g, trav, x, y, z);
      const b = wPos.length / 3; wPos.push(x, y, z); wSh.push(.9); for (let i = 0; i <= ns; i++) { const a = i / ns * TAU, w = (1 + .1 * Math.sin(a * 3 + x) + .06 * Math.sin(a * 7 + z * 2)) * r * .9, pz = Math.sin(a) * w; wPos.push(x + Math.cos(a) * w, y, z + (half && pz < 0 ? pz * .3 : pz)); wSh.push(.06); if (i) wIdx.push(b, b + i + 1, b + i); }
    };
    const eyes = [];
    d.springs.forEach(([x, y]) => { const X = x + .5, Z = y + .5, G = LA.at(X, Z); basin(X, G + .16, Z, .74, .34); basin(X - .16, G + .4, Z - .1, .48, .36); if (!low) basin(X + .1, G + .62, Z - .2, .27, .34); eyes.push({ x: X, y: G + .6, z: Z - .1, r: .25, h: 2.6, s: .62, a: .34, v: .13 }); });
    // 狮头两边，顺着石壁一层层下来的：左边三排、右边两排
    const cas = [[-4.35, 3.55, -.55, .74], [-3.6, 2.55, .05, .9], [-5.0, 2.2, -.05, .86], [-4.2, 1.35, .62, 1.0], [-5.35, .95, .5, .86], [4.55, 3.3, -.6, .78], [5.3, 2.3, -.15, .84], [4.25, 1.95, .1, .82], [5.0, 1.05, .55, .98], [3.95, .55, .75, .72]];
    if (!low) cas.forEach(([x, y, z, r]) => basin(lx + x, pool + y, lz + z - .35, r, Math.min(1.5, y + .5), true)); else cas.filter((_, i) => i % 2).forEach(([x, y, z, r]) => basin(lx + x, pool + y, lz + z - .35, r, Math.min(1.5, y + .5), true));
    if (high) cas.forEach(([x, y, z, r], i) => { if (i % 2 === 0) eyes.push({ x: lx + x, y: pool + y + .1, z: lz + z - .2, r: r * .5, h: 1.6, s: .5, a: .2, v: .12 }); });

    // 4) 水潭、热水沟的边：一圈高高低低的白石头
    const R = (a, b) => t.hash2(a * 7.3 + 1, b * 5.1 + 3);
    for (let y = 1; y < m.H - 1; y++) for (let x = 1; x < m.W - 1; x++) {
      if (!L.inland(m, x, y)) continue;
      const lv = LA.waterLevel(x, y);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b], e) => {
        const c = (m.grid[y + b] || [])[x + a]; if (!c || '~wR'.includes(c)) return;
        const n = low ? 1 : high ? 3 : 2;
        for (let k = 0; k < n; k++) {
          const j = (k + .5) / n - .5 + (R(x * 4 + e, y * 9 + k) - .5) * .2, o = .5 + (R(x + e * 3, y * 5 + k) - .5) * .22, X = x + .5 + a * o + (a ? 0 : j), Z = y + .5 + b * o + (b ? 0 : j), s = (low ? .42 : .27) * (.8 + .55 * R(x * 3 + k, y + e)), hh = .13 + .13 * R(x + k, y * 3 + e);
          const g = new T3.SphereGeometry(1, K.seg(10, 6), K.seg(6, 4)); g.scale(s * (a ? .85 : 1.25), hh, s * (a ? 1.25 : .85)); t.put(stone, g, trav, X, Math.max(lv + .04, Math.min(LA.at(X, Z), lv + .5)) - .01, Z);
        }
        if (high && R(x * 11 + e, y * 13) > .9) eyes.push({ x: x + .5, y: lv, z: y + .5, r: .5, h: 1.3, s: .6, a: .14, v: .09 });
      });
      if (!low && R(x * 17, y * 19) > (high ? .72 : .84)) eyes.push({ x: x + .5, y: lv, z: y + .5, r: .6, h: 1.9, s: .9, a: .15, v: .07, w: .9 });
    }
    // 5) 石鼓站的圆台：白石头砌的一圈，中间嵌着三种颜色的石子
    const dc = Object.values(d.drums).reduce((a, q) => [a[0] + q[0] / 3 + 1 / 6, a[1] + q[1] / 3 + 1 / 6], [0, 0]), dy = LA.at(dc[0], dc[1] + .4);
    { const cx = dc[0], cz = dc[1] + .15, rg = (r0, r1, n, col, gap, h) => { for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1 - gap) / n * TAU, sh = new T3.Shape(); sh.absarc(0, 0, r1, a0, a1, false); sh.absarc(0, 0, r0, a1, a0, true); const g = new T3.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: low ? 2 : 4 }).rotateX(-Math.PI / 2); t.put(stone, g, typeof col === 'function' ? col(i) : col, cx, LA.at(cx, cz) + .005, cz); } };
      rg(1.72, 2.05, low ? 12 : 22, i => (i % 2 ? trav : '#e9cda4'), .07, .05); rg(1.2, 1.62, low ? 9 : 15, i => ['#d9705a', '#f0c25a', '#6c9fd2'][i % 3], .09, .035); rg(.2, 1.1, low ? 6 : 9, '#f6e4c6', .05, .03); }
    // 6) 小船那边、路边：一对白石头的矮柱，顶上一汪热水（夜里的灯似的，领着人往里走）
    [[8, 15.6], [8, 19.6], [17, 15.7], [17.2, 19.9], [26.4, 15.9], [27.2, 19.7]].forEach(([x, z], i) => { if (!'.=SF'.includes(m.grid[z | 0][x | 0])) return; const y = LA.at(x, z); t.put(stone, K.lat([[.3, -.1], [.27, .2], [.2, .5], [.23, .78], [.34, .86]], K.seg(12, 6)), trav, x, y, z); basin(x, y + .95, z, .33, .12); if (!low || i % 2) eyes.push({ x, y: y + .95, z, r: .1, h: 1.5, s: .42, a: .3, v: .14 }); });
    K.mesh(stone, t.solidMat, { cast: true });
    const wg = new T3.BufferGeometry(); wg.setAttribute('position', new T3.Float32BufferAttribute(wPos, 3)); wg.setAttribute('aShore', new T3.Float32BufferAttribute(wSh, 1)); wg.setAttribute('aDeep', new T3.Float32BufferAttribute(wSh.map(() => 0), 1)); wg.setIndex(wIdx); t.own.push(wg);
    const wm = new T3.Mesh(wg, t.waterMat); wm.frustumCulled = false; wm.renderOrder = 3; t.world.add(wm);

    // 7) 石鼓
    const drums = {};
    Object.keys(d.drums).forEach(c => {
      const [gx, gy] = d.drums[c], b = t.Bag(), [hi, lo] = COL[c], n = K.seg(24, 10), X = gx + .5, Z = gy + .5;
      t.put(b, K.lat([[.36, 0], [.46, .02], [.47, .1], [.42, .14]], n), trav, 0, 0, 0);
      t.put(b, K.lat([[.4, .12], [.5, .34], [.53, .55], [.49, .76], [.42, .92]], n), t.byY(lo, hi, .1, .9), 0, 0, 0);
      [.2, .84].forEach(y => t.put(b, new T3.TorusGeometry(y < .5 ? .455 : .475, .035, K.seg(6, 4), n).rotateX(Math.PI / 2), '#fff1d2', 0, y, 0));
      t.put(b, K.lat([[.42, .9], [.5, .92], [.5, 1.0], [.44, 1.02]], n), '#8a5a3a', 0, 0, 0); t.put(b, new T3.CylinderGeometry(.44, .44, .05, n).translate(0, 1.0, 0), t.byY('#f0dab4', '#fff8e8', .98, 1.02), 0, 0, 0);
      const sign = new T3.Shape(), r = .15; if (c === 'red') sign.absarc(0, 0, r, 0, TAU); else if (c === 'blue') { sign.moveTo(-r * .9, -r * .9); sign.lineTo(r * .9, -r * .9); sign.lineTo(r * .9, r * .9); sign.lineTo(-r * .9, r * .9); } else { sign.moveTo(0, r * 1.15); sign.lineTo(-r * 1.15, -r * .85); sign.lineTo(r * 1.15, -r * .85); }
      for (let k = 0; k < 4; k++) t.put(b, new T3.ExtrudeGeometry(sign, { depth: .06, bevelEnabled: false, curveSegments: low ? 5 : 10 }).translate(0, 0, .485).rotateY(k * Math.PI / 2), '#fff8e8', 0, .55, 0);
      t.put(b, new T3.ExtrudeGeometry(sign, { depth: .02, bevelEnabled: false, curveSegments: low ? 5 : 10 }).rotateX(-Math.PI / 2).scale(1.35, 1, 1.35), hi, 0, 1.025, 0);
      const e = K.mesh(b, t.propMat, { cast: true, at: [X, LA.at(X, Z), Z] }), rm = new T3.MeshBasicMaterial({ color: hi, transparent: true, opacity: 0, depthWrite: false }), rg = new T3.TorusGeometry(.58, .06, 4, K.seg(30, 14)).rotateX(-Math.PI / 2).scale(1, .15, 1); t.own.push(rm, rg);
      const ring = new T3.Mesh(rg, rm); ring.position.set(X, LA.at(X, Z) + 1.06, Z); ring.visible = false; ring.renderOrder = 5; t.world.add(ring); drums[c] = { e, ring, y: e.position.y };
    });

    // 8) 大泡泡（第三回）：半透明的一个球，里面一面小鼓的颜色
    const bm = new T3.ShaderMaterial({ uniforms: { uCol: { value: C('#ffffff') }, uK: { value: 0 }, uTime: t.U.uTime }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vN; varying vec3 vE; varying vec3 vP; uniform highp float uTime; void main(){ vP = position; vec3 p = position * (1.0 + 0.035 * sin(uTime * 2.4 + position.y * 5.0) ); vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vE = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vE; varying vec3 vP; uniform vec3 uCol; uniform float uK; void main(){ float f = 1.0 - abs(dot(normalize(vN), vE)); float core = smoothstep(0.42, 0.12, f) * uK; vec3 sky = mix(vec3(0.72, 0.93, 1.0), vec3(1.0, 0.86, 0.96), 0.5 + 0.5 * sin(vP.y * 5.0 + vP.x * 3.0)); vec3 c = mix(sky, uCol, core); c = mix(c, vec3(1.0), smoothstep(0.86, 0.95, dot(normalize(vN), normalize(vec3(-0.5, 0.7, 0.6))))); gl_FragColor = vec4(c, max(0.16 + 0.7 * f * f, core * 0.85));\n#include <colorspace_fragment>\n}' });
    const bg = new T3.SphereGeometry(.85, K.seg(32, 14), K.seg(22, 10)); t.own.push(bg, bm); const bub = new T3.Mesh(bg, bm); bub.visible = false; bub.renderOrder = 7; t.world.add(bub);

    // 9) 白汽：头顶一柱、瀑布脚下一大团、每眼泉一缕
    const plume = [{ x: lx, y: pool + 9.6, z: lz - 2.6, r: .8, h: 9, s: 2.6, a: .62, v: .055, w: 2.6 }, { x: lx + .3, y: pool + 9.4, z: lz - 2.6, r: 1.1, h: 6, s: 1.9, a: .5, v: .075, w: 1.4 }];
    K.steam(plume, low ? 6 : high ? 14 : 9);
    if (!low) K.steam([{ x: lx, y: pool, z: lz + 2.1, r: solved ? .8 : 1.9, h: 2.2, s: 1.1, a: solved ? .1 : .12, v: .12, w: .6 }, ...eyes], high ? 6 : 4); else K.steam(eyes.slice(0, 9), 3);

    const F = L.fx, rise = { at: 0 };
    return (now) => {
      Object.keys(drums).forEach(c => { const D = drums[c], h = F.hit && F.hit.colour === c ? (now - F.hit.at) / 1000 : 9, k = h < .5 ? Math.exp(-h * 8) * Math.cos(h * 34) : 0; D.e.scale.set(1 + k * .07, 1 - k * .12, 1 + k * .07); D.e.rotation.z = F.hit && !F.hit.ok && h < .5 ? Math.sin(h * 40) * .06 * (1 - h * 2) : 0; D.ring.visible = h < .7; if (D.ring.visible) { const e = h / .7; D.ring.scale.setScalar(1 + e * 1.6); D.ring.material.opacity = (1 - e) * .8; } });
      const b = F.bubble; if (b && !bub.visible) rise.at = now; bub.visible = !!b;
      if (b) { const e = Math.min(1, (now - rise.at) / 900), s = 1 - Math.pow(1 - e, 3); bub.position.set(dc[0], dy + 1 + 1.25 * s + Math.sin(now / 700) * .09, dc[1] - .1); bub.scale.setScalar(.25 + .75 * s); bm.uniforms.uK.value += ((b.colour ? 1 : 0) - bm.uniforms.uK.value) * .12; if (b.colour) bm.uniforms.uCol.value.set(COL[b.colour][0]); }
    };
  }

  // ---------- 海上那个影子：远远一头狮子趴着的样子，罩在雾里 ----------
  function shadow(t, K) {
    const { T3, C, tier } = t, m = t.m, x = m.W + (tier === 'high' ? 84 : tier === 'mid' ? 64 : 48), z = 7.5, k = tier === 'high' ? 1.75 : tier === 'mid' ? 1.4 : 1.1, y = t.LAND.SEA - .4;
    const bag = lionRock(t, K, .3, '#cfcfcf'); t.put(bag, new T3.SphereGeometry(1, 16, 8).scale(10, 2.4, 4), '#a0a0a0', 5, .6, -3.6); t.put(bag, new T3.SphereGeometry(1, 14, 8).scale(6.5, 4.4, 3.4), '#b4b4b4', 6, 1.6, -4);
    const mat = new T3.ShaderMaterial({ uniforms: { uA: { value: C('#5d7196') }, uB: { value: C('#ffe9d2') }, uY: { value: y } }, transparent: true, depthWrite: true, vertexShader: 'attribute vec3 color; varying float vY; varying float vK; void main(){ vK = color.r; vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying float vY; varying float vK; uniform vec3 uA; uniform vec3 uB; uniform float uY; void main(){ float h = clamp((vY - uY) / 17.0, 0.0, 1.0); gl_FragColor = vec4(mix(uB, uA, clamp(0.12 + 0.35 * h + vK * 0.5 * smoothstep(0.1, 0.3, h), 0.0, 1.0)), 0.3 + 0.6 * smoothstep(0.02, 0.5, h));\n#include <colorspace_fragment>\n}' });
    t.own.push(mat); const o = K.mesh(bag, mat, { at: [x, y, z] }); o.rotation.y = -Math.PI / 2; o.scale.setScalar(k); o.castShadow = o.receiveShadow = false; o.frustumCulled = false; o.renderOrder = 1;
    K.steam([{ x: x + 3, y: y + 10.5 * k, z, r: 1.6, h: 15, s: 5.2, a: .6, v: .035, w: 3 }, { x: x - 4, y: y + 3, z: z - 8, r: 5, h: 2, s: 4.2, a: .34, v: .03, w: 2 }, { x: x - 4, y: y + 3, z: z + 8, r: 6, h: 2, s: 4.2, a: .34, v: .03, w: 2 }, { x: x - 5, y: y + 2.6, z, r: 4, h: 1.6, s: 3.4, a: .26, v: .03, w: 1 }], tier === 'low' ? 5 : 9);
    return null;
  }

  // ---------- 传闻：头顶的画泡泡、地图碎片 ----------
  function rumour(t, K) {
    const { T3 } = t, doc = root.document; let bub = null, piece = null;
    const makeBub = () => {
      const c = doc.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), o = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      g.fillStyle = '#6d4a36'; [[128, 100, 95], [128, 214, 17], [146, 242, 10]].forEach(q => o(...q)); g.fillStyle = '#ffffff'; [[128, 100, 88], [128, 214, 11], [146, 242, 5]].forEach(q => o(...q));
      g.fillStyle = '#cfeaf2'; [[104, 34, 13], [124, 26, 16], [146, 34, 12]].forEach(q => o(...q)); LG().head(g, 128, 106, 142, 0, true);
      const tex = new T3.CanvasTexture(c); tex.colorSpace = T3.SRGBColorSpace; const mat = new T3.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), geo = new T3.PlaneGeometry(1.35, 1.35); t.own.push(tex, mat, geo);
      const s = new T3.Mesh(geo, mat); s.renderOrder = 8; s.onBeforeRender = (r, sc, cam) => { s.quaternion.copy(cam.quaternion); s.updateMatrixWorld(); }; t.world.add(s); return s;   // 一直朝着镜头
    };
    const makePiece = () => {
      const b = t.Bag(), g = new T3.PlaneGeometry(.62, .5, 6, 5).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, .05 + .06 * Math.sin(P.getX(i) * 7) + (t.hash2(i, 5) - .5) * .02);
      g.computeVertexNormals(); t.put(b, g, (o, nx, ny, nz, px, py, pz) => { const r = Math.hypot(px - .02, pz); o.set(r < .12 ? '#b9583c' : r < .17 ? '#8fd8d4' : '#eed49c'); }, 0, 0, 0);
      const e = K.mesh(b, t.solidMat, { cast: true }); e.rotation.y = .4; return e;
    };
    return (now, V) => {
      const L = V.leg || [], a = L.find(q => q.kind === 'bubble'), p = L.find(q => q.kind === 'mappiece');
      if (a && !bub) bub = makeBub(); if (bub) { bub.visible = !!a; if (a) bub.position.set(a.x + .5, t.LAND.at(a.x + .5, a.y + .5) + 2.95 + Math.sin(now / 420) * .06, a.y + .5); }
      if (p && !piece) piece = makePiece(); if (piece) { piece.visible = !!p; if (p) piece.position.set(p.x + .5, t.LAND.at(p.x + .5, p.y + .5) + .04 + Math.sin(now / 500) * .03, p.y + .5); }
    };
  }

  root.EchoLegend3D = { build, lionRock };
})(typeof window !== 'undefined' ? window : globalThis);
