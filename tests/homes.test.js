// 测试：怪兽的家第 1、2 步——箱子 10 × 48、小图格子；走着碰到、水里碰到的 21 家（homes.js；设计 C:/Claude/handoff/openworld/homes/final.md §3、§5）
//   A 不开浏览器：表和总表一样、生成的台词是新的、老名单 / 编号一个字没变、数着来的那张表、老面孔乘 3、答过一题才算、第三次说完就来；
//     每座岛模拟 10,000 次遇怪；21 家 × 4 门课的三句：说对的算对、说别的不算、名字第二次放过去、那一节没上就换备用句
//   B 浏览器：480 只的箱子页（快、只画一箱、找一找、换进队伍、搬家）、十箱都满了进最少的那一箱、老存档一箱 24 只的一只不少、
//     幼儿园接回来就长大；真的走 encounter() / fish()：逃跑不算、答过一题算、第三次说三句（说、不方便说两条路）、叶壁虎照平常打；
//     问的句子和碰到的是谁没有关系
// 运行：node tests/homes.test.js            只跑 A：node tests/homes.test.js --node
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 700))); if (!c) fails++; return !!c; };
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// 老名单（2026-12-22 新朋友进来以前的样子）：每座岛 [草丛, 山洞, 水]。收齐奖励、手册「在哪里」、今日目击、手册编号工具都读它——改了老玩家收齐的会变成没收齐
const OLD = [
  ['waggy songlet lampy pillbug cindercat bookworm', 'pebblet dustmole mistlet lavalet stonebud mosstone', 'hissy shellbit drizzle splashy kitefish puffball'],
  ['owlet zappy firefly bookworm pricklet nibbler punchy', 'duskbat pebblet dustmole lampy snowbun stonebud punchy', 'kitefish pinchy hissy splashy puffball inkfish mistlet'],
  ['songlet stinkbug rulersnake zappy drizzle lampy twigling dustmole', 'starbug lavalet mistlet duskbat lampy nightkit firefly owlet', 'drizzle pinchy shellbit coralslug kitefish inkfish hissy swampfrog'],
  ['punchy buzzbee mirrorghost peeplet drizzle kitefish', 'duskbat cloudsheep moonbunny sparkjelly nightpaw nightkit', 'shellbit puffball stingray coralslug drizzle anchorjaw'],
  ['dreamlet lampy puffball mossbear pillbug nightpaw nightkit', 'bookworm ironpup scaly pebblet shadowlet lampy mistlet', 'stingray kitefish shellbit swampfrog splashy mistlet tadpole'],
  ['peeplet plugpup mudpie drumpaw zappy mosstone waggy buzzbee', 'gemmy pebblet nightpaw starbug moonbunny snowbun dustmole mosstone', 'chilly coralslug stingray anchorjaw drizzle inkfish kitefish harpfin'],
  ['moonbunny zappy cindercat waggy mudpie stinkbug', 'pebblet dreamlet cloudsheep snowbun lampy gemmy', 'mudpie harpfin hissy ironshell seadragon splashy'],
  ['bookworm rulersnake kickball starbug moonbunny stinkbug waggy', 'lavalet ironpup dreamlet fossilet frostdeer nightpaw ghostship', 'ghostship sparkjelly puffball hissy mistlet mudpie stingray'],
  ['rulersnake pricklet puffball tinbug buzzbee drizzle nibbler songlet', 'cloudsheep pebblet firefly shadowlet dreamwhale snowbun starbug mirrorghost', 'swampfrog ghostship drizzle mistlet puffball dreamwhale coralslug anchorjaw'],
  ['puffball cloudsheep peeplet schoolbell drizzle rulersnake', 'moonraven punchy shadowlet ironshell duskbat lavalet', 'stingray hissy seadragon swordfish tadpole mistlet'],
  ['puffball dustmole mosstone nibbler seedlet pricklet twigling', 'moonraven dreamwhale echobell starbug dreamlet duskbat pebblet', 'kitefish dreamwhale pinchy ironshell seadragon mistlet splashy'],
  ['nibbler rulersnake punchy bookworm nightkit lampy stinkbug owlet', 'mosstone snowbun dreamwhale punchy firefly frostdeer ironpup starbug', 'stingray mistlet harpfin pinchy sparkjelly splashy swampfrog coralslug'],
  ['kitefish lampy mosstone peeplet kickball puffball', 'starbug mirrorghost ironpup mistlet frostdeer scaly', 'seadragon swampfrog pinchy shellbit ghostship swordfish'],
];

// 把 dex.js、monsters.js、地图、homes.js 装进一个没有画面的世界
function world(course, i18n) {
  const el = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : el()), apply: () => el(), set: () => true });
  const w = { console, setTimeout, clearTimeout, Math: Object.fromEntries(Object.getOwnPropertyNames(Math).map(k => [k, Math[k]])), Date, JSON, navigator: {}, document: el(), localStorage: { getItem: () => null, setItem() {} }, addEventListener() {} };
  w.window = w; vm.createContext(w);
  const run = f => vm.runInContext(rd(f), w, { filename: f });
  ['dex.js', 'monsters.js', 'maps.js', 'people.js', 'story.js'].forEach(run);
  [...rd('index.html').matchAll(/<script src="(isles\/[^"]+)"/g)].forEach(m => run(m[1]));
  if (i18n) w.EchoI18n = i18n;
  run('homes.js'); run('assets/homes/' + (course || 'en') + '.js');
  const E = { S: { mon: { box: [], team: ['x'], dex: {}, bag: {}, badges: {} }, world: { flags: {} }, settings: {} }, RT: {}, save() {}, esc: x => String(x), qProg() {}, jingle() {}, confetti() {}, SFX: { ok() {}, bad() {} }, label: x => x.zh, speakMode: () => 'sr', course: course || 'en', lang: course && course !== 'en' ? { script: course === 'ja' ? 'kana' : course === 'zh' ? 'han' : 'latin' } : null, say: () => Promise.resolve() };
  const st = { badges: 13 };
  w.MonsterGame.init(E, {}); w.EchoHomes.init(E, w.MonsterGame, { badges: () => st.badges, name: () => 'Coco', save() {}, hud() {}, beat: 1300 });
  return { w, E, MG: w.MonsterGame, EH: w.EchoHomes, EM: w.EchoMaps, st };
}

