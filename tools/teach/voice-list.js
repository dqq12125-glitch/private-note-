// 回声岛 · 每座岛要录哪些话（tools/teach/voice.py 照它录，tests/teach-voice.test.js 照它查）。合同 tools/teach/TEACH.md §13。
//
//   node tools/teach/voice-list.js <en|es|ja|zh>          → JSON：{ lang, clips: [{ v 声音, k 文件名, t 念的字, r: [[字, 读音]…] | null, kind, u, aud? }], clash, unread, early? }
//                                                           aud: 'adult' = 只有成年人那一版的课要用的，都排在最后
//   node tools/teach/voice-list.js <语言> --count         → 只数一数
//   require('./voice-list.js').list(语言)                 → 同上；list(语言, { noShow: 1 }) 不算对话里亮给人看的那几张卡（最慢的一段），ask-check.js 只查有没有录音用
//
// 声音：'f'、'm' = 教的两个声音（女、男）；别的 = 说话的人（sam、costa…，编号照 units[].cast），一个人一个声音。
// 教的两个声音念：回声、句子、看一眼的例子、要听懂的话、自己的词（连形式）、数、人名、字母，空格填好的句子，拼句子的字块。
// 说话的人念：自己的每句话（有 v 的念 v）。带 {COUNTRY} 这种空格的分两段：那个词一段、别的字一段（teach/dialog.js 的 voice）。
// 这些字全部由真的 teach/course.js、teach/dialog.js 算出来，不另写一套。带学的人自己名字的句子录不了（名字每个人不一样）。
// u = 第一次要用它的岛。第 0、1 座岛的跟着安装包走（assets/teach/voice），后面的一座岛一个文件、快到了才下（teach/units.js）。
// 第 2 座岛起，说话的人的声音编号后面带岛号（lucy6 = 第 6 座岛的 Lucy，和第 1 座岛的 lucy 不是一个人）。
// 字块的写法：掉头去尾的标点（tile()）。同一个字块在不同句子里读音不一样的（一 yī / yí / yì、何 なん / なに）只录单念的那个。
'use strict';
const path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const { key, norm } = require('../voice/key.js');
const Z = require('./lib/src.js');
const LANGS = ['en', 'es', 'ja', 'zh'];

const arr = x => (Array.isArray(x) ? x : x ? [x] : []);
const bare = s => String(s).replace(/[^\p{L}\p{N}]/gu, '');
const tile = s => String(s).replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const ALONE = { zh: { 一: 'yī', 不: 'bù' }, ja: { 何: 'なん' } };          // 单个字块自己念的时候

// 一句话（text）的读音：照 pieces（[字, 编号, 读音]…）一块一块对上去；对不上的字单独一段，读音是空的
function readBy(text, pieces) {
  const want = bare(text), out = []; let i = 0, at = 0, raw = '';
  const list = pieces.map(q => [bare(q[0]), q[2]]).filter(q => q[0]);
  const flush = () => { if (raw) out.push([raw, '']); raw = ''; };
  while (at < want.length) {
    let j = i; while (j < list.length && !want.startsWith(list[j][0], at)) j++;
    if (j < list.length) { flush(); out.push([list[j][0], list[j][1] || '']); at += list[j][0].length; i = j + 1; } else { raw += want[at]; at++; }
  }
  flush(); return out;
}

