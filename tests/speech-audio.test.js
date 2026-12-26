// 离线复现。从课内原声做假麦克风，运行网页自己的采集小程序和 listenOnce。
// 只替换设备、时钟和手机回调，拦下 speechFeed 实收字节。--save 保存送识别的声音和量表。
'use strict';
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'), dir = path.join(root, 'art/speech');
const save = process.argv.includes('--save');
const sources = {
  en: ['en-US', '1g1hrck 19gk007 b417gw kmptqb w3xmxt 9h3m6y 1w926k 1j2tz8z 16h6pn3 xt6bwh'],
  es: ['es-MX', '1iexxs0 16pj4np jm6ssb 19hmr26 zcc6kh mo57xq sdwpve g965jd rly9m6 tfubg9'],
  ja: ['ja-JP', '1cxl1yd 1eq27mu 13rspji 1uzpipr 1008dr7 1r9znxl 1fb71uv 1eet8m0 111qhgj jhr23o'],
  zh: ['zh-CN', '1asyirl 11rdew3 1rkyvqp 1dl46f0 wuj5qy u8esrr drcl8e 157ipui 1sj4nwr r8vh8r'],
};
const names = ['抢说', '小声', '回声', '旁人', '风扇', '马路', '慢读停顿', '轻尾', '窄带', '按停'];
// 从真实原声确定首尾。静音边界取首尾峰值的 1%，各保留 10 毫秒。
async function trial({ i, apple, src, bg, patient = false, revise = false }) {
  const T = window.EchoTalk, rate = [48000,44100,16000,48000,44100,16000,48000,44100,8000,16000][i];
  const decode = async b => {
    const ctx = new OfflineAudioContext(1, 1, rate);
    const f = (await ctx.decodeAudioData(Uint8Array.from(atob(b), c => c.charCodeAt()).buffer)).getChannelData(0);
    const peak = f.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    const sound = x => Math.abs(x) > peak / 100;
    return f.slice(Math.max(0, f.findIndex(sound) - rate / 100), f.findLastIndex(sound) + rate / 100).map(x => x / peak);
  };
  let a = await decode(src);
  let b = await decode(bg);
  if (i === 6) {
    // 用完整短句接第二句，不在音节中间切。
    // 放慢到原速的 85%，简单插值也会降低音高。
    const stretch = x => Float32Array.from({ length: Math.floor(x.length / .85) }, (_, k) => {
      const p = k * .85, j = Math.floor(p);
      return x[j] + ((x[j + 1] || 0) - x[j]) * (p - j);
    });
    a = stretch(a); b = stretch(b);
    const slow = new Float32Array(a.length + rate * 1.5 + b.length);
    slow.set(a); slow.set(b, a.length + rate * 1.5); a = slow;
  }
  const lead = i ? Math.round(rate * .32) : 0, end = (lead + a.length) * 1000 / rate;
  let seed = 47, wind = 0;
  const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2147483648 - 1;
  const input = new Float32Array(10 * rate);
  for (let k = 0; k < input.length; k++) {
    const j = k - lead, t = k / rate;
    let gain = i === 1 ? .05 : .68;
    if (i === 7) gain *= Math.min(1, .055 + (a.length - j) / (.45 * rate));
    let x = (a[j] || 0) * gain + rnd() * .001;
    if (i === 2) x += .24 * (a[j - rate * .16] || 0);
    if (i === 3) x += .18 * (b[k] || 0);
    if (i === 4) x += .034 * Math.sin(2 * Math.PI * 95 * t) + .009 * rnd();
    if (i === 5) { wind = wind * .97 + rnd() * .008; x += wind * (.55 + .45 * Math.cos(4 * t)); }
    input[k] = x;
  }
  let now = 100, uid = 0, node, sid, finish, result, voice = false, quiet = 0, last = '', start;
  const timers = new Map(), pcm = [];
  const schedule = (f, ms, interval) => { timers.set(++uid, { at: now + ms, f, interval }); return uid; };
  const event = d => window.dispatchEvent(new CustomEvent('echo-speech', { detail: { sid, ...d } }));
  const globals = ['AudioContext','AudioWorkletNode','setTimeout','clearTimeout','setInterval','clearInterval','EchoNative','ECHO_IOS'];
  const prior = Object.fromEntries(globals.map(x => [x, window[x]]));
  const md = navigator.mediaDevices, get = md.getUserMedia;
  try {
    window.ECHO_IOS = 1;
    window.EchoNative = {
      speechState(id) { window.__echoNative(id, 'ok', JSON.stringify({ auth: 'authorized', onDevice: true })); },
      speechStart(id, json) {
        sid = id; start = JSON.parse(json);
        setTimeout(() => window.__echoNative(id, 'ok', '{"engine":"SpeechAnalyzer","fin":true}'), i ? 20 : 480);
      },
      speechFeed(id, data) {
        if (id !== sid || finish) throw Error('编号或顺序有误');
        if (!data) {
          finish = now;
          setTimeout(() => event({ kind: 'final', text: last }), 80);
          return;
        }
        pcm.push(data);
        // 照 Swift 的 VoiceMeter 量每包送达的 PCM。
        const f = new Int16Array(Uint8Array.from(atob(data), c => c.charCodeAt()).buffer);
        const loud = Math.sqrt(f.reduce((s, v) => s + v * v, 0) / f.length) >= .015 * 32768;
        quiet = loud ? 0 : quiet + f.length;
        if (loud !== voice && (loud || quiet >= 4000)) event({ kind: 'voice', on: (voice = loud) });
      },
      speechStop() {},
    };
    await T.speechRefresh();
    Object.defineProperty(performance, 'now', { configurable: true, value: () => now });
    window.setTimeout = (f, ms) => schedule(f, ms);
    window.setInterval = (f, ms) => schedule(f, ms, ms);
    window.clearTimeout = window.clearInterval = id => timers.delete(id);
    md.getUserMedia = async () => ({ active: true, getTracks: () => [], getAudioTracks: () => [{ readyState: 'live' }] });
    let Processor;
    window.AudioContext = class {
      sampleRate = rate;
      state = 'running';
      audioWorklet = { addModule: async url => {
        const code = await (await fetch(url)).text();
        new Function('AudioWorkletProcessor', 'sampleRate', 'registerProcessor', code)(class {}, rate, (_, P) => { Processor = P; });
      } };
      createMediaStreamSource() { return { connect() {} }; }
      close() {}
    };
    window.AudioWorkletNode = class {
      constructor() {
        node = new Processor();
        this.port = node.port = { postMessage: data => this.port.onmessage({ data }) };
      }
    };
    const t0 = now;
    // 只有长度和时序，假文字用于触发计时，跟课内句子无关。
    const task = T.listenOnce({ lang: { apple }, patient, units: i === 6 ? 6 : 3, noCloud: true, keep: true });
    task.then(r => { result = r; });
    for (let k = 0; !result && !node && k < 200; k++) await new Promise(r => prior.setTimeout.call(window, r, 5));
    if (!node) throw Error('没接上麦克风 ' + JSON.stringify(result));
    if (i === 6) setTimeout(() => event({ kind: 'partial', text: (last = 'a b c') }), end - b.length * 1000 / rate - 1480);
    if (i !== 1) setTimeout(() => event({ kind: 'partial', text: (last = 'a b c d e f') }), end + (i === 9 ? -180 : 60));
    // 初学者在最后一次出字后停 480 毫秒再改口，第一版文字不能已经交卷。
    if (revise) setTimeout(() => event({ kind: 'partial', text: (last = 'a b c d e g') }), end + 540);
    if (i === 9) setTimeout(() => T.stopListen(false), end - 30);
    let offset = 0;
    for (; !result && now < t0 + 9700; now++) {
      while ((offset + 128) * 1000 <= (now - t0) * rate) {
        node.process([[input.subarray(offset, offset + 128)]]); offset += 128;
      }
      for (const [id, m] of timers) if (m.at <= now) {
        if (m.interval) m.at += m.interval; else timers.delete(id);
        m.f();
      }
      await Promise.resolve();
    }
    if (!result) throw Error('没结束');
    const d = T.lastSpeech();
    // 独立地一次换完整段，比对从第一帧到最后一帧的采样顺序与电平。
    const ref = T._to16(input.subarray(0, offset), rate, { pos: 0 });
    const wire = new Int16Array(Uint8Array.from(pcm.map(atob).join(''), c => c.charCodeAt()).buffer);
    const replay = new Int16Array(result.wav.buffer, 44);
    const same = replay.length === wire.length && replay.every((v,k) => Math.abs(v - wire[k]) <= 1);
    let delta = 0, clip = 0;
    wire.forEach((v, k) => {
      if (Math.abs(v) >= 32767) clip++;
      delta = Math.max(delta, Math.abs(v - Math.trunc(ref[k] * (ref[k] < 0 ? 32768 : 32767))));
    });
    return { text: result.text, pcm, same, start, rate, end: Math.round(end), stop: Math.round((finish || t0 + d.end) - t0 - end),
      tail: Math.round(wire.length / 16 - end), clip, delta, how: d.how, wv: d.wv, fell: d.fell, lag: Math.round(d.end - end) };
  } finally {
    T.micOff(); delete performance.now; md.getUserMedia = get; Object.assign(window, prior);
  }
}
function wav(data) {
  const h = Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(data.length + 36, 4); h.write('WAVEfmt ', 8);
  [16, 65537, 16000, 32000, 1048578].forEach((v,i) => h.writeUInt32LE(v, 16 + i * 4));
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}
(async () => {
  if (save) fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const rows = ['编号,条件,原声,副声,输入Hz,原声结束ms,收音相对结束ms,实送尾余ms,返回相对结束ms,削顶样本,最大样本差,收尾,开口ms,转云原因'];
  const issues = [];
  try {
    const page = await browser.newPage();
    await page.route(/^https?:/, r => r.abort());
    await page.goto(require('url').pathToFileURL(path.join(root, 'index.html')).href);
    for (const [lang, [apple, ids]] of Object.entries(sources)) {
      const list = ids.split(' ');
      const ogg = id => fs.readFileSync(path.join(root, 'assets/teach/voice', lang, 'f', id + '.ogg')).toString('base64');
      for (const [i, id] of list.entries()) {
        const key = lang + i, other = list[(i + 1) % 10];
        const r = await page.evaluate(trial, { i, apple, src: ogg(id), bg: ogg(other) });
        if (key === 'en7') {
          const slow = await page.evaluate(trial, { i, apple, src: ogg(id), bg: ogg(other), patient: true });
          console.log('同一段轻尾，普通和初学者收音毫秒', r.stop, slow.stop);
          assert.ok(r.stop < 600 && slow.stop >= 660 && slow.same && slow.how === 'done');
          const retry = await page.evaluate(trial, { i, apple, src: ogg(id), bg: ogg(other), patient: true, revise: true });
          assert.equal(retry.text, 'a b c d e g');
          assert.ok(retry.stop > slow.stop);
        }
        assert.deepEqual(r.start, { short: false, long: false, locale: apple, rate: 16000 });
        const data = Buffer.concat(r.pcm.map(x => Buffer.from(x, 'base64')));
        if (save) fs.writeFileSync(path.join(dir, key + '.wav'), wav(data));
        rows.push([key,names[i],id,[3,6].includes(i) ? other : '',r.rate,r.end,r.stop,r.tail,r.lag,r.clip,r.delta,r.how,r.wv,r.fell].join(','));
        if (!r.same || (i === 4 && !(r.wv >= 250)) || r.tail < 0 || r.delta > 1 || r.clip || r.lag > 3000 || (i === 1 && !r.fell)) issues.push(rows.at(-1));
      }
    }
    if (save) fs.writeFileSync(path.join(dir, 'audio.csv'), '\ufeff' + rows.join('\n') + '\n');
    // 强制拒绝权限仍不能用，英语模型缺失不代表其他课也不行。
    const control = await page.evaluate(async () => {
      const t = window.EchoTalk, st = { locale: 'en-US', auth: 'authorized', onDevice: false };
      window.ECHO_IOS = 1;
      window.EchoNative = { speechStart() {}, speechStop() {}, speechState(id) { window.__echoNative(id, 'ok', JSON.stringify(st)); } };
      await t.speechRefresh();
      const en = t.localSR(), es = t.localSR({ apple: 'es-MX' });
      st.auth = 'denied'; await t.speechRefresh();
      const denied = t.localSR({ apple: 'es-MX' });
      const m = t._voiceMeter();
      for (let i = 0; i < 100; i++) m.add(i === 50 ? .35 : .0006, .032, i * 32);
      const fan = t._voiceMeter();
      for (let i = 0; i < 100; i++) fan.add(.024, .032, i * 32);
      return { en, es, denied, tap: m.on, fan: fan.on };
    });
    assert.deepEqual(control, { en: false, es: true, denied: false, tap: null, fan: null });
    assert.deepEqual(issues, []);
    console.log('四门课 40 段的采样、首尾、收尾和小声回退通过');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
