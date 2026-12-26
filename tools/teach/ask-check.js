// 对战和大世界拿来问的题：学过没有、离了那一课自己说得通吗、要听的有没有录音、错的选项是不是真的错（teach/bridge.js、monsters.js、story.js；合同 TEACH.md §11）
// 运行：node tools/teach/ask-check.js              四门课 × 12 份存档，每份 3 种人，数一数（一分钟内；tests/teach-ask.test.js 用的就是它）
//       node tools/teach/ask-check.js en            只查一门
//       node tools/teach/ask-check.js en --pairs    全学过的人会遇到的每一对「问 → 答」全列出来（没读过的标 ★）：写了新的岛要读一遍
//       node tools/teach/ask-check.js en --wrong    每句问话能配上的错的选项全列出来（读的人说也通的标 ✗，有就退出码 1）
//       --draws 100 每份存档每一招抽几次   --code <文件夹> 代码从那里拿（没有的用这里的），比改之前、之后用   --json
// 不开浏览器：真的代码（从源文件里切下来）+ 固定的随机数；对不对只看课里写的和下面两张读出来的表，不问桥自己。
// 有错退出码 1。代号：
//   new 问的、答的来自还没上过的课      word 空格里填了没碰到过的词      alone 离了那一课说不通（读过，不在 READ 里的）
//   self 问的和标着对的是同一句          mute 要听的没有录音、字也没亮出来    also 标成错的那个其实也对      none 一题都给不出
//   note 意思后面带着那一课当时的样子（「（Sam 在沙滩小路上喊你）」）        twice 同一场里还有没问过的，大招又问了一遍一样的
//   bare 两个错的都是孤零零的词（「笔。」「包。」），对的是一句话；或者把念数、念星期的那一串当成回话        parrot 同一场里第二次照着念就对（「你好！」答「你好！」），明明还有别的能问
//   odd 填进去的词不像话（那是我狗、6 月 31 日、Este es Ana、说别人却用了学的人自己的名字）        near 听的题里两个意思只差一两个字        first 学过很多了，村民老师、雕像还是老问那几句
// 不算错、只数一数：easy 大招没有能问的，换成说一句   shown 没有录音、字亮着   pad 错的选项里有没学过的（只当错的，课里定的）   maybe 错的选项里有读的人说「两可」的   unread 新写的岛（READ_TO 以后）还没读过的问答
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const MC = require('./mean-check.js'), V = require('./voice-list.js'), { norm } = require('../voice/key.js');
const Course = require(ROOT + '/teach/course.js'), Mean = require(ROOT + '/teach/mean.js'), Know = require(ROOT + '/teach/know.js');
const LANGS = MC.LANGS, arr = v => (Array.isArray(v) ? v : v == null ? [] : [v]);
const NOTE = new Set(['easy', 'shown', 'pad', 'maybe', 'unread']);
const rngOf = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- 读出来的两张表（和桥里的规矩分开写，互相对得上才算数） ---------- */
// 十三座岛（0–12）的问答全读过（0–3：2026-12-22；4–12：2026-12-23，一门课一个人）：这些单独拿出来问，不用看见当时的样子也知道该答什么。岛民那句话的编号
// 读了觉得不通的没放进来（2026-12-23 又有两个人抽了几百道真的题，再去掉几句：问别人的生日、「お仕事は？」答「学生」、「¡Adiós, Sam! ¡Adiós, Marco!」……），桥里也不问（bridge.js 的 NOSOLO）：哪天又拿来问了，这里会报 alone
const READ_TO = 12, READ = {
  en: `0.1.talk.a1 0.1.talk.c1 0.1.talk.e1 0.2.talk.a1 0.3.talk.a1 0.3.talk.d1 0.4.talk.b1 0.4.talk.e1 0.5.talk.a1 0.5.talk.c1 0.5.talk.d1 0.big.a1 0.big.b1 0.big.b41 0.big.c1 0.big.d21 0.big.d51
    1.3.talk.d1 1.3.talk.e9 1.5.talk.d1 1.big.a1 2.1.talk.bs1 2.1.talk.cs1 2.1.talk.ds1 3.1.talk.ds1 3.big.as1 3.big.hs1
    4.5.talk.as1 6.4.talk.cs1 6.5.talk.cs1 7.1.talk.as1 7.3.talk.cs1 7.5.talk.cs1 9.3.talk.as1 10.1.talk.as1 10.3.talk.ds1 10.4.talk.cs1 10.big.bs1 10.big.b2s1 11.big.as1 12.1.talk.as1`,
  es: `0.1.talk.a1 0.1.talk.c1 0.1.talk.e1 0.2.talk.a1 0.2.talk.c1 0.2.talk.c2 0.3.talk.a1 0.3.talk.c1 0.3.talk.e1 0.4.talk.b1 0.4.talk.f1 0.5.talk.a1 0.5.talk.d1 0.big.a1 0.big.c1 0.big.e1 0.big.e3 0.big.j1
    1.3.talk.d1 1.3.talk.e4 1.5.talk.f1 1.big.a1 2.1.talk.bs1 2.1.talk.cs1 2.1.talk.ds1 3.1.talk.ds1 3.big.as1 3.big.hs1
    4.1.talk.a1 4.big.a1 7.1.talk.as1 7.big.as1 8.2.talk.as1 10.1.talk.as1 10.4.talk.cs1 11.5.talk.ds1 12.2.talk.bs1`,
  ja: `0.1.talk.a1 0.1.talk.c1 0.1.talk.e1 0.2.talk.a1 0.2.talk.c1 0.2.talk.c2 0.3.talk.a1 0.3.talk.e1 0.4.talk.b1 0.4.talk.b2 0.4.talk.f1 0.5.talk.a1 0.5.talk.e1 0.big.a1 0.big.b1 0.big.c1 0.big.e1 0.big.e2 0.big.f1 0.big.g1 0.big.k1 0.big.m3
    1.2.talk.a1 1.3.talk.c1 1.3.talk.d1 1.big.a1 1.big.w1 2.1.talk.c1 2.1.talk.e1 2.4.talk.a1 2.4.talk.e1 3.2.talk.d1 3.big.a1
    4.1.talk.d1 4.4.talk.a1 5.4.talk.a1 7.1.talk.a1 7.5.talk.c1 9.1.talk.e1 9.3.talk.a1 10.1.talk.a1 10.3.talk.b1 10.4.talk.c1 11.big.j1 12.2.talk.b1`,
  zh: `0.1.talk.a_1 0.1.talk.c_1 0.2.talk.a_1 0.2.talk.c_1 0.2.talk.c_2 0.3.talk.a_1 0.3.talk.e_1 0.4.talk.f_1 0.5.talk.a_1 0.5.talk.d_1 0.5.talk.e_1 0.5.talk.f_1 0.big.a_1 0.big.b2_1 0.big.b3_1 0.big.b_1 0.big.c2_1 0.big.c3_1 0.big.c_1 0.big.j2_1 0.big.j2_2 0.big.j3_1 0.big.j3_2 0.big.j_1 0.big.j_2 0.big.m2_1 0.big.m3_1 0.big.m_1
    1.2.talk.a_1 1.5.talk.d_1 1.big.a_1 2.1.talk.c1 2.1.talk.e1 2.4.talk.e1 3.1.talk.a01 3.1.talk.c1 3.2.talk.d1 3.big.a1 3.big.g1
    4.big.a1 5.1.talk.c1 5.3.talk.a1 5.4.talk.a1 5.5.talk.e1 7.1.talk.a1 7.big.a1 8.2.talk.a1 10.1.talk.a1 10.4.talk.c1 10.5.talk.c1 11.1.talk.a1 11.big.j1 12.2.talk.b1`,
};
// 想听左边这种的时候，右边这些说出来也通（或者听的人会觉得也行）：不能标成错的
const FITS = {
  'greet.hello greet.morning greet.evening': 'ask.how ask.name ask.back ask.from ask.speak ask.help ask.isfrom tell.name meet.nice meet.reply feel.good feel.tired me.too say.thanks this.is that.is excuse.me here.you',
  'greet.bye': 'greet.hello leave.later say.thanks thanks.much say.welcome meet.nice meet.reply feel.good sure.do',
  'meet.reply': 'meet.nice tell.name say.thanks me.too ask.name ask.how greet.hello this.is my.friend here.you sure.do come.with leave.later',
  'feel.good': 'feel.tired me.too say.thanks thanks.much say.no say.yes meet.nice ask.back ask.how state.busy im.lost',
  'say.little tell.speak': 'say.yes say.no ask.speak ask.back me.too say.thanks sure.do meet.nice feel.good greet.hello ask.name ask.from ask.help',
  'me.too': 'meet.nice greet.hello ask.speak ask.how feel.good say.little tell.speak say.yes this.is im.lost sure.do come.with',
  'tell.name': 'ask.back ask.name this.is', 'tell.from': 'ask.back ask.from ask.isfrom place.school loc.here at.home', 'he.from': 'say.dontknow ask.from place.school',
  'say.no': 'tell.from ask.back ask.from ask.isfrom say.thanks say.yes me.too feel.good want.x drink.water ask.price that.all sure.do here.you price.high ask.have',
  'say.thanks': 'thanks.much say.welcome here.you excuse.me feel.good local.no_need sure.do greet.bye me.too', 'thanks.much': 'say.thanks greet.bye leave.later sure.do excuse.me me.too show.map meet.nice meet.reply',
  'here.you': 'say.thanks say.yes price.high pay.card sure.do ask.total feel.good want.x that.all', 'price.high': 'say.yes pay.card here.you say.thanks sure.do greet.bye ask.price feel.good',
  'want.n': 'num.1-5 num.6-10 want.x that.all say.little there.isnt have.not ask.price ask.total tell.age local.ages local.count_things', 'have.kin': 'have.not me.too ask.family ask.back there.isnt say.yes say.no tell.hisname this.is my.friend', 'family.n': 'have.kin have.not num.1-5 want.n me.too there.isnt',
  'loc.here loc.there': 'loc.near loc.next loc.front loc.inside go.straight turn.left turn.right come.with show.map im.lost me.too meet.nice at.home', 'sure.do': 'say.yes say.no come.with excuse.me im.lost state.busy feel.tired here.you me.too leave.later tell.speak greet.hello show.map',
  'trait.tall': 'be.adj very.x look.longhair trait.kind who.woman who.man my.friend that.is this.is feel.good kin.mother', 'be.job': 'job.doctor job.student place.school place.shop at.home state.busy who.man kin.child there.isnt',
};
// 2026-12-23 两个人各抽几百道真的题读出来的，又添几种
const FITS2 = {
  'feel.good': 'can.x can.how cant.x act.wait leave.later here.you', 'greet.hello greet.morning greet.evening': 'wx.sunny wx.rain wx.snow wx.wind',
  'family.n': 'very.x', 'say.little tell.speak': 'job.student job.doctor job.status be.job', 'sure.yes': 'have.booking invite.come invite.polite', 'like.x': 'me.too', 'say.no': 'to.go need.x',
};
const FIT = {}; [FITS, FITS2].forEach(FITS => Object.keys(FITS).forEach(k => k.split(' ').forEach(w => { FIT[w] = new Set([...(FIT[w] || [])].concat(FITS[k].split(' '))); })));
// 填进去不像话的：[哪几条, 哪一类空格, (填的词, 哪门课, 学的人自己的, 整条的字) → 不像话]
const DAYS = { 'month.feb': 29, 'month.apr': 30, 'month.jun': 30, 'month.sep': 30, 'month.nov': 30 }, WOMEN = 'ana emma sofia sara mei yuki aisha'.split(' ').map(x => 'name.' + x);
const NOFIT = [
  ['that.is be.adj', 'KIN', w => w === 'kin.dog' || w === 'kin.cat'], ['have.not', 'KIN', w => w === 'kin.mother' || w === 'kin.father'], ['taste.too', 'TASTE', w => w === 'taste.good'], ['want.x need.x bring.x take.x bought.x ask.have', 'THING', w => w === 'thing.animal'],
  ['event.at ticket.to change.at ask.whichbus work.at remember.x best.part ask.tellme so.x lets.go meet.at', 'PLACE', w => w === 'place.toilet'],
  ['seq.after seq.before how.about', 'ACT', (w, l) => l === 'en' && w === 'reason.travel'], ['ask.want how.about', 'ACT', w => /^(daily\.(getup|bed)|act\.(cross|sit|wait)|do\.work)$/.test(w)], ['ask.can can.x cant.x', 'ACT', w => !/^act\.(play|dance|swim|sing)$/.test(w)], ['on.day freq.often freq.sometimes freq.always do.not', 'ACT', w => /^(act\.(sit|wait|cross|photo|eat)|daily\.(getup|bed))$/.test(w)], ['ask.whendo at.time', 'ACT', w => /^act\.(sit|wait|cross|photo)$/.test(w)],
  ['this.is tell.hisname did.meet ask.speakto give.this', 'NAME', (w, l, own, C) => !!own.name && (C.word(w) || {}).t === own.name],
  ['this.is tell.hisname', 'NAME', (w, l, own, C, t) => (/^(Her|Esta|她)/.test(t) && !WOMEN.includes(w)) || (/^(His|Este|他)/.test(t) && WOMEN.includes(w))],
];
// 上面是读前四座岛时记的，四门课都管。十三座岛全读完的结论在 ask-fits.json：按答的是哪种（分课），还有只管一句问话的；后面带 ? 的是两可，只数一数（maybe）
const READERS = require('./ask-fits.json'), LETTER = { en: 'e', es: 's', ja: 'j', zh: 'z' };
const listOf = (lang, k) => String(READERS.any[k] || '').split(' ').filter(x => (x.split('@')[1] || '').includes(LETTER[lang])).map(x => x.split('@')[0]);
// 这几句问话、想听的是这几种：哪些说出来也通 → { 概念: 1 一定 / 0 两可 }
function fitsFor(lang, ids, wants) {
  const out = {}, put = x => { const c = x.replace('?', ''); out[c] = out[c] || (x.endsWith('?') ? 0 : 1); };
  wants.concat('*').forEach(w => { (FIT[w] || []).forEach(put); listOf(lang, w).forEach(put); }); ids.forEach(id => String(READERS.one[id] || '').split(' ').filter(Boolean).forEach(put));
  return out;
}

/* ---------- 十二份存档：从一节没上到全上完 ---------- */
// les：上完了几节；half：下一节只上了上半节；mid：正在上下一节、还没记进 done；big：聊过几座岛的大聊天；skip：找起点跳过几节；old：从老复习本抄过来的（没上过课）
const STATES = [
  { id: '一节没上', les: 0 }, { id: '正在上第 1 节', les: 0, mid: 1 }, { id: '第 1 节上半节', les: 0, half: 1 }, { id: '上完 0.1', les: 1 }, { id: '上完 0.1–0.3', les: 3 },
  { id: '第 1 座岛五节，大聊天没聊', les: 5 }, { id: '第 1 座岛全完', les: 5, big: 1 }, { id: '第 2 座岛 1.3 上半节', les: 7, big: 1, half: 1 }, { id: '第 3 座岛五节，大聊天没聊', les: 15, big: 2 },
  { id: '找起点跳过前 10 节，2.1 上半节', les: 10, skip: 10, big: 2, half: 1 }, { id: '老存档抄来 40 个，只上完 0.1', les: 1, old: 40 }, { id: '全上完', les: 99, big: 99 },
];
const PEOPLE = (C, i) => { const f = k => Object.keys(C.own(k)); return [{ name: 'Ana', form: 'f', COUNTRY: f('country')[i % f('country').length], LANG: f('lang')[(i + 1) % f('lang').length] }, {}, { name: 'Omar', form: 'm', COUNTRY: f('country')[(i * 3 + 5) % f('country').length] }]; };

