// 对战和大世界里亮出来的每一题，字和意思对不对得上（teach/bridge.js、monsters.js、world.js、story.js；合同 TEACH.md §11、§12）
// 运行：node tools/teach/mean-check.js en            这门课、每种界面语言（约一分钟）
//       node tools/teach/mean-check.js en zh         只查一种界面语言
//       --quick 只查几包（几秒，tests/teach-mean.test.js 用的就是它）   --code <文件夹> 代码从那里拿（没有的还用这里的），比改之前、之后用
//       --fill 界面是葡语、西语时，带空格的每一条把每个词填进去全列出来（冠词、介词、动词变得对不对，加了新词、新句子要读一遍）
//       --adult 查成年人那一版的课（不写就是孩子和 13–17 岁那一版；两版都要过）
//       --json 给脚本用   --course 把课里写得不对的全列出来（平常只列前几条）
// 不开浏览器：四座岛的课 + 固定的随机数 + 几种学的人（上完第 1 节、第 1 座岛、一半、全部；有没有名字、说自己是男是女），
// 每个节数都看一遍（有的停在下一节的上半节）；学的人轮着换国家，轮到「你是巴西人吗」答「不是」里的那一国。
// 出题走真的代码（从源文件里切下来跑），对不对只看课里写的：这几个字在课里是哪一条、那一条是什么意思，不问桥自己。
// 有错退出码 1；「提醒」不拦。「课里的字 word」（句子里有一块点开没有意思，小词 glue.json 也算）也是退出码 1。每样错的代号：
//   text 课里没有这句          mean 意思不是这句的           swap 意思是对答的另一半的    empty 意思空着      blank 剩着空格、花括号
//   right 标着对的不是对的     also 错的选项其实也对         few 选项不够或者重了         credit 记到别的回声上  voice 念的是别的一句
//   score 拿别的一句的说法打分  taught 拿没教过的来问        other 村民的题被换成了别的一题
//   ask 这一处离了前情不能单独问（该答的是「再说一遍」「不知道」；一样的问话别处要的是另一个答法；不是问话却答「对 / 不对」）
// 提醒：part 错的选项是对的意思的一截   family 错的选项和答案是同一类的（笔 / 包）   fix 错的选项是「再说一遍」这种，回什么都行   self 大招凑不出，问的答的是同一句
'use strict';
const path = require('path'), fs = require('fs');
const ROOT = path.join(__dirname, '..', '..');
const Course = require(ROOT + '/teach/course.js'), Mean = require(ROOT + '/teach/mean.js'), Know = require(ROOT + '/teach/know.js');
const LANGS = ['en', 'es', 'ja', 'zh'], NOTE = new Set(['part', 'family', 'fix', 'self']);
const SLOT = /\{([A-Z]+)(\d?)(?::([A-Za-z]+))?\}/g, LEFT = /\{|\}|_{2,}|undefined|null|NaN|\[object/;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const flat = s => String(s == null ? '' : s).normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const key = s => Mean.key(s) || flat(s);
const arr = v => (Array.isArray(v) ? v : v == null ? [] : [v]);
const rngOf = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- 课里写的：几个字 → 是哪一条、什么意思 ---------- */
function book(C) {
  const D = C.data, plain = new Map(), gaps = [], nodes = {}, seen = new Map();
  const names = Object.keys(C.own('name')).concat(Object.keys(C.own('who')));
  const wordsOf = {};                                      // 类 → [[写法, 编号]]
  const formsOf = (cls, form) => {
    const k = cls + ':' + (form || ''); if (wordsOf[k]) return wordsOf[k];
    const own = cls === 'NAME' ? Object.assign({}, C.own('name'), C.own('who')) : C.own(cls);
    return (wordsOf[k] = Object.keys(own).map(id => { const w = own[id], v = form && w.f && w.f[form]; return [v ? arr(v)[0] : w.t, id]; }));
  };
  const add = (id, type, t) => {
    if (!t) return;
    if (!/\{/.test(t)) { const L = plain.get(t) || []; if (!L.some(x => x.id === id)) L.push({ id, type, got: {} }); plain.set(t, L); return; }
    const slots = []; let re = '', at = 0;   // 先照词的写法认，不然两个空格的分不开（「{N:ji}{N2:fun}です」「Los fines de semana descanso」）
    t.replace(SLOT, (all, cls, n, form, i) => { re += esc(t.slice(at, i)) + (cls !== 'NAME' ? '(' + formsOf(cls, form).map(x => esc(x[0])).sort((a, b) => b.length - a.length).join('|') + '|.+?)' : '(.+?)'); at = i + all.length; slots.push([cls, n, form]); return ''; });
    gaps.push({ id, type, re: new RegExp('^' + re + esc(t.slice(at)) + '$', 'u'), slots, head: /^[¿¡]?\{/.test(t) });
  };
  const every = (id, type, e) => { add(id, type, e.t); Object.keys(e.alt || {}).forEach(k => add(id, type, e.alt[k].t)); };
  C.order.forEach(id => every(id, 'item', C.get(id)));
  Object.keys(D.lines).forEach(id => every(id, 'line', D.lines[id]));
  Object.keys(D.talks).forEach(tid => Object.keys(D.talks[tid].nodes).forEach(k => {
    const n = D.talks[tid].nodes[k];
    arr(n.say).forEach(s => { every(tid + '.' + s.id, 'say', s); nodes[tid + '.' + s.id] = { tid, k, n, kind: D.talks[tid].kind }; });
  }));
  // 这几个字对得上哪几条：[{ id, type, got: { NAME: [编号, 字] } }]；own：学的人自己的名字
  const find = (t, own) => {
    const kk = t + '\u0001' + ((own && own.name) || ''); if (seen.has(kk)) return seen.get(kk);
    const out = (plain.get(t) || []).slice(), lo = String(t).replace(/^([¿¡]?)(\p{Lu})/u, (_, a, b) => a + b.toLowerCase());
    gaps.forEach(g => [t].concat(g.head && lo !== t ? [lo] : []).some(t => {   // 空格开头的，填好以后句首大写了（Two, please.）：照原来的写法也认一遍
      const m = g.re.exec(t); if (!m) return false; const got = {}; let good = true;
      g.slots.forEach(([cls, n, form], i) => {
        const v = m[i + 1], w = formsOf(cls, form).find(x => x[0] === v) || (cls === 'NAME' && ((own && own.name === v) || v === 'Leo') ? [v, ''] : null);
        if (!w) good = false; else got[cls + n] = (got[cls + n] || []).concat([[w[1], v]]);
      });
      if (good) out.push({ id: g.id, type: g.type, got, t });
      return good;
    }));
    if (!out.length && /[.。]$/.test(t)) for (const x of [t.slice(0, -1), lo.slice(0, -1)]) if (plain.has(x)) { out.push(...plain.get(x)); break; }   // 一个词当选项时补了句号、大写了开头（my friend → My friend.，bridge.js 的 dress）
    seen.set(kk, out); return out;
  };
  // 一条写法（ok、plus 里的，带空格）能不能就是这几个字：空格里要真的是那一类的词，标点不管（先照词认，和上面 add 一样：「我{DAY}{ACT}」两个空格挨着，不照词认就分不开）
  const bare = s => String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}']+/gu, ' ').trim();
  const like = (tpl, t, own) => {
    const slots = [], re = String(tpl).split(/(\{[A-Z]+\d?(?::[A-Za-z]+)?\})/).map(x => { const m = new RegExp(SLOT.source).exec(x); if (m) { slots.push([m[1], m[3]]); return '(' + (m[1] === 'NAME' ? '' : formsOf(m[1], m[3]).map(w => esc(bare(w[0]))).filter(Boolean).sort((a, b) => b.length - a.length).join('|') + '|') + '.+?)'; } const y = bare(x); return y ? (/^\s/.test(x) || /^[\p{L}]/u.test(x) ? ' ?' : '') + esc(y) + ' ?' : ' ?'; }).join('');
    const m = new RegExp('^' + re + '$', 'u').exec(bare(t));
    return !!m && slots.every(([cls, form], i) => { const v = m[i + 1].trim(); return (cls === 'NAME' && (v === 'leo' || (own && own.name && bare(own.name) === v))) || formsOf(cls, form).some(x => bare(x[0]) === v); });
  };
  const usesOf = id => (C.type(id) === 'say' ? [] : C.uses(id));
  return { C, find, like, nodes, names, usesOf };
}
// 这一条该是什么意思（空格填进去的那个词的意思）
function shouldBe(W, hit) {
  let s = W.of(hit.id); if (s == null) return [];
  if (hit.type === 'say') s = String(s).replace(/\s*(\([^()]*\)|（[^（）]*）)\s*$/, '') || s;   // 岛民的话：后面括号里是那一课当时的样子，在别处问不带（2026-12-23）
  if (hit.type === 'item' && Object.keys(hit.got).length) s = Mean.trim(s);   // 填好了：讲空格里放什么的括号不带
  const all = Object.keys(hit.got).reduce((a, k) => a.concat(hit.got[k]), []);
  // 葡语、西语：冠词、介词、动词跟着词变，正好等于课里一句的用那一句的意思（teach/mean.js 的 fill；拼得通不通另外查：下面的 lists）
  if (W.fill && hit.t) {
    const ws = [...String(W.course.get(hit.id).t).matchAll(SLOT)].map(x => { const g = hit.got[x[1] + x[2]]; return { cls: x[1], id: g ? g[0][0] : '', t: g ? g[0][1] : '{?}' }; });
    const L = [ws, ws.map(x => (/^(name|who)\./.test(x.id || '') ? Object.assign({}, x, { id: '' }) : x))].map(y => W.fill(hit.id, hit.t, y)); if (L[0] != null) return L.map(x => flat(hit.type === 'say' ? String(x).replace(/\s*(\([^()]*\)|（[^（）]*）)\s*$/, '') || x : x));
  }
  // 人名两种都对：这门课里有的人用译名，学的人自己的名字照原样
  return [([id, v]) => (id && W.show(id)) || v, ([id, v]) => (id && !/^(name|who)\./.test(id) && W.show(id)) || v].map(mOf => {
    let i = 0; return flat(s.replace(SLOT, (_, c, n) => { const g = hit.got[c + n]; return g ? mOf(g[0]) : '{?}'; }).replace(/___/g, () => (i < all.length ? mOf(all[i++]) : '___')));
  });
}

/* ---------- 真的代码：从源文件里切下来 ---------- */
function sources(dir) {
  const from = f => (dir && fs.existsSync(path.join(dir, f)) ? path.join(dir, f) : path.join(ROOT, f));
  const text = f => fs.readFileSync(from(f), 'utf8').replace(/\r/g, '');
  const cut = (s, a, b, off) => { const i = s.indexOf(a), j = i < 0 ? -1 : s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('源文件里找不到这一段了（tools/teach/mean-check.js 要跟着改）：' + a.trim()); return s.slice(i, j + (off || 0)); };
  const mon = text('monsters.js'), wld = text('world.js'), sto = text('story.js'), fn = (s, n) => cut(s, '  function ' + n + '(', '\n  }\n', 4);
  const bfile = from(dir && fs.existsSync(path.join(dir, 'bridge.js')) ? 'bridge.js' : 'teach/bridge.js');
  global.TeachMean = Mean; const BR = require(path.resolve(bfile));
  const npc = fn(wld, 'npcTalk'), q0 = npc.indexOf("if (n.role === 'quiz')");
  if (q0 < 0) throw new Error('world.js 的 npcTalk 里没有 quiz 那一支了');
  const mk = (args, body) => new Function(...args, body);
  return {
    BR,
    // 出招（小招、中招、辅助、大招）、改成听、防守：monsters.js
    battle: mk(['E', 'B', 'shuffle', 'CATCH_LINES', 'nm', 'me', 'rnd', 'SOFT', 'navigator'],
      (mon.includes('  const mustPick =') ? cut(mon, mon.includes('  const muted =') ? '  const muted =' : '  const mustPick =', '  function pickQ(') : '') +
      fn(mon, 'pickQ') + fn(mon, 'listenOpts') + fn(mon, 'meanOpts') + fn(mon, 'langDef') +
      'return { move(mv) {' + cut(mon, "    if (mv.tier === 0 && !mv.sup) { const p = pickQ('word')", '\n    // 新手照顾（t.g）') + '\nreturn t; }, listenOpts,' +
      'def(mvo) { let d; const G = true;' + cut(mon, '    let mv = mvo.tier === 0 && !mvo.sup ? 0 : 1', '\n    else if (mv === 0) {') + '\nreturn d; } };'),
    // 村民（问你一句、说一个词、说两句）、钓鱼、别的课换台词：world.js
    world: mk(['E', 'M', 'talk', 'tx', 'dailyDone', 'gloss', 'Date', 'I18N', 'langName', 'cw', 'ownText', 'langIsle', 'fill', 'picClash', 'hud', 'MG', 'coins', 'markDaily'],
      fn(wld, 'langPage') + "return { langPage, npc(n) { const z = M.z, w = { }, dk = 'd', P = (en, zh, x) => Object.assign({ who: 'x', en, zh }, x || {});" + npc.slice(q0, npc.lastIndexOf('  }')) + '},' +
      'fish() {' + cut(wld, '    const sr = E.src ? E.src(M.z)', '\n    let hooked = false;') + "\nreturn { it, opts: opts.map(o => ({ c: o.c, t: optTxt(o) })), q: { kind: 'word', w: sr.w, i: k, skill: 'hear' } }; } };"),
    // 挑战馆的雕像：story.js
    statue: mk(['C', 'z', 'w'], cut(sto, '    const sr = C.E.src ? C.E.src(z)', '\n    let ok = false;') + (/\bh = T && /.test(sto) ? '\nreturn { it, opts, q, d: h && h.d };' : "\nreturn { it, opts, q: { kind: 'dlg', w: sr.w, i: k } };")),   // 后一种是 2026-12-22 以前的（--code 比较用）
  };
}

/* ---------- 一种界面语言查一遍 ---------- */
const POINTS = [1, 2, 3, 5, 10, 99];                     // 上完几节：这几处三种人都看，别的节数一种人（换一种界面语言就换一种人）
// 别的回法平常说话也通的，不能当错的（只挑一看就通的，和桥里那张表分开写）：答的是这种 → 错的里不许有
const NATURAL = { 'greet.hello': ['ask.how', 'tell.name', 'meet.nice'], 'greet.morning': ['ask.how'], 'greet.evening': ['ask.how'], 'meet.reply': ['tell.name', 'say.thanks', 'me.too'], 'say.no': ['tell.from', 'say.thanks'], 'say.thanks': ['say.welcome', 'here.you', 'price.high'],
  'here.you': ['pay.card', 'price.high', 'say.yes'], 'price.high': ['pay.card', 'here.you', 'say.thanks'], 'that.all': ['want.x', 'say.yes'], 'say.yes': ['want.x', 'say.thanks'], 'me.too': ['feel.good', 'greet.hello'], 'ask.age': ['meet.nice', 'greet.hello', 'ask.hisname'],
  'have.kin': ['have.not', 'me.too', 'ask.age'], 'family.n': ['have.kin'], 'loc.there': ['loc.here', 'loc.near', 'go.straight'], 'loc.here': ['loc.there', 'loc.near', 'go.straight'], 'sure.do': ['say.yes'], 'thanks.much': ['sure.do', 'say.thanks', 'greet.bye'], 'say.little': ['say.yes', 'say.no', 'tell.speak'] };
function runOne(lang, ui, o, S, K0) {
  const C = K0.C, W = Mean.create({ course: C, lang: ui }), R = { tasks: 0, wrong: 0, notes: 0, by: {}, kinds: {}, off: {}, ex: {} };
  const first = cls => Object.keys(C.own(cls))[0];
  const lands = [first('country')].concat(...Object.keys(K0.nodes).filter(id => K0.nodes[id].n.want === 'say.no').map(id => arr(C.get(id).p).map(p => p[1]).filter(x => /^country\./.test(x)))).filter((x, i, L) => L.indexOf(x) === i);
  const people = [{ name: 'Ana', form: 'f', LANG: first('lang') }, {}, { name: 'Omar', form: 'm' }], turnOf = Math.max(0, uisOf(lang).indexOf(ui));
  const total = C.lessons.length, main = (o.quick ? [1, 5, 99] : POINTS).map(n => Math.min(n, total)), points = o.quick ? main.filter((n, i) => main.indexOf(n) === i) : Array.from({ length: total }, (_, i) => i + 1);
  const seeds = o.seeds || 1;
  points.forEach((nl, pi) => { for (let seed = 1; seed <= seeds; seed++) people.forEach((own, wi) => {
    if (o.quick ? (pi + wi) % 3 === 2 : !main.includes(nl) && (nl + turnOf + seed) % 3 !== wi) return;
    visit(nl, wi ? own : Object.assign({ COUNTRY: lands[(nl + turnOf + seed) % lands.length] }, own), seed * 7919 + nl * 131 + wi * 17 + turnOf * 1009, !main.includes(nl) && nl % 2 === 0);
  }); });
  return R;

  function visit(nl, own, seed, half) {
    const rng = rngOf(seed), rnd = n => Math.floor(rng() * n), shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const T = { teach: { v: 1, who: 'adult', own: Object.assign({}, own), done: {} }, settings: {} }; let now = 1e12;
    const K = Know.create(() => T.teach, { now: () => now, uses: id => C.uses(id) });
    C.lessons.slice(0, nl).forEach((l, i) => { now = 1e12 + i * 864e5; T.teach.done[l.id] = { a: 1, b: 1 }; l.items.forEach((id, j) => { K.mark(id, { skill: 'say', rung: 3, ok: true, help: j % 3, where: 'lesson' }); if (j % 2) K.mark(id, { skill: 'hear', rung: 2, ok: true, help: 2, where: 'lesson' }); }); });
    if (half && C.lessons[nl]) { const l = C.lessons[nl]; now += 864e5; T.teach.done[l.id] = { a: 1 }; l.items.slice(0, 3).forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); }   // 下一节只上了上半节
    now += 2 * 864e5;
    const said = [], tried = [], entries = new Set();
    const old = { bestScore: t => { tried.push(t); return { score: 0, heard: '', marks: [] }; } };
    const E = { S: Object.assign(T, { mon: { balls: 0 }, world: { z: 0 } }), W: [{}], RT: { scr: 'battle' }, save() {}, dayLog: () => ({}), speakMode: () => 'sr', kidMode: () => false, lang: lang === 'en' ? null : {}, SFX: { coin() {} }, toast() {},
      contentAdd: L => L.forEach(e => entries.add(e.t)), entryOf: t => (lang !== 'en' && entries.has(t) ? { t } : null) };
    const B = S.BR.create({ E, old, course: () => C, know: () => K, mean: () => W, own: () => T.teach.own, teach: () => T.teach, rng, say: x => { said.push(x); return Promise.resolve(true); },
      contentAdd: ids => ids.forEach(id => { const e = C.get(id); if (e && e.t) entries.add(e.t); }), t: k => k });
    Object.assign(E, B.fns); E.teach = B.api;
    const taught = new Set(B.T.taught()), ids = q => B.T.idsOf(q), mr = Math.random; Math.random = rng;
    let bad;                                               // 这一题的错：[[代号, 说明]]
    const say1 = (c, x) => { if (!bad.some(b => b[0] === c)) bad.push([c, x]); };
    const task = (kind, t, f) => {
      bad = []; try { f(); } catch (e) { say1('crash', e.stack.split('\n').slice(0, 3).join(' ')); }
      R.tasks++; R.kinds[kind] = (R.kinds[kind] || 0) + 1; const hard = bad.filter(b => !NOTE.has(b[0])); if (hard.length) { R.wrong++; R.off[kind] = (R.off[kind] || 0) + 1; } if (bad.length > hard.length) R.notes++;
      bad.forEach(([c, x]) => { R.by[c] = (R.by[c] || 0) + 1; const L = R.ex[c] = R.ex[c] || []; if (L.length < 40 && !L.some(e => e.t === t && e.kind === kind)) L.push({ ui, nl, kind, t, x }); });
    };
    /* ---- 对着课里写的看 ---- */
    const hits = t => K0.find(t, own), clean = (x, what) => { if (LEFT.test(String(x))) say1('blank', [what, x]); };
    // 字和意思是一对。te：说是课里哪一条；没说的就先认回声
    const pair = (t, m, te, other) => {
      clean(t, '原文'); const H = hits(t);
      if (!H.length) return say1('text', t);
      if (m == null || !String(m).trim()) return say1('empty', t);
      const L = te ? H.filter(h => h.id === te) : H.some(h => h.type === 'item' && !Object.keys(h.got).length) ? H.filter(h => h.type !== 'say') : H;
      if (!L.some(h => !Object.keys(h.got).length && /___/.test(W.of(h.id)))) clean(m, '意思');   // 课里的意思自己就空着一格的（听不清的那个数）：course() 列出来
      if (te && !L.length) return say1('text', [t, '不是', te]);
      if (L.some(h => shouldBe(W, h).includes(flat(m)))) return;
      say1(other && hits(other).some(h => shouldBe(W, h).includes(flat(m))) ? 'swap' : 'mean', [m, '该是', L.length ? W.of(L[0].id) : '?']);
    };
    // 选意思：正好一个对的，别的都不对
    const picks = (t, m, te, opts, pool) => {
      if (opts.length < 3 || new Set(opts.map(x => key(x.t))).size !== opts.length) say1('few', opts.map(x => x.t));
      const c = opts.filter(x => x.c); if (c.length !== 1 || !(flat(c[0].t) === flat(m) || hits(t).some(h => h.id === te && shouldBe(W, h).includes(flat(c[0].t))))) say1('right', opts.map(x => (x.c ? '对 ' : '') + x.t));
      const me = C.get(te) || {}, mk = K0.usesOf(te);
      opts.filter(x => !x.c).forEach(x => {
        if (x.t == null || !String(x.t).trim()) return say1('empty', '错的选项');
        clean(x.t, '选项'); if (key(x.t) === key(m) || hits(t).some(h => h.id === te && shouldBe(W, h).includes(flat(x.t)))) return say1('also', [m, '也对', x.t]);
        const it = pool.find(y => y[3] && flat(y[3].m) === flat(x.t)); if (!it) return;
        const e = C.get(it[3].te) || {}, us = K0.usesOf(it[3].te);
        if ((me.c && e.c && C.same(e.c) === C.same(me.c)) || arr(me.clash).includes(it[3].te) || arr(e.clash).includes(te)) say1('also', [t, '容易混', it[0], x.t]);
        else if (us.length && mk.length && (us.every(u => mk.includes(u)) || mk.every(u => us.includes(u)))) say1('part', [m, '~', x.t]);
      });
    };
    // 记到谁头上：课里这一条用到的回声
    const credit = (q, te, t) => {
      const want = K0.usesOf(te).slice().sort().join(), got = ids(q).slice().sort().join(); if (got !== want) say1('credit', [t, got, '该是', want]);
      const by = ids({ en: t }), can = new Set(hits(t).reduce((a, h) => a.concat(K0.usesOf(h.id)), [])); if (by.some(u => !can.has(u))) say1('credit', ['按字找', t, by]);
      if (K0.usesOf(te).some(u => !taught.has(u))) say1('taught', [t, te]);
    };
    // 念的、打分的都是这一句自己的
    const sound = t => {
      said.length = 0; B.fns.say(t); const x = said[0];
      if (x !== undefined && (typeof x === 'string' ? !hits(t).some(h => h.id === x) && (C.get(x) || {}).v !== t : x.t !== t)) say1('voice', [t, typeof x === 'string' ? x + ' ' + (C.get(x) || {}).t : x.t]);
      tried.length = 0; B.fns.bestScore(t, ['x']); const oks = hits(t).reduce((a, h) => { const e = C.get(h.id) || {}; return a.concat(arr(e.ok), ...Object.keys(e.alt || {}).map(k => arr(e.alt[k].ok))); }, []);
      const odd = tried.filter(y => y !== t && !oks.some(p => K0.like(p, y, own))); if (odd.length) say1('score', [t, odd.slice(0, 2)]);
    };
    // 同一类的（笔 / 包、对 / 不对）；tell、ask 这种大类不算
    const KIND = 'thing drink colour kin who trait look job place loc turn feel num'.split(' '), kin = (a, b) => { const x = a.split('.')[0], y = b.split('.')[0]; return (x === y && KIND.includes(x)) || [a, b].every(c => /^say\.(yes|no|little)$/.test(c)) || [a, b].every(c => /^greet\.(hello|morning|evening)$/.test(c)); };
    // 问和答：答的是课里回这句的那一个；错的两个回这句不对
    const talk2 = (q, a, wrong, te, qm, am) => {
      if (q === a && te && C.order.includes(te) && !C.replies(te).some(([tid, k]) => C.data.talks[tid].nodes[k].say.some(s => s.t === q))) { say1('self', q); return; }
      const Q = hits(q).filter(h => h.type === 'say').map(h => K0.nodes[h.id]);
      clean(q, '问'); clean(a, '答'); if (!Q.length) return say1('text', q);
      const mine = hits(a).map(h => h.id), rep = Q.filter(n => mine.includes(n.n.you)); if (!rep.length || (te && !mine.includes(te))) say1('right', [q, '答', a, te]);
      // 离了前情还说得通吗
      const accepts = n => new Set(arr(n.n.want).concat(arr(n.n.take), K0.usesOf(n.n.you).map(u => C.get(u).c)).map(C.same)), wantOf = n => C.same(arr(n.n.want)[0] || ''), isLost = n => arr(n.n.want).concat(K0.usesOf(n.n.you).map(u => C.get(u).c)).some(c => /^fix\.|dontknow/.test(c));
      const rivals = Q.filter(n => n.n.you && (n.kind === 'lesson' || n.kind === 'island') && !isLost(n)), fair = n => !isLost(n) && !(/^say\.(yes|no)$/.test(wantOf(n)) && !/[?？]/.test(q)) && !rivals.some((m, i) => m.n !== n.n && !accepts(m).has(wantOf(n)) && (accepts(n).has(wantOf(m)) || i < rivals.indexOf(n)));
      if (rep.length && !rep.some(fair)) say1('ask', [q, '答', a, rep.map(n => n.tid + '.' + n.k)]);
      if (own.COUNTRY && rep.length && rep.every(n => wantOf(n) === 'say.no') && hits(q).some(h => arr((C.get(h.id) || {}).p).some(p => p[1] === own.COUNTRY))) say1('right', [q, '答', a, '他就是', own.COUNTRY]);
      if (qm !== undefined) pair(q, qm, null, a); if (am !== undefined) pair(a, am, te, q);
      if (wrong.length !== 2 || new Set(wrong.concat(a).map(flat)).size !== 3) say1('few', [a].concat(wrong));
      const takes = new Set(), plus = []; Q.forEach(n => { arr(n.n.take).concat(arr(n.n.want)).forEach(c => takes.add(C.same(c))); plus.push(...arr(n.n.plus)); });
      const cOf = L => L.map(id => (C.get(id) || {}).c).filter(Boolean), fam = new Set(rep.reduce((x, n) => x.concat(cOf(K0.usesOf(n.n.you))), []));
      wrong.forEach(w => {
        const H = hits(w); if (!H.length) return say1('text', w); clean(w, '选项');
        const cs = cOf(H.filter(h => h.type === 'item').map(h => h.id));
        if (Q.some(n => H.some(h => h.id === n.n.you)) || cs.some(c => takes.has(C.same(c))) || plus.some(p => K0.like(p, w, own))) say1('also', [q, '答', w, '也行（标着对的是', a + '）']);
        else if (cs.length && cs.every(c => rep.some(n => (NATURAL[arr(n.n.want)[0]] || []).includes(c)))) say1('also', [q, '答', w, '平常也通（标着对的是', a + '）']);
        else if (cs.some(c => /^fix\.|dontknow/.test(c))) say1('fix', [q, w]);
        else if (cs.some(c => [...fam].some(f => kin(f, c)))) say1('family', [q, a, '~', w]);
      });
    };
    const optsOf = L => [L.find(x => x.c), L.filter(x => !x.c).map(x => x.t)];

    /* ---- 对战 ---- */
    const BB = { z: 0, usedQ: new Set() }, F = S.battle(E, BB, shuffle, [], () => 'Bubbly', () => ({}), rnd, { soft: true }, { onLine: true });
    const MV = [['小招', { tier: 0 }], ['中招', { tier: 1 }], ['辅助', { tier: 0, sup: 'x' }], ['大招', { tier: 2 }]];
    for (let r = 0; r < (o.quick ? 2 : 4); r++) MV.forEach(([kind, mv]) => {
      const t = F.move(mv);
      if (t.kind === 'ult') { task(kind, t.prompt, () => { const [c, w] = optsOf(t.opts), te = ids(t.q); talk2(t.prompt, t.target, w, null, B.fns.meanText(t.prompt), B.fns.meanText(t.target)); if (!c || c.t !== t.target) say1('right', t.opts); if (!bad.some(b => b[0] === 'self')) { const can = new Set(hits(t.target).reduce((a, h) => a.concat(K0.usesOf(h.id)), [])); if (!te.length || te.some(u => !can.has(u))) say1('credit', [t.target, te]); } sound(t.prompt); sound(t.target); }); return; }
      const te = (t.d[t.kind === 'word' ? 'words' : 'sents'][0] || [])[0] === t.target ? t.d[t.kind === 'word' ? 'words' : 'sents'][0][3].te : null, pool = t.d.words.concat(t.d.sents), id = te || (hits(t.target)[0] || {}).id;
      task(kind, t.target, () => { pair(t.target, t.mean, te); credit(t.q, id, t.target); sound(t.target); if (flat(B.fns.meanText(t.target)) !== flat(t.mean)) pair(t.target, B.fns.meanText(t.target)); });
      task(kind + '改成听', t.target, () => { const L = F.listenOpts(t); pair(t.target, t.mean, te); picks(t.target, (C.get(id) && shouldTrue(t.target, id)) || t.mean, id, L, pool); });
    });
    const shouldTrueMemo = {}; function shouldTrue(t, id) { const h = hits(t).find(x => x.id === id); return h ? shouldBe(W, h)[0] : null; }
    for (let r = 0; r < (o.quick ? 1 : 2); r++) [0, 1].forEach(tier => {
      let d = null; const src = B.fns.revPick; let last = null; E.revPick = (...a) => (last = src(...a)); d = F.def({ tier }); E.revPick = src;
      task('防守', d.spell, () => { const it = last.it, te = it[3].te; if (d.spell !== it[0]) say1('right', [d.spell, it[0]]); const right = shouldTrue(it[0], te); pair(it[0], d.byEn ? null : (d.opts.find(x => x.c) || {}).t, te); picks(it[0], right, te, d.opts, last.d.words.concat(last.d.sents)); credit(d.q, te, it[0]); });
    });
    // 收服、叫醒的那句改成听：听到的是哪一句
    const ln0 = B.fns.learnLine('be my partner', 0, 'sent', 'k' + seed);
    if (ln0) task('收服改成听', ln0.t, () => { const L = F.listenOpts({ kind: 'catch', target: ln0.t }), [c, w] = optsOf(L); if (!c || c.t !== ln0.t || w.some(x => flat(x) === flat(ln0.t))) say1('right', L); if (L.length < 3) say1('few', L); L.forEach(x => { clean(x.t, '选项'); if (!hits(x.t).length) say1('text', x.t); }); });

    /* ---- 大世界 ---- */
    E.RT.scr = 'world';
    let pages = null; const none = () => {}, FD = function () { return { getDate: () => 1 + (seed % 28) }; };
    const Wd = S.world(E, { z: 0, kind: 'route' }, p => { pages = p; }, k => k, () => false, () => null, FD, null, () => '', s => s, () => null, () => 0, x => x, () => false, none, { addItem: none }, none, none);
    const turn = p => { if (E.lang) p.forEach(x => { x.en0 = x.en; x.target0 = x.target; Wd.langPage(x); }); return p; };
    const inPack = q => { const s = B.T.srcs.find(x => 'te:' + x.n === q.w); return s && { d: s.d, it: s.d[q.kind + 's'][q.i] }; };
    const askPage = (kind, en, opts, q, ui) => task(kind, en, () => { const s = inPack(q); if (!s) return say1('other', opts.map(x => x.t)); const it = s.it, [c, w] = optsOf(opts); if (!c || c.t !== it[1] || en !== it[0]) say1('right', opts); talk2(en, it[1], w, it[3].te, ui, it[3].am); const e = K0.usesOf(it[3].te).slice().sort().join(), g = ids(q).slice().sort().join(); if (e !== g) say1('credit', [it[1], g, e]); sound(en); });
    for (let r = 0; r < (o.quick ? 1 : 2); r++) {
      const n = { id: '7', role: 'quiz', seed: rnd(50) };
      Wd.npc(n); if (pages.length > 1) { const p = turn(pages).find(x => x.kind === 'answer'); askPage('村民问你', p.en, p.opts, p.q, E.lang ? p.ui : B.fns.meanText(p.en)); }
      Wd.npc({ id: '8', role: 'gift', seed: rnd(50) }); { const p = pages[0]; if (p.kind) task('村民送礼', p.en, () => { const s = inPack(p.q), te = s.it[3].te; pair(p.en, (p.opts.find(x => x.c) || {}).t, te); picks(p.en, shouldTrue(p.en, te), te, p.opts, s.d.words); credit(p.q, te, p.en); if (p.pic && p.pic !== C.get(te).pic) say1('right', ['图', p.pic]); if (p.fail) pair(p.en, p.fail()[0].ui, te); sound(p.en); }); }
      Wd.npc({ id: '9', role: 'x', seed: rnd(50) }); { const L = turn(pages), sp = L.find(x => x.kind === 'speak'), s = sp && inPack(sp.q);
        if (sp) { const l1 = L[1]; [[l1.en, E.lang ? l1.ui : l1.gl], [L[2].en, E.lang ? L[2].ui : L[2].gl]].forEach(([t, m]) => task('村民说一句', t, () => pair(t, m))); task('村民请你说', sp.target, () => { pair(sp.target, sp.mean, null); if (s.it[0] !== sp.target) say1('right', sp.target); credit(sp.q, s.it[3].te, sp.target); sound(sp.target); }); } }
      { const f = Wd.fish(); task('钓鱼', f.it[0], () => { const s = inPack(f.q), te = f.it[3].te; pair(f.it[0], (f.opts.find(x => x.c) || {}).t, te); picks(f.it[0], shouldTrue(f.it[0], te), te, f.opts, s.d.words); credit(f.q, te, f.it[0]); }); }
      { const st = S.statue({ E }, 0, {});
        if (st.d) task('雕像念一个词', st.it[0], () => { const te = st.it[3].te; pair(st.it[0], (st.opts.find(x => x.c) || {}).t, te); picks(st.it[0], shouldTrue(st.it[0], te), te, st.opts, st.d.words); credit(st.q, te, st.it[0]); });   // 教过的里还没有能单独问的
        else askPage('雕像问你', st.it[0], st.opts, st.q, B.fns.meanText(st.it[0])); if (st.it[3].pad) task('雕像问你', st.it[0], () => say1('taught', st.it[0])); }
    }
    // 还没有内容的岛：岛主问 10 句
    const echoes = C.order.map(id => [C.get(id).t, '', '', { te: id, m: W.show(id, own) }]);
    [false, true].forEach(tap => { if (o.quick && !tap) return; B.api.probe(9, { tap }).forEach(x => task('岛主问十句', x.target, () => { pair(x.target, x.mean, x.id); credit(x.q, x.id, x.target); if (x.opts) picks(x.target, shouldTrue(x.target, x.id), x.id, x.opts, echoes); sound(x.target); })); });
    // 写死的台词换成教过的
    ['a', 'b', 'c'].slice(0, o.quick ? 1 : 3).forEach(k => {
      const s = B.fns.learnLine('Hello!', 0, 'sent', k + seed); if (s) task('台词换成教过的', s.t, () => { pair(s.t, s.mean); const by = ids({ en: s.t }), can = hits(s.t).map(h => K0.usesOf(h.id).slice().sort().join()); if (!can.includes(s.q.te.slice().sort().join())) say1('credit', [s.t, s.q.te]); if (!by.length) say1('credit', ['按字找不到', s.t]); sound(s.t); });
      const d = B.fns.learnLine('How are you?', 0, 'dlg', k + seed); if (d) task('台词换成问答', d.q, () => { talk2(d.q, d.a, d.wrong, null, d.mean, undefined); sound(d.q); });
      if (E.lang) {
        const p = turn([{ kind: 'speak', en: 'Say it!', zh: '说吧', target: 'Zq zq ' + k + '!' }, { kind: 'answer', en: 'Zq?', zh: '问', opts: [{ c: true, t: 'Zq ' + k }, { t: 'Zw' }, { t: 'Zx' }] }]);
        if (p[0].q) task('剧情请你说', p[0].target, () => { pair(p[0].target, p[0].mean); });
        if (p[1].q && p[1].en) task('剧情问你', p[1].en, () => { const [c, w] = optsOf(p[1].opts); talk2(p[1].en, c && c.t, w, null, p[1].ui, undefined); });
      }
    });
    Math.random = mr;
  }
}

/* ---------- 课里写的字：只列出来，不改 ---------- */
function course(lang, uis, K0) {
  const C = K0.C, D = C.data, out = [], add = (code, id, ui, msg) => out.push({ code, id, ui: ui || '', msg });
  const ids = C.order.concat(Object.keys(D.lines)), says = Object.keys(K0.nodes);
  // 句子说用到了这个回声，字里却没有它（自己的词、整块、换了写法的都认）
  const bare = s => flat(s).replace(/[^\p{L}\p{N}{}:']/gu, '');
  Object.keys(D.lines).forEach(id => { const l = D.lines[id], t = bare(l.t).replace(/\{[^}]*\}/g, '\u0001');
    arr(l.uses).forEach(u => { const e = C.get(u); if (!e || C.type(u) !== 'item') return add('uses', id, '', `uses 里的 ${u} 不是回声`);
      if (arr(l.p).some(p => p[1] === u)) return;
      const forms = [e.t].concat(arr(e.ok), ...Object.keys(e.alt || {}).map(k => [e.alt[k].t].concat(arr(e.alt[k].ok)))).map(f => bare(f).replace(/\{[^}]*\}/g, '\u0001').split('\u0001').filter(Boolean));
      if (!forms.some(f => f.length ? f.every(x => t.includes(x)) : true)) add('uses', id, '', `「${l.t}」说用到了 ${u}「${e.t}」，字里没有`); }); });
  // 句子一块一块点开，每块都要有这种语言的意思（英语配英语不出一块一块的；英语界面可以用条目自己的 g）。word 说的是 [编号, 哪一句]
  const parts = new Map(), part = (e, id) => { arr(e && e.p).forEach(p => { if (!/^\{/.test(p[1]) && C.type(p[1]) && !parts.has(p[1])) parts.set(p[1], [p[0], id]); }); Object.keys((e && e.alt) || {}).forEach(k => part(e.alt[k], id)); };
  ids.concat(says, Object.keys(D.hear)).forEach(id => part(C.get(id), id));
  Object.keys(D.glue).forEach(id => { if (!parts.has(id)) parts.set(id, [D.glue[id].t, '']); });
  uis.forEach(ui => { if (ui === lang) return; const W = Mean.create({ course: C, lang: ui }); parts.forEach(([t, at], id) => { if (!W.mine(id)) add('word', id, ui, `「${t}」点开没有意思${at ? '（' + at + '）' : ''}`); }); });
  uis.forEach(ui => {
    const W = Mean.create({ course: C, lang: ui }), sets = t => [...String(t).matchAll(SLOT)].map(m => m[1] + m[2]), byM = new Map();
    ids.concat(says).forEach(id => {
      const e = C.get(id), m = W.of(id); if (m == null || !String(m).trim()) return add('none', id, ui, `「${e.t}」没有意思`);
      if (!W.mine(id) && ui !== 'en') add('english', id, ui, `「${e.t}」没有这种语言的意思，给的是英语：${m}`);
      if (/___/.test(m) && !sets(e.t).length) add('gap', id, ui, `意思里空着一格，原文没有空格：「${e.t}」=「${m}」`);
      const have = sets(e.t), extra = sets(m).filter(x => !have.includes(x)); if (extra.length) add('slot', id, ui, `意思里的 {${extra}} 原文里没有：「${e.t}」=「${m}」`);
      if (C.type(id) === 'item') { const k = key(m); if (byM.has(k) && byM.get(k) !== id) add('same', id, ui, `和 ${byM.get(k)} 意思一样：「${C.get(byM.get(k)).t}」「${e.t}」=「${m}」`); else byM.set(k, id); }
    });
    // 一样的字两个意思（回声和回声、回声和句子）
    const byT = new Map(); ids.forEach(id => { const t = C.get(id).t, a = byT.get(t); if (a && key(W.of(a)) !== key(W.of(id))) add('two', id, ui, `「${t}」在 ${a} 是「${W.of(a)}」，在这里是「${W.of(id)}」`); else if (!a) byT.set(t, id); });
  });
  // 一样的问话，回的不是一回事：拿出来单独问，两个都说得通
  const byQ = {}; says.forEach(id => { const n = K0.nodes[id]; if (n.n.you && (n.kind === 'lesson' || n.kind === 'island')) (byQ[C.get(id).t] = byQ[C.get(id).t] || []).push([id, n.n]); });
  Object.keys(byQ).forEach(q => { const L = byQ[q], a = L[0]; L.slice(1).forEach(b => { if (C.same(a[1].want) !== C.same(b[1].want) && !arr(a[1].take).includes(b[1].want)) add('asked', b[0], '', `「${q}」在 ${a[0]} 回「${C.get(a[1].you).t}」，在这里回「${C.get(b[1].you).t}」`); }); });
  return out;
}

/* ---------- 葡语、西语、英语：空格填上词以后通不通 ---------- */
// 带空格的回声、句子、岛民的话，每一类词一个一个填进去（两个空格的轮着换，另一个用头一个词），全列出来：[{ id, c, m, word, bad }]。拼得明显不对的（de o、em a、a el、「professor, professora」原样带出来……）bad 写着是哪里
const UGLY = {
  pt: [[/(^| )(de|em|a|por) (o|os|a|as) /i, '介词没和冠词合起来'], [/(^| )em uma? /i, 'em um 没合起来'], [/(^| )(o|a|os|as|um|uma) (o|a|os|as|um|uma) /i, '两个冠词'], [/(^| )(meu|seu|um|no|do|ao|pelo|nele|daquele) (\S+a|estação|mulher|mãe|avó|irmã)([ .!?,]|$)/i, '阴阳不对'], [/(^| )(minha|sua|uma|na|da|à|pela) (\S+o|pai|avô)([ .!?,]|$)/i, '阴阳不对']],
  es: [[/(^|[ ¿¡])(de|a) el /i, '该合成 del、al'], [/(^| )(?!la una )(el|la|los|las|un|una) (el|la|los|las|un|una|mi) /i, '两个冠词'], [/(^| )(el|un|del|al) (?!agua|cola)(\S+a)([ .!?,]|$)/i, '阴阳不对'], [/(^| )(la|una) (?!yo )(\S+o)([ .!?,]|$)/i, '阴阳不对'], [/ \/ /, '两种写法原样带出来'], [/(gusta|funciona|falta|fue|perdió) (los|las) /, '动词没跟着变复数']],
  en: [[/(^| )(an?|the|my|your) (an?|the|my) /i, '两个冠词'], [/(^| )a (?!uni|one)[aeiou]/i, 'a 该是 an'], [/(^| )an (?!hour)[^aeiou]/i, 'an 该是 a'], [/\b(to|the|a) home\b(?! )|\b(at|to|the) outside\b/i, '家、外面前面多了 at、to、the'], [/\b(after|before|about) (swim|dance|sing|play|meet|eat|wait|get|go|have|take|cross|sit|cook|read)\b|\babout work\b/i, '该用 -ing'], [/\bfor (talk|meet|play|eat|go)\b/i, '该用 to'], [/\b(It's|This is|isn't) (glasses|gloves|noodles|shoes)\b/i, '该用复数']],
};
// 英语：数得过来的东西光着一个词（It's book.）
const EN = (() => { const O = JSON.parse(fs.readFileSync(path.join(__dirname, 'lang/en/own.json'), 'utf8')), m = {}; ['thing', 'food', 'place', 'kin', 'job', 'clothes', 'helper'].forEach(c => Object.keys(O[c] || {}).forEach(k => { const L = O[c], f = L[k].f || {}; if (/^an? (?!pair)/.test(f.un || '')) m[k] = L[k].t.replace(/^an? /, ''); })); return m; })();
const naked = (m, w) => { const t = EN[w]; if (!t) return false; const x = new RegExp('(\\S+) ' + esc(t) + '(?=[ .,!?]|$)', 'i').exec(m); return !!x && !/^(an?|the|my|your|his|her|that|this|which|one)$/i.test(x[1]); };
const NOTBAD = /(ção|são|caixa|guarda-chuva|yoga|sofá|clima|problema|d[ií]a|mapa|cinema|foto|moto|artista|motorista|cientista|eletricista|electricista|policía|oficinista)/i;   // 样子和阴阳对不上的词
// 这几类词要写明是哪一种（forms.json），真的不带冠词的写在这里；新加的词忘了写就报出来。西语的国家名平常都不带，星期几的 el 写在句子里
const KINDS = /^(COUNTRY|PLACE|THING|FOOD|DRINK|KIN|BODY|CLOTHES|HELPER|DAY|ACT)$/, NOART = { pt: /^(country\.(hong-kong|taiwan|singapore|portugal)|place\.home|loc\.outside)$/, en: /^(country|isle|day)\.|^(place\.home|loc\.outside)$/, es: /^(country\.(?!(?:uk|netherlands)$)|isle\.|day\.|place\.home$|loc\.outside$)/ };
function fills(lang, ui) {
  require(ROOT + '/teach/data/' + lang + '.js'); [ui, 'en'].forEach(m => require(ROOT + '/teach/data/mean-' + lang + '-' + m + '.js'));
  const C = Course.get(lang), W = Mean.create({ course: C, lang: ui }), D = C.data, out = [];
  const ids = C.order.concat(Object.keys(D.lines), ...Object.keys(D.talks).map(t => [].concat(...Object.values(D.talks[t].nodes).map(n => arr(n.say).map(x => t + '.' + x.id)))));
  ids.forEach(id => {
    const e = C.get(id), sl = [...String(e.t).matchAll(SLOT)].map(m => m[1]), own = sl.map(cls => Object.keys(C.own(cls.toLowerCase()))); if (!sl.length || sl.some((c, i) => !own[i].length)) return;
    sl.forEach((_, i) => own[i].forEach((w, j) => { if (i && !j) return;
      const m = W.fill(id, '\u0001', sl.map((cls, k) => ({ cls, id: k === i ? w : own[k][0], t: '' }))), bad = m == null ? ['没有这种语言的意思'] : sl.every(x => x === 'NAME') ? [] : UGLY[ui].filter(([re]) => { const x = re.exec(m); return x && !(lang === ui && /^(place\.home|loc\.outside)$/.test(w)) && !(/^n\./.test(w)) && !(/阴阳/.test(UGLY[ui].find(u => u[0] === re)[1]) && NOTBAD.test(x[0])); }).map(x => x[1]);
      if (m != null && ui === 'en' && naked(m, w)) bad.push('少了 a、an'); if (m != null && LEFT.test(m)) bad.push('还空着');
      if (KINDS.test(sl[i]) && !NOART[ui].test(w) && !(lang === ui || globalThis.TEACH_MEAN[lang][ui][w + '#'])) bad.push('没写带哪个冠词、怎么变（mean/' + ui + '/forms.json）'); out.push({ id, c: e.c || C.type(id), m, word: w, bad }); }));
  });
  return out;
}

const uisOf = lang => Mean.LANGS.filter(m => Mean.pair(lang, m) && fs.existsSync(path.join(ROOT, 'teach/data', 'mean-' + lang + '-' + m + '.js')));
function run(lang, o) {
  o = o || {}; const t0 = Date.now();
  require(ROOT + '/teach/data/' + lang + '.js'); const all = uisOf(lang), uis = o.ui ? [o.ui] : o.quick ? [all[0], all[all.length - 1]] : all;
  if (o.ui && !all.includes(o.ui)) throw new Error(lang + ' 这门课不配 ' + o.ui + ' 的意思（有：' + all.join(' ') + '）');
  all.concat('en').forEach(m => { if (uis.includes(m) || m === 'en') require(ROOT + '/teach/data/mean-' + lang + '-' + m + '.js'); });
  const S = sources(o.code), K0 = book(Course.get(lang)), sum = { lang, uis: {}, tasks: 0, wrong: 0, notes: 0, by: {}, kinds: {}, off: {}, ex: {} };
  uis.forEach(ui => { const r = runOne(lang, ui, o, S, K0); sum.uis[ui] = { tasks: r.tasks, wrong: r.wrong, notes: r.notes }; ['tasks', 'wrong', 'notes'].forEach(k => { sum[k] += r[k]; }); ['by', 'kinds', 'off'].forEach(k => Object.keys(r[k]).forEach(c => { sum[k][c] = (sum[k][c] || 0) + r[k][c]; })); Object.keys(r.ex).forEach(c => { sum.ex[c] = (sum.ex[c] || []).concat(r.ex[c]); }); });
  sum.course = course(lang, uis, K0); sum.secs = Math.round((Date.now() - t0) / 100) / 10;
  return sum;
}
module.exports = { run, uisOf, fills, LANGS, NOTE, book, sources };   // book、sources：ask-check.js 也用

if (require.main === module) {
  const a = process.argv.slice(2), val = n => { const i = a.indexOf(n); return i < 0 ? undefined : a.splice(i, 2)[1]; }, flag = n => { const i = a.indexOf(n); if (i >= 0) a.splice(i, 1); return i >= 0; };
  if (flag('--adult')) globalThis.EchoWho = { aud: () => 'adult', band: () => 'adult' };
  const o = { code: val('--code'), seeds: +val('--seeds') || 0, quick: flag('--quick') }, json = flag('--json'), full = flag('--course'), fill = flag('--fill'); o.ui = a[1];
  if (!LANGS.includes(a[0])) { console.log('用法：node tools/teach/mean-check.js <en|es|ja|zh> [界面语言] [--quick] [--code 文件夹] [--json] [--course] [--adult]'); process.exit(2); }
  if (fill) { let n = 0; (a[1] ? [a[1]] : ['pt', 'es', 'en']).filter(ui => Mean.pair(a[0], ui)).forEach(ui => { const by = {}; fills(a[0], ui).forEach(x => { (by[x.id] = by[x.id] || []).push(x.m + (x.bad.length ? ' ✗' + x.bad.join('、') : '')); n += x.bad.length ? 1 : 0; }); console.log(`== ${a[0]}，界面 ${ui}`); Object.keys(by).forEach(id => console.log(`${id}  ${by[id].join(' | ')}`)); }); console.log(`✗ ${n}`); process.exit(n ? 1 : 0); }
  const r = run(a[0], o);
  if (json) console.log(JSON.stringify(r));
  else {
    console.log(`${r.lang}：查了 ${r.tasks} 题，错 ${r.wrong} 题，提醒 ${r.notes} 题（${r.secs} 秒）`);
    console.log('  界面语言：' + Object.keys(r.uis).map(u => `${u} ${r.uis[u].wrong}/${r.uis[u].tasks}`).join('  ')); console.log('  题目：' + Object.keys(r.kinds).map(k => k + ' ' + (r.off[k] ? r.off[k] + '/' : '') + r.kinds[k]).join('  '));
    Object.keys(r.by).sort((x, y) => NOTE.has(x) - NOTE.has(y)).forEach(c => { console.log(`  ${NOTE.has(c) ? '提醒' : '✗'} ${c} ${r.by[c]}`); r.ex[c].slice(0, 6).forEach(e => console.log(`      [${e.ui} 上了 ${e.nl} 节 ${e.kind}] ${e.t}  —— ${[].concat(e.x).map(z => (typeof z === 'string' ? z : JSON.stringify(z))).join(' ')}`)); });
    const by = {}; r.course.forEach(x => { (by[x.code] = by[x.code] || []).push(x); });
    Object.keys(by).forEach(c => { console.log(`  课里的字 ${c} ${by[c].length} 条`); by[c].slice(0, full ? 1e9 : 5).forEach(x => console.log(`      ${x.id} ${x.ui} ${x.msg}`)); });
  }
  process.exit(r.wrong || r.course.some(x => x.code === 'word') ? 1 : 0);
}
