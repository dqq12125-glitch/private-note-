// 按次计的 AI 调用：/v1/asr、/tip、/gen、/tts、/zh、/steps、/place。做法和中转服务（server/relay.js 的 cloudHelp）一样：
// 提示词都在 talk-core.js 里拼，手机只发数据（题目按 id 查、岛民按 id 查），不能自己写提示词。API.md §8
import { HttpError, bad, json, clean, readJson } from './util.js';
import { CORE, SCENES, npcById, questNpc, placeBank } from './shared.js';
import { evalPost, asrText, ttsUrl, setProv, ProviderError } from './upstream.js';
import { take, refund } from './quota.js';
import { aiLimit } from './ratelimit.js';
import { requireConsent } from './me.js';
import { setWho, kidGuard, sceneGuard } from './who.js';
import { gate } from './region.js';
import { speechLang, talkLang, questLang, tipLang, genLang, noLang } from './config.js';

const METER = { asr: 'asr', tip: 'aux', gen: 'aux', tts: 'aux', zh: 'aux', steps: 'aux', place: 'aux' };
const GEN_MS = 25000;   // 出题的上游超时（毫秒）：真模型要 4–10 秒，别的调用还是默认的 12 秒
const GATE = { steps: 'steps', place: 'place' };

// 每个调用：先看输入对不对（不对不扣次数）→ 扣一次 → 调上游（失败退回）
const H = {
  async asr(R, j) {
    if (typeof j.audio !== 'string' || j.audio.length < 1000) throw bad('audio');
    const language = speechLang(R.cfg, j.lang);   // 别的语言的课：es / ja / zh；没给 = en（和以前一字不差）
    return async () => ({ text: await asrText(R, j.audio, language) });
  },
  // lang：别的语言的课的发音点评（这句话是哪门语言；没给 / en = 英语，和以前一字不差）。不在 tipLangs 里的：400（不扣次数、不连上游）
  async tip(R, j) {
    const lang = tipLang(R.cfg, j.lang), cl = lang ? CORE.cleanText : clean;   // 别的语言留着这门语言的标点和重音符号
    const target = cl(j.target, 200), heard = cl(j.heard, 200);
    if (!target || !heard) throw bad(target ? 'heard' : 'target');
    const body = CORE.tipBody(target, heard, j.ui, lang, R.who);
    return async () => ({ tip: CORE.parseTip(await evalPost(R, body), j.ui) });
  },
  // 为你出的题：手机只发数据（要练的词、难度档、学过的词、上一轮的句子），提示词只由 talk-core 的 genBody 按洗过的数据拼，手机写不了。
  // 语言不在 genLangs 里：400 unsupported_lang；没有一个能用的要练的词：400 focus（都不扣次数、不连上游）。
  // 出题要 4–10 秒：这一个调用的上游超时放到 25 秒。模型回的东西一条条核对过，一条能用的都没有就按上游出错算（退回次数）
  async gen(R, j) {
    const lang = genLang(R.cfg, j && j.lang);
    const o = CORE.genIn(Object.assign({}, j, { lang: lang || 'en', who: R.who })); if (!o) throw bad('focus', 'Need at least one word to practise');
    const body = CORE.genBody(o);
    return async () => {
      const out = CORE.parseGen(await evalPost(R, body, GEN_MS), o);
      if (!out || !out.s.length) throw new ProviderError('gen');
      return { s: out.s, d: out.d };
    };
  },
  async tts(R, j) {
    const text = clean(j.text, 300); if (!text) throw bad('text');
    // lang：en / es / ja / zh（以前的 "English" / "Chinese" 照样认）；英语用原来的音色，别的语言用 TTS_VOICES 里那门语言的
    // 选了 Gemini 时 url 是 data:audio/wav;base64,…（手机照样 new Audio(url) 放，App 不用改）
    const code = speechLang(R.cfg, j.lang, true);
    return async () => ({ url: await ttsUrl(R, text, code, j.g === 'm' ? 'm' : 'f') });
  },
  // lang：这句话是哪门语言（别的语言的课；没给 = 英语）；ui：翻成哪种界面语言（zh 中文 / en 英文；没给、认不得 = 中文）。
  // 都没给 = 和以前一字不差（英文 → 中文）。回答的字段名照旧叫 zh
  async zh(R, j) {
    const lang = talkLang(R.cfg, j.lang);   // 不认得的、关掉的语言：400（不扣次数、不连上游）
    const text = lang ? CORE.cleanText(j.text, 400) : clean(j.text, 400); if (!text) throw bad('text');
    const body = CORE.zhBody(text, { lang, ui: j.ui, who: R.who });
    if (!body) throw bad('ui', 'Nothing to translate: the text is already in that language');
    return async () => ({ zh: CORE.parseZh(await evalPost(R, body, Math.max(1, R.cfg.limits.translateMs - (Date.now() - R.t0)))) });
  },
  // npc 可以是别的语言的课的角色 id（talk-courses.js）；npc=dyn 时 lang 说地图上那个人说哪门语言（没给 = 英语）、
  // u 是「上完课去用一用」那几句（和连接参数 p 里的 use 一样，talk-core 的 personNpc 照它拼一句一步；没给 = 平常那三步）；
  // q（委托的 id）+ lang：别的语言的课里的委托（步骤的示范句是这门语言的；这门语言没有这条委托的译文：400 unsupported_lang）
  // scene（生活情景的编号）+ picks（这次用的哪组数，/v1/talk 的 ready 里给的）：照同一份 talk-scenes.js 拼，打勾才对得上那几个数
  async steps(R, j) {
    if (j.scene) sceneGuard(R, j.scene, talkLang(R.cfg, j.lang)); else kidGuard(R, { quest: j.q, npc: j.npc });
    if (j.scene && !SCENES.okPicks(j.scene, j.picks)) throw bad('picks');
    const npc = j.scene ? SCENES.npc(j.scene, { lang: j.lang, picks: j.picks, who: R.who }) : j.q ? questNpc(j.q, questLang(R.cfg, j.lang), R.cfg.quests) : j.npc === 'dyn' ? CORE.personNpc({ name: j.nm, lang: talkLang(R.cfg, j.lang), use: j.u }) : npcById(j.npc);
    if (npc === undefined) throw noLang(R.cfg.questLangs);
    if (!npc) throw bad('npc', 'Unknown islander');
    const lang = talkLang(R.cfg, npc.lang), cl = lang ? CORE.cleanText : clean;   // 课程角色的语言服务器没开：400
    const turns = (Array.isArray(j.turns) ? j.turns : []).slice(-30).map(t => ({ who: t && t.who === 'you' ? 'you' : 'npc', text: cl(t && t.text, 300), typed: !!(t && t.typed) })).filter(t => t.text);
    const g = CORE.goalOf(npc, j.g), body = CORE.stepsBody(npc, g.i, turns, j.ui, R.who);
    if (!body) return null;   // 只打了字：不用问 AI（和中转服务一样回空，不扣次数）
    return async () => ({ done: CORE.parseSteps(await evalPost(R, body), g.steps.length) });
  },
  async place(R, j) {
    const lang = /^[a-z]{2,3}$/.test(String(j.lang || '')) ? String(j.lang) : 'en', id = String(j.id || '');
    const item = placeBank(lang).find(x => x.id === id && x.skill === 'speak' && x.kind === 'answer');
    if (!item) throw bad('id', 'Unknown placement item');
    const body = CORE.placeBody(item, clean(j.heard, 500), { lang }); if (!body) throw bad('heard');
    return async () => { const r = CORE.parsePlace(await evalPost(R, body)); if (!r) throw new ProviderError('score'); return r; };
  },
};
export const AI_PATHS = Object.keys(H);

export async function aiCall(R, U, name) {
  await aiLimit(R, U);
  const j = R.j = await readJson(R.req, name === 'asr' ? R.cfg.limits.asrBytes : R.cfg.limits.jsonBytes);
  setWho(R, U);   // 是谁：账号和手机取小
  gate(R, U, name);   // 这里、这个年龄能不能用（在扣次数、连上游以前）
  setProv(R, U);   // 用哪家 AI（AI_PROVIDER / AI_PROVIDER_UNDER18）
  if (GATE[name]) requireConsent(R, U, GATE[name]);
  const run = await H[name](R, j);
  if (!run) return json(200, { done: [] });
  const t = await take(R, U, METER[name]);
  try {
    const out = await run();
    return json(200, Object.assign(out, { quota: { meter: t.meter, left: t.left } }));
  } catch (e) {
    await refund(R, U, t).catch(() => {});
    if (e instanceof HttpError) throw e;
    throw new ProviderError('error');
  }
}
