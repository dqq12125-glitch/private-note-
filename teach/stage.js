// 回声岛 · 教学的上半屏（window.TeachStage）：地方、岛民、自己、自己的怪兽。图是 tools/teach/plates.js 从游戏自己的 3D 里拍的，存在 assets/teach/。
// 只管「画面」：风筝、红线、牌子、沙丘上的字和按钮都不归这里（kite.js / lesson.js），这里只告诉它们人的嘴和手在哪、天上哪一块空着。
//
// 接口（像素一律是页面像素，和 getBoundingClientRect 一样；没有说的参数都能省）：
//   const st = TeachStage.create(el, { place, light, reduced, dune, sand, flip })
//        在 el 最底下放一层 .ts（绝对定位铺满 el，z-index 0，不接点按，读屏看不见）。el 自己要有大小，position 不是 static。
//        place：下面那些地方的名字，或者一个人的名字（= 他站的地方）；light：'day'（平常）| 'eve'（傍晚：首页「今天够了」）；
//        look：who => 他的长相（units[].cast 里的 look，assets/people2d 的文件名）。没拍过的人照它找图：长相拍过的用那一套，没拍过的用立绘；
//        reduced：减少动态效果（不给就看系统设置）；dune：沙丘多高；sand：false = 沙和草不要我画（只用高度来摆人）；flip：true = 人站左边、怪兽站右边
//   st.place(名字, { light, cut })           换地方（淡过去；cut 直接换）→ Promise，图好了才回来。没有这张图就退到那座岛的海滩
//   st.person(who, state, { side, size })    让一个人出现 / 换样子。side：'front' 站正对面、大、看着你（说下来、去用一下、大聊天）| 'right' | 'left' 站旁边、侧一点（见、听懂、拼）；
//                                            size：倍数，平常 1。state：idle 站着 | talk 说话 | listen 手拢在耳边听 | wait 两手放身前等 | ask 摊手问 | wave 招手 | hold 手里拿着线 | happy 高兴。
//                                            同一个人再叫一次 = 换样子，不重来。st.person(who, null) = 走开。两个人可以一左一右
//   st.monster(id, state, { side, size })    怪兽（编号 = assets/mon2d 的文件名）。state：idle 呼吸 | hop 高兴跳两下再回 idle | look 抬头看天 | wait 坐着等 | come 跑进来；id 给 null = 走开
//   st.player(look, view, { state, size })   自己：look 'boy' | 'girl' | 'tr2' | 'tr3'；view 'back' 背对着你（平常）| 'front'；state idle | hold 拉着线 | wave | happy；look 给 null、给不认识的 = 走开
//   st.talk(on, level, who)                  正在说话。on：true / false；level 0–1 = 这一刻的音量（每帧叫都行），不给就自己照着说话的节奏动；who 不给 = 最后一个出现的人
//   st.mouthPoint(who) / st.handPoint(who)   → { x, y, r }：嘴（小喇叭挂这儿、声音从这儿出来）、手（线拴这儿），r = 头的半径。who 也可以是 'player'、'monster'。人不在 → null
//   st.faceBox(who)                          → { x, y, w, h }：脸的框，风筝不许盖住它
//   st.sky({ bar })                          → { x, y, w, h, side: { x, y, w, h } }：能放风筝的空地方。上面那块在所有人头顶以上、bar（顶栏，默认 56）以下；side = 人旁边、头顶以下到沙丘以上那一条
//   st.dune(height)                          沙丘现在多高（从底下量，像素）；人、怪兽、远景跟着挪。st.dune() → 现在多高。横屏时沙丘在右边，这个数不管用，看 st.box()
//   st.avoid([{ x, y, w, h }])               天上的风筝和牌子在哪儿：人的脸让开（缩小、往边上挪，实在没地方这一屏就不站人）；给 [] = 没有了
//   st.scene()                               换一屏了：上一屏的人先记着，新的一屏摆好沙丘（st.dune）时没再叫到的就请走
//   st.box()                                 → { wide, scene: {x,y,w,h}, dune: {x,y,w,h} }：wide = 横屏（左边画面、右边沙丘）
//   st.open(what, { instant })               东西打开了 → Promise（演完回来）。'road' 绳子吊起来、守卫让开 | 'shell' 贝壳打开 | 'hall' 门打开 |
//                                            'tea' 'rod' 'honey' 'books' 'stall' 'coins' 'paints' 'potion' 东西出现在人旁边。也认计划里 change.thing 的名字（starter r0 antidote …）
//   st.close(what)                           摆上还没打开的样子（'road' 拦着绳子、'shell' 合着、'hall' 门关着）
//   st.ropePoints()                          → [左, 右]：拦路绳子的两头（风筝把它吊起来时，线拴在中间）；没有绳子 → null
//   st.skip()                                正在演的动画跳到结尾        st.relayout()  el 的大小变了（自己也会看）
//   st.preload(list)                         提前下载：'gate'、'p:hugo'、'm:emberpup'、'me:girl'；Promise
//   st.destroy()
//   st.el、st.duneEl（我画的沙丘，sand: false 时是 null）
//   TeachStage.placeOf(who, z)  这个人站在哪个地方       TeachStage.has(who)  有没有拍过他      TeachStage.PLACES / PEOPLE / THINGS  名单
// 没有图的时候：地方 → 那座岛的海滩 → 一张天和海的渐变；人 → assets/people2d 的立绘（不动嘴，说话时身子轻轻点）；怪兽 → 不出现，不报错。
(function (root) {
  'use strict';

  // ---------- 路径与常量 ----------
  const ROOT_BASE = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src)
    ? document.currentScript.src.replace(/teach\/[^/]*$/, '')
    : (typeof window !== 'undefined' && window.ECHO_BASE ? window.ECHO_BASE : '');

  const PLACES = ['beach', 'sea', 'gate', 'village', 'pier', 'hall', 'crayon', 'market', 'shop', 'studio', 'cbeach'];
  const EVE_PLACES = new Set(['beach', 'sea', 'gate', 'village', 'hall', 'crayon', 'market']);
  const PEOPLE = ['echo', 'hugo', 'rosa', 'tom', 'sam', 'costa', 'polly', 'rick', 'pen', 'lucy', 'clerk', 'brush',
    'may', 'joe', 'bell', 'coach', 'lily', 'cook', 'gale', 'orion', 'amy', 'clown', 'swim', 'hal',   // 第 2 座岛以后课里说话的人（名字用 spine.json 里第一个用这个样子的人）
    'zootom', 'ranger', 'kim', 'park', 'jay', 'mei', 'ctom', 'skier', 'skye', 'wken', 'monk', 'green', 'ivy'];
  const THINGS = ['road', 'shell', 'hall', 'tea', 'rod', 'honey', 'books', 'stall', 'coins', 'paints', 'potion'];
  const POSES = ['idle', 'talk1', 'talk2', 'listen', 'wait', 'ask', 'wave', 'hold', 'happy'];
  const PLAYER_POSES = ['idle', 'hold', 'wave', 'happy'];
  const PLAYERS = ['boy', 'girl', 'tr2', 'tr3'];   // 玩家的样子（people.js 的 hero）：tr2、tr3 是成年人的。别的都不画，不拿孩子顶替

  // 人物别名：同时认 spine.json 的人名和 people3d 的模型名
  const WHO_ALIAS = {
    prof: 'echo', guard: 'hugo', granny: 'rosa', fisher: 'tom', kid: 'sam', grandpa: 'costa',
    student: 'rick', msli: 'pen', kidf: 'lucy', teacher: 'brush',
    grannyb: 'may', farmer: 'joe', aunt: 'bell', dadb: 'coach', studentf: 'lily', chef: 'cook', studentf2: 'amy', swimmer: 'swim', hiker: 'hal',
    policef: 'kim', mom: 'park', police: 'jay', chefmei: 'mei', athlete: 'ctom', skierf: 'skier', weather: 'skye', scientist: 'wken', momc: 'green', scientistf2: 'ivy',
    rangerf: 'ranger',   // 模型 ranger（动物园的汤姆）和人物 ranger（女护林员）同名：名单里先认人物，汤姆要用 zootom
    echo: 'echo', hugo: 'hugo', rosa: 'rosa', tom: 'tom', sam: 'sam', costa: 'costa',
    polly: 'polly', rick: 'rick', pen: 'pen', lucy: 'lucy', clerk: 'clerk', brush: 'brush',
  };
  // 人物编号里只有这一个和模型名撞了：编号 kid 是小露西（女孩），模型 kid 是男孩萨姆。没给长相的时候先查这里
  const BY_KEY = { kid: 'lucy' };
  const WHO_TO_PLACE = {
    echo: 'beach', hugo: 'gate', rosa: 'village', tom: 'pier', sam: 'beach', costa: 'sea',
    polly: 'hall', rick: 'crayon', pen: 'market', lucy: 'crayon', clerk: 'shop', brush: 'studio',
  };
  const THING_ALIAS = {
    road: 'road', r0: 'road', gate: 'road',
    shell: 'shell', starter: 'shell',
    hall: 'hall', gym: 'hall', i0g: 'hall', i1g: 'hall',
    tea: 'tea', antidote: 'tea',
    rod: 'rod', honey: 'honey', books: 'books', book: 'books',
    stall: 'stall', coins: 'coins', coin: 'coins',
    paints: 'paints', paint: 'paints', potion: 'potion', flask: 'potion',
  };

  // 默认锚点。下面 META 里是拍图时量好的：m 嘴、f 脸的框、top 头顶、r 头的半径（同一个人同一个角度都一样），h 每个动作手在哪；都是占图的几成。
  // META 由 node tools/teach/plates.js 写进来（只重写不重拍：node tools/teach/plates.js meta），不要手改
  const DEF_ANCHOR = { m: [0.50, 0.25], h: [0.34, 0.56], f: [0.36, 0.05, 0.28, 0.26], top: 0.05, r: 0.12 };
  const DEF_2D_ANCHOR = { m: [0.50, 0.24], h: [0.32, 0.56], f: [0.35, 0.04, 0.30, 0.25], top: 0.04, r: 0.12 };

  /*__META_START__*/
  const META = {
    echo: {"model":"prof","f":{"m":[0.5024,0.3184],"f":[0.3747,0.0455,0.2514,0.329],"top":0.0455,"r":0.1579,"h":{"idle":[0.21,0.936],"talk1":[0.125,0.462],"talk2":[0.078,0.514],"listen":[0.303,0.287],"wait":[0.477,0.78],"ask":[0.08,0.569],"wave":[0.125,0.332],"hold":[0.205,0.441],"happy":[0.184,0.378]}},"q":{"m":[0.4556,0.3185],"f":[0.3814,0.0454,0.2392,0.3292],"top":0.0454,"r":0.158,"h":{"idle":[0.22,0.931],"talk1":[0.101,0.462],"talk2":[0.092,0.517],"listen":[0.292,0.289],"wait":[0.409,0.779],"ask":[0.097,0.571],"wave":[0.11,0.335],"hold":[0.166,0.442],"happy":[0.161,0.38]}}},
    hugo: {"model":"guard","f":{"m":[0.501,0.2944],"f":[0.3465,0.0455,0.3046,0.3052],"top":0.0455,"r":0.1465,"h":{"idle":[0.237,0.888],"talk1":[0.117,0.446],"talk2":[0.095,0.496],"listen":[0.284,0.293],"wait":[0.483,0.743],"ask":[0.101,0.551],"wave":[0.125,0.335],"hold":[0.189,0.426],"happy":[0.175,0.372]}},"q":{"m":[0.4542,0.2946],"f":[0.3548,0.0455,0.2899,0.3053],"top":0.0455,"r":0.1465,"h":{"idle":[0.247,0.884],"talk1":[0.102,0.447],"talk2":[0.094,0.497],"listen":[0.28,0.295],"wait":[0.408,0.743],"ask":[0.097,0.551],"wave":[0.119,0.338],"hold":[0.16,0.427],"happy":[0.162,0.374]}}},
    rosa: {"model":"granny","f":{"m":[0.5,0.3109],"f":[0.3543,0.0455,0.291,0.3216],"top":0.0455,"r":0.1544,"h":{"idle":[0.191,0.95],"talk1":[0.117,0.466],"talk2":[0.086,0.513],"listen":[0.226,0.322],"wait":[0.494,0.796],"ask":[0.083,0.567],"wave":[0.13,0.347],"hold":[0.139,0.447],"happy":[0.168,0.39]}},"q":{"m":[0.4533,0.3111],"f":[0.3622,0.0455,0.2769,0.3217],"top":0.0455,"r":0.1544,"h":{"idle":[0.196,0.944],"talk1":[0.104,0.466],"talk2":[0.087,0.514],"listen":[0.211,0.324],"wait":[0.386,0.795],"ask":[0.108,0.567],"wave":[0.101,0.349],"hold":[0.117,0.448],"happy":[0.152,0.392]}}},
    tom: {"model":"fisher","f":{"m":[0.5,0.2912],"f":[0.3473,0.0455,0.3046,0.3019],"top":0.0455,"r":0.1449,"h":{"idle":[0.235,0.9],"talk1":[0.106,0.455],"talk2":[0.086,0.507],"listen":[0.279,0.298],"wait":[0.475,0.766],"ask":[0.094,0.562],"wave":[0.117,0.34],"hold":[0.18,0.435],"happy":[0.169,0.379]}},"q":{"m":[0.4533,0.2914],"f":[0.3556,0.0455,0.2899,0.302],"top":0.0455,"r":0.145,"h":{"idle":[0.247,0.896],"talk1":[0.089,0.456],"talk2":[0.103,0.509],"listen":[0.274,0.3],"wait":[0.373,0.765],"ask":[0.09,0.562],"wave":[0.11,0.343],"hold":[0.148,0.436],"happy":[0.154,0.38]}}},
    sam: {"model":"kid","f":{"m":[0.5004,0.3576],"f":[0.3411,0.0455,0.3182,0.3681],"top":0.0455,"r":0.1767,"h":{"idle":[0.252,0.941],"talk1":[0.19,0.489],"talk2":[0.121,0.535],"listen":[0.303,0.338],"wait":[0.487,0.795],"ask":[0.091,0.586],"wave":[0.182,0.376],"hold":[0.259,0.47],"happy":[0.237,0.416]}},"q":{"m":[0.4537,0.3578],"f":[0.3497,0.0455,0.3029,0.3682],"top":0.0455,"r":0.1767,"h":{"idle":[0.261,0.936],"talk1":[0.17,0.489],"talk2":[0.108,0.534],"listen":[0.296,0.339],"wait":[0.415,0.794],"ask":[0.095,0.585],"wave":[0.168,0.378],"hold":[0.228,0.471],"happy":[0.216,0.417]}}},
    costa: {"model":"grandpa","f":{"m":[0.5016,0.2796],"f":[0.3705,0.0455,0.259,0.2904],"top":0.0455,"r":0.1394,"h":{"idle":[0.249,0.949],"talk1":[0.117,0.44],"talk2":[0.086,0.493],"listen":[0.305,0.275],"wait":[0.497,0.767],"ask":[0.083,0.549],"wave":[0.123,0.313],"hold":[0.199,0.421],"happy":[0.183,0.36]}},"q":{"m":[0.4548,0.2798],"f":[0.3773,0.0455,0.2467,0.2905],"top":0.0455,"r":0.1394,"h":{"idle":[0.249,0.944],"talk1":[0.097,0.441],"talk2":[0.102,0.496],"listen":[0.297,0.277],"wait":[0.428,0.766],"ask":[0.101,0.55],"wave":[0.109,0.316],"hold":[0.164,0.422],"happy":[0.163,0.362]}}},
    polly: {"model":"polly","f":{"m":[0.5006,0.3168],"f":[0.357,0.0459,0.2864,0.3271],"top":0.0459,"r":0.157,"h":{"idle":[0.182,0.886],"talk1":[0.203,0.445],"talk2":[0.133,0.48],"listen":[0.287,0.355],"wait":[0.522,0.721],"ask":[0.122,0.525],"wave":[0.214,0.349],"hold":[0.265,0.433],"happy":[0.26,0.388]}},"q":{"m":[0.4538,0.317],"f":[0.3647,0.0459,0.2726,0.3272],"top":0.0459,"r":0.1571,"h":{"idle":[0.18,0.881],"talk1":[0.198,0.446],"talk2":[0.133,0.48],"listen":[0.281,0.357],"wait":[0.443,0.721],"ask":[0.127,0.525],"wave":[0.208,0.351],"hold":[0.251,0.434],"happy":[0.252,0.389]}}},
    rick: {"model":"student","f":{"m":[0.5,0.2993],"f":[0.3591,0.0455,0.2818,0.3101],"top":0.0455,"r":0.1488,"h":{"idle":[0.252,0.893],"talk1":[0.145,0.443],"talk2":[0.097,0.488],"listen":[0.309,0.303],"wait":[0.495,0.737],"ask":[0.092,0.539],"wave":[0.15,0.336],"hold":[0.215,0.426],"happy":[0.202,0.375]}},"q":{"m":[0.4533,0.2995],"f":[0.3666,0.0455,0.2683,0.3102],"top":0.0455,"r":0.1489,"h":{"idle":[0.26,0.889],"talk1":[0.13,0.444],"talk2":[0.101,0.489],"listen":[0.306,0.305],"wait":[0.421,0.737],"ask":[0.093,0.539],"wave":[0.142,0.339],"hold":[0.189,0.427],"happy":[0.188,0.377]}}},
    pen: {"model":"msli","f":{"m":[0.501,0.278],"f":[0.3087,0.0455,0.3818,0.2888],"top":0.0455,"r":0.1386,"h":{"idle":[0.226,0.861],"talk1":[0.141,0.43],"talk2":[0.097,0.481],"listen":[0.249,0.275],"wait":[0.473,0.727],"ask":[0.097,0.536],"wave":[0.144,0.323],"hold":[0.207,0.41],"happy":[0.191,0.358]}},"q":{"m":[0.4542,0.2782],"f":[0.3193,0.0455,0.3635,0.289],"top":0.0455,"r":0.1387,"h":{"idle":[0.239,0.857],"talk1":[0.129,0.431],"talk2":[0.102,0.481],"listen":[0.249,0.278],"wait":[0.395,0.726],"ask":[0.098,0.536],"wave":[0.141,0.326],"hold":[0.182,0.412],"happy":[0.179,0.36]}}},
    lucy: {"model":"kidF","f":{"m":[0.5,0.3351],"f":[0.3382,0.0455,0.3228,0.3456],"top":0.0455,"r":0.1659,"h":{"idle":[0.199,0.929],"talk1":[0.172,0.486],"talk2":[0.105,0.532],"listen":[0.304,0.338],"wait":[0.487,0.791],"ask":[0.097,0.582],"wave":[0.171,0.374],"hold":[0.243,0.469],"happy":[0.225,0.415]}},"q":{"m":[0.4533,0.3352],"f":[0.347,0.0455,0.3073,0.3457],"top":0.0455,"r":0.1659,"h":{"idle":[0.205,0.924],"talk1":[0.152,0.486],"talk2":[0.093,0.531],"listen":[0.297,0.339],"wait":[0.4,0.791],"ask":[0.098,0.582],"wave":[0.157,0.376],"hold":[0.211,0.469],"happy":[0.205,0.416]}}},
    clerk: {"model":"clerk","f":{"m":[0.5008,0.2919],"f":[0.3333,0.0455,0.3318,0.3027],"top":0.0455,"r":0.1453,"h":{"idle":[0.237,0.893],"talk1":[0.125,0.453],"talk2":[0.08,0.502],"listen":[0.281,0.3],"wait":[0.479,0.753],"ask":[0.082,0.556],"wave":[0.121,0.344],"hold":[0.192,0.434],"happy":[0.171,0.381]}},"q":{"m":[0.454,0.2921],"f":[0.3424,0.0455,0.3159,0.3028],"top":0.0455,"r":0.1453,"h":{"idle":[0.25,0.889],"talk1":[0.112,0.453],"talk2":[0.1,0.503],"listen":[0.275,0.302],"wait":[0.405,0.753],"ask":[0.104,0.556],"wave":[0.115,0.347],"hold":[0.166,0.434],"happy":[0.158,0.383]}}},
    brush: {"model":"teacher","f":{"m":[0.5006,0.2819],"f":[0.3384,0.0455,0.3228,0.2927],"top":0.0455,"r":0.1405,"h":{"idle":[0.231,0.882],"talk1":[0.121,0.447],"talk2":[0.098,0.495],"listen":[0.281,0.3],"wait":[0.483,0.739],"ask":[0.102,0.548],"wave":[0.125,0.34],"hold":[0.189,0.428],"happy":[0.174,0.377]}},"q":{"m":[0.4538,0.2821],"f":[0.3472,0.0455,0.3073,0.2928],"top":0.0455,"r":0.1405,"h":{"idle":[0.242,0.878],"talk1":[0.109,0.448],"talk2":[0.1,0.495],"listen":[0.278,0.302],"wait":[0.408,0.738],"ask":[0.101,0.548],"wave":[0.121,0.343],"hold":[0.164,0.429],"happy":[0.163,0.379]}}},
    boy: {"model":"boy","f":{"m":[0.5,0.2947],"f":[0.3631,0.0455,0.2738,0.3055],"top":0.0455,"r":0.1466,"h":{"idle":[0.233,0.899],"hold":[0.231,0.407],"wave":[0.153,0.308],"happy":[0.211,0.351]}},"b":{"m":[0.5,0.3027],"f":[0.3631,0.0455,0.2738,0.3101],"top":0.0455,"r":0.1488,"h":{"idle":[0.765,0.896],"hold":[0.888,0.358],"wave":[0.836,0.314],"happy":[0.78,0.356]}}},
    girl: {"model":"girl","f":{"m":[0.5,0.3343],"f":[0.3585,0.0455,0.283,0.3449],"top":0.0455,"r":0.1656,"h":{"idle":[0.258,0.899],"hold":[0.243,0.426],"wave":[0.17,0.33],"happy":[0.225,0.373]}},"b":{"m":[0.5,0.3407],"f":[0.3585,0.0455,0.283,0.3483],"top":0.0455,"r":0.1672,"h":{"idle":[0.741,0.896],"hold":[0.871,0.379],"wave":[0.821,0.335],"happy":[0.766,0.377]}}},
    tr2: {"model":"tr2","f":{"m":[0.5,0.2768],"f":[0.3494,0.0455,0.3012,0.2876],"top":0.0455,"r":0.138,"h":{"idle":[0.275,0.896],"hold":[0.229,0.427],"wave":[0.111,0.328],"happy":[0.195,0.365]}},"b":{"m":[0.5,0.2855],"f":[0.3494,0.0455,0.3012,0.2928],"top":0.0455,"r":0.1405,"h":{"idle":[0.725,0.894],"hold":[0.909,0.366],"wave":[0.874,0.335],"happy":[0.793,0.371]}}},
    tr3: {"model":"tr3","f":{"m":[0.5,0.2692],"f":[0.3631,0.0455,0.2738,0.2801],"top":0.0455,"r":0.1344,"h":{"idle":[0.306,0.872],"hold":[0.263,0.423],"wave":[0.14,0.329],"happy":[0.23,0.364]}},"b":{"m":[0.5,0.2782],"f":[0.3631,0.0455,0.2738,0.2855],"top":0.0455,"r":0.137,"h":{"idle":[0.694,0.873],"hold":[0.87,0.365],"wave":[0.847,0.336],"happy":[0.759,0.37]}}},
    may: {"model":"grannyB","f":{"m":[0.4998,0.2823],"f":[0.3451,0.0455,0.3091,0.2931],"top":0.0455,"r":0.1407,"h":{"idle":[0.214,0.877],"talk1":[0.119,0.437],"talk2":[0.096,0.485],"listen":[0.281,0.29],"wait":[0.485,0.728],"ask":[0.099,0.538],"wave":[0.125,0.329],"hold":[0.188,0.419],"happy":[0.174,0.367]}},"q":{"m":[0.4531,0.2826],"f":[0.3534,0.0455,0.2943,0.2933],"top":0.0455,"r":0.1408,"h":{"idle":[0.222,0.872],"talk1":[0.107,0.438],"talk2":[0.098,0.486],"listen":[0.279,0.292],"wait":[0.411,0.727],"ask":[0.098,0.538],"wave":[0.119,0.332],"hold":[0.163,0.42],"happy":[0.163,0.369]}}},
    joe: {"model":"farmer","f":{"m":[0.4994,0.283],"f":[0.3445,0.0455,0.3091,0.2938],"top":0.0455,"r":0.141,"h":{"idle":[0.244,0.95],"talk1":[0.121,0.443],"talk2":[0.089,0.495],"listen":[0.303,0.274],"wait":[0.495,0.778],"ask":[0.107,0.501],"wave":[0.204,0.316],"hold":[0.196,0.423],"happy":[0.172,0.362]}},"q":{"m":[0.4527,0.2832],"f":[0.3529,0.0455,0.2942,0.2939],"top":0.0455,"r":0.1411,"h":{"idle":[0.258,0.945],"talk1":[0.103,0.444],"talk2":[0.087,0.496],"listen":[0.289,0.275],"wait":[0.426,0.778],"ask":[0.1,0.501],"wave":[0.19,0.319],"hold":[0.164,0.424],"happy":[0.151,0.364]}}},
    clown: {"model":"clown","f":{"m":[0.5,0.3197],"f":[0.3545,0.0455,0.291,0.3304],"top":0.0455,"r":0.1586,"h":{"idle":[0.228,0.903],"talk1":[0.138,0.474],"talk2":[0.095,0.522],"listen":[0.303,0.329],"wait":[0.485,0.768],"ask":[0.098,0.574],"wave":[0.143,0.367],"hold":[0.209,0.456],"happy":[0.195,0.403]}},"q":{"m":[0.4533,0.3199],"f":[0.3624,0.0455,0.2769,0.3305],"top":0.0455,"r":0.1586,"h":{"idle":[0.24,0.898],"talk1":[0.119,0.475],"talk2":[0.095,0.523],"listen":[0.296,0.33],"wait":[0.411,0.767],"ask":[0.096,0.574],"wave":[0.134,0.369],"hold":[0.177,0.457],"happy":[0.179,0.404]}}},
    swim: {"model":"swimmer","f":{"m":[0.5008,0.2925],"f":[0.3288,0.0455,0.3409,0.3033],"top":0.0455,"r":0.1456,"h":{"idle":[0.25,0.881],"talk1":[0.138,0.453],"talk2":[0.094,0.5],"listen":[0.284,0.31],"wait":[0.483,0.742],"ask":[0.096,0.551],"wave":[0.139,0.349],"hold":[0.206,0.435],"happy":[0.189,0.384]}},"q":{"m":[0.454,0.2927],"f":[0.3381,0.0455,0.3246,0.3034],"top":0.0455,"r":0.1456,"h":{"idle":[0.26,0.877],"talk1":[0.123,0.454],"talk2":[0.097,0.501],"listen":[0.28,0.312],"wait":[0.409,0.742],"ask":[0.096,0.551],"wave":[0.132,0.351],"hold":[0.178,0.436],"happy":[0.175,0.386]}}},
    hal: {"model":"hiker","f":{"m":[0.5,0.2768],"f":[0.3469,0.0455,0.3046,0.2876],"top":0.0455,"r":0.138,"h":{"idle":[0.242,0.898],"talk1":[0.112,0.441],"talk2":[0.089,0.493],"listen":[0.289,0.286],"wait":[0.491,0.748],"ask":[0.096,0.548],"wave":[0.119,0.326],"hold":[0.188,0.421],"happy":[0.174,0.365]}},"q":{"m":[0.4533,0.277],"f":[0.3552,0.0455,0.2899,0.2877],"top":0.0455,"r":0.1381,"h":{"idle":[0.252,0.894],"talk1":[0.093,0.442],"talk2":[0.104,0.496],"listen":[0.282,0.288],"wait":[0.418,0.748],"ask":[0.09,0.548],"wave":[0.111,0.329],"hold":[0.154,0.423],"happy":[0.158,0.367]}}},
    zootom: {"model":"ranger","f":{"m":[0.5006,0.283],"f":[0.3483,0.0455,0.3046,0.2938],"top":0.0455,"r":0.141,"h":{"idle":[0.24,0.917],"talk1":[0.11,0.446],"talk2":[0.084,0.498],"listen":[0.287,0.288],"wait":[0.492,0.76],"ask":[0.09,0.553],"wave":[0.112,0.328],"hold":[0.187,0.426],"happy":[0.169,0.369]}},"q":{"m":[0.4538,0.2832],"f":[0.3565,0.0454,0.2899,0.294],"top":0.0454,"r":0.1411,"h":{"idle":[0.249,0.913],"talk1":[0.091,0.447],"talk2":[0.101,0.501],"listen":[0.279,0.29],"wait":[0.421,0.759],"ask":[0.085,0.553],"wave":[0.102,0.331],"hold":[0.153,0.427],"happy":[0.151,0.371]}}},
    ranger: {"model":"rangerF","f":{"m":[0.5,0.2694],"f":[0.3583,0.0455,0.2818,0.2802],"top":0.0455,"r":0.1345,"h":{"idle":[0.255,0.891],"talk1":[0.146,0.425],"talk2":[0.077,0.475],"listen":[0.313,0.264],"wait":[0.484,0.742],"ask":[0.096,0.531],"wave":[0.138,0.307],"hold":[0.22,0.405],"happy":[0.196,0.347]}},"q":{"m":[0.4533,0.2696],"f":[0.3659,0.0455,0.2683,0.2804],"top":0.0455,"r":0.1346,"h":{"idle":[0.266,0.887],"talk1":[0.124,0.426],"talk2":[0.093,0.477],"listen":[0.302,0.266],"wait":[0.414,0.741],"ask":[0.092,0.531],"wave":[0.125,0.31],"hold":[0.185,0.406],"happy":[0.174,0.349]}}},
    kim: {"model":"policeF","f":{"m":[0.4994,0.2848],"f":[0.3513,0.0455,0.2954,0.2956],"top":0.0455,"r":0.1419,"h":{"idle":[0.246,0.881],"talk1":[0.135,0.446],"talk2":[0.091,0.495],"listen":[0.295,0.291],"wait":[0.476,0.742],"ask":[0.094,0.548],"wave":[0.136,0.335],"hold":[0.204,0.426],"happy":[0.186,0.372]}},"q":{"m":[0.4527,0.285],"f":[0.3593,0.0455,0.2812,0.2957],"top":0.0455,"r":0.1419,"h":{"idle":[0.256,0.877],"talk1":[0.118,0.446],"talk2":[0.093,0.496],"listen":[0.289,0.293],"wait":[0.402,0.741],"ask":[0.093,0.549],"wave":[0.128,0.337],"hold":[0.175,0.427],"happy":[0.171,0.373]}}},
    park: {"model":"mom","f":{"m":[0.5008,0.2749],"f":[0.3463,0.0455,0.3046,0.2858],"top":0.0455,"r":0.1372,"h":{"idle":[0.233,0.912],"talk1":[0.146,0.435],"talk2":[0.095,0.485],"listen":[0.312,0.275],"wait":[0.489,0.75],"ask":[0.09,0.539],"wave":[0.144,0.315],"hold":[0.221,0.416],"happy":[0.201,0.358]}},"q":{"m":[0.454,0.2751],"f":[0.3547,0.0455,0.2898,0.2859],"top":0.0455,"r":0.1372,"h":{"idle":[0.238,0.907],"talk1":[0.126,0.436],"talk2":[0.094,0.486],"listen":[0.303,0.277],"wait":[0.419,0.75],"ask":[0.088,0.54],"wave":[0.13,0.318],"hold":[0.188,0.417],"happy":[0.181,0.36]}}},
    jay: {"model":"police","f":{"m":[0.5,0.2873],"f":[0.354,0.0455,0.2909,0.2981],"top":0.0455,"r":0.1431,"h":{"idle":[0.221,0.899],"talk1":[0.152,0.425],"talk2":[0.081,0.468],"listen":[0.29,0.302],"wait":[0.501,0.73],"ask":[0.09,0.518],"wave":[0.143,0.312],"hold":[0.22,0.408],"happy":[0.201,0.354]}},"q":{"m":[0.4533,0.2875],"f":[0.3618,0.0455,0.2769,0.2982],"top":0.0455,"r":0.1431,"h":{"idle":[0.226,0.894],"talk1":[0.138,0.427],"talk2":[0.09,0.469],"listen":[0.281,0.304],"wait":[0.432,0.73],"ask":[0.093,0.518],"wave":[0.131,0.315],"hold":[0.194,0.409],"happy":[0.182,0.356]}}},
    bell: {"model":"aunt","f":{"m":[0.5002,0.2922],"f":[0.3479,0.0455,0.3046,0.303],"top":0.0455,"r":0.1454,"h":{"idle":[0.21,0.875],"talk1":[0.131,0.441],"talk2":[0.088,0.488],"listen":[0.294,0.297],"wait":[0.485,0.729],"ask":[0.086,0.54],"wave":[0.14,0.335],"hold":[0.2,0.423],"happy":[0.188,0.372]}},"q":{"m":[0.4535,0.2924],"f":[0.3561,0.0455,0.29,0.3031],"top":0.0455,"r":0.1455,"h":{"idle":[0.217,0.871],"talk1":[0.118,0.442],"talk2":[0.093,0.489],"listen":[0.291,0.299],"wait":[0.41,0.729],"ask":[0.107,0.541],"wave":[0.134,0.337],"hold":[0.174,0.424],"happy":[0.176,0.374]}}},
    coach: {"model":"dadB","f":{"m":[0.5,0.2663],"f":[0.354,0.0455,0.2909,0.2771],"top":0.0455,"r":0.133,"h":{"idle":[0.214,0.898],"talk1":[0.097,0.432],"talk2":[0.096,0.483],"listen":[0.27,0.279],"wait":[0.492,0.739],"ask":[0.077,0.536],"wave":[0.098,0.318],"hold":[0.17,0.413],"happy":[0.152,0.358]}},"q":{"m":[0.4533,0.2665],"f":[0.3618,0.0455,0.2769,0.2773],"top":0.0455,"r":0.1331,"h":{"idle":[0.225,0.893],"talk1":[0.083,0.433],"talk2":[0.094,0.484],"listen":[0.263,0.281],"wait":[0.42,0.738],"ask":[0.101,0.537],"wave":[0.091,0.321],"hold":[0.143,0.414],"happy":[0.138,0.36]}}},
    lily: {"model":"studentF","f":{"m":[0.4998,0.3102],"f":[0.3449,0.0455,0.3091,0.3209],"top":0.0455,"r":0.154,"h":{"idle":[0.217,0.886],"talk1":[0.166,0.456],"talk2":[0.104,0.5],"listen":[0.311,0.318],"wait":[0.49,0.742],"ask":[0.097,0.548],"wave":[0.174,0.351],"hold":[0.236,0.439],"happy":[0.225,0.389]}},"q":{"m":[0.4531,0.3104],"f":[0.3533,0.0455,0.2942,0.321],"top":0.0455,"r":0.1541,"h":{"idle":[0.219,0.881],"talk1":[0.149,0.457],"talk2":[0.095,0.5],"listen":[0.306,0.32],"wait":[0.417,0.741],"ask":[0.099,0.549],"wave":[0.163,0.353],"hold":[0.206,0.44],"happy":[0.209,0.39]}}},
    cook: {"model":"chef","f":{"m":[0.5,0.3541],"f":[0.3244,0.0455,0.35,0.3646],"top":0.0455,"r":0.175,"h":{"idle":[0.189,0.95],"talk1":[0.092,0.514],"talk2":[0.099,0.566],"listen":[0.268,0.37],"wait":[0.477,0.802],"ask":[0.084,0.616],"wave":[0.105,0.404],"hold":[0.166,0.497],"happy":[0.155,0.442]}},"q":{"m":[0.4533,0.3542],"f":[0.3341,0.0455,0.3331,0.3647],"top":0.0455,"r":0.1751,"h":{"idle":[0.2,0.944],"talk1":[0.091,0.515],"talk2":[0.094,0.567],"listen":[0.264,0.371],"wait":[0.372,0.801],"ask":[0.106,0.617],"wave":[0.099,0.406],"hold":[0.135,0.497],"happy":[0.141,0.443]}}},
    gale: {"model":"gale","f":{"m":[0.5,0.2929],"f":[0.3307,0.0455,0.3409,0.3036],"top":0.0455,"r":0.1457,"h":{"idle":[0.218,0.942],"talk1":[0.087,0.444],"talk2":[0.084,0.499],"listen":[0.278,0.283],"wait":[0.5,0.776],"ask":[0.091,0.556],"wave":[0.094,0.322],"hold":[0.167,0.425],"happy":[0.153,0.366]}},"q":{"m":[0.4533,0.2931],"f":[0.34,0.0454,0.3246,0.3038],"top":0.0454,"r":0.1458,"h":{"idle":[0.225,0.937],"talk1":[0.085,0.446],"talk2":[0.102,0.502],"listen":[0.27,0.285],"wait":[0.407,0.776],"ask":[0.084,0.556],"wave":[0.085,0.325],"hold":[0.135,0.426],"happy":[0.137,0.368]}}},
    orion: {"model":"orion","f":{"m":[0.5008,0.2588],"f":[0.3538,0.0455,0.2909,0.2697],"top":0.0455,"r":0.1295,"h":{"idle":[0.191,0.926],"talk1":[0.085,0.418],"talk2":[0.08,0.471],"listen":[0.277,0.257],"wait":[0.505,0.747],"ask":[0.087,0.527],"wave":[0.144,0.294],"hold":[0.164,0.399],"happy":[0.144,0.34]}},"q":{"m":[0.454,0.2591],"f":[0.3616,0.0455,0.2769,0.2699],"top":0.0455,"r":0.1296,"h":{"idle":[0.2,0.92],"talk1":[0.085,0.419],"talk2":[0.1,0.475],"listen":[0.265,0.26],"wait":[0.435,0.747],"ask":[0.082,0.528],"wave":[0.107,0.298],"hold":[0.134,0.4],"happy":[0.127,0.342]}}},
    amy: {"model":"studentF2","f":{"m":[0.4998,0.3102],"f":[0.3449,0.0455,0.3091,0.3209],"top":0.0455,"r":0.154,"h":{"idle":[0.217,0.886],"talk1":[0.166,0.456],"talk2":[0.104,0.5],"listen":[0.311,0.318],"wait":[0.49,0.742],"ask":[0.097,0.548],"wave":[0.174,0.351],"hold":[0.236,0.439],"happy":[0.225,0.389]}},"q":{"m":[0.4531,0.3104],"f":[0.3533,0.0455,0.2942,0.321],"top":0.0455,"r":0.1541,"h":{"idle":[0.219,0.881],"talk1":[0.149,0.457],"talk2":[0.095,0.5],"listen":[0.306,0.32],"wait":[0.417,0.741],"ask":[0.099,0.549],"wave":[0.163,0.353],"hold":[0.206,0.44],"happy":[0.209,0.39]}}},
    mei: {"model":"chefmei","f":{"m":[0.4996,0.2941],"f":[0.3453,0.0455,0.309,0.3048],"top":0.0455,"r":0.1463,"h":{"idle":[0.232,0.898],"talk1":[0.13,0.463],"talk2":[0.089,0.513],"listen":[0.298,0.304],"wait":[0.478,0.757],"ask":[0.094,0.565],"wave":[0.144,0.346],"hold":[0.204,0.444],"happy":[0.191,0.385]}},"q":{"m":[0.4529,0.2943],"f":[0.3536,0.0455,0.2943,0.305],"top":0.0455,"r":0.1464,"h":{"idle":[0.239,0.893],"talk1":[0.109,0.463],"talk2":[0.088,0.514],"listen":[0.291,0.306],"wait":[0.405,0.756],"ask":[0.091,0.566],"wave":[0.134,0.348],"hold":[0.168,0.445],"happy":[0.172,0.386]}}},
    ctom: {"model":"athlete","f":{"m":[0.5006,0.2765],"f":[0.3443,0.0455,0.3091,0.2873],"top":0.0455,"r":0.1379,"h":{"idle":[0.246,0.887],"talk1":[0.131,0.438],"talk2":[0.085,0.487],"listen":[0.296,0.288],"wait":[0.487,0.738],"ask":[0.084,0.54],"wave":[0.134,0.328],"hold":[0.202,0.419],"happy":[0.185,0.366]}},"q":{"m":[0.4538,0.2767],"f":[0.3527,0.0455,0.2942,0.2874],"top":0.0455,"r":0.138,"h":{"idle":[0.253,0.883],"talk1":[0.116,0.439],"talk2":[0.104,0.488],"listen":[0.291,0.29],"wait":[0.413,0.738],"ask":[0.104,0.542],"wave":[0.126,0.331],"hold":[0.174,0.42],"happy":[0.171,0.368]}}},
    skier: {"model":"skierF","f":{"m":[0.5002,0.3188],"f":[0.3587,0.0455,0.2818,0.3295],"top":0.0455,"r":0.1582,"h":{"idle":[0.25,0.895],"talk1":[0.135,0.464],"talk2":[0.091,0.511],"listen":[0.294,0.317],"wait":[0.48,0.753],"ask":[0.093,0.562],"wave":[0.137,0.356],"hold":[0.204,0.446],"happy":[0.188,0.393]}},"q":{"m":[0.4535,0.319],"f":[0.3663,0.0455,0.2682,0.3296],"top":0.0455,"r":0.1582,"h":{"idle":[0.257,0.891],"talk1":[0.119,0.465],"talk2":[0.094,0.512],"listen":[0.288,0.319],"wait":[0.408,0.752],"ask":[0.093,0.562],"wave":[0.129,0.358],"hold":[0.175,0.447],"happy":[0.173,0.395]}}},
    skye: {"model":"weather","f":{"m":[0.5008,0.2805],"f":[0.3492,0.0455,0.3,0.2913],"top":0.0455,"r":0.1398,"h":{"idle":[0.222,0.889],"talk1":[0.135,0.458],"talk2":[0.092,0.505],"listen":[0.293,0.307],"wait":[0.475,0.747],"ask":[0.095,0.556],"wave":[0.134,0.346],"hold":[0.205,0.44],"happy":[0.186,0.386]}},"q":{"m":[0.454,0.2807],"f":[0.3573,0.0455,0.2856,0.2914],"top":0.0455,"r":0.1399,"h":{"idle":[0.232,0.884],"talk1":[0.118,0.459],"talk2":[0.094,0.506],"listen":[0.286,0.309],"wait":[0.405,0.746],"ask":[0.095,0.556],"wave":[0.123,0.349],"hold":[0.175,0.441],"happy":[0.169,0.387]}}},
    wken: {"model":"scientist","f":{"m":[0.501,0.2805],"f":[0.3449,0.0455,0.3091,0.2913],"top":0.0455,"r":0.1398,"h":{"idle":[0.214,0.891],"talk1":[0.15,0.425],"talk2":[0.098,0.47],"listen":[0.287,0.298],"wait":[0.501,0.73],"ask":[0.089,0.522],"wave":[0.147,0.315],"hold":[0.22,0.408],"happy":[0.202,0.355]}},"q":{"m":[0.4542,0.2807],"f":[0.3533,0.0455,0.2942,0.2914],"top":0.0455,"r":0.1399,"h":{"idle":[0.223,0.886],"talk1":[0.136,0.426],"talk2":[0.101,0.471],"listen":[0.282,0.3],"wait":[0.43,0.729],"ask":[0.091,0.522],"wave":[0.136,0.318],"hold":[0.195,0.409],"happy":[0.185,0.357]}}},
    monk: {"model":"monk","f":{"m":[0.5008,0.2626],"f":[0.3288,0.0455,0.3432,0.2734],"top":0.0455,"r":0.1312,"h":{"idle":[0.18,0.922],"talk1":[0.115,0.365],"talk2":[0.082,0.389],"listen":[0.29,0.267],"wait":[0.502,0.756],"ask":[0.091,0.418],"wave":[0.179,0.306],"hold":[0.179,0.364],"happy":[0.164,0.349]}},"q":{"m":[0.454,0.2628],"f":[0.3382,0.0454,0.3267,0.2737],"top":0.0454,"r":0.1314,"h":{"idle":[0.189,0.916],"talk1":[0.106,0.367],"talk2":[0.094,0.391],"listen":[0.28,0.269],"wait":[0.431,0.756],"ask":[0.118,0.421],"wave":[0.186,0.308],"hold":[0.163,0.365],"happy":[0.158,0.351]}}},
    ivy: {"model":"scientistF2","f":{"m":[0.5016,0.2576],"f":[0.3481,0.0455,0.3046,0.2685],"top":0.0455,"r":0.1289,"h":{"idle":[0.22,0.87],"talk1":[0.136,0.422],"talk2":[0.089,0.472],"listen":[0.299,0.268],"wait":[0.482,0.724],"ask":[0.089,0.526],"wave":[0.137,0.31],"hold":[0.206,0.403],"happy":[0.189,0.349]}},"q":{"m":[0.4548,0.2578],"f":[0.3563,0.0454,0.29,0.2688],"top":0.0454,"r":0.129,"h":{"idle":[0.23,0.866],"talk1":[0.119,0.424],"talk2":[0.091,0.473],"listen":[0.293,0.27],"wait":[0.409,0.724],"ask":[0.089,0.526],"wave":[0.128,0.313],"hold":[0.177,0.404],"happy":[0.173,0.351]}}},
    green: {"model":"momC","f":{"m":[0.5,0.2626],"f":[0.3471,0.0455,0.3046,0.2734],"top":0.0455,"r":0.1312,"h":{"idle":[0.234,0.868],"talk1":[0.152,0.425],"talk2":[0.088,0.472],"listen":[0.304,0.277],"wait":[0.484,0.721],"ask":[0.103,0.525],"wave":[0.154,0.316],"hold":[0.222,0.407],"happy":[0.206,0.354]}},"q":{"m":[0.4533,0.2628],"f":[0.3554,0.0455,0.2899,0.2736],"top":0.0455,"r":0.1313,"h":{"idle":[0.24,0.864],"talk1":[0.135,0.427],"talk2":[0.092,0.473],"listen":[0.298,0.279],"wait":[0.411,0.72],"ask":[0.102,0.526],"wave":[0.145,0.318],"hold":[0.193,0.408],"happy":[0.19,0.356]}}},
  };
  /*__META_END__*/

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const normWho = w => {
    if (!w) return '';
    const k = String(w).trim();
    return WHO_ALIAS[k] || WHO_ALIAS[k.toLowerCase()] || k;
  };
  // 这个人用谁的图：编号（may、kid、lily…）不是长相。先看他自己拍过没有，再看课程里写的长相，都没有才照编号猜
  const artFor = (who, look) => {
    const raw = String(who || '').trim(); if (!raw || PEOPLE.includes(raw)) return raw;
    return look ? normWho(look) : BY_KEY[raw] || normWho(raw);
  };
  const normThing = t => {
    if (!t) return '';
    const k = String(t).trim().toLowerCase();
    return THING_ALIAS[k] || (THINGS.includes(k) ? k : '');
  };

  function placeOf(who, z) {
    if (who) {
      const raw = String(who).trim();
      if (PLACES.includes(raw)) return raw;
      const w = normWho(raw);
      if (WHO_TO_PLACE[w]) return WHO_TO_PLACE[w];
    }
    return Number(z) === 1 ? 'cbeach' : 'beach';
  }

  function has(who) {
    if (!who) return false;
    const raw = String(who).trim().toLowerCase();
    if (PLAYERS.includes(raw)) return true;
    const w = normWho(raw);
    return PEOPLE.includes(w);
  }

  function anchorOf(who, view, pose) {
    const rec = META[who];
    const v = rec && rec[view];
    if (v) return { m: v.m, f: v.f, top: v.top, r: v.r, h: v.h[pose] || v.h.idle || DEF_ANCHOR.h };
    return has(who) ? DEF_ANCHOR : DEF_2D_ANCHOR;
  }

  function plateUrl(place, light, sizeTag) {
    const p = PLACES.includes(place) ? place : 'beach';
    const l = (light === 'eve' && EVE_PLACES.has(p)) ? 'eve' : 'day';
    return ROOT_BASE + 'assets/teach/plates/' + p + '-' + l + '-' + sizeTag + '.webp';
  }

  function personUrl(who, view, pose) {
    if (PLAYERS.includes(who)) {
      const pn = PLAYER_POSES.includes(pose) ? pose : 'idle';
      return ROOT_BASE + 'assets/teach/people/' + who + '-' + (view === 'b' ? 'b' : 'f') + '-' + pn + '.webp';
    }
    if (PEOPLE.includes(who)) {
      const pn = POSES.includes(pose) ? pose : 'idle';
      return ROOT_BASE + 'assets/teach/people/' + who + (view === 'q' ? '-q-' : '-') + pn + '.webp';
    }
    return ROOT_BASE + 'assets/people2d/' + who + '.webp';
  }

  function propUrl(name) {
    return ROOT_BASE + 'assets/teach/plates/prop-' + name + '.webp';
  }

  function monUrl(id) {
    return ROOT_BASE + 'assets/mon2d/' + id + '.webp';
  }

  // ---------- 样式（全部收敛在 .ts 底下，只动 transform / opacity，无模糊滤镜） ----------
  let styleInjected = false;
  function ensureStyle() {
    if (styleInjected || typeof document === 'undefined') return;
    styleInjected = true;
    if (document.getElementById('ts-style')) return;
    const st = document.createElement('style');
    st.id = 'ts-style';
    st.textContent = [
      '.ts{position:absolute;inset:0;z-index:0;pointer-events:none;overflow:hidden;user-select:none;-webkit-user-select:none;contain:layout style;}',
      '.ts *{box-sizing:border-box;pointer-events:none;}',
      '.ts-bg{position:absolute;inset:0;z-index:0;background:linear-gradient(180deg,#5d9ee8 0%,#8dc8f2 44%,#cae8f8 56%,#57add4 74%,#eddcb2 100%);}',
      '.ts-bg.eve{background:linear-gradient(180deg,#6a8ad0 0%,#ebba8d 48%,#ffe4b8 62%,#6d93ad 78%,#d7bd94 100%);}',
      '.ts-plate{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 50%;opacity:0;transition:opacity .38s ease;will-change:opacity;}',
      '.ts-plate.on{opacity:1;}',
      '.ts-plate.cut{transition:none;}',
      '.ts-eve-tint{position:absolute;inset:0;z-index:1;opacity:0;transition:opacity .38s ease;background:linear-gradient(180deg,rgba(116,96,170,.24) 0%,rgba(244,162,97,.30) 48%,rgba(255,204,132,.22) 72%,rgba(95,62,48,.16) 100%);}',
      '.ts-eve-tint.on{opacity:1;}',
      '.ts-door{position:absolute;inset:0;z-index:1;overflow:hidden;}',
      '.ts-door-wrap{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;align-items:stretch;justify-content:center;overflow:hidden;border-radius:18px 18px 4px 4px;border:3px solid #3b2a20;box-shadow:0 6px 0 rgba(59,42,32,.28);background:#ffe7a8;opacity:0;transition:opacity .3s ease;}',
      '.ts-door-wrap.on{opacity:1;}',
      '.ts-door-glow{position:absolute;inset:0;background:radial-gradient(circle at 50% 42%,#fff9dc 0%,#ffd878 55%,rgba(255,206,102,.15) 100%);opacity:0;transition:opacity .55s ease;}',
      '.ts-door-wrap.open .ts-door-glow{opacity:1;}',
      '.ts-door-leaf{position:relative;flex:1;background:linear-gradient(180deg,#9b683e 0%,#7b4f2b 100%);border-inline:1.5px solid #3b2a20;transition:transform .85s cubic-bezier(.22,.9,.3,1);will-change:transform;}',
      '.ts-door-leaf::after{content:"";position:absolute;top:46%;width:10px;height:10px;border-radius:50%;background:#ffc53d;border:2px solid #3b2a20;}',
      '.ts-door-leaf.l::after{right:8px;}',
      '.ts-door-leaf.r::after{left:8px;}',
      '.ts-door-wrap.open .ts-door-leaf.l{transform:translateX(-88%);}',
      '.ts-door-wrap.open .ts-door-leaf.r{transform:translateX(88%);}',
      '.ts-rope{position:absolute;inset:0;z-index:2;overflow:visible;}',
      '.ts-rope svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;}',
      '.ts-rope-line{transition:transform .95s cubic-bezier(.25,.9,.3,1),opacity .55s ease;will-change:transform,opacity;}',
      '.ts-rope.open .ts-rope-line{transform:translateY(-165px);opacity:0;}',
      '.ts-cast{position:absolute;inset:0;z-index:3;}',
      '.ts-actor{position:absolute;left:0;top:0;transform-origin:50% 100%;opacity:0;transition:opacity .28s ease,transform .45s cubic-bezier(.25,.9,.3,1);will-change:transform,opacity;}',
      '.ts-actor.on{opacity:1;}',
      '.ts-actor.cut{transition:none;}',
      '.ts-actor.off{opacity:0;}',
      '.ts.snap .ts-actor{transition:opacity .28s ease;}',
      '.ts.snap .ts-mon{transition:opacity .26s ease;}',
      '.ts-sh{position:absolute;left:50%;bottom:4%;width:68%;height:12%;transform:translateX(-50%);border-radius:50%;background:radial-gradient(ellipse at 50% 50%,rgba(44,32,22,.34) 0%,rgba(44,32,22,.16) 55%,rgba(44,32,22,0) 76%);}',
      '.ts-pbody{position:relative;width:100%;height:100%;transform-origin:50% 96%;animation:ts-breath 3.6s ease-in-out infinite;will-change:transform;}',
      '.ts-pbody.nod{animation:ts-nod .42s ease-in-out infinite;}',
      '.ts-pbody.wave{animation:ts-wave 1.5s ease-in-out infinite;}',
      '.ts-pbody.happy{animation:ts-happy .95s ease-in-out infinite;}',
      '.ts-pimg{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;display:block;}',
      '.ts-pimg.flip{transform:scaleX(-1);}',
      '.ts-mon{position:absolute;left:0;top:0;transform-origin:50% 95%;opacity:0;transition:opacity .26s ease,transform .4s cubic-bezier(.22,.9,.3,1);will-change:transform,opacity;}',
      '.ts-mon.on{opacity:1;}',
      '.ts-mon.on.off{opacity:0;}',
      '.ts-mbody{position:relative;width:100%;height:100%;transform-origin:50% 92%;animation:ts-mbreath 2.6s ease-in-out infinite;will-change:transform;}',
      '.ts-mbody.hop{animation:ts-mhop .78s cubic-bezier(.28,.84,.42,1) 1;}',
      '.ts-mbody.look{animation:ts-mlook 2.8s ease-in-out infinite;}',
      '.ts-mbody.wait{animation:ts-mwait 3.4s ease-in-out infinite;}',
      '.ts-mbody.come{animation:ts-mcome .68s cubic-bezier(.2,.9,.3,1.08) 1;}',
      '.ts-mimg{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;display:block;}',
      '.ts-mimg.flip{transform:scaleX(-1);}',
      '.ts-prop{position:absolute;left:0;top:0;transform-origin:50% 92%;opacity:0;transition:opacity .32s ease,transform .48s cubic-bezier(.2,1.15,.35,1);will-change:transform,opacity;}',
      '.ts-prop.on{opacity:1;}',
      '.ts-prop-glow{position:absolute;inset:-18%;border-radius:50%;background:radial-gradient(circle,rgba(255,232,148,.75) 0%,rgba(255,214,96,.25) 52%,rgba(255,214,96,0) 74%);opacity:0;transition:opacity .4s ease;}',
      '.ts-prop.glow .ts-prop-glow{opacity:1;}',
      '.ts-prop img{position:relative;width:100%;height:100%;object-fit:contain;display:block;}',
      /* 独立使用时的沙丘和草皮（sand: true） */
      '.ts-dune{position:absolute;left:0;right:0;bottom:0;z-index:4;}',
      '.ts-dune.wide{left:auto;top:0;bottom:0;right:0;}',
      '.ts-sand{position:absolute;inset:0;}',
      '.ts-sand>i{position:absolute;inset:0;background:url(' + ROOT_BASE + 'teach/img/sand.webp) 50% 0/max(402px,100%) auto,#faeccd;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 402 40\' preserveAspectRatio=\'none\'%3E%3Cpath d=\'M0,24C46,9 98,5 168,11S318,30 402,12V40H0Z\'/%3E%3C/svg%3E") 0 0/100% 40px no-repeat,linear-gradient(#000,#000) 0 39px/100% calc(100% - 39px) no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 402 40\' preserveAspectRatio=\'none\'%3E%3Cpath d=\'M0,24C46,9 98,5 168,11S318,30 402,12V40H0Z\'/%3E%3C/svg%3E") 0 0/100% 40px no-repeat,linear-gradient(#000,#000) 0 39px/100% calc(100% - 39px) no-repeat;}',
      '.ts-dune.wide .ts-sand>i{-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 40 402\' preserveAspectRatio=\'none\'%3E%3Cpath d=\'M22,0C9,54 5,112 11,180S28,318 14,402H40V0Z\'/%3E%3C/svg%3E") 0 0/40px 100% no-repeat,linear-gradient(#000,#000) 39px 0/calc(100% - 39px) 100% no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 40 402\' preserveAspectRatio=\'none\'%3E%3Cpath d=\'M22,0C9,54 5,112 11,180S28,318 14,402H40V0Z\'/%3E%3C/svg%3E") 0 0/40px 100% no-repeat,linear-gradient(#000,#000) 39px 0/calc(100% - 39px) 100% no-repeat;}',
      '.ts-sand>svg.edge-h{position:absolute;left:0;top:0;width:100%;height:40px;}',
      '.ts-sand>svg.edge-v{position:absolute;left:0;top:0;width:40px;height:100%;display:none;}',
      '.ts-dune.wide .ts-sand>svg.edge-h{display:none;}',
      '.ts-dune.wide .ts-sand>svg.edge-v{display:block;}',
      '.ts-grass{position:absolute;left:0;right:0;bottom:calc(100% - 46px);height:135px;z-index:-1;background:url(' + ROOT_BASE + 'teach/img/grass.webp) 50% 100%/100% 100% no-repeat;}',
      '.ts-dune.large .ts-grass{height:170px;background-image:url(' + ROOT_BASE + 'teach/img/grass-wide.webp);}',
      '.ts-dune.wide .ts-grass{display:none;}',
      /* 动效关键帧 */
      '@keyframes ts-breath{0%,100%{transform:translateY(0) scaleY(1);}50%{transform:translateY(-2px) scaleY(1.008);}}',
      '@keyframes ts-nod{0%,100%{transform:translateY(0) rotate(0deg);}50%{transform:translateY(-3.5px) rotate(-1.1deg);}}',
      '@keyframes ts-wave{0%,100%{transform:rotate(0deg);}35%{transform:rotate(1.4deg) translateY(-2px);}70%{transform:rotate(-1.2deg) translateY(-1px);}}',
      '@keyframes ts-happy{0%,100%{transform:translateY(0) scale(1,1);}40%{transform:translateY(-6px) scale(.985,1.02);}70%{transform:translateY(0) scale(1.015,.985);}}',
      '@keyframes ts-mbreath{0%,100%{transform:translateY(0) scale(1,1);}50%{transform:translateY(-2px) scale(1.03,.97);}}',
      '@keyframes ts-mhop{0%{transform:translateY(0) scale(1,1);}16%{transform:translateY(3px) scale(1.08,.90);}38%{transform:translateY(-24px) scale(.95,1.07);}56%{transform:translateY(2px) scale(1.06,.93);}76%{transform:translateY(-14px) scale(.97,1.04);}100%{transform:translateY(0) scale(1,1);}}',
      '@keyframes ts-mlook{0%,100%{transform:translateY(-3px) rotate(-4deg) scale(1.01);}50%{transform:translateY(-6px) rotate(-6.5deg) scale(1.025);}}',
      '@keyframes ts-mwait{0%,100%{transform:translateY(6px) scale(1.03,.95);}50%{transform:translateY(7px) scale(1.05,.93);}}',
      '@keyframes ts-mcome{0%{transform:translateX(-64px) translateY(0) scale(.94,1.05);}35%{transform:translateX(-30px) translateY(-18px) scale(.96,1.05);}68%{transform:translateX(-6px) translateY(-10px) scale(1.02,.98);}100%{transform:translateX(0) translateY(0) scale(1,1);}}',
      /* 减少动态效果 */
      '.ts.ts-calm .ts-pbody,.ts.ts-calm .ts-mbody{animation:none !important;}',
      '.ts.ts-calm .ts-plate,.ts.ts-calm .ts-actor,.ts.ts-calm .ts-mon,.ts.ts-calm .ts-prop,.ts.ts-calm .ts-rope-line,.ts.ts-calm .ts-door-leaf,.ts.ts-calm .ts-door-wrap{transition-duration:.2s !important;}',
      '@media (prefers-reduced-motion:reduce){.ts .ts-pbody,.ts .ts-mbody{animation:none !important;}}',
    ].join('\n');
    document.head.appendChild(st);
  }

  function mk(tag, cls) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  const imgCache = new Map();
  function loadImg(url) {
    if (!url) return Promise.resolve(false);
    if (imgCache.has(url)) return imgCache.get(url);
    const pr = new Promise(res => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => res(true);
      im.onerror = () => res(false);
      im.src = url;
    });
    imgCache.set(url, pr);
    return pr;
  }

  // ---------- 主入口：TeachStage.create ----------
  function create(el, opts) {
    if (!el) throw new Error('TeachStage.create 需要容器 el');
    opts = opts || {};
    ensureStyle();

    const sysReduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reduced = opts.reduced != null ? !!opts.reduced : !!sysReduced;
    const drawSand = opts.sand !== false;
    const flipDefault = !!opts.flip;
    const artOf = who => {
      const raw = String(who || '').trim();
      let lk = ''; try { lk = typeof opts.look === 'function' ? opts.look(raw) : ''; } catch (e) { /* 查不到就照编号 */ }
      return artFor(raw, lk);
    };

    const stage = mk('div', 'ts' + (reduced ? ' ts-calm' : ''));
    stage.setAttribute('aria-hidden', 'true');

    const bg = mk('div', 'ts-bg');
    const plateA = mk('img', 'ts-plate');
    const plateB = mk('img', 'ts-plate');
    const eveTint = mk('div', 'ts-eve-tint');
    bg.append(plateA, plateB, eveTint);

    const doorLayer = mk('div', 'ts-door');
    const ropeLayer = mk('div', 'ts-rope');
    const castLayer = mk('div', 'ts-cast');

    stage.append(bg, doorLayer, ropeLayer, castLayer);

    let duneEl = null;
    if (drawSand) {
      duneEl = mk('div', 'ts-dune');
      const grass = mk('div', 'ts-grass');
      const sand = mk('div', 'ts-sand');
      const si = mk('i');
      sand.appendChild(si);
      sand.insertAdjacentHTML('beforeend',
        '<svg class="edge-h" viewBox="0 0 402 40" preserveAspectRatio="none"><path d="M0,24C46,9 98,5 168,11S318,30 402,12" fill="none" stroke="#3b2a20" stroke-width="2.6"/></svg>' +
        '<svg class="edge-v" viewBox="0 0 40 402" preserveAspectRatio="none"><path d="M22,0C9,54 5,112 11,180S28,318 14,402" fill="none" stroke="#3b2a20" stroke-width="2.6"/></svg>');
      duneEl.append(grass, sand);
      stage.appendChild(duneEl);
    }

    // 放到 el 最底下（z-index: 0）
    if (el.firstChild) el.insertBefore(stage, el.firstChild);
    else el.appendChild(stage);

    // 状态
    let viewW = 402, viewH = 874, wide = false, small = false, large = false;
    let duneH = opts.dune != null ? Math.max(0, +opts.dune) : 0;
    let hasExplicitDune = opts.dune != null;
    let curPlace = 'beach', curLight = opts.light === 'eve' ? 'eve' : 'day';
    let curSizeTag = 'p', activePlate = 0, placeSeq = 0;

    // 人物 / 怪兽 / 主角 / 道具 / 机关
    const people = new Map();       // who -> { who, baked, state, curPose, side, size, el, body, img, box, shiftX, talkOn, talkTimer, talkIdx, lastLevel }
    let lastWho = null;
    let monsterObj = null;          // { id, state, side, size, el, body, img, box, timer }
    let playerObj = null;           // { look, view, state, size, el, body, img, box }
    const propsMap = new Map();     // name -> { name, el, img, box }
    let ropeState = null;           // { open: bool, pts: [{x,y},{x,y}] }
    let hallState = null;           // { open: bool, el }
    let pendingSkips = [];
    let destroyed = false;

    function measure() {
      const w = el.clientWidth || el.getBoundingClientRect().width || 402;
      const h = el.clientHeight || el.getBoundingClientRect().height || 874;
      viewW = w; viewH = h;
      wide = w > h && w >= 540;
      small = wide ? (h <= 500) : (h <= 720 || w <= 375);
      large = !small && w >= 700 && h >= 700;
      if (!hasExplicitDune) duneH = Math.round(h * (small ? 0.36 : 0.34));
    }

    function sizeTag() {
      return wide ? 'w' : (large ? 't' : 'p');
    }

    function getBox() {
      if (wide) {
        let dw = Math.max(320, Math.round(viewW * 0.45));
        const kd = el.querySelector('.te-dune');
        if (kd && kd.offsetWidth > 160) dw = Math.round(kd.offsetWidth);
        const sw = Math.max(200, Math.round(viewW - dw));
        return {
          wide: true,
          scene: { x: 0, y: 0, w: sw, h: Math.round(viewH) },
          dune: { x: sw, y: 0, w: Math.round(viewW - sw), h: Math.round(viewH) },
        };
      }
      const dh = clamp(Math.round(duneH), 0, Math.round(viewH * 0.78));
      const sh = Math.max(120, Math.round(viewH - dh));
      return {
        wide: false,
        scene: { x: 0, y: 0, w: Math.round(viewW), h: sh },
        dune: { x: 0, y: sh, w: Math.round(viewW), h: dh },
      };
    }

    // ---------- 摆位计算 ----------
    function layoutDune() {
      if (!duneEl) return;
      const b = getBox();
      duneEl.classList.toggle('wide', b.wide);
      duneEl.classList.toggle('large', large);
      if (b.wide) {
        duneEl.style.height = '100%';
        duneEl.style.width = b.dune.w + 'px';
      } else {
        duneEl.style.width = '100%';
        duneEl.style.height = b.dune.h + 'px';
      }
    }

    function layoutPeople() {
      const b = getBox(), sc = b.scene;
      const active = [...people.values()];
      const twoSide = active.length >= 2 && active.every(p => p.side !== 'front');

      for (const p of active) {
        const isFront = p.side === 'front';
        const aspect = p.baked ? (isFront ? 460 / 600 : 360 / 470) : 0.75;
        let ph;
        if (isFront) {
          ph = wide
            ? clamp(sc.h * 0.74, 210, Math.min(sc.h * 0.86, sc.w * 0.92))
            : clamp(sc.h * 0.62, 200, Math.min(sc.h * 0.76, sc.w * 0.96));
        } else {
          ph = wide
            ? clamp(sc.h * 0.64, 185, Math.min(sc.h * 0.76, sc.w * 0.74))
            : clamp(sc.h * 0.54, 165, Math.min(sc.h * 0.66, sc.w * 0.72));
        }
        ph *= (p.size || 1);
        let fracX = 0.50;
        if (p.side === 'right') fracX = twoSide ? 0.76 : 0.73;
        else if (p.side === 'left') fracX = twoSide ? 0.24 : 0.27;
        const cx = sc.x + sc.w * fracX + (p.shiftX || 0) * sc.w;
        // 下沿略微探入草皮和沙丘边沿后方，避免人物悬空或露截断面
        const bottomOf = q => sc.y + sc.h + (wide ? 16 : (isFront ? Math.min(44, q * 0.12) : Math.min(36, q * 0.11)));
        const boxAt = (q, dx) => ({ x: Math.round(cx + dx - q * aspect / 2), y: Math.round(bottomOf(q) - q), w: Math.round(q * aspect), h: Math.round(q) });
        // 脸不许被风筝、牌子挡住：先缩小，再往外挪一点，还不行这一屏就不站人
        let bx = boxAt(ph, 0), off = false;
        if (avoidRects.length && p.baked) {
          const a = anchorOf(p.who, isFront ? 'f' : 'q', p.curPose);
          const flipped = p.side === 'left';
          const hits = (b0, tails) => {
            const fx = b0.x + b0.w * (flipped ? 1 - a.f[0] - a.f[2] : a.f[0]), fw = b0.w * a.f[2];
            const y0 = b0.y + b0.h * a.top, y1 = b0.y + b0.h * (a.f[1] + a.f[3]);
            return avoidRects.some(r => (tails || !r.tail) && r.x < fx + fw + 4 && r.x + r.w > fx - 4 && r.y < y1 && r.y + r.h > y0 - 4);
          };
          const least = Math.max(wide ? 120 : 112, ph * 0.5), out = p.side === 'left' ? -1 : (p.side === 'right' ? 1 : 0);
          // 先连飘带也让开（只小一点点、挪一点点）；不行就只让开风筝和牌子
          search:
          for (const tails of (avoidRects.some(r => r.tail) ? [true, false] : [false])) {
            for (const dx of (out ? [0, 0.05, 0.1] : [0])) {
              for (let q = ph; q >= (tails ? Math.max(least, ph * 0.78) : least); q -= Math.max(4, ph * 0.03)) {
                const t = boxAt(q, out * dx * sc.w);
                if (!hits(t, tails)) { bx = t; off = false; break search; }
              }
              off = true;
            }
          }
        }
        p.el.classList.toggle('off', off);
        p.off = off;

        p.box = bx;
        p.el.style.width = p.box.w + 'px';
        p.el.style.height = p.box.h + 'px';
        p.el.style.transform = 'translate3d(' + p.box.x + 'px,' + p.box.y + 'px,0)';
        p.el.style.zIndex = isFront ? '5' : '4';

        const view = isFront ? 'f' : 'q';
        const flip = p.side === 'left' && p.baked;
        p.img.classList.toggle('flip', flip);
        p.view = view;
        p.flip = flip;
      }
      posed();
    }

    // 怪兽和主角也让开风筝：f = 脸（后脑勺）在图里的范围 [左, 宽, 上, 高]；缩小、往边上挪，都不行返回 null
    function clearOf(boxAt, f, size, least, shifts) {
      for (const dx of shifts) {
        for (let q = size; q >= least; q -= Math.max(3, size * 0.04)) {
          const t = boxAt(q, dx), x0 = t.x + t.w * f[0], x1 = x0 + t.w * f[1], y0 = t.y + t.h * f[2], y1 = y0 + t.h * f[3];
          if (!avoidRects.some(r => !r.tail && r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0)) return t;
        }
      }
      return null;
    }

    function layoutMonster() {
      if (!monsterObj) return;
      const b = getBox(), sc = b.scene;
      let side = monsterObj.side;
      if (!side) {
        const hasLeft = [...people.values()].some(p => p.side === 'left');
        const hasRight = [...people.values()].some(p => p.side === 'right');
        if (hasLeft && !hasRight) side = 'right';
        else if (hasRight && !hasLeft) side = 'left';
        else side = flipDefault ? 'right' : 'left';
      }
      const mh = clamp(sc.h * (wide ? 0.30 : 0.27), 86, Math.min(sc.w * 0.34, 185)) * (monsterObj.size || 1);
      const mw = mh;
      const fracX = side === 'right' ? 0.80 : 0.20;
      let cx = sc.x + sc.w * fracX;
      // 拦路绳的木桩在 8% / 92%（layoutRope）：怪兽别站在木桩上，往里让开（它比木桩靠前，叠在一起看着像穿过去了）
      if (ropeState && ropeState.pts) { const gap = 7 + 8 + mw / 2; cx = side === 'right' ? Math.min(cx, sc.x + sc.w * 0.92 - gap) : Math.max(cx, sc.x + sc.w * 0.08 + gap); }
      const bottomY = sc.y + sc.h + (wide ? -6 : 16);
      const boxAt = (q, dx) => ({ x: Math.round(cx + dx * sc.w - q / 2), y: Math.round(bottomY - q), w: Math.round(q), h: Math.round(q) });
      const out = side === 'right' ? 1 : -1;
      const clear = avoidRects.length ? clearOf(boxAt, [0.14, 0.72, 0.04, 0.5], mh, Math.max(54, mh * 0.5), [0, out * 0.05, out * 0.09]) : boxAt(mw, 0);

      monsterObj.box = clear || boxAt(mw, 0);
      monsterObj.el.classList.toggle('off', !clear);
      monsterObj.resolvedSide = side;
      monsterObj.el.style.width = monsterObj.box.w + 'px';
      monsterObj.el.style.height = monsterObj.box.h + 'px';
      monsterObj.el.style.transform = 'translate3d(' + monsterObj.box.x + 'px,' + monsterObj.box.y + 'px,0)';
      monsterObj.el.style.zIndex = '6';
      monsterObj.img.classList.toggle('flip', side === 'right');
    }

    function layoutPlayer() {
      if (!playerObj) return;
      const b = getBox(), sc = b.scene;
      const isBack = playerObj.view !== 'front';
      const aspect = 420 / 550;
      const ph = (isBack
        ? clamp(sc.h * (wide ? 0.44 : 0.36), 125, Math.min(sc.w * 0.56, 235))
        : clamp(sc.h * (wide ? 0.70 : 0.58), 185, Math.min(sc.w * 0.88, 360))) * (playerObj.size || 1);
      const pw = ph * aspect;
      const cx = sc.x + sc.w * (isBack ? 0.36 : 0.50);
      const sink = wide ? 14 : (isBack ? 32 : 38);
      const bottomY = sc.y + sc.h + sink;
      const boxAt = (q, dx) => ({ x: Math.round(cx + dx * sc.w - q * aspect / 2), y: Math.round(bottomY - q), w: Math.round(q * aspect), h: Math.round(q) });
      // 背影（收尾那一页）：整个人都不让风筝压着——先试原来的位置，再往左挪、缩小（最小六成）；都不行这一屏就不站人，不露半个身子。
      // 风筝是菱形的，四个角是空的：左右各让进去一点；上下多留 8 像素，风筝会飘。图里的人占宽 BODY 这一段
      let spot = null;
      if (isBack && avoidRects.length) {
        const BODY = [0.12, 0.88];
        const hit = t => avoidRects.some(r => !r.tail && r.x + r.w * 0.05 < t.x + t.w * BODY[1] && r.x + r.w * 0.95 > t.x + t.w * BODY[0] && r.y + r.h * 0.08 < t.y + t.h && r.y + r.h * 0.9 + 8 > t.y + t.h * 0.02);
        for (let q = ph; q >= ph * 0.6 && !spot; q -= Math.max(3, ph * 0.04)) {
          for (let dx = 0; dx > -0.36; dx -= 0.02) {
            const t = boxAt(q, dx);
            if (t.x + t.w * BODY[0] < 4) break;
            if (!hit(t)) { spot = t; break; }
          }
        }
      }
      playerObj.el.classList.toggle('off', isBack && avoidRects.length > 0 && !spot);
      playerObj.box = spot || (!isBack && avoidRects.length && clearOf(boxAt, [0.3, 0.4, 0.02, 0.26], ph, ph * 0.72, [0])) || boxAt(ph, 0);
      playerObj.el.style.width = playerObj.box.w + 'px';
      playerObj.el.style.height = playerObj.box.h + 'px';
      playerObj.el.style.transform = 'translate3d(' + playerObj.box.x + 'px,' + playerObj.box.y + 'px,0)';
      playerObj.el.style.zIndex = isBack ? '7' : '5';
    }

    function layoutProps() {
      const b = getBox(), sc = b.scene;
      const activePeople = [...people.values()];
      const mainP = activePeople[0];
      let idx = 0;
      for (const pr of propsMap.values()) {
        const isShell = pr.name === 'shell';
        const isStall = pr.name === 'stall';
        const sz = clamp(sc.h * (isStall ? 0.34 : isShell ? 0.24 : 0.22), 76, isStall ? 210 : 148);
        let fracX = 0.50;
        if (isShell) fracX = 0.50;
        else if (mainP && mainP.side === 'right') fracX = 0.44 - idx * 0.14;
        else if (mainP && mainP.side === 'left') fracX = 0.56 + idx * 0.14;
        else fracX = 0.74 - idx * 0.16;
        const cx = sc.x + sc.w * clamp(fracX, 0.18, 0.82);
        const bottomY = sc.y + sc.h + (wide ? -6 : 10);
        const left = Math.round(cx - sz / 2);
        const top = Math.round(bottomY - sz);
        pr.box = { x: left, y: top, w: Math.round(sz), h: Math.round(sz) };
        pr.el.style.width = pr.box.w + 'px';
        pr.el.style.height = pr.box.h + 'px';
        pr.el.style.transform = 'translate3d(' + pr.box.x + 'px,' + pr.box.y + 'px,0)';
        pr.el.style.zIndex = '6';
        idx++;
      }
    }

    function layoutRope() {
      if (!ropeState) return;
      const b = getBox(), sc = b.scene;
      const y = Math.round(sc.y + sc.h * (wide ? 0.72 : 0.76));
      const lx = Math.round(sc.x + sc.w * 0.08);
      const rx = Math.round(sc.x + sc.w * 0.92);
      const midX = Math.round((lx + rx) / 2);
      const sagY = y + Math.round(Math.min(34, sc.h * 0.055));
      ropeState.pts = [{ x: lx, y }, { x: rx, y }];

      const flags = ['#d9592a', '#ffc53d', '#1b7a99', '#47903f', '#85468a', '#d9592a', '#ffc53d', '#1b7a99'];
      let flSvg = '';
      for (let i = 0; i < flags.length; i++) {
        const t = (i + 0.5) / flags.length;
        const fx = (1 - t) * (1 - t) * lx + 2 * (1 - t) * t * midX + t * t * rx;
        const fy = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * sagY + t * t * y;
        const dx = 2 * (1 - t) * (midX - lx) + 2 * t * (rx - midX);
        const dy = 2 * (1 - t) * (sagY - y) + 2 * t * (y - sagY);
        const ang = (Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1);
        flSvg += '<polygon points="-8,0 8,0 0,18" fill="' + flags[i] + '" stroke="#3b2a20" stroke-width="1.8" transform="translate(' + fx.toFixed(1) + ',' + fy.toFixed(1) + ') rotate(' + ang + ')"/>';
      }
      const postH = Math.round(Math.min(115, sc.h * 0.24));
      ropeLayer.innerHTML =
        '<svg viewBox="0 0 ' + Math.round(viewW) + ' ' + Math.round(viewH) + '" preserveAspectRatio="none">' +
        '<g class="ts-posts">' +
        '<rect x="' + (lx - 7) + '" y="' + (y - 8) + '" width="14" height="' + postH + '" rx="5" fill="#9b683e" stroke="#3b2a20" stroke-width="2.4"/>' +
        '<circle cx="' + lx + '" cy="' + (y - 8) + '" r="8" fill="#ffc53d" stroke="#3b2a20" stroke-width="2.2"/>' +
        '<rect x="' + (rx - 7) + '" y="' + (y - 8) + '" width="14" height="' + postH + '" rx="5" fill="#9b683e" stroke="#3b2a20" stroke-width="2.4"/>' +
        '<circle cx="' + rx + '" cy="' + (y - 8) + '" r="8" fill="#ffc53d" stroke="#3b2a20" stroke-width="2.2"/>' +
        '</g>' +
        '<g class="ts-rope-line">' +
        flSvg +
        '<path d="M' + lx + ',' + y + ' Q' + midX + ',' + sagY + ' ' + rx + ',' + y + '" fill="none" stroke="#5f140d" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M' + lx + ',' + y + ' Q' + midX + ',' + sagY + ' ' + rx + ',' + y + '" fill="none" stroke="#d0382a" stroke-width="3.8" stroke-linecap="round"/>' +
        '</g></svg>';
      ropeLayer.classList.toggle('open', !!ropeState.open);
    }

    function layoutHall() {
      if (!hallState || !hallState.el) return;
      const b = getBox(), sc = b.scene;
      const dw = Math.round(clamp(sc.w * 0.42, 120, 220));
      const dh = Math.round(clamp(sc.h * 0.36, 130, 240));
      hallState.el.style.width = dw + 'px';
      hallState.el.style.height = dh + 'px';
      hallState.el.style.left = Math.round(sc.x + sc.w * 0.50) + 'px';
      hallState.el.style.top = Math.round(sc.y + sc.h * 0.68) + 'px';
    }

    // 这一屏天上有什么（风筝、牌子的框），人要让开
    let avoidRects = [];
    function avoid(list) {
      const next = (list || []).filter(r => r && r.w > 0 && r.h > 0);
      if (JSON.stringify(next) === JSON.stringify(avoidRects)) return;
      avoidRects = next;
      snap();
      layoutPeople();
      layoutMonster();
      layoutPlayer();
      layoutProps();
      void stage.offsetWidth;   // 当场算数：机器忙、60 毫秒里一帧都没画出来的时候，也不慢慢滑过去
    }
    // 沙丘高度变了：人和怪兽当场跟过去，不慢慢滑（滑的时候裤脚的断面会露在草上面）
    let snapTimer = 0;
    function snap() {
      stage.classList.add('snap');
      clearTimeout(snapTimer);
      snapTimer = setTimeout(() => stage.classList.remove('snap'), 60);
    }
    // 换一屏：上一屏站着的人先记下来，新的一屏没再叫到的，摆好沙丘时请走
    let stale = null;
    function scene() {
      stale = new Set(people.keys());
      if (playerObj) stale.add('player');
      avoidRects = [];
    }
    function sweep() {
      if (!stale) return;
      const old = stale;
      stale = null;
      old.forEach(k => { if (k === 'player') player(null); else if (people.has(k)) person(k, null); });
    }

    function relayout() {
      if (destroyed) return;
      measure();
      layoutDune();
      layoutPeople();
      layoutMonster();
      layoutPlayer();
      layoutProps();
      layoutRope();
      layoutHall();
      const nextTag = sizeTag();
      if (nextTag !== curSizeTag) {
        curSizeTag = nextTag;
        setPlace(curPlace, { light: curLight, cut: true });
      }
    }

    // ---------- 1. 地方背景 ----------
    function setPlace(name, o) {
      o = o || {};
      const target = placeOf(name);
      const light = o.light ? (o.light === 'eve' ? 'eve' : 'day') : curLight;
      const cut = !!o.cut || reduced;
      curPlace = target;
      curLight = light;
      curSizeTag = sizeTag();
      bg.classList.toggle('eve', light === 'eve');

      const seq = ++placeSeq;
      const candidates = [plateUrl(target, light, curSizeTag)];
      if (light === 'eve' && !EVE_PLACES.has(target)) candidates[0] = plateUrl(target, 'day', curSizeTag);
      if (target !== 'beach') candidates.push(plateUrl('beach', light, curSizeTag));
      if (light === 'eve') candidates.push(plateUrl('beach', 'day', curSizeTag));

      const needTint = light === 'eve' && !EVE_PLACES.has(target);

      return (async () => {
        let chosen = null;
        for (const u of candidates) {
          if (await loadImg(u)) { chosen = u; break; }
          if (seq !== placeSeq || destroyed) return;
        }
        if (seq !== placeSeq || destroyed) return;

        const nextEl = activePlate === 0 ? plateB : plateA;
        const prevEl = activePlate === 0 ? plateA : plateB;
        if (!chosen) {
          plateA.classList.remove('on');
          plateB.classList.remove('on');
          eveTint.classList.toggle('on', light === 'eve');
          return;
        }
        nextEl.classList.toggle('cut', cut);
        prevEl.classList.toggle('cut', cut);
        nextEl.src = chosen;
        if (cut) {
          nextEl.classList.add('on');
          prevEl.classList.remove('on');
        } else {
          // 下一帧淡入，让浏览器先应用新图
          void nextEl.offsetWidth;
          nextEl.classList.add('on');
          prevEl.classList.remove('on');
        }
        eveTint.classList.toggle('on', needTint);
        activePlate = 1 - activePlate;
      })();
    }

    // ---------- 2. 人物 ----------
    function applyPersonPose(p, poseName) {
      const targetPose = poseName === 'talk' ? 'talk1' : (POSES.includes(poseName) ? poseName : 'idle');
      const view = p.side === 'front' ? 'f' : 'q';
      const url = personUrl(p.who, view, targetPose);
      p.curPose = targetPose;

      // 身体微动：波浪招手、高兴轻跳、2D 兜底说话点头
      p.body.classList.toggle('wave', !reduced && p.state === 'wave' && !p.talkOn);
      p.body.classList.toggle('happy', !reduced && p.state === 'happy' && !p.talkOn);
      p.body.classList.toggle('nod', !reduced && !p.baked && p.talkOn);

      if (p.img.dataset.url === url) return;
      p.img.dataset.url = url;
      loadImg(url).then(ok => {
        if (destroyed || p.img.dataset.url !== url) return;
        if (ok) {
          p.img.src = url;
          p.el.classList.add('on'); posed();
        } else if (p.baked) {
          // 兜底到 2D 立绘
          const fb = ROOT_BASE + 'assets/people2d/' + (META[p.who] ? META[p.who].model : p.who) + '.webp';
          loadImg(fb).then(ok2 => {
            if (!destroyed && ok2) { p.baked = false; p.img.src = fb; p.el.classList.add('on'); }
          });
        }
      });
    }

    function stopPersonTalk(p) {
      if (p.talkTimer) { clearTimeout(p.talkTimer); p.talkTimer = null; }
      p.talkOn = false;
      p.body.classList.remove('nod');
    }

    function person(who, state, o) {
      if (!who) return;
      const w = artOf(who);
      if (state === null) {
        const old = people.get(w);
        if (!old) return;
        stopPersonTalk(old);
        old.el.classList.remove('on');
        const elToRm = old.el;
        people.delete(w);
        if (lastWho === w) lastWho = people.size ? [...people.keys()].pop() : null;
        setTimeout(() => { if (elToRm.parentNode) elToRm.remove(); }, reduced ? 60 : 260);
        layoutPeople();
        layoutMonster();
        layoutProps();
        return;
      }

      o = o || {};
      const stName = state || 'idle';
      let p = people.get(w);
      const isNew = !p;
      if (!p) {
        const act = mk('div', 'ts-actor');
        const sh = mk('div', 'ts-sh');
        const body = mk('div', 'ts-pbody');
        const img = mk('img', 'ts-pimg');
        img.onload = posed;   // 图真换上了再擦一次线，不然那一帧线还在脸上
        img.alt = '';
        body.appendChild(img);
        act.append(sh, body);
        castLayer.appendChild(act);
        p = {
          who: w, baked: PEOPLE.includes(w), state: stName, curPose: 'idle',
          side: o.side || (flipDefault ? 'left' : 'right'),
          size: o.size || 1, shiftX: 0, el: act, body, img, box: null,
          view: 'q', flip: false, talkOn: false, talkTimer: null, talkIdx: 0, lastLevelAt: 0,
        };
        people.set(w, p);
      } else {
        p.state = stName;
        if (o.side) p.side = o.side;
        if (o.size != null) p.size = o.size;
      }
      lastWho = w;
      if (stale) stale.delete(w);

      // 如果有新人站到正中 front，把同在 front 的旧人请走
      if (p.side === 'front') {
        for (const [k, other] of [...people.entries()]) {
          if (k !== w && other.side === 'front') person(k, null);
        }
      }

      layoutPeople();
      layoutMonster();
      layoutProps();
      applyPersonPose(p, p.talkOn ? p.curPose : stName);
      if (isNew) requestAnimationFrame(() => { if (!destroyed && people.has(w)) p.el.classList.add('on'); });
    }

    // ---------- 3. 怪兽 ----------
    function monster(id, state, o) {
      if (id === null) {
        if (!monsterObj) return;
        if (monsterObj.timer) clearTimeout(monsterObj.timer);
        const rm = monsterObj.el;
        rm.classList.remove('on');
        monsterObj = null;
        setTimeout(() => { if (rm.parentNode) rm.remove(); }, reduced ? 60 : 260);
        return;
      }
      o = o || {};
      const stName = state || 'idle';
      const url = monUrl(id);
      if (!monsterObj) {
        const wrap = mk('div', 'ts-mon');
        const sh = mk('div', 'ts-sh');
        const body = mk('div', 'ts-mbody');
        const img = mk('img', 'ts-mimg');
        img.alt = '';
        body.appendChild(img);
        wrap.append(sh, body);
        castLayer.appendChild(wrap);
        monsterObj = { id, state: stName, side: o.side || null, size: o.size || 1, el: wrap, body, img, box: null, timer: null };
      } else {
        monsterObj.id = id;
        monsterObj.state = stName;
        if (o.side !== undefined) monsterObj.side = o.side;
        if (o.size != null) monsterObj.size = o.size;
      }
      const m = monsterObj;
      if (m.timer) { clearTimeout(m.timer); m.timer = null; }
      layoutMonster();

      // 切换动作 class（跳和跑进来演完自动回 idle）
      m.body.classList.remove('hop', 'look', 'wait', 'come');
      if (!reduced && (stName === 'hop' || stName === 'come')) {
        void m.body.offsetWidth;
        m.body.classList.add(stName);
        m.timer = setTimeout(() => {
          if (monsterObj === m) { m.state = 'idle'; m.body.classList.remove('hop', 'come'); }
        }, stName === 'hop' ? 820 : 720);
      } else if (stName === 'look' || stName === 'wait') {
        m.body.classList.add(stName);
      }

      if (m.img.dataset.url !== url) {
        m.img.dataset.url = url;
        loadImg(url).then(ok => {
          if (destroyed || monsterObj !== m || m.img.dataset.url !== url) return;
          if (ok) { m.img.src = url; m.el.classList.add('on'); }
          else { m.el.classList.remove('on'); }
        });
      } else {
        m.el.classList.add('on');
      }
    }

    // ---------- 4. 自己（主角） ----------
    function player(look, view, o) {
      if (!PLAYERS.includes(look)) {
        if (!playerObj) return;
        const rm = playerObj.el;
        rm.classList.remove('on');
        playerObj = null;
        setTimeout(() => { if (rm.parentNode) rm.remove(); }, reduced ? 60 : 260);
        return;
      }
      o = o || {};
      if (stale) stale.delete('player');
      const lk = look;
      const vw = view === 'front' ? 'front' : 'back';
      const stName = PLAYER_POSES.includes(o.state) ? o.state : 'idle';
      if (!playerObj) {
        const act = mk('div', 'ts-actor');
        const sh = mk('div', 'ts-sh');
        const body = mk('div', 'ts-pbody');
        const img = mk('img', 'ts-pimg');
        img.alt = '';
        body.appendChild(img);
        act.append(sh, body);
        castLayer.appendChild(act);
        playerObj = { look: lk, view: vw, state: stName, size: o.size || 1, el: act, body, img, box: null };
      } else {
        playerObj.look = lk;
        playerObj.view = vw;
        playerObj.state = stName;
        if (o.size != null) playerObj.size = o.size;
      }
      const pl = playerObj;
      layoutPlayer();
      pl.body.classList.toggle('wave', !reduced && stName === 'wave');
      pl.body.classList.toggle('happy', !reduced && stName === 'happy');
      const url = personUrl(lk, vw === 'back' ? 'b' : 'f', stName);
      if (pl.img.dataset.url !== url) {
        pl.img.dataset.url = url;
        loadImg(url).then(ok => {
          if (destroyed || playerObj !== pl || pl.img.dataset.url !== url) return;
          if (ok) { pl.img.src = url; pl.shown = lk; pl.el.classList.add('on'); }
          else if (pl.shown !== lk) pl.el.classList.remove('on');   // 换了人、图又没有：宁可不画，也不留着上一个人
        });
      } else if (pl.shown === lk) {
        pl.el.classList.add('on');
      }
    }

    // ---------- 5. 说话口型与手势 ----------
    const TALK_SEQ = ['talk1', 'talk2', 'talk1', 'idle', 'talk2', 'talk1'];
    function talk(on, level, who) {
      const target = who ? people.get(artOf(who)) : (lastWho ? people.get(lastWho) : [...people.values()].pop());
      if (!target) return;
      if (!on) {
        stopPersonTalk(target);
        applyPersonPose(target, target.state);
        return;
      }
      target.talkOn = true;
      if (!target.baked) {
        target.body.classList.toggle('nod', !reduced);
        return;
      }
      if (reduced) {
        applyPersonPose(target, 'talk1');
        return;
      }
      if (typeof level === 'number') {
        if (target.talkTimer) { clearTimeout(target.talkTimer); target.talkTimer = null; }
        const now = Date.now();
        if (now - target.lastLevelAt < 85) return;
        target.lastLevelAt = now;
        const nextPose = level >= 0.45 ? 'talk2' : (level >= 0.12 ? 'talk1' : target.state);
        applyPersonPose(target, nextPose);
        return;
      }
      if (target.talkTimer) return;
      const step = () => {
        if (destroyed || !target.talkOn) return;
        const pn = TALK_SEQ[target.talkIdx++ % TALK_SEQ.length];
        applyPersonPose(target, pn === 'idle' ? target.state : pn);
        target.talkTimer = setTimeout(step, pn === 'talk2' ? 190 : 155);
      };
      step();
    }

    // ---------- 6. 锚点与空天计算（页面像素，和 TeachKite 同一坐标原点） ----------
    function resolveActor(who) {
      if (who === 'player') return playerObj ? { kind: 'player', o: playerObj } : null;
      if (who === 'monster') return monsterObj ? { kind: 'monster', o: monsterObj } : null;
      const w = who ? artOf(who) : lastWho;
      const p = (w && people.get(w)) || [...people.values()].pop();
      return p ? { kind: 'person', o: p } : null;
    }

    function mouthPoint(who) {
      const hit = resolveActor(who);
      if (!hit || !hit.o.box) return null;
      const box = hit.o.box;
      if (hit.kind === 'monster') {
        const mx = hit.o.resolvedSide === 'right' ? 0.36 : 0.64;
        return { x: Math.round(box.x + box.w * mx), y: Math.round(box.y + box.h * 0.38), r: Math.round(box.h * 0.20) };
      }
      if (hit.kind === 'player') {
        const a = anchorOf(hit.o.look, hit.o.view === 'back' ? 'b' : 'f', hit.o.state);
        return { x: Math.round(box.x + box.w * a.m[0]), y: Math.round(box.y + box.h * a.m[1]), r: Math.round(box.h * a.r) };
      }
      const p = hit.o;
      const a = anchorOf(p.who, p.view, p.curPose);
      const nx = p.flip ? (1 - a.m[0]) : a.m[0];
      return { x: Math.round(box.x + box.w * nx), y: Math.round(box.y + box.h * a.m[1]), r: Math.round(box.h * a.r) };
    }

    function handPoint(who) {
      const hit = resolveActor(who);
      if (!hit || !hit.o.box) return null;
      const box = hit.o.box;
      if (hit.kind === 'monster') {
        const hx = hit.o.resolvedSide === 'right' ? 0.30 : 0.70;
        return { x: Math.round(box.x + box.w * hx), y: Math.round(box.y + box.h * 0.56), r: Math.round(box.h * 0.16) };
      }
      if (hit.kind === 'player') {
        const a = anchorOf(hit.o.look, hit.o.view === 'back' ? 'b' : 'f', hit.o.state);
        return { x: Math.round(box.x + box.w * a.h[0]), y: Math.round(box.y + box.h * a.h[1]), r: Math.round(box.h * a.r) };
      }
      const p = hit.o;
      const a = anchorOf(p.who, p.view, p.curPose);
      const nx = p.flip ? (1 - a.h[0]) : a.h[0];
      return { x: Math.round(box.x + box.w * nx), y: Math.round(box.y + box.h * a.h[1]), r: Math.round(box.h * a.r) };
    }

    function faceBox(who) {
      const hit = resolveActor(who);
      if (!hit || !hit.o.box) return null;
      const box = hit.o.box;
      if (hit.kind === 'monster') {
        return { x: Math.round(box.x + box.w * 0.18), y: Math.round(box.y + box.h * 0.08), w: Math.round(box.w * 0.64), h: Math.round(box.h * 0.50) };
      }
      if (hit.kind === 'player') {
        const a = anchorOf(hit.o.look, hit.o.view === 'back' ? 'b' : 'f', hit.o.state);
        return { x: Math.round(box.x + box.w * a.f[0]), y: Math.round(box.y + box.h * a.f[1]), w: Math.round(box.w * a.f[2]), h: Math.round(box.h * a.f[3]) };
      }
      const p = hit.o;
      const a = anchorOf(p.who, p.view, p.curPose);
      const fx = p.flip ? (1 - a.f[0] - a.f[2]) : a.f[0];
      return { x: Math.round(box.x + box.w * fx), y: Math.round(box.y + box.h * a.f[1]), w: Math.round(box.w * a.f[2]), h: Math.round(box.h * a.f[3]) };
    }

    // 这会儿站着的人：图和位置（横屏的线从他们身后过去，kite.js 照着擦）；换了姿势、挪了地方叫一声 opts.onPose
    const figures = () => [...people.values()].filter(p => p.box && p.baked && !p.off && p.el.classList.contains('on')).map(p => ({ img: p.img, x: p.box.x, y: p.box.y, w: p.box.w, h: p.box.h, flip: p.flip }));
    function posed() { if (typeof opts.onPose === 'function') opts.onPose(); }

    function sky(o) {
      const bar = (o && o.bar != null) ? +o.bar : 56;
      const b = getBox(), sc = b.scene;
      const pad = large ? 24 : (small ? 12 : 16);
      let headTop = sc.y + sc.h;
      let sideBox = { x: sc.x + pad, y: sc.y + bar, w: Math.max(0, sc.w - pad * 2), h: Math.max(0, sc.h - bar) };

      const active = [...people.values()].filter(p => p.box);
      for (const p of active) {
        const a = anchorOf(p.who, p.view, p.curPose);
        const topY = p.box.y + p.box.h * a.top;
        if (topY < headTop) headTop = topY;
      }
      const skyH = Math.max(40, Math.round(headTop - (sc.y + bar) - 8));

      // 旁边那一条空地（单人站左或右时）
      if (active.length === 1 && active[0].side !== 'front') {
        const p = active[0];
        const fb = faceBox(p.who);
        if (p.side === 'right') {
          const w = Math.max(0, Math.round((fb ? fb.x : p.box.x) - (sc.x + pad) - 8));
          sideBox = { x: Math.round(sc.x + pad), y: Math.round(sc.y + bar), w, h: Math.max(0, Math.round(sc.h - bar)) };
        } else {
          const x0 = Math.round((fb ? fb.x + fb.w : p.box.x + p.box.w) + 8);
          sideBox = { x: x0, y: Math.round(sc.y + bar), w: Math.max(0, Math.round(sc.x + sc.w - pad - x0)), h: Math.max(0, Math.round(sc.h - bar)) };
        }
      } else {
        sideBox = { x: Math.round(sc.x + pad), y: Math.round(sc.y + bar), w: Math.max(0, Math.round(sc.w - pad * 2)), h: skyH };
      }

      return {
        x: Math.round(sc.x + pad),
        y: Math.round(sc.y + bar),
        w: Math.max(0, Math.round(sc.w - pad * 2)),
        h: skyH,
        side: sideBox,
      };
    }

    // ---------- 7. 打开和关闭的东西（路、贝壳、门、任务道具） ----------
    function ensureProp(name, imgFile) {
      let pr = propsMap.get(name);
      if (!pr) {
        const wrap = mk('div', 'ts-prop');
        const glow = mk('div', 'ts-prop-glow');
        const sh = mk('div', 'ts-sh');
        const img = mk('img'); img.alt = '';
        wrap.append(glow, sh, img);
        castLayer.appendChild(wrap);
        pr = { name, el: wrap, img, box: null };
        propsMap.set(name, pr);
      }
      const u = propUrl(imgFile || name);
      if (pr.img.dataset.url !== u) {
        pr.img.dataset.url = u;
        loadImg(u).then(ok => { if (!destroyed && ok && pr.img.dataset.url === u) pr.img.src = u; });
      }
      layoutProps();
      return pr;
    }

    function waitMs(ms) {
      if (ms <= 0 || reduced) return Promise.resolve();
      return new Promise(res => {
        const tid = setTimeout(() => {
          pendingSkips = pendingSkips.filter(f => f !== finish);
          res();
        }, ms);
        const finish = () => { clearTimeout(tid); res(); };
        pendingSkips.push(finish);
      });
    }

    function close(what) {
      const k = normThing(what);
      if (!k) return;
      if (k === 'road') {
        ropeState = { open: false, pts: null };
        layoutRope();
        const hugo = people.get('hugo');
        if (hugo) { hugo.shiftX = 0; layoutPeople(); }
        return;
      }
      if (k === 'shell') {
        const pr = ensureProp('shell', 'shell');
        pr.el.classList.remove('glow');
        requestAnimationFrame(() => pr.el.classList.add('on'));
        return;
      }
      if (k === 'hall') {
        if (!hallState) {
          const wrap = mk('div', 'ts-door-wrap');
          const glow = mk('div', 'ts-door-glow');
          const l = mk('div', 'ts-door-leaf l');
          const r = mk('div', 'ts-door-leaf r');
          wrap.append(glow, l, r);
          doorLayer.appendChild(wrap);
          hallState = { open: false, el: wrap };
        }
        hallState.open = false;
        hallState.el.classList.remove('open');
        layoutHall();
        requestAnimationFrame(() => hallState && hallState.el.classList.add('on'));
        return;
      }
      const old = propsMap.get(k);
      if (old) {
        old.el.classList.remove('on');
        propsMap.delete(k);
        setTimeout(() => { if (old.el.parentNode) old.el.remove(); }, 260);
      }
    }

    function open(what, o) {
      o = o || {};
      const instant = !!o.instant || reduced;
      const k = normThing(what);
      if (!k) return Promise.resolve();

      if (k === 'road') {
        if (!ropeState) { ropeState = { open: false, pts: null }; layoutRope(); }
        ropeState.open = true;
        ropeLayer.classList.add('open');
        const hugo = people.get('hugo');
        if (hugo) {
          hugo.shiftX = -0.26;
          hugo.state = 'wave';
          layoutPeople();
          applyPersonPose(hugo, 'wave');
        }
        return waitMs(instant ? 0 : 950);
      }

      if (k === 'shell') {
        const pr = ensureProp('shell', 'shell-open');
        pr.el.classList.add('on', 'glow');
        if (monsterObj) monster(monsterObj.id, 'hop');
        return waitMs(instant ? 0 : 750);
      }

      if (k === 'hall') {
        if (!hallState) close('hall');
        hallState.open = true;
        hallState.el.classList.add('on', 'open');
        return waitMs(instant ? 0 : 880);
      }

      // 其余任务道具出现在人旁边
      const pr = ensureProp(k, k);
      if (instant) {
        pr.el.classList.add('on', 'glow');
        return Promise.resolve();
      }
      pr.el.style.transform = 'translate3d(' + pr.box.x + 'px,' + (pr.box.y + 18) + 'px,0) scale(0.76)';
      void pr.el.offsetWidth;
      pr.el.classList.add('on', 'glow');
      pr.el.style.transform = 'translate3d(' + pr.box.x + 'px,' + pr.box.y + 'px,0) scale(1)';
      return waitMs(520).then(() => { if (!destroyed && pr.el) pr.el.classList.remove('glow'); });
    }

    function ropePoints() {
      if (!ropeState || !ropeState.pts) return null;
      return ropeState.pts.map(p => ({ x: p.x, y: p.y }));
    }

    function skip() {
      const fns = pendingSkips.slice();
      pendingSkips = [];
      fns.forEach(f => f());
    }

    function preload(list) {
      const urls = [];
      const tag = sizeTag();
      (list || []).forEach(item => {
        if (!item) return;
        const s = String(item);
        if (s.startsWith('p:')) {
          const w = artOf(s.slice(2));
          if (PEOPLE.includes(w)) {
            ['idle', 'talk1', 'talk2', 'listen', 'hold', 'wave', 'happy'].forEach(pn => {
              urls.push(personUrl(w, 'f', pn), personUrl(w, 'q', pn));
            });
          } else {
            urls.push(personUrl(w, 'f', 'idle'));
          }
        } else if (s.startsWith('m:')) {
          urls.push(monUrl(s.slice(2)));
        } else if (s.startsWith('me:')) {
          const lk = s.slice(3); if (!PLAYERS.includes(lk)) return;
          PLAYER_POSES.forEach(pn => urls.push(personUrl(lk, 'b', pn), personUrl(lk, 'f', pn)));
        } else {
          const pl = placeOf(s);
          urls.push(plateUrl(pl, curLight, tag));
        }
      });
      return Promise.all(urls.map(loadImg)).then(() => {});
    }

    function dune(h) {
      if (h === undefined) return duneH;
      hasExplicitDune = true;
      const next = Math.max(0, +h || 0);
      if (next !== duneH) snap();
      duneH = next;
      sweep();
      relayout();
      return duneH;
    }

    let ro = null;
    const onWinResize = () => relayout();
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => relayout());
      ro.observe(el);
    } else if (typeof window !== 'undefined') {
      window.addEventListener('resize', onWinResize);
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      skip();
      for (const p of people.values()) stopPersonTalk(p);
      people.clear();
      if (monsterObj && monsterObj.timer) clearTimeout(monsterObj.timer);
      if (ro) { try { ro.disconnect(); } catch (_) { /* 忽略 */ } }
      if (typeof window !== 'undefined') window.removeEventListener('resize', onWinResize);
      if (stage.parentNode) stage.remove();
    }

    // 初始化
    measure();
    layoutDune();
    if (opts.place) setPlace(opts.place, { light: curLight, cut: true });

    return {
      el: stage,
      duneEl,
      place: setPlace,
      person,
      monster,
      player,
      talk,
      mouthPoint,
      handPoint,
      faceBox, figures,
      sky,
      dune,
      avoid,
      scene,
      box: getBox,
      open,
      close,
      ropePoints,
      skip,
      relayout,
      preload,
      destroy,
    };
  }

  const API = { create, placeOf, has, artFor, PLACES, PEOPLE, POSES, THINGS, META };   // artFor、POSES、META 给 tests/teach-cast.test.js 查
  root.TeachStage = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
