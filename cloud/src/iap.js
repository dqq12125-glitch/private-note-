// 订阅：App Store 内购（StoreKit 2）。App 把签名过的交易（JWS）送来，这里验证后记下「谁有什么订阅、到什么时候」；
// App Store 服务器通知 V2 负责后来的变化（续订、到期、宽限期、退款、撤销）。一个 originalTransactionId 一行，重复送来只是更新。API.md §7
// AI 加时包（APPLE_PACKS，消耗型，2026-12-21）走同一个接口和同一个通知地址：一笔交易（transactionId）只加一次余额，退款扣回（bank.js）
import { HttpError, bad, json, unb64, readJson } from './util.js';
import { verifyAppleSigned, JwsError } from './jws.js';
import { subView, planOf } from './quota.js';
import { meView } from './me.js';
import { pauseByTx, pausedError } from './pause.js';
import { packRow, packCredit, packRefund, packUnrefund, packUnclaimed, packView, tokenOwner } from './bank.js';

const trust = cfg => ({ rootSha256: cfg.apple.rootSha256, rootDer: cfg.apple.rootDerB64 ? unb64(cfg.apple.rootDerB64) : null });
const reject = (reason, msg) => bad('signedTransaction', msg || ('Transaction rejected: ' + reason), { reason });

async function verify(R, jws, field) {
  if (typeof jws !== 'string' || jws.length > 30000) throw bad(field, 'Missing signed data', { reason: 'format' });
  try { return await verifyAppleSigned(jws, trust(R.cfg), R.now); }
  catch (e) { if (e instanceof JwsError) throw bad(field, 'Signed data rejected: ' + e.message, { reason: e.reason }); throw e; }
}
// 交易 → 这一行该存的内容（还没合并老数据）
function rowOf(R, tx, signedAt) {
  const plan = R.cfg.apple.products[tx.productId];
  const expires = +tx.expiresDate || null, revoked = +tx.revocationDate || null;
  return {
    tx_id: String(tx.transactionId || ''), otid: String(tx.originalTransactionId || tx.transactionId || ''), product_id: String(tx.productId || ''), plan,
    state: revoked ? 'revoked' : tx.isUpgraded ? 'expired' : expires && expires > R.now ? 'active' : 'expired',
    expires_at: expires, grace_until: null, revoked_at: revoked, env: String(tx.environment || ''),
    app_token: tx.appAccountToken ? String(tx.appAccountToken).toLowerCase() : null, signed_at: +signedAt || +tx.signedDate || R.now,
    bought_at: +tx.purchaseDate || null, reversed_at: null,
  };
}
// 产品 id 是哪一类：sub 订阅（APPLE_PRODUCTS）/ pack AI 加时包（APPLE_PACKS）/ '' 不认识。两边都写了的按订阅算
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const kindOf = (cfg, id) => (has(cfg.apple.products, id) ? 'sub' : has(cfg.apple.packs, id) ? 'pack' : '');
// 验过签的交易能不能收：返回 sub / pack
function checkTx(R, tx) {
  if (tx.bundleId !== R.cfg.apple.bundleId) throw reject('bundle', 'Wrong bundle id');
  const k = kindOf(R.cfg, tx.productId);
  if (!k) throw reject('product', 'Unknown product id');
  if (k === 'pack' && tx.type !== 'Consumable') throw reject('product', 'Time packs must be consumable purchases');
  if (!R.cfg.apple.environments.includes(tx.environment)) throw reject('environment', 'Environment not accepted');
  if (!tx.originalTransactionId || (k === 'pack' && !tx.transactionId)) throw reject('format', 'No transaction id');
  return k;
}
// 库里那一行让不让这一次的盖掉（写在 SQL 里：两个请求同时来也不会错）。一个订阅只有一行，记的是最新的那一期：
// - 新的一期：一定盖（哪怕签得比库里早——老的一期后来才退款，它的签名反而更晚）
// - 老的一期（退款、撤销退款、过期都一样）：不动，免得退了十月的把十一月的会员也收掉。
//   只有它自己还有效、库里那份已经不算会员了才收（比如升级的那一笔退掉了，原来的还没到期）
// - 同一期：签得更早的不盖；退款已经撤销过的，再拿那次退款来也不盖
// 哪一期看 purchaseDate（bought_at）；老的行没记，就看到期时间
const NEWER = 'COALESCE(excluded.bought_at > entitlements.bought_at, excluded.expires_at > entitlements.expires_at, 0)';
const OLDER = 'COALESCE(excluded.bought_at < entitlements.bought_at, excluded.expires_at < entitlements.expires_at, 0)';
const PAID = "(entitlements.state IN ('active', 'grace') AND MAX(COALESCE(entitlements.expires_at, 0), COALESCE(entitlements.grace_until, 0)) > ?12)";
const SAME = 'COALESCE(excluded.bought_at = entitlements.bought_at, excluded.expires_at = entitlements.expires_at, 0)';
const TAKE = `${NEWER} OR ((excluded.signed_at >= entitlements.signed_at OR (${SAME} AND (excluded.state = 'revoked' OR excluded.grace_at > COALESCE(entitlements.grace_at, 0)))) AND (NOT ${OLDER} OR (excluded.state = 'active' AND NOT ${PAID})) ` +
  "AND NOT (" + SAME + " AND entitlements.state = 'revoked' AND excluded.state <> 'revoked') " +
  "AND NOT (excluded.state = 'revoked' AND COALESCE(excluded.revoked_at <= entitlements.reversed_at, 0)))";
