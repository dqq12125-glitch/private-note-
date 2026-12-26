// node tests/landings.test.js：剧情和换图的落脚点。寻路会把起点当作可走，所以先单独验脚下。
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ctx = vm.createContext({ console, performance, setTimeout(fn) { fn(); }, clearTimeout() {}, setInterval() {}, addEventListener() {}, document: { addEventListener() {} } });
ctx.window = ctx;
const isles = [...read('index.html').matchAll(/<script src="(isles\/[^"]+)"/g)].map(m => m[1]);
// 坐标从剧情本身拿，免得改了剧情还在查旧坐标。
const expose = { a: 'ZONES', b: 'G2, BB3, SEQ4', c: 'G5', d: 'JUNCTION, G9_START' };
for (const f of ['maps.js', 'people.js', 'story.js', ...isles, 'world.js', 'guide.js', 'teach/errand.js']) {
  let src = read(f);
  const keys = f.startsWith('isles/') && expose[f[6]];
  if (keys) src = src.replace(/\}\)\(\);\s*$/, 'Object.assign(window, { ' + keys + ' }); })();');
  if (f === 'teach/errand.js') src = src.replace('return { lookCards,', 'return { openInWorld, ECHO_AT, lookCards,');
  vm.runInContext(src, ctx, { filename: f });
}
const { EchoMaps: M, EchoGuide: G, EchoWorld: W, TeachErrand: ER } = ctx;
ctx.document.getElementById = id => ['w-zname', 'w-zsub', 'w-badges', 'w-balls'].includes(id) ? {} : null;
const E = { W: new Array(13).fill({ en: 'Town' }), S: { settings: { run: false }, world: { flags: {}, visited: {} }, mon: { badges: {} } }, save() {}, music() {} };
W.init(E, { zoneLv: () => 1 });
const d = W._debug();
const Course = require('../teach/course.js'), L = require('../legend.js');
const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
let n = 0, fails = 0;
function check(id, p, why, to) {
  const m = M.get(id), { x, y } = p, tile = m.grid[y] && m.grid[y][x];
  const bad = msg => { fails++; console.log('✗', id, x, y, why, msg); };
  n++;
  const vis = (_, q) => !q.showIf && !q.hideIf && q.role !== 'master' && (q.role !== 'guard' || m.id === 't0');
  if (!(M.WALK.includes(tile) || (p.surf && '~D'.includes(tile))) || m.warps.some(q => q.x === x && q.y === y) || m.npcs.some(q => vis(m, q) && q.x === x && q.y === y)) return bad('不能站 ' + tile);
  // 只用到这一带拿得到的技能。馆里已通过的关卡在身后。
  const skills = {};
  for (const [k, b] of Object.entries(G.SKILL_BADGE)) skills[k] = b <= m.z + 1;
  const r = G.reach({ vis, skills, gate: (_, i) => m.gates[i].y > y }, m, x, y);
  const has = (a, b) => r.has(a + ',' + b);
  if (m.warps.some(w => (!to || w.to === to) && has(w.x, w.y + (M.WALK.includes(m.grid[w.y][w.x]) ? 0 : 1)))) return;
  if (!to && m.dives.concat(m.surfaces).some(w => has(w.x, w.y))) return;
  if (!to && m.def && m.def.boat && Object.values(dirs).some(([dx, dy]) => has(m.def.boat[0] + dx, m.def.boat[1] + dy))) return;
  bad('走不到出口 ' + (to || ''));
}
function arrive(id, how, why) {
  d.loadMap(id, how);
  const { x, y } = d.PL;
  assert(d.walkable(x, y), id + ' ' + why + ' @' + x + ',' + y);
  check(id, d.PL, why);
}
for (const id of M.all()) {
  const m = M.get(id);
  for (const w of m.warps.concat(m.dives, m.surfaces)) arrive(w.to, w.arrive, '从 ' + id + ' 出来');
  for (const q of m.npcs) {
    if (q.to) arrive(q.to, q.how, '从 ' + id + ' 坐船');
    if (q.role === 'nurse') arrive(id, 'nurse', '打输送回');
  }
  if (m.kind === 'town') arrive(id, 'door:C', '飞回小镇');
}
for (const id in L.LIST) {
  arrive(id, 'start', '上岛');
  arrive(id, { x: 1, y: 17 }, '打输回船边');
}
for (const id in L.HARBOUR) arrive(id, L.HARBOUR[id].back, '回港');
arrive('i0H', { x: 6, y: 2 }, '家庭版开场');
for (const [, id, x, y] of read('teach/errand.js').matchAll(/w\.go\('(\w+)', \{ x: (\d+), y: (\d+)/g)) check(id, { x: +x, y: +y }, '博士剧情');

// 每一处传送和带着走都要查到。加一处新剧情时也把它的起点加到这里。
const calls = isles.flatMap(f => [...read(f).matchAll(/C\.(teleport|walkPlayer)\((.*?)\)/g)].map(q => q[2]));
const moves = ['i0G', 'i1G', 'i2G', 'i3G', 'i4G', 'i5A', 'i5G', 'i6A', 'i6G', 'i6G', 'i7A', 'i8G', 'i9G', 'i10G', 't10', 't10', 'i11G', 'd12b'];
assert.strictEqual(calls.length, moves.length);
const { ZONES, G2, BB3, SEQ4, G5, JUNCTION, G9_START } = ctx;
const starts = {
  i1G: ZONES.map(q => q.start), i2G: Object.values(G2).map(q => q.start), i3G: Object.values(BB3).map(q => q.seat),
  i4G: SEQ4.map(q => q.start), i5G: G5.map(q => [7, q.row]), i8G: JUNCTION.map(y => [7, y]), i9G: [12, 9, 6].map(G9_START),
};
function walk(id, p, dir, count, why) {
  const [dx, dy] = dirs[dir];
  for (let k = 0; k < count; k++) { p.x += dx; p.y += dy; check(id, p, why); }
}
let race;
calls.forEach((args, i) => {
  const id = moves[i], m = M.get(id), step = /^'(\w+)', (\d+)$/.exec(args);
  if (step) {
    const p = id === 't10' ? race : M.arrival(m, 'from:' + m.warps[0].to);
    walk(id, p, step[1], id === 'd12b' ? 3 : +step[2], '剧情带路');
    return;
  }
  for (const [x, y] of starts[id] || [args.split(', ').map(Number)]) {
    check(id, { x, y }, '剧情传送');
    if (id === 't10') race = { x, y };
  }
});

(async () => {
  const SC = await W.teach.scene(c => c);
  arrive('i1M', { x: 4, y: 1, dir: 'left' }, '旧档卡在店员身边');
  arrive('t0', { x: 14, y: 5, dir: 'up' }, '旧档卡在建筑里');
  assert.deepStrictEqual([d.PL.x, d.PL.y], [14, 3]);
  ER.install(E);
  ER.T.fast = true;
  for (const lang of ['en', 'es', 'ja', 'zh']) {
    require('../teach/data/' + lang + '.js');
    const C = Course.get(lang);
    for (const l of C.lessons) {
      const i = ER.info(C, l.id), id = i.map, why = lang + ' ' + l.id;
      const p = W.teach.spot(id, i.opening ? ER.ECHO_AT : i.npc, 8, 12);
      assert(p, why);
      check(id, p, why);
      for (const d of p.path) walk(id, p, d, 1, why);
      if (i.in !== 'road') continue;
      d.loadMap(id, p);
      const guard = W.teach.npc(i.npc), saved = { ...guard };
      await ER.openInWorld({ SC, inf: i, n: guard }, i.gift);
      check(id, d.PL, why + ' 去玩', i.gift.to);
      Object.assign(guard, saved);
    }
  }
  // 两边也被挡住时不挪人。
  const map = M.get('t0'), guard = map.npcs.find(q => q.id === '2'), gift = ER.GIFT.r0;
  d.loadMap('t0', { x: 14, y: 3 });
  map.grid[3][13] = map.grid[3][15] = 'A';
  await ER.openInWorld({ SC, inf: { gift }, n: guard }, gift);
  assert.deepStrictEqual([d.PL.x, d.PL.y], [14, 3]);
  check('t0', d.PL, '没有地方退', 'r0');
  console.log(M.all().length, '张地图，检查', n, '个落点，失败', fails);
  if (fails) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
