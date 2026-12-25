// 在真的大地图里拍骑着怪兽的样子：node tools/ride/game.js <输出文件夹> <哪一组> [--lead stardragon] [--vp 420x920]
//   walk 伙伴画大走在旁边 / mount 骑上去的几步 / ride 各个方向跑 / off 下来的几步 / views 横屏、小屏的按钮
const path = require('path'), fs = require('fs'), L = require('../look/lib.js');
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A[i + 1]; };
const out = A[0], what = A[1] || 'walk', lead = opt('lead', 'stardragon'), vp = opt('vp', '420x920').split('x').map(Number), map = opt('map', 't0'), at = opt('at', '14,9').split(',').map(Number), gfx = opt('gfx', 'high');
(async () => {
  fs.mkdirSync(out, { recursive: true }); const { s, base } = await L.serve(), b = await L.launch(); try {
    const t = await L.open(b, base, { look: 'new', gfx, vp: { width: vp[0], height: vp[1] }, dsf: 1.5, save: { run: true, ride: true, lead, badges: { 0: 1 }, gender: opt('gender', 'boy') } }), p = t.p, W = t.W;
    await t.closeDlg(); if (map !== 't0') await t.go(map); await p.evaluate(([x, y, d]) => { const D = EchoWorld._debug(); D.M.npcs.forEach(n => { n.sight = 0; }); EchoWorld._debug().warp ? 0 : 0; D.PL.x = D.PL.fx = x; D.PL.y = D.PL.fy = y; D.PL.dir = d; }, [at[0], at[1], opt('dir', 'down')]); await W(2500); await t.closeDlg();
    const st = () => p.evaluate(() => { const r = EchoWorld._debug().R.probe(); return { ride: r.ride, player: r.player, st: EchoRide._().st, z: EchoRide._().Z, spot: EchoRide.spot, fol: r.fol && r.fol.at }; });
    const n = what + '-' + lead + '-', shot = async k => { await t.shot(path.join(out, n + k + '.jpg')); }; const J = o => JSON.stringify(o, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v);
    if (what === 'walk') { await shot('0stand'); console.log(J(await st())); const K = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']; for (const k of K) { await p.keyboard.down(k); await W(700); await shot(k); console.log(k, J(await st())); await p.keyboard.up(k); } await W(600); await shot('9stop'); console.log(J(await st())); }
    if (what === 'mount' || what === 'off') {
      // 一步一步拍：把时间定住（ride.js 的 k 由我们给）
      const phase = async (ph, ks) => { for (const k of ks) { await p.evaluate(([ph, k]) => { const V = EchoRide._().V; window.__k = [ph, k]; }, [ph, k]); await W(260); await shot(ph + '-' + String(k * 100).padStart(3, '0')); console.log(ph, k, J(await st())); } };
      await p.evaluate(() => { EchoRide.ask('on'); const t0 = EchoRide.tick; EchoRide.tick = now => { if (!window.__k) return t0(now); const V = EchoRide._().V; V.st = __k[0]; V.k = __k[1]; }; }); 
      if (what === 'mount') { await phase('call', [.4, .9]); await phase('mount', [.15, .3, .45, .6, .8]); } else { await phase('call', [.9]); await phase('mount', [.9]); await phase('ride', [1]); await phase('down', [.15, .3, .5, .7, .95]); }
    }
    if (what === 'ride') { await p.evaluate(() => EchoRide.ask('on')); await p.waitForFunction(() => EchoRide.riding(), null, { timeout: 8000 }).catch(() => console.log('没骑上')); await W(500); await shot('0stand'); console.log(J(await st())); for (const k of (opt('keys', 'ArrowRight,ArrowDown,ArrowLeft,ArrowUp')).split(',')) { for (const q of k.split('+')) await p.keyboard.down(q); await W(+opt('ms', 650)); await shot(k); console.log(k, J(await st())); for (const q of k.split('+')) await p.keyboard.up(q); } await W(500); await shot('9stop'); console.log(J(await st())); }
    if (what === 'views') { await shot(vp.join('x')); console.log(J(await p.evaluate(() => [...document.querySelectorAll('#w-ctrl .ab button')].map(b => { const r = b.getBoundingClientRect(); return [b.id || b.className, r.x, r.y, r.width, r.height, b.hidden, b.innerText]; })))); }
  } finally { await b.close(); s.close(); }
})().catch(e => { console.error(e); process.exit(1); });
