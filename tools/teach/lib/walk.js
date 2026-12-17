// 把一节课真的排一遍（teach/plan.js），全答对，数每个新回声碰到几次、开口几次。合同 §4：5 次、3 次
'use strict';
const path = require('path'); const Z = require('./src.js'); const { pack } = require('./pack.js');
const from = f => require(path.join(Z.ROOT, 'teach', f));
const dice = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

// X 里到 z.i 为止的课；排五遍，返回 [{ id, n 最少碰到几次, sp 最少开口几次, bad 五遍里几遍不够 }]
function walk(X, z, i) {
  const C = from('course.js').wrap(pack(X, { units: X.zs.filter(q => q <= z) })), K = from('know.js'), P = from('plan.js'), id = z + '.' + i, les = C.lessons.find(l => l.id === id), want = P.FULL || [5, 3], out = {};
  for (const seed of [11, 22, 33, 44, 55]) {
    const S = { k: {}, done: {} }; C.lessons.forEach(l => { if (l.i < les.i) { l.items.forEach(q => { S.k[q] = [3, 98, 5, 0, 2, 2, 3, 2, 0, 1, 0, 0]; }); S.done[l.id] = { a: 1, b: 1 }; } });
    const R = P.create({ course: C, know: K.create(() => S, { day: () => 100 }), rng: dice(seed) }).run({ kind: 'lesson', lesson: id, part: 'all', unit: z, talk: les.talk });
    let s, n = 0; while ((s = R.next())) { if (++n > 300) throw new Error('the lesson never ends'); if (s.kind === 'ask') R.noisy(false); else R.done(s, { ok: true, band: 'clear' }); }
    const c = R.sum().counts; les.items.forEach(q => { const [a, b] = c[q] || [0, 0], o = out[q] = out[q] || { id: q, n: 99, sp: 99, bad: 0 }; o.n = Math.min(o.n, a); o.sp = Math.min(o.sp, b); if (a < want[0] || b < want[1]) o.bad++; });
  }
  return Object.values(out);
}
module.exports = { walk };
