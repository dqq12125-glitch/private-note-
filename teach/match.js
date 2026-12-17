// 回声岛 · 听到的话对不对（window.TeachMatch / Node 模块）。规矩在 tools/teach/TEACH.md §5、§9。不碰 DOM、不联网，加载时什么都不做。
//
// 打分还是四门语言现在的模块（es / ja / zh 在 EchoLang，英语在 game.js），一个字不改；这里只在外面包一层：
//   整句都要用上；空格先换成替身词；别的教过的说法分更高就不算；四档：clear 听清了 / near 差一点 / other 别的 / no 没听清。
//
// judge(alts, accepts, o) → { band, score, i, id, slots, ids, also, rival, heard, marks, how, rude }
//   alts    识别给的几种写法，按先后试，第一个「听清了」就停
//   accepts [字 或者 { t, id, seg, r }]，accepts() 给的直接能用；i 是第几条
//   o = { lang, lex 读音表, own 单子（own.json，按类名）, glue, me 学的人自己的（{ name }）, who 岛民的名字,
//         rivals 这座岛教过的回声（整个条目，或者只有字）, taught 所有教过的回声（不给就用 rivals）, mod 打分模块, cap 字 → 最多几分 }
//   slots.COUNTRY 等是单子里的编号，单子里没有的记 '?'；slots.NAME 只有 true —— 听到的名字不交出去
//   ids  这一口气里说到的所有教过的回声；also 是里面除了这一条以外的
//   heard 给画面看的那一行：名字那一格换成他自己写的（没有就是 ___），难听的话是空的
// accepts(node, { course, upTo, draw }) → 这一步收的说法：[{ t, id, seg, r, c, one }]   draw 成串的这一题抽到哪个（'n.3'）；one 这一条是串里的哪个
// options(course, { upTo, who, me, accepts }) → 上面那个 o（单子、读音表、对手都从课里拿，按课存着）
// live(accepts, o) → { hear(字, 毫秒), done(毫秒), last }   说话当中用：句型齐了、空格里有词、字停住 0.6 秒就可以停
// ask(alts, o) → 'again' | 'slow' | ''   「Sorry?」「Slowly, please.」
// typed(字, accepts, o) → 和 judge 一样；日语、中文可以打罗马字 / 拼音
// use('en', { score(目标, 听到的) })   网页里把 game.js 的英语打分交进来；Node 里自己从 game.js 取
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachMatch = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const NODE = typeof module !== 'undefined' && !!module.exports && typeof require === 'function';
  const CLEAR = 88, NEAR = 60;
  const set = s => new Set(s.split(/\s+/).filter(Boolean));
  const cjk = l => l === 'ja' || l === 'zh';

  /* ==================== 打分模块 ==================== */
  const MODS = {};
  const use = (l, m) => { MODS[l] = m; for (const k of ENG.keys()) if (k.split('|')[0] === l) ENG.delete(k); return m; };
  // 英语的打分在 game.js 里面：取出那一段原文来跑（只有 Node 的测试和工具用）
  function english(text) {
    const a = text.indexOf("const ONES = ['zero'"), b = text.indexOf('function bestScore(target, alts)');
    if (a < 0 || b < 0) throw new Error('game.js 里找不到打分那一段');
    const f = new Function('const range=n=>Array.from({length:n},(_,i)=>i);const LANG=null;' + text.slice(a, b) + ';return scoreSpeech;')();
    return { code: 'en', score: f };
  }
  function modOf(l) {
    if (MODS[l]) return MODS[l];
    let L = root.EchoLang; if (!L && NODE) L = require('../lang.js');
    if (l !== 'en') { if (L && !L.has(l) && NODE) require('../lang-' + l + '.js'); if (L && L.has(l)) return (MODS[l] = L.get(l)); }
    else if (root.EchoGame && root.EchoGame.speech) return (MODS.en = { code: 'en', score: root.EchoGame.speech.scoreSpeech });
    else if (NODE) return (MODS.en = english(require('fs').readFileSync(require('path').join(__dirname, '../game.js'), 'utf8')));
    throw new Error('TeachMatch：没有「' + l + '」的打分模块，先 TeachMatch.use');
  }

  /* ==================== 各门语言的小单子 ==================== */
  const FILL0 = { en: set('um uh uhm er erm hmm hm mm ah'), es: set('eh em mm hmm ah mmm'), ja: /えーっと|えっと|ええと|えーと|うーんと|うーん|あのー|あのう/g, zh: /[嗯呃额]+/g };   // 哪儿都去掉
  const FILL = {                                                                  // 一句话前后可以带的
    en: ['oh', 'well', 'so', 'ok', 'okay', 'and', 'but', 'please', 'yes', 'yeah', 'no', 'hey', 'hi', 'right', 'sure', 'thanks', 'sir', 'madam', 'hello', 'hi there', 'hello there', 'hey there', 'good morning', 'good afternoon', 'good evening'],
    es: ['oh', 'ay', 'pues', 'bueno', 'vale', 'ok', 'y', 'pero', 'por favor', 'sí', 'claro', 'oye', 'mire', 'señor', 'señora', 'señorita', 'gracias', 'hola', 'a ver', 'yo', 'e', 'buenos días', 'buenas tardes', 'buenas noches', 'buenas'],
    ja: ['はい', 'いいえ', 'いえ', 'ええ', 'うん', 'あ', 'ああ', 'あの', 'じゃ', 'じゃあ', 'では', 'すみません', 'でも', 'ね', 'よ', 'そうですね', 'どうも', 'まあ', 'こんにちは', 'おはようございます', 'おはよう', 'こんばんは'],
    zh: ['是的', '是', '不是', '对', '好', '好的', '那个', '那', '啊', '呀', '哦', '嗨', '啦', '吧', '哈', '但是', '不好意思', '谢谢', '先生', '女士', '你好', '您好', '大家好', '早上好', '晚上好', '下午好', '请问', '和'] };
  const STOP = {                                                                  // 不会是名字的常用词（教过的词、小词另外算）
    en: set('i you he she we they it not no yes a an the at in on to my your what who where how know think very hungry tired fine good happy sad busy sorry ready here there lost sick okay going coming late early new nice great cool cold hot thirsty bored nervous excited scared afraid married single alone beautiful pretty big small expensive cheap easy difficult important true delicious please thanks thank nothing nobody this that these those'),
    es: set('yo tu el la un una no si que quien donde como se sabe muy hambre sed sueno cansado cansada perdido perdida bien mal aqui listo lista feliz estudiante en a del con esto este esta eso estos estas ese esa lo siento perdon tengo quiero estoy soy es gracias vale nada todo tarde nuevo nueva solo sola casado casada soltero soltera bueno buena bonito bonita malo mala grande pequeno pequena caro cara barato barata facil dificil importante verdad frio caliente rico rica'),
    ja: /^(だいじょうぶ|だめ|いい|よい|すき|きらい|そう|ここ|そこ|あそこ|これ|それ|あれ|がくせい|せんせい|げんき|はじめて|わたし|ぼく|おれ|あなた|ひま|びょうき|おなか|なに|なん|だれ|どこ|いつ|わか|しら|ほんとう|つかれ|にほんじん|がいこくじん|みんな|ひとり)|(です|ます|ました|ません|ですか|さい|ない|たい|から|って|を)$/,
    zh: /[我你您他她不没是吗呢哪谁什么怎几很太也都就请再说知饿累渴忙病想要喜欢]|^[一两三四五几这那][个本只杯条张件位把辆双]|(人|的|了|学生|老师|好|叫)$/ };
  const OPENCLS = { NAME: 1, WORD: 1, CITY: 1 };                                   // 什么字都收
  const LOOSE = { COUNTRY: 1, LANG: 1, JOB: 1, HOBBY: 1 };                         // 说自己的：单子里没有也算对，记成 '?'
  const POLITE = /[\s,，、]*(thanks|thank you|please|gracias|por favor|谢谢|謝謝)[.!。！]*$/i;
  const UNION = { THING: ['thing', 'drink', 'food'] };
  const NOTPLACE = { en: STOP.en, es: STOP.es, ja: /[をがは]|^(がくせい|せんせい|げんき|だいじょうぶ|だめ|すき|かいしゃいん|がいこく)/, zh: /^(外国|本地|年轻|机器|成年|好|坏|老|大|小|女|男|学生|老师|一个)|[我你他她不是的了吗呢什么哪谁几怎]/ };
  // 替身词：[写法, 读音]
  const PH = {
    NAME: { en: ['Grace'], es: ['Rosa'], ja: ['さくら', 'さくら'], zh: ['小明', 'xiǎo míng'] },
    COUNTRY: { en: ['Japan'], es: ['Japón'], ja: ['にほん', 'にほん'], zh: ['日本', 'rì běn'] },
    LANG: { en: ['Japanese'], es: ['japonés'], ja: ['にほんご', 'にほんご'], zh: ['日语', 'rì yǔ'] },
    JOB: { en: ['cook'], es: ['cocinero'], ja: ['がくせい', 'がくせい'], zh: ['厨师', 'chú shī'] },
    HOBBY: { en: ['dancing'], es: ['bailar'], ja: ['おんがく', 'おんがく'], zh: ['跳舞', 'tiào wǔ'] },
    WORD: { en: ['shell'], es: ['concha'], ja: ['さくら', 'さくら'], zh: ['贝壳', 'bèi ké'] },
    CITY: { en: ['Paris'], es: ['París'], ja: ['とうきょう', 'とうきょう'], zh: ['北京', 'běi jīng'] } };
  const MAXOPEN = { en: 3, es: 3, ja: 10, zh: 6 };
  // 加在句子里意思差不多的词：第一遍对不上就拿掉再比一遍
  const SOFT = { en: set('very really quite just also too pretty bit little actually now'), es: set('muy un poco bastante también ahora realmente'), ja: /とっても|とても|すごく|ちょっと|少し|すこし|本当に|ほんとうに|今|いま/g, zh: /[很真也太]|非常|特别|有点|一点儿?|现在/g };
  // 我 / 你 / 他：两边说的不是同一个人，意思就反了
  const WHOSE = {
    en: [set('i my me mine we our'), set('you your yours'), set('he she they his her their him')],
    es: [set('yo soy estoy tengo hablo quiero vivo trabajo llamo necesito puedo voy mi'), set('tu te eres estas tienes hablas quieres vives trabajas llamas puedes necesitas'), set('es esta tiene habla llama ella vive trabaja')] };
  const ASKW = { en: set('what where who how when why which whose'), es: set('donde quien quienes cuanto cuantos cuanta cuantas cual cuando') };
  const JOIN = { en: set('and but because so or now then'), es: set('y pero porque entonces ahora aunque'), zh: /^(但是|可是|不过|因为|所以|而且|现在|然后|以前|从)/ };   // 后面另起一句
  const ASKS = {
    again: { en: ['sorry', 'pardon', 'excuse me', 'what', 'sorry what', 'again please', 'one more time', 'once more please', 'say that again', 'can you say that again', 'can you repeat that', 'repeat please', "i didn't hear you"],
      es: ['perdón', 'perdona', 'disculpa', 'cómo', 'qué', 'otra vez', 'otra vez por favor', 'una vez más', 'puedes repetir', 'repite por favor', 'me lo repites', 'no te oí'],
      ja: ['もう一度', 'もう一度お願いします', 'もう一度言ってください', 'すみませんもう一度お願いします', 'もう一回お願いします', 'え', 'なんですか', 'すみません'],
      zh: ['再说一遍', '请再说一遍', '再说一次', '请再说一次', '你说什么', '什么', '没听清', '我没听清', '不好意思'] },
    slow: { en: ['slowly please', 'slowly', 'slower please', 'more slowly please', 'please speak slowly', 'can you speak more slowly', 'can you speak slowly', 'speak slowly please', "i don't understand", 'slow down please'],
      es: ['más despacio', 'más despacio por favor', 'despacio por favor', 'despacio', 'habla más despacio', 'puedes hablar más despacio', 'más lento por favor', 'no entiendo', 'no comprendo'],
      ja: ['ゆっくりお願いします', 'ゆっくり', 'もっとゆっくりお願いします', 'ゆっくり話してください', 'もう少しゆっくりお願いします', 'わかりません', '分かりません'],
      zh: ['慢一点', '请慢一点', '请说慢一点', '慢点', '说慢点', '慢一点儿', '请慢慢说', '听不懂', '我听不懂', '我不明白'] } };
  // 难听的话只存指纹（数字），不把字写在这儿。加一个：TeachMatch._.finger('…')
  const RUDE = { en: new Set([931162246, 935924835, 1674552575, 1698156692, 1825958011, 2090526271, 2170560880, 2283036957, 2302528950, 2444789715, 2450813147, 2460286864, 2505785029, 2758825305, 2761596009, 2824268595, 3114006918, 3166622297, 3478407156, 3610473989, 3634523446, 3646700319, 3656079069, 3866578250, 3907494234, 4250961641]), es: new Set([386747934, 621363009, 707198566, 874974756, 1063377978, 1332535621, 1450588375, 1548014041, 1972788748, 2141837227, 2154276371, 2389163037, 2605556010, 3030953490, 3064508728, 3340643359, 3567109079, 3772838564, 3869347642, 3948286001, 4003124422]), ja: new Set([670911, 731608161, 988762841, 1088102997, 1208432976, 1523144707, 1534483841, 1853594431, 2090518559, 2319841533, 3085962352, 3233102595, 3857732826, 4127635514]), zh: new Set([72007592, 174765970, 174851272, 698433429, 955965266, 1174855272, 1297017633, 1515588552, 1936423947, 2033792626, 2274246893, 2279612960, 2594863128, 2777628727, 2887571983, 3031277129, 3240698426, 3353138419, 3547991239, 4088409059]) };
  const finger = s => { let h = 0x811c9dc5; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h; };

  /* ==================== 一门语言（按语言 + 读音表存着） ==================== */
  const ENG = new Map(); let LEXN = 0; const LEXID = new WeakMap();
  const idOf = o => { if (!o || typeof o !== 'object') return 0; if (!LEXID.has(o)) LEXID.set(o, ++LEXN); return LEXID.get(o); };
  function engine(o) {
    const l = o.lang, key = l + '|' + idOf(o.lex) + '|' + idOf(o.mod);
    let E = ENG.get(key); if (E) return E;
    E = { l, C: cjk(l), mod: o.mod || modOf(l), lex: o.lex || null, sc: new Map(), hs: new Map(), pats: new Map(), lists: new WeakMap(), sets: new Map() };
    const key1 = l === 'es' ? w => E.mod._.pk(fold(w)) : w => w, keyed = s => new Set([...s].map(key1));
    if (!E.C) { E.whose = WHOSE[l].map(keyed); E.askw = keyed(ASKW[l]); E.stop = keyed(STOP[l]); E.her = keyed(set('ella ellos ellas')); E.soft = new Set([...SOFT[l]].map(fold)); }
    if (ENG.size > 12) ENG.delete(ENG.keys().next().value);
    ENG.set(key, E); return E;
  }
  const put = (m, k, v, max) => { if (m.size >= max) m.delete(m.keys().next().value); m.set(k, v); return v; };

  /* ---------- 切词：听到的话、说法都走这里 ---------- */
  // { n, s 写法, o 给人看的写法, k [[单位…]…], pm 前面一共几个单位, brk 后面有没有停顿, kata, rd 读音（日语）, raw 原话 }
  const ONE = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const TEN = ' ten twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  const enN = n => (n < 20 ? ONE[n] : n < 100 ? TEN[Math.floor(n / 10)] + (n % 10 ? ' ' + ONE[n % 10] : '') : n < 1000 ? ONE[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + enN(n % 100) : '') : String(n));
  const ENSAME = {}; ['one won', 'two to too', 'four for', 'eight ate', 'i eye aye', 'no know', 'hi high', 'see sea', 'here hear', 'there their', 'by buy bye', 'hour our', 'meet meat', 'where wear ware',
    'right write', 'new knew', 'ok okay', 'red read', 'blue blew', 'week weak', 'son sun', 'wait weight', 'your youre', 'colour color', 'grey gray', 'favourite favorite', 'mum mom', 'its it'].forEach(g => { const a = g.split(' '); a.forEach(w => { ENSAME[w] = a[0]; }); });
  const ENBARE = { im: 'i am', ive: 'i have', dont: 'do not', doesnt: 'does not', cant: 'can not', cannot: 'can not', whats: 'what is', thats: 'that is', hes: 'he is', shes: 'she is', wheres: 'where is', whos: 'who is', isnt: 'is not', arent: 'are not', youre: 'you are', didnt: 'did not', lets: 'let us' };
  function enUnits(w) {
    let s = ' ' + w.toLowerCase() + ' ';
    s = s.replace(/[$£€]\s?(\d+)/g, '$1 dollars').replace(/\d+/g, d => ' ' + enN(+d) + ' ').replace(/\bcan't\b/g, 'can not').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not').replace(/\blet's\b/g, 'let us')
      .replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'s\b/g, ' is').replace(/'d\b/g, ' would').replace(/'ll\b/g, ' will').replace(/'ve\b/g, ' have').replace(/['’]/g, '');
    return s.split(/[^\p{L}]+/u).filter(Boolean).flatMap(x => (ENBARE[x] || x).split(' ')).map(x => ENSAME[x] || x);
  }
  const MONEY = { en: { $: 'dollars', '£': 'pounds', '€': 'euros' }, es: { $: 'pesos', '£': 'libras', '€': 'euros' } };
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const SMALL = /[ぁぃぅぇぉゃゅょゎ]/;
  function latin(E, h) {
    const T = blank(h); let x = String(h).normalize('NFC').replace(/[’‘`´]/g, "'").replace(/\b(?:\p{L}\.){2,}/gu, m => m.replace(/\./g, ''));
    x = x.replace(/([$£€])\s?(\d+)(?![.,]?\d)/g, (m, c, n) => n + ' ' + MONEY[E.l][c]);
    x = x.replace(/(\p{L})-(?=\p{L})/gu, '$1 ').replace(/(\d)[.,](?=\d)/g, '$1\u0003');
    x.split(/\s+/).forEach(w0 => {
      const w = w0.replace(/^[^\p{L}\p{N}$£€]+|[^\p{L}\p{N}%°']+$/gu, '').replace(/'+$/, '').replace(/\u0003/g, '.');
      if (w && !FILL0[E.l].has(fold(w))) { const k = E.l === 'en' ? enUnits(w) : E.mod.units(w).map(u => E.mod._.pk(u)); if (k.length) add(T, w, w, k, w); }
      if (/[.,!?;:…]["”)]*$/.test(w0) && T.n) T.brk[T.n - 1] = true;
    });
    return T;
  }
  const blank = raw => ({ n: 0, s: [], o: [], k: [], pm: [0], brk: [], kata: [], rd: [], raw: String(raw) });
  const add = (T, s, o, k, rd, kata) => { T.n++; T.s.push(s); T.o.push(o); T.k.push(k); T.pm.push(T.pm[T.pm.length - 1] + k.length); T.brk.push(false); T.kata.push(!!kata); T.rd.push(rd); };
  const toHira = c => (/[ァ-ヶ]/.test(c) ? (c === 'ヵ' || c === 'ヶ' ? 'か' : String.fromCharCode(c.charCodeAt(0) - 0x60)) : c);
  const ISPUN = /[\s　、。，．,.!！?？「」『』（）()［］[\]【】〈〉《》・…‥〜～~:：;；"'“”‘’\-—―_／/｢｣･]/;
  const STOPS = /[、。，．,.!！?？…;；]/;
  // 标点去掉、记住停顿；hs 打分用的写法，og 原来的字，一一对应
  function strip(E, h) {
    let x = String(h).normalize('NFKC'); if (E.l === 'zh') x = x.replace(/([你您])[呐讷]$/, '$1呢');
    if (E.l === 'ja') x = x.replace(/¥\s*([\d,]+)/g, '$1円').replace(/(\d),(?=\d{3})/g, '$1'); else x = x.replace(/¥\s*(\d+)/g, '$1块');
    const hs = [], og = [], br = new Set();
    for (const c of x) { if (/\d/.test(hs[hs.length - 1] || '') && /[:：]/.test(c)) { hs.push(':'); og.push(':'); continue; } if (ISPUN.test(c)) { if (STOPS.test(c) && hs.length) br.add(hs.length); continue; } hs.push(E.l === 'ja' ? toHira(c).toLowerCase() : c.toLowerCase()); og.push(c); }
    const s = hs.join(''), dead = new Set(); let m; const re = FILL0[E.l]; re.lastIndex = 0;
    while ((m = re.exec(s))) for (let q = 0; q < m[0].length; q++) dead.add(m.index + q);
    if (!dead.size || dead.size === hs.length) return { hs, og, br };
    const a = [], b = [], nb = new Set();
    hs.forEach((c, i) => { if (br.has(i)) nb.add(a.length); if (!dead.has(i)) { a.push(c); b.push(og[i]); } });
    return { hs: a, og: b, br: nb };
  }
  function japanese(E, h, cut) {
    const T = blank(h), { hs, og, br } = strip(E, h), s = hs.join(''), at = new Set([0, hs.length]);
    (cut || []).forEach(v => { let k = s.indexOf(v); while (k >= 0) { at.add(k); at.add(k + v.length); k = s.indexOf(v, k + 1); } });   // 日本人 → 日本 | 人
    const cs = [...at].sort((a, b) => a - b), J = E.mod._;
    const list = [];
    for (let q = 0; q + 1 < cs.length; q++) {
      const part = hs.slice(cs[q], cs[q + 1]).join(''); let last = null;
      J.conv(part, { lex: E.lex }).forEach(u => {
        if (last && last.a === u.s0 && last.b === u.s1) { last.rd += u.a[0]; return; }
        last = { a: u.s0, b: u.s1, rd: u.a[0], alt: u.a, raw: u.raw }; list.push([cs[q], last]);
      });
    }
    const F = Array.from(J.fold(list.map(x => x[1].rd).join(''))); let p = 0;
    list.forEach(([b, u]) => {
      const len = Array.from(u.rd).length, k = J.morae(F.slice(p, p + len).join('')), a = b + u.a, z = b + u.b, o = og.slice(a, z).join(''); p += len;
      add(T, hs.slice(a, z).join(''), o, k, u.rd, /^[ァ-ヺー]+$/.test(o));
      if (u.alt.length > 1) T.alts = (T.alts || new Map()).set(T.n - 1, u.alt);
      if (br.has(z)) T.brk[T.n - 1] = true;
    });
    return T;
  }
  function chinese(E, h) {
    const T = blank(h), { hs, og, br } = strip(E, h);
    const num = n => { const D = '零一二三四五六七八九'; return n < 10 ? D[n] : n < 20 ? '十' + (n % 10 ? D[n % 10] : '') : n < 100 ? D[Math.floor(n / 10)] + '十' + (n % 10 ? D[n % 10] : '') : n % 100 ? '' : n < 1000 ? D[n / 100] + '百' : ''; };
    for (let i = 0; i < hs.length;) {
      let j = i + 1; if (/[\d.]/.test(hs[i])) while (j < hs.length && /[\d:]/.test(hs[j])) j++; else if (/[a-z]/.test(hs[i])) while (j < hs.length && /[a-z]/.test(hs[j])) j++;
      const w0 = hs.slice(i, j).join(''), w = (/^\d{1,3}$/.test(w0) && num(+w0)) || w0, soft = w === '儿' && T.n && !/[女男婴幼孤托健]/.test(hs[i - 1]);
      add(T, w, og.slice(i, j).join(''), soft ? [] : zhKey(E, w), w);
      if (br.has(j)) T.brk[T.n - 1] = true;
      i = j;
    }
    return T;
  }
  const ZK = new Map();
  const zhKey = (E, w) => ZK.get(w) || put(ZK, w, E.mod.units(w, { lex: null }).map(x => (x === 'liang' ? 'er' : x)), 4000);
  const toks = (E, h, cut) => (E.l === 'ja' ? japanese(E, h, cut) : E.l === 'zh' ? chinese(E, h) : latin(E, h));
  const glue = (E, a) => a.join(E.C ? '' : ' ');

  /* ---------- 粗筛：单位的指纹 + 最长公共部分 ---------- */
  const BIT = new Map(); let bitN = 0;
  const bit = k => { let b = BIT.get(k); if (b === undefined) { b = bitN++ % 62; BIT.set(k, b); } return b; };
  const mask = ks => { let a = 0, b = 0; ks.forEach(k => { const x = bit(k); if (x < 31) a |= 1 << x; else b |= 1 << (x - 31); }); return [a, b]; };
  const pop = x => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
  const eqK = (a, b) => a === b || (a.length > 4 && b.length > 4 && a.slice(0, 4) === b.slice(0, 4));
  function lcs(a, b) {
    const n = b.length; let prev = new Array(n + 1).fill(0);
    for (let i = 0; i < a.length; i++) { const cur = [0]; for (let j = 0; j < n; j++) cur.push(eqK(a[i], b[j]) ? prev[j] + 1 : Math.max(prev[j + 1], cur[j])); prev = cur; }
    return prev[n];
  }

  /* ---------- 自己的词、国家、数字：单子按读音做成一张表 ---------- */
  const txt = v => (Array.isArray(v) ? v[0] : v), rdg = v => (Array.isArray(v) ? v[1] : undefined);
  const spanKey = (E, T, i, j) => (E.l === 'ja' ? E.mod._.fold(T.rd.slice(i, j).join('')) : [].concat(...T.k.slice(i, j)).join(' '));
  function wordKey(E, t, r) { if (E.l === 'ja' && r) return E.mod._.fold(E.mod._.nz(r)); const T = toks(E, t); return spanKey(E, T, 0, T.n); }
  function listOf(E, own) {
    if (!own) return { cut: [], cls: {}, words: new Set(), geo: new Set(), all: new Set() };
    let L = E.lists.get(own); if (L) return L;
    L = { cut: [], cls: {}, words: new Set(), geo: new Set(), all: new Set() }; E.lists.set(own, L);
    Object.keys(own).forEach(c => {
      const M = L.cls[c] = { map: new Map(), first: new Set(), max: 1, own: own[c] };
      Object.entries(own[c] || {}).forEach(([id, o]) => {
        if (!o || o.no) return;
        const one = (v, how, r) => {
          const t = txt(v); if (!t) return; const key = wordKey(E, t, rdg(v) || r); if (!key) return;
          const a = M.map.get(key) || []; if (!a.some(x => x.id === id && x.how === how)) a.push({ id, how, o }); M.map.set(key, a);
          const n = toks(E, t).n; M.max = Math.max(M.max, n + (E.l === 'ja' ? 3 : 1)); M.first.add(key[0]);
          if (E.l === 'ja' && /[㐀-鿿]/.test(t)) { const w = Array.from(t.normalize('NFKC')).map(toHira).join(''); if (w.length > 1) L.cut.push(w); }
          if (c === 'country' || c === 'lang') key.split(' ').forEach(w => { L.words.add(w); if (c === 'country') L.geo.add(w); }); else if (c !== 'name' && c !== 'who') L.all.add(key);
        };
        if (c !== 'name' && c !== 'who') { one(o.t, 't', o.r); if (!E.C && o.f && o.f.un) one('1 ' + txt(o.t), 'f:un'); Object.entries(o.f || {}).forEach(([f, v]) => one(v, 'f:' + f)); (o.ok || []).forEach(v => { one(v, 'ok'); Object.entries(o.f || {}).forEach(([f, w]) => { if (txt(w).includes(txt(o.t))) one([txt(w).replace(txt(o.t), txt(v)), rdg(w) && rdg(v) ? rdg(w).replace(o.r, rdg(v)) : undefined], 'f:' + f); }); }); Object.entries(o.fuse || {}).forEach(([pre, v]) => one(v, 'fuse:' + pre)); }
      });
    });
    return L;
  }
  // 这一类的词在哪几处：[{ id, i, j, how }]，长的盖住短的
  function found(E, T, L, cls) {
    T.f = T.f || {}; if (T.f[cls]) return T.f[cls];
    let out = [];
    (UNION[cls] || [cls.toLowerCase()]).forEach(c => {
      const M = L.cls[c]; if (!M) return;
      for (let i = 0; i < T.n; i++) for (let j = i + 1; j <= Math.min(T.n, i + M.max); j++) {
        const ks = [spanKey(E, T, i, j)]; if (!M.first.has(ks[0][0]) && !T.alts) break;
        if (T.alts && j === i + 1 && T.alts.has(i)) T.alts.get(i).slice(1).forEach(a => ks.push(E.mod._.fold(a)));
        ks.forEach(k => (M.map.get(k) || []).forEach(x => out.push({ id: x.id, i, j, how: x.how, o: x.o })));
      }
    });
    out = out.filter(a => !out.some(b => b !== a && b.i <= a.i && b.j >= a.j && b.j - b.i > a.j - a.i));
    return (T.f[cls] = out);
  }

  /* ---------- 说法：切成「字」和「空格」 ---------- */
  const SLOT = /\{([A-Z]+)(\d?)(?::([A-Za-z]+))?\}/g;
  function pattern(E, a, who) {
    const t0 = typeof a === 'string' ? a : a.t, t = who ? t0.split('{WHO}').join(who) : t0.split('{WHO}').join('{NAME2}'), seg = typeof a === 'object' && Array.isArray(a.seg) && Array.isArray(a.r) && a.seg.length === a.r.length ? a : null;
    const key = t + (seg ? '\u0001' + seg.seg.join('|') + '\u0001' + seg.r.join('|') : ''); let P = E.pats.get(key); if (P) return P;
    P = { t, parts: [], keys: [], m: 0, slots: 0, seg: seg && who && /\{WHO\}/.test(t0) ? null : seg }; let last = 0, m; SLOT.lastIndex = 0;
    const lit = x => { const T = toks(E, x), k = [].concat(...T.k); P.parts.push({ lit: x, k, m: k.length }); P.keys.push(...k); P.m += k.length; };
    while ((m = SLOT.exec(t))) { lit(t.slice(last, m.index)); P.parts.push({ cls: m[1], key: m[1] + m[2], form: m[3] || '', all: m[0] }); P.slots++; last = m.index + m[0].length; }
    lit(t.slice(last)); P.mask = mask(P.keys); P.bare = P.slots === 1 && !P.m; P.who = people(E, P.keys, P.keys); P.neg = P.keys.filter(isNo).length; P.her = E.l === 'es' && P.keys.some(k => E.her.has(k));
    P.q = asks(E, P.keys, P.t); P.num = new Set(P.keys).size;
    return put(E.pats, key, P, 3000);
  }
  // 说的是谁：1 我、2 你、3 他（位）
  function people(E, keys, surf) {
    let b = 0;
    if (E.l === 'zh') { const s = surf.join(''); if (/我|咱/.test(s) || /\bwo\b/.test(surf.join(' '))) b |= 1; if (/[你您](?!们?好)/.test(s) || /\bnin?\b(?! hao| men hao)/.test(surf.join(' '))) b |= 2; if (/[他她它]/.test(s) || /\bta\b/.test(surf.join(' '))) b |= 4; return b; }
    if (E.l === 'ja') { const s = keys.join(''); if (/わたし|わたくし|ぼく/.test(s)) b |= 1; if (/あなた|きみ/.test(s)) b |= 2; return b; }
    keys.forEach((k, x) => E.whose.forEach((S, i) => { if (S.has(k) && !(k === 'you' && keys[x - 1] === 'thank')) b |= 1 << i; })); return b;
  }
  const isNo = k => k === 'not' || k === 'no' || k === 'never' || k === 'nunka';
  const otherOne = (E, a, b) => (a ? !!b && !(a & b) && !(E.l === 'es' && (a | b) === 6) : E.l !== 'es' && b > 1);
  // 问句：1 句尾有 か / 吗 / 呢，2 有「什么、哪儿」这种词
  function asks(E, keys) {
    const s = keys.join(E.l === 'ja' ? '' : ' '); let b = 0;
    if (E.l === 'ja') { if (/(す|た|ん|い)か$/.test(s)) b |= 1; if (/どこ|どち|なに|なん(で|ご|じ|さ)|だれ|いくら|いつ|どう|どん/.test(s)) b |= 2; }
    else if (E.l === 'zh') { if (/ (ma|ne)$/.test(' ' + s)) b |= 1; if (/shen me|\bshei\b|\bshui\b|\bna er\b|\bna guo\b|zen me|duo shao|\bna li\b|\bji (ge|sui|dian|kuai)\b/.test(s)) b |= 2; }
    else { keys.forEach(k => { if (E.askw.has(k)) b |= 2; }); if (E.l === 'es' && keys[0] === 'ke') b |= 2; }
    return b;
  }

  /* ---------- 一条说法 对 一段听到的 ---------- */
  function scored(E, t, entry, h) {
    const key = t + '\u0001' + h + (entry ? '\u0001' : ''); let r = E.sc.get(key); if (r) return r;
    r = E.mod.score(t, h, { lex: E.lex, entry: entry || undefined }); return put(E.sc, key, { score: r.score, marks: r.marks || [] }, 6000);
  }
  // 多说了几个单位还算：[不扣成「差一点」的, 最多]
  const roomOf = (E, m) => (E.l === 'ja' ? (m < 4 ? [0, 0] : m < 7 ? [1, 2] : [3, 4]) : m < 2 ? [0, 0] : m < (E.C ? 4 : 3) ? [0, 1] : m < 6 ? [1, 2] : [2, 4]);
  // P 填好空格以后的目标、听到的那一段也换好替身以后的字
  function rate(E, P, T, i, j, fills, pen) {
    pen = pen || 0;
    const tgt = [], said = [], kana = [], rest = [], surf = []; let at = i, fi = 0, seg = P.seg ? P.seg.seg.slice() : null, r = P.seg ? P.seg.r.slice() : null, extra = -P.m, asIs = false;
    const word = (f, p) => {
      const ph = PH[p.cls] && PH[p.cls][E.l], o = f.o, get = v => [txt(v), rdg(v)];
      if (!o || (!p.form && ph)) return { t: ph[0], r: ph[1], s: ph[0] };
      let form = p.form; if (/^[A-Z]+$/.test(form)) { const v = fills.find(x => x && x.cls === form); form = v && v.o ? v.o.cnt || '' : ''; }
      const v = form && o.f && o.f[form] ? get(o.f[form]) : [o.t, o.r], many = E.l === 'ja' && p.cls === 'N' && f.how === 'f:tsu' && form !== p.form, other = !many && f.how !== 'ok' && f.how !== 'fuse' && f.how !== (form ? 'f:' + form : 't') && !/^\d+$/.test(T.o[f.i]), er = E.l === 'zh' && p.cls === 'N' && !/^\d+$/.test(T.o[f.i]) && glue(E, T.s.slice(f.i, f.j)) !== v[0], asSaid = other && !er; if (asSaid) asIs = true;
      if (er) pen += 14;                                                              // 二杯茶：听得懂，差一点
      return { t: v[0], r: v[1] || v[0], s: asSaid ? glue(E, T.s.slice(f.i, f.j)) : v[0] };
    };
    P.parts.forEach(p => {
      if (!p.cls) { tgt.push(p.lit); return; }
      const f = fills[fi++]; for (let k = at; k < f.i; k++) { said.push(T.s[k]); kana.push(T.rd[k]); rest.push(...T.k[k]); surf.push(E.l === 'zh' ? T.s[k] : ''); }
      const w = word(f, p); tgt.push(w.t); said.push(w.s); kana.push(w.s); at = f.j;
      if (seg) { seg = seg.map(x => x.split(p.all).join(w.t)); r = r.map(x => x.split(p.all).join(w.r).split('{' + p.cls + '}').join(w.r)); }
    });
    for (let k = at; k < j; k++) { said.push(T.s[k]); kana.push(T.rd[k]); rest.push(...T.k[k]); surf.push(E.l === 'zh' ? T.s[k] : ''); }
    // 先看不用打分就知道的：多说了一截、说的不是同一个人、把说的变成问的、多了一个「不」
    extra += rest.length; const [ok, max] = roomOf(E, P.slots ? P.m + 1 : P.m), q = asks(E, rest);
    if (extra > max || otherOne(E, P.who, people(E, rest, E.l === 'zh' ? surf : rest)) || (E.l === 'es' && !P.her && (rest.some(k => E.her.has(k)) || T.o.slice(i, j).some((w, x) => /^él$/i.test(w) && !fills.some(f => f.i <= i + x && f.j > i + x)))) || (E.l === 'es' && P.slots && !P.who && rest.length === P.m && people(E, rest, rest) === 1) || (E.C && q & 1 && !P.q) || (q & 2 && !(P.q & 2)) || (!E.C && rest.filter(isNo).length > P.neg)) return { score: 0, marks: [], extra: 0 };
    let cap = extra > ok ? 84 : 100; if (E.l === 'ja' && P.q === 1 && !(q & 1)) cap = Math.min(cap, 84);
    const t = tgt.join(''), en = seg && seg.join('') === t ? { t, seg, r } : null, h = glue(E, said); let res;
    if (!asIs && rest.length === P.m && rest.every((k, x) => k === P.keys[x])) res = { score: 100, marks: null, again: () => scored(E, t, en, h).marks };   // 一个音不差，不用打分（标色的那份等真要用再算）
    else { res = scored(E, t, en, h); if (E.l === 'ja' && res.score < CLEAR) { const k = glue(E, kana), r2 = k === h ? res : scored(E, t, en, k); if (r2.score > res.score) res = r2; } }
    return { score: Math.max(0, Math.min(res.score - Math.max(0, extra) * 2 - pen, cap)), marks: res.marks || res.again, extra: Math.max(0, extra) };
  }

  /* ---------- 名字、没列的国家：哪几个字可以是 ---------- */
  // 难听的字在哪几个位置（没有 = null），一句只查一次
  function rude(E, T, i, j) {
    if (T.bad === undefined) {
      const R = RUDE[E.l], B = new Set(); T.bad = null;
      if (/\*{2,}/.test(T.raw)) for (let k = 0; k < T.n; k++) B.add(k);                // 有的手机自己就打成 f***
      else if (!E.C) for (let k = 0; k < T.n; k++) { const w = fold(T.s[k]); if (R.has(finger(w)) || R.has(finger(T.s[k].toLowerCase()))) B.add(k); }
      else { const at = []; T.o.forEach((w, k) => Array.from(w).forEach(c => at.push([c, k]))); for (let x = 0; x < at.length; x++) { let s = ''; for (let n = 0; n < 6 && x + n < at.length; n++) { s += at[x + n][0]; if (R.has(finger(s))) for (let y = x; y <= x + n; y++) B.add(at[y][1]); } } }
      if (B.size) T.bad = B;
    }
    if (T.bad) for (let k = i; k < j; k++) if (T.bad.has(k)) return true; return false;
  }
  function free(E, S, T, i, j, cls, solo) {
    const key = cls + i + '.' + j + '.' + S.id + (solo ? 's' : ''); T.free = T.free || new Map(); if (T.free.has(key)) return T.free.get(key);
    const v = free0(E, S, T, i, j, cls, solo); T.free.set(key, v); return v;
  }
  // solo：整句只有这一个词（没有句型），管得更严
  function free0(E, S, T, i, j, cls, solo) {
    const s = glue(E, T.s.slice(i, j)), o = glue(E, T.o.slice(i, j)), u = T.pm[j] - T.pm[i], k = [].concat(...T.k.slice(i, j)), name = cls === 'NAME';
    if (name && S.name && plain(o) === S.name) return true;                          // 他自己写的名字，怎么都算
    if (rude(E, T, i, j) || /\d/.test(o)) return false;
    for (let x = i; x < j - 1; x++) if (T.brk[x]) return false;                       // 中间停顿过，不是一个词
    if (cls === 'WORD') return u <= (E.C ? 8 : 2);
    // 单子里的词先算单子。中文、日语的名字里可以带着国名的音（马里奥），正好是国名才不算
    const hit = c => found(E, T, S.L, c).some(f => f.i < j && f.j > i && (!name || !E.C || solo || (f.i === i && f.j === j)));
    if (['COUNTRY', 'LANG'].concat(name ? [] : [cls]).some(hit)) return false;
    if (solo && S.L.all.has(E.l === 'ja' ? E.mod._.fold(T.rd.slice(i, j).join('')) : k.join(' '))) return false;   // 苹果、红色
    if (name && !solo && things(E, S, T, i, j) && (E.C || o === o.toLowerCase())) return false;                   // 「りんごです」：是东西，不是名字
    if (!E.C) return !k.some((w, x) => !(name && x && MIDNAME.test(w)) && (S.known.has(w) || E.stop.has(w) || (name && folk(E, S, w))));
    if (E.l === 'ja') {
      const rd = T.rd.slice(i, j).join(''), only = re => T.o.slice(i, j).every(x => re.test(x));
      if (u < 2 || u > 10 || /^[んっーぁぃぅぇぉゃゅょ]/.test(T.rd[i]) || /人$/.test(o)) return false;
      if (!name) return !NOTPLACE.ja.test(rd) && only(/^[^ぁ-ゖ]+$/) && (T.kata.slice(i, j).every(Boolean) || !STOP.ja.test(rd));
      for (let x = i + 1; x < j; x++) if (/^[はがをにでも]$/.test(T.o[x]) && !/^[ぁ-ゖ]+$/.test(T.o[x - 1])) return false;   // 兄が二人…
      if (/\p{Script=Han}(?!の)[ぁ-ゖ]/u.test(o.replace(/(さん|くん|ちゃん|さま)$/, ''))) return false;                 // 寒い、学ぶ：汉字后面带假名的不是名字
      if (S.phrases.has(rd) || (solo && only(/^[ぁ-ゖ]+$/))) return false;
      return T.kata.slice(i, j).every(Boolean) || (!STOP.ja.test(rd) && !/[をは]/.test(rd) && !within(S.phrases, rd));
    }
    if (j - i > 6) return false; if (!name) return j - i >= 2 && !NOTPLACE.zh.test(s);
    return !STOP.zh.test(s) && !S.phrases.has(k.join(' ')) && !S.known.has(s);
  }
  const things = (E, S, T, i, j) => UNION.THING.some(c => found(E, T, S.L, c).some(f => f.i === i && f.j === j));
  const MIDNAME = /^(an|de|del|la|las|los|da|do|dos|di|van|von|el|al|le)$/;         // 名字当中的小词：Van An、de la Cruz
  // Brazilian / brasileño：从国名变出来的，不是名字
  const folk = (E, S, w) => (E.l === 'en' ? /(an|ian|ese|ish)$/ : /(an[oa]|eñ[oa]|en[oa]|es|esa|ense)$/).test(w) && [...S.L.geo].some(c => c.length > 3 && w !== c && w.slice(0, Math.min(5, c.length)) === c.slice(0, 5));
  const within = (P, s) => { for (const p of P) if (p.length >= 4 && s.includes(p)) return true; return false; };
  const plain = s => Array.from(fold(String(s).normalize('NFKC')).replace(/[^\p{L}\p{N}]/gu, '')).map(toHira).join('');

  // 在这儿切开会不会把一个数切成两半（三|十）
  const CNUM = /^[\d一二两兩三四五六七八九十百千万萬零〇]+$/, cutNum = (T, x) => x > 0 && x < T.n && !T.brk[x - 1] && CNUM.test(T.o[x - 1]) && CNUM.test(T.o[x]);
  // 一条说法在这句话里能对上哪几段：[{ i, j, score, marks, slots, name: [a,b], P }]。lo = 最低几分才留
  function spans(E, S, P, T, lo, strict, all) {                                          // all：只要一头到尾的那一段
    const out = [], best = new Map(), n = T.n, keep = (i, j, r, fills) => {
      if (r.score < lo || (E.C && (cutNum(T, i) || cutNum(T, j)))) return; const k = i * 1000 + j, o = best.get(k); if (o && o.score >= r.score) return;
      const slots = {}; let name = null, fi = 0; P.parts.forEach(p => { if (!p.cls) return; const f = fills[fi++]; if (p.cls === 'NAME') { slots.NAME = true; name = [f.i, f.j]; } else slots[p.key] = f.id || '?'; });
      const x = { i, j, score: r.score, marks: r.marks, extra: r.extra, slots, name, P }; best.set(k, x); if (o) out[out.indexOf(o)] = x; else out.push(x);
    };
    const need = strict ? (E.C ? .85 : .75) : E.l === 'ja' ? .6 : .5;
    // 一段的头尾两个字要对得上这条说法的头尾；整句的头尾、停顿的地方例外。先看这个，少打很多次分
    const p9 = P.parts[P.parts.length - 1], headOk = i => i === 0 || T.brk[i - 1] || !P.parts[0].m || !T.k[i].length || eqK(P.parts[0].k[0], T.k[i][0]);
    const tailOk = j => { const e = T.k[j - 1]; return j === n || T.brk[j - 1] || !!p9.cls || !p9.m || !e.length || eqK(p9.k[p9.m - 1], e[e.length - 1]); };
    if (!P.slots) {
      const max = roomOf(E, P.m)[1], least = strict ? P.m - (P.m < 4 ? 0 : E.l === 'ja' ? 2 : 1) : Math.max(1, Math.ceil(P.m * .55));
      if (!P.m) return out;
      for (let i = 0; i < (all ? 1 : n); i++) {
        if (!headOk(i)) continue; let a = 0, b = 0;
        for (let j = i + 1; j <= n; j++) {
          const u = T.pm[j] - T.pm[i]; if (u > P.m + max) break; const M = T.mk[j - 1]; a |= M[0]; b |= M[1]; if (u < least || !tailOk(j) || (all && j < n)) continue;
          if (P.num - pop(P.mask[0] & ~a) - pop(P.mask[1] & ~b) < P.num * need - .01 && !(P.m < 3 && !E.C)) continue;
          const ks = [].concat(...T.k.slice(i, j)), c = lcs(P.keys, ks); if (c < need * Math.max(P.m, u - max) && !(c === 0 && P.m < 3 && ks.length === P.m && !E.C && alike(P.keys, ks))) continue;
          keep(i, j, rate(E, P, T, i, j, []), []);
        }
      }
      return out;
    }
    const parts = P.parts; let left = 400;
    const litEnds = (p, at, open) => {                                                   // 这几个字从 at 开始，到哪儿算完；open = 前面那格是随便填的
      if (!p.m) return [at, ...(at < n && !strict && !open ? [at + 1] : [])]; const es = [];
      if (open && at < n && T.k[at].length && !p.k.slice(0, E.C ? 1 : 2).some(k => eqK(k, T.k[at][0]))) return es; const slack = strict ? (E.l === 'ja' && p.m > 4 ? 1 : 0) : E.l === 'ja' ? 2 : 1;
      for (let e = at; e <= n; e++) { const u = T.pm[e] - T.pm[at]; if (u > p.m + slack) break; if (u < p.m - Math.max(slack, strict ? 0 : Math.floor(p.m * .4))) continue; const c = u ? lcs(p.k, [].concat(...T.k.slice(at, e))) : 0; if (c >= p.m * (p.m < 3 ? (strict ? .9 : P.m > p.m ? 0 : .5) : need)) if (!(p.m === 2 && c < 2 && !E.C && (E.l === 'en' ? /^(is|are|the|a|to|of)$/ : /^(de|el|la|es|un|una)$/).test([].concat(...T.k.slice(at, e)).find(k => p.k.some(q => eqK(q, k))) || ''))) es.push([e, c]); }
      return es.sort((x, y) => y[1] - x[1]).map(x => x[0]);
    };
    const go = (x, at, i0, fills, pen, open) => {
      if (left <= 0) return;
      if (x === parts.length) { if (at > i0 && tailOk(at) && (!all || at === n)) { left--; keep(i0, at, rate(E, P, T, i0, at, fills, pen), fills); } return; }
      const p = parts[x];
      if (!p.cls) { litEnds(p, at, open).forEach(e => go(x + 1, e, i0, fills, pen)); return; }
      if (!OPENCLS[p.cls]) found(E, T, S.L, p.cls).forEach(f => { if (f.i !== at || fills.some(g => g.id === f.id && g.cls === p.cls)) return; go(x + 1, f.j, i0, fills.concat({ i: f.i, j: f.j, id: f.id, how: f.how, o: f.o, cls: p.cls }), pen); });
      if (OPENCLS[p.cls] || (LOOSE[p.cls] && !strict && S.open && P.m)) {
        const weak = LOOSE[p.cls] && (E.l === 'ja' ? !/から|じん|しゅっしん|はな|べんきょう/.test(P.keys.join('')) : P.m < 2);
        const b4 = x ? parts[x - 1] : null, lastK = at > i0 ? T.k[at - 1][T.k[at - 1].length - 1] : '';
        if (b4 && !b4.cls && b4.m && !b4.k.slice(E.C ? -1 : -2).some(k => eqK(k, lastK))) return;
        for (let e = at + 1; e <= Math.min(n, at + MAXOPEN[E.l]); e++) if (free(E, S, T, at, e, p.cls, P.bare)) go(x + 1, e, i0, fills.concat({ i: at, j: e, cls: p.cls }), pen + (e - at) * .01 + (LOOSE[p.cls] ? (weak ? 20 : 3) : 0), true);
      }
    };
    for (let i = 0; i < (all ? 1 : n); i++) {
      const p0 = parts[0], f = parts[1]; if (!headOk(i)) continue;
      if (!p0.m && !OPENCLS[f.cls] && !found(E, T, S.L, f.cls).some(x => x.i === i || x.i === i + 1) && !(LOOSE[f.cls] && !strict && P.m)) continue;
      go(0, i, i, [], P.bare && OPENCLS[f.cls] ? 25 : 0);
    }
    return out;
  }
  // 一两个词的短句，拼写差一点（hola / ola）也给打分模块看一眼
  const alike = (a, b) => a.some((x, i) => b[i] && (x[0] === b[i][0] || x.slice(-2) === b[i].slice(-2)));

  /* ==================== 一组说法 + 对手（按内容存着） ==================== */
  const ways = it => [it.t].concat(it.ok || [], ...Object.values(it.alt && !Array.isArray(it.alt) ? it.alt : {}).map(v => [v.t].concat(v.ok || [])));
  const key0 = t => String(t).normalize('NFKC').replace(/[¿¡!?.,;:"“”、。！？…\s]/g, '').toLowerCase();
  function group(E, accepts, o) {
    const own = o.own, riv = o.rivals || [], tau = o.taught || [], who = txt(o.who) || '', me = (o.me && o.me.name) || '';
    const key = [idOf(own), idOf(riv), idOf(tau), idOf(o.glue), riv.length, tau.length, who, me, o.open === false ? 0 : 1, accepts.map(a => (typeof a === 'string' ? a : a.t)).join('\u0001')].join('\u0002');
    let S = E.sets.get(key); if (S) return S;
    S = { id: ++LEXN, L: listOf(E, own), open: o.open !== false, name: plain(me), known: new Set(), phrases: new Set(), acc: [], riv: [], fill: new Set(), res: new Map() };
    const pub = baseSet(E, riv, tau, o.glue, own, who); S.known = pub.known; S.phrases = pub.phrases;
    const mine = new Set(); accepts.forEach((a, i) => { const t = typeof a === 'string' ? a : a.t, k = key0(t.replace(/:[a-z]+\}/g, '}')); mine.add(k); S.acc.push({ P: pattern(E, a, who), i, id: (typeof a === 'object' && a.id) || pub.id.get(k) || '', acc: true }); });
    const ids = new Set(S.acc.map(a => a.id).filter(Boolean));
    const nm = S.acc.find(a => a.P.slots === 1 && a.P.m && a.P.parts.some(p => p.cls === 'NAME'));
    if (nm && !S.acc.some(a => a.P.bare)) S.acc.push({ P: pattern(E, '{NAME}', who), i: nm.i, id: nm.id, acc: true });
    // 只说了数字那一截（「ten dollars」「两杯茶」，少了「It's / 我要」）：听得懂，差一点
    const part = (a, t, less) => { const k = key0(t); if (k && !/^\{[^}]*\}$/.test(k) && !S.acc.some(x => key0(x.P.t) === k)) S.acc.push({ P: pattern(E, t, who), i: a.i, id: a.id, acc: true, less }); };
    S.acc.slice().forEach(a => { const t = a.P.t.replace(POLITE, ''); if (t !== a.P.t && /[\p{L}\p{N}]/u.test(t)) part(a, t, 13); });   // 少了「谢谢 / please」
    S.acc.slice().forEach(a => { const p = a.P.parts; if (!p[0].m || !p[1] || p[1].cls !== 'N' || (p.length === 3 && !p[2].m)) return; part(a, a.P.t.slice(a.P.t.indexOf(p[1].all)), 16); });
    S.text = E.l === 'ja' ? S.acc.map(a => a.P.keys.join('')).join('|') : '';
    S.riv = pub.list.filter(r => !mine.has(r.k) && !(E.l === 'ja' && mine.has(r.k.replace(/^\{who\}さんは/, ''))) && !ids.has(r.id));
    S.fill = new Set(pub.fill); S.self = new Set([].concat(accepts, riv, tau).filter(x => x && x.c === 'tell.name').map(x => x.id).filter(Boolean));
    return put(E.sets, key, S, 80);
  }
  const BASE = new Map();
  function baseSet(E, riv, tau, gl, own, who) {
    const key = [E.l, idOf(E), idOf(riv), idOf(tau), idOf(gl), idOf(own), riv.length, tau.length, who].join('|'); let B = BASE.get(key); if (B) return B;
    B = { known: new Set(), phrases: new Set(), list: [], id: new Map(), fill: [] };
    const seen = new Set(), items = list => list.forEach(it0 => {
      const it = typeof it0 === 'string' ? { t: it0, id: '' } : it0; if (!it || !it.t || (it.id && seen.has(it.id))) return; if (it.id) seen.add(it.id);
      ways(it).forEach((t, n) => {
        const k = key0(t.replace(/:[a-z]+\}/g, '}')); if (!B.id.has(k)) B.id.set(k, it.id || '');
        const P = pattern(E, n === 0 && it.seg ? { t, seg: it.seg, r: it.r } : t, who);
        B.list.push({ P, id: it.id || '', k, riv: list === riv });
        if (E.l === 'ja') { if (!P.slots) { const s = P.keys.join(''); if (s.length > 2) B.phrases.add(s); } } else if (E.l === 'zh') { if (!P.slots) B.phrases.add(P.keys.join(' ')); } else P.keys.forEach(w => B.known.add(w));
      });
    });
    items(riv); items(tau);
    const L = listOf(E, own); if (!E.C) L.words.forEach(w => B.known.add(w));
    Object.values(gl || {}).forEach(g => [g.t].concat(g.as || []).forEach(v => { const T = toks(E, txt(v)), ks = [].concat(...T.k); if (E.l === 'ja') { const s = ks.join(''); if (s.length > 2) B.phrases.add(s); } else if (E.l === 'zh') { if (T.n > 1) B.phrases.add(ks.join(' ')); B.known.add(T.s.join('')); } else ks.forEach(w => B.known.add(w)); }));
    if (!E.C && own && own.name) Object.values(own.name).forEach(v => [].concat(...toks(E, txt(v.t)).k).forEach(w => { if (!Object.values(gl || {}).some(g => key0(txt(g.t)) === w)) B.known.delete(w); }));
    FILL[E.l].concat(who ? (E.l === 'ja' ? [who, who + 'さん', who + 'さんは'] : [who]) : []).forEach(t => { const T = toks(E, t); B.fill.push([].concat(...T.k).join(' ')); });
    if (BASE.size > 24) BASE.delete(BASE.keys().next().value); BASE.set(key, B); return B;
  }

  /* ==================== 一句听到的话 ==================== */
  const heardOf = (E, S, h) => {
    const key = S.L.cut.length + '\u0001' + idOf(S.L) + '\u0001' + h; let T = E.hs.get(key); if (T) return T;
    T = toks(E, h, S.L.cut);
    for (let i = T.n - 1; i >= 0; i--) {                                                  // del Reino Unido → de + el Reino Unido
      if (E.C) break; const M = S.L.cls.country; if (!M) break;
      for (let j = Math.min(T.n, i + M.max); j > i; j--) { const x = (M.map.get(spanKey(E, T, i, j)) || []).find(q => /^fuse:/.test(q.how)); if (x) { const pre = x.how.slice(5), w = T.s.slice(i, j); const P = latin(E, pre + ' ' + txt(x.o.t)); const B = blank(h); for (let q = 0; q < i; q++) cp(B, T, q); for (let q = 0; q < P.n; q++) cp(B, P, q); for (let q = j; q < T.n; q++) cp(B, T, q); B.say = w; T = B; i = 0; break; } }
    }
    T.mk = T.k.map(mask); return put(E.hs, key, T, 120);
  };
  function reread(E, S, T) {
    if (!T.alts || !S.text) return T; let B = T;
    T.alts.forEach((alt, q) => { if (S.text.includes(T.k[q].join(''))) return; const a = alt.slice(1).find(x => x.length > 1 && S.text.includes(E.mod._.morae(E.mod._.fold(x)).join(''))); if (!a) return; if (B === T) { B = blank(T.raw); for (let x = 0; x < T.n; x++) cp(B, T, x); B.mk = T.mk.slice(); } B.s[q] = B.rd[q] = a; B.k[q] = E.mod._.morae(E.mod._.fold(a)); B.mk[q] = mask(B.k[q]); });
    if (B !== T) for (let x = 0; x < B.n; x++) B.pm[x + 1] = B.pm[x] + B.k[x].length;
    return B;
  }
  const cp = (B, T, q) => { add(B, T.s[q], T.o[q], T.k[q], T.rd[q], T.kata[q]); B.brk[B.n - 1] = T.brk[q]; };
  // 先照原话比；不行就把「很、有点、really」这类词拿掉再比一遍
  function one(E, S, h) {
    const r = first(E, S, reread(E, S, heardOf(E, S, h))); if (r.band === 'clear') return r;
    const x = E.C ? h.replace(SOFT[E.l], '') : h.split(/\s+/).filter(w => !E.soft.has(fold(w).replace(/[^\p{L}]/gu, ''))).join(' ');
    if (x === h || !x.trim()) return r; const q = first(E, S, reread(E, S, heardOf(E, S, x))); if (E.l === 'zh' && q.bare) return r;   // 「日本很好」不是「日本」
    if (q.band !== 'clear' && q.how !== 'more') return r; const s = Math.round((q.score - 2) * 10) / 10; return Object.assign({}, q, { score: s, band: s >= CLEAR ? 'clear' : 'near' });
  }
  // 「不是 / no」后面没停顿就接着说：是「不是……」，不是「不，……」
  const nay = (E, T, i, j) => { if (j >= T.n || T.brk[j - 1]) return false; const k = [].concat(...T.k.slice(i, j)).join(' '), nx = T.k[j][0]; return E.l === 'es' ? k === 'no' && nx !== 'yo' : E.l === 'zh' ? /^(bu|bu shi|mei|mei you)$/.test(k) && !/^(wo|ni)$/.test(nx) : E.l === 'en' ? /^(not|never)$/.test(k) : false; };
  function first(E, S, T) {
    const n = T.n; if (!n) return { band: 'no', score: 0, T };
    const acc = [], peel = []; let tried = 0;
    S.acc.forEach(a => spans(E, S, a.P, T, 30, false).forEach(x => { if (a.less) x.score = Math.max(0, x.score - a.less); acc.push(Object.assign(x, { a })); }));
    acc.forEach(x => { if (x.j - x.i >= n * .6) tried = Math.max(tried, x.score); });
    const live = acc.filter(x => x.score >= NEAR), solo = x => x.P.bare && OPENCLS[x.P.parts[1].cls];   // solo：只说一个名字
    const whole = live.some(x => x.i === 0 && x.j === n && x.score > 99.5);
    if (!whole) {
      S.riv.forEach(a => spans(E, S, a.P, T, 90, true).forEach(x => peel.push(Object.assign(x, { a }))));
      // 不是满分的，同一段拿别的教过的说法再比一遍
      live.forEach(x => { if (x.score <= 99.5 && !solo(x)) x.beat = beatOf(E, S, T, x, peel); });
    }
    const beat = live.filter(x => x.beat).sort((x, y) => y.beat.score - x.beat.score)[0], good = live.filter(x => !x.beat && !solo(x));
    const fills = []; for (let i = 0; i < n; i++) for (let j = i + 1; j <= Math.min(n, i + (E.C ? 8 : 3)); j++) if (S.fill.has([].concat(...T.k.slice(i, j)).join(' ')) && (E.l !== 'ja' || T.pm[j] - T.pm[i] > 1 || (i && /^[ねよ]$/.test(T.s[i]) ? j === n || T.brk[j - 1] : j === n || T.brk[j - 1] || !/^[ぁ-ゖ]/.test(T.o[j])))) fills.push([i, j]);
    const edges = Array.from({ length: n }, () => []);
    const cost = x => 1 + (100 - x.score) * .05 + x.extra * 1.05;
    good.forEach(x => edges[x.i].push({ to: x.j, cost: cost(x), x, acc: 1 }));
    const isFill = new Set(fills.map(f => f.join())), seen = new Set();
    peel.forEach(x => { seen.add(x.i + ',' + x.j); if (!nay(E, T, x.i, x.j)) edges[x.i].push({ to: x.j, cost: isFill.has(x.i + ',' + x.j) ? .35 : cost(x), x, acc: 0 }); });
    good.forEach(x => seen.add(x.i + ',' + x.j));
    fills.forEach(([i, j]) => { if (!seen.has(i + ',' + j) && !nay(E, T, i, j)) edges[i].push({ to: j, cost: .3, acc: 0 }); });
    for (let i = 0; i < n; i++) for (let k = 1; k <= 8 && i + 2 * k <= n; k++) if (T.pm[i + k] > T.pm[i] && (E.C ? T.pm[i + k] - T.pm[i] > 1 : true) && same(T, i, i + k, k)) edges[i].push({ to: i + k, cost: .4, acc: 0 });   // 说到一半从头再说
    // 从后往前：w[有没有收的][位置] = 最省的一条路
    const w = [new Array(n + 1).fill(null), new Array(n + 1).fill(null)]; w[0][n] = { c: 0, seg: 0, e: null };
    for (let i = n - 1; i >= 0; i--) edges[i].forEach(e => [0, 1].forEach(f => { const nx = w[f][e.to]; if (!nx) return; const g = f || e.acc ? 1 : 0, c = nx.c + e.cost; if (!w[g][i] || c < w[g][i].c) w[g][i] = { c, seg: nx.seg + (e.x ? 1 : 0), e, nx }; }));
    const path = p => { const out = []; while (p && p.e) { if (p.e.x) out.push(p.e.x); p = p.nx; } return out; };
    const A = w[1][0], B = w[0][0]; let ra = A && path(A);
    if (!ra) {                                                                            // 没有整句，只有一个名字（前后可以带学过的话）
      const reach = [0]; for (let i = 0; i < n; i++) if (reach[i] !== undefined) edges[i].forEach(e => { if (!e.acc && reach[e.to] === undefined) reach[e.to] = i; });
      const x = live.filter(y => solo(y) && reach[y.i] !== undefined && w[0][y.j] && y.extra === 0 && (y.i === 0 || y.j === n) && !path(w[0][y.j]).some(p => p.P.q)).sort((a, b) => (b.j - b.i) - (a.j - a.i))[0];
      if (x && !(B && B.seg) && !beatOf(E, S, T, x, peel)) { ra = path(w[0][x.j]); for (let i = x.i; i > 0;) { const p = reach[i], e = edges[p].find(q => q.to === i && !q.acc); if (e && e.x) ra.unshift(e.x); i = p; } ra.push(x); }
    } const rb = B && B.seg ? path(B) : null;
    const top = list => list.filter(x => x.a.acc).sort((x, y) => x.P.bare - y.P.bare || y.score - x.score)[0], low = list => Math.min(...list.map(x => x.score));
    let rival = beat ? beat.beat.id : null;
    if (ra && A && rb && ((B.seg < A.seg && low(rb) >= low(ra) - .5) || (B.seg <= A.seg && low(rb) > low(ra) + 1))) { rival = rb[0].a.id; ra = null; }
    let how = 'whole';
    if (!ra) { const x = tail(E, S, T, good, w[0], peel); if (x && !(rb && rb.length)) { ra = [x]; how = 'more'; } }
    // 给画面看的时候要遮掉的名字：句型在前头的（我叫…），或者前面都是听得懂的话；叠在一起的只遮一处
    const at0 = new Array(n + 1).fill(false); at0[0] = true; for (let i = 0; i < n; i++) { if (i && T.brk[i - 1]) at0[i] = true; if (at0[i]) edges[i].forEach(e => { at0[e.to] = true; }); }
    const name = []; [].concat(acc, peel).filter(x => x.name && x.score >= NEAR && (x.P.parts[0].m || at0[x.i])).sort((a, b) => b.score - a.score || (b.j - b.i) - (a.j - a.i)).forEach(x => { if (!name.some(y => y[0] < x.name[1] && y[1] > x.name[0])) name.push(x.name); });
    if (ra) {
      const m = top(ra), slots = {}; const take = x => Object.keys(x.slots).forEach(k => { const v = x.slots[k], c = k.replace(/\d$/, ''); if (slots[k] === undefined) slots[k] = v; else if (slots[k] !== v && c !== 'NAME' && x.a.acc) { let q = 2; while (slots[c + q] !== undefined && slots[c + q] !== v && q < 5) q++; slots[c + q] = v; } });
      ra.filter(x => x.a.acc).forEach(take); ra.filter(x => !x.a.acc).forEach(take);                      // 说了两门语言：LANG、LANG2
      const s = Math.round((how === 'more' ? Math.min(80, m.score) : m.score - (n - (m.j - m.i)) * .1) * 10) / 10;
      const ids = [...new Set(ra.map(x => x.a.id).filter(Boolean))];
      return { band: s >= CLEAR ? 'clear' : s >= NEAR ? 'near' : 'no', score: s, i: m.a.i, id: m.a.id, slots, ids, also: ids.filter(x => x !== m.a.id), rival: null, marks: typeof m.marks === 'function' ? m.marks() : m.marks, how, T, bare: m.P.bare, name: ra.filter(x => x.name).map(x => x.name) };
    }
    const ids = rb ? [...new Set(rb.map(x => x.a.id).filter(Boolean))] : [];
    const long = (E.l === 'ja' ? T.pm[n] >= 6 : T.pm[n] >= (E.C ? 4 : 3));
    return { band: long && (rival || ids.length || tried < 45) ? 'other' : 'no', score: Math.min(59, Math.round(tried)), rival: rival || ids[0] || null, ids, T, name };
  }
  const same = (T, a, b, k) => { for (let q = 0; q < k; q++) if (T.k[a + q].join() !== T.k[b + q].join()) return false; return true; };
  const sub = (T, i, j) => { const B = blank(''); for (let q = i; q < j; q++) cp(B, T, q); B.mk = T.mk.slice(i, j); B.brk.fill(false); return B; };
  // 拿别的教过的说法去对同一段：有没有比它更像的
  function beatOf(E, S, T, x, peel) {
    const W = sub(T, x.i, x.j); let top = null;
    S.riv.forEach(a => { const r = peel.find(p => p.a === a && p.i === x.i && p.j === x.j) || spansWhole(E, S, a.P, W); if (r && r.score > x.score + 1 && (!top || r.score > top.score)) top = { score: r.score, id: a.id }; });
    return top;
  }
  const spansWhole = (E, S, P, W) => { if (!P.slots && (Math.abs(P.m - W.pm[W.n]) > (E.l === 'ja' ? 3 : 2))) return null; return spans(E, S, P, W, NEAR, false, true).filter(x => !Object.values(x.slots).includes('?'))[0] || null; };
  // 说对了，后面还说了一大段没教过的：有停顿、有「和 / 但是」隔开，算「差一点」
  function tail(E, S, T, good, w0) {
    const min = E.l === 'ja' ? 6 : E.l === 'es' ? 2 : 3, pre = new Array(T.n + 1).fill(false); pre[0] = true;
    // 前面只许是空的、教过的、或者有停顿隔开的
    for (let i = 0; i < T.n; i++) if (T.brk[i]) pre[i + 1] = true;
    const end = j => j === T.n || T.brk[j - 1] || (E.l === 'ja' ? /(です|ます|ました|ません)$/.test(T.rd.slice(0, j).join('')) : E.l === 'zh' ? JOIN.zh.test(T.s.slice(j, j + 3).join('')) : JOIN[E.l].has(fold(T.s[j])));
    return good.filter(x => x.score >= 90 && T.pm[x.j] - T.pm[x.i] >= min && pre[x.i] && end(x.j) && !x.P.bare).sort((a, b) => b.score - a.score)[0] || null;
  }

  /* ---------- 给画面看的那一行：名字换掉、难听的不出 ---------- */
  const INTRO = { en: /\b(my name is|my name's|i am called|call me)\s+(.+)$/i, es: /(me llamo|mi nombre es|me dicen)\s+(.+)$/i, ja: /^()(.{1,12}?)(?=(といいます|と言います|と申します|ともうします))/, zh: /(我叫|名字叫|名字是)([^，。,.\s]{1,6})/ };
  function shown(E, r, h, me) {
    if (!r.T || rude(E, r.T, 0, r.T.n)) return '';
    const mask = me || '___';
    if (r.name && r.name.length && !r.T.say) { const o = r.T.o.slice(); r.name.forEach(([a, b]) => { for (let k = a; k < b; k++) o[k] = k === a ? mask : null; }); return glue(E, o.filter(x => x !== null)); }
    return String(h).replace(INTRO[E.l], (m, a, b) => { const W = toks(E, b), k = [].concat(...W.k); return !W.n || (r.S && (k.some(w => r.S.known.has(w)) || r.S.phrases.has(k.join(E.l === 'ja' ? '' : ' ')))) || (E.C ? STOP[E.l].test(E.l === 'ja' ? W.rd.join('') : W.s.join('')) : k.some(w => E.stop.has(w))) ? m : a + (E.C ? '' : ' ') + mask; });
  }

  function judge(alts, accepts, o) {
    const list = (Array.isArray(alts) ? alts : [alts]).map(x => String(x == null ? '' : x).trim()).filter(Boolean).slice(0, 6), me = (o.me && o.me.name) || '';
    // 名字那一格：「我叫…」换成他自己写的，「这是…」这种别人的名字写 ___
    const none = { band: 'no', score: 0, i: -1, id: '', slots: {}, ids: [], also: [], rival: null, heard: '', marks: [], how: '', rude: false };
    if (!list.length || !accepts || !accepts.length) return none;
    const E = engine(o), S = group(E, accepts, o), rank = { no: 0, other: 1, near: 2, clear: 3 }; let best = null;
    // 「12345」：成串数数的时候识别爱连着写
    if (!E.C && accepts.some(a => a.one)) list.slice().forEach(h => { if (/^\d{3,}$/.test(h)) list.push(h.split('').join(' ')); });
    for (const h0 of list) {
      const h = h0.slice(0, 300); let r = S.res.get(h); if (!r) { r = put(S.res, h, one(E, S, h), 60); r.S = S; }
      if (o.cap) { const c = o.cap(h0); if (c < r.score) r = Object.assign({}, r, { score: c, band: r.band === 'clear' && c < CLEAR ? (c >= NEAR ? 'near' : 'no') : r.band }); }
      if (!best || rank[r.band] > rank[best.r.band] || (rank[r.band] === rank[best.r.band] && r.score > best.r.score)) best = { r, h: h0 };
      if (r.band === 'clear') break;
    }
    const r = best.r, mine = !S.self.size || (r.ids || []).some(x => S.self.has(x)), pass = r.band === 'clear' || r.band === 'near', bad = !!r.T && rude(E, r.T, 0, r.T.n);
    return Object.assign({}, none, { band: bad && !pass ? 'no' : r.band, score: r.score, i: pass ? r.i : -1, id: pass ? r.id : '', slots: pass ? Object.assign({}, r.slots) : {}, ids: pass ? r.ids.slice() : (r.ids || []).slice(), also: pass ? r.also.slice() : [], rival: r.rival || null, marks: pass ? r.marks : [], how: r.how || '', heard: shown(E, r, best.h, mine ? me : ''), rude: bad });
  }

  /* ==================== 从课里拿 ==================== */
  const arr = x => (Array.isArray(x) ? x : x ? Object.keys(x).map(k => (x[k] && x[k].id ? x[k] : Object.assign({ id: k }, x[k]))) : []);
  const dataOf = c => (c && c.data ? c.data : c || {});
  function itemsOf(course, upTo) {                                       // 教到 upTo 为止的回声（'0.2'、'0.2a'；一列编号也行；不给 = 全部）
    const D = dataOf(course), all = arr(D.items); if (upTo == null || upTo === '') return all;
    if (Array.isArray(upTo) || upTo instanceof Set) { const s = new Set(upTo); return all.filter(i => s.has(i.id)); }
    if (course && typeof course.upTo === 'function') { const s = new Set(course.upTo(upTo)); return all.filter(i => s.has(i.id)); }
    const m = /^(?:(\d+)\.)?(\d+)(a?)$/.exec(String(upTo)), num = x => { const q = String(x.lesson).split('.'); return q.length > 1 ? +q[0] * 10 + +q[1] : +q[0]; }, top = (+(m && m[1]) || 0) * 10 + +(m ? m[2] : 99);
    return all.filter(i => num(i) < top || (num(i) === top && !(m && m[3] && i.n > 3)));
  }
  const sameAs = (D, c) => { const m = D.same || {}; let k = 0; while (m[c] && k++ < 5) c = m[c]; return c; };
  function accepts(node, o) {
    o = o || {}; const D = dataOf(o.course), take = new Set([].concat(node.take || [], node.want && !node.take ? [node.want] : []).flatMap(c => [c, sameAs(D, c)])), out = [], seen = new Set();
    const put1 = (t, it, main) => { const k = String(t).replace(/:[mf]\}/g, '}'); if (!t || seen.has(k)) return; seen.add(k); const x = { t, id: it ? it.id : '', c: it ? it.c : '' }; if (main && main.seg && main.r && main.t === t) { x.seg = main.seg; x.r = main.r; } out.push(x); };
    // 成串的（1 到 10、星期）：单说里面一个也算；o.draw = 这一题抽到的那一个（或几个），只收它
    const draw = o.draw ? [].concat(o.draw) : null, member = (it, v) => { const w = ((D.own || {})[String(v).split('.')[0]] || {})[v]; if (!w) return; [[w.t, w.r]].concat(w.ok || []).forEach(x => { const t = txt(x), k = out.length; put1(t, it); if (out.length > k) { out[k].one = v; if (rdg(x)) { out[k].seg = [t]; out[k].r = [rdg(x)]; } } }); };
    itemsOf(o.course, o.upTo).forEach(it => { if (!take.has(it.c)) return; if (it.set && draw) { draw.filter(v => it.set.includes(v)).forEach(v => member(it, v)); return; } put1(it.t, it, it); (it.set || []).forEach(v => member(it, v)); (it.ok || []).forEach(t => put1(t, it)); Object.values(it.alt && !Array.isArray(it.alt) ? it.alt : {}).forEach(v => { put1(v.t, it, v); (v.ok || []).forEach(t => put1(t, it)); }); });
    (node.plus || []).forEach(t => put1(txt(t), null)); return out;
  }
  // 读音表：日语、中文的识别结果换成读音要靠它
  const LEX = new WeakMap();
  function lexOf(course) {
    const D = dataOf(course), l = D.lang; if (!cjk(l)) return null; if (LEX.has(D)) return LEX.get(D); modOf(l);
    const L = root.EchoLang || (NODE ? require('../lang.js') : null), es = [], put1 = x => { if (!x || !x.t) return; if (/\{/.test(x.t)) { (x.seg || []).forEach((s, i) => { if (!/\{/.test(s) && x.r && x.r[i]) es.push({ t: s, r: x.r[i] }); }); } else if (x.seg && x.r) es.push({ t: x.t, seg: x.seg, r: x.r }); else if (typeof x.r === 'string') es.push({ t: x.t, r: x.r }); (x.w || []).forEach(v => es.push({ t: v[0], r: v[1] })); Object.values(x.alt && !Array.isArray(x.alt) ? x.alt : {}).forEach(put1); };
    arr(D.items).forEach(put1); arr(D.lines).forEach(put1); arr(D.glue).forEach(g => { put1(g); (g.as || []).forEach(v => Array.isArray(v) && es.push({ t: v[0], r: v[1] })); });
    Object.values(D.own || {}).forEach(c => Object.values(c || {}).forEach(v => { put1(v); [].concat(v.ok || [], Object.values(v.f || {})).forEach(f => Array.isArray(f) && es.push({ t: f[0], r: f[1] })); }));
    arr(D.talks).forEach(t => Object.values(t.nodes || {}).forEach(n => [].concat(n.say || [], n.react || []).forEach(put1)));
    const lex = L.lexicon(l, es); LEX.set(D, lex); return lex;
  }
  const OPT = new WeakMap();
  // o.accepts 给了：它们的 clash 也放进对手
  function options(course, o) {
    o = o || {}; const D = dataOf(course), z = String(o.unit != null ? o.unit : o.upTo != null && !Array.isArray(o.upTo) ? String(o.upTo).split('.')[0] : ''), at = Array.isArray(o.upTo) ? o.upTo.join() : String(o.upTo == null ? '' : o.upTo);
    let C = OPT.get(D); if (!C) OPT.set(D, C = new Map()); const clash = [...new Set((o.accepts || []).map(a => a.id).filter(Boolean))].flatMap(id => ((arr1(D.items, id) || {}).clash) || []), key = z + '|' + at + '|' + clash.join();
    let x = C.get(key);
    if (!x) { const taught = itemsOf(course, o.upTo), here = taught.filter(i => !z || String(i.lesson).split('.').length < 2 || String(i.lesson).split('.')[0] === z), ids = new Set(here.map(i => i.id)); clash.forEach(id => { const i = arr1(D.items, id); if (i && !ids.has(id)) here.push(Object.assign({ id }, i)); }); x = put(C, key, { rivals: here, taught }, 60); }
    return { lang: D.lang, lex: o.lex || lexOf(course), own: D.own || {}, glue: D.glue || {}, me: o.me || null, who: o.who || '', rivals: x.rivals, taught: x.taught, cap: o.cap };
  }
  const arr1 = (t, id) => (Array.isArray(t) ? t.find(x => x.id === id) : t && t[id]);

  /* ==================== 说话当中：可以停了没有 ==================== */
  function live(list, o) {
    const STILL = o.still || 600, gap = list.some(a => /\{/.test(typeof a === 'string' ? a : a.t)) || o.talk; let text = '', at = 0, r = null, key = '';
    const L = {
      hear(t, now) { t = String(t || '').trim(); const k = plain(t); if (k === key && text) { text = t; return L; } key = k; text = t; at = now; r = null; return L; },
      // 句型齐了（听清了），而且：没有空格的题马上停；有空格的、对话里的，字停住 0.6 秒再停
      done(now) { if (!text) return false; if (gap && now - at < STILL) return false; if (!r) r = judge([text], list, o); return r.band === 'clear'; },
      get last() { return r; }, get text() { return text; } };
    return L;
  }

  /* ==================== 「再说一遍」「慢一点」 ==================== */
  const ASKC = { 'fix.again': 'again', 'ask.repeat': 'again', 'fix.slow': 'slow', 'ask.slow': 'slow', 'fix.notget': 'slow' };
  const AL = new WeakMap();
  function ask(alts, o) {
    const src = o.taught || o.rivals || [], k0 = typeof src === 'object' ? src : []; let L = AL.get(k0);
    if (!L || L.l !== o.lang) { L = { l: o.lang, list: [] }; ['again', 'slow'].forEach(k => ASKS[k][o.lang].forEach(t => L.list.push({ t, id: k }))); k0.forEach(it => { if (it && ASKC[it.c]) ways(it).forEach(t => { if (!/\{/.test(t)) L.list.push({ t, id: ASKC[it.c] }); }); }); AL.set(k0, L); }
    const E = engine(o), S = group(E, L.list, { lang: o.lang, lex: o.lex, mod: o.mod, own: null, rivals: NONE, who: o.who });
    for (const h of [].concat(alts).filter(Boolean).slice(0, 3)) { const r = one(E, S, String(h).slice(0, 200)); if (r.band === 'clear' || (r.band === 'near' && r.how === 'whole')) return r.ids.includes('slow') ? 'slow' : r.id; }
    return '';
  }
  const NONE = [];

  /* ==================== 打字（不能出声的人） ==================== */
  const tone = s => fold(String(s)).replace(/ü|v/g, 'u').replace(/[^a-z0-9]/g, '');
  const long = s => s.replace(/ou|oo/g, 'o').replace(/uu/g, 'u').replace(/([aeiou])\1/g, '$1').replace(/si/g, 'shi').replace(/shihi/g, 'shi').replace(/tu/g, 'tsu').replace(/ti/g, 'chi').replace(/hu/g, 'fu').replace(/wa$/, 'ha').replace(/wo/g, 'o');
  const NOTNAME = /^(shenme[a-z]*|shei|shui|na(li|r|guo)|zenme[a-z]*|nan|nandesuka|dare|doko|desuka)$/;
  function typed(text, list, o) {
    const s = String(text || '').trim(), E = engine(o);
    if (!E.C || /[^\x00-ɏḀ-ỿ\s]/.test(s)) return Object.assign(judge([s], list, o), { typed: true });
    const none = Object.assign(judge([], list, o), { typed: true }), rom = t => (E.l === 'ja' ? long(E.mod.romaji(E.mod._.conv(t, { lex: E.lex }).map(u => u.a[0]).join(''))) : tone(E.mod.units(t, { lex: E.lex }).join('')));
    const me = E.l === 'ja' ? long(tone(s)) : tone(s); if (!me) return none;
    const who = txt(o.who) || '', esc = x => x.replace(/[^a-z0-9]/g, '');
    const rx = P => { if (P.rx && P.rx.own === o.own) return P.rx; const names = []; let re = '^';   // 一条说法 → 拉丁字母的样子
      P.parts.forEach(p => { if (!p.cls) { re += esc(rom(p.lit)); return; } const vs = []; (UNION[p.cls] || [p.cls.toLowerCase()]).forEach(c => Object.entries((o.own || {})[c] || {}).forEach(([id, v]) => { if (!v.no && vs.length < 200) vs.push([id, esc(rom(txt((p.form && v.f && v.f[p.form]) || v.t)))]); })); names.push({ p, vs }); re += OPENCLS[p.cls] || (LOOSE[p.cls] && P.m > 1) ? '([a-z0-9]{2,20})' : '(' + (vs.map(v => v[1]).sort((x, y) => y.length - x.length).join('|') || '$^') + ')'; });
      return (P.rx = { own: o.own, re: new RegExp(re + '$'), names }); };
    const fit = (P, s1) => { if (P.bare && OPENCLS[P.parts[1].cls] && s1.length > 12) return null; const X = rx(P), m = X.re.exec(s1); if (!m || X.names.some(({ p }, k) => p.cls === 'NAME' && NOTNAME.test(m[k + 1]))) return null; const slots = {}; let open = 0; X.names.forEach(({ p, vs }, k) => { const v = vs.find(q => q[1] === m[k + 1]); if (!v) open++; slots[p.key] = p.cls === 'NAME' ? true : v ? v[0] : '?'; }); return { slots, open }; };
    const riv = [].concat(o.rivals || [], o.taught || []), best = (L, s1) => { let top = null; L.forEach((x, i) => { const f = fit(pattern(E, x, who), s1); if (f && (!top || f.open < top.f.open)) top = { f, i, id: (typeof x === 'object' && x.id) || '', P: pattern(E, x, who) }; }); return top; };
    const others = []; riv.forEach(it => ways(typeof it === 'string' ? { t: it } : it).forEach(x => others.push({ t: x, id: it.id || '' })));
    const part = s1 => { const A = best(list, s1), B = best(others, s1); return A && !(B && B.id !== A.id && B.f.open < A.f.open) ? Object.assign(A, { acc: true }) : B; };
    // 整句对不上，就按标点一小句一小句来：每一小句都是教过的，里面有一句是这一步的
    let R = [part(me)]; if (!R[0] || !R[0].acc) { const segs = s.split(/[.?!,;。？！，；]+/).map(x => (E.l === 'ja' ? long(tone(x)) : tone(x))).filter(Boolean); if (segs.length > 1) R = segs.map(part); }
    const A = R.find(x => x && x.acc), nm = list.findIndex(x => x && x.c === 'tell.name');
    if (nm >= 0 && R.length === 1 && !R[0] && /^[^\s]{2,12}$/.test(s) && !NOTNAME.test(me)) return Object.assign(none, { band: 'near', score: 75, i: nm, id: list[nm].id, ids: [list[nm].id], slots: { NAME: true }, how: 'typed' });
    if (!A || R.some(x => !x)) return none;
    const ids = [...new Set(R.map(x => x.id).filter(Boolean))], near = A.P.bare && OPENCLS[A.P.parts[1].cls], slots = {}; R.filter(x => x !== A).concat(A).forEach(x => Object.assign(slots, x.f.slots));
    return Object.assign(none, { band: near ? 'near' : 'clear', score: near ? 75 : 100, i: A.i, id: A.id, ids, also: ids.filter(x => x !== A.id), slots, heard: slots.NAME ? '' : s, how: 'typed' });
  }

  return { judge, accepts, options, live, ask, typed, use, english, itemsOf, lexOf, CLEAR, NEAR,
    _: { finger, engine, toks, pattern, spans, group, one, found, listOf, RUDE, mask, clear: () => { ENG.clear(); BASE.clear(); } } };
});
