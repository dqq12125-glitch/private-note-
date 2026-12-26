// 怪兽幼儿园：蛋和寄养步数跟着原来的怪兽，队里要有人能打。
const H = require('./helpers');
(async () => {
  const t = await H.open(), { p, check } = t;
  await t.save({ team: [['tidalfin', 30], ['bubbly', 5], ['emberpup', 5]] });
  const E = f => p.evaluate(f);
  const click = sel => p.evaluate(s => document.querySelector('#sheet ' + s).click(), sel);
  const leave = i => click('[data-act=mDayLeave][data-u=u' + i + ']');
  const take = i => click('[data-act=mDayTake][data-i="' + i + '"]');
  await E(() => MonsterGame.daycareSheet());
  await leave(0);
  await E(() => { for (let i = 0; i < 300; i++) MonsterGame.stepHook(); });
  await leave(2); await take(1);
  check(await E(() => EchoGame.S.mon.box.find(x => x.uid === 'u2').lv === 5), '13 刚入园不领之前的 300 步');
  await leave(1);
  await E(() => { for (let i = 0; i < 60; i++) MonsterGame.stepHook(); });
  await take(0); await take(0);
  check(await E(() => EchoGame.S.mon.box.find(x => x.uid === 'u0').lv === 33 && EchoGame.S.mon.box.find(x => x.uid === 'u1').lv === 5), '13 同园不同步数');
  await p.reload();
  await E(() => MonsterGame.daycareSheet());
  await click('[data-act=mDayEgg]');
  check(await E(() => EchoGame.S.mon.box.some(x => x.egg && x.sp === 'bubbly') && !EchoGame.S.mon.day.egg), '6 空园重开仍能领水系蛋');
  await E(() => {
    const m = EchoGame.S.mon;
    m.day = { steps: 500, egg: true, mons: [MonsterGame.newMon('bubbly', 5)] };
    EchoGame.A.save();
  });
  await p.reload();
  await E(() => MonsterGame.daycareSheet()); await take(0);
  check(await E(() => EchoGame.S.mon.box.at(-1).lv === 10), '13 老档里已经走出来的等级不丢（500 步 = 5 级）');
  await leave(2); await click('[data-act=mDayEgg]');
  check(await E(() => EchoGame.S.mon.box.at(-1).sp === 'bubbly' && EchoGame.S.mon.box.at(-1).egg), '6 老档先补蛋的家族，换家长不变');
  await E(() => {
    const m = EchoGame.S.mon;
    m.team = ['u0', 'u1', m.box.at(-1).uid];
    m.box.find(x => x.uid === 'u1').hp = 0;
    MonsterGame.daycareSheet();
  });
  check(await p.isDisabled('[data-act=mDayLeave][data-u=u0]') && await p.isEnabled('[data-act=mDayLeave][data-u=u1]'), '15 只能寄走倒下的队员');
  await E(() => { MonsterGame.pcSheet(); document.querySelector('[data-act=mPick][data-u=u0]').click(); });
  check(await p.isDisabled('[data-act=mBench][data-u=u0]'), '15 电脑不能存走最后一个能打的，蛋不算');
  await E(() => {
    const m = EchoGame.S.mon;
    m.team = ['u1'];
    MonsterGame.pcSheet();
    if (!document.querySelector('[data-act=mJoin][data-u=u0]')) document.querySelector('[data-act=mPick][data-u=u0]').click();
    document.querySelector('[data-act=mJoin][data-u=u0]').click();
  });
  check(await E(() => MonsterGame.anyAlive()), '15 老档只剩倒下的队员也能从电脑取回');
  await E(() => { EchoGame.S.mon.team = ['u1']; MonsterGame.daycareSheet(); });
  await take(0);
  check(await E(() => MonsterGame.anyAlive()), '15 老档只剩倒下的队员也能接回寄养的怪兽');
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });
