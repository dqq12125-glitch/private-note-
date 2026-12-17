// 回声岛 · 在原地打：把屋里每张地图（房子、休息站、挑战馆、洞穴、海底、基地、神殿、冠军赛）走一遍，问「在这里打起来会在哪打」，挑出来的地方另外用地图原来的字核对一遍
// 户外的是 tools/battle/spots.js。用法：node tools/battle/spots-in.js [--only c0,i0G] [--per 40] [--worst 14] [--all 1] [--json 文件]
//   默认只看真的会打起来的地方：会遇怪的洞穴地面 / 海草抽 --per 格，训练师、岛主、冠军赛擂主的四面都问；--all 1 每一张图的每种地面都抽（剧情随时可能在哪间屋子里打）
// 查：两只怪兽脚下（各 5 个点）和中间连线上没有墙、机关门、雕像、大石头、水（在水上打的反过来）；有几处场地里站着别的人（会藏起来，不算坏）；背后的墙离两只怪兽多远。有一处不对就算坏的，最后 exit 1
const fs = require('fs'), L = require('../look/lib');
const argv = process.argv.slice(2), opt = { only: '', per: '40', worst: '14', all: '', json: '' };
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
(async () => {
  const { s, base } = await L.serve(), br = await L.launch(), t = await L.open(br, base, { look: 'new', gfx: 'low', dsf: 1 });
  await t.W(1500);
  let ids = await t.p.evaluate(() => EchoMaps.all().filter(id => { const m = EchoMaps.get(id); return m && !EchoWorldOpen.supports(m) && EchoWorldIn.supports(m); }));
  if (opt.only) ids = ids.filter(id => opt.only.split(',').includes(id));
  const all = [], sum = []; let skip = 0;
  for (const id of ids) {
    await t.p.evaluate(id => { try { EchoWorld._debug().goMap(id, 'start'); } catch (e) { /* 剧情拦住了也照样能问 */ } }, id);
    await t.p.waitForFunction(id => EchoWorld._debug().M.id === id, id, { timeout: 20000 }).catch(() => {}); await t.W(500); await t.closeDlg();
    const r = await t.p.evaluate(([id, per, every]) => {
      const R = EchoWorld._debug().R, M = EchoWorld._debug().M, out = []; if (M.id !== id || !R.spotAt) return null;
      const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], at = (x, z) => (M.grid[Math.floor(z)] || [])[Math.floor(x)] || 'X', W0 = EchoMaps.WALK;
      const foes = M.npcs.filter(n => ['trainer', 'leader', 'rival', 'champ'].includes(n.role) || /^i12[1-5]$/.test(id));
      const wild = []; for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) { const c = at(x, y); if (M.kind === 'under' ? c === ',' : c === '_' && !/^i/.test(id)) wild.push([x, y]); }
      if (!every && !foes.length && !wild.length) return 'none';
      const cells = wild.slice(); if (every) for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (W0.includes(at(x, y)) && !M.warps.some(w => w.x === x && w.y === y)) cells.push([x, y]);
      const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); }; cells.sort((a, b) => h(a[0], a[1]) - h(b[0], b[1]));
      const pick = cells.slice(0, per).map((q, i) => ({ x: q[0], y: q[1], dir: DIRS[i % 4], foe: null, kind: 'wild', hab: M.kind === 'under' ? 'water' : 'cave' }));
      foes.forEach(n => DIRS.forEach(d => { if (W0.includes(at(n.x + d[0], n.y + d[1]))) pick.push({ x: n.x + d[0], y: n.y + d[1], dir: [-d[0], -d[1]], foe: { x: n.x, y: n.y }, kind: n.role === 'trainer' ? 'trainer' : 'leader', hab: 'grass' }); }));
      for (const o of pick) {
        const t0 = performance.now(), q = R.spotAt(o), ms = performance.now() - t0; if (!q || !q.spot) { out.push({ id, x: o.x, y: o.y, foe: !!o.foe, none: 1, c: at(o.x, o.y), ms }); continue; }
        const S = q.spot, c = Math.cos(S.yaw), n = Math.sin(S.yaw), P = (x, z) => [S.x + S.s * (x * c + z * n), S.z + S.s * (z * c - x * n)], bad = []; let soft = 0, ppl = 0;
        const HARD = S.water ? 'XWR.:_' : 'XWRLZO|nbrQPk~D', look = (p, what) => { const ch = at(...p); if (HARD.includes(ch)) { if (S.loose && what[0] === 'e') soft++; else bad.push(what + ch); } else if (!S.water && !W0.includes(ch) && !(ch >= '1' && ch <= '9')) soft++; };
        for (const sd of [-1.75, 1.75]) for (const [a, b] of [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]]) look(P(sd + a, b), (a || b ? 'edge@' : 'foot@') + sd); for (let x = -1.4; x <= 1.4; x += .2) look(P(x, 0), 'mid');
        for (const p of M.npcs) { if (p.hide || o.foe && p.x === o.foe.x && p.y === o.foe.y) continue; const dx = (p.x + .5 - S.x) / S.s, dz = (p.y + .5 - S.z) / S.s, lx = dx * c - dz * n, lz = dx * n + dz * c; if (Math.abs(lx) < 2.5 && Math.abs(lz) < .7) ppl++; }
        let back = 9; for (const x of [-1.75, 0, 1.75]) for (let z = .4; z < 9; z += .2) if ('XWR'.includes(at(...P(x, -z)))) { back = Math.min(back, z); break; }
        out.push({ id, x: o.x, y: o.y, foe: !!o.foe, kind: o.kind, sx: +S.x.toFixed(2), sz: +S.z.toFixed(2), yaw: +S.yaw.toFixed(2), s: S.s, v: +S.score.toFixed(2), loose: S.loose, water: S.water, soft, ppl, back: +back.toFixed(1), far: +Math.hypot(S.x - o.x - .5, S.z - o.y - .5).toFixed(1), bad, ms, why: S.why });
      }
      return out;
    }, [id, +opt.per, !!+opt.all]);
    if (r === 'none') { skip++; continue; } if (!r) { console.log(id, '没画成新画风，跳过'); continue; }
    all.push(...r);
    const g = r.filter(q => !q.none), bad = g.filter(q => q.bad.length);
    sum.push({ id, n: r.length });
    console.log(id.padEnd(5), String(r.length).padStart(3) + ' 处', '没地方 ' + (r.length - g.length), '缩小 ' + g.filter(q => q.s < 1).length, '凑合 ' + g.filter(q => q.loose).length, '站着人 ' + g.filter(q => q.ppl).length, '坏 ' + bad.length, '最低 ' + (g.length ? Math.min(...g.map(q => q.v)).toFixed(1) : '-'), '平均 ' + (g.length ? (g.reduce((a, q) => a + q.v, 0) / g.length).toFixed(1) : '-'), '背后的墙最近 ' + (g.length ? Math.min(...g.map(q => q.back)) : '-'), '最远 ' + (g.length ? Math.max(...g.map(q => q.far)) : '-'), '最慢 ' + Math.max(...r.map(q => q.ms)).toFixed(0) + 'ms', bad.slice(0, 3).map(q => '[' + q.x + ',' + q.y + ' ' + [...new Set(q.bad)].slice(0, 3).join(' ') + ']').join(' '));
  }
  const g = all.filter(q => !q.none), none = all.filter(q => q.none), bad = g.filter(q => q.bad.length);
  console.log('\n一共 ' + sum.length + ' 张图（另有 ' + skip + ' 张不会打起来，没看）、' + all.length + ' 处：没地方 ' + none.length + '，缩小 ' + g.filter(q => q.s < 1).length + '，凑合 ' + g.filter(q => q.loose).length + '，场地里站着别的人 ' + g.filter(q => q.ppl).length + '，坏的 ' + bad.length);
  if (none.length) console.log('没地方：' + none.slice(0, 40).map(q => q.id + ' ' + q.x + ',' + q.y + q.c + (q.foe ? '(训练师)' : '')).join('；'));
  console.log('最差的：'); g.sort((a, b) => a.v - b.v).slice(0, +opt.worst).forEach(q => console.log('  ' + q.id, q.x + ',' + q.y, q.foe ? q.kind : '野外', '→', q.sx + ',' + q.sz, q.v, 's' + q.s, q.loose ? '凑合' : '', q.water ? '水上' : '', '离 ' + q.far, '背后的墙 ' + q.back, [...new Set(q.bad)].join(' '), q.why.slice(0, 160)));
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify(all));
  if (t.errs.length) console.log('ERR', t.errs.slice(0, 3));
  await br.close(); s.close(); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
