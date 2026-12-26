// 玩家长什么样（people.js 的 hero、setup.js 的 look / askLook、teach/ 里四处取样子的地方）：node tests/who-look.test.js [--node 只跑 A] [--only=start,stage,lesson,errand,inside,map,others] [--pics 顺便拍四张图]
//   规矩：成年人不管选没选过、图下没下好，课里、步骤里、差事里、骑怪兽、对战都不会画成男孩女孩；孩子、青少年、家庭版、还不知道是谁的，和以前一样。
//   A 不开浏览器：八种人 × 存档里写着什么 → 是谁、能选谁、问不问；传说的角色牌（都是孩子）只给孩子
//   B 浏览器（开着 ?teach=1）：
//     start   第一次打开：答完「18 岁以上」紧接着选样子，题目可见，读屏能分清两个按钮，选完接着问会多少
//     stage   舞台：换成图没下好的人、不认识的人 → 台上没有人，不留着上一个，也不拿孩子顶替
//     lesson  上一节课（没选过样子）：对话里自己的头像、收尾的背影都是 tr2；从头到尾没要过一张男孩女孩的图
//     errand  开场的「去用一下」：给的是两个大人；选了 tr3，大地图上就是 tr3
//     inside  手机走不了大地图：同一段在上课的画面里演，给的也是两个大人
//     map     以前就在用的人：进大地图以前问一次，关掉 = 照旧（选过女孩的是 tr3），下次不问；骑怪兽、对战、衣柜里换
//     others  孩子、青少年、还不知道是谁：不问，男孩女孩，衣柜里没有换人那一行；成年人改成孩子，样子马上变回来
'use strict';
const path = require('path'), fs = require('fs'), vm = require('vm'), WHO = require('./who-kit.js'), ROOT = path.join(__dirname, '..');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = n => !ONLY.length || ONLY.includes(n), PICS = process.argv.includes('--pics');
let fails = 0; const ok = (c, m, x) => { if (!c) fails++; console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + JSON.stringify(x).slice(0, 700))); return !!c; };

