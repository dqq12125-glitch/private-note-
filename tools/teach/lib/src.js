// 教学内容的源文件：读计划（spine.json）和作者写的 lang/、mean/，认编号，从 p 算 seg / r，把空格填上字。
// check.js 和 build.js 共用；不改任何文件。格式见 TEACH.md §7、AUTHORS.md
'use strict';
const fs = require('fs'), path = require('path');
const HERE = path.join(__dirname, '..'), ROOT = path.join(HERE, '..', '..');

const LANGS = ['en', 'es', 'ja', 'zh'];
const MEANS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'];
// 意思就是答案本身的几对不做；英语课配英语用作者写的 g，不用翻
const NOPAIR = new Set(['zh/zh', 'zh/zh-Hant', 'es/es', 'ja/ja']);
const pairs = l => MEANS.filter(m => !NOPAIR.has(l + '/' + m));
const cjk = l => l === 'ja' || l === 'zh';

// 例句里的人，四门语言同一套
const NAMES = { ana: 'f', emma: 'f', sofia: 'f', sara: 'f', mei: 'f', yuki: 'f', aisha: 'f', leo: 'm', lucas: 'm', marco: 'm', david: 'm', omar: 'm', ken: 'm', ravi: 'm' };
// 只听一次、不算学过的词：编号 → 从哪一节起
const HEARD = { 'word.shell': '0.4', 'word.crayon': '1.1' };
// 一个空格收几类；没写的只收自己那一类
const UNION = { THING: ['thing', 'drink', 'food'] };
const OPEN = new Set(['NAME', 'WORD', 'CITY']);          // 什么字都收的空格
const SLOT = /\{([A-Z]+)(\d?)(?::([A-Za-z]+))?\}/g;
const slotsOf = t => [...String(t).matchAll(SLOT)].map(m => ({ all: m[0], cls: m[1], key: m[1] + m[2], form: m[3] || '' }));

