// 按人分流（2026-12-23）：账号上的年龄和手机带来的 who 取小（API.md §8「who」）。
// 账号 × 手机所有组合：能不能聊、发给 AI 的提示词写的是谁；手机是孩子、账号是 13 岁以上：聊天、检测、打勾三样 403（need: who）；
// 平常的服务器（孩子那一栏关着）上：孩子、没带 who、认不得的一律 closed；没有「上次」的记忆（只有确认了成年的有）；
// 成年人不和小孩角色聊；生活情景（scene）该拒绝的拒绝、这次的数带回手机；走哪家 AI 也按取小以后的年龄；谷歌的安全档位
import { createRequire } from 'node:module';
import { ok, eq, until } from './lib.js';
import { KID_ROLE } from '../src/who.js';

const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const require = createRequire(import.meta.url);

export default async function (C) {
  // 老的那张表（孩子那一栏打开、要家长同意的样子）在 KID 上查，配置改了随时用得上；平常的那张在最后面（C.A）
  const { KID: A, F } = C;
  const CORE = (await import('../../talk-core.js')).default, SC = (await import('../../talk-scenes.js')).default;
  const PLACE = (await import('../../placement-data.js')).default, QUESTS = (await import('../../quests.js')).default;
  const item = PLACE.en.items.find(x => x.skill === 'speak' && x.kind === 'answer');
  const person = { name: 'Tom', g: 'm', kid: false, role: 'a friendly villager', island: 'Hello Island', lines: ['Hi! I am Tom.'], words: ['Hi!'] };
  const turns = [{ who: 'npc', text: 'Hi! I am Tom.' }, { who: 'you', text: 'Hi Tom, nice to meet you.' }];

  // 家长同意过的孩子账号
  const granted = async X => {
    const k = await C.signup(X, { age: 'child', bare: true }), p = C.uniq('parent'), n = F.mails.length;
    await X.api('POST', '/v1/consent/request', { token: k.token, body: { parentEmail: p } });
    const m = F.mails.slice(n).find(q => q.to[0] === p);
    await X.api('POST', new URL(/(https?:\/\/\S+\/v1\/consent\/c\/[A-Za-z0-9_-]{43})/.exec(m.text)[1]).pathname, { raw: '' });
    return k;
  };
  // 服务器该发给上游的那一条（talk-core 直接拼）
  const want = (npc, o) => { const ups = []; const S = CORE.session(Object.assign({ npc, player: 'Leo', goal: 0, memory: null, level: null, ui: '', limitSec: 600, leftSec: 600, up: x => ups.push(x), out() {}, evaluate: async () => null }, o)); S.start(); S.finish(); return ups[0].session; };
  // 聊一段：回 { first（ready / error）, su（发给上游的 session.update）, ev, close, sys（评价那次的系统提示） }
  const talk = async (X, U, q, o) => {
    o = o || {};
    const w0 = F.ws.length, h0 = F.http.length;
    const c = await X.ws('/v1/talk?' + new URLSearchParams(q).toString(), { first: U.token });
    const first = await c.next(m => m.type === 'ready' || m.type === 'error', 8000);
    let su = null, ev = null;
    if (first && first.type === 'ready') {
      su = await until(() => { const u = F.ws.slice(w0)[0]; return u && u.msgs.find(m => m.type === 'session.update'); }, 4000);
      await c.next(m => m.type === 'npc_done');
      if (o.say) { c.send({ type: 'text', text: o.say }); await c.next(m => m.type === 'you' || m.type === 'npc_done', 1500); }
      c.send({ type: 'end', steps: [true, true, true] });
      ev = await c.next(m => m.type === 'eval', 8000);
    }
    const cl = await c.done;
    await until(async () => (await X.one('SELECT COUNT(*) AS n FROM talk_live WHERE user_id = ?1', U.me.id)).n === 0, 4000);
    return { first, su: su && su.session, ev, close: cl, sys: F.http.slice(h0).map(x => x.body && x.body.messages && String(x.body.messages[0].content)).filter(Boolean) };
  };

  // ---------- 账号 × 手机：全部组合 ----------
  const npc = CORE.personNpc(person);
  const W = { '': want(npc).instructions, teen: want(npc, { who: 'teen' }).instructions, adult: want(npc, { who: 'adult' }).instructions };
  ok(W[''] !== W.teen && W.teen !== W.adult && want(npc, { who: 'child' }).instructions === W[''], '三种提示词：没带 who 和 child 是同一份，青少年、成年人各一份');
  const acc = { none: await C.signup(A, { age: 'none' }), child: await C.signup(A, { age: 'child', bare: true }), granted: await granted(A), teen: await C.signup(A, { age: 'teen', bare: true }), adult: await C.signup(A, { age: 'adult', bare: true }) };
  const PH = [undefined, 'child', 'teen', 'adult', 'grownup'];
  // 格子里：'age' / 'parent' / 'who' = 403 的 need；'' = 和以前一字不差；teen / adult = 用那一份
  const T = {
    none: ['age', 'age', 'age', 'age', 'age'],
    child: ['parent', 'parent', 'parent', 'parent', 'parent'],
    granted: ['', '', '', '', ''],
    teen: ['', 'who', 'teen', 'teen', 'who'],
    adult: ['', 'who', 'teen', 'adult', 'who'],
  };
  for (const a of Object.keys(T)) {
    const got = { talk: [], steps: [], place: [] };
    for (const p of PH) {
      const q = { npc: 'dyn', name: 'Leo', p: b64u(person) }; if (p) q.who = p;
      const r = await talk(A, acc[a], q);
      got.talk.push(r.first && r.first.type === 'ready' ? Object.keys(W).find(k => W[k] === r.su.instructions) : r.first && r.first.code === 'consent' && r.close.code === 4403 ? r.first.need : r.first);
      const w = p ? { who: p } : {}, h0 = F.http.length;
      const s = await A.api('POST', '/v1/steps', { token: acc[a].token, body: Object.assign({ npc: 'dyn', nm: 'Tom', g: 0, turns }, w) });
      const sys = F.http.slice(h0).map(x => x.body.messages)[0];
      const w0 = T[a][PH.indexOf(p)], hit = s.status === 200 && JSON.stringify(sys) === JSON.stringify(CORE.stepsBody(CORE.personNpc({ name: 'Tom' }), 0, turns, undefined, w0).messages);   // 打勾的提示词里没有年龄的字眼：teen 和 adult 是同一份
      got.steps.push(s.status === 200 ? (hit ? w0 : 'other') : s.status === 403 ? s.json.need : s.status);
      const pl = await A.api('POST', '/v1/place', { token: acc[a].token, body: Object.assign({ id: item.id, heard: 'I usually go to school by bus.' }, w) });
      got.place.push(pl.status === 200 ? 'ok' : pl.status === 403 && pl.json.error === 'consent' ? pl.json.need : pl.status);
    }
    eq(got.talk, T[a], '聊天，账号 ' + a + ' × 手机 没带 / child / teen / adult / 认不得的');
    eq(got.steps, T[a], '打勾，账号 ' + a + ' × 手机 五种');
    eq(got.place, T[a].map(x => (['age', 'parent', 'who'].includes(x) ? x : 'ok')), '检测，账号 ' + a + ' × 手机 五种');
  }
  const say = await talk(A, acc.adult, { npc: 'dyn', p: b64u(person), who: 'child', ui: 'zh' });
  eq([say.first.need, say.first.feature, say.first.status, say.first.zh], ['who', 'talk', 403, '要和岛民聊天，请用孩子自己的账号'], '手机是孩子、账号是大人：说清楚要用孩子自己的账号');
  const asr = await A.api('POST', '/v1/asr', { token: acc.adult.token, body: { audio: 'A'.repeat(1200), who: 'child' } });
  eq(asr.status, 200, '读句子的识别（打分）：孩子拿着大人登录的手机也不挡，和以前一样');

  // ---------- 评价、翻译、点评、出题也带着是谁 ----------
  const e1 = await talk(A, acc.adult, { npc: 'dyn', name: 'Leo', p: b64u(person), who: 'adult', ui: 'en' }, { say: 'I like hiking.' });
  ok(e1.ev && e1.ev.eval.praise === 'Great job' && e1.sys.some(s => /^You give short, specific feedback, on equal terms/.test(s) && !/\b(student|adult|teen)/i.test(s)) && !e1.sys.some(s => /gentle, encouraging/.test(s)), '评价的提示词：成年人那一份，没有 student', e1.sys.map(s => s.slice(0, 160)));
  // 中文界面那一份：评语真的回得来（2026-12-25 改过提示词的开头，假上游一时不认得，评语是空的、测试照样过）
  for (const [who, U] of [['adult', acc.adult], ['teen', acc.teen]]) {
    const z = await talk(A, U, { npc: 'dyn', name: 'Leo', p: b64u(person), who, ui: 'zh' }, { say: 'I like hiking.' });
    ok(z.ev && z.ev.eval.ai && z.ev.eval.praise === 'Great job' && z.sys.some(s => /^你给一段外语口语练习的对话写反馈/.test(s)), '中文界面，' + who + '：评语回得来', z.ev);
  }
  const U2 = await C.signup(A, { age: 'adult', bare: true });
  const sent = async (path, body) => { const h = F.http.length; await A.api('POST', path, { token: U2.token, body }); return F.http[h] && F.http[h].body.messages; };
  const cmp = (a, b) => JSON.stringify(a) === JSON.stringify(b.messages);
  for (const p of PH) {
    const w = p ? { who: p } : {}, k = p === 'grownup' ? 'child' : p;
    ok(cmp(await sent('/v1/zh', Object.assign({ text: 'See you tomorrow!' }, w)), CORE.zhBody('See you tomorrow!', { lang: '', ui: undefined, who: k })) &&
      cmp(await sent('/v1/tip', Object.assign({ target: 'I like apples', heard: 'I like apple' }, w)), CORE.tipBody('I like apples', 'I like apple', undefined, '', k)), '翻译、发音点评：手机 ' + (p || '没带') + ' 用对的那一份');
  }
  const gi = { focus: [{ t: 'ticket', m: '票' }], known: ['go'], n: 4 };
  const gm = await sent('/v1/gen', Object.assign({ who: 'adult' }, gi)), gt = await sent('/v1/gen', Object.assign({ who: 'teen' }, gi)), g0 = await sent('/v1/gen', gi);
  const gb = who => CORE.genBody(CORE.genIn(Object.assign({}, gi, { lang: 'en', who })));
  ok(cmp(gm, gb('adult')) && cmp(gt, gb('teen')) && cmp(g0, gb()) && JSON.stringify(gm) !== JSON.stringify(g0), '出题：成年人、青少年、没带各是各的');
  const teen2 = await C.signup(A, { age: 'teen', bare: true }), h1 = F.http.length;
  await A.api('POST', '/v1/gen', { token: teen2.token, body: Object.assign({ who: 'adult' }, gi) });
  ok(cmp(F.http[h1].body.messages, gb('teen')), '出题：青少年的账号，手机说自己是成年人，还是青少年那一份');

  // ---------- 记忆：换那个年龄的筛子 ----------
  const mem = b64u({ facts: ['works at Riverside Hospital', 'likes hiking'], better: '' });
  const m1 = await talk(A, acc.adult, { npc: 'dyn', name: 'Leo', p: b64u(person), who: 'adult', m: mem });
  ok(/likes hiking/.test(m1.su.instructions) && !/Riverside/.test(m1.su.instructions), '记忆：成年人的单位不进提示词，爱好可以');
  // 13–17 岁、没确认成年的（美国的手机带 teen）、没带 who 的：带来了也不看，也不让 AI 记
  const mt = await talk(A, acc.teen, { npc: 'dyn', name: 'Leo', p: b64u(person), who: 'teen', m: mem }, { say: 'I like hiking.' }), ma = await talk(A, acc.adult, { npc: 'dyn', name: 'Leo', p: b64u(person), who: 'teen', m: mem }), m0 = await talk(A, acc.adult, { npc: 'dyn', name: 'Leo', p: b64u(person), m: mem });
  eq([mt, ma, m0].map(x => /hiking|met this (student|learner)|last time/i.test(x.su.instructions)), [false, false, false], '没有旧记忆：青少年的账号、手机带 teen 的成年人账号、没带 who 的，带来的上次一个字不进提示词');
  ok(mt.ev && mt.ev.eval && !(mt.ev.eval.memory || []).length && !mt.sys.some(x => /"memory"/.test(x)) && e1.sys.some(x => /"memory"/.test(x)), '评价：青少年那一份不让 AI 写「记住什么」，成年人那一份照旧', mt.ev && mt.ev.eval);

  // ---------- 成年人不和小孩角色聊 ----------
  const kidQ = QUESTS.list.find(q => q.for === 'young').id, allQ = QUESTS.list.find(q => q.for === 'all').id;
  const TRY = [['地图上写着 kid 的', { npc: 'dyn', p: b64u(Object.assign({}, person, { kid: true })) }, 0], ['角色写着男孩的', { npc: 'dyn', p: b64u(Object.assign({}, person, { role: 'a boy on the west beach path' })) }, 0], ['小孩发的委托', { npc: 'quest', quest: kidQ }, 0],
    ['名单上的小孩', { npc: 'kai' }, 0], ['课本单元', { npc: 'hj7a-u1' }, 0], ['别的课的小孩', { npc: 'es1-u1' }, 0], ['大人发的委托', { npc: 'quest', quest: allQ }, 1], ['名单上的大人', { npc: 'chef' }, 1]];
  const seen = {};
  for (const who of ['adult', 'teen', '']) {
    seen[who] = [];
    for (const [, q] of TRY) { const r = await talk(A, acc.adult, Object.assign({ name: 'Leo' }, q, who ? { who } : {})); seen[who].push(r.first.type === 'ready' ? 1 : r.first.code === 'persona' && r.close.code === 4403 ? 0 : r.first); }
  }
  eq(seen.adult, TRY.map(t => t[2]), '成年人：' + TRY.map(t => t[0]).join('、') + '：小孩一律拒绝（persona）');
  eq([seen.teen, seen['']], [TRY.map(() => 1), TRY.map(() => 1)], '青少年、没带 who 的老 App：照旧都能聊');
  const sk = await A.api('POST', '/v1/steps', { token: U2.token, body: { npc: 'x', q: kidQ, who: 'adult', turns } });
  eq([sk.status, sk.json.error, sk.json.field], [403, 'persona', 'quest'], '打勾也一样');
  // 角色怎么认小孩：和手机上的 who.js 一样
  global.localStorage = undefined;
  const WHO = require('../../who.js');
  const roles = ['a boy on the beach', 'the girl next door', 'student', 'a new student', 'a school kid', 'a friendly villager', 'a young monster trainer', 'the quiz host', 'the owner of the monster daycare', 'a kind mother of a boy', 'baby', 'a babysitter'];
  eq(roles.map(r => KID_ROLE.test(r)), roles.map(r => WHO.isKid({ role: r })), '角色里怎么认小孩：和 who.js 说的一样');

  // ---------- 生活情景 ----------
  const open = SC.ids('teen')[0], grown = SC.ids('adult').find(i => !SC.ids('teen').includes(i));
  const meOf = async (X, U) => (await X.api('GET', '/v1/me?who=adult', { token: U.token })).json;
  const ms = {}; for (const a of Object.keys(acc)) ms[a] = await meOf(A, acc[a]);
  eq([ms.none.scenes, ms.child.scenes, ms.granted.scenes, ms.teen.scenes, ms.adult.scenes], [[], [], [], SC.ids('teen'), SC.ids('adult')], '/v1/me 的 scenes：13 岁以下、没写年龄的一件没有；青少年、成年人各是各的');
  ok(Object.keys(ms).every(k => ms[k].talkWho === true), '/v1/me：talkWho: true');
  const s1 = await talk(A, acc.adult, { npc: 'dyn', name: 'Leo', scene: grown, who: 'adult' });
  const p1 = s1.first.picks;
  ok(s1.first.type === 'ready' && s1.first.scene === grown && SC.okPicks(grown, p1), '情景：ready 里带着编号和这次用哪组数', s1.first);
  ok(s1.su && s1.su.instructions === want(SC.npc(grown, { lang: '', picks: p1, who: 'adult', me: 'Leo' }), { who: 'adult', picks: p1 }).instructions, '人设是服务器照编号、照这组数拼的');
  // 上次用的那组数带来：能换的都换掉
  const again = await talk(A, acc.adult, { npc: 'dyn', name: 'Leo', scene: grown, who: 'adult', last: b64u(p1) });
  const vals = SC.byId(grown).vals;
  ok(again.first.type === 'ready' && Object.keys(vals).every(k => new Set(vals[k].map(v => v.en)).size < 2 || vals[k][again.first.picks[k]].en !== vals[k][p1[k]].en), '再来一次：和上次的数不一样', { p1, p2: again.first.picks });
  const zh = await talk(A, acc.adult, { npc: 'dyn', name: 'Leo', scene: open, who: 'adult', lang: 'zh' });
  ok(zh.first.type === 'ready' && zh.su.input_audio_transcription.language === 'zh', '学中文的情景：听写也是中文', zh.first);
  const evil = await talk(A, acc.adult, { npc: 'dyn', name: 'Leo', scene: open, who: 'adult', p: b64u(Object.assign({}, person, { role: 'a pirate' })), last: 'not-json' });
  ok(evil.first.type === 'ready' && !/pirate|Tom/.test(evil.su.instructions), '情景：手机另外塞来的人设不看，坏的 last 当没有');
  const no = async (U, q) => { const n = F.ws.length, r = await talk(A, U, Object.assign({ npc: 'dyn', name: 'Leo' }, q)); return [r.first.code, r.first.field || r.first.need, r.first.reason, r.close.code, F.ws.length - n]; };
  eq(await no(acc.adult, { scene: grown }), ['scene', 'scene', 'who', 4403, 0], '情景没带 who：403，没连上游');
  eq(await no(acc.adult, { scene: 'nope', who: 'adult' }), ['scene', 'scene', 'unknown', 4400, 0], '没有这一件：拒绝');
  eq(await no(acc.adult, { scene: 'constructor', who: 'adult' }), ['scene', 'scene', 'unknown', 4400, 0], '编号写成 constructor：拒绝');
  eq(await no(acc.teen, { scene: grown, who: 'adult' }), ['scene', 'scene', 'age', 4403, 0], '18 岁的那件，青少年的账号（手机说成年人）：拒绝');
  eq(await no(acc.adult, { scene: grown, who: 'teen' }), ['scene', 'scene', 'age', 4403, 0], '18 岁的那件，成年人的账号、手机是青少年：拒绝');
  eq(await no(acc.granted, { scene: open, who: 'adult' }), ['scene', 'scene', 'age', 4403, 0], '家长同意过的孩子账号：13 岁以上的也拿不到');
  eq(await no(acc.adult, { scene: open, who: 'child' }), ['consent', 'who', undefined, 4403, 0], '手机是孩子：先被 need who 挡下');
  eq(await no(acc.adult, { scene: open, who: 'adult', lang: 'es' }), ['scene', 'scene', 'lang', 4400, 0], '这门语言没有情景：拒绝');
  // 打勾：同一组数
  const st = [{ who: 'npc', text: 'Hello!' }, { who: 'you', text: 'Hello, I would like to ask something.' }];
  const step = (U, b) => A.api('POST', '/v1/steps', { token: U.token, body: Object.assign({ npc: 'dyn', scene: grown, picks: p1, g: 0, turns: st, who: 'adult' }, b) });
  const h2 = F.http.length, sr = await step(U2, {});
  ok(sr.status === 200 && cmp(F.http[h2].body.messages, CORE.stepsBody(SC.npc(grown, { picks: p1, who: 'adult' }), 0, st, undefined, 'adult')) && SC.npc(grown, { picks: p1, who: 'adult' }).judge.split('\n').some(l => l && JSON.stringify(F.http[h2].body.messages).includes(JSON.stringify(l).slice(1, -1).slice(0, 60))), '情景的打勾：照编号和这组数核对');
  eq([(await step(U2, { picks: undefined })).json.field, (await step(U2, { picks: { zz: 9 } })).json.field, (await step(U2, { who: undefined })).json.reason, (await step(teen2, {})).json.reason], ['picks', 'picks', 'who', 'age'], '情景的打勾：没带数、数不对、没带 who、年龄不够都拒绝');
  // 服务器关掉几件、全关掉
  const off = await C.startWorker(C.script, Object.assign({}, C.base, { SCENES_OFF: open + ', ' + grown }), C.rl), all = await C.startWorker(C.script, Object.assign({}, C.base, { SCENES_OFF: 'all' }), C.rl);
  try {
    const u1 = await C.signup(off, { age: 'adult' }), u2 = await C.signup(all, { age: 'adult' });
    eq([(await meOf(off, u1)).scenes, (await meOf(all, u2)).scenes], [SC.ids('adult').filter(i => i !== open && i !== grown), []], 'SCENES_OFF：/v1/me 里去掉关掉的那几件；all = 一件不剩');
    const r1 = await talk(off, u1, { npc: 'dyn', scene: open, who: 'adult' }), r2 = await talk(all, u2, { npc: 'dyn', scene: SC.ids('adult')[3], who: 'adult' });
    eq([r1.first.reason, r2.first.reason], ['off', 'off'], '关掉的：硬要开也拒绝');
  } finally { await Promise.all([off.dispose(), all.dispose()]); }

  // ---------- 走哪家 AI、谷歌的安全档位：也按取小以后的年龄 ----------
  const gmEnv = { GEMINI_API_KEY: 'gm-fake-key-123', GM_HTTP_BASE: F.url, GM_WS_BASE: F.url.replace(/^http/, 'ws') };
  const M = await C.startWorker(C.script, Object.assign({}, C.base, gmEnv, C.kidsOpen, { AI_PROVIDER_UNDER18: 'gemini' }), C.rl), G = await C.startWorker(C.script, Object.assign({}, C.base, gmEnv, C.kidsOpen, { AI_PROVIDER: 'gemini', GM_LIVE_SAFETY: '1' }), C.rl);
  try {
    const ad = await C.signup(M, { age: 'adult', bare: true }), tn = await C.signup(M, { age: 'teen', bare: true });
    const via = async (U, who) => { const g = F.gm.length; await M.api('POST', '/v1/zh', { token: U.token, body: Object.assign({ text: 'Hello!' }, who ? { who } : {}) }); return F.gm.length > g ? 'gemini' : 'dashscope'; };
    eq([await via(ad), await via(ad, 'adult'), await via(ad, 'teen'), await via(ad, 'child'), await via(tn, 'adult')], ['dashscope', 'dashscope', 'gemini', 'gemini', 'gemini'], '未成年另走一家：成年人的账号、手机是青少年或孩子的，也走那一家');
    const g0w = F.gws.length, cw = await M.ws('/v1/asr-rt?who=child', { first: ad.token });
    await until(() => F.gws.length > g0w, 4000); cw.close(); await cw.done;
    eq(F.gws.length - g0w, 1, '实时识别（/v1/asr-rt?who=child）也一样');

    const ga = await C.signup(G, { age: 'adult', bare: true }), gk = await granted(G);
    const lv = async (U, who, path, body) => { const n = F.gm.length; await G.api('POST', path || '/v1/zh', { token: U.token, body: Object.assign(body || { text: 'Hello!' }, who ? { who } : {}) }); const s = F.gm[n].body.safetySettings; return s && s.length === 4 && new Set(s.map(x => x.threshold)).size === 1 ? s[0].threshold.replace(/^BLOCK_|_AND_ABOVE$/g, '') : s; };
    eq([await lv(ga), await lv(ga, 'adult'), await lv(ga, 'teen'), await lv(ga, 'child'), await lv(gk), await lv(gk, 'child', '/v1/tts', { text: 'Hello!' })], ['MEDIUM', 'MEDIUM', 'LOW', 'LOW', 'LOW', 'LOW'], '谷歌的安全档位：孩子、青少年最严，成年人中间那档（四类都写）');
    const gt0 = F.gws.length, g1 = F.gm.length;
    // 评价被谷歌拦下来：孩子那段当成「让人担心的话」，不悄悄没了
    F.gmBlock = /gentle, encouraging feedback|打分/;
    const ck = await G.ws('/v1/talk?' + new URLSearchParams({ npc: 'dyn', p: b64u(person), who: 'child' }), { first: gk.token });
    await ck.next(m => m.type === 'npc_done'); ck.send({ type: 'text', text: 'Something bad happened to me yesterday.' }); await ck.next(m => m.type === 'npc_done');
    ck.send({ type: 'end', steps: [true, false, false] });
    const ek = await ck.next(m => m.type === 'eval', 8000); await ck.done; F.gmBlock = null;
    ok(ek && ek.eval && ek.eval.concern === true && ek.eval.ai === false && ek.eval.praise === '', '评价被当成不安全拦下来：标成让人担心，不悄悄没了', ek && ek.eval);
    const jl = F.gm.slice(g1).find(x => x.body.systemInstruction && /gentle, encouraging feedback|打分/.test(JSON.stringify(x.body.systemInstruction)));
    eq(jl && jl.body.safetySettings[0].threshold, 'BLOCK_MEDIUM_AND_ABOVE', '评价读的是他自己说的话：孩子也用中间那档，好看出让人担心的');
    const gs = F.gws[gt0];
    ok(gs && gs.setup.safetySettings && gs.setup.safetySettings.every(x => x.threshold === 'BLOCK_LOW_AND_ABOVE'), '实时语音：GM_LIVE_SAFETY=1 才写安全档位（t-16 查没开时的 setup 里没有）', gs && Object.keys(gs.setup));
  } finally { await Promise.all([M.dispose(), G.dispose()]); }
  // ---------- 平常的服务器：孩子那一栏关着（2026-12-25） ----------
  const B = C.A, n0 = F.ws.length, h9 = F.http.length;
  const real = { none: await C.signup(B, { age: 'none' }), child: await C.signup(B, { age: 'child', bare: true }), teen: await C.signup(B, { age: 'teen', bare: true }), adult: await C.signup(B, { age: 'adult', bare: true }) };
  const R = { none: ['x', 'x', 'x', 'x', 'x'], child: ['x', 'x', 'x', 'x', 'x'], teen: ['x', 'x', 'teen', 'teen', 'x'], adult: ['x', 'x', 'teen', 'adult', 'x'] };
  let openN = 0;
  for (const a of Object.keys(R)) {
    const got = [], st2 = [];
    for (const p of PH) {
      const q = { npc: 'dyn', name: 'Leo', p: b64u(person) }; if (p) q.who = p;
      const x = await talk(B, real[a], q);
      if (x.first.type === 'ready') openN++;
      got.push(x.first.type === 'ready' ? Object.keys(W).find(k => W[k] === x.su.instructions) : x.first.code === 'closed' && x.first.why === 'closed' && x.first.place === 'age' && x.close.code === 4403 && x.first.zh ? 'x' : x.first);
      const y = await B.api('POST', '/v1/steps', { token: real[a].token, body: Object.assign({ npc: 'dyn', nm: 'Tom', g: 0, turns }, p ? { who: p } : {}) });
      st2.push(y.status === 200 ? 'ok' : y.status === 403 && y.json.error === 'closed' && y.json.why === 'closed' && y.json.place === 'age' ? 'x' : y.status);
    }
    eq(got, R[a], '公开版，聊天，账号 ' + a + ' × 手机 没带 / child / teen / adult / 认不得的（x = closed）');
    eq(st2, R[a].map(x => (x === 'x' ? 'x' : 'ok')), '公开版，打勾，账号 ' + a + ' × 手机 五种');
  }
  eq(F.ws.length - n0, openN, '拒绝的那些一次都没有连 AI');
  void h9;
}
