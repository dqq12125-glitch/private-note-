// 今天该做什么、一节课怎么排（teach/plan.js + course.js + mean.js；tools/teach/TEACH.md §3–§5、§12、§13）：node tests/teach-plan.test.js [--only=en,ja]
// 纯 Node、不开浏览器。课是样品的两节拼成的 13 座岛（tests/fixtures/teach-plan），四门语言各跑一遍：
// 1 读内容、意思  2 每一节的每个新回声碰到 5 次、开口 3 次（半节 3 次、2 次）；同一种题不连着三道；没教过的不考；「说下来」不丢；年龄
// 3 今天该做什么的先后  4 答错、没听清、先跳过、跳出去再回来  5 不能说、听不见、不打分的跟读  6 九个假学习者各学 60 天以上
// 7 差一点照带提示记；说到一个数，记进它那一串  8 真的内容：听懂的题不能靠一个名字、一个数选对，错的选项不许也说得通
'use strict';
const path = require('path'), ROOT = path.join(__dirname, '..');
const { make, LANGS } = require('./fixtures/teach-plan/make.js');
const Course = require(path.join(ROOT, 'teach/course.js')), Know = require(path.join(ROOT, 'teach/know.js')), Mean = require(path.join(ROOT, 'teach/mean.js')), Plan = require(path.join(ROOT, 'teach/plan.js'));
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
let fails = 0, n = 0;
const check = (ok, msg, more) => { n++; if (!ok) fails++; console.log((ok ? '✓ ' : '✗ ') + msg + (!ok && more !== undefined ? '\n    ' + (typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 600) : '')); return ok; };
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg, JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
const rngOf = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const uniq = a => [...new Set(a)], flat = a => [].concat(...a), copy = x => JSON.parse(JSON.stringify(x));
const at = (d, h, m) => new Date(2026, 0, 5 + d, h || 0, m || 0).getTime();          // 第 d 天几点（本机时区）

const BIG = {}; const big = l => BIG[l] || (BIG[l] = (() => { const x = make(l, 13); return { C: Course.wrap(x.data), data: x.data, mean: x.mean }; })());
// 一个学习者：存档放在 box.S.teach 里（每次现取），钟在 box.t
function person(lang, o) {
  const B = big(lang), box = { S: { teach: { own: { name: 'Zoé', COUNTRY: Object.keys(B.data.own.country)[0], form: 'f' }, who: (o && o.who) || 'adult' } }, t: at(0, 18) }, rng = rngOf((o && o.seed) || 1);
  const mean = Mean.create({ course: B.C, lang: 'en', data: { [lang]: B.mean } });
  const p = { C: B.C, box, rng, mean, go: () => { p.K = Know.create(() => box.S.teach, { now: () => box.t }); p.P = Plan.create({ course: B.C, know: p.K, mean, rng, match: {} }); return p; } };      // 抄本的句子一模一样，打分模块会说它们分不开：这儿不用它（第 8 段用真的内容试）
  p.reload = () => { box.S = copy(box.S); return p.go(); };                           // 关掉 App 再打开：存档从 JSON 读回来
  return p.go();
}

/* ---------- 自己数、自己查（不用 plan.js 里的数） ---------- */
const DRILLS = ['ear', 'say', 'swap', 'build', 'reply'];
// 这道题碰到谁几次、开口几次。对话按所有走法里最少的算
function tally(C, s, add) {
  const mute = s.skill === 'read';
  if (s.kind === 'meet') add([s.main], 1, 1); else if (s.kind === 'ear') add(s.ids, 1, 0); else if (s.kind === 'say') add(s.ids, 1, 1);
  else if (s.kind === 'swap') s.asks.forEach(a => add(a.ids, 1, mute ? 0 : 1));
  else if (s.kind === 'build') { add(s.ids, 1, 0); if (s.speak) add(s.ids, 1, 1); }
  else if (s.kind === 'reply') add([s.main], 1, mute ? 0 : 1);
  else if (s.kind === 'talk') {
    const ways = C.paths(s.talk, s.nodes).map(w => flat(w.map(k => C.turnUses(s.talk, k))));
    uniq(flat(ways)).forEach(id => { const k = Math.min(...ways.map(w => w.filter(x => x === id).length)); for (let i = 0; i < k; i++) add([id], 1, mute ? 0 : 1); });
  }
}
// 一道题里要他认、要他说的全部回声
const askedOf = (C, s) => uniq(flat([s.kind === 'meet' ? [] : s.ids, s.main && s.kind !== 'meet' ? [s.main] : [], s.kind === 'ear' || s.kind === 'reply' || s.kind === 'build' ? flat((s.opts || []).map(x => C.uses(x))) : [], s.show ? C.uses(s.show).filter(x => s.kind !== 'meet') : [],
  flat((s.asks || []).map(a => a.ids || [])), s.kind === 'talk' ? flat(s.nodes.map(k => C.turnUses(s.talk, k))) : []]));
// 岛民说的话里有没有没教过的（最后那句 openq 不算）
const heardOf = (C, s) => { const t = s.talk && C.get(s.talk); return t ? uniq(flat((s.nodes || [s.node]).map(k => flat((t.nodes[k].say || []).map(x => x.p.map(y => y[1])))))).filter(x => C.type(x) === 'item') : []; };
const runs3 = ks => ks.some((k, i) => i > 1 && k === ks[i - 1] && k === ks[i - 2]);

