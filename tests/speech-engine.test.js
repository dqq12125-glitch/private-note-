// 手机的识别引擎自己出错（2026-12-23）：不是「没听清」，不怪说话的人。
//  1. talk.js：云端用不了时，用刚录好的声音自动再试一次（不用他再说一遍）；第二次认出来了就照常打分；
//     两次都错 → err 'engine'，歇 2 分钟（off = 'fails'）；云端用得了的照旧同一次里走云端，不多试
//  2. 闯关、复习：不算一次尝试（P.miss 不加）、话里写着不怪他、给「先跳过」；选回答的 Boss 题直接点
//  3. 对战：这一回合当场换成听音选招，写的是手机的识别出了问题（不写 AI、不写联网）
//  4. 大地图：说话任务换成「听一听，点出听到的那句」；选回答的直接点；点错了再放一遍、不算错
//  5. 过了 2 分钟，说话任务又是用嘴说
// 上课那一处在 tests/teach-lesson.test.js（6g），聊天在 tests/talk.test.js。运行：node tests/speech-engine.test.js（约 1 分钟；--only=1,3）
const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');
const FN = require('./fake-native');
const out = path.join(__dirname, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const ROOT = path.join(__dirname, '..');
const ONLY = (process.argv.find(a => /^--only=/.test(a)) || '').slice(7).split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(String(k));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.ogg': 'audio/ogg' };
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
const BASE = o => Object.assign({
  seenIntro: true, micCheck: TODAY, homeTab: 'quiz', player: { gender: 'boy', name: 'Tom' },
  settings: { tts: 'online', mode: 'auto', sfx: false, music: 'off', gfx: '2d', gate: false },
  mon: { v: 2, box: [{ uid: 'a', sp: 'emberpup', lv: 14, xp: 0 }], team: ['a'], dex: { emberpup: 'caught' }, balls: 5, potions: 3, bag: {}, badges: {} },
  world: { v: 2, started: true, map: 't0', x: 8, y: 22, dir: 'up', flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1 } },
  rev: { v: 1, items: {} }, book: { at: 0, mix: 0.6, view: 'book', vb: '' },
}, o || {});
const ON = { auth: 'authorized', mic: 'granted', onDevice: true, available: true, locale: 'en-US', engine: 'SFSpeechRecognizer' };
const BAD = [[60, 'voice', 1], [900, 'error', 'kLSRErrorDomain 300']];   // 900 毫秒：等麦克风真的有声音进来（和 speech.test.js 一样）
// 念的声音换成一声都不出、马上念完的；记下念了什么（数「放一遍」）
function quiet() {
  window.__said = [];
  const hook = () => { const E = window.EchoWorld && EchoWorld._debug && EchoWorld._debug().E; if (E && !E.__q) { E.__q = 1; E.say = async t => { window.__said.push(t); return true; }; } };
  setInterval(hook, 50);
}
function fakeMic() {
  const F = window.__fakeNative; if (F) { let o = {}; try { o = JSON.parse(localStorage.getItem('__fakeOpts') || '{}'); } catch (e) { o = {}; } const sp = o.speech; delete o.speech; Object.assign(F, o); if (sp) Object.assign(F.speech, sp); }
  window.ECHO_IOS = 1;
  const md = navigator.mediaDevices; if (!md) return;
  md.getUserMedia = async () => {
    const ac = new AudioContext(), dest = ac.createMediaStreamDestination(), osc = ac.createOscillator(), g = ac.createGain();
    osc.frequency.value = 320; g.gain.value = .3; osc.connect(g); g.connect(dest); osc.start();
    window.__micOpens = (window.__micOpens || 0) + 1; (window.__keep = window.__keep || []).push([ac, osc, g]);
    return dest.stream;
  };
}

