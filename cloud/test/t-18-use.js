// 让人多用 AI（2026-12-21，任务单 B1、B2）：上完课去用一用、今天的话题。
// GET /v1/health、/v1/me 多一个 talkUse: true（App 看它决定发不发那几句）；/v1/talk 的 dyn 的 p 里认 use（这节课的几句 → 一句一步）、topic（今天的话题），
// 人设由 talk-core 拼；/v1/steps 的 u 拼出一样的步骤；use、topic 都不给 = 和以前一字不差
import { ok, until } from './lib.js';

const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');

export default async function (C) {
  // 没带 who 的提示词（和 server/relay.js 一字不差的那一份）：公开版平常不收没带 who 的，用孩子那一栏打开的服务器；成年人、13–17 岁那两份在 t-05、t-19 比
  const { KID: A, F } = C;
  const CORE = (await import('../../talk-core.js')).default;
  const U = await C.signup(A, { age: 'adult', bare: true });
  const health = (await A.api('GET', '/v1/health')).json, me = (await A.api('GET', '/v1/me', { token: U.token })).json;
  ok(health.talkUse === true && me.talkUse === true, 'GET /v1/health、/v1/me：talkUse: true（认得「上完课去用一用」的聊天）', { h: health.talkUse, m: me.talkUse });

  const use = ["I'm Leo.", "What's your name?", 'Nice to meet you.'];
  const person = { name: 'Sam', g: 'm', kid: true, role: 'a boy on the west beach path', lines: ['Hi! I am Sam.'], words: ['Hi!', "I'm Leo.", "What's your name?"] };
  const expectSu = npc => {
    const ups = [];
    const S = CORE.session({ npc, player: 'Leo', goal: 0, memory: null, level: null, ui: '', limitSec: 600, leftSec: 600, up: x => ups.push(x), out() {}, evaluate: async () => null });
    S.start(); S.finish();
    return ups[0];
  };
  const talk = async qs => {
    const w0 = F.ws.length;
    const c = await A.ws('/v1/talk?' + qs, { first: U.token });
    const first = await c.next(m => m.type === 'ready' || m.type === 'error', 6000);
    let su = null;
    if (first && first.type === 'ready') {
      su = await until(() => { const u = F.ws.slice(w0)[0]; return u && u.msgs.find(m => m.type === 'session.update'); }, 3000);
      await c.next(m => m.type === 'npc_done');
      c.send({ type: 'end', steps: [true, true, true] });
      await c.next(m => m.type === 'eval', 8000);
    }
    await c.done;
    await until(async () => (await A.one('SELECT COUNT(*) AS n FROM talk_live WHERE user_id = ?1', U.me.id)).n === 0, 3000);
    return { first, su };
  };

  // ---------- /v1/talk：p 里的 use / topic ----------
  let r = await talk(new URLSearchParams({ npc: 'dyn', name: 'Leo', p: b64u(Object.assign({ use }, person)) }).toString());
  const npcU = CORE.personNpc(Object.assign({ use }, person));
  ok(r.first.type === 'ready' && r.su && r.su.session.instructions === expectSu(npcU).session.instructions && /has just learned these sentences/.test(r.su.session.instructions) &&
    r.su.session.instructions.includes('"I\'m Leo." / "What\'s your name?" / "Nice to meet you."') && /two or three minutes/.test(r.su.session.instructions),
    '/v1/talk dyn 带 use：人设里写着这几句、给机会用上、聊两三分钟就道别（照 talk-core 拼）');
  ok(npcU.goals[0].steps.length === 3 && npcU.goals[0].steps.every((s, k) => s[1] === use[k]) && npcU.goals[0].steps[0][0] === '说出「I\'m Leo.」', 'use：一句一步，示范句就是那一句', npcU.goals[0].steps);
  r = await talk(new URLSearchParams({ npc: 'dyn', name: 'Leo', p: b64u(Object.assign({ topic: 'the shell the learner found on the island (it is in their basket now)' }, person)) }).toString());
  ok(r.first.type === 'ready' && /Today you would like to chat with the learner about this: the shell the learner found/.test(r.su.session.instructions) && CORE.personNpc(Object.assign({ topic: 'x' }, person)).goals[0].steps.length === 3,
    '/v1/talk dyn 带 topic：人设里写着今天想聊的话题，步骤还是平常那三步');
  r = await talk(new URLSearchParams({ npc: 'dyn', name: 'Leo', p: b64u(person) }).toString());
  ok(r.first.type === 'ready' && r.su.session.instructions === expectSu(CORE.personNpc(person)).session.instructions && !/has just learned|Today you would like/.test(r.su.session.instructions),
    '/v1/talk dyn 两样都不给：和以前一样');
  // 西语课的人：use 是西语的句子
  const es = CORE.personNpc({ name: 'Ana', lang: 'es', use: ['¡Hola!', 'Me llamo Leo.'] });
  ok(es.lang === 'es' && es.goals[0].steps.length === 2 && es.goals[0].steps[1][1] === 'Me llamo Leo.', '别的课（西语）：use 照样一句一步', es.goals[0].steps);

  // ---------- /v1/steps：u ----------
  const turns = [{ who: 'npc', text: 'Hi! I am Sam.' }, { who: 'you', text: "Hi Sam, I'm Leo." }];
  const h0 = F.http.length;
  const x = await A.api('POST', '/v1/steps', { token: U.token, body: { npc: 'dyn', nm: 'Sam', u: use, g: 0, turns } });
  const up = F.http.slice(h0);
  ok(x.status === 200 && up.length === 1 && up[0].raw === JSON.stringify(CORE.stepsBody(CORE.personNpc({ name: 'Sam', use }), 0, turns.map(t => Object.assign({}, t, { typed: false })))) &&
    up[0].body.messages[1].content.includes('说出「What\'s your name?」'), '/v1/steps 带 u：打勾按这节课的那几句（和聊天界面上的步骤对得上）', x.json);
  const h1 = F.http.length;
  await A.api('POST', '/v1/steps', { token: U.token, body: { npc: 'dyn', nm: 'Sam', g: 0, turns } });
  ok(F.http[h1] && F.http[h1].raw === JSON.stringify(CORE.stepsBody(CORE.personNpc({ name: 'Sam' }), 0, turns.map(t => Object.assign({}, t, { typed: false })))), '/v1/steps 不带 u：平常那三步，和以前一样');
  const h2 = F.http.length;
  await A.api('POST', '/v1/steps', { token: U.token, body: { npc: 'dyn', nm: 'Sam', u: 'not a list', g: 0, turns } });
  ok(F.http[h2] && F.http[h2].raw === JSON.stringify(CORE.stepsBody(CORE.personNpc({ name: 'Sam' }), 0, turns.map(t => Object.assign({}, t, { typed: false })))), '/v1/steps 的 u 不是数组：当没给');
}
