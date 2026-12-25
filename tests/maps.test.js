// 地图检查（不开浏览器）：
// 1. 每张图：每行一样长、没有未知地块、尺寸不超、出口通向的地图存在而且有通回来的出口、到达点能站人
// 2. 每张图：有了全部回声技能以后，从每个入口都能走到所有出口 / 人物 / 告示牌 / 道具 / 电脑
// 3. 整个世界：有 b 枚徽章（和那时能用的回声技能）时，能走到第 b 岛的挑战馆，但去不了第 b+1 岛——主路真的被徽章或回声技能卡住
// 运行：node tests/maps.test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ctx = { window: {}, console };
vm.createContext(ctx);
['maps.js', 'people.js', 'story.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
// 各岛的地图文件（index.html 里 isles/ 开头的脚本，按顺序）
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
// 某个岛的文件写错了也接着检查别的岛
[...html.matchAll(/<script src="(isles\/[^"]+)"/g)].forEach(m => { try { vm.runInContext(fs.readFileSync(path.join(ROOT, m[1]), 'utf8'), ctx, { filename: m[1] }); } catch (e) { console.log('✗', m[1], '加载出错：', e.message); process.exitCode = 1; } });
// 只检查某几座岛：ISLES=2,3,4 node tests/maps.test.js（别的岛还在施工时用；这时不检查整个世界的主路）
const ONLY = process.env.ISLES ? process.env.ISLES.split(',').map(Number) : null;
const MAPS = ctx.window.EchoMaps;
const KNOWN = '#T.,=~FBoSRrLf^v<>K@CcMmGgHhJjAaEX:WuQPYkpdtZe_nbOIDw%U|';
const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
// 回声技能：要几枚徽章才能用
const SKILL_BADGE = { cut: 3, smash: 4, strength: 6, surf: 8, dive: 10, falls: 12 };
let fails = 0;
const bad = (id, msg) => { if (ONLY && id !== '主路' && !ONLY.includes((MAPS.get(id) || {}).isle)) return; fails++; if (fails < 80) console.log('✗', id, msg); };

// 在一张图里能走到哪些格子。S：{ surf, cut, smash, strength, falls, badges, all }（all：全部技能、机关门开着、守卫让开）
function reach(m, from, S) {
  const t = (x, y) => (m.grid[y] && m.grid[y][x]) || '#';
  const wet = new Set();
  m.warps.forEach(w => { if (!'^v<>'.includes(w.via)) return; const [dx, dy] = { '^': [0, 1], v: [0, -1], '<': [1, 0], '>': [-1, 0] }[w.via]; if ('~Dw'.includes(t(w.x + dx, w.y + dy))) wet.add(w.x + ',' + w.y); });
  const rocks = new Set((m.boulders || []).map(b => b.x + ',' + b.y));
  const block = new Set(m.npcs.filter(n => {
    // 训练师算挡路（2026-11-21：家庭岛挑战馆的叔叔站在唯一的过道上，打赢了也不挪，弟弟卡死）：没被看见就走过去说话的话，他就一直站在原地
    if (n.showIf || n.hideIf || n.role === 'master') return false;
    if (n.role === 'guard') return !(S.all || (n.badge != null ? S.badges >= n.badge : S.badges > m.z));
    return true;
  }).map(n => n.x + ',' + n.y));
  const water = (x, y) => '~D'.includes(t(x, y)) || wet.has(x + ',' + y);
  const ok = (x, y, dy) => {
    const c = t(x, y), k = x + ',' + y;
    if (block.has(k)) return false;
    if (wet.has(k)) return !!S.surf;
    if (rocks.has(k)) return !!S.strength;
    if (MAPS.WALK.includes(c)) return true;
    if (c === 'n') return !!S.cut;
    if (c === 'b') return !!S.smash;
    if (c === '|') return !!S.all;
    if (water(x, y)) return !!S.surf;
    if (c === 'w') return !!S.surf && (dy > 0 || (dy < 0 && !!S.falls));
    return false;
  };
  const start = from.x + ',' + from.y, seen = new Set([start]), q = [[from.x, from.y]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of DIRS) {
      let nx = x + dx, ny = y + dy;
      if (t(nx, ny) === 'L') { if (dy !== 1) continue; ny += 1; }
      if (t(nx, ny) === 'w' && dy === 0) continue;
      if (!ok(nx, ny, dy)) continue;
      // 冰面：一直滑到撞上东西
      while (t(nx, ny) === 'I' && ok(nx + dx, ny + dy, dy)) { nx += dx; ny += dy; }
      if (seen.has(nx + ',' + ny)) continue;
      seen.add(nx + ',' + ny); q.push([nx, ny]);
    }
  }
  return seen;
}
const has = (s, x, y) => s.has(x + ',' + y);
// 有大石头的地图：真的推一遍（2026-11-22 复查：勇气之路 v2 的两条窄道里，大石头推到岸边就推不动了——前面是水——正好堵死路口，
// 冠军赛永远到不了；reach() 把大石头当成「有大力推就能走」，查不出来）。状态 = 主角的位置 + 每块石头的位置；
// 推石头的规矩和 world.js tryMove 一样：石头只能往前滚到能走的地上（不是水、不是出口、上面没人）。其余照 reach()（技能全有）
function pushReach(m, from, done) {
  const t = (x, y) => (m.grid[y] && m.grid[y][x]) || '#';
  const home = new Set((m.boulders || []).map(b => b.x + ',' + b.y));
  const people = new Set(m.npcs.filter(n => !(n.showIf || n.hideIf || n.role === 'master' || n.role === 'guard')).map(n => n.x + ',' + n.y));
  const warps = new Set(m.warps.map(w => w.x + ',' + w.y));
  const base = (x, y) => { const c = t(x, y); return c === 'O' && home.has(x + ',' + y) ? ':' : c; };   // 石头推走以后原来那格是地
  const ground = (x, y) => MAPS.WALK.includes(base(x, y));
  const walk = (x, y, dy) => {
    const c = base(x, y);
    if (people.has(x + ',' + y)) return false;
    if (MAPS.WALK.includes(c) || 'nb|~D'.includes(c)) return true;
    if (c === 'w') return dy !== 0;
    return false;
  };
  const start = (m.boulders || []).map(b => b.x + ',' + b.y).sort();
  const key = (x, y, B) => x + ',' + y + '|' + B.join(';');
  const seen = new Set([key(from.x, from.y, start)]), q = [[from.x, from.y, start]], spots = new Set([from.x + ',' + from.y]);
  let n = 0;
  while (q.length) {
    if (++n > 400000) return null;   // 太多了：不查（打印一句）
    const [x, y, B] = q.shift();
    for (const [dx, dy] of DIRS) {
      let nx = x + dx, ny = y + dy, nB = B;
      if (t(nx, ny) === 'L') { if (dy !== 1) continue; ny += 1; }
      const bi = B.indexOf(nx + ',' + ny);
      if (bi >= 0) {
        const bx = nx + dx, by = ny + dy, bk = bx + ',' + by;
        if (!ground(bx, by) || B.includes(bk) || people.has(bk) || warps.has(bk)) continue;
        nB = B.slice(); nB[bi] = bk; nB.sort();
      } else if (!walk(nx, ny, dy)) continue;
      while (t(nx, ny) === 'I' && walk(nx + dx, ny + dy, dy) && !B.includes((nx + dx) + ',' + (ny + dy))) { nx += dx; ny += dy; }
      const k = key(nx, ny, nB);
      if (seen.has(k)) continue;
      seen.add(k); spots.add(nx + ',' + ny); q.push([nx, ny, nB]);
      if (done && done(spots)) return spots;   // 要查的都到了：不用再推
    }
  }
  return spots;
}
// 室内「一整片地板走不到」的例外（要写原因）
const SEALED_OK = {
  d11a: '气象塔 1 楼右上角 7 格在训练师（g2，站在过道尽头）身后，是空的死角：没有出口、道具、人',
};
const near = (s, x, y) => DIRS.some(([dx, dy]) => has(s, x + dx, y + dy));
// 走得到这个出口吗：能踩上去的出口格要站上去；门、洞口要站在下面
const warpReached = (R, m, w) => MAPS.WALK.includes(m.grid[w.y][w.x]) ? has(R, w.x, w.y) : has(R, w.x, w.y + 1);

