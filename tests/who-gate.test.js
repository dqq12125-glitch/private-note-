// 换人和家长那道关（方案 §2、§8 B 包）：node tests/who-gate.test.js   （--only=start,once,gate,course,login,low,kid,left,buy,follow,look,place  --ui=es,id  --shots=目录）
// 服务器是这里起的一个小假的：年龄、同意、删号的规矩照 cloud/src/me.js 写；真的服务器在 tests/account.test.js 里走
//   start   第一次打开：选了孩子、退回去再选大人要过关；答错换一题，错 5 次等 10 分钟，重新打开还要等；答对了才改，四个旧记号一起改
//   once    以前玩过、分不清是谁的：只问一次四个选项，第一次回答不过关，答完回首页；分得清的不问
//   gate    设置里改人：成年人改孩子、孩子改成年人各走一遍（有密码输密码，没有算题），设置里看得到「没用密码改的」那一行，设好密码才收起来
//   course  同意按人记：英语课里同意，开西语课还算；换成孩子不算；家长同意过的，换回大人不算大人的；存档里不再写同意
//   login   登录：四种人看到同一句「这个账号会记成」，写好以前不写账号；孩子要先有家长同意和密码；点「不对」往大改要过关
//   low     手机 13 岁以上、账号 13 岁以下：按孩子；能换账号；删掉重来要先过关；删完手机还记着，不会变大
//   kid     手机是孩子、账号 13 岁以上：聊天、试聊、步骤打勾都停；改小账号要过关、问两次；有会员、有加时不给改
//   left    登出了孩子账号：还按孩子，过了关才解开
//   buy     孩子账号没办家长同意：会员、加时都不能买，先出同意那一页；同意了才接着买
//   follow  13–17 和 18 岁以上互相改，账号跟着改；没连上的下次补上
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

