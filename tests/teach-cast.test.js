// 课里每个说话的人，课堂上用的是不是他自己的图（不开浏览器，几秒）
// 2026-12-23：格林太太、艾薇没有拍过，课里换成了平面画；小露西的编号 kid 和男孩的模型同名，没给长相就会变成萨姆。
// 四门课 65 课的每个人（对话、用一用、大场面、再来一次、委托）都走一遍 teach/stage.js 的 artFor，长相照 lesson.js 的 castInfo 给。
//   node tests/teach-cast.test.js        LIST=名单.md 顺便把每一课是谁、用哪一套写成表
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.join(__dirname, '..') + '/', rd = f => fs.readFileSync(R + f, 'utf8');
let bad = 0; const ok = (v, s, x) => { console.log((v ? '✓ ' : '✗ ') + s + (v || x === undefined ? '' : ' ' + JSON.stringify(x))); if (!v) bad++; };

// 地图上的人：和 people-match 一样，把几份数据放进同一个假窗口里
const w = { addEventListener() {}, location: { search: '' }, navigator: {}, console, Math }; w.window = w;
w.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, documentElement: { classList: { add() {} } } }; w.localStorage = { getItem: () => null, setItem() {} };
const c = vm.createContext(w), run = f => vm.runInContext(rd(f), c, { filename: f });
['i18n.js', 'data.js', 'people.js', 'maps.js'].forEach(run);
const P = w.EchoPeople, EM = w.EchoMaps, L = P.LOOKS, any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : any(), apply: () => any(), set: () => true });
w.EchoStory = { isle() {}, lib: new Proxy({ LOOKS: L, P }, { get: (t, k) => k in t ? t[k] : any() }) };
fs.readdirSync(R + 'isles').filter(f => f.endsWith('.js')).forEach(f => run('isles/' + f));
const ROLE = { 'i0G/1': 'polly', 'i1M/1': 'clerk', 't0/1': 'prof' };   // 波利船长、店员、开场的博士：地图上不写长相，由角色定（spine-check 查过名字）
const onMap = x => { const m = EM.get(x.map), n = m && m.npcs.find(q => String(q.id) === String(x.npc)); return !n ? '' : n.look ? P.modelOf(typeof n.look === 'string' ? L[n.look] : n.look) : ROLE[x.map + '/' + x.npc] || ''; };

const TS = require('../teach/stage.js'), rows = [], seen = {};
for (const lang of ['en', 'zh', 'es', 'ja']) {
  run('teach/data/' + lang + '.js'); const D = w.TEACH_DATA[lang], wrong = [], say = [];
  const castInfo = who => { for (const u of D.units) if (u.cast && u.cast[who]) return u.cast[who]; return null; };   // 和 teach/lesson.js 的一样：第一座有这个编号的岛
  const add = (les, z, part, who) => { if (who && who !== 'you') say.push({ les, z, part, who }); };
  const who = (o, f) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'who' && typeof v === 'string') f(v); else who(v, f); } };
  D.units.forEach(u => { u.lessons.forEach(l => { add(l.id, u.z, '课', l.who); if (l.errand) who(l.errand, x => add(l.id, u.z, '委托', x)); });
    for (const [part, id] of [['大场面', u.big], ['再来一次', u.again]]) who(typeof id === 'string' ? D.talks[id] : id, x => add(u.z + '.' + (part === '大场面' ? 'big' : 'again'), u.z, part, x)); });
  Object.entries(D.talks).forEach(([id, t]) => { const m = /\.(\d+)\.(\w+)(?:\.(\w+))?$/.exec(id), z = +m[1]; who(t, x => add(m[1] + '.' + m[2], z, { talk: '对话', use: '用一用' }[m[3]] || (m[2] === 'big' ? '大场面' : '再来一次'), x)); });
  for (const s of say) {
    const ci = castInfo(s.who), own = D.units[s.z].cast[s.who] || ci, no = t => wrong.push(s.les + ' ' + s.part + ' ' + s.who + '：' + t);
    if (!ci) { no('人物表里没有'); continue; }   // 别的岛的人来串门（西语 11.5：梅大厨打电话来）算那座岛的
    const art = TS.artFor(s.who, ci.look), M = TS.META[art], map = onMap(own); s.name = own.name; s.look = own.look; s.art = art; s.map = map; seen[art] = 1;
    if (ci.look !== own.look) no('两座岛同一个编号、长相不一样（' + ci.look + ' / ' + own.look + '）');
    if (map !== own.look) no('地图上是 ' + map + '，课里写的是 ' + own.look);
    if (!TS.PEOPLE.includes(art) || !M) { no('没有拍过 ' + own.look); continue; }
    if (M.model !== own.look) no('用了 ' + art + ' 那一套（' + M.model + '），他的长相是 ' + own.look);
    const alone = TS.artFor(s.who, ''); if (alone !== art && TS.PEOPLE.includes(alone)) no('没给长相时变成了 ' + alone);
  }
  say.forEach(s => rows.push(Object.assign(s, { lang })));
  const les = new Set(say.map(s => s.les).filter(x => /^\d+\.\d$/.test(x)));
  ok(les.size === 65 && !wrong.length, lang + '：65 课里说话的 ' + new Set(say.map(s => s.who)).size + ' 个人，课堂上都是他自己的长相，和地图上一样', [...new Set(wrong)].slice(0, 20));
}
ok(TS.artFor('kid', 'kidF') === 'lucy' && TS.artFor('kid', '') === 'lucy' && TS.artFor('sam', 'kid') === 'sam', '小露西（编号 kid）不会变成男孩萨姆');

