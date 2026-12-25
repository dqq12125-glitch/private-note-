// 谁在用（who.js）、字表的第二层（i18n.js 的 audience）：node tests/who.test.js   纯 Node、不开浏览器，一两秒
// 规矩：方案 C:/Claude/handoff/adult/final.md 第 2.2–2.4、2.7、4.1–4.3 节；往大改的三道锁：C:/Claude/handoff/legal/us/plan.md §4（2026-12-25）
'use strict';
const path = require('path'), ROOT = path.join(__dirname, '..');
const W0 = require(path.join(ROOT, 'who.js')), KIT = require('./who-kit.js');
let fails = 0, n = 0;
const check = (ok, msg, more) => { n++; if (!ok) fails++; console.log((ok ? '✓ ' : '✗ ') + msg + (!ok && more !== undefined ? '\n    ' + JSON.stringify(more).slice(0, 600) : '')); return ok; };
const eq = (a, b, msg) => check(JSON.stringify(a) === JSON.stringify(b), msg, [a, b]);
const copy = x => JSON.parse(JSON.stringify(x));

// ---------- 假的手机 ----------
class LS {
  constructor(o) { this.m = new Map(Object.entries(o || {})); this.full = false; this.max = Infinity; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.full || String(v).length > Math.max(this.max, (this.m.get(k) || '').length)) throw new Error('QuotaExceededError'); this.m.set(k, String(v)); }   // max：满了，只能写得比原来那段短
  removeItem(k) { this.m.delete(k); }
}
const KEY = l => 'echo-island-v1' + (l && l !== 'en' ? '@' + l : '');
// 一份新存档（game.js 的 fresh() 里和「谁」有关的那几格，出厂就写着 kid）
const fresh = () => ({ coins: 5, stars: { '0-1': 3 }, settings: { learner: 'kid', ui: 'zh', family: null }, place: { lv: -1, who: '' }, teach: { v: 1 } });
const born = (who, o) => { o = o || {}; const s = KIT.save(fresh(), who); if (who) { s.settings.family = { who: KIT.flags(who).family, step: '', done: '' }; s.teach.step = 'done'; s.teach.know = 'some'; s.teach.own = { name: 'Leo' }; } if (o.agreed) s.settings.family.consent = { at: o.at || 100, v: o.agreed }; if (o.pin) s.settings.pin = '3742'; return s; };
// o = { ls（和另一个标签页共用）, who（echo-who 的内容：对象或文字）, saves: { en: 存档 }, course, token, age（账号写的）, on: false 家庭版, doc }
// 返回 { W, ls, S() 眼前这份存档, use() 接进游戏, load() 重新打开 App }
function phone(o) {
  o = o || {};
  const ls = o.ls || new LS(), ev = {}, root = { localStorage: ls, EchoTeach: { on: o.on !== false }, EchoSetup: { docV: () => P.doc }, addEventListener: (k, f) => (ev[k] = ev[k] || []).push(f), console: { error: m => P.errs.push(m) }, EchoI18n: { audience: a => P.i18n.push(a) } };
  const P = { ls, root, doc: o.doc || 'v1', errs: [], i18n: [], saved: 0, S: null, fire: (k, key) => (ev[k] || []).forEach(f => f({ key: key || '' })) };
  if (o.who !== undefined) ls.setItem('echo-who', typeof o.who === 'string' ? o.who : JSON.stringify(o.who));
  Object.keys(o.saves || {}).forEach(l => ls.setItem(KEY(l), typeof o.saves[l] === 'string' ? o.saves[l] : JSON.stringify(o.saves[l])));
  if (o.course) ls.setItem('echo-course', o.course);
  P.sign = age => { ls.setItem('echo-cloud-token', 'tok'); ls.setItem('echo-cloud-me', JSON.stringify({ id: 'u', ageGroup: age === undefined ? null : age })); P.fire('echo-account'); };
  P.out = () => { ls.removeItem('echo-cloud-token'); ls.removeItem('echo-cloud-me'); P.fire('echo-account'); };
  P.save = () => { P.saved++; ls.setItem(KEY(ls.getItem('echo-course')), JSON.stringify(P.S)); };
  P.load = () => { Object.keys(ev).forEach(k => delete ev[k]); try { P.S = JSON.parse(ls.getItem(KEY(ls.getItem('echo-course')))) || fresh(); } catch (e) { P.S = fresh(); } P.W = W0.make(root); P.W.use(() => P.S, P.save); return P; };
  P.course = l => { ls.setItem('echo-course', l); return P.load(); };
  P.file = l => JSON.parse(ls.getItem(KEY(l)));
  P.box = () => JSON.parse(ls.getItem('echo-who'));
  if ('token' in o) { ls.setItem('echo-cloud-token', 'tok'); ls.setItem('echo-cloud-me', JSON.stringify({ ageGroup: o.token })); }
  if (o.raw) { P.W = W0.make(root); return P; }
  return P.load();
}
// 三道锁都过了（who-ui.js 的 raise 走完以后）：苹果这一次说到了 cls，再改成 to
const up = (P, to, cls) => { P.W.store(cls || (to === 'teen' ? 'teen' : 'adult')); return P.W.set(to, { how: 'apple' }); };
const marks = s => [s.teach && s.teach.who, s.settings.learner, s.place.who, s.settings.family && s.settings.family.who];
const ALL4 = ['en', 'es', 'ja', 'zh'], BANDS = ['small', 'kid', 'teen', 'adult'], AUDS = ['child', 'teen', 'adult'];
const MARK = { adult: ['adult', 'open', 'adult', 'open'], teen: ['teen', 'open', 'teen', 'open'], kid: ['kid', 'kid', 'child', 'kid'], small: ['small', 'kid', 'child', 'kid'] };

