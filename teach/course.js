// 回声岛 · 读内容（window.TeachCourse / Node 模块）。规矩在 tools/teach/TEACH.md §6、§7。不碰 DOM（只有 load 在网页里插一个 <script>）。
//
// ==================== 打好的包长什么样（tools/teach/build.js 照这个出，别的文件照这个读）====================
// teach/data/<语言>.js 整个文件就是一句：
//   (function (g) { (g.TEACH_DATA = g.TEACH_DATA || {})['en'] = {…}; })(typeof window !== 'undefined' ? window : globalThis);
// teach/data/mean-<语言>-<意思语言>.js：
//   (function (g) { const m = g.TEACH_MEAN = g.TEACH_MEAN || {}; (m['en'] = m['en'] || {})['pt'] = { 编号: 意思 }; })(…同上…);
//
// TEACH_DATA['en'] = {
//   v: 1, lang: 'en',
//   items: { 'en.im_x': { c: 'tell.name', lesson: '0.1', n: 2, kind: 'frame', t, p, seg: ['I\'m', '{NAME}.'], r: […], g, ok: ['…'],
//                         ex: 'en.0.1.a', note?, pic?, self?, alt?: { f: { t, p, seg, r, ok } }, w?, set?: ['n.1', …], say?: 3,
//                         tiny?: 1 （太短，只跟读、不单独打分；build 照 §7 的规矩算）, clash?: [容易混的回声编号] } },
//   lines: { 'en.0.1.a': { lesson: '0.1', role: 'swap'|'look'|'new'|'extra'|'talk', t, p, seg, r, uses: [回声编号], g, ok?, w?, alt? } },
//   look:  { 'en.0.1.look': { lesson: '0.1', ex: [3 条 lines], mark: ['I\'m'], ask: 'en.0.1.d', wrong: ['Ben I\'m.'], g } },
//   talks: { 'en.0.1.talk': { lesson: '0.1', kind: 'lesson'|'use'|'island'|'again', who, start: 'a', short?: ['a', 'b'],
//            nodes: { a: { say: [{ id: 'a1', t, p, seg, r, g, v?, if?, ifnot? }], want, take: [概念], plus?, you: 编号, show: [回声编号],
//                          react: [写法同 say], next: ['b'], openq?: { id, t, p, seg, r, g, who }, pick?: { cards: [3 个], right } } } } },
//            （岛民每句话的意思、声音按全名找：'en.0.1.talk.a1'；island / again 没有自己的课，lesson 写这座岛最后一节 '0.5'）
//   hear:  { 'en.1.3.hear1': { lesson: '1.3', t, p, seg, r, g, reply: [回声编号] } },
//   own:   { country: { 'country.brazil': { t, r?, ok?, f?, fuse?, cnt?, no? } }, n: {…}, name: {…}, who: {…} },   类名照 own.json（小写）
//   glue:  { 'en.g.im': { t, r?, g, from: '0.1', as?, stick?, only? } },
//   same?: { '概念 a': '概念 b' },    （a 在这门语言里就是前面教过的 b；对话里照样写 a）
//   units: [ { z: 0,
//              lessons: [ { id: '0.1', items: [正好 6 个，前 3 个是上半节], lines: [编号], look: 编号, talk: 编号, use: 编号, hear: [编号],
//                           who?, errand? （计划里那一块原样抄） } ],
//              big: 大聊天的编号, again: 隔天那 4 句的编号, probe?: [[3 个编号]…], cast?: {…} } ]
//   letters?: [{ id, t, r }], pairs?: { <母语>: [{ id, a, b }] }        （文字和听辨，第二批；没有就不出）
//   adult?: {                                                            （成年人那一份，来自 tools/teach/lang/<语言>/adult.json；没写到的都和孩子的一样）
//     lines: { 编号: 和上面 lines 里的一样 },   swap: { 旧编号: 新编号 }   （这一节练的句子换掉；看一看、回声的样子、对话的示范跟着换）
//     you / want / take: { '对话/格': … },      look: { 编号: { id?, wrong?, g? } }   （讲法也换了的另有编号 id，意思按新编号找）
//     hide: [编号]                              （成年人不抽的）
//     who: { 对话: { who?, say: { 旧编号: 新的一句 } } } }                  （换了人说的）
// }
// 每个有 t 的都带 seg 和 r 两列（一样长）：seg 是接得回 t 的字块，r 是每块的读音（英语、西语没有读音就照抄 seg）。lesson 一律写全：'0.1'。
//
// TEACH_MEAN['en']['pt'] = { 编号: 意思 }，编号有这些：回声、句子、look、hear、小词、自己的词，岛民的话用全名（'en.0.1.talk.a1'），
//   'want.<概念>'（你想说什么）、'title.0.1' 'can.0.1' 'title.0' 'can.0'（这一节、这座岛叫什么、学完会什么）、'who.sam'（人名）。
// TEACH_MEAN[语言]['en'] 每门都要有：没有翻的时候就退到它；条目自己带 g 的（回声、句子、look、小词…）不用再抄一遍。
// =======================================================================================================
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachCourse = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  // 一个空格收哪几类自己的词；没写的就收同名的那一类
  const SLOT = { THING: ['thing', 'drink', 'food'] };
  const slotRe = /\{([A-Z]+)(\d?)(?::[A-Za-z]+)?\}/g;
  const slotsIn = t => { const out = []; String(t || '').replace(slotRe, (_, c, k) => (out.push(c + k), '')); return out; };

  /* ---------- 一门课两版：孩子和 13–17 岁一版，成年人一版。只在这里换一次、藏一次 ---------- */
  // 收进抽屉：按编号还取得到，数的时候、排课的时候看不见（做到一半的课、昨天问的那句，换了人也接得上）
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const tuck = (o, k, v) => { if (!has(o, k)) Object.defineProperty(o, k, { value: v, enumerable: false, configurable: true, writable: true }); };
  const cell = s => { const i = s.lastIndexOf('/'); return [s.slice(0, i), s.slice(i + 1)]; };
  const saysIn = t => [].concat(...Object.keys((t && t.nodes) || {}).map(k => [].concat(t.nodes[k].say || [], t.nodes[k].react || [], t.nodes[k].openq || [])));
  // 返回 { D 这一版的课, mine 别的那版的编号 → 这一版里是哪句（没有就是 null）, says 别的那版岛民说的话 }。
  // D.also = { '对话/格': [别的那版这一格的示范] }：两版的答案都算对（dialog.js）；数不到，存不下来
  function edition(data, grown) {
    const A = data && data.adult; if (!A) return { D: data, mine: id => id, says: {} };
    const D = Object.assign({}, data), L0 = data.lines || {}, NEW = A.lines || {}, swap = A.swap || {}, turn = {}, says = {}, also = {}; delete D.adult;
    const sayId = (t, k) => t + '.' + k, who = A.who || {}, look = A.look || {}, T = Object.assign({}, data.talks);
    // 成年人的对话：换示范、换要说什么、多收几个、换人说
    const own = {}, open = t => { if (!own[t] && T[t]) { own[t] = T[t] = Object.assign({}, T[t], { nodes: Object.assign({}, T[t].nodes) }); Object.keys(T[t].nodes).forEach(k => { T[t].nodes[k] = Object.assign({}, T[t].nodes[k]); }); } return T[t]; };
    const at = s => { const [t, k] = cell(s), x = open(t); return (x && x.nodes[k]) || {}; };
    Object.keys(data.talks || {}).forEach(t => { const N = data.talks[t].nodes || {}; Object.keys(N).forEach(k => { if (has(swap, N[k].you)) at(t + '/' + k).you = swap[N[k].you]; }); });
    Object.keys(A.you || {}).forEach(s => { at(s).you = A.you[s]; });
    Object.keys(A.want || {}).forEach(s => { at(s).want = A.want[s]; });
    Object.keys(A.take || {}).forEach(s => { const n = at(s); n.take = (n.take || []).concat(A.take[s]); });
    Object.keys(who).forEach(t => {
      const x = open(t), S = who[t].say || {}; if (!x) return; if (who[t].who) x.who = who[t].who;
      const put = s => (has(S, s.id) ? S[s.id] : s);
      Object.keys(x.nodes).forEach(k => { const n = x.nodes[k]; if (n.say) n.say = n.say.map(put); if (n.react) n.react = n.react.map(put); if (n.openq) n.openq = put(n.openq); });
    });
    Object.keys(own).forEach(t => Object.keys(own[t].nodes).forEach(k => { const a = data.talks[t].nodes[k].you, b = own[t].nodes[k].you; if (a !== b) also[t + '/' + k] = [grown ? a : b].filter(Boolean); }));
    // 编号对编号：换掉的句子、换了人说的话、另写了讲法的「看一看」
    const pair = (a, b) => { if (grown) turn[a] = b; else if (!has(turn, b)) turn[b] = a; };
    Object.keys(swap).forEach(a => { if (grown || has(NEW, swap[a])) pair(a, swap[a]); });
    Object.keys(look).forEach(a => { if (look[a].id) pair(a, look[a].id); });
    Object.keys(who).forEach(t => saysIn(data.talks[t]).forEach(s => { const n = (who[t].say || {})[s.id]; if (!n) return; pair(sayId(t, s.id), sayId(t, n.id)); says[sayId(t, grown ? s.id : n.id)] = grown ? s : n; }));

    if (!grown) {                                                           // 孩子和 13–17 岁：一个字不换，只把成年人的收进抽屉
      D.lines = Object.assign({}, L0); Object.keys(NEW).forEach(id => tuck(D.lines, id, NEW[id]));
      D.look = Object.assign({}, data.look); Object.keys(look).forEach(id => { if (look[id].id && D.look[id]) tuck(D.look, look[id].id, Object.assign({}, D.look[id], { ex: D.look[id].ex.map(x => swap[x] || x), ask: swap[D.look[id].ask] || D.look[id].ask }, look[id])); });
    } else {
      const les = {}, role = {}, keep = new Set(Object.keys(A.you || {}).map(s => A.you[s])), used = new Set(), to = id => (has(swap, id) ? swap[id] : id);
      D.units = (data.units || []).map(u => Object.assign({}, u, u.probe ? { probe: u.probe.map(p => p.map(to)) } : {}, { lessons: (u.lessons || []).map(l => (les[l.id] = Object.assign({}, l, { lines: (l.lines || []).slice() }))) }));
      // 换句子：新句子接旧句子的位置；顶上来的是课里本来就有的，只改它是哪一类。对话里还要用的旧句子留着当 talk
      Object.keys(swap).forEach(a => {
        const o = L0[a], b = swap[a], l = o && les[o.lesson]; if (!l) return; const i = l.lines.indexOf(a), r = role[a] || o.role;
        if (has(NEW, b)) { l.lines.splice(i, 1, b); used.add(b); } else { l.lines.splice(i, 1); if (r !== 'talk') role[b] = r; }
        if (keep.has(a)) { l.lines.push(a); role[a] = 'talk'; }
      });
      Object.keys(NEW).forEach(id => { if (!used.has(id) && les[NEW[id].lesson]) les[NEW[id].lesson].lines.push(id); });
      // 藏起来：对话还要用的当 talk
      const need = new Set(); Object.keys(T).forEach(t => Object.keys(T[t].nodes || {}).forEach(k => { if (T[t].nodes[k].you) need.add(T[t].nodes[k].you); }));
      (A.hide || []).forEach(id => { const o = L0[id], l = o && les[o.lesson]; if (!l) return; if (need.has(id)) role[id] = 'talk'; else { l.lines = l.lines.filter(x => x !== id); turn[id] = null; } });
      const live = new Set([].concat(...Object.keys(les).map(k => les[k].lines))), one = id => { const e = has(NEW, id) ? NEW[id] : L0[id]; return role[id] && role[id] !== e.role ? Object.assign({}, e, { role: role[id] }) : e; };
      D.lines = {}; const put = id => { if (live.has(id) && !has(D.lines, id)) D.lines[id] = one(id); };
      Object.keys(L0).forEach(id => { if (has(NEW, swap[id])) put(swap[id]); put(id); }); Object.keys(NEW).forEach(put);
      Object.keys(L0).forEach(id => tuck(D.lines, id, L0[id])); Object.keys(NEW).forEach(id => tuck(D.lines, id, NEW[id]));
      D.look = {}; Object.keys(data.look || {}).forEach(id => { const x = data.look[id], v = look[id]; D.look[(v && v.id) || id] = v || x.ex.concat(x.ask).some(k => has(swap, k)) ? Object.assign({}, x, { ex: x.ex.map(to), ask: to(x.ask) }, v) : x; });
      Object.keys(look).forEach(id => { if (look[id].id && data.look[id]) { delete D.look[look[id].id].id; tuck(D.look, id, data.look[id]); const l = les[data.look[id].lesson]; if (l) l.look = look[id].id; } });
      D.items = Object.assign({}, data.items); Object.keys(D.items).forEach(id => { if (has(swap, D.items[id].ex)) D.items[id] = Object.assign({}, D.items[id], { ex: swap[D.items[id].ex] }); });
      D.talks = T;
      // 换了人说：这一节是谁、差事是谁的、最后那句是谁喊的，也跟着换
      Object.keys(who).forEach(t => {
        const x = T[t], l = x && les[x.lesson]; if (!l) return; const w = who[t].who, er = v => { l.errand = Object.assign({}, l.errand, v); };
        if (w && x.kind === 'lesson') l.who = w; if (w && x.kind === 'use' && l.errand) er({ who: w });
        const q = saysIn({ nodes: x.nodes }).length && Object.keys(x.nodes).map(k => x.nodes[k].openq).filter(Boolean)[0]; if (q && q.who && l.errand && l.errand.next) er({ next: Object.assign({}, l.errand.next, { who: q.who }) });
      });
    }
    tuck(D, 'also', also);
    return { D, says, mine: id => (has(turn, id) ? turn[id] : id) };
  }

  // aud：'adult' 成年人那一版；别的（孩子、13–17 岁、还不知道是谁）都是孩子那一版
  function wrap(data, aud) {
    const grown = aud === 'adult', E = edition(data, grown), D = E.D, U = D.units || [];
    const lessons = [], byLes = {}, place = {}, unitOf = {};
    U.forEach(u => {
      unitOf[u.z] = u;
      (u.lessons || []).forEach((l, k) => {
        const e = Object.assign({}, l, { z: u.z, n: k + 1, i: lessons.length, last: k === u.lessons.length - 1 });
        lessons.push(e); byLes[e.id] = e;
        e.items.forEach((id, n) => { place[id] = { les: e.i, n: n + 1 }; });
        (e.lines || []).forEach(id => { place[id] = { les: e.i }; });
      });
    });
    Object.getOwnPropertyNames(data && data.adult ? D.lines : {}).forEach(id => { const l = !place[id] && byLes[D.lines[id].lesson]; if (l) place[id] = { les: l.i }; });   // 收在抽屉里的也知道是哪一节的
    const order = lessons.reduce((a, l) => a.concat(l.items), []);
    const says = {};                         // 岛民的话：全名 → 那一句
    Object.keys(D.talks || {}).forEach(t => {
      const nodes = D.talks[t].nodes || {};
      Object.keys(nodes).forEach(k => {
        [].concat(nodes[k].say || [], nodes[k].react || [], nodes[k].openq || []).forEach(s => { if (s && s.id) says[t + '.' + s.id] = s; });
      });
    });
    Object.keys(E.says).forEach(k => { if (!says[k]) says[k] = E.says[k]; });
    const words = {};                        // 自己的词：编号 → 词
    Object.keys(D.own || {}).forEach(c => Object.keys(D.own[c]).forEach(id => { words[id] = Object.assign({ cls: c }, D.own[c][id]); }));
    const TAB = [['item', D.items], ['line', D.lines], ['look', D.look], ['talk', D.talks], ['hear', D.hear], ['glue', D.glue], ['own', words], ['say', says]];
    const type = id => { for (const [k, t] of TAB) if (t && Object.prototype.hasOwnProperty.call(t, id)) return k; return null; };
    const get = id => { const k = type(id); return k ? TAB.find(x => x[0] === k)[1][id] : null; };

    const lesson = id => byLes[String(id).replace(/[ab]$/, '')] || null;
    // 教到哪儿了：'0.2' = 到这一节为止，'0.2a' = 只到这一节的上半节；不给 = 全部
    const upTo = at => {
      if (at === undefined || at === null || at === '') return order.slice();
      const l = lesson(at); if (!l) return [];
      const half = /a$/.test(String(at));
      return lessons.slice(0, l.i).reduce((a, x) => a.concat(x.items), []).concat(half ? l.items.slice(0, 3) : l.items);
    };
    const same = c => { const m = D.same || {}; let k = 0; while (m[c] && k++ < 5) c = m[c]; return c; };
    const byC = {};
    order.forEach(id => { const it = D.items[id]; if (it) (byC[it.c] = byC[it.c] || []).push(id); });
    // 一个概念对应哪些回声；at 给了就只算教到那儿的
    const concept = (c, at) => {
      const list = (byC[c] || []).concat(same(c) !== c ? byC[same(c)] || [] : []);
      if (at === undefined || at === null) return list;
      const ok = new Set(Array.isArray(at) ? at : upTo(at));
      return list.filter(id => ok.has(id));
    };
    // 一句话里用到哪些回声（回声就是它自己）
    const uses = id => {
      if (D.items[id]) return [id];
      const e = (D.lines || {})[id] || null;
      return e ? (e.uses || []).filter(u => D.items[u]) : [];
    };
    const at = id => (place[id] ? place[id].les : -1);
    const own = cls => {
      const key = String(cls || '').replace(/[^A-Za-z]/g, ''), out = {};
      (SLOT[key.toUpperCase()] || [key.toLowerCase()]).forEach(c => Object.assign(out, (D.own || {})[c] || {}));
      return out;
    };
    // 说的人是男是女写法不一样的：form 'm' / 'f'，没挑就照 t
    const view = (id, form) => {
      const e = typeof id === 'string' ? get(id) : id;
      const a = e && form && e.self !== form && e.alt && e.alt[form];
      return a ? Object.assign({}, e, a) : e;
    };
    const withUse = {}, allLines = Object.keys(D.lines || {}); allLines.forEach(k => (D.lines[k].uses || []).forEach(u => { (withUse[u] = withUse[u] || []).push(k); }));
    const linesOf = (id, f) => (id ? withUse[id] || [] : allLines).filter(k => !f || f(D.lines[k], k));
    // 一块一块里自己的词、人名、数（上面一律带卡片，不算考）
    const cards = id => { const e = get(id); return e && e.p ? [...new Set(e.p.map(x => x[1]).filter(x => words[x]))] : []; };
    // 有的数、颜色、东西课里自己就教（One, two, three…、red）：这个词是哪几条教的（plan.js 见过就不再摆卡片，不然答案就写在旁边）
    const teaches = {}; order.forEach(id => { const e = get(id), cs = cards(id), all = cs.length && e.p.every(x => cs.includes(x[1])) ? cs : []; new Set([...((e && e.set) || []), ...all]).forEach(w => { (teaches[w] = teaches[w] || []).push(id); }); });

    // 一段对话的走法：[[节点…]…]。only = 只走这几个节点；最多 60 条，绕圈的不重走
    const paths = (tid, only) => {
      const t = (D.talks || {})[tid]; if (!t) return [];
      const ok = k => t.nodes[k] && (!only || only.includes(k)), out = [];
      const go = (k, seen) => {
        if (out.length >= 60) return;
        const way = seen.concat(k), nx = (t.nodes[k].next || []).filter(x => ok(x) && !way.includes(x));
        if (!nx.length) { out.push(way); return; }
        nx.forEach(x => go(x, way));
      };
      const s = ok(t.start) ? t.start : Object.keys(t.nodes).find(ok);
      if (s) go(s, []);
      return out;
    };
    // 这个数（星期…）在哪几串里
    const runs = {}; order.forEach(id => ((D.items[id] || {}).set || []).forEach(v => (runs[v] = runs[v] || []).push(id)));
    const turnUses = (tid, k) => { const t = (D.talks || {})[tid], n = t && t.nodes[k]; return n && n.you ? uses(n.you) : []; };
    // 哪几处岛民的问话，用这个回声去答：[[对话, 节点]]
    let asks = null;
    const replies = id => {
      if (!asks) {
        asks = {};
        Object.keys(D.talks || {}).forEach(tid => {
          const t = D.talks[tid]; if (t.kind !== 'lesson' && t.kind !== 'island') return;
          Object.keys(t.nodes).forEach(k => {
            const n = t.nodes[k]; if (!(n.say || []).length || !n.you) return;
            const u = uses(n.you); if (u.length === 1) (asks[u[0]] = asks[u[0]] || []).push([tid, k]);
          });
        });
      }
      return asks[id] || [];
    };

    return {
      data: D, grown: grown && !!(data && data.adult), mine: E.mine, now() { return this; }, lang: D.lang, v: D.v, units: U, lessons, order,
      get, type, word: id => words[id] || null, own, uses, at, upTo, concept, same, view,
      lesson, next: id => { const l = lesson(id); return l ? lessons[l.i + 1] || null : lessons[0] || null; },
      unit: z => unitOf[z] || null, lessonOf: id => (place[id] ? lessons[place[id].les].id : null), nOf: id => (place[id] ? place[id].n : 0),
      half: id => (place[id] ? (place[id].n <= 3 ? 'a' : 'b') : ''),
      set: id => ((D.items[id] || {}).set || []).slice(), need: id => (D.items[id] || {}).say || ((D.items[id] || {}).set || []).length, runs: v => runs[v] || [], tiny: id => !!(D.items[id] || {}).tiny,
      slots: id => { const e = get(id); return e ? [...new Set(slotsIn(e.t))] : []; },
      linesOf, cards, taughtBy: w => teaches[w] || [], paths, turnUses, replies,
      numberKey: c => /^(time\.(oclock|half|min)|at\.time|event\.at|meet\.at|it\.leaves|ask\.isok)$/.test(c) ? 'hour'
        : /^(tell\.(age|price)|family\.n|want\.n|take\.no|room\.no|table\.for|order\.unit|in\.min|for\.nights|times\.day|date\.(on|daynum))$/.test(c) ? c : '',
      others: id => uses(id).some(i => OTHERS.test(D.items[i].c || '')),
      yi: D.lang === 'zh' ? yi : (ts, rs) => rs,
      letters: () => D.letters || [], pairs: first => (D.pairs || {})[first] || [],
    };
  }

  // 现在是谁在用：只问 EchoWho（Node 里没有它，就是孩子那一版）
  const audNow = () => { const W = root.EchoWho; try { return W && W.aud ? W.aud() : ''; } catch (e) { return ''; } };
  // 一门课给出去的是同一个东西，里面照「现在是谁」指着其中一版：页面早就拿在手里了，换了人不用重新拿，问到的马上就是另一版。
  // 要一口气用很多次的，先叫一声 now() 拿定一版；它变了就是换了人
  function both(data) {
    const young = wrap(data); if (!data.adult) return young; let old = null;
    const cur = () => (audNow() === 'adult' ? old || (old = wrap(data, 'adult')) : young), F = {};
    // 照着它另做一份、或者在它身上换掉一两样的（测试里这么用）：now() 给的就是换过的那一份
    let changed = false; const now = function () { return this === F && !changed ? cur() : this; }, set = k => function (v) { if (this === F) changed = true; Object.defineProperty(this, k, { value: v, enumerable: true, configurable: true, writable: true }); };
    Object.keys(young).forEach(k => Object.defineProperty(F, k, { enumerable: true, configurable: true, set: set(k), get: k === 'now' ? () => now : () => cur()[k] }));
    return F;
  }

  /* ---------- 拿数据：网页里插 <script>（file:// 也行），Node 里 require ---------- */
  const tables = () => ({ data: (root.TEACH_DATA = root.TEACH_DATA || {}), mean: (root.TEACH_MEAN = root.TEACH_MEAN || {}) });
  const going = {}, made = {};
  function fetchJs(name, have) {
    if (have()) return Promise.resolve(true);
    if (going[name]) return going[name];
    const done = ok => { delete going[name]; return ok; };
    if (typeof document !== 'undefined' && document.createElement) {
      return (going[name] = new Promise(ok => {
        const s = document.createElement('script');
        s.src = M.base + name; s.async = true;
        s.onload = () => ok(have()); s.onerror = () => { s.remove(); ok(false); };
        (document.head || document.documentElement).appendChild(s);
      }).then(done));
    }
    if (typeof module !== 'undefined' && typeof require === 'function') { try { require('./data/' + name); } catch (e) { /* 没有这份就算没有 */ } }
    return Promise.resolve(have());
  }
  // 「一」后面的空格填好以后，拼音跟着变：后面是四声、轻声念 yí（一份、一个），别的念 yì（一瓶、一只）。单念的 yī 不动
  // 说的是别人（「这是……」「她叫……」「我碰见了……」）：空格里放课里认识的人，不放学的人自己的
  const OTHERS = /^(this\.is|tell\.hisname|he\.from|tell\.age|be\.job|be\.adj|very\.x|that\.is|did\.meet|ask\.speakto|give\.this)$/;
  const yi = (ts, rs) => { for (let i = 0; i + 1 < ts.length; i++) if (/一$/.test(ts[i]) && /^y[íì]$/.test(rs[i] || '') && rs[i + 1]) { const s = String(rs[i + 1]).trim().split(/[\s']+/)[0]; rs[i] = /[àèìòùǜ]/.test(s) || !/[āēīōūǖáéíóúǘǎěǐǒǔǚ]/.test(s) ? 'yí' : 'yì'; } return rs; };
  const M = {
    base: 'teach/data/', wrap, slotsIn, yi,
    get: lang => { const d = tables().data[lang]; if (!d) return null; if (!made[lang] || made[lang].d !== d) made[lang] = { d, c: both(d) }; return made[lang].c; },
    load: lang => fetchJs(lang + '.js', () => !!tables().data[lang]).then(ok => (ok ? M.get(lang) : null)),
    loadMean: (lang, mean) => fetchJs('mean-' + lang + '-' + mean + '.js', () => !!(tables().mean[lang] || {})[mean]),
  };
  return M;
});
