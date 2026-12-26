// iPhone 口语题的本机识别（2026-11-20，老板：「那个识别，还是太慢了，有时候还不准」）：
// 原生 ios/App/Sources/LocalSpeech.swift（手机自带的语音识别，只在手机上识别）+ talk.js 的 nativeListen。这里用假的原生桥
// （tests/fake-native.js 的 platform 'ios'，S.speech 按时间发 echo-speech 事件、记下 speechFeed 送来的每段声音）走一遍网页这一侧。
// 第二版（2026-11-20 晚）：麦克风归网页（和云端识别同一个 lmOpen），声音一段段 speechFeed 给原生；原生只管识别。
//  1. iPhone 上口语题先用本机识别（没网、云端连不上也行）：边说边出字、对上答案当场结束、不连阿里云、不算 AI 用量、计时记录；
//     网页开了麦克风，原生回 ok 以前录到的先存着、回了一起补发、之后接着送（16 位 PCM）；第一次要弹权限框时等原生问完再开麦克风
//  2. 读错了不给过（识别不知道答案，打分照样按 scoreSpeech）
//  3. 什么时候算说完：字停住 0.4 秒（单词）/ 0.6 秒（句子）、还在出声多等（最多 1.2 秒）、不出声了就结束、真的没说话 5 秒、原生自己停了有字就打分；
//     没拿到字时「请说……」那一行清掉，每种结果 game.js 都有一句提示（只有学的人自己点了停是「停了」）
//  4. 本机开不起来（unavailable / denied / busy）、原生出错、没认出字但有人声：同一次里接着走云端识别（用同一个麦克风、录好的声音一起交过去），孩子不用再点；
//     unavailable / denied 记住；别的原因连着两次也记住；麦克风被拒直接弹「去打开」；云端又用不了时按「没听清」回
//  5. 云端模式不登录、没网也能做口语题（本机）；本机用不了时照旧请他登录、先跳过
//  6. 开口前的小检查、设置页、周报诊断一行写着「本机识别」；家长须知多一句「声音不上传」
//  7. 安卓（没有本机识别）、网页版：和以前一样走云端识别
// 运行：node tests/speech.test.js（大约 1 分钟）。和 apk.test.js 一样起本机小网站（echo.localhost），外面的网址一律挡掉
const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');
const FN = require('./fake-native');
const out = path.join(__dirname, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
function serve() {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]), f = path.normalize(path.join(ROOT, u === '/' ? 'index.html' : u));
    if (!f.startsWith(ROOT) || /[\\/](android|server|node_modules|art|cloud)[\\/]/.test(f.slice(ROOT.length))) { res.writeHead(404); res.end(); return; }
    fs.readFile(f, (e, data) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); res.end(data); });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
let fails = 0;
const check = (ok, name, extra) => { console.log((ok ? '✓ ' : '✗ ') + name + (extra !== undefined && !ok ? ' ' + JSON.stringify(extra).slice(0, 700) : '')); if (!ok) fails++; return ok; };
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const TODAY = ymd(new Date());
const MON = { v: 2, box: [{ uid: 'a', sp: 'emberpup', lv: 14, xp: 0 }], team: ['a'], dex: { emberpup: 'caught' }, balls: 5, potions: 3, bag: {}, badges: {} };
const WORLD = { v: 2, started: true, map: 't0', x: 8, y: 22, dir: 'up', flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1 } };
// App 里一律开口 + AI 打分（mode auto → speakMode 'sr'）；micCheck 填上，别弹小检查（第 6 段自己打开）
const BASE = o => Object.assign({
  seenIntro: true, micCheck: TODAY, homeTab: 'quiz', player: { gender: 'boy', name: 'Tom' },
  settings: { tts: 'online', mode: 'auto', sfx: false, music: 'off', gfx: '2d', gate: false },
  mon: MON, world: WORLD, rev: { v: 1, items: {} }, book: { at: 0, mix: 0.6, view: 'book', vb: '' },
}, o || {});
// iPhone 的本机识别「能用」时 speechState 回的
const ON = { auth: 'authorized', mic: 'granted', onDevice: true, available: true, locale: 'en-US', engine: 'SFSpeechRecognizer' };

// 页面一开始：测试的开关（localStorage['__fakeOpts']，跨刷新保留）并进假原生桥；window.ECHO_IOS（真 App 里 echo-native.js 设的）——'__noios' 时不设
function applyFake() {
  const F = window.__fakeNative; if (!F) return;
  let o = {}; try { o = JSON.parse(localStorage.getItem('__fakeOpts') || '{}'); } catch (e) { o = {}; }
  const sp = o.speech; delete o.speech;
  Object.assign(F, o);
  if (sp && F.speech) Object.assign(F.speech, sp);
  if (!localStorage.getItem('__noios')) window.ECHO_IOS = 1;
  // 边说边出来的字：记下 #heard 每一次变成什么（看「边说边出字」）
  window.__heard = [];
  new MutationObserver(() => { const h = document.getElementById('heard'); const t = h ? h.textContent : ''; if (t && window.__heard[window.__heard.length - 1] !== t) window.__heard.push(t); })
    .observe(document, { subtree: true, childList: true, characterData: true });
}
// 假麦克风（本机、云端识别都用网页的麦克风）：一直有 320Hz 的声音；window.__micLevel(0) 变成没声音（「真的没说话」）
function fakeMic() {
  const md = navigator.mediaDevices; if (!md) return;
  const gains = [];
  let level = 0.3;
  window.__micLevel = v => { level = v; gains.forEach(g => { g.gain.value = v; }); };
  md.getUserMedia = async () => {
    window.__micAt = window.__micAt || [];
    window.__micAt.push(Date.now());
    if (localStorage.getItem('__mic') === 'deny') throw new DOMException('Permission denied', 'NotAllowedError');
    const ac = new AudioContext(), dest = ac.createMediaStreamDestination(), osc = ac.createOscillator(), g = ac.createGain();
    osc.frequency.value = 320; g.gain.value = level; osc.connect(g); g.connect(dest); osc.start();
    gains.push(g);
    window.__micOpens = (window.__micOpens || 0) + 1; (window.__micStreams = window.__micStreams || []).push(dest.stream);
    return dest.stream;
  };
}
// 假的阿里云实时识别（云端那条路，APK 直连：net 'ok' 时 wsOpen 交给它）：收到第一段声音就回 localStorage['__cloudSay'] 那句
function fakeCloud() {
  const F = window.__fakeNative; if (!F) return;
  F.cloudOpens = 0;
  const said = {};
  F.onWsOpen = (id, url, cb) => {
    if (!/qwen3-asr-flash-realtime/.test(url)) { cb(id, 'error', 'HTTP 500 test'); return; }
    F.cloudOpens++;
    setTimeout(() => cb(id, 'open', ''), 20);
  };
  F.onWsSend = (id, text, cb) => {
    let m = null; try { m = JSON.parse(text); } catch (e) { return; }
    if (m.type !== 'input_audio_buffer.append' || said[id]) return;
    said[id] = 1;
    const t = localStorage.getItem('__cloudSay') || 'hello';
    setTimeout(() => {
      cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.text', text: t, stash: '' }));
      cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.completed', transcript: t }));
    }, 120);
    // 句子中间停了一下又接着说：第一段认完以后过 __cloudSay2Ms 毫秒，服务器说「又开始说话了」，再认出 __cloudSay2
    const t2 = localStorage.getItem('__cloudSay2'), ms2 = +localStorage.getItem('__cloudSay2Ms') || 0;
    if (t2) setTimeout(() => {
      cb(id, 'message', JSON.stringify({ type: 'input_audio_buffer.speech_started' }));
      setTimeout(() => {
        cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.text', text: t2, stash: '' }));
        cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.completed', transcript: t2 }));
      }, 150);
    }, 120 + ms2);
  };
}

