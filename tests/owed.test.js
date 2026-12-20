// 半路退出不卡死（2026-12-20，测试员卡在涂鸦森林：两个团员都打赢了，念咒语那一页没念完就退出，团员不再出来、水晶也没还，守卫永远不让路）：
//   A 真的走一遍：打赢第二个团员 → 念咒语那一页点 ✕ 回首页 → 再进来接着念 → 水晶亮了；接着再退一次也一样
//   B 打赢的旗标在 restoreCrystal 前面写的四座岛（1、7、9、10）：只有「赢了」的旗标，从本岛、别的岛进来，都先把水晶补完，再演那张地图自己的剧情
//   C 没赢完的、已经有徽章的老存档、章节做完了的：不补
// 运行：node tests/owed.test.js（约 2 分钟）
const H = require('./helpers');
(async () => {
  const t = await H.open({ audit: false }), { p, W, check } = t;
  const has = async k => !!(await t.flags())['s:' + k];
  const say = async () => { for (let i = 0; i < 40; i++) { const g = await t.page(); if (g && g.kind === 'speak') return g.target; if (!g && !(await t.dbg()).busy) return ''; await t.A(); } return ''; };
  const balls = () => p.evaluate(() => EchoGame.S.mon.bag.superball || 0);
  const again = async () => { await p.click('[data-act=wEnter]'); await W(900); };

  // ---------- A ----------
  await t.save({ map: 'f1', x: 15, y: 6, badges: { 0: 1 }, flags: { z1intro: 1, z1chase: 1, z1kai: 1, z1h0: 1 } });
  check((await t.npcs()).some(n => n.id === 'wh1') && !(await t.npcs()).some(n => n.id === 'wh0'), '涂鸦森林：赢过的那个不在，没赢的还在');
  await t.talkTo(n => n.id === 'wh1');
  for (let i = 0; i < 60 && !(await has('z1h1')); i++) { if (await p.isVisible('#battle')) await t.fight(); else if (!(await t.modal())) { if ((await t.dbg()).dlg) await t.A(); else await W(150); } }
  const spell = await say();
  check(/Colors, come back/.test(spell) && await has('z1h1') && !await has('ch1'), '第二个也赢了，停在念咒语那一页：' + spell);
  for (let k = 1; k <= 2; k++) {
    await p.evaluate(() => document.querySelector('#world [data-act=wExit]').click()); await W(700);
    await again();
    const s = await say();
    check(s === spell, '第 ' + k + ' 次点 ✕ 回首页再进来：接着念咒语（' + (s || '什么都没有') + '）');
  }
  await t.idle();
  check(await has('ch1') && await balls() === 3, '念完：水晶亮了，金色的球给了 3 个（只给一次）', await balls());
  await t.go('t1', 'from:f1');
  check(!await p.evaluate(() => [...document.querySelectorAll('#w-view canvas')].some(c => /grayscale/.test(c.style.filter))), '回到镇上，颜色回来了');
  check((await p.evaluate(() => EchoWorld.objective().key)) !== '1.hush', '「现在要做」不再叫人去打嘘声团');

  // ---------- B ----------
  const done = z => Object.fromEntries(Array.from({ length: z }, (_, i) => ['ch' + i, 1])), bd = z => Object.fromEntries(Array.from({ length: z }, (_, i) => [i, 1]));
  const CASES = [
    [1, { z1intro: 1, z1chase: 1, z1kai: 1, z1h0: 1, z1h1: 1 }, ['f1', 't1', 't0', 'i1C']],
    [7, { c7intro: 1, c7cal_granny: 1, c7cal_amy: 1, c7cal_baker7: 1, c7rumble: 1 }, ['i7A', 't7', 't6']],
    [9, { a9in: 1, a9r1: 1, a9r2: 1, a9r3: 1, a9spyq: 1, a9spy: 1, rival3: 1 }, ['t9', 'i9C']],
    [10, { a10mom: 1, rival3: 1, rival4: 1, a10h1: 1, a10h2: 1 }, ['t10', 't9']],
  ];
  for (const [z, fl, maps] of CASES) for (const map of maps) {
    await t.save({ map, badges: bd(z), flags: Object.assign(done(z), fl) });
    const s = await say();
    await t.idle(260);
    const st = await t.dbg();
    check(s && await has('ch' + z) && !st.busy && !st.dlg, '第 ' + z + ' 座岛，从 ' + map + ' 进来：补完水晶（' + (s || '没有念咒语') + '）');
    if (map === 'i7A') check(await has('rival3'), '蛋糕房子：补完以后派对接着开（第 3 次和对手对战）');
  }

  // 第 9 座岛中段：三个不守规矩的人都处理完、警官的话没听完就退出 → 再进城警官再呼叫一遍，间谍出来
  await t.save({ map: 't9', badges: bd(9), flags: Object.assign(done(9), { a9in: 1, a9r1: 1, a9r2: 1, a9r3: 1, rival3: 1 }) });
  check((await t.dbg()).dlg, '规则城：警官再呼叫一遍');
  await t.idle();
  check(await has('a9spyq') && (await t.npcs()).filter(n => /^sp\d$/.test(n.id)).length === 4, '规则城：喷泉边四个游客都出来了');

  // ---------- C ----------
  const quiet = async (what, o, ch) => { await t.save(o); const s = await say(); check(!/come back|party|rules|fit/i.test(s) && await has(ch) === !!o.flags[ch], what + (s ? '：' + s : '')); await t.idle(); };
  await quiet('只赢了一个：不补', { map: 't1', badges: bd(1), flags: { z1intro: 1, z1chase: 1, z1kai: 1, z1h0: 1 } }, 'ch1');
  await quiet('章节做完了：不再补', { map: 'f1', badges: bd(1), flags: { z1intro: 1, z1chase: 1, z1kai: 1, z1h0: 1, z1h1: 1, ch1: 1 } }, 'ch1');
  await t.save({ map: 't0', badges: bd(2), flags: { z1h0: 1, z1h1: 1 } });
  check(!await say(), '早就有这座岛徽章的老存档：不补');
  await t.done();
})().catch(e => { console.error(e); process.exit(1); });