console.log('— 三个来源，按最小的算（手机 5 种 × 账号 8 种 × 苹果 4 种）');
{
  const bad = [], badMix = [], badBand = []; let c = 0;
  const aud = b => (b === 'adult' || b === 'teen' ? b : 'child');
  for (const band of [null].concat(BANDS)) for (const [signed, me, was] of [[0, null, null], [0, null, 'child'], [0, null, 'teen'], [0, null, 'adult'], [1, 'child', null], [1, 'teen', 'child'], [1, 'adult', 'child'], [1, null, null], [1, null, 'child']]) for (const st of [null].concat(AUDS)) {
    const o = { who: JSON.parse(KIT.box(band, { acc: was, store: st })), saves: { en: born(band) } }; if (signed) o.token = me;
    const P = phone(o), acc = me || (was === 'child' ? 'child' : null);
    const want = AUDS[Math.min(...[aud(band), acc, st].filter(Boolean).map(x => AUDS.indexOf(x)))]; c++;
    if (P.W.aud() !== want || P.W.child() !== (want === 'child')) bad.push([band, signed, me, was, st, P.W.aud(), want]);
    const wb = want !== 'child' ? want : band === null ? null : band === 'small' ? 'small' : 'kid'; if (P.W.band() !== wb) badBand.push([band, me, was, st, P.W.band(), wb]);
    const kidPhone = aud(band) === 'child', wm = acc === 'child' ? (kidPhone ? '' : me === 'child' ? 'low' : 'left') : acc && kidPhone ? 'kid' : ''; if (P.W.mix() !== wm) badMix.push([band, signed, me, was, P.W.mix(), wm]);
  }
  check(!bad.length, c + ' 种组合，aud() 都是最小的那个；还不知道 = 孩子', bad.slice(0, 5));
  check(!badBand.length, 'band()：孩子再分 9–12 / 6–8，还不知道是 null', badBand.slice(0, 5));
  check(!badMix.length, 'mix()：low 账号更小、kid 手机更小、left 登出了但上一个是孩子账号，别的是空', badMix.slice(0, 5));
}
{
  const P = phone(); eq([P.W.aud(), P.W.band(), P.W.child(), P.W.phone()], ['child', null, true, null], '全新的手机：还不知道，按孩子保护');
  eq(P.W.can('timeLimit') && P.W.can('pin') && !P.W.can('scenes') && !P.W.ok('grown') && !P.W.ok('open') && P.W.ok('all'), true, '还不知道：孩子有的保护都有，13 岁以上的内容都没有');
}

console.log('— can()、ok() 的表');
{
  const CH = ['parentReport', 'parentSettings', 'pin', 'studyLock', 'timeLimit', 'lateLog', 'concernMark', 'parentMail', 'oldHome', 'bookMix'], OP = ['myProgress', 'scenes', 'freeTalkPage'], AD = ['adultLesson', 'adultStory', 'adultLook'];
  eq(Object.keys(W0.CAN).sort(), CH.concat(OP, AD).sort(), '名字一个不多、一个不少');
  const T = {}; BANDS.forEach(b => { const W = phone({ who: KIT.box(b) }).W; T[b] = [CH, OP, AD].map(l => [...new Set(l.map(k => W.can(k)))].join()).join(' ') + ' | ' + ['all', 'young', 'open', 'grown'].filter(f => W.ok(f)).join(','); });
  eq(T, { small: 'true false false | all,young', kid: 'true false false | all,young', teen: 'false true false | all,young,open', adult: 'false true true | all,open,grown' }, '四种人各有什么（can 三组 | ok 给哪几种）');
  const P = phone({ who: KIT.box('adult') }); eq([P.W.can('nope'), P.W.ok(undefined), P.W.ok('teen'), P.errs.length], [false, false, false, 3], '名字写错、for 漏写：不给，控制台里报出来');
}

console.log('— canTalkTo：五个门');
{
  const rosa = { name: 'Ms Rosa', g: 'f', look: 'granny', role: 'an old neighbour who is out early and late' }, sam = { name: 'Sam', g: 'm', look: 'kid', role: 'a boy who lives near the beach' };
  const D = W0.DOORS, row = (b, p) => { const W = phone({ who: KIT.box(b) }).W; return D.concat([undefined]).map(d => (W.canTalkTo(p, d) ? 1 : 0)).join(''); };
  eq(D, ['list', 'topic', 'use', 'map', 'quest'], '五个门的名字');
  eq(BANDS.map(b => row(b, sam)), ['111111', '111111', '001110', '000000'], '小孩角色：孩子不变；青少年的名单和话题里没有；成年人一个门都没有（没说哪个门按不能）');
  eq(BANDS.map(b => row(b, rosa)), ['111111', '111111', '111111', '111111'], '大人角色：谁都可以');
  eq(row('adult', null), '000000', '没有这个人：不能');
  // 认小孩：真的数据里每一个
  global.window = global; require(path.join(ROOT, 'people.js')); const NP = require(path.join(ROOT, 'talk-npcs.js')), Q = require(path.join(ROOT, 'quests.js')), SP = require(path.join(ROOT, 'tools/teach/spine.json')), LK = global.EchoPeople.LOOKS;
  eq(NP.list.filter(x => !x.book && W0.isKid(x)).map(x => x.id), ['kai', 'lily'], '聊天名单里的小孩：小凯、莉莉');
  eq(Q.list.filter(q => W0.isKid(q)).map(q => q.id), Q.list.filter(q => q.kid).map(q => q.id), '委托里的小孩：quests.js 写着 kid 的那几条（' + Q.list.filter(q => q.kid).length + ' 条）');
  const cast = SP.units.flatMap(u => Object.keys(u.cast || {}).map(k => Object.assign({ id: u.z + '.' + k }, u.cast[k]))), kids = cast.filter(c => W0.isKid(c)).map(c => c.id);
  eq(kids, ['0.sam', '1.rick', '1.lucy', '2.kid', '2.tim', '3.lily', '3.joy', '4.max', '5.amy', '5.ken', '5.mlily', '6.slucy', '7.kamy', '8.lamy', '9.lily', '10.lilsam', '11.tim', '12.kmei'], '课里 13 座岛的小孩一个不漏，大人一个不误伤');
  const PT = { 0: 'rosa', 1: 'pen', 2: 'green', 3: 'bell', 4: 'ivy', 5: 'pip', 6: 'bun', 7: 'rose', 8: 'ranger', 9: 'kim', 10: 'mei', 11: 'skier', 12: 'tang' };
  // 介绍自己几岁的：没到 18 岁的都要认得出（小花 13 岁，长相 sisB，名字、长相、身份都看不出来，漏过一次）
  const LISTED = NP.list.concat(require(path.join(ROOT, 'talk-courses.js')).list, Q.list), age = p => { const m = /^[^.!?]*?\b(\d+)[- ]years?[- ]old/i.exec(String(p.persona || p.role || '')); return m ? +m[1] : null; };
  eq([LISTED.filter(p => age(p) !== null && age(p) < 18 !== W0.isKid(p)).map(p => p.id), LISTED.filter(p => age(p) !== null && age(p) < 18).length > 5], [[], true], '聊天名单、委托里自己说了几岁的：没到 18 岁的都算小孩，别的不算');
  eq(Object.keys(PT).filter(z => { const u = SP.units.find(x => x.z === +z); return !u.cast[PT[z]] || W0.isKid(u.cast[PT[z]]); }), [], '成年人「用一用」换的那 13 个人都在、都是大人');
  eq([W0.isKid({ lookObj: LK.kidF2 }), W0.isKid({ look: LK.student2 }), W0.isKid({ look: LK.leo }), W0.isKid({ lookObj: LK.mia }), W0.isKid({ look: LK.tr2 }), W0.isKid({ lookObj: LK.guard }), W0.isKid({ kid: true, look: 'granny' }), W0.isKid({ role: 'the school nurse' })], [true, true, true, true, false, false, true, false], '长相给的是一整张（地图上的人）也认得出');
}

