// 试玩 20：课后的两场对话要看得见说话的人。node tests/fix4b-dialogue.js [--shots]
'use strict';
const path = require('path'), L = require('../tools/ui-audit/lib'), LOOK = require('../tools/look/lib'), WHO = require('./who-kit');
const phones = [L.VIEWS['se-p'], L.VIEWS['ip17-p'], L.VIEWS['se-l'], ...[[852, 393], [932, 430]].map(([w, h]) => ({ ...L.VIEWS['ip17-l'], w, h }))];
const shots = process.argv.includes('--shots');
let fails = 0;

async function check(browser, base, guard, views) {
  const t = await L.open(browser, base, { viewDef: views[0], lang: 'pt', look: 'new', bridge: { storefront: 'BRA' } });
  try {
    const sv = LOOK.SAVE('high', { gender: 'girl', lead: 'bubbly' });
    sv.settings.ui = 'pt';
    sv.teach = { v: 1, step: 'done', know: 'none', own: { name: 'Léo', COUNTRY: 'country.brazil' }, done: {} };
    if (guard) sv.teach.err = { '0.1': { in: 'partner' } };
    else {
      sv.mon.box = []; sv.mon.team = []; sv.mon.dex = {}; sv.world.flags = {};
      sv.world.x = 9; sv.world.y = 18;
    }
    await t.boot(WHO.save(sv, 'teen'), 'edition=sales&teach=1&live=1&cloud=http%3A%2F%2F127.0.0.1%3A9', { 'echo-who': WHO.box('teen') });
    await t.p.waitForFunction(() => window.EchoTeach && EchoTeach.course && EchoTeach.E.teach.talkTo);
    await t.E(g => {
      const C = EchoTeach.course, K = EchoTeach.know, S = EchoTeach.S.teach;
      C.lessons.slice(0, g ? 2 : 1).forEach(l => {
        S.done[l.id] = { a: K.day(), b: K.day() };
        l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' }));
      });
      if (g) S.done['0.1'].u = K.day();
      S.did = K.day(); EchoTeach.save(); EchoTeach.setMode({ mute: true });
      TeachLesson.T.fast(true); TeachErrand.T.fast = true;
      EchoTeach.errand(g ? '0.2' : '0.1');
    }, guard);
    const opts = '#teach-errand .te-world .te-strip';
    await t.p.waitForSelector(opts, { timeout: 20000 });
    // 博士第二问比第一问高一行。
    if (!guard) {
      const first = await t.p.locator(opts).first().elementHandle();
      await t.E(() => TeachLesson.T.tap('right!'));
      await first.waitForElementState('hidden');
      await t.p.waitForSelector(opts);
    }
    for (const v of views) {
      if (v !== views[0]) {
        await t.cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: Object.fromEntries(Object.entries(v.ins).flatMap(([k, n]) => [[k, n], [k + 'Max', n]])) });
        await t.p.setViewportSize({ width: v.w, height: v.h });
      }
      await t.W(1250);
      const name = (guard ? 'hugo-' : 'echo-') + v.w + 'x' + v.h;
      const data = await t.E(g => {
        const q = s => document.querySelector('#teach-errand .te-world ' + s), W = EchoWorld.teach;
        const b = q('.te-dune').getBoundingClientRect(), top = q('.te-bar').getBoundingClientRect().bottom, grass = q('.te-grass');
        const people = [W.player(), W.npc(g ? '2' : 'techo')].map(p => {
          const a = W.screen(p.x, p.y, 1.35), z = W.screen(p.x, p.y, 0);
          return [Math.round(a.x), Math.round(a.y), Math.round(z.y)];
        });
        return { ui: EchoTeach.ui, grass: !!(grass && grass.offsetHeight), top, edge: Math.round(b.left ? b.left : b.top), people };
      }, guard);
      const ok = data.ui === 'pt' && !data.grass && data.people.every(([x, y, feet]) => x > v.ins.left && y >= data.top && (v.w > v.h ? x + 24 < data.edge && feet < v.h - v.ins.bottom : feet < data.edge));
      console.log(ok ? '✓' : '✗', name, JSON.stringify(data));
      if (!ok) fails++;
      if (shots) await t.p.screenshot({ path: path.join(__dirname, '../_qa/fix-4b/20', name + '.png'), scale: 'css' });
    }
    if (t.errs.length) throw Error(t.errs.join('\n'));
  } catch (e) {
    console.log(await t.E(() => [window.TeachErrand && TeachErrand.T.log, document.body.innerText.slice(-300)]));
    throw e;
  } finally { await t.ctx.close(); }
}
(async () => {
  const server = await L.serve();
  try {
    const browser = await LOOK.launch({ gpu: true });
    try {
      for (const views of [phones, [L.VIEWS['ipad-air']]]) for (const guard of [false, true]) await check(browser, server.base, guard, views);
    } finally { await browser.close(); }
  } finally { server.close(); }
  if (fails) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
