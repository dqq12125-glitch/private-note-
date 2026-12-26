// 「去用一下」（tools/teach/TEACH.md §11「去用一下」、§2.1 开场；teach/errand.js）：node tests/teach-errand.test.js [--node 只跑 A] [--only=open,road,isle1,lesson,all,fightback,not] [--combo=en-port,es-land] [--gpu]
//   A 不开浏览器：第 0、1 座岛每一节的「去用一下」是谁、在哪、哪种（说了才给 / 听了再选）、给什么；在哪演（大地图 / 上课的画面）；
//     每种东西都给得出来、只给一次（伙伴、路、包里的东西、金币、钓竿、那个人旁边多一样东西）；人旁边哪一格；
//     说错了 / 挑错了他照错的做、马上能改（真的内容）；欠着的「去用一下」今天不去也不锁死；开场在四门语言里哪一步挑贝壳
//   B 浏览器（?teach=1、新画风、window.__echoLive = true）：
//     open   第 1 节的「去用一下」= 开场：选样子 → 换到大地图 → 脚印跑过去 → 回声博士先开口 → 挑贝壳 → 说了贝壳打开、有了伙伴
//            → 和博士的小怪兽练三下 → 岛门口守卫问「你从哪儿来」→ [今天够了][现在就学]；老开场的旗标都写上了
//     road   第 2 节：守卫 Hugo（听了再选，先挑错一张他照错的做、再挑对）→ 他让到路边、1 号路开了 → 1 号路最北头要徽章
//     isle1  第 1 座岛第 1 节：Lucy 旁边多出一摞书（3D 里看得见）
//     lesson 走不了大地图（省电档 / 强制）：在上课的画面里演，内容一样，东西照样给
//     all    第 0、1 座岛剩下的 7 节一节一节走：包里的东西、钓竿、金币、人旁边多一样东西（屋里那节在上课的画面里演）
//     not    [今天不去]：一直在；点了今天首页不再催，下次见到那个人照样能说
//   zh→en（中文界面学英语）和 en→es（英语界面学西语），竖屏、横屏
//   截图 tests/screenshots/teach-errand/，e1-… 起名；同时抄一份到系统的临时文件夹（开头打印在哪）
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = n => !ONLY.length || ONLY.includes(n);
// --combo=en-port,es-land：只跑这几种（课-屏幕）
const COMBO = (process.argv.find(a => a.startsWith('--combo=')) || '').slice(8).split(',').filter(Boolean), combo = (c, v) => !COMBO.length || COMBO.includes(c + '-' + v);
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900))); if (!c) fails++; return c; };

// ---------- A 不开浏览器 ----------
const Course = require('../teach/course.js'), Know = require('../teach/know.js'), Plan = require('../teach/plan.js'), G = require('../teach/dialog.js'), ER = require('../teach/errand.js');
['en', 'es', 'ja', 'zh'].forEach(l => require('../teach/data/' + l + '.js'));
const C = Course.get('en');
const BATCH = ['0.1', '0.2', '0.3', '0.4', '0.5', '1.1', '1.2', '1.3', '1.4', '1.5'];

