// 听到的话对不对（teach/match.js，TeachMatch；tools/teach/TEACH.md §5、§7、§9）：不开浏览器，几秒出结果
// 1 对的、差一点的、单子里没有的国家、一口气两件、后面还说了一大段；错的：问句、换了人、倒过来、别的词、只说名字、闲聊 —— 四门语言各数一遍
// 2 另外写的一批（tests/fixtures/teach/held.json，写的时候没看代码）：数对的有几句没过、错的有几句过了；已知的写在 known 里，多了少了都报
// 3 交叉考：每个回声，拿别的回声、别的句子来答，一句都不许过；自己的每种写法都要「听清了」
// 4 听到的名字、难听的话不交出去   5 说话当中能不能停   6 「Sorry? / 慢一点」   7 打字（罗马字、拼音）   8 成串的数   9 慢不慢   10 加载时什么都不做
// 11 真的内容（tools/teach/lang）：修过的每一处，对的、错的各几句   12 一整句的题：里面每个回声换个说法都算对，换了人、数、名字、少了一截不算
// 运行：node tests/teach-match.test.js [--only=en,ja]     样品课在 tests/fixtures/teach/<语言>.json
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures', 'teach');
const M = require('../teach/match.js'), Course = require('../teach/course.js');
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const LANGS = ['en', 'es', 'ja', 'zh'].filter(l => !only.length || only.includes(l));
let fails = 0, total = 0;
const check = (ok, what, extra) => { total++; console.log((ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1600) : '')); if (!ok) fails++; };
// 快不快只提醒，不算没过：机器忙的时候时间不准，也不能让它盖住真的判错
const SLOW = []; const speed = (avg, what) => { if (avg >= 15) SLOW.push(what); console.log((avg < 15 ? '· ' : '⚠ 慢了（只提醒）：') + what); };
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
  const fill = t => t.replace(/\{COUNTRY:nat\}/g, by('Vietnamese', 'vietnamita')).replace(/\{N:THING\}/g, '3杯').replace(/\{THING(?::(\w+))?\}/g, (m, f) => TH[f || '']).replace(/\{([A-Z]+)(\d?)(?::\w+)?\}/g, (m, k, n) => V[k + n] || V[k]);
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
  speed(avg, l + '：' + M.options(c, {}).rivals.length + ' 个对手，' + T.length + ' 次，平均 ' + avg.toFixed(2) + ' 毫秒、95% 在 ' + p95.toFixed(1) + ' 以内、最慢 ' + T[T.length - 1].toFixed(1));
});

/* ==================== 9.5 数和儿化 ==================== */
// 99歳 里的「9歳」不许切出来（以前 21 岁以上、个位在单子里的都只算差一点）；儿子的「儿」不是儿化音（以前「那是我儿子。」不算）
{
  const { setup } = require('../tools/teach/lib/judge.js'), bad = [], S = {};
  [['ja', 'ja.x_sai', '子どもは99歳です。', 'N', 'n.99'], ['ja', 'ja.x_sai', '母は25歳です。', 'N', 'n.25'], ['ja', 'ja.x_sai', '子どもは8歳です。', 'N', 'n.8'], ['zh', 'zh.na_shi_wo_x', '那是我儿子。', 'KIN', 'kin.son'], ['zh', 'zh.wo_meiyou_x', '我没有儿子。', 'KIN', 'kin.son'], ['zh', 'zh.wo_x_hen_trait', '我儿子很忙。', 'KIN', 'kin.son'], ['zh', 'zh.na_shi_wo_x', '那是我女儿。', 'KIN', 'kin.daughter']].filter(x => LANGS.includes(x[0])).forEach(([l, id, h, cls, v]) => { const s = S[l] || (S[l] = setup(l, {})), x = s.X.items[id], r = s.ask(h, s.ways(x), x.z, ''); if (r.band !== 'clear' || r.slots[cls] !== v) bad.push([id, h, r.band, r.score, r.slots]); });
  check(!bad.length, '岁数是几十几的、带「儿子」的：听清了，空格里是对的那个', bad);
}

