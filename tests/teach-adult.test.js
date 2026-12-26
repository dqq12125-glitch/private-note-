// 课的成年人那一版（tools/teach/lang/<语言>/adult.json → 课程数据里的 adult → teach/course.js 的 wrap(data, aud)）：不开浏览器，一分钟以内
// 1 四门 65 节，孩子版、成年人版都够数，编号都接得上   2 成年人抽 1,000 句，没有「我去上学」「我十二岁」和酒
// 3 换过答案的每一格，两版的说法都算对；说了酒只当听懂   4 换了人马上是另一版，上到一半的课不断，旧编号照样取得到
// 5 孩子和 13–17 岁那一版和没有 adult.json 时逐字一样   6 课里换的和 adult-check.js 合好再打包的，两边各写各的，结果一样
// 7 第一个说话的人、差事、「见过谁」都跟着换   8 新句子七种界面语言都有意思
// 运行：node tests/teach-adult.test.js [--only=en,ja]
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..'), T = f => require(path.join(ROOT, f));
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), LANGS = ['en', 'es', 'ja', 'zh'].filter(l => !only.length || only.includes(l));
const Course = T('teach/course.js'), Dialog = T('teach/dialog.js'), Match = T('teach/match.js'), Plan = T('teach/plan.js'), Know = T('teach/know.js'), Mean = T('teach/mean.js');
const Z = T('tools/teach/lib/src.js'), { pack } = T('tools/teach/lib/pack.js'), AC = T('tools/teach/adult-check.js'), WORDS = T('tools/who/words.json').lesson, T0 = Date.now();
let fails = 0, total = 0;
const check = (ok, what, extra) => { total++; console.log((ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1500) : '')); if (!ok) fails++; return ok; };
const rngOf = s => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
const flat = a => [].concat(...a), uniq = a => [...new Set(a)], copy = x => JSON.parse(JSON.stringify(x));
const sorted = o => (Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, sorted(o[k])])) : o), same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const DATA = l => { require(path.join(ROOT, 'teach/data', l + '.js')); return globalThis.TEACH_DATA[l]; };
const says = n => [].concat(n.say || [], n.react || [], n.openq || []);
const inTalks = (D, f) => Object.keys(D.talks).forEach(t => Object.keys(D.talks[t].nodes).forEach(k => f(D.talks[t].nodes[k], t, k)));

// 成年人那一版里还留着、看着像的（都看过）：说的是别人几岁、别的东西几岁，或者是词本身，或者是说以前
const LEFT = {
  en: { 'en.12.5.x9': '说的是以前的老师' }, es: {},
  ja: { 'ja.2.2.u': '弟弟十岁', 'ja.2.5.n9': '答「她几岁」', 'ja.7.5.k': '问别人是不是十岁' },
  zh: { 'zh.wo_shangxue': '这个词本身：成年人也有在上学的', 'zh.4.1.f': '同一个词的样子句：现在不上班，在上学' } };
const NEED = { swap: 3, look: 1, new: 4, extra: 6 };                                     // 和 tools/teach/check.js 的 ROLES 一样