if (!ONLY.length || want('node')) {
  console.log('—— A 不开浏览器 ——');
  // 每一节：谁、在哪、哪种、给什么
  const inf = {}; BATCH.forEach(id => { inf[id] = ER.info(C, id); });
  ok(BATCH.every(id => inf[id] && inf[id].who && inf[id].map && inf[id].npc && inf[id].talk === 'en.' + id + '.use'), '第 0、1 座岛 10 节都有「去用一下」：谁、哪张图、哪个人（spine.json 的 errand、单元的 cast）', BATCH.filter(id => !(inf[id] && inf[id].map)));
  const shapes = BATCH.map(id => inf[id].shape);
  ok(shapes.includes('say') && shapes.includes('pick') && BATCH.every(id => (inf[id].shape === 'pick') === !!(C.lesson(id).errand || {}).pick), '两种样子都有：说了才给（4 句来回）、听了再选（计划里写了 errand.pick 的）', BATCH.map(id => id + ':' + inf[id].shape).join(' '));
  ok(inf['0.1'].opening && inf['0.1'].in === 'partner' && inf['0.1'].who === 'echo', '第 1 节：回声博士，开场，给伙伴');
  ok(inf['0.2'].in === 'road' && inf['0.2'].gift.to === 'r0' && inf['0.2'].who === 'hugo', '第 2 节：守卫 Hugo，开 1 号路');
  ok(inf['0.3'].in === 'bag' && inf['0.3'].gift.item === 'antidote' && inf['0.4'].in === 'rod' && inf['1.3'].gift.coins === 20 && inf['1.5'].gift.item === 'potion', '包里的东西、钓竿、金币', ['0.3', '0.4', '1.3', '1.5'].map(id => inf[id].in + '/' + inf[id].thing));
  ok(['0.5', '1.1', '1.2', '1.4'].every(id => inf[id].in === 'world' && inf[id].gift.prop), '那个人旁边多一样东西（props3d.js 的模型）', ['0.5', '1.1', '1.2', '1.4'].map(id => inf[id].gift.prop));
  // 计划里没写在表里的东西：world 用 thing 的名字当模型，bag 用它当道具
  const fake = { lesson: () => ({ id: '9.9', z: 9, use: 'u', errand: { who: 'x', change: { in: 'world', thing: 'lantern' } } }), get: () => ({ who: 'x' }), units: [] };
  ok(ER.info(fake, '9.9').gift.prop === 'lantern', '表里没有的东西：模型就用计划里的名字');

  // 在哪演
  const W = o => ER.where(Object.assign({ world: true, tier: 'high', starter: true, reached: true, ready: '3d' }, o));
  ok(W({}) === 'world' && W({ opening: true, starter: false, reached: false }) === 'world', '能走就在大地图上演（开场还没有伙伴、没到过也行）');
  ok(W({ world: false }) === 'lesson' && W({ tier: '2d' }) === 'lesson' && W({ tier: 'low' }) === 'lesson' && W({ ready: '' }) === 'lesson' && W({ ready: 'old' }) === 'lesson' && W({ reached: false }) === 'lesson' && W({ starter: false }) === 'lesson' && W({ shows: false }) === 'lesson',
    '走不了就在上课的画面里演：没有大地图、2D、省电档、6 秒没画好、经典画面、那座岛没到过、还没有伙伴、东西在这张图上画不出来（屋里）');

  // 给东西：每种都给得出来、只给一次
  const hand = () => { const h = { items: [], starters: 0 }; h.addItem = (id, n) => h.items.push(id + 'x' + n); h.giveStarter = () => { h.starters++; return { sp: 'bubbly' }; }; h.spot = () => ({ map: 't1', x: 7, y: 9, yaw: .5 }); return h; };
  {
    const S = { coins: 100, teach: { v: 1 } }, h = hand();
    const a = ER.grant(S, inf['0.1'], h), b = ER.grant(S, inf['0.1'], h);
    ok(a.fresh && a.rec.in === 'partner' && a.rec.sp === 'bubbly' && !b.fresh && h.starters === 1, 'partner：给一只伙伴，再来不再给', [a, b, h.starters]);
    const r = ER.grant(S, inf['0.2'], h);
    ok(r.fresh && r.rec.to === 'r0' && ER.roadOpen(S, 'r0') && !ER.roadOpen({ teach: {} }, 'r0'), 'road：1 号路开了（守卫让到路边，存在 S.teach.err）');
    ER.grant(S, inf['0.3'], h); ER.grant(S, inf['0.4'], h); ER.grant(S, inf['1.5'], h); ER.grant(S, inf['0.3'], h);
    ok(h.items.join() === 'antidotex1,rodx1,potionx1', 'bag / rod：薄荷茶、旧钓竿、药水各放进包里一次', h.items);
    const c0 = S.coins, k = ER.grant(S, inf['1.3'], h); ER.grant(S, inf['1.3'], h);
    ok(k.fresh && S.coins === c0 + 20 && k.rec.coins === 20, 'bag 金币：+20，只给一次', [c0, S.coins]);
    const w = ER.grant(S, inf['1.1'], h), g1 = ER.gifts(S, 't1', 1000, { '1.1': 700 }), g0 = ER.gifts(S, 't0', 1000, {});
    ok(w.fresh && w.rec.prop === 'books' && w.rec.map === 't1' && g1.length === 1 && g1[0].kind === 'books' && g1[0].x === 7 && g1[0].k > 0 && g1[0].k < 1 && !g0.length, 'world：Lucy 旁边多一摞书（gifts 只在那张图上，刚开始的时候正在冒出来）', [w, g1]);
    ok(ER.gifts(S, 't1', 5000, { '1.1': 700 })[0].k === 1 && ER.gifts(S, 't1', null, null)[0].k === 1, 'world：冒完了就一直摆在那儿（下次进来、重开 App 都在）');
    ok(Object.keys(S.teach.err).sort().join() === '0.1,0.2,0.3,0.4,1.1,1.3,1.5', '给过的都记在 S.teach.err[第几节]', Object.keys(S.teach.err));
  }
  // 人旁边哪一格
  {
    const grid = ['#####', '#...#', '#.N.#', '#...#', '#####'], n = { x: 2, y: 2 };
    const b1 = ER.beside(grid, '.N', n, [{ x: 2, y: 3 }]), b2 = ER.beside(grid, '.N', n, [{ x: 3, y: 2 }]);
    ok(b1 && b1.x === 3 && b1.y === 2 && b2 && b2.x === 1 && b2.y === 2 && ER.beside(['###', '#N#', '###'], '.N', { x: 1, y: 1 }, []) === null, '东西摆在那个人左右，不摆在主角站的那格、不摆在墙里', [b1, b2]);
  }
  // 说错了 / 挑错了：他照错的做，马上能改（真的内容）
  {
    const own = { name: 'Leo', COUNTRY: 'country.brazil' }, d = G.create('en.0.2.use', { course: C, own, rng: () => .3 });
    let t = d.turn(); const r1 = d.hear(['I am from Brazil']);
    t = d.turn(); const say2 = t.say && t.say.t, r2 = d.hear(['no I am from Brazil']);
    d.turn(); d.hear(['where are you from']);
    t = d.turn(); const w = d.pick(t.pick.cards.findIndex(c => c.id === 'country.japan')), r = d.pick(t.pick.cards.findIndex(c => c.id === 'country.canada'));
    ok(r1.ok && /Peru|Chile/.test(say2) && !/Brazil/.test(say2) && r2.ok && /Brazil! Oh! Sorry!/.test(r2.react.map(x => x.t).join()), '说了才给（0.2）：他记错了你从哪儿来（「秘鲁对吧？」），你说「不，我从巴西来」，他改口道歉', [say2, r2.react]);
    ok(!w.ok && w.did === 'country.japan' && w.again && r.ok && r.did === 'country.canada' && /Canada/.test(r.react[0].t) && r.done && r.openq && /How are you/.test(r.openq.t), '听了再选（0.2）：挑错了他照错的做（did）、再说一遍，马上能改；挑对了他接着往下，最后下一个人问一句还不会的', [w.did, r.did, r.openq && r.openq.t]);
    const e = G.create('en.1.3.use', { course: C, own, rng: () => .3 });
    t = e.turn(); const pw = e.pick(0), pr = e.pick(1);
    e.turn(); e.hear(['three bags please']);
    t = e.turn(); const two = t.say.t, rn = e.hear(['two']);
    const retry = e.turn()?.node, three = e.hear(['no three please']);
    ok(!pw.ok && pw.did === 'n.2' && pr.ok && /Two/.test(two) && !rn.ok && rn.band === 'near' && rn.diff[0].said === 'two' && rn.diff[0].t === 'three' && retry === 'b' && three.ok && /Three! Okay!/.test(three.react.map(x => x.t).join()) && e.turn()?.node === 'c', '1.3：挑成两个他照两个，说错数量要留在原轮，改成三个才继续', [pw.did, two, rn.diff, retry, three.react]);
  }
  // 欠着的「去用一下」：上完了才欠；今天不去也不锁死，下次见到那个人照样能说
  {
    const S = { teach: { v: 1, who: 'adult', own: { name: 'Leo' }, done: {} } };
    let now = 1e12; const K = Know.create(() => S.teach, { now: () => now }), P = Plan.create({ course: C, know: K });
    ok(!P.owes('0.2'), '还没上：不欠');
    C.lessons.slice(0, 2).forEach(l => { S.teach.done[l.id] = { a: K.day(), b: K.day() }; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); });
    S.teach.did = K.day(); S.teach.done['0.1'].u = K.day();
    ok(P.owes('0.2') && ER.owed(P, '0.2') && P.today().kind === 'use', '上完了：欠着一次，首页「去告诉 Hugo」', P.today());
    S.teach.at = { l: '0.2', d: K.day(), run: { v: C.v || 0, job: { kind: 'use', lesson: '0.2', talk: 'en.0.2.use' }, q: [] } };   // 说到一半
    ok(P.today().kind === 'use' && P.today().resume, '说到一半：首页接着说（上课那套的老规矩）');
    P.notToday();
    ok(P.owes('0.2') && P.today().kind !== 'use' && !S.teach.at, '今天不去：首页今天不再催，但还欠着（遇到 Hugo 照样能说）', P.today());
    now += 86400000 * 1.2;
    ok(P.today().kind === 'use' || P.owes('0.2'), '第二天：还在（不锁死）');
    P.used('0.2', { turns: [] });
    ok(!P.owes('0.2'), '去过了：不再欠');
  }
  // 开场在四门语言里哪一步挑贝壳、哪一步说完贝壳打开
  {
    const r = {}; ['en', 'es', 'ja', 'zh'].forEach(l => { r[l] = ER.shellSteps(Course.get(l), l + '.0.1.use'); });
    ok(r.en.pick === 'c' && r.en.open === 'c' && r.es.pick === 'd' && r.es.open === 'e' && r.ja.pick === 'c' && r.ja.open === 'd' && r.zh.pick === 'd' && r.zh.open === 'f', '开场：四门语言各在对着贝壳说话以前挑贝壳、最后一步说完打开', r);
  }
  // 北口的守卫 Hugo：新教学以前就有徽章的老存档，0.2 没做也不许把人挡在镇子里；做过了、有徽章了就走开（他只会说「要有你好徽章」）
  {
    const gate = (badges, err) => {
      const E = { S: { mon: { badges }, teach: { err } }, teach: {} }, n = { id: '2', role: 'guard', x: 9, y: 1, ox: 9, oy: 1, face: 'down', home: 'down' };
      ER.install(E); E.teach.mapFix({ id: 't0', npcs: [n] });
      return E.teach.guard(n, { id: 't0' }) === null ? 'gone' : n.x === 10 && n.y === 3 ? 'aside' : 'block';
    }, road = { '0.2': { in: 'road', to: 'r0' } }, r = [gate({}, {}), gate({}, road), gate({ 0: 1 }, {}), gate({ 0: 1 }, road)];
    ok(r.join() === 'block,aside,aside,gone', 'Hugo：都没有 → 挡着；做过 0.2 → 站路边；老存档只有徽章 → 站路边等他；两样都有 → 走开', r);
  }
  // 浏览器那边的样子：关着的时候老游戏一个字不变（只有 E.teach 在才走）
  {
    const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const w = src('world.js'), s = src('story.js'), m = src('monsters.js'), a = src('teach/app.js');
    ok(/E\.teach && E\.teach\.guard \?/.test(w) && /if \(E\.teach && E\.teach\.mapFix\)/.test(w) && /E\.teach && E\.teach\.talkTo && E\.teach\.talkTo\(f\.n, M\)/.test(w) && /gifts: E\.teach && E\.teach\.gifts \?/.test(w), 'world.js：守卫、地图、说话、多出来的东西都只在 E.teach 在的时候走');
    ok(/if \(C\.E\.teach && window\.TeachErrand\)/.test(s) && /turns: opts\.turns \|\| 0/.test(m) && /'bridge', 'errand', 'home'/.test(a) && /TeachErrand\.install\(E\)/.test(a), 'story.js 开场接 TeachErrand.enter；对战的 turns 平常是 0；app.js 加载、装上');
  }
}