// 存一行：让不让盖看上面；宽限期在新的到期时间出现之前保留着
async function store(R, row, userId, keepGrace, marked) {
  const DB = R.env.DB;
  const old = await DB.prepare('SELECT * FROM entitlements WHERE otid = ?1').bind(row.otid).first();
  // 每笔交易独立留退款时间，换账号、换期、重送旧签名都不能绕过。
  if (row.tx_id) {
    if (row.revoked_at || row.reversed_at) await DB.prepare('INSERT INTO sub_refunds(tx_id, refunded_at, reversed_at) VALUES(?1, ?2, ?3) ON CONFLICT(tx_id) DO UPDATE SET refunded_at = MAX(refunded_at, excluded.refunded_at), reversed_at = MAX(reversed_at, excluded.reversed_at)')
      .bind(row.tx_id, row.revoked_at || 0, row.reversed_at || 0).run();
    const refund = await DB.prepare('SELECT * FROM sub_refunds WHERE tx_id = ?1').bind(row.tx_id).first();
    if (refund && refund.refunded_at && refund.refunded_at >= refund.reversed_at) {
      row.state = 'revoked'; row.revoked_at = refund.refunded_at; row.grace_until = null;
    } else if (refund && row.state === 'revoked') return;
  }
  const same = old && (old.bought_at && row.bought_at ? old.bought_at === row.bought_at : old.expires_at === row.expires_at);
  let graceAt = row.grace_until || (!keepGrace && row.state === 'expired') ? row.signed_at : null;
  if (same && old.grace_at && (!graceAt || graceAt < old.grace_at)) {
    if (graceAt) return;
    graceAt = old.grace_at;
  }
  if (old && keepGrace) {
    if (old.grace_until && !(row.expires_at > (old.expires_at || 0)) && row.state === 'expired' && old.state === 'grace') { row.state = 'grace'; row.grace_until = old.grace_until; }
    if (row.grace_until == null && row.state !== 'revoked' && !(row.expires_at > (old.expires_at || 0))) row.grace_until = old.grace_until;
  }
  await DB.prepare('INSERT INTO entitlements (otid, user_id, product_id, plan, state, expires_at, grace_until, revoked_at, env, app_token, signed_at, updated_at, bought_at, reversed_at, grace_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15) ' +
    'ON CONFLICT(otid) DO UPDATE SET user_id = COALESCE(excluded.user_id, entitlements.user_id), product_id = excluded.product_id, plan = excluded.plan, state = excluded.state, expires_at = excluded.expires_at, ' +
    'grace_at = excluded.grace_at, grace_until = excluded.grace_until, revoked_at = excluded.revoked_at, env = excluded.env, app_token = COALESCE(excluded.app_token, entitlements.app_token), signed_at = CASE WHEN ' + SAME + ' THEN MAX(entitlements.signed_at, excluded.signed_at) ELSE excluded.signed_at END, updated_at = excluded.updated_at, bought_at = excluded.bought_at, ' +
    'reversed_at = CASE WHEN excluded.bought_at IS entitlements.bought_at THEN COALESCE(excluded.reversed_at, entitlements.reversed_at) ELSE excluded.reversed_at END ' +
    'WHERE ' + TAKE)
    .bind(row.otid, userId || null, row.product_id, row.plan, row.state, row.expires_at, row.grace_until, row.revoked_at, row.env, row.app_token, row.signed_at, R.now, row.bought_at, row.reversed_at, graceAt).run();
  // 归属和状态分开：通知签得早也能纠正记错的人。
  if (userId) await DB.prepare('UPDATE entitlements SET user_id = ?2 WHERE otid = ?1 AND (user_id IS NULL OR ?3)').bind(row.otid, userId, marked ? 1 : 0).run();
  return old;
}

// 撤销退款（通知 REFUND_REVERSED）：库里还是这一期、而且是在这之前退的 → 恢复，并记下撤销的时间。
// 不看 signed_at：手机后来又交过一次退款的话库里那份签得更晚，光靠 store 就恢复不了
function unrevoke(R, row) {
  return R.env.DB.prepare("UPDATE entitlements SET reversed_at = MAX(COALESCE(reversed_at, 0), ?2), updated_at = ?3, " +
    "state = CASE WHEN state = 'revoked' AND COALESCE(revoked_at, 0) < ?2 THEN ?4 ELSE state END, " +
    "revoked_at = CASE WHEN COALESCE(revoked_at, 0) < ?2 THEN NULL ELSE revoked_at END WHERE otid = ?1 AND COALESCE(bought_at = ?5, expires_at = ?6, 0)")
    .bind(row.otid, row.reversed_at, R.now, row.state, row.bought_at, row.expires_at).run();
}

// POST /v1/iap/apple
export async function iapApple(R, U) {
  const body = R.j = await readJson(R.req, R.cfg.limits.jsonBytes);
  if (!R.cfg.apple.bundleId) throw new HttpError(503, 'unavailable', 'In-app purchase is not configured', { what: 'apple' });
  const tx = await verify(R, body.signedTransaction, 'signedTransaction');
  const kind = checkTx(R, tx);
  if (tx.environment === 'Sandbox' && !U.sandbox && !U.review) throw reject('environment');
  if (kind === 'pack') return packApple(R, U, tx);
  const row = rowOf(R, tx);
  const marked = await tokenOwner(R, row.app_token);
  const owner = await R.env.DB.prepare('SELECT user_id FROM entitlements WHERE otid = ?1').bind(row.otid).first();
  if (!marked && owner && owner.user_id && owner.user_id !== U.id) throw new HttpError(409, 'conflict', 'This subscription belongs to another account', { reason: 'iap_owned' });
  await store(R, row, marked || U.id, true, marked);
  if (marked && marked !== U.id) throw new HttpError(409, 'conflict', 'Credited to the purchasing account', { reason: 'iap_owned', assigned: true });
  U.ents = (await R.env.DB.prepare('SELECT * FROM entitlements WHERE user_id = ?1').bind(U.id).all()).results || [];
  U.plan = planOf(R.cfg, U.ents, R.now, U).plan;
  const mine = U.ents.find(e => e.otid === row.otid);
  return json(200, { subscription: subView(mine, R.now), me: await meView(R, U) });
}