// ---------- A ----------
function partA() {
  console.log('—— A 不开浏览器 ——');
  const Who = require('../who.js'), src = fs.readFileSync(path.join(ROOT, 'people.js'), 'utf8');
  // 一个只有存档的浏览器：teach = 公开版（新教学开着）；who = echo-who 里写着谁（undefined = 没有这一格）
  const world = (who, player, teach) => {
    const S = WHO.save({ player: player || {}, settings: {}, teach: { v: 1, step: 'done', know: 'some' } }, who || null, { look: false }), box = { 'echo-island-v1': JSON.stringify(S) }; if (who !== undefined) box['echo-who'] = WHO.box(who);
    const w = { EchoTeach: { on: teach !== false, S }, localStorage: { get length() { return Object.keys(box).length; }, key: i => Object.keys(box)[i], getItem: k => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); } } };
    w.EchoWho = Who.make(w); w.window = w; vm.runInNewContext(src, w); return { P: w.EchoPeople, S };
  };
  const is = (who, player, teach) => { const { P, S } = world(who, player, teach); return [P.hero.id(S), P.hero.asked(S), P.hero.ids().join()].join(' '); };
  const G = [{}, { gender: 'boy' }, { gender: 'girl' }, { gender: 'girl', fig: 'tr3' }, { gender: 'boy', fig: 'tr2' }, { gender: 'girl', fig: 'boy' }, { gender: 'girl', fig: 'nobody' }];
  const wa = ['tr2 false', 'tr2 false', 'tr3 false', 'tr3 true', 'tr2 true', 'tr3 false', 'tr3 false'].map(x => x + ' tr2,tr3'), ga = G.map(p => is('adult', p));
  ok(JSON.stringify(ga) === JSON.stringify(wa), '成年人：没选过是 tr2（以前选过女孩的 tr3），选过的照选的，坏的记号当没选过；只能选两个大人', ga);
  ok(is('adult', { gender: 'boy', fig: 'tr3' }) === 'tr2 true tr2,tr3', '存档里 fig 和 gender 对不上：听 gender 的（大地图、对战、念台词的声音都看它）');
  const wk = ['boy false', 'boy true', 'girl true', 'girl true', 'boy true', 'girl true', 'girl true'].map(x => x + ' boy,girl');
  for (const [n, who, teach] of [['青少年', 'teen'], ['9–12 岁', 'kid'], ['6–8 岁', 'small'], ['还没答', null], ['家庭版的孩子', 'kid', false], ['家庭版自己学的', 'adult', false]]) { const g = G.map(p => is(who, p, teach)); ok(JSON.stringify(g) === JSON.stringify(wk), n + '：男孩女孩，只看 gender，和以前一样', g); }
  {
    const { P, S } = world('adult', {}); ok(!P.hero.set(S, 'boy') && !P.hero.set(S, 'kid') && P.hero.set(S, 'tr3') && S.player.fig === 'tr3' && S.player.gender === 'girl', '成年人选不了男孩女孩；选了 tr3，对手和声音跟着记成 girl', S.player);
    const k = world('kid', {}); ok(!k.P.hero.set(k.S, 'tr2') && k.P.hero.set(k.S, 'girl') && k.S.player.gender === 'girl' && !('fig' in k.S.player), '孩子选不了大人，存档里也不多写一格', k.S.player);
    P.LOOKS.boy.id = 'tr2'; ok(P.lookOf('boy').id === 'boy' && P.lookOf('girl').id === 'girl' && P.lookOf('chef') === P.LOOKS.chef && k.P.lookOf('boy') === k.P.LOOKS.boy, '岛民写的 look: boy / girl：成年人玩的时候也还是那个孩子，不会变成他自己的脸');
    ok(P.hero.ids().every(id => !Who.isKid(id)), '两个大人在 who.js 那边也算大人');
  }
  // 图都在：两个大人和男孩女孩一样，每人 8 张舞台图、站着的、头像、12 套衣服
  const F = require('../wardrobe.js'), need = []; ['tr2', 'tr3'].forEach(id => { ['f', 'b'].forEach(v => ['idle', 'hold', 'wave', 'happy'].forEach(p => need.push('teach/people/' + id + '-' + v + '-' + p))); need.push('people2d/' + id, 'people2d/' + id + '_p'); F.IDS.forEach(k => need.push('people2d/fit/' + id + '-' + k, 'people2d/fit/' + id + '-' + k + '_p')); });
  const miss = need.filter(f => !fs.existsSync(path.join(ROOT, 'assets', f + '.webp'))).concat(['tr2', 'tr3'].filter(id => !fs.existsSync(path.join(ROOT, 'assets/people3d', id + '.glb')))); ok(!miss.length, '两个大人的图都在：' + need.length + ' 张和 2 个模型', miss);
  // 传说的角色牌（画的都是孩子）只有孩子抽得到
  const TR = require('../teach/trial.js'); require('../lang.js'); require('../teach/trial/en.js'); require('../teach/trial/mean.js'); const bank = global.ECHO_TRIAL.en;
  const card = who => { let n = 0; for (let i = 1; i <= 12; i++) { const t = TR.start({ bank, who, rng: () => ((i * 37) % 97) / 97 }), q = t.now(); for (let k = 0; k < 3; k++) { const c = t.now(); if (c.kind === 'card' || c.card) n++; if (c.kind !== 'rest' && c.kind !== 'card') break; t.next(); } if (q.card) n++; } return n; };
  ok(card('kid') > 0 && !card('adult') && !card('teen'), '传说的角色牌：孩子有，成年人、青少年没有', [card('kid'), card('adult'), card('teen')]);
}

