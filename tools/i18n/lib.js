// 界面翻译的几个小工具共用的东西（extract.js、build.js、check.js、tests/i18n-seven.test.js 都用）
// 说明见 tools/i18n/GLOSSARY.md 最上面「怎么翻」
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const T = require(path.join(ROOT, 'tests', 'i18n.test.js'));   // lex / unq / tablesOf：读源文件里的字表（只拿函数，不跑测试）

// 另外五种界面语言（中文、英文写在源文件里）
const LANGS = ['es', 'pt', 'ja', 'zh-Hant', 'id'];
// 每种语言的复数要写哪几个（和 Intl.PluralRules 一致；西语、葡语另有 many，只用在一百万以上，用 other 就行）
const PLURAL = { es: ['one', 'other'], pt: ['one', 'other'], ja: ['other'], 'zh-Hant': ['other'], id: ['other'] };

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const hash = (zh, en) => fnv(JSON.stringify([zh == null ? '' : zh, en == null ? '' : en]));

// 有字表的源文件：根目录和 isles/ 里写了 I18N.add( 的都算（别的分支并进来的新文件自动算上）；教学里新加的中英字表也一起抽
function files() {
  const list = fs.readdirSync(ROOT).filter(f => f.endsWith('.js') && f !== 'i18n.js').concat(fs.readdirSync(path.join(ROOT, 'isles')).filter(f => f.endsWith('.js')).map(f => 'isles/' + f));
  return list.concat('teach/strings.js').filter(f => /(?:I18N|EchoI18n)\.add\(/.test(read(f)));
}

// 从 src 的第 i 个字（一个 {）起，找到和它配对的 }
function closeAt(src, i) {
  let d = 0, q = null;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (c === '{') d++;
    else if (c === '}') { d--; if (!d) return i; }
  }
  return -1;
}

// 一个文件的字表：{ zh, en, at: { 键: 中文那份在源文件里的位置 }, ranges: 字表占的范围 }
function tableOf(file) {
  const src = read(file), { toks } = T.lex(src);
  const tabs = T.tablesOf(file, toks, src), out = { zh: {}, en: {}, at: {}, ranges: [], src, toks, err: [] };
  // placement.js / levels.js：先写成 const STR = {…}，再 I18N.add(STR)
  const m = /const STR = \{/.exec(src);
  if (m && /I18N\.add\(STR\)/.test(src)) {
    const a = m.index + m[0].length - 1, b = closeAt(src, a);
    try { tabs.push(require('vm').runInNewContext('(' + src.slice(a, b + 1) + ')', {})); } catch (e) { tabs.push({ err: file + ' 的 STR 不是纯数据：' + e.message }); }
    out.ranges.push([a, b]);
  }
  const re = /(?:I18N|EchoI18n)\.add\(\{/g;
  let x;
  while ((x = re.exec(src))) { const a = x.index + x[0].length - 1; out.ranges.push([a, closeAt(src, a)]); }
  for (const t of tabs) { if (t.err) { out.err.push(t.err); continue; } Object.assign(out.zh, t.zh || {}); Object.assign(out.en, t.en || {}); }
  for (const [a, b] of out.ranges) {
    const s = src.slice(a, b);
    const kre = /(?:^|[\s,{])'([a-z]+\.[\w.-]+)'\s*:/g;
    let k;
    while ((k = kre.exec(s))) if (!(k[1] in out.at)) out.at[k[1]] = a + k.index;
  }
  return out;
}

const strs = v => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strs) : v && typeof v === 'object' ? Object.values(v).flatMap(strs) : []);
const slots = v => [...new Set(strs(v).flatMap(s => s.match(/\{\w+\}/g) || []))].sort();
const tags = s => (String(s).match(/<\/?[a-z][^>]*>/gi) || []).map(x => x.replace(/\s+/g, ' ')).sort();
// 占多宽：一个汉字 / 假名算 1.9 个拉丁字母；表情算 2
const width = s => { let w = 0; for (const c of String(s).replace(/<[^>]*>/g, '').replace(/\{\w+\}/g, 'xx')) w += /[\u2e80-\u9fff\uac00-\ud7ff\uf900-\ufaff\uff00-\uffef]/.test(c) ? 1.9 : c.codePointAt(0) > 0x2190 ? 2 : 1; return Math.round(w); };

// 译文：先铺 <语言>/auto.json（课程里现成的），再叠 <语言>.json，再叠 <语言>/ 里别的 *.json（几个人分着写时一人一份，按文件名的先后）。
// 台词一样：<语言>/story-auto.json → story-<语言>.json → <语言>/story-*.json。空的、下划线开头的键不算
function load(lang, story) {
  const out = {}, dir = path.join(__dirname, lang), bad = [], from = {};
  const put = f => {
    if (!fs.existsSync(f)) return;
    const name = path.relative(ROOT, f).replace(/\\/g, '/');
    try { const j = json(f); for (const k of Object.keys(j)) if (k[0] !== '_' && j[k] != null && j[k] !== '') { out[k] = j[k]; from[k] = name; } } catch (e) { bad.push(name + ' 读不了：' + e.message); }
  };
  put(path.join(dir, (story ? 'story-' : '') + 'auto.json'));
  put(path.join(__dirname, (story ? 'story-' : '') + lang + '.json'));
  if (fs.existsSync(dir)) fs.readdirSync(dir).filter(f => f.endsWith('.json') && !/^(story-)?auto\.json$|^stamp\.json$/.test(f) && f.startsWith('story') === !!story).sort().forEach(f => put(path.join(dir, f)));
  return { t: out, bad, from };
}
// 翻的时候中文、英文是什么样：<语言>/stamp.json { 键: '源文的 h.译文的 h' }，build.js 记。源文后来改了、译文没动的，check.js 列出来
const stampFile = lang => path.join(__dirname, lang, 'stamp.json');
const stamp = lang => { try { return json(stampFile(lang)); } catch (e) { return {}; } };
const s2t = () => json(path.join(__dirname, 's2t.json'));
const src = () => json(path.join(__dirname, 'src.json'));
const storySrc = () => json(path.join(__dirname, 'story-src.json'));
const batch = n => json(path.join(__dirname, 'batch' + (n || 1) + '.json'));

module.exports = { ROOT, DIR: __dirname, LANGS, PLURAL, read, json, fnv, hash, files, tableOf, strs, slots, tags, width, load, stamp, stampFile, s2t, src, storySrc, batch, lex: T.lex, unq: T.unq };
