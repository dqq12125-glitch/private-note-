// 回声岛 · 战斗音效第三版（window.BattleSFX）：WebAudio 现场合成，不用音频文件（APK 不变大、没网也能放、没有版权问题）
// 老板 2026-12-17：「把对战环节重做一下……特效拉满」。声音跟着画面一起做大（合同 tools/battle/BATTLE.md；检查 node tools/battle/sfx.js）
//
// 【一记重击怎么搭】低频的「咚」（boom：一下子从高掉到低，再过一点饱和，手机小喇叭靠谐波也听得见）+ 中频的身子（body：噪音从亮扫到闷）
//   + 十几毫秒的「啪」（crack）+ 碎块落地的尾巴（rubble：一小串随机的敲击去敲几个共鸣，石头 / 冰 / 木头 / 金属各有各的共鸣）+ 一点房间混响；
//   中招有第二下，大招有第二记更低的「轰」和长尾巴。蓄力是越来越高、越来越快的「吸」；出招的「呼——」从出招的一边飞到另一边
//
// 【怎么放】两条路，同一套配方：
//   ① 烤好的：先用 OfflineAudioContext 在后台把声音算成一小段立体声（AudioBuffer），放的时候只有 4 个节点，层数再多也不占手机；
//      warm() 先烤公用的；放「蓄力」的时候顺手把同一招的出招、命中烤好（蓄力有两三百毫秒，够了）；warm({ types: [...] }) 可以开战时把这一场要用的属性先烤了
//   ② 还没烤好就要放：当场搭一份简化的（排在前面的几层，最多 LITE 个节点），不会没声音
//   烤的时候搭节点分几步做（一步一个声音），每步之间让出主线程；烤好的最多留 CACHE_MB 兆，久没用的先扔
//
// 【总线】每个声音 → 总线 + 混响 → 低切 45 Hz → 高切 10.5 kHz → 柔和压缩（3:1）→ 朗读时压低 → 音量 → 软削波（输出峰值一定不超过 -3.3 dBFS）→ 闸门
//   各声音按「K 加权、200 毫秒窗口的响度」对齐到目标（检查工具里的 TARGET，校正写在 LEVELS）：战斗配乐（中音量）大约 -27、英语朗读大约 -18～-20，
//   大招命中 -18.5（朗读的时候再小 7 dB），小招命中 -24；一档比一档响 2.5～3 dB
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
//       'select' 选中招式 / 按钮    'number' 跳伤害数字（opts.n 第几个，越后越高）   'mood' 场地暗下来（opts.type）   'ready' 大招攒满了（opts.type）
//       'enter' 怪兽出场落地        'dash' 冲过去        'slash' 刀光        'knock' 被打飞擦着地      'land' 落地      'debris' 碎块（opts.geo）
//       'crit' 暴击（side = 挨打的一边）    'faint' 倒下    'ko' 最后一击
//       'catch-open' 海螺打开、往里吸    'catch-wobble' 传出一声回声（opts.n 0 / 1，第二声高一点）    'catch-done' 收服好了
//       dash / knock / land / enter 可以给 opts.surface（BattleStage 的 surface.name：grass sand snow rock tile wood ash water；不给用 BattleSFX.surface，再没有当草地）
//       debris 的 opts.geo：rock ice wood metal crystal shard dirt
//   hush(on)      当场掐掉全部（25 毫秒淡出，混响尾巴也掐）。hush() 掐一次；hush(true) 掐掉并且一直不出声，到 hush(false) 为止
//   warm(opts?)   建好 AudioContext、烤公用的声音；opts.types = 这一场用得到的属性，opts.surface = 场地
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
  const CUES = ['select', 'number', 'mood', 'ready', 'enter', 'dash', 'slash', 'knock', 'land', 'debris', 'crit', 'faint', 'ko', 'catch-open', 'catch-wobble', 'catch-done'];
  const PI3 = { charge: 0, launch: 1, impact: 2 };
  // 最长几秒（含尾音；到点统一淡出，配方写长了也不会超）：按档的写三个
  const MAXLEN = {
    charge: [0.4, 0.64, 1.36], launch: [0.42, 0.72, 1.25], impact: [0.8, 1.25, 2.0], support: 1.3, cutin: 1.3, crit: 0.9, hit: 0.45,
    select: 0.16, number: 0.22, mood: 1.5, ready: 1.2, enter: 1.1, dash: [0.4, 0.5, 0.65], slash: [0.3, 0.38, 0.55], knock: [0.45, 0.6, 0.85], land: [0.4, 0.6, 0.95],
    debris: [0.6, 0.9, 1.3], faint: 1.3, ko: 2.3, 'catch-open': 0.9, 'catch-wobble': 1.0, 'catch-done': 1.5,
  };
  const at3 = (v, k) => (Array.isArray(v) ? v[k] : v);
  const MAX_VOICES = 7;     // 同时最多几个声音
  const MAX_NODES = 40;     // 活着的节点大约不超过几个（总线自己 11 个，烤好的一个声音 4 个）
  const LITE = 20;          // 没烤好、当场搭的那份最多几个节点
  const MAX_PENDING = 12;   // AudioContext 没在跑时，节点还没收拾掉的声音最多几个（再多就不加了）
  const SAME_MS = 40;       // 同一个声音多少毫秒内重复调只放一次
  const IDLE_MS = 60000;    // 闲多久挂起 AudioContext（战斗画面里不挂起：恢复要几十到几百毫秒，蓄力声会晚）
  const CACHE_MB = 14;      // 烤好的声音最多占多少内存
  const BAKE_SR = 32000;    // 烤的采样率（噪音也按这个做，所有 AudioContext 共用一份）
  const DUCK = 0.447;       // 英语朗读时总线乘多少（-7 dB）
  const BUS = 0.5;          // 总线增益（压缩器自带几 dB 的补偿增益，先压下来；每个声音的音量 = 配方 × LEVELS 校正）
  // 蓄力 / 出招 / 命中 三档的基本长度（秒）。蓄力最响的地方正好是画面出招的那一刻（battle3d.js：250 / 450 毫秒；大招 400 + 过场 820）
  const CH = [0.3, 0.52, 1.24], LA = [0.34, 0.6, 1.08], IM = [0.6, 1.0, 1.7];
  const FLY = [300, 520, 900];   // 「呼——」从一边飞到另一边要多少毫秒（opts.ms 没给时）
  // 混响送多少（按阶段，再按档加）：近身的、界面的几乎没有，大招最多
  const WET = { charge: 0.1, launch: 0.14, impact: 0.16, support: 0.24, cutin: 0.2, crit: 0.2, hit: 0.1, select: 0.03, number: 0.05, mood: 0.25, ready: 0.28, enter: 0.18, dash: 0.1, slash: 0.16, knock: 0.12, land: 0.14, debris: 0.18, faint: 0.2, ko: 0.34, 'catch-open': 0.22, 'catch-wobble': 0.34, 'catch-done': 0.26 };
  // 同时太多时先掐谁：数小的先掐
  const PRIO = { ko: 9, impact: 7, crit: 6, cutin: 6, 'catch-done': 6, faint: 5, ready: 5, 'catch-open': 5, 'catch-wobble': 5, enter: 5, hit: 4, launch: 4, support: 4, knock: 3, land: 3, slash: 3, mood: 3, dash: 2, charge: 2, select: 2, debris: 1, number: 1 };

  // 音量校正（dB）：node tools/battle/sfx.js --levels 量完自动写在下面 BEGIN/END 之间，别手改
  // 键 = 缓存用的名字（属性/阶段/档、名字/档……见 norm()）
  // BEGIN LEVELS
  const LEVELS = {};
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
  // 房间：0.75 秒的短混响。前 50 毫秒几下早期反射，后面是越来越闷的散射；低频不进混响（不糊），左右不一样（有宽度）
  function roomOf(c) {
    const sr = c.sampleRate, old = ROOMS.get(sr);
    if (old) return old;
    const n = Math.round(sr * 0.75), B = c.createBuffer(2, n, sr), W = noiseOf(c).white.getChannelData(0);
    for (let ch = 0; ch < 2; ch++) {
      const d = B.getChannelData(ch), off = ch ? 31013 : 7; let lp = 0, l1 = 0, e = 0;
      const dec = Math.pow(0.001, 1 / (sr * 0.7)), hk = 1 - Math.exp(-2 * Math.PI * 260 / sr);
      let g = 1, al = 1 - Math.exp(-2 * Math.PI * 6500 / sr);
      for (let i = 0; i < n; i++) {
        if ((i & 255) === 0) al = 1 - Math.exp(-2 * Math.PI * (1400 + 5200 * Math.pow(1 - i / n, 2)) / sr);
        const on = i < sr * 0.012 ? 0 : Math.min(1, (i - sr * 0.012) / (sr * 0.03));
        lp += al * (W[(i + off) % W.length] - lp);
        l1 += hk * (lp - l1);
        const x = (lp - l1) * g * on;
        g *= dec; d[i] = x; e += x * x;
      }
      [[9, .55], [15, -.42], [23, .36], [31, -.28], [44, .22]].forEach(([ms, v], j) => { const i = Math.round(sr * (ms + (ch ? 2.7 * (j + 1) % 5 : 0)) / 1000); for (let q = 0; q < 24; q++) d[i + q] += v * 0.12 * Math.sin(Math.PI * q / 24); });
      const s = 1 / Math.sqrt(e || 1), f0 = n - Math.round(sr * 0.05);
      for (let i = 0; i < n; i++) d[i] *= s * (i > f0 ? (n - i) / (n - f0) : 1);
    }
    ROOMS.set(sr, B);
    return B;
  }
  // 每个 AudioContext 自己的波形（只算一次；算一个在手机上要两三毫秒，用到才算）
  const KITS = new WeakMap();
  function kitOf(c) {
    let K = KITS.get(c);
    if (K) return K;
    const N = noiseOf(c);
    K = { w: {}, white: N.white, brown: N.brown, alive: 0, nodes: 0 };   // alive：节点还没断开的声音；nodes：它们一共几个节点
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
      let i = Math.floor(r() * 5);
      while (i < n - 1) {
        const u = i / n, q = fall ? Math.pow(1 - u, fall) : 1, a = (0.35 + 0.65 * r()) * (fall ? 0.25 + 0.75 * q : 1), len = 2 + Math.floor(r() * 4);
        for (let j = 0; j < len && i + j < n; j++) c[i + j] = Math.max(c[i + j], a * Math.pow(0.45, j));
        i += Math.max(2, Math.round(-Math.log(1 - r() * 0.999) * 500 / (rate * (fall ? 0.22 + 0.78 * q : 1))));
      }
      c[n - 1] = 0;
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
  function master(c, dest) {
    const G = () => c.createGain(), bus = G(), send = G(), wet = G(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), comp = c.createDynamicsCompressor(), duck = G(), vol = G(), clip = c.createWaveShaper(), gate = G(), room = c.createConvolver();
    bus.gain.value = BUS;
    hp.type = 'highpass'; hp.frequency.value = 45; hp.Q.value = 0.6;
    lp.type = 'lowpass'; lp.frequency.value = Math.min(10500, c.sampleRate * 0.45); lp.Q.value = 0.5;
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.14;
    clip.curve = CLIP;
    room.normalize = false; room.buffer = roomOf(c);
    send.connect(room); room.connect(wet); wet.connect(bus);
    bus.connect(hp); hp.connect(lp); lp.connect(comp); comp.connect(duck); duck.connect(vol); vol.connect(clip); clip.connect(gate); gate.connect(dest || c.destination);
    return { bus, send, wet, hp, lp, comp, duck, vol, clip, gate, room, n: 11 };
  }

  // ---------- 一个声音（voice）和合成小零件 ----------
  // 时间 t 都是相对这个声音开始（秒）；d 长度；v 峰值音量；a 起音；h 保持（前百分之几不衰减）；
  // two: [时间比例, 音量比例] 先快后慢地落（重击：前面一下狠的，后面拖一条尾巴）；rise: 1 反过来——越来越响，到头一收（蓄力的「吸」）；
  // f 频率（数字，或 [起, …, 止] 指数滑音，用 gt 秒）；am: [速度 Hz, 深度 0–1, 结束时的速度?] 颤音（音量，可以越颤越快）；vib: [速度 Hz, 音分] 揉音；lfo: [速度, Hz] 滤波器摆动；
  // pan 左右（数字或 [起, 止]）；wide 左右各放一份不一样的（只有噪音有）；to 接到哪（不给 = 这个声音的出口，给 drive() 就先过饱和）
  function voice(c, dest, t0, rng, vol, max, lite) {
    const K = kitOf(c), out = c.createGain();
    out.gain.value = vol;
    out.channelCount = 2; out.channelCountMode = 'explicit';
    if (dest) out.connect(dest);
    K.alive++; K.nodes++;
    return { c, K, t0, rng, vol, max, out, nodes: [out], srcs: [], left: 0, end: t0, done: false, cents: 0, safe: 0, lite: lite || 0, n: null, p: 0, dying: false, gone: false };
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
    s.onended = () => { V.left--; if (V.left <= 0) cleanup(V); };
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
  // 音量包络
  function env(pm, T, o, d) {
    const v = Math.max(2e-4, o.v);
    pm.setValueAtTime(0, T);
    if (o.rise) {
      const rel = Math.min(0.07, d * 0.14);
      pm.linearRampToValueAtTime(v * 0.06, T + d * 0.08);
      pm.exponentialRampToValueAtTime(v, T + d - rel);
      pm.exponentialRampToValueAtTime(1e-4, T + d);
    } else {
      const a = Math.max(0.001, Math.min(o.a || 0.004, d * 0.95));
      pm.linearRampToValueAtTime(v, T + a);
      if (o.h) pm.setValueAtTime(v, T + a + (d - a) * o.h);
      if (o.two) pm.exponentialRampToValueAtTime(Math.max(1e-4, v * o.two[1]), T + a + (d - a) * o.two[0]);
      pm.exponentialRampToValueAtTime(1e-4, T + d);
    }
    pm.setValueAtTime(0, T + d + 0.002);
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
  // 音量包络（+ 颤音、左右）→ 这个声音的出口
  function out(V, x, o, t, d) {
    const g = gain(V, 0);
    env(g.gain, V.t0 + t, o, d);
    x.connect(g);
    let y = g;
    if (o.am && !full(V)) { const m = gain(V, 1 - o.am[1] / 2); lfo(V, o.am[0], o.am[1] / 2, m.gain, t, d, o.am[2]); y.connect(m); y = m; }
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
  // 振荡器音：w 波形（sine triangle square sawtooth / p25 p12 方波 / sin2）；lp 低通（可滑）
  function tone(V, o) {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, s = osc(V, o.w || 'sine', 440);
    sweep(V, s.frequency, T, o.f, o.gt || d);
    if (o.vib && !full(V)) lfo(V, o.vib[0], o.vib[1], s.detune, t, d, o.vib[2]);
    let x = s;
    if (o.lp) { const fl = filt(V, 'lowpass', 1000, o.q); sweep(V, fl.frequency, T, o.lp, d, true); x.connect(fl); x = fl; }
    out(V, x, o, t, d);
    run(V, s, t, d);
  }
  // 滤波噪音：ft 滤波类型，f 截止 / 中心频率（可滑），kind 'white' | 'brown'
  function noise(V, o) {
    if (full(V)) return;
    if (o.wide && !V.lite) {   // 左右各一份（起点不一样，听起来是一大片，不是一个点）
      const b = Object.assign({}, o, { wide: 0, v: o.v * 0.78 });
      noise(V, Object.assign({}, b, { pan: -o.wide })); noise(V, Object.assign({}, b, { pan: o.wide }));
      return;
    }
    const t = o.t || 0, d = o.d, T = V.t0 + t, s = V.c.createBufferSource();
    s.buffer = V.K[o.kind || 'white']; s.loop = true;
    const fl = filt(V, o.ft || 'bandpass', 1000, o.q);
    sweep(V, fl.frequency, T, o.f, o.gt || d, true);
    if (o.lfo && !full(V)) lfo(V, o.lfo[0], o.lfo[1], fl.frequency, t, d, o.lfo[2]);
    s.connect(fl);
    out(V, fl, o, t, d);
    run(V, s, t, d, V.rng() * 2);
  }
  // 重低音「咚」：35 毫秒里从 f × up 掉到 f（这一下是「打」），再慢慢沉到 f × 0.6（这一截是「重」）
  function boom(V, o) {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, f = o.f, s = osc(V, o.w || 'sine', f), up = o.up || 3.6;
    s.frequency.setValueAtTime(f * up, T);
    s.frequency.exponentialRampToValueAtTime(f * 1.25, T + (o.gt || 0.04));
    s.frequency.exponentialRampToValueAtTime(f * (o.end || 0.6), T + d);
    out(V, s, Object.assign({ a: 0.0015, two: [0.3, 0.4] }, o), t, d);
    run(V, s, t, d);
  }
  // 「啪」：十几毫秒的亮噪音；n > 1 时后面紧跟几下更小的（裂开的感觉）
  function crack(V, o) {
    const n = V.lite ? 1 : o.n || 1;
    for (let i = 0; i < n; i++) noise(V, { t: (o.t || 0) + i * (0.009 + V.rng() * 0.012), ft: o.ft || 'bandpass', f: o.f * (1 + (V.rng() - 0.5) * 0.5 * (i ? 1 : 0)), q: o.q || 0.8, d: o.d || 0.03, a: 0.001, v: o.v * Math.pow(0.62, i), pan: n > 1 && i ? (i % 2 ? -0.45 : 0.45) : null, to: o.to });
  }
  // 闷响：sin2 从 f 往下掉 + 一小下「哒」（轻的、近的用它；重的用 boom）
  function thud(V, o) {
    const t = o.t || 0, d = o.d, f = o.f;
    tone(V, { t, w: 'sin2', f: [f, f * 0.36], gt: d * 0.5, d, a: 0.002, h: 0.06, v: o.v, to: o.to });
    if (o.click !== 0) noise(V, { t, ft: 'bandpass', f: o.cf || 2400, q: 0.8, d: 0.022, a: 0.001, v: o.v * (o.click == null ? 0.5 : o.click) });
  }
  // 「呼——」：中间一层 + 上面的气声 + 下面的身子，都是先往上扫再回落（东西从耳边过去）；pk 最响的地方在百分之几
  function whoosh(V, o) {
    const t = o.t || 0, d = o.d, a = d * (o.pk || 0.5), v = o.v, e = { t, d, a, two: null };
    noise(V, Object.assign({}, e, { f: [o.lo, o.hi, o.lo * 1.25], q: o.q || 1.1, v }));
    noise(V, Object.assign({}, e, { kind: 'brown', ft: 'lowpass', f: [o.lo * 0.7, o.lo * 1.7, o.lo * 0.6], q: 0.8, v: v * (o.low == null ? 0.7 : o.low) }));
    if (o.air !== 0) noise(V, Object.assign({}, e, { f: [o.hi * 1.2, o.hi * 2.3, o.hi * 1.3], q: 0.7, v: v * (o.air || 0.28), wide: 0.5 }));
  }
  // 噼啪：白噪音 → 滤波 → 随机小爆（火的余烬、电火花、毒泡）
  function crackle(V, o) {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, s = V.c.createBufferSource();
    s.buffer = V.K.white; s.loop = true;
    const fl = filt(V, o.ft || 'bandpass', o.f || 2500, o.q == null ? 0.8 : o.q), c = gain(V, 0);
    c.gain.setValueCurveAtTime(pops(o.rate || 20, d, Math.floor(V.rng() * 3), o.fall), T, d);
    s.connect(fl); fl.connect(c);
    out(V, c, { a: o.a || 0.01, v: o.v, h: o.h == null ? 0.5 : o.h, rise: o.rise, pan: o.pan }, t, d);
    run(V, s, t, d, V.rng() * 2);
  }
  // 碎块：随机的小敲击去敲几个共鸣（[频率, Q]）。石头闷、木头「笃」、冰脆、金属和水晶会响一会儿；左右散开，先密后稀
  const MAT = {
    rock: { r: [[340, 5], [620, 6], [1150, 6], [2100, 4]], rate: 26 },
    dirt: { r: [[260, 1.5], [620, 1.4], [1300, 1.2]], rate: 34 },
    wood: { r: [[430, 14], [760, 16], [1340, 12], [2250, 8]], rate: 18 },
    ice: { r: [[1750, 24], [2700, 28], [3900, 30], [5300, 26]], rate: 22 },
    metal: { r: [[1180, 60], [2090, 70], [3320, 70], [4720, 60]], rate: 15 },
    crystal: { r: [[2350, 80], [3140, 90], [4190, 90], [5600, 70]], rate: 14 },
    shard: { r: [[2100, 10], [3300, 13], [4900, 11]], rate: 30 },
    leaf: { r: [[2400, 1.2], [3800, 1.1], [5600, 1]], rate: 46 },
  };
  function rubble(V, o) {
    const m = MAT[o.mat] || MAT.rock, t = o.t || 0, d = o.d, T = V.t0 + t, R = V.lite ? m.r.slice(0, 1) : m.r;
    R.forEach(([f, q], i) => {
      if (full(V)) return;
      const s = V.c.createBufferSource(), c = gain(V, 0), fl = filt(V, 'bandpass', f * (o.f || 1), q);
      s.buffer = V.K.white; s.loop = true;
      c.gain.setValueCurveAtTime(pops(Math.round(m.rate * (o.rate || 1)), d, i + Math.floor(V.rng() * 2) * 4, o.fall || 1.6), T, d * 0.94);
      s.connect(c); c.connect(fl);   // 先敲再共鸣：敲完共鸣还在响
      out(V, fl, { a: 0.002, v: o.v * Math.sqrt(q) * (1 - i * 0.12), h: 0.55, pan: R.length > 1 ? (i / (R.length - 1) * 2 - 1) * (i % 2 ? 0.7 : -0.5) : null }, t, d);
      run(V, s, t, d, V.rng() * 2);
    });
  }
  // 敲出来的声音：几个不成整数倍的泛音各自衰减。bar 金属条、glass 玻璃 / 冰、wood 木头、bell 钟
  const MODE = {
    bar: [[1, 1, 1], [2.756, 0.62, 0.72], [5.404, 0.36, 0.45], [8.93, 0.16, 0.28]],
    glass: [[1, 1, 1], [2.32, 0.6, 0.7], [4.25, 0.34, 0.45], [6.63, 0.2, 0.3]],
    wood: [[1, 1, 1], [2.57, 0.4, 0.5], [4.9, 0.22, 0.3]],
    bell: [[0.5, 0.5, 1.2], [1, 1, 1], [1.183, 0.42, 0.85], [1.506, 0.3, 0.7], [2, 0.5, 0.6], [2.67, 0.25, 0.4]],
  };
  function modal(V, o) {
    const M = MODE[o.m || 'bell'];
    (V.lite ? M.slice(0, 2) : M).forEach(([r, a, q], i) => tone(V, { t: o.t, f: o.bend ? [o.f * r, o.f * r * o.bend] : o.f * r, d: o.d * q, a: o.a || 0.0015, two: [0.25, 0.45], v: o.v * a, pan: o.pan != null ? o.pan : i ? (i % 2 ? 0.25 : -0.25) : null, to: o.to }));
  }
  // 电流：方波频率随机乱跳
  function zap(V, o) {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, s = osc(V, o.w || 'p25', o.f);
    s.frequency.setValueCurveAtTime(steps(o.f, o.spread || 0.6, o.rate || 45, d, Math.floor(V.rng() * 3)), T, d);
    const fl = filt(V, 'lowpass', o.lp || 3000, 0.7);
    s.connect(fl);
    out(V, fl, { a: 0.003, v: o.v, h: o.h == null ? 0.5 : o.h, pan: o.pan, rise: o.rise, to: o.to }, t, d);
    run(V, s, t, d);
  }
  // 金属 / 铃（FM）：调制深度从 idx 落下去，「铛——」的亮声慢慢变圆
  function bell(V, o) {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, c = osc(V, 'sine', o.f), m = osc(V, 'sine', o.f * o.ratio), mg = gain(V, 0);
    const i0 = (o.idx || 2) * o.f * o.ratio;
    mg.gain.setValueAtTime(i0, T);
    mg.gain.exponentialRampToValueAtTime(Math.max(1, i0 * 0.06), T + d);
    m.connect(mg); mg.connect(c.frequency);
    out(V, c, { a: o.a || 0.002, v: o.v, pan: o.pan, to: o.to }, t, d);
    run(V, c, t, d); run(V, m, t, d);
  }
  // 琶音：一个振荡器按 step 秒换音，每个音重新起音；grow 越往后越响
  function arp(V, o) {
    if (full(V)) return;
    const t = o.t || 0, T = V.t0 + t, n = o.notes.length, step = o.step, d = n * step + (o.tail || 0.1);
    const s = osc(V, o.w || 'p25', o.notes[0]), g = gain(V, 0);
    for (let i = 0; i < n; i++) {
      const ti = T + i * step, v = o.v * (o.grow ? 0.45 + 0.55 * i / Math.max(1, n - 1) : 1);
      s.frequency.setValueAtTime(o.notes[i], ti);
      g.gain.setValueAtTime(i ? v * 0.2 : 0, ti);
      g.gain.linearRampToValueAtTime(v, ti + 0.004);
      if (i < n - 1) { g.gain.exponentialRampToValueAtTime(v * 0.3, ti + step * 0.85); g.gain.linearRampToValueAtTime(v * 0.2, ti + step * 0.99); }
      else g.gain.exponentialRampToValueAtTime(1e-4, T + d);
    }
    let x = s;
    if (o.lp) { x = filt(V, 'lowpass', o.lp, 0.7); s.connect(x); }
    x.connect(g); g.connect(o.to || V.out);
    run(V, s, t, d);
  }
  // 一串短音（气泡、水滴、冰晶叮叮）：同一个振荡器按顺序发声；seq 给了就按这些音，不然在 f: [低, 高] 里随机；bend 每个音结尾 / 开头的频率比；fall 越来越小
  function blips(V, o) {
    if (full(V)) return;
    const t = o.t || 0, T = V.t0 + t, n = o.n, gap = o.gap, r = V.rng, len = Math.min(o.len, gap * 0.66);
    const s = osc(V, o.w || 'sine', 440), g = gain(V, 0);
    let tt = T;
    for (let i = 0; i < n; i++) {
      const f0 = o.seq ? o.seq[i % o.seq.length] : o.f[0] * Math.pow(o.f[1] / o.f[0], r());
      const amp = o.v * (o.seq ? 1 : 0.7 + 0.3 * r()) * (o.fall ? Math.pow(o.fall, i) : 1) * (o.grow ? 0.4 + 0.6 * i / n : 1);
      s.frequency.setValueAtTime(f0, tt);
      if (o.bend && o.bend !== 1) s.frequency.exponentialRampToValueAtTime(f0 * o.bend, tt + len * 0.9);
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(amp, tt + 0.003);
      g.gain.exponentialRampToValueAtTime(1e-4, tt + len);
      g.gain.setValueAtTime(0, tt + len + 0.001);
      if (i < n - 1) tt += o.seq ? gap : gap * (0.75 + 0.5 * r());
    }
    let y = g;
    s.connect(g);
    if (o.pan != null && !V.lite && V.c.createStereoPanner) { const p = add(V, V.c.createStereoPanner()); p.pan.value = o.pan; g.connect(p); y = p; }
    y.connect(V.out);
    run(V, s, t, tt - T + len);
  }
  // 吼：两个差一点点的锯齿波 + 低八度 → 低通快速摆动（喉咙里的「呼噜」）→ 两个「口腔」共鸣（嘴从闭到开）
  function growl(V, o) {
    if (full(V)) return;
    const t = o.t || 0, d = o.d, T = V.t0 + t, fl = filt(V, 'lowpass', o.lp || 900, 1.5), L = V.lite ? [1] : [1, 1.013, 0.5];
    L.forEach(m => { const s = osc(V, 'sawtooth', 100); sweep(V, s.frequency, T, mul(o.f, m), o.gt || d); s.connect(fl); run(V, s, t, d); });
    lfo(V, o.rate || 18, o.depth || 280, fl.frequency, t, d, o.rate2);
    if (o.mouth && !V.lite) {
      const [m1, m2] = o.mouth, a = filt(V, 'peaking', m1[0], 3), b = filt(V, 'peaking', m2[0], 4);
      a.gain.value = 12; b.gain.value = 10;
      sweep(V, a.frequency, T, m1, d); sweep(V, b.frequency, T, m2, d);
      fl.connect(a); a.connect(b); out(V, b, Object.assign({}, o, { v: o.v * 0.55 }), t, d);
    } else out(V, fl, o, t, d);
  }
  // 和弦：iv 是半音数；spread 左右散开
  function chord(V, o) { o.iv.forEach((i, j) => tone(V, Object.assign({}, o, { f: mul(o.f, st(i)), pan: o.spread ? (j / Math.max(1, o.iv.length - 1) * 2 - 1) * o.spread : o.pan }))); }

  // ---------- 几个通用的骨架 ----------
  // 重击：「啪」+「咚」+ 身子；大招隔 0.12 秒再来一记更低的 + 地皮发抖。每个属性用不同的比例，再加自己的声音
  //   f 低音落点、up 起始倍数、b「咚」多大、low 低音拖多长；body [亮, 闷] 和 bv、bl 身子；crk [频率, 多大, 几下]；drv 饱和多狠
  function slam(V, k, o) {
    const D = IM[k], dr = drive(V, (o.drv || 2.2) + k * 0.5, 0.5, o.top || 4800), f = o.f * [1.3, 1.08, 0.88][k], b = (o.b == null ? 0.6 : o.b) * [0.85, 1, 1.05][k];
    if (o.b !== 0) boom(V, { f, up: o.up, d: D * 0.5 * (o.low || 1), v: b, to: dr });
    if (o.crk) crack(V, { f: o.crk[0], v: o.crk[1], n: Math.min(o.crk[2] || 1, k + 1), d: o.cd || 0.026, q: o.cq });
    if (o.body) noise(V, { ft: 'lowpass', f: o.body, gt: D * 0.4, d: D * 0.62 * (o.bl || 1), a: 0.002, v: o.bv || 0.35, q: o.bq, two: [0.22, 0.34], to: dr });
    if (k === 1 && o.b !== 0) boom(V, { t: 0.085, f: f * 0.82, up: 2.4, d: D * 0.4, v: b * 0.5, to: dr });
    if (k === 2) {
      if (o.b !== 0) boom(V, { t: 0.12, f: f * 0.72, up: 3, d: D * 0.7 * (o.low || 1), v: b * 0.95, a: 0.004, to: dr });
      noise(V, { t: 0.1, kind: 'brown', ft: 'lowpass', f: [420, 120], d: D * 0.86, a: 0.03, v: 0.3 * (o.rum == null ? 1 : o.rum), two: [0.35, 0.4], am: [9, 0.45, 5], wide: 0.7 });
    }
    return dr;
  }
  // 蓄力的底子：气往里吸、越来越快的颤；大招再加一条往上爬的低音
  function gather(V, k, o) {
    const d = CH[k];
    noise(V, { f: [o.lo || 320, o.hi || 2200], q: 1.1, d, rise: 1, v: (o.air == null ? 0.22 : o.air) * (1 + k * 0.15), wide: k ? 0.6 : 0 });
    if (k && o.root) tone(V, { w: o.w || 'sawtooth', f: [o.root * 0.5, o.root * (k === 2 ? 1.5 : 1)], d, rise: 1, v: o.v || 0.1, lp: [300, k === 2 ? 2600 : 1700], q: 2, am: [7, 0.55, k === 2 ? 34 : 22] });
    if (k === 2) lift(V, d);
  }
  const lift = (V, d) => tone(V, { w: 'sin2', f: [46, 92], d, rise: 1, v: 0.26 });
  // 中招、大招蓄力的「充能」琶音（中招 4 个音、大招 8 个音，越来越响）
  function riser(V, k, root, sc, w, v) {
    if (!k) return;
    arp(V, { t: k === 1 ? 0.12 : 0.3, notes: scl(root, sc, k === 1 ? 4 : 8), step: k === 1 ? 0.085 : 0.1, w: w || 'p25', v: (v || 0.07) * (k === 1 ? 0.9 : 1.1), lp: 3000, tail: 0.12, grow: 1 });
  }

  // ---------- 17 个属性的配方：R[type][phase](V, tier) ----------
  const R = {};
  // 一般：干净利落。「呼」地冲过去，「砰」+ 命中星「叮」；大招像巨人跺脚
  R.normal = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { w: 'triangle', f: [262, 523 * (1 + k * 0.25)], d, rise: 1, v: 0.2 });
      gather(V, k, { lo: 400, hi: 2000, root: 262, w: 'triangle', v: 0.08, air: 0.14 });
      riser(V, k, KEY.normal, MAJ);
    },
    launch(V, k) {
      const d = LA[k];
      whoosh(V, { d: d * [0.8, 0.8, 0.9][k], lo: 380, hi: 1700 + k * 300, v: 0.5 });
      if (k) blips(V, { t: 0.05, n: 2 + k * 2, gap: 0.07, len: 0.046, seq: [1319, 1568, 1976, 2637], w: 'triangle', v: 0.08, fall: 0.85 });
      if (k === 2) tone(V, { w: 'sin2', f: [62, 104], d, rise: 1, v: 0.25 });
    },
    impact(V, k) {
      slam(V, k, { f: 66, up: 4, body: [2600, 260], bv: 0.36, crk: [2200, 0.5, 3] });
      blips(V, { t: 0.012, n: k + 1, gap: 0.07, len: 0.046, seq: [1568, 2093, 2637], w: 'triangle', v: 0.12 });
      if (k) rubble(V, { mat: 'dirt', t: 0.08, d: IM[k] * 0.6, v: 0.16 });
      if (k === 2) modal(V, { t: 0.02, f: 1047, d: 0.9, v: 0.05 });
    },
  };
  // 火：吸气「呼——」+ 火星噼啪；喷火，火苗一抖一抖；命中「轰」——火团鼓起来、余烬噼啪半天
  R.fire = {
    charge(V, k) {
      const d = CH[k];
      noise(V, { ft: 'lowpass', f: [260, 1500 + k * 700], d, rise: 1, v: 0.4, q: 1.4, am: [9, 0.4, 17], wide: k ? 0.5 : 0 });
      crackle(V, { d, rate: 16 + k * 10, f: 2300, v: 0.34, a: d * 0.5, h: 0.4 });
      gather(V, k, { lo: 200, hi: 900, root: 98, v: 0.12, air: 0.12 });
      riser(V, k, KEY.fire, MAJ, 'p25', 0.05);
    },
    launch(V, k) {
      const d = LA[k];
      noise(V, { f: [520, 1500, 420], d, a: d * 0.2, h: 0.25, v: 0.5, q: 0.6, am: [16, 0.5, 11], wide: 0.5 });
      noise(V, { kind: 'brown', ft: 'lowpass', f: [240, 700, 260], d, a: 0.05, h: 0.4, v: 0.5 });
      crackle(V, { d, rate: 28, f: 2400, v: 0.3, h: 0.6 });
      if (k) growl(V, { f: k === 2 ? [70, 104, 78] : [92, 110], d, a: 0.07, h: 0.35, v: 0.13, lp: 700, rate: 17, depth: 260 });
      if (k === 2) tone(V, { w: 'sin2', f: [48, 76], d, a: d * 0.5, h: 0.2, v: 0.28 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 54, up: 3.4, b: 0.62, body: [4600, 190], bv: 0.5, bl: 1.25, crk: [1900, 0.3, 2], low: 1.1 });
      noise(V, { t: 0.02, f: [420, 900, 260], d: d * 0.9, a: 0.07 + k * 0.03, v: 0.36 + k * 0.06, q: 0.7, two: [0.3, 0.45], am: [15, 0.5, 8], wide: 0.6 });   // 火团鼓起来
      crackle(V, { t: 0.06, d: d * 0.92, rate: 26 + k * 8, f: 2300, v: 0.34, h: 0.25, fall: 1.1, pan: -0.35 });
      if (k) crackle(V, { t: 0.1, d: d * 0.88, rate: 18, f: 3400, v: 0.24, h: 0.25, fall: 1, pan: 0.4 });
      if (k === 2) growl(V, { t: 0.05, f: [64, 44], d: d * 0.6, a: 0.04, v: 0.13, lp: 420, rate: 13, depth: 160 });
    },
  };
  // 水：气泡咕噜咕噜往上冒；泡泡弹「啵」/ 浪「哗——」；命中水花炸开、水珠噼里啪啦落下来，大招一整面浪拍下来
  R.water = {
    charge(V, k) {
      const d = CH[k], n = [5, 8, 13][k];
      blips(V, { n, gap: d / (n + 0.5), len: 0.055, f: [320, 820], bend: 1.9, w: 'sine', v: 0.34, grow: 1 });
      if (k) blips(V, { t: 0.04, n: n - 2, gap: d / n, len: 0.06, f: [180, 420], bend: 1.7, w: 'sine', v: 0.28, pan: 0.4 });
      noise(V, { ft: 'lowpass', f: [300, 1000 + k * 300], d, rise: 1, v: 0.24, lfo: [5, 200, 9] });
      gather(V, k, { lo: 250, hi: 900, air: 0.05 });
      riser(V, k, KEY.water, PENTA, 'triangle', 0.08);
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        tone(V, { f: [300, 1050], d: 0.12, a: 0.005, v: 0.42 });
        whoosh(V, { t: 0.03, d: 0.26, lo: 420, hi: 1300, v: 0.26, air: 0.4 });
        blips(V, { t: 0.1, n: 3, gap: 0.06, len: 0.04, f: [600, 950], bend: 1.7, v: 0.18 });
        return;
      }
      noise(V, { ft: 'lowpass', f: [320, 1700, 600], d, a: d * 0.5, v: 0.5, q: 0.8, lfo: [6, 220], wide: 0.5 });
      noise(V, { f: [900, 3000, 1300], d, a: d * 0.55, v: 0.22, q: 0.6, am: [23, 0.4, 31] });
      blips(V, { t: 0.04, n: 4 + k * 4, gap: 0.07, len: 0.046, f: [420, 1000], bend: 1.8, v: 0.16 });
      if (k === 2) { tone(V, { w: 'sin2', f: [52, 84, 60], d, a: d * 0.6, v: 0.3 }); noise(V, { kind: 'brown', ft: 'lowpass', f: [160, 520], d, rise: 1, v: 0.5 }); }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 84, up: 2.6, b: 0.42, body: [1500, 320], bv: 0.2, crk: [1300, 0.35, 1], cd: 0.04, rum: 0.7 });
      noise(V, { f: [1100, 2900, 800], gt: d * 0.45, d: d * 0.62, a: 0.012, v: 0.55, q: 0.5, two: [0.25, 0.35], wide: 0.65 });   // 水花
      noise(V, { t: 0.05 + k * 0.03, ft: 'lowpass', f: [1600, 420], d: d * 0.8, a: 0.05 + k * 0.05, v: 0.26 + k * 0.1, lfo: [4, 260], two: [0.4, 0.5] });   // 水往回落
      blips(V, { t: 0.06, n: 4 + k * 5, gap: 0.062, len: 0.04, f: [900, 2300], bend: 0.6, v: 0.17, fall: 0.94, pan: -0.4 });
      if (k) blips(V, { t: 0.11, n: 4 + k * 4, gap: 0.085, len: 0.05, f: [500, 1300], bend: 1.6, v: 0.14, fall: 0.93, pan: 0.45 });
    },
  };
  // 草：叶子沙沙 + 五声音阶；叶片咻咻 / 藤蔓「啪」/ 阳光和弦升起来；命中木头一响、叶子飞散，大招一树的花开
  R.grass = {
    charge(V, k) {
      const d = CH[k], n = 3 + k * 2;
      noise(V, { f: [1900, 3400], d, rise: 1, v: 0.26, q: 1.1, am: [12, 0.75, 22], wide: k ? 0.6 : 0 });
      blips(V, { n, gap: d / (n + 0.5), len: 0.12, seq: scl(KEY.grass, PENTA, n), w: 'triangle', v: 0.13, grow: 1 });
      if (k) tone(V, { w: 'triangle', f: [124, 247], d, rise: 1, v: 0.12 });
      if (k === 2) { chord(V, { f: KEY.grass, iv: [0, 4, 7, 12], d, rise: 1, v: 0.06, w: 'triangle', spread: 0.6 }); lift(V, d); }
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) { whoosh(V, { d: 0.15, lo: 700, hi: 3000, v: 0.42, low: 0.3 }); whoosh(V, { t: 0.12, d: 0.17, lo: 650, hi: 2700, v: 0.38, low: 0.3 }); return; }
      whoosh(V, { d: d * 0.9, lo: 420, hi: 2300, v: 0.36, low: 0.5 });
      noise(V, { f: [2600, 4200, 2800], d, a: d * 0.4, v: 0.17, q: 1, am: [27, 0.8, 19], wide: 0.6 });
      if (k === 1) { modal(V, { t: 0.26, m: 'wood', f: 620, d: 0.22, v: 0.22 }); crack(V, { t: 0.26, f: 2300, v: 0.4 }); return; }
      chord(V, { f: [KEY.grass * 0.5, KEY.grass], iv: [0, 4, 7, 12], d, gt: d * 0.8, rise: 1, v: 0.1, w: 'triangle', spread: 0.6 });
      blips(V, { t: 0.2, n: 8, gap: 0.085, len: 0.055, seq: scl(KEY.grass * 2, PENTA, 8), w: 'triangle', v: 0.07, grow: 1 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 92, up: 3, b: 0.4, body: [1700, 420], bv: 0.16, crk: [1700, 0.5, 2], rum: 0.5 });
      modal(V, { m: 'wood', f: [420, 350, 290][k], d: 0.3 + k * 0.15, v: 0.28 });
      rubble(V, { mat: 'leaf', t: 0.02, d: d * 0.9, v: 0.16, fall: 1.1 });
      noise(V, { t: 0.03, f: [3200, 2300], d: d * 0.7, a: 0.03, v: 0.16, q: 1, am: [20, 0.75, 9], wide: 0.6 });
      if (k) rubble(V, { mat: 'wood', t: 0.06, d: d * 0.5, v: 0.1 });
      if (k === 2) { arp(V, { t: 0.1, notes: scl(KEY.grass, MAJ, 7), step: 0.05, w: 'triangle', v: 0.13, tail: 0.7 }); chord(V, { t: 0.4, f: KEY.grass, iv: [0, 4, 7, 12], d: 1, a: 0.08, v: 0.05, w: 'triangle', spread: 0.7 }); }
    },
  };
  // 电：嗡——充电，火花越来越密；「噼」+ 电流乱跳；命中最亮的一下「咔！」，大招雷声滚过去
  R.spark = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { w: 'sawtooth', f: [110, 220 + k * 60], d, rise: 1, v: 0.2, lp: [900, 2400], q: 3, am: [24, 0.6, 62] });
      crackle(V, { d, rate: 24 + k * 12, f: 3300, q: 0.6, v: 0.26, rise: 1 });
      if (k) zap(V, { t: d * 0.45, d: d * 0.5, f: 1250, spread: 0.6, rate: 45, v: 0.08, rise: 1 });
      gather(V, k, { lo: 600, hi: 3000, air: 0.07 });
      riser(V, k, KEY.spark, MAJ, 'p12', 0.06);
    },
    launch(V, k) {
      const d = LA[k];
      crack(V, { f: 3000, v: 0.6, d: 0.03, n: k + 1 });
      zap(V, { d: d * 0.9, f: 950, spread: 0.6, rate: 52, v: 0.17, lp: 3400, h: 0.6, pan: [-0.3, 0.3] });
      tone(V, { w: 'sawtooth', f: [165, 196], d, a: 0.02, h: 0.6, v: 0.11, lp: 1900, q: 2, am: [58, 0.7] });
      if (k) zap(V, { t: 0.03, d: d * 0.85, f: 1900, spread: 0.4, rate: 70, v: 0.06, lp: 5000, pan: [0.4, -0.3] });
      if (k === 2) { noise(V, { ft: 'lowpass', f: [5200, 400], d, a: 0.003, v: 0.3, two: [0.3, 0.5], am: [33, 0.5], wide: 0.5 }); tone(V, { w: 'sin2', f: [55, 82], d, a: 0.2, h: 0.4, v: 0.22 }); }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 62, up: 5, b: 0.45, body: [5200, 420], bv: 0.24, bl: 0.6, crk: [3100, 0.85, 4], cd: 0.02, cq: 0.5, top: 6500 });
      zap(V, { d: 0.16 + k * 0.12, f: 1150, spread: 0.7, rate: 62, v: 0.16, lp: 4200 });
      crackle(V, { t: 0.02, d: d * 0.7, rate: 42, f: 3100, q: 0.6, v: 0.3, h: 0.2, fall: 1.4 });
      if (k) tone(V, { t: 0.02, w: 'sawtooth', f: [120, 98], d: d * 0.5, a: 0.004, v: 0.1, lp: 1500, am: [60, 0.8] });
      if (k === 2) {   // 雷：一团一团滚过去
        crackle(V, { t: 0.1, d: d * 0.9, rate: 13, ft: 'lowpass', f: 620, q: 0.5, v: 1.5, a: 0.02, h: 0.3, fall: 0.8, pan: -0.45 });
        crackle(V, { t: 0.2, d: d * 0.85, rate: 10, ft: 'lowpass', f: 420, q: 0.5, v: 1.5, a: 0.02, h: 0.3, fall: 0.8, pan: 0.45 });
      }
    },
  };
  // 冰：冰晶叮叮 + 寒气；「铮」/ 风雪打转 / 冰川吱嘎；命中「咔嚓」碎一地，叮叮当当落下来
  R.ice = {
    charge(V, k) {
      const d = CH[k], n = 4 + k * 4;
      blips(V, { n, gap: d / (n + 0.5), len: 0.11, seq: scl(KEY.ice * 2, PENTA, n), w: 'sine', v: 0.1, grow: 1 });
      noise(V, { f: [2400, 4600], q: 0.8, d, rise: 1, v: 0.1, wide: k ? 0.6 : 0 });
      noise(V, { f: [600, 1600], d, rise: 1, v: 0.2, q: 3, lfo: [4, 300, 8] });
      if (k) crackle(V, { d, rate: 18, f: 4200, q: 3, v: 0.2, rise: 1 });   // 结冰的细响
      if (k === 2) { lift(V, d); modal(V, { t: 0.75, m: 'glass', f: 784, d: 0.5, v: 0.06 }); }
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) { modal(V, { m: 'glass', f: 1400, d: 0.3, v: 0.16 }); whoosh(V, { d: 0.24, lo: 900, hi: 3200, v: 0.34, low: 0.25 }); return; }
      noise(V, { f: [600, 2200, 900], d, a: d * 0.4, v: 0.5, q: 3, lfo: [7, 380], wide: 0.5 });
      noise(V, { f: [3000, 5000, 3200], d, a: d * 0.5, v: 0.12, q: 0.8 });
      blips(V, { t: 0.05, n: 5 + k * 5, gap: 0.07, len: 0.046, f: [1700, 3200], w: 'sine', v: 0.1, pan: 0.3 });
      if (k === 2) { tone(V, { w: 'sawtooth', f: [66, 44], d, a: 0.1, h: 0.4, v: 0.13, lp: 420, q: 4, am: [13, 0.7, 21] }); tone(V, { w: 'sin2', f: [50, 66], d, rise: 1, v: 0.22 }); }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 78, up: 3.2, b: 0.34, body: [3600, 700], bv: 0.14, bl: 0.5, crk: [3300, 0.55, 4], cq: 0.9, rum: 0.6 });
      modal(V, { m: 'glass', f: 1180, d: 0.4 + k * 0.25, v: 0.16, pan: -0.2 });
      modal(V, { t: 0.022, m: 'glass', f: 1790, d: 0.32 + k * 0.2, v: 0.1, pan: 0.3 });
      rubble(V, { mat: 'ice', t: 0.04, d: d * 0.85, v: 0.34, fall: 1.3, rate: 1 + k * 0.3 });
      if (k === 2) { modal(V, { t: 0.12, m: 'glass', f: 392, d: 1.2, v: 0.13 }); blips(V, { t: 0.3, n: 10, gap: 0.09, len: 0.06, f: [1600, 3400], w: 'sine', v: 0.07, fall: 0.92 }); }
    },
  };
  // 功夫：踏步「咚」；出拳带风；命中最干、最硬——「啪！」贴着肉的一下，大招三连
  R.fight = {
    charge(V, k) {
      const d = CH[k];
      boom(V, { f: 82, up: 3, d: 0.2, v: 0.5 }); crack(V, { f: 1500, v: 0.18 });
      tone(V, { w: 'p25', f: [147, 294 + k * 98], d, rise: 1, v: 0.11, lp: [700, 1900] });
      gather(V, k, { lo: 250, hi: 1300, air: 0.2 });
      if (k) { boom(V, { t: d * 0.5, f: 88, up: 3, d: 0.18, v: 0.5 }); crack(V, { t: d * 0.5, f: 1600, v: 0.18 }); }
      if (k === 2) boom(V, { t: d * 0.78, f: 96, up: 3, d: 0.16, v: 0.55 });
    },
    launch(V, k) {
      if (k < 2) { whoosh(V, { d: k ? 0.34 : 0.24, lo: 320, hi: 1500, v: 0.6, pk: 0.62 }); if (k) whoosh(V, { t: 0.24, d: 0.3, lo: 360, hi: 1900, v: 0.55, pk: 0.6 }); return; }
      // 大招：冲过去，再三下拳风（每一拳打中的「砰」由特效那边调 impact 0，这里不重复）
      whoosh(V, { d: 0.5, lo: 220, hi: 1300, v: 0.6, pk: 0.7 });
      [0.42, 0.62, 0.82].forEach((t, i) => whoosh(V, { t, d: 0.17, lo: 500, hi: 1900 + i * 250, v: 0.55, pk: 0.6, air: 0 }));
      tone(V, { w: 'sin2', f: [58, 98], d: LA[2], rise: 1, v: 0.22 });
    },
    impact(V, k) {
      const dr = slam(V, k, { f: 96, up: 4.4, b: 0.8, low: 0.62, body: [1500, 340], bv: 0.28, bl: 0.4, crk: [1750, 0.75, 2], cd: 0.04, cq: 1.2, drv: 3, rum: 0.45 });
      noise(V, { f: 820, q: 1.6, d: 0.07, a: 0.001, v: 0.7, to: dr });   // 「啪」贴着肉
      if (k) { boom(V, { t: 0.1, f: 110, up: 4, d: 0.22, v: 0.55, to: dr }); crack(V, { t: 0.1, f: 1600, v: 0.45, d: 0.035 }); }
      if (k === 2) {
        boom(V, { t: 0.24, f: 84, up: 4.6, d: 0.5, v: 0.85, to: dr }); crack(V, { t: 0.24, f: 1500, v: 0.6, d: 0.045, n: 2 });
        rubble(V, { mat: 'dirt', t: 0.3, d: 0.8, v: 0.16 });
        whoosh(V, { t: 0.26, d: 0.6, lo: 240, hi: 700, v: 0.24, pk: 0.12 });
      }
    },
  };
  // 毒：咕嘟咕嘟冒泡 + 嘶；「啵」一滴 / 「嗤——」喷；命中「啪叽」——黏的、湿的，接着滋滋响
  R.poison = {
    charge(V, k) {
      const d = CH[k], n = 4 + k * 3;
      blips(V, { n, gap: d / (n + 0.5), len: 0.085, f: [130, 330], bend: 1.7, w: 'sin2', v: 0.42, grow: 1 });
      noise(V, { f: [2300, 3400], q: 1, d, rise: 1, v: 0.12 });
      tone(V, { w: 'sawtooth', f: [93, 110], d, rise: 1, v: 0.09, lp: 600, vib: [4, 60, 8] });
      if (k === 2) lift(V, d);
      riser(V, k, KEY.poison, DIM, 'triangle', 0.07);
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        tone(V, { w: 'sin2', f: [900, 240], d: 0.17, v: 0.45 });
        blips(V, { t: 0.1, n: 3, gap: 0.07, len: 0.055, f: [200, 380], bend: 1.7, w: 'sin2', v: 0.3 });
        noise(V, { t: 0.02, f: [2000, 3000], q: 0.8, d: 0.3, a: 0.06, v: 0.12 });
        return;
      }
      noise(V, { f: [1300, 2500, 1500], d, a: 0.06, h: 0.4, v: 0.34, q: 0.8, am: [9, 0.6, 14], wide: 0.4 });
      noise(V, { ft: 'lowpass', f: [300, 700, 320], d, a: d * 0.3, v: 0.4, q: 5, lfo: [11, 220] });
      blips(V, { t: 0.05, n: 3 + k * 4, gap: 0.09, len: 0.07, f: [150, 380], bend: 1.6, w: 'sin2', v: 0.3 });
      if (k === 2) tone(V, { w: 'sin2', f: [64, 49], d, a: 0.15, h: 0.3, v: 0.26, vib: [5, 90] });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 72, up: 3, b: 0.3, body: [900, 260], bv: 0.16, rum: 0.5 });
      noise(V, { ft: 'lowpass', f: [3000, 380], d: 0.26 + k * 0.1, a: 0.004, v: 0.55, q: 6, lfo: [27, 700, 12] });   // 「啪叽」
      tone(V, { w: 'sin2', f: [380, 95], d: 0.24 + k * 0.08, v: 0.5, vib: [19, 120] });
      crackle(V, { t: 0.06, d: d * 0.9, rate: 62, f: 3600, q: 0.8, v: 0.2, h: 0.35, fall: 0.7 });   // 滋滋
      blips(V, { t: 0.1, n: 3 + k * 4, gap: 0.095, len: 0.075, f: [140, 400], bend: 1.7, w: 'sin2', v: 0.32, fall: 0.93, pan: -0.3 });
      if (k === 2) blips(V, { t: 0.4, n: 7, gap: 0.14, len: 0.09, f: [100, 240], bend: 1.8, w: 'sin2', v: 0.36, fall: 0.9, pan: 0.4 });
    },
  };
  // 地面：隆隆 + 碎石；「噗」泥巴 / 沙尘 / 地震往上涌；命中最低、最长——整块地在抖，土块哗啦啦
  R.ground = {
    charge(V, k) {
      const d = CH[k];
      noise(V, { kind: 'brown', ft: 'lowpass', f: [160, 460], d, rise: 1, v: 0.75, q: 0.9, am: [8, 0.5, 17] });
      crackle(V, { d, rate: 14 + k * 8, ft: 'lowpass', f: 1200, v: 0.3, rise: 1 });
      if (k) tone(V, { w: 'sin2', f: [48, 78], d, rise: 1, v: 0.4 });
      if (k === 2) rubble(V, { mat: 'dirt', t: 0.5, d: 0.7, v: 0.12 });
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) { whoosh(V, { d: 0.26, lo: 240, hi: 900, v: 0.5, low: 1.2, air: 0.12 }); crackle(V, { t: 0.04, d: 0.28, rate: 46, f: 1800, v: 0.26 }); return; }
      noise(V, { kind: 'brown', ft: 'lowpass', f: [180, 620, 240], d, a: d * 0.5, v: 0.85, am: [11, 0.55, 17], wide: 0.4 });
      crackle(V, { d, rate: 50, f: 1900, v: 0.26, a: d * 0.3, h: 0.3 });
      tone(V, { w: 'sawtooth', f: [42, 60], d, a: d * 0.5, v: 0.14, lp: 260 });
      if (k === 2) { rubble(V, { mat: 'rock', d, v: 0.12, fall: 0.01 }); tone(V, { w: 'sin2', f: [44, 70], d, rise: 1, v: 0.4 }); }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 46, up: 3.2, b: 0.85, low: 1.5, body: [900, 120], bv: 0.4, bl: 1.2, crk: [700, 0.45, 2], cd: 0.05, rum: 1.8, top: 2600 });
      rubble(V, { mat: 'dirt', t: 0.05, d: d * 0.9, v: 0.34, fall: 1.2 });
      noise(V, { t: 0.02, kind: 'brown', ft: 'lowpass', f: [500, 110], d: d * 0.95, a: 0.02, v: 0.55, two: [0.4, 0.4], am: [7, 0.6, 4] });
      if (k) rubble(V, { mat: 'rock', t: 0.12, d: d * 0.75, v: 0.14, f: 0.75 });
    },
  };
  // 飞行：扑扇翅膀；「呼」/ 俯冲的哨音 / 旋风；命中一团空气炸开「嘭」，羽毛和风转着散掉
  R.flying = {
    charge(V, k) {
      const d = CH[k], n = 2 + k * 2;
      for (let i = 0; i < n; i++) noise(V, { t: i * d / n, ft: 'lowpass', f: [1300, 420], d: d / n * 0.95, a: 0.03, v: 0.3 + 0.25 * i / n });
      noise(V, { f: [600, 1900], d, rise: 1, v: 0.18, q: 3 });
      if (k === 2) { noise(V, { f: [900, 2600], d, rise: 1, v: 0.12, q: 5, lfo: [3, 400, 7], wide: 0.6 }); lift(V, d); }
      riser(V, k, KEY.flying, SUS, 'triangle', 0.08);
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) { whoosh(V, { d: 0.3, lo: 500, hi: 1900, v: 0.5, q: 1.4, air: 0.4 }); return; }
      if (k === 1) { noise(V, { f: [2700, 620], d, a: d * 0.35, v: 0.5, q: 6 }); whoosh(V, { t: 0.1, d: 0.46, lo: 420, hi: 1600, v: 0.42 }); return; }
      noise(V, { f: [420, 1700, 620], d, a: d * 0.5, v: 0.5, q: 3, lfo: [3, 420, 6], pan: [-0.6, 0.6] });
      noise(V, { f: [800, 2500, 1000], d, a: d * 0.6, v: 0.34, q: 4, lfo: [4.3, 520, 8], pan: [0.6, -0.6] });
      noise(V, { kind: 'brown', ft: 'lowpass', f: [180, 620, 240], d, a: d * 0.6, v: 0.6 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 98, up: 2.6, b: 0.45, low: 0.8, body: [1300, 500], bv: 0.2, crk: [1250, 0.5, 1], cd: 0.06, rum: 0.5 });
      noise(V, { f: [1700, 480], d: d * 0.8, a: 0.012, v: 0.5, q: 1.6, two: [0.25, 0.4], pan: [-0.5, 0.5] });
      noise(V, { t: 0.05, f: [700, 1500, 380], d: d * 0.9, a: 0.1, v: 0.32 + k * 0.06, q: 4, lfo: [5, 260, 2.5], pan: [0.6, -0.6] });
      noise(V, { t: 0.04, f: [3600, 2400], d: d * 0.55, a: 0.02, v: 0.11, q: 1, am: [26, 0.85, 12] });   // 羽毛
      if (k === 2) noise(V, { t: 0.1, f: [420, 1100, 300], d: d * 0.9, a: 0.25, v: 0.5, q: 5, lfo: [2.2, 200], wide: 0.7 });
    },
  };
  // 心灵：两个差一点点的音「嗡哇嗡哇」往上；梦境波；命中不是「砰」，是整个空间扭一下「嗡哇——」+ 玻璃一样的和声
  R.psychic = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { f: [311, 622 + k * 120], d, rise: 1, v: 0.16, vib: [6, 50, 11], pan: -0.4 });
      tone(V, { f: [316, 633 + k * 124], d, rise: 1, v: 0.16, vib: [6.5, 50, 12], pan: 0.4 });
      if (k) blips(V, { t: 0.15, n: 4 + k * 4, gap: 0.1, len: 0.065, seq: scl(KEY.psychic, WHOLE, 8), w: 'triangle', v: 0.09, grow: 1 });
      if (k === 2) { chord(V, { f: KEY.psychic / 2, iv: [0, 4, 8], d, rise: 1, v: 0.07, w: 'triangle', am: [5, 0.6, 14], spread: 0.7 }); lift(V, d); }
    },
    launch(V, k) {
      const d = LA[k];
      tone(V, { f: [460, 1150, 760], d, a: d * 0.35, h: 0.2, v: 0.2, vib: [11, 80], am: [10, 0.5, 18], pan: [-0.4, 0.4] });
      tone(V, { f: [466, 1166, 770], d, a: d * 0.35, h: 0.2, v: 0.2, vib: [9, 80], pan: [0.4, -0.4] });
      if (k) { tone(V, { w: 'triangle', f: [155, 311, 207], d, a: d * 0.4, v: 0.2 }); blips(V, { t: 0.08, n: 3 + k * 4, gap: 0.085, len: 0.055, seq: scl(KEY.psychic * 2, WHOLE, 8), w: 'triangle', v: 0.07 }); }
      if (k === 2) noise(V, { f: [500, 2400, 800], d, a: d * 0.6, v: 0.14, q: 6, lfo: [7, 400], wide: 0.6 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 70, up: 4, b: 0.4, body: [1100, 300], bv: 0.08, rum: 0.35 });
      tone(V, { w: 'sin2', f: [980, 210], gt: d * 0.5, d: d * 0.75, a: 0.003, v: 0.3, vib: [13, 90, 5], pan: -0.3 });
      tone(V, { w: 'sin2', f: [992, 216], gt: d * 0.5, d: d * 0.75, a: 0.003, v: 0.22, vib: [11, 90, 4], pan: 0.3 });
      modal(V, { t: 0.02, m: 'glass', f: 1245, d: 0.35 + k * 0.2, v: 0.07 });
      if (k) chord(V, { t: 0.05, f: KEY.psychic, iv: [0, 4, 8, 11], d: d * 0.85, a: 0.03, v: 0.06, am: [7, 0.6, 3], w: 'triangle', spread: 0.8 });
      if (k === 2) {
        tone(V, { t: 0.1, f: [140, 60, 120], d: d * 0.85, a: 0.06, v: 0.34, vib: [4, 80] });
        blips(V, { t: 0.25, n: 9, gap: 0.1, len: 0.065, seq: scl(KEY.psychic * 2, WHOLE, 6).reverse(), w: 'sine', v: 0.07, fall: 0.9 });
      }
    },
  };
  // 虫：翅膀嗡嗡；嗡一下咬 / 射丝「咻」/ 一大群；命中「咔」——甲壳一响，接着一群小家伙噼里啪啦
  R.bug = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { w: 'sawtooth', f: [148, 190 + k * 24], d, rise: 1, v: 0.26, lp: [1000, 2200], q: 2, am: [31, 0.85, 44] });
      if (k) tone(V, { w: 'sawtooth', f: [223, 280], d, rise: 1, v: 0.17, lp: 1900, am: [37, 0.85, 52], pan: 0.45 });
      if (k === 2) { tone(V, { w: 'sawtooth', f: [174, 214], d, rise: 1, v: 0.17, lp: 1700, am: [34, 0.85, 47], pan: -0.45 }); lift(V, d); }
      gather(V, 0, { lo: 500, hi: 2400, air: 0.06 });
      riser(V, k, KEY.bug, PENTA, 'p12', 0.06);
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) { tone(V, { w: 'sawtooth', f: [170, 390], d: 0.27, a: 0.02, h: 0.3, v: 0.36, lp: 2100, am: [42, 0.8] }); crack(V, { t: 0.22, f: 3200, v: 0.3, n: 2 }); return; }
      if (k === 1) {
        [0, 0.16, 0.32].forEach((t, i) => tone(V, { t, f: [2500, 480], d: 0.13, a: 0.003, v: 0.26, pan: i * 0.4 - 0.4 }));
        tone(V, { w: 'sawtooth', f: [165, 205], d, a: 0.06, h: 0.3, v: 0.16, lp: 1600, am: [38, 0.85] });
        return;
      }
      [[164, 33, -0.6], [183, 41, 0], [203, 37, 0.6], [244, 46, 0.3]].forEach(([f, r, p]) => tone(V, { w: 'sawtooth', f: [f, f * 1.2, f * 0.96], d, a: d * 0.35, h: 0.3, v: 0.16, lp: 1900, am: [r, 0.85, r * 1.3], pan: p }));
      noise(V, { f: [2600, 4200, 3000], d, a: d * 0.4, v: 0.12, q: 1, am: [44, 0.9] });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 88, up: 3, b: 0.4, low: 0.7, body: [1500, 500], bv: 0.1, crk: [2600, 0.45, 3], rum: 0.4 });
      modal(V, { m: 'wood', f: 1350, d: 0.12, v: 0.3 });   // 甲壳
      [0, 0.055, 0.11].slice(0, k + 1).forEach((t, i) => tone(V, { t, w: 'p25', f: [1300 - i * 120, 420], d: 0.06, a: 0.002, v: 0.2, lp: 3600, pan: i * 0.5 - 0.4 }));
      crackle(V, { t: 0.04, d: d * 0.75, rate: 48, f: 2900, q: 2, v: 0.42, h: 0.3, fall: 1 });
      tone(V, { w: 'sawtooth', t: 0.05, f: [235, 150], d: d * 0.7, a: 0.03, v: 0.12, lp: 1700, am: [41, 0.9, 27], pan: 0.35 });
      if (k === 2) tone(V, { w: 'sawtooth', t: 0.1, f: [186, 120], d: d * 0.75, a: 0.06, v: 0.14, lp: 1500, am: [35, 0.9, 22], pan: -0.45 });
    },
  };
  // 岩石：石头磨石头；碎石弹「啵啵」/ 骨碌骨碌滚 / 巨石压下来；命中硬邦邦的「咚」，石头砸一地、弹几下
  R.rock = {
    charge(V, k) {
      const d = CH[k];
      rubble(V, { mat: 'rock', d, v: 0.15, fall: 0.01, rate: 0.8 + k * 0.4 });
      noise(V, { f: [380, 640], d, rise: 1, v: 0.4, q: 3, am: [13, 0.8, 27] });   // 磨
      if (k) tone(V, { w: 'sawtooth', f: [55, 73], d, rise: 1, v: 0.14, lp: 300 });
      if (k === 2) lift(V, d);
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        modal(V, { m: 'wood', f: 520, d: 0.12, v: 0.34, bend: 0.7 }); modal(V, { t: 0.1, m: 'wood', f: 660, d: 0.1, v: 0.26, bend: 0.7 });
        whoosh(V, { t: 0.02, d: 0.28, lo: 400, hi: 1500, v: 0.32, air: 0.15 });
        return;
      }
      noise(V, { kind: 'brown', ft: 'lowpass', f: [380, 700, 480], d, a: 0.08, h: 0.5, v: 0.9, am: [9, 0.85, 15] });   // 骨碌骨碌
      rubble(V, { mat: 'rock', d, v: 0.15, fall: 0.01, rate: 1.3 });
      if (k === 2) { tone(V, { w: 'triangle', f: [920, 210], d, a: 0.08, h: 0.2, v: 0.12 }); noise(V, { f: [300, 900], d, rise: 1, v: 0.4, q: 1.2 }); tone(V, { w: 'sin2', f: [50, 80], d, rise: 1, v: 0.3 }); }
    },
    impact(V, k) {
      const d = IM[k], dr = slam(V, k, { f: 60, up: 4.2, b: 0.75, body: [1900, 300], bv: 0.34, bl: 0.6, crk: [950, 0.8, 3], cd: 0.035, cq: 1.4, rum: 0.9, top: 3600 });
      modal(V, { m: 'wood', f: [300, 250, 190][k], d: 0.2 + k * 0.1, v: 0.4, to: dr });
      rubble(V, { mat: 'rock', t: 0.05, d: d * 0.9, v: 0.3, fall: 1.5, rate: 1.2 });
      if (k) rubble(V, { mat: 'rock', t: 0.16, d: d * 0.75, v: 0.2, f: 0.55, rate: 0.5, fall: 1 });
      if (k === 2) [0.46, 0.74, 0.94].forEach((t, i) => { boom(V, { t, f: 92 - i * 6, up: 3, d: 0.18, v: 0.4 - i * 0.1 }); crack(V, { t, f: 1100, v: 0.2 - i * 0.05, d: 0.03 }); });   // 大石头弹几下
    },
  };
  // 幽灵：揉音的「呜——」（怪怪的但不吓人）；命中没有「啪」——闷闷地穿过去，呜咽飘散
  R.ghost = {
    charge(V, k) {
      const d = CH[k];
      tone(V, { w: 'triangle', f: [247, 311 + k * 40], d, rise: 1, v: 0.2, vib: [5, 80, 8], pan: -0.35 });
      tone(V, { f: [370, 466 + k * 60], d, rise: 1, v: 0.1, vib: [4.3, 90, 7], pan: 0.35 });
      noise(V, { f: [900, 1900], d, rise: 1, v: 0.16, q: 7, lfo: [3, 350, 6] });
      if (k === 2) { chord(V, { f: KEY.ghost / 2, iv: [0, 3, 6], d, rise: 1, v: 0.09, w: 'triangle', am: [4, 0.6, 9], spread: 0.6 }); lift(V, d); }
    },
    launch(V, k) {
      const d = LA[k];
      tone(V, { f: k ? [280, 620, 330] : [680, 290], d: d * 0.95, a: d * 0.3, h: 0.15, v: 0.26, vib: [7, 100], pan: [-0.4, 0.4] });
      noise(V, { f: [500, 1500, 600], d, a: d * 0.45, v: 0.3, q: 6, lfo: [5, 300], wide: 0.5 });
      if (k) noise(V, { kind: 'brown', ft: 'lowpass', f: [160, 420, 180], d, a: d * 0.5, v: 0.4 });
      if (k === 2) chord(V, { f: KEY.ghost, iv: DIM, d, a: d * 0.5, v: 0.07, w: 'triangle', am: [8, 0.7, 5], spread: 0.8 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 62, up: 2, b: 0.45, body: [700, 200], bv: 0.2, rum: 0.5 });
      noise(V, { ft: 'lowpass', f: [1200, 260], d: 0.4 + k * 0.15, a: 0.018, v: 0.4 });
      tone(V, { f: [620, 170], d: d * 0.85, a: 0.012, v: 0.3, vib: [7, 110, 4], pan: [-0.5, 0.4] });
      noise(V, { t: 0.04, f: [1500, 520], d: d * 0.9, a: 0.07, v: 0.4, q: 8, lfo: [4, 260, 2], pan: [0.5, -0.5] });
      if (k) tone(V, { t: 0.1, f: [930, 250], d: d * 0.8, a: 0.05, v: 0.12, vib: [5, 120, 3], pan: [0.5, -0.2] });
      if (k === 2) chord(V, { t: 0.15, f: KEY.ghost / 2, iv: DIM, d: 1.4, a: 0.2, v: 0.08, w: 'triangle', am: [6, 0.7, 3], spread: 0.8 });
    },
  };
  // 龙：喉咙里的低吼；龙焰「吼——」；命中「轰」+ 张大嘴的一声吼，大招号角一样的空五度
  R.dragon = {
    charge(V, k) {
      const d = CH[k];
      growl(V, { f: [62, 92 + k * 8], d, rise: 1, v: 0.3, lp: 620, rate: 13, rate2: 25, depth: 280, mouth: [[300, 620], [900, 1500]] });
      gather(V, k, { lo: 200, hi: 900, air: 0.12 });
      riser(V, k, KEY.dragon / 2, [0, 7], 'sawtooth', 0.05);
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) {
        whoosh(V, { d: 0.22, lo: 500, hi: 2600, v: 0.4 });
        bell(V, { t: 0.07, f: 1300, ratio: 1.41, idx: 1.6, d: 0.26, v: 0.1 });
        growl(V, { f: [110, 84], d: 0.3, a: 0.02, v: 0.14, lp: 800, rate: 22, depth: 300 });
        return;
      }
      growl(V, { f: k === 2 ? [78, 138, 86] : [92, 124, 98], d, a: 0.07, h: 0.35, v: 0.3, lp: 1100, rate: 22, depth: 420, mouth: [[380, 820, 460], [1000, 1900, 1200]] });
      noise(V, { f: [520, 1100, 340], d, a: d * 0.25, h: 0.2, v: 0.32, q: 0.8, am: [21, 0.5], wide: 0.5 });
      if (k === 2) tone(V, { w: 'sin2', f: [46, 74], d, a: 0.2, h: 0.4, v: 0.32 });
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 52, up: 3.6, b: 0.72, body: [2600, 220], bv: 0.32, crk: [1500, 0.4, 2], low: 1.15 });
      growl(V, { t: 0.015, f: k ? [96, 132, 70] : [104, 78], d: d * 0.82, a: 0.03, v: 0.34, lp: 1000, rate: 24, rate2: 12, depth: 420, mouth: [[420, 900, 380], [1100, 2100, 1000]], two: [0.5, 0.6] });
      if (k) noise(V, { t: 0.03, f: [900, 400], d: d * 0.7, a: 0.05, v: 0.22, q: 0.7, am: [19, 0.6, 10], wide: 0.6 });
      if (k === 2) chord(V, { t: 0.12, f: KEY.dragon / 2, iv: [0, 7, 12], d: 1.3, a: 0.05, v: 0.11, w: 'sawtooth', lp: [1800, 500], spread: 0.6 });
    },
  };
  // 恶：心跳一样的低音；一爪、再一爪；命中先是一道冷的金属刀口，底下整个沉下去
  R.dark = {
    charge(V, k) {
      const d = CH[k], n = k + 2;
      for (let i = 0; i < n; i++) boom(V, { t: d * (1 - Math.pow(1 - i / n, 1.3)), f: 54, up: 2, d: 0.22, v: 0.4 + 0.3 * i / n });   // 越来越快的心跳
      noise(V, { ft: 'lowpass', f: [180, 900], d, rise: 1, v: 0.34, q: 3 });
      tone(V, { w: 'sawtooth', f: [277, 139], d, rise: 1, v: 0.1, lp: [500, 1200] });
      if (k === 2) { tone(V, { w: 'sawtooth', f: [294, 147], d, rise: 1, v: 0.09, lp: 1100, pan: 0.5 }); lift(V, d); }
    },
    launch(V, k) {
      const d = LA[k], cut = (t, p) => {
        whoosh(V, { t, d: 0.2, lo: 900, hi: 3200, v: 0.42, low: 0.3, pk: 0.35, air: 0 });
        bell(V, { t: t + 0.03, f: 1500 + p * 260, ratio: 2.41, idx: 1.4, d: 0.22, v: 0.07, pan: p * 0.5 });
      };
      cut(0, -1);
      if (k) { cut(0.2, 1); noise(V, { ft: 'lowpass', f: [200, 520, 160], d, a: d * 0.4, v: 0.3, q: 3 }); }
      if (k === 2) { cut(0.42, -1); cut(0.6, 1); tone(V, { w: 'sawtooth', f: [196, 62], d, a: 0.1, h: 0.3, v: 0.18, lp: 700 }); tone(V, { w: 'sin2', f: [82, 46], d, a: 0.1, h: 0.4, v: 0.34 }); }
    },
    impact(V, k) {
      const d = IM[k];
      slam(V, k, { f: 44, up: 5.5, b: 0.7, low: 1.5, body: [1200, 160], bv: 0.16, crk: [3000, 0.55, 2], rum: 0.9 });
      bell(V, { f: 1060, ratio: 2.41, idx: 2.6, d: 0.34 + k * 0.15, v: 0.15, pan: -0.35 });
      noise(V, { f: [4200, 1500], q: 1.2, d: 0.14, a: 0.001, v: 0.32 });
      tone(V, { t: 0.02, w: 'sin2', f: [230, 38], gt: d * 0.7, d: d * 0.9, a: 0.01, v: 0.36 });   // 沉下去
      if (k) { bell(V, { t: 0.12, f: 890, ratio: 2.41, idx: 2.6, d: 0.45, v: 0.13, pan: 0.4 }); noise(V, { t: 0.12, f: [4200, 1400], q: 1.2, d: 0.15, a: 0.001, v: 0.28 }); }
      if (k === 2) {
        tone(V, { t: 0.1, w: 'sawtooth', f: [147, 69], d: d * 0.85, a: 0.1, v: 0.13, lp: [900, 260], pan: -0.4 });
        tone(V, { t: 0.1, w: 'sawtooth', f: [156, 73], d: d * 0.85, a: 0.1, v: 0.12, lp: [900, 260], pan: 0.4 });
      }
    },
  };
  // 钢：金属嗡嗡共振；「叮」/ 旋转 / 重物落下；命中「铛——」响很久，火花和铁片叮叮当当
  R.steel = {
    charge(V, k) {
      const d = CH[k];
      modal(V, { m: 'bar', f: 620, d: 0.4, v: 0.16 });
      tone(V, { w: 'p25', f: [156, 233 + k * 50], d, rise: 1, v: 0.15, lp: [800, 2300], am: [12, 0.6, 30] });
      noise(V, { f: [1800, 3400], d, rise: 1, v: 0.16, q: 14, wide: k ? 0.5 : 0 });
      if (k === 2) { modal(V, { t: 0.5, m: 'bar', f: 830, d: 0.5, v: 0.12 }); lift(V, d); }
      riser(V, k, KEY.steel, SUS, 'p12', 0.06);
    },
    launch(V, k) {
      const d = LA[k];
      if (k === 0) { whoosh(V, { d: 0.22, lo: 800, hi: 2700, v: 0.34, low: 0.4 }); modal(V, { t: 0.06, m: 'bar', f: 1180, d: 0.26, v: 0.16 }); return; }
      tone(V, { w: 'p25', f: [196, 466, 330], d, a: d * 0.4, h: 0.3, v: 0.17, lp: 2300, am: [17, 0.85, 29], pan: [-0.4, 0.4] });
      whoosh(V, { d, lo: 500, hi: 2100, v: 0.34 });
      noise(V, { f: [2200, 3900, 2500], d, a: d * 0.5, v: 0.14, q: 12, am: [17, 0.85, 29] });
      if (k === 2) { tone(V, { w: 'triangle', f: [1300, 190], d, a: 0.06, h: 0.2, v: 0.12 }); tone(V, { w: 'sin2', f: [50, 78], d, rise: 1, v: 0.3 }); }
    },
    impact(V, k) {
      const d = IM[k], f = [620, 520, 392][k];
      slam(V, k, { f: 70, up: 4, b: 0.55, body: [2200, 420], bv: 0.16, bl: 0.5, crk: [3100, 0.5, 2], rum: 0.5 });
      modal(V, { m: 'bar', f, d: 0.6 + k * 0.45, v: 0.34, pan: -0.15 });
      modal(V, { t: 0.004, m: 'bar', f: f * 1.007, d: 0.55 + k * 0.4, v: 0.18, pan: 0.2 });   // 差一点点：「铛嗡嗡嗡嗡」
      if (k) rubble(V, { mat: 'metal', t: 0.08, d: d * 0.8, v: 0.22, fall: 1.4 });
      if (k === 2) { modal(V, { t: 0.13, m: 'bar', f: 294, d: 1.4, v: 0.3 }); crackle(V, { t: 0.03, d: 0.7, rate: 52, f: 4200, q: 0.8, v: 0.18, fall: 1.2 }); }
    },
  };

  // 辅助招式（不打人）：这个属性的调往上数几个音 + 它自己的质感，1.1 秒，轻、亮、不重
  const SUP = {
    normal: ['triangle', MAJ, 4, V => noise(V, { f: [800, 2400], d: 0.7, rise: 1, v: 0.1 })],
    fire: ['p25', MAJ, 5, V => { crackle(V, { d: 1, rate: 24, f: 2400, v: 0.3 }); noise(V, { ft: 'lowpass', f: [300, 1100, 300], d: 1, a: 0.5, v: 0.24, am: [14, 0.5] }); }],
    water: ['sine', PENTA, 5, V => blips(V, { t: 0.05, n: 9, gap: 0.1, len: 0.06, f: [350, 950], bend: 1.8, v: 0.2, pan: 0.3 })],
    grass: ['triangle', PENTA, 6, V => noise(V, { f: [2200, 3600, 2600], d: 1.05, a: 0.5, v: 0.17, q: 1, am: [13, 0.8, 8], wide: 0.6 })],
    spark: ['p12', MAJ, 6, V => { zap(V, { d: 0.6, f: 1300, spread: 0.4, rate: 48, v: 0.07, rise: 1 }); crackle(V, { d: 0.9, rate: 30, f: 3400, v: 0.2 }); }],
    ice: ['sine', PENTA, 7, V => { modal(V, { t: 0.45, m: 'glass', f: 1568, d: 0.6, v: 0.08 }); rubble(V, { mat: 'ice', t: 0.1, d: 0.9, v: 0.14, rate: 0.6 }); }],
    fight: ['p25', MAJ, 3, V => { [0, 0.16, 0.32].forEach((t, i) => boom(V, { t, f: 90 + i * 10, up: 3, d: 0.18, v: 0.5 })); whoosh(V, { t: 0.3, d: 0.4, lo: 300, hi: 1300, v: 0.24 }); }],
    poison: ['triangle', DIM, 4, V => { blips(V, { n: 8, gap: 0.12, len: 0.085, f: [140, 340], bend: 1.7, w: 'sin2', v: 0.34 }); noise(V, { f: [2400, 3400], d: 1, a: 0.5, v: 0.08 }); }],
    ground: ['triangle', SUS, 3, V => { noise(V, { kind: 'brown', ft: 'lowpass', f: [200, 480, 200], d: 1.1, a: 0.5, v: 0.8, am: [9, 0.6] }); rubble(V, { mat: 'dirt', d: 1, v: 0.16 }); }],
    flying: ['triangle', SUS, 5, V => { noise(V, { f: [600, 1800, 700], d: 1.1, a: 0.5, v: 0.34, q: 4, lfo: [4, 300], pan: [-0.6, 0.6] }); }],
    psychic: ['sine', WHOLE, 6, V => { tone(V, { f: [311, 466, 415], d: 1.1, a: 0.4, v: 0.16, vib: [7, 60], pan: -0.4 }); tone(V, { f: [316, 473, 421], d: 1.1, a: 0.4, v: 0.16, vib: [6, 60], pan: 0.4 }); }],
    bug: ['p12', PENTA, 5, V => { tone(V, { w: 'sawtooth', f: [170, 220, 190], d: 1, a: 0.3, v: 0.2, lp: 1800, am: [38, 0.85, 46] }); blips(V, { t: 0.2, n: 6, gap: 0.1, len: 0.03, f: [2300, 3300], w: 'triangle', v: 0.1 }); }],
    rock: ['triangle', SUS, 3, V => { rubble(V, { mat: 'rock', d: 0.9, v: 0.22 }); modal(V, { t: 0.5, m: 'wood', f: 230, d: 0.3, v: 0.4 }); boom(V, { t: 0.5, f: 74, d: 0.3, v: 0.4 }); }],
    ghost: ['sine', DIM, 4, V => { tone(V, { f: [247, 370, 294], d: 1.15, a: 0.4, v: 0.2, vib: [5, 100], pan: [-0.5, 0.5] }); noise(V, { f: [900, 1600, 800], d: 1.1, a: 0.5, v: 0.22, q: 7, lfo: [3, 300] }); }],
    dragon: ['sawtooth', [0, 7], 4, V => growl(V, { f: [70, 104, 84], d: 1, a: 0.35, v: 0.3, lp: 800, rate: 17, depth: 300, mouth: [[300, 700, 420], [900, 1600, 1000]] })],
    dark: ['p25', MIN, 4, V => { boom(V, { f: 52, up: 2, d: 0.3, v: 0.5 }); boom(V, { t: 0.3, f: 52, up: 2, d: 0.3, v: 0.5 }); tone(V, { w: 'sawtooth', f: [139, 92], d: 1, a: 0.4, v: 0.14, lp: 800 }); }],
    steel: ['p12', SUS, 4, V => { modal(V, { m: 'bar', f: 932, d: 0.8, v: 0.2 }); modal(V, { t: 0.36, m: 'bar', f: 1245, d: 0.7, v: 0.16 }); tone(V, { w: 'p25', f: [233, 311], d: 0.9, a: 0.4, v: 0.1, lp: 1500, am: [18, 0.6] }); }],
  };
  TYPES.forEach(t => {
    R[t].support = V => {
      const [w, sc, n, tex] = SUP[t], root = KEY[t] * (t === 'dragon' || t === 'dark' ? 0.5 : 1);
      arp(V, { t: 0.06, notes: scl(root, sc, n), step: 0.62 / n, w, v: w === 'sine' ? 0.2 : w === 'triangle' ? 0.17 : 0.1, lp: 3200, tail: 0.55, grow: 1 });
      tex(V);
      chord(V, { t: 0.66, f: root, iv: [sc[0], sc[1 % sc.length], sc[2 % sc.length] || 12, 12].filter((x, i, a) => a.indexOf(x) === i), d: 0.6, a: 0.03, v: 0.06, w: 'triangle', spread: 0.6 });
    };
  });

  // ---------- 不分属性的、对战里别的声音：X[name](V, tier, 变体) ----------
  // 地面的质感（enter / dash / knock / land 用）：擦过去的噪音 [频率, Q]、碎的是什么、硬不硬、沙沙的快慢
  const SURF = {
    grass: { f: 2300, q: 0.9, mat: 'leaf', mv: 0.1, hard: 0.35, am: 19 },
    sand: { f: 3000, q: 0.6, mat: 'dirt', mv: 0.12, hard: 0.15, am: 0 },
    snow: { f: 1500, q: 1.2, mat: 'dirt', mv: 0.06, hard: 0.1, am: 31 },
    rock: { f: 1300, q: 1.4, mat: 'rock', mv: 0.2, hard: 0.9, am: 0 },
    wood: { f: 900, q: 2, mat: 'wood', mv: 0.1, hard: 0.7, am: 0 },
    water: { f: 1500, q: 0.6, mat: '', mv: 0, hard: 0.1, am: 14 },
  };
  const SURF_OF = { grass: 'grass', sand: 'sand', ash: 'sand', snow: 'snow', rock: 'rock', tile: 'rock', wood: 'wood', water: 'water' };
  function splash(V, t, d, v) {
    noise(V, { t, f: [900, 2700, 800], d, a: 0.02, v, q: 0.6, wide: 0.5 });
    blips(V, { t: t + 0.06, n: 5, gap: 0.06, len: 0.04, f: [700, 1900], bend: 0.6, v: v * 0.3 });
  }
  const X = {
    // 大招过场：横幅冲进来「咻——」，停住时（0.22 秒）「锵」+ 这个属性调的和弦 + 低低的「轰」
    cutin(V, k, type) {
      const f = KEY[type] || KEY.normal, low = f > 500 ? f / 2 : f, mi = ['ghost', 'dark', 'poison', 'dragon'].includes(type);
      noise(V, { f: [320, 3600], d: 0.26, rise: 1, v: 0.5, q: 0.9, pan: [-0.8, 0] });
      boom(V, { t: 0.21, f: 50, up: 4, d: 0.8, v: 0.6 });
      chord(V, { t: 0.22, f: low, iv: [0, mi ? 3 : 4, 7, 12, 19], d: 1, a: 0.005, h: 0.12, two: [0.3, 0.4], v: 0.1, w: 'sawtooth', lp: [3600, 900], spread: 0.7 });
      tone(V, { w: 'sawtooth', f: [low / 4, low / 2], d: 0.26, rise: 1, v: 0.14, lp: [300, 2600] });
      crack(V, { t: 0.215, f: 2800, v: 0.45, n: 2 });
      modal(V, { t: 0.22, m: 'bell', f: low * 4, d: 0.8, v: 0.06 });
      noise(V, { t: 0.22, f: [5200, 2800], q: 0.7, d: 0.8, a: 0.004, v: 0.16, two: [0.2, 0.4], wide: 0.7 });
      arp(V, { t: 0.34, notes: scl(low * 2, mi ? MIN : MAJ, 5), step: 0.05, w: 'p12', v: 0.05, tail: 0.3, lp: 3800 });
    },
    // 暴击：亮的一下「铿！」+ 往上窜的星星 + 贴身一记重拍
    crit(V, k) {
      const f = 1047;
      boom(V, { f: 74 - k * 6, up: 4.5, d: 0.3 + k * 0.08, v: 0.6 });
      crack(V, { f: 2600, v: 0.6, n: 3 });
      arp(V, { t: 0.01, notes: [f, f * st(4), f * st(7), f * 2, f * st(16)], step: 0.036, w: 'p25', v: 0.12, tail: 0.36, lp: 4200 });
      modal(V, { t: 0.1, m: 'bell', f: f * 2, d: 0.6, v: 0.09 });
      noise(V, { f: [5000, 2600], q: 0.8, d: 0.3, a: 0.002, v: 0.2, wide: 0.6 });
    },
    // 通用受击：闷的一下
    hit(V, k) {
      const dr = drive(V, 2.6, 0.55, 3600);
      boom(V, { f: 92 - k * 10, up: 3.2, d: 0.22 + k * 0.05, v: 0.7, to: dr });
      crack(V, { f: 1500, v: 0.4 });
      noise(V, { ft: 'lowpass', f: [1700, 300], d: 0.18 + k * 0.04, a: 0.002, v: 0.3, to: dr });
    },
    select(V) {
      tone(V, { w: 'triangle', f: [880, 1320], gt: 0.03, d: 0.09, a: 0.002, v: 0.3 });
      noise(V, { f: 2600, d: 0.014, a: 0.001, v: 0.14 });
    },
    // 跳数字：「嗒」，第几个（v）越后越高
    number(V, k, v) {
      const f = 1175 * st([0, 2, 4, 7, 9][Math.min(4, v || 0)]);
      tone(V, { w: 'triangle', f, d: 0.11 + k * 0.03, a: 0.002, v: 0.3 });
      tone(V, { f: f * 2, d: 0.07, a: 0.002, v: 0.1 });
      crack(V, { f: 1900, v: 0.16 + k * 0.06, d: 0.016 });
    },
    // 场地暗下来：天压下来的一声——往下沉的低音、倒着吸的风、这个属性的小三和弦隐隐在后面
    mood(V, k, type) {
      const f = (KEY[type] || KEY.normal) / 2;
      tone(V, { w: 'sin2', f: [104, 44], gt: 0.9, d: 1.45, a: 0.18, h: 0.15, v: 0.5 });
      noise(V, { f: [2600, 260], q: 1, d: 1.1, a: 0.12, v: 0.3, two: [0.4, 0.4], wide: 0.8 });
      noise(V, { kind: 'brown', ft: 'lowpass', f: [420, 130], d: 1.45, a: 0.25, v: 0.5 });
      chord(V, { f: [f * st(1), f], gt: 0.5, iv: [0, 3, 7], d: 1.4, a: 0.4, v: 0.1, w: 'sawtooth', lp: [900, 300], spread: 0.8, am: [5, 0.4, 3] });
    },
    // 大招攒满了：「噔——叮！」这个属性的和弦亮起来，底下心跳两下
    ready(V, k, type) {
      const f = KEY[type] || KEY.normal;
      arp(V, { notes: scl(f, MAJ, 6), step: 0.05, w: 'p25', v: 0.1, tail: 0.2, lp: 4200, grow: 1 });
      chord(V, { t: 0.3, f, iv: [0, 4, 7, 12], d: 0.85, a: 0.006, v: 0.1, w: 'triangle', spread: 0.7, am: [9, 0.35, 6] });
      modal(V, { t: 0.3, m: 'bell', f: f * 2, d: 0.9, v: 0.08 });
      noise(V, { f: [900, 5200], q: 0.9, d: 0.34, rise: 1, v: 0.2, wide: 0.6 });
      boom(V, { t: 0.3, f: 62, up: 3, d: 0.3, v: 0.5 }); boom(V, { t: 0.52, f: 58, up: 2.4, d: 0.3, v: 0.36 });
    },
    // 出场：一道光落下来「咻——」，落地「咚」，身上的光散开
    enter(V, k, sf) {
      const S = SURF[sf] || SURF.grass, t = 0.24;
      whoosh(V, { d: 0.3, lo: 500, hi: 2600, v: 0.4, pk: 0.75 });
      boom(V, { t, f: 68, up: 3.2, d: 0.42, v: 0.75 });
      crack(V, { t, f: 1300, v: 0.2 + S.hard * 0.3, d: 0.03 });
      if (sf === 'water') splash(V, t, 0.5, 0.5); else noise(V, { t, f: [S.f * 1.3, S.f * 0.5], q: S.q * 0.7, d: 0.4, a: 0.01, v: 0.3, wide: 0.7 });
      arp(V, { t: t + 0.08, notes: scl(659, PENTA, 6), step: 0.05, w: 'triangle', v: 0.08, tail: 0.3 });
    },
    // 冲过去：脚下一蹬 + 身子带起的风
    dash(V, k, sf) {
      const S = SURF[sf] || SURF.grass, d = [0.32, 0.4, 0.52][k];
      boom(V, { f: 104 - k * 10, up: 2.6, d: 0.13, v: 0.34 + k * 0.1 });
      noise(V, { f: [S.f, S.f * 0.7], q: S.q, d: 0.14, a: 0.004, v: 0.22 + S.hard * 0.1 });
      whoosh(V, { t: 0.02, d, lo: 320 - k * 40, hi: 1500 + k * 350, v: 0.5, pk: 0.6 });
      if (k === 2) tone(V, { w: 'sin2', f: [70, 120, 80], d: d * 0.95, a: d * 0.5, v: 0.24 });
    },
    // 刀光：薄薄的一道「唰——」，后面一点金属的余音
    slash(V, k) {
      const d = [0.16, 0.2, 0.28][k];
      noise(V, { f: [1500, 4600, 2400], d, a: d * 0.3, v: 0.5, q: 1.6, pan: [-0.5, 0.5] });
      noise(V, { f: [500, 1600, 600], d: d * 1.1, a: d * 0.35, v: 0.4, q: 1 });
      bell(V, { t: d * 0.3, f: 2100 - k * 250, ratio: 1.73, idx: 0.9, d: 0.2 + k * 0.1, v: 0.07 + k * 0.015 });
      if (k === 2) { noise(V, { t: 0.1, f: [1300, 4000, 2000], d: 0.3, a: 0.1, v: 0.4, q: 1.5, pan: [0.5, -0.5] }); boom(V, { t: 0.08, f: 80, d: 0.25, v: 0.3 }); }
    },
    // 被打飞：身体擦着地滑出去
    knock(V, k, sf) {
      const S = SURF[sf] || SURF.grass, d = [0.34, 0.46, 0.66][k];
      boom(V, { f: 88 - k * 8, up: 2.6, d: 0.2, v: 0.5 });
      if (sf === 'water') splash(V, 0.03, d, 0.5);
      else noise(V, { t: 0.03, f: [S.f, S.f * 0.45], q: S.q, d, a: 0.03, v: 0.46, two: [0.4, 0.5], am: S.am ? [S.am, 0.55, S.am * 0.5] : null });
      noise(V, { t: 0.02, kind: 'brown', ft: 'lowpass', f: [480, 160], d, a: 0.03, v: 0.5, am: [23, 0.6, 9] });
      if (S.mat) rubble(V, { mat: S.mat, t: 0.05, d: d * 1.1, v: S.mv + 0.05 * k });
    },
    // 落地：越重越低、越久
    land(V, k, sf) {
      const S = SURF[sf] || SURF.grass, d = [0.24, 0.4, 0.7][k], dr = drive(V, 1.8 + k * 0.5, 0.55, 3000);
      boom(V, { f: [92, 72, 54][k], up: 2.8, d, v: 0.75, to: dr });
      if (S.hard > 0.3) crack(V, { f: S.mat === 'wood' ? 900 : 1300, v: 0.3 * S.hard + 0.1 * k, d: 0.03, n: k + 1 });
      if (sf === 'water') splash(V, 0.005, d * 1.1, 0.55); else noise(V, { f: [S.f * 1.2, S.f * 0.4], q: S.q * 0.7, d: d * 0.9, a: 0.006, v: 0.34, two: [0.2, 0.4], wide: k ? 0.6 : 0 });
      if (S.mat && k) rubble(V, { mat: S.mat, t: 0.05, d: d * 1.1, v: S.mv + 0.06 * k });
      if (k === 2) noise(V, { t: 0.04, kind: 'brown', ft: 'lowpass', f: [300, 110], d: 0.8, a: 0.03, v: 0.5, am: [8, 0.5] });
    },
    // 碎块：先哗啦一片，再零星几下
    debris(V, k, geo) {
      const d = [0.5, 0.8, 1.2][k];
      rubble(V, { mat: geo, d, v: 0.4, rate: 1 + k * 0.35, fall: 1.5 });
      if (k) rubble(V, { mat: geo, t: 0.07, d: d * 0.9, v: 0.24, f: 0.72, rate: 0.7, fall: 1.1 });
      if (geo === 'rock' || geo === 'wood' || geo === 'dirt') thud(V, { t: 0.02, f: geo === 'wood' ? 230 : 150, d: 0.16, v: 0.2 + k * 0.1, click: 0.2 });
    },
    // 倒下：没劲儿了——音往下垮，身子软软地落地，最后小小的两声
    faint(V) {
      tone(V, { w: 'triangle', f: [523, 466, 311, 196], d: 0.85, a: 0.01, h: 0.3, v: 0.22, vib: [7, 50, 4] });
      tone(V, { f: [262, 233, 156, 98], d: 0.9, a: 0.02, h: 0.3, v: 0.2 });
      boom(V, { t: 0.62, f: 72, up: 2.2, d: 0.4, v: 0.6 });
      noise(V, { t: 0.62, f: [1900, 600], q: 0.6, d: 0.45, a: 0.02, v: 0.26, wide: 0.6 });
      blips(V, { t: 0.95, n: 2, gap: 0.13, len: 0.08, seq: [294, 220], w: 'triangle', v: 0.12 });
    },
    // 最后一击：全场最大的一声。啪 + 轰，停半拍，更低的一记，长长的回声散掉
    ko(V) {
      const dr = drive(V, 3.4, 0.55, 5200);
      crack(V, { f: 2400, v: 0.7, n: 4, d: 0.03 });
      boom(V, { f: 58, up: 5, d: 0.9, v: 0.9, to: dr });
      noise(V, { ft: 'lowpass', f: [5000, 180], d: 0.9, a: 0.002, v: 0.55, two: [0.2, 0.35], to: dr });
      boom(V, { t: 0.2, f: 38, up: 4, d: 1.6, v: 0.9, a: 0.004, to: dr });
      noise(V, { t: 0.12, kind: 'brown', ft: 'lowpass', f: [520, 90], d: 1.9, a: 0.05, v: 0.7, am: [8, 0.45, 4], two: [0.4, 0.4], wide: 0.8 });
      modal(V, { t: 0.02, m: 'bell', f: 262, d: 1.5, v: 0.12 });
      rubble(V, { mat: 'rock', t: 0.15, d: 1.4, v: 0.16 });
      noise(V, { t: 0.05, f: [3800, 900], q: 0.8, d: 1.4, a: 0.02, v: 0.2, two: [0.3, 0.4], wide: 0.8 });
    },
    // 海螺打开：「叮」一声亮，风往里卷
    'catch-open'(V) {
      modal(V, { m: 'bell', f: 1175, d: 0.5, v: 0.14 });
      noise(V, { t: 0.06, f: [420, 3400], q: 2.2, d: 0.7, rise: 1, v: 0.5, pan: [0.6, 0] });
      tone(V, { t: 0.06, f: [330, 1320], d: 0.7, rise: 1, v: 0.2, vib: [9, 60, 20] });
      blips(V, { t: 0.1, n: 10, gap: 0.06, len: 0.04, seq: scl(784, PENTA, 10), w: 'triangle', v: 0.09, grow: 1 });
      boom(V, { t: 0.73, f: 96, up: 2, d: 0.14, v: 0.4 });
    },
    // 一声回声：同一个音，近、远、更远（v 第几声：第二声高一点）
    'catch-wobble'(V, k, v) {
      const f = v ? 740 : 622;
      [[0, 1, 0], [0.2, 0.42, -0.5], [0.4, 0.2, 0.5], [0.6, 0.1, -0.2]].forEach(([t, a, p]) => {
        tone(V, { t, f: [f * 0.92, f], gt: 0.05, d: 0.36, a: 0.012, two: [0.3, 0.4], v: 0.36 * a, pan: p });
        tone(V, { t, w: 'triangle', f: f * 2, d: 0.2, a: 0.006, v: 0.09 * a, pan: p });
      });
      boom(V, { f: 110, up: 1.8, d: 0.16, v: 0.34 });
    },
    // 收服好了：咔嗒一扣，三个音，星星撒开
    'catch-done'(V) {
      modal(V, { m: 'wood', f: 880, d: 0.09, v: 0.3 }); boom(V, { f: 100, up: 2.4, d: 0.16, v: 0.4 });
      [[0.12, 659], [0.26, 784], [0.4, 1047]].forEach(([t, f], i) => {
        tone(V, { t, w: 'triangle', f, d: i === 2 ? 0.95 : 0.3, a: 0.004, two: [0.3, 0.45], v: 0.26 });
        tone(V, { t, f: f * 2, d: 0.25, v: 0.07 });
      });
      chord(V, { t: 0.4, f: 523, iv: [0, 4, 7], d: 0.95, a: 0.01, v: 0.08, w: 'triangle', spread: 0.7 });
      blips(V, { t: 0.46, n: 9, gap: 0.075, len: 0.05, f: [2093, 4186], w: 'sine', v: 0.07, fall: 0.92, pan: 0.3 });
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
  // 在这个 AudioContext 里把配方搭出来：dest 接到哪，t0 什么时候开始，vol 音量（倍数），lite 最多几个节点（0 = 不限，完整的配方）
  function make(c, dest, t0, rng, n, vol, lite) {
    const max = lenOf(n), V = voice(c, dest, t0, rng, vol, max, lite);
    if (own(PI3, n.name) || n.name === 'support') R[n.type][n.name](V, n.k); else X[n.name](V, n.k, n.v);
    // 到点统一淡出（配方写长了也不会「咔」一下断掉）
    const g = V.out.gain, f = Math.min(0.06, max * 0.2);
    g.setValueAtTime(vol, t0 + max - f);
    g.linearRampToValueAtTime(0, t0 + max);
    if (!V.left) cleanup(V);
    return V;
  }
  // 在左边还是右边：返回 [起, 止]。招式的声音 side 是出招的一边（命中、暴击在对面），别的声音 side 就是发生的一边
  function where(n) {
    const s = n.side;
    if (!s) return n.name === 'launch' && lastSide ? [lastSide * 0.4, -lastSide * 0.4] : [0, 0];
    const one = x => [s * x, s * x];
    switch (n.name) {
      case 'charge': return one(0.45);
      case 'launch': return [s * 0.6, -s * 0.6];
      case 'impact': return one(n.k === 2 ? -0.2 : -0.38);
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
      M = master(ctx);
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
    const hot = queue.hot > 0;
    if (hot) queue.hot--;
    const set = []; let secs = 0.02;
    while (queue.length && set.length < (hot ? 2 : 4) && secs < 4) { const n = queue.shift(); set.push({ n, at: secs }); secs += lenOf(n) + 0.04; }
    const oc = newOAC(secs);
    if (!oc) { bakeOff = true; return; }
    baking = true;
    const gap = hot ? 2 : 24, fin = () => { set.forEach(s => queued.delete(s.n.key)); baking = false; if (queue.length) bakeT = setTimeout(pump, queue.hot > 0 ? 0 : 60); };
    let i = 0;
    const next = () => {
      try {
        if (i < set.length) { const s = set[i++]; make(oc, oc.destination, s.at, Math.random, s.n, 1, 0); setTimeout(next, gap); return; }
        const p = oc.startRendering();
        const done = buf => { try { set.forEach(s => keep(s.n.key, buf, s.at, lenOf(s.n))); } catch (e) { warn(e); } fin(); };
        if (p && p.then) p.then(done, e => { warn(e); bakeOff = true; fin(); }); else oc.oncomplete = e => done(e.renderedBuffer);
      } catch (e) { stats.errors++; warn(e); fin(); }
    };
    next();
  }
  // 切下来存好：尾巴上听不见的去掉
  function keep(key, buf, at, len) {
    const sr = buf.sampleRate, a = Math.floor(at * sr), L = buf.getChannelData(0), Q = buf.getChannelData(1);
    let e = Math.min(buf.length, Math.ceil((at + len) * sr));
    while (e > a + 400 && Math.abs(L[e - 1]) < 2e-4 && Math.abs(Q[e - 1]) < 2e-4) e--;
    const b = (ctx || new OAC(1, 1, sr)).createBuffer(2, e - a, sr), f = Math.min(200, e - a);
    [L, Q].forEach((x, ch) => { const y = b.getChannelData(ch); y.set(x.subarray(a, e)); for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f; });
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
      if (p1 !== p0) { const d = (ms || FLY[n.k]) / 1000; p.pan.setValueAtTime(p0, t0 + d * 0.1); p.pan.linearRampToValueAtTime(p1, t0 + d); }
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
    // 从 0.01 秒开始（和实时一样晚一点点开始，曲线类的自动化不会和建节点时的初始值撞在同一时刻）
    const sr = opt.sampleRate || 44100, t0 = 0.01, secs = t0 + Math.max(...list.map(q => q.at + lenOf(q.n))) + (opt.tail == null ? 0.8 : opt.tail);
    const oc = new OAC(2, Math.ceil(secs * sr), sr), m = opt.dry ? null : master(oc);
    const info = list.map(q => {
      const n = q.n, db = opt.gain != null ? +opt.gain : lvl(n), t = t0 + q.at;
      const V = make(oc, opt.dry ? oc.destination : null, t, rng32(hash(n.key + '|' + (opt.seed || 0))), n, Math.pow(10, db / 20), opt.lite ? LITE : 0);
      if (!opt.dry) place(V, n, t, +n.o.ms || 0, m);
      return { key: n.key, name: n.name, type: n.type, phase: n.name, tier: n.k, gain: db, t0: t, sources: V.srcs.length, nodes: V.nodes.length, end: +(V.end - t).toFixed(3), max: V.max };
    });
    return oc.startRendering().then(buf => { buf.stats = many ? info : info[0]; return buf; });
  }

  const api = {
    enabled: !robot && !!AC,
    surface: '',   // 场地（BattleStage 的 surface.name）：dash / knock / land / enter 没给 opts.surface 时用它
    play, render, warm, hush, setVolume, stopAll, unlock, state,
    TYPES, PHASES, CUES, MAXLEN, LEVELS, GEOS,
    _debug: () => ({ ctx, M, live, CACHE, norm, kit: ctx ? kitOf(ctx) : null, make, kitOf, newOAC }),   // 检查工具用
  };
  window.BattleSFX = api;
})();
