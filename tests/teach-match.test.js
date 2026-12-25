// 听到的话对不对（teach/match.js，TeachMatch；tools/teach/TEACH.md §5、§7、§9）：不开浏览器，几秒出结果
// 1 对的、差一点的、单子里没有的国家、一口气两件、后面还说了一大段；错的：问句、换了人、倒过来、别的词、只说名字、闲聊 —— 四门语言各数一遍
// 2 另外写的一批（tests/fixtures/teach/held.json，写的时候没看代码）：数对的有几句没过、错的有几句过了；已知的写在 known 里，多了少了都报
// 3 交叉考：每个回声，拿别的回声、别的句子来答，一句都不许过；自己的每种写法都要「听清了」
// 4 听到的名字、难听的话不交出去   5 说话当中能不能停   6 「Sorry? / 慢一点」   7 打字（罗马字、拼音）   8 成串的数   9 慢不慢   10 加载时什么都不做
// 11 真的内容（tools/teach/lang）：修过的每一处，对的、错的各几句   12 一整句的题：里面每个回声换个说法都算对，换了人、数、名字、少了一截不算
// 13 课程作者报的毛病（12-22）：错的过了、对的不过，每一条照 check.js 的办法判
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

/* ==================== 13 课程作者报的毛病（12-22） ==================== */
// 照 check.js 的办法判（tools/teach/lib/judge.js：setup → ways / whole / ask）。带改课的那几条只在内存里加 ok，模拟作者写过的说法
// 同一份单子也在 C:/Claude/handoff/match-work/regress.js（可以单独跑）
{
  const { setup } = require('../tools/teach/lib/judge.js'), S0 = {}, S1 = new Map();
  const fresh = (l, mod) => { if (!mod) return S0[l] || (S0[l] = setup(l, {})); if (S1.has(mod)) return S1.get(mod); const S = setup(l, {}); mod(S.D); S1.set(mod, S); return S; };
  const ok = (id, ...t) => D => D.items[id].ok.push(...t), AHI = ok('es.esta_alli', 'Ahí.'), ALLI = ok('zh.zai_nabian', '在那里。', '在那儿。'), KIN = ok('en.whats_her_name', "What's your {KIN}'s name?"), DO = ok('en.what_she_do', 'What do you do?');
  const NOKANA = D => Object.values(D.own.n).forEach(v => { if (v.ok) v.ok = v.ok.filter(o => !/^[ぁ-ゖ]+$/.test(Array.isArray(o) ? o[0] : o)); });   // 单子里的数只写了汉字
  const TIME = D => { [[12, 'じゅうに'], [13, 'じゅうさん']].forEach(([n, r]) => Object.assign(D.own.n['n.' + n].f, { ji: [n + '時', r + 'じ'], fun: [n + '分', r + (n === 13 ? 'ぷん' : 'ふん')] })); D.items['ja.x_sai'].ok.push('{N:ji}{N2:fun}です。'); };   // 第 6 座岛的时刻
  // [语言, item | line, 编号, 听到的, clear 听清了 / pass 过了就行（差一点也算）/ fail 不算, 改课]
  const BUGS = [
    // 错的过了
    ['en', 'line', 'en.2.1.s1', 'i am a brother', 'fail'], ['en', 'item', 'en.i_have_x', 'i am a brother', 'fail'], ['en', 'line', 'en.2.1.s1', "I've got a brother", 'clear'],
    ['en', 'line', 'en.2.3.s1', 'is that my mother', 'fail'], ['en', 'line', 'en.2.3.s1', "that's my mom", 'clear'],
    ['en', 'item', 'en.what_she_do', 'what do you want', 'fail', DO], ['en', 'item', 'en.what_she_do', 'what do you do', 'clear', DO], ['en', 'item', 'en.what_she_do', 'what does she do', 'clear'],
    ['en', 'item', 'en.twenty_one', 'thirty, forty, fifty', 'fail'], ['en', 'item', 'en.twenty_one', '30 40 50 60 70 80 90', 'fail'], ['en', 'item', 'en.twenty_one', '21 32 43 54', 'clear'], ['en', 'item', 'en.twenty_one', 'thirty two', 'clear'],
    ['en', 'item', 'en.park', 'a pack', 'fail'], ['en', 'item', 'en.park', 'the park', 'clear'], ['en', 'item', 'en.cafe', 'a cave', 'fail'], ['en', 'item', 'en.cafe', 'a café', 'clear'],
    ['es', 'item', 'es.quien_es', 'de quién es', 'fail'], ['es', 'item', 'es.quien_es', 'quién es ese', 'clear'],
    ['es', 'item', 'es.pelo_largo', 'el perro largo', 'fail'], ['es', 'item', 'es.pelo_largo', 'el pelo largo', 'clear'],
    ['es', 'item', 'es.ocupado', 'ocupo', 'fail'], ['es', 'item', 'es.ocupado', 'ocupada', 'clear'],
    ['es', 'item', 'es.esta_en_casa', 'esta es la casa', 'fail'], ['es', 'item', 'es.esta_en_casa', 'esta en casa', 'clear'],
    ['es', 'item', 'es.esta_cerca', 'la cerca', 'fail'], ['es', 'item', 'es.esta_cerca', 'está cerca', 'clear'],
    ['es', 'item', 'es.esta_alli', '¿Hay un hotel cerca?', 'fail', AHI], ['es', 'item', 'es.esta_alli', 'ahí', 'clear', AHI],
    ['zh', 'item', 'zh.x_zai_nali', '车站在那里', 'fail'], ['zh', 'item', 'zh.x_zai_nali', '车站在那儿', 'fail'], ['zh', 'item', 'zh.x_zai_nali', '车站在哪里', 'clear'],
    ['zh', 'item', 'zh.zai_nabian', '在哪里', 'fail', ALLI], ['zh', 'item', 'zh.zai_nabian', '在哪儿', 'fail', ALLI], ['zh', 'item', 'zh.zai_nabian', '在那儿', 'clear', ALLI],
    // 对的不过
    ['ja', 'item', 'ja.x_sai', '子どもは99歳です。', 'clear'], ['ja', 'item', 'ja.x_sai', 'ミュラーさんは99歳です。', 'clear'], ['ja', 'item', 'ja.x_sai', '三十五才です', 'clear'], ['ja', 'item', 'ja.x_sai', '父は54才です', 'clear'], ['ja', 'item', 'ja.x_sai', '何才ですか', 'fail'],
    ['ja', 'item', 'ja.x_sai', 'さんじゅうごさいです', 'clear', NOKANA], ['ja', 'item', 'ja.x_sai', 'きゅうじゅうきゅうさいです', 'clear', NOKANA], ['ja', 'item', 'ja.x_sai', 'さんじゅうごさいですか', 'fail', NOKANA], ['ja', 'line', 'ja.2.2.d', '父は45歳です', 'fail'],
    ['zh', 'item', 'zh.wo_meiyou_x', '我没有儿子。', 'clear'], ['zh', 'item', 'zh.wo_meiyou_x', '我有儿子', 'fail'], ['zh', 'item', 'zh.na_shi_wo_x', '那是我儿子。', 'clear'], ['zh', 'item', 'zh.wo_x_hen_trait', '我儿子很忙。', 'clear'],
    ['zh', 'item', 'zh.wo_you_x', '我有儿子', 'clear'], ['zh', 'item', 'zh.wo_you_x', '我没有儿子', 'fail'], ['zh', 'item', 'zh.zai_nabian', '在那边儿', 'clear'],
    ['en', 'item', 'en.whats_her_name', "what's your mother's name", 'clear', KIN], ['en', 'item', 'en.whats_her_name', "What's your brother's name?", 'clear', KIN], ['en', 'item', 'en.whats_her_name', "what's your name", 'fail', KIN],
    // 审过一遍以后又改的（12-22）：为只有一个词的回声写的规矩，别拿去判一整句
    // 1 英语：整句里听错一个辅音，不是换了词
    ...[['en.3.2.n1', 'the toilet is next to the stop'], ['en.2.5.n2', 'the tail man is a doctor'], ['en.3.4.k', "there's a bus shop near here"], ['en.3.5.s3', 'how do i get to the bus shop'], ['en.3.3.s1', 'turn lest at the station'], ['en.3.4.n1', "there's a hotel near here next to the pack"], ['en.3.5.k', 'can you come wish me please'], ['en.1.1.n4', "what's that in english a changer"], ['en.2.2.x6', "what's his name leo or lukas"]].map(x => ['en', 'line', x[0], x[1], 'pass']),
    // 2 en dónde / a dónde / por dónde 就是 dónde；de quién 还是不行
    ...['en dónde está el baño', 'a dónde está el baño', 'sabes en dónde está el baño'].map(h => ['es', 'item', 'es.donde_esta_x', h, 'clear']), ['es', 'line', 'es.3.1.s1', 'en dónde está el baño', 'clear'], ['es', 'item', 'es.donde_esta_x', 'de dónde está el baño', 'fail'], ['es', 'line', 'es.3.1.s1', 'de dónde es el baño', 'fail'],
    ['en', 'item', 'en.where_from', 'from where are you', 'pass'], ['en', 'item', 'en.where_from', 'from which country are you', 'pass'], ['en', 'item', 'en.where_from', 'where are you', 'fail'],
    // 3 识别把一个词拆开写、长词差一个字母、常见的另一种说法
    ['es', 'line', 'es.2.1.x7', 'tienes un gato yo tan bien', 'clear'], ['es', 'item', 'es.ven_conmigo', 'ven con migo', 'pass'], ['es', 'item', 'es.ven_conmigo', 've conmigo', 'clear'], ['es', 'line', 'es.3.5.n2', 've conmigo el baño está allí', 'clear'], ['es', 'item', 'es.ven_conmigo', 'ven contigo', 'fail'],
    ['es', 'item', 'es.cuanto_es', 'cuánto es el total', 'clear'], ['es', 'item', 'es.cuanto_es', 'cuánto cuesta', 'fail'], ['es', 'item', 'es.estoy_cansado', 'estoy casado', 'fail'],
    // 4 画面上写着的几个数照着念、一个数说两遍
    ['en', 'item', 'en.twenty_one', '21 32 43', 'clear'], ['en', 'item', 'en.twenty_one', 'twenty one thirty two', 'clear'], ['en', 'item', 'en.twenty_one', 'thirty two forty three', 'clear'], ['en', 'item', 'en.twenty_one', '22 33 44', 'fail'], ['es', 'item', 'es.veintiuno', '21 32', 'clear'], ['es', 'item', 'es.veintiuno', 'veintiuno treinta y dos', 'clear'],
    ['zh', 'item', 'zh.n1_5', '三三', 'clear'], ['zh', 'item', 'zh.n1_5', '一三五', 'fail'], ['zh', 'item', 'zh.n1_5', '五四三二一', 'fail'],
    // 5 中文不打声调分：那 / 哪写混了照样过；只有句尾的「在哪里 / 在那里」分开
    ['zh', 'item', 'zh.na_ge', '那个', 'clear'], ['zh', 'item', 'zh.na_ge', '你要那个', 'clear'], ['zh', 'item', 'zh.ni_na_ren', '你是那里人', 'clear'], ['zh', 'item', 'zh.ditu_shang', '在地图上那里', 'clear'], ['zh', 'item', 'zh.zai_nabian', '在哪边', 'clear'], ['zh', 'item', 'zh.na_shi_shenme', '哪个是什么', 'clear'], ['zh', 'item', 'zh.na_shi_wo_x', '哪是我妈妈', 'clear'], ['zh', 'item', 'zh.yanse_de', '红色那个', 'pass'],
    ['zh', 'item', 'zh.zai_nabian', '在哪里', 'fail'], ['zh', 'line', 'zh.3.1.b', '车站在那里', 'fail'], ['zh', 'line', 'zh.3.1.c', '我的包在那里', 'fail'], ['zh', 'line', 'zh.3.1.p', '你妈妈在那里', 'fail'], ['zh', 'line', 'zh.3.1.b', '车站在那边', 'fail'],
    // 6、12 附近哪儿有…、…在哪儿
    ['zh', 'item', 'zh.fujin_you_x_ma', '附近哪儿有咖啡馆', 'clear'], ['zh', 'item', 'zh.fujin_you_x_ma', '附近哪里有咖啡馆', 'clear'], ['zh', 'item', 'zh.fujin_you_x_ma', '咖啡馆在哪里', 'fail'],
    ...['车站在哪儿', '洗手间在哪儿', '我的包在哪儿', '你妈妈在哪儿', '车站在哪'].map(h => ['zh', 'item', 'zh.x_zai_nali', h, 'clear']), ['zh', 'line', 'zh.3.1.b', '车站在哪儿', 'clear'], ['zh', 'item', 'zh.x_zai_nali', '我的包在那儿', 'fail'], ['zh', 'item', 'zh.x_zai_nali', '车站在那边', 'fail'],
    // 7 she's 也可能是 she has；she is 还是不行
    ['en', 'item', 'en.long_hair', "she's long hair", 'pass'], ['en', 'line', 'en.2.4.n5', "she's long hair and a red bag", 'pass'], ['en', 'item', 'en.long_hair', 'she is long hair', 'fail'],
    // 8 多说一个 un、un / una 说错
    ['es', 'item', 'es.medico', 'un doctor', 'clear'], ['es', 'item', 'es.medico', 'una doctora', 'clear'], ['es', 'item', 'es.rojo', 'un rojo', 'clear'], ['es', 'item', 'es.alto', 'un alto', 'clear'], ['es', 'line', 'es.2.3.n3', 'es un hombre o un mujer', 'clear'], ['es', 'line', 'es.2.4.n5', 'tiene el pelo largo y un bolsa roja', 'clear'],
    // 9 词都在，只是次序不对：差一点
    ['en', 'item', 'en.how_old', 'how old she is', 'pass'], ['en', 'item', 'en.how_old', 'how old he is', 'pass'], ['es', 'item', 'es.de_donde_eres', 'dónde eres de', 'pass'], ['es', 'item', 'es.cuantos_anos', 'cuántos años él tiene', 'pass'],
    // 10 日语：整十的数不是 21–99，连着说、有停顿都一样
    ...['二十三十四十', '三十四十五十', '四十五十六十', '七十八十九十', '三十、四十、五十'].map(h => ['ja', 'item', 'ja.n21_99', h, 'fail']), ['ja', 'item', 'ja.n21_99', '二十一三十五', 'clear'], ['ja', 'item', 'ja.tens', '三十四十', 'clear'], ['ja', 'item', 'ja.tens', '三十四十五十', 'clear'], ['ja', 'item', 'ja.count_6_10', '六七八九十', 'clear'], ['ja', 'item', 'ja.count_11_15', '十一十二十三十四十五', 'clear'],
    ['ja', 'item', 'ja.x_sai', '12時13分です', 'clear', TIME], ['ja', 'item', 'ja.x_sai', '12時12分です', 'clear', TIME],
    // 原来过、后来又不过的几句：allí 当成 hay、「我们累了」、la mamá、最后是 that 这种小词的问句
    ['es', 'item', 'es.no_hay', 'no allí', 'pass'], ['es', 'item', 'es.estoy_cansado', 'estamos cansados', 'pass'], ['es', 'item', 'es.estoy_cansado', 'esto cansado', 'pass'], ['es', 'item', 'es.mi_madre', 'la mamá', 'pass'], ['es', 'item', 'es.mi_madre', 'la madera', 'fail'], ['es', 'item', 'es.esta_cerca', 'la cerca', 'fail'], ['en', 'item', 'en.whats_that', "what's there", 'pass'],
    // 儿子听得懂以后跟着过来的错话，妈妈、弟弟也一样
    ...['我想有儿子', '我想有弟弟'].map(h => ['zh', 'item', 'zh.wo_you_x', h, 'fail']), ...['我有没有儿子', '我有没有弟弟'].map(h => ['zh', 'item', 'zh.wo_meiyou_x', h, 'fail']), ...['我儿子叫什么名字', '我妈妈叫什么名字'].map(h => ['zh', 'item', 'zh.ta_jiao_shenme', h, 'fail']), ...['那是我儿子的包', '那是我妈妈的包'].map(h => ['zh', 'item', 'zh.na_shi_wo_x', h, 'fail']),
    ['zh', 'item', 'zh.ta_jiao_shenme', '你儿子叫什么名字', 'clear'], ['zh', 'item', 'zh.fujin_you_x_ma', '附近有没有咖啡馆', 'clear'], ['zh', 'item', 'zh.xiongdijiemei', '你有没有兄弟姐妹', 'clear'],
  ].filter(x => LANGS.includes(x[0]));
  // 又审过一遍以后改的（12-22 晚）。第 4 座岛以后的课文合进来以前，那几句先跳过
  const MORE = [
    // 星期、月份、数、半点：一句里写着哪个就是哪个
    ['en', 'line', 'en.4.3.s1', 'today is wednesday', 'fail'], ['en', 'line', 'en.4.3.s1', 'today is tuesday', 'clear'], ['es', 'line', 'es.4.3.s1', 'hoy es lunes', 'fail'], ['es', 'line', 'es.7.1.s1', 'es el tres de abril', 'fail'],
    ['en', 'line', 'en.6.2.s1', 'at half past seven', 'fail'], ...['me levanto a las siete y media', 'me levanto a la una'].map(h => ['es', 'line', 'es.6.2.s1', h, 'fail']), ['zh', 'line', 'zh.6.2.b', '我八点起床', 'fail'], ...['我八点半起床', '我八点三十起床'].map(h => ['zh', 'line', 'zh.6.2.b', h, 'clear']),
    ['zh', 'line', 'zh.6.4.c', '星期天可以吗', 'fail'], ['zh', 'line', 'zh.7.3.m', '星期五我有事，星期五我有空', 'fail'], ['ja', 'line', 'ja.7.3.d', 'パーティーは金曜日です', 'fail'], ['ja', 'line', 'ja.7.1.e', '13月2日です', 'fail'],
    // 时刻写成 6:30、7:10；十一時、金曜、8月8号
    ['en', 'line', 'en.6.1.s1', "it's 3:00", 'clear'], ['zh', 'item', 'zh.n_dian_ban', '7:30', 'clear'], ...['五月五号', '8月8号'].map(h => ['zh', 'item', 'zh.n_yue_n_hao', h, 'clear']), ['zh', 'item', 'zh.n_dian_n_fen', '11点11分', 'clear'],
    ['ja', 'item', 'ja.x_ji', '十一時です', 'clear'], ['ja', 'item', 'ja.x_ji', '7時間です', 'fail'], ['ja', 'item', 'ja.kyou_wa_x', '今日は金曜です', 'clear'], ['ja', 'item', 'ja.kyou_wa_x', '明日は水曜日です', 'fail'],
    // 整句前面加了「不」；会和不会、能和不能说倒了
    ['en', 'item', 'en.work_at_x', "i don't work at a school", 'fail'], ['en', 'line', 'en.4.2.s1', "i don't work at a school", 'fail'], ['es', 'line', 'es.3.4.s1', 'no hay una cafetería cerca', 'fail'], ['es', 'line', 'es.3.4.s1', 'hay una cafetería cerca', 'clear'],
    ['es', 'item', 'es.me_siento_mal', 'no me siento mal', 'fail'], ['es', 'item', 'es.me_siento_mal', 'no me siento bien', 'clear'], ['es', 'line', 'es.5.3.n4', 'sé bailar pero no sé cocinar', 'fail'], ['es', 'line', 'es.5.3.n4', 'sé bailar pero no sé nadar', 'clear'],
    ['zh', 'line', 'zh.9.3.not_sing', '不行，这里能唱歌', 'fail'], ['zh', 'line', 'zh.9.3.not_sing', '不行，这里不能唱歌', 'clear'], ['zh', 'line', 'zh.10.3.n', '我能吃鱼，也不能吃虾', 'fail'], ...['不坐五路车', '别坐五路车'].map(h => ['zh', 'item', 'zh.zuo_n_lu', h, 'fail']),
    ['ja', 'item', 'ja.x_de_hataraite', '病院で働いていません', 'fail'],
    // 一句里换了人；整句里有的人才算
    ...["he's thirty years old", "i'm thirty years old"].map(h => ['en', 'line', 'en.2.2.s1', h, 'fail']), ['en', 'line', 'en.2.2.s1', "she's 30", 'clear'], ['en', 'line', 'en.4.1.s1', "she's a doctor", 'fail'], ['en', 'line', 'en.8.2.n5', "i've found my key it was in front of the door", 'fail'],
    ['es', 'line', 'es.2.2.s1', 'tengo treinta años', 'fail'], ['es', 'line', 'es.2.2.s1', 'ella tiene treinta años', 'clear'], ['es', 'line', 'es.6.5.k', 'llegas en quince minutos', 'fail'], ['zh', 'item', 'zh.weishenme_xue', '我为什么学中文', 'fail'],
    ['zh', 'item', 'zh.jintian_wo_shengri', '今天是我妈妈的生日', 'fail'], ['es', 'item', 'es.como_estas', 'cómo están', 'pass'],
    // 这里 / 那里、ここ / あそこ 是两个地方；你在哪里 / 你在那里只差声调
    ['zh', 'line', 'zh.9.4.n', '小心，别在那里过马路', 'fail'], ['zh', 'item', 'zh.zheli_xiache', '在那里下车', 'fail'], ['zh', 'item', 'zh.zheli_xiache', '在这儿下车', 'clear'], ['zh', 'item', 'zh.zheli_keyi_x_ma', '那里可以拍照吗', 'fail'],
    ['zh', 'item', 'zh.ni_zai_nali', '你现在在那里', 'clear'], ['zh', 'item', 'zh.ni_qu_guo_x_ma', '你去过哪里吗', 'clear'], ['ja', 'line', 'ja.8.2.m', 'ここにありません', 'fail'],
    // 打了问号、说了「请问」，就是在问：…在那里？
    ...['车站在那里？', '请问车站在那里'].map(h => ['zh', 'item', 'zh.x_zai_nali', h, 'clear']), ['zh', 'item', 'zh.jiao_shenme', '我想问你叫什么名字', 'pass'], ['zh', 'item', 'zh.jiao_shenme', '我叫什么名字', 'fail'],
    // 成串的数：次序反了、拆开念的千
    ...['三千二千', '八千三千', '千三千'].map(h => ['ja', 'item', 'ja.sen_man', h, 'fail']), ['ja', 'item', 'ja.sen_man', '二千三千', 'clear'], ['zh', 'item', 'zh.n6_10', '六八十', 'fail'], ['zh', 'item', 'zh.n6_10', '六七八九十', 'clear'],
    // 多出来的那个词改了意思
    ['en', 'item', 'en.where_are_you', 'where are you going', 'fail'], ['en', 'item', 'en.what_day', 'what day is it tomorrow', 'fail'], ...["i'm sorry i can't cook", "i'm sorry i can't swim"].map(h => ['en', 'item', 'en.sorry_cant_come', h, 'fail']), ['en', 'item', 'en.sorry_cant_come', "i'm sorry i can't", 'clear'],
    ['es', 'item', 'es.voy_al_x', 'voy a cenar', 'fail'], ['zh', 'item', 'zh.xingqi_ji', '明天星期几', 'fail'], ['en', 'item', 'en.tail', 'a table', 'fail'], ['ja', 'item', 'ja.x_goushitsu', '12人です', 'fail'],
    // 不靠课文里另加的说法也收
    ['es', 'item', 'es.ven_conmigo', 've conmigo', 'clear'], ['es', 'item', 'es.buena_idea', 'es una buena idea', 'clear'], ['es', 'item', 'es.hoy_es_x', 'hoy estamos a lunes', 'clear'], ['en', 'item', 'en.having_party', 'i have a party', 'pass'],
    ['en', 'item', 'en.every_day', 'everyday', 'clear'], ['en', 'item', 'en.in_n_minutes', 'in 10 mins', 'clear'],
  ].filter(x => LANGS.includes(x[0]));
  // 这一句的课文还没合进来：编号带岛的看有没有那座岛，别的看第 12 座岛到了没有
  const LATER = (id, S) => { const last = Math.max(...Object.values(S.X.items).map(x => x.z)), z = /^[a-z]+\.(\d+)\./.exec(id); return z ? +z[1] > last : last < 12; };
  LANGS.forEach(l => {
    const bad = [], later = [], L = BUGS.concat(MORE).filter(x => x[0] === l);
    L.forEach(([, kind, id, h, want, mod], k) => { const S = fresh(l, mod), x = kind === 'item' ? S.X.items[id] : S.X.lines[id]; if (!x) return MORE.includes(L[k]) && LATER(id, S) ? later.push(id) : bad.push([id, 'missing']); const acc = kind === 'item' ? S.ways(x) : S.whole(x), r = S.ask(h, acc, x.z, S.whoOf((S.P.lesson(x.z, x.lesson) || {}).who)); if (want === 'clear' ? r.band !== 'clear' : PASS(r) !== (want === 'pass')) bad.push([id, h, want, r.band, Math.round(r.score)]); });
    check(!bad.length, l + '：课程作者报的 ' + (L.length - later.length) + ' 句（错的不过，对的「听清了」）' + (later.length ? '；还没有课文的岛 ' + later.length + ' 句先跳过' : ''), bad);
  });
  // 抽到一个数的那一步，把它说了两遍也算（zh 三三）；说了别的数不算
  [['zh', 'zh.n1_5', '三三', '三四'], ['en', 'en.one_five', 'three three', 'four four'], ['ja', 'ja.count_1_5', 'さんさん', 'よんよん']].filter(x => LANGS.includes(x[0])).forEach(([l, id, y, n]) => {
    const S = fresh(l), x = S.X.items[id]; if (!x) return check(false, l + '：没有 ' + id); const at = Object.keys(S.D.items), C = Course.wrap(S.D), acc = M.accepts({ take: [x.c] }, { course: C, upTo: at, draw: 'n.3' }), J = h => S.ask(h, acc, x.z, 'Leo');
    check(J(y).band === 'clear' && !PASS(J(n)), l + '：抽到 3，「' + y + '」听清了，「' + n + '」不算', [J(y).band, J(n).band]);
  });
  // accepts()：只差一个 :f 的两种说法都要留着（Es {JOB}. / Es {JOB:f}.）
  if (LANGS.includes('es')) { const S = fresh('es', ok('es.es_job', 'Es {JOB:f}.')), t = S.ways(S.X.items['es.es_job']).map(a => a.t); check(t.includes('Es {JOB}.') && t.includes('Es {JOB:f}.'), 'es：只差 :f 的两种说法都收着', t); }
}
console.log('\n对的一共 ' + sum.right + ' 句，没过 ' + sum.failed + '，差一点（也过）' + sum.near + '；错的一共 ' + sum.wrong + ' 句，过了 ' + sum.passed);
if (SLOW.length) console.log('⚠ 慢了 ' + SLOW.length + ' 处（只提醒，机器忙的时候正常；闲的时候还这样就要看一看）');
console.log((fails ? 'FAIL ' + fails : 'PASS') + '（' + total + ' 项）');
if (fails) process.exitCode = 1;
