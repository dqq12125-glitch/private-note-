// 测试用的假上游：一个本机 HTTP + WebSocket 服务，同时扮演
// - 阿里云百炼（chat/completions、语音合成、实时语音 / 实时识别的 WebSocket）：记下服务器发了什么，回事先写好的事件
// - Resend（发邮件）：邮件不发出去，存在 mails 里给测试读登录码、同意链接
// - Apple（JWKS、/auth/token、/auth/revoke）
// - Gemini（AI_PROVIDER = gemini：generateContent、interactions、Live 的 WebSocket），t-16 用
// 测试里不会有任何请求出这台电脑
import http from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { WebSocketServer } = require('ws');
const GM_WS = '/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

export async function startFakes(o) {
  const F = { http: [], ws: [], mails: [], apple: [], refuseWs: false, transcript: 'I like apples very much.', jwks: o.jwks, n: 0,
    // 假 Gemini：gm 文字 / 合成 / 听写的请求，gws 实时连接；gmHeard 听写一整段的结果；gmTtsMime / gmTtsData 合成回来的声音（默认不带头的 PCM）；
    // gmCloseWith = { code, reason } 收到 setup 就这样关（装成钥匙不对）；gmSlow 回答说一半停住（测 cancel）；gmMute 一个字不说就 turnComplete
    gm: [], gws: [], gmHeard: 'I like apples', gmTtsMime: 'audio/L16;codec=pcm;rate=24000', gmTtsData: Buffer.from(new Uint8Array(4800)).toString('base64'), gmCloseWith: null, gmSlow: false, gmMute: false };
  const readBody = req => new Promise(res => { let b = ''; req.on('data', d => (b += d)); req.on('end', () => res(b)); });
  const send = (res, code, obj, type) => { res.writeHead(code, { 'Content-Type': type || 'application/json' }); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
  const chat = content => ({ id: 'c' + (++F.n), choices: [{ message: { role: 'assistant', content } }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
  // 文字模型按系统提示词回事先写好的话（阿里云和 Gemini 两个假的共用）
  const replyFor = sys => {
    // 为你出的题（/v1/gen、/gen）：回 F.genReply（测试先设好的一段 JSON 文字；没设 = 一句不是 JSON 的话）
    if (/write short practice sentences/.test(sys)) return F.genReply != null ? F.genReply : 'sorry, no sentences today';
    if (/打勾/.test(sys)) return '{"done":[1,3]}';
    if (/level check/.test(sys)) return '{"score":2}';
    if (/打分|(口语|练习的)对话写反馈|gentle, encouraging feedback|specific feedback/.test(sys)) return JSON.stringify({ steps: [true, true, true], done: true, stars: 3, praise: 'Great job', tips: [], memory: ['likes apples'], concern: false, concernWhy: '' });
    if (/翻译/.test(sys)) return '你好';
    return 'Say "apple" clearly.';
  };

  const srv = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'), raw = await readBody(req);
    let body = null; try { body = JSON.parse(raw); } catch (e) {}
    const rec = { path: u.pathname, method: req.method, headers: req.headers, body, raw };
    if (u.pathname === '/compatible-mode/v1/chat/completions') {
      F.http.push(rec);
      if (raw.includes('failupstream')) return send(res, 500, { code: 'Throttling', message: 'fake failure' });
      const sys = String((body.messages[0] && body.messages[0].content) || '');
      if (body.model === o.asrModel) return send(res, 200, chat('I like apples'));
      return send(res, 200, chat(replyFor(sys)));
    }
    // ---- 假 Gemini（AI_PROVIDER = gemini，t-16）：generateContent（文字 / 合成）、interactions（听写一整段）；钥匙在 x-goog-api-key ----
    const gmm = /^\/v1beta\/models\/([^/:]+):generateContent$/.exec(u.pathname);
    if (gmm || u.pathname === '/v1beta/interactions') {
      F.gm.push(Object.assign(rec, { model: gmm ? gmm[1] : body && body.model }));
      if (raw.includes('failupstream')) return send(res, 429, { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'fake quota' } });
      if (!gmm) return send(res, 200, { id: 'ix' + (++F.n), steps: [{ type: 'user_input', content: [{ type: 'audio', mime_type: 'audio/wav' }] }, { type: 'model_output', content: [{ type: 'text', text: F.gmHeard }] }] });
      const gc = (body && body.generationConfig) || {};
      if ((gc.responseModalities || []).includes('AUDIO')) return send(res, 200, { candidates: [{ content: { role: 'model', parts: [{ inlineData: { mimeType: F.gmTtsMime, data: F.gmTtsData } }] } }] });
      const sys = String((body.systemInstruction && body.systemInstruction.parts && body.systemInstruction.parts.map(x => x.text).join('\n')) || '');
      // F.gmBlock（正则）：系统提示对得上的请求当成「内容不安全」拦下来，谷歌这时不给 candidates（t-19）
      if (F.gmBlock && F.gmBlock.test(sys)) return send(res, 200, { promptFeedback: { blockReason: 'SAFETY' } });
      // 想（thought）的那段不该交给 talk-core 去解析
      return send(res, 200, { candidates: [{ content: { role: 'model', parts: [{ text: '(thinking it over)', thought: true }, { text: replyFor(sys) }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 6, thoughtsTokenCount: 3 } });
    }
    if (u.pathname === '/api/v1/services/aigc/multimodal-generation/generation') {
      F.http.push(rec);
      return send(res, 200, { output: { audio: { url: 'http://dashscope-result.example/audio.wav' } }, request_id: 'r1' });
    }
    if (u.pathname === '/resend/emails') {
      F.mails.push({ auth: req.headers.authorization, ...body });
      return send(res, 200, { id: 'm' + F.mails.length });
    }
    if (u.pathname === '/apple/auth/keys') return send(res, 200, F.jwks);
    if (u.pathname === '/apple/auth/token' || u.pathname === '/apple/auth/revoke') {
      const form = Object.fromEntries(new URLSearchParams(raw));
      F.apple.push({ path: u.pathname, form });
      if (u.pathname === '/apple/auth/token') return send(res, 200, { access_token: 'at_' + form.code, refresh_token: 'rt_' + form.code, token_type: 'bearer', expires_in: 3600 });
      return send(res, 200, '');
    }
    send(res, 404, { error: 'fake: no route ' + u.pathname });
  });

  // 假的实时语音 / 实时识别
  const wss = new WebSocketServer({ noServer: true });
  srv.on('upgrade', (req, socket, head) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === GM_WS) {
      if (F.refuseWs) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }
      return wss.handleUpgrade(req, socket, head, ws => gemini(ws, req, u));
    }
    if (u.pathname !== '/api-ws/v1/realtime' || F.refuseWs) { socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n'); socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, ws => {
      const c = { url: req.url, model: u.searchParams.get('model'), auth: req.headers.authorization, msgs: [], closed: false, ws };
      F.ws.push(c);
      const out = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
      let item = 0, resp = 0;
      ws.on('message', d => {
        let m; try { m = JSON.parse(d); } catch (e) { return; }
        c.msgs.push(m);
        const asr = c.model === o.asrRtModel;
        if (m.type === 'session.update') out({ type: 'session.updated' });
        else if (m.type === 'response.create') {
          const id = 'resp_' + (++resp);
          out({ type: 'response.audio_transcript.delta', delta: 'Hello there! ' });
          out({ type: 'response.audio.delta', delta: 'AAAAAAAA' });
          out({ type: 'response.audio_transcript.delta', delta: 'What do you like?' });
          out({ type: 'response.done', response: { id, usage: { input_tokens: 50, output_tokens: 30, input_tokens_details: { audio_tokens: 20 }, output_tokens_details: { audio_tokens: 25 } } } });
        } else if (m.type === 'input_audio_buffer.append' && asr) {
          out({ type: 'conversation.item.input_audio_transcription.text', text: 'hello', stash: ' world' });
        } else if (m.type === 'input_audio_buffer.commit') {
          const id = 'item_' + (++item);
          out({ type: 'input_audio_buffer.committed', item_id: id });
          out({ type: 'conversation.item.input_audio_transcription.completed', item_id: id, transcript: F.transcript });
        } else if (m.type === 'session.finish') {
          out({ type: 'conversation.item.input_audio_transcription.completed', item_id: 'a1', transcript: 'hello world' });
          out({ type: 'session.finished' });
          setTimeout(() => ws.close(), 20);
        }
      });
      ws.on('close', () => { c.closed = true; });
    });
  });
  // 假的 Gemini Live（BidiGenerateContent）：先 setup → setupComplete（用二进制帧发，谷歌有时这样）；
  // 听写模型（名字里有 transcribe）：第 1、2 段声音回中间结果，第 3 段回定下来的一截；
  // 聊天模型：clientContent / activityEnd 以后回一段（字、声音、一段「想」的文字、用量、generationComplete、turnComplete），
  // 学生那段的最后听写比回答晚到（文档说先后不保证）
  function gemini(ws, req, u) {
    const c = { url: req.url, key: u.searchParams.get('key'), msgs: [], setup: null, closed: false, ws, audio: 0, acts: 0, ends: 0 };
    F.gws.push(c);
    const out = (m, bin) => { if (ws.readyState === 1) ws.send(bin ? Buffer.from(JSON.stringify(m)) : JSON.stringify(m)); };
    let slow = false;
    const answer = () => {
      if (F.gmMute) { out({ serverContent: { turnComplete: true } }); return; }
      out({ serverContent: { outputTranscription: { text: 'Hello there! ' } } });
      out({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'AAAAAAAA' } }, { text: 'secret thoughts' }] } } }, true);
      if (F.gmSlow) {   // 说一半停住；0.3 秒后再来一截（被 cancel 以后这截不该交给手机）
        slow = true;
        setTimeout(() => { if (!slow) return; out({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: 'LATELATE' } }] } } }); out({ serverContent: { outputTranscription: { text: ' and a late bit' } } }); }, 300);
        return;
      }
      out({ serverContent: { outputTranscription: { text: 'What do you like?' } } });
      out({ usageMetadata: { promptTokenCount: 50, responseTokenCount: 30, promptTokensDetails: [{ modality: 'TEXT', tokenCount: 30 }, { modality: 'AUDIO', tokenCount: 20 }], responseTokensDetails: [{ modality: 'AUDIO', tokenCount: 25 }] } });
      out({ serverContent: { generationComplete: true } });
      out({ serverContent: { turnComplete: true } });
    };
    ws.on('message', d => {
      let m; try { m = JSON.parse(String(d)); } catch (e) { return; }
      c.msgs.push(m);
      if (m.setup) {
        c.setup = m.setup;
        if (F.gmCloseWith) return ws.close(F.gmCloseWith.code, F.gmCloseWith.reason);
        return out({ setupComplete: {} }, true);
      }
      const ri = m.realtimeInput;
      if (/transcribe/.test((c.setup && c.setup.model) || '')) {
        if (ri && ri.audio) {
          c.audio++;
          if (c.audio === 1) out({ serverContent: { interimInputTranscription: { text: 'hello' } } });
          else if (c.audio === 2) out({ serverContent: { interimInputTranscription: { text: 'hello wor' } } });
          else if (c.audio === 3) out({ serverContent: { inputTranscription: { text: 'hello world' } } }, true);
        }
        if (ri && ri.audioStreamEnd) c.streamEnd = true;
        return;
      }
      if (m.clientContent && m.clientContent.turnComplete) answer();
      else if (ri && ri.activityStart) { c.acts++; if (slow) { slow = false; out({ serverContent: { interrupted: true } }); } }
      else if (ri && ri.audio) { c.audio++; if (c.audio === 1) out({ serverContent: { interimInputTranscription: { text: 'I like' } } }); }
      else if (ri && ri.activityEnd) { c.ends++; answer(); setTimeout(() => out({ serverContent: { inputTranscription: { text: F.transcript } } }), 60); }
    });
    ws.on('close', () => { c.closed = true; });
  }
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  F.url = 'http://127.0.0.1:' + srv.address().port;
  F.close = () => new Promise(r => { wss.clients.forEach(c => c.terminate()); srv.close(() => r()); });
  return F;
}
