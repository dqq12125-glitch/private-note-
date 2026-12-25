// 骑着怪兽跑（ride.js、ride-data.js）：node tests/ride.test.js（不开浏览器）
// 数据：打出来的和源头一样、每一种都有跑的动作和这一版的新模型、座位的数齐全、以后才能背的都通到能背的；
// 规矩：谁来背的先后、几枚徽章、快慢、每分钟遇怪和走路一样多、大小不会一闪一闪、站哪、老存档一个字不改
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process'), ROOT = path.join(__dirname, '..');
let fails = 0, n = 0; const ok = (c, s, more) => { n++; if (!c) { fails++; console.log('✗ ' + s + (more === undefined ? '' : '\n    ' + JSON.stringify(more).slice(0, 500))); } return c; }, say = s => console.log('✓ ' + s);
const D = require('../ride-data.js'), R = require('../ride.js'), IDS = Object.keys(D.run), html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

// ---------- 数据 ----------
const chk = spawnSync(process.execPath, [path.join(ROOT, 'tools/ride/build-data.js'), '--check'], { encoding: 'utf8' }); ok(chk.status === 0, 'ride-data.js 和 tools/ride 里的源头一致', chk.stdout + chk.stderr);
ok(IDS.sort().join() === 'blazehound,cloudsheep,groveguard,hopfrog,moonfox,mossbear,nightpanther,stardragon,steelhorn,watchdog,wirewolf,wiseowl', '能骑的 12 种', IDS);
const { clips } = require('../tools/ride/build-data.js');
IDS.forEach(id => {
  const r = D.run[id], w = r.seat, c = [...(clips(id) || [])]; ok(c.includes('run') && c.includes('walk') && c.includes('idle'), id + ' 有跑、走、站的动作', c);
  ok(r.now === 1 && r.h >= 1.2 && r.h <= 2.5 && r.small > 0 && r.small < r.h, id + ' 大小', r); ok(w.half.length === 5 && w.fz.length === 6 && w.cz.length === 6 && w.b && w.p.length === 3 && w.q.length === 3 && [w.x, w.y, w.z, w.slope, ...w.half, ...w.fz, ...w.cz, ...w.p, ...w.q].every(Number.isFinite), id + ' 座位的数齐全', w);
  ok(w.y > .4 && w.y < r.h && Math.abs(w.x) < .05 && r.stride.walk > 0 && r.stride.run > r.stride.walk, id + ' 座位在背上、步子量过', [w.y, r.stride]);
});
Object.entries(D.later).forEach(([a, b]) => ok(D.run[b] && !D.run[a], a + ' 长大了就是 ' + b));
{ const N = Object.values(D.no).flatMap(x => x.split(' ')); ok(N.length > 100 && new Set(N).size === N.length && N.every(id => !D.run[id] && !D.later[id]), '背不了的写着为什么，没有一只写两回、没有能背的', N.length); }
ok(fs.statSync(path.join(ROOT, 'ride-data.js')).size < 9000, 'ride-data.js 很小'); const iw = s => html.indexOf('"' + s + '"'); ok(iw('ride-data.js') > 0 && iw('ride-data.js') < iw('ride.js') && iw('ride.js') < iw('world.js') && iw('people3d.js') < iw('ride3d.js') && iw('ride3d.js') < iw('world3d-open.js'), 'index.html 里的先后');
say('数据：12 种，动作、座位、大小都齐');

