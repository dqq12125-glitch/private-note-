// node tests/fix4b-settings.js　公开版用本机假桥，服务不可达；家庭版另开一页。
'use strict';
const { chromium } = require('playwright'), WHO = require('./who-kit'), FN = require('./fake-native');
const url = require('url').pathToFileURL(require('path').join(__dirname, '..', 'index.html')).href;
const check = (ok, what) => { console.log(ok ? '✓' : '✗', what); if (!ok) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  async function open(pub) {
    const p = await b.newPage({ viewport: { width: 852, height: 393 }, locale: 'zh-CN' });
    p.setDefaultTimeout(40000);
    p.on('pageerror', e => check(false, e.message));
    await p.route(/^https?:/, r => r.abort());
    await p.addInitScript(FN.install, { platform: 'ios', edition: pub ? 'sales' : 'family', pin: '2536', verUrl: '',
      speech: { state: { onDevice: true, available: true, auth: 'authorized', mic: 'granted', locale: 'en-US' } } });
    const save = WHO.save({ v: 1, seenIntro: true, settings: { ui: 'zh' }, teach: { v: 1, step: 'done', know: 'none', done: {} } }, 'kid');
    await p.addInitScript(s => {
      window.ECHO_IOS = 1;
      localStorage.setItem('echo-island-v1', JSON.stringify(s));
    }, save);
    await WHO.seed(p, 'kid');
    await p.goto(url + (pub ? '?edition=sales&teach=1&cloud=http://127.0.0.1:1' : ''));
    await p.waitForFunction(pub => window.EchoGame && EchoGame.S && (!pub || window.EchoTeach && EchoTeach.E), pub);
    return p;
  }
  const act = (p, a) => p.evaluate(a => {
    const el = document.createElement('button'); el.dataset.act = a; document.body.appendChild(el); el.click(); el.remove();
  }, a);
  const score = async (p, label, cloud, refresh) => {
    if (!refresh) await act(p, 'settings');
    const [top, detail] = await p.evaluate(() => [document.querySelector('.env').innerText,
      document.querySelector('#set-gentle ~ .set:has(+ .set [data-act=setGfx]) small').innerText]);
    check(top.includes(detail) && (cloud ? /优先/.test(detail) && /没听清/.test(detail) && /发.*(联网|云端)|联网.*发送/.test(detail) : /声音不会发出去/.test(detail) && !/云端|联网识别/.test(top)), '4 ' + label + ' ' + top.replace(/\n/g, ' ') + ' / ' + detail);
  };
  try {
    const p = await open(true);
    await score(p, '9–12 岁', false);
    await p.evaluate(() => { delete EchoNative.setPin; });
    const summary = '#set-parent > summary';
    const scroll = () => p.locator('#sheet').evaluate(e => e.scrollTop);
    const click = s => p.locator(s).first().evaluate(e => e.click());
    await act(p, 'settings');
    await p.locator(summary).evaluate(e => e.scrollIntoView({ block: 'center' }));
    const y = await scroll();
    await click(summary);
    const gated = await p.isVisible('.pin');
    check(gated && !await p.isVisible('[data-act=limEdit]'), '3 展开前先验证');
    if (gated) {
      await click('#sheet [data-act=close]');
      check(await p.isVisible(summary) && await scroll() === y && !await p.isVisible('[data-act=limEdit]'), '30 取消展开回原处');
      await click(summary);
      for (const d of '2536') await click('.pin-k[data-k="' + d + '"]');
      await p.waitForSelector('[data-act=limEdit]');
    }
    await p.waitForTimeout(160);
    check(!/PARENT_PIN|重新打包|echo\.properties/.test(await p.innerText('#sheet')), '3 旧壳不提工程配置');
    check(await p.locator('[data-act=unlock]').first().evaluate(e => e.closest('.set').querySelector('label').innerText === '闯关练习'), '28 标题不报选中值');
    check(!await p.locator('[data-act=setBookMix]').count(), '29 公开版不列课本');
    await p.locator('[data-act=limEdit]').evaluate(e => e.scrollIntoView({ block: 'center' }));
    const at = await scroll();
    await p.evaluate(() => { EchoTeach.E.RT.parentUntil = 0; });
    await click('[data-act=limEdit]');
    await p.waitForSelector('.pin');
    await click('#sheet [data-act=close]');
    check(at > 0 && await p.isVisible('[data-act=limEdit]') && at === await scroll(), '30 验证过期后取消仍在冒险时间');
    await act(p, 'close');
    await act(p, 'settings');
    check(!await p.isVisible('[data-act=limEdit]'), '3 关掉设置就重新上锁');
    await act(p, 'close');
    await act(p, 'parentSet');
    check(await p.isVisible('.pin') && !await p.isVisible('[data-act=limEdit]'), '3 从存储提醒直接进家长设置也要验证');
    await act(p, 'close');
    await act(p, 'settings');
    await p.evaluate(() => { __fakeNative.pin = null; });
    await click(summary);
    check(!/打包|PARENT_PIN/.test(await p.innerText('#sheet')) && !await p.isVisible('[data-act=limEdit]'), '3 未设密码的旧壳也不露工程说明');
    await act(p, 'close');
    for (const who of ['small', 'teen', 'adult']) {
      await WHO.set(p, who);
      await score(p, who + ' 未同意', false);
      if (who === 'small') continue;
      check(!/家长设置/.test(await p.innerText(summary)) && !await p.locator('[data-act=limEdit]').count(), '3 ' + who + ' 无家长设置');
      await WHO.agree(p);
      await score(p, who + ' 已同意但没登录', false);
      await p.evaluate(() => EchoAccount.openFor('buy'));
      check(/账号.*会员.*联网|联网.*账号.*会员/.test(await p.innerText('#ac-shut-p')), '27 离线账号入口说清要联网');
      await act(p, 'close');
      await p.evaluate(() => {
        window.origAccount = EchoAccount;
        window.EchoAccount = Object.assign({}, EchoAccount, { signed: () => true, shut: () => '' });
      });
      await score(p, who + ' 已同意登录且服务可用', true);
      await p.evaluate(() => { EchoAccount.shut = () => 'state'; });
      await score(p, who + ' 当地关闭', false);
      await p.evaluate(() => { EchoAccount.shut = () => ''; dispatchEvent(new Event('echo-open')); });
      await score(p, who + ' 还在设置页时收到地区许可', true, true);
      await p.evaluate(() => { window.EchoAccount = origAccount; });
    }
    await p.close();
    const f = await open(false);
    await score(f, '家庭版有联网识别', true);
    await f.evaluate(() => { __fakeNative.key = ''; });
    await score(f, '家庭版未配置联网识别', false);
    await f.locator(summary).evaluate(e => e.click());
    check(await f.isVisible('[data-act=setBookMix]') && await f.isVisible('[data-act=limEdit]'), '29 家庭版仍能展开和选课本');
    await f.locator('[data-act=limEdit]').evaluate(e => e.click());
    for (const d of '2536') await f.locator('.pin-k[data-k="' + d + '"]').evaluate(e => e.click());
    await f.waitForSelector('[data-act=setBack]');
    await f.locator('[data-act=setBack]').evaluate(e => e.click());
    check(await f.isVisible('[data-act=limEdit]'), '30 家庭版验证成功后仍能返回展开的设置');
  } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
