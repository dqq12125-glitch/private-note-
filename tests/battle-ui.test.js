// 对战界面（monsters.js 的 renderBattle 那一套 + style.css；分工和接口在 tools/battle/BATTLE.md §3.4、§4）。
// 用假的 Battle3D（只记下谁叫了什么、站在哪），不画 3D，跑得快：
// 1. 在大地图上打（world 给了）：world / kind 传过去、#battle 透明、不挂画布、没有开场过场；四种屏幕 × 中英文：选招、三种题、防守、结算都不用滚、
//    要按的都够得着、竖屏选招时面板不超过屏幕的 42%；告诉 3D 画面的边（frame）和面板、名牌真正的大小对得上
// 2. 出招：面板收走 + show(true)，点一下屏幕快进（hurry），打完回来 show(false)；数字落在名牌和屏幕底下之间
// 3. 训练师、岛主：两边的人站上去（setTrainer）、做动作（cue），名牌下面有剩下几只
// 4. 画面丢了重建（MonsterGame.rehost）：换到新的世界接着打；给空的就改用 2D 画面，血量、轮到谁不动
// 5. 自己的画布（没有世界）：画布挂进战场、开场过场只在这时候有；收场先 destroy 再 onEnd
// 6. 没有 3D（2D 画面）：同一套界面，有远景、站着的人；系统开了「减弱动态效果」没有过场和影子
// 用法：node tests/battle-ui.test.js（约 2 分钟）；DBG=1 截图存到 tests/screenshots/battle-ui/
'use strict';
const fs = require('fs'), path = require('path');
const L = require('../tools/ui-audit/lib');
let fails = 0;
const check = (ok, what, more) => { console.log((ok ? '✓ ' : '✗ ') + what); if (!ok) { fails++; if (more !== undefined) console.log('    ' + (typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 1500)); } return ok; };
const SHOTS = path.join(__dirname, 'screenshots', 'battle-ui'); if (process.env.DBG) fs.mkdirSync(SHOTS, { recursive: true });

// 页面里：假的 3D 画面。window.__3d = { mode: 'live' | 'own' | 'none', log, opts, b3 }
const FAKE = () => {
  let mg; Object.defineProperty(window, 'MonsterGame', { configurable: true, get() { return mg; }, set(x) { const o = x.init; x.init = a => { window.__E = a; return o(a); }; mg = x; } });
  const S = window.__3d = { mode: 'live', log: [], opts: null, b3: null, frames: [] };
  const make = (host, opts) => {
    S.opts = opts; S.host = host;
    if (S.mode === 'none') return null;
    const log = (...a) => S.log.push(a.join(':')), P = ms => new Promise(r => setTimeout(r, ms));
    const b = {
      live: S.mode === 'live', canvas: S.mode === 'live' ? null : document.createElement('canvas'),
      frame(f, ms) { S.frames.push(f); log('frame'); S.f = f; }, show(v) { log('show', v); S.show = v; }, hurry(v) { log('hurry', v); }, cue(s, k) { log('cue', s, k); },
      setTrainer(s, l) { log('tr', s, l ? 1 : 0); }, setMon(s) { log('mon', s); }, async enter(s) { log('enter', s); }, intro() { log('intro'); },
      async attack(s, t, k) { log('attack', s, t, k); await P(350); }, hit(s) { log('hit', s); }, async heal() {}, async faint(s) { log('faint', s); }, status() {}, async buff() {},
      async catchThrow() {}, async wobble() {}, async sealed() {}, async breakOut() {}, removeBall() {}, act() { return ''; }, active() { return false; },
      screenPos(s) { const f = S.show ? { top: 0, right: 0, bottom: 0, left: 0 } : S.f || { top: 0, right: 0, bottom: 0, left: 0 }, w = innerWidth - f.left - f.right, h = innerHeight - f.top - f.bottom; return [f.left + w * (s === 'me' ? .28 : .74), f.top + h * .55]; },
      mount(h) { log('mount'); if (b.canvas) h.prepend(b.canvas); }, resize() { log('resize'); }, setEnv() {}, setTurn() {},
      rehost(H) { log('rehost', H ? 1 : 0); b.live = !!H; if (!H) b.canvas = S.own ? document.createElement('canvas') : null; return !!H; },
      destroy() { log('destroy'); if (b.canvas) b.canvas.remove(); },
    };
    return (S.b3 = b);
  };
  let b3d; Object.defineProperty(window, 'Battle3D', { configurable: true, get() { return b3d; }, set(x) { b3d = Object.assign({}, x, { create: make, release() {} }); } });
};

