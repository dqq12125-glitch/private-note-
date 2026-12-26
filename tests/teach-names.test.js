// 介绍别人、说别人名字的句子：空格里放课里认识的人，不放学的人自己的；念的那句有录音；报自己名字的还是自己的
// node tests/teach-names.test.js
'use strict';
const L = require('../tools/ui-audit/lib'), fs = require('fs'), path = require('path');
let fails = 0; const check = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + JSON.stringify(x).slice(0, 1200))); if (!c) fails++; return !!c; };
(async () => {
  const srv = await L.serve(null), b = await L.IL.launch('chromium');
  await Promise.all([['en', 'zh'], ['es', 'en'], ['ja', 'zh'], ['zh', 'en']].map(async ([course, ui]) => {
    const p = await (await b.newContext({ viewport: { width: 402, height: 874 }, permissions: ['microphone'] })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(srv.base + '/tools/perf/blank.html'); await p.evaluate(([c, u]) => { localStorage.setItem('echo-course', c); localStorage.setItem('echo-island-lang', u); }, [course, ui]);
    await p.goto(srv.base + '/index.html?teach=1&edition=sales&gfx=2d&cloud=http%3A%2F%2F127.0.0.1%3A9'); await p.waitForFunction(() => window.EchoTeach && window.TeachLesson && EchoTeach.S && EchoTeach.S.teach);
    const r = await p.evaluate(async () => {
      const T = EchoTeach.S.teach; T.step = 'done'; T.who = 'adult'; T.own = Object.assign(T.own || {}, { name: 'Zork' }); document.querySelectorAll('#teach-start').forEach(e => e.remove()); await EchoTeach.ready();
      const x = await new Promise(ok => { Object.keys(TeachSteps).forEach(k => { const f = TeachSteps[k]; if (typeof f === 'function') TeachSteps[k] = function (c, s) { if (c && c.textOf) ok(c); return f.apply(this, arguments); }; }); EchoTeach.open('0.1'); setTimeout(() => ok(null), 20000); });
      if (!x) return null; const C = EchoTeach.course, text = k => (k && k.parts ? k.parts.map(q => q.t).join('') : k.t);
      return C.order.filter(id => /\{NAME/.test((C.get(id) || {}).t || '')).map(id => ({ id, own: !C.others(id), t: x.textOf(id), seg: x.segOf(id).seg.join(C.lang === 'zh' || C.lang === 'ja' ? '' : ' '), kite: x.kiteData(id, { fillOwn: true }).t, parts: text(x.kiteData(id, { fillOwn: true })), m: x.meanOf(id), ex: (C.get(C.get(id).ex) || {}).t }));
    });
    if (!check(!!r && r.length >= 4, course + '：带名字的句子都找到了', r && r.length)) return;
    const o = r.filter(q => !q.own), mine = r.filter(q => q.own), all = q => [q.t, q.seg, q.kite, q.parts, q.m].join('|');
    check(o.every(q => !/Zork|[{}]|___/.test(all(q)) && q.ex.replace(/\s/g, '').includes(q.t.replace(/\s/g, '').replace(/[.。]$/, ''))), course + '：说别人的 ' + o.length + ' 句，放的是课里那个人', o.filter(q => /Zork|[{}]/.test(all(q)) || /___/.test(q.m) || !q.ex.replace(/\s/g, '').includes(q.t.replace(/\s/g, '').replace(/[.。]$/, ''))));
    check(mine.length > 0 && mine.every(q => /Zork/.test(q.t) && /Zork/.test(q.parts)), course + '：报自己名字的 ' + mine.length + ' 句还是自己的', mine);
    if (course === 'ja') { const rm = await p.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0'; document.body.appendChild(d); const K = TeachKite.mount(d, { lang: 'ja', mean: 'zh' }), k = K.kite({ parts: [{ t: 'こちら', r: 'こちら' }, { t: 'は', r: 'は' }, { t: '学校', r: 'がっこう' }, { t: 'へ', r: 'へ' }, { t: '歯', r: 'は' }] }); d.appendChild(k.el || k); return [...d.querySelectorAll('.rm')].map(e => e.textContent.trim()).join(' '); }); check(rm === 'kochira wa gakkou e ha', 'ja：单独的「は」「へ」注 wa、e；「歯」还是 ha', rm); }
    if (process.env.V) console.log(o.map(q => '   ' + q.t + '  ｜  ' + q.m).join('\n'));
    check(!errs.length, course + '：没有报错', errs);
  }));
  await b.close(); console.log(fails ? '\n' + fails + ' 条没过' : '\n全部通过'); process.exit(fails ? 1 : 0);
})();
