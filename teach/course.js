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

  function wrap(data) {
    const D = data, U = D.units || [];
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
    const order = lessons.reduce((a, l) => a.concat(l.items), []);
    const says = {};                         // 岛民的话：全名 → 那一句
    Object.keys(D.talks || {}).forEach(t => {
      const nodes = D.talks[t].nodes || {};
      Object.keys(nodes).forEach(k => {
        [].concat(nodes[k].say || [], nodes[k].react || [], nodes[k].openq || []).forEach(s => { if (s && s.id) says[t + '.' + s.id] = s; });
      });
    });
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
      data: D, lang: D.lang, v: D.v, units: U, lessons, order,
      get, type, word: id => words[id] || null, own, uses, at, upTo, concept, same, view,
      lesson, next: id => { const l = lesson(id); return l ? lessons[l.i + 1] || null : lessons[0] || null; },
      unit: z => unitOf[z] || null, lessonOf: id => (place[id] ? lessons[place[id].les].id : null), nOf: id => (place[id] ? place[id].n : 0),
      half: id => (place[id] ? (place[id].n <= 3 ? 'a' : 'b') : ''),
      set: id => ((D.items[id] || {}).set || []).slice(), need: id => (D.items[id] || {}).say || ((D.items[id] || {}).set || []).length, runs: v => runs[v] || [], tiny: id => !!(D.items[id] || {}).tiny,
      slots: id => { const e = get(id); return e ? [...new Set(slotsIn(e.t))] : []; },
      linesOf, cards, taughtBy: w => teaches[w] || [], paths, turnUses, replies,
      yi: D.lang === 'zh' ? yi : (ts, rs) => rs,
      letters: () => D.letters || [], pairs: first => (D.pairs || {})[first] || [],
    };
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
  const yi = (ts, rs) => { for (let i = 0; i + 1 < ts.length; i++) if (/一$/.test(ts[i]) && /^y[íì]$/.test(rs[i] || '') && rs[i + 1]) { const s = String(rs[i + 1]).trim().split(/[\s']+/)[0]; rs[i] = /[àèìòùǜ]/.test(s) || !/[āēīōūǖáéíóúǘǎěǐǒǔǚ]/.test(s) ? 'yí' : 'yì'; } return rs; };
  const M = {
    base: 'teach/data/', wrap, slotsIn, yi,
    get: lang => { const d = tables().data[lang]; if (!d) return null; if (!made[lang] || made[lang].data !== d) made[lang] = wrap(d); return made[lang]; },
    load: lang => fetchJs(lang + '.js', () => !!tables().data[lang]).then(ok => (ok ? M.get(lang) : null)),
    loadMean: (lang, mean) => fetchJs('mean-' + lang + '-' + mean + '.js', () => !!(tables().mean[lang] || {})[mean]),
  };
  return M;
});
