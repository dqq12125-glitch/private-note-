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
//   词、句 it = [原文, '', 图或 '', { te, uses, m 意思, pic 图够直接 }]；问答 it = [问, 答, [错, 错], { te, uses, m 问句的意思, am 答句的意思 }]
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
  const LINE_ROLES = ['new', 'extra', 'swap', 'look'];   // talk 是只给对话当样子的（「No, it's a bag.」），离了那段对话不拿出来练
  const ASKS = /[?？]/, CUT = /(\.{3}|…)[\s?？!！。.]*$/, MINE = /^(COUNTRY|LANG)$/, SAYNO = /^(say\.(yes|no)|there\.isnt)$/;
  // 单独拿出来问也通、可是 solo 那几条规矩看不出来的（2026-12-22 把前四座岛的问答全读了一遍挑的）：岛民那句话的编号。
  // 新的岛写好以后：node tools/teach/ask-check.js <语言> --pairs 全列出来读，通的加在这里
  const SOLO = new Set([
    'en.0.5.talk.c1', 'en.3.big.hs1',                                                                        // Where's your friend from? / Go straight on, then turn right. → Thank you so much!
    'es.2.1.talk.ds1', 'es.3.big.hs1',                                                     // ¡Tu familia! ¿Cuántos? / Sigue recto…（「¿De dónde es?」不放：单独听是在问「您」，该答 Soy de…）
    'ja.0.5.talk.a1', 'ja.2.1.talk.c1', 'ja.2.4.talk.e1',                                                    // 暑いですね！ / 家族は4人です。…さんは？ / りんごをどうぞ！
    'zh.0.5.talk.d_1', 'zh.0.big.j_1', 'zh.0.big.j_2', 'zh.0.big.j2_1', 'zh.0.big.j2_2', 'zh.0.big.j3_1', 'zh.0.big.j3_2',   // 他是哪里人？ / 你是德国人，对吗？
    'zh.1.5.talk.d_1', 'zh.2.1.talk.c1', 'zh.2.4.talk.e1', 'zh.2.5.talk.a1',                                  // 要水吗？ / 我家有四口人，你家呢？ / 这个苹果给你！ / 这是谁？
  ]);
  // 反过来：规矩看不出来、可是读过觉得离了那一课就说不通的，不拿来问（2026-12-23 把第 4 座岛以后的问答也全读了一遍）
  const NOSOLO = new Set([
    'en.4.big.as1', 'en.7.1.talk.ds1',       // 一口气问两件事，标着对的只答一半：Tea? How are you? / 他的生日是什么时候？他多大了？
    'es.7.big.hs1',                          // 道谢加告别，答的「星期三见」没头没尾
    'ja.7.1.talk.e1', 'zh.7.1.talk.d1',      // 问的是身边那只小怪兽（何歳ですか？ / 你朋友呢？它的生日……），不看见它不知道在问谁
    'ja.10.1.talk.e1',                       // 问喝什么，要答的是把跑掉的服务员叫回来
    'ja.7.2.talk.d1', 'zh.7.2.talk.d1',      // 前半句是请镇长的，单独听成了请学的人，答「好啊」「谢谢」都对
    // 同一天两个人各抽了几百道真的题读出来的
    'es.7.1.talk.ds1', 'ja.7.1.talk.d1',     // 也是问身边那只小怪兽的生日（¿Y tu amigo? / そちらのお友だちは？）
    'ja.2.5.talk.b1', 'ja.2.again.d1',       // お仕事は何ですか？ 答的只有「学生」两个字，说的还是别人
    'es.0.5.talk.e1', 'es.1.big.c1', 'ja.1.big.w12',   // ¡Adiós, Sam! ¡Adiós, Marco!（叫的不是学的人）/ ¡Sí! ¿Cuántas? / はい、あります！いくつですか？（前面要的是什么没说）
    'zh.11.big.k1',                          // 好，再见！答「再见！星期六见！」：星期六是那一课里约的
  ]);
  // 岛民那句话的意思，后面括号里写的是那一课当时的样子（「你好！（Sam 在沙滩小路上喊你）」）：在别处、换了个人问，就对不上了，不带。整个意思都在括号里的照留；
  // 回声、句子的括号是说怎么用的（「也可以指哥哥」），照样带着
  const STAGE = /\s*(\([^()]*\)|（[^（）]*）)\s*$/;
  const STOP = /[.!?。！？…]$/, sizeOf = t => letters(String(t).replace(SLOT, 'xxxx')).length;   // 是不是整句；大概多长（空格按四个字母算）
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i);
  const norm = s => String(s || '').toLowerCase().normalize('NFKC').replace(/[’‘`]/g, "'");
  const letters = s => norm(s).replace(/[^\p{L}\p{N}']/gu, '');
  // 课里的名字哪些是女的（「Her name is …」「Este es …」「他叫……」要对得上）
  const GIRL = /^name\.(ana|emma|sofia|sara|mei|yuki|aisha)$/, SHE = /^(Her |She\b|Esta |她)/, HE = /^(His |He\b|Este |他)/;
  const up = s => String(s).replace(/^([¿¡"“(]*)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
  const parrot = (q, a) => letters(q).includes(letters(a));   // 问的和答的一个样（「你好！」答「你好！」）：照着念就对
  // 错的选项：孤零零一个词的（「笔。」「Pero.」「起床。」）不像回话，和整句的放在一起一眼就看出来；念数、念星期的那几串更不是谁的回话，不放
  const LIST = /^(num\.|day\.|month\.|temp\.|date\.daynum$|local\.(siblings|ages|count_things|days_))/;
  const SAYS = /^(greet|meet|say|thanks|sure|here|excuse|fix|ask|wish|shout|call)\./, WORDY = /^(act|daily|part|seq|kin|cloth|colour|thing|place\.(?!home)|time\.(now|tomorrow|yesterday|nextweek|lastweek|thisweekend)|local\.(weekend|night)|my\.friend)/;
  const cjk = s => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s);

  // 意思的那几个小工具（网页里先装 mean.js；Node 里自己拿）
  const single = (l, x) => { const m = root.TeachMatch || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./match.js') : null); return m && m.one ? m.one(l, x) : x; };      // 数是一，后面写单数
  const MN = () => root.TeachMean || (typeof module !== 'undefined' && module.exports && typeof require === 'function' ? require('./mean.js') : null);
  // 两个意思算不算一样：去掉括号里的、标点、大小写再比（全在括号里的照原样比）
  const mkey = s => { const M = MN(), k = M ? memo(M.key, s) : ''; return k || String(s || ''); };
  // 两个意思差不多：一个只比另一个头上、尾上多一点（「很高兴认识你」「我也很高兴认识你」、Aku juga / Aku juga senang）。听的题里不放在一起
  const bitsOf = s => String(s || '').normalize('NFKC').toLowerCase().replace(/\([^)]*\)/g, '').match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|\p{N}+|[\p{L}\p{M}'’]+/gu) || [];
  function nearly(a, b) {
    let x = memo(bitsOf, a), y = memo(bitsOf, b); if (x.length > y.length) [x, y] = [y, x];
    const k = y.length - x.length; if (!x.length || k > (cjk(y.join('')) ? 2 : 1)) return false;
    return x.every((w, i) => w === y[i]) || x.every((w, i) => w === y[i + k]);
  }
  // 一包题要比几百次，同一句只算一次（换存档、换语言也不会错：只看字）
  const MEMO = new Map();
  function memo(f, s) { let m = MEMO.get(f); if (!m || m.size > 4000) MEMO.set(f, m = new Map()); s = String(s || ''); let k = m.get(s); if (k === undefined) m.set(s, k = f(s)); return k; }

  // o = { E, course(), know(), mean(), own(), teach() 存档里的 S.teach, rng, open(job 或编号), say(编号或 {t,v}, { rate, g }) 新配音, pack(岛号) 那座岛的录音在不在这台手机上,
  //       t(键, 值) 字, contentAdd([编号]), today() 今天的大按钮, old: { 名字: 原来的函数 } }
  function create(o) {
    const E = o.E, rng = o.rng || Math.random, old = o.old || {};
    const C = () => { const c = o.course ? o.course() : null; return c && c.now ? c.now() : c; }, K = () => (o.know ? o.know() : null), W = () => (o.mean ? o.mean() : null);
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
    // 这一节上过没有：上完、跳过、上了一半都算；正在上、还没记进 done 的，看课里碰过它的回声没有
    const inLes = id => { const l = C().lesson(id), k = K(); return !!l && (began(l.id) || l.items.some(k.inLesson)); };
    // 教过的回声：记忆里有记录、那一节也上过的（找起点跳过的也算），按课里的先后。
    // 老存档复习本里抄过来的、那一节还没上到的不算：课里还没教，对战和岛民不拿来问
    // 出一道题要问好几十次，中间不会变：held 包着的那几个函数里只数一遍
    let hold = null;
    const held = f => (...a) => { if (hold || !ready()) return f(...a); hold = taught(); try { return f(...a); } finally { hold = null; } };
    const taught = () => { if (hold) return hold; const c = C(), k = K(); return c && k ? c.order.filter(id => !!k.rec(id) && (k.inLesson(id) || began(c.lessonOf(id)))) : []; };
    // 岛民的一步说过没有：那一节上完了，都算；只上了一半，算上半节走的那几步（short）；岛上的大聊天要聊过（没聊过，五节都上完也不算）
    function heardStep(tid, k) {
      const t = C().get(tid) || {};
      if (t.kind === 'island') { const e = done()[String(tid).split('.')[1] + '.big']; return !!e && (e.p != null || e.f != null || !!e.s); }
      return whole(t.lesson) || (inLes(t.lesson) && (t.short || []).includes(k));
    }
    // 最近两节（上过一半也算）
    function recentIds() {
      const c = C(); if (!c) return [];
      const ls = c.lessons.filter(l => began(l.id)).slice(-2), t = new Set(taught());
      return ls.reduce((a, l) => a.concat(l.items), []).filter(id => t.has(id));
    }
    const isSmall = e => !!e && (e.kind === 'word' || (e.kind === 'phrase' && (e.seg || []).length <= 3)) && !/\{/.test(e.t);
    const help0 = () => { const c = C(); return c ? ['fix.again', 'fix.slow', 'fix.notget'].reduce((a, k) => a.concat(c.concept(k)), []) : []; };

    /* ---------- 空格填好（名字、国家这些） ---------- */
    // odd：这一条里填进去不像话的词（ODD），挑别的；全不像话就不管
    function wordFor(cls, n, odd) {
      const c = C(), me = own(), key = cls + (n || '');
      if (cls === 'NAME') return me.name ? { t: me.name, id: '' } : null;
      const have = cls === 'N' ? null : me[key] || me[cls];   // 老档的 N 混了年龄、时间等，按这道题的范围重选
      const id = Array.isArray(have) ? have[0] : have;
      if (id && c.word(id)) return Object.assign({ id }, c.word(id));
      // 别的抽一个：只抽课里碰到过的词（「这是一个……」不填没见过的东西，「……块」不填没学过的数）；一个都没碰到过才从整类里抽。成年人不抽「玩具」
      const full = Object.keys(c.own(cls)).filter(k => !(c.grown && k === 'thing.toy')), good = odd ? full.filter(k => !odd(k)) : full, every = good.length ? good : full, met = metWords(), seen = every.filter(k => met.has(k)), all = seen.length ? seen : every; if (!all.length) return null;
      const k = all[Math.floor(rng() * all.length)];
      return Object.assign({ id: k }, c.word(k));
    }
    // 自己的词里碰到过哪些：上过的那几节的回声、句子、对话里有的，和教过的那几串（数、颜色）
    let metC = null, metSig = '', metT = null, metBy = null;
    function metWords() {
      const c = C(), t = taught(), ls = c.lessons.filter(l => inLes(l.id)).map(l => l.id), sig = ls.join() + '|' + t.length;
      if (metC !== c) {   // 每一节里有哪些词：只数一遍
        metC = c; metBy = {}; metT = null; const D = c.data, add = (les, L) => { const s = metBy[les] = metBy[les] || new Set(); (L || []).forEach(p => { if (c.word(p[1])) s.add(p[1]); }); };
        c.order.forEach(id => add(c.lessonOf(id), c.get(id).p)); Object.keys(D.lines || {}).forEach(k => add(D.lines[k].lesson, D.lines[k].p));
        Object.keys(D.talks || {}).filter(k => D.talks[k].kind === 'lesson').forEach(k => { const N = D.talks[k].nodes; Object.keys(N).forEach(x => [].concat(N[x].say || [], N[x].react || []).forEach(s => add(D.talks[k].lesson, s.p))); });
      }
      if (metT && metSig === sig) return metT;
      metSig = sig; metT = new Set(); ls.forEach(x => (metBy[x] || new Set()).forEach(w => metT.add(w))); t.forEach(id => c.set(id).forEach(w => metT.add(w)));
      return metT;
    }
    // 写出来一个样的两个词（西语的 hijo：孩子 / 儿子）：意思一律按课里先写的、更宽的那一个，不然同一句话一会儿是「孩子」一会儿是「儿子」
    let twinC = null, twinT = null;
    function twin(cls, id) {
      const c = C(), sig = w => JSON.stringify([w.t, w.f || {}]);
      if (twinC !== c) { twinC = c; twinT = {}; }
      if (!twinT[cls]) { const by = {}, m = twinT[cls] = {}, all = c.own(cls); Object.keys(all).forEach(k => { const s = sig(all[k]); if (by[s] === undefined) by[s] = k; m[k] = by[s]; }); }
      return twinT[cls][id] || id;
    }
    const names = () => { const c = C(); return Object.keys((c && c.own('name')) || {}); };
    // 岛民的话去掉那一课当时的样子（STAGE）
    const offStage = (id, m) => { if (!m || C().type(id) !== 'say') return m; const x = String(m).replace(STAGE, ''); return x.trim() ? x : m; };
    // 一条（回声或者句子）填好空格：{ t, seg, r, m 意思 }。没空格的原样
    function fill(id) {
      const c = C(), e = c.view(id, own().form); if (!e || !e.t) return null;
      const w = W(), mean0 = w ? offStage(id, w.of(id)) : null;
      if (!/\{/.test(e.t)) return { t: e.t, seg: e.seg, r: e.r, m: w ? offStage(id, w.show(id, own())) : null };
      const got = {};
      const val = (cls, n) => {
        const k = cls + (n || '');
        if (got[k]) return got[k];
        const bad = c.type(id) === 'item' ? ODD.filter(r => r[1] === cls && r[0].test(e.c || c.get(id).c)) : [];
        let x = cls === 'NAME' && c.type(id) === 'item' && c.others(id) ? someone(e.t) : wordFor(cls, n, bad.length ? w => bad.some(r => r[2](w, +n || 0, c.lang, e.c || c.get(id).c)) : null);
        if (!x && cls === 'NAME') { const ns = c.type(id) === 'say' ? [] : names(); const nid = ns.length ? ns[Math.floor(rng() * ns.length)] : ''; x = nid ? Object.assign({ id: nid }, c.word(nid)) : { t: 'Leo', id: '' }; }
        return (got[k] = x || { t: '___', id: '' });
      };
      const sub = s => String(s).replace(SLOT, (_, cls, n, f) => formOf(val(cls, n), f));
      // 读音要照那个样子的（一{THING:m}：瓶水 píng shuǐ，不是 shuǐ）
      const rdOf = i => { const q = /\{([A-Z]+)(\d?)(?::([A-Za-z]+))?/.exec((e.seg || [])[i] || '') || [], v = val(q[1], q[2]), f = q[3] && v.f && v.f[q[3]]; return (Array.isArray(f) && f[1]) || (f ? '' : v.r); };
      let t = single(c.lang, sub(e.t)); const seg = single(c.lang, (e.seg || []).map(sub)); let r = (e.r || e.seg || []).map((x, i) => (/\{/.test(x) ? (/:/.test(x) ? seg[i] : rdOf(i) || seg[i]) : x)); if (c.yi) r = c.yi(seg, r);
      const mOf = (x, cls) => (x.id && w && w.show(cls === 'NAME' ? x.id : twin(cls, x.id))) || x.t;
      let m = mean0 == null ? null : String(mean0).replace(SLOT, (_, cls, n) => mOf(val(cls, n), cls));
      // 意思里空格写成「___」的（给上课看的）：按原文里空格的先后，换成填进去的那个词的意思
      if (m && m.indexOf('___') >= 0) { const xs = []; String(e.t).replace(SLOT, (_, cls, n) => { xs.push([val(cls, n), cls]); return ''; }); let i = 0; m = m.replace(/___/g, () => (i < xs.length ? mOf(...xs[i++]) : '___')); }
      if (m && m !== mean0 && w && /^zh/.test(w.lang) && MN()) m = MN().gap(m);
      // 葡语、西语：冠词、介词、动词要跟着变（mean.js 的 fill）；别的语言给 null，用上面换好的
      if (m && w.fill) { const ws = []; String(c.get(id).t).replace(SLOT, (_, cls, n) => { const x = val(cls, n); ws.push({ cls, id: x.id ? (cls === 'NAME' ? x.id : twin(cls, x.id)) : '', t: x.t }); return ''; }); const y = w.fill(id, t, ws, own()); if (y) m = offStage(id, y); }
      if (c.type(id) === 'item') {
        if (m && MN() && MN().trim) m = MN().trim(m);                       // 「（说颜色）」「(bahasa)」是讲空格里放什么的，填好了就不带
        if (/^[¿¡]?\{/.test(e.t) && STOP.test(e.t) && !cjk(t)) { const t0 = t; t = up(t); if (t !== t0 && seg.length) { const s0 = seg[0]; seg[0] = up(s0); if (r[0] === s0) r[0] = seg[0]; } }   // two, please. → Two, please.
        if (m && /^[¿¡]?(\{|___)/.test(String(mean0)) && STOP.test(m)) m = up(m);
      }
      return { t, seg, r, m, got };
    }
    // 说的是别人的名字（course.js 的 others）：课里认识的人里挑，不挑学的人自己的，男女对得上
    function someone(t) {
      const c = C(), me = letters(own().name || ''), all = names().filter(k => letters(c.word(k).t) !== me && !(SHE.test(t) && !GIRL.test(k)) && !(HE.test(t) && GIRL.test(k)));
      if (!all.length) return null;
      const k = pick(all); return Object.assign({ id: k }, c.word(k));
    }

    /* ---------- 记下发出去的题（念、打分、找编号都靠它） ---------- */
    // 一样的字可以有几条（问句本身是回声、句子和回声撞上），各记各的，谁也不盖掉谁：原文 → [{ id, uses, say, m 意思, w 那时的意思表 }]
    const byText = new Map();
    // id：这几个字自己的编号（问句给问句的，不给拿来答的那个回声的）；uses：记到哪几个回声上；f：填好空格的 { t, m }
    function keep(t, id, uses, f) {
      if (!t) return;
      const e = C().get(id) || {}, L = byText.get(t) || [], k = L.findIndex(x => x.id === id);
      const say = e.t === f.t || (e.v && !/\{/.test(e.v) && C().type(id) === 'say') ? id : { t: f.t, v: f.t };   // 岛民叫名字的那句，录音里没有名字（v）：念那一份
      const x = { id, uses: uses || [id], say, o: f.t, m: f.m || null, w: W(), got: f.got || null };   // got：空格里填的是谁（打分的别的说法用同一个人、同一个国家）
      if (k >= 0) L[k] = x; else L.push(x);
      byText.set(t, L);
    }
    // 先认教过的回声，再认句子、没教过的回声，最后才是岛民的话；同一级按课里的先后。和登记的先后没关系
    const rankOf = x => { const c = C(), y = c.type(x.id); return y === 'item' ? (K().rec(x.id) ? 0 : 2) : y === 'say' ? 3 : 1; };
    const known = t => { const L = byText.get(String(t || '')); return !L ? null : L.length === 1 ? L[0] : L.slice().sort((a, b) => rankOf(a) - rankOf(b) || C().at(a.id) - C().at(b.id))[0]; };
    // 登记进老的读音表、打分用的表（别的课才要）：填好的那句也登记
    function register(ids, filled) {
      if (o.contentAdd) try { o.contentAdd(ids); } catch (e) { /* 登记不上也能出题 */ }
      if (E && E.contentAdd && filled && filled.length) {
        try { E.contentAdd(filled.filter(f => f && f.t && !/\{/.test(f.t)).map(f => ({ t: f.t, seg: f.seg, r: f.r, zh: '', en: f.m || '' }))); } catch (e) { /* 同上 */ }
      }
    }

    /* ---------- 有没有录音 ---------- */
    // 录了的（tools/teach/voice-list.js 照一样的规矩列）：回声、句子、自己的词、岛民的话，没有空格的都录了（岛民叫名字的那句录的是没有名字的 v）；
    // 只有一个空格、填国家、语言、数、颜色、「什么词」的，每一个都录了；人名录不了，东西、地方这些只有课里真的说过的那几句。
    // 返回第几座岛的（0、1 跟着安装包，后面的走到那座岛才下），没录的是 -1
    const EACH = /^(COUNTRY|LANG|N|COLOUR|WORD)$/;
    let voC = null, voT = null;
    function voiceZ(id, t) {
      const c = C(), e = c.get(id) || {}, zOf = x => Math.max(0, parseInt(x, 10) || 0);
      if (voC !== c) {
        voC = c; voT = new Map(); const D = c.data, add = (x, z) => { if (x && !/\{/.test(x)) { const o1 = voT.get(x); voT.set(x, o1 === undefined ? z : Math.min(o1, z)); } };
        [D.items, D.lines, D.hear].forEach(L => Object.keys(L || {}).forEach(k => [L[k]].concat(Object.keys(L[k].alt || {}).map(f => L[k].alt[f])).forEach(x => add(x.t, zOf(L[k].lesson)))));
        Object.keys(D.talks || {}).forEach(k => { const N = D.talks[k].nodes, z = zOf(String(k).split('.')[1]); Object.keys(N).forEach(x => [].concat(N[x].say || [], N[x].react || []).forEach(s => add(s.v || s.t, z))); });
      }
      const h = voT.get(e.v || t); if (h !== undefined) return h;
      const s = [...String(e.t || '').matchAll(SLOT)]; return s.length === 1 && EACH.test(s[0][1]) && c.type(id) !== 'say' ? zOf(e.lesson) : -1;
    }
    // 这几个字现在放得出录音吗（对战里藏着字的题：放不出就把字亮出来）
    const sounds = t => { if (!ready()) return true; const k = known(t), z = k ? voiceZ(k.id, k.o || t) : -1; return z >= 0 && (z < 2 || !o.pack || !!o.pack(z)); };

    /* ---------- 一条题目 ---------- */
    const itemOf = id => C().get(id);
    function wordIt(id) {
      const f = fill(id), e = itemOf(id); if (!f) return null;
      keep(f.t, id, [id], f); register([id], [f]);
      return [f.t, '', e.pic || '', { te: id, uses: [id], m: f.m, pic: !!e.pic }];
    }
    // 句子：这个回声在哪几句里；一半的时候挑没听过的（新的拼法）
    // h：给了就按它固定挑（learnLine：同一句台词每次换成同一句）
    // 课里的句子哪些离了课就没头没尾：回别人的话的（「Yes, it's my bag.」「有，在便利店旁边。」「当然可以！跟我来。」：问的那句没看见），
    // 没听清又重复半截的（「Sorry? Two dollars?」）。只在课里练，对战、岛民、收服都不用
    let ynC = null, ynS = null;
    function partial(ln, ok) {
      const c = C();
      if (ynC !== c) { ynC = c; ynS = new Set(); c.order.forEach(id => { const e = c.get(id); if (/^(say\.(yes|no)|there\.(is|isnt)|sure\.do)$/.test(e.c)) [e.t].concat(e.ok || []).forEach(x => { if (!/\{/.test(x)) ynS.add(letters(x)); }); }); }
      const t = String(ln.t), i = t.search(/[,.!?，。！？、]/), head = letters(i < 0 ? t : t.slice(0, i)), rest = i < 0 ? '' : letters(t.slice(i));
      if (rest && ynS.has(head)) return true;
      return ASKS.test(t) && (ln.uses || []).some(u => (c.get(u) || {}).c === 'fix.again') && !asked(ln, ok);
    }
    function lineFor(id, avoid, h) {
      const c = C(), k = K(), ok = new Set(taught());
      const all = c.linesOf(id, (ln, lid) => LINE_ROLES.includes(ln.role) && inLes(ln.lesson) && (ln.uses || []).every(u => ok.has(u)) && !avoid.has(lid) && !partial(ln, ok));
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
    function askFor(id, h, ok) {   // ok：教过的（一次问很多个时先算好传进来）
      const c = C(), rs = c.replies(id); if (!rs.length) return null; ok = ok || new Set(taught());
      const good = rs.map(([tid, k]) => {
        const n = (c.data.talks[tid] || {}).nodes[k];
        if (!n || !(n.say || []).length || !n.you || !heardStep(tid, k) || !c.uses(n.you).every(u => ok.has(u))) return null;   // 那段对话还没说到：哪怕字都认得，也是没上过的
        if (/\{LANG/.test((c.get(n.you) || {}).t) && ![].concat(own().LANG || []).length) return null;   // 没说过自己会什么话：「你会说英语吗？」答「我会说日语」是替他编的
        const say = saysOf(n).filter(s => (s.p || []).every(p => c.type(p[1]) !== 'item' || ok.has(p[1])) && solo(tid + '.' + s.id, n, s, ok) && alone(n, s.t)); return say.length ? { tid, k, say, you: n.you, want: [].concat(n.want || []) } : null;
      }).filter(Boolean);
      return good.length ? (h != null ? good[h % good.length] : pick(good)) : null;
    }
    // 现在有没有能单独问的（大招的按钮上写「回答问题」还是「念句子」）
    const canAsk = () => { if (!ready()) return false; const t = taught(), ok = new Set(t); return t.some(id => askFor(id, 0, ok)); };
    // 几种说法里现在说得通的：看学的人自己是哪国人、会什么话（巴西人不问「是巴西人吗」、答「不是」）；
    // 别的条件（刚才要了几个、什么颜色）单独问的时候都当没说过：要「说过两个」的不用（「两个？」答「对」），要「还没说几个」的照用（「几个？」）
    function saysOf(n) {
      const me = own(), is = (o, k) => [].concat(o[k]).some(v => [].concat(me[k]).includes(v)), keys = o => Object.keys(o || {});
      const fit = n.say.find(s => (s.if || s.ifnot) && keys(s.if).every(k => MINE.test(k) && me[k] && is(s.if, k)) && keys(s.ifnot).every(k => (MINE.test(k) ? me[k] && !is(s.ifnot, k) : !me[k] || !is(s.ifnot, k))));
      return fit ? [fit] : n.say.filter(s => !s.if && !s.ifnot).slice(0, 1);
    }
    // 离了那段对话，单独拿出来问还说得通吗（2026-12-22 模拟器上看到：「Oh no... Oh no...」标着对的是「Hi!」，要看见井边站着个找不到家的孩子才懂）。
    // 只看课里写的，拿不准的一律只在课里用：
    //   · 说了一半的（…… 收尾）、空格里填的不是人名的（整句没录）、拿来答的是一句问话的（「这是我朋友。」答「他多大了？」：要看见那个人）不要；
    //   · 答「是 / 不是」的，问的得是学的人自己的国家、语言，而且真的是 / 不是；
    //   · 问话：里面得有一句教过的问句。只有「And you?」的，前面得先说了他自己的（「I have a dog. And you?」）；
    //   · 不是问话的：照样回一句的招呼、道别、初次见面；「你会说中文！」答「会一点」，说自己的答「我也是」；报了价钱答「这么贵」「给你」。别的都不要；
    //   · SOLO（上面）：读过、通的。
    function solo(id, n, s, ok) {
      if (lost(n)) return true;   // 「再说一遍」这种归 alone 挡
      if (NOSOLO.has(id)) return false;
      const c = C(), ws = (s.p || []).map(p => p[1]), want = [].concat(n.want || [])[0] || '', a = c.uses(n.you).map(u => c.get(u).c)[0] || '', has = re => ws.some(w => re.test(w));
      if (CUT.test(s.t) || /\{(?!NAME)/.test(s.t) || voiceZ(id, s.t) < 0) return false;
      if (SOLO.has(id) && !SAYNO.test(a)) return true;
      if (ASKS.test((c.get(n.you) || {}).t)) return false;
      if (SAYNO.test(a)) {   // 「你是日本人吗？」答「不是」：得知道他是哪国人
        const mine = MINE_OF(ws), me = own(), real = mine && [].concat(me[mine[0]] || []);
        if (!mine || !real.length || real.some(x => mine[1].includes(x)) !== (a === 'say.yes')) return false;
        return SOLO.has(id) || asked(s, ok);
      }
      if (ASKS.test(s.t)) return asked(s, ok);
      const says = cs => { const L = letters(s.t); return c.order.some(x => cs.includes(c.get(x).c) && L.includes(letters(c.get(x).t))); };
      if (/^greet\./.test(want)) return says([want]);
      if (want === 'meet.reply') return says(['meet.nice', 'meet.reply']);
      if (want === 'say.little') return has(/^lang\./);
      if (want === 'me.too') return has(/^lang\./) || ws.some(w => c.type(w) === 'item' && !/^greet\./.test(c.get(w).c));
      return /^(price\.high|here\.you)$/.test(want) && has(/^n\./);
    }
    const MINE_OF = ws => { for (const [k, re] of [['COUNTRY', /^country\./], ['LANG', /^lang\./]]) { const L = ws.filter(w => re.test(w)); if (L.length) return [k, L]; } return null; };
    // 这句话里有没有一句教过的问句（回声里以问号收尾的；「再说一遍好吗」不算）。带空格的，那一格里得真的是那一类的词
    let askC = null, askL = null;
    function asked(s, ok) {
      const c = C(), L = letters(s.t);
      if (askC !== c) {
        askC = c; askL = c.order.filter(id => /[?？]\s*$/.test(c.get(id).t) && !/^fix\.(again|slow|notget)/.test(c.get(id).c)).map(id => ({ id, back: c.get(id).c === 'ask.back', cls: c.slots(id).map(x => x.replace(/\d$/, '')),
          re: [c.get(id)].concat(Object.keys(c.get(id).alt || {}).map(k => c.get(id).alt[k])).map(e => new RegExp(String(e.t).split(/\{[^}]*\}/).map(x => letters(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?'), 'u')) }));
      }
      return askL.some(q => {
        if (!ok.has(q.id) || !q.cls.every(k => { const w = c.own(k); return (s.p || []).some(p => w[p[1]]); })) return false;
        const hit = q.re.map(r => r.exec(L)).find(Boolean); if (!hit) return false;
        if (!q.back) return true;
        let pre = L.slice(0, hit.index); c.order.forEach(id => { if (/^greet\./.test(c.get(id).c)) pre = pre.split(letters(c.get(id).t)).join(''); }); return !!pre;   // 「你呢？」前面要先说了点什么，打招呼不算
      });
    }
    // 单独拿出来问、没有前情，答得只有一个意思吗：
    //   没听清、听不懂、不知道当答案的不要（「你叫……」答「再说一遍」：答名字也对）；
    //   答「对」「不对」的，问的得是一句问话；
    //   一样的问话别处要的是另一个答法的（「どこから来ましたか？」问的是朋友），只留大家都收的那一种，一样多就留先教的
    let aloneC = null, aloneT = null;
    const takesOf = n => new Set([].concat(n.want || [], n.take || [], n.you ? C().uses(n.you).map(u => C().get(u).c) : []).map(C().same));
    const lost = n => [].concat(n.want || [], n.you ? C().uses(n.you).map(u => C().get(u).c) : []).some(x => ANY.test(x));
    function alone(n, t) {
      const c = C(); if (lost(n)) return false;
      if (/^say\.(yes|no)$/.test([].concat(n.want || [])[0] || '') && !/[?？]/.test(t)) return false;   // 「好的，青的！给你！」答「不是」：要知道刚才要的是红的
      if (aloneC !== c) {
        aloneC = c; aloneT = new Map(); const T = c.data.talks || {};
        Object.keys(T).filter(x => T[x].kind === 'lesson' || T[x].kind === 'island').forEach(x => Object.keys(T[x].nodes).forEach(k => { const m = T[x].nodes[k]; if (m.you && !lost(m)) (m.say || []).forEach(s => { const L = aloneT.get(s.t) || []; L.push(m); aloneT.set(s.t, L); }); }));
      }
      const L = aloneT.get(t) || []; if (L.length < 2) return true;
      const ans = m => c.same([].concat(m.want || [])[0] || ''), votes = m => L.filter(y => takesOf(y).has(ans(m))).length;
      const top = L.slice().sort((a, b) => votes(b) - votes(a))[0];
      return n === top || takesOf(top).has(ans(n));
    }
    // 这几个字本身是哪个回声（没有空格的，男女两种写法都认）；不是就 null
    let echoC = null, echoT = null;
    function echoOf(t) {
      const c = C();
      if (echoC !== c) { echoC = c; echoT = new Map(); c.order.forEach(id => { const e = c.get(id); [e].concat(Object.keys(e.alt || {}).map(k => e.alt[k])).forEach(x => { if (x.t && !/\{/.test(x.t) && !echoT.has(x.t)) echoT.set(x.t, id); }); }); }
      return echoT.get(t) || null;
    }
    // 岛民问的那一句：full 是全名（'en.0.1.talk.a1'）。本身就是一个回声 → 算那个回声；不是 → 意思、声音是对话里那一句的
    function askIt(full) {
      const c = C(), f = fill(full); if (!f) return null;
      const id = echoOf(f.t), e = id && fill(id), p = c.get(full).p || [];
      if (e) return { id, uses: [id], f: { t: f.t, seg: f.seg, r: f.r, m: e.m, got: f.got } };
      return { id: full, uses: p.length === 1 && c.type(p[0][1]) === 'item' ? [p[0][1]] : [], f };   // 整句就是一个回声、只是标点不一样的，也记到它上面
    }
    // 问的是这几个字，回什么算对（课里每一处这样问的：想听的、也收的、别的说法、拿来答的）→ { cs: 概念, ts: 字 }
    let rightC = null, rightT = null;
    function rightTo(t) {
      const c = C();
      if (rightC !== c) { rightC = c; rightT = new Map(); Object.keys(c.data.talks || {}).forEach(tid => { const N = c.data.talks[tid].nodes || {}; Object.keys(N).forEach(k => (N[k].say || []).forEach(s => { const L = rightT.get(s.t) || []; L.push(N[k]); rightT.set(s.t, L); })); }); }
      const L = rightT.get(t); if (!L) return { cs: new Set(), ts: new Set() };
      if (L.cs) return L;
      L.cs = new Set(); L.ts = new Set();
      const add = s => {   // 有一个空格的（「{N}?」）：那一类的词都填一遍
        const m = [...String(s).matchAll(SLOT)]; if (m.length > 1) return;
        if (!m.length) { L.ts.add(letters(s)); return; }
        const all = c.own(m[0][1]); Object.keys(all).forEach(w => L.ts.add(letters(String(s).replace(m[0][0], formOf(all[w], m[0][3])))));
      };
      L.forEach(n => {
        [].concat(n.want || [], n.take || [], n.you ? c.uses(n.you).map(u => c.get(u).c) : []).forEach(x => L.cs.add(c.same(x)));
        [].concat(n.plus || [], n.you ? c.get(n.you).t : []).forEach(add);
      });
      return L;
    }
    // 单独拿出来问，分不出对错的不放在一起：同一类的（笔和包、红和蓝、挺好和累了、对和不对）；「再说一遍」「我听不清」「我不知道」「为什么问？」回什么都行，不当错的
    const ANY = /^(fix\.|say\.dontknow|cant\.hear|ask\.why$)/, KIN = [/^(say\.(yes|no|little)|sure\.)/, /^greet\.(?!bye)/, /^(thing|drink)\./, /^(colour|want\.colour)/, /^(kin|who)\./, /^(trait|look|be\.adj|very)/, /^(job|be\.job|state)\b/, /^place\./, /^(loc|turn|go)\./, /^num\./, /^feel\./];
    // 常一起用的几包
    const PACK = {
      OK: 'sure.* say.yes fine.forme no.problem accept.love dont.mind',                                                                     // 答应
      NAH: 'say.no decline.* have.plans have.party next.time put.off change.plan state.busy call.back act.wait too.early what.pity local.no_need',   // 推掉、改天
      BYE: 'greet.bye leave.later see.then next.time miss.you meet.again call.back send.message what.pity decline.soft meal.thanks',         // 分手时说的
      SOSO: 'can.how did.nothing was.bad was.adj that.better adj.* think.x very.x like.lot first.time temp.cold best.part',                   // 评价：一般吧、很难、挺好玩
      DOING: 'act.* daily.* do.* freq.* hobby.* reason.* learn.for like.* dislike.x want.do plan.* can.* cant.x lets.* must.x join.x how.about on.day every.day at.time go.to work.at',   // 说自己做什么、想做什么
      PAST: 'was.* went.to did.* didnt.x saw.x ate.x bought.x so.x best.part lost.* found.it remember.x',
      UNWELL: 'feel.* hurt.* im.* state.busy',
      WHEN: 'time.* part.morning part.afternoon part.evening day.* month.* date.* today.is on.day in.min at.time event.at seq.* local.days_1_5 local.days_6_10 local.weekend local.mybirthday local.whichdate local.night',
      SHOP: 'have.booking want.book table.for call.staff order.* to.go invite.* how.about',                                                  // 进门、到前台说的
    };
    const told = s => new RegExp('^(?:' + String(s).replace(/[A-Z]{2,}/g, k => PACK[k]).split(' ').map(x => (x === '*' ? '.+' : x.replace(/\./g, '\\.').replace(/\*$/, '.+'))).join('|') + ')$');
    const akin = (a, b) => KIN.some(k => k.test(a) && k.test(b));
    // 课里只写想听哪一种，别的回法平常说话也通（「Hi!」回「How are you?」，「二十块！」回「可以扫码吗？」）：答的是左边这种，右边这些不当错的
    const ALSO = [
      [/^greet\.(?!bye)/, /^(ask\.(how|name|back|from)|tell\.name|meet\.nice|feel\.|me\.too)/],
      [/^greet\.bye/, /^(greet|leave|say|thanks)\./],
      [/^meet\./, /^(tell\.name|say\.thanks|thanks\.|me\.too|ask\.|greet\.)/],
      [/^feel\./, /^(tell|ask|have|state|greet)\.|^(me\.too|say\.thanks)/],
      [/^say\.yes/, /^(want|say|thanks|sure|num|tell|here|that)\./],
      [/^(say\.no|there\.isnt)/, /^(tell|he|want|say|thanks|there|loc|thing|drink|colour)\./],
      [/^(say\.thanks|thanks\.)/, /^(say|thanks|here|price|pay|num|that|leave|ask|sure|come|want)\.|^(tell\.price|greet\.bye)/],
      [/^(say\.little|tell\.speak)/, /^(say|thanks|sure)\.|^(tell\.speak|me\.too)/],
      [/^me\.too/, /^(feel|greet|meet|tell|say|ask)\./],
      [/^(ask\.|that\.is)/, /^(ask|that|this|tell|he|greet|meet|say|kin|who|my|loc|have|be|at|there|come|thanks|show|thing|drink|colour)\./],
      [/^(tell\.price|price\.|here\.|that\.all)/, /^(say|thanks|here|price|pay|ask|num|want|that|there|thing|drink|colour)\.|^tell\.price/],
      [/^want\.n/, /^(num|want|that|family|thing|drink)\./],
      [/^(family|have|kin)\./, /^(num|kin|have|family|ask|say|that|this|meet|greet|my|local)\.|^(me\.too|tell\.name)/],
      [/^(tell\.(name|hisname)|my\.friend|this\.is)/, /^(who|kin|that|this|tell|be|job|trait|very|look|my|he|local|state|at)\./],
      [/^(be|trait|look|job)\./, /^(be|trait|very|look|job|state|at|feel|colour|tell)\./],
      [/^loc\./, /^(loc|turn|go|place|come|there|show|ask)\./],
      [/^sure\./, /^(say|sure|come|ask|thanks|greet|meet|go|turn|loc)\.|^tell\.name/],
      // 2026-12-22 把每种问话能配上的错的选项全列出来读了一遍（tools/teach/ask-check.js --wrong），又挑出来的
      [/^greet\./, /^(ask|meet|feel|this|that|my|excuse|im|thanks|sure|leave|come|here)\.|^(say\.thanks|tell\.name|me\.too)/],   // （「不客气」接不上「你好」，是个客气又看得出不对的错选项，留着） 「晚上好！我是船长。」回「请多关照」「你会说英语吗？」
      [/^meet\./, /^(this|my|leave|sure|feel|come|here)\./],
      [/^me\.too/, /^(this|im|sure|come)\./],                                        // 「我会说英语！」回「我迷路了」
      [/^feel\./, /^(meet|say|sure|thanks|im)\./],                                  // 「暑いですね！」回「いいえ」
      [/^(say\.little|tell\.speak)/, /^(ask|greet|meet|feel)\./],                    // 「你会说中文！」回「很高兴认识你」「你呢？」
      [/^(say\.no|local\.no_need)/, /^(ask|price|pay|sure|here|that|feel|me)\./],     // 「要水吗？」回「多少钱？」「就这些。」
      [/^(say\.thanks|thanks\.)/, /^(feel|me|local|excuse|im)\./],                  // 「りんごをどうぞ！」回「すみません」
      [/^(tell|he)\.from/, /^(place|at|loc)\.|^ask\.(back|from|isfrom)/],
      [/^tell\.name/, /^ask\.(back|hisname)/],
      [/^(price|here|tell\.price)/, /^(sure|feel|local)\.|^greet\.bye/],             // 「六块钱。」回「当然」
      [/^want\.n/, /^(say\.little|price\.|there\.isnt|have\.not)/],                             // 「要几个？」回「没有」
      [/^(have|family)\./, /^want\.n|^there\.isnt|^tell\.(hisname|age)/],            // 「你有兄弟姐妹吗？」回「没有。」
      [/^(be|trait|look|job)\./, /^(who|kin|place|my|this|that)\.|^there\.isnt/],                 // 「お仕事は？」回「学校」
      [/^loc\./, /^(im|me|meet|sure|at)\./],                                         // 「车站在哪里？我是新来的！」回「我也是」
      [/^sure\./, /^(state|feel|im|me|here|local|leave|excuse|show)\.|^(tell\.speak|there\.isnt)/],   // 「能帮我一下吗？」回「忙」
      // 2026-12-23 复查又挑出来的
      [/^thanks\.much/, /^(show|meet)\./],                                          // 指完路要走了，回「在地图上的哪儿？」「很高兴认识你」
      [/^want\.n/, /^ask\.(price|total)|^tell\.age|^local\.(ages|count_things)/],   // 「要几个？」先问「多少钱？」；日语「いくつですか？」也是问几岁，「ひとつ、ふたつ……」也算在答
    ].concat([
      // 2026-12-23 四个人把十三座岛的问话配错的选项全读了一遍。大写的是下面 PACK 里的一包，x.* 是这一类全算；左边是答的，右边是说出来也通的
      ['*', 'excuse.me say.sorry ask.back'],                                          // 「不好意思？」「对不起……」「你呢？」：差不多哪句都接得上
      ['greet.hello greet.morning greet.evening', 'phone.this SHOP BYE wish.* need.for show.map ever.been lets.go want.* ticket.to too.early late.reason'],   // 「晚上好！」回「喂，我是 Ana」「两位」「我有预订」
      ['greet.bye thanks.much', 'BYE NAH time.* in.min no.problem fine.forme story.react invite.polite shout.careful go.* seq.after day.weekend did.nothing just.come do.work found.it turn.* act.cross wish.congrats meal.full plan.do lets.go'],   // 「再见！」回「到时候见」「路上小心」；「往前走……再见！」回「找到了」
      ['meet.reply', 'BYE OK im.* invite.* tell.* phone.this say.welcome that.is kin.* he.from be.job first.time lets.* did.meet meet.* wish.congrats live.in job.status like.lot'],
      ['feel.good', 'SOSO PAST OK SHOP do.* freq.* want.* plan.do lets.* every.day job.status work.at be.adj trait.kind wx.* hurt.* meal.full decline.soft what.pity phone.this local.retired local.mybirthday drink.water'],   // 「最近怎么样？」回「一般吧」「我头疼」「在找工作」
      ['say.little tell.speak me.too', 'SOSO OK NAH do.* can.* cant.x want.do lets.* go.to freq.* every.day like.* learn.for reason.* there.isnt story.react im.* tell.* he.from live.in ever.been job.status work.at have.kin with.x place.home here.you wish.congrats show.map invite.* phone.this this.is that.all send.message thanks.* must.x rule.dont act.sit daily.bed how.about hurt.*'],   // 「你会说中文！」回「不太会」「我在学」；「我有点累」回「坐下」「我头疼」
      ['tell.name', 'phone.this did.meet ask.name ask.speakto ask.who give.this meet.nice me.too'],   // 「喂，我是 Ana」就是在报名字；「我叫 Tim，你呢？」回「你叫什么？」
      ['tell.from he.from', 'live.in ever.been tell.speak was.at went.to work.at go.to ask.who ask.which me.too'],
      ['say.no', 'OK NAH im.ok meal.full order.* food.* ever.been my.friend live.in kin.* can.how like.lot'],   // 「要水吗？」回「我吃饱了」「都可以」
      ['say.yes sure.do sure.yes accept.love too.early', 'OK NAH WHEN can.* cant.x lets.* must.x plan.* how.about do.* want.do hurt.* its.closed freq.* did.nothing im.* go.to with.x like.lot meet.at BYE'],   // 能不能、要不要、方便不方便：答应、推掉、改时间、说有事都通
      ['say.yes sure.do', 'rule.* not.may call.* helper.* take.no have.* need.for lost.my want.book after.that phone.this story.react ask.ok'],                // 「能帮我一下吗？」回「快叫医生」「请排队」
      ['sure.yes', 'SOSO DOING rule.dont not.may at.home have.party come.with'],                                  // 「要不要下棋？」回「好玩」「我不会」
      ['accept.love too.early', 'ask.* say.* thanks.* feel.* have.* want.* num.* go.again bring.x come.with invite.polite me.too work.at table.for price.high that.* it.leaves late.reason'],
      ['date.on', 'WHEN ask.birthday tell.age'],                                                        // 「什么时候？」：钟点、星期、月份都算答了时间
      ['late.reason', 'PAST UNWELL SOSO DOING its.* it.leaves have.* wx.* because.x go.* too.early ask.time say.little no.problem kin.* time.oclock time.min at.home place.home with.x in.min seq.after call.for change.at ask.far'],   // 「为什么迟到？」什么理由都算
      ['diet.own cant.eat taste.good', 'SOSO OK UNWELL food.* drink.water order.* meal.* taste.* want.x ate.x cant.* can.x do.not freq.* tell.this say.* me.too ask.* there.isnt thing.animal need.x bought.x bring.x call.staff to.go bill.notorder that.all'],   // 吃的：说喜欢、说吃不了、点别的、问里面有什么
      ['taste.good', 'diet.own thanks.* here.you price.high its.broken what.pity go.again trait.* be.adj dislike.x wx.* because.x'],
      ['table.for', 'num.* family.n want.n order.* for.nights with.x my.friend kin.* who.* have.* want.book ticket.* ask.* to.go loc.inside act.wait act.friends at.time dont.mind price.high that.all say.* thanks.* feel.* im.late phone.this this.is tell.name call.staff local.count_things'],   // 「几位？」：带数的、说跟谁来的、「我有预订」
      ['want.n for.nights', 'table.for for.nights order.* times.day ticket.* food.* need.x OK feel.good im.ok tell.price have.kin bought.x bring.x cloth.* say.* here.you ask.* meal.full just.come pay.card who.*'],      // 「要几个？」回「两位」「两份」「都行」
      ['for.nights', 'num.* day.* time.thisweekend call.back send.message phone.this want.* have.booking'],
      ['want.x', 'dont.mind ticket.* want.* ask.* have.booking that.better price.high colour.* table.for feel.good'],
      ['family.n have.kin', 'table.for with.x can.how price.high adj.big adj.small think.x who.* OK order.unit story.react like.* thing.animal'],
      ['have.kin', 'it.has at.home be.* very.x look.longhair he.from dislike.x feel.* im.ok tell.* diet.own'],
      ['loc.*', 'act.cross act.wait take.no get.off change.at lets.go must.x how.about go.by in.min found.it here.you say.welcome its.closed first.time no.problem what.pity it.leaves was.at went.to work.at live.in lost.where rule.dont ticket.to greet.* tell.name tell.from phone.this this.is'],   // 「车站在哪儿？」回「坐八路」「过马路」「关门了」
      ['here.you price.high', 'SOSO OK NAH order.* ticket.* to.go bill.notorder meal.* leave.later see.then im.ok lost.* taste.* story.react what.pity food.* need.x tell.this give.this its.broken how.about call.staff wish.congrats take.no meet.reply too.early greet.*'],   // 报了价：「没问题」「下次吧」「我钱包丢了」
      ['pay.me', 'OK NAH that.* say.* here.you tell.price price.high pay.* ask.* call.staff'],         // 「可以分开付吗？」回「当然可以」「一共多少钱？」
      ['can.x like.x join.x on.day', 'SOSO DOING OK NAH say.* feel.*'],                                 // 「你喜欢运动吗？」回「我经常游泳」「一般吧」「好主意」
      ['join.x', 'colour.* want.* there.isnt'],                                                         // 「哪个？」回「红色的」「都可以」
      ['on.day was.at went.to', 'PAST DOING UNWELL place.* loc.* at.* go.* with.x have.* event.at meet.at come.with it.leaves job.status its.broken late.reason there.isnt me.too after.that in.end seq.after wx.* ask.when feel.good time.lastweek ever.been'],   // 「你去哪儿了？」「昨天做什么了？」：地方、做了什么、「在家」都是答案
      ['say.thanks', 'no.problem fine.forme like.* taste.* act.eat meal.* cant.eat next.time ate.x order.* adj.* very.x trait.kind was.adj think.x best.part meet.* miss.you thing.gift decline.soft invite.polite'],          // 「谢谢！这个苹果给你！」回「真甜」「我吃饱了」
      ['be.job', 'act.* hobby.* reason.*'],
      ['trait.tall', 'adj.* it.has like.* dislike.x can.* cant.x freq.* work.at do.* think.x taste.sweet'],   // 「妈妈是什么样的人？」回「很有意思」「她常唱歌」
      // 同一天又有两个人各抽几百道真的题读出来的
      ['feel.good', 'can.* cant.x act.wait leave.later here.you'],                                      // 「最近怎么样？」回「我不能上班」；「暑いですね！」回「お気をつけて」
      ['greet.hello greet.morning greet.evening', 'wx.*'],                                              // 「早上好！」回「今天有太阳」
      ['family.n', 'very.x'], ['say.little tell.speak', 'job.* be.job'],                                // 「家族は？」回「とても小さいです」；「你会说中文！」回「我是老师」
      ['sure.yes', 'have.booking invite.*'], ['like.x', 'me.too'], ['say.no', 'to.go need.x'],          // 「下棋吗？」回「你要来吗？」；「喜欢运动吗？」回「我也是」；「要水吗？」回「打包」
    ].map(r => r.map(told)));
    const alsoFits = (a, b) => ALSO.some(([k, v]) => k.test(a) && v.test(b));
    // 问话里还有一半是别的话（「你好！你的生日……？」「我叫 Costa。你是哪里人？」），回那一半也通：[那一半说的是什么, 回什么]
    const HALF = [
      ['greet.hello greet.morning greet.evening', 'greet.hello greet.morning greet.evening meet.* phone.this ask.how'],
      ['greet.bye', 'BYE greet.*'], ['meet.nice meet.reply', 'meet.* tell.name'], ['who.*', 'tell.name tell.from tell.speak tell.hisname meet.* be.job'],
      ['say.thanks thanks.much', 'say.welcome no.problem did.nothing local.no_need invite.polite just.come'], ['fix.again say.sorry', 'no.problem im.ok'],
    ].map(r => r.map(told));
    // 只有这一句问话才成立的（编号不带语言，几门课的同一句一起管）
    const HERE = [
      [/^7\.big\.a/, 'bring.x need.x wish.* food.cake story.react pay.me'],                            // 「我要办派对！能帮我吗？」
      [/^7\.5\.talk\.c/, 'give.this shout.careful wish.* thing.gift its.* wx.* temp.cold adj.difficult come.with ask.*'],   // 「可以打开吗？」：送礼时的话，没看见礼物的会当成开窗
      [/^9\.3\.talk\.a/, 'act.* invite.* loc.* come.with my.friend kin.* table.for ask.* shout.careful ticket.kind feel.good state.busy me.too this.is'],   // 「可以坐这儿吗？」：「请坐」「有人」「一起吧」
      [/^10\.big\.b/, 'call.staff ask.menu ask.recommend ask.drink ask.have im.* cant.eat diet.own feel.hungry pay.me take.x'],   // 「好！请坐！想喝点什么？」：先点菜、说忌口也通
      [/^11\.big\.a/, 'this.is ask.speakto ask.name ask.who ask.that ask.ok ask.whereyou ask.help tell.* cant.hear shout.help my.friend that.is im.*'],   // 「喂？哪位？」：找人的、反问的
      [/^7\.1\.talk\.d/, 'my.friend this.is that.is he.from there.isnt ask.who'],                     // 「你朋友呢？生日是什么时候？」
    ].map(([k, v]) => [k, told(v)]);
    // 问的那句里有哪几样（回声；字够长的照字找，短的「Hi」会撞上 this、his）
    let inC = null, inT = null;
    function inside(s) {
      const c = C(); if (inC !== c) { inC = c; inT = new Map(); } let L = inT.get(s.t); if (L) return L;
      const q = letters(s.t); L = uniq((s.p || []).map(p => (/^who\./.test(p[1]) ? p[1] : (c.get(p[1]) || {}).c)).concat(c.order.filter(x => HALF.some(([k]) => k.test(c.get(x).c)) && letters(c.get(x).t).length > 4 && q.includes(letters(c.get(x).t))).map(x => c.get(x).c)).filter(Boolean));
      inT.set(s.t, L); return L;
    }
    // 空格里不是每个词都像话：几点只有 1–12，「我尾巴疼」「我丢了牛奶」「你明天做了什么」一看就是假的，等于白送一个错的选项
    // [哪几条, 哪一类空格, (词, 第二个空格是 2, 哪门课) → 不要]
    const top = m => w => +w.slice(2) > m, ODD = [
      [/^/, 'N', (w, n, l) => w === 'n.1' || (l === 'es' && /[02-9]1$/.test(w))],                       // One dollars、uno noches、ochenta y uno monedas：单数、阴阳性对不上
      [/^(time\.(oclock|half)|at\.time|event\.at|meet\.at|it\.leaves|ask\.isok)$/, 'N', top(12)], [/^time\.min$/, 'N', (w, n) => top(n ? 59 : 12)(w)], [/^in\.min$/, 'N', top(59)],
      [/^date\./, 'N', (w, n, l) => top(l === 'zh' && !n ? 12 : 28)(w)], [/^(times\.day|for\.nights|table\.for|family\.n|order\.unit|want\.n)$/, 'N', top(10)], [/^(tell\.age|take\.no)$/, 'N', top(99)],
      [/^/, 'PLACE', (w, n, l) => /^(place\.home|loc\.)/.test(w) || (l === 'zh' && w === 'place.mountain')],    // the home、我去外面、在山上前面
      [/^(event\.at|ticket\.to|change\.at|ask\.whichbus|work\.at|remember\.x|best\.part|ask\.tellme|so\.x|lets\.go|how\.about|meet\.at)$/, 'PLACE', w => w === 'place.toilet'],   // 派对在洗手间、到洗手间的票
      [/^(that\.is|be\.adj)$/, 'KIN', w => /^kin\.(dog|cat)$/.test(w)], [/^have\.not$/, 'KIN', w => /^kin\.(mother|father)$/.test(w)],   // 那是我狗、我狗很高；我没有妈妈
      [/^taste\.too$/, 'TASTE', w => w === 'taste.good'],                                                 // 太好吃了：说的是夸，不是「太……了」
      [/^go\.by$/, 'VEHICLE', w => w === 'vehicle.on-foot'], [/^(hurt|need)\./, 'BODY', w => w === 'part.tail'], [/^be\.adj$/, 'TRAIT', w => /^adj\./.test(w)],
      [/^its\.broken$/, 'THING', w => !/^thing\.(phone|camera|charger|key|pen|toy)$/.test(w)], [/^lost\.my$/, 'THING', w => !/^thing\.(?!animal)/.test(w)],
      [/^(want|need|bring|take|bought)\.x$|^ask\.have$/, 'THING', w => w === 'thing.animal'],            // 请给我动物、我带动物吧
      [/^ask\.did$/, 'WHEN', w => !/yesterday|lastweek/.test(w)], [/^ask\.plan$/, 'WHEN', w => /yesterday|lastweek|now/.test(w)],
      [/^(ask\.can|can\.x|cant\.x)$/, 'ACT', w => !/^act\.(play|dance|swim|sing)$/.test(w)],                // 你会过马路吗、我会睡觉：会不会的只问本事
      [/^(on\.day|freq\.(often|sometimes|always)|do\.not|ask\.whendo|at\.time)$/, 'ACT', (w, n, l, y) => /^act\.(sit|wait|cross|photo)$/.test(w) || (!/^(ask\.whendo|at\.time)$/.test(y) && /^(daily\.(getup|bed)|act\.eat)$/.test(w))],   // 星期六我过马路、我总是起床（几点起床是通的）
      [/^(seq\.(after|before)|how\.about)$/, 'ACT', (w, n, l) => l === 'en' && w === 'reason.travel'],       // before travel、How about travel?：这个词没有 -ing 的样子
      [/^(ask\.want|how\.about)$/, 'ACT', w => /^(daily\.(getup|bed)|act\.(cross|sit|wait)|do\.work)$/.test(w)],   // 你想不想起床、过马路怎么样
      [/^(ask\.(want|can)|lets\.x)$/, 'ACT', (w, n, l) => l === 'es' && /getup|bed|sit|friends/.test(w)],   // ¿Quieres levantarme?：问对方却说成自己
    ];
    // 问的是这一句（a 是 askFor 给的，s1 是里面的一种说法）：哪些回声能当错的。给一个回声，能当就是填好空格的 { t, m }，不能就是 null
    function wrongOf(id, a, s1, q, af) {
      const c = C(), ql = letters(q), R = rightTo(s1.t), mine = c.uses(a.you).map(u => c.get(u).c), hopes = uniq(mine.concat(a.want)), part = inside(s1), at = (a.tid + '.' + s1.id).slice(c.lang.length + 1);
      const more = HALF.filter(r => part.some(x => r[0].test(x))).concat(HERE.filter(r => r[0].test(at))).map(r => r[1]), am = mkey(af.m), al = letters(af.t);
      return x => {
        const e = c.get(x), y = e.c;
        if (x === id || c.tiny(x) || ANY.test(y) || LIST.test(y) || R.cs.has(c.same(y)) || mine.some(m => akin(m, y)) || hopes.some(m => alsoFits(m, y)) || more.some(r => r.test(y))) return null;
        const f = fill(x), l = f && letters(f.t);
        return !f || /___/.test(f.t) || l === al || R.ts.has(l) || ql.indexOf(l) >= 0 || (f.m && mkey(f.m) === am) ? null : f;   // 填不上空格的（没说过住在哪座城市）、问的那句里本来就有的，不当错的
      };
    }
    // 先定问哪一句、答什么（挑题的时候要看是不是刚问过、是不是照着念就对），错的选项后面再配
    function askOne(id, h, ok) {
      const a = askFor(id, h, ok); if (!a) return null;
      const s1 = h != null ? a.say[h % a.say.length] : pick(a.say), Q = askIt(a.tid + '.' + s1.id), af = fill(a.you);
      return Q && af ? { a, s1, Q, af } : null;
    }
    // 这个回声是不是孤零零一个词
    const bare = x => { const e = C().get(x), t = String(e.t).trim(); if (/[!！?？]$/.test(t) || SAYS.test(e.c)) return false; return e.kind === 'word' || !STOP.test(t) || (!cjk(t) && !/\s/.test(t)) || (e.kind !== 'frame' && WORDY.test(e.c)); };
    // 词拿来当错的选项：写成一句的样子（a pen → A pen.）
    function dress(f) {
      const t = STOP.test(f.t) ? f.t : f.t + (cjk(f.t) ? '。' : '.'), seg = (f.seg || []).slice(), n = seg.length - 1; if (cjk(t) ? t === f.t : up(t) === f.t) return f;
      if (n >= 0 && t !== f.t) seg[n] += t.slice(f.t.length); if (n >= 0 && !cjk(t)) seg[0] = up(seg[0]);
      return Object.assign({}, f, { t: cjk(t) ? t : up(t), seg });
    }
    function dlgIt(id, pool, h, ok, pre) {
      const c = C(), one = pre || askOne(id, h, ok); if (!one) return null; const { a, s1, Q, af } = one;
      const q = Q.f.t, uses = c.uses(a.you), can = wrongOf(id, a, s1, q, af);   // you 可以是一句话：记到它用的那个回声上
      // 错的两个：先从教过的里挑，不够再拿最近的没教过的凑（一批 18 个，只当错的选项）。长短差不多、一样是整句的先挑——光看长短就猜得出哪个对，等于没考。
      // 对的是整句的时候，孤零零的词最多放一个（「我还好。」和「笔。」「包。」放在一起，不用懂也挑得出来），有得挑就一个都不放
      const others = [], seen = new Set([letters(af.t)]), ms = new Set([mkey(af.m)]);
      const wide = x => memo(sizeOf, x), at = c.get(a.you).t, w0 = wide(at);
      const off = t => { const w = wide(t), r = Math.max(w, w0) / Math.max(1, Math.min(w, w0)); return (r <= 1.6 || Math.abs(w - w0) < 3 ? 0 : r <= 2.5 ? 1 : 2) + (STOP.test(t) === STOP.test(at) ? 0 : 1) + 1.4 * rng(); };   // 加一点随机：别老是那两个
      const lone = c.type(a.you) === 'item' && bare(a.you), hi = uses.some(u => /^greet\.(hello|morning|evening)$/.test(c.get(u).c));   // 打招呼的：先挑「不客气」，客气、可是接不上
      const more = (L, max) => { for (const [x] of L.map(x => [x, off(c.get(x).t) - (hi && c.get(x).c === 'say.welcome' ? 2 : 0)]).sort((x, y) => x[1] - y[1])) {
        if (others.length >= 2) return;
        const b = bare(x); if (b && others.filter(o => o.b).length >= max) continue;
        const f = can(x), l = f && letters(f.t); if (!f || seen.has(l) || (f.m && ms.has(mkey(f.m)))) continue;
        seen.add(l); if (f.m) ms.add(mkey(f.m)); others.push({ id: x, b, f: b && !lone ? dress(f) : f, f0: f });
      } };
      more(pool, lone ? 2 : 0); if (others.length < 2) more(pool, 1);
      if (others.length < 2) { const has = new Set(pool), rest = c.order.filter(x => !has.has(x)); for (const max of [0, 2]) for (let i = 0; others.length < 2 && i < rest.length; i += 18) more(rest.slice(i, i + 18), max); }
      if (others.length < 2) return null;
      const wrong = others.map(x => x.f.t);
      keep(q, Q.id, Q.uses, Q.f); keep(af.t, a.you, uses, af);
      others.forEach(x => { if (x.f !== x.f0) keep(x.f.t, x.id, null, x.f0); });   // 打扮过的（A pen.）点一下要念：录音是「a pen」那一段
      register([a.you, Q.id].concat(others.map(x => x.id)), [af, Q.f].concat(others.map(x => x.f)));   // 错的也登记：别的课靠它标读音、认得出是课里的句子
      return [q, af.t, wrong, { te: a.you, uses: uses.slice(), m: Q.f.m, am: af.m }];
    }
    // 查的工具用（ask-check.js --wrong）：这一问的第 k 种说法，全部能当错的 → [[回声, 字]]
    function wrongsFor(id, h, ok, k) {
      const a = askFor(id, h, ok), s1 = a && a.say[k || 0], Q = s1 && askIt(a.tid + '.' + s1.id), af = Q && fill(a.you); if (!af) return [];
      const can = wrongOf(id, a, s1, Q.f.t, af); return C().order.map(x => [x, can(x)]).filter(x => x[1]).map(([x, f]) => [x, f.t]);
    }

    // 课里标了容易混的一对
    const clash = (a, b) => { const x = C().get(a) || {}, y = C().get(b) || {}; return (x.clash || []).includes(b) || (y.clash || []).includes(a); };

    let folk = [];   // 前几个村民问过的
    // 能单独问的不多（一座岛三四句），「最近两节」里常常一句都没有：问话的「最近」按最近三座岛算，不然老是第一座岛的「你叫什么？」「你好！」
    function newAsks(can) {
      const c = C(), z = new Map(can.map(id => [id, Math.max(...c.replies(id).map(([tid, k]) => (heardStep(tid, k) ? +tid.split('.')[1] : 0)))])), top = Math.max(0, ...z.values());
      return top > 2 ? can.filter(id => z.get(id) > top - 3) : recentIds();
    }
    /* ---------- 挑干扰项的那一包：words ≥ 3、sents ≥ 4，意思都不一样；dlgs 只放教过、能单独问的，可以是空的（revPick 给的那份只有问的那一条） ---------- */
    // 教过的排在前面；教过的不够数时拿最近的没教过的凑（只给当错的选项用），这些在 it[3] 上标 pad：
    // 不许拿来问、不许拿来说（asks 只给教过的那几个下标），答对了也不记进记忆（idsOf 给空）
    function pack(first) {
      const c = C(), t = taught(), tset = new Set(t), byM = new Set(), byQ = new Set(), d = { words: [], sents: [], dlgs: [] };
      const mOf = it => mkey((it[3] && it[3].m) || it[0]), tkey = x => memo(letters, x[0]) || x[0], same = (a, b) => tkey(a) === tkey(b);
      // 课里标了容易混的一对（「谢谢」和「太谢谢你了」）不放进同一包：当错的选项说不清
      const mixed = (a, b) => clash(a[3].te, b[3].te);
      // 正在问「你好！我叫 Ana。」，错的选项里不放「你好！」「我叫 Omar。」（反过来也一样）：听见的那句里真的有它
      const Q = first && first.kind !== 'dlg' ? first.it : null, part = it => { if (!Q || it === Q) return false; const a = Q[3].uses, b = it[3].uses; return a.every(u => b.includes(u)) || b.every(u => a.includes(u)); };
      const put = (L, it) => {
        if (!it) return false;
        const m = mOf(it), near = L === d.dlgs ? L : d.words.concat(d.sents), ms = L === d.dlgs ? byQ : byM;   // 听的题从词和句子里一起挑，两边都不能重；问答另外算（词里已经有「你好」，不挡着问「你好！」）
        if (ms.has(m) || (L !== d.dlgs && part(it)) || near.some(x => same(x, it) || (L !== d.dlgs && (mixed(x, it) || nearly(it[3].m, x[3].m))))) return false;
        ms.add(m); L.push(it); return true;
      };
      const pad = (id, it) => (it && !tset.has(id) ? it.slice(0, 3).concat([Object.assign({}, it[3], { pad: 1 })]) : it);
      if (first) put(first.kind === 'dlg' ? d.dlgs : first.kind === 'word' ? d.words : d.sents, first.it);
      const near = c.order.slice().sort((a, b) => (tset.has(b) - tset.has(a)) || (c.at(a) - c.at(b)));
      for (const id of near) { if (d.words.length >= 6) break; if (isSmall(itemOf(id))) put(d.words, pad(id, wordIt(id))); }
      for (const id of near) { if (d.sents.length >= 6) break; if (!isSmall(itemOf(id)) || d.sents.length < 4) put(d.sents, tset.has(id) ? sentIt(id) : (() => { const f = fill(id); return f ? [f.t, '', '', { te: id, uses: [id], m: f.m, pad: 1 }] : null; })()); }
      if (first) return d;   // 对战里只拿问的那一条，不用再配三个
      // 问答三个：到期的、最近几座岛的先来（以前从头数，村民老师、雕像永远只问第一座岛最早的那三句）；照着念就对的（「你好！」答「你好！」）最多一个，不够数才补
      const can = t.filter(id => !!askFor(id, 0, tset)), wait = []; let par = 0;
      const all = can.length ? K().pick({ want: 'say', n: can.length, pool: can, avoid: [], recent: newAsks(can), mix: MIX, rng }) : [], w = Math.max(9, Math.ceil(all.length / 3));
      for (const id of shuffle(all.slice(0, w)).concat(all.slice(w))) {   // 排在前面的那一拨里随便挑，刚说过的（前几个村民）放后面
        if (d.dlgs.length >= 3) break; const p = askOne(id, null, tset); if (!p) continue;
        const e = parrot(p.Q.f.t, p.af.t); if ((e && par) || folk.includes(p.Q.f.t)) { wait.push([id, p, e]); continue; }
        if (put(d.dlgs, dlgIt(id, t, null, tset, p)) && e) par++;
      }
      for (const last of [false, true]) for (const [id, p, e] of wait) {   // 不够三个，从放后面的里补：还是先挑不重样的，实在没有才两句都照着念
        if (d.dlgs.length >= 3) break; if (!last && e && par) continue;
        if (put(d.dlgs, dlgIt(id, t, null, tset, p)) && e) par++;
      }
      folk = folk.concat(d.dlgs.map(x => x[0])).slice(-9);
      return d;
    }
    // 一份里能拿来问、拿来说的（教过的）是哪几个下标；一个都没有就是空的（岛民只打招呼，不出题）
    const asks = L => (Array.isArray(L) ? L.map((it, i) => (it && !(it[3] && it[3].pad) ? i : -1)).filter(i => i >= 0) : []);
    const srcs = []; let srcN = 0;
    function remember(d) { const n = ++srcN; srcs.push({ n, d }); while (srcs.length > KEEP) srcs.shift(); return 'te:' + n; }
    const listOf = (d, kind) => (kind === 'word' ? d.words : kind === 'sent' ? d.sents : d.dlgs);

    /* ---------- 换掉的函数 ---------- */
    // revPick(kind, z, used, opt) → { q, it, d, fresh? }。只有 opt.def 时可以是 null。
    // 要大招（dlg）、可是教过的里没有一句能单独问的：给一句要说的（q.kind 是 'sent'），不拿没教过的问，也不拿问的那句当答的那句
    // 听着答的（def、soft，和 opt.ear：说不了、一定会改成听的）只出有录音的
    // used：这一场出过的，没出过的先出；都出过了，隔得最久的先来（别刚问完又问一遍）。大招问过的另外记（dq: 哪个回声，dt: 问的那几个字——
    // 「你会说英语吗？」有两种答法，是两个回声，也只问一遍）：小招练过「你好」，不挡着大招问「你好！」。
    // 以前只告诉挑的那边「这些出过」，可是要它把一池子全排出来，出过的照样排在前面——同一场里大招常常问两遍一样的（2026-12-23）
    // 上一场大招问过的几句：这一场往后放（材料少的时候，两场挨着老问同两句）。换了一个 used 就是新的一场
    let usedWas = null, askedNow = new Set(), askedLast = new Set(), shyNow = false;
    // 大招挑一句：分几等，越小越先——没问过的 0；照着念就对的，学得多了以后十场里有六场先让一让 +1；上一场刚问过 +2；这一场已经有过一句照着念就对的 +4；这一场问过的 8
    function askPick(order, used, t, ok, heard) {
      if (used !== usedWas) { usedWas = used; if (askedNow.size) askedLast = askedNow; askedNow = new Set(); shyNow = rng() < .6; }
      const shy = shyNow && t.length > 20; let best = null, at = 99;
      for (const id of order) {
        for (let i = 0; i < 2 && at; i++) {
          const p = askOne(id, null, ok); if (!p) break; const q = p.Q.f.t; if (!heard(p.a.you, q)) continue;
          const e = parrot(q, p.af.t), n = used.has('dt:' + q) ? 8 : (e && used.has('d=') ? 4 : 0) + (askedLast.has(q) ? 2 : 0) + (e && shy ? 1 : 0);
          if (n >= at) continue; const it = dlgIt(id, t, null, ok, p); if (it) { best = { id, it, e }; at = n; }
        }
        if (!at) break;
      }
      if (best) { used.add('dt:' + best.it[0]); if (best.e) used.add('d='); askedNow.add(best.it[0]); }
      return best;
    }
    function revPick(kind, z, used, opt) {
      if (!ready()) return old.revPick ? old.revPick(kind, z, used, opt) : null;
      used = used || new Set(); opt = opt || {};
      const c = C(), k = K(), t = taught(), hear = !!(opt.def || opt.soft || opt.teach);
      const fits = kind === 'word' ? id => isSmall(itemOf(id)) : id => !c.tiny(id) && (c.linesOf(id).length > 0 || !isSmall(itemOf(id)));
      const TAG = kind === 'dlg' ? 'dq:' : 'te:', avoid = [...used].filter(x => x.startsWith(TAG) && !/^te:\d/.test(x)).map(x => x.slice(3)), last = new Map(avoid.map((x, i) => [x, i]));
      const order = [], lately = x => (last.has(x) ? last.get(x) : -1);
      const ok = new Set(t), pool = t.filter(kind === 'dlg' ? id => !!askFor(id, 0, ok) : fits);
      if (pool.length) order.push(...k.pick({ want: hear ? 'hear' : 'say', n: pool.length, pool, avoid, recent: kind === 'dlg' ? newAsks(pool) : recentIds(), mix: MIX, rng }).sort((a, b) => lately(a) - lately(b)));
      if (!order.length && opt.def) return null;
      // 这一类一个教过的都没有：最近两节 → 教过的 → 第 0 座岛的求助的话
      if (!order.length) order.push(...uniq(recentIds().concat(t, help0())));
      const loud = (te, x) => !(hear || opt.ear) || voiceZ(te, x) >= 0, heard = it => !it || loud(it[3].te, it[0]);
      const make = id => { for (let i = 0; i < 4; i++) { const it = kind === 'word' ? wordIt(id) : sentIt(id, new Set(avoid)); if (heard(it)) return it; } return null; };   // 一个回声有好几句：这句没录音就换一句
      let id = null, it = null;
      if (kind === 'dlg') { const b = pool.length ? askPick(order, used, t, ok, loud) : null; if (b) ({ id, it } = b); }
      else for (const x of order) { it = make(x); if (it) { id = x; break; } }
      if (!it && kind === 'dlg') return revPick('sent', z, used, opt);
      if (!it) {   // 句子没有：换个说法也要给（不出 null）
        for (const x of order.concat(help0())) { it = wordIt(x); if (it && heard(it)) { id = x; break; } it = null; }
        if (!it && opt.def) return null;
        if (!it) return old.revPick ? old.revPick(kind, z, used, opt) : null;
      }
      used.delete(TAG + id); used.add(TAG + id);   // 先删再加：挪到最后，最近的一次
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
      if (q.en || q.t) { const k = known(q.en || q.t); return k ? k.uses.filter(id => K().rec(id)) : []; }   // 没教过的不记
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
    const mainOf = q => { const ids = idsOf(q); if (!ids.length) return null; const it = known(q && (q.en || q.t)); return it && ids.includes(it.id) ? it.id : ids[0]; };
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
      if (k.w === W()) return k.m;   // 登记的时候就填好了
      const f = fill(k.id); return f && f.t === t ? f.m || null : (W() ? offStage(k.id, W().show(k.id, own())) : null);   // 换了界面语言：重新找
    }
    // 对着怪兽说得通的话：问好、问近况、谢谢、喜欢、一起去……（「你是印度人吗？」「一共多少钱？」就不说）
    const PET = /^(greet\..*|leave\.later|meet\.(nice|again)|my\.friend|tell\.name|ask\.(how|ok|wrong|likes|want)|feel\..*|im\.ok|say\.(thanks|sorry|welcome)|thanks\..*|like\..*|lets\..*|come\.with|miss\.you|no\.problem|shout\.careful|wish\..*|wx\..*|every\.day)$/;
    const ISLE = /Rosa|Costa|\bSam\b|Polly|ローザ|コスタ|サム|ポリー|罗莎|科斯塔|山姆|波莉/;   // 叫着岛民名字的也不对它说
    // learnLine(英语原文, 第几岛, 'sent'|'dlg', key)：一样的样子，只从教过的里挑（按 key 的哈希固定挑）
    function learnLine(en, z, kind, key) {
      if (!ready()) return null;
      const t = taught(); if (!t.length) return null;
      const h = hash(String(key || en));
      if (kind === 'dlg') {
        const can = t.filter(id => C().replies(id).length), ok = new Set(t);
        for (let i = 0; i < can.length; i++) { const id = can[(h + i) % can.length], it = dlgIt(id, t, h, ok); if (it) return { q: it[0], a: it[1], wrong: it[2].slice(), mean: it[3].m, rq: { te: [id], kind: 'dlg', skill: 'say', help: K().help(id) } }; }
        return null;
      }
      let can = t.filter(id => !C().tiny(id)), off = null;
      if (/^talk:/.test(key)) { const fit = id => PET.test((C().get(id) || {}).c || ''), own = can.filter(fit); if (own.length) { const nm = names().map(k => (C().word(k) || {}).t).filter(Boolean); can = own; off = { has: lid => { const x = (C().get(lid) || {}).t || ''; return !C().uses(lid).every(fit) || ISLE.test(x) || nm.some(n => x.includes(n)); } }; } }   // 每天和怪兽说一句：只挑对着它说得通的
      if (!can.length) return null;
      let it = null, first = null;   // 收服、叫醒会改成听：先挑有录音的
      for (let i = 0; i < can.length && !it; i++) { it = sentIt(can[(h + i) % can.length], off, h); first = first || it; if (it && voiceZ(it[3].te, it[0]) < 0) it = null; }
      it = it || first;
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
      if (k && o.say) return Promise.resolve(o.say(k.say, { rate: rate || 0, g, raw: true })).then(r => (r === false || r === 'cut' ? r : undefined));   // 没出声、还没响就被换掉：带回去，game.js 的 orShow 靠它把字亮出来
      return old.say ? old.say(text, rate, g, ownLine) : Promise.resolve();
    }
    // 打分：认几种都算对的说法（回声的 ok、句子的 ok），哪个分高算哪个
    function bestScore(target, alts) {
      const f = old.bestScore; if (!f) return { score: 0, heard: '', marks: [] };
      const r0 = f(target, alts), k = ready() && known(target);
      if (!k) return r0;
      // 「我叫 Emma。」别的说法里也得是 Emma，不能是空的、也不能另外抽一个国家、第二个空格也不拿第一个的来凑（「表姐和表姐」）；填不上的那种说法就不用
      const c = C(), e = c.get(k.id) || {}, v = c.view(k.id, own().form) || e, got = k.got || {};
      const sub = s => { let miss = false; const t = String(s).replace(SLOT, (_, cls, n, f) => { const x = got[cls + n] || (!n && (cls === 'NAME' || own()[cls]) ? wordFor(cls, n) : null); if (!x) miss = true; return formOf(x, f); }); return miss ? '' : single(C().lang, t); };
      const more = uniq([].concat(e.ok || [], v.ok || []).map(sub).filter(x => x && x !== target && !/\{|___/.test(x)));
      let best = r0;
      more.forEach(x => { const r = f(x, alts); if (r && r.score > best.score) best = r; });
      return best === r0 ? r0 : Object.assign({}, r0, { score: best.score, heard: best.heard, marks: (r0.marks || []).map(() => best.score >= 55) });
    }

    const fns = {
      revPick: held(revPick), src: held(src), revRight, revWrong, revMiss: revWrong, addWrong: revWrong, revLater,
      metMark: () => undefined, revMeet: () => undefined, metN,
      gentle: () => true, meet: () => true,
      wordFade: fadeOf, fadeOf, lvListen, meanOf, meanText, learnLine: held(learnLine), picOk, revAddFree,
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
      // 空格填不上的（没说过住在哪座城市）不问，也不当选项：「Aku tinggal di ___」
      const gapOf = {}, blank = id => [...String(C().get(id).t).matchAll(SLOT)].some(([, cls, k]) => cls !== 'NAME' && (gapOf[cls] === undefined ? (gapOf[cls] = !wordFor(cls, k)) : gapOf[cls]));
      const t = taught().filter(id => !blank(id)), n = Math.min(PROBE_N, t.length); if (!n) return [];
      const ids = K().pick({ want: 'say', n, pool: t, recent: recentIds(), mix: MIX, rng });
      return ids.map((id, i) => {
        const f = fill(id); if (!f) return null;
        keep(f.t, id, [id], f); register([id], [f]);
        const tap = (o2 && o2.tap) || i % 2 === 1;
        if (!tap) return { id, kind: 'speak', target: f.t, mean: f.m, q: { te: [id], kind: 'sent', skill: 'say', help: 0 } };   // 整句亮着念：按看着念记
        const wrong = shuffle(t.filter(x => x !== id && !clash(x, id))).map(x => fill(x)).filter(x => x && x.m && mkey(x.m) !== mkey(f.m) && !nearly(x.m, f.m)).filter((x, j, L) => L.findIndex(y => mkey(y.m) === mkey(x.m) || nearly(y.m, x.m)) === j).slice(0, 2);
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
      gymOK, gymNeed, canFight, lineMode, cover, probe: held(probe), probeEnd, legend, LEGEND, go, asks, canAsk, sounds,
      power: fade => POWER[Math.max(0, Math.min(2, fade | 0))],
      goText: () => tr('br.go'),
      objective: (g, who) => (g.probe ? '' : tr(/\.big$/.test(g.lesson) ? 'br.obj.big' : 'br.obj', { l: g.title || titleOf(g.lesson), who: g.z === 0 ? tr('br.polly') : who })),
      refuse: g => tr(/\.big$/.test(g.lesson) ? 'br.gym.big' : 'br.gym', { l: g.title || titleOf(g.lesson) }),
      legendTask: id => tr('br.lg.' + id, { n: LEGEND[id] }),
      t: tr,
    };
    return { fns, api, T: { taught, recentIds, idsOf, fill, pack, known, dlgIt, wrongsFor, askFor, solo, voiceZ, srcs, NAMES, POWER, MIX } };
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
      // 第 2 座岛起的录音下好了没有（teach/units.js；从库里读出来以前当没有，字先亮着）
      pack: z => { const U = root.TeachUnits, l = ET.course && ET.course.lang; if (!U || !U.have || !l) return false; if (U.load) U.load(l); return U.have(l, z); },
      t: (k, v) => (ET.t ? ET.t(k, v) : k),
    });
    NAMES.forEach(n => { E[n] = B.fns[n]; });
    B.api.old = old; B.api.T = B.T;
    return B.api;
  }

  return { create, install, NAMES, POWER, MIX, LEGEND, PROBE_N, PROBE_OK };
});