// ---------- 谁来背 ----------
const mon = (uid, sp, o) => Object.assign({ uid, sp, lv: 10, ride: { run: { d: 0 } } }, o), S = (box, team, o) => ({ mon: { box, team, badges: (o && o.badges) || { 0: 1 }, bag: (o && o.bag) || { ride_run: 1 } }, world: (o && o.world) || {} }), who = s => { const c = R.pick(s); return !c ? '' : c.lent ? 'lent' : c.mon.uid; };
const box = [mon('a', 'emberpup'), mon('b', 'watchdog'), mon('c', 'stardragon_shiny'), mon('d', 'nightpanther~x', { egg: 1 }), mon('e', 'mossbear', { hp: 0 })];
ok(who(S(box, ['a', 'b'])) === 'b', '跟在身边的背不动：队伍里的下一只'); ok(who(S(box, ['c', 'b'])) === 'c', '跟在身边的（稀有色也算）'); ok(who(S(box, ['a'])) === 'b', '队伍里没有：箱子里的'); ok(who(S(box, ['d', 'e'])) === 'e', '蛋不行；对战里倒下的照样背');
ok(who(S(box, ['c', 'b'], { world: { ride: { fav: { run: 'b' } } } })) === 'b', '上次自己挑的先来'); ok(who(S(box, ['c'], { world: { ride: { fav: { run: 'gone' } } } })) === 'c', '挑的那只放生了：当没挑过'); ok(who(S(box, ['c'], { world: { ride: { fav: { run: 'a' } } } })) === 'c', '挑的那只背不动：当没挑过');
ok(who(S([box[0]], ['a'])) === 'lent' && who(S([], [])) === 'lent', '一只能背的都没有：借看门犬'); [0, 1, 2, 13].forEach(k => ok(R.owns(S([], [], { badges: Object.fromEntries([...Array(k).keys()].map(i => [i, 1])) })) === true, k + ' 枚徽章、有贝壳'));
[0, 1, 2, 13].forEach(k => ok(R.owns(S([], [], { bag: {}, badges: Object.fromEntries([...Array(k).keys()].map(i => [i, 1])) })) === (k > 1), k + ' 枚徽章、没有贝壳：2 枚起一定有')); ok(who(S([mon('q', 'watchdog', { ride: undefined }), mon('w', 'mossbear')], ['q', 'w'])) === 'w' && who(S([mon('q', 'watchdog', { ride: undefined })], ['q'])) === 'lent', '还没学会的不来背'); ok(who(S(box, ['c'], { world: { ride: { fav: { run: 'lent' } } } })) === 'lent', '挑了借来的'); ok(who(S(box, ['c'], { badges: {}, bag: {} })) === '', '没有徽章：没有这回事');
ok(R.why(box[0]) === 'baby' && R.grown('emberpup') === 'blazehound' && R.why(box[1]) === '' && R.why(mon('x', 'bubbly')) === 'no' && R.why(null) === 'no', '为什么背不动');
const old = S(box, ['a']), was = JSON.stringify(old); R.pick(old); R.owns(old); R.rec(old); ok(JSON.stringify(old) === was, '问一问不改存档'); ok(R.LIVE === false && R.BIG === true, '地上不骑（老板 2026-12-23 定），大的伙伴照样画大');
{ const sw = (ride, auto) => { R.init({ S: { settings: { ride } }, autoOff: () => auto }, {}, {}); return [R.live(), R.bigOn()].map(Number).join(''); }; ok(sw(undefined, false) === '01' && sw(true, false) === '11' && sw(false, false) === '00' && sw(undefined, true) === '00' && sw(true, true) === '11', '两个开关：平常只画大；true 都开；false 都关；自动化测试里不写就都关'); }
say('谁来背：先后、蛋、放生、借来的、徽章');

