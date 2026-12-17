// 回声岛 · 战斗音效第三版（window.BattleSFX）：WebAudio 现场合成，不用音频文件（APK 不变大、没网也能放、没有版权问题）
// 老板 2026-12-17：「把对战环节重做一下……特效拉满」。声音跟着画面一起做大（合同 tools/battle/BATTLE.md；检查 node tools/battle/sfx.js）
//
// 【一记重击怎么搭】（slam()）低频的「咚」（boom）+ 胸口那一下（punch：190 赫上下，手机小喇叭也放得出来）+ 中频的身子（body：噪音从亮扫到闷）
//   + 十几毫秒的「啪」（crack）+ 碎块落地的尾巴（rubble：一小串随机的敲击去敲几个共鸣，石头 / 冰 / 木头 / 金属各有各的共鸣）+ 房间混响；
//   头 50 毫秒另外顶出来一点（HIT）；中招、大招有第二下，隔多久每个属性不一样（t2）；大的声音再加一份「旷野」的长回声（HALL，只烤进去，不在手机上实时算）。
//   蓄力是越来越高、越来越快的「吸」；出招的「呼——」从出招的一边飞到另一边
//   【17 个属性怎么分得开】每个属性占自己的一段音域和一种节奏，垫底的那记重击都不大：一般 = 亮的铃和三和弦；火 = 中低的吼 + 噼啪；水 = 水珠往下掉；
//   草 = 木琴和叶子；电 = 一跳一跳、中间有空；冰 = 玻璃；fight = 一拳、再一拳；毒 = 咕嘟和滋滋；地 = 只有低的，一截一截拱过去；飞行 = 哨音打着转；
//   psychic = 悬在高处颤；虫 = 几只翅膀嗡嗡；岩石 = 敲木头一样的硬响 + 大石头弹几下；幽灵 = 拐着弯的哭声；龙 = 喉咙里的吼 + 五度；恶 = 两把锯子往下沉；钢 = 大锣。
//   改了配方跑 node tools/battle/sfx.js apart（20 秒）看有没有两个变得太像
//
// 【怎么放】两条路，同一套配方：
//   ① 烤好的：先用 OfflineAudioContext 在后台把声音算成一小段立体声（AudioBuffer），放的时候只有 4 个节点，层数再多也不占手机；
//      warm() 先烤公用的；放「蓄力」的时候顺手把同一招的出招、命中烤好（蓄力有两三百毫秒，够了）；warm({ types: [...] }) 可以开战时把这一场要用的属性先烤了
//   ② 还没烤好就要放：当场搭一份简化的（排在前面的几层，最多 LITE 个节点），不会没声音
//   烤的时候搭节点分好几步做（一步大约 SLICE_MS 毫秒，慢手机上乘几倍），每步之间让出主线程；烤好的最多留 CACHE_MB 兆，久没用的先扔
//
// 【总线】每个声音 → 总线 + 混响 → 低切 45 Hz → 高切 10.5 kHz → 柔和压缩（2.5:1）→ 朗读时压低 → 音量 → 软削波（输出峰值一定不超过 -3.3 dBFS）→ 闸门
//   各声音按「K 加权、200 毫秒窗口里最响的那一下」对齐到目标（检查工具里的 TARGET，校正写在 LEVELS）。同一把尺子量别的（2026-12-17）：
//   战斗配乐（音乐「中」）大约 -26～-22、英语配音大约 -23～-20.5；大招命中 -18.6（朗读的时候再小 7 dB，比英语小 4 dB 左右），小招命中 -23；一档比一档响 2 dB 上下
//
// 【不抢说话】朗读中（EchoMusic.duck）总线小 7 dB，念完自己回来；麦克风一打开（EchoMusic.hold）当场掐掉全部声音和混响的尾巴，
//   关上之前一声不出（game.js 的 recognize()、录音自评、和岛民聊天都会调 hold；这里第一次用的时候把 hold / duck 包了一层，另有 60 毫秒一次的核对兜底）。
//   也可以自己调 hush()
//
// 【手机】同时最多 MAX_VOICES 个声音、活着的节点约 40 个（多了先掐不要紧的、早的）；同一个声音 40 毫秒内重复调只放一次；
//   放完节点全部断开（另有兜底定时器）；闲 60 秒 / 页面隐藏就挂起，战斗画面（body.scr-battle）里不挂起
// 自动化测试里（navigator.webdriver）默认关着，网址带 ?sfx=1 或者自己设 BattleSFX.enabled = true 才出声；设置里关了音效（EchoGame.S.settings.sfx === false）也不出声
//
// 接口（老的 play / render / warm / setVolume / stopAll / unlock / state / TYPES / PHASES / MAXLEN / LEVELS 都在）：
//   play(type, phase, tier, opts?)   招式的声音。phase：'charge' | 'launch' | 'impact' | 'cutin' | 'crit' | 'hit' | 'support'（辅助招式，tier 不管）
//       opts.side 'me' | 'foe'：谁在出招（不是谁挨打）。'me' 在左边：蓄力在左、「呼——」从左飞到右、命中在右。不给就放正中间
//       opts.ms   出招到命中大约多少毫秒：「呼——」按这个时间飞过去（不给按档：300 / 520 / 900）
//   play(name, opts?)                对战里别的声音（CUES）。opts.side = 发生在哪一边；opts.tier 0–2 多重；opts.gain 再加减几 dB；opts.delay 晚几毫秒
//       'swing' 镜头甩进战场、战斗开始（约 1.4 秒）
//       'select' 选中招式 / 按钮    'number' 跳伤害数字（opts.n 第几个，越后越高）   'mood' 场地暗下来（opts.type）   'ready' 大招攒满了（opts.type）
//       'enter' 怪兽出场落地        'dash' 冲过去        'slash' 刀光        'knock' 被打飞擦着地      'land' 落地      'debris' 碎块（opts.geo）
//       'crit' 暴击（side = 挨打的一边）    'faint' 倒下    'ko' 最后一击
//       'catch-open' 海螺打开、往里吸    'catch-wobble' 传出一声回声（opts.n 0 / 1，第二声高一点）    'catch-done' 收服好了
//       dash / knock / land / enter 可以给 opts.surface（BattleStage 的 surface.name：grass sand snow rock tile wood ash ice water seabed；不给用 BattleSFX.surface，再没有当草地）
//       debris 的 opts.geo：rock ice wood metal crystal shard dirt
//   hush(on)      当场掐掉全部（25 毫秒淡出，混响尾巴也掐）。hush() 掐一次；hush(true) 掐掉并且一直不出声，到 hush(false) 为止
//   warm(opts?)   建好 AudioContext、烤公用的声音；opts.types = 这一场用得到的属性，opts.surface = 场地
//   SURFACES / GEOS / CUES   认得的地面、碎块、声音名字（写错了当草地 / 石头，不会报错）
//   render(type, phase, tier, opts) / render(name, opts) / render([{ a: [参数…], at: 秒 }…], opts)
//       → Promise<AudioBuffer>（离线，和 play 同一套合成、同一条总线，查电平用；opts.gain 代替 LEVELS 的校正，opts.lite 听当场搭的那份）
(function () {
  'use strict';
  const AC = window.AudioContext || window.webkitAudioContext;
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const QS = (typeof location !== 'undefined' && location.search) || '';
  const robot = typeof navigator !== 'undefined' && !!navigator.webdriver && !/[?&]sfx=1(?:&|$)/.test(QS);

  const TYPES = ['normal', 'fire', 'water', 'grass', 'spark', 'ice', 'fight', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel'];
  const PHASES = ['charge', 'launch', 'impact', 'cutin', 'crit', 'hit', 'support'];
  const CUES = ['swing', 'select', 'number', 'mood', 'ready', 'enter', 'dash', 'slash', 'knock', 'land', 'debris', 'crit', 'faint', 'ko', 'catch-open', 'catch-wobble', 'catch-done'];
  const PI3 = { charge: 0, launch: 1, impact: 2 };
  // 最长几秒（含尾音；到点统一淡出，配方写长了也不会超）：按档的写三个
  const MAXLEN = {
    charge: [0.4, 0.64, 1.36], launch: [0.5, 0.8, 1.5], impact: [0.85, 1.5, 2.6], support: 1.75, cutin: 1.75, crit: [0.9, 1.1, 1.35], hit: [0.28, 0.5, 0.66],
    swing: 1.75, select: 0.16, number: 0.22, mood: 1.95, ready: 1.6, enter: 1.25, dash: [0.4, 0.52, 0.72], slash: [0.42, 0.58, 0.78], knock: [0.5, 0.72, 1.05], land: [0.42, 0.72, 1.25],
    debris: [0.6, 0.98, 1.5], faint: 1.5, ko: 3, 'catch-open': 1.05, 'catch-wobble': 1.1, 'catch-done': 1.7,
  };
  // 「旷野」的长混响烤进去多少（大的才有；小招贴着耳朵，干脆）
  const HALL = {
    charge: [0, 0, 0.1], launch: [0, 0, 0.18], impact: [0, 0.16, 0.32], support: 0.22, cutin: 0.3, crit: [0, 0.14, 0.24], ko: 0.5, swing: 0.28, mood: 0.36, ready: 0.28, enter: 0.16,
    land: [0, 0, 0.2], knock: [0, 0, 0.08], slash: [0, 0, 0.18], debris: [0, 0, 0.14], faint: 0.16, 'catch-open': 0.2, 'catch-wobble': 0.35, 'catch-done': 0.28,
  };
  const HALL_T = { bug: 0.4, poison: 0.5, fight: 0.5, grass: 0.6, normal: 0.7, ground: 0.6, water: 0.8, ghost: 1.35, psychic: 1.3, steel: 1.15, dragon: 1.1 };   // 有的属性贴着耳朵，有的在山谷里回响
  const at3 = (v, k) => (Array.isArray(v) ? v[k] : v);
  const MAX_VOICES = 7;     // 同时最多几个声音
  const MAX_NODES = 40;     // 活着的节点大约不超过几个（总线自己 11 个，烤好的一个声音 4 个）
  const LITE = 20;          // 没烤好、当场搭的那份最多几个节点
  const MAX_PENDING = 12;   // AudioContext 没在跑时，节点还没收拾掉的声音最多几个（再多就不加了）
  const SAME_MS = 40;       // 同一个声音多少毫秒内重复调只放一次
  const IDLE_MS = 60000;    // 闲多久挂起 AudioContext（战斗画面里不挂起：恢复要几十到几百毫秒，蓄力声会晚）
  const SLICE_MS = 3;       // 后台搭节点一次最多占主线程几毫秒（慢的手机上要乘几倍）
  const CACHE_MB = 14;      // 烤好的声音最多占多少内存
  const BAKE_SR = 32000;    // 烤的采样率（噪音也按这个做，所有 AudioContext 共用一份）
  const DUCK = 0.447;       // 英语朗读时总线乘多少（-7 dB）
  const BUS = 0.5;          // 总线增益（压缩器自带几 dB 的补偿增益，先压下来；每个声音的音量 = 配方 × TRIM × LEVELS 校正）
  const TRIM = 0.32;        // 配方里的 v 写成 0–1 顺手，进总线前统一小 10 dB：单个声音刚碰到压缩器，几个叠在一起才真的压
  // 蓄力 / 出招 / 命中 三档的基本长度（秒）。蓄力最响的地方正好是画面出招的那一刻（battle3d.js：250 / 450 毫秒；大招 400 + 过场 820）
  const CH = [0.3, 0.52, 1.24], LA = [0.36, 0.62, 1.1], IM = [0.62, 1.1, 1.9];
  const FLY = [300, 520, 900];   // 「呼——」从一边飞到另一边要多少毫秒（opts.ms 没给时）
  // 混响送多少（按阶段，再按档加）：近身的、界面的几乎没有，大招最多
  const WET = { charge: 0.1, launch: 0.14, impact: 0.16, support: 0.24, cutin: 0.2, crit: 0.2, hit: 0.1, swing: 0.26, select: 0.03, number: 0.05, mood: 0.25, ready: 0.28, enter: 0.18, dash: 0.1, slash: 0.16, knock: 0.12, land: 0.14, debris: 0.18, faint: 0.2, ko: 0.34, 'catch-open': 0.22, 'catch-wobble': 0.34, 'catch-done': 0.26 };
  // 同时太多时先掐谁：数小的先掐
  const PRIO = { ko: 9, impact: 7, crit: 6, cutin: 6, 'catch-done': 6, faint: 5, ready: 5, 'catch-open': 5, 'catch-wobble': 5, enter: 5, swing: 5, hit: 4, launch: 4, support: 4, knock: 3, land: 3, slash: 3, mood: 3, dash: 2, charge: 2, select: 2, debris: 1, number: 1 };

  // 音量校正（dB）：node tools/battle/sfx.js --levels 量完自动写在下面 BEGIN/END 之间，别手改
  // 键 = 缓存用的名字（属性/阶段/档、名字/档……见 norm()）
  // BEGIN LEVELS
  const LEVELS = {
    'bug/charge': [6, 6.4, 6.3], 'bug/impact': [3, 3.2, 1.1], 'bug/launch': [5.2, 4.2, 8.4], 'bug/support': 6.6,
    'catch-done': 0.7,
    'catch-open': -0.6,
    'catch-wobble/0': 2.9, 'catch-wobble/1': 3.5,
    crit: [3.2, 3.6, 4.4],
    'cutin/bug': 3.2, 'cutin/dark': 3.2, 'cutin/dragon': 3.2, 'cutin/fight': 3.1, 'cutin/fire': 3.1, 'cutin/flying': 3, 'cutin/ghost': 3.1, 'cutin/grass': 3, 'cutin/ground': 3, 'cutin/ice': 2.8, 'cutin/normal': 3, 'cutin/poison': 3.2, 'cutin/psychic': 3.1, 'cutin/rock': 3.4, 'cutin/spark': 3, 'cutin/steel': 3, 'cutin/water': 3.2,
    'dark/charge': [-3.8, -3.1, -0.6], 'dark/impact': [-2.2, -2.8, -2.9], 'dark/launch': [3.7, 1.8, 1.6], 'dark/support': 1.2,
    'dash/grass': [-3, -3.6, -3.5], 'dash/ice': [-3.4, -3.7, -3.6], 'dash/rock': [-3.1, -3.5, -3.7], 'dash/sand': [-3.4, -3.6, -3.5], 'dash/seabed': [-3.3, -3.5, -3.8], 'dash/snow': [-3, -3.6, -3.8], 'dash/water': [-3, -3.6, -3.7], 'dash/wood': [-3, -3.5, -3.5],
    'debris/crystal': [3.5, 2.7, 0.4], 'debris/dirt': [5.8, 6.7, 6.6], 'debris/ice': [1.4, 0.8, -1], 'debris/metal': [4.7, 3.2, 1.8], 'debris/rock': [6.9, 6.2, 5.3], 'debris/shard': [2.7, -1.3, -0.6], 'debris/wood': [6, 4.5, 4.8],
    'dragon/charge': [-4.2, -4, -3.7], 'dragon/impact': [-5.5, -4, -4.4], 'dragon/launch': [-0.4, -4.2, -2.1], 'dragon/support': -1.7,
    'enter/grass': 0.4, 'enter/ice': 0, 'enter/rock': 0.3, 'enter/sand': 0.7, 'enter/seabed': 0.4, 'enter/snow': 0.7, 'enter/water': 0.3, 'enter/wood': 0.3,
    faint: 2.4,
    'fight/charge': [-1.7, -2.9, -1.9], 'fight/impact': [2.3, -0.6, -0.8], 'fight/launch': [-0.8, -1.5, -2.5], 'fight/support': -2.2,
    'fire/charge': [-5, 1.3, -1.1], 'fire/impact': [-2.1, -3, -4.9], 'fire/launch': [1.9, 1.5, 0.8], 'fire/support': 0.3,
    'flying/charge': [-1.1, -2.1, -1.1], 'flying/impact': [-3.5, -3.3, -4.7], 'flying/launch': [-2.6, -0.4, -2.8], 'flying/support': -3.3,
    'ghost/charge': [1.3, 0.3, 1], 'ghost/impact': [0, -0.2, -1.3], 'ghost/launch': [0.5, -0.8, 0], 'ghost/support': -1.7,
    'grass/charge': [2.9, 3.7, 4.6], 'grass/impact': [0.4, 0.4, -1.4], 'grass/launch': [3.1, -0.5, 8.2], 'grass/support': 1.8,
    'ground/charge': [6.4, 2, 3], 'ground/impact': [1.5, -1, -1.8], 'ground/launch': [7.3, 5.8, 6.4], 'ground/support': 2.1,
    hit: [5, -1.9, -2.6],
    'ice/charge': [2.7, 2, 0.2], 'ice/impact': [0.3, 0.3, -1.7], 'ice/launch': [1, 0.9, 1.2], 'ice/support': -2,
    'knock/grass': [1, 4.5, 4.3], 'knock/ice': [0.8, 2.9, 3.2], 'knock/rock': [1.3, 4, 4.4], 'knock/sand': [1.4, 4.6, 4.5], 'knock/seabed': [2.5, 3.6, 5], 'knock/snow': [1.7, 4.9, 4.6], 'knock/water': [2.2, 3, 3.7], 'knock/wood': [2.4, 4.5, 5],
    ko: -3.7,
    'land/grass': [4.7, 5, 0.2], 'land/ice': [4.2, 3.6, 0], 'land/rock': [4.8, 4.7, 0.3], 'land/sand': [5.9, 4.9, 0.4], 'land/seabed': [5.3, 4.6, 0.3], 'land/snow': [6, 5.3, 0.4], 'land/water': [5.6, 4.3, 0.2], 'land/wood': [6.2, 4.9, 0.4],
    'mood/bug': -1.3, 'mood/dark': -1, 'mood/dragon': -1, 'mood/fight': -0.9, 'mood/fire': -1, 'mood/flying': -1.2, 'mood/ghost': -1.2, 'mood/grass': -1.2, 'mood/ground': -0.9, 'mood/ice': -1.1, 'mood/normal': -1.2, 'mood/poison': -1.2, 'mood/psychic': -1.1, 'mood/rock': -1.1, 'mood/spark': -1, 'mood/steel': -1.3, 'mood/water': -1.1,
    'normal/charge': [-0.9, -1.6, -1.5], 'normal/impact': [-0.3, -0.3, -1.7], 'normal/launch': [0.3, -0.5, 0.3], 'normal/support': 0.2,
    'number/0': 7.7, 'number/2': 6.9, 'number/4': 6,
    'poison/charge': [-0.6, -0.8, 0], 'poison/impact': [-4.6, -3.5, -5.1], 'poison/launch': [5.7, -4.5, -3.5], 'poison/support': 1.9,
    'psychic/charge': [1.4, 0.5, 1], 'psychic/impact': [2.8, 1.7, 0], 'psychic/launch': [2.4, 0.4, 0.4], 'psychic/support': 0,
    'ready/bug': 4.1, 'ready/dark': 4.1, 'ready/dragon': 3.9, 'ready/fight': 3.8, 'ready/fire': 4.2, 'ready/flying': 2.8, 'ready/ghost': 3.8, 'ready/grass': 4.1, 'ready/ground': 3.4, 'ready/ice': 2.6, 'ready/normal': 2.5, 'ready/poison': 4.1, 'ready/psychic': 3.1, 'ready/rock': 4.3, 'ready/spark': 3.3, 'ready/steel': 4.1, 'ready/water': 3.7,
    'rock/charge': [1, 1.8, 0.6], 'rock/impact': [0, -1.8, -2.5], 'rock/launch': [3.7, 5.5, 0.5], 'rock/support': -1.1,
    select: 8.9,
    slash: [3.5, 3.2, 0.6],
    'spark/charge': [1.5, 1.1, 1], 'spark/impact': [-4.1, -5.7, -3], 'spark/launch': [1.2, 1.7, 2.2], 'spark/support': 7.2,
    'steel/charge': [-1.5, 0.7, 1.5], 'steel/impact': [-2.9, -2.3, -4.4], 'steel/launch': [0.2, 4.1, 4.3], 'steel/support': -0.2,
    swing: -1.5,
    'water/charge': [5.2, 0.8, -1.7], 'water/impact': [2, 3, 0.4], 'water/launch': [1.2, -2.7, -2.6], 'water/support': -1.9,
  };
  // END LEVELS

  // 每个属性的「调」：充能琶音、过场和弦从这里起
  const KEY = {
    normal: 523, fire: 587, water: 440, grass: 494, spark: 659, ice: 784, fight: 392, poison: 370, ground: 262,
    flying: 698, psychic: 622, bug: 554, rock: 294, ghost: 330, dragon: 330, dark: 277, steel: 466,
  };
  const MAJ = [0, 4, 7], MIN = [0, 3, 7], SUS = [0, 5, 7], PENTA = [0, 2, 4, 7, 9], WHOLE = [0, 2, 4, 6, 8, 10], DIM = [0, 3, 6, 9];
  const st = n => Math.pow(2, n / 12);
  // 从 root 开始按音阶往上数 n 个音（超过一个八度接着往上）
  function scl(root, sc, n) {
    const out = [];
    for (let i = 0; i < n; i++) out.push(root * st(sc[i % sc.length] + 12 * Math.floor(i / sc.length)));
    return out;
  }
  const mul = (f, m) => (Array.isArray(f) ? f.map(x => x * m) : f * m);
  const noop = () => {};
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const warn = e => { try { console.warn('[BattleSFX]', e && e.message || e); } catch (x) { /* 没有 console */ } };
  const hid = () => typeof document !== 'undefined' && !!document.hidden;

  // 小随机数（固定种子：离线渲染每次都一样；曲线缓存也用它）
  function rng32(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // 软削波：|x| ≤ 0.42 原样，往上平滑地收到 0.68（≈ -3.35 dBFS），输入再大也不会超过
  const CLIP = (() => {
    const n = 2049, c = new Float32Array(n), K = 0.42, C = 0.685;
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1) * 2 - 1, a = Math.abs(x);
      c[i] = Math.sign(x) * (a <= K ? a : K + (C - K) * Math.tanh((a - K) / (C - K)));
    }
    return c;
  })();
  // 饱和（重击用）：压得扎实、多出谐波，小喇叭上也听得见低音
  const SAT = (() => { const n = 1025, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = Math.tanh((i / (n - 1) * 2 - 1) * 3) / Math.tanh(3); return c; })();

  // ---------- 噪音、混响的「房间」 ----------
  let NOISE = null;
  function noiseOf(c) {
    if (NOISE) return NOISE;
    const make = sr => [c.createBuffer(1, Math.round(sr * 2.1), sr), c.createBuffer(1, Math.round(sr * 2.1), sr)];
    let sr = BAKE_SR, two;
    try { two = make(sr); } catch (e) { sr = c.sampleRate; two = make(sr); }
    const [wb, bb] = two, n = wb.length, m = Math.round(sr * 0.04), w = wb.getChannelData(0), b = bb.getChannelData(0), head = new Float32Array(m);
    let a = 0x5eed1, last = 0, pk = 0;
    for (let i = 0; i < n + m; i++) {
      a = (Math.imul(a, 1664525) + 1013904223) | 0;   // 线性同余：噪音够用，比上面那个快得多
      const x = a / 2147483648;
      last = (last + 0.02 * x) / 1.02;   // 褐噪音：积分 + 漏（低沉的隆隆声）
      if (i < n) { w[i] = x; b[i] = last; const q = last < 0 ? -last : last; if (q > pk) pk = q; } else head[i - n] = last;
    }
    for (let i = 0; i < m; i++) { const k = i / m; b[i] = b[i] * k + head[i] * (1 - k); }   // 褐噪音首尾接上（循环时不「嗒」一下）
    for (let i = 0; i < n; i++) b[i] /= pk || 1;
    return (NOISE = { white: wb, brown: bb });
  }
  const ROOMS = new Map();   // 混响要和 AudioContext 同一个采样率
  // 房间（big = 0）：0.75 秒的短混响，总线上大家共用。前 50 毫秒几下早期反射，后面是越来越闷的散射；低频不进混响（不糊），左右不一样（有宽度）
  // 旷野（big = 1）：1.3 秒，远处的山坡把声音送回来。只在烤声音的时候用（手机上不实时算）。别再长了：卷积节点装上它要占主线程，每秒长约 15 毫秒（慢手机）
  function roomOf(c, big) {
    const sr = c.sampleRate, id = sr + (big ? 'b' : ''), old = ROOMS.get(id), secs = big ? 1.3 : 0.75, t60 = big ? 1.7 : 0.7;
    if (old) return old;
    const n = Math.round(sr * secs), B = c.createBuffer(2, n, sr), W = noiseOf(c).white.getChannelData(0);
    for (let ch = 0; ch < 2; ch++) {
      const d = B.getChannelData(ch), off = ch ? 31013 : 7; let lp = 0, l1 = 0, e = 0;
      const dec = Math.pow(0.001, 1 / (sr * t60)), pre = big ? 0.03 : 0.012, hk = 1 - Math.exp(-2 * Math.PI * 260 / sr);
      let g = 1, al = 1 - Math.exp(-2 * Math.PI * 6500 / sr);
      for (let i = 0; i < n; i++) {
        if ((i & 255) === 0) al = 1 - Math.exp(-2 * Math.PI * ((big ? 900 : 1400) + 5200 * Math.pow(1 - i / n, big ? 3 : 2)) / sr);
        const on = i < sr * pre ? 0 : Math.min(1, (i - sr * pre) / (sr * (big ? 0.06 : 0.03)));
        lp += al * (W[(i + off) % W.length] - lp);
        l1 += hk * (lp - l1);
        const x = (lp - l1) * g * on;
        g *= dec; d[i] = x; e += x * x;
      }
      (big ? [[38, .5], [71, -.42], [118, .4], [190, -.34], [310, .28]] : [[9, .55], [15, -.42], [23, .36], [31, -.28], [44, .22]]).forEach(([ms, v], j) => { const i = Math.round(sr * (ms + (ch ? 2.7 * (j + 1) % 5 : 0)) / 1000); for (let q = 0; q < 24; q++) d[i + q] += v * 0.12 * Math.sin(Math.PI * q / 24); });
      const s = 1 / Math.sqrt(e || 1), f0 = n - Math.round(sr * 0.05);
      for (let i = 0; i < n; i++) d[i] *= s * (i > f0 ? (n - i) / (n - f0) : 1);
    }
    ROOMS.set(id, B);
    return B;
  }
  // 每个 AudioContext 自己的波形（只算一次；算一个在手机上要两三毫秒，用到才算）
  const KITS = new WeakMap();
  function kitOf(c) {
    let K = KITS.get(c);
    if (K) return K;
    K = { w: {}, get white() { return noiseOf(c).white; }, get brown() { return noiseOf(c).brown; }, alive: 0, nodes: 0 };   // alive：节点还没断开的声音；nodes：它们一共几个节点
    KITS.set(c, K);
    return K;
  }
  function waveOf(K, c, w) {
    if (w !== 'p25' && w !== 'p12' && w !== 'sin2') return null;
    if (K.w[w]) return K.w[w];
    if (w === 'sin2') return (K.w.sin2 = c.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, 0.42, 0.18])));   // 正弦 + 二、三次谐波
    // 方波（Lanczos σ 收掉高次泛音，边缘不振铃、不扎耳朵）
    const N = 32, d = w === 'p12' ? 0.125 : 0.25, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    for (let k = 1; k <= N; k++) re[k] = 4 / (k * Math.PI) * Math.sin(k * Math.PI * d) * (k === 1 ? 1 : Math.sin(Math.PI * k / (N + 1)) / (Math.PI * k / (N + 1)));
    return (K.w[w] = c.createPeriodicWave(re, im));
  }

  // 噼啪、碎块、电流跳频用的曲线：按参数缓存（同样的参数有几种变体，随机挑一种）
  const CURVES = new Map();
  function curveOf(key, make) {
    let c = CURVES.get(key);
    if (!c) { if (CURVES.size > 160) CURVES.clear(); c = make(rng32(hash(key))); CURVES.set(key, c); }
    return c;
  }
  // 噼啪：每秒 rate 个随机小爆（泊松间隔），2 毫秒一格的增益曲线。fall：越往后越稀、越轻（碎块落地：先哗啦一片，再零星几下）
  function pops(rate, d, vr, fall) {
    return curveOf('p' + rate + '|' + Math.round(d * 50) + '|' + vr + '|' + (fall || 0), r => {
      const n = Math.max(6, Math.round(d * 500)), c = new Float32Array(n);
      let i = fall > 0.1 ? 0 : Math.floor(r() * 5);   // 落地的碎块：第一下就砸实
      while (i < n - 1) {
        const u = i / n, q = fall ? Math.pow(1 - u, fall) : 1, a = (i ? 0.35 + 0.65 * r() : 1) * (fall ? 0.25 + 0.75 * q : 1), len = 2 + Math.floor(r() * 4);
        for (let j = 0; j < len && i + j < n; j++) c[i + j] = Math.max(c[i + j], a * Math.pow(0.45, j));
        i += Math.max(2, Math.round(-Math.log(1 - r() * 0.999) * 500 / (rate * (fall ? 0.22 + 0.78 * q : 1))));
      }
      c[n - 1] = 0;
      return c;
    });
  }
  // 没准头的抖（火苗、风、沙土）：每秒大约 rate 个起伏，在 1 - depth 和 1 之间平滑地走
  function wob(rate, depth, d, vr) {
    return curveOf('w' + rate + '|' + depth + '|' + Math.round(d * 50) + '|' + vr, r => {
      const n = Math.max(8, Math.round(d * 250)), c = new Float32Array(n);
      let i = 0, v = 0.5 + r() * 0.5;
      while (i < n) {
        const w = Math.max(2, Math.round(250 / rate * (0.5 + r()))), to = Math.pow(r(), 0.8);
        for (let j = 0; j < w && i < n; j++, i++) c[i] = 1 - depth * (1 - (v + (to - v) * (0.5 - 0.5 * Math.cos(Math.PI * j / w))));
        v = to;
      }
      return c;
    });
  }
  // 电流：频率在 f 上下 spread 个八度里随机跳，每秒 rate 跳（每格重复 4 个点，听起来是「跳」不是「滑」）
  function steps(f, spread, rate, d, vr) {
    return curveOf('z' + Math.round(f) + '|' + spread + '|' + rate + '|' + Math.round(d * 50) + '|' + vr, r => {
      const k = Math.max(2, Math.round(d * rate)), c = new Float32Array(k * 4);
      for (let i = 0; i < k; i++) { const v = f * Math.pow(2, (r() * 2 - 1) * spread); for (let j = 0; j < 4; j++) c[i * 4 + j] = v; }
      return c;
    });
  }

  // ---------- 总线 ----------
  function master(c, dest, later) {
    const G = () => c.createGain(), bus = G(), send = G(), wet = G(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), comp = c.createDynamicsCompressor(), duck = G(), vol = G(), clip = c.createWaveShaper(), gate = G(), room = c.createConvolver();
    bus.gain.value = BUS;
    hp.type = 'highpass'; hp.frequency.value = 45; hp.Q.value = 0.6;
    lp.type = 'lowpass'; lp.frequency.value = Math.min(10500, c.sampleRate * 0.45); lp.Q.value = 0.5;
    comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 2.5; comp.attack.value = 0.006; comp.release.value = 0.16;   // 起音慢一点：「啪」先过去，再压后面的
    clip.curve = CLIP;
    room.normalize = false;
    if (later) setTimeout(() => { try { noiseOf(c); } catch (e) { warn(e); } setTimeout(() => { try { room.buffer = roomOf(c); } catch (e) { warn(e); } }, 12); }, 0); else room.buffer = roomOf(c);   // 算噪音、算混响各要一二十毫秒（慢手机），开战时一拍做一样
    send.connect(room); room.connect(wet); wet.connect(bus);
    bus.connect(hp); hp.connect(lp); lp.connect(comp); comp.connect(duck); duck.connect(vol); vol.connect(clip); clip.connect(gate); gate.connect(dest || c.destination);
    return { bus, send, wet, hp, lp, comp, duck, vol, clip, gate, room, n: 11 };
  }

  // ---------- 一个声音（voice）和合成小零件 ----------
  // 时间 t 都是相对这个声音开始（秒）；d 长度；v 多大（噪音按滤波器的宽窄补过，v 一样听起来就差不多一样大）；a 起音；h 保持（前百分之几不衰减）；
  // two: [时间比例, 音量比例] 先快后慢地落（重击：前面一下狠的，后面拖一条尾巴）；rise: 1 反过来——越来越响，到头一收（蓄力的「吸」）；
  // f 频率（数字，或 [起, …, 止] 指数滑音，用 gt 秒）；am: [速度 Hz, 深度 0–1, 结束时的速度?] 匀着颤（电、虫子、机器）；
  // fl: [每秒几下, 深度 0–1] 没准头地抖（火苗、风、沙土、隆隆声——匀着颤听起来像电风扇）；vib: [速度 Hz, 音分] 揉音；lfo: [速度, Hz] 滤波器摆动；
  // pan 左右（数字或 [起, 止]）；wide 左右各放一份不一样的（只有噪音有）；to 接到哪（不给 = 这个声音的出口，给 drive() 就先过饱和）
  // V.out 这个声音的出口：各层都接到这里，音量、到点淡出也在这里（大的声音烤的时候另送一份去「旷野」，见 HALL）
  function voice(c, dest, t0, rng, vol, max, lite) {
    const K = kitOf(c), o = c.createGain(), V = { c, K, t0, rng, vol, max, out: o, nodes: [o], srcs: [], left: 0, end: t0, done: false, cents: 0, safe: 0, lite: lite || 0, n: null, p: 0, dying: false, gone: false };
    o.channelCount = 2; o.channelCountMode = 'explicit';
    K.alive++; K.nodes++;
    o.gain.value = vol;
    if (dest) o.connect(dest);
    return V;
  }
  const full = V => V.lite && V.nodes.length + V.srcs.length >= V.lite - 5;   // 当场搭的那份：够多了，后面的层不要了（一层大约 3–4 个节点，出口另要 2 个）
  function add(V, n) { V.nodes.push(n); V.K.nodes++; return n; }
  function gain(V, v) { const g = V.c.createGain(); g.gain.value = v; return add(V, g); }
  function filt(V, type, f, q) {
    const b = V.c.createBiquadFilter();
    b.type = type; b.frequency.value = Math.min(f, V.c.sampleRate * 0.45); b.Q.value = q == null ? 0.7 : q;
    return add(V, b);
  }
  function osc(V, w, f) {
    const o = V.c.createOscillator(), pw = waveOf(V.K, V.c, w);
    if (pw) o.setPeriodicWave(pw); else o.type = w || 'sine';
    o.frequency.value = f;
    if (V.cents) o.detune.value = V.cents;
    return o;
  }
  // 音源登记：t 开始、d 秒后停（不超过这个声音的上限）；全部停了就断开整个声音的节点
  function run(V, s, t, d, off) {
    const T = V.t0 + t, end = Math.min(T + d + 0.03, V.t0 + V.max + 0.01);
    if (end <= T + 0.002) return;
    if (off != null) s.start(T, off); else s.start(T);
    s.stop(end);
    V.srcs.push(s); V.left++; V.K.nodes++;
    if (end > V.end) V.end = end;
    if (!V.c.startRendering) s.onended = () => { V.left--; if (V.left <= 0) cleanup(V); };   // 离线烤的不用管：整个 AudioContext 烤完就扔（半路断开会把长混响的尾巴切掉）
  }
  function cleanup(V) {
    if (V.done) return;
    V.done = true;
    clearTimeout(V.safe);
    if (!V.gone) V.K.nodes -= V.nodes.length + V.srcs.length;
    V.srcs.forEach(s => { try { s.onended = null; s.disconnect(); } catch (e) { /* 已经断开 */ } });
    V.nodes.forEach(n => { try { n.disconnect(); } catch (e) { /* 已经断开 */ } });
    V.srcs.length = 0; V.nodes.length = 0;
    V.K.alive--;
    const i = live.indexOf(V);
    if (i >= 0) live.splice(i, 1);
  }
  // 音量包络：落到 -50 dB 再收到 0（指数地落，和真的东西一样：先快后慢）
  const FLOOR = 0.0032;
  function env(pm, T, o, d) {
    const v = Math.max(2e-4, o.v), lo = v * FLOOR;
    pm.setValueAtTime(0, T);
    if (o.rise) {
      const rel = Math.min(0.06, d * 0.12);
      pm.linearRampToValueAtTime(v * 0.07, T + d * 0.08);
      pm.exponentialRampToValueAtTime(v, T + d - rel);
      pm.exponentialRampToValueAtTime(lo, T + d - 0.002);
    } else {
      const a = Math.max(0.001, Math.min(o.a || 0.004, d * 0.95));
      pm.linearRampToValueAtTime(v, T + a);
      if (o.h) pm.setValueAtTime(v, T + a + (d - a) * o.h);
      if (o.two) pm.exponentialRampToValueAtTime(v * o.two[1], T + a + (d - a) * o.two[0]);
      pm.exponentialRampToValueAtTime(lo, T + Math.max(a + 0.001, d - 0.004));
    }
    pm.linearRampToValueAtTime(0, T + d);
  }
  // 频率：数字就定住；数组就按时间平均分段指数滑过去
  function sweep(V, pm, T, f, dur, cap) {
    const top = cap ? V.c.sampleRate * 0.45 : 1e6, lim = x => Math.max(10, Math.min(top, x));
    if (!Array.isArray(f)) { pm.setValueAtTime(lim(f), T); return; }
    pm.setValueAtTime(lim(f[0]), T);
    const n = f.length - 1;
    for (let i = 1; i <= n; i++) pm.exponentialRampToValueAtTime(lim(f[i]), T + Math.max(0.005, dur) * i / n);
  }
  function lfo(V, rate, depth, param, t, d, to) {
    const l = osc(V, 'sine', rate), g = gain(V, depth);
    l.detune.value = 0;
    if (to) { l.frequency.setValueAtTime(rate, V.t0 + t); l.frequency.exponentialRampToValueAtTime(to, V.t0 + t + d); }
    l.connect(g); g.connect(param);
    run(V, l, t, d);
  }
  // 音量包络（+ 颤、抖、左右）→ 这个声音的出口
  function out(V, x, o, t, d) {
    const g = gain(V, 0);
    env(g.gain, V.t0 + t, o, d);
    x.connect(g);
    let y = g;
    if (o.am && !full(V)) { const m = gain(V, 1 - o.am[1] / 2); lfo(V, o.am[0], o.am[1] / 2, m.gain, t, d, o.am[2]); y.connect(m); y = m; }
    if (o.fl && !full(V)) { const m = gain(V, 1); m.gain.setValueCurveAtTime(wob(o.fl[0], o.fl[1], d, Math.floor(V.rng() * 4)), V.t0 + t, d); y.connect(m); y = m; }
    if (o.pan != null && !V.lite && V.c.createStereoPanner) {
      const p = add(V, V.c.createStereoPanner());
      if (Array.isArray(o.pan)) { p.pan.setValueAtTime(o.pan[0], V.t0 + t); p.pan.linearRampToValueAtTime(o.pan[1], V.t0 + t + d); } else p.pan.value = o.pan;
      y.connect(p); y = p;
    }
    y.connect(o.to || V.out);
  }
  // 饱和器：几层一起送进去压扎实。amt 推多狠；v 出来多大；lp 出来再收一下毛刺。返回入口（当场搭的那份不要饱和，直接过）
  function drive(V, amt, v, lp) {
    if (V.lite) { const g = gain(V, v); g.connect(V.out); return g; }
    const g = gain(V, amt / 3), s = add(V, V.c.createWaveShaper()), f = filt(V, 'lowpass', lp || 5200, 0.5), o = gain(V, v);
    s.curve = SAT;
    g.connect(s); s.connect(f); f.connect(o); o.connect(V.out);
    return g;
  }
  // 一层一层的零件（下面的 tone noise boom punch crackle rubble zap bell arp blips growl）都从这里过：
  // 烤的时候（V.jobs 有）先记下来，由 pump() 一小批一小批地搭，主线程不会一下占住几十毫秒；平常当场就搭
  const lay = f => (V, o) => { if (V.jobs) V.jobs.push([f, o]); else f(V, o); };
  // 振荡器音：w 波形（sine triangle square sawtooth / p25 p12 方波 / sin2）；lp 低通（可滑）
  const tone = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, s = osc(V, o.w || 'sine', 440);
    sweep(V, s.frequency, T, o.f, o.gt || d);
    if (o.vib && !full(V)) lfo(V, o.vib[0], o.vib[1], s.detune, t, d, o.vib[2]);
    let x = s;
    if (o.lp) { const fl = filt(V, 'lowpass', 1000, o.q); sweep(V, fl.frequency, T, o.lp, d, true); x.connect(fl); x = fl; }
    out(V, x, o, t, d);
    run(V, s, t, d);
  });
  // 滤波以后噪音剩下多少：补回来，让 v 和音调的 v 差不多一样响（窄的、低的补得多）
  function makeup(o) {
    if (o.kind === 'brown') return 1.5;
    const f = Array.isArray(o.f) ? Math.exp(o.f.reduce((a, x) => a + Math.log(x), 0) / o.f.length) : o.f || 1000, ft = o.ft || 'bandpass';
    const bw = ft === 'bandpass' ? f / (o.q || 0.7) * 1.57 : ft === 'lowpass' ? f * 1.15 : 8000;
    return Math.max(0.8, Math.min(7, 0.85 / Math.sqrt(Math.min(1, bw / 16000))));
  }
  // 滤波噪音：ft 滤波类型，f 截止 / 中心频率（可滑），kind 'white' | 'brown'
  const noise = lay((V, o) => {
    if (full(V)) return;
    if (o.wide && !V.lite) {   // 左右各一份（起点不一样，听起来是一大片，不是一个点）
      const b = Object.assign({}, o, { wide: 0, v: o.v * 0.72 });
      noiseOne(V, Object.assign({}, b, { pan: -o.wide })); noiseOne(V, Object.assign({}, b, { pan: o.wide }));
      return;
    }
    noiseOne(V, o);
  });
  function noiseOne(V, o) {
    const t = o.t || 0, d = o.d, T = V.t0 + t, s = V.c.createBufferSource();
    s.buffer = V.K[o.kind || 'white']; s.loop = true;
    const fl = filt(V, o.ft || 'bandpass', 1000, o.q);
    sweep(V, fl.frequency, T, o.f, o.gt || d, true);
    if (o.lfo && !full(V)) lfo(V, o.lfo[0], o.lfo[1], fl.frequency, t, d, o.lfo[2]);
    s.connect(fl);
    out(V, fl, Object.assign({}, o, { v: o.v * makeup(o) }), t, d);
    run(V, s, t, d, V.rng() * 2);
  }
  // 低音「沉」：30 毫秒里从 f × up 掉到 f，再慢慢沉下去。只管「沉」，「打」靠 punch——低音太多只剩嗡嗡一团，手机小喇叭上还一点听不见
  const boom = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, f = o.f, s = osc(V, o.w || 'sine', f), up = o.up || 2.6;
    s.frequency.setValueAtTime(f * up, T);
    s.frequency.exponentialRampToValueAtTime(f * 1.15, T + (o.gt || 0.035));
    s.frequency.exponentialRampToValueAtTime(f * (o.end || 0.7), T + d);
    out(V, s, Object.assign({ a: 0.0015, two: [0.2, 0.42] }, o), t, d);
    run(V, s, t, d);
  });
  // 「打」：一拳的身子，150–300 Hz，从高处一下子砸下来，手机喇叭上也结实
  const punch = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, d = o.d || 0.15, T = V.t0 + t, f = o.f, s = osc(V, 'sin2', f);
    s.frequency.setValueAtTime(f * (o.up || 3.4), T);
    s.frequency.exponentialRampToValueAtTime(f * 1.2, T + 0.018);
    s.frequency.exponentialRampToValueAtTime(f * 0.62, T + d);
    out(V, s, { a: 0.001, two: [0.22, 0.45], v: o.v, to: o.to, pan: o.pan }, t, d);
    run(V, s, t, d);
  });
  // 「啪」：十几毫秒的亮噪音；n > 1 时后面紧跟几下更小的（裂开的感觉）
  function crack(V, o) {
    const n = V.lite ? 1 : o.n || 1;
    for (let i = 0; i < n; i++) noise(V, { t: (o.t || 0) + i * (0.009 + V.rng() * 0.012), ft: o.ft || 'bandpass', f: o.f * (1 + (V.rng() - 0.5) * 0.5 * (i ? 1 : 0)), q: o.q || 0.8, d: o.d || 0.03, a: 0.001, v: o.v * Math.pow(0.62, i), pan: n > 1 && i ? (i % 2 ? -0.45 : 0.45) : null, to: o.to });
  }
  // 「呼——」：中间一层 + 上面的气声 + 下面的身子，都是先往上扫再回落（东西从耳边过去）；pk 最响的地方在百分之几
  function whoosh(V, o) {
    const t = o.t || 0, d = o.d, a = d * (o.pk || 0.5), v = o.v, e = { t, d, a, two: [0.35, 0.3], fl: o.fl };
    noise(V, Object.assign({}, e, { f: [o.lo, o.hi, o.lo * 1.25], q: o.q || 1.1, v, pan: o.pan }));
    if (o.low !== 0) noise(V, Object.assign({}, e, { ft: 'lowpass', f: [o.lo * 0.7, o.lo * 1.5, o.lo * 0.6], q: 0.8, v: v * (o.low == null ? 0.35 : o.low) }));
    if (o.air !== 0) noise(V, Object.assign({}, e, { f: [o.hi * 1.2, o.hi * 2.3, o.hi * 1.3], q: 0.7, v: v * (o.air || 0.3), wide: 0.5 }));
  }
  // 噼啪：白噪音 → 滤波 → 随机小爆（火的余烬、电火花、毒泡）
  const crackle = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, s = V.c.createBufferSource();
    s.buffer = V.K.white; s.loop = true;
    const fl = filt(V, o.ft || 'bandpass', o.f || 2500, o.q == null ? 0.8 : o.q), c = gain(V, 0);
    c.gain.setValueCurveAtTime(pops(o.rate || 20, d, Math.floor(V.rng() * 3), o.fall), T, d);
    s.connect(fl); fl.connect(c);
    out(V, c, { a: o.a || 0.01, v: o.v * makeup({ ft: o.ft, f: o.f || 2500, q: o.q == null ? 0.8 : o.q }) * 1.5, h: o.h == null ? 0.5 : o.h, rise: o.rise, pan: o.pan, to: o.to }, t, d);
    run(V, s, t, d, V.rng() * 2);
  });
  // 碎块：随机的小敲击去敲几个共鸣（[频率, Q]）。石头闷、木头「笃」、冰脆、金属和水晶会响一会儿；左右散开，先密后稀
  const MAT = {
    rock: { r: [[390, 6], [720, 7], [1250, 7], [2300, 4]], rate: 20, v: 1 },
    dirt: { r: [[300, 1.6], [760, 1.4], [1700, 1.1]], rate: 34, v: 0.9 },
    wood: { r: [[520, 16], [890, 18], [1500, 14], [2450, 8]], rate: 15, v: 1 },
    ice: { r: [[1750, 26], [2700, 30], [3900, 32], [5300, 26]], rate: 20, v: 0.95 },
    metal: { r: [[980, 70], [1730, 80], [2750, 80], [4100, 60]], rate: 11, v: 0.9 },
    crystal: { r: [[2350, 90], [3140, 100], [4190, 100], [5600, 70]], rate: 10, v: 0.8 },
    shard: { r: [[2100, 9], [3300, 11], [4900, 9]], rate: 34, v: 0.9 },
    leaf: { r: [[2300, 1.2], [3500, 1.1], [5200, 1]], rate: 46, v: 0.75 },
  };
  const rubble = lay((V, o) => {
    const m = MAT[o.mat] || MAT.rock, t = o.t || 0, d = o.d, T = V.t0 + t, R = V.lite ? m.r.slice(0, 1) : m.r;
    R.forEach(([f, q], i) => {
      if (full(V)) return;
      const s = V.c.createBufferSource(), c = gain(V, 0), fl = filt(V, 'bandpass', f * (o.f || 1), q);
      s.buffer = V.K.white; s.loop = true;
      c.gain.setValueCurveAtTime(pops(Math.round(m.rate * (o.rate || 1)), d, i + Math.floor(V.rng() * 2) * 4, o.fall || 1.6), T, d * 0.94);
      s.connect(c); c.connect(fl);   // 先敲再共鸣：敲完共鸣还在响
      out(V, fl, { a: 0.002, v: o.v * m.v * 2.6 * Math.pow(q, 0.62) * (1 - i * 0.12), h: 0.55, pan: R.length > 1 ? (i / (R.length - 1) * 2 - 1) * (i % 2 ? 0.7 : -0.5) : null, to: o.to }, t, d);
      run(V, s, t, d, V.rng() * 2);
    });
  });
  // 敲出来的声音：几个不成整数倍的泛音各自衰减。bar 金属条、glass 玻璃 / 冰、wood 木头、bell 钟、gong 大铁块
  const MODE = {
    bar: [[1, 1, 1], [2.756, 0.62, 0.72], [5.404, 0.36, 0.45], [8.93, 0.16, 0.28]],
    glass: [[1, 1, 1], [2.32, 0.6, 0.7], [4.25, 0.34, 0.45], [6.63, 0.2, 0.3]],
    wood: [[1, 1, 1], [2.57, 0.4, 0.5], [4.9, 0.22, 0.3]],
    bell: [[0.5, 0.4, 1.2], [1, 1, 1], [1.183, 0.42, 0.85], [1.506, 0.3, 0.7], [2, 0.5, 0.6], [2.67, 0.25, 0.4]],
    gong: [[1, 0.8, 1], [1.47, 0.7, 0.9], [2.09, 0.8, 0.8], [2.56, 0.5, 0.66], [3.39, 0.45, 0.5], [4.08, 0.3, 0.4], [5.21, 0.22, 0.3]],
  };
  function modal(V, o) {
    const M = MODE[o.m || 'bell'];
    (V.lite ? M.slice(0, 2) : M).forEach(([r, a, q], i) => tone(V, { t: o.t, f: o.bend ? [o.f * r, o.f * r * o.bend] : o.f * r, d: o.d * q, a: o.a || 0.0015, two: [0.2, 0.42], v: o.v * a, am: o.am && i < 3 ? [o.am[0] * (1 + i * 0.17), o.am[1]] : null, pan: o.pan != null ? o.pan : i ? (i % 2 ? 0.3 : -0.3) : null, to: o.to }));
  }
  // 电流：方波频率随机乱跳
  const zap = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, s = osc(V, o.w || 'p25', o.f);
    s.frequency.setValueCurveAtTime(steps(o.f, o.spread || 0.6, o.rate || 45, d, Math.floor(V.rng() * 3)), T, d);
    const fl = filt(V, 'lowpass', o.lp || 3000, 0.7);
    s.connect(fl);
    out(V, fl, { a: 0.003, v: o.v, h: o.h == null ? 0.5 : o.h, pan: o.pan, rise: o.rise, fl: o.fl, to: o.to }, t, d);
    run(V, s, t, d);
  });
  // 金属 / 铃（FM）：调制深度从 idx 落下去，「铛——」的亮声慢慢变圆
  const bell = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, c = osc(V, 'sine', o.f), m = osc(V, 'sine', o.f * o.ratio), mg = gain(V, 0);
    const i0 = (o.idx || 2) * o.f * o.ratio;
    mg.gain.setValueAtTime(i0, T);
    mg.gain.exponentialRampToValueAtTime(Math.max(1, i0 * 0.06), T + d);
    m.connect(mg); mg.connect(c.frequency);
    out(V, c, { a: o.a || 0.002, two: [0.2, 0.45], v: o.v, pan: o.pan, to: o.to }, t, d);
    run(V, c, t, d); run(V, m, t, d);
  });
  // 琶音：一个振荡器按 step 秒换音，每个音重新起音；grow 越往后越响
  const arp = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, T = V.t0 + t, n = o.notes.length, step = o.step, d = n * step + (o.tail || 0.1);
    const s = osc(V, o.w || 'p25', o.notes[0]), g = gain(V, 0);
    for (let i = 0; i < n; i++) {
      const ti = T + i * step, v = o.v * (o.grow ? 0.45 + 0.55 * i / Math.max(1, n - 1) : 1);
      s.frequency.setValueAtTime(o.notes[i], ti);
      g.gain.setValueAtTime(i ? v * 0.2 : 0, ti);
      g.gain.linearRampToValueAtTime(v, ti + 0.004);
      if (i < n - 1) { g.gain.exponentialRampToValueAtTime(v * 0.3, ti + step * 0.85); g.gain.linearRampToValueAtTime(o.v * (o.grow ? 0.45 + 0.55 * (i + 1) / Math.max(1, n - 1) : 1) * 0.2, ti + step * 0.99); }
      else { g.gain.exponentialRampToValueAtTime(v * FLOOR, T + d - 0.004); g.gain.linearRampToValueAtTime(0, T + d); }
    }
    let x = s;
    if (o.lp) { x = filt(V, 'lowpass', o.lp, 0.7); s.connect(x); }
    x.connect(g); g.connect(o.to || V.out);
    run(V, s, t, d);
  });
  // 一串短音（气泡、水滴、冰晶叮叮）：同一个振荡器按顺序发声；seq 给了就按这些音，不然在 f: [低, 高] 里随机；bend 每个音结尾 / 开头的频率比；fall 越来越小
  const blips = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, T = V.t0 + t, gap = o.gap, n = Math.max(1, Math.min(o.n, Math.floor((V.max - 0.07 - t) / gap))), r = V.rng, len = Math.min(o.len, gap * 0.66);
    const s = osc(V, o.w || 'sine', 440), g = gain(V, 0);
    let tt = T;
    for (let i = 0; i < n; i++) {
      const f0 = o.seq ? o.seq[i % o.seq.length] : o.f[0] * Math.pow(o.f[1] / o.f[0], r());
      const amp = o.v * (o.seq ? 1 : 0.7 + 0.3 * r()) * (o.fall ? Math.pow(o.fall, i) : 1) * (o.grow ? 0.4 + 0.6 * i / n : 1);
      s.frequency.setValueAtTime(f0, tt);
      if (o.bend && o.bend !== 1) s.frequency.exponentialRampToValueAtTime(f0 * o.bend, tt + len * 0.9);
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(amp, tt + 0.003);
      g.gain.exponentialRampToValueAtTime(amp * 0.004, tt + len);
      g.gain.linearRampToValueAtTime(0, tt + len + 0.001);
      if (i < n - 1) tt += o.seq ? gap : gap * (0.75 + 0.5 * r());
    }
    let y = g;
    s.connect(g);
    if (o.pan != null && !V.lite && V.c.createStereoPanner) { const p = add(V, V.c.createStereoPanner()); p.pan.value = o.pan; g.connect(p); y = p; }
    y.connect(o.to || V.out);
    run(V, s, t, tt - T + len);
  });
  // 吼：两个差一点点的锯齿波 + 低八度 → 低通快速摆动（喉咙里的「呼噜」）→ 两个「口腔」共鸣（嘴从闭到开）
  const growl = lay((V, o) => {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, fl = filt(V, 'lowpass', o.lp || 900, 1.5), hp = V.lite ? fl : filt(V, 'highpass', 90, 0.7), L = V.lite ? [1] : [1, 1.013, 0.5];
    L.forEach(m => { const s = osc(V, 'sawtooth', 100); sweep(V, s.frequency, T, mul(o.f, m), o.gt || d); s.connect(fl); run(V, s, t, d); });
    if (hp !== fl) fl.connect(hp);
    lfo(V, o.rate || 18, o.depth || 280, fl.frequency, t, d, o.rate2);
    if (o.mouth && !V.lite) {
      const [m1, m2] = o.mouth, a = filt(V, 'peaking', m1[0], 3), b = filt(V, 'peaking', m2[0], 4);
      a.gain.value = 13; b.gain.value = 12;
      sweep(V, a.frequency, T, m1, d); sweep(V, b.frequency, T, m2, d);
      hp.connect(a); a.connect(b); out(V, b, Object.assign({}, o, { v: o.v * 0.55 }), t, d);
    } else out(V, hp, o, t, d);
  });
  // 和弦：iv 是半音数；spread 左右散开
  function chord(V, o) { o.iv.forEach((i, j) => tone(V, Object.assign({}, o, { f: mul(o.f, st(i)), pan: o.spread ? (j / Math.max(1, o.iv.length - 1) * 2 - 1) * o.spread : o.pan }))); }

  // ---------- 几个通用的骨架 ----------
  // 重击，从上到下四层：「啪」crk [频率, 多大, 几下]（1–4 kHz，两三十毫秒）+「打」p 频率、pv 多大（150–300 Hz）
  //   + 身子 body [亮, 闷]、bv、bl 长短（噪音从亮扫到闷）+「沉」f、s 多大（50–80 Hz）。前两层管「打没打到」，后两层管「多重」。
  //   中招隔 85 毫秒有第二下；大招隔 120 毫秒再来一记更低的（t2 改间隔，0 = 就一下：每个属性的节奏不一样），底下隆隆滚过去（rum）。每个属性的比例不一样，再盖上自己的声音
  function slam(V, k, o) {
    const D = IM[k], dr = drive(V, (o.drv || 2.2) + k * 0.4, 0.62, o.top || 6000), w = [0.85, 1, 1.1][k];
    const p = (o.p || 190) * [1.18, 1, 0.86][k], pv = (o.pv == null ? 0.6 : o.pv), f = (o.f || 60) * [1.2, 1.05, 0.9][k], s = (o.s == null ? 0.3 : o.s) * [0.7, 1, 1.2][k];
    if (o.crk) crack(V, { f: o.crk[0], v: o.crk[1] * [1.25, 1.55, 1.9][k], n: Math.min(o.crk[2] || 1, k + 1), d: o.cd || 0.026, q: o.cq });
    if (pv) punch(V, { f: p, d: [0.13, 0.17, 0.22][k] * (o.pl || 1), v: pv * w * 1.5, to: dr });
    if (o.body) noise(V, { ft: 'lowpass', f: [o.body[0], o.body[0] * 0.42, o.body[1]], gt: D * 0.36, d: D * [0.52, 0.48, 0.5][k] * (o.bl || 1), a: 0.0015, v: (o.bv || 0.4) * w * 1.25, q: o.bq, two: [0.14, 0.24], to: dr });
    if (s) boom(V, { f, d: D * [0.45, 0.45, 0.42][k] * (o.low || 1), v: s });
    const v2 = o.v2 || 1, t2 = o.t2 == null ? [0, 0.085, 0.12][k] : o.t2 * [0, 0.75, 1][k];
    if (k === 1 && t2) { if (pv) punch(V, { t: t2, f: p * 0.8, d: 0.14, v: pv * 0.5, to: dr }); if (o.crk) crack(V, { t: t2, f: o.crk[0] * 0.8, v: o.crk[1] * 0.4, d: 0.024, q: o.cq }); }
    if (k === 2) {
      if (t2) {
        if (pv) punch(V, { t: t2, f: p * 0.66, d: 0.3, v: pv * 0.75 * v2, to: dr });
        if (o.crk) crack(V, { t: t2, f: o.crk[0] * 0.7, v: o.crk[1] * 0.55, d: 0.04, q: o.cq, n: 2 });
        if (o.body) noise(V, { t: t2 - 0.002, ft: 'lowpass', f: [o.body[0] * 0.7, o.body[1]], d: D * 0.45 * (o.bl || 1), a: 0.003, v: (o.bv || 0.4) * 0.45 * v2, q: o.bq, two: [0.14, 0.26], wide: 0.5 });
        if (s) boom(V, { t: t2, f: f * 0.78, up: 2.2, d: D * 0.6 * (o.low || 1), v: s * 0.6 * v2, a: 0.004 });
      }
      if (o.rum !== 0) noise(V, { t: 0.14, kind: 'brown', ft: 'lowpass', f: [520, 170], d: D * 0.95, a: 0.05, v: 0.2 * (o.rum == null ? 1 : o.rum), two: [0.4, 0.4], fl: [11, 0.65], wide: 0.7 });
    }
    return dr;
  }
  // 大招蓄力的底：一条往上爬的低音
  const lift = (V, d, f, v) => tone(V, { w: 'sin2', f: [(f || 60), (f || 60) * 2.1], d, rise: 1, v: v || 0.16 });
  // 中招、大招蓄力的「充能」琶音（中招 4 个音、大招 8 个音，越来越响）
  function riser(V, k, root, sc, w, v) {
    if (!k) return;
    arp(V, { t: k === 1 ? 0.12 : 0.3, notes: scl(root, sc, k === 1 ? 4 : 8), step: k === 1 ? 0.085 : 0.1, w: w || 'p25', v: (v || 0.09) * (k === 1 ? 0.9 : 1.1), lp: 3400, tail: 0.12, grow: 1 });
  }

  // ---------- 17 个属性的配方：R[type][phase](V, tier) ----------
  // 写法：先写这个属性一听就认得出的那一层（当场搭的简化版只放得下前几层），再写垫底的
  const R = {};
  // 一般：干净、亮。白光「咻」地冲过去；命中「砰」+ 星星「叮」；大招像巨人跺脚，星星撒一地
  R.normal = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { w: 'triangle', f: [330, 659 * (1 + k * 0.25)], d, rise: 1, v: 0.4 });
      tone(V, { w: 'sine', f: [659, 1319 * (1 + k * 0.25)], d, rise: 1, v: 0.16, vib: [7, 30, 13] });
      noise(V, { f: [1800, 5200], q: 0.9, d, rise: 1, v: 0.16, wide: 0.5 });
      riser(V, k, KEY.normal * 2, MAJ, 'triangle', 0.16);
      if (k === 2) lift(V, d, 65);
    },
    launch(V, k) {
      const d = LA[k];
      blips(V, { t: 0.01, n: [4, 6, 9][k], gap: [0.05, 0.062, 0.075][k], len: 0.05, seq: scl(1047, MAJ, 9), w: 'triangle', v: 0.6, fall: 0.95 });
      whoosh(V, { d: d * [0.85, 0.85, 0.92][k], lo: 620, hi: 2300 + k * 300, q: 2.2, v: 0.3, pk: 0.5, low: k === 2 ? 0.3 : 0.12, air: 0.2 });
      tone(V, { w: 'triangle', f: [523, 1047 + k * 260], d: d * 0.8, a: d * 0.3, v: 0.16 });
      if (k === 2) tone(V, { w: 'sin2', f: [98, 175], d, rise: 1, v: 0.2 });
    },
    impact(V, k) {
      slam(V, k, { f: 62, p: 200, body: [3400, 700], bv: 0.26, bl: 0.6, crk: [2500, 0.7, 3], s: 0.26, rum: 0.3 });
      modal(V, { t: 0.006, f: [1568, 1319, 1047][k], d: 0.5 + k * 0.4, v: 0.5 });
      blips(V, { t: 0.03, n: 2 + k * 3, gap: 0.07, len: 0.046, seq: [2093, 2637, 3136, 2349, 3520], w: 'triangle', v: 0.3, fall: 0.92, pan: 0.3 });
      noise(V, { f: [5200, 3000], q: 0.8, d: 0.18 + k * 0.1, a: 0.001, v: 0.14, two: [0.15, 0.3], wide: 0.6 });
      if (k === 2) chord(V, { t: 0.12, f: 523, iv: [0, 4, 7, 12], d: 1.6, a: 0.004, two: [0.25, 0.45], v: 0.26, w: 'triangle', spread: 0.6 });
    },
  };
  // 火：吸一口气「呼——」+ 火星噼啪；喷火，火苗没准头地抖；命中「轰」——火团鼓起来、翻滚、余烬噼啪半天
  R.fire = {
    charge(V, k) {
      const d = CH[k];
      noise(V, { ft: 'lowpass', f: [380, 1500 + k * 500], d, rise: 1, v: 0.55, q: 1.6, fl: [17, 0.6], wide: k ? 0.5 : 0 });
      crackle(V, { d, rate: 24 + k * 10, f: 2300, v: 0.42, a: d * 0.5, h: 0.5 });
      if (k) noise(V, { f: [700, 2600], q: 0.8, d, rise: 1, v: 0.18, fl: [24, 0.7], wide: 0.7 });
      if (k) growl(V, { f: [62, 98], d, rise: 1, v: 0.14, lp: 700, rate: 15, rate2: 26, depth: 300 });
      if (k === 2) lift(V, d, 58, 0.12);
    },
    launch(V, k) {
      const d = LA[k];
      noise(V, { f: [620, 1700, 560], d, a: d * 0.18, h: 0.25, v: 0.6, q: 1.3, fl: [17, 0.85], wide: 0.5 });
      crackle(V, { d, rate: 30, f: k === 2 ? 1900 : 2500, v: 0.5, h: 0.6 });
      if (!k) noise(V, { ft: 'lowpass', f: [260, 760, 300], d, a: 0.04, h: 0.35, v: 0.2, fl: [15, 0.6] });
      if (k) growl(V, { f: k === 2 ? [84, 124, 92] : [98, 120], d, a: 0.06, h: 0.35, v: k === 2 ? 0.16 : 0.14, lp: 900, rate: 17, depth: 300 });
      if (k === 2) noise(V, { f: [1300, 2800, 1000], q: 1.2, d, a: d * 0.35, v: 0.34, fl: [11, 0.9], wide: 0.8 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0.17, f: 56, p: 165, pv: 0.5, body: [2600, 260], bv: 0.62, bl: 1.05, crk: [1500, 0.42, 2], s: 0.3, drv: 3, rum: 0.5 });
      noise(V, { t: 0.01, ft: 'lowpass', f: [420, 1150, 340], d: d * 0.95, a: 0.05 + k * 0.02, v: 0.75, q: 2.4, two: [0.3, 0.45], fl: [12, 0.85], wide: 0.5 });   // 火团鼓起来、翻滚
      crackle(V, { t: 0.06, d: d * 0.96, rate: 30 + k * 6, f: 1800, v: 0.8, h: 0.3, fall: 1, pan: -0.35 });
      if (k) crackle(V, { t: 0.1, d: d * 0.92, rate: 20, f: 2900, v: 0.24, h: 0.3, fall: 0.9, pan: 0.4 });
      if (k === 2) {
        growl(V, { t: 0.1, f: [92, 58], d: d * 0.7, a: 0.05, v: 0.18, lp: 620, rate: 13, depth: 220 });
        noise(V, { t: 0.2, f: [500, 1100, 360], q: 0.8, d: d * 0.8, a: 0.25, v: 0.26, fl: [9, 0.9], wide: 0.85 });
      }
    },
  };
  // 水：气泡咕噜咕噜往上冒；泡泡弹「啵」/ 浪「哗——」；命中水花炸开、水珠噼里啪啦落下来，大招一整面浪拍下来再退回去
  R.water = {
    charge(V, k) {
      const d = CH[k], n = [5, 9, 18][k];
      blips(V, { n, gap: d / (n + 0.5), len: 0.055, f: [360, 900], bend: 2, w: 'sine', v: 0.5, grow: 1 });
      if (k) blips(V, { t: 0.04, n: n - 2, gap: d / n, len: 0.06, f: [200, 460], bend: 1.8, w: 'sine', v: 0.42, pan: 0.4, grow: 1 });
      noise(V, { ft: 'lowpass', f: [350, 1100 + k * 300], d, rise: 1, v: 0.1 + k * 0.08, q: 4, lfo: [5, 260, 10] });
      riser(V, k, KEY.water, PENTA, 'sine', 0.2);
      if (k === 2) lift(V, d, 70, 0.14);
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        tone(V, { f: [300, 1150], d: 0.13, a: 0.005, v: 0.55 });
        tone(V, { t: 0.1, f: [420, 1500], d: 0.11, a: 0.004, v: 0.34 });
        noise(V, { t: 0.03, ft: 'lowpass', f: [500, 2200, 700], d: 0.3, a: 0.1, v: 0.3, q: 4 });
        blips(V, { t: 0.14, n: 4, gap: 0.05, len: 0.035, f: [900, 1700], bend: 1.6, v: 0.24 });
        return;
      }
      noise(V, { ft: 'lowpass', f: [420, 2100, 700], d, a: d * 0.5, v: 0.5, q: 3.5, lfo: [6, 320], wide: 0.4 });
      noise(V, { f: [1300, 3600, 1800], d, a: d * 0.55, v: 0.12 + (k === 1 ? 0.1 : 0), q: 0.7, fl: [38, 0.6], wide: 0.7 });
      blips(V, { t: 0.04, n: 5 + k * 6, gap: 0.066, len: 0.044, f: [480, 1300], bend: 1.8, v: 0.4 });
      if (k === 2) {
        noise(V, { kind: 'brown', ft: 'lowpass', f: [220, 700], d, rise: 1, v: 0.34, fl: [8, 0.4] });
        tone(V, { w: 'sin2', f: [82, 130, 96], d, a: d * 0.6, v: 0.2 });
      }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0.15, f: 72, p: 230, pv: 0.4, body: [2400, 420], bv: 0.1, bq: 2, crk: [1700, 1, 2], cd: 0.05, s: 0.2, rum: 0.6 });
      noise(V, { f: [3000, 4000, 1300], gt: d * 0.5, d: d * 0.62, a: 0.003, v: 0.46, q: 0.6, two: [0.14, 0.3], fl: [45, 0.35], wide: 0.65 });   // 水花
      blips(V, { t: 0.05, n: 6 + k * 8, gap: 0.055, len: 0.036, f: [1000, 2800], bend: 0.6, v: 0.7, fall: 0.96, pan: -0.45 });   // 水珠落下来
      noise(V, { t: 0.06 + k * 0.05, ft: 'lowpass', f: [2200, 500], d: d * 0.85, a: 0.06 + k * 0.08, v: 0.12 + k * 0.02, q: 3, lfo: [4, 320], two: [0.4, 0.45] });   // 水往回落
      if (k) blips(V, { t: 0.11, n: 5 + k * 6, gap: 0.08, len: 0.05, f: [420, 1300], bend: 1.7, v: 0.44, fall: 0.95, pan: 0.45 });
      if (k === 2) noise(V, { t: 0.5, f: [900, 2400, 700], q: 0.6, d: 1.5, a: 0.5, v: 0.2, fl: [26, 0.5], wide: 0.85 });   // 浪退回去
    },
  };
  // 草：木琴五声音阶 + 叶子沙沙；叶片咻咻 / 藤蔓「啪」/ 阳光和弦升起来；命中木头一响、叶子飞散，大招一树的花开
  R.grass = {
    charge(V, k) {
      const d = CH[k], n = 3 + k * 2;
      scl(KEY.grass, PENTA, n).forEach((f, i) => modal(V, { m: 'wood', t: i * d / (n + 0.4), f, d: 0.2, v: 0.22 + 0.2 * i / n, pan: i % 2 ? 0.3 : -0.3 }));
      noise(V, { f: [2600, 4200], d, rise: 1, v: 0.22, q: 1.1, fl: [30, 0.9], wide: k ? 0.6 : 0 });
      if (k === 2) { chord(V, { f: KEY.grass / 2, iv: [0, 4, 7, 12], d, rise: 1, v: 0.09, w: 'triangle', spread: 0.6 }); lift(V, d, 62, 0.1); }
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        [0, 0.09, 0.17].forEach((t, i) => noise(V, { t, f: [1500, 4600 - i * 400, 2400], q: 2.2, d: 0.13, a: 0.04, v: 0.5, pan: i * 0.5 - 0.5 }));
        rubble(V, { mat: 'leaf', d: 0.36, v: 0.2 });
        return;
      }
      noise(V, { f: [2900, 4700, 3300], d, a: d * 0.4, v: k === 1 ? 0.16 : 0.3, q: 1.3, fl: [24, 0.95], wide: 0.6 });
      if (k === 1) {   // 藤蔓抽过去
        tone(V, { w: 'triangle', f: [180, 760], d: 0.3, rise: 1, v: 0.34 });
        crack(V, { t: 0.29, f: 2000, v: 1.7, d: 0.04, n: 3 });
        modal(V, { t: 0.29, m: 'wood', f: 587, d: 0.3, v: 0.6 });
        whoosh(V, { d: 0.3, lo: 500, hi: 1900, q: 3, v: 0.24, pk: 0.9, low: 0, air: 0 });
        return;
      }
      chord(V, { f: [KEY.grass * 0.5, KEY.grass], iv: [0, 4, 7, 12], d, gt: d * 0.8, rise: 1, v: 0.15, w: 'triangle', spread: 0.6 });
      scl(KEY.grass, PENTA, 8).forEach((f, i) => modal(V, { m: 'wood', t: 0.15 + i * 0.095, f, d: 0.22, v: 0.12 + 0.014 * i, pan: i % 2 ? 0.5 : -0.5 }));
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0, f: 80, p: 240, pv: 0.42, body: [2600, 600], bv: 0.2, crk: [1900, 0.5, 2], s: 0.16, rum: 0.35 });
      modal(V, { m: 'wood', f: [494, 415, 330][k], d: 0.34 + k * 0.16, v: 0.65 });
      rubble(V, { mat: 'leaf', t: 0.02, d: d * 0.95, v: 0.3, fall: 1 });
      noise(V, { t: 0.02, f: [4000, 2800], d: d * 0.85, a: 0.02, v: 0.26, q: 1.6, fl: [20, 0.97], wide: 0.7 });
      if (k) rubble(V, { mat: 'wood', t: 0.06, d: d * 0.6, v: 0.2 });
      if (k === 2) {
        scl(KEY.grass, PENTA, 9).forEach((f, i) => modal(V, { m: 'wood', t: 0.16 + i * 0.07, f, d: 0.3, v: 0.16, pan: i % 2 ? 0.55 : -0.55 }));
        chord(V, { t: 0.5, f: KEY.grass, iv: [0, 4, 7, 12], d: 1.5, a: 0.1, v: 0.07, w: 'triangle', spread: 0.7 });
      }
    },
  };
  // 电：高压线「嗡」+ 越来越尖的充电声，火花越来越密；「噼」+ 电流乱跳；命中最亮的一下「咔！」，大招雷声滚过去
  R.spark = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { w: 'sine', f: [1400, 4200 + k * 500], d, rise: 1, v: 0.16 });   // 充电的尖音
      crackle(V, { d, rate: 30 + k * 12, f: 3300, q: 0.6, v: 0.4, rise: 1 });
      tone(V, { w: 'p25', f: 100, d, rise: 1, v: 0.2, lp: [700, 2600], q: 2, am: [50, 0.3] });
      if (k) zap(V, { t: d * 0.35, d: d * 0.62, f: 1500, spread: 0.8, rate: 40, v: 0.16, rise: 1, fl: [22, 0.9], pan: 0.4 });
      if (k === 2) { zap(V, { t: 0.1, d: d * 0.85, f: 820, spread: 0.7, rate: 30, v: 0.14, rise: 1, fl: [13, 0.95], pan: -0.4 }); lift(V, d, 55, 0.12); }
    },
    launch(V, k) {
      const d = LA[k];
      crack(V, { f: 3200, v: 0.8, d: 0.03, n: k + 1 });
      zap(V, { d: d * 0.92, f: 1400 + k * 250, spread: 0.8, rate: 46, v: 0.4, lp: 5200, h: 0.6, pan: [-0.3, 0.3], fl: [28, 0.6] });
      crackle(V, { t: 0.02, d: d * 0.9, rate: 44, f: 3600, q: 0.6, v: 0.3, h: 0.5 });
      if (k) zap(V, { t: 0.03, d: d * 0.85, f: 2300, spread: 0.5, rate: 70, v: 0.12, lp: 6000, pan: [0.4, -0.3], fl: [35, 0.8] });
      if (k === 2) {
        noise(V, { f: [5200, 3000], q: 0.8, d, a: 0.003, v: 0.3, two: [0.2, 0.4], fl: [22, 0.97], wide: 0.5 });
        tone(V, { w: 'p25', f: [100, 140], d, a: 0.1, h: 0.4, v: 0.1, lp: 2600, am: [25, 0.9] });
      }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0.06, f: 60, p: 215, pv: 0.5, body: [8500, 2600], bv: 0.3, bl: 0.22, crk: [3600, 1.1, 4], cd: 0.02, cq: 0.5, s: 0.2, rum: 0.15, top: 9000, drv: 3.4 });
      zap(V, { d: 0.26 + k * 0.2, f: 1500, spread: 0.9, rate: 46, v: 0.75, lp: 5600, fl: [26, 0.95] });
      crackle(V, { t: 0.02, d: d * 0.5, rate: 46, f: 4200, q: 0.8, v: 0.6, h: 0.2, fall: 1.6, pan: 0.25 });
      [0.11, 0.2, 0.33, 0.52].slice(0, k * 2).forEach((t, i) => { crack(V, { t, f: 3400 - i * 300, v: 1.1 - i * 0.14, d: 0.02, n: 2, q: 0.5 }); zap(V, { t, d: 0.1, f: 1700 - i * 150, spread: 0.8, rate: 60, v: 0.8, lp: 8000, pan: i % 2 ? 0.5 : -0.5 }); });   // 又跳几下
      tone(V, { t: 0.02, w: 'p25', f: 100, d: d * 0.6, a: 0.004, v: 0.5, lp: 3800, am: [25, 0.98] });   // 嗞、嗞、嗞
      if (k === 2) {   // 雷：一团一团滚过去
        boom(V, { t: 0.2, f: 56, up: 2.4, d: 1.1, v: 0.4 }); boom(V, { t: 0.62, f: 48, up: 1.8, d: 1, v: 0.2 });
        crackle(V, { t: 0.16, d: d * 0.95, rate: 11, ft: 'lowpass', f: 900, q: 0.5, v: 0.36, a: 0.02, h: 0.3, fall: 0.7, pan: -0.5 });
        crackle(V, { t: 0.3, d: d * 0.9, rate: 8, ft: 'lowpass', f: 600, q: 0.5, v: 0.4, a: 0.02, h: 0.3, fall: 0.7, pan: 0.5 });
      }
    },
  };
  // 冰：玻璃边上搓出来的「呜——」+ 结冰的细响；「铮」/ 风雪打转 / 冰川吱嘎；命中「咔嚓」碎一地，叮叮当当落下来
  R.ice = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { f: [1568, 1568 * (1.06 + k * 0.06)], d, rise: 1, v: 0.2, vib: [5, 14], pan: -0.4 });
      tone(V, { f: [2349, 2349 * (1.06 + k * 0.06)], d, rise: 1, v: 0.16, vib: [6, 14], pan: 0.4 });
      rubble(V, { mat: 'ice', d, v: 0.2, fall: 0.01, rate: 0.7 + k * 0.3 });   // 结冰的细响
      noise(V, { f: [3200, 5600], q: 1.2, d, rise: 1, v: 0.12, wide: 0.6 });
      if (k) tone(V, { f: [3136, 3500], d, rise: 1, v: 0.08, vib: [7, 14] });
      if (k === 2) { noise(V, { f: [700, 1900], d, rise: 1, v: 0.2, q: 5, lfo: [3, 300, 7] }); lift(V, d, 65, 0.1); }
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        modal(V, { m: 'glass', f: 1760, d: 0.4, v: 0.34 });
        modal(V, { t: 0.07, m: 'glass', f: 2349, d: 0.3, v: 0.2 });
        noise(V, { f: [3000, 6000, 3600], d: 0.26, a: 0.1, v: 0.26, q: 1.4 });
        return;
      }
      noise(V, { f: [1100, 3000, 1500], d, a: d * 0.4, v: 0.4, q: 7, lfo: [5, 500], pan: -0.4 });   // 风雪的哨音
      noise(V, { f: [1500, 3800, 2000], d, a: d * 0.5, v: 0.3, q: 8, lfo: [6.3, 600], pan: 0.4 });
      noise(V, { f: [4200, 6500, 4600], d, a: d * 0.45, v: 0.2, q: 0.9, fl: [28, 0.6], wide: 0.7 });
      blips(V, { t: 0.05, n: 6 + k * 7, gap: 0.062, len: 0.044, f: [2000, 4200], w: 'sine', v: 0.16, pan: 0.3 });
      if (k === 2) {
        tone(V, { w: 'sawtooth', f: [92, 64], d, a: 0.1, h: 0.4, v: 0.22, lp: 700, q: 4, fl: [16, 0.85] });
        rubble(V, { mat: 'ice', t: 0.2, d: 0.9, v: 0.24, fall: 0.2, f: 0.6 });
      }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0, f: 74, p: 260, pv: 0.34, body: [6000, 1600], bv: 0.3, bl: 0.34, crk: [3700, 1.2, 4], cq: 0.9, s: 0.14, top: 9000, rum: 0.3 });
      modal(V, { m: 'glass', f: 1319, d: 0.5 + k * 0.4, v: 0.28, pan: -0.2 });
      rubble(V, { mat: 'ice', t: 0.03, d: d * 0.95, v: 0.55, fall: 1.2, rate: 1.2 + k * 0.3 });
      modal(V, { t: 0.022, m: 'glass', f: 1976, d: 0.4 + k * 0.3, v: 0.2, pan: 0.3 });
      if (k) rubble(V, { mat: 'shard', t: 0.05, d: d * 0.6, v: 0.24, fall: 1.4 });
      if (k === 2) {
        modal(V, { t: 0.12, m: 'glass', f: 440, d: 1.8, v: 0.15 });
        blips(V, { t: 0.35, n: 14, gap: 0.09, len: 0.06, f: [2000, 4600], w: 'sine', v: 0.13, fall: 0.93, pan: 0.4 });
      }
    },
  };
  // 功夫：大鼓「咚、咚」；出拳带风，衣服「唰」地一抖；命中最干、最硬——「啪！」贴着肉的一下，大招三连
  R.fight = {
    charge(V, k) {
      const d = CH[k], hit = (t, v, f) => { punch(V, { t, f, d: 0.16, v }); crack(V, { t, f: 900, q: 1.6, v: v * 0.5, d: 0.03 }); };
      if (k === 0) { hit(0, 0.4, 150); hit(0.17, 0.62, 180); } else if (k === 1) [0, 0.18, 0.34, 0.42].forEach((t, i) => hit(t, 0.38 + i * 0.1, 145 + i * 14));
      else [0, 0.24, 0.46, 0.64, 0.8, 0.92, 1.02, 1.1, 1.16].forEach((t, i) => hit(t, 0.34 + i * 0.045, 140 + i * 9));   // 鼓点越来越密
      noise(V, { f: [300, 1200], q: 1.4, d, rise: 1, v: 0.26 });
      if (k) tone(V, { w: 'sawtooth', f: [110, 165], d, rise: 1, v: 0.07, lp: [400, 1500], q: 2 });
    },
    launch(V, k) {
      // 拳风 + 衣服一抖
      const fist = (t, d, p, v) => {
        noise(V, { t, f: [210, 780, 330], q: 1.9, d, a: d * 0.62, v, pan: p });
        noise(V, { t: t + d * 0.45, f: [2600, 1500], q: 1.2, d: d * 0.4, a: 0.012, v: v * 0.4, fl: [60, 0.9] });
      };
      if (k === 0) { fist(0, 0.26, 0, 0.8); return; }
      if (k === 1) { fist(0, 0.24, -0.3, 0.7); fist(0.2, 0.32, 0.3, 0.85); return; }
      // 大招：冲过去，再三下拳风（每一拳打中的「砰」由特效那边调 impact 0，这里不重复）
      whoosh(V, { d: 0.55, lo: 240, hi: 1200, v: 0.55, pk: 0.75, air: 0.12 });
      [0.4, 0.6, 0.8].forEach((t, i) => fist(t, 0.22, i % 2 ? 0.4 : -0.4, 0.75 + i * 0.1));
      tone(V, { w: 'sin2', f: [82, 147], d: LA[2], rise: 1, v: 0.18 });
    },
    impact(V, k) {
      const dr = slam(V, k, { t2: 0, f: 70, p: 175, pv: 0.95, pl: 0.9, body: [1900, 420], bv: 0.34, bl: 0.35, crk: [1500, 0.8, 2], cd: 0.04, cq: 1.3, drv: 3.6, s: 0.34, rum: 0.3, top: 4200 });
      noise(V, { f: 780, q: 1.8, d: 0.06, a: 0.001, v: 0.7, to: dr });   // 「啪」贴着肉
      if (k) { punch(V, { t: 0.1, f: 205, d: 0.16, v: 0.6, to: dr }); crack(V, { t: 0.1, f: 1300, v: 0.5, d: 0.035, q: 1.3 }); }
      if (k === 2) {
        punch(V, { t: 0.26, f: 150, d: 0.34, v: 0.85, to: dr }); crack(V, { t: 0.26, f: 1500, v: 0.7, d: 0.05, n: 2, q: 1.1 });
        boom(V, { t: 0.26, f: 58, d: 0.8, v: 0.26 });
        noise(V, { t: 0.27, ft: 'lowpass', f: [3000, 260], d: 1, a: 0.003, v: 0.4, two: [0.1, 0.3], wide: 0.5 });
        rubble(V, { mat: 'dirt', t: 0.32, d: 1.1, v: 0.24 });
      }
    },
  };
  // 毒：咕嘟咕嘟冒泡 + 嘶；「啵」一滴 / 「嗤——」喷；命中「啪叽」——黏的、湿的，接着滋滋响
  R.poison = {
    charge(V, k) {
      const d = CH[k], n = 4 + k * 4;
      blips(V, { n, gap: d / (n + 0.5), len: 0.1, f: [150, 360], bend: 1.9, w: 'sin2', v: 0.75, grow: 1 });
      noise(V, { ft: 'lowpass', f: [300, 900], d, rise: 1, v: 0.14, q: 12, lfo: [7, 260, 13] });
      noise(V, { f: [4400, 5600], q: 1.6, d, rise: 1, v: 0.16 });
      if (k) tone(V, { w: 'sawtooth', f: [139, 147], d, rise: 1, v: 0.16, lp: 900, vib: [4, 90, 8], pan: -0.3 });
      if (k === 2) { tone(V, { w: 'sawtooth', f: [196, 208], d, rise: 1, v: 0.12, lp: 900, vib: [5, 90, 9], pan: 0.3 }); }
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        tone(V, { w: 'sin2', f: [760, 210], d: 0.2, v: 0.6, vib: [24, 90] });
        blips(V, { t: 0.12, n: 3, gap: 0.08, len: 0.06, f: [220, 420], bend: 1.8, w: 'sin2', v: 0.42 });
        noise(V, { t: 0.02, f: [4000, 5000], q: 1.2, d: 0.34, a: 0.06, v: 0.14 });
        return;
      }
      noise(V, { f: [2600, 4600, 3200], d, a: 0.06, h: 0.4, v: 0.3, q: 1.2, fl: [18, 0.5], wide: 0.4 });   // 嗤——
      noise(V, { ft: 'lowpass', f: [380, 950, 400], d, a: d * 0.3, v: 0.46, q: 9, lfo: [11, 340] });
      blips(V, { t: 0.05, n: 4 + k * 5, gap: 0.085, len: 0.07, f: [170, 430], bend: 1.7, w: 'sin2', v: 0.42 });
      if (k === 2) tone(V, { w: 'sawtooth', f: [104, 78], d, a: 0.15, h: 0.3, v: 0.09, lp: 520, vib: [5, 130] });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0, f: 66, p: 200, pv: 0.36, body: [1400, 300], bv: 0.16, bq: 4, crk: [900, 0.4, 1], cd: 0.05, s: 0.22, rum: 0.4 });
      noise(V, { ft: 'lowpass', f: [3600, 420], d: 0.3 + k * 0.12, a: 0.004, v: 0.6, q: 9, lfo: [27, 900, 12] });   // 「啪叽」
      tone(V, { w: 'sin2', f: [460, 110], d: 0.26 + k * 0.1, v: 0.5, vib: [19, 150] });
      crackle(V, { t: 0.06, d: d * 0.95, rate: 40, f: 5400, q: 2.5, v: 0.26, h: 0.35, fall: 0.6 });   // 滋滋
      blips(V, { t: 0.1, n: 4 + k * 5, gap: 0.095, len: 0.08, f: [160, 460], bend: 1.8, w: 'sin2', v: 0.66, fall: 0.94, pan: -0.35 });
      if (k === 2) {
        blips(V, { t: 0.4, n: 10, gap: 0.15, len: 0.1, f: [110, 280], bend: 1.9, w: 'sin2', v: 0.5, fall: 0.92, pan: 0.45 });
        chord(V, { t: 0.14, f: [147, 131], iv: [0, 6], d: 1.6, a: 0.05, v: 0.12, w: 'sawtooth', lp: [1200, 300], vib: [4, 70, 2.5], spread: 0.6 });
      }
    },
  };
  // 地面：隆隆 + 碎石；「噗」一蓬沙 / 沙尘 / 地震往上涌；命中最低、最长——整块地在抖，土块哗啦啦
  R.ground = {
    charge(V, k) {
      const d = CH[k];
      noise(V, { kind: 'brown', ft: 'lowpass', f: [240, 620], d, rise: 1, v: 0.6, q: 1, fl: [14, 0.75] });
      rubble(V, { mat: 'dirt', d, v: 0.3, fall: 0.01, rate: 0.7 + k * 0.3 });
      if (k) tone(V, { w: 'sin2', f: [62, 98], d, rise: 1, v: 0.24, fl: [13, 0.5] });
      if (k === 2) {
        rubble(V, { mat: 'rock', t: 0.35, d: 0.9, v: 0.12, f: 0.6, fall: 0.01 });
        noise(V, { f: [450, 1000], q: 0.8, d, rise: 1, v: 0.26, fl: [19, 0.8], wide: 0.7 });
      }
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        punch(V, { f: 130, d: 0.12, v: 0.4 });
        noise(V, { f: [2200, 3600, 1900], q: 0.7, d: 0.34, a: 0.05, v: 0.44, fl: [44, 0.5], wide: 0.4 });
        rubble(V, { mat: 'dirt', t: 0.03, d: 0.34, v: 0.34 });
        return;
      }
      noise(V, { kind: 'brown', ft: 'lowpass', f: [300, 1000, 380], d, a: d * 0.5, v: 0.62, fl: [13, 0.75], wide: 0.4 });
      noise(V, { f: [2300, 3400, 1900], q: 0.8, d, a: d * 0.45, v: 0.07, fl: [40, 0.6], wide: 0.8 });   // 沙子
      rubble(V, { mat: 'dirt', d, v: 0.6, f: 0.8, fall: 0.01, rate: 1 });
      for (let i = 0, n = 4 + k * 2; i < n; i++) boom(V, { t: d * 0.9 * i / n, f: 96 - i * 2, up: 2.2, d: 0.13, v: 0.16 + 0.2 * i / n });   // 地面一截一截拱过去：隆、隆、隆
      if (k === 2) { rubble(V, { mat: 'rock', d, v: 0.3, fall: 0.01, f: 0.7 }); tone(V, { w: 'sin2', f: [58, 98], d, rise: 1, v: 0.24 }); }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0.19, v2: 0.65, f: 50, p: k ? 135 : 112, pv: 0.85, body: [k ? 850 : 620, 160], bv: 0.6, bl: 1.2, crk: [620, 0.8, 2], cd: 0.05, s: 0.46, low: 1.25, rum: 0.75, top: 2600, drv: 2.8 });
      rubble(V, { mat: 'dirt', t: 0.04, d: d * 0.98, v: k ? 0.55 : 0.4, f: k ? 0.5 : 0.4, fall: 1.1, rate: 1 });
      noise(V, { t: 0.02, kind: 'brown', ft: 'lowpass', f: [700, 200], d: d * 0.98, a: 0.004, v: k === 2 ? 0.27 : 0.42, two: [0.2, 0.35], fl: [9, k === 2 ? 0.7 : 0.9] });
      if (k === 2) rubble(V, { mat: 'rock', t: 0.12, d: d * 0.85, v: 0.2, f: 0.5, fall: 1.1 });
      if (k === 2) noise(V, { t: 0.3, f: [2400, 1500], q: 0.6, d: 1.6, a: 0.3, v: 0.07, fl: [30, 0.6], wide: 0.85 });   // 尘土落下来
    },
  };
  // 飞行：扑扇翅膀；尖尖的「咻」/ 俯冲的哨音 / 旋风；命中一团空气炸开「嘭」，羽毛和风转着散掉
  R.flying = {
    charge(V, k) {
      const d = CH[k], n = [2, 4, 9][k];
      for (let i = 0; i < n; i++) {   // 翅膀
        const u = k === 2 ? 1 - Math.pow(1 - i / n, 1.35) : i / n;
        noise(V, { t: u * d, f: [1100, 380], q: 0.9, d: Math.min(0.16, d / n), a: 0.035, v: 0.45 + 0.35 * i / n, pan: i % 2 ? 0.35 : -0.35 });
      }
      noise(V, { f: [1400, 3400], d, rise: 1, v: 0.26, q: 9 });
      if (k === 2) noise(V, { f: [900, 2400], d, rise: 1, v: 0.24, q: 7, lfo: [3, 400, 7], wide: 0.6 });
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        noise(V, { f: [1500, 4200, 2000], d: 0.32, a: 0.12, v: 0.6, q: 8 });
        noise(V, { f: [2600, 3800], d: 0.3, a: 0.1, v: 0.2, q: 1.2, fl: [48, 0.95], wide: 0.6 });
        return;
      }
      if (k === 1) {   // 俯冲：哨音从高处落下来再拉起
        noise(V, { f: [4400, 1100, 2400], d, a: d * 0.45, v: 0.6, q: 11 });
        noise(V, { f: [3000, 760, 1700], d, a: d * 0.5, v: 0.34, q: 8, pan: 0.4 });
        noise(V, { f: [2600, 3600], d, a: d * 0.5, v: 0.16, q: 1.1, fl: [44, 0.95], wide: 0.7 });
        return;
      }
      noise(V, { f: [700, 2300, 900], d, a: d * 0.5, v: 0.5, q: 6, lfo: [2.6, 600, 6], pan: [-0.7, 0.7] });   // 旋风
      noise(V, { f: [1200, 3400, 1500], d, a: d * 0.6, v: 0.4, q: 8, lfo: [3.6, 800, 8], pan: [0.7, -0.7] });
      noise(V, { ft: 'lowpass', f: [300, 900, 360], d, a: d * 0.6, v: 0.5, am: [5, 0.95, 9] });   // 旋风一圈一圈扫过来
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0, f: 84, p: 230, pv: 0.4, body: [2200, 900], bv: 0.1, bl: 0.35, crk: [1000, 0.9, 1], cd: 0.06, s: 0.1, rum: 0 });
      noise(V, { f: [2500, 600], d: d * 0.7, a: 0.002, v: 1.2, q: 12, two: [0.25, 0.4], pan: [-0.2, 0.7] });
      noise(V, { t: 0.04, f: [680, 1450, 480], d: d * 0.95, a: 0.04, v: k ? 1.2 : 0.8, q: 20, lfo: [5, 420, 2.5], am: k === 1 ? 0 : [6, 0.95, 3.5], pan: [0.7, -0.4] });
      noise(V, { t: 0.04, f: [3800, 2800], d: d * 0.4, a: 0.02, v: 0.04, q: 1.4, fl: [30, 0.98], wide: 0.7 });   // 羽毛
      if (k === 2) noise(V, { t: 0.1, f: [600, 1700, 420], d: d * 0.95, a: 0.25, v: 0.5, q: 9, lfo: [2.2, 340], am: [4, 0.95, 2.5], wide: 0.7 });
    },
  };
  // 心灵：两个差一点点的音「嗡哇嗡哇」往上；梦境波；命中不是「砰」，是整个空间扭一下「嗡哇——」+ 玻璃一样的和声
  R.psychic = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { f: [415, 831 + k * 150], d, rise: 1, v: 0.3, vib: [6, 60, 11], pan: -0.5 });
      tone(V, { f: [424, 850 + k * 154], d, rise: 1, v: 0.3, vib: [6.5, 60, 12], pan: 0.5 });
      tone(V, { w: 'triangle', f: [207, 415 + k * 75], d, rise: 1, v: 0.2, am: [8, 0.8, 16] });
      if (k) blips(V, { t: 0.12, n: 4 + k * 5, gap: 0.09, len: 0.06, seq: scl(KEY.psychic * 2, WHOLE, 9), w: 'sine', v: 0.18, grow: 1 });
      if (k === 2) chord(V, { f: KEY.psychic / 2, iv: [0, 4, 8], d, rise: 1, v: 0.1, w: 'triangle', am: [5, 0.7, 14], spread: 0.7 });
    },
    launch(V, k) {
      const d = LA[k];
      tone(V, { f: [520, 1400, 880], d, a: d * 0.35, h: 0.2, v: 0.36, vib: [11, 100], am: [10, 0.6, 18], pan: [-0.4, 0.4] });
      tone(V, { f: [530, 1430, 900], d, a: d * 0.35, h: 0.2, v: 0.3, vib: [9, 100], pan: [0.4, -0.4] });
      if (k) {
        tone(V, { w: 'triangle', f: [208, 415, 277], d, a: d * 0.4, v: 0.26, am: [6, 0.6, 12] });
        blips(V, { t: 0.08, n: 4 + k * 5, gap: 0.075, len: 0.05, seq: scl(KEY.psychic * 2, WHOLE, 9), w: 'sine', v: 0.15 });
      }
      if (k === 2) noise(V, { f: [700, 3000, 1100], d, a: d * 0.6, v: 0.2, q: 9, lfo: [7, 600], wide: 0.6 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0, f: 78, p: 330, pv: 0.36, body: [1600, 500], bv: 0.02, s: 0.12, low: 0.7, rum: 0 });
      tone(V, { w: 'sin2', f: [1661, 1397, 831], gt: d * 0.8, d: d * 0.85, a: 0.003, v: 0.4, vib: [13, 70, 5], am: [13, 0.8, 5], pan: -0.4 });
      tone(V, { w: 'sin2', f: [1690, 1425, 850], gt: d * 0.8, d: d * 0.85, a: 0.003, v: 0.34, vib: [11, 70, 4], am: [11, 0.8, 4], pan: 0.4 });
      modal(V, { t: 0.01, m: 'glass', f: 2217, d: 0.45 + k * 0.3, v: 0.3 });
      if (k) chord(V, { t: 0.04, f: KEY.psychic * 2, iv: [0, 4, 8, 12], d: d * 0.95, a: 0.02, v: 0.22, am: [7, 0.7, 3], w: 'triangle', spread: 0.8 });
      if (k === 2) {
        tone(V, { t: 0.12, w: 'sin2', f: [233, 117, 208], d: d * 0.95, a: 0.06, v: 0.2, vib: [4, 110] });
        blips(V, { t: 0.25, n: 13, gap: 0.1, len: 0.065, seq: scl(KEY.psychic * 2, WHOLE, 7).reverse(), w: 'sine', v: 0.14, fall: 0.92 });
      }
    },
  };
  // 虫：蛐蛐「嘀哩嘀哩」+ 翅膀嗡嗡；嗡一下咬 / 射丝「咻」/ 一大群；命中「咔」——甲壳一响，接着一群小家伙噼里啪啦
  const chirps = (V, t, n, gap, f, v, pan) => { for (let i = 0; i < n; i++) tone(V, { t: t + i * gap, w: 'triangle', f: [f, f * 1.06], d: gap * 0.62, a: gap * 0.15, h: 0.3, v: v * (0.6 + 0.4 * (i + 1) / n), am: [62, 0.95], pan }); };
  R.bug = {
    charge(V, k) {
      const d = CH[k];
      chirps(V, 0.02, [2, 3, 7][k], [0.13, 0.155, 0.168][k], 3100, 0.3, 0.3);
      tone(V, { w: 'sawtooth', f: [165, 208 + k * 20], d, rise: 1, v: 0.34, lp: [1400, 2600], q: 3, am: [29, 0.9, 42], pan: -0.3 });
      if (k) tone(V, { w: 'sawtooth', f: [247, 311], d, rise: 1, v: 0.22, lp: 2300, am: [36, 0.9, 52], pan: 0.45 });
      if (k === 2) tone(V, { w: 'sawtooth', f: [196, 233], d, rise: 1, v: 0.22, lp: 2100, am: [33, 0.9, 47], pan: -0.6 });
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        tone(V, { w: 'sawtooth', f: [185, 440], d: 0.28, a: 0.02, h: 0.3, v: 0.5, lp: 2600, q: 2, am: [40, 0.9] });
        crack(V, { t: 0.24, f: 3400, v: 0.5, n: 2 }); crack(V, { t: 0.28, f: 2700, v: 0.4 });
        return;
      }
      if (k === 1) {   // 射丝
        [0, 0.14, 0.28].forEach((t, i) => tone(V, { t, f: [3600, 700], d: 0.15, a: 0.003, v: 0.4, pan: i * 0.4 - 0.4 }));
        tone(V, { w: 'sawtooth', f: [175, 220], d, a: 0.06, h: 0.3, v: 0.28, lp: 2000, am: [38, 0.9] });
        return;
      }
      [[220, 33, -0.7], [247, 41, 0], [294, 37, 0.7], [349, 46, 0.3]].forEach(([f, r, p]) => tone(V, { w: 'sawtooth', f: [f, f * 1.25, f * 0.96], d, a: d * 0.35, h: 0.3, v: 0.24, lp: 3000, am: [r, 0.9, r * 1.3], pan: p }));
      chirps(V, 0.2, 5, 0.15, 3300, 0.14, 0.4);
      noise(V, { f: [3200, 4800, 3600], d, a: d * 0.4, v: 0.07, q: 1.2, am: [44, 0.95] });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0.065, f: 84, p: 440, pv: 0.4, pl: 0.7, body: [3000, 900], bv: 0.06, bl: 0.3, crk: [3300, 1.2, 3], s: 0.04, low: 0.5, rum: 0 });
      modal(V, { m: 'wood', f: 1760, d: 0.1, v: 0.3 });   // 甲壳
      [0, 0.05, 0.1, 0.16, 0.21].slice(0, 2 + k).forEach((t, i) => tone(V, { t: t + 0.01, w: 'p25', f: [1700 - i * 140, 520], d: 0.055, a: 0.002, v: 0.5, lp: 4200, pan: i * 0.35 - 0.6 }));
      crackle(V, { t: 0.04, d: d * 0.85, rate: 46, f: 2600, q: 9, v: 0.14, h: 0.3, fall: 0.9 });
      tone(V, { w: 'sawtooth', t: 0.05, f: [349, 220], d: d * 0.9, a: 0.03, v: 1, lp: 2800, q: 3, am: [41, 0.98, 27], pan: 0.4 });
      if (k === 2) {
        tone(V, { w: 'sawtooth', t: 0.1, f: [262, 165], d: d * 0.9, a: 0.06, v: 0.75, lp: 2600, q: 3, am: [35, 0.98, 22], pan: -0.5 });
        chirps(V, 0.7, 5, 0.17, 2900, 0.12, 0.5);
      }
    },
  };
  // 岩石：石头磨石头；碎石弹「啵啵」/ 骨碌骨碌滚 / 巨石压下来；命中硬邦邦的「咚」，石头砸一地、弹几下
  R.rock = {
    charge(V, k) {
      const d = CH[k];
      rubble(V, { mat: 'rock', d, v: 0.4, fall: 0.01, rate: 0.9 + k * 0.4 });
      noise(V, { f: [520, 980], d, rise: 1, v: 0.5, q: 6, fl: [24, 0.95] });   // 磨
      if (k) noise(V, { f: [900, 1500], d, rise: 1, v: 0.22, q: 6, fl: [33, 0.95], pan: 0.4 });
      if (k === 2) scl(196, PENTA, 6).forEach((f, i) => modal(V, { m: 'wood', t: 0.1 + i * 0.17, f, d: 0.16, v: 0.16 + i * 0.05, pan: i % 2 ? 0.3 : -0.3 }));   // 一块一块码上去
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        modal(V, { m: 'wood', f: 620, d: 0.13, v: 0.6, bend: 0.75 });
        modal(V, { t: 0.09, m: 'wood', f: 830, d: 0.11, v: 0.5, bend: 0.75, pan: 0.3 });
        modal(V, { t: 0.17, m: 'wood', f: 700, d: 0.11, v: 0.4, bend: 0.75, pan: -0.3 });
        noise(V, { t: 0.02, f: [600, 1500, 700], d: 0.3, a: 0.14, v: 0.09, q: 1.6 });
        return;
      }
      rubble(V, { mat: 'rock', d, v: 0.5, fall: 0.01, rate: 1.3 });
      for (let i = 0, n = 3 + k * 2; i < n; i++) {   // 骨碌骨碌
        const t = d * i / n * (1 - 0.15 * i / n);
        punch(V, { t, f: 135 + (i % 3) * 18, up: 2, d: 0.1, v: 0.36 + 0.2 * i / n });
        modal(V, { t, m: 'wood', f: 330 + (i % 2) * 60, d: 0.1, v: 0.16 });
      }
      if (k === 2) { tone(V, { w: 'triangle', f: [1100, 260], d, a: 0.08, h: 0.2, v: 0.2 }); noise(V, { f: [380, 1200], d, rise: 1, v: 0.4, q: 1.2 }); }
    },
    impact(V, k) {
      const d = IM[k], dr = slam(V, k, { t2: 0.14, f: 66, p: 200, pv: 0.8, body: [2600, 600], bv: 0.2, bl: 0.3, crk: [1500, 1.4, 3], cd: 0.035, cq: 1.5, s: 0.12, rum: 0.1, top: 5000, drv: 3 });
      modal(V, { m: 'wood', f: [540, 330, 262][k], d: 0.2 + k * 0.08, v: 0.8, to: dr }); modal(V, { t: k ? 0.05 + k * 0.02 : 0, m: 'wood', f: [810, 466, 392][k], d: 0.16, v: 0.5, pan: 0.3 });
      rubble(V, { mat: 'rock', t: 0.04, d: d * 0.95, v: k ? 0.95 : 0.7, fall: 1.4, rate: 1.4 });
      if (k) rubble(V, { mat: 'rock', t: 0.16, d: d * 0.85, v: 0.5, f: 0.8, rate: 0.6, fall: 1 });
      if (k === 2) [0.5, 0.82, 1.06, 1.22].forEach((t, i) => { punch(V, { t, f: 150 + i * 14, d: 0.16, v: 0.7 - i * 0.14 }); crack(V, { t, f: 1200, v: 0.5 - i * 0.1, d: 0.03, q: 1.5 }); });   // 大石头弹几下
    },
  };
  // 幽灵：揉音的「呜——」（怪怪的但不吓人）；命中没有「啪」——闷闷地穿过去，呜咽飘散
  R.ghost = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { w: 'triangle', f: [294, 349 + k * 40], d, rise: 1, v: 0.4, vib: [5, 130, 8], am: [3, k === 2 ? 0.7 : 0, 5], pan: -0.4 });
      noise(V, { f: [800, 1500], d, rise: 1, v: 0.36, q: 14, lfo: [3, 350, 6] });
      if (k) tone(V, { f: [440, 523 + k * 60], d, rise: 1, v: 0.2, vib: [4.3, 140, 7], pan: 0.4 });
      if (k === 2) chord(V, { f: KEY.ghost / 2, iv: [0, 3, 6], d, rise: 1, v: 0.06, w: 'triangle', am: [4, 0.7, 9], spread: 0.6 });
    },
    launch(V, k) {
      const d = LA[k];
      tone(V, { f: k ? [330, 740, 392] : [780, 330], d: d * 0.98, a: d * (k ? 0.5 : 0.3), h: 0.12, v: 0.5, vib: [7, 140], pan: [-0.4, 0.4] });
      noise(V, { f: [700, 1800, 800], d, a: d * 0.45, v: 0.4, q: 13, lfo: [5, 400], wide: 0.5 });
      if (k) tone(V, { w: 'triangle', f: [247, 554, 294], d, a: d * 0.45, v: 0.2, vib: [5, 160] });
      if (k === 2) chord(V, { f: KEY.ghost, iv: DIM, d, a: d * 0.5, v: 0.1, w: 'triangle', am: [8, 0.8, 5], spread: 0.8 });
    },
    impact(V, k) {
      const d = IM[k];
      tone(V, { f: [880, 220], d: d * 0.95, a: 0.01, v: 0.5, vib: [7, 150, 4], pan: [-0.5, 0.4] });
      slam(V, k, { t2: 0, f: 64, p: 150, pv: 0.5, body: [1000, 300], bv: 0.2, s: 0.2, low: 0.8, rum: 0.15, top: 3000 });
      noise(V, { t: 0.03, f: [1500, 560], d: d * 0.95, a: 0.06, v: 0.8, q: 16, lfo: [3, 340, 1.6], pan: [0.5, -0.5] });   // 风从门缝里哭过去
      if (k) tone(V, { t: 0.1, w: 'triangle', f: [1175, 311], d: d * 0.9, a: 0.05, v: 0.2, vib: [5, 160, 3], pan: [0.5, -0.2] });
      if (k === 2) {
        chord(V, { t: 0.15, f: KEY.ghost / 2, iv: DIM, d: 2, a: 0.2, v: 0.14, w: 'triangle', am: [6, 0.8, 3], spread: 0.8 });
        tone(V, { t: 0.75, f: [554, 415, 494, 277], d: 1.4, a: 0.25, v: 0.18, vib: [5.5, 120], pan: 0.3 });
      }
    },
  };
  // 龙：喉咙里的低吼；龙焰「吼——」；命中「轰」+ 张大嘴的一声吼，大招号角一样的空五度
  R.dragon = {
    charge(V, k) {
      const d = CH[k];
      growl(V, { f: [78, 110 + k * 8], d, rise: 1, v: 0.75, lp: 1000, rate: 9 + k * 2, rate2: 25, depth: 420, mouth: [[340, 680], [1500, 2600]] });
      noise(V, { f: [900, 1900], d, rise: 1, v: 0.07, q: 1.4, fl: [25, 0.8] });   // 鼻息
      chord(V, { f: [KEY.dragon / 4, KEY.dragon / 2], iv: [0, 7, 12], d, rise: 1, v: 0.24 + k * 0.02, w: 'sawtooth', lp: [900, 4200], spread: 0.5 });
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        growl(V, { f: [147, 104], d: 0.36, a: 0.02, h: 0.2, v: 0.5, lp: 1300, rate: 26, depth: 500, mouth: [[900, 480], [2100, 1200]] });
        noise(V, { f: [900, 2300, 1100], d: 0.3, a: 0.1, v: 0.24, q: 1.2 });
        return;
      }
      growl(V, { f: k === 2 ? [98, 175, 104] : [110, 156, 117], d, a: 0.07, h: 0.35, v: 0.6, lp: 1400, rate: 22, depth: 520, mouth: [[420, 950, 520], [1100, 2200, 1300]] });
      noise(V, { f: [700, 1500, 480], d, a: d * 0.25, h: 0.2, v: 0.3, q: 0.8, fl: [24, 0.6], wide: 0.5 });
      if (k === 2) chord(V, { f: [KEY.dragon / 4, KEY.dragon / 2], iv: [0, 7, 12], d, rise: 1, v: 0.1, w: 'sawtooth', lp: [600, 2400], spread: 0.6 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0, f: 54, p: 150, pv: 0.6, body: [3000, 320], bv: 0.2, bl: 0.7, crk: [1500, 0.6, 2], s: 0.3, rum: 0.5, drv: 3 });
      growl(V, { t: 0.01, f: k ? [123, 165, 87] : [131, 98], d: d * 0.9, a: 0.02, v: 0.85, lp: 1600, rate: 24, rate2: 12, depth: 560, mouth: [[500, 1050, 420], [1300, 2400, 1100]], two: [0.45, 0.55] });
      if (k) noise(V, { t: 0.03, f: [1200, 520], d: d * 0.8, a: 0.04, v: 0.14, q: 0.7, fl: [24, 0.7], wide: 0.6 });
      if (k === 2) chord(V, { t: 0.12, f: KEY.dragon / 2, iv: [0, 7, 12], d: 1.8, a: 0.03, two: [0.3, 0.5], v: 0.15, w: 'sawtooth', lp: [2600, 600], spread: 0.6 });
    },
  };
  // 恶：心跳一样的低音，越来越快；一爪、再一爪；命中先是一道冷的金属刀口，底下整个沉下去
  R.dark = {
    charge(V, k) {
      const d = CH[k], n = k + 2;
      for (let i = 0; i < n; i++) {   // 扑通、扑通
        const t = d * (1 - Math.pow(1 - i / n, 1.3)) * 0.95;
        punch(V, { t, f: 131, up: 2, d: 0.14, v: 0.6 + 0.25 * i / n }); punch(V, { t: t + 0.09, f: 104, up: 1.8, d: 0.12, v: 0.42 + 0.2 * i / n });
      }
      tone(V, { w: 'sawtooth', f: [415, 185], d, rise: 1, v: 0.36, lp: [900, 2400], q: 3, pan: -0.4 });
      tone(V, { w: 'sawtooth', f: [440, 196], d, rise: 1, v: 0.3, lp: [900, 2400], q: 3, pan: 0.4 });
      if (k) noise(V, { f: [2600, 700], q: 2, d, rise: 1, v: 0.2, wide: 0.6 });
    },
    launch(V, k) {
      const d = LA[k], cut = (t, p) => {
        noise(V, { t, f: [2200, 5600, 2600], q: 2, d: 0.16, a: 0.05, v: 0.7, pan: p * 0.4 });
        bell(V, { t: t + 0.03, f: 1780 + p * 260, ratio: 2.41, idx: 1.8, d: 0.3, v: 0.22, pan: p * 0.5 });
      };
      cut(0, -1);
      if (k) cut(0.18, 1); else tone(V, { w: 'sawtooth', f: [233, 92], d: 0.34, a: 0.02, v: 0.3, lp: 900 });
      if (k === 1) tone(V, { w: 'sawtooth', f: [220, 82], d, a: 0.04, v: 0.3, lp: 1000, q: 3 });
      if (k === 2) {
        cut(0.38, -1); cut(0.56, 1);
        tone(V, { w: 'sawtooth', f: [233, 78], d, a: 0.1, h: 0.3, v: 0.3, lp: 1100, q: 3 });
        noise(V, { ft: 'lowpass', f: [400, 900, 260], d, a: d * 0.4, v: 0.12, q: 5 });
      }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { t2: 0.2, f: 46, p: 125, pv: 0.6, body: [900, 220], bv: 0.16, crk: [3600, 0.7, 2], s: 0.48, low: 1.2, rum: 0.5 });
      bell(V, { f: 1180, ratio: 2.41, idx: 3, d: 0.5 + k * 0.25, v: 0.48, pan: -0.35 });
      noise(V, { f: [5600, 3200], q: 3, d: 0.13, a: 0.001, v: 0.5 });
      tone(V, { t: 0.02, w: 'sawtooth', f: [392, 52], gt: d * 0.7, d: d * 0.95, a: 0.01, v: 0.7, lp: [2400, 300], q: 3 });   // 沉下去
      if (k) { bell(V, { t: 0.12, f: 940, ratio: 2.41, idx: 3, d: 0.7, v: 0.3, pan: 0.4 }); noise(V, { t: 0.12, f: [5600, 3000], q: 3, d: 0.14, a: 0.001, v: 0.42 }); }
      if (k === 2) chord(V, { t: 0.14, f: [156, 73], iv: [0, 1, 7], d: d * 0.95, a: 0.05, v: 0.24, w: 'sawtooth', lp: [1500, 260], spread: 0.8 });
    },
  };
  // 钢：金属嗡嗡共振；「叮」/ 大圆锯一样转着过去 / 重物落下；命中「铛——」响很久，火花和铁片叮叮当当
  R.steel = {
    charge(V, k) {
      const d = CH[k];
      modal(V, { m: 'bar', f: 620, d: 0.5, v: 0.3 });
      tone(V, { w: 'p25', f: [156, 233 + k * 50], d, rise: 1, v: 0.24, lp: [1000, 3000], am: [12, 0.8, 30] });
      noise(V, { f: [2100, 3700], d, rise: 1, v: 0.3, q: 22, wide: k ? 0.5 : 0 });
      if (k) modal(V, { t: d * 0.45, m: 'bar', f: 830, d: 0.55, v: 0.26, pan: 0.3 });
      if (k === 2) { modal(V, { t: 0.95, m: 'bar', f: 1109, d: 0.4, v: 0.26, pan: -0.3 }); lift(V, d, 62, 0.12); }
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) { modal(V, { t: 0.01, m: 'bar', f: 1397, d: 0.42, v: 0.4 }); noise(V, { f: [2400, 4200, 2600], d: 0.24, a: 0.09, v: 0.3, q: 4 }); return; }
      tone(V, { w: 'p12', f: [233, 554, 392], d, a: d * 0.4, h: 0.3, v: 0.3, lp: 3400, am: [15, 0.95, 30], pan: [-0.4, 0.4] });   // 转着过去
      noise(V, { f: [2300, 4200, 2700], d, a: d * 0.5, v: 0.36, q: 18, am: [15, 0.95, 30] });
      modal(V, { t: 0.02, m: 'bar', f: 932, d: 0.5, v: 0.16, am: [15, 0.8] });
      if (k === 2) { tone(V, { w: 'triangle', f: [1480, 330], d, a: 0.06, h: 0.2, v: 0.16 }); tone(V, { w: 'sin2', f: [78, 123], d, rise: 1, v: 0.22 }); }
    },
    impact(V, k) {
      const d = IM[k], f = [620, 523, 392][k];
      slam(V, k, { t2: 0, f: 64, p: 190, pv: 0.6, body: [4600, 900], bv: 0.16, bl: 0.45, crk: [3300, 1, 2], s: 0.16, low: 0.7, rum: 0.05, drv: 3 });
      modal(V, { m: 'gong', f, d: 0.8 + k * 0.7, v: 0.6, pan: -0.15 });
      modal(V, { t: 0.004, m: 'bar', f: f * 1.012, d: 0.6 + k * 0.5, v: 0.26, pan: 0.25 });   // 差一点点：「铛嗡嗡嗡嗡」
      if (k) rubble(V, { mat: 'metal', t: 0.08, d: d * 0.9, v: 0.4, fall: 1.3 });
      if (k === 2) { modal(V, { t: 0.13, m: 'gong', f: 220, d: 2.2, v: 0.26 }); crackle(V, { t: 0.03, d: 0.9, rate: 52, f: 4400, q: 0.8, v: 0.3, fall: 1.1 }); }
    },
  };

  // 辅助招式（不打人）：这个属性的调往上数几个音 + 它自己的质感，一秒多，轻、亮、不重
  const SUP = {
    normal: ['triangle', MAJ, 5, V => noise(V, { f: [1800, 5000], d: 0.8, rise: 1, v: 0.14, wide: 0.6 })],
    fire: ['p25', MAJ, 5, V => { crackle(V, { d: 1.1, rate: 28, f: 2400, v: 0.4 }); noise(V, { ft: 'lowpass', f: [400, 1400, 400], d: 1.1, a: 0.5, v: 0.34, fl: [18, 0.7] }); }],
    water: ['sine', PENTA, 5, V => { blips(V, { t: 0.05, n: 11, gap: 0.09, len: 0.055, f: [400, 1100], bend: 1.9, v: 0.36, pan: 0.3 }); noise(V, { ft: 'lowpass', f: [500, 1700, 600], d: 1.1, a: 0.5, v: 0.2, q: 4 }); }],
    grass: ['triangle', PENTA, 6, V => { noise(V, { f: [2600, 4200, 3000], d: 1.15, a: 0.5, v: 0.28, q: 1, fl: [30, 0.9], wide: 0.6 }); scl(KEY.grass * 2, PENTA, 5).forEach((f, i) => modal(V, { m: 'wood', t: 0.12 + i * 0.12, f, d: 0.2, v: 0.2 })); }],
    spark: ['p12', MAJ, 6, V => { zap(V, { d: 0.7, f: 1500, spread: 0.6, rate: 46, v: 0.16, rise: 1, fl: [22, 0.9] }); crackle(V, { d: 1, rate: 32, f: 3400, v: 0.34 }); }],
    ice: ['sine', PENTA, 7, V => { modal(V, { t: 0.45, m: 'glass', f: 1568, d: 0.9, v: 0.2 }); rubble(V, { mat: 'ice', t: 0.1, d: 1, v: 0.3, rate: 0.6 }); }],
    fight: ['p25', [0, 7, 12], 3, V => { [0, 0.16, 0.32, 0.4].forEach((t, i) => { punch(V, { t, f: 150 + i * 16, d: 0.16, v: 0.55 + i * 0.08 }); crack(V, { t, f: 900, q: 1.6, v: 0.3 }); }); noise(V, { t: 0.3, f: [300, 1300, 500], q: 1.2, d: 0.5, a: 0.2, v: 0.3 }); }],
    poison: ['triangle', DIM, 4, V => { blips(V, { n: 9, gap: 0.12, len: 0.09, f: [170, 420], bend: 1.8, w: 'sin2', v: 0.46 }); noise(V, { f: [4000, 5200], q: 1.2, d: 1.1, a: 0.5, v: 0.14 }); }],
    ground: ['triangle', SUS, 3, V => { rubble(V, { mat: 'dirt', d: 1.1, v: 0.44, fall: 0.2 }); noise(V, { kind: 'brown', ft: 'lowpass', f: [280, 640, 280], d: 1.15, a: 0.5, v: 0.44, fl: [12, 0.75] }); }],
    flying: ['triangle', SUS, 5, V => { noise(V, { f: [1100, 2900, 1300], d: 1.15, a: 0.5, v: 0.5, q: 8, lfo: [4, 400], pan: [-0.7, 0.7] }); noise(V, { f: [2800, 3800], q: 1.2, d: 1, a: 0.4, v: 0.16, fl: [42, 0.95], wide: 0.7 }); }],
    psychic: ['sine', WHOLE, 6, V => { tone(V, { f: [415, 622, 554], d: 1.2, a: 0.4, v: 0.26, vib: [7, 70], pan: -0.5 }); tone(V, { f: [424, 634, 565], d: 1.2, a: 0.4, v: 0.26, vib: [6, 70], pan: 0.5 }); }],
    bug: ['p12', PENTA, 5, V => { tone(V, { w: 'sawtooth', f: [175, 233, 196], d: 1.1, a: 0.3, v: 0.3, lp: 2200, am: [38, 0.9, 46] }); chirps(V, 0.15, 5, 0.16, 3200, 0.2, 0.4); }],
    rock: ['triangle', SUS, 3, V => { rubble(V, { mat: 'rock', d: 1, v: 0.5 }); modal(V, { t: 0.5, m: 'wood', f: 330, d: 0.3, v: 0.5 }); punch(V, { t: 0.5, f: 150, d: 0.24, v: 0.6 }); }],
    ghost: ['sine', DIM, 4, V => { tone(V, { w: 'triangle', f: [294, 440, 349], d: 1.2, a: 0.4, v: 0.34, vib: [5, 140], pan: [-0.5, 0.5] }); noise(V, { f: [900, 1700, 900], d: 1.2, a: 0.5, v: 0.34, q: 13, lfo: [3, 340] }); }],
    dragon: ['sawtooth', [0, 7], 4, V => growl(V, { f: [87, 131, 98], d: 1.1, a: 0.35, v: 0.55, lp: 1100, rate: 17, depth: 400, mouth: [[320, 800, 460], [950, 1900, 1100]] })],
    dark: ['p25', MIN, 4, V => { [0, 0.3, 0.6].forEach(t => { punch(V, { t, f: 98, up: 2, d: 0.15, v: 0.5 }); punch(V, { t: t + 0.1, f: 82, up: 1.8, d: 0.12, v: 0.32 }); }); tone(V, { w: 'sawtooth', f: [208, 139], d: 1.15, a: 0.4, v: 0.26, lp: 1300, q: 3 }); }],
    steel: ['p12', SUS, 4, V => { modal(V, { m: 'bar', f: 932, d: 1, v: 0.3 }); modal(V, { t: 0.36, m: 'bar', f: 1245, d: 0.9, v: 0.26 }); tone(V, { w: 'p25', f: [233, 311], d: 1, a: 0.4, v: 0.14, lp: 2000, am: [18, 0.7] }); }],
  };
  TYPES.forEach(t => {
    R[t].support = V => {
      const [w, sc, n, tex] = SUP[t], root = KEY[t] * (t === 'dragon' || t === 'dark' ? 0.5 : 1);
      arp(V, { t: 0.06, notes: scl(root, sc, n), step: 0.62 / n, w, v: w === 'sine' ? 0.34 : w === 'triangle' ? 0.3 : 0.17, lp: 3600, tail: 0.75, grow: 1 });
      tex(V);
      chord(V, { t: 0.66, f: root, iv: [sc[0], sc[1 % sc.length], sc[2 % sc.length] || 12, 12].filter((x, i, a) => a.indexOf(x) === i), d: 0.8, a: 0.03, v: 0.09, w: 'triangle', spread: 0.6 });
    };
  });

  // ---------- 不分属性的、对战里别的声音：X[name](V, tier, 变体) ----------
  // 地面的质感（enter / dash / knock / land 用）：擦过去的噪音 [频率, Q]、碎的是什么、多大、硬不硬、沙沙抖得多快
  const SURF = {
    grass: { f: 3000, q: 0.9, mat: 'leaf', mv: 0.26, hard: 0.35, fl: [30, 0.85] },
    sand: { f: 4200, q: 0.6, mat: '', mv: 0, hard: 0.12, fl: [60, 0.35] },
    snow: { f: 1500, q: 2.2, mat: '', mv: 0, hard: 0.1, fl: [38, 0.9] },      // 咯吱咯吱
    rock: { f: 1500, q: 1.6, mat: 'rock', mv: 0.42, hard: 0.9, fl: [26, 0.6] },
    wood: { f: 900, q: 2.6, mat: 'wood', mv: 0.26, hard: 0.7, fl: [20, 0.6] },
    water: { f: 1900, q: 0.6, mat: '', mv: 0, hard: 0.1, fl: [26, 0.5], wet: 1 },
    ice: { f: 4200, q: 3, mat: 'ice', mv: 0.3, hard: 0.8, fl: [50, 0.5] },
    seabed: { f: 700, q: 0.9, mat: '', mv: 0, hard: 0.05, fl: [12, 0.6], wet: 2 },   // 海底：闷的，带一串气泡
  };
  const SURF_OF = { grass: 'grass', sand: 'sand', ash: 'sand', snow: 'snow', rock: 'rock', tile: 'rock', wood: 'wood', water: 'water', ice: 'ice', seabed: 'seabed' };
  // 蹭地的一层：水里是水花，海底是气泡，别的是沙沙声 + 碎渣
  function scuff(V, S, t, d, v, k) {
    if (S.wet === 1) {
      noise(V, { t, f: [1200, 3300, 1000], d, a: 0.015, v: v * 1.1, q: 0.6, two: [0.25, 0.35], wide: 0.5 });
      blips(V, { t: t + 0.05, n: 5 + (k || 0) * 2, gap: 0.055, len: 0.036, f: [800, 2300], bend: 0.6, v: v * 0.6, fall: 0.92 });
      return;
    }
    noise(V, { t, f: [S.f * 1.2, S.f * 0.55], q: S.q, d, a: 0.008, v, two: [0.3, 0.4], fl: S.fl, wide: k ? 0.5 : 0 });
    if (S.wet === 2) blips(V, { t: t + 0.04, n: 6 + (k || 0) * 2, gap: 0.06, len: 0.045, f: [300, 900], bend: 1.8, v: v * 0.8, fall: 0.94 });
    if (S.mat) rubble(V, { mat: S.mat, t: t + 0.03, d: d * 1.15, v: S.mv * (1 + 0.15 * (k || 0)) });
  }
  const X = {
    // 大招过场：横幅冲进来「咻——」，停住时（0.22 秒）「锵」+ 这个属性调的和弦 + 低低的「轰」
    cutin(V, k, type) {
      const f = KEY[type] || KEY.normal, low = f > 500 ? f / 2 : f, mi = ['ghost', 'dark', 'poison', 'dragon'].includes(type);
      noise(V, { f: [500, 4600], d: 0.235, rise: 1, v: 0.55, q: 0.9, pan: [-0.8, 0] });
      crack(V, { t: 0.215, f: 2800, v: 0.75, n: 2, d: 0.035 });
      punch(V, { t: 0.215, f: 150, d: 0.26, v: 0.7 });
      chord(V, { t: 0.22, f: low, iv: [0, mi ? 3 : 4, 7, 12, 19], d: 1.3, a: 0.004, two: [0.25, 0.4], v: 0.15, w: 'sawtooth', lp: [4600, 900], spread: 0.7 });
      tone(V, { w: 'sawtooth', f: [low / 2, low], d: 0.235, rise: 1, v: 0.22, lp: [500, 3600] });
      boom(V, { t: 0.22, f: 56, d: 0.7, v: 0.3 });
      modal(V, { t: 0.22, m: 'bell', f: low * 4, d: 1.1, v: 0.12 });
      noise(V, { t: 0.22, f: [6000, 3200], q: 0.7, d: 1, a: 0.003, v: 0.26, two: [0.15, 0.35], wide: 0.7 });   // 镲
      arp(V, { t: 0.36, notes: scl(low * 2, mi ? MIN : MAJ, 6), step: 0.055, w: 'triangle', v: 0.12, tail: 0.4, lp: 5200 });
    },
    // 暴击：亮的一下「铿！」+ 往上窜的星星 + 贴身一记重拍
    crit(V, k) {
      const f = 1047;
      crack(V, { f: 3000, v: 0.9, n: 3 });
      bell(V, { f: 1568, ratio: 1.41, idx: 2.4, d: 0.5 + k * 0.2, v: 0.3 });
      arp(V, { t: 0.01, notes: scl(f, MAJ, 5 + k), step: 0.036, w: 'p25', v: 0.18, tail: 0.42 + k * 0.12, lp: 5200 });
      punch(V, { f: 180 - k * 15, d: 0.16 + k * 0.04, v: 0.7 });
      boom(V, { f: 70, d: 0.3 + k * 0.1, v: 0.14 + k * 0.05 });
      modal(V, { t: 0.1, m: 'bell', f: f * 2, d: 0.7 + k * 0.2, v: 0.16 });
      noise(V, { f: [6000, 3200], q: 0.8, d: 0.3 + k * 0.12, a: 0.002, v: 0.3, two: [0.15, 0.35], wide: 0.6 });
    },
    // 通用受击：闷而结实的一下
    hit(V, k) {
      const dr = drive(V, 3 + k * 0.4, 0.6, 4200);
      crack(V, { f: 1500, v: 0.34 + k * 0.1, d: 0.026, q: 1.2, to: dr });
      punch(V, { f: 205 - k * 22, d: 0.12 + k * 0.05, v: 0.85, to: dr });
      noise(V, { ft: 'lowpass', f: [2600, 420], d: [0.11, 0.42, 0.6][k], a: 0.0015, v: 0.5, two: [0.18, 0.45], to: dr });
      if (k) boom(V, { f: 72, d: 0.34 + k * 0.1, v: 0.14 + k * 0.05 });
      if (k) punch(V, { t: 0.06 + k * 0.01, f: 172 - k * 16, d: 0.16 + k * 0.03, v: 0.28 + k * 0.06, to: dr });   // 中、重：再闷一下
    },
    // 镜头甩进战场：倒着吸一口气，一大股风从耳后绕到前面，停住时「咚——」，尾巴上一点亮
    swing(V) {
      noise(V, { t: 0.1, f: [380, 2300, 700], d: 0.9, a: 0.42, v: 0.5, q: 1.3, pan: [0.8, -0.7], two: [0.3, 0.3] });
      noise(V, { f: [900, 5200], q: 0.9, d: 0.32, rise: 1, v: 0.26, pan: [0.7, 0.2] });
      noise(V, { t: 0.14, f: [1100, 3600, 900], d: 0.8, a: 0.36, v: 0.26, q: 4, pan: [0.9, -0.9] });
      noise(V, { t: 0.1, ft: 'lowpass', f: [260, 700, 300], d: 0.85, a: 0.4, v: 0.3, fl: [9, 0.4] });
      punch(V, { t: 0.74, f: 130, d: 0.3, v: 0.7 }); punch(V, { t: 0.88, f: 98, d: 0.34, v: 0.55 });
      boom(V, { t: 0.74, f: 58, d: 0.7, v: 0.28 });
      noise(V, { t: 0.74, f: [5000, 2400], q: 0.7, d: 0.8, a: 0.004, v: 0.22, two: [0.15, 0.35], wide: 0.7 });
      chord(V, { t: 0.74, f: 196, iv: [0, 7, 12], d: 0.85, a: 0.004, two: [0.25, 0.4], v: 0.14, w: 'sawtooth', lp: [3000, 600], spread: 0.6 });
    },
    select(V) {
      tone(V, { w: 'triangle', f: [880, 1320], gt: 0.03, d: 0.1, a: 0.002, v: 1 });
      noise(V, { f: 2600, d: 0.014, a: 0.001, v: 0.5 });
    },
    // 跳数字：「嗒」，第几个（v）越后越高
    number(V, k, v) {
      const f = 1175 * st([0, 2, 4, 7, 9][Math.min(4, v || 0)]);
      tone(V, { w: 'triangle', f, d: 0.12, a: 0.002, v: 0.9 });
      tone(V, { f: f * 2, d: 0.08, a: 0.002, v: 0.32 });
      crack(V, { f: 1900, v: 0.54, d: 0.016 });
    },
    // 场地暗下来：天压下来的一声——往下沉的音、倒着吸的风、这个属性的小三和弦隐隐在后面
    mood(V, k, type) {
      const f = (KEY[type] || KEY.normal) / 2;
      noise(V, { f: [3600, 360], q: 1, d: 1.4, a: 0.1, v: 0.36, two: [0.4, 0.4], wide: 0.8 });
      tone(V, { w: 'sin2', f: [165, 62], gt: 1, d: 1.6, a: 0.15, h: 0.1, v: 0.34 });
      chord(V, { f: [f * st(1), f], gt: 0.5, iv: [0, 3, 7, 12], d: 1.7, a: 0.35, v: 0.14, w: 'sawtooth', lp: [1800, 420], spread: 0.8, am: [5, 0.4, 3] });
      noise(V, { kind: 'brown', ft: 'lowpass', f: [620, 180], d: 1.6, a: 0.25, v: 0.2, fl: [8, 0.5] });
    },
    // 大招攒满了：「噔——叮！」这个属性的和弦亮起来，底下心跳两下
    ready(V, k, type) {
      const f = KEY[type] || KEY.normal;
      arp(V, { notes: scl(f, MAJ, 6), step: 0.05, w: 'p25', v: 0.18, tail: 0.2, lp: 5200, grow: 1 });
      chord(V, { t: 0.3, f, iv: [0, 4, 7, 12], d: 1.05, a: 0.005, two: [0.3, 0.45], v: 0.17, w: 'triangle', spread: 0.7, am: [9, 0.35, 6] });
      noise(V, { f: [1400, 6000], q: 0.9, d: 0.32, rise: 1, v: 0.26, wide: 0.6 });
      modal(V, { t: 0.3, m: 'bell', f: f * 2, d: 1.1, v: 0.14 });
      punch(V, { t: 0.3, f: 130, d: 0.2, v: 0.5 }); punch(V, { t: 0.52, f: 110, d: 0.2, v: 0.36 });
      boom(V, { t: 0.3, f: 62, d: 0.3, v: 0.16 });
    },
    // 出场：一道光落下来「咻——」，落地「咚」，身上的光散开
    enter(V, k, sf) {
      const S = SURF[sf] || SURF.grass, t = 0.24;
      noise(V, { f: [900, 3600], d: 0.25, rise: 1, v: 0.42, q: 1.4 });
      punch(V, { t, f: 150, d: 0.22, v: 0.8 }); boom(V, { t, f: 64, d: 0.45, v: 0.3 });
      crack(V, { t, f: 1300, v: 0.3 + S.hard * 0.4, d: 0.03 });
      scuff(V, S, t, 0.5, 0.42, 1);
      arp(V, { t: t + 0.08, notes: scl(659, PENTA, 7), step: 0.05, w: 'triangle', v: 0.15, tail: 0.4 });
    },
    // 冲过去：脚下一蹬 + 身子带起的风
    dash(V, k, sf) {
      const S = SURF[sf] || SURF.grass, d = [0.32, 0.42, 0.56][k];
      noise(V, { t: 0.02, f: [380 - k * 30, 1500 + k * 350, 700], d, a: d * 0.6, v: 0.5, q: 1.3 });
      scuff(V, S, 0, 0.16 + k * 0.05, 0.34, 0);
      punch(V, { f: 165 - k * 15, d: 0.1, v: 0.34 + k * 0.1 });
      noise(V, { t: 0.02, f: [2000, 4200, 2600], d, a: d * 0.62, v: 0.18, q: 0.9, wide: 0.5 });
      if (k === 2) tone(V, { w: 'sin2', f: [110, 196, 130], d: d * 0.95, a: d * 0.5, v: 0.2 });
    },
    // 刀光：薄薄的一道「唰——」，后面一点金属的余音
    slash(V, k) {
      const d = [0.17, 0.22, 0.3][k];
      noise(V, { f: [1700, 5600, 2800], d, a: d * 0.3, v: 0.6, q: 2, pan: [-0.5, 0.5] });
      bell(V, { t: d * 0.25, f: 2350 - k * 280, ratio: 1.73, idx: 1.2, d: 0.28 + k * 0.16, v: 0.15 + k * 0.02 });
      noise(V, { f: [700, 2000, 800], d: d * 1.1, a: d * 0.35, v: 0.34, q: 1 });
      if (k === 2) { noise(V, { t: 0.1, f: [1500, 5000, 2200], d: 0.32, a: 0.1, v: 0.5, q: 2, pan: [0.5, -0.5] }); punch(V, { t: 0.08, f: 150, d: 0.2, v: 0.3 }); }
    },
    // 被打飞：身体擦着地滑出去
    knock(V, k, sf) {
      const S = SURF[sf] || SURF.grass, d = [0.36, 0.5, 0.74][k];
      punch(V, { f: 170 - k * 14, d: 0.15, v: 0.8 + k * 0.15 }); crack(V, { f: 1100, q: 1.2, v: 0.4 + k * 0.15, d: 0.03 });
      scuff(V, S, 0.02, d, 0.55, k);
      noise(V, { t: 0.02, ft: 'lowpass', f: [900, 320], d, a: 0.03, v: 0.3, fl: [22, 0.8] });   // 身子在地上蹭
      if (k === 2) { punch(V, { t: 0.2, f: 120, d: 0.14, v: 0.36 }); punch(V, { t: 0.36, f: 112, d: 0.13, v: 0.24 }); }   // 还弹了两下
    },
    // 落地：越重越低、越久
    land(V, k, sf) {
      const S = SURF[sf] || SURF.grass, d = [0.26, 0.44, 0.8][k], dr = drive(V, 1.8 + k * 0.5, 0.6, 4200);
      punch(V, { f: [200, 175, 150][k], d: [0.14, 0.2, 0.28][k], v: 1, to: dr });
      if (S.hard > 0.3) crack(V, { f: S.mat === 'wood' ? 900 : 1400, v: 0.45 * S.hard + 0.1 * k, d: 0.03, n: k + 1 });
      scuff(V, S, 0.004, d, 0.4, k);
      boom(V, { f: [80, 70, 58][k], d: d * 0.8, v: 0.12 + 0.05 * k });
      if (k === 2) { punch(V, { t: 0.1, f: 115, d: 0.26, v: 0.5, to: dr }); noise(V, { t: 0.04, kind: 'brown', ft: 'lowpass', f: [480, 170], d: 1, a: 0.03, v: 0.22, fl: [11, 0.7], wide: 0.6 }); }
    },
    // 碎块：先哗啦一片，再零星几下
    debris(V, k, geo) {
      const d = [0.5, 0.85, 1.3][k];
      crack(V, { f: { rock: 1000, dirt: 700, wood: 1400, ice: 3400, metal: 2400, crystal: 3600, shard: 3900 }[geo] || 1500, v: 0.8 + k * 0.4, q: 1.4, d: 0.035, n: k + 1 });   // 先「喀」地裂开
      rubble(V, { mat: geo, d, v: 0.6, rate: 1.1 + k * 0.4, fall: 1.4 });
      if (k) rubble(V, { mat: geo, t: 0.07, d: d * 0.93, v: 0.45, f: 0.72, rate: 0.7, fall: 1 });
      if (geo === 'rock' || geo === 'wood' || geo === 'dirt') for (let i = 0; i <= k; i++) punch(V, { t: 0.02 + i * 0.16, f: geo === 'wood' ? 230 : 160, d: 0.1, v: 0.34 - i * 0.08 });
    },
    // 倒下：没劲儿了——音往下垮，身子软软地落地，最后小小的两声
    faint(V) {
      tone(V, { w: 'triangle', f: [523, 466, 311, 196], d: 0.85, a: 0.01, h: 0.2, v: 0.36, vib: [7, 60, 4] });
      tone(V, { f: [784, 698, 466, 294], d: 0.85, a: 0.02, h: 0.2, v: 0.14 });
      punch(V, { t: 0.62, f: 130, up: 2, d: 0.26, v: 0.7 }); boom(V, { t: 0.62, f: 62, d: 0.4, v: 0.26 });
      noise(V, { t: 0.62, f: [2600, 900], q: 0.6, d: 0.6, a: 0.015, v: 0.34, fl: [24, 0.5], wide: 0.6 });
      blips(V, { t: 0.98, n: 2, gap: 0.15, len: 0.1, seq: [294, 220], w: 'triangle', v: 0.2 });
    },
    // 最后一击：全场最大的一声。啪 + 轰，停半拍，更低的一记，时间好像慢下来（往下拖的「呜——」），长长的回声散掉
    ko(V) {
      const dr = drive(V, 3.6, 0.62, 6500);
      crack(V, { f: 2600, v: 2, n: 4, d: 0.03 });
      punch(V, { f: 165, d: 0.26, v: 1.6, to: dr });
      noise(V, { ft: 'lowpass', f: [7000, 2200, 260], d: 1, a: 0.0015, v: 0.75, two: [0.1, 0.26], to: dr });
      boom(V, { f: 58, d: 0.8, v: 0.4 });
      punch(V, { t: 0.2, f: 110, d: 0.42, v: 0.8, to: dr }); boom(V, { t: 0.2, f: 44, d: 1.5, v: 0.32 });
      noise(V, { t: 0.2, ft: 'lowpass', f: [3600, 300], d: 1.4, a: 0.003, v: 0.34, two: [0.12, 0.32], wide: 0.6 });
      tone(V, { t: 0.03, w: 'sawtooth', f: [523, 98], gt: 1.2, d: 1.9, a: 0.02, v: 0.2, lp: [2600, 260], q: 2, two: [0.35, 0.4] });   // 慢放的那一下
      modal(V, { t: 0.01, m: 'gong', f: 262, d: 2.2, v: 0.24 });
      noise(V, { t: 0.22, kind: 'brown', ft: 'lowpass', f: [700, 160], d: 2.4, a: 0.05, v: 0.3, fl: [10, 0.75], two: [0.4, 0.4], wide: 0.8 });
      rubble(V, { mat: 'rock', t: 0.15, d: 1.8, v: 0.36 });
      noise(V, { t: 0.02, f: [6500, 2600], q: 0.8, d: 2, a: 0.004, v: 0.3, two: [0.12, 0.3], wide: 0.85 });
    },
    // 海螺打开：「叮」一声亮，风往里卷
    'catch-open'(V) {
      modal(V, { m: 'bell', f: 1175, d: 0.7, v: 0.26 });
      noise(V, { t: 0.06, f: [600, 3800], q: 3, d: 0.72, rise: 1, v: 0.5, pan: [0.6, 0] });
      tone(V, { t: 0.06, f: [415, 1661], d: 0.72, rise: 1, v: 0.28, vib: [9, 60, 20] });
      blips(V, { t: 0.1, n: 11, gap: 0.058, len: 0.04, seq: scl(784, PENTA, 11), w: 'triangle', v: 0.18, grow: 1 });
      punch(V, { t: 0.77, f: 220, up: 2, d: 0.12, v: 0.6 }); crack(V, { t: 0.77, f: 2000, v: 0.4 });
    },
    // 一声回声：同一个音，近、远、更远（v 第几声：第二声高一点）
    'catch-wobble'(V, k, v) {
      const f = v ? 740 : 622;
      [[0, 1, 0], [0.2, 0.42, -0.5], [0.4, 0.2, 0.5], [0.6, 0.1, -0.2]].forEach(([t, a, p]) => {
        tone(V, { t, f: [f * 0.92, f], gt: 0.05, d: 0.42, a: 0.008, two: [0.3, 0.4], v: 0.46 * a, pan: p });
        tone(V, { t, w: 'triangle', f: f * 2, d: 0.26, a: 0.005, v: 0.15 * a, pan: p });
      });
      modal(V, { m: 'wood', f: f / 2, d: 0.14, v: 0.8 });   // 壳在地上磕一下
    },
    // 收服好了：咔嗒一扣，三个音，星星撒开
    'catch-done'(V) {
      modal(V, { m: 'wood', f: 880, d: 0.1, v: 0.5 }); punch(V, { f: 190, d: 0.12, v: 0.5 });
      [[0.12, 659], [0.26, 784], [0.4, 1047]].forEach(([t, f], i) => {
        tone(V, { t, w: 'triangle', f, d: i === 2 ? 1.1 : 0.34, a: 0.003, two: [0.25, 0.45], v: 0.4 });
        modal(V, { t, m: 'bell', f: f * 2, d: i === 2 ? 1 : 0.4, v: 0.1 });
      });
      chord(V, { t: 0.4, f: 523, iv: [0, 4, 7], d: 1.1, a: 0.006, two: [0.3, 0.45], v: 0.14, w: 'triangle', spread: 0.7 });
      blips(V, { t: 0.48, n: 12, gap: 0.07, len: 0.048, f: [2093, 4699], w: 'sine', v: 0.13, fall: 0.92, pan: 0.3 });
    },
  };

  // ---------- 认参数：play / render 的参数 → 一个声音（key 是缓存和音量校正用的名字） ----------
  const GEOS = ['rock', 'ice', 'wood', 'metal', 'crystal', 'shard', 'dirt'];
  const THREE_WAY = ['dash', 'slash', 'knock', 'land', 'debris', 'crit', 'hit', 'number'];   // 分轻重三档的
  function norm(a, b, c, d) {
    const isPhase = typeof b === 'string', o = (isPhase ? d : b) || {}, name = isPhase ? b : String(a);
    if (isPhase ? PHASES.indexOf(b) < 0 : !own(X, name)) return null;
    const type = own(R, isPhase ? a : o.type) ? (isPhase ? a : o.type) : 'normal';
    let k = Math.max(0, Math.min(2, Math.floor(+(isPhase ? c : o.tier)) || 0)), v = '', base = name;
    if (name === 'charge' || name === 'launch' || name === 'impact') base = type + '/' + name;
    else if (name === 'support') { base = type + '/support'; k = 0; }
    else if (name === 'cutin' || name === 'mood' || name === 'ready') { v = type; base = name + '/' + type; k = 0; }
    else if (name === 'enter' || name === 'dash' || name === 'knock' || name === 'land') {
      const s = o.surface || api.surface; v = own(SURF_OF, s) ? SURF_OF[s] : 'grass'; base = name + '/' + v;
    } else if (name === 'debris') { v = GEOS.indexOf(o.geo) >= 0 ? o.geo : 'rock'; base = name + '/' + v; }
    else if (name === 'number') { v = Math.max(0, Math.min(4, Math.floor(+o.n) || 0)); base = name + '/' + v; }
    else if (name === 'catch-wobble') { v = +o.n ? 1 : 0; base = name + '/' + v; }
    const three = own(PI3, name) || THREE_WAY.indexOf(name) >= 0;
    if (!three) k = 0;
    return { base, key: three ? base + '/' + k : base, name, type, k, v, move: isPhase, side: o.side === 'me' ? -1 : o.side === 'foe' ? 1 : 0, o };
  }
  const lvl = n => { const q = LEVELS[n.base]; return q == null ? 0 : at3(q, n.k) || 0; };
  const lenOf = n => at3(MAXLEN[n.name], n.k);
  const HIT = { impact: [1.5, 1.45, 2.1], hit: [1.1, 1.15, 1.3], land: [1, 1.1, 1.4], knock: [1, 1.1, 1.25], ko: 1.9 };
  const LITE_UP = { impact: [1.5, 1.6, 2.3], ko: 1.8, hit: 1.8, 'fight/charge': [1, 1.5, 2.4], 'ghost/impact': [0.85, 1.3, 1.9], 'flying/impact': [1.2, 1.2, 1.3], 'bug/impact': [2.3, 1.9, 2.6] };   // 当场搭的那份少了垫底的层，大的那几种补一点音量
  // 在这个 AudioContext 里把配方搭出来：dest 接到哪，t0 什么时候开始，vol 音量（倍数），lite 最多几个节点（0 = 不限，完整的配方）；
  // slow：先只记下有哪些层（V.jobs），由调的人用 some() 分几次搭
  function make(c, dest, t0, rng, n, vol, lite, slow) {
    vol *= TRIM * (lite ? at3(LITE_UP[n.type + '/' + n.name] || LITE_UP[n.name] || 1, n.k) : 1);
    const max = lenOf(n), V = Object.assign(voice(c, dest, t0, rng, vol, max, lite), { n });
    if (slow) V.jobs = [];
    if (own(PI3, n.name) || n.name === 'support') R[n.type][n.name](V, n.k); else X[n.name](V, n.k, n.v);
    // 到点统一淡出（配方写长了也不会「咔」一下断掉）
    const g = V.out.gain, f = Math.min(0.06, max * 0.2), hit = at3(HIT[n.name], n.k) || 1;
    // 第一下顶出来：头 50 毫秒大一点，再落回来（重击的「打到了」全靠这一下）
    if (hit > 1) { g.setValueAtTime(vol * hit, t0); g.setValueAtTime(vol * hit, t0 + 0.05); g.linearRampToValueAtTime(vol, t0 + 0.11); }
    g.setValueAtTime(vol, t0 + max - f);
    g.linearRampToValueAtTime(0, t0 + max);
    if (!V.left && !slow) cleanup(V);
    return V;
  }
  // 搭几层，到 ms 毫秒就先停。返回搭完没有
  function some(V, ms) {
    const J = V.jobs, t = performance.now();
    V.jobs = null;
    let i = 0;
    while (i < J.length && (i === 0 || performance.now() - t < ms)) { const [f, o] = J[i++]; f(V, o); }
    V.jobs = i < J.length ? J.slice(i) : null;
    return !V.jobs;
  }
  // 在左边还是右边：返回 [起, 止]。招式的声音 side 是出招的一边（命中、暴击在对面），别的声音 side 就是发生的一边
  function where(n) {
    const s = n.side;
    if (!s) return n.name === 'launch' && lastSide ? [lastSide * 0.5, -lastSide * 0.5] : [0, 0];
    const one = x => [s * x, s * x];
    switch (n.name) {
      case 'charge': return one(0.5);
      case 'launch': return [s * 0.8, -s * 0.7];
      case 'impact': return one(n.k === 2 ? -0.25 : -0.42);
      case 'dash': return [s * 0.6, s * 0.1];
      case 'crit': case 'hit': return one(n.move ? -0.3 : 0.3);
      case 'ko': return one(0.2);
      case 'cutin': case 'mood': case 'select': return [0, 0];
      default: return one(0.4);
    }
  }
  const wetOf = n => (WET[n.name] || 0) * [1, 1.15, 1.35][n.k];

  // ---------- 实时播放 ----------
  let ctx = null, M = null, idleT = 0, watchT = 0, volume = 1, quiet = false, mic = false, ducked = false, cutAt = -9, lastSide = 0, lastSideT = -1e9, wrapped = null;
  const live = [];          // 正在响的声音（先来的在前）
  const recent = new Map(); // 同一个声音上次什么时候放的（performance.now）
  const stats = { played: 0, dropped: 0, stolen: 0, errors: 0, baked: 0, lite: 0, hushed: 0 };

  function resume() { try { const p = ctx.resume(); if (p && p.catch) p.catch(noop); } catch (e) { /* 忽略 */ } }
  function ensure() {
    if (ctx && ctx.state === 'closed') { ctx = null; M = null; live.length = 0; }
    if (!ctx) {
      // 页面还没被点过：浏览器会把新建的 AudioContext 挂起还报警告，先不建（战斗都是点过以后才开始的）
      const ua = typeof navigator !== 'undefined' && navigator.userActivation;
      if (ua && !ua.hasBeenActive) return null;
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return null; } }
      M = master(ctx, null, true);
      M.vol.gain.value = volume;
      kitOf(ctx);
    }
    if (ctx.state !== 'running') resume();
    return ctx;
  }
  // 设置里把音效关了
  function turnedOff() { try { const G = window.EchoGame; return !!(G && G.S && G.S.settings && G.S.settings.sfx === false); } catch (e) { return false; } }

  // 【朗读、麦克风】配乐那边的两个计数：duck > 0 正在念英语，hold > 0 麦克风开着
  function listen() {
    const m = window.EchoMusic;
    if (!m) return;
    if (m !== wrapped) {
      // 包一层：hold / duck 一调，这里当场跟着变（不用等下面 60 毫秒一次的核对）
      wrapped = m;
      ['hold', 'duck'].forEach(k => {
        const f = m[k];
        if (typeof f !== 'function') return;
        try { m[k] = function () { const r = f.apply(this, arguments); try { listen(); } catch (e) { warn(e); } return r; }; } catch (e) { /* 写不进去就靠核对 */ }
      });
    }
    let s = null;
    try { s = m.state && m.state(); } catch (e) { /* 配乐出错不影响音效 */ }
    const h = !!(s && s.hold > 0), d = !!(s && s.duck > 0);
    if (h && !mic) cut();
    mic = h;
    if (d !== ducked) {
      ducked = d;
      if (M) { const g = M.duck.gain, now = ctx.currentTime; g.cancelScheduledValues(now); g.setTargetAtTime(d ? DUCK : 1, now, d ? 0.03 : 0.12); }
    }
  }
  // 有声音在响的时候 60 毫秒核对一次（兜底），都放完了就停
  function watch() {
    if (watchT) return;
    watchT = setInterval(() => { try { listen(); } catch (e) { warn(e); } if (!live.length) { clearInterval(watchT); watchT = 0; } }, 60);
  }
  // 当场掐掉：闸门 20 毫秒关上，声音全停，混响里剩下的也不放出来
  function cut() {
    if (!ctx || !M) return;
    const now = ctx.currentTime, g = M.gate.gain, w = M.wet.gain;
    stats.hushed++;
    if (live.length || now - cutAt > 1) {
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + 0.02);
      w.cancelScheduledValues(now); w.setValueAtTime(0, now + 0.022);
      w.setValueAtTime(1, now + 0.85);   // 混响的尾巴在里面自己走完了，再接上
      cutAt = now;
    }
    live.slice().forEach(V => steal(V, 0.02, true));
  }
  function open() {
    const g = M.gate.gain, now = ctx.currentTime;
    if (cutAt < 0 || g.value > 0.99 && now - cutAt > 0.03) return;
    const t = Math.max(now, cutAt + 0.021);
    g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + 0.004);
    cutAt = now - cutAt > 0.9 ? -9 : cutAt;
  }
  function hush(on) {
    if (on === false) { quiet = false; return; }
    if (on === true) quiet = true;
    try { cut(); } catch (e) { warn(e); }
  }

  // 掐掉一个声音：s 秒淡出
  function steal(V, s, silent) {
    const i = live.indexOf(V);
    if (i >= 0) live.splice(i, 1);
    if (V.done || V.dying) return;
    V.dying = true;
    if (!silent) stats.stolen++;
    try {
      const now = V.c.currentTime, g = V.out.gain, d = s || 0.03;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + d);
      V.srcs.forEach(x => { try { x.stop(now + d + 0.005); } catch (e) { /* 还没开始 / 已经停了 */ } });
    } catch (e) { cleanup(V); }
  }
  // 接着下一段：出招了，蓄力的「吸」就该收；打中了，「呼——」也该收（大招出招途中的小碰撞不收）
  function handOver(n) {
    if (n.name === 'launch') live.slice().forEach(V => { if (V.n.name === 'charge' && (!n.side || !V.n.side || V.n.side === n.side)) steal(V, 0.1, true); });
    else if (n.name === 'impact') live.slice().forEach(V => { if ((V.n.name === 'launch' || V.n.name === 'charge') && V.n.type === n.type && V.n.k <= n.k) steal(V, 0.08, true); });
    else if (n.name === 'ko') live.slice().forEach(V => { if (V.n.name === 'launch' || V.n.name === 'charge') steal(V, 0.06, true); });
  }
  // 腾地方：声音或节点太多时，先掐不要紧的、早的；正在响的都比新来的要紧，新来的就不放了
  function room(n, need) {
    const K = kitOf(ctx), p = PRIO[n.name] || 2;
    for (;;) {
      if (live.length < MAX_VOICES && K.nodes + M.n + need <= MAX_NODES) return true;
      let w = null;
      live.forEach(V => { if (!w || V.p < w.p) w = V; });
      if (!w) return true;   // 剩下的都是正在淡出的
      if (w.p > p) return false;
      K.nodes -= w.nodes.length + w.srcs.length; w.gone = true;   // 先记上：它再过 30 毫秒就没了
      steal(w, 0.03);
    }
  }
  // 在战斗画面里吗（game.js 的 show() 给 body 加 scr-<画面> 类）
  function inBattle() { try { return !!(document.body && document.body.classList.contains('scr-battle')); } catch (e) { return false; } }
  function idle() { clearTimeout(idleT); idleT = setTimeout(nap, IDLE_MS); }
  function nap() {
    idleT = 0;
    if (!ctx || ctx.state !== 'running') return;
    if (live.length || inBattle()) { idle(); return; }
    try { const p = ctx.suspend(); if (p && p.catch) p.catch(noop); } catch (e) { /* 忽略 */ }
  }

  // ---------- 烤好备用：在后台把声音算成 AudioBuffer ----------
  const CACHE = new Map();     // key → AudioBuffer；Map 的顺序就是多久没用（用一次挪到最后）
  const queue = [], queued = new Set();
  let cacheBytes = 0, baking = false, bakeOff = !OAC, bakeT = 0;
  const cheap = n => n.name === 'select' || n.name === 'number';   // 小声音：当场搭也才几个节点，不用烤
  function bake(list, now) {
    if (bakeOff) return;
    const fresh = list.filter(n => n && !cheap(n) && !CACHE.has(n.key) && !(queued.has(n.key) && !now));
    fresh.forEach(n => { if (queued.has(n.key)) { const i = queue.findIndex(q => q.key === n.key); if (i >= 0) queue.splice(i, 1); else n.skip = true; } queued.add(n.key); });
    const add = fresh.filter(n => !n.skip);
    if (now) queue.unshift(...add); else queue.push(...add);
    queue.hot = now ? 2 : queue.hot || 0;
    if (!baking) { clearTimeout(bakeT); bakeT = setTimeout(pump, now ? 0 : 30); }
  }
  function newOAC(secs) {
    // 32 千赫够了：总线本来就切在 10.5 千赫，内存省三分之一
    for (const sr of [BAKE_SR, ctx ? ctx.sampleRate : 44100]) { try { return new OAC(2, Math.ceil(secs * sr), sr); } catch (e) { /* 老的浏览器不收这个采样率，换一个 */ } }
    return null;
  }
  // 一批：几个声音头尾相接排在同一个离线的 AudioContext 里（每建一个要重新准备波形，合着做省一半时间）
  function pump() {
    if (baking || !queue.length || bakeOff) return;
    if (hid()) { bakeT = setTimeout(pump, 1000); return; }
    if (!NOISE && ctx) { noiseOf(ctx); bakeT = setTimeout(pump, 12); return; }
    const hot = queue.hot > 0;
    if (hot) queue.hot--;
    const set = []; let secs = 0.02;
    while (queue.length && set.length < (hot ? 2 : 4) && secs < 4) { const n = queue.shift(); set.push({ n, at: secs }); secs += lenOf(n) + (hallOf(n) ? 0.6 : 0.04); }   // 有旷野的多隔一会儿：上一个的回声散完再放下一个
    const oc = newOAC(secs);
    if (!oc) { bakeOff = true; return; }
    baking = true;
    const gap = hot ? 2 : 24, fin = () => { set.forEach(s => queued.delete(s.n.key)); baking = false; if (queue.length) bakeT = setTimeout(pump, queue.hot > 0 ? 0 : 60); };
    let i = 0, V = null, hall = null;
    const next = () => {
      try {
        if (V) { if (some(V, SLICE_MS)) V = null; setTimeout(next, V ? Math.min(gap, 8) : gap); return; }
        if (!hall && set.some(s => hallOf(s.n))) { hall = hallIn(oc); setTimeout(next, gap); return; }   // 装卷积最费，单独一步
        if (i < set.length) { const s = set[i++]; V = make(oc, oc.destination, s.at, Math.random, s.n, 1, 0, true); if (hallOf(s.n)) toHall(V, hall); if (some(V, SLICE_MS)) V = null; setTimeout(next, V ? Math.min(gap, 8) : gap); return; }
        const p = oc.startRendering();
        const done = buf => { try { set.forEach(s => keep(s.n.key, cut1(buf, s.at, lenOf(s.n), hallOf(s.n)))); } catch (e) { warn(e); } fin(); };
        if (p && p.then) p.then(done, e => { warn(e); bakeOff = true; fin(); }); else oc.oncomplete = e => done(e.renderedBuffer);
      } catch (e) { stats.errors++; warn(e); fin(); }
    };
    next();
  }
  // 旷野：一个离线的 AudioContext 里大家共用一个卷积
  const hallOf = n => (at3(HALL[n.name], n.k) || 0) * (PI3[n.name] != null && HALL_T[n.type] || 1);
  function hallIn(oc) { const r = oc.createConvolver(); r.normalize = false; r.buffer = roomOf(oc, 1); r.connect(oc.destination); return r; }
  function toHall(V, hall) { const g = gain(V, hallOf(V.n)); V.out.connect(g); g.connect(hall); }
  // 从一批里切出一个：到头平滑地收掉（回声还没散完的），尾巴上听不见的去掉
  function cut1(buf, at, len, hall) {
    const sr = buf.sampleRate, a = Math.floor(at * sr), L = buf.getChannelData(0), Q = buf.getChannelData(1), z = Math.min(buf.length, Math.ceil((at + len) * sr));
    let e = z;
    while (e > a + 400 && Math.abs(L[e - 1]) < 2e-4 && Math.abs(Q[e - 1]) < 2e-4) e--;
    const b = (ctx || new OAC(1, 1, sr)).createBuffer(2, e - a, sr), f = Math.min(e - a, Math.round(sr * (hall ? Math.min(0.35, len * 0.22) : 0.008)));
    [L, Q].forEach((x, ch) => { const y = b.getChannelData(ch); y.set(x.subarray(a, e)); for (let i = 0; i < f; i++) { const u = i / f; y[y.length - 1 - i] *= u * u * (3 - 2 * u); } });
    return b;
  }
  function keep(key, b) {
    if (CACHE.has(key)) cacheBytes -= size(CACHE.get(key));
    CACHE.set(key, b); cacheBytes += size(b);
    for (const k of CACHE.keys()) { if (cacheBytes <= CACHE_MB * 1048576) break; cacheBytes -= size(CACHE.get(k)); CACHE.delete(k); }
  }
  const size = b => b.length * b.numberOfChannels * 4;
  // 这个属性的三档招式；碎块按属性配
  const GEO_OF = { rock: 'rock', ice: 'ice', steel: 'metal', grass: 'wood', psychic: 'crystal', dragon: 'rock', ground: 'dirt' };
  const trio = (t, k) => ['charge', 'launch', 'impact'].map(p => norm(t, p, k));
  // 提前准备好：建 AudioContext，公用的声音先烤上。开战时调一下，第一招的蓄力声就不用等；页面还没被点过就什么都不做
  function warm(opts) {
    try {
      if (!api.enabled || !AC || hid() || turnedOff()) return false;
      const c = ensure();
      if (!c) return false;
      listen(); idle();
      const o = opts || {};
      if (o.surface) api.surface = o.surface;
      const s = { surface: o.surface }, at = (a, k) => norm(a, Object.assign({ tier: k }, s));
      const list = [norm('enter', s)];
      (Array.isArray(o.types) ? o.types : []).filter((t, i, a) => own(R, t) && a.indexOf(t) === i).slice(0, 4).forEach(t => { [0, 1].forEach(k => list.push(...trio(t, k))); });
      list.push(at('hit', 0), at('hit', 1), at('crit', 0), at('crit', 1), at('crit', 2), at('dash', 0), at('dash', 1), at('knock', 0), at('knock', 1), at('land', 1), at('slash', 0), at('slash', 1), norm('faint', {}), norm('ko', {}));
      (Array.isArray(o.types) ? o.types : []).filter((t, i, a) => own(R, t) && a.indexOf(t) === i).slice(0, 3).forEach(t => { list.push(...trio(t, 2), norm(t, 'cutin', 2)); });
      bake(list);
      return true;
    } catch (e) { warn(e); return false; }
  }
  // 放了这一个，接下来八成要放哪些
  function ahead(n) {
    if (n.name === 'charge') {
      const o = { side: n.o.side };
      bake([norm(n.type, 'launch', n.k, o), norm(n.type, 'impact', n.k, o)], true);
      const later = [n, norm(n.type, 'impact', 0), norm('hit', { tier: n.k }), norm('crit', { tier: n.k })];
      if (n.k) later.push(norm('debris', { geo: GEO_OF[n.type], tier: n.k }), norm('knock', { tier: n.k }));
      if (n.k === 2) { bake([norm(n.type, 'cutin', 2)], true); later.push(norm('mood', { type: n.type })); }
      bake(later);
    } else if (n.name === 'catch-open') bake([norm('catch-wobble', { n: 0 }), norm('catch-wobble', { n: 1 }), norm('catch-done', {})], true);
    else if (!CACHE.has(n.key)) bake([n]);
  }

  // 放一个。返回放没放出来
  function play(a, b, c, d) {
    try {
      if (!api.enabled || !AC || quiet) return false;
      const n = norm(a, b, c, d);
      if (!n || hid() || turnedOff()) return false;
      listen();
      if (mic) { stats.dropped++; return false; }
      const x = ensure();
      if (!x) { stats.dropped++; return false; }
      const now = performance.now(), key = n.key + n.side;
      if (now - (recent.get(key) || -1e9) < SAME_MS) { stats.dropped++; return false; }
      if (x.state !== 'running' && kitOf(x).alive >= MAX_PENDING) { stats.dropped++; return false; }
      if (n.move && n.side) { lastSide = n.side; lastSideT = now; } else if (now - lastSideT > 5000) lastSide = 0;
      handOver(n);
      const buf = CACHE.get(n.key);
      if (!room(n, buf ? 4 : 8)) { stats.dropped++; ahead(n); return false; }
      if (recent.size > 200) recent.clear();
      recent.set(key, now);
      open();
      // 每次都有一点点不一样：音高 ±3%，响度 ±1 dB（连着打同一招不像复读机）
      const db = lvl(n) + Math.max(-40, Math.min(6, +n.o.gain || 0)) + (Math.random() * 2 - 1), vol = Math.pow(10, db / 20);
      const t0 = x.currentTime + 0.008 + Math.max(0, Math.min(3000, +n.o.delay || 0)) / 1000, ms = +n.o.ms || 0;
      let rate = 1 + (Math.random() * 2 - 1) * 0.03;
      if (ms && (n.name === 'launch' || n.name === 'charge')) rate = Math.max(0.8, Math.min(1.3, (n.name === 'launch' ? LA : CH)[n.k] * 1000 / ms));
      let V;
      if (buf) {
        CACHE.delete(n.key); CACHE.set(n.key, buf);
        V = voice(x, null, t0, Math.random, vol, buf.duration / rate + 0.05, 0);
        const s = x.createBufferSource();
        s.buffer = buf; s.playbackRate.value = rate;
        s.connect(V.out);
        run(V, s, 0, buf.duration / rate + 0.02);
        stats.baked++;
      } else {
        V = make(x, null, t0, Math.random, n, vol, Math.max(8, Math.min(LITE, MAX_NODES - M.n - kitOf(x).nodes)));
        stats.lite++;
      }
      V.n = n; V.p = PRIO[n.name] || 2;
      place(V, n, t0, ms);
      if (!V.done) {
        live.push(V);
        // 兜底：音源的 ended 万一没来（AudioContext 被关掉之类），到时间也把节点断开
        V.safe = setTimeout(() => cleanup(V), (t0 - x.currentTime + V.max + 1.2) * 1000);
      }
      stats.played++;
      ahead(n);
      watch(); idle();
      return true;
    } catch (e) { stats.errors++; warn(e); return false; }
  }
  // 声音的出口 → 左右 → 总线 + 混响
  function place(V, n, t0, ms, m) {
    m = m || M;
    const [p0, p1] = where(n);
    let y = V.out;
    if ((p0 || p1) && V.c.createStereoPanner) {
      const p = add(V, V.c.createStereoPanner());
      p.pan.value = p0;
      if (p1 !== p0) { const d = (ms || FLY[n.k]) / 1000; p.pan.setValueAtTime(p0, t0 + d * 0.12); p.pan.linearRampToValueAtTime(p1, t0 + d * 0.85); }
      y.connect(p); y = p;
    }
    const s = gain(V, wetOf(n));
    y.connect(m.bus); y.connect(s); s.connect(m.send);
  }
  function stopAll() { live.slice().forEach(V => steal(V)); }
  function setVolume(v) {
    volume = Math.max(0, Math.min(1, Number(v) || 0));
    try { if (M) M.vol.gain.setTargetAtTime(volume, ctx.currentTime, 0.02); } catch (e) { warn(e); }
  }
  // 点屏幕时：有声音在等（AudioContext 被系统挂起了）、或者在战斗画面里（马上要放招了）就恢复
  function unlock() {
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || hid()) return;
    if (live.length || inBattle()) { resume(); idle(); }
  }
  if (typeof window.addEventListener === 'function') {
    ['pointerdown', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, { capture: true, passive: true }));
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    // 页面隐藏：掐掉正在响的，稍后挂起（手机省电）；回来不用管，下一次 play() 会恢复
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !ctx) return;
      stopAll();
      clearTimeout(idleT); idleT = 0;
      setTimeout(() => { if (document.hidden && ctx && ctx.state === 'running') { try { const p = ctx.suspend(); if (p && p.catch) p.catch(noop); } catch (e) { /* 忽略 */ } } }, 100);
    });
  }
  function state() {
    const K = ctx ? kitOf(ctx) : null;
    return {
      enabled: api.enabled, ctx: ctx ? ctx.state : 'none', voices: live.length, alive: K ? K.alive : 0, nodes: K ? Math.max(0, K.nodes) + M.n : 0,
      volume, curves: CURVES.size, played: stats.played, dropped: stats.dropped, stolen: stats.stolen, errors: stats.errors,
      baked: stats.baked, lite: stats.lite, hushed: stats.hushed, cached: CACHE.size, cacheMB: +(cacheBytes / 1048576).toFixed(2), waiting: queue.length + (baking ? 1 : 0),
      ducked, muted: quiet || mic,
      reduction: M ? +(typeof M.comp.reduction === 'number' ? M.comp.reduction : (M.comp.reduction && M.comp.reduction.value) || 0).toFixed(2) : 0,
    };
  }

  // ---------- 离线渲染（查电平用）：和 play 同一套配方、同一条总线 ----------
  function render(a, b, c, d) {
    const many = Array.isArray(a), opt = (many || typeof b !== 'string' ? b : d) || {};
    const list = (many ? a : [{ a: typeof b === 'string' ? [a, b, c, d] : [a, b], at: 0 }]).map(q => ({ n: norm(...q.a), at: q.at || 0 }));
    if (!list.length || list.some(q => !q.n)) return Promise.reject(new Error('没有这个声音：' + JSON.stringify(a)));
    if (!OAC) return Promise.reject(new Error('浏览器没有 OfflineAudioContext'));
    const t0 = 0.01, seed = n => rng32(hash(n.key + '|' + (opt.seed || 0))), dB = n => Math.pow(10, (opt.gain != null ? +opt.gain : lvl(n)) / 20);
    const info = [], note = (n, V, at) => { info.push({ key: n.key, name: n.name, type: n.type, phase: n.name, tier: n.k, gain: opt.gain != null ? +opt.gain : lvl(n), t0: t0 + at, sources: V.srcs.length, nodes: V.nodes.length, end: +(V.end - V.t0).toFixed(3), max: V.max }); };
    // 第一步：烤（和 pump() 一样，只是一口气搭完）；lite 不用烤
    const cook = q => {
      if (opt.lite) return Promise.resolve(null);
      const oc = newOAC(t0 + lenOf(q.n) + 0.05), V = make(oc, oc.destination, t0, seed(q.n), q.n, 1, 0);
      if (hallOf(q.n)) toHall(V, hallIn(oc));
      note(q.n, V, q.at);
      return oc.startRendering().then(buf => cut1(buf, t0, lenOf(q.n), hallOf(q.n)));
    };
    return Promise.all(list.map(cook)).then(bufs => {
      // 第二步：从总线放出来。从 0.01 秒开始（曲线类的自动化不会和建节点时的初始值撞在同一时刻）
      const sr = opt.dry && bufs[0] ? bufs[0].sampleRate : opt.sampleRate || 44100, secs = t0 + Math.max(...list.map(q => q.at + lenOf(q.n))) + (opt.tail == null ? 0.8 : opt.tail);
      const oc = new OAC(2, Math.ceil(secs * sr), sr), m = opt.dry ? null : master(oc);
      list.forEach((q, i) => {
        const n = q.n, t = t0 + q.at; let V;
        if (bufs[i]) {
          V = voice(oc, null, t, Math.random, dB(n), bufs[i].duration + 0.05, 0);
          const s = oc.createBufferSource();
          s.buffer = bufs[i]; s.connect(V.out); run(V, s, 0, bufs[i].duration + 0.02);
        } else { V = make(oc, null, t, seed(n), n, dB(n), LITE); note(n, V, q.at); }
        if (opt.dry) V.out.connect(oc.destination); else place(V, n, t, +n.o.ms || 0, m);
      });
      return oc.startRendering();
    }).then(buf => { buf.stats = many ? info : info[0]; return buf; });
  }

  const api = {
    enabled: !robot && !!AC,
    surface: '',   // 场地（BattleStage 的 surface.name）：dash / knock / land / enter 没给 opts.surface 时用它
    play, render, warm, hush, setVolume, stopAll, unlock, state,
    TYPES, PHASES, CUES, MAXLEN, LEVELS, GEOS, SURFACES: Object.keys(SURF),
    _debug: () => ({ ctx, M, live, CACHE, norm, kit: ctx ? kitOf(ctx) : null, make, some, kitOf, newOAC }),   // 检查工具用
  };
  window.BattleSFX = api;
})();
