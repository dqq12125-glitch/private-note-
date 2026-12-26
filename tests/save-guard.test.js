// 恢复、清空前另存失败不能改旧进度，损坏的队伍仍能打开。
const H = require('./helpers'), WHO = require('./who-kit');
const key = 'echo-island-v1';
(async () => {
  const t = await H.open(), { p, check } = t;
  const E = (fn, a) => p.evaluate(fn, a);
  const old = { seenIntro: true, settings: { gfx: '2d', ui: 'zh', gate: false }, coins: 9876, player: { name: 'Leo', gender: 'boy' },
    mon: { box: [{ uid: 'a', sp: 'bubbly', lv: 5, xp: 0 }], team: ['a'], badges: {}, dex: {} }, world: { z: 2, x: 5, y: 5 } };
  const sv = WHO.save({ ...old, teach: { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} } }, 'adult');
  await E(([k, s, w]) => { localStorage.setItem(k, JSON.stringify(s)); localStorage.setItem('echo-who', w); }, [key, sv, WHO.box('adult')]);
  await p.goto(H.PAGE + '?teach=1&look=old');
  await p.waitForFunction(() => window.EchoTeach?.E?.teach);
  check(await E(() => {
    const e = EchoWorld._debug().E, s = e.S;
    const Real = Date;
    try {
      const results = [23, 24, 25, 26, 25, 26, 27].map(day => {
        window.Date = class extends Real { constructor(...args) { super(...(args.length ? args : [2026, 11, day, 12])); } };
        return [e.markToday(), s.streak, s.lastDay].join();
      });
      return results.slice(3).join('|') === 'true,4,2026-12-26|false,4,2026-12-26|false,4,2026-12-26|true,5,2026-12-27';
    } finally { window.Date = Real; }
  }), '17 时钟回拨不登记');
  // 上次的日子在很远的将来（手机时钟错过一次）：从今天接着记，不从此停住
  check(await E(() => {
    const e = EchoWorld._debug().E, s = e.S, Real = Date, was = [s.lastDay, s.streak];
    try { window.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [2026, 11, 28, 12])); } }; s.lastDay = '2031-01-01'; s.streak = 4; return e.markToday() === true && s.lastDay === '2026-12-28' && s.streak === 4; }
    finally { window.Date = Real; [s.lastDay, s.streak] = was; }
  }), '17 时钟错过一次以后还能接着记');
  const pick = obj => E(o => {
    EchoGame.closeModal(); EchoGame.T.RT.pickWait = true;
    window.dispatchEvent(new CustomEvent('echo-backup-picked', { detail: { ok: true, text: JSON.stringify(o) } }));
    return document.querySelector('#sheet [data-act=bakGo]') && document.querySelector('#sheet p').textContent;
  }, obj);
  check(!await pick({ theme: 'blue', count: 1 }), '12 无关 JSON 拒绝');
  check(!await pick({ course: 'en', xp: 1 }), '12 只有课程和经验不算存档');
  check(!!await pick(old) && !!await pick({ settings: {}, stars: { a: 1 }, xp: 20 }), '12 旧小镇档、还没有怪兽的闯关档可恢复');
  const early = { seenIntro: true, settings: { tts: 'online', mode: 'self' } };
  check(!!await pick(early) && !!await pick({ ...early, book: { cur: 5, mix: .6, view: 'book' } }) &&
    !!await pick({ ...early, wrong: { 'word:0:2': { k: 'word', w: 0, i: 2, m: 3 } } }), '12 早期只有开场、课本或错题的档也能选');
  const bad = structuredClone(old);
  bad.mon.box.push(null, { uid: 'x', sp: 'missing' }, { uid: 'y', sp: 'constructor' });
  bad.mon.team.push(null, 'x', 'y', 'gone');
  check(/🐾 1/.test(await pick(bad)), '3 确认时只算有效怪兽');
  const rows = await E(([key, old]) => {
    const out = [], orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.endsWith('-pre') || k.endsWith('-bad')) throw new Error('空间不够');
      return orig.call(this, k, v);
    };
    const act = (a, html = '') => {
      document.querySelector('#sheet').innerHTML = html + '<button data-act="' + a + '"></button>';
      document.querySelector('#sheet button').click();
    };
    for (const [what, course] of [['换课', 'ja'], ['清空', ''], ['恢复', '']]) {
      const k = key + (course ? '@' + course : '');
      if (course) localStorage.setItem(k, JSON.stringify({ ...old, course }));
      localStorage.setItem(k + '-bak3', 'keep');
      const before = localStorage.getItem(k), meta = localStorage.getItem(k + '-bakmeta');
      EchoGame.T.RT.restoreTxt = JSON.stringify({ ...old, course, coins: 42 });
      if (what === '清空') act('resetGo', '<input id="reset-in" value="清空">');
      else act('bakGo');
      out.push([localStorage.getItem(k) === before && EchoGame.S.coins === 9876 && localStorage.getItem(k + '-bak3') === 'keep' &&
        localStorage.getItem(k + '-bakmeta') === meta && document.querySelector('#toasts').textContent.includes('手机里存不下备份，先导出存档或清一点空间再试'), what]);
    }
    return out;
  }, [key, old]);
  for (const [ok, what] of rows) check(ok, '2 ' + what + '失败保留原档、备份和提示');
  await p.goto(H.PAGE);
  await E(([k, bad]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(bad)); }, [key, bad]);
  await p.reload();
  check(await E(([k, bad]) => {
    const m = EchoGame.S.mon;
    return EchoGame.A.bakGet(k + '-bad') === JSON.stringify(bad) && m.team.join() === 'a' && m.box.length === 1 && m.v === 2;
  }, [key, bad]), '3 启动前另存原文，去掉空项、未知种类和无效队员，旧档继续迁移');
  check(await E(() => { const w = EchoGame.S.mon.away || []; return w.length === 0 || w.every(x => x.uid && x.sp); }), '3 收起来的都有编号和种类');
  // 新版存档放进旧版：不认识的那只先收着，认识了自己回箱子
  await E(k => { const s = EchoGame.S; s.mon.box.push({ uid: 'future1', sp: 'notyet-dragon', lv: 60, xp: 0 }); s.mon.away = [{ uid: 'back1', sp: 'bubbly', lv: 9, xp: 0 }]; localStorage.setItem(k, JSON.stringify(s)); }, key);
  await p.reload();
  check(await E(() => { const m = EchoGame.S.mon; return !m.box.some(x => x.uid === 'future1') && m.away.length === 1 && m.away[0].uid === 'future1' && m.away[0].lv === 60 && m.box.some(x => x.uid === 'back1' && x.lv === 9); }), '3 不认识的怪兽先收着不丢，认识了放回箱子');
  await E(k => {
    const s = EchoGame.S;
    s.mon.box = [null, MonsterGame.makeEgg('bubbly')]; s.mon.team = [null, s.mon.box[1].uid];
    localStorage.setItem(k, JSON.stringify(s));
  }, key);
  await p.reload();
  check(await E(() => EchoGame.S.mon.box.length === 1 && EchoGame.S.mon.box[0].egg && !!MonsterGame.homeHTML()), '3 清理后只剩蛋，家庭版也能打开');
  for (const course of ['es', 'ja', 'zh']) {
    const k = key + '@' + course, kid = WHO.save({ ...sv, course, mon: bad.mon }, 'kid');
    await E(([course, k, s, who]) => {
      localStorage.setItem('echo-course', course); localStorage.setItem(k, JSON.stringify(s));
      localStorage.setItem('echo-who', who);
    }, [course, k, kid, WHO.box('kid')]);
    await p.goto(H.PAGE + '?teach=1&look=old');
    if (await E(c => EchoGame.S?.course !== c, course)) await p.reload();
    await p.waitForFunction(c => window.EchoGame?.S?.course === c && window.EchoTeach?.E?.teach, course, { timeout: 15000 });
    check(await E(([k, s]) => EchoGame.S.mon.team.join() === 'a' && EchoGame.A.bakGet(k + '-bad') === JSON.stringify(s) &&
      EchoWho.phone() === 'kid' && !!localStorage.getItem('echo-island-v1-bad'), [k, kid]), '3 ' + course + ' 单独保留原档，孩子身份不变');
  }
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });
