// 没说完别抢着交卷（2026-12-26 老板的两张截图：「Do you have a pen?……How much?」「六、七、八……」说到一半停一下，答案就亮出来了）
//   A 不开浏览器：四门课里每一句分成几截的，只说前面几截 → 认得出「说对了一半」、剩下哪一截；两截分开说都算对；说错的不算一半
//   B 真页面里上课：两截的句子先只说前半句 → 不算错、不亮答案、话筒自己接着开，要的是后半句；说完就过
//   C 开话筒时只交「大概几个词」，标准答案不交给识别；说全了就不多等
// 运行：node tests/teach-wait.test.js [--lang=en] [--node]
const path = require('path'), ROOT = path.join(__dirname, '..'), fs = require('fs');
let bad = 0; const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + JSON.stringify(x).slice(0, 900))); if (!c) bad++; };
const src = fs.readFileSync(path.join(ROOT, 'teach/steps.js'), 'utf8').replace(/\r/g, ''), at = src.indexOf('  function tailOf('), tailOf = eval('(' + src.slice(at, src.indexOf('\n  }\n', at) + 4).trim() + ')');
const only = (process.argv.find(a => a.startsWith('--lang=')) || '').slice(7).split(',').filter(Boolean), M = require('../teach/match.js');
const CASES = {
  en: [['Do you have a pen? How much?', 'do you have a pen', 'How much?', 'how much'], ['Six, seven, eight, nine, ten. Ten dollars!', '6 7 8', 'nine, ten. Ten dollars!', '9 10 $10'], ['Six, seven, eight, nine, ten. Ten dollars!', 'six seven eight nine ten', 'Ten dollars!', 'ten dollars']],
  es: [['¿Tienes un bolígrafo? ¿Cuánto cuesta?', 'tienes un bolígrafo', '¿Cuánto cuesta?', 'cuánto cuesta'], ['Seis, siete, ocho, nueve, diez.', 'seis siete ocho', 'nueve, diez.', '9 10']],
  ja: [['ペンはありますか。いくらですか。', 'ペンはありますか', 'いくらですか。', 'いくらですか']],
  zh: [['有笔吗？多少钱？', '有笔吗', '多少钱？', '多少钱'], ['六、七、八、九、十。', '六七八', '九、十。', '九十']],
};
const WRONG = { en: [['Do you have a pen? How much?', 'where is the station'], ['Six, seven, eight, nine, ten.', 'one two three']], es: [['¿Tienes un bolígrafo? ¿Cuánto cuesta?', 'dónde está el baño']], ja: [['ペンはありますか。いくらですか。', 'おはようございます']], zh: [['有笔吗？多少钱？', '我叫小明']] };
for (const l of Object.keys(CASES)) {
  if (only.length && !only.includes(l)) continue;
  const x = { match: M }, o = { lang: l };
  for (const [full, said, rest, more] of CASES[l]) {
    const t = tailOf(x, [said], full, o); ok(t.replace(/\s/g, '') === rest.replace(/\s/g, ''), `${l}「${full}」只说「${said}」→ 还差「${rest}」`, t);
    const b = M.judge([more], [{ t: rest }], o).band; ok(b === 'clear' || b === 'near', `${l} 接着说「${more}」→ 算对`, b);
  }
  for (const [full, said] of WRONG[l]) ok(tailOf(x, [said], full, o) === '', `${l}「${full}」说成「${said}」→ 不算说对一半`, tailOf(x, [said], full, o));
}
// 保留真实的判定和话筒按钮，控制两次识别之间的时序。
async function pauses() {
  const noop = () => {}, tick = () => new Promise(r => setImmediate(r));
  const loop = new Function('makeBanner', 'fallbackTapOptions', 'mk', 'tailOf', 'document', 'hereText',
    src.slice(src.indexOf('  function spokenLoop('), at) + '\nreturn spokenLoop;')(
    () => ({ text: noop }), () => [{ t: 'go', right: true }], () => ({ appendChild: noop, style: {}, remove: noop }), tailOf, { hidden: false }, () => 'here');
  const run = (input, t = CASES.en[0][0], kind = 'sr', lang = 'en') => {
    const s = { calls: [], stops: 0, wait: noop, out: null };
    const x = {
      C: {}, K: { strip: a => ({ click: a.onTap }) }, st: { monster: noop }, mode: {}, monId: noop, lookOf: () => ({}),
      match: M, t: k => k, ears: () => ({ kind }), setTap: a => { s.tap = a; }, needFirstVoice: noop,
      waiting: noop, syncDune: noop, view: v => { s.view = v; }, markVoice: noop, beat: noop, say: noop,
      listen: async o => { s.calls.push(o.expected); const a = input.shift(); return typeof a === 'string' ? { alts: [a] } : a || new Promise(r => { s.reply = r; }); },
      stopListen: () => { s.stops++; }, wait: () => new Promise(r => { s.wait = r; }),
    };
    s.x = x;
    loop(x, { mainId: 'test', modelObj: { t }, accepts: [{ t }], matchOpts: { lang },
      dune: { insertBefore: noop }, reel: { state: noop }, hand: { say: noop, said: noop } }).then(r => { s.out = r; });
    s.tap.mic();
    return s;
  };
  let s = run(['do you have a pen']);
  await tick(); if (s.calls.length === 1) s.tap.mic();
  s.wait(); await tick();
  ok(s.calls.length === 2 && !s.stops, 'tap during continuation does not cancel the new recording', s);
  s.reply({ alts: ['how much'] }); await tick();
  ok(s.out?.ok, 'continuation accepted');
  // 实课里这两句少最后一截，整句仍会判成「差一点」。
  for (const [lang, id] of [['ja', 'ja.count_1_5'], ['zh', 'zh.tianqi_hao_dehua']]) {
    const t = (await require('../teach/course.js').load(lang)).get(id).t;
    const parts = t.match(/[\p{L}\p{N}]+/gu), last = parts.pop();
    s = run([parts.join('')], t, 'sr', lang);
    await tick();
    ok(!s.out && s.calls[1]?.startsWith(last), id + ' still requires the last phrase', s.calls);
    s.reply?.({ alts: [last] }); await tick();
    ok(s.out?.band === 'clear', id + ' last phrase completes the answer');
  }
  s = run(['six', 'seven', 'eight', 'nine', 'ten', 'ten dollars'], CASES.en[1][0]);
  for (let i = 0; i < 7; i++) { await tick(); s.wait(); }
  ok(s.out?.ok && s.calls.length === 6, 'six separate phrases, no early hint', s.calls);
  s = run(['do you have a pen', { fail: 'unheard' }, { fail: 'unheard' }, 'how much']);
  for (let i = 0; i < 4; i++) { await tick(); s.wait(); }
  s.tap.mic(); await tick();
  ok(!s.out?.ok && s.calls.length === 4 && s.calls.at(-1) === CASES.en[0][0], 'silence ends automatic retries and clears the fragment', s.calls);
  s = run(['do you have a pen', 'where is the station', 'how much']);
  await tick(); s.tap.mic(); await tick();
  ok(!s.out && s.calls.at(-1) === CASES.en[0][0], 'wrong answer clears the fragment before retry');
  s = run(['hello'], 'Hello');
  await tick();
  ok(s.out?.band === 'clear' && s.calls.length === 1, 'single word finishes once');
  s = run([{ fail: 'mute' }]);
  await tick(); s.tap.mic(); s.tap['right!'](); await tick();
  s.reply({ alts: ['do you have a pen'] }); await tick();
  ok(s.out?.tapped && s.stops === 1 && s.calls.length === 2, 'tap cancels pending audio and ignores its late result');
  s = run([{ fail: 'mute' }, { fail: 'mute' }]);
  await tick(); s.tap.mic(); await tick(); s.tap['right!'](); await tick();
  ok(s.out?.tapped && s.out.eng, 'silent microphone allows a tap without speech credit', s.calls);
  s = run([{ loud: false }, { loud: false }], 'Hello', 'level');
  await tick(); s.tap.mic(); await tick(); s.tap['right!'](); await tick();
  ok(s.out?.tapped, 'no sound while the model downloads also offers a way out', s.calls);
  s = run([]);
  s.x.dead = true; s.reply({ alts: ['do you have a pen'] }); await tick(); s.wait(); await tick();
  ok(s.calls.length === 1 && !s.out, 'late result after leaving does not re-open the microphone');
}
async function flow(page, check) {
  for (const l of Object.keys(CASES)) {
    if (only.length && !only.includes(l)) continue;
    const r = await page.evaluate(async ([l, ui]) => {
      const cut = t => String(t || '').split(/(?<=[,.?!、，。？！…;；:：])\s*/).filter(s => /[\p{L}\p{N}]/u.test(s));
      const env = await window.makeEnv(l, ui, { seed: 5 }), glue = l === 'ja' || l === 'zh' ? '' : ' ', out = [], calls = [];
      const HALF = TeachLessonText('half'), SHOW = [TeachLessonText('show'), TeachLessonText('try')], txt = () => document.getElementById('stage').innerText;
      function TeachLessonText(k) { const t = TeachStringsLesson[ui] || TeachStringsLesson.en; return t['te.l.' + k] || t[k] || '??' + k; }
      let cur = null;
      for (const le of env.course.lessons) {
        if (out.length >= 14) break;
        env.dayRef.day += 2;
        const job = { kind: 'lesson', lesson: le.id, unit: le.z, part: 'all', talk: le.talk, who: le.who || env.course.get(le.talk).who, min: 8, also: [] };
        await window.playRun(env, job, {
          hear: (exp, step) => {
            const good = window.goodLineFor(env.course, env.S.teach.own, exp, step), cs = cut(good);
            if (cur && cur.step === step && !cur.second) { cur.second = good; cur.text = txt(); cur.view = TeachLesson.T.state().view; return good; }
            if (['say', 'swap', 'build', 'recall', 'reply'].includes(step && step.kind) && step.by !== 'voice' && cs.length > 1 && !/\{/.test(exp) && !(cur && cur.step === step)) {
              const first = cs.slice(0, -1).join(glue), judged = TeachMatch.judge([first], [{ t: exp }], { lang: l }).band;
              if (judged === 'no' || judged === 'other' || judged === 'near') { cur = { step, kind: step.kind, full: exp, first }; out.push(cur); return first; }
            }
            return good;
          },
        });
      }
      return { half: HALF, show: SHOW, n: out.length, list: out.map(o => ({ kind: o.kind, full: o.full, first: o.first, second: o.second, half: (o.text || '').includes(HALF), show: SHOW.some(s => (o.text || '').includes(s)) })) };
    }, [l, l === 'zh' ? 'en' : 'zh']);
    const bad = r.list.filter(o => !o.second || !o.half || o.show || !o.full.replace(/\s/g, '').endsWith(o.second.replace(/\s/g, '')) || o.second === o.full);
    check(r.n >= 3 && !bad.length, l + ' 只说前半句：不亮答案，写着「' + r.half + '」，接着只要后半句（' + r.n + ' 句）', JSON.stringify(bad.length ? bad.slice(0, 5) : r).slice(0, 1200));
  }
  // C：给识别的东西
  const c = await page.evaluate(async () => {
    const env = await window.makeEnv('en', 'zh', { seed: 5 }), seen = [];
    const le = env.course.lessons[0], job = { kind: 'lesson', lesson: le.id, unit: le.z, part: 'all', talk: le.talk, who: le.who || env.course.get(le.talk).who, min: 8, also: [] };
    TeachLesson.T.hear(null);
    let n = 0; const orig = TeachLesson.T.hear, T = TeachLesson.T; T.hear = v => orig(null);
    const E = { S: env.S, save() {}, reduced: true, unitsOf: t => String(t).trim().split(/\s+/).length,
      recognize: async (cb, targets, o) => { const want = T.want; seen.push({ targets, units: o.units, words: want.replace(/\{[^}]*\}/g, 'x').trim().split(/\s+/).length, lackHalf: o.lack && o.lack(want.split(/\s+/)[0] + ' zzz'), lackAll: o.lack && !/\{/.test(want) ? o.lack(want) : 1, leak: JSON.stringify(Object.assign({}, o, { lack: 0 })).includes(want) }); n++; return { alts: [window.goodLineFor(env.course, env.S.teach.own, want, T.state().step)] }; } };
    env.S.teach.voiceOk = 1;
    try { await window.playRun(env, job, { E, ears: () => ({ kind: 'sr', cloud: false }), hear: null }); } finally { T.hear = orig; }
    return seen;
  });
  check(c.length > 3 && c.every(x => x.targets === null && !x.leak), '识别拿不到标准答案（' + c.length + ' 次开话筒）', JSON.stringify(c.slice(0, 4)));
  check(c.some(x => x.units > 1) && c.filter(x => x.lackHalf !== null && x.lackHalf !== undefined).every(x => x.lackAll === 1), '交了「大概几个词」；说全了就不多等', JSON.stringify(c.slice(0, 6)));
}
pauses().then(() => process.argv.includes('--node') ? Promise.resolve() : require('./teach-lesson.test')((page, check) => flow(page, (c, m, d) => { ok(c, m, d); }))).then(() => { console.log(bad ? '\n' + bad + ' 项没过' : '\n全部通过'); process.exitCode = bad ? 1 : 0; }).catch(e => { console.error(e); process.exitCode = 1; });
