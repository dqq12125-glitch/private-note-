// 路上捡到的东西（finds.js）：node tests/finds.test.js [--data 只查数据，不开浏览器] [--gpu 真显卡]
// 数据：32 样东西四门课的词都齐、配音和图都在、每张户外地图很多天的摆法都放对地方而且走得到；
// 浏览器（Playwright Chromium）：二维走格子踩上去捡、自由跑跑过去捡（新画风、老三维）、骑车不会漏、对话里不捡、卡片写什么、金币和每天的上限、
// 凑够几种的礼物只送一次、存下来重新打开还在、捡过的今天不再出来、第二天又有、「捡到的东西」那一页、横屏、英文界面没有中文、别的语言的课不夹英语、
// 话筒在听的时候不出声、换地图显存不涨、自动测试的浏览器里默认关着
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'screenshots');
let fails = 0, n = 0; const ok = (c, s, more) => { n++; if (!c) { fails++; console.log('✗ ' + s + (more === undefined ? '' : '\n    ' + JSON.stringify(more).slice(0, 700))); } return c; }, say = s => console.log('· ' + s);
const CJK = /[㐀-䶿一-鿿]/, KANA = /[ぁ-ヿ]/;

// ================= 数据 =================
const w = { console }; w.window = w; w.self = w; vm.createContext(w);
const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), w, { filename: f });
['vendor/three.min.js', 'maps.js', 'people.js', 'story.js', ...[...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/src="(isles\/[^"]+\.js)"/g)].map(m => m[1]), 'props3d.js', 'finds.js'].forEach(load);
const F = w.EchoFinds, EM = w.EchoMaps, P3 = w.EchoProps3D;
function data() {
  ok(F.LIST.length === 32 && JSON.stringify([...F.LIST].sort()) === JSON.stringify([...P3.ITEMS].sort()), '32 样和 props3d.js 的 ITEMS 一一对上');
  ok(JSON.stringify(require('../finds.js').LIST) === JSON.stringify(F.LIST), '在 Node 里也能直接 require');
  const uniq = { en: new Set(), es: new Set(), ja: new Set(), zh: new Set() };
  F.LIST.forEach(id => {
    const W = { en: F.word(id, 'en'), es: F.word(id, 'es'), ja: F.word(id, 'ja'), zh: F.word(id, 'zh') };
    ok(/^[a-z]+( [a-z]+)?$/.test(W.en.t) && !W.en.r, id + ' 英语', W.en); ok(/^(el|la|los|las) [a-záéíóúñü]+( [a-záéíóúñü]+)*$/.test(W.es.t), id + ' 西语要带冠词', W.es);
    ok(KANA.test(W.ja.say) && !CJK.test(W.ja.say) && (CJK.test(W.ja.t) ? W.ja.r === W.ja.say : W.ja.r === ''), id + ' 日语念的是假名；有汉字才标读音', W.ja);
    ok(/^[一-鿿]+$/.test(W.zh.t) && W.zh.seg.length === W.zh.t.length && W.zh.seg.every(s => s[1] && /^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/.test(s[1])), id + ' 中文一个字一个拼音', W.zh);
    ok(W.ja.seg.map(s => s[0]).join('') === W.ja.t, id + ' 日语一段段拼起来就是原词'); Object.keys(uniq).forEach(c => uniq[c].add(W[c].t));
    ok(F.meanOf(id, 'en', 'zh') === W.zh.t && F.meanOf(id, 'ja', 'zh') === W.zh.t && F.meanOf(id, 'ja', 'en') === W.en.t && F.meanOf(id, 'en', 'en') === null && F.meanOf(id, 'zh', 'zh') === null, id + ' 意思用界面语言；界面就是要学的语言时没有意思');
    ok(/\p{Extended_Pictographic}/u.test(F.emoji(id)), id + ' 有表情');
    Object.keys(W).forEach(c => { const f = path.join(ROOT, 'assets/finds', c, id + '.ogg'), b = fs.existsSync(f) ? fs.readFileSync(f) : Buffer.alloc(0); ok(b.length > 900 && b.length < 8000 && b.toString('latin1', 0, 4) === 'OggS' && b.includes('OpusHead'), c + '/' + id + '.ogg 在、是 Opus、大小正常', b.length); });
  });
  Object.keys(uniq).forEach(c => ok(uniq[c].size === 32, c + ' 没有重复的词'));
  ok(fs.statSync(path.join(ROOT, 'assets/finds/pics.webp')).size < 200000, '图一张，不到 200 KB');
  ok(Object.values(F.SET).every(l => l.every(k => F.WORDS[k])), '每座岛常见的东西都在 32 样里');
  ok(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').indexOf('props3d.js') < fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').indexOf('"finds.js"'), 'index.html 里有 finds.js，在 props3d.js 后面');
  // ---- 摆法 ----
  const src = fs.readFileSync(path.join(__dirname, 'maps.test.js'), 'utf8').replace(/\r/g, ''), body = src.slice(src.indexOf('function reach(m, from, S) {')), reach = new Function('MAPS', 'DIRS', body.slice(0, body.indexOf('\n}\n') + 2) + '\nreturn reach;')(EM, [[0, -1], [0, 1], [-1, 0], [1, 0]]);
  const DAYS = [...Array(45)].map((_, i) => new Date(Date.UTC(2026, 11, 17 + i * 3)).toISOString().slice(0, 10)), FEW = { s8: 4, s9: 0, s10: 1, warmspring: 0 };   // 全是水的三条海路：沙地太少；神兽岛只有船能到、没有出入口（finds.js 从出入口往里找地方），这座岛不放
  const all = new Set(), rows = []; let maps = 0;
  EM.all().map(id => EM.get(id)).forEach(m => {
    if (m.kind !== 'town' && m.kind !== 'route') return ok(F.plan(m, DAYS[0], 1).length === 0, m.id + ' 不是户外，不放');
    maps++; const at = (x, y) => (m.grid[y] && m.grid[y][x]) || '#', S = F.spots(m), far = new Set(S.filter(q => q.far).map(q => q.x + ',' + q.y));
    const from = (m.groups || []).filter(g => '^v<>'.includes(g.via)), ins = (from.length ? from : m.groups).map(g => EM.arrival(m, 'from:' + g.to + '@' + (g.k || 0)));
    const near = new Set(ins.flatMap(a => [...reach(m, a, { badges: 99 })])), big = new Set(ins.flatMap(a => [...reach(m, a, { all: 1, surf: 1, cut: 1, smash: 1, strength: 1, falls: 1, badges: 99 })]));
    const props = P3.plan(m), cells = new Set(props.flatMap(p => p.cells || [])), want = FEW[m.id] == null ? F.PER[m.kind] : FEW[m.id], seen = new Set(); let least = 99, differ = 0, last = '';
    DAYS.forEach((d, i) => {
      const L = F.plan(m, d, i * 7919 % 99991), key = JSON.stringify(L.map(q => [q.x, q.y])); ok(JSON.stringify(L) === JSON.stringify(F.plan(m, d, i * 7919 % 99991)), m.id + ' 同一天两次算得不一样'); if (key !== last) differ++; last = key; least = Math.min(least, L.length);
      ok(L.length >= want && L.length <= F.PER[m.kind], `${m.id} ${d} 放了 ${L.length} 样`); ok(L.every((q, j) => q.i === j && F.WORDS[q.name]), m.id + ' 编号和名字');
      L.forEach((q, j) => {
        const k = q.x + ',' + q.y; all.add(q.name); if (seen.has(k + q.name)) return; seen.add(k + q.name);
        ok('.=FS'.includes(at(q.x, q.y)), `${m.id} (${k}) 放在「${at(q.x, q.y)}」上`); ok((far.has(k) ? big : near).has(k), `${m.id} (${k}) 的${q.name}走不到`); ok(!cells.has(k), `${m.id} (${k}) 在道具里面`);
        ok(L.every((p, i2) => i2 === j || Math.hypot(p.x - q.x, p.y - q.y) >= F.GAP), `${m.id} (${k}) 两样挨得太近`);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) ok(!'^v<>cmghjaB@o*'.includes(at(q.x + dx, q.y + dy)), `${m.id} (${k}) 挨着「${at(q.x + dx, q.y + dy)}」`);
        ok(!'~Dg"G'.includes(at(q.x, q.y)) && ![...m.npcs, ...(m.hidden || []), ...(m.picks || []), ...(m.boulders || [])].some(p => Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) < 2), `${m.id} (${k}) 挨着人或者别的东西`);
        ok((EM.WALK.includes(at(q.x - 1, q.y)) || EM.WALK.includes(at(q.x + 1, q.y))) && (EM.WALK.includes(at(q.x, q.y - 1)) || EM.WALK.includes(at(q.x, q.y + 1))), `${m.id} (${k}) 在一格宽的窄道里`);
      });
    });
    if (want > 2) ok(differ > DAYS.length * .8, m.id + ' 每天都差不多一个样', differ); rows.push(m.id + ' ' + least);
  });
  ok(all.size === 32, '32 样在外面都捡得到', F.LIST.filter(k => !all.has(k))); say(`${maps} 张户外地图 × ${DAYS.length} 天，最少放几样：${rows.join('、')}`);
  // 32 样大约几天能凑齐：每天把头几座岛（2 个小镇、2 条路）跑一遍
  const got = new Set(); let days = 0; while (got.size < 32 && days < 99) { days++; ['t0', 't1', 'r0', 'r1'].forEach(id => F.plan(EM.get(id), '2027-01-' + days, 5).forEach(q => got.add(q.name))); } ok(days <= 20, '天天跑头两座岛，20 天内能凑齐 32 种', days); say(`天天跑头两座岛：${days} 天凑齐 32 种`);
}

