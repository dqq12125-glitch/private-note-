// 给作者的单子：check.js en 0.1 --plan 这一节照计划要写什么；check.js en 0 --mean pt --todo 还缺哪些意思（直接贴进文件）
'use strict';
const Z = require('./src.js');

const wish = (P, c, lang) => { const w = P.S.wants[c + '@' + lang] || P.S.wants[c]; return w ? `  wish "${w}"` : ''; };
const beat = b => `    ${b.by}: ${b.info}${b.twist ? '  (surprise)' : ''}  [${b.uses.join(' ')}]`;
const card = c => typeof c === 'string' ? c : JSON.stringify(c);

function lesson(lang, z, i) {
  const P = Z.plan(), u = P.S.units[z], l = u.lessons[i - 1], f = (l.fit || {})[lang] || {}, o = [], who = k => `${k} (${(u.cast[k] || {}).name || k}, ${(u.cast[k] || {}).is || ''})`;
  o.push(`\n===== ${l.id}  ${l.title.en}: ${l.can.en}`, `with ${who(l.who)}`, 'echoes, in this order (first three = the short lesson):');
  l.concepts.forEach((c, k) => o.push(`  ${k + 1}. ${c.id}  ${c.kind}${c.slots ? ' {' + c.slots.join('} {') + '}' : ''}${c.local ? '  local: may be changed' : ''}${c.num ? '  numbers ' + c.num : ''}${c.parts ? '  ' + c.parts.join(' ') : ''}${c.say ? '  says ' + c.say + ' of them' : ''}  — ${c.g}${wish(P, c.id, lang)}`));
  if (f.note) o.push(`for ${lang}: ${f.note}`); if (f.same) o.push(`same sentence as an older one (no new echo): ${JSON.stringify(f.same)}`); if (f.replace) o.push(`say it another way in ${lang}: ${f.replace.join(' ')}`); if (f.fill) o.push(`free places: ${f.fill.join('; ')}`);
  if (l.back && l.back.length) o.push(`bring back: ${l.back.join(' ')}`); if (l.ages) o.push(`adults: ${l.ages.adult}`, `children: ${l.ages.child}`);
  const lk = f.look || l.look; o.push(`look: ${lk.on} ${lk.does}`, `swap: ${l.swap.on} with ${l.swap.with.map(card).join(', ')}`, 'new sentences:'); l.fresh.forEach(x => o.push(`    ${x.info}  [${x.uses.join(' ')}]`));
  o.push(`talk "${lang}.${l.id}.talk":`); l.talk.forEach(b => o.push(beat(b)));
  if (l.hear) { o.push('hear (above the level, only heard):'); l.hear.forEach(h => o.push(`    ${h.info}  reply [${h.reply.join(' ')}]`)); }
  const e = l.errand; o.push(`go and use it "${lang}.${l.id}.use", with ${who(e.who)}: ${e.need}`, `    the learner has to say [${e.say.join(' ')}]; then: ${e.change.info || e.change.thing}`); if (e.pick) o.push(`    "pick", three cards: ${e.pick.info}, e.g. ${e.pick.of.map(card).join(' ')}`); if (e.next) o.push(`    "openq": ${e.next.who} ${e.next.info}`);
  return o.join('\n');
}
function plan(lang, z, i) {
  const P = Z.plan(), u = P.S.units[z], o = [`island ${z}, ${u.title.en}: ${u.can.en}`], at = z * 5; if (i) return o[0] + lesson(lang, z, i);
  u.lessons.forEach((l, k) => o.push(lesson(lang, z, k + 1)));
  o.push(`\n===== island talk "${lang}.${z}.big", with ${u.big.who}: ${u.big.info}`); u.big.beats.forEach(b => o.push(beat(b))); o.push(`\n===== another day "${lang}.${z}.again"`); u.again.forEach(a => o.push(`    asked [${a.cue.join(' ')}], the learner: ${a.info}  [${a.uses.join(' ')}]`));
  const small = P.S.small.filter(x => P.at[x.from] >= at && P.at[x.from] < at + 5); if (small.length) o.push(`\nsmall words from here on: ${small.map(x => `${x.id} (${x.from}: ${x.g})`).join('; ')}`);
  o.push('\nown.json has to have:'); Object.entries(Z.needOwn(z)).forEach(([c, L]) => o.push(`  ${c}: ${L.join(' ')}`)); return o.join('\n');
}
// 缺的意思：一个文件一段 JSON，值是英语底稿，改成这门语言
function todo(lang, zs, m, opt) {
  const X = Z.source(lang, opt), M = Z.mean(m, lang, opt), P = Z.plan(), o = [], put = (f, e) => { if (Object.keys(e).length) o.push(`\n// tools/teach/mean/${m}/${f}  (${Object.keys(e).length})`, JSON.stringify(e, null, 1)); };
  zs.filter(z => X.units[z]).forEach(z => { const need = Z.needMean(X, z), F = M.units[z] || {}, e = {}; Object.entries(need).forEach(([id, n]) => { if (!F[id] && !n.like) e[id] = [n.t, n.g, n.note].filter(Boolean).join('  |  '); }); put(`${lang}/u${Z.pad2(z)}.json`, e); });
  const g = {}; Object.entries(X.glue).forEach(([id, x]) => { if (!(M.glue || {})[id]) g[id] = `${x.t}  |  ${x.g}`; }); put(lang + '/glue.json', g);
  const s = {}; zs.forEach(z => { const u = P.S.units[z], t = (k, v) => { if (!(M.spine || {})[k] && !(v && v[m])) s[k] = v.en; }; t('title.' + z, u.title); t('can.' + z, u.can); u.lessons.forEach(l => { t('title.' + l.id, l.title); t('can.' + l.id, l.can); l.concepts.forEach(c => [c.id, c.id + '@' + lang].forEach(w => { if (P.S.wants[w] && !(M.spine || {})['want.' + w]) s['want.' + w] = P.S.wants[w]; })); }); }); if (m !== 'en') put('spine.json', s);
  const w = {}; Object.entries(Z.needOwn(Math.max(...zs))).forEach(([c, L]) => { if (c !== 'n') L.forEach(id => { if (!(M.own || {})[id]) w[id] = c === 'who' ? P.S.units.map(u => (u.cast[id.slice(4)] || {}).name).find(Boolean) : P.S.isles[id] || (P.C[id] ? P.C[id].c.g : id.slice(c.length + 1)); }); }); put('own.json', w);
  return o.length ? o.join('\n') : `nothing is missing in ${m}`;
}
module.exports = { plan, todo };
