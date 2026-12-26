// 成年人那一份（lang/<语言>/adult.json）：在内存里盖到课程上，写进临时文件夹，再用原来的 check.js 和打分把它考一遍。不改课程的任何文件
//   node tools/teach/adult-check.js en 2 --quick  这座岛的样子、编号、各种界面的意思，不打分（半分钟到一分钟）
//   node tools/teach/adult-check.js en            改到的岛一座一座都这样看（好几分钟）
//   node tools/teach/adult-check.js en 2.1        这一节再加上打分（en 2 就是整座岛）
//   node tools/teach/adult-check.js en --nodes    换过答案的每一格：大人的、孩子的两种说法都要算对
//   node tools/teach/adult-check.js en --list     打出换了的句子、改了的几格，还有写错的编号（马上就好）
//   node tools/teach/adult-check.js en --left     大人的课里还剩哪些上学的话
//
// adult.json 的样子（没写到的都和孩子的一样）：
//   lines  新句子。和 uNN.json 的 lines 一个样，role 写它顶替的那一句的
//   swap   { 旧编号: 新编号 }  这一节练的句子换掉：换的地方有 lines、look 的 ex / ask、回声的 ex、probe、对话里的 you
//   you    { "对话/格": 编号 }  这一格的示范答案。写了就按它，不跟着 swap 走；还要用的旧句留在这一节里当 talk，不会随机抽到
//   want   { "对话/格": 概念 }  屏幕上「你想说什么」，要跟新的示范答案对得上
//   take   { "对话/格": [概念] }  多收的说法，加在原来的后面：大人的、孩子的回答都算对
//   look   { "xx.look": { wrong, g … } }  看一看里跟着题目变的几样
//   hide   [编号]  大人不抽的句子；对话里还要用的只改成 talk
//   who    { 对话: { who, say: { 旧编号: 新的一句 } } }  换人说。新的一句有自己的编号，因为意思里的「他」要改成「她」
//   both   { 回声: [新句子] }  只给检查用，和 uNN.test.json 的 both 一样：让他说这个回声时，答这一句也对
// 意思放在 mean/<界面>/<语言>/adult.json，一个文件管 13 座岛
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const Z = require('./lib/src.js');
const PARTS = ['lang', 'lines', 'swap', 'you', 'want', 'take', 'look', 'hide', 'who', 'both'];
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch (e) { if (e.code === 'ENOENT') return null; throw new Error(path.basename(f) + ' 读不了：' + e.message); } };
const copy = x => JSON.parse(JSON.stringify(x));
const unitOf = id => +id.split('.')[1];
const cut = s => { const i = s.lastIndexOf('/'); return [s.slice(0, i), s.slice(i + 1)]; };

// 一门课的原样：{ units: { 0: … }, tests: { 0: … } }
function raw(lang) {
  const d = path.join(Z.HERE, 'lang', lang), units = {}, tests = {};
  for (let z = 0; z < 13; z++) { const u = read(path.join(d, `u${Z.pad2(z)}.json`)); if (!u) continue; units[z] = u; tests[z] = read(path.join(d, `u${Z.pad2(z)}.test.json`)) || {}; }
  return { units, tests };
}

