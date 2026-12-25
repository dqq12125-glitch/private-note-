// 同意以前什么都不离开这台手机（tools/teach/TEACH.md §2「先上课，后同意」）：node tests/teach-privacy.test.js  （--only=kid,adult,ios,old,back）
// 公开版（销售版 + 云端 + 课程包）全新打开：选语言 → 谁来学 → 会多少 → 第一节从头到尾 → 收尾 → 去用一下 → 首页，
// 一直没点过「同意」。打开 App 时问一次「这里开了什么」（GET /v1/health，不带参数、不带令牌，2026-12-25 起同意以前就问），别的什么都没有。这一路上记下页面发出的每一个请求（浏览器的网络记录、WebSocket、sendBeacon、原生桥的联网方法），
// 云端和课程包的地址指向这里起的一个「记账」小服务器：除了那一次空的查询，它收到的每一个请求都算漏出去了。
//   kid   9–12 岁，网页（安卓那种：没有本机识别，话筒录了只在本机比）。孩子没有「同意」、没有登录：到处点一点也还是只有那一次
//   adult 大人，网页，学西语
//   ios   大人，假的 iPhone 原生桥：口语走手机自己的识别（speechFeed 送的是声音，在手机里）
//   old   以前登录过（手机里有令牌），还没同意新的条款：带名字的句子没有配音时也不能拿去云端合成
// 走完第一节以后，同意以前再到处点一点（2026-12-18 复查找到的三处）：设置里的「话筒测试」（网页上不许开浏览器自带的识别——
// 它把声音交给自己的服务器）、发音入门那种单个的音（不许用联网的朗读声音）、登录（iPhone 上不许弹「通过 Apple 登录」）
// 最后两个对照：页面自己 fetch 一下记账服务器，它记得到（证明记账是好的）；old 那一个点了同意以后，同一句话才走云端合成
//   back  反过来：以前同意过、登录过的人重新打开（西语课，包里那份课程晚 600 毫秒才到）——同意以后的事要补上：
//         账号信息（带令牌的 GET /v1/me）、问一次服务器、课程包目录，每样只一次；没同意过的同样打开，只有那一次空的查询
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const WHO = require('./who-kit.js');
const FN = require('./fake-native');
const ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg', glb: 'model/gltf-binary' };
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
let fails = 0;
const check = (ok, what, extra) => { console.log((ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + JSON.stringify(extra).slice(0, 900) : '')); if (!ok) fails++; return ok; };
// 「去用一下」那几样不是上课那套的按钮：在页面里点一下（点了返回点的是什么，没有可点的返回 ''）
const ERRAND_DRIVE = () => {
  const q = x => document.querySelector(x);
  const tag = q('#teach-errand .te-er-pick .te-tag, #teach-errand .te-er-cover .te-tag, #teach .te-er-cover .te-tag');
  if (tag) { tag.click(); return 'tag'; }
  const m = q('#modal'); if (m && !m.hidden) { const b = m.querySelector('button'); if (b) { b.click(); return 'modal'; } }
  const B = window.MonsterGame && MonsterGame._b && MonsterGame._b();
  if (!B) return '';
  const end = q('[data-act=bEnd]'); if (end) { end.click(); return 'bEnd'; }
  if (B.def && !B.def.done) { const k = B.def.opts.findIndex(o => o.c), b = document.querySelectorAll('#b-panel [data-act=bDef]')[k]; if (b) { b.click(); return 'def'; } }
  if (B.turn === 'me') { const b = q('#b-panel [data-act=bMove]'); if (b) { b.click(); return 'move'; } }
  if (B.turn === 'task' && B.task) {
    const T = B.task;
    if (T.kind === 'ult' || T.listen) { const k = (T.lopts || T.opts || []).findIndex(o => o.c), b = q('#b-panel [data-act=' + (T.listen ? 'bLOpt' : 'bOpt') + '][data-i="' + k + '"]'); if (b) { b.click(); return 'opt'; } }
    const r = q('#b-panel [data-act=bRate][data-v="2"]') || q('#b-panel [data-act=bMic]'); if (r) { r.click(); return r.dataset.act; }
  }
  return '';
};
// 联网的原生方法（安卓、iPhone 同名）：一个都不许叫
const NET_NATIVE = ['wsOpen', 'wsSend', 'post', 'get', 'iapBuy', 'iapPending', 'iapCurrent', 'appleSignIn'];

