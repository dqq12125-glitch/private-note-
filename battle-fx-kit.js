// 回声岛 · 对战特效工具箱（第三版，2026-12-17）：贴图、翻页动画、碎块、光柱、龙卷、刀光、粗光束、法阵、地刺、陨石，
// 再加几样合成好的大场面（爆炸、蓄力、流星雨、巨浪、缠身……）。接口见 tools/battle/BATTLE.md §5，每一样的参数和例子见 tools/FX_SPEC.md §9。
//
// 用法：BattleFX.tools(kit) → { sprite, sprites, flip, … }，战斗核心建 kit 时调一次，把返回的东西并进 kit。
//
// 几条规矩（改之前先看）：
// - 颜色按 hex 原色；每一样都走「深边 → 主色 → 亮色 → 白热芯」的色阶（DEEP / ramp），不是一张图平涂一个颜色——亮的沙滩、亮的天上才看得清；
// - 贴图和翻页动画一种图一个「大盘子」（instancing）：不管调几次 kit.sprite，同一层的全在一次 draw call 里画完。
//   运动全在顶点着色器里按时间算（匀减速、重力、绕圈、往里吸都有式子），JS 只在生出来的那一下写一次数，不是每帧算；
// - 着色器一律 8 位、不写 alpha 通道（alpha 是世界描边的开关）：自定义混合，颜色预乘，alpha 那一路 Zero / One；
// - 网格和材质进自己的池子，到期放回去，不 dispose；几何体共用。显存只在第一次用到时涨；
// - 图没下完、file:// 打开（WebGL 不许用本地图片）时用程序画的同名替身。
(function () {
  'use strict';
  const BFX = window.BattleFX = window.BattleFX || { types: {}, support: {} };
  BFX.warm = BFX.warm || [];

  // ---------- 图：图集一张、翻页动画七张（所有战斗共用，只下一次；贴图对象每个渲染器自己建） ----------
  const BASE = (window.ECHO_BASE || '') + 'assets/fx/', LOCAL = location.protocol === 'file:';
  const FLIPS = ['boom', 'smoke', 'splash', 'dust', 'burst', 'zap', 'frost'];
  const CELLS = ('flame1 flame2 flame3 fireball blast1 blast2 embers puff1 puff2 puff3 dust1 dust2 smokering splash1 splash2 drop wave bubble foam shard1 shard2 crystal flake frost ' +
    'arc1 arc2 arc3 spark orb swirl flare streak star4 star8 halo hit1 hit2 hit3 slash1 slash2 claw crack leaf1 leaf2 petal1 petal2 vine feather wisp1 wisp2 eye void circle1 circle2 circle3 circle4 ' +
    'goo scale ring shadow glow speed chip ripple').split(' ');   // 和 assets/fx/atlas.json 一样的顺序：8 列，从左到右、从上到下（tools/fx-shots.js 核对）
  const CELL = {}; CELLS.forEach((n, i) => { CELL[n] = [i % 8, i >> 3]; });
  // 手画的大图（assets/fx/paint.webp，48 格，自己带颜色；和 paint.json 一样的顺序，tools/fx-shots.js 每次核对）：kit.paint / kit.paints 用
  const PCELLS = ('flame fireball explosion embers smokecol dustlow smokering flare wave waterorb splash spray waterspout icecrystal snowburst iceshards bolt elecorb elecburst arcs tornado windblade gust slash ' +
    'leafswirl vine petals seedorb rockspikes boulder rockburst steelburst darkorb darkflame darkburst wisps holyburst sparkswirl shield poison hitstar hitburst claws cross ringlow crater pillar speedlines').split(' ');
  const PCELL = {}; PCELLS.forEach((n, i) => { PCELL[n] = [i % 8, i >> 3]; });
  const IMG = {};   // 名字 → { img, wait: [回调…], bad }
  // 哪张图按一半解码（qi：0 省电、1 标准、2 精致）：图集只在省电档缩；手绘图集省电、标准档缩；翻页动画里只有爆炸、浓烟两张是 1024 的大图，标准档以下缩，
  // 别的五张发布时就只有 512（哪一档都用一半，tools/battle/bake.js），不再缩。texOf 和 preload 都按它，缓存的名字才对得上
  const halfOf = (name, qi) => (name === 'atlas' ? qi === 0 : name === 'paint' ? qi < 2 : (name === 'boom' || name === 'smoke') && qi < 2);
  // 在后台线程解码（createImageBitmap），不行就退回 <img>；half = 省电档缩一半
  function loadImg(name, half, cb) {
    const key = name + (half ? '@' : ''), I = IMG[key] || (IMG[key] = { img: null, wait: null, bad: LOCAL });
    if (I.img) { cb(I.img); return; }
    if (I.bad) return;
    if (I.wait) { I.wait.push(cb); return; }
    I.wait = [cb];
    const url = BASE + name + '.webp', done = im => { const w = I.wait || []; I.wait = null; if (!im) { I.bad = true; return; } I.img = im; w.forEach(f => { try { f(im); } catch (e) { /* 忽略 */ } }); };
    const byTag = () => {
      const im = new Image(); im.decoding = 'async';
      im.onload = () => {
        if (!half) { done(im); return; }
        try { const c = document.createElement('canvas'); c.width = im.width >> 1; c.height = im.height >> 1; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); done(c); } catch (e) { done(im); }
      };
      im.onerror = () => done(null); im.src = url;
    };
    if (!window.fetch || !window.createImageBitmap) { byTag(); return; }
    const full = name === 'atlas' || name === 'paint' ? 2048 : 1024, o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    if (half) { o.resizeWidth = full >> 1; o.resizeHeight = name === 'paint' ? 768 : full >> 1; o.resizeQuality = 'medium'; }
    fetch(url).then(r => { if (!r.ok) throw new Error('没有这张图'); return r.blob(); }).then(b => createImageBitmap(b, o)).then(done).catch(byTag);
  }

  // ---------- 替身：图没到 / file:// 时用的小图集（每格 64 像素，同样的名字同样的位置） ----------
  // 明暗的规矩和正式的一样：0 最深的边、.5 主色、.75 亮色、1 白；A 透明度
  let STAND = null;
  function standAtlas() {
    if (STAND) return STAND;
    const S = 64, c = document.createElement('canvas'); c.width = c.height = S * 8;
    const g = c.getContext('2d', { willReadFrequently: true });
    let sd = 5; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const gray = v => { const q = Math.round(v * 255); return q + ',' + q + ',' + q; };
    const rad = (x, y, r, st) => { const q = g.createRadialGradient(x, y, 0, x, y, r); st.forEach(([o, v, a]) => q.addColorStop(o, 'rgba(' + gray(v) + ',' + a + ')')); return q; };
    const blob = (x, y, r, v) => { g.fillStyle = 'rgba(' + gray(v) + ',1)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    const poly = (ps, v) => { g.fillStyle = 'rgba(' + gray(v) + ',1)'; g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
    const star = (n, r0, r1, v, jag) => { const ps = []; for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? r0 : r1 * (1 - (jag || 0) * rr()); ps.push([Math.cos(a) * r, Math.sin(a) * r]); } poly(ps, v); };
    const ringL = (r, w, v) => { g.strokeStyle = 'rgba(' + gray(v) + ',1)'; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
    const tear = (k, v) => { g.fillStyle = 'rgba(' + gray(v) + ',1)'; g.beginPath(); g.moveTo(0, -27 * k); g.bezierCurveTo(5 * k, -12 * k, 17 * k, -4 * k, 17 * k, 9 * k); g.arc(0, 9 * k, 17 * k, 0, Math.PI); g.bezierCurveTo(-17 * k, -4 * k, -5 * k, -12 * k, 0, -27 * k); g.fill(); };
    const line = (ps, w, v) => { g.strokeStyle = 'rgba(' + gray(v) + ',1)'; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
    const zig = (a, n, len) => { const ps = [[0, 0]]; for (let i = 1; i <= n; i++) { const r = len * i / n, b = a + (rr() - .5) * .7; ps.push([Math.cos(b) * r, Math.sin(b) * r]); } return ps; };
    const DRAW = {
      flame: () => { tear(1, .25); tear(.8, .5); g.translate(0, 5); tear(.5, .75); g.translate(0, 4); tear(.28, 1); },
      ball: () => { blob(8, 0, 18, .5); poly([[4, -16], [-28, 0], [4, 16]], .4); blob(10, 0, 12, .78); blob(12, 0, 7, 1); },
      blast: () => { star(11, 17, 29, .3, .3); star(9, 13, 23, .55, .3); star(8, 8, 15, .8, .2); blob(0, 0, 7, 1); },
      dots: () => { for (let i = 0; i < 16; i++) blob((rr() - .5) * 54, (rr() - .5) * 54, 1 + rr() * 2.4, .75 + rr() * .25); },
      puff: () => { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 15 * Math.sqrt(1 - i / 9), x = Math.cos(a) * r, y = Math.sin(a) * r, s = 11 + rr() * 5; blob(x, y, s, .28); blob(x - 1, y - 1.4, s * .9, .55); blob(x - 3, y - 4, s * .55, .8); } },
      low: () => { for (let i = 0; i < 9; i++) { const x = (i - 4) * 5.6, y = 10 - rr() * 9, s = 6 + rr() * 5; blob(x, y, s, .3); blob(x - 1, y - 1.4, s * .88, .56); blob(x - 2, y - 3, s * .5, .8); } },
      ring: () => { ringL(23, 4, .6); ringL(23, 1.6, 1); },
      pring: () => { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; blob(Math.cos(a) * 21, Math.sin(a) * 21, 7, .3); blob(Math.cos(a) * 21 - 1, Math.sin(a) * 21 - 2, 5, .7); } },
      splash: () => { for (let i = -3; i <= 3; i++) poly([[i * 5 - 4, 24], [i * 7.4, -6 - 14 * rr()], [i * 5 + 4, 24]], .55 + .2 * rr()); for (let i = 0; i < 8; i++) blob((rr() - .5) * 50, -26 + rr() * 22, 1.6 + rr() * 2, .85); },
      drop: () => { tear(.9, .5); blob(-5, 8, 3.4, 1); },
      wave: () => { g.strokeStyle = 'rgba(' + gray(.5) + ',1)'; g.lineWidth = 12; g.beginPath(); g.arc(0, 2, 20, -2.6, 1.5); g.stroke(); poly([[-28, 18], [24, 8], [20, 28], [-10, 28]], .42); for (let i = 0; i < 8; i++) blob(-22 + i * 5, -14 - Math.sin(i * .5) * 12, 3.4, 1); },
      bubble: () => { g.fillStyle = rad(0, 0, 26, [[0, .7, .06], [.8, .75, .2], [.92, .9, 1], [1, .6, 0]]); g.fillRect(-32, -32, 64, 64); blob(-9, -10, 3.4, 1); },
      foam: () => { for (let i = 0; i < 16; i++) { const x = (rr() - .5) * 38, y = (rr() - .5) * 34, s = 3 + rr() * 5; blob(x, y, s, .45); blob(x - .8, y - .8, s * .8, .92); } },
      shard: () => { poly([[0, -28], [10, 2], [0, 28], [-10, 2]], .35); poly([[0, -28], [-10, 2], [0, 28]], .75); line([[0, -28], [0, 28]], 1.4, 1); },
      crystal: () => { [[-13, 16, -.5], [12, 18, .5], [0, 26, 0]].forEach(([x, h, t]) => { g.save(); g.translate(x, 20); g.rotate(t); poly([[-6, 0], [0, -h * 1.5], [6, 0]], .4); poly([[-6, 0], [0, -h * 1.5], [0, 0]], .78); g.restore(); }); },
      flake: () => { for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); line([[0, 0], [0, -26]], 2.4, .92); line([[-6, -20], [0, -14], [6, -20]], 2, .92); g.restore(); } },
      arc: () => { line(zig(0, 6, 28), 3.4, .6); sd = 99; line(zig(0, 6, 28), 1.6, 1); line(zig(3.3, 6, 28), 2.6, .85); },
      zap: () => { for (let i = 0; i < 7; i++) line(zig(i * .9, 5, 27), 2.2, .92); blob(0, 0, 6, 1); },
      orb: () => { g.fillStyle = rad(0, 0, 30, [[0, 1, 1], [.3, 1, .95], [.5, .8, .5], [1, .5, 0]]); g.fillRect(-32, -32, 64, 64); },
      glow: () => { g.fillStyle = rad(0, 0, 31, [[0, .9, .8], [.4, .6, .35], [1, .5, 0]]); g.fillRect(-32, -32, 64, 64); },
      dark: () => { g.fillStyle = rad(0, 0, 31, [[0, 0, .9], [.5, 0, .55], [1, 0, 0]]); g.fillRect(-32, -32, 64, 64); },
      swirl: () => { for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); g.strokeStyle = 'rgba(' + gray(.65) + ',1)'; g.lineWidth = 4; g.beginPath(); g.arc(13, 0, 13, Math.PI, 5.6); g.stroke(); g.restore(); } blob(0, 0, 5, 1); },
      flare: () => { g.fillStyle = rad(0, 0, 16, [[0, 1, 1], [1, .6, 0]]); g.fillRect(-32, -32, 64, 64); poly([[-30, 0], [0, -2], [30, 0], [0, 2]], .95); poly([[0, -20], [2, 0], [0, 20], [-2, 0]], .95); },
      streak: () => { poly([[-30, 0], [18, -4], [30, 0], [18, 4]], .7); poly([[-14, 0], [20, -2], [29, 0], [20, 2]], 1); },
      star4: () => { star(4, 6, 30, .7); star(4, 4, 20, 1); },
      star8: () => { star(8, 7, 28, .7, .3); star(8, 5, 18, 1); },
      hit: () => { star(10, 8, 30, .5, .5); star(8, 6, 20, .85, .4); blob(0, 0, 6, 1); },
      slash: () => { const ps = []; for (let i = 0; i <= 16; i++) { const a = -2.75 + i / 16 * 2.36; ps.push([Math.cos(a) * 31, 16 + Math.sin(a) * 31]); } for (let i = 16; i >= 0; i--) { const a = -2.75 + i / 16 * 2.36; ps.push([Math.cos(a) * 25, 18 + Math.sin(a) * 25 + Math.sin(i / 16 * Math.PI) * 6]); } poly(ps, .6); line(ps.slice(0, 17), 2.4, 1); },
      slash2: () => { poly([[-31, 0], [0, -4], [31, 0], [0, 4]], .65); poly([[-24, 0], [0, -2], [26, 0], [0, 2]], 1); },
      claw: () => { [-12, 0, 12].forEach(x => { poly([[x - 12, -24], [x + 8, -2], [x + 8, 24], [x + 1, 2]], .65); line([[x - 10, -20], [x + 6, 0], [x + 7, 18]], 1.6, 1); }); },
      crack: () => { for (let i = 0; i < 6; i++) line(zig(i * 1.05, 5, 28), 3, .06); blob(0, 0, 5, .04); },
      leaf: () => { g.fillStyle = 'rgba(' + gray(.5) + ',1)'; g.beginPath(); g.moveTo(0, -28); g.quadraticCurveTo(20, -4, 0, 28); g.quadraticCurveTo(-20, -4, 0, -28); g.fill(); g.fillStyle = 'rgba(' + gray(.72) + ',1)'; g.beginPath(); g.moveTo(0, -28); g.quadraticCurveTo(-20, -4, 0, 28); g.fill(); line([[0, -26], [0, 28]], 1.6, .95); },
      petal: () => { tear(.95, .6); g.translate(-2, 2); tear(.7, .82); },
      vine: () => { g.strokeStyle = 'rgba(' + gray(.45) + ',1)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-10, 30); g.quadraticCurveTo(-12, 0, 4, -10); g.arc(6, -18, 9, 1.8, -2.2, true); g.stroke(); blob(-14, 8, 6, .7); blob(4, 10, 5, .7); },
      wisp: () => { g.rotate(Math.PI); tear(1, .3); tear(.7, .55); tear(.36, .95); },
      eye: () => { poly([[-29, 0], [-10, -11], [10, -11], [29, 0], [10, 11], [-10, 11]], .95); poly([[-25, 0], [-9, -8], [9, -8], [25, 0], [9, 8], [-9, 8]], .4); blob(0, 0, 8, .75); poly([[0, -8], [2.4, 0], [0, 8], [-2.4, 0]], 0); },
      circle: () => { ringL(29, 1.8, .9); ringL(22, 1.4, .85); for (let i = 0; i < 3; i++) { g.save(); g.rotate(i * Math.PI / 3); line([[-22, 0], [11, 19], [11, -19], [-22, 0]], 1.2, .85); g.restore(); } for (let i = 0; i < 12; i++) blob(Math.cos(i * .5236) * 25.5, Math.sin(i * .5236) * 25.5, 1.5, 1); },
      goo: () => { blob(0, 2, 19, .4); blob(0, 0, 16, .56); blob(-12, 16, 5, .5); blob(12, 18, 4, .5); blob(-6, -6, 4, 1); },
      scale: () => { poly([[-16, -24], [16, -24], [22, -8], [12, 18], [0, 28], [-12, 18], [-22, -8]], .4); poly([[-16, -24], [0, -24], [0, 28], [-12, 18], [-22, -8]], .72); },
      speed: () => { for (let i = 0; i < 26; i++) { g.save(); g.rotate(i / 26 * 6.283 + rr() * .1); poly([[-1.4, -30], [1.4, -30], [0, -15 - rr() * 8]], .9); g.restore(); } },
      chip: () => { poly([[-22, 18], [-2, -22], [22, 18]], .34); poly([[-22, 18], [-2, -22], [2, 18]], .76); },
      ripple: () => { ringL(28, 2.4, .85); ringL(19, 2, .75); ringL(11, 1.6, .7); },
    };
    const KIND = { flame1: 'flame', flame2: 'flame', flame3: 'flame', fireball: 'ball', blast1: 'blast', blast2: 'blast', embers: 'dots', puff1: 'puff', puff2: 'puff', puff3: 'puff', dust1: 'low', dust2: 'low', smokering: 'pring', splash1: 'splash', splash2: 'splash', shard1: 'shard', shard2: 'shard', frost: 'flake', arc1: 'arc', arc2: 'zap', arc3: 'ring', spark: 'star8', halo: 'ring', hit1: 'hit', hit2: 'hit', hit3: 'star4', slash1: 'slash', leaf1: 'leaf', leaf2: 'leaf', petal1: 'petal', petal2: 'petal', feather: 'leaf', wisp1: 'wisp', wisp2: 'swirl', void: 'dark', circle1: 'circle', circle2: 'circle', circle3: 'circle', circle4: 'circle', shadow: 'dark' };
    CELLS.forEach((n, i) => {
      g.save(); g.beginPath(); g.rect((i % 8) * S, (i >> 3) * S, S, S); g.clip();
      g.translate((i % 8) * S + S / 2, (i >> 3) * S + S / 2); sd = 11 + i * 37;
      (DRAW[KIND[n] || n] || DRAW.orb)();
      g.restore();
    });
    return STAND = c;
  }
  // 手画大图的替身：借小图集里差不多的形状，按明暗上颜色（深边 → 主色 → 亮色 → 白）
  const PSTAND = 'flame1:f flame1:f blast1:f embers:f puff1:g dust1:g smokering:g orb:y wave:w swirl:w splash1:w splash2:w splash1:w crystal:i flake:i shard1:i arc1:e orb:e arc2:e arc3:e swirl:v slash1:v swirl:v slash1:s leaf1:l vine:l petal1:p leaf2:l crystal:r puff1:r blast1:r star8:s orb:d wisp1:d blast1:d wisp2:d star8:y swirl:p bubble:i goo:t star4:y hit1:f claw:s slash1:s ripple:s crack:r flare:y speed:s'.split(' ').map(q => q.split(':'));
  const PCOL = { f: ['#8a1c06', '#ff6a1a', '#ffd34a'], g: ['#5c5650', '#a39c94', '#e6e0d8'], y: ['#9a6a08', '#ffc53d', '#fff3c0'], w: ['#0f3f8a', '#2f9bf0', '#d8f4ff'], i: ['#1f5c9a', '#6cc6f2', '#e8fbff'], e: ['#8a5a00', '#ffc21a', '#fff8c8'], v: ['#1f6a4a', '#7fd8a8', '#e8fff2'], s: ['#4a5a78', '#c9d8ea', '#ffffff'], l: ['#1c5a1c', '#4fb83a', '#d4f58a'], p: ['#8a2a5a', '#ff86b8', '#ffe0ee'], r: ['#3a2618', '#9a6a42', '#dcb88a'], d: ['#2a0f5a', '#8a4dff', '#f0d8ff'], t: ['#1a5a10', '#5fd02a', '#e2ff9a'] };
  let STANDP = null;
  function standPaint() {
    if (STANDP) return STANDP;
    const A = standAtlas(), S = 64, c = document.createElement('canvas'); c.width = S * 8; c.height = S * 6;
    const g = c.getContext('2d', { willReadFrequently: true }), hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    PSTAND.forEach(([n, k], i) => {
      const q = CELL[n], x = (i % 8) * S, y = (i >> 3) * S, R = PCOL[k].map(hx).concat([[255, 255, 255]]);
      g.drawImage(A, q[0] * S, q[1] * S, S, S, x, y, S, S);
      const d = g.getImageData(x, y, S, S), p = d.data;
      for (let j = 0; j < p.length; j += 4) { if (!p[j + 3]) continue; const v = Math.min(2.999, p[j] / 255 * 3), m = v | 0, f = v - m; for (let e = 0; e < 3; e++) p[j + e] = R[m][e] + (R[m + 1][e] - R[m][e]) * f; }
      g.putImageData(d, x, y);
    });
    return STANDP = c;
  }
  // 翻页动画的替身：6×6 帧，一团圆的长大、散开（A 里 .5 的地方是轮廓，所以用柔和的圆叠起来正好）
  const STANDF = {};
  function standFlip(name) {
    if (STANDF[name]) return STANDF[name];
    const S = 48, c = document.createElement('canvas'); c.width = c.height = S * 6;
    const g = c.getContext('2d', { willReadFrequently: true });
    let sd = 31; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const low = name === 'dust' || name === 'splash', N = 11, bs = []; for (let i = 0; i < N; i++) bs.push([i * 2.4, rr(), rr()]);
    for (let f = 0; f < 36; f++) {
      const T = f / 35, e = 1 - Math.pow(1 - Math.min(1, T * 1.5), 3), ox = (f % 6) * S, oy = Math.floor(f / 6) * S;
      g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip(); g.translate(ox + S / 2, oy + S / 2);
      bs.forEach(([a, r1, r2], i) => {
        const R = (low ? 17 : 12) * e * Math.sqrt((i + .5) / N), x = Math.cos(a) * R, y = low ? 10 - r1 * (name === 'splash' ? 26 * Math.sin(T * 3.1) : 9 * e) : Math.sin(a) * R - T * 4 * (name === 'smoke' ? 1 : .3);
        const s = (6 + r2 * 7) * (.5 + .7 * e) * (1 - Math.max(0, (T - .35 - .3 * r1) / (.7 - .3 * r1)));
        if (s <= .5) return;
        const v = name === 'boom' ? Math.max(.12, 1.1 - T * 1.3 + (r1 - .5) * .3) : name === 'burst' || name === 'zap' ? 1 - R / 20 : .35 + .5 * (1 - i / N), q = Math.round(Math.min(1, v) * 255);
        const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(' + q + ',' + q + ',' + q + ',1)'); gr.addColorStop(.5, 'rgba(' + q + ',' + q + ',' + q + ',.8)'); gr.addColorStop(1, 'rgba(' + q + ',' + q + ',' + q + ',0)');
        g.fillStyle = gr; g.fillRect(x - s, y - s, s * 2, s * 2);
      });
      g.restore();
    }
    return STANDF[name] = c;
  }

  // ---------- 噪声图（128×128，能无缝平铺，所有着色器共用；现算的，不用下载，file:// 也能用） ----------
  // R 云雾（叠 4 层）、G 鼓包（火舌、烟的轮廓）、B 裂纹 / 水光（细胞边）、A 细颗粒。手机上现算 fbm 太贵，查图便宜得多
  const NS = 128, noisePx = new Uint8Array(NS * NS * 4); let noiseRow = 0, NG = null;
  function noiseStep(rows) {
    if (noiseRow >= NS) return true;
    if (!NG) {
      let sd = 77; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647, grid = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = rr(); a.n = n; return a; };
      NG = { f: [4, 8, 16, 32].map(grid), b: [5, 10, 20].map(grid), w: grid(7), w2: grid(7), a: grid(32) };
    }
    const at = (g, u, v) => { const n = g.n, x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const x0 = xi % n, x1 = (xi + 1) % n, y0 = (yi % n) * n, y1 = ((yi + 1) % n) * n; const a = g[y0 + x0], b = g[y0 + x1], c = g[y1 + x0], d = g[y1 + x1]; return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy; };
    const end = Math.min(NS, noiseRow + (rows || NS));
    for (let y = noiseRow; y < end; y++) for (let x = 0; x < NS; x++) {
      const u = x / NS, v = y / NS, i = (y * NS + x) * 4;
      let s = 0, a = .5; for (let k = 0; k < 4; k++) { s += a * at(NG.f[k], u, v); a *= .5; }
      let b = 0; a = .55; for (let k = 0; k < 3; k++) { b += a * (1 - Math.abs(at(NG.b[k], u, v) * 2 - 1)); a *= .45; }
      const cx = u * 7, cy = v * 7, ix = Math.floor(cx), iy = Math.floor(cy); let d1 = 9, d2 = 9;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const gx = (ix + ox + 7) % 7, gy = (iy + oy + 7) % 7, q = gy * 7 + gx, dx = ix + ox + .15 + .7 * NG.w[q] - cx, dy = iy + oy + .15 + .7 * NG.w2[q] - cy, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      noisePx[i] = Math.max(0, Math.min(255, (s * 1.75 - .33) * 255)); noisePx[i + 1] = Math.max(0, Math.min(255, (b * 1.25 - .12) * 255));
      noisePx[i + 2] = Math.max(0, Math.min(255, (d2 - d1) * 330)); noisePx[i + 3] = at(NG.a, u, v) * 255;
    }
    noiseRow = end;
    if (noiseRow >= NS) NG = null;
    return noiseRow >= NS;
  }

  // ---------- 着色器：公用的一段 ----------
  // 输出：颜色 × a 加上去，背景 × (1 − a × cover)。cover = 0 纯叠加，1 盖住（和 FX_SPEC §3.1 一样）
  const GL_OUT = `
void fxOut(vec3 c, float a, float cv) {
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
  a = clamp(a, 0., 1.);
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * cv);
}
// 同一个颜色的深边：压暗的同时更浓、往冷 / 往红偏（线性空间里做幂，橙 → 深红、青 → 深蓝、黄 → 褐）
vec3 deep(vec3 c) { return pow(max(c, vec3(0.)), vec3(1.7)) * .42 + vec3(.004, .002, .012); }
float bd(float e, float x, float w) { return smoothstep(e - w, e + w, x); }
`;
  // 网格类特效共用的输入：uT 生出来以后几秒、uK 0–1、uC 主色、uC2 亮色、uH 白热芯、uOp、uCv、uS 随机数、uP / uQ 各自的参数、uN 噪声图、uF / uE 两个点（光束的两头……）、uA 环境光
  const GL_IN = `
uniform float uT; uniform float uK; uniform float uOp; uniform float uCv; uniform float uS;
uniform vec3 uC; uniform vec3 uC2; uniform vec3 uH; uniform vec4 uP; uniform vec4 uQ; uniform sampler2D uN;
uniform vec3 uF; uniform vec3 uE; uniform vec3 uA;
`;

  // ---------- 贴图 / 翻页动画的大盘子：一个实例 36 个数（两个 mat4 + 一个 vec4） ----------
  //   aA[0] = 位置、几秒时生出来   aA[1] = 速度、寿命   aA[2] = 大小、最后是几倍、角度、自转   aA[3] = 重力、阻力、淡入到几成寿命、从几成寿命开始淡出
  //   aB[0] = 主色、cover（+2 = 受环境光）   aB[1] = 亮色、不透明度   aB[2] = 图集的列、行、拉长、摆法   aB[3] = 往镜头挪、白热芯、锚点、宽高比
  //   aC = 啃掉的程度、地面高度（贴地软边，-99 = 不要）、随机数、翻页的种类
  // 摆法：0 面向镜头、1 平铺在地上、2 顺着飞的方向拉长、3 绕着位置转圈、4 往位置吸过来（3 和 4 的速度那三格 = 半径、起始角、往上 / 起始高度）、5 = 4 + 顺着方向拉长
  const SPR_VS = `
attribute mat4 aA; attribute mat4 aB; attribute vec4 aC;
uniform float uT; uniform vec4 uG;
varying vec2 vUv; varying vec2 vUv2; varying vec2 vP; varying vec4 vC; varying vec4 vC2; varying vec4 vQ; varying vec3 vR;
vec3 posAt(float t, float k) {
  vec3 P = aA[0].xyz, v = aA[1].xyz; float g = aA[3].x, dr = aA[3].y, md = aB[2].w;
  if (md > 2.5) {
    float e = md > 3.5 ? 1. - k * k : mix(1., dr, 1. - (1. - k) * (1. - k)), an = v.y + g * t;
    return P + vec3(cos(an) * v.x * e, md > 3.5 ? v.z * e : v.z * t, sin(an) * v.x * e);
  }
  if (dr > .01) { float ex = exp(-dr * t); vec3 q = vec3(0., g / dr, 0.); return P + (v - q) * (1. - ex) / dr + q * t; }
  return P + v * t + vec3(0., .5 * g * t * t, 0.);
}
void main() {
  float t = uT - aA[0].w, life = aA[1].w, k = t / life;
  vUv = vUv2 = vP = vec2(0.); vC = vC2 = vQ = vec4(0.); vR = vec3(0.);
  if (t < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float md = aB[2].w, k1 = 1. - (1. - k) * (1. - k);
  vec3 P = posAt(t, k);
  float s = aA[2].x * mix(1., aA[2].y, k1), rot = aA[2].z + aA[2].w * t;
  vec2 q = position.xy + vec2(0., aB[3].z); vec2 sz = vec2(s * aB[3].w, s);
  vec3 toCam = normalize(cameraPosition - P), rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), W;
  if (md > .5 && md < 1.5) {   // 平铺
    float c = cos(rot), n = sin(rot); q *= sz;
    W = P + vec3(c * q.x - n * q.y, 0., -n * q.x - c * q.y);
  } else if (md > 1.5 && md < 2.5 || md > 4.5) {   // 顺着飞的方向
    float d = .012; vec3 dv = posAt(t + d, min(1., (t + d) / life)) - posAt(max(0., t - d), max(0., (t - d) / life)); float sp = length(dv) / (2. * d);
    vec3 ax = sp > .001 ? normalize(dv) : rt, sd = cross(ax, toCam); float sl = length(sd); sd = sl > .001 ? sd / sl : up;
    W = P + ax * (q.x - .42) * s * (1. + abs(aB[2].z) * sp) + sd * q.y * s * aB[3].w;
  } else {
    float c = cos(rot), n = sin(rot); q *= sz; q = vec2(c * q.x - n * q.y, n * q.x + c * q.y);
    W = P + rt * q.x + up * q.y;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.);
  // 往镜头挪：只挪深浅，画面上的位置和大小不变（不然一挪就变大）
  float ps = aB[3].x; if (ps > 50.) { ps -= 100.; ps = mix(ps, -max(1., ps * 1.2), smoothstep(.34, .46, k)); }   // +100：先盖在怪兽前面，四成寿命以后退到它身后（挨打的从火里露出来）
  if (ps != 0.) { vec4 z = projectionMatrix * viewMatrix * vec4(W + toCam * ps, 1.); gl_Position.z = z.z / max(z.w, .01) * gl_Position.w; }
  if (md > .5 && md < 1.5) gl_Position.z -= .0012 * gl_Position.w;   // 贴地的往前一点点：不和地面打架
  vec2 u = aB[2].z < 0. && (md > 1.5 && md < 2.5 || md > 4.5) ? vec2(uv.y, uv.x) : vec2(uv.x, 1. - uv.y);   // 拉长是负数 = 竖着画的图（火苗、水滴、冰锥）：底朝前
  vP = position.xy;
  if (uG.z > 0.) {   // 翻页：现在这一帧和下一帧
    float F = k * (uG.z - 1.), f0 = floor(F), f1 = min(uG.z - 1., f0 + 1.);
    vUv = (vec2(mod(f0, uG.x), floor(f0 / uG.x)) + u) / uG.xy; vUv2 = (vec2(mod(f1, uG.x), floor(f1 / uG.x)) + u) / uG.xy;
    vR.x = uG.w > .5 ? 0. : F - f0;
  } else vUv = (aB[2].xy + u) / uG.xy;
  float fi = aA[3].z, fo = aA[3].w, op = aB[1].w * (fi > 0. ? min(1., k / fi) : 1.) * (1. - smoothstep(fo, 1., k));
  vC = aB[0]; vC2 = vec4(aB[1].xyz, op);
  vQ = vec4(aB[3].y * (1. - k * .5), aC.x * smoothstep(min(.95, fo * .8), 1., k), aC.z, aC.y > -90. ? (W.y - aC.y + .02 * s) / (.14 * s) : 9.);   // 贴地软边：线性插值，到片元里再夹
  vR.y = k; vR.z = aC.w;
}`;
  const SPR_HEAD = `
uniform sampler2D uTex; uniform sampler2D uN; uniform vec3 uA;
varying vec2 vUv; varying vec2 vUv2; varying vec2 vP; varying vec4 vC; varying vec4 vC2; varying vec4 vQ; varying vec3 vR;
`;
  // 贴图：图里的明暗 0 深边 / .5 主色 / .75 亮色 / 1 白，在这里换成颜色；带颜色的像素不染
  const SPR_FS = SPR_HEAD + GL_OUT + `
void main() {
  vec4 t = texture2D(uTex, vUv); float L = t.r, a = t.a;
  if (a * vC2.a < .004) discard;
  float lit = step(1.5, vC.a), cv = vC.a - lit * 2.;
  vec3 c1 = vC.rgb, c2 = vC2.rgb, d = deep(c1);
  L *= mix(.5 + .5 * smoothstep(.04, .62, a), 1., lit);   // 会发光的：越往外越浓，白的只留在芯里（亮的沙地、天上也看得出颜色）
  d = mix(d, c1 * vec3(.52, .47, .55), lit * .75);
  vec3 c = mix(d, c1, smoothstep(.2, .46, L)); c = mix(c, c2, smoothstep(.54, .74, L)); c = mix(c, mix(c2, vec3(1.), .9), smoothstep(.8, .97, L) * vQ.x);
  float sat = max(abs(t.r - t.g), abs(t.g - t.b)); c = mix(c, t.rgb * t.rgb, step(.12, sat));
  c *= mix(vec3(1.), uA, lit);
  if (vQ.y > 0.) { float n = texture2D(uN, vP * .9 + vQ.z).g * .75 + .25 * L, e = vQ.y * 1.15; a *= smoothstep(e - .12, e, n + .02); }
  fxOut(c, a * vC2.a * clamp(vQ.w, 0., 1.), cv);
}`;
  // 手画的图：本来就有颜色，直接用；给了 col 就照着明暗重新上色（vR.z = 换掉几成），白芯留着。mip 往清楚的那一级偏半级：放大了也不糊
  const PAINT_FS = SPR_HEAD + GL_OUT + `
void main() {
  vec4 t = texture2D(uTex, vUv, -.6); float a = t.a;
  if (a * vC2.a < .004) discard;
  float lit = step(1.5, vC.a), cv = vC.a - lit * 2.;
  vec3 c = t.rgb * (t.rgb * (t.rgb * .3053 + .6822) + .0125); float L = sqrt(dot(c, vec3(.2126, .7152, .0722)));
  if (vR.z > .001) {
    vec3 q = mix(deep(vC.rgb) * 1.3, vC.rgb, smoothstep(.1, .46, L)); q = mix(q, vC2.rgb, smoothstep(.46, .74, L)); q = mix(q, vec3(1.), smoothstep(.78, .99, L) * vQ.x);
    c = mix(c, q, vR.z);
  }
  c *= mix(vec3(1.), uA, lit);
  if (vQ.y > 0.) { float n = texture2D(uN, vP * .9 + vQ.z).g * .7 + .3 * L, e = vQ.y * 1.15, ed = smoothstep(e - .12, e, n + .02); a *= ed; }
  fxOut(c, a * vC2.a * clamp(vQ.w, 0., 1.), cv);
}`;
  // 翻页动画：A 是「离轮廓多远」（.5 正好在线上），两帧先混再切，边缘干脆、不重影；抬高门槛 = 被啃掉
  const FLIP_FS = SPR_HEAD + GL_OUT + `
void main() {
  vec4 t0 = texture2D(uTex, vUv), t1 = texture2D(uTex, vUv2), t = mix(t0, t1, vR.x); float L = t.r, A = t.a;
  float nz = texture2D(uN, vP * 1.1 + vQ.z).g, th = .5 + vQ.y * .42 * (.35 + 1.2 * nz) + (1. - clamp(vQ.w - nz * .6, 0., 1.)) * .55, w = clamp(fwidth(A) * .8, .012, .25), a = smoothstep(th - w, th + w, A);
  if (a * vC2.a < .004) discard;
  float lit = step(1.5, vC.a), cv = vC.a - lit * 2., kd = vR.z;
  vec3 c1 = vC.rgb, c2 = vC2.rgb, d = deep(c1), wh = mix(c2, vec3(1.), .88), c;
  float bw = clamp(fwidth(L) * .9, .012, .09), rim = smoothstep(th + .02, th + .13, A);
  if (kd < .5) {   // 爆炸：下面一截是烟，上面一截是火
    vec3 sk = mix(vec3(.075, .048, .062), vec3(.27, .2, .19), bd(.15, L, bw)); sk = mix(sk, sk * .5 + d * .6, .45) * uA;
    float Lr = L - (1. - smoothstep(th + .03, th + .2, A)) * .3 * step(.4, L) - (1. - texture2D(uN, vP * .8 + vQ.z * 3.).g) * .3 * smoothstep(.02, .1, vR.y) * step(.6, L); bw = max(bw, .02);   // 火球贴着轮廓的一圈往下压一档：白芯外面总有黄、橙两道边
    c = mix(sk, d * 1.7 + c1 * .16, bd(.345, L, .012)); c = mix(c, c1, bd(.48, Lr, bw)); c = mix(c, c2, bd(.67, Lr, bw)); c = mix(c, wh, bd(.88, Lr, bw));
  } else if (kd < 1.5) {   // 烟、土：三档明暗，暗面偏冷
    vec3 sh = c1 * vec3(.55, .49, .56);
    c = mix(sh, c1, bd(.34, L, bw * 1.6)); c = mix(c, c2, bd(.6, L, bw * 1.6));
    c = mix(c * .62, c, .35 + .65 * rim) * mix(vec3(1.), uA, lit);
  } else if (kd < 2.5) {   // 水、冰：深边、主色、亮色、高光
    c = mix(d * 1.2, c1, bd(.3, L, bw)); c = mix(c, c2, bd(.56, L, bw)); c = mix(c, wh, bd(.79, L, bw));
    c = mix(mix(d, c1, .25), c, .25 + .75 * rim);
  } else {   // 能量、电
    L -= (1. - smoothstep(th + .02, th + .16, A)) * .34; bw = max(bw, .02);
    c = mix(d * 1.6, c1, bd(.26, L, bw)); c = mix(c, c2, bd(.56, L, bw)); c = mix(c, vec3(1.), bd(.83, L, bw) * .95);
  }
  fxOut(c, a * vC2.a, cv);
}`;

  // 每样贴图的默认：layer 画在哪一层（back 烟和实物 / main / top 星光）、cv 盖住背景多少、lit 受环境光、hot 白热芯、w 宽高比
  const DEF = {}, def = (names, o) => names.split(' ').forEach(n => { DEF[n] = o; });
  def('puff1 puff2 puff3 dust1 dust2 smokering', { layer: 'back', cv: 1, lit: 1, hot: 0, erode: .9 });
  def('leaf1 leaf2 petal1 petal2 feather vine chip scale', { layer: 'back', cv: 1, lit: 1, hot: .6 });
  def('foam goo', { layer: 'back', cv: 1, hot: 1 });
  def('crack shadow', { layer: 'back', cv: 1, hot: 0, col: '#3a271c', col2: '#8a6a50' });
  def('flame1 flame2 flame3 fireball blast1 blast2 wisp1 wisp2 void eye', { layer: 'main', cv: .92, hot: 1, erode: .8 });
  def('splash1 splash2 drop wave bubble shard1 shard2 crystal', { layer: 'main', cv: .9, hot: 1 });
  def('flake frost arc1 arc2 arc3 swirl circle1 circle2 circle3 circle4 ring ripple slash1 slash2 claw', { layer: 'main', cv: .72, hot: 1 });
  def('star4 star8 hit1 hit2 hit3 spark flare streak halo speed embers', { layer: 'top', cv: .6, hot: 1 });
  def('orb glow', { layer: 'top', cv: .25, hot: 1 });
  // 手画的：l 在哪一层（pback 实物和烟、paint 主要的、ptop 星光）、cv、lit 受环境光、b 底边落在 at（数 = 底边在格子多高，从 paint.json 的外框来）、erode 收尾时从薄处烂掉
  const PD = {}, pdef = (names, o) => names.split(' ').forEach(n => { const q = n.split('='); PD[q[0]] = Object.assign({ b: q[1] ? +q[1] : 0 }, o); });
  pdef('smokecol=.476 dustlow=.175 smokering rockspikes=.426 boulder rockburst', { l: 'pback', cv: 1, lit: 1, erode: .9 });
  pdef('crater vine=.472', { l: 'pback', cv: 1, erode: .6 });
  pdef('flame=.476 fireball explosion wave=.468 waterorb splash=.367 spray waterspout=.476 icecrystal=.476 snowburst iceshards tornado=.476 windblade gust slash leafswirl petals seedorb darkflame=.476 wisps poison=.465 claws cross', { l: 'paint', cv: .96, erode: .7 });
  pdef('hitburst', { l: 'paint', cv: .96, erode: .5 });
  pdef('bolt=.476 elecorb elecburst arcs steelburst darkorb darkburst shield pillar=.476', { l: 'paint', cv: .8, erode: .4 });
  pdef('flare embers holyburst sparkswirl hitstar ringlow speedlines', { l: 'ptop', cv: .6, erode: .4 });
  // 竖着画的图（底朝前飞）
  const UPR = {}; 'flame1 flame2 flame3 shard1 shard2 crystal drop leaf1 leaf2 petal1 petal2 feather wisp1 scale chip'.split(' ').forEach(n => { UPR[n] = 1; });
  // 翻页：kd 上色办法、layer 排在第几、cv、life 默认几秒、col / col2 默认颜色、ay 底边在格子多高（贴地的让底边落在 at）、hold 不混帧
  const FDEF = {
    boom: { kd: 0, ro: 3, cv: 1, life: .95, col: '#ff6a1a', col2: '#ffd34a', ay: 0 },
    smoke: { kd: 1, ro: 1.2, cv: 1, lit: 1, life: 1.5, col: '#b9aeb0', col2: '#efe8e2', ay: .28 },
    dust: { kd: 1, ro: 1, cv: 1, lit: 1, life: .9, col: '#cdb893', col2: '#f3e7cb', ay: .24 },
    splash: { kd: 2, ro: 2, cv: .95, life: .9, col: '#2f9bf0', col2: '#a9e6ff', ay: .34 },
    frost: { kd: 2, ro: 2.1, cv: 1, life: 1.1, col: '#4fb4f5', col2: '#c4f1ff', ay: .1 },
    burst: { kd: 3, ro: 3.2, cv: .85, life: .5, col: '#6a7bff', col2: '#cfe0ff', ay: 0 },
    zap: { kd: 3, ro: 3.4, cv: .8, life: .55, col: '#ffc21a', col2: '#fff3a8', ay: 0, hold: 1 },
  };

  // ---------- 网格类特效：几何体（共用）+ 着色器。一样特效 = 一个网格 = 一次 draw call，里面几层靠顶点上的 aL 分 ----------
  // 搭几何体的小工具：rows × cols 的面片，f(u, v) 返回 [x, y, z]，可以拼好几层
  function sheets(T3, list) {
    const pos = [], nor = [], uv = [], lay = [], idx = []; let base = 0;
    list.forEach(s => {
      const C = s.c, R = s.r;
      for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) {
        const u = i / C, v = j / R, p = s.f(u, v), n = s.n ? s.n(u, v) : [0, 1, 0];
        pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); uv.push(u, v); lay.push(s.l);
      }
      for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const a = base + j * (C + 1) + i, b = a + 1, c = a + C + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      base += (C + 1) * (R + 1);
    });
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setAttribute('aL', new T3.Float32BufferAttribute(lay, 1)); g.setIndex(idx);
    return g;
  }
  const TAU = Math.PI * 2;
  const tubeSheet = (l, c, r) => ({ l, c, r, f: (u, v) => [Math.cos(u * TAU), v, Math.sin(u * TAU)], n: u => [Math.cos(u * TAU), 0, Math.sin(u * TAU)] });
  const quadSheet = l => ({ l, c: 1, r: 1, f: (u, v) => [u - .5, v - .5, 0] });
  const VS_STD = `
varying vec3 vN; varying vec3 vV; varying vec3 vO; varying vec2 vU;
void main() { vO = position; vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FS_STD = 'varying vec3 vN; varying vec3 vV; varying vec3 vO; varying vec2 vU;';

  const KIND = {
    // ---- 球壳：一圈亮边 + 噪声啃出来的洞，边上烧着 ---- uP = 噪声强弱、噪声疏密、里面的底色、从几成开始溶解
    shell: {
      ro: 2.2, geo: T3 => new T3.SphereGeometry(1, 40, 26), vs: GL_IN + VS_STD,
      fs: GL_IN + FS_STD + GL_OUT + `