(async () => {
  const srv = await serve(), PAGE = 'http://echo.localhost:' + srv.address().port + '/index.html';
  const b = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--disable-audio-output'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 } });
  await ctx.route(u => !/^http:\/\/echo\.localhost:/.test(u.href), r => r.abort());
  const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(6000);
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(FN.install, { platform: 'ios', edition: 'family', key: '', net: 'offline', mic: 'granted', pin: '1234' });
  await p.addInitScript(fakeMic); await p.addInitScript(quiet);
  const W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
  const until = async (fn, max = 100, gap = 100) => { for (let i = 0; i < max; i++) { if (await fn()) return true; await W(gap); } return false; };
  const load = async (s, speech, more) => {
    await E(([s, o]) => {
      Object.keys(localStorage).filter(k => /^echo-|^__/.test(k)).forEach(k => localStorage.removeItem(k));
      localStorage.setItem('__fakeOpts', JSON.stringify(o)); localStorage.setItem('echo-island-v1', JSON.stringify(s));
    }, [s, Object.assign({ key: '', speech: Object.assign({ state: ON, start: 'ok', script: [] }, speech) }, more)]);
    await p.reload();
    await p.waitForFunction(() => window.EchoGame && !document.querySelector('#home').hidden);
    await until(() => E(() => window.EchoTalk.localSR()), 40, 50);
  };
  const sp = o => E(o => Object.assign(window.__fakeNative.speech, o), o);
  const starts = () => E(() => window.__fakeNative.speech.log.filter(x => x.m === 'speechStart').length);
  const question = async (i, type) => { await E(([i, type]) => { document.querySelector('#modal').hidden = true; window.EchoGame.playQs([[type || 'sr_w', 13, i]]); }, [i, type]); await W(900); return E(() => window.EchoGame.P().q.target); };
  await p.goto(PAGE);

  let a, target;
  if (want(1)) {
    // 第一次引擎出错、第二次认出来：他只说了一遍
    await load(BASE(), {});
    target = await question(0);
    await sp({ scripts: [BAD, [[250, 'partial', target]]], feeds: [] });
    let n = await starts();
    await p.click('#mic');
    check(await until(() => E(() => window.EchoGame.P().answered)), '引擎出了一次错：自动再试一次，这一次认出来了，过了');
    a = await E(() => ({ s: EchoTalk.lastSpeech(), opens: window.__micOpens, miss: EchoGame.P().miss, off: EchoTalk.speechState().off, f: __fakeNative.speech.feeds.map(x => x.sid) }));
    check(await starts() - n === 2 && a.s.eng === 'device' && /kLSRErrorDomain 300/.test(a.s.tried || '') && !a.miss && !a.off, '一共开了两次、记着第一次是什么错；不算没听清、本机没有歇着', a);
    const sids = [...new Set(a.f)], second = a.f.filter(x => x === sids[1]).length, first = a.f.filter(x => x === sids[0]).length;
    check(a.opens === 1 && first >= 3 && second >= first - 1, '麦克风没有重开；第二次收到了第一次已经录好的声音（' + first + ' 段 → ' + second + ' 段）', a.f.length);

    // 两次都出错：不怪他
    await load(BASE(), { script: BAD });
    await question(0);
    n = await starts();
    await p.click('#mic');
    check(await until(() => E(() => /不是你说得不好/.test(document.querySelector('#mic-hint').textContent))), '两次都出错：写着「手机的语音识别出了点问题，不是你说得不好」', await p.textContent('#mic-hint'));
    a = await E(() => ({ P: { miss: EchoGame.P().miss, tries: EchoGame.P().tries, ans: EchoGame.P().answered }, s: EchoTalk.lastSpeech(), off: EchoTalk.speechState().off, skip: !document.querySelector('#p-skip').hidden, heard: document.querySelector('#heard').textContent, modal: !document.querySelector('#modal').hidden, down: EchoGame.A.down() }));
    check(await starts() - n === 2 && a.s.err === 'engine' && a.off === 'fails', '只自动再试一次，不没完没了；先歇 2 分钟', a);
    check(!a.P.miss && !a.P.tries && !a.P.ans && a.skip && a.down && !a.modal && !/请说|在听/.test(a.heard), '不算一次尝试、给「先跳过」、不弹登录、「请说……」那一行清掉', a);
    check((await p.textContent('#p-skip')) === '先跳过', '跳过按钮不说「联网后要补说」（不是没网）', await p.textContent('#p-skip'));
    await p.screenshot({ path: out + '/engine-practice.png' });
    // 开都开不起来（start 就报错）也一样
    await load(BASE(), { start: 'fail:error' });
    await question(0);
    n = await starts();
    await p.click('#mic');
    check(await until(() => E(() => /不是你说得不好/.test(document.querySelector('#mic-hint').textContent))) && await starts() - n === 2, '一开就报错的：也是再试一次，还不行就写不怪他', await p.textContent('#mic-hint'));
    // 没说话（1110）不是引擎出错：照旧「没听清」、算一次
    await load(BASE(), { script: [[700, 'error', 'kAFAssistantErrorDomain 1110']] });
    await question(0);
    n = await starts();
    await p.click('#mic');
    await until(() => E(() => !!document.querySelector('#mic-hint').textContent && !document.querySelector('#mic').classList.contains('on')));
    check(await starts() - n === 1 && !/不是你说得不好/.test(await p.textContent('#mic-hint')), '手机说「没听到说话」（1110）：不当成引擎出错，不自动再试', await p.textContent('#mic-hint'));
    // 云端用得了：照旧同一次里走云端，不多试一次本机
    await load(BASE(), { script: BAD }, { key: 'sk-fake', net: 'offline' });
    await question(0);
    n = await starts();
    await p.click('#mic');
    await until(() => E(() => { const s = EchoTalk.lastSpeech(); return !!s; }));
    a = await E(() => ({ s: EchoTalk.lastSpeech(), ws: __fakeNative.calls.includes('wsOpen') }));
    check(await starts() - n === 1 && a.ws && a.s.err !== 'engine', '有 AI 密钥的：本机出错以后照旧走云端，不多试一次本机', a);
  }

  if (want(2)) {
    // Boss 题（选回答说出来）：直接点
    await load(BASE(), { script: BAD });
    await E(() => { document.querySelector('#modal').hidden = true; EchoGame.playQs([['bt', 13, 0]]); }); await W(900);
    if (await p.$('#mic')) {
      await p.click('#mic');
      check(await until(() => E(() => { const P = EchoGame.P(); return P && P.btChoose; })), 'Boss 题：引擎出错当场改成点的');
      check(/不是你说得不好/.test(await p.textContent('#mic-hint').catch(() => '')) && await E(() => !EchoGame.P().miss && !EchoGame.P().tries), '写着不怪他、不算一次尝试');
    } else check(false, 'Boss 题没有话筒，测不了', await E(() => EchoGame.P().q.type));
  }

  if (want(3)) {
    await load(BASE(), { script: BAD });
    await E(() => MonsterGame.battle('wild', 0, { onEnd() {}, foes: [MonsterGame.newMon('twigling', 14)] }));
    check(await until(() => p.$('#b-panel [data-act=bMove]'), 160), '对战开始');
    await p.click('[data-act=bMove][data-i="1"]'); await W(200);
    await p.click('#b-mic');
    check(await until(() => p.$('#b-panel .b-listen')), '对战：引擎出错，这一回合当场换成听音选招（不用再失败一次）');
    a = await E(() => { const B = MonsterGame._b(); return { t: document.querySelector('#b-panel').textContent, n: document.querySelectorAll('#b-panel .b-listen .opt').length, ci: B.task.lopts.findIndex(o => o.c), toast: (document.querySelector('#toast') || {}).textContent }; });
    check(/手机的语音识别/.test(a.t) && !/AI|联网/.test(a.t) && a.n >= 2, '面板写的是手机的识别出了问题，不说 AI、不说联网', a);
    await p.screenshot({ path: out + '/engine-battle.png' });
    await p.click('#b-panel .b-listen .opt >> nth=' + a.ci);
    check(await until(() => E(() => MonsterGame._b() && MonsterGame._b().turn !== 'show' && MonsterGame._b().turn !== 'task'), 60), '点对了照常出招');
  }

  if (want(4)) {
    await load(BASE(), { script: BAD });
    await E(() => { const x = document.createElement('button'); x.dataset.act = 'wEnter'; document.body.appendChild(x); x.click(); x.remove(); });
    check(await until(() => E(() => !!(window.EchoWorld && EchoWorld._debug().M) && !document.querySelector('#world').hidden), 60), '进大地图');
    const clear = async () => { for (let i = 0; i < 30 && await E(() => !!EchoWorld._debug().dlg); i++) { await E(() => { const s = document.querySelector('#w-dlg [data-act=wAiSkip]:not([hidden])') || document.querySelector('#w-dlg [data-act=wPick]'); if (s) s.click(); else { const a = document.querySelector('#world [data-act=wA]'); if (a) a.click(); } }); await W(120); } };
    await clear();
    const ask = pg => E(pg => { window.__passed = null; EchoWorld._debug().talk([Object.assign(pg, { pass: s => { window.__passed = s; return []; } })]); }, pg);
    // 说话任务：说一句 → 引擎出错 → 换成听的
    await ask({ who: 'Kai', en: 'Say hello to me!', zh: '大声说：你好，小凯！', kind: 'speak', target: 'Hello, Kai!' });
    await until(() => p.$('#w-mic'));
    await p.click('#w-mic');
    check(await until(() => E(() => document.querySelectorAll('#w-dlg .opts .opt').length >= 2)), '大地图说话任务：换成几句里点一句');
    a = await E(() => ({ mic: !!document.querySelector('#w-mic'), hint: document.querySelector('#w-hint').textContent, opts: [...document.querySelectorAll('#w-dlg .opt')].map(x => x.textContent), said: window.__said.slice(-1)[0], say: !!document.querySelector('#w-say') }));
    check(!a.mic && /不怪你/.test(a.hint) && /听一听/.test(a.hint) && new Set(a.opts).size === a.opts.length && a.opts.includes('Hello, Kai!'), '话筒收起、写着不怪他；选项不重复、里面有要说的那句', a);
    check(await until(() => E(() => window.__said.includes('Hello, Kai!')), 30), '把那一句放了一遍', a);
    await p.screenshot({ path: out + '/engine-map.png' });
    const n0 = await E(() => window.__said.length), bad = a.opts.findIndex(t => t !== 'Hello, Kai!'), good = a.opts.indexOf('Hello, Kai!');
    await p.click('#w-dlg .opt >> nth=' + bad);
    a = await E(([k, n0]) => ({ off: document.querySelectorAll('#w-dlg .opt')[k].disabled, again: window.__said.length > n0, dlg: !!EchoWorld._debug().dlg, passed: window.__passed }), [bad, n0]);
    check(a.off && a.again && a.dlg && a.passed === null, '点错了：那一句灰掉、再放一遍，接着挑', a);
    const spoken = await E(() => EchoGame.S.stats.spoken);
    await p.click('#w-dlg .opt >> nth=' + good);
    check(await until(() => E(() => !EchoWorld._debug().dlg)), '点对了：剧情接着走');
    a = await E(() => ({ passed: window.__passed, e: EchoGame.S.rev.items['free:hello kai'], spoken: EchoGame.S.stats.spoken, L: EchoGame.dayLog() }));
    check(a.passed !== null && a.e && a.e.owe === 1 && a.spoken === spoken && a.L.aiListen >= 1, '不算开口、这一句放进复习以后再说', a);
    // 歇着的 2 分钟里：下一个说话任务一上来就是听的
    await ask({ who: 'Kai', en: 'Please say: I like your hat!', zh: '说：我喜欢你的帽子！', kind: 'speak', target: 'I like your hat!' });
    check(await until(() => E(() => document.querySelectorAll('#w-dlg .opts .opt').length >= 2 && !document.querySelector('#w-mic'))), '歇着的时候：下一个说话任务一上来就是听的');
    a = await E(() => document.querySelector('#d-en').textContent);
    check(!/hat/.test(a), '对方那句话里带着答案的先收起来，不然看着字就能点', a);
    await clear();
    if (await E(() => !!EchoWorld._debug().dlg)) { const k = await E(() => [...document.querySelectorAll('#w-dlg .opt')].findIndex(x => /hat/.test(x.textContent))); await p.click('#w-dlg .opt >> nth=' + k); await until(() => E(() => !EchoWorld._debug().dlg)); }
    // 选回答
    await ask({ who: 'Kai', en: 'Are you ready?', zh: '你准备好了吗？', kind: 'answer', opts: [{ t: 'No, I am not.' }, { c: true, t: 'Yes, I am!' }] });
    await W(300);
    a = await E(() => ({ mic: !!document.querySelector('#w-mic'), hint: (document.querySelector('#w-hint') || {}).textContent }));
    check(!a.mic && /不怪你/.test(a.hint) && !/AI/.test(a.hint), '选回答的任务：直接点，写的是手机的识别出了问题', a);
    await p.click('#w-dlg .opt >> nth=1'); await until(() => E(() => !EchoWorld._debug().dlg));
    // 5. 过了 2 分钟：又是用嘴说
    await E(() => { const now = Date.now.bind(Date); Date.now = () => now() + 130000; }); await sp({ script: [] });
    await ask({ who: 'Kai', en: 'Say hello to me!', zh: '大声说：你好，小凯！', kind: 'speak', target: 'Good night, Kai!' });
    check(await until(() => p.$('#w-mic'), 30) && !(await E(() => document.querySelectorAll('#w-dlg .opts .opt').length)), '过了 2 分钟：说话任务又是用嘴说');
  }
  check(!errs.length, '没有没接住的错误', errs);
  await b.close(); srv.close();
  console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