function save(C, st, own) {
  const T = { teach: { v: 1, who: 'adult', own: Object.assign({}, own), done: {} }, settings: {} }; let now = 1e12;
  const K = Know.create(() => T.teach, { now: () => now, uses: id => C.uses(id) }), D = T.teach.done, L = C.lessons, n = Math.min(st.les, L.length);
  const got = new Set(), on = {}, big = new Set();         // 学过的回声；每一节上到哪儿（whole / half / mid）；聊过的大聊天
  const learn = (id, j) => { got.add(id); K.mark(id, { skill: 'say', rung: 3, ok: true, help: j % 3, where: 'lesson' }); if (j % 2) K.mark(id, { skill: 'hear', rung: 2, ok: true, help: 2, where: 'lesson' }); };
  L.slice(0, n).forEach((l, i) => {
    now = 1e12 + i * 864e5; on[l.id] = 'whole';
    if (i < (st.skip || 0)) { D[l.id] = { s: 1 }; K.claim(l.items, 14); l.items.forEach(id => got.add(id)); } else { D[l.id] = { a: 1, b: 1 }; l.items.forEach(learn); }
  });
  C.units.slice(0, st.big || 0).forEach((u, z) => { if (C.data.talks[u.talk || C.lang + '.' + z + '.big']) { D[z + '.big'] = st.skip ? { s: 1 } : { p: 1, g: 1 }; big.add(String(z)); } });
  const nx = L[n];
  if (nx && (st.half || st.mid)) { now += 864e5; if (st.half) D[nx.id] = { a: 1 }; on[nx.id] = st.half ? 'half' : 'mid'; nx.items.slice(0, st.half ? 3 : 2).forEach(learn); }
  if (st.old) K.claim(C.order.filter(id => !got.has(id)).slice(0, st.old), 14);   // importOld 抄进来的也是这个样子：有记录，没在课上碰过
  now += 2 * 864e5;
  return { T, K, got, on, big };
}