(async () => {
  const srv = await serve();
  const PAGE = 'http://echo.localhost:' + srv.address().port + '/index.html';
  const b = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--disable-audio-output'] },
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  let cloudHits = 0;
  const OPEN = { shut: { child: ['*'], teen: [], adult: [] }, why: { teen: '', adult: '' }, adult: 'self', ask: false };
  async function newPage(native) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 } });
    // 外面的网址一律挡掉；云端模式的服务器（假地址）数一下有没有人去连
    await ctx.route(u => !/^http:\/\/echo\.localhost:/.test(u.href), r => {
      if (/cloud\.example\.com\/v1\/health/.test(r.request().url())) return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ ok: true, here: OPEN, us: Object.assign({}, OPEN, { adult: 'apple' }) }) });   // 打开时问的那一次「这里开了什么」：都开着。没问到的在 who-gate.test.js 的 late
      if (/cloud\.example\.com/.test(r.request().url())) cloudHits++; return r.abort(); });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    if (native) await p.addInitScript(FN.install, native);
    await p.addInitScript(applyFake);
    await p.addInitScript(fakeMic);
    await p.addInitScript(fakeCloud);
    return { ctx, p, errs };
  }
  let { ctx, p, errs } = await newPage({ platform: 'ios', edition: 'family', key: 'sk-fake', net: 'offline', mic: 'granted', pin: '1234' });
  const W = ms => p.waitForTimeout(ms);
  const E = (f, a) => p.evaluate(f, a);
  const until = async (fn, max = 60, gap = 100) => { for (let i = 0; i < max; i++) { if (await fn()) return true; await W(gap); } return false; };
  // 换开关（跨刷新保留）
  const fake = o => E(o => {
    const F = window.__fakeNative, k = JSON.parse(localStorage.getItem('__fakeOpts') || '{}');
    if (o.speech) { Object.assign(F.speech, o.speech); k.speech = Object.assign(k.speech || {}, o.speech); }
    Object.keys(o).filter(x => x !== 'speech').forEach(x => { F[x] = o[x]; k[x] = o[x]; });
    localStorage.setItem('__fakeOpts', JSON.stringify(k));
  }, o);
  const load = async (s, opts) => {
    opts = opts || {};
    await E(([s, o]) => {
      Object.keys(localStorage).filter(k => /^echo-|^__/.test(k)).forEach(k => localStorage.removeItem(k));
      localStorage.setItem('__fakeOpts', JSON.stringify(o.fake || {}));
      Object.entries(o.ls || {}).forEach(([k, v]) => localStorage.setItem(k, v));
      if (s !== null) localStorage.setItem('echo-island-v1', JSON.stringify(s));
    }, [s, opts]);
    await p.reload();
    await p.waitForFunction(() => window.EchoGame && !document.querySelector('#home').hidden);
    await W(300);
  };
  const L = () => E(() => window.EchoGame.dayLog());
  const calls = () => E(() => window.__fakeNative.calls.slice());
  const last = () => E(() => window.EchoTalk.lastSpeech());
  // 开一道跟读题（第一个课本单元的第 i 句），返回答案
  const question = async i => { await E(i => { window.EchoGame.closeModal(); window.EchoGame.playQs([['sr_s', 13, i]]); window.__heard = []; }, i || 0); await W(700); return E(() => window.EchoGame.P().q.target); };
  const words = s => s.replace(/[^A-Za-z' ]/g, ' ').split(/\s+/).filter(Boolean);

  await p.goto(PAGE);

  // ---------- 1. 本机识别：边说边出字、对上答案当场结束、不连阿里云 ----------
  // 原生建识别任务用 0.6 秒（startMs，比开麦克风慢）：这段时间网页的麦克风已经在录，录到的要先存着、回 ok 时一起补发
  await load(BASE(), { fake: { speech: { state: ON, start: 'ok', startMs: 600, script: [] } } });
  check(await E(() => window.ECHO_IOS === 1 && window.EchoTalk.localSR() && window.EchoTalk.speechState().onDevice === true),
    'iPhone + 本机识别能用：EchoTalk.localSR() 是 true（开机时问过一次 speechState，不弹框）', await E(() => window.EchoTalk.speechState()));
  let target = await question(0);
  let w = words(target);
  check(w.length >= 3, '跟读题的答案是一句话：' + target);
  const half = w.slice(0, Math.ceil(w.length / 2)).join(' ');
  await fake({ speech: { script: [[60, 'voice', 1], [150, 'partial', w[0]], [300, 'partial', half], [500, 'partial', target]] } });
  const asr0 = (await L()).asrN || 0;
  const tTap = Date.now();
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 40, 50), '说对了：过了');
  const tDone = Date.now() - tTap;
  let a = await E(() => ({ heard: window.__heard.slice(), fb: (document.querySelector('#fb-t') || {}).textContent || '' }));
  check(a.heard.includes(w[0]) && a.heard.includes(half), '边说边出字：话筒下面先后出现「' + w[0] + '」「' + half + '」', a.heard);
  let s = await last();
  check(s && s.eng === 'device' && s.how === 'match' && s.ok && s.lag != null && s.lag < 250 && s.listen != null && s.first != null && s.end != null,
    '对上答案当场结束（没等 0.6 秒的停顿）：EchoTalk.lastSpeech() 记着用的本机、点了到开始听 / 第一个字 / 结束 / 说完以后等了多久', s);
  check(tDone < 1900, '点话筒到出分不到 1.9 秒（假的原生开好 0.6 秒 + 说话 0.5 秒）：' + tDone + ' 毫秒');
  let c = await calls();
  check(c.includes('speechStart') && !c.includes('wsOpen') && !c.includes('post'), '用的是原生的本机识别：没连阿里云（wsOpen / post 都没调），云端连不上也不要紧', c.filter(x => /speech|ws|post/.test(x)));
  let l = await L();
  check((l.asrN || 0) === asr0 && l.srDev === 1 && !l.srCloud, '本机识别不算 AI 用量（asrN 没变），周报的计数记了本机 1 次', l);
  // 麦克风归网页：开了一次麦克风，声音一段段送给原生（回 ok 以前录到的先存着、回了一起补发、之后接着送）
  a = await E(() => { const F = window.__fakeNative.speech; return { feeds: F.feeds.slice(), early: F.early, okAt: Object.assign({}, F.okAt), mics: window.__micOpens || 0, opts: F.log.filter(x => x.m === 'speechStart').map(x => x.opts) }; });
  const sid1 = Object.keys(a.okAt).map(Number)[0], f1 = a.feeds.filter(f => f.sid === sid1), ok1 = a.okAt[sid1];
  check(a.mics === 1, '网页开了一次麦克风（和云端识别同一个 lmOpen），不是原生自己录', a.mics);
  check(a.early === 0 && f1.length >= 3 && f1.every(f => f.at >= ok1), '原生回 ok 以前一段都没送（先存着），回 ok 以后才送：' + f1.length + ' 段', { early: a.early, n: f1.length });
  check(f1.filter(f => f.at - ok1 < 40).length >= 1 && f1.some(f => f.at - ok1 >= 150), '回 ok 那一下把存着的补发了，之后接着一段段送', f1.map(f => f.at - ok1));
  check(f1.every(f => f.bytes >= 3000 && f.bytes % 2 === 0) && f1.some(f => Math.abs(f.s0) > 50), '每段约 0.1 秒的 16kHz 16 位 PCM（3000 多字节、偶数），有声音', f1.slice(0, 3));
  check(a.opts.every(x => x.rate === 16000 && x.locale === 'en-US'), 'speechStart 告诉原生送来的声音是 16kHz', a.opts);
  check(s.fed === f1.length && s.vo && s.vo !== '-' && s.off === '' && s.mic != null && s.nok != null, 'lastSpeech() 记着送了几段（fed）、有没有人声、开麦克风 / 原生开好用了多久（版本角标显示这些）', s);
  await p.screenshot({ path: out + '/speech-native-pass.png' });
  // 第一次要弹「语音识别」的权限框（还没问过）：等原生问完（回 ok）再开麦克风，两个系统框不一起弹
  await load(BASE(), { fake: { speech: { state: Object.assign({}, ON, { auth: 'notDetermined' }), start: 'ok', startMs: 250, script: [] } } });
  target = await question(0);
  await fake({ speech: { script: [[1500, 'partial', target]] } });
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 80, 50), '第一次（要弹权限框）：照样说对就过');
  a = await E(() => { const F = window.__fakeNative.speech; return { okAt: Object.values(F.okAt)[0], micAt: (window.__micAt || [])[0], fed: F.feeds.length }; });
  check(a.micAt >= a.okAt && a.fed >= 1, '第一次：原生问完权限、回了 ok 才开麦克风', a);

  // ---------- 1b. 麦克风开着却一点声音都不送（2026-11-22 老板的截图：对战里等了 5 秒「没听清」，角标 fed0 v:-） ----------
  // 预热着的麦克风（说完留 15 秒）在 iPhone 上放过别的声音以后会这样：开口前查一下，不出声就重开
  await load(BASE(), { fake: { speech: { state: ON, start: 'ok', startMs: 100, script: [] } } });
  target = await question(0);
  await fake({ speech: { script: [[300, 'partial', target]] } });
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 40, 50), '1b 第一题照常说对（麦克风预热着）');
  target = await question(1);
  await fake({ speech: { script: [[900, 'partial', target]] } });   // 假引擎不看声音、到点就出字：给重开的麦克风留出送第一段的时间（电脑忙时 0.4 秒不够）
  let m0 = await E(() => window.__micOpens || 0);
  await E(() => window.EchoTalk._micMute()); await W(500);   // 不出声有一会儿了（刚断的 0.3 秒内还算在出声，听的时候的看门狗管）
  let t1 = Date.now();
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 60, 50), '1b 预热的麦克风不出声了：开口前发现、重开，照样说对就过');
  s = await last();
  check((await E(() => window.__micOpens)) === m0 + 1 && s.stale >= 1 && !s.remic && s.fed > 0 && Date.now() - t1 < 2500, '1b 重开了一次麦克风（stale 记着），声音照常送给原生，没白等 5 秒：' + (Date.now() - t1) + ' 毫秒', s);
  // 听到一半麦克风断了声音：1 秒没有新的声音就重开一次，接着听
  target = await question(2);
  await fake({ speech: { script: [[2600, 'partial', target]] } });
  m0 = await E(() => window.__micOpens || 0);
  await p.click('#mic'); await W(350);
  await E(() => window.EchoTalk._micMute());
  check(await until(() => E(() => window.EchoGame.P().answered), 80, 50), '1b 听到一半麦克风不出声：重开以后接着听，说对就过');
  s = await last();
  check((await E(() => window.__micOpens)) === m0 + 1 && s.remic === 1, '1b 听的时候重开了一次（remic 1，角标显示 re1）', s);
  // 重开了还是不出声：1.5 秒后按「没听清」回（不等 5 秒、不卡住）
  target = await question(3);
  await fake({ speech: { script: [] } });
  t1 = Date.now();
  await p.click('#mic'); await W(350);
  await E(() => { window.__muteIv = setInterval(() => window.EchoTalk._micMute(), 15); });   // 之后不管重开几次都不出声
  check(await until(() => E(() => { const s = window.EchoTalk.lastSpeech(); return s && s.how === 'nodata'; }), 100, 50), '1b 重开了还是一点声音都没有：按没听清结束');
  const tNo = Date.now() - t1;
  await W(200);
  a = await E(() => ({ hint: document.querySelector('#mic-hint').textContent, miss: window.EchoGame.P().miss, answered: window.EchoGame.P().answered }));
  // 2026-12-17 起：麦克风没有声音不是人没说——换一句提示、不算一次尝试（以前写「没听清」、记一次）；连着两次就给「先跳过」
  check(tNo < 4000 && /麦克风没有声音/.test(a.hint) && a.miss === 0 && !a.answered, '1b 点话筒后不到 4 秒就提示「麦克风没有声音」、不算一次尝试（以前一点声音都没有时要等 5 秒以上）：' + tNo + ' 毫秒', a);
  check(!(await E(() => { const k = document.querySelector('#p-skip'); return !!k && !k.hidden; })), '1b 第一次：还没有「先跳过」');
  t1 = await E(() => window.EchoTalk.lastSpeech().at);
  await p.click('#mic');
  await until(() => E(t => { const s = window.EchoTalk.lastSpeech(); return s && s.at > t && s.how === 'nodata'; }, t1), 100, 50);
  await W(200);
  a = await E(() => ({ skip: (k => !!k && !k.hidden)(document.querySelector('#p-skip')), down: window.EchoGame.A.down(), miss: window.EchoGame.P().miss }));
  check(a.skip && a.down && a.miss === 0, '1b 连着两次麦克风没有声音：给「先跳过」，别把人卡住', a);
  await E(() => clearInterval(window.__muteIv));
  // 麦克风权限给了、却开不起来（正在打电话）：说清楚是被占着，不叫人去「允许」
  await E(() => { const md = navigator.mediaDevices; window.__gum = md.getUserMedia; md.getUserMedia = async () => { throw new DOMException('in use', 'NotReadableError'); }; });
  target = await question(0);
  await W(400);
  await p.click('#mic');
  check(await until(() => E(() => /麦克风现在打不开/.test((document.querySelector('#sheet h2') || {}).textContent || '')), 40, 50), '1b 麦克风被别的 App 占着：弹窗说「现在打不开」，不说「没有允许」', await E(() => document.querySelector('#sheet').textContent.slice(0, 80)));
  check(await E(() => /打不开/.test(document.querySelector('#mic-hint').textContent) && window.EchoGame.P().miss === 0), '1b 话筒下面也写一行，不算一次尝试', await E(() => document.querySelector('#mic-hint').textContent));
  await E(() => { navigator.mediaDevices.getUserMedia = window.__gum; window.EchoGame.closeModal(); });
  await fake({ speech: { script: [[200, 'partial', target]] } });
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 60, 50), '1b 麦克风好了：再点一次照常说对就过');
  check(!(await E(() => window.EchoGame.A.down())), '1b 说成一次以后「先跳过」的状态就解除');
  // 一节课上完（micOff）：不等那 15 秒，马上关；还在听的不打断，听完就关；下一次照常开、照常留 15 秒
  const live = () => E(() => (window.__micStreams || []).filter(x => x.getTracks().some(t => t.readyState === 'live')).length);
  check(await live() === 1, '1b 说完以后麦克风还预热着', await live());
  await E(() => window.EchoTalk.micOff());
  check(await live() === 0, '1b micOff：预热着的麦克风马上关', await live());
  target = await question(4);
  await fake({ speech: { script: [[1200, 'partial', target]] } });
  await p.click('#mic'); await W(500);
  await E(() => window.EchoTalk.micOff());   // 这时还在听
  check(await live() === 1, '1b micOff：正在听的不打断', await live());
  check(await until(() => E(() => window.EchoGame.P().answered), 60, 50), '1b micOff：正在听的那一句照样听完、说对就过');
  await W(300);
  check(await live() === 0, '1b micOff：听完就关，不再多开 15 秒', await live());

  // ---------- 2. 读错了不给过 ----------
  target = await question(1); w = words(target);
  const wrong = 'my dog is very big and brown today';
  await fake({ speech: { script: [[100, 'partial', 'my dog'], [250, 'partial', wrong]] } });
  await p.click('#mic');
  await until(() => E(() => { const s = window.EchoTalk.lastSpeech(); return s && s.how === 'done'; }), 40, 50);
  await W(300);
  a = await E(() => ({ P: { answered: window.EchoGame.P().answered, tries: window.EchoGame.P().tries }, hint: document.querySelector('#mic-hint').textContent, score: (document.querySelector('#score') || {}).textContent || '' }));
  s = await last();
  check(!a.P.answered && a.P.tries === 1 && s.eng === 'device' && s.how === 'done', '读错了（「' + wrong + '」对「' + target + '」）：不给过，算一次尝试，红字提示再说', { a, s });
  check(s.lag >= 550 && s.lag < 900, '句子：字停住 0.6 秒才算说完（' + s.lag + ' 毫秒）', s);
  c = await E(() => window.__fakeNative.speech.log.filter(x => x.m === 'speechStart').map(x => x.opts));
  check(c.every(o => !('target' in o) && !('answer' in o) && !('hints' in o) && !JSON.stringify(o).includes(words(target)[1])), '交给原生的只有 short / long / locale：答案不交给识别（诚实打分）', c);
  // 这句话有几个词只管「等多久算说完」：题目更长、只听到 2 个词 → 多等，不是 0.6 秒就交卷；几个词也不交给原生
  await W(400);
  await fake({ speech: { script: [[50, 'voice', 1], [100, 'partial', 'my dog'], [300, 'voice', 0]] } });
  await p.click('#mic');
  await until(() => E(() => { const s = window.EchoTalk.lastSpeech(); return s && s.how === 'done' && s.lack; }), 80, 50);
  s = await last();
  check(w.length < 4 || (s.lack === 2000 && s.lag >= 2150 && s.lag < 2800), '题目（' + w.length + ' 个词）只听到 2 个词：多等到不出声满 2 秒（' + s.lag + ' 毫秒，角标 w' + s.lack + '）', s);
  c = await E(() => window.__fakeNative.speech.log.filter(x => x.m === 'speechStart').map(x => x.opts));
  check(c.every(o => !('units' in o) && !('target' in o)), '这句话有几个词也不交给原生', c);
  await W(300);
  // 零基础（能力检测 0 级）的存档：题目把 patient 交过去，多等的是 3 秒
  await E(() => { window.EchoGame.S.place = Object.assign(window.EchoGame.S.place || {}, { lv: 0 }); });
  await fake({ speech: { script: [[50, 'voice', 1], [100, 'partial', 'my dog'], [300, 'voice', 0]] } });
  await E(() => { window.EchoTalk.lastSpeech().lack = 0; });
  await p.click('#mic');
  await until(() => E(() => { const s = window.EchoTalk.lastSpeech(); return s && s.how === 'done' && s.lack === 3000; }), 100, 50);
  s = await last();
  check(w.length < 4 || (s.lack === 3000 && s.lag >= 3150 && s.lag < 3800), '零基础的存档：同样只听到 2 个词，多等到不出声满 3 秒（' + s.lag + ' 毫秒，角标 w' + s.lack + '）', s);
  await E(() => { delete window.EchoGame.S.place.lv; });
  await W(300);

  // ---------- 3. 说完的计时：单词 0.4 秒、句子 0.6 秒、还在出声多等、一直没说话、被打断 ----------
  await E(() => { window.EchoGame.closeModal(); window.EchoGame.goHome(); });
  const listen = (script, o) => E(async ([script, o]) => {
    Object.assign(window.__fakeNative.speech, { script });
    const t0 = performance.now(), states = [];
    if (o.match === 1) o = Object.assign({}, o, { match: t => /Pablo/.test(t) });   // match: 1 = 听到 Pablo 就算对上
    const r = await window.EchoTalk.listenOnce(Object.assign({ match: () => false, onState: t => states.push(t) }, o));
    const A = window.EchoGame.A;
    return { r, ms: Math.round(performance.now() - t0), s: window.EchoTalk.lastSpeech(), last: states[states.length - 1], hint: A.hint({ fail: A.failOf(r), why: r.why }) };
  }, [script, o || {}]);
  let x = await listen([[100, 'partial', 'apple']], { short: true });
  check(x.r.text === 'apple' && x.r.eng === 'device' && x.s.lag >= 380 && x.s.lag < 650, '单词：字停住 0.4 秒就结束（' + x.s.lag + ' 毫秒）', x);
  x = await listen([[100, 'partial', 'I like it']], {});
  check(x.r.text === 'I like it' && x.s.lag >= 580 && x.s.lag < 850, '句子：字停住 0.6 秒才结束（' + x.s.lag + ' 毫秒）', x);
  x = await listen([[50, 'voice', 1], [100, 'partial', 'I like it'], [300, 'voice', 0]], {});
  check(x.s.lag >= 580 && x.s.lag < 850, '原生说「不出声了」：照 0.6 秒结束（' + x.s.lag + ' 毫秒）', x.s);
  x = await listen([[50, 'voice', 1], [100, 'partial', 'I like']], {});
  check(x.s.lag >= 1700 && x.s.lag < 2200, '原生说「还在出声」（慢慢说、句子中间停一下）：多等，最多再等 1.2 秒（' + x.s.lag + ' 毫秒）', x.s);
  x = await listen([[100, 'partial', 'I like'], [350, 'partial', 'I like apples']], {});
  check(x.r.text === 'I like apples' && x.s.lag >= 580, '字还在变：从最后一次变了开始算', x);
  x = await listen([[50, 'voice', 1], [100, 'partial', 'I like'], [200, 'partial', 'I like to'], [900, 'partial', 'apples'], [950, 'voice', 0]], {});
  check(x.r.text === 'I like to apples', '停顿以后手机的识别从头另起一段（「apples」）：前面那段留着、拼在一起', x.r);
  x = await listen([[100, 'partial', 'I lie'], [500, 'partial', 'I like']], {});
  check(x.r.text === 'I like', '平常的改字（第一个词没变）：不当成另起一段', x.r);
  // 说到一半停下来想词（2026-11-24 老板在西语「说出回答」里：6 个词的句子听到 4 个、停了不到 1 秒就交卷了）。units = 这句话大约几个词
  const HALF = 'Sí, soy ánimo, me', WHOLE = 'Sí, soy ánimo, me llamo Pablo';
  x = await listen([[50, 'voice', 1], [100, 'partial', 'Sí, soy'], [400, 'partial', HALF], [500, 'voice', 0], [1500, 'voice', 1], [2100, 'partial', WHOLE], [2300, 'voice', 0]], { units: 6 });
  check(x.r.text === WHOLE && x.s.how === 'done' && x.s.lack === 2000, '听到 4 个词（这句话 6 个）、停了 1 秒又接着说：没掐断，后半句也听到了', x);
  check(x.s.lag >= 580 && x.s.lag < 900, '说够数了：照原来的 0.6 秒结束（' + x.s.lag + ' 毫秒）', x.s);
  x = await listen([[50, 'voice', 1], [100, 'partial', HALF], [300, 'voice', 0]], { units: 6 });
  check(x.r.text === HALF && x.s.how === 'done' && x.s.lag >= 2150 && x.s.lag < 2700 && x.s.lack === 2000, '听到的差得多、后面真的不说了：不出声满 2 秒才结束（' + x.s.lag + ' 毫秒）', x);
  x = await listen([[50, 'voice', 1], [100, 'partial', 'Sí, soy ánimo, me llamo'], [300, 'voice', 0]], { units: 6 });
  check(x.s.lag >= 1450 && x.s.lag < 1950 && x.s.lack === 1300, '只差一个词（6 个里听到 5 个）：等 1.3 秒（' + x.s.lag + ' 毫秒）', x.s);
  // 手机出字比声音晚：接着说了（原生说出声了）、字还没出来，这时又停一下——字是停了很久了，可人刚停，不能算说完
  x = await listen([[50, 'voice', 1], [100, 'partial', HALF], [300, 'voice', 0], [1200, 'voice', 1], [2300, 'voice', 0], [2900, 'partial', WHOLE]], { units: 6 });
  check(x.r.text === WHOLE, '接着说的那几个字晚到（字停了 2 秒多、人才刚停）：等到了', x);
  x = await listen([[100, 'partial', HALF]], { units: 6 });
  check(x.r.text === HALF && x.s.lag >= 1950 && x.s.lag < 2500, '原生没说过出不出声：按字停住的时间算，2 秒（' + x.s.lag + ' 毫秒）', x.s);
  x = await listen([[50, 'voice', 1], [100, 'partial', 'I like it'], [300, 'voice', 0]], { units: 3 });
  check(x.s.lag >= 580 && x.s.lag < 850 && !x.s.lack, '听到的词够数（说错了也一样）：还是 0.6 秒，不多等（' + x.s.lag + ' 毫秒）', x.s);
  x = await listen([[100, 'partial', 'apple']], { short: true, units: 1 });
  check(x.s.lag >= 380 && x.s.lag < 650, '单词：还是 0.4 秒（' + x.s.lag + ' 毫秒）', x.s);
  // 零基础 / 入门 / 初级（patient）：再多等一半——差得多 3 秒、只差一个词 2 秒（老板第二张截图：想下一个词想了 1.4 秒以上）
  x = await listen([[50, 'voice', 1], [100, 'partial', HALF], [300, 'voice', 0]], { units: 6, patient: true });
  check(x.r.text === HALF && x.s.lag >= 3150 && x.s.lag < 3700 && x.s.lack === 3000, '零基础：听到的差得多，不出声满 3 秒才结束（' + x.s.lag + ' 毫秒）', x.s);
  x = await listen([[50, 'voice', 1], [100, 'partial', HALF], [300, 'voice', 0], [2700, 'voice', 1], [3300, 'partial', WHOLE], [3500, 'voice', 0]], { units: 6, patient: true });
  check(x.r.text === WHOLE, '零基础：停了 2.4 秒才接着说（平常的档已经交卷了）：没掐断', x);
  x = await listen([[50, 'voice', 1], [100, 'partial', 'Sí, soy ánimo, me llamo'], [300, 'voice', 0]], { units: 6, patient: true });
  check(x.s.lag >= 2100 && x.s.lag < 2600 && x.s.lack === 1950, '零基础：只差一个词等 2 秒（' + x.s.lag + ' 毫秒）', x.s);
  x = await listen([[50, 'voice', 1], [100, 'partial', 'I like it'], [300, 'voice', 0]], { units: 3, patient: true });
  check(x.s.lag >= 580 && x.s.lag < 850 && !x.s.lack, '零基础：说够数了还是 0.6 秒', x.s);
  x = await listen([[50, 'voice', 1], [100, 'partial', HALF], [300, 'voice', 0], [700, 'partial', WHOLE]], { units: 6, match: 1 });
  check(x.r.text === WHOLE && x.s.how === 'match', '多等的时候说对了：照样当场结束', x.s);
  x = await listen([[100, 'partial', 'I like'], [250, 'end', 'background']], {});
  check(x.r.text === 'I like' && x.s.how === 'end-background', '原生自己停了（切后台）：已经听到的字照样打分，不会停在「请说……」', x);
  x = await listen([[100, 'partial', 'Hello'], [200, 'final', 'Hello there']], {});
  check(x.r.text === 'Hello there' && x.s.how === 'final', '原生给了最终结果：用它', x);
  // 开口了、字还没出来：那一行从「请说」换成「在听」，EchoTalk.level() 给得出响度（话筒跟着它动）；听完了响度归零（2026-11-24 老板：「说话那里还是有点卡」）
  x = await E(async () => {
    Object.assign(window.__fakeNative.speech, { script: [[900, 'partial', 'I like it']] });
    const states = [], pr = window.EchoTalk.listenOnce({ match: () => false, onState: t => states.push(t) });
    await new Promise(r => setTimeout(r, 600));
    const lv = window.EchoTalk.level();
    await pr; await new Promise(r => setTimeout(r, 60));
    return { states, lv, after: window.EchoTalk.level() };
  });
  check(/请说/.test(x.states[0]) && /在听/.test(x.states[1]) && x.states[2] === 'I like it', '一开口（字还没出来）那一行就从「请说」换成「在听」', x.states);
  check(x.lv > 0.05 && x.after === 0, '正在听的时候 EchoTalk.level() 给得出响度，听完归零', { lv: x.lv, after: x.after });
  await E(() => window.__micLevel(0));
  x = await listen([], { short: true });
  check(x.r.err === 'no-speech' && x.s.how === 'silence' && x.s.vo === '-' && !x.s.fell && x.ms >= 4900 && x.ms < 6500, '真的没说话（网页没量到人声、原生也没说出声）：5 秒结束，算「没听清」，不改走云端', { r: x.r, s: x.s, ms: x.ms });
  check(x.last === '' && x.hint && x.hint.length > 3, '没拿到字：「请说……」那一行清掉了，有一句提示：' + x.hint, x);
  await E(() => window.__micLevel(0.3));
  // 学的人自己点了停：只有这一种是 aborted（game.js 写「停了」，也不留「正在听」）
  x = await E(async () => {
    Object.assign(window.__fakeNative.speech, { script: [] });
    const states = [], pr = window.EchoTalk.listenOnce({ match: () => false, onState: t => states.push(t) });
    await new Promise(r => setTimeout(r, 400)); window.EchoTalk.stopListen();
    const A = window.EchoGame.A, r = await pr;
    return { r, last: states[states.length - 1], hint: A.hint({ fail: A.failOf(r) }), s: window.EchoTalk.lastSpeech() };
  });
  check(x.r.err === 'aborted' && x.s.how === 'user' && x.last === '' && /停/.test(x.hint), '自己点了停：aborted，那一行清掉，提示「' + x.hint + '」', x);
  // listenOnce 没拿到字时可能回的每一种：game.js 都有一句提示（对战、大地图、闯关、能力检测都按这个写）
  x = await E(() => ['no-speech', 'aborted', 'nokey', 'not-allowed', 'audio-capture', 'network'].map(err => ({ err, f: window.EchoGame.A.failOf({ text: '', err, why: err === 'network' ? 'offline' : '' }), h: window.EchoGame.A.hint({ fail: window.EchoGame.A.failOf({ text: '', err, why: err === 'network' ? 'offline' : '' }) }) })));
  check(x.every(o => o.h && o.h.length > 3), '没拿到字的每一种结果都有提示（不会只剩「正在听……」）', x);
  c = await E(() => window.__fakeNative.speech.log.filter(x => x.m === 'speechStart').length - window.__fakeNative.speech.log.filter(x => x.m === 'speechStop').length);
  check(c <= 0, '每次结束都叫原生停下（speechStop）', c);
  check(await E(() => window.EchoTalk.speechLog().length >= 8 && window.EchoTalk.speechLog().every(r => r.eng === 'device')), '最近几次的计时都留着（EchoTalk.speechLog()，只在内存里）');

  // 英语听写夹了汉字，不能靠删掉它或另一种候选自动得分。
  await fake({ speech: { script: [[120, 'final', 'I 不 like tea', [{ text: 'I 不 like tea', conf: 1 }, { text: 'I like tea', conf: .99 }]]] } });
  a = await E(() => window.EchoGame.speech.recognize(null, ['I like tea']));
  check(!a.alts.length && a.fail === 'unheard', '英语夹汉字，提示没听清', a);
  await fake({ speech: { script: [[120, 'final', "I'm 小明"]] } });
  a = await E(() => window.EchoGame.speech.recognize(null, ["I'm 小明."]));
  check(a.alts[0] === "I'm 小明", '英语目标本身带中文姓名，保留听写', a);
  // 没有目标的说话（教学、聊天）：名字、地名写成汉字是正常的，要原样交出来，不能当成没听清
  for (const s of ["Hi, I'm 小明.", 'This is 小红.', "I'm 小明", 'My name is 李明 and I am ten', 'I live in 上海 with my family', "I'm from 中国"]) {
    await fake({ speech: { script: [[120, 'final', s]] } });
    a = await E(() => window.EchoGame.speech.recognize(null, null));
    check(a.alts[0] === s && !a.fail, '没有目标，夹汉字的名字和地名保留：' + s, a);
  }
  x = await listen([[100, 'end', 'background']], {});
  check(!x.r.text && x.r.err === 'aborted' && !x.s.fell && x.s.eng === 'device', '切后台没出字，不算没说好，结束本机识别，不再发起云端听写', x);
  // ---------- 4. 本机开不起来：同一次里改走云端，不用再点 ----------
  for (const why of ['unavailable', 'denied', 'busy']) {
    await load(BASE(), { fake: { net: 'ok', speech: { state: ON, start: 'fail:' + why, script: [] } } });
    target = await question(0);
    await E(t => localStorage.setItem('__cloudSay', t), target);
    await p.click('#mic');
    const ok = await until(() => E(() => window.EchoGame.P().answered), 80, 100);
    s = await last(); c = await calls();
    check(ok && s.eng === 'cloud' && s.fell === why && c.includes('speechStart') && c.includes('wsOpen'), why + '：只点了一次话筒，本机开不起来就接着走云端识别，过了', { ok, s, c: c.filter(x => /speech|ws/.test(x)) });
    check(await E(() => window.__micOpens || 0) === 1, why + '：云端接着用本机那次开的麦克风（只开了一次）');
    const ls = await E(() => window.EchoTalk.localSR());
    check(why === 'busy' ? ls === true : ls === false, why + (why === 'busy' ? '：一次开不起来不记住（下一题还先试本机）' : '：记住了，这次打开 App 不再每题先试本机'), ls);
    if (why === 'unavailable') {
      await question(1);
      await E(() => { window.__fakeNative.calls.length = 0; });
      await E(t => localStorage.setItem('__cloudSay', t), await E(() => window.EchoGame.P().q.target));
      await p.click('#mic');
      await until(() => E(() => window.EchoGame.P().answered), 80, 100);
      c = await calls();
      check(!c.includes('speechStart') && c.includes('wsOpen'), '下一题直接走云端（不再先试本机）', c.filter(x => /speech|ws/.test(x)));
      // 回到前台再问一次：手机能用了就又用本机
      await fake({ speech: { state: ON } });
      await E(() => window.EchoTalk.speechRefresh());
      check(await E(() => window.EchoTalk.localSR()), '回到前台问一次 speechState：能用了就又用本机');
    }
  }
  // 原生开好了，但这一次没认出字（有人声）/ 原生出错 / 原生自己停了：同一次里接着走云端（同一个麦克风，录好的声音一起交过去）；连着两次以后这次打开 App 不再试本机
  await load(BASE(), { fake: { net: 'ok', speech: { state: ON, start: 'ok', script: [] } } });
  const cases = [
    ['error', [[50, 'voice', 1], [900, 'error', 'kAFAssistantErrorDomain 1101']], 'error'],   // 900 毫秒：机器忙时麦克风的第一段声音要过几百毫秒才出来，太早出错就一段都还没送
    ['notext', [[50, 'voice', 1], [300, 'voice', 0]], 'notext'],
  ];
  for (const [name, script, fell] of cases) {
    target = await question(0);
    await E(t => localStorage.setItem('__cloudSay', t), target);
    await fake({ speech: { script } });
    await E(() => { window.__fakeNative.calls.length = 0; });
    await p.click('#mic');
    const ok = await until(() => E(() => window.EchoGame.P().answered), 100, 100);
    s = await last(); c = await calls();
    check(ok && s.eng === 'cloud' && s.fell === fell && s.fed > 0 && c.includes('speechStart') && c.includes('wsOpen'),
      name + '：本机没认出字（有人声）→ 同一次里接着走云端，过了；记着 fell:' + fell + (s.nerr ? '、' + s.nerr : ''), { ok, s, c: c.filter(x => /speech|ws/.test(x)) });
    check(await E(() => window.__micOpens || 0) === 1, name + '：云端接着用同一个麦克风（没重开）');
  }
  check(s.nerr === undefined && (await E(() => window.EchoTalk.speechLog().slice(-2)[0].nerr)) === 'kAFAssistantErrorDomain 1101', '原生的错误代号记在计时里（版本角标显示）');
  check(await E(() => !window.EchoTalk.localSR() && window.EchoTalk.speechState().off === 'fails'), '连着两次本机没认出来：这次打开 App 不再试本机（off = fails）', await E(() => window.EchoTalk.speechState()));
  await E(() => window.EchoTalk.speechRefresh());
  check(await E(() => !window.EchoTalk.localSR()), '回到前台问一次 speechState：连着失败的照样记着（不像「没给权限」那样一打开就恢复）');
  target = await question(1);
  await E(t => localStorage.setItem('__cloudSay', t), target);
  await E(() => { window.__fakeNative.calls.length = 0; });
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 80, 100) && !(await calls()).includes('speechStart'), '第三题直接走云端（不再先试本机）');
  // 新引擎（SpeechAnalyzer）有声音不出字（2026-11-24 加「提前备好的分析器」时的保险）：出声 3.5 秒还一个字没有 → 不等到最长时间，这一句马上改走云端；
  // 用的是提前备好的（pre）就先把它关掉（下一次 speechStart 带 prearm:false），不算进「连着两次没认出来」
  await load(BASE(), { fake: { net: 'ok', speech: { state: ON, start: 'ok', engine: 'SpeechAnalyzer', pre: true, script: [[50, 'voice', 1]] } } });
  target = await question(0);
  await E(t => localStorage.setItem('__cloudSay', t), target);
  let tStuck = Date.now();
  await p.click('#mic'); await W(900);
  a = await E(() => ({ lv: +document.querySelector('#mic').style.getPropertyValue('--lv'), heard: document.querySelector('#heard').textContent }));
  check(a.lv > 0.3 && /在听/.test(a.heard), '闯关画面：正在听的话筒跟着声音鼓起来（--lv），那一行写着「在听」', a);
  const okStuck = await until(() => E(() => window.EchoGame.P().answered), 100, 100);
  tStuck = Date.now() - tStuck;
  s = await last();
  check(okStuck && s.eng === 'cloud' && s.fell === 'notext' && s.stuck === 1 && s.pre === 1 && tStuck > 3300 && tStuck < 6800, '新引擎出声 3.5 秒不出字：不干等到 8 秒，这一句改走云端，过了（' + tStuck + ' 毫秒）', s);
  check(await E(() => window.EchoTalk.localSR() && !window.EchoTalk.speechState().off), '只关掉「提前备好」，本机识别下一题照样先试（不算一次失败）', await E(() => window.EchoTalk.speechState()));
  check(await until(() => E(() => !document.querySelector('#mic') || document.querySelector('#mic').style.getPropertyValue('--lv') === ''), 20, 50), '听完了话筒上的 --lv 拿掉');
  target = await question(1);
  await fake({ speech: { pre: false, script: [[150, 'partial', target]] } });
  await p.click('#mic');
  await until(() => E(() => window.EchoGame.P().answered), 80, 100);
  s = await last();
  a = await E(() => window.__fakeNative.speech.log.filter(x => x.m === 'speechStart').slice(-1)[0].opts);
  check(s.eng === 'device' && a && a.prearm === false && s.noPre === 1, '下一题还是本机识别，speechStart 带着 prearm:false（这次打开 App 不再用提前备好的）', { s, a });
  // 本机这一次没认出字、云端又用不了（没有密钥）：按「没听清」回，有提示、算一次尝试，不停在「请说……」
  await load(BASE(), { fake: { key: '', speech: { state: ON, start: 'ok', script: [[100, 'voice', 1], [250, 'end', 'final']] } } });
  await question(0);
  await p.click('#mic');
  check(await until(() => E(() => !!window.EchoTalk.lastSpeech() && /没听清/.test(document.querySelector('#mic-hint').textContent)), 40), '本机没认出字、云端没有密钥：提示「没听清」', await p.textContent('#mic-hint'));
  a = await E(() => ({ heard: document.querySelector('#heard').textContent, miss: window.EchoGame.P().miss, s: window.EchoTalk.lastSpeech(), ls: window.EchoTalk.localSR() }));
  check(!/请说/.test(a.heard) && a.miss === 1 && a.s.fell === 'end-final' && a.s.err === 'no-speech' && a.ls, '「请说……」那一行清掉了、算一次没听清；本机下一题还先试（只失败了一次）', a);
  // 麦克风被拒（网页的 getUserMedia）：云端也要麦克风，直接弹「去打开」
  await load(BASE(), { fake: { net: 'ok', mic: 'blocked', speech: { state: ON, start: 'ok', script: [] } }, ls: { __mic: 'deny' } });
  await question(0);
  await p.click('#mic');
  check(await until(() => E(() => !document.querySelector('#modal').hidden && /麦克风/.test(document.querySelector('#sheet').textContent)), 40), '麦克风被拒：弹「为什么要用麦克风 / 去打开」（不白白再去连云端）');
  await W(300);   // 原生那一次可能比麦克风被拒晚回 ok：回了也要叫停
  c = await calls();
  a = await E(() => ({ fed: window.__fakeNative.speech.feeds.length, active: window.__fakeNative.speech.active }));
  check(!c.includes('wsOpen') && c.includes('speechStop') && a.fed === 0 && !a.active, '麦克风被拒时没去连云端、原生那一次也叫停了', { c: c.filter(x => /speech|ws/.test(x)), a });
  // 本机开不起来、云端又没有密钥：和以前没有 AI 时一样（先跳过）
  await load(BASE(), { fake: { key: '', speech: { state: ON, start: 'fail:unavailable', script: [] } } });
  await question(0);
  await p.click('#mic');
  check(await until(() => E(() => !document.querySelector('#p-skip').hidden), 40), '本机开不起来、也没有 AI 密钥：出现「先跳过」（和以前没有 AI 时一样）');
  s = await last();
  check(s && s.fell === 'unavailable' && s.err === 'nokey', '记着：本机 unavailable、云端没有密钥', s);

  // ---------- 5. 云端模式：不登录、没网也能做口语题（本机）；本机用不了照旧请他登录 ----------
  await load(BASE({ settings: Object.assign({}, BASE().settings, { learner: 'open' }), place: { v: 1, who: 'adult' } }), { ls: { 'echo-cloud-url': 'https://cloud.example.com' }, fake: { speech: { state: ON, start: 'ok', script: [] } } });
  check(await E(() => window.EchoCloud.on && !window.EchoAccount.signed() && window.EchoTalk.localSR() && !window.EchoGame.A.down()), '云端模式、没登录、本机识别能用：口语题不算「AI 用不了」');
  target = await question(0);
  await fake({ speech: { script: [[100, 'partial', target]] } });
  const hits0 = cloudHits;
  await ctx.setOffline(true);
  await W(200);
  check(await E(() => navigator.onLine === false), '（断网了）');
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 40, 50), '云端模式、没登录、没网：口语题照样能说、能过');
  a = await E(() => ({ modal: !document.querySelector('#modal').hidden, sheet: (document.querySelector('#sheet') || {}).textContent || '', L: window.EchoGame.dayLog() }));
  check(!a.modal && cloudHits === hits0 && !a.L.aiNoKey, '没弹「登录」、没去连服务器、不算「没有 AI」', { a: a.modal, sheet: a.sheet.slice(0, 80), hits: cloudHits - hits0 });
  // 复习里没网也出开口题（本机识别不用网）
  // （每道题开口还是排句子有一半是随机的：多出几次，开口题一次都没有才算错——没网又不能识别时一次都不会有）
  a = await E(today => { const G = window.EchoGame; G.S.rev.items['sent:13:2'] = { k: 'sent', w: 13, i: 2, b: 1, due: today, x: 1, c: today }; let t = []; for (let i = 0; i < 40; i++) t = t.concat(G.rev.build().map(q => q.type)); return t; }, TODAY);
  check(a.some(t => /^sr_/.test(t)), '没网时每日复习照样出开口题（本机识别不用网）', [...new Set(a)]);
  await ctx.setOffline(false);
  await W(200);
  // 这门语言的模型手机正在下（第一次用，2026-12-17）：告诉他等一会儿、先跳过；不弹「登录」、不记成本机用不了——装好了下一句就用本机
  await fake({ speech: { start: 'fail:preparing' } });
  await question(2);
  await p.click('#mic');
  check(await until(() => E(() => /正在准备这门语言/.test((document.querySelector('#mic-hint') || {}).textContent)), 30), '模型正在下：写「手机正在准备这门语言的识别」', await E(() => (document.querySelector('#mic-hint') || {}).textContent));
  a = await E(() => ({ modal: !document.querySelector('#modal').hidden, local: window.EchoTalk.localSR(), skip: window.EchoGame.A.down(), btn: !!document.querySelector('#p-skip') && !document.querySelector('#p-skip').hidden }));
  check(!a.modal && a.local && a.skip && a.btn, '不弹「登录」、本机还算能用、有「先跳过」', a);
  await p.screenshot({ path: out + '/speech-preparing.png' });
  await E(() => { window.EchoGame.T.RT.skipTill = 0; });
  // 本机用不了：照旧请他登录、先跳过
  await fake({ speech: { start: 'fail:unavailable' } });
  await question(1);
  await p.click('#mic');
  check(await until(() => E(() => !document.querySelector('#modal').hidden && !!document.querySelector('#sheet [data-act=ac_send], #sheet #ac-email')), 40), '本机用不了、没登录：照旧弹「登录」（大人、这里开着的；孩子和没开的地方不弹，见 who-gate.test.js）');
  check(await E(() => !window.EchoTalk.localSR() && window.EchoGame.A.down()), '之后照旧算「AI 用不了」（先跳过）');
  await p.screenshot({ path: out + '/speech-cloud-signin.png' });

  // ---------- 6. 开口前的小检查、设置页、周报、家长须知 ----------
  await load(BASE(), { fake: { speech: { state: ON, start: 'ok', script: [[100, 'partial', 'Hello']] } } });
  await E(() => window.EchoGame.A.check()); await W(300);
  await p.click('#chk-mic');
  check(await until(() => E(() => /本机识别/.test(document.querySelector('#chk-hint').textContent)), 40), '开口前的小检查：说了 Hello，写着「口语题用本机识别：在这台手机上听写，不用联网」', await p.textContent('#chk-hint'));
  a = await E(() => ({ S: window.EchoGame.S.micCheck, rows: document.querySelector('#chk').textContent }));
  check(!!a.S && /麦克风 ✅/.test(a.rows), '小检查过了（S.micCheck），麦克风一行打勾', a);
  await p.screenshot({ path: out + '/speech-check.png' });
  await E(() => { window.EchoGame.closeModal(); window.EchoGame.A.settings(); }); await W(300);
  check(/口语打分优先用本机识别。本机用不了或没听清时，可能会把这句的声音发去联网识别/.test(await p.textContent('#sheet')), '设置页写着：口语打分优先用本机识别，用不了时可能联网');
  await E(() => { window.EchoGame.closeModal(); window.EchoGame.reportSheet(); }); await W(300);
  check(/口语识别：本机 1 次、云端 0 次/.test(await p.textContent('#sheet')), '周报诊断一行：口语识别本机几次、云端几次、本机说完约几秒出分', (await p.textContent('#sheet')).slice(-260));
  // 家长须知（聊天页底下「ℹ️」）多一句：iPhone 上口语题在手机上识别、声音不上传
  await E(() => { window.EchoGame.closeModal(); const b = document.createElement('button'); b.dataset.act = 'talk_privacy'; b.id = '__pv'; document.body.appendChild(b); b.click(); }); await W(300);
  check(/在这台手机上/.test(await p.textContent('#sheet')) && /不上传/.test(await p.textContent('#sheet')), '家长须知：iPhone 上的口语题在这台手机上识别，这段声音不上传');
  // 英语界面：设置页那一行是英文
  await E(() => { window.EchoGame.closeModal(); window.EchoGame.S.settings.ui = 'en'; window.EchoGame.A.settings(); }); await W(300);
  const enSet = await p.textContent('#sheet');
  check(/Speaking scores use this device when possible/.test(enSet) && !/本机/.test(enSet), '英语界面：同一句是英文', enSet.slice(0, 300));
  await E(() => { const G = window.EchoGame; G.S.settings.ui = 'zh'; G.closeModal(); });

  check(!errs.length, 'iPhone 那几段没有报错', errs.slice(0, 3));
  // ---------- 6b. 说完等认完、几种听法、开头不丢、换采样率、话筒测试（2026-12-17，老板：「修好识别录音」） ----------
  await load(BASE(), { fake: { speech: { state: ON, start: 'ok', startMs: 30, engine: 'SpeechAnalyzer', fin: true, finMs: 250, script: [] } } });
  const say = (script, sp, o) => E(([sp]) => { Object.assign(window.__fakeNative.speech, { finText: null, finAlts: null, finMs: 250, marks: [] }, sp); }, [sp || {}]).then(() => listen(script, o));
  x = await say([[50, 'voice', 1], [100, 'partial', 'I want to'], [300, 'voice', 0]], { finText: 'I want to go home' }, {});
  check(x.r.text === 'I want to go home' && x.r.how === 'done' && x.s.fin >= 200 && x.s.fin < 600, '说完了先告诉手机「没有声音了」，等它把最后两个词认完再交卷（等了 ' + x.s.fin + ' 毫秒）', x);
  a = await E(() => window.__fakeNative.speech.marks.length);
  check(a === 1, '「没有声音了」只说一次', a);
  x = await say([[100, 'partial', 'I want to']], { finMs: 5000 }, {});
  check(x.r.text === 'I want to' && x.s.fin >= 600 && x.s.fin < 1000, '手机一直不回：最多等 0.7 秒就用听到的打分（' + x.s.fin + ' 毫秒）', x);
  x = await say([[100, 'partial', 'me llamo Pablo']], { finMs: 5000 }, { match: 1 });
  check(x.r.how === 'match' && x.s.fin == null && x.ms < 600, '已经对上答案的：当场结束，不等（' + x.ms + ' 毫秒）', x);
  x = await say([[100, 'partial', 'me llamo']], { finText: 'me llamo Pablo' }, { match: 1 });
  check(x.r.how === 'match' && x.r.text === 'me llamo Pablo', '等的时候对上了：当场结束', x.r);
  // 自己点了停：手指比最后一个词快，照样等认完
  a = await E(async () => {
    Object.assign(window.__fakeNative.speech, { script: [[50, 'voice', 1], [100, 'partial', 'I like']], finText: 'I like noodles', finMs: 200, marks: [] });
    const p = window.EchoTalk.listenOnce({ match: () => false });
    setTimeout(() => window.EchoTalk.stopListen(), 500);
    return p;
  });
  check(a.text === 'I like noodles' && a.how === 'user', '自己点了停：最后一个词也等认完', a);
  a = await E(async () => {
    Object.assign(window.__fakeNative.speech, { script: [[50, 'voice', 1]], finText: '', finMs: 200, marks: [] });
    const t0 = performance.now(), p = window.EchoTalk.listenOnce({ match: () => false });
    setTimeout(() => window.EchoTalk.stopListen(), 500);
    const r = await p; return { r, ms: performance.now() - t0, s: window.EchoTalk.lastSpeech() };
  });
  check(a.r.err === 'aborted' && a.ms < 1400 && !a.s.fell, '自己点了停、什么字都没有：是「停了」，不改走云端', a);
  // 老引擎那种「说完才出字」：人停了 1 秒多就收尾，不等满 5 秒
  await E(() => setTimeout(() => window.__micLevel(0), 900));
  x = await say([], { finText: 'apple' }, { short: true });
  check(x.r.text === 'apple' && x.r.how === 'silence' && x.ms < 4000, '说了一个词、停了，字还没出来：收尾让它出字，不等满 5 秒（' + x.ms + ' 毫秒）', x);
  await E(() => window.__micLevel(0.3));
  // 十来个词的句子只出声了 0.45 秒、字还没出来：多半是在想下一个词，等得和「听到的比这句话少」一样久（入门的 3 秒），不按 2.2 秒收尾
  await E(() => setTimeout(() => window.__micLevel(0), 450));
  x = await say([], { finText: 'I want to go' }, { units: 10, patient: true });
  check(x.r.text === 'I want to go' && x.r.how === 'silence' && x.ms > 3250 && x.ms < 5300, '长句子才说了一点点、字还没出来：多等一会儿再收尾（' + x.ms + ' 毫秒）', x);
  await E(() => window.__micLevel(0.3));
  // 几种听法跟着最新的一次走：字没变、手机这次只给一种了 → 以前那几种作废，不能再拿来打分
  x = await say([[100, 'partial', 'I like it', [{ text: 'I like it', conf: 1 }, { text: 'I like kites', conf: .96 }]], [250, 'partial', 'I like it']], { finMs: 5000 }, {});
  check(x.r.text === 'I like it' && !(x.r.alts || []).length, '手机后来只给一种听法了：前面那几种不留着', x.r);
  // 老的壳子（回话里没有 fin）：一段空的都不送，和以前一样当场结束
  x = await say([[100, 'partial', 'I like it']], { fin: false }, {});
  check(x.s.fin == null && x.s.lag < 850 && (await E(() => window.__fakeNative.speech.marks.length)) === 0, '老的壳子不认「没有声音了」：不送、不等', x);
  await E(() => { window.__fakeNative.speech.fin = true; });
  // 麦克风预热着：点话筒以后的声音从头就有（送给原生的加起来不比听的时间短）
  a = await E(async () => {
    const F = window.__fakeNative.speech; F.script = [[900, 'partial', 'me llamo Pablo']]; F.feeds.length = 0; F.startMs = 300;
    const t0 = performance.now(); await window.EchoTalk.listenOnce({ match: t => /Pablo/.test(t) });
    const ms = performance.now() - t0; F.startMs = 30;
    return { ms, fed: F.feeds.reduce((s, f) => s + f.bytes / 32, 0) };
  });
  check(a.fed >= a.ms - 260, '从点话筒那一刻起的声音都送到了（听了 ' + Math.round(a.ms) + ' 毫秒，送了 ' + Math.round(a.fed) + ' 毫秒）', a);

  // 几种听法：识别自己排的。读错的不能靠它过关
  const best = (t, text, c) => E(([t, text, c]) => { const r = window.EchoGame.A.bestOf(t, text, c); return { score: r.score, heard: r.heard, full: r.full }; }, [t, text, c]);
  const two = (a, b, conf) => [{ text: a, conf: 1 }, { text: b, conf }];
  for (const [t, bad, ok] of [['three', 'tree', 'three'], ['ship', 'sheep', 'ship'], ['I went home.', 'I want home', 'I went home'], ['He likes fish.', 'he like fish', 'he likes fish'], ['I can not swim.', 'I can swim', 'I can not swim']]) {
    const base = (await best(t, bad)).score, g = [];
    for (const c of [0, .5, .8, .9, .95]) g.push((await best(t, bad, two(bad, ok, c))).score);
    const low = (await best(t, bad, [{ text: bad, conf: 1 }, { text: bad + ' x', conf: .99 }, { text: ok, conf: .99 }])).score;
    check(g.every(v => v === base) && low <= Math.max(base, 84) && low < 85, '读成「' + bad + '」（' + base + ' 分）：「' + ok + '」只是把握低一点的另一种听法，不加分', { base, g, low });
  }
  a = await best('three', 'tree', [{ text: 'tree', conf: 1 }, { text: 'free', conf: .99 }, { text: 'three', conf: .99 }]);
  check(a.score < 60, 'three 排在第三种听法里：读成 tree 照样不过', a);
  a = await best('three', 'tree', two('tree', 'three', .98));
  check(a.score === 84 && a.heard === 'three', '两种听法几乎一样有把握：能过，最多 84 分（不给 Perfect）', a);
  a = await best('I like noodles.', 'I like new dolls', two('I like new dolls', 'I like noodles', 0));
  check(a.score === 84 && a.heard === 'I like noodles', '只是断词不一样（new dolls / noodles）：第二种算，最多 84 分，显示的是打分用的那句', a);
  a = await best('I like noodles.', 'I like new dolls', [{ text: 'I like new dolls', conf: 1 }, { text: 'I like new dogs', conf: 0 }, { text: 'I like noodles', conf: 0 }]);
  check(a.score < 60, '没有把握可看：只看第二种', a);
  a = [await best('He is a doctor.', 'he is a daughter', two('he is a daughter', 'he is a doctor', .97)), await best('He is a doctor.', 'he is a daughter', two('he is a daughter', 'he is a doctor', .85)), await best('He is a doctor.', 'he is a daughter', two('he is a daughter', 'he is a doctor', .5))];
  check(a[0].score === 100 && a[1].score === 84 && a[2].score < 60, '普通的词：一样有把握照常打分，差一点最多 84 分，差得多不算', a);
  // 整条路走一遍：事件里带着几种听法 → 过关、显示的是打分用的那句、计时记录里有 nalt / pick
  target = await question(0); w = words(target);
  const off = w.slice(0, -2).concat(['blue', 'banana']).join(' ');
  await fake({ speech: { script: [[200, 'partial', off, [{ text: off, conf: 1 }, { text: target, conf: .9 }]]], finText: off, finAlts: [{ text: off, conf: 1 }, { text: target, conf: .9 }] } });
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 60, 50), '第二种听法对上了（把握九成）：过关');
  a = await E(() => ({ heard: document.querySelector('#heard').textContent, score: document.querySelector('#score').textContent, s: window.EchoTalk.lastSpeech() }));
  check(a.heard.includes(target.replace(/[.!?]$/, '')) && /84/.test(a.score) && a.s.nalt === 2 && a.s.pick === 1, '显示打分用的那一句、最多 84 分；角标看得到给了几种、用的第几种', a);
  // 「看错了也过」的反面：同一题，第二种只有一半把握
  target = await question(1); w = words(target);
  const off2 = w.slice(0, -2).concat(['blue', 'banana']).join(' '), al2 = [{ text: off2, conf: 1 }, { text: target, conf: .5 }];
  await fake({ speech: { script: [[200, 'partial', off2, al2]], finText: off2, finAlts: al2 } });
  await p.click('#mic');
  await until(() => E(() => window.EchoGame.P().tries > 0 || window.EchoGame.P().answered), 60, 50);
  a = await E(() => ({ tries: window.EchoGame.P().tries, answered: window.EchoGame.P().answered }));
  check(a.tries === 1 && !a.answered, '第二种听法只有一半把握：照第一种打分，不给过', a);

  // 真的按钮走一遍：说到一半自己点话筒停 → 等手机认完最后一个词再打分；换题、回首页这些是程序叫停的 → 当场结束，下一题点话筒马上能说
  target = await question(0); w = words(target);
  await fake({ speech: { script: [[150, 'voice', 1], [200, 'partial', w.slice(0, -1).join(' ')]], finText: target, finAlts: null, finMs: 250 } });
  await p.click('#mic');
  await until(() => E(() => window.__heard.some(t => !/^(🎤|🎧)/.test(t))), 60, 50);   // 字出来了（不是「请说」）
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 40, 50), '自己点话筒停：最后一个词认完了才打分，过关', await last());
  s = await last();
  check(s.eng === 'device' && s.fin >= 150 && s.fin < 1000, '是等手机认完的（等了 ' + s.fin + ' 毫秒），不是点停以前就对上了', s);
  await question(1);
  await fake({ speech: { script: [[150, 'voice', 1], [200, 'partial', 'I']], finText: 'I', finMs: 5000 } });
  await p.click('#mic');
  await until(() => E(() => window.__heard.some(t => !/^(🎤|🎧)/.test(t))), 60, 50);   // 字出来了（不是「请说」）
  a = await E(async () => {
    const G = window.EchoGame, on = G.T.RT.listening; G.goHome();
    await new Promise(r => setTimeout(r, 60));
    const off = G.T.RT.listening; return { on, off, how: window.EchoTalk.lastSpeech().how, active: window.__fakeNative.speech.active };
  });
  check(a.on && !a.off && a.how === 'user' && !a.active, '回首页：当场不听了（不再挂着等手机认完），手机那边也停了', a);
  await fake({ speech: { finText: null, finMs: 250 } });

  // 换采样率：人声原样过，8kHz 以上的压掉（以前会折回来变成沙沙声）；量人声：碰一下不算开口
  a = await E(() => {
    const tone = (f, rate) => { const st = { pos: 0 }, out = []; for (let i = 0; i < rate / 2; i += 128) { const b = new Float32Array(128); for (let j = 0; j < 128; j++) b[j] = Math.sin(2 * Math.PI * f * (i + j) / rate); out.push(...window.EchoTalk._to16(b, rate, st)); } const s = out.slice(400, -100); return { n: out.length, db: 20 * Math.log10(Math.sqrt(s.reduce((x, v) => x + v * v, 0) / s.length) * Math.SQRT2) }; };
    const m = window.EchoTalk._voiceMeter(); let t = 0; const add = (v, n) => { for (let i = 0; i < n; i++) { t += 8; m.add(v, .008, t); } };
    add(.002, 60); add(.3, 6); add(.002, 60); const tap = m.on; add(.012, 30); const soft = m.on != null; add(.002, 60);
    return { k1: tone(1000, 48000), k6: tone(6000, 48000), k10: tone(10000, 48000), k12: tone(12000, 44100), tap, soft, still: m.still() };
  });
  check(Math.abs(a.k1.db) < .5 && Math.abs(a.k6.db) < 1 && a.k10.db < -40 && a.k12.db < -40 && Math.abs(a.k1.n - 8000) < 60, '48kHz → 16kHz：1k、6k 原样，10k 以上压掉 40 分贝以上', a);
  check(a.tap === null && a.soft && a.still > .3, '碰一下话筒不算开口；安静的房间里小声说话算；停了认得出来', a);

  // 「连着两次没认出来」只歇 2 分钟
  a = await E(async () => {
    const F = window.__fakeNative.speech; F.start = 'fail:error'; F.script = [];
    for (let i = 0; i < 2; i++) await window.EchoTalk.listenOnce({ match: () => false });
    const off = [window.EchoTalk.speechState().off, window.EchoTalk.localSR()], now = Date.now; F.start = 'ok';
    Date.now = () => now() + 125000; const back = window.EchoTalk.localSR(); Date.now = now;
    return { off, back };
  });
  check(a.off[0] === 'fails' && a.off[1] === false && a.back === true, '连着两次出错：先不用本机；2 分钟以后再给它一次机会', a);

  // 话筒测试：设置里一行 → 说一句 → 听到的、声音大小、用的哪个识别、多久出字、放出来听；不联网、不存
  await load(BASE(), { fake: { speech: { state: ON, start: 'ok', startMs: 30, engine: 'SpeechAnalyzer', fin: true, finMs: 150, finText: 'hello this is a test', script: [[400, 'voice', 1], [900, 'partial', 'hello this'], [1300, 'partial', 'hello this is a test'], [1500, 'voice', 0]] } } });
  for (const ui of ['zh', 'en']) {
    if (ui === 'en') { await E(() => window.EchoGame.A.settings()); await W(150); await p.click('#set-ui button[data-l=en]'); await W(200); }
    await E(() => window.EchoGame.A.settings()); await W(200);
    check(await E(() => !!document.querySelector('#sheet [data-act=micTest]')), ui + ' 设置里有「话筒测试」');
    await p.click('#sheet [data-act=micTest]'); await W(200);
    await p.screenshot({ path: out + '/speech-mictest-' + ui + '-0.png' });
    const n0 = (await calls()).filter(c => /wsOpen|^post/.test(c)).length, ls0 = await E(() => JSON.stringify(localStorage).length);
    await p.click('#mt-mic'); await W(500);
    await until(() => E(() => parseFloat(document.querySelector('#mt-lv').style.width) > 20), 30, 50);   // 机器忙时麦克风开得慢
    a = await E(() => ({ lv: parseFloat(document.querySelector('#mt-lv').style.width), on: document.querySelector('#mt-mic').classList.contains('on') }));
    check(a.on && a.lv > 20, ui + ' 说的时候音量条在动', a);
    await p.screenshot({ path: out + '/speech-mictest-' + ui + '-1.png' });
    check(await until(() => E(() => document.querySelectorAll('#mt-out li').length >= 4), 60, 50), ui + ' 说完出结果', await E(() => document.querySelector('#sheet').textContent));
    a = await E(() => ({ t: document.querySelector('#mt-out').textContent, play: !document.querySelector('#mt-play').hidden, hint: document.querySelector('#mt-hint').textContent }));
    check(/hello this is a test/.test(a.t) && /\d\.\d/.test(a.t) && a.play && (ui === 'zh' ? /手机本机/.test(a.t) : /This phone/.test(a.t) && !/[一-鿿]/.test(a.t)), ui + ' 写着听到的、用的手机本机、几秒出字，录音能放', a);
    check((await calls()).filter(c => /wsOpen|^post/.test(c)).length === n0, ui + ' 没有连服务器');
    await W(250);
    await p.screenshot({ path: out + '/speech-mictest-' + ui + '-2.png' });
    await p.click('#mt-play'); await W(300);
    check(await E(() => /正在放|Playing/.test(document.querySelector('#mt-play').textContent)), ui + ' 点「听录到的声音」就放', await E(() => document.querySelector('#mt-play').textContent));
    await p.click('#sheet [data-act=close]'); await W(150);
    check(await E(() => document.querySelector('#modal').hidden), ui + ' 关掉');
    check(Math.abs((await E(() => JSON.stringify(localStorage).length)) - ls0) < 2000, ui + ' 录音没有存下来');
  }
  // 说到一半关掉：麦克风停下来、不留着
  await E(() => window.EchoGame.A.settings()); await W(150);
  await p.click('#sheet [data-act=micTest]'); await W(150);
  await fake({ speech: { finMs: 5000 } });   // 手机迟迟不回：关掉弹窗不是「自己点停」，不等它
  await p.click('#mt-mic');
  await until(() => E(() => /hello/.test(document.querySelector('#mt-heard').textContent)), 60, 50);
  a = await E(async () => { const on = window.EchoGame.T.RT.listening; window.EchoGame.closeModal(); await new Promise(r => setTimeout(r, 60)); return { on, off: window.EchoGame.T.RT.listening, active: window.__fakeNative.speech.active }; });
  check(a.on && !a.off && !a.active, '说到一半关掉弹窗：当场停下来（不挂在那儿等手机认完，下一题点话筒马上能用）', a);
  check(!errs.length, '这一段没有报错', errs.slice(0, 3));
  await ctx.close();

  // ---------- 7. 安卓、网页版：和以前一样 ----------
  ({ ctx, p, errs } = await newPage({ platform: 'android', edition: 'family', key: 'sk-fake', net: 'ok', mic: 'granted', pin: '1234' }));
  await p.goto(PAGE);
  await load(BASE(), { ls: { __noios: '1' }, fake: { net: 'ok' } });
  check(await E(() => !window.ECHO_IOS && typeof window.EchoNative.speechStart === 'undefined' && !window.EchoTalk.localSR()), '安卓（家庭版）：没有本机识别的方法，localSR() 是 false');
  target = await question(0);
  await E(t => localStorage.setItem('__cloudSay', t), target);
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 80, 100), '安卓：口语题照旧走阿里云实时识别，过了');
  c = await calls(); s = await last();
  check(c.includes('wsOpen') && s.eng === 'cloud' && !s.fell && (await L()).asrN === 1 && !(await L()).srDev, '安卓：连了实时识别、算 AI 用量、周报的本机计数没有', { c: c.filter(x => /ws|speech/.test(x)), s });
  // 云端那条路：听的时候麦克风不出声（以前这条路的计时都在收到声音时才跑，会一直等）：1 秒后重开，接着听
  target = await question(1);
  await E(t => localStorage.setItem('__cloudSay', t), target);
  let mc = await E(() => window.__micOpens || 0);
  await E(() => window.EchoTalk._micMute()); await W(500);   // 预热的那个不出声有一会儿了：开口前就该发现
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 80, 100), '安卓 / 云端：预热的麦克风不出声 → 开口前重开，照样过');
  check((await E(() => window.__micOpens)) === mc + 1 && (await last()).stale >= 1, '安卓 / 云端：重开了一次', await last());
  target = await question(2);
  await E(t => localStorage.setItem('__cloudSay', t), target);
  mc = await E(() => window.__micOpens || 0);
  await E(() => { const F = window.__fakeNative, on = F.onWsOpen; F.onWsOpen = (id, url, cb) => { on(id, url, cb); setTimeout(() => window.EchoTalk._micMute(), 30); F.onWsOpen = on; }; });   // 连上的那一下就断声音
  await p.click('#mic');
  check(await until(() => E(() => window.EchoGame.P().answered), 80, 100), '安卓 / 云端：听的时候麦克风不出声 → 1 秒后重开，接着听，过了', await last());
  s = await last();
  check((await E(() => window.__micOpens)) === mc + 1 && s.remic === 1, '安卓 / 云端：听的时候重开了一次（remic 1）', s);
  // 云端那条路也一样：听到的比这句话少，服务器说「这一段完了」以后多等一会儿
  const cloudListen = (say, say2, ms2, o) => E(async ([say, say2, ms2, o]) => {
    window.EchoGame.closeModal();
    localStorage.setItem('__cloudSay', say);
    if (say2) { localStorage.setItem('__cloudSay2', say2); localStorage.setItem('__cloudSay2Ms', String(ms2)); } else localStorage.removeItem('__cloudSay2');
    const t0 = performance.now();
    const r = await window.EchoTalk.listenOnce(Object.assign({ match: () => false }, o));
    localStorage.removeItem('__cloudSay2');
    return { r, ms: Math.round(performance.now() - t0), s: window.EchoTalk.lastSpeech() };
  }, [say, say2 || '', ms2 || 0, o || {}]);
  let y = await cloudListen('Sí, soy ánimo, me', 'llamo Pablo', 1000, { units: 6 });
  check(y.r.text === 'Sí, soy ánimo, me llamo Pablo' && y.s.eng === 'cloud' && y.s.lack === 2000, '安卓 / 云端：听到 4 个词（这句话 6 个）、停 1 秒又接着说：没掐断', y);
  y = await cloudListen('Sí, soy ánimo, me', '', 0, { units: 6 });
  check(y.r.text === 'Sí, soy ánimo, me' && y.s.lag >= 1300 && y.s.lag < 2300, '安卓 / 云端：后面真的不说了，多等 1.4 秒结束（' + y.s.lag + ' 毫秒）', y);
  y = await cloudListen('I like it', '', 0, { units: 3 });
  check(y.r.text === 'I like it' && y.s.lag >= 450 && y.s.lag < 1000 && !y.s.lack, '安卓 / 云端：词够数，还是等 0.5 秒（' + y.s.lag + ' 毫秒）', y);
  y = await cloudListen('I like', 'it', 1000, {});
  check(y.r.text === 'I like', '安卓 / 云端：不知道这句话多长（没给 units）：和以前一样', y);
  await E(() => { window.EchoGame.closeModal(); window.EchoGame.reportSheet(); }); await W(300);
  check(!/口语识别：本机/.test(await p.textContent('#sheet')), '安卓的周报诊断一行和以前一样（没有本机识别那一截）');
  // 云端刚出半句就点停。比较实发包与网页保存的 WAV，确认结尾没留在缓冲里。
  a = await E(async () => {
    const T = window.EchoTalk, F = window.__fakeNative, prev = F.onWsSend;
    const parts = []; let once = false;
    F.onWsSend = (id, text, cb) => {
      const msg = JSON.parse(text);
      if (!msg.audio) return;
      parts.push(atob(msg.audio));
      if (once || parts.length < 4) return;
      once = true;
      cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.text', text: 'test' }));
      setTimeout(() => T.stopListen(false), 70);
      setTimeout(() => cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.completed', transcript: 'test ending' })), 180);
    };
    try {
      const r = await T.listenOnce({ keep: true });
      return { text: r.text, sent: parts.join('').length, kept: r.wav && r.wav.length - 44 };
    } finally { F.onWsSend = prev; }
  });
  check(a.sent > 0 && a.sent === a.kept && a.text === 'test ending', '手动停，实时云端收到完整尾包，等最终文字', a);
  // 教学没有 .mic，只有中间结果。定时停直接交字，退出教学丢弃，不等服务器也不整段重传。
  for (const cancel of [false, true]) {
    a = await E(async cancel => {
      const S = window.EchoGame.speech, F = window.__fakeNative, prev = F.onWsSend;
      let stopped = 0, packets = 0;
      F.onWsSend = (id, text, cb) => {
        if (!JSON.parse(text).audio || ++packets !== 4) return;
        cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.text', text: "I'm 小明", stash: '' }));
        setTimeout(() => { stopped = performance.now(); S.stopListening(cancel ? 'cancel' : undefined); }, 640);
      };
      try {
        const result = await S.recognize(null, null, { patient: true });
        return { result, wait: performance.now() - stopped, how: window.EchoTalk.lastSpeech().how };
      } finally { F.onWsSend = prev; }
    }, cancel);
    check(a.how === 'user' && a.wait < 500 && (cancel ? a.result.err === 'aborted' && !a.result.alts.length : a.result.alts[0] === "I'm 小明"),
      cancel ? '云端换页取消，清掉文字' : '教学定时停，姓名空立即拿到已有文字', a);
  }
  // 点了停、还在等最后几个字的时候换页：马上收，不交字
  a = await E(async () => {
    const T = window.EchoTalk, F = window.__fakeNative, prev = F.onWsSend;
    let cut = 0, packets = 0;
    F.onWsSend = (id, text, cb) => {
      if (!JSON.parse(text).audio || ++packets !== 4) return;
      cb(id, 'message', JSON.stringify({ type: 'conversation.item.input_audio_transcription.text', text: 'I like', stash: '' }));
      setTimeout(() => T.stopListen(false), 60);
      setTimeout(() => { cut = performance.now(); T.stopListen(true, true); }, 160);
    };
    try { const r = await T.listenOnce({}); return { r, wait: performance.now() - cut }; } finally { F.onWsSend = prev; }
  });
  check(a.r.err === 'aborted' && !a.r.text && a.wait < 400, '点停以后等尾字时换页，马上取消', a);
  // iPhone 的假桥、但不是 App（没有 ECHO_IOS）：也不用本机识别
  await ctx.close();
  ({ ctx, p, errs } = await newPage({ platform: 'ios', edition: 'family', key: 'sk-fake', net: 'ok', mic: 'granted', pin: '1234', speech: { state: ON, start: 'ok' } }));
  await p.goto(PAGE);
  await load(BASE(), { ls: { __noios: '1' } });
  check(await E(() => !window.ECHO_IOS && !window.EchoTalk.localSR()), '没有 window.ECHO_IOS（不是 iPhone App）：不用本机识别');
  await ctx.close();
  // 网页版（没有原生桥）
  ({ ctx, p, errs } = await newPage(null));
  await p.goto(PAGE);
  await p.waitForFunction(() => window.EchoTalk && window.EchoGame);
  check(await E(() => !window.EchoNative && !window.EchoTalk.localSR() && window.EchoTalk.lastSpeech() === null), '网页版：没有本机识别');
  check(!errs.length, '安卓、网页版没有报错', errs.slice(0, 3));
  await ctx.close();

  await b.close();
  srv.close();
  console.log(fails ? `\n✗ ${fails} 项没过` : '\n全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
