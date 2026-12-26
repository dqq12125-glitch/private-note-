// 只用内存里的商品、账号和交易，控制重查与付款的先后。
'use strict';
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const source = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const check = (ok, note) => { console.log(ok ? '✓' : '✗', note); if (!ok) process.exitCode = 1; };
const tick = () => new Promise(r => setImmediate(r));
const ok = data => ({ type: 'ok', data: JSON.stringify(data) });
const sub = { id: 'month', kind: 'monthly', displayPrice: '$9', trial: true, introEligible: true, introOffer: { paymentMode: 'freeTrial', period: { unit: 'week', value: 1 } } };
const annual = { ...sub, id: 'year', kind: 'yearly', displayPrice: '$60' };
const extra = { id: 'extra', kind: 'pack', displayPrice: '$4', type: 'Consumable' };
const tx = { jws: 'fake', kind: 'purchase', productId: extra.id, type: extra.type, transactionId: '1' };

async function device() {
  const me = { id: 'local', ageGroup: 'adult', iapToken: 'local', plan: 'free', plans: { monthly: { talkMin: 15 } }, features: { talk: true }, packs: [{ productId: extra.id, min: 60 }] };
  const storage = new Map([['echo-cloud-token', 'local'], ['echo-cloud-me', JSON.stringify(me)]]);
  const localStorage = { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) };
  const d = { me, products: [sub, annual, extra], calls: [], messages: [], html: '', status: 200, canPay: true };
  const events = new EventTarget(), modal = { hidden: true }, dict = {};
  const t = (k, p = {}) => String(dict[k] || k).replace(/\{(\w+)\}/g, (a, x) => p[x] ?? a);
  const w = {
    location: { search: '?teach=1' }, __ECHO_BOOT: { cloudUrl: 'http://127.0.0.1' }, URLSearchParams, localStorage, Event, CustomEvent, AbortController, navigator: { onLine: true },
    addEventListener: events.addEventListener.bind(events), dispatchEvent: events.dispatchEvent.bind(events), setTimeout() {}, clearTimeout, clearInterval,
    document: { addEventListener() {}, querySelector: k => k === '#modal' ? modal : d.html.includes('id="' + k.slice(1) + '"') ? {} : null },
    EchoI18n: { add: o => Object.assign(dict, o.zh), t, h: t, server: () => 'zh', locale: () => 'zh-CN' },
    EchoWhoUI: { init() {}, isOpen: () => false }, EchoTeach: { held: () => false, on: true },
    EchoNative: { iapBuy() {}, iapProducts() {}, storefront() {} },
    EchoTalk: { nativeCall: async m => {
      d.calls.push(m);
      if (m === 'storefront') return d.sfFail ? { type: 'fail' } : ok({ code: d.sf || 'AUS' });
      if (m === 'iapProducts') return d.store ? d.store() : ok({ products: d.products, canPay: d.canPay });
      if (m === 'iapBuy') return d.payment ? d.payment() : ok({ status: 'cancelled' });
      if (m === 'iapRestore') return ok(d.restore);
      return ok({});
    } },
    fetch: async url => {
      const route = new URL(url).pathname.slice(3);
      d.calls.push(route);
      let status = 200, json = me;
      if (route === '/health') { status = d.health || 200; json = { here: { adult: 'self', shut: { teen: [], adult: d.closed ? ['talk'] : [] } } }; }
      if (route === '/iap/apple') { status = d.status; json = d.verify ? d.verify() : { reason: status === 409 ? 'iap_owned' : 'unavailable' }; }
      if (route === '/me' && d.hold) await d.hold;
      return { status, ok: status === 200, text: async () => JSON.stringify(json) };
    }
  };
  w.window = w; vm.createContext(w);
  vm.runInContext(source('who.js'), w); w.EchoWho.set('adult');
  vm.runInContext(source('account.js'), w);
  const a = d.a = w.EchoAccount;
  d.act = a.init({ openModal: s => { d.html = s; modal.hidden = false; }, closeModal: () => { d.html = ''; modal.hidden = true; }, toast: m => d.messages.push(m) });
  d.buy = () => d.act.ac_buy({ dataset: { k: 'monthly' } });
  d.pack = () => d.act.ac_pack({ dataset: { id: extra.id } });
  d.event = () => events.dispatchEvent(new CustomEvent('echo-iap', { detail: tx }));
  d.open = async () => { a.memberSheet(); await tick(); };
  await a.askPub();
  return d;
}

