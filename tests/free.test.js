// 自由跑（2026-12-17，老板：「改成自由跑」）：world.js 的 S.settings.run。格子还是逻辑那一层，多一份连续的位置
//  flood  每张地图：圆 + 进格子能走到的格子、出口，和一格一格走的一模一样（台阶只能往下、没踏浪下不了水、门、守卫、机关门都过不去）；不跳格
//  move   八个方向、走和跑的速度、起步和停、贴着墙滑、顶着墙不抖、一格宽的口子、按帧率算不变
//  input  键盘斜着跑、Shift 慢走、摇杆推多少走多快、方向键滑到角上、切走窗口就松开、镜头转了「上」跟着转
//  touch  真的触摸：推着摇杆弹出对话（操作藏起来）时抬手，关了对话不会自己跑；左手推着、右手点别处，摇杆不断
//  warp   进门（正着、斜着、站在旁边往上推）、出来、走出地图边上一直按着接着跑、楼梯不来回弹
//  land   台阶、冰面、大石头、踏浪下水 / 上岸、瀑布、站在不能站的地方会挪出来
//  play   斜着和人说话、柜台、牌子、捡东西、剧情 step 一格不漏、剧情走路、训练师看到跑着的主角、遇怪、跟着走的怪兽、守卫
//  keep   存档存的是格子、设置里切换、关了照旧一格一格走、自动化里默认关、英语界面、经典 3D
// 运行：node tests/free.test.js（约 2 分钟；--only=flood,move 只跑几段；--maps=all 把所有地图都灌一遍，平常只灌一部分）
const H = require('./helpers');
const arg = k => { const a = process.argv.find(v => v.startsWith('--' + k + '=')); return a ? a.split('=')[1].split(',') : null; };
const only = arg('only'), on = k => !only || only.includes(k);
(async () => {
  const t = await H.open({ clock: true });   // 假时钟：机器再忙，量出来的快慢、远近都一样（touch 那一段另开一页，用真时钟）
  const { p, W } = t;
  const check = (ok, what, more) => { t.check(ok, what); if (!ok && more !== undefined) console.log('    ' + JSON.stringify(more).slice(0, 700)); return ok; };   // 没过的把数字也打出来
  const near = (a, b, e) => Math.abs(a - b) <= e;

  // ---------- 测试用的小地图 ----------
  const defineMaps = () => p.evaluate(() => {
    const E0 = { kind: 'route', z: 3, noGrass: true };
    // 空场：中间一堵墙，带一格宽的口子（第 7 行第 8 列）
    EchoMaps.define('zr1', Object.assign({ name: '跑步场', en: 'Run Field', rows: [
      'RRRRRRRRRRRRRRRRRRRRRRRR',
      'R......................R',
      'R......................R',
      'R......................R',
      'R......................R',
      'R......................R',
      'R......................R',
      'RRRRRRRR.RRRRRRRRRRRRRRR',
      'R......................R',
      'R...........1..........R',
      'R.....B................R',
      'R.................o....R',
      'R......................R',
      'RRRRRRRRRRRRRRRRRRRRRRRR'],
      npc: { 1: { say: [['Hello, runner!', '你好，跑步的人！']], face: 'down' } }, signs: [['Run!', '跑吧！']], items: ['potion'] }, E0));
    // 地形：湖和瀑布、台阶、冰、大石头、小树、楼梯
    EchoMaps.define('zr2', Object.assign({ name: '地形场', en: 'Terrain Field', rows: [
      'RRRRRRRRRRRRRRRRRRRR',
      'R~~~~~~~~RRRRRRRRRRR',
      'R~~~~~~~~R....%....R',
      'RRRRwwRRRR.........R',
      'R~~~ww~~~R.........R',
      'R~~~~~~~~RLLLLLLLLLR',
      'R~~~~~~~~R.........R',
      'R~~~~~~~~R.........R',
      'R~~~~~~~~R..O......R',
      'R~~~~~~~~R.........R',
      'R........RRIIIIII..R',
      'R...@.....RIIIIII..R',
      'R............n.....R',
      'RRRRRRRRRRRRRRRRRRRR'],
      links: { '%': ['zr3'] } }, E0));
    EchoMaps.define('zr3', { kind: 'cave', z: 3, name: '楼梯洞', rows: ['XXXXXXXXXX', 'X::::::::X', 'X::%:::::X', 'X::::::::X', 'XXXXXXXXXX'], links: { '%': ['zr2'] } });
    // 上下三张图，边上的出口连着
    const strip = (n, o) => EchoMaps.define(n, Object.assign({ name: n, en: n, rows: ['R' + (o.up ? '^^^^^' : 'RRRRR') + 'R', ...Array(6).fill('R.....R'), 'R' + (o.dn ? 'vvvvv' : 'RRRRR') + 'R'], links: Object.assign({}, o.up && { n: o.up }, o.dn && { s: o.dn }) }, E0));
    strip('zr4', { up: 'zr5' }); strip('zr5', { dn: 'zr4', up: 'zr6' }); strip('zr6', { dn: 'zr5' });
    // 草丛（遇怪）和训练师的视线
    EchoMaps.define('zr7', Object.assign({ name: '草场', en: 'Grass Field', rows: ['RRRRRRRRRRRRRRRR', 'R,,,,,,,,,,,,,,R', 'R,,,,,,,,,,,,,,R', 'R,,,,,,,,,,,,,,R', 'R..............R', 'R..............R', 'R.1............R', 'R..............R', 'RRRRRRRRRRRRRRRR'],
      npc: { 1: { role: 'trainer', face: 'right', sight: 5, team: [['bubbly', 3]] } } }, E0));
  });
  // 页面里的小工具：推着假摇杆跑一阵，每一帧记一笔
  const install = () => p.evaluate(() => {
    const dbg = () => EchoWorld._debug(), raf = () => __vt.frame();
    __vt.start();
    dbg().E.S.settings.run = true;
    window.__pos = () => { const d = dbg(), F = d.free.FR; return { map: d.M.id, x: d.PL.x, y: d.PL.y, cx: F.cx, cy: F.cy, dir: d.PL.dir, yaw: F.yaw, sp: F.sp, moving: d.PL.moving, dlg: !!d.dlg, busy: !!d.busy, surf: !!d.PL.surf, gx: F.gx, gy: F.gy }; };
    // 放到 (x, y)（可以是小数）、松开所有的键
    window.__at = async (x, y, dir) => {
      const d = dbg(); d.free.stick(0, 0); d.free.IN.keys.clear(); d.free.IN.pad.clear();
      d.PL.moving = false; d.PL.x = d.PL.fx = Math.round(x); d.PL.y = d.PL.fy = Math.round(y); d.PL.dir = dir || 'down'; d.FL.x = d.FL.fx = d.PL.x; d.FL.y = d.FL.fy = d.PL.y;
      await raf(); await raf();
      const F = dbg().free.FR; F.ix = d.PL.x; F.iy = d.PL.y; F.cx = F.hx = x; F.cy = F.hy = y; F.vx = F.vy = F.sp = 0; F.trail = [[x, y]]; F.gx = x; F.gy = y; await raf();
    };
    // 推 (x 右, y 下) 这个方向 ms 毫秒；until：'map' 换了地图就停，'stop' 有对话 / 剧情就停；keep：完了不松手
    window.__run = async (x, y, m, ms, until, keep) => {
      const o = [], t0 = performance.now(), m0 = dbg().M.id; dbg().free.stick(x, y, m);
      for (;;) {
        const now = await raf(), V = dbg().free.view(), q = __pos();
        o.push({ t: now - t0, x: V.px, y: V.py, cx: q.x, cy: q.y, yaw: V.pyaw, sp: V.pspeed, pm: V.pmoving, hop: V.hop, dir: V.pdir, dlg: q.dlg, busy: q.busy, map: q.map });
        if (now - t0 >= ms || (until === 'map' && q.map !== m0) || (until === 'stop' && (q.dlg || q.busy))) break;
      }
      if (!keep) dbg().free.stick(0, 0);
      return o;
    };
  });
  const pos = () => p.evaluate(() => __pos()), at = (x, y, d) => p.evaluate(([x, y, d]) => __at(x, y, d), [x, y, d]);
  const run = (x, y, m, ms, until, keep) => p.evaluate(a => __run(...a), [x, y, m, ms, until, keep]);
  const letGo = () => p.evaluate(() => EchoWorld._debug().free.stick(0, 0));
  const facing = () => p.evaluate(() => { const f = EchoWorld._debug().free.facing(); return f && { n: !!f.n, role: f.n && f.n.role, id: f.n && f.n.id, follower: !!f.follower, obst: f.obst, at: f.at }; });
  const last = o => o[o.length - 1];
  const speed = o => { const a = o[0], b = last(o); return Math.hypot(b.x - a.x, b.y - a.y) / (b.t - a.t) * 1000; };
  const band = (o, k) => Math.max(...o.map(q => q[k])) - Math.min(...o.map(q => q[k]));
  // 一段里最大的一下跳（按时间折算，格 / 秒）
  const jump = o => o.slice(1).reduce((m, q, i) => (q.map === o[i].map ? Math.max(m, Math.hypot(q.x - o[i].x, q.y - o[i].y) / Math.max(q.t - o[i].t, 14) * 1000) : m), 0);
  const B13 = Object.fromEntries(Array.from({ length: 13 }, (_, i) => [i, 1]));
  const BAG = { hm_cut: 1, hm_smash: 1, hm_strength: 1, hm_surf: 1, hm_fly: 1, hm_dive: 1, hm_falls: 1, hm_flash: 1 };
  const start = async o => { await t.save(Object.assign({ map: 't0' }, o)); await defineMaps(); await install(); };
  const go = async (id, how) => { await t.go(id, how); await W(80); };
  await start();

  // ---------- flood：每张地图能走到哪 ----------
  if (on('flood')) {
    const all = await p.evaluate(() => EchoMaps.all().filter(i => !/^zr/.test(i)));
    const pick = (arg('maps') || [])[0] === 'all' ? all : all.filter((id, i) => i % 4 === 0 || /^(t0|r0|r3|c0|d11a|s7|s8|i0C|i0G|i2H2)$/.test(id));
    const bad = []; let n = 0;
    for (const id of pick) {
      const r = await p.evaluate(flood, id).catch(e => ({ n: 0, bad: ['出错 ' + e.message.slice(0, 120)], miss: [] }));
      n += r.n; if (r.bad.length || r.miss.length) bad.push(id + ' 多走到 ' + r.bad.join(' ') + ' / 走不到 ' + r.miss.join(' '));
    }
    check(!bad.length && n > 1000, pick.length + ' 张地图（陆上、水面一共 ' + n + ' 格）：自由跑走得到的格子和出口，跟一格一格走的一模一样，没有跳格', bad.slice(0, 5));
    await start();
  }

  // ---------- move ----------
  if (on('move')) {
    await go('zr1');
    check(await p.evaluate(() => EchoWorld.freeMode()) === true, '开着自由跑');
    const dirs = [], yaws = [], wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4; await at(11, 3.5, 'down');
      const u = last(await run(Math.sin(a), Math.cos(a), 1, 420));
      dirs.push(Math.abs(wrap(Math.atan2(u.x - 11, u.y - 3.5) - a)) < .06); yaws.push(Math.abs(wrap(u.yaw - a)) < .12);
    }
    check(dirs.every(Boolean), '八个方向都能直着跑过去', dirs);
    check(yaws.every(Boolean), '身子朝着跑的方向（弧度，0 = 朝南、东 +90°）', yaws);
    // 快慢
    await at(2, 2, 'right'); let o = await run(1, 0, 1, 1500); const mid = o.filter(q => q.t > 400), vr = speed(mid);
    await at(2, 2, 'right'); const vw = speed((await run(1, 0, .2, 1200)).filter(q => q.t > 300));
    await at(2, 2, 'right'); const od = await run(1, .5, 1, 900), vd = speed(od.filter(q => q.t > 300));
    check(near(vr, 5.2, .3) && near(vw, 1.9, .2) && near(vd, 5.2, .3), '推到底跑 ' + vr.toFixed(2) + ' 格 / 秒、轻轻推走 ' + vw.toFixed(2) + '、斜着跑 ' + vd.toFixed(2) + '（不因为斜着就更快）', { vr, vw, vd });
    check(near(last(mid).sp, vr, .35) && mid.every(q => q.pm), '给画面的速度（pspeed）就是真的速度', { sp: last(mid).sp, vr });
    check(jump(o) < 9 && jump(od) < 9, '一路没有跳一下的（最大 ' + Math.max(jump(o), jump(od)).toFixed(1) + ' 格 / 秒）');
    // 起步和停
    await at(4, 3, 'right'); o = await run(1, 0, 1, 700); const up = o.find(q => q.sp > 3.6), x0 = last(o).x, rest = await run(0, 0, 0, 500), still = rest.find(q => Math.abs(q.x - last(rest).x) < .01);
    check(last(rest).x - x0 < .5 && still.t < 220 && last(rest).sp === 0, '松手很快停住（滑了 ' + (last(rest).x - x0).toFixed(2) + ' 格、' + Math.round(still.t) + ' 毫秒）', last(rest));
    check(up && up.t < 330, '起步快（' + (up ? Math.round(up.t) : '没') + ' 毫秒跑起来）');
    // 掉头
    await at(12, 3, 'right'); await run(1, 0, 1, 500, null, true); o = await run(-1, 0, 1, 500); const turned = o.find(q => Math.abs(wrap(q.yaw + Math.PI / 2)) < .4);
    check(turned && turned.t < 320, '掉头快（' + (turned ? Math.round(turned.t) : '没转过来') + ' 毫秒转过身）');
    // 顶着墙：站住、不抖、身子照样转、速度是 0
    await at(5, 1, 'down'); o = await run(0, -1, 1, 900); let tail = o.filter(q => q.t > 500);
    check(tail.every(q => q.sp === 0 && !q.pm) && band(tail, 'y') < .004 && near(Math.abs(tail[0].yaw), Math.PI, .1), '正对着墙推：站住、不抖、脸转过去、速度 0', tail[0]);
    check(near(tail[0].y, .78, .03), '停在离墙半个身子的地方（y = ' + tail[0].y.toFixed(2) + '）');
    o = await run(.08, -1, 1, 600); tail = o.filter(q => q.t > 250);
    check(band(tail, 'x') < .02, '差一点点没对正（5° 以内）：也站住，不沿着墙慢慢蹭');
    // 贴着墙滑
    await at(3, 1.2, 'down'); tail = (await run(1, -1, 1, 900)).filter(q => q.t > 300); const vs = speed(tail);
    check(vs > 3.4 && vs < 5.3 && band(tail, 'y') < .02, '斜着推墙：贴着墙滑过去（' + vs.toFixed(2) + ' 格 / 秒），不抖', { vs });
    await at(20, 4, 'down'); tail = (await run(1, 1, 1, 1300)).filter(q => q.t > 1000);
    check(tail.every(q => q.sp < .05) && tail[0].cx === 22 && tail[0].cy === 6, '推进墙角：停住、没卡进墙里', last(tail));
    // 一格宽的口子：正着、偏半格、斜着都过得去
    for (const [x, y, sx, sy, name] of [[8, 4, 0, 1, '正着'], [8.35, 4, 0, 1, '偏右三分之一格'], [7.36, 5, 0, 1, '偏左大半格（顶着口子边上的墙）'], [5.5, 4, .75, 1, '斜着']]) {
      await at(x, y, 'down'); o = await run(sx, sy, 1, 1500);
      check(o.some(q => q.cx === 8 && q.cy === 7) && last(o).cy >= 8, '一格宽的口子，' + name + '跑过去', last(o));
    }
    await at(5, 5, 'down'); o = await run(0, 1, 1, 900); check(last(o).cy === 6 && near(last(o).x, 5, .05), '口子不在旁边：不会被拉过去', last(o));
    // 绕人：人占着的那一格进不去，蹭着边滑过去
    await at(11.5, 11, 'up'); o = await run(0, -1, 1, 1100); check(!o.some(q => q.cx === 12 && q.cy === 9) && last(o).cy <= 9, '从人旁边蹭过去，没踩进 TA 那一格', last(o));
    await at(12, 11, 'up'); o = await run(0, -1, 1, 700); check(last(o).cy === 10 && near(last(o).y, 9.64, .04), '正对着人：停在 TA 面前', last(o));
    // 帧率不一样，跑出来一样远（纯计算）
    const far = await p.evaluate(() => { const F = EchoWorld._debug().free, out = []; for (const hz of [20, 30, 60, 120]) { const S = { cx: 2, cy: 1, vx: 0, vy: 0, ix: 2, iy: 1 }; for (let i = 0; i < hz * 2; i++) F.sim(S, { x: Math.sin(1.2), z: Math.cos(1.2), v: 5.2 }, 1 / hz, () => true); out.push([S.cx, S.cy]); } return out; });
    check(far.every(q => Math.hypot(q[0] - far[2][0], q[1] - far[2][1]) < .25), '每秒 20、30、60、120 帧跑 2 秒，到的地方一样', far);
  }

  // ---------- input ----------
  if (on('input')) {
    await go('zr1');
    const keys = async (ks, ms) => { const a = await pos(); for (const k of ks) await p.keyboard.down(k); await W(ms); const b = await pos(); for (const k of ks) await p.keyboard.up(k); await W(250); return { dx: b.cx - a.cx, dy: b.cy - a.cy }; };
    await at(4, 2, 'down'); let k = await keys(['ArrowRight', 'ArrowDown'], 600);
    check(k.dx > 1.4 && near(k.dx, k.dy, .3), '键盘：右 + 下 一起按 = 斜着跑', k);
    await at(16, 5, 'down'); k = await keys(['w', 'a'], 600); check(k.dx < -1.4 && near(k.dx, k.dy, .3), 'W + A 也一样', k);
    await at(4, 3, 'down'); k = await keys(['ArrowRight', 'ArrowLeft'], 400); check(near(k.dx, 0, .2), '左右一起按：不动', k);
    await at(4, 3, 'down'); k = await keys(['Shift', 'ArrowRight'], 900); check(k.dx > 1 && k.dx < 2.1, '按住 Shift：慢慢走', k);
    check((await pos()).sp === 0, '都松开：停住');
    await at(4, 3, 'down'); await p.keyboard.down('ArrowRight'); await W(200); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await W(300); const bx = (await pos()).cx; await W(200);
    check(near((await pos()).cx, bx, .01), '切走窗口：当作松手，不会一直跑'); await p.keyboard.up('ArrowRight');
    // 摇杆
    const box = await p.evaluate(() => { const r = document.getElementById('w-joy').getBoundingClientRect(); return { x: r.left + r.width * .5, y: r.top + r.height * .55 }; });
    const drag = async (dx, dy, ms) => {
      await at(3, 3, 'down'); await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(box.x + dx, box.y + dy, { steps: 3 }); await W(250);
      const r = await p.evaluate(async ms => { const a = __pos(), t0 = performance.now(); await __vt.run(ms); const b = __pos(), s = (performance.now() - t0) / 1000; return { v: Math.hypot(b.cx - a.cx, b.cy - a.cy) / s, a: Math.atan2(b.cx - a.cx, b.cy - a.cy), soft: !!document.querySelector('#w-joy .soft') }; }, ms);
      await p.mouse.up(); await W(220); return r;
    };
    const j0 = await drag(9, 0, 400), j1 = await drag(22, 0, 900), j2 = await drag(33, 0, 900), j3 = await drag(46, 0, 900);
    check(j0.v < .05 && near(j1.v, 1.9, .35) && j2.v > j1.v + .4 && j2.v < j3.v - .4 && near(j3.v, 5.2, .6), '摇杆：9px 不动、22px 走（' + j1.v.toFixed(1) + '）、33px 快走（' + j2.v.toFixed(1) + '）、推到底跑（' + j3.v.toFixed(1) + '）', { j0, j1, j2, j3 });
    check(j1.soft && !j3.soft, '轻轻推时摇杆有「轻」的样子，推到底没有', { j1, j3 });
    const j4 = await drag(40, 14, 700); check(near(j4.a, Math.atan2(40, 14), .08), '摇杆往哪推就往哪跑（不只是八个方向）', j4);
    check((await pos()).sp < .1, '松开摇杆：停住');
    // 方向键
    await p.evaluate(() => { EchoWorld._debug().E.S.settings.ctl = 'pad'; EchoWorld.ctlMode(); });
    const pad = await p.evaluate(() => { const r = document.getElementById('w-dpad').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    if (pad.w) {
      await at(4, 2, 'down'); await p.mouse.move(pad.x + pad.w * .85, pad.y + pad.h * .5); await p.mouse.down(); await W(350); const q0 = await pos();
      await p.mouse.move(pad.x + pad.w * .84, pad.y + pad.h * .84, { steps: 3 }); await W(500); const q1 = await pos(), lit = await p.evaluate(() => document.querySelectorAll('#w-dpad .on').length); await p.mouse.up(); await W(250);
      check(q0.cx > 4.8 && near(q0.cy, 2, .1) && q1.cy > 3 && lit === 2, '方向键：按右往右跑，手指滑到右下角 = 斜着跑（两个键都亮）', { q0, q1, lit });
      check((await pos()).sp < .1 && await p.evaluate(() => !document.querySelector('#w-dpad .on')), '松手停住、键不亮了');
    } else check(false, '方向键显示出来了', pad);
    await p.evaluate(() => { delete EchoWorld._debug().E.S.settings.ctl; EchoWorld.ctlMode(); });
    // 镜头转了：「上」= 镜头看过去的方向（渲染器的 heading()）
    const cam = await p.evaluate(async () => {
      const R = EchoWorld._debug().R, old = Object.getOwnPropertyDescriptor(R, 'heading'), out = [];
      for (const o of [0, Math.PI / 2, Math.PI, -Math.PI / 2, Math.PI / 4]) { R.heading = () => o; await __at(11, 3.5, 'down'); const s = await __run(0, -1, 1, 300), u = s[s.length - 1]; out.push([u.x - 11, u.y - 3.5, -Math.sin(o), -Math.cos(o)]); }
      if (old) Object.defineProperty(R, 'heading', old); else delete R.heading; return out;
    });
    check(cam.every(([x, y, a, b]) => { const l = Math.hypot(x, y); return l > .5 && near(x / l, a, .05) && near(y / l, b, .05); }), '镜头转到哪，摇杆的「上」就是镜头看过去的方向（0、90、180、-90、45 度）', cam);
  }

  // ---------- touch ----------
  if (on('touch')) {
    const RW = ms => p.waitForTimeout(ms);
    const ctx = await t.b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), q = await ctx.newPage();
    q.on('pageerror', e => t.errs.push(e.message));
    await q.goto(p.url()); await q.evaluate(v => localStorage.setItem('echo-island-v1', v), await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('echo-island-v1')); v.settings.run = true; return JSON.stringify(v); }));
    await q.reload(); await RW(500); await q.click('[data-act=wEnter]'); await RW(1000);
    await q.evaluate(() => { EchoMaps.define('zt1', { kind: 'route', z: 3, noGrass: true, name: 'x', en: 'x', rows: ['RRRRRRRRRRRRRRRRRRRRRRRR', ...Array(8).fill('R......................R'), 'RRRRRRRRRRRRRRRRRRRRRRRR'] }); EchoWorld._debug().goMap('zt1', null); }); await RW(900);
    const cdp = await ctx.newCDPSession(q), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    const st = () => q.evaluate(() => { const d = EchoWorld._debug(), F = d.free.FR; return { x: F.cx, sp: F.sp, jm: d.free.IN.jm, dlg: !!d.dlg }; });
    const push = async id => { await q.evaluate(() => { const d = EchoWorld._debug(); d.PL.x = d.PL.fx = 3; d.PL.y = d.PL.fy = 4; d.FL.x = d.FL.fx = 3; d.FL.y = d.FL.fy = 4; }); await T('touchStart', [[110, 640, id]]); for (let i = 1; i <= 5; i++) await T('touchMove', [[110 + i * 11, 640, id]]); };
    const say = () => q.evaluate(() => { const o = EchoStory.step; EchoStory.step = C => { if (C.pl.x < 6) return null; EchoStory.step = o; return async () => { await C.talk([{ who: 'x', en: 'Hello!', zh: '你好' }]); }; }; });
    const shut = async () => { for (let i = 0; i < 14 && (await st()).dlg; i++) { await q.evaluate(() => document.querySelector('#world [data-act=wA].ba').click()); await RW(160); } await RW(250); };
    await push(1); await RW(400); let a = await st(); await T('touchEnd', []); await RW(450); let b = await st(); check(a.sp > 3 && b.sp < .05, '手指推着跑、抬手就停', { a, b });
    await say(); await push(2); await RW(1500); a = await st(); await T('touchEnd', []); await RW(100); await shut(); b = await st(); await RW(400); const c = await st();
    check(a.dlg && !b.dlg && c.x === b.x && c.sp === 0 && c.jm === 0, '推着摇杆弹出对话、对话里抬手：关了以后站着，不会自己跑', { a, b, c });
    await push(3); await T('touchStart', [[165, 640, 3], [330, 400, 4]]); await T('touchMove', [[165, 640, 3], [340, 420, 4]]); await RW(120); await T('touchMove', [[165, 640, 3]]); await RW(150); a = await st(); check(a.jm > .9 && a.sp > 3, '左手推着、右手在右边划一下：摇杆不断', a);
    await T('touchEnd', []); await RW(450); a = await st(); check(a.sp < .05, '都抬手：停', a); await ctx.close();
  }

  // ---------- warp ----------
  if (on('warp')) {
    await go('t0');
    const door = await p.evaluate(() => {
      const d = EchoWorld._debug(), WALK = EchoMaps.WALK;
      for (const w of d.M.warps) {
        if (WALK.includes(d.tile(w.x, w.y)) || !d.walkable(w.x, w.y + 1) || !d.walkable(w.x, w.y + 2)) continue;
        for (const sx of [-1, 1]) if (d.walkable(w.x + sx, w.y + 1) && d.walkable(w.x + sx, w.y + 2) && d.plainWall(w.x + sx, w.y) && !d.warpAt(w.x + sx, w.y)) return { x: w.x, y: w.y, sx, to: w.to };
      }
      return null;
    });
    check(!!door, '小镇上找得到门', door);
    await at(door.x, door.y + 2, 'up'); await run(0, -1, 1, 1500, 'map'); await W(500); let s = await pos();
    check(s.map === door.to, '正着跑进门（到了 ' + s.map + '）', s);
    // 屋里：往下走地垫出来，手一直按着也不会又弹回去
    const mat = await p.evaluate(() => { const w = EchoWorld._debug().M.warps.find(w => w.via === 'e'); return { x: w.x, y: w.y }; });
    await at(mat.x, mat.y - 2, 'down'); await run(0, 1, 1, 1900, null, true); s = await pos();
    check(s.map === 't0' && near(s.x, door.x, 1) && s.y > door.y, '踩地垫出来，手一直按着「下」：接着往下跑', s); await letGo(); await W(250);
    await go('t0'); await at(door.x + door.sx * .9, door.y + 1.9, 'up'); await run(-door.sx, -1, 1, 1600, 'map'); await W(500); s = await pos();
    check(s.map === door.to, '从旁边斜着跑进门', s);
    await go('t0'); await at(door.x + door.sx, door.y + 1, 'down'); await run(0, -1, 1, 1600, 'map'); await W(500); s = await pos();
    check(s.map === door.to, '站在门的斜下方往上推：自己挪到门口、进门', s);
    await go('t0'); await at(door.x + door.sx * .95, door.y + 2, 'up'); await run(0, -1, 1, 900); s = await pos();
    check(s.map === 't0' && s.x === door.x + door.sx, '一路跑过来撞到门旁边的墙：是路过，不会被吸进门里', s);
    // 站在门旁边、朝着门推（只有三十几度往上）：是想进门，不从门口滑过去；同样的角度、不是对着门的照旧滑过去
    await go('t0'); await at(door.x + door.sx * .9, door.y + 1, 'up'); await run(-door.sx * .9, -.6, 1, 1500, 'map'); await W(500); s = await pos();
    check(s.map === door.to, '站在门旁边、直接朝着门推：进门，不会贴着墙滑过去', s);
    await go('t0'); await at(door.x, door.y + 1, 'down'); await run(door.sx * .9, -.6, 1, 500); s = await pos();
    check(s.map === 't0' && !s.busy && Math.abs(s.cx - door.x) > 1, '站在门口、斜着往旁边跑：贴着墙跑开，不会被吸进去', s);
    // 走出地图边上：一直按着接着跑，连过两张图
    await go('zr4'); await at(3, 5, 'up'); const ids = [...new Set((await run(0, -1, 1, 4200)).map(q => q.map))]; s = await pos();
    check(ids.join(',') === 'zr4,zr5,zr6', '从北边跑出去，手不松：接着跑过两张图（' + ids.join(' → ') + '）', s);
    await run(0, 1, 1, 2600); s = await pos(); check(s.map === 'zr4' || s.map === 'zr5', '掉头跑回来（到了 ' + s.map + '）', s);
    // 楼梯：走上去到另一张图，手没松也不来回弹；松手再走才回去
    await go('zr2'); await at(14, 4, 'up'); await run(0, -1, 1, 3000, null, true); s = await pos();
    check(s.map === 'zr3', '楼梯：跑上去到了楼梯洞，手一直按着也没弹回来', s);
    await letGo(); await W(250);
    const st = await p.evaluate(() => { const w = EchoWorld._debug().M.warps[0], q = __pos(); return { dx: w.x - q.cx, dy: w.y - q.cy }; });
    await run(st.dx, st.dy, 1, 1200, 'map'); await W(500); check((await pos()).map === 'zr2', '松手再往楼梯走：回来了', [st, await pos()]);
    // 换图时镜头变了、手没松：方向照换图之前的算
    await go('zr4');
    s = await p.evaluate(async () => {
      const R = EchoWorld._debug().R, old = Object.getOwnPropertyDescriptor(R, 'heading'); let o = -Math.PI / 2; R.heading = () => o;   // 镜头朝东看：摇杆的「左」是北
      await __at(3, 3, 'up'); await __run(-1, 0, 1, 2500, 'map', true); o = 0; await __vt.run(650);
      const q = __pos(); EchoWorld._debug().free.stick(0, 0); if (old) Object.defineProperty(R, 'heading', old); else delete R.heading; return q;
    });
    check(s.map === 'zr5' && s.y < 6 && s.x === 3, '换图时镜头变了、手没松：还是照原来的方向跑', s);
    // 户外的镜头自己会转（角度随便）：从户外进屋回到正北；屋里到屋里、出门、关着自由跑都不动
    const cam = await p.evaluate(async () => {
      const d = () => EchoWorld._debug(), R = d().R, old = { load: R.load, using: R.using, orbit: R.orbit }, log = []; let cur = 'open', set = [];
      R.load = (m, api) => { cur = m.kind === 'inside' || m.kind === 'cave' ? 'in' : 'open'; return old.load.call(R, m, api); }; R.using = () => cur; R.orbit = (...a) => { if (a.length) set.push(a.join(' ')); return null; };
      const hop = id => { set = []; d().loadMap(id, null); log.push(id + (set.length ? ' [' + set + ']' : '')); };
      hop('t0'); hop('i0C'); hop('i0M'); hop('t0'); d().E.S.settings.run = false; hop('i0C'); hop('t0'); d().E.S.settings.run = true;
      ['load', 'using', 'orbit'].forEach(k => { if (old[k]) R[k] = old[k]; else delete R[k]; }); await __vt.run(100); return log.join(', ');
    });
    check(cam === 't0, i0C [set 0], i0M, t0, i0C, t0', '从户外进屋：镜头回到正北', cam);
  }

  // ---------- land ----------
  if (on('land')) {
    await start({ badges: B13, bag: BAG, team: [['bubbly', 30], ['sprouty', 30], ['zappy', 30], ['songlet', 30], ['flamewolf', 40]] });
    await go('zr2'); await p.evaluate(() => { EchoWorld._debug().E.S.world.repel = 99999; });   // 这一段不遇怪（水面、洞里会随机遇到）
    // 台阶
    await at(12.3, 3, 'down'); let o = await run(0, 1, 1, 1000), s = await pos();
    const air = o.filter(q => q.hop > .05); check(s.y >= 6 && air.length > 4 && Math.max(...air.map(q => q.hop)) > .3, '跑着跳下台阶', s);
    check(jump(o) < 10, '跳的前后没有一下子挪过去（最大 ' + jump(o).toFixed(1) + ' 格 / 秒）');
    await at(15, 7, 'up'); await run(0, -1, 1, 800); s = await pos(); check(s.y === 6, '从下面上不去台阶', s);
    await at(11, 4, 'right'); await run(1, .15, 1, 700); s = await pos(); check(s.y === 4 && s.x > 13, '沿着台阶边上跑：不会蹭下去', s);
    // 大石头（没用大力推的时候推不动）
    const rock = () => p.evaluate(() => { const b = EchoWorld._debug().M._bould[0]; return { x: b.x, y: b.y }; });
    await at(12, 6, 'down'); await run(0, 1, 1, 600); s = await pos(); check(s.y === 7 && near(s.cy, 7.28, .05), '大石头挡着：推不动', s);
    await p.evaluate(() => { EchoWorld._debug().M._strength = true; });
    await at(12, 7, 'down'); await run(0, 1, 1, 300); await W(500); let b = await rock(); s = await pos();
    check(b.x === 12 && b.y === 9 && s.y === 8, '用了大力推：顶着它推一格', { b, s });
    await at(11, 9, 'right'); await run(1, 0, 1, 1500); await W(300); b = await rock();
    check(b.y === 9 && b.x >= 14, '一直推就一直往前滚（滚到了第 ' + b.x + ' 列）', b);
    // 冰面
    await at(17, 10.2, 'left'); await run(-1, 0, 1, 260); await W(1500); s = await pos();
    check(s.x === 11 && s.y === 10 && s.cx === 11, '冰面：推进去一直滑到头，停在格子中间', s);
    await run(0, 1, 1, 200); await W(700); s = await pos(); check(s.x === 11 && s.y === 12, '站在冰上往下：滑过下一格冰、停在外面', s);
    await at(17, 11, 'left'); await run(-1, 0, 1, 200); await W(1500); await run(1, .2, 1, 250); await W(1300); s = await pos(); check(s.x === 17 && s.y === 11, '往右滑出冰面，停在外面第一格', s);
    await run(0, -1, 1, 250); s = await pos(); check(s.cy < 10.8, '出了冰面又能自由跑', s);
    // 水
    await at(3, 10, 'up'); await run(0, -1, 1, 500); s = await pos(); check(s.y === 10 && !s.surf, '没踏浪：下不了水', s);
    await at(3.4, 9.9, 'up'); await run(.3, -1, 1, 300); await t.A(); await p.waitForSelector('#w-dlg [data-act=wSelfDone]', { timeout: 5000 });
    check(/surf/i.test(await p.textContent('#w-dlg .say-text')), '面对水按 A：要说踏浪的指令'); await p.click('#w-dlg [data-act=wSelfDone]'); await W(300); await t.closeDlg(); await W(700); s = await pos();
    check(s.surf && s.y === 9, '说完就站到水上', s);
    await run(1, -1, 1, 700); s = await pos(); check(s.surf && s.x >= 5 && s.y <= 7, '水上也能自由跑（斜着）', s);
    // 瀑布
    await at(4, 6, 'up'); await run(0, -1, 1, 1200, 'stop'); await t.typed(); let en = await p.evaluate(() => { const e = document.querySelector('#w-dlg'); return e ? e.textContent : ''; });
    check(/waterfall/i.test(en), '顶着瀑布往上：要说逆流的指令', en.slice(0, 80));
    if (await p.$('#w-dlg [data-act=wSelfDone]')) { await p.click('#w-dlg [data-act=wSelfDone]'); await W(300); await t.closeDlg(); }
    await W(1800); s = await pos(); check(s.y <= 2 && s.surf, '爬上了瀑布', s);
    await run(0, 1, 1, 500); await W(1500); s = await pos(); check(s.y >= 5 && s.surf, '往下：冲下瀑布', s);
    await at(6, 8, 'down'); o = await run(.2, 1, 1, 900); s = await pos(); check(!s.surf && s.y >= 10, '跑上岸，不踏浪了，接着跑', s); check(jump(o) < 10, '上岸没有跳一下（最大 ' + jump(o).toFixed(1) + '）');
    // 挑战馆的机关地板：一格一格踩（踩错一块要回起点，跑着蹭到隔壁那块不能算）
    const pads = (x, y, a, b, m, ms, tap) => p.evaluate(async ([x, y, a, b, m, ms, tap]) => {
      const old = EchoStory.step, log = []; EchoStory.step = C => { log.push(C.pl.x + ',' + C.pl.y); return null; };
      await __at(x, y, 'up'); log.length = 0;
      for (let i = 0; i < (tap || 1); i++) { await __run(a, b, m, ms); await __vt.run(260); }
      EchoStory.step = old; return { log: log.join(' '), q: __pos() };
    }, [x, y, a, b, m, ms, tap]);
    await go('i1G'); await p.evaluate(() => { const d = EchoWorld._debug(); d.M.npcs.forEach(n => { if (n.role === 'trainer') n.sight = 0; }); }); await t.closeDlg(); await t.idle();
    let pd = await pads(3, 14.05, 1, -.35, 1, 900); check(pd.log.split(' ').every(q => / ?\d+,14$/.test(q)), '贴着机关地板边上跑：蹭不上去', pd);
    pd = await pads(6, 14, 0, -1, 1, 150, 3); check(pd.log === '6,13 6,12 6,11' && pd.q.cx === 6 && pd.q.cy === 11, '推一下走一块，停在那一块的中间', pd);
    pd = await pads(6, 14, .5, -1, 1, 900); check(pd.log.startsWith('6,13 6,12 6,11 6,10'), '推歪一点（27°）：还是直直地一块一块过去，没踩到隔壁', pd);
    pd = await pads(6, 14, 0, -1, .2, 1500); check(/^6,13 6,12( 6,11)?( 6,10)?$/.test(pd.log) , '轻轻推：一步一停', pd);
    check(await p.evaluate(() => { const d = EchoWorld._debug(), M = d.M, a = d.free.pad(6, 12); M.gates.forEach(g => M._open.add(g.x + ',' + g.y)); const b = d.free.pad(6, 12), c = d.free.go(6, 12); M.gates.forEach(g => M._open.delete(g.x + ',' + g.y)); return a && !b && c; }), '门全开了以后地板照常自由跑');
    await go('zr2');
    // 万一站在不能站的地方
    await p.evaluate(() => { const d = EchoWorld._debug(); d.PL.x = d.PL.fx = 9; d.PL.y = d.PL.fy = 8; }); await W(200); await run(1, 0, .1, 100);
    check(await p.evaluate(() => { const d = EchoWorld._debug(); return d.walkable(d.PL.x, d.PL.y); }), '放在墙里：一推摇杆就挪到最近能站的一格', await pos());
    // 小树挡着，斜着也能按到
    await at(11.8, 12.2, 'right'); await run(.85, -.5, .1, 130); s = await facing(); check(s && s.obst === 'n' && s.at[0] === 13, '斜着对着小树也认得出来', [s, await pos()]);
  }

  // ---------- play ----------
  if (on('play')) {
    await start({ badges: {}, team: [['tidalfin', 60], ['flamewolf', 60]] });
    await go('zr1');
    // 说话：从斜的角度
    await at(12.9, 10.1, 'up'); await run(-.55, -.8, .2, 260); let f = await p.evaluate(() => ({ hint: EchoWorld._debug().free.view().hint })); f.f = await facing();
    check(f.f && f.f.n && f.hint && f.hint.x === 12 && f.hint.y === 9, '斜对着人：「A」提示在 TA 头上', f);
    await t.A(); let s = await p.evaluate(() => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.x === 12 && q.y === 9), q = __pos(), V = d.free.view().npcs.find(v => v.n === n); return { dlg: q.dlg, yaw: d.free.FR.yawT, want: Math.atan2(n.x - q.cx, n.y - q.cy), ny: V.yaw, nw: Math.atan2(q.cx - n.x, q.cy - n.y), face: n.face }; });
    check(s.dlg && near(s.yaw, s.want, .02) && near(s.ny, s.nw, .02), '按 A：说上话了，主角转过去对着 TA、TA 也转过来（角度对得上）', s); await t.closeDlg(); await W(200);
    await at(12, 11.2, 'down'); f = await facing(); check(!f || !f.n, '背对着人：不算', f);
    await at(15, 9, 'left'); f = await facing(); check(!f || !f.n, '离得远：不算', f);
    // 跑着按 A
    await at(12, 11.9, 'up'); await run(0, -1, 1, 450, null, true); await t.A(); s = await pos(); check(s.dlg, '跑到跟前、手没松就按 A：照样说话', s);
    await W(300); const y1 = (await pos()).cy; await W(200); check(near((await pos()).cy, y1, .005), '说话的时候站着不动'); await letGo(); await t.closeDlg();
    // 牌子
    await at(6.6, 11.1, 'up'); await run(-.4, -1, .2, 200); await t.A(); await t.typed(); let en = await t.en(); check(/Run!/.test(en), '牌子：斜着也看得到', en); await t.closeDlg(); await W(200);
    // 捡东西
    await at(15.5, 11.3, 'right'); await run(1, 0, 1, 1500, 'stop'); await t.typed(); en = await t.en(); s = await pos(); check(/found|got/i.test(en) && s.x === 18 && s.y === 11, '跑过去捡到东西、停在那一格里', { en, s }); await t.closeDlg(); await W(200);
    // 隔着柜台（休息站的护士）
    await go('i0C'); const nur = await p.evaluate(() => { const n = EchoWorld._debug().M.npcs.find(q => q.role === 'nurse'); return n && { x: n.x, y: n.y }; });
    if (nur) { await at(nur.x + .3, nur.y + 2, 'up'); await run(0, -1, 1, 500); f = await facing(); check(f && f.role === 'nurse', '隔着柜台对得上护士', [f, await pos(), nur]); } else check(false, '休息站里有护士');
    // 跟着走的怪兽
    await go('zr1'); await at(3, 2, 'right'); await run(1, .35, 1, 1500, null, true);
    s = await p.evaluate(() => { const V = EchoWorld._debug().free.view(); return { d: Math.hypot(V.px - V.fx, V.py - V.fy), showF: V.showF, fyaw: V.fyaw, fs: V.fspeed, fm: V.fmoving }; }); await letGo();
    check(s.showF && s.fm && near(s.d, 1.1, .3) && near(s.fyaw, Math.atan2(1, .35), .25), '怪兽跟在后面 1.1 格、朝着走的方向', s); await W(500);
    s = await p.evaluate(() => { const V = EchoWorld._debug().free.view(); return { fs: V.fspeed, fm: V.fmoving, d: Math.hypot(V.px - V.fx, V.py - V.fy) }; }); check(!s.fm && near(s.d, 1.1, .25), '停下来它也停', s);
    const q0 = await pos(); await run(-1, -.35, 1, 500); s = await pos(); check(q0.cx - s.cx > 1.6, '往回跑：它挡不住', [q0.cx, s.cx]); await W(300);
    await p.evaluate(async () => { const d = EchoWorld._debug(), F = d.free.FR; await __run(F.gx - F.cx, F.gy - F.cy, .1, 120); }); await W(250);
    f = await facing(); check(f && f.follower, '转身对着它：能和它说话', f);
    // 「A」提示一定落在整格上：渲染器拿它去查地图上的字，给了小数新画风每一帧都画不出来（2026-12-17 查出来的）
    const hp = await p.evaluate(() => EchoWorld._debug().free.view().hint); check(hp && Number.isInteger(hp.x) && Number.isInteger(hp.y), '对着跟着走的怪兽：提示的位置是整格', { hp, at: f && f.at });
    // 剧情：step 一格不漏（斜着跑）
    await at(2, 1, 'down');
    const seen = await p.evaluate(async () => { const old = EchoStory.step, log = []; EchoStory.step = C => { log.push([C.pl.x, C.pl.y]); return null; }; await __run(1, .62, 1, 1300); EchoStory.step = old; return log; });
    check(seen.length > 6 && seen.every((q, i) => !i || Math.abs(q[0] - seen[i - 1][0]) + Math.abs(q[1] - seen[i - 1][1]) === 1), '斜着跑过 ' + seen.length + ' 格：剧情的 step 一格一格都收到了，没跳格', seen);
    // 剧情走路：从半格的地方开始
    await at(3.3, 2.3, 'right');
    s = await p.evaluate(async () => {
      const old = EchoStory.step; let hit = 0, home = null, end = null;
      EchoStory.step = C => { if (hit || C.pl.x !== 5) return null; hit = 1; return async () => { await C.wait(400); home = __pos(); await C.walkPlayer('down', 2); await C.walkPlayer('left', 1); C.facePlayer('up'); await C.wait(200); end = __pos(); }; };
      const o = await __run(1, .1, 1, 900); while (!end) await __vt.run(50); await __vt.run(200); EchoStory.step = old; return { home, end, after: __pos(), o };
    });
    check(near(s.home.cx, 5, .02) && near(s.home.cy, s.home.y, .02), '剧情开始：先站回格子中间', s.home);
    check(s.end.y === s.home.y + 2 && s.end.x === 4 && s.end.cx === 4 && s.end.dir === 'up' && near(Math.abs(s.end.yaw), Math.PI, .3), '剧情里往下走两格、往左一格、转身朝上', s.end);
    check(jump(s.o) < 11, '剧情走路前后没有一下子挪过去（最大 ' + jump(s.o).toFixed(1) + ' 格 / 秒）');
    check(!s.after.busy, '剧情完了把控制还给玩家'); const z0 = await pos(); await run(1, 0, 1, 400); check((await pos()).cx > z0.cx + .8, '又能跑了', [z0, await pos()]);
    // 训练师：跑着从 TA 面前过
    await go('zr7'); await p.evaluate(() => { EchoWorld._debug().E.S.world.repel = 999; }); await at(6, 4, 'down'); await run(.1, 1, 1, 1500, 'stop'); s = await pos(); check(s.busy && s.y === 6, '从训练师面前跑过：TA 看见了', s);
    for (let i = 0; i < 40 && !(await t.dbg()).dlg; i++) await W(120);
    s = await p.evaluate(() => { const d = EchoWorld._debug(), n = d.M.npcs[0], q = __pos(), V = d.free.view(); return { n: [n.x, n.y], x: q.x, y: q.y, cx: q.cx, dlg: q.dlg, f: V.showF ? Math.hypot(V.fx - n.x, V.fy - n.y) : 9, yaw: d.free.FR.yawT, want: Math.atan2(n.x - q.cx, n.y - q.cy) }; });
    check(s.dlg && Math.abs(s.n[0] - s.x) + Math.abs(s.n[1] - s.y) === 1 && near(s.cx, s.x, .02) && Math.abs(wrapA(s.yaw - s.want)) < .05, 'TA 走到主角旁边，主角站在格子中间、转过去对着 TA', s);
    check(s.f > .6, '跟着走的怪兽让开了，没和 TA 叠在一起', s);
    await t.idle(); await W(400);
    // 斜着跑进 TA 的视线（主角的四方向本来就朝着 TA）：也要整个人转过去；在旁边说过话的人被剧情叫去走路，不再斜着身子看刚才那里
    await go('zr7'); s = await p.evaluate(async () => {
      const d = EchoWorld._debug(); d.E.S.world.repel = 999; Object.keys(d.E.S.world.flags).forEach(k => { if (/zr7/.test(k)) delete d.E.S.world.flags[k]; });
      await __at(5.6, 7.6, 'left'); await __run(-1, -.75, 1, 900, 'stop'); await __vt.run(4000, () => !EchoWorld._debug().dlg);
      const n = d.M.npcs[0], q = __pos(); return { busy: q.busy, dlg: q.dlg, yaw: EchoWorld._debug().free.FR.yawT, want: Math.atan2(n.x - q.cx, n.y - q.cy), q, n: [n.x, n.y] };
    });
    check(s.dlg && Math.abs(wrapA(s.yaw - s.want)) < .05, '斜着跑进训练师的视线：停下来正对着 TA', s); await t.idle(); await W(300);
    s = await p.evaluate(async () => {
      const d = EchoWorld._debug(), old = EchoStory.talk; d.M.npcs.forEach(n => { if (n.role === 'trainer') n.sight = 0; });
      const n = { id: 'zy', role: 'story', name: 'Zy', look: 'hiker', g: 'm', x: 9, y: 5, face: 'down', home: 'down', seed: 1, sight: 0, temp: true }; d.M.npcs.push(n);
      const yaw = () => EchoWorld._debug().free.view().npcs.find(v => v.n === n).yaw; let a = null, b = 0;
      EchoStory.talk = C => async () => { C.faceEach(n); a = yaw(); await C.walk(n, n.face, 1, 60); b = yaw(); };
      await __at(9.75, 5.8, 'up'); await __run(-.75, -.8, .1, 60); document.querySelector('#world [data-act=wA].ba').click(); await __vt.run(600); EchoStory.talk = old; const q = __pos();
      d.M.npcs = d.M.npcs.filter(v => v !== n); return { a, b: b === undefined, want: Math.atan2(q.cx - 9, q.cy - 5) };
    });
    check(s.a != null && Math.abs(wrapA(s.a - s.want)) < .1 && s.b, '剧情里的人先正对着主角，走起来就朝着走的方向', s);
    // 守卫：从哪个角度蹭都踩不进去
    await go('zr7');
    const gd = await p.evaluate(async () => {
      const d = EchoWorld._debug(); d.M.npcs.forEach(n => { if (n.role === 'trainer') n.sight = 0; });
      d.M.npcs.push({ id: 'zz', role: 'guard', badge: 3, x: 8, y: 4, face: 'down', home: 'down', seed: 1 }); let hit = 0;
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; await __at(8 + Math.sin(a) * 1.2, 4 + Math.cos(a) * 1.2, 'up'); const r = await __run(-Math.sin(a) + .2, -Math.cos(a) + .1, 1, 260); if (r.some(q => q.cx === 8 && q.cy === 4)) hit++; }
      d.M.npcs = d.M.npcs.filter(n => n.id !== 'zz'); return hit;
    });
    check(gd === 0, '从哪个角度蹭都踩不进守卫那一格', gd);
    // 遇怪：在草丛里跑
    await p.evaluate(() => { EchoWorld._debug().E.S.world.repel = 0; window.__rnd = Math.random; Math.random = () => .01; });
    await at(2, 2, 'right'); await run(1, 0, 1, 1600, 'stop'); s = await pos(); await p.evaluate(() => { Math.random = __rnd; }); check(s.busy, '在草丛里跑：遇到野生怪兽', s);
    for (let i = 0; i < 40 && !(await p.isVisible('#battle')); i++) await W(100);
    check(await p.isVisible('#battle'), '开战了'); await t.fight(); await t.idle(); await W(500); s = await pos(); check(s.sp === 0, '打完回到地图上，站着没乱跑', s);
  }

  // ---------- keep ----------
  if (on('keep')) {
    await start();
    await go('zr1'); await at(4, 3, 'right'); await run(1, .4, 1, 700); await t.flush(); let s = await pos();
    const sv = await p.evaluate(() => { const w = JSON.parse(localStorage.getItem('echo-island-v1')).world; return { x: w.x, y: w.y, map: w.map }; });
    check(sv.x === s.x && sv.y === s.y && Number.isInteger(sv.x), '存档里存的是格子', { sv, s });
    await go('t0'); await t.flush(); await p.reload(); await W(400); await p.click('[data-act=wEnter]'); await W(900);
    s = await p.evaluate(() => { const d = EchoWorld._debug(); return { free: d.free.on, run: d.E.S.settings.run, cx: d.free.FR.cx, x: d.PL.x }; }); check(s.free && s.run === true && s.cx === s.x, '重新打开：站在那一格的中间，设置记得', s);
    // 设置里的那一行
    await p.evaluate(() => { const x = document.createElement('button'); x.dataset.act = 'settings'; document.body.appendChild(x); x.click(); x.remove(); }); await W(400);
    const row = await p.evaluate(() => { const e = document.getElementById('set-run'); return e && { label: e.querySelector('label').textContent, on: e.querySelector('button.on').textContent }; });
    check(row && /移动方式/.test(row.label) && /自由跑/.test(row.on), '设置里有「移动方式」，现在是自由跑', row);
    if (row) {
      await p.evaluate(() => document.getElementById('set-run').scrollIntoView({ block: 'center' })); await t.shot('free-settings');
      await p.click('#set-run [data-m="0"]'); await W(200); check(await p.evaluate(() => !EchoWorld.freeMode() && EchoWorld._debug().E.S.settings.run === false && document.querySelector('#set-run .on').textContent === '一格一格走'), '点「一格一格走」：当场换过来');
    }
    await p.evaluate(() => EchoWorld._debug().E.closeModal()); await W(300);
    // 一格一格走照旧
    s = await t.dbg(); const way = await p.evaluate(() => { const d = EchoWorld._debug(); return Object.entries({ up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }).find(([, [x, y]]) => d.walkable(d.PL.x + x, d.PL.y + y) && !d.warpAt(d.PL.x + x, d.PL.y + y))[0]; });
    await t.walk(way); const s2 = await p.evaluate(() => { const d = EchoWorld._debug(), V = d.free.view(); return { x: d.PL.x, y: d.PL.y, on: d.free.on, free: V.free, pyaw: V.pyaw }; });
    check(Math.abs(s2.x - s.x) + Math.abs(s2.y - s.y) === 1 && !s2.on && s2.free === undefined && s2.pyaw === undefined, '一格一格走照旧（画面拿到的也和以前一样，没有新字段）', s2);
    const df = await p.evaluate(() => { const S = EchoWorld._debug().E.S.settings; delete S.run; const a = EchoWorld.freeMode(); Object.defineProperty(navigator, 'webdriver', { get: () => false, configurable: true }); const b = EchoWorld.freeMode(); delete navigator.webdriver; return { a, b }; });
    check(!df.a && df.b, '没写设置：自动化测试里当关着，真人打开就是自由跑', df);
    // 经典 3D 只看 V，照样跑
    await p.evaluate(() => { const E = EchoWorld._debug().E; E.S.settings.gfx = 'low'; E.S.settings.run = true; EchoWorld.setGfx(); }); await W(2500); await install(); await go('zr1'); await W(800); await at(4, 3, 'right');
    const o = await run(1, .5, 1, 1200), kind = await p.evaluate(() => EchoWorld._debug().R && EchoWorld._debug().R.kind); check(last(o).x > 6, '换成 3D（' + kind + '）也能跑', last(o));
  }
  await t.done();
})();
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