// 一道题答成什么样。p 答对的比例；how：clear / 别的由 rng 定
function answer(C, s, p, rng, o) {
  const hit = () => rng() < p, say = h => { const r = rng(); if (r < p) return { band: r < p * .85 ? 'clear' : 'near' }; const z = rng();       // 没说对：给了首字母说出来的、看了整句才说出来的、还是没说出来的
    return z < .4 ? { band: 'clear', help: Math.max(0, h - 1) } : z < .8 ? { band: 'clear', help: 0, heard: z < .5 ? false : undefined } : { band: 'miss', ok: false, heard: z < .9 }; };
  const voice = h => { if (o && o.unheard && rng() < o.unheard) return rng() < .5 ? { band: 'no' } : { band: 'other' }; return say(h); };
  if (o && o.skip && DRILLS.includes(s.kind) && rng() < o.skip) return { skip: true };
  if (s.kind === 'ear' || s.kind === 'look') return { ok: hit() };
  if (s.kind === 'meet') return { ok: true };
  if (s.kind === 'say' || s.kind === 'reply') return s.by === 'voice' ? (x => (x.ok === false && s.ids.length > 1 ? Object.assign(x, { miss: [s.main] }) : x))(voice(s.help)) : { ok: hit() };
  if (s.kind === 'swap') return { asks: s.asks.map(a => (s.by === 'voice' ? voice(a.help) : { ok: hit() })) };
  if (s.kind === 'build') return s.speak ? { asks: [{ ok: hit() }, voice(2)] } : { ok: hit() };
  if (s.kind === 'letters' || s.kind === 'pair') return { asks: s.asks.map(() => ({ ok: hit() })) };
  if (s.kind === 'talk') return { turns: s.way.map(k => { const a = rng() < (o && o.alone !== undefined ? o.alone : .85); return { node: k, ids: C.turnUses(s.talk, k), ok: true, alone: s.by === 'voice' && a, by: s.by === 'voice' ? 'voice' : 'tap' }; }) };
  return {};
}
// 走完一次，边走边查；bad 里是查出来的毛病
function play(p, job, mode, opt) {
  const o = opt || {}, C = p.C, bad = [], steps = [], seen = new Set(p.K.known()), cnt = {}; let R = p.P.run(job, mode), s, i = 0;
  const no = m => { if (bad.length < 5) bad.push(m); };
  while ((s = R.next())) {
    if (++i > 400) { no('走不完'); break; }
    if (s.kind === 'ask') { R.noisy(!!o.tapWhenNoisy); continue; }
    if (R.next() !== s) no('没答完再叫一次，给的不是同一题');
    if (s.kind === 'meet') { const l = C.lesson(job.lesson); if (!l.items.includes(s.main)) no('见了别的课的 ' + s.main); if (seen.has(s.main)) no('又见了一遍 ' + s.main); }
    // 听懂的另外两个意思可以是这半节里马上要见的（画面上只有他自己的语言），声音一定是教过的
    const soon = s.kind === 'ear' && job.lesson ? C.lesson(job.lesson).items.filter(x => C.half(x) === C.half(s.main)) : [];
    askedOf(C, s).forEach(id => { if (!seen.has(id) && (id === s.main || !soon.includes(id))) no(`${s.no} ${s.kind} 考了没教过的 ${id}`); });
    if (s.kind !== 'goal') heardOf(C, s).forEach(id => { if (!seen.has(id)) no(`${s.no} ${s.kind} 岛民说了没教过的 ${id}`); });
    if (s.kind === 'ear') { if (s.opts[s.right] !== s.main && s.opts[s.right] !== s.show) no('听懂：第几个对不上'); if (uniq(s.opts).length !== s.opts.length || s.opts.length < 2) no('听懂：选项不对'); if (uniq(s.opts.map(x => Mean.key(p.mean.of(x)))).length !== s.opts.length) no('听懂：两个意思一样 ' + s.opts); }
    if (s.mix && (s.mix.length !== C.get(s.show).seg.length || s.mix.every((v, j) => v === j))) no('拼：词块没打乱 ' + s.show);
    if (s.kind === 'say' && s.by === 'voice' && !s.loose && C.type(s.show) === 'item' && C.tiny(s.show)) no('太短的单独打了分 ' + s.show);
    if (s.kind === 'meet') seen.add(s.main);
    tally(C, s, (ids, a, b) => ids.forEach(id => { const c = cnt[id] = cnt[id] || [0, 0]; c[0] += a; c[1] += b; }));
    steps.push(s); if (o.stopAt && steps.length === o.stopAt) return { R, steps, bad, cnt, stopped: true };
    const r = o.res ? o.res(s, i) : o.p === undefined ? { ok: true } : answer(C, s, o.p, p.rng, o);
    R.done(s, r); if (R.done(s, r) !== null) no('按两下记了两次');
    if (o.reload && i % o.reload === 0) { p.reload(); const j = p.P.today(); if (j.kind !== job.kind || !j.resume) { if (R.sum()) break; no('重新打开以后接不上：' + JSON.stringify(j).slice(0, 80)); } R = p.P.run(j, mode); }
    if (o.secs) p.box.t += o.secs * 1000;
  }
  const ks = steps.map(x => x.kind); if (runs3(ks)) no('同一种题连着三道：' + ks.join(' '));
  return { R, steps, bad, cnt, sum: R.sum(), kinds: ks };
}

const langs = LANGS.filter(l => !only.length || only.includes(l));