// ---------- B ----------
async function partB() {
  const L = require('../tools/look/lib'), { s: srv, base } = await L.serve(), br = await L.launch({}), OUT = path.join(__dirname, 'screenshots', 'who-look'), SHOW = 'C:/Claude/handoff/adult/pics'; fs.mkdirSync(OUT, { recursive: true });
  // 上午十点（晚上九点半以后孩子进不了大地图）；要过哪些图都记下来
  const TEN = () => { const D = Date, off = (10 - new D().getHours()) * 36e5; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }; };
  const KID = /\/assets\/(?:teach\/people|people2d(?:\/fit)?|people3d(?:\/lo)?)\/(?:boy|girl)[-_.]/;   // lo = 减过面的那一份，弱手机、远处的人用它
  async function page(o) {
    o = o || {}; const ctx = await br.newContext({ viewport: o.land ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: o.dsf || 1, locale: 'zh-CN' }), p = await ctx.newPage(), errs = [], asked = []; p.setDefaultTimeout(120000);
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); }); p.on('request', r => asked.push(r.url())); await p.addInitScript(TEN);
    if (o.block) await p.route(o.block, r => r.abort());
    if (o.fresh) await WHO.seed(p, null); else {
      const sv = L.SAVE(o.gfx || '2d', o.save || {}); sv.settings.ui = 'zh'; sv.teach = { v: 1, know: 'some', step: 'done', own: { name: 'Leo' }, done: {} }; delete sv.player.gender; WHO.save(sv, o.who === undefined ? 'adult' : o.who, { look: false }); if (o.edit) o.edit(sv);
      await p.goto(base + '/tools/perf/blank.html'); await p.evaluate(([s, w]) => { localStorage.setItem('echo-who', w); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-island-v1', JSON.stringify(s)); }, [sv, WHO.box(o.who === undefined ? 'adult' : o.who)]);
    }
    await p.goto(base + '/index.html?teach=1&look=new&live=1');
    await (o.fresh ? p.waitForSelector('#teach-start [data-lang=en]') : p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.E && EchoTeach.E.teach && window.TeachErrand && window.TeachStage, null, { timeout: 120000 }));
    const E = (f, a) => p.evaluate(f, a), t = {
      ctx, p, errs, asked, E, W: ms => p.waitForTimeout(ms), kid: () => asked.filter(u => KID.test(u)).map(u => u.replace(/^.*assets\//, '')), had: re => asked.some(u => re.test(u)), came: async re => { for (let i = 0; i < 300; i++) { if (asked.some(u => re.test(u))) return true; await p.waitForTimeout(200); } return false; },
      until: (f, a, ms) => p.waitForFunction(f, a, { timeout: ms || 60000, polling: 120 }).then(() => true, () => false), me: () => E(() => ({ id: EchoPeople.hero.id(EchoGame.S), boy: EchoPeople.LOOKS.boy.id, girl: EchoPeople.LOOKS.girl.id, p: EchoGame.S.player })),
      cards: q => E(q => [...document.querySelectorAll(q + ' .te-tag img')].map(i => i.src.replace(/^.*people2d\//, '')), q),
      // 上课那套：该说的都说对，走到收尾
      async drive(stop) { for (let i = 0; i < 500; i++) { const s = await E(() => { const s = TeachLesson.T.state(); return { kind: s.kind, w: s.waiting, busy: s.busy }; }); if (stop && await stop(s)) return s; if (s.kind === 'end' && s.w) return s; if (s.w) await E(() => TeachLesson.T.tap('right!')); await p.waitForTimeout(150); } return null; },
      ready: () => E(() => { TeachLesson.T.hear((exp, st) => { const f = s => String(s || '').replace(/\{NAME(?::[A-Za-z]+)?\}/g, 'Leo').replace(/\{COUNTRY(?::[A-Za-z]+)?\}/g, 'Brazil').replace(/\{N(?::[A-Za-z]+)?\}/g, 'three').replace(/\{[A-Z]+\d?(?::[A-Za-z]+)?\}/g, 'x'); if (exp) return f(exp); const e = st && st.show && EchoTeach.course.view(st.show, EchoTeach.S.teach.own.form); return e && e.t ? f(e.t) : 'hello'; }); TeachLesson.T.fast(true); }),
      first: () => E(() => { const C = EchoTeach.course, K = EchoTeach.know, l = C.lessons[0]; EchoGame.S.teach.own.COUNTRY = Object.keys(C.data.own.country)[0]; EchoGame.S.teach.done[l.id] = { a: K.day(), b: K.day() }; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); EchoTeach.save(); }),   // 第 1 节上过了
      async shot(name, pic) { const f = path.join(OUT, name + '.png'); await p.screenshot({ path: f, timeout: 90000 }).catch(() => console.log('  （没拍成：' + name + '）')); if (PICS && pic) await p.screenshot({ path: path.join(SHOW, pic + '.jpg'), type: 'jpeg', quality: 88, timeout: 90000 }).catch(() => {}); },
      end: async m => { ok(!errs.length, m + '：没有报错', errs.slice(0, 3)); await ctx.close(); },
    };
    return t;
  }
  try {
    if (want('start')) {
      console.log('—— start 第一次打开 ——');
      const t = await page({ fresh: true, dsf: PICS ? 2 : 1 }), p = t.p;
      await p.locator('#teach-start [data-lang=en]').click(); await p.locator('#teach-start [data-who=adult]').click(); await p.locator('#who-sure [data-w=yes]').click();
      t.asked.length = 0;   // 还没答的时候按孩子备好男孩的模型，不算
      await t.E(() => EchoWho.set('adult'));   // 开始页自己告诉 who.js 了的话（B 包），这一句什么都不做
      ok(await t.until(() => document.querySelectorAll('#look-ask .te-tag img').length === 2 && [...document.querySelectorAll('#look-ask .te-tag img')].every(i => i.complete && i.naturalWidth)), '答完「18 岁以上」，紧接着是选样子'); await t.W(500);
      ok(JSON.stringify(await t.cards('#look-ask')) === '["tr2_p.webp","tr3_p.webp"]', '两个大人', await t.cards('#look-ask'));
      const q = await t.E(() => ({ txt: document.getElementById('look-ask').innerText.trim(), aria: [...document.querySelectorAll('#look-ask .te-tag')].map(e => e.getAttribute('aria-label') || (e.querySelector('[aria-label]') || { getAttribute: () => '' }).getAttribute('aria-label')), x: !!document.querySelector('#look-ask .te-x:not([hidden])'), top: document.getElementById('look-ask').contains(document.elementFromPoint(195, 700)) }));
      ok(q.txt === '选你的角色' && q.aria.length === 2 && q.aria.every((a, i) => a === q.txt + ' ' + (i + 1)) && q.x && q.top, '选角色的标题看得见，读屏能分清两个按钮，能关掉，盖在最上面', q);
      await t.shot('start', 'f-pick');
      await t.E(() => document.querySelectorAll('#look-ask .te-tag')[1].click());
      ok(await t.until(() => !document.getElementById('look-ask') && document.querySelector('#teach-start [data-know=none]')), '选完接着问「会多少？」'); const m = await t.me();
      ok(m.id === 'tr3' && m.p.fig === 'tr3' && m.p.gender === 'girl' && m.girl === 'tr3' && m.boy === 'tr2', '记进存档，大地图和对战拿的样子也换好了', m);
      await t.E(() => { EchoSetup.askLook(() => { window.__go = 1; }); }); ok(await t.E(() => window.__go === 1 && !document.getElementById('look-ask')), '选过了：不再问');
      ok(!t.kid().length, '没要过一张男孩女孩的图', t.kid()); await t.end('start');
    }
    if (want('stage')) {
      console.log('—— stage 图没下好 ——');
      const t = await page({ block: /teach\/people\/tr3-/ }), r = await t.E(async () => {
        const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99'; document.body.appendChild(d); const st = TeachStage.create(d, { place: 'beach' }), W = ms => new Promise(r => setTimeout(r, ms)), out = {};
        const see = async (k, n) => { for (let i = 0; i < (n || 250); i++) { await W(100); if (document.querySelector('.ts-pimg') && document.querySelector('.ts-pimg').closest('.ts-actor').classList.contains('on')) break; } await W(300); const i = d.querySelector('.ts-pimg'); out[k] = i && i.closest('.ts-actor').classList.contains('on') ? (i.src.match(/people\/(\w+)-/) || [])[1] : ''; };
        st.player('tr2', 'back'); await see('tr2'); st.player('tr2', 'front', { state: 'wave' }); await see('wave'); st.player('tr3', 'back'); await W(1500); await see('tr3', 20); st.player(null); await W(500); st.player('tr3', 'back'); await see('new', 40); st.player(null); await W(500);
        for (const k of [undefined, null, 'nobody', 'kid']) { st.player(k, 'back'); await W(300); out['x:' + k] = d.querySelectorAll('.ts-pimg').length; } st.player('boy', 'back'); await see('boy'); await st.preload(['me:tr2', 'me:nobody']); out.has = ['tr2', 'tr3', 'boy', 'nobody'].map(x => TeachStage.has(x)).join(); st.destroy(); d.remove(); return out;
      });
      ok(r.tr2 === 'tr2' && r.wave === 'tr2', '有图：画出来', r); ok(r.tr3 === '' && r.new === '', '换成图没下好的人：台上没有人，不留着上一个', r);
      ok(['undefined', 'null', 'nobody', 'kid'].every(k => r['x:' + k] === 0) && r.boy === 'boy' && r.has === 'true,true,true,false', '不认识的：不画；男孩女孩照旧', r); await t.end('stage');
    }
    if (want('lesson')) {
      console.log('—— lesson 没选过样子，上一节课 ——');
      const t = await page({ land: true, dsf: PICS ? 1.8 : 1 }); await t.ready();
      await t.E(() => { const c = TeachStage.create; window.__pl = []; window.__faces = {}; TeachStage.create = function () { const st = c.apply(this, arguments), f = st.player; st.player = (l, v, o) => { __pl.push(l); return f(l, v, o); }; return st; }; new MutationObserver(() => document.querySelectorAll('.te-lines img.face').forEach(i => { __faces[i.src.replace(/^.*people2d\//, '')] = 1; })).observe(document.body, { childList: true, subtree: true }); EchoTeach.open('0.1'); });
      const s = await t.drive(); ok(s && s.kind === 'end', '走到收尾', s); await t.until(() => { const i = document.querySelector('.ts-pimg'); return i && i.closest('.ts-actor').classList.contains('on'); }, null, 15000); await t.W(900);
      const r = await t.E(() => ({ pl: window.__pl, faces: Object.keys(window.__faces), img: (document.querySelector('.ts-pimg') || {}).src }));
      ok(r.pl.length && r.pl.every(x => x === 'tr2') && /tr2-b-happy/.test(r.img || ''), '收尾那一页看着风筝的背影是 tr2', r); ok(r.faces.includes('tr2_p.webp') && !r.faces.some(f => /^(boy|girl)/.test(f)), '「目标」那几句话里自己的头像是 tr2', r.faces);
      await t.shot('lesson', 'f-lesson'); ok(!t.kid().length, '没要过一张男孩女孩的图', t.kid()); await t.end('lesson');
    }
    if (want('errand')) {
      console.log('—— errand 开场的「去用一下」——');
      const t = await page({ gfx: 'high', dsf: PICS ? 2 : 1, edit: sv => { sv.mon.box = []; sv.mon.team = []; sv.mon.dex = {}; sv.world.flags = {}; sv.world.map = 't0'; sv.world.x = 9; sv.world.y = 18; delete sv.player.name; } }); await t.ready();
      await t.first(); await t.E(() => { window.__echoLive = true; TeachErrand.T.fast = false; EchoTeach.errand('0.1'); });
      // 机器忙，6 秒没画好会改在上课的画面里演：再去一次（第二次东西都读好了）
      const up = () => t.until(() => document.querySelectorAll('#teach-errand .te-er-pick .te-tag').length === 2 || TeachErrand.T.log.some(x => /^fall/.test(x)), null, 60000);
      await up(); if (await t.E(() => TeachErrand.T.log.some(x => /^fall/.test(x)))) { console.log('  （6 秒没画好，再去一次）'); await t.E(() => { EchoTeach.home(true); }); await t.W(1500); await t.E(() => { TeachErrand.T.log.length = 0; EchoTeach.errand('0.1'); }); await up(); }
      const got = await t.E(() => document.querySelectorAll('#teach-errand .te-er-pick .te-tag').length === 2 && !document.getElementById('look-ask')); const c = await t.cards('#teach-errand .te-er-pick'); ok(got && c.join() === 'tr2_p.webp,tr3_p.webp', '没选过：先问，给的是两个大人', c);
      ok(await t.E(() => /选你的角色/.test(document.querySelector('#teach-errand .te-er-pick').innerText)), '这里写着「选你的角色？」');
      await t.E(() => document.querySelectorAll('#teach-errand .te-er-pick .te-tag')[1].click()); const m = await t.me(); ok(m.id === 'tr3' && m.p.fig === 'tr3' && m.girl === 'tr3', '选了 tr3，大地图上的主角跟着换', m);
      ok(await t.until(() => TeachLesson.T.state().kind === 'talk', null, 90000), '跑过去，回声博士先开口'); await t.W(1500); await t.shot('errand', 'f-errand');
      ok(await t.E(() => EchoPeople.modelOf(EchoWorld._debug().talkLook ? EchoWorld._debug().talkLook() : EchoPeople.LOOKS.girl)) === 'tr3' && t.had(/people3d\/tr3\.glb/), '大地图上装的是 tr3 的模型'); ok(!t.kid().length, '没要过一张男孩女孩的图、模型', t.kid()); await t.end('errand');
    }
    if (want('inside')) {
      console.log('—— inside 走不了大地图：开场在上课的画面里演 ——');
      const t = await page({ edit: sv => { sv.mon.box = []; sv.mon.team = []; sv.mon.dex = {}; sv.world.flags = {}; } }); await t.ready();
      await t.first(); await t.E(() => { TeachErrand.T.force = 'lesson'; TeachErrand.T.fast = false; EchoTeach.errand('0.1'); });
      const got = await t.until(() => document.querySelectorAll('#teach .te-er-cover .te-tag').length === 2, null, 60000), c = await t.cards('#teach .te-er-cover'); ok(got && c.join() === 'tr2_p.webp,tr3_p.webp', '也是两个大人', c);
      await t.E(() => document.querySelectorAll('#teach .te-er-cover .te-tag')[0].click()); const m = await t.me(); ok(m.id === 'tr2' && m.p.fig === 'tr2' && m.p.gender === 'boy', '选了 tr2', m); ok(!t.kid().length, '没要过一张男孩女孩的图', t.kid()); await t.end('inside');
    }
    if (want('map')) {
      console.log('—— map 以前就在用的人 ——');
      const t = await page({ gfx: 'low', dsf: PICS ? 2 : 1, save: { run: true, ride: true, lead: 'watchdog', badges: { 0: 1 } }, edit: sv => { sv.player.gender = 'girl'; } });
      let m = await t.me(); ok(m.id === 'tr3' && !m.p.fig && m.girl === 'tr3' && m.boy === 'tr2', '还没问：先当 tr3（以前选过女孩）', m);
      await t.E(() => { window.__echoLive = true; const e = document.createElement('i'); e.dataset.act = 'wEnter'; document.body.appendChild(e); e.click(); e.click(); e.remove(); });
      ok(await t.until(() => document.querySelectorAll('#look-ask .te-tag').length === 2) && await t.E(() => /选你的角色/.test(document.getElementById('look-ask').innerText) && EchoTeach.E.RT.scr !== 'world'), '进大地图以前问一次「选你的角色？」');
      await t.W(600); await t.shot('old'); await t.E(() => document.querySelector('#look-ask .te-x').click());
      ok(await t.until(() => { try { const d = EchoWorld._debug(); return EchoTeach.E.RT.scr === 'world' && d.R && d.M && d.R.info && d.R.info().render.frame > 2; } catch (e) { return false; } }, null, 240000), '不选、关掉：接着进大地图'); m = await t.me(); ok(m.id === 'tr3' && m.p.fig === 'tr3', '照旧是 tr3，记下问过了', m);
      await t.E(() => EchoSetup.askLook(() => { window.__go = 1; })); ok(await t.E(() => window.__go === 1 && !document.getElementById('look-ask')), '下次不问');
      ok(await t.came(/people3d\/(?:lo\/)?tr3\.glb/), '大地图上装的是 tr3 的模型');
      // 骑怪兽
      await t.E(() => { const d = EchoWorld._debug(); d.M.npcs.forEach(n => { n.sight = 0; }); d.PL.x = d.PL.fx = 22; d.PL.y = d.PL.fy = 9; }); await t.W(800); await t.E(() => EchoRide.ask('on')); const on = await t.until(() => EchoRide.riding(), null, 60000);
      ok(on, '骑上去了'); await t.p.keyboard.down('ArrowLeft'); await t.W(1200); await t.shot('ride', 'f-ride'); await t.p.keyboard.up('ArrowLeft'); await t.E(() => EchoRide.ask('off')); await t.until(() => !EchoRide.on(), null, 30000);
      // 衣柜里换
      await t.E(() => { EchoFit.sheet(); }); ok(await t.E(() => document.querySelectorAll('#ft-top [data-act=ftFace]').length === 2 && document.querySelector('[data-act=ftFace][data-k=tr3]').getAttribute('aria-pressed') === 'true'), '衣柜里有两个大人，亮着的是 tr3'); await t.shot('wardrobe');
      await t.E(() => document.querySelector('[data-act=ftFace][data-k=tr2]').click()); m = await t.me(); ok(m.id === 'tr2' && m.p.gender === 'boy' && m.boy === 'tr2' && await t.E(() => /tr2/.test(document.querySelector('#ft-top .ft-big').src)), '点一下换成 tr2，衣服也穿在 tr2 身上', m);
      await t.E(() => EchoGame.closeModal()); ok(await t.came(/people3d\/(?:lo\/)?tr2\.glb/), '大地图上跟着换');
      // 对战：自己那一边站的是谁（和训练师打才画人）
      await t.E(() => { EchoWorld._debug().battle('trainer', { foes: [MonsterGame.newMon('nibbler', 3)], trainer: { name: 'Mia', look: EchoPeople.LOOKS.mia } }); }); await t.until(() => document.getElementById('b-panel'), null, 60000); await t.W(2500); await t.shot('fight');
      const f = await t.E(() => [...document.querySelectorAll('#battle img, .battle img')].map(i => (i.src.match(/people2d\/(?:fit\/)?([\w-]+)/) || [])[1]).filter(Boolean)); ok(!f.some(x => /^(boy|girl)/.test(x)), '对战里没有男孩女孩的图', f);
      ok(!t.kid().length, '从头到尾没要过一张男孩女孩的图、模型', t.kid()); await t.end('map');
    }
    if (want('others')) {
      console.log('—— others 孩子、青少年、还不知道是谁 ——');
      for (const [who, n] of [['kid', '孩子'], ['teen', '青少年'], [null, '还没答']]) {
        const t = await page({ who, edit: sv => { sv.player.gender = 'girl'; } }), m = await t.me(); await t.E(() => EchoSetup.askLook(() => { window.__go = 1; }));
        ok(m.id === 'girl' && m.boy === 'boy' && m.girl === 'girl' && await t.E(() => window.__go === 1 && !document.getElementById('look-ask')), n + '：不问，还是女孩', m);
        ok(await t.E(() => { EchoFit.sheet(); const r = !document.querySelector('[data-act=ftFace]') && /girl/.test(document.querySelector('#ft-top .ft-big').src); EchoGame.closeModal(); return r; }), n + '：衣柜里没有换人那一行'); ok(t.kid().length > 0, n + '：要的是男孩女孩的图（对照：上面那几段的「没要过」不是认不出来）');
        if (who === 'kid') {
          await t.E(() => { const s = EchoGame.S; s.player.gender = ''; }); await t.E(() => { const d = document.createElement('div'); d.id = '__k'; document.body.appendChild(d); const K = TeachKite.mount(d, { lang: 'en', mean: 'zh' }), s = K.screen({ sand: true }); s.dune.append(...TeachErrand.lookCards(K, () => {})); }); ok((await t.cards('#__k')).join() === 'boy_p.webp,girl_p.webp', '孩子选样子：还是先男孩、再女孩', await t.cards('#__k'));
          await t.E(() => { document.querySelectorAll('#__k .te-tag')[1].click(); document.getElementById('__k').remove(); }); ok((await t.me()).p.gender === 'girl' && !('fig' in (await t.me()).p), '存档里写的和以前一样', (await t.me()).p);
          await WHO.set(t.p, 'adult', { look: false }); const a = await t.me(); await WHO.set(t.p, 'kid'); const b = await t.me(); ok(a.id === 'tr3' && a.girl === 'tr3' && b.id === 'girl' && b.girl === 'girl' && b.boy === 'boy', '换成成年人、再换回孩子：样子马上跟着变，不会留着大人的', [a, b]);
        }
        if (who === 'kid') {   // 选样子那一页开着的时候换成孩子
          await t.E(() => { EchoGame.S.player = {}; }); await WHO.set(t.p, 'adult', { look: false }); const open = await t.E(() => { EchoSetup.askLook(); return !!document.getElementById('look-ask'); }); await WHO.set(t.p, 'kid'); const z = await t.me();
          ok(open && !(await t.E(() => !!document.getElementById('look-ask') || EchoSetup.asking())) && !z.p.gender && !z.p.fig && z.boy === 'boy' && z.girl === 'girl', '开着那一页换成孩子：收起来，不替他选，开场照旧问他', z);
        }
        await t.end(n);
      }
      // 别的课里选过：接着用，不再问
      const t = await page({}); await t.E(() => { const o = JSON.parse(localStorage.getItem('echo-island-v1')); o.player = { gender: 'girl', fig: 'tr3', name: 'Leo' }; localStorage.setItem('echo-island-v1@es', JSON.stringify(o)); EchoSetup.look(); }); const m = await t.me(); ok(m.id === 'tr3' && m.p.fig === 'tr3', '换一门课：上一门课里选过的接着用', m); await t.end('换课');
    }
  } catch (e) { ok(false, '跑到一半出错：' + String(e.stack || e).slice(0, 500)); } finally { await br.close(); srv.close(); }
}
(async () => { if (!ONLY.length || want('node')) partA(); if (!process.argv.includes('--node')) await partB(); console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0); })();
