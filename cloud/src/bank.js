// AI 加时包（2026-12-21 老板定：卖 AI 聊天时间）：消耗型内购，一次买、不过期。余额按秒记在 talk_bank，买过的每一笔记在 bank_tx。
// - 加：一笔交易（transactionId）只加一次。App 交上来的（POST /v1/iap/apple）、App Store 通知 ONE_TIME_CHARGE 来的，谁先到都一样
// - 扣：聊天（talk.js）当天的额度用完以后接着按秒扣（quota.js 的 talkClose / foldStale）
// - 退款（通知 REFUND）：扣回来，余额不够就是负数，下次买先抵；还没加进余额就退款的，以后谁交上来都不加
// 「同一笔只动一次余额」靠 bank_tx.mark：改这一行的那个语句写进这次请求的随机记号，余额的语句只认带着这个记号的那一行（D1 的批次是一个事务，按顺序跑）
import { randId } from './util.js';

// 余额（秒，可以是负数）
export const balanceCol = sandbox => sandbox ? 'sandbox_sec' : 'sec';
export async function bankOf(R, userId, sandbox) {
  const r = await R.env.DB.prepare('SELECT ' + balanceCol(sandbox) + ' AS sec FROM talk_bank WHERE user_id = ?1').bind(userId).first();
  return r ? +r.sec || 0 : 0;
}
// GET /v1/me 的 quota.bank：leftSec / leftMin 剩多少（不会是负的），owedSec 退款欠下的（下次买先抵）
export function bankView(sec) {
  const s = Math.round(+sec || 0);
  return { leftSec: Math.max(0, s), leftMin: Math.floor(Math.max(0, s) / 60), owedSec: Math.max(0, -s) };
}
// GET /v1/me 的 packs：卖哪几包、每包几分钟（按分钟从少到多）。价格 App 从 StoreKit 拿
export function packList(cfg) {
  return Object.keys(cfg.apple.packs).map(id => ({ productId: id, min: cfg.apple.packs[id] })).sort((a, b) => a.min - b.min || (a.productId < b.productId ? -1 : 1));
}

// 交易 → bank_tx 的一行（还没定是谁的）
export function packRow(cfg, tx) {
  return {
    tx_id: String(tx.transactionId || ''), product_id: String(tx.productId || ''), sec: (cfg.apple.packs[tx.productId] || 0) * 60, env: String(tx.environment || ''),
    app_token: tx.appAccountToken ? String(tx.appAccountToken).toLowerCase() : null, bought_at: +tx.purchaseDate || null,
  };
}
const ROW = 'SELECT * FROM bank_tx WHERE tx_id = ?1';
// 交易里的 appAccountToken 是哪个账号的（App 买的时候带的是 GET /v1/me 的 iapToken）；找不到 = null
export async function tokenOwner(R, token) {
  if (!token) return null;
  const u = await R.env.DB.prepare('SELECT id FROM users WHERE iap_token = ?1').bind(token).first();
  return u ? u.id : null;
}

