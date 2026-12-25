// /v1/me：看账号、改年龄段 / 界面语言 / 级别 / 时区、删号（API.md §4）
import { HttpError, bad, isoOrNull, maskEmail, hmacHex, unhex, b64url, sha256hex } from './util.js';
import { clampTz, tzUpdate, dayOf, usageRow, quotaView, subView, planOf } from './quota.js';
import { appleRevoke } from './auth.js';
import { CORE } from './shared.js';
import { provOf } from './upstream.js';
import { bankOf, packList } from './bank.js';
import { need as needCfg } from './config.js';
import { hitD1 } from './ratelimit.js';
import { send, raiseMail } from './email.js';
import { scenesFor } from './who.js';

const AGES = ['child', 'teen', 'adult'];
const RANK = { child: 0, teen: 1, adult: 2 };

// 家长同意的状态（也给 /v1/consent 用）
export function consentView(U, now) {
  const required = U.age_group === 'child' || !U.age_group;
  let state = U.c_state || 'none';
  if (state === 'pending' && U.c_exp && U.c_exp <= now) state = 'none';   // 链接过期了：当没发过
  return { required, state, parentEmail: state === 'none' ? null : maskEmail(U.c_parent), requestedAt: state === 'none' ? null : isoOrNull(U.c_req), grantedAt: state === 'granted' ? isoOrNull(U.c_granted) : null };
}
// 这个功能现在能不能用：不能用时返回 403 要的 need（'age' / 'parent'），能用返回 ''
export function consentNeed(R, U, feature) {
  if (!R.cfg.consentGated.includes(feature)) return '';
  if (!U.age_group) return 'age';
  if (U.age_group === 'child' && U.c_state !== 'granted') return 'parent';
  return '';
}
// 手机上是孩子、账号却是 13 岁以上（孩子的手机登着大人的账号）：need = 'who'，要请孩子用自己的账号——家长同意跟着孩子的账号走，借大人的账号绕不过去
export function requireConsent(R, U, feature) {
  let need = consentNeed(R, U, feature);
  if (!need && R.phone === 'child' && U.age_group !== 'child' && R.cfg.consentGated.includes(feature)) need = 'who';
  if (need) throw new HttpError(403, 'consent', need === 'age' ? 'Age group not set' : need === 'who' ? 'The phone is used by a child but the account is 13 or older' : 'Parent consent needed', { need, feature });
}
export function features(R, U) {
  const out = {};
  for (const f of ['talk', 'place', 'steps']) out[f] = !consentNeed(R, U, f);
  return out;
}

export async function meView(R, U) {
  const [row, bank] = await Promise.all([usageRow(R, U.id, dayOf(R.now, U.tz_min)), bankOf(R, U.id)]);
  const pick = planOf(R.cfg, U.ents, R.now, U);
  return {
    id: U.id, email: U.email || null, apple: !!U.apple_sub, ageGroup: U.age_group || null, ui: U.ui || null,
    level: U.level == null ? null : U.level, tzOffsetMin: U.tz_min | 0, iapToken: U.iap_token, createdAt: isoOrNull(U.created_at),
    consent: consentView(U, R.now), features: features(R, U),
    speechLangs: R.cfg.speechLangs.slice(),   // 识别 / 合成认哪些语言（lang）；App 看这个决定别的语言的课走不走服务器，老服务器没有这个字段
    talkLangs: R.cfg.talkLangs.slice(),       // 和岛民聊天认哪些语言（TALK_LANGS）；App 看这个决定别的语言的课开不开聊天，老服务器没有这个字段 = 只会英语
    questLangs: R.cfg.questLangs.slice(),     // 支线委托认哪些语言（QUEST_LANGS，还要服务器上有这门语言的委托译文）；老服务器没有这个字段 = 只有英语的委托
    tipLangs: R.cfg.tipLangs.slice(),         // AI 发音点评认哪些语言（TIP_LANGS）；老服务器没有这个字段 = 只点评英语
    genLangs: R.cfg.genLangs.slice(),         // 「为你出的题」（/v1/gen）认哪些语言（GEN_LANGS）；老服务器没有这个字段 = 这台服务器不会出题
    talkUse: true,                            // 认得「上完课去用一用」的聊天（连接参数 p 的 use、/v1/steps 的 u，2026-12-21）；老服务器没有 = App 不发这几句，照平常聊
    talkWho: true,                            // 认得 who（child / teen / adult，2026-12-23）：带来的和账号上的取小；老服务器没有这个字段 = 带了也不看
    scenes: scenesFor(R.cfg, U),              // 这个账号的年龄能做哪几件生活情景（talk-scenes.js 的编号，去掉 SCENES_OFF 关掉的）；13 岁以下是空的，老服务器没有 = App 不出卡
    ai: provOf(R.cfg, U),                     // 这个账号的声音和文字交给哪家处理（dashscope / gemini）：App 的隐私要点、同意按它写；老服务器没有 = 阿里云
    plan: pick.plan, subscription: subView(pick.ent, R.now),
    quota: quotaView(R.cfg, U, row, R.now, bank),   // quota.bank：AI 加时包还剩多少（当天的聊天额度用完以后接着用它）
    // 会员页写「每天聊天几分钟」「多几分钟聊天」要的数（服务器的配置 PLANS / APPLE_PACKS，App 不自己写一份）；老服务器没有这两个字段
    plans: { free: { talkMin: R.cfg.plans.free.talkMin }, monthly: { talkMin: R.cfg.plans.monthly.talkMin }, yearly: { talkMin: R.cfg.plans.yearly.talkMin } },
    packs: packList(R.cfg),
  };
}

