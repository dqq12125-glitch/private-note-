// 回声岛 · 对战里一帧一帧地看：大招命中那一下刺不刺眼、挨打的那只看不看得清；倒下贴不贴地；升级的光在真的对战里看不看得见
// 真显卡的无头浏览器、真的游戏页、在原地打（新画风，1 号路，训练师对战），页面的时钟由这里接管：一帧一帧往前推，每一帧都截下来
// 用法：node tools/battle/glare.js [--mode ult|faint|lvup] [--types water,fire,spark,psychic,dragon,grass] [--view port,land] [--tag now] [--ms 1300] [--step 1] [--foe twigling] [--lead emberpup]
//   ult：我方大招打对手、对手大招打我（防守故意答错），从命中那一帧起截 --ms 毫秒（每 --step 帧一张，默认每一帧）
//   faint：中招打倒对手，从命中截到它化开不见（默认每 2 帧一张）
//   lvup：经验只差 1 点就升级，中招打倒对手，截到结算以后 3 秒（默认每 3 帧一张）
// 每一帧另记：挨打 / 倒下 / 升级的那只在画面上的框（CSS 像素）、它最低的一点离脚下的地多高（low，负的 = 陷进地里）。
// 图和 frames.json 在 tests/screenshots/battle/glare/<tag>/<view>-<属性>-<谁>/，算亮度用 python tools/battle/glare.py <tag>
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../look/lib.js');
const argv = process.argv.slice(2), opt = { mode: 'ult', types: 'water,fire,spark,psychic,dragon,grass', view: 'port,land', tag: 'now', ms: '', step: '', foe: 'twigling', lead: 'emberpup' };
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
const MODE = opt.mode, STEP = +opt.step || { ult: 1, faint: 2, lvup: 3 }[MODE] || 1, MS = +opt.ms || { ult: 1300, faint: 7000, lvup: 9000 }[MODE];
const OUT = path.join(L.ROOT, 'tests', 'screenshots', 'battle', 'glare', opt.tag);
const VP = { port: { width: 390, height: 844 }, land: { width: 844, height: 390 } }, FR = 1000 / 60;
// 页面里：拿到 game.js 交给 monsters.js 的那一包工具（换掉识别：说什么都算念对）
const HOOK = () => {
  let mg; Object.defineProperty(window, 'MonsterGame', { configurable: true, get() { return mg; }, set(x) { const o = x.init; x.init = a => { window.__E = a; return o(a); }; mg = x; } });
};
// 这只怪兽现在在画面上的框（整个页面的 CSS 像素）、最低的一点离脚下的地多高
const BOX = side => {
  const b = MonsterGame._b3(); if (!b || !b.kit) return null;
  const k = b.kit, mo = k.mon(side); if (!mo || !mo.root.visible) return null;
  // 打包的 three 里没有 Box3：自己按蒙皮以后的顶点算（每 3 个取 1 个，够准）
  const T3 = THREE, v = new T3.Vector3(), bx = { min: new T3.Vector3(1e9, 1e9, 1e9), max: new T3.Vector3(-1e9, -1e9, -1e9) };
  mo.root.updateMatrixWorld(true);
  mo.root.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry || !o.geometry.attributes.position || o.isInstancedMesh) return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += 3) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); bx.min.min(v); bx.max.max(v); } });
  if (bx.min.x > bx.max.x) return null;
  const cam = k.cam; cam.updateMatrixWorld();
  let x0 = 9, y0 = 9, x1 = -9, y1 = -9, behind = false;
  for (let i = 0; i < 8; i++) { v.set(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z).project(cam); if (v.z > 1) behind = true; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
  const r = k.renderer.domElement.getBoundingClientRect(), P = mo.root.position, g = k.stage && k.stage.y ? k.stage.y(P.x, P.z) : 0, f = n => Math.round(n * 1000) / 1000;
  return { x0: r.left + (x0 + 1) / 2 * r.width, x1: r.left + (x1 + 1) / 2 * r.width, y0: r.top + (1 - y1) / 2 * r.height, y1: r.top + (1 - y0) / 2 * r.height, behind, low: f(bx.min.y - g), root: f(P.y - g), h: f(bx.max.y - bx.min.y) };
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { s, base } = await L.serve(), br = await L.launch(), sum = [];
  const types = MODE === 'ult' ? opt.types.split(',') : [opt.types.split(',')[0]];
  for (const view of opt.view.split(',')) for (const ty of types) {
    const ctx = await br.newContext({ viewport: VP[view], deviceScaleFactor: 2 });
    await ctx.addInitScript(HOOK); await ctx.addInitScript(() => { window.__echoLive = true; window.__echoArena = true; });
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 300)); });
    try {
      // 时钟停住：之后只有 tick 推它才走（真的也等一小会儿，让下载、解码这些真的在做的事做完）
      await p.clock.install(); await p.clock.pauseAt(Date.now() + 1000);
      const tick = async (ms, real) => { await p.clock.runFor(ms); if (real) await p.waitForTimeout(real); };
      const until = async (fn, arg, maxMs) => { for (let t = 0; t < (maxMs || 30000); t += 100) { if (await p.evaluate(fn, arg).catch(() => false)) return true; await tick(100, 15); } return false; };
      await p.goto(base + '/tools/perf/blank.html');
      const sv = L.SAVE('high', { lead: opt.lead, run: true, badges: Object.fromEntries([...Array(13).keys()].map(i => [i, 1])) });
      Object.assign(sv.world, { map: 'r0', x: 6, y: 26, dir: 'up' });
      await p.evaluate(sv => localStorage.setItem('echo-island-v1', JSON.stringify(sv)), sv);
      await p.goto(base + '/index.html?look=new');
      if (!await until(() => !!document.querySelector('[data-act=wEnter]'), null, 60000)) throw new Error('首页没出来');
      await p.click('[data-act=wEnter]');
      if (!await until(() => { try { const d = EchoWorld._debug(); return d.R && d.M && d.R.info && d.R.info().render.frame > 2; } catch (e) { return false; } }, null, 60000)) throw new Error('大地图没出来');
      await p.evaluate(() => EchoWorld._debug().M.npcs.forEach(n => { n.sight = 0; }));
      for (let i = 0; i < 60; i++) await tick(100, 20);   // 地名横幅、提示收起来，模型下载好
      // 站到训练师跟前（训练师对战：对手的大招一定放得出来，不靠随机）
      await p.evaluate(() => {
        const d = EchoWorld._debug(), M = d.M, W = EchoMaps.WALK, n = M.npcs.find(q => q.role === 'trainer') || M.npcs[0];
        const q = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(o => W.includes((M.grid[n.y + o[1]] || '')[n.x + o[0]])) || [0, 1];
        d.PL.x = d.PL.fx = n.x + q[0]; d.PL.y = d.PL.fy = n.y + q[1]; d.PL.moving = false; d.FL.x = d.FL.fx = d.PL.x; d.FL.y = d.FL.fy = d.PL.y + 1;
        if (d.dlg && window.EchoWorld) { const a = document.querySelector('#w-dlg [data-act=wSkip]'); if (a) a.click(); }
      });
      for (let i = 0; i < 20; i++) await tick(100, 20);
      await p.evaluate(([ty, foeSp, mode]) => {
        const S = EchoGame.S, m = S.mon.box[0];
        m.lv = 60; m.xp = mode === 'lvup' ? 60 * 20 - 1 : 0; m.moves = [ty + ':0', ty + ':1', ty + ':2', 'normal:0']; S.mon.balls = 9; S.settings.gentle = false; S.settings.meet = false;
        __E.say = async () => { await new Promise(r => setTimeout(r, 900)); }; __E.aiDown = () => false; __E.speakMode = () => 'sr';
        __E.recognize = async () => { await new Promise(r => setTimeout(r, 200)); const k = MonsterGame._b().task; return { alts: [k.kind === 'ult' ? k.opts.find(x => x.c).t : k.target], ai: true, how: 'cloud' }; };
        const d = EchoWorld._debug(), f = MonsterGame.newMon(foeSp, 30), n = d.M.npcs.find(q => q.role === 'trainer') || d.M.npcs[0];
        f.moves = [ty + ':2']; window.__done = 0; m.hp = null;
        d.battle('trainer', { noWhiteout: true, foe: n, foes: [f], trainer: { name: 'Mia', img: EchoPeople.portrait(n.look), look: n.look }, after: r => { window.__done = r; } });
      }, [ty, opt.foe, MODE]);
      if (!await until(() => !!document.querySelector('#b-panel [data-act=bMove]'), null, 40000)) throw new Error('没等到选招');
      const live = await p.evaluate(() => document.body.classList.contains('battle-live'));
      for (let i = 0; i < 8; i++) await tick(100, 20);
      // 打不死、对手的大招一定轮得到；我方的血改成很多（对手的大招不会把我打倒，看的是平常挨打的那一下）
      const tough = () => p.evaluate(mode => {
        const B = MonsterGame._b(), m = EchoGame.S.mon.box[0]; if (!B) return;
        B.foeHp = mode === 'ult' ? 99999 : MonsterGame.stats(B.foes[0]).hp; B.hp[m.uid] = 99999; m.st = null; B.foes[0].st = null; B.conf = { me: 0, foe: 0 }; B.energy = 3; B.fen = 5; B.usedQ = new Set();
        B.stg.me = { atk: -2, def: 3, spd: 6 }; B.stg.foe = { atk: -1, def: 3, spd: -6 };
      }, MODE);
      await tough();
      const mv = () => p.evaluate(() => { const b = MonsterGame._b3(), q = b && b.fxStats().move; return q ? { side: q.side, tier: q.tier, imp: q.impact, t0: q.t0 } : null; });
      // 从现在起一帧一帧截 ms 毫秒（每 STEP 帧一张），stop(帧的信息) 返回 true 就提前停
      const grab = async (name, side, ms, stop) => {
        const dir = path.join(OUT, [view, ty, name].join('-')); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
        const frames = [], n = Math.ceil(ms / FR);
        for (let i = 0; i < n; i++) {
          if (i) await tick(FR);
          if (i % STEP) continue;
          const box = await p.evaluate(BOX, side).catch(e => { if (!grab.warned) { grab.warned = 1; console.log('  框算不出来', String(e.message).slice(0, 200)); } return null; }), extra = await p.evaluate(() => ({ res: !!document.querySelector('#b-panel .b-result'), away: document.querySelector('#battle').classList.contains('b-away') })).catch(() => ({}));
          const f = 'f' + String(i).padStart(4, '0') + '.jpg';
          fs.writeFileSync(path.join(dir, f), await p.screenshot({ type: 'jpeg', quality: 90, scale: 'css' }));
          frames.push(Object.assign({ f, i, t: Math.round(i * FR), box }, extra));
          if (stop && stop(frames[frames.length - 1], frames)) break;
        }
        fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify({ view, type: ty, name, side, mode: MODE, live, vp: VP[view], frames }, null, 0));
        sum.push({ view, type: ty, name, n: frames.length }); console.log('  ', view, ty, name, frames.length + ' 帧');
        return frames;
      };
      // 等这一方的这一招打中（imp > 0），最多 ms 毫秒
      const waitHit = async (side, tier, ms, t0) => { for (let t = 0; t < ms; t += FR) { await tick(FR); const q = await mv(); if (q && q.side === side && q.tier === tier && q.imp > 0 && q.t0 !== t0) return q; } return null; };
      // 平常的样子（选招的时候）当参照：挨打的那只本来有多亮
      await grab('idle-foe', 'foe', FR); await grab('idle-me', 'me', FR);
      // 点话筒（识别已经换成「说什么都算念对」）；面板换过来要一会儿
      const mic = async () => { if (!await until(() => !!document.querySelector('#b-mic'), null, 8000)) { console.log('  面板：', (await p.evaluate(() => document.querySelector('#b-panel').innerHTML.slice(0, 600)))); throw new Error('没有话筒'); } await tick(350, 30); await p.evaluate(() => document.querySelector('#b-mic').click()); };
      // 选招的按钮是能量没满时画的（大招那颗还是 disabled），能量在 tough 里才补满：先解开再点
      const click = async (sel, i) => p.evaluate(([sel, i]) => { const L = document.querySelectorAll(sel); if (L[i]) { L[i].disabled = false; L[i].click(); } return L.length; }, [sel, i]);
      if (MODE === 'ult') {
        await click('#b-panel [data-act=bMove]', 2); await mic();
        const h1 = await waitHit('me', 2, 12000);
        if (h1) await grab('hit-foe', 'foe', MS); else console.log('  ✗ 我方大招没等到命中', view, ty);
        // 对手的回合：防守故意答错，完整挨一下大招
        if (!await until(() => !!document.querySelector('#b-panel [data-act=bDef]'), null, 20000)) throw new Error('没等到防守');
        const q0 = await mv();
        for (let i = 0; i < 6; i++) await tick(100, 20);
        await p.evaluate(() => { const B = MonsterGame._b(), L = document.querySelectorAll('#b-panel [data-act=bDef]'); L[B.def.opts.findIndex(o => !o.c)].click(); });
        const h2 = await waitHit('foe', 2, 14000, q0 && q0.t0);
        if (h2) await grab('hit-me', 'me', MS); else console.log('  ✗ 对手大招没等到命中', view, ty);
      } else {
        // 中招把对手打倒：faint 截到它化开不见；lvup 截到结算以后 3 秒
        await p.evaluate(() => { MonsterGame._b().foeHp = 1; });
        await click('#b-panel [data-act=bMove]', 1); await mic();
        const h = await waitHit('me', 1, 12000);
        if (!h) throw new Error('没等到命中');
        let resAt = -1;
        if (MODE === 'faint') await grab('faint-foe', 'foe', MS, (f, all) => !f.box && all.length > 4 && all.slice(-4).every(x => !x.box));
        else await grab('lvup-me', 'me', MS, (f, all) => { if (f.res && resAt < 0) resAt = f.t; return resAt >= 0 && f.t - resAt > 3000; });
      }
      if (errs.length) console.log('  页面出错', errs.slice(0, 4));
    } catch (e) { console.log('  ✗', view, ty, String(e && e.message || e).slice(0, 300)); }
    await ctx.close().catch(() => {});
  }
  await br.close(); s.close();
  console.log(JSON.stringify(sum)); console.log('→ ' + OUT);
})().catch(e => { console.error(e); process.exit(1); });