// ---------- 要说的句子、听得对不对 ----------
{ const N = require('../ride-learn.js'), SAY = require('../ride-say.js'), c2 = spawnSync(process.execPath, [path.join(ROOT, 'tools/ride/build-say.js'), '--check'], { encoding: 'utf8' }); ok(c2.status === 0, 'ride-say.js 和 tools/ride/say-src.json 一致', c2.stdout + c2.stderr);
  const EL = require('../lang.js'); ['ja', 'zh', 'es'].forEach(l => { if (!EL.has(l)) require('../lang-' + l + '.js'); }); const names = { en: 'Watchdog', es: 'Watchdog', ja: 'ウォッチドッグ', zh: '看门犬' }, hear = (l, id, h, nm) => N.heard(l, id, [h], [nm === undefined ? names[l] : nm]).ok;
  [['en', 'run', 'watch dog lets run', 'Watchdog', 1], ['es', 'run', 'vamos a coger', '', 1], ['es', 'run', 'gracias', '', 0], ['ja', 'again', 'もう1回', '', 1], ['zh', 'run', '一起泡吧', '', 1], ['zh', 'run', '抛抛狮', '泡泡狮', 0], ['zh', 'run', '带我跑', '', 1], ['zh', 'run', '看门犬带我跑', '看门犬', 1]].forEach(([l, id, h, nm, y]) => ok(hear(l, id, h, nm) === !!y, l + ' ' + id + '「' + h + '」' + (y ? '算' : '不算')));
  for (const l of ['en', 'es', 'ja', 'zh']) for (const id of ['run', 'again']) { const x = SAY.lines[id][l], o = SAY.lines[id === 'run' ? 'again' : 'run'][l];
    x.accepts.forEach(a => ok(hear(l, id, a.t) && hear(l, id, names[l] + ' ' + a.t), l + ' ' + id + ' 收「' + a.t + '」，前面带名字也收')); o.accepts.forEach(a => ok(!hear(l, id, a.t), l + ' ' + id + ' 不收「' + a.t + '」')); ok(!hear(l, id, names[l]), l + ' ' + id + ' 只喊名字不算'); ok(!hear(l, id, ''), '没有字不算'); ok(!hear(l, id, { en: 'banana', es: 'plátano', ja: 'バナナ', zh: '香蕉' }[l]), l + ' ' + id + ' 别的词不算'); }
  const s1 = { world: { ride: { said: { run: '2030-05-06' } } } }; ok(!N.needDay(s1, '2030-05-06') && N.needDay(s1, '2030-05-07') && !N.needDay(s1, '2030-05-07', true) && N.needDay({ world: {} }, '2030-05-07'), '今天要不要先说'); const q = {}; N.star(q, '2030-05-06', true); N.star(q, '2030-05-06', true); N.star(q, '2030-05-07', true); N.star(q, '2030-05-02', true); N.star(q, '2030-05-08', false); ok(q.ride.run.d === 2 && q.ride.run.last === '2030-05-07', '一天只加一次，往回调不加，没大声说的不加', q); say('句子：四门课，说法、名字、同音字'); }

// ---------- 快慢和遇怪 ----------
ok(R.speedOf('watchdog', true) === 7.2 && R.speedOf('watchdog') === 9 && R.speedOf('stardragon') === 9.9 && R.speedOf('nightpanther') === 10.8 && R.speedOf('bubbly') === 5.2, '快慢');
let seed = 9; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, perMin = v => { let e = 0; const N = 200000; for (let i = 0; i < N; i++) if (rnd() < .14 * R.encFactor(v)) e++; return e / (N / v / 60); }, foot = perMin(5.2);
[2.6].forEach(v => ok(R.encFactor(v) === 1, '慢慢走不变多')); [7.2, 9, 9.9, 10.8].forEach(v => { const q = perMin(v) / foot; ok(Math.abs(q - 1) < .03, v + ' 格每秒：每分钟遇怪和走路差不到 3%', q); });
say('快慢：7.2 / 9 / 9.9 / 10.8，每分钟遇怪和走路一样');

// ---------- 画大画小 ----------
const vm = require('vm'), w = { console }; w.window = w; vm.createContext(w); const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), w, { filename: f }); ['vendor/three.min.js', 'maps.js'].forEach(load); [...html.matchAll(/src="(isles\/[^"]+\.js)"/g)].forEach(m => { try { load(m[1]); } catch (e) { /* 只要地图 */ } });
const EM = w.EchoMaps; let maps = 0, flips = 0, most = 0;
['t0', 'r0', 't4', 'j8', 't6'].filter(id => EM.get(id)).forEach(id => {
  const m = EM.get(id), go = (x, y) => EM.WALK.includes((m.grid[y] && m.grid[y][x]) || '#'); let x, y; for (y = 1; y < m.H && x == null; y++) for (let q = 1; q < m.W; q++) if (go(q, y)) { x = q; break; } y--; maps++;
  const z = R.newSize(); let t = 0, last = -1e9, dir = [1, 0], big = z.big, bad = 0; for (let i = 0; i < 6000; i++) {
    if (rnd() < .2 || !go(x + dir[0], y + dir[1])) { const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => go(x + d[0], y + d[1])); if (!o.length) break; dir = o[Math.floor(rnd() * o.length)]; } x += dir[0]; y += dir[1]; R.sizeCell(z, R.width(x, y, go));
    for (let k = 0; k < 10; k++) { R.sizeTick(z, 20, false, false, false); t += 20; if (z.big !== big) { flips++; if (z.big && t - last < 1500) bad++; big = z.big; last = t; } }
  } most = Math.max(most, bad); ok(bad === 0, id + ' 变小以后 1.5 秒里不会又变大', bad);
});
{ const z = R.newSize(); R.sizeCell(z, 1); ok(z.big, '一格宽只有一格：不变'); R.sizeCell(z, 1); ok(!z.big, '连着两格都是一格宽：变小'); R.sizeTick(z, 100); ok(z.k > .6 && z.k < .7, '0.3 秒慢慢变'); for (let i = 0; i < 40; i++) R.sizeTick(z, 100); ok(!z.big && z.k === 0, '还在窄的地方：一直小'); R.sizeCell(z, 4); for (let i = 0; i < 14; i++) R.sizeTick(z, 100); ok(!z.big, '宽的地方要待够 1.5 秒'); R.sizeTick(z, 100); ok(z.big, '够了：变大'); R.sizeTick(z, 16, true); ok(!z.big, '身边人多：变小'); R.sizeTick(z, 16, false, true); ok(!z.big, '设置里选小的'); }
ok(R.width(3, 3, () => true) === 4 && R.width(0, 0, (x, y) => x === 0) === 1 && R.width(0, 0, (x, y) => x >= 0 && x < 3) === 3, '这一格多宽');
say('大小：' + maps + ' 张图上乱走，变了 ' + flips + ' 次，没有一闪一闪的');

