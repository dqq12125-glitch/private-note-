// 停号（2026-12-25，API.md §4「停住的账号」）：苹果说用的人不满 13 岁（POST /v1/me/pause）→ 退出所有登录、写信、7 天后删，
// 在苹果确认是成年人的设备上再登录就恢复；家长在苹果那里撤回许可（RESCIND_CONSENT 通知）→ 30 天后删，登录不能恢复。
// 通知的签名不对、包不对、重放、太老的都不动账号
import crypto from 'node:crypto';
import { ok, eq, until } from './lib.js';
import { signJws } from './pki.js';
import { pausedMail } from '../src/email.js';

const DAY = 86400000;
export default async function (C) {
  const { A, F, P } = C, BID = 'com.example.echoisland';
  const row = (X, id) => X.one('SELECT paused_at, paused_why, delete_at, age_group, app_tx FROM users WHERE id = ?1', id);
  const near = (a, b) => Math.abs(a - b) < 60000;
  const mails = (n, to) => F.mails.slice(n).filter(m => m.to[0] === to);
  const receipt = (tx, o, chain) => signJws(Object.assign({ appTransactionId: tx, bundleId: BID, receiptType: 'Sandbox', receiptCreationDate: Date.now(), originalPurchaseDate: Date.now(), deviceVerification: 'x' }, o), chain || P.good);
  // 再登录一次：发码 → 验码，回验码的结果
  const relog = async (X, email, more, o) => {
    const n = F.mails.length, s = await X.api('POST', '/v1/auth/email/start', Object.assign({ bare: true, body: Object.assign({ email }, more) }, o));
    if (s.status !== 200) return s;
    const m = mails(n, email).find(x => /\b\d{6}\b/.test(x.text));
    return X.api('POST', '/v1/auth/email/verify', Object.assign({ bare: true, body: Object.assign({ email, code: /\b(\d{6})\b/.exec(m.text)[1], tzOffsetMin: 600 }, more) }, o));
  };
  const night = async (X, now) => { const w = await X.mf.getWorker(); await w.scheduled({ scheduledTime: new Date(now || Date.now()), cron: '17 3 * * *' }); };

  // ---------- 落款 ----------
  // 公司的地址、电话从服务器的设置来，代码里没有（仓库是公开的）
  const mail = (l, contact) => pausedMail('store_child', l, Date.UTC(2027, 0, 5), { company: 'Test Co', contact }).text.trim().split('\n').pop();
  eq([mail('en', '1 Test St, +00 1'), mail('zh', '1 Test St，+00 1'), mail('en', ''), mail('zh', '')], ['Test Co, 1 Test St, +00 1', 'Test Co，1 Test St，+00 1', 'Test Co', 'Test Co'], '落款是公司名加设置里的地址、电话；没设就只有公司名');

  // ---------- 苹果说是孩子 ----------
  const U = await C.signup(A, { age: 'adult', ui: 'zh', bare: true }), second = await relog(A, U.email, { who: 'adult' });
  const live = await A.ws('/v1/talk?npc=chef&who=adult', { first: second.json.token, bare: true });
  await live.next(m => m.type === 'npc_done');
  let n = F.mails.length;
  const p = await A.api('POST', '/v1/me/pause', { token: U.token, bare: true, body: { why: 'store_child', who: 'child' } });
  const r1 = await row(A, U.me.id);
  ok(p.status === 200 && p.json.paused === true && near(Date.parse(p.json.deleteAt), Date.now() + 7 * DAY) && r1.paused_why === 'store_child' && near(r1.delete_at, Date.now() + 7 * DAY) && r1.age_group === 'adult', '苹果说是孩子：账号停住，7 天后删；年龄段不动', { p: p.json, r1 });
  eq([(await A.api('GET', '/v1/me', { token: U.token })).status, (await A.api('GET', '/v1/me', { token: second.json.token })).status], [401, 401], '两台设备上的登录都退出了');
  const cut = await live.next(m => m.type === 'error', 6000); const cl = await live.done;
  ok(cut && ['auth', 'paused'].includes(cut.code) && cl.code >= 4400, '正在聊的那一段也停了', [cut, cl]);
  const got = await until(async () => { const x = mails(n, U.email); return x.length && x; }, 4000);
  ok(got && got.length === 1 && /回声岛：账号先停住了/.test(got[0].subject) && /\d{4} 年 \d+ 月 \d+ 日/.test(got[0].text) && !/\b\d{6}\b/.test(got[0].subject), '给这个邮箱写一封信（只一封，按界面语言，写着哪天删）', got && got[0].text);
  ok(got && !/8 ?岁|生日|birthday/i.test(got[0].text), '　信里不写几岁、不写生日');
  const bw = await A.api('POST', '/v1/me/pause', { token: (await C.signup(A, { bare: true })).token, bare: true, body: { why: 'because' } });
  eq([bw.status, (await A.api('POST', '/v1/me/pause', { bare: true, body: { why: 'store_child' } })).status], [400, 401], 'why 写别的：400；没登录：401');

  // ---------- 停住以后登录：只有苹果确认过的成年人能恢复 ----------
  const no = async (more, h) => { const r = await relog(A, U.email, more, { now: Date.now() + h * 3600000 }); return [r.status, r.json.error, r.json.reason || r.json.place, near(Date.parse(r.json.deleteAt || 0), r1.delete_at)]; };
  eq([await no({ who: 'adult' }, 2), await no({ who: 'teen', how: 'apple' }, 4)], [[403, 'paused', 'store_child', true], [403, 'paused', 'store_child', true]], '自己说是成年人、苹果说是 13–17 岁：403 paused，带着哪天删');
  const later = Date.now() + 6 * 3600000,   // 一个邮箱一小时最多发三次码：把时钟往后拨
    back = await relog(A, U.email, { who: 'adult', how: 'apple' }, { now: later });
  const r2 = await row(A, U.me.id);
  eq([back.status, back.json.created, back.json.me.id === U.me.id, r2.paused_at, r2.paused_why, r2.delete_at, r2.age_group], [200, false, true, null, null, null, 'adult'], '在苹果确认是成年人的设备上登录：恢复，还是原来那个账号');
  // 停住的老账号年龄是空的：恢复以后记成成年
  const E0 = await C.signup(A, { age: 'none', bare: true });
  await A.api('POST', '/v1/me/pause', { token: E0.token, bare: true, body: { why: 'store_child' } });
  const e1 = await relog(A, E0.email, { who: 'adult', how: 'apple' });
  eq([e1.status, e1.json.me && e1.json.me.ageGroup], [200, 'adult'], '年龄空着的老账号停住以后，成年人确认过：恢复，记成成年');
  const T0 = await C.signup(A, { age: 'teen', bare: true });
  await A.api('POST', '/v1/me/pause', { token: T0.token, bare: true, body: { why: 'store_child' } });
  eq((await relog(A, T0.email, { who: 'adult', how: 'apple' })).json.me.ageGroup, 'teen', '13–17 岁的账号恢复以后还是 13–17（不会顺便变成年）');

  // ---------- 演示账号不停 ----------
  const s = await A.api('POST', '/v1/auth/email/verify', { bare: true, body: { email: 'app-review@example.test', code: '246810', who: 'adult' } });
  const dp = await A.api('POST', '/v1/me/pause', { token: s.json.token, bare: true, body: { why: 'store_child' } });
  eq([dp.status, dp.json.paused, (await A.api('GET', '/v1/me', { token: s.json.token, bare: true })).status], [200, false, 200], '演示账号：不停，登录还在');

  // ---------- 家长在苹果那里撤回许可 ----------
  const tx = 'atx-' + crypto.randomUUID(), jws = receipt(tx);
  const K1 = await C.signup(A, { age: 'teen', ui: 'en', bare: true, more: { appTx: jws } }), K2 = await C.signup(A, { age: 'teen', bare: true, more: { appTx: receipt(tx, { receiptCreationDate: Date.now() - 86400000 }) } }), other = await C.signup(A, { age: 'teen', bare: true, more: { appTx: receipt('atx-other') } });
  eq([(await row(A, K1.me.id)).app_tx, (await row(A, K2.me.id)).app_tx], [tx, tx], '登录时带的 App 收据：验过签名，只存苹果给的编号');
  const late = await C.signup(A, { age: 'teen', bare: true });
  await A.api('PATCH', '/v1/me', { token: late.token, bare: true, body: { appTx: receipt('atx-late'), who: 'teen' } });
  eq((await row(A, late.me.id)).app_tx, 'atx-late', '已经登录着的手机：PATCH /v1/me 补交收据');
  const evil = await C.signup(A, { age: 'teen', bare: true, more: { appTx: receipt(tx, {}, P.evil) } }), wrongApp = await C.signup(A, { age: 'teen', bare: true, more: { appTx: receipt(tx, { bundleId: 'com.other.app' }) } });
  eq([evil.status, (await row(A, evil.me.id)).app_tx, wrongApp.status, (await row(A, wrongApp.me.id)).app_tx], [200, null, 200, null], '收据的签名不对、别的 App 的收据：当没带，不挡登录');
  // 成年人的账号登在孩子的手机上：不记（那是孩子的 Apple 账号，家长撤回时别把家长自己的账号停掉）
  const dad = await C.signup(A, { age: 'adult', bare: true }); await relog(A, dad.email, { who: 'teen', appTx: jws });
  eq((await row(A, dad.me.id)).app_tx, null, '成年人的账号登在 13–17 岁的手机上：收据不记在他名下');

  const note = (o, info, chain) => signJws(Object.assign({
    notificationType: 'RESCIND_CONSENT', notificationUUID: crypto.randomUUID(), version: '2.0', signedDate: Date.now(),
    appData: { bundleId: BID, environment: 'Sandbox', signedAppTransactionInfo: info || jws },
  }, o), chain || P.good);
  const notify = (body, X) => (X || A).api('POST', '/v1/iap/apple/notifications', { bare: true, body: { signedPayload: body } });
  const still = async () => !(await row(A, K1.me.id)).paused_at && !(await row(A, K2.me.id)).paused_at;
  const cut1 = note(); const tampered = cut1.split('.').map((x, i) => (i === 1 ? Buffer.from(JSON.stringify(Object.assign(JSON.parse(Buffer.from(x, 'base64url')), { version: '2.1' }))).toString('base64url') : x)).join('.');
  const bads = [['别人签的', note({}, jws, P.evil)], ['改过内容的', tampered], ['证书过期的', signJws({ notificationType: 'RESCIND_CONSENT', notificationUUID: crypto.randomUUID(), signedDate: Date.now(), appData: { signedAppTransactionInfo: jws } }, P.good, { key: P.expiredLeaf.key, certs: [P.expiredLeaf.der, P.good.inter, P.good.root] })], ['里面的收据是别人签的', note({}, receipt(tx, {}, P.evil))], ['里面的收据是别的 App 的', note({}, receipt(tx, { bundleId: 'com.other.app' }))], ['不是 JWS', 'a.b.c'], ['空的', '']];
  for (const [what, b] of bads) { const r = await notify(b); eq([r.status, await still()], [400, true], '撤回通知，' + what + '：400，账号没动'); }
  eq([(await notify(note({ signedDate: Date.now() - 61 * DAY }))).status, await still()], [200, true], '两个月前的通知（重放认不出来了）：回 200、不动账号');
  eq([(await notify(note({ appData: { bundleId: BID, environment: 'Sandbox' } }))).status, (await notify(note({ appData: undefined }))).status, await still()], [200, 200, true], '通知里没有收据：回 200（苹果不用重发）、不动账号');

  n = F.mails.length;
  const real = note(), rr = await notify(real);
  const a = await row(A, K1.me.id), b = await row(A, K2.me.id);
  ok(rr.status === 200 && a.paused_why === 'rescind' && b.paused_why === 'rescind' && near(a.delete_at, Date.now() + 30 * DAY), '真的撤回通知：这个 Apple 账号登录过的两个账号都停住，30 天后删', { a, b });
  eq([(await row(A, other.me.id)).paused_at, (await A.api('GET', '/v1/me', { token: K1.token })).status, (await A.api('GET', '/v1/me', { token: other.token })).status], [null, 401, 200], '别的 Apple 账号的不动；停住的退出登录');
  await until(async () => mails(n, K1.email).length && mails(n, K2.email).length, 4000);
  eq([mails(n, K1.email).length, mails(n, K2.email).length, mails(n, K1.email)[0].subject], [1, 1, 'Your Echo Island account is paused'], '各写一封信（英文界面的是英文）');
  await A.run('UPDATE users SET paused_at = NULL, paused_why = NULL, delete_at = NULL WHERE id = ?1', K2.me.id);
  eq([(await notify(real)).status, (await row(A, K2.me.id)).paused_at], [200, null], '同一条通知再发一次：认得出，不再停一次');
  const rl = await relog(A, K1.email, { who: 'adult', how: 'apple' });
  eq([rl.status, rl.json.error, rl.json.reason], [403, 'paused', 'rescind'], '家长撤回的：苹果确认过的成年人登录也不恢复');
  // 两种原因都有：日子取早的，原因留严的
  const both = await C.signup(A, { age: 'teen', bare: true, more: { appTx: receipt('atx-both') } });
  await A.api('POST', '/v1/me/pause', { token: both.token, bare: true, body: { why: 'store_child' } });
  await notify(note({}, receipt('atx-both')));
  const bb = await row(A, both.me.id);
  ok(bb.paused_why === 'rescind' && near(bb.delete_at, Date.now() + 7 * DAY), '先是苹果说是孩子、后来家长又撤回：7 天照旧，不能再靠登录恢复', bb);

  // ---------- 到日子删 ----------
  const c7 = await C.signup(A, { age: 'adult', bare: true }), day0 = Date.now();
  await A.api('POST', '/v1/me/pause', { token: c7.token, bare: true, body: { why: 'store_child' } });
  const alive = async id => !!(await A.one('SELECT 1 AS x FROM users WHERE id = ?1', id));
  await night(A, day0);
  eq([await alive(c7.me.id), await alive(K1.me.id)], [true, true], '定时任务：没到日子的都在');
  // 本机的定时任务看的是真的钟：把日子往回拨，等于过了 7 天 / 30 天
  await A.run('UPDATE users SET delete_at = delete_at - ?2 WHERE id = ?1', c7.me.id, 7 * DAY + 61000); await A.run('UPDATE users SET delete_at = delete_at - ?2 WHERE id = ?1', K1.me.id, 29 * DAY);
  await night(A);
  eq([await alive(c7.me.id), await alive(K1.me.id)], [false, true], '过了 7 天的删了，30 天的第 29 天还在');
  await A.run('UPDATE users SET delete_at = delete_at - ?2 WHERE id = ?1', K1.me.id, DAY + 61000);
  await night(A);
  eq([await alive(K1.me.id), (await A.all('SELECT * FROM email_codes WHERE email IN (?1, ?2)', K1.email, c7.email)).length], [false, 0], '过了 30 天的也删了，登录码那张表里也没有这个邮箱');
  const fresh = await relog(A, c7.email, { who: 'adult' }, { now: Date.now() + 3 * 3600000 });
  eq([fresh.status, fresh.json.created, fresh.json.me.id !== c7.me.id], [200, true, true], '删掉以后同一个邮箱再登录：是一个新账号');
}
