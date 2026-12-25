// 回声岛 · 路上捡到的东西（window.EchoFinds / Node 模块）
// 户外的小镇和路上，每天散着几样平常的小东西（苹果、贝壳、钥匙……）。跑过去碰到就捡起来，不停下来、没有对话框：
// 东西蹦起来飞到主角身上，左上角滑出一张小卡片（要学的语言的词、读音、界面语言的意思，再一行小字说它能拿来干什么），念一遍，金币 +2，放进篮子。
// 篮子（2026-12-21，老板：「把捡的道具真的融入游戏，不然捡一堆，不知道干嘛」）：捡到的东西留在身上，有两种用处——
//   · 喂伙伴：吃的 18 样（FOOD）给跟着主角跑的那只怪兽吃：它跳一下、头上冒心、用要学的语言说一句，得经验。每种属性固定最爱吃 2 样（LOVE，按第一个属性查）；
//   · 岛民想要：每天每座小镇 1–2 个平常的岛民各想要一样（wants），头上冒一个画着那样东西的泡泡；走过去按 A，篮子里有就跟读一句递给 TA，固定 PAY 金币。
//
// 规矩：
//   · 放哪几样、放在哪：按「日期 + 地图 + 这份存档的一个数」算，同一天重新打开不会变；小镇 5 样、路上 7 样（PER）；
//     只放在走得到的空地上（草地、小路、花、沙地），不挨着出口、门口、告示牌、道具、人、草丛，不放在一格宽的窄道里；离小路远一点的地方优先；
//     也不挨着水——除了海路上那几座两三格宽的小沙滩（干的地方不够放才用）；
//   · 今天有人想要的东西，那座小镇里一定放一个（plan 换掉后面的一样），保证当天在附近捡得到；
//   · 捡走了今天就没有了，明天重新放。存在 S.world.finds = { s 这份存档的数, d 哪一天, got ['地图:第几样'], c 今天给了多少金币, n { 词: 捡过几次 }, g [领过的档],
//     has { 词: 篮子里有几个 }, hb 老存档按 n 补过篮子了, fed { 怪兽 uid: 今天喂过几次 }, gave ['地图:人的编号'] 今天给过东西的人 }，
//     第一次捡到才写；捡到时走 world.js 的 savePos()（大存档走路不整份存），喂、给的时候整份存。
//     老存档第一次打开时（hb 还没有）按 n 补进篮子，每样最多 3 个，只补一次；
//   · 金币一样 2 个，一天最多 COINS 个（满了照样能捡、照样念）；集满 8 / 16 / 24 / 32 种各送一次固定的道具（GIFT，没有随机）；
//   · 喂：一只怪兽一天最多 FEED 次得经验，之后它说吃饱了、东西不扣；经验照打赢一场野外对战算（feedXp，算法写在那里）；
//   · 给岛民：同一个人一天只要一次，固定 PAY 金币。递之前跟读一句（大地图现成的说话任务：识别只听写、不拿答案，打分照旧）；
//     说不了（没话筒、现在不方便）点「现在不方便说，直接给」，照样给，只是不算开口说了一句；不挡平常的话：选「以后再说」接着说平常的话，
//     篮子里没有的只在今天头一次按 A 时问一下、告诉在哪儿找，再按就是平常的话（出题的人照样出题）；
//   · 岛民只挑小镇里平常的人（ordinary）：不挑委托人（quests.js）、对战的人、剧情里的人、送东西的人、回声博士；
//     东西从这座岛常见的（SET[theme]）加上路上的（WILD，小镇里有沙滩再加 SAND）里挑；岛民只说要东西、谢谢，不问孩子自己的事；
//   · 开关 S.settings.finds：false 关、true 开、没有 = 开（自动化测试的浏览器里没写就当关着）。
// 台词（喂伙伴、岛民）四门课写在 LINES，界面语言的意思在字表 fd.l.*；有配音放配音，没有用手机自己的声音（game.js 的 say）。
// 配音：assets/finds/<课>/<词>.ogg（node tools/finds/voice.js，本机的 Kokoro 合成），跟着安装包走，不在课程包里；图：assets/finds/pics.webp（node tools/finds/pics.js，
// 就是地上那些模型拍的照片，8 列 4 行，按 LIST 的顺序）。加一样东西：props3d.js 的 ITEMS 加模型 → 这里 WORDS 加一行 → 两个脚本各跑一遍；吃的还要进 FOOD。
// 加载时不碰 DOM、不读存档；tests/finds.test.js、tests/basket.test.js 在 Node 里直接 require。
(function (root) {
  'use strict';
  // ---------- 词 ----------
  // 词: [英语, 中文, 拼音（一个字一段）, 西语（带冠词）, 日语（汉字后面括号里是读音）, 表情（2D 画面用）]
  // @i18n-content 要学的词：四门语言的写法，界面上的意思也从这里拿（meanOf）
  const WORDS = {
    apple: ['apple', '苹果', 'píng guǒ', 'la manzana', 'りんご', '🍎'],
    orange: ['orange', '橙子', 'chéng zi', 'la naranja', 'オレンジ', '🍊'],
    pear: ['pear', '梨', 'lí', 'la pera', '梨(なし)', '🍐'],
    banana: ['banana', '香蕉', 'xiāng jiāo', 'el plátano', 'バナナ', '🍌'],
    strawberry: ['strawberry', '草莓', 'cǎo méi', 'la fresa', 'いちご', '🍓'],
    watermelon: ['watermelon', '西瓜', 'xī guā', 'la sandía', 'すいか', '🍉'],
    pumpkin: ['pumpkin', '南瓜', 'nán guā', 'la calabaza', 'かぼちゃ', '🎃'],
    carrot: ['carrot', '胡萝卜', 'hú luó bo', 'la zanahoria', 'にんじん', '🥕'],
    corn: ['corn', '玉米', 'yù mǐ', 'el maíz', 'とうもろこし', '🌽'],
    cabbage: ['cabbage', '卷心菜', 'juǎn xīn cài', 'el repollo', 'キャベツ', '🥬'],
    tomato: ['tomato', '西红柿', 'xī hóng shì', 'el tomate', 'トマト', '🍅'],
    mushroom: ['mushroom', '蘑菇', 'mó gu', 'el hongo', 'きのこ', '🍄'],
    egg: ['egg', '鸡蛋', 'jī dàn', 'el huevo', '卵(たまご)', '🥚'],
    bread: ['bread', '面包', 'miàn bāo', 'el pan', 'パン', '🍞'],
    honey: ['honey', '蜂蜜', 'fēng mì', 'la miel', 'はちみつ', '🍯'],
    cake: ['cake', '蛋糕', 'dàn gāo', 'el pastel', 'ケーキ', '🍰'],
    milk: ['milk', '牛奶', 'niú nǎi', 'la leche', '牛乳(ぎゅうにゅう)', '🥛'],
    flower: ['flower', '花', 'huā', 'la flor', '花(はな)', '🌸'],
    feather: ['feather', '羽毛', 'yǔ máo', 'la pluma', '羽(はね)', '🪶'],
    acorn: ['acorn', '橡果', 'xiàng guǒ', 'la bellota', 'どんぐり', '🌰'],
    shell: ['shell', '贝壳', 'bèi ké', 'la concha', '貝殻(かいがら)', '🐚'],
    starfish: ['starfish', '海星', 'hǎi xīng', 'la estrella de mar', 'ヒトデ', '⭐'],
    crystal: ['crystal', '水晶', 'shuǐ jīng', 'el cristal', '水晶(すいしょう)', '💎'],
    leaf: ['leaf', '树叶', 'shù yè', 'la hoja', '葉(は)っぱ', '🍃'],
    coin: ['coin', '硬币', 'yìng bì', 'la moneda', 'コイン', '🪙'],
    key: ['key', '钥匙', 'yào shi', 'la llave', '鍵(かぎ)', '🔑'],
    book: ['book', '书', 'shū', 'el libro', '本(ほん)', '📕'],
    map: ['map', '地图', 'dì tú', 'el mapa', '地図(ちず)', '🗺️'],
    bell: ['bell', '铃铛', 'líng dang', 'la campana', 'ベル', '🔔'],
    umbrella: ['umbrella', '雨伞', 'yǔ sǎn', 'el paraguas', '傘(かさ)', '☂️'],
    gift: ['gift', '礼物', 'lǐ wù', 'el regalo', 'プレゼント', '🎁'],
    letter: ['letter', '信', 'xìn', 'la carta', '手紙(てがみ)', '✉️'],
  };
  // @i18n-content-end
  const LIST = Object.keys(WORDS);
  const RUBY = /([㐀-鿿々]+)\(([ぁ-ゖー]+)\)/g;
  // 这门课（en / es / ja / zh）的写法：{ t 写法, r 读音（没有是 ''）, say 交给手机念的字, seg [[字, 读音], …] }
  function word(id, course) {
    const w = WORDS[id]; if (!w) return null;
    if (course === 'es') return { t: w[3], r: '', say: w[3], seg: [[w[3], '']] };
    if (course === 'zh') { const py = w[2].split(' '); return { t: w[1], r: py.join(''), say: w[1], seg: Array.from(w[1]).map((c, i) => [c, py[i] || '']) }; }
    if (course === 'ja') {
      const seg = rubySeg(w[4]), t = seg.map(s => s[0]).join(''), say = seg.map(s => s[1] || s[0]).join('');
      return { t, r: say === t ? '' : say, say, seg };
    }
    return { t: w[0], r: '', say: w[0], seg: [[w[0], '']] };
  }
  // 界面语言的意思；界面语言就是要学的语言 = 没有意思（null）
  const meanOf = (id, course, ui) => (ui === (course || 'en') ? null : ui === 'zh' ? WORDS[id][1] : (I18N && I18N.pick({ zh: WORDS[id][1], en: WORDS[id][0] }, ui)) || WORDS[id][0]);
  const emoji = id => (WORDS[id] || [])[5] || '🧺';
  // 「漢字(よみ)」拆成 [[字, 读音], …]（没有读音的那段给 ''）
  function rubySeg(s) {
    const seg = []; let at = 0;
    s.replace(RUBY, (m, k, r, i) => { if (i > at) seg.push([s.slice(at, i), '']); seg.push([k, r]); at = i + m.length; return m; });
    if (at < s.length) seg.push([s.slice(at), '']);
    return seg;
  }

  // ---------- 篮子里的东西拿来干什么 ----------
  // 吃的 18 样：能喂跟着主角跑的伙伴
  const FOOD = 'apple orange pear banana strawberry watermelon pumpkin carrot corn cabbage tomato mushroom egg bread honey cake milk acorn'.split(' ');
  // 每种属性最爱吃的 2 样（按怪兽的第一个属性 type 查，固定写死、不随机）。照「像它会吃的」挑：火烤玉米、水系的西瓜、电系的香蕉橙子、冰系的牛奶草莓、
  // 地面的胡萝卜南瓜、飞行的玉米草莓、虫子的蜂蜜梨、岩石的橡果鸡蛋、幽灵的南瓜蛋糕……18 样每样出现 1–2 次
  const LOVE = {
    normal: ['apple', 'bread'], fire: ['corn', 'tomato'], water: ['watermelon', 'cabbage'], grass: ['pear', 'cabbage'], spark: ['banana', 'orange'], ice: ['milk', 'strawberry'],
    fight: ['egg', 'banana'], poison: ['mushroom', 'tomato'], ground: ['carrot', 'pumpkin'], flying: ['corn', 'strawberry'], psychic: ['orange', 'cake'], bug: ['honey', 'pear'],
    rock: ['acorn', 'egg'], ghost: ['pumpkin', 'cake'], dragon: ['apple', 'honey'], dark: ['mushroom', 'acorn'], steel: ['milk', 'bread'],
  };
  const loveOf = type => LOVE[type] || LOVE.normal;
  // 岛民问「你有……吗？」要带冠词：英语 a / an / some，西语 un / una / 不带（这四样当不可数）
  const SOME = { bread: 1, honey: 1, milk: 1, corn: 1 };
  const enA = id => (SOME[id] ? 'some ' : /^[aeiou]/.test(WORDS[id][0]) ? 'an ' : 'a ') + WORDS[id][0];
  const esA = id => (SOME[id] ? WORDS[id][3].replace(/^(el|la) /, '') : WORDS[id][3].replace(/^el /, 'un ').replace(/^la /, 'una '));
  // 固定台词，四门课各一句：{W} 要学的词（拉丁字母的句首大写），{a} 带冠词的写法（英语、西语），{fav} 西语 favorito / favorita 跟着冠词；
  // 日语汉字后面括号里写读音（和 WORDS 一样）。界面语言的意思在字表 fd.l.<键>
  // @i18n-content 喂伙伴、岛民要东西时说的话（四门课的原文）
  const LINES = {
    yum: { en: '{W}! Yum! I like it!', es: '¡{W}! ¡Qué rico! ¡Me gusta!', ja: '{W}！おいしい！大好(だいす)き！', zh: '{W}！好吃！我喜欢！' },
    love: { en: '{W}! My favorite! Yum!', es: '¡{W}! ¡Es mi {fav}!', ja: '{W}！いちばん好(す)き！', zh: '{W}！我最爱吃了！' },
    full: { en: "I'm full! Thank you!", es: '¡Ya no tengo hambre! ¡Gracias!', ja: 'おなかいっぱい！ありがとう！', zh: '我吃饱了！谢谢！' },
    ask: { en: 'Do you have {a}? I need it.', es: '¿Tienes {a}? ¡Me hace falta!', ja: '{W}、ある？ほしいんだ。', zh: '你有{W}吗？我需要。' },
    here: { en: 'Here you are.', es: 'Aquí tienes.', ja: 'はい、どうぞ。', zh: '给你。' },
    thanks: { en: 'Thank you! Here are 10 coins.', es: '¡Gracias! Aquí tienes 10 monedas.', ja: 'ありがとう！10コインあげるね。', zh: '谢谢你！送你 10 个金币。' },
    where: { en: 'I think it is in this town today. Look around!', es: 'Creo que hoy está en este pueblo. ¡Busca bien!', ja: 'きょう、この町(まち)のどこかにあるよ。さがしてみて！', zh: '今天镇上就有，找找看吧！' },
  };
  // @i18n-content-end
  const cap1 = x => x.charAt(0).toUpperCase() + x.slice(1);
  // 一句台词在这门课里的写法：{ t 写法, say 交给手机念的（日语是假名）, seg [[字, 读音], …] }
  function line(key, id, course) {
    const L = LINES[key], c = L[course] ? course : 'en', w = id ? WORDS[id] : null;
    let s = L[c];
    if (w) s = s.split('{W}').join(c === 'es' ? cap1(w[3]) : c === 'zh' ? w[1] : c === 'ja' ? w[4] : cap1(w[0])).split('{a}').join(c === 'es' ? esA(id) : enA(id)).split('{fav}').join(/^la /.test(w[3]) ? 'favorita' : 'favorito');
    const seg = c === 'ja' ? rubySeg(s) : [[s, '']];
    return { t: seg.map(x => x[0]).join(''), say: seg.map(x => x[1] || x[0]).join(''), seg };
  }

  // ---------- 哪座岛多见什么 ----------
  const SET = {
    hello: 'orange banana flower letter map key coin umbrella', crayon: 'flower apple strawberry book letter gift leaf bell', farm: 'pumpkin carrot corn cabbage tomato egg milk honey apple pear bread',
    school: 'book key letter apple umbrella leaf coin acorn bread milk', lab: 'crystal key coin book map leaf milk egg', circus: 'gift bell cake banana orange coin strawberry watermelon',
    clock: 'key bell coin book letter umbrella acorn leaf', party: 'cake strawberry gift honey bell bread milk orange egg', jungle: 'banana mushroom leaf feather honey flower watermelon orange crystal',
    city: 'umbrella key coin letter book map bread gift milk', sports: 'orange apple watermelon banana flower bell map pear tomato', snow: 'acorn crystal bell gift leaf feather milk cake pear', ruins: 'crystal coin key map mushroom feather letter corn',
  };
  const WILD = 'mushroom acorn leaf feather flower'.split(' '), SAND = 'shell starfish shell starfish coin crystal feather'.split(' ');
  Object.keys(SET).forEach(k => { SET[k] = SET[k].split(' '); });

  // ---------- 岛民想要什么：每天每座小镇 1–2 个人，一人一样 ----------
  // 东西：这座岛常见的（SET[theme]）+ 路上的（WILD），小镇里有沙滩再加海边的（SAND）。按「日期 + 地图 + 这份存档的数」算（和 plan() 一样同一天不变）；
  // 东西和人分开算：plan() 只要东西（今天在这座小镇里放一个），不用知道谁要
  function wantItems(m, day, salt) {
    if (!m || m.kind !== 'town' || !m.grid) return [];
    const R = rng(hash(day + '|' + m.id + '|' + salt + '|want')), pool = [...new Set((SET[m.theme] || SET.hello).concat(WILD, m.grid.some(r => r.includes('S')) ? SAND : []))];
    const n = R() < .5 ? 1 : 2, out = [];
    while (out.length < n) { const k = pool[Math.floor(R() * pool.length)]; if (!out.includes(k)) out.push(k); }
    return out;
  }
  // 平常的岛民：镇上站着说话的（talk）、出题的（quiz）。不挑：委托人（quests.js 的 map + npc）、对战的人、剧情里的人（story、showIf / hideIf）、
  // 送东西的、剧情临时放上去的、怪兽、回声博士（第 1 座岛 1 号）
  const QG = new Map();
  function ordinary(m, n) {
    if (!n || (n.role !== 'talk' && n.role !== 'quiz') || n.showIf || n.hideIf || n.mon || n.give || n.temp) return false;
    if (m.z === 0 && n.role === 'talk' && String(n.id) === '1') return false;
    const Q = root.QUESTS;
    if (!QG.has(m.id) && Q) QG.set(m.id, new Set(Q.list.filter(q => q.map === m.id).map(q => String(q.npc))));
    return !(QG.get(m.id) || new Set()).has(String(n.id));
  }
  // 今天这座小镇谁想要什么：[{ npc 人的编号, name 东西 }]（平常的人不够就少几个）
  function wants(m, day, salt) {
    const items = wantItems(m, day, salt); if (!items.length) return [];
    const R = rng(hash(day + '|' + m.id + '|' + salt + '|who')), C = (m.npcs || []).filter(n => ordinary(m, n)).map(n => [R(), n]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
    return items.slice(0, C.length).map((name, i) => ({ npc: String(C[i].id), name }));
  }

  // ---------- 放在哪 ----------
  const PER = { town: 5, route: 7 }, COINS = 40, EACH = 2, GAP = 2, REACH = .6;
  const GIFT = { 8: [['ball', 5]], 16: [['superpotion', 3]], 24: [['superball', 5]], 32: [['superball', 10], ['revive', 3]] };
  const DIR4 = [[0, -1], [0, 1], [-1, 0], [1, 0]], PLAIN = '.=FS', DOOR = 'cmghja';
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const okMap = m => !!m && (m.kind === 'town' || m.kind === 'route') && !!m.grid;
  // 一张图上哪些格子能放（只看地图，同一张图每次一样）：[{ x, y, c 地面, b 有多「靠边上」, far 要会踏浪 / 有回声技能才到得了, wet 挨着水 }]
  const SPOTS = new Map();
  function spots(m) {
    const old = SPOTS.get(m.id); if (old && old.grid === m.grid) return old.out;
    const EM = root.EchoMaps, P3 = root.EchoProps3D, WALK = EM.WALK, W = m.W, H = m.H, N = W * H, G = m.grid;
    // 一格一个字节（I = y * W + x）：一张图一千多格，用「x,y」的字符串做集合要慢好几倍，进地图那一下手机上看得出来
    const ch = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? '#' : G[y][x]), no = new Uint8Array(N), wet = new Uint8Array(N), men = new Uint8Array(N), rock = new Uint8Array(N);
    const put = (a, x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) a[y * W + x] = 1; }, putK = k => { const p = k.split(','); put(no, +p[0], +p[1]); };
    const ban = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) put(no, x + i, y + j); }, cross = (a, x, y) => DIR4.forEach(d => put(a, x + d[0], y + d[1]));
    (m.boulders || []).forEach(b => put(rock, b.x, b.y));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = G[y][x];
      if ('^v<>'.includes(c)) ban(x, y, 2); else if ('ZK%UeuI:_@B*o'.includes(c)) ban(x, y, 1); else if ('nbOLw|,'.includes(c)) { put(no, x, y); cross(no, x, y); } else if ('~D'.includes(c)) cross(wet, x, y);
      else if (DOOR.includes(c)) { put(no, x, y); ban(x, y + 1, 1); }
    }
    (m.npcs || []).forEach(n => { if (n.hm) return; ban(n.x, n.y, 1); if (n.ox != null) ban(n.ox, n.oy, 1); if (!n.showIf && !n.hideIf && n.role !== 'guard') put(men, n.x, n.y); });
    [].concat(root.EchoHomes ? root.EchoHomes.cells(m.id) : [], m.hidden || [], m.boulders || [], m.gates || [], m.picks || [], m.signs || [], m.dives || [], m.surfaces || []).forEach(q => q && q.x != null && ban(q.x, q.y, 1));
    (m.warps || []).forEach(q => ban(q.x, q.y, 1)); if (m.start) ban(m.start.x, m.start.y, 1);
    Object.keys(m.paintAs || {}).forEach(putK);
    // 道具：占的格子、伸进路里的小东西（长椅、花盆……）都让开
    const props = [];
    if (P3) { try { P3.plan(m).forEach(p => { (p.cells || []).forEach(putK); if (p.y == null) { const I = P3.KINDS[p.kind] || {}; props.push([p.x, p.z, Math.max(I.w || .5, I.d || .5) / 2 * (p.scale || 1) + .3]); } }); } catch (e) { /* 道具算不出来就不管它 */ } }
    // op 站得住的；pd 离小路几格（不算墙，看着远就行；5 = 五格以外）：从左上扫一遍、从右下扫一遍
    const op = new Uint8Array(N), pd = new Uint8Array(N).fill(5);
    for (let i = 0; i < N; i++) { const c = G[i / W | 0][i % W]; op[i] = WALK.includes(c) && !men[i] ? 1 : 0; if (c === '=') pd[i] = 0; }
    const scan = (x, y, s) => { const i = y * W + x; let v = pd[i]; [[-1, 0], [-1, -1], [0, -1], [1, -1]].forEach(([dx, dy]) => { const a = x + dx * s, b = y + dy * s; if (a >= 0 && b >= 0 && a < W && b < H) v = Math.min(v, pd[b * W + a] + 1); }); pd[i] = v; };
    for (let i = 0; i < N; i++) scan(i % W, i / W | 0, 1); for (let i = N - 1; i >= 0; i--) scan(i % W, i / W | 0, -1);
    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && op[y * W + x] === 1, tall = (x, y) => !WALK.includes(ch(x, y)) && !'~D|,L'.includes(ch(x, y));
    // 走得到的：从通到外面的出口进来，什么回声技能都没有；sea = 会踏浪、障碍都能过
    const edge = (m.groups || []).filter(g => '^v<>'.includes(g.via)), gs = edge.length ? edge : m.groups || [];
    const flood = sea => {
      const go = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const i = y * W + x, c = G[y][x]; if (men[i]) return false; if (rock[i]) return sea; return WALK.includes(c) || (c >= '1' && c <= '9') || c === '*' || (sea && 'nb~Dw'.includes(c)); };
      const seen = new Uint8Array(N), q = [], add = (x, y) => { if (go(x, y) && !seen[y * W + x]) { seen[y * W + x] = 1; q.push(x, y); } };
      gs.forEach(g => { const a = EM.arrival(m, 'from:' + g.to + '@' + (g.k || 0)); add(a.x, a.y); });
      while (q.length) { const y = q.pop(), x = q.pop(); for (const [dx, dy] of DIR4) { if (ch(x + dx, y + dy) === 'L') { if (dy === 1) add(x, y + 2); } else add(x + dx, y + dy); } }
      return seen;
    };
    const near = flood(false), all = flood(true), out = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i0 = y * W + x, c = G[y][x]; if (!PLAIN.includes(c) || no[i0] || !all[i0]) continue;
      // 一格宽的窄道、死胡同口不放：它得在一块 2×2 的空地里，左右 / 上下不能两边都是墙
      if ((!open(x - 1, y) && !open(x + 1, y)) || (!open(x, y - 1) && !open(x, y + 1))) continue;
      if (![[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([i, j]) => open(x + i, y) && open(x, y + j) && open(x + i, y + j))) continue;
      if (props.some(p => Math.hypot(p[0] - x - .5, p[1] - y - .5) < p[2])) continue;
      let wall = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (!open(x + i, y + j)) wall++;
      // 南边挨着树、房子：平常的镜头朝北看，东西被挡在它们后面——尽量不放
      const back = tall(x, y + 1) ? 3 : tall(x, y + 2) ? .8 : 0; out.push({ x, y, c, far: !near[i0], wet: !!wet[i0], b: [-.75, 0, .35, .5, .5, .45][pd[i0]] + Math.min(wall, 10) * .035 - back });
    }
    const dry = out.filter(q => !q.wet), fin = dry.length >= PER[m.kind] * 2 ? dry : out;
    SPOTS.set(m.id, { grid: m.grid, out: fin }); return fin;
  }
  // 今天这张图放哪些：[{ i, name, x, y, yaw }]，x / y 是格子；day 'YYYY-MM-DD'，salt 这份存档的数
  function plan(m, day, salt) {
    if (!okMap(m)) return [];
    const want = PER[m.kind], R = rng(hash(day + '|' + m.id + '|' + salt)), C = spots(m).map(q => ({ q, s: R() + q.b - (q.far ? 9 : 0) - (q.wet ? 3 : 0) })).sort((a, b) => b.s - a.s), got = [];
    // 先挑离得开的，凑不够再靠近一点，最少隔 GAP 格
    for (let gap = 8; gap >= GAP && got.length < want; gap -= 1.5) for (const { q } of C) { if (got.length >= want) break; if (got.every(p => Math.hypot(p.x - q.x, p.y - q.y) >= Math.max(GAP, gap))) got.push(q); }
    const bag = list => { let b = []; return () => { if (!b.length) b = list.map(k => [R(), k]).sort((p, q) => p[0] - q[0]).map(p => p[1]); return b.pop(); }; };
    const own = bag(SET[m.theme] || SET.hello), wild = bag(WILD), sand = bag(SAND), any = bag(LIST), used = new Set();
    const out = got.map((q, i) => {
      const beach = q.c === 'S' && m.theme !== 'city'; let name = null;
      for (let t = 0; t < 12; t++) { const r = R(); name = (beach && r < .7 ? sand : r < .58 ? own : m.kind === 'route' && r < .8 ? wild : any)(); if (!used.has(name)) break; }
      used.add(name); return { i, name, x: q.x, y: q.y, yaw: Math.round(R() * 628) / 100 };
    });
    // 今天有人想要的东西：这座小镇里一定有一个（没有就从后往前换掉一样不是别人要的）
    const wl = m.kind === 'town' ? wantItems(m, day, salt) : [];
    wl.forEach(w => { if (out.some(q => q.name === w)) return; for (let j = out.length - 1; j >= 0; j--) if (!wl.includes(out[j].name)) { out[j].name = w; break; } });
    return out;
  }

  const FEED = 5, PAY = 10;   // 一只怪兽一天最多喂几次（得经验）；给岛民一样东西固定几个金币
  const API = { WORDS, LIST, PER, COINS, EACH, GAP, REACH, GIFT, SET, WILD, SAND, FOOD, LOVE, LINES, FEED, PAY, word, meanOf, emoji, spots, plan, hash, loveOf, line, enA, esA, wantItems, wants, ordinary };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.EchoFinds = API;

  // ================= 大地图里的那一半（world.js 的 init / onMap / tick / view / menuBtn 叫它） =================
  const I18N = root.EchoI18n, tx = (k, p) => (I18N ? I18N.t(k, p) : k), hx = (k, p) => (I18N ? I18N.h(k, p) : k);
  if (I18N) I18N.add({
    zh: {
      'fd.menu': '🧺 我的篮子', 'fd.title': '🧺 我的篮子 · 认识了 {a}/{b} 种', 'fd.new': '新！', 'fd.coin': '💰 +{n}', 'fd.back': '返回菜单',
      'fd.how': '在小镇和路上跑过去，碰到就捡进篮子；每天都会有新的。吃的可以喂伙伴，岛民想要的可以送给 TA。点图听读音。',
      'fd.next': '🎁 再捡到 {n} 种新的，送你 {what}', 'fd.all': '🎉 {n} 种全都捡到过了！',
      'fd.gift': '🎁 捡到 {n} 种了！送你 {what}', 'fd.hear': '听一遍：{w}', 'fd.none': '还没捡到',
      // 篮子
      'fd.feed': '😋 给 {name} 吃', 'fd.wantBtn': '🎁 {who} 想要', 'fd.wantGo': '🎁 {who} 在{town}，走过去按 A 就能给 TA。',
      'fd.loves': '💗 {name} 最爱吃：{list}', 'fd.heart': '{name} 最爱吃', 'fd.where': '常见：{p}', 'fd.where.wild': '路边的草地', 'fd.where.sand': '海边的沙滩', 'fd.sep': '、', 'fd.wm': '{w}（{m}）',
      'fd.noLead': '还没有伙伴跟着你。', 'fd.xp': '😋 {name} 得到 {n} 点经验', 'fd.full': '{name} 今天吃饱了，明天再喂吧（东西还在篮子里）。',
      // 捡到时小卡片上的那一行
      'fd.can.feed': '可以喂伙伴', 'fd.can.love': '{name} 最爱吃', 'fd.can.want': '{who} 想要这个',
      // 岛民要东西的对话
      'fd.give': '🎁 给 TA', 'fd.later': '以后再说', 'fd.notYet': '还没有', 'fd.sayIt': '把东西递给 TA，说：', 'fd.noSay': '现在不方便说，直接给',
      // 委托本里那一小块
      'fd.q.title': '🧺 今天想要东西的人', 'fd.q.wants': '想要：{w}', 'fd.q.done': '✅ 已经给了', 'fd.q.have': '🧺 篮子里有，去找 TA 按 A', 'fd.q.need': '🔎 还没有，在这座镇上找找',
      'fd.q.none': '去过的小镇里，今天没有人想要东西。',
      // 台词在界面语言里的意思（原文在上面的 LINES）：{w} 那样东西，{a} 带冠词的写法
      'fd.l.yum': '{w}！好吃！我喜欢！', 'fd.l.love': '{w}！我最爱吃了！', 'fd.l.full': '我吃饱了！谢谢！', 'fd.l.ask': '你有{a}吗？我需要。',
      'fd.l.here': '给你。', 'fd.l.thanks': '谢谢你！送你 10 个金币。', 'fd.l.where': '今天镇上就有，找找看吧！',
    },
    en: {
      'fd.menu': '🧺 My basket', 'fd.title': '🧺 My basket · found {a}/{b}', 'fd.new': 'New!', 'fd.coin': '💰 +{n}', 'fd.back': 'Back to menu',
      'fd.how': 'Run into things in towns and on the roads to put them in your basket. New ones appear every day. Feed food to your partner, or give things to islanders who want them. Tap a picture to hear it.',
      'fd.next': { one: '🎁 Find {n} more new thing to get {what}', other: '🎁 Find {n} more new things to get {what}' }, 'fd.all': '🎉 You have found all {n}!',
      'fd.gift': '🎁 {n} different finds! You get {what}', 'fd.hear': 'Hear it: {w}', 'fd.none': 'Not found yet',
      'fd.feed': '😋 Feed {name}', 'fd.wantBtn': '🎁 {who} wants it', 'fd.wantGo': '🎁 {who} is in {town}. Walk over and press A to give it.',
      'fd.loves': '💗 {name} loves: {list}', 'fd.heart': "{name}'s favorite", 'fd.where': 'Often in: {p}', 'fd.where.wild': 'grass by the roads', 'fd.where.sand': 'sandy beaches', 'fd.sep': ', ', 'fd.wm': '{w} ({m})',
      'fd.noLead': 'No partner is with you yet.', 'fd.xp': '😋 {name} got {n} XP', 'fd.full': '{name} is full today. Feed it again tomorrow (the food is still in your basket).',
      'fd.can.feed': 'Food for your partner', 'fd.can.love': "{name}'s favorite food", 'fd.can.want': '{who} wants this',
      'fd.give': '🎁 Give it', 'fd.later': 'Not now', 'fd.notYet': "I don't have it", 'fd.sayIt': 'Hand it over and say:', 'fd.noSay': 'Give it without speaking',
      'fd.q.title': '🧺 Islanders who want something today', 'fd.q.wants': 'Wants: {w}', 'fd.q.done': '✅ Given', 'fd.q.have': '🧺 In your basket. Find them and press A', 'fd.q.need': '🔎 Not yet. Look around this town',
      'fd.q.none': 'Nobody in the towns you have visited wants anything today.',
      'fd.l.yum': '{w}! Yum! I like it!', 'fd.l.love': '{w}! My favorite! Yum!', 'fd.l.full': "I'm full! Thank you!", 'fd.l.ask': 'Do you have {a}? I need it.',
      'fd.l.here': 'Here you are.', 'fd.l.thanks': 'Thank you! Here are 10 coins.', 'fd.l.where': 'I think it is in this town today. Look around!',
    },
  });
  // game.js 的 api、MonsterGame、world.js 的钩子 { save() 走 savePos, hud(), idle() 没有对话和弹窗, talk(页, 完了以后), chat(人) 说平常的话, who(人, 地图) 名字和样子,
  //   map() 现在的地图, follow() 跟着的怪兽现在画在地图上没有, visited() 去过的岛 }
  let E = null, MG = null, WH = null;
  let cur = null, shown = [], fly = [], cardT = 0;   // cur 这张图今天的 { id, day, list, t 上次看日期, px, py 主角上一帧在哪 }；shown 给渲染器的；fly 正飞向主角的
  const FLY = 460, CARD = 2200;
  const on = () => { if (!E) return false; const v = E.S.settings.finds; return v === true || (v == null && !(E.autoOff ? E.autoOff() : navigator.webdriver)); };
  const course = () => E.course || 'en', ui = () => (I18N ? I18N.lang() : 'zh');
  const rec = () => (E.S.world && E.S.world.finds) || null;
  // 这份存档的数：头一次按「名字 + 第一只怪兽」算，捡到第一样时写进存档，以后改名、放走怪兽都不变
  const salt = () => { const f = rec(); if (f && f.s != null) return f.s; const b = (E.S.mon && E.S.mon.box || [])[0]; return hash((E.S.player && E.S.player.name || '') + '|' + (b && b.uid || '')) % 99991; };
  // 存档记的那一天算不算今天：同一天；或者比今天晚一天（往西飞、过了零点又把钟往回拨）——还算那一天，捡过的不再出来。
  // 晚得更多 = 日期以前调快过（误设成明年，又调回来）：照今天重新算，不然要等到那一天才又有东西捡
  const sameDay = (d, today) => { if (!d || d === today) return d === today; const t = new Date(today + 'T12:00:00'); t.setDate(t.getDate() + 1); return d === E.dayStr(t); };
  const gotOf = () => { const f = rec(); return f && sameDay(f.d, E.dayStr()) && Array.isArray(f.got) ? f.got : []; };
  const kinds = () => { const n = (rec() || {}).n || {}; return LIST.filter(k => n[k] > 0).length; };
  function store() {
    const d = E.dayStr(), w = E.S.world, f = w.finds && typeof w.finds === 'object' ? w.finds : (w.finds = { s: salt(), d: '', got: [], c: 0, n: {}, g: [], has: {}, hb: 1 });
    if (!f.n || typeof f.n !== 'object') f.n = {}; if (!Array.isArray(f.g)) f.g = []; bagFix(f);
    if (!Array.isArray(f.got) || !sameDay(f.d, d)) { f.got = []; f.c = 0; f.d = d; f.fed = {}; f.gave = []; }
    if (!f.fed || typeof f.fed !== 'object') f.fed = {}; if (!Array.isArray(f.gave)) f.gave = [];
    return f;
  }
  // 篮子：老存档第一次打开时（还没有 hb）按捡过几次补进去，每样最多 3 个，只补一次。补了返回 true（叫的人负责存）
  function bagFix(f) {
    if (!f || typeof f !== 'object') return false;
    if (!f.has || typeof f.has !== 'object') f.has = {};
    if (f.hb) return false;
    LIST.forEach(k => { const n = (f.n && f.n[k]) | 0; if (n > 0 && !(f.has[k] > 0)) f.has[k] = Math.min(3, n); });
    f.hb = 1; return true;
  }
  const bag = () => { const f = rec(); bagFix(f); return (f && f.has) || {}; };
  // 今天的：喂过几次、给过谁（存档记的不是今天 = 都还没有；只读，不改存档）
  const today = k => { const f = rec(); return f && sameDay(f.d, E.dayStr()) && f[k] ? f[k] : k === 'gave' ? [] : {}; };
  // 进了一张图（world.js loadMap）/ 过了零点：算今天放哪些
  function onMap(m) {
    fly = []; shown = []; cur = null;
    if (on() && bagFix(rec())) WH.save();   // 老存档第一次打开：按捡过几次补进篮子
    if (!on() || !okMap(m)) return;
    const day = E.dayStr(), got = new Set(gotOf()); cur = { id: m.id, day, t: 0, px: null, py: 0, list: [] };   // 万一算不出来：这张图今天没有，别每一帧再算
    try { cur.list = plan(m, day, salt()).filter(q => !got.has(m.id + ':' + q.i)).map(q => ({ id: m.id + ':' + q.i, u: day + m.id + ':' + q.i, name: q.name, x: q.x, y: q.y, yaw: q.yaw })); shown = cur.list; } catch (e) { if (root.EchoErr) root.EchoErr.log('finds', String(e && e.message || e), m.id); }
  }
  // 每一帧（走完路以后）：at 主角中心 [x, y]；idle 现在没有对话、剧情、弹窗
  function tick(now, m, at, idle) {
    if (!on()) { if (cur) { cur = null; shown = []; fly = []; } return; }
    if (!okMap(m)) return;
    if (!cur || cur.id !== m.id) onMap(m);
    else if (now - cur.t > 3000) { cur.t = now; if (cur.day !== E.dayStr()) onMap(m); }
    if (!cur) return;
    const [x, y] = at, x0 = cur.px, y0 = cur.py; cur.px = x; cur.py = y;
    if (!idle || !cur.list.length) return;
    // 骑车一帧能跑过大半格：看这一帧走过的那一小段，不只看终点；传送（一下子跳很远）只看终点
    const dx = x0 == null ? 0 : x - x0, dy = x0 == null ? 0 : y - y0, l2 = dx * dx + dy * dy, seg = l2 > 1e-9 && l2 < 2.6;
    for (const q of cur.list) {
      const k = seg ? Math.max(0, Math.min(1, ((q.x - x0) * dx + (q.y - y0) * dy) / l2)) : 1, ax = seg ? x0 + dx * k : x, ay = seg ? y0 + dy * k : y;
      if ((q.x - ax) ** 2 + (q.y - ay) ** 2 < REACH * REACH) { take(q, now); return; }
    }
  }
  function take(q, now) {
    const f = store(), first = !f.n[q.name], pay = f.c + EACH <= COINS ? EACH : 0;
    cur.list = shown = cur.list.filter(p => p !== q); fly.push({ q, t0: now });
    f.got.push(q.id); f.n[q.name] = (f.n[q.name] || 0) + 1; f.has[q.name] = (f.has[q.name] | 0) + 1;
    if (pay) { f.c += pay; E.S.coins += pay; }
    const n = kinds(), gift = []; if (first) Object.keys(GIFT).forEach(k => { if (n >= +k && !f.g.includes(+k)) { f.g.push(+k); GIFT[k].forEach(([it, c]) => MG.addItem(it, c)); gift.push(+k); } });
    WH.save(); E.SFX.coin(); if (E.renderTop) E.renderTop();
    card(q.name, first, pay, f.n[q.name]);
    if (gift.length) { WH.hud(); setTimeout(() => gift.forEach(k => E.toast(tx('fd.gift', { n: k, what: giftText(k) }), 'gold')), CARD); }   // 礼物已经给了；提示等小卡片收起来再弹，不盖住刚学的词
    setTimeout(() => { if (!WH.idle || WH.idle()) speak(q.name); }, 140);   // 等「叮」响一下再念；正好开始对话了就不抢话
  }
  // 给渲染器的：[{ id, u, name, x, y, yaw, k? }]；u 带着日期，渲染器按它存网格（过了零点同一个编号换成别的东西了）；k = 0–1 正在飞向主角（飞完就没了）
  function view(now) {
    if (!fly.length) return shown;
    fly = fly.filter(p => now - p.t0 < FLY);
    return shown.concat(fly.map(p => Object.assign({}, p.q, { k: Math.max(0, Math.min(1, (now - p.t0) / FLY)) })));
  }
  const speak = id => { const w = word(id, course()); if (w && E.sayFile) E.sayFile('assets/finds/' + course() + '/' + id + '.ogg', w.say); };
  const giftText = k => GIFT[k].map(([it, c]) => { const o = MG.ITEMS[it]; return o.icon + ' ' + E.label(o) + ' ×' + c; }).join(' + ');
  // 要学的词：日语标假名、中文标拼音（设置「读音」关了就不标）
  function wordHTML(id) {
    const c = course(), w = word(id, c), r = E.lang && E.lang.script !== 'latin' && E.S.settings.ruby !== false;
    return '<b class="fd-w' + (/[^ ]{10}|[ぁ-ヿ一-鿿]{6}/.test(w.t) ? ' long' : '') + '" lang="' + (c === 'zh' ? 'zh-CN' : c) + '">' + (r ? w.seg.map(([t, y]) => (y ? '<ruby>' + E.esc(t) + '<rt>' + E.esc(y) + '</rt></ruby>' : E.esc(t))).join('') : E.esc(w.t)) + '</b>';
  }
  const pic = id => { const i = LIST.indexOf(id); return '<i class="fd-pic" aria-hidden="true" style="background-position:' + (i % 8 / 7 * 100).toFixed(2) + '% ' + (Math.floor(i / 8) / 3 * 100).toFixed(2) + '%"></i>'; };
  function card(id, first, pay, n) {
    const w = document.getElementById('world'); if (!w) return;
    let el = document.getElementById('w-find'); if (!el) { el = document.createElement('div'); el.id = 'w-find'; el.className = 'w-find'; el.setAttribute('aria-live', 'polite'); w.appendChild(el); }
    const mean = meanOf(id, course(), ui()), use = useLine(id);
    el.innerHTML = pic(id) + '<div class="fd-t">' + wordHTML(id) + (mean ? '<small>' + E.esc(mean) + '</small>' : '') + (use ? '<small class="fd-use">' + E.esc(use) + '</small>' : '') + '</div><div class="fd-r">' + (first ? '<em>' + hx('fd.new') + '</em>' : '<span>×' + n + '</span>') + (pay ? '<span>' + hx('fd.coin', { n: pay }) + '</span>' : '') + '</div>';
    // 指路的横条（w-note）正好在那儿：挪到它下面
    const note = document.getElementById('w-note'), nb = note && !note.hidden && note.offsetHeight ? note.getBoundingClientRect().bottom - w.getBoundingClientRect().top + 8 : 0;
    el.style.top = ''; if (nb > el.offsetTop) el.style.top = Math.round(nb) + 'px';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');   // 接连捡两样：从头滑一次
    clearTimeout(cardT); cardT = setTimeout(() => el.classList.remove('show'), CARD);
  }
  // ---------- 用处 ----------
  const lead = () => (MG && MG.lead ? MG.lead() : null);
  const leadLove = () => { const L = lead(), sp = L && MG.species ? MG.species(L.sp) : null; return sp ? loveOf(sp.type) : []; };
  // 捡到时卡片上的那一行：今天正好有人想要的优先；吃的写「可以喂伙伴」，伙伴最爱吃的写「<名字> 最爱吃」
  function useLine(id) {
    const w = wantsToday().find(x => x.name === id && !x.gave);
    if (w) return tx('fd.can.want', { who: w.who });
    if (!FOOD.includes(id)) return '';
    return leadLove().includes(id) ? tx('fd.can.love', { name: MG.nm(lead()) }) : tx('fd.can.feed');
  }
  // 台词在界面语言里的意思；界面语言就是要学的语言 = null（不显示那一行）
  function lineMean(key, id) {
    const c = course(), u = ui();
    if (u === c) return null;
    if (!id) return tx('fd.l.' + key);
    const m = meanOf(id, c, u) || WORDS[id][0], cjk = /^(ja|zh)/.test(u), a = u === 'en' ? enA(id) : u === 'es' ? esA(id) : u === 'zh' ? WORDS[id][1] : m;
    return tx('fd.l.' + key, { w: cjk ? m : cap1(m), a: cjk ? a : a.toLowerCase() });
  }
  // 一页台词（world.js 的对话框）：要学的语言那句 + 下面一行意思。lang：别的课不再拿台词翻译表换（已经是这门课的了）；own：直接念这一句
  function linePage(key, id, who, extra) {
    const L = line(key, id, course()), r = E.lang && E.lang.script !== 'latin' && E.S.settings.ruby !== false && L.seg.some(x => x[1]);
    return Object.assign({ who: who.name, look: who.look, g: who.g, emo: who.emo, en: L.t, sayT: L.say, enHTML: r ? segHTML(L.seg) : null, gl: lineMean(key, id), own: true, lang: true }, extra || {});
  }
  const segHTML = seg => seg.map(([t, y]) => (y ? '<ruby>' + E.esc(t) + '<rt>' + E.esc(y) + '</rt></ruby>' : E.esc(t))).join('');

  // ---- 喂伙伴 ----
  // 经验照打赢一场野外对战算（monsters.js）：野外怪兽的等级 = zoneLv(z) + 0–2（平均 +1），赢一场拿 10 + 等级 × 8；z 是现在这张地图在第几座岛。
  // 普通吃的给半场（四舍五入），最爱吃的给一整场。第 1 座岛：一场 34 → 普通 17、最爱吃 34；第 5 座岛：一场 98 → 49、98
  const battleXp = z => 10 + (MG.zoneLv(z | 0) + 1) * 8;
  const feedXp = (love, z) => (love ? battleXp(z) : Math.round(battleXp(z) / 2));
  let joyT = null;   // 伙伴高兴的那一下 { t0, n 冒几颗心 }
  const JOY = 1500;
  // 给 world.js 的画面：{ hop 跳多高（格）, k 0–1 过了多久, n 几颗心 }；不在跳 = null
  function joy(now) {
    if (!joyT) return null;
    const k = (now - joyT.t0) / JOY;
    if (k < 0 || k >= 1) { if (k >= 1) joyT = null; return null; }
    return { hop: k < .4 ? Math.sin(k / .4 * Math.PI) * .55 : 0, k, n: joyT.n };
  }
  function feed(id) {
    const L = lead();
    if (!L) { E.toast(tx('fd.noLead')); return; }
    const f = store(); if (!FOOD.includes(id) || !(f.has[id] > 0)) return;
    E.closeModal();
    const love = leadLove().includes(id), name = MG.nm(L), shown = WH.follow ? WH.follow() : false, who = { name, emo: love ? '😍' : '😋' };
    // 吃饱了：不给经验、东西不扣
    if ((f.fed[L.uid] | 0) >= FEED) { say1(linePage('full', null, Object.assign({}, who, { emo: '😊' })), shown); E.toast(tx('fd.full', { name })); return; }
    const xp = feedXp(love, (WH.map() || {}).z);
    f.has[id]--; f.fed[L.uid] = (f.fed[L.uid] | 0) + 1;
    if (MG.monXp) MG.monXp(L, xp);
    E.save(); if (E.SFX && E.SFX.ok) E.SFX.ok(2);
    if (shown) joyT = { t0: performance.now(), n: love ? 2 : 1 };
    say1(linePage(love ? 'love' : 'yum', id, who), shown);
    if (root.MonTalk) root.MonTalk.say(L.sp, 'happy', { where: 'world', at: shown ? WH.head : null, wait: 6000, after: 400, fallback: 'happy' });   // 上面那句念完，它自己说一句
    else root.MonCry?.play(L.sp, 'happy', { wait: true });
    E.toast(tx('fd.xp', { name, n: xp }), 'gold');
    if (WH.hud) WH.hud();
  }
  // 伙伴说的那句：地图上看得见它 = 对话框（要学的那句 + 下面一行意思）；看不见（踏浪、在屋里……）= 只弹一行提示、念一遍
  function say1(pg, shown) {
    if (shown && WH.talk) { WH.talk([pg]); return; }
    E.toast(pg.en + (pg.gl ? '  ' + pg.gl : ''));
    E.say(pg.sayT || pg.en, undefined, pg.g, true);
  }

  // ---- 岛民想要 ----
  const WC = new Map();   // 地图 id → { key 日期|这份存档的数, list 今天的 wants }
  function wantsOn(m) {
    const day = E.dayStr(), s0 = salt(), key = day + '|' + s0 + '|' + (root.QUESTS ? 1 : 0), c = WC.get(m.id);
    if (c && c.key === key) return c.list;
    let list = []; try { list = wants(m, day, s0); } catch (e) { if (root.EchoErr) root.EchoErr.log('finds', String(e && e.message || e), m.id); }
    WC.set(m.id, { key, list }); return list;
  }
  // 这个人今天想要的东西（不想要 / 今天给过了 = null）
  function wantFor(m, n) {
    if (!E || !on() || !m || m.kind !== 'town' || !n || n.mon) return null;
    const w = wantsOn(m).find(x => x.npc === String(n.id));
    return w && !today('gave').includes(m.id + ':' + w.npc) ? w.name : null;
  }
  // 去过的小镇里今天谁想要什么：[{ map, z, npc, name, who 名字（界面上的写法）, town, gave, has }]（委托本、卡片、篮子用）
  function wantsToday() {
    if (!E || !on() || !root.EchoMaps) return [];
    const vis = WH.visited ? WH.visited() : {}, gave = today('gave'), has = bag(), out = [], cm = WH.map ? WH.map() : null;
    (E.W || []).forEach((w, z) => {
      const m = root.EchoMaps.get('t' + z); if (!m || !(vis[z] || (cm && cm.id === m.id))) return;
      wantsOn(m).forEach(x => { const n = (m.npcs || []).find(p => String(p.id) === x.npc); if (!n) return; out.push({ map: m.id, z, npc: x.npc, name: x.name, who: WH.who(n, m).shown, town: townOf(z), gave: gave.includes(m.id + ':' + x.npc), has: has[x.name] | 0 }); });
    });
    return out;
  }
  const townOf = z => { const w = E.W[z], m = root.EchoMaps && root.EchoMaps.get('t' + z); return w ? E.label({ zh: w.name, en: (m && m.en) || String(w.en).replace(/[!?]/g, '') + ' Town' }) : ''; };
  // 按 A：TA 要东西（返回 true = 这一下归这里管；今天不想要 / 给过了 = false，world.js 接着说平常的话）。
  // 不挡平常的话（出题的人照样能出题）：篮子里有 → 问「给 TA / 以后再说」，选「以后再说」接着说平常的话；
  // 没有 → 今天头一次问一下、告诉在哪儿找，之后再按 A 就是平常的话（这次打开游戏里记着，不存档）
  const asked = new Set();
  function wantTalk(n) {
    const m = WH.map(), id = wantFor(m, n);
    if (!id) return false;
    const info = WH.who(n, m), who = { name: info.name, look: info.look, g: info.g }, key = m.id + ':' + String(n.id), ak = E.dayStr() + '|' + key;
    const thanks = () => [linePage('thanks', null, who, { onShow: () => give(key, id) })];
    if (bag()[id] > 0) {
      const sayPg = { who: who.name, look: who.look, g: who.g, en: '', ui: tx('fd.sayIt'), kind: 'speak', target: line('here', null, course()).t, mean: lineMean('here'), own: true, lang: true,
        skipOk: true, skipLbl: tx('fd.noSay'), pass: thanks, fail: thanks };
      let later = false;
      WH.talk([linePage('ask', id, who, { kind: 'choice', opts: [{ html: hx('fd.give'), cls: 'sun' }, { html: hx('fd.later') }], pick: i => { later = i !== 0; return later ? [] : [sayPg]; } })],
        () => { if (later && WH.chat) WH.chat(n); });
      return true;
    }
    if (asked.has(ak)) return false;
    asked.add(ak);
    WH.talk([linePage('ask', id, who, { kind: 'choice', opts: [{ html: hx('fd.notYet') }], pick: () => [linePage('where', null, who)] })]);
    return true;
  }
  function give(key, id) {
    const f = store();
    if (f.gave.includes(key) || !(f.has[id] > 0)) return;
    f.has[id]--; f.gave.push(key); E.S.coins += PAY;
    E.save(); E.SFX.coin(); if (E.renderTop) E.renderTop();
    E.toast(emoji(id) + ' ' + tx('w.coins', { n: PAY }), 'gold');
  }
  // 地图上这个人头顶的泡泡里画什么（world.js 的 viewMap 每帧问）：表情 / null
  const wantEmoji = (m, n) => { const id = wantFor(m, n); return id ? emoji(id) : null; };

  // ---------- 篮子那一页 ----------
  // 这样东西在哪儿常见：去过的岛里常见它的第一座（没去过的就第一座）；只在路上 / 海边的写路边、沙滩
  function whereOf(id) {
    const vis = WH && WH.visited ? WH.visited() : {}, zs = [];
    (E.W || []).forEach((w, z) => { const m = root.EchoMaps && root.EchoMaps.get('t' + z); if (m && (SET[m.theme] || []).includes(id)) zs.push(z); });
    const z = zs.find(k => vis[k]) != null ? zs.find(k => vis[k]) : zs[0];
    return z != null ? townOf(z) : SAND.includes(id) ? tx('fd.where.sand') : tx('fd.where.wild');
  }
  function sheet() {
    const f0 = rec(); if (f0 && bagFix(f0)) E.save();   // 老存档第一次打开：按捡过几次补进篮子
    const f = f0 || {}, n = f.n || {}, has = bag(), a = kinds(), next = Object.keys(GIFT).map(Number).find(k => a < k), c = course(), L = lead(), love = leadLove(), wt = wantsToday().filter(x => !x.gave);
    const nm = L ? MG.nm(L) : '';
    const cell = id => {
      const k = has[id] | 0, mean = meanOf(id, c, ui()), lv = L && love.includes(id), w = wt.find(x => x.name === id);
      const heart = lv ? '<i class="fd-love" title="' + hx('fd.heart', { name: nm }) + '" aria-label="' + hx('fd.heart', { name: nm }) + '">💗</i>' : '';
      if (!n[id]) return '<div class="fd-i no" data-k="' + id + '" aria-label="' + hx('fd.none') + '">' + heart + pic(id) + '<b class="fd-w">?</b><small class="fd-wh">' + hx('fd.where', { p: whereOf(id) }) + '</small></div>';
      const btns = (k > 0 && L && FOOD.includes(id) ? '<button class="fd-use" data-act="fdFeed" data-k="' + id + '">' + hx('fd.feed', { name: nm }) + '</button>' : '') +
        (k > 0 && w ? '<button class="fd-use want" data-act="fdWant" data-k="' + id + '">' + hx('fd.wantBtn', { who: w.who }) + '</button>' : '');
      return '<div class="fd-i' + (k ? '' : ' zero') + '" data-k="' + id + '">' + heart + '<button class="fd-hear" data-act="fdSay" data-k="' + id + '" aria-label="' + hx('fd.hear', { w: word(id, c).t }) + '">' + pic(id) + wordHTML(id) + (mean ? '<small>' + E.esc(mean) + '</small>' : '') + '</button>' +
        '<em>×' + k + '</em>' + (k ? btns : '<small class="fd-wh">' + hx('fd.where', { p: whereOf(id) }) + '</small>') + '</div>';
    };
    const loves = L && love.length ? '<p class="fd-loves">' + hx('fd.loves', { name: nm, list: love.map(id => emoji(id) + ' ' + (meanOf(id, c, ui()) || word(id, c).t)).join(tx('fd.sep')) }) + '</p>' : '';
    E.openModal('<h2>' + hx('fd.title', { a, b: LIST.length }) + '</h2><p class="fd-how">' + hx('fd.how') + '</p>' + loves + '<p class="fd-next">' + (next ? hx('fd.next', { n: next - a, what: giftText(next) }) : hx('fd.all', { n: LIST.length })) + '</p>' +
      '<div class="fd-grid">' + LIST.map(cell).join('') + '</div>' +
      '<button class="btn wide ghost" data-act="wMenu">' + hx('fd.back') + '</button>');
  }
  // 委托本里那一小块：今天想要东西的人（谁、在哪座镇、要什么、给了没有）
  function questHTML() {
    if (!E || !on()) return '';
    const L = wantsToday(), c = course();
    return '<h3 class="fd-qh">' + hx('fd.q.title') + '</h3>' + (L.length ? L.map(x => {
      const st = x.gave ? 'done' : x.has ? 'have' : 'need', mean = meanOf(x.name, c, ui()), w = mean ? tx('fd.wm', { w: word(x.name, c).t, m: mean }) : word(x.name, c).t;
      return '<div class="ach fd-q" data-st="' + st + '" data-k="' + x.name + '"><span class="ae">' + emoji(x.name) + '</span><div style="flex:1;min-width:0"><b>' + E.esc(x.who) + ' · ' + E.esc(x.town) + '</b>' +
        '<small style="display:block">' + hx('fd.q.wants', { w }) + '</small><small style="display:block">' + hx('fd.q.' + st) + '</small></div></div>';
    }).join('') : '<p class="tip">' + hx('fd.q.none') + '</p>');
  }
  const actions = {
    fdOpen: () => sheet(), fdSay: t => speak(t.dataset.k), fdFeed: t => feed(t.dataset.k),
    fdWant: t => { const w = wantsToday().find(x => x.name === t.dataset.k && !x.gave); if (w) E.toast(tx('fd.wantGo', { who: w.who, town: w.town })); },
  };
  Object.assign(API, {
    init(api, mg, hooks) { E = api; MG = mg; WH = hooks; return actions; },
    on, onMap, tick, view, sheet, kinds, joy, wantFor, wantEmoji, wantTalk, wantsToday, questHTML, feed, feedXp, useLine,
    // 冒险菜单里的入口有两处，各管一个方向（style.css 的 .fd-go 收起另一个）：横屏在按钮格子里（第二排本来就空着）；竖屏在「这座岛的单词表」旁边——放进格子会多一排，小手机上就要滚了
    menuBtn: cls => (on() ? '<button class="' + cls + ' fd-go" data-act="fdOpen">' + hx('fd.menu') + (cls === 'link' ? ' ' + kinds() + '/' + LIST.length : '') + '</button>' : ''),
    _: { take, speak, give, bagFix, lineMean, state: () => ({ cur, fly: fly.length, joy: joyT }) },   // 测试用
  });
})(typeof window !== 'undefined' ? window : globalThis);
