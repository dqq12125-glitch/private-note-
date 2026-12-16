// 指路（guide.js + story.js 的地点 + world.js 的箭头、光点、牌子，2026-12-17）
//  1. 不开浏览器：每一条「现在要做」都写了在哪（或者列在故意不写的名单里）；从好几张地图出发都有路，每一步都走得过去（规矩和 tests/maps.test.js 的 reach() 一样），
//     走完真的到了那张图、那个人跟前；过不去的地方（没技能、守卫、关着的机关门、台阶往上）不会算进路里
//  2. 浏览器：箭头朝哪（镜头转到哪都对）、步数、点一下地上亮一串光点、8 秒以后没了、走近了牌子淡掉、设置开关、英语界面没有中文、横屏竖屏不压东西
// 运行：node tests/guide.test.js（--static 只跑第 1 部分；约 1 分钟）
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const G = require('../guide.js');
let fails = 0;
const check = (ok, what, more) => { if (!ok) fails++; console.log((ok ? '✓ ' : '✗ ') + what + (!ok && more != null ? '  ' + JSON.stringify(more).slice(0, 600) : '')); return ok; };

// ---------- 1 不开浏览器 ----------
const ctx = { window: {}, console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
load('i18n.js'); if (!ctx.window.EchoI18n && ctx.EchoI18n) ctx.window.EchoI18n = ctx.EchoI18n;
['maps.js', 'people.js', 'story.js'].forEach(load);
[...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(isles\/[^"]+)"/g)].forEach(m => load(m[1]));
const MAPS = ctx.window.EchoMaps, ST = ctx.window.EchoStory;

// 一份假的进度：b 枚徽章、去过哪几座岛、剧情旗标、有哪几级回声贝
const SK = G.SKILL_BADGE, SKS = Object.keys(SK);
function world(o) {
  const flags = {}; Object.keys(o.flags || {}).forEach(k => { flags[k.includes(':') ? k : 's:' + k] = 1; });
  const badges = {}; for (let i = 0; i < o.b; i++) badges[i] = 1;
  const visited = {}; for (let i = 0; i <= o.v; i++) visited[i] = 1;
  const hm = o.hm || SKS.filter(k => SK[k] <= o.b);
  const E = { S: { mon: { box: [{}], badges }, world: { visited, flags } }, W: Array.from({ length: 13 }, (_, i) => ({ boss: { name: 'B' + i } })) };
  let m = null;
  const C = { E, MG: { itemCount: k => (hm.includes(k.replace('hm_', '')) ? 1 : 0), anyAlive: () => !o.tired }, flag: k => !!flags['s:' + k], flags: () => flags, rivalInfo: () => ({ name: 'Leo' }), badges: () => o.b, gymNeed: () => (o.study ? { ok: false, done: 1, need: 2, unitLabel: 'U', wi: 15 } : { ok: true }),
    get map() { return m; }, npc: f => m.npcs.find(f), pl: { x: 0, y: 0 } };
  const skills = {}; SKS.forEach(k => { skills[k] = hm.includes(k) && o.b >= SK[k]; });
  const vis = (mm, n) => {
    if (n.role === 'guard' && (n.badge != null ? o.b >= n.badge : !!badges[mm.z])) return false;
    if (n.showIf && ![].concat(n.showIf).every(k => flags['s:' + k])) return false;
    if (n.hideIf && [].concat(n.hideIf).some(k => flags['s:' + k])) return false;
    m = mm; return !ST.hidden(C, n);
  };
  return { C, S: { badges: o.b, skills, flags }, env: { get: MAPS.get, arrival: MAPS.arrival, badges: o.b, skills, vis, flag: k => !!flags['s:' + k], gate: (mm, i) => !!flags['gate:' + mm.id + ':' + i] } };
}
// 两格挨着的路能不能这么走：照 tests/maps.test.js 的 reach()（从 a 走到 b，prev 是 a 前面那一格——跳台阶要一口气跳完）
function stepOK(m, W, a, b) {
  const t = (x, y) => (m.grid[y] && m.grid[y][x]) || '#', dx = b[0] - a[0], dy = b[1] - a[1];
  if (Math.abs(dx) + Math.abs(dy) !== 1) return 'jump';
  const c = t(b[0], b[1]), k = b[0] + ',' + b[1], s = W.S.skills;
  if (m.npcs.some(n => n.x === b[0] && n.y === b[1] && W.env.vis(m, n))) return 'npc';
  if (t(a[0], a[1]) === 'L' && dy !== 1) return 'ledge-side';
  if (c === 'L') return dy === 1 ? '' : 'ledge-up';
  if (c === 'w') return dy === 0 ? 'falls-side' : s.surf && (dy > 0 || s.falls) ? '' : 'falls';
  const ed = { '^': [0, 1], v: [0, -1], '<': [1, 0], '>': [-1, 0] }[(m.warps.find(w => w.x === b[0] && w.y === b[1]) || {}).via];
  if (ed && '~Dw'.includes(t(b[0] + ed[0], b[1] + ed[1]))) return s.surf ? '' : 'wet-exit';
  if ((m.boulders || []).some(q => q.x === b[0] && q.y === b[1])) return s.strength ? '' : 'boulder';
  if (MAPS.WALK.includes(c)) return '';
  if (c === 'n') return s.cut ? '' : 'tree';
  if (c === 'b') return s.smash ? '' : 'rock';
  if (c === '|') return W.env.gate(m, m.gates.findIndex(g => g.x === b[0] && g.y === b[1])) ? '' : 'gate';
  if ('~D'.includes(c)) return s.surf ? '' : 'water';
  return 'wall ' + c + ' ' + k;
}
// 从一张图的某个到达点出发，照着指的路一段一段真的走：返回走到的最后一张图和那一段；哪一步不对就返回 err
function follow(W, map, how, target) {
  const m0 = MAPS.get(map), p0 = how === 'start' ? m0.start : MAPS.arrival(m0, how), r = G.plan(W.env, { map, x: p0.x, y: p0.y }, target);
  if (!r) return { err: 'no route' };
  let m = m0, x = p0.x, y = p0.y, steps = 0, last = null;
  const maps = [map], P = G.pathBuf();
  for (const leg of r.legs) {
    if (leg.map !== m.id) return { err: 'leg on ' + leg.map + ' but hero on ' + m.id };
    if (!G.path(W.env, m, x, y, leg, P)) return { err: 'no path on ' + m.id, leg };
    if (P.xs[0] !== x || P.ys[0] !== y) return { err: 'path does not start at the hero' };
    for (let i = 1; i < P.n; i++) {
      const a = [P.xs[i - 1], P.ys[i - 1]], b = [P.xs[i], P.ys[i]];
      if (leg.kind === 'door' && i === P.n - 1 && b[0] === P.x && b[1] === P.y) { if (b[1] !== a[1] - 1 || b[0] !== a[0]) return { err: 'door not entered from below', leg }; continue; }
      const e = stepOK(m, W, a, b); if (e) return { err: m.id + ' ' + a + '→' + b + ': ' + e, leg };
      // 路的中间不能踩到别的出口（会换地图）
      if (i < P.n - 1 && m.warps.some(w => w.x === b[0] && w.y === b[1] && MAPS.WALK.includes(m.grid[w.y][w.x]))) return { err: m.id + ' walks over exit ' + b };
    }
    steps += P.n - 1; last = { leg, x: P.xs[P.n - 1], y: P.ys[P.n - 1], gx: P.x, gy: P.y, cut: P.cut, n: P.n };
    if (!leg.to) break;
    const tm = MAPS.get(leg.to), w = m.warps.concat(m.dives, m.surfaces).find(q => q.x === P.x && q.y === P.y && q.to === leg.to), n = !w && m.npcs.find(q => q.id === leg.npc);
    if (!w && !n) return { err: 'nothing at the end of the leg', leg };
    const p = w ? MAPS.arrival(tm, w.arrive) : n.how ? MAPS.arrival(tm, n.how) : tm.start;
    m = tm; x = p.x; y = p.y; maps.push(m.id); last = { leg: null, x, y };
  }
  return { map: m.id, maps, last, vague: r.vague, steps };
}
// 每座岛的剧情走到哪一步（旗标是一条一条加上去的）；want = objective() 该给的那一步
const STEP = [
  [0, [], '0.mom'], [0, ['mom'], '0.prof'], [0, ['mom', 'starter'], 'gym.0'],
  [1, [], 'look'], [1, ['z1intro'], '1.hush'], [1, ['ch1'], 'gym.1'],
  [2, [], 'look'], [2, ['f2call'], '2.well'], [2, ['f2call', 'f2tim'], '2.fam'], [2, ['f2call', 'f2tim', 'f2mom', 'f2dad', 'f2gran'], '2.field'], [2, ['ch2'], 'gym.2'],
  [3, [], 'look'], [3, ['f3in'], '3.note'], [3, ['f3in', 'f3note'], '3.lib'], [3, ['f3in', 'f3note', 'f3lib'], '3.lab'], [3, ['f3in', 'f3note', 'f3lib', 'f3lab'], '3.grunt'],
  [3, ['f3in', 'f3note', 'f3lib', 'f3lab', 'f3grunt'], '3.c5'], [3, ['f3in', 'f3note', 'f3lib', 'f3lab', 'f3grunt', 'f3c5'], '3.go'], [3, ['ch3'], 'gym.3'],
  [4, [], 'look'], [4, ['f4in'], '4.books'], [4, ['f4in', 'f4books'], '4.hush'], [4, ['ch4'], 'gym.4'],
  [5, [], 'look'], [5, ['c5intro'], '5.clubs'], [5, ['c5intro', 'c5club_music', 'c5club_dance', 'c5club_art'], '5.show'], [5, ['ch5'], 'gym.5'],
  [6, [], 'look'], [6, ['c6call'], '6.tower'], [6, ['c6call', 'c6grunt'], '6.ask'], [6, ['c6call', 'c6grunt', 'c6ask_baker', 'c6ask_student', 'c6ask_mayor'], '6.tock'], [6, ['ch6'], 'gym.6'],
  [7, [], 'look'], [7, ['c7intro'], '7.ask'], [7, ['c7intro', 'c7cal_granny', 'c7cal_amy', 'c7cal_baker7'], '7.party'], [7, ['ch7', 'rival3'], 'gym.7'],
  [8, [], 'look'], [8, ['a8in'], '8.park'], [8, ['a8in', 'a8find'], '8.jungle'], [8, ['a8in', 'a8find', 'a8cloud'], '8.bush'], [8, ['a8in', 'a8find', 'a8cloud', 'a8bush'], '8.base'],
  [8, ['a8in', 'a8find', 'a8cloud', 'a8bush', 'a8pw', 'gate:h8a:0', 'gate:h8a:1'], '8.base'], [8, ['ch8', 'a8bush'], 'gym.8'],
  [9, [], 'look'], [9, ['a9in'], '9.rules'], [9, ['a9in', 'a9r1', 'a9r2', 'a9r3', 'a9spyq'], '9.spy'], [9, ['ch9'], 'gym.9'],
  [10, [], 'look'], [10, ['a10mom'], '10.rival'], [10, ['a10mom', 'rival4'], '10.market'], [10, ['ch10'], 'gym.10'],
  [11, [], 'look'], [11, ['w11in'], '11.skye'], [11, ['w11in', 'w11fc'], '11.door'], [11, ['w11in', 'w11fc', 'w11door'], '11.tower'], [11, ['w11in', 'w11fc', 'w11door', 'gate:d11a:0'], '11.tower'], [11, ['ch11', 'w11door'], 'gym.11'],
  [12, [], '12.fog'], [12, ['rival5'], '12.orion'], [12, ['rival5', 'm12orion'], '12.temple'], [12, ['rival5', 'm12orion', 'gate:d12a:0'], '12.temple'], [12, ['ch12', 'rival5', 'm12orion'], 'gym.12'],
];
const BASE = z => { const f = {}; ['mom', 'starter', 'rival1'].forEach(k => { if (z > 0) f[k] = 1; }); for (let i = 0; i < z; i++) f['ch' + i] = 1; if (z > 7) f.rival3 = 1; if (z > 8) f.a8bush = f.a8find = f.a8cloud = 1; if (z > 10) f.rival4 = 1; if (z > 11) f.w11door = 1; if (z > 12) f.rival5 = f.m12orion = 1; return f; };
const CASES = [];
STEP.forEach(([z, fl, want]) => CASES.push({ z, want, o: { b: z, v: z, flags: Object.assign(BASE(z), Object.fromEntries(fl.map(k => [k, 1]))) } }));
// 去下一座岛：有回声贝 / 还没有
const GIVE = { 3: 'cut', 4: 'smash', 6: 'strength', 8: 'surf', 10: 'dive', 12: 'falls' };
for (let z = 1; z < 13; z++) {
  CASES.push({ z, want: 'go.' + z, o: { b: z, v: z - 1, flags: BASE(z) } });
  if (GIVE[z]) CASES.push({ z, want: 'go.' + z, get: 1, o: { b: z, v: z - 1, flags: BASE(z), hm: SKS.filter(k => SK[k] < SK[GIVE[z]]) } });
}
CASES.push({ z: 13, want: 'brave', o: { b: 13, v: 12, flags: BASE(13) } });
for (let k = 1; k <= 5; k++) CASES.push({ z: 13, want: 'master.' + k, o: { b: 13, v: 12, flags: Object.assign(BASE(13), { kai_final: 1 }, Object.fromEntries(Array.from({ length: k - 1 }, (_, i) => ['lg' + (i + 1), 1]))) } });
CASES.push({ z: 13, want: 'champ', none: 1, o: { b: 13, v: 12, flags: Object.assign(BASE(13), { champion: 1, kai_final: 1 }) } });
[0, 3, 7, 12].forEach(z => CASES.push({ z: -1, want: 'tired', o: { b: z, v: z, tired: 1, flags: BASE(z) } }));
CASES.push({ z: 4, want: 'study', none: 1, o: { b: 4, v: 4, study: 1, flags: Object.assign(BASE(4), { ch4: 1 }) } });

const VAGUE = ST.WHERE_VAGUE, seenKeys = new Set(), bad = [], far = [];
let nRoute = 0, maxMs = 0, sumMs = 0;
CASES.forEach(c => {
  const W = world(c.o), o = ST.objective(W.C);
  const tag = c.want + (c.get ? '（没回声贝）' : '');
  if (!o || o.key !== c.want || o.z !== c.z) { bad.push(tag + ' 给的是 ' + JSON.stringify(o)); return; }
  seenKeys.add(o.key);
  const has = !!(o.map || o.role);
  if (c.none) { if (has) bad.push(tag + ' 不该有地点'); return; }
  if (!has) { bad.push(tag + ' 没写在哪'); return; }
  if (o.map && !MAPS.get(o.map)) { bad.push(tag + ' 地图不存在 ' + o.map); return; }
  const point = !!(o.npc || o.x != null || o.role);
  if (point === VAGUE.includes(o.key) && !/^(go|8.base|11.tower|12.temple)/.test(o.key)) bad.push(tag + (point ? ' 指到了人，但是在「故意不写」的名单里' : ' 只写了哪张图，没列进「故意不写」的名单'));
  if (o.npc && o.x == null) {   // 写的人真的在那张图上、这时候看得见（剧情里临时放的：1.hush）
    const m = MAPS.get(o.map), ids = [].concat(o.npc);
    if (o.key !== '1.hush' && !m.npcs.some(n => ids.includes(n.id) && W.env.vis(m, n))) bad.push(tag + ' ' + o.map + ' 上没有看得见的 ' + ids);
  }
  // 从哪出发：自己家那座小镇、上一座、这一座的休息站里、路上、更早的岛
  const v = c.o.v, from = [['t' + v, 'door:C'], ['i' + v + 'C', 'mat'], ['t' + Math.max(0, v - 1), 'door:C'], ['t' + Math.max(0, v - 3), 'door:G'], ['i' + Math.max(0, v - 2) + 'M', 'mat'], ['t0', 'door:C']];
  if (c.want === '0.mom') from.length = 0, from.push(['i0H', 'mat']);
  from.forEach(([id, how]) => {
    if (!MAPS.get(id)) return;
    nRoute++;
    const t0 = process.hrtime.bigint(), r = follow(W, id, how, o), ms = Number(process.hrtime.bigint() - t0) / 1e6;
    maxMs = Math.max(maxMs, ms); sumMs += ms;
    if (r.err) { bad.push(tag + ' 从 ' + id + '：' + r.err + (r.leg ? ' ' + JSON.stringify(r.leg) : '')); return; }
    if (o.map && r.map !== o.map) { bad.push(tag + ' 从 ' + id + ' 走到了 ' + r.map + '，该到 ' + o.map); return; }
    const gym = o.key.startsWith('gym.');
    if (point && !r.vague) {   // 最后站在那个人旁边（隔着柜台 = 两格）
      const L = r.last, d = Math.abs(L.x - L.gx) + Math.abs(L.y - L.gy);
      if (d > 2) bad.push(tag + ' 最后离目标 ' + d + ' 格');
    } else if (point && !gym && o.key !== '1.hush') bad.push(tag + ' 从 ' + id + ' 到了 ' + r.map + ' 却走不到人跟前');
    if (r.maps.length > 30) far.push(tag + ' ' + r.maps.length);
  });
});
bad.slice(0, 40).forEach(b => console.log('   ', b));
check(!bad.length, CASES.length + ' 种进度 × 几个出发的地方（' + nRoute + ' 条路）：都指得到、每一步都走得过去、真的到了', bad.length);
check([...Array(13).keys()].every(z => seenKeys.has('gym.' + z)) && seenKeys.size >= 60, '每一条「现在要做」都查到了（' + seenKeys.size + ' 种）');
console.log('  算一条路（含一路走完）平均 ' + (sumMs / nRoute).toFixed(1) + ' 毫秒，最长 ' + maxMs.toFixed(1));
// 写了步骤的字表里每一条都有地点
{
  const src = fs.readFileSync(path.join(ROOT, 'story.js'), 'utf8'), keys = new Set([...src.matchAll(/'st\.step\.(\d+\.\w+)'/g)].map(m => m[1]).filter(k => !/^2\.(mom|dad|gran)$/.test(k)));
  const miss = [...keys].filter(k => !(k in ST.WHERE));
  check(!miss.length && keys.size > 30, '字表里每一步（' + keys.size + ' 条）在 WHERE 里都有', miss);
  check(Object.keys(ST.WHERE).every(k => keys.has(k)), 'WHERE 里没有多出来的');
}
// 过不去的不算：没有「开路」不穿小树；守卫挡着不指过去；机关门关着不穿；台阶不往上
{
  const W = world({ b: 2, v: 2, flags: BASE(2) }), r = G.plan(W.env, { map: 't2', x: 18, y: 20 }, { z: 3 });
  check(r === null, '没有徽章和回声贝：去不了的岛返回 null（不指一条走不通的路）', r);
  const full = world({ b: 13, v: 12, flags: BASE(13) }), L = [];
  for (const id of MAPS.all()) {
    const m = MAPS.get(id), g = m.grid;
    for (let y = 1; y < m.H - 2; y++) for (let x = 1; x < m.W - 1; x++) if (g[y][x] === 'L' && MAPS.WALK.includes(g[y + 1][x]) && MAPS.WALK.includes(g[y - 1][x]) && L.length < 60) L.push([m, x, y]);
  }
  const P = G.pathBuf(); let up = 0;
  L.forEach(([m, x, y]) => { if (G.path(full.env, m, x, y + 1, { map: m.id, x, y: y - 1, kind: 'spot' }, P)) for (let i = 1; i < P.n; i++) if (m.grid[P.ys[i]][P.xs[i]] === 'L' && P.ys[i] < P.ys[i - 1]) up++; });
  check(L.length > 20 && !up, '台阶（' + L.length + ' 处）从下面往上都是绕路，没有往上跳的', up);
  const ice = MAPS.get('d11a'), W11 = world({ b: 11, v: 11, flags: Object.assign(BASE(11), { w11in: 1, w11fc: 1, w11door: 1 }) });
  const ok = G.path(W11.env, ice, 8, 13, { map: 'd11a', x: 7, y: 2, kind: 'spot' }, P);
  check(ok && P.cut < P.n - 4 && P.ys[P.cut - 1] >= 10, '冰面：光点只画到冰面跟前，怎么滑自己想', { n: P.n, cut: P.cut });
  // 箭头也不隔着冰面斜着指（照着推会一脚踩上冰滑跑）：还没到冰面跟前只指到跟前，到了跟前指滑的那个方向
  const snow = MAPS.get('r10'), W10 = world({ b: 11, v: 10, flags: BASE(11) }), leg = { map: 'r10', x: 14, y: 5, kind: 'spot' };
  const a1 = G.path(W10.env, snow, 24, 15, leg, P) && G.aim(W10.env, snow, P, 14), p1 = [P.xs[a1], P.ys[a1]];
  const a2 = G.path(W10.env, snow, 14, 15, leg, P) && G.aim(W10.env, snow, P, 14), p2 = [P.xs[a2], P.ys[a2]];
  check(p1[1] === 15 && p1[0] < 20 && p2[0] === 14 && p2[1] < 14, '冰面：箭头先指到冰面跟前（' + p1 + '），到了再指往哪边滑（' + p2 + '）', { p1, p2 });
}
// 箭头：镜头转到哪，「上」就是画面里头
{
  const near = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 1e-6, q = Math.PI / 2;
  check(near(G.turn(0, -1, 0), 0) && near(G.turn(1, 0, 0), q) && near(Math.abs(G.turn(0, 1, 0)), Math.PI) && near(G.turn(-1, 0, 0), -q), '镜头朝北：北 = 上、东 = 右、南 = 下、西 = 左');
  // heading = 90°：往画面里走是 (-1, 0)（西）
  check(near(G.turn(-1, 0, q), 0) && near(G.turn(0, -1, q), q), '镜头朝西：西 = 上、北 = 右');
}
if (process.argv.includes('--static')) { console.log(fails ? 'FAIL ' + fails : 'PASS'); process.exit(fails ? 1 : 0); }

// ---------- 2 浏览器 ----------
const L = require('../tools/look/lib.js');
const OUT = path.join(__dirname, 'screenshots'); fs.mkdirSync(OUT, { recursive: true });
const CJK = /[㐀-鿿　-〿＀-￯]/;
const ones = n => Object.fromEntries([...Array(n).keys()].map(i => [i, 1]));
const angd = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
(async () => {
  const { s, base } = await L.serve(), b = await L.launch({ gpu: false });
  // o：{ b 徽章, v 去过到第几岛, fl 剧情旗标, map, how, at [x, y, dir], set 设置, look, vp, study 没过课本 BOSS, ins 安全区 }
  async function open(o) {
    const ctx = await b.newContext({ viewport: o.vp || { width: 440, height: 956 } }), p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror', e => { fails++; console.log('  [err]', e.message, (e.stack || '').split('\n')[1]); });
    if (o.ins) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: o.ins }).catch(() => {}); }
    const sv = L.SAVE('2d', { badges: ones(o.b) }), W = ms => p.waitForTimeout(ms);
    Object.assign(sv.settings, { cards: false, guide: true }, o.set || {});
    sv.stars = {}; if (!o.study) for (let i = 0; i < 70; i++) sv.stars[i + '-6'] = 3;
    const f = {}; Object.entries(Object.assign({ intro: 1, expshare: 1, 'ml:book': 1 }, BASE(o.v == null ? o.b : o.v), o.b > 0 ? { mom: 1, starter: 1, rival1: 1 } : {}, o.fl || {})).forEach(([k, v]) => { f[k.startsWith('gate:') ? k : 's:' + k] = v; }); f.qtip = 1;
    sv.world.visited = ones(o.v + 1); sv.world.flags = f;
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(v => localStorage.setItem('echo-island-v1', JSON.stringify(v)), sv);
    await p.goto(base + '/index.html' + (o.look ? '?look=' + o.look : ''));
    await p.click('[data-act=wEnter]');
    await p.waitForFunction(() => { try { return !!EchoWorld._debug().R; } catch (e) { return false; } }, null, { timeout: 60000 });
    const t = { p, W, ctx,
      E: (fn, a) => p.evaluate(fn, a), st: () => p.evaluate(() => EchoWorld._debug().guide()),
      tp: (x, y, d) => p.evaluate(([x, y, d]) => { const q = EchoWorld._debug(); q.PL.x = q.PL.fx = x; q.PL.y = q.PL.fy = y; q.PL.dir = d || 'up'; q.PL.moving = false; q.FL.x = q.FL.fx = x; q.FL.y = q.FL.fy = y; }, [x, y, d]),
      async go(id, how) { await p.evaluate(([id, how]) => EchoWorld._debug().goMap(id, how), [id, how]); await p.waitForFunction(id => EchoWorld._debug().M.id === id, id); await t.quiet(); await W(500); },
      async quiet() { for (let i = 0; i < 40; i++) { const q = await p.evaluate(() => { const d = EchoWorld._debug(); if (d.dlg) { const a = document.querySelectorAll('#w-dlg [data-act=wPick], #w-dlg [data-act=wTaskSkip]'); (a[a.length - 1] || document.getElementById('w-dlg')).click(); } return !d.dlg && !d.busy; }); if (q) return; await W(120); } },
      goal: () => p.evaluate(() => { const g = document.getElementById('w-goal'), a = g.querySelector('.gd-a'), n = g.querySelector('.gd-n'); return { text: g.textContent, gd: g.classList.contains('gd'), open: g.classList.contains('open'), n: n && !n.hidden ? n.textContent : '', rot: a && !a.hidden ? +(a.style.transform.match(/rotate\((-?\d+)deg/) || [0, NaN])[1] : null }; }),
      shot: n => p.screenshot({ path: path.join(OUT, 'guide-' + n + '.png') }),
      menu: () => p.evaluate(() => !document.querySelector('#modal').hidden && !!document.querySelector('#w-goal-full')),
    };
    await t.quiet(); await t.go(o.map, o.how || 'door:C');
    if (o.at) await t.tp(...o.at);
    await W(900);
    return t;
  }
  const done = t => t.ctx.close();

  // —— 没开（自动化里默认关）：和以前一样 ——
  {
    const t = await open({ b: 1, v: 0, map: 't0', set: { guide: undefined } }), g = await t.goal();
    check(!g.gd && g.text.startsWith('📍 ') && (await t.st()).on === false, '自动化里没写设置：那一行还是「📍 …」，没有箭头', g);
    await t.p.click('#w-goal'); await t.W(400);
    check(await t.menu(), '点一下照旧打开冒险菜单');
    await done(t);
  }
  // —— 箭头、步数、脚印、牌子（2D） ——
  {
    const t = await open({ b: 1, v: 0, map: 't0', at: [14, 12, 'up'] });
    let g = await t.goal(), s0 = await t.st();
    check(g.gd && Math.abs(g.rot) <= 2 && g.n === (s0.path.length - 1) + ' 步' && /📍 .*1 号路/.test(g.text), '出口在正北：箭头朝上，写着几步', { g, d: s0.dist });
    check(s0.goal.kind === 'exit' && s0.goal.to === 'r0' && s0.mark > .95, '牌子插在北边的出口上', s0.goal);
    // 别的几个地方：箭头 = 往前看得到的最远那一格的方向（北 = 上）
    for (const [x, y] of [[5, 9], [24, 9], [5, 20], [23, 21], [14, 3]]) {
      const ok = await t.E(([x, y]) => EchoWorld._debug().walkable(x, y), [x, y]); if (!ok) continue;
      await t.tp(x, y); await t.W(900);
      const q = await t.st(), a = Math.atan2(q.aim[0] - x, -(q.aim[1] - y)), h = await t.goal();
      check(q.ok && angd(q.ang, a) < .04 && angd(h.rot * Math.PI / 180, a) < .06 && q.path[0][0] === x && q.path[0][1] === y, '站在 ' + x + ',' + y + '：箭头 ' + h.rot + '°，' + h.n, { q: q.ang, a, h });
    }
    // 站着不动：不一直算（每 1.5 秒看一次这张图，整个世界的路线不重找）
    await t.tp(14, 12); await t.W(700);
    s0 = await t.st(); await t.W(3200); let s1 = await t.st();
    check(s1.plans === s0.plans && s1.paths - s0.paths <= 4, '站着不动 3 秒：路线没有重找，这张图里最多看了 ' + (s1.paths - s0.paths) + ' 次', [s0.plans, s1.plans]);
    // 点一下：脚印亮起来、整句展开，菜单不弹；再点一下才是菜单
    await t.p.click('#w-goal'); const t0 = Date.now(); await t.W(1200);
    g = await t.goal(); s1 = await t.st();
    check(s1.trail > 15 && g.open && !(await t.menu()), '点一下「现在要做」：地上亮起 ' + s1.trail + ' 个脚印，整句展开，没有弹菜单', g);
    await t.shot('2d');
    // 走几步：踩过的灭掉，步数变少
    const before = s1; await t.p.keyboard.down('ArrowUp'); await t.W(750); await t.p.keyboard.up('ArrowUp'); await t.W(500);
    s1 = await t.st();
    check(s1.trail < before.trail && s1.dist < before.dist && s1.plans === before.plans, '往前走：踩过的脚印灭掉（' + before.trail + ' → ' + s1.trail + '），步数 ' + before.dist + ' → ' + s1.dist);
    await t.W(Math.max(0, 9200 - (Date.now() - t0)));
    g = await t.goal(); s1 = await t.st();
    check(s1.trail === 0 && !g.open && s1.mark > .9, '约 8 秒以后脚印没了、那一行收回来，牌子还在', { trail: s1.trail, g });
    // 走近了牌子淡掉
    await t.tp(14, 1); await t.W(900); s1 = await t.st();
    check(s1.ok && s1.mark < .05 && s1.dist === 1, '离出口 1 格：牌子看不见了', { m: s1.mark, d: s1.dist });
    await t.tp(14, 12); await t.W(900);
    check((await t.st()).mark > .9, '走远了又出来');
    // 菜单里的那张卡片
    await t.p.click('#w-goal'); await t.W(250); await t.p.click('#w-goal'); await t.W(400);
    check(await t.menu() && /脚印/.test(await t.p.textContent('#w-goal-full .goal-go')), '亮着的时候再点一下：冒险菜单，卡片上写着跟着脚印走');
    await t.p.click('#w-goal-full'); await t.W(600);
    s1 = await t.st();
    check(!(await t.menu()) && s1.trail > 15, '点菜单里的卡片：回到地图，脚印亮着', s1.trail);
    // 换了地图：接着下一段，不用重新找
    const pl = s1.plans; await t.go('r0', 'from:t0@0:0'); await t.W(900); s1 = await t.st();
    check(s1.ok && s1.plans === pl && s1.goal.to === 't1' && s1.trail > 10, '进了 1 号路：接着指下一段，脚印也接着亮', { g: s1.goal, p: [pl, s1.plans], tr: s1.trail });
    // 设置里的开关
    await t.E(() => { document.querySelector('#world [data-act=wExit]').click(); }); await t.W(500);
    await t.E(() => { const a = document.querySelector('[data-act=settings]'); a && a.click(); }); await t.W(400);
    check(await t.p.locator('#set-guide').count() === 1 && await t.E(() => document.querySelector('#set-guide .on').dataset.m) === '1', '设置里有「指路」，现在是开');
    await t.E(() => document.querySelector('#set-guide [data-m="0"]').click()); await t.W(150);
    check(await t.E(() => JSON.parse(localStorage.getItem('echo-island-v1')).settings.guide) === false && !(await t.goal()).gd, '关掉：存下来，那一行变回「📍 …」');
    await t.E(() => document.querySelector('#set-guide [data-m="1"]').click()); await t.W(150);
    check((await t.st()).on && (await t.goal()).gd, '再打开又有了');
    await done(t);
  }
  // —— 指到人 / 只知道在这张图上 / 课本门槛 ——
  {
    let t = await open({ b: 2, v: 2, fl: { f2call: 1 }, map: 't2' }), s1 = await t.st();
    check(s1.ok && s1.goal.kind === 'npc' && s1.goal.npc === 'tim' && !s1.vague, '井边的小男孩：指到人', s1.goal);
    await t.E(() => { EchoWorld._debug().E.S.world.flags['s:f2tim'] = 1; }); await t.W(2300); s1 = await t.st();
    check(!s1.ok && s1.here, '剧情往下走了（找家人要自己找）：自己发现，不再指人', { ok: s1.ok, here: s1.here });
    await t.p.click('#w-goal'); await t.W(400); const g = await t.goal();
    check(g.open && /附近/.test(g.text) && g.n === '' && !(await t.menu()), '点一下：写着就在这附近，不剧透', g);
    await done(t);
    // 脚印亮着的时候进了门，里面要自己找：外面那张图的脚印不能留在屋里的地上；紧挨着目标时写「到了」，不写「0 步」
    t = await open({ b: 5, v: 5, fl: { ch5: 1, c5intro: 1, c5hush: 1, c5club_music: 1, c5club_dance: 1, c5club_art: 1 }, map: 't5' });
    await t.p.click('#w-goal'); await t.W(300); const s2 = await t.st();
    await t.go('i5G', 'mat'); await t.W(300); const s3 = await t.st();
    check(s2.trail > 5 && s3.here && s3.trail === 0, '脚印亮着进了挑战馆：屋里没有留下外面的脚印', { out: [s2.ok, s2.trail], in: [s3.here, s3.trail] });
    await done(t);
    t = await open({ b: 3, v: 3, fl: { f3in: 1, f3note: 1 }, map: 'i3A', how: 'mat', at: [9, 9, 'up'] });
    check((await t.st()).dist === 0 && (await t.goal()).n === '到了', '就在艾米旁边：写着「到了」', await t.goal());
    await done(t);
    t = await open({ b: 4, v: 4, study: 1, fl: { ch4: 1 }, map: 't4' });
    const o = await t.E(() => EchoWorld.objective()), h = await t.goal();
    check(o.go === 'unit' && !h.gd && h.text.startsWith('📍'), '先学课本的那种目标：照旧，没有箭头', h);
    await done(t);
  }
  // —— 新画风：镜头转了箭头跟着转；脚印、牌子真的画出来 ——
  {
    const t = await open({ b: 1, v: 0, map: 't0', at: [14, 12, 'up'], look: 'new', set: { gfx: 'low' } });
    await t.p.waitForFunction(() => { const r = EchoWorld._debug().R; return r.probe && r.probe() && r.info().render.frame > 3; }, null, { timeout: 60000 }); await t.W(1500);
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, Math.PI / 4]) {
      await t.E(y => EchoWorld._debug().R.orbit('set', y, 0), yaw); await t.W(1800);
      const q = await t.E(() => { const d = EchoWorld._debug(), r = d.R.probe(), g = d.guide(); return { ang: g.ang, h: d.R.heading(), cam: r.cam, yaw: r.yaw, m: r.guide && r.guide.mark, pl: r.player }; }), g = await t.goal();
      // 牌子在画面上是主角的哪边：用真的镜头算（右 = (cos, -sin)，往里 = (-sin, -cos)）
      const dx = q.m ? q.m.p[0] - q.pl[0] : 0, dz = q.m ? q.m.p[2] - q.pl[2] : 0, want = Math.atan2(dx * Math.cos(q.yaw) - dz * Math.sin(q.yaw), -dx * Math.sin(q.yaw) - dz * Math.cos(q.yaw));
      check(q.m && angd(q.ang, want) < .12 && angd(g.rot * Math.PI / 180, want) < .16, '镜头转到 ' + Math.round(yaw * 180 / Math.PI) + '°：箭头 ' + g.rot + '°，和画面上出口的方向一样', { want, q });
    }
    await t.E(() => EchoWorld._debug().R.orbit('set', 0, 0)); await t.W(800);
    const mem = () => t.E(() => { const i = EchoWorld._debug().R.info().memory; return i.geometries + ',' + i.textures; });
    await t.p.click('#w-goal'); await t.W(1500);
    let r = await t.E(() => EchoWorld._debug().R.probe().guide); const m0 = await mem();
    check(r && r.trail > 15 && r.mark && r.mark.a > .8, '新画风里画出来了：' + (r && r.trail) + ' 个', r);
    await t.shot('new-portrait');
    await t.tp(14, 1); await t.W(1500); r = await t.E(() => EchoWorld._debug().R.probe().guide);
    check(!r.mark, '走近了牌子不画', r);
    await t.tp(14, 12); await t.W(8800); r = await t.E(() => EchoWorld._debug().R.probe().guide);
    check(r.trail === 0 && r.mark, '8 秒以后脚印不画了', r);
    await t.go('i0H', 'mat'); await t.W(1500); await t.go('t0', 'door:C'); await t.tp(14, 12); await t.W(1500);
    await t.p.click('#w-goal'); await t.W(1500);
    check((await t.E(() => EchoWorld._debug().R.probe().guide)).trail > 15, '进屋再出来照样画');
    console.log('  显存里的几何体、贴图：' + m0 + ' → ' + await mem());
    await done(t);
  }
  // —— 英语界面没有中文；横屏竖屏、有安全区：展开了也不压别的东西 ——
  const P = { width: 440, height: 956 }, H = { width: 956, height: 440 }, IP = { top: 59, bottom: 34, left: 0, right: 0 }, IH = { top: 0, bottom: 21, left: 59, right: 59 };
  for (const [name, vp, ins, ui] of [['竖屏中文', P, IP, 'zh'], ['竖屏英文', P, IP, 'en'], ['横屏中文', H, IH, 'zh'], ['横屏英文', H, IH, 'en'], ['小竖屏英文', { width: 360, height: 640 }, null, 'en']]) {
    for (const c of [{ b: 1, v: 0, map: 'r0', how: 'from:t0@0:0' }, { b: 4, v: 4, map: 't4', fl: { ch4: 1, f4in: 1, f4books: 1 } }, { b: 3, v: 3, map: 'i3A', how: 'mat', fl: { f3in: 1, f3note: 1 } }, { b: 5, v: 5, map: 't5', fl: { c5intro: 1 }, here: 1 }]) {
      const t = await open(Object.assign({ vp, ins, set: { ui } }, c)), tag = name + ' ' + c.map;
      const look = () => t.E(() => {
        const g = document.getElementById('w-goal'), vis = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > .05 ? r : null; };
        const mine = [...g.children].map(vis).filter(Boolean), hits = [], W = innerWidth, HH = innerHeight;
        for (const q of ['.w-hud .x', '#w-badges', '#w-balls', '#w-bike', '.w-hud .w-menu', '#w-dexchip', '#w-compass', '#w-note', '#w-zname', '#w-chat', '.ab .ba', '.ab .bb']) { const e = document.querySelector('#world ' + q), r = e && vis(e); if (r) mine.forEach(a => { const w = Math.min(a.right, r.right) - Math.max(a.left, r.left), h = Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top); if (w > 1 && h > 2) hits.push(q + ' ' + Math.round(w) + '×' + Math.round(h)); }); }
        return { hits, out: mine.some(a => a.left < 0 || a.right > W || a.bottom > HH), x: (document.querySelector('#world .w-hud .x').getBoundingClientRect().top), text: g.textContent, kids: mine.length };
      });
      const a = await look(); await t.p.click('#w-goal'); await t.W(500); const z = await look();
      check(a.kids === (c.here ? 1 : 3) && !a.hits.length && !z.hits.length && !a.out && !z.out && a.x === z.x, tag + '：收着、展开都不压别的、不出屏幕、上面那排不跳', { a, z });
      if (ui === 'en') check(!CJK.test(z.text.replace(/「|」/g, '')) && (c.here ? /Somewhere around here/ : /\d+ steps?/).test(z.text), tag + '：没有中文', z.text);
      if (c.map !== 't4') await t.shot(name.replace('竖屏', 'p').replace('横屏', 'l').replace('中文', '-zh').replace('英文', '-en').replace('小', 's') + '-' + c.map);
      if (ui === 'en' && c.map === 'r0') {
        await t.E(() => { document.querySelector('#world [data-act=wExit]').click(); }); await t.W(400); await t.E(() => document.querySelector('[data-act=settings]').click()); await t.W(300);
        const tx = await t.p.locator('#set-guide').innerText(); check(/Show the way/.test(tx) && !CJK.test(tx), '英语界面的设置那一行', tx);
      }
      await done(t);
    }
  }
  await b.close(); s.close();
  console.log(fails ? 'FAIL ' + fails : 'PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