// 把大人的一份盖上去，返回新的一套；写错的地方记在 errs 里。上课时怎么合，就照这里
function merge(R, A, errs) {
  const U = copy(R.units), T = copy(R.tests), E = (id, msg) => errs.push(`${id}  ${msg}`), at = {}, talks = {}, items = {}, looks = {}, seen = new Set();
  const index = () => { Object.keys(at).forEach(k => delete at[k]); Object.values(U).forEach(u => u.lines.forEach(x => { at[x.id] = { u, x }; })); };
  index(); Object.values(U).forEach(u => { u.talks.forEach(t => { talks[t.id] = t; Z.says(t).forEach(({ s }) => seen.add(t.id + '.' + s.id)); }); u.items.forEach(x => { items[x.id] = x; }); (u.look || []).forEach(x => { looks[x.id] = x; }); });
  Object.keys(A).forEach(k => { if (!PARTS.includes(k)) E(k, '不认得这一项'); });
  const fresh = {}, used = new Set(), node = s => { const [t, k] = cut(s), n = talks[t] && talks[t].nodes[k]; if (!n) E(s, '没有这一格'); return n; };
  (A.lines || []).forEach(x => { if (at[x.id] || items[x.id] || fresh[x.id]) E(x.id, '编号已经有了'); else if (!U[unitOf(x.id)]) E(x.id, '没有这座岛'); fresh[x.id] = x; });
  const keep = new Set(Object.values(A.you || {})), you0 = {}; Object.values(talks).forEach(t => Object.entries(t.nodes).forEach(([k, n]) => { if (n.you) you0[t.id + '/' + k] = n.you; }));
  // 换句子
  Object.entries(A.swap || {}).forEach(([a, b]) => {
    const o = at[a]; if (!o) return E(a, '要换掉的句子不在课里'); const f = fresh[b], old = at[b]; if (!f && !old) return E(b, '换上去的句子没有写');
    if (f) { used.add(b); if (unitOf(b) !== o.u.unit || f.lesson !== o.x.lesson) E(b, `和 ${a} 不在同一节`); if (f.role !== o.x.role) E(b, `role 应该是 ${o.x.role}，和 ${a} 一样`); }
    else if (o.x.role !== 'talk' && (old.u !== o.u || old.x.lesson !== o.x.lesson)) E(b, `是别的一节的句子，顶不了 ${a}（${o.x.role}）`);
    const L = o.u.lines, i = L.indexOf(o.x); if (f) L.splice(i, 1, f); else { L.splice(i, 1); if (o.x.role !== 'talk') old.x.role = o.x.role; }   // 顶上来的旧句子接它的位置
    if (keep.has(a)) L.push(Object.assign(copy(o.x), { role: 'talk' }));
    const r = v => v === a ? b : v;
    (o.u.look || []).forEach(k => { k.ex = k.ex.map(r); k.ask = r(k.ask); }); o.u.items.forEach(x => { if (x.ex === a) x.ex = b; }); if (o.u.probe) o.u.probe = o.u.probe.map(p => p.map(r));
    Object.values(talks).forEach(t => Object.values(t.nodes).forEach(n => { if (n.you === a) n.you = b; }));
    // 考题跟着编号走：换掉的句子不考了
    Object.values(T).forEach(t => { if (!keep.has(a)) delete t[a]; Object.keys(t.both || {}).forEach(k => { t.both[k] = t.both[k].filter(v => v !== a || keep.has(a)); }); });
  });
  Object.values(fresh).filter(x => !used.has(x.id) && U[unitOf(x.id)]).forEach(x => { if (!keep.has(x.id)) E(x.id, '写了没用上'); if (x.role !== 'talk') E(x.id, '只在对话里用的句子，role 写 talk'); U[unitOf(x.id)].lines.push(x); });
  index();
  // 对话
  Object.entries(A.you || {}).forEach(([s, id]) => { const n = node(s); if (!n) return; if (!at[id] && !items[id]) return E(s, `${id} 不存在`); n.you = id; });
  Object.entries(A.want || {}).forEach(([s, c]) => { const n = node(s); if (n) n.want = c; });
  Object.entries(A.take || {}).forEach(([s, L]) => { const n = node(s); if (n) L.forEach(c => { if ((n.take = n.take || []).includes(c)) E(s, `${c} 本来就收，不用再写`); else n.take.push(c); }); });
  Object.entries(A.look || {}).forEach(([id, v]) => { if (looks[id]) Object.assign(looks[id], v); else E(id, '没有这个「看一看」'); });
  Object.entries(A.who || {}).forEach(([id, v]) => {
    const t = talks[id]; if (!t) return E(id, '没有这段对话'); if (v.who) t.who = v.who; const S = v.say || {}, done = new Set();
    const put = s => { const n = S[s.id]; if (!n) return s; done.add(s.id); if (!n.id || seen.has(id + '.' + n.id)) E(id + '.' + s.id, '新的一句要有自己的编号'); const o = copy(n); ['if', 'ifnot'].forEach(k => { if (s[k] !== undefined && o[k] === undefined) o[k] = s[k]; }); return o; };
    Object.values(t.nodes).forEach(n => { if (n.say) n.say = n.say.map(put); if (n.react) n.react = n.react.map(put); if (n.openq) n.openq = put(n.openq); }); Object.keys(S).forEach(k => { if (!done.has(k)) E(id + '.' + k, '这段对话里没有这一句'); });
  });
  Object.entries(A.both || {}).forEach(([id, L]) => { const z = unitOf((L[0] || '')), b = T[z] && (T[z].both = T[z].both || {}); if (!items[id] || !b) return E(id, 'both 写错了'); L.forEach(v => { if (!fresh[v]) E(v, 'both 里只写新句子'); }); b[id] = (b[id] || []).concat(L); });
  // 藏起来：对话还要用的留着当 talk
  const need = new Set(); Object.values(talks).forEach(t => Object.values(t.nodes).forEach(n => { if (n.you) need.add(n.you); }));
  (A.hide || []).forEach(id => { const o = at[id]; if (!o) return E(id, '要藏的句子不在课里'); if (need.has(id)) { if (o.x.role === 'talk') E(id, '本来就只在对话里，不用藏'); o.x.role = 'talk'; } else { o.u.lines.splice(o.u.lines.indexOf(o.x), 1); Object.values(T).forEach(t => { delete t[id]; Object.keys(t.both || {}).forEach(k => { t.both[k] = t.both[k].filter(v => v !== id); }); }); } });
  index();
  // 换掉、藏掉的句子别处还提到没有
  Object.values(U).forEach(u => { const has = id => at[id] || items[id]; (u.look || []).forEach(k => k.ex.concat(k.ask).forEach(id => { if (!has(id)) E(k.id, `还提到 ${id}`); })); u.items.forEach(x => { if (x.ex && !has(x.ex)) E(x.id, `例句 ${x.ex} 不见了`); }); (u.probe || []).forEach(p => p.forEach(id => { if (!has(id)) E(id, '水平检测还在用'); })); });
  const changed = []; Object.values(talks).forEach(t => Object.entries(t.nodes).forEach(([k, n]) => { const s = t.id + '/' + k; if (n.you !== you0[s] || (A.take || {})[s]) changed.push({ s, t, k, n, old: you0[s] }); }));
  return { units: U, tests: T, changed, at, items };
}

