// 哪里、几岁、能用哪样（2026-12-25，美国上架）：地方从 Cloudflare 看（request.cf 的国家和州），再加手机说的 App Store 是哪国（sf），
// 两样都不存。每个地方关掉什么写在一张表里（config.js 的 DEF_CLOSED，wrangler.toml 的 CLOSED 能改），这里只管查表。
// 查不出来的按严的算：没带 who = 孩子 = 都关；在美国、看不出哪个州 = 和纽约一样。API.md §8「在哪、几岁、能用哪样」
import { HttpError } from './util.js';
import { FEATURES, NEEDS } from './config.js';
import { hitMinute } from './ratelimit.js';

const AGES = ['child', 'teen', 'adult'];
// 五十个州加华盛顿特区；领地（波多黎各……）单独一张，算「美国其他」
const STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' '));
const LANDS = new Set(['PR', 'GU', 'VI', 'AS', 'MP', 'UM']);
const SF_US = new Set(['US', 'USA', 'PR', 'PRI', 'GU', 'GUM', 'VI', 'VIR', 'AS', 'ASM', 'MP', 'MNP', 'UM', 'UMI']);

// { cc, st }：cc = US / 别的国家的两个字母 / ''（不知道）；st = 州、领地 / ''（不知道，只有美国才有意思）
export function parsePlace(country, region) {
  let cc = String(country || '').trim().toUpperCase(), st = String(region || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(cc) || cc === 'XX') return { cc: '', st: '' };   // T1（洋葱网络）、XX、没有：不知道
  if (LANDS.has(cc)) { st = cc; cc = 'US'; }
  if (cc !== 'US') return { cc, st: '' };
  st = st.replace(/^US-/, '');
  return { cc, st: STATES.has(st) || LANDS.has(st) ? st : '' };
}
// 这个请求从哪来。测试时能改（x-test-region 请求头、FORCE_REGION，写 US-CA / US / AU / XX），正式环境不认
export function placeOf(R) {
  if (R.place) return R.place;
  const f = R.cfg.testHooks ? R.req.headers.get('x-test-region') || R.cfg.forceRegion : '';
  if (f) { const p = f.split('-'); R.place = parsePlace(p[0], p[1]); }
  else { const cf = R.req.cf || {}; R.place = parsePlace(cf.country, cf.regionCode); }
  return R.place;
}
// 数数用的名字（counts.place）：US-WA / US / AU / XX
export const placeName = p => (p.cc ? p.cc + (p.st ? '-' + p.st : '') : 'XX');

// 手机带来的 who：网址里、JSON 里（R.j，读出来的请求体）都看，写了几个就按最小的算；认不得的 = 孩子；一个都没有 = ''（老 App）
export function whoIn(R) {
  let out = '';
  for (const v of all(R, 'who')) {
    const w = AGES.includes(v) ? v : 'child';
    if (!out || AGES.indexOf(w) < AGES.indexOf(out)) out = w;
  }
  return out;
}
// App Store 是哪国：us / other / ''（没带、认不得）。写了几个的，有一个是美国就是美国
export function sfIn(R) {
  let out = '';
  for (const v of all(R, 'sf')) {
    const s = String(v).trim().toUpperCase();
    if (SF_US.has(s)) return 'us';
    if (/^[A-Z]{2,3}$/.test(s) && !/^(XX|XXX|ZZ|ZZZ)$/.test(s)) out = 'other';
  }
  return out;
}
// 手机说「苹果刚确认过是成年人」（登录、改年龄段时带 how: 'apple'）
export const sureAdult = R => whoIn(R) === 'adult' && !!R.j && R.j.how === 'apple';
function all(R, k) {
  const b = R.j ? R.j[k] : undefined;
  return R.url.searchParams.getAll(k).concat(b === undefined || b === null ? [] : Array.isArray(b) ? b : [b]).filter(v => v !== '');
}