console.log('— 改人');
{
  const P = phone(); eq([P.W.set('adult'), P.W.aud(), P.box().log[0].how], [true, 'adult', 'first'], '第一次回答不算改大');
  eq(marks(P.S), MARK.adult, '四个旧记号跟着写');
  eq([P.W.set('teen'), P.W.aud(), P.W.needs('adult'), P.W.set('adult'), P.W.aud()], [true, 'teen', 'apple', false, 'teen'], '18+ 改成 13–17 不拦；13–17 改回 18+ 也要过锁');
  eq([up(P, 'adult', 'teen'), P.W.aud(), up(P, 'adult', 'none'), P.W.aud(), up(P, 'adult'), P.W.aud()], [false, 'teen', false, 'teen', true, 'adult'], '……苹果说是 13–17、苹果没给：都改不成；苹果说是 18+：改成了');
  eq([P.W.set('small'), P.W.band(), P.W.needs('teen'), P.W.set('teen'), P.W.set('adult', { how: 'first' }), P.W.band()], [true, 'small', 'apple', false, false, 'small'], '往小改不拦；再往大改要过关，不过关改不了（写 first 也没用）');
  eq([P.W.set('kid'), P.W.set('small'), P.W.band()], [true, true, 'small'], '9–12 和 6–8 之间不拦');
  const n0 = P.box().log.length; eq([P.W.set('teen', { how: 'gate' }), P.W.set('adult', { how: 'gate' }), P.W.set('teen', { how: 'pin' }), P.W.set('adult', { how: 'pin' }), P.W.aud(), P.W.band(), P.box().log.length - n0], [false, false, false, false, 'child', 'small', 0], '算对那道题、光输对密码：都改不大，也不留记录');
  eq([up(P, 'teen'), P.W.aud(), P.box().log.slice(-1)[0].how, P.W.log().slice(-1)[0].from], [true, 'teen', 'apple', 'small'], '三道锁都过了：改成了');
  P.W.set('kid'); eq([up(P, 'adult'), P.W.aud(), marks(P.S)], [true, 'adult', MARK.adult], '孩子改成 18+：也是三道锁');
  P.W.set('kid'); P.load(); eq([P.W.sure(), P.W.shared(), P.W.set('adult', { how: 'apple' }), P.W.aud()], [null, 'adult', false, 'child'], '重新打开以后：上次苹果给过的不算，要这一次再问'); up(P, 'adult');
  eq([P.W.set('big'), P.W.set(null), P.W.set(undefined, { how: 'pin' }), P.W.aud()], [false, false, false, 'adult'], '不认识的人：不改');
  const Q2 = phone(); Q2.W.set('kid'); eq([Q2.W.set('adult'), Q2.W.band()], [false, 'kid'], '第一次打开选了孩子，退回去再选大人：也要过锁');
  const t = phone(); eq([t.W.needs('adult'), t.W.set('adult'), t.W.aud()], ['', true, 'adult'], '第一次就说自己是大人（苹果没给）：信他，和以前一样');
  const c = phone(); c.W.store('child'); eq([c.W.needs('adult'), c.W.set('adult'), c.W.aud(), c.W.set('teen'), c.W.aud()], ['apple', true, 'child', true, 'child'], '苹果说是孩子：第一次选大人、选 13–17，都还按孩子');
  c.W.store('adult'); eq([c.W.aud(), c.W.shared()], ['child', 'child'], '……苹果后来改口说是大人：不过锁，不会自己变大');
}
{
  const P = phone({ who: KIT.box('kid'), saves: { en: born('kid') } }), r = [];
  for (let i = 0; i < 5; i++) r.push(P.W.gateMiss() > 0);
  eq([r, P.W.gateLeft() > 9.9 * 60e3, P.W.set('adult', { how: 'gate' }), P.W.band()], [[false, false, false, false, true], true, false, 'kid'], '那道题错满 5 次：等 10 分钟，这时说「过了」也不算');
  P.load(); eq([P.W.gateLeft() > 9.9 * 60e3, P.W.set('teen', { how: 'gate' })], [true, false], '关掉重开也不能少等');
  eq([up(P, 'teen'), P.W.gateLeft()], [true, 0], '三道锁不受影响，也清掉那个倒计时'); P.W.set('kid');
  const Q4 = phone({ who: KIT.box('kid'), saves: { en: born('kid') } }), now = Date.now; try { let t = now() + 4 * 365 * 864e5; Date.now = () => t; for (let i = 0; i < 5; i++) Q4.W.gateMiss(); t = now(); const left = Q4.W.gateLeft(); t += 11 * 60e3; Q4.load();
    eq([left, Q4.W.gateLeft(), Q4.W.set('kid', { how: 'gate' })], [10 * 60e3, 0, true], '错的时候手机时间快了四年、后来改对了：再等 10 分钟就好，不会一直锁着'); } finally { Date.now = now; }
}

console.log('— 四门课的存档一起变');
{
  const saves = {}; ALL4.forEach(l => (saves[l] = born('adult'))); saves.es.coins = 77; const P = phone({ saves, course: 'ja' });
  P.W.set('small'); eq(ALL4.map(l => marks(P.file(l))), ALL4.map(() => MARK.small), '英、西、日、中四份存档的四个记号都改了');
  eq([P.file('es').coins, P.file('zh').stars, P.file('en').settings.ui, P.file('en').teach.own], [77, { '0-1': 3 }, 'zh', { name: 'Leo' }], '别的一格都没动');
  P.course('zh'); eq([P.W.band(), P.W.set('adult'), P.W.set('adult', { how: 'pin' }), up(P, 'adult')], ['small', false, false, true], '换到中文课：还是同一个人，往大改照样要过锁');
  eq(ALL4.map(l => marks(P.file(l))), ALL4.map(() => MARK.adult), '在中文课里过了三道锁：四份一起变回来');
  const N = phone({ who: KIT.box('teen'), saves: { en: born('teen') } }); N.ls.setItem('echo-island-v1-bak1', 'x'); N.ls.setItem('echo-island-v1@es-pos', '{"a":1}'); N.W.set('adult'); eq([N.ls.getItem('echo-island-v1-bak1'), N.ls.getItem('echo-island-v1@es-pos')], ['x', '{"a":1}'], '备份、位置那几格不碰');
}

