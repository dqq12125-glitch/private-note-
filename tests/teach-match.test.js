// 听到的话对不对（teach/match.js，TeachMatch；tools/teach/TEACH.md §5、§7、§9）：不开浏览器，几秒出结果
// 1 对的、差一点的、单子里没有的国家、一口气两件、后面还说了一大段；错的：问句、换了人、倒过来、别的词、只说名字、闲聊 —— 四门语言各数一遍
// 2 另外写的一批（tests/fixtures/teach/held.json，写的时候没看代码）：数对的有几句没过、错的有几句过了；已知的写在 known 里，多了少了都报
// 3 交叉考：每个回声，拿别的回声、别的句子来答，一句都不许过；自己的每种写法都要「听清了」
// 4 听到的名字、难听的话不交出去   5 说话当中能不能停   6 「Sorry? / 慢一点」   7 打字（罗马字、拼音）   8 成串的数   9 慢不慢   10 加载时什么都不做
// 运行：node tests/teach-match.test.js [--only=en,ja]     样品课在 tests/fixtures/teach/<语言>.json
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures', 'teach');
const M = require('../teach/match.js'), Course = require('../teach/course.js');
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const LANGS = ['en', 'es', 'ja', 'zh'].filter(l => !only.length || only.includes(l));
let fails = 0, total = 0;
const check = (ok, what, extra) => { total++; console.log((ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1600) : '')); if (!ok) fails++; };
const load = n => JSON.parse(fs.readFileSync(path.join(FX, n + '.json'), 'utf8'));
const CASES = load('cases'), HELD = load('held'), BOX = {};
const box = l => BOX[l] || (BOX[l] = (() => {
  const D = load(l), c = Course.wrap(D), who = D.own.who['who.leo'].t, acc = id => M.accepts({ take: [D.items[id].c] }, { course: c });
  return { D, c, who, acc, J: (id, h, me) => { const a = acc(id); return M.judge([].concat(h), a, M.options(c, { who, me, accepts: a })); } };
})());
const PASS = r => r.band === 'clear' || r.band === 'near';
const sum = { right: 0, failed: 0, near: 0, wrong: 0, passed: 0 };

/* ==================== 1 ==================== */
LANGS.forEach(l => {
  const { J } = box(l), K = CASES[l], line = [];
  const run = (name, list, ok, right) => { const bad = []; let n = 0; list.forEach(([id, hs, al]) => [].concat(hs).forEach(h => { n++; const r = J(id, h); if (right) { sum.right++; if (!PASS(r)) sum.failed++; else if (r.band === 'near') sum.near++; } else { sum.wrong++; if (PASS(r)) sum.passed++; } if (!ok(r, al)) bad.push([id, h, r.band, r.score, r.slots, r.also]); })); line.push(name + ' ' + n + (bad.length ? ' 错 ' + bad.length : '')); return bad; };
  const bad = [].concat(
    run('对的', K.yes, r => r.band === 'clear', true), run('差一点', K.near, r => r.band === 'near', true),
    run('单子里没有的', K.open, r => PASS(r) && Object.values(r.slots).includes('?'), true),
    run('一口气两件', K.two, (r, al) => r.band === 'clear' && (!al || (al.length === r.also.length && al.every(x => r.also.includes(x)))), true),
    run('后面一大段', K.long, r => r.band === 'near', true),
    ...Object.entries(K.no).map(([g, L]) => run('错的·' + ({ question: '问句', person: '换了人', turned: '倒过来', word: '别的词', name: '只说名字 / 别的句', chat: '闲聊' }[g] || g), L, r => !PASS(r), false)));
  check(!bad.length, l + '：' + line.join('，'), bad);
});

