// 和岛民说下来（teach/dialog.js，TeachDialog；tools/teach/TEACH.md §4、§5、§7、§9）：不开浏览器，几秒出结果
// 1 四门语言每段对话走到底（每段 12 种走法）：每一步的示范句自己过得了，岛民那句空格都填上，声音拼得出来
// 2 没听清一次、两次、亮出来以后；听到别的话；难听的话；不出声   3 「Sorry? / 慢一点」随时能说   4 一口气说了两件，后面那步不再问
// 5 点着聊：三句里挑一句、示范句点一下、打字   6 听了挑卡片，挑错能改   7 只走上半节   8 条件、没写过的国家、没有名字、男女
// 9 学的人先开口   10 结果：七成、还差哪几句、点着聊的不算能说   11 最后那句没教过的问话   12 听到的名字不留   13 接得上 TeachPlan
// 14 真的内容（tools/teach/lang 的岛 0、岛 1）：提示合这一步的场面、说到的数和东西接得进反应、没过以后不拿学的人自己的当朋友的、句首大写、日语另有的「你想说什么」
// 运行：node tests/teach-dialog.test.js [--only=en,ja]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures', 'teach');
const M = require('../teach/match.js'), G = require('../teach/dialog.js'), Course = require('../teach/course.js');
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const { make } = require('./fixtures/teach-plan/make.js');
const LANGS = ['en', 'es', 'ja', 'zh'].filter(l => !only.length || only.includes(l));
let fails = 0, total = 0;
const check = (ok, what, extra) => { total++; console.log((ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1500) : '')); if (!ok) fails++; };
const load = n => JSON.parse(fs.readFileSync(path.join(FX, n + '.json'), 'utf8'));
const dice = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const BOX = {}, box = l => BOX[l] || (BOX[l] = (() => { const D = load(l); return { D, c: Course.wrap(D) }; })());
const OWN = { name: 'João', COUNTRY: 'country.brazil', LANG: ['lang.portuguese', 'lang.english'] };
const open = (l, t, o) => G.create(t, Object.assign({ course: box(l).c, own: OWN, rng: dice(7) }, o));
// 识别写出来的样子：没有标点、拉丁字母小写
const ear = (l, s) => (l === 'ja' || l === 'zh' ? s.replace(/[、。！？，\s]/g, '') : s.replace(/[¿¡!?.,]/g, '').toLowerCase());
// 这一步该说什么：另开一段一模一样的来问（不算在被考的那段里）
const twin = (l, t, o) => { const a = open(l, t, o), b = open(l, t, o); return { a, say: () => ear(l, b.show()[0].t), hear: h => { b.hear(h); return a.hear(h); } }; };

/* ==================== 1 ==================== */
LANGS.forEach(l => {
  const bad = [], ways = new Set(); let n = 0, longest = 0, blocks = 0;
  // 这里的样品课 + TeachPlan 测试用的样品课（那份带字块）
  const two = make(l, 1).data, all = Object.keys(box(l).D.talks).map(id => [id, box(l).c]).concat(Object.keys(two.talks).map(id => [id, Course.wrap(two)]));
  all.forEach(([id, c]) => { for (let s = 1; s <= 12; s++) {
    const seed = s * 97, x = { course: c, own: OWN }, a = G.create(id, Object.assign({ rng: dice(seed) }, x)), b = G.create(id, Object.assign({ rng: dice(seed) }, x));
    let t, k = 0, route = ''; while ((t = a.turn())) {
      if (++k > 30) { bad.push([id, '走不完']); break; } route += t.node; n++;
      if (t.say && (/[{}]/.test(t.say.t + t.say.v) || !t.say.voice.length || t.say.voice.some(v => !v.id || !v.t || /[{}]/.test(v.t)))) bad.push([id, t.node, '岛民那句', t.say]);
      if (t.say && t.say.p && ++blocks && t.say.p.map(p => p[0]).join('').replace(/\s/g, '').toLowerCase() !== t.say.t.replace(/\s/g, '').toLowerCase()) bad.push([id, t.node, '字块接不回去', t.say.t, t.say.p]);
      if (t.n > t.of || (t.kind !== 'rest' && t.n !== k)) bad.push([id, t.node, '第几步', t.n, t.of]);
      const say = t.kind === 'say' && b.show()[0]; if (t.kind === 'rest') { a.go(); b.go(); k--; continue; } if (t.kind === 'pick') { const i = t.pick.cards.findIndex(q => q.id === (c.data.talks[id].nodes[t.node].pick || {}).right); a.pick(i); b.pick(i); continue; } if (!say) { bad.push([id, t.node, '没有示范句']); break; }
      const r = a.hear([ear(l, say.t)]); b.hear([ear(l, say.t)]); if (!r.ok || r.band !== 'clear') { bad.push([id, t.node, say.t, r.band, r.heard]); break; }
      if (r.react.some(y => /[{}]/.test(y.t))) bad.push([id, t.node, '反应', r.react]);
    }
    const z = a.result(); if (!z.done || z.alone !== z.n || !z.pass || z.tap) bad.push([id, '结果', z]); ways.add(id + ':' + route); longest = Math.max(longest, k);
  } });
  check(!bad.length && blocks > 0, l + '：' + all.length + ' 段对话各走 12 遍（' + ways.size + ' 种走法、最长 ' + longest + ' 步、一共 ' + n + ' 步），每一步的示范句都「听清了」', bad.slice(0, 4));
});

