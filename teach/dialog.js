// 回声岛 · 和岛民说下来（window.TeachDialog / Node 模块）。规矩在 tools/teach/TEACH.md §4、§5、§7、§9。
// 不碰 DOM、不联网、不要 AI；对不对由 TeachMatch 判。这里只管：现在问什么、答了以后岛民说什么、下一步是哪一步。
//
// create(talk, { course, own, short, nodes, rng, upTo, know }) → D
//   talk  对话（TEACH_DATA 的 talks 里那一段，或者它的编号）   course  TeachCourse.wrap 的结果，或者原样的数据
//   own   学的人自己的 { name, form, COUNTRY, … }（存 S.teach.own 的那份；这里只读）
//   short 只走上半节那几步   nodes 只走这几步（TeachPlan 排好的）   know 现在不用
//
// D.turn() → { node, kind, say, want, wish, you, n, of, open, pick } | null（说完了）
//   kind  'say' 要开口 | 'pick' 听了挑卡片 | 'rest' 只有岛民说，听完叫 D.go()
//   say   岛民这一句，没有就是学的人先开口（open: true）。一句 = { id 全名, t 填好名字的字, p, v 声音念的字, voice: [先后念哪几段 { id, t }] }
//   wish  「你想说什么」那句意思的编号：'want.' + want（这门语言另有一句的是 'want.feel.good@ja'）       pick { cards: [{ id, t, r }] }
//   n / of 第几步、一共大约几步（按最长的走法算）
// D.hear(几种听法) → R       D.type(字) → R（打字的；日语、中文可以打罗马字 / 拼音）
//   R = { ok, band, heard, react: [岛民的反应，一口气说了两件就有两句], slots, also, done, openq,
//         ask, again, slow, show, cards, rude, let }
//   ok     这一步过了（差一点也算）。done：整段说完了；openq：最后那句没教过的问话
//   ask    'again' | 'slow'：他说的是「Sorry? / 慢一点」。again 就是要重说的那一句，slow 要念慢的；不算错、不算答了
//   没听清：第一次 again + slow；第二次 show = [1–3 句教过的，念出来或者点一下]（第一句就是这一步该说的：场面里是七块，亮的就是七块）；亮出来以后再说什么都往下走（let: true，不记成会说的）
//   band 'other'：听到了别的话。heard 写出来、提示「这儿试试说」，岛民不说「Sorry?」；第二次一样亮出 show
//   heard  名字换成他自己写的；难听的话是空的，rude: true（只写「差一点，再来」）
// D.show()  → 现在就亮出来（自己点的提示）       D.cards() → 三句里挑一句（不能出声的时候）
// D.pick(i) → R   点了第几句 / 第几张。挑错：{ ok: false, wrong: 编号, again }，三句的可以马上再挑；听了挑卡片的那步多一个 did（岛民照错的做）
// D.again(slow) → 岛民这一句（🔊 / 🐢；慢的不算「正常速度听懂」）       D.go() 往下走（kind 'rest'）
// D.ways() / D.opts() / D.live() → 这一步收的说法、TeachMatch 的 o、说话当中能不能停（TeachMatch.live）
// D.result() → { turns: [{ node, want, ids, ok, alone, by: 'voice'|'tap', help, near?, also?, heard?, got? 说到的数、东西 }], n, alone, spoken, pass, tap, left, ids, slots, picks, openq }
//   turns  TeachPlan 的 done() 直接能用；alone 没看提示、自己说出来的步数；pass 七成以上；tap 是点着聊完的
//   left   「还差这两句」：[{ node, want, you, show }]       slots 他说的他自己的（COUNTRY、LANG…；名字只有 true），可以存进 S.teach.own；'?' 不要存
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachDialog = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const NODE = typeof module !== 'undefined' && !!module.exports && typeof require === 'function';
  const match = () => root.TeachMatch || (NODE ? require('./match.js') : null);
  const PASS = .7, SHOW_AFTER = 2;
  const SLOT = /\{([A-Z]+)(\d?)(?::([A-Za-z]+))?\}/g;
  const NM = /\{NAME(?::[A-Za-z]+)?\}/;
  const UNION = { THING: ['thing', 'drink', 'food'] };
  const SELF = { NAME: 'tell.name', COUNTRY: 'tell.from', LANG: 'tell.speak' };                // 这几句说的才是学的人自己
  const arr = x => (Array.isArray(x) ? x : x ? [x] : []);
  const txt = v => (Array.isArray(v) ? v[0] : v && typeof v === 'object' ? v.t : v) || '';
  const rdg = v => (Array.isArray(v) ? v[1] : v && typeof v === 'object' ? v.r : '') || '';
  const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

  function create(talk, o) {
    o = o || {}; const M = match(), course = o.course, D = (course && course.data) || course || {}, rng = o.rng || Math.random;
    const id = typeof talk === 'string' ? talk : talk.id || Object.keys(D.talks || {}).find(k => D.talks[k] === talk) || '';
    const T = typeof talk === 'string' ? (Array.isArray(D.talks) ? D.talks.find(x => x.id === talk) : (D.talks || {})[talk]) : talk, N = T.nodes || {}, own = o.own || {};
    const cj = D.lang === 'ja' || D.lang === 'zh', unit = /^\d+/.exec(String(T.lesson || '').includes('.') ? T.lesson : (/\.(\d+)\./.exec(id) || [])[1] || '0')[0];
    const lesson = String(T.lesson || '').includes('.') ? String(T.lesson) : unit + '.' + (T.lesson || 5), upTo = o.upTo || (o.short ? lesson + 'a' : lesson);
    const only = o.nodes ? o.nodes.slice() : o.short && T.short ? T.short.slice() : null, allowed = k => has(N, k) && (!only || only.includes(k));
    const items = M.itemsOf(course, upTo), known = new Set(items.map(x => x.id)), byId = new Map(M.itemsOf(course).map(x => [x.id, x]));
    const who = txt(((D.own || {}).who || {})['who.' + T.who]);
    // 对话里知道的：他存着的 + 这一段里刚说的（刚说的算数）。'?' = 说了，可是单子里没有
    const mem = {}, said = {}; Object.keys(own).forEach(k => { if (/^[A-Z]+\d?$/.test(k) && own[k]) { const v = arr(own[k]); mem[k] = v[0]; v.slice(1).forEach((x, i) => { mem[k + (i + 2)] = x; }); } }); const mine = Object.assign({}, mem);
    const turns = [], picks = [], short1 = {}, seen = new Set(); let key = '', cur = null, openq = null;

    /* ---------- 一句话：空格填上 ---------- */
    const word = (cls, vid) => { for (const c of UNION[cls] || [cls.toLowerCase()]) { const w = ((D.own || {})[c] || {})[vid]; if (w) return w; } return null; };
    // 空格的值 → { t, r, id }；填不上 → null
    // sc = 提示用的：{ own: 这句说的是学的人自己, v: { 类: [这个场面里的值…] } }
    let sc = null;
    const held = (cls, k) => { if (!sc) return mem[cls + k]; const v = (sc.v[cls] || [])[k ? +k - 1 : 0]; if (cls === 'COUNTRY' || cls === 'LANG') return sc.own ? said[cls + k] || mine[cls + k] : v || (mem[cls + k] !== mine[cls + k] ? mem[cls + k] : ''); return v || mem[cls + k]; };
    function value(cls, k, form) {
      if (cls === 'WHO') return { t: who, r: '', id: 'who.' + T.who };
      if (cls === 'NAME') return own.name ? { t: String(own.name), r: '', id: '' } : null;
      const vid = held(cls, k), w = vid && vid !== '?' ? word(cls, vid) : null; if (!w) return null;
      let f = form; if (f && /^[A-Z]+$/.test(f)) { const y = held(f, ''), x = y && word(f, y); if (!x) return null; f = x.cnt || ''; }
      if (f && !(w.f && w.f[f])) { if (cj || cls !== 'N' || !/^(f|m|amt)$/.test(f)) return null; f = ''; }      // 西语、英语只有几个数要变（treinta y una），别的照原样
      const v = f ? w.f[f] : w; return { t: txt(v), r: rdg(v), id: vid };
    }
    const fills = t => { let ok = true; String(t).replace(SLOT, (m, c, k, f) => { if (!value(c, k, f)) ok = false; return m; }); return ok; };
    const HEAD = /(^|[.!?…]\s+)[¿¡"“«\s]*$/, big = (before, w) => (!cj && HEAD.test(before) ? w.charAt(0).toUpperCase() + w.slice(1) : w);   // 「¿{COLOUR}?」「Yes! {COLOUR}!」
    const single = x => { const m = match(); return m && m.one && course ? m.one(course.lang, x) : x; };      // 数是一，后面写单数
    const put = t => { const s = String(t).replace(SLOT, (m, c, k, f, at, all) => big(all.slice(0, at), value(c, k, f).t)); return cj ? s : single(s.charAt(0).toUpperCase() + s.slice(1)); };
    const pieces = p => { let sofar = ''; const L = arr(p).map(q => { let r = q[2]; const t = String(q[0]).replace(SLOT, (m, c, k, f, at, all) => { const v = value(c, k, f); r = v.r ? v.r : c === 'NAME' ? '' : r; return big(sofar + all.slice(0, at), v.t); }); sofar += t + ' '; return q.length > 2 ? [t, q[1], /\{/.test(q[0]) ? r || '' : q[2]] : r && /\{/.test(q[0]) ? [t, q[1], r] : [t, q[1]]; }); if (!cj) single(L.map(q => q[0])).forEach((t, i) => { L[i][0] = t; }); if (course && course.yi && L.some(q => q[2])) course.yi(L.map(q => q[0]), L.map(q => q[2])).forEach((r, i) => { if (L[i].length > 2) L[i][2] = r; }); return L; };
    function line(s) {
      const full = s.item || id + '.' + s.id, nameless = NM.test(s.t) && !own.name, t = nameless ? String(s.v || '').replace(SLOT, (m, c, k, f) => (value(c, k, f) || { t: '' }).t) : put(s.t);
      const voice = []; let v = s.v != null ? put(s.v) : t;
      // {COUNTRY} 一个空格：那个词一段声音，别的字一段
      const m = /\{(?!NAME|WHO)([A-Z]+)(\d?)(?::([A-Za-z]+))?\}/.exec(s.t);
      if (m) { const w = value(m[1], m[2], m[3]), rest = put(s.v != null ? s.v : s.t.replace(new RegExp('[¡¿]*' + m[0].replace(/[{}]/g, '\\$&') + '[\\s!?.,！？。、，]*'), '')); voice.push({ id: w.id, t: w.t }); if (/[\p{L}\p{N}]/u.test(rest)) voice.push({ id: full, t: rest }); v = voice.map(x => x.t).join(' '); } else if (v) voice.push({ id: full, t: v });
      return { id: full, t, p: nameless || !arr(s.p).length ? null : pieces(s.p), v, voice, g: s.g, who: s.who || T.who };
    }
    const met = (c, yes) => Object.keys(c || {}).every(k => (arr(c[k]).includes(mem[k])) === yes);
    const usable = s => met(s.if, true) && met(s.ifnot, false) && (fills(String(s.t).replace(NM, '')) && (!NM.test(s.t) || !!own.name || !!s.v));
    // 上半节：岛民的反应里用到后 3 个的不播
    const later = s => !!o.short && arr(s.p).some(q => { const it = byId.get(q[1]), g = (D.glue || {})[q[1]]; return it ? !known.has(it.id) : !!g && !!g.from && num(g.from) > num(lesson); });
    const num = x => { const q = String(x).split('.'); return +q[0] * 100 + +(q[1] || 0); };
    const first = (list, react) => { const L = arr(list), s = L.find(x => usable(x) && !(react && later(x))); return s ? line(s) : null; };

    /* ---------- 走到哪一步 ---------- */
    // 这一步收哪些概念；take 空着、只写了 you 的，就收 you 那一句
    const lineOf = i => (D.lines ? (Array.isArray(D.lines) ? D.lines.find(x => x.id === i) : D.lines[i]) : null) || null;
    const need = n => { if (arr(n.take).length || arr(n.plus).length || n.pick || !n.you) return n; const it = byId.get(n.you), ln = lineOf(n.you); return it ? { take: [it.c] } : ln ? { id: n.you, uses: arr(ln.uses) } : n; };
    const kind = n => { const q = need(n); return arr(q.take).length || arr(q.plus).length || q.uses ? 'say' : n.pick ? 'pick' : 'rest'; };
    // 下一步可以是哪几个：不许走的（只上半节）跳过去接着找；问不出话的、来过的不要
    function nexts(k) {
      const out = [], done = new Set([k]), todo = arr(N[k] && N[k].next).slice();
      while (todo.length) { const x = todo.shift(); if (done.has(x) || !has(N, x)) continue; done.add(x); if (seen.has(x)) continue; if (allowed(x)) { if (!arr(N[x].say).length || N[x].say.some(usable)) out.push(x); } else todo.push(...arr(N[x].next)); }
      return out;
    }
    const covers = (k, ids) => { const q = need(N[k]), A = arr(q.take), B = arr(N[k].you).concat(q.uses || []); return ids.filter(i => { const it = byId.get(i); return it && (takes(A).has(it.c) || B.includes(i)); }); };
    const takes = A => { const s = new Set(); A.forEach(c => { s.add(c); let k = 0; while (D.same && D.same[c] && k++ < 5) s.add(c = D.same[c]); }); return s; };
    function enter(k) {
      key = k || ''; cur = null; if (!k) return; seen.add(k); const n = N[k];
      cur = { n, say: first(n.say), kind: kind(n), miss: 0, other: 0, shown: null, offer: null, slow: false, wrong: 0 };
      if (!cur.say && arr(n.say).length) { const s = n.say.filter(x => fills(String(x.t).replace(NM, ''))).pop(); cur.say = s ? line(s) : null; }
      if (n.openq) openq = line(n.openq);
    }
    function longest(k, way) { let best = 0; arr(N[k].next).forEach(x => { if (has(N, x) && !way.has(x) && way.size < 24) { way.add(x); best = Math.max(best, (allowed(x) && kind(N[x]) !== 'rest' ? 1 : 0) + longest(x, way)); way.delete(x); } }); return best; }
    const steps = () => turns.length + picks.filter(p => p.done).length;

    /* ---------- 收哪些说法 ---------- */
    // 课分两版（teach/course.js）：这一格的示范两版不一样的（孩子「我是学生」、成年人「我上班」），说哪一版的都算对
    const twin = k => arr((D.also || {})[id + '/' + k]);
    const acc = () => {
      if (cur.acc) return cur.acc; const L = M.accepts(need(cur.n), { course, upTo }), got = new Set(L.map(a => a.t));
      twin(key).forEach(i => M.accepts({ id: i }, { course, upTo }).forEach(a => { if (!got.has(a.t)) { got.add(a.t); L.push(a); } })); return (cur.acc = L);
    };
    const opts = () => cur.opts || (cur.opts = M.options(course, { upTo, unit, who, me: { name: own.name || '' }, accepts: acc() }));

    /* ---------- 教过的说法写成一句能念的 ---------- */
    // {NAME} 只有「我叫…」才填他自己的名字；「这是…」拿样子那一句（别人的名字）。
    // 日语说自己、说别人是同一句（エマです）：这一步要的是别人的名字，就照别人的算
    const hers = () => { const A = cur ? arr(need(cur.n).take) : []; return !A.includes(SELF.NAME) && takes(A).has(SELF.NAME); };
    const PHONE = 'phone.this';   // 打电话先报的也是自己的名字（「Hello, this is …」「喂，你好，我是…」）
    const open = e => NM.test(e.t) && e.c !== PHONE && (e.c !== SELF.NAME || hers());
    function card(i, scene) {
      const it = byId.get(i), ln = it ? null : lineOf(i), e0 = it || ln; if (!e0) return null;
      const e = own.form && e0.self && e0.self !== own.form && e0.alt && e0.alt[own.form] ? Object.assign({}, e0, e0.alt[own.form]) : e0;
      sc = scene ? { v: scene, own: it ? it.c === PHONE || Object.values(SELF).includes(it.c) : arr(ln.uses).some(u => byId.has(u) && Object.values(SELF).includes(byId.get(u).c)) } : null;
      try {
        if (!fills(e.t) || (it && open(e))) { if (!it) return null; const x = scene && named(it, scene) || (it.ex ? card(it.ex, scene) : null); return x ? Object.assign(x, { id: it.id, ex: it.ex }) : null; }   // 还不知道他的国家：拿样子那一句
        return { id: i, t: put(e.t), p: arr(e.p).length ? pieces(e.p) : null };
      } finally { sc = null; }
    }
    // 「这是…」：这一步写的那句里有名字，就说那个名字
    function named(it, scene) { const nm = (scene.NAME || [])[0]; if (!nm || !NM.test(it.t) || SLOT.test(it.t.replace(NM, ''))) { SLOT.lastIndex = 0; return null; } SLOT.lastIndex = 0; return { t: it.t.replace(NM, nm[0]), p: arr(it.p).length ? it.p.map(q => (NM.test(q[0]) ? [q[0].replace(NM, nm[0]), q[1], nm[1] || ''] : q.slice())) : null }; }
    // 一句话的小块里有哪些数、颜色、东西、国家、名字
    const KIND = { n: 'N', colour: 'COLOUR', thing: 'THING', drink: 'THING', food: 'THING', country: 'COUNTRY', lang: 'LANG' };
    function holds(p, out) { arr(p).forEach(q => { const i = String(q[1] || ''), c = KIND[i.split('.')[0]]; if (c && word(c, i)) { const L = out[c] = out[c] || []; if (!L.includes(i)) L.push(i); } else if (/^(who|name)\./.test(i)) (out.NAME = out.NAME || []).push([String(q[0]).replace(/[^\p{L}\p{N}\s'’-]/gu, ''), q[2]]); }); return out; }
    // 这个场面里有什么：先看这一步写好的那句（you），没有的再看岛民刚说的
    function scene() { const ln = arr(cur.n.you).map(i => (byId.has(i) ? byId.get(i) : lineOf(i))).filter(Boolean)[0], a = holds(ln && ln.p, {}), b = holds(cur.say && cur.say.p, {}); Object.keys(b).forEach(k => { if (!a[k]) a[k] = b[k]; }); return a; }
    // 写好的那句说的是别人的国家（I'm from Japan.）：他自己的知道就说他自己的；不知道才拿它当样子（ex：点了不当成他的）
    const theirs = ln => { const h = holds(ln.p, {}); if (!arr(ln.p).length) ['country', 'lang'].forEach(c => Object.keys((D.own || {})[c] || {}).forEach(v => { if (String(ln.t).includes(txt(D.own[c][v]))) h[KIND[c]] = [v]; })); return arr(ln.uses).find(u => { const c = byId.has(u) && Object.keys(SELF).find(q => SELF[q] === byId.get(u).c); return c && h[c] && !(c === 'NAME' && hers()); }); };
    const fits = c => !!c && /^(clear|near)$/.test(M.judge([c.t], acc(), opts()).band);
    // 这一步该说的那句：写好的那句里只有教过的回声，就排第一；再补上 show 里合这场面的别的说法（最多 3 句）
    function model() {
      const n = cur.n, L = [], S = scene(); const add = (i, extra) => { const it = byId.get(i), c = card(i, S); if (!c || L.length >= 3 || L.some(x => x.t === c.t) || (extra && ((it && it.set) || c.ex)) || !fits(c)) return; L.push(c); };
      arr(n.you).forEach(i => { const ln = byId.has(i) ? null : lineOf(i); if (!L.length && (!ln || (arr(ln.uses).length && arr(ln.uses).every(u => known.has(u)))) && (ln || known.has(i))) { const u = ln && theirs(ln), c = u && card(u, S); if (c && !c.ex && fits(c)) L.push(c); else { add(i); if (u && L[0]) L[0].ex = i; } } });
      arr(n.show).forEach(i => add(i, L.length > 0)); if (!L.length) arr(n.you).forEach(i => { const ln = byId.has(i) ? null : lineOf(i); (ln ? arr(ln.uses).filter(u => known.has(u)) : []).forEach(u => add(u)); if (!L.length) add(i); }); if (!L.length) { const A = takes(arr(need(n).take)); items.filter(x => A.has(x.c)).forEach(x => add(x.id)); }
      if (!L.length) { const a = acc().find(x => fills(x.t)); if (a) L.push({ id: a.id || '', t: put(a.t), p: null }); }
      return L;
    }
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // 三句里挑一句：一句对的，两句别的（先拿打分的试过，答不对这一步的才放）
    function three() {
      const ok = model(); if (!ok.length) return [];
      const A = takes(arr(need(cur.n).take)), near = x => (T.kind !== 'lesson' || String(x.lesson) === lesson ? 0 : 1) + (Object.values(N).some(n => arr(n.take).includes(x.c)) ? 0 : .5), bad = [], plain = s => String(s).replace(/[^\p{L}\p{N}{}]/gu, '').toLowerCase(), said1 = acc().map(x => plain(x.t)), yn = arr(cur.n.take).some(c => /^say\.(yes|no)$/.test(c));
      // 「是日本人吗？」「我是巴西人」也说得通：别拿来当错的
      const also = x => said1.some(s => s.includes(plain(x.t))) || (yn && /^tell\./.test(x.c));
      const pool = shuffle(items.filter(x => !A.has(x.c) && !x.set)).map(x => [near(x) + (also(x) ? 9 : 0), x]).sort((a, b) => a[0] - b[0]);
      for (const [, x] of pool) { if (bad.length === 2) break; const c = card(x.id); if (c && !bad.some(b => b.t === c.t) && !ok.some(b => b.t === c.t) && !fits(c)) bad.push(c); }
      const right = ok[0], list = shuffle([right].concat(bad)); return list.map(c => Object.assign({}, c, { right: c === right }));
    }

    /* ---------- 答了以后 ---------- */
    const none = { ok: false, band: 'no', heard: '', react: [], slots: {}, also: [], done: false, openq: null, ask: '', again: null, slow: false, show: null, cards: null, rude: false, let: false };
    const R = x => Object.assign({}, none, { done: !key, openq: key ? null : openq }, x);
    // 他说的是「不是…」：问的就是这一个、又说了「不」，或者「不」就贴着这个词（忽略重音，国籍也查）
    const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const NOT = { en: /\bno\b|\bnot\b|n't|\bnope\b/i, es: /(^|[^\p{L}])no(?![\p{L}])/iu, ja: /いいえ|いえ|ちが|違|じゃ|では|ない|ません/, zh: /不|没/ };
    function denied(c, v, heard, asked) {
      const h0 = String(heard || ''), w0 = word(c, v), L = D.lang, no = NOT[L]; if (!w0 || !no || !no.test(h0)) return false; if (arr(asked).includes(v)) return true;
      const h = cj ? h0 : fold(h0), ws = [w0.t].concat(w0.ok || [], w0.nat || [], Object.values(w0.f || {})).map(x => (cj ? txt(x) : fold(txt(x)))).filter(Boolean).sort((a, b) => b.length - a.length);
      let at = -1, len = 0; for (const w of ws) { const i = h.indexOf(w); if (i >= 0) { at = i; len = w.length; break; } }
      if (at < 0) return false; const pre = h.slice(0, at), post = h.slice(at + len);
      return L === 'en' ? /(\bnot|n't)(\s+(from|speak|in|a|an|the))*\s*$/i.test(pre) : L === 'es' ? /(\bno\s+(?:soy|es|eres|hablo|vengo)(?:\s+de)?|no[\s,]+no\b[^.!?]*)\s*$/i.test(pre) : L === 'zh' ? /(不是|不要|不会说?|不说)\s*$/.test(pre) : /^(人|語)?(じゃ|では)(ない|あり)|^(を)?(話|はな)しません/.test(post);
    }
    // 用单个的词、成串的数、或者 plus 里的词答的（「笔」「五」「红色」「Book.」）：也记下是哪一个，岛民的反应才接得上
    function spoken(r) {
      const out = {}, set = i => { const c = KIND[String(i || '').split('.')[0]]; if (c && !SELF[c] && out[c] === undefined && word(c, i)) out[c] = i; }, a = acc()[r.i];
      if (a && a.one) set(a.one); arr(r.ids).forEach(i => { const it = byId.get(i); if (it && !it.set) set(it.c); }); if (a && a.uses) { const ln = lineOf(a.id), h = holds(ln && ln.p, {}); Object.keys(h).forEach(c => { if (h[c].length === 1) set(h[c][0]); }); }
      if (a && !a.id && !a.one && !a.uses && r.heard && M._ && M._.found) {
        const o0 = opts(), E = M._.engine(o0), L0 = M._.listOf(E, o0.own), T0 = M._.toks(E, r.heard, L0.cut);
        ['THING', 'COLOUR', 'N'].forEach(c => { if (out[c] !== undefined) return; const F = M._.found(E, T0, L0, c).filter(f => !denied(c, f.id, r.heard, [])); if (F.length === 1) out[c] = F[0].id; });
      }
      return out;
    }
    // 旧课包不带 _expect，按源文件补齐。对话测试逐个核对，防止两边不同。
    const EXPECT = {
      en: {
        "1.2.talk/e": 8, "1.2.use/b": {"n":3,"retry":"b8"}, "1.2.use/c": {"n":5,"retry":"c8"}, "1.3.use/a": 3, "1.3.use/b": 3, "1.5.talk/d": {"red":16,"blue":12}, "1.5.talk/d2": {"red":16,"blue":12}, "1.5.talk/d5": {"red":16,"blue":12}, "1.big/f": {"n":12,"retry":"f9"},
        "2.2.talk/d": 72,
        "6.1.talk/b": {"clock":"6:30","retry":"br1"}, "6.1.talk/c": {"clock":"6:30","pm":true}, "6.1.talk/d": "4:50", "6.1.use/a": {"clock":"7:00","retry":"ar8"}, "6.1.use/b": "8:30", "6.1.use/c": {"clock":"8:30","pm":true}, "6.big/c": "7:30", "6.big/c2": "7:30", "6.big/d": "7:30", "6.big/e": "7:30", "6.again/a": "7:30",
        "8.4.talk/d": {"n":2,"after":true}, "8.4.use/c": {"n":3,"retry":"cr2"}, "8.5.talk/e": 10, "8.big/e": 3,
        "9.1.use/a": 2, "9.2.talk/b": 12, "9.2.use/b": 4, "9.again/a": "10:30", "9.again/b": 9, "9.again/b2": 9,
        "10.1.talk/a": 2, "10.2.talk/c": 2, "10.big/a": 2, "10.big/b": 2, "10.big/b2": 2, "10.again/a": 3,
        "11.5.talk/d": 2, "11.5.use/c": {"n":2,"clock":"8:00"}, "11.again/d": 2
      },
      es: {
        "1.2.use/b": {"n":4,"retry":"b8"}, "1.2.use/d": {"n":5,"retry":"d8"}, "1.3.use/b": 2, "1.3.use/c": 2, "1.3.use/c2": 2, "1.5.talk/f": {"red":16,"blue":12}, "1.5.talk/g": {"red":16,"blue":12}, "1.5.talk/g5": {"red":16,"blue":12},
        "2.2.talk/d": 72,
        "6.1.talk/b": {"clock":"6:30","retry":"br1"}, "6.1.talk/c": {"clock":"6:30","pm":true}, "6.1.use/a": "5:00", "6.1.use/b": {"clock":"5:00","pm":true}, "6.1.use/c": "8:30", "6.big/d": "6:30", "6.big/e": "6:30", "6.big/e2": "6:30", "6.again/a": "6:30",
        "8.4.talk/d": 1, "8.4.use/c": {"n":2,"retry":"cr2"}, "8.big/e": 3,
        "9.1.use/a": 2, "9.2.talk/b": 12, "9.2.use/a": 4, "9.again/a": "10:30", "9.again/b": 9, "9.again/b2": 9,
        "10.1.talk/a": 2, "10.2.talk/c": 2, "10.big/a": 2, "10.big/b": 2, "10.big/b2": 2, "10.again/a": 3,
        "11.5.talk/d": 2, "11.5.talk/e": 2, "11.5.use/d": {"n":2,"clock":"8:00"}, "11.again/d": 4
      },
      ja: {
        "1.2.talk/d": {"n":8,"retry":"d9"}, "1.2.use/b": {"n":5,"retry":"b9"}, "1.2.use/d": 10, "1.2.use/e": 9, "1.3.use/c": 3, "1.5.talk/e": {"red":16,"blue":12}, "1.big/f": 12,
        "2.2.talk/d": 92, "2.2.use/d": 8,
        "6.1.talk/c": "6:30", "6.1.talk/d": {"clock":"6:30","pm":true}, "6.1.use/a": {"clock":"7:00","pm":true}, "6.1.use/b": {"clock":"7:00","pm":true}, "6.1.use/d": "6:30", "6.big/c": "7:30", "6.big/d": "7:30", "6.big/e": "7:30", "6.big/e2": "7:30", "6.again/a": "7:30",
        "8.4.talk/d": 1, "8.4.use/c": {"n":2,"retry":"c8"}, "8.big/e": 3,
        "9.1.use/a": 2, "9.2.talk/b": 12, "9.2.use/a": 8, "9.5.use/b": 3, "9.again/a": "10:30", "9.again/b": 8,
        "10.1.talk/a": 2, "10.1.use/d": 4, "10.2.talk/c": 2, "10.2.use/c": 3, "10.big/a": 2, "10.big/b": 2, "10.again/a": 3,
        "11.5.use/d": 2
      },
      zh: {
        "1.2.talk/e": 10, "1.2.use/b": {"n":5,"retry":"b_1"}, "1.2.use/d": {"n":7,"retry":"d_1"}, "1.3.use/b": 3, "1.3.use/d": 3, "1.5.talk/h": {"red":16,"blue":12},
        "2.2.talk/d": 92, "2.2.use/d": 8,
        "6.1.talk/d": "6:30", "6.1.talk/e": {"clock":"6:30","pm":true}, "6.1.use/a": "7:00", "6.1.use/b": {"pm":true}, "6.1.use/c": "8:30", "6.big/c": "7:30", "6.big/c2": "7:30", "6.big/d": "7:30", "6.big/f": "7:30", "6.again/a": "7:30",
        "8.4.talk/e": {"n":3,"after":false,"retry":"e8"}, "8.4.use/d": {"n":2,"after":true},
        "9.1.use/a": 2, "9.2.talk/b": 12, "9.2.use/b": 4, "9.again/a": "10:30", "9.again/b": 4,
        "10.1.talk/a": 2, "10.2.talk/c": 2, "10.2.use/c": 3, "10.big/a": 2, "10.big/b": 2, "10.again/a": 3,
        "11.5.talk/d": 2, "11.5.use/d": 2, "11.again/d": 4
      }
    };
    const expected = k => N[k]._expect || EXPECT[D.lang]?.[id.slice(3) + '/' + k];
    // 先核对本轮的值，再写记忆和接话。只比较确实说了的部分，允许简答。
    function correction(r, got, alt) {
      const v = expected(key); if (!v) return null;
      const e = typeof v === 'number' ? { n: v } : typeof v === 'string' ? { clock: v } : v;
      const a = alt || acc()[r.i], s = fold(r.heard || ''), frame = fold(a && a.t), N = Object.assign({}, got, r.slots);
      const num = x => /^n\.\d+$/.test(x) ? +x.slice(2) : null;
      let n = num(N.N), m = num(N.N2), want = e.n, bad = '', said = '';
      if (e.red) want = mem.COLOUR === 'colour.red' ? e.red : mem.COLOUR === 'colour.blue' ? e.blue : null;
      if (n == null && !e.clock && /^(?:once|twice)\b/.test(s)) n = s.startsWith('once') ? 1 : 2;
      if (n == null && D.lang === 'es' && /\b(la una|una vez)\b/.test(s)) n = 1;
      if (e.clock && n != null) {
        const [hour, minute] = e.clock.split(':').map(Number);
        if (want && m != null) { if (want !== n) bad = want; n = m; m = null; }
        else if (want && !/\bat\b|a las/.test(s)) { if (want !== n) bad = want; n = null; }
        if (n != null) {
          if (/\{n\} (to|past) \{n2\}/.test(frame) || /not .+half past/.test(frame)) [m, n] = [n, m];
          if (/\b(half past|thirty|y media|treinta)\b|半|じはん/.test(s + ' ' + frame)) m = 30;
          if (/\bquarter (past|to)\b|\b(y|menos) cuarto\b/.test(s)) m = 15;
          if (/\bto\b|\bmenos\b/.test(frame) && m) { n = n === 1 ? 12 : n - 1; m = 60 - m; }
          if (n !== hour) bad = hour;
          else if ((m || 0) !== minute) { bad = minute || hour; n = m; }
        }
      } else if (want && n != null && n !== want) bad = want;
      const y = lineOf(cur.n.you) || byId.get(cur.n.you), t = y && y.t || '', part = x => (t.match(x) || [])[0];
      if (e.pm && /\bmorning\b|de la manana|朝|あさ|早上|上午/.test(s)) bad = part(/evening|tarde|夜|晚上/i) || (D.lang === 'ja' ? '夜' : t);
      if (e.after != null) {
        const before = /\bbefore\b|以前|之前|饭前|飯前|yi\s*qian/.test(s), after = /\bafter\b|以后|以後|之后|饭后|飯後|yi\s*hou/.test(s);
        if (e.after ? before : after) bad = e.after ? (D.lang === 'zh' ? '以后' : 'after') : '以前';
      }
      if (!bad) return null;
      if (typeof bad === 'number') {
        const q = arr(y && y.p).find(p => p[1] === 'n.' + bad), w = word('N', 'n.' + bad);
        bad = q ? q[0].replace(/[.,!?。！？，、]/g, '') : bad === 30 && part(/half past|y media|半/i) || (w && w.t) || String(bad);
        said = n == null ? '' : (word('N', 'n.' + n) || {}).t || String(n);
      }
      const fix = arr(cur.n.react).find(x => x.id === e.retry);
      cur.miss++; const retry = fix && !cur.shown && !later(fix) && line(fix);
      // 重试只给本轮的示范，不能同时亮出同一小时的整点和半点。
      let cards = show().slice(0, 1);
      if (bad === '夜' && !t.includes(bad)) {
        const c = card(T.nodes[cur.n.next[0]]?.you);
        if (c && c.t.includes(bad) && fits(c)) cards = [c];
      }
      if (e.after && /^(after|以后)$/.test(bad)) {
        const seq = items.find(i => i.c === 'seq.after' && known.has(i.id));
        const c = seq && card(seq.id, { ACT: ['daily.dinner'] });
        if (c && fits(c)) cards = [c];
      }
      if (e.red && want) {
        // 价签随刚才选的颜色变，不能用示范句里另一只包的价钱。
        const price = items.find(i => i.c === 'tell.price' && known.has(i.id) && /\{N/.test(i.t));
        const c = price && (D.lang === 'zh' ? { id: price.id, t: price.t.replace(SLOT, word('N', 'n.' + want).t), p: null } : card(price.id, { N: ['n.' + want] }));
        if (c && fits(c)) cards = [c];
      }
      cur.shown = cards; cur.offer = cards.map(c => Object.assign({ right: true }, c));
      return R({ band: 'near', heard: r.heard, diff: [{ t: bad, at: Math.max(0, (cards[0]?.t || t).indexOf(bad)), n: bad.length, said }],
        again: retry || null, slow: !!retry, show: retry ? null : cards });
    }
    function settle(r, by, extra) {
      const n = cur.n, k = key, react = [], slots = {}, A = takes(arr(need(n).take)), asked = holds(cur.say && cur.say.p, {});
      const got = extra.let ? {} : spoken(r);
      if (!extra.let && (by === 'voice' || extra.typed)) { const retry = correction(r, got); if (retry) return retry; }
      Object.keys(r.slots || {}).forEach(q => {
        const c = q.replace(/\d/, ''); if (SELF[c] && c !== 'NAME' && denied(c, r.slots[q], r.heard, asked[c])) return;                // 「No, no soy de Perú」：不是秘鲁
        slots[q] = r.slots[q]; if (arr(r.ids).some(i => byId.has(i) && byId.get(i).c === SELF[c])) said[q] = r.slots[q]; if (q !== 'NAME') mem[q] = r.slots[q];
      });
      Object.keys(got).forEach(c => { if (slots[c] === undefined) slots[c] = mem[c] = got[c]; });
      // 没答上来就往下走：他没说的那样东西，岛民的反应里不许冒出来（别拿他自己的国家当朋友的国家）
      const hide = {}; if (extra.let) { const all = new Set(acc().flatMap(a => (String(a.t).match(SLOT) || []).map(x => /[A-Z]+/.exec(x)[0]))), main = items.filter(x => x.c === n.want).flatMap(x => (String(x.t).match(SLOT) || []).map(q => /[A-Z]+/.exec(q)[0])); all.forEach(c => { if (c === 'NAME' || c === 'WHO' || c === 'WORD' || A.has(SELF[c]) || mem[c] === undefined) return; if (!main.includes(c)) hide[c] = mem[c]; delete mem[c]; }); }
      const other = twin(k).flatMap(i => (byId.has(i) ? [i] : arr((lineOf(i) || {}).uses))), ids = arr(r.ids).filter(i => byId.has(i) && (covers(k, [i]).length || other.includes(i))); if (r.id && byId.has(r.id) && !ids.includes(r.id)) ids.unshift(r.id);
      const alone = by === 'voice' && !cur.shown && !extra.let, t = { node: k, want: n.want, ids: extra.let ? [] : ids, ok: !extra.let, alone, by, help: cur.shown || extra.let ? 0 : r.band === 'near' ? 1 : 2 };
      if (r.band === 'near') t.near = true; const said1 = Object.keys(slots).filter(c => c !== 'NAME' && !SELF[c.replace(/\d/, '')] && slots[c] !== '?' && slots[c] !== true).map(c => slots[c]); if (said1.length && !extra.let) t.got = said1; if (cur.slow || cur.read) t.heard = []; if (extra.typed) t.typed = true; if (extra.let) t.let = true; if (!alone) short1[k] = cur.shown || model(); turns.push(t);
      const a = !(extra.let && expected(k)) && first(n.react, true); if (a) react.push(a); Object.assign(mem, hide);
      let also = arr(r.also).filter(i => !ids.includes(i)); const rest = also.slice();
      let nx = nexts(k);
      for (;;) {                                                            // 一口气说了两件事：下一步已经答过了，直接听反应
        const hit = also.length ? nx.find(x => !expected(x) && covers(x, also).length) : ''; if (!hit) break;
        const c = covers(hit, also); also = also.filter(i => !c.includes(i)); seen.add(hit); if (!alone) short1[hit] = null; turns.push({ node: hit, want: N[hit].want, ids: extra.let ? [] : c, ok: true, alone, by, help: t.help, also: true, heard: [] });
        const b = first(N[hit].react, true); if (b) react.push(b); if (N[hit].openq) openq = line(N[hit].openq); nx = nexts(hit);
      }
      enter(nx.length ? nx[Math.floor(rng() * nx.length) % nx.length] : '');
      return R({ ok: true, band: r.band, heard: r.heard || '', react, slots, also: rest, let: !!extra.let });
    }
    function missed(r) {
      // 说成整点时原句型可能只收半点。另听一遍报时或饭前饭后，只用来提示，不靠它放行。
      const v = expected(key);
      if (v && r.heard && !r.rude && (typeof v === 'string' || v.clock || v.pm || v.after != null)) {
        if (v.after != null && /^饭[前后後][。！]?$/.test(r.heard)) { const retry = correction(r, {}); if (retry) return retry; }
        const take = v.after != null ? ['seq.before', 'seq.after'] : ['time.oclock', 'time.half', 'time.min', 'part.morning'];
        const A = M.accepts({ take }, { course, upTo }), q = M.judge([r.heard], A, opts());
        if (q.band === 'clear' || q.band === 'near') { const retry = correction(q, {}, A[q.i]); if (retry) return retry; }
      }
      if (r.band === 'other' && !r.rude) cur.other++; else cur.miss++;
      const heard = r.rude ? '' : r.heard, base = { band: r.band, heard, rude: !!r.rude };
      if (cur.shown) { if (r.heard || r.rude) return settle({ slots: {}, ids: [], also: [], band: r.band, heard }, 'voice', { let: true }); return R(Object.assign(base, { show: cur.shown })); }
      if (cur.miss + cur.other >= SHOW_AFTER) return R(Object.assign(base, { show: show() }));
      return R(r.band === 'other' ? base : Object.assign(base, { again: again(true), slow: true }));
    }
    function show() { if (!cur || cur.kind !== 'say') return null; if (!cur.shown) cur.shown = model(); cur.offer = cur.shown.map(c => Object.assign({ right: true }, c)); return cur.shown; }
    function again(slow) { if (!cur) return null; if (slow) cur.slow = true; return cur.say; }
    function hear(alts, typed) {
      if (!cur || cur.kind !== 'say') return R({});
      const list = arr(alts).map(x => String(x == null ? '' : x)).filter(x => x.trim()), r = typed ? M.typed(list[0] || '', acc(), opts()) : M.judge(list, acc(), opts());
      const ask = list.length && r.band !== 'clear' ? M.ask(list, Object.assign({}, opts(), { accepts: acc() })) : '';
      if (ask && !(r.band === 'near' && r.how === 'whole' && r.score > 80)) return R({ ask, again: again(true), slow: true });
      if (r.band === 'clear' || r.band === 'near') return settle(r, typed ? 'tap' : 'voice', typed ? { typed: true } : {});
      return missed(r);
    }
    function pick(i) {
      if (!cur) return R({});
      if (cur.kind === 'pick') {
        const p = cur.n.pick, c = arr(p.cards)[i]; if (!c) return R({}); let e = picks.find(x => x.node === key); if (!e) picks.push(e = { node: key, right: p.right, first: c === p.right, done: false });
        if (c !== p.right) return R({ wrong: c, did: c, again: cur.say });
        e.done = true; const a = first(cur.n.react, true), nx = nexts(key); enter(nx.length ? nx[Math.floor(rng() * nx.length) % nx.length] : ''); return R({ ok: true, band: 'clear', did: c, react: a ? [a] : [] });
      }
      const c = cur.offer && cur.offer[i]; if (!c) return R({});
      if (!c.right) { cur.wrong++; return R({ wrong: c.id, again: cur.say }); }
      const r = M.judge([c.t], acc(), opts()), g = { i: r.i, slots: r.slots, ids: r.ids, id: byId.has(c.id) ? c.id : r.id, also: r.also, band: 'clear', heard: '' };
      if (c.ex) g.slots = {};                                               // 点的是样子那一句（别人的国家）：不当成他的
      return settle(g, 'tap', {});
    }

    const start = allowed(T.start) ? T.start : only ? only.find(k => has(N, k)) : Object.keys(N)[0]; enter(start);
    const D1 = {
      turn() {
        if (!cur) return null; const n = cur.n, at = steps(), far = at + longest(key, new Set([...seen])), rest = cur.kind === 'rest';
        return { node: key, kind: cur.kind, say: cur.say, open: !cur.say, want: n.want || '', wish: n.want ? 'want.' + n.want + (arr(D.wish).includes(n.want) ? '@' + D.lang : '') : '', you: n.you || '', n: rest ? Math.max(1, at) : at + 1, of: rest ? Math.max(1, far) : far + 1,
          pick: cur.kind === 'pick' ? { cards: arr(n.pick.cards).map(c => { const cls = String(c).split('.')[0].toUpperCase(), w = word(cls, c) || card(c) || {}; return { id: c, t: txt(w) || c, r: rdg(w) }; }) } : null };
      },
      hear: alts => hear(alts, false), type: s => hear([s], true), pick, show,
      skip() { return cur && cur.kind === 'say' ? settle({ band: 'no' }, 'voice', { let: true }) : R({}); },
      cards() { if (!cur || cur.kind !== 'say') return null; if (!cur.three) cur.three = three(); cur.offer = cur.three; return cur.three.map(c => ({ id: c.id, t: c.t, p: c.p, ex: c.ex })); },
      again, read() { if (cur) cur.read = true; return cur && cur.say; },
      go() { if (!cur || cur.kind !== 'rest') return R({}); const a = first(cur.n.react, true), nx = nexts(key); enter(nx.length ? nx[Math.floor(rng() * nx.length) % nx.length] : ''); return R({ ok: true, react: a ? [a] : [] }); },
      ways: () => (cur ? acc() : []), opts: () => (cur ? opts() : null), live: () => (cur ? M.live(acc(), Object.assign({ talk: true }, opts())) : null),
      result(prior) {
        const all = prior ? prior.concat(turns) : turns;
        const n = all.length, alone = all.filter(t => t.alone).length, tap = all.some(t => t.by === 'tap'), ids = [...new Set([].concat(...all.map(t => t.ids)))];
        const right = T.kind === 'island' && tap ? t => t.ok && !t.let : t => t.alone;
        return { turns: all.map(t => Object.assign({}, t)), n, alone, spoken: all.filter(t => t.by === 'voice' && !t.let).length, pass: n > 0 && !cur && all.filter(right).length / n >= PASS, tap,
          left: all.filter(t => !right(t)).map(t => ({ node: t.node, want: t.want, you: N[t.node].you || '', show: short1[t.node] || arr(N[t.node].show).concat(N[t.node].you || []).map(card).filter(Boolean).slice(0, 1) })), ids, slots: Object.assign({}, said), picks: picks.map(p => ({ node: p.node, right: p.right, first: p.first })), done: !cur, openq: cur ? null : openq };
      } };
    return D1;
  }
  return { create };
});
