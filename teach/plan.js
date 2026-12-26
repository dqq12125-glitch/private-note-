// 回声岛 · 今天该做什么、一节课排成哪些题（window.TeachPlan / Node 模块）。规矩在 tools/teach/TEACH.md §3、§4、§5。不碰 DOM。
//
// const P = TeachPlan.create({ course, know, mean?, rng?, match? })     match：TeachMatch，不给就用 window 上的
// P.today({ half?, full? }) → job     今天的大按钮：
//   { kind: 'back' 捡回来 | 'lesson' 上课 | 'island' 大聊天 | 'again' 隔天那 4 句 | 'use' 去用一下 | 'done' 今天够了 | 'end' 没有新课了,
//     lesson, part: 'all' 整节 | 'a' 上半节 | 'b' 下半节, unit, talk, who, min 约几分钟, resume? 接着上, less? 今天先少学一点, warm? 热身几个,
//     again? 热身换成哪段 4 句, n? 捡几个, of? 一共带回过几个, hook? 谁在等（上一次「去用一下」最后那句的全名）, more? 再上一节是什么, also: [旁边还能点的 job] }
// P.run(job, { mute?, deaf?, self? }) → R（没上完的接着上；关掉 App 再打开也接得上）
//   R.next() → step | null      没答完以前再叫还是同一题；null = 结束了
//   R.done(step, res) → { ok, back 过两题再来, up: [这一题以后变成「能说的」] }
//     res = { ok, band?: 'clear'|'near'|'other'|'no', help? 最后亮到哪一格（0 整句 1 首字母 2 没有；本来没给整句、看了整句才说出来的 = 没想起来，过两题再来）, secs?, wait?, tapped? 没听清改成点的, eng? 识别引擎自己出错才改成点的, skip? 先跳过,
//             free? 没打分（只听了有没有声音、听听自己）：说的题只算会读, miss?: [没说出来的回声], heard? 说错了可是听懂了, asks?: [swap / build / pair / letters 每一问 { ok, band, help, … }],
//             got?: [说到的数（星期…）的编号]，记进它那一串里,
//             turns?: [talk 每一步 { node?, ids, ok, alone 没看提示, near? 差一点（照带提示记）, got?, by: 'voice'|'tap' }] }
//   R.mode({ mute, deaf, self }) 当场换；R.noisy(好不好) 回答 { kind: 'ask', ask: 'noisy' }；R.left() 还剩几题；R.sum() 收尾那一页的数
// P.steps(job, mode) → [step]        全答对的话是哪些题（目录、测试用；不动记忆）
// P.fix(ids) → job                   大聊天差的那两三句，练两分钟（交给 P.run）
// P.used(节, res) / P.notToday() / P.skipBack() / P.claim(节) / P.minutes(part) / P.stats()
//
// step = { no, phase, kind, secs, ids: [这一题算谁的], main? 主要考哪个, show? 放哪一句（回声或句子的编号）, by, skill, rung, help, again: 0–2, … }
//   kind  goal meet ear say swap build reply look pair letters talk end（§5 的十种，加开头和收尾）；ask 见上
//   by    voice 出声 | tap 点 | tiles 拼词块 | read 看着字挑 | self 不打分的跟读（这台手机不能识别）
//   meet  ex 句型拿哪句当样子；listen 听几遍；set 成串的；needs 见下
//   ear   show 放哪一句的声音；opts: [回声编号，热身里也可能是句子编号]（画面上写它们的意思），right 第几个对；pic 选项带图。
//         放出来的那句也说得通的不拿来当错的；整句的三个选项里名字、数都一样
//   say   cue 'mean' 意思 | 'pic' 图 | 'ask' 问句；loose 太短、只能跟着说，不打分；needs: ['NAME'|'COUNTRY'|'form'] 先问一下；draw 成串的抽到哪个
//   build show、mix 词块的先后（第几块）、speak 拼完再不看着说，asks: [拼, 说]；只有一块的给 opts（挑整句）；aloud 跟着念，不打分
//   swap  asks: [{ show, ids, help, rung }] 三问
//   reply talk、node（岛民问的那一步）或者 hear（听得到、不要他说的那种）；text 把岛民的话写出来
//   look  look 编号，opts: [写法]，right；fold 收在一个按钮后面
//   talk  talk、nodes 只走哪几步、short、text、upTo（TeachMatch 用的「教到哪儿」）
//   cards [自己的词的编号]：题里有的国家、人名，一律把卡片摆出来
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachPlan = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  const SEC = { goal: 20, meet: 11, ear: 5.5, say: 8, swap: 24, look: 30, build: 15, reply: 8, pair: 22, letters: 22, turn: 17, end: 10 };
  // 还没到「说下来」就用掉这么多秒：先丢可有可无的；再往后只留没见过的「见」，直接去说
  const LATE = { all: [390, 510], a: [210, 300], b: [300, 420] };
  const FULL = [5, 3], HALF = [3, 2];        // 每个新回声至少碰到几次、开口几次
  const MANY = 40, WARM = 12, BACK = 20;     // 到期超过几个先少学一点；热身最多几题；捡回来一次最多几个
  const DRILL = ['ear', 'say', 'swap', 'build', 'reply'];   // 有对错、错了再来的题
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
  const flat = a => a.reduce((x, y) => x.concat(y), []);
  const copy = x => JSON.parse(JSON.stringify(x));

  function create(o) {
    // 课分两版（孩子、成年人，teach/course.js）：外面每叫一次，先看现在是谁，这一次从头到尾用同一版
    const now = () => (o.course && o.course.now ? o.course.now() : o.course), entry = api => { const out = {}; Object.keys(api).forEach(k => { out[k] = (...a) => { C = now(); return api[k](...a); }; }); return out; };
    let C = now(); const K = o.know, mean = o.mean || null, rng = o.rng || Math.random;
    const T = () => K.data(), day = () => K.day();
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const any = a => a[Math.floor(rng() * a.length)];
    // adult 成人 | teen 13–17 | kid 9–12 | small 6–8。只问 EchoWho，还不知道是谁就按孩子；Node 里没有它（测试），看给进来的那份记忆写的是谁
    const age = () => { const W = root.EchoWho; if (W && W.band) return W.band() || 'kid'; const d = T(); return d.who === 'child' ? 'kid' : d.who || 'adult'; };
    const met = id => !!K.rec(id);
    // 卡片只给课里不教的词（人名、国家、语言）：数字、颜色这些自己教的，见过以后就该自己想起来——「说 five」旁边摆着「5 cinco · five」就不用想了
    const cardsOf = id => C.cards(id).filter(w => !C.taughtBy(w).some(met));
    const isItem = id => C.type(id) === 'item';
    const echoesIn = s => (s && s.p ? uniq(s.p.map(x => x[1]).filter(isItem)) : []);
    const saysOf = n => uniq(flat((n.say || []).map(echoesIn)));              // 岛民那一步说到的回声

    // done：{ '0.1': { a 上半节哪天上完, b 整节哪天上完, u 哪天去用过, s 找起点跳过的, c 次数 }, '0.big': { p 过了, f 哪天还差几句, miss, g 盖章, tap } }
    const dn = id => T().done[id] || null;
    const put = (id, x) => { const t = T(); t.done[id] = Object.assign(t.done[id] || {}, x); return t.done[id]; };
    const whole = l => { const e = dn(l.id); return !!e && (e.b != null || !!e.s); };
    const begun = l => { const e = dn(l.id); return !!e && e.a != null && !whole(l); };
    const big = z => z + '.big';
    const bigOk = z => { const e = dn(big(z)); return !!e && (e.p != null || !!e.s); };
    const nextLesson = () => C.lessons.find(l => !whole(l)) || null;
    const lastOf = u => u.lessons[u.lessons.length - 1].id;

    /* ==================== 今天该做什么（§3） ==================== */
    function minutes(part) {
      if (part === 'a' || part === 'b') return part === 'a' ? 4 : 5;
      const r = ((T().log || {}).runs || []).filter(x => x.p === 'all').slice(-3).map(x => x.s).sort((a, b) => a - b);
      return r.length < 3 ? 10 : clamp(Math.round(r[1] / 60), 4, 20);
    }
    // 离开 7 天以上：捡回来。每次回来只有一次；捡到一半隔天再来的，剩下的分进后面的热身，不再占一天
    function backJob() {
      const t = T(), d = day(), away = K.daysAway(), n = away >= 7 ? away : t.away ? t.away.n || 0 : 0;
      if (!n) return null;
      const dues = K.due();
      if (away < 7 && ((t.away.at != null && t.away.at < d) || dues.length < 6)) { endBack(); return null; }
      return dues.length < 6 ? null : reviewJob(dues.length, n);
    }
    const reviewJob = (due, days) => ({ kind: 'back', n: Math.min(BACK, due), of: K.stats().back, days, min: Math.max(1, Math.round(Math.min(BACK, due) / 5)), also: [] });
    function endBack() { const t = T(); delete t.away; if (t.at && t.at.run && t.at.run.job.kind === 'back') letGo(); K.spread(K.due(), 8); }
    // 手上这一次不要了。它开始以前有一节上了一半的（收在 hold 里），放回来
    function letGo() { const t = T(), h = t.at && t.at.run && t.at.run.hold; if (h) t.at = { l: h.job.lesson || null, half: h.job.part || null, d: h.d, run: h }; else delete t.at; }

    const islands = () => C.units.filter(u => u.big && C.get(u.big) && u.lessons.every(l => whole(C.lesson(l.id))) && !bigOk(u.z));
    const failed = u => { const e = dn(big(u.z)); return !!e && e.f != null && e.f < day(); };       // 以前哪天聊过、还差几句
    const stampDue = () => C.units.find(u => { const e = dn(big(u.z)); return !!e && e.p != null && e.g == null && e.p < day() && u.again && C.get(u.again); }) || null;
    const islandJob = u => ({ kind: 'island', unit: u.z, lesson: lastOf(u), talk: u.big, who: C.get(u.big).who, min: 5, miss: ((dn(big(u.z)) || {}).miss || []).slice(), also: [] });
    const hookNew = () => T().hookAt === day();   // 就是今天问的（一天上两节）：首页不能写成「昨天问你的」
    const hookOf = () => { const h = T().hook, x = h && C.mine ? C.mine(h) : h; return x && C.type(x) === 'say' ? x : null; };      // 昨天是另一版（换了人）问的：说这一版里的那句

    function next(q) {
      q = q || {};
      // 大聊天：五节上完就是它。聊过一次还差几句的，第二天起新课照上，它一直在旁边，差的那几句进热身
      const isl = islands(), fresh = isl.find(u => !failed(u));
      if (fresh) return Object.assign(islandJob(fresh), { hook: hookOf(), hookNew: hookNew() });
      const l = nextLesson(), stamp = stampDue(), due = K.due().length, also = isl.length ? [islandJob(isl[0])] : [];
      if (!l) {
        if (isl.length) return islandJob(isl[0]);
        if (stamp) return { kind: 'again', unit: stamp.z, lesson: lastOf(stamp), talk: stamp.again, who: C.get(stamp.again).who, min: 2, also };
        return { kind: 'end', due, also: due ? [reviewJob(due, 0)] : [] };
      }
      const a = age(), less = due > MANY, kid = a === 'small' || a === 'kid';
      const half = !!q.half || less || T().backOn === day() || (kid && !(q.full && a === 'kid'));
      const part = begun(l) ? 'b' : half ? 'a' : 'all';
      const job = { kind: 'lesson', lesson: l.id, unit: l.z, part, talk: l.talk, who: l.who || C.get(l.talk).who, min: minutes(part), hook: hookOf(), hookNew: hookNew() };
      if (less) { job.less = true; job.warm = WARM; }
      if (stamp) { job.again = stamp.again; job.stamp = stamp.z; }
      if (part === 'a' && a !== 'small' && !less) also.push(Object.assign({}, job, { part: 'all', min: minutes('all'), also: [] }));
      if (part === 'all') also.push(Object.assign({}, job, { part: 'a', min: minutes('a'), also: [] }));
      job.also = also; return job;
    }
    // 「去用一下」：今天上完的这一节（或者上半节），那段话用到的都教过了才给
    function useJob() {
      const t = T(), d = day(); if (t.nouse === d) return null;
      const l = C.lessons.filter(x => { const e = dn(x.id); return !!e && (e.a === d || e.b === d) && e.u == null && x.use && C.get(x.use); }).pop();
      if (!l) return null;
      const u = C.get(l.use); if (!Object.keys(u.nodes).every(k => C.turnUses(l.use, k).every(met))) return null;
      return { kind: 'use', lesson: l.id, unit: l.z, talk: l.use, who: u.who, errand: l.errand || null, min: 2, also: [] };
    }
    // 这一节的「去用一下」还欠着没有：上过了（半节也算）、那段话用到的都教过了、还没去。不看是不是今天上的——在大地图上遇到那个人就能补（teach/errand.js）
    function owes(id) {
      const l = C.lesson(id), e = l && dn(l.id), u = l && l.use && C.get(l.use);
      return !!(u && e && (e.a != null || e.b != null) && e.u == null && Object.keys(u.nodes).every(k => C.turnUses(l.use, k).every(met)));
    }
    function today(q) {
      const b = backJob(); if (b) return b;
      const t = T(); if (t.at && t.at.run && ['back', 'fix'].includes(t.at.run.job.kind)) letGo();      // 没做完的小练习不接着做
      const run = t.at && t.at.run;
      if (run && fits(run)) {
        const j = Object.assign({}, run.job, { resume: true, also: [], hookNew: hookNew() });
        if (j.kind === 'lesson' && j.part === 'all' && !begun(C.lesson(j.lesson))) {
          const a = Object.assign({}, run.job, { resume: true, part: 'a', min: minutes('a'), also: [], hookNew: hookNew() }); if (t.backOn === day()) { a.also = [j]; return a; } j.also = [a];      // 今天捡回来过了：先只上半节
        }
        return j;
      }
      if (t.did === day()) return Object.assign(useJob() || { kind: 'done', also: [] }, { more: next(q), hook: hookOf() });
      return next(q);
    }
    const fits = run => run.v === (C.v || 0) && (!run.job.lesson || !!C.lesson(run.job.lesson)) && run.q.every(s => [s.id, s.ln, s.t, s.hear].every(x => !x || !!C.get(x)));

    // 今天不去：首页今天不再催；说到一半的那段（「去用一下」）也不留着接着说——下次遇到那个人从头说
    const notToday = () => { const t = T(); t.nouse = day(); if (t.at && t.at.run && t.at.run.job && t.at.run.job.kind === 'use') letGo(); };
    const skipBack = () => { K.touch(); endBack(); };
    // 「去用一下」做完（在大地图里演的也从这里记）：最后一步岛民问的那句，就是明天大按钮上「谁在等」
    function used(les, res) {
      const l = C.lesson(les), u = l && C.get(l.use); if (!u) return;
      const ts = (res && res.turns) || []; ts.forEach(x => turn(x, 'world')); proof(l.id, ts); put(l.id, { u: day() });
      if (begun(l)) return;   // 还要上下半节，首页不提前挂下一节的问题
      Object.keys(u.nodes).forEach(k => { const q = u.nodes[k].openq; if (q) { T().hook = l.use + '.' + q.id; T().hookAt = day(); } });
    }
    // 找起点跳过的：到这一节以前都算见过（不算带回来的），14 天里慢慢混进复习
    function claim(les) {
      const to = C.lesson(les), ids = []; if (!to) return 0;
      C.lessons.slice(0, to.i).forEach(l => { if (!whole(l)) { put(l.id, { s: 1 }); ids.push(...l.items); } });
      C.units.forEach(u => { if (u.z < to.z && !bigOk(u.z)) put(big(u.z), { s: 1 }); });
      return K.claim(ids, 14);
    }
    // 「能说下来的对话」：整段出声、七成以上没看提示，隔满 8 小时的两个不同日子。talks: { 哪一段: [几个日子, 上次几点（分钟）, 上次哪天] }
    function proof(key, turns) {
      if (!turns.length || turns.some(x => x.by === 'tap') || turns.filter(x => x.ok !== false && x.alone).length / turns.length < .7) return;
      const t = T(), e = t.talks[key] || [0, 0, 0], mn = Math.floor(K.now() / 60000);
      if (!e[0] || (Math.abs(mn - e[1]) >= 480 && e[2] !== day())) t.talks[key] = [e[0] + 1, mn, day()];
    }
    const stats = () => Object.assign(K.stats(), { talks: Object.keys(T().talks).filter(k => T().talks[k][0] >= 2).length, owe: K.owed().length, days: T().days || 0 });

    // 说到的数（星期…）：记到它那一串里，要说的几个都说过了才算那一串说过一次
    const members = (vs, help, where) => uniq(vs).reduce((up, v) => { C.runs(v).forEach(id => { const r = K.member(id, v, C.set(id), C.need(id), { help, where }); if (r && r.up && r.now === 'say') up.push(id); }); return up; }, []);
    const numsIn = k => { const e = C.get(k); return e && e.p ? uniq(e.p.map(x => x[1]).filter(v => C.runs(v).length)) : []; };

    // 对话里的一步：自己说出来的是最高一格，看了提示的照提示记；岛民那句话也算听懂了。返回变成「能说的」
    function turn(x, where) {
      const up = [], ok = x.ok !== false, h = x.alone ? (x.near ? 1 : 2) : Math.min(x.help || 0, x.near ? 1 : 2), got = (ok && x.by !== 'tap' && x.got) || [];
      members(got, h, where).forEach(id => up.push(id));
      (x.ids || []).filter(id => isItem(id) && !C.set(id).some(v => got.includes(v))).forEach(id => {      // 那一串只说了一个：不算整串

        const r = K.mark(id, x.by === 'tap' ? { skill: 'read', rung: 2, ok, where } : { skill: 'say', rung: 4, ok, help: h, where, heard: true, mini: h === 0 });      // 亮出来照着念的：排期不动
        if (r.up && r.now === 'say') up.push(id);
      });
      if (ok && x.alone) (x.heard || []).filter(met).forEach(id => K.mark(id, { skill: 'hear', rung: 3, ok, where }));
      return up;
    }

    /* ---------- 听懂的选项 ---------- */
    const own = re => k => uniq((C.get(k).p || []).map(x => x[1]).filter(x => re.test(x))).sort().join(), heardNames = own(/^(n|name|who)\./), heardAll = own(/^(n|name|who|country|lang)\./);
    // 课分两版，一换人这几张表就要重新数（seenD：是照哪一版数的）
    let alike = null, pairs = null, lex = null, taught = null, seenD = null;
    const recount = () => { if (seenD === C.data) return; seenD = C.data; alike = [{}, {}]; pairs = new Map(); lex = taught = null; C.linesOf(null).forEach(k => [heardAll, heardNames].forEach((f, i) => { const h = f(k); (alike[i][h] = alike[i][h] || []).push(k); })); };
    recount();
    const said = id => { const e = C.get(id), x = e && /\{/.test(e.t) && e.ex ? C.get(e.ex) : e; return x && !/\{/.test(x.t) ? x.t : ''; };      // 有空格的拿样子那一句
    // 这句话拿去答那一条，算不算对（别的教过的不当对手）。没有装打分模块就只看 clash
    function passes(id, text) {
      const M = o.match || root.TeachMatch || (typeof module !== 'undefined' && !!module.exports && typeof require === 'function' ? require('./match.js') : null); if (!M || !M.WHOLE || !text) return false;
      recount(); const key = id + '\u0001' + text; if (pairs.has(key)) return pairs.get(key);
      lex = lex || M.lexOf(C); taught = taught || M.itemsOf(C); const acc = M.accepts({ id }, { course: C }), r = acc.length ? M.judge([text], acc, { lang: C.lang, lex, own: C.data.own || {}, glue: C.data.glue || {}, me: {}, rivals: [], taught }) : null, ok = !!r && (r.band === 'clear' || r.band === 'near'); pairs.set(key, ok); return ok;
    }
    // 两条分不开：放出来的那句说成 b 也通，或者 b 那句说成 a 也通
    const either = (a, b, play) => passes(b, said(play || a)) || passes(a, said(b)) || (!!play && play !== a && passes(play, said(b)));

    /* ==================== 一次学习：先排好一列，出到哪题再定用哪句（§4） ==================== */
    // 列里的一条：{ p 哪一段, k 哪种题, id? 考谁, from? 这三个里挑, ln? 哪句, lines?, t? 哪段对话, hear?, h? 提示固定在哪格, a? 第几次回来, w? 热身, o? 来不及可以丢 }
    function run(job, mode) {
      const m = Object.assign({ mute: false, deaf: false, self: false }, mode), old = T().at && T().at.run;
      let st = null, sum = null, sure = null, asked = null;
      const same = old && fits(old) && job.kind !== 'fix' && old.job.kind === job.kind && !!old.job.probe === !!job.probe && ['lesson', 'talk'].every(k => (old.job[k] || null) === (job[k] || null));
      if (same) { st = copy(old); resume(job); } else {
        const j = copy(Object.assign({}, job, { also: undefined, more: undefined, resume: undefined }));
        st = { v: C.v || 0, job: j, d: day(), q: [], cur: null, back: [], c: {}, said: [], lines: [], up: [], kinds: [], last: [], n: 0, secs: 0, late: 0, good: 0, bad: 0, bias: 0, un: 0, noisy: 0, more: 0, pad: 0, all: 0, right: 0 };
        if (old && fits(old)) { const h = old.job.kind === 'lesson' ? (job.kind === 'lesson' ? null : old) : old.hold; if (h) st.hold = copy(Object.assign({}, h, { hold: undefined })); }
        st.q = build(j);
      }
      turnOver(); save();

      // 上到一半换了人（孩子 ↔ 成年人）：没出的题里，句子换成这一版的；这一版不练的就不指定，到时候另挑。正看着的那一题重出。
      // st.g = 这一次是照成年人那一版排的（孩子的存档里没有这一项，和以前一样）
      function turnOver() {
        const g = C.grown ? 1 : undefined; if (!C.mine || st.g === g) return; if (g) st.g = 1; else delete st.g;
        if (st.cur) { const { spec: s, step: c } = st.cur; if (!['goal', 'end'].includes(s.k) && c.kind !== 'end') { st.q.unshift(s); st.cur = null; } }
        const l = les(), sw = l ? swaps(l) : [], fix = s => { if (s.ln) { const x = C.mine(s.ln); if (x) s.ln = x; else delete s.ln; } if (s.k === 'swap' && sw.length > 1) s.lines = sw; if (s.k === 'look' && s.id) s.id = C.mine(s.id) || s.id; };
        st.q.forEach(fix); st.back.forEach(fix); st.lines = st.lines.map(k => C.mine(k) || k);
      }
      function les() { return st.job.kind === 'lesson' ? C.lesson(st.job.lesson) : null; }
      function silent() { return !!(m.mute || m.self); }
      function save() { T().at = { l: st.job.lesson || null, half: st.job.part || null, d: st.d, run: st }; }

      // 接着上：同一天从那一题起。隔了天先热身，时间重新算。点了「只有 4 分钟」就把后半截去掉
      function resume(j) {
        if (st.job.part === 'all' && j.part === 'a' && !begun(C.lesson(j.lesson))) {
          st.job.part = 'a'; st.q = st.q.filter(s => !['look', 'b', 'close', '_a'].includes(s.p) && s.k !== '_a'); st.q.forEach(s => { if (s.k === 'talk' && !s.w) s.short = 1; });
        }
        if (st.d === day()) return;
        Object.assign(st, { d: day(), secs: 0, late: 0, kinds: [], last: [], back: [], bias: 0 });
        if (st.cur) { st.q.unshift(st.cur.spec); st.cur = null; }
        if (st.job.kind === 'lesson' && st.q[0].k !== 'goal') st.q = warm(6, 'warm').concat(st.q.filter(s => s.p !== 'warm'));
      }
      function build(j) {
        const q = [], add = (p, k, x) => q.push(Object.assign({ p, k }, x));
        if (j.kind === 'back') { K.touch(); T().away = Object.assign({ n: j.days || 0 }, T().away, { at: day() }); return warm(j.n, 'back').concat({ p: 'end', k: 'end' }); }
        if (j.kind === 'fix') {
          j.ids.forEach(id => add('a', 'say', { id, h: 0 })); j.ids.forEach(id => add('a', 'ear', { id }));
          j.ids.forEach(id => add('a', 'say', { id, h: 1 })); j.ids.forEach(id => add('a', 'reply', { id })); add('end', 'end'); return q;
        }
        if (j.kind !== 'lesson') { return (j.kind === 'island' && !j.probe ? warm(0, 'warm', j.miss) : []).concat({ p: 'talk', k: 'talk', t: j.talk, short: j.short }, { p: 'end', k: 'end' }); }
        const l = C.lesson(j.lesson), A = l.items.slice(0, 3), B = l.items.slice(3), part = j.part, e = dn(l.id), kid = age();
        if (part === 'b') { st.c = e && e.c ? copy(e.c) : {}; A.forEach(id => { if (!st.c[id]) st.c[id] = HALF.slice(); }); }
        l.items.forEach(id => { if (!st.c[id]) st.c[id] = [0, 0]; });
        add('goal', 'goal');
        if (j.again) { add('warm', 'talk', { t: j.again, w: 1 }); if (K.due().length > 12 && part !== 'b') q.push(...warm(4, 'warm')); } else q.push(...warm(j.less ? j.warm : part === 'all' ? 0 : part === 'a' ? 3 : clamp(Math.round(K.due().length / 3), 3, 8), 'warm'));
        const three = (p, ids) => ids.forEach((id, i) => {                     // 见、听、见、听、说、见、听、说、说
          add(p, 'meet', { id }); add(p, 'ear', { id }); if (i) add(p, 'say', { from: ids }); if (i === 2) add(p, 'say', { from: ids });
        });
        const early = id => A.includes(id) || C.at(id) < l.i, inA = xs => xs.every(x => C.uses(x).every(early));
        const sw = swaps(l), lk = l.look && kid !== 'small' ? C.get(l.look) : null, lkA = lk && inA([].concat(lk.ex, lk.ask));
        if (part !== 'b') { three('a', A); if (sw.length > 1 && inA(sw)) add('a', 'swap', { lines: sw }); if (part === 'all') add('a', '_a'); }
        if (part !== 'a') {
          if (lkA) add('look', 'look', { id: l.look });
          three('b', B); if (sw.length > 1 && !inA(sw)) add('b', 'swap', { lines: sw });
          if (lk && !lkA) add('look', 'look', { id: l.look });
          ['new', 'ear', 'fill', 'ear', 'new', 'ear', 'fill', 'ear'].forEach((k, i) => add('close', k, k === 'ear' || i === 4 ? { o: 1 } : {}));
          (l.hear || []).slice(0, 1).forEach(id => add('close', 'reply', { hear: id, o: 1 }));
          if (C.letters().length) add('close', 'letters', { o: 1 }); else if (mean && C.pairs(mean.lang).length) add('close', 'pair', { o: 1 });
        }
        add('talk', 'talk', { t: l.talk, short: part === 'a' ? 1 : 0 }); add('end', 'end');
        return q;
      }
      function swaps(l) {                                                     // 换一换：同一个句型的三句
        const by = {}; (l.lines || []).forEach(id => { const x = C.get(id); if (x && x.role === 'swap' && x.uses[0]) (by[x.uses[0]] = by[x.uses[0]] || []).push(id); });
        return (Object.keys(by).map(k => by[k]).sort((a, b) => b.length - a.length)[0] || []).slice(0, 3);
      }

      /* ---------- 热身：等开口的 → 昨天新学的（能出声的都要说）→ 到期的；挑能多带上几个到期回声的句子 ---------- */
      function warm(n, p, first) {
        const t = T(), dues = K.due(), dueSet = new Set(dues), l = les(), now = new Set(l ? l.items : []), back = p === 'back';
        const fresh = (!back && t.fresh && t.fresh.d < day() ? t.fresh.ids : []).filter(met), owed = silent() ? [] : K.owed().slice(0, 3), must = new Set([].concat((first || []).filter(met), owed, fresh));
        let ids = uniq([...must].concat((back ? important(dues) : dues).filter(id => !now.has(id))));
        if (!ids.length) ids = K.known().filter(id => !now.has(id)).sort((a, b) => K.over(b) - K.over(a)).slice(0, 3);   // 没有到期的：挑最快到期的 3 个
        const least = n ? 0 : 6; if (!n) n = clamp(Math.round(dues.length / 2.2), 6, WARM);
        const out = [], got = new Set(), heard = new Set(), deafTo = id => K.rec(id)[5] < 2 && !heard.has(id);       // 还没在两天里证明过听得懂
        // 到期的每个值 2 分，过期越久越值（最多 8 分）：一句带上几个的先出，等太久的也轮得到
        const busy = dues.length > 8, worth = x => (got.has(x) || !dueSet.has(x) ? 0 : 2 + Math.min(6, Math.max(0, K.over(x) - 1.5) * 1.5)), hard = x => worth(x) + (deafTo(x) ? .5 : 0);
        // 听也听整句：一句里有几个到期的就一起问了
        const ear = (id, ln0) => {
          const ln = age() === 'small' ? null : ln0 || lineFor(id, hard, false, canEar), us = ln && earLine(ln) ? C.uses(ln) : [id]; us.forEach(x => { heard.add(x); if (!must.has(x) || got.has(x)) got.add(x); });
          if (us.length > 1 || us[0] !== id) st.lines.push(ln); out.push({ p, k: 'ear', id, ln: us.length > 1 ? ln : undefined, w: 1 });
        };
        while (out.length < n || (out.length < 12 && ids.some(x => must.has(x) && !got.has(x)))) {
          const third = out.length % 3 === 2, left = ids.filter(x => !got.has(x)), old = left.filter(x => !must.has(x));
          const e = third && (old.find(deafTo) || ids.find(x => got.has(x) && deafTo(x)) || old[0]);         // 每说两句听一个，同一种题就不会连着三道
          if (e) { const L = old.length ? old : [e], c = busy && cover(L, hard, canEar), a = busy && !c && asked2(L, worth);
            if (a) { [a[0], ...a[2]].forEach(x => got.add(x)); out.push({ p, k: 'reply', id: a[0], at: a[1], w: 1 }); } else if (c) ear(c[0], c[1]); else ear(e); continue; }
          const tops = left.filter(x => must.has(x)), c = busy && out.length % 3 && cover(tops.length ? tops : left, worth), id = c ? c[0] : left[0];      // 每三题有一题照顺序来：过期最久的
          if (!id) { const x = out.length < least && out.slice(-2).some(s => s.k !== 'ear') && ids.find(deafTo); if (!x) break; ear(x); continue; }
          got.add(id); const rep = !busy && out.length % 3 && replyNode(id);
          if (rep && (third || must.has(id))) { out.push({ p, k: 'reply', id, w: 1 }); continue; }
          const ln = c ? c[1] : lineFor(id, worth), more = ln ? C.uses(ln).filter(x => x !== id && dueSet.has(x) && !got.has(x)) : [];
          if (ln && (more.length || !solo(id))) { more.forEach(x => got.add(x)); st.lines.push(ln); out.push({ p, k: 'say', id, ln, w: 1 }); } else out.push({ p, k: 'say', id, w: 1 });
        }
        return out;
      }
      // 到期的多：挑一句能一次带上最多到期回声的 → [考谁, 哪句]
      function cover(ids, worth, ok) {
        let best = null; const seen = new Set();
        ids.slice(0, 24).forEach((id, i) => C.linesOf(id, (x, k) => !seen.has(k) && lineOk(k) && !st.lines.includes(k) && (!ok || ok(k))).forEach(k => {
          seen.add(k); const x = C.get(k), v = x.uses.reduce((a, u) => a + worth(u), 0) - Math.max(0, x.uses.length - 3) * .7 + (K.lineDay(k) < 0 ? .6 : 0) - (x.role === 'talk' ? .7 : 0) - i * .04; if (!best || v > best[2]) best = [id, k, v];
        }));
        return best && best[2] >= 3 ? best : null;
      }
      // 同样：岛民的哪一句问话，问的、答的里头到期的最多 → [考谁, [对话, 哪一步], 听到的]
      function asked2(ids, worth) {
        let best = null; ids.slice(0, 24).forEach((id, i) => nodesFor(id).forEach(([t, k]) => { const h = saysOf(C.get(t).nodes[k]), v = worth(id) + h.reduce((a, u) => a + worth(u), 0) - i * .04; if (h.length && (!best || v > best[3])) best = [id, [t, k], h, v]; }));
        return best && best[3] >= 3 ? best : null;
      }
      // 捡回来先捡哪些：下一节和那段对话要用的 → 句型 → 以前会说的 → 过期最久的
      function important(ids) {
        const l = nextLesson(), soon = new Set(l ? flat((l.lines || []).map(C.uses)).concat(flat(Object.keys(C.get(l.talk).nodes).map(k => C.turnUses(l.talk, k)))) : []);
        const v = id => (soon.has(id) ? 4 : 0) + (C.get(id) && C.get(id).kind === 'frame' ? 2 : 0) + (K.state(id) === 'say' ? 1 : 0);
        return ids.map((id, i) => [v(id), i, id]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]);
      }

      /* ---------- 挑句子：用到的都教过，没听过的优先 ---------- */
      function lineOk(id) { const x = C.get(id), l = x && C.lesson(x.lesson), now = les(); return !!l && (!now || l.i <= now.i) && x.uses.length > 0 && x.uses.every(met); }
      // worth(回声)：顺便带上它值几分；reuse：这次学习里用过的也行
      function lineFor(id, worth, reuse, ok) {
        const v = k => { const x = C.get(k); return x.uses.reduce((a, u) => a + (u !== id && worth ? worth(u) : 0), 0) + (K.lineDay(k) < 0 ? 1.5 : 0) - (x.role === 'talk' ? 2 : 0) - Math.max(0, x.uses.length - 3) + rng() * .5; };
        const c = C.linesOf(id, (x, k) => lineOk(k) && (reuse || !st.lines.includes(k)) && (!ok || ok(k))).map(k => [v(k), k]).sort((a, b) => b[0] - a[0]);
        return c.length ? c[0][1] : null;
      }
      // 能不能单独问：太短的不行；有空格的只有「说自己」那种行（名字、国家…）
      function solo(id) {
        const e = C.get(id); if (!e || C.tiny(id)) return false;
        return C.slots(id).every(x => /^tell\./.test(e.c) && (x === 'NAME' || x === 'COUNTRY' || T().own[x] != null));
      }
      // 岛民的问话，用这个回声答。只用以前整段都教过的对话（今天这段留到最后），问话里的也都教过
      function nodesFor(id) {
        const now = les();
        return C.replies(id).filter(([t, k]) => { const l = C.lesson(C.get(t).lesson); return !!l && (!now || l.i < now.i) && l.items.every(met) && saysOf(C.get(t).nodes[k]).every(met); });
      }
      function replyNode(id) { const c = nodesFor(id); return c.length ? any(c) : null; }

      /* ---------- 这一节每个新回声碰到几次、开口几次 ---------- */
      function goal() { return st.job.part === 'a' ? HALF : FULL; }
      function mine() { const l = les(); return l ? l.items.filter(id => met(id) && (st.job.part !== 'a' || C.half(id) === 'a')) : []; }
      // 大聊天一句都不挑掉：「先聊一段试试」的人一节课都没上过，照「见过没有」挑就一句不剩，直接跳到收尾了
      function nodesOf(t, short) { const x = C.get(t), all = short && x.short ? x.short : Object.keys(x.nodes); if (st.job.kind === 'island') return all; return all.filter(k => C.turnUses(t, k).every(id => met(id) || (!!st.c[id] && (st.job.part !== 'a' || C.half(id) === 'a')))); }
      function surely(id) {                                                   // 「说下来」一定会用到几次：每条走法里最少的那个数
        if (!sure) {
          const l = les(), n = l ? nodesOf(l.talk, st.job.part === 'a') : [], ways = l ? C.paths(l.talk, n).map(w => flat(w.map(k => C.turnUses(l.talk, k)))) : [];
          sure = {}; (l ? l.items : []).forEach(x => { sure[x] = ways.length ? Math.min(...ways.map(w => w.filter(u => u === x).length)) : 0; });
        }
        return sure[id] || 0;
      }
      function lackM(id) { return st.c[id] ? Math.max(0, goal()[0] - st.c[id][0] - surely(id)) : 0; }
      function lackS(id) { return st.c[id] && !silent() ? Math.max(0, goal()[1] - st.c[id][1] - surely(id)) : 0; }
      function ripe(id) { const r = !st.c[id] && K.rec(id); return r && K.over(id) >= 1 ? 1 : 0; }             // 到期的旧回声：说新的时候顺便带上
      function overdue() { const seen = flat(st.last); return K.due().filter(id => !st.c[id] && !seen.includes(id)); }        // 新的都够数了：剩下的几题给到期的旧回声
      function lack(id) { return lackS(id) * 10 + lackM(id) * 3 - (st.c[id] ? st.c[id][0] * .1 : 0); }
      function count(ids, a, b) { ids.forEach(id => { const c = st.c[id]; if (c) { c[0] += a; c[1] += b; } }); }
      // 缺得最多的在前；刚考过的往后放
      function rank(ids, by) { const last = flat(st.last.slice(-2)); return ids.map(id => [by(id) - (last.includes(id) ? 100 : 0) + rng() * .05, id]).sort((a, b) => b[0] - a[0]).map(x => x[1]); }

      /* ---------- 一条 → 一道题（这会儿出不了就是 null） ---------- */
      function mk(s, kind, x) { return Object.assign({ no: st.n + 1, phase: s.p, kind, secs: SEC[kind] || 8, ids: [], by: 'tap', again: s.a || 0 }, x); }
      function needs(id) {
        const own = T().own, out = C.slots(id).filter(x => (x === 'NAME' && !own.name) || (x === 'COUNTRY' && !own.COUNTRY));
        if (C.get(id).alt && own.form === undefined) out.push('form'); return out;
      }
      // 三个意思：只从教过的和这半节的三个里挑，意思不许一样，不放标了容易混的；放出来的那句（say）也说得通的不放；no：这一步别的也对的概念
      function options(id, n, done, say, no) {
        const it = C.get(id), l = les(), near = l ? l.items.filter(x => met(x) || (!done && C.half(x) === C.half(id))) : [], at = C.at(id);
        const clash = (a, b) => (mean ? mean.same(a, b) : C.get(a).g === C.get(b).g) || C.same(C.get(a).c) === C.same(C.get(b).c);
        const v = x => (C.get(x).kind === it.kind ? 1 : 0) + (Math.abs(C.at(x) - at) < 2 ? 1 : 0) + (near.includes(x) ? .5 : 0) + rng() * 2;
        const out = [id];
        uniq(near.concat(K.known())).filter(x => x !== id && isItem(x) && !(it.clash || []).includes(x) && !(no || []).includes(C.get(x).c)).map(x => [v(x), x]).sort((a, b) => b[0] - a[0])
          .forEach(([, x]) => { if (out.length < n && !out.some(y => clash(x, y)) && !either(id, x, say)) out.push(x); });
        const opts = shuffle(out); return { opts, right: opts.indexOf(id) };
      }
      // 整句选意思：另外两句也是用教过的拼的，长短差不多；名字、数（尽量连国家）和放出来的那句一样，不然听出一个名字就选对了
      function pool(ln) {
        recount(); const g = k => (mean ? mean.of(k) : C.get(k).g), u = C.uses(ln).join(), all = k => k !== ln && lineOk(k) && C.uses(k).join() !== u && !!g(k);
        for (const f of [heardAll, heardNames]) { const h = f(ln), L = (alike[f === heardAll ? 0 : 1][h] || []).filter(k => (h || Math.abs(C.at(k) - C.at(ln)) < 4) && all(k)); if (L.length > 1) return L; } return [];
      }
      function canEar(ln) { return pool(ln).length > 1; }
      function earLine(ln) {
        const g = k => (mean ? mean.of(k) : C.get(k).g), n = C.get(ln).seg.length, seen = [ln], far = k => !seen.some(y => (mean ? mean.same(k, y) : g(k) === g(y))); if (!g(ln)) return null;
        pool(ln).map(k => [Math.abs(C.get(k).seg.length - n) + Math.abs(C.at(k) - C.at(ln)) * .2 + rng() * 2, k]).sort((a, b) => a[0] - b[0]).slice(0, 12).forEach(([, k]) => { if (seen.length < 3 && far(k) && !either(ln, k)) seen.push(k); });
        if (seen.length < 3) return null; const opts = shuffle(seen); return { opts, right: opts.indexOf(ln) };
      }
      function earStep(s, id) {
        if (s.ln && !s.a && C.uses(s.ln).every(met)) { const op = earLine(s.ln); if (op) return mk(s, 'ear', Object.assign({ ids: C.uses(s.ln), main: id, show: s.ln, by: m.deaf ? 'read' : 'tap', skill: m.deaf ? 'read' : 'hear', rung: m.deaf ? 1 : 2, help: m.deaf ? 1 : 2, pic: false, cards: cardsOf(s.ln) }, op)); }
        const small = age() === 'small', slot = C.slots(id).length, lines = slot ? C.linesOf(id, (x, k) => x.uses.length === 1 && lineOk(k)) : [], show = lines.length ? any(lines) : slot ? C.get(id).ex || id : id;
        const op = options(id, small || st.bias < 0 || s.a > 1 ? 2 : 3, false, show); if (op.opts.length < 2) return null;
        const rung = m.deaf ? 1 : op.opts.length > 2 ? 2 : 1;
        return mk(s, 'ear', Object.assign({ ids: [id], main: id, show, by: m.deaf ? 'read' : 'tap', skill: m.deaf ? 'read' : 'hear', rung, help: rung > 1 ? 2 : 1, pic: small }, op));
      }
      function sayStep(s, id, ln) {
        const ids = ln ? C.uses(ln) : [id], show = ln || id, e = C.get(show);
        if (silent()) return tiles(s, ids, show, { main: id, speak: false });
        const loose = !ln && !solo(id), set = ln ? [] : C.set(id), n = st.c[id] ? st.c[id][1] : 3;
        // 答得顺（st.bias > 0）就少给一点提示；可是只在「认识」时跟着念过一次的（说过不到 2 次），第一次自己说不往上加：
        // 至少给首字母，不然第 1 节第一道说的题就是一排空线（真正的初学者多半说不出来，§4 要八九成说对）
        const fresh = ids.some(id => { const r = K.rec(id); return !r || r[6] < 2; });
        let help = s.h !== undefined ? s.h : clamp(Math.min(...ids.map(K.help)) + (fresh ? Math.min(0, st.bias) : st.bias), 0, 2); if (s.a) help = Math.max(0, help - 1); if (loose) help = 0;
        const cue = n < 2 ? 'mean' : e.pic ? 'pic' : !ln && replyNode(id) ? 'ask' : 'mean';
        return mk(s, 'say', { ids, main: id, show, by: 'voice', skill: 'say', help, rung: help + 1, cue, loose, needs: ln ? [] : needs(id), cards: cardsOf(show), draw: set.length ? K.draw(id, set, rng) : null });
      }
      function tiles(s, ids, show, x) {                                       // 拼词块；只有一块的改成在三句里挑
        const n = (C.get(show).seg || []).length, b = mk(s, 'build', Object.assign({ ids, show, by: 'tiles', skill: 'read', rung: 2, help: 2, aloud: !!m.self, needs: isItem(show) ? needs(show) : [], cards: cardsOf(show) }, x));
        if (n > 1) { b.mix = shuffle([...Array(n).keys()]); if (b.mix.every((v, i) => v === i)) b.mix.reverse(); if (!b.speak) b.secs = 9; return b; }
        const op = options(ids[0], 3, true); return op.opts.length < 2 ? null : Object.assign(b, op, { by: 'tap', secs: 6 });
      }
      function replyStep(s, x) {
        const r = mk(s, 'reply', Object.assign({ ids: [x.main], by: 'voice', skill: 'say', help: 2, text: !!m.deaf, cards: cardsOf(x.show) }, x));
        const n = x.talk && C.get(x.talk).nodes[x.node];
        return silent() ? Object.assign(r, options(x.main, 3, true, '', n ? n.take : []), { by: 'tiles', skill: 'read', rung: 2, aloud: !!m.self }) : r;
      }
      const MAKE = {
        goal: s => mk(s, 'goal', { talk: les().talk, short: st.job.part === 'a', nodes: Object.keys(C.get(les().talk).nodes) }),
        meet: s => (st.c[s.id] && st.c[s.id][0] ? null : mk(s, 'meet', { ids: [s.id], main: s.id, show: s.id, ex: C.slots(s.id).length ? C.get(s.id).ex || null : null, by: m.mute ? 'tap' : m.self ? 'self' : 'voice', listen: m.mute ? 2 : 1, text: !!m.deaf, skill: 'say', rung: 1, help: 0, needs: needs(s.id), set: C.set(s.id) })),
        ear: s => {
          if (s.id) return met(s.id) ? earStep(s, s.id) : null;
          const due = s.need ? [] : overdue(); if (due.length && !mine().some(lackM)) { const x = earStep(Object.assign({ ln: lineFor(due[0], ripe) }, s), due[0]); if (x) return x; }
          for (const id of rank(mine().filter(x => !s.need || lackM(x)), x => lackM(x) * 3 - st.c[x][0])) { const x = earStep(s, id); if (x) return x; }
          return null;
        },
        say: s => {
          if (s.ln) return C.uses(s.ln).every(met) ? sayStep(s, s.id, s.ln) : null;
          if (s.id) return !met(s.id) ? null : sayStep(s, s.id, solo(s.id) ? null : lineFor(s.id) || lineFor(s.id, null, true));
          // 这三个里还没说过的。太短的放进一句里说，等那一句的都见过了再出；实在没有句子，就只跟读
          const todo = rank(s.from.filter(id => met(id) && !st.said.includes(id)), id => (solo(id) ? 5 : 0) - st.c[id][1]);
          for (const id of todo) { if (solo(id)) return sayStep(s, id); const w = u => lackS(u) + ripe(u), ln = lineFor(id, w) || lineFor(id, w, true); if (ln) return sayStep(s, id, ln); }
          return todo.length && s.from.every(met) ? sayStep(s, todo[0]) : null;
        },
        fill: s => {                                                          // 开口最少、再碰到最少的那个，放进一句没听过的话
          const worth = u => Math.max(0, lack(u)) / 10 + ripe(u);
          if (!s.need && !mine().some(x => lackS(x) || lackM(x))) { const id = overdue()[0], ln = id && lineFor(id, ripe); if (id && (ln || solo(id))) return sayStep(s, id, ln); }
          for (const id of rank(mine().filter(x => !s.need || lackS(x)), lack)) { const ln = lineFor(id, worth) || (solo(id) ? null : lineFor(id, worth, true)); if (ln || solo(id)) return sayStep(s, id, ln); }
          return s.need ? null : MAKE.ear(s);
        },
        new: s => {                                                           // 没听过的整句：两句合起来补上缺得最多的；听过的往后放
          const ls = (les().lines || []).filter(k => lineOk(k) && C.uses(k).length > 1 && !st.lines.includes(k) && ['new', 'extra'].includes(C.get(k).role)); if (!ls.length) return null;
          const bonus = k => (C.get(k).role === 'new' ? 4 : 0) + (K.lineDay(k) < 0 ? 6 : 0);
          const gain = ks => { const all = flat(ks.map(C.uses)), n = u => all.filter(x => x === u).length; return uniq(all).reduce((z, u) => z + Math.min(n(u), lackS(u)) * 10 + Math.min(2 * n(u), lackM(u)) * 3, 0) + ks.reduce((z, k) => z + bonus(k), 0); };
          let sets = ls.map(k => [k]); if (!s.o && ls.length > 1) sets = flat(ls.map((a, i) => ls.slice(i + 1).map(b => [a, b])));
          const top = sets.map(ks => [gain(ks), ks]).sort((a, b) => b[0] - a[0])[0][1].sort((a, b) => gain([b]) - gain([a]))[0];
          return tiles(s, C.uses(top), top, silent() ? { speak: false } : { speak: true, asks: [{ by: 'tiles' }, { by: 'voice', help: 2, rung: 3 }] });
        },
        reply: s => {
          if (s.hear) { const ids = (C.get(s.hear).reply || []).filter(met); return ids.length ? replyStep(s, { main: ids[0], any: ids, hear: s.hear, show: ids[0], rung: 3, text: true }) : null; }
          const r = met(s.id) && (s.at || replyNode(s.id)); if (!r) return MAKE.say(s);
          const n = C.get(r[0]).nodes[r[1]]; return replyStep(s, { main: s.id, talk: r[0], node: r[1], show: n.you, rung: 4, heard: saysOf(n), upTo: st.job.lesson || null });
        },
        swap: s => (!s.lines.every(lineOk) ? null : mk(s, 'swap', { ids: uniq(flat(s.lines.map(C.uses))), main: C.uses(s.lines[0])[0], by: silent() ? 'tiles' : 'voice', aloud: !!m.self, skill: silent() ? 'read' : 'say', rung: 3, help: 2,
          asks: shuffle(s.lines).map((k, i) => ({ show: k, ids: C.uses(k), help: silent() ? 2 : i, rung: silent() ? 2 : i + 1, cards: cardsOf(k) })) })),
        look: s => {
          const l = C.get(s.id); if (![].concat(l.ex, l.ask).every(k => C.uses(k).every(met))) return null;
          const t = C.get(l.ask).t, opts = shuffle([t].concat(l.wrong || [])); return mk(s, 'look', { ids: C.uses(l.ask), look: s.id, show: l.ask, opts, right: opts.indexOf(t), fold: age() === 'kid' });
        },
        letters: s => {
          const ch = T().ch, all = C.letters(), now = all.filter(x => ch[x.id] && ch[x.id] < 3).slice(0, 2).concat(all.filter(x => !ch[x.id])).slice(0, 4); if (m.deaf || !now.length) return null;
          return mk(s, 'letters', { asks: now.map(x => ({ show: x.id, opts: shuffle([x.id].concat(shuffle(all.filter(y => y.id !== x.id && y.t !== x.t)).slice(0, 3).map(y => y.id))) })) });
        },
        pair: s => {
          const ear = T().ear, ps = mean ? C.pairs(mean.lang).slice().sort((x, y) => (ear[x.id] || [0])[0] - (ear[y.id] || [0])[0]) : []; if (m.deaf || !ps.length) return null;
          return mk(s, 'pair', { asks: [0, 1, 2, 3].map(i => ({ show: ps[i % ps.length].id, right: rng() < .5 ? 'a' : 'b' })) });
        },
        talk: s => {
          const t = C.get(s.t), nodes = nodesOf(s.t, s.short), ways = C.paths(s.t, nodes); if (!ways.length) return null;
          const way = any(ways), ids = uniq(flat(way.map(k => C.turnUses(s.t, k))));
          return mk(s, 'talk', { talk: s.t, who: t.who, nodes, short: !!s.short, way, ids, by: silent() ? 'tap' : 'voice', skill: silent() ? 'read' : 'say', rung: 4, help: 2, text: !!m.deaf, secs: SEC.turn * way.length, upTo: s.short ? st.job.lesson + 'a' : t.lesson });
        },
        end: s => mk(s, 'end', { sum: finish() }),
      };

      /* ---------- 下一题 ---------- */
      function twice(k) { return st.kinds.length > 1 && st.kinds.slice(-2).every(x => x === k); }        // 同一种已经连着两道了
      function emit(s, x) { st.cur = { spec: s, step: x }; save(); return x; }
      function step() {
        turnOver(); if (st.cur) return st.cur.step;
        if (sum) return null;
        if (asked) return asked;
        if (st.un >= 2 && !st.noisy && !silent()) { st.noisy = 1; return (asked = { kind: 'ask', ask: 'noisy' }); }
        for (let guard = 0; guard < 300 && st.q.length; guard++) {
          late();
          const h = st.q[0];
          if (h.k === '_a') { st.q.shift(); put(st.job.lesson, { a: day(), c: copy(st.c) }); continue; }
          if (h.k === 'end' && !st.back.length) { const x = MAKE.end(h); st.cur = { spec: h, step: x }; return x; }
          const gate = (h.k === 'talk' && !h.w) || h.k === 'end', x = (h.k !== 'goal' && comeback()) || (gate ? before(h) : ahead(h)) || (gate && st.q[0] === h && h.k !== 'end' ? take(0) : null);
          if (x) return x;
          if (gate || st.q[0] !== h) continue;
          const y = between(h.p); if (y) return y;                             // 连着三道一样的了：中间垫一题
          const z = MAKE[h.k](h); st.q.shift(); if (z) return emit(h, z);      // 实在没有别的可垫
        }
        return null;
      }
      function take(i) { const s = st.q[i], x = MAKE[s.k](s); if (!x || twice(x.kind)) { if (!x) st.q.splice(i, 1); return null; } st.q.splice(i, 1); return emit(s, x); }
      // 错过的隔两题再来
      function comeback() {
        for (let i = 0; i < st.back.length; i++) {
          const s = st.back[i]; if (s.at > st.n) continue;
          const x = MAKE[s.k](s); if (x && twice(x.kind)) continue;
          st.back.splice(i, 1); if (x) return emit(s, x); i--;
        }
        return null;
      }
      // 同一段里从前往后找第一道能出的。还等着「见」的先留着，出不了的去掉
      function ahead(h) {
        for (let i = 0; i < st.q.length;) {
          const s = st.q[i]; if (i && (s.p !== h.p || s.k === '_a')) break;
          const x = MAKE[s.k](s);
          if (x && !twice(x.kind)) { st.q.splice(i, 1); return emit(s, x); }
          const wait = [].concat(s.id || [], s.from || []).some(id => !met(id) && st.q.some(y => y.k === 'meet' && y.id === id));
          if (!x && !wait) { st.q.splice(i, 1); if (!i) return null; } else i++;
        }
        return null;
      }
      // 「说下来」以前：错的都回来过了、次数都够了才走
      function before(h) {
        if (st.late > 1) { st.back = []; return null; }
        if (st.back.length) {
          if (st.pad++ < 6) { const x = between('close'); if (x) return x; }
          st.back.forEach(b => { b.at = 0; }); const x = comeback() || (st.pad++ < 14 && between('close')); if (x) return x; st.back = [];
        }
        if (h.k !== 'talk' || st.job.kind !== 'lesson' || st.late || st.more >= 8) return null;
        for (const k of ['fill', 'ear']) {
          const s = { p: 'close', k, need: 1 }, x = MAKE[k](s); if (!x) continue;
          st.more++; return twice(x.kind) ? between('close') : emit(s, x);
        }
        return null;
      }
      // 中间垫一题：听懂一个（碰到最少的、还没在两天里证明过听得懂的）；前面就是听，换成说
      function between(p) {
        const k = twice('ear') ? 'say' : 'ear', w = p === 'warm' || p === 'back';
        const ids = uniq((w ? st.q.filter(s => s.w && s.id).map(s => s.id).concat((T().fresh || { ids: [] }).ids, K.due()) : mine()).concat(K.known())).filter(id => met(id) && isItem(id)).slice(0, 12);
        for (const id of rank(ids, x => lackM(x) + (K.rec(x)[5] === 1 && K.gap(x) ? 2 : 0))) {
          const s = { p, k, id, w: w ? 1 : 0 }, x = MAKE[k](s); if (x && !twice(x.kind)) return emit(s, x);
        }
        return null;
      }
      // 看着表。「说下来」永远不丢
      function late() {
        if (st.job.kind !== 'lesson' || !st.q.some(s => s.p === 'talk')) return;
        const [a, b] = LATE[st.job.part];
        if (st.secs >= a) { st.late = Math.max(st.late, 1); st.q = st.q.filter(s => !s.o); }
        if (st.secs >= b) { const see = new Set(st.q.filter(s => s.k === 'meet').map(s => s.id)); st.late = 2; st.back = []; st.q = st.q.filter(s => ['goal', 'meet', 'talk', 'end', '_a'].includes(s.k) || (s.k === 'ear' && see.has(s.id))); }
      }
      function setMode(x) {                                                   // 当场换：手上这一题换个样子重出
        Object.assign(m, x); if (!st.cur) return;
        const { spec: s, step: c } = st.cur; if (['goal', 'end'].includes(s.k)) return;
        const y = c.main && ['ear', 'say', 'fill'].includes(s.k) ? (c.kind === 'ear' ? earStep(s, c.main) : sayStep(s, c.main, C.type(c.show) === 'line' ? c.show : null)) : MAKE[s.k](s);
        st.cur = y ? { spec: s, step: y } : null; save();
      }

      /* ---------- 答完一题：记忆、次数、提示、要不要再来 ---------- */
      function done(x, res) {
        if (!st.cur || !x || x.no !== st.cur.step.no || x.kind !== st.cur.step.kind) return null;          // 按了两下、晚到的回话
        const { spec: s, step: c } = st.cur; res = res || {};
        if (c.kind === 'end') { st.cur = null; return { ok: true, back: false, up: [] }; }
        const where = s.w || st.job.kind === 'back' ? 'back' : 'lesson', drill = DRILL.includes(c.kind), up = [];
        const good = r => (r.ok !== undefined ? !!r.ok : r.band === 'clear' || r.band === 'near'), unheard = r => !good(r) && (r.band === 'no' || r.band === 'other');
        const note = rs => rs.forEach(r => { if (r.up && r.now === 'say' && !up.includes(r.id)) up.push(r.id); });
        const helpOf = (r, h) => Math.min(h, r.help === undefined ? 2 : r.help, r.band === 'near' ? 1 : 2);
        const told = (r, h) => h > 0 && r.help === 0;                         // 看了整句才说出来
        let bad = drill && !good(res);
        // 答了一句。出声的照提示记；点的、拼的只算会读；没听清、说了别的不是错，记忆不动
        const answer = (ids, r, skill, rung, help, voice, nums = numsIn(c.show)) => {
          const ok = good(r), say = skill === 'say';
          if (say && !voice) { skill = 'read'; rung = help = 2; }
          if (say && voice && told(r, help)) { K.line(ids, { skill, rung, ok: false, help, where, miss: r.miss, heard: r.heard }); K.line(ids, { skill, rung: 1, ok: true, help: 0, where, mini: true }); count(ids, 1, 1); bad = true; return; }
          if (!unheard(r)) note(K.line(ids, { skill, rung, ok, help: say && voice ? helpOf(r, help) : help, where, miss: r.miss, heard: r.heard }));
          if (ok && say && voice) members((nums || []).concat(r.got || []), helpOf(r, help), where).forEach(id => up.push(id));
          count(ids, 1, say && voice && !unheard(r) ? 1 : 0); if (!ok) bad = true;
        };
        // free：只听了有没有声音（模型还在下）、听听自己——不是打出来的分，和点的一样只算会读
        const aloud = r => c.by !== 'tap' && !silent() && !res.tapped && !r.tapped && !res.free && !r.free;
        if (res.skip) { K.owe(c.ids); count(c.ids, 1, 0); bad = false; }
        else if (c.kind === 'meet') {
          const id = c.main, v = c.by === 'voice' && res.ok !== false && !res.tapped, t = T();
          K.mark(id, v ? { skill: 'say', rung: 1, ok: true, help: 0, where } : { skill: 'read', rung: 0, ok: true, where }); count([id], 1, v ? 1 : 0);
          if (!t.fresh || t.fresh.d !== day()) t.fresh = { d: day(), ids: [] }; if (!t.fresh.ids.includes(id)) t.fresh.ids.push(id);
        } else if (c.kind === 'ear') answer(c.ids, res, c.skill, c.rung, c.help);
        else if (c.kind === 'say' && c.loose) { if (!unheard(res)) K.line(c.ids, { skill: 'say', rung: 1, ok: true, help: 0, where }); count(c.ids, 1, 1); bad = false; }
        else if (c.kind === 'say') answer(c.ids, res, 'say', c.rung, c.help, aloud(res));
        else if (c.kind === 'reply') {
          const ids = c.any && res.ids && res.ids.length ? res.ids : [c.main], v = aloud(res), h = helpOf(res, 2), ok = good(res);
          if (!v || told(res, 2)) answer(ids, res, 'say', 2, 2, v);
          else { if (!unheard(res)) note(ids.map(id => Object.assign({ id }, K.mark(id, { skill: 'say', rung: h < 2 ? h + 1 : c.rung, ok, help: h, where, heard: res.heard })))); if (ok) members(res.got || [], h, where).forEach(id => up.push(id)); count(ids, 1, unheard(res) ? 0 : 1); }
          if (ok && h === 2 && !c.text) (c.heard || []).filter(met).forEach(id => K.mark(id, { skill: 'hear', rung: 3, ok, where }));
        } else if (c.kind === 'swap') { bad = false; c.asks.forEach((a, i) => { const r = (res.asks || [])[i] || res; answer(a.ids, r, 'say', a.rung, a.help, aloud(r), numsIn(a.show)); }); }
        else if (c.kind === 'build') {
          const [a, b] = c.speak ? [(res.asks || [])[0] || res, (res.asks || [])[1] || res] : [res]; bad = false;
          answer(c.ids, a, 'read', 2, 2); if (b) answer(c.ids, b, 'say', 3, 2, !silent() && !res.tapped && !b.tapped && !res.free && !b.free);
        } else if (c.kind === 'look') count(c.ids, 1, 0);
        else if (c.kind === 'letters') { const ch = T().ch; (res.asks || []).forEach((r, i) => { const id = c.asks[i].show; ch[id] = good(r) ? Math.min(3, (ch[id] || 0) + 1) : 1; }); }
        else if (c.kind === 'pair') { const ear = T().ear; (res.asks || []).forEach((r, i) => { const id = c.asks[i].show, e = ear[id] || [0, 0]; ear[id] = [e[0] + 1, e[1] + (good(r) ? 1 : 0)]; }); }
        else if (c.kind === 'talk') talked(c, res, up);

        if (!st.job.probe && m.mute && c.skill === 'read' && ['build', 'reply', 'swap', 'talk'].includes(c.kind)) K.owe(c.ids);                   // 等你开口
        [c.show].concat((c.asks || []).map(a => a.show)).forEach(k => { if (k && C.type(k) === 'line') { K.heardLine(k); if (!st.lines.includes(k)) st.lines.push(k); } });
        if (c.main && (c.kind === 'say' || c.kind === 'build')) st.said = uniq(st.said.concat(c.main));
        const lost = res.tapped || unheard(res);
        if (drill && !res.skip) {                                             // 连错两次多给一格提示，连对两次少给一格
          st.all++; if (!bad) { st.right++; st.good++; st.bad = 0; } else if (!lost) { st.bad++; st.good = 0; }
          if (st.bad > 1) { st.bias = Math.max(-1, st.bias - 1); st.bad = 0; } if (st.good > 1) { st.bias = Math.min(1, st.bias + 1); st.good = 0; }
          if (c.by === 'voice' && !res.eng) st.un = lost ? st.un + 1 : 0;       // eng：手机的识别引擎出错换成点的，不算「没听清」（不问「这里吵吗」）
        }
        const a = (s.a || 0) + 1, back = bad && a < 3 && st.late < 2;
        if (back) {                                                           // 隔两题再来，最多两次；还是说不出来的，最后一次换成听
          const id = c.kind === 'swap' || c.kind === 'build' ? (res.miss || []).find(y => c.ids.includes(y)) || rank(c.ids, y => -K.help(y))[0] : c.main;
          st.back.push({ p: s.p === 'talk' ? 'close' : s.p, k: c.kind === 'ear' || a === 2 ? 'ear' : 'say', id, ln: a === 1 && c.kind === 'say' && C.type(c.show) === 'line' ? c.show : undefined, a, w: s.w, at: st.n + 3 });
        }
        up.forEach(id => { if (!st.up.includes(id)) st.up.push(id); });
        const secs = res.secs === undefined ? c.secs : Math.min(180, res.secs) + (res.wait || 0), g = T().log = T().log || {};
        st.secs += secs; g.steps = (g.steps || []).concat([[c.kind, Math.round(secs), Math.round((res.wait || 0) * 10) / 10]]).slice(-200);       // 每一步用了几秒、等识别几秒：只在手机上
        st.n++; st.kinds = st.kinds.concat(c.kind).slice(-2); st.last = st.last.concat([c.ids]).slice(-3); st.cur = null; save();
        return { ok: !bad, back, up };
      }
      function talked(c, res, up) {
        const t = C.get(c.talk), tap = c.by === 'tap' || !!res.tapped;
        const ts = (res.turns || c.way.map(node => ({ node }))).map(x => Object.assign({ ok: res.ok !== false, alone: !tap && res.ok !== false, by: tap ? 'tap' : 'voice', ids: x.node ? C.turnUses(c.talk, x.node) : [], heard: x.node && t.nodes[x.node] ? saysOf(t.nodes[x.node]) : [] }, x));
        const right = x => x.ok !== false && !x.let;
        if (!st.job.probe) ts.forEach(x => { if (x.let) return; turn(x, 'talk').forEach(id => up.push(id)); count(x.ids, 1, x.by === 'tap' ? 0 : 1); });
        const z = String(t.lesson).split('.')[0], key = t.kind === 'island' || t.kind === 'again' ? big(z) : t.lesson, ok = ts.filter(x => right(x) && x.alone).length, taps = ts.some(x => x.by === 'tap');
        const spoken = ts.filter(x => right(x) && x.by === 'voice').length;
        const pass = ts.length > 0 && (taps ? ts.filter(right).length : ok) >= ts.length * .7;
        const miss = pass ? [] : uniq(flat(ts.filter(x => !right(x) || (!taps && !x.alone)).map(x => (x.ids.length || !x.node ? x.ids : C.turnUses(c.talk, x.node))))).filter(isItem).slice(0, 3);
        if (!s0().w) st.talk = { pass, n: ts.length, alone: ok, spoken, tap: taps, miss };
        if (st.job.probe) return;
        if (!c.short) proof(key, ts);
        if (t.kind === 'island') { if (pass) { const e = put(key, { p: day(), tap: taps ? 1 : 0 }); delete e.f; delete e.miss; } else if (!bigOk(z)) put(key, { f: day(), miss }); }
        if (t.kind === 'again') put(key, { g: day() });                        // 盖章：隔了天再说一次
      }
      function s0() { return st.cur.spec; }
      // 收尾那一页给出来以前就记好：这时候关掉 App 也算上完
      function finish() {
        const t = T(), j = st.job, d = day(), l = les();
        if (l) {
          const e = put(l.id, j.part === 'a' ? { a: d, c: copy(st.c) } : { a: (dn(l.id) || {}).a || d, b: d }), g = t.log = t.log || {}; if (e.b != null) delete e.c;
          g.runs = (g.runs || []).concat({ l: l.id, p: j.part, d, s: Math.round(st.secs) }).slice(-12); delete t.hook; delete t.hookAt;
        }
        letGo(); if (j.kind === 'back') { endBack(); if (j.days) t.backOn = d; }
        if (!j.probe && ['lesson', 'island', 'again'].includes(j.kind)) t.did = d;
        if (j.kind === 'use') used(j.lesson);
        st.q = [];
        sum = { kind: j.kind, lesson: j.lesson || null, part: j.part || null, new: l ? l.items.filter((id, i) => (j.part === 'all' ? true : j.part === 'a' ? i < 3 : i > 2)) : [], up: st.up.slice(), right: st.right, n: st.all, secs: Math.round(st.secs), talk: st.talk || null, stamp: j.stamp, counts: copy(st.c) };
        return sum;
      }
      return entry({ next: step, done, sum: () => sum, info: () => st, noisy: yes => { asked = null; if (yes) setMode({ mute: true }); }, mode: setMode,
        left: () => st.q.filter(s => s.k !== '_a' && s.k !== 'end').length + st.back.length + (st.cur ? 1 : 0) });
    }

    /* ==================== 全答对是什么样（目录、测试用；记忆不动） ==================== */
    function steps(job, mode) {
      const R = create(Object.assign({}, o, { know: K.fork() })).run(job, mode), out = [];
      for (let s = R.next(), i = 0; s && i < 400; s = R.next(), i++) { if (s.kind === 'ask') { R.noisy(false); continue; } out.push(s); R.done(s, { ok: true }); }
      return out;
    }
    const fix = ids => ({ kind: 'fix', ids: ids.filter(met).slice(0, 3), min: 2, also: [] });

    return entry({ today, next, run, steps, fix, used, notToday, skipBack, claim, minutes, stats, owes });
  }
  return { create, SEC, LATE, FULL, HALF };
});
