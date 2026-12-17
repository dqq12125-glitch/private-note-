// 回声岛 · 在原地打的对战有多快：真显卡的无头浏览器、处理器放慢 4 倍（模拟手机）、真的游戏页在真的大地图上打
// 用法：node tools/battle/perf.js [--gfx high] [--map r0 --x 6 --y 26] [--lead emberpup --type fire] [--vp 402x874] [--cpu 4] [--leak 10] [--only idle,small,mid,ult]
// 量的是：每一帧主线程干了多久（requestAnimationFrame 里的活：逻辑 + 把画面交给显卡）、两帧之间隔了多久、一帧多少次 draw call、连打几场以后东西涨没涨
'use strict';
const L = require('../look/lib.js');
const argv = process.argv.slice(2), opt = { gfx: 'high', map: 'r0', x: 6, y: 26, lead: 'emberpup', type: 'fire', foe: 'twigling', vp: '402x874', cpu: 4, leak: 10, only: 'warm,walk,enter,idle,small,mid,ult,end' };
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
const HOOK = () => {
  let mg; Object.defineProperty(window, 'MonsterGame', { configurable: true, get() { return mg; }, set(x) { const o = x.init; x.init = a => { window.__E = a; return o(a); }; mg = x; } });
  window.__echoLive = true; window.__echoArena = true;
  // 每一帧的活：包一层 requestAnimationFrame，同一帧里几个回调加在一起
  const raf = window.requestAnimationFrame.bind(window), P = window.__perf = { on: false, f: [], last: 0, t: 0, n: 0 };
  window.requestAnimationFrame = cb => raf(t => { const a = performance.now(); try { cb(t); } finally { const b = performance.now(); if (P.on) { if (t !== P.t) { P.f.push({ t, w: 0 }); P.t = t; } P.f[P.f.length - 1].w += b - a; } } });
};
(async () => {
  const { s, base } = await L.serve(), br = await L.launch(), [vw, vh] = opt.vp.split('x').map(Number);
  const wrap = { newContext: async q => { const c = await br.newContext(q); await c.addInitScript(HOOK); return c; } };
  const t = await L.open(wrap, base, { look: 'new', gfx: opt.gfx, vp: { width: vw, height: vh }, dsf: 2, save: { lead: opt.lead, run: true, badges: Object.fromEntries([...Array(13).keys()].map(i => [i, 1])) } }), p = t.p;
  const cdp = await t.ctx.newCDPSession(p);
  await p.evaluate(ty => {
    const S = EchoGame.S, m = S.mon.box[0]; m.lv = 40; m.moves = [ty + ':0', ty + ':1', ty + ':2', 'normal:0']; S.settings.gentle = false; S.settings.meet = false;
    __E.say = async () => { await new Promise(r => setTimeout(r, 900)); }; __E.aiDown = () => false; __E.speakMode = () => 'sr';
    __E.recognize = async () => { await new Promise(r => setTimeout(r, 200)); const k = MonsterGame._b().task; return { alts: [k.kind === 'ult' ? k.opts.find(x => x.c).t : k.target], ai: true, how: 'cloud' }; };
  }, opt.type);
  if (opt.map !== 't0') { await t.go(opt.map, 'start'); await t.W(2500); await t.closeDlg(); }
  const on = () => p.evaluate(() => { const P = __perf; P.f = []; P.t = 0; P.on = true; }), want = opt.only.split(',');
  const off = async (name) => {
    const r = await p.evaluate(() => { const P = __perf; P.on = false; const R = EchoWorld._debug().R, a = R.probe && R.probe().arena; return { f: P.f, info: a && a.info, gl: R.info().memory, pr: (R.info().programs || []).length }; });
    const f = r.f.filter(q => q.w > .3), w = f.map(q => q.w).sort((a, b) => a - b), gap = r.f.slice(1).map((q, i) => q.t - r.f[i].t);
    if (!w.length || !want.includes(name)) return r; const q = k => w[Math.min(w.length - 1, Math.floor(w.length * k))];
    console.log(name.padEnd(6), '画了', String(f.length).padStart(4), '帧  一帧平均', (w.reduce((a, b) => a + b, 0) / w.length).toFixed(1), '毫秒  95%', q(.95).toFixed(1), ' 最长', q(1).toFixed(1), '  超过 33 毫秒的', w.filter(x => x > 33).length, '  两帧最远隔', Math.max(...gap).toFixed(0), '毫秒', r.info ? '  draw call ' + r.info.calls + '  三角形 ' + Math.round(r.info.tris / 1000) + ' 千' : '');
    return r;
  };
  // --prof enter：把这一段里最长的几次卡顿拆开看，是谁干了多久（处理器采样）
  const prof = { async on(n) { if (opt.prof === n) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 400 }); await cdp.send('Profiler.start'); } },
    async off(n) {
      if (opt.prof !== n) return; const { profile: q } = await cdp.send('Profiler.stop'), N = new Map(q.nodes.map(x => [x.id, x])), par = new Map(); q.nodes.forEach(x => (x.children || []).forEach(c => par.set(c, x.id)));
      const runs = []; let cur = null; q.samples.forEach((id, i) => { const nm = N.get(id).callFrame.functionName, dt = q.timeDeltas[i + 1] || 0; if (nm === '(idle)' || nm === '(program)' && dt > 4000) { cur = null; return; } if (!cur) runs.push(cur = { ms: 0, s: [] }); cur.ms += dt / 1000; cur.s.push([id, dt / 1000]); });
      runs.sort((a, b) => b.ms - a.ms).slice(0, 3).forEach(r => { console.log('  卡了', r.ms.toFixed(0), '毫秒：'); const inc = new Map(); r.s.forEach(([id, ms]) => { const seen = new Set(); for (let k = id; k; k = par.get(k)) { const c = N.get(k).callFrame, nm = (c.functionName || '(匿名)') + ' ' + c.url.split('/').pop() + ':' + (c.lineNumber + 1); if (!seen.has(nm)) { seen.add(nm); inc.set(nm, (inc.get(nm) || 0) + ms); } } });
        [...inc].sort((a, b) => b[1] - a[1]).slice(0, 34).forEach(([n, ms]) => console.log('     ', ms.toFixed(0).padStart(5), n)); });
    } };
  // 进地图以后的十几秒：特效的图、怪兽模型在后台下，再悄悄打一场看不见的（battle3d.js 的 warmUp）——走着路会不会卡
  await t.tp(+opt.x, +opt.y, 'up'); await t.closeDlg(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +opt.cpu }); await prof.on('warm'); await on(); await t.W(14000); await off('warm'); await prof.off('warm');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await t.closeDlg(); await t.W(500);
  const menu = () => p.waitForFunction(() => !!document.querySelector('#b-panel [data-act=bMove]'), null, { timeout: 60000 });
  const start = () => p.evaluate(sp => { const d = EchoWorld._debug(), f = MonsterGame.newMon(sp, 62); f.moves = ['normal:0']; window.__done = 0; EchoGame.S.mon.box[0].hp = null; d.battle('wild', { noWhiteout: true, foes: [f], after: r => { window.__done = r || 1; } }); }, opt.foe);
  const flee = async () => { await p.evaluate(() => { const b = document.querySelector('[data-act=bFlee]'); if (b) b.click(); }); await t.W(400); await p.evaluate(() => { const b = document.querySelector('[data-act=bEnd]'); if (b) b.click(); }); await p.waitForFunction(() => !document.body.classList.contains('battle-live') && !document.querySelector('#battle.on, #battle.active') || window.__done, null, { timeout: 20000 }).catch(() => {}); await t.W(1500); };
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: +opt.cpu });
  await on(); await t.W(3000); await off('walk');
  await prof.on('enter'); await on(); await start(); await menu(); await off('enter'); await prof.off('enter');
  await t.W(1500); await on(); await t.W(5000); await off('idle');
  for (const [name, i] of [['small', 0], ['mid', 1], ['ult', 2]]) {
    if (!want.includes(name)) continue;
    await p.evaluate(() => { const B = MonsterGame._b(); B.energy = 3; B.foeHp = MonsterGame.stats(B.foes[0]).hp; B.stg.me = { atk: -2, def: 3, spd: 6 }; B.usedQ = new Set(); });
    await p.evaluate(i => document.querySelectorAll('#b-panel [data-act=bMove]')[i].click(), i); await t.W(900);
    await p.evaluate(() => document.querySelector('#b-mic').click());
    await p.waitForFunction(() => document.querySelector('#battle').classList.contains('b-away'), null, { timeout: 15000, polling: 16 });
    await prof.on(name); await on(); await p.waitForFunction(() => document.querySelector('.b-pop.num, .b-pop.miss'), null, { timeout: 20000, polling: 16 }).catch(() => {}); await t.W(1500); await off(name); await prof.off(name);
    for (let k = 0; k < 40; k++) { const st = await p.evaluate(() => { const B = MonsterGame._b(), d = document.querySelectorAll('#b-panel [data-act=bDef]'); if (d.length && B.def) { d[B.def.opts.findIndex(o => o.c)].click(); return 0; } return document.querySelector('#b-panel [data-act=bMove]') ? 1 : 0; }); if (st) break; await t.W(500); }
  }
  await on(); await flee(); await off('end');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  // 连打几场：几何体、贴图、着色器、内存涨没涨
  const mem = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const h = (await cdp.send('Runtime.getHeapUsage')).usedSize, n = await p.evaluate(() => { const R = EchoWorld._debug().R, m = R.info().memory; return { geo: m.geometries, tex: m.textures, prog: (R.info().programs || []).length, dom: document.querySelectorAll('*').length }; }); return Object.assign(n, { heapMB: +(h / 1048576).toFixed(1) }); };
  if (+opt.leak) {
    const out = [await mem()];
    for (let i = 0; i < +opt.leak; i++) {
      await start(); await menu(); await t.W(300);
      await p.evaluate(() => { const B = MonsterGame._b(); B.energy = 3; B.foeHp = 9999; }); await p.evaluate(i => document.querySelectorAll('#b-panel [data-act=bMove]')[i].click(), i % 3); await p.waitForFunction(() => document.querySelector('#b-mic') || document.querySelector('#b-panel [data-act=bDef]'), null, { timeout: 15000 }).catch(() => {}); await p.evaluate(() => { const m = document.querySelector('#b-mic'); if (m) m.click(); });   // 它先出手的那一场没有话筒，照样算一场
      await p.waitForFunction(() => document.querySelector('.b-pop.num, .b-pop.miss'), null, { timeout: 15000, polling: 50 }).catch(() => {}); await t.W(500); await flee(); out.push(await mem());
    }
    console.log('连打', opt.leak, '场：'); out.forEach((q, i) => { if (!i || i === 1 || i === 2 || i === out.length - 1 || i === out.length >> 1) console.log('  第', i, '场后', JSON.stringify(q)); });
  }
  if (t.errs.length) console.log('页面出错', t.errs.slice(0, 5));
  await br.close(); s.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
