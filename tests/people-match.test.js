// 人物对得上：名字、台词里说的男女和长相，跟画出来的是同一个人（不开浏览器，几秒）
// 2026-12-17：人物换成画好的以后，造型没写 id 的会挑「最像的」，女警察、女矿工、女岛民就变成了男的，
// 「照描述找人」的几处谜题也对不上了。改了人物、谜题、台词跑这一条。
//   node tests/people-match.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.join(__dirname, '..') + '/', rd = f => fs.readFileSync(R + f, 'utf8');
let bad = 0; const ok = (v, s, x) => { console.log((v ? '✓ ' : '✗ ') + s + (v || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!v) bad++; };

const w = { addEventListener() {}, location: { search: '' }, navigator: {}, console, Math }; w.window = w;
w.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { classList: { add() {} } } }; w.localStorage = { getItem: () => null, setItem() {} };
const c = vm.createContext(w), run = f => vm.runInContext(rd(f), c, { filename: f });
['i18n.js', 'data.js', 'people.js', 'maps.js'].forEach(run);
const P = w.EchoPeople, EM = w.EchoMaps, L = P.LOOKS;
const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : any(), apply: () => any(), set: () => true });
w.EchoStory = { isle() {}, lib: new Proxy({ LOOKS: L, P }, { get: (t, k) => k in t ? t[k] : any() }) };
const ISLES = fs.readdirSync(R + 'isles').filter(f => f.endsWith('.js')).map(f => 'isles/' + f); ISLES.forEach(run);

// 哪些人物是女的。加了新人物要写进来（不写就当男的，下面第一条会拦下来）
const F = new Set(('girl girl_b mia champion chefmei granny gruntF kidF lily master2 master3 mom msli nurse polly prof studentF swimmerF tr1 tr3 tr5 weather whisper scientistF minerF athleteF rangerF policeF skierF painterF aunt momR momB momC grannyB grannyT '
  + 'sisP sisB farmerF kidF2 studentF2 swimmerF2 skierF2 rangerF2 scientistF2').split(' '));
const ids = Object.keys(P.MODELS), sex = id => F.has(id) ? 'f' : 'm';
ok(ids.filter(i => /F\d?$/.test(i)).every(i => F.has(i)), '编号以 F 结尾的都算女的', ids.filter(i => /F\d?$/.test(i) && !F.has(i)));

// ① 地图上每个写了名字的人、训练师
const look = l => typeof l === 'string' ? L[l] : l, wrong = [], lost = []; let n = 0;
for (const x of EM.all()) {
  const m = EM.get(typeof x === 'string' ? x : x.id); if (!m) continue;
  for (const p of m.npcs || []) {
    if (!p.look) continue; n++; const l = look(p.look); if (!l) { lost.push([m.id, p.name, p.look]); continue; }
    const id = P.modelOf(l); if (sex(id) !== (p.g || 'm')) wrong.push([m.id, p.name || p.role, p.g || 'm', id].join(' '));
  }
}
ok(n > 300 && !lost.length, '地图上的人（' + n + ' 个）用的造型都有', lost); ok(!wrong.length, '地图上的人男女和画的一样', wrong);

