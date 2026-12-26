// 真页面启动、清空、换课。只用浏览器里的假备份，原生接口不接手机。
'use strict';
const H = require('./helpers'), WHO = require('./who-kit');
const key = 'echo-island-v1';
(async () => {
  const t = await H.open(), { p, check } = t;
  try {
    await p.route(/^https?:/, route => route.abort());
    const sv = WHO.save({ seenIntro: true, settings: { ui: 'en', gfx: '2d', music: 'off', sfx: false }, stars: {}, teach: { v: 1, know: 'none', step: 'done', own: { name: 'Ana' }, done: {} } }, 'adult');
    const save = (coins, course) => ({ ...sv, course, coins });
    await p.addInitScript(() => {
      window.ECHO_IOS = 1;
      const files = JSON.parse(sessionStorage.files || '[]');
      window.writes = [];
      window.EchoNative = {
        backupListAll: () => JSON.stringify(files.map(([lang, date], name) => ({ lang, date, name: String(name) }))),
        backupRead: n => JSON.stringify(files[n][2]),
        backupWrite: s => !!writes.push(['en', JSON.parse(s).coins]),
        backupWriteFor: (l, s) => !!writes.push([l, JSON.parse(s).coins, JSON.parse(s).course]),
      };
    });
    const boot = async (local, files = [], band = 'adult') => {
      await p.evaluate(([local, files, who]) => {
        localStorage.clear();
        localStorage.setItem('echo-who', who);
        for (const k in local) localStorage.setItem(k, k === 'echo-course' ? local[k] : JSON.stringify(local[k]));
        sessionStorage.files = JSON.stringify(files);
      }, [local, files, WHO.box(band)]);
      await p.goto(H.PAGE + '?teach=1&look=old');
      await p.waitForFunction(() => window.EchoTeach?.E?.teach);
      return p.evaluate(() => { EchoTeach.E.save(); return [EchoGame.S.coins, writes]; });
    };
    // 预热发生在第一题以前，不能把没问过的题排进「隔一题回头再考」。
    await boot({ [key]: save(900) });
    const warm = await p.evaluate(async () => {
      const E = EchoWorld._debug().E, S = E.S;
      S.settings.meet = true; S.settings.gentle = false;
      const m = MonsterGame.newMon('emberpup', 5);
      S.mon.box = [m]; S.mon.team = [m.uid];
      E.RT.scr = 'world'; E.revPick = EchoGame.rev.pick;
      const before = JSON.stringify(S.rev);
      Battle3D.warmUp = () => ({});
      MonsterGame.warmBattle({});
      for (let i = 0; i < 60 && MonsterGame._warmText().length < 8; i++) await new Promise(r => setTimeout(r, 100));
      const same = before === JSON.stringify(S.rev), log = MonsterGame._warmText();
      let exposed = 0, buttons = 0, random = 0;
      const rand = Math.random;
      Math.random = () => { random++; return rand(); };
      try {
        MonsterGame._warmText('spec', () => {
          for (const b of document.querySelectorAll('#battle button')) {
            buttons++;
            if (getComputedStyle(b).visibility !== 'hidden' || !b.closest('[aria-hidden=true]')) exposed++;
          }
        });
      } finally { Math.random = rand; }
      return { same, n: log.length, back: !!E.revPick('word', 0, new Set()).back, exposed, buttons, random };
    });
    check(warm.same && warm.n === 8 && !warm.back, 'no review consumed or queued by warmup ' + JSON.stringify(warm));
    check(warm.buttons && !warm.exposed && !warm.random, 'hidden warmup controls, no random draws ' + JSON.stringify(warm));
    const phone = [['en', '2026-12-25', save(876)]];
    const old = { [key + '-bak1']: save(123), [key + '-bakmeta']: { day: '2026-12-25', d1: '2026-12-24' } };
    const fresh = await boot({ 'echo-course': 'ja' });
    check(fresh[1][0]?.[2] === 'ja', 'first backup tagged before copying age settings ' + JSON.stringify(fresh));
    await boot({}, phone, 'kid');
    check(await p.evaluate(() => EchoWho.phone() === 'kid' && EchoGame.S.settings.learner === 'kid'), 'adult backup cannot turn off child restrictions');
    await boot({}, [['en', '2026-12-25', WHO.save(save(432), 'kid')]]);
    check(await p.evaluate(() => EchoWho.phone() === 'kid'), 'child backup keeps child restrictions');
    const a = await boot(old, phone);
    check(a[0] === 876 && a[1].every(w => w[1] === 876), 'newer phone save survives first write ' + JSON.stringify(a));
    const b = await boot({ [key + '-bak1']: save(555, 'ja'), [key + '-bak2']: save(321) });
    check(b[0] === 321, 'wrong local course skipped ' + b[0]);
    const c = await boot({}, [['en', '2026-12-26', { theme: 'blue' }], ...phone]);
    check(c[0] === 876, 'unrelated JSON skipped ' + c[0]);
    const broken = await p.evaluate(([key, sv]) => {
      localStorage.setItem(key + '-bakmeta', JSON.stringify({ d1: '2026-12-26' }));
      return [{ rev: null }, { rev: { items: { test: null } } }, { book: null }].map(bad => {
        localStorage.setItem(key + '-bak1', JSON.stringify({ ...sv, ...bad }));
        return EchoGame.A.best()?.o.coins;
      });
    }, [key, save(345)]);
    check(broken.every(n => n === 876), 'backup with broken startup data skipped ' + broken);
    await boot({ [key]: save(900), ...old });
    const clear = () => p.evaluate(k => {
      const sheet = document.getElementById('sheet');
      sheet.innerHTML = '<input id="reset-in" value="clear"><button data-act="resetGo"></button>';
      sheet.querySelector('button').click();
      return [EchoGame.S.coins, writes, JSON.parse(localStorage.getItem(k + '-bakmeta'))];
    }, key);
    const reset = await clear();
    check(reset[0] === 50 && reset[1].at(-1)?.[1] === 50, 'reset saved to phone ' + JSON.stringify(reset));
    const d = await boot({ ...old, [key + '-bakmeta']: reset[2] });
    check(d[0] === 50, 'pre-reset backup left for manual restore ' + d[0]);
    await boot({ [key]: save(900) }, [['ja', '2026-12-26', save(456, 'ja')]]);
    await Promise.all([p.waitForEvent('load'), p.evaluate(() => EchoTeach.E.courseGo('ja'))]);
    await p.waitForFunction(() => window.EchoTeach?.E?.course === 'ja');
    const e = await p.evaluate(() => [EchoGame.S.coins, writes]);
    check(e[0] === 456 && e[1].every(w => w[1] === 456), 'switch retains missing course save ' + JSON.stringify(e));
    const jaReset = await clear();
    check(jaReset[0] === 50 && await p.evaluate(k => JSON.parse(localStorage.getItem(k + '@ja')).course === 'ja', key), 'reset keeps non-English course marker');
  } finally { await t.done(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
