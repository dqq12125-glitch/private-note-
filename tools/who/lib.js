// tools/who/ 几个检查共用的：读源文件（去掉注释和字符串）、把七种语言的字装进 i18n.js
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const json = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const has = f => fs.existsSync(path.join(ROOT, f));

// 进 App 的源文件：根目录、teach/、isles/ 里的 .js（不算 teach/data 里生成的）
const sources = () => fs.readdirSync(ROOT).filter(f => f.endsWith('.js')).concat(...['teach', 'isles'].map(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.js')).map(f => d + '/' + f)));

// 注释、字符串里的字换成空格（行数、每行的位置不变），`…${代码}…` 里的代码留着。正则按前一个字认：= ( , : [ ! & | ? { } ; return 后面的 / 是正则
function code(src) {
  let o = '', i = 0, prev = ''; const n = src.length, blank = s => s.replace(/[^\n]/g, ' '), st = [];
  const word = () => /(?:^|[^\w$.])(return|typeof|case|in|of|do|else|void|delete)\s*$/.test(o.slice(-12));
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { const e = src.indexOf('\n', i); const j = e < 0 ? n : e; o += blank(src.slice(i, j)); i = j; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2), j = e < 0 ? n : e + 2; o += blank(src.slice(i, j)); i = j; continue; }
    if (c === "'" || c === '"') { let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; } o += c + blank(src.slice(i + 1, j)) + c; i = j + 1; prev = c; continue; }
    if (c === '`' || (c === '}' && st.length && st[st.length - 1] === 0)) {   // 模板：文字部分去掉，${ } 里的留着
      if (c === '}') st.pop();
      let j = i + 1; while (j < n && src[j] !== '`' && !(src[j] === '$' && src[j + 1] === '{')) { if (src[j] === '\\') j++; j++; }
      o += c + blank(src.slice(i + 1, j)); if (src[j] === '`') { o += '`'; i = j + 1; prev = '`'; } else { o += '${'; i = j + 2; st.push(0); prev = '{'; } continue;
    }
    if (c === '/' && (/[=(,:[!&|?{};+\-*%<>~^]/.test(prev) || !prev || word())) { let j = i + 1, cls = false; while (j < n && (src[j] !== '/' || cls) && src[j] !== '\n') { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; } o += '/' + blank(src.slice(i + 1, j)) + '/'; i = j + 1; prev = '/x'; continue; }
    if (st.length) { if (c === '{') st[st.length - 1]++; else if (c === '}') st[st.length - 1]--; }
    o += c; if (!/\s/.test(c)) prev = c; i++;
  }
  return o;
}

// 七种语言的字都装好的 i18n.js：{ I, from: { 键: 源文件 }, keys }
const T = {};
function texts(root) {
  root = root || ROOT; if (T[root]) return T[root];
  const at = f => path.join(root, f), X = require(at('tools/i18n/lib.js')), I = require(at('i18n.js')), from = {}, had = [global.window, global.EchoI18n];
  X.files().forEach(f => { const t = X.tableOf(f); I.add({ zh: t.zh, en: t.en }); Object.keys(Object.assign({}, t.zh, t.en)).forEach(k => { from[k] = f; }); });
  const more = (f, run) => { const was = new Set(I.keys('zh')); run(); I.keys('zh').forEach(k => { if (!was.has(k)) from[k] = f; }); };
  global.window = global; global.EchoI18n = I;
  ['teach/strings.js', 'legend-strings.js'].forEach(f => { if (fs.existsSync(at(f))) more(f, () => { delete require.cache[require.resolve(at(f))]; require(at(f)); }); });   // 自己带七种语言的字表
  X.LANGS.forEach(l => { const put = require(at('i18n/' + l + '.js')); if (typeof put === 'function') put(I); });
  if (fs.existsSync(at('who-texts.js'))) more('who-texts.js', () => { const W = require(at('who-texts.js')), D = {}; W.L.forEach((l, i) => { D[l] = {}; W.rows.forEach(r => { D[l][r[0]] = r[i + 1]; }); }); I.add(D); });
  if (had[0] === undefined) delete global.window; else global.window = had[0];
  if (had[1] === undefined) delete global.EchoI18n; else global.EchoI18n = had[1];
  const L = I.LANGS.map(x => x.id);
  return (T[root] = { I, from, L, strs: X.strs, keys: [...new Set(L.flatMap(l => I.keys(l)))] });
}
const strs = v => (v == null ? [] : require('../i18n/lib.js').strs(v));

// 名单里的键：末尾 * = 这样开头的都算
const hit = (pat, k) => (pat.endsWith('*') ? k.startsWith(pat.slice(0, -1)) : k === pat);

module.exports = { ROOT, read, json, has, sources, code, texts, strs, hit };
