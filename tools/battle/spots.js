// 回声岛 · 在原地打：把户外每张地图走一遍，问「在这里遇上了会在哪打」，挑出来的地方另外用地图原来的字和地面高度核对一遍（不用挑地方那份代码自己的判断）
// 用法：node tools/battle/spots.js [--only t0,r1] [--per 60] [--worst 12] [--json 文件]
//   每张图抽 --per 格（草丛、训练师面前优先），四个朝向轮着来；水面上另外抽一些（在水上走的时候）
// 查：两只怪兽脚下（各 5 个点）和中间连线是不是能站的地、有没有掉进水里（不在水上打的时候）、两边高低差、连线上有没有坎；
//     从镜头（横屏 6.9、竖屏 12.5 个单位远，左右各转 0.4）看两只怪兽的胸口，地形挡不挡。有一处不对就算坏的，最后 exit 1
const fs = require('fs'), L = require('../look/lib');
const argv = process.argv.slice(2), opt = { only: '', per: '60', worst: '12', json: '' };
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
(async () => {
  const { s, base } = await L.serve(), br = await L.launch(), t = await L.open(br, base, { look: 'new', gfx: 'low', dsf: 1 });
  await t.W(1500);
  let ids = await t.p.evaluate(() => EchoMaps.all().filter(id => { const m = EchoMaps.get(id); return m && EchoWorldOpen.supports(m); }));
  if (opt.only) ids = ids.filter(id => opt.only.split(',').includes(id));
  const all = [], sum = [];
  for (const id of ids) {
    await t.p.evaluate(id => { try { EchoWorld._debug().goMap(id, 'start'); } catch (e) { /* 剧情拦住了也照样能问 */ } }, id);
    await t.p.waitForFunction(id => EchoWorld._debug().M.id === id, id, { timeout: 20000 }).catch(() => {}); await t.W(700); await t.closeDlg();
    const r = await t.p.evaluate(([id, per]) => {
      const R = EchoWorld._debug().R, M = EchoWorld._debug().M, out = []; if (M.id !== id || R.using && R.using() !== 'open') return null;
      const WALK = '.,=F^v<>o@S:_*eI%123456789', SOFT = 'Tnb Bfr'.replace(' ', ''), at = (x, z) => (M.grid[Math.floor(z)] || [])[Math.floor(x)] || '#', wetC = c => c === '~' || c === 'D' || c === 'w';
      const cells = []; for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) { const c = at(x, y); if (WALK.includes(c) || c === '~' || c === 'D') cells.push([x, y, c === 'F' || c === 'S' ? 0 : wetC(c) ? 2 : 1]); }
      const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
      cells.forEach(q => { q.k = h(q[0], q[1]) + (q[2] === 1 ? .25 : q[2] === 2 ? .45 : 0); }); cells.sort((a, b) => a.k - b.k);
      const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], pick = cells.slice(0, per).map((q, i) => ({ x: q[0], y: q[1], dir: DIRS[i % 4], foe: null, kind: 'wild', hab: q[2] === 2 ? 'water' : 'grass' }));
      M.npcs.filter(n => n.role === 'trainer').forEach(n => DIRS.forEach(d => { if (WALK.includes(at(n.x + d[0], n.y + d[1]))) pick.push({ x: n.x + d[0], y: n.y + d[1], dir: [-d[0], -d[1]], foe: { x: n.x, y: n.y }, kind: 'trainer', hab: 'grass' }); }));
      for (const o of pick) {
        const t0 = performance.now(), q = R.spotAt(o), ms = performance.now() - t0; if (!q || !q.spot) { out.push({ id, x: o.x, y: o.y, foe: !!o.foe, none: 1, c: at(o.x, o.y), ms }); continue; }
        const S = q.spot, G = q.D, c = Math.cos(S.yaw), n = Math.sin(S.yaw), W = (x, z) => [S.x + S.s * (x * c + z * n), S.z + S.s * (z * c - x * n)], bad = [], gy = (x, z) => (S.water ? 0 : G.ground(x, z));
        let soft = 0; const ys = [];
        for (const sd of [-1.75, 1.75]) for (const [a, b] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]]) { const p = W(sd + a, b), ch = at(...p), pier = !wetC(ch); if (S.water ? !wetC(ch) || ch === 'w' : wetC(ch)) bad.push((S.water ? 'land@' : 'water@') + sd + ch); else if (!S.water && pier && !WALK.includes(ch)) { if (SOFT.includes(ch)) soft++; else bad.push('wall@' + sd + ch); } if (!a && !b) ys.push(gy(...p)); }
        let step = 0, py = null; for (let x = -2; x <= 2; x += .2) { const p = W(x, 0), ch = at(...p), y = gy(...p); if (!S.water && !WALK.includes(ch) && !SOFT.includes(ch)) bad.push('mid' + ch); if (py != null) step = Math.max(step, Math.abs(y - py)); py = y; }
        const dy = Math.abs(ys[0] - ys[1]); if (dy > .42) bad.push('dy' + dy.toFixed(2)); if (step > .24) bad.push('step' + step.toFixed(2));
        const c0 = S.water ? G.water(S.x, S.z) : (ys[0] + ys[1]) / 2; let see = 0, tot = 0;
        for (const D of [6.9, 12.5]) for (const a of [-.4, -.2, 0, .2, .4]) for (const sd of [-1.75, 1.75]) { tot++; const e = W(Math.sin(a) * D, Math.cos(a) * D), p = W(sd, 0), eh = c0 + (1.35 + D * .05) * S.s, ph = c0 + .6 * S.s; let ok = 1; for (let k = .06; k < 1; k += .04) { const gx = p[0] + (e[0] - p[0]) * k, gz = p[1] + (e[1] - p[1]) * k; if (G.ground(gx, gz) > ph + (Math.max(eh, G.ground(...e) + .28) - ph) * k + .02) { ok = 0; break; } } see += ok; }
        if (see / tot < .75) bad.push('see' + (see / tot).toFixed(2));
        out.push({ id, x: o.x, y: o.y, foe: !!o.foe, sx: +S.x.toFixed(2), sz: +S.z.toFixed(2), yaw: +S.yaw.toFixed(2), s: S.s, v: +S.score.toFixed(2), loose: S.loose, water: S.water, soft, dy: +dy.toFixed(2), see: +(see / tot).toFixed(2), far: +Math.hypot(S.x - o.x - .5, S.z - o.y - .5).toFixed(1), bad, ms, why: S.why });
      }
      return out;
    }, [id, +opt.per]);
    if (!r) { console.log(id, '没画成新画风，跳过'); continue; }
    all.push(...r);
    const g = r.filter(q => !q.none), bad = g.filter(q => q.bad.length);
    sum.push({ id, n: r.length, none: r.length - g.length, small: g.filter(q => q.s < 1).length, loose: g.filter(q => q.loose).length, bad: bad.length });
    console.log(id.padEnd(5), String(r.length).padStart(3) + ' 处', '没地方 ' + (r.length - g.length), '缩小 ' + g.filter(q => q.s < 1).length, '凑合 ' + g.filter(q => q.loose).length, '坏 ' + bad.length, '最低 ' + (g.length ? Math.min(...g.map(q => q.v)).toFixed(1) : '-'), '平均 ' + (g.length ? (g.reduce((a, q) => a + q.v, 0) / g.length).toFixed(1) : '-'), '看得见最少 ' + (g.length ? Math.min(...g.map(q => q.see)) : '-'), '最远 ' + (g.length ? Math.max(...g.map(q => q.far)) : '-'), '最慢 ' + Math.max(...r.map(q => q.ms)).toFixed(0) + 'ms', bad.slice(0, 3).map(q => '[' + q.x + ',' + q.y + ' ' + q.bad.slice(0, 3).join(' ') + ']').join(' '));
  }
  const g = all.filter(q => !q.none), none = all.filter(q => q.none), bad = g.filter(q => q.bad.length);
  console.log('\n一共 ' + sum.length + ' 张图、' + all.length + ' 处：没地方 ' + none.length + '，缩小 ' + g.filter(q => q.s < 1).length + '，凑合 ' + g.filter(q => q.loose).length + '，坏的 ' + bad.length);
  if (none.length) console.log('没地方：' + none.slice(0, 30).map(q => q.id + ' ' + q.x + ',' + q.y + q.c + (q.foe ? '(训练师)' : '')).join('；'));
  console.log('最差的：'); g.sort((a, b) => a.v - b.v).slice(0, +opt.worst).forEach(q => console.log('  ' + q.id, q.x + ',' + q.y, q.v, 's' + q.s, q.loose ? '凑合' : '', 'see ' + q.see, q.bad.join(' '), q.why.slice(0, 160)));
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(all));
  if (t.errs.length) console.log('ERR', t.errs.slice(0, 3));
  await br.close(); s.close(); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
