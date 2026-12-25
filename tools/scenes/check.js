// 检查 9：每件情景 × 学完哪课——三个目标的话用学过的词说得出来，价钱、时间、日子都在学过的数以内。
//   node tools/scenes/check.js            英语课、中文课各查一遍（三组数全部换一遍）
//   node tools/scenes/check.js --words    另外列出「有用的话」和长的那三件的开场白里还没学过的词（带着意思显示，不算错）
// 词从课程的源文件里数（tools/teach/lang/<语言>，和课文同一份）：句子的每一块、块里的同类词、岛民和学的人都会用的小词、各岛自己的词。
// 只看词学没学过；句子顺不顺、AI 会不会照着演，这里查不出来，要人看、要试说（trial.js）。
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const Z = require(path.join(ROOT, 'tools', 'teach', 'lib', 'src.js')), T = require(path.join(ROOT, 'talk-scenes.js'));
const P = Z.plan(), LANGS = ['en', 'zh'];
const lesson = a => Math.floor(a / 5) + '.' + (a % 5 + 1), LAST = Math.max(...Object.values(P.at));

// 每个词最早在哪一课学的。英语拆成一个个词（岛名、国名不拆：不然 New Zealand 会让 new 从第 0 岛就算学过）；中文整块记，查的时候再切
function lexicon(lang) {
  const X = Z.source(lang), M = new Map();
  const put = (w, at) => { if (w && (!M.has(w) || M.get(w) > at)) M.set(w, at); };
  const add = (t, at) => {
    const raw = Z.bare(String(t).replace(Z.SLOT, ' ')); if (!raw) return;
    if (lang === 'zh') { raw.split(' ').forEach(w => put(w, at)); return; }
    const big = raw.split(' ').filter(w => /^[A-Z][a-z]/.test(w)).length > 1; put(raw.toLowerCase(), at);
    if (!big) raw.toLowerCase().split(/[\s—-]+/).forEach(w => put(w, at));
  };
  const ways = x => [x].concat(Object.values(x.alt && !Array.isArray(x.alt) ? x.alt : {}));
  [X.items, X.lines].forEach(L => Object.values(L).forEach(i => ways(i).forEach(w => (w.p || []).forEach(p => add(p[0], X.at(i))))));
  Object.values(X.glue).forEach(g => { if (g.only !== 'islander') Z.glueForms(g).forEach(v => add(v[0], P.at[g.from] || 0)); });
  Object.values(X.ownId).forEach(o => { if (!o.o.no) Z.forms(o.o, lang).forEach(v => add(v[0], o.at)); });
  return M;
}
const LEX = {}; LANGS.forEach(l => { LEX[l] = lexicon(l); });

// 一句话里到 at 这一课还没学过的词
function untaught(lang, text, at) {
  const M = LEX[lang], known = w => M.has(w) && M.get(w) <= at;
  if (lang === 'en') return String(text).toLowerCase().split(/[\s.,!?;:…—-]+/).filter(w => w && w !== '@' && !known(w));
  const out = [];
  for (const run of String(text).split(/[，。！？、；：…\s@“”（）]+/).filter(Boolean)) {   // 切成学过的块，没学过的字越少越好、块越少越好
    const n = run.length, b = Array(n + 1).fill(null); b[0] = { c: 0, w: [] };
    for (let i = 0; i < n; i++) if (b[i]) for (let j = i + 1; j <= n; j++) {
      const w = run.slice(i, j), ok = known(w), c = b[i].c + (ok ? 1 : j === i + 1 ? 1000 : Infinity);
      if (c < Infinity && (!b[j] || b[j].c > c)) b[j] = { c, w: ok ? b[i].w : b[i].w.concat(w) };
    }
    out.push(...b[n].w);
  }
  return out;
}

// 一件情景的一句，三组数全填一遍（昵称、岛名、对面的名字不算词）
function fills(s, o, lang) {
  const ks = [...new Set([...o[lang].matchAll(/\{(\w+)\}/g)].map(m => m[1]))].filter(k => k !== 'me'); let L = [{}];
  ks.forEach(k => { L = L.flatMap(p => s.vals[k].map((v, i) => Object.assign({}, p, { [k]: i }))); });
  return L.map(p => o[lang].replace(/\{(\w+)\}/g, (m, k) => (k === 'me' ? '@' : s.vals[k][p[k]][lang])));
}
const names = (s, lang, t) => [s.who.en, s.who.zh].concat(lang === 'en' ? s.who.en.split(' ').slice(-1) : s.who.zh.slice(-1)).reduce((x, n) => x.split(n).join('@'), t);

