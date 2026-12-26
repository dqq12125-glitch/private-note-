// 回声岛 · 听到的话对不对（window.TeachMatch / Node 模块）。规矩在 tools/teach/TEACH.md §5、§9。不碰 DOM、不联网，加载时什么都不做。
//
// 打分还是四门语言现在的模块（es / ja / zh 在 EchoLang，英语在 game.js），一个字不改；这里只在外面包一层：
//   整句都要用上；空格先换成替身词；别的教过的说法分更高就不算；四档：clear 听清了 / near 差一点 / other 别的 / no 没听清。
//
// judge(alts, accepts, o) → { band, score, i, id, slots, ids, also, rival, heard, marks, how, rude, hint, diff }
//   alts    识别给的几种写法，按先后试，第一个「听清了」就停
//   accepts [字 或者 { t, id, seg, r }]，accepts() 给的直接能用；i 是第几条
//   o = { lang, lex 读音表, own 单子（own.json，按类名）, glue, me 学的人自己的（{ name }）, who 岛民的名字,
//         rivals 这座岛教过的回声（整个条目，或者只有字）, taught 所有教过的回声（不给就用 rivals）, mod 打分模块, cap 字 → 最多几分 }
//   slots.COUNTRY 等是单子里的编号，单子里没有的记 '?'；slots.NAME 只有 true —— 听到的名字不交出去
//   ids  这一口气里说到的所有教过的回声；also 是里面除了这一条以外的
//   heard 给画面看的那一行：名字那一格换成他自己写的（没有就是 ___），难听的话是空的
//   hint 差在哪儿（没有是 null）：{ kind: tone 只差声调 / tense 过去和现在 / pointer 这个和那个 / word 换了词 / less 少了 / form 样子不对, want 要说的, said 说成了 }
//   diff 句子里差了的词，画面只标这几个：[{ t 这个词, at 在原文的第几个字, n 几个字, said 说成了什么，没说是 '' }]
// accepts(node, { course, upTo, draw }) → 这一步收的说法：[{ t, id, seg, r, c, one, uses }]   draw 成串的这一题抽到哪个（'n.3'）；one 这一条是串里的哪个
//   node 是对话的一步 { take, plus }，或者 { id }：一个回声、一整句。整句带 uses：里面每个回声的别的写法也都算对（见「一整句」那一段）
//   回声自己写的 t + ok + alt 之外，EXTRA 里有每门语言几种到处都用的说法（国籍也算「我从哪儿来」）；ONLY：只说了一个数、一个国家的，算差一点
// options(course, { upTo, who, me, accepts }) → 上面那个 o（单子、读音表、对手都从课里拿，按课存着）
// live(accepts, o) → { hear(字, 毫秒), done(毫秒), last }   说话当中用：句型齐了、空格里有词、字停住 0.6 秒就可以停
// ask(alts, o) → 'again' | 'slow' | ''   「Sorry?」「Slowly, please.」。别的教过的回声当对手；o.accepts 给了：说的是这一步要说的话的一截，不算没听清
// typed(字, accepts, o) → 和 judge 一样；日语、中文可以打罗马字 / 拼音
// scan(字, o) → { got: [{ ids, on, n }], know, n }   一段自由说的话里有哪几个教过的回声，只数不判（「一分钟说说你自己」）
// use('en', { score(目标, 听到的) })   网页里把 game.js 的英语打分交进来；Node 里自己从 game.js 取
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachMatch = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const NONE = [], NODE = typeof module !== 'undefined' && !!module.exports && typeof require === 'function';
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
    en: ['oh', 'well', 'so', 'ok', 'okay', 'and', 'but', 'please', 'yes', 'yeah', 'no', 'hey', 'hi', 'right', 'sure', 'thanks', 'sir', 'madam', 'hello', 'hi there', 'hello there', 'hey there', 'good morning', 'good afternoon', 'good evening', 'captain', 'professor', 'mister', 'miss', 'ms', 'mr', 'everyone'],
    es: ['oh', 'ay', 'pues', 'bueno', 'vale', 'ok', 'y', 'pero', 'por favor', 'sí', 'claro', 'oye', 'mire', 'señor', 'señora', 'señorita', 'gracias', 'hola', 'a ver', 'yo', 'e', 'buenos días', 'buenas tardes', 'buenas noches', 'buenas', 'lo siento', 'perdón', 'capitana', 'capitán', 'profesor', 'profesora', 'a todos'],
    ja: ['はい', 'いいえ', 'いえ', 'ええ', 'うん', 'あ', 'ああ', 'あの', 'じゃ', 'じゃあ', 'では', 'すみません', 'でも', 'ね', 'よ', 'そうですね', 'どうも', 'まあ', 'こんにちは', 'おはようございます', 'おはよう', 'こんばんは', 'みなさん'],
    zh: ['是的', '是', '不是', '对', '好', '好的', '那个', '那', '啊', '呀', '哦', '嗨', '啦', '吧', '哈', '但是', '不好意思', '谢谢', '先生', '女士', '你好', '您好', '大家好', '对不起', '早上好', '晚上好', '下午好', '请问', '和', '大家'] };
  const STOP = {                                                                  // 不会是名字的常用词（教过的词、小词另外算）
    en: set('i you he she we they it not no yes a an the at in on to my your what who where how know think very hungry tired fine good happy sad busy sorry ready here there lost sick okay going coming late early new nice great cool cold hot thirsty bored nervous excited scared afraid married single alone beautiful pretty big small expensive cheap easy difficult important true delicious please thanks thank nothing nobody this that these those'),
    es: set('yo tu el la un una no si que quien donde como se sabe muy hambre sed sueno cansado cansada perdido perdida bien mal aqui listo lista feliz estudiante en a del con esto este esta eso estos estas ese esa lo siento perdon tengo quiero estoy soy es gracias vale nada todo tarde nuevo nueva solo sola casado casada soltero soltera bueno buena bonito bonita malo mala grande pequeno pequena caro cara barato barata facil dificil importante verdad frio caliente rico rica'),
    ja: /^(だいじょうぶ|だめ|いい|よい|すき|きらい|そう|ここ|そこ|あそこ|これ|それ|あれ|がくせい|せんせい|げんき|はじめて|わたし|ぼく|おれ|あなた|ひま|びょうき|おなか|なに|なん|だれ|どこ|いつ|わか|しら|ほんとう|つかれ|にほんじん|がいこくじん|みんな|ひとり)|(です|ます|ました|ません|ですか|さい|ない|たい|から|って|を)$/,
    zh: /[我你您他她不没是吗呢哪谁什么怎几很太也都就请再说知饿累渴忙病想要喜欢]|^[一两三四五几这那][个本只杯条张件位把辆双]|(人|的|了|学生|老师|好|叫)$/ };
  const OPENCLS = { NAME: 1, WORD: 1, CITY: 1 };                                   // 什么字都收
  const LOOSE = { COUNTRY: 1, LANG: 1, JOB: 1, HOBBY: 1 };                         // 说自己的：单子里没有也算对，记成 '?'
  const POLITE = /[\s,，、]*(thanks|thank you|please|gracias|por favor|谢谢|謝謝)[.!。！]*$/i;
  const UNION = { THING: ['thing', 'drink', 'food'] };
  // 城市、岛名：去哪儿、住哪儿、票买到哪儿的空格都认。两三个词的城市（New York、Cape Town）里常常有教过的词，单列一张；岛名在单子的 country 里（isle.0–12）
  const NAMED = { CITY: ['CITY', 'ISLE'], COUNTRY: ['ISLE', 'CITY'], PLACE: ['ISLE'], TOWN: ['ISLE', 'CITY', 'TOWNS'] };
  const CITIES = {
    en: "new york city|new york|new delhi|new orleans|los angeles|las vegas|san francisco|san diego|san jose|san antonio|san juan|san salvador|san miguel|santa cruz|santa fe|santa barbara|santa monica|santo domingo|santiago de chile|sao paulo|rio de janeiro|rio|buenos aires|mexico city|guatemala city|panama city|kuwait city|vatican city|quebec city|kansas city|salt lake city|oklahoma city|jersey city|cape town|george town|hong kong|ho chi minh city|ho chi minh|hue city|da nang|kuala lumpur|quezon city|cebu city|davao city|chiang mai|phnom penh|tel aviv|abu dhabi|addis ababa|dar es salaam|port au prince|port louis|port moresby|port elizabeth|saint petersburg|st petersburg|st louis|saint louis|st paul|the hague|la paz|el paso|fort worth|baton rouge|long beach|palm springs|palm beach|virginia beach|long island|green bay|little rock|grand rapids|cedar rapids|colorado springs|belo horizonte|porto alegre|gold coast|sunshine coast|alice springs|byron bay|central coast|milton keynes",
    es: 'nueva york|new york|nueva delhi|nueva orleans|los angeles|las vegas|san francisco|san diego|san jose|san juan|san salvador|san antonio|san sebastian|san miguel de allende|san miguel|san luis potosi|san luis|san pablo|sao paulo|san petersburgo|santa cruz|santa fe|santa marta|santa barbara|santa ana|santa rosa|santiago de chile|santiago de compostela|santo domingo|rio de janeiro|rio|buenos aires|ciudad de mexico|ciudad de guatemala|ciudad de panama|ciudad juarez|ciudad del cabo|ciudad del este|ciudad real|ciudad ho chi minh|ciudad de ho chi minh|ho chi minh|la paz|la habana|la plata|la serena|la coruna|mar del plata|vina del mar|punta arenas|punta del este|punta cana|puerto montt|puerto vallarta|puerto plata|puerto principe|playa del carmen|el cairo|el paso|las palmas|palma de mallorca|cartagena de indias|bahia blanca|comodoro rivadavia|villa maria|hong kong|kuala lumpur|tel aviv|abu dabi|belo horizonte|porto alegre',
    ja: 'ニューヨーク|ブエノスアイレス|ケープタウン|ホーチミン市|ホーチミン|リオデジャネイロ|メキシコシティ|パナマシティ',
    zh: '布宜诺斯艾利斯|墨西哥城|危地马拉城|巴拿马城|魁北克城|胡志明市|好莱坞|不来梅|的黎波里|大阪|大连|大理|大同|大庆|大田|大邱|小樽|老街|达累斯萨拉姆' };
  // 常说的单个词的城市：{CITY} 本来就收，这里列出来是给「收地方」的格子用的（我们去纽约吧）
  const TOWNS = {
    en: 'london|paris|sydney|melbourne|brisbane|perth|tokyo|osaka|kyoto|beijing|shanghai|guangzhou|shenzhen|taipei|seoul|busan|bangkok|singapore|jakarta|bali|surabaya|manila|hanoi|delhi|mumbai|dubai|cairo|istanbul|rome|milan|madrid|barcelona|berlin|munich|vienna|amsterdam|dublin|moscow|chicago|boston|seattle|miami|houston|washington|toronto|vancouver|montreal|havana|lima|bogota|santiago|auckland',
    es: 'londres|paris|sidney|sydney|melbourne|tokio|osaka|kioto|pekin|shanghai|canton|taipei|seul|bangkok|singapur|yakarta|bali|manila|hanoi|delhi|dubai|el cairo|estambul|roma|milan|madrid|barcelona|sevilla|valencia|berlin|munich|viena|amsterdam|dublin|moscu|chicago|boston|seattle|miami|washington|toronto|montreal|caracas|lima|bogota|santiago|quito|cusco|medellin|cancun|guadalajara|monterrey',
    ja: 'シドニー|メルボルン|ロンドン|パリ|ローマ|ベルリン|マドリード|バルセロナ|モスクワ|ソウル|釜山|台北|香港|ホンコン|北京|上海|シャンハイ|広州|バンコク|シンガポール|ジャカルタ|マニラ|ハノイ|デリー|ドバイ|カイロ|ハワイ|ロサンゼルス|サンフランシスコ|シカゴ|ボストン|シアトル|バンクーバー|トロント|東京|大阪|京都|札幌|福岡|名古屋|横浜|神戸|広島|仙台|那覇|奈良',
    zh: '纽约|悉尼|墨尔本|伦敦|巴黎|罗马|柏林|马德里|巴塞罗那|莫斯科|东京|京都|首尔|釜山|台北|香港|澳门|北京|上海|广州|深圳|杭州|南京|成都|重庆|西安|武汉|昆明|曼谷|新加坡|吉隆坡|雅加达|马尼拉|河内|德里|迪拜|开罗|洛杉矶|旧金山|芝加哥|波士顿|西雅图|华盛顿|温哥华|多伦多|开普敦' };
  // 岛名的别的叫法：the Campus Island、la isla Campus、isla de los animales、ハローの島
  const isleWays = (l, t, r) => (l === 'en' ? ['the ' + t] : l === 'es' ? (a => [].concat(...['', 'de ', 'del ', 'de la ', 'de los ', 'de las '].map(d => ['', 'la '].map(b => b + a[1] + ' ' + d + a[2]))))(/^(\S+) (.*)$/.exec(t) || ['', t, '']) : l === 'ja' ? [[t, String(r).replace(/じま$/, 'しま')], [t.replace(/([^の])(島|町)$/, '$1の$2'), String(r).replace(/([^の])(じま|しま|まち)$/, (m, a, b) => a + 'の' + b.replace('じ', 'し'))]] : [t.replace(/(.)$/, '的$1')]);
  const NOTPLACE = { en: STOP.en, es: STOP.es, ja: /を|^(がくせい|せんせい|げんき|だいじょうぶ|だめ|すき|かいしゃいん|がいこく)/, zh: /^(外国|本地|年轻|机器|成年|好|坏|老|大|小|女|男|学生|老师|一个)|[我你他她不是的了吗呢什么哪谁几怎]/ };
  const SHORT = { 跑步: '跑' };                                                     // 「一起跑吧」就是一起跑步（游 = 有、跳 = 条，同音太多，不收）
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
  const SOFT = { en: set('very really quite just also too pretty bit little actually now'), es: set('muy bastante también ahora realmente'), ja: /とっても|とても|すごく|ちょっと|少し|すこし|本当に|ほんとうに|今|いま(?!せ|す|し)/g, zh: /[很真也太]|非常|特别|有点|一点儿?|现在/g };
  // 我 / 你 / 他：两边说的不是同一个人，意思就反了
  const WHOSE = {
    en: [set('i my me mine we our'), set('you your yours'), set('he she they his her their him')],
    es: [set('yo soy estoy tengo hablo quiero vivo trabajo llamo necesito puedo voy mi'), set('tu te eres estas tienes hablas quieres vives trabajas llamas puedes necesitas'), set('es esta tiene habla llama ella vive trabaja')] };
  // 说的是谁，西语看动词：1 我、2 你、4 他 / 您
  const VERB = { es: [set('soy estoy tengo hablo quiero vivo trabajo necesito puedo voy vengo llamo'), set('eres estas tienes hablas quieres vives trabajas puedes necesitas vienes llamas'), set('es esta tiene habla quiere vive trabaja viene llama')] };
  const MINE = { en: [set('my mine'), set('your yours')], es: [set('mi mis'), set('tu tus su sus')] };
  // 问句里疑问词后面紧跟的词换了，问的就是别的事（How are you / How old are you）；这几个小词漏了、多了不算
  const HELPER = { en: set('do does did is are am was the a an so about'), es: set('es te se me le lo la el tu usted son') };
  // 「What's ___?」问的是一个词，这些不是
  const NOTWORD = { en: set('your my his her our their this that it these those name names time you he she they i we up there here'), es: set('tu su mi esto eso este ese esta esa aquello aqui ahi nombre hora'), ja: /^(これ|それ|あれ|どれ|ここ|そこ|あそこ|お?なまえ|そちら|こちら|なん|なに|だれ)(は|って|わ)?$/, zh: /[这那你我他她您]|名字|什么/ };
  // 单子放不下（一个回声最多六种说法）、可是平常就这么说的：国家的另一种说法（I'm Chinese. / Soy chilena.）、带上东西或名字的说法
  const EXTRA = {
    en: { 'tell.from': ["I'm {COUNTRY:nat}.", '{COUNTRY:nat}.'], 'he.from': ["He's {COUNTRY:nat}.", "She's {COUNTRY:nat}."], 'ask.isfrom': ['Are you {COUNTRY:nat}?'],
      'my.friend': ['This is my friend {NAME}.', 'This is {NAME}, my friend.'], 'tell.speak': ['I speak a little {LANG}.', 'I can speak a little {LANG}.'], 'tell.this': ["It's my {THING}.", 'This is my {THING}.'],
      'want.colour': ['The {COLOUR} {THING}, please.', "I'd like the {COLOUR} {THING}, please.", 'Can I have the {COLOUR} {THING}, please?'], 'there.isnt': ["We don't have {THING:pl}.", "We don't have any {THING:pl}."], 'tell.price': ['It costs {N} dollars.'], 'ask.whichbus': ['What bus goes to {CITY}?', 'Which bus do I take to {CITY}?'], 'ticket.to': ['Can I have a ticket to {CITY}, please?', "I'd like a ticket to {CITY}, please.", 'Can I get a ticket to {CITY}, please?', 'One ticket to {CITY}, please.', 'One ticket to the {PLACE}, please.'], 'meet.at': ["Let's meet at {N} thirty."], 'ask.isok': ['Is {N} thirty OK for you?'], 'so.x': ['So we went on foot.', 'So I went on foot.'] },
    es: { 'tell.from': ['Soy {COUNTRY:nat}.', 'Yo soy {COUNTRY:nat}.', '{COUNTRY:nat}.'], 'he.from': ['Es {COUNTRY:nat}.', 'Él es {COUNTRY:nat}.', 'Ella es {COUNTRY:nat}.'], 'ask.isfrom': ['¿Eres {COUNTRY:nat}?', '¿Es usted {COUNTRY:nat}?'],
      'my.friend': ['Este es mi amigo.', 'Esta es mi amiga.', 'Es mi amigo {NAME}.', 'Es mi amiga {NAME}.', 'Este es mi amigo {NAME}.', 'Esta es mi amiga {NAME}.'], 'tell.speak': ['Hablo un poco de {LANG}.', 'Hablo un poquito de {LANG}.'], 'tell.this': ['Es mi {THING}.', 'Este es mi {THING}.', 'Esta es mi {THING}.'],
      'ticket.to': ['Un boleto a {COUNTRY}, por favor.', '{N} boletos a {COUNTRY}, por favor.', 'Quiero un boleto a {COUNTRY}, por favor.', 'Un pasaje a {COUNTRY}, por favor.'], 'ask.whichbus': ['¿Qué autobús va a {COUNTRY}?', '¿Qué bus va a {CITY}?', '¿Qué autobús tomo para ir a {CITY}?'], 'ask.total': ['¿Cuánto es el total?'], 'ate.x': ['Comí {N} {FOOD:pl}.', 'Me comí {FOOD:un}.', 'Me comí {N} {FOOD:pl}.'], 'come.with': ['Ve conmigo.'], 'ask.day': ['¿Qué día estamos hoy?', '¿Qué día estamos?', '¿A qué día estamos?', '¿A qué día estamos hoy?'], 'today.is': ['Hoy estamos a {DAY}.', 'Estamos a {DAY}.'], 'sure.yes': ['Es una buena idea.', 'Es buena idea.'], 'wish.birthday': ['¡Feliz cumpleaños a ti!'], 'feel.sick': ['Me siento enfermo.', 'Me siento enferma.'], 'was.at': ['Estaba en casa.', 'Estaba en mi casa.'], 'meet.at': ['Nos vemos a las {N} treinta.'], 'miss.you': ['Te vamos a extrañar.'],
      'want.colour': ['El {THING} {COLOUR}, por favor.', 'La {THING} {COLOUR:f}, por favor.'], 'there.isnt': ['No hay {THING:pl}.', 'No tengo {THING:pl}.', 'No tenemos.', 'No tenemos {THING:pl}.'], 'ask.price': ['¿Cuánto es?'], 'tell.price': ['Son {N}.'], 'feel.tired': ['Estoy un poquito cansado.', 'Estoy un poquito cansada.'] },
    ja: { 'ask.name': ['あなたのお名前は？'], 'tell.from': ['わたしは{COUNTRY}人です。', 'わたしは{COUNTRY}です。', 'ぼくは{COUNTRY}人です。'], 'there.isnt': ['{THING}はありません。', '{THING}はないです。'], 'want.x': ['{THING}を{N:tsu}ください。', '{THING}を{N:tsu}、おねがいします。'], 'tell.this': ['わたしの{THING}です。', 'これはわたしの{THING}です。'],
      'pay.card': ['クレジットカードで。'], 'ask.which': ['どの{THING}ですか？'], 'say.thanks': ['どうも。'], 'that.all': ['全部です。', 'これで全部。', 'これでいいです。'] },
    zh: { 'greet.hello': ['大家好。', '哈喽。'], 'say.thanks': ['非常感谢。', '感谢。'], 'say.welcome': ['不用谢。'], 'feel.tired': ['累。', '很累。'], 'he.from': ['我朋友是{COUNTRY}人。', '他是从{COUNTRY}来的。', '她是从{COUNTRY}来的。'], 'my.friend': ['这是我朋友{NAME}。', '这是{NAME}，我朋友。'], 'this.is': ['这是我朋友{NAME}。'], 'tell.speak': ['我会说一点{LANG}。', '我会说一点儿{LANG}。'], 'tell.this': ['这是我的{THING}。'],
      'want.colour': ['我要{COLOUR}的{THING}。', '{COLOUR}的{THING}。'], 'ask.have': ['有{COLOUR}的{THING}吗？'], 'ask.there': ['附近哪儿有{PLACE}？', '附近哪里有{PLACE}？'], 'loc.there': ['在那里。', '在那儿。'], 'must.x': ['我得{ACT}。'], 'there.isnt': ['我们没有。', '没有{THING}。', '我们没有{THING}。'], 'pay.card': ['扫码行吗？'], 'lets.x': ['一起{HOBBY}吧！', '我们{HOBBY}吧！', '一起去{HOBBY}吧！'], 'want.n': ['来{N:m}{THING:m}。', '要{N:m}{THING:m}。', '{N:m}{THING:m}。', '请给我{N:m}{THING:m}。'], 'price.high': ['很贵。', '太贵。', '贵。'], 'feel.good': ['还好。', '我还好。', '好。'], 'meet.at': ['{N:m}点半见。', '我们{N:m}点半见吧。'], 'at.time': ['我每天{N:m}点半{ACT}。', '我每天早上{N:m}点半{ACT}。', '我早上{N:m}点半{ACT}。', '我晚上{N:m}点半{ACT}。'] } };
  // 只说了要紧的那一个词（问你要几个、多少钱、哪个颜色），听得懂，差一点
  const ONLY = { 'want.n': '{N}', 'tell.price': '{N}', 'tell.speak': '{LANG}', 'tell.from': '{COUNTRY}', 'he.from': '{COUNTRY}' };
  // 单子里没有的国家，常见的几个说法（记成 '?'）
  const NATX = {
    en: set('greek swiss swedish danish norwegian finnish irish kenyan ghanaian ethiopian moroccan algerian tunisian cuban venezuelan ecuadorian bolivian uruguayan paraguayan guatemalan salvadoran honduran nicaraguan panamanian dominican israeli lebanese syrian iraqi jordanian afghan bangladeshi burmese cambodian mongolian hungarian czech slovak austrian belgian romanian bulgarian serbian croatian kazakh'),
    es: set('griego griega suizo suiza sueco sueca danes danesa noruego noruega irlandes irlandesa marroqui cubano cubana venezolano venezolana ecuatoriano ecuatoriana boliviano boliviana uruguayo uruguaya paraguayo paraguaya guatemalteco guatemalteca salvadoreno salvadorena hondureno hondurena nicaraguense panameno panamena dominicano dominicana costarricense puertorriqueno puertorriquena israeli libanes libanesa sirio siria austriaco austriaca belga rumano rumana hungaro hungara checo checa') };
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
  const RUDE = { en: new Set([29647230, 345001326, 547168201, 622986187, 747362984, 1409067887, 2083087527, 2350429947, 2374926977, 2393236256, 2488308741, 2624105634, 2885938328, 3034323724, 3093990427, 3362514178, 3513209036, 3707793421, 3849438188, 3907107651, 4022571063, 4027571594, 4064161250, 4174281393, 4183830597, 4195347784, 35318560, 113924760, 114200763, 114692382, 120938107, 259887262, 303976023, 336914794, 393166393, 393612970, 426029319, 453580769, 477198310, 520191850, 551573376, 565441057, 629832879, 652680381, 846393306, 905967144, 931162246, 935924835, 1006861250, 1037949861, 1049492142, 1087657408, 1110234139, 1356362998, 1376645665, 1385745142, 1418208120, 1460770119, 1555842200, 1666915128, 1674552575, 1690936904, 1698156692, 1731212851, 1744782184, 1825958011, 1905087418, 1931933751, 1943413478, 1943570852, 2051777857, 2090526271, 2108761896, 2113294878, 2123226675, 2150367198, 2170560880, 2185256537, 2225551748, 2233071915, 2235558830, 2256152738, 2269889212, 2279733433, 2281838293, 2283036957, 2285825857, 2298524107, 2302528950, 2308194033, 2326647249, 2341128772, 2348279125, 2380100407, 2421490421, 2444789715, 2447652168, 2450813147, 2460286864, 2491417249, 2505785029, 2531826288, 2538736061, 2562532229, 2597914442, 2661274108, 2686129127, 2719203655, 2758825305, 2761596009, 2773387833, 2780953248, 2798283979, 2824268595, 2836528793, 2842326142, 2873231291, 2907961273, 2916843581, 2919109247, 2985822365, 3017570559, 3070944574, 3114006918, 3130294067, 3148373210, 3152482286, 3166622297, 3189529980, 3302188873, 3478407156, 3510611045, 3520504705, 3525496299, 3525777895, 3610473989, 3634523446, 3646700319, 3656079069, 3666295138, 3685727517, 3691556361, 3717260469, 3735706770, 3745178858, 3758695880, 3789793402, 3866578250, 3898283099, 3907494234, 3927991961, 3931047319, 3947871341, 3981844376, 4100814073, 4137990222, 4156838336, 4249104160, 4250961641, 4265336001]), es: new Set([27732932, 66491048, 84192580, 168080675, 175115606, 225130853, 337278147, 399509340, 446609452, 470952818, 635690537, 675735663, 897712914, 1292938334, 1358409280, 1361694997, 1447761576, 1593295946, 1972562214, 2110210252, 2118060759, 2120491515, 2210875966, 2443240814, 2687178439, 2690777637, 2864580535, 2914774651, 3104668520, 3266444428, 3266968560, 3353040843, 3442109419, 3465465275, 3498063798, 3621617329, 3822456568, 4151294715, 4280549283, 5456011, 9621743, 34065968, 60447014, 63630177, 120938107, 222274570, 284832460, 298227400, 366417669, 386747934, 399972907, 462316484, 464134368, 491575519, 501366072, 505117438, 505827367, 547275166, 597654963, 621363009, 661050130, 682335033, 703148217, 707198566, 874974756, 902107173, 931268152, 1040143410, 1063377978, 1329687334, 1332535621, 1361787831, 1408797755, 1414305145, 1427923225, 1450588375, 1469610458, 1482357548, 1495397865, 1497196499, 1498714091, 1535979800, 1548014041, 1551840692, 1617145004, 1733479022, 1740153883, 1742651827, 1750256641, 1767175778, 1877688574, 1887146741, 1890080568, 1902398936, 1905087418, 1946714534, 1956457775, 1972788748, 1990054924, 2007044146, 2040983041, 2064598632, 2064997163, 2074598782, 2096728531, 2103730364, 2114490724, 2120507983, 2127641968, 2141837227, 2154276371, 2189042262, 2195586368, 2200627488, 2221140654, 2257703904, 2267359117, 2298524107, 2367809519, 2389163037, 2413093717, 2433160159, 2488289066, 2529612460, 2533825873, 2562532229, 2570738403, 2579395204, 2595668461, 2596172823, 2605556010, 2625348696, 2630278174, 2663283299, 2718813148, 2719470970, 2748256294, 2751556369, 2788370586, 2798283979, 2799950740, 2805625069, 2849087946, 2908484663, 2918041833, 2947207096, 3004352723, 3005483206, 3030953490, 3064508728, 3085818023, 3135065897, 3137197603, 3204342253, 3223005740, 3239239389, 3284584822, 3325643640, 3333248434, 3340643359, 3363125984, 3366803672, 3371783055, 3374998943, 3452361012, 3484150848, 3500674586, 3510611045, 3535432556, 3567109079, 3598467505, 3615959252, 3617226061, 3634817934, 3635787639, 3761538597, 3768482331, 3772838564, 3791818793, 3795093835, 3803197804, 3811761689, 3822116721, 3842925268, 3857144538, 3869347642, 3948286001, 4003124422, 4004303426, 4037858664, 4081777512, 4181817517, 4228367550, 4282355200, 4286962544]), ja: new Set([670911, 8870701, 138750172, 167394574, 193885710, 215414883, 217611294, 235617749, 242594477, 257185744, 290582391, 370016551, 395141754, 460513266, 471814647, 485096154, 520352796, 720277010, 722921647, 731608161, 783481065, 812493201, 826966976, 840403440, 894990896, 908510698, 977931315, 988762841, 1037871058, 1075229353, 1088102997, 1151285124, 1179404472, 1208432976, 1255788664, 1284943741, 1285392923, 1291215031, 1317446461, 1342948124, 1352848988, 1386404226, 1392613853, 1403298480, 1453514702, 1474788470, 1522230063, 1523144707, 1534483841, 1536904263, 1616925189, 1780961330, 1782137639, 1815409491, 1825709957, 1835402647, 1853594431, 1854806122, 1893745232, 1927782011, 1944677991, 1988185796, 2040331792, 2076857116, 2083876615, 2090518559, 2130095981, 2267720629, 2319841533, 2328911506, 2345817223, 2376694572, 2376746216, 2548983943, 2604637145, 2719489210, 2753681964, 2772481170, 2798626097, 2806468242, 2887670316, 2948902418, 2961399699, 3082467284, 3085962352, 3120805404, 3155594655, 3172497890, 3174952350, 3185006679, 3233102595, 3284367583, 3338302141, 3369258206, 3383010326, 3583839964, 3591729605, 3692482991, 3728814932, 3784888680, 3857732826, 3867005146, 3925902918, 4003434888, 4023887629, 4027619708, 4042597935, 4043875943, 4061871215, 4127635514, 4138651804, 4196803093, 4196912332, 4220273525]), zh: new Set([2791282883, 9969996, 12674770, 27552932, 72007592, 174765970, 174851272, 215414883, 221556708, 224743569, 263869879, 321436724, 335305525, 384195747, 470715486, 471814647, 476692623, 658818257, 698433429, 741972876, 783481065, 809067333, 818116716, 823689610, 858697756, 907351072, 908510698, 934060198, 942276347, 955965266, 961480855, 977624206, 1094800567, 1174855272, 1218185112, 1276934023, 1285392923, 1297017633, 1375151262, 1397580521, 1456706349, 1466150609, 1515588552, 1580394884, 1682059671, 1815409491, 1825709957, 1835402647, 1854806122, 1873546289, 1922723648, 1927782011, 1936423947, 1980516352, 1990043591, 2033792626, 2050130090, 2076857116, 2083876615, 2129562837, 2138979952, 2228881064, 2246373976, 2247558409, 2254640277, 2274246893, 2279612960, 2302811006, 2399770906, 2430818434, 2479377090, 2498904222, 2521371490, 2524695259, 2544712274, 2548983943, 2560277451, 2569516500, 2594590830, 2594863128, 2604207651, 2631853000, 2638363386, 2652871309, 2777628727, 2781056457, 2887571983, 2906962483, 2961607603, 2969313426, 2974026511, 3031277129, 3132940869, 3137611196, 3177818996, 3224030369, 3240698426, 3242499603, 3353138419, 3376720555, 3410275793, 3435815905, 3462439787, 3478005277, 3532523429, 3547991239, 3607442972, 3725854784, 3741028850, 3763494183, 3898394832, 3925902918, 4034535010, 4088409059, 4215665908, 4234354576, 4249466247]) };
  // 好好的词里正好夹着那几个字的，不算（约束、尻尾、大麻烦）
  const CLEAN = { ja: /カフェラ|フェラーリ|ファックス|バカンス|アホウドリ|やくそく|うんこう|うんちん|ばかり|うでぶ|たいへん|おしりょう|ピエロ|イエロー|ゲリラ|シネマ|(?:いち|に|さん|よん|ご|ろく|しち|はち|きゅう|じゅう|みっ|よっ|い)っ?ちかん/g, zh: /操[场作心控练纵持劳盘]|[体做早曹节情贞]操|逼[真近迫]|做爱[吃喝看听]|大麻烦|二奶奶|第二奶|面包皮|钱包皮|大便宜|小便宜/g };
  const finger = s => { let h = 0x811c9dc5; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h; };

  /* ==================== 一门语言（按语言 + 读音表存着） ==================== */
  const ENG = new Map(); let LEXN = 0; const LEXID = new WeakMap();
  const idOf = o => { if (!o || typeof o !== 'object') return 0; if (!LEXID.has(o)) LEXID.set(o, ++LEXN); return LEXID.get(o); };
  function engine(o) {
    const l = o.lang, key = l + '|' + idOf(o.lex) + '|' + idOf(o.mod);
    let E = ENG.get(key); if (E) return E;
    E = { l, C: cjk(l), mod: o.mod || modOf(l), lex: o.lex || null, sc: new Map(), hs: new Map(), pats: new Map(), lines: new Map(), lists: new WeakMap(), sets: new Map() };
    const key1 = l === 'es' ? w => E.mod._.pk(fold(w)) : w => w, keyed = s => new Set([...s].map(key1));
    E.verb = []; if (!E.C) { E.whose = WHOSE[l].map(keyed); E.askw = keyed(ASKW[l]); E.stop = keyed(STOP[l]); E.her = keyed(set('ella ellos ellas')); E.notword = keyed(NOTWORD[l]); E.helper = keyed(HELPER[l]); E.verb = (VERB[l] || []).map(keyed); E.mine = (MINE[l] || []).map(keyed); E.soft = new Set([...SOFT[l]].map(fold)); E.cop = (COP[l] || []).map(keyed); E.art = keyed(ART[l] || new Set()); E.pre = keyed(PRE[l] || new Set()); }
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
    'right write', 'new knew', 'ok okay', 'red read', 'blue blew', 'week weak', 'son sun', 'wait weight', 'your youre', 'colour color', 'grey gray', 'favourite favorite', 'mum mom', 'are r', 'you u ya', 'tail tale', 'minutes mins', 'because cause cuz'].forEach(g => { const a = g.split(' '); a.forEach(w => { ENSAME[w] = a[0]; }); });
  Object.setPrototypeOf(ENSAME, null);
  const ENBARE = { __proto__: null, everyday: 'every day', im: 'i am', ive: 'i have', dont: 'do not', doesnt: 'does not', cant: 'can not', cannot: 'can not', whats: 'what is', thats: 'that is', hes: 'he is', shes: 'she is', wheres: 'where is', whos: 'who is', isnt: 'is not', arent: 'are not', youre: 'you are', didnt: 'did not', lets: 'let us', its: 'it is', theres: 'there is', heres: 'here is', hows: 'how is', theyre: 'they are', weve: 'we have', youve: 'you have', wont: 'will not', wasnt: 'was not', havent: 'have not', hasnt: 'has not', wouldnt: 'would not', couldnt: 'could not', shouldnt: 'should not', youll: 'you will', thatll: 'that will', itll: 'it will' };
  // 少打一撇的：id like → I'd like；your welcome → you're welcome
  const APOS = x => x.replace(/\byour(?=\s+welcome\b)/gi, "you're").replace(/\bid(?=\s+(like|love|prefer)\b)/gi, "I'd").replace(/\bill(?=\s+(have|take|go)\b)/gi, "I'll").replace(/\bmy names\b/gi, "my name's");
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
    x = x.replace(/(^|[^\d:.])(\d{1,2}):([0-5]\d)(?![\d:])/g, (m, p, a, b) => p + a + (b === '00' ? '' : ' ' + +b));   // 手机把 six thirty 写成 6:30
    if (E.l === 'en') x = APOS(x);
    x = x.replace(/([$£€])\s?(\d+)(?![.,]?\d)/g, (m, c, n) => n + ' ' + MONEY[E.l][c]);
    x = x.replace(/(\p{L})-(?=\p{L})/gu, '$1 ').replace(/(\d)[.,](?=\d)/g, '$1\u0003');
    x.split(/\s+/).forEach(w0 => {
      const w = w0.replace(/^[^\p{L}\p{N}$£€]+|[^\p{L}\p{N}%°']+$/gu, '').replace(/'+$/, '').replace(/\u0003/g, '.');
      const pos = E.l === 'en' && (/^'s$/i.test(w0.replace(/[^\p{L}\p{N}']+$/gu, '')) ? '' : /^(\p{L}+)'s$/iu.exec(w));   // 名词带 's（mother's name）：词和 's 分开，空格才对得上 {KIN}'s
      if (pos === '' || (pos && !KEEPS.has(pos[1].toLowerCase()))) { if (pos) add(T, pos[1], pos[1], enUnits(pos[1]), pos[1]); add(T, "'s", "'s", ['is'], "'s"); }
      else if (w && !FILL0[E.l].has(fold(w))) { const k = E.l === 'en' ? enUnits(w) : E.mod.units(w).map(u => E.mod._.pk(u)); if (k.length) add(T, w, w, k, w); }
      if (/[.,!?;:…]["”)]*$/.test(w0) && T.n) T.brk[T.n - 1] = true;
    });
    return T;
  }
  const blank = raw => ({ n: 0, s: [], o: [], k: [], pm: [0], brk: [], kata: [], rd: [], raw: String(raw) });
  const add = (T, s, o, k, rd, kata) => { T.n++; T.s.push(s); T.o.push(o); T.k.push(k); T.pm.push(T.pm[T.pm.length - 1] + k.length); T.brk.push(false); T.kata.push(!!kata); T.rd.push(rd); };
  const toHira = c => (/[ァ-ヶ]/.test(c) ? (c === 'ヵ' || c === 'ヶ' ? 'か' : String.fromCharCode(c.charCodeAt(0) - 0x60)) : c);
  const ISPUN = /[\s\u200b-\u200d\ufe0f　、。，．,.!！?？「」『』（）()［］[\]【】〈〉《》<>{}|\\^`・·•‧∙⋅…‥〜～~:：;；"'“”‘’\-—―_／/｢｣･]|\p{Extended_Pictographic}/u;
  const STOPS = /[、。，．,.!！?？…;；]/, ISNUM = /[\d一二三四五六七八九十]/, NUMC = /[\d〇一二三四五六七八九十百千万何]/, HAN = /\p{Script=Han}/u;
  // 标点去掉、记住停顿；hs 打分用的写法，og 原来的字，一一对应。中文句尾的 在哪儿、在哪 就是 在哪里
  // 「十一時」「十二月二十四日」照字读会读成 じゅういち・とき：两位以上的汉字数后面跟着量词，写成数字再读。7:10 是 7時10分；水曜 是 水曜日
  const kan = m => { const a = /^(?:([二三四五六七八九])?(百))?(?:([二三四五六七八九])?(十))?([一二三四五六七八九])?$/.exec(m), D = '一二三四五六七八九', v = c => (c ? D.indexOf(c) + 1 : 1); return a ? (a[2] ? v(a[1]) * 100 : 0) + (a[4] ? v(a[3]) * 10 : 0) + (a[5] ? v(a[5]) : 0) : 0; };
  const jaNum = x => x.replace(/[一二三四五六七八九十]{3,}(?![時分月日人名番回枚泊歳才号千万円])/g, m => ('一二三四五六七八九十'.includes(m) ? m.split('').join('、') : /^(?:十[一二三四五六七八九]){2,}$/.test(m) ? m.match(/../g).join('、') : m)).replace(/(?<!\d)\d{4,11}(?![\d時分月日人名番回枚泊歳才号円])/g, m => { const d = m.match(/10(?!\d)|\d/g); return d.every((x, i) => !i || +x === +d[i - 1] + 1) ? d.join('、') : m; }).replace(/(^|[^\d])(\d{1,2})[:：](\d{2})(?!\d)/g, (m, p, a, b) => p + +a + '時' + (b === '00' ? '' : b === '30' ? '半' : +b + '分')).replace(/([月火水木金土日何])曜(?!日)/g, '$1曜日')
    .replace(/[一二三四五六七八九十百]{2,}(?=[時分月日人名番回枚泊歳才号])/g, m => kan(m) || m).replace(/[三四五六七八九](?=名)/g, m => kan(m)).replace(/月一日/g, '月1日').replace(/(時|あと|後)十分/g, (m, a) => a + '10分').replace(/十分(?=後|で着|ぐらい|くらい)/g, '10分');
  // 按课文用字和仓库简繁译文核对。只在中文课折合，避免改掉日语汉字。
  const SIMPLE = new Map('麼么興兴認认識识說说嗎吗裡里裏里對对樣样謝谢點点會会聽听這这見见筆笔個个錢钱塊块沒没給给幾几氣气紅红藍蓝黃黄綠绿掃扫碼码貴贵媽妈歲岁誰谁長长頭头髮发發发學学醫医請请問问間间邊边車车麵面後后遠远館馆園园幫帮當当圖图來来現现週周時时為为爲为遊游難难歡欢樂乐運运動动別别經经總总們们覺觉飯饭餓饿遲迟關关係系還还鐘钟鍾钟號号開开帶带禮礼機机顏颜鑰钥藥药門门護护張张兩两換换東东過过馬马隊队預预訂订壞坏無无線线網网單单務务員员雞鸡堅坚飽饱買买風风熱热傘伞話话餵喂記记衛卫奧奥紀纪羅罗維维瑪玛韓韩國国爾尔語语貝贝殼壳粵粤亞亚賓宾魯鲁書书湯汤壺壶兒儿隻只貓猫爺爷廚厨師师錶表術术畫画體体絲丝條条魚鱼鏡镜島岛鐵铁場场燈灯進进蔥葱蝦虾圍围電电薩萨凱凯灘滩飛飞職职臺台灣湾蘭兰倫伦蘇苏烏乌溫温團团規规則则憶忆鉛铅豬猪蘋苹盧卢鸚鹦鵡鹉聲声農农喬乔練练蓋盖鎮镇針针醜丑飼饲養养險险麥麦吳吴樸朴傑杰萬万蠟蜡侶侣築筑潔洁設设計计藝艺銷销數数歷历腦脑視视劇剧戲戏籃篮騎骑種种釣钓襯衬褲裤講讲題题丟丢錯错轉转準准'.match(/../g).map(x => [...x]));
  function strip(E, h) {
    let x = String(h).normalize('NFKC'); if (E.l === 'zh') x = x.replace(/在\s*那\s*儿?(?=[啊呀]?\s*(?:[？?。.！!，,；;]|$))/g, '在那里').replace(/(\d{1,2})[:：](\d{2})(?!\d)/g, (m, a, b) => a + '点' + (b === '00' ? '' : b === '30' ? '半' : b + '分')).replace(/点(30|三十)(?!\u0002)分?(?![\d一二三四五六七八九])/g, '点半').replace(/\u0002/g, '').replace(/(星期|礼拜|周)([一二三四五六])(?=十[一二]?点)/g, '$1$2，').replace(/([你您])[呐讷]$/, '$1呢').replace(/在\s*哪\s*儿?(?=[呢啊呀]?\s*(?:[？?。.！!，,；;]|$))/g, '在哪里');
    if (E.l === 'ja') x = jaNum(x).replace(/個いん/g, 'コイン').replace(/¥\s*([\d,]+)/g, '$1円').replace(/(\d),(?=\d{3})/g, '$1'); else x = x.replace(/¥\s*(\d+(?:\.\d)?)/g, '$1块').replace(/(\d+)[.点](\d)\d?\s*[块元](钱)?/g, '$1块$2').replace(/([块元])\s*([一二两三四五六七八九\d])\s*[毛角](钱)?/g, '块$2');
    const hs = [], og = [], br = new Set(), ct = new Set(); let gap = false;               // ct：两个数当中有停顿、空格，不许连成一个数
    for (const c of x) { if (ISPUN.test(c)) gap = true; else { if (gap && ISNUM.test(c) && ISNUM.test(hs[hs.length - 1] || '')) ct.add(hs.length); gap = false; }
      if (/\d/.test(hs[hs.length - 1] || '') && /[:：]/.test(c)) { hs.push(':'); og.push(':'); continue; } if (ISPUN.test(c)) { if (STOPS.test(c) && hs.length) br.add(hs.length); continue; } hs.push(E.l === 'ja' ? (c === '才' && NUMC.test(hs[hs.length - 1] || '') ? '歳' : toHira(c).toLowerCase()) : c.toLowerCase()); og.push(c); }
    const s = hs.join(''), dead = new Set(); let m; const re = FILL0[E.l]; re.lastIndex = 0;
    while ((m = re.exec(s))) for (let q = 0; q < m[0].length; q++) dead.add(m.index + q);
    if (!dead.size || dead.size === hs.length) return { hs, og, br, ct };
    const a = [], b = [], nb = new Set(), nc = new Set();
    hs.forEach((c, i) => { if (br.has(i)) nb.add(a.length); if (ct.has(i)) nc.add(a.length); if (!dead.has(i)) { a.push(c); b.push(og[i]); } });
    return { hs: a, og: b, br: nb, ct: nc };
  }
  function japanese(E, h, cut) {
    const T = blank(h), { hs, og, br, ct } = strip(E, h), s = hs.join(''), at = new Set([0, hs.length, ...ct]);
    // 三十四十五十（当中没停顿）是 30、40、50，不是 34、15、10：个位后面紧跟着「十」，就从这一个字起是下一个数。只管一开头就是「几十」的一串（八九十 是 8、9、10，十二十三 是 12、13）
    for (const u of ['千', '百']) for (let k = 1, on = false; k < hs.length; k++) { if (!NUMC.test(hs[k])) { on = false; continue; } if (hs[k - 1] === u) on = true; const d = /[二三四五六七八九]/.test(hs[k]), j = d ? k + 1 : k; if (on && ((hs[j] === u && (d || !/[二三四五六七八九]/.test(hs[k - 1]))) || (u === '千' && hs[k] === '一' && hs[k + 1] === '万'))) { at.add(k); br.add(k); } }
    const NRUN = /[一二三四五六七八九十]+/g; let nr; while ((nr = NRUN.exec(s))) if (/^[二三四五六七八九]十/.test(nr[0])) for (let k = nr.index + 2; k + 1 < nr.index + nr[0].length; k++) if (hs[k + 1] === '十' && /[二三四五六七八九]/.test(hs[k])) { at.add(k); br.add(k); }
    // 日本人 → 日本 | 人；一个汉字的（緑、本）两边都不是汉字才切，数和后面的片假名也切开（3コイン）
    const on = new Set(), each = (v, f) => { let k = s.indexOf(v); while (k >= 0) { f(k); k = s.indexOf(v, k + 1); } };
    (cut || []).forEach(v => { if (v.length > 1) each(v, k => { if ((NUMC.test(v[0]) && NUMC.test(hs[k - 1] || '')) || (NUMC.test(v[v.length - 1]) && NUMC.test(hs[k + v.length] || ''))) return; at.add(k); at.add(k + v.length); for (let q = 0; q < v.length; q++) on.add(k + q); }); });
    (cut || []).forEach(v => { if (v.length === 1) each(v, k => { if (!on.has(k) && !HAN.test(hs[k - 1] || '') && !/\d/.test(hs[k - 1] || '') && !HAN.test(hs[k + 1] || '')) { at.add(k); at.add(k + 1); } }); });
    for (let k = 1; k < hs.length; k++) if (ISNUM.test(hs[k - 1]) && /[ァ-ヶ]/.test(og[k])) at.add(k);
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
      const len = Array.from(u.rd).length, rr = Array.from(u.rd), k = J.morae(F.slice(p, p + len).map((c, x) => (c === 'え' && rr[x] === 'い' ? '\u0001' : c === 'お' && rr[x] === 'う' ? '\u0002' : c)).join('')).map(c => (c === '\u0001' ? 'ぃ' : c === '\u0002' ? 'ぅ' : c)), a = b + u.a, z = b + u.b, o = og.slice(a, z).join(''); p += len;
      add(T, hs.slice(a, z).join(''), o, k, u.rd, /^[ァ-ヺー]+$/.test(o));
      if (u.alt.length > 1) T.alts = (T.alts || new Map()).set(T.n - 1, u.alt);
      if (br.has(z)) T.brk[T.n - 1] = true;
    });
    return T;
  }
  function chinese(E, h) {
    const T = blank(h), { hs, og, br, ct } = strip(E, h);
    const num = n => { const D = '零一二三四五六七八九'; return n < 10 ? D[n] : n < 20 ? '十' + (n % 10 ? D[n % 10] : '') : n < 100 ? D[Math.floor(n / 10)] + '十' + (n % 10 ? D[n % 10] : '') : n % 100 ? '' : n < 1000 ? D[n / 100] + '百' : ''; };
    for (let i = 0; i < hs.length;) {
      let j = i + 1; if (/[\d.]/.test(hs[i])) while (j < hs.length && /[\d:]/.test(hs[j]) && !ct.has(j)) j++; else if (/[a-z]/.test(hs[i])) while (j < hs.length && /[a-z]/.test(hs[j])) j++;
      const b8 = hs[i + 1] === '百' && /^[一二两三四五六七八九]百零[一二三四五六七八九]/.test(hs.slice(i, i + 4).join('')); if (b8) j = i + 4;        // 一百零八 = 108，房间号、几路车也念「一零八」
      const w0 = hs.slice(i, j).join(''), h108 = b8 ? '一二三四五六七八九'.indexOf(hs[i] === '两' ? '二' : hs[i]) + 1 + '0' + ('一二三四五六七八九'.indexOf(hs[i + 3]) + 1) : '', w = h108 || (/^\d{1,3}$/.test(w0) && num(+w0)) || w0, soft = w === '儿' && T.n && !/[女男婴幼孤托健]/.test(hs[i - 1]) && !/[子童孙媳歌科]/.test(hs[j] || '');
      const k = soft ? [] : w === '觉' && (/[睡午]/.test(hs.slice(Math.max(0, i - 3), i).join('')) || (/[水谁税]/.test(hs[i - 1] || '') && hs[i + 1] !== '得')) ? ['jiao'] : zhKey(E, w);
      if (k.length || soft || /[\p{L}\p{N}]/u.test(w)) add(T, w, og.slice(i, j).join(''), k, w);   // 没有读音的记号（·、表情）当没有
      if (br.has(j) && T.n) T.brk[T.n - 1] = true;
      i = j;
    }
    return T;
  }
  const ZK = new Map();
  const zhKey = (E, w) => ZK.get(w) || put(ZK, w, E.mod.units(w, { lex: null }).map(x => (x === 'liang' ? 'er' : x)), 4000);
  const toks = (E, h, cut) => (E.l === 'ja' ? japanese(E, h, cut) : E.l === 'zh' ? chinese(E, h) : latin(E, h));
  const glue = (E, a) => (E.C ? a.join('') : a.reduce((s, x) => (!x ? s : !s ? x : x[0] === "'" ? s + x : s + ' ' + x), ''));
  const KEEPS = set('it that what who where there here he she how let when why which this everyone everybody everything someone somebody something nothing one');

  /* ---------- 粗筛：单位的指纹 + 最长公共部分 ---------- */
  const BIT = new Map(); let bitN = 0;
  // 日语的长音：「えい」念成「ええ」，可是「いえ、以上です」里的「い」是下一个词的头。这种 い、う 记成 ぃ、ぅ，两种都算对
  const LONG = { __proto__: null, 'ぃ': 'いえ', 'ぅ': 'うお' }, isK = (a, b) => a === b || (!!LONG[a] && LONG[a].includes(b)) || (!!LONG[b] && LONG[b].includes(a));
  const flat = ks => ks.map((k, i) => (LONG[k] ? LONG[k][i ? 1 : 0] : k));
  const bit = k => { let b = BIT.get(k); if (b === undefined) { b = bitN++ % 62; BIT.set(k, b); } return b; };
  const mask = ks => { let a = 0, b = 0; ks.forEach(k => Array.from(LONG[k] || [k]).forEach(q => { const x = bit(q); if (x < 31) a |= 1 << x; else b |= 1 << (x - 31); })); return [a, b]; };
  const pop = x => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
  const eqK = (a, b) => isK(a, b) || (!!a && !!b && a.length > 4 && b.length > 4 && a.slice(0, 4) === b.slice(0, 4));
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
    const lists = Object.assign({}, own, { city: Object.fromEntries(CITIES[E.l].split('|').map((t, i) => ['city.' + i, { t }])), towns: Object.fromEntries(TOWNS[E.l].split('|').map((t, i) => ['town.' + i, { t }])), isle: Object.fromEntries(Object.entries(own.country || {}).filter(q => /^isle\./.test(q[0])).map(([id, o]) => [id, { t: o.t, r: o.r, ok: isleWays(E.l, o.t, o.r) }])) });
    Object.keys(lists).forEach(c => {
      const M = L.cls[c] = { map: new Map(), first: new Set(), max: 1 }, geo = c === 'city' || c === 'isle' || c === 'towns';
      Object.entries(lists[c] || {}).forEach(([id, o]) => {
        if (!o || o.no) return;
        const one = (v, how, r) => {
          const t = txt(v); if (!t) return; const key = wordKey(E, t, rdg(v) || r); if (!key) return;
          const a = M.map.get(key) || []; if (!a.some(x => x.id === id && x.how === how)) a.push({ id, how, o }); M.map.set(key, a);
          const rr = E.l === 'ja' && (rdg(v) || r), n = Math.max(toks(E, t).n, rr ? toks(E, rr).n : 0); M.max = Math.max(M.max, n + (E.l === 'ja' ? 3 : 1)); M.first.add(key[0]);   // 日语按读音也数一遍：35 是一块，さんじゅうご 是六拍
          if (E.l === 'ja' && /[㐀-鿿]/.test(t)) { const w = Array.from(t.normalize('NFKC')).map(toHira).join(''); if (w.length > 1 || (c !== 'n' && HAN.test(w))) L.cut.push(w); }
          if (how === 'f:nat' || geo) return; if (c === 'country' || c === 'lang') key.split(' ').forEach(w => { L.words.add(w); if (c === 'country') L.geo.add(w); }); else if (c !== 'name' && c !== 'who') L.all.add(key);
        };
        if (c !== 'name' && c !== 'who') { one(o.t, 't', o.r); if (!E.C && o.f && o.f.un) one('1 ' + txt(o.t), 'f:un'); Object.entries(o.f || {}).forEach(([f, v]) => one(v, 'f:' + f)); (o.nat || []).forEach(v => one(v, 'f:nat')); (o.ok || []).forEach(v => { one(v, 'ok'); Object.entries(o.f || {}).forEach(([f, w]) => { if (txt(w).includes(txt(o.t))) one([txt(w).replace(txt(o.t), txt(v)), rdg(w) && rdg(v) ? rdg(w).replace(o.r, rdg(v)) : undefined], 'f:' + f); }); }); Object.entries(o.fuse || {}).forEach(([pre, v]) => one(v, 'fuse:' + pre)); if (E.l === 'zh' && (c === 'act' || c === 'hobby') && SHORT[o.t]) one(SHORT[o.t], 'ok', undefined); }
      });
    });
    L.towns = L.cls.towns; delete L.cls.towns;                                            // 单放：课文里不找，只给「收地方」的格子用
    return L;
  }
  // 这一类的词在哪几处：[{ id, i, j, how }]，长的盖住短的
  function found(E, T, L, cls) {
    T.f = T.f || {}; if (T.f[cls]) return T.f[cls];
    let out = [];
    (UNION[cls] || [cls.toLowerCase()]).forEach(c => {
      const M = c === 'towns' ? L.towns : L.cls[c]; if (!M) return;
      for (let i = 0; i < T.n; i++) for (let j = i + 1; j <= Math.min(T.n, i + M.max); j++) {
        if (j > i + 1 && T.brk[j - 2] && (E.C || !/^[A-Z]{1,3}$/.test(T.o[j - 2]))) break;
        if (E.l === 'zh' && c === 'n' && j > i + 1 && !T.s.slice(i, j).every(x => /^[\d零〇一二两三四五六七八九十百千万]+$/.test(x))) continue;
        const ks = [spanKey(E, T, i, j)]; if (!M.first.has(ks[0][0]) && !T.alts) break;
        if (T.alts && j === i + 1 && T.alts.has(i)) T.alts.get(i).slice(1).forEach(a => ks.push(E.mod._.fold(a)));
        ks.forEach(k => (M.map.get(k) || []).forEach(x => { if (E.l === 'zh' && (c === 'towns' || c === 'city') && T.o.slice(i, j).join('') !== txt(x.o.t)) return; out.push({ id: x.id, i, j, how: x.how, o: x.o }); }));   // 「早上还」不是上海：城市要字也一样
      }
    });
    if (cls === 'N') busRoom(E, T).forEach(f => { if (!out.some(x => x.i === f.i && x.j === f.j)) out.push(f); });
    const loose = b => E.l === 'en' && b.j - b.i > 1 && /^n\.[1-9]\d\d$/.test(b.id) && !T.s.slice(b.i, b.j).some(x => /hundred|\d/i.test(x));          // three fifty：也许是 350，也许是 three + fifty
    out = out.filter(a => !out.some(b => b !== a && b.i <= a.i && b.j >= a.j && b.j - b.i > a.j - a.i && !loose(b)));
    if (E.l === 'ja' && cls === 'N') out = out.filter(a => !(a.how !== 't' ? /^(せ|ご)/ : /^(せ|ご)$/).test(T.s[a.i]) || !((T.s[a.i] === 'せ' && T.s[a.i - 1] === 'ま') || (T.s[a.i] === 'ご' && /^(きょ|ざ|ち|め)/.test(T.s[a.i + 1] || ''))));   // ません 的「せん」、ごきょうだい 的「ご」不是数
    return (T.f[cls] = out);
  }
  // 「坐302路」「三百零二号房间」「room 302」：几路车、几号房间什么数都有，单子里没有的也认（记成 '?'）
  const ROOM = { en: /^(bus|room|number|take|the)$/, es: /^(autobus|bus|camion|habitacion|cuarto|numero|el|la)$/ };
  function busRoom(E, T) {
    const out = [], add1 = (i, j, how) => { const t = glue(E, T.s.slice(i, j)); out.push({ id: '', i, j, how, o: { t, r: glue(E, T.rd.slice(i, j)), f: how === 't' ? undefined : { [how.slice(2)]: t } } }); };
    for (let i = 0; i < T.n; i++) {
      if (!E.C) { if (/^\d{2,4}$/.test(T.s[i]) && i && ROOM[E.l].test(fold(T.s[i - 1]))) add1(i, i + 1, 't'); continue; }
      if (E.l === 'ja') { if (/^\d{2,4}番$/.test(T.s[i])) add1(i, i + 1, 'f:ban'); else if (/^\d{2,4}$/.test(T.s[i]) && T.s[i + 1] === '号室') add1(i, i + 1, 't'); continue; }
      let j = i; while (j < T.n && NUMZ.test(T.s[j]) && (j === i || !T.brk[j - 1])) j++; if (j > i) { if (/^[路号房]$/.test(T.s[j] || '')) add1(i, j, 't'); i = j; }
    } return out;
  }
  const NUMZ = /^[\d零〇一二两三四五六七八九十百千]+$/;

  /* ---------- 说法：切成「字」和「空格」 ---------- */
  const SLOT = /\{([A-Z]+)(\d?)(?::([A-Za-z]+))?\}/g;
  function pattern(E, a, who) {
    const t0 = typeof a === 'string' ? a : a.t, t = who ? t0.split('{WHO}').join(who) : t0.split('{WHO}').join('{NAME2}'), seg = typeof a === 'object' && Array.isArray(a.seg) && Array.isArray(a.r) && a.seg.length === a.r.length ? a : null;
    const key = t + (seg ? '\u0001' + seg.seg.join('|') + '\u0001' + seg.r.join('|') : ''); let P = E.pats.get(key); if (P) return P;
    P = { t, parts: [], keys: [], m: 0, slots: 0, seg: seg && who && /\{WHO\}/.test(t0) ? null : seg }; let last = 0, m; SLOT.lastIndex = 0;
    const lit = x => { const T = toks(E, x), k = [].concat(...T.k); P.parts.push({ lit: x, k, m: k.length }); P.keys.push(...k); P.m += k.length; };
    while ((m = SLOT.exec(t))) { lit(t.slice(last, m.index)); P.parts.push({ cls: m[1], key: m[1] + m[2], form: m[3] || '', all: m[0] }); P.slots++; last = m.index + m[0].length; }
    lit(t.slice(last)); P.mask = mask(P.keys); P.bare = P.slots === 1 && !P.m; P.who = people(E, P.keys, P.keys); P.neg = P.keys.filter(isNo).length; P.her = E.l === 'es' && (P.keys.some(k => E.her.has(k)) || HE.test(P.t)); P.verb = verbs(E, P.keys); P.no = saysNo(E, P.keys, P.t);
    P.q = asks(E, P.keys, P.t); P.num = new Set(P.keys).size;
    return put(E.pats, key, P, 3000);
  }
  const HE = /(^|[\s¿¡])él(?![\p{L}])/iu;
  // 西语：动词说的是谁
  const verbs = (E, keys) => { let b = 0; (E.verb || []).forEach((S, i) => { if (keys.some(k => S.has(k))) b |= 1 << i; }); return b; };
  // 日语、中文：这句话是「没有、不」的意思吗（不好意思、有没有这种不算）
  function saysNo(E, keys, surf) {
    if (E.l === 'ja') return /ません|ない(です)?$|なかった/.test(keys.join('').replace(/すみません/g, ''));
    if (E.l === 'zh') return /[不没別别]/.test(String(surf).replace(/不好意思|对不起|不错|没错|没事|没关系|不客气|不用客气|不谢|(.)[不没]\1/g, ''));
    return false;
  }
  // 说的是谁：1 我、2 你、3 他（位）
  function people(E, keys, surf) {
    let b = 0;
    if (E.l === 'zh') { const s = surf.join(''); if (/我|咱/.test(s) || /\bwo\b/.test(surf.join(' '))) b |= 1; if (/[你您](?!们?好)/.test(s) || /\bnin?\b(?! hao| men hao)/.test(surf.join(' '))) b |= 2; if (/[他她它]/.test(s) || /\bta\b/.test(surf.join(' '))) b |= 4; return b; }
    if (E.l === 'ja') { const s = keys.join(''); if (/わたし|わたくし|ぼく/.test(s)) b |= 1; if (/あなた|きみ/.test(s)) b |= 2; return b; }
    keys.forEach((k, x) => E.whose.forEach((S, i) => { if (S.has(k) && !(k === 'you' && keys[x - 1] === 'thank')) b |= 1 << i; })); return b;
  }
  // 换了人：I'm a doctor / She's a doctor（he、she 也分开）；lo dejé / lo dejaste。英语、西语看代词，西语还看动词词尾
  const PERS = { en: [set('i my me mine'), set('you your yours'), set('he his him'), set('she her hers')], es: [set('yo me mi mis conmigo'), set('tu te ti tus su sus le usted contigo')] };
  const bits = (l, ks) => PERS[l].reduce((b, S, i) => b | (ks.some(k => S.has(k)) ? 1 << i : 0), 0);
  const ESV = new Map(); 'soy eres,es somos son|estoy estas,esta - estan|tengo tienes,tiene tenemos tienen|voy vas,va vamos van|hago haces,hace hacemos hacen|puedo puedes,puede podemos pueden|quiero quieres,quiere queremos quieren|vengo vienes,viene venimos vienen|sé sabes,sabe sabemos saben|juego juegas,juega jugamos juegan|salgo sales,sale salimos salen|duermo duermes,duerme dormimos duermen'
    .split('|').forEach((v, i) => v.split(' ').forEach((g, p) => g.split(',').forEach(w => ESV.set(w, [i, p]))));
  const ESO = set('trabajo estudio descanso busco hablo necesito llego ceno camino bailo canto nado tomo compro viajo escucho cocino toco llamo');   // -o / -a 分不清是动词还是 cansado / cansada，只认这些动词
  function esPer(a, b) {                                                                 // a、b：小写、带重音的两个词，是不是同一个动词换了人（tú / él 不分：您也这么说）
    const x = ESV.get(a) || ESV.get(fold(a)), y = ESV.get(b) || ESV.get(fold(b)); if (x && y) return x[0] === y[0] && x[1] !== y[1] && !(x[1] + y[1] === 4 && x[1] !== 2);   // cómo está / cómo están 不算
    const one = (p, q) => { const f = fold(p), g = fold(q), st = f.slice(0, -1), sr = p.slice(0, -1); if (st.length < 3 || /^(est[oe]|much[oa]s?|poc[oa]s?|tod[oa]s?|otr[oa]s?|nuev[oa]s?|buen[oa]s?)$/.test(g)) return false; if (/amos$|emos$|imos$/.test(f)) { const t = f.slice(0, -4); return t.length > 2 && ['o', 'as', 'a', 'es', 'e', 'an', 'en'].some(z => g === t + z); }
      return /o$/.test(p) ? g === st + 'as' || g === st + 'es' || g === st + 'e' || (g === st + 'a' && ESO.has(f)) : /é$/.test(p) ? fold(sr) + 'aste' === g || sr + 'ó' === q : /í$/.test(p) ? fold(sr) + 'iste' === g || sr + 'ió' === q : false; };
    return one(a, b) || one(b, a);
  }
  const esPerIn = (P, said) => { if (P.q && P.keys.includes('komo')) return false; if (!P.w) P.w = P.parts.flatMap(p => (p.cls ? [] : lowWords(p.lit))); const miss = P.w.filter(w => !said.includes(w)), more = said.filter(w => !P.w.includes(w)); return miss.some(a => more.some(b => esPer(a, b))); };
  const esPerX = (T, x) => esPerIn(x.P, T.s.slice(x.i, x.j).filter((w, k) => !x.fills.some(g => g.i <= x.i + k && g.j > x.i + k)).map(w => w.toLowerCase()));
  // 一整句里的人换了：这句（和它收的说法）里没有的人出来了，这句里的人不见了
  const lineWho = (E, list) => list.reduce((b, t) => b | bits(E.l, E.l === 'en' ? enUnits(String(t).replace(SLOT, ' ')) : lowWords(t).map(fold)), 0);
  function otherWho(E, T, w) {
    const said = T.s.map(x => x.toLowerCase()); if (E.l === 'en' && said.some(x => OWN.includes(x) && !w.t.includes(x)) && w.t.some(x => OWN.includes(x) && !said.includes(x))) return true;   // your key / my key
    const h = lineWho(E, [said.join(' ')]); if ((h & ~w.any) && (w.me & ~h)) return true;
    if (E.l !== 'es' || w.t.includes('cómo')) return false; const miss = w.t.filter(x => !said.includes(x)); return miss.length > 0 && said.some(b => !w.all.has(b) && miss.some(a => esPer(a, b)));
  }
  const lowWords = t => String(t).toLowerCase().normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  // 两种写法只差在「谁」：He's {N}. / She's {N}.；我… / 他…。一个回声自己收两种，可是一整句里写着的是谁就是谁
  const AUX = set('am is are was were be have has had do does did'), ESPRO = set('yo tu el ella usted ellos nosotros');
  const plural = new Map();   // 单数的说法是从哪一句复数的来的（oneOf）
  function twin(E, a, b) {
    if (E.l === 'ja' || a === b) return false;
    if (E.l === 'zh') { const h = t => people(E, [], [t]), c = t => key0(t).replace(/[我你您他她它]/g, ''); return c(a) === c(b) && !!h(a) && !!h(b) && !(h(a) & h(b)); }
    const mark = t => (plural.get(t) || t).replace(SLOT, (m, c) => ' xx' + c.toLowerCase() + 'xx ');
    if (E.l === 'en') { const ka = enUnits(mark(a)), kb = enUnits(mark(b)), c = ks => ks.filter(k => !AUX.has(k) && !PERS.en.some(S => S.has(k))).map(k => (k.length > 3 ? k.replace(/s$/, '') : k)).join(' '), x = bits('en', ka), y = bits('en', kb); return c(ka) === c(kb) && !!(x & ~y) && !!(y & ~x); }
    const wa = lowWords(mark(a)), wb = lowWords(mark(b)), cut = w => w.filter((k, i) => !ESPRO.has(fold(k)) || (k === 'tu' && i + 1 < w.length)), x = cut(wa), y = cut(wb); if (x.length !== y.length) return false; let turn = false;
    return x.every((k, i) => { const q = y[i], f = bits('es', [fold(k)]), g = bits('es', [fold(q)]); if (k === q) return true; if (esPer(k, q) || (f && g && f !== g)) return (turn = true); return fold(k).replace(/[oa]$/, '') === fold(q).replace(/[oa]$/, ''); }) && turn;
  }
  // 成对的词换了一个，说的就是别的事：今天 / 明天、上午 / 下午、开门 / 关门、bien / mal。said 听到的，want 这一句写的，all 这一句收的各种说法；都是整句的字
  const PAIR = {
    en: [[/\btoday\b/, /\btomorrow\b/, /\byesterday\b/], [/\bmorning\b/, /\bafternoon\b/, /\b(evening|night|tonight)\b/], [/\bleft\b/, /\bright\b/], [/\bwith\b/, /\bwithout\b/], [/\b(dollars?|pounds?|euros?|cents?)\b/, /\byears?\b/, /\b(past|quarter|o'?clock)\b/], [/\bopen\b/, /\bclosed\b/], [/\bbefore\b/, /\bafter\b/],
      [/\balways\b/, /\bnever\b/, /\bsometimes\b/, /\boften\b/, /\b(rarely|seldom)\b/], [/\bgood\b/, /\bbad\b/], [/\b(tall|long)\b/, /\bshort\b/], [/\bnear\b/, /\bfar\b/], [/\bhappy\b/, /\bsad\b/], [/\bearly\b/, /\blate\b/], [/\bfast\b/, /\bslow(ly)?\b/], [/\beasy\b/, /\b(difficult|hard)\b/], [/\b(cheap|cheaper)\b/, /\bexpensive\b/], [/\bin front of\b/, /\bbehind\b/, /\bnext to\b/], [/\binside\b/, /\boutside\b/], [/\b(man|men)\b/, /\b(woman|women)\b/], [/\bboys?\b/, /\bgirls?\b/], [/\bbrothers?\b/, /\bsisters?\b/], [/\b(mother|mum|mom)\b/, /\b(father|dad)\b/], [/\bson\b/, /\bdaughter\b/], [/\bfirst\b/, /\blast\b/, /\bnext\b/], [/\bone.way\b/, /\b(return|round trip)\b/]],
    es: [[/\bhoy\b/, /(^|[^a] )manana\b/, /\bayer\b/], [/\bla manana\b/, /\bla tarde\b/, /\bla noche\b/], [/\bizquierda\b/, /\bderecha\b/], [/\bcon\b/, /\bsin\b/], [/\b(bien|buen)\b/, /\bmal\b/], [/\b(pesos?|euros?|dolar(es)?)\b/, /\banos\b/], [/\babiert[oa]\b/, /\bcerrad[oa]\b/], [/\bantes\b/, /\bdespues\b/],
      [/\bsiempre\b/, /\bnunca\b/, /\ba veces\b/], [/\blarg[oa]s?\b/, /\bcort[oa]s?\b/], [/\bcerca\b/, /\blejos\b/], [/\bfeliz\b/, /\btriste\b/], [/\btemprano\b/, /\b(muy|demasiado) tarde\b/], [/\brapido\b/, /\b(lento|despacio)\b/], [/\bfacil\b/, /\bdificil\b/], [/\bbarat[oa]\b/, /\bcar[oa]\b/], [/\b(delante|enfrente)\b/, /\bdetras\b/, /\bal lado\b/], [/\b(dentro|adentro)\b/, /\b(fuera|afuera)\b/], [/\bhombres?\b/, /\bmujer(es)?\b/], [/\bnino\b/, /\bnina\b/], [/\bhermano\b/, /\bhermana\b/], [/\bhijo\b/, /\bhija\b/], [/\b(madre|mama)\b/, /\b(padre|papa)\b/], [/\bprimer[oa]?\b/, /\bultim[oa]\b/], [/\bmas\b/, /\bmenos\b/], [/\bmuch[oa]s?\b(?! gusto| gracias)/, /\bpoc[oa]s?\b/]],
    ja: [[/今日|きょう/, /明日|あした/, /昨日|きのう/], [/午前/, /午後/], [/朝/, /昼/, /[夜晩]/], [/左/, /右/], [/の前/, /の後ろ|のうしろ/, /の隣|のとなり/], [/開/, /閉/], [/来ま/, /行きま/], [/誕生日/, /明けまして|新年/],
      [/男/, /女/], [/好き/, /嫌い|きらい/], [/長い|長く/, /短い|短く/], [/高い|高く/, /安い|安く/, /低い|低く/], [/新し/, /古い|古く/], [/早い|早く/, /遅い|遅く/], [/近い|近く/, /遠い|遠く/], [/多い|多く/, /少な/], [/難し|むずかし/, /簡単|かんたん/], [/いつも/, /ときどき|時々/, /ぜんぜん|全然/], [/兄/, /姉/, /弟/, /妹/], [/父/, /母/], [/の上/, /の下/], [/入って/, /出て/]],
    zh: [[/今天/, /明天/, /昨天/], [/上午|早上/, /下午/, /晚上/], [/左/, /右/], [/前面/, /后面/, /旁边/], [/以前/, /以后/], [/开着/, /关着/],
      [/男/, /女/], [/喜欢/, /讨厌/], [/长(?!什么|得|大)/, /短(?!信)/], [/快(?!乐)/, /慢/], [/(?<![最附])近/, /远/], [/高(?!兴)/, /矮/, /低/], [/贵/, /便宜/], [/新(?!年|加)/, /旧/], [/[太很真]早/, /[太很真]晚/], [/每天/, /有时候?/], [/哥哥/, /姐姐/, /弟弟/, /妹妹/], [/爸/, /妈/], [/上面/, /下面/], [/里面/, /外面/], [/打开|要开|开个/, /打关|要关|关个/]] };
  // 这几对更严：整句里写着「冷」，就算「很冷 / 很热」是同一个回声，说成「热」也不是这一句
  const PAIR2 = {
    en: [[/\bhot\b/, /\bcold\b/], [/\bopens?\b/, /\bcloses?\b/], [/\b(get|gets|getting|got) on\b/, /\b(get|gets|getting|got) off\b/], [/\b(big|large)\b/, /\bsmall\b/], [/\bplans?\b/, /\bplants?\b/], [/\bbus\b/, /\btrain\b/, /\btaxi\b/, /\b(boat|ship|ferry)\b/, /\bplane\b/], [/\b(booking|reservation)\b/, /\bbooks?\b/], [/\bminutes?\b/, /\bhours?\b/, /\bdays?\b/, /\bweeks?\b/, /\bmonths?\b/, /\byears?\b/], [/\bnights?\b/, /\bpeople\b/], [/\bpolice\b/, /\bambulance\b/, /\bdoctor\b/], [/\bto\b/, /\bfrom\b/], [/\bcakes?\b/, /\bcokes?\b/]],
    es: [[/\bfri[oa]\b/, /\b(calor|caliente)\b/], [/\babr(e|en|ir)\b/, /\bc(ierra|ierran|errar)\b/], [/\bsub(e|es|o|ir)\b/, /\bbaj(a|as|o|ar)\b/], [/\bgrandes?\b/, /\bpequen[oa]s?\b/], [/\bida y vuelta\b|\bredondo\b/, /\bsolo ida\b/], [/\bperdi\b/, /\bencontre\b/], [/\b(ponte|pongase)\b/, /\b(quitate|quitese)\b/], [/\bsale\b/, /\bllega\b/], [/\b(autobus|bus|camion|colectivo)\b/, /\btren\b/, /\btaxi\b/, /\b(barco|ferry)\b/, /\bavion\b/, /\bmetro\b/], [/\bminutos?\b/, /\bhoras?\b/, /(?<!buenos )\bdias?\b/, /\bsemanas?\b/, /\bmes(es)?\b/, /\banos?\b/], [/\bconmigo\b/, /\bcontigo\b/], [/\bperdi(mos|o|ste)?\b/, /\bpedi(mos|o|ste)?\b/], [/(?<!buenas )\bnoches\b/, /\bpersonas\b/], [/\bpolicia\b/, /\bambulancia\b/, /\b(medico|doctor)\b/], [/\b(boletos?|pasajes?|billetes?) a\b/, /\b(boletos?|pasajes?|billetes?) de(sde)?\b/]],
    ja: [[/寒/, /暑|熱い/], [/往復|おうふく/, /片道|かたみち/], [/(危な|あぶな)(い|く(?!ない|ありません))/, /(危な|あぶな)く(ない|ありません)/], [/来ま/, /行きま/], [/開い?て|空い?て/, /閉ま/], [/まで/, /(?<![だれ])から(?!です|来|で)/], [/(?<!な)[いてで]ください|て下さい/, /[てで]は(だめ|いけ)/], [/大き/, /小さ/], [/働/, /勉強/], [/遠い|遠く/, /近い/], [/バス/, /(?<!自)電車|列車/, /タクシー/, /船|フェリー/, /飛行機/, /地下鉄/], [/警察/, /救急車/, /お?医者/]],
    zh: [[/冷/, /热/], [/坏了/, /丢了|不见了/], [/开门/, /关门/], [/上车/, /下车/], [/往返|来回/, /单程/], [/公交车|公共汽车|巴士/, /火车/, /地铁/, /船/, /飞机/, /出租车|的士/], [/警察/, /救护车/], [/分钟/, /小时|钟头/, /(?<![今明昨后前])天(?![气天上空])/, /个月/]] };
  Object.keys(PAIR).forEach(l => { PAIR[l].n = PAIR[l].length; PAIR[l].push(...PAIR2[l]); });
  // 两样都说到的句子（昨天很冷，今天很热）：一个一个按次序数，换了就不是这一句
  const orderOf = (E, t, G) => { const x = E.C ? t : fold(t), out = []; G.forEach((re, i) => { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(x))) out.push([m.index, i]); }); return out.sort((a, b) => a[0] - b[0]).map(a => a[1]); };
  // 同一个词说两遍的（猫が来ました。犬も来ました）只换了一处也算；all 这一句别的说法里有的那个不算换
  const turned = (E, want, said, all) => PAIR[E.l].some((G, g) => { const a = orderOf(E, want, G); if (a.length < 2) return false; const b = orderOf(E, said, G); if (a.length !== b.length || a.join() === b.join()) return false; return new Set(a).size > 1 || b.some(i => i !== a[0] && !(all || NONE).includes(g + '.' + i)); });
  // 换了一个，意思差一点、听写也常混的：这里 / 那里、me / te，最多「差一点」
  const NEARLY = { en: [[/\bhere\b/, /(?<!\b(is|are) )\bthere\b(?! (is|are|was|were)\b|'s)/]], es: [[/\b(aqui|aca)\b/, /\b(alli|alla)\b|\bahi$/]] }, TURN = { es: [[/\bme\b/, /\bte\b/, /\b(le|se)\b/], [/\bmi\b/, /\btu\b/, /\bsu\b/]] };
  const turnedBy = (E, G, want, said) => { const a = orderOf(E, want, G), b = orderOf(E, said, G); return a.length === b.length && a.join() !== b.join(); };
  const TOWNFN = set('i to at in on of a de en con por favor please the yo me si');
  // 上面两条查出来换了、逐字比又看不出的（きました / いきました 只多一个音）：是第几处，好标红
  function turnedAt(E, R, said) {
    const all = (t, G) => { const x = E.C ? t : fold(t), out = []; if (x.length !== t.length) return []; G.forEach((re, i) => { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(x))) out.push([m.index, i, m[0].length]); }); return out.sort((a, b) => a[0] - b[0]); };
    for (const G of PAIR[E.l]) {
      const a = all(R.t, G), b = all(said, G); if (a.length < 2 || a.length !== b.length) continue; const k = a.findIndex((x, i) => x[1] !== b[i][1]); if (k < 0) continue;
      const q = R.at.findIndex((at, i) => at >= 0 && at <= a[k][0] && at + R.o[i].length > a[k][0]); if (q < 0) return null; const w = R.wd[q]; let i = R.at[q], e = i + R.o[q].length;
      if (w >= 0) R.wd.forEach((x, y) => { if (x === w && R.at[y] >= 0) { i = Math.min(i, R.at[y]); e = Math.max(e, R.at[y] + R.o[y].length); } });
      e = Math.max(e, a[k][0] + a[k][2]); return { t: R.t.slice(i, e), at: i, n: e - i, said: said.slice(b[k][0], b[k][0] + b[k][2]) + (E.l === 'ja' ? /^(せんでした|せん|した|しょう|す)?/.exec(said.slice(b[k][0] + b[k][2]))[0] : '') };
    }
    return null;
  }
  // 句子开头的「是 / 不是」
  const YN = { en: [/^(yes|yeah|yep)\b/, /^(no|nope)\b/], es: [/^si\b/, /^no\b(?! (se|es|esta|hay|me|te|le|lo|la|tengo|puedo|quiero|entiendo|hablo|como|voy|vivo|soy|estoy|tiene|funciona|gracias)\b)/], ja: [/^(はい|うん)(?!っ)/, /^(いいえ|いや)/], zh: [/^(是的|对(?!不)|好的|是，|是,)/, /^(不是|不对|不，|不,)/] };
  const strict = (E, m) => +m.split('.')[0] >= PAIR[E.l].n;
  const inPair = (E, t) => { const x = E.C ? t : fold(t); let out = ''; PAIR[E.l].forEach((G, g) => G.forEach((re, i) => { if (re.test(x)) out += ',' + g + '.' + i; })); return out ? out.slice(1).split(',') : NONE; };
  const otherPair = (said, want, all) => said.some(m => !all.includes(m) && want.some(o => o !== m && o.split('.')[0] === m.split('.')[0] && !said.includes(o)));
  const isNo = k => k === 'not' || k === 'no' || k === 'never' || k === 'nunka';
  const otherOne = (E, a, b) => { if (!a) return E.l !== 'es' && b > 1; if (!b) return false; const d = a & ~b, e = b & ~a; return (!!d && !!e && !(E.l === 'es' && (d | e) === 6)) || (!(a & 2) && (b & 2) && !(E.l === 'es' && (a & 4))); };
  // 问句：1 句尾有 か / 吗 / 呢，2 有「什么、哪儿」这种词
  function asks(E, keys, surf) {
    const s = keys.join(E.l === 'ja' ? '' : ' '); let b = 0;
    if (E.l === 'ja') { if (/(す|た|ん|い)か$/.test(s)) b |= 1; if (/どこ|どち|なに|なん(で|ご|じ|さ)|だれ|いくら|いつ|どう|どん/.test(s)) b |= 2; }
    else if (E.l === 'zh') { if (/ (ma|ne)$/.test(' ' + s)) b |= 1; if (/shen me|\bshei\b|\bshui\b|zen me|duo shao|\bji (ge|sui|dian|kuai)\b/.test(s) || /\bna guo\b/.test(s) || (typeof surf === 'string' ? /哪[里儿]/.test(surf) : /\bna (er|li)\b/.test(s))) b |= 2; }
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
  const lev = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; };
  const likeK = (a, b) => eqK(a, b) || lev(a, b) / Math.max(a.length, b.length) < .5;
  // 疑问词后面跟的不是那个词：How old are you 不是 How are you
  function asksElse(E, keys, rest) {
    for (let x = 0; x + 1 < keys.length; x++) {
      const k = keys[x]; if (!E.askw.has(k) && !(E.l === 'es' && k === 'ke')) continue;
      const y = rest.indexOf(k), nx = keys[x + 1], a = rest[y + 1], b = rest[y + 2]; if (y < 0 || !a || eqK(a, nx) || (b && eqK(b, nx) && E.helper.has(a)) || (E.helper.has(nx) && keys[x + 2] && eqK(a, keys[x + 2])) || (E.helper.has(a) && E.helper.has(nx))) continue;
      return true;
    }
    return false;
  }
  // 日语、中文：いくら 不是 いくつ，哪个 不是 多少
  const WH = { ja: [/[いえ]くら/, /[いえ]くつ|なんこ/, /どれ|どちら|どっち/, /どこ/, /だれ|どなた/, /なん|なに/], zh: [/多少|几/, /哪/, /什么|啥/, /谁/, /怎么|咋/] };
  // 不打声调分：那个 / 哪个、那里人 / 哪里人只差声调，识别常写混，都算对。只有句尾的「在哪里 / 在那里」一个是问、一个是答，才分开
  const WHERE = /在([哪那])([里边])?儿?$/;
  // 这里说成那里、那里说成这里：不是声调，是另一个地方
  const cntOf = (s, re) => (s.match(re) || []).length, HERE = /这[里儿边]/g, THERE = /[那哪][里儿边]/g;
  const zhPlace = (p, s) => { const h = cntOf(s, HERE) - cntOf(p, HERE), t = cntOf(s, THERE) - cntOf(p, THERE); return (h < 0 && t > 0) || (h > 0 && t < 0); };
  const jaPlace = (p, s) => { const H = /ここ|こちら/g, F = /あそこ|あちら/g, h = cntOf(s, H) - cntOf(p, H), t = cntOf(s, F) - cntOf(p, F); return (h < 0 && t > 0) || (h > 0 && t < 0); };
  // 中文多一两个字意思就变了的（s = 听到的，空格里的词不在内）：我有没有… 是问；我想有… 还没有；我儿子叫什么名字 是问自己家的人；那是我妈妈的包 说的是包
  const meYou = t => (t.replace(/[你您]们?好|认识[你您]/g, '').match(/我(?!们)|[你您](?!们)/g) || []).map(c => (c === '我' ? 1 : 2)).join('');
  const zhTurn = (P, s, T, f) => (x => (x === '12' && meYou(s) === '21') || (x === '21' && meYou(s) === '12'))(meYou(P.t)) || (/有没有/.test(s) && /没有/.test(P.t) && !/有没有/.test(P.t)) || (/想要?有/.test(s) && !/[想要]/.test(P.t)) || (/叫什么/.test(P.t) && /我(?!想问|想知道|问|能问|可以问)/.test(s) && !/我/.test(P.t)) || ((P.parts.filter(p => p.cls || p.m).pop() || {}).cls === 'KIN' && T.s[f.j] === '的' && f.j + 1 < T.n && !T.brk[f.j - 1]);
  const whOf = (l, s) => { let b = 0; WH[l].forEach((re, i) => { if (re.test(s)) b |= 1 << i; }); return b; };
  // 两三个词的短句，最要紧的最后一个词换了（Es mi libro 不是 Es mi amigo）
  const LIGHT = set('you me it too to please us all one any de tu te usted favor');
  const DET = set('a an the my some one this that un una el la los las unos unas mi este esta');
  function otherHead(E, P, rest) {
    if (P.slots || P.m < 2 || P.m > 4 || !rest.length) return false; const h = P.keys[P.m - 1];
    return (!LIGHT.has(h) && !rest.some(k => likeK(k, h))) || (P.m === 2 && rest.length === 2 && P.keys.some((q, x) => !rest.some(k => likeK(k, q)) && !(DET.has(q) && DET.has(rest[x]))));
  }
  // 问「做什么」的短问句，最后那个动词换了：What do you do? 不是 What do you want?（词都在、只是次序不对的不归这儿管：how old she is；最后是 that 这种小词的也不归这儿管：what's there）
  const otherEnd = (E, P, rest) => !P.slots && P.keys.slice().sort().join() !== rest.slice().sort().join() && P.q & 2 && P.m >= 3 && P.m <= 5 && rest.length === P.m && !LIGHT.has(P.keys[P.m - 1]) && !DET.has(P.keys[P.m - 1]) && !likeK(rest[P.m - 1], P.keys[P.m - 1]) && !rest[P.m - 1].startsWith(P.keys[P.m - 1]) && !P.keys[P.m - 1].startsWith(rest[P.m - 1]);
  // 是 / 有 / 在换了一个：I have a brother 不是 I am a brother；Tiene el pelo largo 不是 Es el pelo largo；Está en casa 不是 Esta es la casa（esta 也是「这个」，所以只要多了 es 就不算）
  const COP = { en: [set('am is are was were be'), set('have has had got')], es: [set('soy eres es somos son ser'), set('estoy estas esta estamos estan estar'), set('tengo tienes tiene tenemos tienen tener')] };
  function otherVerb(E, P, rest, w) {
    if (!E.cop.length) return false; const of = ks => E.cop.map(S => ks.some(k => S.has(k))), p = of(P.keys), r = of(rest); if (E.l === 'en' && P.keys.includes('having')) p[1] = true;
    if (E.l === 'en' && p[1] && r[0] && w.some(x => /['’]s$/i.test(x)) && !w.some(x => /^(am|is|are|was|were|be)$/i.test(x) || /['’](m|re)$/i.test(x))) return false;   // she's 也可能是 she has
    if (E.l === 'es' && p[1] && !p[0] && r[0]) return true;
    return r.some((x, c) => x && !p[c]) && p.some((x, c) => x && !r[c]);
  }
  // ¿Quién es? 前面多了一个 de：问的是「谁的」（de dónde / dónde 也一样）。可是 en / a / por dónde 就是 dónde；这个小词本来就在句子里（from where are you）、本来就有一个（en qué / de qué trabaja）的不算
  const PRE = { en: set('of from with for to about'), es: set('de a con para por en desde hasta sin sobre') }, ART = { es: set('el la los las un una unos unas') };
  function prepWh(E, P, rest) {
    for (let y = 1; y < rest.length; y++) { const k = rest[y]; if (!(E.askw.has(k) || (E.l === 'es' && k === 'ke')) || !E.pre.has(rest[y - 1])) continue; const x = P.keys.indexOf(k), w = rest[y - 1]; if (x < 0 || P.keys[x - 1] === w || P.keys.includes(w)) continue; if (E.l === 'es' && ((k === 'donde' && /^(en|a|por)$/.test(w)) || E.pre.has(P.keys[x - 1]))) continue; return true; }
    return false;
  }
  // 西语短句：换了一个实词（el perro largo 不是 el pelo largo）；动词前面多了冠词（la cerca 是「篱笆」，不是 está cerca；la mamá 对 mi mamá 不算）；只有一个词的，只许差在阴阳性、单复数上（ocupo 不是 ocupado）
  const ESFN = set('de a en con por para y o que no si se me te le lo la el los las un una unos unas mi tu su es muy');
  const esStem = w => w.replace(/(es|os|as|s)$/, '').replace(/[oae]$/, '');
  // 识别把一个词拆开写（yo tan bien、ven con migo），连起来一样就不是换了词；长一点的词多一个、少一个字母也不是（disculpen、amarillio）
  const slip = (a, b) => Math.abs(a.length - b.length) === 1 && Math.max(a.length, b.length) >= 6 && lev(a, b) === 1;
  // 识别常写混、或者只是换成「我们」的：esto / estamos → estoy，allí → hay
  const ESMIX = [set('estoi esto estamos'), set('ai ayi')], mixed = (a, b) => ESMIX.some(S => S.has(a) && S.has(b));
  function esSwap(E, P, rest) {
    if (E.l !== 'es' || P.slots || P.m > 4 || !rest.length) return false;
    if (rest.length > P.m && lev(P.keys.join(''), rest.join('')) <= 1) return false;
    if (P.m === 1 && rest.length === 1) return rest[0] !== P.keys[0] && !slip(rest[0], P.keys[0]) && !(esStem(rest[0]).length >= 2 && esStem(rest[0]) === esStem(P.keys[0]));
    for (let y = 0; y + 1 < rest.length; y++) if (E.art.has(rest[y])) { const x = P.keys.indexOf(rest[y + 1]); if (x > 0 && !E.art.has(P.keys[x - 1]) && !E.mine.some(S => S.has(P.keys[x - 1])) && !rest.includes(P.keys[x - 1])) return true; }
    const same = (a, b) => a === b || E.mod._.inflect(a, b) || slip(a, b) || mixed(a, b), up = P.keys.map(() => false), ur = rest.map(() => false);
    P.keys.forEach((q, x) => { const y = rest.findIndex((k, z) => !ur[z] && same(q, k)); if (y >= 0) { up[x] = true; ur[y] = true; } });
    return P.keys.some((q, x) => !up[x] && !ESFN.has(q)) && rest.some((k, y) => !ur[y] && !ESFN.has(k) && !E.art.has(k));
  }
  // 英语：只差中间一个辅音的两个词是两个词（park / pack、cafe / cave）；拼法的差别只有 s / z / c（realise / realize）、c / k（Lucas / Lukas）。只管「a park」这种只有一个实词的：整句里听错一个辅音不算换了词
  const enSwap = (a, b) => { if (a === b || a.length !== b.length || a.length < 4) return false; let d = -1; for (let x = 0; x < a.length; x++) if (a[x] !== b[x]) { if (d >= 0) return false; d = x; } const V = /[aeiouy]/; return d > 0 && d < a.length - 1 && !(V.test(a[d]) && V.test(b[d])) && !('szck'.includes(a[d]) && 'szck'.includes(b[d])); };
  const oneWord = P => !P.slots && P.keys.filter(k => !DET.has(k)).length === 1;
  const otherWord = (E, P, rest) => E.l === 'en' && P.keys.some(q => !rest.includes(q) && rest.some(k => enSwap(q, k)));
  // my 说成 your；It's… 说成 Is it…；That's my mother 说成 Is that my mother
  const TURNED = /^((are|do|does|did|is|am|was|were) (you|he|she|it|they|that|this|there|these|those|we|i)|can (he|she|it|they|i)|have (i|you|we|they)|has (he|she|it))\b/;
  const yours = (E, P, rest) => { const has = (L, i) => L.some(k => E.mine[i].has(k)); return [0, 1].some(i => has(P.keys, i) && !has(P.keys, 1 - i) && has(rest, 1 - i) && !has(rest, i)) || (E.l === 'en' && !P.t.includes('?') && TURNED.test(rest.join(' ')) && !TURNED.test(P.keys.join(' '))); };
  // 「I'm from ___ / Soy de ___」：说了 I'm / soy，可是没有 from / de —— 说成「我是巴西」了
  function noFrom(E, P, T, fills, i) {
    let fi = 0; return P.parts.some((p, x) => {
      if (!p.cls) return false; const f = fills[fi++], b = P.parts[x - 1], w = b && b.k[b.m - 1]; if (p.cls !== 'COUNTRY' || p.form || !f || f.i <= i || (w !== 'from' && w !== 'de')) return false;
      const k = T.k[f.i - 1]; return !eqK(k[k.length - 1], w) && !(k.length === 1 && /^(the|la|el|los|las)$/.test(k[0]) && f.i - 2 >= i && eqK(T.k[f.i - 2].slice(-1)[0], w));
    });
  }
  // 中文只差声调（同音）的字，照这一句的写法换过来再看：没果虫 → 莓果虫，在那里 → 在哪里。返回 { s 换好的字, tone 换过哪 / 那 }
  const TURNY = /[哪那没不别这]/g;
  function asWritten(E, P, surf, keys) {
    const s = surf.join(''), of = t => (t.match(TURNY) || []).join(''); if (of(s) === (P.turny === undefined ? (P.turny = of(P.parts.map(p => p.lit || '|').join(''))) : P.turny)) return { s: surf, tone: false };
    if (!P.zc) P.zc = P.parts.flatMap(p => (p.cls ? [] : (t => t.s.map((c, i) => [c, t.k[i].join(' ')]))(toks(E, p.lit))));
    const a = P.zc, n = a.length, m = surf.length, D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = keys[j] && a[i][1] === keys[j] ? D[i + 1][j + 1] + 1 + (a[i][0] === surf[j] ? .1 : 0) : Math.max(D[i + 1][j], D[i][j + 1]);
    const out = surf.slice(); let tone = false;
    for (let i = 0, j = 0; i < n && j < m;) { if (keys[j] && a[i][1] === keys[j]) { if (a[i][0] !== surf[j]) { out[j] = a[i][0]; if (/[哪那]/.test(a[i][0]) && /[哪那]/.test(surf[j])) tone = true; } i++; j++; } else if (D[i + 1][j] >= D[i][j + 1]) i++; else j++; }
    return { s: out, tone };
  }
  // P 填好空格以后的目标、听到的那一段也换好替身以后的字
  function rate(E, P, T, i, j, fills, pen) {
    pen = pen || 0;
    const tgt = [], said = [], kana = [], rest = [], keys = []; let surf = [], tone = false, at = i, fi = 0, seg = P.seg ? P.seg.seg.slice() : null, r = P.seg ? P.seg.r.slice() : null, extra = -P.m, asIs = false;
    const word = (f, p) => {
      const ph = PH[p.cls] && PH[p.cls][E.l], o = f.o, get = v => [txt(v), rdg(v)];
      if (p.form === 'nat') { const w = glue(E, T.s.slice(f.i, f.j)); return { t: w, r: w, s: w }; }
      if (!o || (!p.form && ph)) return { t: ph[0], r: ph[1], s: ph[0] };
      let form = p.form.replace(/^one(amt|f|m)$/, '$1'); if (/^[A-Z]+$/.test(form)) { const v = fills.find(x => x && x.cls === form); form = v && v.o ? v.o.cnt || '' : ''; }
      const v = form && o.f && o.f[form] ? get(o.f[form]) : [o.t, o.r], many = E.l === 'ja' && p.cls === 'N' && f.how === 'f:tsu' && form !== p.form, other = !many && f.how !== 'ok' && f.how !== 'fuse' && f.how !== (form ? 'f:' + form : 't') && !/^\d+$/.test(T.o[f.i]), er = E.l === 'zh' && p.cls === 'N' && !/^\d+$/.test(T.o[f.i]) && !/^\d+$/.test(T.s[f.i]) && glue(E, T.s.slice(f.i, f.j)) !== v[0], asSaid = other && !er; if (asSaid) asIs = true;
      if (er) pen += 14;                                                              // 二杯茶：听得懂，差一点
      return { t: v[0], r: v[1] || v[0], s: asSaid ? glue(E, T.s.slice(f.i, f.j)) : v[0] };
    };
    P.parts.forEach(p => {
      if (!p.cls) { tgt.push(p.lit); return; }
      const f = fills[fi++]; for (let k = at; k < f.i; k++) { said.push(T.s[k]); kana.push(T.rd[k]); rest.push(...T.k[k]); surf.push(T.s[k]); keys.push(T.k[k].join(' ')); }
      const w = word(f, p); tgt.push(w.t); said.push(w.s); kana.push(w.s); at = f.j;
      if (seg) { seg = seg.map(x => x.split(p.all).join(w.t)); r = r.map(x => x.split(p.all).join(w.r).split('{' + p.cls + '}').join(w.r)); }
    });
    for (let k = at; k < j; k++) { said.push(T.s[k]); kana.push(T.rd[k]); rest.push(...T.k[k]); surf.push(T.s[k]); keys.push(T.k[k].join(' ')); }
    if (E.l === 'zh') {                                                                  // 那边 / 哪里 不只差声调；只差声调的，句子里说「在哪里」的最多算差一点
      const a = WHERE.exec(P.t.replace(/[？?。.！!]+$/, '')), b = WHERE.exec(surf.join('')); if (a && b && a[1] !== b[1] && (a[2] === '边') !== (b[2] === '边')) return { score: 0, marks: [], extra: 0 };
      const w = /吗/.test(P.t) && /哪/.test(surf.join('')) && !surf.includes('吗') ? { s: surf, tone: false } : asWritten(E, P, surf, keys); surf = w.s; tone = w.tone && !!a && !(a[1] === '哪' && /[？?]\s*$|请问/.test(T.raw));
    }
    // 先看不用打分就知道的：多说了一截、说的不是同一个人、把说的变成问的、多了一个「不」
    extra += rest.length; const [ok, max] = roomOf(E, P.slots ? P.m + 1 : P.m), q = asks(E, rest, E.l === 'zh' ? surf.join('') : undefined);
    if (extra > max || otherOne(E, P.who, people(E, rest, E.l === 'zh' ? surf : rest)) || (E.l === 'es' && !P.her && (rest.some(k => E.her.has(k)) || T.o.slice(i, j).some((w, x) => /^él$/i.test(w) && !fills.some(f => f.i <= i + x && f.j > i + x)))) || (E.l === 'es' && P.slots && !P.who && rest.length === P.m && people(E, rest, rest) === 1) || (E.C && q & 1 && !P.q) || (q & 2 && !(P.q & 2)) || (!E.C && rest.filter(isNo).length > P.neg)) return { score: 0, marks: [], extra: 0 };
    if (E.l === 'ja' && !P.slots && P.m <= 3 && !(rest.length >= P.m && P.keys.every((k, x) => isK(k, rest[x])) ) && !(rest.length >= P.m && P.keys.every((k, x) => isK(k, rest[rest.length - P.m + x])))) return { score: 0, marks: [], extra: 0 };
    if (E.l === 'zh' && !P.slots && P.m === 2 && rest.length === 2 && P.keys.some((k, x) => !eqK(k, rest[x]) && !likeK(k, rest[x]))) return { score: 0, marks: [], extra: 0 };
    if (E.l === 'zh' && /月/.test(P.t) && /号/.test(P.t) && /两[月号]/.test(T.raw || '')) return { score: 0, marks: [], extra: 0 };   // 两月两号：日子说「二」
    if (E.l === 'zh' && (zhPlace(P.t, surf.join('')) || zhTurn(P, surf.join(''), T, fills[fills.length - 1]))) return { score: 0, marks: [], extra: 0 };
    if (E.l === 'es' && ((P.keys.includes('estoi') && rest.includes('soi') && !rest.includes('estoi')) || ((P.keys.includes('soi') || (P.slots && P.keys.includes('de'))) && rest.includes('estoi') && !P.keys.includes('estoi')))) return { score: 0, marks: [], extra: 0 };
    const no = !E.C ? P.neg > 0 && !rest.some(isNo) : E.l === 'ja' ? P.no !== saysNo(E, rest) : P.no ? !/[不没別别]/.test(surf.join('')) && !rest.some(k => k === 'bu' || k === 'mei') : saysNo(E, rest, surf.join(''));
    if (E.C) { if (P.wh === undefined) P.wh = whOf(E.l, E.l === 'ja' ? flat(P.keys).join('') : P.t); const w = P.wh && whOf(E.l, E.l === 'ja' ? flat(rest).join('') : surf.join('')); if (w && !(w & P.wh)) return { score: 0, marks: [], extra: 0 }; }
    if (no || (E.C && P.q & 1 && !(P.who & 1) && people(E, rest, E.l === 'zh' ? surf : rest) & 1 && !(q & 1)) || (!E.C && P.keys.join(' ') !== rest.join(' ') && (asksElse(E, P.keys, rest) || otherHead(E, P, rest) || otherEnd(E, P, rest) || otherVerb(E, P, rest, T.o.slice(i, j)) || prepWh(E, P, rest) || esSwap(E, P, rest) || (oneWord(P) && otherWord(E, P, rest)) || yours(E, P, rest) || noFrom(E, P, T, fills, i)))) return { score: 0, marks: [], extra: 0 };
    const who = E.C ? (E.l === 'zh' ? people(E, rest, [surf.join('').replace(/我(?=想问|想知道|问|能问|可以问)/g, '')]) : 0) : bits(E.l, rest);
    if (E.l === 'en') { const h = bits('en', P.keys) >> 2, g = who >> 2; if (h && g && !(h & g)) return { score: 0, marks: [], extra: 0 }; if (P.q && P.keys.some(k => AUX.has(k)) && rest.some(k => /[a-z]{2}ing$/.test(k) && !/^(morning|evening|.*thing|king|ring|sing|bring|spring)$/.test(k) && !P.keys.some(q => k.startsWith(q.replace(/e$/, '')))) && !P.keys.includes('how') && !P.keys.some(k => /ing$/.test(k))) return { score: 0, marks: [], extra: 0 }; }   // Where are you going? 不是 Where are you?
    let cap = extra > ok || tone ? 84 : 100; if (E.l === 'ja' && P.q === 1 && !(q & 1)) cap = Math.min(cap, 84);
    const t = tgt.join(''), en = seg && seg.join('') === t ? { t, seg, r } : null, h = glue(E, said); let res;
    if (!asIs && rest.length === P.m && rest.every((k, x) => isK(k, P.keys[x]))) res = { score: 100, marks: null, again: () => scored(E, t, en, h).marks };   // 一个音不差，不用打分（标色的那份等真要用再算）
    else { res = scored(E, t, en, h); if (E.l === 'ja' && res.score < CLEAR) { const k = glue(E, kana), r2 = k === h ? res : scored(E, t, en, k); if (r2.score > res.score) res = r2; } }
    return { score: Math.max(0, Math.min(res.score - Math.max(0, extra) * 2 - pen, cap)), marks: res.marks || res.again, extra: Math.max(0, extra), verb: E.verb ? verbs(E, rest) : 0, who };
  }

  /* ---------- 名字、没列的国家：哪几个字可以是 ---------- */
  // 难听的字在哪几个位置（没有 = null），一句只查一次
  function rude(E, T, i, j) {
    if (T.bad === undefined) {
      const R = RUDE[E.l], B = new Set(); T.bad = null;
      if (/\*{2,}/.test(T.raw)) for (let k = 0; k < T.n; k++) B.add(k);                // 有的手机自己就打成 f***
      else if (!E.C) for (let k = 0; k < T.n; k++) { const w = fold(T.s[k]); if (R.has(finger(w)) || R.has(finger(T.s[k].toLowerCase()))) B.add(k); }
      else { const at = []; T.o.forEach((w, k) => Array.from(w).forEach(c => at.push([c, k]))); at.map(c => c[0]).join('').replace(CLEAN[E.l], (m, x) => { for (let k = x; k < x + m.length && k < at.length; k++) at[k][0] = ' '; return m; }); for (let x = 0; x < at.length; x++) { let s = ''; for (let n = 0; n < 6 && x + n < at.length; n++) { s += at[x + n][0]; if (R.has(finger(s))) for (let y = x; y <= x + n; y++) B.add(at[y][1]); } } }
      if (B.size) T.bad = B;
    }
    if (T.bad) for (let k = i; k < j; k++) if (T.bad.has(k)) return true; return false;
  }
  const headOf = (T, i) => { while (i > 0 && !T.brk[i - 1]) i--; return i; };
  function free(E, S, T, i, j, cls, solo) {
    const key = cls + i + '.' + j + '.' + S.id + (solo ? 's' : ''); T.free = T.free || new Map(); if (T.free.has(key)) return T.free.get(key);
    const v = free0(E, S, T, i, j, cls, solo); T.free.set(key, v); return v;
  }
  // solo：整句只有这一个词（没有句型），管得更严
  // 识别器也会把整句外语交过来，不能把它当成没教过的人名。
  const GREETING = set('bonjour salut merci bonsoir hello hola gracias obrigado obrigada ola voce amigo amiga sou meu minha nome temanku saya teman nama halo selamat pagi terima kasih estudante estudiante student nihao konnichiwa');
  const NONAME = /[我你是的了不嗎吗]|わたし|です|ます/, foreignName = s => fold(s).split(/[\s-]+/).some(w => GREETING.has(w)) || NONAME.test(s);
  // 学英语、西语的人名字是汉字、假名的（听写会写成「I'm 小明」）：整句说全了就算；学生、妈妈、今天这些不是名字
  const CJKWORD = /学生|學生|老师|老師|先生|医生|醫生|护士|護士|朋友|同学|同學|孩子|小孩|妈妈|媽媽|爸爸|哥哥|姐姐|弟弟|妹妹|爷爷|爺爺|奶奶|今年|今天|名字|这个|這個|那个|那個|什么|什麼|一个|一個|知道|可以|谢谢|謝謝|再见|再見|(中|美|英|法|韩|韓|外)[国國]|日本|[国國本京海州]人$|[语語岁歲]$|こんにちは|ありがとう|がくせい|せんせい|なまえ/;
  const cjkName = s => /^(\p{Script=Han}{2,4}|[\p{Script=Hiragana}\p{Script=Katakana}ー]{2,8})$/u.test(s) && !NONAME.test(s) && !CJKWORD.test(s);
  // 完整说了「I'm …」、写出来又是大写开头的，就当名字收：真有人叫 Saya、Ola、Sou
  function free0(E, S, T, i, j, cls, solo) {
    const s = glue(E, T.s.slice(i, j)), o = glue(E, T.o.slice(i, j)), u = T.pm[j] - T.pm[i], k = [].concat(...T.k.slice(i, j)), name = cls === 'NAME';
    if (name && !solo && S.name && plain(o) === S.name) return true;                 // 他自己写的名字，写成什么字都算
    if (name && !E.C && !solo && cjkName(o)) return true;
    if (name && ((solo || !/^\p{Lu}/u.test(T.o[i]) ? foreignName(o) : !E.C && NONAME.test(o)) || (!E.C && ((j - i > 2 && (solo || (!MIDNAME.test(fold(T.o[i + 1])) && !T.o.slice(i, j).every(w => /^\p{Lu}/u.test(w))))) || !/^[\p{Script=Latin}\p{M}'’ -]+$/u.test(o))))) return false;
    if (name && S.name && plain(o) === S.name) return true;                          // 他自己写的名字，怎么都算
    if (rude(E, T, i, j) || /\d/.test(o)) return false;
    for (let x = i; x < j - 1; x++) if (T.brk[x]) return false;                       // 中间停顿过，不是一个词
    if (cls === 'WORD') return u <= (E.C ? 8 : 2) && !(E.C ? NOTWORD[E.l].test(E.l === 'ja' ? T.rd.slice(headOf(T, i), j).join('') : s) : k.some(w => E.notword.has(w)));
    // 单子里的词先算单子。中文、日语的名字里可以带着国名的音（马里奥），正好是国名才不算
    const hit = c => found(E, T, S.L, c).some(f => f.i < j && f.j > i && !(cls === 'LANG' && f.how === 'f:nat') && (!name || !E.C || solo || (f.i === i && f.j === j)));
    if (['COUNTRY', 'LANG'].concat(name ? [] : [cls], NAMED[cls] || []).some(hit)) return false;
    if (!E.C && NAMED[cls] && capital(T, i, j)) return !['DAY', 'MONTH', 'THING', 'PLACE'].some(hit) && !namesIn(E, sub(T, i, j), S.names || NOSET2).length; if (!E.C && j - i > 3) return false;
    if (solo && S.L.all.has(E.l === 'ja' ? E.mod._.fold(T.rd.slice(i, j).join('')) : k.join(' '))) return false;   // 苹果、红色
    if (name && !solo && things(E, S, T, i, j) && (E.C || o === o.toLowerCase())) return false;                   // 「りんごです」：是东西，不是名字
    if (E.l === 'es' && cls === 'COUNTRY' && /[aei]r$/.test(fold(o)) && !/^(madagascar|qatar|catar|niger|gibraltar)$/.test(fold(o))) return false;       // Voy a cenar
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
  // 识别把一个地名写成大写（I live in Palm Springs），句子里别的词是小写的：教过的词也可以在里面
  const NOSET2 = new Map(), capital = (T, i, j) => i > 0 && T.o.slice(i, j).every((w, x) => /^\p{Lu}/u.test(w) || (x && x < j - i - 1 && /^(de|del|la|las|los|of|the|y)$/.test(w))) && T.o.some((w, x) => x > 0 && (x < i || x >= j) && /^\p{Ll}/u.test(w));
  const things = (E, S, T, i, j) => UNION.THING.some(c => found(E, T, S.L, c).some(f => f.i === i && f.j === j));
  const MIDNAME = /^(an|de|del|la|las|los|da|do|dos|di|van|von|el|al|le)$/;         // 名字当中的小词：Van An、de la Cruz
  // Brazilian / brasileño：从国名变出来的，不是名字
  const folk = (E, S, w) => (E.l === 'en' ? /(an|ian|ese|ish)$/ : /(an[oa]|eñ[oa]|en[oa]|es|esa|ense)$/).test(w) && [...S.L.geo].some(c => c.length > 3 && w !== c && w.slice(0, Math.min(5, c.length)) === c.slice(0, 5));
  const within = (P, s) => { for (const p of P) if (p.length >= 4 && s.includes(p)) return true; return false; };
  const plain = s => Array.from(fold(String(s).normalize('NFKC')).replace(/[^\p{L}\p{N}]/gu, '')).map(toHira).join('');

  // 在这儿切开会不会把一个数切成两半（三|十）
  const CNUM = /^[\d一二两兩三四五六七八九十百千万萬零〇]+$/, UNIT = /^[一二三四五六七八九]$/, cutNum = (T, x) => x > 0 && x < T.n && !T.brk[x - 1] && CNUM.test(T.o[x - 1]) && CNUM.test(T.o[x]) && !(UNIT.test(T.o[x - 1]) && UNIT.test(T.o[x])) && !(T.o[x - 1] === '十' && T.o[x] === '十');   // 「四五」「十十」不是一个数
  // 一条说法在这句话里能对上哪几段：[{ i, j, score, marks, slots, name: [a,b], P }]。lo = 最低几分才留
  function spans(E, S, P, T, lo, strict, all) {                                          // all：只要一头到尾的那一段
    const out = [], best = new Map(), n = T.n, keep = (i, j, r, fills) => {
      if (r.score < lo || (E.C && (cutNum(T, i) || cutNum(T, j)))) return; const k = i * 1000 + j, o = best.get(k); if (o && o.score >= r.score) return;
      const slots = {}; let name = null, fi = 0; P.parts.forEach(p => { if (!p.cls) return; const f = fills[fi++]; if (p.cls === 'NAME') { slots.NAME = true; name = [f.i, f.j]; } else slots[p.key] = f.id || '?'; });
      const x = { i, j, score: r.score, marks: r.marks, extra: r.extra, verb: r.verb, who: r.who, slots, name, P, fills }; best.set(k, x); if (o) out[out.indexOf(o)] = x; else out.push(x);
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
    // 同一个东西不填两遍（妈妈和妈妈）；数带着不同的量词可以（12時12分、5月5日）
    const go = (x, at, i0, fills, pen, open) => {
      if (left <= 0) return;
      if (x === parts.length) { if (at > i0 && tailOk(at) && (!all || at === n)) { left--; keep(i0, at, rate(E, P, T, i0, at, fills, pen), fills); } return; }
      const p = parts[x];
      if (!p.cls) { litEnds(p, at, open).forEach(e => go(x + 1, e, i0, fills, pen)); return; }
      if (NAMED[p.cls] && !p.form) NAMED[p.cls].forEach(c => found(E, T, S.L, c).forEach(f => { if (f.i === at) go(x + 1, f.j, i0, fills.concat({ i: f.i, j: f.j, id: c === 'ISLE' ? f.id : '', how: 't', o: PH[p.cls] ? undefined : f.o, cls: p.cls }), pen); }));
      if (!OPENCLS[p.cls]) found(E, T, S.L, p.cls).forEach(f => { if (f.i !== at || (f.how === 'f:nat') !== (p.form === 'nat') || (/^one(amt|f|m)$/.test(p.form || '') && f.id !== 'n.1') || fills.some(g => g.id === f.id && g.cls === p.cls && !(p.cls === 'N' && (E.l === 'zh' || (p.form && g.how !== f.how))))) return; go(x + 1, f.j, i0, fills.concat({ i: f.i, j: f.j, id: f.id, how: f.how, o: f.o, cls: p.cls }), pen); });
      if (p.form === 'nat') { const w = at < n && !strict ? fold(T.s[at]) : ''; if (w && NATX[E.l] && NATX[E.l].has(w)) go(x + 1, at + 1, i0, fills.concat({ i: at, j: at + 1, cls: p.cls }), pen); return; }
      if (OPENCLS[p.cls] || (LOOSE[p.cls] && !strict && S.open && P.m)) {
        const weak = LOOSE[p.cls] && (E.l === 'ja' ? !/から|じん|しゅっしん|はな|べんきょう/.test(flat(P.keys).join('')) : P.m < 2);
        const b4 = x ? parts[x - 1] : null, lastK = (at > i0 && T.k.slice(i0, at).filter(k => k.length).pop() || ['']).slice(-1)[0];
        if (b4 && !b4.cls && b4.m && !b4.k.slice(E.C ? -1 : -2).some(k => eqK(k, lastK))) return;
        for (let e = at + 1; e <= Math.min(n, at + MAXOPEN[E.l] + (!E.C && NAMED[p.cls] ? 1 : 0)); e++) if (free(E, S, T, at, e, p.cls, P.bare)) go(x + 1, e, i0, fills.concat({ i: at, j: e, cls: p.cls }), pen + (e - at) * .01 + (LOOSE[p.cls] ? (weak ? 20 : 3) : 0), true);
      }
    };
    for (let i = 0; i < (all ? 1 : n); i++) {
      const p0 = parts[0], f = parts[1]; if (!headOk(i)) continue;
      if (!p0.m && !OPENCLS[f.cls] && !found(E, T, S.L, f.cls).some(x => x.i === i || x.i === i + 1) && !(NAMED[f.cls] && NAMED[f.cls].some(c => found(E, T, S.L, c).some(x => x.i === i))) && !(LOOSE[f.cls] && !strict && P.m)) continue;
      go(0, i, i, [], P.bare && OPENCLS[f.cls] ? 25 : 0);
    }
    return out;
  }
  // 一两个词的短句，拼写差一点（hola / ola）也给打分模块看一眼
  const alike = (a, b) => a.some((x, i) => b[i] && (x[0] === b[i][0] || x.slice(-2) === b[i].slice(-2)));

  /* ==================== 一整句：照里面的回声切成几截，一截一截对 ==================== */
  // 「Hi, Mei! I'm Ravi.」= [hi 的各种说法] [名字 Mei] [im_x 的各种说法，名字是 Ravi]。每一截都要说到，次序不变；
  // 里面的国家、数字、东西、颜色要是这句里的那一个。切法只和内容有关，算一次存着
  const NOSET = new Set();
  function linesOf(E, own, a, who) {
    const key = [idOf(own), who, a.t].concat(a.uses.map(u => idOf(u))).join('|'); let L = E.lines.get(key); if (L) return L;
    return put(E.lines, key, cutLine(E, own, a, who), 400);
  }
  const inRun = (E, T, f) => { if (!T.run) { T.run = new Set(); const L = (T.f && T.f.N || []).concat(T.f && T.f.n || []); L.forEach(a => { const chain = [a]; for (let x = a; x;) { x = L.find(q => q.i === x.j && q.id !== x.id); if (x) chain.push(x); } if (chain.length > 2) chain.forEach(x => T.run.add(x.i)); }); } return T.run.has(f.i); };
  // 日语：「こんにちは」里的「に」不是二，数字只认写成数字、汉字的、「ふたつ」这种、或者前后都停顿的；中文的「一个」不算说了一
  const sureN = (E, T, f) => (E.l === 'ja' ? inRun(E, T, f) || T.s.slice(f.i, f.j).some(x => /[\d一二三四五六七八九十]/.test(x)) || /tsu/.test(f.how || '') || ((f.i === 0 || T.brk[f.i - 1]) && (f.j === T.n || T.brk[f.j - 1])) : E.l === 'zh' ? f.id !== 'n.1' && T.s.slice(f.i, f.j).every(x => /^[\d零〇一二两三四五六七八九十百]+$/.test(x)) : true);
  // 「我叫…」说成了「你叫…」：少了一个「我」、多了一个「你」
  function swapped(E, T, L) {
    const c = (t, b) => { let n = 0; for (let i = 0; i < t.n; i++) if (E.l !== 'ja' && people(E, t.k[i], [t.s[i] + (E.l === 'zh' && /^[你您]$/.test(t.s[i]) ? (t.s[i + 1] || '') : '')]) & b && !(E.l === 'en' && t.k[i][0] === 'you' && i && t.k[i - 1][0] === 'thank')) n++; return n; };
    // 「你也来吧」也收「来我家玩吧」：听到的就是那种说法，里面的「我」是它自己的
    if (E.l === 'zh') { if (!L.whos) { L.whos = []; L.cuts.forEach(q => q.forEach(p => (p.ways || []).forEach(w => { const t = w.P.t.replace(/[。，！？….!?\s]/g, ''); if (t.length > 3 && !/\{/.test(t) && people(E, [], [t]) && people(E, [], [t]) !== people(E, [], [L.T.s.slice(p.i, p.j).join('')])) L.whos.push(t); }))); } const raw = T.s.join(''); if (L.whos.some(t => raw.includes(t))) return false; }
    if (E.l === 'zh') { const f = t => (t.s.join('').replace(/你们?好/g, '').match(/我|[你您]/g) || []).map(x => (x === '我' ? '1' : '2')).join(''), a = f(L.T), b = f(T); if (a !== b && a.length === b.length && a[0] !== b[0] && a[a.length - 1] !== b[b.length - 1] && [...a].sort().join() === [...b].sort().join()) return true; }   // 我叫…你叫… 说成 你叫…我叫…
    const me = c(T, 1) - c(L.T, 1), you = c(T, 2) - c(L.T, 2), he = E.l === 'zh' ? c(T, 4) - c(L.T, 4) : 0; return (me < 0 && you > 0) || (me > 0 && you < 0) || (he > 0 && me + you < 0) || (he < 0 && me + you > 0);
  }
  function cutLine(E, own, a, who) {
    const K = listOf(E, own), S0 = { id: ++LEXN, L: K, open: false, known: NOSET, phrases: NOSET, name: '' }, holes = []; let s = '', last = 0, m; SLOT.lastIndex = 0;
    const count = x => toks(E, x, K.cut).n;
    while ((m = SLOT.exec(a.t))) {                                                        // 空格先放一个样子词，记住它在第几个
      s += a.t.slice(last, m.index); const i = count(s), w = m[1] === 'WHO' ? who : PH[m[1]] && PH[m[1]][E.l][0]; if (!w) return null;
      s += w; holes.push({ cls: m[1], all: m[0], i, j: count(s) }); last = m.index + m[0].length;
    }
    s += a.t.slice(last); const T = heardOf(E, S0, s), n = T.n; if (!n) return null;
    const hole = f => holes.find(h => h.i <= f.i && h.j >= f.j), say = (i, j) => glue(E, T.o.slice(i, j));
    // 每个回声在哪儿（不把「英国」「大卫」切开）
    const whole = []; Object.keys(K.cls).forEach(c => { if (c !== 'word') found(E, T, K, c).forEach(f => { if (f.j - f.i > 1) whole.push(f); }); }); const names = castOf(E, own); for (let i = 0; i < n; i++) for (let j = i + 2; j <= Math.min(n, i + 6); j++) if (names.has(spanKey(E, T, i, j))) whole.push({ i, j });
    const stops = t => t.replace(/[\s、。，！？!?,.;；¡¿]+$/, '').split(/[、。，！？!?,.;；]+/).length - 1, over = x => { let b = 0; for (let q = x.i; q < x.j - 1; q++) if (T.brk[q]) b++; return b > stops(x.P.t); };   // 「哪个？黄色的」中间停了，不是「那个黄色的」
    const apart = x => over(x) || whole.some(f => (x.i > f.i && x.i < f.j) || (x.j > f.i && x.j < f.j)), cand = []; a.uses.forEach(it => { if (it.set) return; ways(it, E.l).concat(more(E.l, it)).forEach(t => { const P = pattern(E, t, who); if (P.bare && OPENCLS[P.parts[1].cls]) return; spans(E, S0, P, T, 99.9, true).forEach(x => { if (x.extra || T.pm[x.j] - T.pm[x.i] < 1 || apart(x) || cand.some(c => c.it === it && c.i === x.i && c.j === x.j)) return; cand.push({ it, i: x.i, j: x.j, P, fills: x.fills }); }); }); });
    a.uses.filter(it => it.set).forEach(it => ways(it).forEach(t => spans(E, S0, pattern(E, t, who), T, 99.9, true).forEach(x => cand.push({ it, i: x.i, j: x.j, P: x.P, fills: [] }))));
    // 用哪几处盖住整句：没盖到的字最少，其次截数最少；别的切法也各留一份（最多 6 种）
    const none = { c: 0, way: [] }, B = new Array(n + 1), A = new Array(n + 1); B[n] = none; A[0] = none;
    for (let i = n - 1; i >= 0; i--) { B[i] = { c: B[i + 1].c + 10 * Math.max(.1, T.k[i].length), way: B[i + 1].way }; cand.forEach(x => { if (x.i === i && B[x.j].c + 1 < B[i].c) B[i] = { c: B[x.j].c + 1, way: [x].concat(B[x.j].way) }; }); }
    for (let j = 1; j <= n; j++) { A[j] = { c: A[j - 1].c + 10 * Math.max(.1, T.k[j - 1].length), way: A[j - 1].way }; cand.forEach(x => { if (x.j === j && A[x.i].c + 1 < A[j].c) A[j] = { c: A[x.i].c + 1, way: A[x.i].way.concat(x) }; }); }
    const all = [B[0]].concat(cand.map(x => ({ c: A[x.i].c + 1 + B[x.j].c, way: A[x.i].way.concat(x, B[x.j].way) }))).sort((x, y) => x.c - y.c), seen = new Set(), cuts = [];
    all.forEach(({ way }) => { const k = way.map(x => x.i + '-' + x.j).join(); if (seen.has(k) || cuts.length >= 6) return; seen.add(k); cuts.push(way); });
    const vals = {}, classes = Object.keys(K.cls).filter(c => c !== 'name' && c !== 'who' && c !== 'word');
    classes.forEach(c => found(E, T, K, c).forEach(f => { if (!hole(f) && (c !== 'n' || f.id === 'n.1' || sureN(E, T, f))) (vals[c] = vals[c] || new Set()).add(f.id); }));
    const parts = cuts.map(way => partsOf(E, own, K, T, way, hole, say, classes, cand, names, who)).filter(p => p.length);
    const keys = []; for (let i = 0; i < n; i++) keys.push(...T.k[i]);
    const wayT = [].concat(...parts.map(c => [].concat(...c.map(p => (p.ways || []).map(w => w.P.t))))).concat(s);
    // 「I'd like water and two bags」：这句用的回声里，空格前头的那几个词可以放在整句前面
    const lead = new Set(); if (E.l !== 'ja') a.uses.forEach(it => { if (!it.set) ways(it).forEach(t => { const m = /^([^{]+)\{(?:THING|N)/.exec(t); if (m && /[^\s¿¡]/.test(m[1]) && !a.t.startsWith(m[1])) lead.add(m[1].replace(/一$/, '').trim() + (/[?？]$/.test(t) ? '?' : '')); }); });
    return { T, t: a.t, seg: a.seg, gap: holes, polar: polar(E, s), pair: inPair(E, s), pairs: inPair(E, s).concat(inPair(E, wayT.join(' | ')).filter(m => !strict(E, m))), who2: E.C ? null : { t: lowWords(s), all: new Set([].concat(...wayT.map(lowWords))), me: lineWho(E, [s]), any: lineWho(E, wayT) }, cuts: parts, vals, holes: holes.map(h => h.cls.toLowerCase()), names: namesIn(E, T, names), m: keys.length, ids: a.uses.map(u => u.id), uses: a.uses, words: new Set([].concat(...parts.map(c => [].concat(...c.map(p => [].concat(...(p.ways || []).map(w => (E.C ? Array.from(w.P.t) : w.P.keys)))))))), lead: [...lead].filter(Boolean).map(t => pattern(E, t, who)) };
  }
  // 单子里的人名：读音 → 人名编号（岛民的、学的人的）
  function castOf(E, own) {
    if (!own) return new Map(); if (E.cast && E.cast.own === own) return E.cast.map; const map = new Map();
    ['name', 'who'].forEach(c => Object.entries(own[c] || {}).forEach(([id, v]) => [v.t].concat(v.ok || []).forEach(t => { const k = wordKey(E, txt(t)); if (k && !map.has(k)) map.set(k, id.split('.')[1]); }))); E.cast = { own, map }; return map;
  }
  function namesIn(E, T, names) { const out = []; for (let i = 0; i < T.n; i++) for (let j = Math.min(T.n, i + 3); j > i; j--) { const id = names.get(spanKey(E, T, i, j)); if (id) { out.push(id); i = j - 1; break; } } return out; }
  const VOC = /^(さん|さんは|は|、|ちゃん|くん)$/;
  // 日语、中文按音找会撞上不相干的（ごめん 里的 ご = 5，今天 ≈ 甜）：字也对得上的才算
  const asIs = (E, q, f) => !E.C || ((!/^n\./.test(f.id) || /[\d一二两三四五六七八九十百千]/.test(q.o.slice(f.i, f.j).join(''))) && (h => [f.o.t].concat(f.o.ok || [], Object.values(f.o.f || {})).some(v => plain(txt(v)) === h || (rdg(v) && plain(rdg(v)) === h)) || (f.o.r && plain(f.o.r) === h))(plain(q.o.slice(f.i, f.j).join(''))));
  function partsOf(E, own, K, T, way, hole, say, classes, cand, names, who) {
    const out = [], mk = (t, need, pen, form) => ({ P: pattern(E, t, who), need, pen, form });
    const exact = f => { const v = /^f:/.test(f.how) ? f.o.f && f.o.f[f.how.slice(2)] : f.how === 't' ? f.o.t : ''; return v && plain(txt(v)) === plain(say(f.i, f.j)) ? 1 : 0; };   // 「两个」的「两」认 f:m，不认「二」
    const lit = (i0, j0) => {                                                             // 回声当中的字：在停顿的地方分开
      for (let i = i0; i < j0;) {
        let j = i + 1; while (j < j0 && !T.brk[j - 1]) j++;
        let e = j; while (E.l === 'ja' && e > i + 1 && VOC.test(T.rd[e - 1])) e--;
        const nm = names.get(spanKey(E, T, i, e)), h = hole({ i, j: e });
        if (nm || (h && h.cls === 'NAME')) { out.push({ name: nm || '?', opt: !!nm && (i === 0 || T.brk[i - 1]), m: T.pm[j] - T.pm[i], say: say(i, j), i, j }); i = j; continue; }
        let t = '', need = {}, k = i; const used = {}, form = {};
        while (k < j) {
          const hs = classes.flatMap(c => found(E, T, K, c).filter(f => f.i === k && f.j <= j && !/^fuse/.test(f.how) && (c !== 'n' || f.id === 'n.1' || sureN(E, T, f))).map(f => [c, f])).sort((x, y) => y[1].j - x[1].j || exact(y[1]) - exact(x[1]))[0], sp = E.C || !t ? '' : ' ';
          if (hs) { const [c, f] = hs, C = UNION.THING.includes(c) ? 'THING' : c.toUpperCase(), d = (used[C] = (used[C] || 0) + 1), q = /^f:/.test(f.how) ? ':' + f.how.slice(2) : ''; t += sp + '{' + C + (d > 1 ? d : '') + q + '}'; if (!hole(f)) { need[C + (d > 1 ? d : '')] = f.id; form[C] = f.how; } k = f.j; } else { t += sp + T.o[k]; k++; }
        }
        const units = T.pm[j] - T.pm[i]; out.push({ ways: [mk(t, need, 0, form)], m: units, opt: units <= 1 && !Object.keys(need).length && !T.k.slice(i, j).some(x => x.some(isNo)) && !(E.C && saysNo(E, T.k[i], T.s[i])), say: say(i, j), i, j, skip: NOSET }); i = j;
      }
    };
    const vals = (q, i, j) => classes.flatMap(c => c === 'word' ? [] : found(E, q, K, c).filter(f => f.id && f.i >= i && f.j <= j && !/^fuse/.test(f.how) && f.id !== 'n.1' && asIs(E, q, f)).map(f => ({ id: f.id, c, i: f.i, j: f.j, t: q.o.slice(f.i, f.j).join('') })));
    // 写死的说法里换成了别的地方、别的车：不是同一个意思（空格句：多出台词没有的就不收；别的：两边同一类、不一样才不收）。日语、中文只看空格句，同一处还能认成台词里有的（仕事をして = 働いて）不算
    const mine = new Set(vals(T, 0, T.n).map(f => f.id)), inW = new Map(), valsOf = w => { let a = inW.get(w); if (!a) { const q = toks(E, w, K.cut); inW.set(w, a = vals(q, 0, q.n).filter((f, k, A) => !A.some(g => g.i <= f.i && g.j >= f.j && g.j - g.i > f.j - f.i))); } return a; }, lap = (f, g) => g.i < f.j && f.i < g.j, slotted = it => /\{(?!NAME|WHO)/.test(it.t), whole0 = say(0, T.n);
    const kin2 = f => { for (let i = 0; i + 1 < f.t.length; i++) if (whole0.includes(f.t.slice(i, i + 2))) return E.l === 'zh'; return false; };   // 见了一个朋友 / 跟朋友见面：说的是同一个人
    const plainCut = (x, it, t) => E.C && /\{/.test(it.t) && !/\{/.test(t) && !vals(T, x.i, x.j).length;   // 台词自己就是笼统的那种说法（話を聞かせてください / 旅行の話を…）：最多差一点
    const otherVal = (w, x, it, t) => { const a = valsOf(w); if (E.C) return /\{/.test(it.t) && !plainCut(x, it, t) && a.some(f => !mine.has(f.id) && !/week/.test(f.id) && (slotted(it) || !kin2(f)) && !a.some(g => mine.has(g.id) && lap(f, g))); const A = new Set(a.map(f => f.id)), b = vals(T, x.i, x.j), frame = /\{/.test(it.t); return a.some(f => !mine.has(f.id) && b.some(g => !A.has(g.id) && !/week/.test(g.id + f.id) && (frame || f.c === g.c))); };
    // 台词里写死的东西，这种说法没提（晩ごはんを食べました / おいしいものを食べました）：差一点
    const dropVal = (w, x, it) => { if (!E.C || !slotted(it)) return false; const a = valsOf(w), A = new Set(a.map(f => f.id)), b = vals(T, x.i, x.j); return b.some(f => !A.has(f.id) && !b.some(g => A.has(g.id) && lap(f, g))); };
    const no0 = t => /\b(not|no)\b|n't|[没不]|ない|ません/i.test(t), lineP = inPair(E, whole0), pairOff = (w, x) => { const s = say(x.i, x.j), a = inPair(E, w.replace(SLOT, ' ')), b = a.length ? inPair(E, s) : NONE; return a.length > 0 && (otherPair(a, b, b) || otherPair(a, lineP, lineP)) && no0(w) === no0(s); };
    let at = 0; way.forEach(x => {
      lit(at, x.i); const ws = [], seen = new Set(), ids = new Set();
      cand.filter(c => c.i === x.i && c.j === x.j).forEach(c => {
        ids.add(c.it.id); const own1 = c.fills.filter(f => f.id && !hole(f)), txts = c.fills.filter(f => !f.id && !hole(f));
        (c.it.set ? ways(c.it, E.l) : ways(c.it, E.l).concat(more(E.l, c.it))).forEach(w => {
          if (cand.some(d => d.it === c.it && twin(E, d.P.t, w))) return;
          const need = {}, form = {}, got = new Set(); let bad = false;
          let nm = '', loose = 0; const t = w.replace(SLOT, (all, cls, d) => {
            const f = c.fills.filter(q => q.cls === cls)[d ? +d - 1 : 0]; if (!f) { if (cls === 'NAME' || cls === 'N' || d) bad = true; loose = 14; return all; }
            got.add(f); if (hole(f)) return all; if (f.id) { need[cls + d] = f.id; form[cls] = f.how; return all; } if (cls === 'NAME') nm = names.get(spanKey(E, T, f.i, f.j)) || '?'; return say(f.i, f.j);
          });
          if (bad || seen.has(t)) return; seen.add(t); if (c.P.t !== w && pairOff(w, x)) return; if (c.P.t !== w && !/\{/.test(w) && otherVal(w, x, c.it, c.P.t)) return; const pen = loose + 14 * own1.concat(txts).filter(f => !got.has(f)).length + (/^[¿¡]?\{[^}]*\}[.!?。！？]?$/.test(w) ? 14 : 0);   // 少说了里面的东西、只剩一个词：差一点
          if (pen >= 28) return; const fixed = !/\{/.test(w), less = !E.C ? false : txts.some(f => !got.has(f)) || own1.some(f => !got.has(f) && !(fixed && valsOf(w).some(g => g.id === f.id))) || (fixed && c.P.t !== w && !/\{/.test(c.P.t) && (dropVal(w, x, c.it) || (plainCut(x, c.it, c.P.t) && valsOf(w).some(f => !mine.has(f.id) && !kin2(f))))); ws.push(Object.assign(mk(t, need, pen, form), { less })); if (nm) ws.push(Object.assign(mk(w, need, pen, form), { nm, less }));                                        // 别人的名字常常听错：别的名字不行，没见过的字算差一点
        });
      });
      out.push({ ways: ws, m: T.pm[x.j] - T.pm[x.i], say: say(x.i, x.j), i: x.i, j: x.j, skip: ids }); at = x.j;
    });
    lit(at, T.n); return out;
  }
  // 听到的话和这一句对：返回 { score, parts: [[从哪、到哪、几分]…], slots }，对不上是 null
  function fitLine(E, S, T, L, steps, peel) {
    let top = null; const n = T.n, memo = new Map();
    const test = w => { if (memo.has(w)) return memo.get(w); const r = spans(E, S, w.P, T, 55, false).filter(x => !notBe(E, T, x) && !(E.l === 'es' && esPerX(T, x)) && Object.keys(w.need).every(k => x.slots[k] === w.need[k])).map(x => { let pen = w.pen; if (w.nm) { const id = x.name && S.names.get(spanKey(E, T, x.name[0], x.name[1])); if (id !== w.nm) pen += id || !x.name ? 99 : 16; } if (!E.C && x.fills.some(f => f.id && w.form[f.cls] && /^f:/.test(w.form[f.cls]) && /^f:/.test(f.how) && f.how !== w.form[f.cls] && f.how !== 'f:' + (w.P.parts.find(p => p.cls === f.cls) || {}).form)) pen += 10; return Object.assign({}, x, { score: x.score - pen, need: w.need, nm: w.nm, less: w.less }); }).filter(x => x.score >= NEAR - 5); memo.set(w, r); return r; };
    L.cuts.forEach(parts => {
      // best[k][i]：前 k 截说完，停在第 i 个字
      let cur = new Array(n + 1).fill(null); cur[0] = { c: 0, got: [], sum: 0, m: 0, low: 100, cap: 100, slots: {}, name: [] };
      const better = (A, i, v) => { if (!A[i] || v.c < A[i].c) A[i] = v; };
      const glide = (A, edge) => { for (let i = 0; i < n; i++) if (A[i]) steps[i].forEach(e => { if (!e.x || edge) better(A, e.to, Object.assign({}, A[i], { c: A[i].c + e.cost + (e.x ? .5 : 0), also: e.x ? (A[i].also || []).concat(e.x.a.id) : A[i].also })); }); };
      glide(cur, true); (L.lead || []).forEach(P => spans(E, S, P, T, 99.9, true).forEach(x => { if (cur[x.i] && x.j < n) better(cur, x.j, Object.assign({}, cur[x.i], { c: cur[x.i].c + .3 })); }));
      parts.forEach((p, k) => {
        const nx = new Array(n + 1).fill(null), go = (i, j, score, x, cap) => { const b = cur[i]; better(nx, j, Object.assign({}, b, { c: b.c + (100 - score) * .05 * Math.max(1, p.m) + .01 * (x && x.extra || 0), got: b.got.concat([[p.i, p.j, score]]), sum: b.sum + score * p.m, m: b.m + p.m, low: Math.min(b.low, score), cap: Math.min(b.cap, cap || 100), slots: x ? Object.keys(x.slots).reduce((o, q) => { if (q !== 'NAME' ? !(x.need && x.need[q]) : x.P.t.includes('{NAME') && !x.nm) o[q] = x.slots[q]; return o; }, Object.assign({}, b.slots)) : b.slots, name: x && x.name && x.P.t.includes('{NAME') ? b.name.concat([x.name]) : b.name })); };
        if (p.name) for (let i = 0; i < n; i++) { if (!cur[i]) continue; for (let j = i + 1; j <= Math.min(n, i + (E.C ? 8 : 3)); j++) { let e = j; while (E.l === 'ja' && e > i + 1 && VOC.test(T.rd[e - 1])) e--; const id = S.names.get(spanKey(E, T, i, e)); if (p.name !== '?' && id) { if (id === p.name) go(i, j, 100); continue; } if (free(E, S, T, i, e, 'NAME', false)) go(i, j, p.name === '?' ? 100 - (j - i) * .1 : 80 - (j - i), p.name === '?' ? { slots: { NAME: true }, name: [i, e], P: { t: '{NAME' } } : null); } }
        else { const M1 = []; p.ways.forEach(w => test(w).forEach(x => { if (!cur[x.i]) return; const q = M1.find(y => y.i === x.i && y.j === x.j); if (!q) M1.push(x); else if (x.score > q.score) Object.assign(q, x); })); M1.forEach(x => { if (x.score > 99.5 || !beatOf(E, S, T, x, peel, p.skip)) go(x.i, x.j, x.score, x, x.less ? 84 : 0); }); }
        if (p.opt) for (let i = 0; i <= n; i++) if (cur[i]) better(nx, i, Object.assign({}, cur[i], { c: cur[i].c + (p.name ? 1.2 : 1.6), got: cur[i].got.concat([[p.i, p.j, 0]]), cap: Math.min(cur[i].cap, 84) }));
        glide(nx, k === parts.length - 1); cur = nx;
      });
      const e = cur[n]; if (!e || !e.m) return; const score = Math.round(Math.min(e.sum / e.m, e.low + 15, e.cap) * 10) / 10 - (e.also ? .1 : 0); if (!top || score > top.score || (score === top.score && e.c < top.c)) top = Object.assign(e, { score });
    });
    return top;
  }
  // 老办法（整句一起打分）说「差一点」的，再看一眼：里面的国家、数字换了，少了一整截，或者说了这句里没有的回声，就不算
  // 说了这句里没有的国家、数字、东西；一串数数乱了次序、少了一个
  // 叫了别人的名字（谢谢你，山姆 → 谢谢你，萨拉）：最多差一点。句子里有「我叫…」的不管，他说的是自己的名字
  function otherName(E, S, T, L) {
    if (L.open === undefined) L.open = L.holes.includes('name') || L.uses.some(it => ways(it).some(t => /\{NAME\}/.test(t)));
    return !L.open && L.names.length > 0 && namesIn(E, T, S.names).some(x => !L.names.includes(x));
  }
  function foreign(E, S, T, L) {
    if (L.pair.length && otherPair(T.pair || (T.pair = inPair(E, glue(E, T.s))), L.pair, L.pairs)) return true;
    if (L.who2 && otherWho(E, T, L.who2)) return true;
    if (L.polar.size) { const said = T.polar || (T.polar = polar(E, glue(E, T.s))); if (otherPolar(said, L.polar) || (E.l === 'es' && [...said].some(q => /^.(se|puedo) \w+r$/.test(q) && !L.polar.has(q) && [...L.polar].some(w => /r$/.test(w) && w.split(' ')[0] === q.split(' ')[0] && !said.has(w))))) return true; }
    for (const c of Object.keys(S.L.cls)) {
      if (c === 'name' || c === 'who' || c === 'word' || L.holes.includes(c) || (UNION.THING.includes(c) && L.holes.includes('thing')) || (c === 'n' && !L.vals.n && !E.C)) continue;
      const natOk = c === 'lang' && (L.holes.includes('country') || L.vals.country) ? found(E, T, S.L, 'country').filter(g => g.how === 'f:nat' && (L.holes.includes('country') || L.vals.country.has(g.id))) : null;
      if (found(E, T, S.L, c).some(f => !(L.vals[c] && L.vals[c].has(f.id)) && !(natOk && natOk.some(g => g.i <= f.i && g.j >= f.j)) && (c !== 'n' || (sureN(E, T, f) && !(f.id === 'n.30' && !E.C && CLOCK[E.l][0].test(fold(L.T.s.join(' ')))))) && !(E.C ? T.s.slice(f.i, f.j).every(x => Array.from(x).every(q => L.words.has(q))) : T.k.slice(f.i, f.j).every(k => k.every(q => L.words.has(q)))))) return true;
    }
    // 九点 和 酒店 同音：台词里只有「九点」，又多说了一个「酒店」
    if (E.C) for (const c of Object.keys(L.vals)) { if (c === 'n' || c === 'word' || L.holes.includes(c)) continue; const h = found(E, T, S.L, c).filter(f => L.vals[c].has(f.id) && asIs(E, T, f) && !T.s.slice(f.i, f.j).every(x => Array.from(x).every(q => L.words.has(q)))); if (h.length) { const w = found(E, L.T, S.L, c), at = (F, id) => new Set(F.filter(f => f.id === id).map(f => f.i)).size; if (h.some(f => !w.some(g => g.id === f.id && asIs(E, L.T, g)) && at(found(E, T, S.L, c), f.id) > at(w, f.id))) return true; } }
    if (!L.vals.n || L.vals.n.size < 3 || L.holes.includes('n')) return false;
    const run = t => [...new Set(found(E, t, S.L, 'n').filter((f, q, F) => (f.id === 'n.1' || sureN(E, t, f)) && !F.some(g => g.i <= f.i && g.j >= f.j && g.j - g.i > f.j - f.i)).sort((a, b) => a.i - b.i).map(f => f.id))].join(); return run(T) !== run(L.T);
  }
  // 句子里写着的是七点半，说成七点（或者反过来）；星期、月份在单子里是一组一组的，同一组里换了一个也是换了
  const HALF = { zh: /点半/g, ja: /じはん/g }, dayKey = (E, t, f) => (E.l === 'zh' ? t.s.slice(f.i, f.j).join('').slice(-1).replace('日', '天') : [].concat(...t.k.slice(f.i, f.j)).join(''));
  // 「不、没、别」「ません、ない」多了一个、少了一个，意思就反了（不好意思、没关系、すみません 这些不算；会不会 不算）
  const negs = (E, s) => (E.l === 'zh' ? cntOf(s.replace(/不好意思|不客气|没关系|没有关系|没事|没问题|(.)不\1/g, ''), /[不没别]/g) : cntOf(s.replace(/(?<!ま)[すし][みい]ません|問題ありません|危ない|あぶない|少ない|申し訳ありません|かもしれません|ませんか|ないと|なければ|なきゃ/g, ''), /ません|ない(?!で)|じゃない/g));
  // 后面紧跟着「…ません」（病院で|働いていません）、前面紧贴着「不、别」（不|坐五路车）
  const turnedNo = (E, T, ra, m) => E.l === 'ja' && !m.P.no && (E.l === 'zh' ? m.i > 0 && !T.brk[m.i - 1] && /^[不别没]$/.test(T.s[m.i - 1]) : ra.some(x => !x.a.acc && x.i >= m.j && !x.P.q && /ません$|ないです$/.test(T.s.slice(x.i, x.j).join('')) && !/[すし]みません/.test(T.s.slice(x.i, x.j).join('')) && !T.brk[x.i - 1]));
  // 英语、西语：星期、月份看是不是同一个词（Monday / Tuesday 在单子里是一个编号）；几点半、一刻、一点（一次）也要一样
  const dayWord = (E, S, t, c) => new Set(found(E, t, S.L, c).map(f => fold(t.s.slice(f.i, f.j).join(' ')).replace(/^(el|la|los|las|the) /, '').slice(0, 3).replace('set', 'sep')));
  const CLOCK = { en: [/\bhalf\b/, /\bquarter\b/], es: [/\bmedia\b/, /\bcuarto\b/, /\bla (una|1)\b|\b(una|1) vez\b/] }, clockN = [['n.30'], ['n.15', 'n.45'], ['n.1']];
  // 前面紧贴着一个教过的「不坐、别坐」：不坐五路车 不是「五路车」。回一句「不是、没有、不用了」再接着说的不算
  const NOREPLY = /^(不|不是|没有|不要|不用|不用了|不要了|没事|没事了|没关系|不好意思|不客气|不对|不行|不知道|没问题|没错|不错|别担心|别客气|别着急|别急)$/;
  const noBefore = (E, T, ra, m) => E.l === 'zh' && m.i > 0 && !T.brk[m.i - 1] && ra.some(x => !x.a.acc && x.j === m.i && /^[不别没]/.test(T.s.slice(x.i, x.j).join('')) && !NOREPLY.test(T.s.slice(x.i, x.j).join('')));
  function otherWhen2(E, S, T, L) {
    for (const c of ['day', 'month']) if (L.vals[c] && !L.holes.includes(c)) { const have = dayWord(E, S, L.T, c); const got = dayWord(E, S, T, c), both = (have.has('wee') || have.has('fin')) && (got.has('sat') || got.has('sab')) && (got.has('sun') || got.has('dom')); for (const w of got) if (!have.has(w) && !(both && /^(sat|sab|sun|dom)$/.test(w))) return true; const sq = t => found(E, t, S.L, c).slice().sort((x, y) => x.i - y.i).map(f => f.id), A = sq(L.T), B = sq(T); if (new Set(A).size > 1 && A.length === B.length && A.join() !== B.join()) return true; }   // 这个周末 = 星期六和星期天
    if (!L.vals.n || L.holes.includes('n')) return false; const s = t => fold(t.s.join(' ')), ids = t => new Set(found(E, t, S.L, 'n').map(f => f.id)), h = s(T), l = s(L.T), hi = ids(T), li = ids(L.T);
    return CLOCK[E.l].some((re, i) => { const a = re.test(h), b = re.test(l), same = x => clockN[i].some(k => x.has(k)); return (a && !b && !same(li)) || (b && !a && !same(hi) && !(i === 2 && /\bvez\b/.test(h))); });
  }
  const txtOf = (t, p) => t.s.slice(p.i, p.j).join('');
  function otherWhen(E, S, T, L) {
    if (!E.C) return otherWhen2(E, S, T, L); const hs = t => cntOf((E.l === 'ja' ? t.rd : t.s).join(''), HALF[E.l]); if (hs(T) !== hs(L.T)) return true;
    const flatS = t => t.s.join(''), txtT = flatS(T), txtL = flatS(L.T); if (E.l === 'ja') {                                                 // 「道に迷いました」也收「道がわかりません」：听到的就是那种说法，多出来的一个「ません」是它自己的
      const a = negs(E, txtT), b = negs(E, txtL); if (a !== b) { if (!L.nos) { L.nos = []; L.cuts.forEach(c => c.forEach(p => (p.ways || []).forEach(w => { const d = negs(E, w.P.t) - negs(E, txtOf(L.T, p)), t = w.P.t.replace(/[。、！？….!?\s]/g, ''); if (d && !/\{/.test(t)) L.nos.push([t, d]); }))); } if (!L.nos.some(q => q[1] === a - b && txtT.includes(q[0]))) return true; }
    }
    if (E.l === 'zh' ? zhPlace(txtL, txtT) : jaPlace(txtL, txtT)) return true;
    const nums = s => (s.match(E.l === 'zh' ? /[一二两三四五六七八九十百]+(?=[点月号分岁块路位张晚次])/g : /(\d+|[一二三四五六七八九十百]+)(?=[時月日分人名番回枚泊歳号])/g) || []).map(x => (/\d/.test(x) ? +x : kan(x.replace('两', '二')))), cutN = t => t.s.map((w, i) => w + (t.brk[i] && i < t.n - 1 ? '、' : '')).join(''), nl = nums(txtL).concat(nums(cutN(L.T))); if (!L.holes.includes('n') && nl.length && nums(cutN(T)).some(x => x && !nl.includes(x))) return true;
    return ['day', 'month'].some(c => { if (L.holes.includes(c)) return false; const of = t => found(E, t, S.L, c).map(f => dayKey(E, t, f)), have = of(L.T), got = of(T), num = (a, k) => a.filter(q => q === k).length; return have.length > 0 && (got.some(k => !have.includes(k)) || (have.some(k => !got.includes(k)) && got.some(k => num(got, k) > num(have, k)))); });   // 星期五…星期六… 说成两个星期五
  }
  function notLine(E, S, T, L, peel) {
    if (foreign(E, S, T, L) || swapped(E, T, L)) return true; const bits = t => people(E, [].concat(...t.k), t.s); if (L.who === undefined) L.who = L.cuts.reduce((b, c) => c.reduce((d, p) => (p.ways || []).reduce((e, w) => e | w.P.who, d), b), bits(L.T)); if (bits(T) & ~(L.who & 2 ? L.who | 4 : L.who)) return true;
    const nm = namesIn(E, T, S.names); if (nm.length && nm.some((x, k) => L.names.length > k && L.names[k] !== x && L.names.includes(x))) return true;
    const ks = [].concat(...T.k), miss = L.cuts[0].some(p => { if (p.opt || p.name) return false; const mine = [].concat(...L.T.k.slice(p.i, p.j)); if (lcs(mine, ks) > mine.length * (mine.length < 4 ? .5 : .6)) return false; const gone = E.C ? NONE : mine.filter(k => !ks.includes(k)); return !(gone.length === 1 && gone[0].length > 3 && ks.some(k => k.length > 3 && !L.T.k.some(q => q.includes(k)) && lev(k, gone[0]) === 1)); }); if (miss) return true;   // 一句里只有一个字母听岔了（shop / stop），不算少说了一截
    if (!L.has) L.has = new Set(); return peel.some(x => { const id = x.a.id; if (!id || S.tone.has(x.a) || L.ids.includes(id) || x.score < 95 || x.P.bare || (x.i === 0 && x.j === T.n)) return false; if (L.has.has(id)) return false; const ok = spans(E, S, x.P, L.T, 90, true).length > 0; if (ok) L.has.add(id); return !ok; });
  }

  /* ==================== 一组说法 + 对手（按内容存着） ==================== */
  // w 里和本来的说法同一个音的（a tail 的 a tale）不用另收：收了，a table 就只差它一个字母
  // 「{N} 晚」说的是一：one night、una noche。句子写的是复数，数真的是一的时候也收单数的说法（{N:oneamt} 这种空格只填得进 1）
  const SINGLE = { en: { dollars: 'dollar', nights: 'night', minutes: 'minute', years: 'year' }, es: { monedas: 'moneda', noches: 'noche', minutos: 'minuto', minutitos: 'minutito', 'años': 'año', veces: 'vez', porciones: 'porción', 'órdenes': 'orden', boletos: 'boleto', personas: 'persona' } }, singles = new WeakMap();
  // 填好的句子：数是一，后面那个东西写单数（It's one dollars. → dollar.；Una veces al día. → Una vez）。twenty-one dollars、cincuenta y una monedas 照旧是复数。
  // 给一句或者一块一块的都行，还回来的样子和给的一样
  function singleOf(l, x) {
    const M = SINGLE[l]; if (!M || x == null) return x; const L = Array.isArray(x), q = (L ? x : [x]).map(t => String(t == null ? '' : t).match(/\p{L}+|[^\p{L}]+/gu) || []), W = []; let gap = '';
    q.forEach(ts => { ts.forEach((t, i) => { if (/^\p{L}/u.test(t)) { W.push({ ts, i, t: t.toLowerCase(), gap }); gap = ''; } else gap += t; }); gap += ' '; });
    W.forEach((w, i) => { const n = W[i + 1], b = W[i - 1]; if (!/^(one|una?)$/.test(w.t) || !n || !M[n.t] || /\S/.test(n.gap) || (b && (/-/.test(w.gap) || (!/\S/.test(w.gap) && /^(y|ciento|cientos|mil|and|hundred|thousand|(twen|thir|for|fif|six|seven|eigh|nine)ty)$/.test(b.t))))) return; n.ts[n.i] = M[n.t]; });
    return L ? q.map(ts => ts.join('')) : q[0].join('');
  }
  function oneOf(l, it) {
    const M = SINGLE[l]; if (!M || !it || typeof it !== 'object') return []; let r = singles.get(it); if (r) return r;
    r = [it.t].concat(it.ok || []).map(txt).filter(t => /\{N:(amt|f|m)\} /.test(t || '') && !/\b(unos|about|son|somos|are)\b/i.test(t)).map(t => { let hit = false; const u = t.replace(/\{N:(amt|f|m)\} (\p{L}+)/gu, (m, f, w) => (M[w] ? ((hit = true), '{N:one' + f + '} ' + M[w]) : m)); if (hit) plural.set(u, t); return hit ? u : ''; }).filter(Boolean);
    singles.set(it, r); return r;
  }
  const wOf0 = (l, it) => { const k = t => enUnits(t).join(' '), have = l === 'en' && it.w ? new Set([it.t].concat(it.ok || []).map(k)) : null; return (it.w || []).map(txt).filter(t => !have || !have.has(k(t))); };
  const wOf = (l, it) => wOf0(l, it).concat(oneOf(l, it));
  const ways = (it, l) => [it.t].concat(it.ok || [], l && !cjk(l) ? wOf(l, it) : [], ...Object.values(it.alt && !Array.isArray(it.alt) ? it.alt : {}).map(v => [v.t].concat(v.ok || [])));
  // 教过的说法以外，按规矩多收的：国家的另一种说法；「两个」的地方也可以说「两支笔」（Two pens, please.）
  const MORE = new WeakMap();
  function more(l, it) {
    if (!it || typeof it !== 'object') return []; if (MORE.has(it)) return MORE.get(it);
    const all = ways(it), out = ((EXTRA[l] || {})[it.c] || []).slice(), lat = !cjk(l);
    if (it.c === 'want.n' && lat) all.forEach(t => { if (/\{N\}/.test(t) && !/\{THING|of them/.test(t)) out.push(t.replace('{N}', '{N} {THING:pl}')); });
    if (it.c === 'want.x') all.forEach(t => { if (lat && /\{THING:un\}/.test(t)) out.push(t.replace('{THING:un}', '{N} {THING:pl}')); if (l === 'zh' && t.includes('一{THING:m}')) out.push(t.replace('一{THING:m}', '{N:m}{THING:m}')); });
    const have = new Set(all), r = [...new Set(out)].filter(t => !have.has(t)); MORE.set(it, r); return r;
  }
  const key0 = t => String(t).normalize('NFKC').replace(/[¿¡!?.,;:"“”、。！？…\s]/g, '').toLowerCase();
  function group(E, accepts, o) {
    const own = o.own, riv = o.rivals || [], tau = o.taught || [], who = txt(o.who) || '', me = (o.me && o.me.name) || '';
    const key = [idOf(own), idOf(riv), idOf(tau), idOf(o.glue), riv.length, tau.length, who, me, o.open === false ? 0 : 1, accepts.map(a => (typeof a === 'string' ? a : (a.uses ? '\u0003' : '') + (a.link ? '\u0004' : '') + a.t)).join('\u0001')].join('\u0002');
    let S = E.sets.get(key); if (S) return S;
    S = { id: ++LEXN, L: listOf(E, own), open: o.open !== false, name: plain(me), me, known: new Set(), phrases: new Set(), acc: [], riv: [], fill: new Set(), res: new Map(), tone: NOSET, links: new Set() };
    const pub = baseSet(E, riv, tau, o.glue, own, who); S.known = pub.known; S.phrases = pub.phrases;
    const mine = new Set(); accepts.forEach((a, i) => { const t = typeof a === 'string' ? a : a.t, k = key0(t.replace(/:[a-z]+\}/g, '}')); mine.add(k); S.acc.push({ P: pattern(E, a, who), i, id: (typeof a === 'object' && a.id) || pub.id.get(k) || '', c: (typeof a === 'object' && a.c) || '', acc: true, num: typeof a === 'object' && /^n\./.test(a.one || '') ? a.one : '', mem: (typeof a === 'object' && a.one) || '', at: typeof a === 'object' && a.at >= 0 ? a.at : -1, top: typeof a === 'object' && a.top >= 0 ? a.top : -1, more: typeof a === 'object' && a.more, link: typeof a === 'object' && !!a.link, line: typeof a === 'object' && a.uses ? a : null }); });
    // 收地方的格子也收岛名和城市名，岛名、城市名前面不用冠词（go to the park / go to New York、voy al parque / voy a Isla Campus）
    S.acc.slice().forEach(a => { if (a.line || !/\{PLACE/.test(a.P.t)) return; const t = E.l === 'en' ? a.P.t.replace(/the \{PLACE\}/, '{TOWN}').replace(/(at|in) \{PLACE:un\}/, 'in {TOWN}') : E.l === 'es' ? a.P.t.replace('{PLACE:al}', 'a {TOWN}').replace('{PLACE:de}', 'de {TOWN}').replace('{PLACE:el}', '{TOWN}').replace(/en \{PLACE:un\}/, 'en {TOWN}') : a.P.t.replace('{PLACE}', '{TOWN}'); if (!/\{PLACE/.test(t)) S.acc.push(Object.assign({}, a, { P: pattern(E, t, who) })); });
    const ids = new Set(S.acc.map(a => a.id).filter(Boolean)); S.links = new Set(S.acc.filter(a => a.link).map(a => a.id));
    const nm = S.acc.find(a => a.c === 'tell.name' && a.P.slots === 1 && a.P.m && a.P.parts.some(p => p.cls === 'NAME'));
    if (nm && !S.acc.some(a => a.P.bare)) S.acc.push({ P: pattern(E, '{NAME}', who), i: nm.i, id: nm.id, acc: true });
    // 只说了数字那一截（「ten dollars」「两杯茶」，少了「It's / 我要」）：听得懂，差一点
    const part = (a, t, less, free) => { const of = a.line || a.of, sole = a.more; const k = key0(t), q = S.acc.find(x => key0(x.P.t) === k); if (q && free) q.free = true; if (k && !q && !/^\{[^}]*\}$/.test(k)) S.acc.push({ P: pattern(E, t, who), i: a.i, id: a.id, acc: true, less, of, free, sole }); };
    S.acc.slice().forEach(a => { const t = a.P.t.replace(POLITE, ''); if (t !== a.P.t && /[\p{L}\p{N}]/u.test(t)) part(a, t, 13); });   // 少了「谢谢 / please」
    S.acc.slice().forEach(a => { const p = a.P.parts; if (!p[0].m || !p[1] || p[1].cls !== 'N' || (p.length === 3 && !p[2].m)) return; part(a, a.P.t.slice(a.P.t.indexOf(p[1].all)), 16); });
    // 只说了一个数（问你要几个、多少钱），只说了「tired / cansado」（少了 I'm / estoy）：听得懂，差一点
    S.acc.slice().forEach(a => {
      const o = ONLY[a.c]; if (o && !a.line && !S.acc.some(x => x.one === o || x.P.bare && x.P.t.replace(/:[a-z]+|[.。]/g, '') === o)) { S.acc.push({ P: pattern(E, o, who), i: a.i, id: a.id, c: a.c, acc: true, less: 16, one: o }); return; }
      const m = !E.C && !a.P.slots && (E.l === 'en' ? a.P.m === 3 && /^I['’]m\s+(.+)$/i.exec(a.P.t) : a.P.m === 2 && /^estoy\s+(.+)$/i.exec(a.P.t)); if (m) part(a, m[1], 13, true);
    });
    // 西语：这个回声各种说法里动词说的是谁；换成别人就不是它（Eres mi amigo 不是 Es mi amigo）
    if (E.verb.length) { const by = new Map(); S.acc.forEach(a => by.set(a.id, (by.get(a.id) || 0) | a.P.verb)); S.acc.forEach(a => { let v = by.get(a.id); if (v & 2) v |= 4; a.verb = v; }); }
    // 同一个回声的各种写法合起来：说的是谁、有哪几个成对的词、单说一个的排第几（一月、二月、三月、四月）
    const byId = new Map(); S.acc.forEach(a => { const k = a.id || a.i; byId.set(k, (byId.get(k) || []).concat(a)); });
    byId.forEach(list => { const all = list.map(a => a.P.t).join(' | '), pair = inPair(E, all), whos = a => (E.l === 'zh' ? a.P.who : E.C ? 0 : bits(E.l, a.P.keys)), u = list.reduce((b, a) => b | whos(a), 0), row = list[0].P.t.split(/[、，,]/).map(t => key0(t).replace(/^(and|y) /, '')); list.forEach(a => { a.u = u; a.mywho = whos(a); a.pair = pair; a.all = all; const p = row.length > 2 && !a.mem ? row.indexOf(key0(a.P.t)) : -1; a.pos = p; }); });
    // 一整句的题：切成几截。别的写法切出来和前面的一样就不再来一遍
    S.names = castOf(E, own); S.lines = []; const cuts = new Set();
    S.acc.forEach(a => { if (!a.line) return; a.L = linesOf(E, own, a.line, who); if (!a.L || !a.L.cuts.length) return; const k = a.L.cuts[0].map(p => p.name || [...p.skip].join('+') || p.say).join('|'); if (!cuts.has(k)) { cuts.add(k); S.lines.push(a); } });
    S.text = E.l === 'ja' ? S.acc.map(a => flat(a.P.keys).join('')).concat(...S.lines.map(a => [].concat(...a.L.cuts.map(c => [].concat(...c.map(p => (p.ways || []).map(w => flat(w.P.keys).join('')))))))).join('|') : '';
    S.riv = pub.list.filter(r => !mine.has(r.k) && !(E.l === 'ja' && mine.has(r.k.replace(/^\{who\}さんは/, ''))) && !ids.has(r.id));
    if (S.acc.some(a => a.mem)) S.riv = S.riv.filter(r => r.P.m || !r.P.slots);          // 数数的题：「2000 3000」不是「几点几分」
    // 「在那里」和要说的「在哪里」只差声调：不拿它当「更像的别的话」
    if (E.l === 'zh') { const li = t => key0(t).replace(/([哪那])儿/g, '$1里'), turn = t => li(t).replace(/[哪那]/g, c => (c === '哪' ? '那' : '哪')), lits = S.acc.map(a => li(a.P.t)).filter(t => /[哪那]/.test(t)); if (lits.length) S.tone = new Set(S.riv.filter(r => !r.P.slots && /[哪那]/.test(r.P.t) && lits.some(t => t.includes(turn(r.P.t))))); }
    S.fill = new Set(pub.fill); S.self = new Set([].concat(accepts, riv, tau).filter(x => x && x.c === 'tell.name').map(x => x.id).filter(Boolean));
    return put(E.sets, key, S, 80);
  }
  const BASE = new Map();
  function baseSet(E, riv, tau, gl, own, who) {
    const key = [E.l, idOf(E), idOf(riv), idOf(tau), idOf(gl), idOf(own), riv.length, tau.length, who].join('|'); let B = BASE.get(key); if (B) return B;
    B = { known: new Set(), phrases: new Set(), list: [], id: new Map(), fill: [] };
    const seen = new Set(), items = list => list.forEach(it0 => {
      const it = typeof it0 === 'string' ? { t: it0, id: '' } : it0; if (!it || !it.t || (it.id && seen.has(it.id))) return; if (it.id) seen.add(it.id);
      ways(it, E.l).concat(more(E.l, it0)).forEach((t, n) => {
        const k = key0(t.replace(/:[a-z]+\}/g, '}')); if (!B.id.has(k)) B.id.set(k, it.id || '');
        const P = pattern(E, n === 0 && it.seg ? { t, seg: it.seg, r: it.r } : t, who);
        B.list.push({ P, id: it.id || '', k, riv: list === riv });
        if (E.l === 'ja') { if (!P.slots) { const s = flat(P.keys).join(''); if (s.length > 2) B.phrases.add(s); } } else if (E.l === 'zh') { if (!P.slots) B.phrases.add(P.keys.join(' ')); } else P.keys.forEach(w => B.known.add(w));
      });
    });
    items(riv); items(tau);
    const L = listOf(E, own); if (!E.C) L.words.forEach(w => B.known.add(w));
    Object.values(gl || {}).forEach(g => [g.t].concat(g.as || []).forEach(v => { const T = toks(E, txt(v)), ks = [].concat(...T.k); if (E.l === 'ja') { const s = flat(ks).join(''); if (s.length > 2) B.phrases.add(s); } else if (E.l === 'zh') { if (T.n > 1) B.phrases.add(ks.join(' ')); B.known.add(T.s.join('')); } else ks.forEach(w => B.known.add(w)); }));
    if (!E.C && own && own.name) Object.values(own.name).forEach(v => [].concat(...toks(E, txt(v.t)).k).forEach(w => { if (!Object.values(gl || {}).some(g => key0(txt(g.t)) === w)) B.known.delete(w); }));
    const cast = [...new Set([].concat(who || [], ...Object.values((own && own.who) || {}).map(v => [txt(v.t)].concat((v.ok || []).map(txt)))))].filter(t => t === who || !L.all.has(wordKey(E, t)));
    FILL[E.l].concat(...cast.map(t => (E.l === 'ja' ? [t, t + 'さん', t + 'さんは'] : [t]))).forEach(t => { const T = toks(E, t); B.fill.push(flat([].concat(...T.k)).join(' ')); });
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
    T.alts.forEach((alt, q) => { if (S.text.includes(flat(T.k[q]).join(''))) return; const a = alt.slice(1).find(x => x.length > 1 && S.text.includes(E.mod._.morae(E.mod._.fold(x)).join(''))); if (!a) return; if (B === T) { B = blank(T.raw); for (let x = 0; x < T.n; x++) cp(B, T, x); B.mk = T.mk.slice(); } B.s[q] = B.rd[q] = a; B.k[q] = E.mod._.morae(E.mod._.fold(a)); B.mk[q] = mask(B.k[q]); });
    if (B !== T) for (let x = 0; x < B.n; x++) B.pm[x + 1] = B.pm[x] + B.k[x].length;
    return B;
  }
  const cp = (B, T, q) => { add(B, T.s[q], T.o[q], T.k[q], T.rd[q], T.kata[q]); B.brk[B.n - 1] = T.brk[q]; };
  // 先照原话比；不行就把「很、有点、really」这类词拿掉再比一遍。西语多说的 un（un rojo、un bolsa roja）也拿掉：一整句里哪儿都行，短的只看开头、una 也算（una doctora；¿Hay un hotel cerca? 不能变成别的）
  // I don't work at a school：拿掉 don't 正好是要说的那一句，就是说反了（不能当成「I don't work」+「at a school」）
  const NEG = { en: /\b(do|does|did)(n['’]?t| not)\b/gi, es: /\bno (?=(me|te|se|es|está|estoy|tengo|sé|hay|estudio|trabajo|juego|voy|puedo|quiero)(?![\p{L}]))/giu };
  const flipped = (E, S, h) => { if (!NEG[E.l] || S.acc.some(a => a.P.neg) || h.search(NEG[E.l]) < 0) return false; const T = heardOf(E, S, h.replace(NEG[E.l], ' ')); return S.acc.some(a => spans(E, S, a.P, T, 88, true).some(x => x.i === 0 && x.j === T.n)); };
  /* ---------- 对完以后再看一眼：差在哪个词、差的是什么 ---------- */
  // 要说的那一句，一个词一个词排好：{ t 原文, s, o, k, slot 空格, at 在原文的第几个字, wd 属于第几个词 }
  function refOf(E, a) {
    if (a.ref) return a.ref; const R = { t: a.L ? a.L.t : a.P.t, s: [], o: [], k: [], slot: [], at: [], wd: [], u: [] }, put1 = (s, o, k, slot) => { R.s.push(s); R.o.push(o); R.k.push(k); R.slot.push(slot); };
    if (a.L) { const H = a.L.gap; for (let q = 0; q < a.L.T.n; q++) { const h = H.find(g => q >= g.i && q < g.j); if (!h) put1(a.L.T.s[q], a.L.T.o[q], a.L.T.k[q], false); else if (q === h.i) put1('', h.all, [], true); } }
    else a.P.parts.forEach(p => { if (p.cls) { put1('', p.all, [], true); return; } const T = toks(E, p.lit); for (let q = 0; q < T.n; q++) put1(T.s[q], T.o[q], T.k[q], false); });
    const low = R.t.toLowerCase(), seg = a.L ? a.L.seg : a.P.seg && a.P.seg.seg, cut = []; let p = 0; if (seg && seg.join('') === R.t) { let n = 0; seg.forEach(x => { n += x.length; cut.push(n); }); }
    R.o.forEach((o, q) => { const f = low.indexOf(String(o).toLowerCase(), p); R.at.push(f); if (f >= 0) p = f + o.length; R.wd.push(!E.C ? q : cut.length && f >= 0 ? cut.findIndex(c => f < c) : -1 - q); R.k[q].forEach(k => R.u.push([k, q])); if (R.slot[q]) R.u.push([null, q]); });
    return (a.ref = R);
  }
  // 两边一个音一个音地对：返回 { ok 每个词说到了没有, said 说成了哪几个字, miss / more 对不上的单位 }
  function lineUp(E, R, T, from, to, x) {
    const F = x ? x.fills : null, eat = b => (!F ? .2 : F.some(f => b[1] >= f.i && b[1] < f.j) ? 0 : 1.5);                                    // 空格只吃掉填在里面的字
    const A = R.u, B = []; for (let j = from; j < to; j++) T.k[j].forEach(k => B.push([k, j])); const n = A.length, m = B.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), eq = E.C ? isK : (a, b) => a === b;
    for (let i = n; i >= 0; i--) for (let j = m; j >= 0; j--) {
      if (i === n) { D[i][j] = m - j; continue; } if (A[i][0] === null) { D[i][j] = Math.min(D[i + 1][j], j < m ? D[i][j + 1] + eat(B[j]) : 99); continue; } if (j === m) { D[i][j] = D[i + 1][j] + 1; continue; }
      D[i][j] = eq(A[i][0], B[j][0]) ? D[i + 1][j + 1] : Math.min(D[i + 1][j + 1] + 1.1, D[i + 1][j] + 1, D[i][j + 1] + 1);
    }
    const Q = R.s.length, bad = new Array(Q).fill(false), got = Array.from({ length: Q }, () => new Set()), miss = [], more = [], hit = new Array(m).fill(-1); let last = -1;
    for (let i = 0, j = 0; i < n || j < m;) {
      if (i < n && A[i][0] === null) { if (j < m && D[i][j] === D[i][j + 1] + eat(B[j]) && D[i][j] !== D[i + 1][j]) j++; else { last = A[i][1]; i++; } continue; }
      if (i < n && j < m && eq(A[i][0], B[j][0]) && D[i][j] === D[i + 1][j + 1]) { hit[j] = i; last = A[i][1]; i++; j++; continue; }
      if (i < n && j < m && D[i][j] === D[i + 1][j + 1] + 1.1) { bad[A[i][1]] = true; got[A[i][1]].add(B[j][1]); miss.push(A[i]); more.push(B[j]); last = A[i][1]; i++; j++; continue; }
      if (i < n && D[i][j] === D[i + 1][j] + 1) { bad[A[i][1]] = true; miss.push(A[i]); i++; continue; }
      more.push(B[j]); if (last >= 0 && bad[last]) got[last].add(B[j][1]); else if (i < n && A[i][0] !== null) (got.next = got.next || []).push([A[i][1], B[j][1]]); j++;
    }
    (got.next || []).forEach(([q, j]) => { if (bad[q]) got[q].add(j); }); return { bad, got, miss, more, hit, A, B, cost: D[0][0] };
  }
  // 给画面标红用：[{ t 这个词, at 在原文的第几个字, n 几个字, said 说成了什么（没说 = ''） }]
  function diffOf(E, R, U, T, hide) {
    const G = []; U.bad.forEach((b, q) => { if (!b || R.at[q] < 0) return; const w = R.wd[q], p = G[G.length - 1]; if (p && (E.C ? (w >= 0 ? p.w === w : p.w < 0 && p.q === q - 1) : p.w === w)) { p.qs.push(q); p.q = q; } else G.push({ w, q, qs: [q] }); });
    return G.map(g => {
      let i = R.at[g.qs[0]], e = R.at[g.q] + R.o[g.q].length; if (g.w >= 0) R.wd.forEach((w, q) => { if (w === g.w && R.at[q] >= 0) { i = Math.min(i, R.at[q]); e = Math.max(e, R.at[q] + R.o[q].length); if (!g.qs.includes(q)) g.qs.push(q); } });
      const js = new Set(); g.qs.forEach(q => { U.got[q].forEach(j => js.add(j)); U.hit.forEach((a, b) => { if (a >= 0 && U.A[a][1] === q) js.add(U.B[b][1]); }); }); const L = [...js].sort((a, b) => a - b); return { t: R.t.slice(i, e), at: i, n: e - i, said: L.some(j => hide(j)) ? '' : glue(E, L.map(j => T.o[j])) };
    });
  }
  // 说的是哪个时候。英语、西语：动词 → [哪个动词, 过去 / 现在]，be、ser、estar 这类算「说样子」，别的算「做了什么」
  const VERBS = {
    en: 'be:am is are:was were|go:go goes:went|do:do does:did|have:have has:had|eat:eat eats:ate|see:see sees:saw|buy:buy buys:bought|meet:meet meets:met|get:get gets:got|take:take takes:took|come:come comes:came|make:make makes:made|find:find finds:found|lose:lose loses:lost|say:say says:said|tell:tell tells:told|run:run runs:ran|swim:swim swims:swam|sing:sing sings:sang|sleep:sleep sleeps:slept|drink:drink drinks:drank|write:write writes:wrote|leave:leave leaves:left|feel:feel feels:felt|think:think thinks:thought|know:know knows:knew|give:give gives:gave|speak:speak speaks:spoke|wake:wake wakes:woke|drive:drive drives:drove|ride:ride rides:rode|fly:fly flies:flew|sit:sit sits:sat|bring:bring brings:brought|catch:catch catches:caught|begin:begin begins:began|pay:pay pays:paid|send:send sends:sent|spend:spend spends:spent|keep:keep keeps:kept|fall:fall falls:fell|break:break breaks:broke|forget:forget forgets:forgot|stand:stand stands:stood',
    es: 'be:es son soy eres somos:era eran eras fue fueron|be:esta estan estoy estas estamos:estuve estuviste estuvo estuvimos estuvieron estaba estabas estaban|ir:voy vas va vamos van:fui fuiste fue fuimos fueron iba|hacer:hago haces hace hacemos hacen:hice hiciste hizo hicimos hicieron|tener:tengo tienes tiene tenemos tienen:tuve tuviste tuvo tuvimos tenia|ver:veo ves ve vemos ven:vi viste vio vimos vieron|haber:hay:hubo habia|encontrar:encuentro encuentras encuentra encontramos encuentran:encontre encontraste encontro encontraron|perder:pierdo pierdes pierde perdemos pierden:perdi perdiste perdio perdimos|poder:puedo puedes puede podemos:pude pudiste pudo pudimos podia|venir:vengo vienes viene venimos vienen:vine viniste vino vinieron|decir:digo dices dice:dije dijiste dijo|dormir:duermo duermes duerme:dormi dormiste durmio|jugar:juego juegas juega:jugue jugaste jugo|dejar:dejo dejas deja:deje dejaste|sentir:siento sientes siente:senti sentiste sintio|llover:llueve:llovio llovia|leer:leo lees lee:lei leiste leyo|costar:cuesta cuestan:costo costaron|acostar:acuesto acuestas acuesta:acoste acostaste acosto|serfui:soy:fui|comer:como comes come coma comen:comi comiste comio comieron' };
  const verbOf = E => { if (E.vt) return E.vt; const V = E.vt = new Map(); V.raw = new Set(); (VERBS[E.l] || '').split('|').filter(Boolean).forEach((x, n) => { const [id, now, was] = x.split(':'); [now, was].forEach((L, p) => L.split(' ').forEach(w => { V.raw.add(w); const k = E.l === 'en' ? ENSAME[w] || w : E.mod._.pk(w); V.set(k, (V.get(k) || []).concat([[n, p, id]])); })); }); return V; };
  const AGO = { en: /\b(yesterday|last (night|week|weekend|month|year)|ago)\b/, es: /\b(ayer|anoche|anteayer|la semana pasada|el (fin de semana|ano|mes) pasado)\b/, ja: /昨日|きのう|先週|先月|去年|さっき|夕べ|昨夜/ };
  // 规则的动词：walked / walk、compré / compro、comí / como（要看重音，所以拿原来的写法比）
  const regular = { en: (a, b) => { const st = /^(.{2,}?)(ed|d)$/.exec(a); return !!st && (b === a.slice(0, -2) || b === a.slice(0, -1) || b === a.slice(0, -3) + 'y' || (a.length > 5 && a.slice(0, -2) === b + b.slice(-1))); },
    es: (a, b) => { const p = /^(.{2,}?)(é|í|aste|iste|ó|ió|amos|imos|aron|ieron)$/.exec(a), n = /^(.{2,})(o|as|es|a|e|amos|emos|an|en)$/.exec(b); if (!p || !n || p[2] === 'amos' || p[2] === 'imos') return false; const s = fold(p[1]).replace(/qu$/, 'c').replace(/gu$/, 'g'), z = fold(n[1]); return s === z && (/^(é|í)$/.test(p[2]) ? n[2] === 'o' : true); } };
  // 日语：谓语的尾巴。[从第几个音起, 过去 / 现在, 动词 / 样子, 哪个音结束]
  const JAEND = /(ませんでした|なかったです|ました|かったです|かった(?=$|[よねけ])|でした|だった|ません(?!か)|ます(?!か$)|[いぃ]です|です|ますか)/g, JAFIX = /(ござ[いぃ]|お?ねが[いぃ]し|す[みい]|[わは]かり|かしこまり|つかれさま|ごち[そぞ][うおぅ]さま|[いぃ]ただき|しつれ[いえぃ]し|もうし)$/;
  function jaEnds(E, us) {
    const s = us.map(u => (u[0] === null ? '〓' : u[0])), str = s.join(''), out = [], at = []; s.forEach((x, i) => { for (let c = 0; c < x.length; c++) at.push(i); }); JAEND.lastIndex = 0; let m;
    while ((m = JAEND.exec(str))) { const w = m[0], pre = str.slice(0, m.index); if (JAFIX.test(pre)) continue; out.push({ i: at[m.index], e: at[m.index + w.length - 1], past: /た/.test(w) ? 1 : 0, verb: /^(ま|な)/.test(w), stem: pre.slice(-3), w }); } return out;
  }
  // 时候说错了没有：返回 { n 错了几个, of 一共几个谓语, act 里面有没有「做了什么」, q 错的词 }
  function tenseOff(E, R, U, T, from, to) {
    const out = { n: 0, of: 0, act: false, qs: [], said: [] }, flag = (q, act) => { out.n++; out.qs.push(q); if (act) out.act = true; }; if (E.l === 'zh') return out;
    if (E.l === 'ja') {
      const A = jaEnds(E, U.A), B = jaEnds(E, U.B), used = new Set(); out.of = A.length;
      A.forEach(a => { const near = b => !used.has(b) && b.stem.slice(-1) === a.stem.slice(-1) && (b.stem.slice(-2) === a.stem.slice(-2) || U.hit[b.i - 1] === a.i - 1), L = B.filter(near), k = L.find(b => b.past === a.past) || L[0]; if (!k) return; used.add(k); if (k.past !== a.past && k.verb === a.verb) { out.said.push(k.stem.slice(-2) + k.w); flag(U.A[a.i][1], a.verb); } });
      return out;
    }
    const V = verbOf(E); if (!V) return out; const w = j => (T.s[j] || '').toLowerCase(), seen = new Set(); R.s.forEach((s, q) => { const v = fold(s); if ((V.raw.has(v) || /(ed|'m|'re|'s)$/.test(v)) && !(E.l === 'en' && /^(to|do|does|did|can|can't|could|let's|shall|will|you|we|i|they)( |$)/.test(fold(R.s.slice(Math.max(0, q - 2), q).join(' '))) && /^(to|do|does|did|can|can't|could|let's|shall|will)$/.test(fold(R.s[q - 1] || '')) || (E.l === 'en' && /^(do|does|did|can|could|shall)$/.test(fold(R.s[q - 2] || ''))))) out.of++; });
    U.miss.forEach(([u, q]) => { if (u === null || seen.has(q)) return;
      const h = U.more.find(([v]) => (V.get(u) || []).some(a => (V.get(v) || []).some(b => a[0] === b[0] && a[1] !== b[1]))) || U.more.find(([, j]) => { const a = R.s[q].toLowerCase(), b = w(j), f = regular[E.l]; return f(a, b) || f(b, a); }); if (!h) return;
      const a = (V.get(u) || [])[0], be = a && a[2] === 'be', next = R.k[q + 1] ? R.k[q + 1][0] : ''; seen.add(q); flag(q, a && a[1] ? !be || (E.l === 'en' ? /^(at|in|on|with|home|here|there)$/ : /^(en|kon|aki|ai|aji)$/).test(next || '') : false); });
    return out;
  }
  // 这个回声头一种写法说的是过去的事（I'm lost 也收 I got lost，那不算）
  const pastItem = (E, S, a, ks) => { const V = verbOf(E), b = S.acc.find(x => x.id === a.id) || a, my = [].concat(...ks.map(k => V.get(k) || [])).filter(v => v[1]).map(v => v[0]); return b.P.keys.some(k => (V.get(k) || []).some(v => v[1] === 1 && my.includes(v[0]))); };
  // 这个词在这个回声别的说法里本来就这么说（疲れました / 疲れています、The bus is late / was late）：不算说错
  function alsoSays(E, S, r, R, U, T, qs, tail) {
    const said = U.more.map(m => m[0]), list = r.a.L ? [].concat(...r.a.L.cuts.map(c => [].concat(...c.filter(p => !p.name && qs.some(q => { const at = R.back ? R.back[q] : q; return at >= p.i && at < p.j; })).map(p => (p.ways || []).map(w => w.P))))) : S.acc.filter(a => a.id === r.a.id && a !== r.a).map(a => a.P);
    const hk = [].concat(...T.k).join(E.C ? '' : ' '); return list.some(P => { const lits = P.parts.filter(p => p.m); return lits.length > 0 && (E.l === 'ja' && tail && tail.length ? tail.every(k => P.keys.join('').includes(k)) : said.some(k => P.keys.includes(k))) && lits.every(p => hk.includes(p.k.join(E.C ? '' : ' '))); });
  }
  // これ / それ / あれ，这 / 那：句子里一个一个数出来（それから、これから、开头的「あの、」「那，」不算）
  const POINT = { ja: [/これ(?!から|で)|この(?!前|まえ|間|あいだ)/, /それ(?!から|で|じゃ|に|と)|その(?!あと|後|まま)/, /あれ(?!から)|あの(?![うーね、,]|$)/], zh: [/这(?=[个是些张本件条位把双辆杯块只种家道幅部台座朵棵瓶碗盒包支间份次])/, /[那哪](?=[是些张本件条位把双辆杯块只种家道幅部台座朵棵瓶碗盒包支间份次]|个(?![，,]))/] };
  const points = (E, t) => { const out = [], re = POINT[E.l]; if (!re) return out; const G = new RegExp(re.map(x => '(' + x.source + ')').join('|'), 'g'); let m; while ((m = G.exec(t))) out.push(m.slice(1).findIndex(x => x !== undefined)); return out; };
  // 有没有另一个教过的回声，和这个只差「这 / 那」：那就是专门教指哪一个
  const twins = (E, S, a) => { if (a.twin === undefined) { const re = POINT[E.l], f = t => { let s = key0(t); re.forEach(x => { s = s.replace(new RegExp(x.source, 'g'), '#'); }); return s; }, me = f(a.P.t), my = key0(a.P.t); a.twin = me.includes('#') && !S.acc.some(b => b.id === a.id && key0(b.P.t) !== my && f(b.P.t) === me) && S.riv.some(b => f(b.P.t) === me); } return a.twin; };
  const TONES = { 3: '哪买跑水饺语雨脚好少几', 4: '那卖泡睡觉叫教玉号', 1: '交', 2: '鱼' }, toneOf = c => Object.keys(TONES).find(t => TONES[t].includes(c));
  // 中文：每个音节都对、只是写成了别的字（声调不同），再怎么着也算「差一点」
  function sameSyl(E, S, T) {
    const k = [].concat(...T.k).join(' '); if (!k.includes(' ')) return null; const a = S.acc.find(b => !b.P.slots && !b.less && b.P.m > 1 && b.P.keys.join(' ') === k);
    return a ? { band: 'near', score: 80, i: a.i, id: a.id, slots: {}, ids: a.L ? a.L.ids.slice() : a.id ? [a.id] : [], also: [], rival: null, marks: [], how: 'tone', T, bare: false, name: [], a } : null;
  }
  // 说的是谁：I / he、she / you / we / they
  const whoIs = (E, t) => { const w = fold(t).split(' ')[0]; return E.l !== 'en' ? 0 : /^(i|i'm|i've|i'll)$/.test(w) ? 1 : /^(he|she)('s|'ll)?$/.test(w) ? 2 : /^(they|they're)$/.test(w) ? 3 : 0; };
  // 说几点的格子
  const CLOCKN = { en: /\bat \{N\}(?! \w*(dollars?|pounds?))|\{N\} o'clock|half past \{N\}|(quarter|\{N2?\}) (past|to) \{N\}/, es: /\blas \{N\}/, ja: /\{N:ji\}/, zh: /\{N(:m)?\}点/ }, numId = v => +(/^n\.(\d+)$/.exec(String(Array.isArray(v) ? v[0] : v || '')) || [0, 0])[1];
  // 没有这个钟点（六十点）；three fifty、tres cincuenta 是 3:50，算钟点
  const noHour = (E, r, T) => { const v = numId(r.slots.N), top = E.l === 'en' ? 12 : 24, h = Math.floor(v / 100); return v > top && !(!E.C && h >= 1 && h <= top && v % 100 < 60 && !/hundred|thousand|\bcien|cientos|\bmil\b|quinientos/i.test(T.raw)); };
  // 西语：阴阳性对不上（buenas días、la bolsa rojo、el roja）。说自己、说对方的（estoy cansada）两种都对；冠词和后面的词一起换了（la roja）也对
  const DETES = /^(el|la|los|las|un|una|uno|buen|este|esta|estos|estas)$/, FLIP = { el: ['la'], la: ['el'], los: ['las'], las: ['los'], un: ['una'], una: ['un', 'uno'], uno: ['una'], este: ['esta'], esta: ['este'], estos: ['estas'], estas: ['estos'], buen: ['buena'] };
  const YOYTU = /^(soy|estoy|somos|estamos|eres|estas|siento|sientes|encuentro|vivo|voy|vine|vengo|viajo|estuve|fui|era|estaba|quede|encantad[oa]|bienvenid[oa]s?)$/;
  function genderOff(E, a, r, T) {
    const e = /\b(este|esta) es mi (?:(?:amig|herman|hij|abuel|ti|prim)(o|a)|(padre|papa)|(madre|mama))\b/.exec(T.s.map(fold).join(' ')), male = e && (e[2] === 'o' || !!e[3]); if (e && (e[1] === 'este') !== male) return { want: male ? 'este' : 'esta', said: e[1] };
    // 冠词和格子里的词（una té）、格子要的阴阳性（tiene la cola rojo）
    if (r.x && r.x.P) { let n = 0; for (const p of r.x.P.parts) { if (!p.cls) continue; const f = r.x.fills[n++]; if (!f || !f.o || !f.o.f) continue; const h = fold(T.s.slice(f.i, f.j).join(' ')), d = fold(T.s[f.i - 1] || ''), said = glue(E, T.o.slice(f.i, f.j)), F = f.o.f;
      const U = /^(un|una|el|la)$/.test(d) ? [F.un, F.el].concat(f.o.ok || []).map(v => /^(un|una|el|la) (.+)$/.exec(fold(txt(v || '')))).filter(m => m && m[2] === h) : [], un = U[0]; if (un && U.every(m => /a$/.test(m[1]) !== /a$/.test(d)) && !(/^(el|un)$/.test(d) && /^h?a/.test(h))) return { want: /a$/.test(un[1]) ? (d === 'un' ? 'una' : 'la') : d === 'una' ? 'un' : 'el', said: d };
      const w = p.cls === 'KIN' && p.form === 'pl' ? '' : p.form && F[p.form] ? fold(txt(F[p.form])) : F.f && F.f !== f.o.t && /^(el|un)$/.test(d) && /^f:f/.test(f.how) ? fold(txt(f.o.t)) : ''; if (w && w !== h && w.replace(/[oa](s?)$/, '$1') === h.replace(/[oa](s?)$/, '$1')) return { want: txt(p.form && F[p.form] ? F[p.form] : f.o.t), said }; } }
    if (!a.L && /\{/.test(a.P.t)) return null;
    const ws = t => fold(t).split(/[^\p{L}]+/u).filter(Boolean), text = a.L ? a.L.t : a.P.t, W = ws(text), H = T.s.map(fold), c = (L, w) => L.reduce((s, x) => s + (x === w ? 1 : 0), 0), F = [];
    H.forEach((h, q) => { if (h === 'esto' || c(W, h) >= c(H, h) || (DETES.test(h) && !W.includes(H[q + 1]))) return; const m = /^(.{2,})([oa])(s?)$/.exec(h), g = (FLIP[h] || (m ? [m[1] + (m[2] === 'o' ? 'a' : 'o') + m[3]] : [])).find(g => c(W, g) > c(H, g)); if (g && !/^(junt|nosotr|cen)[oa]s?$/.test(g) && !H.slice(Math.max(0, q - 4), q).some(x => !DETES.test(h) && YOYTU.test(x))) F.push([g, h, q]); });
    if (!F.length || (F.length > 1 && F.every(x => /as?$/.test(x[1]) === /as?$/.test(F[0][1])))) return null;                 // 都换了（mi gata está enferma）：说的是母的，没说错
    if (inWays(a, F, H)) return null;
    const o = text.match(/\p{L}+/gu) || []; return { want: o.find(w => fold(w) === F[0][0]) || F[0][0], said: T.o[F[0][2]] };
  }
  // 这一句收的别的说法里本来就有（连着旁边那个词一起找：「Pequeño」单独收，la cola pequeño 不算）
  const inWays = (a, F, H) => !!a.L && a.L.cuts.some(P => P.some(p => (p.ways || []).some(w => { const v = ' ' + fold(w.P.t).split(/[^\p{L}]+/u).filter(Boolean).join(' ') + ' '; return F.every(x => v.includes(' ' + (DETES.test(x[1]) ? H.slice(x[2], x[2] + 2).join(' ') : (x[2] ? H[x[2] - 1] + ' ' : '') + x[1]) + ' ')); })));
  // 西语：多说了一个 no（Ahora no trabajo. Estudio. → …no estudio）
  function moreNo(E, T, W) {
    const f = (t, q) => fold(t.s[q] || ''), nos = t => t.s.filter((x, q) => f(t, q) === 'no').length, bef = (t, q) => { let n = 0; while (q > 0 && /^(me|te|se|le|lo|la|nos|les)$/.test(f(t, q - 1))) q--; while (q - n > 0 && f(t, q - n - 1) === 'no') n++; return n; };
    if (nos(T) < nos(W)) return null; const at = (t, w) => t.s.map((x, q) => q).filter(q => f(t, q) === w);
    for (let q = 1; q < T.n; q++) { const n = bef(T, q), w = f(T, q); if (!n || w === 'no') continue; const A = at(T, w), B = at(W, w), k = A.indexOf(q); if (!B.length) continue;
      const no = B.map(b => bef(W, b)); if ((nos(T) > nos(W) && no.every(x => !x)) || (A.length === B.length && !no[k])) return { w: T.s[q], said: 'no ' + T.s[q], bad: true };
      if (n > 1 && VERBW.test(w) && no.some((x, c) => x === 1 && W.brk[B[c] - 1]) && !no.some(x => x > 1)) return { w: T.s[q], said: 'no ' + T.s[q], bad: false }; }
    return null;
  }
  const VERBW = /^(soy|es|estoy|esta|tengo|tiene|hay|voy|quiero|puedo|trabajo|estudio|hablo|me|son|se)$/;
  // 这个词在的那一小句是平着说的，不是问句（¿Cómo estás? / ¿Cómo está? 两种都是问「你」；Tiene la cola larga / Tienes… 换了人）
  const said1 = (t, at) => !/[¿¡?!]/.test((/[^.!?¿¡]*$/.exec(t.slice(0, at)) || [''])[0]) && !/[¿¡]$/.test(t.slice(0, at).replace(/[^.!?¿¡]*$/, '')) && !/^[^.!?]*[?!]/.test(t.slice(at));
  function after(E, S, r) {
    const T = r.T, pass = r.band === 'clear' || r.band === 'near'; if (!T || !T.n) return r; let a = r.a, best = 0;
    if (r.name && r.name.length) { const L = Object.keys(S.L.cls).filter(c => c !== 'name' && c !== 'who'), left = r.name.filter(([x, y]) => !L.some(c => found(E, T, S.L, c).some(f => f.i === x && f.j === y))); if (left.length < r.name.length) r = Object.assign({}, r, { name: left }); }   // 星期一、苹果不是名字，听到了照样写出来
    if (!pass || !a) {                                                                    // 没对上：挑最像的那一条，告诉画面差了哪个词
      const hk = [].concat(...T.k); a = null; S.acc.slice(0, 60).forEach(b => { if (b.less || b.mem || b.P.bare || !b.P.m) return; const v = 2 * lcs(b.P.keys, hk) / (b.P.m + hk.length); if (v > best + .001) { best = v; a = b; } }); if (!a || best < .4) return r;
    }
    if (pass && r.score > 99.5 && r.x && !r.x.extra && !a.link && E.l === 'en' && !/\b(like|love|enjoy|hate) read\b/i.test(T.raw) && !(CLOCKN.en.test(r.x.P.t) && noHour(E, r, T))) return r;
    const R = refOf(E, a), i = pass && r.x ? r.x.i : 0, j = pass && r.x ? r.x.j : T.n, U = lineUp(E, R, T, i, j, pass ? r.x : null), hidden = k => (r.name || []).some(([x, y]) => k >= x && k < y) || rude(E, T, k, k + 1), diff = diffOf(E, R, U, T, hidden);
    const word = q => { const g = diff.find(d => R.at[q] >= d.at && R.at[q] < d.at + d.n); return g ? { want: g.t, said: g.said } : { want: R.o[q] || '', said: '' }; };
    if (E.C && !diff.length && U.more.length && r.band !== 'clear') {                   // 只多了音的（10人 / 20人）：标紧挨着的那个词
      const b = U.B.findIndex(x => U.more.includes(x)); let k = b; while (k < U.hit.length && U.hit[k] < 0) k++; if (k >= U.hit.length) { k = b; while (k >= 0 && U.hit[k] < 0) k--; }
      if (k >= 0) { const q = U.A[U.hit[k]][1]; if (R.at[q] >= 0) { let x = R.at[q], e = x + R.o[q].length; if (R.wd[q] >= 0) R.wd.forEach((w, y) => { if (w === R.wd[q] && R.at[y] >= 0) { x = Math.min(x, R.at[y]); e = Math.max(e, R.at[y] + R.o[y].length); } }); const s0 = U.B[b][1], s1 = U.B[k][1]; diff.push({ t: R.t.slice(x, e), at: x, n: e - x, said: hidden(s0) || hidden(s1) ? '' : glue(E, T.o.slice(Math.min(s0, s1), Math.max(s0, s1) + 1)) }); } }
    }
    let hint = null, cap = 100, no = false; const heard = E.C ? T.s.slice(i, j).join('') : fold(T.s.slice(i, j).join(' ')), note = (kind, x, top, bad) => { if (!hint || bad) hint = Object.assign({ kind }, x); cap = Math.min(cap, top); no = no || !!bad; };
    if (E.l === 'zh') {                                                                   // 只差声调：最多扣到「差一点」
      const pairs = []; U.hit.forEach((u, b) => { if (u < 0) return; const q = U.A[u][1], h = U.B[b][1], x = R.s[q], y = T.s[h]; if (x !== y && x.length === 1 && y.length === 1 && toneOf(x) && toneOf(y) && toneOf(x) !== toneOf(y)) pairs.push([q, h]); else if (x !== y && r.how === 'tone' && R.at[q] >= 0) diff.push({ t: R.o[q], at: R.at[q], n: R.o[q].length, said: T.o[h] }); }); diff.sort((p, q) => p.at - q.at);
      if (pairs.length) { const [q, h] = pairs[0], ask = /[？?]\s*$|请问/.test(T.raw), at = /在$/.test(R.s.slice(0, q).join('')) && /[哪那]/.test(R.s[q]), w = R.wd[q] >= 0 ? R.wd.reduce((s, x, k) => (x === R.wd[q] ? s + R.o[k] : s), '') : R.o[q] + (/[哪那]/.test(R.s[q]) && /^[里儿边个]$/.test(R.s[q + 1] || '') ? R.o[q + 1] : ''), q0 = R.wd[q] >= 0 ? R.wd.indexOf(R.wd[q]) : q; if (R.at[q0] >= 0 && !diff.some(d => d.at <= R.at[q] && d.at + d.n > R.at[q])) diff.push({ t: w, at: R.at[q0], n: w.length, said: w.replace(R.o[q], T.o[h]) }); note('tone', { want: w, said: w.replace(R.o[q], T.o[h]) }, (at && !(ask && R.s[q] === '哪')) || /[睡跑觉]/.test(R.s[q]) ? 84 : 100); }
    }
    if (!pass && !hint) { const t = tenseOff(E, R, U, T, i, j); if (t.n) hint = Object.assign({ kind: 'tense' }, word(t.qs[0])); }
    if (pass) {
      const t = tenseOff(E, R, U, T, i, j); if (r.x) { let fi = 0; r.x.P.parts.forEach((p, k) => { if (!p.cls) return; const f = r.x.fills[fi++]; if (f && /^(past|ta)$/.test(p.form) && f.how !== 'f:' + p.form && f.o && f.o.f && f.o.f[p.form]) { t.n++; t.of = Math.max(1, t.of); t.act = E.l === 'es'; t.want = txt(f.o.f[p.form]); t.said = glue(E, T.o.slice(f.i, f.j)); } }); } if (t.want) note('tense', { want: t.want, said: t.said }, 84, t.act); else if (t.n && a.L && E.l === 'ja' && alsoSays(E, S, r, R, U, T, t.qs, t.said)) note('tense', word(t.qs[0]), 84); else if (t.n && !alsoSays(E, S, r, R, U, T, t.qs, t.said)) note('tense', word(t.qs[0]), 84, t.act && (E.C || a.L || pastItem(E, S, a, R.k[t.qs[0]] || NONE)) && t.n * 2 >= t.of && !(AGO[E.l].test(heard) && (E.l === 'ja' || AGO[E.l].test(fold(R.t)))));
      if (!hint && E.l === 'es' && a.L) { const f = U.miss.find(([u, q]) => u !== null && U.more.some(([, k]) => { const x = fold(R.s[q]), y = fold(T.s[k]); if (y === 'cena' && /^(de|la)$/.test(fold(T.s[k - 1] || ''))) return false; return (/.[aei]r$/.test(x) && y === x.slice(0, -1)) || (/.[aei]r$/.test(y) && x === y.slice(0, -1)); })); if (f && !alsoSays(E, S, r, R, U, T, [f[1]])) note('form', word(f[1]), 84); }   // vamos a cenar / vamos a cena；después de la cena 本来就对
      if (!t.n && !E.C && a.L && U.more.length && !hint) for (const b of S.acc) { if (!b.L || b === a || b.id !== a.id) continue; const R1 = refOf(E, b), U1 = lineUp(E, R1, T, i, j, null), t1 = U1.cost <= U.cost + .2 ? tenseOff(E, R1, U1, T, i, j) : null; if (!t1 || !t1.n) continue; if (S.acc.some(q => q.L && q.id === a.id && fold(q.L.t).split(/[^\p{L}']+/u).includes(fold(T.s[(U1.more.find(m => U1.got[t1.qs[0]].has(m[1])) || [0, -1])[1]] || '-')))) break; const g = diffOf(E, R1, U1, T, hidden).find(d => R1.at[t1.qs[0]] >= d.at && R1.at[t1.qs[0]] < d.at + d.n); note('tense', { want: g ? g.t : R1.o[t1.qs[0]], said: g ? g.said : '' }, 84); if (g) { diff.length = 0; diff.push(g); } break; }
      // 地名那一格很长（New York），别的字对不上也显得像：只看地名以外的，动词换了就不是这一句（我住在 / 我去）
      if (!a.L && r.x && r.x.P && (/\{TOWN/.test(r.x.P.t) || r.x.fills.some(f => /^(isle|city|town)\./.test(f.id || ''))) && r.score < 88 && !r.soft) {
        const inIt = b => r.x.fills.some(f => b[1] >= f.i && b[1] < f.j), more = U.more.filter(b => !inIt(b)), fix = U.A.filter(u => u[0] !== null).length;
        if (E.C ? U.miss.length + more.length > fix / 2 : U.miss.some(u => u[0] !== null && !TOWNFN.has(u[0]) && !E.art.has(u[0]) && !more.some(b => lev(b[0], u[0]) <= 1)) && more.length) note('word', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 59, true);
      }
      if (a.L && turned(E, a.L.t.replace(SLOT, ' '), T.raw, a.L.pairs)) { if (!diff.length) { const d = turnedAt(E, R, T.raw); if (d) diff.push(d); } note('word', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 84, true); }
      if (a.L) { const f = t => (E.C ? t.replace(/^[\s、。]+/, '') : fold(t).trim()), w = f(a.L.t), h = f(T.raw), k = YN[E.l].findIndex(re => re.test(w)); if (k >= 0 && !YN[E.l][k].test(h) && YN[E.l][1 - k].test(h) && !S.acc.some(b => b.L && b !== a && YN[E.l][1 - k].test(f(b.L.t)))) note('word', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 84, !(E.l === 'ja' && /ません|ない|ちが|違/.test(w))); }
      if (E.l === 'zh' && a.L) { const f = t => (t.match(/(?:星期|礼拜|周)[一二三四五六日天](?:[，、和跟,\s]*(?:星期|礼拜|周)[一二三四五六日天])*/g) || []).map(x => x.match(/[一二三四五六日天](?=[^一二三四五六日天]*)/g).map(d => d.replace('日', '天')).sort().join('')), x = f(a.L.t), y = f(T.raw); if (x.length > 1 && x.length === y.length && x.join() !== y.join() && x.slice().sort().join() === y.slice().sort().join()) note('word', { want: x[0].length === 1 ? '星期' + x[0] : '', said: y[0].length === 1 ? '星期' + y[0] : '' }, 84, true); }   // 今天星期三，明天星期四：说倒了
      if (E.l === 'ja') { const w = a.L ? a.L.t : a.P.t, c = (t, re) => cntOf(t, re), P1 = /(?:ました|[^な]かった|でした)/g, W1 = /たい(?:です)?(?![へん])|ましょう/g; if (c(w, P1) > c(T.raw, P1) && c(T.raw, W1) > c(w, W1)) note('tense', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 59, true); }
      if (E.l === 'ja' && a.L) { const f = t => (t.normalize('NFKC').match(/(\d+|[一二三四五六七八九十百]+)(?=[時月日分人名番回枚泊歳号])/g) || []).map(x => (/\d/.test(x) ? +x : kan(x))), x = f(a.L.t), y = f(T.raw); if (x.length > 1 && x.length === y.length && x.join() !== y.join() && x.slice().sort().join() === y.slice().sort().join()) note('word', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 84, true); }
      if (E.l === 'zh' && a.L) { const f = t => { const o = {}; for (const m of t.replace(/\s/g, '').matchAll(/(不)?是(\d+|[零〇一二两三四五六七八九十百]+)/g)) o[/\d/.test(m[2]) ? +m[2] : kan(m[2])] = !!m[1]; return o; }, x = f(a.L.t), y = f(T.raw); if (Object.keys(x).some(k => k in y && x[k] !== y[k])) note('word', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 59, true); }   // 不是十六岁，是六十岁：说反了
      if (NEARLY[E.l]) NEARLY[E.l].forEach(G => { const all = fold(a.L ? a.L.t : S.acc.filter(b => b.id === a.id).map(b => b.P.t).join(' | ')), w = G.map(re => re.test(all)), x = G.map(re => re.test(heard)); if (w[0] !== w[1] && x[0] !== x[1] && w[0] !== x[0]) note('pointer', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 84); });
      if (!E.C && a.L) { const d = diff.find(d => d.said && whoIs(E, d.t) && whoIs(E, d.said) && whoIs(E, d.t) !== whoIs(E, d.said)); if (d) note('word', { want: d.t, said: d.said }, 84); }
      if (E.l === 'es' && a.L && r.band !== 'no') { const x = !diff.some(d => d.said) && moreNo(E, T, a.L.T); if (x) note('word', { want: x.w, said: x.said }, 84, x.bad); }
      if (TURN[E.l] && a.L) { const G = TURN[E.l].find(G => turnedBy(E, G, a.L.t.replace(SLOT, ' '), T.raw)); if (G) note('word', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 84); }
      if (!E.C && a.L && !hint && r.band === 'clear' && r.score < 97) { const d = diff.find(d => !d.said && !T.s.some(x => fold(x) === fold(d.t).trim()) && LESSOK[E.l].test(fold(d.t)) === false && !alsoSays(E, S, r, R, U, T, R.at.map((x, q) => q).filter(q => R.at[q] >= d.at && R.at[q] < d.at + d.n))); if (d) note('less', { want: d.t, said: '' }, 84); }
      if (!E.C && a.L && !(hint && hint.want)) for (const d of diff) {
        const w = fold(d.t).trim(), qs = R.at.map((x, q) => q).filter(q => R.at[q] >= d.at && R.at[q] < d.at + d.n), who = E.l === 'es' && whoEs(w), v = fold(d.said || (who ? U.more.map(m => T.s[m[1]]).find(x => { const y = whoEs(fold(x)); return y && y[0] === who[0]; }) || '' : '')).trim(); if (!v || v === w) continue; const y = who && whoEs(v);
        if (E.l === 'en' ? /^(near far|far near)$/.test(w + ' ' + v) && !/\bnot (very |too |so )?(far|near)\b/.test(heard) : /^(much[oa]s? poc[oa]s?|poc[oa]s? much[oa]s?|cerca lejos|lejos cerca)$/.test(w + ' ' + v) && !/\bun poc/.test(heard)) { note('word', { want: d.t, said: d.said }, 59, true); break; }
        if (((y && y[0] === who[0] && ((y[1] === 1) !== (who[1] === 1) || (y[1] !== who[1] && said1(a.L.t, d.at)))) || (E.l === 'en' && (/^(for from|from for|your my|my your)$/.test(w + ' ' + v) || (w === 'can' && v === 'could' && !/\bcould (i|you|we|they|he|she)\b/.test(heard))))) && (!alsoSays(E, S, r, R, U, T, qs) || (y && y[1] !== 3 && new RegExp('(^| )(mi|tu|su|el|la) (?!no )\\S+ ' + v + '( |$)').test(heard)))) { note(v === 'could' ? 'tense' : 'word', { want: d.t, said: d.said || v }, 84); break; }
      }
      if (r.x && r.x.P && CLOCKN[E.l].test(r.x.P.t) && noHour(E, r, T)) note('word', { want: '', said: '' }, 59, true);   // let's meet at sixty：没有六十点
      if (!E.C) { const d = diff.find(d => fold(d.said).trim() === 'no' && !/^(no|not|yes|si|sorry|well|oh|ok|good|great|and|y)\b/.test(fold(d.t))); if (d) note('word', { want: d.t, said: d.said }, 59, true); }   // five books / no books
      if (!E.C && a.L) { const U = E.l === 'en' ? /^(night|day|hour|minute|week|month|year)s?$/ : /^(noche|dia|hora|minuto|semana|mes|ano)(e?s)?$/, all = () => fold([a.L.t].concat(...a.L.cuts.map(c => [].concat(...c.map(p => (p.ways || []).map(w => w.P.t))))).join(' ')), q = T.s.findIndex((w, k) => k && U.test(fold(w)) && found(E, T, S.L, 'N').some(f => f.j === k)); if (q > 0 && !all().split(/[^\p{L}]+/u).some(w => U.test(w) && U.exec(w)[1] === U.exec(fold(T.s[q]))[1])) note('word', { want: '', said: T.o[q] }, 59, true); }   // a table for two nights：多说了一个「晚」
      if (E.l === 'es') { const g = genderOff(E, a, r, T); if (g) note(/^amig/i.test(g.want) ? 'word' : 'form', g, 84); }
      if (E.l === 'ja' && a.L) { const f = t => (t.match(/[月火水木金土日]曜日?(?:[、,とか・\s]+[月火水木金土日]曜日?)*/g) || []).map(x => x.match(/[月火水木金土日](?=曜)/g).sort().join('')), x = f(a.L.t), y = f(T.raw); if (x.length > 1 && x.length === y.length && x.join() !== y.join() && x.slice().sort().join() === y.slice().sort().join()) note('word', { want: x[0].length === 1 ? x[0] + '曜日' : '', said: y[0].length === 1 ? y[0] + '曜日' : '' }, 59, true); }   // 月曜日？いいえ、火曜日です：说倒了
      if (!E.C) { const near1 = E.l === 'en' ? [/^(this|these)$/, /^(that|those)('s| is)?$/] : [/^(este|esta|esto|estos|estas)$/, /^(ese|esa|eso|esos|esas)$/], d = diff.find(d => near1.some((re, x) => re.test(fold(d.t)) && near1[1 - x].test(fold(d.said)))); if (d) note('pointer', { want: d.t, said: d.said }, 84); }
      if (E.C) {
        const p = points(E, R.s.join('').replace(/^那[，、]/, '')), h = points(E, heard.replace(/^那个(?=[我你他])/, '')); if (p.length && h.length && h.some(x => !p.includes(x)) && p.some(x => !h.includes(x))) { const q = R.s.findIndex((c, k) => U.bad[k] && /[这那哪こそあれの]/.test(c)); note('pointer', q >= 0 ? word(q) : {}, 84, new Set(p).size > 1 || (!a.L && twins(E, S, a)) || (a.L && a.L.ids.length === 1 && twins(E, S, a))); }
        else if (new Set(p).size > 1 && p.length === h.length && p.join() !== h.join()) note('pointer', {}, 84, true);
      }
      if (!E.C && diff.length > 1 && r.slots && Object.values(r.slots).includes('?') && diff.some(d => !d.said && /^(en|de|a|from|in|to)$/i.test(d.t))) note('word', { want: diff[0].t, said: diff[0].said }, 59, true);   // 地名没见过，前面的词还漏了一个、错了一个：那不是地名
      if (E.l === 'ja' && r.x) {                                                          // 只对上「おねがいします」这样的尾巴，要紧的词没说；回答「はい、…できます」不是在问「できますか」
        const own = R.s.map((s, q) => q).filter(q => R.k[q].length && !R.slot[q]), tail = /^(.*?)(を|で)?(おねがいします|ください|です)$/.exec(R.s.map(s => s).join('').replace(/お願い/, 'おねがい').replace(/[。？！]/g, '')); if (tail && tail[1].length >= 2 && !r.x.P.slots) { const n = own.filter(q => R.at[q] < tail[1].length), all = U.A.filter(u => u[0] !== null && n.includes(u[1])).length, hit = U.hit.filter(u => u >= 0 && n.includes(U.A[u][1])).length; if (r.band === 'near' && all > 1 && hit < all * .34) note('less', { want: tail[1], said: '' }, 59, true); }
        if (/か$/.test(R.t.replace(/[。？！]/g, '')) && /^(はい|いいえ)/.test(T.raw) && !/[かの][。？?！\s]*$|[？?]/.test(T.raw)) note('less', { want: 'か', said: '' }, 59, true);
      }
      if (E.l === 'en' && r.x && r.x.P.keys.includes('can') && !r.x.P.neg && !/\b(can|could|able|cannot|can't|cant|may)\b/.test(heard) && !S.acc.some(b => b.id === a.id && !b.P.keys.includes('can') && b.P.m > 1)) note('less', { want: 'can', said: '' }, 59, true);
      if (E.l === 'ja' && /かったでした/.test(heard) && !/かったでした/.test(R.t)) note('form', { want: 'かったです', said: 'かったでした' }, 84);
      if (E.l === 'zh' && /不会(?=[吃喝])/.test(heard) && !/会/.test(R.t) && /不/.test(R.t)) note('word', { want: '不', said: '不会' }, 84);
      if (E.l === 'en') { const m = /\bi(?:'m| am) (like|love|want|have|live|need|speak|know|think|play|eat|drink|go|see|come|work|study)\b/.exec(heard); const g = !m && /\b(?:like|love|enjoy|hate)s? (read|cook|swim|sing|draw|bake|hike|cycle|play|paint|write|eat|ride|jog|climb|ski|skate|watch|listen|take|go|do|meet|see|speak|learn|study)\b/.exec(heard); if (g && !R.k.some(k => k.includes(ENSAME[g[1]] || g[1]))) note('form', { want: g[1].replace(/(?<=[^e])e$/, '').replace(/(swim|jog)$/, x => x + x.slice(-1)) + 'ing', said: g[1] }, 84); if (m && !m[0].split(' ').slice(0, -1).every(w => R.s.map(x => x.toLowerCase()).includes(w))) note('form', { want: 'I ' + m[1], said: m[0].replace(/^i/, 'I') }, 84); }
    }
    if (E.C && pass && !a.L && /^num\./.test(a.c)) { const n = []; let e = i; found(E, T, S.L, 'N').filter(f => /^n\.\d+$/.test(f.id)).sort((p, q) => p.i - q.i || q.j - p.j).forEach(f => { if (f.i >= e && f.j <= j) { n.push(+f.id.slice(2)); e = f.j; } }); const lo = Math.min(...n); if (n.length > 2 && n.some((x, k) => k && x <= n[k - 1] && x !== lo)) note('word', diff.length ? { want: diff[0].t, said: diff[0].said } : {}, 59, true); }   // 数说倒了（一、三、二）不算会数
    if (E.l === 'zh' && pass) {                                                         // 多了一个「不、没、别」：不坐四路 不是「坐四路」。开头回一句「不是，…」「不用了」的不算
      let h = i; while (h > 0 && !T.brk[h - 1]) h--; const cl = t => t.replace(/(^|，)不是(?:，?不是|的)(?=，|$|[我你您他她它这那今明昨后现星周礼往在是也然有])/g, '$1不是').replace(/(^|，)没有?了(?=，|$|[我你您他她它这那今明昨后现星周礼附可有好])/g, '$1没有').replace(/对不(?![是对])|不错|没错|不过|差不多|不久|有没有/g, '').replace(/不[，]?不/g, '不'), strip = t => String(t).replace(/(^|，)(?:不是|没有|不用了?|不要了?|没事了?|不行|不对|不知道|不会|不)(?=，|$|[我你您他她它这那今明昨后现星周礼谢对好]|有(?!没)|可是|附近)/g, '$1'), z = strip(cl(T.s.map((c, k) => c + (T.brk[k] ? '，' : '')).slice(a.L ? 0 : h, a.L ? T.n : j).join(''))), w = a.L ? a.L.t.replace(/[。！？]/g, '，').replace(/^[^，]*，/, strip) : a.P.t, no = a.L && /^不是[，。]/.test(a.L.t) && /^不是(?![我你您他她这那])/.test(z) && !/^不是[^，是]+是/.test(z);
      let d = negs(E, z) - negs(E, cl(w)) - (no ? 1 : 0); if (d > 0 && a.L) a.L.cuts.forEach(c => c.forEach(p => (p.ways || []).forEach(v => { const t = v.P.t.replace(/[。，！？….!?\s]/g, ''); if (d > 0 && !/\{/.test(t) && negs(E, cl(t)) - negs(E, cl(a.L.T.s.slice(p.i, p.j).join(''))) >= d && z.replace(/，/g, '').includes(t)) d = 0; })));
      if (d > 0 && !(a.P && [].concat(...T.k.slice(i, j)).join() === a.P.keys.join())) note('word', { want: '', said: (/[不没别]/.exec(z) || [''])[0] }, 59, true);
    }
    if (E.l === 'zh' && pass) {                                                         // 做过的事说成想做的，不是这一句；了、过 漏了，最多差一点
      const w = a.L ? a.L.t : a.P.t, z = T.s.slice(a.L ? 0 : i, a.L ? T.n : j).join(''), X = /想(?=[吃喝买去见看做住坐学玩带回])/g; if (/[了过]/.test(w) && cntOf(z, X) > cntOf(w, X)) note('word', { want: '', said: '想' }, 59, true);
      else if (cntOf(z, /[了过啦]/g) < cntOf(w, /[了过啦]/g)) { const g = diff.find(d => /[了过]$/.test(d.t) && /[吃喝买去见看做玩来打忘带][了过]$/.test(w.slice(0, d.at + d.n)) && !/[了过啦]/.test(d.said || '')); if (g && r.how !== 'tone') note('tense', { want: g.t, said: g.said }, 84); else if (/过/.test(w) && !/过/.test(z) && /国/.test(z)) note('tense', { want: '过', said: '' }, 84); }   // 你去中国吗：「国」听着像「过」
      const Z = /[去吃喝看见买做玩学](?:过(?!马路|街|桥|河|年|节|生日|来|去)|了(?!吗|吧|$))/g; if (cntOf(z, Z) > cntOf(w, Z) && !(a.L ? a.L.cuts.some(P => P.some(p => (p.ways || []).some(v => /[了过]/.test(v.P.t)))) : S.acc.some(b => b.id === a.id && /[了过]/.test(b.P.t)))) note('tense', { want: '', said: /[去吃喝看见买做玩学]过/.test(z) ? '过' : '了' }, 84);   // 我去学校 / 我去过学校（去过马路的「过」是走过去，不算）
    }
    if (pass && !hint && E.C && r.band === 'clear' && r.score < 98) {                   // 实词说错了一个（几点买晚饭 / 几点吃晚饭），句子再长也最多差一点
      const bare = t => String(t).replace(E.l === 'zh' ? /[的地得了着过呢啊吧吗呀啦嘛很也都就还太真最好个一这那哪里儿边在是有和跟，。！？]/g : /[はがをにへでのもとねよかな、。！？っー]|です|ます/g, ''), g = diff.find(d => bare(d.t) && bare(d.said) && bare(d.t) !== bare(d.said)); if (g) note('word', { want: g.t, said: g.said }, 84);
    }
    if (!hint && diff.length && r.band !== 'clear') { const g = diff[0]; hint = { kind: r.how === 'tone' ? 'tone' : g.said ? 'word' : 'less', want: g.t, said: g.said }; }
    if (a.L && diff.length) { const b = S.acc.find(b => b.L && b.id === a.id); if (b && b !== a && diff.some(d => b.L.t.slice(d.at, d.at + d.n) !== d.t)) { const R0 = refOf(E, b), D0 = diffOf(E, R0, lineUp(E, R0, T, i, j, null), T, hidden); diff.length = 0; diff.push(...D0); if (hint && hint.want && !b.L.t.includes(hint.want)) hint = Object.assign({}, hint, D0.length ? { want: D0[0].t, said: D0[0].said } : { want: '' }); } }
    const s = pass ? Math.min(r.score, cap) : r.score; r = Object.assign({}, r, { hint, diff: r.band === 'clear' && s >= CLEAR && !hint ? NONE : diff, near: a });
    if (pass && a.link && r.ids.every(x => S.links.has(x))) return Object.assign(r, { band: 'other', score: 59, rival: null, ids: [], hint: { kind: 'less', want: '', said: '' } });
    if (!pass) return r; if (no) return Object.assign(r, { band: 'other', score: Math.min(59, s), rival: null, ids: [] }); return Object.assign(r, { score: s, band: s >= CLEAR ? 'clear' : 'near' });
  }
  const RANK = { no: 0, other: 1, near: 2, clear: 3 }, BOKU = /(^|[^ぁ-ゖ])(僕|ぼく|ボク|俺|おれ|オレ|あたし|アタシ|わたくし)(?=[はもがの])/;   // 男孩说「僕は」和「わたしは」一样
  // 漏了也不要紧的小词
  const LESSOK = { en: /^(.{1,3}|does|that|this|then|very|really|please|some|also|just|there|they|your|it's|i'll|o'clock|years|today|maybe)$/, es: /^(.{1,3}|para|esta|estas|este|esto|estos|tambien|ahora|luego|entonces|favor|unos|unas|pero|como|ella|ellos|nosotros|usted|mucho|mucha|hoy|pues|anos)$/ };
  // 西语的动词说的是谁：[哪个动词, 1 我 / 2 你 / 3 他]
  const WHOES = new Map(); 'soy eres es|estoy estas esta|tengo tienes tiene|voy vas va|hago haces hace|quiero quieres quiere|puedo puedes puede|fui fuiste fue|estuve estuviste estuvo'.split('|').forEach((L, n) => L.split(' ').forEach((w, p) => WHOES.set(w, [n, p + 1])));
  const whoEs = w => { const x = WHOES.get(w), m = x ? null : /^(llev|lleg|levant|acuest|trabaj|estudi|habl|com|viv|necesit|descans|cen|bail|cant|nad|entiend|esper|llam|pag|compr|viaj|cocin)(o|as|es|a|e)$/.exec(w); return x || (m ? [m[1], m[2] === 'o' ? 1 : /s$/.test(m[2]) ? 2 : 3] : null); };
  // 说错了自己改口（twenty two, no, thirty two）：只看改完以后的。前后说的是同一类东西、或者从头再说一遍，才算改口；这一句里本来就有这个词的不算
  const OOPS = { en: /[\s,.!?]+(?:(?:oh |um |uh )?no[\s,.]+(?:(?:wait|sorry|no)[\s,.]+)?(?:i (?:mean|meant)[\s,.]+)?|(?:sorry[\s,.]+)?i (?:mean|meant)[\s,.]+|(?:oops|wait)[\s,.]+)/i, es: /[\s,.!?]+(?:(?:ay |eh )?no[\s,.]+(?:perd[oó]n[\s,.]+|espera[\s,.]+)?(?:digo[\s,.]+|quiero decir[\s,.]+)?|perd[oó]n[\s,.]+(?:digo[\s,.]+|quiero decir[\s,.]+)?|(?:digo|quiero decir|mejor dicho)[\s,.]+)/i,
    ja: /[、。\s]*(?:あ、?|あっ、?)?(?:いいえ|いえ|いや|違う|違います|ちがう|ちがいます|じゃなくて|ではなくて|間違えた|まちがえた|間違えました)[、。\s]*/, zh: /[，。,.\s]*(?:啊|哦|噢)?(?:不对|不是|说错了|错了|我是说|哦不|不不)[，。,.\s]*/ };
  function mended(E, S, h) {
    const m = OOPS[E.l].exec(h); if (!m || !m.index || m.index + m[0].length >= h.length || (E.l === 'zh' && /不是$/.test(m[0]) && !/^[零〇一二两三四五六七八九十百千\d点半路号块月周星期礼拜日天]+$/.test(h.slice(0, m.index)) && !(/我/.test(h.slice(0, m.index)) && /^我/.test(h.slice(m.index + m[0].length))))) return null; const b = h.slice(0, m.index), a = h.slice(m.index + m[0].length), B = heardOf(E, S, b), A = heardOf(E, S, a); if (!B.n || !A.n) return null;
    if (E.l === 'es' && /^\s*no\s+$/i.test(m[0]) && (/^(me|te|le|se|nos|voy|va|puedo|puede|hago|hace|quiero|quiere|sabe|hablo|habla|como|vivo|vive|trabajo|trabaja|estudio|estudia|descanso|bailo|canto|nado|leo|salgo|ceno|entiendo|necesito|necesita|llevo|lleva|llego|llega|funciona|sale)$/.test(fold(A.s[0])))) return null;
    const k = (T, q) => T.k[q].join(' '), join = p => glue(E, B.o.slice(0, p)) + (E.C || !p ? '' : ' ') + a;
    for (let p = 0; p < B.n; p++) if (k(A, 0) && k(B, p) === k(A, 0) && (p === 0 || (A.n > 1 && p + 1 < B.n && k(B, p + 1) === k(A, 1)))) return join(p);
    if (!E.C && A.n > 1 && /^(the|at|on|in|for|to|number|bus|of|el|la|los|las|de|a|al|en|para|por|un|una)$/.test(fold(A.s[0]))) for (let p = 1; p + 1 < B.n; p++) if (k(B, p) === k(A, 0) && Object.keys(S.L.cls).some(c => c !== 'name' && c !== 'who' && found(E, B, S.L, c).some(f => f.i === p + 1 && found(E, A, S.L, c).some(g => g.i === 1 && g.id !== f.id)))) return join(p);
    // at work, no, at home：同一个小词后面，两边都是认得的地方 / 事情（中间可以有 the），不是同一类也算改口
    if (!E.C && A.n > 1 && /^(at|in|on|to|by|with|for|en|a|al|con|para|por)$/.test(fold(A.s[0]))) { const val = (T, q) => { const z = /^(the|my|a|el|la|los|las|mi|un|una)$/.test(fold(T.s[q] || '')) ? q + 1 : q, o = []; Object.keys(S.L.cls).forEach(c => { if (c !== 'name' && c !== 'who' && c !== 'word') found(E, T, S.L, c).forEach(f => { if (f.i === z || f.i === q) o.push(f.id); }); }); return o; }; for (let p = B.n - 1; p > 0 && p >= B.n - 4; p--) if (k(B, p) === k(A, 0)) { const x = val(B, p + 1), y = val(A, 1); if (x.length && y.length && !x.some(v => y.includes(v))) return join(p); } }
    const none = !E.C && /^\s*no\s+$/i.test(m[0]) && !/^(the|a|an|my|your|his|her|one|to|at|on|in|el|la|los|las|un|una|mi|tu|su|al|del|en|para)$/.test(fold(A.s[0]));   // no sister / no hermana：是「没有」，不是改口；数、星期几、国家、颜色才算
    for (const c of Object.keys(S.L.cls)) { if (c === 'name' || c === 'who' || (none && !/^(n|day|month|country|lang|colou?r|city|isle|when)$/.test(c))) continue; const f = found(E, B, S.L, c).slice().sort((x, y) => y.j - x.j)[0], g = f && found(E, A, S.L, c).find(x => x.i === 0 && x.id !== f.id); if (!g || B.n - f.j > 3) continue; let ok = true; for (let q = f.j; q < B.n; q++) if (g.j + q - f.j < A.n && k(B, q) !== k(A, g.j + q - f.j)) ok = false; if (ok) return join(f.i) + (g.j === A.n && f.j < B.n ? (E.C ? '' : ' ') + glue(E, B.o.slice(f.j)) : ''); }
    return null;
  }
  // 替代说法可能省掉前半句或把 mi 换成 el。对照原句逐处看，别让另一处相同的词抵消这次替换。
  const CONTRAST = {
    en: [/\b(?:here|there)\b/g, /\b(?:yes|no)\b/g, /\b(?:before|after)\b/g, /\b(?:early|late)\b/g, /\b(?:left|right)\b/g, /\b(?:yesterday|tomorrow)\b/g, /\b(?:morning|evening)\b/g, /\b(?:my|your|his|her)\b/g, /\b(?:i|you|he|she)\b/g],
    es: [/\b(?:mi|tu|su)\b/g, /\b(?:antes|despues)\b/g, /\b(?:izquierda|derecha)\b/g, /\b(?:ayer|manana)\b/g, /\b(?:aqui|alli|ahi)\b/g],
    ja: [/こちら|そちら|あちら|ここ|あそこ|そこ/g, /これ|それ|あれ/g, /この|その|あの/g, /わたし|あなた|彼女?|私/g, /昨日|明日/g, /左|右/g, /の(?:まえ|あと)/g],
    zh: [/以前|以后/g, /早上|晚上/g, /昨天|明天/g, /左|右/g, /这|那/g, /我|你|他|她/g]
  };
  function feedback(E, S, r, h) {
    const pass = r.band === 'clear' || r.band === 'near';
    // 只给正在练的句型补一个词。补完仍须通过原判定，不能靠相似度猜一个数。
    if (!pass && !r.rude && !E.C) {
      const t = S.acc[0]?.P.t || '', missing = E.l === 'es' && /^Son las \{N/.test(t) && /^son (?!las\b)/i.test(h) ? 'las' :
        E.l === 'en' && /^I often \{ACT/.test(t) && /^i often chess\b/i.test(h) ? 'play' : '';
      if (missing) {
        const at = missing === 'las' ? 4 : 8, q = one1(E, S, h.slice(0, at) + missing + ' ' + h.slice(at));
        if (q.band === 'clear' && (q.slots.N || q.slots.ACT)) return Object.assign({}, q, { band: 'near', score: 80, T: r.T,
          hint: { kind: 'less', want: missing, said: '' }, diff: [{ t: missing, at, n: missing.length, said: '' }] });
      }
    }
    const a = pass ? S.acc.find(x => x.id && x.id === r.id) || r.a : r.near;
    if (!a || r.bare || r.how === 'tone' || (!pass && (!a.L || !r.diff || r.diff.length !== 1 || r.rude || (r.name && r.name.length)))) return r;
    const l = E.l, w = a.P.t, x = E.C ? w : fold(w), y = E.C ? h : fold(h);
    const mark = (at, t, said, kind = 'word') => {
      if (!pass) {
        // 只把其余部分完全相同的固定句拉回差一点，开放的格子、另一道题仍由原来的判定处理。
        if (!E.C && kind === 'word' && (r.rival || /^(my|your|his|her|he|she)$/i.test(t))) return r;
        if (key0(x.slice(0, at) + (E.C ? said : fold(said)) + x.slice(at + t.length)) !== key0(y) || !a.L || rude(E, r.T, 0, r.T.n)) return r;
        r = Object.assign({}, r, { a, id: a.id, i: a.i, ids: a.L.ids.slice(), slots: {}, also: [], rival: null, marks: [], how: 'whole', score: 75 });
      }
      return Object.assign({}, r, { band: 'near', score: Math.min(84, r.score),
        hint: { kind, want: t, said }, diff: [{ at, t, n: t.length, said }] });
    };
    if (pass && l === 'en' && /^i saw \{thing:un\}/.test(x) && /^i saw park\b/.test(y)) return mark(6, 'a', '', 'less');
    if (l === 'es' && pass) {
      const one = /\bson las (uno|una|1)\b/.exec(y);
      if (one && /las \{N/.test(w)) return mark(0, 'Es la una', one[0], 'form');
      if (/^¿?que (hiciste|hizo|hicieron)\b/.test(y) && /^(time\.tomorrow|time\.nextweek)$/.test(r.slots.WHEN)) {
        const next = r.slots.WHEN === 'time.tomorrow';
        return mark(w.indexOf('{WHEN}'), next ? 'ayer' : 'la semana pasada', next ? 'mañana' : 'la próxima semana', 'tense');
      }
    }
    if (x === y || a.P.slots || !a.id) return r;
    if (a.L && !E.C && r.diff?.length === 1 && /^(not|no)$/i.test(r.diff[0].t) && !r.diff[0].said) {
      const d = r.diff[0]; return mark(d.at, d.t, '', 'less');
    }
    for (const re of CONTRAST[l]) {
      const p = [...x.matchAll(re)]; if (!p.length) continue;
      const q = [...y.matchAll(re)]; if (p.length !== q.length) continue;
      const k = p.findIndex((m, i) => m[0] !== q[i][0]); if (k < 0) continue;
      const b = p[k], c = q[k];
      if (l === 'ja' && /^(私|わたし)$/.test(b[0]) && /^(私|わたし)$/.test(c[0])) continue;
      if (l === 'zh' && /[他她]/.test(b[0]) && /[他她]/.test(c[0])) continue;
      if (!a.L && key0(x.slice(0, b.index) + c[0] + x.slice(b.index + b[0].length)) !== key0(y)) continue;
      if (!pass && l === 'zh' && /[这那]/.test(b[0])) continue;
      if (S.acc.some(v => v.id === a.id && (key0(v.P.t) === key0(h) || (!a.L && key0(h).endsWith(key0(v.P.t)) && [...fold(v.P.t).matchAll(re)].some(m => m[0] === c[0]))))) return r;
      return mark(b.index, w.slice(b.index, b.index + b[0].length), h.slice(c.index, c.index + c[0].length));
    }
    if (!pass) return r;
    if (l === 'zh') {
      const z = key0(y), p = key0(x);
      if (z.length !== p.length && z.replace(/[不没]/g, '') === p.replace(/[不没]/g, '')) {
        let i = 0; while (z[i] === p[i]) i++;
        const at = [...w.matchAll(/\p{L}|\d/gu)][i]?.index;
        if (at != null) return mark(at, p.slice(i, i + (p.length > z.length ? 2 : 1)), z.slice(i, i + (z.length > p.length ? 2 : 1)));
      }
      if (x.includes('一碗面') && z.includes('一面')) return mark(x.indexOf('一碗面') + 1, '碗', '', 'less');
    }
    if (l === 'ja') {
      for (const [want, said] of [['できます', 'でます'], ['どうでしたか', 'どうしたか'], ['かったです', 'ったです']]) {
        if (x.includes(want) && y.includes(said) && !y.includes(want)) return mark(x.indexOf(want), want, said, 'form');
      }
    }
    if (l === 'es') {
      for (const [want, said] of [['libros', 'livros'], ['libro', 'livro'], ['una', 'uma'], ['estas', 'voce esta'], ['el', 'o']]) {
        const m = new RegExp('\\b' + want + '\\b').exec(x), b = m && new RegExp('\\b' + said + '\\b').exec(y);
        if (b && !lowWords(y).includes(want)) return mark(m.index, w.slice(m.index, m.index + want.length), h.slice(b.index, b.index + said.length));
      }
    }
    if (!E.C) {
      const re = l === 'es' ? /\b(a |son )las (?=\w+ y (media|cuarto)|\w+ de la (manana|tarde|noche))/ : /\b(?:(saw )a (?=park\b)|((?:often|always|sometimes|usually) )\w+ (?=chess\b))/;
      const m = re.exec(x);
      if (m) {
        const at = m.index + (m[1] || m[2]).length, t = w.slice(at, m.index + m[0].length - 1);
        if (lowWords(y).join(' ').includes(lowWords(x.slice(0, at) + x.slice(at + t.length)).join(' '))) return mark(at, t, '', 'less');
      }
    }
    return r;
  }
  // 一个字块可以写原文或假名。先对教材注音，免得「いえ」「いま」被拆成插话。
  function sameKana(E, S, h) {
    const clean = s => [...jaNum(s.normalize('NFKC'))].filter(c => !ISPUN.test(c)).map(toHira).join('');
    const s = clean(h); if (!s) return null;
    for (const a of S.acc) {
      const P = a.P, x = P.seg; if (!x || P.slots || !x.r.length || !x.r.every(Boolean)) continue;
      if (!P.kana) P.kana = x.seg.map((t, i) => [clean(t), clean(x.r[i])]);
      let at = [0];
      for (const pair of P.kana) {
        at = [...new Set(at.flatMap(i => pair.filter(w => s.startsWith(w, i)).map(w => i + w.length)))];
        if (!at.length) break;
      }
      if (at.includes(s.length)) return a;
    }
    return null;
  }
  const one = (E, S, h) => {
    if (E.l === 'zh') h = h.replace(/\p{Script=Han}/gu, c => SIMPLE.get(c) || c);
    let r = one1(E, S, h); if (E.l === 'zh' && r.band !== 'clear' && r.band !== 'near' && /点\s*(30|三十)\s*分/.test(h)) { const q = one1(E, S, h.replace(/点\s*(30|三十)\s*分/g, '点三十\u0002分')); if (q.band === 'clear' || q.band === 'near') r = q; }
    let x = h; for (let n = 0; n < 3; n++) { if ((r.band === 'clear' || r.band === 'near') && r.a && OOPS[E.l].test((r.a.L ? r.a.L.t : r.a.P.t).replace(/[^\p{L}\p{N}'’]+/gu, ' ').trim().replace(/^\S+$/, ''))) break; const y = mended(E, S, x); if (!y || y === x) break; r = one1(E, S, x = y); }
    if (E.l === 'zh' && r.band !== 'clear' && r.band !== 'near') { const q = sameSyl(E, S, heardOf(E, S, h)); if (q) { const z = after(E, S, q); if ((z.band === 'clear' || z.band === 'near') && !z.hint) { const d = z.diff && z.diff[0]; z.hint = { kind: 'tone', want: d ? d.t : '', said: d ? d.said : '' }; } return z; } }
    if (E.l === 'ja' && r.band !== 'clear') {
      const a = sameKana(E, S, h);
      if (a) return one1(E, S, a.P.t);
    }
    return feedback(E, S, after(E, S, r), h);
  };
  // 开头先道个歉、先把那个数说一遍（Dos. Por dos noches.），后面那句说全了就算全
  const LEAD = { en: /^\s*(?:oh,?\s+)?(?:sorry|i'm sorry)[\s,.!]+(?=\S)/i, es: /^\s*(?:ay,?\s+)?(?:perdón|perdona|disculpa|disculpe|lo siento)[\s,.!]+(?=\S)/i, ja: /^\s*(?:すみません|すいません|ごめんなさい|ごめん)[、。\s]*(?=\S)/, zh: /^\s*(?:不好意思|对不起|抱歉)[，。\s]*(?=\S)/ };
  // 英语、西语：四个词以上的一句，别的都对，只有一个词听岔了一个字母（left / lest、tall / tail）：差一点。换成了另一样教过的东西、反义词的不算
  const SLIPNO = /^(kansado kasado|konmigo kontigo|yego yevo|llego llevo|hotel hostel|hostel hotel|tired tried)$/;
  function slip1(E, S, T) {
    if (E.C) return null; const ks = [], of = []; T.k.forEach((L, q) => L.forEach(k => { ks.push(k); of.push(q); })); if (ks.length < 4) return null;
    for (const a of S.acc) {
      if (a.P.slots || a.P.m !== ks.length) continue; const x = ks.findIndex((k, q) => k !== a.P.keys[q]); if (x < 0 || ks.some((k, q) => q > x && k !== a.P.keys[q])) continue;
      const k = ks[x], w = a.P.keys[x]; if (k.length < 4 || w.length < 4 || lev(k, w) !== 1 || k[0] !== w[0] || k.replace(/s$/, '') === w.replace(/s$/, '')) continue; const y = [...w].findIndex((c, q) => c !== k[q]); if (k.length === w.length ? /[aeiou]/.test(w[y]) && /[aeiou]/.test(k[y]) : k.length > w.length && /[aeiou]/.test(k[y])) continue;   // 头一个字母不同（talk / walk）、换了元音（vemos / vamos）的是另一个词
      const want = inPair(E, a.P.t), V = verbOf(E); if (otherPair(inPair(E, glue(E, T.s)), want, want) || (V.has(k) && V.has(w)) || ((S.known.has(k) || S.L.all.has(k)) && k.replace(/rr/g, 'r') !== w.replace(/rr/g, 'r') && !/^(shop stop|park part|tail tall|older order|korea korean|pelo pero)$/.test([k, w].sort().join(' '))) || SLIPNO.test([k, w].sort().join(' ')) || (a.L && otherWhen(E, S, T, a.L))) continue;
      const r = one0(E, S, T.s.map((s, q) => (q === of[x] ? w : s)).join(' ')); if (r.band === 'clear' || r.band === 'near') return Object.assign({}, r, { band: 'near', score: Math.min(r.score, 76), T, hint: null });
    }
    return null;
  }
  function one1(E, S, h) { if (E.l === 'ja') h = h.replace(/[一二三四五六七八九〇]*〇[一二三四五六七八九〇]*/g, w => [...w].map(c => '〇一二三四五六七八九'.indexOf(c)).join('')).replace(/(^|[^\d:])(\d+)[、,，\s]+(?=\2[時月日分人名番回枚泊歳])/g, '$1'); let r = one0(E, S, h); if (E.l === 'zh' && r.band !== 'clear' && /[^\s，。！!？?,.；;]啦/.test(h)) { const q = one0(E, S, h.replace(/啦(?=\s*(?:[，。！!？?,.；;]|$))/g, '了')); if ((q.band === 'clear' || q.band === 'near') && !(r.band === 'near' && r.score >= q.score)) r = q; }   // 迟到啦 = 迟到了
    if (E.l === 'ja' && r.band !== 'clear' && r.band !== 'near' && /(行|い|買|か|会|あ)った\s*[。！!]?\s*$|(見|食べ|来|[^ま]し)た\s*[。！!]?\s*$/.test(h)) { const q = one0(E, S, h.replace(/行った(?=\s*[。！!]?\s*$)/, '行きました').replace(/買った(?=\s*[。！!]?\s*$)/, '買いました').replace(/会った(?=\s*[。！!]?\s*$)/, '会いました').replace(/(見|食べ|来|[^ま]し)た(?=\s*[。！!]?\s*$)/, '$1ました')); if (q.band === 'clear' || q.band === 'near') r = Object.assign({}, q, { band: 'near', score: Math.min(q.score, 84), soft: true }); }   // 行った = 行きました
    if (E.l === 'ja' && r.band !== 'clear' && r.band !== 'near' && S.lines.some(b => /(です|ます)ね/.test(b.L.t))) { const q = one0(E, S, h.replace(/(です|ます)(?![かねよがけ])/g, '$1ね')); if (q.band === 'clear' || q.band === 'near') r = Object.assign({}, q, { band: 'near', score: Math.min(q.score, 84) }); }
    if (E.l === 'ja' && r.band !== 'clear' && r.band !== 'near' && /^\s*(?:わたし|私|僕|ぼく|俺)は、?\s*(?=\S)/.test(h)) { const q = one0(E, S, h.replace(/^\s*(?:わたし|私|僕|ぼく|俺)は、?\s*/, '')); if ((q.band === 'clear' || q.band === 'near') && q.a && !(q.a.L && /は/.test(q.a.L.t)) && !(q.a.P && !q.a.L && /は|\{KIN|\{NAME/.test(q.a.P.t)) && /(ます|ました|ません|ませんでした|たいです|好きです)[。！!]?$/.test(q.a.L ? q.a.L.t : q.a.P.t)) r = Object.assign({}, q, { score: Math.min(q.score, 97) }); }
    if (E.l === 'zh' && r.band !== 'clear' && /(?:周|礼拜)[一二三四五六日天]|星期日|[哪那这]儿(?![子女童])|您(?!好)/.test(h)) { const q = one0(E, S, h.replace(/(?:(?<![每一二两三四五六七八九十上下这几])周|礼拜)(?=[一二三四五六日天])/g, '星期').replace(/([哪那这])儿(?![子女童])/g, '$1里').replace(/星期日/g, '星期天').replace(/您(?!好)/g, '你')); if (RANK[q.band] > RANK[r.band] || (q.band === r.band && q.score > r.score)) r = q; }   // 周三、礼拜三 = 星期三
    if (E.l === 'zh' && r.band !== 'clear' && r.band !== 'near') { const y = h.replace(/可不可以/g, '可以').replace(/喜不喜欢/g, '喜欢').replace(/([能会要想有是去吃喝来好远贵忙累疼])[不没]\1/g, '$1'), z = y !== h ? y.replace(/[呢啊呀]?\s*[？?]?\s*$/, '吗？') : /[呢]\s*[。.!！]?\s*$/.test(h) && !/[什怎哪谁几多吗]/.test(h) && !/^\s*[我你您他她它们妈爸]{1,3}\s*呢/.test(h) ? h.replace(/呢\s*[。.!！]?\s*$/, '') : ''; if (z && z !== h) { const q = one0(E, S, z); if (q.band === 'clear' || q.band === 'near') r = Object.assign({}, q, { score: Math.min(q.score, 97) }); } }   // 能不能 = 能…吗，在那边呢 = 在那边
    if (E.l === 'ja' && r.band !== 'clear' && r.band !== 'near' && /時\s*(30|三十)分/.test(h.normalize('NFKC'))) { const q = one0(E, S, h.normalize('NFKC').replace(/時\s*(30|三十)分/g, '時半')); if (q.band === 'clear' || q.band === 'near') r = q; }   // 8時30分 = 8時半
    if (E.l === 'ja' && r.band !== 'clear' && BOKU.test(h)) { const m = BOKU.exec(h), q = one0(E, S, h.replace(BOKU, '$1わたし')); if (RANK[q.band] > RANK[r.band] || (q.band === r.band && q.score > r.score)) { const o = q.T.o.slice(); let k = 0; while (k < q.T.n && !/^わたし/.test(q.T.s[k])) k++; if (k < q.T.n) o[k] = m[2]; r = Object.assign({}, q, { T: Object.assign({}, q.T, { o, raw: h }) }); } }
    if (E.l === 'es' && r.band !== 'clear' && r.band !== 'near' && /\d:(30|15)(?!\d)/.test(h)) { const q = one0(E, S, h.replace(/(\d+):(30|15)(?!\d)/g, (m, a, b) => a + (b === '30' ? ' y media' : ' y cuarto'))); if (q.band === 'clear' || q.band === 'near') r = q; }   // a las 9:30 = a las nueve y media
    if (r.band === 'near') { const w = LEAD[E.l].test(h) ? h.replace(LEAD[E.l], '') : !E.C && (m => m && !/^(no|not|don|sí|si|yes)$/i.test(m[1]) && new RegExp('(^|\\s)' + m[1] + '(?=\\s|$)', 'i').test(m[2]) ? m[2] : '')(/^\s*(\p{L}+)[.,]?\s+(.+)$/u.exec(h)), q = w && one0(E, S, w); if (q && q.band === 'clear' && (E.C || !q.a || !q.a.L || (t => t(q.a.L.t) === t(w))(t => ((/[\p{L}\p{N}]+/u.exec(fold(t)) || [''])[0])))) r = Object.assign({}, q, { score: Math.min(q.score, 97) }); }
    if (r.band !== 'clear' && r.band !== 'near' && r.T) { const q = slip1(E, S, r.T); if (q) r = q; }
    return (r.band === 'clear' || r.band === 'near') && flipped(E, S, h) ? { band: 'other', score: 50, rival: null, ids: [], T: r.T, name: r.name || [] } : r; }
  function one0(E, S, h) {
    const r = first(E, S, reread(E, S, heardOf(E, S, h))); if (r.band === 'clear') return r;
    const x = E.C ? h.replace(SOFT[E.l], '') : (E.l === 'es' ? h.replace(/(^|\s)un\s+poc(o|quito)(?![\p{L}])/giu, ' ').replace(S.lines.length ? /(^|(?<!ei?nta y)\s)un(?=\s+\p{L})/giu : /^\s*una?(?=\s+\p{L})/iu, ' ') : h).split(/\s+/).filter(w => !E.soft.has(fold(w).replace(/[^\p{L}]/gu, ''))).join(' ');
    if (x === h || !x.trim()) return r; const q = first(E, S, reread(E, S, heardOf(E, S, x))); if (E.l === 'zh' && q.bare) return r;   // 「日本很好」不是「日本」
    if (q.band !== 'clear' && q.how !== 'more') return r; const s = Math.round((q.score - 2) * 10) / 10; return Object.assign({}, q, { score: s, band: s >= CLEAR ? 'clear' : 'near' });
  }
  // 「不是 / no」后面没停顿就接着说：是「不是……」，不是「不，……」
  const nay = (E, T, i, j) => { if (j >= T.n || T.brk[j - 1]) return false; const k = [].concat(...T.k.slice(i, j)).join(' '), nx = T.k[j][0]; return E.l === 'es' ? (k === 'no' && nx !== 'yo') || k === 'no ai' : E.l === 'zh' ? /^(bu|bu shi|mei|mei you)$/.test(k) && (!/^(wo|ni)$/.test(nx) || (k === 'bu shi' && /^(的|朋友|妈妈|爸爸|哥哥|姐姐|弟弟|妹妹|儿子|女儿)/.test(T.s.slice(j + 1, j + 3).join('')))) : E.l === 'en' ? /^(not|never)$/.test(k) : false; };
  // 「It's five pens」（问的是价钱）不是「It's five」；「dos y tres」不是「dos」
  const AND = { en: /^and$/, es: /^[ye]$/, ja: /^と$/, zh: /^[和跟]$/ };
  function moreThan(E, S, T, x) {
    const f = x.fills.filter(q => q.cls === 'N').pop(); if (!f) return false; const at = f.j;
    if (!E.C && found(E, T, S.L, 'THING').some(q => q.i === at && !T.k.slice(q.i, q.j).every(k => k.every(w => x.P.keys.includes(w)))) && !x.fills.some(q => q.i === at)) return true;
    return at + 1 < T.n && AND[E.l].test(fold(T.s[at])) && found(E, T, S.L, 'N').some(q => q.i === at + 1) && !x.fills.some(q => q.i === at + 1);
  }
  // 「I speak Chinese」不是「I'm Chinese」：国籍前头只许有这句话自己的词、别的「是」
  const notBe = (E, T, x) => { const f = x.fills.find(q => q.how === 'f:nat'); return !!f && T.k.slice(x.i, f.i).some(k => k.some(q => !x.P.keys.includes(q) && !/^(am|is|are|be|from|soy|es|eres|estoy|de|un|una|a|an)$/.test(q))); };
  // 只说了一个数：按数比，不按声音像不像（じゅうよん 不是 じゅうさん）
  const otherN = (E, S, T, x, id) => { const L = found(E, T, S.L, 'N').filter(f => f.i === x.i && f.j === x.j); return L.length > 0 && !L.some(f => f.id === id); };
  // 说的是别人（怎么了？ 可以，我怎么了？ 不行）、别的家人（今天是我妈妈的生日）、成对的词换了（明天星期几）、「不能」后面是别的事（I'm sorry, I can't swim）
  // 会 / 不会、能 / 不能后面跟的那件事，正反说倒了：Sé bailar, pero no sé cocinar（要的是 no sé bailar）、我能吃鱼（要的是 我不能吃鱼）
  const POLAR = { en: /\b(can't|cannot|can) (?:eat |play )?(\w+)/g, es: /(^|\bno )?\b((?:se|puedo|quiero|me siento|me gusta) (?:muy |comer )?(?!no\b)\w+)/g, zh: /(不)?((?:能|会|可以|喜欢|想)(?:吃|喝|去)?[^不能会吗呢，。？！])/g };
  function polar(E, t) {
    const re = POLAR[E.l], out = new Set(), x = E.C ? String(t) : fold(String(t)).replace(/’/g, "'"); if (!re || (E.l === 'es' && /\bno[,.!]/.test(x))) return out; let m; re.lastIndex = 0;
    while ((m = re.exec(x))) { if (E.l === 'zh' && /[能会]不$|可以不$|可不$|喜欢不$|想不$/.test(x.slice(0, m.index + (m[1] || '').length))) continue; out.add(E.l === 'en' ? (m[1] === 'can' ? '+' : '-') + m[2] : (m[1] && m[1].trim() ? '-' : '+') + m[2]); }
    return out;
  }
  const turn = q => (q[0] === '+' ? '-' : '+') + q.slice(1), otherPolar = (said, want) => [...said].some(q => !want.has(q) && want.has(turn(q)) && !said.has(turn(q)));
  const OWN = ['my', 'your', 'his', 'her'];
  function otherOf(E, S, T, x, a) {
    if (a.polar === undefined) a.polar = polar(E, a.all); if (a.polar.size && otherPolar(T.polar || (T.polar = polar(E, glue(E, T.s))), a.polar)) return true;
    if (E.l === 'ja' && /\{N:ji\}/.test(a.P.t) && !/時間/.test(a.all) && /\d時間/.test(T.s.join(''))) return true;                           // 7時間です 不是 7時です
    if (E.l === 'en' && /can't\.?$/i.test(a.P.t) && x.j < T.n + 1) { const k = T.s.findIndex((w, q) => q >= x.i && /^(can't|cannot|can’t)$/i.test(w)); if (k >= 0 && k + 1 < T.n && !T.brk[k] && !/^(today|tonight|tomorrow|now|then|this|on|at|so|sorry|but|really|come|make|go|i'm|i|thanks|thank|um|uh)$/i.test(T.s[k + 1]) && !T.k[k + 1].every(q => x.P.keys.includes(q))) return true; }   // I'm sorry, I can't cook
    const third = E.C ? 4 : 12;
    if (E.l !== 'ja' && a.u && x.who && !(E.l === 'zh' && x.fills.some(g => g.cls === 'KIN' && /^[我的]$/.test(T.s[g.i - 1] || ''))) && ((!a.mywho && !(x.who & a.u) && !(E.l === 'zh' && /^在/.test(x.P.t))) || (E.l !== 'es' && (x.who & third) && !(a.u & third)))) return true;
    if (E.l === 'es' && a.line && esPerX(T, x)) return true;
    if (E.l === 'ja' && /号室/.test(a.all) && /\d[人名時分歳枚回泊円]/.test(T.s.join('')) && !/[号番]/.test(T.s.join(''))) return true;   // 12人です 不是 12号室です
    if (E.l === 'zh') { const raw = T.s.join(''), h = cntOf(raw, HERE), t = cntOf(raw, THERE), H = cntOf(a.all.split(' | ')[0], HERE), Q = cntOf(a.all, THERE); if (t && !h && H && !Q) return true; }   // 那里可以坐吗 不是 这里可以坐吗：对上的是短的那种说法（可以坐吗）也不行
    const clear = f => x.fills.some(g => g.i <= f.i && g.j >= f.j);
    if (E.l === 'zh' && !a.line && /我(?!\{)/.test(x.P.t) && !a.all.includes('{KIN') && /我的?(妈|爸|哥|姐|弟|妹|儿子|女儿|朋友)/.test(T.s.slice(x.i, x.j).join('')) && !/给|(妈|爸|哥|姐|弟|妹|儿子|女儿|朋友)/.test(a.all)) return true;
    if (a.pair.length) { let i = x.i, j = x.j; while (i > 0 && !T.brk[i - 1]) i--; while (j < T.n && !T.brk[j - 1]) j++; const said = inPair(E, glue(E, T.s.slice(i, j).filter((w, k) => !clear({ i: i + k, j: i + k + 1 })))); if (said.length && otherPair(said, a.want || (a.want = inPair(E, a.all.split(' | ')[0] + ' | ' + a.P.t)), a.pair)) return true; }
    if (!E.C && !x.P.slots && !a.line) { const at = found(E, T, S.L, 'act').find(f => f.i > x.i && f.i <= x.j && (E.l === 'en' ? /(can't|cannot|can’t|not)$/i : /^puedo$/i).test(T.s[f.i - 1])); if (at && !T.k.slice(at.i, at.j).every(k => k.every(q => x.P.keys.includes(q)))) return true; }
    return false;
  }
  function first(E, S, T) {
    const n = T.n; if (!n) return { band: 'no', score: 0, T };
    const acc = [], peel = []; let tried = 0;
    S.acc.forEach(a => spans(E, S, a.P, T, 30, false).forEach(x => { if (a.verb && x.verb && !(x.verb & a.verb)) return; if ((a.less && x.extra) || moreThan(E, S, T, x) || notBe(E, T, x) || (a.num && otherN(E, S, T, x, a.num))) return; if (a.less) x.score = Math.max(0, x.score - a.less); if (a.L && x.score >= CLEAR && otherName(E, S, T, a.L)) x.score = 84; if (otherOf(E, S, T, x, a)) return; acc.push(Object.assign(x, { a })); }));
    acc.forEach(x => { if (x.j - x.i >= n * .6) tried = Math.max(tried, x.score); });
    const live = acc.filter(x => x.score >= NEAR), solo = x => x.P.bare && OPENCLS[x.P.parts[1].cls];   // solo：只说一个名字
    const whole = live.some(x => x.i === 0 && x.j === n && x.score > 99.5);
    if (!whole) {
      S.riv.forEach(a => spans(E, S, a.P, T, 90, true).forEach(x => peel.push(Object.assign(x, { a }))));
      // 不是满分的，同一段拿别的教过的说法再比一遍
      live.forEach(x => { if (x.score <= 99.5 && !solo(x)) x.beat = beatOf(E, S, T, x, peel); });
    }
    const fills = []; for (let i = 0; i < n; i++) for (let j = i + 1; j <= Math.min(n, i + (E.C ? 8 : 3)); j++) if (S.fill.has(flat([].concat(...T.k.slice(i, j))).join(' ')) && (E.l !== 'ja' || T.pm[j] - T.pm[i] > 1 || (i && /^[ねよ]$/.test(T.s[i]) ? j === n || T.brk[j - 1] : j === n || T.brk[j - 1] || !/^[ぁ-ゖ]/.test(T.o[j])))) fills.push([i, j]);
    // 少了一截的说法（只说了一个数、只说了国籍），前后只许是「嗯、谢谢」这种
    const alone = x => { if (x.a.free || !(x.a.less || (x.P.bare && x.P.parts[1].form === 'nat')) || (x.i === 0 && x.j === n)) return true; if (x.a.sole) return false; const on = new Array(n + 1).fill(false), run = (a, b) => { on.fill(false); on[a] = true; for (let q = a; q < b; q++) if (on[q]) fills.forEach(f => { if (f[0] === q && f[1] <= b && !(x.a.one && POLITE.test(glue(E, T.o.slice(f[0], f[1]))))) on[f[1]] = true; }); return on[b]; }; return run(0, x.i) && run(x.j, n); };
    const beat = live.filter(x => x.beat).sort((x, y) => y.beat.score - x.beat.score)[0], good = live.filter(x => !x.beat && !solo(x) && alone(x));
    const edges = Array.from({ length: n }, () => []);
    const full = new Set(good.filter(x => x.score >= (x.a.L ? 97 : CLEAR)).map(x => [x.a.id, x.i, x.j].join()));
    const cost = x => 1 + (100 - x.score - (x.a.less || 0) * .6) * .05 + x.extra * 1.05 + (x.score < CLEAR && full.has([x.a.id, x.i, x.j].join()) ? 1.2 : 0);
    good.forEach(x => edges[x.i].push({ to: x.j, cost: cost(x), x, acc: 1 }));
    const isFill = new Set(fills.map(f => f.join())), seen = new Set();
    peel.forEach(x => { seen.add(x.i + ',' + x.j); if (!nay(E, T, x.i, x.j)) edges[x.i].push({ to: x.j, cost: isFill.has(x.i + ',' + x.j) ? .35 : cost(x), x, acc: 0 }); });
    good.forEach(x => seen.add(x.i + ',' + x.j));
    fills.forEach(([i, j]) => { if (!seen.has(i + ',' + j) && !nay(E, T, i, j)) edges[i].push({ to: j, cost: .3, acc: 0 }); });
    for (let i = 0; i < n; i++) for (let k = 1; k <= 8 && i + 2 * k <= n; k++) if (T.pm[i + k] > T.pm[i] && (E.C ? T.pm[i + k] - T.pm[i] > 1 : true) && same(T, i, i + k, k)) edges[i].push({ to: i + k, cost: .4, acc: 0 });   // 说到一半从头再说
    // 一整句的题：先一截一截对；对上了就是它
    if (S.lines.length && !whole) {
      const steps = edges.map(list => list.filter(e => !e.acc)); let top = null; S.lines.forEach(a => { const r = foreign(E, S, T, a.L) || otherWhen(E, S, T, a.L) || (E.l === 'zh' && swapped(E, T, a.L)) ? null : fitLine(E, S, T, a.L, steps, peel); if (r && r.score >= CLEAR && otherName(E, S, T, a.L)) r.score = 84; if (r && (!top || r.score > top.r.score)) top = { r, a }; });
      if (top && top.r.score >= NEAR) { const { r, a } = top, also = [...new Set(r.also || [])].filter(x => !a.L.ids.includes(x)), band = r.score >= CLEAR ? 'clear' : 'near'; return { band, score: r.score, i: a.i, id: a.id, slots: r.slots, ids: a.L.ids.concat(also), also, rival: null, marks: marksOf(E, S, T, a, r, band), how: 'whole', T, bare: false, name: r.name, a }; }
    }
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
    const top = list => list.filter(x => x.a.acc).sort((x, y) => x.P.bare - y.P.bare || y.score - x.score)[0], low = list => Math.min(...list.map(x => x.score + (x.a.less || 0)));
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
      const row = ra.filter(x => x.a.acc && x.a.pos >= 0).map(x => x.a.pos), skip = row.some((p, k) => k && p !== row[k - 1] && p !== row[k - 1] + 1);   // 四月三月二月一月、六八十：次序不对、少了一个
      if (skip || (E.l === 'zh' && m.a.mem && /[二三四五六七八]十/.test(T.s.join('')) && S.acc.some(q => q.mem === 'n.10') && !S.acc.some(q => q.mem === 'n.20')) || noBefore(E, T, ra, m) || turnedNo(E, T, ra, m)) return { band: 'other', score: Math.min(59, Math.round(tried)), rival: null, ids: [], T, name };
      const ln = m.a.L, ids = [...new Set([].concat(...ra.map(x => (x.a.L ? x.a.L.ids : x.a.id))).filter(Boolean))];
      if (ln && ((s < 99 && notLine(E, S, T, ln, peel)) || otherWhen(E, S, T, ln))) return { band: n > 2 ? 'other' : 'no', score: Math.min(59, Math.round(tried)), rival: null, ids: [], T, name };
      // 成串的里面说了几个：要挨着（30 40 50 是十位那一串，不是 21–99）；说了两遍、照画面上写着的那几个往下念（21 32 43）也行。对上了别的句子的 {N} 的数一样要算进来
      const own1 = x => (x.a.acc ? (x.a.mem ? x.a : null) : x.slots.N ? S.acc.find(q => q.mem === x.slots.N) : null) || null, run = ra.some(x => x.a.acc && x.a.mem) ? ra.map(own1).filter(Boolean) : [];
      if (run.some((a, k) => k && a.id === run[k - 1].id && a.at !== run[k - 1].at && a.at !== run[k - 1].at + 1 && !(a.top > 0 && run[k - 1].top === a.top - 1))) return { band: 'other', score: Math.min(59, Math.round(tried)), rival: null, ids, T, name };
      if (m.a.of && m.a.of.uses && ra.some(x => !x.a.acc && x.a.id && !m.a.of.uses.some(u => u.id === x.a.id) && (x.P.q || T.pm[x.j] - T.pm[x.i] > 2))) return { band: 'other', score: 59, rival: null, ids, T, name };   // 少了「谢谢」，又问起了别的
      return { band: s >= CLEAR ? 'clear' : s >= NEAR ? 'near' : 'no', score: s, i: m.a.i, id: m.a.id, slots, ids, also: ids.filter(x => x !== m.a.id && !(ln && ln.ids.includes(x))), rival: null, marks: typeof m.marks === 'function' ? m.marks() : m.marks, how, T, bare: m.P.bare, a: m.a, x: ln ? null : m, name: ra.filter(x => x.name).map(x => x.name) };
    }
    const ids = rb ? [...new Set(rb.map(x => x.a.id).filter(Boolean))] : [];
    const long = (E.l === 'ja' ? T.pm[n] >= 6 : T.pm[n] >= (E.C ? 4 : 3));
    return { band: long && (rival || ids.length || tried < 45) ? 'other' : 'no', score: Math.min(59, Math.round(tried)), rival: rival || ids[0] || null, ids, T, name };
  }
  // 一整句里每个词（日语、中文是每个字）说对了没有，按这一句的写法排
  function marksOf(E, S, T, a, r, band) {
    const L = a.L, size = L.T.s.map(x => (E.C ? Array.from(x).length : 1)), out = [].concat(...size.map(k => new Array(k).fill(true))); if (band === 'clear') return out;
    const raw = scored(E, a.P.t.replace(SLOT, (m, c) => (c === 'NAME' && S.me) || (PH[c] && PH[c][E.l][0]) || ''), null, glue(E, T.s)).marks || [], at = [0]; size.forEach(k => at.push(at[at.length - 1] + k));
    r.got.forEach(([i, j, s]) => { if (s < CLEAR) for (let k = at[i]; k < at[j]; k++) out[k] = s > 0 && raw.length === out.length ? !!raw[k] : false; }); return out;
  }
  const same = (T, a, b, k) => { for (let q = 0; q < k; q++) if (T.k[a + q].join() !== T.k[b + q].join()) return false; return true; };
  const sub = (T, i, j) => { const B = blank(''); for (let q = i; q < j; q++) cp(B, T, q); B.mk = T.mk.slice(i, j); B.brk.fill(false); return B; };
  // 拿别的教过的说法去对同一段：有没有比它更像的
  function beatOf(E, S, T, x, peel, skip) {
    const W = sub(T, x.i, x.j); let top = null;
    S.riv.forEach(a => { if (S.tone.has(a) || (skip && skip.has(a.id))) return; const r = peel.find(p => p.a === a && p.i === x.i && p.j === x.j) || spansWhole(E, S, a.P, W); if (r && r.score > x.score + (x.a && x.a.less || 0) + 1 && (!top || r.score > top.score)) top = { score: r.score, id: a.id }; });
    return top;
  }
  const spansWhole = (E, S, P, W) => { if (!P.slots && (Math.abs(P.m - W.pm[W.n]) > (E.l === 'ja' ? 3 : 2))) return null; return spans(E, S, P, W, NEAR, false, true).filter(x => !Object.values(x.slots).includes('?'))[0] || null; };
  // 说对了，后面还说了一大段没教过的：有停顿、有「和 / 但是」隔开，算「差一点」
  function tail(E, S, T, good, w0) {
    const min = E.l === 'ja' ? 6 : E.l === 'es' ? 2 : 3, pre = new Array(T.n + 1).fill(false); pre[0] = true;
    // 前面只许是空的、教过的、或者有停顿隔开的
    for (let i = 0; i < T.n; i++) if (T.brk[i]) pre[i + 1] = true;
    const end = j => j === T.n || T.brk[j - 1] || (E.l === 'ja' ? /(です|ます|ました|ません)$/.test(T.rd.slice(0, j).join('')) && !/^[かがけのん]/.test(T.rd[j]) : E.l === 'zh' ? JOIN.zh.test(T.s.slice(j, j + 3).join('')) : JOIN[E.l].has(fold(T.s[j])));   // 「ですか」不停在「です」
    return good.filter(x => x.score >= 90 && T.pm[x.j] - T.pm[x.i] >= min && pre[x.i] && end(x.j) && !x.P.bare).sort((a, b) => b.score - a.score)[0] || null;
  }

  /* ---------- 给画面看的那一行：名字换掉、难听的不出 ---------- */
  const INTRO = { en: /\b(my name is|my name's|i am called|call me)\s+(.+)$/i, es: /(me llamo|mi nombre es|me dicen)\s+(.+)$/i, ja: /^()(.{1,12}?)(?=(といいます|と言います|と申します|ともうします))/, zh: /(我叫|名字叫|名字是)([^，。,.\s]{1,6})/ };
  function shown(E, r, h, me) {
    if (!r.T || rude(E, r.T, 0, r.T.n)) return '';
    const mask = me || '___';
    if (r.name && r.name.length && !r.T.say) { const o = r.T.o.slice(); r.name.forEach(([a, b]) => { for (let k = a; k < b; k++) o[k] = k === a ? mask : null; }); return glue(E, o.filter(x => x !== null)); }
    return String(h).replace(INTRO[E.l], (m, a, b) => { const W = toks(E, b), k = [].concat(...W.k); return !W.n || (r.S && (k.some(w => r.S.known.has(w)) || r.S.phrases.has(flat(k).join(E.l === 'ja' ? '' : ' ')))) || (E.C ? STOP[E.l].test(E.l === 'ja' ? W.rd.join('') : W.s.join('')) : k.some(w => E.stop.has(w))) ? m : a + (E.C ? '' : ' ') + mask; });
  }

  // 「12345」「678910」：成串数数的时候识别爱连着写，一个一个拆开；least = 至少几个才算成串
  const unrun = (h, least) => String(h).replace(/\d{3,}/g, d => { for (let w = 1; w <= 2; w++) { let v = +d.slice(0, w), s = String(v), n = 1; while (s.length < d.length) { v++; n++; s += v; } if (s === d && n >= least) return Array.from({ length: n }, (_, i) => v - n + 1 + i).join(' '); } return d; });
  // 2個、にこ、3枚 → ふたつ、みっつ：买东西时数「几个」的别的说法
  const TSU = { 1: 'ひとつ', 2: 'ふたつ', 3: 'みっつ', 4: 'よっつ', 5: 'いつつ', 6: 'むっつ', 7: 'ななつ', 8: 'やっつ', 9: 'ここのつ' }, KO = { いっこ: 1, にこ: 2, さんこ: 3, よんこ: 4, ごこ: 5, ろっこ: 6, ななこ: 7, はっこ: 8, きゅうこ: 9 };
  const counters = h => String(h).normalize('NFKC').replace(/(^|[^\d一二三四五六七八九十])([1-9一二三四五六七八九])(個|コ|枚|本|杯|冊|台)(?![いイ目\p{Script=Han}])/gu, (m, b, d) => b + TSU[+d || '一二三四五六七八九'.indexOf(d) + 1])
    .replace(/(いっこ|にこ|さんこ|よんこ|ごこ|ろっこ|ななこ|はっこ|きゅうこ)(?=$|[、。\s]|お[願ね]|ください|下さい|です)/g, m => TSU[KO[m]]);

  // 孩子说的是课里的词，手机写成了只差一点的难听词（beach、bajar）：换回课里的词再比，最多算「差一点」，听到的那行照样不显示
  const keysOf = (E, x) => { const k = toks(E, x).k[0]; return k && k.length ? String(k[0]) : ''; };
  function polite(E, S, T) {
    const near1 = (a, b) => { a = a.replace(/ea|ee/g, 'i').replace(/v/g, 'b'); b = b.replace(/ea|ee/g, 'i').replace(/v/g, 'b'); let x = 0, y = 0; while (x < a.length && x < b.length && a[x] === b[x]) x++; while (y < a.length - x && y < b.length - x && a[a.length - 1 - y] === b[b.length - 1 - y]) y++; return a.length > 2 && b.length > 2 && a.length - x - y <= (a.length > 4 ? 2 : 1) && b.length - x - y <= (b.length > 4 ? 2 : 1) && x + y > 1; };
    const bad = T.s.map((w, k) => rude(E, T, k, k + 1)), good = []; if (bad.every(b => b)) return null;
    const put1 = (k, x) => { if (!good.some(g => g[0] === k && g[1] === x)) good.push([k, x]); };
    T.s.forEach((s, k) => {
      if (!bad[k] || !T.k[k].length) return; const key = String(T.k[k][0]), w0 = fold(s), at = (x, y) => (x === undefined ? y === undefined : y !== undefined && fold(x) === fold(y));
      S.acc.forEach(a => {
        a.P.parts.forEach(p => { if (p.cls && !OPENCLS[p.cls]) (UNION[p.cls] || [p.cls.toLowerCase()]).forEach(c => { const M = S.L.cls[c]; if (M) M.map.forEach((v, y) => y.split(' ').forEach(x => { if (near1(x, key)) put1(k, x); })); }); });
        const w = String(a.P.t || '').replace(/\{[^}]*\}/g, ' 0 ').split(/[^\p{L}\d'’]+/u).filter(Boolean);
        w.forEach((x, q) => { if ((at(w[q - 1], T.s[k - 1]) || at(w[q + 1], T.s[k + 1])) && (near1(fold(x), w0) || keysOf(E, x) === key)) put1(k, x); });
      });
    });
    for (const [k, x] of good) { const r = one(E, S, T.s.map((s, q) => (q === k ? x : s)).join(' ')); if (r.band === 'clear' || r.band === 'near') return Object.assign({}, r, { band: 'near', score: Math.min(r.score, 80), T, S, name: null, hint: null }); }
    return null;
  }
  function judge(alts, accepts, o) {
    const list = (Array.isArray(alts) ? alts : [alts]).map(x => String(x == null ? '' : x).trim()).filter(Boolean).slice(0, 6), me = (o.me && o.me.name) || '';
    // 名字那一格：「我叫…」换成他自己写的，「这是…」这种别人的名字写 ___
    const none = { band: 'no', score: 0, i: -1, id: '', slots: {}, ids: [], also: [], rival: null, heard: '', marks: [], how: '', rude: false, hint: null, diff: [] };
    if (!list.length || !accepts || !accepts.length) return none;
    const E = engine(o), S = group(E, accepts, o), rank = { no: 0, other: 1, near: 2, clear: 3 }; let best = null;
    const run = accepts.some(a => a.one); list.slice().forEach(h => [unrun(h, run ? 3 : 5), E.l === 'ja' ? counters(h) : h].forEach(x => { if (x !== h) list.push(x); }));
    for (const h0 of list) {
      const h = h0.slice(0, 300); let r = S.res.get(h); if (!r) { r = put(S.res, h, one(E, S, h), 60); r.S = S; }
      if (!E.C && r.band !== 'clear' && r.band !== 'near' && r.T && rude(E, r.T, 0, r.T.n)) { const q = polite(E, S, r.T); if (q) r = put(S.res, h, q, 60); }
      if (o.cap) { const c = o.cap(h0); if (c < r.score) r = Object.assign({}, r, { score: c, band: r.band === 'clear' && c < CLEAR ? (c >= NEAR ? 'near' : 'no') : r.band }); }
      if (!best || rank[r.band] > rank[best.r.band] || (rank[r.band] === rank[best.r.band] && r.score > best.r.score)) best = { r, h: h0 };
      if (r.band === 'clear') break;
    }
    const r = best.r, mine = !S.self.size || (r.ids || []).some(x => S.self.has(x)), pass = r.band === 'clear' || r.band === 'near', bad = !!r.T && rude(E, r.T, 0, r.T.n);
    if (pass && r.i >= 0 && !r.id && accepts[r.i] && accepts[r.i].has) r.ids = accepts[r.i].has.concat(r.ids.filter(x => !accepts[r.i].has.includes(x)));
    return Object.assign({}, none, { band: bad && !pass ? 'no' : r.band, score: r.score, i: pass ? r.i : -1, id: pass ? r.id : '', slots: pass ? (r.slots && r.slots.TOWN ? Object.fromEntries(Object.entries(r.slots).map(([k, x]) => [k === 'TOWN' ? 'PLACE' : k, x])) : Object.assign({}, r.slots)) : {}, ids: pass ? r.ids.slice() : (r.ids || []).slice(), also: pass ? r.also.slice() : [], rival: r.rival || null, marks: pass ? r.marks : [], how: r.how || '', heard: shown(E, r, best.h, mine ? me : ''), rude: bad, hint: r.hint && bad ? Object.assign({}, r.hint, { said: '' }) : r.hint || null, diff: (r.diff || NONE).map(d => Object.assign({}, d, bad ? { said: '' } : null)) });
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
  const LINK = set('so.x local.later in.end go.then after.that tell.oneday');
  const USES = new WeakMap(), ITEM = new WeakMap();
  // 另外收的一整句（plus）里有哪几个回声：按标点切开，哪几小句连起来就是它（「No, soy de {COUNTRY}.」= No + Soy de …）
  const SAYS = new WeakMap(), part = t => String(t).toLowerCase().replace(/\{([a-z]+\d?)(?::[a-z]+)?\}/g, '{$1}').split(/[\s]*[.,!?;:¿¡、。，！？；：…]+[\s]*/).map(x => x.trim()).filter(Boolean);
  function inText(D, items, t) {
    let S = SAYS.get(D); if (!S) { S = new Map(); arr(D.items).forEach(it => { if (!it.set) ways(it).concat(more(D.lang, it)).forEach(w => { const k = part(w).join('|'); if (k) S.set(k, (S.get(k) || []).concat(it.id)); }); }); SAYS.set(D, S); }
    const has = new Set(items.map(i => i.id)), P = part(t), out = []; for (let i = 0; i < P.length; i++) for (let j = P.length; j > i; j--) { const id = (S.get(P.slice(i, j).join('|')) || []).find(x => has.has(x)); if (id) { if (!out.includes(id)) out.push(id); i = j - 1; break; } } return out;
  }
  function accepts(node, o) {
    o = o || {}; const D = dataOf(o.course);
    if (node && node.id !== undefined && !node.take) {                                        // 给的是一个编号：回声就收它那个概念；句子就收它自己、它的别的写法、里面每个回声换一种说法
      const it = arr1(D.items, node.id); if (it) return accepts({ take: [it.c] }, o); const L = arr1(D.lines, node.id); if (!L) return [];
      let uses = USES.get(L); if (!uses) USES.set(L, uses = (L.uses || []).map(id => { const u = arr1(D.items, id); return u && (u.id ? u : ITEM.get(u) || (ITEM.set(u, Object.assign({ id }, u)), ITEM.get(u))); }).filter(Boolean));
      return [L.t].concat(L.ok || [], !cjk(D.lang) ? wOf(D.lang, L) : [], ...Object.values(L.alt && !Array.isArray(L.alt) ? L.alt : {}).map(v => [v.t].concat(v.ok || []))).map((t, i) => Object.assign({ t, id: node.id, c: '', uses }, i === 0 && L.seg && L.r ? { seg: L.seg, r: L.r } : {}));
    }
    const take = new Set([].concat(node.take || [], node.want && !node.take ? [node.want] : []).flatMap(c => [c, sameAs(D, c)])), out = [], seen = new Set();
    const lat = !cjk(D.lang), put1 = (t, it, main, more) => { const k = String(t); if (!t || seen.has(k)) return; seen.add(k); const x = { t, id: it ? it.id : '', c: it ? it.c : '' }; if (main && main.seg && main.r && main.t === t) { x.seg = main.seg; x.r = main.r; } if (more) x.more = true; out.push(x); };
    // 成串的（1 到 10、星期）：单说里面一个也算；o.draw = 这一题抽到的那一个（或几个），只收它。at = 在这一串里排第几，top = 在画面上写着的那几个里排第几
    const draw = o.draw ? [].concat(o.draw) : null, member = (it, v) => { const w = ((D.own || {})[String(v).split('.')[0]] || {})[v]; if (!w) return; [[w.t, w.r]].concat(w.ok || []).forEach(x => { const t = txt(x), k = out.length; put1(t, it); if (out.length > k) { out[k].one = v; out[k].at = it.set.indexOf(v); out[k].top = (it.p || []).filter(q => it.set.includes(q[1])).findIndex(q => q[1] === v); if (rdg(x)) { out[k].seg = [t]; out[k].r = [rdg(x)]; } } }); };
    itemsOf(o.course, o.upTo).forEach(it => { if (!take.has(it.c)) return; if (it.set && draw) { draw.filter(v => it.set.includes(v)).forEach(v => member(it, v)); return; } put1(it.t, it, it); (it.set || []).forEach(v => member(it, v)); (it.ok || []).concat(lat ? wOf(D.lang, it) : []).forEach(t => put1(t, it)); more(D.lang, it).forEach(t => put1(t, it, false, true)); Object.values(it.alt && !Array.isArray(it.alt) ? it.alt : {}).forEach(v => { put1(v.t, it, v); (v.ok || []).forEach(t => put1(t, it)); }); });
    // 讲故事的一步：「所以」「后来」「有一天」只说这一个词，不算把这一句说了（专门教这个词的那一步算；问「然后呢？」的那一步也算）
    if (!take.has('ask.thenwhat') && [...take].some(c => !LINK.has(c))) out.forEach(x => { if (LINK.has(x.c) && !/\{/.test(x.t) && (lat ? x.t.trim().split(/\s+/).length <= 3 : key0(x.t).length <= 7)) x.link = true; });
    (node.plus || []).forEach(t => { const k = out.length; put1(txt(t), null); if (out.length > k) { const h = inText(D, itemsOf(o.course, o.upTo), txt(t)); if (h.length) out[k].has = h; } }); return out;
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
  // 课里没有酒（全年龄）：不教、不念、不会抽到，自己的词（D.own）里也没有。他自己说了「来杯啤酒」照样听懂、算对，记成 '?'
  const HEARD = { en: [{ t: 'beer', ok: ['some beer', 'a glass of beer', 'a bottle of beer'], f: { un: 'a beer', pl: 'beers' } }, { t: 'wine', ok: ['some wine', 'a glass of wine', 'red wine', 'white wine'], f: { un: 'a wine', pl: 'wine' } }],
    es: [{ t: 'cerveza', f: { un: 'una cerveza', el: 'la cerveza', pl: 'cervezas', al: 'a la cerveza' } }, { t: 'vino', ok: ['una copa de vino', 'vino tinto'], f: { un: 'un vino', el: 'el vino', pl: 'vinos', al: 'al vino' } }],
    ja: [{ t: 'ビール', r: 'ビール', cnt: 'hon' }, { t: 'ワイン', r: 'ワイン', cnt: 'hon' }], zh: [{ t: '啤酒', r: 'pí jiǔ', f: { m: ['瓶啤酒', 'píng pí jiǔ'] } }, { t: '红酒', r: 'hóng jiǔ', ok: ['葡萄酒'], f: { m: ['杯红酒', 'bēi hóng jiǔ'] } }] }, HOWN = new WeakMap();
  const ownOf = D => { const w = D.own, h = HEARD[D.lang]; if (!w || !w.drink || !h) return w || {}; if (!HOWN.has(w)) HOWN.set(w, Object.assign({}, w, { drink: Object.assign({}, w.drink, { '?': h[0] }), food: Object.assign({}, w.food, { '?': h[1] }) })); return HOWN.get(w); };
  function options(course, o) {
    o = o || {}; const D = dataOf(course), z = String(o.unit != null ? o.unit : o.upTo != null && !Array.isArray(o.upTo) ? String(o.upTo).split('.')[0] : ''), at = Array.isArray(o.upTo) ? o.upTo.join() : String(o.upTo == null ? '' : o.upTo);
    let C = OPT.get(D); if (!C) OPT.set(D, C = new Map()); const clash = [...new Set((o.accepts || []).map(a => a.id).filter(Boolean))].flatMap(id => ((arr1(D.items, id) || {}).clash) || []), key = z + '|' + at + '|' + clash.join();
    let x = C.get(key);
    if (!x) { const taught = itemsOf(course, o.upTo), here = taught.filter(i => !z || String(i.lesson).split('.').length < 2 || String(i.lesson).split('.')[0] === z), ids = new Set(here.map(i => i.id)); clash.forEach(id => { const i = arr1(D.items, id); if (i && !ids.has(id)) here.push(Object.assign({ id }, i)); }); x = put(C, key, { rivals: here, taught }, 60); }
    return { lang: D.lang, lex: o.lex || lexOf(course), own: ownOf(D), glue: D.glue || {}, me: o.me || null, who: o.who || '', rivals: x.rivals, taught: x.taught, cap: o.cap };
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
  // 教过的别的回声也当对手：「かばんをおねがいします」是要包，不是「もう一度おねがいします」。
  // o.accepts = 这一步收的说法：他说的是其中一截（这一步该问「那是什么？」，他说「什么」），那是没说全，不是没听清
  function ask(alts, o) {
    const src = o.taught || o.rivals || [], k0 = typeof src === 'object' ? src : []; let L = AL.get(k0);
    if (!L || L.l !== o.lang) { L = { l: o.lang, list: [], rest: k0.filter(it => it && !ASKC[it.c]) }; ['again', 'slow'].forEach(k => ASKS[k][o.lang].forEach(t => L.list.push({ t, id: k }))); k0.forEach(it => { if (it && ASKC[it.c]) ways(it).forEach(t => { if (!/\{/.test(t)) L.list.push({ t, id: ASKC[it.c] }); }); }); AL.set(k0, L); }
    const E = engine(o), S = group(E, L.list, { lang: o.lang, lex: o.lex, mod: o.mod, own: o.own, glue: o.glue, rivals: L.rest, who: o.who, open: false });
    for (const h of [].concat(alts).filter(Boolean).slice(0, 3)) {
      const r = one(E, S, String(h).slice(0, 200)); if (r.band !== 'clear' && !(r.band === 'near' && r.how === 'whole' && r.score >= 78)) continue;
      const id = r.ids.includes('slow') ? 'slow' : r.id; if ((id !== 'again' && id !== 'slow') || r.ids.some(x => x !== 'again' && x !== 'slow')) continue;   // 又说了别的话（すみません、お名前は）
      if (id === 'again' && (o.accepts || []).some(a => inside(E, r.T, pattern(E, a, txt(o.who))))) continue; return id;
    }
    return '';
  }
  function inside(E, T, P) { const k = flat([].concat(...T.k)), p = flat(P.keys); if (!k.length || k.length > p.length) return false; for (let i = 0; i + k.length <= p.length; i++) if (k.every((x, q) => eqK(x, p[i + q]))) return true; return false; }
  /* ==================== 一段话里说到了哪几个（「一分钟说说你自己」，teach/minute.js） ==================== */
  // 他自由说的一段话：不知道该说哪句，也不判对错，只找里面有哪几个教过的回声（o.taught）。互不重叠，长的盖住短的；o.mine（编号的 Set）：两种切法差不多时，先算这里面的
  // → { got: [{ ids, on, n }], know, n }   ids 说的是哪个（同一句话可能记在两座岛上）；on 接着前面那句说的（中间是逗号、「和」，或者它自己不成一句）；n 几个单位；
  //   know 这段话的字有几成是这门课里有的（0–1）：每个词都认识、只是没有整句教过的也算听懂了；说的是别的语言时，听写出来的是乱字，这个数很低
  const GRAM = { en: 1, es: 1, zh: 2, ja: 3 }, KNOWS = new WeakMap();
  const grams = (l, ks) => { const g = GRAM[l], out = []; for (let i = 0; i + g <= ks.length; i++) out.push(ks.slice(i, i + g).join(' ')); return out; };
  function scan(text, o) {
    const E = engine(o), S = group(E, [], Object.assign({}, o, { open: false, accepts: null })), T = heardOf(E, S, String(text || '').slice(0, 600)), n = T.n, at = Array.from({ length: n + 1 }, () => []), mine = o.mine || new Set();
    if (!n || !T.pm[n]) return { got: [], know: 0, n: 0 };
    S.riv.forEach(a => { if (!a.id || a.P.bare) return; spans(E, S, a.P, T, 90, true).forEach(x => { if (!nay(E, T, x.i, x.j)) at[x.j].push(Object.assign(x, { a })); }); });
    const best = [{ v: 0, x: null, p: 0 }], and = i => i > 0 && (T.brk[i - 1] || (E.l === 'zh' ? /^[和跟也]$/.test(T.s[i - 1]) || JOIN.zh.test(T.s.slice(Math.max(0, i - 2), i).join('')) || JOIN.zh.test(T.s[i - 1]) : E.l === 'ja' ? /^(そして|それから|でも|あと|と)$/.test(T.rd[i - 1]) : JOIN[E.l].has(fold(T.s[i - 1]))));
    for (let j = 1; j <= n; j++) {
      best[j] = { v: best[j - 1].v, x: null, p: j - 1 };
      at[j].forEach(x => { const v = best[x.i].v + (T.pm[j] - T.pm[x.i]) * x.score / 100 - (mine.has(x.a.id) ? 0 : .35); if (v > best[j].v + .001) best[j] = { v, x, p: x.i }; });
    }
    let got = [];
    for (let j = n; j > 0; j = best[j].p) { const x = best[j].x; if (x) got.unshift({ i: x.i, j, ids: [...new Set(at[j].filter(y => y.i === x.i && y.score > x.score - 1).sort((a, b) => mine.has(b.a.id) - mine.has(a.a.id)).map(y => y.a.id))], on: and(x.i) || !/[.?!。？！]$/.test(x.P.t) }); }
    // 只有一个字、一个词的（no、对）：夹在没听懂的话中间就不算（「没问题」不是「没」）
    const size = g => T.pm[g.j] - T.pm[g.i], all = got;
    got = all.filter(g => size(g) > 1 || ((g.i === 0 || T.brk[g.i - 1] || all.some(q => q.j === g.i)) && (g.j === n || T.brk[g.j - 1] || all.some(q => q.i === g.j))));
    const base = idOf(o.taught || o.rivals || S);
    let K = KNOWS.get(E); if (!K || K.base !== base) { K = { base, set: new Set() }; S.riv.forEach(a => a.P.parts.forEach(q => { if (q.k) grams(E.l, q.k).forEach(g => K.set.add(g)); })); KNOWS.set(E, K); }
    // 名字、国家、数、东西这些空格里的词也算认识的
    const own = new Array(T.pm[n]).fill(false); Object.keys(S.L.cls).forEach(c => { if (c !== 'who') found(E, T, S.L, c).forEach(f => { for (let q = T.pm[f.i]; q < T.pm[f.j]; q++) own[q] = true; }); });
    got.forEach(g => { for (let q = T.pm[g.i]; q < T.pm[g.j]; q++) own[q] = true; });
    grams(E.l, [].concat(...T.k)).forEach((g, q) => { if (K.set.has(g)) for (let w = 0; w < GRAM[E.l]; w++) own[q + w] = true; });
    return { got: got.map(g => ({ ids: g.ids, on: g.on, n: size(g) })), know: own.filter(Boolean).length / T.pm[n], n: T.pm[n] };
  }

  /* ==================== 打字（不能出声的人） ==================== */
  const tone = s => fold(String(s)).replace(/ü|v/g, 'u').replace(/[^a-z0-9]/g, '');
  const long = s => s.replace(/ou|oo/g, 'o').replace(/uu/g, 'u').replace(/([aeiou])\1/g, '$1').replace(/si/g, 'shi').replace(/shihi/g, 'shi').replace(/tu/g, 'tsu').replace(/ti/g, 'chi').replace(/hu/g, 'fu').replace(/wa$/, 'ha').replace(/wo/g, 'o');
  const NOTNAME = /^(shenme[a-z]*|shei|shui|na(li|r|guo)|zenme[a-z]*|nan|nandesuka|dare|doko|desuka)$/;
  // 每个字独立选读音，既收教材标的音，也留着旧的常用读法。
  const POLY = { 得: 'de dei', 长: 'chang zhang', 谁: 'shei shui', 了: 'le liao', 乐: 'le yue', 觉: 'jue jiao', 会: 'hui kuai', 什: 'shen shi' };
  function pinyin(t, r, rom) {
    const chars = t.match(/\p{Script=Han}/gu) || [], py = r && r.trim().split(/\s+/);
    if (!chars.length || /[a-z\d]/i.test(t)) return rom(t);
    return chars.map((w, i) => {
      const v = new Set([rom(w), ...(POLY[w] || '').split(' ')]);
      if (py && py.length === chars.length) v.add(tone(py[i]));
      v.delete(''); return v.size > 1 ? '(?:' + [...v].join('|') + ')' : [...v].join('');
    }).join('');
  }
  function typed(text, list, o) {
    const s = String(text || '').trim(), E = engine(o);
    if (!E.C || /[^\x00-ɏḀ-ỿ\s]/.test(s)) return Object.assign(judge([s], list, o), { typed: true });
    const none = Object.assign(judge([], list, o), { typed: true }), rom = t => (E.l === 'ja' ? long(E.mod.romaji(E.mod._.conv(t, { lex: E.lex }).map(u => u.a[0]).join(''))) : tone(E.mod.units(t, { lex: E.lex }).join('')));
    const me = E.l === 'ja' ? long(tone(s)) : tone(s); if (!me) return none;
    const who = txt(o.who) || '', esc = x => x.replace(/[^a-z0-9]/g, '');
    const rx = P => { if (P.rx && P.rx.own === o.own) return P.rx; const names = []; let re = '^';   // 一条说法 → 拉丁字母的样子
      P.parts.forEach(p => { if (!p.cls) { re += E.l === 'zh' ? pinyin(p.lit, !P.slots && P.seg && P.seg.r.join(' '), rom) : esc(rom(p.lit)); return; } const vs = []; (UNION[p.cls] || [p.cls.toLowerCase()]).forEach(c => Object.entries((o.own || {})[c] || {}).forEach(([id, v]) => { if (!v.no && vs.length < 200) vs.push([id, esc(rom(txt((p.form && v.f && v.f[p.form]) || v.t)))]); })); names.push({ p, vs }); re += OPENCLS[p.cls] || (LOOSE[p.cls] && P.m > 1) ? '([a-z0-9]{2,20})' : '(' + (vs.map(v => v[1]).sort((x, y) => y.length - x.length).join('|') || '$^') + ')'; });
      return (P.rx = { own: o.own, re: new RegExp(re + '$'), names }); };
    const fit = (P, s1) => { if (P.bare && OPENCLS[P.parts[1].cls] && s1.length > 12) return null; const X = rx(P), m = X.re.exec(s1); if (!m || X.names.some(({ p }, k) => p.cls === 'NAME' && (NOTNAME.test(m[k + 1]) || foreignName(m[k + 1])))) return null; const slots = {}; let open = 0; X.names.forEach(({ p, vs }, k) => { const v = vs.find(q => q[1] === m[k + 1]); if (!v) open++; slots[p.key] = p.cls === 'NAME' ? true : v ? v[0] : '?'; }); return { slots, open }; };
    const riv = [].concat(o.rivals || [], o.taught || []), best = (L, s1) => { let top = null; L.forEach((x, i) => { const f = fit(pattern(E, x, who), s1); if (f && (!top || f.open < top.f.open)) top = { f, i, id: (typeof x === 'object' && x.id) || '', P: pattern(E, x, who) }; }); return top; };
    const others = []; riv.forEach(it => ways(typeof it === 'string' ? { t: it } : it).forEach(x => others.push({ t: x, id: it.id || '' })));
    const part = s1 => { const A = best(list, s1), B = best(others, s1); return A && !(B && B.id !== A.id && B.f.open < A.f.open) ? Object.assign(A, { acc: true }) : B; };
    // 整句对不上，就按标点一小句一小句来：每一小句都是教过的，里面有一句是这一步的
    let R = [part(me)]; if (!R[0] || !R[0].acc) { const segs = s.split(/[.?!,;。？！，；]+/).map(x => (E.l === 'ja' ? long(tone(x)) : tone(x))).filter(Boolean); if (segs.length > 1) R = segs.map(part); }
    const A = R.find(x => x && x.acc), nm = list.findIndex(x => x && x.c === 'tell.name');
    if (nm >= 0 && R.length === 1 && !R[0] && /^[^\s]{2,12}$/.test(s) && !NOTNAME.test(me) && !foreignName(s)) return Object.assign(none, { band: 'near', score: 75, i: nm, id: list[nm].id, ids: [list[nm].id], slots: { NAME: true }, how: 'typed' });
    if (!A || R.some(x => !x)) return none;
    const ids = [...new Set(R.map(x => x.id).filter(Boolean))], near = A.P.bare && OPENCLS[A.P.parts[1].cls], slots = {}; R.filter(x => x !== A).concat(A).forEach(x => Object.assign(slots, x.f.slots));
    return Object.assign(none, { band: near ? 'near' : 'clear', score: near ? 75 : 100, i: A.i, id: A.id, ids, also: ids.filter(x => x !== A.id), slots, heard: slots.NAME ? '' : s, how: 'typed' });
  }

  return { judge, accepts, one: singleOf, WHOLE: 1, options, live, ask, scan, typed, use, english, itemsOf, lexOf, CLEAR, NEAR,
    _: { finger, engine, toks, heardOf, foreign, otherWhen, notLine, fitLine, pattern, spans, group, one, found, listOf, RUDE, rude, mask, clear: () => { ENG.clear(); BASE.clear(); } } };
});