// 神兽岛的小船（legend.js 的 LIST、HARBOUR）：不是船长，是码头上一格地标，按 A 问去哪座岛；到 start 上岸。{ 岛: { from 从哪张图, at 那一格, badge 要几枚徽章 } }
const LEGEND = require('../legend.js'), BOATS = {};
Object.keys(LEGEND.LIST).forEach(id => Object.keys(LEGEND.HARBOUR).forEach(from => { BOATS[id] = { from, at: LEGEND.HARBOUR[from].boat, badge: LEGEND.LIST[id].badges }; }));
const ids = MAPS.all();
const incoming = {};
const ALL = { surf: 1, cut: 1, smash: 1, strength: 1, falls: 1, badges: 99, all: 1 };
for (const id of ids) {
  const m = MAPS.get(id);
  if (!m) { bad(id, '生成失败'); continue; }
  m.grid.forEach((r, y) => { if (r.length !== m.W) bad(id, '第 ' + y + ' 行长度 ' + r.length + '，应为 ' + m.W); });
  m.grid.forEach((r, y) => r.forEach((c, x) => { if (!KNOWN.includes(c)) bad(id, '未知地块 ' + c + ' @' + x + ',' + y); }));
  if (m.W > 48 || m.H > 80) bad(id, '地图太大 ' + m.W + '×' + m.H + '（最多 48×80，手机的贴图放不下）');
  if (m.over && (m.over.length !== m.H || m.over.some(r => r.length !== m.W))) bad(id, 'over 图层和地图大小不一样');
  for (const w of m.warps.concat(m.dives, m.surfaces)) {
    const tm = MAPS.get(w.to);
    if (!tm) { bad(id, '出口通向不存在的地图 ' + w.to + ' @' + w.x + ',' + w.y); continue; }
    if (!tm.groups.some(g => g.to === id) && !(m.def && (m.def.oneWay || []).includes(w.to))) bad(id, '出口通向 ' + w.to + '，但 ' + w.to + ' 没有通回来的出口');
    (incoming[w.to] = incoming[w.to] || new Set()).add(w.arrive);
  }
  m.npcs.forEach(n => { if (n.to) { if (!MAPS.get(n.to)) bad(id, '船通向不存在的地图 ' + n.to); else (incoming[n.to] = incoming[n.to] || new Set()).add(n.how || 'start'); } });
}
Object.keys(BOATS).forEach(id => (incoming[id] = incoming[id] || new Set()).add('start'));
for (const id of ids) {
  const m = MAPS.get(id);
  const arrivals = [...(incoming[id] || [])];
  if (id === 't0') arrivals.push('start');
  if (!arrivals.length) bad(id, '没有任何入口能进来');
  for (const how of arrivals) {
    const p = how === 'start' ? m.start : MAPS.arrival(m, how);
    const c = m.grid[p.y] && m.grid[p.y][p.x];
    if (!(MAPS.WALK.includes(c) || '~D'.includes(c)) || m.warps.some(w => w.x === p.x && w.y === p.y)) { bad(id, '到达点不能站 ' + how + ' @' + p.x + ',' + p.y + ' (' + c + ')'); continue; }
    if (m.npcs.some(n => n.x === p.x && n.y === p.y && n.role !== 'guard' && n.role !== 'master' && !n.showIf && !n.hideIf)) bad(id, '到达点上站着人 ' + how);
    const R = reach(m, p, ALL);
    for (const w of m.warps) if (!warpReached(R, m, w)) bad(id, '从 ' + how + ' 走不到出口 ' + m.grid[w.y][w.x] + '→' + w.to + ' @' + w.x + ',' + w.y);
    for (const d of m.dives.concat(m.surfaces)) if (!has(R, d.x, d.y)) bad(id, '从 ' + how + ' 到不了潜海点/浮上点 @' + d.x + ',' + d.y);
    for (const o of m.picks.concat(m.hidden || [])) if (!has(R, o.x, o.y)) bad(id, '从 ' + how + ' 捡不到道具 @' + o.x + ',' + o.y);
    for (const s of m.signs) if (!near(R, s.x, s.y)) bad(id, '告示牌走不到 @' + s.x + ',' + s.y);
    // 地上的标记（Z：雕像、石板、照片、牌子……按 A 读的）也要有一格能站着读（2026-11-22 复查：神殿第 3 块石板、雪路的雪人牌子四面是墙）
    if (how === arrivals[0] && !(m.def && m.def.room === 'G')) for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (m.grid[y][x] === 'Z' && !near(R, x, y) && !DIRS.some(([dx, dy]) => m.grid[y + dy] && m.grid[y + dy][x + dx] === 'Q' && has(R, x + dx * 2, y + dy * 2))) bad(id, '标记 Z 走不到旁边，读不了 @' + x + ',' + y);
    for (const n of m.npcs) {
      const counter = DIRS.some(([dx, dy]) => m.grid[n.y + dy] && m.grid[n.y + dy][n.x + dx] === 'Q' && has(R, n.x + dx * 2, n.y + dy * 2));
      if (!near(R, n.x, n.y) && !counter && !n.far) bad(id, '人物 ' + n.role + (n.name ? ' ' + n.name : '') + ' 走不到 @' + n.x + ',' + n.y);
    }
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (m.grid[y][x] === 'P' && !near(R, x, y)) bad(id, '电脑走不到');
    // 室内：能站的地板都要走得到（2026-11-22 老板「挡住了」：教学楼 2 楼五班的门口正对着一张课桌，整间教室进不去，
    // 剧情里低语就站在里面——她是剧情里临时加的人，地图上没写，上面查人物的那条查不出来）
    // 有大石头：真的推着走，每个出口还要到得了（见 pushReach）
    if ((m.boulders || []).length && how === arrivals[0]) {
      const PR = pushReach(m, p, S => m.warps.every(w => warpReached(S, m, w)));
      if (!PR) console.log('  （' + id + ' 的大石头状态太多，没推着查）');
      else for (const w of m.warps) if (!warpReached(PR, m, w)) bad(id, '大石头真的推一遍以后，从 ' + how + ' 走不到出口 ' + m.grid[w.y][w.x] + '→' + w.to + ' @' + w.x + ',' + w.y + '（石头会不会推到路口就推不动了？）');
    }
    // 只算「一整片」走不到的地板（连在一起 6 格以上，像一间屋子）：柜台后面、人站着围起来的一两格是正常的；挑战馆（room G）有机关门，不查；
    // 冰面（I）只能停在撞上东西的地方，不算
    if (m.kind === 'inside' && how === arrivals[0] && !(m.def && m.def.room === 'G') && !SEALED_OK[id]) {
      const lost = new Set();
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (MAPS.WALK.includes(m.grid[y][x]) && m.grid[y][x] !== 'I' && !has(R, x, y)) lost.add(x + ',' + y);
      const seen = new Set();
      for (const k of lost) {
        if (seen.has(k)) continue;
        const part = [], q = [k]; seen.add(k);
        while (q.length) { const c = q.pop(); part.push(c); const [cx, cy] = c.split(',').map(Number); for (const [dx, dy] of DIRS) { const n = (cx + dx) + ',' + (cy + dy); if (lost.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } } }
        if (part.length >= 6) bad(id, '有一片 ' + part.length + ' 格的地板从 ' + how + ' 走不到（门口被东西挡住了？）：' + part.slice(0, 8).join(' '));
      }
    }
  }
  if (m.kind === 'town') ['C', 'M', 'G'].forEach(L => { if (!m.buildings[L]) bad(id, '缺少建筑 ' + L); });
  if (m.kind === 'route' && !(m.def && m.def.noGrass) && !m.grid.some(r => r.includes(',') || r.includes('~'))) bad(id, '道路上没有草丛也没有水');
}

