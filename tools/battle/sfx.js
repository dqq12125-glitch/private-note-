// 对战音效检查（battle-sfx.js，window.BattleSFX）：没法听，就把每一个声音在无头浏览器里离线渲染出来，量、比、画图
//   node tools/battle/sfx.js                  全部：量每个声音 + 三个叠在一起 + 17 个属性互相像不像 + 手机速度（CPU 降 4 倍）+ 真的连着放
//   node tools/battle/sfx.js fire ice ko      只这几个（属性名 / 声音名 / 'support' / 'overlap' / 'apart' / 'cpu' / 'live'）
//   node tools/battle/sfx.js --levels         量原始响度，算出音量校正写进 battle-sfx.js 的 BEGIN/END LEVELS（只给几个名字就只更新那几个）
//   --out 文件夹   WAV、频谱图写到哪（默认系统临时文件夹里的 echo-sfx）    --no-wav 不写 WAV    --sheets 画频谱图（每个属性一张 + 几张对比）
//   --rate 48000   采样率（默认 44100）    --quiet 只打不合格的
// 一行的数：峰值（真峰值 dBFS）、响度（K 加权、最响的 200 毫秒）、目标、手机（280 Hz 以下听不见的小喇叭上的响度）、长（到 -50 dBFS）、
//   首（头 45 毫秒里最响的比整个最响的小几 dB：打没打「到」）、落（从最响掉 20 dB，毫秒）、重心 Hz、低音 %（160 Hz 以下）、亮 %（5 kHz 以上）、单声道比立体声小几 dB
// 不合格（退出码 1）：削波（峰值 > -3）、软削波压得太多、直流偏移、头尾或中间「咔」、没声音、响度离目标 > 1.5 dB、命中第一下太软、太刺耳、
//   档次之间差不到 1.5 dB、蓄力最响的地方不在末尾、「呼——」没有从一边走到另一边、两个属性几乎一样、三个叠在一起超过 -3、
//   连着放 / 掐掉 / 开麦克风 / 念英语时不对、节点收拾不干净、手机上放一个声音占主线程太久
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', '..'), FILE = path.join(ROOT, 'battle-sfx.js');
const opt = { only: [], out: path.join(os.tmpdir(), 'echo-sfx'), wav: true, rate: 44100 };
for (let a = process.argv.slice(2), i = 0; i < a.length; i++) {
  if (a[i] === '--out') opt.out = a[++i]; else if (a[i] === '--rate') opt.rate = +a[++i]; else if (a[i] === '--no-wav') opt.wav = false;
  else if (a[i].startsWith('--')) opt[a[i].slice(2)] = true; else opt.only.push(a[i]);
}

// 响度目标（K 加权、200 毫秒窗口里最响的那一下，dB）。参照（2026-12-17 用同一把尺子量的）：战斗配乐（音乐「中」）约 -26～-22，英语配音约 -23～-20.5。
// 一档比一档响 2 dB 上下（一下就听得出来）；大招命中、最后一击比英语响一点，可是念英语时总线小 7 dB，一定在英语下面；界面上的小声音在配乐底下刚好听得见
const TARGET = {
  charge: [-28, -26, -24], launch: [-25.5, -23.5, -21.5], impact: [-23, -20.8, -18.6], support: -24, hit: [-25, -23, -21], crit: [-21.8, -20.3, -18.7],
  cutin: -19.8, mood: -23, ready: -22, swing: -22, enter: -21.5, select: -28, number: -28,
  dash: [-26, -24, -22], slash: [-25, -23, -21], knock: [-24.5, -22.5, -20.5], land: [-24.5, -22.3, -20], debris: [-27.5, -25.5, -23.5],
  faint: -22.5, ko: -17.5, 'catch-open': -23, 'catch-wobble': -24, 'catch-done': -21.5,
};
const at3 = (v, k) => (Array.isArray(v) ? v[k] : v);
const LIM = 10;        // 校正最多 ±10 dB（差更多说明配方本身要改）
const SLOW = ['charge', 'mood', 'support', 'faint', 'ready', 'cutin', 'swing', 'enter', 'catch-open', 'catch-done', 'launch', 'dash', 'slash'];   // 起音可以慢的
const HARD = { impact: -2.5, hit: -1.5, crit: -2, ko: -3, knock: -4, land: -2, debris: -8, select: -1, number: -1, 'catch-wobble': -1 };   // 第一下至少多硬（dB，比最响处）
const pad = (s, n) => { s = String(s); let w = 0; for (const c of s) w += c.charCodeAt(0) > 255 ? 2 : 1; return s + ' '.repeat(Math.max(0, n - w)); };
const lp = (s, n) => { s = String(s); let w = 0; for (const c of s) w += c.charCodeAt(0) > 255 ? 2 : 1; return ' '.repeat(Math.max(0, n - w)) + s; };