// POST /v1/iap/apple 交上来的是 AI 加时包：没加过就加进余额（同一笔只加一次）；交易里已经有退款时间的照退款办。
// 是谁的：交易里的 appAccountToken 是另一个还在的账号的 → 加给那个账号，这里回 409 iap_owned（这一笔已经记好了，App 照样 finish）；
// 已经加给了别人（或者加给的账号删掉了）的同样 409。别的（加给了这个账号、加过又退了的）200
async function packApple(R, U, tx) {
  const p = packRow(R.cfg, tx), mine = String(U.iap_token).toLowerCase();
  let row, added = false;
  if (+tx.revocationDate) row = await packRefund(R, p, U.id, +tx.revocationDate);
  else {
    let owner = U.id;
    if (p.app_token && p.app_token !== mine) owner = (await tokenOwner(R, p.app_token)) || U.id;
    const r = await packCredit(R, p, owner);
    row = r.row; added = r.added;
  }
  if (row && row.state === 'credited' && row.user_id !== U.id) throw new HttpError(409, 'conflict', 'This purchase belongs to another account', { reason: 'iap_owned', pack: true });
  return json(200, { pack: packView(row, added), me: await meView(R, U) });
}
async function notifyOwner(R, row) {
  const id = await tokenOwner(R, row.app_token);
  if (!id || row.env !== 'Sandbox') return id;
  if (R.cfg.review && await R.env.DB.prepare('SELECT 1 FROM users WHERE id = ?1 AND email = ?2').bind(id, R.cfg.review.email).first()) return id;
  if (row.otid && await R.env.DB.prepare('SELECT 1 FROM entitlements WHERE otid = ?1 AND user_id IS NOT NULL').bind(row.otid).first()) return id;
  return null;
}
// 通知里的 AI 加时包：ONE_TIME_CHARGE 买了（按 appAccountToken 认账号，认不出先记着等认领）、REFUND / REVOKE 退款扣回、
// REFUND_REVERSED 撤销退款再加上。别的（CONSUMPTION_REQUEST 这些）不动余额
async function packNotify(R, n, tx) {
  const p = packRow(R.cfg, tx), t = n.notificationType;
  // 沙盒通知没有登录凭据。新交易留待手机交单，退款和撤销仍按原流水处理。
  const owner = await notifyOwner(R, p);
  if (t === 'REFUND' || t === 'REVOKE') await packRefund(R, p, owner, +tx.revocationDate || +n.signedDate || R.now);
  else if (t === 'REFUND_REVERSED') { await packUnclaimed(R, p); await packUnrefund(R, p, +n.signedDate || R.now); if (owner) await packCredit(R, p, owner); }   // 先占一行：退款的通知迟到了，也看得到已经撤销
  else if (t === 'ONE_TIME_CHARGE') { if (owner) await packCredit(R, p, owner); else await packUnclaimed(R, p); }
}

