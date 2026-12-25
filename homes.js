// 回声岛 · 怪兽的家（C:/Claude/handoff/openworld/homes/final.md §3、§6 第 2 步）。网页和 Node（模拟、测试）共用这一份。
// 老名单（monsters.js 的 wildTable）一个字不改：新朋友另写在这里，遇怪的时候数着来——
//   每片地方（地图 + 地形）每八次：1、3、4、5、7 老面孔；2 新朋友（都交到以后隔一轮才来）；6 第二种新朋友（没有就还是老面孔）；
//   8 正歇在这座岛上的飞行兽（EchoHomes.flyer，没有就还是老面孔）。还没交到的老面孔，机会乘 3。
//   答过一题才算一次（逃跑不算）。同一种新朋友第三次碰到：不打，说三句就跟你走。
// 遇怪的次数、地图的岛号都没动，问哪句话和碰到的是谁没有关系，所以课不受影响。
//
// 存档：E.S.world.homes = { n: { 'r0:grass': 这片地方数到第几次 }, c: { 'r0:grass': 轮到第几种新朋友 }, met: { crumbmouse: 见过几次（最多记 9）} }
//   老版本打开新存档：多出来的这一格它不认识，也不会弄丢。
// 站在地图上的（第 3–5 步，下面的 STAND）：一张图最多两家在等，照表里的先后。进地图时放上去（M.npcs 里的临时人物，role 'home'），world.js 把说话、对战交回来：
//   站着的 / 藏在树里石头里的（shake）：说三句。一到三星跟你走；四、五星说完比一场，没收下就在原地等，第三次说完就跟你走。
//   站在岛民旁边的（swap）：说一句，给他第二只，换这一只。没选的两只开局伙伴（EGGS）：第 4、第 8 枚徽章，回声博士给一个蛋，孵出来时说三句。
//   会长大的那几家：它跟你走以后再走 300 步，它的兄弟来（一家最多来「有几个样子」那么多次）。线索（CLUE）：和知道的岛民说完话，他多说一句，一人一次一条，一天一遍。
//   存档：E.S.world.homes 多三格：at { id: [说过几次, 跟来过几只, 上次跟来时一共走了多少步] }、clue { id: 哪天听过 }、egg { id: 蛋的 uid，孵出来以后是 1 }
// 台词：assets/homes/<课>.js（tools/homes/build.js 生成），走到有新朋友的地图才下载 →
//   window.ECHO_HOMES[课] = { hello: [说], backup: { 岛号: { say: 说, reply: 句 } }, homes: { id: { nm: 七种语言的名字, bk: 岛号, own: 说, call: 句 + ok 名字的几种听法, lines: { CLUE、AGAIN…: 句 } } } }
//   句 = { t 写法, s: [[写法, 读音?]…] 标读音用, r 手机念的（日语假名）, m: { 界面语言: 意思 }, n 光看画面看不出意思 }；说 = 句 + { c 概念, les 哪一节教的（0 起）, also 另外也算对的 }
// 见面三句（talk，第 3 步站着的怪兽也用它）：打招呼（哪句都算对）→ 说它自己的那一句（那一节还没上就换备用句）→ 叫它的名字（不打分，第二次还听不准就放过去）。
//   「现在不方便说」：听一遍，点出意思；这次打开游戏里记着，点「可以说了」换回来。认不出声音的机器直接走这条，没有「我说完了」。
(function (root) {
  'use strict';
  // ---------- 走着碰到、水里碰到的 21 家 ----------
  // 地图:地形 → [怪兽 id, 第几座岛（1 起）, 最低等级, 最高等级, 要几枚徽章, 它那一句在哪一节教（0 起；'' = 没有台词，照平常打）]
  // 和 tools/homes/homes-data.json 一样（tests/homes.test.js 对着查）
  const WILD = {
    'r0:grass': [['crumbmouse', 1, 2, 5, 1, '0.3']],
    'r2e:grass': [['milkcalf', 3, 6, 8, 0, '2.2']],
    'r2:grass': [['woolpuff', 3, 6, 8, 3, '2.4']],
    't3:water': [['pondlet', 4, 9, 11, 0, '3.2']],
    'r6:grass': [['sunseed', 7, 14, 17, 7, '6.1']],
    'r11:grass': [['snowbell', 12, 24, 26, 0, '11.1']],
    'r3:grass': [['jumprope', 4, 8, 10, 4, '3.2']],
    'j8:grass': [['mudcake', 9, 18, 20, 0, '8.5'], ['junglefrog', 9, 18, 20, 0, '8.2'], ['leafgecko', 9, 20, 20, 9, '']],
    'c0:cave': [['rockcandy', 1, 4, 6, 1, '0.2']],
    'd6a:cave': [['ashtoad', 7, 16, 18, 7, '6.2']],
    'r11:water': [['harppup', 12, 24, 26, 0, '11.5']],
    'u9:water': [['snorkelfish', 10, 20, 22, 0, '9.3']],
    's8:water': [['kelpdrifter', 9, 18, 20, 0, '8.2']],
    'f1:grass': [['luckleaf', 2, 5, 7, 0, '1.2'], ['paintdrop', 2, 5, 7, 0, '1.4']],
    'r5:water': [['drumfrog', 6, 13, 15, 0, '5.1']],
    'c10:cave': [['polarguard', 11, 24, 26, 11, '10.4']],
    'r5:grass': [['canyonant', 6, 12, 14, 0, '5.2']],
    'd12a:cave': [['runelet', 13, 27, 31, 0, '12.4']],
    's9:water': [['swordfin', 10, 20, 22, 0, '9.2']],
  };
  // ---------- 站在地图上的 68 家 ----------
  // 地图 → [怪兽 id, 第几座岛（1 起）, x, y, 最低等级, 最高等级, 要几枚徽章, 它那一句在哪一节教（0 起）, 谁知道它在哪（人@地图，前面有 ! 的比过以后才说）, 别的]，先后就是谁先等
  // 别的：way shake 藏着的（e 头上泡泡里画什么、knock 敲一敲、stone 那里要画一块石头）/ swap 换的（give 要哪一家的第二只）；match 说完比一场；
  //   forms 这一家有几个样子；friends 先和谁是朋友；champ 当上冠军以后；quest [委托, 或者有几枚徽章]；flag 剧情演过这一段；boat 坐在小船里
  // 和 homes-data.json 不一样的格子（总表那几格挡路、和人重了、离说话的人太远、被石头或者人挡着看不见）：ferryshell、minermole、sunlizard、moonrover、bubblegum、puddlenewt、steelhorn、jellysail、piratekit、cliffkid、autumndeer、lamppost、berrybug、sourberry、summerdeer、punchbun。
  // 「找三处」的五家（citycat、fieldmole、snowpaw、shadowpaw、piratekit）先站在第三处；小彗星 cometlet 和歇脚的飞行兽不在这里
  const STAND = {
    't0': [
      ['shyshell', 1, 8, 20, 4, 4, 0, '0.1', '7@t0'],
      ['anchorpup', 1, 20, 22, 6, 8, 2, '0.4', '7@t0', { forms: 3, boat: 1 }],
    ],
    'r0b': [
      ['cliffkid', 1, 21, 6, 3, 5, 1, '0.5', '!1@r0b', { forms: 2 }],
    ],
    'i0A': [
      ['inkpot', 1, 5, 4, 4, 4, 0, '0.1', '1@t0'],
    ],
    'r1w': [
      ['knightcrab', 2, 15, 13, 4, 6, 0, '1.3', '4@t1'],
      ['ferryshell', 2, 9, 11, 8, 10, 3, '1.2', '4@t1'],
    ],
    'r1': [
      ['maplefrog', 2, 21, 26, 4, 6, 2, '1.4', '6@t1', { way: 'shake', e: '🍁' }],
      ['bricklet', 2, 2, 25, 4, 6, 2, '1.1', '5@t1', { forms: 3 }],
    ],
    'i1A': [
      ['brushkit', 2, 9, 6, 4, 6, 0, '1.1', 'studio@i1A', { forms: 2 }],
    ],
    'r2': [
      ['strawhat', 3, 10, 45, 6, 8, 3, '2.5', 'kid@t2'],
    ],
    'r2e': [
      ['berrybug', 3, 28, 23, 6, 8, 0, '2.3', 'kid@t2', { way: 'shake', forms: 2, e: '🍓' }],
      ['teabud', 3, 3, 25, 8, 10, 3, '2.1', '!leader@i2G', { match: 1, forms: 3 }],
      ['fieldmole', 3, 27, 8, 20, 22, 9, '2.5', 'joe@t2'],
    ],
    'c3': [
      ['fossilet', 4, 19, 23, 12, 12, 0, '3.2', 'bell@t3', { way: 'shake', match: 1, forms: 2, e: '🐚', knock: 1 }],
    ],
    't3': [
      ['citycat', 4, 3, 18, 8, 10, 0, '3.5', 'st1@t3'],
      ['minermole', 4, 23, 4, 8, 10, 0, '3.5', 'miner0@t3 miner@t3', { way: 'swap', give: 'dustmole' }],
    ],
    'r3m': [
      ['rollbug', 4, 8, 20, 10, 12, 0, '3.3', 'coach@t3', { forms: 3 }],
      ['autumndeer', 4, 6, 21, 10, 12, 4, '3.3', '!leader@i3G', { match: 1 }],
    ],
    'r4': [
      ['lampshell', 5, 17, 6, 10, 12, 0, '4.2', 'sail@t4', { forms: 2 }],
      ['starstone', 5, 19, 15, 12, 12, 0, '4.2', 'sail@t4', { way: 'shake', match: 1, e: '✨', knock: 1, stone: 1 }],
    ],
    'i4A': [
      ['beakerblob', 5, 4, 6, 10, 12, 0, '4.1', 'octo@i4A labA@i4A', { forms: 2 }],
    ],
    'i4A2': [
      ['stargazer', 5, 2, 2, 12, 12, 0, '4.3', 'orion@i4A2'],
    ],
    't4': [
      ['tinbot', 5, 6, 17, 10, 12, 0, '4.4', 'kidL@t4', { forms: 2, quest: ['q4-maths', 5] }],
      ['moonrover', 5, 31, 27, 10, 12, 0, '4.4', 'sci@t4', { way: 'swap', give: 'pebblet' }],
    ],
    'r5': [
      ['cactuskid', 6, 44, 21, 12, 14, 0, '5.4', '6@r5', { forms: 2 }],
      ['sunlizard', 6, 31, 21, 12, 14, 0, '5.1', '6@r5'],
    ],
    'i5A': [
      ['twirlflame', 6, 4, 3, 12, 14, 0, '5.3', 'mc@i5A', { forms: 2 }],
      ['thunderdrum', 6, 10, 2, 12, 14, 0, '5.4', '1@t5', { match: 1 }],
    ],
    't5': [
      ['cheerpuff', 6, 7, 22, 14, 14, 0, '5.4', '6@t5'],
    ],
    'd6a': [
      ['steelhorn', 7, 25, 10, 16, 18, 7, '6.5', '4@d6a', { match: 1 }],
    ],
    'r6': [
      ['summerdeer', 7, 26, 22, 16, 18, 7, '6.4', '!1@i6G', { match: 1 }],
    ],
    't6': [
      ['cinderchick', 7, 8, 28, 14, 16, 0, '6.5', '3@t6', { match: 1, forms: 3 }],
      ['dancelion', 7, 17, 21, 16, 16, 7, '6.4', '5@t6', { match: 1 }],
    ],
    'i6A': [
      ['towerbell', 7, 5, 6, 14, 16, 0, '6.1', 'keeper@i6A', { flag: 's:c6grunt' }],   // 团员在钟楼里那场戏演完才出来，不然正好站在两个人中间
    ],
    't7': [
      ['bubblegum', 8, 16, 7, 16, 18, 0, '7.5', '4@t7', { way: 'swap', give: 'stinkbug' }],
      ['moonrabbit', 8, 1, 7, 16, 18, 0, '7.4', '1@t7', { match: 1, friends: ['mooncake'] }],
      ['lanternfox', 8, 15, 12, 16, 18, 0, '7.2', '2@t7', { match: 1, forms: 2 }],
      ['mooncake', 8, 10, 30, 18, 20, 8, '7.2', '1@t7'],
    ],
    'i7A': [
      ['cakelet', 8, 4, 2, 15, 15, 0, '7.5', 'p0@i7A', { forms: 3 }],
    ],
    's7': [
      ['jellysail', 8, 39, 17, 16, 18, 8, '7.5', '6@t7'],
      ['piratekit', 8, 34, 6, 16, 18, 8, '7.5', '6@t7', { forms: 2 }],
    ],
    'j8': [
      ['sourberry', 9, 7, 11, 18, 20, 0, '8.3', '5@t8', { way: 'shake', forms: 2, e: '🍃' }],
      ['puddlenewt', 9, 18, 20, 18, 20, 0, '8.1', '2@t8', { match: 1, forms: 2 }],
      ['judopanda', 9, 36, 42, 20, 22, 9, '8.5', '1@t8', { match: 1 }],
    ],
    'i8A': [
      ['moonhop', 9, 4, 2, 20, 20, 0, '8.4', 'ranger@i8A', { forms: 2 }],
    ],
    't9': [
      ['brickbit', 10, 4, 23, 22, 24, 0, '9.3', '4@t9', { forms: 3 }],
      ['lamppost', 10, 25, 14, 20, 22, 0, '9.4', '1@t9'],
      ['railsnake', 10, 14, 3, 20, 22, 0, '9.1', '4@t9'],
      ['shadowpaw', 10, 24, 1, 22, 24, 10, '9.4', '!1@i9G'],
    ],
    'i9A': [
      ['wirepup', 10, 4, 5, 20, 22, 0, '9.5', '2@i9A'],
    ],
    'r10': [
      ['snowball', 11, 15, 17, 24, 24, 11, '10.1', '3@t10', { forms: 2 }],
      ['snowpaw', 11, 1, 13, 22, 24, 11, '10.5', '3@t10', { forms: 2 }],
      ['winterdeer', 11, 28, 10, 24, 26, 11, '10.1', '!1@i10G', { match: 1 }],
    ],
    't10': [
      ['spoonmouse', 11, 1, 19, 21, 21, 0, '10.4', '1@t10', { forms: 2 }],
      ['pepperpop', 11, 3, 35, 22, 24, 0, '10.4', '3@t10'],
      ['medalcub', 11, 38, 10, 24, 26, 11, '10.2', '2@t10', { match: 1, forms: 2 }],
    ],
    'i10H': [
      ['punchbun', 11, 5, 1, 22, 23, 0, '10.5', '1@t10', { forms: 2, quest: ['q10-order', 11] }],
    ],
    'r11': [
      ['peakbloom', 12, 7, 48, 26, 26, 0, '11.3', 'skier11@t11'],
      ['snowseal', 12, 17, 32, 24, 26, 0, '11.2', 'man11@t11', { forms: 2 }],
      ['snowyak', 12, 25, 10, 24, 26, 12, '11.2', 'man11@t11'],
      ['springdeer', 12, 9, 38, 26, 28, 12, '11.1', 'granny11@t11', { match: 1, friends: ['autumndeer', 'summerdeer', 'winterdeer'] }],
    ],
    'i11H': [
      ['hotpot', 12, 5, 4, 26, 28, 12, '11.4', 'granny11@t11'],
    ],
    't11': [
      ['puddleling', 12, 24, 16, 17, 17, 0, '11.1', 'sci11@i11W', { match: 1, forms: 3 }],
    ],
    'vL': [
      ['gloryhorn', 13, 10, 15, 30, 32, 13, '12.4', 'fan12@vL', { match: 1, champ: 1 }],
    ],
    'v1': [
      ['hopeflame', 13, 18, 3, 30, 30, 13, '12.5', 'monk12@t12', { match: 1 }],
    ],
    't12': [
      ['bravekit', 13, 22, 14, 21, 21, 0, '12.3', 'girl12@t12', { forms: 3 }],
    ],
    'd12a': [
      ['claypup', 13, 12, 16, 25, 25, 0, '12.1', 'monk12@t12', { forms: 3 }],
      ['armorghost', 13, 5, 5, 27, 29, 0, '12.2', 'old12@t12', { match: 1 }],
    ],
  };
  // 走着碰到的那 21 家，谁知道它在哪
  const CLUE = {
    crumbmouse: 'rest@r0h', milkcalf: 'joe@t2', woolpuff: 'joe@t2', pondlet: 'bell@t3', sunseed: '4@t6', snowbell: 'granny11@t11', jumprope: 'coach@t3', mudcake: '3@t8', rockcandy: 'flashman@c0', ashtoad: '7@t6',
    harppup: 'kid11@t11', snorkelfish: '2@t9', junglefrog: '4@t8', kelpdrifter: '2@t8', luckleaf: '6@t1', drumfrog: '1@t5', polarguard: '4@t10', paintdrop: '!3@f1', canyonant: '6@r5', runelet: 'monk12@t12', swordfin: '3@t9',
  };
  // 开局三只：没选的那两只，第 4、第 8 枚徽章
  const EGGS = { ids: ['emberpup', 'bubbly', 'sprouty'], badges: [4, 8], who: '1@t0' };
  const spot = (map, r) => Object.assign({ id: r[0], isle: r[1], map, x: r[2], y: r[3], lv: [r[4], r[5]], badges: r[6], les: r[7], clue: r[8], way: 'stand' }, r[9] || {});
  const stands = map => (STAND[map] || []).map(r => spot(map, r));
  const AT_ONCE = 2, AGAIN = 300;   // 一张图最多几家在等；走多少步兄弟再来
  // 一张图上现在谁在等（纯算）：还没交到的先，再是兄弟。c = { open(家), isFriend(id), rec(id) → [说过几次, 跟来过几只, 那时候走了多少步], walk 一共走了多少步 }
  function waiting(map, c) {
    const on = stands(map).filter(c.open), brother = f => { const r = c.rec(f.id) || []; return !!f.forms && (r[1] || 0) < f.forms && c.walk - (r[2] || 0) >= AGAIN; };
    return on.filter(f => !c.isFriend(f.id)).concat(on.filter(f => c.isFriend(f.id) && brother(f))).slice(0, AT_ONCE);
  }
  // 换：手里这一家的每一只能不能去。list = [{ uid, sp, nick, shiny, egg }]（箱子和幼儿园的都算）→ { n 一共几只, rows: [{ m, why '' 能去 / team / day / name / stay }] }
  function swapRows(list, fam, team, day) {
    const own = list.filter(m => m && !m.egg && fam.has(m.sp));
    return { n: own.length, rows: own.map(m => ({ m, why: team.includes(m.uid) ? 'team' : day.includes(m.uid) ? 'day' : m.nick ? 'name' : m.shiny || m.skin ? 'stay' : '' })) };
  }
  const row = r => ({ id: r[0], isle: r[1], lv: [r[2], r[3]], badges: r[4], les: r[5] });
  const TURN = 8, NEW = [2, 6], FLYER = 8, OLD_X = 3, THIRD = 2;   // THIRD：见过两次以后，下一次（第三次）说完就跟你走

  // ---------- 这一次是谁（纯算，不碰存档以外的东西）----------
  // st 上面那一格；key 哪片地方；c = { old: [{ id, w }] 老名单和各自的机会, isFriend(id), fresh: [row] 这里能来的新朋友（开了的、不管交没交到）, flyer }
  // → { pos 第几次, kind: 'old' | 'new' | 'known' | 'fly', id, row }
  function choose(st, key, c, rng) {
    rng = rng || Math.random;
    const n = (st.n && st.n[key]) || 0, k = (st.c && st.c[key]) || 0, pos = n % TURN + 1, round = Math.floor(n / TURN);
    const left = c.fresh.filter(f => !c.isFriend(f.id)), one = (kind, f) => ({ pos, kind, id: f.id, row: f });
    if (pos === NEW[0] && left.length) return one('new', left[k % left.length]);
    if (pos === NEW[1] && left.length > 1) return one('new', left[k % left.length]);
    if (pos === NEW[0] && !left.length && c.fresh.length && round % 2) return one('known', c.fresh[k % c.fresh.length]);
    if (pos === FLYER && c.flyer) return { pos, kind: 'fly', id: c.flyer };
    const w = c.old.map(s => s.w * (c.isFriend(s.id) ? 1 : OLD_X));
    let r = rng() * w.reduce((a, b) => a + b, 0), i = 0;
    for (; i < w.length - 1; i++) { r -= w[i]; if (r <= 0) break; }
    return { pos, kind: 'old', id: c.old[i].id };
  }
  // 答过一题（或者说完了三句）：这一次算数，轮到下一次
  function count(st, key, p) {
    (st.n = st.n || {})[key] = ((st.n[key] || 0) + 1);
    if (p.kind === 'new' || p.kind === 'known') {
      (st.c = st.c || {})[key] = ((st.c[key] || 0) + 1);
      (st.met = st.met || {})[p.id] = Math.min(9, (st.met[p.id] || 0) + 1);
    }
  }
  const api = { WILD, STAND, CLUE, EGGS, AT_ONCE, AGAIN, stands, waiting, swapRows, cells: map => (STAND[map] || []).map(r => ({ x: r[2], y: r[3] })), TURN, choose, count, rows: key => (WILD[key] || []).map(row), all: () => Object.keys(WILD).flatMap(k => WILD[k].map(r => Object.assign({ key: k }, row(r)))) };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.EchoHomes = api;

  // ================= 网页 =================
  const I18N = root.EchoI18n, tx = (k, p) => (I18N ? I18N.t(k, p) : k), hx = (k, p) => (I18N ? I18N.h(k, p) : k);
  if (I18N) I18N.add({
    zh: {
      'w.mt.s1': '打个招呼', 'w.mt.s2': '对它说这一句', 'w.mt.s3': '叫它的名字', 'w.mt.hear': '听一听',
      'w.mt.heard': '它听见了！', 'w.mt.again': '再说一次，它在听。', 'w.mt.right': '说对了！',
      'w.mt.third': '{mon}认识你了，打个招呼吧！', 'w.mt.come': '{mon}跟你走啦！', 'w.mt.team': '它在你的队伍里。', 'w.mt.box': '它在休息站的箱子里。',
      'w.mt.q.on': '现在不方便说', 'w.mt.q.p': '听一听，是什么意思？', 'w.mt.q.more': '再听一次', 'w.mt.q.ok': '对！它明白了。', 'w.mt.q.no': '再听一遍吧。',
      'w.mt.q.off': '可以说了', 'w.mt.city': '悉尼', 'w.mt.q.who': '叫的是谁？点一点它的样子。', 'w.mt.q.mic': '现在听不到你的声音，点一点也行。',
      'w.mt.talk': '说说话', 'w.mt.knock': '敲一敲', 'w.mt.shake': '摇一摇', 'w.mt.later': '等一下再来', 'w.mt.old': '这句你已经会了',
      'w.mt.match': '{mon}想和你比一场。', 'w.mt.matchgo': '来吧！', 'w.mt.wait': '{mon}在这里等你，再来说说话吧！',
      'w.mt.sw.t': '换一换？', 'w.mt.sw.p': '你给{a}，换来{b}。', 'w.mt.sw.pick': '哪一只{a}想去？', 'w.mt.sw.yes': '换', 'w.mt.sw.no': '先不换', 'w.mt.sw.none': '要有两只{a}，一只留在你身边。', 'w.mt.sw.stay': '这一只要留在你身边。',
      'w.mt.sw.why.team': '它在队伍里。', 'w.mt.sw.why.day': '它在幼儿园。', 'w.mt.sw.why.name': '你给它起过名字。', 'w.mt.sw.done': '{b}来啦！{a}有了新家。',
      'w.mt.egg.has': '回声博士有东西要给你。', 'w.mt.egg.got': '一个蛋！带上它一起走吧。',
    },
    en: {
      'w.mt.s1': 'Say hello', 'w.mt.s2': 'Say this to it', 'w.mt.s3': 'Call it by its name', 'w.mt.hear': 'Listen',
      'w.mt.heard': 'It heard you!', 'w.mt.again': 'Try once more. It is listening.', 'w.mt.right': "That's right!",
      'w.mt.third': '{mon} knows you now. Say hello!', 'w.mt.come': '{mon} is coming with you!', 'w.mt.team': 'It is in your team.', 'w.mt.box': 'It is in your box at the rest stop.',
      'w.mt.q.on': "I can't talk right now", 'w.mt.q.p': 'Listen. What does it mean?', 'w.mt.q.more': 'Listen again', 'w.mt.q.ok': 'Yes! It understood you.', 'w.mt.q.no': 'Listen once more.',
      'w.mt.q.off': 'I can talk now', 'w.mt.city': 'Sydney', 'w.mt.q.who': 'Who is it? Tap the picture.', 'w.mt.q.mic': "I can't hear you. You can tap instead.",
      'w.mt.talk': 'Talk', 'w.mt.knock': 'Knock', 'w.mt.shake': 'Shake', 'w.mt.later': 'Later', 'w.mt.old': 'This one you know already',
      'w.mt.match': '{mon} would like a friendly match.', 'w.mt.matchgo': "Let's play!", 'w.mt.wait': '{mon} will wait here. Come and talk again!',
      'w.mt.sw.t': 'Swap?', 'w.mt.sw.p': 'You give {a}. You get {b}.', 'w.mt.sw.pick': 'Which {a} would like to go?', 'w.mt.sw.yes': 'Swap', 'w.mt.sw.no': 'Not now', 'w.mt.sw.none': 'You need two {a}. One stays with you.', 'w.mt.sw.stay': 'This one stays with you.',
      'w.mt.sw.why.team': 'It is in your team.', 'w.mt.sw.why.day': 'It is at the daycare.', 'w.mt.sw.why.name': 'You gave it a name.', 'w.mt.sw.done': '{b} is with you now. {a} has a new home.',
      'w.mt.egg.has': 'Professor Echo has something for you.', 'w.mt.egg.got': 'An egg! Carry it with your team.',
    },
  });
  let E = null, MG = null, WH = null;
  let quiet = false;   // 「现在不方便说」：这次打开游戏里记着
  const course = () => (E && E.course) || 'en', ui = () => (I18N ? I18N.lang() : 'zh');
  const store = () => { const w = E.S.world; return (w.homes = w.homes || {}); };
  const friend = id => MG.areaState(id) === 'caught';

  // ---------- 台词 ----------
  const text = () => (root.ECHO_HOMES || {})[course()] || null;
  const loading = {};
  function load() {
    const c = course();
    if (text()) return Promise.resolve(true);
    return loading[c] || (loading[c] = new Promise(res => {
      const s = document.createElement('script'); s.src = 'assets/homes/' + c + '.js';
      s.onload = () => res(!!(root.ECHO_HOMES || {})[c]); s.onerror = () => { delete loading[c]; s.remove(); res(false); };
      document.head.appendChild(s);
    }));
  }

  // ---------- 谁能来 ----------
  // 那一节上完了没有（公开版的新教学；家庭版没有这张表，都算上过）
  function lessonDone(les) {
    if (!E.teach || !les) return true;
    const e = ((E.S.teach && E.S.teach.done) || {})[les];
    return !!e && (e.b != null || !!e.s);
  }
  // 徽章够了；第 1 座岛的那几家没有备用句，它那一节上完了才出来
  // 站着的另外有几家还要：先和谁是朋友、当上冠军、帮过谁（或者徽章够了）
  const flagOn = k => !!(E.S.world.flags || {})[k];
  const open = f => !!MG.species(f.id) && WH.badges() >= f.badges && (f.isle > 1 || lessonDone(f.les)) &&
    (!f.friends || f.friends.every(friend)) && (!f.champ || flagOn('s:champion')) && (!f.flag || flagOn(f.flag)) && (!f.quest || flagOn('q:' + f.quest[0]) || WH.badges() >= f.quest[1]);
  const freshAt = key => api.rows(key).filter(open);

  // 走到一张地图：有还没交到的新朋友，先把台词下载好
  function onMap(m) { if (m && (['grass', 'cave', 'water'].some(h => freshAt(m.id + ':' + h).some(f => f.les && !friend(f.id))) || (m.npcs || []).some(n => n.hm || tipOf(n, m)) || Object.values(store().egg || {}).some(v => v !== 1 && E.S.mon.box.some(x => x.uid === v && x.egg)))) load(); }

  // ---------- 遇怪：world.js 的 encounter()、fish() 问这一句 ----------
  // o = { map, hab, lvBonus } → { pages, done } 说三句的（交给对话框）；{ foes, rand, onAsk } 对战的
  // ran：刚才在这片地方从新朋友（交到过的、歇脚的）那儿逃走了（一题没答，次数没动）→ 下一次先来一个老面孔，不然走一步碰一次都是它。只记在内存里
  const ran = {};
  function next(o) {
    const z = o.map.z, key = o.map.id + ':' + o.hab, st = store(), fresh = freshAt(key), old = MG.wildTable(z, o.hab || 'grass');
    const p = choose(st, key, { old: old.map(s => ({ id: s.id, w: MG.RW[s.rarity || 1] })), isFriend: friend, fresh: ran[key] ? [] : fresh, flyer: api.flyer && !ran[key] ? api.flyer(o) : null });
    ran[key] = p.kind !== 'old';
    const lv = p.row ? p.row.lv[0] + Math.floor(Math.random() * (p.row.lv[1] - p.row.lv[0] + 1)) : MG.zoneLv(z) + (o.lvBonus || 0) + Math.floor(Math.random() * 3);
    const shiny = Math.random() < MG.SHINY_RATE || !!root.__forceShiny;
    if (p.kind === 'new' && p.row.les && ((st.met || {})[p.id] || 0) >= THIRD) {
      if (text() && text().homes[p.id]) return meet(p.id, { lv, shiny, third: true, came: () => { ran[key] = false; count(st, key, p); } });
      load();   // 台词还没下载好：这一次照平常打，下次再说
    }
    // 新朋友是小时候的样子；老面孔、交到过的，和以前一样：等级够了有六成是长大的样子
    const mon = MG.newMon(p.kind !== 'new' && Math.random() < .6 ? MG.grown(p.id, lv) : p.id, lv);
    if (shiny) mon.shiny = true;
    let done = false;
    return { foes: [mon], rand: p.kind === 'old', kind: p.kind, onAsk: () => { if (done) return; done = true; ran[key] = false; count(st, key, p); } };
  }

  // ---------- 见面三句 ----------
  // {CITY} 住在哪：公开版用他选过的国家（课里「I live in ___」本来就收国家）；没选过、家庭版、葡语界面（国家前面要配 no / na）用悉尼。l 要哪种话：不给 = 在学的那门
  const CITY = { en: 'Sydney', es: 'Sídney', ja: 'シドニー', zh: '悉尼' };
  function town(l) {
    const T = root.EchoTeach, k = E.teach && T && T.course && T.own && T.own.COUNTRY, c = k && ui() !== 'pt' ? (((T.course.data || {}).own || {}).country || {})[k] : null, m = c && T.mean ? T.mean.of(k) : '';
    return c && c.t && m ? (l && l !== course() ? m : c.t) : l ? tx('w.mt.city') : CITY[course()] || CITY.en;
  }
  const put = (s, l) => String(s == null ? '' : s).split('{ME}').join(WH.name()).split('{LEAD}').join(MG.lead && MG.lead() ? MG.nm(MG.lead()) : '').replace(/\{CITY\}/g, () => town(l));
  const segHTML = s => s.map(([t, r]) => (r ? '<ruby>' + E.esc(put(t)) + '<rt>' + E.esc(r) + '</rt></ruby>' : E.esc(put(t)))).join('');
  const rubyOn = () => !!E.lang && E.lang.script !== 'latin' && E.S.settings.ruby !== false;
  const html = x => (rubyOn() && x.s ? segHTML(x.s) : null);
  const mean = x => (x.m && ui() !== course() && x.m[ui()] ? put(x.m[ui()], ui()) : null);
  // 念：要他说的那句（x.c）公开版先找课里的配音；没有录音的用手机自己的声音（怪兽的配音以后按 record.json 接在这里）
  function voice(x, g) {
    return rate => {
      const T = root.EchoTeach;
      return x.c && E.teach && T && T.course && T.say ? T.say({ t: put(x.t) }, { rate }).then(() => undefined) : E.say(put(x.r || x.t), rate, g, true);
    };
  }
  // 一页台词（world.js 的对话框）。who = { name, emo?, look?, g? }
  const line = (x, who, extra) => Object.assign({ who: who.name, emo: who.emo, look: who.look, g: who.g, en: put(x.t), sayT: put(x.r || x.t), enHTML: html(x), gl: mean(x), voice: voice(x, who.g), own: true, lang: true }, extra || {});

  // 听到的对不对。list：概念 [c]、另外也算对的写法 also、哪一节以前的都算教过；名字只给几种写法（ok）。→ { ok, near, heard }
  function ear(x, near) {
    const TM = root.TeachMatch, T = root.EchoTeach, C = E.teach && TM && T ? T.course : null, cs = x.cs || (x.c ? [x.c] : []);
    if (C) {
      const at = x.les ? C.lessons.findIndex(l => l.id === x.les) : -1, up = C.lessons.slice(0, at + 1).flatMap(l => l.items);
      const acc = (cs.length ? TM.accepts({ take: cs }, { course: C, upTo: up }) : []).concat([].concat(x.ok || [], x.also || [], x.ok ? [] : [x.t]).map(t => ({ t })));
      const op = TM.options(C, Object.assign({ me: { name: WH.name() } }, x.les ? { unit: +x.les.split('.')[0], upTo: up } : { unit: x.unit || 0 }));
      return {
        judge(alts) { const r = TM.judge(alts, acc, op); return { ok: r.band === 'clear' || (!!near && r.band === 'near'), near: r.band === 'near', heard: r.heard || '' }; },
        live: TM.live ? TM.live(acc, op) : null,
      };
    }
    // 家庭版：照游戏原来的打分，哪种写法分高算哪种
    const ways = [].concat(x.ok || [], x.t, x.r || [], x.also || [], x.more || []).map(q => put(q));
    // 日语、中文的句子里夹着字母写的名字（「我叫 Coco。」）：那两门的打分不认字母，手机多半也写成汉字、假名 → 空格外面的话说到了就算
    const plain = t => t.replace(/[\s、。，．！？!?,.]/g, ''), open = /[\u3040-\u30ff\u4e00-\u9fff]/.test(x.t) && /\{[A-Z]+\}/.test(x.t) && /[A-Za-z]/.test(put(x.t)) ? new RegExp(plain(x.t).split(/\{[A-Z]+\}/).join('.+')) : null;
    return { judge(alts) { const h = open && alts.find(a => open.test(plain(a))); if (h) return { ok: true, near: true, heard: h }; let b = { score: -1, heard: '' }; ways.forEach(t => { const r = E.bestScore(t, alts); if (r.score > b.score) b = r; }); return { ok: b.score >= 55, near: b.score >= 40, heard: b.heard }; }, live: null };
  }

  // 要说的一页。几次没过：第二次起慢慢再念一遍，第三次「现在不方便说」变成带图的大按钮——还不认识字的孩子也看得见路；说错的不放过去。
  // x 要说的句子；o = { ui 上面那行, free 不打分（叫名字：第二次就放过去）, picks 不方便说的时候点的三个 }
  function sayPage(x, who, o) {
    let tries = 0, tm = 0;
    const strict = ear(x), soft = ear(x, true), L = strict.live;
    const pg = {
      who: who.name, emo: who.emo, look: who.look, g: who.g, en: '', ui: o.ui, kind: 'speak', target: put(x.t), sayHTML: html(x), mean: mean(x), voice: voice(x), own: true, lang: true,
      skipOk: true, skipLbl: tx('w.mt.q.on'),
      // 说话当中：句型齐了、字停住 0.6 秒就不用再等（和上课那边一样；识别不知道答案）
      live(t) { if (!L) return; L.hear(t, Date.now()); clearTimeout(tm); tm = setTimeout(() => { if (E.RT.listening && L.done(Date.now())) E.stopListening(); }, 640); },
      // 话筒听完：→ { ok, heard, hint }。第一次要听清，第二次差一点也算；名字第二次听到什么都算
      judge(alts) {
        clearTimeout(tm); tries++;
        const r = (tries > 1 ? soft : strict).judge(alts), ok = r.ok || (!!o.free && (tries > 1 || r.near));
        return { ok, heard: r.heard || (alts && alts[0]) || '', hint: tx(!ok ? 'w.mt.again' : o.free ? 'w.mt.heard' : 'w.mt.right') };
      },
      // 没过（没听见、没听清）的第 n 次；heard 听到声音了没有，msg 没听见时 game.js 说的原因。→ 话筒下面那行字
      miss(n, heard, msg) {
        if (n >= 2) setTimeout(() => { if (WH.on(pg) && !E.RT.listening) pg.voice(0.8); }, 700);
        const b = n >= 3 && document.getElementById('w-skip'); if (b && !b.classList.contains('hm-tap')) { b.className = 'btn sun hm-tap'; b.innerHTML = hx('w.mt.q.on'); }
        return heard ? tx('w.mt.again') : n >= 3 ? tx('w.mt.q.mic') : msg;
      },
      quiet: () => quiet || !canSpeak(),
      hush: () => tapPage(x, who, o, pg),
      // 点了「现在不方便说」：这次打开游戏里记着。说了三次都不像才点的（这一句太难）只换这一句，下一句照样听他说
      fail: () => { if (tries < 3) quiet = true; return [tapPage(x, who, o, pg)]; },
    };
    return pg;
  }
  const canSpeak = () => E.speakMode() === 'sr' && !(E.aiDown && E.aiDown());
  // 不方便说：听一遍，从三个里点出意思（叫名字：点出它的样子）。点错了再听一遍，没有错几次就不行的规矩
  function tapPage(x, who, o, back) {
    const opts = o.picks(), can = canSpeak();
    return {
      who: who.name, emo: who.emo, look: who.look, g: who.g, en: put(x.t), sayT: put(x.r || x.t), enHTML: html(x), hideEn: !!o.free, voice: voice(x), own: true, lang: true,
      ui: !can ? tx('w.mt.q.mic') : o.free ? tx('w.mt.q.who') : tx(mean(x) ? 'w.mt.q.p' : 'w.mt.hear'), kind: 'custom',
      html: '<div class="opts list hm-opts' + (o.free ? ' pics' : '') + '" data-n="' + opts.length + '">' + opts.map((q, i) => '<button class="opt" type="button" data-hm="' + i + '"' + (q.a ? ' aria-label="' + E.esc(q.a) + '"' : '') + '><span class="o-t">' + (q.h || E.esc(q.t)) + '</span></button>').join('') + '</div>' +
        '<div class="d-act"><small class="tip" id="hm-tip" aria-live="polite"></small><button class="link" type="button" data-hm="more">' + hx('w.mt.q.more') + '</button>' + (can ? '<button class="link" type="button" data-hm="off">' + hx('w.mt.q.off') + '</button>' : '') + '</div>',
      mount(el, done) {
        let over = false; const tip = el.querySelector('#hm-tip');
        el.addEventListener('click', ev => {
          const b = ev.target.closest('[data-hm]'), k = b && b.dataset.hm; if (!b || over) return;
          ev.stopPropagation();
          if (k === 'more') { voice(x)(0.8); return; }
          if (k === 'off') { over = true; quiet = false; done([sayPage(x, who, o)]); return; }
          if (opts[+k].c) {
            over = true; b.classList.add('right'); tip.textContent = tx('w.mt.q.ok'); E.SFX.ok(2);
            setTimeout(() => done(null), WH.beat);
          } else { b.classList.add('wrong'); b.disabled = true; tip.textContent = tx('w.mt.q.no'); E.SFX.bad(); setTimeout(() => { if (!over && el.isConnected) voice(x)(0.8); }, 500); }
        });
      },
    };
  }
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 三个意思：对的 + 别家的两句（意思不能一样）
  function meanings(x) {
    const t = q => mean(q) || put(q.t), D = text(), seen = new Set([t(x)]), out = [{ c: true, t: t(x) }];
    mix(Object.values(D.homes).map(h => h.own).filter(q => q && q.c !== x.c && !(x.cs || []).includes(q.c))).some(q => { const s = t(q); if (!seen.has(s)) { seen.add(s); out.push({ t: s }); } return out.length > 2; });
    return mix(out);
  }
  // 三只怪兽：它 + 别的两只
  function faces(id) {
    const cell = k => ({ c: k === id, h: '<span class="hm-pic">' + MG.svg(k) + '</span>', a: '' });
    return mix([cell(id)].concat(mix(api.all().map(f => f.id).filter(k => k !== id && MG.species(k))).slice(0, 2).map(cell)));
  }
  // 打招呼的示范：学过「早上好 / 晚上好」以后，早上、晚上先教那一句（说哪句都算对）
  function greeting(D, hour) {
    // 西语那一句是「Buenas tardes.」：下午到天黑前说的，夜里不教它
    const h = hour != null ? hour : new Date().getHours(), eve = course() === 'es' ? h >= 13 && h < 19 : h >= 18 || h < 5, by = c => D.hello.find(q => q.c === c), t = by(h >= 5 && h < 11 ? 'greet.morning' : eve ? 'greet.evening' : '');
    const x = t && E.teach && lessonDone(t.les) ? t : by('greet.hello');
    const last = D.hello.reduce((a, q) => (q.les > a ? q.les : a), '');
    return Object.assign({}, x, { cs: D.hello.map(q => q.c), les: last, more: D.hello.map(q => q.t) });
  }

  // 和一只怪兽说三句。o = { lv, shiny, third 第三次碰到, first 头一句（没给就是 AGAIN）, came() 跟来了、算数的时候叫一下, n 地图上站着的那一只（高兴了会跳）,
  //   more 说完三句以后接的页（要比一场的）；没给就是它跟你走, has 已经是你的了（蛋里孵出来的）}
  // → { pages, done } 交给 talk
  const who3 = id => { const D = text(), H = D && D.homes[id], mon = MG.spN(MG.species(id)); return { name: (H && H.nm && H.nm[course()]) || mon, emo: '<span class="hm-face">' + MG.svg(id) + '</span>' }; };
  const page = (who, ui, x) => Object.assign({ who: who.name, emo: who.emo, look: who.look, g: who.g, en: '', ui: ui || '', plain: true, own: true, lang: true }, x);   // 只有界面文字的一页
  function meet(id, o) {
    const D = text(), H = D && D.homes[id]; if (!H || !H.own) return null;
    const mon = MG.spN(MG.species(id)), who = who3(id), hop = () => joy(o.n);
    // 那一节还没上：换备用句。没有备用句的（蛋里的那三只）就少说一句
    const taught = lessonDone(H.own.les), bk = H.bk && !taught ? D.backup[H.bk] : null, own = bk ? bk.say : H.own, hi = greeting(D);
    const isle = H.own.les ? +H.own.les.split('.')[0] : 0, call = Object.assign({ unit: isle }, H.call);
    const L = k => (H.lines[k] ? [line(H.lines[k], who, { onShow: hop })] : []);
    const pages = [].concat(o.first ? [line(H.lines[o.first] || H.lines.AGAIN, who)] : L('AGAIN'),
      sayPage(hi, who, { ui: o.third ? tx('w.mt.third', { mon }) : tx('w.mt.s1'), picks: () => meanings(hi) }), L('REPLY1'),
      !bk && !taught && o.has ? [] : [sayPage(own, who, { ui: tx(bk ? 'w.mt.old' : 'w.mt.s2'), picks: () => meanings(own) })].concat(bk ? [line(bk.reply, who, { onShow: hop })] : L('REPLY2')),
      sayPage(call, who, { ui: tx('w.mt.s3'), free: true, picks: () => faces(id) }), L('REPLY3'), o.more ? o.more(who, mon) : o.has ? L('YES') : yesPages(id, who, mon, o));
    if (root.MonCry) root.MonCry.play(id, 'happy');
    return { pages, id, done: () => { WH.hud(); if (!o.more) MG.afterHome(); } };
  }
  const gap = s => (/[！。]$/.test(s) ? '' : ' ');   // 两句界面文字接在一起：中文、日文的标点后面不空格
  // 「跟你走啦」两页。先进队伍 / 箱子、存好档，再说：这时候关掉游戏也不会丢。o.got：对战里已经收下的那一只
  // 它自己开口（mon-talk.js）：气泡挂在站着的那只头上。没有录音、地图上没有它站着的（蛋里孵出来的）就叫一声 kind
  function mouth(id, n, mood, kind, o) {
    if (root.MonTalk) root.MonTalk.say(id, mood, Object.assign({ where: 'world', at: n && WH.head ? WH.head(n) : null, fallback: kind }, o));
    else if (root.MonCry) root.MonCry.play(id, kind, { wait: !!(o && o.wait) });
  }
  function yesPages(id, who, mon, o) {
    const H = text().homes[id], end = page(who, '');
    let joined = null;
    const yes = H.lines.YES ? line(H.lines.YES, who) : page(who, tx('w.mt.come', { mon }));
    yes.onShow = () => {
      joy(o.n); if (joined) return;
      joined = o.got || MG.join(id, o.lv, o.shiny); if (o.came) o.came(); WH.save();
      const c = o.said || tx('w.mt.come', { mon });
      end.ui = c + gap(c) + tx(E.S.mon.team.includes(joined.uid) ? 'w.mt.team' : 'w.mt.box');
      mouth(id, o.n, 'happy', 'happy', { wait: 6000, after: 400 });   // 先让这一页念出来，念完它再说
    };
    end.onShow = () => { joy(o.n); E.jingle('catch', E.SFX.win); E.confetti(120); };
    return [yes, end];
  }

  // ---------- 站在地图上的 ----------
  const rec = id => { const st = store(), a = st.at = st.at || {}; return a[id] || (a[id] = [0, 0, 0]); };
  const env = () => ({ open, isFriend: friend, rec: id => (store().at || {})[id], walk: E.S.mon.walk || 0 });
  let left = '';   // 这一趟里有谁刚从这张图跟你走了：下一家等你下次来再出现
  let tip = null, syncT = 0;   // 岛民还没说的那句线索；下次什么时候看看该不该有人来
  const joy = n => { if (n) n.joyT = performance.now(); };
  // 一家变成地图上的一个临时人物。藏着的（shake）先没有身子，头上一个泡泡；石头、小船跟着画
  function body(f) {
    return { id: 'hm-' + f.id, temp: true, role: 'home', hm: f, mon: f.way === 'shake' ? null : f.id, bare: f.way === 'shake', e: f.e, prop: f.stone ? 'rocks' : f.boat ? 'boat' : null, x: f.x, y: f.y, face: 'down', home: 'down', seed: 0, sight: 0 };
  }
  const hasMate = () => (E.S.mon.box || []).some(x => !x.egg);   // 还没有自己的伙伴（开场）：谁都不出来
  // 进地图（world.js 的 loadMap 一开始）：把在等的放上去
  function place(m) { left = ''; tip = null; if (E && m && hasMate()) waiting(m.id, env()).forEach(f => { if (!m.npcs.some(n => n.x === f.x && n.y === f.y && !n.showIf && !n.hideIf)) m.npcs.push(body(f)); }); }
  // 人还在这张图上，课上完了、徽章拿到了、走够了步数：它就来（离主角两格以内不放，免得贴着脸冒出来）
  function sync(m, at) {
    if (left === m.id || !hasMate()) return;
    const on = m.npcs.filter(n => n.hm); if (on.length >= AT_ONCE) return;
    waiting(m.id, env()).forEach(f => {
      if (m.npcs.filter(n => n.hm).length >= AT_ONCE || m.npcs.some(n => (n.hm && n.hm.id === f.id) || (n.x === f.x && n.y === f.y)) || Math.hypot(f.x - at[0], f.y - at[1]) < 2.2) return;
      m.npcs.push(body(f)); load();
    });
  }
  function gone(n) { const m = WH.map(); left = m.id; m.npcs = m.npcs.filter(q => q !== n); }
  // 每帧（world.js 的 tick）：说完话多说一句线索；看看有没有新来的
  function tick(now, m, at, idle) {
    if (!E || !m) return;
    if (tip && (tip.map !== m.id || now > tip.till || Math.hypot(tip.n.x - at[0], tip.n.y - at[1]) > 2.6)) tip = null;
    // 对话框开着、正在和岛民用英语聊（EchoTalk 盖在上面）、公开版「去用一下」正在演（TeachErrand，刚按下去那一下还在准备）——后两样 world.js 的 freeze 不知道：
    // 线索等都收了、再安静一小会儿才说
    if (!idle || (root.EchoTalk && root.EchoTalk.isOpen && root.EchoTalk.isOpen()) || (root.TeachErrand && root.TeachErrand.busy && root.TeachErrand.busy())) { if (tip) tip.from = now + 350; return; }
    if (tip && now > tip.from) { const t = tip; tip = null; tell(t.n, t.f, m); return; }
    if (now > syncT) { syncT = now + 2000; sync(m, at); }
  }
  // 和站着的说话。返回 true：这里接了
  function talkTo(n, m) {
    if (!E || !n) return false;
    if (n.hm) {
      document.querySelectorAll('#toasts .toast').forEach(t => t.remove());   // 进地图弹的「现在要做」在矮屏上盖住话筒（对战开始时也这样收）
      if (!text() || !text().homes[n.hm.id]) { if (root.MonCry && n.mon) root.MonCry.play(n.mon, 'cry'); joy(n); load().then(ok => { if (ok && WH.idle() && WH.map() === m && m.npcs.includes(n)) talkTo(n, m); }); return true; }
      if (n.hm.way === 'swap') swapTalk(n, m); else standTalk(n);
      return true;
    }
    const egg = eggFor(n, m); if (egg) { if (text()) eggTalk(n, egg); else load().then(ok => { if (ok && WH.idle()) eggTalk(n, egg); }); return true; }
    const f = tipOf(n, m); if (!f) return false;
    // 岛主比过以后，一说话就是再比一场：线索先说，再按一次才是那一场
    if (n.role === 'leader') { if (!text()) { load(); return false; } tell(n, f, m); return true; }
    load(); const now = performance.now(); tip = { n, f, map: m.id, from: now + 350, till: now + 120000 };
    return false;   // 先说他自己的话
  }
  const later = who => ({ html: hx('w.mt.later') });
  const roll = f => ({ lv: f.lv[0] + Math.floor(Math.random() * (f.lv[1] - f.lv[0] + 1)), shiny: Math.random() < MG.SHINY_RATE || !!root.__forceShiny });
  function standTalk(n) {
    const f = n.hm, who = who3(f.id), hid = n.bare, H = text().homes[f.id], anon = { name: '?', emo: '<span class="hm-face hm-e">' + (f.e || '?') + '</span>' };
    const three = () => threePages(n, f); let moved = false;   // moved：已经点了，它就不再打招呼
    WH.talk([Object.assign(page(hid ? anon : who, ''), { kind: 'choice', opts: [{ html: hx(!hid ? 'w.mt.talk' : f.knock ? 'w.mt.knock' : 'w.mt.shake'), cls: 'sun' }, later()], pick: i => {
      moved = true; if (i) return [];
      if (!hid) return three();
      E.SFX.hit();
      return [].concat(H.lines.INSIDE ? line(H.lines.INSIDE, anon) : [], H.lines.OUT ? line(H.lines.OUT, who, { onShow: () => pop(n) }) : [], three());
    } })], () => { const go = n.after; n.after = null; if (go) go(); });
    if (n.mon) mouth(n.mon, n, 'greet', 'cry', { wait: 2500, ok: () => !moved });   // 走到它跟前：打个招呼。前面有声音在念就等它念完
  }
  // 说三句，再看它几颗星：跟你走，或者比一场（第三次不比）
  function threePages(n, f) {
    const r = rec(f.id), third = r[0] >= THIRD, o = Object.assign(roll(f), { n, third: third && !!f.match, came: () => { r[0] = 0; r[1]++; r[2] = E.S.mon.walk || 0; } });
    if (f.match && !third) o.more = (who, mon) => {
      const D = text().homes[f.id], wait = () => [].concat(D.lines.WAIT ? line(D.lines.WAIT, who) : [], page(who, tx('w.mt.wait', { mon })));
      return [].concat(D.lines.MATCH ? line(D.lines.MATCH, who, { onShow: () => joy(n) }) : [], Object.assign(page(who, tx('w.mt.match', { mon })), { kind: 'choice', opts: [{ html: hx('w.mt.matchgo'), cls: 'sun' }, later()], pick: i => {
        if (i) return wait();
        if (E.teach && E.teach.canFight && !E.teach.canFight()) { r[0]++; WH.save(); return wait(); }   // 还不会对战（没学够）：说过的这三句也算一次，第三次照样跟来
        if (!MG.anyAlive()) { E.toast(tx('b.need.rest')); return wait(); }
        n.after = () => fight(n, f, who, mon, o, wait); return [];
      } }));
    };
    const M = meet(f.id, o), end = M.done;
    n.after = () => { end(); if (!o.more) gone(n); };   // 要比一场的，上面那个 pick 会换掉它
    if (o.more) n.after = end;
    return M.pages;
  }
  // 比一场：收下了就是跟你走；没收下它在原地等。输了不送回休息站（是朋友之间比着玩），伙伴们歇一歇。答过一题才算说过一次
  function fight(n, f, who, mon, o, wait) {
    const m = { sp: f.id, lv: o.lv }, r = rec(f.id); let asked = false; if (o.shiny) m.shiny = true;
    WH.battle('wild', { foes: [m], foe: n, noWhiteout: true, tag: { title: E.esc(mon), open: E.esc(tx('w.mt.match', { mon })) }, onAsk: () => { if (!asked) { asked = true; r[0]++; } }, after: res => {
      if (res === 'lose') MG.healAll();
      const got = res === 'caught' ? E.S.mon.box.filter(x => x.sp === f.id).pop() : null;
      WH.save();
      if (got) WH.talk(yesPages(f.id, who, mon, Object.assign({}, o, { got })), () => { WH.hud(); gone(n); }); else WH.talk(wait());
    } });
  }
  // 藏着的跳出来：站到主角旁边、走得到的一格（它自己那格是石头就在原地）；主角转过去看它
  function pop(n) {
    if (!n.bare) return;
    const c = n.prop ? null : WH.beside(n); if (c) { n.x = c.x; n.y = c.y; }
    n.bare = false; n.prop = null; n.mon = n.hm.id; joy(n); WH.look(n); E.SFX.ok(2);
    if (root.MonCry) root.MonCry.play(n.mon, 'happy');
  }
  const person = (key, m) => { const [id, map] = key.replace(/^!/, '').split('@'); return m.id === map ? m.npcs.find(q => String(q.id) === id && WH.shown(q)) : null; };
  const man = q => { const i = WH.who(q); return { name: i.name, look: i.look, g: i.g }; };

  // ---------- 换一换 ----------
  const family = id => { const out = new Set([id]); let grew = true; while (grew) { grew = false; out.forEach(k => (((MG.species(k) || {}).evo) || []).forEach(e => { if (e.to && !out.has(e.to)) { out.add(e.to); grew = true; } })); } return out; };
  function swapTalk(n, m) {
    const f = n.hm, D = text(), H = D.homes[f.id], who = who3(f.id), q = f.clue.split(' ').map(k => person(k, m)).find(Boolean), he = q ? man(q) : who;
    const a = MG.spN(MG.species(f.give)), b = MG.spN(MG.species(f.id)), day = ((E.S.mon.day || {}).mons) || [];
    const S = swapRows(E.S.mon.box.concat(day.filter(x => !E.S.mon.box.includes(x))), family(f.give), E.S.mon.team, day.map(x => x.uid));
    const none = () => (H.lines.SWAP_NONE ? [line(H.lines.SWAP_NONE, he)] : []), ask = line(H.lines.SWAP_ASK, he);
    if (S.n < 2) { WH.talk([ask, page(he, tx('w.mt.sw.none', { a }))].concat(none())); return; }
    const taught = lessonDone(H.own.les), bk = H.bk && !taught ? D.backup[H.bk] : null, own = bk ? bk.say : H.own;
    WH.talk([ask, sayPage(own, who, { ui: tx(bk ? 'w.mt.old' : 'w.mt.s2'), picks: () => meanings(own) }), line(bk ? bk.reply : H.lines.REPLY2, who, { onShow: () => joy(n) }),
      Object.assign(page(he, tx('w.mt.sw.pick', { a })), { kind: 'custom',
        html: '<div class="hm-sw">' + S.rows.map((r, i) => '<button class="opt" type="button" data-sw="' + i + '"' + (r.why ? ' disabled' : '') + '><span class="hm-pic">' + MG.svg(r.m.sp) + '</span><b>' + E.esc(MG.nm(r.m)) + '</b><small>Lv ' + r.m.lv + '</small>' + (r.why ? '<small class="why">' + hx(r.why === 'stay' ? 'w.mt.sw.stay' : 'w.mt.sw.why.' + r.why) + '</small>' : '') + '</button>').join('') + '</div>' +
          '<div class="d-act"><small class="tip" id="hm-sp" aria-live="polite"></small><button class="btn sun" type="button" data-sw="yes" hidden>' + hx('w.mt.sw.yes') + '</button><button class="btn ghost" type="button" data-sw="no">' + hx('w.mt.sw.no') + '</button></div>',
        mount(el, done) {
          let k = -1, over = false;
          el.addEventListener('click', ev => {
            const t = ev.target.closest('[data-sw]'), v = t && t.dataset.sw; if (!t || t.disabled || over) return; ev.stopPropagation();
            if (v === 'no') { over = true; done(none()); return; }
            if (v !== 'yes') { k = +v; el.querySelectorAll('.opt').forEach(z => z.classList.toggle('right', z === t)); el.querySelector('#hm-sp').textContent = tx('w.mt.sw.p', { a: MG.nm(S.rows[k].m), b }); el.querySelector('[data-sw="yes"]').hidden = false; E.SFX.tap(); return; }
            if (k < 0) return;
            over = true; done(give(S.rows[k].m));
          });
        } })], () => { const go = n.after; n.after = null; if (go) go(); });
    // 换：它先来，那一只再去，一起存，不会两头空
    function give(old) {
      const r = rec(f.id), o = roll(f), was = who3(old.sp), said = tx('w.mt.sw.done', { a: MG.nm(old), b });
      const got = MG.join(f.id, o.lv, o.shiny); E.S.mon.box = E.S.mon.box.filter(x => x !== old && x.uid !== old.uid);
      if (E.S.mon.pendingNick) E.S.mon.pendingNick = E.S.mon.pendingNick.filter(u => u !== old.uid);
      r[1]++; r[2] = E.S.mon.walk || 0; WH.save(); n.after = () => { WH.hud(); gone(n); MG.afterHome(); };
      return [line(H.lines.BYE, was), line(H.lines.SWAP_THANKS, he)].concat(yesPages(f.id, who, b, { n, got, said }));
    }
  }

  // ---------- 没选的开局伙伴 ----------
  // 现在该给哪一个蛋：那一家还没有的，第 4 枚徽章给第一个、第 8 枚给第二个
  function eggDue() {
    const eg = store().egg || {}, k = Object.keys(eg).length; if (k >= EGGS.badges.length || WH.badges() < EGGS.badges[k]) return '';
    return EGGS.ids.find(id => !eg[id] && MG.species(id) && ![...family(id)].some(friend)) || '';
  }
  const eggFor = (n, m) => (person(EGGS.who, m) === n ? eggDue() : '');
  const mark = (n, m) => (n.id + '@' + m.id === EGGS.who && E && hasMate() && eggFor(n, m) ? '🥚' : null);   // 有蛋要给：博士头上一个泡泡（world.js 的 viewMap）
  function eggTalk(n, id) {
    const H = text().homes[id], he = man(n), st = store();
    WH.talk([page(he, tx('w.mt.egg.has')), line(H.lines.CLUE, he), page(he, tx('w.mt.egg.got') + (E.S.mon.team.length >= 6 ? gap(tx('w.mt.egg.got')) + tx('w.mt.box') : ''), { emo: '🥚', look: undefined, onShow: () => {
      st.egg = st.egg || {}; if (st.egg[id]) return; st.egg[id] = MG.giveEgg(id).uid; WH.save(); WH.hud(); E.SFX.win();
    } })]);
  }
  // 蛋孵出来了（world.js 的 hatchScene）：是博士给的那两只就说三句；不是、台词没下载好就照平常打个招呼
  function born(ev) {
    const eg = (E && store().egg) || {}, id = Object.keys(eg).find(k => eg[k] === ev.hatch); if (!id) return null;
    eg[id] = 1; const M = text() && meet(id, { has: true }); return M ? M.pages : null;
  }

  // ---------- 线索 ----------
  const today = () => (E.dayStr ? E.dayStr() : '1');
  // 这个人今天还有哪一条线索没说：那一家现在真的见得到、还没交到。没听过的先说
  function tipOf(n, m) {
    if (!E || !n || n.hm || n.mon || !hasMate()) return null;
    const mine = f => String(f.clue || '').split(' ').some(k => { const [id, map] = k.replace(/^!/, '').split('@'); return map === m.id && id === String(n.id) && (k[0] !== '!' || WH.beaten(n)); });
    const heard = store().clue || {}, on = api.all().filter(f => f.les && !friend(f.id)).map(f => Object.assign(f, { clue: CLUE[f.id] })).filter(f => mine(f) && open(f));
    Object.keys(STAND).forEach(map => { if (STAND[map].some(r => mine({ clue: r[8] }))) waiting(map, env()).forEach(f => { if (mine(f) && !friend(f.id)) on.push(f); }); });
    return on.filter(f => heard[f.id] !== today()).sort((a, b) => (heard[a.id] ? 1 : 0) - (heard[b.id] ? 1 : 0))[0] || null;
  }
  function tell(n, f, m) {
    const H = text() && text().homes[f.id]; if (!H || !H.lines.CLUE || !WH.shown(n)) return;
    const st = store(); (st.clue = st.clue || {})[f.id] = today(); WH.look(n);
    WH.talk([line(H.lines.CLUE, man(n))]);
  }
  // 给渲染器的（world.js 的 viewMap）：高兴了跳两下
  const lift = (n, now) => { const k = n.joyT ? (now - n.joyT) / 760 : 1; return k < 1 ? Math.abs(Math.sin(k * Math.PI * 2)) * .3 * (1 - k * .35) : 0; };

  // 手册「在哪里」：住在这几处（monsters.js 的 habitatHTML 接在老名单后面）
  const HOW = { stand: 'w.mt.talk', shake: 'w.mt.shake', swap: 'w.mt.sw.yes' };
  const where = id => Object.keys(WILD).filter(k => WILD[k].some(r => r[0] === id)).map(k => ({ map: k.split(':')[0], hab: k.split(':')[1] }))
    .concat(Object.keys(STAND).flatMap(map => stands(map).filter(f => f.id === id).map(f => ({ map, how: f.knock ? 'w.mt.knock' : HOW[f.way] }))));

  Object.assign(api, {
    init(e, mg, hooks) { E = e; MG = mg; WH = hooks; },
    flyer: null,   // 歇在这座岛上的飞行兽：(o) => 怪兽 id 或者 null。等飞行兽那一支合进来再接
    onMap, next, mark, meet, load, text, where, freshAt, place, tick, talkTo, born, lift,
    _: { env, open, tipOf, eggDue, family, three: threePages, tip: () => tip, ear, greeting, meanings, line, sayPage, quiet: v => (v === undefined ? quiet : (quiet = !!v)), lessonDone },   // 测试用
  });
})(typeof window !== 'undefined' ? window : globalThis);
