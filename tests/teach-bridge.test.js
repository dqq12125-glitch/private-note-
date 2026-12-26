// 新教学和大世界、对战怎么接（tools/teach/TEACH.md §11、§13；teach/bridge.js）：node tests/teach-bridge.test.js  [--node 只跑 A] [--only=free,battle,leader,probe,gate] [--gpu]
//   A 不开浏览器：换掉的每个函数（bridge.js 的 NAMES）——形状、什么时候给 null、没准备好时交回老的；E.teach 那几样（岛主、第一场、台词谁大、神兽、力量）
//   B 浏览器（?teach=1、新画风、window.__echoLive = true）：在大地图上原地打一场——小招（一个词）、中招（教过的句子）、大招（对方问你答）、
//     防守（听一听、点出意思），出的都是教过的、意思是自己的语言；岛主先说还差哪一节（「去上课」真的打开那一节），上完了接受挑战；
//     还没有内容的岛：岛主问 10 句、对 7 句当场开打；家长的「今天先上一节再冒险」
//   截图 tests/screenshots/teach-bridge/（竖屏、横屏），b1-… 起名；同时抄一份到系统的临时文件夹（开头打印在哪）
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = n => !ONLY.length || ONLY.includes(n);
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 700))); if (!c) fails++; return c; };
const CJK = /[\u3400-\u9fff]/;

// ---------- A 不开浏览器 ----------
const Course = require('../teach/course.js'), Know = require('../teach/know.js'), Mean = require('../teach/mean.js'), BR = require('../teach/bridge.js');
require('../teach/data/en.js'); require('../teach/data/mean-en-zh.js');
const C = Course.get('en'), W = Mean.create({ course: C, lang: 'zh' });
const rngOf = seed => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
// 一份存档 + 一套假的 E；lessons：上过几节（整节），rich：多记几次让提示撤掉，empty：把第几座岛的课拿掉（装成「还没有内容的岛」）
// 13 座岛会一座座写满，所以「空岛」在这里自己造，不指望哪一座正好还空着
const without = z => Object.assign(Object.create(C), { unit: i => (i === z ? null : C.unit(i)) });
function make(o) {
  o = o || {};
  const S = { teach: { v: 1, who: o.who || 'adult', own: { name: 'Leo', COUNTRY: Object.keys(C.data.own.country)[0] }, done: {} }, settings: Object.assign({}, o.settings) };
  let t = 1e12;
  const K = Know.create(() => S.teach, { now: () => t });
  (o.lessons ? C.lessons.slice(0, o.lessons) : []).forEach((l, i) => {
    S.teach.done[l.id] = { a: 1, b: 1 };
    l.items.forEach(id => { for (let k = 0; k < (i === 0 && o.rich ? 3 : 1); k++) K.mark(id, { skill: 'say', rung: 3, ok: true, help: i === 0 && o.rich ? 2 : 1, where: 'lesson' }); });
  });
  const L = {}, calls = [], said = [];
  const old = {}; BR.NAMES.forEach(n => { old[n] = (...a) => { calls.push(n); return n === 'revPick' || n === 'src' ? { old: n } : n === 'meanOf' || n === 'meanText' ? 'OLD' : undefined; }; });
  old.bestScore = (target, alts) => ({ score: (alts || []).includes(target) ? 100 : 20, heard: (alts || [])[0] || '', marks: [] });
  const E = Object.assign({ S, RT: { scr: o.scr || 'world' }, save() { E.saved = (E.saved || 0) + 1; }, dayLog: () => L, kidMode: () => o.who === 'kid', toast: x => { E.toasted = x; } }, old);
  const went = [];
  const B = BR.create({ E, old, course: () => (o.noCourse ? null : o.empty == null ? C : without(o.empty)), know: () => K, mean: () => W, own: () => S.teach.own, teach: () => S.teach, rng: rngOf(o.seed || 7),
    go: l => went.push(l), say: (x, q) => { said.push(x); return Promise.resolve(true); }, contentAdd: () => {}, t: (k, v) => k + (v ? JSON.stringify(v) : '') });
  return { S, K, E, B, f: B.fns, api: B.api, L, calls, said, went, setT: x => { t = x; } };
}
const sub = (a, set) => a.every(x => set.has(x));