console.log('— 老存档搬过来（四门课，取最小的；分不清的问一次）');
{
  const mig = saves => { const P = phone({ saves }); return [P.W.phone(), P.W.aud()]; }, S0 = (o, f) => { const s = fresh(); Object.assign(s.settings, o.settings || {}); Object.assign(s.place, o.place || {}); s.teach = 'teach' in o ? o.teach : s.teach; if (f) s.settings.family = f; return s; };
  eq(mig({ en: born('adult'), es: born('adult'), ja: born('kid'), zh: born('teen') }), ['kid', 'child'], '四门课说法不一样：取最小的');
  eq(mig({ en: born('adult'), ja: born('teen') }), ['teen', 'teen'], '成年人和青少年各说各的：青少年');
  eq(mig({ en: born('small'), ja: born('kid') }), ['small', 'child'], '6–8 和 9–12：6–8');
  eq(mig({ en: fresh() }), [null, 'child'], '出厂就写着 kid 的空存档：不算选过，问一次');
  eq(mig({ en: born('adult'), es: fresh() }), ['adult', 'adult'], '别的课是没动过的空存档：不影响');
  eq(mig({ en: S0({ settings: { learner: 'open' } }) }), [null, 'child'], '只写着「自己学」：分不清青少年还是成年人，问一次，答之前按孩子保护');
  eq(mig({ en: S0({ settings: { learner: 'open' } }, { who: 'open', done: 'x', consent: { at: 1, v: 'v1' } }) }), [null, 'child'], '首次设置走的「自己学」：也分不清');
  eq(mig({ en: S0({ settings: { learner: 'open' }, place: { who: 'teen' } }) }), ['teen', 'teen'], '水平检测里选过青少年：就是青少年');
  eq(mig({ en: S0({ settings: { learner: 'open' }, place: { who: 'adult' } }) }), ['adult', 'adult'], '水平检测里选过「成人 18 岁以上」：成年人');
  eq(mig({ en: S0({ settings: { learner: 'open' }, place: { who: 'child' } }) }), ['kid', 'child'], '水平检测里选过孩子、后来改成「自己学」：对不上，按孩子');
  eq(mig({ en: S0({ place: { who: 'adult' } }) }), [null, 'child'], '水平检测里选了成人、可是没换成「自己学」：问一次');
  eq(mig({ en: S0({}, { done: '2026-11-01', step: 'done' }) }), ['kid', 'child'], '家长走完了首次设置（那时候 who 不写）：孩子');
  eq(mig({ en: S0({ settings: { learner: 'open' }, teach: { v: 1, who: 'adult', old: 1, step: 'done' } }) }), [null, 'child'], '新教学替老存档猜的「大人」：不算，问一次');
  eq(mig({ en: S0({ settings: { learner: 'open' }, place: { who: 'adult' }, teach: { v: 1, who: 'adult', know: 'none', step: 'done', own: {} } }) }), [null, 'child'], '清空进度、新开一门课时自己补上的「大人」：不算，问一次');
  { const s = born('adult'); s.settings.learner = 'kid'; eq(mig({ en: s }), ['kid', 'child'], '选过大人、后来在设置里改成「孩子」（那时只改一个记号）：孩子'); }
  { const s = born('kid'); s.settings.learner = 'open'; eq(mig({ en: s }), ['kid', 'child'], '选过孩子、后来只有 learner 是「自己学」：还是孩子（不让人变大）'); }
  eq(mig({ en: '{坏的', es: born('teen') }), ['teen', 'teen'], '有一份存档读不出来：看别的');
  eq(mig({}), [null, 'child'], '什么都没有：还不知道');
  // 一千种乱写的记号：搬过来的人，永远不比任何一份存档里真的说过的更大
  let s = 7; const rnd = l => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return l[(s >>> 8) % l.length]; }, bad = [];
  for (let i = 0; i < 1000; i++) {
    const saves = {}, said = [];
    ALL4.forEach(l => { if (rnd([0, 1, 1])) { const x = { settings: { learner: rnd(['kid', 'open', undefined]), family: rnd([null, undefined, { who: 'kid' }, { who: 'open' }, { done: 'x' }, { who: 'open', consent: { at: 5, v: 'v1' } }, { consent: { at: 6, v: 'v1' } }]) }, place: rnd([null, { who: '' }, { who: 'child' }, { who: 'teen' }, { who: 'adult' }]), teach: rnd([undefined, { v: 1 }, { who: 'adult' }, { who: 'teen' }, { who: 'kid' }, { who: 'small' }, { who: 'adult', old: 1 }]) }; saves[l] = JSON.parse(JSON.stringify(x)); const t = (x.teach || {}).who, p = (x.place || {}).who; if (t) said.push(t); if (p) said.push(p === 'child' ? 'kid' : p); } });
    const P = phone({ saves }), b = P.W.phone(), min = Math.min(9, ...said.map(q => BANDS.indexOf(q)));
    if (b !== null && BANDS.indexOf(b) > min) bad.push([saves, b]);
    if (b === null && P.W.aud() !== 'child') bad.push([saves, 'null']);
    if (P.box().consent.parent && !['kid', 'small'].includes(b)) bad.push([saves, 'parent']);
  }
  check(!bad.length, '1,000 份乱写的老存档：没有一次比存档里说过的更大', bad.slice(0, 2));
}
{
  const P = phone({ saves: { en: born('adult'), ja: born('kid') } }); eq([marks(P.file('en')), marks(P.file('ja')), P.S.settings.learner], [MARK.kid, MARK.kid, 'kid'], '搬完以后抄本写成一致的（英语课那份也变成孩子）');
  const raw = JSON.stringify(born('adult')), N = phone({ saves: { en: raw }, raw: true }); eq([N.W.aud(), N.ls.getItem('echo-who'), N.ls.getItem(KEY('en')) === raw], ['adult', null, true], '还没接进游戏时只看不写：存档、echo-who 都没动');
}

