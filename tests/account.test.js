// 云端模式（公开版：账号、每天免费 AI、会员、家长同意、举报、删号；account.js + talk.js / game.js / setup.js 里的钩子）的端到端测试。
// 跑**真的服务器**：和 cloud/test/run.js 一样用 wrangler 打包 cloud/（输出到 cloud/node_modules/.cache 下，不和 tests/cloud.test.js 抢 cloud/dist）、
// 起假的阿里云 / Resend / Apple（cloud/test/fakes.js）、自己造的 App Store 证书链（cloud/test/pki.js）、Miniflare 起两个本机 Worker：
//   A：正常的额度（免费每天 5 分钟）；B：免费每天只有 24 秒、提前 8 秒提醒（测「还剩 60 秒」的提醒和到点收尾、额度用完）。
// 再用 Playwright 打开**真的游戏页**（?cloud=<Worker 地址>）+ 假原生桥（tests/fake-native.js，platform 'ios' 时有订阅和通过 Apple 登录）：
//   首次设置向导没有「粘贴 AI 密钥」、不登录照样玩、第一次用 AI 弹「登录送 AI」、邮箱验证码登录、通过 Apple 登录、额度显示、
//   一段走服务器的聊天（举报一句、提醒、到点收尾）、额度用完 + 会员按钮、买月度（服务器存好才 iapFinish）、恢复、续费和退款事件、
//   下次打开补交没 finish 的、举报、删号、退出、安卓没有买的按钮、不是云端模式时一切照旧；中英文、竖屏横屏截图 tests/screenshots/account-*.png（要看图）。
//   2026-12-25 美国上架：13 岁以下（全世界）没有聊天、没有登录的门、没有买的门；13–17 岁、纽约、得州、在美国没确认成年的，服务器说开什么就开什么（第 17 节）。
// 运行：node tests/account.test.js（先 cd cloud && npm ci；大约 4–6 分钟）。--only=3,8 只跑几节。
//   服务器的代码默认用这个仓库的 cloud/；ECHO_CLOUD_DIR=<别处的 cloud 文件夹> 用那一份（两边分开做、还没合到一起的时候）。
'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const FN = require('./fake-native');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..');
const CLOUD = process.env.ECHO_CLOUD_DIR ? path.resolve(process.env.ECHO_CLOUD_DIR) : path.join(ROOT, 'cloud');
if (process.env.ECHO_CLOUD_DIR) process.chdir(CLOUD);   // Miniflare 拿「从现在这个文件夹到脚本」的路径当模块名，带 ../ 的起不来
// 依赖装在 cloud/node_modules；另一份服务器放在它下面的文件夹里时往上找
const dep = n => { for (let d = CLOUD; ; d = path.dirname(d)) { const f = path.join(d, 'node_modules', n); if (fs.existsSync(f)) return f; if (d === path.dirname(d)) return ''; } };
const out = path.join(__dirname, 'screenshots');
fs.mkdirSync(out, { recursive: true });
let fails = 0;
const check = (ok, name, extra) => { console.log((ok ? '✓ ' : '✗ ') + name + (!ok && extra !== undefined ? '   → ' + JSON.stringify(extra).slice(0, 600) : '')); if (!ok) fails++; return !!ok; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7)).split(',').filter(Boolean).map(Number);
const want = n => !ONLY.length || ONLY.includes(n);
const MONTHLY = 'com.echoisland.app.premium.monthly', YEARLY = 'com.echoisland.app.premium.yearly', TIME60 = 'com.echoisland.app.time60', TIME200 = 'com.echoisland.app.time200';

if (!dep('wrangler') || !dep('miniflare')) {
  console.log('✗ cloud/ 的依赖没装：cd cloud && npm ci（装在 cloud/node_modules，不进仓库）');
  process.exit(1);
}

// ---------- 游戏网页（本机小网站：麦克风的 AudioWorklet 要 http 才能加载） ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8' };
function serve() {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]), f = path.normalize(path.join(ROOT, u === '/' ? 'index.html' : u));
    if (!f.startsWith(ROOT) || /[\\/](android|server|node_modules|art|cloud|ios)[\\/]/.test(f.slice(ROOT.length))) { res.writeHead(404); res.end(); return; }
    fs.readFile(f, (e, data) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); res.end(data); });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