void main() {
  float f = 1. - abs(dot(normalize(vN), normalize(vV)));
  vec2 q = vec2(vO.x + vO.z * .7, vO.y - vO.z * .35) * uP.y;
  float m = texture2D(uN, q * .42 + vec2(uT * .16 + uS, -uT * .42)).g * .62 + texture2D(uN, q * .95 - vec2(uT * .25, uS)).r * .38;
  float e = f + (m - .5) * uP.x * .75;
  float b1 = bd(.46, e, .03), b2 = bd(.7, e, .022), b3 = bd(.9, e, .02);
  float th = mix(-.2, 1.25, smoothstep(uP.w, 1., uK)), d = m + f * .28, dis = smoothstep(th - .02, th + .02, d), burn = (1. - smoothstep(th + .05, th + .1, d)) * step(0., th);
  vec3 c = mix(deep(uC) * 1.4, uC, b1); c = mix(c, uC2, max(b2, burn)); c = mix(c, uH, max(b3, burn * .5));
  float a = (uP.z + (1. - uP.z) * (b1 * .34 + b2 * .33 + b3 * .33) + burn * .3) * dis;
  fxOut(c, a * uOp, uCv);
}`,
    },
    // ---- 贴地冲击波：半球，底边一圈最亮，往上是一道道气流 ---- uP.x 气流的疏密
    dome: {
      ro: 1.8, side: 2, vs: GL_IN + VS_STD,
      geo: T3 => { const f = (u, v) => [Math.cos(u * TAU) * Math.cos(v * 1.45), Math.sin(v * 1.45), Math.sin(u * TAU) * Math.cos(v * 1.45)]; return sheets(T3, [{ l: 0, c: 56, r: 12, f, n: f }]); },
      fs: GL_IN + FS_STD + GL_OUT + `
