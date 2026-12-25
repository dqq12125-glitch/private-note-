// 是谁（按人分流，2026-12-23）：账号上的年龄段和手机带来的 who，按小的那个算（API.md §8「who」）。
// 手机每次带上 who（child / teen / adult）：/v1/talk、/v1/asr-rt 在网址里，按次计的调用在 JSON 里（region.js 的 whoIn 两处都看）。
// 没带（老 App）、认不得的、账号还没选年龄段的，都按孩子算——能不能用由 region.js 的 gate 先拦
import { HttpError } from './util.js';
import { QUESTS, SCENES, npcById, own } from './shared.js';
import { whoIn } from './region.js';

// 登录以后先调这个（在 setProv、requireConsent 前面），这一次请求里都用它定下来的三样：
//   R.phone 手机说的（'' = 没带）；R.who 给提示词用的（两个取小；没带就是 ''，talk-core 按孩子写）；
//   R.grown 证明了是成年人（记得上次、用加时包、不受未成年人每段时长的限制）：手机和账号都是 adult，或者是给审核员的演示账号；
//   R.provAge 挑哪家 AI 用的年龄（两个取小；有一个不知道就看另一个，都不知道和以前一样）
export function setWho(R, U) {
  const a = U.age_group || '', p = whoIn(R);
  R.phone = p;
  R.who = p ? SCENES.younger(a, p) : '';
  R.grown = R.who === 'adult' || (!!U.review && !!p && p !== 'child');
  R.provAge = a && p ? SCENES.younger(a, p) : a || p || null;
}

// ---------- 成年人不和小孩角色聊 ----------
// 手机上五个门都问过 who.js 的 canTalkTo，这里再守一次。只有带了 who=adult 的才拒绝（老 App 照旧）；
// 青少年从地图、委托、「用一用」可以和小孩角色聊，服务器分不清是哪个门，不拦。
// 地图上的人只发来名字和角色：写着 kid 的、角色一开头就是男孩女孩学生的算小孩（和 who.js 的 KID_ROLE 一样，t-19 两边对着比）
export const KID_ROLE = /^\s*(?:(?:a|an|the)\s+)?(?:[\w-]+\s+){0,2}(?:boy|girl|child|kid|pupil|student|schoolboy|schoolgirl|toddler|baby)\b/i;
const young = x => !!x && (!!x.kid || x.for === 'young');
export function kidGuard(R, o) {
  if (R.who !== 'adult') return;
  const kid = o.quest ? own(QUESTS.byId, o.quest) && young(QUESTS.byId[o.quest]) : o.dyn ? !!o.dyn.kid || KID_ROLE.test(String(o.dyn.role || '')) : young(npcById(o.npc));
  if (kid) throw new HttpError(403, 'persona', 'This islander is a child and does not chat with adults', { field: o.quest ? 'quest' : 'npc', reason: 'child_persona' });
}

// ---------- 生活情景（talk-scenes.js，手机和服务器用同一份） ----------
// 手机只发编号。没带 who、没有这一件、年龄不够、这门语言没有、服务器关掉了（SCENES_OFF）：一律拒绝
export function sceneGuard(R, id, lang) {
  const no = (status, reason, msg) => { throw new HttpError(status, 'scene', msg, { field: 'scene', reason }); };
  if (!R.phone) no(403, 'who', 'A scene needs "who"');
  if (!SCENES.byId(id)) no(400, 'unknown', 'Unknown scene');
  if (!SCENES.can(id, R.who)) no(403, 'age', 'Not for this age group');
  if (sceneOff(R.cfg, id)) no(403, 'off', 'This scene is switched off');
  if (!SCENES.langOf(lang)) no(400, 'lang', 'This scene does not exist in this language');
}
const sceneOff = (cfg, id) => cfg.scenesOff.includes('all') || cfg.scenesOff.includes(id);
// GET /v1/me 的 scenes：这个账号的年龄能做的（App 自己还要再看手机上是谁）
export const scenesFor = (cfg, U) => (U.age_group ? SCENES.ids(U.age_group) : []).filter(id => !sceneOff(cfg, id));
