// Gemini（谷歌）当 AI 供应商（2026-12-08，老板：「发海外，用 Gemini 吧」）。配置和上线步骤：cloud/README.md「Gemini」一节。
// 别的文件照旧按阿里云的样子说话——talk-core 的 session() 发 / 收的是 Qwen 实时语音的事件，评语点评出题是 chat 格式的请求，
// 这和中转服务（server/relay.js）一字不差，所以 talk-core 不用动、手机也不用改。这里两头翻译：
//   gmText   chat 请求（messages / temperature / max_tokens / response_format）→ generateContent，回来装成 { choices: [{ message: { content } }] }
//   gmAsr    一整段录音 → 专门的听写模型（逐字、不改说法；只告诉它语言、不告诉它答案——打分要诚实）
//   gmTts    合成 → generateContent 出声音，包成 WAV 的 data: 地址（手机 new Audio(src) 直接放）
//   gmSocket 实时语音 / 实时识别：一个用起来和阿里云 WebSocket 一样的对象（send / addEventListener / close），
//            里面连 Gemini Live（BidiGenerateContent），Qwen 的事件 ⇄ Gemini 的消息互相翻译
// 钥匙只在这里用（HTTP 放请求头；WebSocket 只能放在网址里），这个网址不打印、不进日志。
// 协议按谷歌 2026-12 的文档写的（aistudio.google.com/docs/live-api、/api-reference/live、/docs/speech-generation、/docs/transcribe）；
// 文档没写清楚的几处（听写的中间结果是整段还是一截、Interactions 回答里文字放在哪）照「两种都认」写，要用真的钥匙试过才算数。
import { HttpError, ProviderError, fetchT, b64, unb64, dec } from './util.js';
import { need } from './config.js';