/* ==================== 1 读内容、意思 ==================== */
async function reading() {
  console.log('\n— 读内容、意思');
  const { C, data, mean } = big('en');
  eq([C.lessons.length, C.order.length, C.units.length], [65, 390, 13], '65 节、390 个回声');
  eq([C.upTo('0.2').length, C.upTo('0.2a').length, C.upTo().length, C.upTo('9.9').length], [12, 9, 390, 0], '教到哪儿：整节、上半节、全部、没有这一节');
  eq([C.type('en.hi'), C.type('en.0.1.a'), C.type('en.0.1.talk'), C.type('en.0.1.talk.a1'), C.type('en.g.im'), C.type('name.ana'), C.type('nobody')], ['item', 'line', 'talk', 'say', 'glue', 'own', null], '每种编号都认得');
  eq(C.uses('en.0.1.f'), ['en.sorry', 'en.whats_name'], '一句话用到哪几个回声'); eq([C.lessonOf('en.where_from'), C.nOf('en.where_from'), C.half('en.where_from'), C.half('en.me_too')], ['0.2', 1, 'a', 'b'], '在哪一节、第几个、哪一半');
  eq(C.concept('greet', '0.1'), ['en.hi'], '概念 → 回声'); eq(C.concept('tell.from', '0.1'), [], '还没教到的概念是空的');
  eq([C.slots('en.im_x'), C.slots('en.hi')], [['NAME'], []], '有没有空格'); eq(C.cards('en.0.1.g'), ['name.ana'], '一句话里自己的词');
  check(Object.keys(C.own('COUNTRY')).length === 4 && C.next('0.5').id === '1.1' && C.next('12.5') === null, '自己的词按类拿；下一节');
  const alt = Course.wrap({ lang: 'es', items: { 'es.x': { t: 'Encantado.', seg: ['Encantado.'], r: ['Encantado.'], self: 'm', alt: { f: { t: 'Encantada.', seg: ['Encantada.'], r: ['Encantada.'] } } } }, units: [] });
  eq([alt.view('es.x', 'f').t, alt.view('es.x', 'm').t, alt.view('es.x').t], ['Encantada.', 'Encantado.', 'Encantado.'], '说自己是男是女，写法不一样');
  const sm = Course.wrap({ lang: 'ja', items: { 'ja.a': { c: 'a', t: 'a' } }, same: { b: 'a' }, units: [{ z: 0, lessons: [{ id: '0.1', items: ['ja.a'] }] }] }); eq(sm.concept('b'), ['ja.a'], '两个概念在这门语言里是一样的');
  eq(Course.slotsIn('{THING}を{N:THING}ください。'), ['THING', 'N'], '带量词的空格也认得');
  // 装进来：Node 里 require，没有的给 null；表里有了就拿到
  globalThis.TEACH_DATA = globalThis.TEACH_DATA || {}; globalThis.TEACH_DATA.xx = data;
  check((await Course.load('xx')).lessons.length === 65 && (await Course.load('none')) === null && (await Course.loadMean('none', 'pt')) === false, 'load：有就给，没有是 null，不出错');
  check(Course.get('xx') === Course.get('xx'), '同一份课只包一次'); delete globalThis.TEACH_DATA.xx;

  const all = flat(LANGS.map(l => Mean.LANGS.filter(m => Mean.pair(l, m)).map(m => l + ':' + m)));
  check(all.length === 24 && all.includes('en:en') && !all.includes('zh:zh') && !all.includes('zh:zh-Hant') && !all.includes('es:es') && !all.includes('ja:ja'), '要学的 × 意思 = 24 对；学英语可以用英语');
  const T = { en: Object.assign({}, mean, { pt: { 'en.hi': 'Oi!', 'en.im_x': 'Eu sou {NAME}.', 'en.sorry': '' } }) }, pt = Mean.create({ course: C, lang: 'pt', data: T }), zh = Mean.create({ course: C, lang: 'zh', data: T });
  T.en.zh = { 'en.hi': '你好！' };
  eq([pt.of('en.hi'), pt.of('en.nice_meet'), pt.of('en.sorry'), pt.of('nobody')], ['Oi!', C.get('en.nice_meet').g, C.get('en.sorry').g, null], '意思：自己的语言 → 英语 → 没有'); check(!/[一-鿿]/.test(['en.im_x', 'en.nice_meet', 'want.greet', 'name.ana', 'title.0.1'].map(x => pt.of(x)).join('')), '没翻的退到英语，不退到中文');
  eq([zh.of('en.hi'), zh.of('en.im_x')], ['你好！', C.get('en.im_x').g], '中文也一样：没翻的给英语');
  eq([pt.show('en.im_x', { name: 'Zoé' }), pt.show('en.im_x')], ['Eu sou Zoé.', 'Eu sou ___.'], '意思里只有自己的名字填进去');
  const T2 = { en: Object.assign({}, T.en, { pt: Object.assign({}, T.en.pt, { 'en.this_is_x': 'Este é {NAME}.' }) }) };
  if (C.get('en.this_is_x')) eq(Mean.create({ course: C, lang: 'pt', data: T2 }).show('en.this_is_x', { name: 'Zoé' }), 'Este é ___.', '介绍朋友的 {NAME} 不填自己的名字');
  const w = pt.words('en.0.1.a'); check(w.length === 2 && w[0].t === "I'm" && w[0].g === 'I am' && w[1].t === 'Ana.', '一块一块的意思'); eq(Mean.create({ course: C, lang: 'en', data: T }).words('en.0.1.a'), [], '英语解释英语时不一词对一词');
  check(Mean.key('You (one person)!') === Mean.key('you') && Mean.key('你好。') !== Mean.key('你们好。'), '两个意思一不一样：不看括号和标点'); eq([pt.want('greet'), pt.title('0.1')], ['want greet', 'Lesson 0.1'], '「你想说什么」、这一节叫什么');
}

/* ==================== 2 一节课 ==================== */
function lessons(lang) {
  console.log('\n— 一节课 ' + lang);
  // 学过前面 i 节的人
  const ready = (who, i, seed) => { const p = person(lang, { who, seed }); p.C.lessons.slice(0, i).forEach((l, k) => { l.items.forEach(id => { p.box.S.teach.k = p.box.S.teach.k || {}; p.box.S.teach.k[id] = [3 + k % 5 + (k < i - 12 ? 9 : 0), p.K.day() - 1 - k % 4, 5, 0, 2, 2, 3, 2, 0, 1, 0, 0]; }); (p.box.S.teach.done = p.box.S.teach.done || {})[l.id] = { a: 1, b: 1 }; });
    p.C.units.forEach(u => { if (u.z < p.C.lessons[i].z) p.box.S.teach.done[u.z + '.big'] = { p: 1, g: 1 }; }); return p; };
  const res = { all: [], a: [], b: [] }; let bad = [], secs = [], few = [], warmN = [];
  for (const i of [0, 1, 2, 3, 5, 9, 24, 50]) for (const seed of [1, 2, 3]) {
    for (const half of [false, true]) {
      const p = ready('adult', i, seed);
      const l = p.C.lessons[i], go = (part, pass) => {
        const job = p.P.today({ half }); if (job.lesson !== l.id || job.part !== part) bad.push(`${l.id}：今天给的是 ${JSON.stringify(job).slice(0, 90)}`);
        const x = play(p, job); bad.push(...x.bad.map(m => `${l.id} ${part}：${m}`)); res[part].push(x);
        const talk = x.steps.filter(s => s.phase === 'talk'); if (talk.length !== 1 || talk[0].talk !== l.talk || x.steps[x.steps.length - 1].kind !== 'end') bad.push(`${l.id} ${part}：没有「说下来」`);
        const items = part === 'a' ? l.items.slice(0, 3) : l.items, [m, v] = part === 'a' ? [3, 2] : [5, 3];
        items.forEach(id => { const c = (pass || []).concat(x).reduce((z, y) => [z[0] + (y.cnt[id] || [0, 0])[0], z[1] + (y.cnt[id] || [0, 0])[1]], [0, 0]); if (c[0] < m || c[1] < v) few.push(`${l.id} ${part} ${id} ${c}`); });
        secs.push([part, x.sum.secs]); return x;
      };
      if (!half) { const x = go('all'); if (i) warmN.push(x.steps.filter(s => s.phase === 'warm').length); } else { const x = go('a'); p.box.t += 24 * 3600000; p.box.S.teach.did = null; go('b', [x]); }
    }
  }
  check(!few.length, `每个新回声：整节碰到 5 次、开口 3 次，半节 3 次、2 次（${res.all.length} 个整节、${res.a.length} 个半节，从开头到第 11 座岛）`, few.slice(0, 4));
  check(!bad.length, '没教过的不考、不见第二遍；同一种题不连着三道；选项不重样；「说下来」都在', bad.slice(0, 4));
  const mm = k => { const a = secs.filter(x => x[0] === k).map(x => x[1]); return [Math.min(...a), Math.max(...a)]; };
  check(mm('all')[1] <= 480 && mm('a')[1] <= 270 && mm('b')[1] <= 360, `全答对用的秒数：整节 ${mm('all').join('–')}，上半节 ${mm('a').join('–')}，下半节 ${mm('b').join('–')}`);
  check(warmN.every(x => x >= 3 && x <= 10), `热身 ${Math.min(...warmN)}–${Math.max(...warmN)} 题`);
  const one = res.all[1].kinds; check(['goal', 'meet', 'ear', 'say', 'swap', 'look', 'build', 'talk', 'end'].every(k => one.includes(k)) && one[0] === 'goal', '一节里该有的题型都有');
  const asks = res.all.map(x => x.steps.reduce((a, s) => a + (s.phase === 'warm' ? 0 : s.kind === 'swap' ? 3 : s.kind === 'build' ? 2 : s.kind === 'talk' ? s.way.length : DRILLS.includes(s.kind) || s.kind === 'look' ? 1 : 0), 0)); check(Math.min(...asks) >= 28 && Math.max(...asks) <= 45, `不算热身，一节回答 ${Math.min(...asks)}–${Math.max(...asks)} 次`);
  check(res.all.every(x => x.steps.filter(s => s.kind === 'swap').every(s => s.asks.map(a => a.help).join() === '0,1,2')), '换一换：第一句看着字，第二句首字母，第三句没有');
  // 年龄
  const K6 = ready('small', 5, 4), kid = play(K6, K6.P.today({ full: true })), K9 = ready('kid', 6, 4), nine = K9.P.today(), full = K9.P.today({ full: true }), xf = play(K9, full);
  check(kid.sum.part === 'a' && kid.steps.filter(s => s.kind === 'ear').every(s => s.opts.length === 2 && s.pic) && !kid.kinds.includes('look') && !kid.bad.length, '6–8 岁：一定是半节、两个选项带图、不出规矩', kid.bad);
  check(nine.part === 'a' && nine.also.some(j => j.part === 'all') && full.part === 'all' && xf.steps.filter(s => s.kind === 'look').every(s => s.fold), '9–12 岁：平常半节，可以点全节，规矩收着');
  // 先看看是哪些题：不动存档
  const q = ready('adult', 2, 1), qj = q.P.today(), before = JSON.stringify(q.box.S), st = q.P.steps(qj); check(st.length > 25 && JSON.stringify(q.box.S) === before, 'steps()：先排一遍看看，存档一个字没动');
}

