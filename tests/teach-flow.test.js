// node tests/teach-flow.test.js  共用课堂测试页，录音与识别都在本机模拟。
'use strict';
const lesson = require('./teach-lesson.test'), Trial = require('../teach/trial'), Kite = require('../teach/kite'), L = require('../lang');
require('../lang-ja');
let failures = 0;
function check(ok, label, info) {
  if (!ok) failures++;
  console.log((ok ? '✓ ' : '✗ ') + label, ok ? '' : JSON.stringify(info)?.slice(0, 450));
}
for (const l of ['en', 'es', 'ja', 'zh']) {
  require('../teach/data/' + l); require('../teach/trial/' + l);
  const X = global.TEACH_DATA[l], C = require('../teach/course').wrap(X), data = {}, K = require('../teach/know').create(() => data);
  K.claim(C.order, 14); K.owe(C.order); K.owe(C.order);
  check(K.owed().length === C.order.length && K.owed()[0] === C.order[0], l + ' 整门课都能留着补说', K.owed().length);
  const o = { bank: Trial.bank(l), mon: 'springlion', day: '2026-12-26', rng: () => .32 };
  const g = Trial.start({ ...o, who: 'adult' }); g.next();
  const r = g.save();
  for (const id of ['q.job', 'q.fam']) {
    r.plan.q[1] = id;
    const h = Trial.start({ ...o, who: 'kid', resume: r });
    check(h.now().kind === 'card', l + ' 改成儿童后先给角色卡'); h.next();
    const p = h.save().plan.q;
    check(!p.includes(id) && new Set(p).size === 3, l + ' 儿童续档重新筛选 ' + id, p);
  }
  const who = Object.values(X.talks).flatMap(t => Object.values(t.nodes)).filter(n => ['he.from', 'tell.age', 'tell.hisname', 'be.job', 'this.is'].includes(n.want) && C.uses(n.you).some(id => C.get(id).c === n.want));
  check(who.length && who.every(n => C.others(n.you)), l + ' 句子和句型都认得说的是别人', who.filter(n => !C.others(n.you)).map(n => n.you));
  if (l !== 'ja') continue;
  const all = { ...X.lines, ...X.adult.lines, ...X.items, ...X.hear };
  for (const [id, t] of Object.entries(X.talks)) for (const n of Object.values(t.nodes))
    for (const s of [...n.say || [], ...n.react || [], ...n.openq ? [n.openq] : []]) all[id + '.' + s.id] = s;
  const kana = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[^\u3041-\u3096ー]/g, '');
  const bad = [], rm = [], roma = s => L.get('ja').romaji(s, { block: true });
  let count = 0;
  for (const e of Object.values(all)) (e.seg || []).forEach((s, i) => {
    const r = e.r?.[i]; if (!r || s.includes('{')) return;
    count++;
    const a = Kite.ruby(s, r, 'ja').map(([t, y]) => y || t).join('');
    if (/\p{Script=Han}/u.test(s) && kana(a) !== kana(r)) bad.push([s, r, a]);
    if (/[^は]は$/.test(s) && !/wa$/.test(roma(r)) || /へ$/.test(s) && !/e$/.test(roma(r)) ||
        /へは/.test(s) && !/ e wa$/.test(roma(r)) || r === 'ははは' && !/haha wa$/.test(roma(r))) rm.push([s, roma(r)]);
  });
  check(count === 10612 && !bad.length, count + ' 块日语注音，汉字读音与送假名拼回原读音', [...new Set(bad.map(String))]);
  const pairs = { ははは: 'haha wa', えきへは: 'eki e wa', がっこうへ: 'gakkoue', はは: 'haha', へや: 'heya', こんにちは: 'konnichiwa', こんばんは: 'konbanwa', では: 'dewa', じゃあ: 'jaa', また: 'mata', おはよう: 'ohayou', はな: 'hana' };
  for (const [s, expect] of Object.entries(pairs)) if (roma(s) !== expect) rm.push([s, roma(s)]);
  check(!rm.length, '罗马字助词与词内读音', rm);
}
if (!process.argv.includes('--node')) lesson(async page => {
  await page.addScriptTag({ url: '/teach/start.js' });
  await page.addScriptTag({ url: '/teach/minute.js' });
  page.on('console', m => { if (m.type() === 'warning' && m.text().includes('TeachLesson')) console.log(m.text()); });
  await page.evaluate(() => {
    window.big = (env, z = 0) => ({ kind: 'island', unit: z, lesson: z + '.5', talk: env.course.units[z].big });
    const T = TeachLesson.T;
    T.fast(true);
    window.begin = async (env, job, opt = {}) => {
      const el = document.querySelector('#stage'); el.innerHTML = '';
      T.hear(opt.hear || null);
      const h = TeachLesson.start({ ...env, el, job, E: { S: env.S, reduced: true, save() {}, ...opt.E },
        ears: () => ({ kind: opt.ear || 'sr' }), mode: opt.mode, hooks: opt.hooks });
      await tick(); return h;
    };
    window.nextTurn = async (key = 'right!') => { T.tap(key); await tick(); };
    window.msg = k => EchoI18n.t('te.' + k);
  });
  const test = async (name, run, args) => {
    try { const r = await page.evaluate(run, args); check(r === true, name, r); }
    catch (e) { check(false, name, e.message); }
  };
  await test('01 逐岛、没过、主动停下、点选和最后一座', async () => {
    const errors = [];
    for (const [max, pass, spoken] of [[3, false, 8], [2, true, 5], [0, true, 4], [12, true, 10]]) {
      const e = await makeEnv('en', 'zh'); let at;
      window.EchoTeach = { ...e, lang: 'en', ui: 'zh', t: msg, ready: async () => {}, mountStage() {}, save() {},
        open(job, opts) {
          if (typeof job === 'string') { at = job; return; }
          const run = e.plan.run(job), s = run.next(), ok = job.unit < max || pass;
          if (!job.probe || s.kind !== 'talk') { errors.push([job.unit, s.kind]); return; }
          const turns = Array.from({ length: 10 }, (_, i) => ({ node: s.way[i % s.way.length], by: i < spoken ? 'voice' : 'tap', ok, alone: ok && i < spoken }));
          run.done(s, { turns }); run.next(); opts.done(run.sum());
        } };
      TeachStart.open({ step: 'try' });
      const click = async sel => { document.querySelector('#teach-start ' + sel)?.click(); await tick(); };
      for (let i = 0; i <= max; i++) {
        await click('.te-go');
        const z = i + (i < max || pass ? 1 : 0);
        if (e.S.teach.did || Object.values(e.S.teach.done || {}).some(x => x.f || x.p)) errors.push('试聊记成上课');
        if (e.course.lessons.some(l => !!e.S.teach.done?.[l.id]?.s !== (l.z < z))) errors.push([max, i, '范围']);
        const result = document.querySelector('#teach-start')?.innerText || '';
        if (i < max && (!result.includes('再往上试一座') || !result.includes('就从这里开始')) || spoken < 5 && result.includes('再往上试一座')) { errors.push([max, i, '选项']); break; }
      }
      if (spoken < 5 && !document.body.innerText.includes('听得懂')) errors.push('开口');
      if (max < 12) {
        await click(pass && spoken >= 5 ? '.te-plain' : '.te-go');
        if (at !== (max + +pass) + '.1') errors.push([max, at]);
      }
      TeachStart.close();
    }
    delete window.EchoTeach;
    return !errors.length || errors;
  });
  await test('03 混合点选也要七成，放行不算，纯口语仍看独立轮次', async () => {
    const bad = [];
    for (const [correct, taps, alone, pass] of [[1, 1, 0, false], [6, 3, 2, false], [7, 2, 3, true], [10, 0, 6, false], [10, 0, 7, true]]) {
      const e = await makeEnv('en', 'zh'), run = e.plan.run(big(e)); let s;
      while ((s = run.next()).kind !== 'talk') run.done(s, { ok: true });
      const turns = s.way.slice(0, 10).map((node, i) => ({ node, ok: true, let: i >= correct, by: i < taps ? 'tap' : 'voice', alone: i >= taps && i < taps + alone }));
      run.done(s, { turns }); run.next();
      const t = run.sum().talk;
      if (t.pass !== pass || t.spoken !== correct - taps || !!e.S.teach.done['0.big'].p !== pass || !pass && !t.miss.length) bad.push([correct, t]);
    }
    return !bad.length || bad;
  });
  for (const ear of ['level', 'sr']) await test('02 ' + ear + ' 连续两次空转写才给点选，跳过不算答对', async ear => {
    const e = await makeEnv('en', 'zh'), seen = [], T = TeachLesson.T;
    const h = await begin(e, big(e), { ear, hear: () => ({ fail: 'nokey', why: 'preparing', loud: true, alts: [] }), hooks: { turn(t) { seen.push(t.node); } } });
    try {
      for (let i = 0; i < 15 && T.state().kind !== 'talk'; i++) await nextTurn();
      await nextTurn('mic'); await nextTurn('mic');
      if (seen.length !== 1 || !document.body.innerText.includes('先跳过这句')) return [seen, T.state().view, document.body.innerText];
      await nextTurn('skip');
      await nextTurn('mic'); await nextTurn('mic'); await nextTurn();
      const ts = h.run.info().chat.turns;
      return ts.length === 2 && ts[0].let && !ts[0].ok && ts[1].by === 'tap' && ts[1].ok || ts;
    } finally { h.stop(); }
  }, ear);
  await test('09 存档再开从第八轮接上，保留已答的七轮', async () => {
    const e = await makeEnv('en', 'zh'), seen = [], opt = { mode: { mute: true }, hooks: { turn(t) { seen.push(t.node); } } };
    let h = await begin(e, big(e), opt);
    for (let i = 0; i < 25 && seen.length < 8; i++) await nextTurn();
    h.stop(); e.S.teach = JSON.parse(JSON.stringify(e.S.teach));
    h = await begin(e, big(e), opt);
    for (let i = 0; i < 25 && TeachLesson.T.state().kind !== 'end'; i++) await nextTurn();
    const sum = h.run.sum(); h.stop();
    return seen[7] === seen[8] && sum?.talk.n === seen.length - 1 && sum.talk.pass || [seen, sum?.talk];
  });
  await test('09 西语续档还会接着问刚才的数量', async () => {
    const e = await makeEnv('es', 'zh'), job = big(e, 1), run = e.plan.run(job), q = [];
    let s; while ((s = run.next()).kind !== 'talk') run.done(s, { ok: true });
    run.info().chat = { next: 'c2', turns: [], context: { N: 'n.2' } };
    const h = await begin(e, job, { hooks: { turn(t) { q.push(t.say.t); } } });
    h.stop(); return q[0] === '¿Dos bolsas?' && !e.S.teach.own.N || q;
  });
  await test('06 介绍朋友不会改本人的国家', async () => {
    const e = await makeEnv('en', 'zh'); e.plan.claim('1.1');
    const q = ["I'm good.", 'This is my friend Emma.', "She's from Canada.", 'Me too.', 'Bye!'];
    const h = await begin(e, { kind: 'talk', lesson: '0.5', talk: 'en.0.5.talk' }, { hear: () => q.shift() });
    for (let i = 0; i < 5; i++) await nextTurn('mic');
    const o = e.S.teach.own; h.stop();
    return !q.length && o.COUNTRY === 'country.brazil' || [q, o];
  });
  for (const z of [0, 2]) await test('05 ' + (z ? '全跳过时旧录音不顶替新录音' : '有转写没录音仍可重录'), async z => {
    const e = await makeEnv('en', 'zh'), td = e.S.teach;
    window.EchoTeach = { t: msg, ui: 'zh' };
    td.done = { [z + '.big']: { p: 1 } };
    if (z) await TeachLesson.clips.put('min.en.0', { z: 0, at: Date.now(), ms: 500, parts: [{ buf: new Uint8Array(20) }] });
    const run = TeachMinute.run({ lang: 'en', z });
    for (let i = 0; i < run.of; i++) run.done(run.next(), { got: z ? null : { id: 'name', text: 'Ana', sr: true } });
    const h = await begin({ ...e, run }, run.info().job);
    for (let i = 0; i < 100 && TeachLesson.T.state().view !== 'end'; i++) await tick();
    const due = TeachMinute.due(td, 10), txt = document.body.innerText, rows = document.querySelectorAll('.te-min-row').length;
    h.stop(); delete window.EchoTeach;
    return !rows && due && due.card === !z && (z ? /没有录到/.test(txt) && TeachMinute.due(td, 13).card : /这次没录下来，再说一次好吗/.test(txt)) || [rows, due, txt];
  }, z);
  await page.evaluate(() => {
    const goal = TeachSteps.goal;
    TeachSteps.goal = (x, s) => { window.lessonCtx = x; const lines = x.K.lines; x.K.lines = a => { window.preview = a.map(p => p.sub); return lines(a); }; return goal(x, s); };
    window.openGoal = async (e, id) => begin(e, { kind: 'lesson', lesson: id, part: 'all', talk: e.course.lesson(id).talk });
  });
  await test('四门课预览逐节点核对问的人和回答的意思', async () => {
    const bad = [];
    const cases = { 'en.1.5.use.b': '一共多少钱？', 'es.1.5.use.c': '一共多少钱？', 'en.6.1.use.c': '是晚上。',
      'ja.2.2.use.a': '他叫什么名字？', 'ja.2.3.talk.d': '我不知道。', 'ja.3.2.talk.c': '我不知道。',
      'ja.4.1.talk.a2': '你是做什么工作的？', 'ja.8.again.d': '我没事。', 'ja.10.3.use.d': '可以。',
      'zh.2.2.talk.a': 'How old is he?', 'zh.2.2.use.b': 'How old is he?', 'zh.2.2.talk.c': 'What’s his name?', 'zh.2.2.use.a': 'What’s his name?' };
    for (const l of ['en', 'es', 'ja', 'zh']) {
      const e = await makeEnv(l, l === 'zh' ? 'en' : 'zh'), h = await openGoal(e, '0.1');
      for (const [id, t] of Object.entries(e.course.data.talks)) for (const [k, n] of Object.entries(t.nodes)) {
        const target = cases[id + '.' + k]; if (!target) continue;
        TeachSteps.goal(lessonCtx, { talk: id, nodes: [k] });
        if (!preview.includes(target)) bad.push([id, k, n.you, preview]);
        delete cases[id + '.' + k];
      }
      h.stop();
    }
    return !Object.keys(cases).length && !bad.length || [cases, bad];
  });
  for (const [lang, id, target] of [['ja', '2.2', '他叫什么名字？'], ['en', '6.1', '是早上吗？']]) await test('预览 ' + target, async ([l, id, expected]) => {
    const e = await makeEnv(l, 'zh'), h = await openGoal(e, id), text = window.preview; h.stop();
    return text.includes(expected) || text;
  }, [lang, id, target]);
  for (const lang of ['en', 'es', 'ja', 'zh']) await test('07 ' + lang + ' 所有数字题 × 各来源 × 0–120', async l => {
    const e = await makeEnv(l, l === 'zh' ? 'en' : 'zh'), h = await openGoal(e, '0.1'), x = lessonCtx, bad = [];
    const ids = x.C.order.filter(id => /\{N[:}]/.test(x.C.get(id).t));
    const key = c => /^(time\.|at.time|meet.at|ask.isok|event.at|it.leaves)/.test(c) ? 'hour' : c;
    const from = new Set(ids.map(id => key(x.C.get(id).c)).concat('old'));
    for (const id of ids) {
      const y = x.C.get(id), k = key(y.c), fallback = x.textOf(id);
      for (const src of from) for (let i = 0; i <= 120; i++) {
        const v = 'n.' + i; x.own.N = src === 'old' ? v : ''; x.own.numbers = { [src]: v };
        const t = x.textOf(id), parts = x.segOf(id);
        if (/[{}]/.test(t) || parts.t !== t || /^(es|en)$/.test(l) && parts.r.join(' ') !== parts.seg.join(' ') || (src !== k || !i || (k === 'hour' && i > (l === 'ja' || l === 'zh' ? 24 : 12))) && t !== fallback ||
          l === 'ja' && k === 'hour' && !t.includes('時') || /Son las uno|las una|Somos uno\.|There are one | one years/.test(t) ||
          src === 'hour' && y.c === 'time.oclock' && i === 1 && (l === 'es' && t !== 'Es la una.' || l === 'zh' && !/one o.clock/.test(x.meanOf(id)))) {
          if (bad.length < 6) bad.push([id, src, i, t]);
        }
      }
      delete x.own.N; delete x.own.numbers;
    }
    h.stop(); return ids.length >= 14 && !bad.length || [ids.length, bad];
  }, lang);
  await test('07 追问只复述刚说的分钟数，不能覆盖钟点或拿旧年龄来填', async () => {
    const e = await makeEnv('en', 'zh'), own = e.S.teach.own, replies = [], q = ["I'm sorry, I'm late!", "I'll be there in five minutes."];
    e.plan.claim('7.1'); own.N = 'n.72'; own.numbers = { hour: 'n.8' };
    const h = await begin(e, { kind: 'talk', lesson: '6.5', talk: 'en.6.5.use' }, {
      hear: () => q.shift(), hooks: { react(t, r) { replies.push(...r.react.map(a => a.t)); } },
    });
    await nextTurn('mic'); await nextTurn('mic'); const view = TeachLesson.T.state().view; h.stop();
    return replies.some(t => /^Five\?/.test(t)) && own.numbers['in.min'] === 'n.5' && own.numbers.hour === 'n.8' || [replies, own, q, view];
  });
  await test('10 停止、后台、20 秒上限后最多再等 3 秒', async () => {
    const e = await makeEnv('en', 'zh'), timers = new Map(), old = window.setTimeout;
    let stopped = 0;
    const h = await begin(e, big(e), { E: { recognize: () => new Promise(() => {}), stopListening() { stopped++; } } });
    for (let i = 0; i < 15 && TeachLesson.T.state().kind !== 'talk'; i++) await nextTurn();
    try {
      window.setTimeout = (f, n, ...a) => { if (n === 3000 || n === 20000) { timers.set(n, f); return 0; } return old(f, n, ...a); };
      for (const reason of ['stop', 'hide', 'auto']) {
        timers.clear(); await nextTurn('mic');
        if (TeachLesson.T.state().view !== 'talk-listen') return [reason, '不能重说'];
        if (reason === 'stop') await nextTurn('mic');
        if (reason === 'hide') dispatchEvent(new Event('pagehide'));
        if (reason === 'auto') timers.get(20000)?.();
        timers.get(3000)?.();
        await tick();
        if (TeachLesson.T.state().view !== 'talk-models' || h.run.info().chat?.turns.length) return [reason, stopped, [...timers.keys()]];
      }
      await nextTurn();
      return stopped >= 3 && h.run.info().chat?.turns[0].by === 'tap';
    } finally { window.setTimeout = old; h.stop(); }
  });
}).then(() => { process.exitCode = failures ? 1 : 0; });
else process.exitCode = failures ? 1 : 0;
