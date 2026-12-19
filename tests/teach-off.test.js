// 新教学的开关：关着的时候一点痕迹都没有（tools/teach/TEACH.md §1、§13）：node tests/teach-off.test.js
// 1. 谁开谁关：家庭版、上门安装的销售版、自动化测试的浏览器 = 关；公开版（销售版 + 云端）= 开；?teach=0 / 'off' 最大
// 2. 关着时：只读 teach/app.js 一个文件；没有 TeachXxx、E.teach、#teach、#teach-home、teach.css；存档没有 teach；首页照旧
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg' };
let fails = 0;
const check = (ok, what, extra) => { console.log((ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + JSON.stringify(extra).slice(0, 500) : '')); if (!ok) fails++; return ok; };

(async () => {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

  // 开一页：real = 装成真人的浏览器（没有 webdriver 记号）
  const open = async (q, o) => {
    o = o || {};
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'en-US' }), p = await ctx.newPage();
    const req = [], errs = [];
    p.on('request', x => { const u = new URL(x.url()); if (u.origin === base) req.push(u.pathname); });
    p.on('pageerror', e => errs.push(e.message));
    if (o.real) await p.addInitScript(() => { Object.defineProperty(Object.getPrototypeOf(navigator), 'webdriver', { get: () => undefined }); });
    if (o.ls) await p.addInitScript(v => { localStorage.setItem('echo-teach', v); }, o.ls);
    if (o.save) await p.addInitScript(s => { if (!localStorage.getItem('echo-island-v1')) localStorage.setItem('echo-island-v1', JSON.stringify(s)); }, o.save);
    await p.goto(base + '/index.html' + (q || '')); await p.waitForFunction(() => window.EchoGame && document.querySelector('#app'), null, { timeout: 20000 }); await p.waitForTimeout(700);
    return { ctx, p, req, errs };
  };
  const seen = p => p.evaluate(() => ({
    on: !!(window.EchoTeach && EchoTeach.on),
    keys: window.EchoTeach ? Object.keys(EchoTeach) : null,
    globals: Object.keys(window).filter(k => /^Teach/.test(k)),
    bridge: !!(window.EchoGame && EchoGame.teach) || !!(window.EchoWorld && EchoWorld._debug && EchoWorld._debug().E && EchoWorld._debug().E.teach),
    dom: document.querySelectorAll('#teach,#teach-home,#teach-start,[class^="te-"],link[href*="teach"]').length,
    body: document.body.className,
    home: !document.querySelector('#home').hidden && !!document.querySelector('#tabs'),
  }));

  try {
    console.log('\n—— 1 谁开谁关 ——');
    const cloud = '&cloud=' + encodeURIComponent(base);
    for (const [what, q, o, want] of [
      ['家庭版（真人的浏览器）', '', { real: true }, false],
      ['上门安装的销售版（没有云端）', '?edition=sales', { real: true }, false],
      ['公开版 = 销售版 + 云端', '?edition=sales' + cloud, { real: true }, true],
      ['公开版，自动化测试的浏览器', '?edition=sales' + cloud, {}, false],
      ['公开版，网址写 teach=0', '?edition=sales&teach=0' + cloud, { real: true }, false],
      ['公开版，记着 off', '?edition=sales' + cloud, { real: true, ls: 'off' }, false],
      ['记着 off 时网址 teach=1 也不开', '?teach=1', { ls: 'off' }, false],
      ['网址写 teach=1', '?teach=1', {}, true],
    ]) {
      const t = await open(q, o), s = await seen(t.p);
      check(s.on === want, what + ' → ' + (want ? '开' : '关'), s);
      if (!want) check(!s.globals.length && !s.dom && !s.bridge && t.req.filter(u => /teach/.test(u)).join() === '/teach/app.js', '  没有痕迹，只读了 teach/app.js 一个文件', { s, req: t.req.filter(u => /teach/.test(u)) });
      check(!t.errs.length, '  没有报错', t.errs);
      await t.ctx.close();
    }

    console.log('\n—— 2 关着时的存档和首页 ——');
    const save = { seenIntro: true, coins: 500, settings: { tts: 'online', mode: 'self', gfx: '2d', sfx: false, gate: false, cards: false }, player: { gender: 'girl', name: 'Coco' }, mon: { v: 2, box: [{ uid: 'u0', sp: 'emberpup', lv: 12, xp: 0 }], team: ['u0'], dex: {}, balls: 5, potions: 5, bag: {}, badges: {} } };
    const t = await open('', { real: true, save });
    const s = await seen(t.p);
    check(s.home && !/te-home/.test(s.body), '首页是原来的那一套', s);
    check(s.keys && s.keys.join() === 'on', 'EchoTeach 上只有一个 on', s.keys);
    const raw = await t.p.evaluate(() => { EchoGame.flush && EchoGame.flush(); return { save: JSON.parse(localStorage.getItem('echo-island-v1')), keys: Object.keys(localStorage) }; });
    check(!('teach' in raw.save) && !('mean' in raw.save.settings), '存档里没有新教学的字段', Object.keys(raw.save));
    check(!raw.keys.some(k => /teach/.test(k)), '本机没有新教学的记录', raw.keys);
    await t.ctx.close();
    const n = await open('', { real: true });
    const fresh = await n.p.evaluate(() => { EchoGame.flush && EchoGame.flush(); const s = JSON.parse(localStorage.getItem('echo-island-v1') || '{}'); return Object.keys(s); });
    check(!fresh.includes('teach'), '全新的存档也没有', fresh);
    await n.ctx.close();
  } finally { await br.close(); srv.close(); }
  console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('✗ 测试自己出错了：' + (e && e.stack || e)); process.exit(1); });
