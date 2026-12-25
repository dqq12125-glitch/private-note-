// 回声岛 · 一份记忆（window.TeachKnow / Node 模块）。规矩在 tools/teach/TEACH.md §8。不碰 DOM，不留 S.teach 的引用。
//
// 每个回声一条：S.teach.k[编号] = [s, d, n, l, e, ed, v, vd, y, x, et, vt]
//   s 多少天以后大约还记得九成（说得出、听得懂的到 1.4 × s 才算到期：那时候大约还记得八成六）   d 上次答的那天（第几天，一天从早上 4 点算起）   n 答过几次   l 忘过几次
//   e 听：最高一格 0–3   ed 听对过几个不同的日子   v 说：0–4   vd 说对过几个不同的日子   y 读：0–2
//   x 在哪儿碰到过（1 上课 2 复习 4 对战 8 大世界 16 对话）
//   et / vt 上一次算进 ed / vd 的是什么时候（分钟）：只记第几天，分不出「昨天半夜和今天一早」，隔满 8 小时才算两天
// e、ed、v、vd 只会变大：「能说的」总数不因为忘了、没来而变小；忘了只动 s 和 l。
//
// 另外几格也由这里照看（别的文件用 K.data() 现取，不要存起来）：
//   ln { 句子编号: 哪天听过 }（挑没听过的新句子用）   sets { 成串的回声: [抽过的] }   got { 成串的回声: { 说过的那一个: 1 有提示 | 2 } }   rest { 编号: 哪天以后再问 }（捡回来以后剩下的）
//   owe [编号]（先跳过的、不能出声时用点的答的：等开口）   last 上次学习是哪天   days 一共来过几天   away { d 回来那天, n 隔了几天, at? 哪天开始捡 }
(function (root, make) {
  const M = make();
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachKnow = M;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const S = 0, D = 1, N = 2, L = 3, E = 4, ED = 5, V = 6, VD = 7, Y = 8, X = 9, ET = 10, VT = 11;
  const WHERE = { lesson: 1, back: 2, battle: 4, world: 8, talk: 16 };
  const GAP = 8 * 60;                        // 两个「不同的日子」至少隔几分钟
  const AWAY = 7;                            // 离开几天算「回来」
  const LATE = 1.4;                          // 隔了几倍的 s 才算到期（说过、听懂过而且 s 有两天的；别的到 s 就问）
  const BOX = [1, 1, 2, 4, 7, 15, 30, 30];   // 老复习本的格子 → 多少天
  const r2 = x => Math.round(x * 100) / 100;
  const same = s => String(s || '').toLowerCase().normalize('NFKC').replace(/[’‘`]/g, "'").replace(/[^\p{L}\p{N}']/gu, '');

  // ms → 第几天：按手机的时区，早上 4 点换一天
  const dayOf = ms => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000 - 4 * 3600000) / 86400000);

  // store：() => S.teach，每次现取（S 在读档、清空、导入时会整个换掉）
  // o.now：() => 毫秒；o.day：() => 第几天（测试和「改日子」用）；o.uses：句子编号 → [回声]
  function create(store, o) {
    o = o || {};
    const noon = d => { const ms = d * 86400000 + 12 * 3600000; return ms + new Date(ms).getTimezoneOffset() * 60000; };   // 只给了第几天：就当是那天中午
    const now = o.now || (o.day ? () => noon(o.day()) : () => Date.now());
    const day = o.day || (() => dayOf(now()));
    const dayOfMin = mn => dayOf(mn * 60000);
    const lost = {};                         // 存档里还没有 teach：先记在这儿，不出错
    function T() {
      const t = store() || lost;
      for (const k of ['k', 'done', 'talks', 'own', 'ear', 'ch', 'ln', 'sets', 'got', 'rest']) if (!t[k] || typeof t[k] !== 'object') t[k] = {};
      if (!Array.isArray(t.owe)) t.owe = [];
      if (!t.v) t.v = 1;
      if (t !== tidied) { tidied = t; tidy(t); }
      return t;
    }
    // 老存档里有记到句子头上的（2026-12-22 以前，对战的大招答一整句话时记错了）：句子不是回声，留着会当成一个到期的来问，答了又不记给谁。
    // 听、说到过第几格算给那句用到的回声（只升不降，没学过的不添），那一条拿掉。别的课的、认不出的不动
    let tidied = null;
    function tidy(t) {
      if (!o.uses) return;
      const of = id => { try { const u = o.uses(id) || []; return u.length && !u.includes(id) ? u : null; } catch (e) { return null; } };
      Object.keys(t.k).forEach(id => {
        const u = of(id); if (!u) return;
        const r = t.k[id]; delete t.k[id];
        if (Array.isArray(r)) u.map(x => t.k[x]).filter(Array.isArray).forEach(q => [E, ED, V, VD].forEach(i => { q[i] = Math.max(q[i] || 0, r[i] || 0); }));
      });
      Object.keys(t.rest).forEach(id => { if (of(id)) delete t.rest[id]; });
      if (t.owe.some(of)) t.owe = t.owe.reduce((a, id) => a.concat(of(id) || [id]), []).filter((id, i, a) => t.k[id] && a.indexOf(id) === i);
    }
    const rec = id => T().k[id] || null;
    const inLesson = id => { const r = rec(id); return !!r && !!(r[X] & WHERE.lesson); };   // 上课的时候碰过（不是从老复习本抄来的、也不是找起点跳过的）
    const mins = () => Math.floor(now() / 60000);
    // 隔了几天：手机日子往回改过（上次答的那天在以后）就当到期了，不然永远轮不到
    function gapOf(r) {
      const t = day(); if (r[D] > t + 1) return Math.max(1, Math.ceil(r[S]));
      const g = t - r[D]; if (g <= 0) return 0;
      const last = Math.max(r[ET] || 0, r[VT] || 0);
      return g === 1 && last && Math.abs(mins() - last) < GAP ? 0 : g;
    }
    const over = r => gapOf(r) / Math.max(1, r[S]);
    const isDue = r => gapOf(r) >= r[S] * (r[S] >= 2 && (r[V] >= 2 || r[E] >= 2) ? LATE : 1);

    // 今天来过了。离开 7 天以上再来：记一笔，首页给一次「捡回来」
    function touch() {
      const t = T(), d = day();
      if (t.last != null && d - t.last >= AWAY) t.away = { d, n: d - t.last };
      if (t.last == null || d > t.last || t.last > d + 1) {
        // 来过几天（神兽「来 60 天」看它）：只数比以前到过的最晚一天还晚的日子——把手机的日子往回改、再改回来，不多算。
        // 以前那一天比今天晚一个月以上（手机的日子曾经错到很远的以后），就当那次是错的，从今天重新往后数
        let top = t.last == null ? null : Math.max(t.top == null ? t.last : t.top, t.last);
        if (top != null && top - d > 30) top = d - 1;
        if (top == null || d > top) t.days = (t.days || 0) + 1;
        t.top = top == null ? d : Math.max(top, d);
        t.last = d;
      }
      return t;
    }
    const daysAway = () => { const t = T(), d = day(); return t.last == null ? 0 : Math.max(0, d - t.last); };

    const stateR = r => (!r ? 'new' : r[V] >= 3 && r[VD] >= 2 ? 'say' : r[E] >= 2 && r[ED] >= 2 ? 'hear' : 'met');
    const state = id => stateR(rec(id));
    const rusty = id => { const r = rec(id), s = stateR(r); return (s === 'say' || s === 'hear') && gapOf(r) - r[S] > 2 * r[S]; };
    // 0 整句亮着、1 首字母、2 什么都没有
    const help = id => { const r = rec(id); if (!r) return 0; const h = Math.min(2, r[V]); return r[L] > 0 && r[S] < 1.5 ? Math.max(0, h - 1) : h; };

    // 一次回答记一次。m = { skill, rung, ok, help, where, mini, heard }
    //   mini：顺带碰到的（听岛民说到、跟着念），只算见过，不动排期
    //   heard：说错了，可是听得懂（不给就看以前听懂过没有）
    function mark(id, m) {
      m = m || {};
      const t = touch(), td = day(), was = state(id);
      let r = t.k[id];
      const isNew = !r;
      if (isNew) r = t.k[id] = [1, td, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      while (r.length < 12) r.push(0);
      const gap = isNew ? 0 : gapOf(r), w = m.where || 'lesson', skill = m.skill || 'say', hp = m.help === undefined ? 2 : m.help;
      r[X] |= WHERE[w] || 0; r[N]++;
      const field = w === 'battle' || w === 'world';
      let rung = m.rung || 1;
      if (skill === 'say') rung = Math.min(rung, hp === 0 ? 1 : hp === 1 ? 2 : 4, field ? 3 : 4);
      else if (skill === 'hear') rung = Math.min(rung, 3, field ? 2 : 3);
      else rung = Math.min(rung, 2);
      if (m.ok) {
        const mn = mins();
        if (skill === 'say') {
          r[V] = Math.max(r[V], rung);
          if (rung >= 3 && (!r[VD] || (dayOfMin(r[VT]) !== td && Math.abs(mn - r[VT]) >= GAP))) { r[VD]++; r[VT] = mn; }
          if (rung >= 2 && t.owe.includes(id)) t.owe = t.owe.filter(x => x !== id);
        } else if (skill === 'hear') {
          r[E] = Math.max(r[E], rung);
          if (rung >= 2 && (!r[ED] || (dayOfMin(r[ET]) !== td && Math.abs(mn - r[ET]) >= GAP))) { r[ED]++; r[ET] = mn; }
        } else r[Y] = Math.max(r[Y], rung);
        if (!m.mini) {
          const g = skill === 'say' ? (hp < 2 ? .4 : 1.6) : skill === 'hear' ? (hp < 2 || rung < 2 ? .4 : 1) : (rung < 2 ? .4 : 1);
          r[S] = r2(Math.min(365, r[S] * (1 + g * Math.min(1.5, gap / r[S]))));
          r[D] = td; delete t.rest[id];
        }
      } else if (!m.mini) {
        // 说错但听得对（口音、吵）：不算忘，排期一点不动，这一次里换成听的再问
        const accent = skill === 'say' && (m.heard !== undefined ? m.heard : r[E] >= 2);
        if (!accent) {
          if (td > r[D]) r[L]++;             // 当天刚学的没答对，不叫忘
          r[S] = Math.max(1, r2(.35 * r[S])); r[D] = td; delete t.rest[id];
        }
      }
      return { was, now: state(id), up: was !== state(id) };
    }
    // 一整句：说对了，用到的回声每个都记（最高到 3）；没说对，只记真的没说出来的那几个，说不清是哪个就记最生的那一个
    function line(ln, m) {
      const uses = Array.isArray(ln) ? ln : ln && ln.uses ? ln.uses : o.uses ? o.uses(ln) : [];
      const one = Object.assign({}, m, { rung: Math.min(3, (m && m.rung) || 1) });
      if (one.ok) { const bad = one.miss || []; return uses.map(id => Object.assign({ id }, mark(id, bad.includes(id) ? Object.assign({}, one, { help: Math.min(1, one.help === undefined ? 1 : one.help) }) : one))); }
      const miss = (one.miss || []).filter(id => uses.includes(id));
      const weak = uses.slice().sort((a, b) => (rec(a) ? rec(a)[S] : 0) - (rec(b) ? rec(b)[S] : 0));
      return (miss.length ? miss : weak.slice(0, 1)).map(id => Object.assign({ id }, mark(id, one)));
    }

    // 成串的（数、星期）：别的话里说到其中一个（「三支笔」的三），记下这一个；要说的几个都说过了，这一串就算说过一次
    function member(id, vid, set, need, m) {
      const t = T(); if (!t.k[id] || !set.includes(vid) || (m && m.help === 0)) return null;
      const g = t.got[id] = t.got[id] || {}; g[vid] = Math.max(g[vid] || 0, m && m.help === 1 ? 1 : 2);
      const have = set.filter(v => g[v]); if (have.length < Math.min(need || set.length, set.length)) return null;
      delete t.got[id]; return Object.assign({ id }, mark(id, Object.assign({}, m, { skill: 'say', rung: 3, ok: true, help: Math.min(...have.map(v => g[v])) })));
    }

    const known = () => Object.keys(T().k);
    const later = id => { const d = T().rest[id]; return d != null && d > day(); };
    // 到期的，过期最多的在前。all：连「捡回来以后再说」的也算
    function due(ids, all) {
      return (ids || known()).filter(id => { const r = rec(id); return r && isDue(r) && (all || !later(id)); })
        .map(id => ({ id, o: over(rec(id)), s: rec(id)[S] })).sort((a, b) => b.o - a.o || a.s - b.s || (a.id < b.id ? -1 : 1)).map(x => x.id);
    }
    // 剩下的到期的分到后面几天，一天 n 个：还是到期的，只是不挤在同一天
    function spread(ids, n) { const t = T(), d = day(); ids.forEach((id, i) => { t.rest[id] = d + 1 + Math.floor(i / (n || 8)); }); }

    // 给对战、大世界挑：六成到期或者弱的、三成最近两节的、一成熟的。pool 不空就一定有
    function pick(q) {
      q = q || {};
      const rng = q.rng || Math.random, pool = (q.pool || known()).filter((id, i, a) => a.indexOf(id) === i), n = Math.min(q.n || 1, pool.length);
      const mix = q.mix || [.6, .3, .1], avoid = new Set(q.avoid || []), recent = new Set(q.recent || []), want = q.want || 'say';
      const lv = id => { const r = rec(id); return !r ? 0 : want === 'hear' ? r[E] : r[V]; };
      const score = id => { const r = rec(id); return r ? over(r) + (lv(id) < (want === 'hear' ? 2 : 3) ? .6 : 0) : .3; };
      const weak = id => { const r = rec(id); return !!r && (over(r) >= 1 || lv(id) < (want === 'hear' ? 2 : 3)); };
      const free = pool.filter(id => !avoid.has(id)), src = free.length >= n ? free : free.concat(pool.filter(id => avoid.has(id)));
      const mixUp = a => a.map(id => [rng(), id]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
      const A = src.filter(weak).sort((a, b) => score(b) - score(a)), B = mixUp(src.filter(id => recent.has(id))), C = mixUp(src.filter(id => !weak(id) && !recent.has(id)));
      const out = [], take = from => { const id = from.find(x => !out.includes(x)); if (id) out.push(id); return !!id; };
      while (out.length < n) {
        const z = rng() * (mix[0] + mix[1] + mix[2]), order = z < mix[0] ? [A, B, C] : z < mix[0] + mix[1] ? [B, A, C] : [C, B, A];
        if (!order.some(take) && !take(src)) break;
      }
      return out;
    }

    // 找起点跳过的：算见过，不算带回来的；分在 days 天里慢慢混进复习
    function claim(ids, days) {
      const t = touch(), d = day(), n = Math.max(1, days || 14); let k = 0;
      ids.filter(id => !t.k[id]).forEach((id, i, a) => { t.k[id] = [1 + Math.floor(i * n / a.length), d, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; k++; });
      return k;
    }
    function stats() {
      const out = { say: 0, hear: 0, rusty: 0, met: 0, back: 0 };
      known().forEach(id => {
        const r = rec(id); out.met++;
        if (r[X] & WHERE.lesson) out.back++;
        if (stateR(r) === 'say') { out.say++; if (rusty(id)) out.rusty++; }
        if (r[E] >= 2 && r[ED] >= 2) out.hear++;
      });
      return out;
    }

    // 先跳过的、用点的答的：等开口。说对一次（首字母以上）就划掉
    const owe = ids => { const t = T(); [].concat(ids).forEach(id => { if (t.k[id] && !t.owe.includes(id)) t.owe.push(id); }); if (t.owe.length > 60) t.owe = t.owe.slice(-60); return t.owe.length; };
    const owed = () => T().owe.filter(id => rec(id));

    // 成串的回声（数、星期…）：先抽没抽过的，一圈抽完再来
    function draw(id, set, rng) {
      if (!set || !set.length) return null;
      const t = T(); let seen = (t.sets[id] || []).filter(x => set.includes(x));
      if (seen.length >= set.length) seen = seen.slice(-1);
      const left = set.filter(x => !seen.includes(x)), x = left[Math.floor((rng || Math.random)() * left.length)];
      t.sets[id] = seen.concat(x); return x;
    }
    const heardLine = id => { if (id) T().ln[id] = day(); };
    const lineDay = id => { const d = T().ln[id]; return d == null ? -1 : d; };

    // 老存档的复习本：原文一样的，按格子换成天数，算见过，不算能说。wx = 课程单元的表（WX）或者 (那一条) => 原文
    function importOld(Sv, course, wx) {
      const items = (Sv && Sv.rev && Sv.rev.items) || {}, t = T(), map = {}, td = day(); let n = 0;
      (course.order || []).forEach(id => {
        const it = course.get(id); if (!it) return;
        [it.t].concat(it.ok || [], Object.values(it.alt || {}).map(a => a.t)).forEach(x => { if (x && !/\{/.test(x) && !map[same(x)]) map[same(x)] = id; });
      });
      const textOf = e => {
        if (typeof wx === 'function') return wx(e);
        if (e.k === 'free') return e.en;
        const w = wx && wx[e.w], a = w && (e.k === 'word' ? w.words : e.k === 'sent' ? w.sents : w.dlgs), x = a && a[e.i];
        return x ? x[0] : '';
      };
      Object.keys(items).forEach(k => {
        const e = items[k], id = map[same(textOf(e))]; if (!id || t.k[id]) return;
        const b = e.due === '' ? 7 : Math.max(0, Math.min(7, e.b || 0)), s = BOX[b], p = String(e.due || '').split('-').map(Number);
        const dd = p.length === 3 ? dayOf(new Date(p[0], p[1] - 1, p[2], 12).getTime()) : td + s;
        t.k[id] = [s, Math.min(td, dd - s), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; n++;
      });
      return n;
    }

    return {
      mark, line, member, state, rusty, help, due, pick, claim, stats, importOld,
      data: T, rec, inLesson, known, day, now, gap: id => { const r = rec(id); return r ? gapOf(r) : 0; }, over: id => { const r = rec(id); return r ? over(r) : 0; },
      owe, owed, draw, heardLine, lineDay, spread, touch, daysAway,
      fork: () => { const c = JSON.parse(JSON.stringify(T())); return create(() => c, Object.assign({}, o, { now, day })); },   // 一份抄本：试排一遍、不动存档
    };
  }
  return { create, dayOf, WHERE, AWAY };
});