/* ==================== 2 ==================== */
LANGS.forEach(l => {
  const { J } = box(l), H = HELD[l], miss = [], got = []; let y = 0, w = 0, near = 0;
  Object.entries(H.yes).forEach(([id, L]) => L.forEach(h => { y++; const r = J(id, h); if (!PASS(r)) miss.push(h); else if (r.band === 'near') near++; }));
  Object.entries(H.no).forEach(([id, L]) => L.forEach(h => { w++; if (PASS(J(id, h))) got.push(h); }));
  sum.right += y; sum.failed += miss.length; sum.near += near; sum.wrong += w; sum.passed += got.length;
  const same = (a, b) => JSON.stringify(a.slice().sort()) === JSON.stringify(b.slice().sort());
  check(same(miss, H.known.yes) && same(got, H.known.no), l + '：另外写的一批，对的 ' + y + ' 句没过 ' + miss.length + '（差一点 ' + near + '），错的 ' + w + ' 句过了 ' + got.length + (miss.length + got.length ? '：' + miss.concat(got).join(' / ') : ''), { miss, got, known: H.known });
});

/* ==================== 3 ==================== */
LANGS.forEach(l => {
  const { D, c, who, acc } = box(l), cj = l === 'ja' || l === 'zh', by = (en, es, ja, zh) => ({ en, es, ja, zh }[l]);
  const V = { NAME: by('Joao', 'Joao', 'ジョアン', '若昂'), COUNTRY: by('Vietnam', 'Vietnam', 'ベトナム', '越南'), LANG: by('Portuguese', 'portugués', 'ポルトガル語', '葡萄牙语'), LANG2: by('English', 'inglés', '英語', '英语'), N: '3', WHO: who };
  const TH = { un: by('a tea', 'un té'), pl: by('teas', 'tés'), m: '杯茶', '': by('tea', 'té', 'お茶', '茶') };
  const fill = t => t.replace(/\{N:THING\}/g, '3杯').replace(/\{THING(?::(\w+))?\}/g, (m, f) => TH[f || '']).replace(/\{([A-Z]+)(\d?)(?::\w+)?\}/g, (m, k, n) => V[k + n] || V[k]);
  const pun = s => (cj ? s.replace(/[、。！？，]/g, '') : s.replace(/[¿¡!?.,]/g, '').toLowerCase());
  const pool = Object.entries(D.items).map(([id, x]) => ({ id, c: x.c, t: pun(fill(x.t)), u: [id] })).concat(Object.entries(D.lines).map(([id, x]) => ({ id, c: '', t: pun(fill(x.t)), u: x.uses })));
  const own = [], cross = []; let a = 0, b = 0;
  Object.entries(D.items).forEach(([id, it]) => {
    const A = acc(id), o = M.options(c, { who, accepts: A });
    A.forEach(x => { a++; const h = pun(fill(x.t)), r = M.judge([h], A, o); if (r.band !== 'clear' && !(/^\{NAME\}[.。]?$/.test(x.t) && r.band === 'near')) own.push([id, h, r.band, r.score, r.rival]); });
    // 「我要一杯茶」拿来答「要几个」也真的对，不算
    pool.forEach(q => { if (q.u.includes(id) || q.c === it.c || (/^want\./.test(q.c) && /^want\./.test(it.c))) return; b++; const r = M.judge([q.t], A, o); if (PASS(r)) cross.push([id, q.id, q.t, r.band, r.score]); });
  });
  sum.right += a; sum.failed += own.length; sum.wrong += b; sum.passed += cross.length;
  check(!own.length, l + '：自己的 ' + a + ' 种写法（没有标点、小写、数字）都「听清了」', own);
  check(!cross.length, l + '：拿别的 ' + b + ' 句来答，过了 ' + cross.length, cross);
});

