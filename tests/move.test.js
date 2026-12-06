// 小范围移动好不好操作（2026-12-07 试玩的人：「要小范围移动的时候不容易操作，比如说进一扇门」）：
//  1. 门口帮一把：站在门的斜下方、往上走被墙挡住 → 自己先横着挪一格，手没松就进门；松了手只挪一格、不进门
//     挡着的是人、牌子这些要按 A 的东西时不挪；正对着门照旧直接进
//  2. 摇杆轻轻推（离中心不到 30px）= 一步一停，推到底 = 连着走；松手回到平常
// 运行：node tests/move.test.js（约 20 秒）
const H = require('./helpers');
(async () => {
  const t = await H.open();
  const { p, W, check } = t;
  await t.save({ map: 't0' });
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
  const hold = async (key, ms) => { await p.keyboard.down(key); await W(ms); await p.keyboard.up(key); };

  // 1a 按住「上」：先横着挪一格、接着进门
  await t.tp(door.x, door.y, 'down');
  await hold('ArrowUp', 700); await W(600);
  let s = await t.dbg();
  check(s.map === door.to || s.map !== 't0', '站在门的斜下方按住「上」：自己挪到门口、进了门（到了 ' + s.map + '）', s);

  // 1b 只点一下「上」：挪一格到门口，不进门（再按一下才进）
  await t.go('t0'); await W(300);
  await t.tp(door.x, door.y, 'down');
  await hold('ArrowUp', 40); await W(500);
  s = await t.dbg();
  check(s.map === 't0' && s.x === door.wx && s.y === door.y, '只点一下「上」：挪到门的正下方就停，没有自己进门', s);
  await hold('ArrowUp', 40); await W(700);
  s = await t.dbg();
  check(s.map !== 't0', '再点一下「上」：进门', s);

  // 1b2 一路往上走过来、撞到门旁边的墙：那是路过，不能被吸进屋里；松手以后再往上推才帮
  await t.go('t0'); await W(300);
  const lane2 = await p.evaluate(dr => { const d = EchoWorld._debug(); return d.walkable(dr.x, dr.y + 1) && d.walkable(dr.x, dr.y + 2) && !d.warpAt(dr.x, dr.y + 1) && !d.warpAt(dr.x, dr.y + 2); }, door);
  if (lane2) {
    await t.tp(door.x, door.y + 2, 'down');
    await hold('ArrowUp', 1300); await W(300);
    s = await t.dbg();
    check(s.map === 't0' && s.x === door.x && s.y === door.y, '从两格外一路按着「上」走过来撞到门旁边的墙：停在墙跟前，没被吸进门里', s);
    await hold('ArrowUp', 700); await W(600);
    s = await t.dbg();
    check(s.map !== 't0', '松手以后再按住「上」：这才帮着挪到门口、进门', s);
    await t.go('t0'); await W(300);
  } else console.log('（这扇门的斜下方往下没有两格直路，跳过「路过」那一项）');
  // 1c 斜上方没有门的墙：照旧原地不动
  await t.go('t0'); await W(300);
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
    await hold('ArrowUp', 400); await W(300);
    s = await t.dbg();
    check(s.map === 't0' && s.x === wall.x && s.y === wall.y, '旁边没有门的墙：按住「上」原地不动', s);
  }

  // 1d 门旁边站着人（要对着他按 A）：不挪
  await t.tp(door.x, door.y, 'down');
  await p.evaluate(dr => { const d = EchoWorld._debug(); d.M.npcs.push(Object.assign({}, d.M.npcs.find(n => n.role !== 'trainer' && n.role !== 'guard') || d.M.npcs[0], { id: 'zz-test', x: dr.x, y: dr.wy, face: 'down', showIf: null, hideIf: null })); }, door);   // 抄一个现成的村民（造型那些字段都要有）
  await hold('ArrowUp', 400); await W(300);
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
    const drag = async (dx, ms) => {
      await p.mouse.move(box.x, box.y); await p.mouse.down(); await W(30);
      await p.mouse.move(box.x + dx, box.y, { steps: 2 }); await W(60);
      const soft = await p.evaluate(() => EchoWorld._debug().nudge());
      await W(ms - 60); await p.mouse.up();
      return soft;
    };
    await t.tp(lane.x, lane.y, 'right');
    const softOn = await drag(22, 1000); await W(500);
    const slow = (await t.dbg()).x - lane.x;
    await t.tp(lane.x, lane.y, 'right');
    const softOff = await drag(44, 1000); await W(500);
    const fast = (await t.dbg()).x - lane.x;
    check(softOn === true && softOff === false, '摇杆推 22px 是「轻轻推」那一档，推 44px 不是', { softOn, softOff });
    check(slow >= 2 && slow <= 4 && fast >= 5, '同样按 1 秒：轻轻推走了 ' + slow + ' 格（一步一停），推到底走了 ' + fast + ' 格（连着走）', { slow, fast });
    check(await p.evaluate(() => EchoWorld._debug().nudge()) === false, '松手以后回到平常（不留在「轻轻推」那一档）');
  }
  await t.done();
})();