void main() {
  float f = 1. - abs(dot(normalize(vN), normalize(vV))), h = vU.y;
  float n = texture2D(uN, vec2(vU.x * 5. * uP.x, h * .5 - uT * .9 + uS)).g * .6 + texture2D(uN, vec2(vU.x * 11. * uP.x + h, h * .35 - uT * 1.5)).g * .4;
  float body = n - h * 1.15 - uK * .35 + .12, b0 = bd(0., body, .02), b1 = bd(.16, body, .02), b2 = bd(.34, body, .02);
  float base = 1. - smoothstep(.008, .04, h), rim = bd(.82, f + (n - .5) * .18, .03) * (1. - uK) * (1. - smoothstep(.55, .95, h) * .4);
  vec3 c = mix(deep(uC) * 1.5, uC, b1); c = mix(c, uC2, max(b2, rim)); c = mix(c, uH, base);
  float a = max(max(b0 * .55 + b1 * .25 + b2 * .2, rim * .6), base) * (gl_FrontFacing ? 1. : .55) * (1. - smoothstep(.55, 1., uK));
  fxOut(c, a * uOp, uCv);
}`,
    },
    // ---- 柱子（光 / 火 / 水）：背面、亮芯、正面三层；火舌往上窜，上口烧成一缕缕 ----
    // uP = 半径、高、自转、上口的烂法；uQ = 长到几成、收窄、底下外张、风格（0 光 1 火 2 水）
    pillar: {
      ro: 2.4, side: 2, geo: T3 => sheets(T3, [tubeSheet(0, 32, 18), tubeSheet(1, 20, 12), tubeSheet(2, 32, 18)]),
      vs: GL_IN + `attribute float aL; varying vec2 vU; varying float vL; varying vec3 vN; varying vec3 vV;
void main() {
  float y = position.y, L = aL, inn = step(.5, L) * step(L, 1.5); vU = uv; vL = L;
  float n = texture2D(uN, vec2(uv.x * 2., y * .7 - uT * 1.1 + uS)).g, n2 = texture2D(uN, vec2(uT * .5 + uS, y * .4 - uT * .6)).r;
  float fl = uQ.z * exp(-y * 8.), prof = mix(1., mix(1.05, .62, y), step(.5, uQ.w) * step(uQ.w, 1.5)) + .22 * y * y * step(1.5, uQ.w);
  float r = uP.x * uQ.y * (prof + fl) * (1. + (n - .5) * .36 * (1. - inn)) * mix(1., .42, inn);
  float a = uv.x * 6.28318 + y * uP.z * .8 + uT * uP.z;
  vec3 p = vec3(cos(a) * r, y * uP.y * uQ.x, sin(a) * r) + vec3(n2 - .5, 0., .5 - n2) * uP.x * .5 * y * step(.5, uQ.w);
  vec4 w = modelMatrix * vec4(p, 1.); vN = vec3(cos(a), 0., sin(a)); vV = normalize(vec3(cameraPosition.x - w.x, 0., cameraPosition.z - w.z));
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
      fs: GL_IN + `varying vec2 vU; varying float vL; varying vec3 vN; varying vec3 vV;` + GL_OUT + `
void main() {
  if (vL < .5 && gl_FrontFacing || vL > 1.5 && !gl_FrontFacing) discard;
  float inn = step(.5, vL) * step(vL, 1.5), fc = abs(dot(normalize(vN), vV)), y = vU.y, sty = uQ.w, hh = uP.y / max(uP.x, .05) * .16;
  float sp = mix(1.5, 2.2, step(.5, sty)), n = texture2D(uN, vec2(vU.x * 3., y * hh - uT * sp * hh * 1.1 + uS)).g, f = texture2D(uN, vec2(vU.x * 7. + y * .5, y * hh * 1.3 - uT * sp * hh * 2. - uS)).g;
  float m = n * .62 + f * .38; if (sty < .5) m = mix(m, texture2D(uN, vec2(vU.x * 9., y * .07 - uT * .5 + uS)).g, .75);
  float er = mix(.2, 1.12, pow(y, mix(1.2, 4., uP.w))) + smoothstep(.45, 0., fc) * mix(.4, .3, inn) + smoothstep(.72, 1., uK) * .9 - inn * (.3 - y * .55 * step(.5, sty));
  float b = m - er + .22, b0 = bd(0., b, .02), b1 = bd(.1, b, .02), b2 = bd(sty > 1.5 ? .4 : .46, b, .02), b3 = bd(.74, b, .03);
  vec3 c = mix(deep(uC) * 1.5, uC, b1); c = mix(c, uC2, b2); c = mix(c, uH, b3 * (sty > .5 && inn < .5 ? .85 : 1.));
  if (inn > .5) { c = mix(uC2, uH, bd(.34, b, .05)); if (sty > .5) b0 *= .85; }
  float a = b0 * mix(.62 + .38 * b2, .92, inn) * (vL < .5 ? .7 : 1.);
  if (sty < .5) {   // 光：边上最浓、中间透（看得见里面的怪兽），一道道竖着的光丝
    float ed = smoothstep(.95, .2, fc), th = bd(.5, m, .05); c = mix(mix(uC, deep(uC) * 2.2, ed * .55 * (1. - th)), uC2, th * .55); c = mix(c, uH, bd(.7, m, .05) * .75); if (inn > .5) c = mix(uC, uC2, th);
    a = (inn > .5 ? .1 + .26 * th : .07 + .72 * ed + .36 * th * mix(.55, 1., ed)) * (vL < .5 ? .75 : 1.) * smoothstep(1., .3, y) * smoothstep(1., .8, uK); a = max(a, (1. - smoothstep(0., .05, y)) * .9 * (1. - inn)) ;
  }
  if (vL > .5) a *= 1. - uF.x * smoothstep(.15, .75, fc) * (inn > .5 ? .95 : .93) * smoothstep(1., .55, y);   // uF.x：前面这层让开多少（中间先开，看得见里面的怪兽；外层以前只让开 .82，挨打的那只还是埋在火里）
  a *= smoothstep(0., .02, y);
  fxOut(c, a * uOp, uCv);
}`,
    },
    // ---- 龙卷：漏斗，一道道绕着转的气流带子，里外四层（远的先画） ---- uP = 上口半径、高、自转、下口是上口的几成；uQ.x 长到几成、uQ.y 散开、uQ.w 受几成环境光
    twister: {
      ro: 2.4, side: 2, geo: T3 => sheets(T3, [tubeSheet(0, 36, 20), tubeSheet(1, 28, 16), tubeSheet(2, 28, 16), tubeSheet(3, 36, 20)]),
      vs: GL_IN + `attribute float aL; varying vec2 vU; varying float vL; varying vec3 vN; varying vec3 vV;
void main() {
  float y = position.y, L = aL, inn = step(.5, L) * step(L, 2.5); vU = uv; vL = L;
  float r = uP.x * mix(uP.w, 1., pow(y, 1.5)) * (1. + .35 * exp(-y * 14.)) * mix(1., .66, inn) * (1. + uQ.y * y);
  r *= 1. + .1 * sin(y * 13. - uT * 9. + uS * 9.);
  float a = uv.x * 6.28318;
  vec2 off = vec2(sin(uT * 3.1 + y * 3.4 + uS * 20.), cos(uT * 2.6 + y * 2.9 + uS * 11.)) * uP.x * .3 * y * (.4 + y);
  vec3 p = vec3(cos(a) * r + off.x, y * uP.y * uQ.x, sin(a) * r + off.y);
  vec4 w = modelMatrix * vec4(p, 1.); vN = vec3(cos(a), -.2, sin(a)); vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
      fs: GL_IN + `varying vec2 vU; varying float vL; varying vec3 vN; varying vec3 vV;` + GL_OUT + `
void main() {
  bool back = vL < 1.5; if (back == gl_FrontFacing) discard;
  float inn = step(.5, vL) * step(vL, 2.5), y = vU.y, fc = abs(dot(normalize(vN), vV)), sp = uT * uP.z * mix(.16, .24, inn);
  float n = texture2D(uN, vec2(vU.x + y * .9 + sp, y * 4.2 - vU.x * 2. - uT * .12 + uS)).r, f = texture2D(uN, vec2(vU.x * 2. + y * 1.4 + sp * 1.7, y * 7.5 - vU.x * 4. + uS * 3.)).g;
  float m = n * .68 + f * .32 - smoothstep(.3, 0., fc) * .1 - smoothstep(.86, 1., y) * .4 - smoothstep(.65, 1., uK) * .8 - uQ.y * .2;
  float b0 = bd(.3, m, .02), b1 = bd(.38, m, .02), b2 = bd(.52, m, .02), b3 = bd(.66, m, .02);
  vec3 c = mix(deep(uC) * 1.2 + uC * .12, uC, b1); c = mix(c, uC2, b2); c = mix(c, uH, b3); c *= (back ? .55 : 1.) * mix(vec3(1.), uA, uQ.w);
  fxOut(c, b0 * mix(.82, .7, inn) * uOp, uCv);
}`,
    },
    // ---- 刀光：一弯月牙从一头抡到另一头，外沿白刃、里面拖丝 ---- uP = 半径、宽、弧长、从哪头（±1）；uF 右、uE 上（斜着的平面）；uQ = 抡到哪、尾巴到哪、往镜头挪、收尾
    slash: {
      ro: 3, side: 2, geo: T3 => sheets(T3, [1, 0, 2].map(l => ({ l, c: 48, r: l ? 1 : 4, f: (u, v) => [u, v, 0] }))),
      vs: GL_IN + `attribute float aL; varying float vL; varying vec2 vU;
void main() {
  vU = uv; vL = aL; float a = (uv.x - .5) * uP.z * uP.w, w = pow(max(0., sin(uv.x * 3.14159)), .75), r = uP.x * (1. - (1. - uv.y) * uP.y * w);
  if (aL > .5) { a = a * (aL < 1.5 ? .78 : .62) + (aL < 1.5 ? -.12 : .16) * uP.w; r = uP.x * (aL < 1.5 ? .66 + .1 * uK : 1.08 + .12 * uK) + (uv.y - .5) * uP.x * (aL < 1.5 ? .09 : .05) * w; }
  vec3 p = uF * sin(a) * r + uE * (cos(a) - .55) * r;
  vec4 W = vec4(modelMatrix[3].xyz + p, 1.); gl_Position = projectionMatrix * viewMatrix * W;
  vec4 z = projectionMatrix * viewMatrix * vec4(W.xyz + normalize(cameraPosition - W.xyz) * uQ.z, 1.); gl_Position.z = z.z / max(z.w, .01) * gl_Position.w;
}`,
      fs: GL_IN + `varying vec2 vU; varying float vL;` + GL_OUT + `
void main() {
  if (vL > .5) { float q = 1. - abs(vU.y * 2. - 1.), on = smoothstep(uQ.x - .05, uQ.x - .12, vU.x) * smoothstep(uQ.y + .05, uQ.y + .3, vU.x); fxOut(mix(uC, uC2, bd(.4, q, .2)), bd(.1, q, .1) * on * (vL < 1.5 ? .55 : .9) * uOp, uCv); return; }
  float x = vU.x, y = vU.y, n = texture2D(uN, vec2(x * .5 - uT * .8 + uS, y * 1.6)).g, f = texture2D(uN, vec2(x * .8 - uT * 1.4, y * 4. + uS)).g;
  float m = n * .6 + f * .4, tail = (x - uQ.y) / .42, lead = smoothstep(uQ.x + .015, uQ.x - .015, x);
  float keep = y * 1.15 + m * .62 - .5 - (1. - clamp(tail, 0., 1.)) * 1.15;
  float b0 = bd(0., keep, .03), b1 = bd(.2, keep, .03), b2 = bd(.52, keep, .03), edge = bd(.86 - .1 * clamp(tail, 0., 1.), y, .02) * step(0., tail), tip = smoothstep(uQ.x - .16, uQ.x, x) * (1. - uQ.w);
  vec3 c = mix(deep(uC) * 1.5, uC, b1); c = mix(c, uC2, max(b2, tip * .8)); c = mix(c, uH, max(edge, tip * b1));
  float a = max(b0 * mix(.4, .95, b1), edge * b0) * lead * step(x, .995) * step(.005, x);
  fxOut(c, a * uOp, uCv);
}`,
    },
    // ---- 粗光束：一条朝着镜头的带子（深边 → 主色 → 亮 → 白芯，边上烧着）+ 绕着往前跑的光圈 + 两头的光斑，一次画完 ----
    // uF / uE 两头；uP = 宽、抖、光圈几个、光圈大小；uQ = 头跑到几成、粗细、尾巴、打在东西上的光斑
    beam2: {
      ro: 3, side: 2, geo: T3 => {
        const L = [quadSheet(8), { l: 0, c: 48, r: 2, f: (u, v) => [u, v * 2 - 1, 0] }];
        for (let i = 0; i < 6; i++) L.push({ l: 1 + i, c: 28, r: 1, f: (u, v) => [Math.cos(u * TAU), v - .5, Math.sin(u * TAU)] });
        L.push(quadSheet(9)); return sheets(T3, L);
      },
      vs: GL_IN + `attribute float aL; varying vec2 vU; varying float vL; varying float vD;
void main() {
  vU = uv; vL = aL; vD = 0.; vec3 ab = uE - uF, W; float len = length(ab); vec3 ax = ab / max(len, .001), mid = (uF + uE) * .5, tc = normalize(cameraPosition - mid), sd = normalize(cross(ax, tc)), up = cross(sd, ax); float w = uP.x * uQ.y;
  if (aL < .5) {
    float u = mix(uQ.z, uQ.x, uv.x); vec3 P = uF + ab * u, t2 = normalize(cameraPosition - P); vec3 s2 = normalize(cross(ax, t2));
    float wob = (sin(u * 9. - uT * 17. + uS * 9.) + .5 * sin(u * 23. + uT * 29.)) * uP.y * w * .5 * sin(3.14159 * min(1., u));
    W = P + s2 * (position.y * w * 1.35 * (.35 + .65 * smoothstep(0., .5, u * len / max(uP.x, .05))) + wob); vU = vec2(u * len, position.y); vD = u;
  } else if (aL < 7.5) {
    float i = aL - 1., pu = fract(i / max(uP.z, 1.) + uT * .9 + uS), on = step(i + .5, uP.z) * step(pu, uQ.x) * step(uQ.z, pu); vD = pu;
    float q = uv.x, an = q * 7.4 + i * 2.1 - uT * 7., r = w * uP.w * (.62 + .25 * sin(q * 3.14159)) * on, pz = clamp(pu + (q - .5) * .34, 0., uQ.x); vD = sin(an);
    W = uF + ab * pz + (sd * cos(an) + up * sin(an)) * r + ax * w * on * position.y * .5 * sin(q * 3.14159); pu = pu * 0.;
  } else {
    float s = (aL < 8.5 ? 1.7 : uQ.w) * w; vec3 P = aL < 8.5 ? mix(uF, uE, uQ.z) : uF + ab * uQ.x; vec3 t2 = normalize(cameraPosition - P), r2 = normalize(cross(vec3(0., 1., 0.), t2)), u2 = cross(t2, r2);
    W = P + t2 * w * 1.1 + (r2 * position.x + u2 * position.y) * s; vU = uv * 2. - 1.;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.);
}`,
      fs: GL_IN + `varying vec2 vU; varying float vL; varying float vD;` + GL_OUT + `
void main() {
  vec3 c; float a;
  if (vL < .5) {
    float d = abs(vU.y), L = vU.x / max(uP.x, .05) * .11, n = texture2D(uN, vec2(L - uT * 2.6, vU.y * .24 + uS)).g, f = texture2D(uN, vec2(L * 2.1 - uT * 4.2, vU.y * .5 - uS)).g, m = n * .6 + f * .4;
    float e = 1. - d + (m - .55) * .62 * smoothstep(.1, .7, d), b0 = bd(.2, e, .02), b1 = bd(.34, e, .02), b2 = bd(.56, e, .025), b3 = bd(.79 + .04 * sin(uT * 40.), e, .03);
    c = mix(deep(uC) * 1.5, uC, b1); c = mix(c, uC2, b2); c = mix(c, uH, b3); a = b0 * mix(.7, 1., b1);
    float st = bd(.72, texture2D(uN, vec2(L * .8 - uT * 5., vU.y * 1.1 + uS * 2.)).g, .03) * b1 * (1. - b3); c = mix(c, uH, st * .7);
  } else if (vL < 7.5) {
    float e = 1. - abs(vU.y * 2. - 1.); c = mix(uC, uC2, bd(.25, e, .06)); c = mix(c, uH, bd(.55, e, .08)); a = bd(0., e, .06) * smoothstep(0., .1, vU.x) * smoothstep(1., .9, vU.x) * smoothstep(-.25, .15, vD);   // 一段段绕着往前钻的光带；转到背面的那半截不画
  } else {
    float r = length(vU), an = atan(vU.y, vU.x), sp = texture2D(uN, vec2(an * .9549, uT * 2.2 + uS)).g, sp2 = texture2D(uN, vec2(an * 2.8648, uT * 3.1 - uS)).g, R = .3 + .88 * pow(sp * .55 + sp2 * .45, 2.2);
    float e = R - r; c = mix(deep(uC) * 1.5, uC, bd(.07, e, .02)); c = mix(c, uC2, bd(.22, e, .025)); c = mix(c, uH, bd(.38, e, .04)); a = bd(0., e, .02) * step(r, 1.);
  }
  fxOut(c, a * uOp, uCv);
}`,
    },
    // ---- 光带：沿着一串点的一条带子（朝着镜头），头尖尾散 ---- 顶点每次现写；uP.x = 宽、uQ = 头、尾
    ribbon: {
      ro: 3, side: 2, own: true, geo: T3 => {
        const N = 41, g = new T3.BufferGeometry(), idx = [], uv = [];
        for (let i = 0; i < N; i++) { uv.push(i / (N - 1), 0, i / (N - 1), 1); if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
        g.setAttribute('position', new T3.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('aT', new T3.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
      },
      vs: GL_IN + `attribute vec3 aT; varying vec2 vU;
void main() { vU = uv; float x = (uv.x - uQ.y) / max(.001, uQ.x - uQ.y), w = uP.x * smoothstep(0., .55, x) * smoothstep(1.02, .9, x); vec3 s = normalize(cross(aT, normalize(cameraPosition - position))); gl_Position = projectionMatrix * viewMatrix * vec4(position + s * (uv.y - .5) * w, 1.); }`,
      fs: GL_IN + `varying vec2 vU;` + GL_OUT + `
void main() {
  float x = (vU.x - uQ.y) / max(.001, uQ.x - uQ.y); if (x < 0. || x > 1.) discard;
  float d = abs(vU.y * 2. - 1.), m = texture2D(uN, vec2(vU.x * 1.6 - uT * 1.3 + uS, vU.y * .5)).g, e = 1. - d + (m - .55) * .5 * (1.2 - x) - (1. - smoothstep(0., .4, x)) * .35;
  float b0 = bd(.14, e, .03), b1 = bd(.3, e, .03), b2 = bd(.6, e, .03), b3 = bd(.84, e, .04);
  vec3 c = mix(deep(uC) * 1.5, uC, b1); c = mix(c, uC2, b2); c = mix(c, uH, b3 * smoothstep(.4, .8, x)); fxOut(c, b0 * mix(.6, 1., b1) * uOp, uCv);
}`,
    },
    // ---- 法阵：贴着地的圆盘（两层图案反着转、从中间画出来）+ 一圈往上飘的光墙 ----
    // 高低每次现写；uP = 外层格子列 行、里层列 行；uQ = 亮出来几成、外层角度、里层角度、光墙高；uE.x = 里层画不画
    circle: {
      ro: 1.4, side: 2, own: true, tex: 'atlas', geo: T3 => {
        const g = sheets(T3, [{ l: 0, c: 16, r: 16, f: (u, v) => [u * 2 - 1, 0, v * 2 - 1] }, { l: 1, c: 48, r: 1, f: (u, v) => [Math.cos(u * TAU) * .97, v, Math.sin(u * TAU) * .97] }]);
        g.setAttribute('aY', new T3.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g;
      },
      vs: GL_IN + `attribute float aL; attribute float aY; varying vec2 vU; varying float vL; varying vec2 vP;
void main() { vL = aL; vU = uv; vP = position.xz; float r = modelMatrix[0][0]; vec3 W = modelMatrix[3].xyz + vec3(position.x * r, aY + .035 + position.y * uQ.w, position.z * r); gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.); if (aL < .5) gl_Position.z -= .0015 * gl_Position.w; }`,
      fs: GL_IN + `uniform sampler2D uTex; varying vec2 vU; varying float vL; varying vec2 vP;` + GL_OUT + `