// ② 剧情里说话的人：sayer('名字', 造型, 'f')
const say = [], lk = {};
{ const bad = Object.keys(P.LOOKS).filter(k => P.modelOf(k) !== P.modelOf(P.LOOKS[k])); ok(!bad.length, '造型只写名字（look: \'guard\'）和写整个造型，头像是同一个人（雨果的头像成过 Kai）：' + bad.join()); }
for (const f of ISLES.concat('story.js')) for (const m of rd(f).matchAll(/sayer\('([^']+)', '(\w+)'(?:, '([mf])')?\)/g)) { const l = L[m[2]]; n++; if (!l) say.push([f, m[1], m[2], '没有这个造型']); else if (sex(P.modelOf(l)) !== (m[3] || 'm')) say.push([f, m[1], m[3] || 'm', P.modelOf(l)]); }
ok(!say.length, '剧情里说话的人男女和画的一样', say);

// ③ 聊天页的角色、课本单元的角色
const tn = require(R + 'talk-npcs.js').list, WOMAN = { Jennifer: 'f', Mione: 'f', Aiden: 'm' }, chat = [];
tn.forEach(p => { const l = look(p.look), g = WOMAN[p.voice]; if (!l || !g) chat.push([p.id, p.look, p.voice, '没有这个造型或者不认识的音色']); else if (sex(P.modelOf(l)) !== g) chat.push([p.id, p.name, p.voice, P.modelOf(l)]); });
ok(tn.length > 40 && !chat.length, '聊天的角色（' + tn.length + ' 个）：女声的是女的，男声的是男的', chat);

// ③b 13 位岛主：地图上写的男女（没写 = 男）是对的，画出来的也对得上；大地图、剧情说话都照地图上写的。
//    Polly 是女船长（老板 2026-12-22 定）
const LEAD = 'f m f m m m m m m m m m m'.split(' '), LL = eval(/const LEADER_LOOK = (\[[^\]]+\])/.exec(rd('world.js'))[1]);
const lead = LEAD.map((_, z) => EM.get('i' + z + 'G').npcs.find(p => p.role === 'leader')), nameOf = z => w.WORLDS[z].boss.en;
ok(lead.every((p, z) => p && (p.g || 'm') === LEAD[z]), '13 位岛主是男是女', lead.map((p, z) => nameOf(z) + ' ' + (p && p.g)));
ok(lead.every((p, z) => sex(P.modelOf(look(p.look || LL[z]))) === LEAD[z]), '岛主画出来的和写的一样', lead.map((p, z) => nameOf(z) + ' ' + P.modelOf(look(p.look || LL[z]))));
ok(/n\.role === 'leader'\) \{[^\n]*g: n\.g \|\| leaderG\(M\.z\)/.test(rd('world.js')) && /const g = n\.g \|\| \(window\.EchoWorld && EchoWorld\.leaderG/.test(rd('story.js')), '岛主说话的声音照地图上写的（大地图、剧情）');
{ const TC = require(R + 'talk-core.js'), v = (g, lang) => TC.personNpc({ name: 'Captain Polly', role: 'the Isle Master', g, lang }).voice; ok(v('f') !== v('m') && v('f', 'es') !== v('m', 'es'), '和岛主聊天：女的用女声、男的用男声', [v('f'), v('m'), v('f', 'es'), v('m', 'es')]); }

// ④ 照描述找人的三处谜题：该是谁就是谁
const on = (map, want) => { const m = EM.get(map), got = {}; (m.npcs || []).forEach(p => { if (p.id in want) got[p.id] = P.modelOf(look(p.look)); }); ok(JSON.stringify(Object.entries(got).sort()) === JSON.stringify(Object.entries(want).sort()), map + '：要找的人和照片上的是同一个、别的人长得不一样', got); };
on('t2', { tim: 'kid', timMom: 'momR', timDad: 'dadG', timGran: 'granny', mom: 'momR', momB: 'momB', momC: 'momC', dad: 'dadG', dadB: 'teacher', dadC: 'farmG', gran: 'granny', granB: 'grannyB', granC: 'grandpa' });
on('i2G', { leader: 'grannyT', g1: 'granny', g1b: 'grannyB', g1c: 'aunt', g2: 'dadB', g2b: 'tr2', g2c: 'uncle', g3: 'sisP', g3b: 'sisB', g3c: 'lily' });
const d = rd('isles/d-jungle-city-sports.js'), a = d.indexOf('const SUSPECTS = ['), sus = vm.runInNewContext(d.slice(a + 'const SUSPECTS = '.length, d.indexOf('];', a) + 1));
ok(sus.map(s => P.modelOf(s.look)).join() === 'tourA,tourB,spy,tourC' && sus.filter(s => s.spy).length === 1, 't9 的四个游客各是各的（红帽子 + 眼镜 + 背包的只有一个）', sus.map(s => P.modelOf(s.look)));
// 名单上写的样子跟台词说的线索对得上
const T = id => P.MODELS[id] || L[id], red = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return v[0] > 180 && v[0] > v[1] * 1.7 && v[0] > v[2] * 1.7; }, cap = i => T(i).hat === 'cap' && red(T(i).hatC), fits = i => cap(i) && !!T(i).glasses && !!T(i).bag;
ok(fits('spy') && !fits('tourA') && !fits('tourB') && !fits('tourC') && !T('tourA').glasses && !red(T('tourB').hatC) && !T('tourC').bag, 't9 的线索只对得上一个人');

// ⑤ 同一张图上两个不同名字的人不长得一样（双胞胎、穿一样制服的除外）
const SAME = { r2: 'kidF', i9A: 'police', h8a: 'grunt gruntF', d12a: 'grunt', t2: 'granny momR dadG' }, twin = [];
for (const x of EM.all()) {
  const m = EM.get(typeof x === 'string' ? x : x.id), g = {}; if (!m) continue;
  for (const p of m.npcs || []) if (p.look && p.name && look(p.look)) { const id = P.modelOf(look(p.look)); (g[id] = g[id] || new Set()).add(p.name); }
  for (const id in g) if (g[id].size > 1 && !(SAME[m.id] || '').split(' ').includes(id)) twin.push([m.id, id, [...g[id]].join(' / ')].join(' '));
}
ok(twin.length <= 3, '同一张图上不同的人长得不一样（还有 ' + twin.length + ' 处三个人里有两个一样：' + twin.join('；') + '）', twin);

// ⑥ 岛主：第一座岛是鹦鹉船长（女），最后一座还是原来那位；world.js 和 monsters.js 两张表对得上；念台词的男声女声和长相对得上
const pick = (f, re) => vm.runInNewContext('(' + re.exec(rd(f))[1] + ')'), LI = pick('monsters.js', /const LEADER_ID = (\[[^\]]+\])/), LG = pick('world.js', /const LEADER_G = (\{[^}]*\})/);
ok(LL.length === 13 && LL[0] === 'polly' && LL[12] === 'leader' && LL.every((id, z) => !id || id === LI[z]), '岛主的长相：两张表一样，第一座岛是 polly，最后一座是 leader', [LL.join(), LI.join()]);
const wrongG = LL.map((id, z) => { const m = EM.get('i' + z + 'G'), n = m && (m.npcs || []).find(q => q.role === 'leader'), l = n && n.look ? look(n.look) : look(id), who = l && P.modelOf(l); return who && sex(who) !== (LG[z] || 'm') ? z + ' ' + who : ''; }).filter(Boolean);
ok(!wrongG.length, '岛主念台词的声音（leaderG）和长相的男女一样', wrongG);
console.log(bad ? 'FAIL ' + bad : 'PASS'); process.exit(bad ? 1 : 0);
