// 回声岛 · 真的自由跑一遍：每张户外地图随机挑几个能走的格子，镜头在身后，按住方向键跑一小段再拍——固定机位看不出的毛病（贴着墙、钻进树里、挡住主角）靠这个找
// 用法：node tools/look/roam.js [--map t0,r0] [--n 4] [--seed 1] [--view land|port] [--tag roam] [--gfx high] [--out 目录] [--stay 1 只站着不跑] [--noshot 1 只量不拍] [--at 'x,y,yaw度;…' 指定地方（配一张 --map）] [--spots 'r0:16,15,90:名字;t1:25,16,0:名字' 各张图上指定的地方]
// 每个地方打一行：主角露出来多少（seen）、那一块真的是主角多少（solid，主角自己被淡掉时很低）、俯角、镜头离主角多远、三角形；最后列出有毛病的
const fs = require('fs'), path = require('path'), L = require('./lib');
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const VIEWS = { land: { width: 852, height: 393 }, port: { width: 393, height: 852 } };
const DIR = opt('out', path.join(L.OUT, 'roam')), tag = opt('tag', 'roam');
(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const { s, base } = await L.serve(), b = await L.launch(), bad = [];
  for (const v of opt('view') ? [opt('view')] : ['land', 'port']) {
    const fresh = async () => {
      const t = await L.open(b, base, { look: 'new', gfx: opt('gfx', 'high'), vp: VIEWS[v], dsf: +opt('dsf', 1.5), save: { run: true } });
      await t.p.addStyleTag({ content: '#world > *:not(#w-view):not(canvas), #world [id^=w-]:not(#w-view), .toast, #toast { visibility: hidden !important } #w-view, #w-view canvas { visibility: visible !important }' }); await t.W(2500); return t;
    };
    let t = await fresh();
    const SP = {}; if (opt('spots')) opt('spots').split(';').forEach(q => { const [id, a, nm] = q.split(':'), n = a.split(',').map(Number); (SP[id] || (SP[id] = [])).push([n[0], n[1], n[2] * Math.PI / 180, nm]); });
    const maps = opt('spots') ? Object.keys(SP) : opt('map') ? opt('map').split(',') : await t.p.evaluate(() => EchoMaps.all().filter(id => EchoWorldOpen.supports(EchoMaps.get(id)) && !EchoMaps.get(id).dark));
    for (const id of maps) {
      await t.go(id, 'start'); await t.W(1800);
      if (!(await t.p.evaluate(() => document.body.className.includes('scr-world')))) { await t.ctx.close(); t = await fresh(); await t.go(id, 'start'); await t.W(2000); }
      const spots = SP[id] || (opt('at') ? opt('at').split(';').map(q => { const a = q.split(',').map(Number); return [a[0], a[1], a[2] * Math.PI / 180]; }) : await t.p.evaluate(([n, seed]) => {
        const M = EchoWorld._debug().M; let h = seed * 7919; for (const c of M.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
        const rnd = () => { h = (h + 0x6D2B79F5) >>> 0; let q = Math.imul(h ^ (h >>> 15), 1 | h); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
        const ok = []; M.grid.forEach((r, y) => { for (let x = 0; x < M.W; x++) if (EchoMaps.WALK.includes(r[x]) && !'wIL'.includes(r[x]) && !(M.exits || []).some(e => Math.abs(e.x - x) + Math.abs(e.y - y) < 2) && !M.npcs.some(p => p.x === x && p.y === y)) ok.push([x, y]); });
        const out = []; for (let i = 0; i < n && ok.length; i++) { const c = ok[Math.floor(rnd() * ok.length)]; out.push([c[0], c[1], (Math.floor(rnd() * 8) * Math.PI / 4)]); } return out;
      }, [+opt('n', 4), +opt('seed', 1)]));
      for (let i = 0; i < spots.length; i++) {
        const [x, y, yaw] = spots[i];
        // 站过去、镜头转到身后：「上」就是往 yaw 那边跑
        // 上一段跑进了门、走出了地图：回来
        const st = await t.p.evaluate(() => { const d = EchoWorld._debug(); return { map: d.M.id, ok: !!d.R.probe && d.R.look === 'new', kind: d.R.kind, err: window.EchoErr ? EchoErr.list().slice(-4).map(e => JSON.stringify(e).slice(0, 400)) : [] }; });
        if (!st.ok) { console.log('!! 渲染器退成了 ' + st.kind + '（' + st.map + '）', st.err.join('\n')); bad.push('渲染器退了 ' + id); await t.ctx.close(); t = await fresh(); await t.go(id, 'start'); await t.W(2000); }
        else if (st.map !== id) { await t.go(id, 'start'); await t.W(1800); }
        await t.p.evaluate(() => { EchoWorld._debug().M.npcs.forEach(n => { n.sight = 0; }); });   // 对手别冲上来挑战
        await t.tp(x, y, 'up'); await t.p.evaluate(o => EchoWorld._debug().R.orbit('set', Math.atan2(Math.sin(o + Math.PI), Math.cos(o + Math.PI))), yaw);
        await t.W(500); await t.closeDlg();
        if (!opt('stay')) await t.hold('up', 700); else await t.W(500);
        await t.W(120);
        const f = path.join(DIR, (spots[i][3] || id + '-' + i) + '-' + v + '-' + tag + '.jpg');
        if (!opt('noshot')) await t.p.screenshot({ path: f, type: 'jpeg', quality: 88 });
        const q = await t.p.evaluate(() => { const R = EchoWorld._debug().R, pr = R.probe(), inf = R.info(); const d = Math.hypot(pr.cam[0] - pr.player[0], pr.cam[1] - pr.player[1] - .8, pr.cam[2] - pr.player[2]); return { seen: pr.seen ? pr.seen() : null, solid: pr.seen ? pr.seen(true) : null, pitch: pr.pitch * 180 / Math.PI, d, p: pr.player, tris: inf.render.triangles, calls: inf.render.calls }; }).catch(e => ({ err: e.message }));
        const sn = typeof q.seen === 'number' ? q.seen : q.seen && q.seen.all != null ? q.seen.all : q.seen;
        const line = v + ' ' + (id + '-' + i).padEnd(8) + ' at ' + [x, y].join(',') + ' yaw ' + Math.round(yaw * 180 / Math.PI) + ' seen ' + JSON.stringify(sn) + ' solid ' + (q.solid == null ? '-' : q.solid.toFixed(2)) + ' pitch ' + (q.pitch || 0).toFixed(1) + ' dist ' + (q.d || 0).toFixed(2) + ' tris ' + q.tris + ' calls ' + q.calls + (q.err ? ' ERR ' + q.err : '');
        console.log(line); if (q.err || (typeof sn === 'number' && sn < .7) || (typeof q.solid === 'number' && q.solid < .55) || q.pitch > 30) bad.push(line);
      }
      if (t.errs.length) { console.log('报错', t.errs.slice(0, 3).join(' | ')); t.errs.length = 0; }
    }
    await t.ctx.close();
  }
  console.log('---- 要看一眼的 ' + bad.length + '\n' + bad.join('\n'));
  await b.close(); s.close();
})().catch(e => { console.error(e); process.exit(1); });