vec2 cell(vec2 p, float a, float s, vec2 c) { float x = cos(a), y = sin(a); p = vec2(x * p.x - y * p.y, y * p.x + x * p.y) / s; vec2 u = clamp(p * .5 + .5, .004, .996); return (c + u) / 8.; }
void main() {
  vec3 c; float a;
  if (vL > .5) {
    float y = vU.y, n = texture2D(uN, vec2(vU.x * 9., y * .05 - uT * .16 + uS)).g, st = smoothstep(.3, .75, n), m = (1. - y) * (1. - y) * (.2 + .8 * st) * uQ.x; c = mix(uC, uC2, smoothstep(.25, .75, m)); c = mix(c, uH, (1. - smoothstep(.02, .07, y)) * .9); a = max(m * .8, 1. - smoothstep(.03, .08, y));   // 一圈往上散的光丝，脚下一道亮边
  } else {
    float r = length(vP), op = uQ.x * 1.12, in1 = step(r, .66);
    float k0 = texture2D(uTex, cell(vP, uQ.y, 1., uP.xy)).a, k1 = texture2D(uTex, cell(vP, uQ.z, .66, uP.zw)).a * in1 * uE.x;
    float sw = smoothstep(op, op - .04, r), hot = smoothstep(op - .16, op - .02, r) * sw * (1. - step(1.1, op)), k = max(k0, k1);
    k = clamp(k * 1.9, 0., 1.); float hl = clamp(max(texture2D(uTex, cell(vP, uQ.y, 1., uP.xy), 2.4).a, texture2D(uTex, cell(vP, uQ.z, .66, uP.zw), 2.4).a * in1 * uE.x) * 2.2, 0., 1.);   // hl = 线条糊开一圈：描深边，远了、斜了也看得清
    float gl = smoothstep(1., .5, r) * (.2 + .06 * sin(uT * 5.)) + exp(-r * r * 5.) * .2;
    c = mix(uC, uC2, smoothstep(.6, .98, k) * .8); c = mix(c, uH, max(hot, smoothstep(.9, 1., k) * .35)); c = mix(mix(deep(uC) * 1.7, uC, .25), c, clamp(smoothstep(.1, .5, k) + hot, 0., 1.));
    a = max(max(k, hl * .84), gl * 1.25 * step(r, .98)) * sw; a = max(a, hot * .5);
  }
  fxOut(c, a * uOp, uCv);
}`,
    },
    // ---- 陨石：头（石头 / 冰 / 能量，裂缝里发光）+ 一条火尾，一次画完 ---- uF 现在在哪、uE 飞的方向；uP = 大小、尾巴几倍长、头的样子（0 石头 1 冰 2 能量）、火的疏密
    meteor: {
      ro: 3, side: 2, geo: T3 => sheets(T3, [{ l: 0, c: 24, r: 10, f: (u, v) => [u, v * 2 - 1, 0] }, { l: 1, c: 20, r: 12, f: (u, v) => [Math.cos(u * TAU) * Math.sin(v * Math.PI), -Math.cos(v * Math.PI), Math.sin(u * TAU) * Math.sin(v * Math.PI)] }, { l: 2, c: 12, r: 8, f: (u, v) => [u, v * 2 - 1, 0] }]),
      vs: GL_IN + `attribute float aL; varying vec2 vU; varying float vL; varying vec3 vN; varying vec3 vO;
void main() {
  vL = aL; vU = uv; vN = vec3(0., 1., 0.); vO = position; vec3 ax = uE, tc = normalize(cameraPosition - uF), sd = normalize(cross(ax, tc)), W; float s = uP.x;
  if (aL < .5) { float x = position.x; W = uF + ax * s * (1.15 - x * uP.y) + sd * position.y * s * mix(1.5, .5, x) ; vU = vec2(x, position.y); }
  else if (aL < 1.5) {
    float a = uT * 5. + uS * 6.; vec3 q = position; float lump = texture2D(uN, q.xy * .23 + q.z * .31 + uS).r; q *= .72 + lump * .5 * step(uP.z, .5) + .14;
    float ca = cos(a), sa = sin(a); q.yz = vec2(ca * q.y - sa * q.z, sa * q.y + ca * q.z); float cb = cos(uS * 6.), sb = sin(uS * 6.); q.xy = vec2(cb * q.x - sb * q.y, sb * q.x + cb * q.y); vN = normalize(q); W = uF + q * s;
  } else { float x = position.x; W = uF + tc * s * .95 + ax * s * (1.3 - x * 1.5) + sd * position.y * s * 1.2; vU = vec2(x, position.y); }
  gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.);
}`,
      fs: GL_IN + `varying vec2 vU; varying float vL; varying vec3 vN; varying vec3 vO;` + GL_OUT + `
void main() {
  vec3 c; float a = 1., cv = uCv;
  if (vL > .5 && vL < 1.5) {
    if (!gl_FrontFacing) discard;
    vec3 n = normalize(vN); float l = dot(n, normalize(vec3(-.35, .8, .5))) * .5 + .5, k = texture2D(uN, vec2(vO.x * .34 + vO.z * .2, vO.y * .34 - vO.z * .15) + uS).b, cr = 1. - smoothstep(.1, .24, k);
    vec3 b = uP.z < .5 ? mix(vec3(.05, .03, .04), vec3(.24, .16, .13), bd(.5, l, .03)) : mix(uC * .7, uC2, bd(.5, l, .03)); b = mix(b, uP.z < .5 ? vec3(.4, .27, .2) : uH, bd(.8, l, .03) * .7);
    c = mix(b, mix(uC, uC2, bd(.5, cr, .2)), cr); if (uP.z > 1.5) c = mix(uC2, uH, bd(.35, l, .1)); cv = 1.;
  } else {
    float x = vU.x, d = abs(vU.y), fr = step(1.5, vL), n = texture2D(uN, vec2(x * .5 * uP.w + uT * 2.4 + uS, vU.y * .42)).g, f = texture2D(uN, vec2(x * 1. * uP.w + uT * 4., vU.y * .9 - uS)).g, m = n * .62 + f * .38;
    float prof = fr > .5 ? sqrt(max(0., 1. - pow(1. - min(1., x * 1.6), 2.))) : sqrt(clamp(x * 9., 0., 1.)) * pow(1. - x, .55);
    float e = prof - d * 1.25 + (m - .62) * mix(.75, 1.5, x); if (fr > .5) e = min(e, .02 + (d + x * .7 - .62) * .9 + (m - .5) * .4);
    float b0 = bd(0., e, .025), b1 = bd(.14, e, .025), b2 = bd(.32, e, .03), b3 = bd(.52, e, .03); c = mix(deep(uC) * 1.5, uC, b1); c = mix(c, uC2, b2); c = mix(c, uH, b3); a = b0 * mix(.75, 1., b1);
  }
  fxOut(c, a * uOp, cv);
}`,
    },
    // ---- 放射线：从中间往外甩的一根根尖刺，一张面片 ---- uP = 几根、里圈、粗细、参差；uQ.z 往镜头挪
    lines: {
      ro: 3.6, side: 2, geo: T3 => sheets(T3, [quadSheet(0)]),
      vs: GL_IN + `varying vec2 vU; void main() { vU = uv * 2. - 1.; vec4 m = modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * viewMatrix * m; vec4 z = projectionMatrix * viewMatrix * vec4(m.xyz + normalize(cameraPosition - m.xyz) * uQ.z, 1.); gl_Position.z = z.z / max(z.w, .01) * gl_Position.w; }`,
      fs: GL_IN + `varying vec2 vU;` + GL_OUT + `
float h1(float n) { return fract(sin(n * 91.345 + uS * 17.) * 4375.85); }
void main() {
  float r = length(vU), an = atan(vU.y, vU.x) / 6.28318 + .5, N = uP.x, i = floor(an * N), x = fract(an * N) - .5, e = -1.;
  for (int k = -1; k <= 1; k++) {
    float j = mod(i + float(k), N), a = h1(j), b = h1(j + 33.), px = (x - float(k) - (b - .5) * .55) / N * 6.28318 * r;
    float t = clamp(uK * 1.2 + .15 - a * .3, 0., 1.), o = 1. - pow(1. - t, 3.), hd = mix(uP.y, mix(1. - uP.w, .98, a), o), tl = mix(uP.y, hd, smoothstep(.1, 1., t)), L = max(hd - tl, .001), v = (r - tl) / L;
    float w = uP.z * 1.3 * mix(.5, 1.5, b) * min(v * 5., 1.) * max(0., 1. - v) * step(0., v) * (1. - t * .6); e = max(e, w > 0. ? 1. - abs(px) / w : -1.);
  }
  if (e <= 0.) discard; vec3 c = mix(mix(deep(uC) * 1.5, uC, .5), uC, bd(.16, e, .05)); c = mix(c, uC2, bd(.55, e, .06)); c = mix(c, uH, bd(.78, e, .08)); fxOut(c, smoothstep(0., .1, e) * uOp, uCv);
}`,
    },
    // ---- 巨浪：一道卷起来往前推的墙（水 / 沙 / 火） ---- uP = 宽、高、风格、卷多少；uQ.x = 起来几成；uF 往前、uE 往右
    // 侧面是一圈轮廓：背坡 → 浪脊 → 浪尖往前探 → 往回勾 → 凹进去的前脸 → 脚下；存在 normal 的 xy 里，从哪边看都是有厚度的
    wave: {
      ro: 2.3, side: 2, own: true, geo: T3 => {
        const c = new T3.CatmullRomCurve3([[-1.75, 0], [-1.1, .3], [-.5, .76], [.02, 1], [.46, .95], [.78, .68], [.5, .74], [.2, .6], [.1, .36], [.24, .12], [.62, 0]].map(p => new T3.Vector3(p[0], p[1], 0)), false, 'centripetal'), R = 34, P = []; for (let i = 0; i <= R; i++) P.push(c.getPoint(i / R));
        const g = sheets(T3, [{ l: 0, c: 36, r: R, f: (u, v) => [u, v, 0], n: (u, v) => { const p = P[Math.round(v * R)]; return [p.x, p.y, 0]; } }]); g.setAttribute('aY', new T3.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g;
      },
      vs: GL_IN + `attribute float aY; varying vec2 vU; varying float vH; varying float vS;
void main() {
  vU = uv; float u = uv.x * 2. - 1., n = texture2D(uN, vec2(uv.x * .8 + uS, uT * .12)).r, n2 = texture2D(uN, vec2(uv.x * 1.7 - uS, .3 + uT * .2)).g, s = pow(max(0., 1. - pow(abs(u), 2.4)), .62), H = uP.y * uQ.x * s * (.76 + .4 * n), dp = uP.y * .8 * mix(.35, 1., s);
  vec2 hump = vec2(mix(-1.5, .75, uv.y), pow(sin(3.14159 * uv.y), .85)), p = mix(hump, normal.xy, uP.w * uQ.x); p.x += (n2 - .5) * .3 * p.y;
  vec3 W = modelMatrix[3].xyz + uE * u * uP.x * .5 + uF * (p.x * dp - u * u * uP.y * .7 + (n - .5) * uP.y * .3) + vec3(0., p.y * H + aY - .05, 0.);
  vH = p.y; vS = s; gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.);
}`,
      fs: GL_IN + `varying vec2 vU; varying float vH; varying float vS;` + GL_OUT + `
void main() {
  float st = uP.z, v = vU.y, wx = vU.x * uP.x / max(uP.y, .1), fl = uT * 1.3;
  float n = texture2D(uN, vec2(wx * .32 + uS, v * 1.6 - fl * .5)).g, f = texture2D(uN, vec2(wx * .7 - uS, v * 3. - fl)).g, m = n * .6 + f * .4; vec3 c; float a;
  float low = 1. - uQ.x, zone = v < .36 ? mix(.34, .74, v / .36) : v < .5 ? .8 : v < .74 ? mix(.6, .12, (v - .5) / .24) : mix(.12, .62, (v - .74) / .26);   // 背坡渐亮、浪尖最亮、勾进去的地方最暗
  if (st < .5) {   // 水：顺着浪面的水纹 + 浪脊、浪尖、脚下的白沫
    float ln = texture2D(uN, vec2(wx * 1.5 + m * .16 + uS, v * .55 - fl * .3)).g, ln2 = texture2D(uN, vec2(wx * 2.8 - uS, v * .8 - fl * .55)).g, t = zone + (ln * .65 + ln2 * .35 - .5) * .62;
    float tip = bd(0., .085 + (m - .5) * .3 - abs(v - .47), .012), foot = bd(0., v - .95 + (m - .45) * .3, .012), heel = bd(0., .035 + (m - .5) * .2 - v, .012), lace = bd(.8, 1. - abs(texture2D(uN, vec2(wx * .55, v * 1.3 - fl * .4)).b - .08) * 4., .06) * step(v, .46) * .8;
    c = mix(deep(uC) * 2., mix(deep(uC) * 2., uC, .6), bd(.24, t, .02)); c = mix(c, uC, bd(.42, t, .02)); c = mix(c, uC2, bd(.72, t, .02)); c = mix(c, mix(uC2, uH, .55), lace); c = mix(c, uH, max(max(tip, foot), heel)); a = mix(.94, 1., max(tip, foot));
  } else if (st < 1.5) {   // 沙：一团团的
    float e = zone * .7 + (m - .5) * 1.1 + .16; c = mix(uC * vec3(.42, .38, .46), uC * vec3(.7, .66, .7), bd(.2, e, .025)); c = mix(c, uC, bd(.42, e, .025)); c = mix(c, uC2, bd(.7, e, .025)); c *= uA; a = bd(.16, m - smoothstep(.12, 0., v) * .4 - smoothstep(.9, 1., v) * .4 + .12, .03);
  } else {   // 火：往上窜，浪脊烂成火舌
    float q = texture2D(uN, vec2(wx * .8 + uS, vH * .7 - uT * 1.5)).g * .6 + texture2D(uN, vec2(wx * 1.7, vH * 1.2 - uT * 2.4 + uS)).g * .4, e = q + .42 - vH * .62 - smoothstep(.5, .74, v) * .22; c = mix(deep(uC) * 1.5, uC, bd(.3, e, .02)); c = mix(c, uC2, bd(.52, e, .02)); c = mix(c, uH, bd(.78, e, .03)); a = bd(.14, e, .02);
  }
  a *= bd(low * .9, vS * .9 + m * .3, .06); fxOut(c, a * uOp, uCv);
}`,
    },
    // ---- 缠身：裹着怪兽身体的一层焰，往上窜成尖 ---- uP = 宽、高、往上拉多长、风格（0 焰 1 光罩 2 水 / 冰壳）；uQ.x 起来几成
    wrap: {
      ro: 2.6, side: 2, geo: T3 => { const f = (u, v) => [Math.cos(u * TAU) * Math.sin(v * Math.PI), -Math.cos(v * Math.PI), Math.sin(u * TAU) * Math.sin(v * Math.PI)]; return sheets(T3, [0, 1].map(l => ({ l, c: 36, r: 22, f, n: f }))); },
      vs: GL_IN + `attribute float aL; varying vec2 vU; varying float vL; varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
  vU = uv; vL = aL; vec3 p = position; float up = max(0., p.y), n = texture2D(uN, vec2(uv.x * 2., uv.y * .6 - uT * .9 + uS)).g; vec3 d = vec3(p.x * uP.x, p.y * uP.y, p.z * uP.x); d *= 1. + (n - .5) * .16 * uP.z; d.y += up * up * uP.y * uP.z * (.7 + n * 1.1) * uQ.x; d.xz *= mix(1., .78, up * up * min(1., uP.z)); if (uP.w < .5) d.xz *= 1. + .35 * smoothstep(.2, .9, uv.y) * step(.01, 1. - up); d *= mix(.7, 1., uQ.x);
  vec4 w = modelMatrix * vec4(d, 1.); vN = normalize(vec3(p.x, p.y * .6, p.z)); vV = normalize(cameraPosition - w.xyz); vY = uv.y; gl_Position = projectionMatrix * viewMatrix * w;
}`,
      fs: GL_IN + `varying vec2 vU; varying float vL; varying vec3 vN; varying vec3 vV; varying float vY;` + GL_OUT + `
void main() {
  bool fr = vL > .5; if (fr != gl_FrontFacing) discard;
  float f = 1. - abs(dot(normalize(vN), vV)), n = texture2D(uN, vec2(vU.x * 3., vY * .7 - uT * 1.15 + uS)).g, g = texture2D(uN, vec2(vU.x * 6., vY * 1.3 - uT * 2.1 - uS)).g, m = n * .6 + g * .4;
  float e = uP.w < .5 ? m * 1.1 + f * .34 - .5 - smoothstep(.5, 1., vY) * .95 - smoothstep(.3, .02, vY) * .25 : f * .85 + m * .35 - .5; e -= (1. - uQ.x) * .8; e += uP.w > 1.5 ? .14 : 0.;
  float b0 = bd(0., e, .02), b1 = bd(.12, e, .02), b2 = bd(.27, e, .025), b3 = bd(.42, e, .03); vec3 c = mix(deep(uC) * 1.5, uC, b1); c = mix(c, uC2, b2); c = mix(c, uH, b3); float a = b0 * mix(.5, .95, b1) * (fr ? 1. : .6);
  fxOut(c, a * uOp, uCv);
}`,
    },
  };

  // ---------- 实心的碎块和地刺：三档明暗的卡通上色，棱上一道亮边；不透明，所以挡得住东西，也不用排序 ----------
  // uP = 自己发光几成、花纹强弱、花纹疏密
  const SOLID_FS = `uniform vec3 uC; uniform vec3 uC2; uniform vec3 uH; uniform vec3 uA; uniform vec4 uP; uniform sampler2D uN;