const CLIPS = {};   // 一门课的录音清单算一次就够
function clipsOf(lang) { if (!CLIPS[lang]) { const m = CLIPS[lang] = new Map(); V.list(lang, { noShow: 1 }).clips.forEach(c => { const k = norm(c.t); m.set(k, Math.min(c.u == null ? 0 : c.u, m.has(k) ? m.get(k) : 99)); }); } return CLIPS[lang]; }
function setup(lang, o) {
  require(ROOT + '/teach/data/' + lang + '.js'); const C = Course.get(lang), ui = lang === 'zh' ? 'en' : 'zh';
  [ui, 'en'].forEach(m => require(ROOT + '/teach/data/mean-' + lang + '-' + m + '.js'));
  const K0 = MC.book(C), W = Mean.create({ course: C, lang: ui }), clips = clipsOf(lang);
  const okPair = new Set(), okQ = new Set(); READ[lang].split(/\s+/).forEach(x => { const id = lang + '.' + x, n = K0.nodes[id]; if (!n) throw new Error('READ 里的 ' + id + ' 课里没有了'); const k = C.get(id).t + '|' + C.get(n.n.you).t; okPair.add(k); okQ.add(C.get(id).t); });
  return { lang, C, W, K0, clips, okPair, okQ, S: MC.sources(o.code), pack: o.pack };
}
function game(X, st, own, seed, o) {
  const { C, W, S } = X, sv = save(C, st, own), rng = rngOf(seed), rnd = n => Math.floor(rng() * n), shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const E = { S: Object.assign(sv.T, { mon: { balls: 0 }, world: { z: 0 } }), W: [{}], RT: { scr: 'battle' }, save() {}, dayLog: () => ({}), kidMode: () => false, speakMode: () => 'sr' };
  const B = S.BR.create({ E, old: { bestScore: () => ({ score: 0, heard: '', marks: [] }) }, course: () => C, know: () => sv.K, mean: () => W, own: () => sv.T.teach.own, teach: () => sv.T.teach, rng, say: () => Promise.resolve(true), contentAdd: () => {}, t: k => k, pack: o && o.pack });
  Object.assign(E, B.fns); E.teach = B.api;
  const F = S.battle(E, { z: 0, usedQ: new Set() }, shuffle, [], () => 'Bubbly', () => ({}), rnd, { soft: true }, { onLine: true });
  return Object.assign(sv, { E, B, F, rng, own: sv.T.teach.own, fresh: () => S.battle(E, { z: 0, usedQ: new Set() }, shuffle, [], () => 'Bubbly', () => ({}), rnd, { soft: true }, { onLine: true }) });
}