/* ==================== 2 没对上 ==================== */
LANGS.forEach(l => {
  const t = l + '.0.2.talk', w = twin(l, t), noise = { en: 'blah', es: 'bla', ja: 'ばぶ', zh: '吧噗' }[l], r1 = w.a.hear([noise]), r2 = w.a.hear([noise]);
  check(!r1.ok && r1.band === 'no' && r1.again && r1.again.id === t + '.a1' && r1.slow && !r1.show && !r2.ok && r2.show && r2.show.length >= 1 && r2.show.length <= 3 && !r2.again, l + '：没听清一次 = 慢慢重说；两次 = 亮出 1–3 句', [r1, r2]);
  const r3 = w.a.hear([]), r4 = w.a.hear([noise]), z = w.a.result().turns[0];
  check(!r3.ok && r3.show && r4.ok && r4.let && z.let && !z.ok && !z.alone && !z.ids.length && z.help === 0 && w.a.turn().node === 'b', l + '：亮出来以后不出声就等着，再说什么都往下走（不记成会说的），没有第三次', [r3, r4, z]);
  const q = open(l, t); q.hear([noise]); q.hear([noise]); const s = q.show()[0].t, r5 = q.hear([ear(l, s)]), y = q.result().turns[0]; check(r5.ok && !r5.let && y.ids.length === 1 && !y.alone && y.help === 0, l + '：照着亮出来的念对了：算过，不算自己说的', y);
  // 听到了别的话
  const other = { en: 'the weather is really nice today', es: 'hoy hace muy buen tiempo', ja: '今日はとてもいい天気ですね', zh: '今天的天气真的很不错' }[l], d = open(l, t), o1 = d.hear([other]), o2 = d.hear([other]);
  check(!o1.ok && o1.band === 'other' && o1.heard === other && !o1.again && !o1.show && o2.show && o2.show.length, l + '：听到别的话：写出来、岛民不说「Sorry?」；第二次亮出来', [o1, o2]);
  // 难听的话
  const bad = { en: 'blorfo', es: 'blorfo', ja: 'ぶろるふぉ', zh: '布洛佛' }[l], R = M._.RUDE[l], fp = M._.finger(bad); R.add(fp); const e = open(l, t), b1 = e.hear([bad]); R.delete(fp); check(!b1.ok && b1.rude && b1.heard === '' && b1.again && !JSON.stringify([b1, e.result()]).includes(bad), l + '：难听的话不写出来', b1);
  const f = open(l, t), n1 = f.hear([]); check(!n1.ok && n1.band === 'no' && n1.again && f.result().turns.length === 0, l + '：什么都没说：再问一次', n1);
});

/* ==================== 3 ==================== */
LANGS.forEach(l => {
  const t = l + '.0.2.talk', d = open(l, t), A = { en: 'Sorry?', es: '¿Perdón?', ja: 'もう一度お願いします', zh: '请再说一遍' }[l], S = { en: 'slowly please', es: 'más despacio por favor', ja: 'ゆっくりお願いします', zh: '请慢一点' }[l];
  const r = [d.hear([A]), d.hear([S]), d.hear([A]), d.hear([A])], w = twin(l, t), ok = d.hear([w.say()]), z = d.result().turns[0];
  check(r.every((x, i) => !x.ok && x.ask === (i === 1 ? 'slow' : 'again') && x.again && x.slow && !x.show) && ok.ok && z.alone && z.help === 2 && Array.isArray(z.heard) && !z.heard.length, l + '：「Sorry?」「慢一点」说几次都重说、都不算错；答对了照算自己说的，岛民那句不算「正常速度听懂」', [r.map(x => x.ask), z]);
  // 这一步本来就是要说「慢一点」的：算答对
  const big = l + '.0.big', g = open(l, big, { nodes: ['i'] }), q = g.hear([S]); check(g.turn() === null && q.ok && q.band === 'clear' && !q.ask, l + '：这一步要说的就是「慢一点」：算答对', q);
});

/* ==================== 4 ==================== */
LANGS.forEach(l => {
  const t = l + '.0.2.talk', say = { en: "I'm from Brazil and you", es: 'soy de Brasil y tú', ja: 'ブラジルから来ましたレオさんは', zh: '我是巴西人你呢' }[l], d = open(l, t), r = d.hear([say]), z = d.result();
  check(r.ok && r.react.length === 2 && d.turn().node === 'c' && z.n === 2 && z.alone === 2 && z.turns[1].also && z.turns[1].node === 'b' && z.turns[1].ids.length === 1 && z.slots.COUNTRY === 'country.brazil' && d.turn().n === 3, l + '：「' + say + '」：两件都算，岛民连着回两句，不再等他问', [r.react.map(x => x.t), z.turns, d.turn()]);
});