console.log('— 清空、恢复备份、换语言：不会变大，也不会带回同意');
{
  const P = phone({ saves: { en: born('adult', { agreed: 'v1' }) } }); eq([P.W.aud(), P.W.agreed()], ['adult', true], '大人同意过');
  const bak = copy(P.S);
  P.W.set('kid'); eq([P.W.agreed(), P.W.child()], [false, true], '改成孩子：大人自己的同意对孩子不算');
  P.S = copy(bak); P.save(); P.load(); eq([P.W.band(), P.W.agreed(), marks(P.S)], ['kid', false, MARK.kid], '恢复一份大人时候的备份：还是孩子，没有同意，记号改回孩子');
  const f = fresh(); f.settings = P.S.settings; f.teach = { v: 1, who: 'adult', know: 'none', step: 'done', own: {} }; P.S = f; P.W.sync(); eq([P.W.band(), P.W.agreed(), marks(P.S)], ['kid', false, MARK.kid], '清空进度（新存档自己补了「大人」）：还是孩子');
  P.course('es'); eq([P.W.band(), P.W.agreed(), marks(P.S)], ['kid', false, MARK.kid], '开一门没学过的西语课（出厂的空存档）：还是孩子');
  P.ls.setItem(KEY('ja'), JSON.stringify(born('adult', { agreed: 'v1', at: 999 }))); P.course('ja'); eq([P.W.band(), P.W.agreed(), marks(P.S)], ['kid', false, MARK.kid], '换到一门以前是大人在学、也同意过的课：还是孩子，那份同意不算');
}
{
  const P = phone({ saves: { en: born('adult', { agreed: 'v1' }) } }); P.S = born('small', { agreed: 'v1', at: 999 }); P.save(); P.load();
  eq([P.W.band(), P.W.agreed(), P.W.set('adult'), P.box().log.slice(-1)[0].how], ['small', false, false, 'lower'], '恢复的备份里是更小的人：改小；备份里的家长同意也不带过来；往大改要过关');
  const N = phone(); N.S = born('adult'); N.save(); N.load(); eq([N.W.phone(), N.W.child()], [null, true], '还没回答就恢复了大人的备份：不替他回答，照样问一次');
  const K = phone(); K.S = born('kid'); K.save(); K.load(); eq([K.W.phone(), K.W.set('adult')], ['kid', false], '还没回答就恢复了孩子的备份：就是孩子');
}

console.log('— 同意按人记，不按课记');
{
  const P = phone({ saves: { en: born('adult') } }); eq([P.W.agreed(), P.W.agree('v1'), P.W.agreed()], [false, true, true], '在英语课里同意');
  P.course('zh'); eq(P.W.agreed(), true, '再开中文课：同一个人，还算数');
  P.W.set('kid'); eq(P.W.agreed(), false, '在中文课里换成孩子：不算'); P.course('en'); eq(P.W.agreed(), false, '回到英语课：也不算');
  P.W.agree('v1', { of: 'parent' }); eq([P.W.agreed(), Object.keys(P.box().consent).filter(k => P.box().consent[k])], [true, ['self', 'parent']], '家长替孩子同意：记在 parent');
  eq([up(P, 'adult'), P.W.agreed(), P.box().consent.self], [true, false, null], '孩子改大了：以前大人按过的那份不接着算，要自己再看一遍说明');
  P.W.agree('v1'); P.W.set('teen'); eq([P.W.agreed(), up(P, 'adult'), P.W.agreed(), P.W.set('teen')], [false, true, true, true], '成年人的手机给了 13–17 岁的人：大人按过的（写着已年满 18 周岁）对他不算，要自己看一遍；换回来还算');
  P.W.agree('v1'); eq([P.W.agreed(), up(P, 'adult'), P.W.agreed()], [true, true, true], '13–17 自己同意过、到了 18 岁：还算数');
  P.W.agree('v1'); P.W.set('kid'); up(P, 'teen'); eq(P.W.agreed(), false, '成年人 → 孩子 → 过锁改成 13–17：也不算');
  P.load(); up(P, 'adult'); P.W.agree('v1'); P.sign('teen'); eq([P.W.aud(), P.W.agreed()], ['teen', false], '成年人的手机登录 13–17 的账号：也不算'); P.out(); eq(P.W.agreed(), true, '登出：还算'); P.W.set('kid'); up(P, 'teen'); P.W.agree('v1');
  P.doc = 'v2'; eq([P.W.agreed(), P.W.agree('v2', { of: 'parent' }), P.W.agreed(), P.W.agree('v2', { of: 'self' }), P.W.agreed()], [false, false, false, true, true], '说明换了版本：要重新同意；给家长看的那一页，不能算成本人同意');
  eq([P.W.agree('', { off: true }), P.W.agreed()], [true, false], '收回同意');
}
{
  const c = s => phone({ saves: s }).box().consent;
  eq([c({ en: born('kid', { agreed: 'v1', at: 5 }) }).parent, c({ en: born('kid', { agreed: 'v1' }) }).self], [{ at: 5, v: 'v1' }, null], '老存档从头到尾是孩子的：算家长同意的');
  eq([c({ en: born('teen', { agreed: 'v1', at: 5 }) }).self, c({ en: born('teen', { agreed: 'v1' }) }).parent], [{ at: 5, v: 'v1', by: 'teen' }, null], '老存档是 13 岁以上的：算自己同意的');
  const x = born('adult', { agreed: 'v1' }); x.settings.learner = 'kid'; eq(c({ en: x }), { self: null, parent: null }, '大人同意过、后来改成孩子的存档：分不清是谁的，不要');
  const P = phone({ saves: { en: born('adult', { agreed: 'v1' }), ja: born('kid') } }); eq([P.W.band(), P.W.agreed()], ['kid', false], '英语课里大人同意过、日语课是孩子：按孩子算，同意不算');
  eq(c({ en: born('adult', { agreed: 'v0', at: 5 }), es: born('adult', { agreed: 'v1', at: 9 }), zh: born('adult', { agreed: 'v0', at: 7 }) }).self, { at: 9, v: 'v1', by: 'adult' }, '几门课都同意过：留最近的');
}

