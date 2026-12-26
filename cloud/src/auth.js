// 登录：邮箱一次性验证码、Sign in with Apple；会话是长期有效的 bearer token（只存哈希）。API.md §1、§3
import { HttpError, bad, randId, rand, b64url, sha256hex, hmacHex, digits6, normEmail, uuid, fetchT, sameSecret } from './util.js';
import { need } from './config.js';
import { hitD1, fullD1 } from './ratelimit.js';
import { clampTz, tzUpdate, planOf } from './quota.js';
import { send, codeMail, checkEmail } from './email.js';
import { verifyIdToken, es256Jwt, seal, unseal, JwsError } from './jws.js';
import { CORE } from './shared.js';
import { signGate, sureAdult } from './region.js';
import { pausedError, resumeOrThrow } from './pause.js';
import { appTxIn } from './iap.js';
import { txMine } from './me.js';

const DAY = 86400000;
const unauth = (reason, msg) => new HttpError(401, 'auth', msg || 'Not signed in', { reason });
const uiOf = v => CORE.uiOk(String(v || ''));
// 审核员的演示账号（config.js 的 REVIEW_LOGIN）：是这个邮箱才返回 { email, code }
const reviewOf = (R, email) => (R.cfg.review && R.cfg.review.email === email ? R.cfg.review : null);

// ---------- 会话 → 用户（一次往返：会话 + 用户 + 家长同意 + 订阅） ----------
export async function authUser(R, token) {
  if (token === undefined) {
    const h = R.req.headers.get('authorization') || '';
    const m = /^Bearer\s+(\S+)$/i.exec(h); token = m ? m[1] : '';
  }
  if (!/^eis_[A-Za-z0-9_-]{43}$/.test(String(token || ''))) throw unauth('token');
  const hash = await sha256hex(token), DB = R.env.DB;
  const [a, b] = await DB.batch([
    DB.prepare('SELECT u.*, s.expires_at AS s_exp, s.kind AS s_kind, s.app_env, c.state AS c_state, c.parent_email AS c_parent, c.requested_at AS c_req, c.granted_at AS c_granted, c.expires_at AS c_exp ' +
      'FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN consents c ON c.user_id = u.id WHERE s.hash = ?1').bind(hash),
    DB.prepare('SELECT e.* FROM entitlements e JOIN sessions s ON s.user_id = e.user_id WHERE s.hash = ?1').bind(hash),
  ]);
  const U = a.results[0];
  if (!U) throw unauth('token');
  if (U.s_exp <= R.now) throw unauth('expired', 'Session expired');
  if (U.paused_at && !reviewOf(R, U.email)) throw pausedError(U);
  // 会话往后推：每天最多写一次
  const want = R.now + R.cfg.sessionDays * DAY;
  if (want - U.s_exp > DAY) R.ctx.waitUntil(DB.prepare('UPDATE sessions SET expires_at = ?2 WHERE hash = ?1').bind(hash, want).run().catch(() => {}));
  U.hash = hash; U.ents = b.results || [];
  if (reviewOf(R, U.email)) { U.review = true; U.age_group = 'adult'; }   // 给审核员的演示账号：算证明过的成年人，不看在哪（region.js 的 gate）
  U.sandbox = U.app_env === 'Sandbox' || (U.review && !U.app_env) ? 1 : 0;
  U.plan = planOf(R.cfg, U.ents, R.now, U).plan;
  return U;
}

async function newSession(R, userId, kind) {
  const token = 'eis_' + b64url(rand(32)), exp = R.now + R.cfg.sessionDays * DAY;
  const DB = R.env.DB, tx = R.mineTx || '';
  // 绑定与发会话同批，撤回恰好先到也不能发出可用会话。
  const ops = [];
  if (tx) ops.push(DB.prepare('INSERT OR IGNORE INTO app_receipts(user_id, app_tx) VALUES(?1, ?2)').bind(userId, tx));
  ops.push(DB.prepare('INSERT INTO sessions (hash, user_id, kind, created_at, expires_at, app_env) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE NOT EXISTS (SELECT 1 FROM rescinded WHERE app_tx = ?7) RETURNING hash')
    .bind(await sha256hex(token), userId, kind, R.now, exp, R.receipt || null, R.appId || ''));
  const res = await DB.batch(ops);
  if (!res[res.length - 1].results.length) throw pausedError({ paused_why: 'rescind' });
  return { token, expiresAt: new Date(exp).toISOString() };
}
// 新账号（邮箱或 Apple）：年龄段当场写上（who 是 teen / adult，孩子到不了这里）。tz 不给 = UTC，等以后第一次报上来
async function createUser(R, f) {
  const id = randId('u_', 12), tz = clampTz(f.tz);
  R.mineTx = await appTxIn(R, reviewOf(R, f.email));
  await R.env.DB.prepare('INSERT INTO users (id, email, apple_sub, ui, tz_min, tz_at, iap_token, created_at, age_group, app_tx) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)')
    .bind(id, f.email || null, f.appleSub || null, uiOf(f.ui) || null, tz == null ? 0 : tz, tz == null ? 0 : R.now, uuid(), R.now, f.who, R.mineTx || null).run();
  return id;
}
// 老账号要不要放进来（码 / Apple 令牌已经对上了）：停住的看能不能恢复；13 岁以下的、年龄段空着的不收
async function admit(R, u) {
  if (reviewOf(R, u.email)) return u;
  u = await resumeOrThrow(R, u, sureAdult(R));
  signGate(R, false, u.age_group || '');
  return u;
}
// 老账号再登录：顺便按规矩更新时区、补上界面语言
async function touchUser(R, u, tzIn, ui) {
  const tz = tzUpdate(R.cfg, u, clampTz(tzIn), R.now), sets = [], args = [u.id];
  if (tz != null) { sets.push('tz_min = ?' + (args.push(tz)), 'tz_at = ?' + (args.push(R.now))); }
  if (!u.ui && uiOf(ui)) sets.push('ui = ?' + (args.push(uiOf(ui))));
  const tx = await appTxIn(R, reviewOf(R, u.email));
  if (tx && txMine(R, u)) R.mineTx = tx;
  if (R.mineTx && tx !== u.app_tx) sets.push('app_tx = ?' + (args.push(tx)));
  if (sets.length) await R.env.DB.prepare('UPDATE users SET ' + sets.join(', ') + ' WHERE id = ?1').bind(...args).run();
}

// ---------- 邮箱登录 ----------
// 三个接口都先问年龄（region.js 的 signGate）：孩子、没带 who 的当场拒绝，这时候邮箱还没有存到任何地方
export async function emailStart(R, body) {
  const email = normEmail(body.email);
  signGate(R, !!reviewOf(R, email));
  if (!email) throw bad('email', 'Not a valid email address');
  const pep = need(R.cfg, 'pepper');
  if (reviewOf(R, email)) {   // 演示账号：不发邮件、不存码（码是固定的那个）；回的和别的邮箱一模一样
    await hitD1(R, 'mail-ip', R.ip, R.cfg.rate.emailPerIpHour, 3600);
    return { ok: true, expiresInSec: R.cfg.codeMin * 60 };
  }
  checkEmail(R);
  await hitD1(R, 'mail-addr', email, R.cfg.rate.emailPerAddrHour, 3600);
  await hitD1(R, 'mail-ip', R.ip, R.cfg.rate.emailPerIpHour, 3600);
  const code = digits6();
  await R.env.DB.prepare('INSERT INTO email_codes (email, code_hash, tries, expires_at) VALUES (?1, ?2, 0, ?3) ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, tries = 0, expires_at = excluded.expires_at')
    .bind(email, await hmacHex(pep, email + '|' + code), R.now + R.cfg.codeMin * 60000).run();
  const m = codeMail(code, uiOf(body.ui) || 'en', R.cfg.codeMin);
  await send(R, Object.assign({ to: email, tag: 'code' }, m));
  return { ok: true, expiresInSec: R.cfg.codeMin * 60 };
}

export async function emailVerify(R, body) {
  const email = normEmail(body.email), code = String(body.code || '').replace(/\s+/g, '');
  const who = signGate(R, !!reviewOf(R, email));
  if (!email) throw bad('email');
  if (!/^\d{6}$/.test(code)) throw bad('code', 'Code must be 6 digits');
  const pep = need(R.cfg, 'pepper');
  await hitD1(R, 'signin-ip', R.ip, R.cfg.rate.signinPerIpHour, 3600);
  const DB = R.env.DB;
  const rv = reviewOf(R, email);
  if (rv) {
    // 演示账号：码是固定的、能用很多次。错的次数不分 IP 一起数，一小时里错够了连对的码也不认——
    // 不然一百万个码可以换着 IP 挨个试（先看满没满、再比码：满了以后对错都是同一个回答）
    const lim = R.cfg.rate.reviewBadPerHour;
    if (await fullD1(R, 'review-bad', email, lim)) throw new HttpError(429, 'rate', 'Too many wrong codes', { retryAfter: 3600, what: 'tries' });
    if (!(await sameSecret(code, rv.code))) {
      await hitD1(R, 'review-bad', email, 1e9, 3600);   // 只记数；封顶在上面那一句
      throw unauth('code', 'Wrong code');
    }
  } else {
    const row = await DB.prepare('SELECT * FROM email_codes WHERE email = ?1').bind(email).first();
    if (!row || row.expires_at <= R.now) throw unauth('expired', 'No live code for this address');
    if (row.tries >= R.cfg.codeTries) throw new HttpError(429, 'rate', 'Too many wrong codes', { retryAfter: Math.ceil((row.expires_at - R.now) / 1000), what: 'tries' });
    if (row.code_hash !== await hmacHex(pep, email + '|' + code)) {
      await DB.prepare('UPDATE email_codes SET tries = tries + 1 WHERE email = ?1 AND code_hash = ?2').bind(email, row.code_hash).run();
      throw unauth('code', 'Wrong code');
    }
    const used = await DB.prepare('DELETE FROM email_codes WHERE email = ?1 AND code_hash = ?2 AND expires_at > ?3 AND tries < ?4 RETURNING email')
      .bind(email, row.code_hash, R.now, R.cfg.codeTries).first();
    if (!used) throw unauth('expired', 'No live code for this address');
  }
  let u = await DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first(), created = false;
  if (u) await touchUser(R, await admit(R, u), body.tzOffsetMin, body.ui);
  else { await createUser(R, { email, tz: body.tzOffsetMin, ui: body.ui, who: rv ? 'adult' : who }); created = true; u = await DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first(); }
  return Object.assign(await newSession(R, u.id, 'email'), { created, userId: u.id });
}

// ---------- Sign in with Apple ----------
export async function appleSignIn(R, body) {
  const who = signGate(R);
  await hitD1(R, 'signin-ip', R.ip, R.cfg.rate.signinPerIpHour, 3600);
  if (!R.cfg.apple.bundleId) throw new HttpError(503, 'unavailable', 'Sign in with Apple is not configured', { what: 'apple' });
  let c;
  try { c = await verifyIdToken(R.cfg, body.identityToken, body.nonce, R.now); }
  catch (e) { if (e instanceof JwsError) throw unauth('apple', 'Apple identity token rejected: ' + e.reason); throw e; }
  const DB = R.env.DB;
  // 同一个 nonce 只能用一次（令牌被截下来也不能重放）
  const used = await DB.prepare('INSERT INTO apple_nonces (hash, expires_at) VALUES (?1, ?2) ON CONFLICT(hash) DO NOTHING RETURNING hash').bind(c.nonce, Math.max(+c.exp * 1000, R.now) + DAY).first();
  if (!used) throw unauth('apple', 'Nonce already used');
  const email = (c.email_verified === true || c.email_verified === 'true') ? normEmail(c.email) : '';
  let u = await DB.prepare('SELECT * FROM users WHERE apple_sub = ?1').bind(c.sub).first(), created = false;
  if (!u && email) {
    // 苹果给的邮箱已经核实过、而且已经有这个邮箱的账号：连到那个账号上
    u = await DB.prepare('SELECT * FROM users WHERE email = ?1').bind(email).first();
    if (u) u = await admit(R, u);   // 先看能不能放进来，再连
    if (u) await DB.prepare('UPDATE users SET apple_sub = ?2 WHERE id = ?1 AND apple_sub IS NULL').bind(u.id, c.sub).run();
  }
  if (u) await touchUser(R, await admit(R, u), body.tzOffsetMin, body.ui);
  else {
    await createUser(R, { email: email || null, appleSub: c.sub, tz: body.tzOffsetMin, ui: body.ui, who });
    created = true;
    u = await DB.prepare('SELECT * FROM users WHERE apple_sub = ?1').bind(c.sub).first();
  }
  // 有授权码、也配了 Apple 的钥匙：换一个 refresh token 加密存起来，删号时用它撤销（不耽误登录，后台做）
  if (body.authorizationCode && appleKeyReady(R.cfg)) R.ctx.waitUntil(saveAppleRefresh(R, u.id, String(body.authorizationCode)).catch(e => console.log('apple token exchange failed', e.message)));
  return Object.assign(await newSession(R, u.id, 'apple'), { created, userId: u.id });
}

