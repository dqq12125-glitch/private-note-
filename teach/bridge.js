// 回声岛 · 新教学接对战和大世界（window.TeachBridge / Node 模块）。合同 tools/teach/TEACH.md §11、§13、§14。
//
// 公开版（EchoTeach.on）：teach/app.js 的 init 叫 TeachBridge.install(E)，把下面 NAMES 里这些函数换成读新记忆（TeachKnow）的，
// 再交回 E.teach。怪兽、大地图、聊天、目击、捡东西拿的是同一个 E，随时换都生效；S / W / WX / SKIP_TXT 只读，不碰。
// 家庭版、开关关着：这个文件不加载，E 上没有 teach，什么都不换。
//
// 出题（§11）：小招 = 一个词 / 短回应；中招 = 教过的东西拼的句子，一半是没听过的新拼法；大招 = 对手问、你答；防守 = 听，选意思。
// 一场：六成到期或者弱的、三成最近两节的、一成熟的。没教过的绝不出。
// 招式的力量跟着提示走：整句亮着 ×1、首字母 ×1.25、凭记忆 ×1.5（power）。
//
// 题目的样子（和老的 revPick 一样，monsters.js、world.js 不用改）：
//   词、句 it = [原文, '', 图或 '', { te, uses, m 意思, pic 图够直接 }]；问答 it = [问, 答, [错, 错], { te, m 问句的意思, am 答句的意思 }]
//   q = { te: [编号], kind, skill: 'say'|'hear', help: 0|1|2 }；村民从 src(z) 自己拼的 { kind, w: 'te:17', i } 也认（记最近 20 份）
//
// Node 里：TeachBridge.create({ E, course, know, mean, own, rng, … }) 直接拿到 { fns, api }，测试不用浏览器。
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachBridge = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  // 换掉的（§11 的表）。revWrong 不在 game.js 的 api 上，换上也无妨（有人叫就走新记忆）
  const NAMES = ['revPick', 'src', 'revRight', 'revWrong', 'revMiss', 'addWrong', 'revLater', 'metMark', 'revMeet', 'metN', 'gentle', 'meet',
    'wordFade', 'fadeOf', 'lvListen', 'meanOf', 'meanText', 'learnLine', 'picOk', 'revAddFree', 'curUnit', 'curIdx', 'unitNo', 'goUnit', 'unitSpan',
    'gate', 'gateCard', 'gateBlock', 'qProg', 'gainXp', 'checkAch', 'say', 'bestScore'];
  const POWER = [1, 1.25, 1.5];          // 整句亮着、首字母、凭记忆
  const MIX = [.6, .3, .1];              // 到期或弱的、最近两节的、熟的
  const KEEP = 20;                       // 村民拿走的 src 记最近几份
  const PROBE_N = 10, PROBE_OK = 7;      // 还没有内容的岛：问几个、对几个开打
  const LEGEND = { book: 5, chat: 30, streak: 60, recall: 100 };   // 四只神兽（§6.1）：盖章、聊过、来过几天、能说的
  const SLOT = /\{([A-Z]+)(\d?)(?::([A-Za-z]+))?\}/g;
  // 空格带写法的（{THING:un} → a sandwich、{THING:pl} → sandwiches）：用那个词的这种写法
  const formOf = (x, f) => { const v = f && x && x.f && x.f[f]; return v ? (Array.isArray(v) ? v[0] : v) : x ? x.t : ''; };
  const LINE_ROLES = ['new', 'extra', 'swap', 'look', 'talk'];
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
  const norm = s => String(s || '').toLowerCase().normalize('NFKC').replace(/[’‘`]/g, "'");
  const letters = s => norm(s).replace(/[^\p{L}\p{N}']/gu, '');
  const cjk = s => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s);

  // o = { E, course(), know(), mean(), own(), teach() 存档里的 S.teach, rng, open(job 或编号), say(编号或 {t,v}, { rate, g }) 新配音,
  //       t(键, 值) 字, contentAdd([编号]), today() 今天的大按钮, old: { 名字: 原来的函数 } }
  function create(o) {
    const E = o.E, rng = o.rng || Math.random, old = o.old || {};
    const C = () => (o.course ? o.course() : null), K = () => (o.know ? o.know() : null), W = () => (o.mean ? o.mean() : null);
    const own = () => (o.own ? o.own() : {}) || {};
    const T = () => (o.teach ? o.teach() : null) || {};
    const br = () => { const t = T(); if (!t.br || typeof t.br !== 'object') t.br = {}; ['probe'].forEach(k => { if (!t.br[k] || typeof t.br[k] !== 'object') t.br[k] = {}; }); if (!Array.isArray(t.br.free)) t.br.free = []; return t.br; };
    const ready = () => !!(C() && K());
    const tr = (k, v) => (o.t ? o.t(k, v) : k);
    const pick = a => a[Math.floor(rng() * a.length)];
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const day = () => { const k = K(); return k ? k.day() : 0; };
    const where = () => (E && E.RT && E.RT.scr === 'battle' ? 'battle' : 'world');

    /* ---------- 教过哪些 ---------- */
    const done = () => T().done || {};
    const whole = id => { const e = done()[id]; return !!e && (e.b != null || !!e.s); };
    const began = id => { const e = done()[id]; return !!e && (e.a != null || e.b != null || !!e.s); };
    // 教过的回声：记忆里有记录的（上课、找起点跳过的都算），按课里的先后
    const taught = () => { const c = C(), k = K(); return c && k ? c.order.filter(id => !!k.rec(id)) : []; };
    // 最近两节（上过一半也算）
    function recentIds() {
      const c = C(); if (!c) return [];
      const ls = c.lessons.filter(l => began(l.id)).slice(-2), t = new Set(taught());
      return ls.reduce((a, l) => a.concat(l.items), []).filter(id => t.has(id));
    }
    const isSmall = e => !!e && (e.kind === 'word' || (e.kind === 'phrase' && (e.seg || []).length <= 3)) && !/\{/.test(e.t);
    const help0 = () => { const c = C(); return c ? ['fix.again', 'fix.slow', 'fix.notget'].reduce((a, k) => a.concat(c.concept(k)), []) : []; };

    /* ---------- 空格填好（名字、国家这些） ---------- */
    function wordFor(cls, n) {
      const c = C(), me = own(), key = cls + (n || '');
      if (cls === 'NAME') return me.name ? { t: me.name, id: '' } : null;
      const have = me[key] || me[cls];
      const id = Array.isArray(have) ? have[0] : have;
      if (id && c.word(id)) return Object.assign({ id }, c.word(id));
      const all = Object.keys(c.own(cls)); if (!all.length) return null;
      const k = all[Math.floor(rng() * all.length)];
      return Object.assign({ id: k }, c.word(k));
    }
    const names = () => { const c = C(); return Object.keys((c && c.own('name')) || {}); };
    // 一条（回声或者句子）填好空格：{ t, seg, r, m 意思 }。没空格的原样
    function fill(id) {
      const c = C(), e = c.view(id, own().form); if (!e || !e.t) return null;
      const w = W(), mean0 = w ? w.of(id) : null;
      if (!/\{/.test(e.t)) return { t: e.t, seg: e.seg, r: e.r, m: w ? w.show(id, own()) : null };
      const got = {};
      const val = (cls, n) => {
        const k = cls + (n || '');
        if (got[k]) return got[k];
        let x = wordFor(cls, n);
        if (!x && cls === 'NAME') { const ns = names(); const nid = ns.length ? ns[Math.floor(rng() * ns.length)] : ''; x = nid ? Object.assign({ id: nid }, c.word(nid)) : { t: 'Leo', id: '' }; }
        return (got[k] = x || { t: '___', id: '' });
      };
      const sub = s => String(s).replace(SLOT, (_, cls, n, f) => formOf(val(cls, n), f));
      const t = sub(e.t), seg = (e.seg || []).map(sub), r = (e.r || e.seg || []).map((x, i) => (/\{/.test(x) ? (/:/.test(x) ? seg[i] : val(...(/\{([A-Z]+)(\d?)/.exec(x) || []).slice(1)).r || seg[i]) : x));
      const mOf = x => (x.id && w && w.show(x.id)) || x.t;
      let m = mean0 == null ? null : String(mean0).replace(SLOT, (_, cls, n) => mOf(val(cls, n)));
      // 意思里空格写成「___」的（给上课看的）：按原文里空格的先后，换成填进去的那个词的意思
      if (m && m.indexOf('___') >= 0) { const xs = []; String(e.t).replace(SLOT, (_, cls, n) => { xs.push(val(cls, n)); return ''; }); let i = 0; m = m.replace(/___/g, () => (i < xs.length ? mOf(xs[i++]) : '___')); }
      if (m && m !== mean0 && w && /^zh/.test(w.lang) && root.TeachMean) m = root.TeachMean.gap(m);
      return { t, seg, r, m };
    }

    /* ---------- 记下发出去的题（念、打分、找编号都靠它） ---------- */
    const byText = new Map();               // 原文 → { id, uses, say }
    const keep = (t, id, uses, f) => { if (!t) return; byText.set(t, { id, uses: uses || [id], say: f && f.t !== (C().get(id) || {}).t ? { t: f.t, v: f.t } : id }); };
    const known = t => byText.get(String(t || '')) || null;
    // 登记进老的读音表、打分用的表（别的课才要）：填好的那句也登记
    function register(ids, filled) {
      if (o.contentAdd) try { o.contentAdd(ids); } catch (e) { /* 登记不上也能出题 */ }
      if (E && E.contentAdd && filled && filled.length) {
        try { E.contentAdd(filled.filter(f => f && f.t && !/\{/.test(f.t)).map(f => ({ t: f.t, seg: f.seg, r: f.r, zh: '', en: f.m || '' }))); } catch (e) { /* 同上 */ }
      }
    }

    /* ---------- 一条题目 ---------- */
    const itemOf = id => C().get(id);
    function wordIt(id) {
      const f = fill(id), e = itemOf(id); if (!f) return null;
      keep(f.t, id, [id], f); register([id], [f]);
      return [f.t, '', e.pic || '', { te: id, uses: [id], m: f.m, pic: !!e.pic }];
    }
    // 句子：这个回声在哪几句里；一半的时候挑没听过的（新的拼法）
    // h：给了就按它固定挑（learnLine：同一句台词每次换成同一句）
    function lineFor(id, avoid, h) {
      const c = C(), k = K(), ok = new Set(taught());
      const all = c.linesOf(id, (ln, lid) => LINE_ROLES.includes(ln.role) && (ln.uses || []).every(u => ok.has(u)) && !avoid.has(lid));
      if (!all.length) return null;
      const fresh = all.filter(l => k.lineDay(l) < 0), heard = all.filter(l => k.lineDay(l) >= 0);
      if (h != null) return all[h % all.length];
      return rng() < .5 && fresh.length ? pick(fresh) : heard.length ? pick(heard) : pick(all);
    }
    function sentIt(id, avoid, h) {
      const c = C(), lid = lineFor(id, avoid || new Set(), h);
      const src = lid || id, f = fill(src); if (!f) return null;
      const uses = lid ? c.uses(lid) : [id];
      keep(f.t, src, uses, f); register(uses.concat(lid ? [lid] : []), [f]);
      if (lid && K().heardLine) K().heardLine(lid);
      return [f.t, '', '', { te: src, uses, m: f.m, main: id }];
    }
    // 大招：岛民问、你答（课里那几段对话里，问的是哪句、拿哪个回声答）
    // 只用上到了的课里的对话：同一个回声后面的课还会拿来答别的问题（この人はだれですか？→ エマです），那句问话还没教。
    // 凑数用的没教过的回声，用到它自己那一课为止
    function askFor(id, h) {
      const c = C(), ok = new Set(taught()), rs = c.replies(id), at = l => { const x = l && c.lesson(l); return x ? x.i : -1; };
      const far = Math.max(at(c.lessonOf(id)), ...c.lessons.filter(l => began(l.id)).map(l => l.i));
      const good = rs.filter(([tid, k]) => {
        const T1 = c.data.talks[tid] || {}, n = (T1.nodes || {})[k];
        return n && at(T1.lesson) <= far && (n.say || []).length && (n.say || []).every(s => (s.p || []).every(p => c.type(p[1]) !== 'item' || ok.has(p[1])));
      });
      if (!good.length) return null;
      const [tid, k] = h != null ? good[h % good.length] : pick(good), n = c.data.talks[tid].nodes[k];
      return { tid, k, say: n.say, you: n.you };
    }
    function sayText(s) {
      const c = C(), w = W();
      const t = String(s.t).replace(SLOT, (_, cls, n, f) => formOf(wordFor(cls, n) || { t: cls === 'NAME' ? 'Leo' : '___' }, f));
      return { t, m: w ? w.of(s.full) : null };
    }
    function dlgIt(id, pool, h) {
      const c = C(), w = W(), a = askFor(id, h); if (!a) return null;
      // say 是几种说法（课里按上下文挑第一个用得上的）：挑一句没有条件的，都有条件就挑一句
      const plain = a.say.filter(s => !s.if && !s.ifnot), s1 = plain.length ? plain[0] : h != null ? a.say[h % a.say.length] : pick(a.say);
      const qs = [sayText(Object.assign({ full: a.tid + '.' + s1.id }, s1))];
      const q = qs.map(x => x.t).join(' '), qm = qs.map(x => x.m).filter(Boolean).join(' ') || null;
      const af = fill(a.you); if (!af) return null;
      // 错的两个：别的教过的回答（意思不一样、字不一样）
      const others = shuffle(pool.filter(x => x !== id && !c.tiny(x))).map(x => fill(x)).filter(f => f && f.t !== af.t && (!f.m || f.m !== af.m) && q.indexOf(f.t) < 0);   // 问的那句里本来就有的不当错的
      const wrong = uniq(others.map(f => f.t)).slice(0, 2);
      if (wrong.length < 2) return null;
      keep(q, a.you, [a.you], null); keep(af.t, a.you, [a.you], af);
      register([a.you], [af]);
      return [q, af.t, wrong, { te: a.you, uses: [a.you], m: qm, am: af.m }];
    }

    /* ---------- 挑干扰项的那一包：words ≥ 3、sents ≥ 4、dlgs ≥ 1，意思都不一样 ---------- */
    // 教过的排在前面；教过的不够数时拿最近的没教过的凑（只给当错的选项用），这些在 it[3] 上标 pad：
    // 不许拿来问、不许拿来说（asks 只给教过的那几个下标），答对了也不记进记忆（idsOf 给空）
    function pack(first) {
      const c = C(), t = taught(), tset = new Set(t), byM = new Set(), d = { words: [], sents: [], dlgs: [] };
      const mOf = it => String((it[3] && it[3].m) || it[0]);
      const put = (L, it) => { if (!it) return false; const m = mOf(it); if (byM.has(m) || L.some(x => x[0] === it[0])) return false; byM.add(m); L.push(it); return true; };
      const pad = (id, it) => (it && !tset.has(id) ? it.slice(0, 3).concat([Object.assign({}, it[3], { pad: 1 })]) : it);
      if (first) put(first.kind === 'dlg' ? d.dlgs : first.kind === 'word' ? d.words : d.sents, first.it);
      const near = c.order.slice().sort((a, b) => (tset.has(b) - tset.has(a)) || (c.at(a) - c.at(b)));
      for (const id of near) { if (d.words.length >= 6) break; if (isSmall(itemOf(id))) put(d.words, pad(id, wordIt(id))); }
      for (const id of near) { if (d.sents.length >= 6) break; if (!isSmall(itemOf(id)) || d.sents.length < 4) put(d.sents, tset.has(id) ? sentIt(id) : (() => { const f = fill(id); return f ? [f.t, '', '', { te: id, uses: [id], m: f.m, pad: 1 }] : null; })()); }
      for (const id of t) { if (d.dlgs.length >= 3) break; put(d.dlgs, dlgIt(id, t)); }
      if (!d.dlgs.length) for (const id of near) { if (d.dlgs.length) break; const it = pad(id, dlgIt(id, near)); if (it) put(d.dlgs, it); }
      return d;
    }
    // 一份里能拿来问、拿来说的（教过的）是哪几个下标；一个都没有就是空的（岛民只打招呼，不出题）
    const asks = L => (Array.isArray(L) ? L.map((it, i) => (it && !(it[3] && it[3].pad) ? i : -1)).filter(i => i >= 0) : []);
    const srcs = []; let srcN = 0;
    function remember(d) { const n = ++srcN; srcs.push({ n, d }); while (srcs.length > KEEP) srcs.shift(); return 'te:' + n; }
    const listOf = (d, kind) => (kind === 'word' ? d.words : kind === 'sent' ? d.sents : d.dlgs);

    /* ---------- 换掉的函数 ---------- */
    // revPick(kind, z, used, opt) → { q, it, d, fresh? }。只有 opt.def 时可以是 null
    function revPick(kind, z, used, opt) {
      if (!ready()) return old.revPick ? old.revPick(kind, z, used, opt) : null;
      used = used || new Set(); opt = opt || {};
      const c = C(), k = K(), t = taught(), hear = !!(opt.def || opt.soft || opt.teach);
      const fits = kind === 'word' ? id => isSmall(itemOf(id)) : kind === 'sent' ? id => !c.tiny(id) && (c.linesOf(id).length > 0 || !isSmall(itemOf(id))) : id => c.replies(id).length > 0;
      const avoid = [...used].filter(x => /^te:/.test(x) && !/^te:\d/.test(x)).map(x => x.slice(3));
      const order = [];
      const pool = t.filter(fits);
      if (pool.length) order.push(...k.pick({ want: hear ? 'hear' : 'say', n: pool.length, pool, avoid, recent: recentIds(), mix: MIX, rng }));
      if (!order.length && opt.def) return null;
      // 这一类一个教过的都没有：最近两节 → 教过的 → 第 0 座岛的求助的话
      if (!order.length) order.push(...uniq(recentIds().concat(t, help0())));
      const make = id => (kind === 'word' ? wordIt(id) : kind === 'sent' ? sentIt(id, new Set(avoid)) : dlgIt(id, t.length ? t : help0()));
      let id = null, it = null;
      for (const x of order) { it = make(x); if (it) { id = x; break; } }
      if (!it) {   // 大招凑不出两个错的、句子没有：换个说法也要给（不出 null）
        for (const x of order.concat(help0())) { it = kind === 'dlg' ? null : wordIt(x) || sentIt(x); if (it) { id = x; break; } }
        if (!it && kind === 'dlg') { const f = order.concat(help0()).map(x => fill(x)).filter(Boolean); if (f.length) { id = order[0] || help0()[0]; const w = (f.slice(1).map(x => x.t).concat(['…', '…'])).slice(0, 2); it = [f[0].t, f[0].t, w, { te: id, uses: [id], m: f[0].m, am: f[0].m }]; keep(f[0].t, id, [id], f[0]); } }
        if (!it && opt.def) return null;
        if (!it) return old.revPick ? old.revPick(kind, z, used, opt) : null;
      }
      used.add('te:' + id);
      const uses = (it[3] && it[3].uses) || [id];
      const q = { te: uses.slice(), kind, skill: hear ? 'hear' : 'say', help: k.help(id) };
      const d = pack({ kind, it });
      return { q, it, d };
    }
    function src(z) {
      if (!ready()) return old.src ? old.src(z) : { w: z, d: E.W[z] };
      const d = pack(null);
      return { w: remember(d), d };
    }
    // 哪几个回声：q.te，或者 { kind, w: 'te:17', i }（村民自己拼的）
    function idsOf(q) {
      if (!q) return [];
      if (Array.isArray(q.te)) return q.te.slice();
      const m = /^te:(\d+)$/.exec(String(q.w || ''));
      if (m) { const s = srcs.find(x => x.n === +m[1]); const it = s && listOf(s.d, q.kind || 'sent')[q.i]; return it && it[3] && !it[3].pad ? (it[3].uses || [it[3].te]).slice() : []; }   // 凑数的（没教过）不记
      if (q.en || q.t) { const k = known(q.en || q.t); return k ? k.uses.slice() : []; }
      return [];
    }
    const skillOf = q => (q && q.skill) || 'say';
    function markAll(q, ok, help) {
      const k = K(), ids = idsOf(q); if (!k || !ids.length) return [];
      const m = { skill: skillOf(q), rung: skillOf(q) === 'hear' ? 2 : 3, ok, help, where: where() };
      return ids.length > 1 ? k.line(ids, m) : [Object.assign({ id: ids[0] }, k.mark(ids[0], m))];
    }
    // revRight(q, 复习, 带提示)：带提示 = 按 help: 0 记
    function revRight(q, inReview, aided) {
      if (!ready()) return old.revRight ? old.revRight(q, inReview, aided) : undefined;
      if (!idsOf(q).length) return undefined;
      const h = aided ? 0 : q && q.help != null ? q.help : 2;
      markAll(q, true, h); save();
      return undefined;
    }
    function revWrong(q) {
      if (!ready()) { const f = old.revWrong || old.addWrong; return f ? f(q) : undefined; }
      if (!idsOf(q).length) return undefined;
      markAll(q, false, q && q.help != null ? q.help : 2); save();
      return undefined;
    }
    // 先跳过：欠着，不算错
    function revLater(q) {
      if (!ready()) return old.revLater ? old.revLater(q) : undefined;
      const ids = idsOf(q); if (ids.length) { K().owe(ids); save(); }
      return undefined;
    }
    const save = () => { try { if (E && E.save) E.save(); } catch (e) { /* 存不了算了 */ } };
    const mainOf = q => { const ids = idsOf(q); if (!ids.length) return null; const it = known(q && (q.en || q.t)); return (it && it.id) || ids[0]; };
    function metN(q) {
      const k = K(), id = mainOf(q); if (!k || !id) return 0;
      const r = k.rec(id); if (!r) return 0;
      return r[6] >= 1 ? 2 : 1;
    }
    // 0 整句亮着 / 1 首字母 / 2 什么都没有；一句话看它里面最生的那个回声
    function fadeOf(q) {
      const k = K(), ids = idsOf(q); if (!k || !ids.length) return 0;
      return Math.min.apply(null, ids.map(id => k.help(id)));
    }
    // 这一回合要不要改成听：听得懂、还不会说的越多，越常改成听
    function lvListen() {
      const k = K(), t = taught(); if (!k || !t.length) return false;
      const ear = t.filter(id => { const r = k.rec(id); return r && r[4] >= 1 && r[6] < 2; }).length;
      return rng() < Math.min(.45, .1 + .5 * ear / t.length);
    }
    // 意思：自己语言里的；没有就 null
    function meanOf(x) {
      if (!ready()) return old.meanOf ? old.meanOf(x) : null;
      if (Array.isArray(x)) { if (x[3] && x[3].m !== undefined) return x[3].m || null; return meanText(x[0]); }
      if (x && typeof x === 'object') return meanText(x.t || x.en || '');
      return meanText(x);
    }
    function meanText(t) {
      if (!ready()) return old.meanText ? old.meanText(t) : null;
      const k = known(t); if (!k) return null;
      const f = fill(k.id); return f && f.t === t ? f.m || null : (W() ? W().show(k.id, own()) : null);
    }
    // learnLine(英语原文, 第几岛, 'sent'|'dlg', key)：一样的样子，只从教过的里挑（按 key 的哈希固定挑）
    function learnLine(en, z, kind, key) {
      if (!ready()) return null;
      const t = taught(); if (!t.length) return null;
      const h = hash(String(key || en));
      if (kind === 'dlg') {
        const can = t.filter(id => C().replies(id).length);
        for (let i = 0; i < can.length; i++) { const id = can[(h + i) % can.length], it = dlgIt(id, t, h); if (it) return { q: it[0], a: it[1], wrong: it[2].slice(), mean: it[3].m, rq: { te: [id], kind: 'dlg', skill: 'say', help: K().help(id) } }; }
        return null;
      }
      const can = t.filter(id => !C().tiny(id));
      if (!can.length) return null;
      const id = can[h % can.length], it = sentIt(id, null, h);
      return it ? { t: it[0], mean: it[3].m, q: { te: it[3].uses.slice(), kind: 'sent', skill: 'say', help: fadeOf({ te: it[3].uses }) } } : null;
    }
    const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
    const picOk = it => !!(Array.isArray(it) && it[3] && it[3].pic);
    // 「自己的话」（AI 聊天里改过的那句）：写进 S.teach，不写老复习本
    function revAddFree(en, zh, said) {
      en = String(en || '').trim(); if (!en || en.split(/\s+/).length > 14) return;
      const b = br(); if (b.free.some(x => x.t === en)) return;
      b.free.push({ t: en, d: day(), said: String(said || '').trim().slice(0, 200) || undefined });
      if (b.free.length > 100) b.free = b.free.slice(-100);
      save();
    }
    function curUnit() {
      if (!ready()) return old.curUnit ? old.curUnit() : null;
      const ids = recentIds(); if (!ids.length) return null;
      const d = { words: [], sents: [], dlgs: [] };
      ids.forEach(id => { const e = itemOf(id); if (isSmall(e)) { const it = wordIt(id); if (it) d.words.push(it); } else { const it = sentIt(id); if (it) d.sents.push(it); } });
      return d;
    }
    function goUnit() { go(null); }
    // 学习锁：公开版默认没有；家长设置里「今天先上一节再冒险」（S.settings.teachGate）开了才管，上完一节就开
    function gate() {
      const S = E.S, kid = !!(E.kidMode && E.kidMode()), on = kid && S.settings.teachGate === true;
      const L = E.dayLog ? E.dayLog() : {}, open = !on || (L.les || 0) > 0;
      return { on, open, back: false, due: 0, revDone: true, chatOn: false, offline: false, chatDone: open, chatFail: false, chatDaily: false, chatOk: open, keyBad: '',
        pass: false, passMin: 0, passWhy: '', passUsed: false, exWhy: '', voice: 0, need: 0, goals: 0, steps: open ? 0 : 1, lesson: true };
    }
    function gateCard() {
      const g = gate(); if (!g.on || g.open) return '';
      const esc = E.esc || (x => String(x));
      return '<section class="gate-card"><h3>' + esc(tr('br.gate')) + '</h3><button class="btn small" data-act="wGoalHome" data-w="-1">' + esc(tr('br.go')) + '</button></section>';
    }
    function gateBlock() { if (E.toast) E.toast(tr('br.gate')); goUnit(); }
    // 只记当天的数（神兽、周报看），不动每日任务
    function qProg(key, n, isMax) { if (isMax || !E.dayLog) return; const L = E.dayLog(); L[key] = (L[key] || 0) + n; }
    // 念：发出去的那几句先找新的配音（课里录好的两个声音），别的照旧
    function say(text, rate, g, ownLine) {
      const k = !ownLine && ready() && known(text);
      if (k && o.say) return Promise.resolve(o.say(k.say, { rate: rate || 0, g })).then(() => undefined);
      return old.say ? old.say(text, rate, g, ownLine) : Promise.resolve();
    }
    // 打分：认几种都算对的说法（回声的 ok、句子的 ok），哪个分高算哪个
    function bestScore(target, alts) {
      const f = old.bestScore; if (!f) return { score: 0, heard: '', marks: [] };
      const r0 = f(target, alts), k = ready() && known(target);
      if (!k) return r0;
      const c = C(), e = c.get(k.id) || {}, sub = s => String(s).replace(SLOT, (_, cls, n, f) => formOf(wordFor(cls, n) || { t: '' }, f));
      const more = uniq([].concat(e.ok || []).map(sub).filter(x => x && x !== target && !/\{|___/.test(x)));
      let best = r0;
      more.forEach(x => { const r = f(x, alts); if (r && r.score > best.score) best = r; });
      return best === r0 ? r0 : Object.assign({}, r0, { score: best.score, heard: best.heard, marks: (r0.marks || []).map(() => best.score >= 55) });
    }

    const fns = {
      revPick, src, revRight, revWrong, revMiss: revWrong, addWrong: revWrong, revLater,
      metMark: () => undefined, revMeet: () => undefined, metN,
      gentle: () => true, meet: () => true,
      wordFade: fadeOf, fadeOf, lvListen, meanOf, meanText, learnLine, picOk, revAddFree,
      curUnit, curIdx: () => -1, unitNo: n => String(n), goUnit, unitSpan: () => ({ from: 0, end: 0 }),
      gate, gateCard, gateBlock, qProg, gainXp: () => undefined, checkAch: () => save(),
      say, bestScore,
    };

    /* ---------- E.teach：老文件里的小分支问它 ---------- */
    const bigOk = z => { const e = done()[z + '.big']; return !!e && (e.p != null || !!e.s); };
    function gymOK(z) { const c = C(); if (!c) return true; const u = c.unit(z); if (!u || !u.big) return true; return bigOk(z); }
    // 岛主：这座岛的大聊天过了才接受挑战；还没有内容的岛（probe）先问 10 个前面的回声
    function gymNeed(z) {
      const c = C(), base = { z, need: 0, done: 0, ok: true, unitLabel: '', target: '', unitN: 0, missing: [], wi: -1, probe: false, lesson: '' };
      if (!c) return base;
      const u = c.unit(z);
      if (!u || !(u.lessons || []).length) {
        const n = Math.min(PROBE_N, taught().length), need = Math.max(1, Math.ceil(n * PROBE_OK / PROBE_N));
        return Object.assign(base, { need, ok: br().probe[z] != null, probe: true });
      }
      const ls = u.lessons.map(l => l.id), left = ls.filter(id => !whole(id));
      const need = ls.length + (u.big ? 1 : 0), dn = ls.length - left.length + (u.big && bigOk(z) ? 1 : 0);
      const ok = gymOK(z), lesson = ok ? '' : left[0] || (u.big ? z + '.big' : '');
      return Object.assign(base, { need, done: dn, ok, lesson, title: lesson ? titleOf(lesson) : '' });
    }
    const titleOf = id => { const w = W(), z = String(id).split('.')[0]; if (/\.big$/.test(id)) return tr('br.big', { isle: (w && w.title(z)) || z }); return (w && w.title(id)) || id; };
    // 第一场对战：第 1 节上过（上半节也算）、教过的不少于 3 个
    const canFight = () => ready() && began('0.1') && taught().length >= 3;
    // 剧情台词：九成的词教过 → 'target'（目标语言大字，意思点一下才出）；不然 'own'（自己语言大字，目标语言小字）
    function lineMode(pg) {
      const txt = typeof pg === 'string' ? pg : pg && (pg.target || pg.en || pg.t);
      if (!txt || !ready()) return 'own';
      return cover(txt) >= .9 ? 'target' : 'own';
    }
    // 一句话里有几成是教过的（按字母数算）：名字、自己的词算认得
    function cover(txt) {
      const c = C(), pieces = new Set();
      const add = s => { const x = letters(s); if (x) pieces.add(x); };
      taught().forEach(id => { const e = c.get(id); (e.seg || []).forEach(s => { if (!/\{/.test(s)) add(s); }); (e.p || []).forEach(p => { add(p[0]); }); (e.ok || []).forEach(s => String(s).split(/\s+/).forEach(add)); });
      const ls = c.lessons.filter(l => began(l.id)).map(l => l.id);
      Object.keys(c.data.glue || {}).forEach(g => { const e = c.data.glue[g]; if (ls.includes(e.from)) add(e.t); });
      names().concat(Object.keys(c.own('who') || {})).forEach(id => add((c.word(id) || {}).t));
      if (own().name) add(own().name);
      const s = norm(txt);
      if (!cjk(s)) {
        const ws = s.split(/[^\p{L}\p{N}']+/u).filter(Boolean); if (!ws.length) return 1;
        const tot = ws.reduce((a, w) => a + w.length, 0), hit = ws.filter(w => pieces.has(w) || pieces.has(w.replace(/'s$/, ''))).reduce((a, w) => a + w.length, 0);
        return hit / tot;
      }
      let rest = letters(s); const tot = rest.length; if (!tot) return 1;
      [...pieces].sort((a, b) => b.length - a.length).forEach(p => { if (p.length) rest = rest.split(p).join(''); });
      return 1 - rest.length / tot;
    }
    // 还没有内容的岛：岛主问的 10 个前面的回声（说的、选的各一半；没识别时全是选的）
    function probe(z, o2) {
      if (!ready()) return [];
      const t = taught(), n = Math.min(PROBE_N, t.length); if (!n) return [];
      const ids = K().pick({ want: 'say', n, pool: t, recent: recentIds(), mix: MIX, rng });
      return ids.map((id, i) => {
        const f = fill(id); if (!f) return null;
        keep(f.t, id, [id], f); register([id], [f]);
        const tap = (o2 && o2.tap) || i % 2 === 1;
        if (!tap) return { id, kind: 'speak', target: f.t, mean: f.m, q: { te: [id], kind: 'sent', skill: 'say', help: 0 } };   // 整句亮着念：按看着念记
        const wrong = shuffle(t.filter(x => x !== id)).map(x => fill(x)).filter(x => x && x.m && x.m !== f.m).slice(0, 2);
        return { id, kind: 'answer', target: f.t, mean: f.m, opts: shuffle([{ c: true, t: f.m || f.t }].concat(wrong.map(x => ({ t: x.m })))), q: { te: [id], kind: 'sent', skill: 'hear', help: K().help(id) } };
      }).filter(Boolean);
    }
    // 问完了：够数就记下（下次直接开打）。不够：错的（wrong，回声编号）已经按答错记进记忆，
    // 再放进「欠着的」——今天首页的「补一补」和下一节开头的热身里就有，不用等到明天到期
    function probeEnd(z, right, total, wrong) {
      const need = Math.max(1, Math.ceil(total * PROBE_OK / PROBE_N)), pass = total > 0 && right >= need;
      if (pass) { br().probe[z] = day(); save(); }
      else if (K() && wrong && wrong.length) { K().owe(uniq(wrong)); save(); }
      return { pass, need, right, total };
    }
    // 四只神兽（§6.1）：盖了 5 个章、聊过 30 次、来过 60 天（不用连着）、能说的满 100 个
    function legend(id, extra) {
      const d = done(), k = K();
      if (id === 'book') return Object.keys(d).filter(x => /\.big$/.test(x) && d[x].g != null).length;
      if (id === 'chat') return Object.keys(d).reduce((a, x) => a + ['b', 'u', 'p', 'g'].filter(f => d[x][f] != null).length, 0) + (extra || 0);
      if (id === 'streak') return (T().days || 0);
      if (id === 'recall') return k ? k.stats().say : 0;
      return 0;
    }
    // 「📍 现在要做」点了：离开大地图，打开那一节（大聊天、今天该上的那一节都交给 EchoTeach.open）
    function go(lesson) { if (o.go) o.go(lesson); else if (o.open) o.open(lesson); }
    const api = {
      gymOK, gymNeed, canFight, lineMode, cover, probe, probeEnd, legend, LEGEND, go, asks,
      power: fade => POWER[Math.max(0, Math.min(2, fade | 0))],
      goText: () => tr('br.go'),
      objective: (g, who) => (g.probe ? '' : tr(/\.big$/.test(g.lesson) ? 'br.obj.big' : 'br.obj', { l: g.title || titleOf(g.lesson), who })),
      refuse: g => tr(/\.big$/.test(g.lesson) ? 'br.gym.big' : 'br.gym', { l: g.title || titleOf(g.lesson) }),
      legendTask: id => tr('br.lg.' + id, { n: LEGEND[id] }),
      t: tr,
    };
    return { fns, api, T: { taught, recentIds, idsOf, fill, pack, known, srcs, NAMES, POWER, MIX } };
  }

  // 网页里：换掉 E 上的函数，返回 E.teach（app.js 的 init 叫）
  function install(E) {
    const ET = root.EchoTeach || {};
    const old = {};
    NAMES.forEach(n => { old[n] = E[n]; });
    const B = create({
      E, old,
      course: () => ET.course, know: () => ET.know, mean: () => ET.mean, own: () => ET.own, teach: () => (E.S ? E.S.teach : null),
      open: x => (ET.open ? ET.open(x) : null),
      go: lesson => {
        if (E.closeModal) try { E.closeModal(); } catch (e) { /* 没有弹窗 */ }
        if (E.goHome) E.goHome();
        setTimeout(() => { const t = ET.today ? ET.today() : null; ET.open(t && (!lesson || t.lesson === lesson || /\.big$/.test(lesson)) ? t : lesson); }, 60);
      },
      say: (x, q) => (ET.say ? ET.say(x, q) : Promise.resolve(false)),
      contentAdd: ids => (ET.contentAdd ? ET.contentAdd(ids) : null),
      t: (k, v) => (ET.t ? ET.t(k, v) : k),
    });
    NAMES.forEach(n => { E[n] = B.fns[n]; });
    B.api.old = old; B.api.T = B.T;
    return B.api;
  }

  return { create, install, NAMES, POWER, MIX, LEGEND, PROBE_N, PROBE_OK };
});
