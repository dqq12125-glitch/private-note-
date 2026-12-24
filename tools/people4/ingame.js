// 回声岛 · 新人物在游戏里的照片（大地图：走 / 跑 / 跟着的怪兽 / 和人说话（对话框里的新头像）/ 屋里 / 骑车 / 踏浪；船长、岛主）
// 用法：node tools/people4/ingame.js [输出目录] [walk,run,follow,talk,talk2,indoor,bike,surf,npc,cast]
//   cast = 随便点几个岛民在 TA 自己的地图上拍（竖屏 + 横屏）：WHO=polly@i0G,guard@t0@0,msli@t1 node tools/people4/ingame.js 目录 cast
//   真显卡的无头浏览器（tools/look/lib.js），新画风；对战的照片用 tools/battle/shots.js
//   _stats.txt 记每张图的 draw call 和三角形；GFX=mid 拍标准档（默认精美档）
const path = require('path'), fs = require('fs');
const L = require(path.join(__dirname, '..', 'look', 'lib.js'));
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'tests', 'screenshots', 'people4', 'game')); fs.mkdirSync(OUT, { recursive: true });
const only = (process.argv[3] || '').split(',').filter(Boolean), want = k => !only.length || only.includes(k);
const VP = { port: { width: 402, height: 874 }, land: { width: 874, height: 402 } };
const R = d => d * Math.PI / 180;
(async () => {
  // ECHO_SWAP=1：还没发布的新模型（art/people4）换进去看，见 srv.js；ECHO_ONLY=boy 只拍这个主角
  const { s, base } = await (process.env.ECHO_SWAP ? require('./srv').serve() : L.serve()), br = await L.launch(); const log = [], G = ['boy', 'girl'].filter(g => !process.env.ECHO_ONLY || g === process.env.ECHO_ONLY);
  async function sess(name, o, fn) {
    if (!want(name)) return;
    const go = () => L.open(br, base, Object.assign({ look: 'new', gfx: process.env.GFX || 'high', vp: VP.port, dsf: 2 }, o));
    let t; try { t = await go(); } catch (e) { console.log('再开一次', name, e.message.split('\n')[0]); t = await go(); }   // 电脑忙的时候第一次点「进地图」会超时
    try { await fn(t); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); }
    if (t.errs.length) console.log('  页面报错', name, t.errs.length);
    await t.ctx.close();
  }
  const orb = (t, a, tilt) => t.p.evaluate(([a, b]) => EchoWorld._debug().R.orbit('set', a, b), [R(a), tilt || 0]);
  const shot = async (t, f) => { await t.p.screenshot({ path: path.join(OUT, f + '.jpg'), type: 'jpeg', quality: 90 }); console.log('shot', f); };
  const stats = async (t, tag) => { const i = await t.info(); log.push(tag + ' calls ' + i.calls + ' tris ' + i.tris); console.log(tag, JSON.stringify(i)); };
  // 找一块平地（离地图中间近）
  const open = (t, near) => t.p.evaluate(near => { const d = EchoWorld._debug(), M = d.M, W = '.,=F:S'; const ok = []; M.grid.forEach((r, j) => [...r].forEach((c, i) => { if (W.includes(c) && W.includes((M.grid[j] || '')[i + 1] || '#') && W.includes((M.grid[j] || '')[i + 2] || '#') && W.includes((M.grid[j + 1] || '')[i] || '#') && !M.npcs.some(n => Math.abs(n.x - i) + Math.abs(n.y - j) < 3)) ok.push([i, j]); })); const [cx, cy] = near || [M.W / 2, M.H / 2]; ok.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy)); return ok[0]; }, near);
  const walkShot = async (t, dir, ms, f) => { const K = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir]; await t.p.keyboard.down(K); await t.W(ms); await shot(t, f); await t.p.keyboard.up(K); };

  for (const g of G) {
    // 一格一格走（走路的样子）
    await sess('walk', { save: { gender: g } }, async t => {
      const [x, y] = await open(t); await t.tp(x, y, 'right'); await t.W(1500); await orb(t, -40, .05); await t.W(1200);
      await walkShot(t, 'right', 650, 'walk-' + g); await stats(t, 'walk-' + g);
    });
    // 自由跑
    await sess('run', { save: { gender: g, run: true } }, async t => {
      const [x, y] = await open(t); await t.tp(x, y, 'right'); await t.W(1500); await orb(t, -50, .05); await t.W(1000);
      await walkShot(t, 'right', 900, 'run-' + g); await stats(t, 'run-' + g);
    });
  }
  // 跟着的怪兽（站着，镜头转到前面）
  for (const g of G) await sess('follow', { save: { gender: g } }, async t => {
    const [x, y] = await open(t); await t.tp(x, y, 'down'); await t.W(1200); await orb(t, 200, .1); await t.W(2000); await shot(t, 'follower-' + g);
  });
  // 和人说话：t0 的博士（1 号）、Ms Rosa（奶奶，4 号）——站到旁边按 A，对话框里是新头像
  for (const [nid, tag] of [[1, 'prof'], [4, 'granny']]) await sess('talk', { save: { gender: 'boy' } }, async t => {
    const pos = await t.p.evaluate(nid => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.id == nid || q.n == nid) || d.M.npcs.find(q => q.look && (q.look === (nid === 1 ? 'prof' : 'granny') || q.look.id === (nid === 1 ? 'prof' : 'granny'))); if (!n) return null; const W = EchoMaps.WALK; for (const [dx, dy, f] of [[0, 1, 'up'], [1, 0, 'left'], [-1, 0, 'right'], [0, -1, 'down']]) { const c = (d.M.grid[n.y + dy] || '')[n.x + dx]; if (c && W.includes(c)) return [n.x + dx, n.y + dy, f, n.x, n.y]; } return null; }, nid);
    if (!pos) { console.log('没找到', tag); return; }
    await t.tp(pos[0], pos[1], pos[2]); await t.W(1500); await orb(t, { up: 150, left: 120, right: -120, down: 20 }[pos[2]] || 150, .08); await t.W(1200);
    await t.p.keyboard.press('z'); await t.W(1800); await shot(t, 'talk-' + tag); await stats(t, 'talk-' + tag);
  });
  // 屋里（博士的研究所 / 自己家）
  await sess('indoor', { save: { gender: 'girl' } }, async t => {
    const ids = await t.p.evaluate(() => EchoMaps.all().map(x => typeof x === 'string' ? x : x.id).filter(id => /^i0/.test(id)));
    console.log('屋里的图', ids.join(' '));
    for (const id of ids.slice(0, 3)) { await t.go(id, 'start'); await t.W(2500); await t.closeDlg(); const p = await open(t); if (p) await t.tp(p[0], p[1], 'down'); await t.W(1800); await shot(t, 'indoor-' + id); await stats(t, 'indoor-' + id); }
  });
  // 骑车
  for (const g of G) await sess('bike', { save: { gender: g } }, async t => {
    await t.p.evaluate(() => EchoGame.S.mon.bag.bike = 1);
    const [x, y] = await open(t); await t.tp(x, y, 'right'); await t.p.evaluate(() => { EchoWorld._debug().PL.bike = true; }); await t.W(1200); await orb(t, -50, .05); await t.W(1000);
    await walkShot(t, 'right', 700, 'bike-' + g);
  });
  // 踏浪（骑在跟着的怪兽背上）
  for (const g of G) await sess('surf', { save: { gender: g, lead: 'tidalfin', badges: Object.fromEntries([...Array(13).keys()].map(i => [i, 1])) } }, async t => {
    await t.go('s9', 'start'); await t.W(2500); await t.closeDlg();
    const p = await t.p.evaluate(() => { const M = EchoWorld._debug().M, ok = []; M.grid.forEach((r, j) => [...r].forEach((c, i) => { if (c === '~' && (r[i + 1] === '~') && (r[i + 2] === '~')) ok.push([i, j]); })); return ok[Math.floor(ok.length / 2)]; });
    await t.tp(p[0], p[1], 'right'); await t.p.evaluate(() => { EchoWorld._debug().PL.surf = true; }); await t.W(1500); await orb(t, -60, .05); await t.W(1200);
    await walkShot(t, 'right', 800, 'surf-' + g);
  });
  // 船长（第 4 岛码头的渡轮）、岛主（第 0 岛挑战馆的波利船长、最后一岛的老岛主）
  for (const [who, map] of [['gale', null], ['polly', 'i0G'], ['leader', 'i12G']]) await sess('npc', { save: { gender: 'boy', badges: Object.fromEntries([...Array(13).keys()].map(i => [i, 1])) } }, async t => {
    let m = map;
    if (!m) m = await t.p.evaluate(who => (EchoMaps.all().map(x => typeof x === 'string' ? x : x.id).find(id => { const M = EchoMaps.get(id); return M && (M.npcs || []).some(n => n.look === who); })), who);
    await t.go(m, 'start'); await t.W(2500); await t.closeDlg();
    const pos = await t.p.evaluate(who => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.look === who || (q.look && q.look.id === who) || q.role === (who === 'gale' ? 'ferry' : 'leader')); if (!n) return null; const W = EchoMaps.WALK; for (const [dx, dy, f] of [[0, 2, 'up'], [2, 0, 'left'], [-2, 0, 'right'], [0, 1, 'up'], [1, 0, 'left'], [-1, 0, 'right']]) { const c = (d.M.grid[n.y + dy] || '')[n.x + dx]; if (c && W.includes(c)) return [n.x + dx, n.y + dy, f]; } return null; }, who);
    if (!pos) { console.log('没找到', who, m); return; }
    await t.tp(pos[0], pos[1], pos[2]); await t.W(1500); await orb(t, { up: 155, left: 125, right: -125 }[pos[2]] || 150, .1); await t.W(1500);
    await shot(t, 'npc-' + who + '-' + m);
    await t.p.keyboard.press('z'); await t.W(1800); await shot(t, 'talk-' + who); await stats(t, 'npc-' + who);
  });
  // 面对面说话：主角站在 TA 前面两格、镜头在主角身后（看得见 TA 的脸），再按 A
  for (const [who, map] of [['prof', 't0'], ['granny', 't0'], ['gale', 't4'], ['polly', 'i0G'], ['leader', 'i12G']]) await sess('talk2', { save: { gender: who === 'granny' ? 'girl' : 'boy', badges: Object.fromEntries([...Array(13).keys()].map(i => [i, 1])) } }, async t => {
    if (map !== 't0') { await t.go(map, 'start'); await t.W(2500); await t.closeDlg(); }
    const pos = await t.p.evaluate(who => { const d = EchoWorld._debug(), lk = q => q.look === who || (q.look && q.look.id === who); const n = d.M.npcs.find(q => lk(q)) || (who === 'prof' ? d.M.npcs.find(q => q.id == 1) : who === 'polly' || who === 'leader' ? d.M.npcs.find(q => q.role === 'leader') : null); if (!n) return null; const W = EchoMaps.WALK; n.face = 'down'; n.dir = 'down';
      for (const [dx, dy] of [[0, 2], [0, 1], [1, 2], [-1, 2]]) { const c = (d.M.grid[n.y + dy] || '')[n.x + dx]; if (c && W.includes(c) && !d.M.npcs.some(q => q.x === n.x + dx && q.y === n.y + dy)) return [n.x + dx, n.y + dy, n.x, n.y]; } return null; }, who);
    if (!pos) { console.log('没找到', who); return; }
    await t.tp(pos[0], pos[1], 'up'); await t.W(1500); await orb(t, 12, .02); await t.W(1500);
    await shot(t, 'face-' + who);
    if (pos[1] - pos[3] === 2) { await t.tp(pos[0], pos[1] - 1, 'up'); await t.W(800); }
    await t.p.keyboard.press('z'); await t.W(2000); await shot(t, 'talk2-' + who);
  });
  // 点名的几个岛民：主角站在 TA 面前两格，镜头在主角侧后方；先拍一张站着的，再走近一格说话。每个人竖屏、横屏各一遍
  for (const it of (process.env.WHO || 'polly@i0G,guard@t0@0,fisher@t0,msli@t1,teacher@t2,chefmei@t10').split(',')) for (const vp of (process.env.VPS || 'port,land').split(',')) {
    const [who, map, bd] = it.split('@');   // 第三样 = 有几枚徽章（守路的人只有没徽章时才在：guard@t0@0）
    await sess('cast', { vp: VP[vp], save: { gender: 'girl', badges: Object.fromEntries([...Array(bd == null ? 13 : +bd).keys()].map(i => [i, 1])) } }, async t => {
      await t.go(map, 'start'); await t.W(2500); await t.closeDlg();
      const pos = await t.p.evaluate(who => { const d = EchoWorld._debug(), W = EchoMaps.WALK, is = q => { const l = typeof q.look === 'string' ? EchoPeople.LOOKS[q.look] : q.look; return l && EchoPeople.modelOf(l) === who; };
        const n = d.M.npcs.find(q => is(q) && !q.showIf && q.role !== 'guard') || d.M.npcs.find(is) || d.M.npcs.find(q => q.role === { polly: 'leader', leader: 'leader', nurse: 'nurse', clerk: 'clerk' }[who]); if (!n) return null; n.face = n.dir = 'down';
        for (const [dx, dy, f] of [[0, 2, 'up'], [0, 1, 'up'], [2, 0, 'left'], [-2, 0, 'right'], [1, 0, 'left'], [-1, 0, 'right']]) { const c = (d.M.grid[n.y + dy] || '')[n.x + dx]; if (c && W.includes(c) && !d.M.npcs.some(q => q.x === n.x + dx && q.y === n.y + dy)) return [n.x + dx, n.y + dy, f, n.x, n.y]; } return null; }, who);
      if (!pos) { console.log('没找到', who, map); return; }
      const f = [who, map, vp].join('-');
      await t.tp(pos[0], pos[1], pos[2]); await t.W(1500); await orb(t, { up: 14, left: 60, right: -60 }[pos[2]], .02); await t.W(1500); await shot(t, 'cast-' + f); await stats(t, 'cast-' + f);
      if (Math.abs(pos[0] - pos[3]) + Math.abs(pos[1] - pos[4]) === 2) { await t.tp((pos[0] + pos[3]) / 2, (pos[1] + pos[4]) / 2, pos[2]); await t.W(700); }
      await t.p.keyboard.press('z'); await t.W(2000); await shot(t, 'cast-' + f + '-talk');
    });
  }
  fs.writeFileSync(path.join(OUT, '_stats.txt'), log.join('\n') + '\n');
  await br.close(); s.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