// 真的课：题旁边的卡片只给课里不教的词。数字、颜色见过以后要自己想起来——以前「说 five」旁边就摆着「5 · five」，答案写在那儿，五张卡还把话筒挤出屏幕
function cards() {
  console.log('\n— 题旁边的卡片');
  for (const l of langs) {
    const g = globalThis; if (!g.window) g.window = g; require(path.join(ROOT, 'teach/data', l + '.js'));
    const C = Course.wrap(g.TEACH_DATA[l]), box = { S: { teach: { own: { name: 'Zoé', COUNTRY: 'country.china', form: 'f' }, who: 'adult' } }, t: at(0, 18) }, rng = rngOf(3);
    const K = Know.create(() => box.S.teach, { now: () => box.t }), P = Plan.create({ course: C, know: K, mean: Mean.create({ course: C, lang: 'en', data: {} }), rng, match: {} });
    const gave = []; let most = 0, seen = 0;
    for (let d = 0; d < 12; d++) {
      box.t = at(d, 18); let j = P.today(); if (j.kind === 'use') { P.used(j.lesson, { turns: [] }); j = P.next(); } if (!['lesson', 'island'].includes(j.kind)) continue;
      const R = P.run(j); let s, m = 0;
      while ((s = R.next()) && m++ < 300) {
        if (s.kind === 'ask') { R.noisy(false); continue; }
        [s.cards].concat((s.asks || []).map(a => a.cards)).forEach(c => { if (!c) return; seen += c.length; most = Math.max(most, c.length); c.forEach(w => { if (C.taughtBy(w).some(x => K.rec(x))) gave.push(s.kind + ':' + w); }); });
        R.done(s, s.kind === 'swap' ? { asks: s.asks.map(() => ({ ok: true, band: 'clear' })) } : s.kind === 'build' && s.speak ? { asks: [{ ok: true }, { ok: true, band: 'clear' }] } : { ok: true, band: 'clear' });
      }
    }
    check(C.taughtBy('n.5').length > 0 && C.taughtBy('country.japan').length === 0, l + '：数字是课里教的，国家不是');
    check(seen > 10 && most <= 2 && !gave.length, l + `：前 12 天 ${seen} 张卡片，一道题最多 ${most} 张，没有一张是课里教过的词（不把答案摆在旁边）`, { most, gave: gave.slice(0, 5) });
  }
}

