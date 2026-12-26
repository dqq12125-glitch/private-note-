// 上课流程与十种题型测试（teach/lesson.js + teach/steps.js + teach/strings-lesson.js）：node tests/teach-lesson.test.js
// 在无头 Chromium 里真跑：
//   1. 四门语言（en/es/ja/zh）× 10 节 × 4 种模式（整节 / 半节 / 不能说 / 听不见）全通关，零报错、不考没教过的词、答对数正确
//   2. 中途退出（返回键）再进回到同一题；「现在不方便」抽屉与返回键先后
//   3. 各种答错、四档判分、听不清两次变点选、连着两题吵问「有点吵吗」、随时说「Sorry?」、一口气说两件事
//   4. 岛上大聊天没到七成不出「没过」而出「还差这 N 句」→「练两分钟」→「现在再聊」；去用一下（pick 卡片 + openq）
//   5. 第一次开口只量声音不叫识别；绝不把答案交给识别且未同意不走云端；听听自己（无识别）；话筒被拒；识别模型加载中；没放出声音；切后台中断；连点防重；900ms 速度感；零表情符号装饰
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
// 65 节 × 4 种模式 × 4 门语言，一口气要半个钟头：--part=en|es|ja|zh 只跑一门的第 1 段，--part=rest 只跑后面的；不写 = 全部
const PART = ((process.argv.find(a => a.startsWith('--part=')) || '').slice(7));
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
};

// 从 game.js 取出英语打分函数（与 teach/match.js 在 Node 里的做法完全一致），避免测试页启动整套大世界
function buildEnScoreJS() {
  const txt = fs.readFileSync(path.join(ROOT, 'game.js'), 'utf8');
  const a = txt.indexOf("const ONES = ['zero'");
  const b = txt.indexOf('function bestScore(target, alts)');
  if (a < 0 || b < 0) throw new Error('game.js 里找不到英语打分代码');
  return '(function(){ const range=n=>Array.from({length:n},(_,i)=>i); const LANG=null;\n' +
    txt.slice(a, b) +
    '\nwindow.TeachMatch && window.TeachMatch.use("en", { code: "en", score: scoreSpeech }); })();';
}

