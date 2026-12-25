// 家长同意过的孩子账号改大年龄（方案 2.5 节）：给家长发信；家长点撤回、或者点信里的「改回来」，账号变回 13 岁以下、聊天马上停。
// 打开链接只是看一眼（邮箱会自动打开链接），按了才算
import { ok, eq, until } from './lib.js';

export default async function (C) {
  const { A, F } = C;
  const link = (m, k) => { const x = m && new RegExp('https?:\\/\\/\\S+(\\/v1\\/consent\\/' + k + '\\/[A-Za-z0-9_-]{43})').exec(m.text); return x && x[1]; };
  const mails = (n, to) => F.mails.slice(n).filter(m => m.to[0] === to);
  const me = async U => (await A.api('GET', '/v1/me', { token: U.token })).json;
  const age = (U, a, b) => A.api('PATCH', '/v1/me', { token: U.token, body: Object.assign({ ageGroup: a }, b) });
  const canTalk = async (U, who) => {
    const c = await A.ws('/v1/talk?npc=chef' + (who ? '&who=' + who : ''), { first: U.token });
    const m = await c.next(x => x.type === 'ready' || x.type === 'error', 8000);
    if (m && m.type === 'ready') { await c.next(x => x.type === 'npc_done'); c.send({ type: 'end' }); }
    await c.done;
    await until(async () => (await A.one('SELECT COUNT(*) AS n FROM talk_live WHERE user_id = ?1', U.me.id)).n === 0, 4000);
    return m && m.type === 'ready' ? 'ready' : m && (m.need || m.code);
  };
  // 同意过的孩子：回 { token, me, email, parent, revoke（老的撤回链接） }
  const agree = async U => {
    U = U || await C.signup(A, { age: 'child', ui: 'zh' });
    const parent = C.uniq('parent'), n = F.mails.length;
    await A.api('POST', '/v1/consent/request', { token: U.token, body: { parentEmail: parent } });
    await A.api('POST', link(mails(n, parent)[0], 'c'), { raw: '' });
    return Object.assign({}, U, { parent, revoke: link(mails(n, parent)[1], 'r') });
  };

  // ---------- 没有同意：不能改大，也不发信 ----------
  const raw = await C.signup(A, { age: 'child' }), n0 = F.mails.length;
  const lock = await age(raw, 'adult');
  eq([lock.status, lock.json.reason, F.mails.length - n0, (await me(raw)).ageGroup], [409, 'age_locked', 0, 'child'], '没有家长同意的孩子账号：不能改大（age_locked），没有信');

  // ---------- 同意 → 改大 → 信 → 老的撤回链接 ----------
  const k = await agree();
  eq(await canTalk(k), 'ready', '家长同意了：能聊');
  let n = F.mails.length;
  const up = await age(k, 'adult', { level: 2 });
  eq([up.status, up.json.ageGroup, up.json.level, up.json.features.talk], [200, 'adult', 2, true], '改成 18 岁以上：200，一起改的别的格子也改了');
  const got = mails(n, k.parent), m1 = got[0], notice = link(m1, 'n');
  const masked = k.email.replace(/^(.)[^@]*/, '$1***');
  ok(got.length === 1 && F.mails.length === n + 1 && notice, '只给家长发一封信，里面有「改回来」的链接', got.map(m => m.subject));
  ok(m1 && /回声岛：您同意过的账号改成了 13 岁以上/.test(m1.subject) && /Echo Island: an account you approved is now set to 13 or older/.test(m1.subject) && /「18 岁或以上」/.test(m1.text) && /"18 or older"/.test(m1.text) && /以后语音聊天和买东西不再需要您同意/.test(m1.text) && /no longer need your permission/.test(m1.text) &&
    m1.text.includes(masked) && !m1.text.includes(k.email) && !m1.html.includes(k.email) && m1.text.split('\n').filter(l => /^https?:\/\/\S+\/v1\/consent\/n\/\S{43}$/.test(l)).length === 2, '信：中英文、改成了多大、账号邮箱打码、链接单独一行', m1 && m1.text);
  const row = await A.one('SELECT * FROM consents WHERE user_id = ?1', k.me.id);
  ok(row.notice_hash.length === 64 && row.revoke_hash.length === 64 && row.state === 'granted' && !JSON.stringify(row).includes(notice.split('/').pop()), '库里只存链接的哈希；老的撤回链接还在');
  eq(await canTalk(k, 'adult'), 'ready', '改大以后按成年人聊');
  // 正在聊的时候家长点了老的撤回链接
  const live = await A.ws('/v1/talk?npc=chef&who=adult', { first: k.token });
  await live.next(m => m.type === 'npc_done');
  eq((await A.api('GET', k.revoke)).status, 200, '老的撤回链接还打得开');
  eq([(await me(k)).ageGroup, live.closed], ['adult', null], '打开只是看一眼：什么都没变');
  const rv = await A.api('POST', k.revoke, { raw: '' });
  const cut = await live.next(m => m.type === 'error', 5000), cl = await live.done;
  const a1 = await me(k);
  ok(rv.status === 200 && a1.ageGroup === 'child' && a1.consent.state === 'revoked' && !a1.features.talk && !a1.features.steps && !a1.features.place && !a1.scenes.length, '按了撤回：账号变回 13 岁以下、同意作废、聊天检测打勾都关了', a1);
  eq([cut && cut.code, cut && cut.need, cl.code], ['consent', 'parent', 4403], '正在聊的那一段也停了');
  await until(async () => (await A.one('SELECT COUNT(*) AS n FROM talk_live WHERE user_id = ?1', k.me.id)).n === 0, 4000);
  eq([await canTalk(k), await canTalk(k, 'adult')], ['parent', 'parent'], '再聊：要家长同意（手机说自己是成年人也没用）');
  eq((await age(k, 'teen')).json.reason, 'age_locked', '同意作废以后不能再改大');
  const late = await A.api('GET', notice);
  ok(late.status === 200 && /已经改回 13 岁以下/.test(late.text) && !/<form/.test(late.text), '这时再开信里的链接：说已经改回来了');

  // ---------- 信里的「改回来」 ----------
  const k2 = await agree();
  n = F.mails.length;
  await age(k2, 'teen');
  const t1 = mails(n, k2.parent)[0], nt = link(t1, 'n');
  ok(/「13 到 17 岁」/.test(t1.text) && /"13 to 17"/.test(t1.text), '改成 13–17 岁：信里写的是那一档');
  const pg = await A.api('GET', nt);
  ok(pg.status === 200 && /改回 13 岁以下，并停掉语音聊天？/.test(pg.text) && /Set the account back to under 13 and stop voice chat\?/.test(pg.text) && /method="post"/.test(pg.text), '链接打开先问一次');
  eq([(await me(k2)).ageGroup, (await me(k2)).consent.state], ['teen', 'granted'], '只打开不算');
  // 改回去再改大：同一个链接，前一封信里的也还能用
  n = F.mails.length;
  await age(k2, 'child'); eq(F.mails.length, n, '自己改小：不发信');
  await age(k2, 'adult');
  eq(link(mails(n, k2.parent)[0], 'n'), nt, '再改大一次：再发一封，链接和前一封一样（前一封的不会坏）');
  const bk = await A.api('POST', nt, { raw: '' });
  const a2 = await me(k2);
  ok(bk.status === 200 && /已经改回 13 岁以下，语音聊天停了。/.test(bk.text) && /The account is back to under 13 and voice chat is off\./.test(bk.text) && a2.ageGroup === 'child' && a2.consent.state === 'revoked' && !a2.features.talk, '按了「改回来」：账号变回 13 岁以下、同意作废', a2.consent);
  eq(await canTalk(k2), 'parent', '聊天停了');
  // 13–17 → 18+ 不是从孩子改大：不发信
  const tn = await C.signup(A, { age: 'teen' }); n = F.mails.length;
  eq([(await age(tn, 'adult')).status, F.mails.length - n], [200, 0], '本来就是 13 岁以上的账号改大：不发信');

  // ---------- 重新同意以后，老信里的链接都作废 ----------
  const k3 = await agree(k2);
  eq([(await A.api('GET', nt)).status, (await A.api('GET', k2.revoke)).status, (await me(k3)).consent.state], [404, 404, 'granted'], '家长重新同意：以前的「改回来」和撤回链接都失效');
  eq((await A.api('GET', '/v1/consent/n/' + 'x'.repeat(43))).status, 404, '乱写的链接：404');

  // ---------- 信发不出去、来回改太多次：不改 ----------
  const E = await C.startWorker(C.script, Object.assign({}, C.base, { RESEND_API_URL: F.url + '/resend/broken' }), C.rl);
  try {
    // 这台的信都发不出去：登录码也拿不到，直接在库里放一个同意过的孩子
    const crypto = await import('node:crypto'), tok = 'eis_' + crypto.randomBytes(32).toString('base64url'), h = crypto.createHash('sha256').update(tok).digest('hex'), t = Date.now();
    await E.run('INSERT INTO users (id, email, age_group, tz_min, tz_at, iap_token, created_at) VALUES (?1, ?2, \'child\', 0, 0, ?3, ?4)', 'u_mailless', 'kid@example.test', 'iap-x', t);
    await E.run('INSERT INTO sessions (hash, user_id, kind, created_at, expires_at) VALUES (?1, \'u_mailless\', \'email\', ?2, ?3)', h, t, t + 9e8);
    await E.run('INSERT INTO consents (user_id, parent_email, state, requested_at, expires_at, granted_at) VALUES (\'u_mailless\', \'p@example.test\', \'granted\', ?1, ?1, ?1)', t);
    const r = await E.api('PATCH', '/v1/me', { token: tok, body: { ageGroup: 'adult' } });
    eq([r.status, r.json.error, r.json.what, (await E.one('SELECT age_group FROM users WHERE id = \'u_mailless\'')).age_group], [503, 'unavailable', 'email', 'child'], '给家长的信发不出去：年龄不改（503），不会悄悄改大');
  } finally { await E.dispose(); }
  let last; n = F.mails.length;
  for (let i = 0; i < 6; i++) { last = await age(k3, 'teen'); if (last.status !== 200) break; await age(k3, 'child'); }
  eq([last.status, last.json.error, (await me(k3)).ageGroup, F.mails.length - n <= 5], [429, 'rate', 'child', true], '一天来回改太多次：429，不改，家长也不会收到一堆信');
  const bad = await agree(); n = F.mails.length;
  eq([(await age(bad, 'adult', { level: 99 })).status, F.mails.length - n, (await me(bad)).ageGroup], [400, 0, 'child'], '同一次里别的格子不对：什么都不改，信也不发');
}