// 换了人说，计划（spine.json）里写的人也得跟着换：这一节的 who、差事的 who、差事最后那句是谁喊的。只改内存里的
function recast(M, A) {
  const P = Z.plan(), out = []; Object.entries(A.who || {}).forEach(([id, v]) => {
    const t = Object.values(M.units).flatMap(u => u.talks).find(q => q.id === id); if (!t) return; const l = P.lesson(unitOf(id), t.lesson), put = (o, w, n) => { if (o && o.who !== w) { out.push(`${unitOf(id)}.${t.lesson} ${n}：${o.who} → ${w}`); o.who = w; } };
    if (v.who && t.kind === 'lesson') put(l, v.who, 'who'); if (v.who && t.kind === 'use') put(l.errand, v.who, 'errand.who'); const q = Object.values(t.nodes).find(n => n.openq); if (q) put((l.errand || {}).next, q.openq.who, 'errand.next.who');
  }); return out;
}

// 合好的一份写进临时文件夹：check.js 和打分的线程都从那里读
function write(lang, M, dir) {
  const d = path.join(dir, 'lang', lang), J = (f, o) => fs.writeFileSync(f, JSON.stringify(o)); fs.mkdirSync(d, { recursive: true });
  Z.LANGS.forEach(l => { fs.mkdirSync(path.join(dir, 'lang', l), { recursive: true }); ['own.json', 'glue.json'].forEach(f => { const s = path.join(Z.HERE, 'lang', l, f); if (fs.existsSync(s)) fs.copyFileSync(s, path.join(dir, 'lang', l, f)); }); });
  Object.keys(M.units).forEach(z => { J(path.join(d, `u${Z.pad2(z)}.json`), M.units[z]); J(path.join(d, `u${Z.pad2(z)}.test.json`), M.tests[z]); });
  const X = Z.source(lang, { src: dir }), left = {};
  Z.pairs(lang).forEach(m => {
    const b = path.join(Z.HERE, 'mean', m), o = path.join(dir, 'mean', m); fs.mkdirSync(path.join(o, lang), { recursive: true }); ['spine.json', 'own.json', lang + '/glue.json'].forEach(f => { if (fs.existsSync(path.join(b, f))) fs.copyFileSync(path.join(b, f), path.join(o, f)); });
    const A = read(path.join(b, lang, 'adult.json')) || {}, hit = new Set();
    X.zs.forEach(z => { const F = read(path.join(b, lang, `u${Z.pad2(z)}.json`)); if (!F) return; const need = Z.needMean(X, z); Object.keys(F).forEach(id => { if (!need[id]) delete F[id]; }); Object.keys(A).forEach(id => { if (need[id]) { F[id] = A[id]; hit.add(id); } }); J(path.join(o, lang, `u${Z.pad2(z)}.json`), F); });
    left[m] = Object.keys(A).filter(id => !hit.has(id));
  });
  return left;
}

