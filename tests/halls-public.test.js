// 公开版的挑战馆门厅（isles/*.js 里 C.E.teach 那几段）：node tests/halls-public.test.js  [--node 只跑 A] [--gpu]
//   A 不开浏览器：四门课 × 七种界面语言，把第 0、2、3、4、5、6、8、10、12 岛的门厅走一遍（答对一遍、答错一遍）——
//     每道题只有一个对的选项，别的门不拿「什么时候说都对」的问候当错的；只听的那页不露出答案的意思，写着该做什么；
//     每一页都有界面语言的字，「说对了」「走错了」一页都不会被「没翻的不放」拿掉；第 9 岛的口令剩不到 3 秒不报，对话开过一整轮灯也照样报；
//     第 5、8、10 岛踩错了写着「不是这个，回到起点」；左上角的那行提示不是英文；日语、中文每一句都登记了读音
//   B 浏览器：日语、中文的每一句用真的 E.ruby 都标得出读音；（西语课、葡萄牙语界面）第 3 岛点一个选项真的去要声音；答错、答对的结果页都看得见；问候语打分不看选项的先后
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900))); if (!c) fails++; return c; };
const COURSES = ['en', 'es', 'ja', 'zh'], UIS = ['zh', 'en', 'es', 'pt', 'ja', 'id', 'zh-Hant'];
const CJK = /[\u3400-\u9fff]/;
const READ = { ja: new Map(), zh: new Map() }, LINES = { ja: new Set(), zh: new Set() };   // 门厅登记的读音、门厅里要学的每一句（B 里拿去真的标一遍）

// ---------- A 不开浏览器 ----------
const ctx = { window: {}, console, setInterval: f => { ctx.tick = f; return 1; }, clearInterval() {} };
vm.createContext(ctx);
const run = f => vm.runInContext(rd(f), ctx, { filename: f });
run('i18n.js');
['es', 'pt', 'ja', 'id', 'zh-Hant'].forEach(l => ['', 'story-'].forEach(p => { ctx.EchoI18n = ctx.window.EchoI18n; run('i18n/' + p + l + '.js'); }));
['maps.js', 'people.js', 'story.js'].forEach(run);
const HOOK = {}, isle0 = ctx.window.EchoStory.isle;
ctx.window.EchoStory.isle = (z, h) => { HOOK[z] = h; isle0(z, h); };
[...rd('index.html').matchAll(/<script src="(isles\/[^"]+)"/g)].forEach(m => run(m[1]));
const I = ctx.window.EchoI18n, MAPS = ctx.window.EchoMaps;
// world.js 的 untold：原样抄出来跑（没翻成界面语言的台词这一段不放）
const U = (() => { const s = rd('world.js'), i = s.indexOf('  function untold(pages) {'), j = s.indexOf('\n  }', i); return s.slice(i, j + 4); })();
const untoldOf = lang => vm.runInNewContext('(function(E, I18N, glOf){' + U + ';return untold;})', {})({ lang }, I, pg => (pg.gl !== undefined ? pg.gl : I.gloss(pg)));

