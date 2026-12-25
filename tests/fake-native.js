// 假的安卓原生桥 EchoNative：方法名、参数个数、返回值都和 android/app/src/main/java/com/echoisland/app/MainActivity.java
// 的 Native 一一对应（tests/native.test.js 会核对），行为照着原生写（家长密码错 5 次锁 10 分钟、备份留 7 份……）。
// 浏览器测试里模拟 APK：
//   const FN = require('./fake-native');
//   await page.addInitScript(FN.install, { mic: 'blocked', net: 'quota' });   // 在 page.goto 之前
// 页面里 window.__fakeNative 是它的状态和开关，测试可以随时改：
//   key（'' = 没密钥）、pin（null = 打包时没设家长密码）、mic（granted / denied / blocked）、
//   net（AI 连接的结果：'offline' 没网 / 'badkey' 密钥失效 401 / 'quota' 额度用完 / 'ok' 交给 onWsOpen / onPost）、
//   onWsOpen(id, url, cb) / onPost(id, url, body, cb)：自己接管连接（cb(id, 类型, 数据) 回给网页）、
//   micAfterSettings（openAppSettings() 回来以后麦克风变成什么）、picked（backupPick() 选到的 {ok, name, text}）、
//   now()（时钟，测锁定时间时可以换掉）；记录：backups、shared（分享过的）、settingsOpened、calls（调用过的方法名）。
//   install 时传 oldShell: true = 2026-12-25 以前装的老壳：没有 backupWriteFor / backupListAll，也认不得名字里带语言的备份。
//   销售版：edition（'family' 默认 / 'sales'）、storage（{free, total, ram} 字节，设备检查用）、diagExtra（并进 diag() 的字段，比如 {sdk: 25}）；
//   销售版装好时没有家长密码：install 时传 pin: null，向导里 setPin 设好。setPin 和原生一样：还没有密码直接设，有了要 2 分钟内刚输对过。
//   iPhone 版：platform: 'ios' 时 diag() 照 ios/App/Sources/Bridge.swift 的 diagJson() 回——没有 sdk / android，有 platform 'ios'、
//   ios（系统版本，默认 '26.1'）、model（hw.machine，默认 'iPhone17,3'）、webview 'WebKit'、micLastDeny {}；剩余空间照旧用 storage。
//   这三个也能在页面里改（window.__fakeNative.ios = '17.5'），下一次 diag() 就是新的。
//   iPhone 版的 diag() 还有 thermal（手机烫不烫：nominal / fair / serious / critical，默认 nominal）和 lowPower（低电量模式，默认 false），
//   install 时传 thermal / lowPower；页面里 window.__fakeNative.power('serious', false) 改掉并发事件 echo-power（和 Bridge.swift 的 notifyPower 一样）。
//   iPhone 才有的异步方法（订阅、通过 Apple 登录、口语题的本机识别 speechState / speechStart / speechStop + 事件 echo-speech）见下面 platform 'ios' 那一段；
//   本机识别默认「这台手机没有」（和云上的模拟器一样），要用就传 speech: { state: {onDevice: true, …}, start: 'ok', script: [...] }。
//   年龄和地方（ageRange / confirmOwner / storefront / appTransaction）：传 age、owner、storefront、appTx，说明在下面那一段；
//   模块另外给三样：AGE_CASES（苹果会回的每一种情况 → ageRange() 该回什么）、AGE_GRID（苹果三种 × 自己选三种，九格该算多大）、youngest()。
//   注意：网页只在 window.ECHO_IOS（真 App 里 echo-native.js 设的）时才用本机识别，测试要自己设。
function installFakeEchoNative(opts) {
  opts = opts || {};
  const W = typeof window !== 'undefined' ? window : globalThis;
  const TRIES = 5, LOCK_MS = 10 * 60 * 1000, KEEP = 7;
  const S = W.__fakeNative = {
    key: opts.key === undefined ? 'sk-fake' : opts.key,
    pin: opts.pin === undefined ? '1234' : opts.pin,
    mic: opts.mic || 'granted',
    net: opts.net || 'offline',
    micAfterSettings: opts.micAfterSettings || null,
    picked: opts.picked || null,
    version: opts.version || { code: 321, name: '20261007-fake000' },
    recovered: !!opts.recovered,
    edition: opts.edition === 'sales' ? 'sales' : 'family',
    // 检查新版本的默认地址：家庭版打包时写进去，销售版没有；销售版开放的课本册（空 = 七上、七下）
    books: opts.books || '',
    verUrl: opts.verUrl !== undefined ? opts.verUrl : opts.edition === 'sales' ? '' : 'https://dqq12125-glitch.github.io/private-note-/version.json',
    storage: opts.storage || { free: 8e9, total: 128e9, ram: 12e9 },
    diagExtra: opts.diagExtra || null,
    platform: opts.platform === 'ios' ? 'ios' : 'android',
    ios: opts.ios || (opts.age ? '26.5' : '26.1'),   // 要试年龄范围又没说系统版本：给每一项都有的 26.5
    model: opts.model !== undefined ? opts.model : 'iPhone17,3',
    thermal: opts.thermal || 'nominal', lowPower: !!opts.lowPower,
    okAt: 0,              // 最近一次输对密码的时间（setPin 改密码要 2 分钟内输对过）
    orient: 'portrait',
    fails: 0, lockUntil: 0, lockouts: 0, lastLock: 0,
    backups: {},          // 名字 → { text, time }
    shared: [], settingsOpened: 0, calls: [],
    onWsOpen: null, onPost: null,
    now: () => Date.now(),
  };
  const cb = (id, type, data) => setTimeout(() => { if (W.__echoNative) W.__echoNative(id, type, data); }, 0);
  const emit = (name, detail) => { try { W.dispatchEvent(new W.CustomEvent(name, { detail })); } catch (e) { /* 没有 DOM 时忽略 */ } };
  // 手机变烫 / 低电量模式开关（只有 iPhone 版发事件）：变了才发，detail 和 diag() 里的两项一样
  S.power = (thermal, lowPower) => {
    const t = thermal || S.thermal, l = lowPower == null ? S.lowPower : !!lowPower, changed = t !== S.thermal || l !== S.lowPower;
    S.thermal = t; S.lowPower = l;
    if (changed && S.platform === 'ios') emit('echo-power', { thermal: t, lowPower: l });
  };
  const day = () => { const d = new Date(S.now()); return '' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
  // 文件名：英语 echo-save-日期.json，别的语言 echo-save-es-日期.json（和 BackupNames 一样）
  const NAME = opts.oldShell ? /^echo-save-()(\d{8})(?: \((\d{1,4})\))?\.json$/ : /^echo-save-(?:([a-z]{2,3})-)?(\d{8})(?: \((\d{1,4})\))?\.json$/;
  const bakLang = n => n.match(NAME)[1] || 'en';
  const sorted = l => Object.keys(S.backups).filter(n => NAME.test(n) && (!l || bakLang(n) === l))
    .sort((a, b) => b.match(NAME)[2].localeCompare(a.match(NAME)[2]) || S.backups[b].time - S.backups[a].time);
  const bakWrite = (l, json) => {
    if (!/^[a-z]{2,3}$/.test(l || '') || json == null || !String(json).trim().startsWith('{')) return false;
    const name = 'echo-save-' + (l === 'en' ? '' : l + '-') + day() + '.json';
    S.backups[name] = { text: String(json), time: S.now() };
    sorted(l).filter(n => n !== name).slice(KEEP - 1).forEach(n => delete S.backups[n]);
    return true;
  };
  const bakJson = l => JSON.stringify(sorted(l).map(n => {
    const d = n.match(NAME)[2];
    return Object.assign({ name: n, date: d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8), size: new TextEncoder().encode(S.backups[n].text).length, time: S.backups[n].time }, opts.oldShell ? {} : { lang: bakLang(n) });
  }));
  const waitMs = () => Math.max(0, Math.min(LOCK_MS, S.lockUntil - S.now()));
  // 销售版才能在手机上设密码：还没有就能设，有了要 2 分钟内刚输对过
  const canSet = () => S.edition === 'sales' && (!S.pin || (S.okAt > 0 && S.now() - S.okAt <= 2 * 60 * 1000));
  // 连接失败的样子和原生一样：WebSocket 回 'error' + 'HTTP 401 …'，HTTPS 回 'fail' + 阿里云的错误 JSON
  const failWs = id => cb(id, 'error', !S.key ? 'HTTP 401 no key' : S.net === 'badkey' ? 'HTTP 401 Unauthorized'
    : S.net === 'quota' ? 'HTTP 429 Too Many Requests' : 'Unable to resolve host "dashscope.aliyuncs.com"');
  const failPost = id => cb(id, 'fail', !S.key ? '{"code":"InvalidApiKey","message":"no key","status":401}'
    : S.net === 'badkey' ? '{"code":"InvalidApiKey","message":"Invalid API-key provided."}'
    : S.net === 'quota' ? '{"code":"Arrearage","message":"Access denied, please make sure your account is in good standing."}'
    : 'Unable to resolve host "dashscope.aliyuncs.com"');
  const log = n => S.calls.push(n);

  W.EchoNative = {
    hasKey() { log('hasKey'); return !!S.key; },
    setKey(k) { log('setKey'); S.key = (k || '').trim(); },
    setOrientation(m) { log('setOrientation'); S.orient = m === 'landscape' || m === 'auto' ? m : 'portrait'; },
    wsOpen(id, url) {
      log('wsOpen');
      if (!/^wss:\/\/dashscope\.aliyuncs\.com\//.test(url || '')) return cb(id, 'error', 'bad url');
      if (S.key && S.net === 'ok' && S.onWsOpen) return S.onWsOpen(id, url, cb);
      failWs(id);
    },
    wsSend(id, text) { log('wsSend'); if (S.onWsSend) S.onWsSend(id, text, cb); },
    wsClose(id) { log('wsClose'); if (S.onWsClose) S.onWsClose(id, cb); },
    post(id, url, body) {
      log('post');
      if (!/^https:\/\/dashscope\.aliyuncs\.com\//.test(url || '')) return cb(id, 'fail', 'bad url');
      if (S.key && S.net === 'ok' && S.onPost) return S.onPost(id, url, body, cb);
      failPost(id);
    },
    version() { log('version'); return JSON.stringify(S.version); },
    diag() {
      log('diag');
      return JSON.stringify(Object.assign(S.platform === 'ios'
        ? { renderGone: 0, lastGone: 0, lastCrash: false, platform: 'ios', ios: S.ios, model: S.model, webview: 'WebKit', debug: true, micLastDeny: {}, thermal: S.thermal, lowPower: S.lowPower }
        : { renderGone: 0, lastGone: 0, lastCrash: false, sdk: 35, android: '15', webview: 'fake', debug: true }, S.diagExtra || {}));
    },
    takeRecovered() { log('takeRecovered'); const r = S.recovered; S.recovered = false; return r; },
    hasPin() { log('hasPin'); return !!S.pin; },
    checkPin(p) {
      log('checkPin');
      p = p == null ? '' : String(p).trim();
      if (!S.pin || !p || waitMs() > 0) return false;
      if (p === String(S.pin)) { S.fails = 0; S.okAt = S.now(); return true; }
      if (++S.fails >= TRIES) { S.fails = 0; S.lockUntil = S.now() + LOCK_MS; S.lockouts++; S.lastLock = S.now(); }
      return false;
    },
    pinStatus() {
      log('pinStatus');
      const w = waitMs();
      return JSON.stringify({ has: !!S.pin, locked: w > 0, waitSec: Math.ceil(w / 1000), triesLeft: w > 0 ? 0 : TRIES - S.fails, lockouts: S.lockouts, lastLock: S.lastLock, canSet: canSet() });
    },
    setPin(p) {
      log('setPin');
      p = p == null ? '' : String(p).trim();
      if (!/^[0-9]{4}$/.test(p) || !canSet()) return false;
      S.pin = p; S.fails = 0; S.lockUntil = 0; S.okAt = 0;
      return true;
    },
    edition() { log('edition'); return S.edition; },
    verUrl() { log('verUrl'); return S.verUrl; },
    books() { log('books'); return S.books; },
    storage() { log('storage'); return JSON.stringify(S.storage || {}); },
    micPermission() { log('micPermission'); return S.mic; },
    openAppSettings() {
      log('openAppSettings');
      S.settingsOpened++;
      if (S.micAfterSettings && S.micAfterSettings !== S.mic) { S.mic = S.micAfterSettings; setTimeout(() => emit('echo-mic', S.mic), 0); }
      return true;
    },
    // 前两个只管英语的，后两个哪门都行
    backupWrite(json) { log('backupWrite'); return bakWrite('en', json); },
    backupList() { log('backupList'); return bakJson('en'); },
    backupWriteFor(lang, json) { log('backupWriteFor'); return bakWrite(lang, json); },
    backupListAll() { log('backupListAll'); return bakJson(); },
    backupRead(name) { log('backupRead'); return NAME.test(name || '') && S.backups[name] ? S.backups[name].text : ''; },
    backupPick() { log('backupPick'); setTimeout(() => emit('echo-backup-picked', S.picked || { ok: false, name: '', error: 'cancel' }), 0); return true; },
    shareText(title, text) { log('shareText'); if (!text) return false; S.shared.push({ title, text, file: text.length > 8000 }); return true; },
    shareFile(title, name, text) {
      log('shareFile');
      if (text == null || !/^[A-Za-z0-9_-][A-Za-z0-9._-]{0,79}$/.test(name || '') || !/\.(json|txt)$/.test(name)) return false;
      S.shared.push({ title, name, text, file: true });
      return true;
    },
  };
  if (opts.oldShell) { delete W.EchoNative.backupWriteFor; delete W.EchoNative.backupListAll; }
  // ---------- iPhone 才有的（platform: 'ios'）：订阅（Store.swift）和通过 Apple 登录（AppleSignIn.swift），照 ios/README.md「订阅和登录」的表 ----------
  // 都是异步的：第一个参数是编号，结果 window.__echoNative(编号, 'ok' / 'fail', JSON 文字)。安卓的假桥里没有它们（tests/native.test.js 按安卓核对）。
  // 开关（S.iap / S.apple，页面里随时能改）：
  //   iap.products 两个订阅 + 两个 AI 加时包（kind pack、type Consumable，2026-12-21）（displayPrice、period……）、iap.canPay、iap.buy（'purchased' 默认 / 'cancelled' / 'pending' / 'fail:<代号>'）、
  //   iap.bundle、iap.env（交易里的 bundleId / environment）；记录：iap.unfinished（还没 finish 的交易）、iap.finished（finish 过的编号 + 时间）、
  //   iap.entitlements（现在有效的，iapCurrent / iapRestore 回它）、iap.log（每次调用：方法名 + 时间）。
  //   交易的 JWS：页面里有 window.__mintJws(payload) 就用它签（测试用 Playwright 的 exposeFunction 接到自己造的 App Store 证书链），没有就是假的字符串。
  //   S.newTx(商品编号, {kind, revoked, expires, original}) 造一笔交易；S.fireIap(交易) 当成 Transaction.updates 来的（发 echo-iap 事件，也进 unfinished）。
  //   apple.on（diag().appleSignIn）、apple.result（'ok' / 'cancelled' / 'fail'）、apple.user、apple.state（appleCredentialState 回的）；
  //   身份令牌：页面里有 window.__appleToken(nonce 原文) 就用它造，没有就是假的。
  if (S.platform === 'ios') {
    const P = (opts.iap && opts.iap.prefix) || 'com.echoisland.app.premium.', PK = P.replace(/premium\.$/, '');
    const free7 = { paymentMode: 'freeTrial', period: { unit: 'week', value: 1 }, periodCount: 1, displayPrice: '$0.00' };
    S.iap = Object.assign({
      products: [
        { id: P + 'monthly', kind: 'monthly', type: 'Auto-Renewable Subscription', title: 'Premium Monthly', description: 'More AI time every day', displayPrice: '$8.99', price: '8.99', currency: 'USD', groupId: 'g1', period: { unit: 'month', value: 1 }, introOffer: free7, introEligible: true, trial: true },
        { id: P + 'yearly', kind: 'yearly', type: 'Auto-Renewable Subscription', title: 'Premium Yearly', description: 'Best value', displayPrice: '$59.99', price: '59.99', currency: 'USD', groupId: 'g1', period: { unit: 'year', value: 1 }, introOffer: free7, introEligible: true, trial: true },
        { id: PK + 'time60', kind: 'pack', type: 'Consumable', title: 'AI Time 60 min', description: '60 more minutes of AI chat', displayPrice: '$4.99', price: '4.99', currency: 'USD', period: null, introOffer: null, introEligible: false, trial: false },
        { id: PK + 'time200', kind: 'pack', type: 'Consumable', title: 'AI Time 200 min', description: '200 more minutes of AI chat', displayPrice: '$12.99', price: '12.99', currency: 'USD', period: null, introOffer: null, introEligible: false, trial: false },
      ],
      canPay: true, buy: 'purchased', bundle: 'com.echoisland.app', env: 'Sandbox',
      unfinished: [], finished: [], entitlements: [], log: [],
    }, opts.iap || {});
    S.apple = Object.assign({ on: true, result: 'ok', user: '001234.fakeappleuser.0001', state: 'authorized' }, opts.apple || {});
    const ok = (id, o) => cb(id, 'ok', JSON.stringify(o)), fail = (id, e, m) => cb(id, 'fail', JSON.stringify({ error: e, message: m || e }));
    const ilog = m => { log(m); S.iap.log.push({ m, at: Date.now() }); };
    let seq = 0;
    // 加时包（消耗型）：交易里 type 是 Consumable、没有到期时间、originalTransactionId 就是自己
    S.isPack = productId => S.iap.products.some(p => p.id === productId && p.kind === 'pack');
    S.newTx = async (productId, o) => {
      o = o || {};
      const now = S.now(), DAY = 86400000, tid = o.id || String(2000000000000000 + Date.now() % 1e9 * 10 + (++seq)), pack = S.isPack(productId);
      const pay = {
        transactionId: tid, originalTransactionId: pack ? tid : o.original || tid, bundleId: S.iap.bundle, productId, purchaseDate: now, originalPurchaseDate: now,
        type: pack ? 'Consumable' : 'Auto-Renewable Subscription', inAppOwnershipType: 'PURCHASED', signedDate: now,
        environment: S.iap.env, appAccountToken: o.token || (S.iap.lastToken || undefined), transactionReason: o.kind === 'renewal' ? 'RENEWAL' : 'PURCHASE', storefront: 'AUS',
      };
      if (!pack) pay.expiresDate = o.expires || now + (/yearly/.test(productId) ? 365 : 30) * DAY;
      if (o.revoked) { pay.revocationDate = now; pay.revocationReason = 0; }
      const jws = typeof W.__mintJws === 'function' ? await W.__mintJws(pay) : 'fake.' + btoa(JSON.stringify(pay)).replace(/=+$/, '') + '.sig';
      return { jws, verified: true, transactionId: tid, originalId: pay.originalTransactionId, productId, type: pay.type, purchaseDate: now, expires: pay.expiresDate || null, revoked: o.revoked ? now : null,
        upgraded: false, appAccountToken: pay.appAccountToken || null, environment: S.iap.env, ownership: 'PURCHASED', kind: o.kind || 'purchase' };
    };
    S.fireIap = tx => { S.iap.unfinished.push(tx); emit('echo-iap', tx); };
    // 原生下一次补查退款（Store.swift 的 sweep）：还没 iapFinish 的那几笔退款再发一遍
    S.sweepIap = () => S.iap.unfinished.filter(x => x.kind === 'revoked').forEach(x => emit('echo-iap', x));
    Object.assign(W.EchoNative, {
      iapProducts(id, ids) { ilog('iapProducts'); ok(id, { products: S.iap.products, missing: [], canPay: S.iap.canPay }); },
      iapBuy(id, productId, token) {
        ilog('iapBuy');
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(token || ''))) return fail(id, 'bad-token');
        const b = S.iap.buy;
        if (b === 'cancelled' || b === 'pending') return ok(id, { status: b });
        if (/^fail:/.test(b)) return fail(id, b.slice(5));
        S.iap.lastToken = String(token).toLowerCase();
        S.newTx(productId, { token: S.iap.lastToken }).then(tx => {
          S.iap.unfinished.push(tx);
          if (!S.isPack(productId)) S.iap.entitlements = S.iap.entitlements.filter(x => x.productId !== productId).concat([tx]);   // 消耗型的不算「现在有效的」
          const o = Object.assign({}, tx, { status: 'purchased' }); delete o.kind;
          ok(id, o);
        });
      },
      iapRestore(id) { ilog('iapRestore'); ok(id, { synced: true, entitlements: S.iap.entitlements.filter(x => !x.revoked) }); },
      iapCurrent(id) { ilog('iapCurrent'); ok(id, { entitlements: S.iap.entitlements.filter(x => !x.revoked) }); },
      iapPending(id) { ilog('iapPending'); ok(id, { transactions: S.iap.unfinished.map(x => Object.assign({ kind: 'purchase' }, x)) }); },
      iapFinish(id, transactionId) {
        ilog('iapFinish');
        const i = S.iap.unfinished.findIndex(x => x.transactionId === String(transactionId));
        if (i < 0) return ok(id, { finished: false, transactionId, reason: 'not-unfinished' });
        S.iap.unfinished.splice(i, 1); S.iap.finished.push({ id: String(transactionId), at: Date.now() });
        ok(id, { finished: true, transactionId });
      },
      iapManage(id) { ilog('iapManage'); setTimeout(() => ok(id, { shown: true }), 20); },
      appleSignIn(id, nonce) {
        log('appleSignIn');
        if (!S.apple.on) return fail(id, 'unavailable', 'Sign in with Apple is not available in this build');
        if (!/^[\x21-\x7e]{16,256}$/.test(String(nonce || ''))) return fail(id, 'bad-nonce');
        if (S.apple.result === 'cancelled') return ok(id, { cancelled: true });
        if (S.apple.result === 'fail') return fail(id, 'failed');
        Promise.resolve(typeof W.__appleToken === 'function' ? W.__appleToken(String(nonce)) : 'fake.apple.token')
          .then(tok => ok(id, { identityToken: tok, authorizationCode: 'c' + Date.now().toString(36), user: S.apple.user, realUserStatus: 2 }));
      },
      appleCredentialState(id, user) { log('appleCredentialState'); if (!S.apple.on) return fail(id, 'unavailable'); ok(id, { state: S.apple.state }); },
    });
    // ---------- 年龄和地方（ios/App/Sources/AgeRange.swift、Owner.swift、Store.swift），照 ios/README.md「苹果的年龄范围」 ----------
    // 都只回结果。开关（页面里随时能改 window.__fakeNative.age.cls = 'teen'；下一次调用就是新的）：
    //   age.cls      苹果那边是什么：'child' / 'teen' / 'adult' / 'none'（默认：没确认）
    //   age.checked  苹果核对过没有（系统 26.5 起才分得出，以前的一律 false）
    //   age.required 系统说这个人要不要按地区规定来（26.2 起才有，以前的一律 false）
    //   age.declined 他不肯分享：回 none，是 'ok' 不是 'fail'
    //   age.on       这个包带没带权限（false = 打包时没开 ECHO_AGE_RANGE：什么都是没确认）；系统版本看 ios（'18.6' = 老系统，也什么都是没确认）
    //   age.ms       面板开着多久才回（毫秒）；记录：age.sheets 苹果的面板弹过几次（'look' 不弹）、age.log 每次调用 {how, at}
    //   owner.ok     验过了没有（false = 取消 / 没认出来 / 手机没设开机密码）；记录：owner.asked 弹过几次
    //   storefront   App Store 的国家，默认 'AUS'；'' = 没登录 App Store
    //   appTx.id     这个 Apple 账户 + 这个 App 的编号；appTx.fail = 'network' 之类：拿不到（回 fail）
    //   rescind()    家长在苹果那边撤回同意：回苹果发给服务器的那条通知里的内容（RESCIND_CONSENT，编号和 appTransaction() 的 jws 里一样）。
    //                手机上的方法什么都不会变（苹果直接不让 App 打开），要看的是服务器认不认得出、登录着的账号停没停
    S.age = Object.assign({ on: true, cls: 'none', checked: false, required: false, declined: false, ms: 0, sheets: 0, log: [] }, opts.age || {});
    S.owner = Object.assign({ ok: true, ms: 0, asked: 0 }, opts.owner || {});
    S.storefront = opts.storefront === undefined ? 'AUS' : opts.storefront;
    S.appTx = Object.assign({ id: '704000000000000001', fail: '', rescinded: false }, opts.appTx || {});
    const iosAt = (a, b) => { const v = String(S.ios).split('.').map(Number); return v[0] > a || (v[0] === a && (v[1] || 0) >= b); };
    const mint = async pay => (typeof W.__mintJws === 'function' ? W.__mintJws(pay) : 'fake.' + btoa(JSON.stringify(pay)).replace(/=+$/, '') + '.sig');
    const appJws = () => mint({ appTransactionId: S.appTx.id, bundleId: S.iap.bundle, receiptType: S.iap.env, applicationVersion: String(S.version.code), originalApplicationVersion: '1', originalPlatform: 'iOS', originalPurchaseDate: 1790000000000, receiptCreationDate: S.now() });
    S.rescind = async () => {
      S.appTx.rescinded = true;
      return { notificationType: 'RESCIND_CONSENT', notificationUUID: '00000000-0000-4000-8000-0000' + String(S.now()).slice(-8), version: '2.0', signedDate: S.now(),
        appData: { bundleId: S.iap.bundle, environment: S.iap.env, signedAppTransactionInfo: await appJws() } };
    };
    let sheet = null;   // 面板开着时再来问：等同一个回答，不弹第二个
    Object.assign(W.EchoNative, {
      ageRange(id, how) {
        log('ageRange');
        const look = how === 'look', on = S.age.on && iosAt(26, 0);
        S.age.log.push({ how: look ? 'look' : 'ask', at: Date.now() });
        const out = { cls: 'none', checked: false, required: !!(on && iosAt(26, 2) && S.age.required) };
        if (!on || look) return ok(id, out);
        if (!sheet) {
          S.age.sheets++;
          sheet = new Promise(r => setTimeout(() => { sheet = null; r(S.age.declined ? 'none' : S.age.cls); }, S.age.ms));
        }
        sheet.then(cls => { out.cls = cls; out.checked = !!(cls !== 'none' && S.age.checked && iosAt(26, 5)); ok(id, out); });
      },
      confirmOwner(id) { log('confirmOwner'); S.owner.asked++; setTimeout(() => ok(id, { ok: !!S.owner.ok }), S.owner.ms); },
      storefront(id) { log('storefront'); ok(id, { code: S.storefront || '' }); },
      appTransaction(id) { log('appTransaction'); if (S.appTx.fail) return fail(id, S.appTx.fail); appJws().then(jws => ok(id, { jws })); },
    });
    const d0 = W.EchoNative.diag;
    W.EchoNative.diag = function () { const o = JSON.parse(d0()); o.appleSignIn = !!S.apple.on; o.ageRange = !!(S.age.on && iosAt(26, 0)); o.iapProducts = S.iap.products.filter(p => p.kind !== 'pack').map(p => p.id); o.iapPacks = S.iap.products.filter(p => p.kind === 'pack').map(p => p.id); return JSON.stringify(o); };

    // ---------- 口语题的本机识别（ios/App/Sources/LocalSpeech.swift），照 ios/README.md「口语题的本机识别」 ----------
    // 麦克风归网页：网页录到的声音用 speechFeed(编号, base64 的 16 位 PCM) 一段段送来，原生不回话。
    // 开关 S.speech（页面里随时能改）：
    //   state：speechState 回的 {auth, mic, onDevice, available, preparing?, locale, engine}（preparing：模型正在下）。默认和云上的模拟器一样：没有本机识别（onDevice:false）
    //   start：'ok' / 'fail:<代号>'（unavailable / denied / restricted / busy / background …）；默认 'fail:unavailable'
    //   startMs：回 ok 之前等几毫秒（模拟建识别任务要的时间）
    //   script：开始以后按时间发的事件 [[毫秒, 'partial' | 'final' | 'voice' | 'error' | 'end', 文字 / on / 代号, alts 几种听法（partial / final，可以不写）]]
    //   scripts：[script, script…]：第一次用第一份、第二次用第二份，用完了再照 script（试「出错以后自动再来一次」）
    //   fin：true = 认「没有声音了」（空的一段 speechFeed）：过 finMs 发 final（finText / finAlts；没给 finText 就用最后一次的字）。默认不认（老的壳子），空的一段记在 marks 里
    //   记录：log（每次调用：方法名、选项、时间）、sessions（开过几次）、active（正在听的编号）、
    //         feeds（每段声音：{sid, at 收到的时间, bytes 解出来几个字节, okAt 那一次回 ok 的时间（还没回是 0）, s0 第一个样本}）、
    //         early（回 ok 以前、或者编号不对 / 已经停了还送来的段数：原生一律不管）、okAt（编号 → 回 ok 的时间）
    S.speech = Object.assign({
      state: { auth: 'notDetermined', mic: S.mic === 'granted' ? 'granted' : S.mic === 'blocked' ? 'blocked' : 'denied', onDevice: false, available: false, locale: 'en-US', engine: 'SFSpeechRecognizer' },
      start: 'fail:unavailable', startMs: 30, script: [], log: [], sessions: 0, active: 0, feeds: [], early: 0, okAt: {}, fin: false, finMs: 200, finText: null, finAlts: null, marks: [], last: '',
    }, opts.speech || {});
    let spT = [];
    const spFed = {};
    const spEmit = d => emit('echo-speech', d);
    const spEnd = (sid, reason) => { spT.forEach(clearTimeout); spT = []; if (sid && S.speech.active === sid) { S.speech.active = 0; spEmit({ sid, kind: 'end', reason, t: 0, fed: spFed[sid] || 0 }); return true; } return false; };
    Object.assign(W.EchoNative, {
      speechState(id) { log('speechState'); S.speech.log.push({ m: 'speechState', at: Date.now() }); ok(id, Object.assign({ listening: !!S.speech.active }, S.speech.state)); },
      speechStart(id, o) {
        log('speechStart');
        let op = {}; try { op = JSON.parse(o || '{}'); } catch (e) { op = {}; }
        S.speech.log.push({ m: 'speechStart', id, opts: op, at: Date.now() });
        const st = String(S.speech.start || 'ok');
        if (/^fail:/.test(st)) return fail(id, st.slice(5), 'fake ' + st.slice(5));
        if (S.speech.active) spEnd(S.speech.active, 'replaced');
        setTimeout(() => {
          S.speech.active = id; S.speech.sessions++; S.speech.okAt[id] = Date.now(); S.speech.last = '';
          ok(id, { listening: true, sid: id, ms: S.speech.startMs, locale: op.locale || 'en-US', short: !!op.short, rate: op.rate || 16000, engine: S.speech.engine || 'SFSpeechRecognizer', pre: !!S.speech.pre, fin: !!S.speech.fin });   // engine / pre：装成 iOS 26 的新引擎、用的是提前备好的分析器
          const t0 = Date.now();
          ((S.speech.scripts && S.speech.scripts.length ? S.speech.scripts.shift() : S.speech.script) || []).forEach(([ms, kind, v, alts]) => spT.push(setTimeout(() => {
            if (S.speech.active !== id) return;
            const d = { sid: id, kind, t: Date.now() - t0 };
            if (kind === 'partial' || kind === 'final') { d.text = v; S.speech.last = v; if (alts) d.alts = alts; } else if (kind === 'voice') d.on = !!v; else if (kind === 'error') { d.code = v; d.message = 'fake'; } else if (kind === 'end') d.reason = v || 'final';
            spEmit(d);
            if (kind === 'final' || kind === 'error') spEnd(id, kind);
            else if (kind === 'end') { spT.forEach(clearTimeout); spT = []; S.speech.active = 0; }
          }, ms + 1)));
        }, S.speech.startMs);
      },
      // 一段声音：只认正在听的那一次（回 ok 以后）；不回话
      speechFeed(sid, b64) {
        let bytes = 0, s0 = null;
        try { const s = atob(String(b64 || '')); bytes = s.length; if (bytes >= 2) { const v = s.charCodeAt(0) | (s.charCodeAt(1) << 8); s0 = v >= 0x8000 ? v - 0x10000 : v; } } catch (e) { bytes = -1; }
        if (!sid || S.speech.active !== sid) { S.speech.early++; return; }
        if (b64 === '') {
          if (S.speech.marks.some(m => m.sid === sid)) return;
          S.speech.marks.push({ sid, at: Date.now() });
          if (S.speech.fin) spT.push(setTimeout(() => {
            if (S.speech.active !== sid) return;
            const d = { sid, kind: 'final', t: 0, text: S.speech.finText == null ? S.speech.last : S.speech.finText };
            if (S.speech.finAlts) d.alts = S.speech.finAlts;
            spEmit(d); spEnd(sid, 'final');
          }, S.speech.finMs));
          return;
        }
        spFed[sid] = (spFed[sid] || 0) + 1;
        S.speech.feeds.push({ sid, at: Date.now(), bytes, okAt: S.speech.okAt[sid] || 0, s0 });
      },
      speechStop(id) { log('speechStop'); S.speech.log.push({ m: 'speechStop', at: Date.now() }); ok(id, { stopped: spEnd(S.speech.active, 'stop') }); },
    });
  }
  W.ECHO_APP = 1;
  return S;
}