/* ==================== 5 ==================== */
LANGS.forEach(l => {
  const bad = []; let n = 0, few = 0; Object.keys(box(l).D.talks).forEach(id => [1, 2, 3].forEach(s => {
    const d = open(l, id, { rng: dice(s * 31) }); let t, k = 0; while ((t = d.turn()) && k++ < 30) {
      const c = d.cards(), a = d.ways(), o = d.opts(), ok = c.map(x => /^(clear|near)$/.test(M.judge([ear(l, x.t)], a, o).band)); n++; if (c.length < 3) few++;
      if (ok.filter(Boolean).length !== 1 || c.some(x => /[{}]/.test(x.t)) || 'right' in c[0]) { bad.push([id, t.node, c.map(x => x.t), ok]); break; }
      const wrong = ok.indexOf(false); if (wrong >= 0) { const r = d.pick(wrong); if (r.ok || !r.wrong || d.turn().node !== t.node) bad.push([id, t.node, '点错', r]); }
      const r = d.pick(ok.indexOf(true)); if (!r.ok) bad.push([id, t.node, '点对', r]);
    }
    const z = d.result(); if (!z.done || z.alone || z.pass !== (box(l).D.talks[id].kind === 'island') || !z.tap || z.spoken || z.turns.some(x => x.by !== 'tap')) bad.push([id, z.n, z.alone, z.pass, z.tap]);
  }));
  check(!bad.length && few <= n * .1, l + '：不能出声：' + n + ' 步每步三句、正好一句对（错的拿打分试过），点错能再点，点着聊完不算「能说」' + (few ? '（' + few + ' 步凑不满三句）' : ''), bad.slice(0, 3));
  const d = open(l, l + '.0.2.talk'), s = d.show(), r = d.pick(0); check(s.length && r.ok && d.result().turns[0].by === 'tap' && d.turn().node === 'b', l + '：自己点提示，再点一下示范句也能过', r);
  const e = open(l, l + '.0.2.talk'), k = e.type({ en: 'im from brazil', es: 'soy de brasil', ja: 'burajiru kara kimashita', zh: 'wo shi baxi ren' }[l]), z = e.result().turns[0]; check(k.ok && z.by === 'tap' && z.typed && !z.alone, l + '：打字也能聊（日语、中文可以打罗马字、拼音）', [k, z]);
});

/* ==================== 6 听了挑卡片 ==================== */
{
  const D = load('en'); D.talks['en.0.4.use'] = { lesson: '0.4', kind: 'use', who: 'sam', start: 'a', nodes: {
    a: { say: [{ id: 'a1', t: 'Three, please.', p: [['Three,', 'n.3'], [' please.', 'en.g.please']] }], want: 'n.any', pick: { cards: ['n.2', 'n.3', 'n.5'], right: 'n.3' }, react: [{ id: 'a2', t: 'Thanks!', p: [['Thanks!', 'en.thanks']] }], next: ['b'] },
    b: { say: [{ id: 'b1', t: 'Bye!', p: [['Bye!', 'en.hi']] }], react: [], next: ['c'], take: [] },
    c: { say: [{ id: 'c1', t: 'Nice to meet you!', p: [['Nice to meet you!', 'en.nice_meet']] }], want: 'meet.nice', take: ['meet.nice'], you: 'en.nice_meet', show: ['en.nice_meet'], react: [], next: [], openq: { id: 'q1', t: 'What do you want to eat?', p: [['What do you want to eat?', 'en.x']], who: 'leo' } } } };
  const d = G.create('en.0.4.use', { course: Course.wrap(D), own: OWN, rng: dice(3) }), t = d.turn(), w = d.pick(0), s = d.turn(), r = d.pick(1);
  check(t.kind === 'pick' && t.pick.cards.map(c => c.t).join() === 'two,three,five' && t.say.t === 'Three, please.' && !w.ok && w.wrong === 'n.2' && w.did === 'n.2' && w.again && s.node === 'a' && r.ok && r.did === 'n.3' && r.react[0].t === 'Thanks!', '听了挑卡片：挑错岛民照错的做、马上能改，挑对往下走', [t, w, r]);
  const b = d.turn(), g = d.go(), c = d.turn(), q = d.hear(['nice to meet you']), z = d.result();
  check(b.kind === 'rest' && g.ok && c.kind === 'say' && q.done && q.openq && q.openq.who === 'leo' && z.openq.t === 'What do you want to eat?' && d.turn() === null, '只有岛民说的那步听完往下走；说完了带上最后那句没教过的问话', [b, q.openq]);
  check(z.picks.length === 1 && z.picks[0].first === false && z.n === 1 && z.turns.every(x => x.node !== 'a'), '挑卡片的那步单独记（第一下挑对没有），不算开口、不进 turns', z);
}