function nodeTests() {
  console.log('—— A 不开浏览器 ——');
  const D = JSON.parse(rd('tools/homes/homes-data.json')), API = require('../homes.js'), X = world(), { MG, EH, EM, E } = X;
  // 表
  const all = API.all(), bad = [];
  Object.keys(D.wild).forEach(k => { if (JSON.stringify(D.wild[k]) !== JSON.stringify((API.WILD[k] || []).map(r => r[0]))) bad.push(k); });
  all.forEach(f => { const h = D.homes[f.id], n = D.noLines[f.id]; if (h ? h.map + ':' + h.terrain !== f.key || h.isle !== f.isle || h.level.join() !== f.lv.join() || h.opens.badges !== f.badges || h.own.lesson !== (+f.les.split('.')[0] + 1) + '.' + f.les.split('.')[1] : !n || n.badges !== f.badges || n.level.join() !== f.lv.join() || f.les) bad.push(f.id); });
  ok(all.length === 22 && Object.keys(API.WILD).length === Object.keys(D.wild).length && !bad.length, '21 家（加叶壁虎）：地图、地形、岛、等级、徽章、哪一节，都和总表一样', bad);
  const spot = all.filter(f => { const [m, h] = f.key.split(':'), mp = EM.get(m); if (!mp || mp.z + 1 !== f.isle) return true; const g = mp.grid.map(r => r.join('')).join(''); return h === 'water' ? !(mp.kind === 'under' ? g.includes(',') : /[~D]/.test(g)) : h === 'cave' ? !(mp.kind === 'cave' && g.includes(',') || g.includes(':')) : !(g.includes(',') && mp.kind !== 'cave' && mp.kind !== 'under'); }).map(f => f.id);
  ok(!spot.length, '每一家那张地图真的有那种地形，岛号对', spot);
  const gen = cp.spawnSync(process.execPath, [path.join(ROOT, 'tools/homes/build.js'), 'check'], { encoding: 'utf8' });
  ok(gen.status === 0, 'assets/homes、五种语言的界面文字是新生成的', gen.stdout);
  const hs = rd('homes.js') + rd('monsters.js') + rd('world.js') + ['es', 'pt', 'ja', 'zh-Hant', 'id'].map(l => rd('tools/i18n/' + l + '/homes.json')).join('');
  ok(!/b\.pc\.(near|full)|b\.bye\./.test(hs), '「快满了」「满了」「让它回家」一句都没接');

  // 老名单
  const now = OLD.map((r, z) => ['grass', 'cave', 'water'].map(h => MG.wildTable(z, h).map(s => s.id).join(' ')));
  ok(JSON.stringify(now) === JSON.stringify(OLD), '老名单 13 座岛 × 3 种地形，一个字没变', now.findIndex((r, z) => JSON.stringify(r) !== JSON.stringify(OLD[z])));
  ok(!all.some(f => OLD[f.isle - 1].some(r => r.split(' ').includes(f.id))), '21 家都不在自己那座岛的老名单里');
  E.S.mon.dex = Object.fromEntries(all.map(f => [f.id, 'caught']));
  ok([...Array(13).keys()].every(z => MG.areaDex(z, ['grass', 'cave', 'water']).n === OLD[z].join(' ').split(' ').filter((x, i, a) => a.indexOf(x) === i && all.some(f => f.id === x)).length), '交到新朋友：「这里的怪兽」的总数、几种不变（收齐奖励不会变成没收齐）');
  E.S.mon.dex = Object.fromEntries(OLD[0][0].split(' ').map(x => [x, 'caught']));
  const cl = MG.areaDex(0, ['grass']); ok(cl.n === cl.total && cl.sections[0].done, '老名单收齐了还是收齐');
  E.S.mon.dex = {};

  // 数着来的那张表
  {
    const row = id => ({ id }), old = [{ id: 'a', w: 30 }, { id: 'b', w: 30 }], fr = new Set(), c = fresh => ({ old, isFriend: id => fr.has(id), fresh, flyer: null });
    const play = (n, fresh, fl) => { const st = {}, out = []; for (let i = 0; i < n; i++) { const p = API.choose(st, 'k', Object.assign(c(fresh), { flyer: fl }), seeded(i)); out.push(p.kind === 'old' ? '.' : p.id); API.count(st, 'k', p); } return { s: out.join(''), st }; };
    ok(play(16, [row('X')]).s === '.X.......X......', '一种新朋友：每八次的第 2 次', play(16, [row('X')]).s);
    ok(play(16, [row('X'), row('Y')]).s === '.X...Y...X...Y..', '两种新朋友：第 2 次、第 6 次轮着来', play(16, [row('X'), row('Y')]).s);
    ok(play(24, [row('X'), row('Y'), row('Z')]).s === '.X...Y...Z...X...Y...Z..', '三种：轮着来，谁都不落下');
    fr.add('X'); ok(play(32, [row('X')]).s === '.........X...............X......', '都交到以后：隔一轮才来一次', play(32, [row('X')]).s);
    ok(play(16, [row('X'), row('Y')]).s === '.Y.......Y......', '交到一种、还剩一种：只剩第 2 次，第 6 次还给老面孔', play(16, [row('X'), row('Y')]).s);
    ok(play(16, [], 'F').s === '.......F.......F', '第 8 次是歇在这座岛上的飞行兽（现在没接，还是老面孔）'); fr.clear();
    const st = {}; for (let i = 0; i < 9; i++) API.choose(st, 'k', c([row('X')]), seeded(i)); ok(JSON.stringify(st) === '{}', '只遇到、没答题（逃跑）：不往下数');
    // 老面孔的机会：没交到的乘 3
    const o6 = MG.wildTable(0, 'grass').map(s => ({ id: s.id, w: MG.RW[s.rarity || 1] })), have = new Set(o6.slice(0, 2).map(s => s.id)), R = seeded(9), got = {}, N = 10000;
    for (let i = 0; i < N; i++) { const p = API.choose({}, 'k', { old: o6, isFriend: id => have.has(id), fresh: [] }, R); got[p.id] = (got[p.id] || 0) + 1; }
    const tot = o6.reduce((a, s) => a + s.w * (have.has(s.id) ? 1 : 3), 0), off = o6.filter(s => Math.abs(got[s.id] / N - s.w * (have.has(s.id) ? 1 : 3) / tot) > .015).map(s => [s.id, got[s.id]]);
    ok(!off.length, '老面孔：没交到的机会乘 3，交到的照旧（1 万次，差不到 1.5 个百分点）', off);
  }

  // 每座岛 1 万次：真的走 homes.js 的 next()
  const areas = {};
  EM.all().forEach(id => { const m = EM.get(id); if (!m || m.kind === 'inside') return; const g = m.grid.map(r => r.join('')).join(''), h = new Set(); if (m.kind !== 'town' && g.includes(',')) h.add(m.kind === 'under' ? 'water' : m.kind === 'cave' ? 'cave' : 'grass'); if (m.kind !== 'town' && g.includes(':')) h.add('cave'); if (/[~D]/.test(g) && m.kind !== 'under') h.add('water'); h.forEach(x => (areas[m.z] = areas[m.z] || []).push({ m, hab: x })); });
  const R = seeded(20261222), N = 10000; X.w.Math.random = R;
  let wrong = 0, sumNew = 0, minOld = 1, talks = 0, lost = []; const line = [];
  for (let z = 0; z < 13; z++) {
    E.S.world = { flags: {} }; E.S.mon.box = []; E.S.mon.team = ['x']; E.S.mon.dex = {};
    const A = areas[z], T = { old: 0, new: 0, known: 0, talk: 0 }, mine = all.filter(f => f.isle === z + 1), base = new Set(OLD[z].join(' ').split(' ').flatMap(id => { const o = [id]; for (let s = MG.species(id), k = 0; k < 2; k++) { const e = (s.evo || []).find(q => q.lv); if (!e) break; s = MG.species(e.to); o.push(s.id); } return o; }));
    let ans = 0;
    for (let i = 0; i < N; i++) {
      const land = A.filter(a => a.hab !== 'water'), wat = A.filter(a => a.hab === 'water'), L = land.length && (!wat.length || R() < .8) ? land : wat, a = L[Math.floor(R() * L.length)];
      const h = EH.next({ map: a.m, hab: a.hab, lvBonus: a.m.lvBonus || 0 });
      if (h.pages) { T.talk++; ans++; h.pages.forEach(p => p.onShow && p.onShow()); if (E.S.mon.dex[h.id] !== 'caught') wrong++; continue; }
      T[h.kind]++; const f = h.foes[0];
      if (h.kind === 'old' ? !base.has(f.sp) || !h.rand : !mine.some(q => q.id === f.sp || h.kind === 'known')) wrong++;
      if (h.kind === 'new') { const q = mine.find(x => x.id === f.sp); if (!q || f.lv < q.lv[0] || f.lv > q.lv[1]) wrong++; }
      E.S.mon.dex[f.sp] = E.S.mon.dex[f.sp] || 'seen';
      if (R() < .85) { h.onAsk(); h.onAsk(); ans++; if (R() < .3) E.S.mon.dex[f.sp] = 'caught'; }   // 85% 答过一题；其中三成收服
    }
    const n = Object.values((E.S.world.homes || {}).n || {}).reduce((a, b) => a + b, 0);
    if (n !== ans) wrong++;
    mine.forEach(f => { if (MG.areaState(f.id) !== 'caught') lost.push(f.id); });
    talks += T.talk; sumNew += T.new + T.known + T.talk; minOld = Math.min(minOld, T.old / N);
    line.push((z + 1) + ' 老 ' + (100 * T.old / N).toFixed(1) + '% 新 ' + T.new + ' 次 说话 ' + T.talk + ' 次 交到以后再来 ' + (100 * T.known / N).toFixed(1) + '%');
  }
  console.log('  ' + line.join('\n  '));
  ok(!wrong, '每座岛 1 万次：老面孔只从老名单来、新朋友等级在表里、逃跑的不算、数得一次不差', wrong);
  ok(!lost.length, '每座岛 1 万次：21 家全都交到了', lost);
  ok(minOld > .9 && sumNew / (13 * N) < .05, '老面孔一直占九成以上（最少的一座岛 ' + (100 * minOld).toFixed(1) + '%），新朋友一共 ' + (100 * sumNew / 13 / N).toFixed(1) + '%');

  // 三句：21 家 × 4 门课（公开版的听话模块）
  const TM = require('../teach/match.js'), TC = require('../teach/course.js'); const res = [];
  let cases = 0;
  for (const l of ['en', 'es', 'ja', 'zh']) {
    require('../teach/data/' + l + '.js'); const C = TC.get(l), Y = world(l), H = Y.w.ECHO_HOMES[l];
    Y.w.TeachMatch = TM; Y.w.EchoTeach = { course: C }; Y.E.teach = {};
    const doneAll = Object.fromEntries(C.lessons.map(x => [x.id, { a: 1, b: 1 }]));
    for (const f of all.filter(q => q.les)) {
      Y.E.S.teach = { done: doneAll };
      const m = Y.EH.meet(f.id, { lv: 9, third: true }), P = m.pages, sp = P.filter(p => p.kind === 'speak'), h = H.homes[f.id];
      if (P.map(p => (p.kind === 'speak' ? 'S' : 'L')).join('') !== 'LSLSLSLLL') res.push([l, f.id, 'pages', P.length]);
      const say = (i, t) => { const q = Y.EH.meet(f.id, { lv: 9, third: true }).pages.filter(p => p.kind === 'speak')[i]; cases++; return q.judge([t]).ok; };
      H.hello.forEach(g => { if (!say(0, g.t)) res.push([l, f.id, 'hello', g.t]); });
      [h.own.t].concat(h.own.also || []).forEach(t => { if (!say(1, t)) res.push([l, f.id, 'own', t]); });
      h.call.ok.forEach(t => { if (!say(2, t)) res.push([l, f.id, 'name', t]); });
      const other = Object.keys(H.homes).map(k => H.homes[k].own).find(o => o && o.c !== h.own.c && o.les.split('.')[0] !== h.own.les.split('.')[0]);
      if (say(1, other.t) || say(0, h.own.t)) res.push([l, f.id, 'wrong ok', other.t]);
      const nm = sp[2]; if (nm.judge(['banana umbrella']).ok || !nm.judge(['banana umbrella']).ok) res.push([l, f.id, 'name twice']);
      // 那一节还没上：换备用句；第 1 座岛的没有备用句（那一节上完才出来）
      Y.E.S.teach = { done: {} };
      if (f.isle > 1) { const q = Y.EH.meet(f.id, { lv: 9, third: true }).pages, b = H.backup[h.bk]; if (q[3].target !== b.say.t || q[4].en !== b.reply.t || !q[3].judge([b.say.t]).ok) res.push([l, f.id, 'backup']); if (!Y.EH.freshAt(f.key).some(x => x.id === f.id)) res.push([l, f.id, 'hidden']); }
      else { if (Y.EH.freshAt(f.key).length) res.push([l, f.id, 'too early']); Y.E.S.teach = { done: { [f.les]: { a: 1, b: 1 } } }; if (!Y.EH.freshAt(f.key).length) res.push([l, f.id, 'never']); }
    }
  }
  ok(!res.length, '21 家 × 4 门课的三句（听 ' + cases + ' 次）：该算对的都算对，说别的不算，名字第二次放过去；没上那一节换备用句，第 1 座岛的上完才出来', res.slice(0, 8));
  X.st.badges = 0; ok(!EH.freshAt('r2:grass').length && EH.freshAt('t3:water').length === 1, '徽章不够的不出来'); X.st.badges = 8;
  ok(EH.freshAt('j8:grass').map(f => f.id).join() === 'mudcake,junglefrog', '叶壁虎要 9 枚徽章'); X.st.badges = 13;
  E.S.world.homes = { n: { 'j8:grass': 1 }, c: { 'j8:grass': 2 }, met: { leafgecko: 5 } }; E.S.mon.dex = {};
  const lg = EH.next({ map: EM.get('j8'), hab: 'grass' }); ok(!lg.pages && lg.foes[0].sp === 'leafgecko' && lg.foes[0].lv === 20, '叶壁虎没有台词：见几次都照平常打');
  // 碰到新朋友就逃、一题不答：下一次先来一个老面孔，不会一直是它
  { const run = [], hit = {}; ['r0', 'j8', 'r5'].forEach(id => { E.S.world.homes = {}; E.S.mon.dex = {}; let nw = 0; for (let i = 0; i < 300; i++) { const h = EH.next({ map: EM.get(id), hab: 'grass' }); if (h.kind === 'new') nw++; else h.onAsk(); } run.push(id + ' ' + nw); hit[id] = nw; }); ok(Object.values(hit).every(n => n > 0 && n <= 100), '碰到新朋友就逃：300 次里它最多来三分之一（' + run.join('、') + '）'); E.S.world.homes = {}; }
  // 出题和对手是谁没有关系：出题的几处都不看 foe()
  const ms = rd('monsters.js').replace(/\r/g, ''), src = /E\.src\(B\.z\)|E\.src \? E\.src/.test(ms) || /revPick/.test(ms);
  ok(src && !/revPick\([^)]*foe|E\.src\([^)]*foe/.test(ms), '出题（E.src、revPick）不看对手是谁');
  ok(/wildMeet\(\{ hab: 'water'/.test(rd('world.js')) && /wildMeet\(\{ lvBonus: M\.lvBonus/.test(rd('world.js')), 'world.js：encounter() 和 fish() 都接上了');
}

// 站在地图上的家：表、格子、谁在等、说的几页、换、蛋、线索（开浏览器的在 homes-play.test.js）
function standTests() {
  console.log('—— A2 站在地图上的 ——');
  const D = JSON.parse(rd('tools/homes/homes-data.json')), API = require('../homes.js'), X = world(), { MG, EH, EM, E, w } = X;
  const all = Object.keys(API.STAND).flatMap(API.stands), by = Object.fromEntries(all.map(f => [f.id, f]));
  // 和总表不一样的格子，为什么
  const MOVED = { ferryshell: '原来那格离沙滩太远', minermole: '站到矿工旁边', sunlizard: '原来那格在训练师的视线里', moonrover: '原来那格站着科学家', bubblegum: '站到想换的人旁边', puddlenewt: '原来那格是一条窄路', steelhorn: '原来那格前面站着训练师，看不见它', jellysail: '原来那格贴着礁石，镜头被挡住', piratekit: '原来那格在石头后面，说话时看不见它', cliffkid: '原来那格南边是岩壁，说话时看不见它；也不站在高草里', autumndeer: '原来那格在山沟的角上，镜头贴着石头', lamppost: '原来那格正好在红绿灯后面', berrybug: '原来那棵树在镜头前面，会淡掉', sourberry: '原来那格画出来是山壁，没有树', summerdeer: '原来那格上面是地图边上的大树，树冠盖住它', punchbun: '原来那格前面站着厨师' }, LATER = ['cometlet'];
  const les = q => { const [a, b] = q.split('.'); return (a - 1) + '.' + b; }, off = [], want = D.order.filter(i => D.homes[i].cells && !LATER.includes(i));
  want.forEach(id => { const h = D.homes[id], f = by[id]; if (!f) { off.push([id, '没有']); return; } const c = h.cells[h.cells.length - 1], q = [];
    if (f.map !== h.map || f.isle !== h.isle || f.lv.join() !== h.level.join() || f.badges !== h.opens.badges || f.les !== les(h.own.lesson)) q.push('表');
    if (f.way !== (h.way === 'trail' ? 'stand' : h.way) || !!f.match !== (h.comes === 'match') || (f.forms || 1) !== h.grows.length + 1 || (f.give || '') !== (h.opens.give || '')) q.push('来法');
    if (!f.clue.startsWith((h.clue.afterMatch ? '!' : '') + h.clue.npc + '@' + h.clue.map)) q.push('线索');
    if ((f.x + ',' + f.y !== c.join()) !== !!MOVED[id]) q.push('格子'); if (q.length) off.push([id, q.join()]); });
  ok(!off.length && all.length === want.length, all.length + ' 家：地图、岛、等级、徽章、哪一节、怎么来、谁知道，都和总表一样（搬了 ' + Object.keys(MOVED).length + ' 家的格子；还没做的：' + LATER.join() + '）', off);
  Object.keys(D.queue).forEach(m => { const q = D.queue[m].filter(i => !LATER.includes(i) && by[i]); if (q.length && API.stands(m).map(f => f.id).join() !== q.join()) off.push([m, API.stands(m).map(f => f.id).join(), q.join()]); }); ok(!off.length, '同一张图上谁先等，和总表的先后一样', off);
  const wildC = D.order.filter(i => !D.homes[i].cells && D.homes[i].way && ['wild', 'fish'].includes(D.homes[i].way)).filter(i => API.CLUE[i] !== (D.homes[i].clue.afterMatch ? '!' : '') + D.homes[i].clue.npc + '@' + D.homes[i].clue.map);
  ok(!wildC.length && Object.keys(API.CLUE).length === 21, '走着碰到的 21 家：谁知道它在哪', wildC);

  // 格子：真的地图里走得到、不挡路、不和谁重
  const DIR = [[0, 1], [0, -1], [1, 0], [-1, 0]], bad = [], used = new Set();
  for (const f of all) {
    const m = EM.get(f.map), T = (x, y) => (m.grid[y] || [])[x] || ' ', npc = (x, y) => m.npcs.find(n => n.x === x && n.y === y), [x, y] = [f.x, f.y], er = [];
    const go = (i, j) => (EM.WALK.includes(T(i, j)) || '~DwInbOL|'.includes(T(i, j))) && !npc(i, j);   // 水上能踏浪，小树石头能弄开
    const parts = block => { const seen = {}; let k = 0; for (let j = 0; j < m.H; j++) for (let i = 0; i < m.W; i++) { if (seen[i + ',' + j] || !go(i, j) || (block && i === x && j === y)) continue; k++; const q = [[i, j]]; seen[i + ',' + j] = k; while (q.length) { const [a, b] = q.pop(); DIR.forEach(([d, e]) => { const c = a + d, h = b + e; if (seen[c + ',' + h] || !go(c, h) || (block && c === x && h === y)) return; seen[c + ',' + h] = k; q.push([c, h]); }); } } return seen; };
    const a = parts(false), b = parts(true), doors = new Set(m.warps.flatMap(v => [[0, 0], ...DIR].map(([d, e]) => b[(v.x + d) + ',' + (v.y + e)]).filter(Boolean)));
    const near = DIR.map(([d, e]) => [x + d, y + e]).filter(([i, j]) => b[i + ',' + j] && doors.has(b[i + ',' + j]) && !m.warps.some(v => v.x === i && v.y === j));
    if (!near.length) er.push('旁边站不了人');
    const to = {}; Object.keys(a).forEach(k => { if (k !== x + ',' + y) (to[a[k]] = to[a[k]] || new Set()).add(b[k]); }); if (Object.values(to).some(q => q.size > 1)) er.push('挡路');
    if (npc(x, y)) er.push('站着人'); if (used.has(f.map + x + ',' + y)) er.push('两家一格'); used.add(f.map + x + ',' + y);
    if (m.warps.some(v => Math.abs(v.x - x) + Math.abs(v.y - y) < 1) || [].concat(m.picks || [], m.hidden || [], m.signs || [], m.boulders || [], m.gates || []).some(q => q.x === x && q.y === y)) er.push('门、道具、牌子');
    m.npcs.filter(n => n.sight && n.role === 'trainer').forEach(n => { const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[n.home] || [0, 0]; for (let s = 1; s <= n.sight; s++) if (n.x + d[0] * s === x && n.y + d[1] * s === y) er.push('在训练师的视线里'); });
    if (f.way === 'swap') { const n = f.clue.split(' ').map(k => k.split('@')).map(([id, mp]) => mp === m.id && m.npcs.find(q => String(q.id) === id)).find(Boolean); if (!n || Math.hypot(n.x - x, n.y - y) > 2.3) er.push('离想换的人太远'); }
    if (er.length) bad.push([f.id, f.map, x, y, T(x, y), er.join()]);
  }
  ok(!bad.length, all.length + ' 家的格子：旁边站得了人（从入口走得到，水里的踏浪到）、不挡路、不和人 / 门 / 道具 / 牌子重、不在训练师视线里', bad);
  const who = [];
  Object.entries(Object.assign({}, API.CLUE, Object.fromEntries(all.map(f => [f.id, f.clue])), { egg: API.EGGS.who })).forEach(([id, c]) => c.split(' ').forEach(k => { const [n, m] = k.replace('!', '').split('@'), q = EM.get(m) && EM.get(m).npcs.find(z => String(z.id) === n); if (!q || q.mon) who.push([id, k]); else if (k[0] === '!' && !['trainer', 'leader'].includes(q.role)) who.push([id, k, q.role]); }));
  ok(!who.length, '每条线索都有真的站在那张地图上的人来说', who);

  // 道具、地上的小东西不摆到它家：不管它在不在，摆法都一样
  { w.THREE = require('../vendor/three.min.js'); w.document = { createElement: () => ({ getContext: () => null }), getElementById: () => null, addEventListener() {} };
    vm.runInContext(rd('props3d.js'), w, { filename: 'props3d.js' }); vm.runInContext(rd('finds.js'), w, { filename: 'finds.js' });
    const P3 = w.EchoProps3D, F = w.EchoFinds, on = [], moved = [];
    Object.keys(API.STAND).forEach(id => { const m = EM.get(id); if (!['town', 'route'].includes(m.kind)) return; const pl = JSON.stringify(P3.plan(m)); 
      P3.plan(m).forEach(p => API.cells(id).forEach(c => { if ((p.cells || []).includes(c.x + ',' + c.y)) on.push([id, p.kind, c.x, c.y]); }));
      if (F && F.spots) F.spots(m).forEach(q => { if (API.cells(id).some(c => c.x === Math.floor(q.x) && c.y === Math.floor(q.y))) on.push([id, 'find', q.x, q.y]); });
      m.npcs.push({ id: 'hm-x', hm: {}, temp: true, x: API.cells(id)[0].x, y: API.cells(id)[0].y }); if (JSON.stringify(P3.plan(m)) !== pl) moved.push(id); m.npcs.pop(); });
    ok(!on.length && !moved.length, '小道具、地上的小东西都让开它的家；它在不在，别的东西摆得一样', { on: on.slice(0, 6), moved });
  }

  // 谁在等（纯算）
  const t10 = API.stands('t10'), W = (fr, rec, walk, op) => API.waiting('t10', { open: f => (op ? op.includes(f.id) : true), isFriend: id => fr.includes(id), rec: id => rec[id], walk }).map(f => f.id).join();
  ok(W([], {}, 0) === 'spoonmouse,pepperpop' && W(['spoonmouse'], {}, 0) === 'pepperpop,medalcub' && W([], {}, 0, ['medalcub']) === 'medalcub', '一张图最多两家在等，照先后补上', t10.map(f => f.id));
  const three = ['spoonmouse', 'pepperpop', 'medalcub'];
  ok(W(three, { spoonmouse: [0, 1, 100] }, 399) === '' || W(three, { spoonmouse: [0, 1, 100] }, 399) === 'medalcub', '跟来以后不到 300 步：不来');
  ok(W(three, { spoonmouse: [0, 1, 100], medalcub: [0, 2, 0] }, 400) === 'spoonmouse' && W(three, { spoonmouse: [0, 2, 0], medalcub: [0, 2, 0] }, 9999) === '', '走够 300 步，会长大的那一家来兄弟；两个样子的最多来两次；不会长大的不再来');

  // 打开的条件：徽章、第 1 座岛要上完课、先是谁的朋友、冠军、帮过谁
  const st = X.st, on = id => EH._.open(by[id]); st.badges = 0; E.teach = {}; E.S.teach = { done: {} };
  ok(all.filter(f => on(f.id)).every(f => f.isle > 1 && !f.badges), '一枚徽章都没有、一节课没上：第 1 座岛的一只都不来，要徽章的都不来');
  ok(['shyshell', 'inkpot'].every(id => !on(id)) && (E.S.teach.done = { '0.1': { a: 1, b: 1 } }, ['shyshell', 'inkpot'].every(on)) && !on('anchorpup'), '第 1 座岛：上完教它那一句的课才来');
  st.badges = 13; E.S.teach = { done: {} }; ok(!on('gloryhorn') && !on('moonrabbit') && !on('springdeer') && (st.badges = 4, !on('tinbot')), '荣角、月兔、春鹿、豆罐：还要别的条件'); st.badges = 13;
  E.S.world.flags = { 's:champion': true, 'q:q4-maths': true }; E.S.mon.dex = { mooncake: 'caught', autumndeer: 'caught', summerdeer: 'caught' }; const sp1 = on('springdeer'); E.S.mon.dex.winterdeer = 'caught';
  ok(on('gloryhorn') && on('moonrabbit') && !sp1 && on('springdeer') && (st.badges = 3, on('tinbot')), '条件到了就来：三只鹿都是朋友了，春鹿才来'); st.badges = 13; E.S.mon.dex = {}; E.S.world = { flags: {} }; delete E.teach;
  const never = all.filter(f => { E.S.world.flags = { 's:champion': true, 'q:q4-maths': true, 'q:q10-order': true, 's:c6grunt': 1 }; E.S.mon.dex = Object.fromEntries((f.friends || []).map(i => [i, 'caught'])); return !on(f.id); }); ok(!never.length, '拿齐徽章、当上冠军以后，' + all.length + ' 家都来得了', never.map(f => f.id));
  E.S.world.flags = {}; const bell0 = on('towerbell'); E.S.world.flags = { 's:c6grunt': 1 }; ok(!bell0 && on('towerbell'), '钟楼里：团员那场戏演完，塔铃才站出来');
  // 一家一家交过去，每张图都轮得完
  { const fr = new Set(), stuck = []; Object.keys(API.STAND).forEach(m => { for (let k = 0; k < 9; k++) { const q = API.waiting(m, { open: () => true, isFriend: i => fr.has(i), rec: () => [0, 9, 0], walk: 0 }); if (q.length > 2) stuck.push(m); if (!q.length) break; fr.add(q[0].id); } if (API.stands(m).some(f => !fr.has(f.id))) stuck.push(m); }); ok(!stuck.length, '每张图上的几家，一家一家都轮得到', stuck); }
  E.S.mon.dex = {}; E.S.world = { flags: {} };

  // 放上地图：每次进来重新放，不会越放越多
  E.S.mon.box = [{ uid: 'x', sp: 'emberpup', lv: 5 }];
  { const m = EM.get('t10'), n0 = m.npcs.length; EH.place(m); const a = m.npcs.filter(n => n.hm); m.npcs = m.npcs.filter(n => !n.temp); EH.place(m); const b = m.npcs.filter(n => n.hm); m.npcs = m.npcs.filter(n => !n.temp);
    ok(a.length === 2 && b.length === 2 && m.npcs.length === n0 && a[0].mon === 'spoonmouse' && a[0].x === 1 && a[0].y === 19, '进地图放两只，出去再进来还是两只', a.map(n => n.id));
    E.S.mon.box = []; const z = EM.get('r1'); EH.place(z); ok(!z.npcs.some(n => n.hm), '还没有自己的伙伴（开场）：谁都不出来'); E.S.mon.box = [{ uid: 'x', sp: 'emberpup', lv: 5 }];
    const h = EM.get('r1'); EH.place(h); const f = h.npcs.find(n => n.hm && n.hm.id === 'maplefrog'); h.npcs = h.npcs.filter(n => !n.temp); ok(f && !f.mon && f.bare && f.e === '🍁', '藏着的：没有身子，只有一个泡泡'); }

  // 每一家 × 4 门课：三句、比一场、第三次、备用句、换
  const TM = require('../teach/match.js'), TC = require('../teach/course.js'), res = []; let cases = 0;
  for (const l of ['en', 'es', 'ja', 'zh']) {
    require('../teach/data/' + l + '.js'); const C = TC.get(l), Y = world(l), H = Y.w.ECHO_HOMES[l]; Y.w.TeachMatch = TM; Y.w.EchoTeach = { course: C }; Y.E.teach = {};
    const doneAll = Object.fromEntries(C.lessons.map(x => [x.id, { a: 1, b: 1 }]));
    for (const f of all) {
      Y.E.S.teach = { done: doneAll }; const h = H.homes[f.id], L = h.lines, need = ['CLUE'].concat(f.way === 'swap' ? ['SWAP_ASK', 'SWAP_NONE', 'SWAP_THANKS', 'BYE', 'REPLY2', 'YES'] : ['REPLY1', 'REPLY2', 'REPLY3', 'YES'], f.match ? ['MATCH', 'WAIT'] : [], f.way === 'shake' ? ['INSIDE', 'OUT'] : []);
      const no = need.filter(k => !L[k] || !L[k].t); if (no.length) res.push([l, f.id, '缺', no.join()]);
      if (!h.own || !h.own.t || !h.nm) { res.push([l, f.id, '没有那一句']); continue; }
      if (f.way === 'swap') continue;
      const kinds = P => P.map(p => ({ speak: 'S', choice: 'C' }[p.kind] || 'L')).join(''), m1 = Y.EH._.three({ hm: f }, f);
      if (!/^L?SLSLSL/.test(kinds(m1)) || (f.match ? !/C$/.test(kinds(m1)) : !/LL$/.test(kinds(m1)))) res.push([l, f.id, kinds(m1)]);
      const S = m1.filter(p => p.kind === 'speak'), again = i => Y.EH._.three({ hm: f }, f).filter(p => p.kind === 'speak')[i];
      [h.own.t].concat(h.own.also || []).forEach(t => { cases++; if (!again(1).judge([t.replace('{ME}', 'Coco')]).ok) res.push([l, f.id, 'own', t]); }); h.call.ok.forEach(t => { cases++; if (!again(2).judge([t]).ok) res.push([l, f.id, 'name', t]); });
      if (S[1].judge(['xyz qwerty']).ok) res.push([l, f.id, '乱说也算']);
      if (f.match) { const n = { hm: f }; Y.E.S.world.homes = { at: { [f.id]: [2, 0, 0] } }; const m3 = Y.EH._.three(n, f); if (!/LL$/.test(kinds(m3))) res.push([l, f.id, '第三次还要比', kinds(m3)]); Y.E.S.world.homes = {}; }
      if (f.isle > 1) { Y.E.S.teach = { done: {} }; const q = Y.EH._.three({ hm: f }, f).filter(p => p.kind === 'speak')[1], b = H.backup[h.bk]; if (!b || q.target !== b.say.t || !q.judge([b.say.t]).ok) res.push([l, f.id, '备用句']); }
    }
    API.EGGS.ids.forEach(id => { Y.E.S.teach = { done: doneAll }; Y.E.S.world.homes = { egg: { [id]: 'u9' } }; const P = Y.EH.born({ hatch: 'u9' }); if (!P || P.filter(p => p.kind === 'speak').length !== 3 || Y.E.S.world.homes.egg[id] !== 1) res.push([l, id, '蛋']);
      Y.E.S.teach = { done: {} }; Y.E.S.world.homes = { egg: { [id]: 'u9' } }; const Q = Y.EH.born({ hatch: 'u9' }); if (!Q || Q.filter(p => p.kind === 'speak').length !== 2) res.push([l, id, '蛋（那一节没上）']); if (Y.EH.born({ hatch: 'zz' })) res.push([l, id, '别的蛋也说']); });
  }
  ok(!res.length, all.length + ' 家 × 4 门课：该有的句子都有，三句听得对（' + cases + ' 次），四、五星说完比一场、第三次不比，没上那一节换备用句；蛋孵出来说三句', res.slice(0, 8));

  // 换：最后一只不换，队伍里、幼儿园的、起过名字的、稀有色的不能去
  { const fam = EH._.family('dustmole'), L = [{ uid: 'a', sp: 'dustmole' }, { uid: 'b', sp: 'dustmole' }, { uid: 'c', sp: 'dustmole', nick: '土土' }, { uid: 'd', sp: 'dustmole', shiny: true }, { uid: 'e', sp: 'dustmole' }, { uid: 'f', sp: 'owlet' }, { uid: 'g', sp: 'dustmole', egg: true }], r = API.swapRows(L, fam, ['a'], ['e']);
    ok(r.n === 5 && r.rows.map(q => q.m.uid + (q.why ? ':' + q.why : '')).join() === 'a:team,b,c:name,d:stay,e:day' && fam.has((MG.species('dustmole').evo || [{}])[0].to || 'dustmole'), '换一换：谁能去、谁不能去，各有各的原因；长大了的也算这一家', r.rows.map(q => [q.m.uid, q.why])); }
  // 蛋：第 4、第 8 枚徽章；选过的那只不给
  E.S.mon.dex = { emberpup: 'caught' }; E.S.world = { flags: {} }; X.st.badges = 3; const e0 = EH._.eggDue(); X.st.badges = 4; const e1 = EH._.eggDue(); E.S.world.homes = { egg: { bubbly: 'u1' } }; const e2 = EH._.eggDue(); X.st.badges = 8; const e3 = EH._.eggDue(); E.S.world.homes.egg.sprouty = 'u2'; const e4 = EH._.eggDue(); X.st.badges = 13;
  ok(e0 === '' && e1 === 'bubbly' && e2 === '' && e3 === 'sprouty' && e4 === '', '蛋：选了小火苗，第 4 枚徽章给一个、第 8 枚给另一个，一共两个', [e0, e1, e2, e3, e4]);
  // 队伍满了：蛋先放在箱子里，说一声
  { const show = n => { let P = null; E.S.mon.dex = { emberpup: 'caught' }; E.S.world = { flags: {} }; E.S.mon.team = Array(n).fill('x'); X.st.badges = 4; const m = EM.get('t0'), q = m.npcs.find(z => String(z.id) === '1');
      EH.init(E, MG, { badges: () => 4, name: () => 'Coco', save() {}, hud() {}, beat: 1, shown: () => true, who: () => ({ name: 'P' }), idle: () => true, map: () => m, talk: pg => { P = pg; } }); const mk = EH.mark(q, m); EH.talkTo(q, m); return [P && P[P.length - 1].ui, mk]; };
    const a = show(5), b = show(6); ok(a[0] === 'w.mt.egg.got' && b[0] === 'w.mt.egg.got w.mt.box' && a[1] === '🥚', '博士给蛋：头上有泡泡；队伍满了就说它在箱子里', [a, b]); E.S.mon.team = ['x']; X.st.badges = 13; EH.init(E, MG, { badges: () => X.st.badges, name: () => 'Coco', save() {}, hud() {}, beat: 1300 }); }
  // 手册「在哪里」
  ok(all.every(f => EH.where(f.id).some(q => q.map === f.map && q.how)), '手册的「在哪里」查得到每一家'); E.S.mon.dex = {}; E.S.world = { flags: {} };
}

// 家庭版（照游戏原来的打分）；每一页都填好了空格；几点说哪一句；线索不打断和岛民聊天
function moreTests() {
  console.log('—— A3 家庭版、空格、打招呼、线索 ——');
  const UIS = ['zh', 'zh-Hant', 'en', 'es', 'pt', 'ja', 'id'], bad = [], raw = []; let n = 0, pages = 0;
  const src = rd('game.js'), en = new Function('const range=n=>Array.from({length:n},(_,i)=>i);const LANG=null;' + src.slice(src.indexOf("const ONES = ['zero'"), src.indexOf('function bestScore(target, alts)')) + ';return scoreSpeech;')();
  const Lg = require('../lang.js'); ['es', 'ja', 'zh'].forEach(l => require('../lang-' + l + '.js'));
  const hi = {};
  for (const l of ['en', 'es', 'ja', 'zh']) {
    let ui = 'zh'; const Y = world(l, { lang: () => ui, t: k => k, h: k => k, add() {} }), D = Y.w.ECHO_HOMES[l], score = l === 'en' ? en : (a, b) => Lg.get(l).score(a, b);
    Y.E.bestScore = (t, alts) => alts.reduce((b, a) => { const r = score(t, a); return !b || r.score > b.score ? Object.assign({ heard: a }, r) : b; }, null);
    Y.E.S.mon.box = [{ uid: 'x', sp: 'emberpup', lv: 5 }]; Y.MG.lead = () => Y.E.S.mon.box[0];
    const fill = t => t.replace('{ME}', 'Coco').replace('{LEAD}', Y.MG.nm(Y.E.S.mon.box[0])).replace('{CITY}', { en: 'Sydney', es: 'Sídney', ja: 'シドニー', zh: '悉尼' }[l]);
    for (const id of Object.keys(D.homes)) {
      const h = D.homes[id]; if (!h.own) continue;
      for (ui of UIS) { const M = Y.EH.meet(id, { lv: 9, third: true }); if (!M) { bad.push([l, id, 'meet']); continue; } M.pages.forEach(p => { pages++; ['en', 'target', 'mean', 'gl', 'sayT', 'enHTML', 'sayHTML'].forEach(k => { if (/\{[A-Z]/.test(p[k] || '')) raw.push([l, ui, id, k, p[k]]); }); if (p.kind === 'speak') { const T = p.fail()[0]; if (/\{[A-Z]/.test(T.en + T.enHTML)) raw.push([l, ui, id, 'tap', T.en]); Y.EH._.quiet(false); } }); }
      ui = 'zh'; const sp = i => Y.EH.meet(id, { lv: 9, third: true }).pages.filter(p => p.kind === 'speak')[i];
      [[1, h.own.t], [2, h.call.ok[0]], [0, D.hello[0].t]].forEach(([i, t]) => { n++; const r = sp(i).judge([fill(t)]); if (!r.ok) bad.push([l, id, i, fill(t)]); });
      if ((l === 'ja' || l === 'zh') && /\{ME/.test(h.own.t) && !sp(1).judge([l === 'zh' ? '我叫可可' : 'ココです']).ok) bad.push([l, id, '名字写成汉字、假名']);
      if (sp(1).judge(['banana umbrella']).ok) bad.push([l, id, '乱说也算']);
    }
    Y.E.teach = {}; Y.E.S.teach = { done: { '0.3': { a: 1, b: 1 } } }; hi[l] = [3, 6, 12, 15, 18, 20, 23].map(h => Y.EH._.greeting(D, h).c.replace('greet.', '')).join(' '); delete Y.E.teach;
    if (l === 'en') {   // 聊天开着：线索等着；关了以后安静一会儿才说
      let told = 0, open = true, use = true; const m = Y.EM.get('t5'), q = m.npcs.find(z => String(z.id) === '6'); Y.w.EchoTalk = { isOpen: () => open }; Y.w.TeachErrand = { busy: () => use }; Y.w.performance = { now: () => 1000 };
      Y.EH.init(Y.E, Y.MG, { badges: () => 13, name: () => 'Coco', save() {}, hud() {}, beat: 1, shown: () => true, who: () => ({ name: 'P' }), idle: () => true, map: () => m, look() {}, beaten: () => true, talk: () => { told++; } });
      const took = Y.EH.talkTo(q, m), at = [q.x, q.y + 1], T = (t, idle) => { Y.EH.tick(t, m, at, idle); return told; };
      const s = [T(1100, false), T(1500, true), T(9000, true), (open = false, T(9050, true)), T(9500, true), (use = false, T(9510, true)), T(9880, true)]; ok(took === false && s.join() === '0,0,0,0,0,0,1', '线索：对话框关了还要安静一小会儿；和岛民用英语聊着、「去用一下」正演着的时候不冒出来，完了再说', s);
    }
  }
  ok(!bad.length, '家庭版：每一家 × 4 门课，打招呼、它那一句、它的名字都听得对（' + n + ' 次），乱说不算', bad.slice(0, 8));
  ok(!raw.length, '每一家 × 4 门课 × 7 种界面语言：画面上、念出来的都没有没填的 {空格}（' + pages + ' 页）', raw.slice(0, 6));
  ok(hi.es === 'hello morning hello evening evening hello hello' && hi.en === 'evening morning hello hello evening evening evening' && hi.ja === hi.en && hi.zh === hi.en, '几点教哪一句：西语的「Buenas tardes.」只在下午到天黑前（13–19 点），夜里说 Hola', hi);
}

async function browserTests(only) {
  console.log('—— B 浏览器 ——');
  const H = require('./helpers'), t = await H.open({ audit: false }), { p, W } = t; let base = null;
  const chk = t.check; t.check = (c, m, x) => chk(c, m + (c || x === undefined ? '' : '  —— ' + JSON.stringify(x).slice(0, 700)));
  try {
    // ---- 箱子（走网址，图才出得来）
    base = await require('../tools/look/lib').serve();
    await p.goto(base.base + '/index.html');
    const team6 = [['tidalfin', 60], ['flamewolf', 60], ['emberpup', 12], ['sprouty', 9], ['bubbly', 20], ['songlet', 9]];
    await t.save({ team: team6 });
    const got = await p.evaluate(() => {
      const E = EchoWorld._debug().E, m = E.S.mon, L = DEX.main.filter(s => !s.legend);
      for (let i = 0; i < 480; i++) { const s = L[(i * 7) % L.length]; m.box.push({ uid: 'b' + i, sp: s.id, lv: 3 + (i * 13) % 60, xp: 0, bx: Math.floor(i / 48) }); }
      const ms = []; for (let k = 0; k < 5; k++) { const t0 = performance.now(); MonsterGame.pcSheet(); document.querySelector('#sheet').offsetHeight; ms.push(performance.now() - t0); }
      return { ms: ms.sort((a, b) => a - b)[2], n: document.querySelectorAll('#sheet .pc-i').length, all: document.querySelectorAll('#sheet *').length, lazy: [...document.querySelectorAll('#sheet .pc-i img')].filter(i => i.loading !== 'lazy').length, h: document.querySelector('#sheet').innerText };
    });
    t.check(got.n === 54 && got.all < 900 && !got.lazy, '480 只：打开只画 6 只队伍 + 这一箱 48 只（' + got.n + ' 张小图、' + got.all + ' 个元素），图都是滚到才读');
    t.check(got.ms < 250, '480 只：打开要 ' + got.ms.toFixed(0) + ' 毫秒（这台电脑；上限 250）');
    t.check(!/满|\d+\s*\/\s*48|放回|回家/.test(got.h), '页面上没有「满了」、没有「几 / 48」、没有「放它回家」');
    const uid = await p.evaluate(() => [...document.querySelectorAll('#pc-grid .pc-i')][2].dataset.u);
    await p.click('#pc-grid .pc-i[data-u="' + uid + '"]'); await W(150);
    t.check(await p.$$eval('#pc-pick button', b => b.length) >= 2, '点一下小图，下面才出来按钮');
    await p.click('#pc-pick [data-act=mJoin]'); await W(150);
    const sw = await p.$$('#pc-pick [data-act=mSwap]'); t.check(sw.length === 6, '队伍 6 只了：问和谁换，不说「满了」（' + sw.length + ' 只可以挑）');
    await sw[5].click(); await W(150);
    const s1 = await p.evaluate(u => { const m = EchoWorld._debug().E.S.mon; return { inTeam: m.team.includes(u), n: m.team.length, box: m.box.length, out: m.box.find(x => x.uid === 'u5').bx }; }, uid);
    t.check(s1.inTeam && s1.n === 6 && s1.box === 486 && s1.out === 0, '换进来了：队伍还是 6 只，一只没少，换出去的进了这一箱', s1);
    await p.click('#sheet [data-act=mPcFind]'); await W(200);
    const kinds = await p.$$eval('#sheet [data-act=mPcType]', b => b.map(x => x.dataset.k)), c0 = await p.$$eval('#pc-grid .pc-i', b => b.length);
    await p.click('#sheet [data-act=mPcType][data-k=water]'); await W(200);
    const wat = await p.evaluate(() => [...document.querySelectorAll('#pc-grid .pc-i')].filter(b => !DEX.byId[EchoWorld._debug().E.S.mon.box.find(x => x.uid === b.dataset.u).sp].types.includes('water')).length);
    t.check(kinds.length > 10 && kinds.includes('two') && c0 === 48 && wat === 0, '找一找：按属性从十个箱子里挑（先画 48 张），挑「水」出来的都是水', { kinds: kinds.length, c0, wat });
    await p.click('#sheet [data-act=mPcType][data-k=two]'); await W(200);
    t.check(await p.evaluate(() => { const m = EchoWorld._debug().E.S.mon.box, n = {}; m.forEach(x => { n[x.sp] = (n[x.sp] || 0) + 1; }); const l = [...document.querySelectorAll('#pc-grid .pc-i')]; return l.length > 1 && l.every(b => n[m.find(x => x.uid === b.dataset.u).sp] > 1); }), '找一找：不止一只的');
    await p.click('#sheet [data-act=mPcFind]'); await W(150);
    // 十箱都放了 48 只：再来的进最少的那一箱，什么话都不说
    const over = await p.evaluate(() => {
      const E = EchoWorld._debug().E, m = E.S.mon, box = k => m.box.filter(x => !m.team.includes(x.uid) && (x.bx || 0) === k).length, L = DEX.main.filter(s => !s.legend);
      for (let i = m.box.length - 6; i < 480; i++) m.box.push({ uid: 'c' + i, sp: L[i % L.length].id, lv: 5, xp: 0, bx: 0 });
      m.box.filter(x => !m.team.includes(x.uid)).forEach((x, i) => { x.bx = i % 10; }); m.box.filter(x => !m.team.includes(x.uid) && x.bx === 7).slice(0, 1).forEach(x => { x.bx = 2; });
      const said = [], was = E.toast; E.toast = x => said.push(x); const at = [];
      for (let k = 0; k < 12; k++) { const x = MonsterGame.join('pondlet', 9); at.push(x.bx); } E.toast = was;
      m.pendingNick = []; return { at, said, n: [...Array(10).keys()].map(box) };
    });
    t.check(over.at[0] === 7 && new Set(over.at.slice(1, 10)).size >= 8 && !over.said.length && over.n.reduce((a, b) => a + b, 0) === 492, '十箱都有 48 只：再来的 12 只进最少的那一箱，一句话不说，一只不丢', over);
    // 老存档：一箱 24 只；还有一箱多出来的
    const old = await p.evaluate(() => {
      const E = EchoWorld._debug().E, m = E.S.mon, L = DEX.main.filter(s => !s.legend); m.box = m.box.filter(x => m.team.includes(x.uid)); m.pcBox = 9; m.pcSort = 'lv';
      for (let i = 0; i < 260; i++) m.box.push({ uid: 'o' + i, sp: L[i % L.length].id, lv: 5, xp: 0, bx: Math.min(9, Math.floor(i / 24)) }); delete m.box[8].bx;
      E.save(); return m.box.length;
    });
    await p.reload(); await W(500); await p.click('[data-act=wEnter]'); await W(900);
    const od = await p.evaluate(() => { const m = EchoWorld._debug().E.S.mon, seen = new Set(); for (let k = 0; k < 10; k++) { MonsterGame.pcSheet(k); document.querySelectorAll('#pc-grid .pc-i').forEach(b => seen.add(b.dataset.u)); } return { n: m.box.length, seen: seen.size, team: m.team.length }; });
    t.check(od.n === old && od.seen === old - 6 && od.team === 6, '老存档（一箱 24 只、最后一箱 44 只、有一只没写箱号）：一只不少，十个箱子里都看得见', od);
    // 幼儿园：等级到了，接回来就是长大的样子
    const dc = await p.evaluate(() => {
      const E = EchoWorld._debug().E, m = E.S.mon, two = DEX.list.find(s => (s.evo || []).some(e => e.lv) && (DEX.byId[s.evo.find(e => e.lv).to].evo || []).some(e => e.lv)), a = two.evo.find(e => e.lv), b = DEX.byId[a.to].evo.find(e => e.lv);
      const one = lv => { m.day = { mons: [{ uid: 'd1', sp: two.id, lv: 5, xp: 0, moves: undefined }], steps: (lv - 5) * 100, egg: false }; m.box = m.box.filter(x => x.uid !== 'd1'); m.team = m.team.filter(x => x !== 'd1'); MonsterGame.daycareSheet ? MonsterGame.daycareSheet() : 0; document.querySelector('#modal').hidden || 0; const b2 = document.createElement('button'); b2.dataset.act = 'mDayTake'; b2.dataset.i = 0; document.body.appendChild(b2); b2.click(); b2.remove(); const x = m.box.find(q => q.uid === 'd1'); return x && [x.sp, x.lv]; };
      return { r: [one(a.lv - 1), one(a.lv), one(Math.min(100, b.lv + 1))], want: [two.id, a.to, b.to], dex: [a.to, b.to].map(i => m.dex[i]) };
    });
    t.check(dc.r.every((x, i) => x && x[0] === dc.want[i]) && dc.dex.every(x => x === 'caught'), '幼儿园：没到等级还是小的，到了就长大，等级够长两段就长两段，手册点亮', dc);
    await p.evaluate(() => { const m = document.querySelector('#modal'); if (!m.hidden) { const c = document.querySelector('#sheet [data-act=close]'); if (c) c.click(); } });

    // ---- 走着碰到：真的走 encounter() / fish()
    const go = async (map, badges, homes, team) => {
      await t.save({ map, badges: Object.fromEntries([...Array(badges).keys()].map(i => [i, 1])), team: team || [['tidalfin', 60], ['flamewolf', 60]], x: -1, y: -1, arrive: 'start' });
      await p.evaluate(async h => { const d = EchoWorld._debug(); if (h) d.E.S.world.homes = h; await EchoHomes.load(); d.E.speakMode = () => 'sr'; window.__n = 0; d.E.recognize = async (...a) => { window.__args = a.map(x => (typeof x === 'function' ? 'fn' : JSON.stringify(x))); window.__n++; return { alts: window.__heard || [] }; }; }, homes);
    };
    const foe = () => p.evaluate(() => { const B = MonsterGame._b(); return B && { sp: B.foes[0].sp, lv: B.foes[0].lv, rand: !!B.rand }; });
    const flee = async () => { await p.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'bEnd'; document.body.appendChild(b); b.click(); b.remove(); }); await W(700); };
    const waitB = async () => { for (let i = 0; i < 60; i++) { if (await foe() && await p.$('#b-panel [data-act=bMove]')) return true; await W(150); } return false; };
    const homes = () => p.evaluate(() => JSON.parse(JSON.stringify(EchoWorld._debug().E.S.world.homes || null)));
    await go('r2', 3, null);
    const key = 'r2:grass', id = await p.evaluate(k => EchoHomes.freshAt(k)[0].id, key);
    await p.evaluate(() => { const d = EchoWorld._debug(); d.M.hab = 'grass'; d.encounter(); }); await waitB();
    const f1 = await foe(); await flee(); const h1 = await homes();
    t.check(f1 && f1.rand && !((h1 || {}).n || {})[key], '第 1 次是老面孔；没答题就走，不算一次', { f1, h1 });
    const answer = async () => { await p.evaluate(() => { const B = MonsterGame._b(); B.foes[0].hp = 1; EchoWorld._debug().E.speakMode = () => 'self'; }); const r = await t.fight(); for (let i = 0; i < 8 && await t.modal(); i++); await p.evaluate(() => { EchoWorld._debug().E.speakMode = () => 'sr'; }); return r; };
    await p.evaluate(() => EchoWorld._debug().encounter()); await waitB(); await answer(); const h2 = await homes();
    t.check(((h2 || {}).n || {})[key] === 1, '答过题打完：算一次', h2);
    await p.evaluate(() => EchoWorld._debug().encounter()); await waitB(); const f2 = await foe(); await answer(); const h3 = await homes();
    t.check(f2 && f2.sp === id && h3.n[key] === 2 && h3.met[id] === 1, '第 2 次是新朋友（' + id + '），记下见过一次', { f2, h3 });
    // 第三次：不打，说三句
    await p.evaluate(([k, id]) => { const h = EchoWorld._debug().E.S.world.homes; h.n[k] = 9; h.met[id] = 2; delete EchoWorld._debug().E.S.mon.dex[id]; h.c = h.c || {}; h.c[k] = 0; EchoWorld._debug().encounter(); }, [key, id]);
    await W(300);
    const pgs = await p.evaluate(() => { const d = EchoWorld._debug().dlg; return d && d.pages.map(x => (x.kind === 'speak' ? 'S' : 'L')).join(''); });
    t.check(pgs === 'LSLSLSLLL' && !await foe(), '第三次碰到：不打，说三句（' + pgs + '）');
    const cur = () => p.evaluate(() => { const d = EchoWorld._debug().dlg, g = d && d.pages[d.i]; return g ? { i: d.i, n: d.pages.length, kind: g.kind || '', target: g.target } : null; });
    const hear = async x => { await p.evaluate(x => { window.__heard = [x]; document.querySelector('#w-mic').click(); }, x); await W(350); };
    const hint = () => p.evaluate(() => (document.querySelector('#w-hint') || {}).textContent || '');
    const seen = []; let wrongStay = true, noAns = true, beat = true;
    for (let g = 0; g < 40; g++) {
      await t.typed(); const c = await cur(); if (!c) break;
      if (c.kind !== 'speak') { await t.A(); continue; }
      if (!seen.length) { await hear('completely different words'); const c2 = await cur(); wrongStay = !!c2 && c2.i === c.i; }
      const at = c.i; await hear(c.target); if (await p.evaluate(() => (window.__args || []).some(a => a !== 'fn' && a !== 'null' && a !== undefined && /[A-Za-z]{2,} ?[A-Za-z]*[.!?]/.test(a)))) noAns = false;
      const now = await cur(); beat = beat && !!now && now.i === at && /说对了|听见了/.test(await hint());
      seen.push(c.target); await W(1500);
    }
    await W(600);
    const e3 = await p.evaluate(id => { const S = EchoWorld._debug().E.S; return { mon: S.mon.box.filter(x => x.sp === id).map(x => x.lv), dex: S.mon.dex[id], met: S.world.homes.met[id], n: S.world.homes.n, wrong: (S.wrong || []).length }; }, id);
    t.check(seen.length === 3 && wrongStay && beat, '三句都真的在听：说错留在这一页，说对先停一拍「说对了」再换页', { seen, wrongStay, beat });
    t.check(noAns, '识别的时候不告诉它答案');
    t.check(e3.mon.length === 1 && e3.dex === 'caught' && e3.met === 3 && e3.n[key] === 10, '说完三句它跟你走：进队伍、手册点亮、算一次', e3);
    // 不方便说：点意思，一样来
    await go('t3', 13, { n: { 't3:water': 1 }, c: {}, met: { pondlet: 2 } });
    await p.evaluate(() => { EchoWorld._debug().encounter; const h = EchoHomes.next({ map: EchoWorld._debug().M, hab: 'water', lvBonus: 0 }); if (h.pages) EchoWorld._debug().talk(h.pages, h.done); });
    let taps = 0;
    for (let g = 0; g < 40; g++) {
      await t.typed(); const c = await cur(); if (!c) break;
      if (c.kind === 'speak') { await p.click('#w-skip'); await W(300); continue; }
      if (c.kind === 'custom') { taps++; for (let k = 0; k < 3; k++) { if (await p.$('.hm-opts .right')) break; const o = await p.$('[data-hm="' + k + '"]:not([disabled])'); if (o) await o.click(); await W(120); } await W(1500); continue; }
      await t.A();
    }
    const q = await p.evaluate(() => ({ n: window.__n, sp: EchoWorld._debug().E.S.mon.box.map(x => x.sp) }));
    t.check(taps === 3 && q.n === 0 && q.sp.includes('pondlet'), '「现在不方便说」：三句都改成点意思，话筒一次没开，它一样跟你走', { taps, q });
    // 钓鱼
    await go('t3', 13, { n: { 't3:water': 1 }, c: {}, met: {} });
    await p.evaluate(() => EchoWorld._debug().fish());
    for (let i = 0; i < 40 && !(await p.$('#fish-opts .opt')); i++) await W(200);
    await p.evaluate(() => { const E = EchoWorld._debug().E; const b = [...document.querySelectorAll('#fish-opts .opt')]; const was = E.addWrong; window.__fw = was; b.forEach(() => {}); });
    let hooked = false;
    for (let tr = 0; tr < 12 && !hooked; tr++) {   // 不知道哪个是对的：随便点一个，没钓上来就再甩一次
      await p.evaluate(() => { const b = document.querySelector('#fish-opts .opt'); if (b) b.click(); }); await W(900);
      for (let i = 0; i < 8 && await cur(); i++) await t.A();
      hooked = await waitB().catch(() => false) && !!(await foe()); if (hooked) break;
      await p.evaluate(() => EchoWorld._debug().fish()); for (let i = 0; i < 40 && !(await p.$('#fish-opts .opt')); i++) await W(200);
    }
    const ff = await foe(); t.check(ff && ff.sp === 'pondlet', '钓鱼也走同一张表：第 2 次钓上来的是新朋友', ff); await flee();
    // 叶壁虎：没有台词，平常打
    await go('j8', 13, { n: { 'j8:grass': 1 }, c: { 'j8:grass': 2 }, met: { leafgecko: 5 } });
    await p.evaluate(() => { EchoWorld._debug().M.hab = 'grass'; EchoWorld._debug().encounter(); }); await waitB();
    const lg = await foe(); t.check(lg && lg.sp === 'leafgecko' && lg.lv >= 20 && lg.lv <= 22, '叶壁虎：平常打', lg); await flee();
    // 问的句子和对手是谁没有关系：同一粒种子、不同的对手，单词招和句子招问的一样
    const ask = async sp => {
      const out = [];
      for (let k = 0; k < 4; k++) {
        await p.evaluate(sp => EchoWorld._debug().battle('wild', { hab: 'grass', foes: [{ sp, lv: 9 }] }), sp); await waitB();
        out.push(await p.evaluate(k => {
          const B = MonsterGame._b(), w = Math.random; let s = 77 + k * 13;
          Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
          try { document.querySelectorAll('#b-panel [data-act=bMove]')[k % 2].click(); } finally { Math.random = w; }
          return B.foes[0].sp + '|' + (B.task ? B.task.kind + ':' + (B.task.target || '') : '没有题');
        }, k));
        await flee();
      }
      return [out.every(x => x.startsWith(sp + '|') && /:./.test(x)), out.map(x => x.split('|')[1]).join()];
    };
    const qa = await ask('waggy'), qb = await ask('mudcake'), qc = await ask('junglefrog');
    t.check(qa[0] && qb[0] && qc[0] && qa[1] === qb[1] && qa[1] === qc[1], '同一粒种子、三种不同的对手：问的单词和句子一模一样', { qa, qb, qc });
  } catch (e) { fails++; console.log('✗ 浏览器这一半中途停了：' + (e.stack || e).toString().slice(0, 600)); await p.screenshot({ path: path.join(t.out, 'homes-stop.png') }).catch(() => {}); }
  if (base) base.s.close();
  await t.done();
}

(async () => {
  nodeTests();
  standTests();
  moreTests();
  if (!process.argv.includes('--node')) await browserTests();
  console.log(fails ? 'A FAIL ' + fails : 'A PASS'); if (fails) process.exitCode = 1;
})();