/* ---------- 看一题 ---------- */
function judge(X, G) {
  const { C, K0, clips } = X, own = G.own, D = C.data;
  const help = new Set(C.order.filter(id => /^fix\.(again|slow|notget)$/.test(C.get(id).c) && +String(C.get(id).lesson).split('.')[0] === 0));   // 几句固定的求助的话
  const lesOf = id => String((C.get(id) || {}).lesson || ''), has = id => G.got.has(id) || help.has(id);
  const heard = n => { const t = D.talks[n.tid], z = n.tid.split('.')[1]; if (n.kind === 'island') return G.big.has(z); const at = G.on[t.lesson]; return at === 'whole' || (!!at && arr(t.short).includes(n.k)); };
  // 课里说到过的词：上过的课里的字，和学过的那几串
  const met = new Set(); const add = L => arr(L).forEach(p => met.add(p[1]));
  C.order.forEach(id => { if (G.got.has(id)) { add(C.get(id).p); C.set(id).forEach(w => met.add(w)); } }); Object.keys(D.lines).forEach(id => { if (G.on[lesOf(id)]) add(D.lines[id].p); });
  C.order.forEach(id => { if (G.on[lesOf(id)]) add(C.get(id).p); });
  Object.keys(D.talks).forEach(tid => { const t = D.talks[tid]; if (t.kind === 'lesson' ? G.on[t.lesson] : t.kind === 'island' && G.big.has(tid.split('.')[1])) Object.keys(t.nodes).forEach(k => arr(t.nodes[k].say).concat(arr(t.nodes[k].react)).forEach(x => add(x.p))); });
  Object.keys(D.own).forEach(k => { const O = D.own[k], sig = id => JSON.stringify([O[id].t, O[id].f || {}]), have = new Set(Object.keys(O).filter(id => met.has(id)).map(sig)); Object.keys(O).forEach(id => { if (have.has(sig(id))) met.add(id); }); });   // 写出来一个样的两个词（西语 hijo：孩子 / 儿子）：碰到过一个就算
  const clsMet = {}; const anyMet = id => { const cls = Object.keys(D.own).find(k => D.own[k][id]); if (!cls) return true; if (clsMet[cls] === undefined) clsMet[cls] = Object.keys(D.own[cls]).some(k => met.has(k)); return clsMet[cls]; };
  const mine = new Set([].concat(...Object.keys(own).map(k => arr(own[k]))));
  const hits = t => K0.find(t, own);
  const known = h => (h.type === 'item' ? has(h.id) : h.type === 'line' ? !!G.on[lesOf(h.id)] && C.uses(h.id).every(has) : heard(K0.nodes[h.id]) && K0.nodes[h.id].kind !== 'use' && K0.nodes[h.id].kind !== 'again');
  const learned = t => hits(t).some(known);
  // 填进去的词：自己的、课里碰到过的；这一类一个都没碰到过，就没得挑，不算
  const strange = t => { const H = hits(t).filter(known); return H.length > 0 && H.every(h => Object.keys(h.got).some(k => h.got[k].some(([w]) => w && !/^(name|who)\./.test(w) && !mine.has(w) && !met.has(w) && anyMet(w)))); };
  const recZ = t => { const L = [t].concat(hits(t).map(h => (C.get(h.id) || {}).v).filter(Boolean)).map(x => clips.get(norm(x))).filter(x => x !== undefined); return L.length ? Math.min(...L) : -1; };
  const shown = t => (G.B.api.sounds ? !G.B.api.sounds(t) : false);
  const gone = t => { const z = recZ(t); return z < 0 || (z >= 2 && !!X.pack && !X.pack(z)); };   // 没录，或者那座岛的录音还没下到手机上（0、1 跟着安装包）
  const cOf = t => hits(t).filter(h => h.type === 'item').map(h => C.get(h.id).c);
  // 孤零零一个词：词条，没有句尾标点的，拉丁字母的一个单词；打招呼、答应、问一声的不算。念数、念星期的那一串另外算
  const itemsOf = t => { const f = s => hits(s).filter(h => h.type === 'item').map(h => C.get(h.id)), L = f(t); return L.length ? L : f(t.replace(/[.。]$/, '')).concat(f(t.replace(/[.。]$/, '').replace(/^./, x => x.toLowerCase())), f(t.replace(/^./, x => x.toLowerCase()))); };
  const speaks = e => /[!！?？]$/.test(e.t) || /^(greet|meet|say|thanks|sure|here|excuse|fix|ask|wish|shout|call)\./.test(e.c), VOCAB = /^(act|daily|part|kin|thing|colour|cloth)\./;
  const loner = t => { const L = itemsOf(t); return L.length > 0 && L.every(e => !speaks(e) && (e.kind === 'word' || !/[.。…]$/.test(e.t) || !/[\s\u3040-\u30ff\u4e00-\u9fff]/.test(e.t) || (e.kind === 'phrase' && VOCAB.test(e.c)))); };
  const chant = t => itemsOf(t).some(e => /^(num|day|month)\./.test(e.c) || /^local\.(siblings|ages|count_things|days_)/.test(e.c));
  // 填的词像不像话：这几个字是几条都填得出来的，有一条说得通就算
  const oddFill = t => { const H = hits(t).filter(h => h.type === 'item'); return H.length > 0 && H.every(h => { const e = C.get(h.id), W1 = k => Object.keys(h.got).filter(g => g.replace(/\d$/, '') === k).map(g => h.got[g].map(([w]) => w)); return NOFIT.some(([cs, k, f]) => cs.split(' ').includes(e.c) && W1(k).some(L => L.length > 0 && L.every(w => f(w, X.lang, own, C, t)))) || (e.c === 'date.on' && (() => { const m = (W1('MONTH')[0] || [])[0], n = Math.min(...(W1('N')[0] || []).map(w => +String(w).slice(2))); return n > (DAYS[m] || 31); })()); }); };
  const natural = (q, a) => {   // 还没读过的岛：只看样子——说了一半的、答的是一句问话的不行
    const t = String(q); return !/(\.{3}|…)[\s?？!！。.]*$/.test(t) && !/[?？]/.test(a);
  };
  return {
    learned, strange, recZ, shown, hits,
    // 说的、听的一句；ear：只靠听
    parrot: (q, a) => { const f = s => norm(s).replace(/[^\p{L}\p{N}]/gu, ''); return f(q).includes(f(a)); },
    // 听的题，摆出来的几个意思：两个只差头上、尾上一两个字的不行
    near(ms, say) { const cut = m => String(m || '').normalize('NFKC').toLowerCase().replace(/\([^)]*\)/g, '').match(/[\u3040-\u30ff\u4e00-\u9fff]|\d+|[\p{L}\p{M}']+/gu) || []; ms.forEach((a, i) => ms.slice(i + 1).forEach(b => { let x = cut(a), y = cut(b); if (x.length > y.length) [x, y] = [y, x]; const d = y.length - x.length, j = L => L.join(' '); if (x.length && d <= (/[\u3040-\u9fff]/.test(j(y)) ? 2 : 1) && (j(y.slice(0, x.length)) === j(x) || j(y.slice(d)) === j(x))) say('near', [a, b]); })); },
    one(t, ear, say) { if (oddFill(t)) say('odd', t); if (!learned(t)) say('new', t); else if (strange(t)) say('word', t); if (ear) { if (gone(t) && !shown(t)) say('mute', t); else if (shown(t)) say('shown', t); } },
    // 问和答
    pair(q, a, wrong, ear, say) {
      const Q = hits(q).filter(h => h.type === 'say').map(h => Object.assign({ id: h.id }, K0.nodes[h.id])), rep = Q.filter(n => n.n.you && hits(a).some(h => h.id === n.n.you || C.uses(n.n.you).includes(h.id)));
      if (!rep.length) return say(q === a ? 'self' : 'alone', [q, a]);
      const tail = s => (/[（(][^（）()]*[）)]\s*$/.exec(String(s || '')) || [''])[0], m = G.B.fns.meanText(q); if (tail(m) && Q.some(n => tail(X.W.of(n.id)) === tail(m)) && !hits(q).some(h => h.type !== 'say' && tail(X.W.of(h.id)) === tail(m))) say('note', [q, m]);
      const seen = rep.filter(heard); if (!seen.length || !learned(a)) say('new', [q, a]); else if (strange(a) && !seen.some(n => hits(q).some(h => h.id === n.id && Object.keys(h.got).length))) say('word', [q, a]);
      const z = Math.min(...rep.map(n => +n.tid.split('.')[1])); if (z <= READ_TO) { if (!rep.some(n => X.okPair.has(C.get(n.id).t + '|' + C.get(n.n.you).t))) say('alone', [q, a]); } else if (!natural(q, a)) say('alone', [q, a]); else say('unread', [q, a]);
      if (rep.every(n => arr(n.n.want)[0] === 'say.no') && arr(own.COUNTRY).concat(arr(own.LANG)).some(w => rep.some(n => arr(C.get(n.id).p).some(p => p[1] === w)))) say('alone', [q, a, '他就是']);
      if (ear) { if (gone(q) && !shown(q)) say('mute', q); else if (shown(q)) say('shown', q); }
      const wants = new Set([].concat(...rep.map(n => arr(n.n.want)))), takes = new Set([].concat(...Q.map(n => arr(n.n.want).concat(arr(n.n.take)))).map(C.same));
      const me = cOf(a), also = fitsFor(X.lang, rep.map(n => n.id), [...wants].concat(me));
      if ((wrong.every(loner) && !loner(a)) || wrong.some(chant)) say('bare', [q, a].concat(wrong)); [a].concat(wrong).forEach(w => { if (oddFill(w)) say('odd', w); });
      wrong.forEach(w => {
        const cs = itemsOf(w).map(e => e.c); if (cs.some(c => also[c] === 0)) say('maybe', [q, '答', w]);
        if (Q.some(n => hits(w).some(h => h.id === n.n.you)) || cs.some(c => takes.has(C.same(c)) || me.includes(c) || also[c] || /^(fix\.|say\.dontknow|cant\.hear)/.test(c))) say('also', [q, '答', w, '（标着对的是 ' + a + '）']);
        if (!learned(w)) say('pad', w);
      });
    },
  };
}

function run(lang, o) {
  o = o || {}; const t0 = Date.now(), X = setup(lang, o), R = { lang, tasks: 0, wrong: 0, by: {}, notes: {}, kinds: {}, off: {}, states: [], ex: {}, top: {} }, draws = o.draws || 24;
  STATES.forEach((st, si) => {
    if (o.at && !o.at.includes(si)) return;                // 只看这几份存档（测试里快一点）
    const row = { id: st.id, tasks: 0, wrong: 0, by: {}, notes: {} }; R.states.push(row);
    PEOPLE(X.C, si).forEach((own, pi) => {
      const G = game(X, st, own, 7919 * (si + 1) + 101 * pi + 1, o), J = judge(X, G), mr = Math.random; Math.random = G.rng;
      const task = (kind, f) => {
        const bad = {}; const say = (c, x) => { bad[c] = bad[c] || x || 1; };
        try { f(say); } catch (e) { say('none', e.message + ' ' + String(e.stack).split('\n')[1]); }
        R.tasks++; row.tasks++; R.kinds[kind] = (R.kinds[kind] || 0) + 1; const hard = Object.keys(bad).filter(c => !NOTE.has(c)); if (hard.length) { R.wrong++; row.wrong++; R.off[kind] = (R.off[kind] || 0) + 1; }
        Object.keys(bad).forEach(c => { const w = NOTE.has(c) ? 'notes' : 'by'; R[w][c] = (R[w][c] || 0) + 1; row[w][c] = (row[w][c] || 0) + 1; const x = arr(bad[c]).join(' → '), L = R.top[c] = R.top[c] || {}; L[x] = (L[x] || 0) + 1; (R.ex[c] = R.ex[c] || []).length < 60 && R.ex[c].push([st.id, kind, x]); });
      };
      const wrongOf = L => L.filter(x => !x.c).map(x => x.t);
      try {
        // 前三次大招不许问一样的（能问的不到三句，就问完一圈再重）
        const T = G.B.T, okA = T.askFor && new Set(T.taught()), asks0 = okA ? [...okA].map(id => T.askFor(id, 0, okA)).filter(Boolean) : [], can = new Set(asks0.map(a => a.say[0].t)).size;
        const plain = new Set(asks0.filter(a => !J.parrot(a.say[0].t, X.C.get(a.you).t)).map(a => a.say[0].t)).size, folk = new Set();   // 不是照着念就对的，能问几句；村民、雕像问过哪几句
        let F = G.F, askedQ = [], pq = new Set(), nq = new Set();   // pq：这一场照着念就对的问过哪几句；nq：别的
        for (let i = 0; i < draws; i++) {
          if (i % 12 === 0) { F = G.fresh(); askedQ = []; pq = new Set(); nq = new Set(); } // 一场十二回合，下一场从头挑
          [['小招', { tier: 0 }], ['中招', { tier: 1 }], ['大招', { tier: 2 }]].forEach(([kind, mv]) => task(kind, say => {
            const t = F.move(mv); if (t.kind === 'ult') { if (askedQ.length < Math.min(3, can) && askedQ.includes(t.prompt)) say('twice', t.prompt); askedQ.push(t.prompt); if (!J.parrot(t.prompt, t.target)) nq.add(t.prompt); else { if (pq.size && nq.size < Math.min(6, plain)) say('parrot', [t.prompt, t.target]); pq.add(t.prompt); } return J.pair(t.prompt, t.target, wrongOf(t.opts), true, say); }
            J.one(t.target, false, say); if (mv.tier === 2) say('easy', t.target);
          }));
          task('防守', say => { const d = F.def({ tier: i % 2 }); J.one(d.spell, !d.byEn, say); if (d.opts.length < 3) say('none', d.spell); if (!d.byEn) J.near(d.opts.map(x => x.t), say); });
        }
        for (let i = 0; i < Math.ceil(draws / 4); i++) {
          const a = G.B.fns.learnLine('be my partner', 0, 'sent', 'c' + i + '-' + pi); if (a) task('收服、叫醒、学招式', say => J.one(a.t, false, say));
          const b = G.B.fns.learnLine('How are you?', 0, 'dlg', 'd' + i + '-' + pi); if (b) task('剧情问你', say => J.pair(b.q, b.a, b.wrong, false, say));
          const s = G.B.fns.src(0), ask = L => G.B.api.asks(L).map(k => L[k]);
          ask(s.d.dlgs).forEach(it => { folk.add(it[0]); task('村民问你', say => J.pair(it[0], it[1], it[2], false, say)); }); if (ask(s.d.dlgs).filter(it => J.parrot(it[0], it[1])).length > 1 && plain > 5) task('村民问你', say => say('parrot', s.d.dlgs.map(it => it[0]))); ask(s.d.words).concat(ask(s.d.sents)).slice(i % 3, i % 3 + 3).forEach(it => task('村民说的、钓鱼', say => J.one(it[0], false, say)));
          task('雕像', say => { const q = X.S.statue({ E: G.E }, 0, {}); if (!q.it) return say('none', '雕像'); if (q.d) { J.one(q.it[0], false, say); if (q.opts.length < 3) say('none', q.it[0]); } else J.pair(q.it[0], q.it[1], q.it[2], false, say); });
        }
        G.B.api.probe(9, {}).forEach(x => task('岛主问十句', say => { J.one(x.target, false, say); if (x.opts) J.near(x.opts.map(y => y.t), say); }));
        if (can > 9 && draws >= 8) task('村民问你', say => { if (folk.size < 4) say('first', [...folk]); });
      } finally { Math.random = mr; }
    });
  });
  R.secs = Math.round((Date.now() - t0) / 100) / 10; return R;
}

/* ---------- 列出来给人读 ---------- */
const everyone = C => { const f = k => Object.keys(C.own(k)); return [{}, { name: 'Ana' }].concat(f('country').map(c => ({ name: 'Ana', COUNTRY: c })), f('lang').map(c => ({ LANG: c }))); };
// 全学过的人（换着国家、语言）会遇到的每一对「问 → 答」
function pairs(lang, o) {
  const X = setup(lang, o || {}), C = X.C, out = {};
  everyone(C).forEach((own, i) => {
    const G = game(X, STATES[STATES.length - 1], own, i + 1, o); if (!G.B.T.askFor) return; const ok = new Set(G.B.T.taught());
    C.order.forEach(id => C.replies(id).forEach((_, h) => { const a = G.B.T.askFor(id, h, ok); if (a) a.say.forEach(s => { const k = a.tid + '.' + s.id; out[k] = { id: k, q: s.t, a: C.get(a.you).t, want: arr(a.want)[0], m: X.W.of(k), read: X.okPair.has(s.t + '|' + C.get(a.you).t) }; }); }));
  });
  return Object.values(out).sort((a, b) => (a.id < b.id ? -1 : 1));
}
// 每一句问话能配上的错的选项，全学过的人。桥自己列（wrongsFor，和出题走的是同一段）；老代码没有它，就一个一个塞进去出一题试（--code 比改之前用）
function wrongs(lang, o) {
  const X = setup(lang, o || {}), C = X.C, out = {}; everyone(C).forEach(own => {   // 换着国家：「你是日本人吗？」日本人碰不到
  const G = game(X, STATES[STATES.length - 1], own, 5, o), J = judge(X, G), T = G.B.T, ok = new Set(T.taught());
  const more = ['he.from', 'thing.pen', 'thing.bag', 'place.park', 'num.1-5', 'tell.from'].map(c => C.order.find(x => C.get(x).c === c)).filter(Boolean);   // 凑够两个才出得了题：一个要试的，加一个平常的
  const tryAll = (id, h) => C.order.filter(x => [null].concat(more).some(y => { const it = T.dlgIt(id, y && y !== x ? [x, y] : [x], h, ok); return !!it && it[2].some(w => J.hits(w).some(z => z.id === x)); })).map(x => [x, C.get(x).t]);
  C.order.forEach(id => C.replies(id).forEach((_, h) => {
    const a = T.askFor(id, h, ok); if (!a) return;
    a.say.forEach((s, k) => {
      const q = a.tid + '.' + s.id; if (out[q]) return; if (!T.wrongsFor && k) return;
      const R = out[q] = { q: s.t + ' → ' + C.get(a.you).t, want: arr(a.want)[0], c: {} }; (T.wrongsFor ? T.wrongsFor(id, h, ok, k) : tryAll(id, h)).forEach(([x, t]) => { R.c[C.get(x).c] = t; });
      // 读的人说也通的，桥还是会当成错的给：一个都不该有。两可的列出来看一眼
      const also = fitsFor(lang, [q], arr(a.want).concat(C.uses(a.you).map(u => C.get(u).c))); R.bad = Object.keys(R.c).filter(c => also[c]); R.maybe = Object.keys(R.c).filter(c => also[c] === 0);
    });
  })); });
  return out;
}
module.exports = { run, pairs, wrongs, STATES, LANGS, NOTE, READ_TO };

if (require.main === module) {
  const a = process.argv.slice(2), val = n => { const i = a.indexOf(n); return i < 0 ? undefined : a.splice(i, 2)[1]; }, flag = n => { const i = a.indexOf(n); if (i >= 0) a.splice(i, 1); return i >= 0; };
  const o = { code: val('--code'), draws: +val('--draws') || 0, pack: flag('--nopack') ? () => false : undefined }, json = flag('--json'), P = flag('--pairs'), Wr = flag('--wrong'), langs = a.length ? a : LANGS; let off = 0;
  if (langs.some(l => !LANGS.includes(l))) { console.log('用法：node tools/teach/ask-check.js [en|es|ja|zh] [--draws 24] [--nopack] [--code 文件夹] [--pairs] [--wrong] [--json]'); process.exit(2); }
  langs.forEach(lang => {
    if (P) { const L = pairs(lang, o); console.log(`${lang}：${L.length} 句问话`); L.forEach(x => console.log(`${x.read ? '  ' : '★ '}${x.id.slice(3).padEnd(15)}${x.q}  →  ${x.a}   [${x.want}]  ${x.m}`)); return; }
    if (Wr) { const R = wrongs(lang, o); Object.keys(R).sort().forEach(k => { off += R[k].bad.length; console.log(`## ${k}   ${R[k].q}   [${R[k].want}]   能当错的 ${Object.keys(R[k].c).length} 种${R[k].bad.length ? '\n   ✗ 其实也通：' + R[k].bad.join(' ') : ''}${R[k].maybe.length ? '\n   两可：' + R[k].maybe.join(' ') : ''}\n   错：${Object.keys(R[k].c).sort().map(c => c + '「' + R[k].c[c] + '」').join(' ')}`); }); return; }
    const r = run(lang, o); off += r.wrong; if (json) return console.log(JSON.stringify(r));
    console.log(`${lang}：抽了 ${r.tasks} 题，错 ${r.wrong} 题（${r.secs} 秒）   ${Object.keys(r.by).map(c => c + ' ' + r.by[c]).join('  ')}   ｜ 只数一数：${Object.keys(r.notes).map(c => c + ' ' + r.notes[c]).join('  ')}`);
    console.log('  题目：' + Object.keys(r.kinds).map(k => k + ' ' + (r.off[k] ? r.off[k] + '/' : '') + r.kinds[k]).join('  '));
    r.states.forEach(s => console.log(`  ${s.id}：${s.wrong}/${s.tasks}   ${Object.keys(s.by).map(c => c + ' ' + s.by[c]).join('  ')}`));
    Object.keys(r.by).forEach(c => console.log(`  ✗ ${c}：` + Object.keys(r.top[c]).sort((x, y) => r.top[c][y] - r.top[c][x]).slice(0, 8).map(x => `${x} ×${r.top[c][x]}`).join('   ')));
  });
  process.exit(off ? 1 : 0);
}