/* ==================== 4 名字、难听的话 ==================== */
LANGS.forEach(l => {
  const { J, D, c, who } = box(l), id = { en: 'en.im_x', es: 'es.me_llamo_x', ja: 'ja.x_desu', zh: 'zh.wo_jiao_x' }[l], th = { en: 'en.this_is_x', es: 'es.este_es_x', ja: 'ja.kochira_x', zh: 'zh.zhe_shi_x' }[l];
  const say = { en: n => `my name is ${n}`, es: n => `me llamo ${n}`, ja: n => `私は${n}です`, zh: n => `我叫${n}` }[l], odd = { en: 'Zulfikar', es: 'Zulfikar', ja: 'ズルフィカル', zh: '祖菲卡' }[l];
  const r1 = J(id, say(odd)), r2 = J(id, say(odd), { name: 'João' }), all = JSON.stringify([r1, r2]);
  check(r1.band === 'clear' && r1.slots.NAME === true && !all.includes(odd) && r1.heard.includes('___') && r2.heard.includes('João'), l + '：听到的名字哪儿都不留，只写他自己取的名字（' + r1.heard + ' / ' + r2.heard + '）', all);
  // 没过的时候也不露出来：听成了别的、别的地方说到名字
  const w = { en: ['you are ' + odd, 'is he ' + odd], es: ['eres ' + odd], ja: [odd + 'さんですか'], zh: ['你是' + odd + '吗'] }[l].map(h => J({ en: 'en.where_from', es: 'es.de_donde_eres', ja: 'ja.dokokara', zh: 'zh.na_guo_ren' }[l], say(odd)));
  check(w.every(r => !PASS(r) && !JSON.stringify(r).includes(odd)), l + '：答非所问的时候，说过的名字也不露出来（' + w[0].heard + '）', w);
  const t3 = J(th, { en: 'this is ' + odd, es: 'este es ' + odd, ja: 'こちらは' + odd + 'です', zh: '这是' + odd }[l], { name: 'João' });
  check(PASS(t3) && t3.heard.includes('___') && !t3.heard.includes('João'), l + '：「这是…」里别人的名字写 ___，不写成他自己的（' + t3.heard + '）', t3);
  // 难听的话：名单只存指纹；这里拿一个编出来的词当成难听的
  const bad = { en: 'blorfo', es: 'blorfo', ja: 'ぶろるふぉ', zh: '布洛佛' }[l], fp = M._.finger(bad), R = M._.RUDE[l]; check(R.size > 0 && !R.has(fp), l + '：难听的话有名单（' + R.size + ' 个，只存指纹）'); R.add(fp);
  const q = J(id, say(bad)), q2 = J(id, bad); R.delete(fp);
  check(!PASS(q) && q.rude && q.heard === '' && q.band === 'no' && q2.rude && q2.heard === '' && !JSON.stringify([q, q2]).includes(bad), l + '：说了难听的话：不算答对、不显示、只当「差一点，再来」', [q, q2]);
  const st = J(id, say('f***')); check(st.heard === '' && !PASS(st), l + '：识别自己打了星号的也一样', st); void D; void c; void who;
});

/* ==================== 5 说话当中 ==================== */
LANGS.forEach(l => {
  const { c, who, acc } = box(l), K = { en: ['en.im_from_x', ["I'm", "I'm from", "I'm from Brazil"], 'en.im_x', ['My name is', 'My name is Ana', 'My name is Ana Maria']], es: ['es.soy_de_x', ['soy', 'soy de', 'soy de Brasil'], 'es.me_llamo_x', ['me llamo', 'me llamo Ana', 'me llamo Ana María']], ja: ['ja.x_kara', ['ブラジル', 'ブラジルから来', 'ブラジルから来ました'], 'ja.x_desu', ['ジョアン', 'わたしはジョアン', 'わたしはジョアンです']], zh: ['zh.wo_shi_x_ren', ['我是', '我是巴西', '我是巴西人'], 'zh.wo_jiao_x', ['我叫', '我叫若', '我叫若昂']] }[l];
  const live = id => { const a = acc(id); return M.live(a, M.options(c, { who, accepts: a })); };
  const A = live(K[0]), steps = K[1].map((h, i) => { A.hear(h, 1000 * (i + 1)); return [A.done(1000 * (i + 1) + 300), A.done(1000 * (i + 1) + 650)]; });
  check(!steps[0][1] && steps[steps.length - 1][1], l + '：句型齐了、空格里有词、停住 0.6 秒就停；没说完不停', steps);
  const B = live(K[2]), last = K[3][K[3].length - 1]; B.hear(K[3][0], 0); const early = B.done(900); B.hear(last, 1000); const a1 = B.done(1300), a2 = B.done(1650);
  check(!early && !a1 && a2, l + '：名字要等字停住（0.3 秒不停、0.65 秒停）', [early, a1, a2]);
});

