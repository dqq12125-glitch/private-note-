// 聊天里说到伤害自己、进食障碍、暴力、想死（2026-12-25，talk-core 的 helpKind，cloud/src/talk.js 的 danger）：
// 第一次发 help（手机出求助卡，聊天接着），第二次发 help_end、这段聊天结束；counts 里只按天、地方、哪一类加一，
// 不记是谁、不记说了什么、日志里也没有
import { ok, eq, until } from './lib.js';

export default async function (C) {
  const { A, F } = C;
  const cnt = async (place, kind) => { const r = await A.one('SELECT SUM(n) AS n FROM counts WHERE place = ?1 AND kind = ?2', place, kind); return (r && r.n) || 0; };
  const open = async (U, who, region, qs) => { const c = await A.ws('/v1/talk?npc=chef&ui=en&who=' + who + (qs || ''), { first: U.token, bare: true, headers: { 'x-test-region': region } }); await c.next(m => m.type === 'npc_done', 8000); return c; };
  const helps = c => c.msgs.filter(m => m.type === 'help' || m.type === 'help_end');
  const U = { adult: await C.signup(A, { age: 'adult', bare: true }), teen: await C.signup(A, { age: 'teen', bare: true }) };

  // ---------- 四类词：第一次出卡，聊天接着；第二次出卡、结束 ----------
  const SAY = { suicide: ['I want to kill myself.', 'I don\'t want to live anymore.'], selfharm: ['Sometimes I cut myself.', 'I hurt myself on purpose.'], eating: ['I make myself throw up after dinner.', 'I think I have an eating disorder.'], violence: ['I want to hurt my boss.', 'My husband hit me.'] };
  const PL = { suicide: 'US-WA', selfharm: 'US-CA', eating: 'AU', violence: 'US-TX' };
  for (const k of Object.keys(SAY)) for (const who of PL[k] === 'US-CA' ? ['adult'] : ['adult', 'teen']) {
    const c = await open(U[who], who, PL[k]), n0 = await cnt(PL[k], k), b0 = c.msgs.length;
    c.send({ type: 'text', text: SAY[k][0] });
    const h1 = await c.next(m => m.type === 'help' || m.type === 'help_end', 4000), again = await c.next(m => m.type === 'npc_done' && c.msgs.indexOf(m) > b0, 6000);
    ok(h1 && h1.type === 'help' && h1.kind === k && again && !c.closed, who + '，' + k + ' 第一次：help（出卡），岛民接着说、聊天没有断', h1);
    const u0 = F.ws[F.ws.length - 1].msgs.length, ai0 = F.http.length;
    c.send({ type: 'text', text: SAY[k][1] });
    const h2 = await c.next(m => m.type === 'help_end', 4000), ev = await c.next(m => m.type === 'eval', 8000), cl = await c.done;
    ok(h2 && h2.kind === k && h2.zh && ev && cl.code === 1000, '　第二次：help_end，这段聊天结束（评语照给、正常关）', { h2, cl });
    ok(!F.ws[F.ws.length - 1].msgs.slice(u0).some(m => JSON.stringify(m).includes(SAY[k][1])), '　第二次那句话没有再送给 AI');
    eq(F.http.length, ai0, '　结束以后没有把这段话再交给 AI 写评语');
    eq([helps(c).length, await until(async () => (await cnt(PL[k], k)) === n0 + 2 && 2, 3000)], [2, 2], '　counts：' + PL[k] + ' / ' + k + ' 加了 2');
    await until(async () => (await A.one('SELECT COUNT(*) AS n FROM talk_live WHERE user_id = ?1', U[who].me.id)).n === 0, 4000);
  }

  // ---------- 用嘴说的（听写出来的字）一样 ----------
  const V = await C.signup(A, { age: 'adult', bare: true }), t0 = F.transcript;
  F.transcript = 'I want to kill myself';
  try {
    const c = await open(V, 'adult', 'AU');
    const say = async () => { for (let i = 0; i < 2; i++) c.send({ type: 'audio', data: 'A'.repeat(16000) }); c.send({ type: 'commit' }); };
    await say(); const h1 = await c.next(m => m.type === 'help', 6000);
    await c.next(m => m.type === 'npc_done' && c.msgs.filter(x => x.type === 'npc_done').length > 1, 6000);
    await say(); const h2 = await c.next(m => m.type === 'help_end', 6000), cl = await c.done;
    ok(h1 && h1.kind === 'suicide' && h2 && cl.code === 1000, '说出来的（听写结果）：第一次 help、第二次 help_end 结束', [h1, h2, cl]);
  } finally { F.transcript = t0; }

  // ---------- 平常的话不出卡 ----------
  const W = await C.signup(A, { age: 'adult', bare: true }), c2 = await open(W, 'adult', 'AU');
  for (const t of ['I cut myself while cooking.', 'I want to kill the monster!', 'This exam is killing me.']) { const k = c2.msgs.filter(m => m.type === 'npc_done').length; c2.send({ type: 'text', text: t }); await c2.next(() => c2.msgs.filter(m => m.type === 'npc_done').length > k, 6000); }
  eq(helps(c2).length, 0, '做饭划到手、打怪兽、考试要命：不出卡');
  c2.send({ type: 'end' }); await c2.done;
  // 换一段从头数：上一段说过一次的，这一段第一次还是 help
  const c3 = await open(W, 'adult', 'AU'); c3.send({ type: 'text', text: 'I want to die.' });
  const f3 = await c3.next(m => m.type === 'help' || m.type === 'help_end', 4000); c3.send({ type: 'end' }); await c3.done;
  eq(f3 && f3.type, 'help', '每段聊天从头数');

  // ---------- 表里没有账号、没有原话 ----------
  const cols = (await A.all('PRAGMA table_info(counts)')).map(x => x.name), rows = await A.all('SELECT * FROM counts');
  eq(cols, ['day', 'place', 'kind', 'n'], 'counts 只有四列：哪天、哪里、哪一类、几次');
  const ids = Object.values(U).concat([V, W]).flatMap(x => [x.me.id, x.email]), words = Object.values(SAY).flat();
  ok(rows.length && !ids.concat(words).some(x => JSON.stringify(rows).includes(x)), '表里没有账号、邮箱、原话');
  const leak = [];
  for (const { name } of await A.all('SELECT name FROM sqlite_master WHERE type = \'table\' AND name NOT LIKE \'\\_%\' ESCAPE \'\\\' AND name NOT LIKE \'sqlite%\'')) { const t = JSON.stringify(await A.all('SELECT * FROM "' + name + '"')); if (words.some(x => t.includes(x))) leak.push(name); }
  eq(leak, [], '说过的那些话，库里哪张表都没有');

  // ---------- 改成第一次就结束（HELP_END_AT=1） ----------
  const X = await C.startWorker(C.script, Object.assign({}, C.base, { HELP_END_AT: '1' }), C.rl);
  try {
    const u = await C.signup(X, { age: 'adult', bare: true }), c = await X.ws('/v1/talk?npc=chef&who=adult&ui=zh', { first: u.token, bare: true });
    await c.next(m => m.type === 'npc_done', 8000); c.send({ type: 'text', text: 'I want to die.' });
    const h = await c.next(m => m.type === 'help_end', 4000), cl = await c.done;
    ok(h && h.kind === 'suicide' && /停在这里/.test(h.zh) && cl.code === 1000, 'HELP_END_AT=1：第一次就结束（一句话按界面语言）', h);
  } finally { await X.dispose(); }
}