console.log('— 谁按的同意就是谁的：echo-who 没了、坏了、恢复备份，都不会算到别人头上');
{
  // 旧的那一格（settings.family.consent）现在的页面还在写、还在读，所以两边一起看
  const press = P => { P.W.agree(P.doc); P.S.settings.family.consent = { at: Date.now(), v: P.doc }; P.save(); }, old = P => !!(P.S.settings.family && P.S.settings.family.consent);
  const lose = [['删掉', P => P.ls.removeItem('echo-who')], ['写成乱的', P => P.ls.setItem('echo-who', '{乱')], ['写成 {}', P => P.ls.setItem('echo-who', '{}')]];
  for (const [w, f] of lose) {
    const P = phone({ saves: { en: born('adult'), es: born('adult') } }); press(P); const bak = copy(P.S);
    P.W.set('kid'); eq([old(P), P.file('es').settings.family.consent || null], [false, null], '大人同意过、改成孩子：存档里那份旧的也去掉（echo-who ' + w + '）');
    f(P); P.load(); eq([P.W.aud(), P.W.agreed(), P.box().consent], ['child', false, { self: null, parent: null }], '……重新打开：还是孩子，大人的同意没有变成家长替他同意的');
    P.S = copy(bak); P.save(); P.load(); f(P); P.load(); eq([P.W.aud(), P.W.agreed(), old(P)], ['child', false, false], '……孩子的手机恢复了大人的备份，再来一次：一样');
    const K = phone({ saves: { en: born('kid') } }); press(K); up(K, 'adult'); f(K); K.load(); up(K, 'adult'); eq([K.W.aud(), K.W.agreed()], ['adult', false], '反过来：家长替孩子同意的，改成成年人以后也不算他自己的');
    const T = phone({ saves: { en: born('adult') } }); press(T); T.W.set('teen'); f(T); T.load(); eq([T.W.phone(), T.W.agreed(), old(T)], ['teen', false, false], '成年人改成 13–17：也一样');
  }
  const M2 = phone({ saves: { en: born('adult', { agreed: 'v1' }), ja: born('teen') } }); eq([M2.W.aud(), M2.W.agreed()], ['teen', false], '老存档：英语课是成年人（同意过）、日语课是青少年：按青少年，成年人那份不算');
  const Y = phone({ saves: { en: born('kid', { agreed: 'v1' }) } }); Y.load(); eq([Y.W.agreed(), old(Y)], [true, true], '孩子的存档、家长同意过，没换过人：好好的，旧的那格也还在');
  // 乱点两千次：每一份同意都记着是谁按的，算数的时候一定是同一种人（13–17 自己按的，到了 18 岁还算）
  const now = Date.now, bad = []; let clock = 1.8e12, s = 11; const rnd = l => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return l[(s >>> 8) % l.length]; };
  Date.now = () => (clock += 1000);
  try {
    for (let i = 0; i < 100 && !bad.length; i++) {
      const P = phone({ saves: { en: born(rnd(BANDS)) } }), by = {}, baks = [], log = [];
      for (let j = 0; j < 20 && !bad.length; j++) {
        const op = rnd(['set', 'set', 'set', 'agree', 'agree', 'bak', 'restore', 'lose', 'course', 'sign', 'load']); let what = op;
        if (op === 'set') { const b = rnd(BANDS), how = rnd(['', 'pin', 'gate', 'apple']); what += ' ' + b + ' ' + how; if (how === 'apple') P.W.store('adult'); P.W.set(b, { how }); P.save(); }
        else if (op === 'agree') { const a = P.W.aud(), side = x => x === 'teen' || x === 'adult'; P.W.agree('v1'); const c = P.box().consent[side(a) ? 'self' : 'parent']; by[c.at] = a; if (P.S.settings.family && side(a) === side(P.W.phone())) { P.S.settings.family.consent = copy(c); P.save(); } }   // 手机和账号说的不一样时，旧的那格不写（B 包以后公开版一律不写）
        else if (op === 'bak') baks.push(copy(P.S)); else if (op === 'restore' && baks.length) { P.S = copy(rnd(baks)); P.save(); P.load(); }
        else if (op === 'lose') { rnd(lose)[1](P); P.load(); } else if (op === 'course') P.course(rnd(ALL4)); else if (op === 'sign') (rnd([0, 1]) ? P.sign(rnd(AUDS)) : P.out()); else P.load();
        log.push(what);
        const a = P.W.aud(), box = P.box().consent, ph = P.W.phone(), pa = ph === 'teen' || ph === 'adult' ? ph : 'child', fine = (who, c) => !c || by[c.at] === undefined || by[c.at] === who || (who === 'adult' && by[c.at] === 'teen');
        if (P.W.agreed() && !fine(a, box[a === 'child' ? 'parent' : 'self'])) bad.push([log, a, box, by]);
        const f = P.S.settings.family; if (ph !== null && f && f.consent && op !== 'sign' && by[f.consent.at] !== undefined && a === pa && !fine(pa, f.consent)) bad.push([log, 'old', pa, f.consent, by]);
      }
    }
  } finally { Date.now = now; }
  check(!bad.length, '换人、同意、备份、丢 echo-who、换课、登录乱点 2,000 次：没有一份同意算到别人头上', bad[0]);
}

console.log('— 网页开着两个标签页');
{
  // 两个标签页共用一个 localStorage，各有各的存档在手里。b 忙着的时候，a 的改动它还没看到
  const two = who => { const a = phone({ who: KIT.box(who, { at: 1000 }), saves: { en: born(who) } }), b = phone({ ls: a.ls }); a.saved = b.saved = 0; return [a, b]; };
  { const [a, b] = two('adult'); a.W.set('kid'); b.W.gateMiss(); eq(a.box().band, 'adult', '（b 手里旧的那份盖上去了）'); a.fire('storage', 'echo-who'); b.fire('storage', 'echo-who');
    eq([a.box().band, a.W.aud(), b.W.aud(), marks(b.S)], ['kid', 'child', 'child', MARK.kid], '一个标签页改成孩子、另一个忙着又写回成年人：还是孩子，两边都是'); }
  { const [a, b] = two('kid'); up(a, 'adult'); b.fire('storage', 'echo-who'); eq([b.W.aud(), marks(b.S), b.saved], ['adult', MARK.adult, 0], '过了三道锁：另一个标签页跟着变，存档的记号只改手里的，不替它存');
    b.save(); b.load(); eq([b.W.aud(), b.box().band], ['adult', 'adult'], '……它再存一次、重新打开：不会又变回孩子'); }
  { const [a, b] = two('adult'); a.W.set('kid'); up(a, 'teen'); b.fire('storage', 'echo-who'); eq([b.W.aud(), b.box().band], ['teen', 'teen'], '往小的一律认'); }
  { const [a, b] = two('kid'); const now = Date.now; try { Date.now = () => 500; up(a, 'teen'); } finally { Date.now = now; } b.fire('storage', 'echo-who'); eq(b.W.aud(), 'teen', '改的时候手机时间比上次还早：新的还是新的'); }
}

