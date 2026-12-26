// 第一版的几件小事（2026-12-25）：node tests/king.test.js [--only=fame,switch,reset,limit]（约 4 分钟）
//   fame    打赢冠军、光荣榜没走完就退出：下次进任何一张地图补光荣榜；金币只给一次；已经是冠军的不再演
//   switch  换一门语言以前先说清楚：那边是另一套怪兽，这边的都留着（七种界面语言）；先不换就不换
//   reset   清空进度那一页写明是哪门语言、别的都留着（孩子、大人；英语、西语）；真的只清那一门
//   limit   孩子每天的冒险时间：四门语言合着算；多学的也合着算、到头为止；家长改的几门都算数；日期往回调、开两个标签页、清空、恢复备份都不多给；大人不限
// 手机里每天的备份（第 2 件）在 tests/native.test.js、tests/ios.test.js、tests/apk.test.js
'use strict';
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = n => !ONLY.length || ONLY.includes(n);
const H = require('./helpers'), WHO = require('./who-kit.js'), L = require('../tools/look/lib');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900))); if (!c) fails++; return c; };
const LANGS = ['en', 'es', 'ja', 'zh'], UIS = ['zh', 'zh-Hant', 'en', 'es', 'pt', 'ja', 'id'];

// ==================== fame ====================
async function fame() {
  console.log('—— fame ——');
  const t = await H.open(), { p, W, check } = t, all = {}; for (let i = 0; i < 13; i++) all[i] = 1;
  const past = Object.fromEntries(Array.from({ length: 13 }, (_, i) => ['ch' + i, 1]));
  const LG = Object.assign({ lg1: 1, lg2: 1, lg3: 1, lg4: 1, lg5: 1 }, past);
  const coins = () => p.evaluate(() => EchoGame.S.coins), saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('echo-island-v1')).coins);
  const wall = async () => { for (let i = 0; i < 25; i++) { if (await p.isVisible('#w-scene.fame')) return true; await W(150); } return false; };
  const exit = async () => { await p.evaluate(() => document.querySelector('#world [data-act=wExit]').click()); await W(700); };
  for (const map of ['i125', 'i12L', 't0']) {
    await t.save({ map, badges: all, flags: LG });
    check(await wall(), '打赢了冠军、光荣榜没演就退出，从 ' + map + ' 进来：补光荣榜');
    await t.idle(200);
    check((await t.flags())['s:champion'] === 1 && await coins() === 1000 && !await p.isVisible('#w-scene'), map + '：补完就是冠军，金币 +500，幕布收起来了（' + await coins() + '）');
    if (map === 'i125') {
      await t.go('i12L', 'from:i125'); await W(1200);
      check(!await p.isVisible('#w-scene.fame') && await coins() === 1000, '再走一张地图：不再演，也不再给');
    }
  }
  // 光荣榜演到一半又退出：金币已经给过、冠军也记上了，再进来不会再给一次
  await t.save({ map: 'i125', badges: all, flags: LG });
  check(await wall(), '再来一次：光荣榜出来了'); await W(900);
  const c1 = await saved(), f1 = (await t.flags())['s:champion'];
  check(c1 === 1000 && f1 === 1, '光荣榜一出来，金币和冠军就一起存好了（' + c1 + '）');
  await exit(); await p.click('[data-act=wEnter]'); await W(1500);
  check(!await p.isVisible('#w-scene') && await coins() === 1000 && !(await t.dbg()).busy, '光荣榜演到一半退出再进来：不再给第二次，幕布也没有留在屏幕上（' + await coins() + '）');
  await p.reload(); await W(500); await p.click('[data-act=wEnter]'); await W(1500);
  check(!await p.isVisible('#w-scene') && await coins() === 1000 && !(await t.dbg()).busy, '演到一半整个 App 被关掉也一样');
  // 早就是冠军的、还没打赢的：不演
  await t.save({ map: 'i125', badges: all, flags: Object.assign({ champion: 1 }, LG) }); await W(800);
  check(!await p.isVisible('#w-scene.fame') && await coins() === 500, '早就是冠军的老存档：不演、不给');
  await t.save({ map: 'i12L', badges: all, flags: Object.assign({}, past, { lg1: 1, lg2: 1, lg3: 1, lg4: 1 }) }); await W(800);
  check(!await p.isVisible('#w-scene.fame') && !(await t.flags())['s:champion'], '冠军还没打赢的：不演');
  await t.done();
  if (process.exitCode) { fails++; process.exitCode = 0; }
}