(async () => {
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] });
  const pg = await br.newPage(), errs = [];
  pg.on('pageerror', e => errs.push('报错：' + e.message)); pg.on('console', m => { if (/error|warning/.test(m.type())) errs.push(m.type() + ': ' + m.text()); });
  await pg.setContent('<!doctype html><meta charset="utf-8"><title>sfx</title><body>');
  await pg.addScriptTag({ path: FILE }); await pg.addScriptTag({ path: path.join(__dirname, 'sfx-page.js') });
  const I = await pg.evaluate(() => ({ types: BattleSFX.TYPES, cues: BattleSFX.CUES, geos: BattleSFX.GEOS, surfs: BattleSFX.SURFACES, levels: JSON.parse(JSON.stringify(BattleSFX.LEVELS)) }));

  // ---------- 要量哪些 ----------
  const list = [], T3 = [0, 1, 2];
  const put = (group, name, a, k, more) => list.push(Object.assign({ group, name, a, k: k || 0 }, more));
  I.types.forEach(t => {
    ['charge', 'launch', 'impact'].forEach(p => T3.forEach(k => put(t, p, [t, p, k, { side: 'me' }], k, { type: t })));
    put(t, 'support', [t, 'support', 0, { side: 'me' }], 0, { type: t });
    put('cutin', 'cutin', [t, 'cutin', 2], 2, { type: t });
    ['mood', 'ready'].forEach(c => put(c, c, [c, { type: t }], 0, { type: t }));
  });
  T3.forEach(k => { ['hit', 'crit'].forEach(c => put(c, c, [c, { tier: k, side: 'foe' }], k)); put('slash', 'slash', ['slash', { tier: k, side: 'me' }], k); });
  ['dash', 'knock', 'land'].forEach(c => I.surfs.forEach(s => T3.forEach(k => put(c, c, [c, { tier: k, surface: s, side: 'me' }], k, { v: s }))));
  I.surfs.forEach(s => put('enter', 'enter', ['enter', { surface: s, side: 'me' }], 0, { v: s }));
  I.geos.forEach(g => T3.forEach(k => put('debris', 'debris', ['debris', { geo: g, tier: k, side: 'foe' }], k, { v: g })));
  [0, 2, 4].forEach(n => put('number', 'number', ['number', { n }], 0, { v: n }));
  [0, 1].forEach(n => put('catch-wobble', 'catch-wobble', ['catch-wobble', { n }], 0, { v: n }));
  ['swing', 'select', 'faint', 'ko', 'catch-open', 'catch-done'].forEach(c => put(c, c, [c, {}], 0));
  const EXTRA = ['overlap', 'apart', 'cpu', 'live'], known = new Set(list.map(q => q.group).concat(list.map(q => q.name), EXTRA));
  const bad = opt.only.filter(o => !known.has(o));
  if (bad.length) { console.log('不认识：' + bad.join(' ') + '\n认识的：' + [...known].join(' ')); process.exit(1); }
  const all = !opt.only.length, want = n => all || opt.only.includes(n), sel = list.filter(q => all || opt.only.includes(q.group) || opt.only.includes(q.name));
  const label = q => (q.type && !['cutin', 'mood', 'ready'].includes(q.name) ? q.type + '.' + q.name : q.name) + (q.type && ['cutin', 'mood', 'ready'].includes(q.name) ? '.' + q.type : '') + (q.v != null ? '.' + q.v : '') + (Array.isArray(TARGET[q.name]) ? '.' + q.k : '');
  // 在页面里渲染、量；buf 留在页面里（KEEP），后面画图、写 WAV、比像不像都用它
  await pg.evaluate(() => {
    window.KEEP = {};
    // 参数尾巴上的 opts 和渲染选项并成一份
    window.labRender = (a, o) => { const b = a.slice(), l = b[b.length - 1]; if (l && typeof l === 'object') b[b.length - 1] = Object.assign({}, l, o); else b.push(Object.assign({}, o)); return BattleSFX.render(...b); };
    window.labOne = async (id, a, o, keep) => {
      const buf = await labRender(a, o), s = buf.stats, m = await SfxLab.measure(buf, { t0: s.t0 });
      if (keep) KEEP[id] = buf;
      return Object.assign(m, { gain: s.gain, key: s.key, n: s.nodes + s.sources, max: s.max });
    };
  });
  const R = { sampleRate: opt.rate };

  // ---------- 校正 ----------
  if (opt.levels) {
    const sum = {}, L = all ? {} : JSON.parse(JSON.stringify(I.levels));
    // 同一个校正键（LEVELS 的 base + 档）只算一次；side 不影响
    console.log(pad('声音', 24) + lp('目标', 7) + lp('原始', 8) + lp('校正', 7) + lp('校正后', 8) + lp('峰值', 7));
    for (const q of sel) {
      const tgt = at3(TARGET[q.name], q.k), id = label(q);
      let m = await pg.evaluate(([a, o]) => labOne('', a, o), [q.a, Object.assign({ gain: 0 }, R)]);
      const raw = m.loud; let g = 0;
      for (let i = 0; i < 5 && Math.abs(tgt - m.loud) > 0.12; i++) { g = Math.max(-LIM, Math.min(LIM, g + tgt - m.loud)); m = await pg.evaluate(([a, o]) => labOne('', a, o), [q.a, Object.assign({ gain: g }, R)]); }
      const base = await pg.evaluate(a => BattleSFX._debug().norm(...a).base, q.a);
      if (Array.isArray(TARGET[q.name])) { if (!Array.isArray(L[base])) L[base] = [0, 0, 0]; L[base][q.k] = +g.toFixed(1); } else L[base] = +g.toFixed(1);
      sum[id] = g;
      console.log(pad(id, 24) + lp(tgt, 7) + lp(raw.toFixed(1), 8) + lp((g > 0 ? '+' : '') + g.toFixed(1), 7) + lp(m.loud.toFixed(1), 8) + lp(m.tp.toFixed(1), 7) + (Math.abs(g) >= LIM - 0.05 ? '  ← 校正到头了，改配方' : ''));
    }
    const src = fs.readFileSync(FILE, 'utf8'), a = src.indexOf('// BEGIN LEVELS'), b = src.indexOf('// END LEVELS');
    if (a < 0 || b < a) throw new Error('battle-sfx.js 里找不到 BEGIN/END LEVELS');
    // 一行放一个属性 / 一个名字，别拉得太长
    const rows = {}; Object.keys(L).sort().forEach(k => { const h = k.split('/')[0]; (rows[h] = rows[h] || []).push((/^[\w]+$/.test(k) ? k : "'" + k + "'") + ': ' + (Array.isArray(L[k]) ? '[' + L[k].join(', ') + ']' : L[k])); });
    const body = Object.keys(rows).map(h => '    ' + rows[h].join(', ') + ',').join('\n');
    fs.writeFileSync(FILE, src.slice(0, a) + '// BEGIN LEVELS\n  const LEVELS = {\n' + body + '\n  };\n  ' + src.slice(b));
    console.log('\n音量校正写进了 battle-sfx.js。再跑一遍看结果');
    await br.close(); process.exit(errs.length ? (console.log(errs.join('\n')), 1) : 0);
  }

  // ---------- 量 ----------
  let fails = 0; const rows = [], out = [];
  const say = s => console.log(s);
  fs.mkdirSync(opt.out, { recursive: true });
  if (sel.length) say(pad('声音', 22) + lp('峰值', 6) + lp('响度', 7) + lp('目标', 7) + lp('手机', 7) + lp('长 s', 6) + lp('首', 5) + lp('落', 5) + lp('重心', 6) + lp('低%', 5) + lp('亮%', 5) + lp('单', 5) + lp('节点', 5) + lp('校正', 6));
  for (const q of sel) {
    const id = label(q), F = []; let m, c;
    try {
      m = await pg.evaluate(([id, a, o]) => labOne(id, a, o, true), [id, q.a, R]);
      c = await pg.evaluate(async ([a, o]) => { const b = await labRender(a, o); return SfxLab.clicks(b, { t0: b.stats.t0, max: b.stats.max }); }, [q.a, Object.assign({ dry: true, tail: 0.1 }, R)]);
    } catch (e) { fails++; say(pad(id, 22) + '  渲染出错：' + e.message.split('\n')[0]); continue; }
    Object.assign(m, { id, q, c }); rows.push(m);
    const tgt = at3(TARGET[q.name], q.k);
    if (m.nan) F.push('NaN');
    if (m.silent || m.loud < -45) F.push('没声音');
    else {
      if (m.tp > -3) F.push('峰值超过 -3');
      if (m.knee > 2) F.push('软削波压得多 ' + m.knee.toFixed(1) + '%');
      if (m.dc > -60) F.push('直流偏移 ' + m.dc.toFixed(0) + ' dB');
      if (c.start > 0.35) F.push('开头「咔」（' + c.start.toFixed(2) + '）');
      if (c.end > -46) F.push('结尾「咔」（' + c.end.toFixed(0) + ' dB）');
      if (c.tail > -16) F.push('尾巴被切（切的地方还有 ' + c.tail.toFixed(0) + ' dB）');
      if (c.mid) F.push('中间「咔」×' + c.mid + ' @' + c.at.join('/') + 'ms');
      if (Math.abs(m.loud - tgt) > 1.5) F.push('离目标 ' + (m.loud - tgt).toFixed(1) + ' dB');
      if (!SLOW.includes(q.name) && m.hit < HARD[q.name]) F.push('第一下太软（比最响的小 ' + (-m.hit).toFixed(1) + ' dB）');
      if (['impact', 'hit', 'crit', 'ko'].includes(q.name) && m.topAt > 0.2) F.push('最响的地方太晚 ' + m.topAt.toFixed(2) + ' s');
      if (m.hi > 34) F.push('刺耳（5 kHz 以上 ' + m.hi.toFixed(0) + '%）');
      if (m.loud - m.mono > 3) F.push('单声道小了 ' + (m.loud - m.mono).toFixed(1) + ' dB（左右抵消）');
      if (m.loud - m.phone > 7.5) F.push('手机喇叭上小了 ' + (m.loud - m.phone).toFixed(1) + ' dB');
      if (m.len > m.max + 0.55) F.push('太长');
      if (q.name === 'charge' && m.loudAt < m.max * 0.45) F.push('蓄力最响的地方太早 ' + m.loudAt + ' s');
      if (q.name === 'launch' && q.k && !(m.bal0 < -1.5 && m.bal1 > 1.5)) F.push('没从左走到右（' + m.bal0.toFixed(1) + ' → ' + m.bal1.toFixed(1) + ' dB）');
      if (q.name === 'impact' && !(m.balAll > 0.8)) F.push('命中没偏到挨打那边（' + m.balAll.toFixed(1) + ' dB）');
    }
    if (F.length) fails++;
    if (!opt.quiet || F.length) say(pad(id, 22) + lp((m.tp || 0).toFixed(1), 6) + lp(m.loud.toFixed(1), 7) + lp(tgt, 7) + lp((m.phone || 0).toFixed(1), 7) + lp((m.len || 0).toFixed(2), 6) + lp((m.hit || 0).toFixed(1), 5) + lp(m.fall || 0, 5) + lp(Math.round(m.cen || 0), 6) + lp(Math.round(m.lo || 0), 5) + lp(Math.round(m.hi || 0), 5) + lp((m.loud - m.mono).toFixed(1), 5) + lp(m.n, 5) + lp((m.gain || 0).toFixed(1), 6) + (F.length ? '  ✗ ' + F.join('；') : ''));
  }
  // 档次：一档比一档响、长、低
  const by = {}; rows.forEach(m => { if (Array.isArray(TARGET[m.q.name])) (by[m.id.replace(/\.\d$/, '')] = by[m.id.replace(/\.\d$/, '')] || [])[m.q.k] = m; });
  Object.keys(by).forEach(k => {
    const g = by[k]; if (!g[0] || !g[1] || !g[2]) return; const F = [];
    [1, 2].forEach(i => { if (g[i].loud - g[i - 1].loud < 1.4) F.push(i - 1 + '→' + i + ' 只响 ' + (g[i].loud - g[i - 1].loud).toFixed(1) + ' dB'); if (g[i].len < g[i - 1].len + 0.03) F.push(i - 1 + '→' + i + ' 没变长（' + g[i - 1].len.toFixed(2) + ' → ' + g[i].len.toFixed(2) + '）'); });
    if (F.length) { fails++; say('✗ 档次 ' + k + '：' + F.join('；')); }
  });
  if (rows.length) {
    const G = {}; rows.forEach(m => { const k = m.q.name + (Array.isArray(TARGET[m.q.name]) ? ' ' + m.q.k : ''); (G[k] = G[k] || []).push(m); });
    say('\n' + pad('分组', 16) + lp('个数', 5) + lp('峰值最大', 10) + lp('响度', 14) + lp('长', 12) + lp('重心', 12) + lp('低%', 9) + lp('节点最多', 9));
    Object.keys(G).forEach(k => { const g = G[k], mn = f => Math.min(...g.map(f)), mx = f => Math.max(...g.map(f)), rg = (f, d) => mn(f).toFixed(d) + '~' + mx(f).toFixed(d); say(pad(k, 16) + lp(g.length, 5) + lp(mx(m => m.tp).toFixed(1), 10) + lp(rg(m => m.loud, 1), 14) + lp(rg(m => m.len, 2), 12) + lp(rg(m => m.cen, 0), 12) + lp(rg(m => m.lo, 0), 9) + lp(mx(m => m.n), 9)); });
  }

  // ---------- 17 个属性像不像：先量「同一个配方换一组随机数」差多少（底线），别的属性至少要差出两倍半、并且不少于 6 dB ----------
  if (want('apart')) {
    const r = await pg.evaluate(async ([types, sr]) => {
      const res = [], fp = async (t, p, k, seed) => SfxLab.print(await BattleSFX.render(t, p, k, { sampleRate: sr, seed }));
      for (const [p, k] of [['charge', 0], ['charge', 2], ['launch', 0], ['launch', 1], ['launch', 2], ['impact', 0], ['impact', 1], ['impact', 2], ['support', 0]]) {
        const A = [], self = []; for (const t of types) { const a = await fp(t, p, k, 0), b = await fp(t, p, k, 7); A.push(a); self.push(SfxLab.apart(a, b)); }
        const D = []; for (let i = 0; i < types.length; i++) for (let j = i + 1; j < types.length; j++) D.push({ a: types[i], b: types[j], d: SfxLab.apart(A[i], A[j]) });
        D.sort((x, y) => x.d - y.d); res.push({ p, k, self: self.reduce((x, y) => x + y) / self.length, selfMax: Math.max(...self), near: D.slice(0, 4), med: D[D.length >> 1].d });
      }
      return res;
    }, [I.types, opt.rate]);
    say('\n像不像（听得见的地方平均差几 dB；「自己」= 同一个配方换随机数）');
    r.forEach(q => { const min = Math.max(6, q.self * 2.5), b = q.near.filter(x => x.d < min); if (b.length) fails++; say(pad('  ' + q.p + ' ' + q.k, 14) + '自己 ' + q.self.toFixed(1) + '  中位 ' + q.med.toFixed(1) + '  最像的 ' + q.near.map(x => x.a + '/' + x.b + ' ' + x.d.toFixed(1)).join('  ') + (b.length ? '  ✗ 太像' : '')); });
  }

  // ---------- 三个叠在一起 ----------
  if (want('overlap')) {
    const combos = [
      ['大招命中 + 暴击 + 受击', [[['fire', 'impact', 2, { side: 'me' }], 0], [['crit', { tier: 2, side: 'foe' }], 0.02], [['hit', { tier: 2, side: 'foe' }], 0.01]]],
      ['三个大招命中', [[['rock', 'impact', 2, {}], 0], [['ground', 'impact', 2, {}], 0.01], [['spark', 'impact', 2, {}], 0.02]]],
      ['最后一击 + 大招命中 + 暴击', [[['ko', {}], 0], [['dragon', 'impact', 2, {}], 0], [['crit', { tier: 2 }], 0.01]]],
      ['出招 + 命中 + 碎块', [[['ice', 'launch', 2, { side: 'me' }], 0], [['ice', 'impact', 2, { side: 'me' }], 0.7], [['debris', { geo: 'ice', tier: 2 }], 0.72]]],
      ['过场 + 暗下来 + 蓄力', [[['dark', 'cutin', 2], 0.4], [['mood', { type: 'dark' }], 0.3], [['dark', 'charge', 2, {}], 0]]],
      ['三个过场级：最后一击 + 过场 + 落地', [[['ko', {}], 0], [['steel', 'cutin', 2], 0], [['land', { tier: 2, surface: 'rock' }], 0.2]]],
      ['命中 ×3 中招', [[['fight', 'impact', 1, {}], 0], [['steel', 'impact', 1, {}], 0.01], [['normal', 'impact', 1, {}], 0.02]]],
    ];
    say('\n' + pad('三个叠在一起', 40) + lp('峰值', 7) + lp('响度', 7) + lp('软削波', 8));
    for (const [nm, L] of combos) {
      const m = await pg.evaluate(async ([L, sr]) => { const b = await BattleSFX.render(L.map(([a, at]) => ({ a, at })), { sampleRate: sr }); return SfxLab.measure(b, { t0: 0.01 }); }, [L, opt.rate]);
      const b = m.tp > -3 || m.knee > 4; if (b) fails++; say(pad('  ' + nm, 40) + lp(m.tp.toFixed(1), 7) + lp(m.loud.toFixed(1), 7) + lp(m.knee.toFixed(1) + '%', 8) + (b ? '  ✗' : ''));
    }
    // 没烤好时当场搭的那份：别差太多
    const lite = []; for (const t of I.types) for (const [p, k] of [['charge', 0], ['charge', 2], ['launch', 1], ['impact', 0], ['impact', 2]]) lite.push([t, p, k]);
    ['hit', 'crit', 'ko', 'swing', 'enter', 'land', 'knock', 'mood', 'ready', 'faint', 'catch-open', 'catch-done'].forEach(c => lite.push([c, { tier: 1 }]));
    const r = await pg.evaluate(async ([L, sr]) => { const o = []; for (const a of L) { const x = a.slice(), l = typeof x[x.length - 1] === 'object' ? x.pop() : {}; const q = async e => { const b = await BattleSFX.render(...x, Object.assign({ sampleRate: sr }, l, e)), m = await SfxLab.measure(b, { t0: 0.01 }); return { m, n: b.stats.nodes + b.stats.sources }; }; const f = await q({}), e = await q({ lite: true }); o.push({ id: a.filter(v => typeof v !== 'object').join('.'), d: e.m.loud - f.m.loud, tp: e.m.tp, n: e.n }); } return o; }, [lite, opt.rate]);
    r.sort((a, b) => a.d - b.d); const bl = r.filter(q => Math.abs(q.d) > 5 || q.n > 22 || q.tp > -3); if (bl.length) fails++;
    say('  没烤好当场搭的那份（' + r.length + ' 个）：比完整的差 ' + r[0].d.toFixed(1) + '（' + r[0].id + '）～ +' + r[r.length - 1].d.toFixed(1) + ' dB（' + r[r.length - 1].id + '），节点最多 ' + Math.max(...r.map(q => q.n)) + (bl.length ? '  ✗ ' + bl.map(q => q.id + ' ' + q.d.toFixed(1) + '/' + q.n).join(' ') : ''));
  }

  // ---------- WAV、频谱图 ----------
  if (opt.wav && rows.length) { const d = path.join(opt.out, 'wav'); fs.mkdirSync(d, { recursive: true }); for (const m of rows) fs.writeFileSync(path.join(d, m.id + '.wav'), Buffer.from(await pg.evaluate(([id]) => SfxLab.wav(KEEP[id], 0), [m.id]), 'base64')); say('\nWAV：' + rows.length + ' 个，在 ' + d); }
  if (opt.sheets) {
    const draw = async (file, ids, cols, w, h, secs) => { const L = ids.filter(i => rows.some(m => m.id === i)); if (!L.length) return; const b = await pg.evaluate(([L, cols, w, h, secs]) => SfxLab.sheet(L.map(id => ({ buf: KEEP[id], title: id, t0: 0.01 })), cols, w, h, secs), [L, cols, w, h, secs]); fs.writeFileSync(path.join(opt.out, file), Buffer.from(b, 'base64')); out.push(file); };
    for (const t of I.types) await draw('type-' + t + '.png', [].concat(...['charge', 'launch', 'impact'].map(p => T3.map(k => t + '.' + p + '.' + k)), [t + '.support']), 3, 420, 230, 2.2);
    for (const [p, k, s] of [['charge', 0, 0.6], ['charge', 2, 1.6], ['launch', 0, 0.6], ['launch', 1, 1], ['launch', 2, 1.6], ['impact', 0, 1], ['impact', 1, 1.6], ['impact', 2, 2.4], ['support', null, 1.6]]) await draw('all-' + p + (k == null ? '' : k) + '.png', I.types.map(t => t + '.' + p + (k == null ? '' : '.' + k)), 6, 290, 200, s);
    await draw('cues.png', rows.filter(m => !m.q.type && (m.q.v == null || ['grass', 'rock', 0, 1].includes(m.q.v))).map(m => m.id), 6, 290, 200, 1.8);
    await draw('ground.png', rows.filter(m => ['land', 'knock'].includes(m.q.name) && m.q.k === 2 || m.q.name === 'enter' || m.q.name === 'debris' && m.q.k === 1).map(m => m.id), 6, 290, 200, 1.4);
    await draw('show.png', rows.filter(m => ['cutin', 'mood', 'ready'].includes(m.q.name) && ['fire', 'ice', 'dark', 'spark'].includes(m.q.type)).map(m => m.id), 6, 290, 200, 1.8);
    say('频谱图：' + out.join(' ') + '，在 ' + opt.out);
  }

  // ---------- 手机速度 ----------
  if (want('cpu')) fails += await require('./sfx-live.js').cpu(br, FILE, say);
  if (want('live')) fails += await require('./sfx-live.js').live(br, FILE, say);

  if (errs.length) { fails++; say('\n页面报错 / 警告：\n  ' + [...new Set(errs)].join('\n  ')); }
  say('\n' + rows.length + ' 个声音' + (fails ? '，' + fails + ' 处不合格' : '，全部合格'));
  await br.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