// ---------- 整个世界的主路 ----------
function world(b) {
  const S = { badges: b, surf: b >= SKILL_BADGE.surf, cut: b >= SKILL_BADGE.cut, smash: b >= SKILL_BADGE.smash, strength: b >= SKILL_BADGE.strength, dive: b >= SKILL_BADGE.dive, falls: b >= SKILL_BADGE.falls };
  const seen = new Set(), maps = new Set(), q = [];
  const enter = (id, how) => { const m = MAPS.get(id); if (!m) return; const p = how === 'start' ? m.start : MAPS.arrival(m, how); const k = id + '|' + p.x + ',' + p.y; if (seen.has(k)) return; seen.add(k); q.push([id, p]); };
  enter('t0', 'door:C');
  while (q.length) {
    const [id, p] = q.shift(), m = MAPS.get(id);
    maps.add(id);
    const R = reach(m, p, S);
    for (const w of m.warps) if (warpReached(R, m, w)) enter(w.to, w.arrive);
    if (S.dive) for (const d of m.dives) if (has(R, d.x, d.y)) enter(d.to, d.arrive);
    for (const d of m.surfaces) if (has(R, d.x, d.y)) enter(d.to, d.arrive);
    for (const n of m.npcs) if (n.role === 'ferry' && n.to && (n.badge == null || b >= n.badge) && near(R, n.x, n.y)) enter(n.to, n.how || 'start');
    for (const k of Object.keys(BOATS)) if (BOATS[k].from === id && b >= BOATS[k].badge && near(R, BOATS[k].at[0], BOATS[k].at[1])) enter(k, 'start');
  }
  return maps;
}
const N = ONLY ? 0 : 13;
for (let b = 0; b < N; b++) {
  const W = world(b);
  if (!W.has('i' + b + 'G')) bad('主路', '有 ' + b + ' 枚徽章时走不到第 ' + (b + 1) + ' 岛的挑战馆');
  if (b < N - 1 && W.has('t' + (b + 1))) bad('主路', '只有 ' + b + ' 枚徽章就能走到第 ' + (b + 2) + ' 岛（没被卡住）');
  if (b < N - 1 && W.has('i12L')) bad('主路', '只有 ' + b + ' 枚徽章就能进英语冠军赛');
}
// 神兽岛：徽章够了船就到得了，差一枚就到不了；码头那一格、回程那一格真的站得到。
// 谜题没解开（热水漫着）：不会踏浪也走得到三面鼓、小船、泉水、告示牌，走不到神兽站的地方；解开了走得到它旁边。它站着不堵任何东西（上面那一轮已经把它当挡路的查过）
if (!ONLY) for (const id of Object.keys(BOATS)) {
  const B = BOATS[id], m = MAPS.get(id), d = m.def, L = d.lion, dry = { badges: B.badge };
  if (!world(B.badge).has(id)) bad(id, B.badge + ' 枚徽章时坐不到船');
  if (world(B.badge - 1).has(id)) bad(id, '只有 ' + (B.badge - 1) + ' 枚徽章就坐到船了');
  const back = LEGEND.HARBOUR[B.from].back, home = MAPS.get(B.from); if (!MAPS.WALK.includes(home.grid[back.y][back.x]) || Math.abs(back.x - B.at[0]) + Math.abs(back.y - B.at[1]) !== 1) bad(id, '回程站的那一格不对');
  const R1 = reach(m, m.start, dry); if (!near(R1, ...L.stand)) bad(id, '谜题解开以后走不到神兽那儿');
  const keep = m.grid.map(r => r.slice()); d.hot.forEach(([x, y]) => { if (!MAPS.WALK.includes(m.grid[y][x])) bad(id, '热水漫在本来就走不到的地方 @' + x + ',' + y); m.grid[y][x] = '~'; });
  const R0 = reach(m, m.start, dry); m.grid = keep;
  if (near(R0, ...L.stand) || has(R0, ...L.stand)) bad(id, '谜题没解开就走得到神兽那儿');
  for (const [x, y] of Object.values(d.drums).concat([d.boat], d.springs, m.signs.map(s => [s.x, s.y]))) if (!near(R0, x, y)) bad(id, '谜题没解开时走不到 @' + x + ',' + y);
  if (m.groups.length || m.warps.length) bad(id, '神兽岛只有船能到，不该有出口');
}
if (!ONLY && !world(13).has('i12L')) bad('主路', '13 枚徽章走不到英语冠军赛');

console.log('maps:', ids.length, '张；人物', ids.reduce((a, id) => a + MAPS.get(id).npcs.length, 0), '个；训练师', ids.reduce((a, id) => a + MAPS.get(id).npcs.filter(n => n.role === 'trainer').length, 0), '个');
if (fails) { console.log('FAIL', fails); process.exitCode = 1; } else console.log('PASS');
