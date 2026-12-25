// 神兽岛测试（legend.js、legend-riddle.js、isles/l-legends.js、legend3d.js）
// 运行：node tests/legend-isle.test.js           两段都跑（浏览器用软件渲染）
//       node tests/legend-isle.test.js --node    只跑不开浏览器的那一段
//       node tests/legend-isle.test.js --part 5,6  浏览器那一段只跑第几节
//       node tests/legend-isle.test.js --gpu     浏览器用真显卡（截图清楚）；LEGEND_PICS=目录 截图放哪
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
let fails = 0; const ok = (c, m, x) => { if (!c) fails++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x))); return !!c; };

// ---------- A 不开浏览器 ----------
const L = require('../legend.js'), R = require('../legend-riddle.js'), STR = require('../legend-strings.js'), KIT = require('./legend-kit');
const Course = require('../teach/course.js');
const COURSE = {};
['en', 'es', 'ja', 'zh'].forEach(l => { const w = {}; w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(ROOT, 'teach/data/' + l + '.js'), 'utf8'), w); COURSE[l] = Course.wrap(w.TEACH_DATA[l]); });
{
  // 开没开：徽章 × 课程 × 题库，八种
  const full = COURSE.en, cut = { units: full.data.units.filter(u => u.z !== 2) };
  const S = () => ({ mon: { badges: {} }, world: {} });
  let E;
  for (let k = 0; k < 8; k++) {
    const b = k & 1, c = k & 2, q = k & 4; E = { S: S(), teach: {}, save() {} }; L.init(E, null);
    E.S.mon.badges = b ? { a: 1, b: 1, c: 1 } : { a: 1, b: 1 }; L.T.course = c ? full : cut; L.T.bank = q ? KIT.BANK : () => null;
    const st = L.state('warmspring'); ok(st === (k === 7 ? 'open' : 'fog') && (L.harbour('t0').length === (k === 7 ? 1 : 0)), '开没开：徽章' + (b ? '够' : '不够') + '、课程' + (c ? '在' : '不在') + '、题库' + (q ? '在' : '不在') + ' → ' + st);
  }
  L.T.bank = () => ({ ok: { 1: false }, mon: {} }); E.S = S(); E.S.mon.badges = KIT.B3; ok(L.state('warmspring') === 'fog', '题库在、这一级没备够：不开');
  L.T.bank = KIT.BANK; ok(L.state('warmspring') === 'open' && E.S.world.leg2.warmspring.open === 1, '开过一次记下来'); E.S.mon.badges = {}; L.T.bank = () => null; ok(L.state('warmspring') === 'open', '以后不收回去');
  E.teach = null; E.S = S(); E.S.mon.badges = KIT.B3; L.T.bank = KIT.BANK; ok(L.state('warmspring') === 'none' && L.shade('t2') === '' && !L.rumour('warmspring'), '家庭版：没有这座岛，连雾也没有');
  // 传闻：一枚徽章就听得到（船还没有）；题库没有就一个字都不说
  E.teach = {}; E.S = S(); E.S.mon.badges = { a: 1 }; ok(!!L.rumour('warmspring') && L.state('warmspring') === 'fog' && !L.harbour('t0').length, '一枚徽章：有传闻，还没有船');
  E.S.mon.badges = {}; ok(!L.rumour('warmspring'), '一枚徽章都没有：没有传闻');
  E.S.mon.badges = KIT.B3; L.T.bank = () => null; ok(!L.rumour('warmspring') && L.shade('t2') === 'warmspring', '题库没装：海上有雾和影子，没有字');
  E.S.world.leg2 = { warmspring: { heard: 1 } }; L.T.bank = KIT.BANK; E.S.mon.badges = { a: 1 }; ok(!L.rumour('warmspring'), '听过一次不再说');
  ok(JSON.stringify(E.S.world.leg2) === '{"warmspring":{"heard":1}}', '只是问一问，不会往存档里乱写', E.S.world.leg2);
}
{
  // 谜题的规则
  const seq = s => { let x = s; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; };
  let bad = 0, last = '', orders = new Set();
  for (let i = 1; i < 400; i++) { const g = R.make({ rng: seq(i * 97), last }), r = g.rounds; if (new Set(r.map(q => q.colour)).size !== 3 || g.key === last || r[0].n < 2 || r[0].n > 5 || r[1].n < 2 || r[1].n > 5 || !r[2].ask) bad++; last = g.key; orders.add(g.key); }
  ok(!bad && orders.size === 6, '三种颜色不重复、2 到 5 下、和上一次次序不一样', { bad, orders: orders.size });
  const drum = g => { const s = g.now(); for (let i = 0; i < s.n; i++) if (g.strike(s.colour).dong) return false; return g.settle().ok; };
  // 全对：6 句
  { const g = R.make({ rng: seq(5) }), ph = []; while (g.now().phase !== 'done') { const p = g.now().phase; ph.push(p); if (/^hear/.test(p)) g.next(); else if (p === 'strike') drum(g); else g.heard({ ok: true }); } ok(g.now().spoken === 6 && ph.filter(p => /^say|^ask$/.test(p)).length === 6, '全说对：开口 6 句，解开', ph); }
  // 全错：每句两次以后出两张画，点对的往下走；不算开口
  { const g = R.make({ rng: seq(9) }); let pics = 0, wrongTap = 0, n = 0; while (g.now().phase !== 'done' && n++ < 200) { const s = g.now(), p = s.phase; if (/^hear/.test(p)) g.next(); else if (p === 'strike') drum(g); else { const a = g.heard({ other: true }); if (a.ok || !a.other) bad++; if (g.now().pics) bad++; g.heard({}); const q = g.now().pics; if (!q || q.length !== 2 || q.filter(x => x.right).length !== 1 || JSON.stringify(q[0]) === JSON.stringify(q[1])) { bad++; break; } pics++; const w = q.findIndex(x => !x.right); if (g.tap(w).ok || g.now().phase !== p) bad++; else wrongTap++; g.tap(g.now().pics.findIndex(x => x.right)); } } ok(!bad && pics === 6 && wrongTap === 6 && g.now().phase === 'done' && g.now().spoken === 0, '全没说清：两次以后两张画，点错了还在这一句，点对了往下走，不算开口', { bad, pics, wrongTap, now: g.now() }); }
  // 全程不出声
  { const g = R.make({ rng: seq(3) }); g.silent(); const ph = []; let n = 0; while (g.now().phase !== 'done' && n++ < 60) { const s = g.now(); ph.push(s.phase); if (/^hear/.test(s.phase)) g.next(); else if (s.phase === 'strike') drum(g); else if (s.phase === 'ask' && s.pics) g.tap(s.pics.findIndex(x => x.right)); else break; } ok(g.now().phase === 'done' && !ph.some(p => /^say/.test(p)) && g.now().spoken === 0, '现在不方便说：只听、只敲、最后点一张，也解得开', ph); }
  { const g = R.make({ rng: seq(3) }); g.next(); g.silent(); ok(g.now().phase === 'hearNum', '说到一半点「不方便」：这一句跳过去'); }
  // 敲多、敲少、敲别的鼓：重来，不扣东西
  { const g = R.make({ rng: seq(21) }); g.next(); g.heard({ ok: true }); g.next(); g.heard({ ok: true }); const s = g.now(), other = R.COLOURS.find(c => c !== s.colour); let t = []; t.push(!!g.strike(other).dong); g.strike(s.colour); t.push(!!g.settle().dong); for (let i = 0; i < s.n; i++) g.strike(s.colour); t.push(!!g.strike(s.colour).dong); t.push(g.now().phase === 'strike' && g.now().count === 0 && g.now().slow); t.push(!!drum(g) && g.now().phase === 'hearColour' && g.now().i === 1); ok(t.every(Boolean), '敲错的鼓、少敲、多敲：都是「咚？」，从头数，敲对了照样过', t); }
  // 判：四门语言，说对的认、说别的颜色 / 别的数不认、说别的话不认、没出声不认
  for (const l of Object.keys(COURSE)) {
    const c = COURSE[l], miss = [];
    R.COLOURS.forEach(a => R.COLOURS.forEach(b => { const r = R.check(c, { colour: a }, [R.line(c, { colour: b }).t]); if (!!r.ok !== (a === b) || (a !== b && !r.other)) miss.push([a, b, r]); }));
    [2, 3, 4, 5].forEach(a => [2, 3, 4, 5].forEach(b => { const r = R.check(c, { n: a }, [R.line(c, { n: b }).t]); if (!!r.ok !== (a === b) || (a !== b && !r.other)) miss.push([a, b, r]); }));
    const hi = R.line(c, { hello: true }), wh = R.line(c, { which: true });
    if (!hi || !wh || !R.check(c, { hello: true }, [hi.t]).ok || R.check(c, { hello: true }, [wh.t]).ok || R.check(c, { colour: 'red' }, [hi.t]).ok || R.check(c, { colour: 'red' }, []).ok || R.check(c, { n: 3 }, ['']).ok) miss.push('hello');
    ok(!miss.length, l + '：说对的认，说别的不认（' + R.line(c, { colour: 'red' }).t + ' / ' + R.line(c, { n: 3 }).t + ' / ' + hi.t + ' / ' + wh.t + '）', miss.slice(0, 4));
  }
  ok(R.check(COURSE.en, { colour: 'red' }, ['Red.']).ok, '只说颜色 Red. 也算');
  // 识别从不知道答案：onMic 叫 E.recognize 时第二个参数（要认的那句）是 null
  ok(/E\.recognize\(t => [^\n]*, null, \{/.test(fs.readFileSync(path.join(ROOT, 'legend-riddle.js'), 'utf8')), '识别不拿答案');
}
{
  const LG = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'], keys = Object.keys(STR.zh), hole = [], extra = [];
  LG.forEach(l => { keys.forEach(k => { const a = STR.zh[k], b = (STR[l] || {})[k]; if (!b || (String(a).match(/\{\w+\}/g) || []).sort().join() !== (String(b).match(/\{\w+\}/g) || []).sort().join()) hole.push(l + ' ' + k); if (/考试|coming soon|敬请期待|失败|没过|teacher|老师/i.test(k === 'leg.t.care.2' ? '' : b || ''))   // care.2 是「去告诉家里人、老师」，不是说谁是老师
      extra.push(l + ' ' + k); }); });
  ok(keys.length >= 38 && !hole.length && !extra.length, '七种语言的字都有、空位对得上、没有不许写的字（别的词 tools/check-banned.js 查）（' + keys.length + ' 句）', { hole, extra });
  const used = new Set(); ['legend.js', 'legend-riddle.js', 'story.js', 'isles/l-legends.js'].forEach(f => { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); (s.match(/'leg\.[a-z.]+'/g) || []).forEach(k => used.add(k.slice(1, -1))); });
  ok([...used].filter(k => !/\.$/.test(k)).every(k => STR.zh[k]), '用到的键都有', [...used].filter(k => !/\.$/.test(k) && !STR.zh[k]));
}
if (process.argv.includes('--node')) { console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0); }

