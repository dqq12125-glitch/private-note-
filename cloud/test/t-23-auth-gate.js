// 登录先问年龄（2026-12-25）：13 岁以下、没带 who 的，在存邮箱以前就拒绝——库里一行都不许多，信也不发。
// 老账号里写着孩子的、年龄空着的：码对、Apple 令牌对也登不进
import { ok, eq } from './lib.js';
import { idToken, sha256hex } from './pki.js';

export default async function (C) {
  const { A, KID, F, K } = C;
  // 库里所有的表，哪里有这几个字
  const seen = async (X, ...ws) => {
    const out = [];
    for (const { name } of await X.all('SELECT name FROM sqlite_master WHERE type = \'table\' AND name NOT LIKE \'\\_%\' ESCAPE \'\\\' AND name NOT LIKE \'sqlite%\'')) {
      const t = JSON.stringify(await X.all('SELECT * FROM "' + name + '"')); if (ws.some(w => t.includes(w))) out.push(name);
    }
    return out;
  };
  const rows = async X => [(await X.one('SELECT COUNT(*) AS n FROM email_codes')).n, (await X.one('SELECT COUNT(*) AS n FROM users')).n, (await X.one('SELECT COUNT(*) AS n FROM sessions')).n];
  const T0 = Math.floor(Date.now() / 1000);
  const apple = (sub, n, extra) => ({ identityToken: idToken(K, { iss: 'https://appleid.apple.com', aud: 'com.example.echoisland', iat: T0, exp: T0 + 600, sub, email: sub + '@example.test', email_verified: 'true', nonce: sha256hex(n) }), nonce: n, tzOffsetMin: 600, ...extra });
  const bad = r => [r.status, r.json && r.json.error, r.json && r.json.why, r.json && r.json.place, r.json && r.json.feature];
  const NO = [403, 'closed', 'closed', 'age', 'signin'];

  // ---------- 三个接口 × 各种「是孩子」 ----------
  const cases = [['8 岁（who=child）', '', { who: 'child' }], ['没带 who（老的 App）', '', {}], ['认不得的 who', '', { who: 'kid' }], ['who 是空的', '', { who: '' }], ['网址说成年、JSON 说孩子', '?who=adult', { who: 'child' }], ['网址说孩子、JSON 说成年', '?who=child', { who: 'adult' }], ['多带一个 how: apple', '', { who: 'child', how: 'apple' }]];
  for (const reg of ['AU', 'US-WA', 'US-CA', 'US-NY', 'US', 'XX']) for (const [what, qs, w] of reg === 'AU' ? cases : cases.slice(0, 2)) {
    const email = C.uniq('eight'), sub = '000999.' + email.split('@')[0], b0 = await rows(A), m0 = F.mails.length, o = { bare: true, headers: { 'x-test-region': reg } };
    const r = [
      await A.api('POST', '/v1/auth/email/start' + qs, Object.assign({ body: Object.assign({ email, ui: 'en' }, w) }, o)),
      await A.api('POST', '/v1/auth/email/verify' + qs, Object.assign({ body: Object.assign({ email, code: '123456', tzOffsetMin: 600 }, w) }, o)),
      await A.api('POST', '/v1/auth/apple' + qs, Object.assign({ body: apple(sub, 'n-' + email, w) }, o)),
    ];
    eq(r.map(bad), [NO, NO, NO], reg + '，' + what + '：发码、验码、Apple 登录都是 403 closed');
    eq([await rows(A), F.mails.length, await seen(A, email, sub, sha256hex(email))], [b0, m0, []], reg + '，' + what + '：email_codes、users、sessions 一行没多，没有发信，哪张表里都没有这个邮箱');
  }

  // ---------- 中途换人：发码时是大人、验码时是孩子 ----------
  const mid = C.uniq('mid'), n0 = F.mails.length;
  await A.api('POST', '/v1/auth/email/start', { bare: true, body: { email: mid, who: 'adult' } });
  const code = /\b(\d{6})\b/.exec(F.mails.slice(n0).find(m => m.to[0] === mid).text)[1];
  eq(bad(await A.api('POST', '/v1/auth/email/verify', { bare: true, body: { email: mid, code, who: 'child' } })), NO, '码是对的，这时候手机说是孩子：不建账号');
  eq((await A.all('SELECT id FROM users WHERE email = ?1', mid)).length, 0, '　库里没有这个人');
  const v = await A.api('POST', '/v1/auth/email/verify', { bare: true, body: { email: mid, code, who: 'teen', tzOffsetMin: 600 } });
  eq([v.status, v.json.created, v.json.me.ageGroup], [200, true, 'teen'], '刚才那次不用掉这个码：13–17 岁的接着登录，建账号时就写上年龄段');

  // ---------- 13 岁以上：建账号当场写年龄段，不存生日、不存几岁 ----------
  for (const who of ['teen', 'adult']) {
    const sub = '000888.' + who + Date.now(), r = await A.api('POST', '/v1/auth/apple', { bare: true, body: apple(sub, 'nonce-' + sub, { who, how: 'apple', sf: 'USA', birthday: '2016-01-02', age: 8 }) });
    const u = await A.one('SELECT * FROM users WHERE apple_sub = ?1', sub);
    eq([r.status, u.age_group, r.json.me.ageGroup], [200, who, who], 'Apple 登录 who=' + who + '：账号当场写 ' + who);
    ok(!JSON.stringify(u).includes('2016') && !Object.keys(u).some(k => /birth|dob|years/.test(k)) && !JSON.stringify(u).includes('USA'), '　手机多带的生日、几岁、App Store 是哪国：不存');
  }

  // ---------- 老账号：写着孩子的、空着的 ----------
  for (const old of ['child', null]) {
    const U = await C.signup(A, { age: 'adult', bare: true }), m0 = F.mails.length;
    await A.run('UPDATE users SET age_group = ?2 WHERE id = ?1', U.me.id, old);
    await A.api('POST', '/v1/auth/email/start', { bare: true, body: { email: U.email, who: 'adult', how: 'apple' } });
    const cd = /\b(\d{6})\b/.exec(F.mails.slice(m0).find(m => m.to[0] === U.email).text)[1], s0 = (await A.one('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?1', U.me.id)).n;
    const r = await A.api('POST', '/v1/auth/email/verify', { bare: true, body: { email: U.email, code: cd, who: 'adult', how: 'apple' } });
    eq([bad(r), (await A.one('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?1', U.me.id)).n - s0], [NO, 0], '老账号年龄是 ' + old + '，码是对的、手机说是苹果确认过的成年人：也登不进');
    // 手里还拿着老的登录令牌：什么 AI 都用不了，删号照样能删
    const z = await A.api('POST', '/v1/zh', { token: U.token, bare: true, body: { text: 'Hello!', who: 'adult' } });
    eq([bad(z).slice(0, 4), (await A.api('GET', '/v1/me', { token: U.token, bare: true })).json.features.zh, (await A.api('DELETE', '/v1/me', { token: U.token, bare: true })).status], [NO.slice(0, 4), false, 200], '　老的登录令牌：AI 一样不能用，自己删号还能删');
  }
  // 孩子那一栏打开的服务器（以后要开的话）：照旧能登录，不用改代码
  const ku = await C.signup(KID, { age: 'child', bare: true }), again = await KID.api('POST', '/v1/auth/email/start', { bare: true, body: { email: ku.email, who: 'child' } });
  eq(again.status, 200, '配置里把孩子那一栏打开：登录也跟着开（代码里没有另外写死）');
}
