// node tests/play-2-start.test.js [--shots]  首次选择界面语言时，不滚动也能关。
'use strict';
const { chromium } = require('playwright');
const L = require('../tools/ui-audit/lib'), { IL } = L;
(async () => {
  const server = await L.serve();
  let b;
  try {
    b = await chromium.launch({ args: ['--disable-background-networking', '--disable-audio-output'] });
    for (const key of ['ip17-p', 'ipad-air', 'ipad-pro']) {
      const v = L.VIEWS[key], viewport = { width: v.w, height: v.h };
      const c = await b.newContext({ viewport, screen: viewport, hasTouch: true, isMobile: true, locale: 'en-US', userAgent: IL.IPHONE.userAgent, serviceWorkers: 'block' });
      await c.route('**/*', r => new URL(r.request().url()).origin === server.base ? r.continue() : r.abort());
      await c.addInitScript(IL.initScript, 'ws://127.0.0.1:9');
      await c.addInitScript(IL.FN.install, { edition: 'sales', net: 'offline', mic: 'granted', platform: 'ios', model: v.pad ? 'iPad14,8' : 'iPhone17,3' });
      await c.addInitScript(() => { window.ECHO_IOS = 1; document.addEventListener('DOMContentLoaded', () => document.documentElement.classList.add('echo-ios')); });
      const p = await c.newPage(), dev = await c.newCDPSession(p), { top, bottom } = v.ins;
      await dev.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, topMax: top, bottomMax: bottom, left: 0, right: 0, leftMax: 0, rightMax: 0 } });
      p.on('pageerror', e => console.error(e.message));
      p.setDefaultTimeout(22000);
      const shot = async name => {
        await p.waitForTimeout(480);
        if (process.argv.includes('--shots')) await p.screenshot({ path: '_qa/fix-5/' + v.w + '-' + name + '.jpg', quality: 90 });
      };
      const check = (ok, msg, what) => { console.log(v.w, ok ? '✓' : '✗', msg, what || ''); if (!ok) process.exitCode = 1; };
      await p.goto(server.base + '/index.html?edition=sales&teach=1&look=new&live=1&cloud=http%3A%2F%2F127.0.0.1%3A9' + (v.pad ? '&ipad=1' : ''), { waitUntil: 'domcontentloaded' });
      const tap = sel => p.locator(sel).first().tap();
      await p.waitForSelector('[data-act=teUiNone]');
      await shot('start');
      await tap('[data-act=teUiNone]');
      await shot('language');
      const visible = () => p.evaluate(() => {
        const b = document.querySelector('.te-cover .te-go'), r = b.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
      check(await visible(), '13 打开即能关闭', await p.locator('.te-cover .te-go').boundingBox());
      await p.locator('.te-cover .rows .te-tag').last().scrollIntoViewIfNeeded();
      check(await visible(), '13 最后一种语言也能关闭');
      await tap('.te-cover .te-go');
      await p.waitForSelector('.te-cover', { state: 'detached' });
      await tap('[data-lang=ja]');
      await tap('[data-who=adult]');
      await tap('#who-sure [data-w=yes]');
      await p.waitForSelector('#look-ask .te-tag');
      await shot('avatar');
      check(/Choose your character/i.test(await p.innerText('#look-ask')), '14 头像上方有标题');
      await tap('#look-ask .te-tag');
      await p.waitForSelector('[data-know=none]');
      await shot('level');
      check(/Japanese/.test(await p.innerText('#teach-start')), '程度选择带语言');
      await c.close();
    }
  } finally { if (b) await b.close(); server.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
