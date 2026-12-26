// 连 AI 供应商。两家：阿里云百炼（dashscope，原来的）和 Gemini（谷歌，2026-12-08 起公开版换它，gemini.js）。
// 用哪家看配置 AI_PROVIDER（config.js 的 provider；AI_PROVIDER_UNDER18 给 child / teen 账号另指一家，provOf）。
// 别的文件只调这里的 evalPost / asrText / ttsUrl / aiSocket，说的还是阿里云的样子（chat 请求、Qwen 实时语音的事件）；
// 选了 Gemini 时由 gemini.js 两头翻译。密钥只在这里和 gemini.js 用；地址只从配置拼，主机不在白名单就不连
import { HttpError, ProviderError, fetchT } from './util.js';
import { need, SPEECH_KNOWN } from './config.js';
import { gmText, gmAsr, gmTts, gmSocket } from './gemini.js';

export { ProviderError };
function base(R, kind) {
  need(R.cfg, 'ds');
  const b = kind === 'ws' ? R.cfg.ds.wsBase : R.cfg.ds.httpBase;
  if (!R.cfg.hostOk(b.replace(/^ws/, 'http'), 'ds')) throw new HttpError(503, 'unavailable', 'AI provider host not allowed', { what: 'ds' });
  return b;
}
export const EVAL_PATH = '/compatible-mode/v1/chat/completions';
export const TTS_PATH = '/api/v1/services/aigc/multimodal-generation/generation';

// 这一次用哪家：登录以后 R.prov 已经按账号定好（aiCall / talkRun / asrRun 调 setProv）；没定就用总的配置
export const provOf = (cfg, U) => (U && cfg.providerMinor && (U.age_group === 'child' || U.age_group === 'teen') ? cfg.providerMinor : cfg.provider);
// 按账号和手机两边取小以后的年龄算（who.js 的 setWho 先定好 R.provAge；没有就只看账号）
export function setProv(R, U) { R.prov = provOf(R.cfg, 'provAge' in R ? { age_group: R.provAge } : U); return R.prov; }
const gem = R => (R.prov || R.cfg.provider) === 'gemini';

// HTTP：回 JSON；阿里云报错（密钥、欠费、限流……）时带着它的错误代码抛 ProviderError（和中转服务的 up 一样）
export async function dsPost(R, path, body, ms) {
  const url = base(R, 'http') + path;
  let r, o;
  try {
    [r, o] = await fetchT(url, { method: 'POST', headers: { Authorization: 'Bearer ' + R.cfg.ds.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, ms || 12000, res => res.json());
  } catch (e) { throw new ProviderError(e && e.name === 'AbortError' ? 'timeout' : 'network'); }
  if (!r.ok || o.error || (o.code && !o.choices && !o.output)) throw new ProviderError((o && o.error && (o.error.code || o.error.type)) || (o && o.code) || r.status);
  return o;
}

// 文字模型（评语、打勾、点评、出题、翻译、检测判分）：body 是 talk-core 拼好的 chat 请求（不带 model），回 { choices: [{ message: { content } }] }
// judge：聊完的评价（要靠它看出「让人担心的话」，gemini.js 的 safetyOf）
export function evalPost(R, body, ms, judge) {
  if (gem(R)) return gmText(R, body, ms, judge);
  return dsPost(R, EVAL_PATH, Object.assign({}, body, { model: R.cfg.ds.evalModel }), ms);
}

// 一整段录音（16kHz 单声道 WAV 的 base64）听写成文字。language：en / es / ja / zh。只告诉它语言、不告诉它答案（打分要诚实）
export async function asrText(R, wavB64, language) {
  if (gem(R)) return gmAsr(R, wavB64, language);
  const r = await dsPost(R, EVAL_PATH, { model: R.cfg.ds.asrModel, stream: false, asr_options: { language, enable_itn: false }, messages: [{ role: 'user', content: [{ type: 'input_audio', input_audio: { data: 'data:audio/wav;base64,' + wavB64 } }] }] });
  return String((r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || '').trim();
}

// 合成：回一个手机能直接放的地址（阿里云是它存好的文件的网址；Gemini 是 data:audio/wav;base64,…）。code：en / es / ja / zh；g：'f' / 'm'
export async function ttsUrl(R, text, code, g) {
  const voices = code === 'en' ? R.cfg.ds.ttsVoice : R.cfg.ds.ttsVoices[code], voice = g === 'm' ? voices.m : voices.f;
  if (gem(R)) return gmTts(R, text, code, voice);
  const o = await dsPost(R, TTS_PATH, { model: R.cfg.ds.ttsModel, input: { text, voice, language_type: SPEECH_KNOWN[code] } });
  const url = o.output && o.output.audio && o.output.audio.url;
  if (!url) throw new ProviderError(o.code || 'no-url');
  return String(url).replace(/^http:/, 'https:');
}

// 实时语音 / 实时识别的 WebSocket：Workers 里用 fetch + Upgrade 头连（这样才能带 Authorization 头）
export async function dsSocket(R, model) {
  const url = base(R, 'ws').replace(/^ws/, 'http') + '/api-ws/v1/realtime?model=' + encodeURIComponent(model);
  let r;
  try { r = await fetch(url, { headers: { Upgrade: 'websocket', Authorization: 'Bearer ' + R.cfg.ds.key } }); }
  catch (e) { throw new ProviderError('network'); }
  const ws = r.webSocket;
  if (!ws) throw new ProviderError(r.status);
  ws.accept();
  return ws;
}
// kind：'talk' 和岛民聊天 / 'asr' 口语题的实时识别。回来的东西用起来都像阿里云的 WebSocket（send 发 Qwen 的事件、message 收 Qwen 的事件）
export function aiSocket(R, kind) {
  if (gem(R)) return gmSocket(R, kind);
  return dsSocket(R, kind === 'talk' ? R.cfg.ds.talkModel : R.cfg.ds.asrRtModel);
}