/* ==================== 7 上半节 ==================== */
LANGS.forEach(l => {
  const { D, c } = box(l), id = l + '.0.1.talk', w = twin(l, id, { short: true }), nodes = [], bad = []; let t, k = 0; const ok = new Set(c.upTo('0.1a'));
  while ((t = w.a.turn()) && k++ < 9) { nodes.push(t.node); const s = w.say(), r = w.hear([s]); if (!r.ok) bad.push(s); r.react.forEach(x => (x.p || []).forEach(q => { const it = D.items[q[1]]; if (it && !ok.has(q[1])) bad.push([x.t, q[1]]); })); }
  check(nodes.join() === D.talks[id].short.join() && !bad.length && w.a.result().pass, l + '：上半节只走 ' + nodes.join('、') + '，岛民的反应不用还没教的', bad);
  const n2 = open(l, id, { nodes: ['a', 'd'] }); const s1 = []; const tw = twin(l, id, { nodes: ['a', 'd'] }); while ((t = tw.a.turn()) && s1.length < 9) { s1.push(t.node); tw.hear([tw.say()]); } check(s1.join() === 'a,d' && n2.turn().of === 2, l + '：TeachPlan 说只走 a、d 就只走 a、d', s1);
});

/* ==================== 8 条件、没写过的国家、没有名字、男女 ==================== */
LANGS.forEach(l => {
  const t = l + '.0.2.talk', say = { en: ["I'm from Brazil", "I'm from Japan", "I'm from Narnia"], es: ['soy de Brasil', 'soy de Japón', 'soy de Narnia'], ja: ['ブラジルから来ました', '日本から来ました', 'ナルニアから来ました'], zh: ['我是巴西人', '我是日本人', '我是纳尼亚人'] }[l], R = say.map(h => { const d = open(l, t, { own: { name: 'João' } }), r = d.hear([h]); return { r, d, t: r.react.map(x => x.t).join(' ') }; });
  check(R.every((x, i) => x.r.ok && (i === 2 || x.r.react.length >= 1)) && new Set(R.map(x => x.t)).size === 3 && R[2].d.result().slots.COUNTRY === '?' && !JSON.stringify([R[2].r.react, R[2].d.result()]).match(/narnia|ナルニア|纳尼亚/i), l + '：说哪国，岛民的话跟着变；单子里没有的国家也算对，岛民不念它（' + R.map(x => x.t).join(' / ') + '）', R.map(x => x.r));
  const v = R[1].r.react.find(x => x.voice.length === 2); check(v && /^country\./.test(v.voice[0].id) && v.voice[1].id.startsWith(t + '.'), l + '：国名单独一段声音、后面的字一段（' + (v ? v.voice.map(x => x.t).join(' | ') : '') + '）', R[1].r.react);
  // 没有名字：念不带名字的那句，字也不带；没有国家：示范句拿样子那一句，点了不当成他的
  const d = open(l, l + '.0.1.talk', { own: {} }), tw = twin(l, l + '.0.1.talk', { own: {} }); tw.hear([tw.say()]); const nm = { en: "I'm Ana", es: 'me llamo Ana', ja: 'アナです', zh: '我叫安娜' }[l], r = tw.hear([nm]); void d; check(r.ok && r.react.length === 1 && !/[{}]|João|undefined/.test(r.react[0].t) && r.react[0].t.length > 1 && r.react[0].t === r.react[0].v, l + '：没起过名字：岛民那句不带名字（' + r.react.map(x => x.t).join() + '）', r.react);
  const e = open(l, t, { own: {} }), c = e.show(), p = e.pick(0); check(c.length && !/[{}]/.test(c[0].t) && p.ok && !e.result().slots.COUNTRY, l + '：没选过国家：示范句用样子那一句（' + c[0].t + '），点了不当成他的', [c, e.result().slots]);
});
if (LANGS.includes('es')) {
  const { c } = box('es'), f = G.create('es.0.big', { course: c, own: Object.assign({ form: 'f' }, OWN), rng: dice(5), nodes: ['j'] }), m = G.create('es.0.big', { course: c, own: Object.assign({ form: 'm' }, OWN), rng: dice(5), nodes: ['j'] }); check(f.hear(['esta es ana']).ok && m.hear(['esta es ana']).ok, 'es：este / esta 都收，不看学的人是男是女');
}

/* ==================== 9 ==================== */
LANGS.forEach(l => {
  const w = twin(l, l + '.0.2.talk'); w.hear([w.say()]); const t = w.a.turn(), r = w.a.hear(['']), s = w.a.hear([]);
  check(t.open && t.say === null && t.want && t.wish === 'want.' + t.want && !r.ok && r.again === null && s.show && w.a.hear([w.say()]).ok, l + '：学的人先开口的那步没有岛民的话，只说「你想……」', [t, r]);
});