// 一套假的地图上下文：talk 把页记下来，照 right 选对的或者错的，把结果页接着放
function make(course, id, right) {
  const map = MAPS.get(id), over = {}, open = new Set(), flags = new Set(['starter']), talks = [], said = [], notes = [], noop = () => {};
  const C = {
    E: { teach: {}, course: course === 'en' ? undefined : course, lang: course === 'en' ? null : course, S: { mon: { badges: {} } }, SFX: new Proxy({}, { get: () => noop }), confetti: noop, save: noop, say: (t, r, g, own) => said.push([t, own]), contentAdd: l => { if (READ[course]) l.forEach(e => { if (!READ[course].has(e.t)) READ[course].set(e.t, e); }); } },
    map, pl: { x: 1, y: 20 }, plook: () => 'kidM', talks, said, notes, open, flag: k => flags.has(k), set: k => flags.add(k), note: t => { if (t) notes.push(t); }, refresh: noop, teleport: noop, faceEach: noop, closeGate: noop,
    npc: f => map.npcs.find(f), over: (x, y) => (over[x + ',' + y] !== undefined ? over[x + ',' + y] : (map.over && map.over[y] || '')[x]), setOver: (x, y, c) => { over[x + ',' + y] = c; },
    gateOpen: i => open.has(i), openGate: i => { (map.gates || []).forEach(g => { if (i === 'all' || g.i === i) open.add(g.i); }); open.add(i); },
    async talk(pages) {
      const all = [], q = pages.filter(Boolean).slice(); talks.push(all);
      while (q.length) {
        const pg = q.shift(); all.push(pg); if (pg.onShow) pg.onShow();
        if (pg.kind === 'answer') { const more = right() ? pg.pass && pg.pass(100) : pg.fail && pg.fail(); if (more) q.unshift(...more); }
        if (pg.kind === 'choice') { const r = right(); for (let k = 0; k < pg.opts.length; k++) { pg.pick(k); if (C.lastOk === r) break; } }
      }
    },
  };
  return C;
}
async function hall(course, name) {
  const res = [], keep = C => { C.talks.forEach(t => res.push(t)); res.notes.push(...C.notes); return C; }; res.notes = [];
  for (const right of [true, false]) {
    const C = id => make(course, id, () => right);
    if (name === 0) for (let g = 0; g < 3; g++) { const c = C('i0G'), gt = c.map.gates[g]; await HOOK[0].tile(c, { gate: true, x: gt.x, y: gt.y })(); keep(c); }
    if (name === 2) {
      const c = C('i2G'); await HOOK[2].enter(c)();
      for (const id of right ? ['g1', 'g2', 'g3'] : ['g1b', 'g2b', 'g3b']) await HOOK[2].talk(c, c.map.npcs.find(n => n.id === id))();
      keep(c);
    }
    if (name === 3) for (const k of ['3,20', '11,13', '3,6']) { const c = C('i3G'), [x, y] = k.split(',').map(Number), t = HOOK[3].tile(c, { statue: true, x, y }); await t(); if (right) await t(); keep(c); }
    if (name === 4) {
      const c = C('i4G'); await HOOK[4].enter(c)();
      for (const s of right ? ['mesu', 'pmac'] : ['s', 's']) for (const o of s) { c.pl.y = c.open.has(1) ? 8 : 15; c.over = () => o; const f = HOOK[4].step(c); if (f) await f(); }
      if (right) await HOOK[4].tile(c, { statue: true })();
      keep(c);
    }
    if (name === 5) {
      const c = C('i5G'), G = [[15, 13, 'dp'], [11, 9, 'gdp'], [7, 4, 'DMSD']]; await HOOK[5].enter(c)();
      for (const [row, band, seq] of G) {
        c.pl.y = row; const f = HOOK[5].step(c); if (f) await f();
        for (const o of right ? seq : seq.slice(1, 2)) { c.pl.y = band; c.over = () => o; const s = HOOK[5].step(c); if (s) await s(); }
        if (right) await HOOK[5].tile(c, { statue: true, x: 2, y: row })();
      }
      keep(c);
    }
    if (name === 6) { const c = C('i6G'); HOOK[6].enter(c); for (const [x, y] of right ? [[2, 10], [12, 7], [8, 4]] : [[2, 10]]) { const f = HOOK[6].tile(c, { statue: true, x, y }); if (f) await f(); } keep(c); }
    if (name === 8) {
      const c = C('i8G'); await HOOK[8].enter(c)();
      for (const y of [22, 17, 12]) { c.pl.y = y; c.over = () => '.'; const f = HOOK[8].step(c); if (f) await f(); if (!right) for (const o of { 22: 'emg', 17: 'ktp', 12: 'zql' }[y]) { c.pl.y = y - 2; c.over = () => o; const w = HOOK[8].step(c); if (w) await w(); } await HOOK[8].tile(c, { statue: true, x: 1, y })(); }
      if (right) { c.pl.y = 7; await HOOK[8].step(c)(); await HOOK[8].tile(c, { statue: true, x: 1, y: 22 })(); }
      keep(c);
    }
    if (name === 10) { const c = C('i10G'); const e = HOOK[10].enter(c); if (e) await e(); for (const o of right ? 'abc' : 'x') { c.over = () => o; const f = HOOK[10].step(c); if (f) await f(); } keep(c); }
    if (name === 12) {
      const c = C('i12G'); c.MG = { addItem() {} }; await HOOK[12].enter(c)();
      const cards = []; c.map.grid.forEach((r, y) => [...r].forEach((_, x) => { if (c.over(x, y) === '?') cards.push([x, y]); }));
      const flip = async ([x, y]) => { c.pl.x = x; c.pl.y = y; const f = HOOK[12].step(c); if (f) await f(); };
      if (right) for (const a of cards) for (const b of cards) { if (a !== b && c.over(...a) === '?' && c.over(...b) === '?') { await flip(a); await flip(b); } }
      else { await flip(cards[0]); await flip(cards[1]); }
      keep(c);
    }
  }
  return res;
}
const ENS = new Set(Object.keys(JSON.parse(rd('tools/i18n/pt/story-halls.json'))));   // 门厅台词的英文原句
const GREET_ANY = ['Hi!', 'Hello!', '¡Hola!', '你好！'];

