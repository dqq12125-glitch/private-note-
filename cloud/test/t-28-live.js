import { ok, eq, sleep } from './lib.js';
import { refund } from '../src/quota.js';
import http from 'node:http';

export default async function (C) {
  const { A, F } = C;
  for (const n of [14, 15, 23, 19, 8, 24]) {
    const u = await C.signup(A), id = u.me.id, token = u.token;
    if (n === 8 || n === 24) {
      await A.run('INSERT INTO usage(user_id,day,talk_sec) VALUES(?,?,300)', id, u.me.quota.day);
      await A.run('INSERT INTO talk_bank(user_id,sec,updated_at) VALUES(?,20,0)', id);
    }
    const c = await A.ws('/v1/talk?npc=chef', { first: token });
    ok(await c.next(m => m.type === 'ready'), '能开始聊天');
    if (n === 14) await A.api('POST', '/v1/auth/signout', { token, body: { all: true } });
    if (n === 15) await A.api('DELETE', '/v1/me', { token, body: {} });
    if (n === 23) await A.api('PATCH', '/v1/me', { token, body: { ageGroup: 'teen' } });
    if (n === 19) c.send({ type: 'ping', s: '汉'.repeat(90000) });
    if (n === 8) await A.run("CREATE TRIGGER no_beat BEFORE UPDATE OF beat_at ON talk_live BEGIN SELECT RAISE(ABORT,'beat'); END");
    if (n === 24) {
      await A.run("CREATE TRIGGER no_close BEFORE UPDATE OF talk_sec ON usage BEGIN SELECT RAISE(ABORT,'charge'); END");
      await sleep(320); c.send({ type: 'end' });
    }
    await Promise.race([c.done, sleep(3200)]);
    if (n === 8 || n === 24) {
      await A.run('DROP TRIGGER ' + (n === 8 ? 'no_beat' : 'no_close'));
      const next = await A.ws('/v1/talk?npc=chef', { first: token, now: Date.now() + (n === 24 ? 5000 : 0) });
      const m = await next.next(x => ['ready', 'error'].includes(x.type));
      if (n === 8) ok(c.closed && (m.code === 'conflict' || m.leftSec <= 19), '08 两次写失败停聊，第二段不能重复花余额');
      else ok((await A.one('SELECT sec FROM talk_bank WHERE user_id=?', id)).sec < 20, '24 结账持续失败，下次开聊前补记');
      next.close();
    } else {
      ok(c.closed && c.closed.code === (n === 19 ? 4413 : n === 23 ? 4403 : 4401), n + ' 会话、账号、年龄或字节数不符时关闭');
      if (n === 15) {
        await sleep(350);
        eq(await A.one('SELECT * FROM usage WHERE user_id=?', id), null, '15 删号后不补写');
      }
    }
    c.close(); await sleep(200);
  }
  let attempts = 0;
  const db = { prepare: () => ({ bind: () => ({ run: async () => { if (++attempts === 1) throw Error('busy'); } }) }) };
  await refund({ env: { DB: db } }, { id: 'u' }, { meter: 'aux', day: '2026-01-01' }).catch(() => {});
  eq(attempts, 2, '26 退回失败再试一次');

  const srv = http.createServer(async (req, res) => {
    req.resume(); res.writeHead(200); res.write('{"candidates":');
    await sleep(10300); res.end('[{"content":{"parts":[{"text":"你好"}]}}]}');
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const X = await C.startWorker(C.script, { ...C.base, AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'mock',
    GM_WS_BASE: F.url.replace('http', 'ws'), GM_HTTP_BASE: 'http://127.0.0.1:' + srv.address().port }, C.rl);
  try {
    const u = await C.signup(X), token = u.token;
    F.gmCloseWith = { code: 1011, reason: 'PRIVATE_ROUTE' };
    for (const path of ['/v1/talk?npc=chef', '/v1/asr-rt']) {
      const c = await X.ws(path, { first: token });
      if (path.includes('asr')) c.send({ type: 'session.update', session: {} });
      await Promise.race([c.done, sleep(3500)]);
      ok(c.msgs.some(m => m.type === 'error' && m.code) && !JSON.stringify(c.msgs).includes('PRIVATE_ROUTE'), '27 不透传错误 ' + path);
      if (path.includes('talk')) ok(!c.msgs.some(m => m.type === 'ready') && !(await X.one('SELECT talk_sec FROM usage WHERE user_id=?', u.me.id))?.talk_sec, '10 未初始化不报准备好、不扣钱');
      c.close();
    }
    const start = Date.now(), r = await X.api('POST', '/v1/zh', { token, body: { text: 'Hi' } });
    ok(Date.now() - start < 10000 && r.status === 503 && !(await X.one('SELECT aux_n FROM usage WHERE user_id=?', u.me.id)).aux_n, '25 读正文超时先于手机、次数退回');
  } finally { F.gmCloseWith = null; await X.dispose(); srv.closeAllConnections(); srv.close(); }
}
