// 一段对话里不止一个人说话（电话那头的肯恩、走过来的教练）：念哪一句，台上站的、念的声音就是说那句的人：node tests/teach-speaker.test.js [--only=en,ja] [--talk=11.5.talk]
// 2026-12-25：以前整段都是主角站在台上，四门课一百来段别人的话安在了主角身上。teach-cast 只查「每个人有没有自己的图」，查不到这个。
// 真页面里把这些对话一段段走完（不出声、不用话筒，计时器快八倍）：说下来（talk）那一步和开头先听一遍（goal）那一步都查
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', svg: 'image/svg+xml', woff2: 'font/woff2' };
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3).split(',').filter(Boolean);
const LANGS = arg('only').length ? arg('only') : ['en', 'zh', 'es', 'ja'], ONE = arg('talk');
let fails = 0; const check = (ok, what, x) => { console.log((ok ? '✓ ' : '✗ ') + what + (!ok && x !== undefined ? '\n    ' + JSON.stringify(x).slice(0, 900) : '')); if (!ok) fails++; };

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  for (const c of LANGS) {
    const ctx = await br.newContext({ viewport: { width: 402, height: 874 }, locale: 'en-US', reducedMotion: 'reduce' }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(120000);
    await p.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / 8, ...a); });
    await p.goto(base + '/tools/perf/blank.html'); await p.evaluate(c => localStorage.setItem('echo-course', c), c);
    await p.goto(base + '/index.html?teach=1&edition=sales&gfx=2d&cloud=' + encodeURIComponent('http://127.0.0.1:9'));
    await p.waitForFunction(() => window.EchoTeach && window.TeachLesson && TeachLesson.T && EchoTeach.S && EchoTeach.S.teach);
    const talks = await p.evaluate(async c => {
      const T = EchoTeach.S.teach; T.step = 'done'; T.who = 'adult'; T.own = Object.assign(T.own || {}, { name: 'Leo' }); document.querySelectorAll('#teach-start').forEach(e => e.remove()); await EchoTeach.ready();
      const D = TEACH_DATA[c], P = EchoTeach.plan, line = window.__line = {}, all = t => Object.values(t.nodes).flatMap(n => (n.say || []).concat(n.react || []));
      window.__look = w => (D.units.map(u => u.cast && u.cast[w]).find(Boolean) || {}).look;
      Object.entries(D.talks).forEach(([id, t]) => all(t).forEach(s => { line[id + '.' + s.id] = s.who || t.who; }));
      // 只排这一步：talk 点着答（不用话筒），goal 照着念一遍
      P.run = () => { const id = window.__talk, t = D.talks[id], nodes = Object.keys(t.nodes); let k = 0; return { next: () => { if (k++) { window.__over = true; return null; } return window.__kind === 'goal' ? { kind: 'goal', talk: id, nodes, ids: [], by: 'tap' } : { kind: 'talk', talk: id, who: t.who, nodes, way: EchoTeach.course.paths(id, nodes)[0] || nodes, ids: [], by: 'tap', skill: 'read', rung: 4, help: 2, secs: 9 }; }, done: () => null, info: () => ({ q: [], kinds: [] }), sum: () => ({}), mode: () => null, stop: () => null }; };
      const raf = () => new Promise(r => requestAnimationFrame(r));
      EchoTeach.say = async (x, o) => {
        const id = typeof x === 'string' ? x : x && x.id; for (let i = 0; i < 3; i++) await raf();
        if (line[id]) window.__rec.push({ id, who: line[id], voice: (o && o.who) || (x && x.who) || '', on: [...document.querySelectorAll('#teach .ts-actor.on .ts-pimg')].map(i => (i.dataset.url || i.getAttribute('src') || '').split('/').pop().split('-')[0]).map(s => (TeachStage.META[s] || {}).model || s).join(), want: window.__look(line[id]) });
        return true;
      };
      return Object.entries(D.talks).filter(([, t]) => all(t).some(s => s.who && s.who !== t.who)).map(([id]) => id);
    }, c);
    for (const kind of ['talk', 'goal']) {
      const bad = [], none = []; let n = 0, two = 0; const list = talks.filter(t => !ONE.length || ONE.some(o => t.endsWith('.' + o)));
      for (const id of list) {
        await p.evaluate(([id, kind]) => { Object.assign(window, { __rec: [], __over: false, __talk: id, __kind: kind }); const D = TEACH_DATA[EchoTeach.course.lang], t = D.talks[id], z = +id.split('.')[1], u = D.units.find(u => u.z === z); EchoTeach.open({ kind: 'lesson', lesson: t.lesson || u.lessons[u.lessons.length - 1].id, unit: z, part: 'all', talk: id, who: t.who, min: 5, also: [] }); }, [id, kind]);
        for (let i = 0; i < 600; i++) { await p.waitForTimeout(60); if (await p.evaluate(kind => { const s = TeachLesson.T.state() || {}; if (kind === 'talk' && s.kind === 'talk' && s.waiting) TeachLesson.T.tap('right!'); return window.__over; }, kind)) break; }
        const r = await p.evaluate(() => { const r = window.__rec; try { TeachLesson.stop(); } catch (e) { /* 已经停了 */ } return { r, over: window.__over }; }); await p.waitForTimeout(100);
        n += r.r.length; if (new Set(r.r.map(q => q.who)).size > 1) two++; if (!r.over || !r.r.length) none.push(id); r.r.forEach(q => { if (q.voice !== q.who || q.on !== q.want) bad.push(q); });
      }
      check(list.length > (ONE.length ? 0 : 15) && !bad.length && !none.length && !errs.length, c + '：' + (kind === 'talk' ? '说下来' : '开头先听一遍') + '，' + list.length + ' 段不止一个人的对话（' + n + ' 句，这一趟走到两个人以上的 ' + two + ' 段），台上站的、念的声音都是说那句的人', { bad: bad.slice(0, 6), none, errs });
    }
    await ctx.close();
  }
  await br.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('✗ 测试自己出错', e); process.exit(1); });