/* ==================== 6 Sorry? / 慢一点 ==================== */
LANGS.forEach(l => {
  const { c } = box(l), o = M.options(c, {}), K = { en: [['Sorry?', 'sorry', 'pardon', 'can you say that again', 'again please', 'what'], ['slowly please', 'Slowly, please.', 'more slowly please', 'can you speak slowly'], ["I'm sorry I'm late", "what's your name", 'Hi', 'I speak English']], es: [['¿Perdón?', 'perdón', 'otra vez por favor', 'cómo'], ['más despacio por favor', 'despacio'], ['cómo te llamas', 'cómo estás', 'hola']], ja: [['すみません、もう一度お願いします', 'もう一度お願いします', 'え'], ['ゆっくりお願いします', 'もっとゆっくりお願いします'], ['すみません、お名前は', 'お願いします', 'こんにちは']], zh: [['请再说一遍', '再说一遍', '什么'], ['请慢一点', '慢一点', '慢慢说'], ['你叫什么名字', '你好', '这是什么']] }[l];
  const got = K.map((L, i) => L.filter(h => M.ask([h], o) !== ['again', 'slow', ''][i]).map(h => h + ' → ' + (M.ask([h], o) || '—')));
  check(!got[0].length && !got[1].length && !got[2].length, l + '：「再说一遍」' + K[0].length + ' 种、「慢一点」' + K[1].length + ' 种认得出，别的话不当成是（' + K[2].length + '）', got);
});

/* ==================== 7 打字 ==================== */
[['en', 'en.im_from_x', ['im from brazil', "I'm from Brazil", 'i am from brasil'], ['im ana', 'are you from brazil']], ['es', 'es.soy_de_x', ['soy de brasil', 'Soy de Japon'], ['eres de brasil']], ['ja', 'ja.x_kara', ['burajiru kara kimashita', 'ブラジルから来ました', 'watashi wa nihon kara kimashita'], ['burajiru desu ka', 'konnichiwa']], ['ja', 'ja.yoroshiku', ['yoroshiku onegaishimasu', 'よろしくおねがいします'], ['ohayou']], ['zh', 'zh.wo_shi_x_ren', ['wo shi baxi ren', 'wǒ shì bā xī rén', '我是巴西人'], ['ni shi baxi ren ma', 'wo jiao ana']], ['zh', 'zh.wo_jiao_x', ['wo jiao ana', 'wo jiao ana, ni ne?', 'Zoe'], ['wo shi baxi ren', 'wo jiao shenme', 'ni hao']], ['ja', 'ja.x_desu', ['ana desu', 'watashi wa ken desu'], ['onamae wa', 'burajiru kara kimashita']], ['zh', 'zh.na_guo_ren', ['ni shi na guo ren', 'ni shi naguoren'], ['ni hao']]].filter(x => LANGS.includes(x[0])).forEach(([l, id, yes, no]) => {
  const { c, who, acc } = box(l), a = acc(id), o = M.options(c, { who, accepts: a }), y = yes.map(h => [h, M.typed(h, a, o).band]), w = no.map(h => [h, M.typed(h, a, o).band]);
  check(y.every(x => x[1] === 'clear' || x[1] === 'near') && w.every(x => x[1] !== 'clear' && x[1] !== 'near'), l + ' 打字：' + yes.join(' / ') + ' 算对；' + no.join(' / ') + ' 不算', [y, w]);
});

