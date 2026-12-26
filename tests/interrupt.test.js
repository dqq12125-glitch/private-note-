// 对话页还没关、战斗动画还在播就中断，只看当时已经落盘的内容。
const H = require('./helpers');
(async () => {
  const t = await H.open(), { p, check } = t;
  await t.save({ badges: { 0: 1 }, flags: { z1kai: 1, rival5: 1, ch3: 1 } });
  check(await p.evaluate(() => MonsterGame.itemCount('superball') === 3), '4 已还水晶的老档补三个球');
  await p.reload(); await p.click('[data-act=wEnter]'); await t.W(900);
  check(await p.evaluate(() => MonsterGame.itemCount('superball') === 3), '4 重开不再补');
  const results = await p.evaluate(async () => {
    const out = [], saved = () => JSON.parse(localStorage.getItem('echo-island-v1'));
    const D = EchoWorld._debug(), S = EchoGame.S, MG = MonsterGame, story = EchoStory;
    let sc;
    const enter = story.enter;
    story.enter = (c, ...a) => { sc = c; return enter(c, ...a); };
    await D.goMap('i12G', 'from:t12');
    story.enter = enter;
    const c = { ...sc, pl: {}, refresh() {}, faceEach() {}, talk: async () => {} };
    for (const [y, i, pairs] of [[14, 2, [[2, 8], [10, 4]]], [10, 1, [[4, 10], [2, 8]]], [6, 0, [[2, 10], [4, 8]]]]) {
      const gate = 'gate:i12G:' + i, start = saved().world.flags;
      const load = async flags => {
        S.world.flags = structuredClone(flags);
        D.loadMap('i12G', 'from:t12'); c.map = EchoWorld._debug().M;
        await story.enter(c, 'begin')();
      };
      for (const order of [pairs, pairs.slice().reverse()]) {
        await load(start);
        let pending;
        c.talk = async pages => { if (pages.some(p => p.kind === 'speak')) pending = saved().world.flags; };
        for (const x of order.flat()) { Object.assign(c.pl, { x, y }); await story.step(c)(); }
        out.push([!!pending[gate], '1 跟读前已存第 ' + i + ' 道门 ' + order]);
        delete pending[gate]; await load(pending);
        out.push([sc.gateOpen(i) && !!saved().world.flags[gate], '1 老档补开第 ' + i + ' 道门']);
      }
    }
    c.talk = async () => {};
    for (const z of [1, 2, 5, 9, 11]) {
      const before = MG.itemCount('superball');
      await story.lib.restoreCrystal(c, z);
      const a = saved();
      out.push([a.world.flags['s:ch' + z] && a.mon.bag.superball === before + 3, '4 水晶和球同时存，岛 ' + z]);
    }
    delete S.world.flags['s:expshare'];
    for (const [map, isle, id, flag, item, n] of [
      ['t1', 1, 'painter', 'z1thanks', 'superpotion', 2], ['i1H', 1, 'uncle', 'z1uncle', 'superball', 3],
      ['c0', 0, 'orion', 'z0orion', 'superpotion', 1], ['i4A2', 4, 'orion', 'orion4', 'revive', 1],
      ['t0', 0, '1', 'expshare', 'expshare', 1],
    ]) {
      c.map = { id: map, isle };
      const before = MG.itemCount(item);
      let ok = false;
      c.talk = async pages => {
        for (const page of pages) {
          page.onShow?.();
          if (MG.itemCount(item) > before) {
            const a = saved();
            ok = !!a.world.flags['s:' + flag] && a.mon.bag[item] === before + n;
            break;
          }
        }
      };
      await story.talk(c, { id, role: 'talk' })();
      out.push([ok, '14 赠送页同时记账 ' + flag]);
    }
    S.mon.day = { mons: [MG.newMon('bubbly', 5), MG.newMon('tidalfin', 30)], steps: 179 };
    EchoGame.T.RT.walkFull = 0; sc.E.save(); MG.stepHook();
    out.push([!!saved().mon.day.egg && saved().mon.day.steps === 180, '7 产蛋那一步已存好']);
    return out;
  });
  for (const [ok, msg] of results) check(ok, msg);
  await p.evaluate(() => {
    EchoGame.S.mon.box[0].hp = 10;
    EchoWorld._debug().E.say = async () => true;
    MonsterGame.battle('wild', 0, { foes: [MonsterGame.newMon('bubbly', 2)] });
  });
  const ready = () => p.waitForFunction(() => MonsterGame._b()?.turn === 'me', null, { timeout: 20000 });
  await ready();
  check(await p.evaluate(() => {
    document.querySelector('[data-act=bBag]').click();
    document.querySelector('[data-act=bUse][data-id=potion]').click();
    const m = JSON.parse(localStorage.getItem('echo-island-v1')).mon;
    return m.potions === 9 && m.box[0].hp > 10 && m.box[0].hp === MonsterGame._b().hp.u0;
  }), '5 药水扣除时体力也已写回');
  await p.evaluate(() => {
    MonsterGame.stop(); MonsterGame.addItem('antidote', 1);
    EchoGame.S.mon.box[0].st = 'psn';
    MonsterGame.battle('wild', 0, { foes: [MonsterGame.newMon('bubbly', 2)] });
  });
  await ready();
  check(await p.evaluate(() => {
    MonsterGame._b().hp.u0 = 17;
    document.querySelector('[data-act=bBag]').click();
    document.querySelector('[data-act=bUse][data-id=antidote]').click();
    const m = JSON.parse(localStorage.getItem('echo-island-v1')).mon;
    return m.bag.antidote === 0 && m.box[0].hp === 17 && !m.box[0].st;
  }), '5 解毒同时写回当前体力和异常状态');
  await p.evaluate(() => {
    MonsterGame.stop();
    const s = EchoGame.S;
    s.world.v = 2; delete s.world.crystalPaid;
    s.mon.bag.superball = 1;
    EchoGame.A.save();
  });
  await p.reload(); await p.click('[data-act=wEnter]'); await t.W(900);
  check(await p.evaluate(() => MonsterGame.itemCount('superball') === 1), '4 旧地图 v2 沿用原来的背包');
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });
