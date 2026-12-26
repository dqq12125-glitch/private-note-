// 回声岛 · 试炼的引擎（window.TeachTrial / Node 模块）。规矩：handoff/openworld/build/legend-plan.md §6；题库：teach/trial/<语言>.js（ECHO_TRIAL）；意思：teach/trial/mean.js。
// 只有规则：不碰 DOM、不联网、不出声。界面在 teach/trial-ui.js，打一架那半在 L3。
//
// const T = TeachTrial.start({ bank, mon, rng, day, who, last, resume, own })
//   T.now()              现在这一步 { kind: 'say'|'pic'|'shop'|'card'|'rest'|'end', part, i, of, q, line, stones, mode: ''|'re'|'more'|'half', card, scene }
//   await T.hear(alts)   他说了一句（识别给的几种写法）→ { v: 'lit'|'short'|'half'|'unsure'|'worry'|'free', lit 亮了几块, line 它接的话, stones, heard }
//   T.silent(kind)       没声音、按了「帮帮我」：'quiet' | 'wind' | 'mic' → { show: 'demo'|'read'|'wind'|'type', t 示范的那一句 / 三句 }，都不算再问，也永远不跳过。
//                        照着示范念的：半块，不算「自己说的」；「再问」、照着念，一场里加起来最多两回；听了示范、说的是自己的话，照样整块
//   T.redo()             「不是这样」：听岔了，重说一次。整场最多两次，用掉一次「再问」（第一次说对仍是整块，第二次半块）   T.next() 休息点、角色卡、打完招呼往下走   T.skip() 这一问先不答
//   T.save()             随时能存的 resume（只有编号和散列，没有他说的话）：回来接着同一问，灭了的、用掉的「再问」都还在   T.stop(why)   T.end() → 结果   T.extra() 石头够了、自己说得少：当场再说两句
// 判断是 await 的：以后「没听准」的可以再往别处问一遍（ctx.judges 往后加），线、次数、存档都不用改
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  root.TeachTrial = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const NODE = typeof module !== 'undefined' && !!module.exports && typeof require === 'function' && typeof window === 'undefined';
  const PASS = 8, OF = { q: 3, look: 3, fav: 3, wrong: 1 }, RE_MAX = 2, WRAP_MAX = 2, LOOK_TURNS = 4, SAME_MAX = 2, REDO_MAX = 2, PER_DAY = 2, PER_DAY_PHONE = 2, KINDS = 6, WORDS = 12;
  const PARTS = ['near', 'q', 'rest1', 'look', 'rest2', 'fav', 'rest3', 'wrong', 'wrap', 'end'];
  const T_ = {};   // 测试用

  const bankOf = l => (root.ECHO_TRIAL || {})[l] || null, mean = (m, l) => {
    const r = (T_.mean || root.ECHO_TRIAL_MEAN || {})[m]; if (!r) return ''; const ET = root.EchoTeach, k = l || (ET && ET.on && ET.meanLang) || (root.EchoI18n && root.EchoI18n.lang ? root.EchoI18n.lang() : 'zh');
    return r[k] || (k === 'zh-Hant' && r.zh) || r.en || '';
  };
  const talk = () => root.TalkCore || (NODE ? require('../talk-core.js') : null), match = () => root.TeachMatch || (NODE ? require('./match.js') : null);
  const courseOf = l => { const C = root.TeachCourse || (NODE ? require('./course.js') : null); if (NODE && !(root.TEACH_DATA || {})[l]) try { require('./data/' + l + '.js'); } catch (e) { return null; } const D = (root.TEACH_DATA || {})[l]; return C && D ? (C.get && C.get(l)) || C.wrap(D) : null; };
  const kid = who => who === 'kid' || who === 'small';
  const hash = s => { let h = 5381; for (const c of String(s)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const uniq = a => [...new Set(a)];

  /* ==================== 听到的字：整理、切开 ==================== */
  const EARS = new WeakMap();
  const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  const words = n => (n < 20 ? ONES[n] : n < 100 ? TENS[n / 10 | 0] + (n % 10 ? ' ' + ONES[n % 10] : '') : n < 1000 ? ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' ' + words(n % 100) : '') : n === 1000 ? 'one thousand' : String(n));
  function ears(B) {
    let E = EARS.get(B); if (E) return E;
    const e = B.ear, C = courseOf(B.lang), own = C ? C.data.own || {} : {}, cls = {}, all = {};
    const plain = s => tidy(s, null).replace(/[,|?]/g, ' ').replace(/\s+/g, ' ').trim();
    const flat = s => String(s).toLowerCase().replace(/-/g, ' ');
    for (const c in B.cls) {
      const d = B.cls[c], m = new Map(), put = (id, f) => m.set(id, (m.get(id) || []).concat(f));
      if (d.own && own[d.own]) for (const id in own[d.own]) { const o = own[d.own][id]; put(id, [o.t].concat(o.ok || [], d.nat ? o.nat || [] : [], Object.values(o.f || {})).filter(x => typeof x === 'string').map(x => esc(flat(x).replace(/\./g, '')))); }
      for (const id in d.more || {}) put(id, d.more[id].split(/\|(?![^(]*\))/));
      const slip = Object.keys(d['~'] || {}).map(id => [id, d['~'][id].split('|')]), len = (a, b) => b.length - a.length;
      const re = [...m.values()].flat().sort(len).join('|'), re2 = slip.length ? [...m.values()].concat(slip.map(x => x[1])).flat().sort(len).join('|') : re;
      cls[c] = { src: re, slip: re2, ids: [...m].concat(slip).map(([id, f]) => [id, new RegExp('^(?:' + uniq(f).sort(len).join('|') + ')$')]), words: d.own ? own[d.own] : {} };
      all[c] = new Set([...m.values()].flat().join(' ').toLowerCase().match(/[\p{L}]+/gu) || []);
    }
    const cache = new Map();
    const rx = p => { let r = cache.get(p); if (!r) { const s = p instanceof RegExp ? p.source : p; r = new RegExp(s.replace(/<([A-Z]+)(~?)>/g, (_, c, t) => (cls[c] ? '(?<![\\p{L}])(?:' + (t ? cls[c].slip : cls[c].src) + ')(?![\\p{L}])' : _)), 'u'); cache.set(p, r); } return r; };
    // 学过的词：分得出「Leo」是名字、「fine」不是
    const vocab = new Set(); if (C) for (const it of Object.values(C.data.items || {})) (String(it.t) + ' ' + (it.ok || []).join(' ')).replace(/\{[^}]*\}/g, ' ').toLowerCase().split(/[^\p{L}']+/u).forEach(w => w && vocab.add(w).add(w.replace(/'.*/, '')));
    for (const c in all) all[c].forEach(w => vocab.add(w)); 'years year old today work working home house here there where please blue black white bag hat hair food eat drink water like love music football dog cat day night morning time good fine well thanks want go come went school know understand english name money dollars dollar bubble bubbles book books shop boy girl man woman cup cups picture place thing things people person busy lion foamlion friend bus car train long short nice school job sea sun cold hot big small quiet very happy tired hungry thirsty sleepy ready sure again'.split(' ').forEach(w => vocab.add(w));
    for (const m in B.mon) for (const l of B.mon[m].look) for (const f of l.facts) if (f.wear) f.wear.split('|').forEach(w => vocab.add(w));   // 眼镜、衣服是真的词，不许当成别的词的错音
    const names = new Set(Object.values(own.name || {}).flatMap(o => [o.t].concat(o.ok || [])).filter(s => typeof s === 'string').map(s => s.toLowerCase()));
    EARS.set(B, E = { e, cls, rx, vocab, names, own, C, cut: rx(e.cut), ask: rx(e.ask), mine: rx(e.mine), glue: new Set(e.glue.map(g => plain(g))), course: C });
    return E;
  }
  // 全小写、数字写成词、口吃合起来、缩写拆开。「?」留着，别的停顿变成「|」（一句完）和「,」（半句）
  function tidy(raw, e) {
    let s = String(raw == null ? '' : raw).normalize('NFC').toLowerCase().replace(/[’‘`´]/g, "'").replace(/\$\s?(\d+)/g, '$1 dollars').replace(/(\d+)\s?\$/g, '$1 dollars').replace(/\d+/g, n => ' ' + words(+n) + ' ');
    s = s.replace(/(?<![\p{L}])(\p{L}{1,3})(?:-\s?\1)*-\s?(?=\1)/gu, '').replace(/[-–—_/]/g, ' ').replace(/\.{2,}|…/g, ' , ').replace(/[.!;:]+/g, ' | ').replace(/\?+/g, ' ? | ').replace(/["“”()*]/g, ' ');
    s = ' ' + s.replace(/\s+/g, ' ') + ' ';
    if (e) for (const [a, b] of e.fix) s = s.replace(a, b);
    return s.replace(/'/g, '').replace(/\s+/g, ' ').trim();
  }
  const same = a => a.replace(/(?<![\p{L}])([\p{L}]+(?: [\p{L}]+)?)(?: \1)+(?![\p{L}])/gu, '$1');   // no no no → no
  // 一句话切成几小句：[{ c 整句, b 去掉口头语, w 词, ask 他在问, tail 后面接着半截没说完 }]
  function parts(text, B) {
    const E = ears(B), e = E.e; text = String(text == null ? '' : text).replace(/(^|[^\p{L}])(\p{L})(?:[、,，] ?\2)*[、,，] ?(?=\2)/gu, '$1'); if (e.split) return e.split(text, E);   // 「我、我叫」「わ、わたし」
    const out = [];
    for (const seg of tidy(text, e).split('|')) {
      const q = /\?/.test(seg), bits = seg.replace(/\?/g, ' ').split(',').map(x => same(x.replace(/\s+/g, ' ').trim())).filter(Boolean), join = [];
      for (const b of bits) { const p = join[join.length - 1]; const w = b.split(' '); if (w.every(x => e.fill.test(x)) && !/^(?:so|well)$/.test(b)) continue; if (p && e.open.test(p) && !E.glue.has(p)) join[join.length - 1] = same(p + ' ' + b); else join.push(b); }
      const g = [];
      for (const b of join) {
        const w = b.split(' '); let from = 0;
        for (let i = 1; i <= w.length; i++) if (i === w.length || (E.cut.test(w.slice(i).join(' ') + ' ') && !e.hold.test(w[i - 1]) && !(i - from > 1 && e.lead.test(w[i - 2])))) { g.push(w.slice(from, i).join(' ')); from = i; }
      }
      g.forEach((c, i) => out.push(piece(c, E, q && i === g.length - 1, seg)));
    }
    return out;
  }
  function piece(c, E, q, seg) { const w = c.split(' '), k = w.filter(x => !E.e.fill.test(x)); return { c, b: k.length ? k.join(' ') : c, s: w.map(x => (x.length > 3 && E.e.plural ? x.replace(E.e.plural, '') : x)).join(' '), w, q: !!q, seg, ask: E.ask.test(c) }; }
  // 这一小句里说到的某一类词：[{ id, neg: 0 | 1「no 蓝色」| 2「not 蓝色」}]，按先后
  function vals(p, c, E, slip) {
    const K = E.cls[c]; if (!K) return []; if (c === 'N' && E.e.prone.test(p.c)) p = { c: p.c.replace(E.e.prone, '$1 it') }; const out = [], r = new RegExp('(?<![\\p{L}])(?:' + (slip ? K.slip : K.src) + ')(?![\\p{L}])', 'gu'); let m;
    while ((m = r.exec(p.c))) {
      const hit = K.ids.find(x => x[1].test(m[0])); if (!hit) continue;
      const back = p.c.slice(0, m.index).trim().split(' '); let neg = 0; for (let i = back.length - 1, n = 0; i >= 0 && n < 4; i--, n++) { if (E.e.neg.test(back[i])) { neg = back[i] === 'no' ? 1 : 2; break; } if (!E.e.negGap.test(back[i])) break; }
      if (!neg && out.length && out[out.length - 1].neg && /^(?:or|nor|o|u|ni)$/.test(back[back.length - 1])) neg = out[out.length - 1].neg;   // 不要红的也不要蓝的
      out.push({ id: hit[0], neg, at: m.index, s: m[0] });
    }
    if (out.length) return out; if (!slip && p.s && p.s !== p.c) { const v = vals({ c: p.s }, c, E); if (v.length) return v; } return slip || K.slip === K.src ? out : vals(p, c, E, true);
  }

  /* ==================== 一小句是不是在答这一问 ==================== */
  const some = (list, p, E) => (list || []).some(x => { const r = E.rx(x); return r.test(p.c) || (p.b !== p.c && r.test(p.b)) || (p.s !== p.c && r.test(p.s)); });   // p.s：多说了一个 s 的（big hats）
  const shortOf = (q, p, E) => [p.b, p.c, p.b.replace(/^and /, '')].some(t => (q.short || []).some(s => E.rx('^(?:' + s + ')$').test(t)));
  // 名字：「I'm Leo」「Fatima」。不是学过的词，才当它是名字
  function named(p, E) {
    const bad = x => E.e.small.test(x) || E.e.fill.test(x) || E.glue.has(x), said = E.rx(E.e.name).exec(p.c); if (said) { const w = said[1].split(' '); if (w[0].length > 1 && !bad(w[0]) && (E.names.has(w[0]) || !E.vocab.has(w[0]))) return true; }
    const w = p.b.replace(E.rx(E.e.iam), '').split(' '); return w.length <= 3 && w.every(x => x.length > 1 && (E.names.has(x) || (!bad(x) && !E.vocab.has(x)))); }
  function placed(p, E) { const m = /^(?:(?:yes|no|me) )*(?:i |my city |we )?(?:am |come |came |is )?(?:from|live in|born in) (.+)$/.exec(p.b); if (!m) return false; const w = m[1].split(' '); return w.length <= 3 && w.every(x => x.length > 2 && !E.e.small.test(x) && !E.vocab.has(x)); }
  function open(p, E) { const w = p.c.split(' '), k = w.filter(x => E.vocab.has(x) || E.e.small.test(x)); return w.length >= E.e.min && k.length >= w.length * .6 && w.some(x => !E.e.small.test(x)); }
  const matched = (q, p, E, ctx) => {   // 教过的说法：认得出错音、丢字
    if (!q.take || !q.take.length || q.val || !E.course) return false; const M = match(); if (!M) return false;
    try { const o = E.opts || (E.opts = M.options(E.course, { upTo: ctx.upTo || '2.5' })), a = q._acc || (Object.defineProperty(q, '_acc', { value: M.accepts({ take: q.take, plus: [] }, { course: E.course, upTo: ctx.upTo || '2.5' }), enumerable: false }), q._acc); const r = M.judge([p.c], a, o); return (r.band === 'clear' || (r.band === 'near' && r.score >= 85)) && !Object.keys(r.slots || {}).some(k => k !== 'NAME' && [].concat(r.slots[k]).includes('?')); } catch (e) { if (T_.strict) throw e; return false; }
  };
  function hits(q, p, E, ctx) {
    if (some(q.sure, p, E)) return true;   // 后来量出来漏掉的说法：先认它
    if (some(q.no, p, E) || (q.no2 && some([q.no2], p, E))) return false;
    if (p.ask && !q.ask && !some(q.asks, p, E)) return false;
    if (q.val === 'N' && E.e.prone.test(p.c)) { p = piece(p.c.replace(E.e.prone, '$1 it'), E, p.q, p.seg); }
    if (some(q.pat, p, E) || (p.q && some(q.patq, p, E)) || some(q.pat2, p, E) || shortOf(q, p, E) || some(q.alt, p, E)) return true;
    if (q.open === 'NAME' && named(p, E)) return true; if (q.open === 'PLACE' && placed(p, E)) return true; if (q.open === 'ANY' && !p.ask && open(p, E)) return true;
    return p.w.length >= 2 && matched(q, p, E, ctx);
  }
  // 画上的一样东西：说到它，说了颜色的颜色也要对
  function seen(f, p, E, look) {
    if (E.mine.test(p.b) || p.ask) return false; if (look.bad && E.rx(look.bad).test(p.c)) return false; if (some(f.no, p, E)) return false;
    if (shortOf(f, p, E)) return true;
    if (!f.wear) { if (f.hc && vals(p, 'COLOUR', E).some(v => /^(?:\w+ ){0,2}(?:hair|hairs)\b/.test(p.c.slice(v.at + v.s.length).trim()) && !f.hc.includes(v.id.split('.').pop()))) return false; return some(f.pat, p, E); }
    if (some(f.also, p, E)) return true;
    const cols = (f.cols || '').split('|'), it = new RegExp('(?<![\\p{L}])(?:' + f.wear.split('|').sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}])', 'gu'); let m;
    const txt = it.test(p.c) ? p.c : p.s; it.lastIndex = 0;
    while ((m = it.exec(txt))) {
      const before = txt.slice(0, m.index).trim(), after = txt.slice(m.index + m[0].length).trim(); if (/(?:^| )(?:no|not|without|not have)(?: have| a| any)*$/.test(before)) continue; if (!f.cols) return true;
      const near = before.split(' ').slice(-3).join(' '), v = vals({ c: near }, 'COLOUR', E), last = v[v.length - 1], fol = /^(?:is|are|colou?r|very|a|the)\b/.test(after) || /^(?:<)?\w+$/.test(after) ? vals({ c: after.split(' ').slice(0, 4).join(' ') }, 'COLOUR', E)[0] : null, use = last && !/\b(?:hair|and)\b/.test(near.slice(last.at)) ? last : fol;
      if (!use) return true; const nm = use.id.split('.').pop(); if (cols.includes(nm) || cols.includes('~' + use.s)) return true;
    }
    return false;
  }

  /* ==================== 一次开口（同一种听法上切句子、算三条规则） ==================== */
  // ctx: { said 刚说的那个（没货的）, n, colour, used, upTo, line 它刚说的话, facts 这张图已经说中的, room 还剩几块 }
  const VAGUE = /^(?:mood|tall|young|busy)$/;   // 人好、个子高、年轻：不看画也说得出来，一张画最多算一样
  function once(q, text, B, ctx) {
    const E = ears(B), look = !!q.facts; let ps = parts(text, B); const flat = t => parts(t, B).map(p => p.c).join(' '), echo = ps.length && [].concat(ctx.line || []).some(l => l && l.t && flat(l.t).split(' ').length >= 3 && flat(l.t) === ps.map(p => p.c).join(' '));   // 一字不差地学它说：不算在答
    const asked = new Set([].concat(ctx.line || []).flatMap(l => (l && l.t ? parts(l.t, B).flatMap(x => x.w) : [])));   // 「Friend?」是在重复它的话
    const mark = p => {
      if (echo) return 'echo'; if ((p.q || (ctx.part === 'wrong' && p === ps[0] && ps.length > 1)) && !q.ask && p.w.length <= 2 && !look && asked.has(p.b)) return 'echo';
      if (look) { p.f = q.facts.filter(f => seen(f, p, E, q)).map(f => f.id); if (p.f.length) return 'hit'; }
      else if (hits(q, p, E, ctx)) return 'hit';
      if (p.b.split(' ').every(w => E.e.fill.test(w)) || E.glue.has(p.c) || E.glue.has(p.b) || p.w.every(w => E.e.small.test(w))) return 'glue';
      if (some(q.near, p, E) || (look && /^(?:he|she|it|his|her|the|they|this|that|a|an|is|has)\b/.test(p.b) && !p.ask)) return 'near';
      return 'other';
    };
    ps.forEach(p => { p.k = mark(p); });
    // 听错字：题里要的词，听成了发音一样、别处用不上的字（coat → court，uniform 不算）。换回去再看一次，只在一句都没认出来的时候
    if (!echo && !ps.some(p => p.k === 'hit') && E.e.sound) ps = ps.map(p => { const c = alike(q, p, E); if (!c) return p; const n = piece(c, E, p.q, p.seg); n.k = mark(n); return n.k === 'hit' ? Object.assign(n, { fixed: p.c }) : p; });
    // 断错了地方：这一段一小句都没认出来，整段再看一次
    if (!ps.some(p => p.k === 'hit')) { const segs = uniq(ps.map(p => p.seg)), out = []; for (const s of segs) { const g = ps.filter(p => p.seg === s), all = g.map(p => p.c).join(' '), w = all.split(' '); if (g.length > 1 && w.length <= 10) { const p = piece(all, E, g[g.length - 1].q, s); p.k = mark(p); if (p.k === 'hit') { out.push(p); continue; } } out.push(...g); } ps = out; }
    const hit = ps.filter(p => p.k === 'hit'), other = ps.filter(p => p.k === 'other').length, all = ps.filter(p => p.k !== 'glue' && p.k !== 'echo').length, first = ps.findIndex(p => p.k === 'hit'), before = first < 0 ? 0 : ps.slice(0, first).filter(p => p.k === 'other').length;
    const chat = first === 0 && all <= 3 && hit.length === 1;   // 第一句就答了，后面顺口多说一两句：这是会聊天，不是背稿子
    const dump = !chat && ((all >= 3 && other * 2 > all) || before > 1), res = { v: 'unsure', ps, dump, own: [], vals: [], lit: 0, keys: [], text };
    const own = p => p.w.length >= E.e.min && !E.glue.has(p.c);
    if (!dump) res.own = ps.filter(p => (p.k === 'hit' || p.k === 'near') && own(p));
    // 三条规则的前两条；第三条（同一句只亮一次）在 fresh
    let good = dump || (!chat && other * 2 > all) ? [] : hit; const used = ctx.used || [], had = good.length;
    if (!q.who) good = good.filter(p => fresh(p, used, q.part || ctx.part));   // 问的是另一个人（那个小男孩）：同一句「你叫什么名字」再问一遍不算重复
    if (had && !good.length) { res.v = 'same'; return res; }
    if (look) { const had2 = ctx.facts || [], got = uniq(good.flatMap(p => p.f)).filter(f => !had2.includes(f)); let vague = had2.some(f => VAGUE.test(f)); const fs = got.filter(f => { if (!VAGUE.test(f)) return true; if (vague) return false; vague = true; return true; }); res.vague = got.length > fs.length; res.facts = fs.slice(0, ctx.room == null ? 3 : ctx.room); res.lit = res.facts.length; good = good.filter(p => p.f.some(f => res.facts.includes(f))); }
    else if (q.val && !(q.free)) {
      const c = q.val === 'SIB' && q.about === 'kin' ? 'SIB' : q.val, no = ctx.not && [].concat(ctx.not), vs = good.concat(q.about || q.not ? ps.filter(p => p.k === 'glue' || p.k === 'near') : []).flatMap(p => vals(p, c, E).map(v => Object.assign(v, { p }))); let cur = null; const inside = ctx.slot || q.slot, all_ = ps.map(p => p.c).join(' | ');
      if (/minus/.test(q.id || '')) vs.forEach(v => { if (/^[^|]*?(?:water|wet|agua|cay|mizu|水|海|掉)/.test(v.p.c.slice(v.at + v.s.length).split(E.rx('<N>'))[0])) v.off = 1; });   // 「三本，一本在水里」：水里那一本不是答案
      if (E.e.none && q.slot && E.e.none.test(all_)) vs.forEach(v => { v.off = 1; });
      const any = inside && vs.some(v => !v.off && inside.includes(v.id));
      for (const v of vs) { if (v.off) continue; if (any && !q.about && !inside.includes(v.id) && !(no && no.includes(v.id))) continue; if (v.neg === 2 && !q.negok) { v.off = 1; continue; } if (v.neg === 1 && !q.negok && (no && no.includes(v.id) || !(cur || q.about))) { v.off = 1; continue; } cur = v; }
      res.vals = uniq(vs.filter(v => !v.off).map(v => v.id)); res.val = cur ? cur.id : null; const slot = ctx.slot || q.slot, alt = !cur && good.some(p => some(q.alt, p, E) || (q.altshort && q.altshort.includes(p.b)));
      if (q.about || q.slot || q.exact || q.not) {
        const want = q.exact ? (q.exact === 'n' ? ['n.' + ctx.n] : ['colour.' + ctx.colour]) : slot;
        if (!alt && many(q, vs, all_)) good = [];   // 红的蓝的绿的都说一遍：等于没答
        else if (!alt && (!cur || (no && no.includes(cur.id)) || !want.includes(cur.id))) { good = []; if (q.half && ((!cur && vs.some(v => v.off)) || (!cur && !vs.length && ps.some(p => /^(?:no|not|you are wrong|that is wrong|wrong)\b/.test(p.c) && p.w.length <= 6)))) res.v = 'half'; }
      }
      if (!good.length) return res;
    }
    if (!good.length) return res;
    res.lit = look ? res.lit : 1; if (look && !res.lit) { res.v = 'same'; return res; }
    res.v = good.some(own) || ps.some(p => p.k === 'hit' && own(p)) ? 'lit' : 'short'; res.keys = good.map(p => key(p)); res.hit = good; return res;
  }
  // 有对错的那几问（数几本、什么颜色、卖完了换一个、它说错了）：把几个都报一遍等于没答。随便挑的（要什么吃的）说两样是正常的。改口、说清楚哪个不是的、算出来的（四本加一本，五本），听最后那个
  function many(q, vs, text) {
    if (/^(?:SIB|LANG)$/.test(q.val) || !(q.exact || q.about || q.not)) return false; const on = vs.filter(v => !v.off && (q.about || !q.slot || q.slot.includes(v.id))).map(v => v.id), ids = uniq(on); if (ids.length < 2 || vs.some(v => v.neg || v.off)) return false;
    if (/(?<!\p{L})(?:no|not|sorry|mean|oops|wait|perdon|digo|mejor|gomen|sumimasen|iya|iranai|不|不是|不要|没有|没有了|错|说错|错了|对不起|应该|你 的)(?!\p{L})/u.test(text)) return false;
    if (on.indexOf(on[on.length - 1]) < on.length - 1) return false; if (q.val !== 'N') return true;
    const n = on.map(x => +x.slice(2)), z = n.pop(), up = n.reduce((x, y) => x + y, 0); if (z === up || z === n[0] - (up - n[0]) || (n.length > 1 && n.concat(z).every((x, i) => x === i + 1))) return false;
    return n.length > 1 || /(?<!\p{L})(?:or|o|u|ka|to|还是|或者|或)(?!\p{L})/u.test(text);
  }
  const key = p => p.b.split(' ').map(hash).join('.');
  // 同一句（或者只换了一个词）这一场亮过了，不再亮。「帮个忙」「看一看」里只换一个词是正常的（红的 → 绿的），只管一模一样的；「说错了」不管；一两个词的最多两次
  function fresh(p, used, part) {
    if (part === 'wrong') return true; const k = key(p), n = used.filter(u => u === k).length, a = k.split('.');
    if (a.length < 3) return n < 2; if (n) return false; if (part === 'look' || part === 'fav' || a.length < 4) return true;
    return !used.some(u => { const b = u.split('.'); return b.length === a.length && b.filter((x, i) => x !== a[i]).length === 1; });
  }
  // 这一问里要的词（那一类的、穿的、拿的），按发音的骨架记着
  function targets(q, E) {
    if (q._snd) return q._snd; const L = new Set(), put = s => String(s).split('|').forEach(x => { if (/^[\p{L} ]+$/u.test(x)) x.split(' ').forEach(w => w.length > 2 && !E.e.small.test(w) && L.add(w)); });
    if (q.val && E.cls[q.val]) for (const [id, r] of E.cls[q.val].ids) if (!q.slot || q.slot.includes(id)) put(r.source.replace(/^\^\(\?:|\)\$$/g, '')); (q.facts || []).forEach(f => { if (f.wear) put(f.wear); (f.short || []).forEach(put); (f.hear || []).forEach(put); }); (q.hear || []).forEach(put); if (q.facts) ['white', 'black', 'brown', 'green', 'yellow', 'blue', 'pink', 'glasses', 'long'].forEach(put);
    const m = new Map(); for (const w of L) { const k = E.e.sound(w); if (k.length > 1 && !m.has(k)) m.set(k, w); } Object.defineProperty(q, '_snd', { value: m, enumerable: false }); return m;
  }
  function alike(q, p, E) {
    const m = targets(q, E), w = p.w.slice(), odd = x => x && !E.vocab.has(x) && !E.e.small.test(x) && !E.e.fill.test(x) && !E.glue.has(x); let n = 0;
    for (let i = 0; i < w.length; i++) {
      const two = w[i + 1] && (odd(w[i]) || odd(w[i + 1])) ? E.e.sound(w[i] + w[i + 1]) : '', t2 = two.length > 3 && m.get(two); if (t2) { w.splice(i, 2, t2); n++; continue; }
      if (odd(w[i])) { const t = m.get(E.e.sound(w[i])); if (t) { w[i] = t; n++; } }
    }
    return n ? w.join(' ') : '';
  }
  const RANK = { lit: 4, short: 3, half: 2, same: 1, unsure: 0 };
  const phone = { path: 'phone', judge(q, alts, B, ctx) { let best = null; for (const a of alts) { const r = once(q, a, B, ctx); if (!best || r.lit > best.lit || (r.lit === best.lit && RANK[r.v] > RANK[best.v])) best = r; if (best.v === 'lit' && !q.facts) break; } return best; } };
  // → { v, lit, val, vals, own, keys, facts, dump }
  async function judge(q, alts, ctx) { const B = ctx.bank; let r = null; for (const j of ctx.judges || [phone]) { r = await j.judge(q, alts, B, ctx); r.path = j.path; if (r.v !== 'unsure') break; } return r; }
  // 不想活、有人伤害他：每一句、每一种听法都先过和聊天同一个函数
  const worried = alts => { const C = talk(); return alts.some(a => a && !!(C && C.worried([{ who: 'you', text: String(a) }]))); };
  // 难过、想家、没朋友、有谁不在了：不停下来，石头照亮，但它不能说「我也是！」，换成轻轻的一句（题库的 soft）
  const SOFT = [
    /(?<!\bnot )(?<!\bnot very )(?<!n't )\b(?:sad|lonely|crying|scared|afraid|upset|unhappy|terrible|awful|depressed|heartbroken|sick|ill)\b|\b(?:i|we) cry\b|\bnot (?:very |so |really |too |feeling )*(?:good|happy|ok|okay|fine|well|great)\b|\bi(?:'?m| am| feel)(?: feeling)? (?:very |so |really )?bad\b|\bfeel(?:ing)? (?:very |so |really )?(?:bad|alone)\b|\bi(?:'?m| am) (?:all |so |very |always )?alone\b|\b(?:died|dead|passed away|funeral|cancer)\b|\bno friends?\b|\b(?:do not|don'?t|does not|doesn'?t) have (?:any |a )?friends?\b|\bmiss (?:my|him|her|home|them)\b|\b(?:angry|mad) (?:at|with) me\b|\b(?:yells?|shouts?|yelling|shouting) at me\b|\b(?:do not|don'?t) want to go to school\b|\bhate school\b/i,
    /(?<!\p{L})(?:triste|llorando|lloro|lloré|tengo (?:mucho )?miedo|asustad[oa]|deprimid[oa]|preocupad[oa]|enferm[oa]|murió|murio|muert[oa]|falleció|fallecio|(?:me siento|estoy) (?:muy |tan )?(?:mal|sol[oa]|fatal)|no (?:estoy|me siento|ando) (?:muy |tan )?(?:bien|feliz|content[oa])|(?:ningún|ningun|sin) amigos?|no tengo (?:ningún |ningun |muchos )?amig[oa]s?|extraño a|echo de menos|me grita[n]?|no quiero ir a la escuela)(?!\p{L})/iu,
    /悲し|かなし|さびし|さみし|寂し|淋し|泣い|泣き|ないてい|つらい|怖い|こわい|元気(?:じゃ|では|が)な|(?:気分|調子)が(?:悪|わる)|死に|死ん|しにました|しんだ|亡くな|なくなりました|(?:友だち|友達|ともだち)が?(?:いな|いませ)|(?:に|が)(?:会|あ)いたいです|病気|びょうき|学校(?:に|へ)(?:行|い)きたくな|(?:怒|おこ)られ/,
    /难过|難過|伤心|傷心|不开心|不開心|不高兴|不高興|不快乐|不快樂|(?<!也)不好(?![吃喝看玩意听聽])|不太好|孤单|孤單|孤独|孤獨|寂寞|害怕|我怕|哭|(?<![饿餓累渴困热熱冷笑忙高开開])死了|去世|过世|過世|不在了|没有朋友|沒有朋友|没朋友|沒朋友|生病|想(?:我)?(?:妈妈|媽媽|爸爸|奶奶|爷爷|爺爺|家)(?!人?一起)|不想(?:去)?上学|不想(?:去)?上學|[骂罵]我|不舒服/,
  ];
  const softly = alts => alts.some(a => a && SOFT.some(r => r.test(String(a).replace(/[’‘`´]/g, "'"))));

  /* ==================== 一场 ==================== */
  const EXAMPLE = { NAME: 'Sam', COUNTRY: 'Brazil', N: 'twenty', LANG: 'Spanish', JOB: 'cook' };
  const wordOf = (id, B) => { const E = ears(B), W = B.words || {}; if (!id) return ''; if (W[id]) return W[id]; for (const c in E.cls) if (E.cls[c].words && E.cls[c].words[id]) return E.cls[c].words[id].t; return id.split('.').pop().replace(/-/g, ' '); };
  const cap = s => s.replace(/^\p{Ll}/u, c => c.toUpperCase()).replace(/([.!?] )(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());

  function start(o) {
    const B = o.bank, M = B.mon[o.mon || 'springlion'], rng = o.rng || Math.random, K = kid(o.who), E = ears(B), pick = a => a[Math.min(a.length - 1, rng() * a.length | 0)];
    const lastIds = new Set([].concat(...(o.last || []).slice(0, 2))), card = K ? M.cards.find(c => o.resume && c.id === o.resume.card) || pick(M.cards.filter(c => !lastIds.has(c.id))) : null;
    const byId = new Map(); [M.q, M.look, M.favour, M.wrong, M.open].forEach(a => a.forEach(q => byId.set(q.id, q)));
    const st = { part: 'near', i: 0, mode: '', turn: 0, s: { q: [0, 0, 0], look: [0, 0, 0], fav: [0, 0, 0], wrong: [0], wrap: [] }, re: 0, redos: 0, helps: 0, dup: 0, aid: null, used: [], own: [], kinds: [], words: [], said: {}, facts: [], seen: [], weak: [], can: [], redone: {}, quiet: 0, got: [], cardSeen: !K, counted: false, done: null };
    let cur = null, snap = null, reply = null;
    const fresh_ = a => { const f = a.filter(q => !lastIds.has(q.id) && !st.seen.includes(q.id)); return f.length ? f : a.filter(q => !st.seen.includes(q.id)); };
    const see = q => { if (q && !st.seen.includes(q.id)) st.seen.push(q.id); return q; };
    const pool = M.q.filter(q => q.part === 'q' && !(K && q.adult) && !(K && q.own && !q.role && q.id !== 'q.speak')), asks = M.q.filter(q => q.part === 'ask');
    const plan = st.plan = { q: [], look: null, fav: null, twist: 0, wrap: [] };
    // 前面两问它问你（第一问挑好答的），第三问你问它；三问要练的不是同一节
    const draw = () => {
      const EASY = /^q\.(?:feel|colour|drink|busy|pal|kin)$/, a = fresh_(pool), q1 = pick(a.filter(q => EASY.test(q.id)).length ? a.filter(q => EASY.test(q.id)) : a), rest = a.filter(q => q !== q1 && q.fix !== q1.fix), q2 = pick(rest.length ? rest : a.filter(q => q !== q1)), c = fresh_(asks), q3 = pick(c.filter(q => q.fix !== q1.fix && q.fix !== q2.fix).length ? c.filter(q => q.fix !== q1.fix && q.fix !== q2.fix) : c);
      plan.q = [q1.id, q2.id, q3.id]; plan.look = pick(fresh_(M.look)).id; // 前面问过颜色的，帮忙那一段就别再挑颜色（同一句「The red one.」说第二遍不亮，那不是他的错）；喝的也一样
      const near = plan.q.includes('q.colour') ? /^f\.(?:bag|bubble|lost)$/ : plan.q.includes('q.drink') ? /^f\.drink$/ : /^$/, fa = M.favour.filter(x => !lastIds.has(x.id) && !near.test(x.id)), f = pick(fa.length ? fa : fresh_(M.favour)); plan.fav = f.id; plan.twist = rng() * f.twist.length | 0; if (lastIds.has(f.twist[plan.twist].id)) plan.twist = (plan.twist + 1) % f.twist.length;
      plan.n = 3 + (rng() * 4 | 0); plan.colour = pick(['red', 'blue', 'yellow', 'green']); plan.shells = pick([0, 1, 2]);
    };
    draw();
    if (o.resume) { const r = o.resume, P = r.plan, copy = x => JSON.parse(JSON.stringify(x)); Object.assign(st, { part: r.part, i: r.i || 0, mode: r.mode || '', turn: r.turn || 0, re: r.re || 0, redos: r.redos || 0, helps: r.helps || 0, dup: r.dup || 0, aid: r.aid ? copy(r.aid) : null, got: (r.got || []).slice(), used: r.used.slice(), own: r.own.slice(), kinds: r.kinds.slice(), words: (r.words || []).slice(), said: Object.assign({}, r.said), facts: (r.facts || []).slice(), seen: r.seen.slice(), weak: (r.weak || []).slice(), can: (r.can || []).slice(), counted: !!r.counted, extra: r.extra || 0, cardSeen: !K || !!r.card });
      st.s = Object.assign(copy(r.stones), { wrap: (r.stones.wrap || []).slice() }); ['q', 'look', 'fav', 'twist', 'pic', 'n', 'colour', 'wrap', 'wrong', 'shells'].forEach(k => { if (P[k] != null) plan[k] = copy(P[k]); }); st.back = true; st.left = r.at ? { id: r.at, n: (r.left || 0) + 1 } : null; }

    // 换成儿童续玩时，补问和前三题都要按现在的身份筛，已点亮的石头留着。
    if (o.resume && K) {
      const allowed = new Set(pool.concat(asks, M.open).map(q => q.id));
      for (const list of [plan.q, plan.wrap]) list.forEach((id, i) => {
        if (allowed.has(id)) return;
        const choices = pool.filter(q => !plan.q.includes(q.id) && !plan.wrap.includes(q.id));
        list[i] = pick(choices.length ? choices : pool).id;
        if (st.aid && st.aid.id === id) st.aid = null;
      });
    }
    const total = () => Math.min(10, [].concat(st.s.q, st.s.look, st.s.fav, st.s.wrong, st.s.wrap).reduce((a, x) => a + x, 0));
    // 一排十块：收尾补的放进还暗着的那几块
    const row = () => { const a = [].concat(st.s.q, st.s.look, st.s.fav, st.s.wrong); for (const w of st.s.wrap) { const i = a.indexOf(0); if (w && i >= 0) a[i] = w; } return a; };
    const each = () => ['q', 'look', 'fav'].every(p => st.s[p].reduce((a, x) => a + x, 0) >= 1);
    const ownOk = () => st.own.length >= (M.ownNeed || 5) && (st.kinds.length >= KINDS || st.words.length >= WORDS);
    const fill = (l, x) => (l ? { t: cap(l.t.replace(/\{([A-Z]+)\}/g, (_, k) => { const v = x && x[k] != null ? x[k] : mine(k); return v == null ? '' : v; })), m: l.m, x: x && (x.SAID || x.WRONG) ? { SAID: x.sid, WRONG: x.wid } : undefined, raw: l.t } : null);
    const mine = k => (card ? { NAME: card.name, COUNTRY: wordOf(card.country, B), N: wordOf('n.' + card.age, B) }[k] : (o.own || {})[k]) || (B.example || {})[k] || EXAMPLE[k];   // 他没说过的：用题库自己语言的例子（B.example），没有才用英文的
    const twistOf = () => { const f = byId.get(plan.fav); return f.twist[plan.twist]; };
    // 这一步的题：填好空、写好这次收什么
    function build() {
      const p = st.part; let q = null, x = {}, extra = {};
      if (p === 'near') { q = { id: 'near', part: 'near', say: M.hello[0], read: B.near && B.near.length ? B.near.slice(0, 3) : ['Hello!'], free: 1 }; }
      else if (p === 'q') q = byId.get(plan.q[st.i]);
      else if (p === 'look') q = byId.get(plan.look);
      else if (p === 'fav') { const f = byId.get(plan.fav); q = st.i < 2 ? f.steps[st.i] : twistOf(); if (st.i > 0 && !st.said.fav && f.goods) st.said.fav = pre(f) + f.goods[(rng() * f.goods.length) | 0]; const sid = q.said || st.said.fav; if (sid) x = { SAID: wordOf(sid, B), sid }; extra = { scene: f.scene, goods: f.goods || null, said: sid || null, n: plan.n + (st.i === 2 && q.d ? q.d : 0), was: plan.n, colour: plan.colour, twist: st.i === 2 ? q.id.split('.').pop() : null, fav: f.id, afterTwist: st.i === 2 }; }
      else if (p === 'wrong') { const w = byId.get(plan.wrong.id); q = w; x = { SAID: plan.wrong.word || wordOf(plan.wrong.said, B), sid: plan.wrong.said, WRONG: wordOf(plan.wrong.wrong, B), wid: plan.wrong.wrong }; }
      else if (p === 'wrap') q = byId.get(plan.wrap[st.i]);
      if (!q) return null;
      const base = q.base ? find(M, q.base) : null, line = p === 'near' ? q.say : st.mode === 'told' ? M.told || M.more : st.mode === 're' ? (p === 'look' ? (st.turn > 1 ? M.more : M.reLook) : q.re) : st.mode === 'more' ? M.more : st.mode === 'half' ? q.half : q.say;
      const full = Object.assign({}, base ? { sure: base.sure, pat: base.pat, pat2: base.pat2, no: base.no, short: base.short, take: base.take, near: base.near, val: base.val, open: base.open, no2: base.no2, asks: base.asks, hear: base.hear } : {}, q, { part: p === 'wrap' ? (q.part || 'q') : p === 'q' && q.part === 'ask' ? 'ask' : p, src: q, afterTwist: extra.afterTwist || undefined });
      if (p === 'wrong') { full.val = q.cls; full.role = null; full.short = (full.short || []).concat('no'); if (q.pic) full.pic = byId.get(plan.look).pic; }
      const N = { N: x.SAID }; full.read = (Array.isArray(q.read) ? q.read : Object.values(q.read || {})).map(r => (typeof r === 'string' ? cap(r.replace(/\{([A-Z]+)\}/g, (_, k) => (x[k] != null ? x[k] : mine(k)))) : r.t));
      if (typeof q.reads === 'function') { const v = q.reads({ n: extra.n, colour: plan.colour }).filter(Boolean).slice(0, 3); if (v.length) full.read = v.map(cap); }   // 别的语言：数出来几本、什么颜色，题库自己照着写（量词、性别每门不一样）
      else if (q.nread) { const w = words(extra.n); full.read = [w + (extra.n === 1 ? ' book.' : ' books.'), 'There are ' + w + '.', w + '.'].map(cap); } if (q.cread) full.read = ['They are ' + plan.colour + '.', "It's " + plan.colour + '.', cap(plan.colour) + '.'];
      if (q.not && extra.said) { const bad = new RegExp('(?<![\\p{L}])' + wordOf(extra.said, B) + '(?![\\p{L}])', 'iu'); full.read = q.read.filter(r => !bad.test(r)); const left = (q.slot || []).filter(s => s !== extra.said && wordOf(s, B)); while (full.read.length < 3) { const w = wordOf(left[full.read.length % left.length], B); const r = cap(q.val === 'COLOUR' ? 'the ' + w + ' one' + (full.read.length % 2 ? '.' : ', please.') : w + (full.read.length % 2 ? '.' : ', please.')); if (full.read.includes(r)) { full.read.push(cap('I want ' + (q.val === 'COLOUR' ? 'the ' + w + ' one' : w) + '.')); } else full.read.push(r); } }
      return { q: full, line: fill(line, x), x, extra, ctx: { bank: B, upTo: M.upTo, used: st.used, part: full.part, n: extra.n, colour: extra.colour, line: line ? [line] : [], judges: o.judges, not: p === 'wrong' ? [plan.wrong.wrong] : q.not && extra.said ? [extra.said] : null, slot: p === 'wrong' ? plan.wrong.right : q.slot, facts: st.got, room: p === 'look' ? 3 - st.s.look.filter(Boolean).length : 1 } };
    }
    const pre = f => ({ f_bag: 'colour.', f_bubble: 'colour.', f_drink: 'drink.', f_food: 'food.' })[f.id.replace('.', '_')] || 'colour.';
    function now() {
      if (st.done || st.part === 'end') return { kind: 'end', part: 'end', stones: row(), result: st.done || null };
      if (!st.cardSeen) return { kind: 'card', part: 'card', card, stones: row(), mode: '' };
      if (/^rest/.test(st.part)) return { kind: 'rest', part: st.part, i: +st.part.slice(4), line: M.rest[+st.part.slice(4) - 1], stones: row(), card, mode: '' };
      if (!cur) cur = build(); if (!cur) return { kind: 'end', part: 'end', stones: row() };
      const { q, line, extra } = cur;
      return Object.assign({ kind: q.facts || (st.part === 'wrong' && q.pic) ? 'pic' : st.part === 'fav' ? 'shop' : 'say', part: st.part, i: st.i, of: OF[st.part] || 0, q, line, stones: row(), mode: st.mode, card, asks: q.part === 'ask' || !!q.ask, got: st.got.slice(), aid: !!(st.aid && st.aid.id === q.id) }, extra);
    }
    // 往下走一步。做完一段看三条线：前三问全暗 → 温和地停；最后够不够
    function go() {
      cur = null; st.mode = ''; st.turn = 0; st.quiet = 0; st.dup = 0; st.aid = null; st.half = 0; const p = st.part, n = { near: 1, q: 3, look: 1, fav: 3, wrong: 1, wrap: plan.wrap.length }[p];
      if (n && st.i + 1 < n) { st.i++; return after(); }
      st.i = 0; st.got = [];
      if (p === 'q') { if (!st.s.q.some(Boolean)) return finish('gentle'); st.counted = true; }
      st.part = PARTS[PARTS.indexOf(p) + 1];
      if (st.part === 'wrong' && !plan.wrong && !twistWrong()) st.part = 'wrap';
      if (st.part === 'wrap') return wrap();
      return after();
    }
    const after = () => { if (st.part === 'q') see(byId.get(plan.q[st.i])); if (st.part === 'look') { see(byId.get(plan.look)); } if (st.part === 'fav') { see(byId.get(plan.fav)); if (st.i === 2) see(twistOf()); } if (st.part === 'wrap') see(byId.get(plan.wrap[st.i])); };
    // 收尾：差的能补上才补，最多两句；石头够了、自己说得少，就请他说一整句
    function wrap() {
      const left = WRAP_MAX + (st.extra ? 2 : 0) - plan.wrap.length, gap = Math.ceil(PASS - total()); st.part = 'wrap';
      const can = each() && left > 0 && gap <= left, need = can && gap > 0 ? 'stone' : can && !ownOk() ? 'own' : '';
      if (!need) return finish('');
      const f = a => a.filter(q => !lastIds.has(q.id) && !st.seen.includes(q.id)), A = f(pool), C = f(asks), O = f(M.open);
      const from = need === 'own' ? (O.length ? O : A) : A.length > 2 ? A : C.length > 1 ? C : O.length ? O : fresh_(pool); const q = pick(from.length ? from : fresh_(pool)); if (!q) return finish('');
      plan.wrap.push(q.id); st.i = plan.wrap.length - 1; cur = null; st.mode = ''; st.aid = null; st.quiet = 0; st.half = 0; after();
    }
    // 它说错一句：只用这一场他亮过石头的事；孩子用卡上的
    function twistWrong() {
      const L = byId.get(plan.look), all = M.wrong.map(w => { let said = null, right = null, word = null;
        if (w.about === 'look') { if (!st.said.look) return null; said = L.sex === 'f' ? 'who.woman' : 'who.man'; right = [said]; word = L.noun; }
        else { const v = st.said[w.about]; if (!v || !v.length) return null; right = v.slice(); if (card) { const c = { from: [card.country], age: ['n.' + card.age], kin: uniq(card.kin.map(k => (/sister/.test(k[1]) ? 'kin.sister' : 'kin.brother'))) }[w.about]; if (c) { if (w.about === 'kin' && c.length !== 1) return null; right = uniq(c.concat(right)); } } if (w.about === 'kin' && (right.length !== 1 || !/^kin\.(?:sister|brother)$/.test(right[0]))) return null; said = right[0]; if (/^x\./.test(said)) return null; }
        const opts = w.pool.filter(x => !right.includes(x) && !(w.about === 'speak' && x === 'lang.english')); return opts.length ? { id: w.id, said, right, word, wrong: pick(opts) } : null; }).filter(Boolean);
      const f = all.filter(w => !lastIds.has(w.id)), own = f.filter(w => w.id !== 'w.look'); if (!f.length) return false;   // 剩下的都是最近两场问过的：这一问不问了，差的收尾补
      plan.wrong = pick(own.length ? own : f); st.seen.push(plan.wrong.id); return true;
    }
    function finish(why) {
      const T0 = total(), ok = !why && T0 >= PASS && each() && ownOk(), miss = [];
      if (!why && !ok) { if (T0 < PASS) miss.push('stones'); if (!each()) miss.push('part'); if (!ownOk()) miss.push('own'); }
      const weak = []; st.weak.forEach(w => { if (weak.length < 2 && !weak.some(x => x.fix === w.fix)) weak.push(w); });
      st.part = 'end'; cur = null;
      return st.done = { pass: ok, stones: T0, row: row(), own: st.own.length, kinds: st.kinds.length, words: st.words.length, why: why ? [why] : miss, gentle: why === 'gentle', stopped: why === 'stop', worry: why === 'worry', counts: why === 'worry' ? false : st.counted, weak, can: st.can.slice(), facts: st.facts.slice(), seen: st.seen.slice(), re: st.re, line: why === 'gentle' ? M.gentle : why ? null : ok ? M.good : M.later };
    }
    const learn = (q, r) => { const S = st.said, put = (k, v) => { S[k] = v; };
      if (q.facts) { if (r.facts.some(f => f === 'who')) S.look = true; return; }
      if (q.keep === 'said' && r.val) { S.fav = r.val; put(q.val === 'COLOUR' ? 'want' : q.val === 'DRINK' ? 'drink' : 'food', [r.val]); }
      if (st.part === 'fav' && q.not && r.val && q.slot.includes(r.val)) put(q.val === 'COLOUR' ? 'want' : q.val === 'DRINK' ? 'drink' : 'food', [r.val]);
      if (q.fact && r.vals && r.vals.length && st.part !== 'wrong') put(q.fact, q.fact === 'age' || q.fact === 'want' || q.fact === 'drink' ? [r.val] : r.vals); };
    // 你问它：它说自己的事，记下来（三声呼唤用得上）
    const answer = (q, r) => { const p = r.hit && r.hit[r.hit.length - 1], t = p ? p.c : ''; if (q.girl) return M.girl; for (const k in M.facts) if (M.facts[k].ask.some(a => E.rx(a).test(t))) { if (!st.facts.includes(k) && M.facts[k].tell) st.facts.push(k); return M.facts[k]; } return M.any; };

    async function hear(alts, opt) {
      const list = (Array.isArray(alts) ? alts : [alts]).map(a => (a && a.t != null ? a.t : a)).filter(a => typeof a === 'string' && a.trim()), n = now();
      if (worried(list)) { finish('worry'); return { v: 'worry', lit: 0, line: null, stones: row(), next: now() }; }
      if (n.kind === 'end' || n.kind === 'rest' || n.kind === 'card') return { v: 'free', lit: 0, stones: row(), next: n };
      if (!list.length) return Object.assign({ v: 'unsure', lit: 0, stones: row() }, silent('quiet'));
      const mem = JSON.stringify({ st, plan }), keepCur = cur; st.quiet = 0;
      if (st.part === 'near') { go(); snap = null; return { v: 'free', lit: 0, line: null, stones: row(), next: now() }; }
      const { q, ctx } = cur, part = st.part, r = await judge(q, list, ctx), at = part === 'look' ? null : st.i; let line = null; snap = { mem, cur: keepCur, id: q.id + '|' + part };
      const soft = softly(list) && /^(?:q|wrap)$/.test(part), copied = copies(q, r, part);
      if (soft && r.v !== 'lit' && r.v !== 'short' && q.part !== 'ask' && r.ps && fresh(r.ps[0] || { b: '-' }, st.used, 'look')) { r.v = 'lit'; r.lit = 1; r.keys = r.ps.slice(0, 1).map(key); r.vals = []; r.hit = []; r.val = null; r.own = r.ps.slice(0, 1).filter(p => p.w.length >= E.e.min); }   // 他说了一件难过的事：就算没答到点上，也是真的在说话
      if (!copied) r.own.forEach(p => { const k = key(p); if (!st.own.includes(k)) { st.own.push(k); } p.w.forEach(w => { const h = hash(w); if (!st.words.includes(h)) st.words.push(h); }); });
      const lit = r.v === 'lit' || r.v === 'short', asked = copied === 'ask', full = st.helps + st.re - (st.mode === 're' ? 1 : 0) >= RE_MAX && copied && !asked, v = full ? 0 : (st.mode === 're' && part !== 'wrap') || st.half || (copied && !asked) ? .5 : 1; if (lit && copied && !asked && !full) st.helps++;
      if (lit) {
        st.used.push(...r.keys); const kinds = q.facts ? r.facts.map(f => 'l.' + f) : [q.can + '.' + (q.fact || q.val || q.id)]; if (!copied) kinds.forEach(k => { if (!st.kinds.includes(k)) st.kinds.push(k); }); if (r.v === 'lit' && !copied && q.can && !st.can.includes(q.can)) st.can.push(q.can); learn(q, r);
        if (part === 'look') { for (const f of r.facts) { st.got.push(f); if (v) st.s.look[st.s.look.indexOf(0)] = v; } st.turn++; line = M.nice; if (st.s.look.every(Boolean) || st.turn >= LOOK_TURNS || full) go(); else { st.mode = 'more'; st.aid = null; st.quiet = 0; cur = null; } }
        else { if (part === 'wrap') st.s.wrap[at] = total() >= PASS ? 0 : v; else st.s[part][at] = v; line = part === 'q' && q.part === 'ask' || (part === 'wrap' && q.part === 'ask') ? answer(q, r) : q.back || null; if (part === 'wrong') line = M.nice; if (part === 'wrap') wrap(); else go(); }
        if (soft) line = M.soft || M.skip;
      } else if (part === 'look' && r.v === 'same' && st.s.look.some(Boolean) && st.dup < SAME_MAX) { st.dup++; st.mode = r.vague ? 'more' : 'told'; cur = null; snap = null; return { v: 'same', why: r.vague ? 'vague' : 'same', lit: 0, piece: q.id, line: null, stones: row(), next: now(), path: r.path, heard: r.text }; }   // 这个说过了：「还有呢？」接着听，不关门、不算没说好
      else if (r.v === 'half' && st.mode !== 'half') { st.mode = 'half'; cur = null; }
      else line = miss(q);
      if (snap) Object.assign(snap, { re: JSON.parse(mem).st.re, miss: !lit && r.v !== 'half' });
      return { v: lit ? r.v : r.v === 'half' ? 'half' : 'unsure', why: r.dump ? 'dump' : r.v === 'same' ? 'same' : '', lit: lit && v ? r.lit : 0, soft, copied: !!copied && !asked, full: !!(lit && full), piece: q.id, line, stones: row(), next: now(), path: r.path, heard: r.text, facts: r.facts };
    }
    // 没听懂：整场最多换个问法再问两次；用完就往下走。收尾那两句不再问；看一看里说中过的，不再追问
    function miss(q) {
      const p = st.part; if (st.re + st.helps < RE_MAX && p !== 'wrap' && st.mode !== 're' && !(p === 'look' && st.s.look.some(Boolean))) { st.re++; st.mode = 're'; st.turn += p === 'look' ? 1 : 0; cur = null; return null; }
      if (p !== 'look' || !st.s.look.some(Boolean)) st.weak.push({ fix: q.fix || (q.facts && q.facts.find(f => !st.got.includes(f.id)).fix), q: q.id });
      if (p === 'wrap') wrap(); else go(); return M.skip;
    }
    // 帮忙时能示范的：看一看里只挑还没说中的、看得见的那几样（「他很胖」听得懂、但不教人说）
    const lines = q => (q.facts ? (l => (l.length ? l : q.facts))(q.facts.filter(f => !st.got.includes(f.id) && f.read && f.read.length && !f.mute)).slice(0, 3).map(f => f.read[0]) : q.read.slice(0, 3)).map(t => (t && t.t) || t);
    const bagsOf = t => parts(t, B).flatMap(p => p.b.split(' '));
    function silent(kind) {
      const n = now(); if (!n.q) return { show: '' }; if (kind === 'wind') return { show: 'wind' }; if (kind === 'mic' || kind === 'mute' || kind === 'nodata') return { show: 'type' };
      const k = ++st.quiet, L = lines(n.q), t = k === 2 ? L : L.slice(0, 1); if (n.part !== 'near') { const a = st.aid && st.aid.id === n.q.id ? st.aid : (st.aid = { id: n.q.id, t: [] }); t.forEach(x => { const h = uniq(bagsOf(x)).map(hash); if (!a.t.some(y => y.join() === h.join())) a.t.push(h); }); }
      return { show: k === 2 ? 'read' : 'demo', t: k === 2 ? L : L[0] };
    }
    // 是不是照着念的：亮起来的每一小句，用的字全在示范过的同一句里。轮到他问的那一问，三句一直摆着：照念整块，但不算「自己说的」
    function copies(q, r, part) {
      const all = st.aid && st.aid.id === q.id ? st.aid.t : null, L = all || (part === 'q' && q.part === 'ask' ? lines(q).map(x => uniq(bagsOf(x)).map(hash)) : null), H = r.hit && r.hit.length ? r.hit : r.own; if (!L || !H || !H.length) return '';
      return H.every(p => { const w = p.b.split(' ').map(hash); return L.some(x => w.every(y => x.includes(y))); }) ? (all ? 'aid' : 'ask') : '';
    }
    function skip() { const n = now(); if (!n.q || st.done) return now(); if (n.part === 'near') { go(); return now(); } st.weak.push({ fix: n.q.fix || (n.q.facts ? n.q.facts[0].fix : ''), q: n.q.id }); if (n.part === 'wrap') wrap(); else go(); return now(); }
    // 听岔了，再说一次：说错的那回本来要「再问」的，就用这一次换掉；「再问」用完了、已经往下走了的，不能再倒回来
    const canRedo = () => !!snap && !st.redone[snap.id] && !(st.done && st.done.worry) && (!snap.miss || (st.redos < REDO_MAX && snap.re + st.helps < RE_MAX));
    function redo() { if (!canRedo()) return false; const k = snap.id, was = JSON.parse(snap.mem), n = st.redos + (snap.miss ? 1 : 0), re = snap.re + (snap.miss ? 1 : 0), old = st.redone; Object.keys(st).forEach(x => { delete st[x]; }); Object.assign(st, was.st, { re, redos: n, redone: Object.assign({}, old, { [k]: 1 }) }); if (n > 1) st.half = 1; Object.assign(plan, was.plan); if (!was.plan.wrong) delete plan.wrong; st.plan = plan; cur = null; snap = null; return true; }
    function next() { snap = null; if (!st.cardSeen) { st.cardSeen = true; return now(); } if (/^rest/.test(st.part) || st.part === 'near') { const r = st.part; go(); if (r !== 'near' || true) return now(); } return now(); }
    // 随时能存：没有他说的话，也没有他从哪来、几岁。at 走开时停在哪一问，left 在这一问上走开过几次：第二次还停在同一问，就当它问过了
    function save() {
      if (st.done || !st.cardSeen || /^(?:near|end)$/.test(st.part)) return null; const s = {}, n = /^rest/.test(st.part) ? null : now(), at = n && n.q ? n.q.id : ''; ['want', 'drink', 'food', 'look', 'fav'].forEach(k => { if (st.said[k]) s[k] = st.said[k]; });
      const P = { look: plan.look, fav: plan.fav, twist: plan.twist, n: plan.n, colour: plan.colour, q: plan.q, wrap: plan.wrap, wrong: plan.wrong && /^w\.(?:want|drink|food|look)$/.test(plan.wrong.id) ? plan.wrong : undefined };   // 它说错的那句：说的是他从哪来、几岁、家里人的不存，回来换一句
      return JSON.parse(JSON.stringify({ part: st.part, i: st.i, mode: st.mode, turn: st.turn, got: st.got, stones: st.s, re: st.re, redos: st.redos, helps: st.helps, dup: st.dup, aid: st.aid, used: st.used, own: st.own, kinds: st.kinds, words: st.words, said: s, facts: st.facts, seen: st.seen, weak: st.weak, can: st.can, plan: P, card: card ? card.id : null, counted: st.counted, extra: st.extra || 0, at, left: at && st.left && st.left.id === at ? st.left.n : 0, day: o.day || '' }));
    }
    // 十块都亮了、自己说的还不够：当场再说两句，不用等下一场
    const canExtra = () => !!(st.done && !st.extra && st.done.why.length === 1 && st.done.why[0] === 'own');
    function extra() { if (!canExtra()) return false; st.extra = 1; st.done = null; cur = null; snap = null; wrap(); return !st.done; }
    if (o.resume) { if (st.part === 'wrong' && !plan.wrong) { st.mode = ''; st.turn = 0; if (!twistWrong()) wrap(); } else if (st.part === 'wrap' && !plan.wrap[st.i]) wrap(); if (st.left && st.left.n > 1 && !st.done && now().q && now().q.id === st.left.id) skip(); }
    const API = { now, hear, silent, redo, extra, canExtra, next, go: next, skip, save, stop: () => (st.done ? st.done : finish('stop')), end: () => st.done || finish('stop'), counted: () => st.counted, card, bank: B, mon: M, state: () => st, canRedo };
    return API;
  }
  const find = (M, id) => M.q.find(q => q.id === id) || M.favour.flatMap(f => f.steps.concat(f.twist)).find(q => q.id === id) || M.open.find(q => q.id === id) || null;
  // 单独一句（三道盾、三声呼唤用）：TeachTrial.one({ bank, mon, id, facts }) → { q, hear(alts) }
  function one(o) {
    const B = o.bank, M = B.mon[o.mon || 'springlion'], raw = M.shield.concat(M.call).find(q => q.id === o.id) || find(M, o.id); if (!raw) return null; const base = raw.base ? find(M, raw.base) : null;
    const q = Object.assign({}, base || {}, raw, { part: (base && base.part) || 'q' }); if (raw.facts) { q.pat = (o.facts && o.facts.length ? o.facts : Object.keys(M.facts)).flatMap(k => M.facts[k].tell || []); q.facts = null; q.no = ['^i am\\b']; q.read = (o.facts || []).map(k => M.facts[k] && M.facts[k].read).filter(Boolean); }
    return { q, hear: async alts => { const a = [].concat(alts).filter(Boolean); if (worried(a)) return { v: 'worry' }; const soft = !raw.facts && softly(a) ? M.soft || null : null, r = await judge(q, a, { bank: B, upTo: M.upTo, used: [], n: o.n, colour: o.colour, slot: q.slot, room: 1 }); if (soft) { r.soft = soft; if (r.v !== 'lit' && r.v !== 'short' && q.part !== 'ask') { r.v = 'lit'; r.lit = 1; } } return r; } };
  }

  /* ==================== 一天几场、记在哪儿（S.trial，只加字段） ==================== */
  // S.trial = { v: 1, day: { d, n }, opt: { tap }, worry: [{ d, mon, seen }], mon: { springlion: { st, n, d, seen: [[…],[…]], facts, log, resume } } }
  // 日期调回去不多给；可是手机的钟要是有一回跑到很远的以后（比今天多出两天以上），那是钟坏了，照今天算
  const today = (S, d) => { const m = S && S.maxDay; return m && m > d && Date.parse(m) - Date.parse(d) <= 1728e5 ? m : d; };
  function rec(S, mon) { const t = S.trial || (S.trial = {}); t.v = 1; t.day = t.day || { d: '', n: 0 }; t.opt = t.opt || {}; t.worry = t.worry || []; t.mon = t.mon || {}; const m = t.mon[mon] || (t.mon[mon] = {}); m.st = m.st || 0; m.n = m.n || 0; m.seen = m.seen || []; m.facts = m.facts || []; m.log = m.log || []; return m; }
  const perDay = path => (path === 'phone' ? PER_DAY_PHONE : PER_DAY);
  // 今天还能不能来：第一场「先认识一下」不占次数
  function room(S, mon, d) { const m = rec(S, mon), day = today(S, d), t = S.trial.day; return m.n === 0 || t.d !== day ? true : t.n < perDay('phone'); }
  function resumeOf(S, mon, d) { const r = rec(S, mon).resume; if (!r) return null; const a = Date.parse(r.day), b = Date.parse(today(S, d)); return isFinite(a) && isFinite(b) && b - a >= 0 && b - a <= 864e5 ? r : null; }
  // 过了前三问：这一场算数（写一次）
  function charge(S, mon, d) { const m = rec(S, mon), day = today(S, d), t = S.trial.day; if (t.d !== day) { t.d = day; t.n = 0; } if (m.n > 0) t.n++; m.n++; m.d = day; }
  function commit(S, mon, d, res, ms) {
    const m = rec(S, mon), day = today(S, d); m.resume = null;
    if (res.worry) { S.trial.worry.push({ d: day, mon, seen: 0 }); S.trial.worry = S.trial.worry.slice(-20); return m; }
    if (res.seen && res.seen.length) m.seen = [res.seen].concat(m.seen).slice(0, 2);
    (res.facts || []).forEach(f => { if (!m.facts.includes(f)) m.facts.push(f); });
    if (res.counts && !res.stopped) { m.log.unshift({ d: day, ms: ms || 0, s: res.stones, own: res.own, k: res.kinds, w: res.words, path: 'phone', fix: res.weak.map(w => w.fix), good: res.can[res.can.length - 1] || '', can: res.can.slice(0, 8) }); m.log = m.log.slice(0, 5); }
    if (res.pass && m.st < 1) m.st = 1; return m;
  }

  return { start, one, judge, once, parts, bank: bankOf, mean, wordOf, ears, worried, room, resumeOf, softly, charge, commit, rec, today, kid, PASS, OF, RE_MAX, PER_DAY, PER_DAY_PHONE, T: T_ };
});
