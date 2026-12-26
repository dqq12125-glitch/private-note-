// 把教学内容打成页面能用的样子：teach/data/<语言>.js（一门课）、teach/data/mean-<语言>-<意思>.js（这门课的一种意思）
// 运行：node tools/teach/build.js              全部语言        node tools/teach/build.js en        只打英语
//       --check  不写，只看和 tools/teach/lang、mean 里的是不是对得上（测试用，退出码 1 = 该重打）
//       --src <文件夹> --out <文件夹>  源文件、出来的放在别处        --only-mean  不动课，只打意思
// 没写完的节不打进去（缺一节，后面的也先不放）；意思还没翻好的只提醒，页面上先给英语
'use strict';
const fs = require('fs'), path = require('path');
const Z = require('./lib/src.js'); const { pack, packMean } = require('./lib/pack.js');
const STOP = new Set([...require('./check.js').BROKEN, 'id', 'read', 'slot']);   // 有这几样错就打不出能用的
const TAIL = `(typeof window !== 'undefined' ? window : globalThis);\n`;

// 一条一行，改一句只动一行
const rows = o => '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}';
const adultText = A => '{\n' + Object.entries(A).map(([k, v]) => JSON.stringify(k) + ': ' + (k === 'lines' ? rows(v) : JSON.stringify(v))).join(',\n') + '\n}';
function dataText(D) {
  const parts = Object.entries(D).map(([k, v]) => JSON.stringify(k) + ': ' + (k === 'adult' ? adultText(v) : ['items', 'lines', 'look', 'talks', 'hear', 'glue'].includes(k) && Object.keys(v).length ? rows(v) : JSON.stringify(v)));
  return `// 自动生成：node tools/teach/build.js ${D.lang}（源文件 tools/teach/lang/${D.lang}），别手改。样子写在 teach/course.js 开头\n(function (g) { (g.TEACH_DATA = g.TEACH_DATA || {})['${D.lang}'] = {\n${parts.join(',\n')}\n}; })` + TAIL;
}
const meanTextOf = (lang, m, map) => `// 自动生成：node tools/teach/build.js ${lang}（源文件 tools/teach/mean/${m}），别手改\n(function (g) { const m = g.TEACH_MEAN = g.TEACH_MEAN || {}; (m['${lang}'] = m['${lang}'] || {})['${m}'] = ${rows(map)}; })` + TAIL;

// 写齐了的节：6 个回声、看一眼、两段对话。从第一节数起，断了就停
function ready(X) {
  const P = Z.plan(), upTo = {}; let go = true;
  X.zs.forEach(z => { const U = X.units[z]; upTo[z] = 0; if (z && !X.units[z - 1]) go = false; for (let i = 1; i <= P.S.units[z].lessons.length && go; i++) { const has = k => U.talks.some(t => t.kind === k && t.lesson === i); if (U.items.filter(x => x.lesson === i).length === 6 && U.look.some(x => x.lesson === i) && has('lesson') && has('use')) upTo[z] = i; else go = false; } });
  return upTo;
}
function trim(X, upTo) {
  const left = []; X.zs.forEach(z => { const U = X.units[z], n = upTo[z], all = Z.plan().S.units[z].lessons.length; if (n < all) left.push(...Array.from({ length: all - n }, (_, k) => z + '.' + (n + k + 1))); if (!n) { delete X.units[z]; return; } ['items', 'lines', 'look', 'hear'].forEach(k => { U[k] = U[k].filter(x => x.lesson <= n); }); U.talks = U.talks.filter(t => t.lesson <= n); });
  return { X: Z.index(X), left };
}

async function build(lang, opt) {
  opt = opt || {}; const out = [], note = [], bad = require('./check.js').check(lang, { src: opt.src, quick: true });
  const stop = bad.errors.filter(e => STOP.has(e.code));
  if (stop.length) return { lang, out, note, stop };
  const { X, left } = trim(Z.source(lang, { src: opt.src }), ready(Z.source(lang, { src: opt.src })));
  if (left.length) note.push(`not finished, left out: ${left.join(' ')}`); if (bad.errors.length) note.push(`${bad.errors.length} errors that do not stop the build: node tools/teach/check.js ${lang}`);
  if (!X.zs.length) return { lang, out, note, stop };
  const clash = !opt.onlyMean && X.zs.length > 1 ? await require('./lib/judge.js').clash(lang, { src: opt.src, upTo: ready(Z.source(lang, { src: opt.src })), threads: opt.threads }) : {};
  // 成年人那一份写错了编号就不打（怎么错的：node tools/teach/adult-check.js <语言> --list）
  if (X.adult && !opt.src) { const AC = require('./adult-check.js'), errs = []; AC.merge(AC.raw(lang), X.adult, errs); if (errs.length) { stop.push({ id: 'adult.json', code: 'adult', msg: errs[0] }); return { lang, out, note, stop }; } }
  if (!opt.onlyMean) out.push([`${lang}.js`, dataText(pack(X, { clash, adult: 1 }))]);
  Z.pairs(lang).forEach(m => { const M = Z.mean(m, lang, { src: opt.src }); M.errs.forEach(e => note.push(e.msg)); const R = packMean(X, M); if (R.miss.length) note.push(`${m}: ${R.miss.length} meanings missing, English is shown instead`); out.push([`mean-${lang}-${m}.js`, meanTextOf(lang, m, R.map)]); });
  return { lang, out, note, stop };
}

if (require.main === module) (async () => {
  const A = process.argv.slice(2), val = k => { const i = A.indexOf(k); return i < 0 ? undefined : path.resolve(A.splice(i, 2)[1]); }, has = k => { const i = A.indexOf(k); if (i >= 0) A.splice(i, 1); return i >= 0; };
  const opt = { src: val('--src'), onlyMean: has('--only-mean') }, dir = val('--out') || path.join(Z.ROOT, 'teach', 'data'), test = has('--check'); let bad = 0, n = 0;
  const langs = A.length ? A : Z.LANGS; if (langs.some(l => !Z.LANGS.includes(l))) { console.error('usage: node tools/teach/build.js [en|es|ja|zh] [--check]'); process.exit(2); }
  for (const l of langs) {
    if (!fs.existsSync(path.join(opt.src || Z.HERE, 'lang', l))) { console.log(`${l}: nothing written yet (tools/teach/lang/${l})`); continue; }
    const t0 = Date.now(), R = await build(l, opt); if (R.stop.length) { bad++; console.log(`${l}: ✗ not built, ${R.stop.length} errors in the way. First: ${R.stop[0].id} [${R.stop[0].code}] ${R.stop[0].msg}\n   → node tools/teach/check.js ${l} --quick`); continue; }
    R.out.forEach(([name, text]) => { const f = path.join(dir, name), old = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : null; if (old === text) return; n++; if (test) { bad++; console.log(`${l}: ✗ ${name} is ${old === null ? 'missing' : 'out of date'}`); } else { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, text); } });
    console.log(`${l}: ${R.out.length} files, ${(R.out.reduce((s, [, t]) => s + Buffer.byteLength(t), 0) / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s${R.note.map(x => '\n   ' + x).join('')}`);
  }
  console.log(test ? (bad ? '✗ run: node tools/teach/build.js' : '✓ teach/data is up to date') : `${n} files written`); process.exitCode = bad ? 1 : 0;
})();
module.exports = { build, dataText, ready, trim };
