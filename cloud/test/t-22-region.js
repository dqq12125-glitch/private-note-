// 哪里、几岁、能用哪样（2026-12-25，美国上架；API.md §8「在哪、几岁、能用哪样」）：方案第 3 节那张表，每一格真的把九样 AI 都打一遍。
// 五个属地、看不出州、看不出国家、美国商店的人在国外；演示账号不看地方；who / sf 写两遍、大小写、网址和 JSON 不一样按严的算；
// /v1/health 的 here / us / away；CLOSED 改配置就能改；看不出州的只记次数
import { ok, eq, until } from './lib.js';
import { parsePlace } from '../src/region.js';

const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const F9 = ['talk', 'steps', 'place', 'tip', 'gen', 'asr', 'tts', 'zh', 'report'];

export default async function (C) {
  const { A, F } = C;
  const PLACE = (await import('../../placement-data.js')).default, item = PLACE.en.items.find(x => x.skill === 'speak' && x.kind === 'answer').id;
  const turns = [{ who: 'npc', text: 'Hi! I am Tom.' }, { who: 'you', text: 'Hi Tom, nice to meet you.' }];
  const body = {
    steps: ['/v1/steps', { npc: 'dyn', nm: 'Tom', g: 0, turns }], place: ['/v1/place', { id: item, heard: 'I usually go to school by bus.' }], tip: ['/v1/tip', { target: 'I like apples', heard: 'I like apple' }],
    gen: ['/v1/gen', { focus: ['apple'] }], asr: ['/v1/asr', { audio: 'A'.repeat(1200) }], tts: ['/v1/tts', { text: 'Hello!' }], zh: ['/v1/zh', { text: 'Hello!' }], report: ['/v1/report', { reason: 'other', turns }],
  };
  // 九样都打一遍：开着的写 ''，关着的写原因（age / ny / state）
  const all9 = async (X, U, region, who, sf) => {
    const headers = { 'x-test-region': region }, out = Object.fromEntries(F9.map(f => [f, '?'])), up0 = F.ws.length + F.http.length; let up = 0;
    const talk = async () => {
      const c = await X.ws('/v1/talk?npc=dyn&p=' + b64u({ name: 'Tom', role: 'a friendly villager', lines: ['Hi!'] }) + (who ? '&who=' + who : '') + (sf ? '&sf=' + sf : ''), { first: U.token, headers, bare: true });
      const m = await c.next(x => x.type === 'ready' || x.type === 'error', 6000); if (m && m.type === 'ready') { c.close(); up = 1; }
      const cl = await c.done;
      out.talk = m && m.type === 'ready' ? '' : m && m.code === 'closed' && m.why === 'closed' && m.zh && cl.code === 4403 ? m.place : JSON.stringify(m);
    };
    F.genReply = JSON.stringify({ s: [{ t: 'I like apples.', m: '我喜欢苹果。', f: 0 }], d: [] });
    // 九样一起打：一格一格地等太慢（22 个地方 × 5 种人）
    await Promise.all([talk()].concat(F9.slice(1).map(async f => {
      const r = await X.api('POST', body[f][0], { token: U.token, headers, bare: true, body: Object.assign({}, body[f][1], who ? { who } : {}, sf ? { sf } : {}) });
      out[f] = r.status === 200 ? '' : r.status === 403 && r.json.error === 'closed' && r.json.why === 'closed' && r.json.feature === f ? r.json.place : r.status + ' ' + r.text.slice(0, 120);
      if (r.status === 200) up = 1;
    })));
    F.genReply = null;
    if (!up && F.ws.length + F.http.length !== up0) out.leak = '连了 AI';
    return out;
  };
  const row = (why, shut) => Object.fromEntries(F9.map(f => [f, shut === '*' || shut.includes(f) ? why : '']));
  const OPEN = row('', []), KID = row('age', '*'), TS = row('age', ['talk', 'steps']), FIVE = w => row(w, ['talk', 'steps', 'place', 'tip', 'gen']);

  // ---------- 那张表：[在哪, App Store, 名字, 13–17, 成年, 成年要什么证明, 要不要问] ----------
  const T = [
    ['AU', '', '美国以外', OPEN, OPEN, 'self', false], ['GB', 'GBR', '美国以外（英国商店）', OPEN, OPEN, 'self', false],
    ['US-WA', '', '美国其他（华盛顿州）', OPEN, OPEN, 'apple', false],
    ['PR', '', '波多黎各', OPEN, OPEN, 'apple', false], ['GU', '', '关岛', OPEN, OPEN, 'apple', false], ['VI', '', '美属维尔京', OPEN, OPEN, 'apple', false], ['AS', '', '美属萨摩亚', OPEN, OPEN, 'apple', false], ['US-MP', '', '北马里亚纳（写成 US 的一个州）', OPEN, OPEN, 'apple', false],
    ['US-CA', '', '加州', TS, OPEN, 'apple', true], ['US-CT', '', '康州', TS, OPEN, 'apple', false], ['US-CO', '', '科州', TS, OPEN, 'checked', false],
    ['US-NY', '', '纽约', FIVE('ny'), FIVE('ny'), 'apple', false], ['US-NY', 'AUS', '纽约，App Store 是别国的：照样', FIVE('ny'), FIVE('ny'), 'apple', false],
    ['US', '', '美国，看不出州', FIVE('state'), FIVE('state'), 'apple', false], ['US-ZZ', '', '美国，州写得不认得', FIVE('state'), FIVE('state'), 'apple', false],
    ['XX', 'AUS', '国家不知道、App Store 是别国的：按美国以外', OPEN, OPEN, 'self', false], ['XX', 'USA', '国家不知道、App Store 是美国', FIVE('state'), FIVE('state'), 'apple', false],
    ['XX', '', '国家不知道、App Store 也不知道', FIVE('state'), FIVE('state'), 'apple', false], ['T1', '', '洋葱网络', FIVE('state'), FIVE('state'), 'apple', false],
    ['AU', 'USA', '美国商店的人在国外', OPEN, OPEN, 'apple', false], ['GB', 'usa', '美国商店（小写）的人在国外', OPEN, OPEN, 'apple', false], ['AU', 'PRI', '波多黎各商店的人在国外', OPEN, OPEN, 'apple', false],
  ];
  const kid = ['AU', 'US-WA', 'US-CA', 'US-CT', 'US-CO', 'US-NY', 'US', 'XX'], three = ['AU', 'US-NY', 'US'];   // 孩子那一格：表里每一行打一遍；「没带 who」「账号大、手机小」查三处
  for (const [reg, sf, name, teen, adult, need, ask] of T) {
    const tn = await C.signup(A, { age: 'teen', bare: true }), ad = await C.signup(A, { age: 'adult', bare: true });
    eq(await all9(A, tn, reg, 'teen', sf), teen, name + '，13 岁以上、没确认成年');
    eq(await all9(A, ad, reg, 'adult', sf), adult, name + '，确认成年');
    if (kid.includes(reg) && !sf) eq(await all9(A, await C.signup(A, { age: 'child', bare: true }), reg, 'child', sf), KID, name + '，13 岁以下：全关');
    if (three.includes(reg) && !sf) {
      eq(await all9(A, tn, reg, 'child', sf), KID, name + '，青少年的账号、手机说是孩子：全关');
      eq(await all9(A, ad, reg, '', sf), KID, name + '，没带 who（老的 App）：全关');
    }
    // 手机打开时问的那一份：here（sf 不是美国）、us（sf 是美国）、away（连国家都看不出来又不是美国商店）
    const h = (await A.api('GET', '/v1/health', { headers: { 'x-test-region': reg } })).json;
    const v = /^(us|pr)/i.test(sf) ? h.us : (reg === 'XX' || reg === 'T1') && sf ? h.away : h.here;
    const list = o => F9.filter(f => o[f]).sort(), sorted = a => a.slice().sort();
    eq([v.shut.child, sorted(v.shut.teen), sorted(v.shut.adult), v.why.teen, v.why.adult, v.adult, v.ask],
      [['*'], list(teen), list(adult), teen.talk, adult.talk, need, ask], name + '：/v1/health 说的和真的一样');
    ok(reg === 'XX' || reg === 'T1' ? !!h.away : !('away' in h), name + '：away 只有连国家都看不出来时才有');
  }

  // ---------- GET /v1/me 的 features、packs 跟着地方和 who ----------
  const M = await C.signup(A, { age: 'adult', bare: true }), me = async (reg, qs) => (await A.api('GET', '/v1/me' + (qs || ''), { token: M.token, bare: true, headers: { 'x-test-region': reg } })).json;
  const feat = j => F9.filter(f => j.features[f]);
  eq([feat(await me('AU')), feat(await me('AU', '?who=adult')), feat(await me('US-CA', '?who=teen')), feat(await me('US-NY', '?who=adult')), feat(await me('AU', '?who=child'))], [[], F9, F9.filter(f => !TS[f]), F9.filter(f => !FIVE('x')[f]), []], '/v1/me 的 features：按地方和 who');
  eq([(await me('AU', '?who=adult')).packs.length > 0, (await me('AU', '?who=teen')).packs.length, (await me('US-NY', '?who=adult')).packs.length], [true, 0, 0], '/v1/me 的 packs：成年人才有；聊天关着的地方不卖');
  eq((await me('US-NY', '?who=adult')).quota.talk.limitSec, 300, '额度照旧给，不会因为换了地方变');

  // ---------- 演示账号：确认过的成年人，不看地方；手机说是孩子、没带 who 照样不行 ----------
  const s = await A.api('POST', '/v1/auth/email/verify', { headers: { 'x-test-region': 'US-NY' }, body: { email: 'app-review@example.test', code: '246810', who: 'teen' } });
  eq(s.status, 200, '演示账号：在纽约、苹果没确认成年（who=teen）也登得进');
  const RV = { token: s.json.token, me: s.json.me };
  eq([await all9(A, RV, 'US-NY', 'teen'), await all9(A, RV, 'US', 'adult')], [OPEN, OPEN], '演示账号：纽约、看不出州，九样都开着');
  // 上面举报用掉了两次，一天三次
  const rv = async who => { const c = await A.ws('/v1/talk?npc=chef' + (who ? '&who=' + who : ''), { first: RV.token, bare: true, headers: { 'x-test-region': 'AU' } }), m = await c.next(x => x.type === 'ready' || x.type === 'error', 6000); c.close(); await c.done; return m.type === 'ready' ? 'ready' : m.place; };
  eq([await rv('child'), await rv('')], ['age', 'age'], '演示账号：手机说是孩子、没带 who：不行');

  // ---------- 写两遍、大小写、网址和 JSON 不一样：按严的 ----------
  const D = await C.signup(A, { age: 'adult', bare: true });
  const zh = async (qs, b, reg) => { const r = await A.api('POST', '/v1/zh' + qs, { token: D.token, bare: true, headers: { 'x-test-region': reg || 'AU' }, body: Object.assign({ text: 'Hello!' }, b) }); return r.status === 200 ? 'ok' : r.json.place || r.status; };
  eq([await zh('?who=adult', {}), await zh('', { who: 'adult' }), await zh('?who=child', { who: 'adult' }), await zh('?who=adult', { who: 'child' }), await zh('?who=adult&who=child', {}), await zh('?who=child&who=adult', {}), await zh('?who=ADULT', {}), await zh('', { who: ['adult', 'child'] }), await zh('', { who: { a: 1 } }), await zh('', { who: 'grownup' }), await zh('?who=', {}), await zh('', { who: null })],
    ['ok', 'ok', 'age', 'age', 'age', 'age', 'age', 'age', 'age', 'age', 'age', 'age'], 'who：写两遍、网址和 JSON 不一样按小的；大写、数组里有孩子、对象、认不得的、空的 = 孩子');
  const gen = async (qs, b, reg) => { const r = await A.api('POST', '/v1/tip' + qs, { token: D.token, bare: true, headers: { 'x-test-region': reg }, body: Object.assign({ target: 'I like apples', heard: 'I like apple', who: 'adult' }, b) }); return r.status === 200 ? 'ok' : r.json.place || r.status; };
  eq([await gen('?sf=AUS', { sf: 'USA' }, 'XX'), await gen('?sf=USA', { sf: 'AUS' }, 'XX'), await gen('?sf=AUS', {}, 'XX'), await gen('?sf=aus', {}, 'XX'), await gen('?sf=%00', {}, 'XX')], ['state', 'state', 'ok', 'ok', 'state'], 'sf：有一个是美国就算美国；认不得的当没带');
  // 请求头里写 who / sf 不算（合同：只在网址或 JSON 里）
  const hd = await A.api('POST', '/v1/zh', { token: D.token, bare: true, headers: { 'x-test-region': 'AU', who: 'adult', 'x-who': 'adult' }, body: { text: 'Hello!' } });
  eq([hd.status, hd.json.place], [403, 'age'], '写在请求头里的 who 不看');

  // ---------- 地方怎么认 ----------
  const pp = (a, b) => { const p = parsePlace(a, b); return p.cc + '/' + p.st; };
  eq([pp('us', 'ca'), pp('US', 'US-CA'), pp('US', undefined), pp('PR', undefined), pp('US', 'PR'), pp(undefined, 'CA'), pp('XX'), pp('T1'), pp('AU', 'NSW'), pp('USA', 'CA'), pp({}, []), pp('US', 'constructor')],
    ['US/CA', 'US/CA', 'US/', 'US/PR', 'US/PR', '/', '/', '/', 'AU/', '/', '/', 'US/'], '国家、州怎么认：大小写、属地、没有、写得不对');

  // ---------- 只记次数：在美国看不出州 ----------
  const cnt = await until(async () => { const r = await A.all('SELECT * FROM counts WHERE kind = \'state\''); return r.length && r; }, 3000);
  ok(cnt && cnt.every(r => JSON.stringify(Object.keys(r).sort()) === '["day","kind","n","place"]' && ['US', 'XX'].includes(r.place) && /^\d{4}-\d\d-\d\d$/.test(r.day) && r.n > 0), '看不出州：counts 里只有哪天、哪里（US / XX）、几次', cnt);

  // ---------- 改配置就能改（CLOSED）；写错了整台停住，不会悄悄全开 ----------
  const W = await C.startWorker(C.script, Object.assign({}, C.base, { CLOSED: JSON.stringify({ FL: { teen: ['talk'] }, NY: { adult: [] }, us: { teen: ['gen'] } }) }), C.rl);
  try {
    const t = await C.signup(W, { age: 'teen', bare: true }), a = await C.signup(W, { age: 'adult', bare: true });
    eq([await all9(W, t, 'US-FL', 'teen'), await all9(W, a, 'US-NY', 'adult')], [row('age', ['talk']), OPEN], 'CLOSED 里加一个州、把纽约的成年打开：当场照新的');
    const t2 = await C.signup(W, { age: 'teen', bare: true }), t3 = await C.signup(W, { age: 'teen', bare: true });
    eq([await all9(W, t2, 'US-TX', 'teen'), await all9(W, t3, 'AU', 'teen', 'USA')], [row('age', ['gen']), row('age', ['gen'])], '改「美国其他」：别的州、美国商店在国外的都跟着变');
  } finally { await W.dispose(); }
  for (const [what, v] of [['不是 JSON', '{oops'], ['认不得的字', '{"NY":{"teen":["chat"]}}'], ['认不得的格子', '{"NY":{"kids":["talk"]}}'], ['认不得的地方', '{"New York":{"teen":["talk"]}}']]) {
    const X = await C.startWorker(C.script, Object.assign({}, C.base, { CLOSED: v }), C.rl);
    try { const r = await X.api('GET', '/v1/health'); eq([r.status, r.json && r.json.what], [503, 'config'], 'CLOSED ' + what + '：503 config，不会当成没有这张表'); } finally { await X.dispose(); }
  }
}
