// 发烫、卡顿的那几道保险（2026-12 性能：对战有点卡、iPhone 16 Pro 玩久了发烫）：
//   ① 精美档最多按 2 倍像素画（3 倍屏的 iPhone 以前按 3 倍画，满屏的几遍多 2.25 倍像素）；
//   ② 对战里等着出招（怪兽只在呼吸、东张西望）时每秒 30 帧、影子图隔一帧才重画；
//   ③ 手机烫了（原生说 thermalState 到 serious / critical）、开着低电量模式、连着玩了 15 分钟：自动画质主动降一档，只管这一次，不存进设置。
// 运行：node tests/perf.test.js（无头浏览器用软件渲染）。真手机上发不发烫、降多少度这里量不了，量法见 C:/Claude/handoff/perf 的报告
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const FN = require('./fake-native');
const ROOT = path.join(__dirname, '..');
const PAGE = 'file://' + path.join(ROOT, 'index.html');
const opts = { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] };
if (process.env.CHROMIUM_PATH) opts.executablePath = process.env.CHROMIUM_PATH;
let fails = 0;
const check = (ok, what, info) => { console.log((ok ? '✓ ' : '✗ ') + what + (info !== undefined && !ok ? ' ' + JSON.stringify(info) : '')); if (!ok) fails++; return ok; };
const SAVE = settings => JSON.stringify({
  seenIntro: true, settings: Object.assign({ tts: 'online', mode: 'self', sfx: false, music: 'off', gate: false }, settings), player: { gender: 'girl', name: 'Amy' },
  mon: { v: 2, box: [{ uid: 'm1', sp: 'emberpup', lv: 5, xp: 0 }], team: ['m1'], dex: { emberpup: 'caught' } },
  world: { v: 2, started: true, map: 't0', x: 8, y: 22, dir: 'up', flags: Object.assign({ 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1 }, Object.fromEntries([...Array(13).keys()].map(i => ['s:ch' + i, 1]))) },
});
const W = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  // ---------- ① 精美档最多 2 倍像素（源码 + 3 倍屏上真开一次） ----------
  for (const f of ['world3d-open.js', 'world3d-in.js']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8'), m = src.match(/high: \{ dpr: ([\d.]+)/);
    check(m && +m[1] <= 2, f + '：精美档的像素比上限不超过 2（' + (m && m[1]) + '）');
  }
  const b = await chromium.launch(opts);
  const errs = [];
  // o：{ dsf 屏幕几倍, settings, native（假原生桥的设置，有就装上）, look }
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: o.dsf || 1 });
    if (o.native) await ctx.addInitScript(FN.install, o.native);
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);   // 软件渲染、机器忙的时候载入页面要十几秒
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE + (o.look ? '?look=' + o.look : ''));
    await p.evaluate(s => localStorage.setItem('echo-island-v1', s), SAVE(o.settings));
    await p.reload(); await p.waitForTimeout(400);
    // 软件渲染建新画风的大地图要好几秒：点了不等它（click 会一直等到点完的那段程序跑完），回头再等渲染器
    await p.evaluate(() => setTimeout(() => document.querySelector('[data-act=wEnter]').click(), 0));
    for (let i = 0; i < 300 && !(await p.evaluate(() => !!(window.EchoWorld && EchoWorld._debug().R && EchoWorld._debug().R.kind)).catch(() => false)); i++) await p.waitForTimeout(200);
    return { ctx, p, E: (f, a) => p.evaluate(f, a) };
  }
  const closeDlg = async p => { for (let i = 0; i < 40 && await p.evaluate(() => !!EchoWorld._debug().dlg); i++) { if (await p.$('#w-dlg [data-act=wSkip]')) await p.click('#w-dlg [data-act=wSkip]').catch(() => {}); else if (await p.$('#w-dlg [data-act=wPick]')) await p.click('#w-dlg [data-act=wPick]').catch(() => {}); else await p.evaluate(() => { const a = document.querySelector('#world [data-act=wA].ba'); if (a) a.click(); }).catch(() => {}); await p.waitForTimeout(200); } };
  const savedAuto = E => E(() => JSON.parse(localStorage.getItem('echo-island-v1')).settings.gfxAuto || null);

  {
    const { ctx, p, E } = await open({ dsf: 3, look: 'new', settings: { gfx: 'high' } });
    await p.waitForTimeout(1500);
    const a = await E(() => { const R = EchoWorld._debug().R, c = document.querySelector('#w-view canvas.w-canvas'); return { look: R.look, tier: R.tier, dpr: c ? c.width / c.clientWidth : 0, dev: devicePixelRatio }; });
    check(a.dev === 3 && a.look === 'new' && a.tier === 'high' && a.dpr > 1.9 && a.dpr <= 2.01, '3 倍屏、新画风、精美档：画布按 2 倍像素画', a);
    await ctx.close();
  }

  // ---------- ② 对战里等着出招：每秒 30 帧、影子隔一帧画一次 ----------
  {
    const { ctx, p, E } = await open({ settings: { gfx: 'mid' } });
    await closeDlg(p);
    await E(() => { EchoWorld.stop(); MonsterGame.battle('wild', 0, { onEnd() {}, hab: 'grass' }); });
    for (let i = 0; i < 160 && !(await p.$('#b-panel [data-act=bMove]')); i++) await p.waitForTimeout(150);
    check(!!(await p.$('#b-panel [data-act=bMove]')), '对战开起来了，招式菜单出来了');
    // 出场的动作、特效、预热都停下来以后量 4 秒（软件渲染一秒只画得了几帧）
    let s0 = null, s = null;
    for (let i = 0; i < 60; i++) { await p.waitForTimeout(300); s = await E(() => MonsterGame._b3().fxStats()); if (s.pace === 30 && !s.anim && !s.parts && !s.warm) { s0 = s; break; } }
    check(!!s0, '等着出招的时候：按每秒 30 帧画（没有动作、粒子在跑）', s);
    if (s0) {
      await p.waitForTimeout(4000);
      const s1 = await E(() => MonsterGame._b3().fxStats()), drawn = s1.drawn - s0.drawn, sh = s1.shadows - s0.shadows;
      check(drawn > 5 && sh > 0 && sh <= drawn * .75, '等着出招的时候：影子图隔一帧才重画（4 秒里画了 ' + drawn + ' 帧，影子 ' + sh + ' 次；小跳的时候每帧都画）', { drawn, sh });
    }
    await ctx.close();
  }

  // ---------- ③ 主动降一档：只管这一次，不存 ----------
  // 原生一打开就说「烫了」：进大地图就降一档（这里从标准降到省电：软件渲染建精美档太慢；精美 → 标准是同一段逻辑）；存着的还是原来那档
  {
    const { ctx, p, E } = await open({ look: 'new', settings: { gfx: 'auto', gfxAuto: 'mid' }, native: { platform: 'ios', thermal: 'serious' } });
    await closeDlg(p);
    let a = null;
    for (let i = 0; i < 30; i++) { await p.waitForTimeout(200); a = await E(() => { const d = EchoWorld._debug(); return { n: d.heat.n, why: d.heat.why, tier: d.R.tier, gfx: EchoWorld.gfxTier() }; }); if (a.n) break; }
    check(a && a.n === 1 && a.why === 'hot' && a.tier === 'low' && a.gfx === 'low', '原生说手机烫了（serious）：标准 → 省电', a);
    check(await savedAuto(E) === 'mid', '主动降的这一档不存进设置（下次打开还从标准开始）', await savedAuto(E));
    await ctx.close();
  }
  // 玩着玩着变烫了（事件 echo-power）、开了低电量模式、连着玩了 15 分钟
  for (const [tag, act, why] of [
    ['事件 echo-power：变成 critical', () => window.__fakeNative.power('critical'), 'hot'],
    ['开了低电量模式（echo-power 的 lowPower）', () => window.__fakeNative.power(null, true), 'lowPower'],
    ['连着玩了 15 分钟', () => { EchoWorld._debug().heat.play0 -= 15 * 60000 + 1000; }, 'long'],
  ]) {
    const { ctx, p, E } = await open({ look: 'new', settings: { gfx: 'auto', gfxAuto: 'mid' }, native: { platform: 'ios' } });
    await closeDlg(p);
    await p.waitForTimeout(600);
    const before = await E(() => ({ n: EchoWorld._debug().heat.n, tier: EchoWorld._debug().R.tier }));
    check(before.n === 0, tag + '：之前没降', before);
    await E(act);
    let a = null;
    for (let i = 0; i < 60; i++) { await p.waitForTimeout(200); a = await E(() => { const d = EchoWorld._debug(); return { n: d.heat.n, why: d.heat.why, tier: d.R.tier, saved: JSON.parse(localStorage.getItem('echo-island-v1')).settings.gfxAuto }; }); if (a.n) break; }
    const down = { high: 'mid', mid: 'low' }[a.saved];   // 软件渲染慢，量帧率的那一套可能先把存着的降到了省电：那样主动降就不再往下（不主动换 2D）
    check(a.saved === 'low' ? a.n === 0 && a.tier === 'low' : a.n === 1 && a.why === why && a.tier === down, tag + '：主动降一档（' + a.saved + ' → ' + a.tier + '），不存', a);
    await ctx.close();
  }
  // 手动选了画质的不管（只动「自动」）
  {
    const { ctx, p, E } = await open({ look: 'new', settings: { gfx: 'mid' }, native: { platform: 'ios', thermal: 'critical' } });
    await closeDlg(p);
    await p.waitForTimeout(1500);
    const a = await E(() => ({ n: EchoWorld._debug().heat.n, tier: EchoWorld._debug().R.tier }));
    check(a.n === 0 && a.tier === 'mid', '自己在设置里选了标准：烫了也不动', a);
    await ctx.close();
  }
  check(!errs.length, '没有报错', errs.slice(0, 5));
  await b.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没通过' : '\n全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
