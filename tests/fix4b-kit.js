// 六种安全区和本机页面，截图用 --shots。每次只开一个浏览器和一页。
'use strict';
const L = require('../tools/look/lib'), WHO = require('./who-kit'), FN = require('./fake-native'), path = require('path');
const sizes = [[375, 667, 20, 0, 0], [402, 874, 62, 34, 0], [852, 393, 0, 21, 59], [932, 430, 0, 21, 59], [667, 375, 0, 0, 0], [1180, 820, 24, 20, 0]];
async function run(f) {
  const { s, base } = await L.serve(), b = await L.launch({ gpu: true });
  try {
    for (const [width, height, top, bottom, side] of sizes) {
      if (!process.env.SIZE && !process.argv.includes('--shots') && ![375, 402, 852].includes(width)) continue;
      if (process.env.SIZE && !process.env.SIZE.split(',').includes(String(width))) continue;
      const vp = { width, height }, name = width + 'x' + height, pad = width === 1180;
      const p = await b.newPage({ viewport: vp, screen: vp, hasTouch: true, isMobile: true, locale: 'pt-BR', serviceWorkers: 'block' });
      const check = (ok, msg, detail) => { console.log(ok ? '✓' : '✗', name, msg, ok ? '' : JSON.stringify(detail)); if (!ok) process.exitCode = 1; };
      p.setDefaultTimeout(35000);
      p.on('pageerror', e => check(false, e.message));
      await p.route(/^https?:\/\/(?!127\.0\.0\.1:)/, r => r.abort());
      const cdp = await p.context().newCDPSession(p);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: side, right: side } });
      const sv = L.SAVE('mid', {});
      Object.assign(sv.settings, { ui: 'pt', mode: 'auto', tts: 'auto' });
      sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} };
      sv.mon.dex = { lampy: 'caught', bubbly: 'caught' };
      await WHO.seed(p, 'adult');
      await p.addInitScript(FN.install, { edition: 'sales', platform: 'ios', net: 'offline', pin: null, key: '' });
      await p.addInitScript(s => {
        window.ECHO_IOS = 1;
        document.addEventListener('DOMContentLoaded', () => document.documentElement.classList.add('echo-ios'));
        localStorage.setItem('echo-island-v1', JSON.stringify(s));
      }, WHO.save(sv, 'adult'));
      await p.goto(base + '/index.html?teach=1&edition=sales&cloud=http://127.0.0.1:9&look=new&live=1' + (pad ? '&ipad=1' : ''), { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.EchoTeach && EchoTeach.course && EchoTeach.E && EchoTeach.E.play && window.TeachLesson);
      await p.evaluate(() => EchoTeach.ready());
      const act = a => p.evaluate(a => { const e = document.createElement('button'); e.dataset.act = a; document.body.appendChild(e); e.click(); e.remove(); }, a);
      const shot = async id => {
        if (process.argv.includes('--shots')) await p.screenshot({ path: path.join(__dirname, '../_qa/fix-4b', id, name + '.png') });
      };
      await f({ p, act, shot, check, width, height, bottom, wait: ms => p.waitForTimeout(ms) });
      await p.close();
    }
  } finally { await b.close(); s.close(); s.closeAllConnections?.(); }
}
module.exports = f => run(f).catch(e => { console.error(e); process.exitCode = 1; });
