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
  // [语言, item | line, 编号, 听到的, clear 听清了 / pass 过了就行（差一点也算）/ tone 差一点 + 提示声调 / fail 不算, 改课]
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
    ['zh', 'item', 'zh.x_zai_nali', '车站在那里', 'tone'], ['zh', 'item', 'zh.x_zai_nali', '车站在那儿', 'tone'], ['zh', 'item', 'zh.x_zai_nali', '车站在哪里', 'clear'],
    ['zh', 'item', 'zh.zai_nabian', '在哪里', 'tone', ALLI], ['zh', 'item', 'zh.zai_nabian', '在哪儿', 'tone', ALLI], ['zh', 'item', 'zh.zai_nabian', '在那儿', 'clear', ALLI],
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
    // 5 中文不打声调分：那 / 哪写混了照样过；句尾的「在哪里 / 在那里」算差一点，提示是声调
    ['zh', 'item', 'zh.na_ge', '那个', 'clear'], ['zh', 'item', 'zh.na_ge', '你要那个', 'clear'], ['zh', 'item', 'zh.ni_na_ren', '你是那里人', 'clear'], ['zh', 'item', 'zh.ditu_shang', '在地图上那里', 'clear'], ['zh', 'item', 'zh.zai_nabian', '在哪边', 'tone'], ['zh', 'item', 'zh.na_shi_shenme', '哪个是什么', 'clear'], ['zh', 'item', 'zh.na_shi_wo_x', '哪是我妈妈', 'clear'], ['zh', 'item', 'zh.yanse_de', '红色那个', 'pass'],
    ['zh', 'item', 'zh.zai_nabian', '在哪里', 'tone'], ['zh', 'line', 'zh.3.1.b', '车站在那里', 'tone'], ['zh', 'line', 'zh.3.1.c', '我的包在那里', 'tone'], ['zh', 'line', 'zh.3.1.p', '你妈妈在那里', 'tone'], ['zh', 'line', 'zh.3.1.b', '车站在那边', 'fail'],
    // 6、12 附近哪儿有…、…在哪儿
    ['zh', 'item', 'zh.fujin_you_x_ma', '附近哪儿有咖啡馆', 'clear'], ['zh', 'item', 'zh.fujin_you_x_ma', '附近哪里有咖啡馆', 'clear'], ['zh', 'item', 'zh.fujin_you_x_ma', '咖啡馆在哪里', 'fail'],
    ...['车站在哪儿', '洗手间在哪儿', '我的包在哪儿', '你妈妈在哪儿', '车站在哪'].map(h => ['zh', 'item', 'zh.x_zai_nali', h, 'clear']), ['zh', 'line', 'zh.3.1.b', '车站在哪儿', 'clear'], ['zh', 'item', 'zh.x_zai_nali', '我的包在那儿', 'tone'], ['zh', 'item', 'zh.x_zai_nali', '车站在那边', 'fail'],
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
    // 这里 / 那里、ここ / あそこ 是两个地方；你在哪里 / 你在那里只差声调，差一点
    ['zh', 'line', 'zh.9.4.n', '小心，别在那里过马路', 'fail'], ['zh', 'item', 'zh.zheli_xiache', '在那里下车', 'fail'], ['zh', 'item', 'zh.zheli_xiache', '在这儿下车', 'clear'], ['zh', 'item', 'zh.zheli_keyi_x_ma', '那里可以拍照吗', 'fail'],
    ['zh', 'item', 'zh.ni_zai_nali', '你现在在那里', 'tone'], ['zh', 'item', 'zh.ni_qu_guo_x_ma', '你去过哪里吗', 'clear'], ['ja', 'line', 'ja.8.2.m', 'ここにありません', 'fail'],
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
    L.forEach(([, kind, id, h, want, mod], k) => { const S = fresh(l, mod), x = kind === 'item' ? S.X.items[id] : S.X.lines[id]; if (!x) return MORE.includes(L[k]) && LATER(id, S) ? later.push(id) : bad.push([id, 'missing']); const acc = kind === 'item' ? S.ways(x) : S.whole(x), r = S.ask(h, acc, x.z, S.whoOf((S.P.lesson(x.z, x.lesson) || {}).who)); if (want === 'clear' ? r.band !== 'clear' : want === 'tone' ? r.band !== 'near' || !r.hint || r.hint.kind !== 'tone' : PASS(r) !== (want === 'pass')) bad.push([id, h, want, r.band, Math.round(r.score)]); });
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
/* ==================== 14 又修的一轮（12-23）：声调、时态、指示词、地名、改口、只标差了的那个词 ==================== */
{
  const J = require('../tools/teach/lib/judge.js'), S0 = {}, S = l => S0[l] || (S0[l] = J.setup(l, {}));
  const ask = (l, id, h, z) => { const s = S(l), it = s.X.items[id], x = it || s.X.lines[id]; return x ? s.ask(h, it ? s.ways(x) : s.whole(x), z || x.z, s.whoOf((s.P.lesson(x.z, x.lesson) || {}).who)) : null; };
  // [第几条, 语言, 编号, { clear 听清了, pass 过了就行, near 正好差一点, notclear 不能听清, fail 不过 }]
  const ROWS = [
    // 1 只差声调（在哪里 / 在那里）：差一点，提示声调；这里 / 那里还是两个地方
    [1, 'zh', 'zh.x_zai_nali', { near: ['车站在那里', '车站在那儿', '你妈妈在那里', '我的包在那里', '洗手间在那里'], pass: ['车站在那里？', '请问车站在那里'], fail: ['车站在这里', '我的包在这里', '车站在那边'], clear: ['车站在哪里', '车站在哪儿', '车站在哪'] }], [1, 'zh', 'zh.3.1.a', { near: ['洗手间在那里'] }],
    [1, 'zh', 'zh.3.1.b', { near: ['车站在那里', '车站在那儿', '车站再那里'], fail: ['车站在这里', '车站在这儿', '车站在那边'] }], [1, 'zh', 'zh.3.1.c', { near: ['我的包在那里'] }], [1, 'zh', 'zh.3.1.p', { near: ['你妈妈在那里'] }], [1, 'zh', 'zh.3.1.j', { near: ['我朋友在那里'] }], [1, 'zh', 'zh.7.2.where', { near: ['派对在那里'] }],
    [1, 'zh', 'zh.ni_zai_nali', { near: ['你在那里', '你现在在那里'] }], [1, 'zh', 'zh.zai_nabian', { near: ['在哪里', '在哪儿'] }], [1, 'zh', 'zh.3.5.no_there', { near: ['不是在哪里'] }], [1, 'zh', 'zh.3.1.h', { near: ['不是车站在哪边'] }], [1, 'zh', 'zh.zheli_xiache', { fail: ['在那里下车'] }], [1, 'zh', 'zh.9.4.n', { fail: ['小心别在那里过马路'] }],
    [1, 'zh', 'zh.zai_zheli', { fail: ['在那里'] }], [1, 'zh', 'zh.na_shi_shenme', { pass: ['哪是什么'] }], [1, 'zh', 'zh.duibuqi', { near: ['队不七'] }], [1, 'zh', 'zh.5.4.g', { near: ['我想唱歌你想不相一起唱歌'] }],
    // 2 过去说成现在、现在说成过去
    [2, 'ja', 'ja.12.3.b', { notclear: ['おもしろいです', '面白いです'], pass: ['おもしろかった'] }], [2, 'ja', 'ja.12.3.a', { notclear: ['楽しいです'] }], [2, 'ja', 'ja.12.3.d', { notclear: ['寒いです'] }], [2, 'ja', 'ja.12.3.kirei', { notclear: ['きれいです'] }],
    [2, 'ja', 'ja.12.2.a', { notclear: ['チキンを食べます'], pass: ['チキンを食べた', 'チキン食べました'], clear: ['チキンを食べました'] }], [2, 'ja', 'ja.12.2.went1', { notclear: ['山に行きます'] }], [2, 'ja', 'ja.12.2.j', { notclear: ['日本に行きます ラーメンを食べます'] }], [2, 'ja', 'ja.12.1.a', { notclear: ['家にいます'] }],
    [2, 'ja', 'ja.x_ni_ikimashita', { notclear: ['山に行きます', 'カフェに行きます'] }], [2, 'ja', 'ja.x_wo_tabemashita', { notclear: ['ラーメンを食べます'] }], [2, 'ja', 'ja.x_ni_imashita', { notclear: ['カフェにいます', '家にいます'] }], [2, 'ja', 'ja.x_masendeshita', { notclear: ['食べません', '行きません'] }],
    [2, 'ja', 'ja.x_katta_desu', { notclear: ['楽しいです', 'おもしろいです'] }], [2, 'ja', 'ja.12.1.did1', { notclear: ['昨日は何をしますか'] }], [2, 'ja', 'ja.6.2.a', { notclear: ['7時に起きました'] }], [2, 'ja', 'ja.x_ni_ikimasu', { notclear: ['公園に行きました'] }], [2, 'ja', 'ja.5.1.a', { notclear: ['音楽が好きでした'] }],
    [2, 'ja', 'ja.tsukaremashita', { pass: ['つかれています'] }], [2, 'en', 'en.12.2.k', { notclear: ['i go to the beach'], clear: ['i went to the beach'] }], [2, 'en', 'en.i_went_to_x', { notclear: ['i go to the park', 'i go to school'] }], [2, 'en', 'en.12.1.s1', { notclear: ['i am at home', "i'm at home"] }],
    [2, 'en', 'en.i_was_at_x', { notclear: ['i am at home', "i'm at the station"] }], [2, 'en', 'en.12.3.s3', { notclear: ['it is fun', "it's fun"] }], [2, 'en', 'en.it_was_x', { notclear: ["it's fun", 'it is beautiful'] }], [2, 'en', 'en.i_ate_x', { notclear: ['i eat fish'] }],
    [2, 'en', 'en.i_saw_x', { notclear: ['i see a cat'] }], [2, 'en', 'en.i_bought_x', { notclear: ['i buy a book'] }], [2, 'en', 'en.i_was_happy', { notclear: ['i am happy', "i'm happy"] }], [2, 'en', 'en.12.1.x1', { notclear: ['what do you do yesterday'] }], [2, 'en', 'en.where_did_you_go', { notclear: ['where do you go'] }],
    [2, 'en', 'en.its_closed', { notclear: ['it was closed'] }], [2, 'en', 'en.12.4.k', { notclear: ['i am tired so i go to bed'] }], [2, 'es', 'es.estuve_en_x', { notclear: ['estoy en el parque', 'estoy en casa'] }], [2, 'es', 'es.fui_a_x', { notclear: ['voy al parque', 'voy a la playa'] }],
    [2, 'es', 'es.comi_x', { notclear: ['como un pastel', 'como pescado'] }], [2, 'es', 'es.compre_x', { notclear: ['compro un libro'] }], [2, 'es', 'es.vi_x', { notclear: ['veo un gato'] }], [2, 'es', 'es.me_encontre_con_x', { notclear: ['me encuentro con ana'] }],
    [2, 'es', 'es.que_hiciste_x', { notclear: ['qué haces ayer', 'qué haces'] }], [2, 'es', 'es.a_donde_fuiste', { notclear: ['a dónde vas'] }],
    // 3 これ・それ・あれ，这个 / 那个，this / that
    [3, 'ja', 'ja.kore_nani', { notclear: ['あれは何ですか', 'それは何ですか'] }], [3, 'ja', 'ja.are_nani', { notclear: ['これは何ですか', 'それは何ですか'] }], [3, 'ja', 'ja.1.1.d', { notclear: ['あれは財布ですか', 'それは財布ですか'] }], [3, 'ja', 'ja.1.1.e', { notclear: ['これは本ですか'] }], [3, 'ja', 'ja.x_thing', { clear: ['これはかばんです', 'あれはかばんです'] }],
    [3, 'ja', 'ja.ikura', { pass: ['それはいくらですか'] }], [3, 'ja', 'ja.1.2.f', { notclear: ['あれは何ですか いくらですか'] }], [3, 'zh', 'zh.zhe_shi_shenme', { fail: ['那是什么', '那个是什么'] }], [3, 'zh', 'zh.na_shi_shenme', { fail: ['这是什么'] }], [3, 'zh', 'zh.zenme_shuo', { pass: ['那个怎么说'] }], [3, 'zh', 'zh.1.2.e1', { notclear: ['那个包多少钱'] }],
    [3, 'zh', 'zh.2.3.j', { notclear: ['这个男人是谁'], pass: ['哪个男人是谁'] }], [3, 'zh', 'zh.5.1.not_this', { notclear: ['我不太喜欢那个'] }], [3, 'zh', 'zh.10.4.k', { notclear: ['水水那个太辣了'] }],
    // 4 两个词的城市、岛名
   
    [4, 'en', 'en.live_in_x', { clear: ['i live in new york', 'i live in buenos aires', 'i live in cape town', 'i live in ho chi minh city', 'I live in New York', 'I live in Ho Chi Minh City', 'i live in sydney', 'i live in rio de janeiro', 'i live in kuala lumpur'], notclear: ['i live in please', 'i live in and you', 'i live in a house'] }],
    [4, 'en', 'en.ticket_to_x', { clear: ['a ticket to new york please', 'a ticket to buenos aires please', 'a ticket to cape town please', 'a ticket to ho chi minh city please', 'a ticket to campus island please', 'a ticket to family island please', 'a ticket to rule city please', 'two tickets to campus island please', 'one ticket to campus island please'], notclear: ['a ticket to please', 'a tomato to eat please', 'a ticket please'] }],
    [4, 'en', 'en.which_bus_to_x', { clear: ['which bus goes to new york', 'which bus goes to campus island'] }], [4, 'en', 'en.change_at_x', { clear: ['change at new york'] }], [4, 'en', 'en.i_went_to_x', { clear: ['i went to new york', 'i went to cape town', 'i went to campus island', 'i went to clock island'] }],
    [4, 'en', 'en.ever_been_to_x', { clear: ['have you ever been to new york', 'have you ever been to campus island', 'have you ever been to ho chi minh city'] }],
    [4, 'es', 'es.vivo_en_x', { clear: ['vivo en nueva york', 'vivo en buenos aires', 'vivo en ciudad del cabo', 'vivo en ho chi minh', 'vivo en ciudad ho chi minh', 'vivo en ciudad de méxico', 'vivo en río de janeiro'], notclear: ['vivo en por favor', 'vivo en una casa'] }],
    [4, 'es', 'es.un_boleto_a_x', { clear: ['un boleto a nueva york por favor', 'un boleto a buenos aires por favor', 'un boleto a isla campus por favor', 'un boleto a la isla campus por favor', 'un boleto a ciudad reglas por favor', 'dos boletos a isla campus por favor', 'un boleto a ciudad del cabo por favor', 'un boleto a new york por favor'] }],
    [4, 'es', 'es.que_autobus_va_x', { clear: ['qué autobús va a isla campus', 'qué autobús va a buenos aires'] }], [4, 'es', 'es.fui_a_x', { pass: ['fui a isla campus', 'fui a la isla campus'] }],
    [4, 'ja', 'ja.x_ni_sunde', { clear: ['ニューヨークに住んでいます', 'ブエノスアイレスに住んでいます', 'ケープタウンに住んでいます', 'ホーチミンに住んでいます', 'ホーチミン市に住んでいます', '東京に住んでいます', 'シドニーに住んでいます'] }], [4, 'ja', 'ja.x_made_ichimai', { clear: ['ニューヨークまで1枚おねがいします', '学校の島まで1枚おねがいします', 'ハロー島まで1枚おねがいします', 'ルールの町まで1枚おねがいします', '東京まで一枚お願いします'] }],
    [4, 'ja', 'ja.x_ni_ikimashita', { clear: ['学校の島に行きました', 'ニューヨークに行きました', '時計の島に行きました'] }], [4, 'ja', 'ja.x_ni_itta_koto', { clear: ['学校の島に行ったことがありますか', 'ニューヨークに行ったことがありますか'] }], [4, 'zh', 'zh.zhu_zai_x', { clear: ['我住在纽约', '我住在布宜诺斯艾利斯', '我住在开普敦', '我住在胡志明市', '我住在悉尼'] }],
    [4, 'zh', 'zh.ni_qu_guo_x_ma', { clear: ['你去过纽约吗', '你去过布宜诺斯艾利斯吗', '你去过校园岛吗', '你去过胡志明市吗'] }], [4, 'en', 'en.lets_go_x', { clear: ["let's go to new york", "let's go to campus island"] }], [4, 'en', 'en.i_go_to_x', { clear: ['i go to campus island'] }],
    [4, 'es', 'es.como_llego_x', { clear: ['cómo llego a isla campus', 'cómo llego a la isla campus', 'cómo llego a buenos aires'] }], [4, 'es', 'es.trabajo_en_x', { clear: ['trabajo en buenos aires'] }], [4, 'es', 'es.vamos_al_x', { clear: ['vamos a isla campus'], fail: ['vamos a comer'] }],
    [4, 'ja', 'ja.x_ni_ikimashou', { clear: ['シドニーに行きましょう', 'ニューヨークに行きましょう', '時計の島に行きましょう'], fail: ['ごはんに行きましょう'] }], [4, 'zh', 'zh.qu_x_ba', { clear: ['我们去纽约吧', '我们去悉尼吧'], fail: ['我们去吃饭吧'] }],
    // 6 泡吧 = 跑吧，水饺 = 睡觉；意思反了的不过
    [6, 'zh', 'zh.yiqi_x_ba', { pass: ['一起泡吧'] }], [6, 'zh', 'zh.shuijiao', { pass: ['水饺'] }], [6, 'zh', 'zh.6.2.bed1', { pass: ['我十点水饺'] }], [6, 'zh', 'zh.xiayu_le', { fail: ['不会下雨', '没下雨', '明天不会下雨'], clear: ['会下雨', '下雨了', '明天会下雨'] }], [6, 'zh', 'zh.11.1.r3', { fail: ['明天不会下雨'] }],
    [6, 'zh', 'zh.11.1.cold_now', { fail: ['太热了'] }], [6, 'zh', 'zh.11.1.u', { fail: ['外面太热了请给我菜单'] }], [6, 'zh', 'zh.hen_leng', { clear: ['太冷了', '太热了', '很冷很热'] }], [6, 'zh', 'zh.11.1.hot_rain', { fail: ['很冷每天都下雨'] }], [6, 'zh', 'zh.10.3.a', { near: ['我不会吃肉'] }],
    [6, 'zh', 'zh.wo_bu_chi_x', { near: ['我不会吃肉'], clear: ['我不吃肉', '我不能吃肉'], fail: ['我吃肉', '我会吃肉'] }],
    // 7 往復 / 片道、来 / 行、開 / 閉；僕；只说一个「だから」不算一整句
    [7, 'ja', 'ja.oufuku_de', { fail: ['片道でおねがいします', '片道です'], clear: ['往復でおねがいします', '往復で一枚おねがいします'] }], [7, 'ja', 'ja.9.1.yes_back', { fail: ['はい、片道でおねがいします'] }], [7, 'ja', 'ja.abunai', { fail: ['危なくないです', '危なくない', 'あぶなくないです'], clear: ['危ないです', '危ない'] }], [7, 'ja', 'ja.8.5.j', { fail: ['この道は危なくないです'] }],
    [7, 'ja', 'ja.kimasenka', { fail: ['行きませんか', '一緒に行きませんか'], clear: ['来ませんか', '一緒に来ませんか'] }], [7, 'ja', 'ja.7.2.k', { fail: ['お母さんと一緒に行きませんか'] }], [7, 'ja', 'ja.shimatte_imasu', { fail: ['開いています', '開いてます', 'カフェは開いています'], clear: ['閉まっています', 'しまっています'] }], [7, 'ja', 'ja.8.4.n', { fail: ['カフェは開いています 残念です'] }],
    [7, 'ja', 'ja.x_job', { clear: ['僕は学生です', 'ぼくは学生です'] }], [7, 'ja', 'ja.x_ga_suki', { clear: ['僕は音楽が好きです', 'ぼくは音楽が好きです', '俺は音楽が好きです'] }], [7, 'ja', 'ja.x_kara_kimashita', { clear: ['僕はブラジルから来ました', 'ぼくは日本から来ました'] }], [7, 'ja', 'ja.x_ni_imashita', { clear: ['僕は学校にいました'] }],
    [7, 'ja', 'ja.x_wo_tabemashita', { clear: ['僕はラーメンを食べました'] }], [7, 'ja', 'ja.x_ga_dekimasu', { clear: ['僕は英語ができます'] }], [7, 'ja', 'ja.12.4.rain_cafe', { fail: ['だから'] }], [7, 'ja', 'ja.12.4.hungry', { fail: ['だから'] }], [7, 'ja', 'ja.12.4.d', { fail: ['だから'] }], [7, 'ja', 'ja.12.4.then_friend', { fail: ['しばらくして'] }],
    [7, 'ja', 'ja.12.4.end_closed', { fail: ['結局'] }], [7, 'ja', 'ja.12.4.n', { fail: ['しばらくして'] }], [7, 'ja', 'ja.12.4.a', { fail: ['それから'] }], [7, 'ja', 'ja.12.4.one_isl', { fail: ['ある日'] }], [7, 'ja', 'ja.dakara', { clear: ['だから'] }], [7, 'ja', 'ja.kekkyoku', { clear: ['結局'] }],
    [7, 'ja', 'ja.shibaraku_shite', { clear: ['しばらくして'] }], [7, 'ja', 'ja.ijou', { fail: ['もうひとつおねがいします'] }], [7, 'ja', 'ja.x_sai', { fail: ['いいえいませんごきょうだいは', 'いません'] }], [7, 'ja', 'ja.act_dekimasuka', { fail: ['はい水泳は少しできます'], clear: ['水泳はできますか'] }],
    [7, 'ja', 'ja.12.4.i', { fail: ['ある日、猫が家に行きました しばらくして、犬も来ました', 'ある日、猫が家に来ました しばらくして、犬も行きました'], clear: ['ある日猫がうちに来ました しばらくして犬も来ました'] }],
    // 8 改到八点；汉字写的房间号、车号；百、千连着数
    [8, 'zh', 'zh.gaidao_x', { near: ['八点吧'], notclear: ['星期六吧'], clear: ['改到八点吧', '改到星期六吧'] }], [8, 'zh', 'zh.11.4.put1', { notclear: ['星期六吧'] }], [8, 'zh', 'zh.n_hao_fangjian', { clear: ['一百零八号房间', '108号房间', '三零五号房间', '305号房间', '三百零五号房间', '十号房间', '10号房间', '二零八号房间', '208房间'] }],
    [8, 'zh', 'zh.9.5.room1', { clear: ['三零五号房间', '305号房间', '三百零五号房间'], fail: ['三零六号房间', '306号房间', '三百零六号房间', '五号房间'] }], [8, 'zh', 'zh.zuo_n_lu', { clear: ['坐302路', '坐三百零二路', '坐三零二路', '坐12路', '坐十二路', '坐一百二十路'] }], [8, 'zh', 'zh.9.2.b', { clear: ['坐12路', '坐十二路'] }],
    [8, 'ja', 'ja.sen_man', { clear: ['千二千三千八千一万', 'せんにせんさんぜんはっせんいちまん', '1000 2000 3000 8000 10000'] }], [8, 'ja', 'ja.sanbyaku_en', { clear: ['300円です', '三百円です'] }],
    // 9 一个词换了、语法错了，不能「听清了」
    [9, 'en', 'en.have_plans', { notclear: ['i already have plants'] }], [9, 'en', 'en.i_like_x', { notclear: ['i like read', 'i like swim', 'i like cook', "i'm like music", 'i am like music'], clear: ['i like reading', 'i like music', 'i like swimming'] }],
    [9, 'en', 'en.5.1.s1', { notclear: ["i'm like music", 'i am like music'] }], [9, 'en', 'en.5.1.k', { notclear: ['i like read'] }], [9, 'en', 'en.have_booking', { notclear: ['i have a book'], clear: ['i have a booking'] }], [9, 'en', 'en.9.5.t1', { notclear: ['good evening i have a book'] }],
    [9, 'en', 'en.get_off_next', { fail: ['get on at the next stop'] }], [9, 'en', 'en.9.2.n5', { fail: ['get on at the next stop then turn right'] }], [9, 'en', 'en.this_is_for_x', { fail: ['this is for me'] }], [9, 'en', 'en.7.5.s2', { fail: ['this is for me'] }],
    [9, 'en', 'en.i_can_x', { fail: ['sometimes i meet friends at the weekend'], clear: ['i can swim'] }], [9, 'en', 'en.is_n_ok', { clear: ['is 8:30 ok for you'] }],
    // 10 自己改口：听改口后面的
    [10, 'en', 'en.twenty_one', { pass: ['twenty two no thirty two', 'twenty two i mean thirty two'] }], [10, 'en', 'en.its_dollars', { pass: ["it's five no six dollars"] }], [10, 'en', 'en.i_like_x', { pass: ['i like football no i like music'] }], [10, 'zh', 'zh.n_dian', { pass: ['三点不对四点', '三点不是四点'] }],
    [10, 'es', 'es.hoy_es_x', { pass: ['hoy es lunes perdón hoy es martes', 'hoy es lunes no martes'] }], [10, 'ja', 'ja.x_ji', { pass: ['3時です いや 4時です'] }],
    [10, 'en', 'en.4.3.s1', { pass: ['today is monday no today is tuesday', 'today is monday no tuesday'], fail: ['today is tuesday no today is monday', 'today is tuesday no monday'] }], [10, 'es', 'es.n_por_favor', { fail: ['cinco monedas no cuatro'] }],
    // 12 说清楚差了哪个词
    [12, 'en', 'en.5.1.s1', { fail: ['i like cooking'] }],
    // 13 顺手修的：钟点写成数字、先道个歉、几点开门 / 关门、早上还是晚上
    [13, 'es', 'es.9.5.a1', { clear: ['sale a las 10:30', 'el tren sale a las 10:30'], fail: ['sale a las 10:15'] }], [13, 'es', 'es.comi_x', { clear: ['comí 2 manzanas', 'comí dos manzanas'] }], [13, 'es', 'es.11.5.t2', { clear: ['dos por dos noches por favor'] }],
    [13, 'en', 'en.5.1.t5', { clear: ["sorry i don't like it much"] }], [13, 'en', 'en.its_n_n', { clear: ["it's 3:52", "it's three fifty-two"] }], [13, 'en', 'en.so_x', { clear: ['so we went on foot'] }], [13, 'zh', 'zh.11.4.k', { clear: ['药店几点开门'], fail: ['药店几点关门'] }], [13, 'zh', 'zh.6.1.l', { clear: ['是上午还是晚上', '是早晨还是晚上'] }],
    [13, 'zh', 'zh.n_dian_ban', { clear: ['五点三十分'] }], [13, 'zh', 'zh.zai_x_jian', { clear: ['8:30见'] }], [13, 'ja', 'ja.count_1_5', { clear: ['12345', '一二三四五'] }],
  ].filter(x => LANGS.includes(x[1]));
  const OK = { clear: r => r.band === 'clear', pass: PASS, near: r => r.band === 'near', notclear: r => r.band !== 'clear', fail: r => !PASS(r) };
  LANGS.forEach(l => [...new Set(ROWS.filter(x => x[1] === l).map(x => x[0]))].forEach(n => {
    const bad = []; let k = 0; ROWS.filter(x => x[1] === l && x[0] === n).forEach(([, , id, W]) => Object.entries(W).forEach(([w, L]) => L.forEach(h => { k++; const r = ask(l, id, h); if (!r) bad.push([id, '没有这一条']); else if (!OK[w](r)) bad.push([id, h, '要 ' + w, r.band, Math.round(r.score), r.rival]); })));
    check(!bad.length, l + '：第 ' + n + ' 条 ' + k + ' 句', bad);
  }));

  // 提示：kind 说差在哪儿（tone 声调、tense 时态、pointer 这个 / 那个、word 换了词、less 少了、form 样子不对），want / said 是要说的和听到的；diff 是句子里差了的词和它的位置
  const HINT = [['zh', 'zh.3.1.b', '车站在那里', 'tone', '哪里'], ['zh', 'zh.zai_nabian', '在哪里', 'tone', '那'], ['zh', 'zh.wo_bu_chi_x', '我不会吃肉', 'word', ''], ['ja', 'ja.12.2.a', 'チキンを食べます', 'tense', ''], ['ja', 'ja.12.3.b', 'おもしろいです', 'tense', ''],
    ['en', 'en.4.3.s1', 'today is monday', 'word', 'Tuesday'], ['es', 'es.4.3.s1', 'hoy es lunes', 'word', 'martes']].filter(x => LANGS.includes(x[0]));
  HINT.forEach(([l, id, h, kind, want]) => { const r = ask(l, id, h), t = r && (S(l).X.lines[id] || S(l).X.items[id]).t; check(!!r && !!r.hint && r.hint.kind === kind && (!want || String(r.hint.want).includes(want)), l + '：「' + h + '」→ 提示 ' + kind + (want ? '（' + want + '）' : ''), r && [r.band, r.hint, t]); });
  LANGS.forEach(l => {
    const [id, h, w, said] = { en: ['en.4.3.s1', 'today is monday', 'Tuesday', 'monday'], es: ['es.4.3.s1', 'hoy es lunes', 'martes', 'lunes'], ja: ['ja.4.3.a', '今日は月曜日です', '火', '月'], zh: ['zh.3.1.b', '车站在那里', '哪', '那'] }[l];
    const r = ask(l, id, h), t = (S(l).X.lines[id] || {}).t || '', d = (r && r.diff || [])[0]; check(!!d && d.t.includes(w) && String(d.said).includes(said) && t.slice(d.at, d.at + d.n) === d.t && r.diff.length === 1, l + '：只有「' + w + '」差了，位置对得上原句（' + t + '）', r && [t, r.band, r.diff]);
    const y = ask(l, id, t); check(y.band === 'clear' && !y.diff.length && !y.hint, l + '：说对了，没有差的词', [y.diff, y.hint]);
  });

  // 城市的名字再长，动词换了也不是这一句（不给对手的时候也一样，打包时就是这么算的）
  [['ja', 'ja.x_ni_ikimasu', 'ニューヨークに住んでいます。'], ['en', 'en.i_was_at_x', 'I live in New York.'], ['es', 'es.fui_a_x', 'Un boleto a Nueva York, por favor.']].filter(x => LANGS.includes(x[0])).forEach(([l, id, h]) => { const s = J.setup(l, {}), r = M.judge([h], s.ways(s.X.items[id]), { lang: l, lex: s.lex, own: s.X.own, glue: s.X.glue, me: {}, rivals: [] }); check(!/clear|near/.test(r.band) && r.score < 60, l + '：「' + h + '」不是「' + s.X.items[id].t + '」', [r.band, r.score]); });
  // 同一个词说两遍、只换了第二处：不过，标的也是第二处
  if (LANGS.includes('ja')) { const id = 'ja.12.4.i', t = (S('ja').X.lines[id] || {}).t || '', r = ask('ja', id, 'ある日、猫が家に来ました。しばらくして、犬も行きました。'), d = (r && r.diff || [])[0]; check(!!d && !/clear|near/.test(r.band) && d.t === '来ました' && d.at === t.lastIndexOf('来ました') && d.said === '行きました', 'ja：「来ました」说了两遍，只换了第二个', r && [t, r.band, r.diff]); }
  // 13 座岛 + 几个城市，放进「去哪儿、票、住哪儿」
  const GO = { en: [['en.ticket_to_x', 'a ticket to # please'], ['en.which_bus_to_x', 'which bus goes to #'], ['en.live_in_x', 'i live in #'], ['en.i_went_to_x', 'i went to #']], es: [['es.un_boleto_a_x', 'un boleto a # por favor'], ['es.que_autobus_va_x', 'qué autobús va a #'], ['es.vivo_en_x', 'vivo en #'], ['es.fui_a_x', 'fui a #']],
    ja: [['ja.x_made_ichimai', '#まで一枚おねがいします'], ['ja.dono_basu', 'どのバスが#に行きますか'], ['ja.x_ni_sunde', '#に住んでいます'], ['ja.x_ni_ikimashita', '#に行きました']], zh: [['zh.yao_piao_qu_x', '我要一张去#的票'], ['zh.zhu_zai_x', '我住在#'], ['zh.wo_qu_x', '我去#']] };
  const TOWN = { en: ['New York', 'Buenos Aires', 'Cape Town', 'Ho Chi Minh City'], es: ['Nueva York', 'Buenos Aires', 'Ciudad del Cabo', 'Ciudad de México'], ja: ['ニューヨーク', 'ブエノスアイレス', 'ケープタウン'], zh: ['纽约', '布宜诺斯艾利斯', '开普敦', '胡志明市'] };
  LANGS.forEach(l => {
    const isles = Object.entries(S(l).X.own.country).filter(x => /^isle\./.test(x[0])), bad = []; let k = 0;
    isles.forEach(([iz, o]) => GO[l].forEach(([id, f]) => { k++; const r = ask(l, id, f.replace('#', o.t.toLowerCase()), 12); if (!r || r.band !== 'clear' || !Object.values(r.slots).includes(iz)) bad.push([id, o.t, r && r.band, r && r.slots]); }));
    TOWN[l].forEach(t => GO[l].forEach(([id, f]) => { k++; const r = ask(l, id, f.replace('#', t.toLowerCase()), 12); if (!r || r.band !== 'clear') bad.push([id, t, r && r.band]); }));
    check(isles.length === 13 && !bad.length, l + '：' + isles.length + ' 座岛 + ' + TOWN[l].length + ' 个城市，' + k + ' 句都「听清了」', bad);
  });

  // judge.js 自己拼的样子：城市是真名字，两个星期几不一样，没有 25 点、70 分、13 月
  LANGS.forEach(l => {
    const s = S(l), bad = []; let k = 0; Object.values(s.X.items).forEach(it => { if (!/\{/.test(it.t)) return; J.samples(s, it.t, 99, false, '').forEach(t => { k++; const z = t.normalize('NFKC'), two = /\{DAY\}.*\{DAY2\}/.test(it.t) && (m => m && m[0] === m[1])(z.match({ en: /[A-Z]\w+day/g, es: /lunes|martes|miércoles|jueves|viernes|sábado|domingo/g, ja: /[月火水木金土日]曜/g, zh: /(?:星期|周)[一二三四五六天日]/g }[l]));
      if (/[?？]/.test(t.replace(/[?？]\s*$/, '').replace(/[?？]\s/g, '')) || /\{/.test(t) || two || (z.match(/\d+(?=分)/g) || []).some(x => +x > 59) || (z.match(/\d+(?=[時点])/g) || []).some(x => +x > 24) || (z.match(/\d+(?=月)/g) || []).some(x => +x > 12)) bad.push([it.id, t]); }); });
    check(k > 100 && !bad.length, l + '：课程考试拼的 ' + k + ' 个样子，没有「?」城市、没有不存在的钟点月份', bad);
  });

  // 难听的话：手机把课里的词写成难听的（这里只用课里的词换字母拼出来，不写那个词）；不显示、不留在提示里；课里的词自己不能被挡
  const RUDE1 = { es: [['es.me_gusta_x', 'me gusta correr', 'rr', 'g'], ['es.me_gusta_x', 'me gusta volar', 'o', 'io']], en: [['en.i_went_to_x', 'i went to the beach', 'ea', 'it'], ['en.come_with', 'come with me', 'ome', 'um']], zh: [['zh.ta_jiao_x', '他叫海藻漂流客', '漂流', '嫖']], ja: [] };
  LANGS.forEach(l => {
    const R = M._.RUDE[l], n = { en: 160, es: 195, ja: 114, zh: 116 }[l]; check(R.size >= n, l + '：难听的话有 ' + R.size + ' 个（只存指纹）', n);
    RUDE1[l].forEach(([id, t, a, b]) => { const h = t.replace(a, b), w = h.split(/\s/).find((x, i) => x !== t.split(/\s/)[i]) || h, r = ask(l, id, h); check(!!r && r.rude && r.heard === '' && !JSON.stringify([r.heard, r.hint, r.diff]).includes(w), l + '：「' + t + '」写成了难听的：听到的那行不显示', r && [r.band, r.heard.length, r.rude]); });
    const s = S(l), E = M._.engine(M.options(Course.wrap(s.D), {})), hit = []; Object.values(s.X.items).concat(Object.values(s.X.lines)).forEach(x => { const T = M._.toks(E, x.t); if (M._.rude(E, T, 0, T.n)) hit.push(x.id); });
    check(!hit.length, l + '：课里的词和句子没有一条被当成难听的', hit);
  });

  // 名字里的「没 / 不」不是否定；中文只差声调的，随便哪一句都不许判不过
  if (LANGS.includes('zh')) {
    const s = S('zh'), T = [['莓果虫。', '没果虫', 1], ['我喜欢莓果虫。', '我喜欢没果虫', 1], ['莓果虫很高兴。', '莓果虫不高兴', 0], ['莓果虫很高兴。', '没果虫不高兴', 0]].map(([t, h, y]) => [t, h, PASS(s.ask(h, [{ t }], 3, '')) === !!y]); check(T.every(x => x[2]), 'zh：莓果虫写成「没果虫」不算否定，真的「不高兴」还是错', T);
    const SAME = { 妈: '马', 是: '时', 这: '折', 天: '甜', 星: '形', 一: '衣', 我: '握', 有: '又', 十: '石', 想: '像', 去: '曲', 家: '假', 点: '店', 月: '越', 号: '好', 在: '再', 吃: '尺', 看: '砍', 到: '刀', 买: '卖' }, bad = []; let k = 0;
    Object.values(s.X.lines).forEach((x, i) => { if (i % 4) return; const h = x.t.replace(/[。，！？]/g, '').replace(/./g, (c, j) => (SAME[c] && (i + j) % 2 ? SAME[c] : c)); if (h === x.t.replace(/[。，！？]/g, '')) return; k++; const r = s.ask(h, s.whole(x), x.z, ''); if (!PASS(r)) bad.push([x.id, h, r.band]); });
    check(!bad.length, 'zh：' + k + ' 句换成同音不同声调的字，没有一句判不过', bad);
  }
  // 自己改口的，提示和听到的照常
  if (LANGS.includes('en')) { const r = ask('en', 'en.4.3.s1', 'today is monday no tuesday'); check(PASS(r), 'en：说错了自己改过来，听改过来的（today is Monday, no, Tuesday）', r); }

  // 快不快：13 座岛全装上，一句话判一次
  LANGS.forEach(l => { const s = S(l), L = Object.values(s.X.lines).filter((x, i) => i % 29 === 0); L.slice(0, 5).forEach(x => s.ask('a', s.whole(x), 12, '')); const t0 = process.hrtime.bigint(); let n = 0; L.forEach(x => [x.t, x.t.slice(2)].forEach(h => { n++; s.ask(h, s.whole(x), 12, ''); })); const avg = Number(process.hrtime.bigint() - t0) / 1e6 / n; if (avg >= 20) SLOW.push(l); console.log((avg < 20 ? '· ' : '⚠ 慢了（只提醒）：') + l + '：13 座岛都装上，一句平均 ' + avg.toFixed(1) + ' 毫秒（' + n + ' 句）'); });
}
/* ==================== 15 两个人挑出来的毛病（12-25）：改口、写死的说法换了东西、说反了、说倒了、西语阴阳性 ==================== */
{
  const J = require('../tools/teach/lib/judge.js'), S0 = {}, S = l => S0[l] || (S0[l] = J.setup(l, {}));
  const ask = (l, id, h) => { const s = S(l), it = s.X.items[id], x = it || s.X.lines[id]; return x ? s.ask(h, it ? s.ways(x) : s.whole(x), x.z, s.whoOf((s.P.lesson(x.z, x.lesson) || {}).who)) : null; };
  const OK = { clear: r => r.band === 'clear', pass: PASS, near: r => r.band === 'near', notclear: r => r.band !== 'clear', fail: r => !PASS(r) }, NAME = { clear: '听清了', pass: '过', near: '差一点', notclear: '不能听清', fail: '不过' };
  const ROWS = [
    ['en', 'en.0.4.s2', { fail: ['i speak spanish no i speak chinese'] }], ['en', 'en.1.1.s2', { fail: ["it's a book no a pen"] }], ['en', 'en.1.2.s1', { fail: ["it's four dollars no five dollars"] }], ['en', 'en.6.2.k', { fail: ['i go home at four no at five', 'i go to school at four'] }], ['en', 'en.9.2.s1', { fail: ['take number four no number five'] }],
    ['en', 'en.12.1.s1', { pass: ['i was at school no at home'], fail: ['i was at work'], clear: ['i was at home'] }], ['en', 'en.12.2.k', { fail: ['i went to the beach no the park'] }], ['en', 'en.0.2.s2', { fail: ["i'm from japan no china"] }], ['en', 'en.9.2.k', { fail: ['i go to work by bike'] }], ['en', 'en.12.4.s1', { fail: ['after that i went to school'] }],
    ['en', 'en.11.4.x3', { fail: ['what time does it open in ten minutes'] }], ['en', 'en.11.1.s2', { fail: ["what's the weather like today"] }], ['en', 'en.8.4.s1', { fail: ['take this medicine three times a week'] }], ['en', 'en.9.1.s1', { fail: ['a ticket from the airport please', 'a ticket to japan please'] }], ['en', 'en.6.5.n5', { fail: ["let's meet in five hours where are you now"] }],
    ['en', 'en.9.5.n6', { fail: ['a room for three people please how much is it'] }], ['en', 'en.1.3.k', { fail: ['no books please'] }], ['en', 'en.7.4.n6', { fail: ["do you like coke good i'll bring two"] }], ['en', 'en.lets_meet_at_n', { fail: ["let's meet at sixty"], clear: ["let's meet at twelve", "let's meet at twelve thirty"] }],
    ['en', 'en.10.1.s1', { fail: ['a table for two nights please'], clear: ['a table for two please'] }], ['en', 'en.7.5.k', { near: ['this is from my sister'] }], ['en', 'en.3.2.n1', { fail: ['the shop is far from the toilet'], pass: ['the toilet is next to the stop'] }], ['en', 'en.room_number_n', { clear: ['room 305', 'room number 305', 'room number 12'] }], ['en', 'en.12.5.s1', { fail: ['constructor'] }],
    ['en', 'en.ticket_to_x', { clear: ['a ticket to japan please', 'a ticket to brazil please', 'a ticket to manchester please'] }], ['en', 'en.10.5.k', { notclear: ["sorry we didn't order the"] }], ['en', 'en.8.1.s1', { notclear: ['it has a long'] }], ['en', 'en.this_is_for_x', { notclear: ['this is from you'] }], ['en', 'en.3.4.k', { near: ["there's a bus shop near here"], pass: ["there's a bus shop near here"] }],
    ['en', 'en.4.2.x7', { fail: ["i don't work at home i work in an office"] }], ['en', 'en.3.2.s1', { fail: ["it's far from the shop"] }], ['en', 'en.can_you_x', { notclear: ['could you swim'] }], ['en', 'en.11.2.x5', { notclear: ['my gloves are too small for my dog'], clear: ['your gloves are too small for my dog'] }], ['en', 'en.0.2.x1', { fail: ['are you from canada nine to meet you'] }],
    ['en', 'en.7.4.s2', { pass: ["i'll bring a cage"] }], ['en', 'en.3.4.n4', { fail: ['excuse me is there a cake in the park'] }], ['en', 'en.3.5.k', { pass: ['can you come wish me please'] }], ['en', 'en.2.5.n2', { pass: ['the tail man is a doctor'] }], ['en', 'en.its_n_n', { clear: ["it's twenty to eight", "it's ten to eight"] }],
    ['en', 'en.lets_do_it_on_x', { clear: ["let's do it at three fifty instead"], fail: ["let's do it at three hundred and fifty instead", "let's do it at sixty instead"] }], ['en', 'en.12.5.t1', { clear: ['i went to twelve islands'] }],
    ['es', 'es.fui_a_x', { pass: ['ayer fui a isla campus', 'ayer fui a la isla campus'] }], ['es', 'es.2.1.k', { fail: ['tengo una hija perdón un hijo'] }], ['es', 'es.6.2.k', { fail: ['me levanto a las diez perdón a las nueve'] }], ['es', 'es.2.3.x4', { fail: ['esta es mi hija se llama leo'] }], ['es', 'es.9.1.n2', { fail: ['a qué hora te levantas el tren sale a las seis'] }],
    ['es', 'es.11.1.k', { fail: ['hoy hace frío'] }], ['es', 'es.comi_x', { fail: ['come pollo'] }], ['es', 'es.12.2.s1', { fail: ['como pollo'] }], ['es', 'es.4.3.n3', { fail: ['hoy es viernes y mañana es jueves'] }], ['es', 'es.4.1.n1', { fail: ['ahora no trabajo no estudio'] }], ['es', 'es.4.4.n5', { fail: ['no descanso no trabajo todos los días'] }], ['es', 'es.2.2.s3', { fail: ['tiene sesenta y un años'] }],
    ['es', 'es.8.4.s3', { fail: ['esta medicina se toma tres veces al mes'] }], ['es', 'es.9.1.s1', { fail: ['un boleto de la playa por favor'] }], ['es', 'es.11.2.n4', { fail: ['hace poco frío ponte el abrigo y los guantes'] }], ['es', 'es.3.4.s1', { fail: ['hay una cafetería lejos', 'hay una cafetería lejos de aquí'] }], ['es', 'es.6.1.t4', { near: ['adiós buenos tardes'] }],
    ['es', 'es.8.2.s3', { near: ['perdí la bolso'] }], ['es', 'es.un_x_por_favor', { near: ['una té por favor'] }], ['es', 'es.el_color', { near: ['el roja'], clear: ['la roja'] }], ['es', 'es.tengo_x', { near: ['tengo un hija'], clear: ['tengo una hija', 'tengo un hijo'] }], ['es', 'es.tiene_la_cola_x', { near: ['tiene la cola rojo'], clear: ['tiene la cola larga'] }],
    ['es', 'es.2.1.n2', { near: ['no tengo hermanos esta es mi amigo leo'] }], ['es', 'es.1.4.j', { near: ['la bolsa rojo por favor'] }], ['es', 'es.es_trait', { clear: ['mi hermana es alta'] }], ['es', 'es.7.3.k', { clear: ['lo siento no puedo ir mi gata está enferma'] }], ['es', 'es.3.2.t3', { clear: ['esto es la tienda'] }], ['es', 'es.8.2.n2', { clear: ['qué es esto una pluma la encontré en la estación'] }],
    ['es', 'es.5.4.n1', { clear: ['vivo al lado del parque vamos a cantar juntas'] }], ['es', 'es.3.5.n2', { fail: ['ven contigo el baño está allí'] }], ['es', 'es.3.5.k', { fail: ['me puedes ayudar puedes venir contigo'], clear: ['me puedes ayudar puedes venir conmigo'] }], ['es', 'es.un_boleto_a_x', { clear: ['un boleto a china por favor', 'un boleto a japón por favor', 'un boleto a tokio por favor'] }],
    ['es', 'es.soy_de_x', { notclear: ['es de china'] }], ['es', 'es.10.5.s3', { fail: ['no perdimos el arroz'], clear: ['no pedimos el arroz'] }], ['es', 'es.8.2.s1', { fail: ['pedí el celular'], clear: ['perdí el celular'] }], ['es', 'es.5.4.t5', { fail: ['quieres bailar contigo'] }], ['es', 'es.ven_conmigo', { clear: ['ven conmigo'], fail: ['ven contigo'] }],
    ['es', 'es.8.1.s1', { near: ['tienes la cola larga'], clear: ['tiene la cola larga'] }], ['es', 'es.9.3.n4', { notclear: ['estoy ocupado este asiento estoy muy cansado'], clear: ['está ocupado este asiento estoy muy cansado'] }], ['es', 'es.10.3.t2', { near: ['mi amigo tengo alergia a las nueces'], clear: ['mi amigo tiene alergia a las nueces'] }], ['es', 'es.10.3.s1', { clear: ['no puedo comer carne'] }],
    ['es', 'es.no_tengo_x', { clear: ['no tengo hijas', 'no tengo hijos', 'no tengo hermanas'] }], ['es', 'es.a_las_x', { clear: ['a las tres cincuenta'], fail: ['a las sesenta', 'a las trescientos cincuenta'] }],
    ['ja', 'ja.6.2.g', { fail: ['家に帰ります'] }], ['ja', 'ja.12.2.a', { fail: ['晩ごはんを食べました', 'おいしいものを食べました', 'チキンが食べたいです'] }], ['ja', 'ja.12.1.e', { fail: ['昨日カフェで先生に会いました', '昨日カフェで友だちに会いました'] }], ['ja', 'ja.9.3.b', { fail: ['ここに座ってもいいですか'] }], ['ja', 'ja.8.4.i', { fail: ['すみません頭痛の薬はありますか'] }], ['ja', 'ja.12.2.animal', { fail: ['映画を見ました'] }], ['ja', 'ja.6.4.a', { fail: ['朝の明日はどうですか'] }],
    ['ja', 'ja.11.1.h', { fail: ['今日は雪ですでも週末は晴れです'] }], ['ja', 'ja.6.3.k', { clear: ['7時に夕飯を食べます'] }], ['ja', 'ja.0.5.k', { clear: ['じゃあねお気をつけて'] }], ['ja', 'ja.4.1.e', { pass: ['父は仕事をしていません'] }], ['ja', 'ja.5.4.h', { clear: ['ダンスがしたいですでもできません'] }], ['ja', 'ja.10.1.g', { clear: ['2人ですメニューをください'] }], ['ja', 'ja.10.5.f', { clear: ['ケーキはテイクアウトでカードで払えますか'] }],
    ['ja', 'ja.4.3.f', { fail: ['何曜日ですか火曜日いいえ月曜日です'], clear: ['何曜日ですか月曜日いいえ火曜日です'] }], ['ja', 'ja.6.4.f', { fail: ['9時はちょっと早いですね7時はどうですか'] }], ['ja', 'ja.12.2.i', { fail: ['山は寒いですコートを買いたいです'] }], ['ja', 'ja.12.2.island', { fail: ['島に行きましょう'] }], ['ja', 'ja.10.3.f', { fail: ['助けてナッツアレルギーです警察を呼んでください'] }], ['ja', 'ja.x_ni_sunde', { clear: ['私は東京に住んでいます'] }], ['ja', 'ja.x_goushitsu', { clear: ['302号室です', '三〇二号室です'] }],
    ['ja', 'ja.x_ni_ikimasu', { clear: ['わたしはパリに行きます'] }], ['ja', 'ja.12.5.g', { pass: ['ブラジルに行ったことがありますか旅行の話を聞かせてください'], clear: ['ブラジルに行ったことがありますか話を聞かせてください'] }], ['ja', 'ja.0.5.j', { clear: ['ありがとうございますじゃあね'] }],
    ['zh', 'zh.1.4.c', { clear: ['我要红色的，不是，蓝色的'], fail: ['我要蓝色的不对红色的'] }], ['zh', 'zh.9.2.b', { clear: ['坐十路，不对，坐十二路'], fail: ['别坐十二路'] }], ['zh', 'zh.6.1.eve_no', { fail: ['不是晚上是早上'] }], ['zh', 'zh.0.2.n2', { clear: ['不是我是日本人你呢'] }], ['zh', 'zh.6.2.go1', { fail: ['我回家'] }], ['zh', 'zh.7.4.a', { fail: ['我带一个礼物'] }], ['zh', 'zh.6.4.a', { fail: ['明天可以吗'] }],
    ['zh', 'zh.11.1.b', { fail: ['今天天气怎么样'], clear: ['明天天气怎么样'] }], ['zh', 'zh.11.4.g', { fail: ['酒店几点开门九点怎么样'] }], ['zh', 'zh.10.5.a', { near: ['不好意思我们没点这个'] }], ['zh', 'zh.12.1.h', { clear: ['你上周做了什么我跟朋友见面了'] }], ['zh', 'zh.9.3.c', { pass: ['这里可以吃饭吗'] }], ['zh', 'zh.4.3.h', { fail: ['今天星期四明天星期三'], clear: ['今天礼拜三明天礼拜四'] }], ['zh', 'zh.2.2.f', { fail: ['是十六岁不是六十岁'], clear: ['不是16岁是60岁'] }],
    ['zh', 'zh.9.2.a', { fail: ['不坐四路'] }], ['zh', 'zh.wo_x_teng', { fail: ['我没有头疼'] }], ['zh', 'zh.12.3.no_first', { fail: ['我不是第一次去的'] }], ['zh', 'zh.0.2.n3', { fail: ['对你是印尼人我呢'] }], ['zh', 'zh.12.2.d', { fail: ['我想买一件外套'] }], ['zh', 'zh.wo_chi_le_yi_x', { fail: ['我想吃面'], clear: ['我吃了一碗面'] }], ['zh', 'zh.keyi_saoma', { clear: ['可不可以扫码'] }], ['zh', 'zh.neng_bang_wo', { clear: ['能不能帮我一下'] }],
    ['zh', 'zh.11.4.i', { clear: ['周六还是周日我都可以'] }], ['zh', 'zh.shuijiao', { near: ['水觉'] }], ['zh', 'zh.x_zai_nali', { near: ['车站在那里'] }], ['zh', 'zh.ni_qu_guo_x_ma', { near: ['你去中国吗'], clear: ['你去过中国吗'] }], ['zh', 'zh.wo_qu_x', { near: ['我去过学校', '我去了学校'], clear: ['我去学校'] }], ['zh', 'zh.wo_dasuan_x', { clear: ['我打算去过马路'] }], ['zh', 'zh.x_zenmeyang', { clear: ['去过马路怎么样'] }],
  ].filter(x => LANGS.includes(x[0]));
  LANGS.forEach(l => Object.keys(OK).forEach(w => {
    const bad = []; let k = 0; ROWS.filter(x => x[0] === l && x[2][w]).forEach(([, id, W]) => W[w].forEach(h => { k++; const r = ask(l, id, h); if (!r) bad.push([id, '没有这一条']); else if (!OK[w](r) || r.err) bad.push([id, h, r.band, Math.round(r.score), r.err]); }));
    if (k) check(!bad.length, l + '：应该「' + NAME[w] + '」的 ' + k + ' 句', bad);
  }));
  // 提示说得出差在哪儿
  [['es', 'es.8.2.s3', 'perdí la bolso', 'form', 'bolsa'], ['es', 'es.un_x_por_favor', 'una té por favor', 'form', 'un'], ['en', 'en.8.4.s1', 'take this medicine three times a week', 'word', 'day'], ['ja', 'ja.4.3.f', '何曜日ですか、火曜日、いいえ、月曜日です', 'word', '曜日'], ['zh', 'zh.2.2.f', '是十六岁不是六十岁', 'word', '不是'], ['zh', 'zh.shuijiao', '水觉', 'tone', '睡觉'], ['zh', 'zh.11.1.b', '今天天气怎么样', 'word', '明天']]
    .filter(x => LANGS.includes(x[0])).forEach(([l, id, h, kind, want]) => { const r = ask(l, id, h); check(!!r && !!r.hint && r.hint.kind === kind && String(r.hint.want).includes(want), l + '：「' + h + '」→ 提示 ' + kind + '（' + want + '）', r && [r.band, r.hint]); });
  // 标红的词都在画面上那一句里（照这句别的说法说，也标画面上这一句的）
  LANGS.forEach(l => {
    const s = S(l), bad = []; let k = 0; Object.values(s.X.lines).filter((x, i) => i % 9 === 0).forEach(x => [x.t].concat((x.ok || []).slice(0, 1)).forEach(t => {
      const w = l === 'ja' || l === 'zh' ? Array.from(t.replace(/[。、，？！?!]/g, '')) : t.replace(/[¿¡.,?!]/g, '').split(' '); if (w.length < 4) return; w.splice(1, 1); k++;
      const r = s.ask(w.join(l === 'ja' || l === 'zh' ? '' : ' '), s.whole(x), x.z, ''); (r.diff || []).forEach(d => { if (d.at < 0 || x.t.slice(d.at, d.at + d.n) !== d.t) bad.push([x.id, w.join(' '), d]); });
    }));
    check(k > 20 && !bad.length, l + '：' + k + ' 句少说一个词，标的词都在画面上那一句里', bad);
  });
  // 西语的数：treinta y una monedas、treinta y un años
  if (LANGS.includes('es')) { const s = S('es'), it = s.X.items['es.cuesta_x'], a = J.samples(s, 'Cuesta {N} monedas.', 99, true, ''), b = J.samples(s, 'Tiene {N} años.', 99, true, ''); check(a.some(x => /y una monedas/.test(x)) && b.some(x => /y un años/.test(x)) && !a.concat(b).some(x => /uno (monedas|años)/.test(x)) && !!it && s.ask('cuesta treinta y una monedas', s.ways(it), 12, '').band === 'clear', 'es：考卷上写 treinta y una monedas、treinta y un años，说了算听清了', a.filter(x => /un[oa]? /.test(x)).slice(0, 3)); }
}
/* ==================== 14 数字后面的单数、阴阳性（12-26） ==================== */
{
  const T = { es: [['tell.price', 'Una moneda.', 'clear', 'n.1'], ['tell.price', 'Cuesta 2 moneda.', 'near', 'n.2'], ['tell.price', 'Cuesta treinta y una monedas.', 'clear', 'n.31'], ['for.nights', 'Por una noche.', 'clear', 'n.1'], ['for.nights', 'Por dos noche.', 'near', 'n.2'], ['in.min', 'En veintiún minutos.', 'clear', 'n.21'], ['tell.age', 'Tiene un año.', 'clear', 'n.1']],
    en: [['tell.price', 'One dollar.', 'clear', 'n.1'], ['tell.price', 'Two dollar.', 'near', 'n.2'], ['tell.price', "It's two hundred and five dollars.", 'clear', 'n.205'], ['for.nights', 'For one night.', 'clear', 'n.1'], ['tell.age', "She's one year old.", 'clear', 'n.1']] };
  const M = require('../teach/match.js'), Course = require('../teach/course.js');
  for (const l of Object.keys(T)) {
    require('../teach/data/' + l + '.js'); const c = Course.wrap(globalThis.TEACH_DATA[l]);
    const bad = T[l].map(([k, h, band, id]) => { const a = M.accepts({ take: [k] }, { course: c }), r = M.judge([h], a, M.options(c, { accepts: a })); return r.band === band && (r.slots || {}).N === id ? null : [h, r.band, r.slots]; }).filter(Boolean);
    check(!bad.length, l + '：一个的时候说单数也对，两个还说单数会提醒；数是几没认错', bad);
  }
}

// 中文课自己有个写法就叫 one（{KIN:one} 一个哥哥、{PLACE:one} 一家酒店），和上面 oneamt / onef / onem 不是一回事，别一起挡了（12-26 Mac 抓到的）
{
  require('../teach/data/zh.js'); const M = require('../teach/match.js'), c = require('../teach/course.js').wrap(globalThis.TEACH_DATA.zh), a = M.accepts({ take: [globalThis.TEACH_DATA.zh.items['zh.wo_you_x'].c] }, { course: c });
  const bad = ['有一个孩子。', '有一个哥哥。', '我家有一个哥哥。', '我家有一个孩子。', '我有一个哥哥。'].map(h => { const r = M.judge([h], a, M.options(c, { accepts: a })); return r.band === 'clear' ? null : [h, r.band, r.score]; }).filter(Boolean);
  check(!bad.length, 'zh：「有一个哥哥」「有一个孩子」照原样说就算说清', bad);
}
// 数是一的时候，给他看的、念给他听的那一句也写单数；twenty-one、treinta y una 照旧是复数
(() => {
  const M = require('../teach/match.js'), T = [['en', "It's one dollars.", "It's one dollar."], ['en', "She's one years old.", "She's one year old."], ['en', "It's twenty-one dollars.", "It's twenty-one dollars."], ['en', "It's one hundred and one dollars.", "It's one hundred and one dollars."],
    ['es', 'Cuesta una monedas.', 'Cuesta una moneda.'], ['es', 'Una veces al día.', 'Una vez al día.'], ['es', 'Tiene un años.', 'Tiene un año.'], ['es', 'Cuesta treinta y una monedas.', 'Cuesta treinta y una monedas.'], ['es', 'Cuesta ciento una monedas.', 'Cuesta ciento una monedas.'], ['zh', '有一个孩子。', '有一个孩子。']];
  const bad = T.filter(([l, x, y]) => M.one(l, x) !== y).map(([l, x]) => [l, x, M.one(l, x)]).concat(JSON.stringify(M.one('es', ['Por', 'una', 'noches.'])) === '["Por","una","noche."]' ? [] : [['一块一块的']]);
  check(!bad.length, '数是一，后面写单数；二十一、三十一还是复数', bad);
})();

console.log('\n对的一共 ' + sum.right + ' 句，没过 ' + sum.failed + '，差一点（也过）' + sum.near + '；错的一共 ' + sum.wrong + ' 句，过了 ' + sum.passed);
if (SLOW.length) console.log('⚠ 慢了 ' + SLOW.length + ' 处（只提醒，机器忙的时候正常；闲的时候还这样就要看一看）');
// 同一句有几种说法，仍要指出改了意思或漏掉的那个词。
LANGS.forEach(l => {
  require('../teach/data/' + l + '.js');
  const D = global.TEACH_DATA[l], c = Course.wrap(D), adult = Course.wrap(D, 'adult');
  const hear = (id, h, typed) => {
    const course = D.adult.lines[id] ? adult : c, upTo = course.get(id).lesson, a = M.accepts({ id }, { course, upTo });
    const o = M.options(course, { upTo, accepts: a, me: { name: 'Ana' }, who: 'Sam' });
    return typed ? M.typed(h, a, o) : M.judge([h], a, o);
  };
  const near = {
    en: [
      ['3.3.s1', 'Turn right at the station.', 'left'], ['6.2.x7', 'I always get up late.', 'early'],
      ['1.1.n1', "No, it's a bag. It's a pen.", 'not'],
      ['5.3.n3', 'Can you play chess? No, but not very well.', 'Yes'],
      ['3.1.t1', 'There? Is this the toilet?', 'Here'],
      ['3.4.n3', 'Is there an ATM near there? Is it far?', 'here'],
      ['3.4.x6', "Is there a market near there? I'm new here.", 'here'],
      ['7.2.x11', 'My friends are there. Would you like to join us?', 'here'],
      ['9.3.n2', 'Can I sit down there? It hurts here.', 'here'],
      ['9.3.n3', "Sorry, you can't eat there. The cafe is over there.", 'here'],
      ['9.3.n5', "You can't swim there, but the beach is over there.", 'here'],
      ['5.2.s1', 'I often chess.', 'play'], ['i_often_x', 'I often chess.', 'play'], ['i_saw_x', 'I saw park.', 'a'],
      ['5.2.ad1', 'I work, and I often chess in the park.', 'play'],
      ['12.5.t12', 'After that, I saw park. It was beautiful!', 'a']
    ],
    es: [
      ['9.1.x4', '¿Me puedes ayudar? Perdí tu boleto.', 'mi'],
      ['0.3.c', 'Como você está, Rosa?', 'estás'], ['1.3.f', 'Três livros, por favor.', 'libros'],
      ['8.2.s1', 'Perdi o celular.', 'el'], ['10.1.s2', 'Uma mesa para três, por favor.', 'Una'],
      ['son_las_x', 'Son las uno.', 'una'], ['que_hiciste_x', '¿Qué hiciste mañana?', 'ayer'],
      ['son_las_x', 'Son tres.', 'las'], ['6.1.k', 'Son nueve y media.', 'las'],
      ['6.2.ad1', 'Voy al trabajo a ocho y media.', 'las']
    ],
    ja: [
      ['1.1.d', 'あれは財布ですか？', 'これ'], ['6.3.a', '晩ごはんのまえで、ゆっくりします。', 'あと'],
      ['10.3.then_cant', 'じゃあ、彼は食べられません。', 'わたし'], ['10.5.n', '今度は彼がごちそうします。', 'わたし'],
      ['sukoshi', '少しでます。', 'き'], ['sukoshi', 'すこしでます。', 'き'],
      ['12.3.mount_q', '山はどうしたか？', 'で'], ['12.4.but_happy', 'でも、うれしったです。', 'か'], ['12.4.yes_happy', 'はい、うれしったです！', 'か']
    ],
    zh: [
      ['0.3.a', '晚上好！最近怎么样？', '早上'], ['8.4.back', '一天三次，吃饭以后。', '以前'],
      ['0.5.n3', '再见，罗莎！昨天见！', '明天'],
      ['12.1.no_yest', '不是，不是昨天。', '是'], ['5.3.swim_little', '不会，会一点。', '会'],
      ['danshi', '但不是', '是'], ['12.5.noodles', '我吃了一面，很好吃。', '碗']
    ]
  };
  const same = {
    en: [['im_x', "I'm Ana Lima."]],
    es: [['son_las_x', 'Es la una.'], ['que_hiciste_x', '¿Qué hiciste ayer?']],
    ja: [
      ['0.4.h', 'わかりません。かいってなんですか？'], ['4.1.r', 'きょうは休みです！'], ['4.1.r', 'きょうはやすみです'],
      ['6.1.k', 'おはようございますいまあさのよじです'], ['6.1.k', 'おはようございます！今、朝の四時です。'],
      ['6.2.home', 'ごごいえにかえります'], ['6.5.g', 'いまどこですかいえですか'], ['11.1.today_sun', 'きょうは晴れです'], ['11.1.today_sun', 'きょうははれです']
    ],
    zh: [
      ['ting_bu_dong', '我没听懂。'], ['0.2.n3', '對，我是印尼人。你呢？'], ['0.3.e3', '我也有點累。'], ['0.4.e4', '慢一點，好嗎？謝謝！'],
      ['0.5.e2', '我朋友有點累。'], ['1.1.n4', '對，這是包。謝謝！'], ['1.1.n5', '這是什麼？是筆，對嗎？'], ['6.1.d', '現在兩點半。']
    ]
  };
  const bad = [];
  near[l].concat(same[l]).forEach(([k, h, w]) => {
    const r = hear(l + '.' + k, h);
    if (w ? r.band !== 'near' || !r.diff.some(d => d.t.includes(w)) : r.band !== 'clear') bad.push([k, h, r.band, r.diff]);
  });
  check(!bad.length, l + '：换词漏词标在原句上，同音转写照过', bad);
  if (l === 'en') {
    const wrong = ['我是学生', '我是中国人', '我的朋友', '我不认识你', 'わたしの友だち', 'temanku', 'Bonjour', 'Ana Rosa Lima', 'zzzz unknown noise'];
    check(wrong.every(h => !PASS(hear('en.im_x', h))) && wrong.concat('Zulfikar').every(h => !PASS(hear('en.my_friend', h))), '别的语言不能当名字，只报名字也没说 my friend');
  }
  if (l === 'zh') {
    const py = [['9.4.b', 'nǐ děi qǐ chuáng'], ['9.4.b', 'ni de qi chuang'], ['9.4.c', 'ni dei shang xue'], ['toufa_hen_chang', 'tou fa hen chang'], ['toufa_hen_chang', 'tou fa hen zhang'], ['na_shi_shei', 'na shi shei'], ['na_shi_shei', 'na shi shui']];
    const miss = py.filter(([k, h]) => hear('zh.' + k, h, true).band !== 'clear');
    check(!miss.length, '拼音按教材读，常见读法也收', miss);
  }
});

console.log((fails ? 'FAIL ' + fails : 'PASS') + '（' + total + ' 项）');
if (fails) process.exitCode = 1;
