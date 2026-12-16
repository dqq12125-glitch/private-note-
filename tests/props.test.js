// 大地图的道具（props3d.js，不开浏览器）：node tests/props.test.js
// 每一种搭得出来、大小和 KINDS 写的一样、三角形不超；每张户外地图的摆法每次都一样、不挡路、不挡门 / 人 / 牌子 / 出口 / 故事标记、数目够
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..');
let bad = 0, n = 0; const ok = (c, s) => { n++; if (!c) { bad++; console.log('❌', s); } };
const w = { console }; w.window = w; w.self = w; vm.createContext(w);
const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), w, { filename: f });
['vendor/three.min.js', 'maps.js', 'people.js', 'story.js', ...[...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/src="(isles\/[^"]+\.js)"/g)].map(m => m[1]), 'props3d.js'].forEach(load);
const E = w.EchoProps3D, EM = w.EchoMaps, WALK = EM.WALK;

// ---- 模型 ----
const tris = g => g.attributes.position.count / 3;
Object.entries(E.KINDS).forEach(([k, I]) => {
  let g; try { g = E.geo(k, .7); } catch (e) { return ok(false, k + ' 搭不出来：' + e.message); }
  const b = g.boundingBox, near = (a, c) => Math.abs(a - c) < .04 + c * .06; ok([...g.attributes.position.array].every(Number.isFinite), k + ' 有坏数');
  ok(near(b.max.x - b.min.x, I.w) && near(b.max.z - b.min.z, I.d) && (k === 'bunting' || near(b.max.y, I.h)), `${k} 的大小和 KINDS 不一样：${[b.max.x - b.min.x, b.max.z - b.min.z, b.max.y].map(v => v.toFixed(2))}`);
  ok(tris(g) <= 3600, k + ' 三角形太多：' + tris(g)); ok(tris(E.geo(k, .35)) <= tris(g), k + ' 省的那种反而更多');
  ok(!!g.attributes.color && !!g.attributes.normal && !g.index, k + ' 缺颜色或者法线');
});
ok(E.ITEMS.length === 32, '能捡的要 32 样'); E.ITEMS.forEach(k => { const g = E.item(k), b = g.boundingBox; ok(Math.abs(b.min.y) < 1e-4 && b.max.y < .7 && b.max.x - b.min.x < .75 && tris(g) <= 2400, `能捡的 ${k}：${b.max.y.toFixed(2)} 高、${tris(g)} 个三角形`); });
ok(E.item('nothing') === null && E.geo('nothing') === null, '没有的名字给 null');
// 没有一块是悬空的：顶点挨着的三角形算一块，外框碰得着的块算连着，剩下几堆每一堆都要落地（省的那几种精度也查——香蕉的柄、椅背、摊子上的水果都悬空过）
const heaps = g => {
  const p = g.attributes.position.array, N = p.length / 9, up = [...Array(N).keys()], root = (u, i) => { while (u[i] !== i) i = u[i] = u[u[i]]; return i; }, at = new Map(), B = new Map(), grow = (M, k, b) => { const a = M.get(k); if (!a) M.set(k, b.slice()); else for (let d = 0; d < 3; d++) { a[d] = Math.min(a[d], b[d]); a[d + 3] = Math.max(a[d + 3], b[d + 3]); } };
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const q = [0, 1, 2].map(d => Math.round(p[i * 9 + k * 3 + d] * 500)).join(); if (at.has(q)) up[root(up, i)] = root(up, at.get(q)); else at.set(q, i); }
  for (let i = 0; i < N * 3; i++) { const v = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]; grow(B, root(up, Math.floor(i / 3)), [...v, ...v]); }
  const L = [...B.values()], u = [...L.keys()], H = new Map(), G = .03;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (root(u, i) !== root(u, j) && [0, 1, 2].every(d => L[i][d] - G < L[j][d + 3] && L[j][d] - G < L[i][d + 3])) u[root(u, i)] = root(u, j);
  L.forEach((b, i) => grow(H, root(u, i), b)); return [...H.values()];
};
const NOBASE = ['bunting'];   // 挂在半空的
[.7, .5, .35].forEach(q => Object.keys(E.KINDS).filter(k => !NOBASE.includes(k)).forEach(k => { const f = heaps(E.geo(k, q)).filter(b => b[1] > .035); ok(!f.length, `${k}（精度 ${q}）有 ${f.length} 块悬空，最低在 ${f.map(b => b[1].toFixed(2))}`); }));
[1, .7, .5].forEach(q => E.ITEMS.forEach(k => { const h = heaps(E.item(k, q)); ok(h.length === 1, `能捡的 ${k}（精度 ${q}）散成了 ${h.length} 堆`); }));

