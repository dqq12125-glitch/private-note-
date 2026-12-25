// 怪兽的家，在真的游戏里走一遍（开浏览器，2D 画面）：站着的三星从打招呼到进队伍、四星说完比一场、「现在不方便说」、那一节还没上的备用句、换一只、藏在树里的、博士给的蛋、岛民的线索
// 表、格子、每一家的句子在 homes.test.js。用法：node tests/homes-play.test.js [只跑哪几段：stand match quiet stuck backup swap shake egg clue]
const H = require('./helpers'), L = require('../tools/look/lib'), WHO = require('./who-kit.js');
(async () => {
  const only = process.argv.slice(2).filter(x => x[0] !== '-'), run = k => !only.length || only.includes(k);
  const t = await H.open({ audit: false }), { p, W } = t; let base = null;
  const chk = t.check; t.check = (c, m, x) => chk(c, m + (c || x === undefined ? '' : '  —— ' + JSON.stringify(x).slice(0, 600)));
  // 进游戏：几枚徽章、哪些已经是朋友、上过哪几节课（'all' 全部）、听得见什么由 window.__heard 说了算
  async function go(map, o) {
    o = Object.assign({ badges: 13, team: [['tidalfin', 60], ['flamewolf', 60]], done: 'all', friends: [], homes: {}, box: [] }, o);
    const sv = L.SAVE('2d', { badges: Object.fromEntries([...Array(o.badges).keys()].map(i => [i, 1])), gender: 'girl' });
    sv.player.name = 'Coco'; sv.settings.learner = 'open'; sv.teach = { v: 1, who: 'adult', know: 'none', step: 'done', own: { name: 'Coco' }, done: {} };
    sv.mon.box = o.team.map(([sp, lv], i) => ({ uid: 'u' + i, sp, lv, xp: 0 })).concat(o.box.map((b, i) => Object.assign({ uid: 'k' + i, lv: 9, xp: 0, bx: 0 }, b))); sv.mon.team = o.team.map((_, i) => 'u' + i);
    sv.mon.dex = Object.fromEntries(o.friends.map(id => [id, 'caught'])); ['book', 'chat', 'streak', 'recall'].forEach(k => { sv.world.flags['s:ml:' + k] = 1; });   // 四只传说的不来插话
    sv.world.homes = o.homes;
    WHO.save(sv, 'adult');   // 成年人，已经选过「哪一个是你」：不然进地图以前先问这一句
    await p.goto(base.base + '/tools/perf/blank.html');
    await p.evaluate(([x, w]) => { localStorage.setItem('echo-island-v1', JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-who', w); }, [sv, WHO.box('adult')]);
    await p.goto(base.base + '/index.html?teach=1');
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.teach.gymNeed, null, { timeout: 40000 });
    await p.evaluate(done => { const T = EchoTeach, S = EchoGame.S; S.teach.own.COUNTRY = Object.keys(T.course.data.own.country)[0]; S.teach.done = done === 'all' ? Object.fromEntries(T.course.lessons.map(x => [x.id, { a: 1, b: 1 }])) : done; if (done === 'all') T.course.lessons.slice(0, 6).forEach(l => l.items.forEach(id => T.know.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' }))); T.save(); T.E.play(); }, o.done);
    await p.waitForFunction(() => { try { return !!EchoWorld._debug().M; } catch (e) { return false; } }, null, { timeout: 20000 }); await W(500);
    await p.evaluate(async () => {
      const E = EchoWorld._debug().E; await EchoHomes.load(); E.speakMode = () => 'sr'; window.__n = 0;
      E.recognize = async (...a) => { window.__args = a.map(x => (typeof x === 'function' ? 'fn' : JSON.stringify(x))); window.__n++; const h = window.__heard || []; return { alts: h, fail: h.length ? undefined : 'unheard' }; };
    });
    await t.go(map, 'start'); await later(); await p.evaluate(() => { const d = EchoWorld._debug(); d.M.npcs.forEach(n => { if (n.role === 'trainer') n.sight = 0; }); }); await W(200);
  }
  // 进地图演的剧情、委托的「以后再说」：都点掉
  const later = async () => { for (let i = 0; i < 40 && await p.evaluate(() => { const d = EchoWorld._debug(); return !!d.dlg || d.busy; }); i++) { await p.evaluate(() => { const q = document.querySelectorAll('#w-dlg [data-act=wPick]'), b = q.length ? q[q.length - 1] : document.querySelector('#w-dlg #w-skip, #w-dlg [data-act=wSelfDone]') || document.querySelector('#world [data-act=wA].ba'); if (b) b.click(); }); await W(200); } };
  const home = id => p.evaluate(id => { const n = EchoWorld._debug().M.npcs.find(q => q.hm && q.hm.id === id); return n && { x: n.x, y: n.y, mon: n.mon, bare: !!n.bare }; }, id);
  const near = async id => t.talkTo(new Function('n', 'return n.hm && n.hm.id === "' + id + '"'));
  const cur = () => p.evaluate(() => { const d = EchoWorld._debug().dlg, g = d && d.pages[d.i]; return g ? { i: d.i, n: d.pages.length, kind: g.kind || '', target: g.target, en: g.en, ui: g.ui, who: g.who } : null; });
  const seen = () => p.evaluate(() => (document.querySelector('#w-dlg') || {}).innerText || '');
  const pick = async i => { await p.click('#w-dlg [data-act=wPick][data-i="' + i + '"]'); await W(300); };
  const state = id => p.evaluate(id => { const s = EchoWorld._debug().E.S; return { mon: s.mon.box.filter(x => x.sp === id).map(x => [x.uid, x.lv]), dex: s.mon.dex[id], team: s.mon.team.length, box: s.mon.box.length, at: ((s.world.homes || {}).at || {})[id], saved: (JSON.parse(localStorage.getItem('echo-island-v1')).mon.box || []).filter(x => x.sp === id).length }; }, id);
  // 一页一页走完：要说的真的「说」，别的按 A；停在要选的、战斗、说完
  async function through(o) {
    o = o || {}; const log = { said: [], lines: [], beat: true, told: false, stay: null };
    for (let g = 0; g < 60; g++) {
      await t.typed(); const c = await cur(); if (!c || c.kind === 'choice' || (c.kind === 'custom' && !o.tap)) return log;
      if (c.kind === 'speak') {
        if (o.quiet) { await p.click('#w-skip'); await W(300); continue; }
        if (log.stay === null) { await p.evaluate(() => { window.__heard = ['completely different words']; document.querySelector('#w-mic').click(); }); await W(350); const c2 = await cur(); log.stay = !!c2 && c2.i === c.i; }
        await p.evaluate(x => { window.__heard = [x]; document.querySelector('#w-mic').click(); }, c.target); await W(350);
        if (await p.evaluate(() => (window.__args || []).some(a => a !== 'fn' && a !== 'null' && a !== undefined && /[A-Za-z]{2,} ?[A-Za-z]*[.!?]/.test(a)))) log.told = true;
        const now = await cur(); log.beat = log.beat && !!now && now.i === c.i && /说对了|听见了/.test(await p.evaluate(() => (document.querySelector('#w-hint') || {}).textContent || ''));
        log.said.push(c.target); await W(1500); continue;
      }
      if (c.kind === 'custom') { log.taps = (log.taps || 0) + 1; for (let k = 0; k < 3; k++) { if (await p.$('.hm-opts .right')) break; const b = await p.$('[data-hm="' + k + '"]:not([disabled])'); if (b) await b.click(); await W(120); } await W(1500); continue; }
      log.lines.push((c.en || '') + '|' + (c.ui || '')); await t.A();
    }
    return log;
  }
  const waitB = async () => { for (let i = 0; i < 60; i++) { if (await p.evaluate(() => !!MonsterGame._b()) && await p.$('#b-panel [data-act=bMove]')) return true; await W(150); } return false; };
  const foe = () => p.evaluate(() => { const B = MonsterGame._b(); return B && { sp: B.foes[0].sp, lv: B.foes[0].lv }; });
  try {
    base = await L.serve();

    if (run('stand')) {   // 三星：打招呼 → 它那一句 → 它的名字 → 进队伍
      await go('t5', { badges: 5 }); const n = await home('cheerpuff'); t.check(n && n.mon === 'cheerpuff' && n.x === 7 && n.y === 22, '社团岛的海边站着啦啦绒', n);
      await near('cheerpuff'); await t.typed(); const c0 = await cur(), s0 = await seen(); t.check(c0 && c0.kind === 'choice' && /说说话/.test(s0) && /等一下再来/.test(s0), '走过去按 A：先问要不要说说话', s0);
      await pick(1); t.check(!(await cur()) && !!(await home('cheerpuff')), '「等一下再来」：它还在原地');
      await near('cheerpuff'); await t.typed(); await pick(0); const L = await through(); const st = await state('cheerpuff');
      t.check(L.said.length === 3 && L.stay && L.beat && !L.told, '三句都真的在听：说错留在这一页，说对先停一拍，识别时不告诉它答案', L);
      t.check(st.mon.length === 1 && st.team === 3 && st.dex === 'caught' && st.at && st.at[1] === 1 && st.saved === 1, '说完三句它跟你走：进队伍、手册点亮、存好了，没有打', st);
      t.check(!(await home('cheerpuff')) && await p.evaluate(() => !EchoWorld._debug().busy), '它不在原地了，可以接着走');
      await t.go('r5', 'start'); await later(); await t.go('t5', 'start'); await later(); t.check(!(await home('cheerpuff')), '再来也不在了（它不会长大，不来第二只）');
    }
    if (run('match')) {   // 四星：说完比一场；没收下在原地等；第三次不比
      await go('t7', { badges: 7, friends: ['bubblegum'] }); const n = await home('lanternfox'); t.check(!!n, '生日派对岛站着灯笼狐', n);
      await near('lanternfox'); await t.typed(); await pick(0); const L = await through(), c = await cur();
      t.check(L.said.length === 3 && c && c.kind === 'choice' && /想和你比一场/.test(c.ui) && /来吧/.test(await seen()), '三句说完：它想和你比一场', { L, c });
      await pick(0); const b = await waitB(), f = await foe(); t.check(b && f && f.sp === 'lanternfox' && f.lv >= 16 && f.lv <= 18, '真的打起来了，对手就是它', f);
      await p.evaluate(() => { EchoWorld._debug().E.speakMode = () => 'self'; const B = MonsterGame._b(); B.foes[0].hp = 1; }); const r = await t.fight(); for (let i = 0; i < 8 && await t.modal(); i++); await W(900);
      const s1 = await state('lanternfox'), w = await cur(); t.check(s1.mon.length === 0 && s1.at && s1.at[0] === 1 && w && !!(await home('lanternfox')), '赢了、没收下：它说一句，还在原地等（' + String(r).slice(0, 20) + '）', { s1, w });
      const l1 = await through(); t.check(l1.lines.some(x => /在这里等你/.test(x)), '告诉你它会在这里等', l1.lines);
      // 逃走、一题都没答：不算一次
      await p.evaluate(() => { EchoWorld._debug().E.speakMode = () => 'sr'; }); await near('lanternfox'); await t.typed(); await pick(0); await through(); await pick(0); await waitB();
      await p.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'bEnd'; document.body.appendChild(b); b.click(); b.remove(); }); await W(900); await through(); const s2 = await state('lanternfox'); t.check(s2.at[0] === 1, '没答题就走：不算一次', s2);
      // 收下它
      await near('lanternfox'); await t.typed(); await pick(0); await through(); await pick(0); await waitB();
      const s3 = await p.evaluate(() => { const B = MonsterGame._b(), m = MonsterGame, S = EchoWorld._debug().E.S; const x = Object.assign({}, B.foes[0], { uid: 'got1' }); S.mon.box.push(x); if (S.mon.team.length < 6) S.mon.team.push('got1'); S.mon.dex.lanternfox = 'caught'; B.result = 'caught'; B.over = true; return !!B.onEnd || Object.keys(B).filter(k => /end/i.test(k)).join(); });
      await p.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'bEnd'; document.body.appendChild(b); b.click(); b.remove(); }); await W(900); const l3 = await through(); const s4 = await state('lanternfox');
      t.check(s4.mon.length === 1 && l3.lines.some(x => /跟你走|进了队伍|队伍/.test(x)) && !(await home('lanternfox')), '收下了：说「跟你走」，只有一只，原地没有了', { s3, l3: l3.lines, s4 });
      // 第三次：不比
      await go('t7', { badges: 7, friends: ['bubblegum'], homes: { at: { lanternfox: [2, 0, 0] } } }); await near('lanternfox'); await t.typed(); await pick(0); const l5 = await through(), s5 = await state('lanternfox');
      t.check(l5.said.length === 3 && s5.mon.length === 1 && s5.at[1] === 1, '第三次来：说完三句就跟你走，不比了', { l5, s5 });
    }
    if (run('quiet')) {   // 现在不方便说
      await go('t5', { badges: 5 }); await near('cheerpuff'); await t.typed(); await pick(0); const L = await through({ quiet: true, tap: true }), st = await state('cheerpuff');
      t.check(L.taps === 3 && st.mon.length === 1 && await p.evaluate(() => window.__n === 0), '「现在不方便说」：三句都改成点意思，话筒一次没开，它一样跟你走', { L, st });
    }
    if (run('stuck')) {   // 说不出来：第二次没过慢慢再念一遍，第三次「现在不方便说」变成大按钮；说对了那一拍再点话筒不算
      await go('t5', { badges: 5 }); await near('cheerpuff'); await t.typed(); await pick(0); for (let i = 0; i < 6 && ((await cur()) || {}).kind !== 'speak'; i++) { await t.typed(); await t.A(); }
      await W(900); await p.evaluate(() => { const E = EchoWorld._debug().E, T = window.EchoTeach, a = E.say, b = T.say; window.__v = 0; E.say = (...x) => { window.__v++; return a.apply(E, x); }; T.say = (...x) => { window.__v++; return b.apply(T, x); }; });
      const mic = async x => { await p.evaluate(x => { window.__v = 0; window.__heard = x; document.querySelector('#w-mic').click(); }, x); await W(1300); return p.evaluate(() => { const b = document.querySelector('#w-skip'); return { v: window.__v, hint: document.querySelector('#w-hint').textContent, big: b.classList.contains('hm-tap'), t: b.textContent, h: b.getBoundingClientRect().height }; }); };
      const i0 = (await cur()).i, a = await mic(['zzz']), b = await mic(['zzz']), c = await mic(['zzz']), c2 = await cur();
      t.check(!a.v && !a.big && b.v > 0 && !b.big && c.big && c.h >= 44 && /现在不方便说/.test(c.t) && /再说一次/.test(c.hint) && c2.i === i0, '说错三次：第二次起慢慢再念一遍，第三次出来大按钮，一直留在这一句', { a, b, c });
      await p.click('#w-skip'); await W(300); const k1 = await cur(); for (let k = 0; k < 3; k++) { if (await p.$('.hm-opts .right')) break; const q = await p.$('[data-hm="' + k + '"]:not([disabled])'); if (q) await q.click(); await W(120); } await W(1500);
      for (let i = 0; i < 6 && ((await cur()) || {}).kind !== 'speak'; i++) { await t.typed(); await t.A(); } const k2 = await cur(); t.check(k1.kind === 'custom' && k2 && k2.kind === 'speak', '说了三次才点的：只换这一句，下一句照样听他说', { k1, k2 });
      const s1 = await mic([]), s2 = await mic([]), s3 = await mic([]); t.check(!/跳过/.test(s1.hint + s2.hint + s3.hint) && s3.hint === '现在听不到你的声音，点一点也行。' && s3.big && s3.v > 0, '一直没声音：不说「先跳过」，说点一点也行，大按钮就在下面', { s1, s2, s3 });
      const n0 = await p.evaluate(() => window.__n); await p.evaluate(x => { window.__heard = [x]; const m = document.querySelector('#w-mic'); m.click(); setTimeout(() => m.click(), 350); }, k2.target); await W(700);
      const e = await p.evaluate(() => ({ n: window.__n, hint: document.querySelector('#w-hint').textContent })), k3 = await cur(); await W(1200); const k4 = await cur(); t.check(e.n === n0 + 1 && /说对了/.test(e.hint) && k3.i === k2.i && k4.i === k2.i + 1, '说对了、停那一拍的时候再点话筒：「说对了」还在，只翻一页', { n0, e, k3, k4 });
    }
    if (run('backup')) {   // 教它那一句的课还没上：换成会说的一句
      await go('t5', { badges: 5, done: {} }); await near('cheerpuff'); await t.typed(); await pick(0); const own = await p.evaluate(() => { const D = EchoHomes.text(), h = D.homes.cheerpuff; return { own: h.own.t, bk: D.backup[h.bk].say.t }; });
      const L = await through(), st = await state('cheerpuff'); t.check(L.said[1] === own.bk && !L.said.includes(own.own) && st.mon.length === 1, '那一节还没上：说的是备用句（' + own.bk + '），一样跟你走', { L, own });
      await go('t0', { done: {}, badges: 0 }); t.check(!(await home('shyshell')), '第 1 座岛：那一节没上完，它不出来');
      await p.evaluate(() => { EchoGame.S.teach.done = { '0.1': { a: 1, b: 1 } }; }); await t.tp(14, 9, 'up'); let got = null; for (let i = 0; i < 20 && !got; i++) { await W(300); got = await home('shyshell'); }
      t.check(!!got, '上完那一节，人还在镇上：它自己来了', got);
    }
    if (run('swap')) {   // 换一只
      const fr = require('../homes.js').stands('t3').map(f => f.id).filter(x => x !== 'minermole');
      await go('t3', { badges: 3, friends: fr }); const n = await home('minermole'); t.check(!!n, '矿工旁边站着小矿鼹', n);
      await near('minermole'); const L0 = await through(), s0 = await state('minermole'); t.check(!s0.mon.length && L0.lines.some(x => /要有两只/.test(x)), '手里一只都没有：说要有两只，什么都没换', L0.lines);
      const box = [{ sp: 'dustmole' }, { sp: 'dustmole', nick: '土土' }, { sp: 'dustmole', shiny: true }];
      await go('t3', { badges: 3, friends: fr, box, team: [['tidalfin', 60], ['dustmole', 12]] }); await near('minermole'); const L1 = await through(); await t.typed();
      const b = await p.$$eval('.hm-sw .opt', a => a.map(x => [x.disabled, x.innerText.replace(/\s+/g, ' ')])); t.check(L1.said.length === 1 && b.length === 4 && b.filter(x => !x[0]).length === 1, '说一句，再挑：队伍里的、起过名字的、稀有色的按不动，各写着为什么', b);
      const before = await p.evaluate(() => EchoWorld._debug().E.S.mon.box.map(x => x.uid)); await p.click('.hm-sw .opt:not([disabled])'); await W(120); const tip = await p.textContent('#hm-sp'); await p.click('[data-sw=yes]'); await W(300); const L2 = await through(), s2 = await state('minermole'), after = await p.evaluate(() => EchoWorld._debug().E.S.mon.box.map(x => x.uid));
      t.check(s2.mon.length === 1 && after.length === before.length && before.filter(u => !after.includes(u)).length === 1 && !after.includes('k0') && ['k1', 'k2', 'u1'].every(u => after.includes(u)) && s2.saved === 1, '换好了：来一只、去一只，别的一只没少（' + tip + '）', { s2, before, after });
      t.check(!(await home('minermole')) && L2.lines.length >= 4, '它们道了别，矿工说谢谢，新朋友跟你走', L2.lines);
      await go('t3', { badges: 3, friends: fr, box: [{ sp: 'dustmole' }, { sp: 'dustmole' }] }); await near('minermole'); await through(); await p.click('[data-sw=no]'); await W(300); await through(); const s3 = await state('minermole'); t.check(!s3.mon.length && !!(await home('minermole')) && s3.box === 4, '「先不换」：什么都没动', s3);
    }
    if (run('shake')) {   // 藏在树里的
      await go('r1', { badges: 2 }); const n = await home('maplefrog'); t.check(n && n.bare && !n.mon, '2 号路那棵树上一个泡泡，没有身子', n);
      await near('maplefrog'); await t.typed(); t.check(/摇一摇/.test(await seen()), '按 A：摇一摇'); await pick(0); const L = await through(), st = await state('maplefrog'); t.check(L.said.length === 3 && L.lines.length >= 5 && st.mon.length === 1, '它跳出来，说三句，跟你走', { L, st });
    }
    if (run('egg')) {   // 没选的开局伙伴
      await go('t0', { badges: 4, friends: ['emberpup'] }); await t.talkTo(n => String(n.id) === '1'); await t.typed(); const c = await cur(); const L = await through(); const e = await p.evaluate(() => { const S = EchoWorld._debug().E.S; return { egg: S.world.homes.egg, mon: S.mon.box.filter(x => x.egg).map(x => [x.uid, x.sp]) }; });
      t.check(c && /有东西要给你/.test(c.ui) && L.lines.some(x => /一个蛋/.test(x)) && e.mon.length === 1 && e.mon[0][1] === 'bubbly' && e.egg.bubbly === e.mon[0][0], '第 4 枚徽章：博士给一个没选的那只的蛋', { c, L: L.lines, e });
      await t.idle(20); await p.evaluate(() => { const S = EchoWorld._debug().E.S, m = S.mon.box.find(x => x.egg); if (m.steps != null) m.steps = 1; if (m.left != null) m.left = 1; window.__egg = JSON.stringify(m); });
      const hatched = await p.evaluate(() => { const g = MonsterGame; for (let i = 0; i < 4000; i++) { const ev = g.stepHook(); if (ev && ev.hatch) { window.__ev = ev; return ev; } } return null; }); t.check(!!hatched, '带着走，会孵出来', await p.evaluate(() => window.__egg));
      const P = await p.evaluate(() => { const q = EchoHomes.born(window.__ev); return q && q.map(x => x.kind || 'line').join(); }); t.check(P && P.split(',').filter(x => x === 'speak').length === 3, '孵出来：说三句', P);
    }
    if (run('clue')) {   // 岛民的线索
      await go('t5', { badges: 5 }); await p.evaluate(() => { EchoWorld._debug().E.speakMode = () => 'self'; }); const who = await p.evaluate(() => { const d = EchoWorld._debug(); return d.M.npcs.filter(n => !n.hm && EchoHomes._.tipOf(n, d.M)).map(n => [String(n.id), EchoHomes._.tipOf(n, d.M).id]); }); t.check(who.some(x => x[1] === 'cheerpuff'), '社团岛上有人知道啦啦绒在哪', who);
      const id = (who.find(x => x[1] === 'cheerpuff') || [])[0]; await t.talkTo(new Function('n', 'return String(n.id) === "' + id + '"')); let txt = [], g = 0; for (; g < 40; g++) { const c = await cur(); if (c) { txt.push(c.en); if (await t.task(1)) continue; await t.A(); } else { await W(250); if (txt.length && !(await cur()) && await p.evaluate(() => !EchoHomes._.tip())) { await W(600); if (!(await cur())) break; } } }
      const line = await p.evaluate(() => EchoHomes.text().homes.cheerpuff.lines.CLUE.t), day = await p.evaluate(() => (EchoWorld._debug().E.S.world.homes.clue || {}).cheerpuff); t.check(txt.includes(line) && txt.length > 1 && !!day, '先说他自己的话，再多说一句线索（' + line + '）', { txt, day });
      txt = []; await t.talkTo(new Function('n', 'return String(n.id) === "' + id + '"')); for (g = 0; g < 14; g++) { const c = await cur(); if (c) { txt.push(c.en); if (await t.task(1)) continue; await t.A(); } else await W(250); } t.check(!txt.includes(line), '同一天不再说一遍');
    }
  } catch (e) { t.check(false, '中途停了：' + (e.stack || e).toString().slice(0, 600)); await p.screenshot({ path: require('path').join(t.out, 'homes-play-stop.png') }).catch(() => {}); }
  if (base) base.s.close();
  await t.done();
})();
