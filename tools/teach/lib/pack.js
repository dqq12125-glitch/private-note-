// 源文件 → 打好的包（样子写在 teach/course.js 开头）。check.js 拿它喂打分模块，build.js 拿它出 teach/data/*.js
'use strict';
const path = require('path');
const Z = require('./src.js');

const keep = (o, ks) => { const r = {}; ks.forEach(k => { if (o[k] !== undefined && o[k] !== '') r[k] = o[k]; }); return r; };

const les = (z, i) => z + '.' + (i || 5);
// 一句话、课里的一句、岛民的一句打成什么样。孩子的和成年人的用同一套
function shapes(X) {
  const L = X.lang, cut = x => { const q = Z.segOf(X, x.p); return { t: x.t, p: x.p, seg: q.seg, r: Z.cjk(L) ? q.r : q.seg.slice() }; };
  const alt = a => { if (!a || Array.isArray(a)) return undefined; const o = {}; Object.entries(a).forEach(([k, v]) => { o[k] = Object.assign(cut(v), { ok: v.ok || [] }); }); return o; };
  const say = s => Object.assign({ id: s.id }, cut(s), { g: s.g }, keep(s, ['v', 'if', 'ifnot', 'who']));
  const line = (z, x) => { const e = Object.assign({ lesson: les(z, x.lesson), role: x.role }, cut(x), { uses: x.uses, g: x.g }, keep(x, ['ok', 'w'])); const a = alt(x.alt); if (a) e.alt = a; return e; };
  return { cut, alt, say, line };
}

// opt.adult：成年人那一份也打进来（D.adult，只有 build.js 要；放在最后，前面的一个字都不动）
function pack(X, opt) {
  opt = opt || {}; const P = Z.plan(), L = X.lang, zs = (opt.units || X.zs).filter(z => X.units[z]), { cut, alt, say, line } = shapes(X);
  const D = { v: 1, lang: L, items: {}, lines: {}, look: {}, talks: {}, hear: {}, own: X.own, glue: X.glue, units: [] };
  if (Object.keys(X.same).length) D.same = Object.assign({}, X.same); if (X.letters) D.letters = X.letters; if (X.ears) D.pairs = X.ears;
  const own1 = Object.keys(P.S.wants).filter(k => k.endsWith('@' + L)).map(k => k.split('@')[0]); if (own1.length) D.wish = own1;   // 「你想说什么」这门语言另有一句的
  zs.forEach(z => {
    const U = X.units[z], u = P.S.units[z], mine = i => x => x.lesson === i;
    U.items.forEach(x => {
      const c = (P.C[x.c] || {}).c || {}, e = Object.assign({ c: x.c, lesson: les(z, x.lesson), n: x.n, kind: x.kind }, cut(x), { g: x.g, ok: x.ok || [] }, keep(x, ['ex', 'note', 'pic', 'self', 'w', 'set']));
      const a = alt(x.alt); if (a) e.alt = a; const n = x.say || c.say; if (x.set && n) e.say = n; if (!Z.solo(X, x)) e.tiny = 1; if (opt.clash && (opt.clash[x.id] || []).length) e.clash = opt.clash[x.id];
      D.items[x.id] = e;
    });
    U.lines.forEach(x => { D.lines[x.id] = line(z, x); });
    U.look.forEach(x => { D.look[x.id] = Object.assign({ lesson: les(z, x.lesson) }, keep(x, ['ex', 'mark', 'ask', 'wrong', 'g'])); });
    U.hear.forEach(x => { D.hear[x.id] = Object.assign({ lesson: les(z, x.lesson) }, cut(x), { g: x.g, reply: x.reply }); });
    U.talks.forEach(t => {
      const N = {}; Object.entries(t.nodes).forEach(([k, n]) => {
        const e = { say: (n.say || []).map(say), want: n.want, take: n.take || [] }; Object.assign(e, keep(n, ['plus', 'you', 'show', 'pick'])); if (n.react && n.react.length) e.react = n.react.map(say); e.next = n.next || []; if (n.openq) e.openq = say(n.openq); N[k] = e;
      });
      D.talks[t.id] = Object.assign({ lesson: les(z, t.kind === 'island' || t.kind === 'again' ? 5 : t.lesson), kind: t.kind, who: t.who, start: t.start }, keep(t, ['short']), { nodes: N });
    });
    const talk = (k, i) => (U.talks.find(t => t.kind === k && (!i || t.lesson === i)) || {}).id;
    D.units.push(Object.assign({ z,
      lessons: u.lessons.map((l, k) => { const i = k + 1, it = U.items.filter(mine(i)).sort((a, b) => a.n - b.n); if (!it.length) return null;
        const e = { id: l.id, items: it.map(x => x.id), lines: U.lines.filter(mine(i)).map(x => x.id), look: (U.look.find(mine(i)) || {}).id, talk: talk('lesson', i), use: talk('use', i), hear: U.hear.filter(mine(i)).map(x => x.id), who: l.who, errand: l.errand };
        return JSON.parse(JSON.stringify(e)); }).filter(Boolean),
      big: talk('island'), again: talk('again'), cast: u.cast }, keep(U, ['probe'])));
  });
  if (opt.adult && X.adult) D.adult = packAdult(X);
  return D;
}

