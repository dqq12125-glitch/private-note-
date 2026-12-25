// 暖泉岛从头走到尾：传闻 → 小白船 → 石鼓 → 试炼 → 三道盾 → 三声呼唤 → 收服。开口说（假的识别，走真的那条听的路）：2D、大地图三档；老存档（玩了很久、什么都有的人）
// 运行：node tests/legend-whole.test.js [--part 1,2,3] [--gpu]    LEGEND_PICS=目录 截图
const fs = require('fs'), path = require('path'), K = require('./legend-kit'), F = require('./legend-battle-kit'), PICS = process.env.LEGEND_PICS || '', av = process.argv, pi = av.indexOf('--part'), only = pi > 0 ? av[pi + 1].split(',').map(Number) : null;
let fails = 0; const ok = (c, m, x) => { if (!c) fails++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x).slice(0, 700))); return !!c; };
// 老玩家：八枚徽章、二十几只怪兽、有昵称、收过老神兽、自己的词；没有 leg2、没有 trial
const OLD = sv => { const id = ['emberpup', 'echodrake', 'rockgiant', 'mindra']; sv.mon.box = Array.from({ length: 22 }, (_, i) => ({ uid: 'm' + (i + 1), sp: id[i % 4], lv: 30 + i % 9, xp: 5, shiny: i === 3, nick: i ? undefined : 'Biscuit' })); sv.mon.team = ['m1', 'm2', 'm3']; sv.mon.dex = Object.assign({}, sv.mon.dex, { echodrake: 'caught', rockgiant: 'caught', mindra: 'caught', emberpup: 'caught' }); sv.mon.balls = 7; sv.mon.caught = 21; sv.world.flags = Object.assign({}, sv.world.flags, { ch3: true }); };
(async () => {
  const w = await K.start({ gpu: av.includes('--gpu') });
  const part = async (n, name, o, sp, after) => {
    if (only && !only.includes(n)) return; console.log('--- ' + n + ' ' + name); let t = null; const key = 'whole' + n;
    try { t = await w.open(Object.assign({ bank: false, map: 't2', x: 29, y: 10, extra: F.team(F.BIG) }, o)); const was = await t.E(() => { const S = EchoWorld._debug().E.S; return { box: JSON.stringify(S.mon.box.map(m => [m.uid, m.sp, m.nick, !!m.shiny])), badges: JSON.stringify(S.mon.badges), balls: S.mon.balls, dex: Object.assign({}, S.mon.dex), leg: !!S.world.leg2, trial: !!(S.trial && S.trial.mon && Object.keys(S.trial.mon).length) }; }); await F.setup(t, sp); const pic = async m => { if (PICS) { fs.mkdirSync(PICS, { recursive: true }); await t.W(o.gfx === '2d' ? 350 : 900); await t.shot(path.join(PICS, key + '-' + m + '.png')).catch(() => 0); } };
      await F.whole(t, 'speak', (m, c, x) => ok(c, m, x), pic); if (after) await after(t, was); } catch (e) { ok(false, name + '：' + e.message.split('\n')[0]); if (t && PICS) await t.shot(PICS + '/' + key + '-error.png').catch(() => 0); }
    if (t) { ok(!t.errs.length, '没有报错', t.errs.slice(0, 3)); await t.done(); }
  };
  await part(1, '2D 的画面，开口说', { gfx: '2d' });
  await part(2, '大地图（高），原地打，开口说', { gfx: 'high', url: '&live=1' }, 5);
  await part(3, '老存档：没有 leg2、没有 trial', { gfx: '2d', badges: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1, h: 1 }, extra: OLD }, 12, async (t, was) => {
    ok(!was.trial, '来的时候没和它说过话'); const now = await t.E(() => { const S = EchoWorld._debug().E.S; return { box: JSON.stringify(S.mon.box.filter(m => m.sp !== 'springlion').map(m => [m.uid, m.sp, m.nick, !!m.shiny])), badges: JSON.stringify(S.mon.badges), balls: S.mon.balls, dex: S.mon.dex }; });
    ok(now.box === was.box && now.badges === was.badges && now.balls === was.balls && Object.keys(was.dex).every(k => now.dex[k] === was.dex[k]), '原来的怪兽、昵称、徽章、球、手册一样没少');
    await t.E(() => { EchoWorld._debug().E.save(); EchoGame.flush && EchoGame.flush(); }); await t.p.reload({ waitUntil: 'domcontentloaded' }); await t.p.waitForFunction(() => window.EchoTeach && EchoTeach.E && EchoTeach.E.play, null, { timeout: 120000 }); ok(await t.E(() => { const S = EchoTeach.E.S; return S.mon.dex.springlion === 'caught' && !!S.trial.mon.springlion.got && S.world.v === 3; }), '关掉再开：都记得');
  });
  // 别的三门课：题库核对过（ok）的才开岛，开了就走一遍
  for (const [i, l] of ['es', 'ja', 'zh'].entries()) { require('../teach/trial/' + l + '.js'); if (!(globalThis.ECHO_TRIAL[l].ok || {})[1]) { if (!only || only.includes(4 + i)) console.log('--- ' + (4 + i) + ' ' + l + '：题库还没核对过，岛不开，跳过'); continue; } await part(4 + i, '在学 ' + l, { gfx: '2d', course: l, ui: l === 'zh' ? 'en' : 'zh' }, 12); }
  await w.stop(); console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
