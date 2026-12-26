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
              if (judged === 'no' || judged === 'other') { cur = { step, kind: step.kind, full: exp, first }; out.push(cur); return first; }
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
(process.argv.includes('--node') ? Promise.resolve() : require('./teach-lesson.test')((page, check) => flow(page, (c, m, d) => { ok(c, m, d); }))).then(() => { console.log(bad ? '\n' + bad + ' 项没过' : '\n全部通过'); process.exitCode = bad ? 1 : 0; }).catch(e => { console.error(e); process.exitCode = 1; });
