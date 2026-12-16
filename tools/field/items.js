// 开阔草原样品的道具和玩法（模型在 kit.js）。field.js 把要用的东西装在 X 里交过来：
//   plan()     高度图算好以后、种草种树之前：摆场景、把地整平、草让开（BARE）、占住地方（RES，树不长在上面）
//   scatter()  种完树以后：把能捡的撒出去
//   build()    每种道具一个 InstancedMesh；tick(dt) 每帧；act() 按「动作」键；near() 现在能做什么
// 能做的事：走过去就捡（念出英语单词）、开宝箱、敲碎木箱 / 木桶 / 陶罐、摇树掉果子、点篝火、看路牌、踢球、踩蘑菇弹起来、乘着上升的风飞上崖顶
window.FieldItems = function (X) {
  'use strict';
  const { T, C, V3, clamp, lerp, sst, vn, toon, mat, cv, U, scene, camera, hAt, nAt, segD, PATH, RIVER, TOWER, FALL, SOLID, BOXES, HERO, SHOT } = X, { K } = FieldKit(T), $ = s => document.querySelector(s);
  let sd = 7; const rnd = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, pick = L => L[Math.floor(rnd() * L.length)];
  // 能捡的：英语、中文
  const WORD = {
    apple: 'apple 苹果', orange: 'orange 橙子', pear: 'pear 梨', banana: 'banana 香蕉', strawberry: 'strawberry 草莓', watermelon: 'watermelon 西瓜', pumpkin: 'pumpkin 南瓜', carrot: 'carrot 胡萝卜', corn: 'corn 玉米', cabbage: 'cabbage 卷心菜', tomato: 'tomato 番茄', mushroom: 'mushroom 蘑菇', egg: 'egg 蛋', bread: 'bread 面包', honey: 'honey 蜂蜜', cake: 'cake 蛋糕', milk: 'milk 牛奶',
    flower: 'flower 花', feather: 'feather 羽毛', acorn: 'acorn 橡果', shell: 'shell 贝壳', starfish: 'starfish 海星', crystal: 'crystal 水晶', leaf: 'leaf 树叶', coin: 'coin 金币', key: 'key 钥匙', book: 'book 书', map: 'map 地图', bell: 'bell 铃铛', umbrella: 'umbrella 雨伞', gift: 'gift 礼物', letter: 'letter 信',
  };
  const en = k => WORD[k].split(' ')[0], zh = k => WORD[k].split(' ')[1];
  const SIGN = [
    { t: ['LAKE', 'VILLAGE'], en: 'The lake is down the hill. The village is on the right.', zh: '湖在山坡下面，村子在右边。' },
    { t: ['WATERFALL'], en: 'Jump into the wind. It can lift you up to the waterfall.', zh: '跳进风里，风能把你托到瀑布上面。' },
    { t: ['LIGHTHOUSE'], en: 'Cross the bridge to the lighthouse.', zh: '过了桥，前面就是灯塔。' },
    { t: ['MARKET'], en: 'Welcome to the market! We have fresh fruit every day.', zh: '欢迎来到集市！这里每天都有新鲜水果。' },
    { t: ['ISLAND'], en: 'Can you swim? There is a treasure on the little island.', zh: '你会游泳吗？小岛上有一个宝箱。' },
  ];

  // ---------- 摆东西 ----------
  const SITE = { camp: [13.5, 158.5, 6.5], town: [56, 95, 25], farm: [22, 110, 11] };
  const BARE = [], RES = [], PUT = {}, ACT = [], ITEMS = [], CHEST = [], BREAK = [], MUSH = [], WIND = [], LAMPS = [], FIRE = [], POT = ['crate', 'barrel', 'pot'];
  const bare = (x, z, r, k, d) => BARE.push([x, z, r, k == null ? 0 : k, d || 0]);   // 这一圈的草剩几成、露出几成泥地
  function put(k, x, z, o) {
    o = Object.assign({ a: rnd() * 6.283, s: 1 }, o); const q = Object.assign(o, { k, x, z, y: o.y == null ? hAt(x, z) : o.y }); (PUT[k] = PUT[k] || []).push(q);
    if (o.r) { SOLID.push(q.solid = { x, z, r: o.r * o.s, top: o.h ? q.y + o.h * o.s : undefined, stand: o.stand }); RES.push([x, z, o.r * o.s + 1.2]); } if (o.bare) bare(x, z, o.bare, o.bk, o.bd); return q;
  }
  const boxAt = (x, z, a, hw, hd, top, bot) => BOXES.push({ x, z, c: Math.cos(a), s: Math.sin(a), hw, hd, top, bot: bot == null ? -99 : bot });
  // 局部坐标 → 世界：以 (cx, cz) 为中心转 a
  const loc = (cx, cz, a) => (x, z) => [cx + x * Math.cos(a) + z * Math.sin(a), cz - x * Math.sin(a) + z * Math.cos(a)];
  const crate = (x, z, o) => brk('crate', x, z, Object.assign({ r: .46, h: .82, stand: 1, bare: .7 }, o)), barrel = (x, z, o) => brk('barrel', x, z, Object.assign({ r: .36, h: .86, stand: 1, bare: .6 }, o)), pot = (x, z, o) => brk('pot', x, z, Object.assign({ r: .30, h: .62, bare: .5 }, o));
  const brk = (k, x, z, o) => { const q = put(k, x, z, o); BREAK.push(q); return q; };
  const chest = (x, z, a, loot) => { const q = put('chest', x, z, { a, r: .62, h: .62, bare: 1.1 }); q.loot = loot; q.open = 0; CHEST.push(q); ACT.push({ x, z, y: q.y, r: 1.9, say: () => (q.on ? '' : '打开'), fn: () => { q.on = 1; sfx('chest'); HERO.reach = 1; burst(x, q.y + .7, z, 16, 2, '#ffe27a', 2.6); setTimeout(() => q.loot.forEach((k, i) => drop(k, x, q.y + .7, z, a + (i - (q.loot.length - 1) / 2) * .62, 2.6)), SHOT ? 0 : 420); } }); return q; };
  const sign = (i, x, z, a, dir) => { const q = put('sign', x, z, { a, r: .12, bare: .6 }); q.y -= .06; SIGN[i].t.forEach((t, n) => { const d = dir[n]; put('board', x, z, { a: d, y: q.y + 1.78 - n * .40 }); text(t, x, q.y + 1.78 - n * .40, z, d); }); ACT.push({ x, z, y: q.y, r: 2, say: () => '看路牌', fn: () => say(SIGN[i].en, SIGN[i].zh) }); };
  const text = (t, x, y, z, a) => { const tx = cv(256, 64, (g, w, h) => { g.fillStyle = '#4a2f18'; g.font = '800 ' + Math.min(44, 330 / t.length) + 'px "Baloo 2", "Nunito", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2 - 6, h / 2 + 2); }); [0, 1].forEach(b => { const q = new T.Mesh(new T.PlaneGeometry(1.1, .275), toon({ map: tx, transparent: true, depthWrite: false }, 0)); const f = b ? [Math.sin(a) * .020, Math.cos(a) * .020] : [Math.sin(a) * .108, Math.cos(a) * .108]; q.position.set(x + f[0], y, z + f[1]); q.rotation.y = a + (b ? Math.PI : 0); q.receiveShadow = true; X.late.push(q); }); };
  const lamp = (x, z, a) => { const q = put('lamp', x, z, { a, r: .10, bare: .5 }); put('lampGlass', x, z, { a }); LAMPS.push(V3(x + Math.cos(a) * .48, q.y + 2.06, z - Math.sin(a) * .48)); };
  const coinArc = (L, y) => L.forEach((p, i) => item('coin', p[0], p[1], { y: (y ? y(i / Math.max(1, L.length - 1), p) : hAt(p[0], p[1])) }));
  const item = (k, x, z, o) => { const q = Object.assign({ k, x, z, y: hAt(x, z), a: rnd() * 6.28, s: 1, ph: rnd() * 6.28 }, o); ITEMS.push(q); return q; };

  function plan() {
    // 营地：帐篷、篝火、坐的木头、箱子
    { const [cx, cz] = SITE.camp, L = loc(cx, cz, 0); let p; put('tent', ...L(-2.1, -1.9), { a: .62, r: 1.1, bare: 2.3 }); const f = put('campfire', ...L(.9, .7), { r: .5, bare: 3.2, bk: .1, bd: .95 }); FIRE.push({ x: f.x, y: f.y, z: f.z, on: 1 }); ACT.push({ x: f.x, z: f.z, y: f.y, r: 1.9, say: () => (FIRE[0].on ? '熄火' : '点火'), fn: () => { FIRE[0].on = FIRE[0].on ? 0 : 1; sfx(FIRE[0].on ? 'fire' : 'puff'); HERO.reach = 1; } });
      [[2.75, .9, 1.45], [.6, 2.75, .12]].forEach(q => { p = L(q[0], q[1]); put('log', p[0], p[1], { a: q[2], bare: 1 }); boxAt(p[0], p[1], q[2], .78, .26, hAt(p[0], p[1]) + .47); RES.push([p[0], p[1], 2]); });
      crate(...L(-4.6, .2), { a: .3 }); crate(...L(-4.5, 1.3), { a: 1.1, s: .85 }); barrel(...L(-3.6, 1.0)); p = L(2.9, -2.5); lamp(p[0], p[1], 2.6); p = L(-.2, -3.4); put('basket', p[0], p[1], { bare: .6 }); chest(...L(-4.4, -1.5), 1.1, ['coin', 'map', 'bread']); item('milk', ...L(2.6, 2.4)); sign(0, -1.8, 158.5, 0, [.18, -.12]); }
    // 路边：野餐布、路牌
    { const a = .5, x = -15, z = 134; put('blanket', x, z, { a, bare: 2 }); RES.push([x, z, 2.4]); item('cake', x + 2, z + 1.4); item('umbrella', x - 2.1, z + .6); }
    // 村子
    { const t = SITE.town; put('well', 54, 99, { a: .4, r: 1.02, h: 1.0, bare: 3.2, bk: .15, bd: .8 }); put('stall', 45, 104.5, { a: 2.75, bare: 1.8 }); boxAt(45, 104.5, 2.75, 1.25, .5, 99); put('stall', 49.2, 106.6, { a: 3.0, bare: 1.8 }); boxAt(49.2, 106.6, 3.0, 1.25, .5, 99);
      put('table', 60, 103, { r: .78, h: .80, bare: 1.8 }); put('cart', 41, 95, { a: -.5, bare: 1.6 }); boxAt(41, 95, -.5, 1.0, .6, hAt(41, 95) + 1.0); [[58.5, 91.5, .35], [47, 97, 1.9]].forEach(b => { put('bench', b[0], b[1], { a: b[2], bare: 1 }); boxAt(b[0], b[1], b[2], .82, .30, hAt(b[0], b[1]) + .50); });
      [[51, 96.6, 0], [62, 97.5, 2], [44, 100.5, .6], [71, 94.5, 2.4]].forEach(l => lamp(...l)); sign(3, 47.6, 101.2, .2, [.25]);
      [[49.6, 95.6], [54.2, 93.6], [63.4, 87.3], [68.4, 85.8], [66.2, 98.4], [72, 100]].forEach(p => put('flowerpot', p[0], p[1], { s: 1.1, r: .24, bare: .5 }));
      [[57.3, 89.2], [56.4, 88.4], [73, 106], [35, 96], [34.4, 97.2], [64.5, 106]].forEach((p, i) => (i % 2 ? crate : barrel)(p[0], p[1], { s: i % 3 ? 1 : .85 })); [[73.8, 104.6], [58.4, 88.7], [51.6, 108], [42.6, 107], [36, 102.5]].forEach(p => pot(p[0], p[1]));
      chest(73.5, 108.6, 2.4, ['coin', 'coin', 'gift', 'bell']); put('beehive', 76, 90, { r: .4, bare: 1 }); ACT.push({ x: 76, z: 90, y: hAt(76, 90), r: 1.8, n: 0, say() { return this.n < 2 ? '取蜂蜜' : ''; }, fn() { this.n++; HERO.reach = 1; sfx('pop'); drop('honey', 76, hAt(76, 90) + 1, 90, 2.6, 2.2); } });
      const bp = [[48.5, 109.2], [42.4, 103], [51.8, 101.8]]; bp.forEach(p => put('pole', p[0], p[1], { r: .07, bare: .4 })); [[0, 1], [0, 2]].forEach(e => { const A = bp[e[0]], B = bp[e[1]], d = Math.hypot(B[0] - A[0], B[1] - A[1]); put('bunting', A[0], A[1], { a: Math.atan2(-(B[1] - A[1]), B[0] - A[0]), s: d / 6, y: hAt(A[0], A[1]) + 3.2 }); });
      const wx = 84, wz = 80, wy = hAt(wx, wz) - .5; put('windmill', wx, wz, { a: -.55, y: wy, r: 2.6, bare: 3.6 }); put('blades', wx + Math.sin(-.55) * 2.45, wz + Math.cos(-.55) * 2.45, { a: -.55, y: wy + 7.9, spin: 1 }); put('kite', 62, 112, { y: hAt(62, 112) + 13, fly: 1 }); }
    // 菜地：一畦一畦，种着能拔的
    { const [cx, cz] = SITE.farm, a = .12, L = loc(cx, cz, a); bare(cx, cz, 10.5, .04, .96); RES.push([cx, cz, 12]);
      [['carrot', -5, 7], ['cabbage', -3, 6], ['tomato', -1, 7], ['corn', 1.2, 6], ['strawberry', 3.3, 8], ['pumpkin', 5.6, 4]].forEach(r => { for (let i = 0; i < 4; i++) { const p = L(r[1], -4.1 + i * 2.1); put('trough', p[0], p[1], { a: a + Math.PI / 2, y: hAt(p[0], p[1]) - .20, bare: 1 }); } for (let i = 0; i < r[2]; i++) { const p = L(r[1], -4.6 + i * (8.2 / (r[2] - 1))); item(r[0], p[0], p[1], { y: hAt(p[0], p[1]) + (r[0] === 'carrot' ? -.10 : .10), still: 1, s: r[0] === 'corn' ? 1.25 : 1 }); } });
      for (let i = 0; i < 8; i++) { [[-6.9, -6.8 + i * 1.98, Math.PI / 2], [7.2, -6.8 + i * 1.98, Math.PI / 2]].forEach(f => { if (f[0] > 0 && i === 4) return; const p = L(f[0], f[1]); put('fence', p[0], p[1], { a: a + f[2], bare: .6 }); boxAt(p[0], p[1], a + f[2], 1.0, .08, hAt(p[0], p[1]) + 1.02); }); } for (let i = 0; i < 7; i++) [-7.6, 8.0].forEach(z => { if (z > 0 && i === 3) return; const p = L(-5.9 + i * 1.98, z); put('fence', p[0], p[1], { a, bare: .6 }); boxAt(p[0], p[1], a, 1.0, .08, hAt(p[0], p[1]) + 1.02); });
      { const p = L(0, 5.9); put('scarecrow', p[0], p[1], { a: a + .1, r: .18 }); } [[9.8, -3], [10.6, -.6], [9.9, 2.4], [12.4, -1.6]].forEach((q, i) => { const p = L(q[0], q[1]); put('hay', p[0], p[1], { a: i * 1.2, r: .78, h: 1.36, stand: 1, bare: 1.2 }); }); { const p = L(-5.6, 6.3); put('bucket', p[0], p[1], { bare: .4 }); } }
    // 湖边：栈桥、船、沙滩伞、沙堡，路牌指着小岛
    { const cx = 30, cz = -2, A = [16, 74], dx = cx - A[0], dz = cz - A[1], d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d; let t = 0; while (t < d && hAt(A[0] + ux * t, A[1] + uz * t) > .75) t += .25; const a = Math.atan2(ux, uz), S = k => [A[0] + ux * (t + k), A[1] + uz * (t + k)], side = (k, s) => { const p = S(k); return [p[0] + uz * s, p[1] - ux * s]; };
      for (let i = 0; i < 8; i++) { const p = S(-.8 + i * 2); put('dock', p[0], p[1], { a, y: .78 }); boxAt(p[0], p[1], a, .95, 1.02, .82, .4); } { let p = side(9.5, 1.95); put('boat', p[0], p[1], { a: a + Math.PI / 2, y: -.28, float: 1 }); p = side(13, -2.1); put('boat', p[0], p[1], { a: a - Math.PI / 2 + .15, y: -.28, float: 1 }); p = side(-4, 2.6); sign(4, p[0], p[1], a + Math.PI, [a + Math.PI / 2 + Math.PI]); p = side(14.2, .55); crate(p[0], p[1], { y: .82, bare: 0 }); p = side(14.1, -.5); barrel(p[0], p[1], { y: .82, bare: 0 }); p = side(-2, 1.4); lamp(p[0], p[1], a); }
      [[-1.5, 8, 'parasol', 0], [-1.8, 12.5, 'castle', 0], [-1.3, -8, 'parasol', 1.4]].forEach(q => { let k = q[0], p = side(k, q[1]); for (let n = 0; n < 60 && hAt(p[0], p[1]) < 1.0; n++) { k -= .3; p = side(k, q[1]); } for (let n = 0; n < 60 && hAt(p[0], p[1]) > 1.6; n++) { k += .3; p = side(k, q[1]); } put(q[2], p[0], p[1], { a: q[3] + a, r: q[2] === 'castle' ? .7 : .08, h: q[2] === 'castle' ? .8 : 0, bare: 1.8 }); }); X.dock = S(6);
      chest(30.6, -2.6, .4, ['coin', 'coin', 'key', 'cake']); put('parasol', 26.4, .6, { a: 2, r: .08, bare: 1.4 }); put('blanket', 26.2, 2.0, { a: .5, bare: 1.8 }); RES.push([30, -2, 5]); }
    // 过河的木桥：一整块几何体
    { const mx = 121, mz = 58, n = V3(-.203, 0, .979), E = s => { let t = 0; while (t < 34 && hAt(mx + n.x * s * t, mz + n.z * s * t) < 1.25) t += .25; return t + .6; }, tA = E(1), tB = E(-1), len = tA + tB, N = Math.ceil(len / .34), Y = [hAt(mx + n.x * tA, mz + n.z * tA) + .06, hAt(mx - n.x * tB, mz - n.z * tB) + .06], a = Math.atan2(n.x, n.z), at2 = t => { const q = tA - t * len; return [mx + n.x * q, lerp(Y[0], Y[1], t) + Math.sin(t * Math.PI) * 1.5, mz + n.z * q]; }, G = [], kit = FieldKit(T), WC = [0x9a6b3f, 0xa5764a, 0x8c6038];
      for (let i = 0; i <= N; i++) { const p = at2(i / N); G.push(kit.P(new T.BoxGeometry(2.3, .07, .30), WC[i % 3], { p, r: [0, a, 0] })); } const R = [1.1, -1.1], rx = n.z, rz = -n.x;
      R.forEach(s => { const top = [], M2 = Math.round(len / 2.6); for (let i = 0; i <= M2; i++) { const p = at2(i / M2); G.push(kit.P(new T.CylinderGeometry(.07, .08, 1.25, 8), 0x7a5130, { p: [p[0] + rx * s, p[1] + .50, p[2] + rz * s] }), kit.P(new T.SphereGeometry(.09, 8, 6), 0xb98a56, { p: [p[0] + rx * s, p[1] + 1.14, p[2] + rz * s] })); top.push(V3(p[0] + rx * s, p[1] + 1.02, p[2] + rz * s)); if (i % 2 === 1) G.push(kit.P(new T.CylinderGeometry(.11, .13, 5, 8), 0x6a4628, { p: [p[0] + rx * s * .8, p[1] - 2.5, p[2] + rz * s * .8] })); if (i < M2) { const q = at2((i + .5) / M2); top.push(V3(q[0] + rx * s, q[1] + .86, q[2] + rz * s)); } } G.push(kit.P(new T.TubeGeometry(new T.CatmullRomCurve3(top), M2 * 6, .030, 5), 0xd9c79c)); });
      const B = 24; for (let i = 0; i < B; i++) { const p = at2((i + .5) / B); boxAt(p[0], p[2], a, 1.12, len / B / 2 + .1, p[1] + .035, p[1] - .4); } X.bridge = kit.J(G); const e = at2(0), e2 = at2(1); lamp(e[0] + rx * 1.7, e[2] + rz * 1.7, 0); lamp(e2[0] - rx * 1.7, e2[2] - rz * 1.7, 3); sign(2, e[0] - rx * 2 + n.x * 1.6, e[2] - rz * 2 + n.z * 1.6, 0, [.5]); RES.push([e[0], e[2], 5], [e2[0], e2[2], 5]); X.bridgeEnd = e; for (let i = 1; i < 8; i += 1) { const p = at2(i / 8); item('coin', p[0], p[2], { y: p[1] + .1 }); } }
    // 灯塔、石拱、崖顶
    chest(TOWER[0] + 7.4, TOWER[1] + 2, 1.2, ['coin', 'coin', 'crystal', 'letter']); crate(TOWER[0] - 6.4, TOWER[1] + 1); barrel(TOWER[0] - 6.2, TOWER[1] + 2.4); item('book', TOWER[0] + 2, TOWER[1] + 7.2); chest(-44.5, 97.2, .5, ['coin', 'key', 'feather']);
    chest(FALL.cx - 6, FALL.cz + 6, 1.8, ['coin', 'coin', 'coin', 'crystal', 'gift']); chest(-176, 66, 1.5, ['coin', 'coin', 'bell', 'letter']); chest(176, -118, -1.5, ['coin', 'coin', 'coin', 'umbrella']);
    // 会弹人的大蘑菇、上升的风
    [[-19, 147, 1], [-24, 141.5, 1.15], [10, 138, .9], [-62, 60, 1.1], [86, 108, 1], [-30, 74, 1]].forEach(m => { const q = put('bounce', m[0], m[1], { s: m[2], bare: 1.3 * m[2] }); q.sq = 0; MUSH.push(q); RES.push([m[0], m[1], 3]); [2.6, 4, 5.4].forEach(h => item('coin', m[0], m[1], { y: q.y + h })); });
    const foot = (cx, cz, tx, tz, lo) => { const d = Math.hypot(tx - cx, tz - cz), ux = (tx - cx) / d, uz = (tz - cz) / d; for (let t = 0; t < 160; t += .5) { const x = cx + ux * t, z = cz + uz * t; if (hAt(x, z) < lo) return [x + ux * 3, z + uz * 3]; } return [tx, tz]; };
    [[FALL.cx, FALL.cz, -60, 50, 20, 56], [TOWER[0], TOWER[1], 118, 40, 14, 44], [-176, 66, -60, 84, 14, 40], [176, -118, 120, -60, 24, 56]].forEach((w, i) => { const p = foot(w[0], w[1], w[2], w[3], w[4]); wind(p[0], p[1], w[5]); if (!i) sign(1, p[0] + 5, p[1] + 4, .6, [-.5]); }); wind(-11.5, 144, 22);
    function wind(x, z, top) { const y = hAt(x, z); WIND.push({ x, z, r: 2.4, y, top: y + 8 < top ? top : y + 14 }); RES.push([x, z, 5]); for (let i = 0; i < 4; i++) item('coin', x, z, { y: y + 5 + i * (WIND[WIND.length - 1].top - y - 6) / 4 }); }
    // 路上的金币、路边的灯
    { let acc = 0; for (let i = 0; i < PATH.length - 1; i++) { const A = PATH[i], B = PATH[i + 1], d = Math.hypot(B[0] - A[0], B[1] - A[1]); for (let t = 0; t < d; t += 2.4) { acc++; if (acc % 12 < 5 && acc > 6) { const x = lerp(A[0], B[0], t / d), z = lerp(A[1], B[1], t / d); item('coin', x, z); } } const s = (i % 2 ? 1 : -1) * 2.7, nx = -(B[1] - A[1]) / d, nz = (B[0] - A[0]) / d; if (i && i < PATH.length - 2) lamp(A[0] + nx * s, A[1] + nz * s, rnd() * 6); } }
  }
  // 种完树以后：树下的果子和蘑菇，草地上的花，沙滩上的贝壳，山上的水晶
  function scatter(OAK, PINE) {
    const clear = (x, z) => !SOLID.some(o => Math.hypot(o.x - x, o.z - z) < o.r + .35) && segD(x, z, PATH) > 1.4, by = (L, n, ks, r0, r1) => { for (let i = 0, g = 0; i < n && g < n * 8 && L.length; g++) { const t = pick(L), a = rnd() * 6.28, r = lerp(r0, r1, rnd()), x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (hAt(x, z) < 1.8 || !clear(x, z) || nAt(x, z).y < .8) continue; item(pick(ks), x, z); i++; } };
    const near = (L, x, z, r) => L.filter(t => Math.hypot(t.x - x, t.z - z) < r);
    by(near(OAK, 0, 130, 70), 26, ['apple', 'apple', 'orange', 'pear', 'acorn', 'leaf'], 1.1, 3); by(OAK, 52, ['apple', 'orange', 'pear', 'acorn', 'leaf', 'mushroom', 'mushroom'], 1.1, 3.2); by(PINE, 26, ['mushroom', 'acorn', 'feather'], 1, 3);
    const spot = (n, ks, ok, o) => { for (let i = 0, g = 0; i < n && g < 6000; g++) { const x = (rnd() - .5) * 560, z = (rnd() - .5) * 560, h = hAt(x, z); if (!ok(x, z, h) || !clear(x, z)) continue; item(pick(ks), x, z, o); i++; } };
    spot(46, ['flower', 'flower', 'feather', 'strawberry'], (x, z, h) => h > 3 && h < 30 && nAt(x, z).y > .92); spot(44, ['shell', 'shell', 'starfish'], (x, z, h) => h > .35 && h < 1.5); spot(22, ['crystal'], (x, z, h) => h > 34 && h < 78 && nAt(x, z).y > .62); spot(10, ['egg'], (x, z, h) => h > 10 && h < 40 && nAt(x, z).y > .85); spot(8, ['banana', 'watermelon'], (x, z, h) => h > 2 && h < 5 && nAt(x, z).y > .9);
    { const d = X.dock; spot(12, ['shell', 'starfish'], (x, z, h) => h > .35 && h < 1.5 && Math.hypot(x - d[0], z - d[1]) < 26); } spot(12, ['flower', 'apple', 'feather', 'leaf', 'egg'], (x, z) => Math.hypot(x - 4, z - 160) < 17 && Math.hypot(x - 4, z - 172) > 4 && nAt(x, z).y > .8);
    BALLS.forEach(ballHome); OAK.forEach(t => { t.sh = 0; }); X.oaks = OAK;
  }

  // ---------- 画 ----------
  const IM = {}, PICK = new Set(Object.keys(WORD)), CAP = 14; let M1, M2, MG; const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e4 = new T.Euler(), v4 = V3(), s4 = V3();
  const BIG = { tent: 1, windmill: 1, blades: 1, stall: 1, well: 1, kite: 1, parasol: 1, boat: 1, dock: 1, hay: 1, bounce: 1, cart: 1, bunting: 1 };
  const solid = g => toon({ vertexColors: true, side: T.DoubleSide }, .30, g);
  function build() {
    M1 = solid(); M2 = solid(.34); MG = new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }); const n = {}; ITEMS.forEach(i => { n[i.k] = (n[i.k] || 0) + 1; }); Object.keys(WORD).forEach(k => { n[k] = (n[k] || 0) + CAP; }); Object.keys(PUT).forEach(k => { n[k] = (n[k] || 0) + PUT[k].length; }); n.chestLid = CHEST.length; n.ball = BALLS.length;
    Object.keys(n).forEach(k => { const g = K[k](); if (k === 'chestLid') g.translate(0, 0, -.31); const q = new T.InstancedMesh(g, k === 'lampGlass' ? MG : PICK.has(k) ? M2 : M1, n[k]); q.frustumCulled = false; q.castShadow = k !== 'lampGlass'; q.receiveShadow = true; q.count = 0; q.visible = false; IM[k] = q; scene.add(q); });
    { const q = new T.Mesh(X.bridge, M1); q.castShadow = q.receiveShadow = true; scene.add(q); } X.late.forEach(q => scene.add(q)); fx(); fire(); winds(); glows();
  }
  const set = (k, x, y, z, a, s, rx, rz, sy) => { const q = IM[k]; q.setMatrixAt(q.count++, m4.compose(v4.set(x, y, z), q4.setFromEuler(e4.set(rx || 0, a, rz || 0, 'YXZ')), s4.set(s, sy == null ? s : sy, s))); };
  let pt = 0;
  function drawAll(t) {
    const c = camera.position, f = U.uCF.value; for (const k in IM) IM[k].count = 0; const see = (x, z, R) => { const dx = x - c.x, dz = z - c.z, d = dx * dx + dz * dz; return d < R * R && (d < 1600 || dx * f.x + dz * f.z > Math.sqrt(d) * .2); };
    for (const k in PUT) { const R = k === 'windmill' || k === 'blades' ? 700 : BIG[k] ? 260 : 120; PUT[k].forEach(p => { if (p.gone || !see(p.x, p.z, R)) return;
      if (p.spin) set(k, p.x, p.y, p.z, p.a, 1, 0, t * .55); else if (p.float) set(k, p.x, p.y + Math.sin(t * 1.1 + p.x) * .05, p.z, p.a, 1, Math.sin(t * .9 + p.z) * .03, Math.sin(t * .7) * .03);
      else if (p.fly) set(k, p.x + Math.sin(t * .4) * 3, p.y + Math.sin(t * .9) * 1.2, p.z + Math.cos(t * .3) * 2, 2.6 + Math.sin(t * .5) * .3, 1.5, -.5, Math.sin(t * 1.3) * .22); else if (p.sq != null) { const q = Math.sin(p.sq * 16) * p.sq * .55; set(k, p.x, p.y - .04, p.z, p.a, p.s * (1 + q * .4), 0, 0, p.s * (1 - q)); } else if (p.hit) set(k, p.x + Math.sin(t * 60) * .03, p.y, p.z, p.a, p.s); else set(k, p.x, p.y, p.z, p.a, p.s); }); }
    CHEST.forEach(q => { if (see(q.x, q.z, 120)) set('chestLid', q.x - Math.sin(q.a) * .31, q.y + .55, q.z - Math.cos(q.a) * .31, q.a, 1, 0, 0); if (IM.chestLid.count && q.open && see(q.x, q.z, 120)) IM.chestLid.setMatrixAt(IM.chestLid.count - 1, m4.compose(v4, q4.setFromEuler(e4.set(-q.open * 1.9, q.a, 0, 'YXZ')), s4.set(1, 1, 1))); });
    const bob = i => (i.still ? 0 : .26 + Math.sin(t * 2.2 + i.ph) * .06), spin = i => (i.still ? i.a : i.a + t * (i.k === 'coin' ? 2.2 : .8));
    ITEMS.forEach(i => { if (i.hide || !see(i.x, i.z, 78)) return; const g = i.up; if (g == null) set(i.k, i.x, i.y + bob(i), i.z, spin(i), i.s * 1.25); else { const u = g / .42; set(i.k, lerp(i.x, HERO.pos.x, u * u), i.y + .3 + Math.sin(u * 2.2) * 1.5, lerp(i.z, HERO.pos.z, u * u), spin(i) + u * 9, i.s * 1.25 * (1 - u * u * .85)); } });
    BALLS.forEach(b => { if (!see(b.p.x, b.p.z, 120)) return; IM.ball.setMatrixAt(IM.ball.count++, m4.compose(b.p, b.q, s4.set(1, 1, 1))); });
    for (const k in IM) { const q = IM[k]; q.visible = q.count > 0; if (q.visible) q.instanceMatrix.needsUpdate = true; } void pt;
  }

  // ---------- 粒子：碎木片、亮星星、树叶、水花 ----------
  const PN = 260, PA = new Float32Array(PN * 4), PC = new Float32Array(PN * 4), PP = [...Array(PN)].map(() => ({ l: 0 })); let pg, pi = 0;
  function fx() {
    pg = new T.PlaneGeometry(1, 1); pg.setAttribute('aO', new T.InstancedBufferAttribute(PA, 4)); pg.setAttribute('aC', new T.InstancedBufferAttribute(PC, 4));
    const m = mat(`attribute vec4 aO, aC; varying vec2 vU; varying vec4 vC; varying vec3 vP; void main() { vU = uv * 2. - 1.; vC = aC; vP = aO.xyz; float a = aC.w * 9. + uTime * 4. * step(1., aC.w); vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy; vec4 v = viewMatrix * vec4(aO.xyz, 1.); v.xy += q * abs(aO.w); gl_Position = projectionMatrix * v; }`,
      `varying vec2 vU; varying vec4 vC; varying vec3 vP; void main() { float k = floor(vC.w), l = length(vU), a = k < .5 ? smoothstep(1., .55, l) : k < 1.5 ? step(abs(vU.y), .55) : k < 2.5 ? smoothstep(.16, .04, abs(vU.x * vU.y)) * smoothstep(1., .3, l) : smoothstep(1., .9, l + abs(vU.y) * .9); if (a < .05) discard; vec3 c = vC.rgb * (k > 1.5 && k < 2.5 ? vec3(1.9) : uSkyC * 1.1 + uSunC * .85); gl_FragColor = vec4(airFog(c, vP), a); }`, { transparent: true, depthWrite: false, side: T.DoubleSide });
    const q = new T.InstancedMesh(pg, m, PN); q.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); q.frustumCulled = false; q.renderOrder = 9; scene.add(q);
  }
  // 种类：0 圆点（水花、灰）、1 木片、2 星星、3 树叶
  function burst(x, y, z, n, kind, hex, pw, size) { const c = C(hex); for (let i = 0; i < n; i++) { const p = PP[pi], a = Math.random() * 6.28, u = Math.random(); Object.assign(p, { x: x + Math.cos(a) * .2, y: y + (u - .5) * .3, z: z + Math.sin(a) * .2, vx: Math.cos(a) * pw * (.4 + u * .8), vy: pw * (.5 + Math.random() * .9), vz: Math.sin(a) * pw * (.4 + u * .8), l: .5 + Math.random() * .5, m: 1, s: (size || (kind === 1 ? .16 : .13)) * (.6 + Math.random() * .8), g: kind === 2 ? 3 : kind === 3 ? 2.2 : 12 }); p.m = p.l; const k = pi * 4, v = .8 + Math.random() * .4; PC[k] = c.r * v; PC[k + 1] = c.g * v; PC[k + 2] = c.b * v; PC[k + 3] = kind + Math.random() * .9; pi = (pi + 1) % PN; } }
  function fxTick(dt) { PP.forEach((p, i) => { const k = i * 4; if (p.l <= 0) { PA[k + 3] = 0; return; } p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = hAt(p.x, p.z) + .04; if (p.y < g && p.g > 4) { p.y = g; p.vy *= -.3; p.vx *= .6; p.vz *= .6; } PA[k] = p.x; PA[k + 1] = p.y; PA[k + 2] = p.z; PA[k + 3] = p.l > 0 ? p.s * Math.min(1, p.l / p.m * 2.5) : 0; }); pg.attributes.aO.needsUpdate = pg.attributes.aC.needsUpdate = true; }

  // 篝火：三层朝着镜头的火苗，用噪声往上推
  let fm; function fire() {
    const f = FIRE[0]; fm = mat(`varying vec2 vU; uniform float uOn; void main() { vU = uv; vec4 v = viewMatrix * vec4(${f.x.toFixed(2)}, ${(f.y + .10).toFixed(2)}, ${f.z.toFixed(2)}, 1.); v.xy += vec2(position.x * .95, (position.y + .5) * 1.45) * uOn; gl_Position = projectionMatrix * v; }`,
      `varying vec2 vU; uniform float uOn; void main() { vec2 u = vec2(vU.x * 2. - 1., vU.y); float n = texture(uNz, vec2(u.x * .16, u.y * .20 - uTime * .55)).g, n2 = texture(uNz, vec2(u.x * .30 + .4, u.y * .34 - uTime * .9)).b; float w = (1. - u.y) * (.62 + .20 * sin(u.y * 5. - uTime * 6.)), d = abs(u.x + (n - .5) * .75 * u.y) / max(w, .02) + u.y * .55 + (n2 - .5) * .7; float a = smoothstep(1.02, .86, d); if (a < .02 || uOn < .02) discard; vec3 c = mix(vec3(3.2, 2.5, 1.0), mix(vec3(2.6, 1.15, .20), vec3(1.7, .34, .06), smoothstep(.55, .95, d)), smoothstep(.25, .62, d)); gl_FragColor = vec4(c, a); }`, { uni: { uOn: { value: 1 } }, transparent: true, depthWrite: false, side: T.DoubleSide });
    const q = new T.Mesh(new T.PlaneGeometry(1, 1), fm); q.frustumCulled = false; q.renderOrder = 7; scene.add(q);
  }
  // 上升的风：一圈圈往上转的白线，远处也看得见
  function winds() {
    const n = 34, N = WIND.length * n, a = new Float32Array(N * 4), b = new Float32Array(N * 4); WIND.forEach((w, i) => { for (let j = 0; j < n; j++) { a.set([w.x, w.y, w.z, w.top - w.y], (i * n + j) * 4); b.set([rnd(), rnd(), rnd(), rnd()], (i * n + j) * 4); } });
    const g = new T.PlaneGeometry(1, 1, 10, 1); g.setAttribute('aW', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('aR', new T.InstancedBufferAttribute(b, 4));
    const m = mat(`attribute vec4 aW, aR; varying float vA; varying vec2 vU; varying vec3 vP; void main() { float t = fract(aR.x + uTime * (.10 + aR.y * .08)), an = aR.z * 6.283 + t * 9. + position.x * (.9 + aR.y * .7), r = (1.0 + aR.w * 1.5) * (.8 + .5 * t); vec3 p = aW.xyz + vec3(cos(an) * r, t * aW.w + position.x * .5 + position.y * mix(.05, .13, aR.y), sin(an) * r); vU = uv; vA = sin(t * 3.1416) * (.35 + .4 * aR.y); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      `varying float vA; varying vec2 vU; varying vec3 vP; void main() { gl_FragColor = vec4(airFog((uSkyC + uSunC) * .95, vP), vA * smoothstep(0., .4, vU.x) * smoothstep(1., .6, vU.x) * smoothstep(.5, .15, abs(vU.y - .5))); }`, { transparent: true, depthWrite: false, side: T.DoubleSide });
    const q = new T.InstancedMesh(g, m, N); q.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); q.frustumCulled = false; q.renderOrder = 7; scene.add(q);
  }
  // 傍晚的灯：一团暖光；篝火也有一团
  let gm; function glows() {
    const L = LAMPS.concat([V3(FIRE[0].x, FIRE[0].y + .5, FIRE[0].z)]), a = new Float32Array(L.length * 4); L.forEach((p, i) => a.set([p.x, p.y, p.z, i === L.length - 1 ? 2 : 1], i * 4)); const g = new T.PlaneGeometry(2, 2); g.setAttribute('aO', new T.InstancedBufferAttribute(a, 4));
    gm = mat(`attribute vec4 aO; uniform float uN, uF; varying vec2 vU; varying float vA; void main() { vU = position.xy; float f = step(1.5, aO.w); vA = mix(uN, uF * (.55 + .45 * uN) * (.9 + .1 * sin(uTime * 13.)), f); vec4 v = viewMatrix * vec4(aO.xyz, 1.); v.xy += position.xy * mix(1.5, 2.6, f); v.z += .4; gl_Position = projectionMatrix * v; }`, `varying vec2 vU; varying float vA; void main() { float r = max(0., 1. - length(vU)); gl_FragColor = vec4(vec3(1., .62, .22) * (r * r * .75 + pow(r, 9.) * 1.5) * vA, 1.); }`, { uni: { uN: { value: 0 }, uF: { value: 1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    const q = new T.InstancedMesh(g, gm, L.length); q.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(16), 16); q.frustumCulled = false; q.renderOrder = 10; scene.add(q);
  }

  // ---------- 球 ----------
  const BALLS = [[2.4, 163], [49, 111], [7, 58]].map(h => ({ h, p: V3(), v: V3(), q: new T.Quaternion(), r: .30 }));
  const ballHome = b => { b.p.set(b.h[0], hAt(b.h[0], b.h[1]) + b.r, b.h[1]); b.v.set(0, 0, 0); };
  function ballTick(dt, b) {
    const p = b.p, h = HERO.pos, dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz), sp = Math.hypot(HERO.vel.x, HERO.vel.z); if (d < .62 && p.y - h.y < 1.2 && p.y - h.y > -.5) { const k = Math.max(0, (HERO.vel.x * dx + HERO.vel.z * dz) / (d || 1)); p.x = h.x + dx / (d || 1) * .63; p.z = h.z + dz / (d || 1) * .63; if (k > .4 || sp < .4) { b.v.x = dx / (d || 1) * (k * 1.75 + .5) + HERO.vel.x * .3; b.v.z = dz / (d || 1) * (k * 1.75 + .5) + HERO.vel.z * .3; if (k > 3.4) { b.v.y = 2.6 + k * .35; sfx('kick'); } } }
    if (d > 110 && !b.v.lengthSq()) return; const g = Math.max(hAt(p.x, p.z), -.12) + b.r, n = nAt(p.x, p.z); b.v.y -= 15 * dt; p.addScaledVector(b.v, dt); if (p.y < g) { p.y = g; if (b.v.y < -2) { b.v.y *= -.5; } else b.v.y = 0; const w = g < .2; if (!w) { b.v.x += n.x * 9 * dt; b.v.z += n.z * 9 * dt; } const k = Math.exp(-dt * (w ? 1.6 : 1.15)); b.v.x *= k; b.v.z *= k; if (Math.hypot(b.v.x, b.v.z) < .25 && n.y > .985) b.v.x = b.v.z = 0; }
    SOLID.forEach(o => { const x = p.x - o.x, z = p.z - o.z, r = o.r + b.r, q = Math.hypot(x, z); if (q < r && (o.top == null || p.y < o.top)) { const ux = x / (q || 1), uz = z / (q || 1), vn2 = b.v.x * ux + b.v.z * uz; p.x = o.x + ux * r; p.z = o.z + uz * r; if (vn2 < 0) { b.v.x -= ux * vn2 * 1.6; b.v.z -= uz * vn2 * 1.6; } } });
    const s = Math.hypot(b.v.x, b.v.z); if (s > .02) b.q.premultiply(q4.setFromAxisAngle(v4.set(b.v.z / s, 0, -b.v.x / s), s / b.r * dt)); if (d > 110 && Math.hypot(p.x - b.h[0], p.z - b.h[1]) > 1) ballHome(b);
  }

  // ---------- 捡、掉、敲 ----------
  const BAG = {}; let got = 0;
  function drop(k, x, y, z, a, pw) { let i = ITEMS.find(q => q.dyn && q.hide && q.k === k); if (!i) { if (ITEMS.filter(q => q.dyn && q.k === k).length >= CAP) return; i = { k, dyn: 1 }; ITEMS.push(i); } Object.assign(i, { x, y, z, a: 0, s: 1, ph: rnd() * 6, hide: 0, up: null, still: 0, wait: .55, v: V3(Math.sin(a) * pw, 4.6, Math.cos(a) * pw) }); }
  function take(i) { i.up = 0; BAG[i.k] = (BAG[i.k] || 0) + 1; const first = BAG[i.k] === 1; got++; sfx(i.k === 'coin' ? 'coin' : 'pick'); burst(i.x, i.y + .5, i.z, i.k === 'coin' ? 5 : 8, 2, i.k === 'coin' ? '#ffd95e' : '#fff0b0', 1.4, .16); if (i.k !== 'coin' || first) voice(en(i.k)); toast(i.k, first); bagBtn(); }
  function smash(q) { if (q.gone) return; q.gone = 1; q.solid.r = 0; const c = q.k === 'pot' ? '#c8713e' : '#a5764a'; burst(q.x, q.y + .45, q.z, 18, 1, c, 3.2, .26); burst(q.x, q.y + .3, q.z, 8, 0, '#d9c9a8', 1.6, .34); sfx(q.k === 'pot' ? 'pot' : 'crack'); const n = 1 + (rnd() < .5 ? 1 : 0); for (let i = 0; i < n; i++) drop(pick(['coin', 'coin', 'apple', 'bread', 'carrot', 'milk', 'egg', 'honey', 'corn', 'bell', 'feather']), q.x, q.y + .4, q.z, rnd() * 6.28, 1.7); }
  function shake(t) { t.sh = 1; sfx('leaves'); HERO.reach = 1; burst(t.x, t.y + 3.4 * t.s, t.z, 26, 3, '#7fb23a', 2.2, .22); const a = Math.atan2(HERO.pos.x - t.x, HERO.pos.z - t.z); [0, 1].forEach(i => drop(pick(['apple', 'apple', 'orange', 'pear', 'acorn', 'leaf']), t.x, t.y + 2.6, t.z, a + (i - .5) * 1.1, 1.6)); }
  let cur = null;
  function scan() {
    const p = HERO.pos; let b = null, bd = 9; const tryIt = (x, z, r, o) => { const d = Math.hypot(x - p.x, z - p.z); if (d < r && d < bd) { bd = d; b = o; } };
    ACT.forEach(a => { if (Math.abs(a.y - p.y) < 2 && a.say()) tryIt(a.x, a.z, a.r, a); }); BREAK.forEach(q => { if (!q.gone && Math.abs(q.y - p.y) < 1) tryIt(q.x, q.z, 1.35, { say: () => '敲开', fn: () => { HERO.reach = 1; q.hit = 1; setTimeout(() => { q.hit = 0; smash(q); }, SHOT ? 0 : 130); } }); });
    if (!b && X.oaks) X.oaks.forEach(t => { if (!t.sh && Math.abs(t.y - p.y) < 1.5) tryIt(t.x, t.z, 1.15 + .42 * t.s, { say: () => '摇一摇', fn: () => shake(t) }); }); cur = HERO.swim || !HERO.ground ? null : b; const el = $('#act'); if (el) { const s = cur ? cur.say() : ''; if (el.dataset.s !== s) { el.dataset.s = s; el.textContent = s; el.classList.toggle('on', !!s); } }
  }
  function act() { if (cur) { cur.fn(); cur = null; scan(); return true; } return false; }
  let st = 0, night = 0;
  function tick(dt) {
    const t = U.uTime.value, p = HERO.pos; fxTick(dt); BALLS.forEach(b => ballTick(dt, b));
    ITEMS.forEach(i => {
      if (i.hide) { if (!i.dyn && (i.back -= dt) < 0 && Math.hypot(i.x - p.x, i.z - p.z) > 34) { i.hide = 0; i.up = null; } return; } if (i.up != null) { i.up += dt; if (i.up > .42) { i.hide = 1; i.back = 120; } return; }
      if (i.v) { i.v.y -= 13 * dt; i.x += i.v.x * dt; i.y += i.v.y * dt; i.z += i.v.z * dt; const g = X.ground(i.x, i.z, i.y + .3); if (i.y < g && i.v.y < 0) { i.y = g; i.v.y *= -.42; i.v.x *= .5; i.v.z *= .5; if (i.v.y < 1) i.v = null; } } if (i.wait > 0) { i.wait -= dt; return; }
      const dx = i.x - p.x, dz = i.z - p.z, d = dx * dx + dz * dz; if (d < .85 && i.y - p.y < 1.9 && i.y - p.y > -1.1) take(i);
    });
    CHEST.forEach(q => { if (q.on && q.open < 1) q.open = Math.min(1, q.open + dt * 2.6); });
    MUSH.forEach(q => { q.sq = Math.max(0, q.sq - dt * 1.5); const d = Math.hypot(q.x - p.x, q.z - p.z), top = q.y + 1.02 * q.s; if (d < 1.0 * q.s && p.y < top + .12 && p.y > top - 1.05 && HERO.vel.y <= .1 && (!HERO.ground || d < .9 * q.s)) { if (p.y > top - .55 || HERO.vel.y < -1) { HERO.vel.y = 13.5; p.y = top; HERO.ground = false; HERO.glide = false; q.sq = 1; sfx('boing'); burst(q.x, top, q.z, 10, 0, '#fff0d0', 2, .2); } else if (d > .34 * q.s) { HERO.vel.y = 7.2; HERO.ground = false; q.sq = .6; sfx('boing'); } } });
    HERO.lift = 0; WIND.forEach(w => { if (Math.hypot(w.x - p.x, w.z - p.z) < w.r && p.y < w.top) HERO.lift = p.y < w.top - 3 ? 1 : .35; });
    if (HERO.lift && !HERO.ground && HERO.hold) { if (!HERO.lw) sfx('whoosh'); HERO.lw = 1; } else HERO.lw = 0;
    const el = U.uSun.value.y; night = sst(.45, .16, el); gm.uniforms.uN.value = night; fm.uniforms.uOn.value = lerp(fm.uniforms.uOn.value, FIRE[0].on, 1 - Math.exp(-dt * 6)); gm.uniforms.uF.value = fm.uniforms.uOn.value; MG.color.setScalar(.95 + night * 1.5);
    if (FIRE[0].on && Math.random() < dt * 5 && Math.hypot(FIRE[0].x - p.x, FIRE[0].z - p.z) < 40) { burst(FIRE[0].x, FIRE[0].y + .8, FIRE[0].z, 1, 2, '#ffb050', .7, .09); }
    if ((st -= dt) < 0) { st = .12; scan(); } ambient(dt, p); drawAll(t);
  }

  // ---------- 字 ----------
  const TH = {}; let rt2, sc2, cm2, mt2;
  function thumb(k) {   // 道具的小图：用同一个模型画一张 112×112
    if (TH[k]) return TH[k]; const S = 112, R = X.renderer; if (!rt2) { rt2 = new T.WebGLRenderTarget(S, S, { samples: 4 }); sc2 = new T.Scene(); cm2 = new T.PerspectiveCamera(30, 1, .01, 20); const a = new T.DirectionalLight(0xfff0cf, 4), b = new T.HemisphereLight(0xc8dcf0, 0x9aa870, 2); a.position.set(-2, 3, 3); sc2.add(a, b); mt2 = new T.MeshToonMaterial({ vertexColors: true, side: T.DoubleSide, gradientMap: X.rampT }); }
    const g = IM[k] ? IM[k].geometry : K[k](); g.computeBoundingSphere(); const c = g.boundingSphere, q = new T.Mesh(g, mt2), D = c.radius / Math.sin(.2618) * 1.0; sc2.add(q); cm2.position.set(c.center.x + D * .42, c.center.y + D * .34, c.center.z + D * .84); cm2.lookAt(c.center); const old = R.getRenderTarget(), se = R.shadowMap.enabled; R.shadowMap.enabled = false; R.setRenderTarget(rt2); R.setClearColor(0, 0); R.clear(); R.render(sc2, cm2); const px = new Uint8Array(S * S * 4); R.readRenderTargetPixels(rt2, 0, 0, S, S, px); R.setRenderTarget(old); R.shadowMap.enabled = se; sc2.remove(q);
    const e = document.createElement('canvas'); e.width = e.height = S; const x = e.getContext('2d'), im = x.createImageData(S, S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = ((S - 1 - j) * S + i) * 4, b = (j * S + i) * 4; for (let n = 0; n < 3; n++) im.data[b + n] = 255 * Math.pow(px[a + n] / 255, 1 / 2.2); im.data[b + 3] = px[a + 3]; } x.putImageData(im, 0, 0); return (TH[k] = e.toDataURL());
  }
  function toast(k, first) { const b = $('#got'); if (!b) return; [...b.children].forEach(c => { if (c.dataset.k === k) c.remove(); }); const d = document.createElement('div'); d.dataset.k = k; d.innerHTML = '<img alt="" src="' + thumb(k) + '"><b>' + en(k) + '</b><span>' + zh(k) + '</span><i>' + (first ? '新' : '×' + BAG[k]) + '</i>'; b.appendChild(d); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => d.classList.add('off'), 2600); setTimeout(() => d.remove(), 3100); }
  function bagBtn() { const b = $('#bag b'); if (b) b.textContent = Object.keys(BAG).length + '/' + Object.keys(WORD).length; }
  function bagSheet() { const s = $('#sheet'), g = $('#grid'); if (!s) return; const on = s.hidden; if (!on) { s.hidden = true; return; } g.innerHTML = Object.keys(WORD).map(k => '<button data-k="' + k + '" class="' + (BAG[k] ? '' : 'no') + '"><img alt="" src="' + thumb(k) + '"><b>' + (BAG[k] ? en(k) : '？') + '</b><span>' + (BAG[k] ? zh(k) + ' ×' + BAG[k] : '还没找到') + '</span></button>').join(''); s.hidden = false; }
  let sayT = 0; function say(a, b) { const e = $('#say'); if (e) { e.innerHTML = '<b></b><span></span>'; e.firstChild.textContent = a; e.lastChild.textContent = b; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), 5200); } sfx('page'); voice(a); }

  // ---------- 声音：单词是提前合成好的配音；音效和风声都是现场算出来的 ----------
  let ac = null, out, nz, mute = false, wg; const VB = {};
  function audio(given) { if (ac || SHOT && !given) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = given || new A(); out = ac.createGain(); out.gain.value = .9; out.connect(ac.destination); nz = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(); wg = ac.createGain(); s.buffer = nz; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; wg.gain.value = 0; s.connect(f).connect(wg).connect(out); s.start(); }
  const tone = (f0, f1, t, d, v, ty) => { const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.type = ty || 'triangle'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0008, n + d); o.connect(g).connect(out); o.start(n); o.stop(n + d + .02); };
  const hiss = (f, q, t, d, v, f1) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime + t; s.buffer = nz; b.type = 'bandpass'; b.frequency.setValueAtTime(f, n); if (f1) b.frequency.exponentialRampToValueAtTime(f1, n + d); b.Q.value = q; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + d); s.connect(b).connect(g).connect(out); s.start(n, Math.random()); s.stop(n + d + .02); };
  function sfx(k) {
    if (!ac || mute) return; const S = { pick: () => { tone(660, 670, 0, .12, .16); tone(990, 1000, .07, .20, .16); }, coin: () => { tone(1180, 1190, 0, .07, .10, 'square'); tone(1570, 1580, .06, .22, .09, 'square'); }, chest: () => { hiss(500, 2, 0, .22, .30, 260); [523, 659, 784, 1047].forEach((f, i) => tone(f, f * 1.005, .25 + i * .09, .34, .15)); }, crack: () => { hiss(1400, .8, 0, .12, .7, 500); hiss(600, 1.2, .03, .22, .5, 240); tone(180, 70, 0, .14, .35); }, pot: () => { hiss(3200, 1.5, 0, .14, .5, 1600); tone(900, 500, 0, .09, .16); tone(1300, 800, .04, .10, .12); }, boing: () => tone(150, 620, 0, .34, .34, 'sine'), kick: () => { tone(170, 70, 0, .13, .5, 'sine'); hiss(900, .7, 0, .06, .25); }, leaves: () => [0, .1, .22].forEach(t => hiss(3600, .6, t, .20, .28, 2400)), splash: () => { hiss(900, .5, 0, .42, .6, 2600); tone(300, 120, 0, .16, .2, 'sine'); }, whoosh: () => hiss(380, .7, 0, .9, .5, 1500), pop: () => tone(300, 760, 0, .10, .25, 'sine'), fire: () => hiss(700, .5, 0, .5, .4, 300), puff: () => hiss(1500, .5, 0, .4, .3, 400), page: () => hiss(2600, .8, 0, .12, .16, 1800), jump: () => tone(260, 420, 0, .12, .10, 'sine'), land: () => { tone(120, 60, 0, .10, .28, 'sine'); hiss(800, .6, 0, .10, .16); },
      step: () => hiss(HERO.wood ? 420 : 1500 + Math.random() * 500, HERO.wood ? 2 : .5, 0, .07, HERO.wood ? .30 : .085, HERO.wood ? 240 : 900), swim: () => hiss(600, .5, 0, .34, .16, 1300) }; if (S[k]) S[k]();
  }
  const clip = async w => { const k = w.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, ''), b = window.FIELD_VOICE ? window.FIELD_VOICE[k] : await (await fetch('field/voice/' + k + '.ogg')).arrayBuffer(); if (!b) throw 0; return (VB[k] = await ac.decodeAudioData(b.slice(0))); };
  async function voice(w) {
    if (!ac || mute) return; const k = w.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, ''); try { if (!VB[k]) await clip(w); voice.s && voice.s.stop(ac.currentTime); const s = voice.s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = 1.5; s.buffer = VB[k]; s.connect(g).connect(out); s.start(ac.currentTime + .10); } catch (e) { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(w); u.lang = 'en-US'; speechSynthesis.cancel(); speechSynthesis.speak(u); } }
  }
  let bt = 3; function ambient(dt, p) { if (!ac) return; const g = mute ? 0 : (.030 + .035 * Math.max(0, Math.sin(U.uTime.value * .31)) + sst(15, 60, p.y) * .05 + (HERO.glide ? .12 : 0)); wg.gain.setTargetAtTime(g, ac.currentTime, .4); if (!mute && (bt -= dt) < 0) { bt = 2.5 + Math.random() * 7; const f = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(f * (1 + i * .04), f * (1.25 - i * .1), i * .13, .09, .018, 'sine'); } }
  const toggle = () => { mute = !mute; if (mute && voice.s) try { voice.s.stop(ac.currentTime); } catch (e) { /* 已经停了 */ } return mute; };

  return { SITE, BARE, RES, plan, scatter, build, tick, act, scan, bagSheet, bagBtn, voice, clip, en, sfx, audio, toggle, burst, BAG, ITEMS, CHEST, BREAK, MUSH, WIND, ACT, BALLS, WORD, SIGN, oaks: () => X.oaks, warm: () => Object.keys(WORD).forEach(thumb), count: () => ({ picks: ITEMS.length, kinds: Object.keys(WORD).length, props: Object.values(PUT).reduce((a, b) => a + b.length, 0), propKinds: Object.keys(PUT).length }) };
};
