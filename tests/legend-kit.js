// 神兽岛测试共用：开着新教学进大地图、塞一份小题库（试炼的正式题库装好以前，岛在真人那里只是一团雾）
// const K = require('./legend-kit'); const w = await K.start({ gpu }); const t = await w.open({ gfx, badges, leg2, course, bank, vp }); … await w.stop();
const L = require('../tools/look/lib'), WHO = require('./who-kit.js');
// 只有传闻和「第 1 级备好了」：够开岛、够说传闻，一道题也没有
const RUMOUR = { en: 'Look! A big red lion rock. Hot water comes out!', es: '¡Mira! Una roca de león, grande y roja. ¡Sale agua caliente!', ja: '見て！赤くて大きいライオンの岩。熱いお湯が出ます！', zh: '你看！一块红色的大狮子石头，热水从嘴里流出来！' };
const BANK = l => ({ v: 1, ok: { 1: true }, mon: { springlion: { rumour: [{ t: RUMOUR[l] || RUMOUR.en, m: 'rumour' }] } } });
const B3 = { a: 1, b: 1, c: 1 };

async function start(o) {
  const { s, base } = await L.serve(), br = await L.launch({ gpu: !!(o && o.gpu) });
  // q：{ gfx 'high'|'mid'|'low'|'2d', badges, leg2, trial, course 'en', ui 'zh', bank false = 用真的题库、'none' = 没有题库, teach false = 老的家庭版, vp, dsf, map, x, y, url, who = 谁在用（不写就是成年人）}
  async function open(q) {
    q = q || {}; const course = q.course || 'en', gfx = q.gfx || 'high';
    const ctx = await br.newContext({ viewport: q.vp || { width: 420, height: 860 }, deviceScaleFactor: q.dsf || 1 }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(60000); await p.addInitScript(() => { window.__echoLegendTest = true; });   // 岛的 3D 建坏了要报出来，不要悄悄退回去
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 300), String(e.stack || '').split('\n')[1] || ''); });
    let nc = 0; p.on('console', m => { if (/shader|GL_|WebGL: /i.test(m.text()) && !/useProgram|swiftshader|fallback|GPU stall/i.test(m.text()) && nc++ < 6) { errs.push(m.text().slice(0, 600)); console.log('  [gl]', m.text().slice(0, 900)); } });
    const sv = L.SAVE(gfx, { badges: q.badges || B3 }); sv.settings.ui = q.ui || 'zh';
    sv.world.map = q.map || 't0'; sv.world.x = q.x == null ? 14 : q.x; sv.world.y = q.y == null ? 9 : q.y; if (q.leg2) sv.world.leg2 = q.leg2; if (q.trial) sv.trial = q.trial; sv.world.visited = { 0: 1, 1: 1, 2: 1 };
    const on = q.teach !== false; if (on) sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} };
    if (q.extra) q.extra(sv); WHO.save(sv, q.who || 'adult'); await WHO.seed(p, q.who || 'adult');
    if (q.who === 'kid' || q.who === 'small') await p.addInitScript(() => { const R = Date, d = new R(); d.setHours(12, 0, 0, 0); const off = d - R.now(); window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } }; });   // 晚上孩子进不了大地图：当成中午
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([x, c, on]) => { localStorage.setItem('echo-island-v1' + (c === 'en' ? '' : '@' + c), JSON.stringify(x)); localStorage.setItem('echo-teach', on ? 'on' : 'off'); if (c !== 'en') localStorage.setItem('echo-course', c); else localStorage.removeItem('echo-course'); }, [sv, course, on]);
    await p.goto(base + '/index.html?look=new' + (on ? '&teach=1' : '') + (q.url || ''), { waitUntil: 'domcontentloaded', timeout: 300000 });
    if (on) await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.play && window.EchoLegend, null, { timeout: 300000 });
    else await p.waitForSelector('[data-act=wEnter]', { timeout: 60000 });
    if (on && q.bank === 'none') await p.evaluate(() => { EchoLegend.T.bank = () => null; });
    else if (on && q.bank !== false) await p.evaluate(([b]) => { EchoLegend.T.bank = () => b; EchoLegend.T.mean = m => (m === 'rumour' ? '看！一块红色的大狮头石，热水从它嘴里流出来！' : ''); }, [BANK(course)]);
    await p.evaluate(() => { if (window.EchoTeach && EchoTeach.on) EchoTeach.E.play(); else document.querySelector('[data-act=wEnter]').click(); });
    await p.waitForFunction(() => { try { const d = EchoWorld._debug(); return d.R && d.M && (d.R.kind === '2d' || (d.R.info && d.R.info().render.frame > 1)); } catch (e) { return false; } }, null, { timeout: 300000 });
    const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
    const t = {
      ctx, p, errs, W, E, course,
      at: () => E(() => { const d = EchoWorld._debug(); return { map: d.M.id, x: d.PL.x, y: d.PL.y, dir: d.PL.dir, dlg: !!d.dlg, busy: !!d.busy, kind: d.R.kind }; }),
      leg: () => E(() => { const s = EchoWorld._debug().E.S.world.leg2; return s ? JSON.parse(JSON.stringify(s)) : null; }),
      until: (f, a, ms) => p.waitForFunction(f, a, { timeout: ms || 40000, polling: 80 }).then(() => true, () => false),
      free: ms => t.until(() => { const d = EchoWorld._debug(); return !d.busy && !d.dlg; }, null, ms),
      dlg: ms => t.until(() => !!EchoWorld._debug().dlg, null, ms || 15000),
      page: () => E(() => { const d = EchoWorld._debug().dlg, g = d && d.pages[d.i]; return g ? { who: g.who, en: g.en, ui: g.ui, kind: g.kind, opts: g.opts ? g.opts.length : 0 } : null; }),
      // 不等走到底：换图、站好、关掉路上弹出来的话
      async go(id, x, y, dir) { await E(([id, h]) => { EchoWorld._debug().goMap(id, h); }, [id, { x, y, dir: dir || 'up' }]); await t.until(id => { const d = EchoWorld._debug(); return d.M.id === id && !d.busy; }, id); await t.close(); await t.tp(x, y, dir); },
      tp: (x, y, dir) => E(([x, y, dir]) => { const d = EchoWorld._debug(); d.PL.x = d.PL.fx = x; d.PL.y = d.PL.fy = y; if (dir) d.PL.dir = dir; d.PL.moving = false; d.FL.x = d.FL.fx = x; d.FL.y = d.FL.fy = y; }, [x, y, dir]),
      A: () => E(() => { const b = document.querySelector('#world [data-act="wA"]'); b.click(); }),
      pick: i => E(i => { document.querySelectorAll('#w-dlg [data-act=wPick]')[i].click(); }, i),
      async close() { for (let i = 0; i < 60 && (await t.at()).dlg; i++) { if (await E(() => { const q = document.querySelectorAll('#w-dlg [data-act=wPick]'); if (q.length) { q[q.length - 1].click(); return true; } return false; })) { await W(200); continue; } if (await E(() => { const q = document.querySelector('#w-dlg #w-skip'); if (q) q.click(); return !!q; })) { await W(200); continue; } await t.A(); await W(120); } },
      shot: f => p.screenshot({ path: f, timeout: 90000 }),
      info: () => E(() => { const r = EchoWorld._debug().R; if (!r.info) return null; const i = r.info(); return { calls: i.render.calls, tris: i.render.triangles }; }),
      done: () => ctx.close(),
    };
    await W(300); await t.close(); await t.free();
    return t;
  }
  return { base, br, open, stop: async () => { await br.close(); s.close(); } };
}
module.exports = { start, BANK, RUMOUR, B3 };
