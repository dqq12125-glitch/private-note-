// 换人、往大改的三道锁、手机和账号对不上、孩子没有登录的门：node tests/who-gate.test.js   （--only=start,once,raise,gate,course,login,low,kid,late,doc,left,follow,look,place  --ui=es,id  --shots=目录）
// 规矩：C:/Claude/handoff/legal/us/final.md B 包、plan.md §4（2026-12-25）。服务器是这里起的一个小假的：谁能登录、年龄怎么改、here 照 wt/ride 的 cloud/src 写；真的服务器在 tests/account.test.js 里走
//   start   第一次打开：四个选项都问一句「对吗」；选了孩子，退回去再选大人改不了；请家长设密码以前那道题错 5 次等 10 分钟，重新打开还要等
//   once    以前玩过、分不清是谁的：只问一次四个选项，第一次回答不过锁，答完回首页；分得清的不问
//   raise   往大改：光算对乘法题、光有密码都不行；苹果没确认、说小了、问不了，手机的锁没过，都不行；都过了才改；换一份大人的存档不会变大
//   gate    设置里成年人改孩子：不拦，请家长设密码，没有「同意」那一页，一个请求都不发；壳里原生的计数说要等就要等
//   course  同意按人记：英语课里同意，开西语课还算；换成孩子不算；文书换了版本，以前同意过的重新问；存档里不写同意
//   login   登录：不再问第二次年龄，请求带 who / sf / appTx / how；老的孩子账号、年龄空着的老账号；孩子从哪里点都没有登录、没有买、没有同意
//   low     手机 13 岁以上、账号 13 岁以下：按孩子；能退出、能删；删完手机还记着，不会变大；能问苹果的手机过了锁才解开
//   kid     手机是孩子、账号 13 岁以上：AI 都关着，一个请求都不发；付过钱的看得到账号、恢复，看不到买
//   late    打开时没问到这里开没开：和人聊的不摆；后来问到了，首页自己补上（弹窗开着的等关了再补）；设置里不写是哪家公司的 AI
//   doc     隐私政策、AI 聊天的安全说明打得开；这里没开联网听写时不请人登录
//   left    登出了孩子账号：还按孩子，过了锁才解开
//   follow  往小改账号跟着改；过了锁往大改，写明是苹果确认的，没连上的下次补上；苹果说是孩子，当场退出、停住账号
//   look    那几页 × 七种界面语言 × 小手机、大手机、横屏：不出边、字不被切掉、按钮够大、最下面的按钮点得到
//   place   能力检测公开版不再问「谁在学」；13 岁以上看不到课程单元、按课本那几句
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const WHO = require('./who-kit.js'), FN = require('./fake-native');
const ROOT = path.join(__dirname, '..');
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').slice(n.length + 3);
const ONLY = arg('only').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k), SHOTS = arg('shots');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const check = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 1200))); if (!c) fails++; return c; };
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg', glb: 'model/gltf-binary' };
const LOCALE = { zh: 'zh-CN', en: 'en-US', es: 'es-MX', pt: 'pt-BR', ja: 'ja-JP', 'zh-Hant': 'zh-TW', id: 'id-ID' };
const RANK = { child: 0, teen: 1, adult: 2 };
// 这里开了什么（GET /v1/health 的 here / us）：国外 / 得州 / 加州 / 纽约
const R0 = (o => ({ shut: Object.assign({ child: ['*'], teen: [], adult: [] }, o.shut), why: Object.assign({ teen: '', adult: '' }, o.why), adult: o.adult || 'self', ask: !!o.ask })), AI5 = ['talk', 'steps', 'place', 'tip', 'gen'];
const US = R0({ adult: 'apple' }), HERE = { out: { here: R0({}), us: US }, tx: { here: US, us: US }, ca: { here: R0({ shut: { teen: ['talk', 'steps'] }, why: { teen: 'age' }, adult: 'apple', ask: true }), us: R0({ shut: { teen: ['talk', 'steps'] }, why: { teen: 'age' }, adult: 'apple', ask: true }) } };