// POST /v1/iap/apple/notifications（App Store 服务器通知 V2）
// 验过签的「App 收据」（StoreKit 的 AppTransaction）→ 苹果给「这个 Apple 账号装的这个 App」的编号（appTransactionId：同一个 Apple 账号换手机、
// 重装都不变，家里每个人各一个）。包名、环境不对的抛 400
async function appTx(R, jws, field) {
  const t = await verify(R, jws, field);
  if (t.bundleId !== R.cfg.apple.bundleId) throw bad(field, 'Wrong bundle id', { reason: 'bundle' });
  if (!R.cfg.apple.environments.includes(String(t.receiptType || t.environment || ''))) throw bad(field, 'Environment not accepted', { reason: 'environment' });
  // 商品交易也有签名和环境，不能拿来证明这次安装是沙盒。
  if (t.productId || t.transactionId || (!t.receiptType && !t.appTransactionId)) throw bad(field, 'Expected an app receipt', { reason: 'format' });
  if (field === 'appTx') R.receipt = t.receiptType || t.environment;
  return t.appTransactionId ? String(t.appTransactionId).slice(0, 64) : '';
}
// 手机登录时带来的 appTx：验不过就当没带（不挡登录），日志里只写原因
export async function appTxIn(R, review) {
  const v = R.j && R.j.appTx;
  if (!v) return '';
  let id;
  try { id = await appTx(R, v, 'appTx'); } catch (e) { console.log('appTx ignored:', (e.extra && e.extra.reason) || 'error'); return ''; }
  if (review || !id) return '';
  if (await R.env.DB.prepare('SELECT 1 FROM rescinded WHERE app_tx = ?1').bind(id).first()) throw pausedError({ paused_why: 'rescind' });
  return R.appId = id;
}
// 家长在苹果那里撤回了许可：按收据里的编号找账号，停住（30 天后删）。通知的签名在 iapNotify 里验过了，里面的收据再验一次。
// 太老的不理：处理过的通知只记 60 天，再老的认不出是不是重放
async function rescind(R, n) {
  const a = n.appData || {};
  if (+n.signedDate && +n.signedDate < R.now - 60 * 86400000) { console.log('RESCIND_CONSENT too old, ignored'); return; }
  if (!a.signedAppTransactionInfo) { console.log('RESCIND_CONSENT without app transaction'); return; }
  const tx = await appTx(R, a.signedAppTransactionInfo, 'signedPayload');
  console.log('RESCIND_CONSENT: accounts paused', tx ? await pauseByTx(R, tx) : 0);
}
export async function iapNotify(R) {
  const body = await readJson(R.req, R.cfg.limits.jsonBytes);
  const n = await verify(R, body.signedPayload, 'signedPayload');
  const DB = R.env.DB, ok = () => json(200, { ok: true });
  if (n.notificationUUID && await DB.prepare('SELECT 1 FROM iap_notes WHERE uuid = ?1').bind(String(n.notificationUUID)).first()) return ok();   // 处理过了
  const done = () => n.notificationUUID ? DB.prepare('INSERT INTO iap_notes (uuid, type, at) VALUES (?1, ?2, ?3) ON CONFLICT(uuid) DO NOTHING').bind(String(n.notificationUUID), String(n.notificationType || ''), R.now).run() : null;
  if (n.notificationType === 'RESCIND_CONSENT') { await rescind(R, n); await done(); return ok(); }   // 要在下一句前面：这种通知里没有交易
  const d = n.data || {};
  if (n.notificationType === 'TEST' || !d.signedTransactionInfo) { await done(); return ok(); }
  if (d.bundleId !== R.cfg.apple.bundleId) throw bad('signedPayload', 'Wrong bundle id', { reason: 'bundle' });
  if (!R.cfg.apple.environments.includes(d.environment)) throw bad('signedPayload', 'Environment not accepted', { reason: 'environment' });
  const tx = await verify(R, d.signedTransactionInfo, 'signedPayload');
  const ri = d.signedRenewalInfo ? await verify(R, d.signedRenewalInfo, 'signedPayload') : null;
  if (tx.bundleId !== R.cfg.apple.bundleId) throw bad('signedPayload', 'Wrong bundle id', { reason: 'bundle' });
  if (tx.environment !== d.environment) throw reject('environment');
  const kind = kindOf(R.cfg, tx.productId);
  if (kind === 'pack' && tx.type === 'Consumable' && tx.transactionId) { await packNotify(R, n, tx); await done(); return ok(); }
  if (kind !== 'sub') { console.log('iap notification for unknown product', tx.productId); await done(); return ok(); }
  const t = n.notificationType, back = t === 'REFUND_REVERSED';
  const row = rowOf(R, back ? Object.assign({}, tx, { revocationDate: null }) : tx, n.signedDate);   // 撤销退款：交易里还留着退款时间也不算
  const sub = n.subtype, graceEnd = ri && +ri.gracePeriodExpiresDate;
  let keepGrace = true;   // 明确说到期 / 退款的通知：宽限期也一起结束
  if (back) { row.reversed_at = +n.signedDate || R.now; await unrevoke(R, row); }
  else if (t === 'REFUND' || t === 'REVOKE' || d.status === 5) { row.state = 'revoked'; row.revoked_at = +tx.revocationDate || +n.signedDate || R.now; keepGrace = false; }
  else if (t === 'EXPIRED' || t === 'GRACE_PERIOD_EXPIRED') { row.state = 'expired'; keepGrace = false; }
  else if ((t === 'DID_FAIL_TO_RENEW' && sub === 'GRACE_PERIOD') || d.status === 4) {
    if (graceEnd && graceEnd > R.now) { row.state = 'grace'; row.grace_until = graceEnd; }
  }
  const userId = await notifyOwner(R, row);
  await store(R, row, userId, keepGrace, userId);
  await done();
  return ok();
}