const HARNESS_HTML = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/teach/teach.css">
<style>html,body,#stage{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#6cb8de;}</style>
</head>
<body>
<div id="stage"></div>
<script src="/i18n.js"></script>
<script src="/lang.js"></script>
<script src="/lang-es.js"></script>
<script src="/lang-ja.js"></script>
<script src="/lang-zh.js"></script>
<script src="/teach/know.js"></script>
<script src="/teach/course.js"></script>
<script src="/teach/mean.js"></script>
<script src="/teach/match.js"></script>
<script src="/en-score.js"></script>
<script src="/teach/dialog.js"></script>
<script src="/teach/plan.js"></script>
<script src="/teach/strings.js"></script>
<script src="/teach/strings-lesson.js"></script>
<script src="/teach/kite.js"></script>
<script src="/teach/stage.js"></script>
<script src="/teach/steps.js"></script>
<script src="/teach/lesson.js"></script>
</body>
</html>`;

function startServer() {
  const enScore = buildEnScoreJS();
  const srv = http.createServer((req, res) => {
    const p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p === '/harness.html' || p === '/') {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(HARNESS_HTML);
      return;
    }
    if (p === '/en-score.js') {
      res.writeHead(200, { 'Content-Type': MIME['.js'] });
      res.end(enScore);
      return;
    }
    const file = path.join(ROOT, p.replace(/^\/+/, ''));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('404'); return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port })));
}

let fails = 0, passed = 0;
function check(ok, msg, detail) {
  if (ok) { passed++; console.log('✓ ' + msg); }
  else { fails++; console.log('✗ ' + msg + (detail ? '\n    ' + detail : '')); }
  return ok;
}

async function lessonTest(flow) {
  const { srv, port } = await startServer();
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const pageErrs = [];
  page.on('pageerror', e => { pageErrs.push(e.message); console.log('  [pageerror]', e.message); });
  page.on('console', m => { if (m.type() === 'error') { pageErrs.push(m.text()); console.log('  [console.error]', m.text()); } });

  try {
    await page.goto('http://127.0.0.1:' + port + '/harness.html', { waitUntil: 'networkidle' });

    // 注入测试公用驱动函数到页面里
    await page.evaluate(() => {
      window.RNG = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
      window.tick = () => new Promise(r => setTimeout(r, 0));

      // 为某个课程与意思语言加载数据并建一套环境
      window.makeEnv = async (lang, meanLang, opts) => {
        opts = opts || {};
        const course = await TeachCourse.load(lang);
        await TeachCourse.loadMean(lang, 'en');
        if (meanLang !== 'en') await TeachCourse.loadMean(lang, meanLang);
        EchoI18n.use(() => meanLang);
        const mean = TeachMean.create({ course, lang: meanLang });
        const dayRef = { day: opts.day || 10 };
        const S = {
          player: { name: opts.noName ? '' : 'Ana', gender: 'girl' },
          settings: { ui: meanLang, mean: meanLang, autoMic: opts.autoMic !== false },
          teach: {
            v: 1,
            who: opts.who || 'adult',
            own: Object.assign({ name: opts.noName ? '' : 'Ana', COUNTRY: opts.noCountry ? '' : 'country.brazil', form: opts.noForm ? undefined : 'f' }, opts.own || {}),
          },
        };
        const know = TeachKnow.create(() => S.teach, { day: () => dayRef.day });
        const rng = window.RNG(opts.seed || 42);
        const plan = TeachPlan.create({ course, know, mean, rng });
        return { course, mean, know, plan, S, dayRef, rng };
      };

      // 按当前 step 构造一个能通关的真实说话文本（带空格的填上真词）
      window.goodLineFor = (course, own, expected, step) => {
        const fill = s => String(s || '')
          .replace(/\{NAME(?::[A-Za-z]+)?\}/g, own.name || 'Ana')
          .replace(/\{COUNTRY(?::[A-Za-z]+)?\}/g, () => {
            const w = course.word(own.COUNTRY || 'country.brazil');
            return (w && w.t) || 'Brazil';
          })
          .replace(/\{LANG\d?(?::[A-Za-z]+)?\}/g, () => {
            const all = course.own('lang');
            const k = Object.keys(all)[0];
            return (k && all[k].t) || 'English';
          })
          .replace(/\{WHO\}/g, 'Sam')
          .replace(/\{WORD\}/g, 'shell')
          .replace(/\{N(?::([A-Za-z]+))?\}/g, (_, f) => {
            const w = course.word('n.3');
            if (!w) return '3';
            if (f && w.f && w.f[f]) return Array.isArray(w.f[f]) ? w.f[f][0] : w.f[f];
            return w.t;
          })
          .replace(/\{COLOUR(?::([A-Za-z]+))?\}/g, (_, f) => {
            const w = course.word('colour.red');
            if (!w) return 'red';
            if (f && w.f && w.f[f]) return Array.isArray(w.f[f]) ? w.f[f][0] : w.f[f];
            return w.t;
          })
          .replace(/\{THING(?::([A-Za-z]+))?\}/g, (_, f) => {
            const w = course.word('thing.pen');
            if (!w) return 'pen';
            if (f && w.f && w.f[f]) return Array.isArray(w.f[f]) ? w.f[f][0] : w.f[f];
            return w.t;
          });
        if (expected && !/\{/.test(expected)) return expected;
        if (expected) return fill(expected);
        if (step && step.draw) { const w = course.word(step.draw); if (w) return w.t; }
        if (step && step.show) { const e = course.view(step.show, own.form); if (e && e.t) return fill(e.t); }
        return 'hello';
      };

      // 用脚本把一次 TeachLesson 跑到收尾并检查未教词
      window.playRun = async (env, job, opts) => {
        opts = opts || {};
        const el = document.getElementById('stage');
        el.innerHTML = '';
        TeachLesson.T.fast(opts.fast !== false);
        TeachLesson.T.hear(opts.hear || ((expected, step) => window.goodLineFor(env.course, env.S.teach.own, expected, step)));

        const untaught = [];
        const knownBefore = new Set(env.know.known());
        const les = job.lesson ? env.course.lesson(job.lesson) : null;
        const allowed = new Set([...knownBefore, ...(les ? les.items : [])]);

        let ended = null, quitCount = 0;
        const run = env.plan.run(job, opts.mode || {});
        const handle = TeachLesson.start({
          run, el, first: !!opts.first,
          course: env.course, know: env.know, plan: env.plan, mean: env.mean, rng: env.rng,
          ears: opts.ears,
          say: opts.say,
          E: opts.E || { S: env.S, save: () => {}, reduced: true },
          onEnd: (sum, go) => { ended = { sum, go }; },
          onQuit: () => { quitCount++; },
        });

        const seenSteps = [];
        for (let guard = 0; guard < 1200 && !ended; guard++) {
          await window.tick();
          const st = TeachLesson.T.state();
          if (!st.busy) break;
          if (st.step && (!seenSteps.length || seenSteps[seenSteps.length - 1].no !== st.step.no)) {
            seenSteps.push({ no: st.step.no, kind: st.step.kind });
            // 检查这一题考到的回声都在「已教过 + 本节」范围里
            const checkIds = [].concat(
              st.step.kind === 'meet' ? [] : (st.step.ids || []),
              st.step.kind === 'ear' ? (st.step.opts || []).flatMap(id => env.course.uses(id)) : []
            );
            checkIds.forEach(id => {
              if (env.course.type(id) === 'item' && !allowed.has(id)) untaught.push(st.step.kind + ':' + id);
            });
          }
          if (opts.onStep && opts.onStep(st, handle)) break;
          if (st.waiting) {
            if (st.kind === 'end') {
              TeachLesson.T.tap(opts.endTap || 'go');
            } else {
              TeachLesson.T.tap('right!');
            }
          }
        }
        return { ended, quitCount, untaught, steps: seenSteps, log: TeachLesson.T.log.slice() };
      };
    });

    if (flow) return await flow(page, check);

    /* ==================== 1. 四门语言 × 10 节 × 4 种模式全量通关 ==================== */
    const LANGS = [
      ['en', 'zh'],
      ['es', 'en'],
      ['ja', 'pt'],
      ['zh', 'en'],
    ];
    const MODES = [
      ['full', { part: 'all' }, { mute: false, deaf: false, self: false }],
      ['half', { part: 'a' }, { mute: false, deaf: false, self: false }],
      ['mute', { part: 'all' }, { mute: true, deaf: false, self: false }],
      ['deaf', { part: 'all' }, { mute: false, deaf: true, self: false }],
    ];

    for (const [lang, meanLang] of LANGS) {
      if (PART && PART !== lang) continue;
      for (const [mName, partOpt, mode] of MODES) {
        const res = await page.evaluate(async ([lang, meanLang, partOpt, mode]) => {
          const env = await window.makeEnv(lang, meanLang, { seed: 7 });
          const results = [];
          for (let i = 0; i < env.course.lessons.length; i++) {
            const l = env.course.lessons[i];
            env.dayRef.day = 10 + i * 2;
            const job = {
              kind: 'lesson', lesson: l.id, unit: l.z, part: partOpt.part,
              talk: l.talk, who: l.who || env.course.get(l.talk).who, min: partOpt.part === 'a' ? 4 : 8, also: [],
            };
            const r = await window.playRun(env, job, { mode, endTap: 'wrong!' });
            // 半节跑完时把下半节也标记完，这样下一节才算接着教（检查半节本身照样用 part='a' 的结果）
            if (partOpt.part === 'a') {
              const jobB = Object.assign({}, job, { part: 'b' });
              const rb = await window.playRun(env, jobB, { mode, endTap: 'wrong!' });
              results.push({ id: l.id + 'a', ok: !!r.ended, untaught: r.untaught, n: r.ended && r.ended.sum.n, right: r.ended && r.ended.sum.right, steps: r.steps.length });
              if (!rb.ended) results.push({ id: l.id + 'b', ok: false, untaught: rb.untaught });
            } else {
              results.push({ id: l.id, ok: !!r.ended, untaught: r.untaught, n: r.ended && r.ended.sum.n, right: r.ended && r.ended.sum.right, steps: r.steps.length });
            }
          }
          return results;
        }, [lang, meanLang, partOpt, mode]);

        const badEnd = res.filter(r => !r.ok);
        const badWords = res.filter(r => r.untaught && r.untaught.length);
        const badCounts = res.filter(r => r.ok && r.right !== r.n);
        check(
          badEnd.length === 0 && badWords.length === 0 && badCounts.length === 0,
          `${lang} (${meanLang}) ${mName} 模式全通（共 ${res.length} 节）`,
          JSON.stringify({ badEnd, badWords, badCounts })
        );
      }
    }

    if (PART && PART !== 'rest') { check(pageErrs.length === 0, '全程零浏览器报错', pageErrs.join('; ')); console.log('\n汇总：通过 ' + passed + ' 项，失败 ' + fails + ' 项（' + PART + ' 这一段）'); process.exitCode = fails ? 1 : 0; return; }

    /* ==================== 2. 中途离开（返回键）再进回到同一题 + 安静抽屉 ==================== */
    const resumeRes = await page.evaluate(async () => {
      const env = await window.makeEnv('en', 'zh', { seed: 11 });
      const job = env.plan.today();
      let leftAt = null, quietClosed = false, quitCalled = false;
      const el = document.getElementById('stage');
      TeachLesson.T.fast(true);
      TeachLesson.T.hear((exp, st) => window.goodLineFor(env.course, env.S.teach.own, exp, st));

      const run1 = env.plan.run(job, {});
      const h1 = TeachLesson.start({
        run: run1, el, course: env.course, know: env.know, plan: env.plan, mean: env.mean, rng: env.rng,
        E: { S: env.S, save: () => {}, reduced: true },
        onQuit: () => { quitCalled = true; },
      });
      // 往前走 4 题
      let seen = new Set();
      for (let i = 0; i < 200; i++) {
        await window.tick();
        const st = TeachLesson.T.state();
        if (st.step) seen.add(st.step.no);
        if (seen.size >= 5 && st.waiting) {
          leftAt = { no: st.step.no, kind: st.step.kind };
          // 打开「现在不方便」抽屉，再按一次返回键只关抽屉不退出
          h1.quiet();
          await window.tick();
          const b1 = TeachLesson.back();
          quietClosed = b1 && TeachLesson.busy && !quitCalled;
          // 第二次返回键退出课程并叫 onQuit
          TeachLesson.back();
          break;
        }
        if (st.waiting) TeachLesson.T.tap('right!');
      }
      // 重进同一个 job：应正好停在离开的那一题！
      const run2 = env.plan.run(job, {});
      let resumedAt = null;
      const h2 = TeachLesson.start({
        run: run2, el, course: env.course, know: env.know, plan: env.plan, mean: env.mean, rng: env.rng,
        E: { S: env.S, save: () => {}, reduced: true },
      });
      for (let i = 0; i < 60; i++) {
        await window.tick();
        const st = TeachLesson.T.state();
        if (st.step && st.waiting) { resumedAt = { no: st.step.no, kind: st.step.kind }; break; }
      }
      h2.stop();
      return { leftAt, resumedAt, quietClosed, quitCalled };
    });
    check(
      resumeRes.quietClosed && resumeRes.quitCalled &&
      resumeRes.leftAt && resumeRes.resumedAt &&
      resumeRes.leftAt.no === resumeRes.resumedAt.no &&
      resumeRes.leftAt.kind === resumeRes.resumedAt.kind,
      '中途退出再进回到同一题，且返回键先关抽屉再退课',
      JSON.stringify(resumeRes)
    );

    /* ==================== 3. 第一次开口只量声音 + 不把答案交给识别 + noCloud ==================== */
    const firstRes = await page.evaluate(async () => {
      const env = await window.makeEnv('en', 'zh', { seed: 3 });
      const el = document.getElementById('stage');
      TeachLesson.T.fast(true);
      const calls = [];
      let sawAllowText = false, sawLoudText = false;
      // 第一句先给静音（触发没听到声音），再给 { loud: true }
      TeachLesson.T.hear(['', { loud: true }, (exp, st) => window.goodLineFor(env.course, env.S.teach.own, exp, st)]);
      // 用自定义队列让前两次听走队列，后面走函数
      const q = ['', { loud: true }];
      TeachLesson.T.hear((exp, st) => (q.length ? q.shift() : window.goodLineFor(env.course, env.S.teach.own, exp, st)));

      const fakeE = {
        S: env.S, save: () => {}, reduced: true,
        recognize: (onInt, targets, opts) => {
          calls.push({ targets, opts });
          return Promise.resolve({ alts: ['Hi!'] });
        },
      };
      const run = env.plan.run(env.plan.today(), {});
      let ended = null;
      TeachLesson.start({
        run, el, first: true,
        course: env.course, know: env.know, plan: env.plan, mean: env.mean, rng: env.rng,
        E: fakeE, onEnd: (s, g) => { ended = { s, g }; },
      });
      let firstMeetDone = false, sawSoft = false;
      for (let i = 0; i < 400 && !ended; i++) {
        await window.tick();
        const st = TeachLesson.T.state();
        if (st.kind === 'meet' && !firstMeetDone) {
          if (el.textContent.includes('允许')) sawAllowText = true;
          if (el.textContent.includes('靠近一点')) sawSoft = true;
          if (el.textContent.includes('听到你的声音了')) sawLoudText = true;
        }
        if (st.kind === 'ear') firstMeetDone = true;
        if (st.waiting) TeachLesson.T.tap(st.kind === 'end' ? 'go' : 'right!');
      }
      // 另测直接调真实 E.recognize 时 targets 必为 null 且 noCloud 必为 true
      TeachLesson.T.hear(null);
      const env2 = await window.makeEnv('en', 'zh', { seed: 4 });
      env2.know.mark('en.hi', { skill: 'say', rung: 1, ok: true, help: 0 });
      env2.know.mark('en.whats_name', { skill: 'say', rung: 1, ok: true, help: 0 });
      const recCalls = [];
      const h2 = TeachLesson.start({
        run: env2.plan.run({ kind: 'fix', ids: ['en.whats_name'] }, {}),
        el, first: false,
        course: env2.course, know: env2.know, plan: env2.plan, mean: env2.mean, rng: env2.rng,
        ears: () => ({ kind: 'sr', sr: true, cloud: false }),
        E: {
          S: env2.S, save: () => {}, reduced: true,
          recognize: (onInt, targets, opts) => {
            recCalls.push({ targets, noCloud: !!(opts && opts.noCloud) });
            return Promise.resolve({ alts: ["What's your name?"] });
          },
        },
      });
      for (let i = 0; i < 30 && !recCalls.length; i++) {
        await window.tick();
        const st = TeachLesson.T.state();
        if (st.waiting === 'mic') TeachLesson.T.tap('mic');
      }
      h2.stop();
      return { ended: !!ended, sawAllowText, sawSoft, firstRecCalls: calls.length, recCalls };
    });
    check(
      firstRes.ended && firstRes.sawAllowText && firstRes.sawSoft && firstRes.firstRecCalls === 0 &&
      firstRes.recCalls.length >= 1 && firstRes.recCalls.every(c => c.targets === null && c.noCloud === true),
      '第一次开口只量响度、绝不把答案传给识别且默认 noCloud=true',
      JSON.stringify(firstRes)
    );

    /* ==================== 4. 错题、四档、有点吵吗、说话没听清变点选 ==================== */
    const wrongRes = await page.evaluate(async () => {
      const env = await window.makeEnv('en', 'zh', { seed: 9 });
      // 先教会几个词，进 fix 或 lesson 专门测错题
      const les = env.course.lesson('0.1');
      les.items.forEach(id => env.know.mark(id, { skill: 'say', rung: 2, ok: true, help: 1 }));
      const el = document.getElementById('stage');
      TeachLesson.T.fast(true);

      // 测 ear 点错 + say 连着两题听不清触发 ask:'noisy' + other 档（含难听词不外露）
      let earWrongSawFell = false, sawNoisyAsk = false, sawTapFallback = false, sawInitials = false;
      const run = env.plan.run({ kind: 'fix', ids: ['en.whats_name', 'en.nice_meet', 'en.you_too'] }, {});
      // 让第 1 道 say 先说错一次（降到首字母）再说对；后两道 say 每次听不清（触发点选 + noisy）
      let sayNo = 0, subTry = 0;
      TeachLesson.T.hear((exp, st) => {
        if (st.no !== sayNo) { sayNo = st.no; subTry = 0; }
        subTry++;
        if (st.no === 1) {
          if (subTry === 1) return 'banana apple orange'; // other / miss -> 应降一格或重来
          return window.goodLineFor(env.course, env.S.teach.own, exp, st);
        }
        return ''; // 听不清 -> 两次后变点选，连着两题后触发 ask:'noisy'
      });

      let earWrongDone = false, ended = null;
      TeachLesson.start({
        run, el, course: env.course, know: env.know, plan: env.plan, mean: env.mean, rng: env.rng,
        E: { S: env.S, save: () => {}, reduced: true },
        onEnd: (s, g) => { ended = { s, g }; },
      });

      for (let i = 0; i < 600 && !ended; i++) {
        await window.tick();
        const st = TeachLesson.T.state();
        if (!st.busy) break;
        if (st.kind === 'ask' && st.step && st.step.ask === 'noisy') {
          sawNoisyAsk = true;
          TeachLesson.T.tap('wrong!'); // 选「接着说」继续测试
          continue;
        }
        if (st.kind === 'ear' && !earWrongDone && st.waiting === 'pick') {
          earWrongDone = true;
          TeachLesson.T.tap('wrong!');
          await window.tick();
          await window.tick();
          if (el.querySelector('.te-tag.fell')) earWrongSawFell = true;
          continue;
        }
        if (st.kind === 'say' && st.view === 'retry') {
          if (el.querySelector('.gp')) sawInitials = true;
        }
        if (st.kind === 'say' && el.querySelector('.te-choices .te-strip')) {
          sawTapFallback = true;
          TeachLesson.T.tap('right!');
          continue;
        }
        if (st.waiting) TeachLesson.T.tap(st.kind === 'end' ? 'go' : 'right!');
      }
      return { ended: !!ended, earWrongSawFell, sawTapFallback, sawNoisyAsk, sawInitials };
    });
    check(
      wrongRes.ended && wrongRes.earWrongSawFell && wrongRes.sawTapFallback && wrongRes.sawNoisyAsk,
      '听错牌子落沙、说两遍没听清变点选、连两题吵弹出「这儿有点吵？」',
      JSON.stringify(wrongRes)
    );

    /* ==================== 5. 对话：Sorry? / 一口气两件事 / 岛上大聊天「还差这 N 句」→「练两分钟」→「现在再聊」 ==================== */
    const talkEdgeRes = await page.evaluate(async () => {
      const env = await window.makeEnv('en', 'zh', { seed: 5 });
      // 学完 0 岛 5 节，开启岛上大聊天 0.big
      env.course.unit(0).lessons.forEach(l => l.items.forEach(id => env.know.mark(id, { skill: 'say', rung: 3, ok: true, help: 2 })));
      const el = document.getElementById('stage');
      TeachLesson.T.fast(true);

      // 5a: 在 0.1.talk 里测「Sorry?」重说不算错 + 「一口气说两件事」(I'm Ana. What's your name?)
      const q5a = [
        'Hi!',
        'Sorry?',        // 应让 Sam 慢一点重说，不算错
        'Sorry?',        // node b 真正要说 Sorry?
        "I'm Ana. What's your name?", // 一口气答完 node c + node d！
        'You too!',
      ];
      TeachLesson.T.hear(() => q5a.shift() || 'Hi!');
      let res5a = null;
      const talkJob = { kind: 'use', lesson: '0.1', unit: 0, talk: 'en.0.1.talk', who: 'sam', min: 2, also: [] };
      const r5a = await window.playRun(env, talkJob, { hear: () => q5a.shift() || 'You too!' });
      const talkLog5a = r5a.log.find(x => x.kind === 'talk');
      res5a = {
        ended: !!r5a.ended,
        turnsN: talkLog5a && talkLog5a.res.turns ? talkLog5a.res.turns.length : 0,
        hadAlso: !!(talkLog5a && talkLog5a.res.turns && talkLog5a.res.turns.some(t => t.also)),
      };

      // 5b: 在 0.big 岛上大聊天故意答错两次亮出示范再点过（< 70% alone）→ 绝不出「没过 / failed」，出「还差这 N 句」→ 点「练两分钟」→ 点「现在再聊」一次说对过关！
      const bigJob = { kind: 'island', unit: 0, lesson: '0.5', talk: 'en.0.big', who: 'polly', min: 5, miss: [], also: [] };
      // 每一句先两次听不懂 → 亮出示范 → 照着示范说出来（出声、带提示）；点示范条是「点着聊完」，另算（TEACH.md §10）
      let phase = 'failBig', sawLeftNeverFailed = false, enteredFix = false, passedRetry = false, helped = false;
      let badCount = 0;
      TeachLesson.T.hear((exp, st) => {
        if (phase === 'failBig' && !helped) return 'zzzz unknown noise';
        helped = false;
        return window.goodLineFor(env.course, env.S.teach.own, exp, st);
      });
      const runBig = env.plan.run(bigJob, {});
      let finalEnd = null;
      TeachLesson.start({
        run: runBig, el,
        course: env.course, know: env.know, plan: env.plan, mean: env.mean, rng: env.rng,
        E: { S: env.S, save: () => {}, reduced: true },
        onEnd: (sum, go) => { finalEnd = { sum, go }; },
      });
      for (let i = 0; i < 800 && !finalEnd; i++) {
        await window.tick();
        const st = TeachLesson.T.state();
        if (!st.busy) break;
        if (st.kind === 'end' && st.view !== 'end') continue; // 收尾那一屏还没画出来
        if (st.kind === 'end') {
          const txt = el.textContent;
          if (phase === 'failBig') {
            sawLeftNeverFailed = txt.includes('还差') && !/没过|失败|failed/i.test(txt);
            phase = 'fix';
            TeachLesson.T.tap('go'); // 点「练两分钟」
            continue;
          }
          if (phase === 'fix' && st.step.sum && st.step.sum.kind === 'fix') {
            enteredFix = true;
            phase = 'retryBig';
            TeachLesson.T.tap('go'); // 点「现在再聊」
            continue;
          }
          if (phase === 'retryBig') {
            passedRetry = !!(st.step.sum && st.step.sum.talk && st.step.sum.talk.pass);
            TeachLesson.T.tap('go');
            continue;
          }
        }
        // 热身时的噪声也不再算姓名，连错两题后选「接着说」，才能测到语音补练。
        if (st.kind === 'ask' && st.step.ask === 'noisy') { TeachLesson.T.tap('wrong!'); continue; }
        if (st.kind === 'talk' && st.view === 'talk-models' && phase === 'failBig') {
          helped = true;
          TeachLesson.T.tap('mic'); // 看着示范说
          continue;
        }
        if (st.waiting) TeachLesson.T.tap('right!');
      }

      // 5c: en.0.2.use 含 pick 三选卡 + openq（明天教你答）
      const useJob = { kind: 'use', lesson: '0.2', unit: 0, talk: 'en.0.2.use', who: 'hugo', min: 2, also: [] };
      let sawPickCard = false, pickWrongOnce = false;
      const r5c = await window.playRun(env, useJob, {
        onStep: st => {
          if (st.view === 'talk-pick') {
            sawPickCard = true;
            if (!pickWrongOnce) { pickWrongOnce = true; TeachLesson.T.tap('wrong!'); }
          }
          return false;
        },
      });

      return { res5a, sawLeftNeverFailed, enteredFix, passedRetry, finalPass: !!(finalEnd && finalEnd.sum && finalEnd.sum.talk && finalEnd.sum.talk.pass), sawPickCard, use5cOk: !!r5c.ended };
    });
    check(
      talkEdgeRes.res5a.ended && talkEdgeRes.res5a.hadAlso,
      '对话支持随时 Sorry? 与一口气说两件事（also）',
      JSON.stringify(talkEdgeRes.res5a)
    );
    check(
      talkEdgeRes.sawLeftNeverFailed && talkEdgeRes.enteredFix && talkEdgeRes.passedRetry && talkEdgeRes.finalPass,
      '岛上大聊天不出现「没过/failed」，走通「还差这 N 句」→「练两分钟」→「现在再聊」',
      JSON.stringify(talkEdgeRes)
    );
    check(
      talkEdgeRes.sawPickCard && talkEdgeRes.use5cOk,
      '「去用一下」pick 三选卡（错选重选）+ openq 走通',
      JSON.stringify({ sawPickCard: talkEdgeRes.sawPickCard, use5cOk: talkEdgeRes.use5cOk })
    );

    /* ==================== 6. 设备与环境边界：无识别自听、话筒被拒、模型下载中、没出声、切后台、防连点、900ms 速度感 ==================== */
    const envEdgeRes = await page.evaluate(async () => {
      const el = document.getElementById('stage');

      // 6a: 无本机识别（self 模式）→ 听听自己（close / redo）+ 收尾登录卡
      const envA = await window.makeEnv('en', 'zh', { seed: 2 });
      TeachLesson.T.fast(true);
      TeachLesson.T.hear(null);
      let sawSelfView = false, sawSignCard = false;
      const runA = envA.plan.run({ kind: 'lesson', lesson: '0.1', unit: 0, part: 'a', talk: 'en.0.1.talk', who: 'sam', min: 4, also: [] }, { mute: false, deaf: false, self: true });
      let endA = null;
      TeachLesson.start({
        run: runA, el, course: envA.course, know: envA.know, plan: envA.plan, mean: envA.mean, rng: envA.rng,
        mode: { mute: false, deaf: false, self: true },
        ears: () => ({ kind: 'self', sr: false }),
        E: { S: envA.S, save: () => {}, reduced: true },
        onEnd: (s, g) => { endA = { s, g }; },
      });
      for (let i = 0; i < 400 && !endA; i++) {
        await window.tick();
        const st = TeachLesson.T.state();
        if (!st.busy) break;
        if (st.view && st.view.startsWith('self-')) sawSelfView = true;
        if (st.kind === 'end') {
          if (el.textContent.includes('登录，免费')) sawSignCard = true;
          TeachLesson.T.tap('go');
          continue;
        }
        if (st.waiting) TeachLesson.T.tap('right!');
      }

      // 6b: 话筒权限被拒 → 自动转成点的 + 收尾告诉在哪儿打开
      const envB = await window.makeEnv('en', 'zh', { seed: 2 });
      envB.know.mark('en.whats_name', { skill: 'say', rung: 1, ok: true, help: 0 });
      TeachLesson.T.fast(true);
      TeachLesson.T.hear([{ fail: 'mic' }]);
      let sawNomicWhere = false, endB = null;
      TeachLesson.start({
        run: envB.plan.run({ kind: 'fix', ids: ['en.whats_name'] }, {}),
        el, course: envB.course, know: envB.know, plan: envB.plan, mean: envB.mean, rng: envB.rng,
        E: { S: envB.S, save: () => {}, reduced: true },
        onEnd: (s, g) => { endB = { s, g }; },
      });
      for (let i = 0; i < 300 && !endB; i++) {
        await window.tick();
        const st = TeachLesson.T.state();
        if (!st.busy) break;
        if (st.kind === 'end') {
          if (el.textContent.includes('设置')) sawNomicWhere = true;
          TeachLesson.T.tap('go');
          continue;
        }
        if (st.waiting) TeachLesson.T.tap('right!');
      }

      // 6c: 识别模型还在下（level -> sr 自动切换）
      const envC = await window.makeEnv('en', 'zh', { seed: 2 });
      envC.know.mark('en.whats_name', { skill: 'say', rung: 1, ok: true, help: 0 });
      let earCalls = 0;
      TeachLesson.T.fast(true);
      TeachLesson.T.hear((exp, st) => (earCalls <= 1 ? { loud: true } : window.goodLineFor(envC.course, envC.S.teach.own, exp, st)));
      const rC = await window.playRun(envC, { kind: 'fix', ids: ['en.whats_name'] }, {
        ears: () => { earCalls++; return earCalls <= 1 ? { kind: 'level', sr: false } : { kind: 'sr', sr: true }; },
      });

      // 6d: 没放出声音（say 返回 false）→ ear 亮出字与提示，绝不卡死
      const envD = await window.makeEnv('en', 'zh', { seed: 2 });
      envD.know.mark('en.whats_name', { skill: 'say', rung: 1, ok: true, help: 0 });
      envD.know.mark('en.hi', { skill: 'say', rung: 1, ok: true, help: 0 });
      TeachLesson.T.fast(false);
      TeachLesson.T.hear((exp, st) => window.goodLineFor(envD.course, envD.S.teach.own, exp, st));
      let sawNosound = false;
      const hD = TeachLesson.start({
        run: envD.plan.run({ kind: 'fix', ids: ['en.whats_name'] }, { mute: true }),
        el, course: envD.course, know: envD.know, plan: envD.plan, mean: envD.mean, rng: envD.rng,
        say: () => Promise.resolve(false),
        E: { S: envD.S, save: () => {}, reduced: true },
      });
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 30));
        const st = TeachLesson.T.state();
        if (st.kind === 'ear') {
          if (el.textContent.includes('没放出声音') || el.textContent.includes("What's")) { sawNosound = true; break; }
        }
        if (st.waiting) TeachLesson.T.tap('right!');
      }
      hD.stop();

      // 6e: 速度感（真实动画 fast=false，答对 ear 后 <= 900ms 到下一题）+ 双击防重 + 零表情符号
      const envE = await window.makeEnv('en', 'zh', { seed: 2 });
      envE.know.mark('en.hi', { skill: 'say', rung: 1, ok: true, help: 0 });
      envE.know.mark('en.whats_name', { skill: 'say', rung: 1, ok: true, help: 0 });
      envE.know.mark('en.nice_meet', { skill: 'say', rung: 1, ok: true, help: 0 });
      TeachLesson.T.fast(false);
      TeachLesson.T.hear((exp, st) => window.goodLineFor(envE.course, envE.S.teach.own, exp, st));
      const hE = TeachLesson.start({
        run: envE.plan.run({ kind: 'fix', ids: ['en.whats_name'] }, { mute: true }),
        el, course: envE.course, know: envE.know, plan: envE.plan, mean: envE.mean, rng: envE.rng,
        say: () => Promise.resolve(true),
        E: { S: envE.S, save: () => {}, reduced: false },
      });
      let earLatency = -1, emojiFound = '';
      for (let i = 0; i < 120; i++) {
        await new Promise(r => setTimeout(r, 25));
        const st = TeachLesson.T.state();
        const em = /[\p{Extended_Pictographic}]/u.exec(el.textContent || '');
        if (em) emojiFound = em[0];
        if (st.kind === 'ear' && st.waiting === 'pick') {
          const no0 = st.step.no;
          const t0 = performance.now();
          // 连续点两下（防连点）
          TeachLesson.T.tap('right!');
          TeachLesson.T.tap('right!');
          while (performance.now() - t0 < 2000) {
            await new Promise(r => setTimeout(r, 15));
            const st2 = TeachLesson.T.state();
            if (!st2.step || st2.step.no !== no0) { earLatency = Math.round(performance.now() - t0); break; }
          }
          break;
        }
        if (st.waiting) TeachLesson.T.tap('right!');
      }
      const logDup = TeachLesson.T.log.filter((x, i, a) => a.findIndex(y => y.no === x.no) !== i).length;
      hE.stop();

      // 6f: needs 问名字（支持中文/重音）、问国家、问西语男女形 + 听辨 pair + 第一天录音读写删
      const envF = await window.makeEnv('es', 'zh', { seed: 6, noName: true, noCountry: true, noForm: true });
      TeachLesson.T.fast(true);
      const rF = await window.playRun(envF, { kind: 'lesson', lesson: '0.3', unit: 0, part: 'all', talk: 'es.0.3.talk', who: 'rosa', min: 8, also: [] });
      // 6g: 手机的识别引擎自己出错（自动再试过了还不行）→ 当场换成听的，不怪他，也不问「这里吵吗」
      const engRun = async (job, o) => {
        const env = await window.makeEnv('en', 'zh', { seed: 2 });
        if (job.kind === 'fix') env.know.mark('en.whats_name', { skill: 'say', rung: 1, ok: true, help: 0 });
        const out = { kinds: {}, blame: [], sawEng: false, sawPick: false, noisy: 0, hears: 0 };
        const r = await window.playRun(env, job, {
          // 「见」只听有没有出声：出了声照样算过；这里装成声音也没量到，才轮得到它说「不怪你」、给「接着来」
          hear: (exp, step) => { out.hears++; return { fail: 'engine', loud: !(step && step.kind === 'meet') }; }, ears: o.ears,
          E: { S: env.S, save: () => {}, reduced: true, engDown: () => !!o.down },
          onStep: st => {
            const txt = el.textContent;
            // 只认程序自己说的那几句（strings-lesson.js 的 soft / sorry）：课文里 Sorry? 的意思也是「没听清……」，不算
            if (/没听到声音|靠近一点再说|没听清，慢慢再来/.test(txt)) out.blame.push(st.kind + '：' + txt.slice(0, 80));
            if (txt.includes('不怪你')) { out.sawEng = true; out.kinds[st.kind] = 1; }
            if (txt.includes('点出这一句')) out.sawPick = true;
            if (st.kind === 'meet' && txt.includes('不怪你')) { const go = [...el.querySelectorAll('.te-dune button')].find(b => b.textContent.includes('接着来')); if (go) { out.go = (out.go || 0) + 1; go.click(); } }
            if (st.step && st.step.ask === 'noisy') out.noisy++;
          },
        });
        out.ended = !!r.ended; out.sum = r.ended && r.ended.sum && { n: r.ended.sum.n, right: r.ended.sum.right }; out.kinds = Object.keys(out.kinds);
        return out;
      };
      const eng1 = await engRun({ kind: 'lesson', lesson: '0.1', unit: 0, part: 'all', talk: 'en.0.1.talk', who: 'sam', min: 4, also: [] }, {});
      const eng2 = await engRun({ kind: 'fix', ids: ['en.whats_name'] }, { down: true, ears: () => ({ kind: 'self', sr: false }) });

      await TeachLesson.first.drop();
      const has0 = await TeachLesson.first.has();

      return {
        sawSelfView, sawSignCard, endA: !!endA,
        sawNomicWhere, endB: !!endB,
        levelOk: !!rC.ended && earCalls >= 2,
        sawNosound, eng1, eng2,
        earLatency, logDup, emojiFound,
        needsFormOk: !!rF.ended && envF.S.teach.own.form !== undefined,
        firstHas0: has0,
      };
    });

    check(envEdgeRes.endA && envEdgeRes.sawSelfView && envEdgeRes.sawSignCard, '无识别自听模式（听听自己 + 收尾登录卡）正常', JSON.stringify(envEdgeRes));
    check(envEdgeRes.endB && envEdgeRes.sawNomicWhere, '话筒被拒平滑改点选，收尾提示在哪里打开麦克风', JSON.stringify(envEdgeRes));
    check(envEdgeRes.levelOk, '识别模型下载中（level）自动切回正常打分（sr）', JSON.stringify(envEdgeRes));
    const g1 = envEdgeRes.eng1, g2 = envEdgeRes.eng2;
    check(g1.ended && g1.sawEng && g1.sawPick && g1.go >= 1 && ['meet', 'say', 'talk'].every(k => g1.kinds.includes(k)) && !g1.blame.length && !g1.noisy,
      '识别引擎自己出错：「见」「说」「对话」都写不怪他、换成听的走完一节，不说没听清、不问这里吵不吵', JSON.stringify(g1));
    check(g2.ended && g2.sawPick && !g2.hears && !g2.blame.length, '引擎还在歇着：说的题直接是听的，不再开话筒', JSON.stringify(g2));
    check(envEdgeRes.sawNosound, '没放出声音时亮出字与提示，绝不卡死', JSON.stringify(envEdgeRes));
    check(envEdgeRes.earLatency >= 850 && envEdgeRes.earLatency <= 1700 && envEdgeRes.logDup === 0 && !envEdgeRes.emojiFound,
      '速度感：点对以后停一拍（0.9 秒）再走，也别拖（ear 实测 ' + envEdgeRes.earLatency + 'ms）、双击防重、零表情符号装饰',
      JSON.stringify(envEdgeRes));
    check(envEdgeRes.needsFormOk && envEdgeRes.firstHas0 === false, '西语分男女形询问与第一天录音接口正常', JSON.stringify(envEdgeRes));
    // 拼完以后「不看字说一遍」：风筝上的字真的藏起来了（2026-12-18 复查：拼的时候整句点亮过的墨没清掉，整句又亮出来，
    // 却照「凭记忆说的」记分）。开口那一刻数一数风筝上的字：藏着的格子（.gp）一个都没亮（.in）
    const blind = await page.evaluate(async () => {
      const out = [];
      for (const [lang, ml] of [['en', 'zh'], ['es', 'en'], ['ja', 'zh'], ['zh', 'en']]) {
        const env = await window.makeEnv(lang, ml, { seed: 11 });
        for (const l of env.course.lessons.slice(0, 3)) {
          env.dayRef.day += 2;
          const job = { kind: 'lesson', lesson: l.id, unit: l.z, part: 'all', talk: l.talk, who: l.who || env.course.get(l.talk).who, min: 8, also: [] };
          await window.playRun(env, job, {
            hear: (expected, step) => {
              if (step && step.kind === 'build' && step.speak) {
                const k = [...document.querySelectorAll('#stage .te-kite')].find(e => e.querySelector('.gp'));
                out.push({ l: lang + ' ' + l.id, gp: k ? k.querySelectorAll('.gp').length : 0, lit: k ? k.querySelectorAll('.gp.in').length : -1, txt: k ? k.innerText.replace(/\s+/g, ' ').slice(0, 60) : '' });
              }
              return window.goodLineFor(env.course, env.S.teach.own, expected, step);
            },
          });
        }
      }
      return out;
    });
    check(blind.length >= 4 && blind.every(b => b.gp > 0 && b.lit === 0), '拼完以后「不看字说一遍」：开口时风筝上的字都藏着（' + blind.length + ' 次）', JSON.stringify(blind.filter(b => !(b.gp > 0 && b.lit === 0)).slice(0, 4).concat(blind.length < 4 ? [{ n: blind.length }] : [])));
    // 每个岛民台上都有图，而且是他自己的长相：编号不是长相（kid = 小露西，长相 kidF；lily 的长相是 studentF），也没有找不到的图
    const faces = await page.evaluate(async () => {
      const C = await TeachCourse.load('en'), bad = []; let n = 0;
      for (const u of C.units) for (const [who, c] of Object.entries(u.cast)) {
        const box = document.createElement('div'); box.style.cssText = 'position:fixed;inset:0'; document.body.append(box);
        const st = TeachStage.create(box, { look: w => (w === who ? c.look : '') }); st.person(who, 'idle', { side: 'front' }); n++;
        let img = null; for (let i = 0; i < 100 && !(img && img.naturalWidth); i++) { await new Promise(r => setTimeout(r, 50)); img = box.querySelector('.ts-pimg'); }
        const src = (img && img.getAttribute('src')) || '', m = /assets\/teach\/people\/([a-z]+)-/.exec(src), art = m ? (Object.values(C.units).map(x => x.cast[m[1]]).find(Boolean) || {}).look : (/people2d\/(\w+)\.webp/.exec(src) || [])[1];
        if (!(img && img.naturalWidth) || art !== c.look || !st.mouthPoint(who)) bad.push(who + '（' + c.look + '）：' + src);
        st.destroy(); box.remove();
      }
      return { n, bad };
    });
    check(faces.n > 20 && !faces.bad.length, '台上每个岛民都有图，是他自己的长相（' + faces.n + ' 个人）', faces.bad.join('; '));
    check(pageErrs.length === 0, '全程零浏览器报错', pageErrs.join('; '));

    console.log('\n汇总：通过 ' + passed + ' 项，失败 ' + fails + ' 项');
  } finally {
    await browser.close();
    srv.close();
  }
  process.exit(fails ? 1 : 0);
}
if (require.main === module) lessonTest();
else module.exports = lessonTest;
