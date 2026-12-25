// 改年龄段（2026-12-25 整个反过来）：随时可以改小；改大只有一种——苹果确认过是成年人（how: 'apple'）的 13–17 → 成年。
// 孩子、空着的谁也改不大：家长同意过的也不行、信里点同意也不行；以前「给家长发信就升上去」那条路关了，一封信也不发。
// 已经发出去的老信里的「撤回」「改回来」链接照旧能用
import { ok, eq } from './lib.js';

export default async function (C) {
  const { A, KID, F } = C;
  const age = (X, U, a, b, o) => X.api('PATCH', '/v1/me', Object.assign({ token: U.token, body: Object.assign({ ageGroup: a }, b) }, o));
  const row = async (X, U) => (await X.one('SELECT age_group FROM users WHERE id = ?1', U.me.id)).age_group;
  const link = (m, k) => { const x = m && new RegExp('https?:\\/\\/\\S+(\\/v1\\/consent\\/' + k + '\\/[A-Za-z0-9_-]{43})').exec(m.text); return x && x[1]; };
  const mails = (n, to) => F.mails.slice(n).filter(m => m.to[0] === to);

  // ---------- 从哪一档改到哪一档，带不带 how，全过一遍 ----------
  const L = 'age_locked', got = {}, want = {
    none: { child: 200, teen: L, adult: L, 'adult apple': L }, child: { child: 200, teen: L, adult: L, 'teen apple': L, 'adult apple': L },
    teen: { child: 200, teen: 200, adult: L, 'adult self': L, 'adult apple': 200 }, adult: { child: 200, teen: 200, adult: 200 },
  };
  const n0 = F.mails.length; let made = 0;
  for (const from of Object.keys(want)) {
    got[from] = {};
    for (const k of Object.keys(want[from])) {
      const U = await C.signup(A, { age: from, bare: true }), [to, how] = k.split(' '); made++;
      const r = await age(A, U, to, how ? { how } : {}, { bare: true }), now = await row(A, U);
      got[from][k] = r.status === 200 && now === to ? 200 : r.status === 409 && r.json.reason === L && now === (from === 'none' ? null : from) ? L : [r.status, r.json, now];
    }
  }
  eq(got, want, '改年龄段：改小都行；改大只有「13–17 → 成年 + how: apple」；别的 409 age_locked，库里没动');
  eq(F.mails.length - n0, made, '除了登录码，一封信都没有发');
  // 说是苹果确认的，可这台手机这一次自己说是 13–17 / 13 岁以下：不认
  for (const who of ['teen', 'child']) {
    const U = await C.signup(A, { age: 'teen', bare: true }), r = await age(A, U, 'adult', { how: 'apple', who });
    eq([r.status, r.json.reason, await row(A, U)], [409, L, 'teen'], 'how: apple，同一次里 who=' + who + '：不改');
  }
  // 同一次里别的格子不对：什么都不改
  const T = await C.signup(A, { age: 'teen' }), bad = await age(A, T, 'adult', { how: 'apple', level: 99, who: 'adult' });
  eq([bad.status, await row(A, T)], [400, 'teen'], '同一次里别的格子不对：年龄也不改');
  const up = await age(A, T, 'adult', { how: 'apple', level: 2, who: 'adult' });
  eq([up.status, up.json.ageGroup, up.json.level, up.json.features.talk], [200, 'adult', 2, true], '苹果确认过了：13–17 改成成年，一起改的别的格子也改了');

  // ---------- 登录也改不了年龄段：老账号上写的是哪一档就是哪一档 ----------
  const U3 = await C.signup(A, { age: 'teen' }), again = await C.signup(A, { age: 'adult', email: U3.email, more: { how: 'apple' } });
  eq([again.status, again.me.id === U3.me.id, again.me.ageGroup], [200, true, 'teen'], '13–17 岁的账号，手机带着 adult 登录：账号还是 13–17（要改得走 PATCH）');
  const U4 = await C.signup(A, { age: 'adult' }), low = await C.signup(A, { age: 'teen', email: U4.email });
  eq([low.status, low.me.ageGroup, await row(A, U4)], [200, 'adult', 'adult'], '成年人的账号登在 13–17 岁的手机上：账号不变小（用的时候按手机的那一档算）');

  // ---------- 家长同意过的孩子（孩子那一栏打开时才有）：一样改不大；老信里的链接照旧 ----------
  const kid = await C.signup(KID, { age: 'child', ui: 'zh' }), parent = C.uniq('parent'); let n = F.mails.length;
  await KID.api('POST', '/v1/consent/request', { token: kid.token, body: { parentEmail: parent } });
  await KID.api('POST', link(mails(n, parent)[0], 'c'), { raw: '' });
  const revoke = link(mails(n, parent)[1], 'r');
  n = F.mails.length;
  const r1 = await age(KID, kid, 'adult'), r2 = await age(KID, kid, 'teen', { how: 'apple' });
  eq([r1.json.reason, r2.json.reason, await row(KID, kid), F.mails.length - n], [L, L, 'child', 0], '家长同意过的孩子账号：改不大，也不再给家长发「改大了」的信');
  // 以前发出去的「改回来」（库里有 notice_hash 的）：点了照旧变回孩子、同意作废
  const crypto = await import('node:crypto'), tok = crypto.randomBytes(32).toString('base64url');
  await KID.run('UPDATE users SET age_group = \'adult\' WHERE id = ?1', kid.me.id);
  await KID.run('UPDATE consents SET notice_hash = ?2 WHERE user_id = ?1', kid.me.id, crypto.createHash('sha256').update(tok).digest('hex'));
  const pg = await KID.api('GET', '/v1/consent/n/' + tok);
  ok(pg.status === 200 && /method="post"/.test(pg.text) && await row(KID, kid) === 'adult', '老信里的「改回来」：打开先问一次，只打开不算', pg.status);
  const bk = await KID.api('POST', '/v1/consent/n/' + tok, { raw: '' });
  eq([bk.status, await row(KID, kid), (await KID.one('SELECT state FROM consents WHERE user_id = ?1', kid.me.id)).state], [200, 'child', 'revoked'], '按了「改回来」：变回 13 岁以下、同意作废');
  ok(revoke && (await KID.api('GET', revoke)).status === 200, '老的撤回链接还打得开');
  eq((await KID.api('GET', '/v1/consent/n/' + 'x'.repeat(43))).status, 404, '乱写的链接：404');

  // ---------- 演示账号（REVIEW_LOGIN）：一直算确认过的成年人 ----------
  const s = await A.api('POST', '/v1/auth/email/verify', { body: { email: 'App-Review@Example.Test', code: '246810', who: 'adult' } });
  eq([s.status, s.json.me && s.json.me.ageGroup], [200, 'adult'], '演示账号：登录就是成年');
  const d = await age(A, { token: s.json.token }, 'child', {}, { bare: true });
  eq([d.status, d.json.ageGroup], [200, 'adult'], '演示账号的年龄段改不动（审核员乱点也不会把它变成孩子）');
}
