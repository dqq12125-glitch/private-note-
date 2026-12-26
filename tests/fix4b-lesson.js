// node tests/fix4b-lesson.js [--shots]　只挑第一课的两道题，用原来的排版和动效。
'use strict';
require('./fix4b-kit')(async ({ p, check, wait, shot }) => {
  await p.evaluate(() => {
    const P = EchoTeach.plan, run = P.run.bind(P);
    TeachLesson.T.fast(true); TeachLesson.T.hear(() => 'Hi!');
    P.run = (job, m) => {
      const r = run(job, m);
      return Object.assign({}, r, { next() {
        for (let i = 0; i < 80; i++) {
          const s = r.next();
          if (!s || s.kind === window.__want) return s;
          r.done(s, { ok: true, secs: 1 });
        }
      } });
    };
    window.__want = 'meet'; EchoTeach.open('0.1');
  });
  await p.waitForSelector('#teach .te-hand .te-reel'); await wait(550);
  await p.evaluate(() => {
    document.querySelector('#toasts').replaceChildren();
    EchoTeach.E.toast(EchoI18n.t('g.tts.silent'));
  });
  await wait(420);
  const warn = await p.evaluate(() => {
    const x = document.querySelector('#teach .te-scr .te-x').getBoundingClientRect();
    const t = document.querySelector('.toast'), b = t.getBoundingClientRect();
    return { away: b.left >= x.right || b.top >= x.bottom || b.bottom <= x.top, text: t.innerText };
  });
  check(warn.away && !/online|internet/i.test(warn.text), '11 无声音提示避开退出，不保证联网就能听到', warn);
  await shot('11');
  await p.evaluate(() => {
    document.querySelector('#toasts').replaceChildren();
    const h = document.querySelector('#teach .te-hand');
    h.querySelector('.te-reel').state('listen'); h.say(EchoI18n.t('te.l.mic.on'));
  });
  await wait(240);
  const mic = await p.evaluate(() => {
    const h = document.querySelector('#teach .te-hand'), ring = h.querySelector('.ring');
    for (const a of ring.getAnimations()) { a.pause(); a.currentTime = 1580; }
    const r = ring.getBoundingClientRect(), s = h.querySelector('.te-say').getBoundingClientRect();
    return { bottom: r.bottom, top: s.top, sides: [h.children[0], h.children[2]].every(e => {
      const b = e.getBoundingClientRect(); return b.right <= r.left || b.left >= r.right || b.top >= r.bottom;
    }) };
  });
  check(mic.bottom <= mic.top && mic.sides, '23 红圈最大时避开状态字和两侧按钮', mic);
  await p.evaluate(() => {
    const el = document.querySelector('.te-reel .ring');
    for (const a of el.getAnimations()) a.currentTime = 620;
    const halo = el.parentNode.querySelector('.halo'); halo.style.transform = 'scale(1.18)'; halo.style.opacity = '.8';
  });
  await shot('23');
  await p.evaluate(() => { TeachLesson.stop(); window.__want = 'look'; EchoTeach.open('0.1'); });
  await p.waitForSelector('#teach .te-scr .te-sky > .te-kite:nth-child(3)'); await wait(600);
  const fit = await p.evaluate(() => {
    const all = [...document.querySelectorAll('#teach .te-scr .te-sky > .te-kite')];
    const tag = document.querySelector('#teach .te-scr .te-in .te-tag').getBoundingClientRect();
    const last = all.at(-1), box = last.getBoundingClientRect();
    return { n: all.length, bottom: box.bottom, sub: last.querySelector('.sub').getBoundingClientRect().bottom, top: tag.top, side: box.right <= tag.left, heights: all.map(e => [e.offsetTop, e.offsetHeight, e.parentNode.clientHeight]) };
  });
  check(fit.n === 3 && (fit.side || fit.sub + 4 <= fit.top), '19 第三只的译文和题牌分开', fit);
  await shot('19');
});