/* ==================== 10 加载 ==================== */
{
  const src = fs.readFileSync(path.join(ROOT, 'teach/match.js'), 'utf8'), w = {}; w.window = w; vm.createContext(w); vm.runInContext(src, w);
  check(typeof w.TeachMatch.judge === 'function' && !w.EchoLang, '浏览器那样加载：只多一个 window.TeachMatch，不要 DOM、不要别的模块在场');
  let err = ''; try { w.TeachMatch.judge(['hi'], ['Hi!'], { lang: 'en' }); } catch (e) { err = String(e.message); } check(/use/.test(err), '英语打分没交进来：说清楚要先 TeachMatch.use（' + err.slice(0, 40) + '…）', err);
  w.TeachMatch.use('en', { code: 'en', score: M.use === undefined ? null : M.english(fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8')).score }); check(w.TeachMatch.judge(['hi'], ['Hi!'], { lang: 'en' }).band === 'clear', '网页里把 game.js 的英语打分交进来就能用');
  check(!/fetch\(|XMLHttpRequest|WebSocket|document\.|localStorage/.test(src), 'match.js 里没有联网、DOM、存档');
}

/* ==================== 11 真的内容：修过的地方 ==================== */
const Z = require('../tools/teach/lib/src.js'), { pack } = require('../tools/teach/lib/pack.js'), REAL = {};
const real = l => REAL[l] || (REAL[l] = (() => { const X = Z.source(l, {}), D = pack(X, { units: X.zs }), c = Course.wrap(D); return { D, c, J: (node, at, h, who) => { const a = M.accepts(node, { course: c, upTo: at }); return M.judge([h], a, M.options(c, { upTo: at, unit: at.split('.')[0], who: who || 'Leo', me: { name: 'Mei' }, accepts: a })); } }; })());
// [说什么, 教到哪儿, 该过的, 不该过的, 空格里该是谁]。- 开头的是一整句的编号
const FIXED = {
  en: [
    ['tell.from', '0.4', ["I'm Chinese", "i'm brazilian", "I'm from Scotland", "i am from england", "I'm a Brazilian", "I'm an American"], ['I speak Chinese', "are you Chinese", "he's Chinese", "I'm not Chinese"]], ['ask.how', '0.4', ['how are you', 'how are you today'], ['how old are you', 'who are you', 'how is he']],
    ['my.friend', '0.5', ["he's my friend", 'she is my friend'], ['you are my friend', 'he is your friend']],
    ['say.welcome', '1.5', ["your welcome", "you're welcome"], ['welcome to my shop', 'are you welcome']], ['want.n', '1.5', ['id like 3 pens please', 'three please', "I'd like three, please"], ["it's three", 'three thirty']],
    ['feel.good', '0.4', ["i'm okay", "i'm good thanks"], ['tired', "i'm tired", "i'm not okay"]], ['ask.this', '1.5', ["what's this", 'what is this'], ["what's your name", "what's that"]], ['fix.what', '0.4', ["what's shell", "what does shell mean"], ["what's your name", "what's this"]], ['tell.price', '1.5', ["it's five dollars", 'five dollars'], ["it's five pens", "how much is it"]],
    ['say.thanks', '0.5', ['thanks leo', 'thank you leo', 'thanks tom'], ['thanks for nothing']], ['greet.bye', '0.5', ['bye leo', 'goodbye leo'], ['buy leo a pen']],
  ],
  es: [
    ['this.is', '0.5', ['él es leo', 'Él es Leo.', 'él se llama leo', 'Él se llama Leo.'], ['soy leo', 'me llamo leo']], ['my.friend', '0.5', ['él es mi amigo', 'Él es mi amigo.', 'es mi amigo'], ['es tu amigo', 'eres mi amigo', 'es mi libro']], ['he.from', '0.5', ['él es de china', 'Él es de China.', 'es de china'], ['yo soy de china', 'eres de china']],
    ['tell.from', '0.4', ['soy chilena', 'soy chileno', 'soy china', 'soy de escocia', 'soy de inglaterra'], ['hablo chino', 'eres chilena', 'soy brasil', 'estoy de brasil', 'no soy chileno']], ['feel.good', '0.4', ['estoy bien'], ['soy bien']], ['ask.this', '1.5', ['qué es esto', 'qué es'], ['qué es eso', 'quién es']],
    ['say.thanks', '0.5', ['gracias leo'], ['gracias por nada']], ['greet.hello', '0.5', ['hola leo', 'hola', 'hola rosa'], ['adiós leo']],
  ],
  ja: [
    ['ask.have', '1.5', ['ノートはありますか'], ['ノートはありません', 'ノートです']], ['want.x', '1.5', ['本をおねがいします', 'お水をおねがいします'], ['本です', '本はありますか']], ['want.colour', '1.5', ['緑のをおねがいします', '緑の', '黄色いのをおねがいします'], ['緑のですか']],
    ['want.n', '1.5', ['2個おねがいします', 'にこ', '2枚おねがいします', 'ふたつおねがいします'], ['2コインです', 'こんにちは']], ['tell.price', '1.5', ['3コインです', '5個いんです', '十二コインです'], ['3つおねがいします', 'いくらですか']], ['num.1-5', '1.5', ['いち、に、さん、よん、ご', 'いちにさんよんご', '1 2 3 4 5'], ['こんにちは', 'ろく、なな、はち']],
    ['num.11-15', '1.5', ['11 12 13 14 15', 'じゅういち、じゅうに、じゅうさん', '14'], ['1 2 3', '五']],
  ],
  zh: [
    ['tell.price', '1.5', ['三块五毛', '3.5块', '三块'], ['三个', '多少钱']], ['num.11-15', '1.5', ['11 12 13 14 15', '十一十二十三十四十五', '十四'], ['一二三', '四']], ['tell.speak', '0.5', ['我会说·英语。', '我会说<英语>', '我会说英语'], ['你会说英语吗', '我不会说英语']], ['my.friend', '0.5', ['他是我朋友', '这是我朋友大卫'], ['他是你朋友', '你是我朋友']], ['want.x', '1.5', ['我要一支笔', '我要笔', '一支笔'], ['这是笔', '我不要笔', '有笔吗']],
  ],
};
LANGS.forEach(l => {
  const { J, D } = real(l), has = new Set(Object.values(D.items).map(x => x.c)), miss = [], got = []; let y = 0, w = 0;
  FIXED[l].filter(x => has.has(x[0])).forEach(([c, at, Y, N]) => { Y.forEach(h => { y++; const r = J({ take: [c] }, at, h); if (!PASS(r)) miss.push([c, h, r.band, r.score]); }); N.forEach(h => { w++; const r = J({ take: [c] }, at, h); if (PASS(r)) got.push([c, h, r.band, r.score]); }); });
  check(!miss.length && !got.length, l + '：修过的地方，' + y + ' 句对的都过，' + w + ' 句错的都不过', { miss, got });
});
{
  const say = (l, c, at, h) => real(l).J({ take: [c] }, at, h), list = [['en', "I'm Chinese", 'country.china'], ['en', "I'm from Wales", 'country.wales'], ['es', 'Soy chilena', 'country.chile'], ['es', 'soy china', 'country.china'], ['ja', 'スコットランドから来ました', 'country.scotland'], ['zh', '我是英格兰人', 'country.england']].filter(x => LANGS.includes(x[0]) && (real(x[0]).D.own.country || {})[x[2]]);
  const bad = list.map(([l, h, v]) => [h, say(l, 'tell.from', '0.5', h), v]).filter(([, r, v]) => !PASS(r) || r.slots.COUNTRY !== v); check(list.length && !bad.length, '国籍、英格兰 / 苏格兰 / 威尔士：国家记下来（' + list.map(x => x[1]).join('、') + '）', bad);
  // 数按数比：每个单独的数只对上自己
  const off = []; LANGS.forEach(l => { const { D, c } = real(l), a = M.accepts({ take: ['num.1-5', 'num.6-10', 'num.11-15', 'num.16-20'] }, { course: c, upTo: '1.5' }), o = M.options(c, { upTo: '1.5', accepts: a }); for (let n = 1; n <= 20; n++) [String(n), D.own.n['n.' + n].t].forEach(h => { const x = a[M.judge([h], a, o).i]; if (!x || x.one !== 'n.' + n) off.push([l, h, x && x.one]); }); }); check(!off.length, '1 到 20，说哪个就是哪个（じゅうよん 不是 じゅうさん）', off);
  if (LANGS.includes('zh')) { const { D, c } = real('zh'), it = D.items['zh.wo_yao_x'], ok = it.ok; it.ok = ['我要{THING}。', '我要{THING:m}。', '我要一{THING}。']; const t = M.accepts({ take: ['want.x'] }, { course: c, upTo: '1.4' }).map(x => x.t); it.ok = ok; check(['我要{THING}。', '我要{THING:m}。', '我要一{THING}。', '我要一{THING:m}。'].every(x => t.includes(x)), '一个句型又写了 {THING:m} 又写了 {THING}：都留着', t); }
  if (LANGS.includes('en')) { const { D, c } = real('en'), it = D.items['en.welcome'], oldW = it.w; it.w = [['Any time.', 'any time']]; const a = M.accepts({ take: ['say.welcome'] }, { course: c, upTo: '1.5' }), o = M.options(c, { upTo: '1.5', unit: '1', accepts: a }); const r1 = M.judge(['any time'], a, o), r2 = M.judge(['anytime'], a, o); it.w = oldW; check(r1.band === 'clear' && r2.band === 'clear', 'en：w 的另一种写法管用（any time / anytime）', [r1.band, r2.band]); }
  if (LANGS.includes('es')) { const { c } = real('es'), o = M.options(c, { upTo: '1.1', unit: '1' }), r = M.judge(['qué es'], [{ t: '¿Qué es esto?', id: 'es.que_es_esto', c: 'ask.this' }], o); check(!PASS(r), 'es：只说「qué es」不对上「¿Qué es esto?」', r); }
  [['en', 'en.0.2.n1', '0.5', ['my name is yuki i am Japanese', "I'm Yuki. I'm Japanese."], ["I'm Yuki. I speak Japanese.", "I'm Yuki. I'm Korean."]], ['es', 'es.0.2.e', '0.5', ['Me llamo Yuki. Soy japonés.', 'Me llamo Yuki. Soy japonesa.'], ['Me llamo Yuki. Hablo japonés.', 'Me llamo Yuki. Soy chino.']]].filter(x => LANGS.includes(x[0])).forEach(([l, id, at, Y, N]) => { const { J } = real(l), miss = Y.filter(h => !PASS(J({ id }, at, h))), got = N.filter(h => PASS(J({ id }, at, h))); check(!miss.length && !got.length, l + '：整句里国籍和语言同名（Japanese / japonés）也认得，说「会说这门语言」不混进去', { miss, got }); });
  // 「Sorry?」：真的在答话的不算没听清
  const ASK = { en: [['sorry', 'what', 'say that again', 'slowly please'], ['a bag please', 'one more please', 'one please', "what's this"]], es: [['perdón', 'otra vez', 'más despacio', 'cómo'], ['una bolsa por favor', 'uno por favor', 'otra bolsa por favor', 'cómo te llamas']], ja: [['え', 'もう一度おねがいします', 'ゆっくりおねがいします'], ['かばんをおねがいします', 'お水をおねがいします', 'はい、おねがいします', '黄色いのをおねがいします', 'これは何ですか']], zh: [['什么', '再说一遍', '慢一点', '你说什么'], ['那是什么', '这是什么', '我要包', '多少钱']] };
  LANGS.forEach(l => { const { c } = real(l), o = M.options(c, { upTo: '1.5' }), a = ASK[l][0].filter(h => !M.ask([h], o)), b = ASK[l][1].filter(h => M.ask([h], o)); check(!a.length && !b.length, l + '：「再说一遍」还认得出；要东西、答话的不当成没听清', [a, b]); });
  [['ja', 'ask.this', '何ですか'], ['zh', 'ask.that', '什么']].filter(x => LANGS.includes(x[0])).forEach(([l, c, h]) => { const C = real(l).c, a = M.accepts({ take: [c] }, { course: C, upTo: '1.1' }), o = M.options(C, { upTo: '1.1', accepts: a }); check(M.ask([h], Object.assign({}, o, { accepts: a })) === '' && M.ask([h], o) === 'again', l + '：这一步就该问「' + h + '」：不当成没听清；别的时候是', h); });
}

/* ==================== 12 一整句 ==================== */
// 每一句：里面的回声换成它自己的别的写法（一次换一个），该算对；换了名字 / 数 / 只说了最后一小句，不该「听清了」（那一小句本来就写在这句的 ok 里的不算错）
LANGS.forEach(l => {
  const { D, c } = real(l), T = [], miss = [], got = []; let y = 0, w = 0; const own = Object.assign({}, D.own.name, D.own.who), names = Object.values(own).map(v => v.t);
  const bare = t => !/\{/.test(t), clean = t => t.replace(/[.!?。！？]+$/, '');
  Object.keys(D.lines).forEach((id, n) => {
    const L = D.lines[id], a = M.accepts({ id }, { course: c }), o = M.options(c, { accepts: a }), J = h => { const t = process.hrtime.bigint(), r = M.judge([h], a, o); T.push(Number(process.hrtime.bigint() - t) / 1e6); return r; };
    L.uses.forEach(u => { const it = D.items[u]; if (!it || !bare(it.t) || it.set || !L.t.includes(clean(it.t)) || clean(it.t).length < 2) return; it.ok.filter(bare).filter(k => l !== 'ja' || !/です/.test(k)).slice(0, 3).forEach(k => { const h = L.t.replace(clean(it.t), clean(k)); if (h === L.t) return; y++; const r = J(h); if (!PASS(r)) miss.push(L.t + ' ← ' + h + ' ' + r.band + r.score); }); });
    const nm = names.find(x => L.t.includes(x)), other = nm && names.find((x, i) => x !== nm && !L.t.includes(x) && i > n % 5); if (nm && !L.uses.some(u => [D.items[u].t].concat(D.items[u].ok).some(x => /\{NAME\}/.test(x)))) { w++; const r = J(L.t.replace(nm, other)); if (r.band === 'clear') got.push(L.t + ' ← ' + other); }
    const parts = L.t.split(/(?<=[.!?。！？])\s*/).filter(Boolean); if (parts.length > 1 && L.uses.length > 1) { const last = parts[parts.length - 1]; if ((L.ok || []).map(clean).includes(clean(last))) return; w++; const r = J(last); if (r.band === 'clear') got.push(L.t + ' ← 只说了 ' + last); }
  });
  T.sort((p, q) => p - q); const avg = T.reduce((p, q) => p + q, 0) / T.length;
  check(miss.length <= y * .03 && !got.length, l + '：一整句换个说法 ' + y + ' 句，没过 ' + miss.length + '（不许超过 3%）；少了一截、换了名字的 ' + w + ' 句，没有一句算「听清了」', { miss: miss.slice(0, 12), got: got.slice(0, 12) });
  speed(avg, l + '：一整句 ' + T.length + ' 次，平均 ' + avg.toFixed(1) + ' 毫秒');
});

console.log('\n对的一共 ' + sum.right + ' 句，没过 ' + sum.failed + '，差一点（也过）' + sum.near + '；错的一共 ' + sum.wrong + ' 句，过了 ' + sum.passed);
if (SLOW.length) console.log('⚠ 慢了 ' + SLOW.length + ' 处（只提醒，机器忙的时候正常；闲的时候还这样就要看一看）');
console.log((fails ? 'FAIL ' + fails : 'PASS') + '（' + total + ' 项）');
if (fails) process.exitCode = 1;