// ---- 摆法 ----
const FEW = { s10: 6, d6b: 12 }; // 一圈全是岩壁、中间全是水 / 沙的两张：没有林子可站，只有沙边上的小东西
const seen = new Set(), rows = [];
EM.all().map(id => EM.get(id)).filter(m => (m.kind === 'town' || m.kind === 'route') && !m.dark).forEach(m => {
  const L = E.plan(m), key = JSON.stringify(L), at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H ? '' : m.grid[y][x]), go = (x, y) => { const c = at(x, y); return !!c && (WALK.includes(c) || (c >= '1' && c <= '9')); };
  ok(key === JSON.stringify(E.plan(m)), m.id + ' 两次摆得不一样');
  const town = m.kind === 'town', cnt = L.filter(p => p.y == null).length; rows.push(`${m.id} ${cnt}`); L.forEach(p => seen.add(p.kind));
  ok(town ? cnt >= 25 && cnt <= 62 : cnt >= (FEW[m.id] || 15) && cnt <= 48, `${m.id} 有 ${cnt} 件`);
  // 正对着门的两格、人站的地方、牌子前面、出口、故事标记周围
  const no = new Set(); for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const c = at(x, y); if ('cmghja'.includes(c)) [1, 2].forEach(i => no.add(x + ',' + (y + i))); if ('B'.includes(c)) { no.add(x + ',' + (y + 1)); } if ('^v<>'.includes(c)) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) no.add((x + i) + ',' + (y + j)); if ('ZK%o*nbO'.includes(c)) [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => no.add((x + d[0]) + ',' + (y + d[1]))); }
  (m.npcs || []).concat(m.hidden || [], m.boulders || []).forEach(q => no.add(q.x + ',' + q.y));
  L.forEach(p => {
    const I = E.KINDS[p.kind], s = p.scale; ok(!!I && [p.x, p.z, p.yaw, s].every(Number.isFinite), `${m.id} ${p.kind} 的数不对`); if (!I || p.y != null) { ok(p.y >= 2, `${m.id} ${p.kind} 挂得太低`); return; }
    // 转过以后占的长方形
    const c = Math.abs(Math.cos(p.yaw)), q = Math.abs(Math.sin(p.yaw)), hx = (I.w * c + I.d * q) / 2 * s, hz = (I.w * q + I.d * c) / 2 * s;
    if (p.solid) {
      if (p.sea) return ok(p.x < 0 || p.z < 0 || p.x > m.W || p.z > m.H, `${m.id} 海上的 ${p.kind} 在地图里面`);
      ok(p.cells.length > 0 && p.cells.every(k => { const [x, y] = k.split(',').map(Number); return !go(x, y) && '#T'.includes(at(x, y)); }), `${m.id} ${p.kind} 占了走得到的格子`);
    }
    for (let y = Math.floor(p.z - hz); y <= Math.floor(p.z + hz); y++) for (let x = Math.floor(p.x - hx); x <= Math.floor(p.x + hx); x++) {
      if (!go(x, y)) continue; const ox = Math.min(p.x + hx - x, x + 1 - (p.x - hx)), oz = Math.min(p.z + hz - y, y + 1 - (p.z - hz)), deep = Math.min(ox, oz);
      ok(deep <= E.EDGE + .06 + (p.solid ? -.2 : 0), `${m.id} ${p.kind} 伸进能走的格子 ${x},${y} 有 ${deep.toFixed(2)}`);
      if (deep > .12) ok(!no.has(x + ',' + y), `${m.id} ${p.kind} 挡在 ${x},${y}（${at(x, y)}）前面`);
    }
  });
  // 每座小镇四条边以外、海里的不算，别的都在地图里
  ok(L.every(p => p.sea || p.y != null || (p.x > -.5 && p.z > -.5 && p.x < m.W + .5 && p.z < m.H + .5)), m.id + ' 有东西跑到地图外面');
});
const used = Object.values(E.SETS).flatMap(s => [s.wall, s.edge, s.wide, s.small].flat()); used.forEach(k => ok(!!E.KINDS[k], 'SETS 里的 ' + k + ' 没有模型'));
ok(seen.size >= 60, `用到的只有 ${seen.size} 种`); const idle = Object.keys(E.KINDS).filter(k => !seen.has(k));
ok(E.plan({ id: 'x', kind: 'room', grid: [] }).length === 0 && E.plan(null).length === 0, '屋里不摆');
if (process.argv.includes('-v')) console.log(rows.join('  ') + '\n没用到：' + idle.join(' '));
console.log(bad ? `❌ ${bad} / ${n} 项不对` : `✅ 道具 ${n} 项全过：${Object.keys(E.KINDS).length} 种（用到 ${seen.size} 种）、${rows.length} 张地图`); process.exit(bad ? 1 : 0);