/* ==================== 10 ==================== */
LANGS.forEach(l => {
  const id = l + '.0.big', run = helped => { const a = open(l, id), b = open(l, id); let t, k = 0; while ((t = a.turn()) && k < 30) { const s = ear(l, b.show()[0].t); if (k < helped) a.show(); k++; a.hear([s]); b.hear([s]); } return a.result(); };
  const z0 = run(0), z2 = run(2), z4 = run(4);
  check(z0.pass && z0.left.length === 0 && z2.left.length === 2 && z2.left.every(x => x.node && x.want && x.show.length) && z2.pass === ((z2.n - 2) / z2.n >= .7) && !z4.pass && z4.done, l + '：' + z0.n + ' 步：全自己说过；看了 2 次提示 ' + (z2.pass ? '过' : '没过') + '、写得出「还差这两句」；看了 4 次没过', [z0.n, z2.n, z2.alone, z2.left, z4.alone]);
  const h = open(l, id); check(h.result().pass === false && !h.result().done && h.result().openq === null, l + '：没聊完不算过'); 
});

/* ==================== 12 ==================== */
LANGS.forEach(l => {
  const odd = { en: 'Zulfikar', es: 'Zulfikar', ja: 'ズルフィカル', zh: '祖菲卡' }[l], say = { en: 'my name is ' + odd, es: 'me llamo ' + odd, ja: odd + 'です', zh: '我叫' + odd }[l], tw = twin(l, l + '.0.1.talk'); tw.hear([tw.say()]); const r = tw.hear([say]), q = [tw.a.turn(), tw.a.result(), r];
  check(r.ok && r.slots.NAME === true && !JSON.stringify(q).includes(odd) && r.react[0].t.includes('João'), l + '：听到的名字不留、不显示，岛民叫他自己取的名字', q);
});

