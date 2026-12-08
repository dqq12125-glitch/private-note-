// 换成 Gemini 之前的实测（**会花钱：用的是回声岛那把 Gemini 钥匙；按标价跑一遍约 0.05–0.15 美元，跑之前先问老板**）
//   cd cloud && node scripts/live-gemini.mjs [text tts asr rt talk]      不写 = 全部
// 做法和 live-talk.mjs 一样：本机起一份和线上一样的服务器程序（Miniflare + wrangler 打出来的 dist/index.js），
// AI_PROVIDER=gemini、上游接真的谷歌；邮件用假的（读登录码）。App 那边不用动——这里打的就是 App 打的接口。
//   text：/v1/tip、/v1/zh（西语 → 中文）、/v1/steps、/v1/gen（文字模型，JSON 回答、thinking）
//   tts ：英语女声 / 男声、西语、日语各合成一句（音色、口音、languageCode 认不认）→ 存 dist/live-gemini/*.wav
//   asr ：把合成出来的四句转成 16 kHz 再整段识别（transcription 的回答长什么样、zh-Hans 这种语言代码认不认）
//   rt  ：英语、西语各一句按真实速度送进 /v1/asr-rt（中间结果是不是累积的、多久出最后的字）
//   talk：英语岛民聊一段：开口 → 学习者说三句（合成的声音当麦克风）→ 打一句字 → 帮帮我 → 结束拿评语。
//         每一轮的用量（token）都打出来——看谷歌是不是每一轮把前面的对话再算一遍钱——再按标价折成每分钟多少钱
// 钥匙：只在这个进程里读（ECHO_GM_KEY_FILE，默认 D:/Claude/tools/echo-relay/gemini-key.env，一行 GEMINI_API_KEY=…；
// 老板用 tools/cloud-secrets-dialog.ps1 第 ⑤ 栏放钥匙时勾上「同时存一份到本机」就有），不打印、不写别的文件；输出里出现钥匙一律换成 ***。
// 遇到 402 / 429（钱用完、超了速度）立刻停，不重试。PATH 里要有 ffmpeg。结果另存 dist/live-gemini/result.json。
// 先不花钱试一遍这个脚本本身：GM_FAKE=1 node scripts/live-gemini.mjs（上游换成测试里的假谷歌，不读钥匙）。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { startWorker, CLOUD } from '../test/lib.js';
import { startFakes } from '../test/fakes.js';
const OUT = path.join(CLOUD, 'dist', 'live-gemini');
fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.argv.slice(2);
const want = k => !ONLY.length || ONLY.includes(k);
const FAKE = process.env.GM_FAKE === '1';
const KF = process.env.ECHO_GM_KEY_FILE || 'D:/Claude/tools/echo-relay/gemini-key.env';
const km = FAKE ? [0, 'gm-fake-key-0123456789abc'] : fs.existsSync(KF) && /^\s*GEMINI_API_KEY\s*=\s*["']?([^\s"']+)["']?\s*$/m.exec(fs.readFileSync(KF, 'utf8'));
if (!km || km[1].length < 20) { console.log('✗ 没找到 Gemini 钥匙（' + KF + ' 里要有一行 GEMINI_API_KEY=…；不打印内容）'); process.exit(2); }
const KEY = km[1], scrub = s => String(s).split(KEY).join('***');
// 标价（美元 / 百万 token，2026-12 AI Studio 的价格页）：Live 文字进 0.75、声音进 3、文字出 4.5、声音出 12
const PRICE = { tin: 0.75, ain: 3, tout: 4.5, aout: 12 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const wav16 = (inFile, outFile) => { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', inFile, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', outFile]); return fs.readFileSync(outFile); };
const pcmOf = wav => { const i = wav.indexOf(Buffer.from('data')); return wav.subarray(i + 8); };
const wavOf = (pcm, rate) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); return Buffer.concat([h, pcm]); };
const norm = s => String(s || '').toLowerCase().normalize('NFKC').replace(/[\s.,!?¿¡。、，！？「」“”"'’…·-]/g, '');
const R = { at: new Date().toISOString(), steps: [] };
const log = (k, o) => { R.steps.push(Object.assign({ k }, o)); console.log(scrub(k + ' ' + JSON.stringify(o)).slice(0, 700)); };
let stop = false;
const guard = (r, what) => { if (r.status === 503 && /\b(402|429|RESOURCE_EXHAUSTED|PERMISSION_DENIED)\b/.test(r.text || '')) { console.log('✗ ' + what + '：谷歌说钱 / 额度 / 权限不够（' + scrub(r.text).slice(0, 200) + '），停下，不重试'); stop = true; } return r; };

(async () => {
  const bin = path.join(CLOUD, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
  execFileSync(process.execPath, [bin, 'deploy', '--dry-run', '--outdir', 'dist'], { cwd: CLOUD, stdio: 'pipe', env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false', CI: '1', NO_UPDATE_NOTIFIER: '1' }) });
  const F = await startFakes({ jwks: { keys: [] }, asrModel: 'x', asrRtModel: 'x' });
  if (FAKE) F.gmTtsData = Buffer.alloc(72000).toString('base64');   // 假谷歌合成 1.5 秒（默认 0.1 秒，太短的一段聊天里不算一句）
  const A = await startWorker(path.join(CLOUD, 'dist', 'index.js'), {
    ENVIRONMENT: 'test', TEST_HOOKS: '1', AUTH_PEPPER: 'live-test-pepper',
    AI_PROVIDER: 'gemini', GEMINI_API_KEY: KEY,
    ...(FAKE ? { GM_HTTP_BASE: F.url, GM_WS_BASE: F.url.replace(/^http/, 'ws') } : {}),
    ...['GM_TALK_MODEL', 'GM_ASR_MODEL', 'GM_ASR_RT_MODEL', 'GM_EVAL_MODEL', 'GM_TTS_MODEL', 'GM_VOICES', 'GM_LANGS', 'GM_THINKING', 'GM_TX_MODE', 'GM_TTS_LANG'].reduce((o, k) => (process.env[k] ? Object.assign(o, { [k]: process.env[k] }) : o), {}),
    EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_fake_key', RESEND_API_URL: F.url + '/resend/emails', EMAIL_FROM: 'Echo Island <noreply@example.test>',
    RATE: JSON.stringify({ emailPerAddrHour: 3, emailPerIpHour: 10000, signinPerIpHour: 10000, reportPerUserDay: 3, consentPerUserDay: 5 }),
  }, { RL_AI_USER: 1000, RL_AI_IP: 100000, RL_WS_USER: 1000 });
  const email = 'live-' + Date.now().toString(36) + '@example.test';
  await A.api('POST', '/v1/auth/email/start', { body: { email } });
  const code = /\b(\d{6})\b/.exec(F.mails[F.mails.length - 1].text)[1];
  const tk = (await A.api('POST', '/v1/auth/email/verify', { body: { email, code } })).json.token;
  await A.api('PATCH', '/v1/me', { token: tk, body: { ageGroup: 'adult' } });
  const call = async (what, p, body) => { const t0 = Date.now(); const r = guard(await A.api('POST', p, { token: tk, body }), what); log(what, { st: r.status, ms: Date.now() - t0, out: r.status === 200 ? r.json : scrub(r.text).slice(0, 300) }); return r; };

  // ---------- 文字 ----------
  if (want('text') && !stop) {
    await call('tip', '/v1/tip', { target: 'I like apples very much.', heard: 'I like apple very much.', ui: 'zh' });
    if (!stop) await call('zh(es)', '/v1/zh', { text: '¿De dónde eres? Yo soy de Sevilla.', lang: 'es', ui: 'zh' });
    if (!stop) await call('steps', '/v1/steps', { npc: 'mom', g: 0, ui: 'zh', turns: [{ who: 'npc', text: 'Hi! What fruit do you like?' }, { who: 'you', text: 'I like apples very much.' }] });
    if (!stop) await call('gen', '/v1/gen', { band: 1, ui: 'zh', focus: [{ t: 'apple', m: '苹果', why: 'weak' }, { t: 'library', m: '图书馆', why: 'new' }, { t: 'happy', m: '高兴的', why: 'weak' }] });
  }

  // ---------- 合成 + 整段识别 + 实时识别 ----------
  const CL = [
    { k: 'en-f', text: 'I like apples very much.', body: { text: 'I like apples very much.', g: 'f' } },
    { k: 'en-m', text: 'Where is the library?', body: { text: 'Where is the library?', g: 'm' } },
    { k: 'es-f', text: '¿Dónde está el faro?', lang: 'es', body: { text: '¿Dónde está el faro?', g: 'f', lang: 'es' } },
    { k: 'ja-f', text: '図書館はどこですか？', lang: 'ja', body: { text: '図書館はどこですか？', g: 'f', lang: 'ja' } },
    { k: 'zh-f', text: '我想喝一杯水。', lang: 'zh', body: { text: '我想喝一杯水。', g: 'f', lang: 'zh' } },
  ];
  const clips = {};
  if ((want('tts') || want('asr') || want('rt') || want('talk')) && !stop) {
    for (const c of CL) {
      if (stop) break;
      // 没点名要测合成、上次合成好的还在：直接用（合成每分钟能叫几次有上限，2026-12-09 实测一分钟里第 6 次就被挡了）
      const f16 = path.join(OUT, 'tts-' + c.k + '.16k.wav');
      if (!want('tts') && fs.existsSync(f16)) { clips[c.k] = pcmOf(fs.readFileSync(f16)); continue; }
      const t0 = Date.now(), r = guard(await A.api('POST', '/v1/tts', { token: tk, body: c.body }), 'tts ' + c.k);
      if (r.status !== 200) { log('tts ' + c.k, { st: r.status, err: scrub(r.text).slice(0, 300) }); continue; }
      const buf = Buffer.from(await (await fetch(r.json.url)).arrayBuffer()), f0 = path.join(OUT, 'tts-' + c.k + '.wav');
      fs.writeFileSync(f0, buf);
      clips[c.k] = pcmOf(wav16(f0, path.join(OUT, 'tts-' + c.k + '.16k.wav')));
      log('tts ' + c.k, { st: 200, ms: Date.now() - t0, kind: r.json.url.slice(0, 22), bytes: buf.length, sec: +(clips[c.k].length / 32000).toFixed(1) });
    }
  }
  if (want('asr') && !stop) {
    for (const c of CL) {
      if (stop || !clips[c.k]) continue;
      const t0 = Date.now(), body = { audio: wavOf(clips[c.k], 16000).toString('base64') };
      if (c.lang) body.lang = c.lang;
      const r = guard(await A.api('POST', '/v1/asr', { token: tk, body }), 'asr ' + c.k);
      log('asr ' + c.k, { st: r.status, ms: Date.now() - t0, heard: r.json && r.json.text, same: r.status === 200 && norm(r.json.text) === norm(c.text), err: r.status === 200 ? undefined : scrub(r.text).slice(0, 300) });
    }
  }
  if (want('rt') && !stop) {
    for (const c of CL.filter(x => ['en-f', 'es-f'].includes(x.k))) {
      if (stop || !clips[c.k]) continue;
      const w = await A.ws('/v1/asr-rt' + (c.lang ? '?lang=' + c.lang : ''), { first: tk });
      w.send({ type: 'session.update', session: { turn_detection: { type: 'server_vad', silence_duration_ms: 600 } } });
      const t0 = Date.now(), pcm = Buffer.concat([clips[c.k], Buffer.alloc(32000)]);   // 后面补 1 秒静音
      let firstMs = null;
      w.ws.on('message', d => { if (firstMs === null && /transcription\.text/.test(String(d))) firstMs = Date.now() - t0; });
      for (let p = 0; p < pcm.length; p += 3200) { w.send({ type: 'input_audio_buffer.append', audio: pcm.subarray(p, p + 3200).toString('base64') }); await sleep(100); }
      const sent = Date.now();
      const done = await w.next(m => m.type === 'conversation.item.input_audio_transcription.completed' || m.type === 'error', 8000);
      w.send({ type: 'session.finish' }); await sleep(300); w.close();
      const mid = w.msgs.filter(m => m.type === 'conversation.item.input_audio_transcription.text').map(m => m.stash);
      log('rt ' + c.k, { firstTextMs: firstMs, speechSec: +(clips[c.k].length / 32000).toFixed(1), mids: mid.slice(0, 8), final: done && (done.transcript || done.error), afterSpeechMs: done ? Date.now() - sent : null, totalMs: Date.now() - t0 });
    }
  }

  // ---------- 和岛民聊一段 ----------
  if (want('talk') && !stop) {
    const says = ['en-f', 'en-m'].map(k => clips[k]).filter(Boolean);
    const c = await A.ws('/v1/talk?npc=mom&name=Coco&g=0&lv=1&ui=zh', { first: tk });
    const t0 = Date.now();
    let audio = [], n = 0;
    c.ws.on('message', d => { let m; try { m = JSON.parse(String(d)); } catch (e) { return; } if (m.type === 'audio' && m.data) audio.push(Buffer.from(m.data, 'base64')); });
    const nDone = () => c.msgs.filter(m => m.type === 'npc_done').length;
    // k0：从第几个 npc_done 算起（说完一句以后，回答可能比最后的听写先到，所以要在 commit 之前记下）
    const npcSays = async (what, k0) => {
      const k = k0 == null ? nDone() : k0, s0 = Date.now();
      const m = await c.next(x => (x.type === 'npc_done' && c.msgs.filter(y => y.type === 'npc_done').indexOf(x) >= k) || x.type === 'error', 25000);
      await sleep(300);
      const b = Buffer.concat(audio); audio = []; if (b.length) fs.writeFileSync(path.join(OUT, 'talk-' + (++n) + '.wav'), wavOf(b, 24000));
      const us = c.msgs.filter(x => x.type === 'usage').pop();
      log('talk ' + what, m && m.type !== 'error' ? { ms: Date.now() - s0, sec: +(b.length / 48000).toFixed(1), text: m.text, usage: us } : { err: m ? scrub(JSON.stringify(m)).slice(0, 300) : '25 秒没回' });
      if (m && m.type === 'error') stop = true;
      return m && m.text;
    };
    const ready = await c.next(m => m.type === 'ready' || m.type === 'error', 15000);
    if (!ready || ready.type === 'error') { log('talk 连接', { err: ready ? scrub(JSON.stringify(ready)).slice(0, 300) : '15 秒没连上' }); }
    else {
      await npcSays('开口');
      for (let i = 0; i < 3 && !stop; i++) {
        const pcm = says[i % says.length]; if (!pcm) break;
        for (let p = 0; p < pcm.length; p += 3200) { c.send({ type: 'audio', data: pcm.subarray(p, p + 3200).toString('base64') }); await sleep(100); }
        const k = c.msgs.filter(m => m.type === 'you').length, kd = nDone();
        c.send({ type: 'commit' });
        const you = await c.next(x => x.type === 'you' && c.msgs.filter(y => y.type === 'you').indexOf(x) >= k, 12000);
        log('talk 学习者', { heard: you ? you.text : null, live: c.msgs.filter(m => m.type === 'you_live').slice(-1).map(m => m.text)[0] });
        await npcSays('回答 ' + (i + 1), kd);
      }
      if (!stop) { c.send({ type: 'text', text: 'My friend is very kind.' }); await npcSays('打字以后'); }
      if (!stop) { c.send({ type: 'help' }); await npcSays('帮帮我'); }
      c.send({ type: 'end', steps: [] });
      const ev = await c.next(m => m.type === 'eval' || m.type === 'error', 30000);
      log('talk 评语', { ev: ev ? scrub(JSON.stringify(ev.eval || ev)).slice(0, 600) : '30 秒没等到' });
    }
    const sec = (Date.now() - t0) / 1000;
    const us = c.msgs.filter(m => m.type === 'usage');
    c.close(); await sleep(500);
    // 用量：talk-core 每一段回答交一次（in / out 是总数，ain / aout 是其中声音的）。每一轮的 in 要是越来越大，就是谷歌把前面的对话每一轮都再算一遍
    const sum = us.reduce((a, m) => ({ in: a.in + (m.in | 0), out: a.out + (m.out | 0), ain: a.ain + (m.ain | 0), aout: a.aout + (m.aout | 0) }), { in: 0, out: 0, ain: 0, aout: 0 });
    const cost = ((sum.in - sum.ain) * PRICE.tin + sum.ain * PRICE.ain + (sum.out - sum.aout) * PRICE.tout + sum.aout * PRICE.aout) / 1e6;
    log('talk 用量', { perTurn: us.map(m => [m.in, m.ain, m.out, m.aout]), sum, sec: +sec.toFixed(0), usd: +cost.toFixed(4), usdPerMin: sec ? +(cost / sec * 60).toFixed(4) : null });
  }
  fs.writeFileSync(path.join(OUT, 'result.json'), scrub(JSON.stringify(R, null, 1)));
  await A.dispose(); await F.close();
  process.exit(stop ? 3 : 0);
})().catch(e => { console.log('✗ 没跑起来：' + scrub(e && e.stack || e)); process.exit(1); });
