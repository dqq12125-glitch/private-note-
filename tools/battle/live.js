// 回声岛 · 在原地打：在真的大地图上开战、拍照（真显卡的无头浏览器，页面走本机小网站）。战斗用 tools/battle/standin.js 的替身（--real 用游戏自己的对战）
// 用法：node tools/battle/live.js --out <目录> [--only 名字,名字] [--gfx high|mid|low] [--vp 420x920] [--dsf 1.5] [--shots home,low,wide] [--fx 0.4,0.85,1.1] [--real 1]
//      [--at r1:12:15:up,t3:5:5]  直接给地图和格子
//      [--perf 4]  不拍照，量速度：CPU 降速几倍，开战之前站着 / 打着慢慢绕 / 一直放假的大招，各 4 秒，R.draw 一帧多少毫秒
//   --shots：每个地方拍哪几个镜头（见 standin.js 的 B.shot）；--fx：另外拍假爆炸停在第几秒的样子；--swing 120：开战 / 收摊那两段每 120 毫秒拍一张
const fs = require('fs'), path = require('path'), L = require('../look/lib');
const argv = process.argv.slice(2), opt = { out: path.join(L.ROOT, 'tests', 'screenshots', 'battle-live'), only: '', gfx: 'high', vp: '420x920', dsf: '1.5', shots: 'home', fx: '', real: '', swing: '', wait: '', perf: '', tag: '', me: '', foe: '' };
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
// [名字, 地图, x, y, 面朝, 对手站哪 / 什么地形]
const SPOTS = [
  ['plaza', 't0', 12, 18, 'up'], ['trainer', 'r0', 8, 26, 'left', { npc: 1 }], ['beach', 't0', 9, 20, 'left'], ['pier', 't0', 14, 23, 'left', { hab: 'water' }], ['grass', 'r0', 6, 26, 'up'], ['ledge', 'r0', 9, 12, 'down'], ['ledge-low', 'r0', 6, 15, 'up'],
  ['forest', 'r1', 0, 0, 'up'], ['desert', 'r5', 0, 0, 'up'], ['city', 't9', 0, 0, 'up'], ['snow', 'r10', 0, 0, 'up'], ['snowtown', 't10', 0, 0, 'up'], ['temple', 't12', 0, 0, 'up'], ['candy', 't7', 0, 0, 'up'], ['volcano', 'r11', 0, 0, 'up'], ['sea', 's9', 0, 0, 'right', { hab: 'water', surf: true }],
];
(async () => {
  fs.mkdirSync(opt.out, { recursive: true });
  const [vw, vh] = opt.vp.split('x').map(Number), { s, base } = await L.serve(), br = await L.launch(), made = [];
  const list = opt.at ? opt.at.split(',').map(q => { const [m, x, y, d] = q.split(':'); return [m + '_' + x + '_' + y, m, +x, +y, d || 'up']; }) : SPOTS.filter(q => !opt.only || opt.only.split(',').includes(q[0])), t = await L.open(+opt.swing ? { newContext: async q => { const c = await br.newContext(q); await c.clock.install(); return c; } } : br, base, { look: 'new', gfx: opt.gfx, vp: { width: vw, height: vh }, dsf: +opt.dsf });
  await t.p.evaluate(() => { window.__echoLive = true; window.__echoArena = true; });
  await t.p.addScriptTag({ path: path.join(__dirname, 'standin.js') });
  await t.W(2500);
  // 量速度：包住 R.draw 记每一帧主线程用了多少毫秒
  const cdp = opt.perf ? await t.ctx.newCDPSession(t.p) : null, rate = r => cdp.send('Emulation.setCPUThrottlingRate', { rate: r });
  const gauge = async (what, sec) => {
    await t.p.evaluate(() => { const R = EchoWorld._debug().R; window.__pf = { a: [], g: [], t: 0 }; if (R.__pf) return; R.__pf = 1; const d = R.draw; R.draw = function () { const a = performance.now(); d.apply(this, arguments); const P = window.__pf, e = performance.now(); P.a.push(e - a); if (P.t) P.g.push(a - P.t); P.t = a; }; });
    await t.W(sec * 1000);
    const r = await t.p.evaluate(() => { const P = window.__pf, a = P.a.slice().sort((x, y) => x - y), i = EchoWorld._debug().R.info(); return { n: a.length, avg: a.reduce((x, y) => x + y, 0) / a.length, p95: a[Math.floor(a.length * .95)], max: a[a.length - 1], over33: P.g.filter(x => x > 34.5).length, calls: i.render.calls, tris: i.render.triangles, prog: i.programs.length }; });
    console.log('  ' + what.padEnd(8), '一帧平均 ' + r.avg.toFixed(1) + '  95% ' + r.p95.toFixed(1) + '  最长 ' + r.max.toFixed(1) + ' 毫秒；' + (r.n / sec).toFixed(0) + ' 帧/秒，隔了 33 毫秒以上的 ' + r.over33 + ' 次；draw call ' + r.calls + '，三角形 ' + Math.round(r.tris / 1000) + 'k，着色器 ' + r.prog);
  };
  for (const [name, map, x0, y0, dir, o] of list) {
    if ((await t.dbg()).map !== map) { await t.go(map, 'start'); await t.W(3500); await t.closeDlg(); }
    let x = x0, y = y0;
    if (!x && !y) [x, y] = await t.p.evaluate(wet => { const M = EchoWorld._debug().M, ok = []; M.grid.forEach((r, j) => [...r].forEach((c, i) => { if (wet ? c === '~' : '.,=F:S'.includes(c)) ok.push([i, j]); })); const cx = M.W / 2, cy = M.H / 2; ok.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy)); return ok[0] || [5, 5]; }, !!(o && o.surf));
    await t.tp(x, y, dir); if (o && o.surf) await t.p.evaluate(() => { EchoWorld._debug().PL.surf = true; });
    await t.W(1500); await t.closeDlg();
    const snap = async n => { const f = path.join(opt.out, name + '-' + n + (opt.tag ? '-' + opt.tag : '') + '.png'); await t.shot(f); made.push(f); };
    // 开战 / 收摊那两段：把页面的时钟接管过来，一步 --swing 毫秒，每步一张（不受截图快慢影响）
    const step = +opt.swing || 0, film = async (tag, n) => { for (let i = 0; i < n; i++) { await t.p.clock.runFor(step); await t.W(60); await snap(tag + String(i).padStart(2, '0')); } };
    if (step) { await snap('s-before'); await t.p.clock.pauseAt(await t.p.evaluate(() => Date.now() + 500)); }
    if (opt.perf) { await rate(+opt.perf); await t.W(800); console.log(name); await gauge('开战之前', 4); }
    if (!opt.real) await t.p.evaluate(c => __fakeBattle(c), { wait: step ? +opt.wait || 900 : 0, me: opt.me, foe: opt.foe, out: opt.back ? { me: { x: -3, z: -1.4 }, foe: { x: 3, z: -1.4 } } : null });
    await t.p.evaluate(o => {
      const d = EchoWorld._debug(); let foe;
      if (o && o.npc) { foe = d.M.npcs.find(n => n.role === 'trainer') || d.M.npcs[0]; const s = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(q => EchoMaps.WALK.includes(d.M.grid[foe.y + q[1]][foe.x + q[0]])); d.PL.x = d.PL.fx = foe.x + s[0]; d.PL.y = d.PL.fy = foe.y + s[1]; }
      d.battle(foe ? 'trainer' : 'wild', { noWhiteout: true, hab: o && o.hab, foe });
    }, o || null);
    if (step) { await film('s-in', 14); await t.p.clock.resume(); }
    const ok = await t.p.waitForFunction(real => document.body.classList.contains('battle-live') && (window.__sb || real), !!opt.real, { timeout: 9000 }).then(() => 1, () => 0);
    const info = await t.p.evaluate(() => { const a = EchoWorld._debug().R.probe().arena; return a || null; });
    if (opt.perf && ok) {
      await gauge('刚开战', 1.6); await t.p.evaluate(() => __sb.cut('orbit')); await gauge('慢慢绕', 4);
      await t.p.evaluate(() => { window.__bl = setInterval(() => __sb && __sb.blast('#ff8a3c'), 100); }); await gauge('放大招', 6); await t.p.evaluate(() => clearInterval(window.__bl));
      await t.p.evaluate(() => { window.__endBattle('win'); }); await gauge('收摊', .9); await rate(1); await t.W(800); continue;
    }
    console.log(name, map, x + ',' + y, ok ? 'LIVE' : 'NO', info ? JSON.stringify(info).slice(0, 420) : '');
    if (!ok) { await t.p.evaluate(() => window.__endBattle && __endBattle('win')); await t.W(800); continue; }
    await t.W(1500);
    for (const sh of opt.shots.split(',').filter(Boolean)) { const [m, a] = sh.split(':'); if (!opt.real) await t.p.evaluate(([m, a]) => __sb.cut(m, a == null ? null : +a), [m, a]); await t.W(700); await snap(sh.replace(':', '_').replace('.', '')); }
    if (opt.fx && !opt.real) { await t.p.evaluate(() => __sb.cut('home')); for (const k of opt.fx.split(',').map(Number)) { await t.p.evaluate(() => { __sb.freeze(null); }); await t.W(60); await t.p.evaluate(k => new Promise(res => { __sb.blast('#ff8a3c'); const w = () => (__sb.fx && __sb.fx.t >= k ? (__sb.freeze(k), res()) : requestAnimationFrame(w)); w(); }), k); await t.W(60); await snap('fx' + k); await t.p.evaluate(() => { __sb.freeze(9); }); await t.W(80); await t.p.evaluate(() => { __sb.freeze(null); }); await t.W(120); } }
    if (step) { await t.p.clock.pauseAt(await t.p.evaluate(() => Date.now() + 500)); }
    await t.p.evaluate(() => { window.__endBattle('win'); });
    if (step) { await film('s-out', 8); await t.p.clock.resume(); }
    await t.W(1200);
  }
  if (t.errs.length) console.log('ERR', t.errs.slice(0, 5));
  await br.close(); s.close();
  console.log(made.length + ' 张 → ' + opt.out);
})().catch(e => { console.error(e); process.exit(1); });
