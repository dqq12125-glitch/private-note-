// 用假时钟停在换人动画、防守题和回合末。
const H = require('./helpers'), WHO = require('./who-kit');
(async () => {
  const t = await H.open({ clock: true }), { p, check, W } = t;
  const E = (f, a) => p.evaluate(f, a);
  const s = require('../tools/look/lib').SAVE('2d', { badges: { 0: 1 } });
  s.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} };
  s.settings.ui = 'zh';
  s.mon.box = [{ uid: 'a', sp: 'tidalfin', lv: 100, xp: 6762 }, { uid: 'b', sp: 'flamewolf', lv: 30, xp: 0 }];
  s.mon.team = ['a', 'b'];
  await E(([s, w]) => { localStorage.setItem('echo-island-v1', JSON.stringify(s)); localStorage.setItem('echo-who', w); }, [WHO.save(s, 'adult'), WHO.box('adult')]);
  await p.goto(H.PAGE + '?teach=1&look=old');
  await p.waitForFunction(() => window.EchoTeach?.E?.teach);
  check(await E(() => EchoGame.S.mon.box[0].xp === 2000), '16 老档满级经验收回上限');
  check(await E(() => {
    const m = EchoGame.S.mon.box[0]; m.xp = 1999; MonsterGame.monXp(m, 26);
    MonsterGame.pcSheet(); document.querySelector('[data-act=mPick][data-u=a]').click();
    document.querySelector('[data-act=mSum][data-u=a]').click();
    const ok = m.xp === 2000 && document.querySelector('#sheet').textContent.includes('满级');
    EchoGame.closeModal(); return ok;
  }), '16 满级经验不越界，详情显示满级');
  await E(async () => {
    EchoTeach.course.lessons.slice(0, 2).forEach(l => {
      EchoGame.S.teach.done[l.id] = { a: 1, b: 1 };
      l.items.forEach(id => EchoTeach.know.mark(id, { skill: 'say', rung: 3, ok: true, where: 'lesson' }));
    });
    EchoTeach.setMode({ deaf: true });
    EchoWorld._debug().E.say = async () => true;
    Math.random = () => .85;
    await __vt.start();
    const base = Date.now() - performance.now();
    Date.now = () => Math.round(base + performance.now());
  });
  const start = async (n = 2) => {
    await E(n => {
      MonsterGame.stop(); MonsterGame.healAll();
      MonsterGame.battle('trainer', 0, { foes: Array.from({ length: n }, () => MonsterGame.newMon('bubbly', 2)), trainer: { name: 'Tom' } });
    }, n);
    await W(4000);
  };
  const swap = () => E(() => {
    document.querySelector('[data-act=bSwitch]').click();
    document.querySelector('[data-act=bSwitchTo]').click();
  });
  const hide = on => E(on => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: on });
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: on ? 'hidden' : 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, on);
  const pending = () => E(() => !!MonsterGame._b()?.def && !MonsterGame._b().def.done);
  await start(); await swap(); await W(1200);
  check(await E(() => document.querySelector('#b-defw')?.textContent === MonsterGame._b().def.spell), '8 听不见也能看见原句');
  const duration = await E(() => parseFloat(getComputedStyle(document.querySelector('#b-timer')).transitionDuration) * 1000);
  check(duration > 5000 && duration <= 20000, '9 防守题确实在计时');
  await W(1000); await hide(true); await W(22000); await hide(false);
  const left = await E(() => parseFloat(getComputedStyle(document.querySelector('#b-timer')).transitionDuration) * 1000);
  check(left > 5000 && left < duration - 900 && left >= duration - 1800, '9 长于 5 秒的剩余时间原样续计 ' + left);
  await W(left - 2400); await hide(true); await W(22000);
  check(await pending(), '9 隐藏 22 秒不超时');
  await hide(false); await W(4800);
  check(await pending(), '9 回来至少还有 5 秒');
  await W(400); check(!await pending(), '9 5 秒用完才超时');
  await start();
  check(await E(() => {
    const b = MonsterGame._b(); b.hp.a = 0;
    document.querySelector('[data-act=bBag]').click();
    const btn = document.querySelector('[data-act=bUse][data-id=potion]'), off = btn.disabled;
    btn.disabled = false; btn.click(); EchoGame.closeModal();
    return off && b.hp.a === 0;
  }), '10 普通药水不能复活');
  for (const n of [2, 1]) {
    await start(n); await swap(); await W(1200);
    await E(n => {
      const b = MonsterGame._b();
      b.foeHp = 1; b.foes[0].st = 'psn'; b.hp.b = 12; EchoGame.S.mon.box[1].st = 'psn';
      if (n === 1) b.hp.a = 0;
      document.querySelector('[data-act=bDef][data-i="' + b.def.opts.findIndex(o => o.c) + '"]').click();
    }, n);
    await W(11000);
    const r = await E(() => { const b = MonsterGame._b(); return [b.ti, b.fi, b.turn, b.result, b.hp.b]; });
    check(n === 2 ? r[0] === 0 && r[1] === 1 && r[2] === 'me' && r[4] === 0 : r[3] === 'lose', '10 同时倒下' + (n === 2 ? '双方都换' : '全倒算输') + ' ' + r);
  }
  await start(); await swap();
  await E(() => { MonsterGame.stop(); MonsterGame.battle('wild', 0, { foes: [MonsterGame.newMon('bubbly', 3)] }); });
  await W(4000);
  check(await E(() => MonsterGame._b().ti === 0 && MonsterGame._b().used.size === 1), '11 离开后旧动画不能换掉新一场的队员');
  await swap(); await E(() => MonsterGame.stop()); await W(1500);
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });
