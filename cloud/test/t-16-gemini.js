// AI_PROVIDER = gemini（2026-12-08，gemini.js）：手机发来的、回给手机的一字不变，服务器把阿里云的样子翻成 Gemini 的。
// 另起三个 Worker：G 全用 Gemini；M 照旧阿里云、只有 child / teen 账号走 Gemini（AI_PROVIDER_UNDER18）；N 选了 Gemini 却没放钥匙
import { ok, eq, sleep, until } from './lib.js';

const KEY = 'gm-fake-key-123';
export default async function (C) {
  const { F } = C, grown = n => !n.kid && n.for !== 'young';
  const CORE = (await import('../../talk-core.js')).default, NPCS = (await import('../../talk-npcs.js')).default, COURSES = (await import('../../talk-courses.js')).default;
  const gmEnv = { GEMINI_API_KEY: KEY, GM_HTTP_BASE: F.url, GM_WS_BASE: F.url.replace(/^http/, 'ws') };
  const G = await C.startWorker(C.script, Object.assign({}, C.base, gmEnv, C.kidsOpen, { AI_PROVIDER: 'gemini' }), C.rl);
  const M = await C.startWorker(C.script, Object.assign({}, C.base, gmEnv, C.kidsOpen, { AI_PROVIDER_UNDER18: 'gemini' }), C.rl);
  const N = await C.startWorker(C.script, Object.assign({}, C.base, { AI_PROVIDER: 'gemini' }), C.rl);
  try {
    const U = await C.signup(G, { age: 'adult' }), tk = U.token;
    const lastGm = () => F.gm[F.gm.length - 1];

    // ---------- 按次的调用 ----------
    let g0 = F.gm.length, h0 = F.http.length;
    const tip = await G.api('POST', '/v1/tip', { token: tk, body: { target: 'I like apples.', heard: 'I like apple', ui: 'en' } });
    let up = lastGm();
    ok(tip.status === 200 && tip.json.tip === 'Say "apple" clearly.' && !/thinking/.test(tip.json.tip), '/v1/tip：Gemini 回的话（「想」的那段不算）', tip.json);
    const tb = CORE.tipBody('I like apples.', 'I like apple', 'en');
    ok(F.gm.length === g0 + 1 && F.http.length === h0 && up.path === '/v1beta/models/gemini-3.5-flash-lite:generateContent' && up.headers['x-goog-api-key'] === KEY && !/key=/.test(up.path),
      '/v1/tip 走 Gemini 的文字模型（generateContent），钥匙在请求头、不在网址里，阿里云一次没连', up && up.path);
    const sysTxt = up.body.systemInstruction && up.body.systemInstruction.parts.map(p => p.text).join('\n');
    eq(sysTxt, tb.messages[0].content, '提示词原样当 systemInstruction（talk-core 拼的，一字不差）');
    const gc = up.body.generationConfig || {};
    ok(gc.thinkingConfig && gc.thinkingConfig.thinkingLevel === 'MINIMAL' && gc.maxOutputTokens === (tb.max_tokens || 2048) + 512 && (tb.temperature == null || gc.temperature === tb.temperature) && !up.body.model,
      '想得最少、maxOutputTokens 多留 512 给「想」、temperature 照搬', gc);
    const zh = await G.api('POST', '/v1/zh', { token: tk, body: { text: 'Hello!' } });
    eq([zh.status, zh.json.zh], [200, '你好'], '/v1/zh：翻成中文');
    ok(lastGm().body.generationConfig.responseMimeType === (CORE.zhBody('Hello!', {}).response_format ? 'application/json' : undefined), '/v1/zh：要 JSON 的请求带 responseMimeType');
    const st = await G.api('POST', '/v1/steps', { token: tk, body: { npc: 'dyn', nm: 'Mia', g: 0, turns: [{ who: 'npc', text: 'Hi!' }, { who: 'you', text: 'Hello Mia, nice to meet you.' }] } });
    eq([st.status, st.json.done], [200, [0, 2]], '/v1/steps：打勾（JSON 解析得出来）');
    ok(lastGm().body.generationConfig.responseMimeType === 'application/json', '/v1/steps：response_format json → responseMimeType application/json');
    const PLACE = (await import('../../placement-data.js')).default;
    const item = PLACE.en.items.find(x => x.skill === 'speak' && x.kind === 'answer');
    const pl = await G.api('POST', '/v1/place', { token: tk, body: { id: item.id, heard: 'I usually go to school by bus.' } });
    eq([pl.status, pl.json.score], [200, 2], '/v1/place：判 0/1/2');

    // 听写一整段：专门的听写模型，只告诉它语言
    const audio = 'UklGR' + 'A'.repeat(2000);
    const asr = await G.api('POST', '/v1/asr', { token: tk, body: { audio } });
    up = lastGm();
    eq([asr.status, asr.json.text, asr.json.quota], [200, 'I like apples', { meter: 'asr', left: 599 }], '/v1/asr：听写结果（从 steps 里的 model_output 读出来）+ 还剩 599');
    ok(up.path === '/v1beta/interactions' && up.body.model === 'gemini-3.5-transcribe' && up.body.input[0].type === 'audio' && up.body.input[0].data === audio && up.body.input[0].mime_type === 'audio/wav' &&
      JSON.stringify(up.body.generation_config) === '{"transcription_config":{"language_codes":["en-US"]}}' && !/apples/.test(up.raw),
      '/v1/asr 发给 Gemini：听写模型、原样的录音、只给语言（en-US），不给答案、不要 smart', up.body.generation_config);
    ok(up.body.store === false && F.gm.filter(x => x.path === '/v1beta/interactions').every(x => x.body.store === false), '/v1/asr：store: false（这个接口不写就会替我们存着）', up.body.store);
    await G.api('POST', '/v1/asr', { token: tk, body: { audio, lang: 'zh' } });
    eq(lastGm().body.generation_config.transcription_config.language_codes, ['zh-Hans'], '/v1/asr lang=zh：语言代码 zh-Hans');

    // 合成：不带头的 PCM → 补 WAV 头；女声 / 男声 / 别的语言的音色和口音
    const tts = await G.api('POST', '/v1/tts', { token: tk, body: { text: 'Hello there' } });
    up = lastGm();
    const wav = tts.json && /^data:audio\/wav;base64,/.test(tts.json.url) ? Buffer.from(tts.json.url.split(',')[1], 'base64') : null;
    ok(tts.status === 200 && wav && wav.toString('ascii', 0, 4) === 'RIFF' && wav.toString('ascii', 8, 12) === 'WAVE' && wav.readUInt32LE(24) === 24000 && wav.readUInt16LE(34) === 16 && wav.readUInt32LE(40) === 4800 && wav.length === 4844,
      '/v1/tts：PCM 包成 24kHz 16 位的 WAV（data: 地址，手机 new Audio 直接放）', tts.json && tts.json.url && tts.json.url.slice(0, 40));
    const vc = x => x.body.generationConfig.speechConfig;
    ok(up.path === '/v1beta/models/gemini-3.8-flash-lite-tts:generateContent' && JSON.stringify(up.body.generationConfig.responseModalities) === '["AUDIO"]' && vc(up).voiceConfig.prebuiltVoiceConfig.voiceName === 'Aoede' && vc(up).languageCode === 'en-US' && up.body.contents[0].parts[0].text === 'Hello there',
      '/v1/tts：合成模型、女声 Jennifer → Aoede（美式）', vc(up));
    await G.api('POST', '/v1/tts', { token: tk, body: { text: 'Hello there', g: 'm' } });
    eq([vc(lastGm()).voiceConfig.prebuiltVoiceConfig.voiceName, vc(lastGm()).languageCode], ['Puck', 'en-US'], '/v1/tts 男声：Aiden → Puck（美式）');
    await G.api('POST', '/v1/tts', { token: tk, body: { text: 'こんにちは', lang: 'ja' } });
    eq([vc(lastGm()).voiceConfig.prebuiltVoiceConfig.voiceName, vc(lastGm()).languageCode], ['Kore', 'ja'], '/v1/tts lang=ja：Ono Anna → Kore，口音 ja');
    F.gmTtsMime = 'audio/wav'; F.gmTtsData = Buffer.from('RIFF....WAVEfmt ').toString('base64');
    const t2 = await G.api('POST', '/v1/tts', { token: tk, body: { text: 'Bye now' } });
    eq(t2.json.url, 'data:audio/wav;base64,' + F.gmTtsData, '/v1/tts：已经是 WAV 的原样交出去');
    F.gmTtsMime = 'audio/L16;codec=pcm;rate=24000'; F.gmTtsData = Buffer.from(new Uint8Array(4800)).toString('base64');

    // 上游出错：503 provider（带谷歌的 status），这一次不算
    const before = (await G.one('SELECT aux_n FROM usage WHERE user_id = ?1', U.me.id)).aux_n;
    const fail = await G.api('POST', '/v1/zh', { token: tk, body: { text: 'failupstream please' } });
    eq([fail.status, fail.json.error, fail.json.up], [503, 'provider', 'RESOURCE_EXHAUSTED'], 'Gemini 报错（额度用完）：503 provider，up = RESOURCE_EXHAUSTED');
    eq((await G.one('SELECT aux_n FROM usage WHERE user_id = ?1', U.me.id)).aux_n, before, '出错的那一次不算');

    // ---------- 和岛民聊天 ----------
    const npc = NPCS.byId.chef, q = 'npc=' + encodeURIComponent(npc.id) + '&g=1&ui=en&name=Kai';
    const w0 = F.gws.length;
    const c = await G.ws('/v1/talk?' + q, { first: tk });
    const ready = await c.next(m => m.type === 'ready' || m.type === 'error');
    ok(ready && ready.type === 'ready' && ready.npc === npc.id, '/v1/talk：连上 Gemini Live → ready', ready);
    const gw = F.gws[w0];
    ok(gw && gw.key === KEY && /BidiGenerateContent\?key=/.test(gw.url), 'Live 连的是 BidiGenerateContent，钥匙在服务器这边（只在连谷歌的网址里）');
    const su = gw && gw.setup, want = CORE.instructions(npc, 'Kai', { goal: 1, memory: null, level: null, ui: 'en', who: 'adult' });
    ok(su && su.model === 'models/gemini-4-live' && su.systemInstruction.parts[0].text === want && JSON.stringify(su.generationConfig.responseModalities) === '["AUDIO"]' &&
      su.realtimeInputConfig.automaticActivityDetection.disabled === true && JSON.stringify(su.inputAudioTranscription) === '{"languageCodes":["en-US"],"mode":"VERBATIM"}' && JSON.stringify(su.outputAudioTranscription) === '{}',
      'setup：gemini-4-live、人设和安全规则（talk-core 拼的，一字不差）、按住说话（手动断句）、逐字听写双方（英语课也指定英语 en-US，2026-12-21）', su && { model: su.model, rt: su.realtimeInputConfig, tx: su.inputAudioTranscription });
    const VM = { Jennifer: ['Aoede', 'en-US'], Aiden: ['Puck', 'en-US'], Mione: ['Leda', 'en-GB'] }[npc.voice];
    eq(su && [su.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, su.generationConfig.speechConfig.languageCode], VM, '音色：' + npc.voice + ' → ' + (VM && VM.join(' ')));
    const first = await c.next(m => m.type === 'npc_done');
    const cc = gw.msgs.find(m => m.clientContent);
    ok(cc && cc.clientContent.turnComplete === true && cc.clientContent.turns[0].role === 'user' && cc.clientContent.turns[0].parts[0].text === CORE.GAME_START.replace('student', 'learner') && gw.msgs.indexOf(cc) === 1,
      '岛民先开口：setupComplete 以后第一条是 clientContent（游戏的开场提示）', cc);
    eq(first && first.text, 'Hello there! What do you like?', '岛民的话（outputTranscription 一截截拼起来）→ npc_done');
    ok(c.msgs.some(m => m.type === 'audio' && m.data === 'AAAAAAAA') && c.msgs.filter(m => m.type === 'npc').map(m => m.delta).join('') === 'Hello there! What do you like?', '声音 → audio、字 → npc（一截一截）');
    ok(!JSON.stringify(c.msgs).includes('secret thoughts'), '声音模型的文字 part（可能是它「想」的）不交给手机');
    const us = c.msgs.find(m => m.type === 'usage');
    eq(us && [us.in, us.out, us.ain, us.aout], [50, 30, 20, 25], '用量照 Qwen 的样子交（in / out / 其中音频的）');

    // 太短的一段（< 0.3 秒）：整段不发，Gemini 那边连 activityStart 都没有
    const a0 = gw.acts;
    c.send({ type: 'audio', data: 'A'.repeat(2000) }); c.send({ type: 'commit' });
    await sleep(300);
    ok(gw.acts === a0 && !gw.msgs.some(m => m.realtimeInput && m.realtimeInput.audio), '不到 0.3 秒的一段：不发给 Gemini（和 session() 的规矩一样）');
    // 说一句：攒够 0.3 秒才 activityStart；松开 → activityEnd；听写比回答晚到也照样定下来
    c.send({ type: 'audio', data: 'A'.repeat(8000) });
    c.send({ type: 'audio', data: 'A'.repeat(8000) });
    c.send({ type: 'commit' });
    const you = await c.next(m => m.type === 'you', 4000);
    eq(you && you.text, F.transcript, '说话 → 最后的听写（回答以后才到也认）→ you');
    const yi = c.msgs.find(m => m.type === 'you_item');
    ok(yi && you && yi.item === you.item && c.msgs.some(m => m.type === 'you_live' && m.text === 'I like' && m.item === yi.item), '松开 → you_item；边说边出的字 → you_live；编号对得上', { yi, you });
    const ri = gw.msgs.filter(m => m.realtimeInput).map(m => Object.keys(m.realtimeInput)[0]);
    eq(ri, ['activityStart', 'audio', 'audio', 'activityEnd'], '发给 Gemini：activityStart → 两段声音 → activityEnd');
    const au = gw.msgs.find(m => m.realtimeInput && m.realtimeInput.audio);
    eq(au && au.realtimeInput.audio.mimeType, 'audio/pcm;rate=16000', '声音是 16kHz PCM');
    await c.next(m => m.type === 'npc_done' && c.msgs.filter(x => x.type === 'npc_done').length >= 2);
    // 打字：一样当 clientContent 发，前面加 Student typed:
    c.send({ type: 'text', text: 'I like dogs' });
    await c.next(m => m.type === 'npc_done' && c.msgs.filter(x => x.type === 'npc_done').length >= 3);
    ok(gw.msgs.some(m => m.clientContent && m.clientContent.turns[0].parts[0].text === 'Learner typed: I like dogs'), '打字 → clientContent「Learner typed: …」（孩子那一份是 Student typed，t-05 比）');
    // 岛民说一半，学生要开口（cancel）：这一段马上算说完，后面迟到的那截不交
    F.gmSlow = true;
    const nd = () => c.msgs.filter(x => x.type === 'npc_done').length, n0 = nd();
    c.send({ type: 'help' });
    await c.next(m => m.type === 'npc' && m.delta === 'Hello there! ' && c.msgs.filter(x => x.type === 'npc').length > 6);
    c.send({ type: 'cancel' });
    await c.next(() => nd() > n0, 2000);
    await sleep(500);
    ok(nd() === n0 + 1 && !JSON.stringify(c.msgs).includes('late bit') && !c.msgs.some(m => m.type === 'audio' && m.data === 'LATELATE'), 'cancel：这一段马上交 npc_done，Gemini 后来再发的那截不交给手机', c.msgs.slice(-4));
    F.gmSlow = false;
    const a1 = gw.acts;
    c.send({ type: 'audio', data: 'A'.repeat(16000) }); c.send({ type: 'commit' });
    await c.next(() => nd() > n0 + 1, 3000);
    ok(gw.acts === a1 + 1 && c.msgs.filter(m => m.type === 'npc_done').pop().text === 'Hello there! What do you like?', '打断以后下一句照常：activityStart（Gemini 自己打断上一段）→ 正常的回答', { acts: gw.acts - a1, last: c.msgs.slice(-6) });
    ok(!c.msgs.some(m => m.type === 'npc_done' && m.text === ''), '上一段迟到的 interrupted 不会变成一个空的 npc_done');
    // 岛民一个字没说就结束了（谷歌只给 turnComplete）：等一下照样交 npc_done，手机不会一直等
    F.gmMute = true;
    const n2 = nd();
    c.send({ type: 'text', text: 'hmm' });
    await c.next(() => nd() > n2, 4000);
    F.gmMute = false;
    ok(nd() === n2 + 1 && c.msgs.filter(m => m.type === 'npc_done').pop().text === '', '一个字没说的回答：过一会儿交一个空的 npc_done');
    c.send({ type: 'end', steps: [true, false, false] });
    const ev = await c.next(m => m.type === 'eval', 8000);
    ok(ev && ev.eval && ev.eval.praise === 'Great job', '结束 → 评价（走 Gemini 的文字模型）', ev && ev.eval);
    ok(F.gm.some(h => h.body && h.body.systemInstruction && /short, specific feedback/.test(h.body.systemInstruction.parts[0].text)), '评价的请求发到了 Gemini');
    eq((await c.done).code, 1000, '正常关闭');
    ok(!JSON.stringify(c.msgs).includes(KEY), '手机收到的东西里没有钥匙');
    const used = await until(async () => { const r = await G.one('SELECT talk_sec FROM usage WHERE user_id = ?1', U.me.id); return r && r.talk_sec > 0 && r; }, 3000);
    ok(used && used.talk_sec > 0, '照样按秒记账', used);

    // 别的语言的课：听写和口音按这门语言
    const es = COURSES.list.find(n => n.lang === 'es' && grown(n));
    const w1 = F.gws.length;
    const ce = await G.ws('/v1/talk?npc=' + encodeURIComponent(es.id) + '&ui=zh&name=Kai', { first: tk });
    await ce.next(m => m.type === 'npc_done');
    const se = F.gws[w1] && F.gws[w1].setup;
    const vEs = CORE.voiceFor(es), gEs = { Sonrisa: 'Laomedeia', Bodega: 'Achird' }[vEs];
    ok(se && JSON.stringify(se.inputAudioTranscription) === '{"languageCodes":["es"],"mode":"VERBATIM"}' && se.generationConfig.speechConfig.languageCode === 'es' && se.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName === gEs,
      '西语课的角色：听写提示 es、口音 es、音色 ' + vEs + ' → ' + gEs, se && se.generationConfig.speechConfig);
    ce.send({ type: 'end' }); await ce.done;

    // Gemini 一上来就关（钥匙不对）：手机看到出错（给家长看的原话），这段收场
    F.gmCloseWith = { code: 1008, reason: 'API key not valid. Please pass a valid API key.' };
    const cx = await G.ws('/v1/talk?' + q, { first: tk });
    const ex = await cx.next(m => m.type === 'error', 4000);
    ok(ex && ex.code === 'upstream' && /API key not valid/.test(ex.zh || ''), 'Gemini 关连接（1008 钥匙不对）：error upstream，原因带着', ex);
    ok(await cx.next(m => m.type === 'eval', 6000), '照样收场（评价）');
    F.gmCloseWith = null;
    await cx.done;
    // 连不上（升级被拒）：provider、4503
    F.refuseWs = true;
    const cr = await G.ws('/v1/talk?' + q, { first: tk });
    const er = await cr.next(m => m.type === 'error', 4000); const dr = await cr.done;
    F.refuseWs = false;
    ok(er && er.code === 'provider' && dr.code === 4503, '连不上 Gemini：provider、4503', er);

    // ---------- 口语题的实时识别 ----------
    const w2 = F.gws.length;
    const r = await G.ws('/v1/asr-rt?lang=es', { first: tk });
    r.send({ type: 'session.update', session: { turn_detection: { type: 'server_vad', silence_duration_ms: 400 }, input_audio_transcription: { language: 'fr' } } });
    for (let i = 0; i < 3; i++) r.send({ type: 'input_audio_buffer.append', audio: 'A'.repeat(3200) });
    const done = await r.next(m => m.type === 'conversation.item.input_audio_transcription.completed', 4000);
    r.send({ type: 'session.finish' });
    await sleep(300);
    const ga = F.gws[w2], sa = ga && ga.setup;
    ok(sa && sa.model === 'models/gemini-3.5-transcribe-live' && JSON.stringify(sa.generationConfig) === '{"responseModalities":["TEXT"]}' && JSON.stringify(sa.inputAudioTranscription) === '{"languageCodes":["es"],"mode":"VERBATIM"}' &&
      sa.realtimeInputConfig.automaticActivityDetection.silenceDurationMs === 400 && !sa.systemInstruction,
      '/v1/asr-rt：听写模型、只要文字、按网址的 lang 听（手机写的 fr 不看）、逐字、停 400 毫秒算一截', sa);
    const kinds = r.msgs.map(m => m.type + (m.stash ? ':' + m.stash : '') + (m.transcript ? '=' + m.transcript : ''));
    eq(kinds, ['input_audio_buffer.speech_started', 'conversation.item.input_audio_transcription.text:hello', 'conversation.item.input_audio_transcription.text:hello wor', 'conversation.item.input_audio_transcription.completed=hello world'],
      '手机收到的是 Qwen 的样子：开始说话 → 中间结果（stash）→ 定下来的一截（completed）');
    ok(done && ga.msgs.filter(m => m.realtimeInput && m.realtimeInput.audio).length === 3 && ga.streamEnd === true, '声音原样送过去；session.finish → audioStreamEnd');
    const asrN = (await G.one('SELECT asr_n FROM usage WHERE user_id = ?1', U.me.id)).asr_n;
    ok(asrN >= 3, '一次实时识别照样算一次识别', asrN);

    // ---------- M：阿里云照旧，只有未成年账号走 Gemini ----------
    const ad = await C.signup(M, { age: 'adult' }), teen = await C.signup(M, { age: 'teen' });
    g0 = F.gm.length; h0 = F.http.length;
    await M.api('POST', '/v1/zh', { token: ad.token, body: { text: 'Hello!' } });
    ok(F.http.length === h0 + 1 && F.gm.length === g0 && F.http[h0].body.model === 'qwen-plus', 'AI_PROVIDER_UNDER18=gemini：成人账号照旧走阿里云');
    await M.api('POST', '/v1/zh', { token: teen.token, body: { text: 'Hello!' } });
    ok(F.http.length === h0 + 1 && F.gm.length === g0 + 1, '青少年账号走 Gemini');
    const wq = F.ws.length, wg = F.gws.length;
    const ct = await M.ws('/v1/talk?' + q, { first: teen.token });
    await ct.next(m => m.type === 'npc_done');
    ok(F.gws.length === wg + 1 && F.ws.length === wq, '青少年账号的聊天也走 Gemini Live');
    ct.send({ type: 'end' }); await ct.done;

    // ---------- 交给哪家处理：/v1/health、/v1/me 的 ai（App 的隐私要点按它写）、家长同意页 ----------
    eq((await G.api('GET', '/v1/health')).json.ai, 'gemini', 'AI_PROVIDER=gemini：/v1/health 的 ai 是 gemini');
    eq((await G.api('GET', '/v1/me', { token: tk })).json.ai, 'gemini', '/v1/me 的 ai 是 gemini');
    eq([(await M.api('GET', '/v1/health')).json.ai, (await M.api('GET', '/v1/me', { token: ad.token })).json.ai, (await M.api('GET', '/v1/me', { token: teen.token })).json.ai], ['dashscope', 'dashscope', 'gemini'],
      'AI_PROVIDER_UNDER18=gemini：health 说的是成人用的那家，/v1/me 按这个账号的年龄段');
    for (const [W, name] of [[G, 'gemini'], [M, 'UNDER18=gemini']]) {
      const kid = await C.signup(W, { age: 'child', ui: 'zh' }), parent = C.uniq('parent'), n0 = F.mails.length;
      await W.api('POST', '/v1/consent/request', { token: kid.token, body: { parentEmail: parent } });
      const mail = F.mails.slice(n0).find(m => m.to[0] === parent);
      const page = await W.api('GET', new URL(/(https?:\/\/\S+\/v1\/consent\/c\/[A-Za-z0-9_-]{43})/.exec(mail.text)[1]).pathname);
      ok(page.status === 200 && /Google, Gemini API/.test(page.text) && /谷歌 Gemini API/.test(page.text) && !/Alibaba|阿里云/.test(page.text), name + '：家长同意页写的是谷歌，不提阿里云', page.status);
    }

    // ---------- N：选了 Gemini 却没放钥匙：503 unavailable，别悄悄用阿里云 ----------
    const nU = await C.signup(N, { age: 'adult' });
    h0 = F.http.length;
    const nz = await N.api('POST', '/v1/zh', { token: nU.token, body: { text: 'Hello!' } });
    ok(nz.status === 503 && nz.json.error === 'unavailable' && nz.json.what === 'gm' && F.http.length === h0, 'AI_PROVIDER=gemini 没有 GEMINI_API_KEY：503 unavailable（what gm），不去连阿里云', nz.json);
  } finally {
    await Promise.all([G.dispose(), M.dispose(), N.dispose()]);
  }
}
