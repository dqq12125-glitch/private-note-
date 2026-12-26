// AI 加时包（2026-12-21 老板定：卖 AI 聊天时间）：消耗型内购，验签、同一笔交易只加一次、写坏的配置不收、属于别的账号、
// 当天的聊天额度用完以后接着按秒扣、余额也没了才回 quota、断掉的聊天和定时任务结算时也从加时包扣；
// 服务器通知：ONE_TIME_CHARGE（通知先到）、REFUND 扣回（不够扣记负数、下次买先抵）、REFUND_REVERSED、还没加就退款的以后不加；删号
import crypto from 'node:crypto';
import { ok, eq, until } from './lib.js';
import { signJws } from './pki.js';

export default async function (C) {
  const { A, P } = C;
  const now = Date.now();
  const NPCS = (await import('../../talk-npcs.js')).default;
  const q = 'npc=' + encodeURIComponent(NPCS.byId.chef.id) + '&g=1&ui=en&name=Kai';
  // 一笔加时包交易（StoreKit 2 的样子：消耗型，transactionId = originalTransactionId，没有到期时间）
  const mkPack = (U, o) => {
    const id = 'ptx' + crypto.randomBytes(6).toString('hex');
    return Object.assign({
      transactionId: id, originalTransactionId: id, bundleId: 'com.example.echoisland', productId: 'test.time60', purchaseDate: now, originalPurchaseDate: now,
      quantity: 1, type: 'Consumable', inAppOwnershipType: 'PURCHASED', signedDate: now, environment: 'Production',
      appAccountToken: U ? U.me.iapToken : undefined, transactionReason: 'PURCHASE', storefront: 'AUS', price: 4990, currency: 'USD',
    }, o);
  };
  const post = (U, tx) => A.api('POST', '/v1/iap/apple', { token: U.token, body: { signedTransaction: typeof tx === 'string' ? tx : signJws(tx, P.good) } });
  const me = async U => (await A.api('GET', '/v1/me', { token: U.token })).json;
  const bank = async U => (await me(U)).quota.bank;
  const raw = async U => { const r = await A.one('SELECT sec FROM talk_bank WHERE user_id = ?1', U.me.id); return r ? r.sec : 0; };
  const note = (type, tx, extra) => signJws(Object.assign({
    notificationType: type, notificationUUID: crypto.randomUUID(), version: '2.0', signedDate: Date.now(),
    data: { appAppleId: 1, bundleId: 'com.example.echoisland', bundleVersion: '1', environment: tx.environment, signedTransactionInfo: signJws(tx, P.good) },
  }, extra), P.good);
  const notify = jws => A.api('POST', '/v1/iap/apple/notifications', { body: { signedPayload: jws } });
  // 聊一段：连上 → 等 ready → 等 ms 毫秒 → end → 等关掉、记好账
  const talk = async (U, ms) => {
    const c = await A.ws('/v1/talk?' + q, { first: U.token });
    const first = await c.next(m => m.type === 'ready' || m.type === 'error');
    if (!first || first.type !== 'ready') { await c.done; return { first }; }
    await new Promise(r => setTimeout(r, ms || 0));
    c.send({ type: 'end' });
    await c.next(m => m.type === 'eval', 8000); await c.done;
    await until(async () => !(await A.one('SELECT 1 AS x FROM talk_live WHERE user_id = ?1', U.me.id)), 3000);
    return { first, msgs: c.msgs };
  };
  const dayOf = async U => (await me(U)).quota.day;

  // ---------- GET /v1/me：余额、卖哪几包、每档每天几分钟 ----------
  const M = await C.signup(A, { age: 'adult' });
  const m0 = await me(M);
  eq(m0.quota.bank, { leftSec: 0, leftMin: 0, owedSec: 0 }, '新账号：加时包余额 0（quota.bank）');
  eq(m0.packs, [{ productId: 'test.time60', min: 60 }, { productId: 'test.time200', min: 200 }], 'packs：配置里的两包（写坏的产品 id、0 分钟的不收），按分钟从少到多');
  eq(m0.plans, { free: { talkMin: 5 }, monthly: { talkMin: 15 }, yearly: { talkMin: 20 } }, 'plans：免费 5、月付 15、年付 20 分钟（会员页照这个写）');

  // ---------- 买 ----------
  const t60 = mkPack(M);
  const jws60 = signJws(t60, P.good);
  const r1 = await post(M, jws60);
  ok(r1.status === 200 && r1.json.pack && r1.json.pack.state === 'credited' && r1.json.pack.added === true && r1.json.pack.min === 60 && r1.json.pack.transactionId === t60.transactionId,
    '买 60 分钟：验签通过，pack.state credited、added、60 分钟', r1.json && r1.json.pack);
  eq([r1.json.me.quota.bank.leftSec, r1.json.me.quota.bank.leftMin, r1.json.me.plan, r1.json.me.quota.talk.limitSec], [3600, 60, 'free', 300], '余额 3600 秒（60 分钟）；档位还是免费，每天的额度不变');
  const r1b = await post(M, jws60);
  ok(r1b.status === 200 && r1b.json.pack.added === false && r1b.json.pack.state === 'credited' && r1b.json.me.quota.bank.leftSec === 3600, '同一笔再交一次（App 被杀后补交）：200，不再加', r1b.json.pack);
  await post(M, Object.assign({}, t60, { signedDate: now + 5000 }));
  eq([await raw(M), (await A.one('SELECT COUNT(*) AS n FROM bank_tx WHERE tx_id = ?1', t60.transactionId)).n], [3600, 1], '同一个 transactionId、新签的一份：还是只加一次、只有一行');
  const t200 = mkPack(M, { productId: 'test.time200' });
  const r2 = await post(M, t200);
  eq([r2.status, r2.json.pack.min, r2.json.me.quota.bank.leftMin], [200, 200, 260], '再买 200 分钟：余额 260 分钟（不过期，攒着）');
  // 同时交两次（App 交上来、通知也到了）：只加一次
  const tDup = mkPack(M);
  const both = await Promise.all([post(M, tDup), post(M, tDup)]);
  ok(both.every(r => r.status === 200) && both.filter(r => r.json.pack.added).length === 1 && await raw(M) === 260 * 60 + 3600, '同一笔同时交两次：只有一次 added，余额只加 60 分钟', both.map(r => r.json.pack));

  // ---------- 不收的 ----------
  const X = await C.signup(A, { age: 'adult' });
  const bads = [
    ['加时包的产品 id，交易却是订阅', mkPack(X, { type: 'Auto-Renewable Subscription' }), 'product'],
    ['配置里写坏的产品 id', mkPack(X, { productId: 'bad id!' }), 'product'],
    ['配置里 0 分钟的', mkPack(X, { productId: 'test.zero' }), 'product'],
    ['别的 App 的', mkPack(X, { bundleId: 'com.other.app' }), 'bundle'],
    ['Xcode 本地的', mkPack(X, { environment: 'Xcode' }), 'environment'],
  ];
  for (const [what, tx, reason] of bads) {
    const r = await post(X, tx);
    ok(r.status === 400 && r.json.reason === reason, '不收：' + what + ' → 400 ' + reason, r.json);
  }
  eq((await post(X, signJws(mkPack(X), P.evil))).json.reason, 'chain', '不收：不是 Apple 的证书链');
  eq(await raw(X), 0, '这些都没加余额');

  // ---------- 是谁的 ----------
  const r409 = await post(X, jws60);
  ok(r409.status === 409 && r409.json.reason === 'iap_owned' && r409.json.pack === true, '拿别人买的加时包来交：409 iap_owned（pack: true）', r409.json);
  eq(await raw(X), 0, '交的人没加');
  // 交易里的 appAccountToken 是别的账号的、那一笔还没交过：加给那个账号，交的人 409
  const Y = await C.signup(A, { age: 'adult' });
  const ty = mkPack(Y);
  const ry = await post(X, ty);
  eq([ry.status, ry.json.reason, await raw(Y), await raw(X)], [409, 'iap_owned', 3600, 0], '交易是另一个账号买的（appAccountToken 是它的）：加给那个账号，交的人 409');
  // 没带 appAccountToken、或者带的账号已经不在了：加给交的人
  const tn = mkPack(null);
  const rn = await post(X, tn);
  const tg = mkPack(null, { appAccountToken: crypto.randomUUID() });
  const rg = await post(X, tg);
  eq([rn.status, rg.status, await raw(X)], [200, 200, 7200], '没带 appAccountToken / 带的是没有的账号：加给交的人');

  // ---------- 聊天：当天的额度用完了接着从加时包扣，余额也没了才 quota ----------
  const Q = await C.signup(A, { age: 'adult' });
  const dq = await dayOf(Q);
  await A.run('INSERT INTO usage (user_id, day, talk_sec) VALUES (?1, ?2, 300)', Q.me.id, dq);
  const no = await talk(Q);
  ok(no.first && no.first.type === 'error' && no.first.code === 'quota' && no.first.bankSec === 0, '当天的 5 分钟用完、没有加时包：quota（bankSec 0）', no.first);
  await post(Q, mkPack(Q));
  const t1 = await talk(Q, 2200);
  ok(t1.first && t1.first.type === 'ready' && t1.first.leftSec === 3600 && t1.first.bankSec === 3600 && t1.first.sessionSec === 600, '买了 60 分钟：照样能聊，ready.leftSec = 当天剩的 0 + 加时包 3600，bankSec 3600', t1.first);
  const b1 = await raw(Q), u1 = (await A.one('SELECT talk_sec FROM usage WHERE user_id = ?1 AND day = ?2', Q.me.id, dq)).talk_sec;
  ok(b1 < 3600 - 1.5 && b1 > 3600 - 10 && Math.abs((3600 - b1) - (u1 - 300)) < 0.01, '聊了几秒：从加时包按秒扣（' + (3600 - b1).toFixed(2) + ' 秒），和多记的用量一样多', { b1, u1 });
  const mq = await me(Q);
  eq([mq.quota.talk.usedSec, mq.quota.talk.leftSec, mq.quota.bank.leftSec], [300, 0, Math.round(b1)], 'me：当天用了 300（封顶）、剩 0；加时包剩的照实写');
  // 当天还剩一点：先用当天的，用完才扣加时包
  const R2 = await C.signup(A, { age: 'adult' });
  const d2 = await dayOf(R2);
  await A.run('INSERT INTO usage (user_id, day, talk_sec) VALUES (?1, ?2, 299)', R2.me.id, d2);
  await post(R2, mkPack(R2));
  const t2 = await talk(R2, 2500);
  const b2 = await raw(R2), u2 = (await A.one('SELECT talk_sec FROM usage WHERE user_id = ?1 AND day = ?2', R2.me.id, d2)).talk_sec;
  ok(t2.first.leftSec === 3601 && Math.abs((3600 - b2) - (u2 - 300)) < 0.01 && u2 - 299 > 2, '当天还剩 1 秒：先用掉那 1 秒，超出的才从加时包扣（' + (3600 - b2).toFixed(2) + ' 秒）', { left: t2.first.leftSec, b2, u2 });
  // 余额快没了：这一段最多聊到余额用完，到点收尾；再开 quota
  const E = await C.signup(A, { age: 'adult' });
  const de = await dayOf(E);
  await A.run('INSERT INTO usage (user_id, day, talk_sec) VALUES (?1, ?2, 300)', E.me.id, de);
  await post(E, mkPack(E));
  await A.run('UPDATE talk_bank SET sec = 3 WHERE user_id = ?1', E.me.id);
  const ce = await A.ws('/v1/talk?' + q, { first: E.token });
  const re = await ce.next(m => m.type === 'ready');
  eq([re && re.leftSec, re && re.sessionSec, re && re.bankSec], [3, 3, 3], '加时包只剩 3 秒：ready 说这一段最多 3 秒');
  const we = await ce.next(m => m.type === 'quota', 4000);
  ok(we && we.warn && we.why === 'daily', '快到了照样提前提醒（why daily：今天能聊的都用完了）', we);
  const le = await ce.next(m => m.type === 'limit', 6000);
  await ce.next(m => m.type === 'eval', 8000); await ce.done;
  const be = await until(async () => { const v = await raw(E); return v < 1 ? { v } : null; }, 3000);
  ok(le && be && be.v > -0.01, '到点收尾；加时包扣到 0（不扣成负的）', { le: !!le, be });
  const e2 = await talk(E);
  ok(e2.first && e2.first.type === 'error' && e2.first.code === 'quota', '余额也没了：再开就是 quota', e2.first);
  eq((await me(E)).quota.bank.leftSec, 0, 'me：加时包剩 0');
  // 会员 + 加时包：先用会员每天的 15 分钟
  const V = await C.signup(A, { age: 'adult' });
  const sub = { transactionId: 'stx' + now, originalTransactionId: 'sotid' + now + Math.random().toString(36).slice(2, 6), bundleId: 'com.example.echoisland', productId: 'test.premium.monthly', purchaseDate: now, expiresDate: now + 30 * 864e5, type: 'Auto-Renewable Subscription', signedDate: now, environment: 'Production', appAccountToken: V.me.iapToken };
  await post(V, sub); await post(V, mkPack(V, { productId: 'test.time200' }));
  const mv = await me(V);
  eq([mv.plan, mv.quota.talk.leftSec, mv.quota.bank.leftMin], ['monthly', 900, 200], '月付 + 200 分钟的加时包：每天 15 分钟照旧，加时包另算');
  const tv = await talk(V, 300);
  eq([tv.first.leftSec, tv.first.bankSec], [900 + 12000, 12000], '月付的聊天：今天能聊 = 15 分钟 + 加时包');
  ok(await raw(V) === 12000, '当天的还没用完：加时包一秒没动', await raw(V));

  // ---------- 断掉的聊天 / 定时任务：超出当天额度的那一截从加时包扣 ----------
  const S = await C.signup(A, { age: 'adult' });
  const ds = await dayOf(S);
  await A.run('INSERT INTO usage (user_id, day, talk_sec) VALUES (?1, ?2, 280)', S.me.id, ds);
  await post(S, mkPack(S));
  await A.run('INSERT INTO talk_live (id, user_id, day, started_at, beat_at, sec, cap_sec) VALUES (?1, ?2, ?3, ?4, ?4, 50, 300)', 't_bank_stale', S.me.id, ds, Date.now() - 600000);
  const ts = await talk(S);
  const rs = await raw(S);
  ok(ts.first.leftSec === 3570 && rs <= 3570 && rs > 3569, '断掉的那段（50 秒，当天只剩 20）：结算时超出的 30 秒从加时包扣，再开新的一段（新的一段聊了不到 1 秒，也从加时包扣）', { left: ts.first.leftSec, rs });
  const S2 = await C.signup(A, { age: 'adult' });
  const ds2 = await dayOf(S2);
  await A.run('INSERT INTO usage (user_id, day, talk_sec) VALUES (?1, ?2, 300)', S2.me.id, ds2);
  await post(S2, mkPack(S2));
  await A.run('INSERT INTO talk_live (id, user_id, day, started_at, beat_at, sec) VALUES (?1, ?2, ?3, ?4, ?4, 40)', 't_bank_old', S2.me.id, ds2, Date.now() - 600000);
  const w = await A.mf.getWorker();
  await w.scheduled({ scheduledTime: new Date(), cron: '17 3 * * *' });
  eq([await raw(S2), (await A.one('SELECT talk_sec FROM usage WHERE user_id = ?1 AND day = ?2', S2.me.id, ds2)).talk_sec], [3600, 340], '这一版以前开的那种（没记额度）：定时任务照旧记进用量，不从加时包扣');
  await A.run('INSERT INTO talk_live (id, user_id, day, started_at, beat_at, sec, cap_sec) VALUES (?1, ?2, ?3, ?4, ?4, 25, 300)', 't_bank_cron', S2.me.id, ds2, Date.now() - 600000);
  await w.scheduled({ scheduledTime: new Date(), cron: '17 3 * * *' });
  eq([await raw(S2), (await A.one('SELECT talk_sec FROM usage WHERE user_id = ?1 AND day = ?2', S2.me.id, ds2)).talk_sec], [3575, 365], '定时任务结算断掉的聊天（当天早就用完了）：25 秒全从加时包扣');

  // ---------- 退款 ----------
  const before = await raw(M);
  const nr = note('REFUND', Object.assign({}, t60, { revocationDate: Date.now(), revocationReason: 0, signedDate: Date.now() }));
  eq([(await notify(nr)).status, before - await raw(M)], [200, 3600], '通知 REFUND：扣回 60 分钟');
  await notify(nr);
  await notify(note('REFUND', Object.assign({}, t60, { revocationDate: Date.now() })));
  eq(before - await raw(M), 3600, '同一条通知再来、同一笔的另一条退款通知：不再扣');
  eq((await A.one('SELECT state FROM bank_tx WHERE tx_id = ?1', t60.transactionId)).state, 'refunded', '那一笔记成 refunded');
  await notify(note('REFUND_REVERSED', t60));
  eq(before - await raw(M), 0, '通知 REFUND_REVERSED：再加回来');
  // 撤销以后，手机（或者迟到的通知）又拿那次旧的退款来：不再扣；真的又退了一次才扣（migrations/0003）
  const RV = await C.signup(A, { age: 'adult' }), rvx = mkPack(RV), at = Date.now(), gone = (o, w) => Object.assign({}, rvx, { revocationDate: w, revocationReason: 0, signedDate: at }, o);
  await post(RV, rvx); await notify(note('REFUND', gone({}, at)));
  const v0 = await raw(RV);
  await notify(note('REFUND_REVERSED', gone({}, at), { signedDate: at + 5000 }));
  const s1 = await post(RV, gone({}, at)), s2 = await post(RV, gone({ signedDate: at + 9000 }, at));
  await notify(note('REFUND', gone({}, at)));
  eq([v0, s1.status, s1.json.pack.state, s2.status, await raw(RV)], [0, 200, 'credited', 200, 3600], '撤销退款以后手机又交上那次旧的退款（签得早、签得晚）、退款的通知也又来一次：200 credited，分钟不再扣');
  await post(RV, gone({ signedDate: at + 20000 }, at + 20000));
  eq(await raw(RV), 0, '撤销以后又退了一次（退款时间更晚）：扣一次');
  // 撤销的通知比退款的通知先到
  const RW = await C.signup(A, { age: 'adult' }), rwx = mkPack(RW);
  await notify(note('REFUND_REVERSED', rwx, { signedDate: at + 5000 }));
  await notify(note('REFUND', Object.assign({}, rwx, { revocationDate: at })));
  eq([(await post(RW, rwx)).status, await raw(RW)], [200, 3600], '撤销的通知先到、退款的通知后到：分钟在，只加一次');
  // 余额不够扣：记成负数，聊不了；下次买先抵
  const N = await C.signup(A, { age: 'adult' });
  const dn = await dayOf(N);
  const tnn = mkPack(N);
  await post(N, tnn);
  await A.run('UPDATE talk_bank SET sec = 600 WHERE user_id = ?1', N.me.id);   // 用掉了 50 分钟
  await notify(note('REFUND', Object.assign({}, tnn, { revocationDate: Date.now() })));
  eq([await raw(N), (await bank(N))], [-3000, { leftSec: 0, leftMin: 0, owedSec: 3000 }], '用掉 50 分钟后退款：余额 -3000 秒（me 里 leftSec 0、owedSec 3000）');
  await A.run('INSERT INTO usage (user_id, day, talk_sec) VALUES (?1, ?2, 300)', N.me.id, dn);
  const tq = await talk(N);
  ok(tq.first && tq.first.code === 'quota' && tq.first.bankSec === 0, '欠着的时候：当天用完就是 quota（不会从负数里再聊）', tq.first);
  await post(N, mkPack(N, { productId: 'test.time200' }));
  eq((await bank(N)).leftMin, 150, '再买 200 分钟：先抵掉欠的 50 分钟，剩 150 分钟');
  // App 交上来的交易已经带着退款时间（Transaction.updates 来的 revoked）：照退款办
  const tr = mkPack(N);
  await post(N, tr);
  const b0 = await raw(N);
  const rr = await post(N, Object.assign({}, tr, { revocationDate: Date.now(), revocationReason: 1, signedDate: Date.now() }));
  eq([rr.status, rr.json.pack.state, b0 - await raw(N)], [200, 'revoked', 3600], 'App 交上来一笔已经退款的：200，pack.state revoked，扣回 60 分钟');
  // 还没加进余额就退款了：以后谁交上来都不加
  const Z = await C.signup(A, { age: 'adult' });
  const tz = mkPack(Z);
  await notify(note('REFUND', Object.assign({}, tz, { revocationDate: Date.now() })));
  const rz = await post(Z, tz);
  eq([rz.status, rz.json.pack.state, rz.json.pack.added, await raw(Z)], [200, 'revoked', false, 0], '先收到退款、后交上来：200 revoked，不加（App 照样 finish）');

  // ---------- 通知先到 ----------
  const W2 = await C.signup(A, { age: 'adult' });
  const tw = mkPack(W2, { productId: 'test.time200' });
  await notify(note('ONE_TIME_CHARGE', tw));
  eq(await raw(W2), 12000, '通知 ONE_TIME_CHARGE 先到：按 appAccountToken 认到账号，加 200 分钟');
  const rw = await post(W2, tw);
  eq([rw.status, rw.json.pack.added, await raw(W2)], [200, false, 12000], 'App 后交上来：200，不再加');
  const U3 = await C.signup(A, { age: 'adult' });
  const tu = mkPack(null);
  await notify(note('ONE_TIME_CHARGE', tu));
  eq((await A.one('SELECT state FROM bank_tx WHERE tx_id = ?1', tu.transactionId)).state, 'unclaimed', '通知里认不出账号（没带 appAccountToken）：先记着（unclaimed）');
  const ru = await post(U3, tu);
  eq([ru.status, ru.json.pack.added, await raw(U3)], [200, true, 3600], '第一个交上来的账号认领：加 60 分钟');
  eq((await notify(note('CONSUMPTION_REQUEST', tu))).status, 200, '通知 CONSUMPTION_REQUEST：200，不动余额');
  eq(await raw(U3), 3600, '（余额没动）');

  // ---------- 删号：余额删掉，买过的那几笔留着、去掉是谁的；换个账号再交也不加 ----------
  const D = await C.signup(A, { age: 'adult' });
  const td = mkPack(D);
  await post(D, td);
  await A.api('DELETE', '/v1/me', { token: D.token });
  const left = await A.one('SELECT user_id, app_token FROM bank_tx WHERE tx_id = ?1', td.transactionId);
  ok(!(await A.one('SELECT 1 AS x FROM talk_bank WHERE user_id = ?1', D.me.id)) && left && left.user_id === null && left.app_token === null, '删号：余额那一行删了；买过的那一笔留着，不再知道是谁的', left);
  const D2 = await C.signup(A, { age: 'adult' });
  eq([(await post(D2, td)).status, await raw(D2)], [409, 0], '删掉的账号买的那一笔换个账号再交：409，不加');
}