// ---------- 站哪 ----------
// 名字自己就是要说的那个词：开头那一声名字去掉，后面的话照样算；光喊名字还是不算
{ const N = require('../ride-learn.js'), h = (l, id, t, nm) => N.heard(l, id, [t], [].concat(nm)).ok; ok(h('en', 'run', 'Run lets run', ['Run', 'Watchdog']) && h('en', 'run', "let's run", ['Run', 'Watchdog']) && !h('en', 'run', 'Run', ['Run', 'Watchdog']) && h('en', 'run', "watchdog let's run", ['Run', 'Watchdog']), '名字叫 Run：说全了算，光喊名字不算');
  ok(h('en', 'again', 'Again, one more time', ['Again', 'Again']) && !h('en', 'again', 'again', ['Again', 'Again']), '名字叫 Again'); const zk = N.heard && require('../ride-say.js').lines.run.zh.must[0]; ok(h('zh', 'run', zk + zk + '带我跑', zk + zk) && !h('zh', 'run', zk + zk, zk + zk), '中文名字里有那个字', zk); }
// 横着跑：站到离镜头远的那一边；说话的时候靠镜头那边不站
{ const o = { x: 0, y: 0, side: 1, bad: 0, had: false }; for (let i = 0; i < 30; i++) R.place(o, 16, 5, 5, 0, () => true, 2.4, 0, 1); ok(o.side === -1, '靠镜头的那一边空出来', o); o.side = 1; o.far = 0; ok(R.place(o, 16, 5, 5, 0, () => true, 2.4, 0, 1, true) && o.side === -1, '说话的时候马上换', o); ok(!R.place({ x: 0, y: 0, side: 1, bad: 0 }, 16, 5, 5, 0, () => true, 2.4, 1, 0, true), '说话的时候脸朝镜头：退到身后'); ok(!R.place({ x: 0, y: 0, side: 1, bad: 0 }, 16, 5, 5, 0, (x, y) => x >= 5, 2.4, 0, 1, true), '那边站不下：变小跟在后面'); ok(R.place({ x: 0, y: 0, side: 1, bad: 0 }, 16, 5, 5, 0, (x, y) => y < 6, 2.4, 0) === false, '并排站头也在墙里：不站');
  const ev = { x: 0, y: 0, side: 1, bad: 0 }; ok(R.place(ev, 16, 5, 5, 0, (x, y) => y < 7, 2.4, 0) && ev.y < 5.2 && ev.y + 1.2 < 7, '前面是墙：并排站，头不在墙里', ev); }
{ const o = { x: 0, y: 0, side: 1, bad: 0, had: false }; ok(R.place(o, 16, 5, 5, 0, () => true, 1.4, 0) && o.y > 5.9 && Math.abs(o.x - 5) > 1.1, '旁边稍前', o); ok(R.place(o, 16, 5, 5, 0, () => true, 1.4, 1) && o.y < 5.2, '朝着镜头跑：并排，不挡镜头', o);
  const wall = x => x <= 5; o.had = false; ok(R.place(o, 16, 5, 5, 0, wall, 1.4, 0) && o.x < 5 && o.side === -1, '那边是墙：换一边', o); ok(!R.place({ side: 1, bad: 0 }, 16, 5, 5, 0, () => false, 1.4, 0), '哪都站不下：还是跟在后面'); }