/* ==================== 3 今天该做什么 ==================== */
function days() {
  console.log('\n— 今天该做什么');
  { const n = person('en'), u = n.C.units[0], x = n.P.steps({ kind: 'island', unit: u.z, lesson: '0.5', talk: u.big, who: n.C.get(u.big).who, min: 5, also: [] }); check(x[0].kind === 'talk' && x[0].way.length >= 8, '一节课都没上过的人「先聊一段试试」：整段大聊天都在，不会直接跳到收尾', x.map(s => s.kind)); }
  const p = person('en'), T = () => p.box.S.teach, day = (d, h) => { p.box.t = at(d, h || 18); }, kind = j => [j.kind, j.lesson, j.part].filter(Boolean).join(' ');
  let j = p.P.today(); check(kind(j) === 'lesson 0.1 all' && j.also.length === 1 && j.also[0].part === 'a' && j.min === 10, '第一天：第 1 节（旁边有「只有 4 分钟」），写约 10 分钟');
  play(p, j); j = p.P.today(); check(j.kind === 'use' && j.talk === 'en.0.1.use' && j.more.lesson === '0.2', '上完：「去用一下」，旁边有再上一节');
  p.P.used('0.1', { turns: [{ node: 'a', ids: ['en.hi'], ok: true, alone: true, by: 'voice' }] }); j = p.P.today(); check(j.kind === 'done' && j.hook === 'en.0.1.use.d5', '用过了：今天够了；岛民最后问的那句留到明天');
  check((T().k['en.hi'][9] & 8) === 8, '「去用一下」也记进记忆');
  check(p.P.next().hookNew === true, '同一天再上一节：首页写「在问你」，不写「昨天问你的」');
  day(1); j = p.P.today(); check(kind(j) === 'lesson 0.2 all' && j.hook === 'en.0.1.use.d5', '第二天：下一节，按钮上是昨天那句话'); check(j.hookNew === false, '第二天：才写「昨天问你的」');
  const w = play(p, copy(j)), wm = w.steps.filter(s => s.phase === 'warm'), y = uniq(flat(wm.map(s => s.ids))); check(p.C.lesson('0.1').items.every(id => y.includes(id)), '热身把昨天的 6 个都问一遍', wm.map(s => s.kind + ':' + s.main));
  const sy = uniq(flat(wm.filter(s => ['say', 'reply'].includes(s.kind)).map(s => s.ids))); check(p.C.lesson('0.1').items.every(id => sy.includes(id)) && p.K.stats().say === 6, `6 个都要出声说；说完 ${p.K.stats().say} 个变成「能说的」`, wm.map(s => s.kind + ':' + s.ids)); check(w.sum.up.length >= 5 && w.R.sum().new.length === 6, '收尾写得出哪些变成能说的、今天新的 6 个');
  p.P.notToday(); check(p.P.today().kind === 'done', '「今天不去」：不再问，明天照样下一节');
  // 只上半节 → 明天下半节
  day(2); j = p.P.today({ half: true }); play(p, j); check(p.P.today().kind === 'use', '半节上完也能「去用一下」'); day(3); j = p.P.today(); check(kind(j) === 'lesson 0.3 b', '第二天接着下半节'); play(p, j); check(T().done['0.3'].b != null && !T().done['0.3'].c, '两半上完算一节');
  // 上到一半跑掉，第二天
  day(4); j = p.P.today(); play(p, j, {}, { stopAt: 12 }); p.reload(); j = p.P.today(); check(j.resume && j.lesson === '0.4' && j.also.some(x => x.part === 'a'), '上到一半关掉：还是这一节，也能只上完上半节');
  day(5); j = p.P.today(); const r5 = play(p, j); check(j.resume && r5.steps[0].phase === 'warm' && r5.steps.filter(s => s.kind === 'meet').length < 6 && r5.sum.lesson === '0.4' && !r5.bad.length, '隔一天接着上：先热身，见过的不再见', r5.bad);
  // 大聊天
  day(6); play(p, p.P.today()); check(kind(p.P.next()) === 'island 0.5', '5 节上完：大聊天'); day(7); j = p.P.today(); check(j.kind === 'island', '第二天的大按钮是大聊天');
  const f = play(p, j, {}, { res: s => (s.kind === 'talk' ? { turns: s.way.map((k, i) => ({ node: k, ids: p.C.turnUses(s.talk, k), ok: true, alone: i % 2 === 0, by: 'voice' })) } : { ok: true }) });
  check(f.sum.talk && !f.sum.talk.pass && f.sum.talk.miss.length > 0 && f.sum.talk.miss.length <= 3 && T().done['0.big'].f != null, '一半看了提示：还差几句，记下差哪几句');
  const fx = p.P.fix(f.sum.talk.miss), fr = play(p, fx); check(fr.steps.some(s => s.kind === 'say') && fr.steps.every(s => ['say', 'ear', 'reply', 'end', 'build'].includes(s.kind)) && !T().at && fr.sum.secs <= 150 && !fr.bad.length, `差的那几句先练：${fr.sum.secs} 秒`, fr.kinds.join(' '));
  check(p.P.next().kind === 'island', '同一天还能马上再聊');
  day(8); j = p.P.today(); check(kind(j) === 'lesson 1.1 all' && j.also.some(x => x.kind === 'island'), '第二天不卡在这儿：照上新课，大聊天一直在旁边'); play(p, j);
  const isl = p.P.next().also.find(x => x.kind === 'island'); const ok = play(p, isl); check(ok.sum.talk.pass && T().done['0.big'].p != null && !T().done['0.big'].f, '再聊一次，过了');
  day(9); j = p.P.today(); check(kind(j) === 'lesson 1.2 all' && j.again === 'en.0.again' && j.stamp === 0, '隔天那 4 句就是下一节的热身'); const ag = play(p, j); check(ag.steps[1].kind === 'talk' && ag.steps[1].phase === 'warm' && ag.steps.filter(s => s.phase === 'warm').length === 1 && T().done['0.big'].g != null && ag.sum.stamp === 0, '说完盖章', ag.kinds.join(' '));
  // 到期的太多
  const m = person('en', { seed: 3 }); m.C.lessons.slice(0, 10).forEach(l => { (m.box.S.teach.done = m.box.S.teach.done || {})[l.id] = { a: 1, b: 1 }; l.items.forEach((id, k) => { (m.box.S.teach.k = m.box.S.teach.k || {})[id] = [2, m.K.day() - 3, 3, 0, 2, 1, 3, 1, 0, 1, 0, 0]; }); }); [0, 1].forEach(z => { m.box.S.teach.done[z + '.big'] = { p: 1, g: 1 }; });
  j = m.P.today(); check(j.kind === 'lesson' && j.part === 'a' && j.less && j.warm === 12 && !j.also.some(x => x.part === 'all'), '到期超过 40 个：上半节、12 个旧的，还是有新的'); const lx = play(m, j); check(lx.steps.filter(s => s.phase === 'warm').length >= 8 && lx.steps.filter(s => s.kind === 'meet').length === 3 && lx.sum.talk && !lx.bad.length, '先学 3 个新的，旧的说稳', lx.bad);
  // 找起点
  const c = person('en'); check(c.P.claim('2.1') === 60 && kind(c.P.today()) === 'lesson 2.1 all' && c.K.stats().back === 0 && c.K.stats().met === 60, '找起点跳过 10 节：从 2.1 上，不算带回来的'); check(c.K.due().length === 0, '当天不到期');
  const spread = [1, 4, 8, 14].map(d => { c.box.t = at(d, 18); return c.K.due().length; }); check(spread[0] > 0 && spread[0] < 12 && spread[3] === 60, '14 天里慢慢到期 ' + spread.join(' '));
  // 没有课了
  const e = person('en'); e.C.lessons.forEach(l => { (e.box.S.teach.done = e.box.S.teach.done || {})[l.id] = { a: 1, b: 1 }; }); e.C.units.forEach(u => { e.box.S.teach.done[u.z + '.big'] = { p: 1, g: 1 }; }); check(e.P.today().kind === 'end', '全上完了：end');
  check(p.P.minutes('a') === 4 && p.P.minutes('all') >= 4, '按钮上写几分钟');
}