// 成年人那一份（lang/<语言>/adult.json）。课里怎么换、怎么藏，照 teach/course.js 的 wrap(data, 'adult')；和 adult-check.js 的 merge 是同一套规矩
//   lines { 编号: 打好的一句 }   swap you want take hide 原样   look { 编号: { id?, wrong?, g? } }（讲法也换了的另有编号，意思按新编号找）
//   who { 对话: { who?, say: { 旧编号: 打好的新的一句 } } }
const lookId = (id, v) => (v && v.g ? id + '.ad' : '');
const unitOf = id => +String(id).split('.')[1];
function packAdult(X) {
  const A = X.adult, { say, line } = shapes(X), out = { lines: {} };
  (A.lines || []).forEach(x => { out.lines[x.id] = line(unitOf(x.id), x); });
  ['swap', 'you', 'want', 'take', 'hide'].forEach(k => { if (A[k]) out[k] = A[k]; });
  if (A.look) { out.look = {}; Object.entries(A.look).forEach(([id, v]) => { const n = lookId(id, v); out.look[id] = Object.assign(n ? { id: n } : {}, v); }); }
  if (A.who) {
    out.who = {}; Object.entries(A.who).forEach(([id, v]) => {
      const was = {}; Z.says(X.talks[id] || {}).forEach(({ s }) => { was[s.id] = s; }); const S = {};
      Object.entries(v.say || {}).forEach(([k, n]) => { S[k] = say(Object.assign(keep(was[k] || {}, ['if', 'ifnot']), n)); });      // 什么时候说（条件）没另写的，跟着原来那句
      out.who[id] = Object.assign(keep(v, ['who']), { say: S });
    });
  }
  return out;
}
// 成年人那一份里要翻的：编号 → 它在 adult.json（意思那边的）里叫什么
function adultMean(X, texts = {}) {
  const A = X.adult || {}, out = {}; (A.lines || []).forEach(x => { out[x.id] = x.id; texts[x.id] = x.t; });
  Object.entries(A.who || {}).forEach(([id, v]) => Object.values(v.say || {}).forEach(n => { out[id + '.' + n.id] = id + '.' + n.id; texts[id + '.' + n.id] = n.t; }));
  Object.entries(A.look || {}).forEach(([id, v]) => { const n = lookId(id, v); if (n) out[n] = id; });
  return out;
}

// 意思：{ 编号: 意思 }。只放这门意思语言真有的；回声、句子自己带的 g 是最后一道退路，不抄进来
function packMean(X, M, opt) {
  const P = Z.plan(), out = {}, zs = (opt && opt.units || X.zs).filter(z => X.units[z]), miss = [];
  // 译文里的空格没写词类。照原句标出国名，显示时才能填上玩家选的国家。
  const put = (id, s, t) => {
    if (typeof s !== 'string' || !s) return;
    const g = Z.meanText(s);
    out[id] = t && t.includes('{COUNTRY}') ? g.replace('___', '{COUNTRY}') : g;
  };
  zs.forEach(z => {
    const need = Z.needMean(X, z), F = (M.units || {})[z] || {};
    Object.entries(need).forEach(([id, n]) => { const v = F[id] || n.like && F[n.like]; if (v) put(id, v, n.t); else if (M.m !== 'en') miss.push(id); });
    const u = P.S.units[z], S = M.spine || {}, title = (id, o, k) => { const v = S[k + '.' + id + '@' + X.lang] || (o[k] || {})[M.m + '@' + X.lang] || S[k + '.' + id] || (o[k] || {})[M.m]; if (v) put(k + '.' + id, v); else miss.push(k + '.' + id); };
    title(String(z), u, 'title'); title(String(z), u, 'can'); u.lessons.forEach(l => { title(l.id, l, 'title'); title(l.id, l, 'can'); });
    u.lessons.forEach(l => l.concepts.forEach(c => [c.id, c.id + '@' + X.lang].forEach(w => { const k = 'want.' + w, v = S[k] || (M.m === 'en' ? P.S.wants[w] : ''); if (v) put(k, v); else if (P.S.wants[w]) miss.push(k); })));
    // 不是概念的「你想说什么」（go.straight.left：一直走，然后左拐）：对话里用到的也放进来
    X.units[z].talks.forEach(t => Object.values(t.nodes || {}).forEach(({ want: w }) => { const k = 'want.' + w; if (!w || P.C[w] || out[k]) return; const v = S[k] || (M.m === 'en' ? P.S.wants[w] : ''); if (v) put(k, v); else if (P.S.wants[w] && !miss.includes(k)) miss.push(k); }));
    Object.entries(u.cast).forEach(([k, c]) => put('who.' + k, (M.own || {})['who.' + k] || c.name));
  });
  // 小词、自己的词：这门课用到的。「编号@课」是只给这门课的意思（中文课的 kin.cousin 是表哥，只指年长的男的）
  Object.entries(X.glue).forEach(([id, g]) => { const v = (M.glue || {})[id]; if (v) put(id, v); else if (M.m !== 'en' || M.glue) miss.push(id); });
  Object.entries(X.own).forEach(([c, list]) => Object.keys(list).forEach(id => { if (c === 'who') return; const v = (M.own || {})[id + '@' + X.lang] || (M.own || {})[id]; if (v) put(id, v); else if (c !== 'n' && !(M.m === 'en' && c === 'name')) miss.push(id); else if (c === 'n') put(id, id.slice(2)); else put(id, list[id].t);
    const f = (M.forms || {})[id + '@' + X.lang] || (M.forms || {})[id]; if (f) put(id + '#', f); }));   // 葡语、西语：这个词是哪一种（teach/mean.js 的 fillIn）
  // 成年人的新句子、换了人说的那几句（英语照旧用句子自己带的 g）
  const texts = {};
  if (!(opt && opt.units)) Object.entries(adultMean(X, texts)).forEach(([id, k]) => { const v = (M.adult || {})[k]; if (v) put(id, v, texts[id]); else if (M.m !== 'en') miss.push(id); });
  return { map: out, miss };
}

module.exports = { pack, packMean, packAdult, adultMean };