// 家长同意过的孩子账号改大（2.5 节）：先给那位家长发信（里面有「改回来」的链接），信发出去了才改；信发不出去就不改（503 / 429）。
// 链接的钥匙按「哪个账号、哪一次同意」算出来，不是随机的：同一次同意里改几回，信里都是同一个链接，后来的信不会把前面的弄坏
async function raiseAge(R, U, a) {
  await hitD1(R, 'raise', U.id, R.cfg.rate.consentPerUserDay, 86400);
  const token = b64url(unhex(await hmacHex(needCfg(R.cfg, 'pepper'), 'notice|' + U.id + '|' + U.c_granted))), DB = R.env.DB;
  await DB.prepare('UPDATE consents SET notice_hash = ?2 WHERE user_id = ?1 AND state = \'granted\'').bind(U.id, await sha256hex(token)).run();
  await send(R, Object.assign({ to: U.c_parent, tag: 'age-raised' }, raiseMail(maskEmail(U.email), a, (R.cfg.publicUrl || R.url.origin) + '/v1/consent/n/' + token)));
  // 就在这一下，家长刚好点了撤回：不改（同意已经不在了）
  const r = await DB.prepare('UPDATE users SET age_group = ?2 WHERE id = ?1 AND EXISTS (SELECT 1 FROM consents WHERE user_id = ?1 AND state = \'granted\') RETURNING id').bind(U.id, a).first();
  if (!r) throw new HttpError(409, 'conflict', 'A child account cannot raise its age group', { reason: 'age_locked' });
  U.age_group = a;
}

export async function mePatch(R, U, body) {
  const sets = [], args = [U.id];
  let raise = '';
  const set = (col, v) => { sets.push(col + ' = ?' + args.push(v)); U[col] = v; };
  if ('ageGroup' in body) {
    const a = body.ageGroup;
    if (!AGES.includes(a)) throw bad('ageGroup', 'ageGroup must be child, teen or adult');
    // 中性的年龄门槛：孩子不能自己改大（家长同意过的除外），改小随时可以
    if (U.age_group === 'child' && RANK[a] > 0 && U.c_state !== 'granted') throw new HttpError(409, 'conflict', 'A child account cannot raise its age group', { reason: 'age_locked' });
    if (U.age_group === 'child' && RANK[a] > 0) raise = a;
    else if (a !== U.age_group) set('age_group', a);
  }
  if ('ui' in body) { const u = CORE.uiOk(String(body.ui || '')); if (!u) throw bad('ui'); if (u !== U.ui) set('ui', u); }
  if ('level' in body) {
    const l = body.level;
    if (l !== null && !(Number.isInteger(l) && l >= 0 && l <= 5)) throw bad('level', 'level must be 0-5 or null');
    if (l !== U.level) set('level', l);
  }
  if ('tzOffsetMin' in body) {
    const tz = clampTz(body.tzOffsetMin);
    if (tz == null) throw bad('tzOffsetMin');
    const t = tzUpdate(R.cfg, U, tz, R.now);
    if (t != null) { set('tz_min', t); set('tz_at', R.now); }
  }
  if (raise) await raiseAge(R, U, raise);   // 别的格子都查过了再改（有一格不对，什么都不改、信也不发）
  if (sets.length) await R.env.DB.prepare('UPDATE users SET ' + sets.join(', ') + ' WHERE id = ?1').bind(...args).run();
  return meView(R, U);
}

// 删号：先删 D1 里的一切（马上），再撤销 Apple 授权（失败也不影响删号）
export async function meDelete(R, U, body) {
  const DB = R.env.DB, id = U.id;
  const tables = ['sessions', 'usage', 'talk_live', 'consents', 'reports', 'entitlements', 'talk_bank'];
  await DB.batch(tables.map(t => DB.prepare('DELETE FROM ' + t + ' WHERE user_id = ?1').bind(id)).concat([
    // 买过的加时包：那一行留着、去掉是谁的（同一笔交易换个账号再交上来也不会再加一次）
    DB.prepare('UPDATE bank_tx SET user_id = NULL, app_token = NULL WHERE user_id = ?1').bind(id),
    U.email ? DB.prepare('DELETE FROM email_codes WHERE email = ?1').bind(U.email) : DB.prepare('SELECT 1'),
    DB.prepare('DELETE FROM users WHERE id = ?1').bind(id),
  ]));
  const apple = await appleRevoke(R, U, body && body.appleAuthorizationCode);
  return { deleted: true, apple };
}