// 课分两版（孩子和 13–17 岁、成年人）：先照孩子那一版列，一条不变；成年人那一版另列一遍，多出来的接在后面，标上 aud: 'adult'。
// 两版都用、成年人用得更早的（那段录音分在后面岛的文件里），孩子那一条不动，另记在 early 里：[{ v, k, u 成年人第一次要用它的岛 }]
function list(lang, o) {
  const Course = require(path.join(ROOT, 'teach/course.js'));
  const file = path.join(ROOT, 'teach/data', lang + '.js'); delete require.cache[require.resolve(file)]; require(file);
  const D = globalThis.TEACH_DATA[lang], kid = Course.wrap(D), young = one(lang, kid, o); if (!D.adult) return young;
  const old = one(lang, Course.wrap(D, 'adult'), o, kid.data), have = new Map(young.clips.map(c => [c.v + '/' + c.k, c])), said = new Set(young.clash.concat(young.unread).map(x => x.join('|'))), more = xs => xs.filter(x => !said.has(x.join('|')));
  const add = old.clips.filter(c => !have.has(c.v + '/' + c.k)).map(c => Object.assign(c, { aud: 'adult' })), early = old.clips.filter(c => { const h = have.get(c.v + '/' + c.k); return h && c.u < h.u; }).map(c => ({ v: c.v, k: c.k, u: c.u }));
  return { lang, clips: young.clips.concat(add), clash: young.clash.concat(more(old.clash)), unread: young.unread.concat(more(old.unread)), early };
}
// was：只列和这一版不一样的（新句子、换了几样的对话）
function one(lang, C, o, was) {
  const Dialog = require(path.join(ROOT, 'teach/dialog.js')), D = C.data, cj = lang === 'ja' || lang === 'zh';
  const clips = new Map(), clash = [], unread = [];
  const flat = r => (r || []).map(x => x[1]).join('').replace(/\s+/g, '');
  let cur = 0;                                                                                  // 现在这一条是哪座岛的
  const zOf = e => Math.max(0, parseInt(e && e.lesson, 10) || 0), ownZ = {}, tz = (tid, T) => (T.lesson ? zOf(T) : parseInt(tid.split('.')[1], 10) || 0);
  for (let z = 0; z < 13; z++) { let N; try { N = Z.needOwn(z); } catch (e) { break; } Object.values(N).forEach(ids => ids.forEach(id => { if (!(id in ownZ)) ownZ[id] = z; })); }
  // needOwn 不列的（性格、状态、每门语言自己挑的地方：高、忙、コンビニ）：照计划里它是哪座岛的概念，不能当成第 0 座岛的（安装包里没有那段录音）
  const PC = Z.plan().C, wz = id => (id in ownZ ? ownZ[id] : PC[id] ? PC[id].z : 0), last = Math.max(0, ...D.units.map(u => u.z));
  // 词的另一种形式（3歳、3人）：第一次有句子用到 {N:sai} 的那座岛才要，不跟着「3」走
  const formZ = {}; { const see = (t, z) => String(t || '').replace(/\{([A-Z]+)\d?:([a-z]+)\}/g, (m, c, f) => (Z.UNION[c] || [c.toLowerCase()]).forEach(x => { const q = x + ':' + f; formZ[q] = Math.min(q in formZ ? formZ[q] : 99, z); }));
    [D.items, D.lines, D.hear || {}].forEach(T => Object.values(T).forEach(e => [e].concat(Object.values(e.alt || {})).forEach(x => see(x.t, zOf(e)))));
    Object.entries(D.talks).forEach(([tid, T]) => Object.values(T.nodes).forEach(n => [].concat(n.say || [], n.react || [], n.openq || []).forEach(s => { see(s.t, tz(tid, T)); see(s.v, tz(tid, T)); }))); }
  function add(v, t, r, kind) {
    t = norm(t); if (!t || /[{}]/.test(t) || !bare(t)) return;
    const k = key(t), id = v + '/' + k, old = clips.get(id);
    if (cj && (!r || r.some(x => !x[1]))) {
      r = (r || [[bare(t), '']]).map(x => (x[1] ? x : [x[0], lang === 'ja' && /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u.test(x[0]) ? x[0] : '']));
      if (r.some(x => !x[1])) unread.push([v, t]);
    }
    if (old) { old.u = Math.min(old.u, cur); if (old.t !== t) clash.push(['同一个文件名', v, old.t, t]); else if (cj && kind !== 'tile' && flat(old.r) !== flat(r)) clash.push(['读音不一样', v, t, flat(old.r), flat(r)]); return; }
    clips.set(id, { v, k, t, r: cj ? r : null, kind, u: cur });
  }
  const both = (t, r, kind) => ['f', 'm'].forEach(v => add(v, t, r, kind));
  const known = new Map(); Object.values(D.own).forEach(c => Object.values(c).forEach(w => [[w.t, w.r]].concat(Object.values(w.f || {}).filter(Array.isArray)).forEach(x => { if (x[1] && !known.has(bare(x[0]))) known.set(bare(x[0]), x[1]); })));
  const pr = p => arr(p).map(q => [bare(q[0]), q[2] || (cj && known.get(bare(q[0]))) || '']).filter(q => q[0]);      // 空格填上的那一块，读音在自己的词里

  /* ---------- 教的两个声音 ---------- */
  const entry = (e, kind) => { cur = zOf(e); [e].concat(Object.values(e.alt || {})).forEach(x => { if (!/\{/.test(x.t)) both(x.t, pr(x.p), kind); }); };
  const fresh = Object.keys(D.lines).filter(id => !was || !Object.prototype.propertyIsEnumerable.call(was.lines, id)).map(id => D.lines[id]), old = T => (was ? [] : Object.values(T)), tids = Object.keys(D.talks).filter(t => !was || D.talks[t] !== was.talks[t]);
  old(D.items).forEach(e => entry(e, 'item'));
  fresh.forEach(e => entry(e, 'line'));
  old(D.hear || {}).forEach(e => entry(e, 'hear'));
  if (!was) Object.entries(D.own).forEach(([cls, c]) => Object.keys(c).forEach(id => {
    const w = c[id], z0 = Math.min(last, wz(id)); cur = z0;
    both(w.t, [[bare(w.t), w.r || '']], 'own');
    Object.entries(w.f || {}).forEach(([k, f]) => { cur = Math.min(last, Math.max(z0, formZ[cls + ':' + k] || 0)); const t = Array.isArray(f) ? f[0] : f, r = Array.isArray(f) ? f[1] : ''; both(t, [[bare(t), r]], 'own'); });
  }));
  cur = 0; if (!was) (D.letters || []).forEach(x => both(x.t, [[x.t, x.r]], 'letter'));

  // 空格填好的句子：真的让对话那一块去填（TeachDialog 的 show / cards）
  const fill = (t, p, own) => {                                                                // 借一句假的岛民的话，把空格填上
    const d = Dialog.create({ id: 'x', who: 'sam', start: 'a', nodes: { a: { say: [{ id: 'a', t, p }] } } }, { course: C, own }), s = d.turn() && d.turn().say; return s && s.t ? s : null;
  };
  const ids = cls => Object.keys(C.own(cls)), slotOf = t => [...String(t).matchAll(/\{([A-Z]+)\d?(?::[A-Za-z]+)?\}/g)].map(m => m[1]);
  const ALL = { COUNTRY: ids('COUNTRY'), LANG: ids('LANG'), N: ids('N'), COLOUR: ids('COLOUR'), WORD: ids('WORD') };   // 这几类每个都录；东西（THING）只录用得到的
  old(D.items).concat(fresh).forEach(e => {
    const s = slotOf(e.t); if (s.length !== 1 || !ALL[s[0]]) return;
    // 中文的年纪是 {N:m}岁（两岁）：只有二有另一种样子，别的数照原样念（三岁）。块、个、点那几条也是这样写的，一直只列了「两」那一句，要不要全录另外定
    const plain = e.c === 'tell.age' && /\{N:m\}/.test(e.t) ? x => String(x).replace('{N:m}', '{N}') : null;
    ALL[s[0]].forEach(v => { cur = Math.min(last, Math.max(zOf(e), wz(v))); const x = fill(e.t, e.p, { [s[0]]: v }) || (plain && fill(plain(e.t), arr(e.p).map(q => [plain(q[0])].concat(q.slice(1))), { [s[0]]: v })); if (x) both(x.t, pr(x.p), 'fill'); });
  });
  const owns = [{}, { COUNTRY: 'country.brazil', LANG: 'lang.portuguese' }];
  let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (!(o && o.noShow)) tids.forEach(tid => {
    const T = D.talks[tid]; cur = tz(tid, T);
    Object.keys(T.nodes).forEach(k => owns.forEach(own => {
      const mk = () => Dialog.create(tid, { course: C, own, nodes: [k], rng }); let d = mk(); const t = d.turn(); if (!t || t.kind !== 'say') return;
      arr(d.show()).forEach(c => both(c.t, pr(c.p), 'show'));
      for (let n = 0; n < 4; n++) { d = mk(); arr(d.cards()).forEach(c => both(c.t, pr(c.p), 'show')); }
    }));
  });

  // 念的和写的不是同一句时（带名字的那句另写的 v）：这一句没有自己的小块，读音到别处找——别处一字不差的那一小句，
  // 再没有就一个词一个词找；一个词有两种读音的不猜，留着空让名单报出来
  const HOW = new Map(), WORDS = new Map(), more = (M, k, r) => { if (k && r) { const m = M.get(k) || M.set(k, new Map()).get(k), q = r.replace(/\s+/g, ''); if (!m.has(q)) m.set(q, r); } };
  const parts = t => String(t).match(/[^。！？!?…]+[。！？!?…]*/g) || [], learn = p => {
    let t = '', r = []; arr(p).forEach(q => { const b = bare(q[0]); if (/\{/.test(q[0]) || !b) { t = null; return; } more(WORDS, b, q[2]); if (t != null) { t += b; r.push([b, q[2] || '']); if (/[。！？!?…]$/.test(q[0])) { if (r.every(x => x[1])) HOW.set(t, HOW.get(t) || r); t = ''; r = []; } } else if (/[。！？!?…]$/.test(q[0])) { t = ''; r = []; } }); };
  if (cj) {
    [D.items, D.lines, D.hear || {}].forEach(T => Object.values(T).forEach(e => learn(e.p)));
    Object.values(D.talks).forEach(T => Object.values(T.nodes).forEach(n => [].concat(n.say || [], n.react || [], n.openq || []).forEach(s => learn(s.p))));
  }
  const look = (t, p) => {                                                                       // 一句话的读音；p 对得上就用 p 的
    const own1 = readBy(t, p); if (!cj || own1.every(x => x[1])) return own1;
    return [].concat(...parts(t).map(s => {
      const b = bare(s), a = readBy(s, p); if (!b) return []; if (a.every(x => x[1])) return a; if (HOW.has(b)) return HOW.get(b);
      const out = []; let i = 0; while (i < b.length) { let n = b.length - i; while (n && !WORDS.has(b.slice(i, i + n))) n--; if (!n) return a; const w = b.slice(i, i + n), m = WORDS.get(w); if (m.size > 1) return a; out.push([w, [...m.values()][0]]); i += n; } return out;
    }));
  };

  /* ---------- 说话的人 ---------- */
  tids.forEach(tid => {
    const T = D.talks[tid], z = tz(tid, T), vo = who => (z > 1 ? who + z : who);
    Object.keys(T.nodes).forEach(k => {
      const n = T.nodes[k];
      [].concat(n.say || [], n.react || [], n.openq || []).forEach(s => {
        const one = Object.assign({}, s); delete one.if; delete one.ifnot;
        const cls = slotOf(s.t).filter(c => c !== 'NAME' && c !== 'WHO')[0], vals = cls ? ids(cls) : [''];
        vals.forEach(v => {
          cur = Math.min(last, Math.max(z, v ? wz(v) : 0));
          const own = { name: 'Qq' }; if (cls) own[cls] = v;
          const d = Dialog.create({ id: tid, who: T.who, start: 'a', nodes: { a: { say: [one] } } }, { course: C, own }), x = d.turn().say; if (!x || !x.voice.length) return;
          if (x.who !== (s.who || T.who)) throw new Error('说话的人不对：' + tid + '.' + s.id);
          const p = arr(x.p).length ? x.p : arr(s.p);
          x.voice.forEach(q => { const w = C.word(q.id); if (w && cls) { const r = cj ? [[bare(q.t), [w].concat(Object.values(w.f || {}).map(f => ({ t: f[0], r: f[1] }))).find(y => y.t === q.t).r]] : null; add(vo(x.who), q.t, r, 'word'); } else add(vo(x.who), q.t, look(q.t, p), 'say'); });
        });
      });
    });
  });

  // 「一分钟说说你自己」：回声博士问的几句（teach/minute.js）。头三句第 1 座岛就问，后三句到了那座岛才问
  if (!was) {
    const M = require(path.join(ROOT, 'teach/minute.js')), at = {}; M.AT.slice().reverse().forEach(z => M.asks(lang, z).forEach(q => { at[q.t] = z; }));
    M.lines().filter(q => q.lang === lang).forEach(q => { cur = Math.min(last, at[q.text] || 0); add(q.speaker, q.text, look(q.text, []), 'minute'); });
  }

  /* ---------- 拼句子的字块 ---------- */
  const tiles = new Map(), tileZ = new Map();
  fresh.concat(old(D.items), old(D.hear || {})).forEach(e => [e].concat(Object.values(e.alt || {})).forEach(x => arr(x.seg).forEach((g, i) => {
    if (/\{/.test(g)) return; const t = tile(g); if (!t) return; const r = String((x.r || [])[i] || '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}ー]+$/gu, ''), m = tiles.get(t) || {}; m[r] = (m[r] || 0) + 1; tiles.set(t, m); tileZ.set(t, Math.min(tileZ.has(t) ? tileZ.get(t) : 99, zOf(e)));
  })));
  tiles.forEach((m, t) => { cur = tileZ.get(t); both(t, [[bare(t), (ALONE[lang] || {})[t] || Object.keys(m).sort((a, b) => m[b] - m[a])[0]]], 'tile'); });

  return { lang, clips: [...clips.values()], clash, unread };
}
module.exports = { list, tile, readBy, LANGS };

if (require.main === module) {
  const a = process.argv.slice(2), L = a.filter(x => LANGS.includes(x)); if (!L.length) { console.error('要写语言：' + LANGS.join(' / ')); process.exit(1); }
  if (a.includes('--count')) L.forEach(l => {
    const x = list(l), n = {}; x.clips.forEach(c => { const g = c.v === 'f' || c.v === 'm' ? c.v + ':' + c.kind : c.v; n[g] = (n[g] || 0) + 1; n['岛' + c.u] = (n['岛' + c.u] || 0) + 1; });
    console.log(l, x.clips.length, JSON.stringify(n)); x.clash.forEach(c => console.log('  撞：', c.join(' | '))); x.unread.forEach(c => console.log('  没有读音：', c.join(' | ')));
  }); else process.stdout.write(JSON.stringify(list(L[0])));
}