// 加进 userId 的余额：这笔没记过、或者只是通知先到还没认领（unclaimed）→ 记成 credited、余额加上；
// 已经加过（不管给谁）、退过款的：什么都不动。返回 { added: 这一次真加了, row: 现在的那一行 }
export async function packCredit(R, p, userId) {
  const DB = R.env.DB, col = balanceCol(p.env === 'Sandbox'), mark = randId('m_', 9);
  await DB.batch([
    DB.prepare('INSERT INTO bank_tx (tx_id, user_id, product_id, sec, state, env, app_token, bought_at, mark, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, \'credited\', ?5, ?6, ?7, ?8, ?9, ?9) ' +
      'ON CONFLICT(tx_id) DO UPDATE SET user_id = excluded.user_id, state = \'credited\', mark = excluded.mark, updated_at = excluded.updated_at WHERE bank_tx.state = \'unclaimed\'')
      .bind(p.tx_id, userId, p.product_id, p.sec, p.env, p.app_token, p.bought_at, mark, R.now),
    DB.prepare('INSERT INTO talk_bank (user_id, ' + col + ', updated_at) SELECT ?1, sec, ?3 FROM bank_tx WHERE tx_id = ?2 AND mark = ?4 AND state = \'credited\' ' +
      'ON CONFLICT(user_id) DO UPDATE SET ' + col + ' = talk_bank.' + col + ' + excluded.' + col + ', updated_at = excluded.updated_at')
      .bind(userId, p.tx_id, R.now, mark),
  ]);
  const row = await DB.prepare(ROW).bind(p.tx_id).first();
  return { added: !!row && row.mark === mark && row.state === 'credited', row };
}
// 通知先到、找不到账号：先记成 unclaimed（谁也没加），第一个交上这笔交易的账号认领
export function packUnclaimed(R, p) {
  return R.env.DB.prepare('INSERT INTO bank_tx (tx_id, user_id, product_id, sec, state, env, app_token, bought_at, created_at, updated_at) VALUES (?1, NULL, ?2, ?3, \'unclaimed\', ?4, ?5, ?6, ?7, ?7) ON CONFLICT(tx_id) DO NOTHING')
    .bind(p.tx_id, p.product_id, p.sec, p.env, p.app_token, p.bought_at, R.now).run();
}
// 退款 / 撤销：加过的扣回来（余额不够扣就是负数）；还没加的记成 void（以后谁交上来都不加）。返回现在的那一行。
// 退款时间不晚于「撤销退款」的（reversed_at）：是已经撤销掉的那一次，手机或者迟到的通知又拿来了，什么都不动
export async function packRefund(R, p, userId, at) {
  const DB = R.env.DB, col = balanceCol(p.env === 'Sandbox'), mark = randId('m_', 9), when = +at || R.now;
  await DB.batch([
    DB.prepare('INSERT INTO bank_tx (tx_id, user_id, product_id, sec, state, env, app_token, bought_at, refunded_at, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, \'void\', ?5, ?6, ?7, ?8, ?9, ?9) ON CONFLICT(tx_id) DO NOTHING')
      .bind(p.tx_id, userId || null, p.product_id, p.sec, p.env, p.app_token, p.bought_at, when, R.now),
    DB.prepare('UPDATE bank_tx SET state = \'void\', refunded_at = ?2, updated_at = ?3 WHERE tx_id = ?1 AND state = \'unclaimed\' AND COALESCE(reversed_at, 0) < ?2').bind(p.tx_id, when, R.now),
    DB.prepare('UPDATE bank_tx SET state = \'refunded\', refunded_at = ?2, mark = ?3, updated_at = ?4 WHERE tx_id = ?1 AND state = \'credited\' AND COALESCE(reversed_at, 0) < ?2').bind(p.tx_id, when, mark, R.now),
    DB.prepare("UPDATE bank_tx SET refunded_at = ?2 WHERE tx_id = ?1 AND state IN ('void','refunded') AND refunded_at < ?2").bind(p.tx_id, when),
    DB.prepare('UPDATE talk_bank SET ' + col + ' = ' + col + ' - (SELECT sec FROM bank_tx WHERE tx_id = ?1 AND mark = ?2), updated_at = ?3 WHERE user_id = (SELECT user_id FROM bank_tx WHERE tx_id = ?1 AND mark = ?2)')
      .bind(p.tx_id, mark, R.now),
  ]);
  return DB.prepare(ROW).bind(p.tx_id).first();
}
// 撤销退款（通知 REFUND_REVERSED）：扣回过的再加上；还没加过就退了的（void）回到 unclaimed，等认领（通知里认得出账号就当场加给他）。
// at = 撤销的时间：记下来，那一次退款以后再来也不算（packRefund）
export async function packUnrefund(R, p, at) {
  const DB = R.env.DB, col = balanceCol(p.env === 'Sandbox'), mark = randId('m_', 9);
  await DB.batch([
    DB.prepare('UPDATE bank_tx SET reversed_at = MAX(COALESCE(reversed_at, 0), ?2) WHERE tx_id = ?1').bind(p.tx_id, +at || R.now),
    DB.prepare('UPDATE bank_tx SET state = \'unclaimed\', refunded_at = NULL, updated_at = ?2 WHERE tx_id = ?1 AND refunded_at < reversed_at AND state = \'void\'').bind(p.tx_id, R.now),
    DB.prepare('UPDATE bank_tx SET state = \'credited\', refunded_at = NULL, mark = ?2, updated_at = ?3 WHERE tx_id = ?1 AND refunded_at < reversed_at AND state = \'refunded\' AND user_id IS NOT NULL').bind(p.tx_id, mark, R.now),
    DB.prepare('INSERT INTO talk_bank (user_id, ' + col + ', updated_at) SELECT user_id, sec, ?3 FROM bank_tx WHERE tx_id = ?1 AND mark = ?2 AND state = \'credited\' ' +
      'ON CONFLICT(user_id) DO UPDATE SET ' + col + ' = talk_bank.' + col + ' + excluded.' + col + ', updated_at = excluded.updated_at').bind(p.tx_id, mark, R.now),
  ]);
}
// 返回给 App 的那一笔：{ transactionId, productId, min, state: credited / revoked, added }
export const packView = (row, added) => ({
  transactionId: row ? row.tx_id : null, productId: row ? row.product_id : null, min: row ? Math.round(row.sec / 60) : 0,
  state: row && row.state === 'credited' ? 'credited' : 'revoked', added: !!added,
});