async function partA() {
  console.log('—— A 四门课 × 七种界面语言 ——');
  for (const course of COURSES) {
    const two = [], hidden = [], blank = [], english = [], dropped = [], greet = [], mute = [], halfw = [], mixed = [], notesEn = new Set(), noteBad = new Set(), wrongN = {}, n = { t: 0, own: 0, hear: 0, ask: 0 };
    for (const ui of UIS) {
      I.set(ui);
      const untold = untoldOf(course === 'en' ? null : course), same = ui === course;
      for (const z of [0, 2, 3, 4, 5, 6, 8, 10, 12]) {
        let talks; try { talks = await hall(course, z); } catch (e) { ok(false, course + ' / ' + ui + ' 第 ' + z + ' 岛走不下去', e.stack.split('\n').slice(0, 3).join(' ')); continue; }
        // 左上角的提示：另外几种界面语言里不能还是英文那一句
        for (const x of talks.notes) { if (ui === 'en') notesEn.add(x); else if (/^(es|pt|ja|id)$/.test(ui)) { n.note = (n.note || 0) + 1; if (notesEn.has(x)) noteBad.add(ui + ' ' + x); } }
        for (const t of talks) t.forEach((pg, k) => { if (pg.ui === I.t('st.hall.wrong') && !pg.en && k && t[k - 1].own && t[k - 1].en) wrongN[ui + ' ' + z] = (wrongN[ui + ' ' + z] || 0) + 1; });
        for (const t of talks) for (const pg of t) {
          if (pg.own && LINES[course]) [pg.en, pg.target].concat((pg.opts || []).map(o => o.t)).forEach(s => { if (s) { LINES[course].add(s); if (/[?!, ]/.test(s)) halfw.push(s); } });
          if (ui === 'zh-Hant') { const g = pg.ui != null ? pg.ui : pg.gl !== undefined ? pg.gl : I.gloss({ en: pg.en, zh: pg.zh }, course); if (g && /[A-Za-z]{3,} [A-Za-z]{3,}/.test(g)) mixed.push(g); }
          n.t++; const at = ui + ' ' + z + ' ' + (pg.en || pg.ui);
          if (pg.kind === 'answer') {
            n.ask++;
            const right = pg.opts.filter(o => o.c), all = pg.opts.map(o => o.t);
            if (right.length !== 1 || new Set(all).size !== all.length || all.length < 3) two.push([at, all]);
            if (z === 0 && pg.opts.some(o => !o.c && GREET_ANY.includes(o.t))) greet.push([at, all]);
            if (!pg.own) mute.push(at);
          }
          if (pg.own) {
            n.own++;
            if (pg.hideEn) {   // 只听的那页：写着该做什么，不写意思
              n.hear++; const zhs = I.gloss({ en: pg.en }, course);
              if (!pg.ui || (zhs && pg.ui === zhs)) hidden.push([at, pg.ui]);
              if (ui !== 'en' && !same && /[a-z]{3} /i.test(pg.ui) && !/^(es|pt|id)$/.test(ui)) english.push([at, pg.ui]);
            } else if (pg.ui === undefined && !same) {
              if (!pg.gl) blank.push(at); else if (/^(zh|ja|zh-Hant)$/.test(ui) ? !CJK.test(pg.gl) && !/[\u3040-\u30ff]/.test(pg.gl) : CJK.test(pg.gl)) english.push([at, pg.gl]);
              else if (/^(es|pt|id)$/.test(ui) && ENS.has(pg.gl)) english.push([at, pg.gl]);   // 没翻的会退回英文原句
            }
          } else if (pg.en && !pg.kind && !pg.hideEn && pg.ui == null && ui !== 'en' && ui !== 'zh') {
            // 门开了、走错了：别的课里照 langPage 的说法，界面语言没有就是 untold
            if (!I.gloss({ en: pg.en, zh: pg.zh }, 'en')) { pg.untold = true; dropped.push(at); }
          }
        }
        // 这一段里要是有一页没翻，结果页会整段不放：一页都不能少
        for (const t of talks) { const left = untold(t); if (left.length !== t.length) dropped.push([ui, z, t.filter(p => !left.includes(p)).map(p => p.en)]); }
      }
    }
    ok(!two.length, course + '：' + n.ask + ' 道题都只有一个对的选项，三个选项各不一样', two);
    ok(!greet.length, course + '：第 0 岛三道门都不拿「什么时候说都对」的问候当错的', greet);
    ok(!mute.length, course + '：选项都标着是这门课自己写的（own）', mute);
    ok(n.hear > 50 && !hidden.length, course + '：只听的 ' + n.hear + ' 页写着该做什么，不露出意思', hidden);
    ok(n.own > 100 && !blank.length && !english.length, course + '：' + n.own + ' 页课程台词都有界面语言的意思', { blank: [...new Set(blank)].slice(0, 12), english: english.slice(0, 6) });
    ok(UIS.every(ui => wrongN[ui + ' 5'] === 3 && wrongN[ui + ' 8'] === 6 && wrongN[ui + ' 10'] === 1), course + '：第 5、8、10 岛踩错了，那个词后面都有一页「不是这个，回到起点」', wrongN);
    ok(notesEn.size > 12 && n.note > 60 && !noteBad.size, course + '：左上角的 ' + n.note + ' 条提示在西、葡、日、印尼语界面里都翻了', [...noteBad]);
    ok(!mixed.length, course + '：繁体界面的意思里没有夹着英文', [...new Set(mixed)]);
    if (LINES[course]) {
      ok(!halfw.length, course + '：课程台词里没有半角的标点和空格', [...new Set(halfw)]);
      const bad = [...LINES[course]].filter(s => CJK.test(s)).filter(s => { const e = READ[course].get(s); return !e || e.seg.join('') !== s || e.r.length !== e.seg.length || e.seg.some((x, i) => CJK.test(x) && (!e.r[i] || CJK.test(e.r[i]))); });
      ok(LINES[course].size > 40 && !bad.length, course + '：' + LINES[course].size + ' 句门厅台词、选项里有汉字的都登记了读音', bad);
    }
    ok(!dropped.length, course + '：七种界面语言里一页都不会被拿掉（门开了、走错了都看得见）', dropped.slice(0, 8));
  }
  // 第 9 岛的口令：换灯才报；剩不到 3 秒不报，也不算报过
  I.set('zh');
  const vis = { hidden: true }; ctx.document = { hidden: false, getElementById: k => (k === 'w-view' ? { offsetWidth: 9 } : vis) };
  vm.runInContext('globalThis.__T = 0; Date.now = () => globalThis.__T;', ctx);
  for (const course of COURSES) {
    const c = make(course, 'i9G', () => true), at = s => { ctx.__T = s * 1000; ctx.tick(); };
    ctx.__T = 0; const log = [];
    const st = HOOK[9].enter(c); if (st) await st();
    for (let s = 0; s < 60; s += 0.25) { const k = c.said.length; at(s); if (c.said.length > k) log.push(s); }
    ok(c.said.length >= 4 && c.said.every((x, i) => x[1] === true && (!i || x[0] !== c.said[i - 1][0])), course + '：第 9 岛红灯、绿灯轮着各报一次，用这门课说', c.said.slice(0, 4));
    // 一进来灯就快变了：先不报，变了再报
    const c2 = make(course, 'i9G', () => true); const first = log[1];
    ctx.__T = (first - 1) * 1000; const s2 = HOOK[9].enter(c2); if (s2) await s2(); const quiet = c2.said.length === 0;
    ctx.__T = first * 1000; ctx.tick();
    ok(quiet && c2.said.length === 1, course + '：剩 1 秒进来不报，换灯以后才报', c2.said);
    // 报完绿灯，一段对话开过了整个红灯，到下一次绿灯才关：这一次绿灯也要报
    const c3 = make(course, 'i9G', () => true), t3 = s => { ctx.__T = s * 1000; ctx.tick(); };
    ctx.__T = first * 1000; const s3 = HOOK[9].enter(c3); if (s3) await s3();
    vis.hidden = false; for (let s = first; s <= log[3]; s += 0.25) t3(s);
    const during = c3.said.length; vis.hidden = true; t3(log[3] + 0.25);
    ok(during === 1 && c3.said.length === 2 && c3.said[1][0] === c3.said[0][0], course + '：对话开过一整轮灯，关掉以后这一次灯照样报', c3.said);
    if (READ[course]) ok(c.said.every(x => READ[course].has(x[0])), course + '：红绿灯的口令登记了读音', c.said.slice(0, 2));
    // 灯的提示
    for (const ui of ['es', 'pt', 'ja', 'id']) { I.set('en'); const e = make(course, 'i9G', () => true); ctx.__T = 0; let f = HOOK[9].enter(e); if (f) await f(); I.set(ui); const u = make(course, 'i9G', () => true); f = HOOK[9].enter(u); if (f) await f(); if (!e.notes[0] || e.notes[0] === u.notes[0]) ok(false, course + ' / ' + ui + '：红绿灯的提示没翻', u.notes[0]); }
    I.set('zh');
  }
  delete ctx.document;
}

