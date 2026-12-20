// 回声岛 · 对战画面截图：真显卡的无头浏览器、真的游戏页、发布的会动的模型，在真的大地图上（新画风，在原地打）把一场对战从头打到尾拍下来
// 用法：node tools/battle/shots.js [--tag now] [--only 地方,地方] [--view port,land] [--gfx high] [--phases swing,menu,task,small,mid,ult,hurt,faint,result,back,catch] [--live off]
//   --type fire 换我方出招的属性（不写按地方）；--cell 160 长条里一格多宽；--live off 用单独的画布打（老办法，和没有世界时一样）
// 图存到 tests/screenshots/battle/<tag>-<地方>-<view>-<阶段>.jpg：menu / task / result 是一张，别的是长条（从录下来的画面里按时间挑，不打断游戏）
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../look/lib.js');
const argv = process.argv.slice(2), opt = { tag: 'now', view: 'port,land', gfx: 'high', phases: 'swing,menu,task,small,mid,ult,hurt,faint,result,back,catch', cell: 0, live: 'on', type: '', only: '', out: '' };
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i];
const OUT = opt.out || path.join(L.ROOT, 'tests', 'screenshots', 'battle');
// 地方：[名字, 地图, x, y, 面朝, 我方, 出招的属性, 对手, 对手的属性（它出招用）, { kind, hab, surf, trainer }]；x = 0 的自己找一块中间的空地
const PLACES = [
  ['town', 't0', 12, 18, 'up', 'emberpup', 'fire', 'twigling', 'grass'],
  ['grass', 'r0', 6, 26, 'up', 'emberpup', 'fire', 'twigling', 'grass'],
  ['beach', 't0', 9, 20, 'left', 'flamewolf', 'rock', 'bubbly', 'water'],
  ['snow', 'r10', 0, 0, 'up', 'tidalfin', 'ice', 'voltlion', 'spark'],
  ['city', 't9', 0, 0, 'up', 'thunderwing', 'spark', 'buzzbee', 'flying'],
  ['cave', 'c0', 0, 0, 'up', 'flamewolf', 'dark', 'gemmy', 'rock'],
  ['under', 'u7', 0, 0, 'up', 'tidalfin', 'water', 'bubbly', 'water', { hab: 'water' }],
  ['hall', 'i0G', 0, 0, 'up', 'voltlion', 'spark', 'thunderwing', 'flying', { kind: 'leader' }],
  ['room', 'i0H', 0, 0, 'up', 'emberpup', 'psychic', 'gemmy', 'rock'],
  ['water', 's9', 0, 0, 'right', 'tidalfin', 'water', 'bubbly', 'water', { hab: 'water', surf: true }],
  ['trainer', 'r0', 0, 0, 'up', 'flamewolf', 'dragon', 'voltlion', 'spark', { kind: 'trainer' }],
];
const VP = { port: { width: 402, height: 874 }, land: { width: 874, height: 402 } };
const PH = opt.phases.split(','), want = k => PH.includes(k);
// 页面里：拿到 game.js 交给 monsters.js 的那一包工具（换掉识别：说什么都算念对）
const HOOK = () => {
  let mg; Object.defineProperty(window, 'MonsterGame', { configurable: true, get() { return mg; }, set(x) { const o = x.init; x.init = a => { window.__E = a; return o(a); }; mg = x; } });
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { s, base } = await (process.env.ECHO_SWAP ? require('../people4/srv').serve() : L.serve()), br = await L.launch(), only = opt.only ? opt.only.split(',') : null, made = [];
  // 拼长条用的一张空白页（不装图像库，借浏览器的画布）
  const sheet = await (await br.newContext()).newPage(), join = async (list, w, h, cols) => Buffer.from((await sheet.evaluate(async ([list, w, h, cols]) => {
    const c = document.createElement('canvas'); c.width = cols * (w + 4) - 4; c.height = Math.ceil(list.length / cols) * (h + 4) - 4; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < list.length; i++) { const m = new Image(); m.src = 'data:image/jpeg;base64,' + list[i]; await m.decode(); g.drawImage(m, (i % cols) * (w + 4), Math.floor(i / cols) * (h + 4), w, h); }
    return c.toDataURL('image/jpeg', .9);
  }, [list, w, h, cols])).split(',')[1], 'base64');
  for (const v of opt.view.split(',')) for (const [name, map, x0, y0, dir, lead, type, foeSp, foeTy, o] of PLACES) {
    if (only && !only.includes(name)) continue;
    const O = o || {}, ty = opt.type || type; let bad = null; try {
    const wrap = { newContext: async q => { const c = await br.newContext(q); await c.addInitScript(HOOK); await c.addInitScript(on => { window.__echoLive = on; window.__echoArena = on; }, opt.live !== 'off'); return c; } };
    const t = await L.open(wrap, base, { look: 'new', gfx: opt.gfx, vp: VP[v], dsf: 2, save: { lead, run: true, badges: Object.fromEntries([...Array(13).keys()].map(i => [i, 1])) } }), p = t.p;
    await p.evaluate(ty => {
      const S = EchoGame.S, m = S.mon.box[0]; m.lv = 40; m.moves = [ty + ':0', ty + ':1', ty + ':2', 'normal:0']; S.mon.balls = 9; S.settings.gentle = false; S.settings.meet = false;
      __E.say = async () => { await new Promise(r => setTimeout(r, 900)); }; __E.aiDown = () => false; __E.speakMode = () => 'sr';
      __E.recognize = async () => { await new Promise(r => setTimeout(r, 200)); const k = MonsterGame._b().task; return { alts: [k.kind === 'ult' ? k.opts.find(x => x.c).t : k.target], ai: true, how: 'cloud' }; };
    }, ty);
    if (map !== 't0') { await t.go(map, 'start'); await t.W(2500); await t.closeDlg(); }
    let x = x0, y = y0;
    if (!x && !y) [x, y] = await p.evaluate(([wet, kind]) => {
      const d = EchoWorld._debug(), M = d.M, W = EchoMaps.WALK;
      if (kind === 'trainer' || kind === 'leader') { const n = M.npcs.find(n => n.role === (kind === 'leader' ? 'leader' : 'trainer')) || M.npcs[0], s = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(q => W.includes((M.grid[n.y + q[1]] || '')[n.x + q[0]])) || [0, 1]; return [n.x + s[0], n.y + s[1]]; }
      const ok = []; M.grid.forEach((r, j) => [...r].forEach((c, i) => { if (wet ? c === '~' : (M.kind === 'inside' || M.kind === 'cave' || M.kind === 'under' ? W : '.,=F:S').includes(c)) ok.push([i, j]); }));
      const cx = M.W / 2, cy = M.H / 2; ok.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy)); return ok[0] || [5, 5];
    }, [!!O.surf, O.kind]);
    await t.tp(x, y, dir); if (O.surf) await p.evaluate(() => { EchoWorld._debug().PL.surf = true; });
    await t.W(1600); await t.closeDlg(); await t.W(1200);

    // 一直录着：每一帧带时间，长条从里面挑
    const cdp = await t.ctx.newCDPSession(p), reel = [];
    cdp.on('Page.screencastFrame', f => { reel.push({ t: f.metadata.timestamp * 1000, d: f.data }); if (reel.length > 900) reel.splice(0, 300); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: VP[v].width * 2, maxHeight: VP[v].height * 2, everyNthFrame: 1 });
    const now = () => Date.now(), file = ph => path.join(OUT, [opt.tag, name, v, ph].join('-') + '.jpg');
    const still = async ph => { if (!want(ph)) return; await p.screenshot({ path: file(ph), type: 'jpeg', quality: 90 }); made.push(file(ph)); };
    // 从 a 到 b（毫秒，墙上的钟）均匀挑 n 帧拼成一条
    const strip = async (ph, a, b, n) => {
      if (!want(ph)) return; const w = +opt.cell || (v === 'port' ? 200 : 400), h = Math.round(w * VP[v].height / VP[v].width), cols = v === 'port' ? Math.min(n, 12) : 4, pick = [];
      for (let i = 0; i < n; i++) { const at = a + (b - a) * i / (n - 1); let q = null; for (const f of reel) if (!q || Math.abs(f.t - at) < Math.abs(q.t - at)) q = f; if (q) pick.push(q); }
      fs.writeFileSync(file(ph), await join(pick.map(f => f.d), w, h, cols)); made.push(file(ph));
    };
    const q = (sel, ms) => p.waitForFunction(s => !!document.querySelector(s), sel, { timeout: ms || 25000 }).then(() => true, () => { console.log('  没等到', name, v, sel); return false; });
    const menu = async () => { const ok = await q('#b-panel [data-act=bMove]'); await t.W(700); return ok; };
    const start = async (kind, hp) => p.evaluate(([kind, foeSp, foeTy, o, hp]) => {
      const d = EchoWorld._debug(), f = MonsterGame.newMon(foeSp, 62); f.moves = [foeTy + ':0', foeTy + ':1'];
      const n = kind === 'wild' ? null : d.M.npcs.find(q => q.role === (kind === 'leader' ? 'leader' : 'trainer')) || d.M.npcs[0];
      window.__done = 0; EchoGame.S.mon.box[0].hp = null;
      d.battle(kind, { noWhiteout: true, hab: o.hab, foe: n, foes: [f], trainer: kind === 'trainer' ? { name: 'Mia', img: EchoPeople.portrait(n.look), look: n.look } : undefined, after: r => { window.__done = r; } });
      const B = MonsterGame._b(); if (B) { B.foeHp = hp || 99; }
    }, [kind, foeSp, foeTy, O, hp]);
    const tough = () => p.evaluate(() => { const B = MonsterGame._b(), m = EchoGame.S.mon.box[0]; if (!B) return; B.foeHp = 9999; B.hp[m.uid] = MonsterGame.stats(m).hp; m.st = null; B.foes[0].st = null; B.conf = { me: 0, foe: 0 }; B.energy = 3; B.usedQ = new Set(); B.foeHp = MonsterGame.stats(B.foes[0]).hp; B.stg.me = { atk: -2, def: 3, spd: 6 }; B.stg.foe = { atk: -1, def: 3, spd: -6 }; });
    const say = async () => { await t.W(350); await p.evaluate(() => document.querySelector('#b-mic').click()); };
    // 出一招，等打完；返回「面板收走」到「对手开始出招 / 下一回合」的时间
    const attack = async (i, ko) => {
      await p.evaluate(ko => { const B = MonsterGame._b(); B.energy = 3; if (ko) B.foeHp = 1; }, ko);
      await p.evaluate(i => document.querySelectorAll('#b-panel [data-act=bMove]')[i].click(), i);
      await say();
      await p.waitForFunction(() => document.querySelector('#battle').classList.contains('b-away'), null, { timeout: 8000 }).catch(() => {}); const a = now();
      await p.waitForFunction(() => document.querySelector('.b-pop.num, .b-pop.miss') || document.querySelector('#b-panel').childElementCount, null, { timeout: 9000, polling: 16 }).catch(() => {}); const hit = now();
      return { a, hit };
    };
    const kind = O.kind || 'wild', t0 = now();
    await start(kind);
    const live = await p.evaluate(() => document.body.classList.contains('battle-live')), spot = await p.evaluate(() => { const r = EchoWorld._debug().R; return r.probe ? r.probe().arena : null; });
    console.log(name, v, map, x + ',' + y, live ? 'LIVE' : '单独的画布', spot ? JSON.stringify(spot).slice(0, 200) : '');
    if (await menu()) {
      await strip('swing', t0 - 60, t0 + 3900, 8);
      await tough(); await t.W(900); await still('menu');
      await p.evaluate(() => document.querySelectorAll('#b-panel [data-act=bMove]')[1].click()); await t.W(900); await still('task');
      { const r = await p.evaluate(() => { const q = document.querySelector('#b-panel .task').getBoundingClientRect(); return innerWidth - q.width; }); if (v === 'port' && r > 1) console.log('  答题面板没有占满宽度，差', r); }
      await p.evaluate(() => document.querySelector('#b-panel [data-act=bBack]').click()); await t.W(500);
      for (const [ph, i] of [['small', 0], ['mid', 1], ['ult', 2]]) {
        if (!want(ph) && !(ph === 'small' && want('hurt'))) continue;
        const r = await attack(i); await t.W(ph === 'ult' ? 1500 : 900); await strip(ph, r.a + 120, r.hit + (ph === 'ult' ? 1300 : 800), 12);
        // 对手那一下：故意答错，完整挨一下
        if (await q('#b-panel [data-act=bDef]', 14000)) {
          if (ph === 'small') { await t.W(700); await p.evaluate(() => { const B = MonsterGame._b(), L = document.querySelectorAll('#b-panel [data-act=bDef]'); L[B.def.opts.findIndex(o => !o.c)].click(); }); const a = now(); await p.waitForFunction(() => document.querySelector('.b-pop.num, .b-pop.miss'), null, { timeout: 9000 }).catch(() => {}); const h = now(); await t.W(800); await strip('hurt', Math.max(a, h - 1500), h + 700, 12); }
          else await p.evaluate(() => { const B = MonsterGame._b(), L = document.querySelectorAll('#b-panel [data-act=bDef]'); L[B.def.opts.findIndex(o => o.c)].click(); });
        }
        if (!await menu()) break;
        await tough();
      }
      if (want('faint') || want('result') || want('back')) {
        let r = await attack(1, true), e = 0;
        // 对手先出手（或者这一下没打着）：答对它那一下，再来一次
        for (let k = 0; k < 5 && !e; k++) {
          await p.waitForFunction(() => document.querySelector('#b-panel .b-result, #b-panel [data-act=bDef], #b-panel [data-act=bMove]'), null, { timeout: 15000 }).catch(() => {});
          const st = await p.evaluate(() => { const d = document.querySelectorAll('#b-panel [data-act=bDef]'), B = MonsterGame._b(); if (document.querySelector('#b-panel .b-result')) return 'res'; if (d.length) { d[B.def.opts.findIndex(o => o.c)].click(); B.foeHp = 1; return 'def'; } return document.querySelector('#b-panel [data-act=bMove]') ? 'menu' : ''; });
          if (st === 'res') e = now(); else if (st === 'menu') { await t.W(500); await tough(); r = await attack(1, true); } else await t.W(900);
        }
        if (!e) { console.log('  没打完', name, v); e = now(); } await strip('faint', r.hit - 300, Math.min(e, r.hit + 3600), 12);
        await t.W(1300); await still('result');
        await p.evaluate(() => { const c = document.querySelector('#modal [data-act=close], .modal [data-act=close]'); if (c) c.click(); const x = document.querySelector('#b-panel [data-act=bEnd]'); if (x) x.click(); }); const b = now();
        await t.W(1500); await strip('back', b - 40, b + 1200, 8);
      } else { await p.evaluate(() => { MonsterGame._b().onEnd && document.querySelector('[data-act=bFlee]').click(); }); await t.W(300); await p.evaluate(() => { const b = document.querySelector('[data-act=bEnd]'); if (b) b.click(); }); await t.W(1500); }
      if (want('catch') && kind === 'wild') {
        await p.evaluate(() => { const m = EchoGame.S.mon; m.pendingNick = []; EchoGame.closeModal(); EchoWorld._debug(); });
        await start('wild', 1);
        if (await menu()) {
          await p.evaluate(() => { MonsterGame._b().foeHp = 1; Math.__r = Math.random; Math.random = () => .3; document.querySelector('#b-panel [data-act=bCatch]').click(); }); await t.W(300); await say(); await p.waitForFunction(() => document.querySelector('#battle').classList.contains('b-away'), null, { timeout: 8000 }).catch(() => {}); const a = now();
          await q('#b-panel .b-result', 20000); const e = now(); await strip('catch', a + 100, e - 100, 12); await p.evaluate(() => { Math.random = Math.__r; });
        }
      }
    }
    if (t.errs.length) console.log('  页面出错', t.errs.slice(0, 4));
    await cdp.send('Page.stopScreencast').catch(() => {});
    } catch (e) { bad = e; console.log('  ✗', name, v, String(e && e.message || e).slice(0, 300)); }
    for (const c of br.contexts()) if (c !== sheet.context()) await c.close().catch(() => {});
  }
  await br.close(); s.close(); console.log(made.length + ' 张 → ' + OUT);
})().catch(e => { console.error(e); process.exit(1); });