export async function signOut(R, U, body) {
  if (body && body.all === true) await R.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(U.id).run();
  else await R.env.DB.prepare('DELETE FROM sessions WHERE hash = ?1').bind(U.hash).run();
  return { ok: true };
}

// ---------- Apple：换 token、撤销（删号时，App Store 审核要求） ----------
export const appleKeyReady = cfg => !!(cfg.apple.teamId && cfg.apple.keyId && cfg.apple.key && cfg.apple.clientId);
async function clientSecret(R) {
  const A = R.cfg.apple, iat = Math.floor(R.now / 1000);
  return es256Jwt(A.key, A.keyId, { iss: A.teamId, iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: A.clientId });
}
async function appleForm(R, path, fields) {
  const url = R.cfg.apple.authBase + path;
  if (!R.cfg.hostOk(url, 'apple')) throw new Error('Apple host not allowed');
  const form = new URLSearchParams(Object.assign({ client_id: R.cfg.apple.clientId, client_secret: await clientSecret(R) }, fields));
  return fetchT(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form.toString() }, 8000);
}
async function exchange(R, code) {
  const r = await appleForm(R, '/auth/token', { code, grant_type: 'authorization_code' });
  if (!r.ok) throw new Error('token HTTP ' + r.status);
  return r.json();
}
async function saveAppleRefresh(R, userId, code) {
  const t = await exchange(R, code);
  if (!t.refresh_token) return;
  if (!R.cfg.dataKey) { console.log('warning: DATA_KEY not set, Apple refresh token not stored (deletion will need a fresh authorization code)'); return; }
  await R.env.DB.prepare('UPDATE users SET apple_refresh = ?2 WHERE id = ?1').bind(userId, await seal(R.cfg.dataKey, t.refresh_token)).run();
}
// 返回 'none' / 'revoked' / 'skipped' / 'failed'（API.md §4）
export async function appleRevoke(R, U, freshCode) {
  if (!U.apple_sub) return 'none';
  if (!appleKeyReady(R.cfg)) { console.log('warning: Sign in with Apple key not configured, token revocation skipped for a deleted account'); return 'skipped'; }
  try {
    let token = '', hint = 'refresh_token';
    if (freshCode) { const t = await exchange(R, String(freshCode)); token = t.refresh_token || t.access_token || ''; hint = t.refresh_token ? 'refresh_token' : 'access_token'; }
    if (!token && U.apple_refresh && R.cfg.dataKey) token = (await unseal(R.cfg.dataKey, U.apple_refresh)) || '';
    if (!token) { console.log('warning: no Apple token to revoke for a deleted account'); return 'skipped'; }
    const r = await appleForm(R, '/auth/revoke', { token, token_type_hint: hint });
    return r.ok ? 'revoked' : 'failed';
  } catch (e) { console.log('apple revoke failed', e.message); return 'failed'; }
}
