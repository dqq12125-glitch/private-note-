// 回声岛 · 战斗里训练师的动作特写（人物重建用的检查工具，不进游戏）
// 用法：node tools/people4/poses.js [输出目录] [boy|girl]
//   草地 r0 和水上 s9 各打一场野外对战，竖屏、横屏，镜头放到主人侧前方，
//   拍扔回声球（throw）、欢呼（cheer，侧前方一张、正面一张 cheerfront）、下令（command）。
//   文件名：<男女>-<地方>-<port|land>-<动作>-<毫秒>.jpg
const path = require('path'), fs = require('fs');
const L = require(path.join(__dirname, '..', 'look', 'lib.js'));
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'tests', 'screenshots', 'people4', 'poses')); fs.mkdirSync(OUT, { recursive: true });
const gender = process.argv[3] || 'boy';
const VP = { port: { width: 402, height: 874 }, land: { width: 874, height: 402 } };
// 接住 MonsterGame.init 的参数（__E）和战斗核心交给特效的 kit（__kit：cue、camTo、center 都在里面）
const HOOK = () => {
  let mg; Object.defineProperty(window, 'MonsterGame', { configurable: true, get() { return mg; }, set(x) { const o = x.init; x.init = a => { window.__E = a; return o(a); }; mg = x; } });
  const iv = setInterval(() => { if (window.BattleFX && typeof BattleFX.tools === 'function' && !BattleFX.tools.__w) { const o = BattleFX.tools; BattleFX.tools = k => { window.__kit = k; return o(k); }; BattleFX.tools.__w = 1; clearInterval(iv); } }, 20);
};
(async () => {
  const { s, base } = await (process.env.ECHO_SWAP ? require('./srv').serve() : L.serve()), br = await L.launch();
  for (const [name, map, x0, y0, dir, lead, ty, foeSp, surf] of [['grass', 'r0', 6, 26, 'up', 'emberpup', 'fire', 'twigling', false], ['water', 's9', 0, 0, 'right', 'tidalfin', 'water', 'bubbly', true]]) for (const v of ['port', 'land']) {
    const wrap = { newContext: async q => { const c = await br.newContext(q); await c.addInitScript(HOOK); await c.addInitScript(() => { window.__echoLive = true; window.__echoArena = true; }); return c; } };
    const t = await L.open(wrap, base, { look: 'new', gfx: 'high', vp: VP[v], dsf: 2, save: { lead, gender, run: true, badges: Object.fromEntries([...Array(13).keys()].map(i => [i, 1])) } }), p = t.p;
    try {
      await p.evaluate(ty => { const S = EchoGame.S, m = S.mon.box[0]; m.lv = 40; m.moves = [ty + ':0', ty + ':1', ty + ':2', 'normal:0']; S.settings.gentle = false; S.settings.meet = false; __E.say = async () => {}; }, ty);
      if (map !== 't0') { await t.go(map, 'start'); await t.W(2500); await t.closeDlg(); }
      let x = x0, y = y0;
      if (!x && !y) [x, y] = await p.evaluate(() => { const M = EchoWorld._debug().M, ok = []; M.grid.forEach((r, j) => [...r].forEach((c, i) => { if (c === '~') ok.push([i, j]); })); const cx = M.W / 2, cy = M.H / 2; ok.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy)); return ok[0]; });
      await t.tp(x, y, dir); if (surf) await p.evaluate(() => { EchoWorld._debug().PL.surf = true; });
      await t.W(1600); await t.closeDlg(); await t.W(1000);
      await p.evaluate(([foeSp, ty]) => { const d = EchoWorld._debug(), f = MonsterGame.newMon(foeSp, 62); f.moves = [ty + ':0']; d.battle('wild', { noWhiteout: true, hab: 'water', foes: [f] }); }, [foeSp, surf ? 'water' : 'grass']);
      await p.waitForFunction(() => !!document.querySelector('#b-panel [data-act=bMove]') && window.__kit, null, { timeout: 30000 });
      await t.W(1500);
      const frame = async (cue, times, tag, front) => {
        await p.evaluate(([cue, wide, front]) => {
          const k = __kit; let me = null;
          k.scene.traverse(o => { if (!me && o.isSkinnedMesh && o.name !== 'line' && o.skeleton && o.skeleton.bones.some(b => b.name === 'hips') && o.skeleton.bones.some(b => b.name === 'handR')) me = o; });
          const T = k.T3, hd = new T.Vector3(), hp = new T.Vector3(); me.skeleton.bones.find(b => b.name === 'head').getWorldPosition(hd); me.skeleton.bones.find(b => b.name === 'hips').getWorldPosition(hp);
          // 镜头放在训练师侧前方、自己怪兽的另一边：看得见胳膊，不被怪兽挡住
          const fo = k.center('foe').sub(hp).setY(0).normalize(), my = k.center('me').sub(hp).setY(0);
          let pp = new T.Vector3(-fo.z, 0, fo.x); if (pp.dot(my) > 0) pp.negate();
          let d = pp.clone().multiplyScalar(.8).addScaledVector(fo, .6).normalize();
          if (front) { const q = new T.Quaternion(); me.skeleton.bones.find(b => b.name === 'chest').getWorldQuaternion(q); const fz = new T.Vector3(0, 0, 1).applyQuaternion(q).setY(0).normalize(); d = fz.addScaledVector(pp, .35).normalize(); }
          const look = hp.clone().lerp(hd, .55), H = hd.y - hp.y + .3;
          const pos = look.clone().addScaledVector(d, H * (wide ? 3.6 : 5.0)).add(new T.Vector3(0, H * .35, 0));
          k.camTo((q, o) => { o.pos.copy(pos); o.look.copy(look); o.fov = 40; return o; }, 300);
          setTimeout(() => k.cue('me', cue), 500);
        }, [cue, v === 'land', front]);
        for (const ms of times) { await t.W(ms); await p.screenshot({ path: path.join(OUT, [gender, name, v, tag, ms].join('-') + '.jpg'), type: 'jpeg', quality: 90 }); }
        await t.W(1800);
      };
      await frame('throw', [700, 250], 'throw');
      await frame('cheer', [900, 500], 'cheer'); await frame('cheer', [900], 'cheerfront', true);
      await frame('command', [800], 'command');
      console.log('ok', name, v, t.errs.length ? '页面报错 ' + t.errs.length : '');
    } catch (e) { console.log('FAIL', name, v, e.message.split('\n')[0]); }
    await t.ctx.close();
  }
  await br.close(); s.close();
})();