const WS_PATH = '/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
const mdl = m => (/^models\//.test(m) ? m : 'models/' + m);

function base(R, kind) {
  need(R.cfg, 'gm');
  const b = kind === 'ws' ? R.cfg.gm.wsBase : R.cfg.gm.httpBase;
  if (!R.cfg.hostOk(b.replace(/^ws/, 'http'), 'gm')) throw new HttpError(503, 'unavailable', 'AI provider host not allowed', { what: 'gm' });
  return b;
}

async function gmPost(R, path, body, ms) {
  let r, txt, o = null;
  try {
    r = await fetchT(base(R, 'http') + path, { method: 'POST', headers: { 'x-goog-api-key': R.cfg.gm.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, ms || 12000);
    txt = await r.text();
  } catch (e) { if (e instanceof HttpError) throw e; throw new ProviderError(e && e.name === 'AbortError' ? 'timeout' : 'network'); }
  try { o = JSON.parse(txt); } catch (e) { o = null; }
  // 谷歌的错误：{ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message } }；up 带 status（没有就 HTTP 码）
  if (!r.ok || !o || o.error) throw new ProviderError((o && o.error && (o.error.status || o.error.code)) || r.status);
  return o;
}

// 课程语言 → 谷歌的语言代码（听写的提示、合成和实时语音的口音）。GM_LANGS 可改
export const langCode = (R, l) => (R.cfg.gm.langs[l] || l || '');
// 音色：服务器里各处写的还是阿里云的音色名（talk-npcs.js、talk-core 的 VOICES / LANGS、TTS_VOICE_*），这里按 GM_VOICES 换成 Gemini 的。
// { v: 音色, lc: 口音（en-US / en-GB / en-AU…）}；没写口音的按这门课的语言。表里没有的名字：英语课女声
export function voiceOf(R, name, lang) {
  const V = R.cfg.gm.voices, hit = V[name] || V._default || { v: 'Aoede', lc: 'en-US' };
  const lc = lang && lang !== 'en' ? langCode(R, lang) : hit.lc || langCode(R, 'en');
  return { v: hit.v, lc };
}

// ---------- 安全档位（2026-12-23）----------
// 谷歌现在的模型默认是不拦的，所以每次写明：孩子、青少年、不知道多大的用最严的一档；成年人用中间那档，色情和暴力照样拦。
// 聊完的评价（judge）三种人都用中间那档：那里读的是他自己说的话，拦得太严的话，孩子说了让人担心的事反而看不出来（talk.js 的 evaluate）
const HARM = ['HARASSMENT', 'HATE_SPEECH', 'SEXUALLY_EXPLICIT', 'DANGEROUS_CONTENT'];
export function safetyOf(R, judge) {
  const t = R.provAge === 'adult' || judge ? 'BLOCK_MEDIUM_AND_ABOVE' : 'BLOCK_LOW_AND_ABOVE';
  return HARM.map(h => ({ category: 'HARM_CATEGORY_' + h, threshold: t }));
}
// 是不是因为内容不安全被拦下的（问的话被拦 promptFeedback，回答到一半被拦 finishReason）
const blockedOf = o => !!((o && o.promptFeedback && o.promptFeedback.blockReason) || (o && o.candidates && o.candidates[0] && /^(SAFETY|PROHIBITED_CONTENT|BLOCKLIST|SPII)$/.test(String(o.candidates[0].finishReason || ''))));

// ---------- 文字 ----------
function partsOf(c) {
  if (typeof c === 'string') return c ? [{ text: c }] : [];
  if (!Array.isArray(c)) return [];
  const out = [];
  for (const p of c) {
    if (!p) continue;
    if (p.type === 'text' && typeof p.text === 'string') out.push({ text: p.text });
    else if (p.type === 'input_audio' && p.input_audio && p.input_audio.data) {
      const d = String(p.input_audio.data), m = /^data:([^;,]+);base64,/.exec(d);
      out.push({ inlineData: { mimeType: m ? m[1] : 'audio/' + (p.input_audio.format || 'wav'), data: m ? d.slice(m[0].length) : d } });
    }
  }
  return out;
}
export async function gmText(R, body, ms, judge) {
  const g = R.cfg.gm, sys = [], contents = [];
  for (const m of (body && body.messages) || []) {
    const parts = partsOf(m && m.content);
    if (!parts.length) continue;
    if (m.role === 'system') sys.push(...parts.filter(p => p.text != null));
    else contents.push({ role: m.role === 'assistant' ? 'model' : 'user', parts });
  }
  if (!contents.length && sys.length) contents.push({ role: 'user', parts: [sys.pop()] });
  // 想（thinking）关不掉，只能调到最少；想的字数也算在 maxOutputTokens 里，所以多给 GM_THINK_ROOM 个
  const gc = { maxOutputTokens: (+body.max_tokens || 2048) + g.thinkRoom };
  if (g.thinking) gc.thinkingConfig = { thinkingLevel: g.thinking };
  if (body.temperature != null) gc.temperature = body.temperature;
  if (body.response_format && /json/.test(String(body.response_format.type))) gc.responseMimeType = 'application/json';
  const req = { contents, generationConfig: gc, safetySettings: safetyOf(R, judge) };
  if (sys.length) req.systemInstruction = { parts: sys };
  const o = await gmPost(R, '/v1beta/' + mdl(g.evalModel) + ':generateContent', req, ms);
  const c = o.candidates && o.candidates[0], u = o.usageMetadata || {};
  const text = ((c && c.content && c.content.parts) || []).filter(p => p && !p.thought && typeof p.text === 'string').map(p => p.text).join('');
  return { blocked: blockedOf(o), choices: [{ message: { role: 'assistant', content: text }, finish_reason: (c && c.finishReason) || null }], usage: { prompt_tokens: u.promptTokenCount | 0, completion_tokens: (u.candidatesTokenCount | 0) + (u.thoughtsTokenCount | 0) } };
}

// ---------- 听写一整段 ----------
// Interactions 的回答里文字在哪：SDK 的 output_text；REST 是 steps[]（type model_output）里 content[] 的 text。两种都认，再认一下老的 outputs[]
export function ixText(o) {
  if (!o) return '';
  if (typeof o.output_text === 'string') return o.output_text;
  const out = [];
  const walk = (a, d) => { if (!Array.isArray(a) || d > 3) return; for (const x of a) { if (!x) continue; if (x.type === 'text' && typeof x.text === 'string') out.push(x.text); if (x.type !== 'user_input') walk(x.content, d + 1); } };
  walk(o.steps, 0); if (!out.length) walk(o.outputs, 0);
  return out.join('');
}
export async function gmAsr(R, wavB64, language) {
  const g = R.cfg.gm, lc = langCode(R, language || 'en');
  const tc = { language_codes: lc ? [lc] : [] };   // 不写 mode = 逐字（文档：默认 verbatim；smart 会把说法整理通顺，打分就不诚实了）
  const o = await gmPost(R, '/v1beta/interactions', { store: false, model: g.asrModel, input: [{ type: 'audio', data: wavB64, mime_type: 'audio/wav' }], generation_config: { transcription_config: tc } }, 15000);
  return ixText(o).trim();
}

// ---------- 合成 ----------
// 回来的声音：文档说一次性的请求默认是 WAV（24kHz 16 位单声道）；老的是不带头的 PCM（audio/L16;rate=24000）。不带头的补一个 WAV 头
export function wavOf(pcm, rate) {
  const h = new DataView(new ArrayBuffer(44)), w = (o, s) => { for (let i = 0; i < 4; i++) h.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length); out.set(new Uint8Array(h.buffer), 0); out.set(pcm, 44);
  return out;
}
export async function gmTts(R, text, code, voiceName) {
  const g = R.cfg.gm, vo = voiceOf(R, voiceName, code);
  const sc = { voiceConfig: { prebuiltVoiceConfig: { voiceName: vo.v } } };
  if (g.ttsLang && vo.lc) sc.languageCode = vo.lc;
  const o = await gmPost(R, '/v1beta/' + mdl(g.ttsModel) + ':generateContent', { contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: sc }, safetySettings: safetyOf(R) }, 15000);
  const parts = (o.candidates && o.candidates[0] && o.candidates[0].content && o.candidates[0].content.parts) || [];
  const p = parts.find(x => x && x.inlineData && x.inlineData.data);
  if (!p) throw new ProviderError('no-audio');
  const mime = String(p.inlineData.mimeType || '').toLowerCase(), data = String(p.inlineData.data);
  if (/wav/.test(mime) || data.startsWith('UklGR')) return 'data:audio/wav;base64,' + data;   // UklGR = 「RIFF」的 base64
  if (/mpeg|mp3/.test(mime)) return 'data:audio/mpeg;base64,' + data;
  if (/ogg|opus/.test(mime)) return 'data:audio/ogg;base64,' + data;
  const rate = +((/rate=(\d+)/.exec(mime) || [])[1]) || 24000;
  return 'data:audio/wav;base64,' + b64(wavOf(unb64(data), rate));
}

// ---------- 实时：WebSocket ----------
// 一个小小的事件对象：talk.js / asrRun 照用阿里云 WebSocket 的方法用它（send 字符串、addEventListener message / close / error、close）
function bridge(ws) {
  const L = { message: [], close: [], error: [] };
  const B = {
    on: (t, f) => L[t] && L[t].push(f),
    addEventListener(t, f) { B.on(t, f); },
    emit(m) { const ev = { data: JSON.stringify(m) }; L.message.slice().forEach(f => { try { f(ev); } catch (e) {} }); },
    fire(t, ev) { L[t].slice().forEach(f => { try { f(ev || {}); } catch (e) {} }); },
    closed: false,
    close(code, reason) { if (B.closed) return; B.closed = true; try { ws.close(code || 1000, reason || ''); } catch (e) {} },
  };
  return B;
}
// 谷歌发来的消息有时是二进制帧（里面还是 JSON）：字符串直接用；ArrayBuffer / 视图用 TextDecoder；万一是 Blob 就异步读
function readMsg(d, f) {
  if (typeof d === 'string') return f(d);
  if (d && typeof d.text === 'function' && typeof d.byteLength !== 'number') return d.text().then(f, () => {});
  let s = ''; try { s = dec.decode(d); } catch (e) { return; }
  f(s);
}

export async function gmSocket(R, kind) {
  const g = R.cfg.gm, url = base(R, 'ws').replace(/^ws/, 'http') + WS_PATH + '?key=' + encodeURIComponent(g.key);
  let r;
  try { r = await fetch(url, { headers: { Upgrade: 'websocket' } }); }
  catch (e) { throw new ProviderError('network'); }
  const ws = r.webSocket;
  if (!ws) throw new ProviderError(r.status);
  ws.accept();
  const B = bridge(ws);
  const T = (kind === 'talk' ? talkBridge : asrBridge)(R, ws, B);
  ws.addEventListener('message', e => readMsg(e.data, s => { let m; try { m = JSON.parse(s); } catch (er) { return; } if (m && typeof m === 'object') T.fromG(m); }));
  ws.addEventListener('close', e => {
    if (B.gone) return; B.gone = true; B.closed = true;
    // 谷歌出错是直接关连接、原因写在 reason 里（钥匙不对、额度用完、参数不认……）：先当一条 Qwen 的 error 交上去（记日志、给家长看的原话），再关
    const code = e && e.code, why = String((e && e.reason) || '').slice(0, 200);
    if (code && code !== 1000 && code !== 1005) { console.log('gemini ws closed', kind, code, why); B.emit({ type: 'error', error: { code: 'gemini_' + code, message: why || 'closed ' + code } }); }
    T.end && T.end();
    B.fire('close', e);
  });
  ws.addEventListener('error', e => { if (!B.gone) B.fire('error', e); });
  B.send = s => { if (B.closed) return; let m; try { m = JSON.parse(typeof s === 'string' ? s : ''); } catch (e) { return; } if (m && typeof m === 'object') T.fromQ(m); };
  return B;
}

// 和岛民聊天。session() 发来的（Qwen 的样子）→ Gemini：
//   session.update → setup（音色、口音、人设和安全规则原样当 systemInstruction、手动断句 = 按住说话、听写双方的话）；setupComplete 之前发的先存着
//   conversation.item.create（文字）+ response.create → clientContent（turnComplete: true，岛民就开口）
//   input_audio_buffer.append → realtimeInput.audio；攒够 0.3 秒才 activityStart（和 session() 的「不到 0.3 秒算没说」一样，短的整段不发）
//   input_audio_buffer.commit → activityEnd（岛民接着就答）；.clear → 扔掉；response.cancel → 这一段回答后面的声音和字不再往上交
// Gemini 发来的 → Qwen 的样子：modelTurn 的声音 → response.audio.delta、outputTranscription → response.audio_transcript.delta、
//   interrupted / turnComplete → response.done（带 usage）、interimInputTranscription / inputTranscription → 学生这一段的
//   …transcription.delta（you_live）和 …completed（you；activityEnd 以后不再来新字 0.7 秒才定下来，因为文档说听写和别的消息先后不保证）
function talkBridge(R, ws, B) {
  const g = R.cfg.gm;
  let ready = false, q = [], texts = [];
  let inAct = false, pend = [], pendMs = 0;
  let n = 0, cur = null, rid = 0, resp = null, drop = false, expect = false, usage = null, emptyT = 0, dropT = 0;
  const gsend = o => { const s = JSON.stringify(o); if (!ready) q.push(s); else try { ws.send(s); } catch (e) {} };
  const audio = d => gsend({ realtimeInput: { audio: { data: d, mimeType: 'audio/pcm;rate=16000' } } });
  const complete = it => {
    if (!it || it.done) return; it.done = true; clearTimeout(it.t);
    const tx = (it.fin || '').trim() || (it.live || '').trim();
    if (tx) B.emit({ type: 'conversation.item.input_audio_transcription.completed', item_id: it.id, transcript: tx });
  };
  const arm = (it, ms) => { if (!it || it.done) return; clearTimeout(it.t); it.t = setTimeout(() => complete(it), ms); };
  const usageQ = u => {
    if (!u) return undefined;
    const by = (a, k) => ((Array.isArray(a) ? a : []).find(x => x && String(x.modality).toUpperCase() === k) || {}).tokenCount | 0;
    // 「想」的字（thoughtsTokenCount）不在 responseTokenCount 里，可也按输出的文字收钱（2026-12-09 实测每段回答 30–270 个）
    return { input_tokens: u.promptTokenCount | 0, output_tokens: (u.responseTokenCount | 0) + (u.thoughtsTokenCount | 0), input_tokens_details: { audio_tokens: by(u.promptTokensDetails, 'AUDIO') }, output_tokens_details: { audio_tokens: by(u.responseTokensDetails, 'AUDIO') } };
  };
  const begin = () => { clearTimeout(emptyT); if (!resp) resp = { id: 'gr_' + (++rid) }; };
  const done = () => {
    clearTimeout(emptyT);
    const id = resp ? resp.id : 'gr_' + (++rid);
    resp = null; expect = false;
    B.emit({ type: 'response.done', response: { id, usage: usageQ(usage) } }); usage = null;
  };
  // 谷歌说一段回答结束了（turnComplete / interrupted）。
  // cancel 掉的那一段：已经交过 response.done，这里只是把「扔掉」收起来。
  // 正在说的：交 response.done。什么都没说就结束了：interrupted 多半是上一段（已经收过了）的，不管；
  // turnComplete 而且在等回答 → 稍等一下再交一个空的（真的回答紧跟着来了就不交，免得手机先收到一个空的 npc_done）
  const ended = how => {
    if (drop) { drop = false; clearTimeout(dropT); resp = null; return; }
    if (resp) { done(); return; }
    if (how === 'turn' && expect) { clearTimeout(emptyT); emptyT = setTimeout(() => { if (!resp && expect) done(); }, 1500); }
  };
  const startTurn = () => {
    if (cur && !cur.done) complete(cur);
    cur = { id: 'gi_' + (++n), fin: '', live: '', ended: false, done: false, t: 0 };
    inAct = true;
    gsend({ realtimeInput: { activityStart: {} } });
  };
  function setup(s) {
    s = s || {};
    const lang = s.input_audio_transcription && s.input_audio_transcription.language;   // 每门课都有（2026-12-21 起英语课也写 en：带口音的英语不再被写成中文）
    const vo = voiceOf(R, s.voice, lang || 'en'), sc = { voiceConfig: { prebuiltVoiceConfig: { voiceName: vo.v } } };
    if (vo.lc) sc.languageCode = vo.lc;
    const tx = lang ? { languageCodes: [langCode(R, lang)] } : {};
    if (g.txMode) tx.mode = g.txMode;
    try {
      ws.send(JSON.stringify({ setup: Object.assign({
        model: mdl(g.talkModel),
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: sc },
        systemInstruction: { parts: [{ text: String(s.instructions || '') }] },
        realtimeInputConfig: { automaticActivityDetection: { disabled: true } },
        inputAudioTranscription: tx,
        outputAudioTranscription: {},
      }, g.liveSafety ? { safetySettings: safetyOf(R) } : null) }));
    } catch (e) {}
  }
  return {
    fromQ(m) {
      switch (m.type) {
        case 'session.update': setup(m.session); break;
        case 'conversation.item.create': {
          const c = (m.item && m.item.content) || [];
          c.forEach(p => { if (p && p.type === 'input_text' && typeof p.text === 'string' && p.text) texts.push(p.text); });
          break;
        }
        case 'response.create':
          // 跟在文字后面：发出去、让岛民答；跟在 commit 后面：activityEnd 已经让它答了，不用再发
          if (texts.length) { gsend({ clientContent: { turns: [{ role: 'user', parts: [{ text: texts.join('\n') }] }], turnComplete: true } }); texts = []; expect = true; }
          break;
        case 'input_audio_buffer.append': {
          if (typeof m.audio !== 'string') break;
          if (inAct) { audio(m.audio); break; }
          pend.push(m.audio); pendMs += m.audio.length * 0.75 / 32;   // 16kHz 16 位：每毫秒 32 字节（和 session() 一样算）
          if (pendMs >= 300) { startTurn(); pend.forEach(audio); pend = []; pendMs = 0; }
          break;
        }
        case 'input_audio_buffer.commit':
          pend = []; pendMs = 0;
          if (!inAct) break;
          inAct = false; expect = true;
          // 保险：cancel 掉的那一段谷歌一直没说结束，别把这一句的回答也扔了
          if (drop) { clearTimeout(dropT); dropT = setTimeout(() => { drop = false; }, 2500); }
          gsend({ realtimeInput: { activityEnd: {} } });
          cur.ended = true;
          B.emit({ type: 'input_audio_buffer.committed', item_id: cur.id });
          if (cur.fin) arm(cur, 700);
          break;
        case 'input_audio_buffer.clear':
          pend = []; pendMs = 0;
          if (inAct) { inAct = false; gsend({ realtimeInput: { activityEnd: {} } }); if (cur) cur.ended = true; }
          break;
        case 'response.cancel':
          // 学生要开口了、岛民还在说：这一段就算说完了（交一个 response.done），后面还来的声音和字不再往上交，直到谷歌说这一段停了
          if (resp && !drop) { const id = resp.id; resp = null; expect = false; drop = true; B.emit({ type: 'response.done', response: { id, usage: usageQ(usage) } }); usage = null; }
          break;
      }
    },
    fromG(m) {
      if (m.setupComplete) { ready = true; q.splice(0).forEach(s => { try { ws.send(s); } catch (e) {} }); }
      if (m.usageMetadata) usage = m.usageMetadata;
      const sc = m.serverContent;
      if (!sc) return;
      const it = cur;
      if (it && sc.interimInputTranscription && typeof sc.interimInputTranscription.text === 'string') {
        it.live = sc.interimInputTranscription.text;
        if (!it.done) B.emit({ type: 'conversation.item.input_audio_transcription.delta', item_id: it.id, text: it.fin, stash: (it.fin ? ' ' : '') + it.live });
      }
      if (it && sc.inputTranscription && typeof sc.inputTranscription.text === 'string' && sc.inputTranscription.text.trim()) {
        it.fin = (it.fin + ' ' + sc.inputTranscription.text).replace(/\s+/g, ' ').trim(); it.live = '';
        if (!it.done) { B.emit({ type: 'conversation.item.input_audio_transcription.delta', item_id: it.id, text: it.fin, stash: '' }); if (it.ended) arm(it, 700); }
      }
      if (sc.modelTurn && Array.isArray(sc.modelTurn.parts) && !drop) {
        // 只交声音：原生声音模型的文字 part 可能是它「想」的东西，不给学生看
        for (const p of sc.modelTurn.parts) if (p && p.inlineData && typeof p.inlineData.data === 'string' && p.inlineData.data) { begin(); B.emit({ type: 'response.audio.delta', delta: p.inlineData.data }); }
      }
      if (sc.outputTranscription && typeof sc.outputTranscription.text === 'string' && sc.outputTranscription.text && !drop) { begin(); B.emit({ type: 'response.audio_transcript.delta', delta: sc.outputTranscription.text }); }
      if (sc.interrupted) ended('int');
      if (sc.turnComplete) {
        ended('turn');
        // 岛民答完了：学生那一段还没定下来的，再等一会儿听写（有了最后的字 0.3 秒，只有中间结果 1.5 秒）
        if (it && it.ended && !it.done) arm(it, it.fin ? 300 : 1500);
      }
    },
    end() { clearTimeout(emptyT); clearTimeout(dropT); if (cur && cur.ended && !cur.done) complete(cur); },
  };
}

// 口语题的实时识别。asrRun 发来的（Qwen 的样子）：session.update（服务器自己拼的：语言、断句的静音毫秒）、append、session.finish
// → setup（听写模型、只要文字、语言提示、逐字、自动断句）、realtimeInput.audio、audioStreamEnd。
// Gemini 的中间结果 → …transcription.text（stash = 这一截还没定下来的字；新的一截第一次出字先交一个 speech_started），
// 定下来的一截 → …completed（手机拿它判断这一截说完了）
function asrBridge(R, ws, B) {
  const g = R.cfg.gm;
  let ready = false, q = [], n = 0, talking = false;
  const gsend = o => { const s = JSON.stringify(o); if (!ready) q.push(s); else try { ws.send(s); } catch (e) {} };
  return {
    fromQ(m) {
      if (m.type === 'session.update') {
        const s = m.session || {}, lang = (s.input_audio_transcription && s.input_audio_transcription.language) || 'en';
        const td = s.turn_detection || {}, lc = langCode(R, lang);
        const tx = { languageCodes: lc ? [lc] : [] };
        if (g.txMode) tx.mode = g.txMode;
        try {
          ws.send(JSON.stringify({ setup: {
            model: mdl(g.asrRtModel),
            generationConfig: { responseModalities: ['TEXT'] },
            inputAudioTranscription: tx,
            realtimeInputConfig: { automaticActivityDetection: { silenceDurationMs: Math.max(300, Math.min(1200, +td.silence_duration_ms || 600)) } },
          } }));
        } catch (e) {}
      } else if (m.type === 'input_audio_buffer.append' && typeof m.audio === 'string') {
        gsend({ realtimeInput: { audio: { data: m.audio, mimeType: 'audio/pcm;rate=16000' } } });
      } else if (m.type === 'session.finish') {
        gsend({ realtimeInput: { audioStreamEnd: true } });
      }
    },
    fromG(m) {
      if (m.setupComplete) { ready = true; q.splice(0).forEach(s => { try { ws.send(s); } catch (e) {} }); }
      const sc = m.serverContent;
      if (!sc) return;
      if (sc.interimInputTranscription && typeof sc.interimInputTranscription.text === 'string' && sc.interimInputTranscription.text.trim()) {
        if (!talking) { talking = true; B.emit({ type: 'input_audio_buffer.speech_started' }); }
        B.emit({ type: 'conversation.item.input_audio_transcription.text', text: '', stash: sc.interimInputTranscription.text });
      }
      if (sc.inputTranscription && typeof sc.inputTranscription.text === 'string' && sc.inputTranscription.text.trim()) {
        talking = false;
        B.emit({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'ga_' + (++n), transcript: sc.inputTranscription.text.trim() });
      }
    },
  };
}