ok(!/[\u4e00-\u9fff]/.test(JSON.stringify(D)) , '数据里没有字'); const src = fs.readFileSync(path.join(ROOT, 'ride.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'ride3d.js'), 'utf8'); ok(!/setItem|localStorage/.test(src), '不自己动存档'); ok(!/world\.v\s*=/.test(src), '不改存档的版本号');
// 从宽的地方走进一格宽的路，尽头是牌子：大的伙伴站不下、变小了，不能夹在主角和牌子中间（不然按 A 打开的是它的卡片，牌子读不到）。走法照 world.js 的 trailTick
globalThis.document = { getElementById: () => null };
for (const sp of ['stardragon', 'steelhorn', 'watchdog', 'nightpanther']) for (const wide of [0, 1]) {
  const open = (x, y) => (x > 0 && x < 7 && y > 0 && y < 8) || (x > 0 && x < 14 && Math.abs(y - 4) <= wide), S = { settings: {}, world: {}, mon: { badges: {}, bag: {}, box: [], team: [] } }, mon = { uid: 'a', sp, lv: 60 };
  let x = 2, y = 4, gx = 1, gy = 4, now = 1000, sps = 0, cell = ''; const H = { at: () => ({ x, y }), cam: () => 0 }; ['land', 'free', 'outdoor', 'idle', 'open', 'side', 'pic'].forEach(k => { H[k] = () => true; }); ['crowd', 'dlg', 'scripted', 'edge', 'changed', 'bikeOff', 'save'].forEach(k => { H[k] = () => false; });
  R.init({ S, save() {}, autoOff: () => false }, { lead: () => mon, species: s => ({ id: s, stage: 3 }), spOf: () => ({ id: sp }) }, H); R.onMap(2, 4, open); const yaw = Math.PI / 2, dt = 1000 / 60;
  const step = go => { now += dt; const m = go ? Math.min(13 - x, 5.2 * dt / 1000) : 0; x += m; sps = m / dt * 1000; const c = Math.round(x) + ''; if (c !== cell) { cell = c; R.onCell(Math.round(x), 4, open); } R.tick(now);
    const far = Math.hypot(x - gx, y - gy), b = R.beside(dt, x, y, yaw, gx, gy, open); let tx = gx, ty = gy; if (b) { tx = R.spot.tx; ty = R.spot.ty; } else if (far > 1.12) { tx = x + (gx - x) / far * 1.1; ty = y + (gy - y) / far * 1.1; }
    const d = Math.hypot(tx - gx, ty - gy), s = Math.min(d, Math.max(sps * (b ? 1.5 : 1.15), 2.4) * dt / 1000); if (d > 1e-4) { gx += (tx - gx) / d * s; gy += (ty - gy) / d * s; }
    const z = Math.hypot(gx - x, gy - y); if (z < .6 && z > .02 && sps > .2) { const px = x + (gx - x) / z * .6, py = y + (gy - y) / z * .6; if (open(Math.round(px), Math.round(py))) { gx = px; gy = py; } } };
  for (let i = 0; i < 90; i++) step(false); const was = R.big(); for (let i = 0; i < 220; i++) step(true); for (let i = 0; i < 60; i++) step(false); const ax = gx - x, d = Math.hypot(ax, gy - y);
  ok(was === 1 && R.big() === 0 && x > 12.9 && !(d < 1.1 && ax > d * .64), '变小了不夹在人和牌子中间：' + sp + (wide ? ' 三格宽' : ' 一格宽'), [was, R.big(), x, +ax.toFixed(2), +(gy - y).toFixed(2)]);
}
say('站哪：旁边稍前、换边、朝镜头跑的时候并排；变小了不挡在前面');
console.log((fails ? '✗ ' : '✓ ') + n + ' 项，' + fails + ' 项没过'); process.exit(fails ? 1 : 0);