// 数学到哪：词认识不等于数学过（two、hundred 都学过，200 要到 9.1 才教；nine、ten 学过，九点十分要到 6.1）
const NUMS = [['1.2', 10], ['1.5', 20], ['2.2', 100], ['9.1', 999]], TIME = '6.1', DATE = '7.1';
function numFrom(v) {                       // 这个数最早在哪一课之后能用；不是数给 null
  if (/^\d+:\d\d$/.test(v.n || '')) return TIME;
  if (/月.+号$/.test(v.zh)) return DATE;
  if (/^\d+$/.test(v.n || '')) return (NUMS.find(x => +v.n <= x[1]) || ['99.1'])[0];
  return null;
}

function run() {
  const bad = [], soft = [], rows = [];
  for (const s of T.list) {
    const at = P.at[s.after], row = { id: s.id, after: s.after, first: {} };
    for (const l of LANGS) {
      // 必须学过的：三个目标的示范句和先问的那句；短的那 15 件，对面的开场白也要听得懂
      const must = s.goals.flatMap((g, i) => [['第 ' + (i + 1) + ' 件', g.say]].concat(g.ask ? [['第 ' + (i + 1) + ' 件先问', g.ask]] : []));
      const open = [['开场白', s.open]], use = s.use.map((u, i) => ['有用的话 ' + (i + 1), u]); (s.lv < 3 ? must : soft).push(...(s.lv < 3 ? open : []));
      const look = (L, to, A) => L.forEach(([w, o]) => { const m = new Set(); fills(s, o, l).forEach(t => untaught(l, names(s, l, t), A).forEach(x => m.add(x + (LEX[l].has(x) ? '（' + lesson(LEX[l].get(x)) + ' 才学）' : '')))); if (m.size) to.push(s.id + ' · ' + s.after + ' · ' + (l === 'en' ? '英语' : '中文') + ' · ' + w + '「' + o[l] + '」：' + [...m].join('、')); });
      look(must, bad, at); look(use.concat(s.lv < 3 ? [] : open), soft, at);
      let a = 0; for (; a <= LAST; a++) { const x = []; look(must, x, a); if (!x.length) break; } row.first[l] = a > LAST ? '学不到' : lesson(a);
      // 数：岛民会说到的每一个数、时间、日子都要学过（价钱不能超出学过的数）
      for (const k in s.vals) s.vals[k].forEach(v => { if (!v.n && !/^星期|月.+号$|天$/.test(v.zh)) return; const x = untaught(l, v[l], at); if (x.length) bad.push(s.id + ' · ' + s.after + ' · ' + l + ' · {' + k + '}「' + v[l] + '」：' + x.join('、')); const f = numFrom(v); if (f && !(P.at[f] <= at)) bad.push(s.id + ' · ' + s.after + ' · {' + k + '}「' + v.zh + '」：这种数 ' + f + ' 才教'); });
    }
    rows.push(row);
  }
  return { bad, soft, rows };
}

module.exports = { run, untaught, numFrom, fills, LEX, lesson, P };

if (require.main === module) {
  const { bad, soft, rows } = run();
  console.log('学完哪课（写的）/ 英语、中文最早哪一课就够'); rows.forEach(r => console.log('  ' + r.id.padEnd(20) + r.after.padEnd(6) + r.first.en.padEnd(6) + r.first.zh));
  if (process.argv.includes('--words')) { console.log('\n还没学过、带着意思显示的（不算错）：'); soft.forEach(x => console.log('  ' + x)); }
  if (bad.length) { console.error('\n✗ ' + bad.length + ' 处用了还没学过的词或者数：\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('\n✓ ' + rows.length + ' 件 × 英语、中文：目标的话都用学过的词说得出来，数都学过；有用的话里没学过的 ' + soft.length + ' 处（--words 看）');
}