(async () => {
  // 游戏本身的静态文件
  let slowCourse = 0;   // back 用：包里那份课程（assets/course/*.js）晚这么多毫秒才给
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    const ms = u.startsWith('/assets/course/') ? slowCourse : 0;
    fs.readFile(f, (e, b) => setTimeout(() => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); }, ms));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  // 记账的服务器：云端（/v1/…）和课程包都指到这里；收到什么都记下来
  const got = [];
  const acct = http.createServer((q, r) => {
    let body = '';
    q.on('data', d => { body += d; });
    q.on('end', () => {
      got.push({ m: q.method, u: q.url, auth: !!q.headers.authorization, body: body.slice(0, 300) });
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
      if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
      const j = (st, o) => { r.writeHead(st, Object.assign({ 'Content-Type': 'application/json' }, cors)); r.end(JSON.stringify(o)); };
      const p = q.url.split('?')[0];
      if (p === '/v1/health') return j(200, { ok: true, talkLangs: ['en', 'es', 'ja', 'zh'], speechLangs: ['en', 'es', 'ja', 'zh'], here: OPEN, us: OPEN });
      if (p === '/v1/me') return q.headers.authorization ? j(200, ME) : j(401, { error: 'auth' });
      if (p === '/v1/tts') return j(200, { url: base + '/assets/teach/none.ogg' });
      return j(404, { error: 'none' });
    });
  });
  acct.on('upgrade', (q, sock) => { got.push({ m: 'WS', u: q.url }); sock.destroy(); });
  await new Promise(r => acct.listen(0, '127.0.0.1', r));
  const far = 'http://127.0.0.1:' + acct.address().port;
  const OPEN = { shut: { child: ['*'], teen: [], adult: [] }, why: { teen: '', adult: '' }, adult: 'self', ask: false };   // 这里开了什么（国外：13 岁以上都开着）
  const empty = g => g.m === 'GET' && g.u === '/v1/health' && !g.auth && !g.body;   // 打开时那一次：什么都不带
  const ME = { id: 'u1', email: 'old@example.com', ageGroup: 'adult', plan: 'free', talkLangs: ['en', 'es', 'ja', 'zh'], speechLangs: ['en', 'es', 'ja', 'zh'], quota: {} };

  const br = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));

  async function run(name, o) {
    console.log('\n—— ' + name + ' ——');
    got.length = 0;
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: o.loc || 'zh-CN', hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage();
    p.setDefaultTimeout(20000);
    const errs = [], reqs = [], socks = [];
    p.on('pageerror', e => errs.push(e.message));
    ctx.on('request', q => reqs.push({ m: q.method(), u: q.url(), type: q.resourceType(), body: (q.postData() || '').slice(0, 300) }));
    p.on('websocket', w => socks.push(w.url()));
    // 浏览器里绕开网络记录的几条路也记下来：sendBeacon、WebSocket、Image、XMLHttpRequest
    await p.addInitScript(() => {
      const net = window.__net = [];
      const nb = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
      if (nb) navigator.sendBeacon = (u, d) => { net.push({ k: 'beacon', u: String(u) }); return nb(u, d); };
      const WS = window.WebSocket;
      window.WebSocket = function (u, pr) { net.push({ k: 'ws', u: String(u) }); return new WS(u, pr); };
      window.WebSocket.prototype = WS.prototype;
      ['CONNECTING', 'OPEN', 'CLOSING', 'CLOSED'].forEach(k => { window.WebSocket[k] = WS[k]; });
      const xo = XMLHttpRequest.prototype.open;
      XMLHttpRequest.prototype.open = function (m, u) { net.push({ k: 'xhr', m, u: String(u) }); return xo.apply(this, arguments); };
      // 浏览器自带的识别（真的 Chrome / Edge 把声音送到它们的服务器）：一 start 就记一笔
      window.__srStarts = 0;
      class FakeSR {
        constructor() { this.lang = ''; this.interimResults = false; this.maxAlternatives = 1; this.continuous = false; }
        start() { window.__srStarts++; setTimeout(() => { try { if (this.onerror) this.onerror({ error: 'no-speech' }); } catch (e) { /* 忽略 */ } try { if (this.onend) this.onend(); } catch (e) { /* 忽略 */ } }, 400); }
        stop() { try { if (this.onend) this.onend(); } catch (e) { /* 忽略 */ } }
        abort() { this.stop(); }
      }
      window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
      // 浏览器朗读：声音表照桌面 Chrome / Edge（有联网的声音，localService 是 false），记下每一句用的哪个声音
      const VS = [{ name: 'Online Ava (en-US)', lang: 'en-US', localService: false }, { name: 'Local Zira (en-US)', lang: 'en-US', localService: true }, { name: 'Online Elvira (es-ES)', lang: 'es-ES', localService: false }].map(v => Object.assign({ default: false, voiceURI: v.name }, v));
      window.__tts = [];
      window.SpeechSynthesisUtterance = function (t) { this.text = t; this.voice = null; this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; };
      const ss = window.speechSynthesis;
      if (ss) {
        try { Object.defineProperty(ss, 'getVoices', { value: () => VS.slice() }); } catch (e) { /* 忽略 */ }
        try { Object.defineProperty(ss, 'speak', { value: u => { const v = u.voice; window.__tts.push({ t: String(u.text || '').slice(0, 40), v: v ? v.name : '', net: !!(v && v.localService === false) }); setTimeout(() => { try { if (u.onend) u.onend({}); } catch (e) { /* 忽略 */ } }, 50); } }); } catch (e) { /* 忽略 */ }
        try { Object.defineProperty(ss, 'cancel', { value: () => {} }); } catch (e) { /* 忽略 */ }
      }
    });
    if (o.native) await p.addInitScript(FN.install, o.native);
    if (o.native && o.native.platform === 'ios') await p.addInitScript(() => { window.ECHO_IOS = 1; });   // 真 App 里 echo-native.js 设的
    if (o.token) await p.addInitScript(([tk, me]) => { if (!localStorage.getItem('echo-cloud-token')) { localStorage.setItem('echo-cloud-token', tk); localStorage.setItem('echo-cloud-me', JSON.stringify(me)); } }, ['tok-old', ME]);
    // iPhone：手机自己的识别——这一句要说的话就是画面上那只风筝上的字（对不上也没关系，课照样往下走）
    if (o.native && o.native.platform === 'ios') {
      await p.addInitScript(() => {
        const hook = () => {
          const N = window.EchoNative, F = window.__fakeNative;
          if (!N || !F || N.__wrapped) return;
          const st = N.speechStart.bind(N);
          N.speechStart = (id, opt) => {
            const k = [...document.querySelectorAll('#teach .te-kite')].find(e => e.offsetWidth);
            const want = k ? (k.innerText || '').split('\n')[0].trim() : 'Hi!';
            F.speech.script = [[150, 'voice', 1], [400, 'partial', want], [700, 'final', want], [900, 'voice', 0]];
            return st(id, opt);
          };
          N.__wrapped = true;
        };
        document.addEventListener('DOMContentLoaded', hook);
        setTimeout(hook, 0);
      });
    }
    const q = '?teach=1&edition=sales&cloud=' + encodeURIComponent(far) + '&packs=' + encodeURIComponent(far + '/packs');
    await p.goto(base + '/index.html' + q);
    const tap = async sel => { await p.locator(sel).first().click(); };
    const kinds = [];
    try {
      await p.waitForSelector('#teach-start .te-sh-k0');
      await p.waitForTimeout(600);
      await tap('#teach-start [data-lang=' + (o.course || 'en') + ']');
      await p.waitForTimeout(1200);
      while (await p.locator('.te-cover button').count()) { await p.locator('.te-cover button').first().click(); await p.waitForTimeout(1500); }
      await p.waitForSelector('#teach-start [data-who=' + o.who + ']');
      await tap('[data-who=' + o.who + ']'); await tap('#who-sure [data-w=yes]'); await WHO.look(p);   // 「你选的是……对吗？」；成年人紧接着选样子
      if (/kid|small/.test(o.who)) await tap('#who-ui [data-w=off]');   // 请家长设密码（先出家长那道题，who-ui.js）：这里先不设
      await p.waitForSelector('[data-know=none]');
      await tap('[data-know=none]');
      // 不用 T.hear、不用 T.fast：话筒、声音、存档都照真的走；卡住的地方点「对的那个 / 主按钮 / 话筒」
      let last = '', same = 0, home = false; const errDid = [];
      const t0 = Date.now();
      while (Date.now() - t0 < 420000) {
        await p.waitForTimeout(300);
        // 「去用一下」在哪儿演：adult 强制在上课的画面里（走不了大地图的那条路），别的照手机的样子（能走就在大地图上）；选了别的课页面会重新打开，所以每一轮都设
        if (o.errand) await p.evaluate(f => { if (window.TeachErrand) TeachErrand.T.force = f; }, o.errand).catch(() => {});
        const s = await p.evaluate(() => {
          const T = window.TeachLesson && TeachLesson.T, x = T && TeachLesson.busy ? T.state() : null;
          const h = document.querySelector('#teach-home');
          return { busy: !!(T && TeachLesson.busy), kind: x && x.kind, view: x && x.view, w: x && x.waiting, home: !!(h && h.offsetHeight > 0) };
        });
        if (s.kind && kinds[kinds.length - 1] !== s.kind) kinds.push(s.kind);
        const key = JSON.stringify(s);
        if (key !== last) { last = key; same = 0; continue; }
        same++;
        // 「去用一下」（teach/errand.js）多出来的几样：选样子 / 挑贝壳那一层点第一个，和博士练三下的对战点「念对了」/ 选对的，弹窗点掉
        if (same >= 2) { const did = await p.evaluate(ERRAND_DRIVE); if (did) { errDid.push(did); same = 0; continue; } }
        if (!s.busy) { if (s.home && same > 4) { home = true; break; } if (same > 40) break; continue; }
        if (same >= 2) await p.evaluate(() => { const T = TeachLesson.T; for (const x of ['right!', 'go', 'mic']) { try { if (T.tap(x)) return x; } catch (e) { /* 这一屏没有 */ } } return ''; });
        if (same > 80) break;
      }
      check(kinds.includes('meet') && kinds.includes('talk') && kinds.includes('end'), name + '：第一节从头走到收尾', kinds);
      check(home, name + '：回到首页');
      const el = await p.evaluate(() => (window.TeachErrand ? TeachErrand.T.log.slice() : []));
      const where = el.includes('world:0.1') ? '大地图上' : el.includes('lesson:0.1') ? '上课的画面里' : '';
      check(el.includes('run:0.1') && where && el.includes('give:partner') && (!o.errand || where === '上课的画面里'), name + '：「去用一下」（开场：选样子、挑贝壳、有了伙伴' + (where === '大地图上' ? '、和博士练三下' : '') + '）在' + (where || '？') + '演完了，同意以前', { el, errDid: errDid.slice(0, 20) });
      const st = await p.evaluate(() => { const s = EchoGame.S, f = s.settings.family; return { consent: !!(f && f.consent) || !!EchoWho.consent().self || !!EchoWho.consent().parent, who: s.teach && s.teach.who, name: s.player && s.player.name }; });
      check(!st.consent, name + '：一路上没有同意过（还在「同意以前」）', st);
    } catch (e) { check(false, name + '：走一遍出错', e.message.slice(0, 300)); await p.screenshot({ path: path.join(__dirname, 'screenshots', 'teach-privacy-' + name + '.png') }).catch(() => {}); }

    // 同意以前再到处点一点：话筒测试、单个的音、登录 / 通过 Apple 登录（按钮按 data-act 点，和真的点一样走 ACT）
    // 13 岁以上的，登录会先弹同意那一页；孩子点登录什么都没有。打开时问过了，这里一个请求都不该再有
    const kid = /kid|small/.test(o.who), g0 = got.length;
    try {
      const act = (a, d) => p.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.act = a; Object.assign(b.dataset, d || {}); b.style.cssText = 'position:fixed;left:0;top:0'; document.body.appendChild(b); b.click(); b.remove(); }, [a, d || {}]);
      const shut = () => p.evaluate(() => { document.querySelectorAll('.te-cover .dim').forEach(b => b.click()); try { EchoGame.closeModal(); } catch (e) { /* 没开着 */ } });
      const tts0 = await p.evaluate(() => window.__tts.length);
      await act('micTest'); await p.waitForTimeout(700);
      const mt = await p.locator('#mt-mic').count();
      if (mt) { await p.locator('#mt-mic').click(); await p.waitForTimeout(2500); await p.locator('#mt-mic').click().catch(() => {}); await p.waitForTimeout(900); }
      await shut(); await p.waitForTimeout(300);
      await act('prSlowU', { t: 'b' }); await p.waitForTimeout(500);
      await act('ac_signin'); await p.waitForTimeout(900);
      // 同意那一页写着同意的是什么：声音经过服务器交给谁处理、服务器留什么、不满 13 岁要家长（孩子：请家长来看）；
      // 公开版不链家庭版的隐私说明（那份写的是自己的阿里云密钥、没有中转服务器）
      const ag = await p.evaluate(() => {
        const t = k => EchoI18n.t('te.' + k), box = [...document.querySelectorAll('.te .te-in')].pop(), txt = box ? box.innerText : '';
        const has = s => txt.includes(s);
        // 孩子：同意那一页（开头那句、「同意」的按钮）不出来，露着的教学首页上也没有和人聊的几样
        const doors = [...document.querySelectorAll('.te [data-home]')].map(x => x.dataset.home).filter(x => ['use-ai', 'topic', 'scene', 'ai', 'shut'].includes(x));
        return { open: !!box, agree: has(t('ad.agree')) || has(t('ad.keep')) || has(t('ad.note')), doors, chat: /聊两三分钟|今天的话题/.test(txt), form: !!document.querySelector('#ac-signin, #ac-email'), who: has(t('ad.note')) && /谷歌|Google/.test(txt) && !/阿里云|Alibaba/.test(txt), keep: has(t('ad.keep')), age: has(t('ad.age')),
          famDoc: txt.toLowerCase().includes(t('terms.b').toLowerCase()), terms: txt.toLowerCase().includes(t('terms.a').toLowerCase()), txt: txt.slice(0, 400) };
      });
      await p.screenshot({ path: path.join(__dirname, 'screenshots', 'teach-privacy-agree-' + name + '.png') }).catch(() => {});
      if (kid) check(!ag.agree && !ag.form && !ag.who, name + '：孩子点登录：没有同意那一页，也没有登录那一页', ag);
      if (kid) check(!ag.doors.length && !ag.chat, name + '：孩子的教学首页上没有和 AI 聊的几样（去和谁说说、今天的话题）', ag);
      if (!kid) check(ag.open && !ag.form && ag.who && ag.keep && ag.age && ag.famDoc && ag.terms, name + '：同意那一页写着交给谁处理、服务器留什么、年龄；链着隐私政策和条款', ag);
      // 隐私政策打开的是公开版自己的那份（2026-12-21 起 pages/privacy-en.html / privacy-zh.html），不是家庭版的 pages/privacy.html
      const doc = await p.evaluate(() => { EchoSetup.openDoc('privacy'); const f = document.querySelector('#su-doc iframe'); const src = f ? f.getAttribute('src') : ''; EchoSetup.closeDoc && EchoSetup.closeDoc(); return src; });
      check(/^pages\/privacy-(en|zh)\.html$/.test(doc), name + '：隐私政策是公开版的那份', doc);
      if (await p.locator('#ac-email').count()) { await p.fill('#ac-email', 'kid@example.com'); await act('ac_send'); await p.waitForTimeout(900); }
      await shut(); await p.waitForTimeout(300);
      await act('ac_apple'); await p.waitForTimeout(900);
      const r = await p.evaluate(t0 => ({ held: EchoTeach.held(), sr: window.__srStarts, tts: window.__tts.slice(t0), all: window.__tts.filter(x => x.net) }), tts0);
      await shut(); await p.waitForTimeout(300);
      // 同意以前在大地图上找岛民接委托（这个人接得到的第一条；Lucy 的书包只给孩子和青少年）：不能说「AI 聊天还没开通」（开通了，只是还没同意）——先弹同意那一页，聊天框不开
      // 只看英语课（西语课同意以前问不到服务器会哪些语言，委托本来就先不开）
      if (o.course === 'en') {
        const qb = await p.evaluate(() => { const b = EchoTalk.blocked(); EchoTalk.openQuest((QUESTS.list.find(q => EchoTalk.questFor(q)) || {}).id, null, () => {}); return b; });
        await p.waitForTimeout(3000);
        const qa = await p.evaluate(() => { const box = [...document.querySelectorAll('.te .te-in')].pop(); return { agree: !!box && box.innerText.includes(EchoI18n.t('te.ad.keep')), shut: !!document.querySelector('#ac-shut'), form: !!document.querySelector('#ac-signin, #ac-email'), talk: !!document.getElementById('tk-ov'), held: EchoTeach.held() }; });
        await shut(); await p.waitForTimeout(300);
        if (kid) check(!qa.agree && !qa.form && !qa.talk && qa.held, name + '：孩子接委托：没有同意、没有登录，聊天框不开', { qb, qa });
        else check(qb === '' && qa.agree && !qa.talk && qa.held, name + '：同意以前接委托：不说「AI 聊天还没开通」，先弹同意那一页（聊天框不开、还是没同意）', { qb, qa });
      }
      check(mt && r.held, name + '：同意以前打开了设置里的话筒测试，点了话筒', { mt, held: r.held });
      check(!r.sr, name + '：同意以前浏览器自带的识别一次都没开', r.sr);
      // 学英语的有手机里的英语声音，单个的音照样念；西语只有联网的声音——同意以前就不出声
      check((o.course !== 'en' || r.tts.length > 0) && !r.all.length, name + '：单个的音用手机里的声音念（没有就不出声）；一路上没用过联网的朗读声音', r);
    } catch (e) { check(false, name + '：同意以前到处点一点出错', e.message.slice(0, 300)); }

    // 看漏了什么
    const net = await p.evaluate(() => window.__net || []);
    const nat = o.native ? await p.evaluate(() => (window.__fakeNative.calls || []).map(c => (typeof c === 'string' ? c : c.m || c[0]))) : [];
    const health = r => r.m === 'GET' && r.u === far + '/v1/health' && !r.body;
    const off = reqs.filter((r, i) => !(r.m === 'GET' && r.u.startsWith(base + '/') && (!r.u.includes('?') || r.u.startsWith(base + '/index.html?'))) && !/^(data|blob):/.test(r.u) && !health(r));
    const opens = reqs.filter(r => r.type === 'document' && r.u.startsWith(base + '/index.html')).length, ask = got.slice(0, g0).filter(g => g.m !== 'OPTIONS');   // 换课会重新打开一次
    check(ask.length === opens && ask.every(empty), name + '：云端、课程包的服务器只收到打开时那一次空的 GET /v1/health（打开了 ' + opens + ' 次）', { opens, got: got.slice(0, g0) });
    check(!got.slice(g0).length, name + '：同意以前到处点、点登录：一个新的请求都没有', got.slice(g0));
    check(!off.length, name + '：页面只从自己这里读文件（GET、不带参数），除了那一次空的查询，没有别的请求（POST、别的地址、带参数的）', off.slice(0, 8));
    check(!socks.length && !net.filter(x => x.k !== 'xhr' || !String(x.u).startsWith(base)).length, name + '：没有 WebSocket、sendBeacon', { socks, net: net.slice(0, 8) });
    check(!nat.some(m => NET_NATIVE.includes(m)), name + '：原生桥的联网方法一个都没叫', [...new Set(nat)]);
    if (o.native && o.native.platform === 'ios') {
      const sp = await p.evaluate(() => ({ starts: __fakeNative.speech.sessions, feeds: __fakeNative.speech.feeds.length }));
      check(nat.includes('speechStart') && sp.starts > 0 && sp.feeds > 0, name + '：口语题用的是手机自己的识别，声音一段段交给它（speechFeed），不上网', sp);
    }
    check(!errs.length, name + '：没有出错', errs.slice(0, 5));
    console.log('    （页面一共读了 ' + reqs.length + ' 个文件）');

    // 对照：记账是好的
    await p.evaluate(u => fetch(u + '/v1/health').catch(() => null), far);
    await p.waitForTimeout(300);
    check(got.some(g => g.u === '/v1/health'), name + '：对照——页面自己 fetch 一下，记账服务器收得到');

    if (name === 'old') {
      // 对照：点了同意以后，同一句没有配音的话（带名字的）才拿去云端合成——是同意把它挡住的，不是别的原因
      got.length = 0;
      const before = await p.evaluate(async () => { await EchoTeach.say({ t: 'Hi, I am Zed Quill.' }); return EchoTeach.held(); });
      await p.waitForTimeout(500);
      const sent0 = got.filter(g => g.m === 'POST' && g.u.startsWith('/v1/tts')).length;
      await WHO.agree(p);
      const after = await p.evaluate(async () => { await EchoTeach.say({ t: 'Hi, I am Zed Quill.' }); return EchoTeach.held(); });
      await p.waitForTimeout(500);
      const sent1 = got.filter(g => g.m === 'POST' && g.u.startsWith('/v1/tts')).length;
      check(before && !sent0 && !after && sent1 === 1, name + '：对照——同意以前这句不出去，同意以后才走云端合成', { before, sent0, after, sent1, got });
    }
    await ctx.close();
  }

  // 以前同意过（agreed = true）/ 没同意过的人重新打开：存档、令牌先写好，再打开一次，看记账服务器收到什么
  async function back(name, agreed) {
    console.log('\n—— ' + name + ' ——');
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' }), p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { if (!sessionStorage.getItem('pv-c')) { sessionStorage.setItem('pv-c', 1); localStorage.setItem('echo-course', 'es'); } });
    const q = '?teach=1&edition=sales&cloud=' + encodeURIComponent(far) + '&packs=' + encodeURIComponent(far + '/packs');
    try {
      await p.goto(base + '/index.html' + q);
      await p.waitForFunction(() => window.EchoTeach && EchoTeach.S && EchoTeach.E && !EchoTeach.E.RT.preStart);
      await p.waitForTimeout(1200);
      await WHO.set(p, 'adult'); if (agreed) await WHO.agree(p);
      const st = await p.evaluate(() => {
        const s = EchoTeach.S; s.teach.step = 'done'; s.teach.know = 'none';
        if (!s.settings.family) s.settings.family = { who: 'open', step: '', done: '' };
        EchoTeach.save();
        localStorage.setItem('echo-cloud-token', 'tok-back');
        return { lang: EchoTeach.lang, held: EchoTeach.held() };
      });
      check(st.lang === 'es' && st.held === !agreed, name + '：先写好存档（西语课、' + (agreed ? '同意过' : '没同意过') + '、登录过）', st);
      slowCourse = 600; got.length = 0;
      await p.reload();
      await p.waitForFunction(() => window.EchoTeach && EchoTeach.E && !EchoTeach.E.RT.preStart);
      await p.waitForTimeout(4000);
      slowCourse = 0;
      const n = u => got.filter(g => g.m === 'GET' && g.u.split('?')[0] === u).length;   // 跨域的 OPTIONS 预检不算
      const me = got.filter(g => g.m === 'GET' && g.u.split('?')[0] === '/v1/me');
      const after = await p.evaluate(() => ({ held: EchoTeach.held(), me: !!(window.EchoAccount && EchoAccount.me()) }));
      if (agreed) {
        check(!after.held && me.length === 1 && me[0].auth && after.me, name + '：重新打开以后拿了一次账号信息（带令牌的 GET /v1/me）', { after, got });
        check(n('/v1/health') === 1, name + '：问了一次服务器（/v1/health 正好一次）', got);
        check(n('/packs/catalog.json') === 1, name + '：取了一次课程包目录', got);
      } else check(after.held && got.filter(g => g.m !== 'OPTIONS').length === 1 && got.every(empty), name + '：没同意过：重新打开只有那一次空的查询（登录过也不带令牌）', { after, got });
      check(!errs.length, name + '：没有出错', errs.slice(0, 5));
    } catch (e) { check(false, name + '：出错', e.message.slice(0, 300)); }
    slowCourse = 0;
    await ctx.close();
  }

  try {
    if (!only.length || only.includes('back')) { await back('back', true); await back('back-no', false); }
    if (!only.length || only.includes('kid')) await run('kid', { who: 'kid', loc: 'zh-CN', course: 'en' });
    if (!only.length || only.includes('adult')) await run('adult', { who: 'adult', loc: 'en-US', course: 'es', errand: 'lesson' });
    if (!only.length || only.includes('ios')) await run('ios', { who: 'adult', loc: 'zh-CN', course: 'en', native: { platform: 'ios', edition: 'sales', key: null, pin: null, net: 'ok', speech: { state: { auth: 'authorized', mic: 'granted', onDevice: true, available: true, locale: 'en-US' }, start: 'ok', fin: true } } });
    if (!only.length || only.includes('old')) await run('old', { who: 'adult', loc: 'zh-CN', course: 'en', token: true });
  } catch (e) { check(false, '出错：' + e.message.slice(0, 400)); }
  await br.close(); srv.close(); acct.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