// ---------- B 浏览器 ----------
if (process.argv.includes('--node') || (ONLY.length === 1 && ONLY[0] === 'node')) { console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0); }
(async () => {
  const L = require('../tools/look/lib'), { s, base } = await L.serve(), br = await L.launch({ gpu: process.argv.includes('--gpu') });
  const OUT = path.join(__dirname, 'screenshots', 'teach-errand'), SHOW = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-teach-show-'));
  fs.mkdirSync(OUT, { recursive: true }); console.log('（截图另抄一份在 ' + SHOW + '）');
  let shotN = 0;
  const VIEWS = { port: { width: 390, height: 844 }, land: { width: 844, height: 390 } };
  // o = { course 'en'|'es', ui 'zh'|'en', fresh 还没有伙伴, ask 以前就在用、没选过大人的样子, lessons 上过几节, gfx, visited, extra(sv) }
  async function open(view, o) {
    o = o || {};
    const course = o.course || 'en', ui = o.ui || 'zh';
    const ctx = await br.newContext({ viewport: VIEWS[view], deviceScaleFactor: 1.5, hasTouch: false }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(60000);
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); });
    const sv = L.SAVE(o.gfx || 'high', {});
    sv.settings.ui = ui;
    if (o.fresh) {
      sv.mon.box = []; sv.mon.team = []; sv.mon.dex = {};
      sv.world.flags = {}; sv.world.map = 't0'; sv.world.x = 9; sv.world.y = 18;
      delete sv.player.gender; delete sv.player.name;
    }
    if (o.visited) Object.assign(sv.world.visited, o.visited);
    sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, 'adult', { look: !o.ask });   // 选过样子的大人；没选过的去之前会问一次（见第 2 节 port）
    if (o.extra) o.extra(sv);
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([x, c, w]) => {
      localStorage.setItem('echo-who', w); localStorage.setItem('echo-island-v1' + (c === 'en' ? '' : '@' + c), JSON.stringify(x)); localStorage.setItem('echo-teach', 'on');
      if (c !== 'en') localStorage.setItem('echo-course', c); else localStorage.removeItem('echo-course');
    }, [sv, course, WHO.box('adult')]);
    await p.goto(base + '/index.html?teach=1&look=new&live=1');
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && EchoTeach.plan && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.teach.talkTo && window.TeachErrand, null, { timeout: 90000 });
    // 上过几节（整节，那一节的回声都说过）
    await p.evaluate(n => {
      const Cc = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S;
      S.teach.own.COUNTRY = Object.keys(Cc.data.own.country)[0];
      Cc.lessons.slice(0, n).forEach(l => { S.teach.done[l.id] = { a: K.day(), b: K.day() }; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); });
      if (n) S.teach.did = K.day();
      EchoTeach.save();
      window.__echoLive = true;
      // 说话：照这一步该说的说（带空格的填上名字、国家、数）
      const fill = s => String(s || '').replace(/\{NAME(?::[A-Za-z]+)?\}/g, 'Leo').replace(/\{COUNTRY(?::[A-Za-z]+)?\}/g, () => (Cc.word(S.teach.own.COUNTRY) || {}).t || 'Brazil')
        .replace(/\{N(?::[A-Za-z]+)?\}/g, () => (Cc.word('n.3') || {}).t || '3').replace(/\{[A-Z]+\d?(?::[A-Za-z]+)?\}/g, 'x');
      TeachLesson.T.hear((exp, st) => { if (exp) return fill(exp); if (st && st.show) { const e = Cc.view(st.show, S.teach.own.form); if (e && e.t) return fill(e.t); } return 'hello'; });
      TeachLesson.T.fast(true);
    }, o.lessons == null ? 1 : o.lessons);
    const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
    const t = {
      ctx, p, errs, W, E, view, course, ui,
      log: () => E(() => TeachErrand.T.log.slice()),
      async shot(name) {
        const f = 'e' + (++shotN) + '-' + name + '-' + course + '-' + view + '.png';
        try { await p.screenshot({ path: path.join(OUT, f), timeout: 90000 }); } catch (e) { console.log('  （截图没拍成：' + f + '）'); return f; }
        fs.copyFileSync(path.join(OUT, f), path.join(SHOW, f));
        return f;
      },
      until: (f, a, ms) => p.waitForFunction(f, a, { timeout: ms || 60000, polling: 120 }).then(() => true, () => false),
      state: () => E(() => { const s = TeachLesson.T.state(); return { kind: s.kind, view: s.view, waiting: s.waiting, busy: s.busy }; }),
      tap: w => E(x => TeachLesson.T.tap(x), w),
      world: () => E(() => { try { const d = EchoWorld._debug(); return { map: d.M.id, x: d.PL.x, y: d.PL.y, scr: EchoTeach.E.RT.scr, busy: d.busy, using: d.R && d.R.using ? d.R.using() : '' }; } catch (e) { return null; } }),
      modal: () => E(() => { const m = document.getElementById('modal'); if (m && !m.hidden) { const b = m.querySelector('button.btn, button'); if (b) { b.click(); return true; } } return false; }),
    };
    return t;
  }
  // 上课那套往下走：要说的、要挑的点「对的」；onState(状态) 给 true 就停下来交给外面；到收尾那一页停
  async function drive(t, o) {
    o = o || {};
    for (let i = 0; i < 400; i++) {
      const st = await t.state();
      if (o.stop && await o.stop(st)) return st;
      if (st.kind === 'end' && st.waiting) return st;
      if (!st.busy && o.idleOk && await o.idleOk()) return st;
      if (st.waiting && st.kind !== 'end') {
        if (o.onWait && await o.onWait(st)) { await t.W(200); continue; }
        await t.tap('right!');
      }
      await t.W(150);
    }
    return t.state();
  }
  // 练习赛：选招、答（自评点「念对了」、选的点对的），一直到回到大地图
  async function fight(t, shot) {
    let shotDone = false;
    for (let i = 0; i < 200; i++) {
      const s = await t.E(() => ({ battle: document.body.classList.contains('scr-battle'), B: !!(window.MonsterGame && MonsterGame._b && MonsterGame._b()) }));
      if (!s.battle && !s.B) return true;
      if (await t.modal()) { await t.W(300); continue; }
      const did = await t.E(() => {
        const B = MonsterGame._b(); if (!B) return 'none';
        const end = document.querySelector('#b-panel [data-act=bEnd], #battle [data-act=bEnd]'); if (end) { end.click(); return 'end'; }
        if (B.def && !B.def.done) { const k = B.def.opts.findIndex(o => o.c), b = document.querySelectorAll('#b-panel [data-act=bDef]')[k]; if (b) { b.click(); return 'def'; } }
        if (B.turn === 'me') { const b = document.querySelector('#b-panel [data-act=bMove]'); if (b) { b.click(); return 'move'; } }
        if (B.turn === 'task' && B.task) {
          const T = B.task;
          if (T.kind === 'ult' || T.listen) { const k = (T.lopts || T.opts || []).findIndex(o => o.c); const b = document.querySelector('#b-panel [data-act=' + (T.listen ? 'bLOpt' : 'bOpt') + '][data-i="' + k + '"]'); if (b) { b.click(); return 'opt'; } }
          const r = document.querySelector('#b-panel [data-act=bRate][data-v="2"]') || document.querySelector('#b-panel [data-act=bSelf]') || document.querySelector('#b-panel [data-act=bSelfDone]'); if (r) { r.click(); return 'rate'; }
        }
        return 'wait';
      });
      if (did === 'move' && !shotDone && shot) { await t.W(900); await shot(); shotDone = true; }
      await t.W(did === 'wait' ? 300 : 700);
    }
    return false;
  }

  try {
    // ---------- 开场（第 1 节的「去用一下」）：zh→en 竖屏横屏，en→es 竖屏横屏 ----------
    if (want('open')) for (const [course, ui, view] of [['en', 'zh', 'port'], ['en', 'zh', 'land'], ['es', 'en', 'port'], ['es', 'en', 'land']]) {
      if (!combo(course, view)) continue;
      console.log('\n—— 开场（' + ui + '→' + course + '，' + view + '）——');
      const t = await open(view, { course, ui, fresh: true, lessons: 1 });
      const tag = ui + '→' + course + ' ' + view + '：';
      ok(await t.E(() => EchoTeach.plan.owes('0.1') && EchoTeach.today().kind === 'use'), tag + '第 1 节上完了：首页是「去告诉回声博士」');
      await t.E(() => { TeachErrand.T.fast = false; EchoTeach.errand('0.1'); });
      // 选样子（两张图，不写男孩女孩）
      const pick = await t.until(() => document.querySelectorAll('#teach-errand .te-er-pick .te-tag').length === 2, null, 30000);
      ok(pick && await t.E(() => !/男孩|女孩|boy|girl|chico|chica/i.test(document.querySelector('#teach-errand .te-er-pick').innerText)), tag + '先选样子：两张图，不写男孩女孩');
      if (pick) { await t.shot('look'); await t.E(() => document.querySelectorAll('#teach-errand .te-er-pick .te-tag')[1].click()); }
      ok(await t.E(() => EchoGame.S.player.gender === 'girl'), tag + '选了第二张：女孩的样子');
      // 跑过去：只有脚印，没有字
      const feet = await t.until(() => { const f = document.querySelector('#teach-errand .te-er-feet'); return f && !f.hidden; }, null, 60000);   // 要等新地图画出来才亮脚印：机器忙时 20 秒不够
      if (feet) await t.shot('run');
      const w0 = await t.world();
      ok(feet && w0 && w0.map === 't0' && await t.E(() => { const f = document.querySelector('#teach-errand .te-er-feet'), k = f.querySelectorAll('.te-er-task'); return k.length === 1 && k[0].textContent.trim() && f.innerText.trim() === k[0].innerText.trim(); }), tag + '换到大地图（小镇的沙滩），脚印旁边只写一句要去做什么', w0);
      ok(await t.E(() => !!document.querySelector('#teach-errand .te-er-not') && document.querySelector('#world').classList.contains('w-teach')), tag + '[今天不去] 一直在；HUD、摇杆收起来');
      // 回声博士先开口
      const talk = await t.until(() => TeachLesson.T.state().kind === 'talk', null, 30000);
      const met = (await t.log()).find(x => /^met:/.test(x));
      ok(talk && met === 'met:echo', tag + '跑到回声博士跟前，她先开口（上课那套：风筝、🎤、再说一遍、慢一点、看提示）', await t.log());
      if (talk) { await t.W(600); await t.shot('talk'); }
      ok(await t.E(() => { const el = document.querySelector('#teach-errand .te-world'); if (!el) return false; const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(el).backgroundColor), p4 = m ? m[1].split(',')[3] : '', al = !m ? 0 : p4 == null ? 1 : +p4; const cv = [...document.querySelectorAll('#world canvas')].some(c => c.offsetWidth > 100); return al < 0.2 && cv; }), tag + '上面是透明的：看得见 3D 里的人', await t.E(() => { const el = document.querySelector('#teach-errand .te-world'); const cs = el && getComputedStyle(el); return { cls: el && el.className, bg: cs && cs.backgroundColor, img: cs && cs.backgroundImage.slice(0, 60), cv: [...document.querySelectorAll('#world canvas')].map(c => c.id + ':' + c.offsetWidth) }; }));
      // 挑贝壳 → 说了它就打开
      let shellShot = false;
      await drive(t, {
        stop: async () => (await t.log()).includes('give:partner'),
        onWait: async () => {
          const n = await t.E(() => document.querySelectorAll('#teach-errand .te-er-cover .te-tag').length);
          if (n !== 3) return false;
          if (!shellShot) { shellShot = true; await t.shot('shells'); }
          await t.E(() => document.querySelectorAll('#teach-errand .te-er-cover .te-tag')[2].click());
          return true;
        },
      });
      // 挑贝壳的那一下没有 waiting（盖在上面），在这儿补点
      for (let i = 0; i < 40 && !(await t.log()).includes('give:partner'); i++) {
        if (await t.E(() => document.querySelectorAll('#teach-errand .te-er-cover .te-tag').length === 3)) { if (!shellShot) { shellShot = true; await t.shot('shells'); } await t.E(() => document.querySelectorAll('#teach-errand .te-er-cover .te-tag')[2].click()); }
        const st = await t.state(); if (st.waiting && st.kind !== 'end') await t.tap('right!');
        await t.W(200);
      }
      const L1 = await t.log();
      ok(shellShot && L1.includes('shell:2') && L1.includes('give:partner'), tag + '三个贝壳点一个，对着它说了，它就打开', L1);
      const mon = await t.E(() => ({ box: EchoGame.S.mon.box.map(m => m.sp), starters: MonsterGame.STARTERS }));
      ok(mon.box.length === 1 && mon.box[0] === mon.starters[2], tag + '有了伙伴：第三个贝壳里的那只', mon);
      await t.W(500); await t.shot('partner');
      // 练三下（输赢都一样往下走）
      const inFight = await t.until(() => document.body.classList.contains('scr-battle'), null, 30000);
      ok(inFight && await t.E(() => document.body.classList.contains('battle-live')), tag + '和博士的小怪兽练三下：在大地图上原地打');
      const moves = await t.E(() => { const B = MonsterGame._b(); return B ? B.turns : 0; });
      ok(moves === 3, tag + '练习赛三下就收（turns 3）', moves);
      ok(await fight(t, () => t.shot('practice')), tag + '练完回到大地图');
      // 打完以后可能还有弹窗（升级……）、对话框：点掉，等走到门口
      const tf = Date.now(), seen = [];
      for (let i = 0; i < 120; i++) {
        const lg = await t.log(); lg.slice(-3).forEach(x => { if (!seen.some(y => y[0] === x)) seen.push([x, Date.now() - tf]); });
        if (lg.includes('gate')) break;
        const st = await t.E(() => { const d = document.getElementById('w-dlg'); return { dlg: !!(d && !d.hidden), live: document.body.classList.contains('battle-live'), scr: EchoTeach.E.RT.scr }; });
        if (!seen.some(y => y[0] === JSON.stringify(st))) seen.push([JSON.stringify(st), Date.now() - tf]);
        if (!(await t.modal()) && st.dlg) await t.E(() => { const b = document.querySelector('#world [data-act=wA]'); if (b) b.click(); });
        await t.W(400);
      }
      console.log('    （打完到门口 ' + (Date.now() - tf) + ' 毫秒）', JSON.stringify(seen));
      // 岛门口：守卫远远问一句，收尾那一页
      const end = await t.until(() => { const s = TeachLesson.T.state(); return s.kind === 'end' && !!s.waiting; }, null, 40000);
      if (!end) console.log('  （诊断）', JSON.stringify(await t.E(() => ({ st: TeachLesson.T.state(), log: TeachErrand.T.log.slice(-12), scr: EchoTeach.E.RT.scr, box: !!document.getElementById('teach-errand'), boxHidden: (document.getElementById('teach-errand') || {}).hidden, busy: TeachLesson.busy }))));
      const w1 = await t.world();
      ok(end && w1 && w1.map === 't0' && w1.y <= 8, tag + '走到岛的门口（看得见北口的守卫）', w1);
      const page = await t.E(() => { const el = document.querySelector('#teach-errand .te-er-les'); return { txt: el ? el.innerText : '', kites: el ? el.querySelectorAll('.te-sky .te-kite').length : 0, btns: [...(el ? el.querySelectorAll('.te-go, .te-plain, .te-dune button') : [])].map(b => b.innerText.trim()).filter(Boolean) }; });
      const T = await t.E(() => ({ enough: EchoTeach.t('home.enough'), now: EchoTeach.t('e.now'), next: EchoTeach.t('end.next') }));
 ok(page.txt.includes(ui === 'zh' ? '现在或明天都能学怎么回答' : 'Learn the answer now or tomorrow') && page.kites >= 1, tag + '守卫问的那句挂在天上：「现在或明天都能学怎么回答」', page);
      ok(page.btns.includes(T.enough) && page.btns.includes(T.now), tag + '两个按钮：[今天够了] [现在就学]', page.btns);
      if (end) await t.shot('gate');
      const flags = await t.E(() => { const f = EchoGame.S.world.flags; return { intro: !!f['s:intro'], mom: !!f['s:mom'], starter: !!f['s:starter'], name: EchoGame.S.player.name, u: EchoTeach.S.teach.done['0.1'].u != null }; });
      ok(flags.intro && flags.mom && flags.starter && flags.name === 'Leo' && flags.u, tag + '写上了老开场的旗标（开场看过、有伙伴、有名字），这一节记成用过了', flags);
      // [现在就学] → 下一节
      await t.tap('opt:1').catch(() => {});
      await t.E(() => { const b = [...document.querySelectorAll('#teach-errand .te-er-les .te-plain, #teach-errand .te-er-les button')].find(x => x.innerText.trim() === EchoTeach.t('e.now')); if (b) b.click(); });
      const back = await t.until(() => EchoTeach.E.RT.scr === 'teach' && TeachLesson.T.state().busy, null, 20000);
      const job = await t.E(() => { const j = EchoTeach.T.job; return j && { kind: j.kind, lesson: j.lesson }; });
      ok(back && job && job.lesson === '0.2', tag + '[现在就学] 直接上第 2 节（学怎么回答守卫）', job);
      ok(!t.errs.length, tag + '没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }

    // ---------- 第 2 节：守卫让开，1 号路开了（听了再选，先挑错一张）----------
    if (want('road')) for (const [course, ui, view] of [['en', 'zh', 'port'], ['es', 'en', 'land']]) {
      console.log('\n—— 第 2 节：守卫 Hugo（' + ui + '→' + course + '，' + view + '）——');
      const t = await open(view, { course, ui, lessons: 2, ask: view === 'port', extra: sv => { sv.teach.err = { '0.1': { in: 'partner', thing: 'starter' } }; sv.teach.done = {}; } });
      const tag = ui + '→' + course + ' ' + view + '：';
      await t.E(() => { const S = EchoTeach.S.teach; S.done['0.1'].u = S.done['0.1'].b; EchoTeach.save(); });
      ok(await t.E(() => EchoTeach.plan.owes('0.2') && !EchoTeach.plan.owes('0.1')), tag + '欠着第 2 节的「去用一下」');
      await t.E(() => { TeachErrand.T.fast = false; EchoTeach.errand('0.2'); });
      if (view === 'port') {   // 以前就在用的大人：去之前问一次，两个都是大人
        const pk = await t.until(() => document.querySelectorAll('#teach-errand .te-er-pick .te-tag img').length === 2, null, 40000), who = await t.E(() => [...document.querySelectorAll('#teach-errand .te-er-pick .te-tag img')].map(i => i.src.replace(/^.*people2d\//, '')).join());
        ok(pk && who === 'tr2_p.webp,tr3_p.webp', tag + '没选过样子的大人：先问一次，两个大人', who); await t.E(() => { const b = document.querySelector('#teach-errand .te-er-pick .te-tag'); if (b) b.click(); });
      }
      ok(await t.until(() => TeachLesson.T.state().kind === 'talk', null, 90000) && (await t.log()).includes('met:hugo'), tag + '跑到北口的守卫跟前', await t.log());
      if (view === 'land') ok(!(await t.log()).some(x => /^look:/.test(x)), tag + '选过样子的：不再问');
      let wrongDone = false, wrongShot = false;
      await drive(t, {
        onWait: async st => {
          if (st.view !== 'talk-pick' || wrongDone) return false;
          wrongDone = true; await t.tap('wrong!'); await t.W(900);
          if (!wrongShot) { wrongShot = true; await t.shot('wrong'); }
          return true;
        },
      });
      const L2 = await t.log();
      ok(wrongDone && L2.some(x => /^did:/.test(x)), tag + '挑错了一张：他照错的做（念出他以为的那个），再问一遍', L2.filter(x => /did|open/.test(x)));
      ok(L2.includes('open:r0'), tag + '挑对了往下走：东西打开（守卫让开）', L2);
      const g = await t.E(() => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.id === '2'); return n ? { x: n.x, y: n.y, face: n.face, vis: !!EchoWorld.teach.npc('2') } : null; });
      ok(g && g.x === 10 && g.y === 3 && g.vis, tag + 'Hugo 让到路边（还站着，不挡路）', g);
      ok(await t.until(() => { const s = TeachLesson.T.state(); return s.kind === 'end' && !!s.waiting; }, null, 30000), tag + '收尾那一页');
      const page = await t.E(() => (document.querySelector('#teach-errand .te-er-les') || {}).innerText || '');
      const want2 = await t.E(() => ({ road: EchoTeach.t('e.road', { who: EchoTeach.name('hugo'), place: EchoWorld.teach.place('r0') }), play: EchoTeach.t('e.play', { place: EchoWorld.teach.place('r0') }), enough: EchoTeach.t('home.enough') }));
      ok(page.includes(want2.road.split(/[。.]/)[0]) && page.includes(want2.play) && page.includes(want2.enough), tag + '「Hugo 让开了。1 号路能走了」[今天够了] [去 1 号路玩]', { page: page.slice(0, 300), want2 });
      await t.shot('road');
      // [去 1 号路玩]：留在大地图，往北走得出去
      await t.E(() => { const b = [...document.querySelectorAll('#teach-errand .te-er-les button, #teach-errand .te-er-les .te-plain')].find(x => x.innerText.trim() === EchoTeach.t('e.play', { place: EchoWorld.teach.place('r0') })); if (b) b.click(); });
      ok(await t.until(() => !document.getElementById('teach-errand') && !EchoWorld._debug().busy, null, 20000), tag + '[去 1 号路玩]：留在大地图上，能自己走');
      // 逐格检查北口，直接 goMap 会漏掉被房子困住的情况。
      const road = await t.E(() => {
        const d = EchoWorld._debug(), { x, y } = d.PL, seen = new Set(), q = [[x, y]];
        for (const [i, j] of q) {
          const k = i + ',' + j;
          if (seen.has(k) || !d.walkable(i, j)) continue;
          seen.add(k);
          const w = d.warpAt(i, j);
          if (w && w.to === 'r0') return { x, y, out: true };
          if (!w) q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
        }
        return { x, y, out: false };
      });
      ok(road.out, tag + '守卫让路后能走到北口', road);
      const old = await t.E(() => {
        const d = EchoWorld._debug();
        d.loadMap('t0', { x: 14, y: 5, dir: 'up' });
        const { x, y } = d.PL, ws = EchoGame.S.world;
        return { x, y, valid: d.walkable(x, y) && !d.warpAt(x, y) && ws.x === x && ws.y === y };
      });
      ok(old.valid && old.x === 14 && old.y === 3, tag + '旧档卡在房子里，进图挪到最近的路面并存好', old);
      await t.E(() => EchoWorld._debug().goMap('r0', 'from:t0')); await t.until(() => EchoWorld._debug().M.id === 'r0', null, 20000); await t.W(800);
      const gg = await t.E(() => EchoWorld._debug().M.npcs.filter(n => /^te-g/.test(n.id)).map(n => ({ x: n.x, y: n.y, vis: !!EchoWorld.teach.npc(n.id) })));
      ok(gg.length === 2 && gg.every(x => x.y === 1 && x.vis), tag + '「要有徽章」挪到 1 号路最北头：两个守卫挡着出口', gg);
      await t.shot('route1');
      // 回到小镇：Hugo 还站在路边（存档里记着）
      await t.E(() => EchoWorld._debug().goMap('t0', 'from:r0')); await t.until(() => EchoWorld._debug().M.id === 't0', null, 20000); await t.W(500);
      const g2 = await t.E(() => { const n = EchoWorld._debug().M.npcs.find(q => q.id === '2'); return n && { x: n.x, y: n.y }; });
      ok(g2 && g2.x === 10 && g2.y === 3, tag + '再进小镇：Hugo 还在路边', g2);
      await t.E(() => { EchoTeach.E.S.mon.badges[0] = 1; EchoWorld._debug().goMap('r0', 'from:t0'); }); await t.until(() => EchoWorld._debug().M.id === 'r0', null, 20000); await t.W(500);
      await t.E(() => EchoWorld._debug().goMap('t0', 'from:r0')); await t.until(() => EchoWorld._debug().M.id === 't0', null, 20000); await t.W(500);
      const g3 = await t.E(() => !!EchoWorld.teach.npc('2'));
      ok(!g3, tag + '拿到第一枚徽章：Hugo 走开了（不再说「要有你好徽章」）', g3);
      ok(!t.errs.length, tag + '没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }

    // ---------- 第 1 座岛第 1 节：Lucy 旁边多一摞书 ----------
    if (want('isle1')) for (const view of ['port', 'land']) {
      console.log('\n—— 第 1 座岛：Lucy（' + view + '）——');
      const t = await open(view, { lessons: 7, visited: { 1: 1 }, extra: sv => { sv.teach.err = { '0.1': { in: 'partner' }, '0.2': { in: 'road', to: 'r0' } }; } });
      await t.E(() => { const S = EchoTeach.S.teach, C = EchoTeach.course; C.lessons.slice(0, 5).forEach(l => { S.done[l.id].u = S.done[l.id].b; }); S.done['0.big'] = { p: 1 }; EchoTeach.save(); });
      const ow = await t.E(() => EchoTeach.plan.owes('1.1'));
      ok(ow, view + '：欠着第 1 座岛第 1 节的「去用一下」');
      await t.E(() => { TeachErrand.T.fast = false; EchoTeach.errand('1.1'); });
      ok(await t.until(() => TeachLesson.T.state().kind === 'talk', null, 40000) && (await t.log()).includes('met:lucy'), view + '：跑到 Lucy 跟前', await t.log());
      if (view === 'port') await t.shot('lucy');
      await drive(t, { stop: async () => (await t.log()).includes('open:books') });
      await t.W(1600);
      const gift = await t.E(() => { const S = EchoGame.S, r = (S.teach.err || {})['1.1'], d = EchoWorld._debug(); return { r, view: (EchoTeach.E.teach.gifts(d.M, performance.now()) || []).map(q => q.kind) }; });
      ok(gift.r && gift.r.prop === 'books' && gift.r.map === 't1' && gift.view.includes('books'), view + '：Lucy 旁边多了一摞书（3D 里摆着）', gift);
      await t.shot('books');
      ok(await t.until(() => { const s = TeachLesson.T.state(); return s.kind === 'end' && !!s.waiting; }, null, 30000), view + '：收尾那一页');
      await t.tap('go');
      ok(await t.until(() => (() => { const h = document.querySelector('#teach-home'); return !!(h && h.offsetHeight > 0); })(), null, 20000), view + '：[今天够了] 回首页');
      ok(!t.errs.length, view + '：没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }

    // ---------- 走不了大地图：在上课的画面里演（内容一样，东西照样给）----------
    if (want('lesson')) for (const [course, ui, view, how] of [['en', 'zh', 'port', 'low'], ['es', 'en', 'land', 'force']]) {
      console.log('\n—— 上课的画面里演（' + how + '，' + ui + '→' + course + '，' + view + '）——');
      const t = await open(view, { course, ui, fresh: true, lessons: 1, gfx: how === 'low' ? 'low' : 'high' });
      const tag = ui + '→' + course + ' ' + view + '（' + how + '）：';
      await t.E(h => { if (h === 'force') TeachErrand.T.force = 'lesson'; TeachErrand.T.fast = false; EchoTeach.errand('0.1'); }, how);
      ok(await t.until(() => TeachErrand.T.log.includes('lesson:0.1'), null, 20000), tag + '在上课的画面里演（没有去大地图）', await t.log());
      const pk = await t.until(() => document.querySelectorAll('#teach .te-er-cover .te-tag').length === 2, null, 30000);
      ok(pk, tag + '先选样子（两张图）');
      if (pk) { await t.shot('lesson-look'); await t.E(() => document.querySelectorAll('#teach .te-er-cover .te-tag')[0].click()); }
      ok(await t.E(() => !!document.querySelector('#teach .te-er-not')), tag + '[今天不去] 在上课的画面里也一直在');
      for (let i = 0; i < 400 && !(await t.log()).includes('give:partner'); i++) {
        if (await t.E(() => document.querySelectorAll('#teach .te-er-cover .te-tag').length === 3)) { await t.shot('lesson-shells'); await t.E(() => document.querySelectorAll('#teach .te-er-cover .te-tag')[0].click()); }
        const st = await t.state(); if (st.waiting && st.kind !== 'end') await t.tap('right!');
        await t.W(150);
      }
      ok((await t.log()).includes('give:partner') && await t.E(() => EchoGame.S.mon.box.length === 1), tag + '贝壳打开，有了伙伴（和大地图上一样）', await t.log());
      const end = await t.until(() => { const s = TeachLesson.T.state(); return s.kind === 'end' && !!s.waiting; }, null, 30000);
      ok(end && !(await t.log()).includes('practice'), tag + '收尾那一页（练习赛只在大地图上打）');
      const txt = await t.E(() => document.getElementById('teach').innerText);
      ok(txt.includes(ui === 'zh' ? '现在或明天都能学怎么回答' : 'Learn the answer now or tomorrow') && txt.includes(await t.E(() => EchoTeach.t('e.now'))), tag + '守卫那句「现在或明天都能学怎么回答」、[今天够了] [现在就学]');
      await t.shot('lesson-end');
      await t.tap('go');
      ok(await t.until(() => (() => { const h = document.querySelector('#teach-home'); return !!(h && h.offsetHeight > 0); })(), null, 20000), tag + '[今天够了] 回首页');
      ok(await t.E(() => !!EchoGame.S.world.flags['s:starter']), tag + '旗标照样写上');
      ok(!t.errs.length, tag + '没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }

    // ---------- 第 0、1 座岛剩下的每一节：一节一节去用一下（每种东西在真的游戏里都给得出来）----------
    if (want('all')) {
      console.log('\n—— 第 0、1 座岛剩下的每一节（zh→en，port）——');
      const t = await open('port', { lessons: 10, visited: { 1: 1 }, extra: sv => { sv.teach.err = { '0.1': { in: 'partner', thing: 'starter' }, '0.2': { in: 'road', to: 'r0', thing: 'r0' } }; } });
      await t.E(() => { const S = EchoTeach.S.teach; ['0.1', '0.2'].forEach(id => { S.done[id].u = S.done[id].b; }); EchoTeach.save(); });
      const WANT = { '0.3': 'world', '0.4': 'world', '0.5': 'world', '1.2': 'world', '1.3': 'world', '1.4': 'lesson', '1.5': 'world' };
      const IDS = (process.argv.find(a => a.startsWith('--ids=')) || '').slice(6).split(',').filter(Boolean);
      for (const id of Object.keys(WANT).filter(id => !IDS.length || IDS.includes(id))) {
        const b0 = await t.E(id => { const G = MonsterGame, S = EchoGame.S; return { owes: EchoTeach.plan.owes(id), coins: S.coins, items: Object.fromEntries(Object.keys(G.ITEMS).map(k => [k, G.itemCount(k)])) }; }, id);
        await t.E(id => { TeachErrand.T.log.length = 0; TeachErrand.T.fast = false; EchoTeach.errand(id); }, id);
        const talk = await t.until(() => TeachLesson.T.state().kind === 'talk', null, 60000);
        const lg = await t.log(), mode = (lg.find(x => /^(world|lesson):/.test(x)) || '').split(':')[0];
        await drive(t);
        const end = await t.until(() => { const s = TeachLesson.T.state(); return s.kind === 'end' && !!s.waiting; }, null, 30000);
        const f = end ? await t.shot('all-' + id.replace('.', '')) : '';
        const r = await t.E(id => { const G = MonsterGame, S = EchoGame.S, rec = (S.teach.err || {})[id]; return { rec, coins: S.coins, items: Object.fromEntries(Object.keys(G.ITEMS).map(k => [k, G.itemCount(k)])), page: ((document.querySelector('#teach-errand .te-er-les') || document.getElementById('teach') || {}).innerText || '').slice(0, 200) }; }, id);
        const rec = r.rec || {};
        const got = rec.in === 'bag' && rec.coins ? r.coins >= b0.coins + rec.coins
          : rec.in === 'bag' || rec.in === 'rod' ? (r.items[rec.item] || 0) === (b0.items[rec.item] || 0) + 1
          : rec.in === 'world' ? !!(rec.prop && rec.map && rec.x != null) : false;
        ok(b0.owes && talk && mode === WANT[id] && end && got, id + '：欠着 → ' + (mode === 'world' ? '在大地图上' : '在上课的画面里') + '演 → 给了 ' + rec.in + '（' + (rec.item || rec.prop || (rec.coins ? rec.coins + ' 金币' : '')) + '）' + (f ? '，截图 ' + f : ''), { b0: { owes: b0.owes, coins: b0.coins }, talk, mode, end, rec, coins: r.coins, page: r.page, log: (await t.log()).slice(0, 12) });
        if (rec.in === 'world' && mode === 'world') ok(await t.E(id => { const d = EchoWorld._debug(), rec = EchoGame.S.teach.err[id]; return d.M.id !== rec.map || (EchoTeach.E.teach.gifts(d.M, performance.now()) || []).some(q => q.kind === rec.prop); }, id), id + '：那样东西摆在 3D 里');
        await t.tap('go');
        ok(await t.until(() => { const h = document.querySelector('#teach-home'); return !!(h && h.offsetHeight > 0) && !window.TeachErrand.busy(); }, null, 30000) && !(await t.E(id => EchoTeach.plan.owes(id), id)), id + '：[今天够了] 回首页，不再欠');
      }
      ok(!t.errs.length, '一节一节走完：没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }

    // ---------- [今天不去] ----------
    // ---------- 和博士练三下的时候按返回键 / 回了首页（2026-12-18 复查：以前 cur 清不掉，「去用一下」再也开不了）----------
    if (want('fightback')) for (const how of ['back', 'home']) {
      console.log('\n—— 练三下的时候' + (how === 'back' ? '按返回键' : '回了首页') + ' ——');
      const t = await open('port', { fresh: true, lessons: 1 });
      await t.E(() => { TeachErrand.T.fast = true; TeachErrand.T.shell = 0; EchoTeach.errand('0.1'); });
      if (await t.until(() => document.querySelectorAll('#teach-errand .te-er-pick .te-tag').length === 2, null, 30000)) await t.E(() => document.querySelectorAll('#teach-errand .te-er-pick .te-tag')[0].click());
      await drive(t, { stop: async () => (await t.log()).includes('give:partner') });
      const inFight = await t.until(() => document.body.classList.contains('scr-battle') && !!document.querySelector('[data-act=bFlee]'), null, 40000);
      ok(inFight, how + '：开场走到了和博士练三下', await t.log());
      if (how === 'back') {
        // 返回键 = 对战左上角的 ×：问一句要不要走；走了照样往岛门口去
        await t.E(() => window.EchoBack && EchoBack());
        const ask = await t.until(() => { const m = document.getElementById('modal'); return m && !m.hidden && !!m.querySelector('[data-act=bEnd]'); }, null, 10000);
        ok(ask, how + '：返回键问「要走吗」（和对战左上角的 × 一样）');
        await t.E(() => document.querySelector('#modal [data-act=bEnd]').click());
        for (let i = 0; i < 80 && !(await t.log()).includes('gate'); i++) { if (!(await t.modal())) await t.E(() => { const d = document.getElementById('w-dlg'); if (d && !d.hidden) { const b = document.querySelector('#world [data-act=wA]'); if (b) b.click(); } }); await t.W(300); }
        const end = await t.until(() => { const s = TeachLesson.T.state(); return s.kind === 'end' && !!s.waiting; }, null, 40000);
        ok(end && (await t.log()).includes('fight:flee'), how + '：走了以后照样到岛门口、出收尾那一页', await t.log());
        await t.E(() => { const b = [...document.querySelectorAll('#teach-errand .te-er-les button')].find(x => x.innerText.trim() === EchoTeach.t('home.enough')); if (b) b.click(); });
        const fin = await t.until(() => !TeachErrand.busy() && TeachErrand.T.log.includes('end:home'), null, 20000);
        ok(fin && await t.E(() => EchoTeach.S.teach.done['0.1'].u != null), how + '：[今天够了] 以后这一节记成用过了', await t.log());
      } else {
        // 冒险时间到了这类：别的地方叫了回首页。「去用一下」要收拾干净，下次还能再开
        await t.E(() => EchoTeach.E.goHome());
        const clean = await t.until(() => !TeachErrand.busy() && !document.getElementById('teach-errand') && TeachErrand.T.log.includes('end:quit'), null, 20000);
        ok(clean, how + '：回了首页，「去用一下」收拾干净了（不再算在演）', await t.log());
        // 话在练以前就说完了：这一节记成用过了，老开场的旗标、名字也写上了（伙伴一给就写）
        const st = await t.E(() => { const f = EchoGame.S.world.flags; return { owes: EchoTeach.plan.owes('0.1'), u: EchoTeach.S.teach.done['0.1'].u != null, scr: EchoTeach.E.RT.scr, starter: !!f['s:starter'], intro: !!f['s:intro'], name: EchoGame.S.player.name }; });
        ok(!st.owes && st.u && st.scr === 'home' && st.starter && st.intro && st.name === 'Leo', how + '：人在首页；这一节记成用过了，旗标和名字都在', st);
        // 不卡住：「去用一下」还能再开（以前 cur 清不掉，run 一直返回 false）
        // 再开一次要重新载入大地图（软件画图的机器上同步画地形要二十多秒）：放到 setTimeout 里叫，不让 evaluate 一直等着
        await t.E(() => { setTimeout(() => EchoTeach.errand('0.1'), 0); });
        ok(await t.until(() => TeachErrand.T.log.filter(x => x === 'run:0.1').length === 2 && TeachErrand.busy(), null, 90000), how + '：「去用一下」又能开了（不卡住）', await t.log());
      }
      ok(!t.errs.length, how + '：没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }

    if (want('not')) for (const view of ['port']) {
      console.log('\n—— 今天不去（' + view + '）——');
      const t = await open(view, { lessons: 2, extra: sv => { sv.teach.err = { '0.1': { in: 'partner' } }; } });
      await t.E(() => { const S = EchoTeach.S.teach; S.done['0.1'].u = S.done['0.1'].b; EchoTeach.save(); });
      await t.E(() => { TeachErrand.T.fast = false; EchoTeach.errand('0.2'); });
      ok(await t.until(() => TeachLesson.T.state().kind === 'talk', null, 40000), view + '：到了 Hugo 跟前');
      await t.shot('not-before');
      await t.E(() => document.querySelector('#teach-errand .te-er-not').click());
      ok(await t.until(() => !document.getElementById('teach-errand') && TeachErrand.T.log.includes('end:not'), null, 20000), view + '：点了 [今天不去]：收起来，人还在大地图上', await t.log());
      const s1 = await t.E(() => ({ owes: EchoTeach.plan.owes('0.2'), kind: EchoTeach.today().kind, err: !!(EchoGame.S.teach.err || {})['0.2'] }));
      ok(s1.owes && s1.kind !== 'use' && !s1.err, view + '：今天首页不再催；没给东西；还欠着', s1);
      // 下次见到 Hugo：走过去按 A 照样能说
      await t.E(() => EchoWorld.teach.scene(async SC => { SC.teleport(14, 3, 'up'); }));   // Hugo 在（14, 2）
      await t.W(600);
      await t.E(() => { const b = document.querySelector('#world [data-act=wA].ba') || document.querySelector('#world [data-act=wA]'); if (b) b.click(); });
      ok(await t.until(() => TeachErrand.T.log.filter(x => x === 'run:0.2').length === 2, null, 20000), view + '：再遇到 Hugo，按 A 就接着说（不锁死）', await t.log());
      ok(await t.until(() => TeachLesson.T.state().kind === 'talk', null, 30000), view + '：又开口了');
      // 返回键也 = 今天不去
      await t.E(() => window.EchoBack && EchoBack());
      ok(await t.until(() => !document.getElementById('teach-errand'), null, 20000), view + '：返回键 = 今天不去');
      ok(!t.errs.length, view + '：没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }
  } catch (e) { ok(false, '出错：' + (e && e.stack || e).toString().slice(0, 600)); }
  await br.close(); s.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