(async () => {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;

  // ---------- 假的服务器 ----------
  const users = {}, got = []; let down = false, here = HERE.out;
  const user = (email, o) => (users[email] = Object.assign({ id: 'u' + (Object.keys(users).length + 1), email, ageGroup: null, bank: 0, plan: 'free' }, users[email], o));
  const view = u => {
    const gate = u.ageGroup && u.ageGroup !== 'child';
    return { id: u.id, email: u.email, apple: false, ageGroup: u.ageGroup, iapToken: 'tok-' + u.id, consent: { required: false, state: 'none', parentEmail: null }, features: { talk: !!gate, place: !!gate, steps: !!gate },
      speechLangs: ['en', 'es', 'ja', 'zh'], talkLangs: ['en', 'es', 'ja', 'zh'], questLangs: ['en'], tipLangs: ['en'], genLangs: ['en'], talkUse: true, ai: 'gemini', plan: u.plan,
      subscription: u.plan === 'free' ? null : { state: 'active', productId: 'com.echoisland.app.premium.' + u.plan }, quota: { talk: { limitSec: 300, usedSec: 0, leftSec: 300 }, bank: { leftSec: u.bank } },
      plans: { free: { talkMin: 5 }, monthly: { talkMin: 30 }, yearly: { talkMin: 30 } }, packs: [{ productId: 'com.echoisland.app.time60', min: 60 }] };
  };
  const cloud = http.createServer((q, r) => {
    let body = '';
    q.on('data', d => { body += d; });
    q.on('end', () => {
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
      if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
      const p = q.url.split('?')[0], b = (() => { try { return JSON.parse(body || '{}'); } catch (e) { return {}; } })();
      got.push({ m: q.method, p, b });
      const j = (st, o) => { r.writeHead(st, Object.assign({ 'Content-Type': 'application/json' }, cors)); r.end(JSON.stringify(o)); };
      if (down) { r.destroy(); return; }
      if (p === '/v1/health') return j(200, Object.assign({ ok: true, talkLangs: ['en', 'es', 'ja', 'zh'], speechLangs: ['en', 'es', 'ja', 'zh'], ai: 'gemini' }, here));
      if (/^\/v1\/auth\/email/.test(p) && !(RANK[b.who] > 0)) return j(403, { error: 'closed', why: 'closed', place: 'age' });   // 孩子、没带 who：邮箱还没存就拒绝
      if (p === '/v1/auth/email/start') return j(200, { ok: true });
      if (p === '/v1/auth/email/verify') { const u = users[b.email] || user(b.email, { ageGroup: b.who }); return u.ageGroup || u.old ? j(200, { token: 'T:' + b.email, me: view(u) }) : j(403, { error: 'closed', why: 'closed', place: 'age' }); }
      const u = users[(q.headers.authorization || '').replace(/^Bearer T:/, '')];
      if (!u) return j(401, { error: 'auth' });
      if (p === '/v1/auth/signout') return j(200, { ok: true });
      if (p === '/v1/me' && q.method === 'GET') return j(200, view(u));
      if (p === '/v1/me' && q.method === 'DELETE') { delete users[u.email]; return j(200, { deleted: true }); }
      if (p === '/v1/me' && q.method === 'PATCH') {
        if (b.ageGroup) { const was = u.ageGroup || 'child'; if (RANK[b.ageGroup] > RANK[was] && !(was === 'teen' && b.how === 'apple')) return j(409, { error: 'conflict', reason: 'age_locked' }); u.ageGroup = b.ageGroup; }
        return j(200, view(u));
      }
      if (p === '/v1/me/pause') return j(200, { paused: true, deleteAt: null });
      return j(404, { error: 'none' });
    });
  });
  await new Promise(r => cloud.listen(0, '127.0.0.1', r));
  const far = 'http://127.0.0.1:' + cloud.address().port;
  const hits = (m, p) => got.filter(x => x.m === m && x.p === '/v1' + p);

  const br = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));

  // o：{ ui, course, who, agreed, saves: { '': 存档, es: 存档 }, email, native, size }
  const DONE = { v: 1, own: {}, k: {}, done: { '1.1': { a: 1, b: 1, u: 1 } }, talks: {}, step: 'done', know: 'none' };
  const saveOf = who => { const s = { v: 1, seenIntro: true, settings: { track: 'level' }, place: { lang: 'en', lv: 0, talk: 0 }, teach: JSON.parse(JSON.stringify(DONE)) }; return who === undefined ? s : WHO.save(s, who); };
  async function open(o) {
    o = o || {}; got.length = 0; down = false; here = o.here || HERE.out;
    const [w, h] = o.size || [390, 844];
    const ctx = await br.newContext({ viewport: { width: w, height: h }, locale: LOCALE[o.ui || 'zh'], hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(60000); p.setDefaultNavigationTimeout(90000); p.on('pageerror', e => errs.push(e.message));   // 机器忙的时候打开一页要半分钟
    if (o.native) await ctx.addInitScript(FN.install, Object.assign({ key: '', pin: null, net: 'ok', mic: 'granted', edition: 'sales', platform: 'ios' }, o.native));
    const put = {};
    Object.entries(o.saves || {}).forEach(([k, s]) => { if (o.ui) s.settings.ui = o.ui; put['echo-island-v1' + (k ? '@' + k : '')] = JSON.stringify(s); });
    if (o.course && o.course !== 'en') put['echo-course'] = o.course;
    if (o.email) { put['echo-cloud-token'] = 'T:' + o.email; put['echo-cloud-me'] = JSON.stringify(view(users[o.email])); }
    if (o.who !== undefined) put['echo-who'] = WHO.box(o.who, { acc: o.acc });
    await ctx.addInitScript(put => { try { if (localStorage.getItem('__put')) return; localStorage.setItem('__put', '1'); Object.entries(put).forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) { /* about:blank */ } }, put);
    const url = base + '/index.html?teach=1&edition=sales&cloud=' + encodeURIComponent(far);
    await p.goto(url);
    const t = { ctx, p, errs, url };
    t.ready = () => p.waitForFunction(() => window.EchoGame && EchoGame.S && !document.querySelector('#home').hidden && document.querySelector('#home').innerText.trim(), null, { timeout: 40000 });
    t.who = () => p.evaluate(() => ({ phone: EchoWho.phone(), aud: EchoWho.aud(), mix: EchoWho.mix(), agreed: EchoWho.agreed(), c: EchoWho.consent(), log: EchoWho.log(), left: EchoWho.gateLeft() }));
    t.click = async sel => { await p.locator(sel).first().click(); await p.waitForTimeout(120); };
    t.has = sel => p.evaluate(s => { const e = document.querySelector(s); return !!e && !!e.getClientRects().length; }, sel);
    t.wait = sel => p.waitForSelector(sel, { state: 'visible' });
    t.act = a => p.evaluate(a => { const b = document.createElement('button'); b.dataset.act = a; document.body.appendChild(b); b.click(); b.remove(); }, a);   // 像点了一个按钮
    t.calls = m => p.evaluate(m => { const F = window.__fakeNative; return !F ? 0 : m === 'ageRange' ? F.age.log.filter(x => x.how === 'ask').length : F.calls.filter(c => c === m).length; }, m);   // 打开时悄悄看一眼要不要问的（look）不算
    t.agree = () => p.evaluate(() => EchoWho.agree(EchoSetup.docV()));
    // 那道题：right = 答对，不然答错
    t.sum = async right => {
      await t.wait('#who-gate');
      const s = await p.evaluate(() => document.querySelector('#who-sum').textContent), m = /(\d+) × (\d+)/.exec(s);
      for (const d of String(right ? m[1] * m[2] : 11)) await p.locator('#who-pad [data-k="' + d + '"]').click();
      await p.locator('#who-ok').click(); await p.waitForTimeout(120);
      return s;
    };
    t.shot = async n => { if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 80 }); } };
    // 家长看说明那一页（teach/start.js）：点同意
    t.yes = async () => { await t.wait('.te .te-sheet .te-go, .te-sh .go, .te [data-go]').catch(() => {}); await p.evaluate(() => { const b = [...document.querySelectorAll('.te button, .te [role=button]')].find(x => x.textContent.trim() === EchoTeach.t('ad.agree') && x.getClientRects().length); if (!b) throw new Error('没有同意那个按钮'); b.click(); }); await p.waitForTimeout(150); };
    // 家长密码：设一个（两遍）或者输一次
    t.pin = async (code, twice) => { for (let i = 0; i < (twice ? 2 : 1); i++) { await t.wait('#modal .pin [data-act=pinKey]'); for (const d of code) await p.locator('#modal [data-act=pinKey][data-k="' + d + '"]').click(); await p.waitForTimeout(200); } };
    t.signIn = async email => { await t.wait('#ac-email'); await p.fill('#ac-email', email); await t.click('[data-act=ac_send]'); await t.wait('#ac-code'); await p.fill('#ac-code', '123456'); await p.waitForTimeout(400); if (await t.has('[data-act=ac_verify]')) await t.click('[data-act=ac_verify]'); };   // 打满 6 位自己就交了
    t.end = async () => { check(!errs.length, '没有报错', errs); await ctx.close(); };
    return t;
  }
  const marks = p => p.evaluate(() => { const s = EchoGame.S; return [s.teach.who, s.settings.learner, s.place.who, (s.settings.family || {}).who, !!(s.settings.family || {}).consent]; });
  const kept = p => p.evaluate(() => Object.keys(localStorage).filter(k => /^echo-island-v1(@\w+)?$/.test(k)).map(k => { const s = JSON.parse(localStorage.getItem(k)); return [k, s.teach && s.teach.who, s.settings.learner, s.place.who, (s.settings.family || {}).who, !!(s.settings.family || {}).consent].join(' '); }));

  const RUN = {
    async start() {
      const t = await open({}), p = t.p;
      await t.wait('#teach-start [data-lang=en], #teach-start [data-lang=es]'); await p.waitForTimeout(300);
      await t.click('#teach-start [data-lang=es]'); await t.wait('[data-who=adult]'); await t.shot('start-who');
      check(await p.evaluate(() => document.querySelector('[data-who=adult]').textContent.trim()) === '18 岁或以上' && (await t.who()).phone === null, '四个选项，第一个写「18 岁或以上」，没有预先选好');
      // 四个选项问的是同一句
      for (const [b, n] of [['adult', '18 岁或以上'], ['teen', '13–17'], ['kid', '9–12'], ['small', '6–8']]) {
        await t.click('[data-who=' + b + ']'); await t.wait('#who-sure'); const x = await p.evaluate(() => document.querySelector('#who-sure').innerText.replace(/\s+/g, ' ').trim());
        check(x.startsWith('你选的是「' + n + '」，对吗？') && (await t.who()).phone === null, '选「' + n + '」：先问一句对不对，还没记下', x);
        if (b === 'kid') await t.shot('sure'); await t.click('#who-sure [data-w=no]'); await t.wait('[data-who=adult]');
      }
      check((await t.who()).phone === null && !(await t.has('#who-ui')), '点「重新选」：回到四个选项，什么都没记');
      await t.click('[data-who=kid]'); await t.click('#who-sure [data-w=yes]');
      check((await t.who()).phone === 'kid' && await t.has('#who-gate'), '第一次选孩子：不拦；请家长设密码以前先出那道题');
      await t.shot('gate');
      // 这道题只是请家长来：答错换一题，错 5 次等 10 分钟
      const s1 = await t.sum(false), s2 = await p.evaluate(() => document.querySelector('#who-sum').textContent), msg = await p.evaluate(() => document.querySelector('#who-msg').textContent);
      check(s1 !== s2 && msg.length > 2, '答错：说一声，换一道', { s1, s2, msg });
      for (let i = 0; i < 4; i++) await t.sum(false);
      let w = await t.who();
      check(w.left > 9.5 * 60e3 && w.left <= 10 * 60e3 && await p.evaluate(() => document.querySelector('#who-ok').disabled && [...document.querySelectorAll('#who-pad button')].every(b => b.disabled)), '错 5 次：等 10 分钟，按键都按不动', w.left);
      await t.shot('gate-wait'); await t.click('#who-ui [data-w=off]'); await t.wait('[data-know=none]');
      // 退回去再选大人
      await t.click('#teach-start .te-x, #teach-start .te-bar button'); await t.wait('[data-who=adult]'); await t.click('[data-who=adult]'); await t.click('#who-sure [data-w=yes]'); await t.wait('#who-fixed'); await t.shot('fixed');
      check((await t.who()).phone === 'kid' && !(await t.has('#who-gate')) && /改不了/.test(await p.evaluate(() => document.querySelector('#who-fixed').innerText)), '退回去再选大人：网页上没有苹果，改不了，也没有算题那条路');
      check(await p.evaluate(() => EchoBack()) !== false && !(await t.has('#who-ui')) && await t.has('[data-who=adult]') && (await t.who()).phone === 'kid', '返回键关掉这一页，人没变，还在「谁来学？」');
      await p.reload(); await t.wait('[data-know=none]'); await p.waitForTimeout(400); check((await t.who()).left > 9 * 60e3 && (await t.who()).phone === 'kid', '关掉重开：还是孩子，那道题还要等');
      const m = await marks(p); check(JSON.stringify(m) === JSON.stringify(['kid', 'kid', 'child', 'kid', false]), '四个旧记号一起写，没有替他写同意', m);
      await t.end();
    },
    async once() {
      // 只写着「自己学」、分不清多大的老存档
      const old = saveOf(); old.settings.learner = 'open'; old.settings.family = { who: 'open', step: '', done: 'x' };
      let t = await open({ saves: { '': old } }), p = t.p;
      await t.wait('[data-who=adult]'); await p.waitForTimeout(400); await t.shot('once');
      let w = await t.who();
      check(w.phone === null && w.aud === 'child', '分不清是谁的老存档：先按孩子，问一次', w);
      check(!(await p.evaluate(() => !!document.querySelector('#teach-start .te-x') && document.querySelector('#teach-start .te-x').getClientRects().length > 0)) && await p.evaluate(() => { EchoBack(); return !!document.querySelector('[data-who=adult]'); }), '这一页没有返回，退不回选语言');
      await t.click('[data-who=adult]'); await t.click('#who-sure [data-w=yes]'); await t.ready();
      w = await t.who(); check(w.phone === 'adult' && w.aud === 'adult' && w.log[0].how === 'first' && !(await t.has('#who-ui')) && !(await t.has('#teach-start')), '第一次回答不过锁（苹果没给，信他自己说的），直接到首页', w);
      check(await p.evaluate(() => EchoTeach.S.teach.step === 'done' && !!EchoTeach.S.teach.done['1.1']), '学到哪儿没动');
      await p.reload(); await t.ready(); check(!(await t.has('#teach-start')), '再打开不再问');
      await t.end();
      t = await open({ saves: { '': saveOf('teen') } }); await t.ready();
      check((await t.who()).phone === 'teen' && !(await t.has('#teach-start')), '写着 13–17 的老存档：认得，不问'); await t.end();
    },
    // 往大改：苹果说到了那个年龄 + 手机主人的锁 + 家长密码（设过的话），少一样都不行
    async raise() {
      const pick = async (t, b) => { if (!(await t.has('#set-learner'))) { await t.act('settings'); await t.wait('#set-learner'); } await t.click('#set-learner [data-m=' + b + ']'); await t.click('#who-sure [data-w=yes]'); };
      const kidPhone = (native, o) => open(Object.assign({ who: 'kid', saves: { '': saveOf('kid'), es: saveOf('kid') }, native }, o));
      // 光过那道题、光有密码：都改不大
      let t = await kidPhone({}), p = t.p; await t.ready();
      await p.evaluate(() => { EchoWhoUI.gate('account', r => { window.__how = r.how; }, () => {}); }); await t.sum(true);
      check(await p.evaluate(() => window.__how) === 'gate' && (await t.who()).phone === 'kid' && await p.evaluate(() => EchoWho.set('teen', { how: 'gate' })) === false, '那道乘法题答对了：改不大'); await t.end();
      t = await kidPhone({ pin: '2468', age: { cls: 'none' } }); p = t.p; await t.ready(); await pick(t, 'teen'); await t.wait('#modal .pin'); check(!(await t.has('#who-gate')) && await t.calls('ageRange') === 0, '设过家长密码：先输密码，还没问苹果');
      await t.pin('1111'); check(await t.calls('ageRange') === 0 && (await t.who()).phone === 'kid', '密码不对：停在这里'); await t.pin('2468'); await t.wait('#who-fixed');
      check((await t.who()).phone === 'kid' && await t.calls('ageRange') > 0 && await t.calls('confirmOwner') === 0, '密码对了、苹果没确认：改不了，也不用验手机的锁'); await t.shot('raise-no'); await t.end();
      // 苹果说的不够大；手机的锁没过
      t = await kidPhone({ age: { cls: 'teen' } }); await t.ready(); await pick(t, 'adult'); await t.wait('#who-fixed'); check((await t.who()).phone === 'kid' && await t.calls('confirmOwner') === 0, '苹果说是 13–17，要改成 18 岁以上：改不了'); await t.end();
      t = await kidPhone({ age: { cls: 'adult' }, owner: { ok: false } }); await t.ready(); await pick(t, 'adult'); await t.wait('#who-fixed'); check((await t.who()).phone === 'kid' && await t.calls('confirmOwner') === 1, '苹果说是大人、手机主人的锁没过：改不了'); await t.end();
      t = await kidPhone({ age: { cls: 'adult' }, ios: '18.6' }); await t.ready(); await pick(t, 'adult'); await t.wait('#who-fixed'); check((await t.who()).phone === 'kid' && await t.calls('ageRange') === 0, '老系统问不了苹果：改不了'); await t.end();
      // 三道都过了
      t = await kidPhone({ pin: '2468', age: { cls: 'adult', checked: true } }); p = t.p; await t.ready(); await pick(t, 'adult'); await t.pin('2468'); await p.waitForFunction(() => EchoWho.phone() === 'adult', null, { timeout: 15000 }); await p.waitForTimeout(300);
      let w = await t.who(); const k = await kept(p);
      check(w.aud === 'adult' && !w.agreed && w.log.slice(-1)[0].how === 'apple' && await t.calls('confirmOwner') === 1, '密码、苹果、手机的锁都过了：改成 18 岁以上，说明要他自己再看一遍', w);
      check(k.length === 2 && k.every(x => / adult open adult open false$/.test(x)), '两门课的存档都改了，存档里不写同意', k);
      check(!/checked|apple.*(teen|child)/.test(await p.evaluate(() => JSON.stringify(EchoWho.log()))) && await t.has('#set-learner') && !/没用密码/.test(await p.evaluate(() => document.querySelector('#modal').innerText)), '苹果给了什么不写进记录，设置里也不摆出来'); await t.end();
      t = await kidPhone({ age: { cls: 'teen' } }); p = t.p; await t.ready(); await pick(t, 'teen'); await p.waitForFunction(() => EchoWho.phone() === 'teen', null, { timeout: 15000 }); check((await t.who()).aud === 'teen' && await t.calls('confirmOwner') === 1, '没设过密码：苹果和手机的锁两道过了就行'); await t.end();
      t = await open({ who: 'teen', saves: { '': saveOf('teen') }, native: { age: { cls: 'none' } } }); await t.ready(); await pick(t, 'adult'); await t.wait('#who-fixed'); check((await t.who()).phone === 'teen', '13–17 改成 18 岁以上：也要过锁'); await t.end();
      // 恢复备份：里面是大人的，不会把孩子的手机变大
      t = await kidPhone({}); p = t.p; await t.ready();
      await p.evaluate(s => { const k = 'echo-island-v1'; localStorage.setItem(k, s); }, JSON.stringify(WHO.save(saveOf('adult'), 'adult'))); await p.reload(); await t.ready(); w = await t.who();
      check(w.phone === 'kid' && w.aud === 'child' && (await marks(p))[0] === 'kid', '换成一份大人时候的存档：还是孩子，记号改回孩子', w); await t.end();
    },
    async gate() {
      const t = await open({ who: 'adult', saves: { '': saveOf('adult'), es: saveOf('adult') } }), p = t.p; await t.ready(); await t.agree();
      await t.act('settings'); await t.wait('#set-learner'); await t.click('#set-learner [data-m=kid]'); await t.wait('#who-sure'); check((await t.who()).phone === 'adult', '设置里改成孩子：先问一句'); await t.click('#who-sure [data-w=yes]');
      let w = await t.who();
      check(w.phone === 'kid' && !w.agreed && !!w.c.self, '成年人改孩子：不拦，马上改；他自己按过的同意不算数了', w);
      await t.wait('#who-gate'); await t.shot('low-pin');
      check(!(await p.evaluate(() => [...document.querySelectorAll('.te')].some(e => e.innerText.includes(EchoTeach.t('ad.agree'))))), '接着请家长设密码：没有「同意」那一页（孩子没有 AI，也不用同意）');
      await t.sum(true); await t.pin('2468', true); await t.wait('#set-learner');
      w = await t.who(); check(!w.agreed && !w.c.parent && !w.log.some(x => x.how === 'gate'), '设好密码回到设置；没有替孩子写同意', w);
      const k = await kept(p); check(k.length === 2 && k.every(x => / kid kid child kid false$/.test(x)), '两门课的存档都改成孩子，存档里不写同意', k);
      const txt = await p.evaluate(() => document.querySelector('#modal').innerText); check(!(await t.has('#set-account')) && !/登录|会员/.test(txt), '设置里没有账号、登录、会员', txt.slice(0, 600));
      check(got.every(x => x.p === '/v1/health'), '孩子这一路：没有别的请求', got.map(x => x.m + x.p)); await t.end();
      // 壳里有原生的计数：它说还要等就还要等，网页这边没记着、改过系统时间都不管用
      const t3 = await open({ who: 'kid', saves: { '': saveOf('kid') }, native: {} }), r = t3.p; await t3.ready();
      await r.evaluate(() => { const N = window.__pg = { left: 600, miss: 0, ok: 0 }, f = () => JSON.stringify({ waitSec: N.left }); Object.assign(window.EchoNative, { gateStatus: f, gateMiss: () => { N.miss++; return f(); }, gateOk: () => { N.ok++; return f(); } }); EchoWhoUI.gate('account', () => { window.__passed = 1; }, () => {}); });
      const shut = () => r.evaluate(() => document.querySelector('#who-ok').disabled && [...document.querySelectorAll('#who-pad button')].every(b => b.disabled));
      check(await shut() && (await t3.who()).left === 0, '原生的计数说还要等：网页这边不用等也按不动');
      await r.evaluate(() => { window.__pg.left = 0; }); await r.waitForFunction(() => !document.querySelector('#who-ok').disabled); await t3.sum(false);
      check(await r.evaluate(() => window.__pg.miss === 1 && !window.__pg.ok && !window.__passed), '等够了自己解开；答错一次，原生那边也记一次');
      await t3.sum(true); check(await r.evaluate(() => window.__pg.ok === 1 && window.__passed === 1), '答对了：告诉原生清掉');
      await t3.end();
    },
    async course() {
      const t = await open({ who: 'adult', saves: { '': saveOf('adult'), es: saveOf('adult') } }), p = t.p; await t.ready();
      check(!(await t.who()).agreed, '还没同意');
      p.evaluate(() => { EchoTeach.ensureAdult('cloud', () => {}); }).catch(() => {}); await t.wait('.te'); await p.waitForTimeout(500);
      const own = await p.evaluate(() => [...document.querySelectorAll('.te')].map(e => e.innerText).join('\n')); await t.shot('agree-self');
      check(own.includes(await p.evaluate(() => EchoTeach.t('ad.age'))) && own.includes(await p.evaluate(() => EchoTeach.t('who.q'))) && /谷歌|Google/.test(own) && !/阿里云/.test(own), '13 岁以上看自己的那一页：写着交给谷歌、本人已满 13 岁，下面有「谁来学？」可以改', own);
      await t.yes(); check((await t.who()).agreed, '英语课里同意了');
      await t.wait('#ac-signin').catch(() => {}); check(await t.has('#ac-signin'), '同意以后接着出登录那一页');
      const go = async l => { await p.evaluate(l => { if (l) localStorage.setItem('echo-course', l); else localStorage.removeItem('echo-course'); }, l); await p.goto(t.url); await t.ready(); };
      await go('es'); check(await p.evaluate(() => EchoTeach.lang) === 'es' && (await t.who()).agreed && !(await p.evaluate(() => EchoTeach.held())), '换到西语课：同意还算，不再问');
      await p.evaluate(() => EchoWho.set('kid')); check(!(await t.who()).agreed && await p.evaluate(() => EchoTeach.held()), '西语课里改成孩子：大人按过的不算');
      await go(''); check((await t.who()).phone === 'kid' && !(await t.who()).agreed && await p.evaluate(() => EchoTeach.held()), '回到英语课：也是孩子，也不算');
      check(await p.evaluate(() => { EchoWho.store('adult'); return EchoWho.set('adult', { how: 'apple' }); }) && !(await t.who()).agreed, '过了锁改大：他以前按过的也要重新看一遍');
      const k = await kept(p); check(k.every(x => / false$/.test(x)), '存档里一直没有写同意', k);
      // 文书换了版本：以前同意过的，也要再看一遍
      await p.evaluate(() => { EchoWho.agree('2026-12-22.1+gm', { of: 'self' }); }); check(!(await t.who()).agreed && await p.evaluate(() => EchoSetup.docV()) === '2026-12-25.1', '以前那一版同意过的（2026-12-22.1+gm）：不算，重新问一次');
      await t.end();
    },
    async login() {
      let t = await open({ who: 'adult', saves: { '': saveOf('adult') } }), p = t.p; await t.ready(); await t.agree();
      await p.evaluate(() => EchoAccount.signInSheet()); await t.signIn('a1@example.test'); await p.waitForFunction(() => EchoAccount.signed()); await p.waitForTimeout(400);
      check(users['a1@example.test'].ageGroup === 'adult' && !hits('PATCH', '/me').length && !(await t.has('#who-ui')) && !(await t.has('#ac-age')), '登录：年龄段建账号时当场写好，不再问第二次');
      const L = got.filter(x => /^\/v1\/auth\/email/.test(x.p)); check(L.length === 2 && L.every(x => x.b.who === 'adult' && !('sf' in x.b)), '两个登录请求都带上是谁；问不到 App Store 是哪国的（网页）就不带 sf', L.map(x => x.b)); await t.end();
      // 从「我的 → 账号和会员」进来的：登录完要停在他点的那一页（收尾那一下别把刚打开的也关掉）
      t = await open({ who: 'adult', saves: { '': saveOf('adult') } }); p = t.p; await t.ready();
      p.evaluate(() => { EchoTeach.ensureAdult('cloud', () => { window.__n = (window.__n || 0) + 1; EchoAccount.accountSheet(); }); }).catch(() => {}); await t.wait('.te'); await p.waitForTimeout(500); await t.yes();
      await t.signIn('a3@example.test'); await p.waitForFunction(() => EchoAccount.signed()); await p.waitForTimeout(900);
      check(await p.evaluate(() => window.__n === 1 && !!document.querySelector('#ac-account') && !document.querySelector('#modal').hidden), '登录完停在「账号」那一页'); await t.end();
      // iPhone：带上苹果签的「这个账户装了这个 App」；苹果刚确认过是成年人的，也说一声（停住的账号靠它恢复）
      t = await open({ who: 'adult', saves: { '': saveOf('adult') }, native: { storefront: 'USA', age: { cls: 'adult' } }, here: HERE.tx }); p = t.p; await t.ready(); await t.agree();
      await p.evaluate(() => EchoAccount.signInSheet()); await t.signIn('a4@example.test'); await p.waitForFunction(() => EchoAccount.signed());
      const V = got.find(x => x.p === '/v1/auth/email/verify').b; check(V.who === 'adult' && V.sf === 'USA' && V.how === 'apple' && /^fake\./.test(V.appTx), '在美国、苹果确认过：带 who=adult、sf=USA、how=apple、appTx', V); await t.end();
      // 要聊天、登上去才知道账号是 13 岁以下的（以前留下的老账号）：停在那一页，不接着进聊天
      user('c9@example.test', { ageGroup: 'child', old: true }); t = await open({ who: 'adult', saves: { '': saveOf('adult') } }); p = t.p; await t.ready(); await t.agree();
      p.evaluate(() => { EchoTeach.ensureAdult('chat', () => { window.__ok = 1; }); }).catch(() => {}); await t.signIn('c9@example.test'); await t.wait('#who-low'); await t.click('#who-low [data-w=off]'); await p.waitForTimeout(900);
      check(!(await p.evaluate(() => window.__ok)) && !(await t.has('#who-ui')) && (await t.who()).mix === 'low', '账号更小、点「以后再说」：不接着进聊天'); await t.end();
      // 年龄段空着的老账号：服务器按孩子算、也不许再补。当没登录，不出「这个账号会记成」
      user('n1@example.test', { ageGroup: null }); t = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'n1@example.test' }); p = t.p; await t.agree(); await p.reload(); await t.ready(); await p.waitForFunction(() => !EchoAccount.signed(), null, { timeout: 15000 });
      check(!(await t.has('#who-ui')) && (await t.who()).aud === 'adult' && !(await t.who()).mix, '年龄段空着的老账号：手机上当没登录，人不变'); await t.end();
      // 孩子：从哪里点都没有登录、没有同意
      t = await open({ who: 'kid', saves: { '': saveOf('kid') } }); p = t.p; await t.ready();
      for (const f of ["EchoTeach.ensureAdult('chat', () => { window.__ok = 1; })", "EchoTeach.ensureAdult('cloud', () => { window.__ok = 1; })", "EchoTeach.ensureAdult('buy', () => { window.__ok = 1; })", 'EchoAccount.signInSheet()', 'EchoAccount.accountSheet()', 'EchoAccount.memberSheet()', "EchoAccount.memberSheet('packs')", "EchoAccount.ask('talk', () => { window.__ok = 1; })", 'EchoAccount.nudge()', 'EchoAccount.quotaSheet && EchoAccount.quotaSheet()']) {
        await p.evaluate(f => { try { (0, eval)(f); } catch (e) { window.__err = f + ' ' + e.message; } }, f); await p.waitForTimeout(500);
        const s = await p.evaluate(() => ({ ok: window.__ok, err: window.__err, form: !!document.querySelector('#ac-signin, #ac-email, #ac-code, [data-act=ac_signin], [data-act=ac_buy], [data-act=ac_pack], [data-act=ac_member]'), agree: [...document.querySelectorAll('.te')].some(e => e.innerText.includes(EchoTeach.t('ad.agree'))), age: /岁|年龄/.test((document.querySelector('#ac-shut') || {}).innerText || '') }));
        check(!s.ok && !s.err && !s.form && !s.agree && !s.age, '孩子点 ' + f.slice(0, 46) + '：没有登录、没有买、没有同意，也不说是因为年龄', s);
        if (/ask/.test(f)) await t.shot('kid-shut');
        await t.act('close'); await p.evaluate(() => EchoWhoUI.close());
      }
      check(got.every(x => x.p === '/v1/health'), '整个过程只有打开时那一次空的查询', got.map(x => x.m + x.p)); await t.end();
    },
    async low() {
      user('c1@example.test', { ageGroup: 'child', old: true });
      const t = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'c1@example.test' }), p = t.p; await t.ready();
      let w = await t.who(); check(w.phone === 'adult' && w.aud === 'child' && w.mix === 'low', '手机 18 岁以上、账号 13 岁以下：按孩子', w);
      await p.evaluate(() => EchoAccount.accountSheet()); await t.wait('#ac-mix'); await t.shot('account-low'); await t.click('#ac-mix'); await t.wait('#who-low'); await t.shot('low');
      const txt = await p.evaluate(() => document.querySelector('#who-low').innerText);
      check(txt.includes('18 岁或以上') && await t.has('[data-w=out]') && await t.has('[data-w=del]') && !(await t.has('#ac-signin')), '说清楚；能退出这个账号、能删掉', txt);
      check(!hits('POST', '/steps').length && got.every(x => /health/.test(x.p)), '拿着孩子账号的手机：什么都没发出去', got.map(x => x.m + x.p));
      await t.click('#who-low [data-w=out]'); await t.wait('#who-left'); await t.shot('left');
      w = await t.who(); check(w.mix === 'left' && w.aud === 'child' && hits('POST', '/auth/signout').length === 1 && !(await t.has('[data-w=up]')), '退出以后：还按孩子（登录过孩子账号）；这台手机问不了苹果，就不摆往大改的门', w);
      await t.end();
      // 能问苹果的手机：退出以后过三道锁
      const t1 = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'c1@example.test', native: { age: { cls: 'adult' } } }), o = t1.p; await t1.ready();
      await o.evaluate(() => EchoWhoUI.mix(() => { window.__done = 1; }, () => {})); await t1.wait('#who-low'); await t1.click('[data-w=out]'); await t1.wait('#who-left [data-w=up]'); await t1.click('[data-w=up]'); await t1.click('#who-sure [data-w=yes]'); await o.waitForFunction(() => window.__done === 1, null, { timeout: 15000 });
      w = await t1.who(); check(w.aud === 'adult' && !w.mix && users['c1@example.test'].ageGroup === 'child', '苹果确认、手机的锁过了：这台手机是成年人；原来那个账号没动', w); await t1.end();
      // 删掉
      const t2 = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'c1@example.test' }), q = t2.p; await t2.ready();
      await q.evaluate(() => EchoWhoUI.mix(() => {}, () => {})); await t2.wait('#who-low'); await t2.click('[data-w=del]'); await t2.sum(true);
      await t2.wait('#ac-delete'); await t2.click('[data-act=ac_delete_next]'); await t2.click('[data-act=ac_delete_go]'); await t2.wait('#ac-deleted');
      w = await t2.who(); check(!users['c1@example.test'] && w.aud === 'child' && w.mix === 'left' && w.phone === 'adult', '删得掉；删完手机还记着登录过孩子账号，不会因为删号变成大人', w);
      await t2.end();
    },
    async kid() {
      for (const [n, o, paid] of [['免费的', { ageGroup: 'adult' }, false], ['有会员的', { ageGroup: 'adult', plan: 'yearly' }, true], ['有没用完的加时的', { ageGroup: 'adult', bank: 1200 }, true]]) {
        user('p1@example.test', Object.assign({ plan: 'free', bank: 0 }, o));
        const t = await open({ who: 'kid', saves: { '': saveOf('kid') }, email: 'p1@example.test', native: {} }), p = t.p; await t.ready(); got.length = 0;
        check(await p.evaluate(() => [EchoAccount.need('talk'), EchoAccount.shut('talk'), EchoAccount.shut('asr'), EchoWho.mix()].join()) === 'shut,age,age,kid', '孩子的手机登着大人的账号（' + n + '）：AI 都关着');
        const r = await p.evaluate(async () => [(await EchoAccount.post('/steps', { x: 1 })).status, (await EchoAccount.post('/place', { x: 1 })).status, (await EchoAccount.post('/asr', { x: 1 })).status]);
        check(r.join() === '403,403,403' && !got.length, '试聊、步骤打勾、听写都没发出去', { r, got });
        await p.evaluate(() => EchoAccount.accountSheet()); await t.wait('#ac-account'); const x = await p.evaluate(() => document.querySelector('#ac-account').innerText);
        check(/退出登录/.test(x) && (await t.has('#ac-account [data-act=ac_member]')) === paid, '账号那一页：能退出' + (paid ? '；付过钱，留着「会员」那扇门去管理、恢复' : '；没付过钱，没有会员的门'), x); await t.shot('kid-account' + (paid ? '-paid' : ''));
        if (paid && o.plan) { await t.click('#ac-account [data-act=ac_member]'); await t.wait('#ac-member, #ac-m-shut'); check(!(await t.has('[data-act=ac_buy]')) && !(await t.has('[data-act=ac_pack]')) && await t.has('[data-act=ac_restore]'), '会员那一页：没有买，有恢复购买'); await t.shot('kid-member-paid'); }
        await t.act('close'); await p.evaluate(() => EchoWhoUI.mix(() => {}, () => {})); await t.wait('#who-kid'); await t.shot('kid'); check(await t.has('#who-kid [data-w=out]') && (await t.has('#who-kid [data-w=acc]')) === paid && !(await t.has('[data-w=up]')), '「这台手机是孩子在用」那一页：退出' + (paid ? '、去看账号' : ''));
        await t.end();
      }
    },
    async late() {
      const t = await open({ who: 'adult', saves: { '': saveOf('adult') }, here: {}, native: {} }), p = t.p; await t.ready(); await p.waitForSelector('#teach-home [data-home]', { timeout: 20000 }); await p.waitForTimeout(500);
      const topic = () => p.evaluate(() => !!document.querySelector('#teach-home [data-home=topic]')), online = () => p.evaluate(() => dispatchEvent(new Event('online')));
      check(await p.evaluate(() => EchoAccount.shut('talk')) === 'ask' && !(await topic()), '没问到：首页不摆今天的话题');
      here = HERE.out; await online(); await p.waitForFunction(() => EchoAccount.shut('talk') === ''); await p.waitForFunction(() => !!document.querySelector('#teach-home [data-home=topic]'), null, { timeout: 8000 }).catch(() => {});
      check(await topic(), '问到了：首页自己补上');
      await t.end();
      const t2 = await open({ who: 'adult', saves: { '': saveOf('adult') }, here: {}, native: {} }), q = t2.p; await t2.ready(); await q.waitForSelector('#teach-home [data-home]', { timeout: 20000 });
      await t2.act('settings'); await q.waitForTimeout(300); const s1 = await q.evaluate(() => document.querySelector('#modal').innerText);
      here = HERE.out; await q.evaluate(() => dispatchEvent(new Event('online'))); await q.waitForFunction(() => EchoAccount.shut('talk') === ''); await q.waitForTimeout(300);
      check(await q.evaluate(() => !document.querySelector('#modal').hidden && !document.querySelector('#teach-home [data-home=topic]')), '设置开着的时候问到了：先不动后面的首页');
      await t2.act('settings'); await q.waitForTimeout(300); const s2 = await q.evaluate(() => document.querySelector('#modal').innerText);
      check(!/阿里云|百炼|通义|谷歌|Gemini|千问/.test(s1 + s2) && /自然配音/.test(s2), '设置里不写是哪家公司的 AI', (s1 + s2).match(/.{0,20}(阿里云|百炼|通义|谷歌|Gemini|千问).{0,20}/g));
      await t2.act('close'); await q.waitForFunction(() => !!document.querySelector('#teach-home [data-home=topic]'), null, { timeout: 8000 }).catch(() => {});
      check(await q.evaluate(() => !!document.querySelector('#teach-home [data-home=topic]')), '关了设置，首页补上今天的话题');
      await t2.end();
      const t3 = await open({ who: 'kid', saves: { '': saveOf('kid') }, native: {} }); await t3.ready(); await t3.act('settings'); await t3.p.waitForTimeout(300); const s3 = await t3.p.evaluate(() => document.querySelector('#modal').innerText);
      check(!/阿里云|百炼|通义|谷歌|Gemini|千问|联网识别|现场合成/.test(s3) && /声音不会发出去/.test(s3), '孩子的设置：声音不会发出去，没有联网识别', s3.slice(0, 600)); await t3.end();
    },
    // 隐私政策、安全说明那两页从哪儿打开；这里没开联网听写时，口语题不请人登录
    async doc() {
      user('d1@example.test', { ageGroup: 'adult' });
      for (const [ui, l] of [['zh', 'zh'], ['es', 'en']]) {
        const t = await open({ ui, course: ui === 'es' ? 'en' : 'es', who: 'adult', saves: { [ui === 'es' ? '' : 'es']: saveOf('adult') }, email: 'd1@example.test', native: {} }), p = t.p; await t.ready(); await t.act('settings'); await p.waitForTimeout(300);
        const doc = k => p.evaluate(k => { EchoSetup.closeDoc(); document.querySelector('#modal [data-doc=' + k + ']').click(); const el = document.querySelector('#su-doc'); return el ? [el.querySelector('b').textContent, el.querySelector('iframe').getAttribute('src')] : null; }, k);
        const T = await p.evaluate(() => [EchoI18n.t('g.set.priv.doc.pub'), EchoI18n.t('su.doc.safety')]), a = await doc('privacy'), b = await doc('safety');
        check(a && a[0] === T[0] && a[1] === 'pages/privacy-' + l + '.html' && (ui !== 'zh' || T[0] === '隐私政策'), ui + '：设置里打开隐私政策', a); check(b && b[0] === T[1] && b[1] === 'pages/safety-' + l + '.html', ui + '：设置里打开 AI 聊天的安全说明', b);
        await p.evaluate(() => EchoSetup.closeDoc()); await t.act('close'); await t.act('ac_account'); await t.wait('#ac-account'); check(await t.has('#ac-account [data-doc=safety]') && await t.has('#ac-account [data-doc=privacy]'), ui + '：账号那一页也有'); await t.shot('doc-' + ui); await t.end();
      }
      let t = await open({ who: 'kid', saves: { '': saveOf('kid') }, native: {} }); await t.ready(); await t.act('settings'); await t.p.waitForTimeout(300); check(!(await t.has('#modal [data-doc=safety]')), '孩子没有 AI 聊天：设置里不摆它的安全说明'); await t.end();
      // 云端说这里没开（nokey / shut）：登录着、没登录都不弹登录，也不挂「没登录」那一条
      for (const email of ['', 'd1@example.test']) {
        t = await open({ who: 'adult', saves: { '': saveOf('adult') }, email, native: {} }); const p = t.p; await t.ready(); await t.agree();
        const r = await p.evaluate(async () => { EchoTalk.localSR = () => true; EchoTalk.listenOnce = () => Promise.resolve({ text: '', err: 'nokey', why: 'shut' }); const E = EchoWorld._debug().E, r = await E.recognize(() => {}, ['hello']); return { r, h: E.failHint ? E.failHint(r) : '' }; }); await p.waitForTimeout(400);
        check(r.r.fail === 'nokey' && r.r.why === 'shut' && !/登录/.test(r.h) && !(await t.has('#ac-signin')) && await p.evaluate(() => document.querySelector('#modal').hidden), (email ? '登录着' : '没登录') + '：联网听写这里没开，不请他登录', r); await t.end();
      }
    },
    async left() {
      let t = await open({ who: 'adult', acc: 'child', saves: { '': saveOf('adult') }, native: { age: { cls: 'adult' } } }), p = t.p; await t.ready();
      let w = await t.who(); check(w.aud === 'child' && w.mix === 'left', '登出了孩子账号：还按孩子', w);
      p.evaluate(() => { EchoTeach.ensureAdult('chat', () => { window.__ok = 1; }); }).catch(() => {}); await t.wait('#who-left');
      await t.click('[data-w=up]'); await t.click('#who-sure [data-w=yes]'); await p.waitForFunction(() => EchoWho.aud() === 'adult', null, { timeout: 15000 }); w = await t.who();
      check(w.aud === 'adult' && !w.mix, '过了锁：解开了', w);
      await t.wait('.te'); check(await p.evaluate(() => [...document.querySelectorAll('.te')].some(e => e.innerText.includes(EchoTeach.t('ad.age')))), '接着往下走：他自己的同意那一页');
      await t.end();
      t = await open({ who: 'adult', acc: 'child', saves: { '': saveOf('adult') } }); p = t.p; await t.ready();
      p.evaluate(() => { EchoTeach.ensureAdult('chat', () => { window.__ok = 1; }); }).catch(() => {}); await t.wait('#who-left'); check(!(await t.has('[data-w=up]')) && !(await p.evaluate(() => window.__ok)), '问不了苹果的手机：只说一句，没有门'); await t.end();
    },
    async follow() {
      user('f1@example.test', { ageGroup: 'adult' });
      let t = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'f1@example.test' }), p = t.p; await t.ready(); await t.agree(); await p.waitForTimeout(300);
      await p.evaluate(() => EchoWho.set('teen')); await p.waitForTimeout(500);
      check(!(await t.who()).agreed && users['f1@example.test'].ageGroup === 'adult', '18 岁以上改成 13–17：成年人按过的同意不算青少年的，他自己同意以前年龄也不发出去');
      p.evaluate(() => { EchoTeach.ensureAdult('cloud', () => {}); }).catch(() => {}); await t.wait('.te'); await p.waitForTimeout(500); await t.yes(); await p.waitForTimeout(900);
      check(users['f1@example.test'].ageGroup === 'teen' && !(await t.has('#who-ui')), '他同意了：账号跟着改成 13–17');
      check(await p.evaluate(() => EchoWho.set('adult')) === false, '再往大改：没过锁，手机和账号都不动'); await t.end();
      // 过了三道锁：账号跟着改；没连上的下次补上
      t = await open({ who: 'teen', saves: { '': saveOf('teen') }, email: 'f1@example.test', native: { age: { cls: 'adult' } } }); p = t.p; await t.ready(); await t.agree(); await p.waitForTimeout(500);
      down = true; await t.act('settings'); await t.wait('#set-learner'); await t.click('#set-learner [data-m=adult]'); await t.click('#who-sure [data-w=yes]'); await p.waitForFunction(() => EchoWho.phone() === 'adult', null, { timeout: 15000 }); await p.waitForTimeout(600); down = false;
      check(users['f1@example.test'].ageGroup === 'teen' && (await t.who()).aud === 'teen', '没连上：先记着，按小的算'); await t.agree();
      await p.reload(); await t.ready(); await p.waitForFunction(() => EchoWho.aud() === 'adult', null, { timeout: 15000 }).catch(() => {});
      const P = hits('PATCH', '/me'); check(users['f1@example.test'].ageGroup === 'adult' && (await t.who()).aud === 'adult' && P.some(x => x.b.ageGroup === 'adult' && x.b.how === 'apple'), '下次打开补上了，写明是苹果确认的', { w: await t.who(), P: P.map(x => x.b) });
      await p.evaluate(() => EchoWho.set('kid')); await p.waitForTimeout(500);
      check(users['f1@example.test'].ageGroup === 'adult' && (await t.who()).mix === 'kid', '改成孩子：账号先不动（改小了就改不回来）'); await t.end();
      // 更新以前记下的 adult（那时候没有问过苹果）：不算
      user('f3@example.test', { ageGroup: 'teen' }); t = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'f3@example.test' }); p = t.p; await t.ready(); await p.evaluate(() => localStorage.setItem('echo-cloud-age', 'adult')); await t.agree(); await p.reload(); await t.ready(); await p.waitForTimeout(900);
      check(users['f3@example.test'].ageGroup === 'teen' && !hits('PATCH', '/me').length, '以前记着要改成 adult、苹果没确认过的：不发'); await t.end();
      // 苹果说是孩子：当场退出，账号停掉
      user('f2@example.test', { ageGroup: 'adult' }); t = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'f2@example.test', native: { storefront: 'USA', age: { cls: 'child' } }, here: HERE.ca }); p = t.p; await t.ready(); await p.waitForFunction(() => !EchoAccount.signed(), null, { timeout: 15000 }); await p.waitForTimeout(600);
      const w = await t.who(); check(w.aud === 'child' && w.phone === 'adult' && hits('POST', '/me/pause').length === 1 && hits('POST', '/me/pause')[0].b.why === 'store_child' && !hits('PATCH', '/me').length && await t.has('#ac-paused'), '苹果说是孩子（加州，打开就问）：退出登录、直接停住账号（不先改成孩子）、说去看邮箱', { w, got: got.map(x => x.m + x.p) }); await t.shot('paused');
      check(!w.log.some(x => x.how === 'store') && !/child/.test(JSON.stringify(w.log)), '苹果说了什么不写进记录', w.log); await t.end();
    },
    async look() {
      for (const ui of Object.keys(LOCALE)) {
        if (arg('ui') && !arg('ui').split(',').includes(ui)) continue;
        user('l1@example.test', { ageGroup: 'child', old: true });
        const t = await open({ ui, who: 'adult', course: ui === 'en' ? 'es' : 'en', saves: { [ui === 'en' ? 'es' : '']: saveOf('adult') }, email: 'l1@example.test', native: { age: { cls: 'none' } } }), p = t.p, bad = []; await t.ready(); let n = 0;
        if (await p.evaluate(() => EchoI18n.lang()) !== ui) bad.push('界面语言不是 ' + ui + '，是 ' + await p.evaluate(() => EchoI18n.lang()));
        const docV = await p.evaluate(() => EchoSetup.docV());
        // 换成这种样子：手机上是谁、账号写着谁（'' = 没登录）、上一个账号是谁
        const be = (who, age, acc, o) => p.evaluate(([box, me, tok]) => { localStorage.setItem('echo-who', box); if (tok) { localStorage.setItem('echo-cloud-token', tok); localStorage.setItem('echo-cloud-me', me); } else { localStorage.removeItem('echo-cloud-token'); localStorage.removeItem('echo-cloud-me'); } EchoWho.reload(); },
          [WHO.box(who, { acc, agreed: docV }), JSON.stringify(view(Object.assign(users['l1@example.test'], { ageGroup: age || null, plan: 'free' }, o))), age === '' ? '' : 'T:l1@example.test']);
        const tap = x => p.evaluate(x => { document.querySelector('#who-ui ' + x).click(); }, x);   // 这一段只看排得下，直接点，不等画面停稳
        const show = f => p.evaluate(f => { EchoWhoUI.close(); if (f === 'mix') EchoWhoUI.mix(() => {}, () => {}); else if (f === 'gate') EchoWhoUI.gate('account', () => {}, () => {}); else EchoWhoUI.ask({ note: EchoI18n.h('au.phone.low') }, () => {}, () => {}); }, f);
        const look = async (name, sel) => {
          for (const [w, h] of [[360, 640], [390, 844], [740, 360]]) {
            await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(80); n++;
            await p.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.target && a.effect.target.closest && a.effect.target.closest('#who-ui') && a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));   // 等它滑上来
            const r = await p.evaluate(sel => {
              const s = [...document.querySelectorAll(sel)].pop(), b = s.getBoundingClientRect(), out = [];
              if (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1) out.push('出了屏幕 ' + [b.left, b.top, b.right, b.bottom].map(Math.round));
              if (s.scrollWidth > s.clientWidth + 1) out.push('左右能滑');
              // 字叠在一起：两段字（按钮那一条贴着底边，不算）
              const tx = [...s.querySelectorAll('h2, p, input')].filter(e => e.offsetHeight && e.innerText !== '' && !e.closest('.row')).map(e => [e, e.getBoundingClientRect()]);
              tx.forEach(([e, a], i) => tx.slice(i + 1).forEach(([f, b]) => { if (!e.contains(f) && !f.contains(e) && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) out.push('字叠在一起 ' + (e.innerText || '').slice(0, 20) + ' / ' + (f.innerText || '').slice(0, 20)); }));
              s.querySelectorAll('button').forEach(e => { if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) out.push('字被切掉 ' + e.innerText); e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(), m = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (q.height < 34) out.push('太矮 ' + e.innerText + ' ' + Math.round(q.height)); if (!m || !(m === e || e.contains(m))) out.push('点不到 ' + e.innerText); });
              s.scrollTop = 0; if (/au\.|te\.|ac\.|\{\w+\}/.test(s.innerText)) out.push('漏了字 ' + s.innerText.slice(0, 80));
              // 退出、往大改：不用往下滑就看得到
              s.querySelectorAll('[data-w=out], [data-w=up]').forEach(e => { const q = e.getBoundingClientRect(), m = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (m !== e && !e.contains(m)) out.push('要往下滑才看得到 ' + e.innerText); });
              return out;
            }, sel || '#who-ui .sheet');
            if (r.length) bad.push(name + ' ' + w + '×' + h + '：' + r.join('；'));
            if (w !== 390 && /^(es|id|ja)$/.test(ui)) await t.shot('look-' + ui + '-' + name + (h < w ? '-l' : ''));
          }
        };
        await be('adult', 'child'); await show('gate'); await look('gate');
        await p.evaluate(() => { for (let i = 0; i < 5; i++) EchoWho.gateMiss(); }); await show('gate'); await look('wait');
        await be('adult', 'child'); await show('mix'); await look('low');
        await be('kid', ''); await show('ask'); await look('ask'); await tap('[data-b=adult]'); await t.wait('#who-sure'); await look('sure'); await tap('[data-w=yes]'); await t.wait('#who-fixed'); await look('fixed');
        await be('kid', 'adult', null, { plan: 'yearly' }); await show('mix'); await look('kid');
        await be('adult', '', 'child'); await show('mix'); await look('left');
        // 同意那一页（teach/start.js）：13 岁以上自己看的
        await be('adult', ''); await p.evaluate(() => { EchoWhoUI.close(); const o = JSON.parse(localStorage.getItem('echo-who')); o.consent = { self: null, parent: null }; localStorage.setItem('echo-who', JSON.stringify(o)); EchoWho.reload(); });
        p.evaluate(() => { EchoTeach.ensureAdult('cloud', () => {}); }).catch(() => {}); await p.waitForFunction(() => [...document.querySelectorAll('.te .te-in')].some(e => e.innerText.includes(EchoTeach.t('ad.agree')))); await p.waitForTimeout(500);
        await look('agree-self', '.te .te-in'); await p.evaluate(() => document.querySelectorAll('.te-cover .dim').forEach(b => b.click())); await p.waitForTimeout(400);
        // 「这里没开」「账号停住了」（account.js）
        await be('kid', ''); await p.evaluate(() => { EchoAccount.ask('talk', () => {}); }); await t.wait('#ac-shut'); await p.waitForTimeout(500); await look('shut', '#modal .sheet'); await p.evaluate(() => EchoGame.closeModal());
        // 开始页上问「谁来学？」那一步（只问这一句的时候）
        await be('adult', ''); p.evaluate(() => { TeachStart.open({ step: 'who', once: 1 }); }).catch(() => {}); await t.wait('#teach-start [data-who=adult]'); await p.waitForTimeout(600); await look('start-who', '#teach-start .te-dune');
        check(!bad.length && n === 33, ui + '：' + n + ' 次都排得下', bad);
        await t.end();
      }
    },
    async place() {
      const t = await open({ who: 'adult', saves: { '': saveOf('adult') } }), p = t.p; await t.ready();
      await p.evaluate(() => EchoPlace.sheet()); await p.waitForTimeout(300);
      let txt = await p.evaluate(() => document.querySelector('#modal').innerText); await t.shot('place-sheet');
      check(!/单元|课本/.test(txt), '能力检测那一页：成年人看不到课程单元、按课本', txt);
      await t.act('close'); await p.evaluate(() => EchoPlace.open('who')); await p.waitForTimeout(500); await t.shot('place-know');
      txt = await p.evaluate(() => document.querySelector('.pl-step').innerText);
      check(!(await t.has('#pl-who')) && !/谁在学/.test(txt) && await t.has('[data-act=plKnow]'), '开始检测：不再问「谁在学」，只问学过多少', txt);
      await t.end();
      const t2 = await open({ who: 'kid', saves: { '': saveOf('kid') } }); await t2.ready(); await t2.p.evaluate(() => EchoPlace.sheet()); await t2.p.waitForTimeout(300);
      txt = await t2.p.evaluate(() => document.querySelector('#modal').innerText); check(/课程从/.test(txt) && /按课本/.test(txt), '孩子看到的和以前一样', txt); await t2.end();
    },
  };
  for (const [k, f] of Object.entries(RUN)) {
    if (!want(k)) continue;
    console.log('\n—— ' + k + ' ——');
    try { await f(); } catch (e) { check(false, k + ' 走不下去', String((e && e.stack) || e).slice(0, 900)); for (const c of br.contexts()) { if (SHOTS) for (const p of c.pages()) await p.screenshot({ path: path.join(SHOTS, 'fail-' + k + '.png') }).catch(() => {}); await c.close().catch(() => {}); } }
  }
  await br.close(); srv.close(); cloud.close();
  console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过');
  process.exit(fails ? 1 : 0);
})();
