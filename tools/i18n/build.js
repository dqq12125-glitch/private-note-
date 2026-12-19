// 译文 → 页面用的文件：node tools/i18n/build.js [语言…]     打 i18n/<语言>.js、i18n/story-<语言>.js
//                    node tools/i18n/build.js --check     只看打出来的是不是最新的（不是就退出码 1）
// 源：tools/i18n/<语言>.json、story-<语言>.json（和 <语言>/ 文件夹里的几份，见 lib.js 的 load）。缺的键不放，页面上先出英文（繁体先出逐字转的）。
// 源文件里已经没有的键不放；顺手在 <语言>/stamp.json 记下翻的时候源文是什么样
'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./lib.js');
const args = process.argv.slice(2), CHECK = args.includes('--check'), want = args.filter(a => !a.startsWith('-'));
const OUT = process.env.ECHO_I18N_OUT || path.join(L.ROOT, 'i18n');   // 测试用：打到别处

const row = o => '{' + (Object.keys(o).length ? '\n' + Object.keys(o).map(k => JSON.stringify(k) + ':' + JSON.stringify(o[k])).join(',\n') + '\n' : '') + '}';
const wrap = (lang, head, body) => '// ' + head + '（tools/i18n/build.js 打的，别手改；源文件 tools/i18n/' + lang + '.json）\n' +
  "(function (f) { if (typeof module !== 'undefined' && module.exports) module.exports = f; else if (window.EchoI18n) f(window.EchoI18n); })(function (I) { I.put(" + JSON.stringify(lang) + ', {' + body + '}); });\n';
function build(lang, src, srcStory) {
  const a = L.load(lang), b = L.load(lang, true), t = {}, n = {}, s = {}, gone = [], st = L.stamp(lang), st2 = {};
  for (const k of Object.keys(src)) {
    if (!(k in a.t)) continue;
    if (k.startsWith('n:')) n[k.slice(2)] = a.t[k]; else t[k] = a.t[k];
  }
  for (const k of Object.keys(a.t)) if (!(k in src)) gone.push(k);
  for (const k of Object.keys(b.t)) s[k] = b.t[k];
  // 记号：译文和上次一样就留着上次的（源文可能已经改了，check.js 会说）；新的、改过的记现在的
  const mark = (k, v, h) => { const vh = L.fnv(JSON.stringify(v)), old = String(st[k] || '').split('.'); st2[k] = old[1] === vh ? st[k] : h + '.' + vh; };
  for (const k of Object.keys(src)) if (k in a.t) mark(k, a.t[k], src[k].h);
  for (const k of Object.keys(srcStory)) if (k in b.t) mark('s:' + k, b.t[k], srcStory[k].h);
  const c = lang === 'zh-Hant' ? L.s2t() : null;
  const files = {};
  files[lang + '.js'] = wrap(lang, '界面文字 · ' + lang, '\nt: ' + row(t) + ',\nn: ' + row(n) + (c ? ',\nconv: { c: ' + JSON.stringify(c.c) + ', w: ' + row(c.w) + ' }' : '') + '\n');
  files['story-' + lang + '.js'] = wrap(lang, '台词的意思 · ' + lang, '\ns: ' + row(s) + '\n');
  return { files, n: { t: Object.keys(t).length, names: Object.keys(n).length, s: Object.keys(s).length }, gone, bad: a.bad.concat(b.bad), stamp: st2 };
}
module.exports = { build };
if (require.main === module) {
  const src = L.src(), ss = L.storySrc();
  let bad = 0;
  fs.mkdirSync(OUT, { recursive: true });
  for (const lang of L.LANGS) {
    if (want.length && !want.includes(lang)) continue;
    const r = build(lang, src, ss);
    r.bad.forEach(x => { bad++; console.log('✗ ' + x); });
    for (const f of Object.keys(r.files)) {
      const p = path.join(OUT, f), old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n') : null;
      if (old === r.files[f]) continue;
      if (CHECK) { bad++; console.log('✗ i18n/' + f + ' 不是最新的（跑一次 node tools/i18n/build.js）'); } else fs.writeFileSync(p, r.files[f]);
    }
    if (!CHECK && OUT === path.join(L.ROOT, 'i18n')) { fs.mkdirSync(path.dirname(L.stampFile(lang)), { recursive: true }); fs.writeFileSync(L.stampFile(lang), '{\n' + Object.keys(r.stamp).map(k => JSON.stringify(k) + ': ' + JSON.stringify(r.stamp[k])).join(',\n') + '\n}\n'); }
    console.log(lang + '：界面 ' + r.n.t + ' 个键、名字 ' + r.n.names + ' 个、台词 ' + r.n.s + ' 句' + (r.gone.length ? '；源文件里已经没有的 ' + r.gone.length + ' 个没放进去（' + r.gone.slice(0, 4).join('、') + '…）' : ''));
  }
  if (bad) process.exitCode = 1;
}