// ---------- B 浏览器 ----------
const PICS = process.env.LEGEND_PICS || path.join(__dirname, 'screenshots', 'legend'), OLD = '7006227e';   // OLD：还没有神兽岛的最后一版（降级测试用）
(async () => {
  fs.mkdirSync(PICS, { recursive: true });
  const w = await KIT.start({ gpu: process.argv.includes('--gpu') }), pic = (t, n) => t.shot(path.join(PICS, n + '.png')).catch(() => console.log('  （截图没拍成：' + n + '）'));
  const errs = [], part = n => { const i = process.argv.indexOf('--part'); return i < 0 || process.argv[i + 1].split(',').includes(String(n)); };   // --part 5,6 只跑这几段
  // 走一步：按住方向键，到换了一格、或者有事发生（电脑忙的时候按一下 60 毫秒可能一帧都没赶上）
  const press = async (t, k) => { const a = await t.at(); await t.p.keyboard.down(k); await t.until(a => { const d = EchoWorld._debug(); return d.PL.x !== a.x || d.PL.y !== a.y || d.busy || d.dlg; }, a, 25000); await t.p.keyboard.up(k); await t.W(400); };
  const ph = (t, p) => t.until(p => { const e = document.getElementById('leg-riddle'); return p === 'gone' ? !e : !!(e && e.dataset.phase === p && (/^hear/.test(p) || e.querySelector(p === 'strike' ? '[data-c]' : '.lr-mic,[data-p]'))); }, p, 40000);
  const now = t => t.E(() => EchoRiddle.T.game.now());
  const mic = t => t.E(() => document.querySelector('#leg-riddle .lr-mic').click());
  const strike = async (t, off) => { const s = await now(t); await t.E(([c, n]) => { for (let i = 0; i < n; i++) document.querySelector('#leg-riddle [data-c=' + c + ']').click(); }, [s.colour, s.n + (off || 0)]); };
  const right = t => t.E(() => { const g = EchoRiddle.T.game.now(), i = g.pics.findIndex(q => q.right); document.querySelector('#leg-riddle [data-p="' + i + '"]').click(); });
  // hear：说什么。'ok' 照这一步该说的说；别的字就照着说；'' 没出声
  const hearing = (t, how) => t.E(how => { EchoRiddle.T.fast = true; EchoRiddle.T.hear = s => { if (how !== 'ok') return how; const R = EchoRiddle, c = EchoTeach.course; return R.line(c, s.phase === 'sayNum' ? { n: s.n } : s.phase === 'sayHello' ? { hello: true } : { colour: s.colour }).t; }; }, how);
  // 从某一格能走到哪些格子（游戏自己的 walkable）
  const flood = (t, x, y) => t.E(([x, y]) => { const W = EchoWorld.teach, S = new Set([x + ',' + y]), q = [[x, y]]; while (q.length) { const [a, b] = q.pop(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([i, j]) => { const k = (a + i) + ',' + (b + j); if (!S.has(k) && W.walkable(a + i, b + j)) { S.add(k); q.push([a + i, b + j]); } }); } return [...S]; }, [x, y]);

  // 1) 流畅模式从头玩一遍：传闻 → 碎片 → 小白船 → 谜题（全程不出声）→ 泡泡狮
  if (part(1)) {
    const t = await w.open({ gfx: '2d', map: 't2', x: 29, y: 10 });
    await t.tp(29, 10, 'right'); await t.W(400); await pic(t, '2d-rumour');
    ok((await t.E(() => EchoLegend.things(EchoWorld._debug().M).map(q => q.kind))).join() === 'bubble', '家庭岛的农夫头上有画泡泡');
    await t.A(); await t.dlg(); const p = await t.page(); ok(/lion/i.test(p.en) && p.ui, '农夫说传闻：学的语言在上面、意思在下面', p);
    await t.close(); await t.free(); ok((await t.leg()).warmspring.heard === 1, '听过了记下来');
    await t.A(); await t.dlg(); ok(!/lion rock/i.test((await t.page()).en || ''), '再跟他说话：说平常的话'); await t.close(); await t.free();
    await t.tp(24, 7, 'up'); await press(t, 'ArrowUp'); await t.dlg(); ok((await t.leg()).warmspring.piece === 1, '走到稻草人脚下捡到地图碎片'); await t.close(); await t.free();
    ok(!(await t.E(() => EchoLegend.things(EchoWorld._debug().M).length)), '捡过就没有了');
    // 船：第一下只是问，点了岛才走
    await t.go('t0', 14, 23, 'right'); await t.A(); await t.dlg(); const q = await t.page(); ok(q.kind === 'choice' && q.opts === 2 && (await t.at()).map === 't0', '对着小船按 A：先问去哪座岛，还没走', q); await t.W(500); await pic(t, '2d-boat');
    await t.pick(1); await t.free(); ok((await t.at()).map === 't0', '点「先不去」：还在码头');
    await t.A(); await t.dlg(); await t.pick(0); ok(await t.until(() => EchoWorld._debug().M.id === 'warmspring' && !EchoWorld._debug().busy), '点岛：到了暖泉岛'); const a = await t.at(); ok(a.x === 1 && a.y === 17 && a.dir === 'right' && (await t.leg()).warmspring.seen === 1, '在栈桥头上岸', a);
    await t.close(); await t.free();
    // 谜题没解开：走不到神兽那儿；解开以前它不在
    const f0 = await flood(t, 3, 17); ok(f0.includes('13,18') && !f0.includes('29,18') && !(await t.E(() => !!EchoWorld.teach.npc('springlion'))), '热水漫着：走得到石鼓，走不到里面；泡泡狮还没出来');
    // 没有野怪、不能钓鱼踏浪、不进手册
    const calm = await t.E(async () => { const d = EchoWorld._debug(), r = Math.random; Math.random = () => 0; d.PL.surf = false; const out = { habs: EchoWorld.areaHabs ? EchoWorld.areaHabs().length : 0 }; try { d.E.S.mon.bag.rod = 1; } catch (e) { /* 忽略 */ } Math.random = r; const M = MonsterGame, all = (window.DEX.list || window.DEX.all || []).map(s => s.id || s).filter(Boolean); out.dex = all.filter(id => { try { return M.habitatsOf(id).some(h => /暖泉|Warm Spring/.test(h.name)); } catch (e) { return false; } }).length; out.n = all.length; return out; });
    ok(!calm.habs && !calm.dex && calm.n > 100, '这座岛不在手册的「住在哪」里，也没有野怪的名单', calm);
    await t.E(() => { window.__r = Math.random; Math.random = () => 0; const g = EchoWorld._debug().M.grid[22]; for (let x = 10; x < 16; x++) g[x] = ','; }); await t.tp(9, 22, 'right'); for (let i = 0; i < 6; i++) await press(t, 'ArrowRight'); await t.E(() => { Math.random = window.__r; });
    const m1 = await t.at(); ok(m1.x === 15 && !m1.busy && !m1.dlg && m1.map === 'warmspring', '就算地上铺满长草、随机数最小，走六步也没有野怪', m1); await t.E(() => { const g = EchoWorld._debug().M.grid[22]; for (let x = 10; x < 16; x++) g[x] = '.'; });
    await t.tp(8, 15, 'left'); await t.A(); await t.W(300); ok(!(await t.at()).dlg, '背着鱼竿对着海按 A：不能钓鱼'); await t.close();
    // 谜题：走近自己开始；先走开 → 不再自己跳出来，按 A 才开始
    await hearing(t, ''); await t.tp(13, 19, 'up'); await press(t, 'ArrowUp'); await press(t, 'ArrowUp'); ok(await ph(t, 'sayColour'), '走近石鼓：谜题自己开始'); await pic(t, '2d-riddle');
    await t.E(() => document.querySelector('#leg-riddle [data-r=leave]').click()); await t.free(); await t.tp(13, 19, 'up'); await press(t, 'ArrowUp'); await press(t, 'ArrowUp'); await t.W(500); ok(!(await t.E(() => !!document.getElementById('leg-riddle'))) && !(await t.leg()).warmspring.solved, '先走开：没解开，这一趟不再自己跳出来');
    await t.tp(13, 17, 'up'); await t.A(); await ph(t, 'sayColour'); await t.E(() => document.querySelector('#leg-riddle [data-r=quiet]').click());
    await ph(t, 'strike'); await strike(t, 0); await t.until(() => EchoRiddle.T.game.now().i === 1); await ph(t, 'strike'); await strike(t, 0); await ph(t, 'ask'); ok(!!(await now(t)).pics, '不出声的路：最后点一张'); await right(t);
    ok(await ph(t, 'gone') && await t.dlg(30000), '全程不出声：解开了'); await t.close(); await t.free(); const lg = (await t.leg()).warmspring; ok(lg.solved === 1, '记下来了', lg);
    const f1 = await flood(t, 3, 17), n = await t.E(() => { const n = EchoWorld.teach.npc('springlion'); return n && [n.x, n.y]; }); ok(f1.length - f0.length > 100 && f1.includes('29,18') && n && n[0] === 29 && n[1] === 17, '热水退了：走得到里面，泡泡狮站在狮头石前面', { was: f0.length, now: f1.length, n });
    await t.tp(29, 18, 'up'); await t.W(300); await pic(t, '2d-lion'); await t.A(); await t.dlg(); const s = await t.page(); ok(s.ui && !s.kind && /说/.test(s.ui), '跟泡泡狮说话：现在只有一句', s); await t.close(); await t.free();
    await t.tp(13, 18, 'up'); await press(t, 'ArrowUp'); await t.A(); await t.dlg(); ok(!(await t.E(() => !!document.getElementById('leg-riddle'))), '解开以后敲鼓：只是响一声，不再出题'); await t.close(); await t.free();
    // 回家
    await t.tp(1, 17, 'up'); await t.A(); await t.dlg(); await t.pick(0); ok(await t.until(() => EchoWorld._debug().M.id === 't0' && !EchoWorld._debug().busy), '小船回你好岛'); const h = await t.at(); ok(h.x === 14 && h.y === 23, '站在码头上', h);
    // 换别的图再来：还是解开的
    await t.go('warmspring', 3, 17, 'right'); ok((await flood(t, 3, 17)).length === f1.length, '再来一次：路还是通的');
    errs.push(...t.errs); await t.done();
  }
  // 2) 全说对 / 全说不清 / 说的是别的颜色（手机上的竖屏，流畅模式快）
  if (part(2)) for (const [name, how] of [['全说对', 'ok'], ['全说不清', 'banana'], ['全没出声', '']]) {
    const t = await w.open({ gfx: '2d', map: 'warmspring', x: 13, y: 18, leg2: { warmspring: { open: 1, seen: 1 } } });
    await hearing(t, how); await t.tp(13, 17, 'up'); await t.A(); let n = 0, taps = 0, ticks = 0;
    while (n++ < 40) {
      await t.until(() => { const e = document.getElementById('leg-riddle'); return !e || (/^say|^ask$/.test(e.dataset.phase) && e.querySelector('.lr-mic:not(.on):not(.ok),[data-p]')) || (e.dataset.phase === 'strike' && e.querySelector('[data-c]')); });
      const s = await t.E(() => { const e = document.getElementById('leg-riddle'); return e ? Object.assign({ pics: !!e.querySelector('[data-p]') }, { phase: e.dataset.phase }) : null; }); if (!s) break;
      const g0 = await t.E(() => { const q = EchoRiddle.T.game.now(); return q.i + q.phase + q.tries; });
      if (s.phase === 'strike') await strike(t, n === 5 ? 0 : 0); else if (s.pics) { taps++; await right(t); } else { await mic(t); if (how === 'ok' && await t.until(() => document.querySelector('#leg-riddle .lr-mic.ok') || !document.getElementById('leg-riddle'), null, 3000)) ticks++; }
      await t.until(g0 => { const e = document.getElementById('leg-riddle'); if (!e) return true; const q = EchoRiddle.T.game.now(); return q.i + q.phase + q.tries !== g0; }, g0, 15000); await t.W(80);
    }
    const g = await t.E(() => EchoRiddle.T.game.now()); await t.dlg(30000); await t.close(); await t.free();
    ok(g.phase === 'done' && (await t.leg()).warmspring.solved === 1 && g.spoken === (how === 'ok' ? 6 : 0) && taps === (how === 'ok' ? 0 : 6), name + '：解得开，开口 ' + g.spoken + ' 句，点画 ' + taps + ' 次', { g, taps, ticks });
    errs.push(...t.errs); await t.done();
  }
  // 3) 还没开的人：码头没有这一页；题库没装没有传闻；家庭版站在岛上的存档会被送回家
  if (part(3)) {
    const t = await w.open({ gfx: '2d', bank: 'none', map: 't0', x: 14, y: 23 });
    await t.tp(14, 23, 'right'); await t.A(); await t.dlg(); const p = await t.page(); ok(p && p.kind !== 'choice', '题库没装：对着小船按 A 还是原来那块船名', p); await t.close(); await t.free();
    // 没有写 def 的图（屋里、城里……）也照样进得去：第一版 hud 读 M.def.calm 没防着，新玩家在自己家醒来就卡死了
    for (const id of ['i0H', 'i0C', 'c0', 'r1', 'u1']) { if (!(await t.E(id => !!EchoMaps.get(id), id))) continue; const n = t.errs.length; await t.E(id => EchoWorld._debug().goMap(id, 'start'), id); ok(await t.until(id => { const d = EchoWorld._debug(); return d.M.id === id && !d.busy; }, id) && t.errs.length === n, '别的图照样进得去：' + id, t.errs.slice(n)); await t.close(); await t.free(); }
    await t.go('t2', 29, 10, 'right'); ok(!(await t.E(() => (EchoLegend.things(EchoWorld._debug().M) || []).length)), '题库没装：农夫头上什么都没有');
    errs.push(...t.errs); await t.done();
    const o = await w.open({ gfx: '2d', teach: false, map: 'warmspring', x: 3, y: 17 }); ok(await o.until(() => EchoWorld._debug().M.id === 't0'), '家庭版：站在岛上的存档回到你好岛'); errs.push(...o.errs); await o.done();
  }
  // 4) 测试开关：没有测试版的记号按多少下都不出来；有了，七下出来
  if (part(4)) {
    const t = await w.open({ gfx: '2d', map: 't0', x: 14, y: 23, leg2: { warmspring: { open: 1, solved: 1 } }, trial: { v: 1, mon: { springlion: { st: 0 } }, keep: 7 } });
    const seven = async () => { await t.tp(14, 23, 'right'); for (let i = 0; i < 7; i++) { await t.E(() => { const b = document.querySelector('#world [data-act="wA"]'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }); await t.W(60); } await t.W(300); return t.E(() => !!document.querySelector('[data-leg]')); };
    await t.E(() => { window.__echoLegendTest = false; }); ok(!(await seven()), '平常的包：没有测试开关');
    await t.E(() => { const d = document.createElement('div'); d.id = 'echo-beta'; document.body.appendChild(d); }); ok(await seven(), '测试包：码头上对着小船按七下，开关出来'); await pic(t, 'switch');
    await t.E(() => document.querySelector('[data-leg=riddle]').click()); ok(!(await t.leg()).warmspring.solved, '重做谜题');
    await t.E(() => document.querySelector('[data-leg=pass]').click()); const tr = await t.E(() => EchoWorld._debug().E.S.trial); ok(tr.mon.springlion.st === 1 && tr.keep === 7, '试炼算通过：别的不动', tr);
    await t.E(() => document.querySelector('[data-leg=wipe]').click()); ok((await t.leg()) === null, '清掉：leg2 没了'); await t.E(() => document.querySelector('[data-leg=go]').click()); ok(await t.until(() => EchoWorld._debug().M.id === 'warmspring'), '去岛上'); errs.push(...t.errs); await t.done();
  }
  // 5) 存档退回旧版还读得出来：旧版的文件从 git 里拿，新加的几份给空的
  if (part(5)) {
    const t = await w.open({ gfx: '2d', map: 'warmspring', x: 20, y: 18, leg2: { warmspring: { open: 1, seen: 1, heard: 1, solved: 1 } } }); await t.E(() => { EchoWorld._debug().E.save(); EchoGame.flush && EchoGame.flush(); });
    const saved = await t.E(() => localStorage.getItem('echo-island-v1')), v = JSON.parse(saved); ok(v.world.v === 3 && v.world.map === 'warmspring' && v.world.leg2.warmspring.solved === 1, '存档版本还是 3，只多了 leg2');
    let git = true; try { cp.execSync('git cat-file -e ' + OLD + ':world.js', { cwd: ROOT, stdio: 'ignore' }); } catch (e) { git = false; console.log('  （这份代码没有 ' + OLD + ' 那一版，降级测试跳过）'); }
    if (git) {
      const olds = ['world.js', 'story.js', 'monsters.js', 'world3d-open.js', 'props3d.js', 'isles/a-hello-crayon.js', 'isles/b-farm-school-lab.js', 'isles/c-circus-clock-party.js', 'isles/d-jungle-city-sports.js', 'isles/e-snow-ruins-league.js'], text = {}, src = f => text[f]; olds.forEach(f => { text[f] = cp.execSync('git show ' + OLD + ':' + f, { cwd: ROOT, maxBuffer: 64e6 }); });
      await t.ctx.route(/\.js(\?|$)/, r => { const f = decodeURIComponent(new URL(r.request().url()).pathname.slice(1)); if (/^legend|^isles\/l-legends/.test(f)) return r.fulfill({ contentType: 'text/javascript', body: '' }); return olds.includes(f) ? r.fulfill({ contentType: 'text/javascript', body: src(f) }) : r.fallback(); });
      await t.p.reload({ waitUntil: 'domcontentloaded', timeout: 300000 }); await t.p.waitForFunction(() => window.EchoTeach && EchoTeach.E && EchoTeach.E.play, null, { timeout: 300000 }); await t.E(() => EchoTeach.E.play());
      ok(await t.until(() => { try { const d = EchoWorld._debug(); return !!(d.M && d.R); } catch (e) { return false; } }, null, 90000), '旧版打得开这份存档'); const b = await t.E(() => { const d = EchoWorld._debug(); d.E.save(); EchoGame.flush && EchoGame.flush(); const s = JSON.parse(localStorage.getItem('echo-island-v1')); return { map: d.M.id, leg: s.world.leg2, has: !!window.EchoLegend, box: s.mon.box.length, badges: Object.keys(s.mon.badges).length }; });
      ok(b.map === 't0' && !b.has && b.leg && b.leg.warmspring.solved === 1 && b.box === 1 && b.badges === 3, '旧版：人回到你好岛，怪兽、徽章都在，leg2 原样留着（升回来接着玩）', b);
    }
    errs.push(...t.errs); await t.done();
  }
  // 6) 四档各拍几张：岛、谜题、解开以后、传闻
  if (part(6)) for (const gfx of ['high', 'mid', 'low']) {
    const t = await w.open({ gfx, map: 'warmspring', x: 3, y: 17, leg2: { warmspring: { open: 1, seen: 1 } }, dsf: process.argv.includes('--gpu') ? 1.5 : 1 }), hold = process.argv.includes('--gpu') ? 1800 : 600;
    const see = async (n, x, y, yaw, tilt) => { await t.tp(x, y, 'up'); await t.E(([y, k]) => { EchoWorld._debug().R.orbit('set', y * Math.PI / 180, k * Math.PI / 180); }, [yaw, tilt]); const f0 = await t.E(() => EchoWorld._debug().R.info().render.frame); await t.until(f => EchoWorld._debug().R.info().render.frame > f + 60, f0, 30000); await t.W(hold); await pic(t, gfx + '-' + n); };
    ok(await t.E(() => { const r = EchoWorld._debug().R; return r.look === 'new' && r.using() === 'open'; }), gfx + '：新画风建得出来');
    await see('pier', 3, 17, -74, -9); await see('drums', 13, 19, 0, 0); await see('lion', 29, 19, 0, -8);
    const tri = await t.E(() => EchoWorld._debug().R.info().render.triangles); ok(tri < { high: 560000, mid: 260000, low: 130000 }[gfx], gfx + '：三角形没超（' + tri + '）');
    await t.E(() => { EchoWorld._debug().E.S.world.leg2.warmspring.solved = 1; }); await t.go('warmspring', 29, 19, 'up'); await see('lion-out', 29, 20, 0, -8);
    await t.go('t2', 29, 10, 'right'); await t.E(() => { EchoWorld._debug().R.orbit('set', 0, 0); }); await t.W(hold); await pic(t, gfx + '-rumour');
    await t.A(); await t.dlg(); await t.close(); ok(await t.until(() => Math.abs(EchoWorld._debug().R.orbit().to + Math.PI / 2) < .01, null, 60000), gfx + '：听完传闻，镜头转到东边海上的影子'); await t.W(700); const at = await t.E(() => { const p = EchoWorld._debug().R.screenAt(100, 7, 6); return p && [Math.round(p.x), Math.round(p.y), innerWidth, innerHeight]; }); ok(at && at[0] > at[2] * .15 && at[0] < at[2] * .85 && at[1] > 0 && at[1] < at[3] * .7, gfx + '：那座岛真的在画面里（不是只看角度）', at); await pic(t, gfx + '-shadow'); await t.free(60000); const c = await t.E(() => { const o = EchoWorld._debug().R.orbit(); return [o.to, o.tilt]; }); ok(Math.abs(c[0]) < .01 && Math.abs(c[1]) < .01, gfx + '：看完影子，镜头转回原来的角度', c);
    errs.push(...t.errs); await t.done();
  }
  ok(!errs.length, '页面没有报错', errs.slice(0, 5));
  await w.stop(); console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
