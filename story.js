// 回声岛 · 剧情脚本（设定见 STORY.md）
// 开场（2026-10-08 按评审重写，结构和说法都是自己的）：渡轮上和妈妈填「小岛通行证」（选照片、写英文名、念出来）→ 第二天在新家醒来 →
// 出门遇到邻居回声博士：三只小怪兽睡在回声贝壳里，选一只、对它说话 → 和博士的啃啃鼠来一场练习赛 → 博士送药水、说明去哪
// 1 号路：第一次遇到对手
// world.js 在进地图（enter）/ 走一步（step）/ 和人说话（talk）时来问要不要播剧情；hidden、look 可以藏起或换掉地图上的人
(function () {
  'use strict';
  const P = window.EchoPeople;
  const $ = id => document.getElementById(id);
  const NAMES = {
    boy: ['Tom', 'Jack', 'Sam', 'Ben', 'Max', 'Nick', 'Alex', 'Danny'],
    girl: ['Lily', 'Amy', 'Emma', 'Anna', 'Lucy', 'Kate', 'Grace', 'Sophie'],
  };
  const TYPE_EN = { fire: 'fire', water: 'water', grass: 'grass', spark: 'electric' };

  // ---------- 界面文字（i18n.js 字表；键前缀 st.） ----------
  // 剧情台词是内容：英文是要学的，第二个参数 / zh 字段是它的中文意思，留在原处（对话框显示时走 EchoI18n.gloss，英语界面不显示）。
  // 下面这行告诉 tests/i18n.test.js 哪些函数的哪个参数是中文意思（从 0 数）：
  // @i18n-content-calls prof:1 mom:1 nar:1 who:1 say:1 V:1 H:1 L:1 BS:1 S:1 orionS:1 speak:2
  // 这个文件也在 Node 的沙箱里加载（tests/maps、quests、sighting，tools/voice/collect.js），那里没有 EchoI18n：加载时不调 tx
  const I18N = window.EchoI18n;
  const tx = (k, p) => (I18N ? I18N.t(k, p) : k), hx = (k, p) => (I18N ? I18N.h(k, p) : k);
  // 界面语言里有没有「英文内容的意思」（中文界面有；英语界面没有：英文本身就是内容）
  const glossOn = () => !I18N || I18N.gloss({ [I18N.lang()]: 1 }) != null;
  // 别的课：按钮上的英语词（是 YES）换成这门语言的（台词翻译表的 terms.ui；英语课、没翻：英文原样）
  const uiW = en => (window.EchoGame && EchoGame.termOf ? EchoGame.termOf('ui', en) : en);
  // 属性名（dex.js 的 TYPES 里有 zh / en）
  const typeName = t => { const T = window.DEX && DEX.TYPES[t]; return T ? (I18N ? I18N.label(T) : T.zh) : t; };
  if (I18N) I18N.add({
    zh: {
      'st.hall.listen': '仔细听！点右上角的喇叭可以再听一遍。', 'st.hall.pick': '听一听，选出你听到的颜色，再大声说出来。', 'st.hall.order': '仔细听，再按顺序踩地上的格子。',
      'st.hall.next': '刚才听到的下一个是星期几？选出来，再大声说出来。', 'st.hall.clock': '仔细听，把钟拨到这个时间。', 'st.hall.path': '仔细听，再选一条路。', 'st.hall.right': '说对了！门开了！', 'st.hall.wrong': '不是这个。回到起点，再试一次！',
      'st.who.nar': '旁白', 'st.who.statue': '雕像',
      // 开场：小岛通行证
      'st.pass.boy': '男孩', 'st.pass.girl': '女孩',
      'st.name.ph': '自己输入英文名', 'st.name.ok': '好了',
      'st.name.tip': '只能用英文字母，比如 Kevin、Coco。起个游戏昵称就好，不用写真名',
      'st.name.bad': '要用英文字母写哦，比如 Kevin',
      // 别的课（i18n 的 .c 版本）：名字暂时还只能用拉丁字母（A–Z），不说「英文名」
      'st.name.ph.c': '自己输入名字（拉丁字母）', 'st.name.tip.c': '名字暂时只能用拉丁字母 A–Z，比如 Kevin、Coco。起个游戏昵称就好，不用写真名',
      'st.name.bad.c': '名字暂时只能用拉丁字母 A–Z，比如 Kevin',
      'st.fame.line.c': '冠军 · {date}',
      // 选伙伴的贝壳
      'st.bag.shell': '第 {n} 个贝壳', 'st.bag.type': '{type}系',
      'st.bag.ask': '要选{type}系的 {name}（{zh}）吗？',
      'st.bag.how': '◀ ▶ 选一个贝壳，按 <b>A</b> 看看里面是谁',
      'st.bag.yes': '是 YES', 'st.bag.no': '不 NO',
      // 别的课（.c）：按钮上的英语词换成这门语言的（{w}，台词翻译表的 terms.ui）
      'st.bag.yes.c': '是 {w}', 'st.bag.no.c': '不 {w}', 'st.fame.title.c': '🏆 光荣榜 {w}',
      // 提示条
      'st.toast.heal': '💖 怪兽们的体力都恢复了', 'st.toast.potion': '🧪 药水 +{n}', 'st.toast.headset': '🎧 得到了共学耳机！',
      'st.toast.gold': '💠 金回声球 +{n}（村民的谢礼）', 'st.toast.coins': '💰 金币 +{n}',
      // 光荣榜
      'st.fame.title': '🏆 光荣榜 Honor Wall', 'st.fame.line': '英语冠军赛冠军 · {date}',
      // 现在要做（objective）
      'st.obj.tired': '怪兽们都累倒了：先去休息站 Rest Stop 找护士恢复体力',
      'st.obj.champ': '🏆 你是英语冠军了！回各岛找岛主重赛（更强，还会考最近学的课本单元），也去找找「传说的线索」',
      'st.obj.brave': '从回忆岛东边走勇气之路 Brave Road，去冠军高原参加英语冠军赛（小凯 Kai 在洞窟 2 楼等你）',
      'st.obj.master': '英语冠军赛：挑战第 {k} 位擂主 {name}（{role}）',
      'st.obj.final': '英语冠军赛：挑战{name}，赢了就是英语冠军！',
      'st.obj.study': '岛主{who} 要你先学好课本：去「📚 闯关练习」打败 {unit} 的 BOSS（课本 BOSS {done}/{need}）',
      'st.obj.gym': '去挑战馆 Challenge Hall 挑战{who}。{how}',
      'st.master.1': '智者 Master Sage', 'st.master.1.role': '单词擂主',
      'st.master.2': '露娜 Master Luna', 'st.master.2.role': '听力擂主',
      'st.master.3': '冰霜 Master Frost', 'st.master.3.role': '口语擂主',
      'st.master.4': '利爪 Master Talon', 'st.master.4.role': '对话擂主',
      'st.master.5': '冠军阿丽娅 Champion Aria',
      // 挑战馆的机关（第 z 座岛）
      'st.gym.0': '问候之门：看窗外的天色，说对问候语（Good morning / afternoon / evening）',
      'st.gym.1': '彩色地板：听广播 "Walk on red!"，只踩那种颜色',
      'st.gym.2': '家族树迷宫：听描述找到奶奶、爸爸、妹妹，问 "Are you the grandma?"',
      'st.gym.3': '教室换座：对着黑板按 A 答题，答对开门',
      'st.gym.4': '课程表开关：按广播的顺序踩学科开关',
      'st.gym.5': '音符地板：听广播，按顺序踩音符',
      'st.gym.6': '时钟转门：听报时，把钟拨到对的时间',
      'st.gym.7': '礼物盒：听生日日期，踩写着那天的盒子',
      'st.gym.8': '脚印小路：听描述，跟着对的脚印走',
      'st.gym.9': '红绿灯：只走斑马线，绿灯才能走',
      'st.gym.10': '冰面滑行：只捡健康的食物',
      'st.gym.11': '天气开关：按天气预报的顺序打开开关',
      'st.gym.12': '回忆牌：翻牌，把英文和中文配成对',
      // 去下一座岛的路
      'st.go.1': '沿 1 号路 Route 1 往北走，去彩色文具岛', 'st.go.1.rival': '（{rival} 在路上等你）',
      'st.go.2': '穿过涂鸦森林 Graffiti Woods 和 2 号路，往北去温馨家庭岛',
      'st.go.3': '用「开路」砍掉北边路口的小树，走 3 号路去校园岛', 'st.go.3.get': '去北边路口的小屋找树医生 Tree Doctor，拿「开路」的回声贝',
      'st.go.4': '用「开路 2 级」敲碎隧道里的裂石，穿过裂石隧道去学科岛', 'st.go.4.get': '去北边的隧道口找矿工 Miner，拿「开路 2 级」的回声贝',
      'st.go.5': '去港口坐盖尔船长 Captain Gale 的渡轮 ferry，去社团岛',
      'st.go.6': '用「开路 3 级」推开沙丘道的大石头，去作息岛', 'st.go.6.get': '去沙滩边找大力士 Strongman，拿「开路 3 级」的回声贝',
      'st.go.7': '钻进钟山 Clock Mountain 的山洞爬到山顶，再沿 7 号路往北去生日派对岛',
      'st.go.8': '用「水路」往东过 8 号水路，去动物岛', 'st.go.8.get': '去港口找爸爸 Dad，拿「水路」的回声贝',
      'st.go.9': '用「水路」往东过 9 号水路，去规则城',
      'st.go.10': '去城东的 10 号水路，在深蓝色的水上用「水路 2 级」潜下去，从海底去运动美食岛', 'st.go.10.get': '去海边找导师欧瑞 Orion，拿「水路 2 级」的回声贝',
      'st.go.11': '穿过北边的冰洞 Ice Cave，去天气岛',
      'st.go.12': '去 12 号路，用「水路 3 级」爬上瀑布 waterfall，去回忆岛', 'st.go.12.get': '去气象台找斯凯博士 Dr. Skye，拿「水路 3 级」的回声贝',
      // 各岛剧情的下一步
      'st.step.look': '在{isle}走走看看',
      'st.isle.1': '彩色文具岛', 'st.isle.2': '温馨家庭岛', 'st.isle.3': '校园岛', 'st.isle.4': '学科岛', 'st.isle.5': '社团岛', 'st.isle.6': '作息岛',
      'st.isle.7': '生日派对岛', 'st.isle.8': '动物岛', 'st.isle.9': '规则城', 'st.isle.10': '运动美食岛', 'st.isle.11': '天气岛',
      'st.step.0.mom': '和妈妈说说话，然后走到门口的红地垫出门', 'st.step.0.prof': '出门去找邻居回声博士 Professor Echo',
      'st.step.1.hush': '颜色水晶 Color Crystal 被偷了！去小镇北边的涂鸦森林 Graffiti Woods，打败森林深处的嘘声团（{n}/2）',
      'st.step.2.well': '井边 well 有个小男孩在哭，去问问他',
      'st.step.2.fam': '帮蒂姆 Tim 找家人：问 "Are you Tim\'s mom?"（还差{left}）',
      'st.step.2.mom': '妈妈', 'st.step.2.dad': '爸爸', 'st.step.2.gran': '奶奶', 'st.sep': '、',
      'st.step.2.field': '风车田 windmill field 里的稻草人在动？去看看！',
      'st.step.3.note': '嘘声团的低语 Whisper 跑进了红砖教学楼（有钟楼的那栋），去找她',
      'st.step.3.lib': '找人问一问："Where is the library?"（走廊里的艾米 Amy）',
      'st.step.3.lab': '图书馆在食堂旁边，去问图书管理员 librarian',
      'st.step.3.grunt': '实验室 lab 在二楼，音乐教室旁边，去打败那里的团员',
      'st.step.3.c5': '问问二楼的萨姆 Sam："Where is Class Five?"',
      'st.step.3.go': '五班 Class Five 在实验室旁边，快去堵住低语！',
      'st.step.4.books': '去八爪博士的实验室（镇子中间的玻璃圆顶），听课程表 timetable 帮他摆书',
      'st.step.4.hush': '嘘声团在东边的卫星天线 satellite dish 旁，去打败他们',
      'st.step.5.clubs': '集齐三个社团的贴纸：去找音乐社、舞蹈社、美术社的人（{n}/3）',
      'st.step.5.show': '去中间的大帐篷参加才艺表演 Talent Show',
      'st.step.6.tower': '钟楼 clock tower 停了！去钟楼里看看',
      'st.step.6.ask': '问面包师、学生和镇长："What time do you get up?"（{n}/3）',
      'st.step.6.tock': '回钟楼找管理员托克 Tock，把大钟拨好',
      'st.step.7.ask': '问罗丝奶奶、艾米和蛋糕师："When is your birthday?"（{n}/3）',
      'st.step.7.party': '去蛋糕房子 Cake House 参加 {rival} 的生日派对',
      'st.step.8.park': '去东边的动物公园 Animal Park，找出巡林员罗莎说的那只怪兽（small, long tail）',
      'st.step.8.jungle': '去镇子北边的丛林 jungle，找跑散的怪兽',
      'st.step.8.bush': '丛林里岩壁旁边有一丛奇怪的灌木 bush，去看看',
      'st.step.8.base': '潜进嘘声团基地：偷听口令 password，打开笼子，打败低语',
      'st.step.9.rules': '当小交警：在马路上找到不守规矩的人，用英语提醒他们（{n}/3）',
      'st.step.9.spy': '喷泉旁边有个乔装的团员：red cap（红帽子）、glasses（眼镜）、bag（背包），找出他',
      'st.step.10.rival': '{rival} 在运动场旁边，去找他聊聊',
      'st.step.10.market': '嘘声团在集市 market 发垃圾食品，打败两个团员（{n}/2）',
      'st.step.11.skye': '去气象台 Weather Station（玻璃圆顶的房子）找斯凯博士 Dr. Skye',
      'st.step.11.door': '打败气象塔 Weather Tower 门口的嘘声团团员',
      'st.step.11.tower': '爬上气象塔，按天气预报 sunny → rainy → windy 的顺序关掉天气机',
      'st.step.12.fog': '在回忆岛的雾里走走，{rival} 在等你',
      'st.step.12.orion': '去镇子北边的回忆神殿 Memory Temple 门口找欧瑞 Orion',
      'st.step.12.temple': '进回忆神殿：读石板 tablets、回答记忆之门，到最里面阻止默先生 Mr. Mute',
      // 别的课（i18n 的 .c）：说到「英语」的提示换成在学的语言（冠军赛在翻译表里也叫「西班牙语杯」这种）
      'st.gym.0.c': '问候之门：看窗外的天色，用{lang}说对问候语', 'st.gym.12.c': '回忆牌：翻牌，把{lang}的词和它的意思配成对',
      'st.obj.champ.c': '🏆 你是{lang}冠军了！回各岛找岛主重赛（更强，还会考最近学的课本单元），也去找找「传说的线索」',
      'st.obj.brave.c': '从回忆岛东边走勇气之路 Brave Road，去冠军高原参加{lang}冠军赛（小凯 Kai 在洞窟 2 楼等你）',
      'st.obj.master.c': '{lang}冠军赛：挑战第 {k} 位擂主 {name}（{role}）', 'st.obj.final.c': '{lang}冠军赛：挑战{name}，赢了就是{lang}冠军！',
      'st.step.9.rules.c': '当小交警：在马路上找到不守规矩的人，用{lang}提醒他们（{n}/3）', 'st.mile.recall.c': '不看字说对 300 句{lang}',
      // 别的课里引着的那句英语没有译文时的说法（game.js 的 hintTx：不引英语；{lang} 在学的语言）
      'st.gym.1.q': '彩色地板：听广播说的颜色，只踩那种颜色', 'st.gym.2.q': '家族树迷宫：听描述找到奶奶、爸爸、妹妹，用{lang}问对方是不是奶奶',
      'st.step.2.fam.q': '帮蒂姆 Tim 找家人：用{lang}问问他们是不是蒂姆的家人（还差{left}）',
      'st.step.3.lib.q': '找人用{lang}问一问图书馆在哪儿（走廊里的艾米 Amy）', 'st.step.3.c5.q': '用{lang}问问二楼的萨姆 Sam：五班在哪儿？',
      'st.step.6.ask.q': '用{lang}问面包师、学生和镇长几点起床（{n}/3）', 'st.step.7.ask.q': '用{lang}问罗丝奶奶、艾米和蛋糕师的生日是哪天（{n}/3）',
      // 传说的线索：四个学习里程碑
      'st.mile.book': '七上 8 个单元的 BOSS 全部打败', 'st.mile.chat': '和岛民用英语聊天，完成目标 30 次',
      'st.mile.streak': '连续打卡 30 天', 'st.mile.recall': '不看字说对 300 句英语',
    },
    en: {
      'st.hall.listen': 'Listen! Tap the speaker at the top right to hear it again.', 'st.hall.pick': 'Listen, choose the colour you hear and say it out loud.', 'st.hall.order': 'Listen, then step on the tiles in the same order.',
      'st.hall.next': 'Which day did you hear next? Choose it and say it out loud.', 'st.hall.clock': 'Listen, then set the clock to that time.', 'st.hall.path': 'Listen, then choose a path.', 'st.hall.right': 'That\'s right! The door is open!', 'st.hall.wrong': 'Not this one! Back to the start.',
      'st.who.nar': 'Narrator', 'st.who.statue': 'Statue',
      'st.pass.boy': 'Boy', 'st.pass.girl': 'Girl',
      'st.name.ph': 'Type an English name', 'st.name.ok': 'OK',
      'st.name.tip': 'English letters only, like Kevin or Coco. Use a game nickname, not your real name',
      'st.name.bad': 'Please use English letters, like Kevin',
      'st.name.ph.c': 'Type a name (Latin letters)', 'st.name.tip.c': 'For now names use Latin letters A–Z only, like Kevin or Coco. Use a game nickname, not your real name',
      'st.name.bad.c': 'For now please use Latin letters A–Z, like Kevin',
      'st.fame.line.c': 'Champion · {date}',
      'st.bag.shell': 'Shell {n}', 'st.bag.type': '{type} type',
      'st.bag.ask': 'Take {name} ({zh}), a {type} type monster?',
      'st.bag.how': '◀ ▶ Choose a shell, then press <b>A</b> to look inside',
      'st.bag.yes': 'YES', 'st.bag.no': 'NO',
      'st.bag.yes.c': '{w}', 'st.bag.no.c': '{w}', 'st.fame.title.c': '🏆 {w}',
      'st.toast.heal': '💖 Your monsters are all better now', 'st.toast.potion': '🧪 Potion +{n}', 'st.toast.headset': '🎧 You got the Team Headset!',
      'st.toast.gold': '💠 Gold Echo Ball +{n} (a thank-you gift from the villagers)', 'st.toast.coins': '💰 Coins +{n}',
      'st.fame.title': '🏆 Honor Wall', 'st.fame.line': 'English Champion · {date}',
      'st.obj.tired': 'All your monsters are too tired. Go to a Rest Stop and see the nurse first',
      'st.obj.champ': '🏆 You are the English Champion! Visit the Isle Masters again for rematches (they are stronger and ask about your latest textbook units), and look at the "Legend Clues"',
      'st.obj.brave': 'Take Brave Road, east of Memory Island, to the Champion Plateau for the English Championship (Kai is waiting on the second floor of the cave)',
      'st.obj.master': 'English Championship: challenge {name}, master {k} of 4 ({role})',
      'st.obj.final': 'English Championship: challenge {name}. Win, and you are the English Champion!',
      'st.obj.study': 'Isle Master {who} wants you to study first: in "📚 Practice", beat the boss of {unit} (textbook bosses {done}/{need})',
      'st.obj.gym': 'Go to the Challenge Hall and challenge {who}. {how}',
      'st.master.1': 'Master Sage', 'st.master.1.role': 'words',
      'st.master.2': 'Master Luna', 'st.master.2.role': 'listening',
      'st.master.3': 'Master Frost', 'st.master.3.role': 'speaking',
      'st.master.4': 'Master Talon', 'st.master.4.role': 'talking',
      'st.master.5': 'Champion Aria',
      'st.gym.0': 'Greeting doors: look at the sky through the window and say the right greeting (Good morning / afternoon / evening)',
      'st.gym.1': 'Colour floor: listen for "Walk on red!" and step only on that colour',
      'st.gym.2': 'Family tree maze: listen and find the grandma, the dad and the little sister. Ask "Are you the grandma?"',
      'st.gym.3': 'Classroom seats: press A at the blackboard and answer. A right answer opens the door',
      'st.gym.4': 'Timetable switches: step on the subject switches in the order you hear',
      'st.gym.5': 'Music floor: listen, then step on the notes in order',
      'st.gym.6': 'Clock doors: listen to the time and turn the clock to it',
      'st.gym.7': 'Gift boxes: listen for the birthday and step on the box with that date',
      'st.gym.8': 'Footprint path: listen and follow the right footprints',
      'st.gym.9': 'Traffic lights: walk only on the zebra crossing, and only on green',
      'st.gym.10': 'Ice slide: pick up only healthy food',
      'st.gym.11': 'Weather switches: turn them on in the order of the weather report',
      'st.gym.12': 'Memory cards: turn the cards over and match each English word with its Chinese meaning',
      'st.go.1': 'Walk north along Route 1 to Crayon Island', 'st.go.1.rival': ' ({rival} is waiting on the way)',
      'st.go.2': 'Go through Graffiti Woods and Route 2, north to Family Island',
      'st.go.3': 'Use Clear Way to cut the small tree at the north exit, then take Route 3 to Campus Island', 'st.go.3.get': 'Find the Tree Doctor in the hut by the north exit and get the Clear Way Echo Shell',
      'st.go.4': 'Use Clear Way 2 to break the cracked rocks in the tunnel, then go through it to Subject Island', 'st.go.4.get': 'Find the Miner at the tunnel to the north and get the Clear Way 2 Echo Shell',
      'st.go.5': 'Take Captain Gale\'s ferry from the harbour to Club Island',
      'st.go.6': 'Use Clear Way 3 to push the big rocks on the dune road, then go on to Clock Island', 'st.go.6.get': 'Find the Strongman by the beach and get the Clear Way 3 Echo Shell',
      'st.go.7': 'Go up through the caves of Clock Mountain to the top, then north along Route 7 to Party Island',
      'st.go.8': 'Use Water Way to cross Sea Route 8 to the east, to Animal Island', 'st.go.8.get': 'Find Dad at the harbour and get the Water Way Echo Shell',
      'st.go.9': 'Use Water Way to cross Sea Route 9 to the east, to Rule City',
      'st.go.10': 'Go to Sea Route 10, east of the city. Use Water Way 2 on the dark blue water to dive, and swim under the sea to Sports Island', 'st.go.10.get': 'Find Orion by the sea and get the Water Way 2 Echo Shell',
      'st.go.11': 'Go through the Ice Cave to the north, to Weather Island',
      'st.go.12': 'Go to Route 12 and use Water Way 3 to climb the waterfall to Memory Island', 'st.go.12.get': 'Find Dr. Skye at the Weather Station and get the Water Way 3 Echo Shell',
      'st.step.look': 'Look around {isle}',
      'st.isle.1': 'Crayon Island', 'st.isle.2': 'Family Island', 'st.isle.3': 'Campus Island', 'st.isle.4': 'Subject Island', 'st.isle.5': 'Club Island', 'st.isle.6': 'Clock Island',
      'st.isle.7': 'Party Island', 'st.isle.8': 'Animal Island', 'st.isle.9': 'Rule City', 'st.isle.10': 'Sports Island', 'st.isle.11': 'Weather Island',
      'st.step.0.mom': 'Talk to Mom, then walk to the red mat by the door to go outside', 'st.step.0.prof': 'Go outside and say hello to your neighbour, Professor Echo',
      'st.step.1.hush': 'The Color Crystal was stolen! Go to Graffiti Woods north of town and beat the Hush Crew deep in the woods ({n}/2)',
      'st.step.2.well': 'A little boy is crying by the well. Go and ask him what is wrong',
      'st.step.2.fam': 'Help Tim find his family. Ask "Are you Tim\'s mom?" (still to find: {left})',
      'st.step.2.mom': 'Mom', 'st.step.2.dad': 'Dad', 'st.step.2.gran': 'Grandma', 'st.sep': ', ',
      'st.step.2.field': 'Is the scarecrow in the windmill field moving? Go and see!',
      'st.step.3.note': 'Whisper from the Hush Crew ran into the red brick school building (the one with the clock tower). Go and find her',
      'st.step.3.lib': 'Ask someone: "Where is the library?" (Amy in the hallway)',
      'st.step.3.lab': 'The library is next to the dining hall. Go and ask the librarian',
      'st.step.3.grunt': 'The lab is on the second floor, next to the music room. Beat the Hush Crew member there',
      'st.step.3.c5': 'Ask Sam on the second floor: "Where is Class Five?"',
      'st.step.3.go': 'Class Five is next to the lab. Hurry and stop Whisper!',
      'st.step.4.books': 'Go to Doctor Octo\'s lab (the glass dome in the middle of town). Listen to the timetable and help him put his books in order',
      'st.step.4.hush': 'The Hush Crew are by the satellite dish in the east. Go and beat them',
      'st.step.5.clubs': 'Collect stickers from three clubs: find the music, dance and art club people ({n}/3)',
      'st.step.5.show': 'Go to the big tent in the middle for the Talent Show',
      'st.step.6.tower': 'The clock tower has stopped! Go inside and have a look',
      'st.step.6.ask': 'Ask the baker, the student and the mayor: "What time do you get up?" ({n}/3)',
      'st.step.6.tock': 'Go back to the clock tower and help Tock set the big clock',
      'st.step.7.ask': 'Ask Granny Rose, Amy and the cake maker: "When is your birthday?" ({n}/3)',
      'st.step.7.party': 'Go to the Cake House for {rival}\'s birthday party',
      'st.step.8.park': 'Go to the Animal Park in the east and find the monster that Ranger Rosa talks about (small, long tail)',
      'st.step.8.jungle': 'Go to the jungle north of town and find the lost monsters',
      'st.step.8.bush': 'There is a strange bush by the rock wall in the jungle. Go and have a look',
      'st.step.8.base': 'Sneak into the Hush Crew base: listen for the password, open the cages and beat Whisper',
      'st.step.9.rules': 'Be a little traffic helper: find people breaking the rules on the street and remind them in English ({n}/3)',
      'st.step.9.spy': 'A Hush Crew member in disguise is near the fountain: red cap, glasses, bag. Find him',
      'st.step.10.rival': '{rival} is by the sports field. Go and have a chat',
      'st.step.10.market': 'The Hush Crew are giving out junk food at the market. Beat two of them ({n}/2)',
      'st.step.11.skye': 'Find Dr. Skye at the Weather Station (the house with the glass dome)',
      'st.step.11.door': 'Beat the Hush Crew member at the door of the Weather Tower',
      'st.step.11.tower': 'Climb the Weather Tower and turn off the weather machines in the order of the forecast: sunny → rainy → windy',
      'st.step.12.fog': '{rival} is waiting for you in the fog on Memory Island',
      'st.step.12.orion': 'Find Orion at the door of the Memory Temple, north of town',
      'st.step.12.temple': 'Go into the Memory Temple: read the stone tablets, answer the memory doors and stop Mr. Mute at the very end',
      'st.gym.0.c': 'Greeting doors: look at the sky through the window and say the right greeting in {lang}', 'st.gym.12.c': 'Memory cards: turn the cards over and match each {lang} word with its meaning',
      'st.obj.champ.c': '🏆 You are the {lang} Champion! Visit the Isle Masters again for rematches (they are stronger and ask about your latest textbook units), and look at the "Legend Clues"',
      'st.obj.brave.c': 'Take Brave Road, east of Memory Island, to the Champion Plateau for the {lang} Championship (Kai is waiting on the second floor of the cave)',
      'st.obj.master.c': '{lang} Championship: challenge {name}, master {k} of 4 ({role})', 'st.obj.final.c': '{lang} Championship: challenge {name}. Win, and you are the {lang} Champion!',
      'st.step.9.rules.c': 'Be a little traffic helper: find people breaking the rules on the street and remind them in {lang} ({n}/3)', 'st.mile.recall.c': 'Say 300 {lang} sentences right without looking',
      'st.gym.1.q': 'Colour floor: listen for the colour and step only on that colour', 'st.gym.2.q': 'Family tree maze: listen and find the grandma, the dad and the little sister. Ask in {lang} if she is the grandma',
      'st.step.2.fam.q': 'Help Tim find his family. Ask them in {lang} if they are Tim\'s family (still to find: {left})',
      'st.step.3.lib.q': 'Ask someone in {lang} where the library is (Amy in the hallway)', 'st.step.3.c5.q': 'Ask Sam on the second floor in {lang} where Class Five is',
      'st.step.6.ask.q': 'Ask the baker, the student and the mayor in {lang} what time they get up ({n}/3)', 'st.step.7.ask.q': 'Ask Granny Rose, Amy and the cake maker in {lang} when their birthday is ({n}/3)',
      'st.mile.book': 'Beat all 8 unit bosses of Grade 7 Book 1', 'st.mile.chat': 'Finish 30 chat goals with the islanders in English',
      'st.mile.streak': 'Study 30 days in a row', 'st.mile.recall': 'Say 300 English sentences right without looking',
    },
  });
  const prof = (en, zh, x) => Object.assign({ who: 'Professor Echo', look: P.LOOKS.prof, g: 'f', en, zh }, x || {});
  const mom = (en, zh, x) => Object.assign({ who: 'Mom', look: P.LOOKS.mom, g: 'f', en, zh }, x || {});
  const nar = (en, zh) => ({ who: tx('st.who.nar'), emo: '📣', en, zh });

  // ---------- 开场：渡轮上填「小岛通行证」（老存档补问名字时由博士来问） ----------
  async function intro(C, short) {
    const E = C.E, sc = C.scene();
    const who = short ? prof : mom;
    sc.className = 'w-scene intro'; sc.hidden = false;
    sc.innerHTML = '<div class="in-light"></div><img class="in-prof" alt="" src="' + P.standing(short ? P.LOOKS.prof : P.LOOKS.mom, 240, 330) + '"><div class="in-mon" id="in-mon">' + Cartoon.monster(C.MG.species('bubbly')) + '</div>';
    await C.wait(400);
    if (short) await C.talk([prof('Oh! Hello again!', '哎呀，你好！'), prof('I never asked about you. Let me ask now.', '我之前忘了问你的情况，现在补上吧。')]);
    else {
      await C.talk([
        nar('A little ferry is sailing to Hello Island.', '一艘小渡轮正开往你好岛。'),
        mom('Look! That green island is our new home!', '快看！那座绿绿的小岛就是我们的新家！'),
        mom('People there talk with monsters in English.', '岛上的人用英语和怪兽说话。', { onShow: () => { const m = $('in-mon'); if (m) m.classList.add('on'); } }),
        mom("Before we get off, let's fill in your Island Pass.", '下船之前，我们先把你的「小岛通行证」填好吧。'),
      ]);
    }
    // 通行证上的照片（男孩 / 女孩的样子）
    const S = E.S;
    S.player = S.player || {};
    // 照片下面：界面语言的「男孩 / 女孩」，下面一行小字是英文（英语界面只写一遍英文）
    // 别的课（E.lang）：不写这行英文（要学的不是英语）
    const card = (g, en) => '<span class="ch-card"><img alt="" src="' + P.standing(P.LOOKS[g], 120, 170) + '"><b>' + hx('st.pass.' + g) + '</b>' + (glossOn() && !E.lang ? '<small>' + en + '</small>' : '') + '</span>';
    if (window.EchoStoryWho && EchoStoryWho.on()) await EchoStoryWho.look(C);   // 成年人：两个大人里选，不出男孩女孩的卡片
    else await C.talk([who('Which photo is you?', '通行证上贴哪张照片？选一张像你的。', {
      kind: 'choice',
      opts: [{ html: card('boy', 'Boy') }, { html: card('girl', 'Girl') }],
      pick: i => { S.player.gender = i ? 'girl' : 'boy'; E.save(); E.say(i ? "I'm a girl." : "I'm a boy."); return []; },
    })]);
    // 英文名
    const names = NAMES[S.player.gender] || NAMES.boy;
    // 名字会说给 AI 岛民听（聊天的人设里）：提醒用游戏昵称，不用真名（评估第 16 条）
    await C.talk([who('Now write your English name on it.', '再写上你的英文名。选一个，也可以自己起一个游戏昵称（不要用真名哦）。', {
      kind: 'custom',
      html: '<div class="nm-grid">' + names.map(n => '<button class="btn ghost nm" data-n="' + n + '">' + n + '</button>').join('') + '</div>' +
        '<div class="nm-own"><input id="nm-in" maxlength="12" placeholder="' + hx('st.name.ph') + '" autocomplete="off" autocapitalize="words" spellcheck="false"><button class="btn sun" id="nm-ok">' + hx('st.name.ok') + '</button></div><small class="tip" id="nm-tip">' + hx('st.name.tip') + '</small>',
      mount: (el, done) => {
        const pickName = n => { S.player.name = n; E.save(); E.say(n); done([]); };
        el.addEventListener('click', e => {
          e.stopPropagation();
          const b = e.target.closest('.nm');
          if (b) pickName(b.dataset.n);
          if (e.target.id === 'nm-ok') {
            const v = ($('nm-in').value || '').trim().replace(/\s+/g, ' ');
            if (!/^[A-Za-z][A-Za-z ]{0,11}$/.test(v)) { $('nm-tip').textContent = tx('st.name.bad'); return; }
            pickName(v.split(' ').map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' '));
          }
        });
      },
    })]);
    await C.talk([
      who('Read your pass out loud: "My name is {name}."', '把通行证大声念出来：My name is {name}.', { kind: 'speak', target: 'My name is {name}.' }),
      who('Great! Your Island Pass is ready.', '好啦！你的小岛通行证做好了。'),
    ]);
    if (!short) {
      await C.talk([
        nar('The ferry stops at Hello Island. You are home!', '渡轮在你好岛靠岸了。到家啦！'),
      ]);
    } else await C.talk([prof('Thank you, {name}! Good luck on your journey!', '谢谢你，{name}！旅途加油！')]);
    sc.classList.add('out');
    await C.wait(700);
    sc.hidden = true; sc.className = 'w-scene'; sc.innerHTML = '';
  }

  // ---------- 在家醒来 ----------
  async function wakeUp(C) {
    // 成年人在渡轮那段以前就分开：没有妈妈、没有男孩女孩的卡片，选了样子就醒来（下面三句换成房东的一句）
    if (window.EchoStoryWho && EchoStoryWho.on()) await EchoStoryWho.look(C); else await intro(C, false);
    const m = C.npc(n => n.role === 'house');
    await C.wait(300);
    if (m) { C.face(m, 'up'); C.facePlayer('down'); }
    await C.talk([
      mom('Good morning, {name}! Did you sleep well in our new home?', '早上好，{name}！在新家睡得好吗？'),
      mom('Our neighbour is Professor Echo. Go and say hello!', '我们的邻居是回声博士，快去打个招呼吧！'),
      mom('Walk to the red mat and go outside.', '走到门口的红地垫，就能出门啦。'),
    ]);
    C.set('intro'); C.set('mom');
  }
  // 妈妈：还没有怪兽时提醒去找博士；有了怪兽就帮它们休息
  async function momTalk(C, m) {
    C.faceEach(m);
    if (!C.flag('starter')) { await C.talk([mom('Professor Echo lives next door. Go and say hello!', '回声博士就住在隔壁，快去打个招呼吧！')]); return; }
    await C.talk([
      mom('Welcome home, {name}! You look tired.', '欢迎回家，{name}！你看起来累了。'),
      mom('Let your monsters have a good rest.', '让你的怪兽们好好休息一下吧。', { onShow: () => { C.MG.healAll(); C.E.SFX.win(); C.E.toast(tx('st.toast.heal'), 'gold'); } }),
      mom("Don't forget to eat well and sleep early!", '记得好好吃饭，早点睡觉！'),
    ]);
  }

  // ---------- 选伙伴画面（沙滩上的浅木托盘 + 三个回声贝壳，每个贝壳里睡着一只小怪兽） ----------
  // 托盘是一只浅浅的圆木托盘（编织的边、两片海草装饰），贝壳是 Cartoon.shell() 画的螺旋海螺
  const TRAY_SVG = '<svg viewBox="0 0 240 170" aria-hidden="true">' +
    '<ellipse cx="120" cy="150" rx="110" ry="16" fill="rgba(0,0,0,.14)"/>' +
    '<path d="M14 104 Q120 176 226 104 L218 128 Q120 196 22 128 Z" fill="#c98f4f" stroke="#7a4a22" stroke-width="4" stroke-linejoin="round"/>' +
    '<ellipse cx="120" cy="104" rx="106" ry="34" fill="#f2d39b" stroke="#7a4a22" stroke-width="4"/>' +
    '<ellipse cx="120" cy="106" rx="88" ry="24" fill="#f7e2b8"/>' +
    [0, 1, 2, 3, 4, 5, 6, 7].map(i => '<path d="M' + (30 + i * 25) + ' ' + (126 + Math.abs(3.5 - i) * -2) + ' q6 8 12 0" fill="none" stroke="#8d5a2b" stroke-width="2.4" stroke-linecap="round"/>').join('') +
    '<path d="M24 98 Q10 70 26 52 Q30 74 40 92" fill="#4caf7d" stroke="#1d6b4a" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M216 98 Q232 74 220 58 Q212 78 202 92" fill="#4caf7d" stroke="#1d6b4a" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  const BALL_SVG = window.Cartoon && Cartoon.shell ? Cartoon.shell() : '';
  const HAND_SVG = '<svg viewBox="0 0 40 50" aria-hidden="true"><path d="M17 46c0 2 5 2 5 0V24l2 7c1 2 4 1 4-1v-3c1 2 4 1 4-1v-3c1 2 4 1 4-1V12C36 5 30 2 24 2S14 5 12 10l-5 11c-1 3 2 4 4 2l6-7z" fill="#fff" stroke="#2b2b3a" stroke-width="2.5" stroke-linejoin="round" transform="rotate(180 20 25)"/></svg>';
  function starterBag(C) {
    return new Promise(done => {
      const E = C.E, MG = C.MG, ids = MG.STARTERS, sc = C.scene(), esc = E.esc;
      let i = 1, asking = false, over = false;
      sc.className = 'w-scene bag'; sc.hidden = false;
      sc.innerHTML = '<div class="bg-field"><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
        '<div class="bg-preview" id="bg-prev"></div>' +
        '<div class="bg-bag">' + TRAY_SVG + '</div>' +
        '<div class="bg-balls">' + ids.map((id, k) => '<button class="bg-ball" data-k="' + k + '" aria-label="' + hx('st.bag.shell', { n: k + 1 }) + '">' + BALL_SVG + '</button>').join('') + '</div>' +
        '<div class="bg-hand" id="bg-hand">' + HAND_SVG + '</div>' +
        '<div class="bg-box" id="bg-box"></div>';
      const render = () => {
        const sp = MG.species(ids[i]), t = sp.type;
        sc.querySelectorAll('.bg-ball').forEach((b, k) => b.classList.toggle('on', k === i));
        $('bg-hand').style.left = (22 + i * 28) + '%';
        const fresh = render.last !== i; render.last = i;
        // 怪兽的中文名、「要选…吗？」是英文的意思：英语界面不显示（EchoI18n.gloss）；「选一个贝壳」是操作说明，每种界面语言都显示
        const zhName = I18N ? I18N.gloss(sp) : sp.zh;
        $('bg-prev').innerHTML = '<div class="bg-circle' + (fresh ? ' new' : '') + '" style="--tc:' + ({ fire: '#f0642f', water: '#2f8fdd', grass: '#3fa34d', spark: '#d9a000' })[t] + '">' + Cartoon.monster(sp) + '</div><b>' + (E.lang ? E.termHTML('monster', sp.en) : sp.en) + '</b><small>' + (zhName ? zhName + ' · ' : E.lang && E.termOf('monster', sp.en) !== sp.en ? esc(sp.en) + ' · ' : '') + hx('st.bag.type', { type: typeName(t) }) + '</small>';
        $('bg-box').innerHTML = E.lang ? langBox(sp, t, zhName)
          : asking
          ? '<p class="bg-en">' + esc(sp.en) + ' is a ' + TYPE_EN[t] + ' monster. Will you take it?</p>' + (zhName ? '<p class="bg-zh">' + hx('st.bag.ask', { type: typeName(t), name: E.termOf ? E.termOf('monster', sp.en) : sp.en, zh: zhName }) + '</p>' : '') + '<div class="bg-yn"><button class="btn sun" id="bg-yes">' + hx('st.bag.yes', { w: uiW('YES') }) + '</button><button class="btn ghost" id="bg-no">' + hx('st.bag.no', { w: uiW('NO') }) + '</button></div>'
          : '<p class="bg-en">Which shell will you open?</p><p class="bg-zh">' + tx('st.bag.how') + '</p>';
      };
      // 别的课（台词翻译表 SPEC §8）：问的话显示翻好的那句（标读音），下面是界面语言的意思（中文界面：原来的中文；英语界面：英语原文）；
      // 没翻的（ENGINE.md §5）只显示界面语言那份。ask() 念的那句 say() 自己会换成译文（没翻的不念）
      const langBox = (sp, t, zhName) => {
        const yn = '<div class="bg-yn"><button class="btn sun" id="bg-yes">' + hx('st.bag.yes', { w: uiW('YES') }) + '</button><button class="btn ghost" id="bg-no">' + hx('st.bag.no', { w: uiW('NO') }) + '</button></div>';
        const en = asking ? sp.en + ' is a ' + TYPE_EN[t] + ' monster. Will you take it?' : 'Which shell will you open?', ln = E.lineOf ? E.lineOf(en) : null;
        const sub = asking ? (zhName ? hx('st.bag.ask', { type: typeName(t), name: E.termOf ? E.termOf('monster', sp.en) : sp.en, zh: zhName }) : esc(ln ? ln.en : en)) : tx('st.bag.how');
        return (ln ? '<p class="bg-en">' + E.ruby(ln.t) + '</p>' : '') + '<p class="bg-zh">' + sub + '</p>' + (asking ? yn : '');
      };
      const move = d => { if (asking || over) return; i = (i + d + ids.length) % ids.length; E.SFX.tap(); render(); E.say(MG.species(ids[i]).en); };
      const ask = () => { if (over) return; asking = true; render(); const sp = MG.species(ids[i]); E.say(sp.en + ' is a ' + TYPE_EN[sp.type] + ' monster. Will you take it?', undefined, 'f'); };
      const yes = () => {
        if (over) return;
        over = true; C.setOverlay(null);
        E.SFX.ok(3);
        sc.querySelectorAll('.bg-ball')[i].classList.add('open');
        setTimeout(() => { sc.classList.add('out'); }, 500);
        setTimeout(() => { sc.hidden = true; sc.className = 'w-scene'; sc.innerHTML = ''; done(ids[i]); }, 1100);
      };
      const no = () => { asking = false; render(); };
      sc.addEventListener('click', e => {
        e.stopPropagation();
        const b = e.target.closest('.bg-ball');
        if (b && !asking) { const k = +b.dataset.k; if (k === i) ask(); else { i = k; E.SFX.tap(); render(); E.say(MG.species(ids[i]).en); } }
        if (e.target.closest('#bg-yes')) yes();
        if (e.target.closest('#bg-no')) no();
      });
      C.setOverlay(key => {
        if (key === 'left') move(-1);
        else if (key === 'right') move(1);
        else if (key === 'A') asking ? yes() : ask();
        else if (key === 'B' && asking) no();
      });
      render();
      E.say(MG.species(ids[i]).en);
    });
  }

  // ---------- 出门遇到邻居回声博士：选伙伴、和博士的啃啃鼠来一场练习赛 ----------
  // 博士站在家门口不远（地图的 rescueLoop 第 3 格，老名字留着），朝主角走过来；没有人遇险，伙伴是博士请你挑的
  const LOOP0 = [[7, 6], [8, 6], [9, 6], [10, 6], [11, 6], [11, 7], [11, 8], [10, 8], [9, 8], [8, 8], [7, 8], [7, 7]];
  async function meetProf(C) {
    const E = C.E, MG = C.MG, LOOP = (C.map.def && C.map.def.rescueLoop) || LOOP0;
    const p = C.spawn({ look: P.LOOKS.prof, name: 'Professor Echo', g: 'f', x: LOOP[2][0], y: LOOP[2][1], face: 'down' });
    await C.wait(400);
    await approach(C, p, true);
    await C.talk([
      prof('Hi there! You must be {name}, my new neighbour!', '你好呀！你就是 {name} 吧，我的新邻居！'),
      prof("I'm Professor Echo. I study how monsters learn English.", '我是回声博士，我在研究怪兽怎么学英语。'),
      prof('This morning, three sleepy shells washed up on the beach.', '今天早上，海浪把三个睡着的贝壳冲上了沙滩。'),
      prof('A young monster is sleeping in each one. They are looking for a friend.', '每个贝壳里都睡着一只小怪兽，它们在找朋友。'),
      prof('Choose one shell and say hello in English!', '选一个贝壳，用英语跟它打个招呼吧！'),
    ]);
    const id = await starterBag(C), sp = MG.species(id);
    await C.talk([{ who: '{name}', look: C.plook(), g: E.S.player.gender === 'girl' ? 'f' : 'm', en: sp.en + ', be my partner!', zh: '对它大声说：' + sp.en + '，做我的伙伴吧！', kind: 'speak', target: sp.en + ', be my partner!' }]);
    MG.giveStarter(id);
    E.renderHome();
    await C.talk([
      prof(sp.en + ' woke up and smiled at you!', sp.en + ' 醒过来了，还冲你笑呢！', { onShow: () => { E.SFX.win(); E.confetti(160); } }),
      prof("Let's see how you two work together. My Crunchlet wants to play!", '来看看你们俩配合得怎么样。我的啃啃鼠想和你们玩一局！'),
    ]);
    const res = await C.battle('trainer', { foes: [MG.newMon('nibbler', 3)], trainer: { name: 'Professor Echo', img: C.portrait(P.LOOKS.prof) }, noWhiteout: true });
    MG.healAll();
    C.faceEach(p);
    await C.wait(300);
    const pages = res === 'win'
      ? [prof('Great teamwork, {name}! You two are a good team.', '配合得真好，{name}！你们俩是好搭档。')]
      : [prof("That's okay, {name}. You two just met!", '没关系，{name}。你们才刚认识嘛！'), prof('Practice together, and you will get better every day.', '一起多练练，你们会一天比一天棒。')];
    await C.talk(pages.concat([
      prof(sp.en + ' is your partner now. Take good care of it!', sp.en + ' 现在是你的伙伴了，要好好照顾它哦！'),
      prof('Take these potions, too.', '这两瓶药水也拿着。', { onShow: () => { MG.addItem('potion', 2); C.set('starter'); E.toast(tx('st.toast.potion', { n: 2 }), 'gold'); } }),
      prof('Monsters here listen to English. Speak clearly, and ' + sp.en + ' will be strong.', '这里的怪兽听英语。你说得越清楚，' + sp.en + ' 就越强。'),
      prof('First, visit the Challenge Hall and meet Captain Polly. Win her badge!', '先去挑战馆见见鹦鹉船长，赢下她的徽章！'),
      prof('But Captain Polly only battles students who study hard.', '不过鹦鹉船长只和用功的学生对战：先在「📚 闯关练习」里打败课本前两个单元的 BOSS 吧！', { zhKeep: true }),
      prof('Then the guard will let you go north to Route 1. My child {rival} is there.', '有了徽章，守卫就会让你往北去 1 号路。我的孩子 {rival} 就在那里。'),
      prof('Talk to people in town. They will teach you English!', '多和镇上的人说说话，他们会教你英语！'),
    ]));
    C.remove(p);
    E.save();
  }

  // ---------- 路上的对手：进地图时就站在路上（远远就能看见），走近了「!」一下再走过来，不会凭空冒出来 ----------
  function rivalStand(C, id, x, y) {
    if (C.npc(n => n.id === id)) return;
    const R = C.rivalInfo();
    C.spawn({ id, look: R.look, name: R.name, g: R.g, x, y, face: 'down' });
  }
  // 走到主角面前：先沿自己那一列（路）上下走，再横着对齐
  // calm：不放对手的主题曲（开场博士走过来时用）
  async function approach(C, r, calm) {
    const pl = C.pl;
    if (!calm && C.E.music) C.E.music('rival');   // 对手的主题曲，开战后换成战斗音乐
    await C.alert(r);
    const ty = r.y < pl.y ? pl.y - 1 : pl.y + 1;
    if (r.y !== ty) await C.walk(r, ty > r.y ? 'down' : 'up', Math.abs(ty - r.y), 220);
    if (r.x !== pl.x) await C.walk(r, r.x < pl.x ? 'right' : 'left', Math.abs(pl.x - r.x), 220);
    C.faceEach(r);
  }

  // ---------- 1 号路：第一次遇到对手 ----------
  async function rival1(C) {
    const E = C.E, MG = C.MG, R = C.rivalInfo(), pl = C.pl;
    const r = C.npc(n => n.id === 'rival1') || C.spawn({ id: 'rival1', look: R.look, name: R.name, g: R.g, x: pl.x, y: pl.y - 5, face: 'down' });
    await approach(C, r);
    const say = (en, zh, x) => Object.assign({ who: R.name, look: R.look, g: R.g, en, zh }, x || {});
    await C.talk([
      say('Hi! You must be {name}! Mom told me about you.', '嗨！你就是 {name} 吧！妈妈跟我说过你。'),
      say("I'm {rival}. I want to be the English Champion!", '我叫 {rival}，我的梦想是当上英语冠军！'),
      say("Let's see how strong your monster is!", '来看看你的怪兽有多厉害吧！'),
    ]);
    const lead = MG.leadSpecies(), mine = lead ? lead.type : 'fire';
    const rid = MG.STARTERS.find(id => MG.STRONG[MG.species(id).type].includes(mine)) || MG.STARTERS[0];
    const res = await C.battle('trainer', { foes: [MG.newMon(rid, 5)], trainer: { name: R.name, img: C.portrait(R.look) }, noWhiteout: true });
    if (res === 'lose') {
      MG.healAll();
      await C.talk([say("Yay, I won! Don't be sad. Let me heal your monster.", '耶，我赢了！别难过，我帮你的怪兽恢复体力。'), say('You will be strong soon!', '你很快就会变强的！')]);
    } else {
      await C.talk([say('Wow, you are good! Your English is so clear!', '哇，你好厉害！你的英语说得真清楚！'), say('I will train harder. See you on the next island!', '我也要更努力地训练。下个岛见！')]);
    }
    C.set('rival1');
    await C.walk(r, 'up', 6, 150);
    C.remove(r);
    E.save();
  }

  // ---------- 洞穴深处的神兽（收服以前一直在：打赢了没收服，下次进这张图它还在；以前打赢一次就再也见不到了） ----------
  // 走了没有：只看手册里收服过没有，不看打赢的旗标 leg:——老存档里打赢了没收的，就这样自己回来了。
  // leg: 照旧写（剧情还要看它）；学习里程碑的神兽不走这里（见 mileCaught）
  const legGone = (C, mon) => ((C.E.S.mon || {}).dex || {})[mon] === 'caught';
  const LEGENDS = { c0: ['rockgiant', 4, 1], c1: ['icegiant', 16, 1], c2: ['irongiant', 15, 1] };
  async function legendMeet(C, n) {
    // 这一趟刚打赢过：它在打盹（_cleared 每次进地图都换一个新的，拿它当「这一趟」的记号）
    if (n.rest && n.rest === C.map._cleared) { await C.talk([{ who: tx('st.who.nar'), emo: '💤', en: '', ui: tx('leg.doze', { n: C.E.lang && C.E.termOf ? C.E.termOf('monster', C.MG.species(n.mon).en) : C.MG.species(n.mon).en }), lang: true }]); return; }
    const MG = C.MG, sp = MG.species(n.mon), lv = C.map.kind === 'town' ? MG.zoneLv(C.map.z) + 9 : MG.zoneLv(C.map.route != null ? C.map.route : C.map.z) + 10;
    await C.talk([
      nar('The legendary ' + sp.en + ' is looking at you!', '传说中的' + sp.zh + '正盯着你！'),
      nar('Are you ready? Here it comes!', '准备好了吗？它冲过来了！'),
    ]);
    const res = await C.battle('wild', { foes: [MG.newMon(n.mon, lv)], hab: 'cave', noWhiteout: false });
    if (res === 'win' || res === 'caught') {
      C.set('leg:' + n.mon);
      if (res === 'caught') C.remove(n);
      else {
        n.rest = C.map._cleared;
        await C.talk([nar(sp.en + ' went back to sleep deep in the cave.', sp.zh + '回去睡着了。下次来，它还在这里。')]);
      }
    }
  }

  async function giveExpShare(C, n) {
    C.faceEach(n);
    await C.talk([
      prof('{name}! You won the first badge! Well done!', '{name}！你拿到第一枚徽章了！真棒！'),
      prof('Take this. It is a Team Headset.', '这个送给你，它叫共学耳机。', { onShow: () => { C.MG.addItem('expshare', 1); C.set('expshare'); C.E.SFX.win(); C.E.toast(tx('st.toast.headset'), 'gold'); } }),
      prof('With it, all the monsters in your team can listen and learn from every battle.', '戴着它，队伍里没出场的怪兽也在旁边听，也能分到经验。'),
      prof('You can turn it on or off in your bag.', '在背包里可以打开或者关掉它。'),
    ]);
  }

  // ---------- 第一年主线：嘘声团偷走每座岛的词语水晶（第 2–13 镇） ----------
  // stages：要打败的人，按顺序站在挑战馆门口；say：夺回水晶后大声念的句子（这座岛的主题）
  // @i18n-content 水晶的英文名、台词和要念的句子是内容，zh / sayZh 是它们的中文意思（对话框里走 EchoI18n.gloss）
  const CH = [
    null,
    { crystal: 'Color Crystal', zh: '颜色水晶', hush: ['poison', 'dark'], stages: ['grunt', 'gruntF'],
      flavor: ['Look! All the colors are gone. Everything is grey!', '你看！颜色全不见了，到处都是灰色的！'],
      say: 'Red, yellow, blue and green. Colors, come back!', sayZh: '红、黄、蓝、绿，颜色们，快回来！' },
    { crystal: 'Family Crystal', zh: '家庭水晶', hush: ['poison', 'dark'], stages: ['grunt', 'grunt'],
      flavor: ['A little boy forgot the words for his mom and dad!', '一个小男孩连“妈妈”“爸爸”都说不出来了！'],
      say: 'My family is the best family in the world!', sayZh: '我的家是世界上最好的家！' },
    { crystal: 'School Crystal', zh: '校园水晶', hush: ['poison', 'dark', 'ghost'], stages: ['grunt', 'whisper'],
      flavor: ['They want to stop our English class!', '他们要取消我们的英语课！'],
      say: "Let's learn English together!", sayZh: '我们一起学英语吧！' },
    { crystal: 'Subject Crystal', zh: '学科水晶', hush: ['poison', 'dark'], stages: ['gruntF', 'grunt'],
      flavor: ["Doctor Octo's books are all mixed up!", '八爪博士的书全被弄乱了！'],
      say: 'I like English, math and science.', sayZh: '我喜欢英语、数学和科学。' },
    { crystal: 'Club Crystal', zh: '社团水晶', hush: ['dark', 'ghost'], stages: ['grunt', 'rumble'],
      flavor: ['They broke the speakers at the talent show!', '他们把才艺表演的音响弄坏了！'],
      say: 'We can sing and dance together!', sayZh: '我们可以一起唱歌跳舞！' },
    { crystal: 'Clock Crystal', zh: '时钟水晶', hush: ['dark', 'steel'], stages: ['grunt', 'gruntF'],
      flavor: ['The clock tower stopped. Nobody knows the time!', '钟楼停了，谁都不知道现在几点！'],
      say: "It's seven o'clock. Time to get up!", sayZh: '七点了，该起床了！' },
    { crystal: 'Party Crystal', zh: '派对水晶', hush: ['poison', 'dark'], stages: ['gruntF', 'whisper'],
      flavor: ["They took the crystal from {rival}'s birthday cake!", '他们把 {rival} 生日蛋糕里的水晶抢走了！'],
      say: 'Happy birthday to you!', sayZh: '祝你生日快乐！' },
    { crystal: 'Animal Crystal', zh: '动物水晶', hush: ['poison', 'dark', 'bug'], stages: ['grunt', 'grunt'],
      flavor: ['They are catching wild monsters and putting them in cages!', '他们在抓野生怪兽，把它们关进笼子！'],
      say: 'Animals are our friends.', sayZh: '动物是我们的朋友。' },
    { crystal: 'Rule Crystal', zh: '规则水晶', hush: ['dark', 'poison'], stages: ['gruntF', 'rumble'],
      flavor: ['They are breaking all the rules in town!', '他们在镇上乱闯红灯、乱扔垃圾！'],
      say: "Don't break the rules!", sayZh: '不要破坏规则！' },
    { crystal: 'Health Crystal', zh: '健康水晶', hush: ['poison', 'dark'], stages: ['grunt', 'gruntF'],
      flavor: ['Everyone is eating junk food and staying in bed!', '大家都在吃垃圾食品、躺在床上不动！'],
      say: 'Eat well and keep fit!', sayZh: '好好吃饭，锻炼身体！' },
    { crystal: 'Weather Crystal', zh: '天气水晶', hush: ['dark', 'ghost', 'ice'], stages: ['whisper', 'rumble'],
      flavor: ['Their weather machine made a storm that never stops!', '他们的天气机让暴风雨一直下个不停！'],
      say: 'Rain, rain, go away!', sayZh: '雨呀雨，快走开！' },
    { crystal: 'Memory Crystal', zh: '回忆水晶', hush: ['dark', 'ghost', 'poison'], stages: ['grunt', 'gruntF', 'mute'],
      flavor: ['Mr. Mute is here! He wants to wake the Hush King!', '默先生来了！他要唤醒寂静之王！'],
      say: 'We remember! Echodrake, wake up!', sayZh: '我们记得！回声龙，醒来吧！' },
  ];
  // @i18n-content-end
  const HUSH = {
    grunt: { name: 'Hush Crew', look: 'grunt', g: 'm', n: 2, lines: [['Shh! Words only make trouble!', '嘘！说话只会惹麻烦！'], ['Silence is peace!', '安静就是和平！'], ['You talk too much!', '你话太多了！']] },
    gruntF: { name: 'Hush Crew', look: 'gruntF', g: 'f', n: 2, lines: [['Be quiet! This crystal is ours now!', '安静！这颗水晶现在是我们的了！'], ['Shh... go home, trainer.', '嘘……回家去吧，训练师。']] },
    whisper: { name: 'Admin Whisper', look: 'whisper', g: 'f', n: 3, lines: [['Shh... I am Whisper. I only need to whisper.', '嘘……我是低语。我说话只需要悄悄话。']] },
    rumble: { name: 'Admin Rumble', look: 'rumble', g: 'm', n: 3, lines: [["I'm Rumble! I don't talk, I fight!", '我是闷雷！我不说话，我只对战！']] },
    mute: { name: 'Mr. Mute', look: 'mute', g: 'm', n: 4, lines: [['So you are the one who talks to monsters.', '你就是那个和怪兽说话的人。'], ['Words make people fight. A quiet world is a happy world.', '话说多了，人们就会吵架。安静的世界才是快乐的世界。']] },
  };
  const chFlag = z => 'ch' + z;
  const chStage = (C, z) => C.E.S.world.flags['s:chs' + z] || 0;
  const hushAt = (C, z) => C.npc(n => n.role === 'hush');
  function spawnHush(C, z) {
    const ch = CH[z], k = chStage(C, z), b = C.map.buildings.G;
    if (!ch || C.flag(chFlag(z)) || k >= ch.stages.length || !b || hushAt(C, z)) return null;
    const h = HUSH[ch.stages[k]];
    return C.spawn({ role: 'hush', look: P.LOOKS[h.look], name: h.name, g: h.g, x: b.door.x, y: b.door.y + 1, face: 'down', stage: k });
  }
  // 第一次来到这座岛：村民跑过来求助
  async function chapterIntro(C, z) {
    const ch = CH[z], w = C.E.W[z], pl = C.pl;
    const v = C.spawn({ look: P.VILLAGERS[z % P.VILLAGERS.length][2], name: P.VILLAGERS[z % P.VILLAGERS.length][0], g: P.VILLAGERS[z % P.VILLAGERS.length][1], x: pl.x + 1, y: pl.y - 1, face: 'left' });
    await C.alert(v);
    C.faceEach(v);
    const V = (en, zh) => ({ who: v.name, look: v.look, g: v.g, en, zh });
    await C.talk([
      V('Oh, a trainer! Please help us!', '啊，是训练师！请帮帮我们！'),
      V('Team Hush took our ' + ch.crystal + '!', '嘘声团把我们的' + ch.zh + '偷走了！'),
      V(ch.flavor[0], ch.flavor[1]),
      V('Without the crystal, people forget the words of ' + w.en.replace(/[!?]/g, '') + '.', '没有水晶，大家会慢慢忘掉这座岛的英语。'),
      V('They are standing at the Challenge Hall door. Please get it back!', '他们就守在挑战馆门口。请你帮我们抢回来！'),
    ]);
    C.set('chint' + z);
    C.remove(v);
    spawnHush(C, z);
  }
  // 和嘘声团对战；打完最后一个就夺回水晶，要大声念出这座岛的句子
  async function hushBattle(C, n) {
    const z = C.map.z, ch = CH[z], key = ch.stages[n.stage], h = HUSH[key], MG = C.MG;
    C.faceEach(n);
    const H = (en, zh) => ({ who: h.name, look: n.look, g: h.g, en, zh });
    await C.talk(h.lines.map(([en, zh]) => H(en, zh)));
    const lv = MG.zoneLv(z) + (key === 'mute' ? 6 : key === 'grunt' || key === 'gruntF' ? 1 : 3);
    const res = await C.battle('trainer', { foes: MG.teamOf(ch.hush, h.n, lv, 'hush' + z + key), trainer: { name: h.name, img: C.portrait(n.look) } });
    if (res !== 'win') return;
    await C.talk([H(key === 'mute' ? 'How... how can words be so strong?' : 'Shh... You win this time!', key === 'mute' ? '怎么……话语怎么会这么有力量？' : '嘘……这次算你赢！')]);
    C.remove(n);
    C.E.S.world.flags['s:chs' + z] = n.stage + 1;
    C.E.save();
    if (n.stage + 1 < ch.stages.length) { const nx = spawnHush(C, z); if (nx) { await C.alert(nx); await C.talk([{ who: HUSH[ch.stages[n.stage + 1]].name, look: nx.look, g: HUSH[ch.stages[n.stage + 1]].g, en: 'Not so fast!', zh: '别想走！' }]); } return; }
    await restoreCrystal(C, z);
  }
  async function restoreCrystal(C, z) {
    const ch = CH[z], E = C.E, nar = (en, zh, x) => Object.assign({ who: tx('st.who.nar'), emo: '💎', en, zh }, x || {});
    await C.talk([
      nar('You got the ' + ch.crystal + ' back!', '你夺回了' + ch.zh + '！'),
      nar('Say the magic words to make it shine again!', '大声念出这句话，让水晶重新亮起来！'),
      { who: '{name}', look: C.plook(), g: E.S.player.gender === 'girl' ? 'f' : 'm', en: ch.say, zh: ch.sayZh, kind: 'speak', target: ch.say },
      nar('The crystal is shining! Everyone remembers the words again!', '水晶亮起来了！大家又想起了这些英语！', { onShow: () => { E.SFX.win(); E.confetti(180); } }),
    ]);
    if (C.flag(chFlag(z))) return;
    C.MG.addItem('superball', 3);
    C.set(chFlag(z));
    E.toast(tx('st.toast.gold', { n: 3 }), 'gold');
    if (z === 12) await echodrakeWakes(C);
    else await C.talk([nar('Now you can challenge the Isle Master!', '现在可以去挑战岛主了！')]);
  }
  // 最后一章：13 座岛的声音一起唤醒回声龙
  async function echodrakeWakes(C) {
    const b = C.map.buildings.G || { door: { x: C.pl.x, y: C.pl.y - 3 } }, nar = (en, zh) => ({ who: tx('st.who.nar'), emo: '🐉', en, zh });
    C.E.SFX.win();
    await C.talk([
      nar('The ground is shaking...', '大地在摇晃……'),
      nar('The voices of thirteen islands woke up Echodrake!', '十三座岛的声音唤醒了回声龙！'),
      prof('{name}! Echodrake wants to see how strong your voice is!', '{name}！回声龙想看看你的声音有多强！'),
    ]);
    if (!legGone(C, 'echodrake') && !C.npc(n => n.mon === 'echodrake')) C.spawn({ mon: 'echodrake', role: 'legend', x: b.door.x, y: b.door.y + 2, face: 'down' });
  }

  // ---------- 挑战馆：点亮三座雕像（回答英语问题），岛主才接受挑战 ----------
  const litN = (C, z) => Object.keys(C.E.S.world.flags).filter(k => k.startsWith('s:g' + z + ':')).length;
  async function statueQuiz(C, f) {
    const z = C.map.z, key = 'g' + z + ':' + f.x + ':' + f.y, w = C.E.W[z], nar = (en, zh, x) => Object.assign({ who: tx('st.who.statue'), emo: '🗿', en, zh }, x || {});
    if (C.flag(key)) { await C.talk([nar('The statue is shining.', '这座雕像已经亮了。')]); return; }
    const sr = C.E.src ? C.E.src(z) : { w: z, d: w }, T = C.E.teach, ak = T ? T.asks(sr.d.dlgs) : [], k = ak.length ? ak[Math.floor(Math.random() * ak.length)] : Math.floor(Math.random() * sr.d.dlgs.length);   // 有几成换成课本正在学的单元
    // 新教学：教过的里还没有一句能单独问的，雕像就念一个教过的词，点出它的意思（和村民送药水一样）；不拿没教过的来问
    const h = T && !ak.length ? C.E.revPick('word', z, new Set(), { soft: true }) : null, it = h ? h.it : sr.d.dlgs[k], m = x => C.E.meanOf(x), q = h ? h.q : { kind: 'dlg', w: sr.w, i: k };
    const opts = (h ? [{ c: true, t: m(it) || it[0] }, ...h.d.words.filter(x => x[0] !== it[0] && (!m(it) || (m(x) && m(x) !== m(it)))).slice(0, 2).map(x => ({ t: m(it) ? m(x) : x[0] }))] : [{ c: true, t: it[1] }, ...it[2].map(t => ({ t }))]).sort(() => Math.random() - .5);
    let ok = false;
    await C.talk([nar(it[0], h ? '' : '雕像在问你问题。选出合适的回答，再大声说出来。', Object.assign({ kind: 'answer', opts, q, pass: () => { ok = true; return []; }, fail: () => [nar('The statue stays dark. Try again!', '雕像没有亮。再试一次吧！')] }, h ? { pickMean: true, ui: T.t('br.pick'), pic: it[2] || null } : null))]);
    if (!ok) return;
    C.set(key);
    const n = litN(C, z);
    C.E.SFX.ok(3);
    // @i18n-content 雕像这页的中文意思（后半句是括号里的条件，测试分不出它还在 nar 的第二个参数里）
    await C.talk([nar('The statue lights up! (' + n + '/4)', '雕像亮起来了！（' + n + '/4）' + (n >= 3 ? '现在可以挑战岛主了！' : '再点亮 ' + (3 - n) + ' 座就能挑战岛主。'))]);
    // @i18n-content-end
  }
  function leaderGate(C, n) {
    const z = C.map.z, b = C.E.W[z].boss;
    const g = n.g || (window.EchoWorld && EchoWorld.leaderG ? EchoWorld.leaderG(z) : 'm'), L = (en, zh) => ({ who: !I18N || I18N.lang() === 'zh' ? b.name : b.en || b.name, emo: b.emoji, g, en, zh }), BS = L;   // BS：台词表（tools/course/lines.js）不看叫 L 的
    if (ISLES[C.map.isle]) {
      if (z >= 1 && !C.flag(chFlag(z)) && !C.E.S.mon.badges[z]) return () => C.talk([L(...(ISLES[C.map.isle].busy || ['Something is wrong on our island. I cannot battle now.', '岛上出事了，我现在没心思对战。'])), BS('Please help the people on the island first!', '请你先去帮帮岛上的人吧！')]);
      return null;
    }
    if (z >= 1 && !C.flag(chFlag(z)) && !C.E.S.mon.badges[z]) return () => C.talk([L('Team Hush took our crystal! I cannot battle now.', '嘘声团偷走了我们的水晶！我现在没心思对战。'), L('Please get it back first!', '请你先把水晶抢回来！')]);
    if (litN(C, z) < 3 && !C.E.S.mon.badges[z]) return () => C.talk([L('Welcome to my Challenge Hall!', '欢迎来到我的挑战馆！'), L('Light up three statues first. Answer their questions in English!', '先点亮三座雕像：用英语回答它们的问题！')]);
    return null;
  }

  // ---------- 对手：在第 4、8、11 条路上再来比 ----------
  const RIVAL_AT = { r3: 2, r7: 3, r10: 4 };
  async function rivalAgain(C, k) {
    const MG = C.MG, R = C.rivalInfo(), pl = C.pl, z = C.map.z;
    const r = C.spawn({ look: R.look, name: R.name, g: R.g, x: pl.x, y: pl.y - 5, face: 'down' });
    await C.alert(r);
    await C.walk(r, 'down', 4, 160);
    C.faceEach(r);
    const say = (en, zh) => ({ who: R.name, look: R.look, g: R.g, en, zh });
    const lines = {
      2: [["{name}! I got a new badge too. Let's battle again!", '{name}！我也拿到新徽章了，再比一场吧！']],
      3: [['Team Hush is everywhere. We must get stronger!', '到处都是嘘声团，我们得变得更强！'], ['Show me your best!', '拿出你最强的本事吧！']],
      4: [['This is our last battle before the English Cup!', '这是英语冠军赛之前我们最后一场对战了！'], ["I won't lose this time!", '这次我可不会输！']],
    }[k];
    await C.talk(lines.map(([en, zh]) => say(en, zh)));
    const lead = MG.leadSpecies(), mine = lead ? lead.type : 'fire';
    const star = MG.STARTERS.find(id => MG.STRONG[MG.species(id).type].includes(mine)) || MG.STARTERS[0];
    const lv = MG.zoneLv(z) + 2;
    const foes = MG.teamOf(['normal', 'flying', 'spark', 'bug', 'rock'], k - 1, lv - 1, 'rival' + k).concat([MG.newMon(MG.grown(star, lv + 1), lv + 1)]);
    const res = await C.battle('trainer', { foes, trainer: { name: R.name, img: C.portrait(R.look) }, noWhiteout: true });
    if (res === 'lose') { MG.healAll(); await C.talk([say("I won! But you're getting stronger. Let me heal your team.", '我赢了！不过你越来越强了。我帮你的队伍恢复一下。')]); }
    else await C.talk([say('You beat me again! See you at the next island!', '又输给你了！下个岛见！')]);
    C.set('rival' + k);
    await C.walk(r, 'up', 6, 140);
    C.remove(r);
  }

  // 对手的队伍：克制你的初始怪兽 + 几只别的；k 越大越强
  function rivalTeam(C, k, lv) {
    const MG = C.MG, lead = MG.leadSpecies(), mine = lead ? lead.type : 'fire';
    const star = MG.STARTERS.find(id => MG.STRONG[MG.species(id).type].includes(mine)) || MG.STARTERS[0];
    return MG.teamOf(['normal', 'flying', 'spark', 'bug', 'rock', 'water', 'psychic'], Math.min(5, k - 1), lv - 1, 'rival' + k).concat([MG.newMon(MG.grown(star, lv + 1), lv + 1)]);
  }
  async function rivalFight(C, k, lv) {
    const R = C.rivalInfo(), say = (en, zh) => ({ who: R.name, look: R.look, g: R.g, en, zh });
    const res = await C.battle('trainer', { foes: rivalTeam(C, k, lv || C.MG.zoneLv(C.map.z) + 2), trainer: { name: R.name, img: C.portrait(R.look) }, noWhiteout: true });
    if (res === 'lose') { C.MG.healAll(); await C.talk([say("I won! But you're getting stronger. Let me heal your team.", '我赢了！不过你越来越强了。我帮你的队伍恢复一下。')]); }
    return res;
  }
  // 和嘘声团打一场（key：grunt / gruntF / whisper / rumble / mute）
  async function hushFight(C, n, key, o) {
    o = o || {};
    const h = HUSH[key], MG = C.MG, z = C.map.z, look = n && n.look ? (typeof n.look === 'string' ? P.LOOKS[n.look] || P.LOOKS[h.look] : n.look) : P.LOOKS[h.look];
    if (n) C.faceEach(n);
    const H = (en, zh) => ({ who: h.name, look, g: h.g, en, zh });
    await C.talk((o.lines || h.lines).map(([en, zh]) => H(en, zh)));
    const lv = MG.zoneLv(z) + (o.lv != null ? o.lv : key === 'mute' ? 6 : key === 'grunt' || key === 'gruntF' ? 1 : 3);
    const res = await C.battle('trainer', { foes: MG.teamOf(o.types || ['poison', 'dark'], o.n || h.n, lv, 'hush' + C.map.id + key + (n ? n.id : '')), trainer: { name: h.name, img: C.portrait(look) } });
    if (res === 'win' && o.win !== false) await C.talk([H(...(o.win || ['Shh... You win this time!', '嘘……这次算你赢！']))]);
    return res;
  }
  // 说话的人：S = sayer('Kai', 'kai', 'm')；S('Hi!', '你好！')
  const sayer = (who, look, g) => (en, zh, x) => Object.assign({ who, look: typeof look === 'string' ? P.LOOKS[look] : look, g: g || 'm', en, zh }, x || {});
  const me = C => (en, zh, x) => Object.assign({ who: '{name}', look: C.plook(), g: C.E.S.player && C.E.S.player.gender === 'girl' ? 'f' : 'm', en, zh }, x || {});
  // 让玩家大声说一句
  // @i18n-content 说话任务页没给中文意思时的那一句（页面的 zh：中文界面显示，英语界面不显示，下面的说话任务本身有界面文字）
  const speak = (C, target, zh, x) => Object.assign(me(C)(target, zh || '大声说出来！'), { kind: 'speak', target }, x || {});
  // @i18n-content-end
  // 听一句话，选出正确的回答再说出来（right：正确回答；wrong：错的选项）
  const ask = (S, en, zh, right, wrong, x) => S(en, zh, Object.assign({ kind: 'answer', opts: [{ c: true, t: right }].concat(wrong.map(t => ({ t }))).sort(() => Math.random() - .5) }, x || {}));

  // ---------- 英语冠军赛：四位擂主 + 冠军 ----------
  const LEAGUE = {
    1: { name: 'Master Sage', look: 'master1', g: 'm', types: ['steel', 'rock'], rule: 'words', ruleLines: [['In my room, every word is strong. Your small moves hit harder!', '在我的房间里，每个词都很有力量。你的小招伤害 ×1.5！']], lines: [['I am Sage, the master of words.', '我是智者，词语大师。'], ['Every word has power. Show me yours!', '每个词都有力量。让我看看你的！']] },
    2: { name: 'Master Luna', look: 'master2', g: 'f', types: ['ghost', 'dark'], rule: 'listen', ruleLines: [['In the dark, you must listen fast. You have only eight seconds to defend!', '在黑暗里要听得快。防御只有 8 秒！']], lines: [['I am Luna. I love stories in the dark.', '我是露娜，我喜欢在黑暗里讲故事。'], ['Tell me your story with your monsters!', '用你的怪兽告诉我你的故事吧！']] },
    3: { name: 'Master Frost', look: 'master3', g: 'f', types: ['ice', 'water'], rule: 'clear', ruleLines: [['Clear words hit hard. Unclear words are weak!', '说得清楚，招式就强；说得含糊，招式就弱（很准 ×1.6，一般 ×0.8）！']], lines: [['I am Frost. My English is cool and clear.', '我是冰霜，我的英语又酷又清楚。'], ['Can you speak clearly in the cold?', '你在寒冷里也能说得清楚吗？']] },
    4: { name: 'Master Talon', look: 'master4', g: 'm', types: ['dragon', 'fire'], rule: 'talk', ruleLines: [["Let's talk with our biggest moves! You start with full energy!", '让我们用最强的招式对话吧！你一上场就有 3 格能量！']], lines: [['I am Talon, the last master.', '我是利爪，最后一位擂主。'], ['Only the bravest speakers can pass!', '只有最勇敢的说话者才能通过！']] },
    5: { name: 'Champion Aria', look: 'champion', g: 'f', types: ['water', 'flying', 'psychic', 'dragon'], rotate: ['words', 'listen', 'clear', 'talk', 'words'], ruleLines: [['Each of my monsters brings a different rule. Watch the top of the screen!', '我的每只怪兽都带着不同的规则。注意看屏幕上方的提示！']], lines: [['Welcome, {name}. I am Aria, the English Champion.', '欢迎你，{name}。我是英语冠军阿丽娅。'], ['You came all the way from Hello Island.', '你从你好岛一路走到了这里。'], ['Now, show me everything you have learned!', '现在，让我看看你学到的一切吧！']] },
  };
  async function leagueBattle(C, n) {
    const k = C.map.room, L = LEAGUE[k], MG = C.MG, look = P.LOOKS[L.look];
    C.faceEach(n);
    const S = (en, zh) => ({ who: L.name, look, g: L.g, en, zh });
    await C.talk(L.lines.concat(L.ruleLines || []).map(([en, zh]) => S(en, zh)));
    const lv = MG.zoneLv(12) + 4 + (+k) * 2;
    const rules = L.rotate ? { rotate: L.rotate } : L.rule ? { kind: L.rule } : null;
    const res = await C.battle('trainer', { foes: MG.teamOf(L.types, k === '5' ? 5 : 3, lv, 'league' + k), trainer: { name: L.name, img: C.portrait(look) }, rules });
    if (res !== 'win') return;
    C.set('lg' + k);
    if (k !== '5') { await C.talk([S('You are strong. The next room is waiting for you.', '你很强。下一个房间在等你。')]); C.remove(n); return; }
    await C.talk([S('Amazing! You are the new English Champion!', '太棒了！你就是新的英语冠军！')]);
    await hallOfFame(C);
  }
  async function hallOfFame(C) {
    const E = C.E, MG = C.MG, sc = C.scene(), team = E.S.mon.team.map(u => E.S.mon.box.find(m => m.uid === u)).filter(Boolean);
    sc.className = 'w-scene fame'; sc.hidden = false;
    const loc = (I18N && (I18N.LANGS.find(l => l.id === I18N.lang()) || {}).html) || 'zh-CN';   // 日期按界面语言写
    sc.innerHTML = '<div class="fame-in"><h2>' + hx('st.fame.title', { w: uiW('Honor Wall') }) + '</h2><p class="fame-name">' + E.esc(C.pname()) + '</p><div class="fame-team">' +
      team.map(m => { const s = MG.species(m.sp); return '<span class="fame-mon">' + Cartoon.monster(s) + '<b>' + (E.lang ? E.termHTML('monster', s.en) : s.en) + '</b><small>Lv ' + m.lv + '</small></span>'; }).join('') + '</div><p>' + hx('st.fame.line', { date: new Date().toLocaleDateString(loc) }) + '</p></div>';
    E.SFX.win(); E.confetti(300);
    // 金币在记旗标以前加：C.set 当场存档，两样一起存进去，不会只存了一半；已经是冠军的不再给
    const first = !C.flag('champion');
    if (first) E.S.coins += 500;
    C.set('champion'); E.renderTop();
    await C.wait(600);
    await C.talk([
      { who: tx('st.who.nar'), emo: '🏆', en: 'Congratulations, {name}! You are the Champion!', zh: '恭喜你，{name}！你成为了英语冠军！' },
      { who: tx('st.who.nar'), emo: '🏆', en: 'Your monsters and your English made it happen.', zh: '是你的怪兽和你的英语一起做到的。' },
      prof('Wonderful, {name}! You went to all thirteen islands!', '太棒了，{name}！十三座岛，你都走完了！'),
      prof('Now go home and rest.', '回家好好休息吧。'),
    ]);
    sc.classList.add('out'); await C.wait(700); sc.hidden = true; sc.className = 'w-scene'; sc.innerHTML = '';
    if (first) E.toast(tx('st.toast.coins', { n: 500 }), 'gold');
    // 打通以后还有事做：岛主重赛（更强、题目换成最近学的课本单元）、传说的线索
    await C.talk([
      prof('Oh, and one more thing! The Isle Masters want to battle you again.', '对了，还有一件事！各岛的岛主都想再和你比一场。'),
      prof('They are much stronger now. And they will ask about your new English lessons!', '他们变得更强了，还会考你课本里最近学的英语！'),
      prof('Some legendary monsters are watching you, too. Keep learning every day!', '还有几只传说中的怪兽在悄悄看着你。每天都要坚持学习哦！'),
    ]);
  }

  // ---------- 各岛的剧情（isles/*.js 用 EchoStory.isle(z, hooks) 登记） ----------
  const ISLES = {};
  const isleHook = (hook, C, arg) => { const h = ISLES[C.map.isle]; return h && h[hook] ? h[hook](C, arg) : null; };
  const legacy = C => !ISLES[C.map.isle];
  // 神兽岛（legend.js）：传闻、小白船、谜题。先问它，它说没有再往下走；calm 是神兽岛自己的地图（没有野怪，也没有别的岛的剧情）
  const legHook = (hook, C, arg) => (window.EchoLegend ? EchoLegend.story(hook, C, arg) : null);
  const calm = C => !!(C.map.def && C.map.def.calm);
  // 欠着的水晶（2026-12-20，测试员卡死在涂鸦森林）：团员都打赢了，「水晶重新亮起来」那几页（还要念一句咒语）没走完就点了 ✕、来电话、App 被系统关掉——
  // 打赢的旗标已经记了，团员不再出来，章节旗标 ch<z> 却没写上：岛主不肯对战、守卫不让路，再也过不去。
  // 各岛的 owed(C) 说「团员是不是都打赢了」；下次进任何一张地图，先把水晶这一段补完，再演这张地图自己的剧情。
  // 新写的岛：打赢的旗标在 restoreCrystal 前面写的，都要给 owed（tests/owed.test.js 一座一座查）
  const owedCrystal = C => Object.keys(ISLES).map(Number).find(z => ISLES[z].owed && CH[z] && !C.flag(chFlag(z)) && !C.E.S.mon.badges[z] && ISLES[z].owed(C));
  // 欠着的光荣榜（2026-12-25）也一样：打赢冠军记了 lg5，那句话没点完就退出，champion 没写上，冠军也不肯再打——下次进任何一张地图先补光荣榜
  const owedFame = C => !!(C.flag('lg5') && !C.flag('champion'));

  // ---------- 现在该去哪、做什么（大地图顶上的 📍、冒险菜单、首页「继续冒险」下面、进地图时的提示）----------
  // 只看徽章、去过的岛和剧情旗标，不看当前地图（首页也能用）。返回 { zh, z }：一句中文目标，带上关键的英文
  const LEADER_EN = ['Captain Polly', 'Crabby', 'Granny Turtle', 'Principal Owl', 'Doctor Octo', 'Flo', 'Rooster Rex', 'Puffy', 'Croc', 'Sharky', 'Coach Seal', 'Whaley', 'the Memory Dragon'];
  // 别的课：提示里引着的英语原句、夹着的英文名字换成这门课的（game.js 的 hintTx，ENGINE.md §5）；英语课就是 tx，一个字不变
  // 英文任务保留英文人名，初学者还读不出汉字和假名。
  const englishGoal = () => I18N && I18N.lang() === 'en' && window.EchoTeach && EchoTeach.on;
  const ot = (k, p) => (!englishGoal() && window.EchoGame && EchoGame.hintTx ? EchoGame.hintTx(k, p) : tx(k, p));
  // 人名（岛主、对手）这门课怎么写（名字牌那份 terms.person；英语课 / 没翻：英文）
  const nameC = en => (!englishGoal() && window.EchoGame && EchoGame.personOf ? EchoGame.personOf(en) : en);
  const GYM_HOW = z => ot('st.gym.' + z);   // 第 z 座岛挑战馆的机关怎么玩（字表 st.gym.0–12）
  const HM_OK = (C, k) => C.MG.itemCount('hm_' + k) > 0;
  // 去第 z 座岛的路（还没去过那座岛时）：有回声贝的走 st.go.z，没有的先去拿（st.go.z.get）
  const goHm = (C, z, k) => ot('st.go.' + z + (HM_OK(C, k) ? '' : '.get'));
  const TRAVEL = {
    1: C => ot('st.go.1') + (C.flag('rival1') ? '' : ot('st.go.1.rival')),
    2: () => ot('st.go.2'),
    3: C => goHm(C, 3, 'cut'),
    4: C => goHm(C, 4, 'smash'),
    5: () => ot('st.go.5'),
    6: C => goHm(C, 6, 'strength'),
    7: () => ot('st.go.7'),
    8: C => goHm(C, 8, 'surf'),
    9: () => ot('st.go.9'),
    10: C => goHm(C, 10, 'dive'),
    11: () => ot('st.go.11'),
    12: C => goHm(C, 12, 'falls'),
  };
  // 各岛的剧情还没做完时：下一步做什么（做完了返回 null）
  const n3 = (C, ks) => ks.filter(k => C.flag(k)).length;
  // 字表里的一步（st.step.<岛>.<名字>）、「在某某岛走走看看」
  let stepK = '';   // 刚拼的是哪一步（objective 拿它去 WHERE 里查地点）
  const step = (z, k, p) => { stepK = z + '.' + k; return ot('st.step.' + z + '.' + k, p); };
  const lookAround = z => { stepK = 'look'; return ot('st.step.look', { isle: ot('st.isle.' + z) }); };
  const STEPS = {
    0: C => !C.flag('mom') ? step(0, 'mom') : !C.flag('starter') ? step(0, 'prof') : null,
    1: C => C.flag('ch1') ? null : !C.flag('z1intro') ? lookAround(1) : step(1, 'hush', { n: n3(C, ['z1h0', 'z1h1']) }),
    2: C => {
      if (C.flag('ch2')) return null;
      if (!C.flag('f2call')) return lookAround(2);
      if (!C.flag('f2tim')) return step(2, 'well');
      const left = [['f2mom', 'mom'], ['f2dad', 'dad'], ['f2gran', 'gran']].filter(([k]) => !C.flag(k)).map(q => step(2, q[1]));
      return left.length ? step(2, 'fam', { left: left.join(tx('st.sep')) }) : step(2, 'field');
    },
    3: C => C.flag('ch3') ? null : !C.flag('f3in') ? lookAround(3)
      : !C.flag('f3note') ? step(3, 'note')
        : !C.flag('f3lib') ? step(3, 'lib')
          : !C.flag('f3lab') ? step(3, 'lab')
            : !C.flag('f3grunt') ? step(3, 'grunt')
              : !C.flag('f3c5') ? step(3, 'c5') : step(3, 'go'),
    4: C => C.flag('ch4') ? null : !C.flag('f4in') ? lookAround(4)
      : !C.flag('f4books') ? step(4, 'books') : step(4, 'hush'),
    5: C => {
      if (C.flag('ch5')) return null;
      if (!C.flag('c5intro')) return lookAround(5);
      const n = n3(C, ['c5club_music', 'c5club_dance', 'c5club_art']);
      return n < 3 ? step(5, 'clubs', { n }) : step(5, 'show');
    },
    6: C => {
      if (C.flag('ch6')) return null;
      if (!C.flag('c6call')) return lookAround(6);
      if (!C.flag('c6grunt')) return step(6, 'tower');
      const n = n3(C, ['c6ask_baker', 'c6ask_student', 'c6ask_mayor']);
      return n < 3 ? step(6, 'ask', { n }) : step(6, 'tock');
    },
    7: C => {
      if (C.flag('ch7') && C.flag('rival3')) return null;
      if (!C.flag('c7intro')) return lookAround(7);
      const n = n3(C, ['c7cal_granny', 'c7cal_amy', 'c7cal_baker7']);
      return n < 3 ? step(7, 'ask', { n }) : step(7, 'party');
    },
    8: C => C.flag('ch8') ? null : !C.flag('a8in') ? lookAround(8)
      : !C.flag('a8find') ? step(8, 'park')
        : !C.flag('a8cloud') ? step(8, 'jungle')
          : !C.flag('a8bush') ? step(8, 'bush') : step(8, 'base'),
    9: C => {
      if (C.flag('ch9')) return null;
      if (!C.flag('a9in')) return lookAround(9);
      if (!C.flag('a9spyq')) return step(9, 'rules', { n: n3(C, ['a9r1', 'a9r2', 'a9r3']) });
      return step(9, 'spy');
    },
    10: C => C.flag('ch10') ? null : !C.flag('a10mom') ? lookAround(10)
      : !C.flag('rival4') ? step(10, 'rival') : step(10, 'market', { n: n3(C, ['a10h1', 'a10h2']) }),
    11: C => C.flag('ch11') ? null : !C.flag('w11in') ? lookAround(11)
      : !C.flag('w11fc') ? step(11, 'skye')
        : !C.flag('w11door') ? step(11, 'door') : step(11, 'tower'),
    12: C => C.flag('ch12') ? null : !C.flag('rival5') ? step(12, 'fog')
      : !C.flag('m12orion') ? step(12, 'orion') : step(12, 'temple'),
  };
  // ---------- 这一步在哪（指路用，guide.js；2026-12-17）：{ map, npc?, x?, y? } ----------
  // npc：地图上这个人的 id（好几个 = 哪个近去哪个；剧情里临时放的人也行，人还没出来时用后面的 x, y）。
  // 要自己找、自己想的那几步（找家人、交贴纸、看脚印、读石板……）只写到哪张图，不指到人：VAGUE 里列着，改的时候别给它们加 npc
  const GATE = (C, map, i) => !!(C.flags && C.flags()['gate:' + map + ':' + i]);
  const WHERE = {
    '0.mom': { map: 'i0H', npc: '1' }, '0.prof': { map: 't0' },
    '1.hush': { map: 'f1', npc: ['wh0', 'wh1'] },
    '2.well': { map: 't2', npc: 'tim' }, '2.fam': { map: 't2' }, '2.field': { map: 't2', npc: 'crow' },
    '3.note': { map: 'i3A' }, '3.lib': { map: 'i3A', npc: 'amy' }, '3.lab': { map: 'i3A', npc: 'libr' },
    '3.grunt': { map: 'i3A2', npc: 'g3', x: 13, y: 2 }, '3.c5': { map: 'i3A2', npc: 'sam' }, '3.go': { map: 'i3A2', npc: 'wh3', x: 3, y: 2 },
    '4.books': { map: 'i4A', npc: 'octo' }, '4.hush': { map: 't4', npc: ['g4a', 'g4b'] },
    '5.clubs': { map: 't5' }, '5.show': { map: 'i5A' },
    '6.tower': { map: 'i6A' }, '6.ask': { map: 't6' }, '6.tock': { map: 'i6A', npc: 'keeper' },
    '7.ask': { map: 't7' }, '7.party': { map: 'i7A' },
    '8.park': { map: 't8' }, '8.jungle': { map: 'j8' }, '8.bush': { map: 'j8' },
    '8.base': C => (C.flag('a8pw') ? { map: 'h8b', npc: 'whisper' } : { map: 'h8a' }),   // 口令要自己偷听
    '9.rules': { map: 't9' }, '9.spy': { map: 't9', x: 18, y: 21 },   // 喷泉；三个人里哪个是他，自己认
    '10.rival': { map: 't10', npc: 'rival', x: 18, y: 26 }, '10.market': { map: 't10', npc: ['h10a', 'h10b'] },
    '11.skye': { map: 'i11W', npc: 'skye' }, '11.door': { map: 't11', npc: 'hush11' },
    '11.tower': C => (GATE(C, 'd11a', 0) ? { map: 'd11b', npc: ['whisper', 'rumble'] } : { map: 'd11a' }),   // 1 楼的冰面自己滑
    '12.fog': { map: 't12' }, '12.orion': { map: 't12', npc: 'orion' },
    '12.temple': C => (GATE(C, 'd12a', 0) ? { map: 'd12b', npc: 'mute' } : { map: 'd12a' }),   // 石板、记忆之门自己答
  };
  const VAGUE = ['look', '0.prof', '2.fam', '3.note', '5.clubs', '5.show', '6.tower', '6.ask', '7.ask', '7.party', '8.park', '8.jungle', '8.bush', '9.rules', '12.fog', 'champ'];
  // 去第 z 座岛（还没去过）：要先拿回声贝的，去找给它的那个人；别的就是那座岛的小镇
  const GIVER = { 3: ['cut', 'i2A', ['doc', 'doc0']], 4: ['smash', 't3', ['miner', 'miner0']], 6: ['strength', 't5', '7'], 8: ['surf', 't7', '5'], 10: ['dive', 't9', 'orion2'], 12: ['falls', 'i11W', 'skye'] };
  const goWhere = (C, z) => { const g = GIVER[z]; return g && !HM_OK(C, g[0]) ? { map: g[1], npc: g[2] } : { map: 't' + z }; };
  // 冠军赛的四位擂主和冠军：字表 st.master.<k>（名字）、st.master.<k>.role（擂主管什么）
  // 返回 { zh, z }：zh 是老名字（首页、HUD、冒险菜单都读它），现在放的是界面语言的那句；text 是同一句。
  // 知道在哪的另带 { key, map, npc, x, y } 或 { role }（指路用，见 WHERE）：key 是哪一步，没有 map / role = 不知道去哪（指路什么都不画）
  function objective(C) {
    const E = C.E, S = E.S, b = (S.mon && S.mon.badges) || {}, vis = (S.world && S.world.visited) || {};
    const out = (zh, z, key, at) => { const s = zh.split('{rival}').join(nameC(C.rivalInfo().name)); return Object.assign({ zh: s, text: s, z, key }, at); };
    if (S.mon && S.mon.box && S.mon.box.length && C.MG.anyAlive && !C.MG.anyAlive()) return out(ot('st.obj.tired'), -1, 'tired', { role: 'nurse' });
    let z = 0; while (z < E.W.length && b[z]) z++;
    if (z >= E.W.length) {
      if (C.flag('champion')) return out(ot('st.obj.champ'), 13, 'champ');
      const k = [1, 2, 3, 4, 5].find(i => !C.flag('lg' + i)) || 5;
      if (k === 1 && !C.flag('kai_final')) return out(ot('st.obj.brave'), 13, 'brave', { map: 'v3', npc: 'kai' });
      return out(k < 5 ? ot('st.obj.master', { k, name: ot('st.master.' + k), role: ot('st.master.' + k + '.role') }) : ot('st.obj.final', { name: ot('st.master.5') }), 13, 'master.' + k, { map: 'i12' + k, npc: '1' });
    }
    if (z > 0 && !vis[z]) return out(TRAVEL[z](C), z, 'go.' + z, goWhere(C, z));
    const st = STEPS[z] && STEPS[z](C), w = st && (stepK === 'look' ? { map: 't' + z } : WHERE[stepK]);
    if (st) return out(st, z, stepK, typeof w === 'function' ? w(C) : w);
    if (!z && E.teach && C.map && C.map.id === 't0' && S.world && S.world.flags && S.world.flags.teRoute) {
      return out(E.teach.t('e.play', { place: EchoWorld.teach.place('r0') }), z, 'route', { map: 'r0' });
    }
    const g = C.gymNeed ? C.gymNeed(z) : { ok: true };
    // 岛主的名字：中文界面是「鹦鹉船长 Captain Polly」，别的语言只写英文名（别的课：英文名换成这门课的写法；中文课和中文名一样就写一个）
    const lw = nameC(LEADER_EN[z]), zw = lw === E.W[z].boss.name ? lw : E.W[z].boss.name + ' ' + lw;
    const who = I18N ? I18N.label({ zh: zw, en: lw }) : zw;
    // go：点「📍 现在要做」能直接去的地方（2026-11-20）——'unit' 是闯关练习里那个课本单元（wi），离开大地图去学
    // 新教学（TEACH.md §11）：还差哪一节 → { go: 'teach', lesson }，点了离开大地图去上那一节；还没有内容的岛（probe）照平常去找岛主
    if (!g.ok && E.teach && !g.probe) return Object.assign(out(E.teach.objective(g, who), z, 'study'), { go: 'teach', lesson: g.lesson });
    if (!g.ok && !(E.teach && g.probe)) return Object.assign(out(ot('st.obj.study', { who, unit: g.unitLabel, done: g.done, need: g.need }), z, 'study'), g.wi >= 0 ? { go: 'unit', wi: g.wi } : {});
    return out(ot('st.obj.gym', { who, how: GYM_HOW(z) }), z, 'gym.' + z, { map: 'i' + z + 'G', role: 'leader' });
  }

  // ---------- 传说的线索：四只神兽是学习的里程碑（七上全过、聊天完成 30 次、连续打卡 30 天、不看字说对 300 句）----------
  // 达成以后，下次走到户外（小镇、道路）时它会飞来找你；打倒了明天再来，收服了才算数。进度存在 world.mile
  // 聊天目标次数读 dayLog().talk（每日任务「和岛民聊天」完成时 +1），不看字说对读 dayLog().recall（凭记忆说对一句 +1）
  function mile(C) {
    const E = C.E, S = E.S, ws = S.world;
    const m = ws.mile = Object.assign({ upto: '', talk: 0, recall: 0, streak: 0 }, ws.mile || {});
    const today = E.dayStr ? E.dayStr() : '', log = S.log || {};
    // 过去的日子（今天以前、还没算过的）累加进总数：日志只留 45 天，加进来以后就不怕被删
    Object.keys(log).sort().forEach(d => { if (d > m.upto && d < today) { m.talk += log[d].talk || 0; m.recall += log[d].recall || 0; m.upto = d; } });
    m.streak = Math.max(m.streak || 0, S.streak || 0);
    const L = log[today] || {};
    return { talk: m.talk + (L.talk || 0), recall: m.recall + (L.recall || 0), streak: m.streak };
  }
  const bookBoss = (C, bi) => { const E = C.E, NB = E.W.length; return (E.WX || []).slice(NB).filter((u, i) => u.bi === bi && (E.S.stars[(NB + i) + '-6'] || 0) > 0).length; };
  const orionS = sayer('Orion', 'orion', 'm');
  // @i18n-content 打来电话这页的中文意思（打电话的人的中文名在括号里的条件中，测试分不出它还在 nar 的第二个参数里）
  const call = who => nar('Ring, ring! ' + who + ' is calling!', '📞 叮铃铃！' + (who === 'Orion' ? '导师欧瑞' : '回声博士') + '打来电话！');
  // @i18n-content-end
  // id：这个里程碑自己的旗标（ml:id、mlday:id、mlseen:id）；mon：飞来的神兽；old：老存档里这个里程碑用的旗标（leg:old 已经有了就算收服过）
  const MILES = [
    { id: 'book', mon: 'wishstar', old: 'frostwing', icon: '🐢', get task() { return tx('st.mile.book'); }, need: 8, have: C => bookBoss(C, 0),
      call: () => [call('Professor Echo'), prof('{name}! You beat all eight units of your first English book!', '{name}！七年级上册 8 个单元的 BOSS，你全都打败了！'), prof('A little clockwork turtle heard about you. It is called Keyturtle.', '一只小发条龟听说了你，它叫发条龟。'), prof('Its key turned once for every lesson you finished. Now it is awake!', '你每学完一课，它背上的钥匙就转一圈。现在它醒过来了！')],
      meet: C => [nar('Tick, tock, tick, tock... Something is walking up to you!', '嘀嗒、嘀嗒……有个小家伙朝你走过来了！'), nar('Keyturtle is here, and its key is turning!', '发条龟来了，背上的钥匙还在转！'), speak(C, 'Keyturtle, I am ready!', '对发条龟大声说：我准备好了！')] },
    { id: 'chat', mon: 'skyecho', old: 'stormwing', icon: '🔊', get task() { return tx('st.mile.chat'); }, need: 30, have: C => mile(C).talk,
      call: () => [call('Professor Echo'), prof('{name}! You finished thirty chats with the islanders in English!', '{name}！你已经用英语和岛民聊天、完成了 30 次目标！'), prof('Your voice is loud and clear now. Skyecho heard it!', '你的声音现在又响亮又清楚，天响听见了！')],
      meet: C => [nar('Hello... hello... hello... Your words are coming back from the sky!', '你好……你好……你好……你说过的话从天上传回来了！'), nar('Skyecho came down to see you!', '天响飞下来找你了！'), speak(C, "Skyecho, let's battle!", '对天响大声说：我们来对战吧！')] },
    { id: 'streak', mon: 'timesprout', old: 'blazewing', icon: '🌱', get task() { return tx('st.mile.streak'); }, need: 30, have: C => mile(C).streak,
      call: () => [call('Professor Echo'), prof('{name}! You came back and learned for thirty days in a row!', '{name}！你已经连续打卡 30 天了！'), prof('You grew a little every day, like a small tree. Daysprout saw it!', '你每天都长大一点点，就像一棵小树。天天芽看见了！')],
      meet: C => [nar('The leaves are singing... A little green friend is here!', '树叶在唱歌……一个绿色的小家伙来了！'), nar('Daysprout is looking at you!', '天天芽正看着你！'), speak(C, 'Daysprout, I never give up!', '对天天芽大声说：我永不放弃！')] },
    { id: 'recall', mon: 'lullaby', old: 'lullaby', icon: '🌙', get task() { return tx('st.mile.recall'); }, need: 300, have: C => mile(C).recall,
      call: () => [call('Orion'), orionS('{name}, I heard you can say three hundred sentences without looking!', '{name}，听说你已经不看字说对了 300 句英语！'), orionS('Lullaby is a shy monster. It only visits people with English in their hearts.', '摇篮灵是只害羞的怪兽，只会去找心里装满英语的人。')],
      meet: C => [nar('You hear a soft song... La, la, la...', '你听见一首轻轻的歌……啦，啦，啦……'), nar('Lullaby is here!', '摇篮灵来了！'), speak(C, 'Hello, Lullaby. Nice to meet you!', '对摇篮灵说：你好，很高兴认识你！')] },
  ];
  // 收服过了：新旗标 ml:id，或者老存档里的 leg:old
  // 新教学（TEACH.md §6.1）：盖了 5 个章、聊过 30 次（哪种都算）、来过 60 天（不用连着）、能说的满 100 个；数从 E.teach.legend 来
  const TQ = C => C.E.teach;
  // 新教学：条件换了（§6.1：盖章、聊过、来过几天不用连着、能说的），博士打来的电话照新条件、用学的人自己的语言说；
  // 老的那几句（「七年级上册 8 个单元」「连续打卡 30 天」「300 句」）对新教学的人不对，也不说「连续」（§3.1）
  const teachCall = (C, q) => {
    const T = TQ(C), sp = C.MG.species(q.mon) || { en: q.mon }, who = (window.EchoTeach && EchoTeach.name && EchoTeach.name('echo')) || 'Professor Echo';
    const mon = C.E.termOf ? C.E.termOf('monster', sp.en) : sp.en;
    return [{ who: tx('st.who.nar'), emo: '📞', en: '', zh: '', ui: T.t('br.lg.ring', { who }), zhKeep: true },
      prof('', '', { ui: T.t('br.lg.call', { task: taskOf(C, q), mon }), zhKeep: true })];
  };
  const needOf = (C, m) => (TQ(C) ? TQ(C).LEGEND[m.id] : m.need);
  const haveOf = (C, m) => (TQ(C) ? TQ(C).legend(m.id, m.id === 'chat' ? mile(C).talk : 0) : m.have(C));
  const taskOf = (C, m) => (TQ(C) ? TQ(C).legendTask(m.id) : m.task);
  const mileCaught = (C, q) => C.flag('ml:' + q.id) || (q.old && C.flag('leg:' + q.old));
  function legendClues(C) {
    const today = C.E.dayStr ? C.E.dayStr() : '';
    return MILES.map(m => {
      const sp = C.MG.species(m.mon) || { en: m.mon, zh: m.mon }, need = needOf(C, m), have = Math.min(need, haveOf(C, m) || 0);
      return { id: m.id, mon: m.mon, icon: m.icon, en: sp.en, zh: sp.zh, task: taskOf(C, m), have, need, done: have >= need, caught: !!mileCaught(C, m), back: C.E.S.world.flags['s:mlday:' + m.id] === today };
    });
  }
  // 主角旁边能站的一格（神兽落在这里）
  function spotNear(C) {
    const M = C.map, W = (window.EchoMaps && EchoMaps.WALK) || '.,=F';
    const ok = (x, y) => x > 0 && y > 0 && x < M.W - 1 && y < M.H - 1 && W.includes(C.tile(x, y)) && C.tile(x, y) !== 'I' && !M.npcs.some(n => n.x === x && n.y === y) && !(M.warps || []).some(w => w.x === x && w.y === y) && !(x === C.fl.x && y === C.fl.y) && !(x === C.pl.x && y === C.pl.y);
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[C.pl.dir] || [0, -1];
    const tries = [[d[0], d[1]], [0, -1], [1, 0], [-1, 0], [0, 1], [d[0] * 2, d[1] * 2], [1, -1], [-1, -1], [1, 1], [-1, 1]];
    for (const [dx, dy] of tries) if (ok(C.pl.x + dx, C.pl.y + dy)) return { x: C.pl.x + dx, y: C.pl.y + dy };
    return null;
  }
  // 进户外地图时：有达成了、还没收服、今天没被打跑的神兽，就飞过来
  function mileReady(C) {
    const m = C.map;
    if (!C.flag('starter') || (m.kind !== 'town' && m.kind !== 'route') || C.pl.surf || !C.MG.anyAlive() || C.npc(n => n.role === 'mlegend')) return null;
    const today = C.E.dayStr ? C.E.dayStr() : '';
    return MILES.find(q => !mileCaught(C, q) && C.E.S.world.flags['s:mlday:' + q.id] !== today && (haveOf(C, q) || 0) >= needOf(C, q)) || null;
  }
  async function mileAppear(C, q) {
    const at = spotNear(C);
    if (!at) return;
    const first = !C.flag('mlseen:' + q.id), sp = C.MG.species(q.mon);
    if (first) await C.talk(TQ(C) ? teachCall(C, q) : q.call(C));
    const n = C.spawn({ mon: q.mon, role: 'mlegend', x: at.x, y: at.y, face: 'down' });
    C.E.SFX.win();
    await C.alert(n);
    C.faceEach(n);
    C.set('mlseen:' + q.id);
    if (!first) { await C.talk([nar(sp.en + ' is back! It is looking at you.', sp.zh + '又飞回来了！它正看着你。准备好了就对着它按 A。')]); return; }
    await C.talk(q.meet(C));
    await mileMeet(C, n);
  }
  async function mileMeet(C, n) {
    const MG = C.MG, sp = MG.species(n.mon), lv = Math.max(12, MG.zoneLv(Math.min(12, C.badges())) + 6);
    const q = MILES.find(x => x.mon === n.mon) || { id: n.mon };
    await C.talk([nar('The legendary ' + sp.en + ' wants to see your power!', '传说中的' + sp.zh + '想看看你的力量！收服它要多扔几个球哦。')]);
    const res = await C.battle('wild', { foes: [MG.newMon(n.mon, lv)], hab: C.map.hab || 'grass' });
    if (res === 'caught') {
      C.set('ml:' + q.id);
      C.set('leg:' + n.mon);
      C.remove(n);
      await C.talk([nar(sp.en + ' joined your team! Keep learning, and more legends will come.', sp.zh + '加入了你的队伍！继续加油，还会有别的传说怪兽来找你。')]);
    } else if (res === 'win') {
      C.E.S.world.flags['s:mlday:' + q.id] = C.E.dayStr ? C.E.dayStr() : 1;
      C.E.save();
      C.remove(n);
      await C.talk([nar(sp.en + ' flew away. It will come back tomorrow!', sp.zh + '飞走了。明天它还会回来，下次试着收服它吧！')]);
    }
    // 输了 / 逃跑：它还在这里，准备好了再对着它按 A
  }

  // ---------- 公开版的门厅：题目直接用这门课写（isles/*.js 里按语言排好的那几句）----------
  // own：说的就是要学的那句。en / zh 是同一句的英语、中文，下面那行意思照界面语言查（界面语言就是在学的语言：没有这一行）
  // ownHear：只听的那页。不出意思（出了等于把答案写出来），写一句该做什么（k 是字表的键）
  const own = (C, en, zh, x) => Object.assign({ lang: true, own: true, gl: I18N ? I18N.gloss({ en, zh }, (C.E && C.E.course) || 'en') : zh }, x || {});
  const ownHear = (k, x) => Object.assign({ lang: true, own: true, hideEn: true, ui: tx(k) }, x || {});
  // 踩错了、停错了：上一页是那个词，这一页用界面语言说清楚「不是这个，回到起点」（没有要学的话，也没有 🔊）
  const ownWrong = () => ({ who: tx('st.who.nar'), emo: '↩️', en: '', zh: '', lang: true, own: true, plain: true, ui: tx('st.hall.wrong') });
  // 日语、中文的门厅台词的读音。T = { ja: [...], zh: [...] }，一句写成「店の[みせの]|となりです。[となりです]」：| 分词块，[] 里是这一块的读音（整块都是假名的不用写）。
  // 开题以前调一次：登记进条目表（game.js 的 contentAdd），题目、选项、要说的词就都标上读音，打分、手机朗读也照这个读音。西语、英语没有读音，不登记
  const READS = new WeakMap();   // 这次打开的游戏（C.E）→ { 句子: 条目 }
  function readsOf(C) { let m = READS.get(C.E); if (!m) READS.set(C.E, m = new Map()); return m; }
  function readAdd(C, list) {
    const M = readsOf(C), add = list.filter(e => !M.has(e.t));
    if (!add.length) return;
    add.forEach(e => M.set(e.t, e));
    if (C.E.contentAdd) C.E.contentAdd(add);
  }
  const reads = (C, T) => readAdd(C, (T[C.E.course] || []).map(s => {
    const ps = s.split('|').map(p => /^([^[]+)(?:\[([^\]]+)\])?$/.exec(p)), seg = ps.map(p => p[1]);
    return { t: seg.join(''), seg, r: ps.map(p => p[2] || p[1].replace(/[、。？！…]+$/, '')), zh: '', en: '' };
  }));
  // 几句（几个词）连成一句念：中间放 sep、最后放 end。每一句都登记过读音的，连起来的这一句也登记
  function readRow(C, list, sep, end) {
    const es = list.map(t => readsOf(C).get(t)), tail = i => (i < list.length - 1 ? sep : end || ''), t = list.map((w, i) => w + tail(i)).join('');
    if (es.every(Boolean)) readAdd(C, [{ t, seg: es.flatMap((e, i) => e.seg.map((s, k) => (k === e.seg.length - 1 ? s + tail(i) : s))), r: es.flatMap(e => e.r), zh: '', en: '' }]);
    return t;
  }

  // ---------- 对外 ----------
  window.EchoStory = {
    isle(z, hooks) { ISLES[z] = hooks; },
    legGone,
    lib: { P, prof, mom, nar, HUSH, CH, rival1, rivalStand, approach, sayer, me, speak, ask, own, ownHear, ownWrong, reads, readRow, hushFight, rivalFight, rivalTeam, restoreCrystal, echodrakeWakes, legendMeet, leagueBattle, hallOfFame, chFlag },
    // 现在该去哪、做什么：{ zh, z }（z = 下一枚徽章的岛，13 = 冠军赛 / 打通以后，-1 = 先去休息站）
    objective: C => objective(C), WHERE, WHERE_VAGUE: VAGUE,
    // 传说的线索：四只学习里程碑神兽的进度 [{ id, icon, en, zh, task, have, need, done, caught, back }]
    legendClues: C => legendClues(C),
    enter(C, how) {
      // 新教学（公开版，TEACH.md §2.1、§11）：「去用一下」等着大地图打开；还没有伙伴时不演老开场（妈妈、渡轮、通行证），第 1 节的「去用一下」就是开场（teach/errand.js）
      if (C.E.teach && window.TeachErrand) { const te = TeachErrand.enter(C, how); if (te) return te; }
      const id = C.map.id, has = C.MG.leadSpecies();
      // 老存档：已经有怪兽，开场就算看过了；还没起名字的补问一次
      if (has && !C.flag('starter')) {
        ['intro', 'mom', 'starter'].forEach(k => C.set(k));
        const ws = C.E.S.world;
        if (Object.keys(C.E.S.mon.badges).length >= 2 || (ws.visited && ws.visited[2])) C.set('rival1');
      }
      if (has && !(C.E.S.player && C.E.S.player.name)) return () => intro(C, true);
      if (id === 'i0H' && !C.flag('intro')) return () => wakeUp(C);
      if (id === 't0' && C.flag('mom') && !C.flag('starter')) return () => meetProf(C);
      const oz = owedCrystal(C);
      if (oz != null) return async () => { await restoreCrystal(C, oz); const nx = C.flag(chFlag(oz)) && window.EchoStory.enter(C, how); if (nx) await nx(); };
      if (owedFame(C)) return async () => { await hallOfFame(C); const nx = window.EchoStory.enter(C, how); if (nx) await nx(); };
      const lg = legHook('enter', C, how); if (lg) return lg;
      if (calm(C)) return null;   // 神兽岛：这座岛自己的剧情、飞来的神兽都不在这里演
      const ih = isleHook('enter', C, how); if (ih) return ih;
      // 主线：第 2–13 镇的嘘声团（还没做成独立剧情的岛用这套模板）
      if (C.map.kind === 'town' && CH[C.map.z] && C.flag('starter') && legacy(C)) {
        const z = C.map.z;
        if (!C.flag(chFlag(z)) && !C.E.S.mon.badges[z]) {
          if (!C.flag('chint' + z)) return () => chapterIntro(C, z);
          if (!hushAt(C, z)) return () => { spawnHush(C, z); };
        } else if (z === 12 && !legGone(C, 'echodrake') && !C.npc(n => n.mon === 'echodrake')) {
          const b = C.map.buildings.G;
          return () => { C.spawn({ mon: 'echodrake', role: 'legend', x: b.door.x, y: b.door.y + 2, face: 'down' }); };
        }
      }
      const L = legacy(C) && LEGENDS[id];
      if (L && !legGone(C, L[0]) && !C.npc(n => n.mon === L[0])) return () => { C.spawn({ mon: L[0], role: 'legend', x: L[1], y: L[2], face: 'down' }); };
      // 学习里程碑的神兽：别的剧情都没有的时候才飞来
      const ml = mileReady(C);
      if (ml) return () => mileAppear(C, ml);
      return null;
    },
    step(C) {
      const m = C.map, pl = C.pl;
      const rh = window.EchoRideLearn && EchoRideLearn.story('step', C); if (rh) return rh;   // 守卫雨果教骑着跑（ride-learn.js）
      const lg = legHook('step', C); if (lg) return lg;
      if (calm(C)) return null;
      const ih = isleHook('step', C); if (ih) return ih;
      if (!legacy(C)) return null;
      const rk = RIVAL_AT[m.id];
      if (rk && C.flag('starter') && !C.flag('rival' + rk) && C.MG.anyAlive() && (pl.x === 9 || pl.x === 10) && pl.y <= m.H - 7 && pl.y >= 6) return () => rivalAgain(C, rk);
      if (m.id === 'r0' && C.flag('starter') && !C.flag('rival1') && C.MG.anyAlive() && (pl.x === 9 || pl.x === 10) && pl.y <= m.H - 7 && pl.y >= 6) return () => rival1(C);
      return null;
    },
    talk(C, n) {
      const lg = legHook('talk', C, n); if (lg) return lg;
      if (n.role === 'mlegend') return () => mileMeet(C, n);
      if (C.map.id === 'i0H' && n.role === 'house') return () => momTalk(C, n);
      const rh = window.EchoRideLearn && EchoRideLearn.story('talk', C, n); if (rh) return rh;
      const ih = isleHook('talk', C, n); if (ih) return ih;
      if (n.role === 'legend') return () => legendMeet(C, n);
      if (n.role === 'hush') return () => hushBattle(C, n);
      if ((n.role === 'master' || n.role === 'champion') && !C.flag('lg' + C.map.room)) return () => leagueBattle(C, n);
      if (n.role === 'leader') { const g = leaderGate(C, n); if (g) return g; }
      // 拿到第一枚徽章以后，博士送共学耳机
      if (C.map.id === 't0' && n.role === 'talk' && n.id === '1' && C.E.S.mon.badges[0] && !C.flag('expshare')) return () => giveExpShare(C, n);
      return null;
    },
    tile(C, f) {
      const lg = legHook('tile', C, f); if (lg) return lg;
      const ih = calm(C) ? null : isleHook('tile', C, f); if (ih) return ih;
      if (C.map.kind === 'inside' && C.map.room === 'G' && legacy(C)) return () => statueQuiz(C, f);
      return null;
    },
    hidden(C, n) {
      if (n.role === 'legend' && ((legGone(C, n.mon) && !(window.EchoLegend && EchoLegend.rests(C, n))) || (window.EchoLegend && EchoLegend.hides(C, n)))) return true;   // 收服了就不在老地方了；神兽岛上的，谜题解开才走出来
      const h = ISLES[C.map.isle];
      if (h && h.hidden) { const r = h.hidden(C, n); if (r != null) return r; }
      if (n.role === 'master' && C.flag('lg' + C.map.room)) return true;
      // 博士开场时在外面被追，救下她以前她不在老地方
      return C.map.id === 't0' && n.role === 'talk' && n.id === '1' && !C.flag('starter');
    },
    look(C, n) {
      const h = ISLES[C.map.isle];
      if (h && h.look) { const r = h.look(C, n); if (r) return r; }
      if (C.map.id === 'i0H' && n.role === 'house') return { name: 'Mom', g: 'f', look: P.LOOKS.mom };
      // 冠军赛的四位擂主和冠军：站在地图上的也是他们自己（以前没登记，画出来的是随便一个村民）
      if ((n.role === 'master' || n.role === 'champion') && LEAGUE[C.map.room]) { const l = LEAGUE[C.map.room]; return { name: l.name, g: l.g, look: P.LOOKS[l.look] }; }
      return null;
    },
  };
})();