LANGS.forEach(l => {
  console.log('\n— ' + l);
  const D = DATA(l), A = D.adult || {}, kid = Course.wrap(D, 'child'), old = Course.wrap(D, 'adult'), rng = rngOf(7);
  if (!check(!!D.adult && old.grown && !kid.grown, l + '：课程数据里有成年人那一份（新句子 ' + Object.keys(A.lines || {}).length + '，换 ' + Object.keys(A.swap || {}).length + '，藏 ' + (A.hide || []).length + '）')) return;

  /* 1 */
  [['孩子版', kid], ['成年人版', old]].forEach(([name, C]) => {
    const bad = [], D1 = C.data;
    C.lessons.forEach(x => {
      const L = x.lines.map(id => D1.lines[id]), n = r => L.filter(q => q.role === r).length; Object.keys(NEED).forEach(r => { if (n(r) < NEED[r]) bad.push(x.id + ' ' + r + ' 只有 ' + n(r)); });
      if (L.length - n('talk') < 14) bad.push(x.id + ' 一共只有 ' + (L.length - n('talk')) + ' 句'); if (new Set(x.lines).size !== x.lines.length) bad.push(x.id + ' 有重的');
      const sw = L.filter(q => q.role === 'swap'); if (!(sw[0].uses || []).some(u => sw.every(q => q.uses.includes(u)))) bad.push(x.id + ' 换一换的几句不是同一个样子');
      const k = D1.look[x.look]; if (!k || k.ex.concat(k.ask).some(id => !C.get(id)) || new Set(k.ex).size !== k.ex.length) bad.push(x.id + ' 看一看');
      [x.talk, x.use].forEach(t => { if (!D1.talks[t] || C.paths(t).length < 1) bad.push(x.id + ' 对话 ' + t); });
    });
    Object.keys(D1.lines).forEach(id => { const e = D1.lines[id], x = C.lesson(C.lessonOf(id)); if (!x || !x.lines.includes(id)) bad.push(id + ' 不在哪一节里'); (e.uses || []).forEach(u => { if (!D1.items[u] || C.at(u) > C.at(id)) bad.push(id + ' 用到还没教的 ' + u); }); });
    inTalks(D1, (n, t, k) => { if (n.you && !C.get(n.you)) bad.push(t + '/' + k + ' 示范 ' + n.you); });
    check(C.lessons.length === 65 && !bad.length, l + '：' + name + ' 65 节都够数（换一换 3、看一看 1、新句 4、多的 6，一共 14 句以上），编号都接得上', bad.slice(0, 8));
  });
  check(kid.order.length === old.order.length && kid.lessons.every((x, i) => x.id === old.lessons[i].id && same(x.items, old.lessons[i].items)), l + '：两版教的词和句型一个不差，学到哪不受换人影响');

  /* 2 */
  const bad = new RegExp(WORDS[l].join('|'), 'iu'), wine = /\b(?:beer|wine|cerveza|vino)\b|ビール|ワイン|啤酒|红酒|葡萄酒/iu, pool = C => Object.keys(C.data.items).concat(Object.keys(C.data.lines)), hit = (C, id) => bad.test(C.get(id).t);
  const P1 = pool(old), got = new Set(); for (let i = 0; i < 1000; i++) { const id = P1[Math.floor(rng() * P1.length)]; if (hit(old, id) && !LEFT[l][id]) got.add(id + ' ' + old.get(id).t); }
  check(!got.size, l + '：成年人抽 1,000 句，没有「我去上学」「我十二岁」和酒', [...got]);
  const rest = P1.filter(id => hit(old, id)), all = pool(kid).filter(id => hit(kid, id)); check(rest.every(id => LEFT[l][id]) && Object.keys(LEFT[l]).every(id => rest.includes(id)), l + '：' + P1.length + ' 句全看一遍，也只剩登记过的 ' + rest.length + ' 句（孩子那版有 ' + all.length + ' 句，还在）', rest.filter(id => !LEFT[l][id])); check(all.length > rest.length, l + '：孩子那版的「我去上学」没被换掉');
  const drunk = []; [kid, old].forEach(C => { pool(C).forEach(id => { if (wine.test(C.get(id).t)) drunk.push(id); }); inTalks(C.data, (n, t, k) => says(n).forEach(s => { if (wine.test(s.t)) drunk.push(t + '/' + k); })); }); Object.keys(D.own).forEach(c => Object.keys(D.own[c]).forEach(id => { if (wine.test(JSON.stringify(D.own[c][id]))) drunk.push(id); }));
  check(!drunk.length, l + '：两版都没有酒，自己的词里也抽不到', drunk);

  /* 3 */
  const cells = Object.keys(old.data.also), wrong = []; let n = 0;
  const ear = s => (l === 'ja' || l === 'zh' ? s.replace(/[、。！？，…\s]/g, '') : s.replace(/[¿¡!?.,]/g, '').toLowerCase()), OWN = { name: 'Leo', COUNTRY: 'country.brazil', LANG: 'lang.portuguese' };
  cells.forEach(s => {
    const i = s.lastIndexOf('/'), t = s.slice(0, i), k = s.slice(i + 1), two = uniq([kid.data.talks[t].nodes[k].you, old.data.talks[t].nodes[k].you].filter(Boolean));
    [['孩子版', kid], ['成年人版', old]].forEach(([name, C]) => two.forEach(id => { const e = kid.get(id) || old.get(id); if (/\{/.test(e.t)) return; uniq([e.t].concat(Object.values(e.alt || {}).map(v => v.t))).forEach(x => {
      const d = Dialog.create(t, { course: C, own: OWN, nodes: [k], rng: rngOf(3) }); d.turn(); const r = d.hear([ear(x)]); n++; if (!r.ok || r.band !== 'clear') wrong.push(name + ' ' + s + ' ' + x + ' → ' + r.band);
      const m = Match.judge([ear(x)], Match.accepts(C.data.talks[t].nodes[k].take ? C.data.talks[t].nodes[k] : { id }, { course: C }), Match.options(C, { me: { name: 'Leo' } })); if (!/^(clear|near)$/.test(m.band)) wrong.push(name + ' 练习 ' + s + ' ' + x + ' → ' + m.band);      // 「接话」那种题只看这一格收什么
    }); }));
  });
  check(cells.length > 2 && same(cells.slice().sort(), Object.keys(kid.data.also).sort()) && !wrong.length, l + '：换过答案的 ' + cells.length + ' 格，两版互相说对方那句，' + n + ' 次都算对', wrong.slice(0, 8));
  const DRINK = { en: ["I'd like a beer please", 'a beer please', "I'd like a glass of wine please"], es: ['quiero una cerveza por favor', 'un vino por favor'], ja: ['ビールをください', 'ワインをください'], zh: ['我要啤酒', '我要红酒'] }[l], deaf = [];
  [kid, old].forEach(C => DRINK.forEach(x => { const d = Dialog.create(l + '.1.3.talk', { course: C, own: OWN, nodes: ['a'], rng: rngOf(3) }); d.turn(); const r = d.hear([x]); if (!r.ok || Object.values(r.slots).some(v => v !== '?') || r.react.concat(r.say || []).some(s => wine.test(s.t || s))) deaf.push(x + ' → ' + r.band + ' ' + JSON.stringify(r.slots)); }));
  check(!deaf.length, l + '：他自己说要啤酒、要酒：听懂，算对，不跟着念，也不记是什么', deaf);

  /* 4 */
  let who = 'child'; const was = globalThis.EchoWho; globalThis.EchoWho = { aud: () => who, band: () => (who === 'child' ? 'kid' : who) };
  try {
    const C = Course.get(l), a = Object.keys(A.swap).find(x => A.lines[A.swap[x]]), b = A.swap[a], seen = () => [C.grown, Object.keys(C.data.lines).includes(b), Object.keys(C.data.lines).includes(a), C.linesOf(null).includes(b)];
    const k1 = seen(); who = 'adult'; const g1 = seen(); who = 'teen'; const t1 = seen(); who = 'child'; const k2 = seen();
    check(same(k1, [false, false, true, false]) && g1[0] && g1[1] && g1[3] && same(t1, k1) && same(k2, k1) && Course.get(l) === C, l + '：换了人，手里那份课马上就是另一版；13–17 岁用孩子那版；换回来也对', [k1, g1, t1, k2]);
    const lost = []; ['child', 'adult'].forEach(w => { who = w; Object.keys(D.lines).concat(Object.keys(A.lines), Object.keys(D.items)).forEach(id => { if (!C.get(id) || !C.get(id).t || !C.lessonOf(id)) lost.push(w + ' ' + id); }); }); check(!lost.length, l + '：两版的编号，谁在用都取得到，也知道是哪一节的', lost.slice(0, 8));
    // 上到一半换人：从换的那一刻起，出的题里没有另一版才有的句子；这一节照样上得完
    const foreign = x => { const out = []; (function go(v) { if (typeof v === 'string') { if (/^[a-z]{2}\.\d+\./.test(v) && C.mine(v) !== v) out.push(v); } else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (k !== 'also') go(v[k]); }); })(x); return out; };
    const done = s => (s.kind === 'swap' ? { asks: s.asks.map(() => ({ ok: true, band: 'clear' })) } : s.kind === 'build' && s.speak ? { asks: [{ ok: true }, { ok: true, band: 'clear' }] } : { ok: true, band: 'clear' });
    const mixed = [], ends = []; let steps = 0;
    const rows = uniq(Object.keys(A.swap).concat(A.hide).map(id => kid.lessonOf(id))).filter((x, i) => i % 3 === 0).slice(0, 4);
    [['child', 'adult'], ['adult', 'child']].forEach(([from, to]) => rows.forEach((les, ri) => {
      who = from; const i = C.lessons.findIndex(x => x.id === les), S = { own: { name: 'Zoé', form: 'f' }, done: {}, k: {} }; C.lessons.slice(0, i).forEach(x => { S.done[x.id] = { a: 1, b: 1 }; x.items.forEach(q => { S.k[q] = [3, 98, 5, 0, 2, 2, 3, 2, 0, 1, 0, 0]; }); });
      let box = { teach: S }; const K = Know.create(() => box.teach, { now: () => 1e12 }), P = Plan.create({ course: C, know: K, mean: Mean.create({ course: C, lang: 'en', data: {} }), rng: rngOf(11 + ri), match: {} });
      let R = P.run({ kind: 'lesson', lesson: les, part: 'all', min: 10, also: [] }), s, m = 0, last = ''; const cut = 4 + ri * 5;
      while ((s = R.next()) && m++ < 120) { if (m === cut) { who = to; if (ri % 2) { box = copy(box); R = P.run({ kind: 'lesson', lesson: les, part: 'all', min: 10, also: [] }); } s = R.next(); if (!s) break; } steps++; last = s.kind; const f = foreign(s); if (f.length) mixed.push(les + ' 第 ' + m + ' 题 ' + s.kind + ' ' + f.join(' ')); if (s.kind === 'ask') { R.noisy(false); continue; } R.done(s, done(s)); }
      if (m >= 120 || m < 12) ends.push(from + ' → ' + to + ' ' + les + '：' + m + ' 题，最后是 ' + last);
    }));
    check(!mixed.length && !ends.length, l + '：' + rows.join('、') + ' 上到一半换人（两个方向，一半是关掉重开）：' + steps + ' 题里没有另一版的句子，都上得完', mixed.slice(0, 6).concat(ends));
  } finally { if (was === undefined) delete globalThis.EchoWho; else globalThis.EchoWho = was; }

  /* 5 */
  const bare = Object.assign({}, D); delete bare.adult; const face = C => JSON.stringify([C.data, C.lessons, C.order, C.units, C.linesOf(null), Object.keys(C.data.lines)]);
  check(face(Course.wrap(bare)) === face(kid) && face(kid) === face(Course.wrap(D, 'teen')) && face(kid) === face(Course.wrap(D)), l + '：孩子版、13–17 岁那版，和没有 adult.json 时逐字一样（成年人的句子数不到，也存不下来）');
  const X = Z.source(l), E1 = pack(X), strip = d => { const x = Object.assign({}, d); delete x.adult; x.items = Object.fromEntries(Object.entries(d.items).map(([id, e]) => { const y = Object.assign({}, e); delete y.clash; return [id, y]; })); return x; };
  check(same(strip(D), strip(E1)), l + '：teach/data 里孩子那部分就是 uNN.json 打出来的（改了课没重新打包这里会红）'); check(same(D.adult, pack(X, { adult: 1 }).adult), l + '：teach/data 里成年人那部分就是 adult.json 打出来的');

  /* 6 */
  { const errs = [], M = AC.merge(AC.raw(l), X.adult, errs), look = A.look || {}, back = flat(Z.plan().S.units.map(u => u.lessons)).map(x => [x, x.who, x.errand && copy(x.errand)]); AC.recast(M, X.adult); const Y = Z.source(l); Y.units = M.units; Y.tests = M.tests; Z.index(Y); const E2 = copy(pack(Y)), w = old.data, diff = []; back.forEach(([x, w1, er]) => { x.who = w1; if (er) x.errand = er; });      // recast 改的是几门语言共用的那份计划：打包完放回去
    ['items', 'lines', 'talks'].forEach(k => uniq(Object.keys(w[k]).concat(Object.keys(E2[k]))).forEach(id => { const a = Object.assign({}, w[k][id]); delete a.clash; if (!same(a, E2[k][id])) diff.push(k + ' ' + id); }));
    Object.keys(E2.look).forEach(id => { if (!same(w.look[(look[id] && look[id].id) || id], E2.look[id])) diff.push('look ' + id); });
    w.units.forEach((u, i) => { const e = copy(E2.units[i]); e.lessons.forEach(x => { if (look[x.look] && look[x.look].id) x.look = look[x.look].id; }); if (!same(u, e)) diff.push('第 ' + u.z + ' 座岛'); });
    check(!errs.length && !diff.length, l + '：课里换出来的成年人版，和 adult-check.js 合好再打包的一样', errs.concat(diff).slice(0, 8)); }

  /* 7 */
  const L1 = C => C.lesson('0.1'), L5 = C => C.lesson('0.5'), L4 = C => C.lesson('0.4'), t1 = old.data.talks[l + '.0.1.talk'];
  check(L1(kid).who === 'sam' && L1(old).who === 'rosa' && t1.who === 'rosa' && L5(old).errand.who === 'rosa' && old.data.talks[L5(old).use].who === 'rosa' && L4(old).errand.next.who === 'rosa' && !!old.units[0].cast.rosa, l + '：第一个跟成年人说话的是 Rosa，0.5 的差事、0.4 最后喊人的那句也是她（孩子还是 Sam）', [L1(old).who, L5(old).errand, L4(old).errand]);
  const sam = []; Object.keys(A.who || {}).forEach(t => { if (A.who[t].who) Object.values(old.data.talks[t].nodes).forEach(n1 => says(n1).forEach(s => { if (/\bSam\b|サム|山姆/.test(s.t)) sam.push(t + ' ' + s.t); })); }); check(!sam.length, l + '：换成 Rosa 的那几段里，她不说自己是 Sam', sam);

  /* 8 */
  const ids = Object.keys(A.lines).concat(flat(Object.keys(A.who || {}).map(t => Object.values(A.who[t].say || {}).map(s => t + '.' + s.id))), Object.values(A.look || {}).filter(v => v.id).map(v => v.id)), miss = []; let uis = 0;
  Z.pairs(l).forEach(m => { require(path.join(ROOT, 'teach/data', 'mean-' + l + '-' + m + '.js')); uis++; const M = globalThis.TEACH_MEAN[l][m], W = Mean.create({ course: old, lang: m }); ids.forEach(id => { const g = m === 'en' ? W.of(id) || W.of(id.replace(/\.(\w+)$/, '.$1')) : M[id]; if (!g || /\{\}|undefined/.test(typeof g === 'string' ? g : JSON.stringify(g))) miss.push(m + ' ' + id); }); });
  check(ids.length > 20 && !miss.length, l + '：新写的 ' + ids.length + ' 句，' + uis + ' 种界面语言都有意思', miss.slice(0, 10));
});

console.log('\n' + (fails ? 'FAIL（' + fails + ' / ' + total + '）' : 'PASS（' + total + ' 项）') + '  ' + ((Date.now() - T0) / 1000).toFixed(0) + ' 秒');
process.exit(fails ? 1 : 0);
