// /v1/me：看账号、改年龄段 / 界面语言 / 级别 / 时区、删号（API.md §4）
import { HttpError, bad, isoOrNull, maskEmail } from './util.js';
import { clampTz, tzUpdate, dayOf, usageRow, quotaView, subView, planOf } from './quota.js';
import { CORE } from './shared.js';
import { provOf } from './upstream.js';
import { bankOf, packList } from './bank.js';
import { appTxIn } from './iap.js';
import { deleteUser } from './pause.js';
import { openList, whoIn } from './region.js';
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
// 这个账号在这里能用哪几样（按账号的年龄段、在哪、App Store 是哪国；网址里带了 who 就再取小）
export function features(R, U) {
  const out = openList(R, U);
  for (const f of Object.keys(out)) out[f] = out[f] && !consentNeed(R, U, f);
  return out;
}

export async function meView(R, U) {
  const [row, bank] = await Promise.all([usageRow(R, U.id, dayOf(R.now, U.tz_min)), bankOf(R, U.id, U.sandbox)]);
  const pick = planOf(R.cfg, U.ents, R.now, U), feat = features(R, U);
  return {
    id: U.id, email: U.email || null, apple: !!U.apple_sub, ageGroup: U.age_group || null, ui: U.ui || null,
    level: U.level == null ? null : U.level, tzOffsetMin: U.tz_min | 0, iapToken: U.iap_token, createdAt: isoOrNull(U.created_at),
    consent: consentView(U, R.now), features: feat, updateRequired: !whoIn(R), appReceipt: !!U.app_env,
    speechLangs: R.cfg.speechLangs.slice(),   // 识别 / 合成认哪些语言（lang）；App 看这个决定别的语言的课走不走服务器，老服务器没有这个字段
    talkLangs: R.cfg.talkLangs.slice(),       // 和岛民聊天认哪些语言（TALK_LANGS）；App 看这个决定别的语言的课开不开聊天，老服务器没有这个字段 = 只会英语
    questLangs: R.cfg.questLangs.slice(),     // 支线委托认哪些语言（QUEST_LANGS，还要服务器上有这门语言的委托译文）；老服务器没有这个字段 = 只有英语的委托
    tipLangs: R.cfg.tipLangs.slice(),         // AI 发音点评认哪些语言（TIP_LANGS）；老服务器没有这个字段 = 只点评英语
    genLangs: R.cfg.genLangs.slice(),         // 「为你出的题」（/v1/gen）认哪些语言（GEN_LANGS）；老服务器没有这个字段 = 这台服务器不会出题
    talkUse: true,                            // 认得「上完课去用一用」的聊天（连接参数 p 的 use、/v1/steps 的 u，2026-12-21）；老服务器没有 = App 不发这几句，照平常聊
    talkWho: true,                            // 认得 who（child / teen / adult，2026-12-23）：带来的和账号上的取小；老服务器没有这个字段 = 带了也不看
    scenes: whoIn(R) ? scenesFor(R.cfg, U) : [],              // 这个账号的年龄能做哪几件生活情景（talk-scenes.js 的编号，去掉 SCENES_OFF 关掉的）；13 岁以下是空的，老服务器没有 = App 不出卡
    ai: provOf(R.cfg, U),                     // 这个账号的声音和文字交给哪家处理（dashscope / gemini）：App 的隐私要点、同意按它写；老服务器没有 = 阿里云
    plan: pick.plan, subscription: subView(pick.ent, R.now),
    quota: quotaView(R.cfg, U, row, R.now, bank),   // quota.bank：AI 加时包还剩多少（当天的聊天额度用完以后接着用它）
    // 会员页写「每天聊天几分钟」「多几分钟聊天」要的数（服务器的配置 PLANS / APPLE_PACKS，App 不自己写一份）；老服务器没有这两个字段
    plans: { free: { talkMin: R.cfg.plans.free.talkMin }, monthly: { talkMin: R.cfg.plans.monthly.talkMin }, yearly: { talkMin: R.cfg.plans.yearly.talkMin } },
    // 能买哪几种加时包：只卖给证明了是成年人的，聊天关着的地方也不卖（买过的分钟照样在 quota.bank 里）
    packs: feat.talk && (U.review || (U.age_group === 'adult' && (whoIn(R) || 'adult') === 'adult')) ? packList(R.cfg) : [],
  };
}

// 收据记不记在这个账号上：成年人的账号登在 13–17 岁的手机上时不记——那是孩子的 Apple 账号，家长撤回许可不该把家长自己的账号停掉
export const txMine = (R, U) => !(U.age_group === 'adult' && whoIn(R) !== 'adult');

export async function mePatch(R, U, body) {
  const sets = [], args = [U.id];
  const set = (col, v) => { sets.push(col + ' = ?' + args.push(v)); U[col] = v; };
  if ('ageGroup' in body) {
    const a = body.ageGroup;
    if (!AGES.includes(a)) throw bad('ageGroup', 'ageGroup must be child, teen or adult');
    // 改小随时可以；改大只有一种：苹果刚确认过是成年人（how: 'apple'），13–17 → 成年。空着的按孩子算，孩子改不大
    const was = U.age_group || 'child';
    if (!U.review && RANK[a] > RANK[was] && !(was === 'teen' && body.how === 'apple' && (whoIn(R) || 'adult') === 'adult')) throw new HttpError(409, 'conflict', 'Only a teen account confirmed by Apple can be raised', { reason: 'age_locked' });
    if (!U.review && a !== U.age_group) set('age_group', a);   // 给审核员的演示账号一直算成年人，不改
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
  // 已经登录着的手机补交 App 收据（以前登录的时候还不带），规矩和登录时一样
  const tx = await appTxIn(R, U.review), DB = R.env.DB, ops = [];
  if (tx && txMine(R, U)) {
    if (tx !== U.app_tx) set('app_tx', tx);
    ops.push(DB.prepare('INSERT OR IGNORE INTO app_receipts(user_id, app_tx) SELECT id, ?2 FROM users WHERE id = ?1').bind(U.id, tx));
  }
  if (R.receipt) {
    U.app_env = R.receipt;
    U.sandbox = R.receipt === 'Sandbox' ? 1 : 0;
    ops.push(DB.prepare('UPDATE sessions SET app_env = ?2 WHERE hash = ?1').bind(U.hash, U.app_env));
    U.plan = planOf(R.cfg, U.ents, R.now, U).plan;
  }
  if (sets.length) ops.push(DB.prepare('UPDATE users SET ' + sets.join(', ') + ' WHERE id = ?1').bind(...args));
  if (ops.length) await DB.batch(ops);
  return meView(R, U);
}

// 删号：删 D1 里的一切、撤销 Apple 授权（pause.js 的 deleteUser，到期删的也是它）
export async function meDelete(R, U, body) {
  return { deleted: true, apple: await deleteUser(R, U, body && body.appleAuthorizationCode) };
}