varying vec3 vN; varying vec3 vV; varying vec3 vO; varying float vR; varying float vG;
vec3 deep(vec3 c) { return pow(max(c, vec3(0.)), vec3(1.7)) * .42 + vec3(.004, .002, .012); }
float bd(float e, float x, float w) { return smoothstep(e - w, e + w, x); }
void main() {
  if (vG < 0.) discard;
  vec3 n = normalize(vN); float l = dot(n, normalize(vec3(-.45, .78, .44))) * .5 + .5, k = texture2D(uN, vec2(vO.x + vO.z, vO.y) * uP.z + vR).r; l += (k - .5) * uP.y;
  float gl = uP.x, f = 1. - abs(dot(n, vV)); vec3 sh = mix(uC * vec3(.42, .38, .52), deep(uC) * 1.8 + uC * .2, gl), c = mix(sh, uC, bd(.4, l, .02)); c = mix(c, uC2, bd(.72, l, .02)); c = mix(c, uH, bd(.9, l + gl * f * .25, .02) * mix(.45, .95, gl));
  c = mix(c, mix(uC2, uH, .5), bd(.74, f, .04) * gl * .8); c *= mix(.94, 1.1, vR) * mix(.55, 1., smoothstep(0., .3, vG)); c *= mix(uA, vec3(1.), gl * .75);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;
  const DEBRIS_VS = `varying vec3 vN; varying vec3 vV; varying vec3 vO; varying float vR; varying float vG;
void main() { vO = position; vR = fract(float(gl_InstanceID) * .618 + .13); vG = 1.; vec4 w = instanceMatrix * vec4(position, 1.); vN = normalize(mat3(instanceMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
  // 地刺：aQ = 根在哪、晚多久出来；aZ = 往哪边歪、高、粗；uQ = 顶出来多快、几秒开始收；冲过头一点再弹回，收的时候缩回地里
  const SPIKE_VS = `attribute vec4 aQ; attribute vec4 aZ; uniform float uT; uniform vec4 uQ;
varying vec3 vN; varying vec3 vV; varying vec3 vO; varying float vR; varying float vG;
void main() {
  float t = (uT - aQ.w) / uQ.x, b = (uT - uQ.y - aQ.w * .4) / .22, g = t <= 0. ? 0. : 1. - exp(-t * 4.2) * cos(t * 5.5); g *= 1. - smoothstep(0., 1., b); vR = fract(aQ.x * 7.3 + aQ.z * 3.7);
  float a = vR * 6.28318, ca = cos(a), sa = sin(a); vec3 p = position, n = normal; p.xz = vec2(ca * p.x - sa * p.z, sa * p.x + ca * p.z); n.xz = vec2(ca * n.x - sa * n.z, sa * n.x + ca * n.z);
  vO = position * aZ.z; p.xz *= aZ.w * (.55 + .45 * min(1., g)); p.y = p.y * aZ.z - (1. - g) * aZ.z * 1.08; vec3 W = aQ.xyz + p + vec3(aZ.x, 0., aZ.y) * max(0., p.y) * (1. + .35 * p.y / aZ.z);
  vG = g > .01 ? max(0., p.y / aZ.z + .02) : -1.; vN = normalize(n / vec3(aZ.w, aZ.z, aZ.w) + vec3(0., -dot(n.xz, aZ.xy) * .6 / aZ.z, 0.)); vV = normalize(cameraPosition - W); gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.);
}`;
  // 几何体：每个面单独的法线（棱角分明）
  function faceted(T3, verts, tris) {
    const p = [], n = [];
    tris.forEach(([a, b, c]) => {
      const A = verts[a], B = verts[b], C = verts[c], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0]; const L = Math.hypot(x, y, z) || 1; x /= L; y /= L; z /= L;
      [A, B, C].forEach(q => { p.push(q[0], q[1], q[2]); n.push(x, y, z); });
    });
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(n, 3)); return g;
  }
  // 一圈圈叠起来的柱体：rings = [[高, 半径, 往 x 歪, 往 z 歪]…]，N 边；jag 每个点乱几成
  function stack(T3, N, rings, jag, seed) {
    let s = seed || 3; const rr = () => (s = (s * 16807) % 2147483647) / 2147483647, v = [], t = []; jag = jag || 0;
    rings.forEach(([y, r, x, z], j) => { for (let i = 0; i < N; i++) { const a = (i + (j % 2 && jag ? .5 : 0)) / N * TAU, k = r * (1 + (rr() - .5) * jag); v.push([Math.cos(a) * k + (x || 0), y + (rr() - .5) * jag * r * .5, Math.sin(a) * k + (z || 0)]); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; t.push([a, c, b], [b, c, d]); }
    return faceted(T3, v, t);
  }
  const merge2 = (T3, gs) => { const g = T3.mergeGeometries(gs); gs.forEach(q => q.dispose()); return g; };
  const at3 = (g, x, y, z, s, tx, tz) => { g.scale(s, s, s); if (tx) g.rotateZ(tx); if (tz) g.rotateX(tz); g.translate(x, y, z); return g; };
  // 碎块（大小约 1）。glow 几成自己发光、tex 表面花纹的强弱 / 疏密、默认颜色、m 弹几成、sp 转多快
  const DEB = {
    rock: { glow: 0, tex: [.22, .35], col: '#9a8468', col2: '#d9c6a0', m: .34, geo: T3 => stack(T3, 5, [[-.5, .05], [-.28, .42], [.16, .5], [.46, .2], [.5, .03]], .5, 7) },
    ice: { glow: .8, tex: [.1, .3], col: '#5cbcf2', col2: '#d2f4ff', m: .26, geo: T3 => stack(T3, 4, [[-.62, .02], [-.1, .3], [.2, .26], [.7, .02]], .3, 5) },
    wood: { glow: 0, tex: [.3, .9], col: '#a06a3a', col2: '#dfae6c', m: .3, geo: T3 => stack(T3, 4, [[-.6, .02], [-.5, .16], [.42, .13], [.6, .02]], .5, 9) },
    metal: { glow: .25, tex: [.05, .2], col: '#7f93a8', col2: '#dbe8f2', m: .42, geo: T3 => stack(T3, 4, [[-.14, .34], [.08, .5], [.14, .3]], .35, 13) },
    crystal: { glow: 1, tex: [.06, .3], col: '#9a5cff', col2: '#ecd6ff', m: .3, geo: T3 => stack(T3, 6, [[-.7, .02], [-.3, .28], [.34, .3], [.7, .02]], .06, 3) },
    shard: { glow: 1, tex: [.04, .3], col: '#8fb4ff', col2: '#ffffff', m: .2, geo: T3 => stack(T3, 3, [[-.7, .01], [-.05, .3], [.7, .01]], .5, 21) },
  };
  // 地刺（高 1、根部半径约 .5）；deb = 碎掉时掉什么碎块
  const SPK = {
    ice: { glow: .8, tex: [.08, .45], col: '#4db2ef', col2: '#c9f1ff', deb: 'ice', geo: T3 => merge2(T3, [stack(T3, 6, [[-.1, .3], [.12, .34], [.62, .25, .03, 0], [1, .01, .05, 0]], .1, 3), at3(stack(T3, 5, [[-.1, .2], [.1, .23], [.5, .15], [.72, .01]], .12, 8), .26, -.03, .05, .82, -.34, .1), at3(stack(T3, 5, [[-.1, .18], [.1, .2], [.42, .14], [.62, .01]], .12, 12), -.22, -.03, .12, .8, .3, .22)]) },
    rock: { glow: 0, tex: [.26, .5], col: '#95795a', col2: '#d6ba8c', deb: 'rock', geo: T3 => merge2(T3, [stack(T3, 6, [[-.1, .46], [.16, .42], [.42, .33, .04, 0], [.72, .22, .02, .04], [.94, .1, .07, .02], [1, .01, .08, .02]], .34, 5), at3(stack(T3, 5, [[-.1, .3], [.2, .27], [.46, .16], [.6, .01]], .4, 17), -.3, -.04, .14, .8, .28, .1)]) },
    crystal: { glow: 1, tex: [.05, .4], col: '#8a4df0', col2: '#e6ccff', deb: 'crystal', geo: T3 => merge2(T3, [stack(T3, 6, [[-.1, .2], [.1, .22], [.76, .26, .04, 0], [1, .01, .05, 0]], 0, 3), at3(stack(T3, 6, [[-.1, .16], [.1, .18], [.5, .2], [.72, .01]], 0, 3), .25, -.03, .1, .85, -.4, .12), at3(stack(T3, 6, [[-.1, .12], [.1, .14], [.34, .16], [.5, .01]], 0, 3), -.22, -.03, .05, .9, .5, -.1)]) },
    metal: { glow: .3, tex: [.03, .2], col: '#74889d', col2: '#e2edf5', deb: 'metal', geo: T3 => stack(T3, 4, [[-.1, .22], [.2, .2], [.3, .3], [1, .01]], 0, 3) },
    bone: { glow: 0, tex: [.12, .4], col: '#cdbd9c', col2: '#fff6de', deb: 'rock', geo: T3 => stack(T3, 7, [[-.1, .3], [.12, .24], [.34, .2, .03], [.56, .16, .1], [.76, .11, .21], [.92, .05, .34], [1, .01, .42]], .05, 3) },
    vine: {
      glow: 0, tex: [.2, .6], col: '#4d9a3a', col2: '#b9e86a', deb: 'wood', geo: T3 => {
        const main = [], N = 9; for (let i = 0; i <= N; i++) { const t = i / N; main.push([-.1 + 1.1 * t, .17 * (1 - t) + .02 * (i < N ? 1 : 0), .2 * Math.sin(t * 5.2), .16 * Math.sin(t * 4 + 1)]); }
        const gs = [stack(T3, 6, main, .08, 3)]; for (let i = 1; i < 8; i++) { const m = main[i], s = i % 2 ? 1 : -1; gs.push(at3(stack(T3, 4, [[0, .22], [1, .01]], 0, 3), m[2] + s * m[1] * .6, m[0], m[3], .17, -s * 1.1, (i % 3 - 1) * .7)); } return merge2(T3, gs);
      },
    },
  };

  // ======================================================================================================
  BFX.tools = core => {
    const K = core, T3 = K.T3, qi = K.q === 'low' ? 0 : K.q === 'mid' ? 1 : 2;
    const V = (x, y, z) => new T3.Vector3(x, y, z), rn = (a, b) => a + (b - a) * Math.random(), cl = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k;
    const eo = k => 1 - Math.pow(1 - cl(k, 0, 1), 3), sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const PM = [.45, .7, 1][qi], calm = () => !!K.RM;   // 一批里的个数按画质减；「减弱动态效果」开着时再减、不抖
    const cnt = n => (n <= 4 ? n : Math.max(4, Math.round(n * PM * (calm() ? .6 : 1))));
    // 地有多高（世界里的地不平）；没有 stage 的老战场就是 0
    const gy = (x, z) => { const s = K.stage; if (s && s.y) { try { const y = s.y(x, z); if (y === y && y != null) return y; } catch (e) { /* 忽略 */ } } return 0; };
    const who = (f, at) => { try { return K[f](at).clone(); } catch (e) { return V(at === 'me' ? -1.2 : 1.2, .5, 0); } };   // 那一边没有怪兽（还没上场、已经收场）：不报错，放在它该站的地方
    const P = at => (typeof at === 'string' ? who('center', at) : Array.isArray(at) ? V(at[0], at[1], at[2]) : V(at.x, at.y, at.z));
    const G = at => { const p = typeof at === 'string' ? who('feet', at) : P(at); p.y = gy(p.x, p.z); return p; };   // 同一个地方、落到地上
    const tall = side => { try { const m = K.mon && K.mon(side); return m && m.height ? m.height : 1; } catch (e) { return 1; } };
    const safe = (name, ...a) => { try { const f = K[name]; return typeof f === 'function' ? f.apply(K, a) : null; } catch (e) { return null; } };   // 核心那边可能还没有的：有就用
    // 这块地的土是什么颜色（[暗, 亮]）、蹦出来的是什么碎块；核心没给就用 def
    const dust = def => { try { const d = K.stage && K.stage.dust; if (Array.isArray(d) && d.length) return [d[0], d[1] || d[0]]; if (typeof d === 'string') return [d, brighterHex(d)]; } catch (e) { /* 忽略 */ } return def; };
    const brighterHex = c => brighter(rgb(c));
    const CHUNK = { snow: 'ice', ice: 'ice', wood: 'wood' };
    const chunk = () => { let n = '', c = null; try { n = K.stage ? K.stage.name : ''; c = K.stage ? K.stage.chunk : null; } catch (e) { /* 忽略 */ } return { geo: CHUNK[n] || 'rock', col: c || undefined }; };
    const stage = (name, ...a) => { try { const s = K.stage; return s && typeof s[name] === 'function' ? s[name](...a) : null; } catch (e) { return null; } };

    // ---------- 颜色：hex → 线性 [r, g, b]（记着，不用每次现算） ----------
    const CC = new Map(), WHITE = [1, 1, 1];
    const rgb = c => { if (Array.isArray(c)) return c; if (c && c.isColor) return [c.r, c.g, c.b]; const k = String(c); let v = CC.get(k); if (!v) { const q = new T3.Color(k); v = [q.r, q.g, q.b]; if (CC.size > 400) CC.clear(); CC.set(k, v); } return v; };
    const lum = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
    // 没给亮色就自己配：往白里提，再往黄（暖色）/ 青（冷色）偏一点
    const brighter = c => { const w = c[0] > c[2] ? [1, .86, .42] : [.62, .95, 1], k = lum(c) > .6 ? .8 : .58; return [0, 1, 2].map(i => Math.min(1, c[i] * (1 - k) + w[i] * k)); };
    const hotOf = c2 => c2.map(x => Math.min(1, x * .14 + .86));

    // ---------- 贴图：先用替身，真图到了换上 ----------
    const TX = {}, uN = { value: null }, uA = { value: V(1, 1, 1) }, own = [];   // own：杀掉这个渲染器时要释放的
    const gone = { v: false };
    function tex(img, real, mip) {
      const t = img.data ? new T3.DataTexture(img.data, img.width, img.height) : real ? new T3.Texture(img) : new T3.CanvasTexture(img);
      t.flipY = false; t.generateMipmaps = mip !== false; t.minFilter = mip !== false ? T3.LinearMipmapLinearFilter : T3.LinearFilter; t.magFilter = T3.LinearFilter; t.premultiplyAlpha = false; t.needsUpdate = true; own.push(t); return t;
    }
    const noiseTex = () => { if (!uN.value) { noiseStep(); const t = tex({ data: noisePx, width: NS, height: NS }, true); t.wrapS = t.wrapT = T3.RepeatWrapping; uN.value = t; } return uN; };
    function texOf(name) {   // → { u: { value }, real }
      let t = TX[name]; if (t) return t;
      const file = name === 'atlas' || name === 'paint' ? name : 'flip-' + name;
      t = TX[name] = { u: { value: null }, real: false };
      // 翻页动画的轮廓是「离边多远」，缩一半边缘照样干脆：大的两张（爆炸、浓烟）标准档以下缩，别的五张本来就是一半大（halfOf）
      const half = halfOf(name, qi);
      loadImg(file, half, im => {
        if (gone.v) return;
        const nt = tex(im, true), old = t.u.value, put = () => { if (gone.v) return; t.u.value = nt; t.real = true; if (old) { old.dispose(); const i = own.indexOf(old); if (i >= 0) own.splice(i, 1); } touch(name); };
        put();
      });
      if (!t.u.value) t.u.value = tex(name === 'atlas' ? standAtlas() : name === 'paint' ? standPaint() : standFlip(name), false, false);
      return t;
    }
    // 图到了就先画一个看不见的点：让显卡这时候收图，不是第一次放特效那一帧
    const pend = []; let pendOn = false;
    function touch(name) {
      const r = K.renderer; if (r && r.initTexture) { try { r.initTexture(TX[name].u.value); return; } catch (e) { /* 走下面 */ } }
      pend.push(name); if (pendOn) return; pendOn = true;
      const next = () => { const n = pend.shift(); if (!n || gone.v) { pendOn = false; return; } const m = warmQuad(n === 'atlas' || n === 'paint' ? 'spr' : 'flip', n); m.scale.setScalar(1); try { K.addFx(m, .03, null, next); if (!m.parent) pendOn = false; } catch (e) { pendOn = false; } };
      Promise.resolve().then(next);
    }

    // ---------- 混合：颜色预乘，alpha 通道不写（世界的描边靠它） ----------
    const blendOn = m => { m.blending = 5; m.blendEquation = 100; m.blendSrc = 201; m.blendDst = 205; m.blendEquationAlpha = 100; m.blendSrcAlpha = 200; m.blendDstAlpha = 201; return m; };
    const mat = (o, side) => { const m = blendOn(new T3.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, side: side === 2 ? T3.DoubleSide : T3.FrontSide }, o))); m.forceSinglePass = true; m.userData.pool = 'bfk'; return m; };

    // ======================== 大盘子（贴图、翻页动画） ========================
    const BT = {}, QUADG = {};
    const quadAttr = g => { if (!QUADG.p) { QUADG.p = new T3.BufferAttribute(new Float32Array([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0]), 3); QUADG.u = new T3.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2); QUADG.i = new T3.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1); } g.setAttribute('position', QUADG.p); g.setAttribute('uv', QUADG.u); g.setIndex(QUADG.i); return g; };
    const instGeo = cap => {
      const g = quadAttr(new T3.BufferGeometry()); g.isInstancedBufferGeometry = true; g.instanceCount = 0; g.userData.shared = true;
      [['aA', 16], ['aB', 16], ['aC', 4]].forEach(([n, s]) => { const a = new T3.InstancedBufferAttribute(new Float32Array(cap * s), s); a.setUsage && a.setUsage(35048); g.setAttribute(n, a); });
      return g;
    };
    const LAYER = { back: 1.1, main: 2.5, top: 4, pback: 1.4, paint: 2.7, ptop: 3.8 }, PLAY = { pback: 1, paint: 1, ptop: 1 }, RO = 20;   // 画的先后：烟和实物 → 网格 → 主要的 → 星光；都在怪兽后面画
    const sprMat = (name, clock) => { const pt = name === 'paint', f = name !== 'atlas' && !pt, t = texOf(name); return mat({ uniforms: { uT: clock, uG: { value: new T3.Vector4(f ? 6 : 8, f || pt ? 6 : 8, f ? 36 : 0, f && FDEF[name].hold ? 1 : 0) }, uTex: t.u, uN: noiseTex(), uA }, vertexShader: SPR_VS, fragmentShader: f ? FLIP_FS : pt ? PAINT_FS : SPR_FS }, 2); };
    function batch(key) {
      let b = BT[key]; if (b) return b;
      const f = !LAYER[key], cap = f ? [20, 36, 60][qi] : PLAY[key] ? [60, 110, 180][qi] : [220, 480, 900][qi], clock = { value: 0 };
      const g = instGeo(cap), m = new T3.Mesh(g, sprMat(f ? key : PLAY[key] ? 'paint' : 'atlas', clock)); own.push(g, m.material);
      m.frustumCulled = false; m.renderOrder = RO + (f ? FDEF[key].ro : LAYER[key]); m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false;
      b = BT[key] = { m, g, cap, clock, dull: key === 'back' || key === 'pback' || f && FDEF[key].kd > 0 && FDEF[key].kd < 3, head: 0, hi: 0, end: 0, live: false, stamp: new Uint32Array(cap), n: 0, A: g.attributes.aA, B: g.attributes.aB, C: g.attributes.aC };
      return b;
    }
    function wake(b, end) {
      if (end > b.end) b.end = end;
      if (b.live) return true;
      b.live = true;
      const stop = () => { b.live = false; b.head = b.hi = 0; b.end = 0; b.clock.value = 0; b.g.instanceCount = 0; b.n++; };
      K.addFx(b.m, 1e9, (o, k, dt) => { b.clock.value += dt; return b.clock.value > b.end; }, stop);
      if (!b.m.parent) { stop(); return false; }
      if (b.dull) b.m.layers.disable(1);   // 烟、土、水花不进发光后期
      return true;
    }
    function slots(b, n) { n = Math.min(n, b.cap); if (b.head + n > b.cap) b.head = 0; const i = b.head; b.head += n; if (b.head > b.hi) b.hi = b.head; b.g.instanceCount = b.hi; return i; }
    const mark = (b, i, n) => { [[b.A, 16], [b.B, 16], [b.C, 4]].forEach(([a, s]) => { if (a.addUpdateRange) a.addUpdateRange(i * s, n * s); a.needsUpdate = true; }); };
    // 写一个实例；o 的意思见 FX_SPEC §9.1
    const GOLD = 2.39996;
    function write(b, i, name, at, o, D, kd) {
      const A = b.A.array, B = b.B.array, C = b.C.array, a = i * 16, c = i * 4, pt = kd === -2, f = kd >= 0;
      const col = rgb(o.col || D.col || '#ffffff'), c2 = o.col2 ? rgb(o.col2) : D.col2 && !o.col ? rgb(D.col2) : brighter(col);
      const life = Math.max(.02, o.life || D.life || .6), fr = o.from, size = (o.size == null ? 1 : o.size) * (fr || 1), del = o.delay || 0, vel = o.vel;
      const mode = o.mode != null ? o.mode : o.suck ? (o.stretch ? 5 : 4) : o.orbit ? 3 : o.flat ? 1 : o.stretch ? 2 : 0;
      let cv = o.cover != null ? o.cover : o.add === false ? Math.max(.95, D.cv) : D.cv; if (lum(col) < .09 && o.cover == null) cv = Math.max(cv, .92);
      const rot = o.rot == null ? (f || mode ? 0 : D.lit ? i * GOLD : 0) : o.rot;
      A[a] = at.x; A[a + 1] = at.y; A[a + 2] = at.z; A[a + 3] = b.clock.value + del;
      const w3 = o.orbit || o.suck; if (w3) { A[a + 4] = w3[0]; A[a + 5] = w3[1]; A[a + 6] = w3[2]; } else if (vel) { A[a + 4] = vel.x; A[a + 5] = vel.y; A[a + 6] = vel.z; } else A[a + 4] = A[a + 5] = A[a + 6] = 0;
      A[a + 7] = life; A[a + 8] = size; A[a + 9] = (o.grow == null ? (f ? 1.06 : 1) : o.grow) / (fr || 1); A[a + 10] = rot; A[a + 11] = o.spin || 0;
      A[a + 12] = w3 ? w3[3] || 0 : o.grav || 0; A[a + 13] = w3 ? (w3[4] == null ? 1 : w3[4]) : o.drag || 0; A[a + 14] = o.fadeIn || 0; A[a + 15] = o.fadeOut == null ? (f ? .97 : D.erode ? .7 : .5) : o.fadeOut;
      B[a] = col[0]; B[a + 1] = col[1]; B[a + 2] = col[2]; B[a + 3] = cv + (D.lit && o.lit !== false || o.lit ? 2 : 0);
      B[a + 4] = c2[0]; B[a + 5] = c2[1]; B[a + 6] = c2[2]; B[a + 7] = o.opacity == null ? 1 : o.opacity;
      const ce = f ? null : pt ? PCELL[name] || PCELL.flare : CELL[name] || CELL.orb; B[a + 8] = f ? 0 : ce[0]; B[a + 9] = f ? 0 : ce[1]; B[a + 10] = (o.stretch === true ? .12 : o.stretch || 0) * (UPR[name] && !f ? -1 : 1) || (UPR[name] && !f ? -1e-5 : 0); B[a + 11] = mode;
      B[a + 12] = (o.push || 0) + (o.reveal ? 100 : 0); B[a + 13] = o.hot == null ? (D.hot == null ? 1 : D.hot) : o.hot; B[a + 14] = o.anchor == null ? (f && !o.flat ? D.ay : 0) : o.anchor; B[a + 15] = (o.aspect || 1) * (o.mirror ? -1 : 1);
      C[c] = o.erode == null ? D.erode || (f ? .35 : 0) : o.erode; C[c + 1] = o.soft === false || mode === 1 ? -99 : o.soft ? (o.soft === true ? gy(at.x, at.z) : o.soft) : D.lit && !f ? gy(at.x, at.z) : -99; C[c + 2] = Math.random(); C[c + 3] = f ? kd : pt && o.col ? (o.mix == null ? 1 : o.mix) : 0;
      b.stamp[i] = ++b.n;
      return b.clock.value + del + life;
    }
    // 拿着一张贴图的把手：move 挪地方、stop 提前收（s 秒内淡掉）
    const NOH = { move() {}, stop() {} };
    function handle(b, i) {
      const st = b.stamp[i], ok = () => b.live && b.stamp[i] === st;
      return {
        move(p) { if (!ok()) return; const A = b.A.array, a = i * 16; A[a] = p.x; A[a + 1] = p.y; A[a + 2] = p.z; if (b.A.addUpdateRange) b.A.addUpdateRange(a, 16); b.A.needsUpdate = true; },
        stop(s) { if (!ok()) return; const A = b.A.array, a = i * 16, t = b.clock.value - A[a + 3], d = s == null ? .15 : s; if (t <= 0) { A[a + 7] = .001; } else { A[a + 7] = Math.min(A[a + 7], t + d); A[a + 15] = Math.min(A[a + 15], t / (t + d)); } if (b.A.addUpdateRange) b.A.addUpdateRange(a, 16); b.A.needsUpdate = true; },
      };
    }
    function sprite(name, at, o) {
      o = o || {}; const D = DEF[name] || DEF.orb, b = batch(o.layer || D.layer), p = typeof at === 'string' ? (o.flat ? G(at) : P(at)) : at;
      if (o.flat && typeof at === 'string') p.y += .05;
      const i = slots(b, 1), end = write(b, i, name, p, o, D, -1); mark(b, i, 1);
      return wake(b, end) ? handle(b, i) : NOH;
    }
    // 手画的图：参数和 sprite 一样，多几个：from 从几成大小长到 size、mirror 左右翻、reveal 烧到一小半退到怪兽身后、col / col2 重新上色（mix 换掉几成）、center 不要底边落地
    const pdOf = n => PD[n] || PD.flare;
    function pat(name, at, o, D) { const gr = o.flat || D.b && !o.center; const p = typeof at === 'string' ? (gr ? G(at) : P(at)) : at; if (o.flat && typeof at === 'string') p.y += .05; return p; }
    const pfix = (o, D, name) => { const q = Object.assign({}, o); if (q.anchor == null && D.b && !q.flat && !q.center) q.anchor = D.b; if (q.col && q.hot == null) q.hot = .45; if (q.push == null && D.l !== 'pback') q.push = (q.size || 1) * .4; if (q.stretch && !q.flat) q.stretch = q.stretch === true ? .12 : q.stretch; return q; };
    function paint(name, at, o) {
      const D = pdOf(name), b = batch((o = pfix(o || {}, D, name)).layer || D.l), i = slots(b, 1), end = write(b, i, name, pat(name, at, o, D), o, D, -2); mark(b, i, 1);
      return wake(b, end) ? handle(b, i) : NOH;
    }
    function paints(name, n, fn) {
      const names = Array.isArray(name) ? name : [name], m = Math.min(n, cnt(n)), list = [];
      for (let i = 0, last = -1; i < n; i++) { const q = Math.floor(i * m / n); if (q === last) continue; last = q; const o = fn(i, n); if (o) list.push([o.name || names[i % names.length], o]); }
      if (!list.length) return 0;
      const b = batch(list[0][1].layer || pdOf(list[0][0]).l), N = Math.min(list.length, b.cap), s = slots(b, N); let end = 0;
      for (let i = 0; i < N; i++) { const [nm, o0] = list[i], D = pdOf(nm), o = pfix(o0, D, nm); end = Math.max(end, write(b, s + i, nm, pat(nm, o.at, o, D), o, D, -2)); }
      mark(b, s, N); wake(b, end); return N;
    }
    // 一批：全在一层里（看第一个名字），一次画完。个数按画质减——均匀地跳过几个，围成一圈的还是一圈
    function sprites(name, n, fn) {
      const names = Array.isArray(name) ? name : [name], D0 = DEF[names[0]] || DEF.orb, m = Math.min(n, cnt(n)), list = [];
      for (let i = 0, last = -1; i < n; i++) { const q = Math.floor(i * m / n); if (q === last) continue; last = q; const o = fn(i, n); if (o) list.push([o.name || names[i % names.length], o]); }
      if (!list.length) return 0;
      const b = batch(list[0][1].layer || D0.layer), N = Math.min(list.length, b.cap), s = slots(b, N); let end = 0;
      for (let i = 0; i < N; i++) { const [nm, o] = list[i]; end = Math.max(end, write(b, s + i, nm, o.at, o, DEF[nm] || DEF.orb, -1)); }
      mark(b, s, N); wake(b, end); return N;
    }
    function flip(name, at, o) {
      o = o || {}; const D = FDEF[name] || FDEF.burst, b = batch(FDEF[name] ? name : 'burst'), ground = D.ay > 0, p = ground && typeof at === 'string' ? G(at) : P(at);
      if (name === 'dust' && !o.col) { const d = dust(null); if (d) o = Object.assign({}, o, { col: d[0], col2: d[1] }); }
      if (o.push == null) o = Object.assign({}, o, { push: (o.size || 1) * (ground ? .7 : .5) });
      const sz = o.size || 1, gl = o.flat ? -99 : gy(p.x, p.z);
      if (o.flat) p.y += .04; else if (!ground && o.ground !== false && p.y - sz * .4 < gl) { p.y = Math.max(p.y, gl + sz * .3); o = Object.assign({}, o, { soft: gl || .0001 }); }   // 挨着地的爆炸：往上抬一点，底边烂开，不是一刀切平
      const i = slots(b, 1), end = write(b, i, name, p, o, D, D.kd); mark(b, i, 1);
      return wake(b, end) ? handle(b, i) : NOH;
    }

    // ======================== 网格类：池子 ========================
    const POOL = {}, GEO = {}, COUNT = {};
    function make(kind) {
      const k = KIND[kind]; let g;
      if (k.own) { g = k.geo(T3); own.push(g); } else { g = GEO[kind]; if (!g) { g = GEO[kind] = k.geo(T3); own.push(g); } }
      g.userData.shared = true;
      const u = { uT: { value: 0 }, uK: { value: 0 }, uOp: { value: 1 }, uCv: { value: .8 }, uS: { value: 0 }, uC: { value: V(1, 1, 1) }, uC2: { value: V(1, 1, 1) }, uH: { value: V(1, 1, 1) }, uP: { value: new T3.Vector4() }, uQ: { value: new T3.Vector4() }, uF: { value: V() }, uE: { value: V() }, uN: noiseTex(), uA };
      if (k.tex) u.uTex = texOf(k.tex).u;
      const m = new T3.Mesh(g, mat({ uniforms: u, vertexShader: k.vs, fragmentShader: k.fs }, k.side)); own.push(m.material);
      m.frustumCulled = false; m.renderOrder = RO + k.ro; m.userData.kind = kind; COUNT[kind] = (COUNT[kind] || 0) + 1;
      return m;
    }
    const take = kind => { const p = POOL[kind] || (POOL[kind] = []); return p.pop() || make(kind); };
    const give = m => { m.visible = true; m.scale.set(1, 1, 1); m.rotation.set(0, 0, 0); (POOL[m.userData.kind] || (POOL[m.userData.kind] = [])).push(m); };
    // 放一个网格特效：o.life 秒、o.delay 晚多久；step(u, k, t, dt, mesh) 每帧改 uniform。返回把手 { obj, stop(s), done }
    function play(kind, o, life, step) {
      const m = take(kind), u = m.material.uniforms, col = rgb(o.col || '#ffffff'), c2 = o.col2 ? rgb(o.col2) : brighter(col), hot = o.hot ? rgb(o.hot) : hotOf(c2);
      u.uC.value.set(col[0], col[1], col[2]); u.uC2.value.set(c2[0], c2[1], c2[2]); u.uH.value.set(hot[0], hot[1], hot[2]);
      u.uT.value = 0; u.uK.value = 0; u.uS.value = Math.random(); u.uOp.value = o.opacity == null ? 1 : o.opacity; u.uCv.value = o.cover != null ? o.cover : lum(col) < .09 ? .95 : kind === 'lines' ? .7 : .86;
      const op = u.uOp.value, H = { obj: m, done: false, t: -(o.delay || 0), life, cut: 0, cutT: 0, stop(s) { if (!H.done && !H.cut) { H.cut = Math.max(.02, s == null ? .18 : s); H.cutT = 0; } } };
      m.visible = H.t >= 0;
      const end = () => { H.done = true; give(m); };
      const upd = (obj, k0, dt) => {
        H.t += dt; if (H.t < 0) return false;
        m.visible = true; const k = Math.min(1, H.t / life); u.uT.value = H.t; u.uK.value = k;
        if (H.cut) { H.cutT += dt; u.uOp.value = op * Math.max(0, 1 - H.cutT / H.cut); }
        if (step && step(u, k, H.t, dt, m) === true) return true;
        return k >= 1 || (H.cut && H.cutT >= H.cut);
      };
      if (H.t >= 0 && step) step(u, 0, 0, 0, m);
      K.addFx(m, 1e9, upd, end);
      if (!m.parent) { H.done = true; give(m); }
      return H;
    }

    const shell = (at, o) => {
      o = o || {}; const p = P(at), r0 = o.r0 == null ? .2 : o.r0, r1 = o.r1 == null ? 1 : o.r1, life = o.life || .5;
      return play('shell', o, life, (u, k, t, dt, m) => {
        if (!t) { m.position.copy(p); u.uP.value.set(o.noise == null ? .6 : o.noise, o.scale || 1, o.rim == null ? .08 : cl(.3 - o.rim * .25, 0, 1), o.hold == null ? .35 : o.hold); }
        if (o.follow) { const q = o.follow(); if (q) m.position.copy(q); }
        const r = lerp(r0, r1, eo(k * (o.hold ? 3 : 1))); m.scale.setScalar(Math.max(.001, r)); if (o.spin) m.rotation.y += o.spin * dt;
      });
    };
    const dome = (at, o) => {
      o = o || {}; const p = G(at), R = o.r || 2, h = o.h || .5;
      return play('dome', o, o.life || .55, (u, k, t, dt, m) => { if (!t) { m.position.copy(p).y -= .03; u.uP.value.set(Math.max(1, Math.round(R * .8)) / 1, 0, 0, 0); } const r = Math.max(.02, R * eo(k * 1.15)); m.scale.set(r, r * h * (1 - k * .45), r); });
    };
    const STY = { light: 0, fire: 1, water: 2 };
    const pillar = (at, o) => {
      o = o || {}; const p = G(at), sty = STY[o.style] || 0, r = o.r || .5, h = o.h || 3, life = o.life || 1, rise = o.rise || .16;
      return play('pillar', o, life, (u, k, t, dt, m) => {
        if (!t) { if (!sty && o.cover == null) u.uCv.value = .78; m.position.copy(p).y -= .02; u.uP.value.set(r, h, o.spin == null ? (sty ? 2.4 : .7) : o.spin, sty === 0 ? .9 : sty === 1 ? .22 : .6); }
        if (o.follow) { const q = o.follow(); if (q) m.position.set(q.x, gy(q.x, q.z) - .02, q.z); }
        u.uF.value.x = o.reveal === false ? 0 : typeof o.reveal === 'number' ? sm(o.reveal, o.reveal + .22, k) : sm(.28, .5, k);   // 烧一会儿就从中间让开，看清里面是谁（reveal 给数 = 烧到几成开始让）
        u.uQ.value.set(Math.max(.02, eo(t / rise)), (.55 + .45 * eo(t / .12)) * (1 - .85 * sm(.78, 1, k)), sty === 2 ? .8 : sty === 1 ? .22 : .4, sty);
      });
    };
    const twister = (at, o) => {
      o = o || {}; const p = G(at), r = o.r || .9, h = o.h || 2.6, life = o.life || 1.6, to = o.to ? G(o.to) : null; let last = -1;
      const H = play('twister', o, life, (u, k, t, dt, m) => {
        if (!t) { m.position.copy(p); u.uP.value.set(r, h, o.spin == null ? 6 : o.spin, o.foot || .2); }
        if (to) { m.position.lerpVectors(p, to, sm(.1, .85, k)); m.position.y = gy(m.position.x, m.position.z); }
        u.uQ.value.set(Math.max(.03, eo(t / .3)), sm(.75, 1, k) * .7, 0, o.lit ? 1 : 0);
        if (o.dust !== false && t - last > .07 && k < .85) { last = t; const q = m.position, dc = o.dust || dust(['#c9b28a'])[0]; sprites(['dust1', 'puff1', 'puff3'], 3, () => ({ at: V(q.x, q.y + .1, q.z), orbit: [r * rn(.25, .6), rn(0, 6.3), rn(.2, .9), rn(4, 7), 2.6], size: r * rn(.4, .75), grow: 1.7, life: rn(.5, .9), fadeIn: .15, col: dc, spin: 1 })); }
      });
      H.pos = () => H.obj.position; return H;
    };
    // 刀光：rot 画面里转多少、tilt 往里倒多少（0 正对镜头的弧，1 躺平的弧）、dir 抡的方向
    const slash = (at, o) => {
      o = o || {}; const p = P(at), R = (o.len || 1.6) * .5 / .92, life = o.life || .34, arc = o.arc || 2.3, rot = o.rot || 0, tilt = o.tilt == null ? .55 : o.tilt, dir = o.dir < 0 ? -1 : 1, vel = o.vel;
      return play('slash', o, life, (u, k, t, dt, m) => {
        if (!t) {
          m.position.copy(p); const f = V().subVectors(K.cam.position, p).normalize(), r = V(0, 1, 0).cross(f).normalize(), up = f.clone().cross(r), c = Math.cos(rot), s = Math.sin(rot), a = Math.cos(tilt * 1.35), b = Math.sin(tilt * 1.35);
          const x = r.clone().multiplyScalar(c).addScaledVector(up, s), y = up.clone().multiplyScalar(c).addScaledVector(r, -s); y.multiplyScalar(a).addScaledVector(f, b);
          u.uF.value.copy(x); u.uE.value.copy(y); u.uP.value.set(R, cl((o.width || R * 1.05) / R, .05, 1.05), arc, dir);
        }
        if (vel) m.position.addScaledVector(vel, dt);
        u.uQ.value.set(lerp(-.02, 1.16, eo(k / .5)), lerp(-.55, 1.1, sm(.16, 1, k)), o.push == null ? R : o.push, sm(.4, .6, k));
      });
    };
    // 粗光束：a / b 可以是点、'me' / 'foe'、或者每帧现问的函数
    const PF = at => (typeof at === 'function' ? at : (p => () => p)(P(at)));
    const beam2 = (a, b, o) => {
      o = o || {}; const A = PF(a), B = PF(b), life = o.life || 1, grow = o.grow == null ? .12 : o.grow;
      return play('beam2', o, life, (u, k, t) => {
        const p = A(), q = B(); if (p) u.uF.value.copy(p); if (q) u.uE.value.copy(q);
        if (!t) u.uP.value.set(o.width || .5, calm() ? 0 : o.wobble == null ? .35 : o.wobble, Math.min(6, o.rings == null ? 4 : +o.rings), o.ringSize || 1.5);
        const hd = eo(t / grow), thin = 1 - sm(.82, 1, k); u.uQ.value.set(Math.max(.001, hd), (.7 + .3 * hd) * (1 + .35 * Math.exp(-Math.pow((t - grow) / .06, 2))) * (.04 + .96 * thin), 0, hd >= .98 ? (o.hit == null ? 3.1 : o.hit) : 1.9);
      });
    };
    // 光带：一串点（平滑地连起来）或者 t 0–1 → 点；live: true 每帧重新问（跟着会动的东西）
    const tmpA = V(), tmpB = V();
    const ribbon = (path, o) => {
      o = o || {}; const N = 41, life = o.life || .8; let f = path;
      if (Array.isArray(path)) { const c = new T3.CatmullRomCurve3(path.map(P), false, 'centripetal'); f = (t, out) => c.getPoint(t, out); }
      const fill = (m, tt) => {
        const ps = m.geometry.attributes.position, ts = m.geometry.attributes.aT, X = ps.array, T = ts.array;
        for (let i = 0; i < N; i++) { const q = f(i / (N - 1), tmpA, tt) || tmpA, j = i * 6; X[j] = X[j + 3] = q.x; X[j + 1] = X[j + 4] = q.y; X[j + 2] = X[j + 5] = q.z; }
        for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1) * 6, b = Math.min(N - 1, i + 1) * 6, j = i * 6; tmpB.set(X[b] - X[a], X[b + 1] - X[a + 1], X[b + 2] - X[a + 2]); if (tmpB.lengthSq() < 1e-9) tmpB.set(0, 1, 0); tmpB.normalize(); for (let s = 0; s < 6; s += 3) { T[j + s] = tmpB.x; T[j + s + 1] = tmpB.y; T[j + s + 2] = tmpB.z; } }
        ps.needsUpdate = ts.needsUpdate = true;
      };
      const tail = o.tail == null ? .75 : o.tail;
      return play('ribbon', o, life, (u, k, t, dt, m) => {
        if (!t || o.live) fill(m, t);
        if (!t) u.uP.value.set(o.width || .22, 0, 0, 0);
        const h = o.live ? 1 : lerp(0, 1 + tail, k * (o.ease === false ? 1 : 1 - .25 * (1 - k))); u.uQ.value.set(Math.min(1, h), o.live ? 0 : Math.max(0, h - tail), 0, 0);
        if (o.live) u.uOp.value = (o.opacity == null ? 1 : o.opacity) * (1 - sm(.7, 1, k));
      });
    };
    // 法阵：type = 属性名（图案和颜色跟着走）或者 1–4；layers 1 / 2；贴着高低不平的地
    const CIRC = { normal: 1, fire: 3, water: 2, grass: 3, spark: 4, ice: 1, fight: 3, poison: 2, ground: 3, flying: 2, psychic: 4, bug: 3, rock: 3, ghost: 2, dragon: 1, dark: 4, steel: 1 };
    const drape = (m, p, r) => {   // 把圆盘的高低写进顶点（7×7 个点问地面高度，中间插值）
      const g = m.geometry, ps = g.attributes.position.array, ay = g.attributes.aY, Y = ay.array, n = 7, hs = []; let flat = true;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const y = gy(p.x + (i / (n - 1) * 2 - 1) * r, p.z + (j / (n - 1) * 2 - 1) * r) - p.y; hs.push(y); if (Math.abs(y) > .004) flat = false; }
      for (let i = 0; i < Y.length; i++) { if (flat) { Y[i] = 0; continue; } const x = cl((ps[i * 3] * .5 + .5) * (n - 1), 0, n - 1.001), z = cl((ps[i * 3 + 2] * .5 + .5) * (n - 1), 0, n - 1.001), a = Math.floor(x), b = Math.floor(z), fx = x - a, fz = z - b; Y[i] = lerp(lerp(hs[b * n + a], hs[b * n + a + 1], fx), lerp(hs[b * n + n + a], hs[b * n + n + a + 1], fx), fz); }
      ay.needsUpdate = true;
    };
    const circle = (at, o) => {
      o = Object.assign({}, o); const ty = o.type, tc = K.TYPE_COL && K.TYPE_COL[ty]; if (!o.col && tc) { o.col = tc[0]; if (!o.col2) o.col2 = tc[1]; }
      const p = G(at), r = o.r || (typeof at === 'string' ? .75 + tall(at) * .35 : 1.2), life = o.life || 1.4, a = typeof ty === 'number' ? cl(ty, 1, 4) : CIRC[ty] || 1, b = a % 4 + 1, sp = o.spin == null ? 1 : o.spin;
      return play('circle', o, life, (u, k, t, dt, m) => {
        if (!t) { m.position.copy(p); drape(m, p, r); const c = CELL['circle' + a], d = CELL['circle' + b]; u.uP.value.set(c[0], c[1], d[0], d[1]); u.uE.value.set((o.layers == null ? 2 : o.layers) > 1 ? 1 : 0, 0, 0); }
        const op = eo(t / .34), cls = sm(.84, 1, k); m.scale.setScalar(r * (.7 + .3 * op) * (1 - cls * .25)); u.uQ.value.set(op, t * .8 * sp + (1 - op) * 2, -t * 1.3 * sp - (1 - op) * 3, (o.wall == null ? .5 : o.wall) * r * (1 + cls * 1.4)); u.uOp.value = (o.opacity == null ? 1 : o.opacity) * (1 - cls);
      });
    };
    // 放射线；flat 平铺在地上
    const burstLines = (at, o) => {
      o = o || {}; const p = o.flat ? G(at) : P(at), r = o.r || 1.6;
      return play('lines', o, o.life || .38, (u, k, t, dt, m) => {
        if (!t) { m.position.copy(p); if (o.flat) { m.position.y += .06; m.rotation.set(-Math.PI / 2, 0, 0); } else m.quaternion.copy(K.cam.quaternion); m.scale.setScalar(r * 2); u.uP.value.set(cnt(o.n || 22), o.r0 == null ? .16 : o.r0, o.width || .085, .55); u.uQ.value.set(0, 0, o.flat ? 0 : o.push == null ? r * .6 : o.push, 0); }
      });
    };
    // 陨石（石头 / 冰 / 能量，拖着火尾）：砸到了 resolve。head: 'rock' | 'ice' | 'energy'
    const HEAD = { rock: 0, ice: 1, energy: 2 };
    const meteor = (from, to, o) => new Promise(res => {
      o = Object.assign({ col: '#ff6a1a', col2: '#ffd34a' }, o); const a = P(from), b = P(to), s = (o.size || 1) * .5, T = (o.ms || 620) / 1000, dir = V().subVectors(b, a).normalize(), fire = o.trail !== false; let last = 0, done = false; const fin = () => { if (!done) { done = true; res(b.clone()); } };
      const H = play('meteor', o, T + .1, (u, k, t) => {
        const kk = cl(t / T, 0, 1), e = Math.pow(kk, 1.5); u.uF.value.lerpVectors(a, b, e); u.uE.value.copy(dir);
        u.uP.value.set(s * (.6 + .4 * eo(kk * 4)), (o.tail || 5.5) * (.35 + .65 * eo(kk * 2)), HEAD[o.head] || 0, 1);
        if (fire && t - last > .032) {
          last = t; const q = u.uF.value, sc = s * 1.5;
          sprites(['puff1', 'puff2', 'puff3'], 2, i => ({ at: V(q.x + rn(-.3, .3) * s, q.y + rn(-.3, .3) * s, q.z + rn(-.3, .3) * s).addScaledVector(dir, -s * rn(1.5, 3)), vel: V(rn(-.3, .3), rn(0, .5), rn(-.3, .3)), size: sc * rn(.7, 1.2), grow: 1.8, life: rn(.4, .75), col: o.smoke || '#6b5f66', col2: o.smoke2 || '#b4a8aa', spin: rn(-1, 1) }));
          sprites('embers', 2, () => ({ at: q.clone().addScaledVector(dir, -s * rn(1, 3)), vel: V(rn(-.8, .8), rn(-.4, .8), rn(-.8, .8)), size: sc * rn(.9, 1.6), life: rn(.3, .55), col: o.col, col2: o.col2, rot: rn(0, 6) }));
        }
        if (kk >= 1) { fin(); return true; }
      });
      if (H.done) fin(); else { const t0 = H.stop; H.stop = x => { t0(x); fin(); }; H.at = H.obj.material.uniforms.uF.value; if (o.onStart) o.onStart(H); K.addFx(new T3.Object3D(), T + .12, null, fin); }
    });
    // 巨浪：从 from 推到 to 的一道墙。style: 'water' | 'sand' | 'fire'
    const WST = { water: 0, sand: 1, fire: 2 }, WCOL = { water: ['#1f86e0', '#8fe0ff'], sand: ['#c99a5a', '#f2dca8'], fire: ['#ff5a1f', '#ffc83a'] };
    const wave = (from, to, o) => {
      o = Object.assign({}, o); const st = o.style || 'water', dc = WCOL[st]; if (!o.col) { o.col = dc[0]; o.col2 = o.col2 || dc[1]; }
      const a = G(from), b = G(to), f = V(b.x - a.x, 0, b.z - a.z).normalize(), r = V(-f.z, 0, f.x), w = o.w || 3, h = o.h || 1.6, T = (o.ms || 900) / 1000, life = T + (o.out || .35), c = V(); let last = -1, n9 = 0;
      const H = play('wave', o, life, (u, k, t, dt, m) => {
        const kk = cl(t / T, 0, 1); c.lerpVectors(a, b, o.ease === false ? kk : kk * (.55 + .45 * kk)); c.y = gy(c.x, c.z); m.position.set(c.x, 0, c.z);
        if (!t) { u.uF.value.copy(f); u.uE.value.copy(r); u.uP.value.set(w, h, WST[st], o.curl == null ? (st === 'water' ? 1 : st === 'sand' ? .45 : .3) : o.curl); }
        { const n = 9, ys = []; for (let i = 0; i < n; i++) { const q = (i / (n - 1) - .5) * w; ys.push(gy(c.x + r.x * q, c.z + r.z * q)); } const ay = m.geometry.attributes.aY, Y = ay.array, uv = m.geometry.attributes.uv.array; for (let i = 0; i < Y.length; i++) { const x = cl(uv[i * 2] * (n - 1), 0, n - 1.001), j = Math.floor(x); Y[i] = lerp(ys[j], ys[j + 1], x - j); } ay.needsUpdate = true; }
        u.uQ.value.set(eo(t / .28) * (1 - sm(T, life, t)), 0, 0, 0);
        if (t - last > .07 && t < T) {
          last = t; const N = Math.round(w * 2.2);
          if (st === 'water') {
            sprites(['drop', 'drop', 'foam'], N * 2, i => { const q = rn(-.46, .46) * w, e = 1 - Math.pow(Math.abs(q / w * 2), 3), fo = i % 3 === 2; return { at: V(c.x + r.x * q + f.x * h * .55, gy(c.x + r.x * q, c.z + r.z * q) + h * rn(.7, .95) * e, c.z + r.z * q + f.z * h * .55), vel: V(f.x * rn(1.4, 3.4), rn(.4, 2.4), f.z * rn(1.4, 3.4)), grav: -8, size: fo ? rn(.14, .26) : rn(.1, .2), stretch: fo ? 0 : .05, life: rn(.3, .55), col: o.col, col2: '#e8fbff', layer: 'main' }; });
            if (n9++ % 2 === 0) for (let i = 0; i < 3; i++) { const q = ((i + rn(.2, .8)) / 3 - .5) * w * .84, x = c.x + r.x * q + f.x * h * .62, z = c.z + r.z * q + f.z * h * .62; flip('splash', V(x, gy(x, z), z), { size: h * rn(.55, .85), life: .55, col: o.col, col2: o.col2, push: .2 }); }
          }
          else if (st === 'sand') sprites(['puff1', 'dust1', 'puff3'], N, i => { const q = (i / (N - 1) - .5) * w; return { at: V(c.x + r.x * q + f.x * h * .3, gy(c.x + r.x * q, c.z + r.z * q) + rn(.1, h * .7), c.z + r.z * q + f.z * h * .3), vel: V(f.x * rn(.5, 1.8), rn(.2, 1), f.z * rn(.5, 1.8)), drag: 1.5, size: rn(.5, .95), grow: 1.7, life: rn(.5, .85), col: o.col, col2: o.col2, spin: rn(-1, 1) }; });
          else sprites(['flame1', 'flame2', 'flame3', 'embers'], Math.round(N * .8), i => { const q = rn(-.46, .46) * w, e = 1 - Math.pow(Math.abs(q / w * 2), 3), em = i % 4 === 3, fw = rn(.1, .5); return { at: V(c.x + r.x * q + f.x * h * fw, gy(c.x + r.x * q, c.z + r.z * q) + h * rn(.3, .75) * e, c.z + r.z * q + f.z * h * fw), vel: V(-f.x * rn(.6, 1.8), rn(1.2, 2.6), -f.z * rn(.6, 1.8)), size: h * rn(.6, 1.15), grow: em ? 1.2 : .45, life: rn(.26, .46), col: o.col, col2: o.col2, anchor: em ? 0 : .3, stretch: em ? 0 : .04, layer: 'main' }; });
        }
      });
      H.pos = () => H.obj.position; H.at = c; return H;
    };
    // 缠身：裹着一只怪兽（或者一个点）的一层焰。style: 'aura' 往上窜的焰、'shield' 光罩、'ice' 壳
    const XST = { aura: 0, shield: 1, ice: 2 };
    const wrap = (side, o) => {
      o = o || {}; const isS = typeof side === 'string', h = o.h || (isS ? tall(side) : 1.2), w = o.w || h * .62, st = XST[o.style] || 0, tc = K.TYPE_COL && K.TYPE_COL[o.type]; if (tc && !o.col) o = Object.assign({}, o, { col: tc[0], col2: o.col2 || tc[1] });
      const life = o.life || 1.2, fp = V(); let last = 0;
      return play('wrap', o, life, (u, k, t, dt, m) => {
        const p = isS ? who('feet', side) : P(side); fp.copy(p); if (isS) fp.y = gy(p.x, p.z); m.position.set(fp.x, fp.y + (isS ? h * .5 : 0), fp.z);
        if (!t) u.uP.value.set(w, h * .56, st ? .06 : o.pull == null ? .9 : o.pull, st);
        u.uQ.value.set(eo(t / .25) * (1 - sm(.78, 1, k)), 0, 0, 0);
        if (o.motes !== false && t - last > .06 && k < .8) { last = t; sprites(st === 2 ? ['flake', 'star4'] : ['embers', 'star4', 'spark'], 2, () => { const a = rn(0, TAU); return { at: V(fp.x + Math.cos(a) * w * rn(.7, 1.1), fp.y + rn(0, h * .6), fp.z + Math.sin(a) * w * rn(.7, 1.1)), vel: V(0, rn(.8, 1.8), 0), size: rn(.1, .3), life: rn(.4, .8), col: o.col || '#ffffff', col2: o.col2, layer: 'top' }; }); }
      });
    };

    // ======================== 实心的：碎块、地刺 ========================
    const SG = {};
    const solidMat = (vs, D, o) => { const m = new T3.ShaderMaterial({ uniforms: { uT: { value: 0 }, uC: { value: V() }, uC2: { value: V() }, uH: { value: V() }, uP: { value: new T3.Vector4() }, uQ: { value: new T3.Vector4() }, uN: noiseTex(), uA }, vertexShader: vs, fragmentShader: SOLID_FS }); blendOn(m); m.blendDst = 200; m.userData.pool = 'bfk'; own.push(m); return m; };
    const dye = (u, D, o) => { const a = rgb(o.col || D.col), b = o.col2 ? rgb(o.col2) : o.col ? brighter(a).map((x, i) => lerp(a[i], x, .62)) : rgb(D.col2), h = hotOf(b); u.uC.value.set(a[0], a[1], a[2]); u.uC2.value.set(b[0], b[1], b[2]); u.uH.value.set(h[0], h[1], h[2]); u.uP.value.set(o.glow == null ? D.glow : o.glow, D.tex[0], D.tex[1] * (o.texScale || 4), 0); };
    const DPOOL = {}, DCAP = 40, mtx = new T3.Matrix4(), qt = new T3.Quaternion(), qs = new T3.Quaternion(), vs3 = V();
    const debMesh = kind => { const p = DPOOL[kind] || (DPOOL[kind] = []); let m = p.pop(); if (m) return m; const D = DEB[kind]; let g = SG['d' + kind]; if (!g) { g = SG['d' + kind] = D.geo(T3); g.userData.shared = true; own.push(g); } m = new T3.InstancedMesh(g, solidMat(DEBRIS_VS), DCAP); m.frustumCulled = false; m.renderOrder = RO - 1; m.userData.kind = kind; m.instanceMatrix.setUsage && m.instanceMatrix.setUsage(35048); own.push(m); return m; };
    // 会落地弹跳的碎块：地有多高问 stage.y，滚几下停住，最后缩没
    const debris = (at, n, o) => {
      o = o || {}; const kind = DEB[o.geo] ? o.geo : 'rock', D = DEB[kind], p0 = P(at), N = Math.min(DCAP, cnt(n || 14)), m = debMesh(kind), u = m.material.uniforms; dye(u, D, o);
      const sp = o.speed == null ? 3 : o.speed, up = o.up == null ? 3.6 : o.up, size = o.size || .2, life = o.life || 1.3, bo = o.bounce == null ? D.m : o.bounce, dir = o.dir, L = [];
      for (let i = 0; i < N; i++) {
        const a = (i + Math.random()) / N * TAU, s = sp * rn(.3, 1.05), v = V(Math.cos(a) * s, up * rn(.5, 1.15), Math.sin(a) * s); if (dir) v.addScaledVector(dir, sp * rn(.2, .9));
        const ax = V(rn(-1, 1), rn(-1, 1), rn(-1, 1)).normalize(), big = i % 5 === 0 ? 1.55 : 1, r = (o.spread == null ? .25 : o.spread);
        L.push({ p: V(p0.x + Math.cos(a) * r * rn(0, 1), p0.y + rn(0, r), p0.z + Math.sin(a) * r * rn(0, 1)), v, q: new T3.Quaternion().setFromAxisAngle(ax, rn(0, TAU)), ax, w: rn(5, 14) * (Math.random() < .5 ? -1 : 1), s: size * rn(.45, 1.1) * big, sy: rn(.75, 1.3), g: gy(p0.x, p0.z), n: 0, end: life * rn(.78, 1) });
      }
      m.count = N; let t = -(o.delay || 0); m.visible = t >= 0;
      const put = () => { for (let i = 0; i < N; i++) { const c = L[i], k = c.s * (1 - sm(c.end - .24, c.end, t)); vs3.set(k, k * c.sy, k); mtx.compose(c.p, c.q, vs3); m.setMatrixAt(i, mtx); } m.instanceMatrix.needsUpdate = true; };
      put();
      K.addFx(m, 1e9, (obj, k, dt) => {
        t += dt; if (t < 0) return false; m.visible = true; u.uT.value = t; dt = Math.min(dt, .05);
        for (let i = 0; i < N; i++) {
          const c = L[i]; if (c.n > 4) continue; c.v.y -= (o.grav == null ? 13 : o.grav) * dt; c.p.addScaledVector(c.v, dt); qs.setFromAxisAngle(c.ax, c.w * dt); c.q.premultiply(qs);
          if ((c.f = (c.f || 0) + 1) % 4 === 0) c.g = gy(c.p.x, c.p.z);
          const fl = c.g + c.s * .3; if (c.p.y < fl && c.v.y < 0) { c.p.y = fl; c.n++; c.v.y *= -bo * rn(.7, 1.2); c.v.x *= .62; c.v.z *= .62; c.w *= .5; if (Math.abs(c.v.y) < .5) c.n = 9; }
        }
        put(); return t >= life;
      }, () => { m.visible = true; DPOOL[kind].push(m); });
      if (!m.parent) { if (!DPOOL[kind].includes(m)) DPOOL[kind].push(m); } else if (D.glow < .5) m.layers.disable(1);
      return N;
    };
    // 地刺：一圈（r）或一排（dir，从 at 往前一根根冒），冲出来、停一下、缩回去（shatter: 碎掉）
    const SPOOL = {}, SCAP = 28;
    const spkMesh = kind => {
      const p = SPOOL[kind] || (SPOOL[kind] = []); const m0 = p.pop(); if (m0) return m0; const D = SPK[kind]; let g = SG['s' + kind]; if (!g) { g = SG['s' + kind] = D.geo(T3); own.push(g); }
      const h = new T3.BufferGeometry(); h.isInstancedBufferGeometry = true; h.instanceCount = 0; h.userData.shared = true; h.setAttribute('position', g.attributes.position); h.setAttribute('normal', g.attributes.normal); ['aQ', 'aZ'].forEach(n => h.setAttribute(n, new T3.InstancedBufferAttribute(new Float32Array(SCAP * 4), 4)));
      const m = new T3.Mesh(h, solidMat(SPIKE_VS)); m.frustumCulled = false; m.renderOrder = RO - 1; m.userData.kind = kind; own.push(h); return m;
    };
    const spikes = (at, o) => {
      o = o || {}; const kind = SPK[o.geo] ? o.geo : 'rock', D = SPK[kind], p0 = G(at), n = Math.min(SCAP, cnt(o.n || 9)), m = spkMesh(kind), u = m.material.uniforms, Q = m.geometry.attributes.aQ, Z = m.geometry.attributes.aZ, H = o.h || 1.2, r = o.r == null ? .8 : o.r, life = o.life || 1.1, th = o.thick || .42; dye(u, D, Object.assign({ texScale: 2 }, o));
      const d = o.dir ? V(o.dir.x, 0, o.dir.z).normalize() : null, pts = []; let step = o.step == null ? .035 : o.step;
      for (let i = 0; i < n; i++) {
        let x, z, lx, lz, h, w, del;
        if (d) { const k = (i + .5) / n, sd = (i % 2 ? 1 : -1) * rn(.02, .16) * (1 + k), L = (o.len || r * 4) * k; x = p0.x + d.x * L - d.z * sd; z = p0.z + d.z * L + d.x * sd; h = H * lerp(.55, 1.15, k) * rn(.85, 1.1); lx = d.x * rn(.1, .4) - d.z * sd; lz = d.z * rn(.1, .4) + d.x * sd; del = i * step; } else {
          const ctr = i === 0 && o.center !== false && n > 4, a = i * 2.39996 + rn(-.2, .2), ring = n > 12 && i % 3 === 0 ? .5 : 1, R = ctr ? 0 : r * ring * rn(.85, 1.1); x = p0.x + Math.cos(a) * R; z = p0.z + Math.sin(a) * R; h = H * (ctr ? 1.25 : rn(.62, 1) * (ring < 1 ? 1.15 : 1)); const ln = ctr ? .05 : (o.inward ? -1 : 1) * rn(.25, .55); lx = Math.cos(a) * ln; lz = Math.sin(a) * ln; del = ctr ? 0 : i * step * .6;
        }
        w = h * th * rn(.85, 1.2) + .04; const y = gy(x, z) - .02; Q.array.set([x, y, z, del + (o.delay || 0)], i * 4); Z.array.set([lx, lz, h, w], i * 4); pts.push([x, y, z, h, del]);
      }
      Q.needsUpdate = Z.needsUpdate = true; m.geometry.instanceCount = n; u.uT.value = 0; u.uQ.value.set(o.rise || .16, o.shatter ? 99 : life - .26, 0, 0);
      if (o.crack !== false && !d) sprite('crack', V(p0.x, p0.y + .05, p0.z), { flat: true, size: r * 3.1, life: life + .25, fadeIn: .05, fadeOut: .8, rot: rn(0, 6), opacity: .8, delay: o.delay || 0 });
      let t = 0, k0 = 0; const dustC = o.dust === undefined ? (kind === 'ice' ? ['#bfe9ff', '#ffffff'] : kind === 'crystal' ? ['#c9a8ff', '#ffffff'] : dust(['#b79f7d', '#efe0bf'])) : o.dust;
      K.addFx(m, 1e9, (obj, k, dt) => {
        t += dt; const tt = t - (o.delay || 0); u.uT.value = t;
        if (dustC) while (k0 < n && tt >= pts[k0][4]) { const q = pts[k0++]; if (k0 % 2 || n < 8) sprites(['dust1', 'puff1'], 2, () => ({ at: V(q[0] + rn(-.12, .12), q[1] + .08, q[2] + rn(-.12, .12)), vel: V(rn(-.7, .7), rn(.5, 1.3), rn(-.7, .7)), drag: 3, size: q[3] * rn(.35, .6), grow: 1.7, life: rn(.35, .6), col: dustC[0], col2: dustC[1] })); }
        if (o.shatter && tt >= life) { const c = V(); let i = 0; for (const q of pts) if (i++ % 3 === 0) c.set(q[0], q[1] + q[3] * .4, q[2]), debris(c, Math.ceil(14 / Math.ceil(n / 3)) + 3, { geo: D.deb, col: o.col, col2: o.col2, speed: 2.4, up: 2.6, size: H * .16, life: .9, spread: .2 }); return true; }
        return tt >= life;
      }, () => { m.geometry.instanceCount = 0; SPOOL[kind].push(m); });
      if (!m.parent) { if (!SPOOL[kind].includes(m)) SPOOL[kind].push(m); } else if (D.glow < .5) m.layers.disable(1);
      return pts.map(q => V(q[0], q[1], q[2]));
    };

    // ======================== 合成好的大场面 ========================
    const later = (s, fn) => { if (s <= 0) { fn(); return; } const o = new T3.Object3D(); K.addFx(o, s, null, fn); };   // 按特效时间算的「过一会儿」（放慢、停顿都跟着）；战斗收摊时也会叫到，所以 fn 里只许放特效
    const alive = { v: true };
    const after = (s, fn) => later(s, () => { if (alive.v && !gone.v) fn(); });
    // 爆炸：白芯闪 → 火球（翻页动画，大招再炸两三朵）→ 球壳 + 放射线 → 贴地冲击波 → 火星、碎块 → 往上翻的烟 → 光、抖动、焦痕
    // back：炸在一只怪兽身上（大招打中）——火球、星、放射线从一开始就在它身后，挨打的那只的轮廓一直挡在前面看得清；前面只留一小团一闪就没的白芯，球壳淡一点、灯暗一点
    const boom = (at, o) => {
      o = Object.assign({ col: '#ff6a1a', col2: '#ffd34a', r: 1, tier: 1 }, o); const p = P(at), r = o.r, T = o.tier, g = gy(p.x, p.z), low = o.ground !== false && p.y - g < r * 1.3, c = { col: o.col, col2: o.col2 }, bk = !!o.back, pb = -Math.max(1, r * 1.2);
      sprite('blast1', p, Object.assign({ size: r * (bk ? .7 : 1.2), grow: 1.7, life: bk ? .08 : .11, hot: .55, push: r, rot: rn(0, 6), layer: 'top' }, c)); sprite('star8', p, Object.assign({ size: r * (o.star || 3), grow: 1.2, life: .16, push: bk ? pb : r, rot: rn(0, 1), layer: 'top' }, c));
      const K2 = o.flip || 'boom'; flip(K2, p, Object.assign({ size: r * 3.1, life: (bk ? .5 : .8) + r * .12, rot: rn(-.4, .4), push: bk ? pb : r * .8, reveal: !bk }, c));
      if (T > 0) { const n = T > 1 ? 3 : 2; for (let i = 0; i < n; i++) { const a = i / n * TAU + rn(0, 1), d = r * rn(.55, .85); flip(K2, V(p.x + Math.cos(a) * d, Math.max(g + r * .3, p.y + rn(-.2, .5) * r), p.z + Math.sin(a) * d * .6), Object.assign({ size: r * rn(1.3, 1.9), life: rn(.6, .8), delay: .05 + i * .06, rot: rn(0, 6), push: bk ? pb : r, reveal: !bk }, c)); } }
      if (T > 0) shell(p, Object.assign({ r0: r * .35, r1: r * 1.9, life: .34, noise: .7, cover: bk ? .2 : .55, opacity: bk ? .5 : .85 }, c));
      burstLines(p, Object.assign({ r: r * (1.7 + T * .25), n: 16 + T * 6, life: .34, r0: .07 }, bk ? { push: pb } : {}, c));
      if (low) { if (T > 0) dome(p, { col: o.dustCol || o.col, col2: o.col2, r: r * (2 + T * .4), life: .5, h: .38, opacity: .8 }); sprite('ring', V(p.x, g + .06, p.z), Object.assign({ flat: true, size: r * 1.2, grow: 4.2, life: .42, layer: 'main' }, c)); }
      sprites(['streak'], 10 + T * 7, i => { const a = rn(0, TAU), e = rn(-.15, 1.2), s = r * rn(2.6, 5.4); return Object.assign({ at: p, vel: V(Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 1, Math.sin(a) * Math.cos(e) * s), grav: -7, drag: 1.4, size: r * rn(.16, .3), stretch: .34, life: rn(.4, .8), layer: 'top', aspect: .8 }, c); });
      sprites(['embers', 'spark', 'star4'], 8 + T * 6, i => Object.assign({ at: V(p.x + rn(-.5, .5) * r, p.y + rn(-.3, .4) * r, p.z + rn(-.5, .5) * r), vel: V(rn(-1, 1), rn(.8, 2.6), rn(-1, 1)), drag: 1, size: r * (i % 3 ? rn(.08, .16) : rn(.5, .9)), life: rn(.6, 1.2), delay: rn(.05, .25), spin: rn(-3, 3) }, c));
      if (o.smoke !== false) { const s1 = o.smoke || '#9d8f88', s2 = o.smoke2 || '#e6dcd0'; const n = 5 + T * 4; sprites(['puff1', 'puff2', 'puff3'], n, i => { const a = i / n * TAU, d = r * rn(.3, 1); return { at: V(p.x + Math.cos(a) * d, p.y + rn(-.2, .4) * r, p.z + Math.sin(a) * d), vel: V(Math.cos(a) * r * rn(.5, 1.5), rn(.5, 1.5) * r, Math.sin(a) * r * rn(.5, 1.5)), drag: 2.2, grav: .5, size: r * rn(.7, 1.2), grow: 1.75, life: rn(.8, 1.35), delay: rn(.12, .28), fadeIn: .12, col: s1, col2: s2, spin: rn(-.6, .6), push: -.9 }; }); if (T > 1) flip('smoke', V(p.x, p.y + r * .2, p.z), { size: r * 2.5, life: 1.3, opacity: .94, delay: .26, grow: 1.45, vel: V(0, r * 1.2, 0), drag: 1, col: s1, col2: s2, push: -1.2, fadeOut: .5, anchor: 0 }); }
      const ck = chunk(); if (o.geo !== false) debris(V(p.x, Math.max(p.y, g + .15), p.z), 7 + T * 7, { geo: o.geo || ck.geo, col: o.chunkCol || (o.geo ? undefined : ck.col), speed: r * 2.6, up: 3 + r * 1.3, size: .1 + r * .09, life: 1.35 });
      safe('light', p, { col: o.col, r: r * 4, k: 1, intensity: bk ? 3 : 10, life: .5 }); safe('distort', p, { r: r * 2, amt: .5 + T * .25, life: .45, ring: true });
      if (low) { stage('shock', p, { r: r * 3, amt: .4 + T * .3 }); if (o.scar !== false && T > 0) stage('scar', p, { kind: o.scar || 'scorch', r: r * 1.15, col: o.col }); }
      if (o.shake !== false && !calm()) safe('shake', .05 + T * .05 + r * .03);
    };
    // 蓄力：四周的光丝往里吸、脚下法阵亮起来、身前的光球越长越大、往上飘的光点；返回 { stop }（出招那一刻调 stop 就收）
    const charge = (side, o) => {
      o = Object.assign({}, o); const tc = K.TYPE_COL && K.TYPE_COL[o.type]; if (!o.col) { o.col = tc ? tc[0] : '#9be7ff'; o.col2 = o.col2 || (tc ? tc[1] : '#ffffff'); }
      const isS = typeof side === 'string', T = o.life || .8, tier = o.tier == null ? 1 : o.tier, h = isS ? tall(side) : 1, R = o.r || .9 + h * .5, fwd = isS ? V().subVectors(P(side === 'me' ? 'foe' : 'me'), P(side)).setY(0).normalize().multiplyScalar(.3 + h * .3) : V(), c = { col: o.col, col2: o.col2 }, at = typeof o.at === 'function' ? o.at : () => (o.at ? P(o.at) : P(side).add(fwd)), p = at(), g = G(side), hs = []; let off = false;
      const orb = o.orb == null ? .34 + tier * .14 : o.orb;
      if (orb) hs.push(sprite('glow', p, Object.assign({ size: orb * .6, grow: 5.5, life: T, fadeOut: .93, push: .5, opacity: .8 }, c)), sprite('swirl', p, Object.assign({ size: orb * .5, grow: 4, life: T, spin: -9, fadeIn: .1, fadeOut: .93, push: .5 }, c)), sprite('orb', p, Object.assign({ size: orb * .3, grow: 4.2, life: T, fadeOut: .95, push: .55 }, c)));
      if (tier > 0 && o.circle !== false) hs.push(circle(side, Object.assign({ type: o.type, r: R * .95, life: T + .25, wall: .35 + tier * .2 }, c)));
      if (tier > 1 && isS) hs.push(wrap(side, Object.assign({ life: T, pull: .8, motes: false }, c)));
      sprites('streak', 12 + tier * 8, i => { const a = rn(0, TAU), d = rn(.12, .38) * Math.min(1, T); return Object.assign({ at: p, suck: [R * rn(.9, 1.5), a, rn(-.4, 1.1) * R, rn(1.5, 4)], stretch: .26, aspect: 1.1, size: rn(.2, .38), life: rn(.3, .5), delay: Math.max(0, i / (12 + tier * 8) * (T - d)), fadeIn: .3, fadeOut: .8 }, c); });
      const n = 8 + tier * 6; sprites(['star4', 'spark', 'orb'], n, i => { const a = rn(0, TAU), d = R * rn(.3, 1); return Object.assign({ at: V(g.x, g.y + .05, g.z), orbit: [d, a, rn(.6, 1.7), rn(-1.5, 2.5), .5], size: rn(.07, .17), life: rn(.5, .85), delay: rn(0, Math.max(.05, T - .4)), fadeIn: .2, layer: 'top' }, c); });
      const rings = Math.max(1, Math.round(T / .3)); for (let i = 0; i < rings; i++) sprite('ring', V(g.x, g.y + .06, g.z), Object.assign({ flat: true, size: R * 2.4, grow: .12, life: .34, delay: i * (T - .34) / rings, fadeIn: .5, fadeOut: .85, opacity: .8 }, c));
      if (typeof o.at === 'function') K.addFx(new T3.Object3D(), T, () => { if (off) return true; const q = at(); if (q) hs.forEach(x => x.move && x.move(q)); });
      safe('light', p, { col: o.col, r: R * 2.5, k: .6, intensity: 6, life: T });
      return { stop(s) { off = true; hs.forEach(x => x.stop(s == null ? .1 : s)); } };
    };
    // 从天上砸下来一片（一次画完）：name 'fireball' 流星 | 'star4' 星 | 'shard1' 冰锥 | 'drop' 雨 | 'slash2' 箭 | 'leaf1' …；落地各溅一下。全落完 resolve
    const RDEF = { fireball: { size: .85, rot: 0, hit: 'boom', geo: 1 }, shard1: { size: .6, hit: 'frost' }, crystal: { size: .6, hit: 'frost' }, shard2: { size: .6, hit: 'burst' }, drop: { size: .26, hit: 'splash' }, star4: { size: .6, hit: 'burst' }, star8: { size: .6, hit: 'burst' }, slash2: { size: .8, hit: 'burst' }, scale: { size: .4, hit: 'burst' }, arc1: { size: .9, hit: 'zap' } };
    const rain = (at, o) => new Promise(res => {
      o = Object.assign({ name: 'fireball', n: 14, r: 1.5, h: 4.5, ms: 1200, col: '#ff6a1a', col2: '#ffd34a' }, o); const D = RDEF[o.name] || { size: .5, hit: 'burst' }, c = G(at), N = cnt(o.n), fall = o.fall || .42, size = o.size || D.size, sl = o.slant || V(-.28, 0, .1), span = Math.max(.05, o.ms / 1000 - fall), col = { col: o.col, col2: o.col2 }, hits = [];
      const along = o.name !== 'star4' && o.name !== 'star8';
      sprites(o.name, o.n, (i, n) => {
        const a = i * GOLD, d = Math.sqrt((i + .5) / n) * o.r, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = gy(x, z) + .06, del = span * (i / Math.max(1, n - 1)) + rn(0, .05), H = o.h * rn(.9, 1.15), v = V(-sl.x * H / fall, -H / fall, -sl.z * H / fall);
        hits.push([del + fall, x, y, z]); return Object.assign({ at: V(x + sl.x * H, y + H, z + sl.z * H), vel: v, life: fall, delay: del, size: size * rn(.8, 1.2), mode: along ? 2 : 0, stretch: along ? (o.stretch == null ? .035 : o.stretch) : 0, spin: along ? 0 : 9, fadeOut: .98, fadeIn: .15, erode: 0, layer: 'main', hot: along ? 1 : .5 }, col);
      });
      hits.sort((a, b) => a[0] - b[0]); let t = 0, j = 0, done = false; const fin = () => { if (!done) { done = true; res(); } };
      const ob = new T3.Object3D(), every = Math.max(1, Math.ceil(hits.length / 12)), kindH = o.hit === undefined ? D.hit : o.hit, hk = FDEF[kindH] ? kindH : null;
      K.addFx(ob, span + fall + .3, (q, k, dt) => {
        t += dt; while (j < hits.length && hits[j][0] <= t) {
          const h = hits[j++], p = V(h[1], h[2], h[3]), big = j % every === 0;
          if (hk) flip(hk, V(p.x, p.y + (FDEF[hk].ay ? 0 : size * .35), p.z), Object.assign({ size: size * rn(1.3, 1.9), life: FDEF[hk].life * .6, reveal: !FDEF[hk].ay, rot: FDEF[hk].ay ? 0 : rn(0, 6) }, hk === 'boom' || hk === 'burst' || o.col ? col : {}));
          sprite('ring', p, Object.assign({ flat: true, size: size * .5, grow: 4, life: .3, opacity: .9 }, col));
          sprites(['streak'], 4, () => Object.assign({ at: p, vel: V(rn(-2.4, 2.4), rn(1.4, 3.6), rn(-2.4, 2.4)), grav: -9, size: size * .22, stretch: .3, aspect: .5, life: rn(.25, .45) }, col));
          if (big && D.geo) debris(p, 4, { geo: chunk().geo, col: chunk().col, speed: 1.6, up: 2.4, size: .12, life: .8 });
          if (o.onHit) { try { o.onHit(p, j - 1, hits.length); } catch (e) { /* 忽略 */ } }
        }
        if (j >= hits.length) { fin(); return true; }
      }, fin);
      if (!ob.parent) fin();
    });

    // ======================== 招式积木（三个特效库共用） ========================
    const wait = ms => K.tween(ms, () => {});
    // 世界里的方向 v 在画面上是几度（图的右边 = 0）：朝右画的图要对着飞的方向时用
    const aim = v => { const e = K.cam.matrixWorld.elements; return Math.atan2(v.x * e[4] + v.y * e[5] + v.z * e[6], v.x * e[0] + v.y * e[1] + v.z * e[2]); };
    // 脚下一圈的第 i 个点（贴地）：r 半径，dy 抬高
    const around = (at, r, i, n, dy) => { const g = G(at), a = (i + .5) / n * TAU, x = g.x + Math.cos(a) * r, z = g.z + Math.sin(a) * r * .8; return V(x, gy(x, z) + (dy || 0), z); };
    // 一串东西从 from 飞到 to：{ n 几个, gap 隔多久, ms 飞多久, on 第几个打中算命中, spread 散开, arc 往上拱, curve 往两边拐, size, name（可以是数组）, art: 'sprite' 用灰图,
    //   rot 在朝向上再转多少（null = 不管朝向）, spin, col, col2, mirror, ease, trail: { names, every 毫秒, size, life, art, col, col2, grav }, ribbon: { col, col2, width }, onHit(落点, 第几个, 一共) } → 打中那一下
    function volley(from, to, o) {
      const n = o.n || 1, ms = o.ms || 300, A = typeof from === 'function' ? null : P(from), B = P(to), dir = V().subVectors(B, A || P(from())).setY(0).normalize(), lat = V(-dir.z, 0, dir.x), names = Array.isArray(o.name) ? o.name : [o.name], res = [];
      const one = i => {
        if (gone.v) return null;
        const a = (A || P(from())).clone(), sp = o.spread || 0, b = B.clone().addScaledVector(lat, rn(-sp, sp)); b.y += rn(-sp, sp) * .8;
        const cv = (o.curve || 0) * (i % 2 ? 1 : -1), up = (o.arc || 0) * rn(.8, 1.2), mid = a.clone().lerp(b, .5).addScaledVector(lat, cv * rn(.7, 1.1)); mid.y += up; const p = a.clone(), q = V();
        const at = k => { const u = 1 - k; return p.set(u * u * a.x + 2 * u * k * mid.x + k * k * b.x, u * u * a.y + 2 * u * k * mid.y + k * k * b.y, u * u * a.z + 2 * u * k * mid.z + k * k * b.z); };
        const nm = names[i % names.length], spr = o.art === 'sprite' ? sprite : paint, rot = o.rot === null || o.rot === undefined ? (o.spin ? rn(0, 6) : 0) : aim(q.subVectors(b, a)) + o.rot;
        const h = spr(nm, p.clone(), { size: (o.size || .8) * rn(.9, 1.1), from: o.from || .5, life: ms / 1000 + .2, fadeOut: .95, erode: 0, rot, spin: o.spin || 0, col: o.col, col2: o.col2, mirror: o.mirror, center: true, push: .3, layer: o.layer, mix: o.mix });
        const T = o.trail; let acc = 0, lk = 0, live = true;
        if (o.ribbon && K.trail) K.trail(() => (live ? p : null), Object.assign({ width: .2, life: .22, max: 2, cover: .6 }, o.ribbon));
        return K.tween(ms, k => {
          at(o.ease ? o.ease(k) : k); h.move(p); acc += (k - lk) * ms; lk = k;
          if (T && acc >= (T.every || 24)) { acc = 0; const f = T.art === 'paint' ? paint : sprite, N = Array.isArray(T.names) ? T.names : [T.names]; f(N[Math.random() * N.length | 0], p.clone().add(V(rn(-.07, .07), rn(-.07, .07), rn(-.07, .07))), { size: (T.size || .3) * rn(.75, 1.2), life: T.life || .35, grow: T.grow == null ? .4 : T.grow, rot: rn(0, 6), spin: rn(-4, 4), col: T.col, col2: T.col2, grav: T.grav || 0, vel: T.grav || T.drift ? V(rn(-.4, .4), rn(0, .5), rn(-.4, .4)) : null, push: 0, center: true, cover: T.cover }); }
        }).then(() => { live = false; h.stop(.04); if (!gone.v && o.onHit) { try { o.onHit(p.clone(), i, n); } catch (e) { /* 忽略 */ } } });
      };
      for (let i = 0; i < n; i++) res.push(i && o.gap ? wait(i * o.gap).then(() => one(i)) : one(i));
      return Promise.resolve(res[Math.min(n - 1, o.on == null ? (n > 2 ? 1 : 0) : o.on)]);
    }
    // 沿着地一路冒过去：fn(点, 第几个, 一共)；走完 resolve
    function march(from, to, n, ms, fn) {
      const a = G(from), b = G(to);
      for (let i = 0; i < n; i++) wait(ms * (i + .6) / n).then(() => { if (gone.v) return; const k = (i + 1) / n, x = lerp(a.x, b.x, k), z = lerp(a.z, b.z, k); try { fn(V(x, gy(x, z), z), i, n); } catch (e) { /* 忽略 */ } });
      return wait(ms);
    }

    // ======================== 预热、收摊 ========================
    // 预热用的替身：同一份着色器 + 同一张图，缩得很小；预热完从场景拿走时自己回池子
    function warmQuad(type, name) {
      const b = batch(type === 'spr' ? (name === 'atlas' ? 'main' : name) : name), pt = name === 'paint', g = instGeo(1), A = g.attributes.aA.array, B = g.attributes.aB.array, C = g.attributes.aC.array; g.instanceCount = 1; g.userData.shared = false;
      A.set([0, -3, 0, -1, 0, 0, 0, 1e9, .001, 1, 0, 0, 0, 0, 0, 1]); B.set([1, 1, 1, 1, 1, 1, 1, .01, 0, 0, 0, 0, 0, 1, 0, 1]); C.set([0, -99, .5, type === 'spr' ? (pt ? 1 : 0) : FDEF[name].kd]);
      // 共用的那几份面片顶点不能跟着一起释放：自己抄一份
      ['position', 'uv'].forEach(n => g.setAttribute(n, g.attributes[n].clone())); g.setIndex(g.index.clone());
      const m = new T3.Mesh(g, b.m.material); m.frustumCulled = false; m.renderOrder = RO; return m;
    }
    const back = (m, fn) => { m.removeFromParent = function () { delete this.removeFromParent; T3.Object3D.prototype.removeFromParent.call(this); fn(m); }; return m; };
    const fxWarm = [
      () => { noiseStep(NS / 4); texOf('atlas'); texOf('paint'); FLIPS.forEach(texOf); }, () => { noiseStep(NS / 4); }, () => { noiseStep(NS / 4); }, () => { noiseStep(); noiseTex(); Object.keys(LAYER).forEach(batch); },
      () => warmQuad('spr', 'atlas'), () => warmQuad('spr', 'paint'), ...FLIPS.map(n => () => warmQuad('flip', n)),
      ...Object.keys(KIND).map(k => () => { const m = take(k), u = m.material.uniforms; u.uT.value = .2; u.uK.value = .3; u.uOp.value = .01; u.uP.value.set(1, 1, 1, 1); u.uQ.value.set(1, 1, 1, 1); u.uF.value.set(0, -3, 0); u.uE.value.set(1, 0, 0); m.position.set(0, -3, 0); if (k === 'ribbon' || k === 'beam2' || k === 'meteor') u.uP.value.set(.001, 0, 0, 0); return back(m, q => { q.position.set(0, 0, 0); give(q); }); }),
      ...Object.keys(DEB).map(k => () => { const m = debMesh(k); m.count = 1; mtx.compose(V(0, -3, 0), qt, vs3.set(.001, .001, .001)); m.setMatrixAt(0, mtx); m.instanceMatrix.needsUpdate = true; return back(m, q => { q.scale.set(1, 1, 1); q.position.set(0, 0, 0); DPOOL[k].push(q); }); }),
      ...Object.keys(SPK).map(k => () => { const m = spkMesh(k); m.geometry.attributes.aQ.array.set([0, -3, 0, 0]); m.geometry.attributes.aZ.array.set([0, 0, .001, .001]); m.geometry.instanceCount = 1; m.material.uniforms.uT.value = .5; m.material.uniforms.uQ.value.set(.1, 99, 0, 0); return back(m, q => { q.scale.set(1, 1, 1); q.position.set(0, 0, 0); q.geometry.instanceCount = 0; SPOOL[k].push(q); }); }),
    ];
    // 环境光：天黑了 / mood 压暗了，烟和石头跟着暗（发光的不变）。CORE 在 mood 里调
    const ambient = (r, g, b) => { if (typeof r === 'number') uA.value.set(r, g == null ? r : g, b == null ? r : b); else { const c = rgb(r || '#ffffff'); uA.value.set(c[0], c[1], c[2]); } };
    // 这个渲染器不要了（改画质、彻底关掉）：池子里的都释放
    const fxDispose = () => { gone.v = true; alive.v = false; own.splice(0).forEach(x => { try { x.dispose && x.dispose(); } catch (e) { /* 忽略 */ } }); };
    const fxInfo = () => ({ real: Object.keys(TX).filter(n => TX[n].real), batches: Object.keys(BT).map(k => [k, BT[k].hi, BT[k].live]), made: Object.assign({}, COUNT), own: own.length });

    return { sprite, sprites, paint, paints, aim, volley, march, around, flip, shell, dome, pillar, twister, slash, beam2, ribbon, debris, meteor, circle, spikes, boom, charge, burstLines, rain, wave, wrap, ambient, fxWarm, fxDispose, fxInfo, ...(K.later ? null : { later: (ms, fn) => after(ms / 1000, fn) }) };   // later(毫秒, 做什么)：新核心自己有，用它的
  };
  // 预热：一步做一样（核心按顺序叫，kit 上没有 fxWarm 的老核心就跳过）
  for (let i = 0; i < 4 + 2 + FLIPS.length + Object.keys(KIND).length + Object.keys(DEB).length + Object.keys(SPK).length; i++) BFX.warm.push(kit => (kit.fxWarm && kit.fxWarm[i] ? kit.fxWarm[i]() : null));
  // 先把图下好、解好码（进大地图时可以早点叫，开战就不用等）：half = 省电档
  BFX.preload = quality => { const no = () => {}, qi = quality === 'low' ? 0 : quality === 'mid' ? 1 : 2; loadImg('atlas', halfOf('atlas', qi), no); loadImg('paint', halfOf('paint', qi), no); FLIPS.forEach(n => loadImg('flip-' + n, halfOf(n, qi), no)); };
  // ---------- 特效库开头都要的几样：两边的位置、身高、方向 ----------
  //   A 出招点、B 命中点、f / F 自己 / 对手的脚下、h / H 自己 / 对手多高、q 对手多大（画多大的图就乘它）、lat 左右方向、mir 朝左打（朝右画的图要翻）、
  //   scr(x, y) 画面上往右 x、往上 y 是世界里的哪个方向、wait 按特效时间等、up(抬多少, 毫秒) 大招时镜头抬头看天上
  BFX.on = (kit, ctx) => {
    const { side, other, dir } = ctx, V = kit.V, H = kit.mon(other) ? kit.mon(other).height : 1, h = kit.mon(side) ? kit.mon(side).height : 1;
    return { V, rnd: kit.rnd, TAU: Math.PI * 2, side, other, dir, A: ctx.a.clone(), B: ctx.b.clone(), F: kit.feet(other), f: kit.feet(side), H, h, q: .55 + H * .42, lat: V(-dir.z, 0, dir.x), mir: side === 'foe', wait: ms => kit.tween(ms, () => {}),
      scr: (x, y) => { const e = kit.cam.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1; return V(e[0] / l * x, y, e[2] / l * x); },
      up: (lift, ms) => { const near = other === 'me', wide = kit.wide && kit.wide(), g = kit.shotToward(other, near ? .06 : wide ? .04 : .2, .55), y = lift * (near ? .55 : 1) * (wide ? .42 : 1); kit.camTo(() => { const s = g(); s.look.y += y; return s; }, ms || 420, kit.EZ.io); } };
  };
  // 大招蓄力时悬在头顶、越滚越大的一团（跟着怪兽浮起来）：name 手画的图，o = { size, spin, col, col2, life, glow 光晕颜色, bits 往里吸的小图 }；返回 { top(), stop(s) }
  BFX.orbOver = (kit, side, name, o) => {
    o = Object.assign({ size: 1.1, life: 2.2, spin: 2 }, o); const mm = kit.mon(side), top = () => { const p = mm.root.position; return kit.V(p.x, p.y + mm.height + .22 + o.size * .34, p.z); };
    const c = { col: o.col, col2: o.col2 }, hs = [kit.paint(name, top(), Object.assign({ size: o.size, from: .12, life: o.life, spin: o.spin, fadeIn: .05, fadeOut: .95, center: true, push: -.2 }, c)), kit.sprite('glow', top(), { size: o.size * 1.7, from: .2, life: o.life, fadeOut: .95, col: o.glow || o.col, push: -.4, opacity: .7 })];
    let acc = 0, off = false;
    kit.addFx(new kit.T3.Object3D(), o.life, (q, k, dt) => {
      if (off) return true; const p = top(); hs.forEach(x => x.move(p)); acc += dt;
      if (o.bits && acc > .06) { acc = 0; kit.sprites(o.bits, 3, () => ({ at: p, suck: [kit.rnd(.8, 1.5) * o.size, kit.rnd(0, 6.28), kit.rnd(-.6, .7), kit.rnd(2, 5)], size: kit.rnd(.12, .28), life: kit.rnd(.3, .45), fadeIn: .3, fadeOut: .85, spin: 4, col: o.glow || o.col, col2: o.col2 })); }
      return false;
    });
    return { top, stop(s) { off = true; hs.forEach(x => x.stop(s == null ? .08 : s)); } };
  };
  BFX.SPRITES = CELLS.slice(); BFX.PAINTS = PCELLS.slice(); BFX.FLIPS = FLIPS.slice();
})();
