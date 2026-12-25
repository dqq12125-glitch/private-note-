// 回声岛 · 神兽岛的地图（剧情、谜题在 legend.js、legend-riddle.js；岛上的样子在 legend3d.js）
// 编号不能用 v 开头、也不能用 s 加数字（world.js 会当成联赛和海）。isle 写它挨着的那座岛：课程、对战出题都看它。
// def.calm：没有野怪、不能钓鱼踏浪、不进手册；far 'open'：四面只有海；mood / ground / tree / pal：这座岛自己的天气、石头、树、颜色（world3d-open.js）；
// rise(x, y)：这一格比海边高多少（格）。走得到的地方一格最多差 .3；水潭都落在平的那一段里。
// hot：谜题没解开时漫在路上的热水（legend.js 的 fix 把这些格子换成水）；lion：狮头石的嘴在哪（世界坐标）
(function () {
  'use strict';
  const EM = window.EchoMaps;
  const rows = [
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~rrrr~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~S~RRRRRRRRRRRR~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~SSSSRRRRRRRRRRRRS~~~~~',
      '~~~~~~~~~~~~~~~~~~~SSSSSRRRRRRRRRRRRS~~~~~',
      '~~~~~~~~~~~~~~~~~~~SS...RRRRRRRRRRRRSS~~~~',
      '~~~~~~~~~~~~~~~~~SSSSS~~~RRRRRRRRRRRSS~~~~',
      '~~~~~~~~~~~~~SSSSSSSS~~~~RRRwwwwRRRRSS~~~~',
      '~~~~~~~~~~~~SSSSSS..~~~~~..F~~~~rT.TSSS~~~',
      '~~~~~~~~~~~SSS......F.~...~~~~~~~~...SSS~~',
      '~~~~~~~~~~SSS.T.FF.......~~~~~~~~~~...SSS~',
      '~~~~~~~~~SSS....T....FF..~~~~~~~~~~.T..SS~',
      '~~~~~~~~~SS..Z.T..........~~~~~~~~~~~.SSS~',
      '~~~~~~~~SSS..==F.TF....F.........~~~SSSS~~',
      '~~~~~~~~SS.======........T.......~~SSSSS~~',
      '~Z~~~~~BSS===Z====TT....F..=====.~~SSSSS~~',
      '~===========Z=Z=======....=======T...SS~~~',
      '~================================....SS~~~',
      '~~~~~~~SSS========..============..F.SSS~~~',
      '~~~~~~~SS.T======.ZT..T.......F...T.SS~~~~',
      '~~~~~~~SS.Z..==...F...T......F.....SSS~~~~',
      '~~~~~~~SS.......T.F.......F.~~~....SS~~~~~',
      '~~~~~~~SS..T..............~~~~~~~.SSS~~~~~',
      '~~~~~~~SSS...T..........T..~~....SSS~~~~~~',
      '~~~~~~~~SSSSS....TT.......FRSSSSSSS~~~~~~~',
      '~~~~~~~~~SSSSSSSSSS.......SRRSSSSS~~~~~~~~',
      '~~~~~~~~~~~~SSSSSSSS..T..SRRSSSSS~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~SSSS.SSSS~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~SSSSSSS~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~SSS~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  ];
  // 离海几格（从外海往里数）：台地到了海边要落回 0，不然沙滩会悬在水上
  const W = rows[0].length, H = rows.length, sea = new Int16Array(W * H).fill(-1), q = [0]; sea[0] = 0;
  while (q.length) {
    const k = q.shift(), x = k % W, y = (k - x) / W;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) return; const i = b * W + a, c = rows[b][a]; if (sea[i] >= 0) return; if (c === '~' && sea[k] === 0) { sea[i] = 0; q.unshift(i); } else { sea[i] = sea[k] + 1; q.push(i); } });
  }
  const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // 两级台地：码头这边是平的，第一级在石鼓东边，第二级在泉水那一片；北边（西边那个水潭）两级都往西挪
  function rise(x, y) {
    const n = step(9, 17, y), c1 = 13 + 3.5 * n, c2 = 17 + 4 * n;
    return Math.min(.6 * step(c1 - 1.5, c1 + 1.5, x) + .6 * step(c2 - 1.5, c2 + 1.5, x), .3 * Math.max(0, sea[y * W + x] - 1));
  }

  // ---------- 暖泉岛：三枚徽章以后，坐你好岛码头的小船来；泡泡狮 ----------
  EM.define('warmspring', {  // @i18n-content 地图名、副标题是数据：英语界面用 en 字段（world.js placeName）
    kind: 'route', z: 2, isle: 2, theme: 'circus', name: '暖泉岛', icon: '♨️', en: 'Warm Spring Isle', noGrass: true, calm: true, far: 'open', music: 'route2', tree: 'palm', props: 'spring', rows: rows,  // @i18n-content-end
    start: [1, 17], rise,
    pal: { grass: '#d9b867', tall: '#c79a4a', blade: '#a8853a', path: '#f4d3a2', tree: '#5f9e4e', treeHi: '#93c46a', sand: '#f7d596', rock: '#b9583c' },
    ground: { path: 'dirt', sand: 'dune', rock: ['#7c3524', '#b9583c', '#e79a68'], cap: 'rock', band: .3 },
    mood: { fog: '#d9c9c0', haze: '#ffe9cf', fogP: [16, .0062], sky: ['#2b80d8', '#74b8ee', '#dcecec'], sun: '#ffe6ac', sunK: 1.03, hemi: ['#e4e2fa', '#f4e0bc'], life: 'mote', lifeK: 1.4 },
    // Z 从上往下、从左往右数
    markKinds: ['spring', 'boat', 'drum', 'drum', 'drum', 'spring', 'spring'],
    drums: { yellow: [13, 16], red: [12, 17], blue: [14, 17] }, boat: [1, 16], springs: [[13, 13], [18, 20], [10, 21]],
    lion: { x: 30, z: 8.9, stand: [29, 17], from: [29, 10] },
    hot: [[25, 14], [26, 14], [24, 15], [26, 15], [23, 16], [24, 16], [25, 16], [22, 17], [23, 17], [24, 17], [23, 18], [24, 18], [25, 18], [24, 19], [25, 19], [26, 19], [25, 20], [26, 20], [27, 20], [26, 21], [27, 21], [28, 21]],
    signs: [{ ui: 'leg.sign' }],
    people: [{ id: 'springlion', role: 'legend', isle: true, mon: 'springlion', x: 29, y: 17, face: 'down', big: 3, back: 1 }],
  });
})();