// ================= 浏览器 =================
const L = require('../tools/look/lib.js');
async function browser() {
  fs.mkdirSync(OUT, { recursive: true });
  const { s, base } = await L.serve(), b = await L.launch({ gpu: process.argv.includes('--gpu') }), errs = [];
  const open = async (o, set) => {
    const t = await L.open(b, base, Object.assign({ vp: { width: 440, height: 956 }, dsf: 1, gfx: '2d' }, o)), p = t.p; t.E = (f, a) => p.evaluate(f, a); errs.push(t.errs);
    await t.E(set => { const d = EchoWorld._debug(), E = d.E; E.S.settings.finds = true; E.S.settings.cards = false; E.S.settings.run = !!set.run; E.S.settings.ui = set.ui || 'zh'; if (set.finds) E.S.world.finds = set.finds;
      window.__said = []; const a0 = E.sayFile; E.sayFile = (u, t) => { __said.push([u, t]); return a0 ? Promise.resolve() : null; }; if (set.day) E.dayStr = () => set.day;
      if (set.course) { Object.defineProperty(E, 'course', { get: () => set.course, configurable: true }); Object.defineProperty(E, 'lang', { get: () => ({ script: { es: 'latin', ja: 'kana', zh: 'hanzi' }[set.course] }), configurable: true }); } }, set || {});
    t.st = () => t.E(() => { const E = EchoWorld._debug().E, c = document.getElementById('w-find'); return { coins: E.S.coins, f: E.S.world.finds || null, list: (EchoFinds._.state().cur || { list: [] }).list, card: c && c.classList.contains('show') ? c.innerText.replace(/\s+/g, ' ').trim() : '', said: __said.slice(), box: c ? (r => [r.left, r.top, r.right, r.bottom].map(Math.round))(c.getBoundingClientRect()) : null }; });
    // 站到一样东西旁边两格（都走得到的那一边），返回往哪个键走
    t.beside = (q, r) => t.E(([q, r]) => { const d = EchoWorld._debug(), go = (x, y) => { const c = d.M.grid[y] && d.M.grid[y][x]; return !!c && EchoMaps.WALK.includes(c) && !d.M.npcs.some(n => n.x === x && n.y === y); }; for (const [k, dir, dx, dy] of [['ArrowUp', 'up', 0, 1], ['ArrowLeft', 'left', 1, 0], ['ArrowRight', 'right', -1, 0], ['ArrowDown', 'down', 0, -1]]) { let g = true; for (let i = 1; i <= r; i++) g = g && go(q.x + dx * i, q.y + dy * i); if (g) return { k, dir, x: q.x + dx * r, y: q.y + dy * r }; } return null; }, [q, r]);
    t.take = async (q, hold) => { const a = await t.beside(q, 2) || await t.beside(q, 1); if (!a) return false; await t.tp(a.x, a.y, a.dir); await t.W(120); await p.keyboard.down(a.k); const r = await p.waitForFunction(id => !EchoFinds._.state().cur.list.some(x => x.id === id), q.id, { timeout: hold || 9000 }).then(() => true, () => false); await p.keyboard.up(a.k); return r; };
    return t;
  };
  const N1 = (list, c) => Object.fromEntries(list.map(k => [k, c || 1]));
  let t, p, st, q;

  // ---- 默认：自动测试的浏览器里关着 ----
  t = await L.open(b, base, { vp: { width: 440, height: 956 }, dsf: 1, gfx: '2d' }); await t.go('t1'); await t.W(300);
  ok(await t.p.evaluate(() => !EchoFinds.on() && !EchoFinds._.state().cur && !document.querySelector('.fd-go') && !EchoWorld._debug().E.S.world.finds), '自动测试的浏览器里默认关着');
  ok(await t.p.evaluate(() => { const E = EchoWorld._debug().E, w = Object.getOwnPropertyDescriptor(Navigator.prototype, 'webdriver'); const a0 = E.autoOff; E.autoOff = () => false; const a = EchoFinds.on(); E.S.settings.finds = false; const c = EchoFinds.on(); E.autoOff = a0; delete E.S.settings.finds; return a && !c && !!w; }), '平常的手机上默认开着；finds: false 关掉'); await t.ctx.close();

  // ---- 二维、走格子：踩上去就捡 ----
  t = await open({}, {}); p = t.p; await t.go('t1'); await t.W(300); await t.closeDlg(); st = await t.st(); ok(st.list.length === 5, 't1 有 5 样', st.list.length); ok(!st.f, '没捡之前存档里什么都没有'); q = st.list[0];
  ok(await t.take(q), '走格子踩上去就捡到了'); await t.W(260); st = await t.st(); const w0 = F.word(q.name, 'en');
  ok(st.coins === 502, '+2 金币', st.coins); ok(st.card.includes(w0.t) && st.card.includes(F.word(q.name, 'zh').t) && st.card.includes('新！') && st.card.includes('+2'), '卡片：词、意思、新！、+2', st.card); ok(st.said.length === 1 && st.said[0][0] === 'assets/finds/en/' + q.name + '.ogg' && st.said[0][1] === w0.t, '念了这个词', st.said);
  ok(st.f.got.join() === q.id && st.f.n[q.name] === 1 && st.f.c === 2 && st.f.d === await t.E(() => EchoWorld._debug().E.dayStr()), '存档里记下来了', st.f); ok(!st.list.some(x => x.id === q.id), '地上没有了'); ok(!(await t.dbg()).dlg && !(await t.dbg()).busy, '没有弹对话');
  await p.screenshot({ path: path.join(OUT, 'finds-2d.png') }); await t.W(2500); ok((await t.st()).card === '', '两秒多以后卡片收起来');
  await t.E(() => EchoGame.flush()); await p.reload(); await p.waitForSelector('[data-act=wEnter]'); await p.click('[data-act=wEnter]'); await p.waitForFunction(() => { try { return !!EchoWorld._debug().M && EchoWorld._debug().M.id === 't1' && EchoFinds._.state().cur; } catch (e) { return false; } });
  let r = await t.E(() => ({ f: EchoWorld._debug().E.S.world.finds, coins: EchoWorld._debug().E.S.coins, list: EchoFinds._.state().cur.list.map(x => x.id) })); ok(r.coins === 502 && r.f.got.join() === q.id && r.list.length === 4 && !r.list.includes(q.id), '重新打开：还在，今天不再出来', r);
  // 出去再回来也一样；手机日期往回调不会再长出来；第二天又有 5 样
  await t.go('r1'); await t.go('t1'); ok(await t.E(() => EchoFinds._.state().cur.list.length) === 4, '出去再回来还是 4 样');
  // 手机的日期：比存档记的早一天（往西飞、把钟往回拨一点）还算那一天；早得更多 = 以前调快过又调回来，照今天重新算，不然要等到那一天才又有东西
  r = await t.E(() => { const d = EchoWorld._debug(), E = d.E, f = E.S.world.finds, real = E.dayStr, keep = JSON.stringify(f), c9 = E.S.coins, n = () => { EchoFinds.onMap(d.M); return EchoFinds._.state().cur.list.length; }, R = {}, set = s => { E.dayStr = x => (x ? real(x) : s); };
    f.d = '2030-03-01'; set('2030-02-28'); R.one = n(); set('2030-02-27'); R.two = n(); f.d = '2031-01-01'; set('2030-12-31'); R.year = n(); set('2030-01-05'); f.c = 40; R.back = n(); EchoFinds._.take(EchoFinds._.state().cur.list[0], performance.now()); R.after = [f.d, f.got.length, f.c]; E.S.world.finds = JSON.parse(keep); E.S.coins = c9; E.dayStr = real; return R; });
  ok(r.one <= 5 && r.year <= 5 && r.two === 5 && r.back === 5, '日期往回调一天还算同一天，多于一天重新算', r); ok(r.after.join() === '2030-01-05,1,2', '误调到明年又调回来：今天照样有东西捡、照样给金币', r.after);
  r = await t.E(async () => { const d = EchoWorld._debug(), E = d.E; E.dayStr = () => '2099-01-01'; await new Promise(r => setTimeout(r, 3400)); const a = EchoFinds._.state().cur; EchoFinds._.take(a.list[0], performance.now()); return { day: a.day, n: a.list.length + 1, f: JSON.parse(JSON.stringify(E.S.world.finds)), coins: E.S.coins }; });
  ok(r.day === '2099-01-01' && r.n === 5 && r.f.d === '2099-01-01' && r.f.got.length === 1 && r.f.c === 2 && Object.values(r.f.n).reduce((a, c) => a + c, 0) === 2, '过了零点（不用换图）：又有 5 样，今天的重新数，种类留着', r); await t.ctx.close();

  // ---- 上限、礼物、对话里不捡、骑车不漏、话筒 ----
  t = await open({}, { day: '2030-05-05', finds: { s: 5, d: '2030-05-05', got: ['x:1'], c: 38, n: N1(F.LIST.slice(0, 7)), g: [] } }); p = t.p; await t.go('r1'); await t.W(300); await t.closeDlg();
  const balls = () => t.E(() => EchoWorld._debug().E.S.mon.balls), b0 = await balls();
  r = await t.E(n7 => { const s = EchoFinds._.state().cur, q = s.list[0]; q.name = n7; EchoFinds._.take(q, performance.now()); return EchoWorld._debug().E.S.coins; }, F.LIST[7]); ok(r === 502 && (await t.st()).f.c === 40, '第 20 样：金币到 40 上限', r);
  ok(await balls() === b0 + 5 && (await t.st()).f.g.join() === '8', '捡到 8 种：送 5 个回声球', [b0, await balls()]);
  const gold = () => t.E(() => [...document.querySelectorAll('#toasts .gold')].map(e => e.innerText).join()); ok(await gold() === '', '礼物的提示不和小卡片一起弹（会盖住刚学的词）', await gold()); await t.W(2500); ok(/8/.test(await gold()), '卡片收起来以后再说送了什么', await gold());
  r = await t.E(() => { const q = EchoFinds._.state().cur.list[0]; q.name = 'apple'; EchoFinds._.take(q, performance.now()); return EchoWorld._debug().E.S.coins; }); await t.W(200); st = await t.st(); ok(r === 502 && !st.card.includes('💰') && st.card.includes('×2'), '到了上限：还能捡，不给金币，卡片上不写', [r, st.card]); ok(await balls() === b0 + 5, '礼物只送一次');
  r = await t.E(() => { const d = EchoWorld._debug(), q = EchoFinds._.state().cur.list[0], m = d.M, c = EchoFinds._.state().cur; const n0 = c.list.length; c.px = null; EchoFinds.tick(performance.now(), m, [q.x, q.y], false); const a = EchoFinds._.state().cur.list.length === n0; c.px = q.x - .9; c.py = q.y; EchoFinds.tick(performance.now(), m, [q.x + .65, q.y], true); return [a, EchoFinds._.state().cur.list.length === n0 - 1]; }); ok(r[0], '对话、剧情的时候不捡'); ok(r[1], '骑车一帧跨过去：路过也算');
  r = await t.E(() => { const E = EchoWorld._debug().E; let w = 0; const d = EchoWorld._debug(), c = EchoFinds._.state().cur, n0 = c.list.length, q = c.list[0]; c.px = q.x - 9; c.py = q.y; EchoFinds.tick(performance.now(), d.M, [q.x + 9, q.y], true); return EchoFinds._.state().cur.list.length === n0; }); ok(r, '传送（一下子跳很远）中间的不算');
  await t.ctx.close();
  // 32 种凑齐 + 整页
  t = await open({}, { day: '2030-05-05', finds: { s: 5, d: '2030-05-04', got: ['a:1'], c: 40, n: N1(F.LIST.filter(k => k !== 'letter'), 3), g: [8, 16, 24] } }); p = t.p; await t.go('t0'); await t.W(300); await t.closeDlg();
  r = await t.E(() => { const E = EchoWorld._debug().E, q = EchoFinds._.state().cur.list[0], a = JSON.stringify(E.S.mon.bag); q.name = 'letter'; EchoFinds._.take(q, performance.now()); return [a, E.S.mon.bag, E.S.world.finds.g]; }); ok(r[1].superball >= 10 && r[1].revive >= 3 && r[2].join() === '8,16,24,32', '32 种凑齐：送礼物', r);
  await t.E(() => document.querySelector('[data-act=wMenu]').click()); await t.W(400); ok(await p.isVisible('.w-menu-words .fd-go') && !(await p.isVisible('.w-menu-grid .fd-go')), '竖屏：入口在单词表旁边'); await p.click('.w-menu-words .fd-go'); await t.W(400);
  r = await t.E(() => ({ h: document.querySelector('#sheet h2').innerText, n: document.querySelectorAll('#sheet .fd-i:not(.no)').length, no: document.querySelectorAll('#sheet .fd-i.no').length, next: document.querySelector('.fd-next').innerText })); ok(/32\/32/.test(r.h) && r.n === 32 && r.no === 0 && r.next.includes('32'), '凑齐以后的那一页', r); await t.ctx.close();

  // ---- 「捡到的东西」：横屏、英文界面、别的语言 ----
  for (const [course, ui, vp] of [['en', 'zh', [956, 440]], ['en', 'en', [440, 956]], ['es', 'zh', [440, 956]], ['ja', 'zh', [440, 956]], ['zh', 'en', [956, 440]]]) {
    const tag = course + '-' + ui; t = await open({ vp: { width: vp[0], height: vp[1] } }, { ui, course: course === 'en' ? '' : course, finds: { s: 5, d: '2030-05-05', got: [], c: 0, n: N1(F.LIST.slice(0, 13)), g: [8] } }); p = t.p; await t.go('t2'); await t.W(300); await t.closeDlg();
    r = await t.E(() => { const q = EchoFinds._.state().cur.list[0]; q.name = 'egg'; EchoFinds._.take(q, performance.now()); return 1; }); await t.W(500); st = await t.st(); const W = F.word('egg', course);
    ok(st.card.replace(/ /g, '').includes(W.seg.map(s => s.join('')).join('').replace(/ /g, '')) && (ui === course || st.card.includes(F.meanOf('egg', course, ui))), tag + ' 卡片', st.card); if (course !== 'en' && ui === 'zh') ok(!/egg/i.test(st.card), tag + ' 卡片不夹英语', st.card); if (ui === 'en' && course !== 'zh') ok(!CJK.test(st.card), tag + ' 卡片没有中文', st.card);
    ok(st.said[0][0] === 'assets/finds/' + course + '/egg.ogg' && st.said[0][1] === W.say, tag + ' 念的是这门课的', st.said);
    // 卡片从左边滑进来、2.2 秒后收走：机器忙的时候量到的是还没滑进来、或者已经收走的样子（左边 -12）。量之前把它定在亮着的位置
    await t.E(() => { document.getElementById('w-find').style.cssText += ';transition:none;transform:none;opacity:1;visibility:visible'; });
    r = await t.E(() => { const R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, c = R(document.getElementById('w-find')), hit = []; document.querySelectorAll('#world button, #world .w-hud > *, #world .w-note, #world .w-compass, #world .dexchip').forEach(e => { if (!e.offsetWidth || getComputedStyle(e).visibility === 'hidden') return; const q = R(e); if (q[0] < c[2] - 1 && q[2] > c[0] + 1 && q[1] < c[3] - 1 && q[3] > c[1] + 1) hit.push(e.id || e.className); }); const g = document.getElementById('w-goal'); return { hit, c, w: innerWidth, h: innerHeight, goal: g && g.offsetHeight ? Math.round(g.getBoundingClientRect().bottom - 12) : 0 }; }); ok(!r.hit.length && r.c[0] >= 0 && r.c[2] <= r.w && r.c[1] >= r.goal, tag + ' 卡片没压住按钮、顶栏', r); await p.screenshot({ path: path.join(OUT, 'finds-card-' + tag + '.png') });
    await t.E(() => document.querySelector('[data-act=wMenu]').click()); await t.W(400); const land = vp[0] > vp[1];
    ok(await p.isVisible(land ? '.w-menu-grid .fd-go' : '.w-menu-words .fd-go'), tag + ' 冒险菜单里有入口'); r = await t.E(() => { const s = document.getElementById('sheet'); return { more: s.scrollHeight - s.clientHeight, hs: [...s.querySelectorAll('button')].filter(b => b.offsetWidth).map(b => Math.round(b.getBoundingClientRect().height)) }; }); ok(r.more <= 2 && Math.min(...r.hs) >= 40, tag + ' 菜单不用滚，按钮都不矮于 40', r); await p.screenshot({ path: path.join(OUT, 'finds-menu-' + tag + '.png') });
    await p.click(land ? '.w-menu-grid .fd-go' : '.w-menu-words .fd-go'); await t.W(400);
    r = await t.E(() => ({ txt: document.getElementById('sheet').innerText, got: document.querySelectorAll('#sheet .fd-i:not(.no)').length, no: document.querySelectorAll('#sheet .fd-i.no').length, small: [...document.querySelectorAll('#sheet button')].filter(b => b.offsetHeight < 40).length, over: [...document.querySelectorAll('#sheet .fd-w')].filter(e => e.scrollWidth > e.parentElement.clientWidth).length, side: document.getElementById('sheet').scrollWidth - document.getElementById('sheet').clientWidth, loaded: getComputedStyle(document.querySelector('.fd-pic')).backgroundImage }));
    ok(r.got === 13 && r.no === 19 && (r.txt.match(/\?/g) || []).length === 19, tag + ' 13 种亮着、19 种是「?」', [r.got, r.no]); ok(!r.small && !r.over && r.side <= 0 && /pics\.webp/.test(r.loaded), tag + ' 放得下', r); if (ui === 'en' && course === 'en') ok(!CJK.test(r.txt), '英文界面整页没有中文', r.txt); if (course !== 'en' && ui === 'zh') ok(!/apple|orange|pear/i.test(r.txt) || course === 'es' && !/apple/i.test(r.txt), tag + ' 整页不夹英语', r.txt.slice(0, 300)); ok(!new RegExp('图' + '鉴|还在做|很快|coming soon', 'i').test(r.txt), tag + ' 没有不许写的话');
    await t.E(() => { __said.length = 0; }); await p.click('#sheet .fd-i[data-k=apple] .fd-hear'); ok((await t.st()).said.map(s => s[0]).join() === 'assets/finds/' + course + '/apple.ogg', tag + ' 点一下听读音'); await p.screenshot({ path: path.join(OUT, 'finds-page-' + tag + '.png') });
    await p.click('#sheet [data-act=wMenu]'); await t.W(300); ok(await p.isVisible('.w-menu-grid'), tag + ' 回到冒险菜单'); await t.ctx.close();
  }

  // ---- 出声走平常那条路：真的放配音文件；话筒在听就不放 ----
  t = await L.open(b, base, { vp: { width: 440, height: 956 }, dsf: 1, gfx: '2d' }); p = t.p;
  r = await p.evaluate(async () => { const E = EchoWorld._debug().E, p0 = HTMLMediaElement.prototype.play, log = []; HTMLMediaElement.prototype.play = function () { log.push(this.src.split('/').slice(-4).join('/')); return p0.call(this); }; const R = {}; let t0 = Date.now(); await E.sayFile('assets/finds/ja/egg.ogg', 'たまご'); R.ms = Date.now() - t0; R.a = log.slice(); return R; });
  ok(r.a.join() === 'assets/finds/ja/egg.ogg' && r.ms > 250 && r.ms < 4000, 'sayFile 放的是跟着安装包走的文件，放完才算完', r); await t.ctx.close();

  // 话筒在听：不放（别让识别听到）；听完了照样放。识别换成假的（真的走哪条路要看服务器答没答，每次不一样）
  t = await L.open(b, base, { vp: { width: 440, height: 956 }, dsf: 1, gfx: '2d' }); p = t.p;
  r = await p.evaluate(async () => { const E = EchoWorld._debug().E, p0 = HTMLMediaElement.prototype.play, log = []; HTMLMediaElement.prototype.play = function () { log.push(this.src.split('/').pop()); return p0.call(this); }; let end = null; EchoTalk.localSR = () => true; EchoTalk.listenOnce = () => new Promise(z => { end = z; }); E.S.settings.mode = 'sr'; const pr = E.recognize(() => {}, ['apple']); const on = !!end; await E.sayFile('assets/finds/en/apple.ogg', 'apple'); const a = log.length; end({ text: 'apple' }); await pr; await E.sayFile('assets/finds/en/apple.ogg', 'apple'); return [on, a, log.length]; });
  ok(r.join() === 'true,0,1', '话筒在听的时候不出声，听完了照样出', r); await t.ctx.close();

  // ---- 三维：跑过去捡；东西画出来了、捡完没了；换地图不漏显存 ----
  for (const look of ['new', '']) {
    const tag = look ? '新画风' : '老三维'; t = await open({ gfx: 'low', look }, { run: true, day: '2030-05-05' }); p = t.p; await t.go('t1'); await t.W(600); await t.closeDlg(); st = await t.st(); const kind = await t.dbg(); ok(kind.kind === '3d' && (look ? kind.look !== '' || kind.using !== '' : true), tag + ' 开着', kind);
    if (look) { const i = await t.E(() => { const R = EchoWorld._debug().R, o = R.look3 || R; return R.probe ? (R.probe().finds || []).length : -1; }); ok(i === 5 || i === -1, tag + ' 画了 5 样', i); }
    ok(await t.take(st.list[1], 25000), tag + '：跑过去就捡到了'); await t.W(250); await p.screenshot({ path: path.join(OUT, 'finds-3d-' + (look || 'old') + '.png') }); r = await t.st(); ok(r.coins === 502 && r.list.length === 4, tag + ' 金币、地上少一样', [r.coins, r.list.length]);
    if (look) {   // 站在这张图上过了零点：同一个编号换成了别的东西，网格也要跟着换（不能捡的是苹果、看着是钥匙）
      const same = () => t.E(() => { const R = EchoWorld._debug().R, f = (R.look3 || R).probe().finds, L = EchoFinds._.state().cur.list; return { ok: f.length === L.length && L.every(q => f.some(z => z[3] === q.name && Math.abs(z[0] - q.x - .5) < .01 && Math.abs(z[2] - q.y - .5) < .01)), f, L: L.map(q => [q.name, q.x, q.y]) }; });
      await p.waitForFunction(() => !EchoFinds._.state().fly); await t.W(300); ok((await same()).ok, '画的就是地上那几样', await same()); await t.E(() => { EchoWorld._debug().E.dayStr = () => '2030-05-06'; }); await p.waitForFunction(() => EchoFinds._.state().cur.day === '2030-05-06', null, { timeout: 15000 }); await t.W(1500); r = await same(); ok(r.ok && r.L.length === 5, '过了零点：模型跟着换成新的那几样', r);
    }
    const geo = async () => { await t.W(700); return (await t.info()).geo; }; await t.go('r1'); await geo(); await t.go('t1'); const g1 = await geo(); for (let i = 0; i < 3; i++) { await t.go('r1'); await geo(); await t.go('t1'); } const g2 = await geo(); ok(g2 <= g1 + 3, tag + ' 来回换地图，几何体不越攒越多', [g1, g2]); await t.ctx.close();
  }
  ok(errs.flat().length === 0, '没有脚本错误', errs.flat()); await b.close(); s.close();
}
(async () => { data(); if (!process.argv.includes('--data')) await browser(); console.log(fails ? `\n❌ ${fails} / ${n} 条没过` : `\n✅ 全部通过（${n} 条）`); process.exit(fails ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