// 三个里取最小的（孩子 < 青少年 < 成年）；没确认（none）不参加比较——在美国没确认的按青少年算，那是网页和服务器的规矩，不在这里
const AGES = ['child', 'teen', 'adult'];
const youngest = (...a) => AGES[Math.min(...a.map(x => AGES.indexOf(x)).filter(i => i >= 0))] || 'none';
// 苹果三种 × 自己选三种：九格都取最小
const AGE_GRID = AGES.flatMap(apple => AGES.map(own => ({ apple, own, want: youngest(apple, own) })));
// 苹果会回的每一种情况：install(传进去的) → ageRange() 该回的。网页的测试照着一条条放
const AGE_CASES = [
  { name: '孩子', opts: { age: { cls: 'child' } }, want: { cls: 'child', checked: false, required: false } },
  { name: '青少年', opts: { age: { cls: 'teen' } }, want: { cls: 'teen', checked: false, required: false } },
  { name: '成年，自己填的', opts: { age: { cls: 'adult' } }, want: { cls: 'adult', checked: false, required: false } },
  { name: '成年，核对过', opts: { age: { cls: 'adult', checked: true } }, want: { cls: 'adult', checked: true, required: false } },
  { name: '青少年，核对过、要按地区规定来', opts: { age: { cls: 'teen', checked: true, required: true } }, want: { cls: 'teen', checked: true, required: true } },
  { name: '没确认', opts: { age: { cls: 'none' } }, want: { cls: 'none', checked: false, required: false } },
  { name: '不肯分享', opts: { age: { cls: 'adult', checked: true, declined: true } }, want: { cls: 'none', checked: false, required: false } },
  { name: '不肯分享，但这里要问', opts: { age: { cls: 'teen', declined: true, required: true } }, want: { cls: 'none', checked: false, required: true } },
  { name: '老系统（18.6）', opts: { ios: '18.6', age: { cls: 'adult', checked: true, required: true } }, want: { cls: 'none', checked: false, required: false } },
  { name: '26.1：能要年龄，不知道要不要问', opts: { ios: '26.1', age: { cls: 'adult', checked: true, required: true } }, want: { cls: 'adult', checked: false, required: false } },
  { name: '26.2：知道要不要问，分不出核对过', opts: { ios: '26.2', age: { cls: 'adult', checked: true, required: true } }, want: { cls: 'adult', checked: false, required: true } },
  { name: '26.4：和 26.2 一样', opts: { ios: '26.4', age: { cls: 'adult', checked: true, required: true } }, want: { cls: 'adult', checked: false, required: true } },
  { name: '26.5：都有', opts: { ios: '26.5', age: { cls: 'adult', checked: true, required: true } }, want: { cls: 'adult', checked: true, required: true } },
  { name: '这个包没带权限', opts: { age: { on: false, cls: 'adult', checked: true, required: true } }, want: { cls: 'none', checked: false, required: false } },
];

if (typeof module !== 'undefined') module.exports = { install: installFakeEchoNative, AGE_CASES, AGE_GRID, youngest };