(async () => {
  const t0 = Date.now(), srv = await L.serve(null), br = await L.IL.launch('chromium');
  const open = async (view, lang, o) => {
    const t = await L.open(br, srv.base, { view, lang, init: [FAKE] }); o = o || {};
    if (o.reduced) await t.p.emulateMedia({ reducedMotion: 'reduce' });
    const s = L.SAVE({ gfx: o.gfx || 'high', lang }); s.mon.box = [{ uid: 'm1', sp: 'emberpup', lv: 14, xp: 20 }, { uid: 'm2', sp: 'bubbly', lv: 12, xp: 0 }]; s.mon.team = ['m1', 'm2'];
    await t.boot(s);
    // 开战。o：{ kind, mode, foes, look }
    t.battle = async o => {
      await t.E(o => {
        try { MonsterGame.stop(); } catch (e) { /* 没在打 */ }
        EchoGame.closeModal(); EchoGame.goHome('mon');
        const S = window.__3d; S.mode = o.mode || 'live'; S.log.length = 0; S.frames.length = 0; S.f = null; S.show = undefined; S.b3 = null; S.own = !!o.own; window.__end = null;
        __E.say = async () => {}; __E.RT.srBroken = false; __E.RT.noRec = false; __E.aiDown = () => false;
        if (!__E.__sp) __E.__sp = __E.speakMode; __E.speakMode = () => 'sr';
        __E.recognize = async () => { const k = MonsterGame._b().task; return { alts: [window.__bad ? 'zzz' : k.kind === 'ult' ? k.opts.find(x => x.c).t : k.target], ai: true, how: 'cloud' }; };
        EchoGame.S.settings.gentle = false; EchoGame.S.mon.balls = 8;
        const box = EchoGame.S.mon.box; box.forEach(x => { delete x.hp; delete x.st; }); box[0].moves = ['fire:0', 'normal:1', 's:burn', 'fire:2'].filter(x => !/^s:/.test(x) || MonsterGame.learnset(MonsterGame.species('emberpup')).some(l => l[1] === x)); while (box[0].moves.length < 4) box[0].moves.splice(2, 0, 'normal:0');
        const opt = { hab: 'grass', onEnd: r => { window.__end = { r, log: S.log.slice() }; } };
        if (S.mode === 'live') opt.world = window.__H = { fake: 1 };
        if (o.kind !== 'leader') opt.foes = (o.foes || [['twigling', 5]]).map(x => MonsterGame.newMon(x[0], x[1]));
        if (o.kind === 'trainer') opt.trainer = { name: 'Mia', img: EchoPeople.portrait(EchoPeople.LOOKS.grannyT), look: 'grannyT' };
        window.__ok = MonsterGame.battle(o.kind || 'wild', 0, opt);
        window.__t0 = { open: !!document.querySelector('#battle .b-open'), panel: document.querySelector('#b-panel').childElementCount, hud: !!document.querySelector('.hpcard.me') };
      }, o || {});
    };
    t.menu = () => t.until(() => t.E(() => !!document.querySelector('#b-panel [data-act=bMove]')), 150, 100);
    // 等面板停稳再量：电脑忙的时候 0.52 秒不够，差两像素还在滑（一直循环的小动画不算）
    t.settled = async () => { await t.W(520); await t.p.waitForFunction(() => !document.getAnimations().some(a => a.playState === 'running' && a.effect && a.effect.target && a.effect.getComputedTiming().iterations !== Infinity && a.effect.target.closest('#b-panel, .b-panel')), null, { timeout: 5000 }).catch(() => {}); };
    t.move = i => t.E(i => { const b = [...document.querySelectorAll('#b-panel [data-act=bMove]')][i]; b.click(); }, i);
    t.mic = () => t.E(() => document.querySelector('#b-mic').click());
    t.log = () => t.E(() => window.__3d.log.slice());
    // 这一屏：面板多大、要不要滚、按钮够不够大、有没有跑出去
    t.look = async (primary) => {
      const r = await t.E(() => {
        const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, q = s => document.querySelector(s), p = q('#b-panel'), m = q('#b-msg'), hud = q('.b-hud');
        const sc = [...p.querySelectorAll('*'), p].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).map(e => (e.id || e.className) + ' ' + e.scrollHeight + '>' + e.clientHeight);
        return { W: innerWidth, H: innerHeight, p: R(p), m: R(m), hud: R(hud), pic: R(q('.hpcard .hp-pic')), sc, f: window.__3d.f, show: window.__3d.show, small: [...p.querySelectorAll('button')].map(b => [b.dataset.act, R(b)]).filter(x => x[1].w && (x[1].w < 39.5 || x[1].h < 39.5)).map(x => x[0] + ' ' + x[1].w.toFixed(0) + '×' + x[1].h.toFixed(0)) };
      });
      r.bad = (await t.E(L.AUDIT, { ins: t.V.ins, primary, tap: 40 })).problems.filter(q => q.k !== 'toast').map(q => q.k + ' ' + q.sel + ' ' + (q.text || '').slice(0, 24));
      return r;
    };
    t.shot = async n => { if (process.env.DBG) await t.p.screenshot({ path: path.join(SHOTS, [view, lang, n].join('-') + '.png') }); };
    return t;
  };
  const near = (a, b, d) => Math.abs(a - b) <= (d || 4);

  // ---------- 1、2：在大地图上打，四种屏幕 × 中英文 ----------
  for (const [view, lang] of [['ip17-p', 'zh'], ['ip17-p', 'en'], ['se-p', 'en'], ['se-p', 'zh'], ['ip17-l', 'zh'], ['se-l', 'en'], ['se-l', 'zh']]) {
    const t = await open(view, lang), tag = view + ' ' + lang + '：', land = /-l$/.test(view);
    await t.battle({});
    const s = await t.E(() => ({ ok: window.__ok, world: window.__3d.opts.world === window.__H, kind: window.__3d.opts.kind, live: document.querySelector('#battle').classList.contains('b-live'), bg: getComputedStyle(document.querySelector('#battle')).backgroundColor,
      img: getComputedStyle(document.querySelector('#battle')).backgroundImage, cv: document.querySelectorAll('#battle canvas').length, bg2: !!document.querySelector('.arena-bg'), t0: window.__t0, mount: window.__3d.log.includes('mount') }));
    check(s.ok === true && s.world && s.kind === 'wild', tag + 'world、kind 传给 Battle3D.create', s);
    check(s.live && s.bg === 'rgba(0, 0, 0, 0)' && s.img === 'none' && !s.cv && !s.bg2 && !s.mount && !s.t0.open && s.t0.hud, tag + '#battle 是透明的：不挂画布、没有背景画、没有开场过场，名牌马上就在', s);
    if (!check(await t.menu(), tag + '轮到自己，选招')) { await t.ctx.close(); continue; }
    await t.settled(); let k = await t.look(['#b-panel [data-act=bMove]:not(:disabled)', '#b-panel [data-act=bSwitch]', '#b-panel [data-act=bBag]']); await t.shot('menu');
    check(!k.sc.length && !k.bad.length && !k.small.length, tag + '选招：不用滚、都够得着、按钮够大', k);
    if (land) check(k.p.l >= k.W * .5 && near(k.f.right, k.W - k.p.l) && k.f.bottom === 0, tag + '选招：面板在右边一列（' + Math.round(k.p.w / k.W * 100) + '% 宽），frame 对得上', k);
    else check(k.p.h <= k.H * .42 && near(k.f.bottom, k.H - k.m.t, 12) && near(k.f.top, k.hud.b), tag + '选招：面板占 ' + Math.round(k.p.h / k.H * 100) + '% 高（不超过 42%），frame 对得上', k);
    // 三种题
    for (const [i, name] of [[0, '说单词'], [1, '念句子'], [3, '大招']]) {
      if (i === 3) { await t.E(() => { MonsterGame._b().energy = 3; }); await t.move(0); await t.W(120); await t.act('bBack'); await t.W(120); }
      await t.move(i); await t.settled(); k = await t.look(['#b-mic', '#b-panel [data-act=bBack]']); await t.shot('task' + i);
      const g = await t.E(() => { const m = document.querySelector('#b-mic').getBoundingClientRect(), s = document.querySelector('#b-say'); return { mic: m.width, say: s ? parseFloat(getComputedStyle(s).fontSize) : 99, hint: !!document.querySelector('#b-hint').textContent }; });
      check(!k.sc.length && !k.bad.length && !k.small.length && g.mic >= 64 && g.say >= 18 && g.hint, tag + name + '：不用滚，话筒 ' + Math.round(g.mic) + 'px，字 ' + g.say + 'px，占 ' + Math.round(k.p.h / k.H * 100) + '% 高', { k, g });
      await t.act('bBack'); await t.W(150);
    }
    // 出招
    await t.E(() => { const B = MonsterGame._b(); B.foeHp = 900; window.__3d.log.length = 0; });
    await t.move(0); await t.W(150); await t.mic();
    check(await t.until(() => t.E(() => window.__3d.show === true && document.querySelector('#battle').classList.contains('b-away') && !document.querySelector('#b-panel').childElementCount), 60, 60), tag + '出招：面板收走，show(true)');
    await t.p.touchscreen.tap(t.V.w * .4, t.V.h * .5);
    const num = await t.until(() => t.E(() => !!document.querySelector('.b-pop.num')), 80, 40), np = await t.E(() => { const e = document.querySelector('.b-pop.num'), h = document.querySelector('.b-hud').getBoundingClientRect(); if (!e) return null; const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right, hud: h.bottom, txt: e.textContent, cls: e.className }; });
    await t.shot('hit');
    check((await t.log()).includes('hurry:true'), tag + '出招时点一下屏幕：hurry(true)', await t.log());
    check(num && /^-\d+$/.test(np.txt) && np.l >= -2 && np.r <= t.V.w + 2 && np.b <= t.V.h && np.t >= np.hud - 40, tag + '伤害数字 ' + (np && np.txt) + ' 在屏幕里、不盖住名牌', np);
    // 防守
    if (check(await t.until(() => t.E(() => !!document.querySelector('#b-panel [data-act=bDef]')), 120, 60), tag + '对手出招：听一听，选意思')) {
      await t.settled(); k = await t.look(['#b-panel [data-act=bDef]']); await t.shot('def');
      check(!k.sc.length && !k.bad.length && !k.small.length && k.show === false, tag + '防守：不用滚、都够得着，占 ' + Math.round(k.p.h / k.H * 100) + '% 高，show(false)', k);
      await t.E(() => { const B = MonsterGame._b(), L = document.querySelectorAll('#b-panel [data-act=bDef]'); (B.def.opts && L[B.def.opts.findIndex(o => o.c)] || L[0]).click(); });
    }
    // 打赢
    await t.menu(); await t.E(() => { const B = MonsterGame._b(); B.foeHp = 1; B.newW = B.newW && B.newW.length ? B.newW : [{ t: 'good evening', em: '🌙', m: '晚上好' }, { t: 'thank you', em: '🙏', m: '谢谢' }]; }); await t.move(0); await t.W(120); await t.mic();
    if (check(await t.until(() => t.E(() => !!document.querySelector('#b-panel .b-result')), 150, 80), tag + '打赢了')) {
      await t.W(900); k = await t.look(['#b-panel [data-act=bEnd]']); await t.shot('win');
      const g = await t.E(() => ({ rows: document.querySelectorAll('.b-result .res-rows li').length, xp: document.querySelectorAll('.b-result .res-exp .xpbar i').length, neu: document.querySelectorAll('.b-result .res-w').length, mon: (document.querySelector('.b-result') || {}).className }));
      check(!k.bad.length && g.rows >= 2 && g.xp >= 1 && g.neu >= 1 && /r-win/.test(g.mon), tag + '结算：' + g.rows + ' 行收获、经验条、新学的词，「继续」不用滚', { k, g });
      await t.act('bEnd'); const e = await t.E(() => window.__end);
      check(e && e.r === 'win' && e.log.includes('destroy') && await t.E(() => !MonsterGame._b()), tag + '点继续：先 destroy 再 onEnd', e);
    }
    check(!t.errs.length, tag + '没有页面错误', t.errs);
    await t.ctx.close();
  }

  // ---------- 3、4、5、6 ----------
  {
    const t = await open('ip17-p', 'zh');
    await t.battle({ kind: 'trainer', foes: [['bubbly', 5], ['twigling', 5]] }); await t.menu(); await t.settled();
    let g = await t.log(), d = await t.E(() => ({ balls: document.querySelectorAll('.hpcard.foe .balls span').length, face: !!document.querySelector('.p-top .trainer img'), kind: window.__3d.opts.kind }));
    check(g.includes('tr:me:1') && g.includes('tr:foe:1') && g.includes('cue:foe:throw') && g.includes('cue:me:throw') && d.balls === 2 && d.face && d.kind === 'trainer', '训练师：两边的人站上去、各自扔球，名牌下面 2 个球', { g, d });
    await t.E(() => { MonsterGame._b().foeHp = 1; window.__3d.log.length = 0; }); await t.move(0); await t.W(120); await t.mic();
    await t.until(() => t.E(() => window.__3d.log.includes('enter:foe')), 120, 80); g = await t.log();
    check(g.includes('cue:me:command') && g.includes('faint:foe') && g.includes('cue:me:cheer') && g.includes('cue:foe:sad') && g.includes('enter:foe'), '训练师：出招时喊、打倒了高兴 / 难过、对手换下一只', g);
    // 重建：换到新的世界
    await t.menu(); await t.settled();
    const b0 = await t.E(() => { const B = MonsterGame._b(); window.__3d.log.length = 0; return { foe: B.foeHp, fi: B.fi, turn: B.turn, html: document.querySelector('#b-panel').innerHTML.length }; });
    const r1 = await t.E(() => MonsterGame.rehost({ fake: 2 })); g = await t.log();
    const b1 = await t.E(() => { const B = MonsterGame._b(); return { foe: B.foeHp, fi: B.fi, turn: B.turn, html: document.querySelector('#b-panel').innerHTML.length }; });
    check(r1 === true && g.includes('rehost:1') && g.includes('frame') && JSON.stringify(b0) === JSON.stringify(b1), '画面重建：rehost 换到新的世界，血量、轮到谁、面板都不动', { r1, g, b0, b1 });
    const r2 = await t.E(() => MonsterGame.rehost(null)); d = await t.E(() => ({ c: document.querySelector('#battle').className, bg: !!document.querySelector('.arena-bg'), ppl: document.querySelectorAll('.p2d').length, mv: document.querySelectorAll('#b-panel [data-act=bMove]').length, dead: window.__3d.log.includes('destroy') }));
    check(r2 === true && /b-2d/.test(d.c) && !/b-live|b-3d/.test(d.c) && d.bg && d.ppl === 2 && d.mv >= 3 && d.dead, '世界开不出来了：改用 2D 画面，面板还在', d);
    await t.E(() => { MonsterGame._b().foeHp = 1; }); await t.move(0); await t.W(120); await t.mic();
    check(await t.until(() => t.E(() => !!document.querySelector('#b-panel .b-result')), 200, 80), '2D 画面接着打完这一场');
    await t.act('bEnd'); check(await t.E(() => window.__end && window.__end.r === 'win' && !MonsterGame._b()), '2D 画面打完：onEnd(win)');
    await t.battle({ kind: 'leader' }); await t.menu(); g = await t.log();
    check(g.includes('tr:foe:1') && await t.E(() => window.__3d.opts.kind === 'leader' && !!document.querySelector('.p-top .trainer img')), '岛主：站上去，左上角有头像', g);
    // 中途离开
    await t.act('bEnd'); check(await t.E(() => window.__end && window.__end.r === 'flee' && window.__end.log.includes('destroy') && document.querySelector('#battle').classList.contains('b-out')), '中途离开：onEnd(flee)，界面自己淡掉');

    // 自己的画布
    await t.battle({ mode: 'own' });
    d = await t.E(() => ({ t0: window.__t0, cv: document.querySelectorAll('#b-arena canvas').length, live: document.querySelector('#battle').classList.contains('b-live'), w: window.__3d.opts.world }));
    check(d.t0.open && d.cv === 1 && !d.live && d.w === null, '没有世界：画布挂进战场，开场过场盖着', d);
    // 过场划开要半秒多：这半秒里手指点得到下面的招式（不挡），之后整个拿掉
    await t.menu(); d = await t.E(() => { const o = document.querySelector('#battle .b-open'); return { out: !o || o.classList.contains('out'), pe: o ? getComputedStyle(o).pointerEvents : 'none' }; });
    const gone = await t.until(() => t.E(() => !document.querySelector('#battle .b-open')), 12, 100);
    check(d.out && d.pe === 'none' && gone, '没有世界：过场划开时不挡手指，划完就拿掉了', { d, gone });
    await t.battle({ mode: 'own', kind: 'trainer', foes: [['bubbly', 5]] });
    d = await t.E(() => { const o = document.querySelector('.b-open').getBoundingClientRect(); return { w: o.width, h: o.height, man: document.querySelectorAll('.b-open .man img').length, vs: document.querySelector('.bo-vs').textContent }; });
    check(near(d.w, t.V.w, 1) && near(d.h, t.V.h, 1) && d.man === 2 && d.vs === 'VS', '训练师的过场：铺满屏幕，两个人 + VS', d);
    check(!t.errs.length, '没有页面错误', t.errs);
    await t.ctx.close();
  }
  for (const view of ['ip17-p', 'se-l']) {
    const t = await open(view, 'zh', { reduced: true });
    await t.battle({ mode: 'none' });
    let d = await t.E(() => ({ t0: window.__t0, c: document.querySelector('#battle').className, bg: !!document.querySelector('.arena-bg .a2-pic, .arena-bg .a2-hill'), me: !!document.querySelector('.mon.me svg, .mon.me img'), foe: !!document.querySelector('.mon.foe svg, .mon.foe img') }));
    check(!d.t0.open && /b-2d/.test(d.c) && d.bg && d.me && d.foe, view + ' 没有 3D + 减弱动态效果：2D 画面有远景、两只怪兽，没有过场', d);
    await t.menu(); await t.settled(); let k = await t.look(['#b-panel [data-act=bMove]:not(:disabled)']); await t.shot('2d');
    const pos = await t.E(() => ['me', 'foe'].map(s => { const r = document.querySelector('.mon.' + s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }));
    check(!k.sc.length && !k.bad.length && pos.every(r => r[0] >= -8 && r[1] >= k.pic.b - 30 && r[3] <= (/-l$/.test(view) ? k.H + 10 : k.p.t + 10)) && (!/-l$/.test(view) || pos[1][2] <= k.p.l + 12), view + ' 2D：两只怪兽都在露出来的那一块里', { pos, p: k.p, bad: k.bad });
    await t.move(0); await t.W(100); await t.mic(); await t.until(() => t.E(() => document.querySelector('#battle').classList.contains('b-away')), 60, 40);
    check(await t.E(() => !document.querySelector('#battle .b-ghost')), view + ' 减弱动态效果：面板收走不留影子');
    check(!t.errs.length, view + ' 没有页面错误', t.errs);
    await t.ctx.close();
  }
  await br.close(); srv.close();
  console.log((fails ? 'FAIL ' + fails : 'PASS') + '（' + ((Date.now() - t0) / 1000).toFixed(0) + ' 秒）'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
