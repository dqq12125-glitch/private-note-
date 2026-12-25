// 小范围移动好不好操作（2026-12-07 试玩的人：「要小范围移动的时候不容易操作，比如说进一扇门」）：
//  1. 门口帮一把：站在门的斜下方、往上走被墙挡住 → 自己先横着挪一格，手没松就进门；松了手只挪一格、不进门
//     挡着的是人、牌子这些要按 A 的东西时不挪；正对着门照旧直接进
//  2. 摇杆轻轻推（离中心不到 30px）= 一步一停，推到底 = 连着走；松手回到平常
// 运行：node tests/move.test.js（约 20 秒）
const H = require('./helpers'), U = require('./until');
(async () => {
  const t = await H.open();
  const { p, W, check } = t;
  p.setDefaultTimeout(30000);   // 机器忙的时候点一下按钮也要等好几秒
  await t.save({ map: 't0' }); await U.landed(p);
  const home = async () => { await t.go('t0'); await U.landed(p); };
  check((await t.dbg()).map === 't0', '进了第一座小镇');

  // 找一扇门：门那一格不能走、有传送；门的正下方能走；左下或右下能走，而且它上面（门旁边）是一堵什么都没有的墙
  const door = await p.evaluate(() => {
    const d = EchoWorld._debug(), WALK = EchoMaps.WALK, out = [];
    for (const w of d.M.warps) {
      if (WALK.includes(d.tile(w.x, w.y)) || !d.walkable(w.x, w.y + 1)) continue;
      for (const sx of [-1, 1]) {
        const x = w.x + sx, y = w.y + 1;
        if (d.walkable(x, y) && !d.walkable(x, w.y) && d.plainWall(x, w.y) && !d.warpAt(x, w.y) && !(d.warpAt(x + sx, w.y) && !WALK.includes(d.tile(x + sx, w.y)))) out.push({ wx: w.x, wy: w.y, x, y, sx, to: w.to,
          lane: d.walkable(x, y + 1) && d.walkable(x, y + 2) && !d.warpAt(x, y + 1) && !d.warpAt(x, y + 2) });   // 斜下方那格往下还有两格直路的（测「路过」用）优先
      }
    }
    return out.find(o => o.lane) || out[0] || null;
  });
  check(!!door, '小镇上找得到一扇旁边是墙的门', door);
  if (!door) return t.done();
  // 按住：hold = 画面里过了 ms 毫秒才松手（机器忙的时候 0.4 秒里可能只画了一帧，等于没按住）；till = 按到条件成立才松手，最多 20 秒；tap = 点一下
  const hold = async (key, ms) => { await p.keyboard.down(key); await U.ran(p, ms); await p.keyboard.up(key); };
  const till = async (key, fn, arg) => { await p.keyboard.down(key); await U.until(p, fn, arg, 20000); await p.keyboard.up(key); };
  const tap = key => p.keyboard.press(key), rest = ms => U.heroStill(p, ms), inside = () => EchoWorld._debug().M.id !== 't0';

  // 1a 按住「上」：先横着挪一格、接着进门
  await t.tp(door.x, door.y, 'down');
  await till('ArrowUp', inside); await U.landed(p);
  let s = await t.dbg();
  check(s.map === door.to || s.map !== 't0', '站在门的斜下方按住「上」：自己挪到门口、进了门（到了 ' + s.map + '）', s);

  // 1b 只点一下「上」：挪一格到门口，不进门（再按一下才进）
  await home();
  await t.tp(door.x, door.y, 'down');
  await tap('ArrowUp'); await rest(500);
  s = await t.dbg();
  check(s.map === 't0' && s.x === door.wx && s.y === door.y, '只点一下「上」：挪到门的正下方就停，没有自己进门', s);
  await tap('ArrowUp'); await U.until(p, inside, null, 20000);
  s = await t.dbg();
  check(s.map !== 't0', '再点一下「上」：进门', s);

  // 1b2 一路往上走过来、撞到门旁边的墙：那是路过，不能被吸进屋里；松手以后再往上推才帮
  await home();
  const lane2 = await p.evaluate(dr => { const d = EchoWorld._debug(); return d.walkable(dr.x, dr.y + 1) && d.walkable(dr.x, dr.y + 2) && !d.warpAt(dr.x, dr.y + 1) && !d.warpAt(dr.x, dr.y + 2); }, door);
  if (lane2) {
    await t.tp(door.x, door.y + 2, 'down');
    await p.keyboard.down('ArrowUp'); await U.until(p, y => { const d = EchoWorld._debug(); return d.PL.y <= y && !d.PL.moving; }, door.y, 20000); await U.ran(p, 600); await p.keyboard.up('ArrowUp'); await rest();   // 走到墙跟前以后还按着 0.6 秒
    s = await t.dbg();
    check(s.map === 't0' && s.x === door.x && s.y === door.y, '从两格外一路按着「上」走过来撞到门旁边的墙：停在墙跟前，没被吸进门里', s);
    await till('ArrowUp', inside); await U.landed(p);
    s = await t.dbg();
    check(s.map !== 't0', '松手以后再按住「上」：这才帮着挪到门口、进门', s);
    await home();
  } else console.log('（这扇门的斜下方往下没有两格直路，跳过「路过」那一项）');
  // 1c 斜上方没有门的墙：照旧原地不动
  await home();
  const wall = await p.evaluate(() => {
    const d = EchoWorld._debug(), WALK = EchoMaps.WALK, M = d.M, H = M.grid.length, Wd = M.grid[0].length;
    for (let y = 1; y < H; y++) for (let x = 1; x < Wd - 1; x++) {
      if (!d.walkable(x, y) || d.walkable(x, y - 1) || !d.plainWall(x, y - 1) || d.warpAt(x, y - 1)) continue;
      if ([-1, 1].some(sx => d.warpAt(x + sx, y - 1))) continue;
      return { x, y };
    }
    return null;
  });
  if (wall) {
    await t.tp(wall.x, wall.y, 'down');
    await hold('ArrowUp', 400); await rest();
    s = await t.dbg();
    check(s.map === 't0' && s.x === wall.x && s.y === wall.y, '旁边没有门的墙：按住「上」原地不动', s);
  }

  // 1d 门旁边站着人（要对着他按 A）：不挪
  await t.tp(door.x, door.y, 'down');
  await p.evaluate(dr => { const d = EchoWorld._debug(); d.M.npcs.push(Object.assign({}, d.M.npcs.find(n => n.role !== 'trainer' && n.role !== 'guard') || d.M.npcs[0], { id: 'zz-test', x: dr.x, y: dr.wy, face: 'down', showIf: null, hideIf: null })); }, door);   // 抄一个现成的村民（造型那些字段都要有）
  await hold('ArrowUp', 400); await rest();
  s = await t.dbg();
  check(s.map === 't0' && s.x === door.x && s.y === door.y, '门旁边那格站着人：按住「上」不挪（那是想对着他）', s);
  await p.evaluate(() => { const d = EchoWorld._debug(); d.M.npcs = d.M.npcs.filter(n => n.id !== 'zz-test'); });

  // 2 摇杆：轻轻推一步一停，推到底连着走。找一条能往右走 6 格以上的直路
  const lane = await p.evaluate(() => {
    const d = EchoWorld._debug(), M = d.M, H = M.grid.length, Wd = M.grid[0].length;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < Wd - 8; x++) {
      let ok = true;
      for (let k = 0; k <= 7 && ok; k++) ok = d.walkable(x + k, y) && !d.warpAt(x + k, y) && '.,=_:'.includes(d.tile(x + k, y));
      if (ok) return { x, y };
    }
    return null;
  });
  check(!!lane, '小镇上找得到一条 7 格的直路', lane);
  if (lane) {
    const box = await p.evaluate(() => { const r = document.getElementById('w-joy').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.6 }; });
    // 推着走满 n 格才松手，页面里每一帧记一笔：迈每一步的时候（starts）、两步之间有没有哪一帧是站着的（stops）、一帧多久（gap）。
    // 不数「1 秒走了几格」：机器忙的时候一帧就要零点几秒，走一格至少一帧，推到底 1 秒也走不了 5 格——不是走法不对。
    // 机器不忙（一帧不到 30 毫秒）时照旧把 1 秒走几格也查了
    const drag = async (dx, n) => {
      await p.mouse.move(box.x, box.y); await p.mouse.down(); await W(30);
      await p.evaluate(() => { const L = window.__walk = { on: true, starts: [], stops: 0, still: 0, gap: [], x: EchoWorld._debug().PL.x, t: performance.now() }; const f = () => { if (!L.on) return; const P = EchoWorld._debug().PL, now = performance.now(); L.gap.push(now - L.t); L.t = now; if (P.x !== L.x) { if (L.starts.length && L.still) L.stops++; L.still = 0; L.x = P.x; L.starts.push(now); } if (!P.moving) L.still++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await p.mouse.move(box.x + dx, box.y, { steps: 2 });
      await U.until(p, () => __walk.starts.length >= 1, null, 20000);
      const soft = await p.evaluate(() => EchoWorld._debug().nudge());
      await U.until(p, n => __walk.starts.length >= n, n, 30000);
      const r = await p.evaluate(() => { const L = __walk; L.on = false; const k = L.starts.length, g = L.gap.slice(1).sort((a, b) => a - b); return { steps: k, stops: L.stops, per: Math.round((L.starts[k - 1] - L.starts[0]) / Math.max(1, k - 1)), gap: Math.round(g[g.length >> 1] || 0) }; });
      await p.mouse.up(); await rest();
      return Object.assign(r, { soft });
    };
    await t.tp(lane.x, lane.y, 'right');
    const slow = await drag(22, 4);
    await t.tp(lane.x, lane.y, 'right');
    const fast = await drag(44, 6);
    check(slow.soft === true && fast.soft === false, '摇杆推 22px 是「轻轻推」那一档，推 44px 不是', { slow, fast });
    check(slow.steps >= 4 && slow.stops === slow.steps - 1 && fast.steps >= 6 && fast.stops === 0, '轻轻推走 ' + slow.steps + ' 格，每走完一格都停一下（停了 ' + slow.stops + ' 次）；推到底走 ' + fast.steps + ' 格，中间一次没停（' + fast.stops + '）', { slow, fast });
    const per = q => 1000 / q.per, busy = Math.max(slow.gap, fast.gap) > 30;
    check(busy || (per(slow) >= 2 && per(slow) <= 4 && per(fast) >= 5), '同样按 1 秒：轻轻推走 ' + per(slow).toFixed(1) + ' 格，推到底走 ' + per(fast).toFixed(1) + ' 格' + (busy ? '（机器忙，一帧 ' + Math.max(slow.gap, fast.gap) + ' 毫秒，这一条只看不查）' : ''), { slow, fast });
    check(await p.evaluate(() => EchoWorld._debug().nudge()) === false, '松手以后回到平常（不留在「轻轻推」那一档）');
  }
  await t.done();
})();