// ---------- B 浏览器 ----------
async function partB() {
  console.log('\n—— B 浏览器 ——');
  const L = require('../tools/look/lib'), { s, base } = await L.serve(), br = await L.launch({ gpu: process.argv.includes('--gpu') });
  const OUT = path.join(__dirname, 'screenshots', 'halls-public'); fs.mkdirSync(OUT, { recursive: true });
  async function open(course, ui) {
    const c = await br.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = [];
    p.setDefaultTimeout(60000); p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); });
    const sv = L.SAVE('low', { badges: { 0: 1, 1: 1, 2: 1 } });
    sv.mon.box[0] = { uid: 'm1', sp: 'emberpup', lv: 30, xp: 0, moves: ['fire:0', 'fire:1', 'fire:2'] };
    sv.settings.ui = ui; sv.settings.mode = 'self';
    Object.assign(sv.world.flags, { 's:g3hi': true });
    sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, 'adult');
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([x, k, w]) => { localStorage.clear(); localStorage.setItem('echo-island-v1' + (k === 'en' ? '' : '@' + k), JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-who', w); if (k !== 'en') localStorage.setItem('echo-course', k); }, [sv, course, WHO.box('adult')]);
    await p.goto(base + '/index.html?teach=1&live=1');
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.teach.gymNeed, null, { timeout: 90000 });
    return { c, p, errs, W: ms => p.waitForTimeout(ms), E: (f, a) => p.evaluate(f, a) };
  }
  try {
    // 日语、中文：门厅的每一句（A 里收下来的）登记以后，用真的 E.ruby 画：每个汉字上面都有读音
    for (const course of ['ja', 'zh']) {
      const o = await open(course, 'en');
      const bad = await o.E(([es, ls]) => { const E = EchoTeach.E; E.contentAdd(es); return ls.filter(s => /[\u3400-\u9fff]/.test(s)).map(s => E.ruby(s)).filter(h => !h.includes('<rt>') || /[\u3400-\u9fff]/.test(h.replace(/<ruby>.*?<\/ruby>/g, ''))); }, [[...READ[course].values()], [...LINES[course]]]);
      ok(!bad.length, course + '：' + LINES[course].size + ' 句门厅台词、选项用 E.ruby 画出来，汉字上面都有读音', bad.slice(0, 8));
      // 真的走进第 3 岛的门厅看一块黑板
      await o.E(() => { window.__echoLive = true; EchoTeach.E.play(); });
      await o.p.waitForFunction(() => { try { const d = EchoWorld._debug(); return d.R && d.M && (d.R.kind === '2d' || d.R.info().render.frame > 2); } catch (e) { return false; } }, null, { timeout: 120000 });
      await o.W(800); await o.E(() => EchoWorld._debug().goMap('i3G', 'start')); await o.p.waitForFunction(() => EchoWorld._debug().M.id === 'i3G'); await o.W(1200);
      await o.E(() => { const d = EchoWorld._debug(); d.PL.x = d.PL.fx = 11; d.PL.y = d.PL.fy = 14; d.PL.dir = 'up'; d.PL.moving = false; }); await o.W(400);
      await o.E(() => { const E = EchoTeach.E; E.speakMode = () => 'sr'; E.aiDown = () => false; E.recognize = async () => ({ alts: [window.__hear] }); });   // 识别换成假的：听到什么由测试定
      await o.E(() => { const b = document.querySelector('#world [data-act=wA].ba'); if (b) b.click(); }); await o.W(900);
      const v = await o.E(() => ({ q: (document.querySelector('#d-en') || {}).innerHTML || '', opts: [...document.querySelectorAll('#w-dlg .opt .o-t')].map(x => x.innerHTML) }));
      ok(v.q.includes('<rt>') && v.opts.length === 3 && v.opts.every(h => h.includes('<rt>') || !/[\u3400-\u9fff]/.test(h)) && !o.errs.length, course + '：第 3 岛黑板的问题和按钮都标着读音', [v, o.errs]);
      await o.p.screenshot({ path: path.join(OUT, course + '-ruby.png') });
      // 真的对着话筒说：三个选项挨个念一遍，还停在这道题、哪个都不标对错；只念对的那个，才翻到结果页
      const now = () => o.E(() => { const d = EchoWorld._debug().dlg; return { i: d && d.i, n: d && d.pages.length, tries: d && d.tries, marked: document.querySelectorAll('#w-dlg .opt.right, #w-dlg .opt.wrong').length, hint: (document.querySelector('#w-hint') || {}).textContent || '' }; });
      const speak = pick => o.E(all => { const d = EchoWorld._debug().dlg, os = d.pages[d.i].opts; window.__hear = os.filter(x => all || x.c).map(x => x.t.replace(/。$/, '')).join(' '); document.querySelector('#w-mic').click(); return window.__hear; }, pick);
      const h3 = await speak(true); await o.W(2500); const a3 = await now();
      ok(a3.i === 0 && a3.n === 1 && a3.tries === 1 && !a3.marked && !!a3.hint, course + '：对着话筒把三个选项全念一遍（' + h3 + '）：不算对也不算错，请他再说', a3);
      const h1 = await speak(false), go = await o.p.waitForFunction(() => { const d = EchoWorld._debug().dlg; return d && d.i === 1; }, null, { timeout: 15000 }).then(() => true, () => false);
      ok(go, course + '：只念对的那个（' + h1 + '）：翻到结果页', await now());
      await o.c.close();
    }
    const t = await open('es', 'pt'), { E, W } = t;
    ok(await E(() => EchoTeach.E.course === 'es' && EchoI18n.lang() === 'pt'), '西语课、葡萄牙语界面打开了', await E(() => [EchoTeach.E.course, EchoI18n.lang()]));
    await E(() => { window.__echoLive = true; EchoTeach.E.play(); });
    await t.p.waitForFunction(() => { try { const d = EchoWorld._debug(); return d.R && d.M && (d.R.kind === '2d' || d.R.info().render.frame > 2); } catch (e) { return false; } }, null, { timeout: 120000 });
    await W(800);
    await E(() => EchoWorld._debug().goMap('i3G', 'start')); await t.p.waitForFunction(() => EchoWorld._debug().M.id === 'i3G'); await W(1200);
    // 真的去要声音时 game.js 的 sayRaw 会换一个号（RT.sayId）；没带 own、别的课里不念的那条路不换
    await E(() => { const E = EchoTeach.E, say = E.say; window.__say = []; E.say = function (x, r, g, own) { window.__say.push([x, !!own]); return say.apply(this, arguments); }; });
    const page = () => E(() => { const d = EchoWorld._debug().dlg; if (!d) return null; const g = d.pages[d.i]; return { i: d.i, n: d.pages.length, kind: g.kind || '', en: g.en || '', opts: g.opts ? g.opts.map(o => [o.t, !!o.c]) : null }; });
    const text = () => E(() => { const d = document.querySelector('#w-dlg'); return d && d.offsetHeight ? d.innerText.replace(/\s+/g, ' ') : ''; });
    const A = () => E(() => { const b = document.querySelector('#world [data-act=wA].ba'); if (b) b.click(); });
    const ask = async () => {   // 站到数学校的那块黑板前面，按 A
      await E(() => { const d = EchoWorld._debug(); d.PL.x = d.PL.fx = 3; d.PL.y = d.PL.fy = 7; d.PL.dir = 'up'; d.PL.moving = false; });
      await W(400); await A(); await W(900);
      return page();
    };
    // 点选项：要这个词的声音（以前没带 own，西语课里点了不出声）
    let pg = await ask(), k = pg && pg.opts ? pg.opts.findIndex(o => !o[1]) : -1;
    ok(pg && pg.kind === 'answer' && pg.en === '¿Cuántas escuelas hay?' && (await text()).includes('Quantas escolas há?'), '第 3 岛黑板：西语的问题，下面是葡萄牙语的意思', [pg, await text()]);
    await t.p.screenshot({ path: path.join(OUT, 'es-pt-ask.png') });
    for (const mode of ['sr', 'self']) {
      await E(m => { EchoTeach.E.speakMode = () => m; window.__say = []; window.__id = EchoTeach.E.RT.sayId | 0; }, mode);
      const kk = mode === 'sr' ? pg.opts.findIndex(o => o[0] === 'Una.') : pg.opts.findIndex(o => o[1]);
      await E(i => document.querySelector('#w-dlg [data-act=wOpt][data-i="' + i + '"]').click(), kk); await W(1200);
      const r = await E(() => ({ say: window.__say, asked: (EchoTeach.E.RT.sayId | 0) - window.__id }));
      ok(r.say.length === 1 && r.say[0][0] === pg.opts[kk][0] && r.say[0][1] && r.asked === 1, '点「' + pg.opts[kk][0] + '」（' + mode + '）：真的去要声音', r);
    }
    ok(await E(() => { const E = EchoTeach.E, i = E.RT.sayId | 0; E.say('Una.'); return (E.RT.sayId | 0) === i; }), '对照：不带 own 的那条路不出声（这一项能看出毛病）');
    await E(() => { const b = document.querySelector('#w-dlg [data-act=wSelfDone]') || document.querySelector('#w-hint button'); if (b) b.click(); }); await W(1500);
    // 结果页该写什么：从翻译表里拿（译文改过一次，写死的那两句就对不上了）。没翻、还是英文的先报出来
    const line = en => { I.set('pt'); return I.line(en, { ui: 'pt', lang: 'es' }) || ''; }, RIGHT = line('Correct! The door is open.'), WRONG = line('Wrong answer! Please go back to your seat.');
    ok(RIGHT && WRONG && RIGHT !== WRONG && !/door|seat|answer/i.test(RIGHT + WRONG), '答对、答错的两句有葡萄牙语', [RIGHT, WRONG]);
    const seen = async want => { let x = ''; for (let i = 0; i < 12; i++) { x = await text(); if (x.includes(want)) return x; await W(400); if (i % 3 === 2) await A(); } return x; };
    let x = await seen(RIGHT);
    ok(!!RIGHT && x.includes(RIGHT), '答对：结果页看得见，是界面语言', x);
    await t.p.screenshot({ path: path.join(OUT, 'es-pt-right.png') });
    for (let i = 0; i < 8 && (await page()); i++) { await A(); await W(500); }
    // 另一块黑板答错
    await E(() => { const d = EchoWorld._debug(); d.PL.x = d.PL.fx = 11; d.PL.y = d.PL.fy = 14; d.PL.dir = 'up'; d.PL.moving = false; }); await W(400); await A(); await W(900);
    pg = await page(); k = pg && pg.opts ? pg.opts.findIndex(o => !o[1]) : -1;
    ok(k >= 0 && pg.en === '¿Dónde está la tienda?', '另一块黑板出题', pg);
    await E(i => document.querySelector('#w-dlg [data-act=wOpt][data-i="' + i + '"]').click(), k); await W(1600);
    x = await seen(WRONG);
    ok(!!WRONG && x.includes(WRONG), '答错：结果页看得见，是界面语言', x);
    await t.p.screenshot({ path: path.join(OUT, 'es-pt-wrong.png') });
    ok(!t.errs.length, '没有报错', t.errs);
    await t.c.close();

    // 问候语：同时说两句，选项怎么排结果都一样（照 world.js 选回答的算法，用真的打分）
    const perms = a => (a.length < 2 ? [a] : a.flatMap((v, i) => perms(a.filter((_, j) => j !== i)).map(r => [v, ...r])));
    for (const [course, gates] of [['en', [['Hi! Good evening!', 0, true], ['Hi! Good morning!', 2, true], ['Hi!', 1, true], ['Hi! Good evening!', 1, false], ['Bye!', 0, false], ['Good morning!', 0, false]]],
      ['es', [['hola buenos días', 2, true], ['hola buenas tardes', 0, true], ['hola buenas tardes', 1, true], ['buenos días', 1, false], ['adiós', 2, false]]],
      ['ja', [['こんばんは', 0, true], ['おはようございます', 2, true], ['こんにちは', 1, true], ['こんばんは', 1, false]]],
      ['zh', [['你好晚上好', 0, true], ['你好早上好', 2, true], ['你好', 1, true], ['你好晚上好', 1, false], ['再见', 0, false], ['早上好', 0, false]]]]) {
      const o = await open(course, 'en'), opts = [], [pick, both] = ['bestOpt', 'bothSaid'].map(k => new RegExp('const ' + k + ' = (.*);\\r?\\n').exec(rd('world.js'))[1]);   // world.js 挑选项的那两行原样拿来用
      I.set('en');
      if (READ[course]) await o.E(l => EchoTeach.E.contentAdd(l), [...READ[course].values()]);
      for (let g = 0; g < 3; g++) { const c = make(course, 'i0G', () => true), gt = c.map.gates[g]; await HOOK[0].tile(c, { gate: true, x: gt.x, y: gt.y })(); opts.push(c.talks[0].find(q => q.kind === 'answer').opts.map(q => ({ t: q.t, c: q.c }))); }
      const rows = [];
      for (const [heard, g, want] of gates) for (const ord of perms(opts[g])) rows.push({ heard, g, want, ord });
      const judge = rs => o.E(([rs, pick, both]) => rs.map(r => { const E = EchoTeach.E, sc = r.ord.map(q => E.bestScore(q.t, [r.heard])), bi = (0, eval)('(' + pick + ')')(r.ord, sc), two = (0, eval)('(' + both + ')')(r.ord, sc, bi); return { t: r.ord[bi].t, two, pass: !two && !!r.ord[bi].c && sc[bi].score >= 45, sc: sc.map(s => s.score) }; }), [rs, pick, both]);
      const out = await judge(rows);
      const bad = rows.map((r, i) => [r.heard, r.g, r.ord.map(q => q.t), out[i]]).filter((_, i) => out[i].pass !== rows[i].want);
      ok(!bad.length, course + '：' + gates.map(g => g[0]).join(' / ') + ' 在 ' + rows.length + ' 种排法里判得都一样', bad.slice(0, 4));
      // 把三个选项挨个念一遍：不管怎么排、哪个字多，都不能算对
      const all = [];
      for (const z of [0, 2, 3, 4]) for (const tk of await hall(course, z)) for (const q of tk) if (q.kind === 'answer') for (const ord of perms(q.opts.map(x => ({ t: x.t, c: x.c })))) all.push({ heard: ord.map(x => x.t.replace(/[.。]$/, '')).join(' '), ord });
      // 只念对的那一个：不管怎么排都算对；只念错的：都不算对
      const one = [];
      for (const z of [0, 2, 3, 4]) for (const tk of await hall(course, z)) for (const q of tk) if (q.kind === 'answer') q.opts.forEach(x => one.push({ heard: x.t.replace(/[.。？?！!]$/, ''), want: !!x.c, ord: q.opts.map(y => ({ t: y.t, c: y.c })) }));
      const g1 = await judge(one), off = one.filter((r, i) => g1[i].pass !== r.want).map(r => [r.heard, r.want, r.ord.map(x => x.t)]);
      ok(one.length > 30 && !off.length, course + '：念对的那个算对，念错的不算（' + one.length + ' 次）', off.slice(0, 5));
      const got = await judge(all), slip = all.filter((r, i) => got[i].pass).map(r => r.heard), lost = all.filter((r, i) => !got[i].two).map(r => r.heard);
      ok(all.length > 60 && !slip.length && !lost.length, course + '：把选项全念一遍不算对也不算错，请他再说一次（' + all.length + ' 种念法）', [slip.slice(0, 5), lost.slice(0, 5)]);
      // 只念其中两个也一样
      const duo = all.map(r => ({ heard: r.ord.slice(0, 2).map(x => x.t.replace(/[.。]$/, '')).join(' '), ord: r.ord })), g2 = await judge(duo), slip2 = duo.filter((r, i) => !g2[i].two).map(r => r.heard);
      ok(duo.length > 60 && !slip2.length, course + '：念了两个选项，也请他再说一次', slip2.slice(0, 5));
      await o.c.close();
    }
  } catch (e) { ok(false, '出错：' + (e.stack || e.message).slice(0, 700)); }
  await br.close(); s.close();
}

(async () => {
  await partA();
  if (!process.argv.includes('--node')) await partB();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