/* ==================== 4 答错、没听清、跳过、时间 ==================== */
function mistakes() {
  console.log('\n— 答错、没听清、先跳过、时间');
  const p = person('en', { seed: 5 }); let bad = null, when = 0, back = [];
  const x = play(p, p.P.today(), {}, { res: (s, i) => { if (!bad && s.kind === 'ear') { bad = s.main; when = s.no; return { ok: false }; } if (bad && s.again && s.main === bad) back.push([s.no - when, s.kind, s.again]); return { ok: true }; } });
  check(back.length === 1 && back[0][0] >= 3 && back[0][2] === 1 && !x.bad.length, '答错的隔两题再来，这次对了就不再来', back);
  const p2 = person('en', { seed: 6 }), b2 = []; let id = null; play(p2, p2.P.today(), {}, { res: s => { if (s.kind === 'say' && !s.loose && (!id || s.main === id) && s.phase !== 'talk') { id = id || s.main; b2.push([s.kind, s.again, s.help]); return { ok: false, band: 'miss' }; } if (id && s.again && s.main === id) b2.push([s.kind, s.again]); return { ok: true }; } });
  check(b2[1][1] === 1 && b2[1][2] < 2 && b2.some(z => z[0] === 'ear' && z[1] === 2), '一直说不出来：第二次多给提示，第三次换成听，不再追着问', b2);
  const p5 = person('en', { seed: 6 }); play(p5, p5.P.today()); p5.box.t = at(1, 18); let w5 = null, s5 = 0, again5 = []; play(p5, p5.P.today(), {}, { res: s => { if (!w5 && s.kind === 'say' && s.help > 0 && s.ids.length === 1) { w5 = s.main; s5 = p5.K.rec(w5)[0]; return { ok: true, band: 'clear', help: 0, heard: false }; } if (w5 && s.again && s.main === w5) again5.push(s.kind); return { ok: true }; } });
  check(w5 && again5.length === 1 && p5.K.rec(w5)[0] === Math.max(1, Math.round(s5 * 35) / 100), '看了整句才说出来：当作没想起来，过两题再问', [w5, again5]);
  // 没听清：记忆不动；两题以后问一次是不是有点吵；改用点的
  const p3 = person('en', { seed: 7 }); let asked = 0; const R = p3.P.run(p3.P.today()); let s, tapAfter = null, k0 = null;
  while ((s = R.next())) { if (s.kind === 'ask') { asked++; R.noisy(true); tapAfter = R.next().by; continue; } if (s.kind === 'say' && s.by === 'voice') { k0 = JSON.stringify(p3.K.rec(s.main)); R.done(s, { band: 'no' }); if (JSON.stringify(p3.K.rec(s.main)) !== k0) asked = 99; } else R.done(s, { ok: true }); }
  check(asked === 1 && tapAfter !== 'voice' && R.sum(), '没听清不动记忆；连着两题问一次「有点吵？」，点了好就改用点的', [asked, tapAfter]);
  const p4 = person('en', { seed: 8 }); let sk = null; play(p4, p4.P.today(), {}, { res: s => { if (!sk && s.kind === 'say') { sk = s.main; return { skip: true }; } return { ok: true }; } }); check(sk && p4.K.rec(sk)[3] === 0, '先跳过：不算错');
  // 慢的人：先丢耳朵和第二句，新的没见完先见，「说下来」一定在
  for (const [sec, name] of [[14, '慢'], [25, '很慢'], [60, '非常慢']]) { const q = person('en', { seed: 9 }), z = play(q, q.P.today(), {}, { res: s => ({ ok: true, secs: s.kind === 'end' ? 0 : sec }) }); check(z.kinds.includes('talk') && z.steps.filter(y => y.kind === 'meet').length === 6 && !z.bad.length && z.steps.length < 35, `${name}的人（每题 ${sec} 秒）：${z.steps.length} 题、${Math.round(z.sum.secs / 60)} 分钟，6 个都见过、「说下来」还在`, z.bad); }
  // 每答一题就关掉 App 重开；连着答错很多
  for (const l of langs) { const q = person(l, { seed: 11 }), z = play(q, q.P.today(), {}, { p: .7, reload: 1 }); check(!z.bad.length && q.box.S.teach.done['0.1'].b != null, `${l}：每答一题就关掉重开，照样上完`, z.bad); }
  let worst = [], len = 0; for (const l of langs) for (let seed = 1; seed <= 12; seed++) { const q = person(l, { seed }), z = play(q, q.P.today(), {}, { p: seed % 3 ? .4 : 0, unheard: seed % 2 ? .3 : 0, skip: seed % 4 ? 0 : .3 }); worst.push(...z.bad); len = Math.max(len, z.steps.length); if (!z.kinds.includes('talk')) worst.push('没有说下来'); }
  check(!worst.length && len < 110, `全答错、没听清、乱跳过的人也走得完（最多 ${len} 题）`, worst.slice(0, 3));
  // 分数：有几成答对的题变了提示
  const mn = person('en', { seed: 12 }), z = play(mn, mn.P.today(), {}, { p: .85 }); check(z.sum.right / z.sum.n > .6, `八成半答对的人：${z.sum.right}/${z.sum.n}`);
}

/* ==================== 5 不方便的时候 ==================== */
function modes() {
  console.log('\n— 不能说、听不见、不打分的跟读');
  for (const l of langs) {
    const p = person(l, { seed: 2 }), x = play(p, p.P.today(), { mute: true }); check(!x.bad.length && x.steps.every(s => s.by !== 'voice') && x.kinds.includes('talk') && p.box.S.teach.done['0.1'].b != null, `${l} 不能说：一句都不用出声，照样上完、开路`, x.bad);
    p.box.t = at(1, 18); const st = p.K.stats(); check(st.say === 0 && st.back === 6 && p.K.owed().length > 0, `${l} 不算「能说的」，${p.K.owed().length} 个等你开口`);
    const y = play(p, p.P.today()), w = y.steps.filter(s => s.phase === 'warm'); check(w.length && w[0].by === 'voice' && st.say === 0 && p.K.owed().length < st.met, `${l} 下次能说话：热身先问等开口的`, w.map(s => s.kind + s.by));
    const q = person(l, { seed: 3 }), d = play(q, q.P.today(), { deaf: true }); check(!d.bad.length && d.steps.filter(s => s.kind === 'ear').every(s => s.by === 'read' && s.skill === 'read') && d.steps.filter(s => ['talk', 'reply', 'meet'].includes(s.kind)).every(s => s.text) && !d.kinds.includes('letters') && !d.kinds.includes('pair') && q.K.stats().hear === 0, `${l} 听不见：看着字挑，只算会读；岛民的话有字`, d.bad);
    const r = person(l, { seed: 4 }), f = play(r, r.P.today(), { self: true }); check(!f.bad.length && f.steps.every(s => s.by !== 'voice') && f.steps.some(s => s.aloud) && r.K.owed().length === 0, `${l} 这台手机不能识别：拼、跟着念，不欠`, f.bad);
  }
  const p = person('en', { seed: 5 }), R = p.P.run(p.P.today()); let s; while ((s = R.next()) && s.kind !== 'say') R.done(s, { ok: true }); R.mode({ mute: true }); const t = R.next(); check(t.no === s.no && t.main === s.main && t.by !== 'voice', '上到一半点「不能说」：手上这一题当场换成拼的'); R.mode({ mute: false }); check(R.next().by === 'voice', '再换回来');
}