(async () => {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;

  // ---------- 假的服务器 ----------
  const users = {}, got = []; let down = false;
  const user = (email, o) => (users[email] = Object.assign({ id: 'u' + (Object.keys(users).length + 1), email, ageGroup: null, consent: 'none', bank: 0, plan: 'free' }, users[email], o));
  const view = u => {
    const gate = u.ageGroup && !(u.ageGroup === 'child' && u.consent !== 'granted');
    return { id: u.id, email: u.email, apple: false, ageGroup: u.ageGroup, iapToken: 'tok-' + u.id, consent: { required: u.ageGroup === 'child', state: u.consent, parentEmail: u.parent || null }, features: { talk: !!gate, place: !!gate, steps: !!gate },
      speechLangs: ['en', 'es', 'ja', 'zh'], talkLangs: ['en', 'es', 'ja', 'zh'], questLangs: ['en'], tipLangs: ['en'], genLangs: ['en'], talkUse: true, ai: 'dashscope', plan: u.plan,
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
      if (p === '/v1/health') return j(200, { ok: true, talkLangs: ['en', 'es', 'ja', 'zh'], speechLangs: ['en', 'es', 'ja', 'zh'], ai: 'dashscope' });
      if (p === '/v1/auth/email/start') return j(200, { ok: true });
      if (p === '/v1/auth/email/verify') { const u = users[b.email] || user(b.email); return j(200, { token: 'T:' + b.email, me: view(u) }); }
      const u = users[(q.headers.authorization || '').replace(/^Bearer T:/, '')];
      if (!u) return j(401, { error: 'auth' });
      if (p === '/v1/auth/signout') return j(200, { ok: true });
      if (p === '/v1/me' && q.method === 'GET') return j(200, view(u));
      if (p === '/v1/me' && q.method === 'DELETE') { delete users[u.email]; return j(200, { ok: true }); }
      if (p === '/v1/me' && q.method === 'PATCH') {
        if (b.ageGroup) { if (u.ageGroup === 'child' && RANK[b.ageGroup] > 0 && u.consent !== 'granted') return j(409, { error: 'conflict', reason: 'age_locked' }); u.ageGroup = b.ageGroup; }
        return j(200, view(u));
      }
      if (p === '/v1/consent/request') { u.consent = 'pending'; u.parent = b.parentEmail; return j(200, { consent: view(u).consent }); }
      if (p === '/v1/consent') return j(200, { consent: view(u).consent, features: view(u).features });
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
    o = o || {}; got.length = 0; down = false;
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
      await t.click('[data-who=kid]');
      check((await t.who()).phone === 'kid' && await t.has('#who-gate'), '第一次选孩子：不拦；请家长设密码以前先出那道题');
      await t.shot('gate'); await t.click('#who-ui [data-w=off]'); await t.wait('[data-know=none]');
      await t.click('#teach-start .te-x, #teach-start .te-bar button'); await t.wait('[data-who=adult]');
      await t.click('[data-who=adult]'); await t.wait('#who-gate');
      check((await t.who()).phone === 'kid', '退回去再选大人：先出那道关，还没改');
      const s1 = await t.sum(false), s2 = await p.evaluate(() => document.querySelector('#who-sum').textContent), msg = await p.evaluate(() => document.querySelector('#who-msg').textContent);
      check(s1 !== s2 && msg.length > 2, '答错：说一声，换一道', { s1, s2, msg });
      for (let i = 0; i < 4; i++) await t.sum(false);
      let w = await t.who();
      check(w.left > 9.5 * 60e3 && w.left <= 10 * 60e3 && await p.evaluate(() => document.querySelector('#who-ok').disabled && [...document.querySelectorAll('#who-pad button')].every(b => b.disabled)), '错 5 次：等 10 分钟，按键都按不动', w.left);
      await t.shot('gate-wait');
      await p.reload(); await t.wait('[data-know=none]'); await p.waitForTimeout(400); await t.click('#teach-start .te-x, #teach-start .te-bar button'); await t.wait('[data-who=adult]');
      await t.click('[data-who=adult]'); await t.wait('#who-gate');
      check(await p.evaluate(() => document.querySelector('#who-ok').disabled) && (await t.who()).left > 9 * 60e3, '关掉重开：还要等');
      check(await p.evaluate(() => EchoBack()) !== false && !(await t.has('#who-ui')) && await t.has('[data-who=adult]') && (await t.who()).phone === 'kid', '返回键关掉这一页，人没变，还在「谁来学？」');
      await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('echo-who')); o.gate.until = Date.now() - 1; localStorage.setItem('echo-who', JSON.stringify(o)); EchoWho.reload(); });
      await t.click('[data-who=adult]'); await t.sum(true); await t.wait('[data-know=none]');
      w = await t.who();
      check(w.phone === 'adult' && w.log.slice(-1)[0].how === 'gate' && w.left === 0, '等够了、答对了：改成 18 岁以上，记着是用那道题改的', w);
      const m = await marks(p); check(JSON.stringify(m) === JSON.stringify(['adult', 'open', 'adult', 'open', false]), '四个旧记号一起改了，没有替他写同意', m);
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
      await t.click('[data-who=adult]'); await t.ready();
      w = await t.who(); check(w.phone === 'adult' && w.log[0].how === 'first' && !(await t.has('#who-ui')) && !(await t.has('#teach-start')), '第一次回答不过关，直接到首页', w);
      check(await p.evaluate(() => EchoTeach.S.teach.step === 'done' && !!EchoTeach.S.teach.done['1.1']), '学到哪儿没动');
      await p.reload(); await t.ready(); check(!(await t.has('#teach-start')), '再打开不再问');
      await t.end();
      t = await open({ saves: { '': saveOf('teen') } }); await t.ready();
      check((await t.who()).phone === 'teen' && !(await t.has('#teach-start')), '写着 13–17 的老存档：认得，不问'); await t.end();
    },
    async gate() {
      const t = await open({ who: 'adult', saves: { '': saveOf('adult'), es: saveOf('adult') } }), p = t.p; await t.ready(); await t.agree();
      await t.act('settings'); await t.wait('#set-learner'); await t.click('#set-learner [data-m=kid]');
      let w = await t.who();
      check(w.phone === 'kid' && !w.agreed && !!w.c.self, '成年人改孩子：不拦，马上改；他自己按过的同意不算数了', w);
      await t.wait('.te'); await p.waitForTimeout(500); await t.shot('agree-parent');
      check(await p.evaluate(() => [...document.querySelectorAll('.te')].some(e => e.innerText.includes(EchoTeach.t('ad.kid')))), '接着出给家长看的那一页');
      await t.yes(); check(!(await t.who()).agreed, '点了同意还不算：要等家长密码');
      await t.sum(true); await t.pin('2468', true); await p.waitForTimeout(400);
      w = await t.who(); check(w.agreed && w.c.parent && !w.log.some(x => x.how === 'gate'), '算完题、设好密码：家长的同意记下了', w);
      const k = await kept(p); check(k.length === 2 && k.every(x => / kid kid child kid false$/.test(x)), '两门课的存档都改成孩子，存档里不写同意', k);
      // 有密码：输密码改大
      await t.act('close'); await t.act('settings'); await t.wait('#set-learner'); await t.click('#set-learner [data-m=adult]');
      check(await t.has('#modal .pin') && !(await t.has('#who-gate')) && (await t.who()).phone === 'kid', '孩子改大、设过密码：输密码，不是算题');
      await t.pin('1111'); check((await t.who()).phone === 'kid', '密码不对：没改');
      await t.pin('2468'); await p.waitForTimeout(200); w = await t.who();
      check(w.phone === 'adult' && w.log.slice(-1)[0].how === 'pin' && w.agreed, '密码对了：改成 18 岁以上，他自己以前的同意还算', w);
      await t.end();
      // 没密码：算题改大，设置里留一行
      const t2 = await open({ who: 'kid', saves: { '': saveOf('kid') } }), q = t2.p; await t2.ready();
      await t2.act('settings'); await t2.wait('#set-learner'); await t2.click('#set-learner [data-m=teen]'); await t2.sum(true); await q.waitForTimeout(300);
      await t2.act('settings'); await t2.wait('#set-learner'); const txt = () => q.evaluate(() => document.querySelector('#modal').innerText);
      w = await t2.who(); const line = await q.evaluate(() => EchoI18n.t('au.up.log', { d: '#', a: EchoWhoUI.name('teen') }).split('#').pop());
      check(w.phone === 'teen' && !w.agreed && (await txt()).includes(line), '没设密码改大：设置里看得到那一行「' + line + '」', w);
      await t2.shot('settings-log');
      await t2.end();
      // 壳里有原生的计数（G 包加在 PinGuard 里）：它说还要等就还要等，网页这边没记着、改过系统时间都不管用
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
      check(own.includes(await p.evaluate(() => EchoTeach.t('ad.age'))) && own.includes(await p.evaluate(() => EchoTeach.t('who.q'))), '13 岁以上看自己的那一页：写着本人已满 13 岁，下面有「谁来学？」可以改');
      await t.yes(); check((await t.who()).agreed, '英语课里同意了');
      await t.wait('#ac-signin').catch(() => {}); check(await t.has('#ac-signin'), '同意以后接着出登录那一页');
      const go = async l => { await p.evaluate(l => { if (l) localStorage.setItem('echo-course', l); else localStorage.removeItem('echo-course'); }, l); await p.goto(t.url); await t.ready(); };
      await go('es'); check(await p.evaluate(() => EchoTeach.lang) === 'es' && (await t.who()).agreed && !(await p.evaluate(() => EchoTeach.held())), '换到西语课：同意还算，不再问');
      await p.evaluate(() => EchoWho.set('kid')); check(!(await t.who()).agreed && await p.evaluate(() => EchoTeach.held()), '西语课里改成孩子：大人按过的不算');
      await go(''); check((await t.who()).phone === 'kid' && !(await t.who()).agreed && await p.evaluate(() => EchoTeach.held()), '回到英语课：也是孩子，也不算');
      await p.evaluate(() => EchoWho.agree(EchoSetup.docV(), { of: 'parent' })); await go('es'); check((await t.who()).agreed, '家长同意过：两门课都算');
      check(await p.evaluate(() => EchoWho.set('adult', { how: 'gate' })) && !(await t.who()).agreed, '用那道题改大：家长替孩子的不算他的，他以前按过的也要重新看一遍');
      const k = await kept(p); check(k.every(x => / false$/.test(x)), '存档里一直没有写同意', k);
      await t.end();
    },
    async login() {
      let t = await open({ who: 'adult', saves: { '': saveOf('adult') } }), p = t.p; await t.ready(); await t.agree();
      await p.evaluate(() => EchoAccount.signInSheet()); await t.signIn('a1@example.test'); await t.wait('#who-acc'); await t.shot('acc');
      let txt = await p.evaluate(() => document.querySelector('#who-acc').innerText);
      check(txt.includes('这个账号会记成：18 岁或以上。对吗？') && !/同意|买/.test(txt) && users['a1@example.test'].ageGroup === null, '登录好：只问一句，不提同意和买东西；还没写进账号', txt);
      await t.click('[data-w=yes]'); await p.waitForFunction(() => !document.querySelector('#who-ui')); await p.waitForTimeout(200);
      check(users['a1@example.test'].ageGroup === 'adult' && hits('PATCH', '/me').length === 1 && !(await t.has('#ac-age')), '点「对」：写进账号，不再出老的三个按钮'); await t.end();
      // 从「我的 → 账号和会员」进来的：登录完要停在他点的那一页（收尾那一下别把刚打开的也关掉）
      t = await open({ who: 'adult', saves: { '': saveOf('adult') } }); p = t.p; await t.ready();
      p.evaluate(() => { EchoTeach.ensureAdult('cloud', () => { window.__n = (window.__n || 0) + 1; EchoAccount.accountSheet(); }); }).catch(() => {}); await t.wait('.te'); await p.waitForTimeout(500); await t.yes();
      await t.signIn('a3@example.test'); await t.wait('#who-acc'); await t.click('[data-w=yes]'); await p.waitForFunction(() => !document.querySelector('#who-ui')); await p.waitForTimeout(900);
      check(await p.evaluate(() => window.__n === 1 && !!document.querySelector('#ac-account') && !document.querySelector('#modal').hidden), '登录完停在「账号」那一页'); await t.end();
      // 要聊天、登上去才知道账号是 13 岁以下的，点「以后再说」：停在首页，不接着进孩子那一页聊天
      user('c9@example.test', { ageGroup: 'child', consent: 'granted' }); t = await open({ who: 'adult', saves: { '': saveOf('adult') } }); p = t.p; await t.ready(); await t.agree();
      p.evaluate(() => { EchoTeach.ensureAdult('chat', () => { window.__ok = 1; }); }).catch(() => {}); await t.signIn('c9@example.test'); await t.wait('#who-low'); await t.click('#who-low [data-w=off]'); await p.waitForTimeout(900);
      check(!(await p.evaluate(() => window.__ok)) && !(await t.has('#who-ui')) && (await t.who()).mix === 'low', '账号更小、点「以后再说」：不接着进聊天'); await t.end();
      // 孩子：同意、密码、登录、一句话、存好以后才说家长要同意
      t = await open({ who: 'kid', saves: { '': saveOf('kid') } }); p = t.p; await t.ready();
      await p.evaluate(() => { EchoTeach.ensureAdult('chat', () => { window.__ok = 1; }); }); await t.wait('.te'); await p.waitForTimeout(500);
      await t.yes(); await t.sum(true); await t.pin('2468', true); await t.wait('#ac-signin');
      check(!got.some(x => x.p !== '/v1/health') || got.every(x => /health|consent/.test(x.p)), '登录以前什么都没发给服务器', got.map(x => x.m + x.p));
      await t.signIn('k1@example.test'); await t.wait('#who-acc'); await t.shot('acc-kid');
      txt = await p.evaluate(() => document.querySelector('#who-acc').innerText); check(txt.includes('这个账号会记成：13 岁以下') && !/同意|买/.test(txt), '孩子看到的是同一句', txt);
      await t.click('[data-w=no]'); await t.wait('#who-ask'); await t.shot('ask'); await t.click('#who-ask [data-b=adult]'); await t.wait('#modal .pin');
      check((await t.who()).phone === 'kid', '点「不对」再往大选：先过关（刚设过密码，所以输密码）'); await t.click('#modal .pin [data-act=close], #modal [data-act=close]'); await t.wait('#who-ask'); await t.click('#who-ask [data-b=kid]');
      await t.wait('#who-acc'); await t.click('[data-w=yes]'); await t.wait('#who-acc-done'); await t.shot('acc-done');
      check(users['k1@example.test'].ageGroup === 'child' && /家长先同意/.test(await p.evaluate(() => document.querySelector('#who-acc-done').innerText)), '存好以后才说：聊天、买东西要家长先同意');
      await t.click('#who-acc-done [data-w=ok]'); await t.end();
    },
    async low() {
      user('c1@example.test', { ageGroup: 'child' });
      const t = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'c1@example.test' }), p = t.p; await t.ready();
      let w = await t.who(); check(w.phone === 'adult' && w.aud === 'child' && w.mix === 'low', '手机 18 岁以上、账号 13 岁以下：按孩子', w);
      await p.evaluate(() => EchoAccount.accountSheet()); await t.wait('#ac-mix'); await t.shot('account-low'); await t.click('#ac-mix'); await t.wait('#who-low'); await t.shot('low');
      let txt = await p.evaluate(() => document.querySelector('#who-low').innerText);
      check(txt.includes('18 岁或以上') && await t.has('[data-w=other]') && await t.has('[data-w=up]') && !(await t.has('[data-w=del]')), '说清楚；有「换一个账号」「请家长来」；还看不到删号重来', txt);
      // 换一个账号
      await t.click('[data-w=other]'); await t.wait('.te'); await p.waitForTimeout(500);
      check(await p.evaluate(() => [...document.querySelectorAll('.te')].some(e => e.innerText.includes(EchoTeach.t('ad.age')))), '换账号：他自己还没同意过，先看 13 岁以上那一页（不是请家长）');
      await t.yes(); await t.signIn('a2@example.test'); await t.wait('#who-ask'); await t.shot('ask-note');
      check((await t.who()).mix === 'left', '新账号还没写年龄：重新问四个选项，说清楚为什么'); await t.click('#who-ask [data-b=adult]'); await t.sum(true);
      await t.wait('#who-acc'); await t.click('[data-w=yes]'); await p.waitForFunction(() => !document.querySelector('#who-ui')); await p.waitForTimeout(300);
      w = await t.who(); check(w.aud === 'adult' && !w.mix && w.agreed && users['a2@example.test'].ageGroup === 'adult' && users['c1@example.test'].ageGroup === 'child', '换好了：是成年人，刚才的同意也记下了；原来那个账号没动', w);
      check(hits('POST', '/auth/signout').length === 1, '原来那个账号退出了');
      await t.end();
      // 过了关，删掉重来
      const t2 = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'c1@example.test' }), q = t2.p; await t2.ready();
      await q.evaluate(() => EchoWhoUI.mix(() => {}, () => {})); await t2.wait('#who-low'); await t2.click('[data-w=up]'); await t2.sum(true); await t2.wait('#who-low [data-w=del]'); await t2.shot('low-up');
      await t2.click('[data-w=del]'); await t2.wait('#ac-delete'); await t2.click('[data-act=ac_delete_next]'); await t2.click('[data-act=ac_delete_go]'); await t2.wait('#ac-deleted');
      w = await t2.who(); check(!users['c1@example.test'] && w.aud === 'child' && w.mix === 'left' && w.phone === 'adult', '删得掉；删完手机还记着登录过孩子账号，不会因为删号变成大人', w);
      await t2.end();
    },
    async kid() {
      user('p1@example.test', { ageGroup: 'adult' });
      const t = await open({ who: 'kid', saves: { '': saveOf('kid') }, email: 'p1@example.test' }), p = t.p; await t.ready();
      await p.evaluate(() => EchoWho.agree(EchoSetup.docV(), { of: 'parent' })); got.length = 0;
      check(await p.evaluate(() => EchoAccount.need('talk')) === 'mix', '孩子的手机登着大人的账号：不能聊天');
      const r = await p.evaluate(async () => [(await EchoAccount.post('/steps', { x: 1 })).status, (await EchoAccount.post('/place', { x: 1 })).status]);
      check(r.join() === '403,403' && !hits('POST', '/steps').length && !hits('POST', '/place').length, '试聊、步骤打勾都没发出去', { r, got });
      await p.evaluate(() => EchoAccount.ask('talk', () => {})); await t.wait('#who-kid'); await t.shot('kid');
      check(await t.has('[data-w=other]') && await t.has('[data-w=up]') && !(await t.has('[data-w=go]')), '大按钮「换一个账号」，改这个账号要先请家长来');
      await t.click('[data-w=up]'); await t.sum(true); await t.wait('[data-w=go]'); await t.shot('kid-up'); await t.click('[data-w=go]'); await t.wait('[data-w=sure]'); await t.shot('kid-sure');
      check(users['p1@example.test'].ageGroup === 'adult', '过了关还要再问一次，这时候还没改');
      await t.click('[data-w=sure]'); await p.waitForFunction(() => !document.querySelector('#who-ui')); await p.waitForTimeout(300);
      check(users['p1@example.test'].ageGroup === 'child' && await p.evaluate(() => EchoAccount.need('talk')) === 'parent', '改好了：下一步是请家长邮件同意', await p.evaluate(() => EchoAccount.need('talk')));
      await t.end();
      for (const [n, o] of [['会员', { ageGroup: 'adult', plan: 'yearly' }], ['没用完的加时', { ageGroup: 'adult', bank: 1200 }]]) {
        user('p2@example.test', Object.assign({ plan: 'free', bank: 0 }, o));
        const t2 = await open({ who: 'kid', saves: { '': saveOf('kid') }, email: 'p2@example.test' }); await t2.ready();
        await t2.p.evaluate(() => EchoWhoUI.mix(() => {}, () => {})); await t2.wait('#who-kid');
        check(!(await t2.has('[data-w=up]')) && await t2.has('[data-w=other]'), '账号有' + n + '：不给改成 13 岁以下'); await t2.end();
      }
    },
    async left() {
      const t = await open({ who: 'adult', acc: 'child', saves: { '': saveOf('adult') } }), p = t.p; await t.ready();
      let w = await t.who(); check(w.aud === 'child' && w.mix === 'left', '登出了孩子账号：还按孩子', w);
      p.evaluate(() => { EchoTeach.ensureAdult('chat', () => { window.__ok = 1; }); }).catch(() => {}); await t.wait('#who-left'); await t.shot('left');
      await t.click('[data-w=up]'); await t.sum(true); await p.waitForTimeout(300); w = await t.who();
      check(w.aud === 'adult' && !w.mix, '过了关：解开了', w);
      await t.wait('.te'); check(await p.evaluate(() => [...document.querySelectorAll('.te')].some(e => e.innerText.includes(EchoTeach.t('ad.age')))), '接着往下走：他自己的同意那一页');
      await t.end();
    },
    async buy() {
      user('c2@example.test', { ageGroup: 'child' });
      const t = await open({ who: 'kid', saves: { '': saveOf('kid') }, email: 'c2@example.test', native: { pin: '1234' } }), p = t.p; await t.ready();
      await p.evaluate(() => EchoWho.agree(EchoSetup.docV(), { of: 'parent' }));
      await p.evaluate(() => EchoAccount.memberSheet()); await t.wait('[data-act=ac_buy]'); await t.click('[data-act=ac_buy]'); await t.wait('#ac-consent'); await t.shot('buy-first');
      const calls = () => p.evaluate(() => window.__fakeNative.calls.filter(c => c === 'iapBuy').length);
      check(await t.has('#ac-first') && await calls() === 0 && !(await t.has('#modal .pin')), '孩子账号没办同意：买会员先出家长同意那一页，没有叫商店');
      await t.act('close'); await p.evaluate(() => EchoAccount.memberSheet('packs')); await p.waitForTimeout(300);
      if (await t.has('[data-act=ac_pack]')) { await t.click('[data-act=ac_pack]'); check(await t.has('#ac-first') && await calls() === 0, '买加时也一样'); } else check(false, '会员页里没有加时');
      await p.fill('#ac-parent', 'mum@example.test'); await t.click('[data-act=ac_consent_send]'); users['c2@example.test'].consent = 'granted';
      await t.click('[data-act=ac_consent_check]'); await t.wait('#modal .pin'); check(await calls() === 0, '家长同意了：接着买，还是先输家长密码');
      await t.pin('1234'); await p.waitForFunction(() => window.__fakeNative.calls.includes('iapBuy'), null, { timeout: 8000 }).catch(() => {});
      check(await calls() === 1, '密码对了才叫商店'); await t.end();
      // 手机里那份还写着「家长同意过」，其实家长刚撤回：付款以前再看一次服务器
      user('c3@example.test', { ageGroup: 'child', consent: 'granted' });
      const t3 = await open({ who: 'kid', saves: { '': saveOf('kid') }, email: 'c3@example.test', native: { pin: '1234' } }), q = t3.p; await t3.ready();
      await q.evaluate(() => EchoWho.agree(EchoSetup.docV(), { of: 'parent' })); await q.evaluate(() => EchoAccount.memberSheet()); await t3.wait('[data-act=ac_buy]'); await q.waitForTimeout(600);
      users['c3@example.test'].consent = 'revoked'; await t3.click('[data-act=ac_buy]'); await t3.pin('1234'); await t3.wait('#ac-consent');
      check(await t3.has('#ac-first') && await q.evaluate(() => !window.__fakeNative.calls.includes('iapBuy')), '家长刚撤回、手机还不知道：输对密码也不叫商店，先出家长同意那一页'); await t3.end();
    },
    async follow() {
      user('f1@example.test', { ageGroup: 'adult' });
      const t = await open({ who: 'adult', saves: { '': saveOf('adult') }, email: 'f1@example.test' }), p = t.p; await t.ready(); await t.agree(); await p.waitForTimeout(300);
      await p.evaluate(() => EchoWho.set('teen')); await p.waitForTimeout(500);
      check(!(await t.who()).agreed && users['f1@example.test'].ageGroup === 'adult', '18 岁以上改成 13–17：成年人按过的同意不算青少年的，他自己同意以前年龄也不发出去');
      p.evaluate(() => { EchoTeach.ensureAdult('cloud', () => {}); }).catch(() => {}); await t.wait('.te'); await p.waitForTimeout(500); await t.yes(); await p.waitForTimeout(900);
      check(users['f1@example.test'].ageGroup === 'teen' && !(await t.has('#who-ui')), '他同意了：账号跟着改成 13–17');
      down = true; await p.evaluate(() => EchoWho.set('adult')); await p.waitForTimeout(600); down = false;
      check(users['f1@example.test'].ageGroup === 'teen' && (await t.who()).aud === 'teen', '没连上：先记着，按小的算');
      await p.reload(); await t.ready(); await p.waitForTimeout(1200);
      check(users['f1@example.test'].ageGroup === 'adult' && (await t.who()).aud === 'adult', '下次打开补上了', await t.who());
      await p.evaluate(() => EchoWho.set('kid')); await p.waitForTimeout(500);
      check(users['f1@example.test'].ageGroup === 'adult' && (await t.who()).mix === 'kid', '改成孩子：账号先不动（改小了就改不回来）'); await t.end();
      // 办过家长同意的孩子账号：输密码改大跟着改，算题改大不跟
      for (const [how, ok] of [['pin', true], ['gate', false]]) {
        user('f2@example.test', { ageGroup: 'child', consent: 'granted' });
        const t2 = await open({ who: 'kid', saves: { '': saveOf('kid') }, email: 'f2@example.test' }), q = t2.p; await t2.ready(); await t2.agree(); await q.waitForTimeout(300);
        await q.evaluate(how => EchoWho.set('teen', { how }), how); await q.waitForTimeout(600);
        check((users['f2@example.test'].ageGroup === 'teen') === ok && (await t2.has('#who-low')) === !ok, how === 'pin' ? '办过家长同意、输密码改大：账号跟着改' : '用那道题改大：只改手机，账号不动，出一页说清楚', { a: users['f2@example.test'].ageGroup });
        await t2.end();
      }
    },
    async look() {
      for (const ui of Object.keys(LOCALE)) {
        if (arg('ui') && !arg('ui').split(',').includes(ui)) continue;
        user('l1@example.test', { ageGroup: 'child', consent: 'none' });
        const t = await open({ ui, who: 'adult', course: ui === 'en' ? 'es' : 'en', saves: { [ui === 'en' ? 'es' : '']: saveOf('adult') }, email: 'l1@example.test', native: {} }), p = t.p, bad = []; await t.ready(); let n = 0;
        if (await p.evaluate(() => EchoI18n.lang()) !== ui) bad.push('界面语言不是 ' + ui + '，是 ' + await p.evaluate(() => EchoI18n.lang()));
        // 换成这种样子：手机上是谁、账号写着谁（null = 账号里没写，'' = 没登录）、上一个账号是谁
        const be = (who, age, acc) => p.evaluate(([box, me, tok]) => { localStorage.setItem('echo-who', box); if (tok) { localStorage.setItem('echo-cloud-token', tok); localStorage.setItem('echo-cloud-me', me); } else { localStorage.removeItem('echo-cloud-token'); localStorage.removeItem('echo-cloud-me'); } EchoWho.reload(); },
          [WHO.box(who, { acc, agreed: '2026-12-22.1' }), JSON.stringify(view(Object.assign(users['l1@example.test'], { ageGroup: age || null }))), age === '' ? '' : 'T:l1@example.test']);
        const tap = x => p.evaluate(x => { document.querySelector('#who-ui ' + x).click(); }, x);   // 这一段只看排得下，直接点，不等画面停稳
        const calc = () => p.evaluate(() => { const m = /(\d+) × (\d+)/.exec(document.querySelector('#who-sum').textContent); for (const d of String(m[1] * m[2])) document.querySelector('#who-pad [data-k="' + d + '"]').click(); document.querySelector('#who-ok').click(); });
        const show = f => p.evaluate(f => { EchoWhoUI.close(); if (f === 'mix') EchoWhoUI.mix(() => {}, () => {}); else if (f === 'gate') EchoWhoUI.gate('account', () => {}, () => {}); else EchoWhoUI.account(() => {}, () => {}); }, f);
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
              // 换账号、请家长来：不用往下滑就看得到
              s.querySelectorAll('[data-w=other], [data-w=up]').forEach(e => { const q = e.getBoundingClientRect(), m = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (m !== e && !e.contains(m)) out.push('要往下滑才看得到 ' + e.innerText); });
              return out;
            }, sel || '#who-ui .sheet');
            if (r.length) bad.push(name + ' ' + w + '×' + h + '：' + r.join('；'));
            if (w !== 390 && /^(es|id|ja)$/.test(ui)) await t.shot('look-' + ui + '-' + name + (h < w ? '-l' : ''));
          }
        };
        await be('adult', 'child'); await show('gate'); await look('gate');
        await p.evaluate(() => { for (let i = 0; i < 5; i++) EchoWho.gateMiss(); }); await show('gate'); await look('wait');
        await be('adult', 'child'); await show('mix'); await look('low'); await tap('[data-w=up]'); await calc(); await t.wait('#who-low'); await look('low-up');
        await be('adult', null, 'child'); await show('acc'); await look('ask');
        await be('kid', null); await show('acc'); await look('acc'); await tap('[data-w=yes]'); await t.wait('#who-acc-done'); await look('acc-done');
        await be('kid', 'adult'); await show('mix'); await look('kid'); await tap('[data-w=up]'); await calc(); await t.wait('[data-w=go]'); await look('kid-up'); await tap('[data-w=go]'); await t.wait('[data-w=sure]'); await look('kid-sure');
        await be('adult', '', 'child'); await show('mix'); await look('left');
        // 同意那一页（teach/start.js）：13 岁以上自己看的（多一行「谁来学？」）、请家长看的
        for (const [who, name] of [['adult', 'agree-self'], ['kid', 'agree-parent']]) {
          await be(who, ''); await p.evaluate(() => { EchoWhoUI.close(); const o = JSON.parse(localStorage.getItem('echo-who')); o.consent = { self: null, parent: null }; localStorage.setItem('echo-who', JSON.stringify(o)); EchoWho.reload(); });
          p.evaluate(() => { EchoTeach.ensureAdult('cloud', () => {}); }).catch(() => {}); await p.waitForFunction(() => [...document.querySelectorAll('.te .te-in')].some(e => e.innerText.includes(EchoTeach.t('ad.agree')))); await p.waitForTimeout(500);
          await look(name, '.te .te-in'); await p.evaluate(() => document.querySelectorAll('.te-cover .dim').forEach(b => b.click())); await p.waitForTimeout(400);
        }
        // 孩子账号买东西：先出家长同意那一页（account.js）
        await be('kid', 'child', 'l1@example.test'); await p.evaluate(() => { EchoWhoUI.close(); return EchoAccount.refresh ? EchoAccount.refresh() : 0; }); await p.evaluate(() => EchoAccount.memberSheet()); await t.wait('[data-act=ac_buy]');
        await p.evaluate(() => document.querySelector('[data-act=ac_buy]').click()); await t.wait('#ac-consent'); await p.waitForTimeout(500); await look('buy-first', '#modal .sheet');
        // 信发出去了、等家长按的那一页
        users['l1@example.test'].consent = 'pending'; await p.evaluate(() => EchoAccount.refresh()); await p.evaluate(() => { EchoGame.closeModal(); EchoAccount.memberSheet(); }); await t.wait('[data-act=ac_buy]');
        await p.evaluate(() => document.querySelector('[data-act=ac_buy]').click()); await t.wait('[data-act=ac_consent_check]'); await p.waitForTimeout(500); await look('buy-wait', '#modal .sheet'); users['l1@example.test'].consent = 'none'; await p.evaluate(() => EchoGame.closeModal());
        // 开始页上问「谁来学？」那一步（只问这一句的时候）
        await be('adult', ''); p.evaluate(() => { TeachStart.open({ step: 'who', once: 1 }); }).catch(() => {}); await t.wait('#teach-start [data-who=adult]'); await p.waitForTimeout(600); await look('start-who', '#teach-start .te-dune');
        check(!bad.length && n === 48, ui + '：' + n + ' 次都排得下', bad);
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
