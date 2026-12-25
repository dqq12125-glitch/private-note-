// 回声岛 · 量标准档最重的一眼（三角形预算 36 万，tests/look.test.js 查的就是它；人物换了新模型、改了描边 / 草 / 远景以后跑一遍）
// 用法：node tools/look/budget.js [--maps t0,t2,t10|all] [--skip t0,t2] [--gfx mid] [--grid 4] [--top 4] [--at 't0:14,3,0;t0:12,19,90'] [--out 文件.json]
//   每张图：每隔 grid 格站一下、镜头转到四面，粗量一遍；最重的 top 处再停稳量五帧取中间那个；「最重一帧」= 平常 + 重画影子那一下（look 测试的上限是 42 万）
//   --at 只量这几处（地图:x,y,镜头角度）
// 真显卡的无头浏览器，竖屏 390×844、像素比 1，和 look 测试一样；不改游戏
const fs = require('fs'), L = require('./lib');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const STEP = +opt('grid', 4), TOP = +opt('top', 4), AT = opt('at', '');
(async () => {
  const { s, base } = await L.serve(), b = await L.launch(), rows = [];
  const t = await L.open(b, base, { look: 'new', gfx: opt('gfx', 'mid'), vp: { width: 390, height: 844 }, dsf: 1, save: { gender: 'girl' } }), E = (f, a) => t.p.evaluate(f, a);
  const st = () => E(() => { const d = EchoWorld._debug(), i = d.R.info(), q = d.R.probe(); return { tris: i.render.triangles, calls: i.render.calls, fr: i.render.frame, ppl: q && q.people ? q.people.length : 0, g: q && q.grassK != null ? +q.grassK.toFixed(2) : null, tg: q && q.tight || 0 }; });
  const frames = async n => { const f0 = (await st()).fr; await t.p.waitForFunction(([f, n]) => EchoWorld._debug().R.info().render.frame >= f + n, [f0, n], { timeout: 6000 }).catch(async () => { console.log('  画面没动', JSON.stringify(await t.dbg())); await t.closeDlg(); }); };
  const stand = async (x, y, a) => { await t.tp(x, y, 'up'); await E(a => EchoWorld._debug().R.orbit('set', a * Math.PI / 180), a); };
  // 重画影子要多少：影子图每 4 格才重画一次，主角横着挪 4 格再回来，一帧一帧看，比前后两帧都多出来的那一下就是它
  const shake = x => E(async x => { const d = EchoWorld._debug(), I = d.R.info(), q = []; let f = -1; for (let i = 0; i < 6; i++) { d.PL.x = d.PL.fx = x + (i % 2 ? 0 : 4); for (const e = performance.now() + 450; performance.now() < e;) { await new Promise(requestAnimationFrame); if (I.render.frame !== f) { f = I.render.frame; q.push(I.render.triangles); } } } d.PL.x = d.PL.fx = x; let m = 0; for (let i = 1; i < q.length - 1; i++) m = Math.max(m, q[i] - Math.max(q[i - 1], q[i + 1])); return m; }, x);
  const fine = async (id, x, y, a) => {   // 停稳：细的模型下好换上、草收到位
    await stand(x, y, a); await t.W(3000); const q = []; for (let i = 0; i < 5; i++) { await frames(3); q.push(await st()); } q.sort((m, n) => m.tris - n.tris);
    const r = { map: id, at: [x, y, a], tris: q[2].tris, calls: q[2].calls, peak: q[2].tris + await shake(x), ppl: q[2].ppl, g: q[2].g, tight: q[2].tg }; rows.push(r); console.log(id.padEnd(5), [x, y].join(',').padEnd(6), String(a).padStart(3) + '°', '平常', q[2].tris, '/', q[2].calls, '最重一帧', r.peak, '人', q[2].ppl, '草', q[2].g, '紧', q[2].tg); return r;
  };
  await E(() => { EchoStory.enter = EchoStory.step = () => null; });   // 只量画面：剧情别演
  const go = async id => { if ((await t.dbg()).map !== id) { await t.go(id, id === 't0' ? 'from:r0' : 'start'); await t.W(1500); } await E(() => EchoWorld._debug().M.npcs.forEach(n => { n.sight = 0; })); };
  if (AT) for (const q of AT.split(';')) { const [id, p] = q.split(':'), [x, y, a] = p.split(',').map(Number); await go(id); await fine(id, x, y, a || 0); }
  else for (const id of opt('maps', 't0,t2') === 'all' ? await E(() => EchoMaps.all().filter(i => EchoWorldOpen.supports(EchoMaps.get(i)))) : opt('maps', 't0,t2').split(',')) {
    if (opt('skip', '').split(',').includes(id)) continue;
    await go(id);
    const cells = await E(step => { const M = EchoWorld._debug().M, o = []; for (let y = 1; y < M.H; y += step) for (let x = 1; x < M.W; x += step) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) { const c = (M.grid[y + dy] || '')[x + dx]; if (c && EchoMaps.WALK.includes(c) && !'wIL'.includes(c) && !(M.exits || []).some(e => e.x === x + dx && e.y === y + dy) && !M.npcs.some(n => n.x === x + dx && n.y === y + dy)) { o.push([x + dx, y + dy]); break; } } return o; }, STEP);
    const rough = []; for (const [x, y] of cells) for (const a of [0, 90, 180, 270]) { await stand(x, y, a); await t.W(260); await frames(2); const q = await st(), r = await st(); rough.push([Math.min(q.tris, r.tris), x, y, a]); }
    rough.sort((m, n) => n[0] - m[0]); const seen = []; for (const [, x, y, a] of rough) { if (seen.length >= TOP) break; if (seen.some(p => p[2] === a && Math.hypot(p[0] - x, p[1] - y) < STEP * 1.5)) continue; seen.push([x, y, a]); }
    for (const [x, y, a] of seen) await fine(id, x, y, a);
  }
  rows.sort((m, n) => n.tris - m.tris); console.log('---- 最重', rows.slice(0, 6).map(r => r.map + ' ' + r.at.join(',') + ' ' + r.tris + '/' + r.calls).join(' | '), t.errs.length ? '报错 ' + t.errs[0] : '');
  if (opt('out')) fs.writeFileSync(opt('out'), JSON.stringify(rows));
  await b.close(); s.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