/* ==================== 6 学很多天 ==================== */
function months(lang) {
  console.log('\n— 六十天 ' + lang);
  const who = [
    ['每天一节', { p: .88, days: d => true }],
    ['每天一节，四题里错一题', { p: .75, alone: .75, days: d => true }],
    ['每天一节，再去冒险里答 10 题', { p: .88, days: d => true, field: 10 }],
    ['一周三天', { p: .85, days: d => d % 7 < 5 && d % 2 === 0 }],
    ['孩子每天半节', { p: .8, who: 'kid', days: d => true }],
    ['中间走了 21 天', { p: .85, days: d => d < 20 || d >= 41, half20: true, to: 70 }],
    ['一直不能说', { p: .9, mode: { mute: true }, days: d => true }],
    ['总是错一半、老没听清', { p: .5, unheard: .2, skip: .05, alone: .4, days: d => d % 5 !== 4 }],
    ['晚上学，常跨过零点', { p: .85, days: d => true, hour: d => (d % 2 ? 23 : 24), min: d => (d % 2 ? 50 : 10) }],
  ];
  for (const [name, o] of who) {
    const p = person(lang, { seed: 21, who: o.who }), bad = [], note = { late: 0, lesson: 0, island: 0, back: 0, use: 0, less: 0, news: 0, onlyOld: 0, opened: 0, steps: 0, miss: 0 }; let can = 0, lastBack = -99, maxDue = 0;
    for (let d = 0; d < (o.to || 60); d++) {
      if (!o.days(d)) continue; note.opened++;
      p.box.t = at(d, o.hour ? o.hour(d) : 18, o.min ? o.min(d) : 0); p.reload();
      let fresh = 0, jobs = [], first = null;
      for (let k = 0; k < 3; k++) {
        const j = p.P.today(); if (!first) first = j.kind; jobs.push(j.kind);
        if (j.kind === 'done' || j.kind === 'end') break;
        if (j.kind === 'use') { note.use++; p.P.used(j.lesson, { turns: Object.keys(p.C.get(j.talk).nodes).map(n => ({ node: n, ids: p.C.turnUses(j.talk, n), ok: true, alone: !o.mode && p.rng() < .8, by: o.mode ? 'tap' : 'voice' })) }); continue; }
        if (j.kind === 'back') { note.back++; if (d - lastBack < 8) bad.push(`第 ${d} 天又是只复习`); lastBack = d; }
        maxDue = Math.max(maxDue, p.K.due().length);
        const stop = o.half20 && d === 19 && j.kind === 'lesson' ? 14 : 0, x = play(p, j, o.mode, { p: o.p, unheard: o.unheard, skip: o.skip, alone: o.alone, stopAt: stop });
        note.steps += x.steps.length; bad.push(...x.bad.map(m => `第 ${d} 天 ${j.kind} ${j.lesson || ''}：${m}`)); if (stop) { fresh = 1; break; }
        if (!x.sum) { bad.push(`第 ${d} 天没走完`); break; }
        if (j.kind === 'lesson') { note.lesson += j.part === 'all' ? 1 : .5; if (j.less) note.less++; fresh += x.steps.filter(s => s.kind === 'meet').length; if (!x.steps.some(s => s.phase === 'talk')) bad.push(`第 ${d} 天没有「说下来」`);
          const l = p.C.lesson(j.lesson), need = j.part === 'a' ? [3, 2] : [5, 3]; if (j.part !== 'b' && !o.mode) (j.part === 'a' ? l.items.slice(0, 3) : l.items).forEach(id => { const c = x.cnt[id] || [0, 0]; if (c[0] < need[0] || c[1] < need[1]) note.miss++; }); }
        if (j.kind === 'island') { note.island++; fresh++; }
        if (j.kind !== 'back') { const st = p.K.stats(); if (st.say < can) bad.push(`第 ${d} 天「能说的」从 ${can} 变成 ${st.say}`); can = st.say; }
      }
      if (o.field) p.K.pick({ n: o.field, rng: p.rng }).forEach(id => { const ok = p.rng() < o.p; p.K.mark(id, p.rng() < .5 ? { skill: 'say', rung: 3, ok, help: p.K.help(id), where: 'battle' } : { skill: 'hear', rung: 2, ok, where: 'battle' }); });
      if (!fresh) note.onlyOld++; note.late = Math.max(note.late, ...p.K.known().map(id => p.K.over(id)));
      const st = p.K.stats(); if (st.say < can) bad.push(`第 ${d} 天「能说的」从 ${can} 变成 ${st.say}`); can = Math.max(can, st.say); if (st.rusty > st.say) bad.push('生疏的比能说的还多');
      const big = JSON.stringify(p.box.S.teach).length; if (big > 60000) bad.push('存档太大 ' + big);
    }
    const st = p.K.stats();
    check(!bad.length && note.onlyOld === 0, `${name}：来了 ${note.opened} 天，上了 ${note.lesson} 节、${note.island} 次大聊天、捡回来 ${note.back} 次、少学一点 ${note.less} 次；带回 ${st.back}、能说 ${st.say}（生疏 ${st.rusty}）、听懂 ${st.hear}、到期最多 ${maxDue}、不够次数的 ${note.miss} 个；存档 ${Math.round(JSON.stringify(p.box.S.teach).length / 1024)} KB`, bad.length ? bad.slice(0, 3) : note);
    if (name === '每天一节') check(st.say >= st.back * .7 && note.less <= 6 && note.late < 4, `  每天学的人：七成以上变成能说的；60 天里要少学的 ${note.less} 天（最多 6 天）；没有一个到期了一直不问（最晚 ${note.late.toFixed(1)} 倍）`, [st, note]);
    if (name === '每天一节，四题里错一题') check(note.less <= 12 && note.lesson >= 42 && note.late < 5, `  四题里错一题的人：要少学的 ${note.less} 天（最多 12 天），最晚 ${note.late.toFixed(1)} 倍`, note);
    if (o.field) check(note.less <= 1 && note.lesson >= 48, '  去冒险的人：几乎没有一天要少学', note);
    if (name === '中间走了 21 天') check(note.back === 1, '  回来只有一次「捡回来」，当天就能接着上');
    if (name === '一直不能说') check(st.say === 0 && p.K.owed().length >= note.lesson * 6 && note.lesson >= 30, '  一句没说过：照样往前走，「能说的」是 0，等开口的保留每节的 6 个');
  }
}

