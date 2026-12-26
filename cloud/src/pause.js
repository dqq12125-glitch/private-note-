// 停号、到期删、恢复、删号（API.md §4「停住的账号」）。停住 = 马上退出所有登录、什么 AI 都用不了、到日子删掉。
//   store_child：在一台设备上，苹果说用的人不满 13 岁（手机发来 /v1/me/pause）。7 天后删；在苹果确认是成年人的设备上再登录一次就恢复
//   rescind：家长在苹果那里撤回了许可（App Store 的 RESCIND_CONSENT 通知）。30 天后删；登录不能恢复（弄错了写信来，人来改）
//   old：上线前清掉的旧账号（README「上线前清一次」）；gone：正在删
import { HttpError, bad, isoOrNull } from './util.js';
import { appleRevoke } from './auth.js';
import { send, pausedMail } from './email.js';

const DAY = 86400000;
export const pausedError = U => new HttpError(403, 'paused', 'This account is paused', { reason: U.paused_why || '', deleteAt: isoOrNull(U.delete_at) });

// 停一个账号。已经停着的：日子取早的，家长撤回的那种更严、不会被换掉。信在后台发（发不出去也照样停着）
async function pause(R, id, why, days) {
  const DB = R.env.DB, at = R.now + days * DAY;
  const [r] = await DB.batch([
    DB.prepare('UPDATE users SET paused_at = COALESCE(paused_at, ?2), delete_at = MIN(COALESCE(delete_at, ?3), ?3), paused_why = CASE WHEN paused_why IN (\'rescind\', \'old\') THEN paused_why ELSE ?4 END ' +
      'WHERE id = ?1 AND COALESCE(paused_why, \'\') <> \'gone\' RETURNING email, ui, tz_min, delete_at').bind(id, R.now, at, why),
    DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(id),   // 所有设备马上退出
  ]);
  const u = r.results && r.results[0];
  if (!u) return null;
  if (u.email) R.ctx.waitUntil(send(R, Object.assign({ to: u.email, tag: 'paused' }, pausedMail(why, u.ui, u.delete_at + (u.tz_min | 0) * 60000, R.cfg))).catch(e => console.log('pause mail failed', e.message)));
  return u.delete_at;
}
// POST /v1/me/pause：手机问过苹果，苹果说是孩子
export async function mePause(R, U, body) {
  if (body.why !== 'store_child') throw bad('why', 'why must be store_child');
  if (U.review) return { paused: false, deleteAt: null };   // 给审核员的演示账号不停：停了就没法审核了
  return { paused: true, deleteAt: isoOrNull(await pause(R, U.id, 'store_child', R.cfg.pause.childDays)) };
}
// 家长在苹果那里撤回了许可：这个 Apple 账号装的 App 登录过的账号都停住
export async function pauseByTx(R, tx) {
  const DB = R.env.DB;
  await DB.prepare('INSERT OR IGNORE INTO rescinded(app_tx) VALUES(?1)').bind(tx).run();
  const us = (await DB.prepare("SELECT id FROM users WHERE (app_tx = ?1 OR id IN (SELECT user_id FROM app_receipts WHERE app_tx = ?1)) AND COALESCE(email, '') <> ?2")
    .bind(tx, R.cfg.review ? R.cfg.review.email : '-').all()).results || [];
  for (const u of us) await pause(R, u.id, 'rescind', R.cfg.pause.rescindDays);
  return us.length;
}

// 登录时碰到停住的账号：苹果刚确认过是成年人、停的原因又是 store_child 的恢复；别的一律 403 paused
// 年龄是空着的、孩子的，恢复以后记成成年人（信里答应的：「账号是您的……之后照常能用」）
export async function resumeOrThrow(R, u, sure) {
  if (!u.paused_at) return u;
  const r = sure ? await R.env.DB.prepare('UPDATE users SET paused_at = NULL, paused_why = NULL, delete_at = NULL, age_group = CASE WHEN age_group = \'teen\' THEN \'teen\' ELSE \'adult\' END ' +
    'WHERE id = ?1 AND paused_why = \'store_child\' RETURNING *').bind(u.id).first() : null;
  if (!r) throw pausedError(u);
  return r;
}

// 删号：先删 D1 里的一切（马上），再撤销 Apple 授权（失败也不影响删号）。R 只用到 env、cfg、now（定时任务也调它）
export async function deleteUser(R, U, freshCode) {
  const DB = R.env.DB, id = U.id;
  const tables = ['sessions', 'usage', 'talk_live', 'consents', 'reports', 'app_receipts', 'talk_bank'];
  await DB.batch(tables.map(t => DB.prepare('DELETE FROM ' + t + ' WHERE user_id = ?1').bind(id)).concat([
    // 老订阅没有每期交易编号，用原订阅号和期次保留已退款记录。
    DB.prepare("DELETE FROM entitlements WHERE user_id = ?1 AND state <> 'revoked'").bind(id),
    DB.prepare('UPDATE entitlements SET user_id = NULL, app_token = NULL WHERE user_id = ?1').bind(id),
    // 买过的加时包：那一行留着、去掉是谁的（同一笔交易换个账号再交上来也不会再加一次）
    DB.prepare('UPDATE bank_tx SET user_id = NULL, app_token = NULL WHERE user_id = ?1').bind(id),
    U.email ? DB.prepare('DELETE FROM email_codes WHERE email = ?1').bind(U.email) : DB.prepare('SELECT 1'),
    DB.prepare('DELETE FROM users WHERE id = ?1').bind(id),
  ]));
  return appleRevoke(R, U, freshCode);
}
// 每天：到日子的账号删掉（一次最多 200 个，剩下的明天接着删）。先认领、再删：这一刻正好有人来恢复，两边只成一个
export async function purgePaused(R) {
  const DB = R.env.DB;
  const ids = (await DB.prepare('SELECT id FROM users WHERE delete_at <= ?1 ORDER BY delete_at LIMIT 200').bind(R.now).all()).results || [];
  let n = 0;
  for (const { id } of ids) {
    try {
      const u = await DB.prepare('UPDATE users SET paused_why = \'gone\' WHERE id = ?1 AND delete_at <= ?2 RETURNING *').bind(id, R.now).first();
      if (u) { await deleteUser(R, u); n++; }
    } catch (e) { console.log('purge account failed', e.message); }
  }
  return n;
}