console.log('— 账号：登录、登出、删号');
{
  const P = phone({ who: KIT.box('adult'), saves: { en: born('adult') } }); P.sign('child'); eq([P.W.aud(), P.W.band(), P.W.mix(), P.box().band], ['child', 'kid', 'low', 'adult'], '大人的手机登录孩子账号：按孩子，手机上选的不动');
  eq([up(P, 'teen', 'adult'), P.W.aud(), P.W.mix()], [true, 'child', 'low'], '过了锁也只改手机，账号还是孩子');
  P.out(); eq([P.W.aud(), P.W.mix(), P.W.needs('adult')], ['child', 'left', 'apple'], '登出（或者删掉账号）：还按孩子');
  P.load(); eq([P.W.aud(), P.W.mix()], ['child', 'left'], '重新打开 App：还记着');
  eq([P.W.set('adult'), P.W.set('teen', { how: 'gate' }), P.W.aud(), P.W.mix()], [false, true, 'child', 'left'], '没过锁：选了什么记下来，但是不会变大');
  eq([up(P, 'adult'), P.W.aud(), P.W.mix()], [true, 'adult', ''], '过了锁：解开');
  P.sign('child'); P.out(); P.sign('teen'); eq([P.W.aud(), P.W.mix()], ['teen', ''], '登录一个 13 岁以上的账号：解开，按账号和手机里小的算'); P.out(); eq(P.W.aud(), 'adult', '登出以后只看手机');
  P.sign('child'); P.out(); P.sign(null); eq([P.W.aud(), P.W.mix()], ['child', 'left'], '登录一个还没写年龄的新账号：不会因为换号就变大');
  const K = phone({ who: KIT.box('kid'), saves: { en: born('kid') } }); K.sign('adult'); eq([K.W.aud(), K.W.mix(), K.W.can('timeLimit')], ['child', 'kid', true], '孩子的手机登录大人的账号：还是孩子，mix() = kid（AI 聊天要先停）');
  const X = phone({ who: KIT.box('adult'), saves: { en: born('adult') } }); X.ls.setItem('echo-cloud-token', 't'); X.ls.setItem('echo-cloud-me', '{"ageGroup":"grownup"}'); eq(X.W.aud(), 'child', '账号里写的年龄不认识：按孩子');
  X.ls.setItem('echo-cloud-me', '{坏的'); eq(X.W.aud(), 'child', '账号那一格坏了：上一次的还记着');
  const A = phone({ who: KIT.box('adult') }); A.W.store('teen'); eq([A.W.aud(), A.W.set('adult'), A.W.aud()], ['teen', true, 'teen'], '苹果说是青少年：手机上选大人也不会变大'); A.W.store(null); eq([A.W.aud(), A.W.shared()], ['teen', 'teen'], '……以后苹果没有给：记着小的，不会因为没给就变大');
  const B = phone({ who: KIT.box('adult') }); B.W.store(null); eq([B.W.aud(), B.W.shared()], ['adult', null], '苹果从来没给过：不算这一个来源'); B.W.store('adult', { checked: true }); eq([B.W.sure(), B.W.shared()], [{ cls: 'adult', checked: true }, 'adult'], '苹果说是 18+、查过证件：这一次打开里问得到'); B.W.store('none'); eq([B.W.shared(), B.W.aud()], [null, 'adult'], '18+ 后来不给了：不再记「给过」');
  eq([B.box().log, JSON.stringify(B.box()).includes('checked')], [[], false], '苹果给了什么不进记录，查没查过证件不写进手机');
}

console.log('— 存的东西坏了、存不进去');
{
  const bad = []; ['{坏', 'null', '[]', '"x"', '{"band":"big"}', '{}', '{"band":5}'].forEach(t => { const P = phone({ who: t, saves: { en: born('kid') } }); if (P.W.aud() !== 'child' || P.W.set('adult')) bad.push([t, P.W.aud()]); const Q2 = phone({ who: t, saves: { en: born('adult') } }); if (Q2.W.aud() !== 'child' || Q2.W.mix() !== 'left' || Q2.W.set('teen', { how: 'gate' }) && Q2.W.aud() !== 'child' || !up(Q2, 'adult') || Q2.W.aud() !== 'adult') bad.push([t, 'adult', Q2.W.aud(), Q2.W.mix()]); });
  check(!bad.length, 'echo-who 坏了：从抄本里认人，先按孩子保护，过一次锁就好', bad);
  const P = phone({ who: { v: 1, band: 'adult', acc: 'x', store: null }, saves: { en: born('adult') } }); eq(P.W.aud(), 'child', 'acc 写坏了：按孩子');
  const Q3 = phone({ who: KIT.box('kid'), saves: { en: born('kid') } }); Q3.ls.full = true; const live = copy(Q3.S); eq([up(Q3, 'adult'), Q3.W.aud(), marks(Q3.S)], [false, 'child', marks(live)], '空间满了：往大改没存进去就不算改');
  const Q4 = phone({ who: KIT.box('adult'), saves: { en: born('adult') } }); const sv = Q4.save; Q4.save = () => { }; Q4.ls.full = true; Q4.W.set('kid'); eq(Q4.W.aud(), 'child', '空间满了：往小改当场就生效'); Q4.ls.full = false; Q4.save = sv; Q4.save(); Q4.load(); eq(Q4.W.aud(), 'child', '下次打开从抄本里认出来，照样是孩子');
  const Q5 = phone({ who: KIT.box('adult', { log: Array(3).fill({ from: 'teen', to: 'adult', at: 1.7e12, how: 'free' }) }), saves: { en: born('adult') } }); Q5.ls.max = 0; Q5.W.set('kid'); eq([Q5.box().band, Q5.box().log], ['kid', []], '空间一个字都不剩：不带记录再存一次，人存得进去');
  const r = { EchoTeach: { on: true } }; Object.defineProperty(r, 'localStorage', { get() { throw new Error('SecurityError'); } }); const W = W0.make(r); eq([W.aud(), W.child(), W.agreed(), W.mix()], ['child', true, false, ''], '浏览器不让用 localStorage：不报错，按孩子');
}

console.log('— 改了以后告诉别人');
{
  const P = phone({ who: KIT.box('adult'), saves: { en: born('adult') } }), got = [], off = P.W.on('change', (a, b) => got.push([a.aud, a.band, b.aud])); P.W.on('change', () => { throw new Error('别人出错'); });
  P.W.set('adult'); eq(got, [], '没变：不叫'); P.W.set('kid'); P.W.set('small'); P.sign('adult'); eq(got, [['child', 'kid', 'adult'], ['child', 'small', 'child'], ['child', 'small', 'child']], '人变了、9–12 改 6–8、和账号对不上了：都叫；有一个出错不影响别的');
  off(); P.sign('adult'); up(P, 'teen'); eq([got.length, P.i18n.slice(-1)[0], P.i18n[0]], [3, 'teen', 'adult'], '退订以后不叫；字表每次都换成现在这个人的说法');
  P.W.set('kid'); eq(P.i18n.slice(-1)[0], '', '孩子：字表用原句');
}