/* ==================== 7 差一点、一个一个的数 ==================== */
function credit() {
  console.log('\n— 差一点照带提示记；说到一个数，记进它那一串');
  const p = person('en', { seed: 3 }), { K, P } = p; play(p, P.today()); p.box.t = at(1, 18); const [a, b] = p.C.lesson('0.1').items, s0 = K.rec(a)[0];
  P.used('0.1', { turns: [{ ids: [a], ok: true, alone: true, near: true, help: 1, by: 'voice' }, { ids: [b], ok: true, alone: true, by: 'voice' }] });
  const ra = K.rec(a), rb = K.rec(b); check(ra[0] < rb[0] && ra[0] > s0, '说下来差一点的：排期只往后挪一点，不当成自己全说对的', [ra, rb]);
  // 一课里加一串数：三支笔的三，记进 1–5
  const data = copy(big('en').data); Object.assign(data.items[b], { c: 'num.1-5', set: ['n.1', 'n.2', 'n.3', 'n.4', 'n.5'], say: 3 }); const C = Course.wrap(data), box = { t: at(0, 18), teach: {} }, k = Know.create(() => box.teach, { now: () => box.t }), q = Plan.create({ course: C, know: k, match: {} });
  eq([C.runs('n.3'), C.runs('n.9'), C.need(b)], [[b], [], 3], '哪个数在哪一串里，要说几个');
  k.mark(b, { skill: 'say', rung: 1, help: 0, ok: true }); box.t = at(1, 18); const r0 = copy(k.rec(b)), said = (v, x) => q.used('0.1', { turns: [Object.assign({ ids: [], got: [v], ok: true, alone: true, by: 'voice' }, x)] });
  said('n.3'); said('n.3'); said('n.5'); const same = JSON.stringify(k.rec(b)) === JSON.stringify(r0), kept = copy(box.teach.got[b]); said('n.2', { near: true });
  check(same && Object.keys(kept).length === 2 && k.rec(b)[2] === r0[2] + 1 && k.rec(b)[6] === 2 && !box.teach.got[b], '说过两个不同的数只是记着；第三个（差一点）说了，这一串算说过一次，照带提示记', [kept, k.rec(b)]);
  said('n.1', { alone: false, help: 0 }); said('n.2', { by: 'tap' }); check(!box.teach.got[b], '照着念的、用点的不算');
  q.used('0.1', { turns: [{ ids: [b], got: ['n.4'], ok: true, alone: true, by: 'voice' }] }); check(k.rec(b)[2] === r0[2] + 1 && box.teach.got[b]['n.4'] === 2, '这一步收整串、他只说了一个：只记这一个'); q.used('0.1', { turns: [{ ids: [b], ok: true, alone: true, by: 'voice' }] }); check(k.rec(b)[6] === 3 && k.rec(b)[2] === r0[2] + 2, '整串数下来的：整串都算', k.rec(b));
}

/* ==================== 8 真的内容：听懂的选项 ==================== */
function realEars(lang) {
  const Z = require(path.join(ROOT, 'tools/teach/lib/src.js')), { pack } = require(path.join(ROOT, 'tools/teach/lib/pack.js')), M = require(path.join(ROOT, 'teach/match.js'));
  const X = Z.source(lang, {}), C = Course.wrap(pack(X, { units: X.zs })), lex = M.lexOf(C), taught = M.itemsOf(C), memo = {}, has = id => uniq((C.get(id).p || []).map(q => q[1]).filter(i => /^(n|name|who)\./.test(i))).sort().join();
  const text = id => { const e = C.get(id), x = /\{/.test(e.t) && e.ex ? C.get(e.ex) : e; return /\{/.test(x.t) ? '' : x.t; }, fits = (id, t) => { const k = id + '|' + t; if (memo[k] === undefined) memo[k] = !!t && ['clear', 'near'].includes(M.judge([t], M.accepts({ id }, { course: C }), { lang, lex, own: C.data.own, glue: C.data.glue, me: {}, rivals: [], taught }).band); return memo[k]; };
  let n = 0, lines = 0; const guess = [], both = [];
  for (const seed of [1, 2, 3]) {
    const box = { t: 0, teach: { own: { name: 'Zoé', COUNTRY: 'country.brazil', form: 'f' }, who: 'adult' } }, rng = rngOf(seed), K = Know.create(() => box.teach, { now: () => box.t }), P = Plan.create({ course: C, know: K, mean: Mean.create({ course: C, lang: lang === 'en' ? 'zh' : 'en', data: {} }), rng });
    for (let d = 0; d < 12; d++) for (let k = 0; k < 3; k++) {
      box.t = at(d, 18); const j = P.today(); if (j.kind === 'done' || j.kind === 'end') break; if (j.kind === 'use') { P.used(j.lesson, { turns: [] }); continue; }
      const R = P.run(j); let s; while ((s = R.next())) {
        if (s.kind === 'ear') {
          n++; if (C.type(s.opts[0]) === 'line') { lines++; if (uniq(s.opts.map(has)).length > 1) guess.push(s.opts.map(text)); }
          s.opts.forEach((o, i) => { if (i !== s.right && (fits(o, text(s.show)) || fits(s.show, text(o)))) both.push(text(s.show) + ' ~ ' + text(o)); });
        }
        if (s.kind === 'ask') R.noisy(false); else R.done(s, s.kind === 'talk' ? { turns: s.way.map(x => ({ node: x, ids: C.turnUses(s.talk, x), ok: true, alone: true, by: 'voice' })) } : { ok: rng() < .9 });
      }
    }
  }
  check(n > 200 && lines > 30 && !guess.length && !both.length, `${lang}：${n} 道听懂的题（${lines} 道整句）：三个选项里名字和数都一样，错的没有一个也说得通`, guess.slice(0, 2).concat(both.slice(0, 4)));
}

(async () => {
  await reading(); langs.forEach(lessons); days(); mistakes(); modes(); langs.forEach(months); credit(); console.log('\n— 真的内容：听懂的选项'); langs.forEach(realEars); cards();
  console.log(fails ? `\n✗ ${fails} / ${n} 没过` : `\n✓ ${n} 项全过`); process.exit(fails ? 1 : 0);
})();
