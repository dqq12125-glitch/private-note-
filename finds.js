// 回声岛 · 路上捡到的东西（window.EchoFinds / Node 模块）
// 户外的小镇和路上，每天散着几样平常的小东西（苹果、贝壳、钥匙……）。跑过去碰到就捡起来，不停下来、没有对话框：
// 东西蹦起来飞到主角身上，左上角滑出一张小卡片（要学的语言的词、读音、界面语言的意思），念一遍，金币 +2。第一次捡到的词收进「捡到的东西」。
//
// 规矩：
//   · 放哪几样、放在哪：按「日期 + 地图 + 这份存档的一个数」算，同一天重新打开不会变；小镇 5 样、路上 7 样（PER）；
//     只放在走得到的空地上（草地、小路、花、沙地），不挨着出口、门口、告示牌、道具、人、草丛，不放在一格宽的窄道里；离小路远一点的地方优先；
//     也不挨着水——除了海路上那几座两三格宽的小沙滩（干的地方不够放才用）；
//   · 捡走了今天就没有了，明天重新放。存在 S.world.finds = { s 这份存档的数, d 哪一天, got ['地图:第几样'], c 今天给了多少金币, n { 词: 捡过几次 }, g [领过的档] }，
//     第一次捡到才写；存的时候走 world.js 的 savePos()（大存档走路不整份存）；
//   · 金币一样 2 个，一天最多 COINS 个（满了照样能捡、照样念）；集满 8 / 16 / 24 / 32 种各送一次固定的道具（GIFT，没有随机）。
//   · 开关 S.settings.finds：false 关、true 开、没有 = 开（自动化测试的浏览器里没写就当关着）。
// 配音：assets/finds/<课>/<词>.ogg（node tools/finds/voice.js，本机的 Kokoro 合成），跟着安装包走，不在课程包里；图：assets/finds/pics.webp（node tools/finds/pics.js，
// 就是地上那些模型拍的照片，8 列 4 行，按 LIST 的顺序）。加一样东西：props3d.js 的 ITEMS 加模型 → 这里 WORDS 加一行 → 两个脚本各跑一遍。
// 加载时不碰 DOM、不读存档；tests/finds.test.js 在 Node 里直接 require。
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
      const seg = []; let at = 0;
      w[4].replace(RUBY, (m, k, r, i) => { if (i > at) seg.push([w[4].slice(at, i), '']); seg.push([k, r]); at = i + m.length; return m; });
      if (at < w[4].length) seg.push([w[4].slice(at), '']);
      const t = seg.map(s => s[0]).join(''), say = seg.map(s => s[1] || s[0]).join('');
      return { t, r: say === t ? '' : say, say, seg };
    }
    return { t: w[0], r: '', say: w[0], seg: [[w[0], '']] };
  }
  // 界面语言的意思；界面语言就是要学的语言 = 没有意思（null）
  const meanOf = (id, course, ui) => (ui === (course || 'en') ? null : ui === 'zh' ? WORDS[id][1] : (I18N && I18N.pick({ zh: WORDS[id][1], en: WORDS[id][0] }, ui)) || WORDS[id][0]);
  const emoji = id => (WORDS[id] || [])[5] || '🧺';

  // ---------- 哪座岛多见什么 ----------
  const SET = {
    hello: 'orange banana flower letter map key coin umbrella', crayon: 'flower apple strawberry book letter gift leaf bell', farm: 'pumpkin carrot corn cabbage tomato egg milk honey apple pear bread',
    school: 'book key letter apple umbrella leaf coin acorn bread milk', lab: 'crystal key coin book map leaf milk egg', circus: 'gift bell cake banana orange coin strawberry watermelon',
    clock: 'key bell coin book letter umbrella acorn leaf', party: 'cake strawberry gift honey bell bread milk orange egg', jungle: 'banana mushroom leaf feather honey flower watermelon orange crystal',
    city: 'umbrella key coin letter book map bread gift milk', sports: 'orange apple watermelon banana flower bell map pear tomato', snow: 'acorn crystal bell gift leaf feather milk cake pear', ruins: 'crystal coin key map mushroom feather letter corn',
  };
  const WILD = 'mushroom acorn leaf feather flower'.split(' '), SAND = 'shell starfish shell starfish coin crystal feather'.split(' ');
  Object.keys(SET).forEach(k => { SET[k] = SET[k].split(' '); });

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
    (m.npcs || []).forEach(n => { ban(n.x, n.y, 1); if (n.ox != null) ban(n.ox, n.oy, 1); if (!n.showIf && !n.hideIf && n.role !== 'guard') put(men, n.x, n.y); });
    [].concat(m.hidden || [], m.boulders || [], m.gates || [], m.picks || [], m.signs || [], m.dives || [], m.surfaces || []).forEach(q => q && q.x != null && ban(q.x, q.y, 1));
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
    return got.map((q, i) => {
      const beach = q.c === 'S' && m.theme !== 'city'; let name = null;
      for (let t = 0; t < 12; t++) { const r = R(); name = (beach && r < .7 ? sand : r < .58 ? own : m.kind === 'route' && r < .8 ? wild : any)(); if (!used.has(name)) break; }
      used.add(name); return { i, name, x: q.x, y: q.y, yaw: Math.round(R() * 628) / 100 };
    });
  }

  const API = { WORDS, LIST, PER, COINS, EACH, GAP, REACH, GIFT, SET, word, meanOf, emoji, spots, plan, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.EchoFinds = API;

  // ================= 大地图里的那一半（world.js 的 init / onMap / tick / view / menuBtn 叫它） =================
  const I18N = root.EchoI18n, tx = (k, p) => (I18N ? I18N.t(k, p) : k), hx = (k, p) => (I18N ? I18N.h(k, p) : k);
  if (I18N) I18N.add({
    zh: {
      'fd.menu': '🧺 捡到的东西', 'fd.title': '🧺 捡到的东西 {a}/{b}', 'fd.new': '新！', 'fd.coin': '💰 +{n}', 'fd.back': '返回菜单',
      'fd.how': '在小镇和路上跑过去，碰到就捡起来；每天都会有新的。点一下听读音。',
      'fd.next': '🎁 再捡到 {n} 种新的，送你 {what}', 'fd.all': '🎉 {n} 种全都捡到过了！',
      'fd.gift': '🎁 捡到 {n} 种了！送你 {what}', 'fd.hear': '听一遍：{w}', 'fd.none': '还没捡到',
    },
    en: {
      'fd.menu': '🧺 Finds', 'fd.title': '🧺 My finds {a}/{b}', 'fd.new': 'New!', 'fd.coin': '💰 +{n}', 'fd.back': 'Back to menu',
      'fd.how': 'Run into things in towns and on the roads to pick them up. New ones appear every day. Tap one to hear it.',
      'fd.next': { one: '🎁 Find {n} more new thing to get {what}', other: '🎁 Find {n} more new things to get {what}' }, 'fd.all': '🎉 You have found all {n}!',
      'fd.gift': '🎁 {n} different finds! You get {what}', 'fd.hear': 'Hear it: {w}', 'fd.none': 'Not found yet',
    },
  });
  let E = null, MG = null, WH = null;   // game.js 的 api、MonsterGame、world.js 的钩子 { save() 走 savePos, hud(), idle() 没有对话和弹窗 }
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
    const d = E.dayStr(), w = E.S.world, f = w.finds && typeof w.finds === 'object' ? w.finds : (w.finds = { s: salt(), d: '', got: [], c: 0, n: {}, g: [] });
    if (!f.n || typeof f.n !== 'object') f.n = {}; if (!Array.isArray(f.g)) f.g = [];
    if (!Array.isArray(f.got) || !sameDay(f.d, d)) { f.got = []; f.c = 0; f.d = d; } return f;
  }
  // 进了一张图（world.js loadMap）/ 过了零点：算今天放哪些
  function onMap(m) {
    fly = []; shown = []; cur = null;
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
    f.got.push(q.id); f.n[q.name] = (f.n[q.name] || 0) + 1;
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
    const mean = meanOf(id, course(), ui());
    el.innerHTML = pic(id) + '<div class="fd-t">' + wordHTML(id) + (mean ? '<small>' + E.esc(mean) + '</small>' : '') + '</div><div class="fd-r">' + (first ? '<em>' + hx('fd.new') + '</em>' : '<span>×' + n + '</span>') + (pay ? '<span>' + hx('fd.coin', { n: pay }) + '</span>' : '') + '</div>';
    // 指路的横条（w-note）正好在那儿：挪到它下面
    const note = document.getElementById('w-note'), nb = note && !note.hidden && note.offsetHeight ? note.getBoundingClientRect().bottom - w.getBoundingClientRect().top + 8 : 0;
    el.style.top = ''; if (nb > el.offsetTop) el.style.top = Math.round(nb) + 'px';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');   // 接连捡两样：从头滑一次
    clearTimeout(cardT); cardT = setTimeout(() => el.classList.remove('show'), CARD);
  }
  // ---------- 「捡到的东西」 ----------
  function sheet() {
    const n = (rec() || {}).n || {}, a = kinds(), next = Object.keys(GIFT).map(Number).find(k => a < k), c = course();
    E.openModal('<h2>' + hx('fd.title', { a, b: LIST.length }) + '</h2><p class="fd-how">' + hx('fd.how') + '</p><p class="fd-next">' + (next ? hx('fd.next', { n: next - a, what: giftText(next) }) : hx('fd.all', { n: LIST.length })) + '</p>' +
      '<div class="fd-grid">' + LIST.map(id => { const mean = meanOf(id, c, ui());
        return n[id] ? '<button class="fd-i" data-act="fdSay" data-k="' + id + '" aria-label="' + hx('fd.hear', { w: word(id, c).t }) + '">' + pic(id) + wordHTML(id) + (mean ? '<small>' + E.esc(mean) + '</small>' : '') + '<em>×' + n[id] + '</em></button>'
          : '<div class="fd-i no" aria-label="' + hx('fd.none') + '">' + pic(id) + '<b class="fd-w">?</b></div>'; }).join('') + '</div>' +
      '<button class="btn wide ghost" data-act="wMenu">' + hx('fd.back') + '</button>');
  }
  const actions = { fdOpen: () => sheet(), fdSay: t => speak(t.dataset.k) };
  Object.assign(API, {
    init(api, mg, hooks) { E = api; MG = mg; WH = hooks; return actions; },
    on, onMap, tick, view, sheet, kinds,
    // 冒险菜单里的入口有两处，各管一个方向（style.css 的 .fd-go 收起另一个）：横屏在按钮格子里（第二排本来就空着）；竖屏在「这座岛的单词表」旁边——放进格子会多一排，小手机上就要滚了
    menuBtn: cls => (on() ? '<button class="' + cls + ' fd-go" data-act="fdOpen">' + hx('fd.menu') + (cls === 'link' ? ' ' + kinds() + '/' + LIST.length : '') + '</button>' : ''),
    _: { take, speak, state: () => ({ cur, fly: fly.length }) },   // 测试用
  });
})(typeof window !== 'undefined' ? window : globalThis);