// ==================== 浏览器（新教学，本机小网站）====================
// 页面里的钟拨到一个星期三下午 4 点（不然晚上 9 点半以后跑，全是「该睡觉啦」；周末又是 90 分钟）；localStorage['__shift'] 再加几天
const WED = (() => { const d = new Date(); d.setHours(16, 0, 0, 0); while (d.getDay() !== 3) d.setDate(d.getDate() + 1); return d.getTime(); })();
const at = n => { const d = new Date(WED + n * 864e5), z = x => String(x).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
const DAY = at(0);

async function main() {
  const { s, base } = await L.serve();
  const br = await L.chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  // o：{ who, course, ui, pub 公开版, log: { 语言: 今天的记录 }, keys: 另外放的键, set: 设置, only: 只有这几门有存档 }
  async function open(o) {
    o = Object.assign({ who: 'kid', course: 'en', ui: 'zh', log: {}, keys: {} }, o);
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 } }), errs = [];
    await ctx.route(u => !u.href.startsWith(base) && !/^(blob|data):/.test(u.href), r => r.abort());
    const hook = p => {
      p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(120000);
      p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); });
      return p.addInitScript(wed => {
        const R = Date, off = wed - R.now(), sh = () => { try { return (+localStorage.getItem('__shift') || 0) * 864e5; } catch (e) { return 0; } };
        window.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off + sh()); } static now() { return R.now() + off + sh(); } };
        // 每 15 秒记一次时间的那个：测试自己叫，不用真的等
        const si = window.setInterval; window.__ticks = []; window.setInterval = (f, ms, ...a) => { if (ms === 15000) window.__ticks.push(f); return si(f, ms, ...a); };
      }, WED);
    };
    const p = await ctx.newPage(); await hook(p);
    const mk = l => { const sv = L.SAVE('low', {}); Object.assign(sv.settings, { ui: o.ui, pin: '1234', gate: true }, o.set); sv.xp = 100 + LANGS.indexOf(l); sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; if (l !== 'en') sv.course = l; if (o.log[l]) sv.log = { [DAY]: Object.assign({ min: 0, learn: 0, play: 0 }, o.log[l]) }; return WHO.save(sv, o.who); };
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([sv, c, w, keys]) => {
      localStorage.setItem('echo-who', w); localStorage.setItem('echo-teach', 'on');
      Object.keys(sv).forEach(l => localStorage.setItem('echo-island-v1' + (l === 'en' ? '' : '@' + l), JSON.stringify(sv[l])));
      if (c !== 'en') localStorage.setItem('echo-course', c);
      Object.keys(keys).forEach(k => localStorage.setItem(k, keys[k]));
    }, [Object.fromEntries((o.only || LANGS).map(l => [l, mk(l)])), o.course, WHO.box(o.who), o.keys]);
    const url = base + '/index.html?teach=1&look=old' + (o.pub ? '&edition=sales&cloud=' + encodeURIComponent('http://127.0.0.1:9') : '');
    const kit = q => {
      const t = {
        ctx, p: q, errs, W: ms => q.waitForTimeout(ms), E: (f, a) => q.evaluate(f, a),
        ready: c => q.waitForFunction(c1 => { try { return window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.E && EchoTeach.E.teach && window.TeachHome && EchoGame.S && (!c1 || (localStorage.getItem('echo-course') || 'en') === c1); } catch (e) { return false; } }, c || '', { timeout: 120000 }),
        boot: async c => { await q.goto(url); await t.ready(c); await t.W(300); },
        act: (a, d) => q.evaluate(([a1, d1]) => { const b = document.createElement('button'); b.dataset.act = a1; Object.assign(b.dataset, d1 || {}); document.body.appendChild(b); b.click(); b.remove(); }, [a, d]),
        pi: () => q.evaluate(() => { const x = EchoGame.T.playInfo(); return { on: x.on, base: x.base, bonus: x.bonus, used: x.used, left: x.left, over: x.over, back: x.back }; }),
        // 在大地图里又过了 n 个 15 秒
        play: n => q.evaluate(n1 => { const RT = EchoGame.T.RT, was = RT.scr; RT.scr = 'world'; document.dispatchEvent(new Event('pointerdown')); for (let i = 0; i < n1; i++) __ticks[0](); RT.scr = was; EchoGame.A.save(); }, n),
        rec: () => q.evaluate(() => JSON.parse(localStorage.getItem('echo-play') || 'null')),
        sheet: () => q.evaluate(() => { const m = document.querySelector('#modal'); return m && !m.hidden ? m.innerText : ''; }),
        dune: () => q.evaluate(() => { const c = [...document.querySelectorAll('.te-cover .te-in')].pop(); return c ? c.innerText : ''; }),
        pin: async () => { for (const d of '1234') { await q.click('#sheet [data-act=pinKey][data-k="' + d + '"]'); } await t.W(400); },
        go: async c => { await Promise.all([q.waitForNavigation({ timeout: 120000 }), q.evaluate(c1 => { setTimeout(() => EchoTeach.E.courseGo(c1), 50); }, c)]); await t.ready(c); await t.W(300); },
        parse: l => q.evaluate(l1 => JSON.parse(localStorage.getItem('echo-island-v1' + (l1 === 'en' ? '' : '@' + l1)) || 'null'), l),
        tab: async () => { const n = await ctx.newPage(); await hook(n); return kit(n); },
      };
      return t;
    };
    const t = kit(p);
    await t.boot();
    return t;
  }
  const end = async t => { ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close(); };
  const job = async (name, f) => { if (!want(name)) return; console.log('\n—— ' + name + ' ——'); try { await f(); } catch (e) { ok(false, name + '：走一遍出错', e.stack.slice(0, 600)); } };

  // ==================== switch ====================
  await job('switch', async () => {
    const SAY = {
      zh: '这门语言有自己的一套怪兽。原来的都留着，随时能换回去。', 'zh-Hant': '這種語言有自己的一套怪獸。原來的都留著，隨時能換回去。',
      en: 'This language has its own set of monsters. Everything you have now is kept, and you can switch back any time.', es: 'Este idioma tiene sus propios monstruos.', pt: 'Esta língua tem seus próprios monstros.',
      ja: 'この言葉には、別のモンスターたちがいます。', id: 'Bahasa ini punya monsternya sendiri.',
    };
    const t = await open({ who: 'adult' });
    // 真的从首页点：我 → 在学哪门语言 → 西班牙语
    const pick = async (l, u) => {
      u = u || t; await u.E(() => { EchoTeach.home(true); }); await u.W(500);
      await u.E(() => document.querySelector('[data-home=me]').click()); await u.W(700);
      await u.E(() => document.querySelector('.te-cover [data-me=learn]').click()); await u.W(700);
      await u.E(n => [...document.querySelectorAll('.te-cover button')].find(b => b.innerText.includes(n)).click(), l); await u.W(700);
    };
    await pick('Español');
    const a = await t.dune();
    ok(a.includes(SAY.zh) && /改学西班牙语？/.test(a) && /换过去/.test(a) && /先不换/.test(a), '点了别的语言：先说清楚怪兽是另一套、这边的都留着', a);
    ok(await t.E(() => (localStorage.getItem('echo-course') || 'en') === 'en'), '还没点「换过去」：没有换');
    await t.E(() => [...document.querySelectorAll('.te-cover button')].find(b => /先不换/.test(b.innerText)).click()); await t.W(700);
    ok(!await t.dune() && await t.E(() => (localStorage.getItem('echo-course') || 'en') === 'en'), '先不换：收起来，还是英语');
    await pick('English');
    ok(!/这门语言有自己的/.test(await t.dune()) && !/改学/.test(await t.dune()), '点的就是现在学的这门：不问');
    await pick('Español');
    const before = await t.parse('en');
    await Promise.all([t.p.waitForNavigation({ timeout: 120000 }), t.E(() => { setTimeout(() => document.querySelector('.te-cover [data-me=switch]').click(), 50); })]);
    await t.ready('es');
    const en = await t.parse('en');
    ok(await t.E(() => EchoGame.S.course === 'es' && EchoGame.S.xp === 101) && en.xp === 100 && JSON.stringify(en.mon.box) === JSON.stringify(before.mon.box), '换过去：打开的是西语那份，英语的怪兽一只没动');
    await end(t);
    for (const ui of UIS) {
      const u = await open({ who: 'adult', ui, only: ['en'] });
      await pick('Español', u);
      const x = await u.dune(), q = await u.E(() => { const c = [...document.querySelectorAll('.te-cover .te-in')].pop(); return c ? { over: c.scrollWidth > c.clientWidth + 1, h: c.getBoundingClientRect().bottom } : null; });
      ok(x.includes(SAY[ui]) && !/\{lang\}/.test(x) && q && !q.over && q.h <= 845, ui + '：' + x.replace(/\s+/g, ' ').slice(0, 160), { x, q });
      await end(u);
    }
  });

  // ==================== reset ====================
  await job('reset', async () => {
    for (const [who, course, pub] of [['kid', 'en', 0], ['adult', 'es', 0], ['adult', 'en', 1], ['kid', 'es', 1]]) {
      const t = await open({ who, course, pub }), N = { en: '英语', es: '西班牙语' }[course], what = (pub ? '公开版 ' : '家庭版 ') + who + ' ' + course + '：';
      // 录过「一分钟说说你自己」：那一页还会接一句录音的
      await t.E(() => { EchoGame.S.teach.min = { d: { 0: 1 }, off: {} }; });
      await t.E(() => EchoGame.A.settings()); await t.W(400);
      const row = await t.E(() => { const b = document.querySelector('#resetbtn'); return b ? b.closest('.set').textContent : ''; });
      ok(row.includes('清空' + N + '的进度') && /别的语言的进度都留着/.test(row) && !/无法恢复|全部进度/.test(row), what + '设置里那一行写明是哪门', row);
      await t.act('reset'); await t.W(400);
      if (await t.p.isVisible('#pin-pad')) { const y = await t.sheet(); ok((who === 'kid' || !pub) && y.includes('清空' + N + '的进度') && !/全部进度/.test(y), what + '要家长密码，那一页也写着是哪门', y); await t.pin(); }
      const x = await t.sheet();
      ok(x.includes('清空' + N + '的进度？') && x.includes('只清空现在学的' + N + '：') && /别的语言的进度都留着。/.test(x), what + '问的时候写明是哪门、别的都留着', x);
      const rec = (x.match(/录音/g) || []).length;
      ok(/这门语言的「一分钟说说你自己」录音也会从这台手机上删掉，这个找不回来。/.test(x) && rec === 1 && (x.match(/别的语言/g) || []).length === 1, what + '录音那一句接得上，没有重复也不打架', x);
      const was = {}; for (const l of LANGS) was[l] = await t.parse(l);
      await t.p.fill('#reset-in', '清空'); await t.act('resetGo'); await t.W(900);
      const now = {}; for (const l of LANGS) now[l] = await t.parse(l);
      ok(now[course].xp === 0 && LANGS.filter(l => l !== course).every(l => JSON.stringify(now[l]) === JSON.stringify(was[l])), what + '真的只清了这一门，别的三门一个字没变', Object.keys(now).map(l => [l, now[l].xp]));
      await end(t);
    }
    const t = await open({ who: 'kid', ui: 'es', course: 'ja' });
    await t.act('reset'); await t.W(400); if (await t.p.isVisible('#pin-pad')) await t.pin();
    const x = await t.sheet();
    ok(/¿Borrar tu progreso de japonés\?/.test(x) && /Solo se borra japonés, el idioma que aprendes ahora/.test(x) && /Tus otros idiomas conservan su progreso/.test(x), '西语界面、学日语：也写明是日语', x);
    await end(t);
  });

  // ==================== limit ====================
  await job('limit', async () => {
    let t = await open({ who: 'kid' });
    ok((await t.pi()).left === 45 && (await t.pi()).on, '孩子、上学日：45 分钟', await t.pi());
    await t.play(80);
    ok((await t.pi()).left === 25, '英语里冒险了 20 分钟：还剩 25', await t.pi());
    await t.go('es');
    ok((await t.pi()).left === 25 && await t.E(() => EchoGame.S.course) === 'es', '换成西班牙语：还是只剩 25，不是又有 45', [await t.pi(), await t.rec()]);
    await t.play(40);
    ok((await t.pi()).left === 15 && JSON.stringify((await t.rec()).p) === '{"en":20,"es":10}', '西语里又玩了 10 分钟：剩 15', [await t.pi(), await t.rec()]);
    await t.go('en');
    ok((await t.pi()).left === 15, '换回英语：剩 15', await t.pi());
    // 多学的合着算：英语 1 样、西语 2 样 = 30 分钟；再多也只有 30
    await t.E(() => { EchoGame.dayLog().pract = 1; });
    ok((await t.pi()).left === 25 && (await t.pi()).bonus === 10, '英语多学一样：+10', await t.pi());
    await t.go('es'); ok((await t.pi()).bonus === 10, '换到西语：那 10 分钟还在', await t.pi());
    await t.E(() => { EchoGame.dayLog().quests = 2; }); ok((await t.pi()).bonus === 30 && (await t.pi()).left === 45, '西语又多学两样：一共 +30', await t.pi());
    await t.E(() => { EchoGame.dayLog().pract = 5; }); await t.go('ja'); await t.E(() => { EchoGame.dayLog().pract = 3; });
    ok((await t.pi()).bonus === 30, '几门加起来也只到每天的上限', [await t.pi(), await t.rec()]);
    // 家长在日语里改时间：别的语言一样
    await t.act('limEdit'); await t.W(400); if (await t.p.isVisible('#pin-pad')) await t.pin();
    await t.p.click('#sheet [data-act=limSet][data-k="wd"][data-v="60"]'); await t.W(200);
    ok((await t.pi()).base === 60, '家长改成 60 分钟', await t.pi());
    await t.go('en'); ok((await t.pi()).base === 60 && (await t.pi()).left === 60, '别的语言也是 60（60 + 30 − 30）', await t.pi());
    await t.act('limEdit'); await t.W(400); if (await t.p.isVisible('#pin-pad')) await t.pin();
    await t.p.click('#sheet [data-act=limSet][data-k="wd"][data-v="30"]'); await t.W(200); await t.go('ja');
    ok((await t.pi()).base === 30 && (await t.pi()).left === 30, '再改成 30：回到日语也是 30', await t.pi());
    // 时间到了：进不去；清空进度也不多给
    await t.play(120);
    ok((await t.pi()).over && await t.E(() => EchoGame.T.advStopWhy()) === 'time' && await t.E(() => EchoGame.T.advEnterOk()) === false && /今天的冒险时间到啦/.test(await t.sheet()), '一共用完：大地图进不去', [await t.pi(), await t.sheet()]);
    await t.E(() => EchoGame.closeModal()); await t.go('zh');
    ok((await t.pi()).over && await t.E(() => EchoGame.T.advEnterOk()) === false, '再换一门没玩过的：也进不去', await t.pi());
    await t.E(() => EchoGame.closeModal()); await t.act('reset'); await t.W(300); if (await t.p.isVisible('#pin-pad')) await t.pin();
    await t.p.fill('#reset-in', '清空'); await t.act('resetGo'); await t.W(700);
    ok((await t.pi()).over, '清空这门的进度：时间不会跟着清', await t.pi());
    // 手机日期往回调一天
    await t.E(() => { localStorage.setItem('__shift', '-1'); }); await t.boot();
    let x = await t.pi();
    ok(x.back && x.over, '手机日期往回调一天：不多给', x);
    await t.E(() => { EchoGame.dayLog().pract = 9; }); await t.go('es'); x = await t.pi();
    ok(x.over && x.back && await t.E(() => EchoGame.T.advEnterOk()) === false, '往回调以后换一门、再多学：也不多给', x);
    x = await t.sheet(); ok(/从今天重新开始/.test(x), '时间到了那一页告诉家长怎么办', x);
    await t.E(() => EchoGame.closeModal());
    // 调错了的：家长输密码，从今天重新开始
    await t.act('clockReset'); await t.W(300); if (await t.p.isVisible('#pin-pad')) await t.pin();
    x = await t.pi(); ok(!x.back && !x.over && (await t.rec()).d === at(-1), '家长输了密码「从今天重新开始」：照这一天的算', [x, await t.rec()]);
    // 第二天：重新有一整天的
    await t.E(() => { localStorage.setItem('__shift', '1'); }); await t.boot();
    x = await t.pi(); ok(x.left === 30 && x.bonus === 0 && !x.back, '第二天：重新有一整天的', x);
    await end(t);

    // 两个标签页一起玩：加的是同一份
    t = await open({ who: 'kid' });
    const b = await t.tab(); await b.boot();
    await t.play(20); await b.play(20); await t.play(20); await b.play(20);
    ok((await t.pi()).left === 25 && (await b.pi()).left === 25, '两个标签页各玩 10 分钟：一共算 20', [await t.pi(), await b.pi()]);
    await b.go('es'); await b.play(20); await t.play(20);
    ok((await t.pi()).left === 15 && (await b.pi()).left === 15, '一个学英语、一个学西语也一样', [await t.pi(), await b.pi(), await t.rec()]);
    await end(t);

    // 更新以前就玩过的（还没有合着算的那份）、那份坏了、删掉了：从四份存档里今天的记录拼出来
    t = await open({ who: 'kid', log: { en: { play: 12 }, es: { play: 8, pract: 1 }, zh: { play: 5 } } });
    ok((await t.pi()).left === 30 && (await t.pi()).bonus === 10, '刚更新：今天在三门语言里玩过的都算上（12 + 8 + 5，多学一样）', [await t.pi(), await t.rec()]);
    for (const bad of ['{"d":', '[]', '{"d":"abc","p":3}', '{"d":"' + DAY + '","p":{"en":"x","es":-50},"x":null}', null]) {
      await t.E(v => { if (v === null) localStorage.removeItem('echo-play'); else localStorage.setItem('echo-play', v); }, bad);
      const y = await t.pi(); ok(y.on && y.left <= (bad && /"es":-50/.test(bad) ? 33 : 30), '那份坏了（' + (bad || '没有了') + '）：不多给、不出错', y);
      await t.E(() => localStorage.removeItem('echo-play'));
    }
    // 恢复一份早上的备份：时间不会跟着回去
    await t.play(40); const left = (await t.pi()).left;
    await t.E(d => { const o = JSON.parse(localStorage.getItem('echo-island-v1')); o.log[d].play = 0; o.log[d].pract = 0; o.settings.limit = { on: false }; localStorage.setItem('echo-island-v1', JSON.stringify(o)); EchoGame.T.RT.noSave = true; }, DAY); await t.boot();
    ok(left === 20 && (await t.pi()).left <= 20, '换回早上的存档：玩过的还算着', [left, await t.pi()]);
    await end(t);

    // 大人、13–17：不限，也不往手机里记
    for (const who of ['adult', 'teen']) {
      t = await open({ who, pub: 1, log: { en: { play: 300 }, es: { play: 300 } } });
      await t.play(8); x = await t.pi();
      ok(!x.on && !x.over && await t.E(() => EchoGame.T.advStopWhy()) === '' && await t.rec() === null, who + '：不限时，也没有记', [x, await t.rec()]);
      await end(t);
    }
    // 公开版的孩子也一样
    t = await open({ who: 'small', pub: 1 }); await t.play(80); await t.go('es');
    ok((await t.pi()).on && (await t.pi()).left === 25, '公开版、6–8 岁：也合着算', await t.pi());
    await end(t);
  });

  await br.close(); s.close();
}

(async () => {
  if (want('fame')) await fame();
  if (['switch', 'reset', 'limit'].some(want)) await main();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('✗ 测试自己出错：' + e.stack); process.exit(1); });