// 两张表里更严的：关的都算、要的证明取高的、有一张要问就问
function stricter(a, b) {
  const shut = {};
  for (const g of AGES) shut[g] = [...new Set(a.shut[g].concat(b.shut[g]))];
  const n = r => r.shut.teen.length + r.shut.adult.length;
  return { shut, need: NEEDS.indexOf(b.need) > NEEDS.indexOf(a.need) ? b.need : a.need, ask: a.ask || b.ask, why: n(b) > n(a) ? b.why : a.why };
}
// 这里、这个 App Store 用哪张表
export function rulesOf(cfg, p, sf) {
  const T = cfg.closed, us = r => (sf === 'us' ? stricter(r, T.us) : r);
  if (p.cc === 'US') return us(!p.st ? T.state : T[p.st] || T.us);
  if (p.cc) return us(T.out);
  return sf === 'other' ? T.out : us(T.state);   // 连国家都不知道：App Store 是别国的才按「美国以外」
}
const shuts = (r, who, f) => r.shut[who].some(x => x === '*' || x === f);
// 为什么关：孩子一律是年龄；别的看表里写的（age / ny / state）
const whyOf = (r, who) => (who === 'child' ? 'age' : r.why);
export const closed = (place, feature) => new HttpError(403, 'closed', 'Not available here or for this age', { why: 'closed', place, feature });

// 登录以前：孩子、没带 who 的一律不收（邮箱还没存）；整个关掉的地方也不收
// free：给审核员的演示账号，不看地方
// age：老账号上写的年龄段（码 / Apple 令牌对上以后再看一次），空着的按孩子
export function signGate(R, free, age) {
  const who = age === undefined ? whoIn(R) || 'child' : age || 'child', r = rulesOf(R.cfg, placeOf(R), sfIn(R));
  if (shuts(r, who, '*') && !(free && who !== 'child')) throw closed(whyOf(r, who), 'signin');
  return who;
}
// 每一样 AI 都过这里：手机上是谁（没带 = 孩子）和账号上写的取小，再查表。演示账号不看地方
export function gate(R, U, feature) {
  const who = younger(whoIn(R) || 'child', U.age_group || 'child');
  if (U.review && who !== 'child') return;
  const r = rulesOf(R.cfg, placeOf(R), sfIn(R));
  if (shuts(r, who, feature)) throw closed(whyOf(r, who), feature);
}
const younger = (a, b) => (AGES.indexOf(a) < AGES.indexOf(b) ? a : b);

// 哪样开着（GET /v1/me 的 features）：who 没给就先关掉
export function openList(R, U) {
  const phone = whoIn(R), who = younger(phone || 'child', U.age_group || 'child'), r = rulesOf(R.cfg, placeOf(R), sfIn(R)), out = {};
  for (const f of FEATURES) out[f] = !!phone && ((U.review && who !== 'child') || !shuts(r, who, f));
  return out;
}

// ---------- GET /v1/health 的 here / us / away ----------
const view = r => ({ shut: { child: r.shut.child.slice(), teen: r.shut.teen.slice(), adult: r.shut.adult.slice() }, why: { teen: r.shut.teen.length ? r.why : '', adult: r.shut.adult.length ? r.why : '' }, adult: r.need, ask: r.ask });
export function hereView(R) {
  const p = placeOf(R), out = { here: view(rulesOf(R.cfg, p, '')), us: view(rulesOf(R.cfg, p, 'us')) };
  if (!p.cc) out.away = view(rulesOf(R.cfg, p, 'other'));   // 连国家都看不出来：App Store 是别国的用这张
  return out;
}

// ---------- 只记次数 ----------
export const countOne = (R, kind, place) => R.env.DB.prepare('INSERT INTO counts (day, place, kind, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(day, place, kind) DO UPDATE SET n = n + 1')
  .bind(new Date(R.now).toISOString().slice(0, 10), place || placeName(placeOf(R)), kind).run();
// 在美国却看不出是哪个州（或者连国家都看不出）：记一次，好知道有多少人碰到。不用登录就能问，所以每个地址每分钟只记几次
export function countLost(R) {
  const p = placeOf(R);
  if (p.st || (p.cc && p.cc !== 'US')) return;
  R.ctx.waitUntil(hitMinute(R, 'RL_WS_USER', 12, 'lost|' + R.ip).then(() => countOne(R, 'state')).catch(() => {}));
}
