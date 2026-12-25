// 量试炼的题库够不够准：node tools/teach/trial-check.js [en] [--list A|B|all] [--write]
//   用 tests/legend-answers.<语言>.js 里写好的回答，每句两遍：照样、和识别常给的样子（全小写、没标点）。都要过整个引擎的判断，不挑
//   该亮的 ≥ 90 %、不该亮的亮了 ≤ 2 %，两遍都过才算；背稿在 tests/legend-trial.test.js 里整场整场地试
//   --write：够准才把 ok 写成 true，旁边存这份题库、引擎、回答的校验 sum；三个文件动了一个字就对不上，测试会叫你重新量。结果写进 tests/legend-answers.<语言>.json
const fs = require('fs'), path = require('path'), crypto = require('crypto'), ROOT = path.join(__dirname, '..', '..') + '/';
const NEED = { right: .9, wrong: .02 };
const load = lang => { global.window = global.window || undefined; require(ROOT + 'lang.js'); const T = require(ROOT + 'teach/trial.js'); require(ROOT + 'teach/trial/' + lang + '.js'); return { T, bank: globalThis.ECHO_TRIAL[lang], A: require(ROOT + 'tests/legend-answers.' + lang + '.js') }; };
const bare = s => s.toLowerCase().replace(/[.,!?…¿¡;:]+/g, ' ').replace(/\s+/g, ' ').trim();
// 题库里去掉 ok 那一行再算，不然写进去自己就变了
function sum(lang) { const h = crypto.createHash('sha1'); for (const f of ['teach/trial/' + lang + '.js', 'teach/trial.js', 'tests/legend-answers.' + lang + '.js']) h.update(fs.readFileSync(ROOT + f, 'utf8').replace(/\r/g, '').replace(/\/\*OK\*\/[\s\S]*?\/\*KO\*\//, '')); return h.digest('hex').slice(0, 16); }
// 一句回答对着一问
async function one({ T, bank }, a, text) {
  const M = bank.mon.springlion, c = a.ctx, w = M.wrong.find(x => x.id === a.q), l = M.look.find(x => x.id === a.q); let q = l || M.q.concat(M.open).find(x => x.id === a.q) || M.favour.flatMap(f => f.steps.concat(f.twist).map(s => Object.assign({}, s, { part: 'fav' }))).find(x => x.id === a.q);
  const cls = { 'f.bag': 'colour.', 'f.bubble': 'colour.', 'f.lost': 'colour.', 'f.drink': 'drink.', 'f.food': 'food.' }[a.q.split('.').slice(0, 2).join('.')] || '', said = c.said && (/\./.test(c.said) ? c.said : cls + c.said), ctx = { bank, upTo: M.upTo, used: [], n: c.n, colour: c.colour, room: 3, facts: [], slot: q && q.slot, not: q && q.not ? [said] : null, line: q && q.say ? [].concat(q.say) : [] };
  if (/minus/.test(a.q)) ctx.n--; if (/plus/.test(a.q)) ctx.n++;
  if (w) { const b = (w.base && (M.q.find(x => x.id === w.base) || M.favour.flatMap(f => f.steps).find(x => x.id === w.base))) || {}; q = Object.assign({}, b, w, { part: 'wrong', val: w.cls, slot: null, short: (w.short || b.short || []).concat('no') }); ctx.not = [c.wrong]; ctx.slot = [c.said.replace('older-sister', 'sister')]; }
  if (!q) throw new Error('没有这一问 ' + a.q); ctx.part = q.part; return T.judge(q, [text], ctx);
}
async function measure(lang, half) {
  const L = load(lang), list = L.A.all().filter(a => !half || half === 'all' || a.half === half), out = { n: list.length, runs: {} };
  for (const [name, f] of [['照样', x => x], ['没标点', bare]]) { const r = { right: [0, 0], wrong: [0, 0], kind: {}, bad: [] }; for (const a of list) { const t = f(a.t), j = await one(L, a, t), lit = j.v === 'lit' || j.v === 'short', k = r.kind[a.kind] || (r.kind[a.kind] = [0, 0]), g = a.good ? r.right : r.wrong; sw = a.kind === 'swap'; k[1]++; if (lit) k[0]++; if (!sw) { g[1]++; if (lit) g[0]++; } if (lit !== a.good) r.bad.push([a.q, a.kind, a.half, t, j.v + (j.dump ? ' dump' : ''), j.ps.map(p => p.k[0] + ':' + p.c).join(' / ')]); } out.runs[name] = r; }
  out.right = Math.min(...Object.values(out.runs).map(r => r.right[0] / r.right[1])); out.wrong = Math.max(...Object.values(out.runs).map(r => r.wrong[0] / r.wrong[1])); out.ok = out.right >= NEED.right && out.wrong <= NEED.wrong; return out;
}
module.exports = { measure, sum, load, one, bare, NEED };
if (require.main === module) (async () => {
  const av = process.argv.slice(2), lang = av.find(x => /^[a-z]{2}$/.test(x)) || 'en', li = av.indexOf('--list'), pc = x => (x * 100).toFixed(1) + '%', rep = {};
  const halves = [...new Set(load(lang).A.all().map(a => a.half))].sort();
  for (const h of halves.concat('all')) { const m = await measure(lang, h); rep[h] = m; console.log(h === 'all' ? '合起来' : h + ' 半', m.n, '句｜该亮的亮了', pc(m.right), '｜不该亮的亮了', pc(m.wrong)); for (const n in m.runs) console.log('   ', n, Object.entries(m.runs[n].kind).map(([k, v]) => k + ' ' + v.join('/')).join('  ')); if (li >= 0 && av[li + 1] === h) for (const n in m.runs) m.runs[n].bad.forEach(b => console.log('   ' + n + ' ' + b.join('｜'))); }
  const f = ROOT + 'teach/trial/' + lang + '.js', ok = Object.values(rep).every(x => x.ok); console.log(ok ? '够准' : '不够准：ok 是假的，这门语言不开');
  if (av.includes('--write')) {
    const s = fs.readFileSync(f, 'utf8'), nl = /\r\n/.test(s) ? '\r\n' : '\n'; fs.writeFileSync(f, s.replace(/\/\*OK\*\/[\s\S]*?\/\*KO\*\//, `/*OK*/ ok: { 1: ${ok} }, sum: '${sum(lang)}', /*KO*/`));
    const J = ROOT + 'tests/legend-answers.' + lang + '.json', old = fs.existsSync(J) ? JSON.parse(fs.readFileSync(J, 'utf8')) : {}, r3 = x => Math.round(x * 1000) / 1000, now = { sum: sum(lang), need: NEED, ok }; for (const h in rep) now[h] = { n: rep[h].n, right: r3(rep[h].right), wrong: r3(rep[h].wrong), runs: Object.fromEntries(Object.entries(rep[h].runs).map(([k, r]) => [k, r.kind])) }; if (old.first) now.first = old.first; fs.writeFileSync(J, JSON.stringify(now, null, 1).replace(/\n/g, nl) + nl); console.log('写好了 ok =', ok, sum(lang)); }
  process.exit(ok ? 0 : 1);
})();