async function main() {
  const A = process.argv.slice(2), has = k => { const i = A.indexOf(k); if (i >= 0) A.splice(i, 1); return i >= 0; }, nodes = has('--nodes'), list = has('--list'), leftOver = has('--left'), quick = has('--quick'), lang = A[0];
  if (!Z.LANGS.includes(lang)) { console.error('用法：node tools/teach/adult-check.js <en|es|ja|zh> [岛[.节]] [--quick] [--nodes] [--list] [--left]'); process.exit(2); }
  const D = read(path.join(Z.HERE, 'lang', lang, 'adult.json')); if (!D) { console.error(`没有 tools/teach/lang/${lang}/adult.json`); process.exit(2); }
  const errs = [], R = raw(lang), M = merge(R, D, errs), txt = id => { const x = M.items[id] || (M.at[id] || {}).x || Object.values(R.units).flatMap(u => u.lines).find(q => q.id === id); return x ? x.t : id; };
  const cast = recast(M, D); if (D.lang !== lang) errs.push('lang 写错了');
  if (list) { cast.forEach(s => console.log('计划里要跟着换的人  ' + s)); Object.entries(D.swap || {}).forEach(([a, b]) => console.log(`${a}  ${txt(a)}  →  ${txt(b)}`)); M.changed.forEach(({ s, n, old }) => console.log(`${s}  ${n.want}  ${txt(old)}  →  ${txt(n.you)}`)); if (errs.length) console.log(errs.map(q => '✗ ' + q).join('\n')); return; }
  if (leftOver) { const w = { en: /school|student|teacher|class|homework/i, es: /escuela|estudiante|maestr|clase|tarea/i, ja: /学校|学生|先生|宿題|授業/, zh: /学校|学生|老师|上学|放学|作业/ }[lang]; Object.values(M.units).forEach(u => u.lines.forEach(x => { if (w.test(x.t)) console.log(`${x.id}  ${x.role}  ${x.t}`); })); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-adult-')), C = require('./check.js'); let bad = 0;
  const say = (h, L) => { if (L.length) { console.log(`\n${h}`); L.forEach(s => console.log('  ' + s)); } };
  try {
    const left = write(lang, M, dir); Object.entries(left).forEach(([m, L]) => L.forEach(id => errs.push(`mean/${m}/${lang}/adult.json 里的 ${id} 用不上`)));
    // 孩子那份本来就有的不算；它平时是干净的，所以有问题才去比
    const key = e => [e.code, e.id, e.msg].join('|'), line = e => `${e.lv === 'error' ? '✗' : '提醒'} ${e.les} ${e.id} [${e.code}] ${e.msg}${e.fix ? '  → ' + e.fix : ''}`;
    const sum = async (h, L, base) => { if (L.length) { const old = new Set((await base()).map(key)); L = L.filter(e => !old.has(key(e))); } bad += L.filter(e => e.lv === 'error').length; say(h, L.map(line)); };
    if (nodes) {
      const J = require('./lib/judge.js'), S = J.setup(lang, { src: dir }); let n = 0;
      M.changed.forEach(({ s, t, n: q, old }) => { const z = unitOf(t.id), i = t.kind === 'island' || t.kind === 'again' ? 5 : t.lesson, acc = S.take(q.take || [], z * 5 + i - 1).concat((q.plus || []).map(p => ({ t: p, id: '' }))); [...new Set([q.you, old])].forEach(id => J.samples(S, txt(id), z * 5 + i - 1, false, S.whoOf(t.who)).forEach(v => { n++; const r = S.ask(v, acc, z, S.whoOf(t.who)); if (r.band !== 'clear') { bad++; console.log(`  ✗ ${s}  ${id === old ? '孩子的' : '大人的'}回答「${v}」没算对（${r.band} ${Math.round(r.score || 0)}${r.err ? ' ' + r.err : ''}）`); } })); });
      console.log(`${lang}：${M.changed.length} 格，${n} 个回答考过`);
    } else if (A[1] && !quick) {
      const [z, i] = A[1].split('.'), o = { unit: +z }; if (i) o.lesson = +i;
      const a = await C.full(lang, Object.assign({ src: dir }, o)); await sum(`${lang} ${A[1]}`, a.list, async () => (await C.full(lang, o)).list); console.log(`${lang} ${A[1]}：考了 ${a.judged || 0} 个回答`);
    } else {
      const zs = [...new Set(Object.keys(D).flatMap(k => k === 'lang' ? [] : k === 'lines' ? D.lines.map(x => x.id) : Array.isArray(D[k]) ? D[k] : Object.keys(D[k])).map(unitOf))].filter(z => z >= 0).sort((a, b) => a - b).filter(z => !A[1] || z === +A[1].split('.')[0]), W = require('./lib/walk.js'), walk = W.walk;
      for (const z of zs) { const o = { unit: z }; await sum(`${lang} ${z}`, C.check(lang, Object.assign({ src: dir }, o)).list.filter(e => e.msg.indexOf('meanings not finished') < 0), () => C.check(lang, o).list); }
      W.walk = () => [];                                   // 意思和练几遍没有关系，不用再走一遍课
      for (const m of Z.pairs(lang).filter(q => q !== 'en')) for (const z of zs) { const o = { unit: z, mean: m }; await sum(`${lang} ${z} 的意思：${m}`, C.check(lang, Object.assign({ src: dir }, o)).list, () => C.check(lang, o).list); } W.walk = walk; console.log(`${lang}：看了 ${zs.length} 座岛（${zs.join(' ')}）`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  bad += errs.length; say('adult.json', errs.map(s => '✗ ' + s)); console.log(`\n${lang}：${bad ? '✗ ' + bad + ' 处要改' : '✓ 没有新问题'}（新句子 ${(D.lines || []).length}，换 ${Object.keys(D.swap || {}).length}，藏 ${(D.hide || []).length}）`); process.exitCode = bad ? 1 : 0;
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
module.exports = { raw, merge, recast, unitOf };
