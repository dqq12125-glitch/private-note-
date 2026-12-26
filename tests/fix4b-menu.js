// node tests/fix4b-menu.js [--shots]
'use strict';
require('./fix4b-kit')(async ({ p, act, shot, check, wait, width }) => {
  await p.evaluate(() => EchoWhoUI.pick('teen', () => {}));
  await p.waitForSelector('#who-sure h2');
  await p.evaluate(() => document.fonts.ready); await wait(450);
  const age = await p.locator('#who-sure h2').evaluate(h => {
    const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), r = document.createRange();
    while (walk.nextNode()) {
      const n = walk.currentNode, i = n.data.indexOf('13');
      if (i < 0) continue;
      r.setStart(n, i); r.setEnd(n, n.data.indexOf('17', i) + 2);
      return r.getClientRects().length;
    }
  });
  check(age === 1, '26 年龄段同一行', age);
  await shot('26');
  await p.evaluate(() => { EchoWhoUI.close(); EchoTeach.E.play(); });
  await p.waitForFunction(() => { const d = EchoWorld._debug(); return d.R && d.M && (d.R.kind === '2d' || d.R.info().render.frame > 2); });
  // 等图片解码和截图时，别让短时提醒提前消失。
  await wait(3050);
  await p.evaluate(require('./clock'));
  await p.evaluate(() => __vt.start());
  await p.evaluate(() => {
    document.querySelector('#toasts').replaceChildren();
    EchoTeach.E.toast(EchoI18n.t('w.goal.toast', { t: document.querySelector('#w-goal').innerText.replace(/^📍\s*/, '') + ' ' }));
    EchoTeach.E.toast(EchoI18n.t('g.tts.silent'));
  });
  await wait(540);
  const msg = await p.evaluate(() => {
    const a = [...document.querySelectorAll('.toast')].map(e => e.getBoundingClientRect().top);
    const y = Math.max(...[...document.querySelectorAll('.w-hud > *, #w-goal')].map(e => e.getBoundingClientRect().bottom));
    return { a, y };
  });
  check(msg.a.length >= 2 && Math.min(...msg.a) >= msg.y, '21 提示低于地图信息', msg);
  await shot('21');
  await p.evaluate(() => document.querySelector('#toasts').replaceChildren());
  await act('mDex'); await wait(480);
  await p.evaluate(() => Promise.all([...document.querySelectorAll('.dex img')].map(e => e.decode())));
  await shot('18');
  const hits = await p.evaluate(() => {
    const rect = document.querySelector('#sheet > [data-act=close]').getBoundingClientRect(), bad = [];
    for (let y = rect.bottom + 1; y < Math.min(rect.bottom + 22, innerHeight); y += 2) {
      for (let x = rect.left + 1; x < rect.right; x += 6) {
        const card = document.elementFromPoint(x, y)?.closest('.dex-i');
        if (card) bad.push([x, y, card.dataset.sp]);
      }
    }
    return bad.slice(0, 2);
  });
  check(!hits.length, '18 关闭键阴影下不命中卡片', hits);
  if (width === 375) {
    for (const y of [632, 636]) {
      await p.touchscreen.tap(293, y); await wait(90);
      check(!await p.isVisible('[data-act=mSayDex]'), '18 触碰 (293,' + y + ') 不打开详情');
      await act('mDex');
    }
  }
  await p.locator('#sheet > [data-act=close]').tap();
  check(!await p.isVisible('#sheet .dex'), '18 正常关闭');
  await p.evaluate(() => document.querySelector('#toasts').replaceChildren());
  await act('ftOpen');
  await p.evaluate(() => Promise.all([...document.querySelectorAll('#sheet img')].map(e => e.decode())));
  await wait(360);
  const gift = await p.evaluate(() => {
    const g = document.querySelector('.toast.gold, .ft-gift')?.getBoundingClientRect();
    const title = document.createRange();
    title.selectNodeContents(document.querySelector('#sheet h2').firstChild);
    return g && g.width > 0 && [title, ...document.querySelectorAll('.ft-i')].every(e => {
      const b = e.getBoundingClientRect(); return b.top >= g.bottom || b.bottom <= g.top || b.left >= g.right || b.right <= g.left;
    });
  });
  check(gift, '25 赠衣提示避开标题和衣服'); await shot('25');
});