if (want('node') || !ONLY.length) {
  console.log('—— A 不开浏览器 ——');
  // 换掉的正好是 §11 表里那些
  const X = make({ lessons: 2 });
  const legacy = make({ lessons: 65 }); legacy.S.teach.own.N = 'n.72';
  ok(!/seventy/.test(legacy.B.T.fill('en.its_n_oclock').t), '老档里的年龄不能填到对战报时题');
  ok(BR.NAMES.length === 33 && BR.NAMES.every(n => typeof X.f[n] === 'function'), '换掉的 33 个函数都在（§11 的表）', BR.NAMES.filter(n => typeof X.f[n] !== 'function'));
  {
    const E = { S: { teach: {} }, RT: {}, keep: () => 1 }; BR.NAMES.forEach(n => { E[n] = () => 'old:' + n; });
    global.window = { EchoTeach: { course: C, know: X.K, mean: W, own: X.S.teach.own, t: k => k } };
    const BR2 = (() => { delete require.cache[require.resolve('../teach/bridge.js')]; return require('../teach/bridge.js'); })();
    const api = BR2.install(E); delete global.window;
    ok(BR.NAMES.every(n => E[n] !== undefined && String(E[n]).indexOf('old:') < 0) && E.keep() === 1, 'install：只换 NAMES 里的，别的不动');
    ok(api && ['gymNeed', 'canFight', 'lineMode', 'probe', 'probeEnd', 'legend', 'power', 'go', 'objective', 'refuse', 'legendTask', 'goText'].every(k => typeof api[k] === 'function') && api.old && api.old.revPick() === 'old:revPick', 'install 返回 E.teach（带着换掉以前的那份 old）');
  }
  // 没准备好（课程还没读出来）：交回老的
  {
    const N = make({ noCourse: true });
    ok(N.f.revPick('word', 0, new Set(), {}).old === 'revPick' && N.f.src(0).old === 'src' && N.f.meanOf(['x']) === 'OLD' && N.f.meanText('x') === 'OLD', '课程没读出来：revPick / src / meanOf / meanText 交回老的');
    N.f.revRight({ w: 0, i: 0 }); N.f.revWrong({ w: 0, i: 0 }); N.f.revLater({ w: 0, i: 0 });
    ok(['revRight', 'revWrong', 'revLater'].every(n => N.calls.includes(n)), '课程没读出来：revRight / revWrong / revLater 也交回老的', N.calls);
    ok(N.f.learnLine('Hello!', 0, 'sent', 'k') === null && N.api.gymNeed(0).ok === true && N.api.canFight() === false, '课程没读出来：learnLine 给 null、岛主不挡、还不遇怪');
  }
  // revPick：形状
  const taught = new Set(X.B.T.taught());
  for (const kind of ['word', 'sent', 'dlg']) {
    const r = X.f.revPick(kind, 0, new Set(), {});
    const it = r && r.it, q = r && r.q;
    ok(r && q && Array.isArray(q.te) && q.te.length && q.kind === kind && q.skill === 'say' && [0, 1, 2].includes(q.help) && typeof it[0] === 'string' && it[0] && r.d && Array.isArray(r.d.words),
      'revPick(' + kind + ')：{ q: { te, kind, skill, help }, it, d }', r && { q, it });
    ok(r && sub(q.te, taught), 'revPick(' + kind + ')：出的都是教过的', q && q.te);
    if (kind === 'dlg') ok(typeof it[1] === 'string' && Array.isArray(it[2]) && it[2].length === 2 && it[2].every(w => typeof w === 'string' && w !== it[1] && it[0].indexOf(w) < 0), '大招：问的话、答的话、两个错的（不是问的那句里的）', it);
    if (kind !== 'dlg') ok(it[3] && typeof it[3].m === 'string' && CJK.test(it[3].m), kind + '：带着自己语言的意思', it[3]);
  }
  ok(X.f.revPick('word', 0, new Set(), { def: true }).q.skill === 'hear' && X.f.revPick('sent', 0, new Set(), { soft: true }).q.skill === 'hear', '防守、soft：按「听懂」记');
  {
    const used = new Set(), a = X.f.revPick('sent', 0, used, {}), b = X.f.revPick('sent', 0, used, {});
    ok(a.it[0] !== b.it[0] && [...used].length === 2, '同一场里不重复（used 记下）', [a.it[0], b.it[0]]);
  }
  {
    const Z = make({});
    ok(Z.f.revPick('word', 0, new Set(), { def: true }) === null && Z.f.revPick('sent', 0, new Set(), { soft: true }) !== null, '一个都没教过：防守给 null；别的不给 null（求助的话顶上）');
    ok(Z.f.revPick('dlg', 0, new Set(), {}) !== null && Z.f.revPick('word', 0, new Set(), {}) !== null, '一个都没教过：大招、小招照样有题（不出 null）');
  }
  // 六成该复习 / 三成最近两节 / 一成熟的：交给记忆的 pick，带着这个比例
  {
    const Y = make({ lessons: 3 }); let seen = null; const kp = Y.K.pick; Y.K.pick = q => { seen = q; return kp(q); };
    Y.f.revPick('sent', 0, new Set(), {});
    ok(seen && JSON.stringify(seen.mix) === '[0.6,0.3,0.1]' && seen.want === 'say' && seen.recent.length > 0 && sub(seen.pool, new Set(Y.B.T.taught())), '出题比例：六成该复习的、三成最近两节、一成熟的（pool 只有教过的）', seen && { mix: seen.mix, want: seen.want, recent: seen.recent.length });
    ok(JSON.stringify(BR.MIX) === '[0.6,0.3,0.1]' && JSON.stringify(BR.POWER) === '[1,1.25,1.5]', 'MIX、POWER 照 §11');
  }
  // src / idsOf
  {
    const s = X.f.src(0), d = s.d, mOf = it => (it[3] && it[3].m) || it[0];
    ok(/^te:\d+$/.test(s.w) && d.words.length >= 3 && d.sents.length >= 4 && d.dlgs.length >= 1, 'src(z)：{ w: "te:n", d: { words ≥ 3, sents ≥ 4, dlgs ≥ 1 } }', { w: s.w, n: [d.words.length, d.sents.length, d.dlgs.length] });
    ok(new Set(d.words.map(mOf)).size === d.words.length && new Set(d.sents.map(mOf)).size === d.sents.length, 'src：一包里意思都不一样（干扰项不撞意思）');
    ok(JSON.stringify(X.B.T.idsOf({ kind: 'sent', w: s.w, i: 0 })) === JSON.stringify(d.sents[0][3].uses), 'idsOf：老的 { w: "te:n", i } 找得回用到的回声');
    for (let i = 0; i < 22; i++) X.f.src(0);
    ok(X.B.T.idsOf({ kind: 'sent', w: s.w, i: 0 }).length === 0, '只记最近 20 包，早的找不到就不记（不出错）');
  }
  // 岛民只用教过的（§0.6，2026-12-18 复查）：教过的不够数时那一包拿没教过的凑，凑的标 pad——
  // asks() 只给教过的下标（村民问的、说的、钓鱼问的都从这里挑），凑数的答对了也不记进记忆
  for (const lang of ['en', 'es', 'ja', 'zh']) {
    require('../teach/data/' + lang + '.js');
    const ml = lang === 'zh' ? 'en' : 'zh'; require('../teach/data/mean-' + lang + '-' + ml + '.js');
    const CC = Course.get(lang), WW = Mean.create({ course: CC, lang: ml });
    for (const nl of [1, 2]) {
      const S = { teach: { v: 1, who: 'adult', own: { name: 'Leo' }, done: {} }, settings: {} };
      const K = Know.create(() => S.teach, { now: () => 1e12 });
      CC.lessons.slice(0, nl).forEach(l => { S.teach.done[l.id] = { a: 1, b: 1 }; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); });
      const E = { S, RT: { scr: 'world' }, save() {}, dayLog: () => ({}), kidMode: () => false };
      const B = BR.create({ E, old: {}, course: () => CC, know: () => K, mean: () => WW, own: () => S.teach.own, teach: () => S.teach, rng: rngOf(3), say: () => Promise.resolve(), contentAdd: () => {}, t: k => k });
      const tset = new Set(B.T.taught()), n0 = tset.size, s = B.fns.src(0), d = s.d;
      const usesOf = it => (it[3].uses || [it[3].te]), isT = it => usesOf(it).every(u => tset.has(u));
      const lists = { words: d.words, sents: d.sents, dlgs: d.dlgs }, bad = [], padOk = [];
      Object.keys(lists).forEach(k => { const L = lists[k], ak = B.api.asks(L); ak.forEach(i => { if (!isT(L[i])) bad.push(k + ':' + L[i][0]); }); L.forEach((it, i) => { if (!isT(it) && !(it[3] && it[3].pad)) padOk.push(k + ':' + it[0]); }); });
      const tag = lang + ' 上了 ' + nl + ' 节：';
      ok(!bad.length && !padOk.length && B.api.asks(d.sents).length > 0 && B.api.asks(d.words).length > 0, tag + '村民能问、能说的都是教过的；没教过的只凑数（标了 pad）', { bad, padOk });
      // 凑数的那一个答对了：不算教过
      const pi = d.sents.findIndex(it => it[3] && it[3].pad), wi = d.words.findIndex(it => it[3] && it[3].pad);
      if (pi >= 0) B.fns.revRight({ kind: 'sent', w: s.w, i: pi });
      if (wi >= 0) B.fns.revRight({ kind: 'word', w: s.w, i: wi, skill: 'hear' });
      ok(B.T.taught().length === n0, tag + '凑数的答对了也不记进记忆（教过的还是 ' + n0 + ' 个）', { before: n0, after: B.T.taught().length, pi, wi });
    }
  }
  // 一句话用它自己的意思（2026-12-22 模拟器上看到：「What's your name?」下面写着「我叫 Ana。」，改成听的那一题里真的意思根本不在选项里）——
  // 出题以后又拼了一包，那一包里有岛民拿这句来问的对话；后登记的不许把先登记的盖掉
  {
    const src = fs.readFileSync(path.join(ROOT, 'monsters.js'), 'utf8').replace(/\r/g, ''), cut = n => { const a = src.indexOf('  function ' + n + '('), b = src.indexOf('\n  }\n', a); return src.slice(a, b + 4); };
    const real = (E, pickQ) => new Function('E', 'shuffle', 'pickQ', 'SOFT', 'listenOpts', cut('meanOpts') + cut('langDef') + 'return { meanOpts, langDef };')(E, a => a.slice().reverse(), pickQ, {}, () => { throw new Error('意思凑不够三个'); });
    const key = Mean.key;
    const world = (lang, ml, nl, seed, name) => {
      require('../teach/data/' + lang + '.js'); require('../teach/data/mean-' + lang + '-' + ml + '.js'); require('../teach/data/mean-' + lang + '-en.js');
      const CC = Course.get(lang), WW = Mean.create({ course: CC, lang: ml }), S = { teach: { v: 1, who: 'adult', own: name ? { name } : {}, done: {} }, settings: {} };
      const K = Know.create(() => S.teach, { now: () => 1e12, uses: id => CC.uses(id) });
      CC.lessons.slice(0, nl).forEach(l => { S.teach.done[l.id] = { a: 1, b: 1 }; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); });
      if (nl >= CC.lessons.length) CC.lessons.forEach(l => { S.teach.done[l.id.split('.')[0] + '.big'] = { p: 1 }; });   // 全上完的人，几座岛的大聊天也聊过了（2026-12-22 起没聊过的大聊天不拿来问）
      const said = [], old = { bestScore: (t, alts) => ({ score: alts.includes(t) ? 100 : 20, heard: alts[0], marks: [] }) };
      const E = { S, RT: { scr: 'battle' }, save() {}, dayLog: () => ({}), kidMode: () => false, contentAdd: a => { E.reg = (E.reg || []).concat(a); } };
      const B = BR.create({ E, old, course: () => CC, know: () => K, mean: () => WW, own: () => S.teach.own, teach: () => S.teach, rng: rngOf(seed), say: x => { said.push(x); return Promise.resolve(true); }, contentAdd: () => {}, t: k => k });
      Object.assign(E, B.fns);
      return { CC, WW, S, K, E, B, f: B.fns, said, taught: new Set(B.T.taught()) };
    };
    // 课里那些「问的那句本身就是教过的回声」：[问的字, 回声, 拿来答的回声]
    const echoQs = CC => { const by = {}, out = {}; CC.order.forEach(id => { by[CC.get(id).t] = id; }); CC.order.forEach(id => CC.replies(id).forEach(([t, k]) => CC.data.talks[t].nodes[k].say.forEach(s => { if (by[s.t] && by[s.t] !== id) out[s.t] = [s.t, by[s.t], id]; }))); return Object.values(out); };
    // 1 照着模拟器上那样：英语课、中文界面、第一场
    {
      const Q = "What's your name?", id = 'en.whats_name', yes = '你叫什么名字？', bad = []; let w = null, n = 0;
      for (let seed = 1; seed <= 12; seed++) {   // 换 12 个随机数：抽到这一句，那一包随后就拼好了（和真的对战一样，中间不另外叫什么）
        w = world('en', 'zh', 1, seed, 'Ana'); let r = null;
        for (let i = 0; i < 60 && !(r && r.it[0] === Q); i++) r = w.f.revPick(i % 2 ? 'sent' : 'word', 0, new Set(), {});
        if (!r || r.it[0] !== Q) continue; n++;
        const m = w.f.meanText(Q), o = real(w.E).meanOpts({ kind: r.q.kind, d: r.d, target: Q, mean: m }), te = w.B.T.idsOf({ en: Q });
        if (m !== yes) bad.push({ 意思: m });
        if (o.filter(x => x.c).length !== 1 || o.find(x => x.c).t !== yes || o.filter(x => x.t === yes).length !== 1) bad.push({ 选项: o.map(x => (x.c ? '对 ' : '') + x.t) });
        if (te.join() !== id) bad.push({ 记在: te });
      }
      ok(n >= 6 && !bad.length, '第一场「' + Q + '」（' + n + ' 次）：意思是它自己的；改成听时真的意思在里面、只有一个；记在它自己的回声上', bad);
      w.f.say(Q); ok(w.said[0] === id, '念的是问句自己的录音', w.said);
      const alt = (w.CC.get(id).ok || [])[0]; ok(!alt || w.f.bestScore(Q, [alt]).score === 100, '打分认的是问句自己的几种说法', { alt, s: alt && w.f.bestScore(Q, [alt]) });
      const ans = w.f.bestScore(Q, (w.CC.get('en.im_x').ok || []).map(x => x.replace('{NAME}', 'Ana')).slice(0, 1)); ok(ans.score < 55, '说成回答的不算说对问句', ans);
    }
    // 2 四门课：每个教过的回声、每段「问 → 答」；先登记谁都一样
    for (const lang of ['en', 'es', 'ja', 'zh']) {
      const ml = lang === 'zh' ? 'en' : 'zh', w = world(lang, ml, 99, 11, 'Ana'), CC = w.CC, bad = [], T = w.B.T;
      let qs = echoQs(CC); const n = CC.order.length, got = new Set();   // got：真的会问到的（离了那段对话听不懂的不问：「And you?」）
      for (const back of [false, true]) {
        const L = back ? CC.order.slice().reverse() : CC.order;
        L.forEach(id => { for (let h = 0; h < Math.max(1, CC.replies(id).length); h++) { const it = T.dlgIt && T.dlgIt(id, CC.order, h); if (it) got.add(it[0]); } });
        qs = qs.filter(x => got.has(x[0]));
        qs.forEach(([t, id]) => { if (w.f.meanText(t) !== w.WW.show(id, w.S.teach.own) || T.idsOf({ en: t }).join() !== id) bad.push([back, t, w.f.meanText(t), T.idsOf({ en: t })]); w.said.length = 0; w.f.say(t); if (w.said[0] !== id) bad.push(['念', t, w.said[0]]); });
      }
      ok(T.dlgIt && qs.length > 0 && !bad.length, lang + '：' + qs.length + ' 句问话本身是教过的回声，意思、记分、念都是它自己（' + n + ' 个回声的对话都登记过，正着倒着都一样）', bad);
      // 问的不是回声：意思是对话里那一句的；念的是它，不是回答；空格填好
      const wrong = []; let c = 0;
      CC.order.forEach(id => CC.replies(id).forEach((x, h) => {
        const it = T.dlgIt && T.dlgIt(id, CC.order, h); if (!it) return; c++;
        // 离了前情不能单独问的那几处不出，第 h 个不一定是第 h 处：按问的字找回是哪一处
        const nodeOf = y => CC.data.talks[y[0]].nodes[y[1]]; x = CC.replies(id).find(y => nodeOf(y).say.some(s => s.t.replace(/\{NAME\}/g, 'Ana') === it[0])) || x;
        const nd = nodeOf(x), ks = nd.say.map(s => key(String(w.WW.of(x[0] + '.' + s.id)).replace(/\{NAME\}/g, 'Ana')));
        const q = it[0], echo = qs.some(e => e[0] === q);
        if (/\{/.test(q + it[3].m) || (!/___/.test(w.WW.of(x[0] + '.' + nd.say[0].id)) && !/\{(?!NAME)/.test(nd.say[0].t) && !ks.includes(key(it[3].m)))) wrong.push([q, it[3].m]);
        if (key(w.f.meanText(q)) === key(it[3].am) && key(it[3].m) !== key(it[3].am)) wrong.push(['意思是回答的', q]);
        w.said.length = 0; w.f.say(q); const s = w.said[0], sid = typeof s === 'string' ? CC.get(s).t : s && s.t; const self = CC.get(nd.you).t === q;   // 「早上好！」答「早上好！」：问的答的是同一个回声
        if (!s || (typeof s === 'string' ? s === nd.you && !self : sid !== q)) wrong.push(['念成了回答', q, s]);
        if (!echo && !self && T.idsOf({ en: q }).includes(id) && !nd.say.some(z => (z.p || []).length === 1)) wrong.push(['记到回答上', q]);
        if (it[3].uses.some(u => CC.type(u) !== 'item')) wrong.push(['uses 不是回声', it[3].uses]);
        if (it[2].some(o => key(o) === key(it[1]))) wrong.push(['错的选项就是对的', it]);
      }));
      ok(c > 20 && !wrong.length, lang + '：' + c + ' 段「问 → 答」，问句有自己的意思和声音，空格都填好', wrong.slice(0, 6));
    }
    // 3 四门课、上过 1 / 2 / 6 节：小招、中招改成听，防守：真的意思正好一个，别的都不是对的意思
    for (const lang of ['en', 'es', 'ja', 'zh']) {
      const ml = lang === 'zh' ? 'en' : 'zh', bad = []; let c = 0;
      for (const nl of [1, 2, 6]) for (let seed = 1; seed <= 4; seed++) {
        const w = world(lang, ml, nl, seed * 97, seed % 2 ? 'Ana' : ''), all = [], fns = real(w.E, kind => all[kind === 'word' ? 0 : 1]);
        ['word', 'sent'].forEach(k => all.push(w.f.revPick(k, 0, new Set(), { soft: true }))); w.f.src(0); w.f.revPick('dlg', 0, new Set(), {});
        all.forEach((r, i) => {
          c++; const own = r.it[3].m, mt = w.f.meanText(r.it[0]), o = fns.meanOpts({ kind: i ? 'sent' : 'word', d: r.d, target: r.it[0], mean: own }), d = fns.langDef(i ? 1 : 0, r);
          if (key(mt) !== key(own)) bad.push([nl, r.it[0], mt, own]);
          [o, d.opts].forEach(L => { if (L.length < 3 || L.filter(x => key(x.t) === key(own)).length !== 1 || L.filter(x => x.c).length !== 1 || L.find(x => x.c).t !== own || new Set(L.map(x => key(x.t))).size !== L.length) bad.push([nl, r.it[0], L]); });
        });
      }
      ok(!bad.length, lang + '：' + c + ' 道题改成听、防守，真的意思都正好一个，没有第二个也对的', bad.slice(0, 4));
    }
    // 4 单独拿出来问，对的只有一个：该答「再说一遍」「不知道」的（「你叫……」）不问；别处要另一个答法的不问（「どこから来ましたか？」问朋友那一处）；巴西人不问「是巴西人吗」答「不是」
    for (const lang of ['en', 'es', 'ja', 'zh']) {
      const w = world(lang, lang === 'zh' ? 'en' : 'zh', 99, 5, 'Ana'), CC = w.CC, T = w.B.T, bad = [], home = { en: 'country.canada', es: 'country.mexico', ja: 'country.brazil', zh: 'country.netherlands' }[lang], text = CC.data.own.country[home].t; let c = 0, no = 0;
      w.S.teach.own.COUNTRY = home; const L = CC.order;
      L.forEach(id => { for (let h = 0; h < Math.max(4, CC.replies(id).length); h++) { const it = T.dlgIt(id, L, h); if (!it) return; c++; const cs = it[3].uses.map(u => CC.get(u).c); if (cs.some(x => /^fix\.|dontknow/.test(x))) bad.push(it.slice(0, 2)); if (cs.includes('say.no')) { no++; if (it[0].includes(text)) bad.push(it.slice(0, 2)); } } });
      if (lang === 'ja') { const it = T.dlgIt('ja.tomodachi_wa_x', L, 0); if (it && it[0] === 'どこから来ましたか？') bad.push(it.slice(0, 2)); ok(T.dlgIt('ja.x_desu', L, 0)[3].m === '你叫什么名字？', 'ja：「お名前は？」答的是名字'); }
      ok(c > 20 && (no > 0 || lang === 'en') && !bad.length, lang + '：' + c + ' 段都能单独问，没有「再说一遍」「不知道」当答案的，也不对着' + home + '的人答「不是」', bad.slice(0, 5));
    }
    // 5 一样的字一直是一个意思（西语 hijo：孩子 / 儿子）；打分的别的说法不拿第一个空格的词凑第二个
    {
      const w = world('es', 'zh', 99, 9, 'Ana'), by = {}; ['es.no_tengo_x', 'es.tengo_x', 'es.es_mi_x'].forEach(id => { for (let i = 0; i < 200; i++) { const f = w.B.T.fill(id); (by[f.t] = by[f.t] || new Set()).add(f.m); } });
      const two = Object.keys(by).filter(t => by[t].size > 1); ok(!two.length && [...by['No tengo hijos.']].join() === '我没有孩子。', 'es：「No tengo hijos.」一直是「我没有孩子。」，没有一句话两个意思', two.map(t => [t, [...by[t]]]));
      const J = world('ja', 'zh', 11, 9, 'Ana'); let hit = null;
      for (let i = 0; i < 200 && !hit; i++) { const x = J.B.api.probe(9, { tap: true }).find(y => y.id === 'ja.x_ga_imasu'); hit = x && x.target; }
      const kin = String(hit).replace('がいます。', ''); ok(hit && J.f.bestScore(hit, [kin + 'と' + kin + 'がいます。']).score < 55, 'ja：「' + hit + '」不认「' + kin + 'と' + kin + 'がいます。」');
    }
    ok(/t\.mean = E\.teach && t\.it \? E\.meanOf\(t\.it\) : E\.meanText\(t\.target\)/.test(src), 'monsters.js：咒语下面的意思跟着这一题走（字一样、意思不一样的也不会拿错）');
  }
  // 记分：revRight / revWrong / revMiss / addWrong / revLater
  {
    const Y = make({ lessons: 2, scr: 'battle' }), id = C.lessons[0].items[0], r0 = JSON.stringify(Y.K.rec(id));
    Y.f.revRight({ te: [id], kind: 'word', skill: 'say', help: 2 }); const r1 = JSON.stringify(Y.K.rec(id));
    Y.f.revWrong({ te: [id], kind: 'word', skill: 'say', help: 2 }); const r2 = JSON.stringify(Y.K.rec(id));
    Y.f.revMiss({ te: [id] }); Y.f.addWrong({ te: [id] });
    ok(r0 !== r1 && r1 !== r2 && Y.E.saved >= 4, 'revRight / revWrong / revMiss / addWrong：记进记忆、存档', { r0, r1, r2 });
    Y.f.revLater({ te: [id] }); ok(Y.K.owed().includes(id), 'revLater：欠着（明天的复习里有），不算错');
    const n = Y.E.saved; Y.f.revRight({ kind: 'word', w: 3, i: 9 }); Y.f.revWrong(null); Y.f.revRight({ en: 'zzz not a line' });
    ok(Y.E.saved === n, '认不出来的题（老的 w/i、null、没教过的句子）：不记、不出错');
  }
  // 学过几次、提示、听音选
  {
    const R = make({ lessons: 2, rich: true }), a = C.lessons[0].items[1], b = C.lessons[1].items[0];
    ok(R.f.metN({ te: [a] }) >= 1 && R.f.metN({ te: ['nope'] }) === 0 && R.f.metN(null) === 0, 'metN：教过的 ≥ 1、没有的 0');
    ok([0, 1, 2].includes(R.f.fadeOf({ te: [a] })) && R.f.fadeOf({ te: [a] }) >= R.f.fadeOf({ te: [b] }) && R.f.wordFade({ te: [a] }) === R.f.fadeOf({ te: [a] }) && R.f.fadeOf({ te: [] }) === 0, 'fadeOf / wordFade：0 整句亮着、1 首字母、2 凭记忆；记得越牢撤得越多', [R.f.fadeOf({ te: [a] }), R.f.fadeOf({ te: [b] })]);
    ok(typeof R.f.lvListen() === 'boolean' && make({}).f.lvListen() === false, 'lvListen：true / false；没教过的时候 false');
    ok(R.f.metMark({ te: [a] }, true) === undefined && R.f.revMeet({ te: [a] }) === undefined && R.f.gentle() === true && R.f.meet() === true, 'metMark / revMeet 不另记（revRight 记了）；gentle / meet 一直开（没教过的不出）');
  }
  // 意思
  {
    const s = X.f.src(0), it = s.d.sents[0];
    ok(X.f.meanOf(it) === it[3].m && X.f.meanText(it[0]) === it[3].m && X.f.meanOf('This was never taught') === null && X.f.meanText('') === null, 'meanOf / meanText：教过的给自己语言的意思，别的 null');
    ok(X.f.picOk(['a', '', '', {}]) === false && X.f.picOk(['a', '', '🍎', { pic: true }]) === true && X.f.picOk(null) === false, 'picOk：带图的才算');
  }
  // 台词换成教过的
  {
    const s = X.f.learnLine('You can do it!', 0, 'sent', 'k1'), d = X.f.learnLine('How are you?', 0, 'dlg', 'k2');
    ok(s && typeof s.t === 'string' && s.q && sub(s.q.te, taught) && X.f.learnLine('You can do it!', 0, 'sent', 'k1').t === s.t, 'learnLine(sent)：{ t, mean, q }，同一个 key 每次一样', s);
    ok(d && d.q && d.a && d.wrong.length === 2 && d.rq && sub(d.rq.te, taught), 'learnLine(dlg)：{ q, a, wrong[2], mean, rq }', d);
    const pet = [0, 1, 2, 3, 4, 5, 6, 7].map(k => X.f.learnLine('Good morning!', 0, 'sent', 'talk:' + k)), cs = q => q.q.te.map(id => (C.get(id) || {}).c || '').filter(Boolean);
    ok(pet.every(q => q && q.t && !cs(q).some(c => /^(ask\.(price|isfrom|from|name)|num|pay|he\.from|this\.is|want|tell\.from)/.test(c)) && !/Rosa|Costa|\bSam\b/.test(q.t)), '每天和怪兽说一句：不问它是哪国人、多少钱，不叫岛民的名字', pet.map(q => q && q.t));
    ok(make({}).f.learnLine('Hi', 0, 'sent', 'x') === null, 'learnLine：一个都没教过给 null（老台词照旧）');
  }
  // 自己的话、单元、学习锁、任务进度
  {
    const Y = make({ lessons: 1 });
    Y.f.revAddFree('I would like a cup of tea.', '我想要一杯茶。'); Y.f.revAddFree('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen', '');
    ok(Y.S.teach.br.free.length === 1, 'revAddFree：写进 S.teach.br.free（不写老复习本），太长的不要', Y.S.teach.br.free);
    ok(Y.f.curIdx() === -1 && typeof Y.f.unitNo(3) === 'string' && JSON.stringify(Y.f.unitSpan()) === '{"from":0,"end":0}' && Y.f.curUnit() != null, 'curUnit / curIdx / unitNo / unitSpan：形状');
    Y.f.goUnit(); ok(Y.went.length === 1, 'goUnit：去上课（E.teach.go）');
    let g = Y.f.gate(); ok(g && g.on === false && g.open === true && 'steps' in g && 'lesson' in g && Y.f.gateCard() === '', 'gate：家长没开「今天先上一节」时不锁（默认关），没有卡片', g);
    const K = make({ who: 'kid', settings: { teachGate: true } }); g = K.f.gate();
    ok(g.on && !g.open, 'gate：孩子 + 家长开了：今天没上课就锁着');
    ok(/br\.gate/.test(K.f.gateCard()) && /data-act="wGoalHome"/.test(K.f.gateCard()), 'gateCard：锁着时一张卡片（去上课）');
    K.L.les = 1; ok(K.f.gate().open, 'gate：上完一节（dayLog().les）就开');
    ok(K.f.gateCard() === '', 'gateCard：开了就没有卡片');
    K.f.gateBlock(); ok(/br\.gate/.test(K.E.toasted || '') && K.went.length === 1, 'gateBlock：提示一句，去上课');
    Y.f.qProg('listen', 2); Y.f.qProg('listen', 1); ok(Y.L.listen === 3, 'qProg：记进今天的记录');
    ok(Y.f.gainXp(5) === undefined && Y.f.checkAch() === undefined, 'gainXp / checkAch：不给经验（不为上课给金币）');
  }
  // 朗读、打分
  {
    const s = X.f.src(0), it = s.d.sents[0];
    X.f.say(it[0], 1, 'f'); X.f.say('Totally unknown line.', 1, 'f');
    ok(X.said.length === 1 && X.calls.includes('say'), 'say：教过的走新教学的录音（EchoTeach.say），别的交回老的', X.said);
    ok(/o\.say\(k\.say, \{ rate: rate \|\| 0, g, raw: true \}\)\)\.then\(r => \(r === false \|\| r === 'cut' \? r : undefined\)\)/.test(fs.readFileSync(path.join(ROOT, 'teach/bridge.js'), 'utf8')), 'say：没出声（false）、还没响就被换掉（cut）带回去，藏着的字靠它亮出来');
    const b = X.f.bestScore(it[0], [it[0]]); ok(b && typeof b.score === 'number' && 'heard' in b && Array.isArray(b.marks), 'bestScore：{ score, heard, marks }', b);
  }
  // E.teach：岛主、第一场、台词、神兽、力量
  {
    const NO = 5, Z = make({}), A1 = make({ lessons: 1, empty: NO });      // NO：在这一段里没有课的那座岛
    ok(!Z.api.canFight() && A1.api.canFight(), 'canFight：第 1 节上完、教过 3 个以上才遇怪');
    const g0 = A1.api.gymNeed(0);
    ok(!g0.ok && g0.need === C.unit(0).lessons.length + 1 && g0.done === 1 && g0.lesson === C.unit(0).lessons[1].id && g0.title && !g0.probe, 'gymNeed(有内容的岛)：还差哪一节、一共几步、做了几步', g0);
    const all = make({ lessons: 0 }); C.unit(0).lessons.forEach(l => { all.S.teach.done[l.id] = { a: 1, b: 1 }; });
    ok(all.api.gymNeed(0).lesson === '0.big' && !all.api.gymNeed(0).ok, 'gymNeed：几节都上完了还差大聊天');
    all.S.teach.done['0.big'] = { p: 1 }; ok(all.api.gymNeed(0).ok, 'gymNeed：大聊天过了，接受挑战');
    const p5 = A1.api.gymNeed(NO);
    ok(p5.probe && !p5.ok && p5.need === Math.ceil(Math.min(10, A1.B.T.taught().length) * 7 / 10), 'gymNeed(还没有内容的岛)：probe，问 10 句对 7 句（教过的少就按比例）', p5);
    const R = make({ lessons: 3, empty: NO }), qs = R.api.probe(NO, {});
    ok(qs.length === 10 && qs.every(x => x.q && sub(x.q.te, new Set(R.B.T.taught()))) && qs.filter(x => x.kind === 'answer').every(x => x.opts.length === 3 && x.opts.filter(o => o.c).length === 1 && CJK.test(x.opts.find(o => o.c).t)), 'probe：10 句教过的，选的那几句选项是意思（一个对的）', qs.map(x => x.kind + ':' + x.target));
    ok(qs.filter(x => x.kind === 'speak').every(x => x.q.help === 0), 'probe：说的那几句整句亮着，按看着念记（不算凭记忆）');
    ok(R.api.probe(NO, { tap: true }).every(x => x.kind === 'answer'), 'probe：没有识别时全是选的');
    const w1 = R.api.probe(NO).slice(0, 2).map(x => x.id), e1 = R.api.probeEnd(NO, 6, 10, w1);
    ok(w1.length === 2 && w1.every(id => R.K.owed().includes(id)), 'probeEnd：不够数，错的放进欠着的（今天就补）', R.K.owed());
    const e2 = R.api.probeEnd(NO, 7, 10);
    ok(!e1.pass && e2.pass && R.api.gymNeed(NO).ok, 'probeEnd：6/10 不过、7/10 过，记下以后直接开打');
    const T = make({ lessons: 3 }), l0 = C.lessons[0], line = l0.items.map(id => (C.get(id) || {}).t).filter(t => t && !/\{/.test(t)).slice(0, 2).join(' ');
    ok(T.api.lineMode({ en: line }) === 'target' && T.api.lineMode({ en: 'Welcome to the laboratory of professor Willowby, we study echoes.' }) === 'own' && T.api.lineMode(null) === 'own', 'lineMode：九成教过 target，不然 own', line);
    ok(T.api.cover(line) >= .9 && T.api.cover('Welcome to the laboratory') < .5, 'cover：按字母算教过几成');
    const lg = make({ lessons: 2 }); lg.S.teach.done['0.big'] = { p: 1, g: 1 }; lg.S.teach.days = 9;
    ok(lg.api.legend('book') === 1 && lg.api.legend('chat', 4) >= 5 && lg.api.legend('streak') === 9 && typeof lg.api.legend('recall') === 'number', '神兽：盖章、聊天（哪种都算）、来过几天（不用连着）、能说的', ['book', 'chat', 'streak', 'recall'].map(x => lg.api.legend(x, 4)));
    ok(JSON.stringify(BR.LEGEND) === '{"book":5,"chat":30,"streak":60,"recall":100}', '神兽的数照公开版：5 个章、30 次、60 天、100 个');
    ok(T.api.power(0) === 1 && T.api.power(1) === 1.25 && T.api.power(2) === 1.5 && T.api.power(9) === 1.5, '力量：整句亮着 ×1、首字母 ×1.25、凭记忆 ×1.5');
    T.api.go('0.2'); ok(T.went[0] === '0.2', 'go(那一节)');
    ok(/br\.gym/.test(T.api.refuse(g0)) && /br\.obj/.test(T.api.objective(g0, 'Polly')) && T.api.objective(p5, 'x') === '' && /br\.lg\.chat/.test(T.api.legendTask('chat')), '岛主的话、现在要做、神兽的任务都走 te.br.* 的字');
  }
  // 源码：老文件里的小分支都有（关着的时候走老路）
  {
    const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
    const m = src('monsters.js'), w = src('world.js'), s = src('story.js'), g = src('game.js');
    ok(/E\.teach\.power\(/.test(m) && /canBlind = \(\) => !E\.teach/.test(m) && /\(E\.lang \|\| E\.teach\) d = langDef/.test(m), 'monsters.js：力量跟着提示、没有「不看字念」、防守选意思');
    ok(/if \(E\.teach\) return E\.teach\.gymNeed\(z\)/.test(w) && /E\.teach && !E\.teach\.canFight\(\)\) return; wildMeet\(/.test(w) && /leaderTeach\(P, n, b, g, z\)/.test(w), 'world.js：岛主、第一场、问 10 句');
    ok(/go: 'teach', lesson: g\.lesson/.test(s) && /haveOf\(C, q\)/.test(s), 'story.js：现在要做 → 去上那一节；神兽的条件');
    ok(/if \(TE\) \{ open = !on \|\| \(L\.les \|\| 0\) > 0; pass = false; \}/.test(g), 'game.js：家长的「今天先上一节」看 L.les');
    ok(/obj\.go === 'teach'/.test(m) && /o\.go === 'teach'/.test(w), '📍 go:"teach" 怪兽首页、大地图、冒险菜单都认');
    ok((w.match(/E\.teach\.asks\(/g) || []).length >= 4, 'world.js：问答、送药水、村民说话、钓鱼都只从教过的里挑（E.teach.asks）');
    ok(/dlg\.free = !!\(E\.teach && pg\.kind === 'speak' && !pg\.q && pg\.target && E\.teach\.lineMode\(pg\.target\) === 'own'\)/.test(w) && /const sr = E\.speakMode\(\) === 'sr' && !\(dlg\.free && E\.aiDown && E\.aiDown\(\)\)/.test(w), 'world.js：没教过的那句要说的（指路人、剧情）整句亮着、跟着说、不打分');
  }
}

// ---------- B 浏览器 ----------
if (process.argv.includes('--node')) { console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0); }
(async () => {
  const L = require('../tools/look/lib'), { s, base } = await L.serve(), br = await L.launch({ gpu: process.argv.includes('--gpu') });
  const OUT = path.join(__dirname, 'screenshots', 'teach-bridge'), SHOW = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-teach-show-'));
  fs.mkdirSync(OUT, { recursive: true }); console.log('（截图另抄一份在 ' + SHOW + '）');
  let shotN = 0;
  const VIEWS = { port: { width: 390, height: 844 }, land: { width: 844, height: 390 } };
  async function open(view, o) {
    o = o || {};
    const ctx = await br.newContext({ viewport: VIEWS[view], deviceScaleFactor: 1.5, hasTouch: false }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(60000);
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); });
    const sv = L.SAVE('low', { badges: o.badges || {} });
    sv.mon.box[0] = { uid: 'm1', sp: 'emberpup', lv: 30, xp: 0, moves: ['fire:0', 'fire:1', 'fire:2'] };
    if (o.teachGate) sv.settings.teachGate = true;
    Object.assign(sv.world.flags, o.flags || {});
    sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, o.kid ? 'kid' : 'adult');
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([x, w]) => { localStorage.setItem('echo-island-v1', JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-who', w); }, [sv, WHO.box(o.kid ? 'kid' : 'adult')]);
    await p.goto(base + '/index.html?teach=1&look=new&live=1');
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.teach.gymNeed, null, { timeout: 60000 });
    // 上过几节：第 1 节记得牢（凭记忆）、第 2 节刚学（首字母 / 整句）
    await p.evaluate(n => {
      const Cc = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S;
      S.teach.own.COUNTRY = Object.keys(Cc.data.own.country)[0];
      Cc.lessons.slice(0, n).forEach((l, i) => { S.teach.done[l.id] = { a: 1, b: 1 }; l.items.forEach(id => { for (let k = 0; k < (i ? 1 : 3); k++) K.mark(id, { skill: 'say', rung: 3, ok: true, help: i ? 0 : 2, where: 'lesson' }); }); });
      EchoTeach.save();
    }, o.lessons == null ? 2 : o.lessons);
    const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
    const t = { ctx, p, errs, W, E, view,
      async enter() {
        await E(() => { window.__echoLive = true; EchoTeach.E.play(); });
        await p.waitForFunction(() => { try { const d = EchoWorld._debug(); return d.R && d.M && (d.R.kind === '2d' || d.R.info().render.frame > 2); } catch (e) { return false; } }, null, { timeout: 90000 });
        await W(800);
      },
      tp: (x, y, dir) => E(([x, y, dir]) => { const d = EchoWorld._debug(), D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]; d.PL.x = d.PL.fx = x; d.PL.y = d.PL.fy = y; d.PL.dir = dir; d.PL.moving = false; d.FL.x = d.FL.fx = x - D[0]; d.FL.y = d.FL.fy = y - D[1]; d.M.npcs.forEach(n => { if (n.role === 'trainer') n.sight = 0; }); }, [x, y, dir]),
      async go(id) { await E(id => EchoWorld._debug().goMap(id, 'start'), id); await p.waitForFunction(id => EchoWorld._debug().M.id === id, id); await W(1200); },
      A: () => E(() => { const b = document.querySelector('#world [data-act=wA].ba'); if (b) b.click(); }),
      dlgText: () => E(() => { const d = document.querySelector('#w-dlg'); return d && d.offsetHeight ? d.innerText : ''; }),
      page: () => E(() => { const d = EchoWorld._debug().dlg; if (!d) return null; const pg = d.pages[d.i]; return pg ? { i: d.i, n: d.pages.length, kind: pg.kind || '', pickMean: !!pg.pickMean, c: pg.opts ? pg.opts.findIndex(o => o.c) : -1, ui: pg.ui || '', en: pg.en || '' } : null; }),
      async shot(name) {
        const f = 'b' + (++shotN) + '-' + name + '-' + view + '.png';
        await p.screenshot({ path: path.join(OUT, f) });
        fs.copyFileSync(path.join(OUT, f), path.join(SHOW, f));
        return f;
      },
    };
    return t;
  }
  // 找岛主，站到他前面，按 A
  const toLeader = async t => {
    const at = await t.E(() => { const d = EchoWorld._debug(), n = d.M.npcs.find(x => x.role === 'leader'); return n ? { x: n.x, y: n.y } : null; });
    if (!at) return false;
    await t.tp(at.x, at.y + 1, 'up'); await t.W(300); await t.A(); await t.W(900);
    return true;
  };
  // 一页一页往下走：说的点「我说完了」、选意思的点对的、选项页点 pick、别的按 A；直到 stop() 为真
  async function drive(t, stop, o) {
    o = o || {};
    for (let i = 0; i < 80; i++) {
      if (await stop()) return true;
      const pg = await t.page();
      if (!pg) { await t.W(300); continue; }
      if (pg.kind === 'choice') { await t.E(k => { const b = document.querySelectorAll('#w-dlg [data-act=wPick]')[k]; if (b) b.click(); }, o.pick || 0); await t.W(700); continue; }
      if (pg.kind === 'answer' && pg.pickMean) { await t.E(k => { const b = document.querySelector('#w-dlg [data-act=wOpt][data-i="' + k + '"]'); if (b) b.click(); }, o.wrong && i % 2 ? (pg.c + 1) % 3 : pg.c); await t.W(1500); continue; }
      if (pg.kind === 'speak' || pg.kind === 'answer') { await t.E(() => { const b = document.querySelector('#w-dlg [data-act=wSelfDone]'); if (b) b.click(); }); await t.W(900); continue; }
      await t.A(); await t.W(500);
    }
    return stop();
  }
  const inBattle = t => t.E(() => document.body.classList.contains('scr-battle') && !!document.querySelector('#battle .b-panel button'));

  try {
    // ---------- 没教过的句子（尺子 Rick「Can you say it?」，2026-12-22 老板的截图）：真的开话筒听、写着意思、卡片不挡住说话的两个人 ----------
    if (want('free')) for (const view of ['land', 'port']) {
      console.log('\n—— 没教过的句子也真的听（' + view + '）——');
      const t = await open(view, { badges: { 0: 1 } });
      await t.enter(); await t.go('t1');
      await t.E(() => { const E = EchoTeach.E; window.__heard = []; E.speakMode = () => 'sr'; E.recognize = async () => { window.__recs = (window.__recs || 0) + 1; return { alts: window.__heard }; }; });
      const at = await t.E(() => { const n = EchoWorld._debug().M.npcs.find(x => x.name === 'Rulers Rick'); return { x: n.x, y: n.y }; });
      await t.tp(at.x, at.y + 1, 'up'); await t.W(400); await t.A(); await t.W(700);
      for (let i = 0; i < 10 && ((await t.page()) || {}).kind !== 'speak'; i++) { await t.A(); await t.W(450); }
      await t.W(1300);
      const card = () => t.E(() => { const b = document.querySelector('#w-dlg'), r = b.getBoundingClientRect(), q = s => { const e = b.querySelector(s); return e && !e.hidden && e.offsetHeight ? e.innerText.trim() : null; }; return { top: Math.round(r.top), h: Math.round(r.height), H: innerHeight, over: b.scrollHeight - b.clientHeight, mic: !!b.querySelector('#w-mic'), self: !!b.querySelector('[data-act=wSelfDone]'), say: q('.say-text'), zh: q('.say-zh'), hint: q('#w-hint'), heard: q('#w-heard'), skip: q('#w-skip'), ok: [...b.querySelectorAll('.w.ok')].map(e => e.innerText), miss: b.querySelectorAll('.w.miss').length, kind: (EchoWorld._debug().dlg || { pages: [], i: 0 }).pages[EchoWorld._debug().dlg.i].kind }; });
      let c = await card();
      ok(c.mic && !c.self, view + '：没教过的句子也是话筒，不是「我说完了」按一下就过', c);
      ok(c.zh === '我把它们放在铅笔盒里。', view + '：要说的那句下面写着意思', c);
      ok(!!c.skip, view + '：一开始就能先跳过', c);
      ok(c.over <= 1 && (view === 'port' || c.h <= 190), view + '：卡片不用滚；横屏不超过 190 高（以前 260）：' + c.h + ' / ' + c.H, c);
      await t.shot('free');
      const coins = () => t.E(() => EchoGame.S.coins), c0 = await coins();
      await t.E(() => { window.__heard = ['I like pandas']; document.querySelector('#w-mic').click(); }); await t.W(1300);
      c = await card();
      ok(c.kind === 'speak' && c.miss === 0 && c.ok.join(' ') === 'I' && /再跟着说一遍/.test(c.hint) && /I like pandas/.test(c.heard) && (await coins()) === c0, view + '：说的是别的：不过、不标红，听到的词是绿的，再说一遍', c);
      await t.shot('free-again');
      await t.E(() => { window.__heard = ['i keep them in my pencil']; document.querySelector('#w-mic').click(); }); await t.W(400);
      c = await card();
      ok(c.ok.length >= 5 && /听到了/.test(c.hint) && !/分/.test(c.hint), view + '：说出一大半：过了，不报分数', c);
      await t.W(1200);
      ok((await coins()) === c0 + 10 && (await t.E(() => window.__recs)) === 2, view + '：给 10 个金币；话筒真的开了两次', await coins());
      if (view === 'land') {   // 选回答的卡片（没有图）也是这样排：不超过 200 高（以前 254）
        for (let i = 0; i < 8 && (await t.page()); i++) { await t.A(); await t.W(450); }
        const q = await t.E(() => { const n = EchoWorld._debug().M.npcs.find(x => x.role === 'quiz'); return { x: n.x, y: n.y }; });
        await t.tp(q.x, q.y + 1, 'up'); await t.W(400); await t.A(); await t.W(700);
        for (let i = 0; i < 10 && ((await t.page()) || {}).kind !== 'answer'; i++) { await t.A(); await t.W(450); }
        await t.W(900); c = await card();
        ok(c.kind === 'answer' && c.h <= 200 && c.over <= 1, view + '：选回答的卡片不超过 200 高：' + c.h, c);
        await t.shot('free-pick');
      }
      ok(!t.errs.length, view + '：没有报错', t.errs);
      await t.ctx.close();
    }

    // ---------- 原地打一场：小招、中招、大招、防守 ----------
    if (want('battle')) for (const view of ['port', 'land']) {
      console.log('\n—— 原地打（' + view + '）——');
      const t = await open(view, { badges: { 0: 1 } });
      await t.enter();
      await t.tp(12, 18, 'up');
      await t.E(() => { window.__after = null; EchoWorld._debug().battle('wild', { foes: [MonsterGame.newMon('bubbly', 60)], noWhiteout: true, after: r => { window.__after = r; } }); });
      await t.p.waitForSelector('#battle .b-panel button', { timeout: 60000 }).catch(() => {});
      ok(await t.E(() => document.body.classList.contains('battle-live') && document.body.classList.contains('scr-battle')), view + '：在大地图上原地开打（battle-live）');
      const taught = await t.E(() => EchoTeach.E.teach.T.taught());
      const tset = new Set(taught);
      const waitMenu = () => t.p.waitForFunction(() => { const B = MonsterGame._b(); return B && B.turn === 'me' && !!document.querySelector('#b-panel [data-act=bMove]'); }, null, { timeout: 30000 }).then(() => true, () => false);
      const waitDef = () => t.p.waitForFunction(() => { const B = MonsterGame._b(); return (B && B.def && !B.def.done && document.querySelector('#b-panel [data-act=bDef]')) || (B && B.turn === 'me') || !B; }, null, { timeout: 30000 }).then(() => t.E(() => { const B = MonsterGame._b(); return !!(B && B.def && !B.def.done); }), () => false);
      let defShot = false;
      for (const [i, name] of [[0, 'small'], [1, 'medium'], [2, 'ult']]) {
        if (!(await waitMenu())) { ok(false, view + '：等不到选招（' + name + '）', await t.E(() => { const B = MonsterGame._b(); return B ? { turn: B.turn, over: B.over, def: !!B.def, task: B.task && B.task.kind, panel: ((document.querySelector('#b-panel') || {}).innerText || '').slice(0, 200), acts: [...document.querySelectorAll('#b-panel [data-act]')].map(b => b.dataset.act) } : 'no battle'; })); await t.shot('stuck-' + name); break; }
        // 这一场要打满三招：每回合把两边的体力放回开打时的样子
        await t.E(k => { const B = MonsterGame._b(); if (!B.__hp0) B.__hp0 = { f: B.foeHp, m: Object.assign({}, B.hp) }; B.foeHp = B.__hp0.f; Object.assign(B.hp, B.__hp0.m); if (k === 2) B.energy = 3; }, i);
        await t.E(k => { const b = document.querySelector('#b-panel [data-act=bMove][data-i="' + k + '"]'); if (b) b.click(); }, i);
        await t.W(900);
        const x = await t.E(() => { const B = MonsterGame._b(), T = B.task; return { kind: T.kind, q: T.q, target: T.target, prompt: T.prompt || '', mean: T.mean || '', opts: (T.opts || T.lopts || []).map(o => o.t), listen: !!T.listen, fade: T.fade, head: (document.querySelector('#b-panel .task-h') || {}).textContent || '' }; });
        ok(x.q && Array.isArray(x.q.te) && x.q.te.every(id => tset.has(id)), view + '：' + name + ' 出的是教过的（' + x.kind + '）', x);
        if (name === 'small') ok(x.kind === 'word' && x.target.split(/\s+/).length <= 4, view + '：小招是一个词 / 短的回答：' + x.target, x);
        if (name === 'medium') ok(x.kind === 'sent', view + '：中招是一句教过的句子：' + x.target, x);
        if (name === 'ult') ok(x.kind === 'ult' && x.prompt && x.opts.length === 3, view + '：大招是对方问、你答：' + x.prompt + ' → ' + x.target, x);
        if (name !== 'ult' && !x.listen) ok(CJK.test(x.mean), view + '：' + name + ' 下面是自己语言的意思：' + x.mean, x);
        ok(!/[a-z]{3}/.test(x.head.replace(/[A-Z][a-z]+/g, '')) && !/不看字/.test(x.head), view + '：' + name + ' 的题目是界面语言写的、没有「不看字念」：' + x.head);
        await t.shot(name);
        // 答：自评模式点「念对了」；大招点对的
        await t.E(() => { const B = MonsterGame._b(), T = B.task; if (T.kind === 'ult' || T.listen) { const k = (T.lopts || T.opts).findIndex(o => o.c); const b = document.querySelector('#b-panel [data-act=' + (T.listen ? 'bLOpt' : 'bOpt') + '][data-i="' + k + '"]'); if (b) b.click(); return; } const r = document.querySelector('#b-panel [data-act=bRate][data-v="2"]') || document.querySelector('#b-panel [data-act=bSelf]'); if (r) r.click(); });
        await t.W(600);
        await t.E(() => { const r = document.querySelector('#b-panel [data-act=bRate][data-v="2"]'); if (r) r.click(); });
        if (await waitDef()) {
          const d = await t.E(() => { const D = MonsterGame._b().def; return { q: D.q, opts: D.opts.map(o => o.t), byEn: (document.querySelector('#b-panel .opt.en') ? 1 : 0), head: (document.querySelector('#b-panel .task-h') || {}).textContent || '' }; });
          ok(d.q && d.q.skill === 'hear' && Array.isArray(d.q.te) && d.q.te.every(id => tset.has(id)), view + '：防守考的是教过的，按「听懂」记', d.q);
          ok(d.opts.length >= 2 && d.opts.every(o => CJK.test(o)) && !d.byEn, view + '：防守：听一听，点出意思（选项是自己语言的意思）', d.opts);
          if (!defShot) { await t.shot('defence'); defShot = true; }
          for (let z = 0; z < 60; z++) { if (await t.E(() => { const B = MonsterGame._b(), D = B && B.def; if (!D || D.done) return true; const b = document.querySelectorAll('#b-panel [data-act=bDef]')[D.opts.findIndex(o => o.c)]; if (b && !b.disabled) b.click(); return !!D.done; })) break; await t.W(300); }   // 念完了才点得动
          await t.W(1200);
        }
      }
      ok(defShot, view + '：打的时候有防守（听一听、点出意思）');
      ok(!t.errs.length, view + '：没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }

    // ---------- 岛主：先说还差哪一节（去上课真的打开那一节），上完了接受挑战 ----------
    if (want('leader')) for (const view of ['port', 'land']) {
      console.log('\n—— 岛主（' + view + '）——');
      const t = await open(view, { lessons: 1 });
      await t.enter();
      const g = await t.E(() => EchoTeach.E.teach.gymNeed(0));
      ok(!g.ok && g.lesson && g.title, view + '：第 0 岛还差「' + g.title + '」（' + g.lesson + '）', g);
      const obj = await t.E(() => EchoWorld.objective ? EchoWorld.objective() : null);
      ok(obj && obj.go === 'teach' && obj.lesson === g.lesson && CJK.test(obj.text || obj.zh || JSON.stringify(obj)), view + '：📍 现在要做：去上那一节（go: teach）', obj);
      await t.go('i0G');
      ok(await toLeader(t), view + '：找到岛主');
      // 第一页：岛主的招呼（Hello! I'm Captain Polly…）第 1 节没教过——用自己的语言说，不出一句没有意思的英语
      const hi = await t.page(), hiTxt = await t.dlgText();
      ok(hi && hi.i === 0 && CJK.test(hiTxt) && !/Hello|I'm/.test(hiTxt), view + '：岛主的招呼没教过：用自己的语言说', { hi, hiTxt });
      if (view === 'port') await t.shot('leader-hi');
      let txt = '';
      for (let i = 0; i < 8 && !(txt = await t.dlgText()).includes(g.title); i++) { await t.A(); await t.W(600); }
      ok(txt.includes(g.title), view + '：岛主说先去上「' + g.title + '」', txt);
      await t.shot('leader-refuse');
      // 下一页是选项：「去上课」「先不用」
      for (let i = 0; i < 4 && (await t.page() || {}).kind !== 'choice'; i++) { await t.A(); await t.W(500); }
      const ch = await t.E(() => [...document.querySelectorAll('#w-dlg [data-act=wPick]')].map(b => b.innerText.trim()));
      ok(ch.length === 2, view + '：两个选项：' + ch.join(' / '), ch);
      await t.E(() => { const b = document.querySelector('#w-dlg [data-act=wPick]'); if (b) b.click(); });
      const opened = await t.p.waitForFunction(() => !!(window.TeachLesson && TeachLesson.busy), null, { timeout: 20000 }).then(() => true, () => false);
      const job = await t.E(() => { const T = window.TeachLesson && TeachLesson.T; const s = T && T.state && T.state(); return { busy: !!(window.TeachLesson && TeachLesson.busy), scr: EchoTeach.E.RT.scr, job: EchoTeach.T.job && (EchoTeach.T.job.lesson || EchoTeach.T.job.id || JSON.stringify(EchoTeach.T.job).slice(0, 80)), kind: s && s.kind }; });
      ok(opened && job.scr !== 'world', view + '：点「去上课」离开大地图，打开那一节', job);
      // 上完：把第 0 岛的几节和大聊天记成做完，回到大地图再找他
      await t.E(() => { try { EchoTeach.stop(); } catch (e) { /* 没在上课 */ } const S = EchoGame.S, Cc = EchoTeach.course; Cc.unit(0).lessons.forEach(l => { S.teach.done[l.id] = { a: 1, b: 1 }; }); S.teach.done['0.big'] = { p: 1, g: 1 }; EchoTeach.save(); EchoGame.goHome(); });
      await t.W(1200);
      ok(await t.E(() => EchoTeach.E.teach.gymNeed(0).ok), view + '：上完了：gymNeed(0).ok');
      await t.enter(); await t.go('i0G'); await toLeader(t);
      const fought = await drive(t, () => inBattle(t));
      ok(fought, view + '：上完了：岛主接受挑战，当场开打');
      await t.W(1500); await t.shot('leader-accept');
      ok(!t.errs.length, view + '：没有出错', t.errs.slice(0, 3));
      await t.ctx.close();
    }

    // ---------- 还没有内容的岛：问 10 句、对 7 句当场开打；错的进今天的复习 ----------
    if (want('probe')) {
      console.log('\n—— 还没有内容的岛 ——');
      for (const [pass, view] of [[false, 'port'], [true, 'port']]) {
        // 家族树迷宫的开场和三扇门这里不走（第 2 岛自己的测试管）：开场看过、门开了
        const t = await open(view, { lessons: 3, badges: { 0: 1, 1: 1 }, flags: { 's:g2hi': true, 'gate:i2G:0': true, 'gate:i2G:1': true, 'gate:i2G:2': true } });
        await t.E(() => { const c = EchoTeach.course, u = c.unit; c.unit = z => (z === 2 ? null : u(z)); });   // 第 2 岛现在有课了：当它还没有，测的是「没有内容的岛」那条路（后面的岛还在走）
        await t.enter(); await t.go('i2G');
        ok(await toLeader(t), (pass ? '对得够' : '对得不够') + '：找到第 2 岛的岛主');
        const g = await t.E(() => EchoTeach.E.teach.gymNeed(2));
        ok(g.probe && !g.ok, '（当作）第 2 岛还没有内容：probe', g);
        const hi = await t.E(() => EchoTeach.t('br.probe.hi', { n: 10, k: 7 }));
        let txt = '', shot = false;
        for (let i = 0; i < 6 && !(txt = await t.dlgText()).includes(hi.slice(0, 6)); i++) { await t.A(); await t.W(600); }
        ok(txt.includes(hi.slice(0, 6)), '岛主说：' + hi, txt);
        const no = await t.E(() => EchoTeach.t('br.probe.no', { a: '#', k: '#' }).split('#').pop().slice(0, 6));
        const done = await drive(t, async () => {
          if (!shot) { const pg = await t.page(); if (pg && pg.pickMean) { await t.shot(pass ? 'probe-ask' : 'probe-ask2'); shot = true; } }
          return pass ? inBattle(t) : (await t.dlgText()).includes(no);
        }, { wrong: !pass });
        if (pass) {
          ok(done, '对得够：当场开打');
          ok(await t.E(() => EchoGame.S.teach.br.probe[2] != null), '对得够：记下了（下次直接开打）');
          await t.W(1200); await t.shot('probe-fight');
        } else {
          const tx = await t.dlgText();
          ok(done, '对得不够：说对了几句、要几句：' + tx.replace(/\s+/g, ' ').slice(0, 80));
          await t.shot('probe-not-yet');
          ok(await t.E(() => !EchoGame.S.teach.br.probe[2] && !(document.body.classList.contains('scr-battle'))), '对得不够：不开打、不记下');
          ok(await t.E(() => EchoTeach.know.owed().length > 0), '对得不够：错的放进今天要补的（欠着的）', await t.E(() => EchoTeach.know.owed()));
        }
        ok(!t.errs.length, '没有出错', t.errs.slice(0, 3));
        await t.ctx.close();
      }
    }

    // ---------- 家长的「今天先上一节再冒险」：默认关；开了看今天上没上完一节 ----------
    if (want('gate')) {
      console.log('\n—— 今天先上一节 ——');
      let t = await open('port', { kid: true });
      ok(await t.E(() => { const g = EchoGame.gate(); return !g.on && g.open; }), '默认关：孩子也不锁');
      await t.ctx.close();
      t = await open('port', { kid: true, teachGate: true });
      ok(await t.E(() => { const g = EchoGame.gate(); return g.on && !g.open; }), '家长开了：今天没上课锁着');
      ok(await t.E(() => { EchoGame.dayLog().les = 1; const g = EchoGame.gate(); return g.on && g.open; }), '上完一节（dayLog().les）开了');
      ok(await t.E(() => { const L = EchoGame.dayLog(); return typeof L.pract === 'number' || L.pract === undefined; }), '冒险时间那一套照旧（dayLog 还在）');
      await t.ctx.close();
    }
  } catch (e) { ok(false, '出错：' + (e.stack || e.message).slice(0, 600)); }
  await br.close(); s.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