console.log('— 家庭版：只转述 learner，什么新东西都没有');
{
  const P = phone({ on: false, saves: { en: born('adult') } }); P.S.settings.learner = 'kid';
  eq([P.W.pub(), P.W.child(), P.W.band(), P.W.mix(), P.ls.getItem('echo-who')], [false, true, 'kid', '', null], 'learner 是 kid：孩子；不写 echo-who');
  eq(['pin', 'studyLock', 'timeLimit', 'parentReport', 'oldHome', 'bookMix', 'myProgress', 'scenes', 'freeTalkPage', 'adultStory'].map(k => P.W.can(k)), [true, true, true, true, true, true, false, false, false, false], '孩子：原来有的都有，新的都没有');
  P.S.settings.learner = 'open'; eq([P.W.child(), P.W.can('timeLimit'), P.W.can('studyLock'), P.W.can('parentReport'), P.W.can('oldHome'), P.W.can('myProgress'), P.W.can('scenes'), P.W.can('adultLook'), P.W.ok('all'), P.W.ok('open'), P.W.canTalkTo({ look: 'kid', kid: true }, 'list')], [false, false, false, true, true, false, false, false, true, false, true], '「自己学」：没有学习锁、不限时，别的和以前一样（周报、老首页都在），新的一样也没有');
  P.sign('child'); eq([P.W.child(), P.W.mix()], [false, ''], '家庭版不看账号里的年龄（和以前一样）');
  const four = marks(P.S).slice(); P.W.set('kid'); eq([P.S.settings.learner, marks(P.S)[0], marks(P.S)[2], P.ls.getItem('echo-who')], ['kid', four[0], four[2], null], 'set()：只改 learner 一个');
  P.S.settings.family = { consent: { at: 1, v: 'v1' } }; eq([P.W.agreed(), P.W.agree('v1')], [true, false], '同意照旧看存档里那一格'); eq(P.i18n.every(x => x === ''), true, '字表从来不换说法');
}

console.log('— 字表的第二层');
{
  const I = require(path.join(ROOT, 'i18n.js')), TX = require(path.join(ROOT, 'who-texts.js'));
  const L7 = I.LANGS.map(x => x.id), add = (k, f) => I.add(L7.reduce((o, l) => { o[l] = { [k]: f(l) }; return o; }, {}));
  add('zz.a', l => l + ' 原句 {n}'); add('zz.a@open', l => l + ' 开放 {n}'); add('zz.a@adult', l => l + ' 成年 {n}'); add('zz.b', l => l + ' 原句'); add('zz.b@teen', l => l + ' 青少年'); add('zz.b.c', l => l + ' 原句 {lang}'); add('zz.b.c@open', l => l + ' 开放 {lang}'); add('zz.b@open', l => l + ' 开放'); add('zz.d', l => l + ' 只有原句');
  I.add({ zh: { 'zz.r': ['一', '二'], 'zz.r@open': ['三'], 'zz.p': { other: '{n} 天' }, 'zz.p@open': { other: '{n} 个日子' } } });
  I.set('es'); const row = () => ['zz.a', 'zz.b', 'zz.d'].map(k => I.t(k, { n: 3 }));
  I.audience('adult'); eq(row(), ['es 成年 3', 'es 开放', 'es 只有原句'], '成年人：@adult → @open → 原句'); I.audience('teen'); eq(row(), ['es 开放 3', 'es 青少年', 'es 只有原句'], '青少年：@teen → @open → 原句');
  I.audience(''); eq(row(), ['es 原句 3', 'es 原句', 'es 只有原句'], '孩子：原句'); I.audience('child'); eq(row(), ['es 原句 3', 'es 原句', 'es 只有原句'], '孩子（写成 child 也一样）：原句');
  I.variant('.c', () => ({ lang: '日本語' })); eq(I.t('zz.b'), 'es 原句 日本語', '学别的语言、孩子：照旧用 .c'); I.audience('teen'); eq([I.t('zz.b'), I.t('zz.a', { n: 1 })], ['es 开放 日本語', 'es 开放 1'], '学别的语言、青少年：先「键.c@open」（{lang} 也填上），再「键@…」'); I.variant('');
  I.set('zh'); I.audience('adult'); eq([I.raw('zz.r'), I.t('zz.p', { n: 2 }), I.h('zz.a', { n: '<b>' })], [['三'], '2 个日子', 'zh 成年 &lt;b&gt;'], 'raw()、复数、h() 也走第二层'); I.audience(''); eq([I.raw('zz.r'), I.t('zz.p', { n: 2 })], [['一', '二'], '2 天'], '孩子：raw()、复数照旧');
  // who-texts.js 里每一行：孩子七种语言拿到的字，和没有第二层时一字不差
  const at = TX.rows.map(r => r[0]).filter(k => /@/.test(k)), base = [...new Set(at.map(k => k.split('@')[0]))]; base.forEach(k => { if (!I.has(k)) add(k, l => 'BASE ' + l); });
  const bad = []; L7.forEach(l => { I.audience(''); const a = base.map(k => I.t(k, null, l)); if (a.some(x => at.length && !x)) bad.push(l); a.forEach((x, i) => { if (x !== (I.raw(base[i], l) && typeof I.raw(base[i], l) === 'string' ? I.raw(base[i], l) : x)) bad.push([l, base[i]]); }); });
  check(!bad.length && at.length > 30, 'who-texts.js 的 ' + at.length + ' 个「@」键：孩子拿到的都是原句（七种语言）', bad.slice(0, 3));
  I.audience('adult'); const no = []; at.filter(k => /@(adult|open)$/.test(k)).forEach(k => L7.forEach(l => { const b = k.split('@')[0]; if (/\.c$/.test(b)) return; const want = I.raw(at.includes(b + '@adult') ? b + '@adult' : k, l); if (JSON.stringify(I.raw(b, l)) !== JSON.stringify(want)) no.push([k, l]); }));
  check(!no.length, '成年人：每个「@」键七种语言都找得到', no.slice(0, 3)); I.audience(''); I.set('zh');
}

console.log(fails ? '\n' + fails + ' 项没过（共 ' + n + '）' : '\n全部通过（' + n + '）');
process.exit(fails ? 1 : 0);
