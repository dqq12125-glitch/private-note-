// 回声岛 · 镜头顺不顺：跑直线、拐弯、贴着岩壁跑，逐帧记镜头的位置，量一帧之间速度变了多少（变得多就是「顿」一下、抖一下）
// 用法：node tools/look/smooth.js ['r0:12,34;d6b:24,12,luldru'] [--gfx high] [--max 8]
//   每张图先站到那一格，照后面写的方向（u l r d，不写就是 上 左 上 右 下 上）各跑一秒。打印变得最多的几帧；主角自己也跳了的（换地图、被传送）不算镜头的
//   镜头速度一帧变了超过 --max（格/秒）就算不顺，最后一行列出来
const L = require('./lib');
const argv = process.argv.slice(2), opt = { gfx: 'high', max: 8 }, pos = [];
for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]); }
const SPOTS = (pos[0] || 'r0:12,34;r5:8,12;d6b:24,12,luldru;v1:18,12;t2:14,20').split(';').map(q => { const [id, c] = q.split(':'), [x, y, keys] = c.split(','); return [id, +x, +y, [...(keys || 'ulurdu')].map(k => ({ u: 'up', l: 'left', r: 'right', d: 'down' })[k])]; });
(async () => {
  const { s, base } = await L.serve(), b = await L.launch(), bad = [];
  for (const [id, x, y, keys] of SPOTS) {
    const t = await L.open(b, base, { look: 'new', gfx: opt.gfx, vp: { width: 852, height: 393 }, dsf: 1, save: { run: true } });   // 一张图开一个页面：上一张图末尾可能跑进了对战
    await t.go(id, 'start'); await t.W(1500); await t.closeDlg(); await t.p.evaluate(() => EchoWorld._debug().M.npcs.forEach(n => { n.sight = 0; })); await t.tp(x, y, 'up'); await t.W(1500);
    await t.p.evaluate(() => { const R = EchoWorld._debug().R; window.__c = []; const f = ts => { if (!window.__c) return; const p = R.probe(); if (p) window.__c.push([ts, p.cam, p.player]); requestAnimationFrame(f); }; requestAnimationFrame(f); });
    for (const k of keys) await t.hold(k, 1000);
    const r = await t.p.evaluate(() => {
      const a = window.__c, out = []; window.__c = null; let pv = null;
      for (let i = 1; i < a.length; i++) {
        const dt = (a[i][0] - a[i - 1][0]) / 1000; if (dt <= 0) continue;
        const v = j => [0, 1, 2].map(k => (a[i][j][k] - a[i - 1][j][k]) / dt), c = v(1), p = v(2);
        if (pv && dt < .04) { const d = (m, n) => Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]); out.push({ i, cam: d(c, pv[0]), me: d(p, pv[1]), at: a[i][2] }); }
        pv = [c, p];
      }
      return { n: a.length, top: out.filter(q => q.me < 12).sort((m, n) => n.cam - m.cam).slice(0, 4) };
    });
    console.log(id.padEnd(4), r.n + ' 帧', r.top.map(q => `第 ${q.i} 帧 镜头 ${q.cam.toFixed(1)}（主角 ${q.me.toFixed(1)}）在 ${q.at[0].toFixed(1)},${q.at[2].toFixed(1)}`).join('；'));
    if (!r.top[0] || !r.top[0].cam) bad.push(id + ' 没跑起来'); else if (r.top[0].cam > +opt.max) bad.push(id + ' ' + r.top[0].cam.toFixed(1));
    await t.ctx.close();
  }
  console.log(bad.length ? '不顺：' + bad.join('、') : '都顺'); await b.close(); s.close(); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
