// 试玩 22、24：听选答对，面板退场和出招的交接时、播报落定后各看一次。node tests/fix4b-battle.js [--shots]
'use strict';
if (!process.env.SIZE && !process.argv.includes('--shots')) process.env.SIZE = '375,402';
require('./fix4b-kit')(async ({ p, shot, check, height, bottom }) => {
  await p.evaluate(async () => {
    const T = EchoTeach, E = T.E, l = T.course.lessons[0], K = T.know;
    T.S.teach.done[l.id] = { a: K.day(), b: K.day() };
    l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' }));
    E.speakMode = () => 'sr'; E.aiDown = () => true; E.say = async () => {};
    Object.assign(T.S.mon.box[0], { sp: 'bubbly', moves: ['water:0'] });
    const name = T.name('echo');
    await Mon3D.preload([MonsterGame.species('bubbly'), MonsterGame.species('nibbler')]);
    MonsterGame.battle('trainer', 0, {
      foes: [MonsterGame.newMon('nibbler', 3)], turns: 3,
      trainer: { name, own: true, img: EchoPeople.portrait(EchoPeople.LOOKS.prof) },
      tag: { msg: EchoTeach.t('e.prac'), title: name, sub: '' },
    });
  });
  await p.waitForSelector('#b-panel [data-act=bLOpt]');
  await p.waitForTimeout(1200);
  // 退场副本 320 毫秒就会移除，截屏时停下时钟，免得机器忙时拍到下一题。
  await p.evaluate(require('./clock'));
  const cast = await p.evaluate(async () => {
    await __vt.start(); __vt.hz = 20;
    const q = s => document.querySelector(s), i = MonsterGame._b().task.lopts.findIndex(o => o.c);
    document.querySelectorAll('#b-panel [data-act=bLOpt]')[i].click();
    await __vt.run(2500, () => !q('.b-ghost'));
    await __vt.run(150);
    const g = q('.b-ghost'), m = q('#battle.b-away .b-msg .bm'), blocked = [];
    const anim = [...g.getAnimations(), ...m.getAnimations()];
    for (const ms of [80, 220, 150]) {
      anim.forEach(a => { a.pause(); a.currentTime = ms; });
      const r = m.getBoundingClientRect();
      const overlap = [...g.querySelectorAll('.opt, .spk')].some(e => {
        const b = e.getBoundingClientRect();
        return b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom;
      });
      if (overlap && +getComputedStyle(g).opacity > .05 && +getComputedStyle(m).opacity > .05) blocked.push(ms);
    }
    return { blocked, text: m.innerText };
  });
  check(cast.text.includes('Bubbly') && !cast.blocked.length, '24 退场的选项和重听按钮不压住招式', cast);
  await shot('24');
  const msg = await p.evaluate(async () => {
    document.querySelector('#battle .bm').getAnimations().forEach(a => a.finish());
    await __vt.run(350);
    const e = document.querySelector('#battle.b-away .bm'), r = document.createRange();
    r.selectNodeContents(e);
    return { text: e.innerText, y: r.getBoundingClientRect().bottom };
  });
  check(msg.text.includes('Bubbly') && msg.y <= height - bottom, '22 招式播报留在底部安全区上方', msg);
  await shot('22');
});
