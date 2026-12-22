// 对战和大世界里亮出来的每一题，字和意思对得上（tools/teach/mean-check.js 的快查；合同 tools/teach/TEACH.md §11、§12）：node tests/teach-mean.test.js [--only=en,ja]
//   1 四门课各查两种界面语言、几种学的人：意思是这句自己的、标着对的真的对、错的选项没有一个也对、不空着、不剩空格、记分念的都是这一句
//   2 查的东西真的查得出来：把 2026-12-22 那个毛病（问句登记到拿来答的回声名下）放回去，要报错；把「该答再说一遍的也拿来单独问」放回去，也要报错
// 全查（每门课每种界面语言，约一分钟）：node tools/teach/mean-check.js en
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const M = require('../tools/teach/mean-check.js'), ROOT = path.join(__dirname, '..');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
let fails = 0; const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + JSON.stringify(x).slice(0, 900))); if (!c) fails++; };
const show = r => Object.keys(r.ex).filter(c => !M.NOTE.has(c)).map(c => [c, r.by[c], r.ex[c].slice(0, 2)]);
M.LANGS.filter(l => !ONLY.length || ONLY.includes(l)).forEach(lang => {
  const r = M.run(lang, { quick: true }), soft = Object.keys(r.ex).filter(c => M.NOTE.has(c)).map(c => [c, r.by[c], r.ex[c][0]]);
  ok(r.tasks > 300 && !r.wrong, `${lang}（${Object.keys(r.uis).join('、')}）：${r.tasks} 题，字和意思都对得上，对的只有一个（${r.secs} 秒）`, show(r));
  ok(!r.notes, `${lang}：错的选项里没有对的那句的一截、同一类的、「再说一遍」这种`, soft);
  ok(!r.course.some(x => ['none', 'english', 'slot'].includes(x.code)), `${lang}：课里每一条都有这种语言的意思，没有对不上的空格`, r.course.filter(x => ['none', 'english', 'slot'].includes(x.code)).slice(0, 4));
});
if (!ONLY.length) {
  const src = fs.readFileSync(path.join(ROOT, 'teach', 'bridge.js'), 'utf8'), good = 'keep(q, Q.id, Q.uses, Q.f);', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mean-'));
  try {
    fs.writeFileSync(path.join(dir, 'bridge.js'), src.replace(good, 'byText.delete(q); keep(q, a.you, uses, af);'));
    const r = M.run('en', { quick: true, ui: 'zh', code: dir });
    ok(src.includes(good) && r.wrong > 0 && (r.by.mean || r.by.swap) > 0 && r.by.credit > 0, `放回那个毛病：查得出来（${r.tasks} 题里 ${r.wrong} 题）`, r.by);
    const cut = 'const c = C(); if (lost(n)) return false;'; const two = path.join(dir, 'two'); fs.mkdirSync(two); fs.writeFileSync(path.join(two, 'bridge.js'), src.replace(cut, 'const c = C(); if (lost(n)) return true;'));
    const r2 = M.run('zh', { quick: true, ui: 'en', code: two }); ok(src.includes(cut) && r2.by.ask > 0, `「你叫……」答「再说一遍」放回去：查得出来（${r2.tasks} 题里 ${r2.wrong} 题）`, r2.by);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
console.log(fails ? '\n✗ ' + fails + ' 处没过' : '\n全部通过'); process.exit(fails ? 1 : 0);