// 走得到哪些格：一格一格走（照 tests/maps.test.js 和 world.js tryMove 的规矩）和自由跑（圆 + 进格子，朝 8 个方向 + 4 个随机方向推）各灌一遍
function flood(id) {
  EchoWorld._debug().loadMap(id, null);
  const d = EchoWorld._debug(), F = d.free, M = d.M, PL = d.PL, WALK = EchoMaps.WALK, DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const K = (x, y) => x + ',' + y, surf0 = PL.surf, isW = (x, y) => '~Dw'.includes(d.tile(x, y));
  const slide = (x, y, dx, dy) => { while (d.tile(x, y) === 'I' && d.walkable(x + dx, y + dy)) { x += dx; y += dy; if (d.warpAt(x, y)) return { exit: K(x, y) }; } return { x, y }; };
  const flow = (sx, sy, each) => {
    const cells = new Set([K(sx, sy)]), exits = new Set(), q = [[sx, sy, sx, sy]];
    const add = (r, cx, cy) => { if (!r) return; if (r.exit) { exits.add(r.exit); return; } const k = K(r.x, r.y); if (!cells.has(k)) { cells.add(k); q.push([r.x, r.y, cx == null ? r.x : cx, cy == null ? r.y : cy]); } };
    while (q.length) each(q.shift(), add, exits);
    return { cells, exits };
  };
  const grid = ([x, y], add) => {
    for (const dir in DIRS) {
      const [dx, dy] = DIRS[dir], nx = x + dx, ny = y + dy, c = d.tile(nx, ny), w = d.warpAt(nx, ny);
      if (w && !WALK.includes(c)) { if (dir === 'up') add({ exit: K(nx, ny) }); continue; }
      if (c === 'w' || c === 'O') continue;
      if (c === 'L') { if (dir === 'down' && d.walkable(nx, ny + 1)) add(d.warpAt(nx, ny + 1) ? { exit: K(nx, ny + 1) } : { x: nx, y: ny + 1 }); continue; }
      if (!d.walkable(nx, ny)) continue;
      if (w) { add({ exit: K(nx, ny) }); continue; }
      if (PL.surf && !isW(nx, ny)) continue;   // 上岸：陆上另外灌
      add(c === 'I' ? slide(nx, ny, dx, dy) : { x: nx, y: ny });
    }
  };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const push = (x, y, dir) => {
    const [dx, dy] = DIRS[dir], k = F.special(x, y, dir);
    return k === 'door' || k === 'warp' ? { exit: K(x + dx, y + dy) } : k === 'ledge' ? (d.warpAt(x, y + 2) ? { exit: K(x, y + 2) } : { x, y: y + 2 }) : k === 'ice' ? slide(x + dx, y + dy, dx, dy) : k === 'pad' ? { x: x + dx, y: y + dy } : null;
  };
  const free = ([x, y, cx, cy], add, exits) => {
    if (d.tile(x, y) === 'I' || F.pad(x, y)) { for (const dir in DIRS) { const [dx, dy] = DIRS[dir]; add(push(x, y, dir) || (F.go(x + dx, y + dy) ? { x: x + dx, y: y + dy } : null)); } return; }
    for (let i = 0; i < 12; i++) {
      const a = i < 8 ? i * Math.PI / 4 : rnd() * Math.PI * 2, w = { x: Math.sin(a), z: Math.cos(a), v: i % 3 ? 5.2 : 9 }, S = { cx, cy, vx: 0, vy: 0, ix: x, iy: y, rest: true };
      let px = x, py = y;
      for (let k = 0; k < 11; k++) {
        F.sim(S, w, .05, (ex, ey) => { if (Math.abs(ex - px) + Math.abs(ey - py) !== 1) exits.add('跳格' + K(px, py) + '→' + K(ex, ey)); px = ex; py = ey; add({ x: ex, y: ey }, S.cx, S.cy); S.rest = false; return true; });
        for (const dir in DIRS) { const [dx, dy] = DIRS[dir]; if (w.x * dx + w.z * dy >= .62 && .5 - (S.cx - S.ix) * dx - (S.cy - S.iy) * dy - F.RUN.r < .1) add(push(S.ix, S.iy, dir)); }
      }
    }
  };
  const res = { n: 0, bad: [], miss: [] };
  for (const surf of [false, true]) {
    PL.surf = surf; const done = new Set(), T = surf ? '水' : '';
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) {
      if (done.has(K(x, y)) || !F.go(x, y)) continue;
      const a = flow(x, y, grid), b = flow(x, y, free);
      a.cells.forEach(k => done.add(k)); res.n += a.cells.size;
      for (const s of ['cells', 'exits']) { b[s].forEach(k => { if (!a[s].has(k)) res.bad.push(T + k); }); a[s].forEach(k => { if (!b[s].has(k)) res.miss.push(T + k); }); }
    }
  }
  PL.surf = surf0; res.bad = res.bad.slice(0, 6); res.miss = res.miss.slice(0, 6);
  return res;
}