const PUN = /[¿¡!?.,;:"“”、。，！？：；…（）()「」『』]/g;
const bare = s => String(s).replace(PUN, ' ').replace(/\s+/g, ' ').trim();
const same = s => String(s).normalize('NFKC').replace(/[¿¡!?.,;:"“”„、。，！？：；…（）()「」『』\s]/g, '').toLowerCase();

function readJSON(file, errs) {
  let s; try { s = fs.readFileSync(file, 'utf8'); } catch (e) { return null; }
  if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
  try { return JSON.parse(s); } catch (e) {
    const m = /position (\d+)/.exec(e.message), p = m ? +m[1] : 0, line = s.slice(0, p).split('\n').length;
    errs.push({ code: 'json', id: path.basename(file), msg: `${path.relative(ROOT, file).replace(/\\/g, '/')} is not valid JSON, near line ${line}: ${e.message}`, fix: 'repair the JSON (a missing comma, a comma too many, a quote mark inside a text)' });
    return undefined;
  }
}

// ---------- 计划 ----------
let PLAN = null;
const MORE_OWN = { country: ['country.england', 'country.scotland', 'country.wales'] };
function plan() {
  if (PLAN) return PLAN;
  const S = JSON.parse(fs.readFileSync(path.join(HERE, 'spine.json'), 'utf8')), C = {}, num = {}, at = {}, sets = {};
  S.units.forEach(u => u.lessons.forEach((l, i) => {
    at[l.id] = u.z * 5 + i;
    l.concepts.forEach((c, k) => {
      C[c.id] = { c, z: u.z, i: i + 1, n: k + 1, at: u.z * 5 + i };
      (c.in || []).forEach(s => (sets[s.toLowerCase()] = sets[s.toLowerCase()] || []).push(c.id));
      if (c.num) c.num.split(',').forEach(p => { const [a, b] = p.split('-').map(Number); for (let v = a; v <= (b || a); v++) if (num[v] == null) num[v] = u.z * 5 + i; });
    });
  }));
  const own = {}; Object.entries(S.own).forEach(([s, v]) => { own[s.toLowerCase()] = v.map(x => s.toLowerCase() + '.' + x); });
  // 计划的单子以外，四门语言都要有的词：说自己来自英格兰、苏格兰、威尔士的人不少
  Object.entries(MORE_OWN).forEach(([c, L]) => L.forEach(id => { if (own[c] && !own[c].includes(id)) own[c].push(id); }));
  // 这些类的词是概念自己（颜色、身体……），计划里没有「自己的词」
  const from = {}; Object.entries(S.slots).forEach(([s, d]) => { if (d.from) from[s.toLowerCase()] = at[d.from]; });
  Object.keys(sets).forEach(s => { if (from[s] == null) from[s] = Math.min(...sets[s].map(id => C[id].at)); });
  const small = {}; S.small.forEach(x => { small[x.id] = at[x.from]; });
  PLAN = { S, C, num, at, sets, own, from, small, lesson: (z, i) => (S.units[z] || { lessons: [] }).lessons[i - 1] };
  return PLAN;
}

// own.json 里到第 z 座岛为止应该有的词：{ 类名: [编号] }
function needOwn(z) {
  const P = plan(), end = z * 5 + 4, out = {}, add = (c, id) => { (out[c] = out[c] || []).push(id); };
  Object.keys(P.own).forEach(c => { if (P.from[c] <= end) P.own[c].forEach(id => add(c, id)); });
  ['thing', 'drink', 'food', 'colour', 'place', 'kin', 'job', 'hobby', 'clothes', 'vehicle'].forEach(c => (P.sets[c] || []).forEach(id => { if (P.C[id].at <= end && !P.C[id].c.local) add(c, id); }));
  Object.keys(NAMES).forEach(n => add('name', 'name.' + n));
  P.S.units.slice(0, z + 1).forEach(u => Object.keys(u.cast).forEach(k => add('who', 'who.' + k)));
  for (let k = 0; k <= z; k++) add('country', 'isle.' + k);
  Object.keys(P.num).forEach(v => { if (P.num[v] <= end) add('n', 'n.' + v); });
  Object.keys(HEARD).forEach(w => { if (P.at[HEARD[w]] <= end) add('word', w); });
  return out;
}

// ---------- 一门语言 ----------
const pad2 = z => String(z).padStart(2, '0');
function source(lang, opt) {
  opt = opt || {}; const dir = path.join(opt.src || HERE, 'lang', lang), errs = [];
  const glue = readJSON(path.join(dir, 'glue.json'), errs) || {}, own = readJSON(path.join(dir, 'own.json'), errs) || {};
  const units = {}, tests = {}, letters = readJSON(path.join(dir, 'script.json'), errs), ears = readJSON(path.join(dir, 'ears.json'), errs);   // 文字、听辨：第二批才有
  for (let z = 0; z < 13; z++) {
    const u = readJSON(path.join(dir, `u${pad2(z)}.json`), errs); if (u) units[z] = u;
    const t = readJSON(path.join(dir, `u${pad2(z)}.test.json`), errs); if (t) tests[z] = t;
  }
  const adult = readJSON(path.join(dir, 'adult.json'), errs);                     // 成年人那一份（样子见 tools/teach/adult-check.js 开头）
  return index({ lang, dir, glue, own, units, tests, letters, ears, adult, errs });
}

function index(X) {
  const P = plan(), L = X.lang; X.items = {}; X.lines = {}; X.talks = {}; X.byC = {}; X.same = {}; X.skip = {}; X.ownId = {};
  X.zs = Object.keys(X.units).map(Number).sort((a, b) => a - b);
  X.zs.forEach(z => { const U = X.units[z]; ['items', 'lines', 'look', 'talks', 'hear'].forEach(k => { if (!Array.isArray(U[k])) U[k] = U[k] == null ? [] : U[k]; });
    const put = (tab, list) => { if (Array.isArray(list)) list.forEach(x => { if (x && x.id && !tab[x.id]) { tab[x.id] = x; Object.defineProperty(x, 'z', { value: z, enumerable: false, configurable: true }); } }); };
    put(X.items, U.items); put(X.lines, U.lines); put(X.talks, U.talks); put(X.talks, []);
    Object.assign(X.same, U.same || {}); Object.entries(U.skip || {}).forEach(([c, why]) => { X.skip[c] = why; });
  });
  const at = x => x.z * 5 + (x.lesson || 5) - 1; X.at = at;
  Object.values(X.items).forEach(i => { (X.byC[i.c] = X.byC[i.c] || []).push(i); });
  // 计划里说这门语言两个概念是同一句的：作者没另写回声，就自动算
  X.zs.forEach(z => P.S.units[z].lessons.forEach(l => Object.entries(((l.fit || {})[L] || {}).same || {}).forEach(([a, b]) => { if (!X.byC[a] && !X.same[a] && X.byC[b]) X.same[a] = b; })));
  // 自己的词：编号 → { cls, o, at }
  Object.entries(X.own).forEach(([cls, list]) => Object.entries(list || {}).forEach(([id, o]) => {
    let a = P.from[cls] != null ? P.from[cls] : 0;
    if (P.C[id]) a = (X.byC[id] || []).length ? Math.min(...X.byC[id].map(at)) : P.C[id].at;
    else if (cls === 'n') a = P.num[id.slice(2)] != null ? P.num[id.slice(2)] : 999;
    else if (cls === 'name') a = 0; else if (cls === 'who') { const u = P.S.units.find(u => u.cast[id.slice(4)]); a = u ? u.z * 5 : 999; }
    else if (cls === 'word') a = P.at[HEARD[id]] != null ? P.at[HEARD[id]] : 0;
    X.ownId[id] = { id, cls, o, at: a };
  }));
  X.glueAt = id => { const g = X.glue[id]; return g && P.at[g.from] != null ? P.at[g.from] : g ? 0 : null; };
  // 概念 → 这门语言里的回声（same 的去找前一个）
  X.conc = c => { for (let k = 0; k < 4 && X.same[c]; k++) c = X.same[c]; return X.byC[c] || []; };
  // 编号 → 回声（概念词写概念编号也认）
  X.itemOf = id => X.items[id] || (P.C[id] ? X.conc(id)[0] : null) || null;
  return X;
}

// ---------- 字 ----------
const txt = v => Array.isArray(v) ? v[0] : v, rd = v => Array.isArray(v) ? v[1] : undefined;
// 一个自己的词的全部写法：[字, 读音]
function forms(o, lang) {
  const out = [[o.t, o.r]]; (o.ok || []).forEach(v => out.push([txt(v), rd(v)]));
  Object.values(o.f || {}).forEach(v => out.push([txt(v), rd(v)])); Object.values(o.fuse || {}).forEach(v => out.push([txt(v), rd(v)])); return out;
}
const glueForms = g => [[g.t, g.r]].concat((g.as || []).map(v => [txt(v), rd(v)]));
const classes = cls => UNION[cls] || [cls.toLowerCase()];
// 空格能填的词：到第 at 课为止教过的（learner: 学的人能说的）
function fills(X, cls, at, learner) {
  return classes(cls).flatMap(c => Object.entries(X.own[c] || {}).map(([id, o]) => ({ id, o }))).filter(v => X.ownId[v.id] && (at == null || X.ownId[v.id].at <= at) && !(learner && v.o.no));
}
// 把空格填上：pick = { THING: 'food.apple', N: 'n.2', … }；填不了返回 null
function fill(X, t, pick) {
  const S = slotsOf(t); let s = String(t), bad = null;
  S.forEach((q, k) => {
    const id = pick[q.key] || pick[q.cls]; if (id == null) { bad = q; return; }
    let w; if (q.cls === 'NAME' || q.cls === 'WORD' || !X.ownId[id]) w = X.ownId[id] ? X.ownId[id].o.t : id;
    else {
      const o = X.ownId[id].o; let f = q.form && q.form.replace(/^one(amt|f|m)$/, '$1'); if (f && /^[A-Z]+$/.test(f)) { const v = X.ownId[pick[f]]; f = v ? v.o.cnt : ''; }
      w = f ? txt((o.f || {})[f]) || (q.cls === 'N' && !/^[A-Z]+$/.test(q.form) ? o.t : null) : o.t; if (w == null) { bad = q; return; }
      if (!cjk(X.lang) && o.fuse) for (const [pre, v] of Object.entries(o.fuse)) { const a = pre + ' ' + q.all; if (s.includes(a)) { s = s.replace(a, txt(v)); w = null; break; } }
    }
    if (w != null) s = s.replace(q.all, w);
  });
  if (bad) return null; if (!cjk(X.lang) && /^[¿¡]?\{/.test(t)) s = s.replace(/^([¿¡]?)(\p{L})/u, (m, a, b) => a + b.toUpperCase()); return s;
}

// p → seg / r（日语、中文）：粘前、粘后的小词并进旁边的块；西语、英语按 p 的切法给 seg，没有 r
function segOf(X, p) {
  const s = [], r = [], at = []; let next = false;
  p.forEach(([t, id, q], k) => {
    const st = X.glue[id] && X.glue[id].stick, v = q == null ? (/^\{/.test(t) ? t.replace(/[、。，！？…]+$/, '') : '') : q;
    if ((st === 'prev' || next) && s.length) { const e = s.length - 1; s[e] += (cjk(X.lang) ? '' : ' ') + t; r[e] += (X.lang === 'zh' && v ? ' ' : '') + v; at[e].push(k); }
    else { s.push(t); r.push(v); at.push([k]); }
    next = st === 'next';
  });
  return { seg: s, r, at };
}
const joinP = (lang, p) => p.map(x => x[0]).join(cjk(lang) ? '' : ' ');

// 一句话（回声、句子）里有没有某个回声：块的编号直接是它 / 句框的小词按次序都在 / 字面上有它（空格当任意字）
function holds(X, x, item) {
  const P = plan(), ids = x.p.map(q => q[1]); if (ids.some(id => id === item.id || (P.C[id] && X.conc(id).includes(item)))) return true;
  const ways = [item, ...Object.values(item.alt && !Array.isArray(item.alt) ? item.alt : {})];
  for (const w of ways) {
    const need = (w.p || []).map(q => q[1]), slot = id => /^\{/.test(id); if (need.length) { let k = 0; for (let a = 0; a < ids.length; a++) { let i = a, n = 0; while (n < need.length) { if (slot(need[n])) { let m = i + 1; if (n === need.length - 1) { if (i < ids.length) n++; i = m; break; } while (m < ids.length && ids[m] !== need[n + 1]) m++; if (i >= ids.length || m >= ids.length) break; i = m; n++; } else if (ids[i] === need[n]) { i++; n++; } else break; } if (n === need.length) { k = 1; break; } } if (k) return true; }
    for (const t of [w.t, ...(w.ok || [])]) {
      const pre = cjk(X.lang) ? '' : '(^|\\s)', post = cjk(X.lang) ? '' : '(\\s|$)', norm = s => cjk(X.lang) ? same(s) : bare(s).toLowerCase();
      const src = String(t).split(/(\{[^}]+\})/).map(a => /^\{/.test(a) ? '.+' : norm(a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean).join(cjk(X.lang) ? '' : ' ');
      if (src && src !== '.+' && new RegExp(pre + src + post).test(norm(x.t))) return true;
    }
  }
  return false;
}

// 音节 / 拍 / 字：太短的只跟读、不单独打分
const SYL = { es: s => (bare(s).toLowerCase().match(/(?:[aeiouáéíóúü]+)/g) || []).reduce((n, v) => n + Math.max(1, (v.match(/[aeoáéóíú]/g) || []).length), 0) };
SYL.en = s => bare(s).toLowerCase().split(/\s+/).filter(Boolean).reduce((n, w) => { w = w.replace(/[^a-z]/g, ''); if (!w) return n; let v = (w.match(/[aeiouy]+/g) || []).length; if (/[^aeiouyl]e$/.test(w) && v > 1) v--; return n + Math.max(1, v); }, 0);
const morae = r => Array.from(String(r).replace(/[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ\s{}A-Z]/g, '')).length;
const hanN = s => (String(s).match(/[㐀-鿿]/g) || []).length;
function size(X, x) {
  if (X.lang === 'zh') return hanN(x.t) + slotsOf(x.t).length; if (X.lang === 'ja') return morae(segOf(X, x.p).r.join('')) + slotsOf(x.t).length * 2;
  return SYL[X.lang](x.t.replace(SLOT, ' banana '));
}
const solo = (X, x) => size(X, x) >= ({ en: 2, es: 2, ja: 3, zh: 2 })[X.lang];

// 一段对话里的每一句岛民的话：[{ node, kind, s }]
function says(t) {
  const out = []; Object.entries(t.nodes || {}).forEach(([k, n]) => { (n.say || []).forEach(s => out.push({ node: k, kind: 'say', s })); (n.react || []).forEach(s => out.push({ node: k, kind: 'react', s })); if (n.openq) out.push({ node: k, kind: 'openq', s: n.openq }); });
  if (t.openq) out.push({ node: '', kind: 'openq', s: t.openq }); return out;
}
// 意思：{NAME} 留着，别的空格一律 ___
const meanText = g => String(g == null ? '' : g).replace(SLOT, m => m === '{NAME}' ? m : '___');

// 一门意思语言：一座岛要翻的编号 → 原文（给作者和查漏用）
function needMean(X, z) {
  const U = X.units[z], out = {}; if (!U) return out; const byT = {};
  U.items.concat(U.lines).forEach(x => { out[x.id] = { t: x.t, g: x.g, note: x.note }; byT[same(x.t)] = byT[same(x.t)] || x.id; });
  U.look.forEach(x => { out[x.id] = { t: '', g: x.g, rule: true }; }); U.hear.forEach(x => { out[x.id] = { t: x.t, g: x.g }; });
  // 岛民说的和课里的某句一字不差：意思用那句的，可以不翻
  U.talks.forEach(t => says(t).forEach(({ s }) => { out[t.id + '.' + s.id] = { t: s.t, g: s.g, like: byT[same(s.t)] }; }));
  return out;
}
// 西语：el、un 两种写法 → 冠词（un 那种不带冠词的后面加 -）；喜欢什么（leer、el cine）整个带上；动词的几个样子
function formsOf(has) {
  const out = {}, art = f => (/^(el|la|los|las) /.exec((f || {}).el || '') || [])[1];
  Object.entries(has || {}).forEach(([c, list]) => Object.entries(list || {}).forEach(([id, o]) => {
    const f = (o && o.f) || {}, a = art(f) || { un: 'el', una: 'la' }[(/^(una?) /.exec(f.un || '') || [])[1]];
    if (c === 'hobby') out[id] = f.el + '|' + o.t; else if (c === 'act') out[id] = [f.inf || o.t, o.t, f.tu, f.past, f.neg, f.inftu || f.inf].join('|');
    else if (a && !/^(subject|day)$/.test(c)) out[id] = a + (f.un && !/^(una?|unos|unas) /.test(f.un) ? '-' : '');
  }));
  return out;
}
// 英语：a / an 还是不说「一个」（tea、glasses）、好几个怎么写；接在 after、about 后面的样子；「___ 俱乐部」里的写法
function formsOfEn(has) {
  const out = {};
  Object.values(has || {}).forEach(list => Object.entries(list || {}).forEach(([id, o]) => {
    const f = (o && o.f) || {}, a = (/^(an?) /.exec(f.un || '') || [])[1];
    if (f.un) out[id] = (a && f.un === a + ' ' + o.t ? a : '-') + '|' + (f.pl || ''); else if (f.n) out[id] = '+' + f.n; else if (f.club) out[id] = '=' + f.club; else if (f.th && /^n\.([12]?\d|3[01])$/.test(id)) out[id] = '@' + f.th;
  }));
  return out;
}
function mean(m, lang, opt) {
  const base = path.join((opt && opt.src) || HERE, 'mean', m), errs = [], out = { m, lang, errs, units: {}, spine: readJSON(path.join(base, 'spine.json'), errs), own: readJSON(path.join(base, 'own.json'), errs), glue: lang ? readJSON(path.join(base, lang, 'glue.json'), errs) : null };
  // 我们也教的那几门语言，国家、东西怎么写在 lang/<语言>/own.json 里已经有了，意思那边不用再写一遍
  const has = LANGS.includes(m) ? readJSON(path.join((opt && opt.src) || HERE, 'lang', m, 'own.json'), []) : null;
  // 词是哪一种（冠词、动词的几个样子，teach/mean.js 的 fillIn 要用）：葡语整张手写；西语、英语的从自己那门课的 own.json 来，不一样的才写
  out.forms = Object.assign(m === 'es' ? formsOf(has) : m === 'en' && lang !== 'en' ? formsOfEn(has) : {}, readJSON(path.join(base, 'forms.json'), errs));
  if (has) out.own = Object.assign(Object.fromEntries(Object.values(has).flatMap(c => Object.entries(c || {}).map(([id, o]) => [id, o && o.t]))), out.own || {});
  if (lang) for (let z = 0; z < 13; z++) { const u = readJSON(path.join(base, lang, `u${pad2(z)}.json`), errs); if (u) out.units[z] = u; }
  if (lang) out.adult = readJSON(path.join(base, lang, 'adult.json'), errs);   // 成年人的新句子：一个文件管 13 座岛
  return out;
}

module.exports = { HERE, ROOT, LANGS, MEANS, NOPAIR, pairs, cjk, NAMES, HEARD, UNION, OPEN, SLOT, slotsOf, bare, same, readJSON, plan, needOwn, pad2, source, index, txt, rd, forms, glueForms, classes, fills, fill, segOf, joinP, holds, morae, hanN, size, solo, says, meanText, needMean, mean };