/* ==================== 13 ==================== */
{
  const P = require('../teach/plan.js'), K = require('../teach/know.js');
  LANGS.forEach(l => {
    const x = make(l, 1), c = Course.wrap(x.data), S = { k: {}, done: {} }, know = K.create(() => S, { day: () => 100 }), R = P.create({ course: c, know, rng: dice(11) }).run({ kind: 'lesson', lesson: '0.1', part: 'all', unit: 0, talk: c.lessons[0].talk }), bad = []; let s, talks = 0, n = 0;
    while ((s = R.next()) && n++ < 300) {
      if (s.kind === 'ask') { R.noisy(false); continue; } if (!s.talk || !s.nodes) { R.done(s, { ok: true, band: 'clear' }); continue; }
      talks++; const o = { course: c, own: OWN, nodes: s.nodes, short: s.short, upTo: s.upTo }, a = G.create(s.talk, Object.assign({ rng: dice(5) }, o)), b = G.create(s.talk, Object.assign({ rng: dice(5) }, o)); let k = 0, t;
      while ((t = a.turn()) && k++ < 12) { if (t.kind !== 'say') { a.go(); b.go(); continue; } const w = b.show()[0]; if (!w) { bad.push([s.talk, t.node, '没有示范句']); break; } const h = [ear(l, w.t)]; const r = a.hear(h); b.hear(h); if (!r.ok) { bad.push([s.talk, t.node, w.t, r.band]); break; } }
      R.done(s, { ok: true, turns: a.result().turns });
    }
    const marked = Object.keys(S.k).length; check(talks > 0 && !bad.length && marked > 0, l + '：TeachPlan 排出来的对话照着走、结果交回去，它记得下来（' + talks + ' 段，记了 ' + marked + ' 条）', bad.slice(0, 3));
  });
}
{
  const src = fs.readFileSync(path.join(ROOT, 'teach/dialog.js'), 'utf8'), w = {}; w.window = w; vm.createContext(w); vm.runInContext(src, w); check(typeof w.TeachDialog.create === 'function' && !/fetch\(|XMLHttpRequest|WebSocket|document\.|localStorage/.test(src), '浏览器那样加载：只多一个 window.TeachDialog；没有联网、DOM、存档');
}

/* ==================== 14 真的内容 ==================== */
const Z = require('../tools/teach/lib/src.js'), { pack } = require('../tools/teach/lib/pack.js'), REAL = {}, ME = { en: 'Ana', es: 'Ana', ja: 'アナ', zh: '安娜' };
const real = l => REAL[l] || (REAL[l] = (() => { const X = Z.source(l, {}); return Course.wrap(pack(X, { units: X.zs })); })());
const mine = l => ({ name: ME[l], form: 'f', COUNTRY: 'country.brazil', LANG: 'lang.portuguese' });
const start = (l, id, node, o) => G.create(id, Object.assign({ course: real(l), own: mine(l), nodes: node ? [node] : undefined, rng: () => 0 }, o));
const steps = l => [].concat(...Object.entries(real(l).data.talks).map(([id, T]) => Object.entries(T.nodes).map(([k, n]) => ({ id, k, n, T }))));
LANGS.forEach(l => {
  const C = real(l), D = C.data, O = D.own, inLine = id => Object.prototype.hasOwnProperty.call(D.lines, id);
  // 提示：这一步写好的那句，词都教过，就亮那句；说了它就过
  const bad = [], off = []; let n = 0;
  for (let sd = 0; sd < 6; sd++) Object.keys(D.talks).forEach(id => {
    const T = D.talks[id]; let q = sd * .16; const a = G.create(id, { course: C, own: mine(l), rng: () => (q = (q + .37) % 1) }); let t, k = 0;
    while ((t = a.turn()) && k++ < 30) {
      if (t.kind === 'rest') { a.go(); continue; } const N = T.nodes[t.node]; if (t.kind === 'pick') { a.pick(t.pick.cards.findIndex(c => c.id === N.pick.right)); continue; }
      const S = a.show(), y = inLine(N.you) ? C.get(N.you) : null; if (y && !/\{/.test(y.t) && !/country|lang/.test(y.p ? y.p.map(p => p[1]).join() : '')) { n++; if (S[0].t !== y.t) bad.push(id + '/' + t.node + '：' + S[0].t + '，这一步是 ' + y.t); }
      if (S.some(c => /\{/.test(c.t))) off.push(id + '/' + t.node + ' ' + S.map(c => c.t).join(' / ')); const r = a.hear([ear(l, S[0].t)]); if (!r.ok) { off.push(id + '/' + t.node + '：照着念也没过 ' + S[0].t + ' ' + r.band); break; }
    }
  });
  check(n > 100 && !bad.length && !off.length, l + '：亮出来的第一句就是这一步该说的那句（' + n + ' 次），没有空着的格子，照着念就过', bad.slice(0, 4).concat(off.slice(0, 4)));

  // 单个的词、一串数里的一个：记进空格，岛民接得上
  const CL = { N: 'n', THING: 'thing', COLOUR: 'colour' }, lost = []; let m = 0;
  steps(l).forEach(({ id, k, n: N, T }) => {
    const need = new Map(), put = (w, v) => { if (!need.has(w)) need.set(w, new Set()); [].concat(v).forEach(y => need.get(w).add(y)); }; (N.react || []).concat(...(N.next || []).map(x => (T.nodes[x] ? T.nodes[x].say.concat(T.nodes[x].react || []) : []))).forEach(x => { (x.t.match(/\{([A-Z]+)/g) || []).forEach(w => put(w.slice(1), '*')); [x.if, x.ifnot].forEach(o => Object.keys(o || {}).forEach(w => put(w, o[w]))); });   // 句子里要填的：说了什么都得记下；只当条件用的（说的是水吗）：只查条件里写的那几样，前一步说「外套」不算漏
    ['N', 'THING', 'COLOUR'].filter(c => need.has(c)).forEach(c => Object.entries(O[CL[c]]).slice(0, 20).filter(([v]) => need.get(c).has('*') || need.get(c).has(v)).forEach(([v, w]) => { const d = start(l, id, k, { nodes: [k].concat(N.next || []) }), t = d.turn(); if (!t || t.kind !== 'say') return; const r = d.hear([w.t]); if (!r.ok) return; m++; if (r.slots[c] !== v) lost.push(id + '/' + k + ' ' + w.t + ' → ' + JSON.stringify(r.slots)); }));
  });
  check(m > 20 && !lost.length, l + '：只说一个词、一个数，岛民的反应要用的都记下来了（' + m + ' 次，漏 ' + lost.length + '）', lost);

  // 没过以后：岛民的反应里没有学的人自己的国家、语言；记下来的也没有
  const leak = []; let f = 0; steps(l).forEach(({ id, k, n: N }) => { if (/tell\.(from|speak)/.test((N.take || []).join())) return; const d = start(l, id, k), t = d.turn(); if (!t || t.kind !== 'say') return; d.hear(['xx zz']); d.hear(['xx zz']); const r = d.hear(['xx zz']); f++; [O.country['country.brazil'].t, O.lang['lang.portuguese'].t].forEach(w => { if (r.react.some(x => x.t.toLowerCase().includes(w.toLowerCase()))) leak.push(id + '/' + k + ' ' + r.react.map(x => x.t).join(' ')); }); });
  check(f > 20 && !leak.length, l + '：没说出来的那一步（' + f + ' 步），岛民不把学的人自己的国家、语言说成朋友的', leak);

  // 另写的愿望
  const w = Object.keys(D.wish || {}); (D.wish ? [].concat(D.wish) : []).forEach(c => { const x = steps(l).find(({ n: N }) => N.want === c && N.say !== undefined); if (!x) return; const t = start(l, x.id, x.k).turn(); check(t.wish === 'want.' + c + '@' + l, l + '：「' + c + '」用这门语言另写的那一句（' + t.wish + '）', t); });
  if (l === 'ja') check([].concat(D.wish || []).includes('feel.good'), 'ja：feel.good 另有一句「你想说什么」', w);
});
LANGS.forEach(l => {
  // 打电话先报自己的名字：示范句、三选一都用他自己的（以前是课本里的 Ana）；没起过名字才拿样子那一句
  const nd = { talk: 'a', use: 'b' }, ph = Object.keys(nd).map(q => { const x = G.create(l + '.11.5.' + q, { course: real(l), rng: dice(7), own: { name: 'João' }, nodes: [nd[q]] }), y = G.create(l + '.11.5.' + q, { course: real(l), rng: dice(7), own: {}, nodes: [nd[q]] }); return { show: x.show()[0].t, cards: x.cards().map(z => z.t), none: y.show()[0].t }; });
  check(ph.every(x => /João/.test(x.show) && x.cards.filter(z => /João/.test(z)).length === 1 && !x.cards.some(z => /\bAna\b|アナ|安娜/.test(z) && /João/.test(x.show) && z.replace(/Ana|アナ|安娜/, '') === x.show.replace('João', '')) && !/[{}]|undefined/.test(x.none)), l + '：打电话说的是自己的名字（' + ph[0].show + '）；没起过名字用样子那一句（' + ph[0].none + '）', ph);
});
if (LANGS.includes('zh')) { const a = start('zh', 'zh.1.2.use', 'd'); a.turn(); const y = real('zh').get(real('zh').get('zh.1.2.use').nodes.d.you).t, num = /([一二三四五六七八九十]+)块/.exec(y), S = a.show(); check(num && S[0].t === y && S.every(c => !/块/.test(c.t) || c.t.includes(num[1] + '块')), '摊子上写的是' + (num || [])[0] + '，亮的是「' + S.map(c => c.t).join(' / ') + '」，不是别的价钱', [y, S]); }
// 句首的空格：英语、西语大写（拿一段真的对话，把岛民那句换成一开头就是颜色的）
['en', 'es'].filter(l => LANGS.includes(l)).forEach(l => {
  const D = JSON.parse(JSON.stringify(real(l).data)), id = l + '.1.4.use', [k, n] = Object.entries(D.talks[id].nodes).find(([, x]) => (x.take || []).includes('want.colour')), A = { en: ['{COLOUR}! Okay. {COLOUR}, here you are!', 'red', 'Red! Okay. Red, here you are!'], es: ['¡{COLOUR}! ¿{COLOUR}? El {COLOUR}.', 'rojo', '¡Rojo! ¿Rojo? El rojo.'] }[l];
  n.react = [{ id: id + '.x', t: A[0], g: 'x' }]; const d = G.create(id, { course: Course.wrap(D), own: mine(l), nodes: [k], rng: () => 0 }); d.turn(); const r = d.hear([A[1]]); check(r.ok && r.react[0] && r.react[0].t === A[2], l + '：岛民那句一开头就是颜色：第一个字母大写，句子当中的不变（' + A[2] + '）', r);
});
// 「不是，我不是秘鲁人」：不记成秘鲁；说了自己的就记自己的
if (LANGS.includes('es')) { const X = steps('es').filter(({ n: N }) => (N.take || []).includes('tell.from') && (N.take || []).includes('say.no')), g = X.map(({ id, k }) => ['No, no soy de Perú.', 'no no soy de perú', 'No soy de Perú.', 'No, no soy de Peru.', 'No, no soy peruano.', 'No, soy de Chile.'].map(h => { const d = start('es', id, k); d.turn(); const r = d.hear([h]); return [h, r.ok, r.slots.COUNTRY, d.result().slots.COUNTRY]; })); check(g.length > 0 && g.every(x => x[0][1] && !x[0][2] && !x[0][3] && x[1][1] && !x[1][3] && x[2][1] && !x[2][3] && x[3][1] && !x[3][3] && x[4][1] && !x[4][3] && x[5][3] === 'country.chile'), 'es：「No, no soy de Perú / No soy de Perú / peruano」算回答，不记成秘鲁人；「No, soy de Chile」记智利', g); }
if (LANGS.includes('zh')) { const d = start('zh', 'zh.0.4.talk', 'b'); d.turn(); const r = d.hear(['我会说·英语。']); check(r.ok && r.slots.LANG === 'lang.english', 'zh：听写里夹了一个「·」，不出错，照样听出英语', r); }

const J = require('../tools/teach/lib/judge.js');
check(!!J.expectations && fs.readFileSync(path.join(ROOT, 'teach/dialog.js'), 'utf8').replace(/\r\n/g, '\n').includes(J.expectations()), '对话定值与四门课源文件相同（node tools/teach/lib/judge.js --expect）');
// 先答错，再在同一轮改口。不能先道谢，也不能把提示后的答案记成独立说出。
LANGS.forEach(l => {
  const cases = {
    en: [
      ['6.1.talk', 'b', "No, it's half past five.", "No, it's half past six."],
      ['6.1.talk', 'b', "It's six o'clock.", "It's 6:30."],
      ['6.1.talk', 'b', "It's five thirty.", "It's six thirty."],
      ['6.1.talk', 'c', 'In the morning.', 'In the evening.'],
      ['6.1.talk', 'd', "It's nine thirty.", "It's ten to five."],
      ['6.1.talk', 'd', "It's four thirty.", "It's four fifty."],
      ['6.1.use', 'b', "It's half past two.", "It's half past eight."],
      ['1.2.use', 'b', "It's nine dollars.", "It's three dollars."],
      ['8.4.talk', 'd', 'Before dinner.', 'After dinner.'],
      ['8.4.talk', 'd', 'Once a day.', 'Twice a day.'],
      ['10.1.talk', 'a', 'A table for six, please.', 'A table for two, please.']
    ],
    es: [
      ['6.1.talk', 'c', 'De la mañana.', 'De la tarde.'],
      ['6.1.talk', 'b', 'Es la una y media.', 'Son las seis y media.'],
      ['6.1.talk', 'b', 'Son las seis.', 'Son las 6:30.'],
      ['6.1.talk', 'b', 'No, son las nueve y media.', 'No, son las seis y media.'],
      ['1.2.use', 'b', 'Cuesta siete monedas.', 'Cuesta cuatro monedas.'],
      ['8.4.use', 'c', 'Una vez al día.', 'Dos veces al día.'],
      ['8.4.use', 'c', 'Siete veces al día.', 'Dos veces al día.'],
      ['10.1.talk', 'a', 'Una mesa para cinco, por favor.', 'Una mesa para dos, por favor.']
    ],
    ja: [
      ['6.1.use', 'a', '朝の7時です。', '夜の7時です。'],
      ['6.1.use', 'a', '3時です。', '7時です。'], ['6.1.use', 'd', '2時半です。', '6時半です。'],
      ['6.1.use', 'd', 'ろくじです', 'ろくじはんです'], ['8.4.use', 'c', '一日に4回です。', '一日に2回です。'],
      ['10.1.talk', 'a', '5人です。', '2人です。']
    ],
    zh: [
      ['6.1.talk', 'd', '现在五点半。', '現在六點半。'], ['6.1.use', 'b', '早上。', '晚上。'],
      ['6.1.talk', 'd', '现在五点。', '现在6:30。'],
      ['8.4.use', 'd', '吃饭以前。', '吃饭以后。'], ['8.4.talk', 'e', '饭后', '吃饭以前。'],
      ['8.4.talk', 'e', '吃饭以后。', '吃饭以前。'],
      ['8.4.talk', 'e', '一天三次，吃饭以后。', '一天三次，吃饭以前。'],
      ['8.4.talk', 'e', '一天一次，吃饭以前。', '一天三次。'], ['8.4.use', 'd', '一天三次。', '一天两次。'],
      ['10.1.talk', 'a', '六位。', '两位。']
    ]
  }, bad = [];
  cases[l].forEach(([id, k, h, yes]) => {
    const d = start(l, l + '.' + id, k), r = d.hear([h]);
    if ((h === '朝の7時です。' && r.diff?.[0]?.t !== '夜') || (h === "It's four thirty." && r.diff?.[0]?.said !== 'thirty') || (/^(Before dinner|吃饭以前)/.test(h) && !/after|以后/i.test(r.show?.[0]?.t)) || r.ok || r.band !== 'near' || !r.diff?.length || r.react.length || !(r.again || r.show) || r.show?.some(x => x.t === '7時半です。') || d.turn()?.node !== k || d.result().turns.length) bad.push([id, k, h, r.band, r.ok, r.react.map(x => x.t)]);
    else if (!d.hear([yes]).ok || d.result().turns[0]?.alone) bad.push([id, k, yes, '再说一次']);
  });
  check(!bad.length, l + '：钟面、药、价格、人数有定值，先纠正，再听一次', bad);
  if (l === 'en') check(['我是学生', '我是中国人', 'Bonjour', 'temanku'].every(h => !start(l, 'en.0.1.talk', 'c').hear([h]).ok), '自报姓名不收别的语言整句');
});

if (LANGS.includes('zh')) {
  const d = start('zh', 'zh.1.5.talk', '', { nodes: ['b', 'c', 'd', 'e', 'f', 'g', 'h'] });
  d.hear(['我要红色的。']);
  for (let i = 0; i < 5; i++) { d.show(); d.pick(0); }
  const r = d.hear(['十二块。']);
  check(!r.ok && r.show?.[0]?.t === '十六块。' && d.hear(['十六块。']).ok, '选了红色，报成蓝色的价格要亮十六块', [r.band, r.show, d.result().slots]);
}

console.log((fails ? 'FAIL ' + fails : 'PASS') + '（' + total + ' 项）');
if (fails) process.exitCode = 1;
