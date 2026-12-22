// 大地图：远近换着画（openworld.html 用；平常的游戏里不加载）。远处的岛是提前烘焙好的（openworld-far-data.js，做法见 tools/openworld/bake-*.mjs），这里只管摆出来、按远近换、不让一帧里活太多。
//   每座岛三种样子：0 飞近了——地面照原来的画法（遮罩图 + 噪声），房子带门窗，树一棵棵的；1 远——整座岛一个网格（地面颜色和影子在一张小图里，树是二十来个三角形的小树冠）；2 天边——再省一档。
//   你好岛、彩色文具岛（近处两座）多一种「脚下」的样子：草、人、道具、真房子，离开几十格或者飞高了就换成 0。
//   海是一整片（一次绘制），离岸多远从一张图里读。影子图只管脚边那一块，别处的影子早就揉在地面上了；飞高了影子图整个不画。
// world3d-open.js 里「开放大地图样机」那一段把画画的工具交过来（install 的 G），这里把 openworld.js 用的那几个（build、sea、treeFill、grass、person、render）换成省的。
(() => {
  'use strict';
  if (/[?&]far=0\b/.test(location.search)) return;   // 网址带 far=0：不用这一套，和改之前比
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), QP = 1 / 128, pnow = () => performance.now();
  // 飞起来以后（离地十来格）东西都小了、又什么都看得见，每一样都换得早一点：air = 飞的时候各自用多少（从 1.2 格高到 7 格高慢慢过渡：起飞那两三秒最重，不能等飞高了再换），grass 草铺多远的倍数、thin 矮草留几成
  // bud：一帧最多画多少三角形、多少次（前两个在地上，后两个飞起来）。真超了就自己把草、花、树、小人的远近一点点收近（最多收到 .55），松了再慢慢放回来——见 after
  // 三档各自多远换（格）：f0 / f1 = 样子 0 / 1 用到多远；near = 脚下那种样子用到多远；t = 树的四档（细、省、远、树冠）；prop = 小道具 / 大道具画到多远；house = 真房子多近；thin = 样子 1、2 里树多密（几格里只留一棵，0 = 全留）
  const TIERS = {
    high: { bud: [680e3, 128, 345e3, 98], f0: 62, f1: 225, air: { near: 26, f0: 56, f1: 130, alt: 21, t: [0, 14, 36], prop: [12, 34], house: 29, man: 24, grass: .5, thin: .2 }, near: 46, alt: 21, t: [8, 23, 56], prop: [20, 80], house: 28, thin: [0, 2.2], man: 32, line: 11, grass: { fine: 1.2, mid: 6, r0: 6.5, r1: 19, run: .8 }, flower: [16, 9], sh: 24 },
    mid: { bud: [340e3, 98, 158e3, 78], f0: 50, f1: 165, air: { near: 22, f0: 40, f1: 90, alt: 10, t: [0, 10, 25], prop: [9, 28], house: 22, man: 24, grass: .55, thin: .25 }, near: 42, alt: 19, t: [6, 20, 44], prop: [17, 70], house: 27, thin: [1.7, 2.8], man: 28, line: 10, grass: { fine: 0, mid: 4, r0: 6, r1: 16.5, run: .8 }, flower: [12, 5], sh: 22 },
    low: { bud: [340e3, 98, 79e3, 58], f0: 44, f1: 120, air: { near: 16, f0: 24, f1: 50, alt: 3.4, t: [0, 0, 0], prop: [8, 20], house: 15, man: 18, grass: .5, thin: .2 }, near: 38, alt: 17, t: [0, 14, 32], prop: [13, 55], house: 20, lite: true, thin: [2.9, 8], man: 22, line: 0, grass: { fine: 0, mid: 0, r0: 6, r1: 17, run: .85 }, flower: [11, 0], sh: 0 },
  };
  function install(K, G) {
    const { T3, U, renderer, camera, sun } = K, D = window.OWFAR_DATA, T = TIERS[G.tier] || TIERS.high, isl = [], byId = {}, run = it => { for (;;) { const r = it.next(); if (r.done) return r.value; } };
    const wait = [], stat = { fill: 0, grass: 0, worst: 0 };

    // ---------- 解开数据：每次只解一小段 ----------
    function* bytes(s) {
      if (Uint8Array.fromBase64) { const o = Uint8Array.fromBase64(s); yield; return o; }
      const n = s.length / 4 * 3 - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0), o = new Uint8Array(n), CH = 131072; let q = 0;
      for (let i = 0; i < s.length; i += CH) { const b = atob(s.substr(i, CH)); for (let j = 0; j < b.length; j++) o[q++] = b.charCodeAt(j); yield; }
      return o;
    }
    const VIEW = { u8: Uint8Array, i8: Int8Array, u16: Uint16Array, i16: Int16Array, u32: Uint32Array };
    const arr = (I, k) => { const h = I.h.head[k]; return h ? new VIEW[h[2]](I.buf, h[0], h[1]) : null; };
    // 图片：后台解码，解好了才换上（先用一个白点顶着）；开场时等它们都到齐（K.ready）
    function pic(b64, mime, set, opt) {
      const im = new Image(), t = new T3.Texture(im); Object.assign(t, { flipY: false, generateMipmaps: false, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter }, opt || {}); im.src = 'data:image/' + mime + ';base64,' + b64;
      wait.push((im.decode ? im.decode() : new Promise((ok, no) => { im.onload = ok; im.onerror = no; })).then(() => { t.needsUpdate = true; set(t); return t; })); return t;
    }
    const MIP = { generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter, anisotropy: 4 };
    // ---------- 材质 ----------
    const M = {
      solid: G.toon({ side: T3.DoubleSide }, { key: 'farS', occ: true, flag: 0, rim: .5, sq: true }), rock: G.toon({ gradientMap: G.softTex, side: T3.DoubleSide }, { key: 'farR', occ: true, flag: 0, rock: true, rim: .35, sq: true }),
      tree: G.toon({ gradientMap: G.softTex, side: T3.DoubleSide }, { key: 'farT', flag: 0, leaf: true, rim: .55, sq: true }), treeT: G.toon({ side: T3.DoubleSide }, { key: 'farTT', flag: 0, rim: .5, tintW: true, sq: true }),
      // 落到「只有样子」的岛上，身边那几棵：挡在镜头和主角中间的整棵淡掉（远处的不用，省一点）
      treeN: G.toon({ gradientMap: G.softTex, side: T3.DoubleSide }, { key: 'farTn', occ: true, near: true, cor: [1.1, 1.9, 1.6, 2.6, .9, .3], flag: 0, leaf: true, rim: .55, sq: true }), treeTN: G.toon({ side: T3.DoubleSide }, { key: 'farTTn', occ: true, near: true, cor: [1.1, 1.9, 1.6, 2.6, .9, .3], flag: 0, rim: .5, tintW: true, sq: true }),
      props: G.toon({ side: T3.DoubleSide, shadowSide: T3.DoubleSide }, { key: 'propsM', occ: true, near: true, cor: [1.3, 2.0, 2.0, 2.9, 1.1, .5], flag: 0, rim: .5, mip: true, sq: true }),
    };
    // 送进显卡以后脚本这边的那一份就放掉（几十 MB；手机上脚本和显卡用的是同一块内存，留着就是白占一份）。包围球、碰撞用的高低都是在送上去之前算好的
    const at = (a, n, norm) => { const q = new T3.BufferAttribute(a, n, !!norm); q.bytes = a.byteLength; return q.onUpload(function () { this.array = null; }); };
    const place = (I, o, part) => { o.position.set(I.cx, 0, I.cz); o.scale.setScalar(QP); o.matrixAutoUpdate = false; o.updateMatrix(); o.castShadow = false; o.receiveShadow = false; if (part) o.userData.part = part; return o; };
    // 位置都是 1/128 格一档的整数：包围球自己算（省得 three 去扫一遍）
    const ball = (g, P, st, from, n) => { let a = 1e9, b = 1e9, c = 1e9, d = -1e9, e = -1e9, f = -1e9; for (let i = from * st, z = (from + n) * st; i < z; i += st) { const x = P[i], y = P[i + 1], q = P[i + 2]; if (x < a) a = x; if (x > d) d = x; if (y < b) b = y; if (y > e) e = y; if (q < c) c = q; if (q > f) f = q; } g.boundingSphere = K.sphere((a + d) / 2, (b + e) / 2, (c + f) / 2, Math.hypot(d - a, e - b, f - c) / 2 + 1); return g; };
    const N3 = (P, i, o, k) => { const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2], bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = 127 / (Math.hypot(x, y, z) || 1), X = x * l, Y = y * l, Z = z * l; for (let q = 0; q < 12; q += 4) { o[k + q] = X; o[k + q + 1] = Y; o[k + q + 2] = Z; } };
    // 一堆散三角形（每个面一种颜色）→ 网格
    function* soup(P, C) {
      const n = P.length / 9, p = new Int16Array(n * 12), nn = new Int8Array(n * 12), c = new Uint8Array(n * 12);
      for (let t = 0; t < n; t++) { if (!(t & 2047) && t) yield; for (let v = 0; v < 3; v++) { const a = t * 12 + v * 4, b = t * 9 + v * 3; p[a] = P[b]; p[a + 1] = P[b + 1]; p[a + 2] = P[b + 2]; c[a] = C[t * 3]; c[a + 1] = C[t * 3 + 1]; c[a + 2] = C[t * 3 + 2]; c[a + 3] = 255; } N3(P, t * 9, nn, t * 12); }
      const g = new T3.BufferGeometry(); g.setAttribute('position', at(p, 4)); g.setAttribute('normal', at(nn, 4, 1)); g.setAttribute('color', at(c, 4, 1)); yield; return ball(g, p, 4, 0, n * 3);
    }
    // 地形：name = n（脚下）、t0
    function terra(I, name) {
      const P = arr(I, name + 'p'), C = arr(I, name + 'c'), n = P.length / 3, p = new Int16Array(n * 4), c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { p[i * 4] = P[i * 3]; p[i * 4 + 1] = P[i * 3 + 1]; p[i * 4 + 2] = P[i * 3 + 2]; c[i * 4] = C[i * 2]; c[i * 4 + 1] = C[i * 2 + 1]; c[i * 4 + 3] = 255; }
      const g = new T3.BufferGeometry(); g.setAttribute('position', at(p, 4)); g.setAttribute('normal', at(arr(I, name + 'n'), 4, 1)); g.setAttribute('color', at(c, 4, 1)); g.setIndex(at(arr(I, name + 'i'), 1)); return ball(g, p, 4, 0, n);
    }
    // ---------- 树的名单（远处的岛：从数据里来） ----------
    const TREE = I => I.tl || (I.tl = (() => { const P = arr(I, 'tp'), B = arr(I, 'tb'), n = P.length / 3, h = I.h, o = []; const pink = h.theme === 'school' ? [8.5, .85, 4.6] : null;
      for (let i = 0; i < n; i++) { const kd = B[i * 6 + 5], ki = h.kk[kd]; if (ki < 0) continue; const c = [B[i * 6 + 2] / 255 * 1.6, B[i * 6 + 3] / 255 * 1.6, B[i * 6 + 4] / 255 * 1.6]; if (pink && h.kinds[kd] === 'main0b') { c[0] *= pink[0]; c[1] *= pink[1]; c[2] *= pink[2]; }   // 校园岛一半的树开着粉色的花，远处也看得出来
        o.push({ x: P[i * 3] * QP + I.cx, y: P[i * 3 + 1] * QP, z: P[i * 3 + 2] * QP + I.cz, s: B[i * 6] / 64, ry: B[i * 6 + 1] / 256 * 6.2831853, c, k: ki, m: h.kits[ki] === 'mound' ? 1 : 0 }); } return o; })());
    const kitA = (I, k, lv) => { const P = arr(I, 'k' + k + lv + 'p'); return P && { p: P, n: arr(I, 'k' + k + lv + 'n'), c: arr(I, 'k' + k + lv + 'c'), tint: I.h.tints[k] }; };
    // 样子 1、2：地面 + 静物 + 树冠拼成一个网格，一次画完
    function* whole(I, tn, sn, lv, thin) {
      const tp = arr(I, tn + 'p'), tN = arr(I, tn + 'n'), ti = arr(I, tn + 'i'), sp = arr(I, sn + 'p'), sc = arr(I, sn + 'c'), kits = I.h.kits.map((_, k) => kitA(I, k, lv)); let list = TREE(I);
      if (thin) { const seen = new Set(), big = 1 + .12 * thin; list = list.filter(t => { const k = Math.floor(t.x / thin) + ',' + Math.floor(t.z / thin) + (t.m ? 'm' : ''); if (seen.has(k)) return false; seen.add(k); return true; }).map(t => Object.assign({}, t, { s: t.s * big })); }
      let n = ti.length + sp.length / 3; list.forEach(t => { n += kits[t.k].p.length / 3; }); const p = new Int16Array(n * 4), nn = new Int8Array(n * 4), c = new Uint8Array(n * 4); let q = 0;
      for (let i = 0; i < ti.length; i++, q += 4) { const v = ti[i]; p[q] = tp[v * 3]; p[q + 1] = tp[v * 3 + 1]; p[q + 2] = tp[v * 3 + 2]; nn[q] = tN[v * 4]; nn[q + 1] = tN[v * 4 + 1]; nn[q + 2] = tN[v * 4 + 2]; c[q + 3] = 255; } yield;
      for (let t = 0; t < sp.length / 9; t++) { if (!(t & 2047) && t) yield; for (let v = 0; v < 3; v++) { const a = q + v * 4, b = t * 9 + v * 3; p[a] = sp[b]; p[a + 1] = sp[b + 1]; p[a + 2] = sp[b + 2]; c[a] = sc[t * 3]; c[a + 1] = sc[t * 3 + 1]; c[a + 2] = sc[t * 3 + 2]; } N3(sp, t * 9, nn, q); q += 12; } yield;
      const fr = v => v - Math.floor(v); let k0 = 0;
      for (const t of list) {
        const K0 = kits[t.k], s = t.s / 4, co = Math.cos(t.ry), si = Math.sin(t.ry), X = (t.x - I.cx) * 128, Y = t.y * 128, Z = (t.z - I.cz) * 128, m = K0.p.length, flat = .93 + .14 * fr(t.c[0] * 7 + t.c[2] * 3);
        for (let i = 0; i < m; i += 3, q += 4) { const a = K0.p[i], b = K0.p[i + 2], na = K0.n[i], nb = K0.n[i + 2]; p[q] = X + (a * co + b * si) * s; p[q + 1] = Y + K0.p[i + 1] * s; p[q + 2] = Z + (b * co - a * si) * s; nn[q] = na * co + nb * si; nn[q + 1] = K0.n[i + 1]; nn[q + 2] = nb * co - na * si;
          const w = K0.tint && K0.c[i] + K0.c[i + 1] + K0.c[i + 2] > 763; for (let e = 0; e < 3; e++) { const f = K0.tint && !w ? flat : t.c[e], v = K0.c[i + e]; c[q + e] = Math.min(255, v * Math.sqrt(f)); } c[q + 3] = K0.tint ? 0 : 128; }
        if (!(++k0 & 127)) yield;
      }
      const g = new T3.BufferGeometry(); g.setAttribute('position', at(p, 4)); g.setAttribute('normal', at(nn, 4, 1)); g.setAttribute('aCol', at(c, 4, 1)); yield; return ball(g, p, 4, 0, n);
    }
    // ---------- 树：一档零件一个网格，每次镜头动了一点就重新装一遍（先装看得见的，再装只为了影子的） ----------
    function pool(im, cd, cap) {
      const P = { im, cd, n: 0, nv: 0, cap }; [im, cd].forEach(o => { if (!o) return; o.frustumCulled = false; o.onBeforeShadow = () => { o.count = P.n; }; o.onAfterShadow = () => { o.count = P.nv; }; o.userData.part = 'trees'; }); return P;
    }
    function kitGeo(k) { const n = k.p.length / 3, p = new Float32Array(n * 3), nn = new Int8Array(n * 4), c = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { for (let e = 0; e < 3; e++) { p[i * 3 + e] = k.p[i * 3 + e] / 512; nn[i * 4 + e] = k.n[i * 3 + e]; c[i * 4 + e] = k.c[i * 3 + e]; } c[i * 4 + 3] = 255; } const g = new T3.BufferGeometry(); g.setAttribute('position', at(p, 3)); g.setAttribute('normal', at(nn, 4, 1)); g.setAttribute('color', at(c, 4, 1)); g.computeBoundingSphere(); return g; }
    function bakedPool(I, k, lv, cap) { const kt = kitA(I, k, lv); if (!kt) return -1; const im = new T3.InstancedMesh(kitGeo(kt), kt.tint ? (lv === 'C' ? M.treeTN : M.treeT) : lv === 'C' ? M.treeN : M.tree, cap); im.setColorAt(0, new T3.Color(1, 1, 1)); im.count = 0; im.matrixAutoUpdate = false; im.castShadow = im.receiveShadow = false; I.gT.add(im); I.pools.push(pool(im, null, cap)); return I.pools.length - 1; }
    // 每 12 格一堆，先整堆地看在不在画面里
    function bucket(I, n, X, Z, Y) { const B = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(X[i] / 12) + ',' + Math.floor(Z[i] / 12); let b = B.get(k); if (!b) B.set(k, b = { x: (Math.floor(X[i] / 12) + .5) * 12, z: (Math.floor(Z[i] / 12) + .5) * 12, y: 0, i: [] }); b.i.push(i); b.y = Math.max(b.y, Y[i]); } I.bk = [...B.values()]; I.bk.forEach(b => { b.i = Uint16Array.from(b.i); }); }
    function setTrees(I, n, get) { I.tn = n; I.tX = new Float32Array(n); I.tY = new Float32Array(n); I.tZ = new Float32Array(n); I.tE = new Float32Array(n * 16); I.tC = new Float32Array(n * 3); I.tL = new Int8Array(n * 4); for (let i = 0; i < n; i++) get(i); bucket(I, n, I.tX, I.tZ, I.tY); }
    const FV = { x: 0, y: 0, z: 0, cx: 0, cz: 0, fx: 0, fz: 1, tan: 1 }, defer = [];
    function fill(I, V, sh) {
      const P = I.pools, E = I.tE, C = I.tC, L = I.tL, [t0, t1, t2] = T.t.map((v, i) => (v + (T.air.t[i] - v) * air) * (i < 2 || flying ? gk : 1)), vy = V.y * .8; for (const p of P) p.n = 0; defer.length = 0;
      const put = (i, d3) => { const q = L[i * 4 + (d3 < t0 ? 0 : d3 < t1 ? 1 : d3 < t2 ? 2 : 3)]; if (q < 0) return; const p = P[q], n = p.n++, a = p.im.instanceMatrix.array, b = p.im.instanceColor.array, e = i * 16; for (let k = 0, o = n * 16; k < 16; k++) a[o + k] = E[e + k]; const o = n * 3, f = i * 3; b[o] = C[f]; b[o + 1] = C[f + 1]; b[o + 2] = C[f + 2]; };
      for (const b of I.bk) {
        const bx = b.x - V.x, bz = b.z - V.z, al = bx * V.fx + bz * V.fz, la = Math.abs(bx * V.fz - bz * V.fx), inS = sh && Math.max(Math.abs(b.x - sh.x), Math.abs(b.z - sh.z)) < sh.e + 9, out = al < -11 || la > al * V.tan + 12 + 9 * V.tan; if (out && !inS) continue;
        for (let j = 0; j < b.i.length; j++) { const i = b.i[j], x = I.tX[i], z = I.tZ[i], cx = x - V.x, cz = z - V.z, a = cx * V.fx + cz * V.fz, d3 = Math.hypot(x - V.cx, z - V.cz, vy);
          if (a > -1.2 && Math.abs(cx * V.fz - cz * V.fx) < a * V.tan + 2.6) put(i, d3); else if (inS && Math.max(Math.abs(x - sh.x), Math.abs(z - sh.z)) < sh.e + 1.5) defer.push(i); }
      }
      for (const p of P) p.nv = p.n;
      for (const i of defer) put(i, Math.max(t0 + .1, Math.hypot(I.tX[i] - V.cx, I.tZ[i] - V.cz, vy)));   // 画面外面、只为了投影子的：用省的那种就够
      for (const p of P) { p.im.count = p.nv; p.im.visible = p.n > 0; if (p.cd) { p.cd.count = p.nv; p.cd.visible = p.n > 0; } if (!p.n) continue; const a = p.im.instanceMatrix, b = p.im.instanceColor; a.clearUpdateRanges(); a.addUpdateRange(0, p.n * 16); a.needsUpdate = true; b.clearUpdateRanges(); b.addUpdateRange(0, p.n * 3); b.needsUpdate = true; }
    }
    // ---------- 建一座岛 ----------
    function* start(map, o) {   // 数据解开、材质、三种样子
      const h = D.isles[map.id], I = { id: map.id, h, map, x: o.x, z: o.z, W: map.W, H: map.H, cx: o.x + map.W / 2, cz: o.z + map.H / 2, y: h.y, lod: -9, pools: [], near: false }; I.buf = (yield* bytes(h.bin)).buffer; h.bin = '';
      I.g = new T3.Group(); I.g.name = 'far-' + I.id; I.g.matrixAutoUpdate = false; I.g0 = new T3.Group(); I.gT = new T3.Group(); I.gH = new T3.Group(); [I.g0, I.gT, I.gH].forEach(q => { q.matrixAutoUpdate = false; I.g.add(q); });
      const shO = [o.x, o.z, 1 / map.W, 1 / map.H], tex = pic(h.alb, 'webp', t => { m1.userData.u.uAlb.value = t; }, Object.assign({ colorSpace: T3.SRGBColorSpace }, MIP));
      const m1 = I.m1 = new T3.MeshToonMaterial({ gradientMap: G.softTex, side: T3.DoubleSide }); m1.userData.u = { uAlb: { value: G.white }, uFw: { value: new T3.Vector2(QP / map.W, QP / map.H) } }; G.paint(m1, { key: 'farIsle', far: true, flag: 0 }); h.alb = '';
      I.setGround = tm => { const u = tm.userData.u; for (const k in h.terr) { const v = h.terr[k]; if (v == null || !u[k]) continue; if (Array.isArray(v)) { if (u[k].value.isColor) u[k].value.fromArray(v); } else u[k].value = v; } u.uMapO.value.set(o.x - 2, o.z - 2, 1 / (map.W + 4), 1 / (map.H + 4)); u.uShO.value.set(...shO); pic(h.mask, 'webp', t => { u.uMask.value = t; }, near(I) ? {} : MIP); pic(h.shd, 'webp', t => { u.uShd.value = t; }, Object.assign({ format: T3.RedFormat }, MIP)); h.mask = h.shd = ''; };
      isl.push(I); byId[I.id] = I; G.root.add(I.g); return I;
    }
    const near = I => !!I.h.head.np;
    function* looks(I, tm) {
      // T.lite（省电档）：飞近了也用减得更狠的那份静物
      const h = I.h, t0 = new T3.Mesh(terra(I, 't0'), tm); I.g0.add(place(I, t0, 'terrain')); t0.receiveShadow = true; yield;
      const lt = T.lite, s0 = new T3.Mesh(yield* soup(arr(I, lt ? 's1p' : 's0p'), arr(I, lt ? 's1c' : 's0c')), M.solid); I.g0.add(place(I, s0, 'statics')); yield; const rp = arr(I, 'r0p'); if (rp.length && !lt) { I.g0.add(place(I, new T3.Mesh(yield* soup(rp, arr(I, 'r0c')), M.rock), 'statics')); yield; }
      if (h.atlas) { // 门窗招牌：一张贴图；近处两座岛的房子要一栋一栋地藏，所以墙和贴画各记着哪一栋占哪一段
        const dp = arr(I, 'd0p'), du = arr(I, 'd0u'), n = dp.length / 3, p = new Int16Array(n * 4), uv = new Float32Array(n * 2), nn = new Int8Array(n * 4); for (let i = 0; i < n; i++) { p[i * 4] = dp[i * 3]; p[i * 4 + 1] = dp[i * 3 + 1]; p[i * 4 + 2] = dp[i * 3 + 2]; uv[i * 2] = du[i * 2] / 65535; uv[i * 2 + 1] = (1 - du[i * 2 + 1] / 65535) * 1024 / h.atlasH; } for (let t = 0; t < n / 3; t++) N3(dp, t * 9, nn, t * 12);
        const g = new T3.BufferGeometry(); g.setAttribute('position', at(p, 4)); g.setAttribute('normal', at(nn, 4, 1)); g.setAttribute('uv', at(uv, 2)); ball(g, p, 4, 0, n);
        const tex = pic(h.atlas, 'webp', () => {}, Object.assign({ colorSpace: T3.SRGBColorSpace }, MIP)); h.atlas = ''; const dm = G.paint(new T3.MeshToonMaterial({ gradientMap: G.rampTex, map: tex, alphaTest: .5 }), { key: 'farD', occ: true, flag: .3 }); I.deco = place(I, new T3.Mesh(g, dm), 'buildings'); I.gH.add(I.deco); yield; }
      if (arr(I, 'h0p')) { I.hmesh = place(I, new T3.Mesh(yield* soup(arr(I, 'h0p'), arr(I, 'h0c')), M.solid), 'buildings'); I.hr = arr(I, 'hr').slice(); I.gH.add(I.hmesh); yield; }
      I.L1 = place(I, new T3.Mesh(yield* whole(I, 't1', 's1', T.lite ? 'B' : 'A', T.thin[0]), I.m1), '远岛'); yield; I.L2 = place(I, new T3.Mesh(yield* whole(I, 't2', 's2', 'B', T.thin[1]), I.m1), '远岛'); I.g.add(I.L1, I.L2); yield;
    }
    const plain = c => Object.assign(c, { has: () => true, forEach: () => {}, *[Symbol.iterator]() {} });   // openworld.js 自己也有一套种草、换粗细：给它一个「都种好了、不用管」的空名单
    function* buildG(map, o) {
      const t00 = pnow(), I = yield* start(map, o);
      if (!near(I)) {
        const tm = G.mkTerrainMat(); I.setGround(tm); yield* looks(I, tm);
        const list = TREE(I), cap = new Array(I.h.kits.length).fill(0); list.forEach(t => { cap[t.k]++; }); const pc = cap.map((n, k) => (n ? bakedPool(I, k, 'C', n) : -1)), pa = cap.map((n, k) => (n ? bakedPool(I, k, 'A', n) : -1)), o3 = new T3.Object3D(); yield;
        setTrees(I, list.length, i => { const t = list[i]; I.tX[i] = t.x; I.tY[i] = t.y; I.tZ[i] = t.z; o3.position.set(t.x, t.y, t.z); o3.rotation.set(0, t.ry, 0); o3.scale.setScalar(t.s); o3.updateMatrix(); I.tE.set(o3.matrix.elements, i * 16); I.tC.set(t.c, i * 3); const c = pc[t.k] < 0 ? pa[t.k] : pc[t.k]; I.tL.set([c, c, c, pa[t.k]], i * 4); }); I.tl = null; yield;
        // 站上去、落下来要知道的：每格是不是水、码头，多高
        const cells = new Uint8Array(map.W * map.H), rl = arr(I, 'cells'), A = arr(I, 'at'), W2 = map.W * 2 + 1, H2 = map.H * 2 + 1, lev = new Map(), lv = arr(I, 'lev'); for (let i = 0, k = 0; i < rl.length; i += 2) { cells.fill(rl[i], k, k + rl[i + 1]); k += rl[i + 1]; } for (let i = 0; i < lv.length; i += 3) lev.set(lv[i + 1] * map.W + lv[i], lv[i + 2] / 256);
        const cell = (x, y) => cells[clamp(y, 0, map.H - 1) * map.W + clamp(x, 0, map.W - 1)], hh = (x, z) => { const gx = clamp(x * 2, 0, W2 - 1.001), gz = clamp(z * 2, 0, H2 - 1.001), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * W2 + i; return ((A[k] * (1 - fx) + A[k + 1] * fx) * (1 - fz) + (A[k + W2] * (1 - fx) + A[k + W2 + 1] * fx) * fz) / 256; };
        const land = { W: map.W, H: map.H, at: hh, ground: hh, isWater: (x, y) => (cell(x, y) & 1) === 1, isPier: (x, y) => cell(x, y) === 3, waterLevel: (x, y) => lev.get(clamp(y, 0, map.H - 1) * map.W + clamp(x, 0, map.W - 1)) || 0 };
        I.ck = { id: map.id, map, x: o.x, z: o.z, y: 0, far: true, isle: map.isle, ms: { total: +(pnow() - t00).toFixed(1) }, tiles: [], grass: plain(new Map()), people: [], bld: [], spin: [], trees: [], pools: {}, g: I.g, land, info: {} }; return I.ck;
      }
      // 近处两座岛：先照真的画法搭（草、人、道具、房子……），再把散的东西拼起来，远的样子也备一份
      const ck = I.ck = yield* G.buildFull(map, o); ck.tiles = []; I.y = ck.y; const g = ck.g; I.setGround(ck.terrainMat); I.gN = g; yield* looks(I, ck.terrainMat);
      // 脚下的地形：一个减过面的网格，切成几大块（共用一份顶点）
      { const geo = terra(I, 'n'), ix = geo.index.array, P = geo.attributes.position.array, nx = Math.ceil(map.W / 42), nz = Math.ceil(map.H / 42), B = Array.from({ length: nx * nz }, () => []); yield;
        for (let i = 0; i < ix.length; i += 3) { const x = (P[ix[i] * 4] + P[ix[i + 1] * 4] + P[ix[i + 2] * 4]) / 3 * QP / map.W + .5, z = (P[ix[i] * 4 + 2] + P[ix[i + 1] * 4 + 2] + P[ix[i + 2] * 4 + 2]) / 3 * QP / map.H + .5; B[clamp(Math.floor(z * nz), 0, nz - 1) * nx + clamp(Math.floor(x * nx), 0, nx - 1)].push(ix[i], ix[i + 1], ix[i + 2]); } yield;
        I.ground = new T3.Group(); I.ground.matrixAutoUpdate = false; B.forEach(id => { if (!id.length) return; const q = new T3.BufferGeometry(); for (const k in geo.attributes) q.setAttribute(k, geo.attributes[k]); q.setIndex(at(ix.BYTES_PER_ELEMENT === 2 ? Uint16Array.from(id) : Uint32Array.from(id), 1)); let a = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const v of id) for (let e = 0; e < 3; e++) { const w = P[v * 4 + e]; if (w < a[e]) a[e] = w; if (w > a[e + 3]) a[e + 3] = w; } q.boundingSphere = K.sphere((a[0] + a[3]) / 2, (a[1] + a[4]) / 2, (a[2] + a[5]) / 2, Math.hypot(a[3] - a[0], a[4] - a[1], a[5] - a[2]) / 2 + 1); const ms = place(I, new T3.Mesh(q, ck.terrainMat), 'terrain'); ms.receiveShadow = G.shadow; I.ground.add(ms); }); I.g.add(I.ground); yield; }
      yield* mergeProps(I, ck); yield* nearTrees(I, ck); I.mov = ck.g.children.filter(o => o.userData.part === 'movables' && !o.isInstancedMesh);   // 路上的礼物盒、石头：一个画一次，走远了不画
      ck.grass = plain(new Map()); I.lawn = new Map(); ck.grass.values = () => I.lawn.values(); ck.ms.total = +(pnow() - t00).toFixed(1); I.near = true; return ck;
    }
    // 道具：几十样东西各画一次 → 每 24 格一块、一块画一次；一块里先放大的（房子边上的风车、长椅），后放小的（走远了只画前面那一段）
    function* mergeProps(I, ck) {
      const R = new Map(), list = ck.g.children.filter(o => o.isInstancedMesh && o.userData.part === 'props' && o.material.userData.o && o.material.userData.o.key === 'props'), m4 = new T3.Matrix4(), v = new T3.Vector3(); I.regs = [];
      for (const im of list) for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, m4); const x = m4.elements[12], z = m4.elements[14], key = Math.floor(x / 24) + ',' + Math.floor(z / 24); let r = R.get(key); if (!r) R.set(key, r = { x0: Math.floor(x / 24) * 24, z0: Math.floor(z / 24) * 24, it: [] }); r.it.push([im, k, im.userData.hh * Math.hypot(m4.elements[4], m4.elements[5], m4.elements[6]) > .85 ? 0 : 1]); }
      yield;
      for (const r of R.values()) {
        r.it.sort((a, b) => a[2] - b[2]); let nv = 0, ni = 0, big = 0; const cnt = g => (g.index ? g.index.count : g.attributes.position.count); r.it.forEach(([im, , s]) => { nv += im.geometry.attributes.position.count; ni += cnt(im.geometry); if (!s) big = ni; });
        const p = new Float32Array(nv * 3), n = new Int8Array(nv * 4), c = new Uint8Array(nv * 4), ip = new Float32Array(nv * 3), ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0, w = 0;
        for (const [im, k] of r.it) { const g = im.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, X = g.index, e = (im.getMatrixAt(k, m4), m4.elements), sx = Math.hypot(e[0], e[1], e[2]) || 1, sy = Math.hypot(e[4], e[5], e[6]) || 1, sz = Math.hypot(e[8], e[9], e[10]) || 1, m = P.count;
          for (let i = 0; i < m; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), q = (a + i) * 3, u = (a + i) * 4; p[q] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[q + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[q + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const nx = N.getX(i) / sx, ny = N.getY(i) / sy, nz = N.getZ(i) / sz, U = e[0] / sx * nx + e[4] / sy * ny + e[8] / sz * nz, V = e[1] / sx * nx + e[5] / sy * ny + e[9] / sz * nz, Wn = e[2] / sx * nx + e[6] / sy * ny + e[10] / sz * nz, l = 127 / (Math.hypot(U, V, Wn) || 1); n[u] = U * l; n[u + 1] = V * l; n[u + 2] = Wn * l;
            c[u] = Math.sqrt(clamp(C.getX(i), 0, 1)) * 255 + .5; c[u + 1] = Math.sqrt(clamp(C.getY(i), 0, 1)) * 255 + .5; c[u + 2] = Math.sqrt(clamp(C.getZ(i), 0, 1)) * 255 + .5; c[u + 3] = 255; ip[q] = e[12]; ip[q + 1] = e[13]; ip[q + 2] = e[14]; }
          const nn = cnt(g); for (let i = 0; i < nn; i++) ix[b + i] = a + (X ? X.getX(i) : i); a += m; b += nn; if ((w += m) > 6000) { w = 0; yield; } }
        const g = new T3.BufferGeometry(); g.setAttribute('position', at(p, 3)); g.setAttribute('normal', at(n, 4, 1)); g.setAttribute('color', at(c, 4, 1)); g.setAttribute('aIp', at(ip, 3)); g.setIndex(at(ix, 1)); g.computeBoundingSphere(); const ms = new T3.Mesh(g, M.props); ms.matrixAutoUpdate = false; ms.castShadow = ms.receiveShadow = G.shadow; ms.userData.part = 'props'; ck.g.add(ms); I.regs.push({ ms, x0: r.x0 + I.x, z0: r.z0 + I.z, big, all: ni }); yield;
      }
      list.forEach(o => { ck.g.remove(o); o.dispose(); });
    }
    function* nearTrees(I, ck) {
      I.gT.position.copy(ck.g.position); I.gT.updateMatrix(); const T0 = ck.trees, names = Object.keys(ck.pools), ix = {}; names.forEach(k => { const p = ck.pools[k]; ix[k] = I.pools.length; I.gT.add(p.im); if (p.cd) I.gT.add(p.cd); I.pools.push(pool(p.im, p.cd, p.cap)); });
      const h = I.h, cap = h.kits.map(() => 0), kOf = t => { const q = h.kinds.indexOf(t.lv[0]); return q < 0 ? -1 : h.kk[q]; }; T0.forEach(t => { const k = kOf(t); if (k >= 0) cap[k]++; }); const pa = cap.map((n, k) => (n ? bakedPool(I, k, 'A', n) : -1)); yield;
      // I.gT 就摆在 ck.g 的位置上：树的矩阵是岛里的坐标，看远近用大地图的坐标
      setTrees(I, T0.length, i => { const t = T0[i], k = kOf(t), L = t.lv.map(q => (q ? ix[q] : -1)); I.tX[i] = t.x; I.tY[i] = t.y; I.tZ[i] = t.z; I.tE.set(t.e, i * 16); I.tC.set(t.c, i * 3); I.tL.set([L[0], L[1], L[2], k >= 0 ? pa[k] : -1], i * 4); }); ck.trees = []; I.tl = null;
    }
    // ---------- 海 ----------
    function sea() {
      const w = D.water, dec = (s, V) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new V(u.buffer); }, q = dec(w.quads, Int16Array), dq = dec(w.deep, Int16Array), il = dec(w.inland, Int16Array), pos = [], dp = [], ix = [], F = 11000;
      const quad = (x0, y, z0, x1, z1, d) => { const b = pos.length / 3; pos.push(x0, y, z0, x1, y, z0, x0, y, z1, x1, y, z1); dp.push(...(d || [0, 0, 0, 0])); ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); };
      for (let i = 0; i < q.length; i += 4) quad(q[i], 0, q[i + 1], q[i + 2], q[i + 3]);
      for (let i = 0; i < dq.length; i += 6) quad(dq[i], 0, dq[i + 1], dq[i] + 1, dq[i + 1] + 1, [dq[i + 2] / 255, dq[i + 3] / 255, dq[i + 4] / 255, dq[i + 5] / 255]);
      for (let i = 0; i < il.length;) { let e = i + 3; while (e < il.length && il[e] === il[e - 3] + 1 && il[e + 1] === il[i + 1] && il[e + 2] === il[i + 2]) e += 3; quad(il[i], il[i + 2] / 256, il[i + 1], il[e - 3] + 1, il[i + 1] + 1); i = e; }   // 岛里面的池塘、小河：水面不在海平面上
      const X0 = w.X0, Z0 = w.Z0, X1 = X0 + w.W, Z1 = Z0 + w.H; quad(X0 - F, 0, Z0 - F, X1 + F, Z0); quad(X0 - F, 0, Z1, X1 + F, Z1 + F); quad(X0 - F, 0, Z0, X0, Z1); quad(X1, 0, Z0, X1 + F, Z1);
      const g = new T3.BufferGeometry(); g.setAttribute('position', at(new Float32Array(pos), 3)); g.setAttribute('aDeep', at(new Float32Array(dp), 1)); g.setIndex(ix); g.computeBoundingSphere(); const s = new T3.Mesh(g, K.waterMat); s.frustumCulled = false; s.renderOrder = 2; s.matrixAutoUpdate = false; s.userData.part = '大海'; G.root.add(s);
      const u = K.waterMat.uniforms; u.uShoreO.value.set(X0, Z0, 1 / w.W, 1 / w.H); pic(w.tex, 'png', t => { u.uShore.value = t; }, { format: T3.RedFormat }); w.tex = '';
      G.bed(); return ix.length / 6;
    }
    // ---------- 每一帧：按远近换 ----------
    const LOW = .3; let gk = 1, flying = false, air = 0, frame = 0, high = false, shK = '', sh = null, moving = 0, lastP = null, fillK = null, hidden = false;
    const box = (I, x, z) => Math.hypot(Math.max(I.x - x, x - I.x - I.W, 0), Math.max(I.z - z, z - I.z - I.H, 0));
    function show(I, lod) {   // lod：-1 脚下、0、1、2
      if (I.lod === lod) return; I.lod = lod; I.g0.visible = lod === 0; if (I.gN) { I.gN.visible = lod < 0; I.ground.visible = lod < 0; } I.gT.visible = I.gH.visible = lod < 1; I.L1.visible = lod === 1; I.L2.visible = lod === 2; I.dirty = true;
    }
    function shadowBox(px, py, pz, so, co) {
      if (!G.shadow) { G.shB.set(0, 0, 0, 0); return; }
      high = py > (high ? 12 : 14); const s = sun, c = s.shadow.camera, e = T.sh;
      if (high) { if (shK !== 'off') { shK = 'off'; sh = null; G.shB.set(0, 0, 0, 0); } if (!hidden) { hidden = true; c.left = c.bottom = -1; c.right = c.top = 1; c.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; } else renderer.shadowMap.needsUpdate = false; s.target.position.set(9000, 0, 9000); s.position.copy(K.SUN_DIR).multiplyScalar(80).add(s.target.position); s.target.updateMatrixWorld(); return; }
      const q = 4.5, ah = 9, sx = Math.round((px - so * ah) / q) * q, sz = Math.round((pz - co * ah) / q) * q, k = sx + ',' + sz, far = 60 + e;
      s.target.position.set(sx, 0, sz); s.position.copy(K.SUN_DIR).multiplyScalar(far).add(s.target.position); s.target.updateMatrixWorld(); const now = k !== shK || hidden || shDirty; shDirty = false; if (now) { shK = k; hidden = false; c.left = c.bottom = -e; c.right = c.top = e; c.far = far * 2; c.updateProjectionMatrix(); sh = { x: sx, z: sz, e }; G.shB.set(sx, sz, e, 1); } renderer.shadowMap.needsUpdate = now; return now;
    }
    let shDirty = false;
    // ---------- 草：16 格一小块，离得还远就开始种，一帧只种一两毫秒；走得越快，草铺得近一点（停下来再长出去） ----------
    // 最远那圈每块只剩几棵了，还是要专门画一次：不到这几成就不画（看不出来，标准档一帧少十来次）
    const TAIL = G.tier === 'high' ? .04 : .09, MOV = G.tier === 'high' ? 34 : 24;
    let job = null;
    function grass(I, vx, vz, py, cy) {
      const on = I.lod < 0 && cy < 19, L = I.lawn, W = I.map.W, H = I.map.H, gd = U.uGrassD.value, Q = T.grass, k = (1 - (1 - Q.run) * moving) * (1 - (1 - T.air.grass) * air) * gk; gd.x = Q.r0 * k; gd.y = Q.r1 * k; I.g.userData.lawn = L.size; const thinG = 1 - (1 - T.air.thin) * air, thinT = 1 - .4 * air;   // 飞着往下看，矮草和地面一个颜色：种稀一点；高草还在
      for (const [key, t] of L) { const d = Math.hypot(Math.max(t.x0 - vx, vx - t.x0 - 16, 0), Math.max(t.z0 - vz, vz - t.z0 - 16, 0)); if (d > (on ? 54 : 70)) { G.drop(I.ck, t); L.delete(key); continue; } t.g.visible = on && d < gd.y * 1.6; if (!t.g.visible) continue;
        if (t.fl) t.fl.visible = d < T.flower[0] * gk; if (t.pb) t.pb.visible = d < T.flower[1] * gk;
        for (const ch of t.ch) { const d2 = Math.hypot(Math.max(ch.x0 - vx, vx - ch.x1, 0), Math.max(ch.z0 - vz, vz - ch.z1, 0)); ch.near = d2 < (ch.near ? Q.mid + 1 : Q.mid) * gk && cy < 9; const lv = d2 < Q.fine ? 0 : 1;
          for (const pt of ch.parts) { const f = pt.tall ? 1.4 : 1, q = (d2 - gd.x * f) / ((gd.y - gd.x) * f); let n = Math.ceil(pt.n * (pt.tall ? thinT : thinG)); if (pt.fine !== ch.near || q >= 1) n = 0; else if (q > 0) { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (pt.rs[m] > q) lo = m + 1; else hi = m; } n = lo; } if (n < pt.n * TAIL) n = 0; pt.im.count = n; pt.im.visible = n > 0; if (n && pt.geos && pt.im.geometry !== pt.geos[lv]) pt.im.geometry = pt.geos[lv]; } } }
      if (!on || job && job.I !== I) return;
      const lx = vx - I.x, lz = vz - I.z; let budget = 1.6; const t0 = pnow();
      for (;;) {
        if (!job) { let bd = 30, bk = null; for (let tz = Math.max(0, Math.floor((lz - 30) / 16)); tz * 16 < H && tz * 16 < lz + 30; tz++) for (let tx = Math.max(0, Math.floor((lx - 30) / 16)); tx * 16 < W && tx * 16 < lx + 30; tx++) { if (L.has(tx + ',' + tz)) continue; const d = Math.hypot(Math.max(tx * 16 - lx, lx - tx * 16 - 16, 0), Math.max(tz * 16 - lz, lz - tz * 16 - 16, 0)); if (d < bd) { bd = d; bk = [tx, tz]; } } if (!bk) return; job = { I, k: bk[0] + ',' + bk[1], it: G.plant(I.ck, bk[0], bk[1]), d: bd }; }
        if (job.d < 8) budget = frame < 90 ? 60 : 5;   // 脚边还光着（刚传送过来）：这一帧多种一点
        const r = job.it.next(); if (r.done) { r.value.g.userData.part = '草'; L.set(job.k, r.value); job = null; } if (pnow() - t0 > budget) break;
      }
      stat.grass = pnow() - t0;
    }
    function step(dt) {
      frame++; const c = camera.position, P = U.uPlayer.value, V = U.uCamT.value, orb = camera.rotation.y, so = Math.sin(orb), co = Math.cos(orb), t0 = pnow();
      if (lastP) { const v = Math.hypot(P.x - lastP.x, P.z - lastP.z) / Math.max(dt, .004); moving += ((v > 2 ? 1 : 0) - moving) * (1 - Math.exp(-dt * 2.5)); } lastP = { x: P.x, y: P.y, z: P.z };
      const op = window.OW && window.OW.P; flying = !!op && op.mode === 'fly'; air = flying ? clamp((P.y - 1.2) / 5.8, 0, 1) : 0; const mixA = (a, b) => a + (b - a) * air, TA = T.air, F0 = mixA(T.f0, TA.f0) * (flying ? .5 + .5 * gk : 1), F1 = mixA(T.f1, TA.f1) * (flying ? .3 + .7 * gk : 1), AL = T.lite && flying ? TA.alt : mixA(T.alt, TA.alt), fk0 = flying ? .25 + .75 * gk : 1, HO = mixA(T.house, TA.house) * fk0, P0 = mixA(T.prop[0], TA.prop[0]) * fk0, P1 = mixA(T.prop[1], TA.prop[1]) * fk0, NR = mixA(T.near, TA.near);   // fk0：飞着的时候超了，房子、道具、远处的岛也一起换得早一点
      const now = shadowBox(P.x, P.y, P.z, so, co);
      for (const I of isl) { const d = Math.hypot(box(I, c.x, c.z), Math.max(0, c.y - 4) * .75), l = I.lod, k = (a, on) => (on ? a * 1.07 : a); show(I, I.near && d < k(NR, l === -1) && c.y < k(AL, l === -1) ? -1 : d < k(F0, l <= 0 && l > -2 && frame > 1) ? 0 : d < k(F1, l === 1) ? 1 : 2); }
      const fk = fillK, turn = fk ? Math.abs(Math.atan2(Math.sin(orb - fk.o), Math.cos(orb - fk.o))) : 9, need = !fk || now || turn > .07 || Math.hypot(c.x - fk.x, c.z - fk.z) > 1.4 || Math.abs(c.y - fk.y) > 2.5;
      FV.x = c.x; FV.y = Math.max(0, c.y - 5); FV.z = c.z; FV.cx = V.x; FV.cz = V.z; FV.fx = -so; FV.fz = -co; FV.tan = Math.tan(camera.fov * Math.PI / 360) * camera.aspect * (1 + Math.min(.5, Math.abs(camera.rotation.x) * .35)) + .09;
      for (const I of isl) if (I.lod < 1 && (need || I.dirty)) { fill(I, FV, I.near && sh); I.dirty = false; }
      if (need) fillK = { x: c.x, y: c.y, z: c.z, o: orb }; stat.fill = pnow() - t0;
      for (const I of isl) if (I.near) grass(I, V.x, V.z, P.y, c.y);
      for (const I of isl) {
        if (!I.near || I.lod > 0) continue;
        // 房子：近的画真的，远的画省的那份（省的那份里把画着真的那几栋跳过去）
        let key = ''; I.ck.bld.forEach((b, i) => { const d = Math.hypot(Math.max(b.x0 - c.x, c.x - b.x1, 0), Math.max(b.z0 - c.z, c.z - b.zS, 0), Math.max(0, c.y - 8)), on = I.lod < 0 && d < (b.mesh.visible && I.hk ? HO * 1.08 : HO); b.mesh.visible = on; if (b.deco) b.deco.visible = on; key += on ? '1' : '0'; });
        if (key !== I.hk) { I.hk = key; const r = I.hr, A = [], B = []; for (let i = 0; i < key.length; i++) if (key[i] === '0') { for (let v = 0; v < r[i * 4 + 1]; v++) A.push(r[i * 4] + v); for (let v = 0; v < r[i * 4 + 3]; v++) B.push(r[i * 4 + 2] + v); } I.hmesh.visible = A.length > 0; I.deco.visible = B.length > 0; if (A.length) I.hmesh.geometry.setIndex(at(Uint16Array.from(A), 1)); if (B.length) I.deco.geometry.setIndex(at(Uint16Array.from(B), 1)); shDirty = true; }
        if (I.lod < 0) for (const o of I.mov) o.visible = c.y < 12 && Math.hypot(o.position.x + I.x - c.x, o.position.z + I.z - c.z) < MOV * gk;
        if (I.lod < 0) for (const r of I.regs) { const d = Math.hypot(Math.max(r.x0 - c.x, c.x - r.x0 - 24, 0), Math.max(r.z0 - c.z, c.z - r.z0 - 24, 0), Math.max(0, c.y - 6)), n = d < P0 ? r.all : d < P1 ? r.big : 0; r.ms.visible = n > 0; r.ms.geometry.setDrawRange(0, n); }
      }
      stat.worst = Math.max(stat.worst, pnow() - t0);
    }
    // 字还盖着的时候，把每座岛的每一种样子都先画一遍（一次一种）：着色器编译、网格和图片送进显卡都在这时候做完，飞过去换远近时就不会顿一下
    async function warm(render) {
      const vis = new Map(), only = I => isl.forEach(J => { J.g.visible = J === I; if (J.gN) J.gN.visible = false; }), sm = renderer.shadowMap;
      const all = q => q.traverse(o => { if (!o.geometry) return; if (!vis.has(o)) vis.set(o, [o.visible, o.frustumCulled, o.isInstancedMesh ? o.count : 0]); o.frustumCulled = false; if (o.isInstancedMesh && o.count < 1) o.count = 1; o.visible = true; });
      only(null); sm.needsUpdate = false; render();   // 先空画一张：影子那一趟在数灯之前画，第一张会按「0 盏灯」编译着色器，等于白编，走进小镇时还得再编一次
      for (const I of isl) for (const l of I.near ? [-1, 0, 1, 2] : [0, 1, 2]) {
        only(I); I.lod = -9; show(I, l); I.g.traverse(o => { if (o.isGroup && l < 0 && o.parent === I.gN) o.visible = true; }); (l === 0 ? [I.g0, I.gT, I.gH] : l < 0 ? [I.gN, I.ground, I.gT] : [l === 1 ? I.L1 : I.L2]).forEach(all);
        if (l < 0 && G.shadow) { const c = sun.shadow.camera, e = 60; sun.target.position.set(I.cx, 0, I.cz); sun.position.copy(K.SUN_DIR).multiplyScalar(120).add(sun.target.position); sun.target.updateMatrixWorld(); c.left = c.bottom = -e; c.right = c.top = e; c.far = 240; c.updateProjectionMatrix(); sm.needsUpdate = true; } else sm.needsUpdate = false;
        render(); await new Promise(r => setTimeout(r, 0));
      }
      vis.forEach((v, o) => { o.visible = v[0]; o.frustumCulled = v[1]; if (o.isInstancedMesh) o.count = v[2]; }); isl.forEach(I => { I.g.visible = true; I.lod = -9; I.hk = undefined; I.buf = null; }); fillK = null; shK = ''; hidden = false; frame = 0;
    }
    // 收近：飞起来就按飞的预算管（以前按离地多高慢慢过渡，一直贴着房顶低飞的话就一直超），飞的时候可以收得更近——反正人不在地上，近处少几丛草看不出来
    function after(r, shadow) {
      if (shadow || frame < 10) return; const b = T.bud, k = flying ? 2 : 0, q = Math.max(r.triangles / b[k], r.calls / b[k + 1]), lo = flying ? LOW : .55; stat.load = q; stat.gk = gk;
      // 飞着转弯，眼前的东西一秒就换了一批：收得快、放得慢，离上限还差一点就开始收
      gk = flying ? (q > .94 ? Math.max(lo, gk - Math.min(.08, Math.max(0, q - .94) * .35 + .003)) : q < .85 ? Math.min(1, gk + .003) : gk) : q > 1 ? Math.max(lo, gk - Math.min(.02, (q - 1) * .1 + .002)) : q < .93 ? Math.min(1, gk + .003) : Math.max(lo, gk);
    }
    return { after, warm, redraw: () => { shDirty = true; }, man: () => T.man * (.4 + .6 * gk) + (T.air.man - T.man) * air, line: () => T.line * (1 - air), buildG, sea, step, isl, byId, stat, T, ready: () => Promise.all(wait), moving: () => moving, M };
  }
  window.OWFar = { install, TIERS };
})();