/* ==================== 8 成串的 ==================== */
[['en', 'one, two, three, four, five.', 'three', 'four'], ['es', 'uno, dos, tres, cuatro, cinco.', 'tres', 'cuatro'], ['ja', '一、二、三、四、五。', 'さん', 'よん'], ['zh', '一、二、三、四、五。', '三', '四']].filter(x => LANGS.includes(x[0])).forEach(([l, t, y, w]) => {
  const D = load(l); D.items[l + '.run'] = { c: 'num.1-5', lesson: '0.4', n: 3, kind: 'word', t, ok: [], set: ['n.1', 'n.2', 'n.3', 'n.4', 'n.5'] }; const c = Course.wrap(D), a = M.accepts({ take: ['num.1-5'] }, { course: c }), b = M.accepts({ take: ['num.1-5'] }, { course: c, draw: 'n.3' }), o = M.options(c, { accepts: a }), J = (A, h) => M.judge([h], A, o).band;
  check(J(a, t) === 'clear' && J(a, '1 2 3 4 5') === 'clear' && J(a, '12345') === 'clear' && J(b, y) === 'clear' && J(b, '3') === 'clear' && J(b, w) !== 'clear' && J(b, '4') !== 'clear' && J(b, '13') !== 'clear' && J(b, '30') !== 'clear', l + '：成串的数整串、单个都收；抽到 3 的时候只收 3（4、13、30 不算）', [J(a, t), J(a, '12345'), J(b, y), J(b, w), J(b, '13'), J(b, '30')]);
});

/* ==================== 9 慢不慢 ==================== */
LANGS.forEach(l => {
  const { c, who, acc, D } = box(l), K = CASES[l], H = [].concat(...K.yes.map(x => x[1]), ...K.two.map(x => [x[1]]), ...K.long.map(x => [x[1]]), ...Object.values(K.no).map(L => [].concat(...L.map(x => x[1])))), T = [];
  Object.keys(D.items).filter((x, i) => i % 5 === 0).forEach(id => { const a = acc(id), o = M.options(c, { who, accepts: a }); H.forEach(h => { const s = h + ' '.repeat(1 + T.length % 3), t = process.hrtime.bigint(); M.judge([s], a, o); T.push(Number(process.hrtime.bigint() - t) / 1e6); }); });
  T.sort((x, y) => x - y); const avg = T.reduce((s, x) => s + x, 0) / T.length, p95 = T[Math.floor(T.length * .95)];
  check(avg < 15, l + '：' + M.options(c, {}).rivals.length + ' 个对手，' + T.length + ' 次，平均 ' + avg.toFixed(2) + ' 毫秒、95% 在 ' + p95.toFixed(1) + ' 以内、最慢 ' + T[T.length - 1].toFixed(1), avg);
});

/* ==================== 10 加载 ==================== */
{
  const src = fs.readFileSync(path.join(ROOT, 'teach/match.js'), 'utf8'), w = {}; w.window = w; vm.createContext(w); vm.runInContext(src, w);
  check(typeof w.TeachMatch.judge === 'function' && !w.EchoLang, '浏览器那样加载：只多一个 window.TeachMatch，不要 DOM、不要别的模块在场');
  let err = ''; try { w.TeachMatch.judge(['hi'], ['Hi!'], { lang: 'en' }); } catch (e) { err = String(e.message); } check(/use/.test(err), '英语打分没交进来：说清楚要先 TeachMatch.use（' + err.slice(0, 40) + '…）', err);
  w.TeachMatch.use('en', { code: 'en', score: M.use === undefined ? null : M.english(fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8')).score }); check(w.TeachMatch.judge(['hi'], ['Hi!'], { lang: 'en' }).band === 'clear', '网页里把 game.js 的英语打分交进来就能用');
  check(!/fetch\(|XMLHttpRequest|WebSocket|document\.|localStorage/.test(src), 'match.js 里没有联网、DOM、存档');
}

console.log('\n对的一共 ' + sum.right + ' 句，没过 ' + sum.failed + '，差一点（也过）' + sum.near + '；错的一共 ' + sum.wrong + ' 句，过了 ' + sum.passed);
console.log((fails ? 'FAIL ' + fails : 'PASS') + '（' + total + ' 项）');
if (fails) process.exitCode = 1;