// 用到的每一套：两个角度九个动作的图都在、量过嘴和手的位置、模型还在
const miss = []; for (const a of Object.keys(seen).filter(x => TS.PEOPLE.includes(x))) {
  for (const v of ['-', '-q-']) for (const p of TS.POSES) { const f = 'assets/teach/people/' + a + v + p + '.webp'; if (!fs.existsSync(R + f) || fs.statSync(R + f).size < 2000) miss.push(f); }
  const M = TS.META[a]; if (!M || !['f', 'q'].every(v => M[v] && M[v].m && TS.POSES.every(p => M[v].h[p]))) miss.push(a + ' 没量过'); else if (!fs.existsSync(R + 'assets/people3d/' + M.model + '.glb')) miss.push(M.model + '.glb');
}
ok(Object.keys(seen).length > 30 && !miss.length, '用到的 ' + Object.keys(seen).length + ' 套图都齐（每套 18 张）', miss.slice(0, 20));

if (process.env.LIST) {
  const by = {}; rows.forEach(s => { const k = s.les + ' ' + s.who; const b = by[k] = by[k] || Object.assign({ parts: new Set(), langs: new Set() }, s); b.parts.add(s.part); b.langs.add(s.lang); });
  const num = x => { const [z, n] = x.split('.'); return +z * 10 + (n === 'big' ? 6 : n === 'again' ? 7 : +n); };
  fs.writeFileSync(process.env.LIST, '# 每一课谁在说话、课堂上用哪一套图\n\n由 `LIST=… node tests/teach-cast.test.js` 写出来（真的跑 teach/stage.js 的 artFor，长相照 lesson.js 给）。四门课说话的人大多一样，不一样的看「哪几门课」。\n\n| 课 | 哪几门课 | 在哪一段 | 编号 | 名字 | 长相（模型） | 地图上的模型 | 课堂图 | 对得上 |\n|---|---|---|---|---|---|---|---|---|\n'
    + Object.values(by).sort((a, b) => num(a.les) - num(b.les)).map(s => '| ' + [s.les, s.langs.size === 4 ? '四门' : [...s.langs].join(' '), [...s.parts].join('、'), s.who, s.name, s.look, s.map, s.art, TS.META[s.art] && TS.META[s.art].model === s.look && s.map === s.look ? '是' : '**不对**'].join(' | ') + ' |').join('\n') + '\n');
}
process.exit(bad ? 1 : 0);
