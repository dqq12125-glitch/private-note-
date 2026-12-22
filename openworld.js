// 开放大地图试玩（TestFlight 试验包）：整张大地图是一个连续的场景，骑着怪兽跑、飞、游。
// 地图数据：openworld-data.js（523×597 格）；画法：world3d-open.js 原来的那一批 build*()，一座岛建一块（见那边的「开放大地图样机」一段）。
// 近处两座岛（你好岛、彩色文具岛）用真的画法；其余的岛只有省的那种。
// 这个文件管：搭地图、操作（一根大拇指 + 两个按钮）、碰撞、起飞降落、镜头、远近换粗细。坐骑怎么动在 openworld-ride.js。
// 走和画是分开的：step(dt) 只算位置，camStep(dt) 只算镜头，frame(t) 才画——所以 OW.sim() 不画也能走两万步，查会不会卡住。
(() => {
  const T0 = performance.now(), qs = new URLSearchParams(location.search), $ = s => document.querySelector(s), T3 = THREE;
  // ---------- 手感都在这张表里（数是我们自己定的，真机上试过再调） ----------
  // 多快（格 / 秒）：走、骑着跑、游、平飞、俯冲、往上飞。每只伙伴快一点慢一点写在 openworld-ride.js 的 MOUNTS
  const SPEED = { walk: 5.2, run: 9, swim: 7, fly: 14, dive: 17, climb: 12 };
  // turn：站着 / 全速时一秒最多转多少（弧度）；snap、ease：转得多跟手、多柔；acc、dec：一秒加 / 减多少速度（起步和停下的分量）
  // cam：d 离多远（几个坐骑高）、el 往下看多少、fast 快了退多远、port 竖屏退多远、min 最近、ahead 拐弯时往前看几格、pull / orb 多快转到身后（orb 是一秒最多转多少弧度，转快了会晕）；up、dn：抬高 / 压低一秒最多转多少弧度（抬快了像整个地面翻起来）
  const TUNE = {
    body: .45, boy: .3,
    walk: { turn: [10, 9], snap: 14, ease: 24, acc: 26, dec: 34 },
    run: { turn: [4.4, 2.4], snap: 6, ease: 11, acc: 13, dec: 16 },
    swim: { turn: [2.4, 1.7], snap: 4, ease: 6, acc: 6, dec: 4.6 },
    fly: { turn: 1.3, ease: 3.2, acc: 7, up: 6.5, down: 9, rise: 7, clear: 1.7, ceil: 52, bank: .55 },   // up / down 一秒升降几格，clear 离下面的东西至少多高，ceil 最高飞到哪
    cam: { up: 1.2, dn: 2.4, walk: { d: 2.9, el: .20, fast: .06, port: 1.10, min: 2.2, ahead: .5, pull: 1.5, orb: 1.05 }, run: { d: 2.75, el: .21, fast: .12, port: 1.12, min: 2.8, ahead: 1.1, pull: 1.7, orb: 1.25 }, swim: { d: 3.0, el: .25, fast: .10, port: 1.12, min: 3, ahead: .9, pull: 1.5, orb: 1.0 }, fly: { d: 3.4, el: .24, fast: .16, port: 1.28, min: 3.4, ahead: 2.4, pull: 2.0, orb: 1.15 } },
  };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
  if (qs.get('clean')) document.body.classList.add('clean');

  // ---------- 渲染器要的几个画画小工具（world.js 里的 ART，抄了要用到的几个） ----------
  const hsh = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s | 0) * 1013904223) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0')).join(''); };
  const rr = (g, x, y, w, h, r) => { const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r]; g.beginPath(); g.moveTo(x + a, y); g.lineTo(x + w - b, y); g.quadraticCurveTo(x + w, y, x + w, y + b); g.lineTo(x + w, y + h - c); g.quadraticCurveTo(x + w, y + h, x + w - c, y + h); g.lineTo(x + d, y + h); g.quadraticCurveTo(x, y + h, x, y + h - d); g.lineTo(x, y + a); g.quadraticCurveTo(x, y, x + a, y); g.closePath(); };
  const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); };
  const GYM = ['#e5533d', '#ab47bc', '#e8a23c', '#3f74b6', '#26a69a', '#e53935', '#5c6bc0', '#ec407a', '#43a047', '#546e7a', '#ef6c00', '#4fc3f7', '#8d6e63'];
  const ART = { hsh, shade, rr, circ, atlas: EchoPeople.atlas, monImg: () => new Image(), drawWant() {}, drawPickup(g, x, y, R) { g.fillStyle = '#8e6cef'; rr(g, x - R * .9, y - R * .35, R * 1.8, R * 1.35, 4); g.fill(); g.fillStyle = '#a98bff'; rr(g, x - R, y - R * .7, R * 2, R * .46, 3); g.fill(); g.fillStyle = '#ffd54f'; g.fillRect(x - R * .16, y - R * .7, R * .32, R * 1.7); circ(g, x, y - R * .8, R * .22); g.fill(); },
    buildColor: (L, m) => (L === 'C' ? '#1fa496' : L === 'M' ? '#f29b2b' : L === 'G' ? GYM[m.isle] : ['#8d6e63', '#5c9ead', '#c0785a', '#7e8f4e'][(m.isle + (L === 'J' ? 1 : 0)) % 4]), ow: {} };

  // ---------- 整张大地图：哪里是海、每格归哪座岛、离岸多远、山多高 ----------
  const D = OW_WORLD, W = D.W, H = D.H, X0 = D.x0, Z0 = D.y0, N = W * H, AZ = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const chr = (x, y) => D.ch[y][x], src = (x, y) => D.src[y].charCodeAt(x) - 48;   // 0 海 1 原来的地图 2 桥 3 新海岸 4 新的山 5 路
  const THEME_ID = ['hello', 'crayon', 'farm', 'school', 'lab', 'circus', 'clock', 'party', 'jungle', 'city', 'sports', 'snow', 'ruins'];
  const sea = new Uint8Array(N), lab = new Int16Array(N).fill(-1), dLand = new Float32Array(N).fill(1e4);
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  { const st = [0]; sea[0] = 1; while (st.length) { const k = st.pop(), x = k % W, y = (k - x) / W; for (const [dx, dy] of N4) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (sea[j] || !'~D'.includes(chr(a, b))) continue; sea[j] = 1; st.push(j); } } }
  const isY = (x, y) => chr(x, y) === 'Y', comps = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x; if (sea[k] || lab[k] >= 0 || isY(x, y)) continue;
    const id = comps.length, st = [k]; let n = 0; lab[k] = id;
    while (st.length) { const q = st.pop(), a = q % W, b = (q - a) / W; n++; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = a + dx, e = b + dy; if (c < 0 || e < 0 || c >= W || e >= H) continue; const j = e * W + c; if (!sea[j] && lab[j] < 0 && !isY(c, e)) { lab[j] = id; st.push(j); } } }
    comps.push({ id, n, isle: -1 });
  }
  // 小礁石归最近的大岛管；海面上离岸 6 格以内的水、桥归最近的岛管，剩下的是大海
  const near = new Int16Array(N).fill(-1), dN = new Int32Array(N).fill(1e6);
  { let q = []; for (let k = 0; k < N; k++) if (lab[k] >= 0 && comps[lab[k]].n >= 400) { near[k] = lab[k]; dN[k] = 0; q.push(k); }
    while (q.length) { const nx = []; for (const k of q) { const x = k % W, y = (k - x) / W; for (const [dx, dy] of N4) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (dN[j] > dN[k] + 1) { dN[j] = dN[k] + 1; near[j] = near[k]; nx.push(j); } } } q = nx; } }
  const dY = new Int32Array(N).fill(1e6);
  { let q = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (!sea[k]) { q.push(k); dY[k] = 0; } } while (q.length) { const nx = []; for (const k of q) { if (dY[k] >= 6) continue; const x = k % W, y = (k - x) / W; for (const [dx, dy] of N4) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) continue; const j = b * W + a; if (dY[j] > dY[k] + 1) { dY[j] = dY[k] + 1; nx.push(j); } } } q = nx; } }
  const mineOf = k => (dY[k] <= 6 ? near[k] : -1);
  // 离岸多远（格子的角上）、山里面离山脚多远
  const field = isZero => { const w = W + 1, h = H + 1, d = new Float32Array(w * h).fill(99); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isZero(x, y)) { const k = y * w + x; d[k] = d[k + 1] = d[k + w] = d[k + w + 1] = 0; }
    const S2 = Math.SQRT2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; let v = d[k]; if (x) v = Math.min(v, d[k - 1] + 1); if (y) { v = Math.min(v, d[k - w] + 1); if (x) v = Math.min(v, d[k - w - 1] + S2); if (x < w - 1) v = Math.min(v, d[k - w + 1] + S2); } d[k] = v; }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const k = y * w + x; let v = d[k]; if (x < w - 1) v = Math.min(v, d[k + 1] + 1); if (y < h - 1) { v = Math.min(v, d[k + w] + 1); if (x < w - 1) v = Math.min(v, d[k + w + 1] + S2); if (x) v = Math.min(v, d[k + w - 1] + S2); } d[k] = v; }
    return (x, z) => { const gx = clamp(x - X0, 0, W - 1e-3), gz = clamp(z - Z0, 0, H - 1e-3), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * w + i; return lerp(lerp(d[k], d[k + 1], fx), lerp(d[k + w], d[k + w + 1], fx), fz); }; };
  const shore = field((x, y) => !sea[y * W + x] && !isY(x, y)), inHill = field((x, y) => src(x, y) !== 4);
  const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hsh(i, j, 5), hsh(i + 1, j, 5), a), lerp(hsh(i, j + 1, 5), hsh(i + 1, j + 1, 5), a), b); }, fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 7, y * 2.1 + 3) * .3 + vn(x * 4.3 + 1, y * 4.3 + 9) * .15;
  const hillH = (x, z) => { const d = inHill(x, z); if (d <= .02) return 0; return sstep(0, 5, d) * (2.2 + 2.6 * fbm(x * .11, z * .11)) + sstep(3, 13, d) * (2.5 + 9 * Math.pow(fbm(x * .06 + 9, z * .06 + 4), 1.3)); };

  // ---------- 拼一座岛：一张大格子图（几张原来的地图 + 新海岸 + 山），坐标还是一格 = 1 ----------
  const HEDGE = '#';
  const lookOf = n => { const L = EchoPeople.LOOKS, V = EchoPeople.VILLAGERS, l = typeof n.look === 'string' ? L[n.look] : n.look; if (l && l.skin) return l; if (n.role === 'guard') return L.guard; if (n.role === 'quiz') return L.teacher; if (n.role === 'nurse' && L.nurse) return L.nurse; if (n.role === 'talk' && n.id === '1') return L.prof; return V[(n.seed || 0) % V.length][2]; };
  function compose(id, detail) {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const votes = {};
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (mineOf(k) !== id) continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (src(x, y) === 1) { const t = D.thm[y][x]; votes[t] = (votes[t] || 0) + 1; } }
    const isle = AZ.indexOf(Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0]), w = x1 - x0 + 1, h = y1 - y0 + 1, ox = X0 + x0, oz = Z0 + y0, theme = THEME_ID[isle], pier = [], grid = [];
    for (let y = 0; y < h; y++) { const row = []; for (let x = 0; x < w; x++) {
      const gx = x0 + x, gy = y0 + y, k = gy * W + gx; let c = chr(gx, gy);
      if (near[k] !== id || mineOf(k) !== id) { row.push('~'); continue; }
      if (c === 'Y') { pier.push(y * w + x); c = '='; }
      else if (src(gx, gy) === 4) c = 'T';
      else if ('^v<>'.includes(c)) c = '=';
      else if (c === HEDGE) {   // 原来地图边上那一圈墙一样的树：拆成稀稀拉拉的林子边，人能穿过去
        const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => (D.ch[gy + dy] || '')[gx + dx] || '~'), openN = o.filter(q => '.,=SF'.includes(q)).length, r = hsh(gx, gy, 77);
        c = openN && r < .62 ? '.' : r < .3 ? '.' : 'T'; if (o.filter(q => q === 'S').length >= 1 && r < .75) c = 'S'; }
      row.push(c || '~'); } grid.push(row); }
    const m = { id: 'L' + id, kind: 'town', theme, isle, z: isle, W: w, H: h, grid, pal: EchoMaps.palFor(isle), npcs: [], picks: [], boulders: [], buildings: {}, paintAs: {}, def: {}, signs: [], hidden: [], gates: [], pier, maps: [] };
    m.seaAt = (x, y) => { const a = x0 + x, b = y0 + y; if (x < 0 || y < 0 || x >= w || y >= h) return true; return sea[b * W + a] === 1 || grid[y][x] === '~' && near[b * W + a] !== id; };
    m.mine = (x, y) => mineOf((y0 + y) * W + x0 + x) === id;
    m.shoreAt = (x, z) => shore(x + ox, z + oz); m.hillAt = (x, z) => hillH(x + ox, z + oz);
    D.out.forEach(mid => { const p = D.pos[mid], e = EchoMaps.get(mid); if (!p || !e) return; const cx = p[0] + (e.W >> 1) - X0, cy = p[1] + (e.H >> 1) - Z0; if (near[cy * W + cx] !== id) return;
      m.maps.push(mid); const dx = p[0] - ox, dz = p[1] - oz;
      Object.values(e.buildings || {}).forEach(b => { m.buildings[mid + b.key] = Object.assign({}, b, { key: mid + b.key, x0: b.x0 + dx, x1: b.x1 + dx, y0: b.y0 + dz, y1: b.y1 + dz, door: b.door && { x: b.door.x + dx, y: b.door.y + dz } }); });
      if (!detail) return;
      Object.keys(e.paintAs || {}).forEach(k => { const [a, b] = k.split(',').map(Number); m.paintAs[(a + dx) + ',' + (b + dz)] = e.paintAs[k]; });
      (e.npcs || []).forEach(n => { if (n.mon || n.if || n.show || n.when || n.need || n.role === 'guard') return;   // 守门的人不放：大地图哪里都能去，TA 站在一格宽的镇口，骑着伙伴怎么也挤不进去
        m.npcs.push(Object.assign({}, n, { look: lookOf(n), x: n.x + dx, y: n.y + dz })); });
      (e.picks || []).forEach(q => m.picks.push(Object.assign({}, q, { x: q.x + dx, y: q.y + dz })));
      (e.boulders || []).forEach(q => m.boulders.push(Object.assign({}, q, { x: q.x + dx, y: q.y + dz }))); });
    return { m, x: ox, z: oz };
  }

  // ---------- 开张 ----------
  const view = $('#view'), tier = qs.get('tier') || 'high', R = EchoWorldOpen.create(view, tier, ART), K = ART.ow.kit, U = K.U, cam = K.camera;
  const prepMs = performance.now() - T0, cks = [], ckBy = [], LM = {};
  // 画布跟着 #view 的大小排。iPhone 转屏时 resize 来得比版面排好早（那一下 #view 还是 874×874，排成 874×402 以后不再通知），主角就掉到屏幕下面去了。
  // 所以不听 resize，frame() 每画一帧之前自己量一次（world.js 的 fitCheck 也是每帧量）：和现在的画布不一样、并且连着两帧量到的都一样（转屏转到一半的大小不算）才重排；宽或高是 0（页面没显示）不管
  let fitW = view.clientWidth, fitH = view.clientHeight, preW = 0, preH = 0; R.resize();
  const refit = () => { const w = view.clientWidth, h = view.clientHeight; if (w > 0 && h > 0 && (w !== fitW || h !== fitH) && w === preW && h === preH) { fitW = w; fitH = h; R.resize(); lens(); } preW = w; preH = h; };
  const FAR_Q = { sub: 2, step: 1, mask: 5, det: 1, ring: 0, skirt: 4, grass: 0, lawn: 0 };
  const labOf = (x, z) => near[Math.round(z - Z0) * W + Math.round(x - X0)];
  const homeA = labOf(15, 12), homeB = labOf(3, -82);
  const nearIds = [homeA, homeB], tick = () => new Promise(r => setTimeout(r, 0));
  // 一点一点地搭：每次最多十毫秒就让画面走一帧，字上写着搭了百分之几（老的画法没有 buildAsync，就一座岛一座岛地搭）
  let made = 0, nIsle = 1; const prog = f => { $('#msg').textContent = '正在搭大地图…… ' + Math.min(99, Math.round((made + f) / nIsle * 100)) + '%'; };
  const mk = async (m, o) => { prog(0); await tick(); let n = 0; const ck = K.buildAsync ? await K.buildAsync(m, o, 10, () => { n++; if (n % 8 === 0) prog(1 - Math.exp(-n / 40)); }) : K.build(m, o); made++; return ck; };
  async function buildAll() {
    const big = comps.filter(c => c.n >= 400).map(c => c.id), only = qs.get('only'); nIsle = only ? nearIds.length : big.length;
    for (const id of nearIds) { if (only && only !== 'near' && +only !== nearIds.indexOf(id)) continue; const c = compose(id, true), ck = await mk(c.m, { x: c.x, z: c.z, q: { ring: 0, skirt: 4 } }); cks.push(ck); stampIsle(ck); }
    if (!only) for (const id of big) { if (nearIds.includes(id)) continue; const c = compose(id, false), ck = await mk(c.m, { x: c.x, z: c.z, far: true, tier: 'low', q: FAR_Q }); K.treeFill(ck, { x: 0, y: 1e5, z: 0, cx: 0, cz: 0, fx: 0, fz: 1, tan: 1e6, r0: -1, r1: -1, keep: 1e9 }); ck.R = Math.hypot(c.m.W, c.m.H) / 2; ck.cx = c.x + c.m.W / 2; ck.cz = c.z + c.m.H / 2;
      for (const k in ck.pools) { const p = ck.pools[k]; [p.im, p.cd].forEach(o => { if (!o) return; o.boundingSphere = K.sphere(c.m.W / 2, 4, c.m.H / 2, ck.R + 4); o.frustumCulled = true; }); } cks.push(ck); stampIsle(ck); }
    // 剩下的海：没人管的格子并成一个个大长方形，外面再围一圈到天边
    const free = new Uint8Array(N), built = new Set(cks.map(c => +c.id.slice(1))); for (let k = 0; k < N; k++) free[k] = built.has(mineOf(k)) ? 0 : 1;
    const quads = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!free[y * W + x]) continue; let e = x; while (e < W && free[y * W + e]) e++; let b = y + 1; for (; b < H; b++) { let ok = true; for (let q = x; q < e; q++) if (!free[b * W + q]) { ok = false; break; } if (!ok || (x > 0 && free[b * W + x - 1]) || (e < W && free[b * W + e])) break; } for (let j = y; j < b; j++) free.fill(0, j * W + x, j * W + e); quads.push([X0 + x, Z0 + y, X0 + e, Z0 + b]); }
    const F = 11000; quads.push([X0 - F, Z0 - F, X0 + W + F, Z0], [X0 - F, Z0 + H, X0 + W + F, Z0 + H + F], [X0 - F, Z0, X0, Z0 + H], [X0 + W, Z0, X0 + W + F, Z0 + H]);
    LM.seaQuads = K.sea(quads); findLand(); if (K.ready) await K.ready();
  }
  const ckAt = (x, z) => { const id = labOf(clamp(x, X0, X0 + W - 1) - .5, clamp(z, Z0, Z0 + H - 1) - .5); return id < 0 ? undefined : ckBy[id]; };
  const cellAt = (x, z) => { const ck = ckAt(x, z); if (!ck) return '~'; const r = ck.map.grid[Math.floor(z) - ck.z]; return (r && r[Math.floor(x) - ck.x]) || '~'; };
  const groundAt = (x, z, walk) => { const ck = ckAt(x, z); if (!ck) return -1.2; const lx = x - ck.x, lz = z - ck.z; if (lx < 0 || lz < 0 || lx >= ck.map.W || lz >= ck.map.H) return -1.2; return (walk ? ck.land.at(lx, lz) : ck.land.ground(lx, lz)) + ck.y; };
  const waterAt = (x, z) => { const ck = ckAt(x, z); if (!ck) return 0; const a = Math.floor(x) - ck.x, b = Math.floor(z) - ck.z; if (a < 0 || b < 0 || a >= ck.map.W || b >= ck.map.H) return 0; return ck.land.isWater(a, b) && !ck.land.isPier(a, b) ? ck.land.waterLevel(a, b) + ck.y : null; };


  // ---------- 哪里能站、哪里是水、哪里挡路；镜头不能钻进去的东西有多高 ----------
  // KIND：每格一个数。0 水、1 能站、2 挡路（树、山、石头、房子）、3 码头和桥（底下是水，人和怪兽都能上）
  // TOPG：半格一个点，地面 / 岩壁 / 房顶有多高（×64）；TOPT / TOPB：同一个点上树冠的顶、底比地面高多少（×16，没树是 0 / 255）——树干细，树冠底下是空的，镜头可以待在那。镜头用它们看自己会不会钻进去
  const KIND = new Uint8Array(N), LAND_OK = new Uint8Array(N), G2 = W * 2, TOPG = new Int16Array(N * 4), TOPT = new Uint8Array(N * 4), TOPB = new Uint8Array(N * 4).fill(255), SOLID = 'T#RXKbOf|rnBZCMGHJAEcmghjaeQw', HK = 1.42;
  const topPut = (x0, z0, x1, z1, y) => { const v = Math.round(clamp(y, -500, 500) * 64), a = clamp(Math.ceil((x0 - X0) * 2 - .5), 0, G2 - 1), b = clamp(Math.floor((x1 - X0) * 2 - .5), 0, G2 - 1), c = clamp(Math.ceil((z0 - Z0) * 2 - .5), 0, H * 2 - 1), d = clamp(Math.floor((z1 - Z0) * 2 - .5), 0, H * 2 - 1); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const k = j * G2 + i; if (TOPG[k] < v) TOPG[k] = v; } };
  // 树、岩壁、房子有多高：没有烘焙好的远景时从 ck 里拿；有的话（openworld-far.js）远处的岛只剩拼好的网格，从网格里量
  function stampIsle(ck) {
    const far = K.far && K.far.byId && K.far.byId[ck.id];
    const m = ck.map, L = ck.land, id = +ck.id.slice(1), gx0 = ck.x - X0, gz0 = ck.z - Z0; ckBy[id] = ck;
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const k = (gz0 + y) * W + gx0 + x; if (mineOf(k) !== id) continue; const c = m.grid[y][x], wet = L.isWater(x, y), pier = L.isPier(x, y), oc = ck.occ && ck.occ[y * m.W + x] || 0;
      KIND[k] = SOLID.includes(c) ? 2 : pier ? 3 : wet ? 0 : 1;
      if (wet && !pier) { const v = Math.round((L.waterLevel(x, y) + ck.y) * 64); for (let q = 0; q < 4; q++) TOPG[((gz0 + y) * 2 + (q >> 1)) * G2 + (gx0 + x) * 2 + (q & 1)] = v; continue; }
      for (let q = 0; q < 4; q++) { const a = q & 1, b = q >> 1, h = Math.max(L.ground(x + .25 + a * .5, y + .25 + b * .5), oc > 0 ? oc : -99) + ck.y; TOPG[((gz0 + y) * 2 + b) * G2 + (gx0 + x) * 2 + a] = Math.round(h * 64); }
    }
    if (ck.bld.length) ck.bld.forEach(b => topPut(b.x0 - .3, b.z0 - .3, b.x1 + .3, b.zS + .3, b.top + .15));
    else Object.values(m.buildings || {}).forEach(b => { const h = (b.L === 'G' ? 1.95 : 1.55) * HK, d = b.y1 - b.y0 + .5, r = m.theme === 'city' ? h * .9 + .3 : Math.min(2.2, d * .42) * HK * .8; topPut(ck.x + b.x0 - .3, ck.z + b.y0, ck.x + b.x1 + 1.3, ck.z + b.y1 + 1.1, L.ground((b.x0 + b.x1 + 1) / 2, (b.y0 + b.y1 + 1) / 2) + ck.y + h + r + .2); });
    if (far && !far.near) (far.g0 ? far.g0.children : []).forEach(o => { const rock = o.material === K.far.M.rock; if (rock || o.material === K.far.M.solid) topMesh(o, rock); });
    (m.boulders || []).forEach(q => { const k = (gz0 + q.y) * W + gx0 + q.x; if (KIND[k] === 1) KIND[k] = 2; });
    const box = {}, pools = far && far.tn ? far.pools : ck.pools || {}, sz = n => { if (box[n]) return box[n]; const p = pools[n], o = { h: 1.6, r: .8, b: 0 }, L1 = p ? [p.im, p.cd].filter(Boolean).map(q => q.geometry) : []; L1.forEach(g => { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; o.h = Math.max(o.h, b.max.y); o.r = Math.max(o.r, Math.min(b.max.x, b.max.z)); });
      let lo = o.h; L1.forEach(g => { const a = g.attributes.position; for (let i = 0; i < a.count; i++) if (Math.hypot(a.getX(i), a.getZ(i)) > o.r * .42) lo = Math.min(lo, a.getY(i)); }); o.b = lo < o.h * .22 ? 0 : lo; return (box[n] = o); };
    const crown = (tx, ty, tz, s, kind) => {
      const b = sz(kind), h = b.h * s; if (h < 1) return; const r = b.r * s * .82, y = ty + h, i0 = Math.max(0, Math.floor((tx - r - X0) * 2)), i1 = Math.min(G2 - 1, Math.floor((tx + r - X0) * 2)), j0 = Math.max(0, Math.floor((tz - r - Z0) * 2)), j1 = Math.min(H * 2 - 1, Math.floor((tz + r - Z0) * 2));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = X0 + (i + .5) / 2 - tx, dz = Z0 + (j + .5) / 2 - tz; if (dx * dx + dz * dz > r * r) continue; const k = j * G2 + i, v = clamp(Math.round((y - TOPG[k] / 64) * 16), 0, 255), w = clamp(Math.round((ty + b.b * s - TOPG[k] / 64) * 16), 0, 255); if (v > TOPT[k]) TOPT[k] = v; if (w < TOPB[k]) TOPB[k] = w; }
    };
    if (far && far.tn) for (let i = 0; i < far.tn; i++) { let q = -1; for (let e = 0; e < 4 && q < 0; e++) q = far.tL[i * 4 + e]; if (q >= 0) crown(far.tX[i], far.tY[i] + (far.near ? ck.y : 0), far.tZ[i], Math.hypot(far.tE[i * 16], far.tE[i * 16 + 1], far.tE[i * 16 + 2]), q); }
    else (ck.trees || []).forEach(t => crown(t.x, t.y + ck.y, t.z, Math.hypot(t.e[0], t.e[1], t.e[2]), t.lv[0] || t.lv[1]));
  }
  // 从网格里量高度：每个三角形盖住的半格点，取最高的（岩壁哪里都算；别的静物——房子、墙——只算挡路的格子，免得把屋檐底下能走的地方填上）
  function topMesh(o, all) {
    const a = o.geometry.attributes.position.array, st = o.geometry.attributes.position.itemSize, q = o.scale.x, ox = o.position.x - X0, oy = o.position.y, oz = o.position.z - Z0;
    for (let i = 0; i + st * 3 <= a.length; i += st * 3) {
      const x0 = (a[i] * q + ox) * 2 - .5, y0 = a[i + 1] * q + oy, z0 = (a[i + 2] * q + oz) * 2 - .5, x1 = (a[i + st] * q + ox) * 2 - .5, y1 = a[i + st + 1] * q + oy, z1 = (a[i + st + 2] * q + oz) * 2 - .5, x2 = (a[i + st * 2] * q + ox) * 2 - .5, y2 = a[i + st * 2 + 1] * q + oy, z2 = (a[i + st * 2 + 2] * q + oz) * 2 - .5;
      const D = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2); if (Math.abs(D) < 1e-4) continue; const i0 = Math.max(0, Math.ceil(Math.min(x0, x1, x2))), i1 = Math.min(G2 - 1, Math.floor(Math.max(x0, x1, x2))), j0 = Math.max(0, Math.ceil(Math.min(z0, z1, z2))), j1 = Math.min(H * 2 - 1, Math.floor(Math.max(z0, z1, z2)));
      for (let j = j0; j <= j1; j++) for (let e = i0; e <= i1; e++) { const u = ((z1 - z2) * (e - x2) + (x2 - x1) * (j - z2)) / D, v = ((z2 - z0) * (e - x2) + (x0 - x2) * (j - z2)) / D, w = 1 - u - v; if (u < -.01 || v < -.01 || w < -.01 || !all && KIND[(j >> 1) * W + (e >> 1)] !== 2) continue; const k = j * G2 + e, y = Math.round((u * y0 + v * y1 + w * y2) * 64); if (y > TOPG[k]) TOPG[k] = y; }
    }
  }
  // 降落点：能站的大片地方（150 格以上连在一起）里，旁边一圈也都能站、地面不斜的格子
  function findLand() {
    const seen = new Uint8Array(N), st = [];
    for (let s = 0; s < N; s++) { if (seen[s] || KIND[s] !== 1 && KIND[s] !== 3) continue; const all = [s]; seen[s] = 1; st.push(s); while (st.length) { const k = st.pop(), x = k % W; for (const j of [x ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (j >= 0 && j < N && !seen[j] && (KIND[j] === 1 || KIND[j] === 3)) { seen[j] = 1; st.push(j); all.push(j); } }
      if (all.length >= 150) for (const k of all) { const x = k % W, z = (k - x) / W; if (KIND[k] !== 1 || x < 8 || z < 8 || x > W - 9 || z > H - 9) continue; let ok = 1, lo = 1e9, hi = -1e9; for (let b = -1; b <= 1 && ok; b++) for (let a = -1; a <= 1; a++) { const j = k + b * W + a; if (KIND[j] !== 1) { ok = 0; break; } const y = TOPG[(z + b) * 2 * G2 + (x + a) * 2]; if (y < lo) lo = y; if (y > hi) hi = y; } if (ok && hi - lo < 70) LAND_OK[k] = 1; } }
  }
  const cellK = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  const kindAt = (x, z) => { const k = cellK(x, z); return k < 0 ? 0 : KIND[k]; };
  const hardAt = (x, z) => { const i = Math.floor((x - X0) * 2), j = Math.floor((z - Z0) * 2); return i < 0 || j < 0 || i >= G2 || j >= H * 2 ? 0 : TOPG[j * G2 + i] / 64; };
  const topAt = (x, z) => { const i = Math.floor((x - X0) * 2), j = Math.floor((z - Z0) * 2); if (i < 0 || j < 0 || i >= G2 || j >= H * 2) return 0; const k = j * G2 + i; return TOPG[k] / 64 + TOPT[k] / 16; };

  // 这一点在不在树叶里（m：多留多少空）
  const leafAt = (x, y, z, m) => { const i = Math.floor((x - X0) * 2), j = Math.floor((z - Z0) * 2); if (i < 0 || j < 0 || i >= G2 || j >= H * 2) return false; const k = j * G2 + i; if (!TOPT[k]) return false; const h = y - TOPG[k] / 64; return h - m < TOPT[k] / 16 && h + m * .4 > TOPB[k] / 16; };

  // ---------- 坐骑：四只伙伴一次都备好，换的时候不用等 ----------
  const uniq = a => a.filter((v, i) => v && a.indexOf(v) === i), TEAM = uniq([qs.get('runner'), qs.get('flyer'), qs.get('swimmer'), ...(qs.get('runner') || qs.get('flyer') || qs.get('swimmer') ? [] : [])]);
  ['nightpanther', 'hopfrog', 'ferryshell', 'echodrake'].forEach(id => { if (TEAM.length < 4 && !TEAM.includes(id)) TEAM.push(id); });
  const team = [], mounts = { run: null, swim: null, fly: null }; let boy = null, cur = null;   // cur：现在选的那只（走着的时候也记着）
  const NAME = i => OW_RIDE.MOUNTS[i] ? OW_RIDE.MOUNTS[i].zh : (DEX.byId[i] || {}).zh || i;
  const can = (mt, md) => mt && mt.can[md] > 0, who = md => (can(cur, md) ? cur : team.find(t => can(t, md)) || null);
  async function addMount(id, mode) {
    const mt = await OW_RIDE.make(id, { mode }); mt.g.visible = false; K.root.add(mt.g);
    // 头伸到身子前面几格（站着的样子，隔几个点量一个）：贴着墙的时候照这个往后让（见 noseIn）
    mt.front = .8; mt.g.updateMatrixWorld(true); mt.g.traverse(o => { if (!o.isSkinnedMesh || o.material.side === T3.BackSide) return; o.skeleton.update(); const v = new T3.Vector3(), n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += 7) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); if (Math.abs(v.x) < .5) mt.front = Math.max(mt.front, v.z); } }); return mt;
  }
  const linkMounts = () => { for (const md of ['run', 'swim', 'fly']) mounts[md] = who(md); };

  // ---------- 水面上的尾迹 ----------
  const wake = (() => { const mt = new T3.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uTime, uN: { value: K.noiseTex }, uK: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D uN; uniform highp float uT; uniform float uK; varying vec2 v; void main(){ float a = v.y, x = abs(v.x - 0.5) * 2.0, q = 1.0 - a; vec2 uv = vec2(v.x * 1.5, v.y * 2.8 + uT * 0.9); float n = texture2D(uN, uv).b, n2 = texture2D(uN, uv * 2.3 + 0.31).g, n3 = texture2D(uN, uv * 0.6 + 0.7).g; float fo = n * 0.5 + n2 * 0.32 + n3 * 0.18; float arm = 0.15 + q * 0.62 + (n3 - 0.5) * 0.05, wd = 0.035 + q * 0.13; float e = smoothstep(wd, 0.0, abs(x - arm)) * smoothstep(0.34 + q * 0.16, 0.52 + q * 0.14, fo); float in1 = smoothstep(arm, arm * 0.4, x) * smoothstep(0.5 + q * 0.1, 0.64 + q * 0.1, fo) * 0.75 * smoothstep(0.0, 0.8, a); float ring = smoothstep(0.075, 0.0, abs(length(vec2((v.x - 0.5) * 4.6, (v.y - 0.86) * 8.5 * 0.55)) - 0.52) - 0.05) * smoothstep(0.3, 0.55, fo) * 0.9; float f = max(max(e, in1) * smoothstep(0.0, 0.45, a) * smoothstep(0.95, 0.86, a) * uK, ring * (0.45 + 0.55 * uK)); gl_FragColor = vec4(vec3(0.95, 0.99, 1.0), f * 0.92);\n#include <colorspace_fragment>\n}' });
    const o = new T3.Mesh(new T3.PlaneGeometry(4.6, 8.5).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, -3.2), mt); o.renderOrder = 3; o.visible = false; o.frustumCulled = false; K.root.add(o); return o; })();

  const lid = new T3.Mesh(new T3.PlaneGeometry(16, 16).rotateX(-Math.PI / 2), new T3.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: true })); lid.renderOrder = 2.5; lid.visible = false; lid.frustumCulled = false; K.root.add(lid);
  // ---------- 灰、水花、风：一批小方片，一次画完 ----------
  const FX = (() => {
    const n = tier === 'high' ? 72 : tier === 'mid' ? 48 : 28, g = new T3.PlaneGeometry(1, 1), aP = new T3.InstancedBufferAttribute(new Float32Array(n * 4), 4), aC = new T3.InstancedBufferAttribute(new Float32Array(n * 4), 4), aV = new T3.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute('aP', aP); g.setAttribute('aC', aC); g.setAttribute('aV', aV);
    const mt = new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: 5, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 201,   // 画面的 alpha 里存着「这里要不要描边」，灰不许动它
      vertexShader: 'attribute vec4 aP; attribute vec4 aC; attribute vec4 aV; varying vec2 v; varying vec4 c; varying float k; void main(){ v = position.xy * 2.0; c = aC; k = aV.w; vec4 mv = viewMatrix * vec4(aP.xyz, 1.0); vec2 q = position.xy * aP.w; if (aV.w > 0.5) { vec2 d = (viewMatrix * vec4(aV.xyz, 0.0)).xy; float l = length(d); d = l > 0.001 ? d / l : vec2(1.0, 0.0); q = d * position.x * (aP.w + l) + vec2(-d.y, d.x) * position.y * 0.05; } mv.xy += q; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec2 v; varying vec4 c; varying float k; void main(){ float a; vec3 o = c.rgb; if (k > 0.5) { a = (1.0 - v.x * v.x) * (1.0 - smoothstep(0.3, 1.0, abs(v.y))); } else { float d = length(v); a = 1.0 - smoothstep(k < -0.5 ? 0.6 : 0.25, 1.0, d); o *= 0.86 + 0.18 * smoothstep(-0.7, 0.6, v.y - v.x * 0.4); } gl_FragColor = vec4(o, a * c.a);\n#include <colorspace_fragment>\n}' });
    const im = new T3.InstancedMesh(g, mt, n); im.frustumCulled = false; im.renderOrder = 4; im.visible = false; K.root.add(im);
    const L = Array.from({ length: n }, () => ({ on: 0 })); let at = 0; const col = new T3.Color(), cc = {}; const rgb = h => { if (!cc[h]) { col.set(h); cc[h] = [col.r, col.g, col.b]; } return cc[h]; };
    // o：{ x,y,z, vx,vy,vz, s 大小, gs 长大多快, life 秒, a 多不透明, c 颜色, g 往下掉多快, drag, line 1 = 一道道的风 }
    const add = o => { const p = L[at]; at = (at + 1) % n; p.on = 1; p.t = 0; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.s = o.s; p.gs = o.gs || 0; p.life = o.life; p.a = o.a; p.c = rgb(o.c); p.g = o.g || 0; p.dr = o.drag || 0; p.ln = o.line || 0; };
    const tick = dt => { let q = 0; for (let i = 0; i < n; i++) { const p = L[i]; if (!p.on) continue; p.t += dt; if (p.t >= p.life) { p.on = 0; continue; } const d = Math.exp(-p.dr * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.gs * dt; const u = p.t / p.life, a = p.a * Math.min(1, u * 8) * (1 - u) * (p.ln ? 1 : 1.25);
      const k = q * 4; aP.array[k] = p.x; aP.array[k + 1] = p.y; aP.array[k + 2] = p.z; aP.array[k + 3] = p.s; aC.array[k] = p.c[0]; aC.array[k + 1] = p.c[1]; aC.array[k + 2] = p.c[2]; aC.array[k + 3] = Math.min(1, a); aV.array[k] = p.ln ? p.vx * .16 : 0; aV.array[k + 1] = p.ln ? p.vy * .16 : 0; aV.array[k + 2] = p.ln ? p.vz * .16 : 0; aV.array[k + 3] = p.ln || (p.g ? -1 : 0); q++; }
      im.count = q; im.visible = q > 0; if (q) { aP.needsUpdate = aC.needsUpdate = aV.needsUpdate = true; } };
    return { add, tick, im, live: () => im.count };
  })();
  const dustCol = (x, z) => { const ck = ckAt(x, z), c = cellAt(x, z), sn = ck && ck.map.pal && ck.map.pal.snow; return sn ? '#f4f8fb' : c === '=' || c === 'S' || c === 'o' ? '#f1dfb4' : '#e6ecc0'; };
  function dust(n, x, y, z, sp, big) { if (P.quietFx) return; const wet = kindAt(x, z) === 0, c = wet ? '#f2fbff' : dustCol(x, z), al = c === '#e6ecc0' ? .5 : .8; for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = .45 + rnd() * .75; FX.add({ x: x + Math.cos(a) * .3 * big, y: y + .1, z: z + Math.sin(a) * .3 * big, vx: Math.cos(a) * sp * r, vz: Math.sin(a) * sp * r, vy: .4 + rnd() * .7, s: .24 * big * r, gs: 1.1 * big * r, life: .38 + rnd() * .34, a: al, c, drag: 3.2 }); } }
  function splash(n, x, y, z, sp, big) { if (P.quietFx) return; for (let i = 0; i < n; i++) { const a = rnd() * 6.28, r = .4 + rnd() * .8; FX.add({ x: x + Math.cos(a) * .4 * big, y: y + .05, z: z + Math.sin(a) * .4 * big, vx: Math.cos(a) * sp * r, vz: Math.sin(a) * sp * r, vy: (1.6 + rnd() * 2.2) * Math.sqrt(big), s: (.05 + rnd() * .09) * big, life: .4 + rnd() * .35, a: .95, c: i % 3 ? '#f3fbff' : '#bfe6f7', g: 8.5 }); } }

  // ---------- 主角的状态、操作 ----------
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };   // 自己的骰子：同样的输入走出来一模一样，好查
  const P = { mode: qs.get('mode') || 'run', x: +(qs.get('x') || 15.6), z: +(qs.get('z') || -13), y: 0, yaw: qs.get('yaw') != null ? +qs.get('yaw') : Math.PI, v: 0, vy: 0, tr: 0, bank: 0, pit: 0, slope: 0, alt: +(qs.get('alt') || 9), orb: 0, tilt: +(qs.get('tilt') || 0), zoom: +(qs.get('zoom') || 1), stay: false, auto: null, fs: 'air', ft: 0, wet: 0, acc: 0, gone: 0 };
  P.orb = qs.get('orb') != null ? +qs.get('orb') : wrapA(P.yaw + Math.PI);
  const key = {}, stick = { x: 0, y: 0, m: 0 }, btn = {}, still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); let lastDrag = -1e9, T = 0;
  // 键盘（电脑上试的时候用）：方向键 / WASD 走，空格 起飞 / 降落，F 骑上 / 下来，1–4 换伙伴，飞的时候 R 往上、C 往下，Q E 转镜头
  addEventListener('keydown', e => { if (!key[e.code]) { if (e.code === 'Space') sky(); if (e.code === 'KeyF') ride(); if (/^Digit[1-4]$/.test(e.code) && team[+e.code[5] - 1]) pick(team[+e.code[5] - 1].id); } key[e.code] = 1; if (/Arrow|Space/.test(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => { key[e.code] = 0; }); const letGo = () => { for (const k in key) key[k] = 0; for (const k in btn) btn[k] = 0; stickUp(); }; addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });

  // 屏幕上的东西：左边按哪里摇杆就出在哪里（手感抄游戏里的：死区 14、推满 46、手指滑远了跟着走）；右下两个大按钮；上面一排小头像换伙伴；右边空地方拖一下转镜头
  const css = document.createElement('style'); css.textContent = '#updn,#tip,.clean #modes.ow{display:none}#ow-joy{position:fixed;left:0;bottom:0;width:48%;height:72%;touch-action:none;z-index:2}'
    + '#stick.ow{left:calc(var(--l) + 34px);bottom:calc(var(--b) + 24px);width:124px;height:124px;border:3px solid rgba(255,255,255,.62);background:radial-gradient(circle,rgba(255,255,255,.30),rgba(255,255,255,.10));pointer-events:none;z-index:3;opacity:.72}#stick.ow.on{opacity:1}#stick.ow #knob{left:30px;top:30px;width:58px;height:58px;background:rgba(255,255,255,.88);box-shadow:0 2px 8px rgba(0,0,0,.22);will-change:transform}#stick.ow.soft #knob{background:#bfeee6}'
    + '#modes.ow{flex-direction:column;align-items:flex-end;gap:14px;z-index:4;pointer-events:none}#modes.ow .r{display:flex;gap:14px;pointer-events:auto}#modes.ow .big{width:88px;height:88px;border-radius:50%;padding:0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:18px;font-weight:700;line-height:1.1;background:rgba(255,255,255,.93);color:#17384f;box-shadow:0 3px 12px rgba(10,40,60,.28);transition:transform .12s,opacity .2s}#modes.ow .big svg{width:32px;height:32px}#modes.ow .big.dn,#modes.ow .pt.dn{transform:scale(.92)}#modes.ow [data-m=fly]{background:#ffd45c}#modes.ow .big[hidden]{display:none}'
    + '#modes.ow .pt{position:relative;width:50px;height:50px;min-width:0;min-height:0;border-radius:50%;padding:0;background:rgba(255,255,255,.80);border:3px solid transparent;box-sizing:border-box;box-shadow:0 1px 6px rgba(10,40,60,.22)}#modes.ow .r.ps{gap:8px}#modes.ow .pt img{width:40px;height:40px;object-fit:contain;display:block;margin:2px auto 0;pointer-events:none}#modes.ow .pt.on{border-color:#ffb300;background:#fff}#modes.ow .pt.hey{animation:owhey .7s ease-in-out 4}@keyframes owhey{50%{transform:scale(1.18);box-shadow:0 0 0 6px rgba(255,212,92,.9)}}'
    + '#ow-say{left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 196px);width:max-content;max-width:min(430px,calc(100% - 40px));box-sizing:border-box;background:rgba(18,48,74,.84);border-radius:16px;padding:10px 16px;font-size:17px;line-height:1.45;text-align:center;text-shadow:none;pointer-events:none;opacity:0;transition:opacity .25s;z-index:5}#ow-say.on{opacity:1}@media (orientation:landscape) and (max-height:600px){#ow-say{top:calc(env(safe-area-inset-top,0px) + 84px)}#modes.ow .big{width:80px;height:80px;font-size:17px}#modes.ow{gap:10px}}'; document.head.appendChild(css);
  const SVG = d => '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>', ICO = { up: SVG('<path d="M16 21V6M9 12l7-7 7 7"/><path d="M4 22c4 5 8 5 12 1 4 4 8 4 12-1"/>'), down: SVG('<path d="M16 5v14M9 13l7 7 7-7"/><path d="M5 27h22"/>'), on: SVG('<circle cx="16" cy="8" r="4"/><path d="M6 24c2-8 18-8 20 0M16 13v5"/><path d="M8 28v-3M24 28v-3"/>'), off: SVG('<circle cx="16" cy="7" r="4"/><path d="M16 12v8M16 20l-5 7M16 20l5 7M10 15l6-1 6 1"/>') };
  const joy = document.createElement('div'); joy.id = 'ow-joy'; joy.className = 'hud'; document.body.appendChild(joy); const say0 = document.createElement('div'); say0.id = 'ow-say'; say0.className = 'hud'; document.body.appendChild(say0);
  const base = $('#stick'), knob = $('#knob'), box = $('#modes'); base.classList.add('ow'); box.classList.add('ow'); box.innerHTML = '<div class="r ps"></div><div class="r"><button class="big" data-m="ride"></button><button class="big" data-m="fly"></button></div>'; $('#updn').hidden = true;
  const bRide = box.querySelector('[data-m=ride]'), bFly = box.querySelector('[data-m=fly]'), row = box.querySelector('.ps');
  const J = { id: null, x: 0, y: 0 };
  joy.addEventListener('pointerdown', e => { if (J.id !== null) return; e.preventDefault(); J.id = e.pointerId; try { joy.setPointerCapture(J.id); } catch (er) { /* 忽略 */ } J.x = e.clientX; J.y = e.clientY; put(); base.classList.add('on'); });
  const put = () => { base.style.left = J.x - 62 + 'px'; base.style.top = J.y - 62 + 'px'; base.style.bottom = 'auto'; };
  joy.addEventListener('pointermove', e => { if (e.pointerId !== J.id) return; let dx = e.clientX - J.x, dy = e.clientY - J.y; const d = Math.hypot(dx, dy), R1 = 46; stick.m = d >= 14 ? clamp((d - 14) / (R1 - 14), .01, 1) : 0; stick.x = d && stick.m ? dx / d * stick.m : 0; stick.y = d && stick.m ? dy / d * stick.m : 0;
    if (d > R1 + 22) { const k = 1 - (R1 + 22) / d; J.x += dx * k; J.y += dy * k; put(); } if (d > R1) { dx *= R1 / d; dy *= R1 / d; } knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)'; base.classList.toggle('soft', stick.m > 0 && stick.m < .45); });
  function stickUp() { J.id = null; stick.x = stick.y = stick.m = 0; base.classList.remove('on', 'soft'); base.style.left = base.style.top = base.style.bottom = knob.style.transform = ''; }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => joy.addEventListener(n, e => { if (e.pointerId === J.id) stickUp(); })); joy.addEventListener('contextmenu', e => e.preventDefault());
  { let id = null, px = 0, py = 0, mv = 0, t0 = 0, tap = -1e9; view.style.touchAction = 'none'; view.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; px = e.clientX; py = e.clientY; mv = 0; t0 = e.timeStamp; try { view.setPointerCapture(id); } catch (er) { /* 忽略 */ } });
    view.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - px, dy = e.clientY - py; mv += Math.abs(dx) + Math.abs(dy); if (mv > 6) { P.orb = wrapA(P.orb - dx * .0075); P.tilt = clamp(P.tilt + dy * .004, -.22, .75); lastDrag = T; } px = e.clientX; py = e.clientY; });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => view.addEventListener(n, e => { if (e.pointerId !== id) return; id = null; if (n === 'pointerup' && mv < 8 && e.timeStamp - t0 < 300) { if (e.timeStamp - tap < 380) { C.back = 1; lastDrag = -1e9; P.tilt = 0; tap = -1e9; } else tap = e.timeStamp; } }));   // 轻点两下：镜头回到身后
    addEventListener('wheel', e => { P.zoom = clamp(P.zoom * (1 + e.deltaY * .001), .5, 3); }, { passive: true }); }
  const hit = (el, fn) => { el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('dn'); }); el.addEventListener('pointerup', e => { if (el.classList.contains('dn')) { el.classList.remove('dn'); fn(); } }); ['pointercancel', 'pointerleave'].forEach(n => el.addEventListener(n, () => el.classList.remove('dn'))); };
  hit(bRide, () => ride()); hit(bFly, () => sky());
  // 一句话：同一件事隔 5 秒才再说一遍
  const said = {}; let sayT = 0, plainCk = null; function say(k, s, hey) { if (said[k] > T - 5) return; said[k] = T; P.said = k; say0.textContent = s; say0.classList.add('on'); sayT = T + 3.4; if (hey) row.querySelectorAll('.pt').forEach((b, i) => { if (team[i] && can(team[i], hey)) { b.classList.remove('hey'); void b.offsetWidth; b.classList.add('hey'); } }); }
  let uiKey = '';
  function ui() {
    if (sayT && T > sayT) { sayT = 0; say0.classList.remove('on'); }
    const fly = P.mode === 'fly', a = P.hop || fly || P.mode === 'swim' ? '' : P.mode === 'walk' ? 'on' : 'off', b = fly ? (P.fs === 'land' ? 'up2' : 'down') : 'up', k = a + b + (cur && cur.id); if (k === uiKey) return; uiKey = k;
    bRide.hidden = !a; if (a) bRide.innerHTML = ICO[a] + (a === 'on' ? '骑上' : '下来'); bFly.innerHTML = (b === 'down' ? ICO.down : ICO.up) + (b === 'down' ? '降落' : b === 'up2' ? '接着飞' : '起飞'); bFly.style.fontSize = b === 'up2' ? '16px' : '';
    row.querySelectorAll('.pt').forEach((q, i) => q.classList.toggle('on', team[i] === cur && P.mode !== 'walk'));
  }

  // ---------- 骑上 / 下来、起飞 / 降落、换伙伴 ----------
  const swimmers = () => team.filter(t => can(t, 'swim')).map(t => NAME(t.id)).join('、');
  function poof(x, y, z, h) { if (P.quietFx) return; const nr = clamp((Math.hypot(x - C.px, z - C.pz) - 1.5) / 4, .3, 1); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28 + rnd(), r = .3 + rnd() * .5; FX.add({ x: x + Math.cos(a) * r, y: y + h * (.15 + rnd() * .8), z: z + Math.sin(a) * r, vx: Math.cos(a) * (1 + rnd()), vz: Math.sin(a) * (1 + rnd()), vy: .3 + rnd(), s: (.55 + rnd() * .35) * nr, gs: 1.5 * nr, life: .34 + rnd() * .22, a: .95 * nr, c: i % 3 ? '#ffffff' : '#e8f4ff', drag: 3 }); } }
  function show(mt) { if (P.old && P.old !== mt) { P.old.g.visible = false; P.old = null; } for (const t of team) t.g.visible = t === mt; }
  function ride() {
    if (P.hop || P.stay || !cur) return; if (P.mode === 'fly') return; if (P.mode === 'swim') return say('swimoff', '在海里下不来，先游到岸边。');
    if (P.mode === 'walk') { let mt = can(cur, 'run') ? cur : who('run'); if (!mt) return; const near = P.old === mt && mt.g.visible && Math.hypot(P.ox - P.x, P.oz - P.z) < 3.2; if (!near) { const s = beside([[P.yaw + .9, 1.3], [P.yaw - .9, 1.3], [P.yaw + 2.2, 1.2], [P.yaw - 2.2, 1.2], [P.yaw + Math.PI, 1.3]], .45)[0] || [P.x, P.z]; P.ox = s[0]; P.oz = s[1]; mt.g.position.set(s[0], groundAt(s[0], s[1], true), s[1]); mt.g.rotation.set(0, P.yaw, 0); P.oyaw = P.yaw; mt.S.sqv += 3; poof(s[0], mt.g.position.y, s[1], mt.w.seatY); }
      show(mt); P.old = null; cur = mt; linkMounts(); P.hop = { k: 'on', t: 0, d: .42, x: P.x, y: P.y, z: P.z, yaw: P.yaw, tx: P.ox, tz: P.oz, tyaw: P.oyaw }; P.v = 0; return; }
    // 从右边下还是左边下：哪边下来以后不被坐骑挡住（从镜头看偏得开）就从哪边，差不多就右边
    const o0 = Math.sin(P.orb), o1 = Math.cos(P.orb), sd = beside([[P.yaw + Math.PI / 2, 1.05], [P.yaw - Math.PI / 2, 1.05]], TUNE.boy).map(f => ({ f, w: Math.abs((f[0] - P.x) * o1 - (f[1] - P.z) * o0) })), bk = sd.length ? null : beside([[P.yaw + 2.4, 1.15], [P.yaw - 2.4, 1.15], [P.yaw + Math.PI, 1.3]], TUNE.boy)[0], s = sd.length ? sd[sd[1] && sd[1].w > sd[0].w + .25 ? 1 : 0].f : bk || [P.x, P.z];
    if (sd.length || bk) { const n = P.nose || 0, bx = P.x - Math.sin(P.yaw) * n, bz = P.z - Math.cos(P.yaw) * n, f = clearAt(bx, bz, TUNE.body, false); P.old = cur; P.ox = f ? bx : P.x; P.oz = f ? bz : P.z; } else { poof(P.x, P.y, P.z, cur.w.seatY); show(null); }   // 四面都是墙：就在原地下来，坐骑先回去
     P.oyaw = P.yaw; P.hop = { k: 'off', t: 0, d: .42, x: P.x, y: P.y + cur.w.seatY, z: P.z, yaw: P.yaw, tx: s[0], tz: s[1], tyaw: P.yaw }; P.v = 0; P.mode = 'walk'; P.nose = 0; seat(false);
  }
  // 身边能站的地方：want = [往哪个方向, 多远]…，照顺序试；从脚下一直走过去都不碰墙、不下水才算。
  // 以前是「离那儿最近的空格」，篱笆、房子旁边会落到墙那头，或者落进走不出来的小空当里
  function beside(want, r) { return want.map(([a, d]) => { const dx = Math.sin(a), dz = Math.cos(a); for (let s = .15; s < d + .15; s += .15) { const q = Math.min(s, d); if (!clearAt(P.x + dx * q, P.z + dz * q, r, false)) return null; } return [P.x + dx * d, P.z + dz * d]; }).filter(Boolean); }
  function takeoff() { const mt = who('fly'); if (!mt) return; if (P.mode === 'walk') { P.old = null; } const was = P.mode, w = P.mode === 'swim'; if (mt !== cur || was === 'walk') { cur = mt; linkMounts(); mt.S.spread = 0; poof(P.x, P.y, P.z, mt.top * .7); } P.hop = null; P.mode = 'fly'; P.fs = 'up'; P.ft = 0; sayT = Math.min(sayT, T); P.vy = 1; P.y = Math.max(P.y, groundAt(P.x, P.z, true)); P.tr *= .5; P.land = null; show(mt); seat(true); mt.S.sqv += 5; if (w) splash(14, P.x, P.y, P.z, 2.4, 1.2); else dust(12, P.x, P.y, P.z, 3, 1.25); }
  function sky() { if (P.stay) return; if (P.hop) return; if (P.mode !== 'fly') return takeoff(); if (P.fs === 'land') { P.fs = 'up'; P.ft = .45; P.land = null; return; } if (P.fs === 'up' && P.ft < .5) return; land(); }
  // 找离得最近的能站的地方：从前面一点开始往外一圈圈找，正后面的稍微吃亏一点（掉头要绕）
  function landSpot(x, z, yaw, y) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), hgt = Math.max(0, y - Math.max(0, hardAt(x, z))), ah = clamp(hgt * 1.1 + 3, 4, 26), ax = x + fx * ah, az = z + fz * ah, ci = Math.floor(ax - X0), cj = Math.floor(az - Z0); let best = -1, bc = 1e9;
    for (let r = 0; r < Math.max(W, H); r++) { if (best >= 0 && r > bc + 1) break; for (let j = cj - r; j <= cj + r; j++) { if (j < 0 || j >= H) continue; const st = Math.abs(j - cj) === r ? 1 : 2 * r || 1; for (let i = ci - r; i <= ci + r; i += st) { if (i < 0 || i >= W || !LAND_OK[j * W + i]) continue; const px = X0 + i + .5, pz = Z0 + j + .5, d = Math.hypot(px - ax, pz - az), dx = px - x, dz = pz - z, back = Math.max(0, -(dx * fx + dz * fz)), c = d + back * .6 + (busyAt(px, pz) ? 12 : 0); if (c < bc) { bc = c; best = j * W + i; } } } }
    if (best < 0) return null; const i = best % W, j = (best - i) / W; return { x: X0 + i + .5, z: Z0 + j + .5, y: 0, d: bc };
  }
  function busyAt(x, z) { const ck = ckAt(x, z); if (ck) for (const s of ck.people) if (Math.abs(s.wx - x) < 1.3 && Math.abs(s.wz - z) < 1.3) return true; return false; }
  // 下面是一大片水，最近的岸又不近：直接落到水上，换会游的那只来接着（游得最快的那只）
  const SEA_R = 2, NEAR_SHORE = 9, bestSwim = () => (can(cur, 'swim') ? cur : team.filter(t => can(t, 'swim')).sort((a, b) => b.can.swim - a.can.swim)[0] || null);
  function seaSpot() {
    if (!bestSwim()) return null; const ah = clamp(P.y * 1.1 + 3, 4, 26), fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    for (const k of [1, .6, 1.5]) { const x = P.x + fx * ah * k, z = P.z + fz * ah * k, i = Math.floor(x - X0), j = Math.floor(z - Z0); let ok = i > 14 && j > 14 && i < W - 15 && j < H - 15; for (let b = -SEA_R; b <= SEA_R && ok; b++) for (let a = -SEA_R; a <= SEA_R; a++) if (KIND[(j + b) * W + i + a] !== 0) { ok = false; break; } if (ok) return { x, z, y: waterAt(x, z) || 0, sea: 1 }; }
    return null;
  }
  function land() { const s = landSpot(P.x, P.z, P.yaw, P.y), w = !s || s.d > NEAR_SHORE ? seaSpot() : null, L = w || s; if (!L) return; if (!w) L.y = groundAt(L.x, L.z, true); P.land = L; P.fs = 'land'; P.ft = 0; if (!w && Math.hypot(L.x - P.x, L.z - P.z) > 30) say('far', '下面不能站，带你去最近的岸边。'); }
  function touch() { const im = clamp(-P.vy, 1, 7), at = P.land;
    if (at && at.sea) { const mt = bestSwim(), was = cur; P.y = at.y; P.vy = 0; P.land = null; cur = mt; linkMounts(); P.mode = 'swim'; P.gone = .35; P.v = Math.min(P.v, 4); show(mt); seat(true); mt.S.sqv += 1.6 + im * .5; splash(24, P.x, P.y, P.z, 2.2 + im * .2, 1.3); if (mt !== was) { poof(P.x, P.y, P.z, mt.top * .7); say('sealand', NAME(mt.id) + '来接你了。往前推，就能游。'); } C.kick = Math.min(.08, im * .01); return; }
    P.y = groundAt(P.x, P.z, true); P.vy = 0; P.land = null; const mt = can(cur, 'run') ? cur : who('run'); if (mt) cur = mt; linkMounts(); P.mode = mt ? 'run' : 'walk'; P.v = Math.min(P.v, 4); show(mt); seat(!!mt); if (mt) mt.S.sqv += 1.2 + im * .55; dust(12, P.x, P.y, P.z, 2.6, 1.2); C.kick = Math.min(.10, im * .012); }
  function pick(id) {
    const mt = team.find(t => t.id === id); if (!mt || P.hop || P.stay) return; if (P.mode === 'fly') { if (mt !== cur) say('airpick', '先降落，再换伙伴。'); return; }
    if (P.mode === 'walk') { cur = mt; linkMounts(); P.old = P.old === mt ? mt : null; return ride(); }
    if (mt === cur) return; if (P.mode === 'swim' && !can(mt, 'swim')) return say('seapick' + id, can(mt, 'fly') ? NAME(id) + '不会游泳，点「起飞」就能骑它。' : NAME(id) + '不会游泳，到岸上再换。');
    if (P.mode === 'run' && !can(mt, 'run')) return; cur = mt; linkMounts(); show(mt); seat(true); mt.S.sqv += 4; mt.S.sq = .12; poof(P.x, P.y, P.z, mt.top * .7); if (P.mode === 'swim') splash(10, P.x, P.y, P.z, 2.2, 1.1);
  }
  // 人坐上去 / 站到地上
  function seat(on) { if (!boy) return; if (boy.root.parent) boy.root.parent.remove(boy.root); boy.root.position.set(0, 0, 0); boy.root.rotation.set(0, 0, 0); if (on && cur) cur.pit.add(boy.root); else { K.root.add(boy.root); boy.set({ yaw: P.hop ? P.hop.yaw : P.yaw, snap: true }); } }
  // 给别的工具用的：直接换到某种样子（silent = 当场就是，不演）
  function setMode(md, silent) {
    if (!team.length) { P.mode = md; return; }
    if (!silent) { if (md === 'fly') { if (P.mode !== 'fly') takeoff(); } else if (md === 'walk') { if (P.mode === 'run') ride(); } else if (P.mode === 'fly') { if (P.fs !== 'land') land(); } else { const mt = who(md); if (mt) { if (P.mode === 'walk') { cur = mt; ride(); } else pick(mt.id); } } return; }
    P.hop = null; P.land = null; P.mode = md; P.vy = 0; const mt = md === 'walk' ? null : who(md); if (mt) cur = mt; linkMounts(); P.old = null; show(mt); seat(!!mt); if (md === 'fly') { P.y = P.alt; P.fs = 'air'; mt.S.spread = 1; } else { const wl = waterAt(P.x, P.z); P.y = md === 'swim' ? wl || 0 : groundAt(P.x, P.z, true); P.wet = md === 'swim' ? 1 : 0; } C.init = true; uiKey = '';
  }

  // ---------- 碰撞：一个圆在格子里走 ----------
  const EDGE = 6; let cx1 = 0, cz1 = 0, hitK = 0;   // hitK：这一下碰到了什么（1 墙、2 水、4 地图边）
  const wall = (i, j, sw) => { if (i < EDGE || j < EDGE || i >= W - EDGE || j >= H - EDGE) return 4; const k = KIND[j * W + i]; return k === 2 ? 1 : k === 0 && !sw ? 2 : 0; };
  const ORDER = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  function pushOut(r, sw) {
    for (let it = 0; it < 4; it++) { let any = false; const ci = Math.floor(cx1 - X0), cj = Math.floor(cz1 - Z0);
      for (const [a, b] of ORDER) { const i = ci + a, j = cj + b, w = wall(i, j, sw); if (!w) continue; const x0 = X0 + i, z0 = Z0 + j, px = clamp(cx1, x0, x0 + 1), pz = clamp(cz1, z0, z0 + 1), dx = cx1 - px, dz = cz1 - pz, d2 = dx * dx + dz * dz; if (d2 >= r * r - 1e-9) continue; any = true; hitK |= w;
        if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (r - d) / d; cx1 += dx * k; cz1 += dz * k; }
        else { let bd = 9, bx = 0, bz = 0; const t = [[cx1 - x0 + r, -1, 0], [x0 + 1 - cx1 + r, 1, 0], [cz1 - z0 + r, 0, -1], [z0 + 1 - cz1 + r, 0, 1]]; for (const [d, ax, az] of t) if (d < bd && !wall(i + ax, j + az, sw)) { bd = d; bx = ax; bz = az; } if (bd < 9) { cx1 += bx * bd; cz1 += bz * bd; } } }
      if (!any) return true; }
    return false;
  }
  const clearAt = (x, z, r, sw) => { const ci = Math.floor(x - X0), cj = Math.floor(z - Z0); for (const [a, b] of ORDER) { if (!wall(ci + a, cj + b, sw)) continue; const x0 = X0 + ci + a, z0 = Z0 + cj + b, dx = x - clamp(x, x0, x0 + 1), dz = z - clamp(z, z0, z0 + 1); if (dx * dx + dz * dz < r * r - .02) return false; } return true; };
  // 离 (x, z) 最近的、放得下半径 r 的地方
  function free(x, z, r, sw) { const ci = Math.floor(x - X0), cj = Math.floor(z - Z0); if (clearAt(x, z, r, sw)) return [x, z]; let b = null, bd = 1e9; for (let q = 0; q < 60 && (!b || q <= bd + 1); q++) for (let j = cj - q; j <= cj + q; j++) for (let i = ci - q; i <= ci + q; i += Math.abs(j - cj) === q ? 1 : 2 * q || 1) { if (wall(i, j, sw)) continue; const px = X0 + i + .5, pz = Z0 + j + .5, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; b = [px, pz]; } } return b || [14.9, 13.2]; }
  // 同上，但是只要从脚下一格一格连着走得到的（不会一下子挪到墙那头去）
  function walkOut(x, z, r, sw) {
    const i0 = Math.floor(x - X0), j0 = Math.floor(z - Z0), seen = new Set([j0 * W + i0]), q = [[i0, j0]]; let b = null, bd = 1e9; if (wall(i0, j0, sw)) return null;
    for (let h = 0; h < q.length && h < 120; h++) { const [i, j] = q[h], px = X0 + i + .5, pz = Z0 + j + .5, d = Math.hypot(px - x, pz - z); if (d < bd && clearAt(px, pz, r, sw)) { bd = d; b = [px, pz]; } for (const [a, c] of N4) { const k = (j + c) * W + i + a; if (seen.has(k) || wall(i + a, j + c, sw)) continue; seen.add(k); q.push([i + a, j + c]); } }
    return b;
  }
  // 走 (dx, dz)：分小步，碰到就贴着滑；人（岛民）轻轻让开，顶着不走半秒就让你过去
  let ghost = 0;
  function walkTo(dx, dz, r, sw, dt) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .2)); hitK = 0; let man = false; const ck = ckAt(P.x, P.z), pet = P.old && P.mode === 'walk' && P.old.g.visible;
    for (let i = 0; i < n; i++) { const ox = P.x, oz = P.z; cx1 = ox + dx / n; cz1 = oz + dz / n;
      if (ck && ck.people.length && ghost < .5) for (const s of ck.people) { const ex = cx1 - s.wx, ez = cz1 - s.wz, rr2 = r + .28, d = ex * ex + ez * ez; if (d < rr2 * rr2 && d > 1e-6) { const q = Math.sqrt(d), k = (rr2 - q) / q; cx1 += ex * k; cz1 += ez * k; man = true; } }
      if (pet && ghost < .5) { const ex = cx1 - P.ox, ez = cz1 - P.oz, d = Math.hypot(ex, ez); if (d < .8 && d > 1e-4) { cx1 += ex * (.8 - d) / d; cz1 += ez * (.8 - d) / d; man = true; } }
      if (!pushOut(r, sw) && !clearAt(cx1, cz1, r * .8, sw)) { cx1 = ox; cz1 = oz; } P.x = cx1; P.z = cz1; }
    ghost = man ? ghost + dt : Math.max(0, ghost - dt * 2); return hitK;
  }

  // ---------- 走一步（不画） ----------
  const cs = { a: 0, h: 0 }; let latch = null, puffT = 0, wind = 0;
  function readStick() {
    let ix = stick.x + (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), iy = stick.y + (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); if (P.auto) { ix = P.auto[0]; iy = P.auto[1]; } const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; } cs.x = ix; cs.y = iy; cs.m = Math.min(1, l);
  }
  function step(dt) {
    T += dt; readStick(); if (key.KeyQ) { P.orb = wrapA(P.orb + dt * 1.6); lastDrag = T; } if (key.KeyE) { P.orb = wrapA(P.orb - dt * 1.6); lastDrag = T; }
    const v0 = P.v; if (P.hop) stepHop(dt); else if (P.stay) { if (P.fake) P.v = SPEED[P.mode] * P.fake; if (P.mode !== 'fly') { const wl = waterAt(P.x, P.z); P.y = P.mode === 'swim' ? wl || 0 : groundAt(P.x, P.z, true); P.wet = P.mode === 'swim' ? 1 : 0; } } else if (P.mode === 'fly') stepFly(dt); else stepGround(dt);
    P.acc += (clamp((P.v - v0) / dt / 13, -1.2, 1.2) - P.acc) * (1 - Math.exp(-dt * 12)); P.alt = P.y;
    if (P.old && P.mode === 'walk' && !P.hop && (Math.hypot(P.ox - P.x, P.oz - P.z) > 11 || P.v > 1 && Math.hypot(P.ox - C.px, P.oz - C.pz) < 2.9 || blocks())) { poof(P.ox, P.old.g.position.y, P.oz, P.old.w.seatY); P.old.g.visible = false; P.old = null; }
  }
  function stepHop(dt) {
    const h = P.hop; h.t += dt; const u = clamp(h.t / h.d, 0, 1), e = u * u * (3 - 2 * u), ty = h.k === 'on' ? groundAt(h.tx, h.tz, true) + cur.w.seatY : groundAt(h.tx, h.tz, true); P.hx = lerp(h.x, h.tx, e); P.hz = lerp(h.z, h.tz, e); P.hy = lerp(h.y, ty, e) + 4 * u * (1 - u) * .55; P.hyaw = h.yaw + wrapA(h.tyaw - h.yaw) * e;
    if (h.k === 'off') { P.x = P.hx; P.z = P.hz; P.yaw = P.hyaw; P.y = groundAt(P.x, P.z, true); } else if (u > .5) { P.x = lerp(h.x, h.tx, (e - .5) * 2); P.z = lerp(h.z, h.tz, (e - .5) * 2); }
    if (u >= 1) { P.hop = null; P.x = h.tx; P.z = h.tz; P.yaw = h.tyaw; P.y = groundAt(P.x, P.z, true); if (h.k === 'on') { P.mode = 'run'; seat(true); cur.S.sqv += 4.2; dust(5, P.x, P.y, P.z, 1.2, .9); } else dust(4, P.x, P.y, P.z, 1, .7); }
  }
  // 摇杆的「上」= 镜头看过去的方向。往下拉 = 掉头：记住掉头以后该朝哪边，镜头绕到身后的这段时间里不跟着变（不然会一直打转）
  function stickYaw() {
    const a = Math.atan2(cs.x, -cs.y), so = Math.sin(P.orb), co = Math.cos(P.orb), h = Math.atan2(co * cs.x + so * cs.y, -so * cs.x + co * cs.y); if (cs.m < .05) { latch = null; return P.yaw; }
    if (latch == null) { if (Math.abs(a) > 2.25) latch = h; } else if (Math.abs(a) < 1.9) latch = null; return latch != null ? latch : h;
  }
  function stepGround(dt) {
    const md = P.mode, on = md !== 'walk', mt = on ? cur : null, sw = on && can(mt, 'swim'), F1 = on ? mt.can[md] || 1 : 1, top = SPEED[md] * F1, r = on ? TUNE.body : TUNE.boy, H1 = TUNE[md];
    const want = stickYaw(), err = wrapA(want - P.yaw), sp = top > 0 ? P.v / top : 0, mx = lerp(H1.turn[0], H1.turn[1], clamp(sp, 0, 1)), tr = cs.m < .05 ? 0 : clamp(err * H1.snap, -mx, mx);
    P.tr += (tr - P.tr) * (1 - Math.exp(-dt * H1.ease)); P.yaw = wrapA(P.yaw + P.tr * dt);
    const tv = cs.m < .05 ? 0 : top * lerp(.28, 1, cs.m) * lerp(1, .42, sstep(.7, 2.5, Math.abs(err)));
    if (P.v < tv) P.v = Math.min(tv, P.v + H1.acc * (.45 + .55 * Math.min(1, P.v / 2.5)) * dt); else P.v = Math.max(tv, P.v - H1.dec * dt);
    const ox = P.x, oz = P.z, st = P.v * dt; let hk = 0; if (st > 1e-5) hk = walkTo(Math.sin(P.yaw) * st, Math.cos(P.yaw) * st, r, sw, dt); else if (!clearAt(P.x, P.z, r, sw)) { cx1 = P.x; cz1 = P.z; pushOut(r, sw); P.x = cx1; P.z = cz1; if (!clearAt(P.x, P.z, r * .7, sw)) { const f = walkOut(P.x, P.z, r, sw) || free(P.x, P.z, r, sw); P.x = f[0]; P.z = f[1]; } }
    const real = Math.hypot(P.x - ox, P.z - oz) / dt; if (hk) P.v = Math.min(P.v, real + 1.6 + 6 * dt); P.real = real;
    // 只有出发的两座岛是搭全的，别的岛只有远看的样子（没有草、花、人）：第一次上去说一声，免得以为是坏了
    if (md !== 'swim') { const ck = ckAt(P.x, P.z); if (ck && ck.far && ck !== plainCk) { plainCk = ck; say('plain', '这座岛先搭了个样子，花草和人还没放。'); } }
    if (hk & 4) say('edge', '再往外没有地图了，往回走吧。'); else if (hk & 2 && cs.m > .4) say('shore', on ? NAME(mt.id) + '不会游泳。换' + swimmers() + '，就能下海。' : '水太深了。骑上' + swimmers() + '，就能下海。', 'swim');
    // 水和岸
    const k = kindAt(P.x, P.z), wl = k === 0 ? waterAt(P.x, P.z) : null, gy = groundAt(P.x, P.z, true); P.gone = Math.max(0, P.gone - dt);
    if (on && k === 0 && md === 'run' && P.gone <= 0) { P.mode = 'swim'; P.gone = .35; splash(P.v > 4 ? 16 : 8, P.x, wl || 0, P.z, 1.2 + P.v * .28, 1.15); P.v *= .72; mt.S.sqv += 2.5; }
    else if (on && k !== 0 && md === 'swim' && P.gone <= 0) { P.mode = 'run'; P.gone = .35; mt.S.sqv -= 1.6; splash(6, P.x, 0, P.z, 1.4, .9); }
    P.wet += ((P.mode === 'swim' ? 1 : 0) - P.wet) * (1 - Math.exp(-dt * 7)); const fl = P.mode === 'swim' ? (wl == null ? gy : wl) : k === 0 ? Math.max(gy, wl || 0) : gy;
    // 高低：上坡贴着走；脚下突然矮了一截就真的跳下去，落地压一下、扬一点灰
    if (P.y > fl + .3 || P.vy < 0 && P.y > fl) { P.vy -= 24 * dt; P.y += P.vy * dt; if (P.y <= fl) { const im = -P.vy; P.y = fl; P.vy = 0; if (im > 2.2) { if (mt) mt.S.sqv += im * .55; if (P.mode !== 'swim') dust(im > 4 ? 9 : 5, P.x, fl, P.z, 1.8, 1); } } } else { P.vy = 0; P.y += (fl - P.y) * (1 - Math.exp(-dt * 17)); }
    let sl = 0; if (P.mode !== 'swim') { const l = on ? .55 : .3, sx = Math.sin(P.yaw) * l, sz = Math.cos(P.yaw) * l, a = kindAt(P.x + sx, P.z + sz), b = kindAt(P.x - sx, P.z - sz); if (a !== 2 && b !== 2 && a && b) sl = Math.atan2(groundAt(P.x + sx, P.z + sz, true) - groundAt(P.x - sx, P.z - sz, true), l * 2); }
    P.slope += (clamp(sl, -.42, .42) * (on ? 1 : 0) - P.slope) * (1 - Math.exp(-dt * 9)); P.bank += (clamp(-P.tr * (P.mode === 'swim' ? .10 : .115) * clamp(P.v / 5, 0, 1), -.34, .34) - P.bank) * (1 - Math.exp(-dt * 7)); P.pit += (0 - P.pit) * (1 - Math.exp(-dt * 6));
    if (P.mode === 'run' && P.v > 6) { puffT -= dt * P.v; if (puffT <= 0) { puffT = 3.2; const bx = P.x - Math.sin(P.yaw) * .7, bz = P.z - Math.cos(P.yaw) * .7; dust(3, bx, P.y, bz, .9, .85); } } if (P.mode === 'swim' && P.v > 3) { puffT -= dt * P.v; if (puffT <= 0) { puffT = 2.6; const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), s = rnd() < .5 ? 1 : -1; splash(2, P.x + fx * .7 + fz * .45 * s, P.y, P.z + fz * .7 - fx * .45 * s, .9, .7); } }
  }
  // 前面这一路最高的东西：身子两边也看一眼。返回要不撞上得用多快的速度往上（格/秒）
  function needUp(y, v, clr) {
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); let up = -99; for (let s = 0; s <= 11; s++) { const d = s * Math.max(.5, v * .13); for (let q = -1; q <= 1; q++) { const x = P.x + fx * d + fz * q * .8, z = P.z + fz * d - fx * q * .8, h = topAt(x, z) + clr - y, t = Math.max(.16, d / Math.max(2, v)); up = Math.max(up, h / t); } } return up;
  }
  function stepFly(dt) {
    const Y = TUNE.fly, A = 1 - Math.exp(-dt * Y.ease); P.ft += dt; let tv = SPEED.fly, tr = 0, ty = 0, clr = Y.clear, up = 0; const ground = Math.max(topAt(P.x, P.z), 0), gy = Math.max(groundAt(P.x, P.z, true), waterAt(P.x, P.z) || -9);
    up = clamp(-cs.y + (key.KeyR || btn.up ? 1 : 0) - (key.KeyC || key.ShiftLeft || btn.down ? 1 : 0), -1, 1);
    if (P.fs === 'land') return stepLand(dt);
    if (P.fs === 'up') { ty = Y.rise; tv = Math.max(P.v, lerp(3, SPEED.fly, sstep(.15, 1.4, P.ft))); up = Math.max(up, 0); if (P.ft > .5 && P.y > ground + 4.5 || P.ft > 2.6) P.fs = 'air'; } else { ty = up > 0 ? up * Y.up : up * Y.down; if (up < 0) tv = lerp(SPEED.fly, SPEED.dive, -up); else tv = lerp(SPEED.fly, SPEED.climb, up); }
    tr = -cs.x * Math.abs(cs.x) * .4 * Y.turn - cs.x * .6 * Y.turn;
    // 快到地图边上了：自己慢慢弯回来
    { const ex = P.x < X0 + 26 ? 1 : P.x > X0 + W - 26 ? -1 : 0, ez = P.z < Z0 + 26 ? 1 : P.z > Z0 + H - 26 ? -1 : 0; if (ex || ez) { const e = wrapA(Math.atan2(ex, ez) - P.yaw); if (Math.abs(e) > 1.1) { const dp = Math.max(ex > 0 ? X0 + 26 - P.x : ex < 0 ? P.x - X0 - W + 26 : 0, ez > 0 ? Z0 + 26 - P.z : ez < 0 ? P.z - Z0 - H + 26 : 0); tr = lerp(tr, Math.sign(e) * Y.turn, sstep(0, 10, dp)); say('edge', '再往外没有地图了，带你飞回来。'); } } }
    if (P.y > Y.ceil - 7) ty = Math.min(ty, (Y.ceil - P.y) * .9); const nu = needUp(P.y, P.v, clr); if (nu > ty) { ty = Math.min(nu, 11); if (nu > 9) tv = Math.min(tv, Math.max(2.5, P.v * 9 / nu)); }
    P.tr += (tr - P.tr) * A; P.yaw = wrapA(P.yaw + P.tr * dt); P.vy += (ty - P.vy) * (1 - Math.exp(-dt * (nu > P.vy ? 7 : 3))); P.v += clamp(tv - P.v, -(nu > 9 ? 26 : 9) * dt, Y.acc * dt);
    P.x = clamp(P.x + Math.sin(P.yaw) * P.v * dt, X0 + 5, X0 + W - 5); P.z = clamp(P.z + Math.cos(P.yaw) * P.v * dt, Z0 + 5, Z0 + H - 5); P.y += P.vy * dt; const fl = topAt(P.x, P.z) + .55; if (P.y < fl) { P.y = Math.min(fl, P.y + 16 * dt); P.vy = Math.max(P.vy, 2.5); if (P.y < fl - 1.4) P.y = fl - 1.4; }
    tail(dt, up, gy);
  }
  // 降落：自己拐过去、慢慢降下来，快到地面扇着翅膀刹住
  function stepLand(dt) {
    const Y = TUNE.fly, L = P.land, dx = L.x - P.x, dz = L.z - P.z, d = Math.hypot(dx, dz), err = d > .3 ? wrapA(Math.atan2(dx, dz) - P.yaw) : 0, h = P.y - L.y; const near = d < 7, late = P.ft > 16 + d * .1;
    const tr = clamp(err * 2.6, -1.75, 1.75) * sstep(.25, 1.4, d); P.tr += (tr - P.tr) * (1 - Math.exp(-dt * 5)); P.yaw = wrapA(P.yaw + P.tr * dt);
    const tv = clamp(.9 + d * 1.05, 0, SPEED.fly) * lerp(1, .22, sstep(.5, 1.9, Math.abs(err)) * sstep(26, 9, d)) * (d < 3 ? clamp(1.6 - Math.max(0, h - d * 1.4) * .2, .35, 1) : 1); P.v += clamp(tv - P.v, -13 * dt, 9 * dt);
    const goal = L.y + clamp((d - 1.5) * .5, 0, Math.max(h, d * .5)); let ty = clamp((goal - P.y) * 1.9, -9, 5); if (d < 2) ty = -clamp(1.3 + h * 1.5, 1.3, 8); if (!near) { const nu = needUp(P.y, P.v, Y.clear); if (nu > ty) { ty = Math.min(nu, 11); if (nu > 9) P.v = Math.max(2.2, P.v - 24 * dt); } } else if (d > 1.3) { let h1 = -99; for (let q = 0; q <= 3 && q * .8 < d - .9; q++) h1 = Math.max(h1, topAt(P.x + Math.sin(P.yaw) * q * .8, P.z + Math.cos(P.yaw) * q * .8), topAt(P.x + dx / d * q * .8, P.z + dz / d * q * .8)); const nu = (h1 + .6 - P.y) * 5; if (nu > ty) { ty = nu; if (nu > 5) P.v = Math.max(.8, P.v - 26 * dt); } }
    P.vy += (ty - P.vy) * (1 - Math.exp(-dt * 6)); let mx = Math.sin(P.yaw) * P.v * dt, mz = Math.cos(P.yaw) * P.v * dt; if (d < 5 || late) { const s = Math.min(d, Math.max(P.v, late ? 6 : 1.1) * dt), k = late ? 1 : sstep(5, 1.5, d); mx = lerp(mx, dx / (d || 1) * s, k); mz = lerp(mz, dz / (d || 1) * s, k); } P.x += mx; P.z += mz; P.y += P.vy * dt; if (late && d < 1) P.y -= 4 * dt;
    const fl = d < 1.3 ? L.y : topAt(P.x, P.z) + .3; if (P.y < fl) { P.y = Math.min(fl, P.y + 16 * dt); if (d >= 1.3) P.vy = Math.max(P.vy, 1.5); } P.brake = sstep(5.5, 1.2, h) * sstep(9, 3, d); if (d < .6 && P.y <= L.y + .12) { P.x = L.x; P.z = L.z; tail(dt, 0, L.y); return touch(); }
    if (h < 1.6 && rnd() < dt * 14) dust(1, P.x, L.y, P.z, 2.4, 1.1); tail(dt, clamp(P.vy / 7, -1, 1), L.y);
  }
  function tail(dt, up, gy) {
    if (P.fs !== 'land') P.brake = 0; const lt = clamp(-P.tr * .42, -TUNE.fly.bank, TUNE.fly.bank); P.bank += (lt - P.bank) * (1 - Math.exp(-dt * 4.5)); const g = Math.atan2(P.vy, Math.max(5, P.v)); P.pit += (clamp(-g * .85 - (P.brake || 0) * .22, -.5, .6) - P.pit) * (1 - Math.exp(-dt * 4)); P.slope *= 1 - Math.min(1, dt * 6); P.wet *= 1 - Math.min(1, dt * 6);
    P.dive += (sstep(-2.5, -7, P.vy) * (P.fs === 'land' ? .5 : 1) - (P.dive || 0)) * (1 - Math.exp(-dt * 5)) || 0; wind -= dt * (P.v > 15 ? 26 : P.v > 13 ? 5 : 0); if (wind < 0) { wind = 1; const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), s = (rnd() - .5) * 5, h = rnd() * 3 - .6; if (Math.abs(s) > .9 || h > 1.8) FX.add({ x: P.x + fx * 5 + fz * s, y: P.y + h + P.vy * .3, z: P.z + fz * 5 - fx * s, vx: -fx * 5, vz: -fz * 5, vy: P.vy * .2, s: .7, life: .5, a: .42, c: '#ffffff', line: 1 }); }
    // 贴着水面飞：带起一点水花
    if (P.y - gy < 2.6 && kindAt(P.x, P.z) === 0 && rnd() < dt * 16) splash(1, P.x - Math.sin(P.yaw) * .6 + (rnd() - .5) * 1.6, gy, P.z - Math.cos(P.yaw) * .6 + (rnd() - .5) * 1.6, .8, .9);
  }

  // ---------- 镜头：先算好放哪（不画也能算，测试用），再交给渲染器 ----------
  const C = { x: P.x, y: 1, z: P.z, d: 7, el: .2, init: true, w: 0, ax: 0, az: 0, px: 0, py: 0, pz: 0, k: 0, off: 0, side: 0, fov: 0, roll: 0, back: 0, kick: 0 }; let fov0 = 50, port = false;
  function lens() { fov0 = cam.fov; port = cam.aspect < 1; cam.near = .3; cam.far = 12000; cam.updateProjectionMatrix(); if (K.post) K.post.comp.uniforms.uNF.value.set(cam.near, cam.far); }
  // 从主角往镜头那边一步步看：碰到地面 / 岩壁 / 房顶之前能退多远；停下来的那一点还不能在树里。
  // 主角贴着墙站在屋檐底下时，一开头那一小截算不挡（不然镜头会贴到后脑勺上）
  function reach(tx, ty, tz, so, co, el, d, m) {
    const ch = Math.cos(el), sh = Math.sin(el); let s = .9; for (; s < 1.5; s += .3) if (ty + sh * s >= hardAt(tx + so * ch * s, tz + co * ch * s) + m) break; if (s >= 1.5) return 0; for (; s <= d; s += .45) if (ty + sh * s < hardAt(tx + so * ch * s, tz + co * ch * s) + m) break; s = Math.min(d, s - .45);
    // 停下来的地方（多留一点空：左右和后面各看半格）不能在树叶里、墙里
    const w = m > .5 ? .6 : 0, bad = (x, y, z) => y < hardAt(x, z) + m || leafAt(x, y, z, m * .6); for (; s > .9; s -= .45) { const x = tx + so * ch * s, z = tz + co * ch * s, y = ty + sh * s; if (!bad(x, y, z) && (!w || !bad(x + co * w, y, z - so * w) && !bad(x - co * w, y, z + so * w) && !bad(x + so * w, y, z + co * w))) break; } return Math.max(0, s);
  }
  // 背靠着房子：镜头从屋顶上面斜着看下来，中间那一片屋顶、墙会自己让出一个圆窗（K 里的 uHole），所以只管镜头停下的地方空不空
  function over(tx, ty, tz, so, co, el, d, lo) { const ch = Math.cos(el), sh = Math.sin(el); for (let s = d; s >= lo; s -= .45) { const x = tx + so * ch * s, z = tz + co * ch * s, y = ty + sh * s; if (y > hardAt(x, z) + .9 && !leafAt(x, y, z, .5)) return s; } return 0; }
  // 下来走的时候，等在原地的坐骑正好站在镜头和主角中间：算挡着（它就先回去）
  function blocks() { const ax = P.x - C.px, az = P.z - C.pz, l = ax * ax + az * az || 1, k = ((P.ox - C.px) * ax + (P.oz - C.pz) * az) / l; return k > .05 && k < .95 && Math.hypot(C.px + ax * k - P.ox, C.pz + az * k - P.oz) < .8; }
  function camStep(dt) {
    const md = P.mode, fly = md === 'fly', on = md !== 'walk', tp = on && cur ? cur.top : 1.3, M = TUNE.cam[md], vk = clamp(P.v / SPEED[md], 0, 1.3), e = r => (C.init ? 1 : 1 - Math.exp(-dt * r)), px = P.hop ? P.hx : P.x, pz = P.hop ? P.hz : P.z;
    // 慢慢转到身后：有最快速度，起步和停下都有个过程
    let w = 0; if (T - lastDrag > 1.6 && !P.stay) { const b = wrapA(P.yaw + Math.PI - P.orb), go = fly || cs.m > .05 || C.back; if (go) { const lim = latch != null || C.back ? 1.55 : M.orb; w = clamp((Math.abs(b) < .03 ? 0 : b) * M.pull, -lim, lim) * (fly || C.back ? 1 : clamp(vk * 1.6, 0, 1)); } if (C.back && Math.abs(b) < .06) C.back = 0; if (C.side && cs.m > .05 && !C.back) w = C.side * 1.3; } C.w += clamp(w - C.w, -3.4 * dt, 3.4 * dt); if (C.init || P.stay) C.w = 0; P.orb = wrapA(P.orb + C.w * dt);
    // 看着哪：主角上半身，拐弯时往要去的那边偏一点
    const la = M.ahead * vk, fx = Math.sin(P.yaw) + Math.sin(P.orb), fz = Math.cos(P.yaw) + Math.cos(P.orb); C.ax += (clamp(fx, -1, 1) * la - C.ax) * e(2.4); C.az += (clamp(fz, -1, 1) * la - C.az) * e(2.4); if (P.stay) C.ax = C.az = 0;
    C.x += (px - C.x) * e(13); C.z += (pz - C.z) * e(13); C.y += (P.y + tp * .62 - C.y) * e(fly ? (P.fs === 'up' ? 13 : 7) : 8);   // 起飞那一下跟紧一点：横着拿的时候，跟慢了头就冲到上面那句话后面去了
    const tx = C.x + C.ax, tz = C.z + C.az, ty = C.y;
    const hi = fly ? sstep(4, 40, P.y) : 0, fast = fly ? sstep(12, 17, P.v) : vk * vk, d0 = (M.d * (on ? tp : 1.55) + 1) * P.zoom * (1 + M.fast * fast + .10 * hi) * (port ? M.port : 1), el0 = clamp(M.el + (fly ? .10 * hi - clamp(P.vy, -8, 8) * .017 : -P.slope * .3) + P.tilt, -.05, 1.3);
    // 挡住了：看看是靠近一点好，还是抬高一点好（多看一眼 0.3 秒以后转到的地方，提前让开）
    let bk = 0, bc = 1e9, bd = d0; const o2 = P.orb + C.w * .3, vx = Math.sin(P.yaw) * P.v * .3, vz = Math.cos(P.yaw) * P.v * .3, s1 = Math.sin(P.orb), c1 = Math.cos(P.orb), s2 = Math.sin(o2), c2 = Math.cos(o2);
    const elOf = k => (k < 9 ? Math.min(1.3, el0 + k * .125) : k === 9 ? Math.max(.03, el0 - .16) : k === 10 ? Math.max(.95, el0) : 1.38);   // 9：压低一点从树冠底下看；10：背靠着房子，从屋顶上面斜着看下来；11：连那儿都没地方，只好从头顶往下看
    if (P.free) bd = d0; else for (let k = 0; k < 12; k++) { const el = elOf(k), a = k > 9 ? 0 : 1; let dm = k === 10 ? Math.min(over(tx, ty, tz, s1, c1, el, d0, M.min + 1), over(tx, ty, tz, s2, c2, el, d0, M.min + 1)) : reach(tx, ty, tz, s1, c1, el, d0, .75); if (dm > 2 && k !== 10) dm = Math.min(dm, reach(tx + vx * a, ty, tz + vz * a, s2, c2, el, d0, .75) + .4); const c = (1 - dm / d0) * 1.2 + (k === 9 ? .2 : k === 10 ? .8 : k === 11 ? 1.25 : k * .115) + (dm < M.min ? 1.6 : 0) - (k === C.k ? .07 : 0); if (c < bc - 1e-6) { bc = c; bk = k; bd = dm; } if (k === 0 && dm >= d0 - .01) break; }
    // 后面全被墙挡着：看看往左转还是往右转能让开（人在走的时候才转）
    C.side = 0; if (bk > 4 && bk !== 9 && !P.free) { let l = 0, r = 0; for (const q of [.5, .9, 1.3]) { if (!l && reach(tx, ty, tz, Math.sin(P.orb + q), Math.cos(P.orb + q), el0 + .12, d0, .5) > d0 * .75) l = q; if (!r && reach(tx, ty, tz, Math.sin(P.orb - q), Math.cos(P.orb - q), el0 + .12, d0, .5) > d0 * .75) r = q; } if (l || r) C.side = !r || l && (l < r || l === r && C.w >= 0) ? 1 : -1; }
    C.k = bk; { const de = (elOf(bk) - C.el) * e(bk > 4 && bk !== 9 ? 6 : 4), i = C.init ? 9 : dt; C.el += clamp(de, -TUNE.cam.dn * i, TUNE.cam.up * i); } C.d += (Math.max(1.2, bd) - C.d) * e(bd < C.d ? 8 : 1.7); C.kick *= Math.exp(-dt * 9);
    const so = Math.sin(P.orb), co = Math.cos(P.orb); let d = C.d, cy = 0; const at = q => { const ch = Math.cos(C.el) * q; C.px = tx + so * ch; C.pz = tz + co * ch; cy = ty + Math.sin(C.el) * q; }; at(d);
    // 房子、岩壁、地面：一帧都不许钻进去；树叶：很快地让开（近处的叶子本来就会变透明）
    if (!P.free) { if (cy < hardAt(C.px, C.pz) + .28) { const q = Math.max(.9, reach(tx, ty, tz, so, co, C.el, d, .3)); C.d = d = q; at(d); if (cy < hardAt(C.px, C.pz) + .28 && hardAt(tx, tz) < ty + .6) { C.px = tx + so * .12; C.pz = tz + co * .12; cy = ty + 1.3; } } let off = 0; if (leafAt(C.px, cy, C.pz, .2)) { const k = Math.floor((C.pz - Z0) * 2) * G2 + Math.floor((C.px - X0) * 2), g = TOPG[k] / 64, up = g + TOPT[k] / 16 + .3 - cy, dn = g + TOPB[k] / 16 - .3 - cy; off = TOPB[k] > 22 && -dn < up ? dn : up; } C.off += clamp(off - C.off, -7 * dt, 7 * dt); if (C.init) C.off = off; cy += C.off; const t = hardAt(C.px, C.pz) + .3; if (cy < t) cy = t; } C.py = Math.max(cy, .45); C.dn = Math.atan2(C.py - ty, Math.hypot(C.px - tx, C.pz - tz));
    C.fov += ((still ? 0 : fly ? 8 * sstep(13, 17, P.v) : md === 'run' ? 4 * vk * vk : 0) - C.fov) * e(1.8); C.roll += ((still || !fly ? 0 : clamp(-P.bank * .10, -.045, .045)) - C.roll) * e(3); C.hi = hi; C.init = false;
  }
  function camera() {
    const fly = P.mode === 'fly', so = Math.sin(P.orb), co = Math.cos(P.orb), tp = P.mode !== 'walk' && cur ? cur.top : 1.3; const fv = fov0 + C.fov; if (Math.abs(cam.fov - fv) > .02) { cam.fov = fv; cam.updateProjectionMatrix(); } const tH = Math.tan(cam.fov * Math.PI / 360);
    cam.position.set(C.px, C.py, C.pz); cam.rotation.set(-(C.dn - Math.atan((fly ? lerp(.2, .12, C.hi) : .24) * tH)) - C.kick, P.orb, C.roll); cam.updateMatrixWorld();
    K.CAM.orb = P.orb; K.CAM.cur = C.el; U.uBc.value.set(co, so);
    U.uPlayer.value.set(P.x, P.y, P.z); U.uFollow.value.set(-99, 0, -99); U.uNear.value = fly ? 1.5 : 2.6; U.uNearP.value = 1.3;
    const v = sv.set(P.x, P.y + tp * .55, P.z).applyMatrix4(cam.matrixWorldInverse), pd = -v.z; v.applyMatrix4(cam.projectionMatrix); const s = K.size();
    U.uHole.value.set((v.x * .5 + .5) * s.bw, (v.y * .5 + .5) * s.bh, tp * .62 / (Math.max(1, pd) * tH) * .5 * s.bh * 1.25, fly && P.y > 14 ? -1 : pd - (fly ? .9 : .45)); U.uHoleY.value = P.y + .5;   // 骑着、走着：紧挨着身边的树冠也要让开（留 .45），不然骑过门口的树底下，叶子正好盖住主角的头
    return { so, co };
  }

  // ---------- 坐骑和人这一帧的样子 ----------
  // 贴着墙的时候：碰撞只算身子那一圈（算上头的话，窄路里就转不开身了），画的时候整只往后让一点，头和脸不钻进墙里。返回要让几格
  function noseIn(mt) {
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), L = mt.front + .06; let d = 9; for (const q of [-.2, 0, .2]) for (let s = .3; s < Math.min(d, L); s += .06) if (kindAt(P.x + fx * s + fz * q, P.z + fz * s - fx * q) === 2) { d = s; break; } return clamp(L - d, 0, .7);
  }
  const sv = new T3.Vector3(), se = new T3.Euler(0, 0, 0, 'YXZ'), st0 = { mode: 'run', v: 0, k: 0, turn: 0, acc: 0, climb: 0, dive: 0, brake: 0, boost: 0, phase: null };
  function pose(dt) {
    const md = P.mode, mt = cur, walking = md === 'walk';
    if (!walking && mt) {
      const F1 = mt.can[md] || 1; st0.mode = md; st0.v = P.v; st0.k = md === 'fly' ? P.v / SPEED.fly : P.v / (SPEED[md] * Math.max(.8, F1)); st0.turn = P.lean != null ? -P.lean * 2 : clamp(P.tr / (md === 'fly' ? 1.25 : 2.3), -1, 1); st0.acc = md === 'fly' ? P.acc * .5 : P.acc; st0.climb = clamp(P.vy / 6, -1, 1); st0.dive = P.dive || 0; st0.brake = md === 'fly' ? P.brake || 0 : 0; st0.boost = md === 'fly' && P.fs === 'up' ? 1 : 0; st0.phase = K.pose != null ? K.pose : null; if (P.hop) { st0.k = st0.v = 0; }
      const S = mt.tick(dt, st0), sink = P.wet * mt.w.seatY * (P.sink || mt.conf.sink || .45), bob = P.wet * Math.sin(T * 1.9) * .045 + (md === 'fly' ? Math.sin(T * 1.45) * .09 : 0), bank = P.lean != null ? P.lean : P.bank, pit = P.pit - P.slope; P.nose = (P.nose || 0) + ((P.hop || P.stay || md === 'fly' ? 0 : noseIn(mt)) - (P.nose || 0)) * (1 - Math.exp(-dt * 16)); let hx = P.hop ? P.hop.tx : P.x - Math.sin(P.yaw) * P.nose, hz = P.hop ? P.hop.tz : P.z - Math.cos(P.yaw) * P.nose, hy = P.hop ? groundAt(hx, hz, true) : P.y;
      // 歪身子的时候绕着肚子转，不绕着脚转
      const hc = md === 'fly' ? mt.w.seatY * .7 : P.wet * mt.w.seatY * .5; se.set(pit, P.hop ? P.hop.tyaw : P.yaw, bank); sv.set(0, hc, 0).applyEuler(se); mt.g.position.set(hx - sv.x, hy - sink + bob + hc - sv.y, hz - sv.z); mt.g.rotation.copy(se);
      if (!P.hop) { RIDE.pose(boy, mt.spec); boy.root.position.set(mt.seat, mt.w.seatY - .015, mt.w.z * mt.w.k); boy.root.rotation.set(0, 0, 0); }
      const fly = md === 'fly', sh = P.wet > .5 ? null : fly ? Math.max(topAt(P.x, P.z) > P.y ? 0 : hardAt(P.x, P.z), 0) : hy; if (sh != null) { const f = 1 / (1 + Math.max(0, P.y + S.lift - sh) * (fly ? .05 : .5)); K.blobAt(hx, sh, hz, 1.5 * mt.w.k * f + .4, 1.2 * mt.w.k * f + .4); }
    }
    if (walking || P.hop) {
      const h = P.hop, x = h ? P.hx : P.x, y = h ? P.hy : P.y, z = h ? P.hz : P.z; if (boy.root.parent !== K.root) seat(false); boy.root.position.set(x, y, z); boy.root.rotation.set(0, 0, 0); boy.pivot.rotation.x = boy.pivot.rotation.z = 0; pw.yaw = h ? P.hyaw : P.yaw; pw.moving = !h && P.v > .15; pw.speed = P.v; pw.state = h ? 'hop' : ''; pw.phase = h ? clamp(h.t / h.d, 0, 1) : null; boy.set(pw); boy.tick(dt); K.blobAt(x, h ? groundAt(x, z, true) : y, z, .76, .44);
      if (P.old && P.old.g.visible && !(h && h.k === 'on')) { const o = P.old; st0.mode = 'run'; st0.k = st0.v = st0.turn = st0.acc = 0; st0.phase = null; o.tick(dt, st0); o.g.position.set(P.ox, groundAt(P.ox, P.oz, true), P.oz); o.g.rotation.set(0, P.oyaw, 0); K.blobAt(P.ox, o.g.position.y, P.oz, 1.5 * o.w.k + .4, 1.2 * o.w.k + .4); }
    }
    wake.visible = lid.visible = P.mode === 'swim' && P.wet > .3; if (wake.visible) { const y = waterAt(P.x, P.z) || 0; lid.position.set(P.x, y - .004, P.z); wake.position.set(P.x, y + .035, P.z); wake.rotation.y = P.yaw; wake.material.uniforms.uK.value = clamp(P.v / 6, 0, 1); }
  }
  const pw = { yaw: 0, moving: false, speed: 0, state: '', phase: null };

  // ---------- 天气：按离哪座岛近，把两座岛的空气、天空、阳光混在一起；飞高了雾淡、看得远 ----------
  const cA = new T3.Color(), mood = { fog: new T3.Color(), haze: new T3.Color(), z: [new T3.Color(), new T3.Color(), new T3.Color()], sun: new T3.Color(), h0: new T3.Color(), h1: new T3.Color(), fp: [0, 0], sk: 1 }; let lifeKey = '';   // 四帧算一次就够（慢慢变的东西），少占一点处理器
  function weather(alt) {
    const ws = cks.map(c => { const dx = Math.max(c.x - P.x, P.x - c.x - c.map.W, 0), dz = Math.max(c.z - P.z, P.z - c.z - c.map.H, 0); return [1 / Math.pow(Math.hypot(dx, dz) + 9, 3), c.isle]; }).sort((a, b) => b[0] - a[0]).slice(0, 3), sum = ws.reduce((a, w) => a + w[0], 0);
    ['fog', 'haze', 'sun', 'h0', 'h1'].forEach(k => mood[k].setRGB(0, 0, 0)); mood.z.forEach(c => c.setRGB(0, 0, 0)); mood.fp = [0, 0]; mood.sk = 0;
    const ad = (o, hex, k) => { cA.set(hex); o.r += cA.r * k; o.g += cA.g * k; o.b += cA.b * k; };
    ws.forEach(([w, i]) => { const M = K.MOODS[i], k = w / sum; ad(mood.fog, M.fog, k); ad(mood.haze, M.haze, k); ad(mood.sun, M.sun, k); ad(mood.h0, M.hemi[0], k); ad(mood.h1, M.hemi[1], k); M.sky.forEach((c, j) => ad(mood.z[j], c, k)); mood.fp[0] += M.fogP[0] * k; mood.fp[1] += M.fogP[1] * k; mood.sk += M.sunK * k; });
    const hi = sstep(2, 45, alt);
    U.uFogA.value.copy(mood.fog); U.uHaze.value.copy(mood.haze).lerp(mood.z[2], .5); U.uFogP.value.set(mood.fp[0] + 26 * hi, mood.fp[1] * lerp(.82, .24, hi), lerp(620, 2600, hi));
    K.waterMat.uniforms.uSky.value.copy(mood.z[2]).lerp(mood.haze, .25); K.waterMat.uniforms.uSkyM.value.copy(mood.z[1]); K.skyMat.uniforms.uZen.value.copy(mood.z[0]); K.skyMat.uniforms.uMid.value.copy(mood.z[1]); K.skyMat.uniforms.uLow.value.copy(mood.z[2]);
    K.sun.color.copy(mood.sun); K.sun.intensity = Math.PI * .84 * mood.sk; K.hemi.color.copy(mood.h0); K.hemi.groundColor.copy(mood.h1); U.uSunC.value.copy(K.sun.color).multiplyScalar(K.sun.intensity / Math.PI);
    const M = K.MOODS[ws[0][1]]; if (lifeKey !== M.life) { lifeKey = M.life; K.lifeSet(M.life, M.lifeK); }
  }
  // ---------- 一帧 ----------
  let last = 0, snapK = '', fillP = null, F = { n: 0 }; const stat = {};
  { const sh = K.sun.shadow, um = sh.updateMatrices; let on = false; sh.updateMatrices = function (l) { on = true; return um.call(this, l); }; stat.tookShadow = () => { const v = on; on = false; return v; }; }   // 这一帧有没有重画影子图（谁叫画的都算）
  function frame(now) {
    refit();
    const dt = last ? clamp((now - last) / 1000, .001, .1) : .016; last = now; U.uTime.value = now / 1000; K.begin(); F.n++;
    const n = Math.max(1, Math.ceil(dt / .034)); for (let i = 0; i < n; i++) { step(dt / n); camStep(dt / n); } FX.tick(dt); pose(dt); ui();
    const { so, co } = camera(); if (F.n % 4 === 1 || F.n < 4) weather(cam.position.y);
    K.clouds.position.set(cam.position.x, cam.position.y * .72, cam.position.z); K.clouds.scale.setScalar(4.2); K.clouds.updateMatrix(); K.cloudMat.uniforms.uCen.value.set(0, 0);
    K.lifeMat.uniforms.uCen.value.set(P.x - so * 7, P.y, P.z - co * 7);
    // 地形按远近换粗细；树、草、人
    const hiK = cam.position.y, vx = P.x - so * 7, vz = P.z - co * 7;
    for (const ck of cks) if (ck.far) for (const t of ck.tiles) { const d = Math.hypot(Math.max(t.x0 - cam.position.x, cam.position.x - t.x1, 0), Math.max(t.z0 - cam.position.z, cam.position.z - t.z1, 0), hiK), k = Math.min(t.lods.length - 1, d < 90 ? 0 : d < 190 ? 1 : 2); if (k !== t.k) { t.k = k; t.ms.geometry = t.lods[k]; } }
    else for (const t of ck.tiles) { const d = Math.hypot(Math.max(t.x0 - cam.position.x, cam.position.x - t.x1, 0), Math.max(t.z0 - cam.position.z, cam.position.z - t.z1, 0), Math.max(0, hiK - 6)), k = Math.min(t.lods.length - 1, d < 20 ? 0 : d < 52 ? 1 : 2); if (k !== t.k) { t.k = k; t.ms.geometry = t.lods[k]; } }
    const fp = fillP; if (!fp || Math.hypot(fp.x - cam.position.x, fp.z - cam.position.z) > 2 || Math.abs(fp.y - cam.position.y) > 2 || Math.abs(wrapA(fp.o - P.orb)) > .1) {
      const t = performance.now(), aspect = cam.aspect, V = { x: cam.position.x, y: Math.max(0, cam.position.y - 5), z: cam.position.z, cx: vx, cz: vz, fx: -so, fz: -co, tan: Math.tan(cam.fov * Math.PI / 360) * aspect * 1.15 + .1, r0: 15, r1: 46, keep: 26 };
      cks.forEach(ck => { if (!ck.far) K.treeFill(ck, V); }); fillP = { x: V.x, y: cam.position.y, z: V.z, o: P.orb }; stat.fillMs = performance.now() - t; }
    U.uCamT.value.set(vx, P.y, vz); const lowF = P.y < 16;
    const gd = U.uGrassD.value; gd.set(6.5, 21, 1.5, 3.1);
    let nG = 0; for (const ck of cks) { if (ck.far) continue; const lx = vx - ck.x, lz = vz - ck.z, RR = 20;
      if (lowF) for (let tz = Math.floor((lz - RR) / 16); tz <= Math.floor((lz + RR) / 16); tz++) for (let tx = Math.floor((lx - RR) / 16); tx <= Math.floor((lx + RR) / 16); tx++) { if (tx < 0 || tz < 0 || tx * 16 >= ck.map.W || tz * 16 >= ck.map.H || ck.grass.has(tx + ',' + tz)) continue; if (nG && !P.stay) break; const t = K.grass(ck, tx, tz); (stat.grassMs || (stat.grassMs = [])).push(t.ms); nG++; }
      for (const [k, t] of ck.grass) { const d = Math.hypot(Math.max(t.x0 - vx, vx - t.x0 - 16, 0), Math.max(t.z0 - vz, vz - t.z0 - 16, 0)); if (d > 44 || !lowF && P.y > 24) { K.ungrass(ck, k); continue; } t.g.visible = d < 22 && lowF; if (!t.g.visible) continue;
        for (const ch of t.ch) { const d2 = Math.hypot(Math.max(ch.x0 - vx, vx - ch.x1, 0), Math.max(ch.z0 - vz, vz - ch.z1, 0)); ch.near = d2 < (ch.near ? K.GRASS_NEAR + 1.5 : K.GRASS_NEAR) && P.y < 6; for (const pt of ch.parts) { const f = pt.tall ? 1.55 : 1, q = (d2 - gd.x * f) / ((gd.y - gd.x) * f); let n = pt.n; if (pt.fine !== ch.near || q >= 1) n = 0; else if (q > 0) { let lo = 0, hi = pt.n; while (lo < hi) { const mid = (lo + hi) >> 1; if (pt.rs[mid] > q) lo = mid + 1; else hi = mid; } n = lo; } pt.im.count = n; pt.im.visible = n > 0; } } }
      ck.people.forEach(s => { const ex = s.wx - cam.position.x, ez = s.wz - cam.position.z, d = Math.hypot(ex, ez), al = -(ex * so + ez * co); K.person(ck, s, dt, d < 42 && al > -2 && P.y < 30, d); });
      ck.spin.forEach(s => { s.rotation.z = now / 900; }); }
    if (P.y < 25) K.fade(dt, P.x, P.y, P.z);
    // 影子：跟着镜头走，飞高了范围放大（有烘焙好的远景时影子归 openworld-far.js 管）
    if (!K.far) { const e = P.y < 8 ? 24 : P.y < 22 ? 44 : 80, q = e / 6, ah = P.y < 8 ? 9 : P.y < 22 ? 20 : 42, sx = Math.round((P.x - so * ah) / q) * q, sz = Math.round((P.z - co * ah) / q) * q, k = sx + ',' + sz + ',' + e; stat.shadowNow = false;
      if (k !== snapK) { snapK = k; const s = K.sun, c = s.shadow.camera, far = 60 + e; c.left = c.bottom = -e; c.right = c.top = e; c.far = far * 2; c.updateProjectionMatrix(); s.target.position.set(sx, 0, sz); s.position.copy(K.SUN_DIR).multiplyScalar(far).add(s.target.position); s.target.updateMatrixWorld(); K.renderer.shadowMap.needsUpdate = true; stat.shadowNow = true; } }
    if (FX.warm) [FX.im, wake, lid].forEach(o => { o.visible = true; }); stat.tookShadow(); K.render(); stat.shadowNow = stat.tookShadow();
    const inf = K.renderer.info; (stat.shadowNow ? stat.withShadow = {} : stat.plain = {}); Object.assign(stat.shadowNow ? stat.withShadow : stat.plain, { tris: inf.render.triangles, calls: inf.render.calls });
    stat.mem = { geometries: inf.memory.geometries, textures: inf.memory.textures };
  }
  let running = true, nextT = 0;
  const loop = now => { if (running && now >= nextT - 2) { nextT = Math.max(nextT + 1000 / 60, now + 1000 / 60 - 6); try { frame(now); } catch (e) { OWERR.push('frame ' + (e.stack || e)); running = false; } } requestAnimationFrame(loop); };   // 最多一秒 60 张
  // 这一帧各种材质画了几个网格、多少三角形（不算影子那一遍）。裁剪过的 three 没有 Frustum，自己从矩阵里取六个面
  const by = () => { const o = {}; K.scene.updateMatrixWorld(); const e = new T3.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, pl = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) { const q = [0, 1, 2, 3].map(j => e[j * 4 + 3] + s * e[j * 4 + i]), l = Math.hypot(q[0], q[1], q[2]); pl.push(q.map(v => v / l)); }
    const sees = q => { const bs = q.boundingSphere || q.geometry.boundingSphere || (q.geometry.computeBoundingSphere(), q.geometry.boundingSphere), c = bs.center.clone().applyMatrix4(q.matrixWorld), r = bs.radius * q.matrixWorld.getMaxScaleOnAxis(); return pl.every(p => p[0] * c.x + p[1] * c.y + p[2] * c.z + p[3] > -r); };
    K.scene.traverseVisible(q => { if (!q.geometry || q.frustumCulled && !sees(q)) return; const n = (q.geometry.index ? q.geometry.index.count : q.geometry.attributes.position.count) / 3 * (q.isInstancedMesh ? q.count : 1); if (!n) return; const k = (q.material.userData && q.material.userData.o && q.material.userData.o.key) || q.material.type; (o[k] || (o[k] = [0, 0])); o[k][0]++; o[k][1] += Math.round(n); }); return o; };
  // 每一块占多少显存（顶点、索引、实例，加地面遮罩图、房子的贴图），MB
  const mem = () => cks.map(ck => { const seen = new Set(); let geo = 0, inst = 0, tex = 0; const at = (a, i) => { if (!a) return; const q = a.array || (a.data && a.data.array), n = q ? q.byteLength : a.bytes || 0; if (!n || seen.has(q || a)) return; seen.add(q || a); if (i) inst += n; else geo += n; }; const tx = t => { if (!t || !t.image || seen.has(t)) return; seen.add(t); tex += (t.image.width || 0) * (t.image.height || 0) * 4 * (t.generateMipmaps ? 1.333 : 1); };
    const gm = g => { Object.values(g.attributes).forEach(a => at(a)); at(g.index); }; ck.g.traverse(o => { if (!o.geometry) return; gm(o.geometry); if (o.isInstancedMesh) { at(o.instanceMatrix, 1); at(o.instanceColor, 1); } const u = o.material.userData && o.material.userData.u; if (u && u.uMask) tx(u.uMask.value); if (o.material.map) tx(o.material.map); }); ck.tiles.forEach(t => t.lods.forEach(gm));
    return { id: ck.id, maps: ck.map.maps.join('+'), geo: +(geo / 1048576).toFixed(1), inst: +(inst / 1048576).toFixed(1), tex: +(tex / 1048576).toFixed(1) }; });
  // ---------- 自己乱走：不画、每次都一样。{ mode, steps, seed, dt } → 有没有走进墙里、卡住、飞穿房子、镜头钻进东西里 ----------
  function sim(o) {
    o = Object.assign({ mode: 'run', steps: 20000, seed: 1, dt: 1 / 30, move: 1500 }, o); let sd = o.seed * 7919 + 13; const R0 = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, md = o.mode, mix = md === 'all';
    const keep = running; running = false; P.quietFx = true; const out = { mode: md, steps: o.steps, wall: 0, water: 0, under: 0, stuck: 0, camIn: 0, camLeaf: 0, treeHit: 0, nan: 0, jump: 0, camTurn: 0, camJump: 0, lands: 0, landMax: 0, takeoffs: 0, swims: 0, dist: 0, cells: 0, where: [] }, seen = new Uint8Array(N), spots = [], wets = []; for (let k = 0; k < N; k++) { if (LAND_OK[k]) spots.push(k); else if (KIND[k] === 0 && dY[k] === 3 && lab[k] < 0 && k % W > 9 && k % W < W - 9) wets.push(k); }
    const note = (k, a) => { out[k]++; if (out.where.length < 12) out.where.push(k + ' ' + md + ' ' + P.mode + (P.mode === 'fly' ? P.fs : '') + ' ' + [P.x, P.y, P.z].map(v => v.toFixed(2)).join(',') + ' ' + (a || '')); };
    const go = () => { const m = mix ? 'run' : md, L = m === 'swim' ? wets : spots, k = L[Math.floor(R0() * L.length)]; P.x = X0 + k % W + .5; P.z = Z0 + (k - k % W) / W + .5; P.v = 0; P.yaw = R0() * 6.28; P.orb = R0() * 6.28; P.alt = Math.max(0, topAt(P.x, P.z)) + 6; latch = null; if (m === 'run' && !mix) cur = team[Math.floor(R0() * 2)]; setMode(m, true); };
    const NUM = ['x', 'z', 'y', 'yaw', 'v', 'vy', 'tr', 'orb', 'bank', 'pit', 'slope', 'mode', 'fs', 'ft', 'wet', 'gone'], grab = () => [NUM.map(k => P[k]), Object.assign({}, C), latch, cur, T, lastDrag, ghost], back = s => { NUM.forEach((k, i) => { P[k] = s[0][i]; }); Object.assign(C, s[1]); [, , latch, cur, T, lastDrag, ghost] = s; linkMounts(); };
    let until = 0, cn = 0, landT = 0; go(); P.auto = [0, -1]; const t0 = performance.now(); let still0 = 0;
    for (let i = 0; i < o.steps; i++) {
      if (i && i % o.move === 0) { go(); until = 0; landT = 0; }
      const m0 = P.mode; let spun = false; if (i >= until) { const a = R0() * 6.28, m = R0() < .08 ? 0 : R0() < .25 ? .4 : 1; P.auto = [Math.sin(a) * m, -Math.cos(a) * m]; if (R0() < .45) P.auto = [(R0() - .5) * .8, -.92]; until = i + 12 + Math.floor(R0() * 70);
        if (R0() < .12) { P.orb = wrapA(P.orb + (R0() - .5) * 2); lastDrag = T; spun = true; }
        if (md === 'fly' || mix) { const q = R0(); if (q < .3) sky(); else if (mix && q < .45) ride(); else if (mix && q < .7) pick(team[Math.floor(R0() * team.length)].id); } }
      const x0 = P.x, z0 = P.z, o0 = P.orb, c0 = [C.px, C.py, C.pz], hop0 = !!P.hop; step(o.dt); camStep(o.dt); if (m0 !== 'fly' && P.mode === 'fly') { out.takeoffs++; } if (m0 === 'fly' && P.mode !== 'fly') { out.lands++; out.landMax = Math.max(out.landMax, landT); landT = 0; } if (P.mode === 'fly' && P.fs === 'land') landT += o.dt; else landT = 0; if (m0 === 'run' && P.mode === 'swim') out.swims++;
      if (!isFinite(P.x + P.y + P.z + P.yaw + P.v + C.px + C.py + C.pz + P.orb)) { note('nan'); go(); continue; }
      const dd = Math.hypot(P.x - x0, P.z - z0); out.dist += dd; if (dd > SPEED.dive * o.dt * 1.35 && !hop0 && !P.hop) note('jump', dd.toFixed(2)); const k = cellK(P.x, P.z); if (k >= 0 && !seen[k]) { seen[k] = 1; out.cells++; }
      if (P.mode !== 'fly' && !P.hop) { const kd = kindAt(P.x, P.z); if (kd === 2) note('wall'); else if (kd === 0 && !(P.mode !== 'walk' && can(cur, 'swim'))) note('water'); const g = kd === 0 ? waterAt(P.x, P.z) || 0 : groundAt(P.x, P.z, true); if (P.y < g - .6 || P.y > g + 4) note('under', g.toFixed(2)); }
      if (P.mode === 'fly' && P.ft > .4 && !(P.fs === 'land' && P.land && Math.hypot(P.land.x - P.x, P.land.z - P.z) < 1.4)) { if (P.y < hardAt(P.x, P.z) - .05) note('under', hardAt(P.x, P.z).toFixed(2)); else if (P.y < topAt(P.x, P.z) - .05) out.treeHit++; }
      if (C.py < hardAt(C.px, C.pz) + .1) note('camIn', hardAt(C.px, C.pz).toFixed(2)); if (leafAt(C.px, C.py, C.pz, 0)) out.camLeaf++; if (!spun) out.camTurn = Math.max(out.camTurn, Math.abs(wrapA(P.orb - o0)) / o.dt * 57.3); { const cj = Math.hypot(C.px - c0[0], C.py - c0[1], C.pz - c0[2]); if (cj > 1.2 && i % o.move && !spun) { out.camJump++; if (o.cams && out.where.length < 40) out.where.push('cam ' + cj.toFixed(2) + ' ' + P.mode + ' ' + [P.x, P.y, P.z, P.v].map(v => v.toFixed(1)).join(',') + ' d' + C.d.toFixed(1) + ' el' + C.el.toFixed(2) + ' k' + C.k + ' ' + c0.map((v, q) => ([C.px, C.py, C.pz][q] - v).toFixed(1)).join(',')); } }
      if (i % 250 === 249 && P.mode !== 'fly' && !P.hop) {   // 从这里往八个方向各走两秒：至少有一个方向走得出去
        const s = grab(), a0 = P.auto; let far = 0; for (let q = 0; q < 8 && far < 2.5; q++) { back(s); const a = q * Math.PI / 4; for (let j = 0; j < 60; j++) { const h = a - P.orb; P.auto = [Math.sin(h + Math.PI), Math.cos(h + Math.PI)]; P.auto = [Math.sin(a) * Math.cos(P.orb) - Math.cos(a) * Math.sin(P.orb), Math.sin(a) * Math.sin(P.orb) + Math.cos(a) * Math.cos(P.orb)]; latch = null; step(o.dt); far = Math.max(far, Math.hypot(P.x - s[0][0], P.z - s[0][1])); if (far > 2.5) break; } } back(s); P.auto = a0; if (far < 1.2) note('stuck', far.toFixed(2)); }
    }
    out.ms = Math.round(performance.now() - t0); out.dist = Math.round(out.dist); out.landMax = +out.landMax.toFixed(1); out.camTurn = Math.round(out.camTurn); P.auto = null; P.quietFx = false; running = keep; return out;
  }
  // 换一只来试（写在表里没有的怪兽也行：座位用算出来的）
  const swap = async (mode, id) => { let mt = team.find(t => t.id === id); if (!mt) { mt = await addMount(id, mode); const i = team.findIndex(t => can(t, mode)), o = team[i]; if (boy.root.parent) boy.root.parent.remove(boy.root); if (o) { K.root.remove(o.g); team[i] = mt; } else team.push(mt); faces(); } cur = mt; linkMounts(); setMode(mode, true); };
  function faces() { row.innerHTML = ''; team.forEach(t => { const b = document.createElement('button'); b.className = 'pt'; b.dataset.id = t.id; b.setAttribute('aria-label', NAME(t.id)); b.innerHTML = '<img alt="" src="assets/mon2d/' + t.id + '.webp">'; hit(b, () => pick(t.id)); row.appendChild(b); }); uiKey = ''; }
  window.OW = { P, K, swap, mem, key, stick, btn, cks, C, stat, comps, LM, by, setMode, frame, compose, groundAt, waterAt, cellAt, mounts, team, ready: false, prepMs, stop: () => { running = false; }, go: () => { running = true; },
    SPEED, TUNE, FX, sim, step, camStep, topAt, hardAt, kindAt, landSpot, pick, ride, sky,   // pick(编号) 换伙伴、ride() 骑上 / 下来、sky() 起飞 / 降落：和按按钮一样
    get cur() { return cur; }, get ui() { return { ride: bRide.hidden ? '' : bRide.textContent, fly: bFly.textContent, say: sayT ? say0.textContent : '' }; },
    // 摆好位置截图用：不自己走，动作停在 phase
    pose: o => { Object.assign(P, { stay: true, fake: 1 }, o); if (o.phase != null) K.pose = o.phase; if (o.yaw != null && o.orb == null) P.orb = wrapA(o.yaw + Math.PI); setMode(o.mode || P.mode, true); C.init = true; F.n = 0; last = 0; snapK = ''; fillP = null; } };
  (async () => {
    await buildAll(); $('#msg').textContent = '正在请怪兽……';
    // 主角：精美档也用省的那份人（离镜头这么远看不出差别，每张少画三万八千个三角形）；哪张脸、穿哪件衣服由网址告诉（openworld-trial.js 问的游戏）
    const me = EchoPeople.LOOKS[qs.get('who')] || EchoPeople.LOOKS.boy, fit = qs.get('fit'); boy = EchoPeople3D.create(fit && /^[a-z]+$/.test(fit) ? Object.assign({}, me, { fit }) : me, { mat: K.personMat, detail: 'high', lod: qs.get('lod') || 'lo' }); if (boy.ready) await boy.ready; boy.set({ dir: 'down' }); boy.tick(.016);
    boy.root.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.receiveShadow = true; } });
    for (const id of TEAM) team.push(await addMount(id, id === qs.get('flyer') ? 'fly' : id === qs.get('swimmer') ? 'swim' : 'run'));
    cur = P.mode === 'walk' ? team[0] : who(P.mode) || team[0]; faces(); lens(); const m0 = P.mode, a0 = P.alt, c0 = cur; await tick(); FX.warm = P.quietFx = P.stay = true;
    // 字还盖着的时候，把后面会碰到的样子都先画一张（连影子一起）：下来走、每只伙伴、飞、游。着色器编译、几只伙伴的贴图送进显卡都在这时候做完，第一次起飞、第一次换伙伴才不会顿一下
    const show1 = async (md, mt) => { if (mt) cur = mt; setMode(md, true); if (K.far) K.far.redraw(); frame(performance.now()); await tick(); }; await show1('walk'); for (const t of team) await show1(can(t, 'run') ? 'run' : can(t, 'fly') ? 'fly' : 'swim', t); for (const md of ['swim', 'fly']) if (who(md)) await show1(md);
    P.stay = false; P.alt = a0; cur = c0; setMode(m0, true); if (K.far) K.far.redraw(); for (let i = 0; i < 3; i++) { frame(performance.now()); await tick(); } FX.warm = P.quietFx = false;
    OW.readyMs = performance.now() - T0; $('#msg').remove(); requestAnimationFrame(loop); OW.ready = true;
  })().catch(e => { OWERR.push('boot ' + (e.stack || e)); $('#msg').textContent = String(e); });
})();

