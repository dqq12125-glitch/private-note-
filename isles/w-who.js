// 剧情的成年人版（方案 §6.2）：没有爸妈、不问几岁、不说「学校见」。家里的人是房东，港口那位船长是水手杰克。
//
// 戏还是原来那几段，只换台词：说话以前（world.js 的 talk、insertPages）统一过一遍 fix(pages)，按英文原文认，换掉或者去掉。
// 记标记、给东西、谁走过来都还在原来那段里做，两版走的是同一段代码，所以后面的岛一定过得去。
// 人的名字牌和长相在 npc()；和玩家同一张脸的换人在 twin()；醒来那段的「哪一个是你？」在 look()。
//
// 只有成年人走这里：问 EchoWho.can('adultStory')，不问 kidMode()——青少年在那里和成年人是一样的，会走错。
// 13–17 岁和孩子：fix、npc 原样给回去。
//
// Node 里：require('./isles/w-who.js').check() 对着 story.js、isles/* 核一遍（原文还在不在、有没有新加的爸妈台词没管到），返回问题列表
(function (root) {
  'use strict';
  const on = () => !!(root.EchoWho && root.EchoWho.can('adultStory'));

  // ---------- 台词 ----------
  // 英文原文（{name} 还没换成名字的）→ 0 去掉 / [英, 中] 换成这一句（英文不动、只换中文意思的也这样写）。借已有的话不用录音；要录的只有 toRecord 那几句
  // @i18n-content 台词（英文 + 中文意思）
  const LINES = {
    // 1 号路第一次见对手；海龟奶奶岛井边、作息岛、运动岛的电话：铃声那句去掉，妈妈说的在下面按人去掉
    'Hi! You must be {name}! Mom told me about you.': 0,
    'Ring, ring! Mom is calling!': 0,
    'Ring ring! Mom is calling!': 0,
    'OK, Mom. I love you!': 0,
    // 2 号路的鲍勃叔叔：赢了他，他问你爸爸是不是也是训练师
    'You are good! Is your father a trainer too?': ['You are strong!', '你好厉害！'],
    // 岛上的人把他当学生问的：你的教室、你的老师、你们几门课、你的书包。去掉问他的那句，或者只说自己的
    'What colour is your bag?': 0,
    'How many desks are there in your classroom?': 0,
    'Who is your English teacher?': 0,
    'Ours is on the second floor.': 0,
    'How many subjects do you have? We have nine.': ['On Monday we have maths, English and science.', '星期一我们有数学、英语和科学。'],
    'When do you have science? We have it every day!': ['I teach science on Subject Island. Science is fun!', '我在学科岛教科学。科学很有趣！'],
    'When do you have PE? We have it on Monday.': ['We have PE on Monday and Thursday.', '我们周一和周四有体育课。'],
    'Do you have to clean your room at home?': 0,
    'You are the best student!': ['You are strong!', '你好厉害！'],
    // 学科岛的八爪博士：不问最喜欢哪一科
    "What's your favourite subject?": 0,
    'Ha ha! I like all of them!': 0,
    // 作息岛的贝尔先生：西语里开口喊的是「小伙子」
    'Oh, a trainer! Help! Our clock tower stopped!': ['Our clock tower stopped! Please go to the tower!', '我们的钟楼停了！请快去钟楼看看！'],
    // 生日派对岛：码头上的船、吹气球的小丑、水手杰克（原来是爸爸）
    "Dad's ship, the Sea Star.": ['A big ship, the Sea Star.', '一艘大船，叫「海星号」。'],
    "How old are you? I'm thirty years old!": 0,
    "Look at the captain... {name}, isn't that your dad?!": 0,
    "Go and see him! I'll save some cake for you.": 0,
    '{name}? Is that you? Wow, you are so tall now!': ['Hello, trainer!', '你好呀，训练师！'],   // 不然一开口就是「我给你带了一份礼物」
    'I was at sea for a long, long time. I missed you so much!': 0,
    'How old are you now?': 0,
    'And you have so many badges. I am proud of you!': 0,
    'You got the Echo Shell for Water Way from Dad!': 0,
    // 挑战馆的派对女孩：这句是给中国孩子讲英语日期的，英文里夹着「5月5日」
    'May fifth is 5月5日. Listen carefully!': ['You win! Listen carefully and find the right box!', '你赢了！仔细听，找对的盒子！'],
    // 日语课里这一句说的是「お父さんは、しばらく港にいますよ」
    'Animal Island is to the east. I will stay here at the harbor for a while. Good luck!': ['With eight badges, you can surf east to Animal Island.', '有了 8 枚徽章，就能往东踏浪去动物岛。'],
    // 往动物岛的海边：泳手本一见面就问几岁
    'I am thirteen. How old are you?': ['Our eyes met! Now we must battle!', '我们的眼神对上了！那就来对战吧！'],
    // 规则城：不当「小交警」，是来给李警官帮忙的（还剩几个，最上面那一行有）
    'Can you be a Junior Traffic Officer for one day?': ['Can you help us?', '你能帮帮我们吗？'],
    'Good job, Junior Officer! 2 more to go.': ['Good job!', '说得真好！'],
    'Good job, Junior Officer! 1 more to go.': ['Good job!', '说得真好！'],
    "Thank you, Junior Officer! Oh, a man at the seaside wants to see you. He's reading an old stone.": ["Thank you! Oh, a man at the seaside wants to see you. He's reading an old stone.", '谢谢你！对了，海边有个人想见你，他在研究一块古老的石头。'],
    'Thank you, Junior Officer! Our city has order again.': ['Great job, {name}! Everyone follows the rules again.', '太棒了，{name}！大家又开始守规矩了。'],
    // 冠军赛：小凯；打完以后博士那句，中文意思里说的是「课本」
    'What do you want to say to Kai?': 0,
    'Best friends... I like that. Now go! Become the English Champion!': 0,
    'They are much stronger now. And they will ask about your new English lessons!': ['They are much stronger now. And they will ask about your new English lessons!', '他们变得更强了，还会考你最近学的英语！'],
    // 岛主重赛（world.js）：中文意思里也有「课本」
    "Welcome back, Champion! I'm much stronger now!": ["Welcome back, Champion! I'm much stronger now!", '冠军回来啦？我也变强了！这次考你最近学的。'],
    'What do you think of history?': ['What do you think of history?', '你觉得历史有意思吗？'],   // 欧瑞讲完老故事问的，不是问哪门课
    // 最后，远方的声音
    'Far away, many voices answer. The Isle Masters, Mom, Professor Echo, Kai...': ['Far away, many voices answer. The Isle Masters, Professor Echo, Kai...', '远方传来许多声音在回应：各岛的岛主、回声博士、小凯……'],
  };
  // 妈妈说的：成年人一句也听不到，只有这几句换成房东来说（true 原样）
  const HOME = {
    'Good morning, {name}! Did you sleep well in our new home?': ['Professor Echo lives next door. Go and say hello!', '回声博士就住在隔壁，快去打个招呼吧！'],
    'Professor Echo lives next door. Go and say hello!': true,
    'Welcome home, {name}! You look tired.': true,
    'Let your monsters have a good rest.': true,
  };
  // 只去掉他说的那一句，要玩家说的那句还在：格雷先生不问「你的学校有实验室吗」，是玩家来问他
  const SAID = { 'Is there a lab in your school?': 0 };
  // @i18n-content-end
  // 上面换成的话里，别处没有、要新录音的
  const toRecord = ['A big ship, the Sea Star.', "Thank you! Oh, a man at the seaside wants to see you. He's reading an old stone.", 'Far away, many voices answer. The Isle Masters, Professor Echo, Kai...'];

  // 名字牌：原来的人 → 成年人看到的
  const LADY = 'Landlady', JACK = 'Sailor Jack';
  const looks = () => (root.EchoPeople && root.EchoPeople.LOOKS) || {};
  // 名字、长相一起换。o = { name 或 who, look, … }，k = 名字在哪一格
  function person(o, k) {
    if (o[k] === 'Mom') { o[k] = LADY; o.look = looks().aunt || o.look; } else if (o[k] === 'Dad') o[k] = JACK;
    return o;
  }

  const has = (t, k) => Object.prototype.hasOwnProperty.call(t, k);
  // 这一页怎么办：undefined 不动 / 0 去掉 / [英, 中]
  function to(p) {
    if (!p) return undefined;
    if (p.who === 'Mom') return !has(HOME, p.en) ? 0 : HOME[p.en] === true ? undefined : HOME[p.en];
    if (p.kind !== 'speak' && typeof p.en === 'string' && has(SAID, p.en)) return 0;
    for (const k of [p.en, p.target]) if (typeof k === 'string' && has(LINES, k)) return LINES[k];
    return undefined;
  }
  function fix(pages) {
    if (!Array.isArray(pages) || !pages.length || !on()) return pages;
    return pages.filter(p => {
      const t = to(p); if (t === 0) return false;
      if (t) { p.en = t[0]; p.zh = t[1]; }
      if (p) person(p, 'who');
      return true;
    });
  }

  // 这一句成年人听不到（world.js 告诉 AI「这个人平常说什么」时也不带）
  const gone = en => on() && (has(SAID, en) || (has(LINES, en) && LINES[en] === 0));

  // ---------- 人 ----------
  // 和玩家同一张脸的，换一个人（me = 玩家现在的人物模型）。社团岛的岛主弗洛原来就是 tr2 的脸：换成戴黑帽子的那位，这座岛和别的岛主都不是他；
  // 海龟奶奶家的哥哥要「没戴帽子」，换成穿校服的
  const TWIN = { tr2: 'student2', tr3: 'farmerF' }, BOSS = 'uncle';
  const twin = (id, me, boss) => (!on() || !id || id !== me ? id : boss ? BOSS : TWIN[id] || id);
  // 地图上的人（world.js 的 npcLook）
  function npc(o, me) {
    if (!o || !on()) return o;
    const q = person(Object.assign({}, o), 'name'), id = q.look && q.look.id, t = twin(id, me);
    if (t !== id && looks()[t]) q.look = looks()[t];
    return q;
  }

  // ---------- 哪一个是你？ ----------
  // 剧情里要选样子的那一页（醒来、老存档补问名字）换成两个大人（people.js 的 hero）；进地图以前多半已经选过（setup.js 的 askLook），选过就不问。
  // 不写男孩女孩，也不替他说「我是男孩」
  async function look(C) {
    const S = C.E.S, P = root.EchoPeople, H = P.hero, ids = H.ids(), T = C.E.teach || root.EchoTeach, I = root.EchoI18n;
    if (H.asked(S)) return;
    const q = T && T.t ? T.t('e.look') : I ? I.t('te.e.look') : '';
    const card = id => '<span class="ch-card"><img alt="" src="' + P.standing(P.MODELS[id], 120, 170) + '"></span>';
    await C.talk([{ who: I ? I.t('st.who.nar') : '', emo: '📣', en: '', ui: q, lang: true, kind: 'choice', opts: ids.map(id => ({ html: card(id) })), pick: i => { H.set(S, ids[i]); C.E.save(); return []; } }]);
  }

  // ---------- 检查（tools/who/check.js、tests/who-story.test.js 叫） ----------
  function check(dir) {
    const fs = require('fs'), path = require('path'), R = dir || path.join(__dirname, '..'), bad = [];
    const files = ['story.js', 'world.js'].concat(fs.readdirSync(path.join(R, 'isles')).filter(f => f.endsWith('.js') && f !== 'w-who.js').sort().map(f => 'isles/' + f));
    const src = files.map(f => [f, fs.readFileSync(path.join(R, f), 'utf8').split(/\r?\n/)]);
    const STR = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"/g, un = s => s.replace(/\\(.)/g, '$1');
    const all = [];   // [文件, 行号, 句子, 整行]
    src.forEach(([f, ls]) => ls.forEach((l, i) => { if (/^\s*(\/\/|\*)/.test(l)) return; for (const m of l.matchAll(STR)) { const t = un(m[1] !== undefined ? m[1] : m[2]); if (/[a-z]/i.test(t) && (!/[\u4e00-\u9fff]/.test(t) || has(LINES, t))) all.push([f, i + 1, t, l]); } }));
    // 「Good job, Junior Officer! 」+ 数字 +「 more to go.」这样拼的，认前半句
    const at = t => { const a = all.filter(a => a[2] === t); return a.length ? a : all.filter(a => a[2].length > 12 && / $/.test(a[2]) && t.startsWith(a[2])); };
    // 1. 表里的原文都还在；去掉的那句没有顺手记标记、给东西（去掉就不做了）
    [[LINES, '台词'], [SAID, '台词'], [HOME, '家里'], [KEEP, '留着的']].forEach(([T, n]) => Object.keys(T).forEach(k => {
      const a = at(k); if (!a.length) { bad.push(n + '：找不到原文了，' + k); return; }
      if (T === LINES && T[k] === 0) a.forEach(x => { const o = x[3].match(/onShow:[^]*$/); if (o && /\bC\.(set|give)\(|healAll/.test(o[0])) bad.push(x[0] + ':' + x[1] + ' 去掉的这句会记标记或者给东西：' + k); });
    }));
    // 2. 换成的话：要么别处有（有录音），要么登记在 toRecord 里
    [LINES, HOME].forEach(T => Object.keys(T).forEach(k => { const t = T[k]; if (Array.isArray(t) && !toRecord.includes(t[0]) && !at(t[0]).length) bad.push('换成的话别处没有，要录音，登记到 toRecord：' + t[0]); }));
    // 3. 喊「妈妈」「爸爸」、说到你的爸妈和学校（教室、老师、几门课、最棒的学生、小交警）、问几岁、学校见的英文台词：要么管到了，要么写在 KEEP 里（说的是岛上别的人家）
    const RE = /\b(Mom|Mum|Dad|Daddy|Mommy)\b|\b[Yy]our (\w+ )?(mom|mum|dad|mother|father|parents?|homework|school|teacher|class|classroom)\b|\bdo you have (science|PE|maths|English)\b|\bsubjects do you have\b|\bbest student\b|\bJunior\b|\bclean your room\b|\b[Hh]ow old\b|\byears old\b|[Ss]ee you at school/, seen = {};
    all.forEach(([f, n, t]) => {
      if (!RE.test(t) || !/ /.test(t) || has(LINES, t) || has(SAID, t) || has(HOME, t) || has(KEEP, t) || seen[t] || (/ $/.test(t) && Object.keys(LINES).some(k => k.startsWith(t)))) return;
      if (/^[a-z0-9 .#_-]+$/.test(t) || /[<>]/.test(t)) return;   // 键名、样式
      const l = src.find(s => s[0] === f)[1][n - 1];
      if (/^\s*'[a-z0-9.]+':/.test(l) || /\b(L\.)?mom\(|\bM\(|L\.ask\((L\.mom|M),|quiz\(C, L\.mom/.test(l) ) return;   // 界面文字（who-texts.js 管）；妈妈说的整个人都去掉
      seen[t] = 1; bad.push(f + ':' + n + ' 说到爸妈、年纪、学校，成年人也会看到，写进 LINES 或者 KEEP：' + t);
    });
    // 4. 两版记的标记、给的东西还在那几段里
    const body = src.map(s => s[1].join('\n')).join('\n');
    ["C.set('intro'); C.set('mom')", "C.set('f2call')", "C.set('c6call')", "C.set('a10mom')", "C.give('hm_surf', 1)", "C.set('got_surf')", "C.set('rival1')", "C.set('rival3')", "C.set('f4books')", "C.set('kai_final')"].forEach(k => { if (!body.includes(k)) bad.push('这一步不见了：' + k); });
    // 5. 接上了
    const w = src.find(s => s[0] === 'world.js')[1].join('\n');
    if (w.split('EchoStoryWho.fix(').length < 3) bad.push('world.js 的 talk、insertPages 没过 EchoStoryWho.fix');
    if (!/EchoStoryWho\.npc\(/.test(w) || !/EchoStoryWho\.twin\(/.test(w)) bad.push('world.js 的 npcLook、leaderLook 没问 EchoStoryWho');
    return bad;
  }
  // 看过、成年人也照样听的：说的是岛上别人的家
  const KEEP = {
    "Tim's Mom": 1, "Tim's Dad": 1, 'Mom, Dad and Grandma!': 1, 'Yes! Mom, Dad and Grandma! Thank you!': 1, 'Mom! Dad! Grandma!': 1,
    'I am eighty years old this year!': 1,
  };

  const api = { on, fix, gone, npc, twin, look, check, LINES, SAID, HOME, KEEP, toRecord };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoStoryWho = api;
})(typeof window !== 'undefined' ? window : globalThis);