(async () => {
  const t0 = Date.now();
  const imp = f => import(pathToFileURL(path.join(CLOUD, 'test', f)).href);
  const { startWorker } = await imp('lib.js');
  const { startFakes } = await imp('fakes.js');
  const { makeChain, signJws, appleIdKeys, idToken, sha256hex, selfCheck } = await imp('pki.js');

  // ---------- 1. 打包服务器（和部署的是同一份）：输出到 cloud/node_modules/.cache 下面自己的目录——不和 cloud.test.js 抢 cloud/dist；
  //      也不放系统临时目录（Windows 上 workerd 读不了 Temp 下的脚本，启动报 internal error）；node_modules 不进仓库、check-banned 不查 ----------
  // 这台电脑忙的时候打包要一两分钟：ECHO_CLOUD_JS=<打包好的 index.js> 直接用那一份（只跑几节、反复改测试的时候）
  const cacheDir = path.join(path.dirname(dep('wrangler')), '.cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const dist = fs.mkdtempSync(path.join(cacheDir, 'echo-account-'));
  if (!process.env.ECHO_CLOUD_JS) execFileSync(process.execPath, [path.join(dep('wrangler'), 'bin', 'wrangler.js'), 'deploy', '--dry-run', '--outdir', dist],
    { cwd: CLOUD, stdio: 'pipe', env: Object.assign({}, process.env, { WRANGLER_SEND_METRICS: 'false', CI: '1', NO_UPDATE_NOTIFIER: '1' }) });
  const script = process.env.ECHO_CLOUD_JS ? path.resolve(process.env.ECHO_CLOUD_JS) : path.join(dist, 'index.js');
  check(fs.existsSync(script), '服务器打包好了（wrangler，和 cloud.test.js 同一份源码）');

  const web = await serve();
  const HOST = 'http://127.0.0.1:' + web.address().port;
  const P = { good: makeChain('Good') };
  if (!selfCheck(P.good)) { console.log('✗ 测试证书链不对'); process.exit(1); }
  const K = appleIdKeys();
  const F = await startFakes({ jwks: K.jwks, asrModel: 'qwen3-asr-flash', asrRtModel: 'qwen3-asr-flash-realtime' });
  const base = {
    ENVIRONMENT: 'test', TEST_HOOKS: '1', FORCE_REGION: 'AU', AUTH_PEPPER: 'test-pepper', ALLOWED_ORIGINS: HOST,
    DASHSCOPE_API_KEY: 'sk-fake-cloud-key', DS_HTTP_BASE: F.url, DS_WS_BASE: F.url.replace(/^http/, 'ws'),
    EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_fake_key', RESEND_API_URL: F.url + '/resend/emails', EMAIL_FROM: 'Echo Island <noreply@example.test>',
    PUBLIC_URL: 'http://cloud.example.test',
    APPLE_BUNDLE_ID: 'com.echoisland.app', APPLE_PRODUCTS: JSON.stringify({ [MONTHLY]: 'monthly', [YEARLY]: 'yearly' }), APPLE_PACKS: JSON.stringify({ [TIME60]: 60, [TIME200]: 200 }),
    APPLE_ENVIRONMENTS: 'Production,Sandbox', APPLE_ROOT_SHA256: P.good.fp, APPLE_JWKS_URL: F.url + '/apple/auth/keys', APPLE_AUTH_BASE: F.url + '/apple',
    TALK_BEAT_SEC: '1', TALK_STALE_SEC: '3', WS_AUTH_WAIT_SEC: '3',
    RATE: JSON.stringify({ emailPerAddrHour: 100, emailPerIpHour: 100000, signinPerIpHour: 100000, reportPerUserDay: 50, consentPerUserDay: 50 }),
  };
  const rl = { RL_AI_USER: 100000, RL_AI_IP: 100000, RL_WS_USER: 100000 };
  const A = await startWorker(script, Object.assign({}, base, { TALK_WARN_SEC: '60', TALK_MIN_START_SEC: '5' }), rl);
  const B = await startWorker(script, Object.assign({}, base, { PLANS: JSON.stringify({ free: { talkMin: 0.4 } }), TALK_WARN_SEC: '8', TALK_MIN_START_SEC: '3' }), rl);
  check(true, '两个本机 Worker 起来了（A 正常额度、B 免费每天 24 秒；都当在澳大利亚）');
  if (!((await A.api('GET', '/v1/health')).json || {}).here) {
    console.log('✗ 这份服务器还不会说「这里开了什么」（/v1/health 没有 here）：先合上 2026-12-25 的服务器，或者用 ECHO_CLOUD_DIR 指到有它的那一份');
    process.exit(1);
  }

  // 服务器这边（Node）注册一个账号：发码 → 从假邮箱读码 → 验证（手机上是谁一起交，建账号时就写上）。返回 { token, me, email }
  // age：'adult' / 'teen'；'child' 和 null（年龄段空着）是以前留下的老账号——现在建不出来，直接改数据库造
  let uid = 0;
  const uniq = tag => (tag || 'u') + (++uid) + '-' + Date.now().toString(36) + '@example.test';
  async function signup(X, age, tag) {
    const email = uniq(tag), n0 = F.mails.length, old = age !== 'adult' && age !== 'teen', who = old ? 'adult' : age;
    // 得州、纽约那几个 Worker 上：建账号不是这里要测的，当在外面建好
    const more = { body: { email, who }, headers: { 'x-test-region': 'AU' } };
    await X.api('POST', '/v1/auth/email/start', more);
    const mail = F.mails.slice(n0).reverse().find(m => m.to && m.to[0] === email);
    const code = /\b(\d{6})\b/.exec(mail.text)[1];
    const v = await X.api('POST', '/v1/auth/email/verify', { body: { email, code, who, tzOffsetMin: -new Date().getTimezoneOffset() }, headers: more.headers });
    if (old) await X.run('UPDATE users SET age_group = ?2 WHERE id = ?1', v.json.me.id, age || null);
    X.whoOf.set(v.json.token, old ? 'child' : who);   // 以后 Node 这边问的时候替它带上 who
    return { token: v.json.token, me: old ? v.json.me : (await X.api('GET', '/v1/me', { token: v.json.token })).json, email };
  }
  // 直接在数据库里让他成为月度会员（买的流程在第 8 节测）
  const paid = (X, U) => X.run("INSERT INTO entitlements (otid, user_id, product_id, plan, state, expires_at, env, signed_at, updated_at) VALUES (?1, ?2, ?3, 'monthly', 'active', ?4, 'Production', ?5, ?5)", 'paid-' + U.me.id, U.me.id, MONTHLY, Date.now() + 20 * 864e5, Date.now());
  const codeFor = email => { const m = F.mails.slice().reverse().find(x => x.to && x.to[0] === email); const r = m && /\b(\d{6})\b/.exec(m.text); return r ? r[1] : ''; };

  // ---------- 浏览器 ----------
  const b = await chromium.launch(Object.assign({ args: ['--use-fake-ui-for-media-stream', '--disable-audio-output', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] },
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  const VIEW = { port: { width: 390, height: 844 }, land: { width: 844, height: 390 }, tall: { width: 390, height: 1500 } };   // tall：整个会员页一张图看完（第 16 节）
  // 公开版（云端模式 = 销售版）首次设置早就做完了；13 岁以上是「自己学」，孩子是「给孩子用」
  const FAM = who => ({ v: 1, done: '2026-12-08', step: 'done', who: WHO.flags(who).family, consent: null, avatar: {}, starters: [], members: [] });
  const SAVE = o => JSON.stringify({ seenIntro: true, micCheck: 'skip', homeTab: o.tab || 'talk', coins: 321, book: { at: 2 },
    mon: { v: 2, box: [{ uid: 'u0', sp: 'tidalfin', lv: 8, xp: 0 }], team: ['u0'], dex: {}, balls: 5, potions: 5, bag: {}, badges: {} },
    settings: Object.assign({ tts: 'online', mode: 'auto', sfx: false, music: 'off', gate: false, learner: WHO.flags(o.who).learner, ui: o.ui || 'zh', gfx: '2d' }, o.cloud ? { family: FAM(o.who) } : {}, o.settings || {}) });
  // 一个页面：o = { X（哪个 Worker）, native（假原生桥的设置，null = 网页版）, token, ui, view, save（false = 全新）, who（手机上答的是谁，默认 'adult'；null = 没答过）, me（上次记下的账号）,
  //   edition（云端模式默认就是销售版）, cloud（false = 不是云端模式） }
  async function open(o) {
    o = Object.assign({ X: A, native: { platform: 'ios' }, ui: 'zh', view: 'port', save: true, cloud: true, who: 'adult' }, o);
    if (o.cloud && !o.edition) o.edition = 'sales';
    if (o.native && o.edition === 'sales') o.native = Object.assign({ edition: 'sales' }, o.native);   // 安装包里是原生说的算
    // 手机的语言：公开版第一次打开时界面语言跟着它（game.js devUi）。这里的检查大多对着中文，所以默认当成中文手机；o.locale 另给
    const ctx = await b.newContext({ viewport: VIEW[o.view], locale: o.locale || 'zh-CN' });
    const outside = [];
    // 外面的网址一律挡掉、记下来；家庭版打开时查新版本（version.json）是老功能、/v1/tts 回的是阿里云的音频地址（假的），回 404 就好
    await ctx.route(u => !u.href.startsWith(HOST) && !u.href.startsWith(o.X.url), r => { if (/\/version\.json|dashscope-result\.example/.test(r.request().url())) return r.fulfill({ status: 404, body: '' }); outside.push(r.request().url()); r.abort(); });
    await ctx.exposeFunction('__mintJws', pay => signJws(pay, P.good));
    await ctx.exposeFunction('__appleToken', nonce => idToken(K, { iss: 'https://appleid.apple.com', aud: 'com.echoisland.app', sub: 'apple-sub-' + nonce.slice(0, 10), exp: Math.floor(Date.now() / 1000) + 600, iat: Math.floor(Date.now() / 1000), nonce: sha256hex(nonce), email: 'apple-' + nonce.slice(0, 6) + '@privaterelay.example', email_verified: 'true' }));
    // 记下发给服务器的每一个：看孩子有没有发出去过什么
    const sent = []; ctx.on('request', q => { if (q.url().startsWith(o.X.url)) sent.push(q.method() + ' ' + new URL(q.url()).pathname + new URL(q.url()).search); });
    if (o.noNet) await ctx.route(u => u.href.startsWith(o.X.url), r => r.abort());   // 手机没网（页面自己的文件在安装包里，照样读得到）
    if (o.native) await ctx.addInitScript(FN.install, Object.assign({ key: '', pin: '1234', net: 'ok', mic: 'granted' }, o.native));
    if (o.ios) await ctx.addInitScript(() => { window.ECHO_IOS = 1; });   // 真的 iPhone App 里 echo-native.js 设的：备份在「文件」App、没有「清除数据」这些说法看它
    // 假原生的订阅状态跨刷新保留（真手机上没 finish 的交易在 StoreKit 里，App 重开还在）
    await ctx.addInitScript(() => {
      const F = window.__fakeNative; if (!F || !F.iap) return;
      F.iap.env = 'Production';
      try { const k = JSON.parse(localStorage.getItem('__iapKeep') || 'null'); if (k) Object.assign(F.iap, k); } catch (e) { /* 忽略 */ }
      try { const st = localStorage.getItem('__appleState'); if (st) F.apple.state = st; } catch (e) { /* 忽略 */ }
      setInterval(() => { try { localStorage.setItem('__iapKeep', JSON.stringify({ unfinished: F.iap.unfinished, entitlements: F.iap.entitlements, finished: F.iap.finished, buy: F.iap.buy })); } catch (e) { /* 忽略 */ } }, 200);
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000); p.setDefaultNavigationTimeout(90000);   // 机器忙的时候打开一页要半分钟
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|404/.test(m.text())) errs.push('console: ' + m.text()); });
    const url = HOST + '/index.html?art=proc' + (o.cloud ? '&cloud=' + encodeURIComponent(o.X.url) : '&cloud=off') + (o.edition === 'sales' ? '&edition=sales' : '');
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    // 同意过现在这一版说明（EchoSetup.docV）；全新的（save: false）什么都没有
    await p.evaluate(([s, tok, who, me]) => {
      localStorage.clear(); if (s) localStorage.setItem('echo-island-v1', s); if (tok) localStorage.setItem('echo-cloud-token', tok); if (me) localStorage.setItem('echo-cloud-me', me);
      if (who) localStorage.setItem('echo-who', who.replace('@V@', EchoSetup.docV()));
    }, [o.save === false ? '' : typeof o.save === 'string' ? o.save : SAVE(o), o.token || '', o.cloud && o.save !== false && o.who ? WHO.box(o.who, { agreed: '@V@' }) : '', o.me ? JSON.stringify(o.me) : '']);
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await p.waitForFunction(() => window.EchoGame && window.EchoAccount && (document.querySelector('#setup') || !document.querySelector('#home').hidden), null, { timeout: 30000 });
    await p.evaluate(() => { EchoAccount.cfg.poll = 300; EchoTalk.cfg.evalWait = 8000; });
    // 「这里开了什么」问到了再往下走（问的那一下很短；第一次打开就没网的在第 17 节）
    if (o.cloud && !o.noNet) await p.waitForFunction(() => EchoWho.child() || EchoAccount.shut('asr') !== 'ask', null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(600);
    const T = {
      ctx, p, errs, outside, sent,
      act: (a, d) => p.evaluate(([a, d]) => { const x = document.createElement('button'); x.dataset.act = a; Object.assign(x.dataset, d || {}); document.body.appendChild(x); x.click(); x.remove(); }, [a, d]),   // 像点了一个按钮
      E: (f, a) => p.evaluate(f, a), W: ms => p.waitForTimeout(ms),
      until: async (fn, ms) => { const t1 = Date.now(); for (;;) { let v; try { v = await fn(); } catch (e) { v = null; } if (v) return v; if (Date.now() - t1 > (ms || 6000)) return v; await p.waitForTimeout(120); } },
      sheet: () => p.evaluate(() => { const s = document.querySelector('#modal:not([hidden]) #sheet'); return s ? s.innerText : ''; }),
      sheetId: () => p.evaluate(() => { const s = document.querySelector('#modal:not([hidden]) #sheet .ac'); return s ? s.id : ''; }),
      fake: () => p.evaluate(() => JSON.parse(JSON.stringify({ calls: window.__fakeNative.calls, iap: window.__fakeNative.iap ? { unfinished: window.__fakeNative.iap.unfinished.map(x => x.transactionId), finished: window.__fakeNative.iap.finished, log: window.__fakeNative.iap.log.map(x => x.m) } : null }))),
      tok: () => p.evaluate(() => localStorage.getItem('echo-cloud-token') || ''),
      shot: async name => { await p.waitForTimeout(400); await p.screenshot({ path: path.join(out, 'account-' + name + '.png') }); },   // 等弹窗的动画放完
      // 弹窗里没有横向滚动、按钮没挤出去
      fits: () => p.evaluate(() => { const s = document.querySelector('#modal:not([hidden]) #sheet'); if (!s) return true; const r = s.getBoundingClientRect(); return s.scrollWidth <= s.clientWidth + 1 && r.right <= innerWidth + 1 && [...s.querySelectorAll('button')].every(x => { const q = x.getBoundingClientRect(); return !q.width || (q.right <= r.right + 1 && q.left >= r.left - 1); }); }),
      close: async () => { check(!errs.length, '（这一页）没有报错', errs.slice(0, 4)); check(!outside.length, '（这一页）没连别的网址', outside.slice(0, 4)); await ctx.close(); },
    };
    return T;
  }
  // 在登录页用邮箱登录（页面里点）：填邮箱 → 发码 → 从假邮箱读码 → 填码（填满 6 位自动登录）
  async function emailIn(T, email) {
    await T.p.fill('#ac-email', email);
    await T.p.click('#sheet [data-act=ac_send]');
    await T.until(() => T.p.$('#ac-code'));
    const code = await T.until(() => codeFor(email));
    await T.p.fill('#ac-code', code);
    return T.until(async () => (await T.tok()) || '');
  }
  const openChat = async (T, id) => { await T.E(i => EchoTalk.open(i), id || 't0-anna'); };
  const NPC = require(path.join(ROOT, 'talk-npcs.js')).list.find(n => n.for === 'all').id;   // 大人、青少年都能聊的那几位
  const speak = async T => {
    const n0 = await T.E(() => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length);
    await T.p.locator('#tk-mic').dispatchEvent('pointerdown'); await T.W(700); await T.p.locator('#tk-mic').dispatchEvent('pointerup');
    await T.until(() => T.E(n => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length > n, n0), 6000);
  };

  // =====================================================================================================
  console.log('\n— 2. 不是云端模式：一切照旧（家庭版的密钥 / 网页版的中转服务）');
  if (want(2)) {
    const T = await open({ cloud: false, native: { platform: 'ios', key: 'sk-fake' } });
    check(await T.E(() => !EchoCloud.on && EchoCloud.url === ''), '没有服务器地址：EchoCloud.on = false');
    check(await T.E(() => !document.querySelector('.ac-strip') && !!document.querySelector('[data-act=talk_cfg]') && EchoTalk.relayUrl() === 'direct:'), '聊天页没有账号那一栏、有「设置服务」；有密钥照旧直连（direct:）');
    await T.E(() => EchoGame.T.settings());
    check(await T.E(() => !document.querySelector('#set-account') && !!document.querySelector('#sheet [data-act=talk_cfg]')), '设置里没有「账号和会员」，家长设置里照旧有 AI 密钥那一行');
    await T.close();
    const Tw = await open({ cloud: false, native: null });
    check(await Tw.E(() => !EchoCloud.on && /^ws:\/\/127\.0\.0\.1:8787$/.test(EchoTalk.relayUrl())), '网页版（本机打开）照旧连家里的中转服务 ws://…:8787');
    await Tw.close();
  }

  // =====================================================================================================
  console.log('\n— 3. 首次设置向导（销售版、iPhone、云端模式）：给孩子用的没有「AI 和账号」那一页；自己学的有，也不用粘贴密钥');
  if (want(3)) {
    const T = await open({ save: false, ios: true, native: { platform: 'ios', edition: 'sales', pin: null } });
    check(await T.until(() => T.E(() => !!document.querySelector('#setup'))), '全新打开：家长首次设置向导');
    check(await T.E(() => EchoCloud.on && EchoCloud.url.startsWith('http://127.0.0.1')), '?cloud= 打开了云端模式');
    const welcome = await T.p.textContent('#su-box');
    check(/孩子说的话只留在这台手机里/.test(welcome) && !/经过回声岛的服务器|谷歌|阿里云/.test(welcome) && /使用条款/.test(welcome), '给孩子用：隐私要点写「孩子说的话只留在这台手机里」，不说交给谁处理（没有交）；有《使用条款》链接', welcome.slice(0, 400));
    const top = await T.p.textContent('#setup');
    check(!/AI 账号|AI 和账号|密钥|聊天|登录|账号/.test(top) && /练外语听说/.test(top) && !/练英语|说英语|英语聊天/.test(top), '给孩子用：步骤里没有「AI 账号」，不提聊天、登录、密钥（都没有）；有四门课、不写「练英语」', top.slice(0, 400));
    check(await T.E(() => document.querySelectorAll('.su-tabs li').length === 5), '步骤条五格（少了「AI 账号」那一格）', await T.E(() => [...document.querySelectorAll('.su-tabs li')].map(x => x.textContent)));
    await T.shot('wizard-kid-zh-port');
    await T.p.click('#su-consent'); await T.W(150);
    await T.p.click('#su-next'); await T.W(400);   // → 设备检查
    await T.until(() => T.E(() => !document.querySelector('#su-next[disabled]') && !/检查中/.test(document.querySelector('#su-box').innerText)), 8000);
    const dev = await T.E(() => ({ pay: !!document.querySelector('#su-box .su-pay'), verdict: (document.querySelector('#su-verdict') || {}).innerText || '', txt: document.querySelector('#su-box').innerText }));
    check(!dev.pay && /合格/.test(dev.verdict) && !/付款|帮您安装|不收费|退款/.test(dev.txt), '设备检查合格：公开版不提「付款链接」「帮您安装的人」（那是上门安装的卖法，App Store 里不许提 App 外面的付款）', dev.txt.slice(-160));
    await T.p.click('#su-next'); await T.W(300);   // → 家长密码
    const pin1 = await T.p.textContent('#su-box');
    for (const d of '1357') await T.p.click('#su-box [data-act=suPin][data-k="' + d + '"]');
    await T.W(300);
    for (const d of '1357') await T.p.click('#su-box [data-act=suPin][data-k="' + d + '"]');
    await T.W(400);
    const pin2 = await T.p.textContent('#su-box');
    check(/从备份恢复/.test(pin1) && !/密钥|买会员|聊天/.test(pin1) && /从备份恢复/.test(pin2) && !/密钥|买会员|聊天/.test(pin2), '家长密码那一页：不提换密钥、买会员、看聊天（孩子的手机上都没有）', [pin1.slice(0, 120), pin2.slice(0, 200)]);
    check(/删掉这个 App 再重新安装/.test(pin2) && !/清除这个 App 的数据/.test(pin2), 'iPhone 上忘了密码：是「删掉这个 App 再重新安装」，没有「清除这个 App 的数据」', pin2.slice(-200));
    await T.p.click('#su-next'); await T.W(400);
    check(await T.E(() => document.querySelector('#su-box .su-step').dataset.step === 'nick' && !document.querySelector('#su-box [data-act=ac_signin]')), '家长密码以后直接是家庭定制：没有「AI 和账号」、没有登录的门', await T.E(() => document.querySelector('#su-box .su-step').dataset.step));
    check(T.sent.length > 0 && T.sent.every(x => x === 'GET /v1/health'), '一路上只问过服务器「这里开了什么」（什么都不带）', T.sent);
    await T.close();
    // 「我自己学」那条路：第一页写着交给谁处理，第 3 步是 AI 和账号，能登录
    const T2 = await open({ save: JSON.stringify({ settings: { ui: 'en', family: { v: 1, step: 'key', done: '', consent: { at: Date.now(), v: '2026-10-08' }, who: 'open', avatar: {}, starters: [], members: [] } } }), native: { platform: 'ios', edition: 'sales', pin: null } });
    const b2 = await T2.p.textContent('#su-box').catch(() => '');
    check(/AI and your account/.test(b2) && /5 minutes of AI chat free/.test(b2) && !/paste|Bailian|API key/i.test(b2) && !(await T2.p.$('#su-key')) && !(await T2.p.$('[data-doc=guide]')), '「我自己学」、英语界面：AI 和账号那一页（没有粘贴密钥、没有开通指南）', b2.slice(0, 300));
    check(await T2.E(() => [...document.querySelectorAll('.su-tabs li span')].map(x => x.textContent)[2] === 'AI account'), '「我自己学」的步骤条第 3 格叫 AI account');
    await T2.shot('wizard-en-port');
    // 现在登录：登录页弹在向导上面
    await T2.p.click('#su-box [data-act=ac_signin]'); await T2.until(() => T2.p.$('#ac-signin'));
    check(await T2.E(() => { const m = document.querySelector('#modal'); return !m.hidden && +getComputedStyle(m).zIndex > +getComputedStyle(document.querySelector('#setup')).zIndex; }), '登录页弹在向导上面（看得见、点得到）');
    check(!!(await emailIn(T2, uniq('wiz'))), '在向导里用邮箱登录成功');
    await T2.until(() => T2.E(() => document.querySelector('#modal').hidden && /Signed in/.test(document.querySelector('#su-box').innerText)));
    check(await T2.E(() => document.querySelector('#modal').hidden && /Signed in: /.test(document.querySelector('#su-box').innerText)), '登录好：不再问年龄段，回到向导这一页，显示「Signed in」',
      await T2.E(() => ({ modal: document.querySelector('#modal').hidden, sheet: document.querySelector('#sheet').innerText.slice(0, 200), box: document.querySelector('#su-box').innerText.slice(-200) })));
    await T2.p.setViewportSize(VIEW.land); await T2.W(300);
    await T2.shot('wizard-en-land');
    await T2.close();
    // 自己学的第一页：声音交给谷歌（留多久、拿去做什么），不提阿里云；同意记下的就是现在这一版
    const T3 = await open({ save: false, ios: true, native: { platform: 'ios', edition: 'sales', pin: null } });
    await T3.E(() => { const x = document.querySelector('[data-act=suWho][data-m=open]'); if (x) x.click(); }); await T3.W(300);
    const gmTxt = await T3.p.textContent('#su-box');
    check(/谷歌（Gemini API）/.test(gmTxt) && !/阿里云/.test(gmTxt) && /55 天/.test(gmTxt) && /不拿去训练它别的 AI 模型/.test(gmTxt), '自己学：隐私要点写「交给谷歌（Gemini API）」、最多两天、55 天、不拿去训练它别的模型；不提阿里云', gmTxt.slice(0, 600));
    const dv = await T3.E(() => [EchoSetup.DOC_V, EchoSetup.docV()]);
    check(dv[0] === dv[1] && dv[0] >= '2026-12-25' && !/gm/.test(dv[0]), '文书版本往上加了一（所有人重新看一遍），不再跟着服务器说的处理方变', dv);
    await T3.p.click('#su-consent'); await T3.W(150);
    check(await T3.E(() => { const c = EchoWho.consent(), f = EchoGame.S.settings.family, x = (c && c.v) || (f && f.consent && f.consent.v); return x === EchoSetup.docV(); }) && !(await T3.p.$('#su-next[disabled]')), '勾了同意：记下的是现在这一版，可以往下走', await T3.E(() => ({ c: EchoWho.consent(), f: EchoGame.S.settings.family })));
    await T3.shot('wizard-self-zh-port');
    await T3.close();
  }

  // =====================================================================================================
  console.log('\n— 4. 大人不登录也能玩；第一次用 AI →「登录送 AI」');
  if (want(4)) {
    const T = await open({ tab: 'talk' });
    check(await T.E(() => EchoCloud.on && !EchoAccount.signed()), '云端模式、没登录');
    await T.until(() => T.E(() => /登录，每天免费用 5 分钟 AI 聊天/.test((document.querySelector('.ac-strip') || {}).innerText || '')));
    check(await T.E(() => /登录，每天免费用 5 分钟 AI 聊天/.test(document.querySelector('.ac-strip').innerText) && !document.querySelector('[data-act=talk_cfg]')), '聊天页最上面：「登录，每天免费用 5 分钟 AI 聊天」，没有「设置服务」');
    check(await T.E(() => !EchoGame.A.bar()), '没用到 AI 之前首页不挂「还没登录」的红条');
    // 口语题：没登录 → 第一次弹「登录送 AI」，结果走「AI 用不了」（nokey → 先跳过）
    const r1 = await T.E(() => EchoGame.speech.recognize(null, ['Hello']));
    check(r1.fail === 'nokey' && r1.why === 'signin', '口语题没登录：不开麦克风，fail = nokey（走先跳过、放进复习）', r1);
    check((await T.sheetId()) === 'ac-signin' && /每天免费用 5 分钟 AI/.test(await T.sheet()), '第一次碰到 AI：弹「登录，每天免费用 5 分钟 AI」（不是报错）');
    check(!/爸爸|妈妈|家长/.test(await T.sheet()), '登录页是对大人说的：不提家长');
    check(!!(await T.p.$('#sheet [data-act=ac_apple]')), 'iPhone（这个包带登录权限）：有「通过 Apple 登录」');
    await T.p.click('#sheet [data-act=close]'); await T.W(200);
    await T.E(() => EchoGame.speech.recognize(null, ['Hello']));
    check(!(await T.sheetId()), '同一次打开只弹一次');
    check(await T.E(() => EchoGame.A.down() && /登录以后，AI 才能给你的口语打分/.test(EchoGame.A.hint({ fail: 'nokey', why: 'signin' }))), 'AI 用不了 → 先跳过；提示是「登录以后，AI 才能给你的口语打分」');
    check(await T.E(() => !!EchoGame.A.bar() && EchoGame.A.bar().cls === 'nokey'), '用过一次以后首页挂「还没登录」的提示条');
    // 点岛民：登录页，不是出错
    await T.E(() => { EchoGame.S.homeTab = 'talk'; EchoGame.goHome(); });
    await T.W(300);
    await T.p.click('.tk-card >> nth=0'); await T.W(400);
    check((await T.sheetId()) === 'ac-signin' && !(await T.p.$('#tk-ov')), '没登录点岛民：弹登录页，不开聊天、不报错');
    await T.shot('signin-zh-port');
    check(await T.fits(), '登录页竖屏不挤出屏幕');
    // 邮箱登录 → 不再问年龄段 → 自动接着开聊天
    const email = uniq('grown');
    const bodies = []; T.p.on('request', q => { if (/\/v1\/auth\/email\//.test(q.url()) && q.method() === 'POST') bodies.push(JSON.parse(q.postData() || '{}')); });
    check(!!(await emailIn(T, email)), '邮箱验证码登录：拿到令牌，存在 localStorage（不在存档里）');
    check(bodies.length === 2 && bodies.every(x => x.who === 'adult' && x.sf === 'AUS') && String(bodies[1].appTx || '').split('.').length === 3, '两次都带着手机上是谁（who）和 App Store 的国家（sf）；登录那一次还带苹果签的安装凭证（appTx）', bodies.map(x => ({ who: x.who, sf: x.sf, tx: !!x.appTx })));
    check(await T.E(() => !JSON.stringify(EchoGame.S).includes('eis_')), '令牌不进存档（存档会导出、分享）');
    check(!!(await T.until(() => T.p.$('#tk-ov'), 8000)) && !(await T.p.$('#ac-age')), '登录以后不问年龄段（建账号时服务器就按手机上答过的写好了），自动接着开刚才那段聊天');
    const row = await A.one('SELECT age_group FROM users WHERE email = ?1', email);
    check(row && row.age_group === 'adult', '服务器上这个账号写的是 18 岁以上', row);
    await T.until(() => T.E(() => !document.querySelector('#tk-mic').disabled), 8000);
    check(await T.E(() => /AI 今天还剩 5 分钟/.test(document.querySelector('#tk-min').textContent)), '聊天顶上：「AI 今天还剩 5 分钟」（服务器 ready 里的 leftSec）');
    // 别的语言的课：服务器认哪些识别 / 合成的语言（GET /v1/me 的 speechLangs），account.js 记下、talk.js 照着决定走不走服务器
    const sl = await T.E(() => ({ me: (EchoAccount.me() || {}).speechLangs, es: EchoAccount.speechLang('es'), fr: EchoAccount.speechLang('fr'), talkEs: EchoTalk.speechLang('Spanish', 'tts'), talkEn: EchoTalk.speechLang('en', 'asr') }));
    check(JSON.stringify(sl.me) === '["en","es","ja","zh"]' && sl.es && !sl.fr && sl.talkEs && sl.talkEn, '登录后账号信息里有服务器的 speechLangs：西语能走服务器、不认得的不能', sl);
    await T.E(() => EchoTalk.endIfOpen()); await T.W(300);
    await T.close();
  }

  // =====================================================================================================
  console.log('\n— 5. 通过 Apple 登录（iPhone）；安卓、网页没有这个按钮');
  if (want(5)) {
    const T = await open({ who: 'teen' });
    await T.until(() => T.E(() => EchoAccount.shut('asr') === ''));
    await T.E(() => EchoAccount.signInSheet());
    await T.until(() => T.p.$('#sheet [data-act=ac_apple]'));
    await T.p.click('#sheet [data-act=ac_apple]');
    const tok = await T.until(() => T.tok());
    check(/^eis_/.test(tok || ''), '通过 Apple 登录：原生给身份令牌 + nonce 原文 → 服务器 → 令牌');
    const me = (await A.api('GET', '/v1/me?who=teen', { token: tok })).json;
    check(me && me.apple === true && /privaterelay/.test(me.email || ''), '服务器上是 Apple 账号（nonce 的 SHA-256 对得上）', me && { apple: me.apple, email: me.email });
    check(me && me.ageGroup === 'teen' && !(await T.p.$('#ac-age')), '手机上是 13–17 岁：账号当场写成 13–17，不另外问', me && me.ageGroup);
    check(await T.E(() => !!localStorage.getItem('echo-cloud-apple')), '记下 Apple 的用户编号（下次打开查授权还在不在）');
    // 用户在 iPhone「设置」里停用了通过 Apple 登录：下次打开时查到（appleCredentialState），退出登录
    await T.E(() => localStorage.setItem('__appleState', 'revoked'));
    await T.p.reload(); await T.p.waitForFunction(() => window.EchoAccount);
    check(!!(await T.until(async () => !(await T.tok()), 8000)) && (await T.fake()).calls.includes('appleCredentialState'), 'Apple 授权被停用：重新打开时查到，退出登录');
    await T.close();
    const Ta = await open({ native: { platform: 'android' } });
    await Ta.E(() => EchoAccount.signInSheet()); await Ta.until(() => Ta.p.$('#ac-signin'));
    check(!!(await Ta.p.$('#ac-signin')) && !(await Ta.p.$('#sheet [data-act=ac_apple]')), '安卓：登录页没有「通过 Apple 登录」');
    await Ta.close();
    const Tn = await open({ native: { platform: 'ios', apple: { on: false } } });
    await Tn.E(() => EchoAccount.signInSheet()); await Tn.until(() => Tn.p.$('#ac-signin'));
    check(!!(await Tn.p.$('#ac-signin')) && !(await Tn.p.$('#sheet [data-act=ac_apple]')), 'iPhone 但这个包没有登录权限（diag().appleSignIn = false）：也没有这个按钮');
    await Tn.close();
  }

  // =====================================================================================================
  console.log('\n— 6. 一段走服务器的聊天：举报一句 AI 的话、评语也能举报');
  if (want(6)) {
    const U = await signup(A, 'adult');
    const T = await open({ token: U.token });
    check(await T.E(() => /今天 AI 聊天还剩 5 分钟/.test(document.querySelector('.ac-strip').innerText)), '聊天页那一栏：「今天 AI 聊天还剩 5 分钟」+ 会员');
    const ws0 = F.ws.length;
    await openChat(T, NPC);
    await T.until(() => T.E(() => !document.querySelector('#tk-mic').disabled), 8000);
    const up = F.ws[ws0];
    check(up && !/sk-|token|eis_/.test(up.url) && up.auth === 'Bearer sk-fake-cloud-key', '服务器替手机连阿里云（密钥在服务器）；手机发的网址里没有令牌', { n: F.ws.length - ws0, up: up && { url: up.url, auth: up.auth } });
    await speak(T);
    check(await T.until(() => T.E(() => /I like apples/.test(document.querySelector('#tk-log').innerText))), '说一句 → 服务器转写回来（you）');
    await T.until(() => T.E(() => document.querySelectorAll('#tk-log .tk-b.npc .tk-rep').length >= 1));
    check(await T.E(() => document.querySelectorAll('#tk-log .tk-b.npc .tk-rep').length >= 1), '每句岛民（AI）的话后面有一个小「⚑」举报');
    await T.shot('chat-zh-port');
    await T.p.click('#tk-log .tk-b.npc .tk-rep >> nth=0'); await T.W(300);
    check((await T.sheetId()) === 'ac-report' && await T.E(() => +getComputedStyle(document.querySelector('#modal')).zIndex > +getComputedStyle(document.querySelector('#tk-ov')).zIndex), '举报页弹在聊天上面');
    await T.shot('report-zh-port');
    await T.p.click('#sheet [data-act=ac_rep_reason][data-v=wrong]'); await T.W(150);
    await T.p.fill('#ac-note', 'test note');
    await T.p.click('#sheet [data-act=ac_rep_send]'); await T.W(600);
    const reps = await A.all('SELECT * FROM reports WHERE user_id = ?1', U.me.id);
    check(reps.length === 1 && reps[0].reason === 'wrong' && reps[0].note === 'test note' && reps[0].npc === NPC && JSON.parse(reps[0].turns).some(t => t.who === 'npc'), '举报存到服务器：原因、备注、岛民 id、那几句（AI 的话在里面）', reps[0]);
    await T.E(() => EchoTalk.endIfOpen());
    await T.until(() => T.p.$('.tk-eval'), 10000);
    check(!!(await T.p.$('[data-act=talk_report_eval]')), '评语页（AI 写的）也有「举报这段评语」');
    await T.p.click('[data-act=talk_report_eval]'); await T.W(200);
    await T.p.click('#sheet [data-act=ac_rep_reason][data-v=other]'); await T.p.click('#sheet [data-act=ac_rep_send]'); await T.W(500);
    check((await A.all('SELECT * FROM reports WHERE user_id = ?1', U.me.id)).length === 2, '评语也举报成功');
    await T.p.click('[data-act=talk_close]'); await T.W(800);
    const used = await A.one('SELECT talk_sec FROM usage WHERE user_id = ?1', U.me.id);
    check(used && used.talk_sec > 0, '服务器按墙钟秒数记了账', used);
    await T.close();
  }

  // =====================================================================================================
  console.log('\n— 7. 额度：聊天还剩 60 秒的提醒、到点收尾、用完了 →「⏱️ 加时」（自己学的人；Worker B：免费每天 24 秒，提前 8 秒提醒）');
  if (want(7)) {
    const U = await signup(B, 'adult');
    const T = await open({ X: B, token: U.token });
    await openChat(T, NPC);
    await T.until(() => T.E(() => !document.querySelector('#tk-mic').disabled), 8000);
    check(await T.E(() => /AI 还剩 \d+ 秒/.test(document.querySelector('#tk-min').textContent)), '不到 2 分钟时顶上数秒');
    await speak(T);
    const warned = await T.until(() => T.E(() => /还剩 \d+ 秒，准备和 TA 说再见吧/.test(document.querySelector('#tk-status').textContent + ' ' + document.querySelector('.toasts').innerText)), 22000);
    check(!!warned, '服务器提醒（quota warn）：状态行 / 提示「还剩 n 秒，准备说再见」');
    check(await T.E(() => document.querySelector('#tk-min').classList.contains('low')), '顶上的剩余时间变红');
    await speak(T).catch(() => {});
    const ended = await T.until(() => T.p.$('.tk-eval'), 30000);
    check(!!ended, '到点：服务器收尾（limit），照样给评语');
    const ev = await T.E(() => document.querySelector('.tk-eval') ? document.querySelector('.tk-eval').innerText : '');
    check(/今天的聊天时间用完了。明天再来，或者买 AI 加时包接着聊/.test(ev) && !!(await T.p.$('.tk-eval [data-act=ac_packs]')), '评语页：「今天的聊天时间用完了……买 AI 加时包」+「⏱️ 加时」按钮', ev.slice(0, 300));
    await T.shot('out-zh-port');
    await T.p.click('.tk-eval [data-act=ac_packs]'); await T.W(400);
    check((await T.sheetId()) === 'ac-member', '点「加时」：会员页弹在聊天上面');
    await T.until(() => T.p.$('#sheet #ac-packs.ac-focus'));
    check(await T.E(() => { const a = document.querySelector('#sheet #ac-packs'), s = document.querySelector('#sheet'); if (!a || !s) return false; const r = a.getBoundingClientRect(), q = s.getBoundingClientRect(); return r.top >= q.top - 2 && r.top < q.top + q.height / 2; }), '会员页直接滚到「AI 加时包」那一块');
    await T.p.click('#sheet [data-act=close]'); await T.W(200);
    await T.p.click('[data-act=talk_close]'); await T.W(1500);
    await T.E(() => EchoAccount.refresh()); await T.W(300);
    check(await T.E(() => EchoAccount.need('talk') === 'quota'), '账号说今天聊天的时间用完了（need = quota）');
    const g = await T.E(() => { const g = EchoGame.gate(); return { chatDaily: g.chatDaily }; });
    check(g.chatDaily, '学习锁按「今天的聊天时间用完了」（chatDaily）办', g);
    check(await T.E(() => /今天的聊天时间用完了，明天再来吧/.test(EchoTalk.blocked())), '大地图的委托：说「今天的聊天时间用完了，明天再来吧」');
    await openChat(T, NPC); await T.W(400);
    check((await T.sheetId()) === 'ac-quota' && /今天的聊天时间用完了/.test(await T.sheet()) && /AI 加时包/.test(await T.sheet()) && !!(await T.p.$('#sheet [data-act=ac_packs]')) && !(await T.p.$('#tk-ov')), '再点岛民：「今天的聊天时间用完了」+「⏱️ 加时」，不开聊天');
    await T.shot('quota-zh-port');
    // 本机的缓存说还有（比如别的设备用完了）：服务器回 quota → 状态行写明、下面一个「会员」按钮
    await T.p.click('#sheet [data-act=close]');
    await T.E(() => { const m = JSON.parse(localStorage.getItem('echo-cloud-me')); m.quota.talk.leftSec = 999; m.quota.resetsAt = new Date(Date.now() + 864e5).toISOString(); localStorage.setItem('echo-cloud-me', JSON.stringify(m)); });
    const meUrl = u => /\/v1\/me$/.test(u.pathname);   // 后面带着 ?who=…&sf=…
    await T.p.route(meUrl, r => r.abort());   // 打开时更新不了账号信息：本机的缓存还说有时间
    await T.p.reload(); await T.p.waitForFunction(() => window.EchoAccount && window.EchoGame); await T.W(800);
    await openChat(T, NPC);
    const fixed = await T.until(() => T.p.$('#tk-fix [data-act=talk_fix][data-w=quota]'), 8000);
    check(!!fixed && /今天的聊天时间用完了/.test(await T.p.textContent('#tk-status')) && /加时/.test(await T.p.textContent('#tk-fix')), '服务器回 402 quota：状态行「今天的聊天时间用完了」+「⏱️ 加时」按钮');
    await T.p.unroute(meUrl);
    await T.p.click('#tk-fix [data-act=talk_fix]'); await T.W(400);
    check((await T.sheetId()) === 'ac-member' && !(await T.p.$('#tk-ov')), '点它：关掉聊天、打开会员页（加时包那一块）');
    await T.close();
  }

  // =====================================================================================================
  console.log('\n— 8. 买月度会员：服务器存好了才 iapFinish；恢复；续费、退款事件；下次打开补交没 finish 的');
  if (want(8)) {
    const U = await signup(A, 'adult');
    const T = await open({ token: U.token });
    await T.E(() => EchoAccount.memberSheet());
    await T.until(() => T.p.$('#sheet .ac-prod'));
    const txt = await T.sheet();
    check(/\$8\.99 每月/.test(txt) && /\$59\.99 每年/.test(txt), '两个商品：价格和周期来自 iapProducts（不写死）', txt.slice(0, 400));
    check(await T.E(() => [...document.querySelectorAll('#sheet .ac-prod[data-kind=monthly] [data-act=ac_buy], #sheet .ac-prod[data-kind=yearly] [data-act=ac_buy]')].map(b => b.textContent).join('|')) === '免费试用 7 天|免费试用 7 天' &&
      /试用结束后 \$8\.99 每月/.test(txt) && /试用结束后 \$59\.99 每年/.test(txt), '能免费试用：按钮写「免费试用 7 天」（一周按 7 天写），下面一行「试用结束后 $8.99 每月」');
    check(/每天聊天 15 分钟/.test(txt) && /每天聊天 20 分钟/.test(txt), '每一档写清楚买到什么：「每天聊天 15 分钟」「每天聊天 20 分钟」（服务器的 PLANS）');
    check(/AI 加时包/.test(txt) && /60 分钟/.test(txt) && /\$4\.99/.test(txt) && /多 60 分钟聊天，不过期/.test(txt) && /多 200 分钟聊天，不过期/.test(txt) && /\$12\.99/.test(txt) && /AI 加时包还剩 0 分钟/.test(txt),
      '下面「AI 加时包」两档：「多 60 分钟聊天，不过期」$4.99、200 分钟 $12.99；上面写着加时包还剩几分钟', txt.slice(-500));
    check(/自动续期/.test(txt) && /设置 → 你的名字 → 订阅/.test(txt) && !!(await T.p.$('#sheet [data-doc=terms]')) && !!(await T.p.$('#sheet [data-doc=privacy]')), '写明自动续期、去哪里取消，有《使用条款》《隐私说明》链接');
    check(/免费版/.test(txt) && /今天 AI 聊天还剩 5 分钟/.test(txt) && /重置/.test(txt), '现在的方案、今天还剩几分钟、几点重置');
    check(!!(await T.p.$('#sheet [data-act=ac_restore]')) && !(await T.p.$('#sheet [data-act=ac_manage]')), '有「恢复购买」；还没买时没有「管理订阅」');
    check(await T.E(() => { const b = document.querySelector('#sheet [data-act=ac_restore]'), c = document.querySelector('#sheet .ac > .row:last-child [data-act=close]'), r = b.getBoundingClientRect(); return !!c && b.parentNode === c.parentNode && r.height > 30 && r.top >= 0 && r.bottom <= innerHeight + 1; }), '「恢复购买」和「关闭」在最下面同一排，不用往下滑就看得到');
    await T.shot('member-zh-port');
    check(await T.fits(), '会员页竖屏不挤出屏幕');
    // 买：先把交给服务器的那一下拦住，看那时候有没有 finish
    let held = null, seenWhileHeld = null;
    await T.p.route('**/v1/iap/apple', async route => { held = route; });
    await T.p.click('#sheet .ac-prod[data-kind=monthly] [data-act=ac_buy]');
    await T.until(() => held, 8000);
    await T.W(400);
    seenWhileHeld = await T.fake();
    const meNow = (await A.api('GET', '/v1/me', { token: U.token })).json;
    check(held && seenWhileHeld.iap.log.includes('iapBuy') && !seenWhileHeld.iap.log.includes('iapFinish') && seenWhileHeld.iap.unfinished.length === 1,
      '买到了、正在交给服务器：这时候还没 iapFinish', seenWhileHeld.iap);
    check(held && JSON.parse(held.request().postData()).signedTransaction.split('.').length === 3, '交给服务器的是交易的 JWS（signedTransaction）');
    check(meNow.plan === 'free', '服务器还没收到时账号还是免费版');
    await held.continue();
    await T.p.unroute('**/v1/iap/apple');
    await T.until(async () => (await T.fake()).iap.finished.length === 1, 6000);
    const after = await T.fake();
    const ent = await A.all('SELECT * FROM entitlements WHERE user_id = ?1', U.me.id);
    check(after.iap.finished.length === 1 && !after.iap.unfinished.length && ent.length === 1, '服务器存好了（200）→ 才 iapFinish', { f: after.iap.finished, ent: ent.length });
    const log = after.iap.log;
    check(log.indexOf('iapBuy') < log.indexOf('iapFinish'), '顺序：iapBuy → 服务器 → iapFinish', log);
    const bought = (await A.api('GET', '/v1/me', { token: U.token })).json;
    check(bought.plan === 'monthly' && bought.quota.talk.limitSec === 900, '服务器上是月度会员（每天 15 分钟）', { plan: bought.plan });
    await T.until(() => T.E(() => /月度会员/.test(document.querySelector('#sheet') ? document.querySelector('#sheet').innerText : '')), 4000);
    check(/月度会员/.test(await T.sheet()) && /正在用/.test(await T.sheet()) && !!(await T.p.$('#sheet [data-act=ac_manage]')), '会员页：月度会员「正在用」，有「管理订阅」');
    // 买的交易里带着服务器给的 iapToken（appAccountToken）
    const row = ent[0] || {};
    check(JSON.stringify(row).includes(U.me.iapToken) || (await T.E(() => window.__fakeNative.iap.lastToken)) === U.me.iapToken, '买的时候用的是服务器给这个账号的 iapToken（appAccountToken）');
    // 恢复购买
    let posts = 0; T.p.on('request', r => { if (/\/v1\/iap\/apple$/.test(r.url())) posts++; });
    await T.p.click('#sheet [data-act=ac_restore]');
    await T.until(() => T.E(() => /恢复好了/.test(document.querySelector('.toasts').innerText)), 6000);
    check(posts >= 1 && /恢复好了/.test(await T.E(() => document.querySelector('.toasts').innerText)), '恢复购买：有效的订阅交给服务器，提示「恢复好了」');
    // 续费事件（Transaction.updates）
    const first = (await T.E(() => window.__fakeNative.iap.entitlements[0]));
    const fin0 = (await T.fake()).iap.finished.length;
    await T.E(async o => { const tx = await window.__fakeNative.newTx(o.p, { kind: 'renewal', original: o.orig, expires: Date.now() + 60 * 864e5, token: o.tok }); window.__fakeNative.fireIap(tx); }, { p: MONTHLY, orig: first.originalId, tok: U.me.iapToken });
    await T.until(async () => (await T.fake()).iap.finished.length > fin0, 6000);
    const ren = (await A.api('GET', '/v1/me', { token: U.token })).json;
    check(Date.parse(ren.subscription.expiresAt) > Date.now() + 50 * 864e5 && (await T.fake()).iap.finished.length > fin0, '续费事件：交给服务器（到期往后推）、存好再 finish', ren.subscription);
    // 退款事件
    await T.E(async o => { const tx = await window.__fakeNative.newTx(o.p, { kind: 'revoked', original: o.orig, revoked: true, token: o.tok }); window.__fakeNative.fireIap(tx); }, { p: MONTHLY, orig: first.originalId, tok: U.me.iapToken });
    await T.until(async () => (await A.api('GET', '/v1/me', { token: U.token })).json.plan === 'free', 6000);
    const rev = (await A.api('GET', '/v1/me', { token: U.token })).json;
    check(rev.plan === 'free' && rev.subscription.state === 'revoked', '退款事件：服务器说 revoked，回到免费版', rev.subscription);
    await T.until(() => T.E(() => /已经退款/.test(document.querySelector('.toasts').innerText)), 4000);
    check(/已经退款/.test(await T.E(() => document.querySelector('.toasts').innerText)), '提示「订阅已经退款，现在是免费版」');
    // 下次打开补交：一笔没 finish 的年度（上次买完 App 被杀），服务器先挡一次（不 finish），再打开才交上、finish
    await T.E(async o => { const F = window.__fakeNative; const tx = await F.newTx(o.p, { token: o.tok }); F.iap.unfinished.push(tx); F.iap.entitlements = [tx]; }, { p: YEARLY, tok: U.me.iapToken });
    await T.W(400);
    await T.p.route('**/v1/iap/apple', r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"server"}' }));
    await T.p.reload(); await T.p.waitForFunction(() => window.EchoAccount); await T.W(2000);
    const f1 = await T.fake();
    check(f1.iap.log.includes('iapPending') && f1.iap.unfinished.length === 1, '打开 App：iapPending；服务器没存好（500）→ 不 finish，留着下次', f1.iap);
    await T.p.unroute('**/v1/iap/apple');
    await T.p.reload(); await T.p.waitForFunction(() => window.EchoAccount);
    await T.until(async () => !(await T.fake()).iap.unfinished.length, 6000);
    const f2 = await T.fake();
    const yr = (await A.api('GET', '/v1/me', { token: U.token })).json;
    check(!f2.iap.unfinished.length && yr.plan === 'yearly', '再打开：iapPending 交给服务器、存好才 finish，现在是年度会员', { unf: f2.iap.unfinished, plan: yr.plan });
    check(f2.iap.log.indexOf('iapPending') < f2.iap.log.indexOf('iapCurrent'), '先 iapPending 再 iapCurrent（核对现在有效的）', f2.iap.log);
    // 用户点了取消：什么都不交
    await T.E(() => { window.__fakeNative.iap.buy = 'cancelled'; EchoAccount.memberSheet(); });
    await T.until(() => T.p.$('#sheet .ac-prod[data-kind=monthly] [data-act=ac_buy]'));
    const n0 = posts;
    await T.p.click('#sheet .ac-prod[data-kind=monthly] [data-act=ac_buy]'); await T.W(800);
    check(posts === n0, '在苹果的确认框里点了取消：不交服务器、不 finish');
    await T.close();
    // App 一直没关、会员到期了、苹果那声续费通知没来：回到前台自己核对（iapCurrent）；10 分钟最多一次；退了款的不查
    const V = await signup(A, 'adult');
    const T2 = await open({ token: V.token });
    await T2.until(async () => (await T2.fake()).iap.log.indexOf('iapCurrent') >= 0, 8000); await T2.W(500);
    await T2.E(async o => {
      const F = window.__fakeNative, old = await F.newTx(o.p, { token: o.tok, expires: Date.now() + 2500 });
      F.iap.entitlements = [old]; await EchoAccount.reconcile(); F.iap.entitlements = []; window.__old = old;
    }, { p: MONTHLY, tok: V.me.iapToken });
    check((await A.api('GET', '/v1/me', { token: V.token })).json.plan === 'monthly', '先是月度会员（两秒半后到期）');
    await T2.W(3000);
    const curN = async () => (await T2.fake()).iap.log.filter(m => m === 'iapCurrent').length;
    const front = () => T2.E(() => document.dispatchEvent(new Event('visibilitychange')));
    await T2.E(async o => { const F = window.__fakeNative; F.iap.entitlements = [await F.newTx(o.p, { kind: 'renewal', original: window.__old.originalId, token: o.tok })]; }, { p: MONTHLY, tok: V.me.iapToken });
    const c0 = await curN(); await front();
    await T2.until(async () => (await A.api('GET', '/v1/me', { token: V.token })).json.plan === 'monthly', 6000);
    const back = (await A.api('GET', '/v1/me', { token: V.token })).json;
    check(back.plan === 'monthly' && Date.parse(back.subscription.expiresAt) > Date.now() + 20 * 864e5 && (await curN()) === c0 + 1, '续费通知没来：回到前台核对一次，会员接上了', { sub: back.subscription, n: (await curN()) - c0 });
    await front(); await T2.W(600);
    check((await curN()) === c0 + 1, '没到期：再回到前台不查');
    await T2.E(() => { EchoAccount.me().subscription = { state: 'expired', expiresAt: new Date(Date.now() - 1000).toISOString() }; }); await front(); await T2.W(600);
    check((await curN()) === c0 + 1, '到期了，可是 10 分钟以内查过：不再查');
    await T2.close();
  }

  // =====================================================================================================
  console.log('\n— 9. 孩子的手机上留着大人以前登录、付过钱的账号：不卖任何东西，「恢复」「管理」「退出」「删号」还在');
  if (want(9)) {
    const U = await signup(A, 'adult'); await paid(A, U);
    const me = (await A.api('GET', '/v1/me', { token: U.token })).json;
    check(me.plan === 'monthly', '（准备）这个账号是月度会员', me.plan);
    const T = await open({ token: U.token, me, who: 'kid', settings: { gate: false } });
    await T.W(1200);
    await T.E(() => EchoAccount.memberSheet()); await T.W(700);
    const s = await T.sheet();
    check((await T.sheetId()) === 'ac-member' && !(await T.p.$('#sheet [data-act=ac_buy], #sheet [data-act=ac_pack]')) && !/\$\d|加时包 \d/.test(s), '会员页：没有买的按钮、没有价格', s.slice(0, 400));
    check(!!(await T.p.$('#sheet [data-act=ac_manage]')) && !!(await T.p.$('#sheet [data-act=ac_restore]')) && /月度会员/.test(s), '「管理订阅」「恢复购买」还在，写着是月度会员');
    await T.shot('member-kid-paid-zh');
    await T.E(() => EchoAccount.accountSheet()); await T.W(400);
    check(!!(await T.p.$('#sheet [data-act=ac_signout]')) && !!(await T.p.$('#sheet [data-act=ac_delete]')), '账号页：能退出、能删号');
    await T.E(() => EchoGame.closeModal());
    await openChat(T, NPC); await T.W(500);
    check(!(await T.p.$('#tk-ov')) && !(await T.p.$('#ac-signin')), '点岛民：不开聊天、不弹登录');
    check(!T.sent.some(x => /\/v1\/(talk|asr|tts|tip|gen|steps|place|zh|consent)/.test(x)), '拿着大人的账号也没有发出去过一个 AI 请求', T.sent);
    // 他自己点「恢复」：这一下可以发（付过钱的人要的）
    await T.E(() => EchoAccount.memberSheet()); await T.W(400);
    await T.p.click('#sheet [data-act=ac_restore]');
    check(!!(await T.until(async () => (await T.fake()).iap.log.includes('iapRestore') || (await T.fake()).iap.log.includes('iapCurrent'), 6000)), '点「恢复购买」：真的去问 App Store', (await T.fake()).iap.log);
    await T.close();
  }

  // =====================================================================================================
  console.log('\n— 10. 13 岁以下：没有登录、没有请家长同意的邮件；以前留下的孩子账号、年龄段空着的账号');
  if (want(10)) {
    // 孩子，手机上还登着以前的孩子账号
    const U = await signup(A, 'child');
    const T = await open({ token: U.token, me: U.me, who: 'kid', settings: { gate: true } });
    await T.W(1500);
    const g = await T.E(() => { const g = EchoGame.gate(); return { ex: g.exWhy, chatOk: g.chatOk }; });
    check(g.chatOk, '学习锁：孩子没有聊天，这一项不用做', g);
    await openChat(T, NPC); await T.W(500);
    check(!(await T.p.$('#tk-ov')) && !(await T.p.$('#ac-consent, #ac-signin, #ac-email, #ac-parent')), '点岛民：不开聊天，也不弹「请家长同意」、不弹登录', await T.sheetId());
    await T.E(() => { EchoAccount.signInSheet(); }); await T.W(400);
    check(!(await T.p.$('#ac-signin')), '叫登录页也叫不出来');
    check(!T.sent.some(x => !/^(GET|OPTIONS) \/v1\/health$/.test(x)), '孩子账号的令牌没有拿去用过（只问过「这里开了什么」）', T.sent);
    check(!(await A.all('SELECT * FROM consents WHERE user_id = ?1', U.me.id)).length, '服务器上没有收过家长的邮箱');
    await T.close();
    // 手机上改答 18 岁以上，账号还写着 13 岁以下：最小的算，聊天不开、说清楚
    const U2 = await signup(A, 'child');
    const T2 = await open({ token: U2.token, me: U2.me, who: 'adult' });
    await T2.until(() => T2.E(() => EchoWho.mix() !== ''), 6000);
    check(await T2.E(() => EchoWho.child() && EchoAccount.shut('talk') === 'age'), '手机上答 18 岁以上、账号写着 13 岁以下：按孩子算，聊天关着', await T2.E(() => ({ aud: EchoWho.aud(), mix: EchoWho.mix(), shut: EchoAccount.shut('talk') })));
    await openChat(T2, NPC); await T2.W(600);
    check(!(await T2.p.$('#tk-ov')), '点岛民：不开聊天');
    await T2.close();
    // 年龄段空着的老账号：服务器按孩子算；手机上当没登录，大人重新登录建新的
    const U3 = await signup(A, null);
    const T3 = await open({ token: U3.token, who: 'adult' });
    check(!!(await T3.until(async () => !(await T3.tok()), 8000)), '年龄段空着的老账号：打开就退出登录');
    await T3.E(() => EchoAccount.signInSheet()); await T3.until(() => T3.p.$('#ac-signin'));
    check(!!(await emailIn(T3, uniq('fresh'))) && await T3.E(() => EchoAccount.me().ageGroup === 'adult'), '重新登录：新账号当场写成 18 岁以上，不问年龄段');
    await T3.close();
  }

  // =====================================================================================================
  console.log('\n— 11. 退出登录、令牌失效、删号');
  if (want(11)) {
    const U = await signup(A, 'adult');
    const T = await open({ token: U.token });
    await T.E(() => EchoGame.T.settings());
    check(await T.E(() => /已登录 · 免费版/.test(document.querySelector('#set-account').innerText)), '设置最上面：「账号和会员 · 已登录 · 免费版」');
    check(await T.E(() => !document.querySelector('#sheet [data-act=talk_cfg]')), '云端模式：设置里没有 AI 密钥那一行');
    await T.p.click('#set-account [data-act=ac_account]'); await T.W(400);
    check((await T.sheetId()) === 'ac-account' && (await T.sheet()).includes(U.email), '账号页：邮箱、年龄段、方案');
    await T.shot('account-zh-port');
    await T.p.click('#sheet [data-act=ac_signout]'); await T.W(600);
    check(!(await T.tok()) && (await A.api('GET', '/v1/me', { token: U.token })).status === 401, '退出登录：本机令牌清掉、服务器上这个令牌失效');
    // 令牌在别处失效了：聊天时服务器回 auth → 状态行「要先登录」+ 登录按钮 → 「请重新登录」
    const U2 = await signup(A, 'adult');
    await T.E(t => localStorage.setItem('echo-cloud-token', t), U2.token);
    await A.api('POST', '/v1/auth/signout', { token: U2.token, body: {} });
    await T.p.reload(); await T.p.waitForFunction(() => window.EchoAccount && window.EchoGame); await T.W(800);
    if (await T.tok()) {
      await openChat(T, NPC);
      await T.until(() => T.p.$('#tk-fix [data-w=signin]'), 8000);
    }
    check(!(await T.tok()), '令牌失效（401）：本机自动清掉');
    await T.E(() => { if (document.querySelector('#tk-fix [data-act=talk_fix]')) document.querySelector('#tk-fix [data-act=talk_fix]').click(); else EchoAccount.signInSheet(); });
    await T.W(300);
    check(/请重新登录/.test(await T.sheet()), '再用 AI：「请重新登录」');
    // 删号：确认两次；手机里的进度留着
    const email = uniq('del');
    await emailIn(T, email);
    await T.until(() => T.E(() => !!EchoAccount.me())); await T.W(400);
    check(!(await T.p.$('#ac-age')), '重新登录：不问年龄段');
    const tok = await T.tok();
    const meDel = (await A.api('GET', '/v1/me', { token: tok })).json;
    await T.E(() => EchoAccount.accountSheet()); await T.W(300);
    await T.p.click('#sheet [data-act=ac_delete]'); await T.W(300);
    const d1 = await T.sheet();
    check((await T.sheetId()) === 'ac-delete' && /马上删掉/.test(d1) && /30 天/.test(d1) && /游戏进度不会删/.test(d1) && /订阅不会自动取消/.test(d1), '删号第一步：说清楚删什么、进度留在设备上、订阅要自己去取消', d1.slice(0, 300));
    await T.shot('delete-zh-port');
    await T.p.click('#sheet [data-act=ac_delete_next]'); await T.W(300);
    check((await T.sheetId()) === 'ac-delete2' && (await A.api('GET', '/v1/me', { token: tok })).status === 200, '第二步再确认一次（这时还没删）');
    await T.p.click('#sheet [data-act=ac_delete_go]'); await T.W(800);
    const gone = await A.one('SELECT id FROM users WHERE id = ?1', meDel.id);
    check(!gone && !(await T.tok()) && /账号已经删除/.test(await T.sheet()), '删掉了：服务器上没有这个账号、本机退出登录', gone);
    check(await T.E(() => JSON.parse(localStorage.getItem('echo-island-v1')).coins === 321), '手机里的存档还在（金币一样）');
    await T.close();
  }

  // =====================================================================================================
  console.log('\n— 12. 安卓（还没有结算）：显示方案和额度，说这个版本里不能买，没有买的按钮');
  if (want(12)) {
    const U = await signup(A, 'adult');
    const T = await open({ token: U.token, native: { platform: 'android' } });
    await T.E(() => EchoAccount.memberSheet()); await T.W(500);
    const s = await T.sheet();
    check(/免费版/.test(s) && /今天 AI 聊天还剩 5 分钟/.test(s) && /这个版本里不能买会员/.test(s) && !/很快|soon/.test(s), '安卓：方案、今天还剩几分钟、「这个版本里不能买会员」（不写「很快就可以」）');
    check(!(await T.p.$('#sheet [data-act=ac_buy]')) && !(await T.p.$('#sheet [data-act=ac_restore]')), '没有「订阅」「恢复购买」按钮（没有空按钮）');
    await T.shot('member-android-zh-port');
    await T.close();
  }

  // =====================================================================================================
  console.log('\n— 13. 截图：中英文 × 竖屏横屏（登录、会员、聊天里的剩余时间、家长同意、额度用完）');
  for (const ui of want(13) ? ['zh', 'en'] : []) {
    for (const view of ['port', 'land']) {
      const U = await signup(A, 'adult');
      const T = await open({ token: U.token, ui, view });
      const tag = ui + '-' + view;
      await T.E(() => EchoAccount.memberSheet()); await T.until(() => T.p.$('#sheet .ac-prod'));
      if (ui === 'en') check(/\$8\.99 per month/.test(await T.sheet()) && !/[一-鿿]/.test(await T.sheet()), '英语界面的会员页没有中文（' + view + '）', (await T.sheet()).slice(0, 200));
      check(await T.fits(), '会员页不挤出屏幕（' + tag + '）');
      await T.W(450);   // 弹窗滑上来的动画走完再量
      const rs = await T.E(() => { const b = document.querySelector('#sheet [data-act=ac_restore]'); if (!b) return { ok: false, why: 'none' }; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { ok: r.height > 30 && r.top >= 0 && r.bottom <= innerHeight + 1 && !!e && (e === b || b.contains(e)), top: Math.round(r.top), bottom: Math.round(r.bottom), ih: innerHeight, on: e ? e.tagName + '.' + e.className + '#' + e.id : '' }; });
      check(rs.ok, '「恢复购买」不用滑就在屏幕里、没被盖住（' + tag + '）', rs);
      await T.shot('member-' + tag);
      await T.E(() => EchoAccount.signInSheet()); await T.W(200);
      if (ui === 'en') check(/Sign in for 5 free AI minutes every day/.test(await T.sheet()) && !/[一-鿿]/.test(await T.sheet()), '英语界面的登录页没有中文（' + view + '）');
      check(await T.fits(), '登录页不挤出屏幕（' + tag + '）');
      await T.shot('signin-' + tag);
      await T.E(() => EchoAccount.fix('quota')); await T.W(300);
      await T.shot('quota-' + tag);
      await T.E(() => EchoGame.closeModal());
      await openChat(T, NPC);
      await T.until(() => T.E(() => !document.querySelector('#tk-mic').disabled && !document.querySelector('#tk-min').hidden), 8000);
      check(await T.E(() => { const m = document.querySelector('#tk-min'), r = m.getBoundingClientRect(); return !m.hidden && r.width > 0 && r.right <= innerWidth + 1; }), '聊天顶上的剩余时间看得见（' + tag + '）');
      if (ui === 'en') check(/AI left today: 5 min/.test(await T.p.textContent('#tk-min')), '英语界面：AI left today: 5 min');
      await T.shot('chat-' + tag);
      await T.E(() => EchoTalk.endIfOpen()); await T.W(300);
      await T.E(() => { const b = document.querySelector('[data-act=talk_close]'); if (b) b.click(); });
      await T.W(300);
      await T.E(() => { EchoGame.S.homeTab = 'talk'; EchoGame.goHome(); }); await T.W(300);
      await T.shot('home-' + tag);
      await T.close();
    }
  }

  // =====================================================================================================
  console.log('\n— 14. 公开版（销售版 + 云端模式）：课本单元全部开放，没有打不开的锁；不是云端模式的销售版照旧只开放七上、七下');
  if (want(14)) {
    const fam = { v: 1, done: '2026-12-08', step: 'done', who: 'open', consent: null, avatar: {}, starters: [], members: [] };
    const books = async T => {
      await T.E(() => window.EchoGame.closeModal()); await T.W(150);
      await T.E(() => { const x = document.querySelector('[data-act=tab][data-t=quiz]'); if (x) x.click(); }); await T.W(250);
      await T.E(() => { const x = document.querySelector('[data-act=quizView][data-v=book]'); if (x) x.click(); }); await T.W(250);
      return T.E(() => [...document.querySelectorAll('.seg.books button')].map(x => x.dataset.b + (x.classList.contains('locked') ? ':locked' : '')));
    };
    const U = await signup(A, 'adult');
    const T = await open({ token: U.token, edition: 'sales', ios: true, native: { platform: 'ios', edition: 'sales', pin: null }, settings: { family: fam }, tab: 'quiz' });
    const bk = await books(T);
    check(bk.length === 6 && !bk.some(x => /locked/.test(x)) && !/🔒/.test(await T.p.textContent('.seg.books')), '云端模式的销售版：六册都开放、没有 🔒', bk);
    await T.p.click('.seg.books [data-b=hj9a]'); await T.W(250);
    check((await T.E(() => document.querySelector('#modal').hidden)) && /on/.test(await T.E(() => document.querySelector('.seg.books [data-b=hj9a]').className)), '点九上：直接换过去，不弹「下一学年的内容包」');
    // 家长设置里没有「检查新版本」那一行（新版本从商店来；那一行还写着「帮您安装的人」）
    const pset = async (X, pin) => { await X.E(() => { const b = document.createElement('button'); b.dataset.act = 'parentSet'; document.body.appendChild(b); b.click(); b.remove(); }); await X.W(300);
      if (pin) { check(await X.E(() => !!document.querySelector('#sheet [data-act=pinKey]') && !document.querySelector('#set-parent')), '孩子打开家长设置：先要家长密码'); for (const d of pin) await X.p.click('#sheet [data-act=pinKey][data-k="' + d + '"]'); await X.W(400); }
      return X.E(() => ({ open: !!(document.querySelector('#set-parent') || {}).open, ver: !!document.querySelector('#sheet [data-act=verEdit]'), who: /帮您安装|person who installed/.test(document.querySelector('#sheet').innerText),
      push: !!document.querySelector('#sheet [data-act=pushEdit]'), mix: [...document.querySelectorAll('#sheet [data-act=setBookMix]')].map(x => x.textContent), txt: document.querySelector('#sheet').innerText })); };
    const ps = await pset(T);
    check(ps.open && !ps.ver && !ps.who, '云端模式：家长设置里没有「检查新版本」那一行、不提「帮您安装的人」', { open: ps.open, ver: ps.ver, who: ps.who });
    // 2026-12-08 按「App Store 上一个陌生人」把设置页整页看了一遍：下面这些是家庭版 / 上门安装 / 安卓的说法，公开版的 iPhone 上不该有
    check(!ps.push && !/微信|WeChat|PushPlus/.test(ps.txt), '云端模式：没有「学习日报发到微信」那一行，整页不提微信', (ps.txt.match(/.{0,30}(微信|WeChat|PushPlus).{0,30}/) || [''])[0]);
    check(!/帮你装游戏|密钥/.test(ps.txt), '云端模式：设置页不提「帮你装游戏的人」「密钥」（出错记录、撤回同意那两处）', (ps.txt.match(/.{0,40}(帮你装游戏|密钥).{0,30}/) || [''])[0]);
    check(/「文件」App 的「回声岛」文件夹里留 7 份英语的（删掉 App 会一起删掉）/.test(ps.txt) && !/下载\/EchoIsland|卸载 App 也不会删|清除这个 App 的数据/.test(ps.txt), 'iPhone：备份写的是「文件」App（删 App 会一起删），没有「下载/EchoIsland」「清除这个 App 的数据」', (ps.txt.match(/每天第一次打开.{0,160}/) || [''])[0]);
    check(!ps.mix.length && !(await T.p.$('#sheet #set-week')), '大人的设置里没有「冒险里的英语题」和给家长看的「这一周」', ps.mix);
    // 这两样只有孩子的家长页里有。2026-12-25 起孩子那边哪儿都没有买东西的门：「这一周」下面不再有「⏱️ 加时」「会员」
    const K = await open({ who: 'kid', native: { platform: 'ios', edition: 'sales', pin: '1234' }, settings: { family: fam }, tab: 'quiz' }), pk = await pset(K, '1234');
    check(!pk.mix.length, '公开版：孩子的家长设置里也没有「冒险里的英语题」（公开版不出课本的题）', pk.mix);
    const wk = await K.E(() => { const e = document.querySelector('#sheet #set-week'); return e ? { t: e.innerText, buy: e.querySelectorAll('[data-act^=ac_]').length, inParent: !!e.closest('#set-parent') } : null; });
    check(wk && wk.inParent && /这一周/.test(wk.t) && !wk.buy && !/聊了/.test(wk.t), '孩子的家长页「这一周」：在家长那一关里面，没有买东西的按钮，没聊过天就不提聊天', wk);
    await K.E(() => { const e = document.querySelector('#sheet #set-week'); if (e) e.scrollIntoView({ block: 'start' }); }); await K.W(200);
    await K.p.screenshot({ path: path.join(out, 'account-week-zh.png') });
    await K.close();
    await T.E(() => window.EchoGame.closeModal()); await T.W(150);
    await T.E(() => { const b = document.createElement('button'); b.dataset.act = 'report'; document.body.appendChild(b); b.click(); b.remove(); }); await T.W(500);
    const rp = await T.sheet();
    check(/周报/.test(rp) && /AI 出错/.test(rp) && !/¥|AI 花费/.test(rp), '云端模式：周报底下不写「本周 AI 花费约 ¥…」（那是家长用自己的密钥时的估算）', rp.slice(-160));
    await T.close();
    const T2 = await open({ cloud: false, edition: 'sales', native: { platform: 'ios', edition: 'sales', pin: null, key: 'sk-fake' }, settings: { family: fam }, tab: 'quiz' });
    const ps2 = await pset(T2);
    check(ps2.open && ps2.ver, '不是云端模式的销售版：「检查新版本」那一行还在', { open: ps2.open, ver: ps2.ver });
    check(ps2.push && /学习日报发到微信/.test(ps2.txt) && /帮你装游戏的人/.test(ps2.txt) && /下载\/EchoIsland/.test(ps2.txt), '不是云端模式的销售版（安卓的说法）：日报、出错记录、备份那几行照旧', (ps2.txt.match(/每天第一次打开.{0,120}/) || [''])[0]);
    check(ps2.mix.length === 3 && ps2.mix[2] === '只用岛上话题', '不是云端模式：第三个选项同样是「只用岛上话题」', ps2.mix);
    await T2.E(() => window.EchoGame.closeModal()); await T2.W(150);
    await T2.E(() => { const b = document.createElement('button'); b.dataset.act = 'report'; document.body.appendChild(b); b.click(); b.remove(); }); await T2.W(500);
    check(/AI 花费约 ¥/.test(await T2.sheet()), '不是云端模式：周报照旧有「本周 AI 花费约 ¥…」');
    const bk2 = await books(T2);
    check(bk2.includes('hj7a') && bk2.includes('hj7b') && bk2.includes('hj8a:locked') && bk2.includes('hj9b:locked'), '不是云端模式的销售版：照旧只开放七上、七下', bk2);
    await T2.close();
  }

  // =====================================================================================================
  console.log('\n— 15. 公开版第一次打开：界面语言跟着手机的语言（七种里的哪一种就用哪一种，别的 → English）；有存档的人、不是云端模式的照旧');
  if (want(15)) {
    const nat = { platform: 'ios', edition: 'sales', pin: null };
    const first = async o => { const T = await open(Object.assign({ edition: 'sales', save: false, native: nat }, o)); await T.until(() => T.E(() => !!document.querySelector('#setup'))); const r = await T.E(() => ({ ui: EchoGame.S.settings.ui || '', html: document.documentElement.lang, txt: (document.querySelector('#setup') || document.body).innerText.slice(0, 400) })); await T.close(); return r; };
    const en = await first({ locale: 'en-US' });
    check(en.ui === 'en' && /First-time setup/.test(en.txt) && /Welcome to Echo Island/.test(en.txt) && !/AI key/.test(en.txt), '英语手机第一次打开公开版：向导是英文的（不提 AI key）', en);
    const fr = await first({ locale: 'fr-FR' });
    check(fr.ui === 'en' && /Welcome to Echo Island/.test(fr.txt), '别的语言的手机（法语）：English', fr.ui);
    const zh = await first({ locale: 'zh-CN' });
    check(zh.ui === 'zh' && /欢迎使用回声岛/.test(zh.txt), '中文手机：中文', zh.ui);
    const tw = await first({ locale: 'zh-TW' });
    check(tw.ui === 'zh-Hant' && /歡迎使用回聲島/.test(tw.txt), '繁体中文的手机：繁体中文（2026-12-17 起七种语言）', [tw.ui, tw.txt]);
    const off = await first({ locale: 'en-US', cloud: false, native: Object.assign({ key: 'sk-fake' }, nat) });
    check(off.ui !== 'en' && /欢迎使用回声岛/.test(off.txt), '不是云端模式（上门安装的销售版）：照旧是中文', off.ui);
    // 已经有存档的人（老的测试用户没碰过语言开关，存档里没有 ui）：更新以后不变
    const T = await open({ locale: 'en-US', save: JSON.stringify({ seenIntro: true, micCheck: 'skip', coins: 5, settings: { learner: 'open', gate: false, sfx: false, music: 'off', gfx: '2d' } }) });
    check(await T.E(() => EchoGame.S.settings.ui === 'zh' && !/^en/.test(document.documentElement.lang) && /[一-鿿]/.test(document.querySelector('#home').innerText)), '英语手机、已经有存档（存档里没写界面语言）：照旧是中文', await T.E(() => ({ ui: EchoGame.S.settings.ui, html: document.documentElement.lang, home: document.querySelector('#home').innerText.slice(0, 80) })));
    await T.close();
  }

  // =====================================================================================================
  console.log('\n— 16. AI 加时包（2026-12-21）：买（服务器加好才 iapFinish）、用完当天的接着用；13–17 岁只看到一句温和的话');
  if (want(16)) {
    const SHOT = n => path.join(out, 'account-pack-' + n + '.png');
    const usedUp = async (X, U) => { const d = (await X.api('GET', '/v1/me', { token: U.token })).json.quota; await X.run('INSERT INTO usage (user_id, day, talk_sec) VALUES (?1, ?2, ?3) ON CONFLICT(user_id, day) DO UPDATE SET talk_sec = excluded.talk_sec', U.me.id, d.day, d.talk.limitSec); };
    const bankOf = async (X, U) => { const r = await X.one('SELECT sec FROM talk_bank WHERE user_id = ?1', U.me.id); return r ? r.sec : 0; };
    const toasts = T => T.E(() => document.querySelector('.toasts').innerText);

    // ---- 自己学的人（Worker B：免费每天 24 秒）：当天的用完了 → 买 60 分钟 → 照样能聊 ----
    const U = await signup(B, 'adult');
    await usedUp(B, U);
    const T = await open({ X: B, token: U.token });
    await T.E(() => EchoAccount.refresh()); await T.W(200);
    check(await T.E(() => EchoAccount.need('talk') === 'quota' && EchoAccount.bankLeft() === 0), '当天的用完了、没有加时包：need = quota');
    await openChat(T, NPC); await T.W(400);
    check((await T.sheetId()) === 'ac-quota' && !!(await T.p.$('#sheet [data-act=ac_packs]')), '点岛民：「今天的聊天时间用完了」+「⏱️ 加时」');
    await T.p.click('#sheet [data-act=ac_packs]');
    await T.until(() => T.p.$('#sheet .ac-pack[data-id="' + TIME60 + '"] [data-act=ac_pack]'));
    check(!!(await T.p.$('#sheet #ac-packs.ac-focus')) && (await T.E(() => document.querySelectorAll('#sheet .ac-pack').length)) === 2, '点「加时」：会员页、两档加时包、滚到那一块');
    // 买：交给服务器的那一下拦住，看那时候有没有 finish
    let held = null;
    await T.p.route('**/v1/iap/apple', async route => { held = route; });
    await T.p.click('#sheet .ac-pack[data-id="' + TIME60 + '"] [data-act=ac_pack]');
    await T.until(() => held, 8000);
    const mid = await T.fake();
    check(!!held && mid.iap.log.includes('iapBuy') && !mid.iap.log.includes('iapFinish') && mid.iap.unfinished.length === 1, '买到了、正在交给服务器：还没 iapFinish', mid.iap);
    await held.continue(); await T.p.unroute('**/v1/iap/apple');
    await T.until(async () => (await T.fake()).iap.finished.length === 1, 6000);
    check((await bankOf(B, U)) === 3600 && (await T.fake()).iap.finished.length === 1, '服务器加好了 60 分钟（3600 秒）→ 才 iapFinish');
    check(await T.until(() => T.E(() => /多了 60 分钟聊天时间/.test(document.querySelector('.toasts').innerText)), 4000), '提示「🎉 多了 60 分钟聊天时间！」', await toasts(T));
    check(await T.E(() => !window.__fakeNative.iap.entitlements.some(x => /time60/.test(x.productId))), '加时包不算「现在有效的订阅」（恢复购买不会再交一次）');
    await T.until(() => T.E(() => /AI 加时包还剩 60 分钟/.test(document.querySelector('#sheet').innerText)), 4000);
    check(/AI 加时包还剩 60 分钟/.test(await T.sheet()), '会员页上面写着「AI 加时包还剩 60 分钟」');
    check(await T.E(() => EchoAccount.need('talk') === '' && EchoAccount.bankLeft() === 3600), '有加时包：need 不再是 quota');
    await T.E(() => EchoGame.closeModal()); await T.W(200);
    await T.E(() => { EchoGame.S.homeTab = 'talk'; EchoGame.goHome(); }); await T.W(300);
    check(await T.E(() => /加时包 60 分钟/.test(document.querySelector('.ac-strip').innerText)), '首页那一栏：「今天还剩 0 分钟 · 加时包 60 分钟」', await T.E(() => (document.querySelector('.ac-strip') || {}).innerText));
    await openChat(T, NPC);
    const live = await T.until(() => T.E(() => !document.querySelector('#tk-mic').disabled && !document.querySelector('#tk-min').hidden && document.querySelector('#tk-min').textContent), 8000);
    check(!!live && !(await T.sheetId()), '照样能聊（服务器从加时包扣）', live || await T.E(() => ({ sheet: (document.querySelector('#modal:not([hidden]) #sheet .ac') || {}).id, ov: !!document.querySelector('#tk-ov'), st: (document.querySelector('#tk-status') || {}).textContent, min: (document.querySelector('#tk-min') || {}).hidden, mic: (document.querySelector('#tk-mic') || {}).disabled, need: EchoAccount.need('talk'), bank: EchoAccount.bankLeft(), left: EchoAccount.talkLeft() })));
    await T.W(2500);
    await T.E(() => EchoTalk.endIfOpen()); await T.W(1500);
    await T.E(() => { const b = document.querySelector('[data-act=talk_close]'); if (b) b.click(); }); await T.W(800);
    const b1 = await bankOf(B, U);
    check(b1 < 3600 && b1 > 3500, '聊了几秒：从加时包按秒扣了（还剩 ' + Math.round(b1) + ' 秒）', b1);
    // 别的账号的加时包（appAccountToken 是它的）：服务器记给它、这边 409 iap_owned，照样 finish（不然每次打开都再交）
    const O = await signup(B, 'adult');
    await T.E(async o => { const F = window.__fakeNative; const tx = await F.newTx(o.p, { token: o.tok }); F.iap.unfinished.push(tx); }, { p: TIME200, tok: O.me.iapToken });
    const f0 = (await T.fake()).iap.finished.length;
    await T.E(() => EchoAccount.reconcile());
    await T.until(async () => (await T.fake()).iap.finished.length > f0, 6000);
    check((await bankOf(B, O)) === 12000 && (await T.fake()).iap.finished.length > f0 && !(await T.fake()).iap.unfinished.length, '别的账号买的加时包：记给那个账号（200 分钟），这边 409 iap_owned 也 finish');
    // 自己那 60 分钟退了款（原生补查到、发来的事件）：服务器整包扣回（聊掉的几秒变成欠着的）→ 当天又不能聊了 → 提示 → 才 finish；同一笔再来一次不重复扣
    const mine = (await T.fake()).iap.finished[0].id, f1 = (await T.fake()).iap.finished.length, bk = await bankOf(B, U);
    const back = () => T.E(async o => { const F = window.__fakeNative; F.fireIap(await F.newTx(o.p, { id: o.id, kind: 'revoked', revoked: true, token: o.tok })); }, { p: TIME60, id: mine, tok: U.me.iapToken });
    await back();
    await T.until(async () => (await T.fake()).iap.finished.length > f1, 6000);
    const b2 = await bankOf(B, U);
    check(Math.abs(bk - b2 - 3600) < 1 && (await T.fake()).iap.finished.length > f1, '加时包退款事件：服务器扣回 60 分钟（余额 ' + Math.round(b2) + ' 秒）、存好再 finish', [bk, b2]);
    check(await T.E(() => EchoAccount.bankLeft() === 0 && EchoAccount.need('talk') === 'quota'), '扣回以后手机上马上没有加时包了');
    await T.until(() => T.E(() => /退/.test(document.querySelector('.toasts').innerText)), 4000);
    check(/退/.test(await T.E(() => document.querySelector('.toasts').innerText)), '提示加时包退款了');
    await back(); await T.W(1500);
    check((await bankOf(B, U)) === b2, '同一笔退款再来一次：不重复扣');
    await T.close();

    // ---- 退款没交成的：下次补查再交；没登录时先不交，登录以后才交 ----
    const Q = await signup(B, 'adult'), QT = await open({ X: B, token: Q.token });
    let posts = 0;
    QT.p.on('request', q => { if (/\/v1\/iap\/apple$/.test(q.url())) posts++; });
    const fk = () => QT.fake().then(f => f.iap), left = async () => (await fk()).unfinished.length;
    const give = async () => {      // 买好、交好的一包，回它的编号
      const n = (await fk()).finished.length;
      await QT.E(async o => { const F = window.__fakeNative; F.iap.unfinished.push(await F.newTx(o.p, { token: o.tok })); }, { p: TIME60, tok: Q.me.iapToken });
      await QT.E(() => EchoAccount.reconcile());
      await QT.until(async () => (await fk()).finished.length > n, 6000);
      return (await fk()).finished[n].id;
    };
    const refundOf = id => QT.E(async o => { const F = window.__fakeNative; F.fireIap(await F.newTx(o.p, { id: o.id, kind: 'revoked', revoked: true, token: o.tok })); }, { p: TIME60, id, tok: Q.me.iapToken });
    const sweep = () => QT.E(() => window.__fakeNative.sweepIap());
    const ASK = (fs.readFileSync(path.join(ROOT, 'ios/App/Sources/GameViewController.swift'), 'utf8').match(/static let signedJS = "(.+)"/) || [])[1];   // 原生补查以前问网页的那一句
    const asked = () => QT.p.evaluate(ASK);
    check(!!ASK && (await asked()) === true, '原生问「登没登录」：登录着回 true', ASK);
    const p1 = await give();
    check((await bankOf(B, Q)) === 3600, '（准备）加时包 60 分钟记好了');
    await QT.p.route('**/v1/iap/apple', r => r.abort());
    posts = 0; await refundOf(p1); await QT.until(() => posts > 0, 4000); await QT.W(800);
    check(posts > 0 && (await left()) === 1 && (await bankOf(B, Q)) === 3600, '没网：退款交不上去，不 iapFinish', { posts, left: await left() });
    await QT.p.unroute('**/v1/iap/apple');
    await QT.p.route('**/v1/iap/apple', r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"server"}' }));
    posts = 0; await sweep(); await QT.until(() => posts > 0, 4000); await QT.W(800);
    check(posts > 0 && (await left()) === 1, '再查到：又交了一次；服务器出错，还是不 iapFinish', { posts, left: await left() });
    await QT.p.unroute('**/v1/iap/apple');
    posts = 0; await sweep(); await QT.until(async () => !(await left()), 6000);
    check(posts === 1 && !(await left()) && (await bankOf(B, Q)) === 0, '网好了、下次再查到：交上去、扣回 60 分钟、才 iapFinish', { posts, left: await left(), bank: await bankOf(B, Q) });
    posts = 0; await sweep(); await QT.W(800);
    check(posts === 0, '交好了的：再查也不再交', posts);
    const p2 = await give();
    check((await bankOf(B, Q)) === 3600, '（准备）又买了一包');
    await QT.E(() => EchoAccount.accountSheet()); await QT.W(300);
    await QT.p.click('#sheet [data-act=ac_signout]'); await QT.until(async () => !(await QT.tok()), 6000);
    posts = 0; await refundOf(p2); await sweep(); await QT.W(1000);
    check((await asked()) === false, '原生问「登没登录」：退出以后回 false（不去查）');
    check(posts === 0 && (await left()) === 1 && (await bankOf(B, Q)) === 3600, '没登录：退款来了也不交、不 iapFinish', { posts, left: await left() });
    await QT.E(() => EchoAccount.signInSheet()); await QT.W(300);
    check(!!(await emailIn(QT, Q.email)), '再登录');
    await QT.until(async () => !(await left()), 8000);
    check(posts === 1 && !(await left()) && (await bankOf(B, Q)) === 0, '登录以后：马上交上去、扣回、iapFinish', { posts, left: await left(), bank: await bankOf(B, Q) });
    await QT.close();

    // ---- 会员页整页（中文、英语）：截图给老板看 ----
    for (const ui of ['zh', 'en']) {
      const V = await signup(A, 'adult');
      await A.run('INSERT INTO talk_bank (user_id, sec, updated_at) VALUES (?1, 3600, ?2)', V.me.id, Date.now());
      const Tm = await open({ token: V.token, ui, view: 'tall' });
      await Tm.E(() => EchoAccount.refresh());
      await Tm.E(() => EchoAccount.memberSheet()); await Tm.until(() => Tm.p.$('#sheet .ac-pack'));
      const txt = await Tm.sheet();
      if (ui === 'zh') check(/每天聊天 15 分钟/.test(txt) && /免费试用 7 天/.test(txt) && /试用结束后 \$8\.99 每月/.test(txt) && /AI 加时包还剩 60 分钟/.test(txt) && /多 200 分钟聊天，不过期/.test(txt), '中文会员页：每天 15 分钟、免费试用 7 天、加时包还剩 60 分钟、两档加时包');
      else check(/15 minutes of chat every day/.test(txt) && /Try free for 7 days/.test(txt) && /Then \$8\.99 per month/.test(txt) && /AI time pack left: 60 minutes/.test(txt) && /60 more minutes of chat, never expires/.test(txt) && !/[一-鿿]/.test(txt), '英语会员页：15 minutes of chat every day、Try free for 7 days、两档加时包，没有中文', txt.slice(0, 600));
      check(!/通义|千问|Qwen|Gemini|阿里|Alibaba|谷歌|Google|OpenAI|GPT/.test(txt), '会员页不写 AI 模型和公司的名字（' + ui + '）');
      await Tm.W(400);
      await Tm.p.screenshot({ path: SHOT('member-' + ui) });
      await Tm.close();
    }

    // ---- 13–17 岁：时间用完了只有一句温和的话，不提加时包、会员、价格；大人以前买的加时包也用不了 ----
    const Kd = await signup(B, 'teen');
    await usedUp(B, Kd);
    await B.run('INSERT INTO talk_bank (user_id, sec, updated_at) VALUES (?1, 3600, ?2)', Kd.me.id, Date.now());
    const Tk = await open({ X: B, token: Kd.token, who: 'teen' });
    await Tk.E(() => EchoAccount.refresh()); await Tk.W(300);
    await openChat(Tk, NPC); await Tk.W(500);
    const ks = await Tk.sheet();
    check((await Tk.sheetId()) === 'ac-quota' && !/加时|会员|重置|又有了|\$|家长/.test(ks) && !(await Tk.p.$('#sheet [data-act=ac_member], #sheet [data-act=ac_packs], #sheet [data-act=ac_pack]')) && !(await Tk.p.$('#tk-ov')),
      '13–17 岁：只有一句话，不提加时包、会员、价格、家长，没有买的按钮；不开聊天', ks);
    await Tk.W(300); await Tk.p.screenshot({ path: SHOT('teen-out') });
    const kb = await Tk.E(() => EchoAccount.outBlock(false));
    check(!/ac_packs|ac_member/.test(kb) && !/加时包|会员/.test(kb.replace(/<[^>]+>/g, '')), '聊天评语页上（13–17 岁）：同样一句，没有按钮', kb);
    await Tk.E(() => { EchoGame.closeModal(); EchoAccount.memberSheet('packs'); }); await Tk.W(900);
    check(!(await Tk.p.$('#sheet [data-act=ac_pack]')), '会员页上没有加时包那一块（只卖给 18 岁以上）', (await Tk.sheet()).slice(0, 300));
    await Tk.close();
  }

  // =====================================================================================================
  console.log('\n— 17. 美国和别的地方（2026-12-25）：纽约没付过钱的 / 付过钱的大人、得州 15 岁、在美国没确认成年的大人、日本的大人、孩子把每个按钮点一遍、第一次打开没有网');
  if (want(17)) {
    const at = {}, place = async reg => (at[reg] = at[reg] || await startWorker(script, Object.assign({}, base, { FORCE_REGION: reg, TALK_WARN_SEC: '60', TALK_MIN_START_SEC: '5' }), rl));
    const US = (cls, o) => Object.assign({ platform: 'ios', storefront: 'USA', age: { cls, checked: cls !== 'none' }, owner: { ok: true } }, o);
    const asked = T => T.E(() => window.__fakeNative.age.log.filter(x => x.how === 'ask').length);
    const buys = T => T.E(() => document.querySelectorAll('#sheet [data-act=ac_buy], #sheet [data-act=ac_pack]').length);
    const AI = /\/v1\/(talk|asr|tts|tip|gen|steps|place|zh)/;

    // ---- 纽约，大人，苹果确认过，没付过钱 ----
    const NY = await place('US-NY');
    let T = await open({ X: NY, native: US('adult') });
    check(!!(await T.until(() => T.E(() => EchoAccount.shut('talk') === 'ny'), 8000)), '纽约的大人：聊天关着，原因是纽约（ny）');
    check(await T.E(() => ['talk', 'steps', 'place', 'tip', 'gen'].every(f => EchoAccount.shut(f) === 'ny') && !EchoAccount.shut('asr') && !EchoAccount.shut('tts')), '关的是聊天、打勾、检测、点评、出题五样；识别和朗读开着');
    await T.E(() => EchoAccount.ask('talk')); await T.until(() => T.p.$('#ac-shut'));
    const ny = await T.sheet();
    check(/纽约州现在还不能用 AI 聊天。课程、对战、冒险都能玩。/.test(ny) && !(await T.p.$('#ac-shut [data-act=ac_signin], #ac-shut [data-act=ac_member]')) && !(await T.p.$('#ac-signin')), '一句话说清楚，不推登录、不推会员', ny);
    await T.shot('us-ny-zh');
    await T.E(() => EchoGame.closeModal()); await openChat(T, NPC); await T.W(500);
    check(!(await T.p.$('#tk-ov')) && !(await T.p.$('#ac-signin')), '点岛民：不开聊天、不弹登录');
    await T.E(() => { EchoGame.closeModal(); EchoAccount.signInSheet(); }); await T.until(() => T.p.$('#ac-signin'));
    check(!/免费|分钟/.test(await T.sheet()), '他自己去登录（口语识别要用）：登录页不说「送 5 分钟」', await T.sheet());
    check(!!(await emailIn(T, uniq('ny'))), '能登录');
    await T.W(500); await T.E(() => EchoAccount.memberSheet()); await T.W(900);
    check((await buys(T)) === 0 && !!(await T.p.$('#sheet [data-act=ac_restore]')) && !(await T.p.$('#sheet [data-act=ac_manage]')) && /纽约州/.test(await T.sheet()), '会员页：没有买的按钮，有「恢复购买」，写着纽约州现在不能用', (await T.sheet()).slice(0, 300));
    await T.shot('us-ny-member-zh');
    check(!T.sent.some(x => /\/v1\/talk/.test(x)), '没有连过聊天');
    await T.close();
    // ---- 纽约，付过钱的 ----
    const P1 = await signup(NY, 'adult'); await paid(NY, P1);
    T = await open({ X: NY, native: US('adult'), token: P1.token });
    await T.until(() => T.E(() => EchoAccount.shut('talk') === 'ny' && EchoAccount.me() && EchoAccount.me().plan === 'monthly'), 8000);
    await T.E(() => EchoAccount.memberSheet()); await T.W(700);
    const pp = await T.sheet();
    check((await buys(T)) === 0 && !!(await T.p.$('#sheet [data-act=ac_restore]')) && !!(await T.p.$('#sheet [data-act=ac_manage]')) && /月度会员/.test(pp), '纽约付过钱的：「管理订阅」「恢复购买」都在，没有再买的按钮', pp.slice(0, 400));
    await T.shot('us-ny-paid-zh');
    await T.close();

    // ---- 得州，15 岁 ----
    const TX = await place('US-TX');
    T = await open({ X: TX, native: US('teen'), who: 'teen' });
    await T.until(() => T.E(() => EchoAccount.shut('talk') === ''), 8000);
    check(await T.E(() => EchoAccount.shut('talk') === '' && !EchoAccount.adultOk()), '得州 15 岁：聊天开着');
    await openChat(T, NPC); await T.until(() => T.p.$('#ac-signin'));
    check(!!(await emailIn(T, uniq('tx15'))), '登录（通过邮箱）');
    check(!!(await T.until(() => T.p.$('#tk-ov'), 8000)) && await T.E(() => EchoAccount.me().ageGroup === 'teen'), '账号写成 13–17，接着开聊天', await T.E(() => (EchoAccount.me() || {}).ageGroup));
    await T.E(() => EchoTalk.endIfOpen()); await T.W(400);
    await T.E(() => { const x = document.querySelector('[data-act=talk_close]'); if (x) x.click(); EchoAccount.memberSheet('packs'); }); await T.W(900);
    check(!(await T.p.$('#sheet [data-act=ac_pack]')), '会员页没有加时包（只卖给 18 岁以上）');
    // 自己改成 18 岁以上：苹果说是青少年 → 改不了
    await T.E(() => EchoGame.closeModal());
    check(await T.E(() => !EchoWho.set('adult', { how: 'apple' }) || EchoWho.phone() === 'teen'), '苹果说是 13–17：改不成 18 岁以上', await T.E(() => EchoWho.phone()));
    await T.close();

    // ---- 在美国，说自己 18 岁以上，苹果没确认 ----
    T = await open({ X: TX, native: US('none') });
    await T.until(() => T.E(() => EchoAccount.shut('talk') !== 'ask'), 8000);
    check(await T.E(() => EchoWho.phone() === 'adult' && !EchoAccount.adultOk() && EchoAccount.whoBody().who === 'teen' && EchoAccount.whoBody().sf === 'USA'), '美国、苹果没确认：发给服务器的写「13–17」，手机上照旧是他自己选的', await T.E(() => EchoAccount.whoBody()));
    await openChat(T, NPC); await T.until(() => T.p.$('#ac-signin'));
    await emailIn(T, uniq('usno')); await T.until(() => T.p.$('#tk-ov'), 8000);
    check(await T.E(() => EchoAccount.me().ageGroup === 'teen' && !!document.querySelector('#tk-ov')), '能聊（按青少年的规矩），账号写成 13–17', await T.E(() => (EchoAccount.me() || {}).ageGroup));
    await T.E(() => EchoTalk.endIfOpen()); await T.W(400);
    await T.E(() => { const x = document.querySelector('[data-act=talk_close]'); if (x) x.click(); EchoAccount.memberSheet('packs'); }); await T.W(900);
    check(!(await T.p.$('#sheet [data-act=ac_pack]')), '没有加时包卖');
    // 后来苹果确认了：账号跟着改成 18 岁以上，加时包出来了
    await T.E(() => { EchoGame.closeModal(); window.__fakeNative.age.cls = 'adult'; window.__fakeNative.age.checked = true; });
    await T.E(() => EchoAccount.askAge && EchoAccount.askAge());
    const up = await T.until(async () => { const r = await TX.one('SELECT age_group FROM users ORDER BY created_at DESC LIMIT 1'); return r && r.age_group === 'adult'; }, 8000);
    check(!!up && await T.E(() => EchoAccount.adultOk()), '后来苹果确认是成年人：账号跟着改成 18 岁以上');
    await T.close();

    // ---- 日本的大人 ----
    const JP = await place('JP');
    T = await open({ X: JP, native: US('none', { storefront: 'JPN' }), ui: 'ja', locale: 'ja-JP' });
    await T.until(() => T.E(() => EchoAccount.shut('talk') === ''), 8000);
    check(await T.E(() => EchoAccount.shut('talk') === '' && EchoAccount.adultOk() && EchoAccount.whoBody().who === 'adult') && (await asked(T)) === 0, '日本的大人：什么都开着，自己说的算数，没弹过苹果的年龄面板', await T.E(() => EchoAccount.whoBody()));
    await openChat(T, NPC); await T.until(() => T.p.$('#ac-signin'));
    await emailIn(T, uniq('jp')); check(!!(await T.until(() => T.p.$('#tk-ov'), 8000)), '登录、能聊');
    await T.E(() => EchoTalk.endIfOpen()); await T.W(400);
    await T.E(() => { const x = document.querySelector('[data-act=talk_close]'); if (x) x.click(); EchoAccount.memberSheet('packs'); });
    check(!!(await T.until(() => T.p.$('#sheet [data-act=ac_pack]'), 6000)) && (await buys(T)) >= 4, '会员、加时包都能买');
    await T.shot('jp-member');
    await T.close();

    // ---- 8 岁的孩子把看得见的按钮点一遍（得州） ----
    T = await open({ X: TX, native: US('child'), who: 'small', settings: { gate: false } });
    await T.W(1200);
    const seen = new Set(), bad = [];
    const doors = () => T.E(() => ({ in: !!document.querySelector('#ac-signin, #ac-email, #ac-code, #ac-parent'), buy: !!document.querySelector('[data-act=ac_buy], [data-act=ac_pack], [data-act=ac_member], [data-act=ac_packs], [data-act=ac_signin]'), talk: !!document.querySelector('#tk-ov') }));
    for (const where of ['mon', 'quiz', 'talk', 'settings']) {
      for (let k = 0; k < 40; k++) {
        await T.E(w => { EchoGame.closeModal(); if (EchoTalk.endIfOpen) EchoTalk.endIfOpen(); if (w !== 'settings') { EchoGame.S.homeTab = w; EchoGame.goHome(); } else { EchoGame.goHome(); EchoGame.T.settings(); } }, where);
        await T.W(150);
        const d0 = await doors(); if (d0.in || d0.buy) { bad.push([where, '摆着', d0]); break; }
        const hit = await T.E(([w, done]) => {
          const box = w === 'settings' ? document.querySelector('#sheet') : document.querySelector('#home');
          for (const b of (box || document).querySelectorAll('[data-act]')) {
            const id = w + ':' + b.dataset.act + ':' + (b.dataset.t || b.dataset.v || b.dataset.m || '');
            if (done.includes(id) || !b.getClientRects().length || b.disabled || /^(close|tab|wipe|setUi|plUi|goWorld|reset)/.test(b.dataset.act)) continue;
            b.click(); return id;
          }
          return '';
        }, [where, [...seen]]);
        if (!hit) break;
        seen.add(hit); await T.W(250);
        const d = await doors(); if (d.in || d.buy || d.talk) bad.push([hit, d]);
      }
    }
    check(seen.size > 15 && !bad.length, '8 岁的孩子点了 ' + seen.size + ' 个不同的按钮：没有登录、买东西、聊天的门', bad.slice(0, 6));
    check(!T.sent.some(x => !/^(GET|OPTIONS) \/v1\/health$/.test(x)), '发给服务器的只有「这里开了什么」', [...new Set(T.sent)]);
    await T.close();

    // ---- 第一次打开就没有网 ----
    T = await open({ X: TX, native: US('adult'), noNet: true });
    await T.W(1500);
    check(await T.E(() => EchoAccount.shut('talk') === 'ask'), '没网：还没问到（ask），当关着');
    await openChat(T, NPC); await T.W(800);
    check(!(await T.p.$('#tk-ov')) && !(await T.p.$('#ac-signin')), '点岛民：不开聊天，也不弹登录');
    await T.E(() => { EchoGame.closeModal(); EchoAccount.signInSheet(); }); await T.until(() => T.p.$('#ac-shut'), 6000);
    check(!!(await T.p.$('#ac-shut')) && /联网以后/.test(await T.sheet()) && !!(await T.p.$('#ac-shut [data-act=ac_again]')), '说「联网以后，再看聊天开没开」，有「再查一次」', await T.sheet());
    await T.ctx.unroute(() => true).catch(() => {}); await T.ctx.unrouteAll({ behavior: 'ignoreErrors' });
    await T.p.click('#ac-shut [data-act=ac_again]');
    check(!!(await T.until(() => T.E(() => EchoAccount.shut('talk') === ''), 8000)), '连上网点「再查一次」：开了');
    await T.ctx.close();
    await Promise.all(Object.values(at).map(x => x.dispose()));
  }

  await b.close();
  await Promise.all([A.dispose(), B.dispose()]);
  await F.close();
  web.close();
  try { fs.rmSync(dist, { recursive: true, force: true }); } catch (e) { /* 临时目录 */ }
  console.log('\n—— 云端模式（账号和会员）：' + (fails ? '失败 ' + fails : '全部通过') + '，用了 ' + ((Date.now() - t0) / 1000).toFixed(0) + ' 秒');
  console.log(fails ? 'FAIL ' + fails : 'PASS');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('✗ 测试没跑起来：' + (e && e.stack || e)); process.exit(1); });