(async () => {
  {
    const d = await device(); await d.open();
    const before = /免费试用 7 天/.test(d.html);
    d.payment = () => ok({ status: 'purchased', productId: sub.id, transactionId: '2', jws: 'fake' });
    d.verify = () => {
      d.me.plan = 'monthly'; d.me.subscription = { productId: sub.id, state: 'active' };
      d.products = [sub, annual].map(p => ({ ...p, trial: false, introEligible: false }));
      return { me: d.me };
    };
    d.buy(); await tick();
    d.a.accountSheet(true); d.act.ac_member(); await tick();
    check(before && d.a.me().plan === 'monthly' && d.html.includes('$60') && !d.html.includes('免费试用'), '04 买月付后再开，年付不再许诺试用');
  }
  for (const [label, change, pack] of [
    ['商店地区查询失败', d => d.sfFail = true], ['地区关闭', d => d.closed = true], ['地区核对失败', d => d.health = 503], ['禁止付款', d => d.canPay = false], ['商店地区变化', d => d.sf = 'GBR'],
    ['商品下架', d => d.products = [annual]], ['价格改变', d => d.products = [{ ...sub, displayPrice: '$10' }]],
    ['失去试用', d => d.products = [{ ...sub, trial: false, introEligible: false }]],
    ['每日分钟减少', d => d.me.plans.monthly.talkMin = 10], ['分钟减少', d => d.me.packs[0].min = 30, true], ['加时包下架', d => d.me.packs = [], true],
    ['加时包在商店下架', d => d.products = [sub], true], ['商品重查失败', d => d.store = () => ({ type: 'fail' })]
  ]) {
    const d = await device(); await d.open(); change(d);
    pack ? d.pack() : d.buy(); await tick();
    check(!d.calls.includes('iapBuy'), '05 付款前停止 ' + label);
  }
  {
    const d = await device(); d.sfFail = true; await d.open();
    check(!d.html.includes('$9') && d.html.includes('ac_prices'), '05 打开时查地区失败，不能显示旧报价');
  }
  {
    const d = await device(); await d.open(); let resume;
    d.hold = new Promise(r => resume = r);
    d.buy(); await tick(); d.closed = true; await d.a.askPub(true);
    resume(); await tick();
    check(!d.calls.includes('iapBuy'), '05 等待账号时地区关闭，付款停止');
  }
  {
    const d = await device(); await d.open(); let resume;
    d.payment = () => new Promise(r => resume = r);
    d.buy(); d.buy(); await tick(); await d.open(); d.buy(); d.pack(); await tick();
    check(d.calls.filter(m => m === 'iapBuy').length === 1, '05 付款中重开、重按，不重复付');
    if (resume) resume(ok({ status: 'cancelled' })); await tick();
  }
  {
    const d = await device();
    for (const [name, reply, status, expected] of [
      ['断网', { synced: false, syncError: 'network', entitlements: [] }, 200, /网络|连不上/],
      ['取消', { synced: false, cancelled: true, entitlements: [tx] }, 200, /取消/],
      ['服务器忙', { synced: true, entitlements: [tx] }, 503, /忙/],
      ['账号不符', { synced: true, entitlements: [tx] }, 409, /登录/],
      ['没有可恢复会员', { synced: true, entitlements: [] }, 200, /没找到/]
    ]) {
      d.restore = reply; d.status = status; d.messages.length = 0;
      await d.act.ac_restore();
      check(expected.test(d.messages.join()), '06 恢复购买 ' + name + ' ' + d.messages.join());
    }
    check(/o\["syncCode"\] = Store\.code\(error\)/.test(source('ios/App/Sources/Store.swift')), '06 原生返回可判断的同步错误码');
    for (const lang of ['es', 'id', 'ja', 'pt', 'zh-Hant']) {
      const pay = require('../tools/i18n/lib.js').load(lang, false).t;
      const keys = ['network', 'cancel', 'busy', 'owner', 'none'].map(k => pay['ac.rs.' + k]);
      check(keys.every(Boolean) && new Set(keys).size === 5, '06 五种结果有不同译文 ' + lang);
    }
  }
  for (const reopen of [true, false]) {
    const d = await device();
    d.store = () => ({ type: 'fail', data: '{"error":"network"}' });
    await d.open(); const failed = d.html.includes('暂时读不到');
    d.store = null;
    if (reopen) await d.open();
    else if (d.html.includes('data-act="ac_prices"')) { d.act.ac_prices(); await tick(); }
    check(failed && d.html.includes('$9'), '07 暂时无价格，' + (reopen ? '重新打开' : '点重试') + '后恢复');
  }
  {
    const d = await device();
    d.verify = () => ({ me: d.me, pack: { state: 'revoked', added: false } });
    d.event(); await tick();
    check(/退款/.test(d.messages.join()) && !/到账|多了/.test(d.messages.join()), '12 迟到的购买已退款，按服务器回执提示');
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
