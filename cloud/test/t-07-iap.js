// 订阅（App Store 内购）：验签（证书链、签名、bundleId、产品、环境）、按 originalTransactionId 只存一行、
// 免费 / 月付 / 年付的额度、过期、属于别的账号；服务器通知：退款、宽限期、到期、去重、没人认领的按 appAccountToken 找主人
import crypto from 'node:crypto';
import { ok, eq } from './lib.js';
import { signJws } from './pki.js';

const DAY = 86400000;
export default async function (C) {
  const { A, P } = C;
  const now = Date.now();
  const mkTx = (U, o) => Object.assign({
    transactionId: 'tx' + crypto.randomBytes(6).toString('hex'), originalTransactionId: 'otid' + crypto.randomBytes(6).toString('hex'),
    bundleId: 'com.example.echoisland', productId: 'test.premium.monthly', purchaseDate: now - DAY, originalPurchaseDate: now - DAY,
    expiresDate: now + 29 * DAY, type: 'Auto-Renewable Subscription', inAppOwnershipType: 'PURCHASED', signedDate: now,
    environment: 'Production', appAccountToken: U ? U.me.iapToken : undefined, transactionReason: 'PURCHASE', storefront: 'AUS',
  }, o);
  const post = (U, jws) => A.api('POST', '/v1/iap/apple', { token: U.token, body: { signedTransaction: jws } });
  const me = async U => (await A.api('GET', '/v1/me', { token: U.token })).json;

  // ---------- 月付：正常买 ----------
  const M = await C.signup(A, { age: 'adult' });
  const t1 = mkTx(M);
  const r1 = await post(M, signJws(t1, P.good));
  ok(r1.status === 200 && r1.json.subscription.state === 'active' && r1.json.subscription.plan === 'monthly' && r1.json.me.plan === 'monthly', '月付：验签通过，active，档位 monthly', r1.json);
  eq([r1.json.me.quota.talk.limitSec, r1.json.me.quota.asr.limit, r1.json.me.quota.aux.limit], [900, 1500, 1500], '月付的额度：每天 15 分钟（2026-12-21 起）、1500、1500');
  eq(r1.json.subscription.expiresAt, new Date(t1.expiresDate).toISOString(), '到期时间照交易里的 expiresDate');
  const r1b = await post(M, signJws(Object.assign({}, t1, { signedDate: now + 1000 }), P.good));
  const rows = await A.all('SELECT * FROM entitlements WHERE otid = ?1', t1.originalTransactionId);
  ok(r1b.status === 200 && rows.length === 1 && rows[0].user_id === M.me.id, '同一个 originalTransactionId 再送一次：还是一行（幂等）', rows.length);
  // 续订（新的 transactionId，同一个 originalTransactionId）
  const renew = Object.assign({}, t1, { transactionId: 'tx-renew', expiresDate: now + 59 * DAY, signedDate: now + 2000 });
  await post(M, signJws(renew, P.good));
  eq((await me(M)).subscription.expiresAt, new Date(renew.expiresDate).toISOString(), '续订：到期时间往后推，还是一行');
  const stale = Object.assign({}, t1, { expiresDate: now + 5 * DAY, signedDate: now - 5000 });
  await post(M, signJws(stale, P.good));
  eq((await me(M)).subscription.expiresAt, new Date(renew.expiresDate).toISOString(), '更旧的签名数据不覆盖新的');

  // ---------- 年付 ----------
  const Y = await C.signup(A, { age: 'adult' });
  const ry = await post(Y, signJws(mkTx(Y, { productId: 'test.premium.yearly', expiresDate: now + 300 * DAY }), P.good));
  eq([ry.json.me.plan, ry.json.me.quota.talk.limitSec], ['yearly', 1200], '年付：每天 20 分钟');
  const F0 = await C.signup(A, { age: 'adult' });
  eq([(await me(F0)).plan, (await me(F0)).quota.talk.limitSec], ['free', 300], '免费：每天 5 分钟');
  // ---------- 测试账号（TESTERS）：档位 tester，额度很高；买了月付也还是 tester ----------
  const TS = await C.signup(A, { age: 'adult', email: 'tester-a@example.test' });
  const mt = await me(TS);
  eq([mt.plan, mt.quota.talk.limitSec, mt.quota.asr.limit, mt.quota.aux.limit], ['tester', 86400, 1000000, 1000000], '测试账号（TESTERS 里的邮箱，大小写不一样）：档位 tester，每天聊 1440 分钟（一整天）、识别 100 万、别的 100 万');
  const rt = await post(TS, signJws(mkTx(TS), P.good));
  ok(rt.status === 200 && rt.json.subscription.plan === 'monthly' && rt.json.me.plan === 'tester' && rt.json.me.quota.talk.limitSec === 86400, '测试账号买了月付：订阅照样记着，档位还是 tester', rt.json.me.plan);
  const take3 = [];
  for (let i = 0; i < 3; i++) take3.push((await A.api('POST', '/v1/tts', { token: TS.token, body: { text: 'Hi there number ' + (i + 1), g: 'f' } })).status);
  ok(take3.every(s => s === 200) && (await me(TS)).quota.aux.used === 3 && (await me(TS)).quota.aux.left === 999997, '测试账号照样记用量（别的 AI 调用用了 3 次，还剩 999997）', take3);
  eq((await me(F0)).plan, 'free', '别的账号不受影响（TESTERS 里写了一个不存在的 id 也不会误认）');
  // 聊天 ready 里的 leftSec 跟着档位
  const NPCS = (await import('../../talk-npcs.js')).default;
  const c = await A.ws('/v1/talk?npc=' + NPCS.list[0].id, { first: Y.token });
  const rd = await c.next(m => m.type === 'ready');
  eq([rd && rd.leftSec, rd && rd.sessionSec], [1200, 600], '年付的聊天：今天还剩 1200 秒，每段最长 600 秒');
  c.send({ type: 'end' }); await c.done;

  // ---------- 不收的交易 ----------
  const X = await C.signup(A, { age: 'adult' });
  const cases = [
    ['bundleId 不是我们的', signJws(mkTx(X, { bundleId: 'com.other.app' }), P.good), 'bundle'],
    ['产品 id 不在配置里', signJws(mkTx(X, { productId: 'test.gems.100' }), P.good), 'product'],
    ['不认的环境（Xcode）', signJws(mkTx(X, { environment: 'Xcode' }), P.good), 'environment'],
    ['不认识的根证书', signJws(mkTx(X), P.evil), 'chain'],
    ['叶子不是中间证书签的', signJws(mkTx(X), P.good, { certs: [P.broken.leaf, P.good.inter, P.good.root], key: P.broken.leafKey }), 'chain'],
    ['叶子证书已经过期（同一个中间证书签的）', signJws(mkTx(X), P.good, { certs: [P.expiredLeaf.der, P.good.inter, P.good.root], key: P.expiredLeaf.key }), 'chain'],
    ['签名对不上（别的钥匙签的）', signJws(mkTx(X), P.good, { key: P.evil.leafKey }), 'signature'],
    ['乱写的', 'abc.def', 'format'],
  ];
  for (const [what, jws, reason] of cases) {
    const r = await post(X, jws);
    ok(r.status === 400 && r.json.error === 'bad_request' && r.json.field === 'signedTransaction' && r.json.reason === reason, '不收：' + what + ' → 400 reason ' + reason, r.json);
  }
  const tampered = signJws(mkTx(X), P.good).split('.');
  tampered[1] = Buffer.from(JSON.stringify(mkTx(X, { productId: 'test.premium.yearly', expiresDate: now + 999 * DAY }))).toString('base64url');
  eq((await post(X, tampered.join('.'))).json.reason, 'signature', '不收：内容被改过（签名还是原来的）');
  eq((await me(X)).plan, 'free', '这些都没让账号变成会员');
  // 过期的交易：收下，但不是会员
  const rx = await post(X, signJws(mkTx(X, { purchaseDate: now - 40 * DAY, expiresDate: now - 10 * DAY }), P.good));
  ok(rx.status === 200 && rx.json.subscription.state === 'expired' && rx.json.me.plan === 'free', '已经过期的交易：200，state expired，免费档', rx.json.subscription);
  // 别人的订阅
  const r409 = await post(X, signJws(Object.assign({}, t1, { appAccountToken: M.me.iapToken, signedDate: now + 3000 }), P.good));
  eq([r409.status, r409.json.reason], [409, 'iap_owned'], '拿别人账号的订阅来认领：409 iap_owned');

  // ---------- 服务器通知 V2 ----------
  const note = (type, tx, o) => signJws(Object.assign({
    notificationType: type, notificationUUID: crypto.randomUUID(), version: '2.0', signedDate: Date.now(),
    data: { appAppleId: 1, bundleId: 'com.example.echoisland', bundleVersion: '1', environment: tx.environment || 'Production', signedTransactionInfo: signJws(tx, P.good), signedRenewalInfo: o && o.ri ? signJws(o.ri, P.good) : undefined, status: o && o.status },
  }, o && o.extra), P.good);
  const notify = jws => A.api('POST', '/v1/iap/apple/notifications', { body: { signedPayload: jws } });
  // 宽限期：续费失败，但还在宽限期里 → 照样是会员
  const G = await C.signup(A, { age: 'adult' });
  const tg = mkTx(G, { expiresDate: now - 1000 });
  await post(G, signJws(tg, P.good));
  eq((await me(G)).plan, 'free', '到期了：免费');
  const ng = await notify(note('DID_FAIL_TO_RENEW', tg, { extra: { subtype: 'GRACE_PERIOD' }, status: 4, ri: { originalTransactionId: tg.originalTransactionId, productId: tg.productId, gracePeriodExpiresDate: now + 6 * DAY, signedDate: now, environment: 'Production' } }));
  const mg = await me(G);
  ok(ng.status === 200 && mg.subscription.state === 'grace' && mg.plan === 'monthly' && mg.subscription.graceUntil, '通知：续费失败但在宽限期 → state grace，照样是月付', mg.subscription);
  await post(G, signJws(Object.assign({}, tg, { signedDate: Date.now() + 5000 }), P.good));
  eq((await me(G)).subscription.state, 'grace', 'App 再送一次同一笔（还没续上）：宽限期不丢');
  await notify(note('GRACE_PERIOD_EXPIRED', tg, { extra: { signedDate: Date.now() + 10000 } }));
  eq([(await me(G)).subscription.state, (await me(G)).plan], ['expired', 'free'], '通知：宽限期结束 → expired');
  // 退款：月付那位
  const refundTx = Object.assign({}, renew, { revocationDate: Date.now(), revocationReason: 0, signedDate: Date.now() + 20000 });
  const nr = note('REFUND', refundTx, { extra: { signedDate: Date.now() + 20000 } });
  const r = await notify(nr);
  const mr = await me(M);
  ok(r.status === 200 && mr.subscription.state === 'revoked' && mr.plan === 'free' && mr.quota.talk.limitSec === 300, '通知：退款 → revoked，回到免费档', mr.subscription);
  const dup = await notify(nr);
  eq(dup.status, 200, '同一条通知再来一次：200（去重）');
  eq((await A.one('SELECT COUNT(*) AS n FROM iap_notes')).n >= 3, true, '处理过的通知记了 uuid');
  // 退款后又撤销退款
  await notify(note('REFUND_REVERSED', Object.assign({}, renew, { signedDate: Date.now() + 30000 }), { extra: { signedDate: Date.now() + 30000 } }));
  eq((await me(M)).plan, 'monthly', '通知：撤销退款 → 又是会员');
  // 苹果的通知没来，App 自己补查到退款交上来（ios/App/Sources/Store.swift 的 sweep）：照样收；重复交没关系；别的账号交不动它
  const S = await C.signup(A, { age: 'adult' }), S2 = await C.signup(A, { age: 'adult' });
  const ts = mkTx(S), back = Object.assign({}, ts, { revocationDate: now - 60 * DAY, revocationReason: 0, signedDate: now + 1000 });
  await post(S, signJws(ts, P.good));
  const sb = await post(S2, signJws(back, P.good));
  eq([sb.status, sb.json.reason, (await me(S)).plan, (await me(S2)).subscription.state], [409, 'iap_owned', 'monthly', 'none'], 'App 补交的退款，交的人不是主人：409，两个账号都不动');
  const sa = await post(S, signJws(back, P.good)), sa2 = await post(S, signJws(Object.assign({}, back, { signedDate: now + 2000 }), P.good));
  eq([sa.status, sa.json.subscription.state, sa.json.me.plan, sa2.status, sa2.json.subscription.state], [200, 'revoked', 'free', 200, 'revoked'], 'App 补交的退款（很久以前退的也一样）：200，回到免费版；再交一次还是 200');

  // ---------- 退款分得清先后（migrations/0003）----------
  // 两期：十月（已经过期）、十一月（还在用），同一个 originalTransactionId
  const two = U => { const a = mkTx(U, { purchaseDate: now - 40 * DAY, expiresDate: now - 10 * DAY, signedDate: now - 40 * DAY });
    return [a, Object.assign({}, a, { transactionId: a.transactionId + 'b', purchaseDate: now - 10 * DAY, expiresDate: now + 20 * DAY, signedDate: now - 10 * DAY, transactionReason: 'RENEWAL' })]; };
  const refund = (tx, at) => Object.assign({}, tx, { revocationDate: at, revocationReason: 0, signedDate: at + 1000 });
  const say = (type, tx, at, o) => notify(note(type, tx, Object.assign({ extra: { signedDate: at } }, o)));
  const look = async U => { const s = (await me(U)); return [s.plan, s.subscription.state, s.subscription.expiresAt]; };
  const O = await C.signup(A, { age: 'adult' }), [oct, nov] = two(O), fine = ['monthly', 'active', new Date(nov.expiresDate).toISOString()];
  await post(O, signJws(oct, P.good)); await post(O, signJws(nov, P.good));
  const o1 = await post(O, signJws(refund(oct, now - 3000), P.good));
  eq([o1.status, o1.json.me.plan, await look(O)], [200, 'monthly', fine], 'App 交上来：退的是上一期，这一期还在用 → 200，会员照旧、到期时间不变');
  await say('REFUND', refund(oct, now - 2000), now, { status: 1 });
  eq(await look(O), fine, '通知 REFUND 退的是上一期：会员照旧');
  await say('REFUND_REVERSED', Object.assign({}, oct, { signedDate: now + 1000 }), now + 1000, { status: 1 });
  eq(await look(O), fine, '上一期的退款又撤销了：也不动这一期（以前会按过期的那期写成 expired）');
  await post(O, signJws(Object.assign({}, oct, { signedDate: now + 2000 }), P.good));
  eq(await look(O), fine, '过期的上一期重新签了再交一次：不动这一期');
  await say('REFUND', refund(nov, now + 3000), now + 4000, { status: 5 });
  eq((await look(O)).slice(0, 2), ['free', 'revoked'], '退的就是这一期：照样收回');
  // 十一月没交到服务器，先来的是十月的退款；十一月后来才交，签得更早也要收
  const O2 = await C.signup(A, { age: 'adult' }), [oct2, nov2] = two(O2);
  await post(O2, signJws(oct2, P.good)); await say('REFUND', refund(oct2, now - 1000), now, { status: 1 });
  eq((await look(O2))[1], 'revoked', '服务器只知道上一期、它退款了：revoked');
  await post(O2, signJws(nov2, P.good));
  eq((await look(O2)).slice(0, 2), ['monthly', 'active'], '新的一期后来才交（签得比退款早）：照样是会员');
  // 0003 以前存的行没有 bought_at：比到期时间
  const O3 = await C.signup(A, { age: 'adult' }), [oct3, nov3] = two(O3);
  await post(O3, signJws(nov3, P.good)); await A.run('UPDATE entitlements SET bought_at = NULL WHERE otid = ?1', nov3.originalTransactionId);
  await post(O3, signJws(refund(oct3, now - 1000), P.good));
  eq((await look(O3)).slice(0, 2), ['monthly', 'active'], '老的行（没记是哪一期）：退上一期也不动会员');
  await post(O3, signJws(refund(nov3, now), P.good));
  eq((await look(O3)).slice(0, 2), ['free', 'revoked'], '老的行：退这一期照样收回');
  // 升级的那一笔（年度）退掉了、原来的月度还没到期：月度再交上来算数；反过来月度有效时，早就退掉的年度（到期更晚）不算
  const O4 = await C.signup(A, { age: 'adult' }), mo = mkTx(O4, { purchaseDate: now - 5 * DAY, expiresDate: now + 25 * DAY, signedDate: now - 5 * DAY });
  const yr = Object.assign({}, mo, { transactionId: mo.transactionId + 'y', productId: 'test.premium.yearly', purchaseDate: now - 4 * DAY, expiresDate: now + 361 * DAY, signedDate: now - 4 * DAY });
  await post(O4, signJws(mo, P.good)); await post(O4, signJws(yr, P.good)); await post(O4, signJws(refund(yr, now - 2 * DAY), P.good));
  const o4 = (await look(O4))[0];
  await post(O4, signJws(Object.assign({}, mo, { signedDate: now }), P.good));
  eq([o4, (await look(O4))[0]], ['free', 'monthly'], '升级退掉了：先是免费版，原来的月度还有效就恢复成月度');
  const mo2 = Object.assign({}, mo, { transactionId: mo.transactionId + 'z', purchaseDate: now - DAY, expiresDate: now + 29 * DAY, signedDate: now + 1000 });
  await post(O4, signJws(mo2, P.good)); await post(O4, signJws(Object.assign(refund(yr, now - 2 * DAY), { signedDate: now + 5000 }), P.good));
  eq((await look(O4))[0], 'monthly', '以前退掉的年度又来一次（它的到期时间更晚）：现在的月度不动');
  // 撤销退款以后，手机又拿旧的退款来交
  const V = await C.signup(A, { age: 'adult' }), tv = mkTx(V), at = now + 1000;
  await post(V, signJws(tv, P.good)); await say('REFUND', refund(tv, at), at + 1000, { status: 5 });
  await say('REFUND_REVERSED', refund(tv, at), at + 5000, { status: 1 });
  eq((await look(V)).slice(0, 2), ['monthly', 'active'], '撤销退款：交易里还留着退款时间也恢复');
  const v1 = await post(V, signJws(refund(tv, at), P.good)), v2 = await post(V, signJws(Object.assign(refund(tv, at), { signedDate: at + 9000 }), P.good));
  eq([v1.status, v2.status, (await look(V)).slice(0, 2)], [200, 200, ['monthly', 'active']], '手机后来才交上那次旧的退款（签得早、签得晚都试）：200，会员照旧');
  await post(V, signJws(refund(tv, at + 20000), P.good));
  eq((await look(V)).slice(0, 2), ['free', 'revoked'], '撤销以后又退了一次（退款时间更晚）：照样收回');
  // 撤销的通知迟到：手机交的退款签得比它晚
  const V2 = await C.signup(A, { age: 'adult' }), tw = mkTx(V2);
  await post(V2, signJws(Object.assign(refund(tw, at), { signedDate: at + 60000 }), P.good));
  const vb = (await look(V2))[1];
  await say('REFUND_REVERSED', tw, at + 5000, { status: 1 });
  eq([vb, (await look(V2)).slice(0, 2)], ['revoked', ['monthly', 'active']], '手机交的退款签得比撤销的通知晚：通知来了照样恢复');

  // App 还没送交易、通知先到：按 appAccountToken 找到主人
  const N = await C.signup(A, { age: 'adult' });
  const tn = mkTx(N, { productId: 'test.premium.yearly', expiresDate: now + 360 * DAY });
  await notify(note('SUBSCRIBED', tn, { extra: { subtype: 'INITIAL_BUY' } }));
  eq((await me(N)).plan, 'yearly', '通知先到：按交易里的 appAccountToken（= me.iapToken）认到账号上');
  // 坏的通知
  eq((await notify(signJws({ notificationType: 'TEST' }, P.evil))).status, 400, '通知的签名不是 Apple 链：400');
  eq((await notify(note('TEST', mkTx(null)))).status, 200, 'TEST 通知：200');
  const wrongBundle = note('DID_RENEW', mkTx(N), {});
  const wb = JSON.parse(Buffer.from(wrongBundle.split('.')[1], 'base64url'));
  wb.data.bundleId = 'com.other.app';
  eq((await notify(signJws(wb, P.good))).json.reason, 'bundle', '通知的 bundleId 不对：400');
}

