// 大地图上的支线委托按「谁在用」分（who.js + talk.js 的 quests() + world.js 的 QL()）：node tests/who-quests.test.js   （--only=list,press,chat,swap  --shots=目录）
// 小孩托的七条不给成年人。2026-12-25 漏过一次：talk.js 拦了，大地图没有跟着挑——成年人还看得见小孩头上的「?」，
// 走过去点「用英语帮 TA」什么都不发生。这里走公开版的真页面，一座岛一座岛地看、一个「?」一个「?」地点：
//   list    成年人：小孩托的七条头上没有「?」、委托本里也没有，学校运动会（q3-fair）排在能接的最后，q2-farm 不用先做 q2-photo；
//           青少年：26 条都在，q2-farm 还是要先做 q2-photo；孩子没有 AI 聊天（美国的规矩，2026-12-25）：一个「?」都没有，委托本是空的
//   press   凡是头上有「?」的：走到旁边按 A，听完选「用英语帮 TA」，一定弹出东西（还没同意：同意那一页）——没有按了没反应的；
//   chat    同意过、登录了的成年人：点了就是聊天界面
//   swap    同一次打开里换人（孩子 → 成年人 → 孩子）：头上的「?」和委托的单子一两秒里跟着变，不用离开这座岛
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..');
global.window = global.window || global;
const Q = require('../quests.js').list, HOMES = require('../homes.js');
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').slice(n.length + 3);
const ONLY = arg('only').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k), SHOTS = arg('shots');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const check = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 1200))); if (!c) fails++; return c; };
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg', mp3: 'audio/mpeg', m4a: 'audio/mp4' };

// 该是什么样：照规矩写死在这里，不从 talk.js / world.js 里算（不然两边一起错就看不出来）
const KIDS7 = ['q1-bag', 'q2-photo', 'q3-way', 'q4-maths', 'q5-club', 'q10-share', 'q12-dream'], ALL = Q.map(q => q.id), LAST = 'q3-fair';
const child = who => who === 'kid' || who === 'small', listOf = who => (child(who) ? [] : who === 'adult' ? ALL.filter(id => !KIDS7.includes(id)) : ALL);
const lockedOf = who => (child(who) ? [] : who === 'adult' ? ['q0-visitor'] : ['q0-visitor', 'q2-farm']);   // 徽章拿齐、一条都没做的时候，还不能接的（要先做另一条）
const NAME = { adult: '成年人', teen: '13–17 岁', kid: '9–12 岁', small: '6–8 岁' }, PEOPLE = ['adult', 'teen', 'kid', 'small'];
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const TOWNS = [...new Set(Q.map(q => q.map))];

// 十三座岛都到过、徽章拿齐、剧情都看过的存档：地图上只剩委托。冒险时间关着：不然晚上 21:30 以后跑，孩子那几段会被「该睡觉啦」拦在外面
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), TODAY = ymd(new Date());
const Z = [...Array(13).keys()], FLAGS = {};
['intro', 'mom', 'starter', 'expshare', 'z1intro'].forEach(k => { FLAGS['s:' + k] = 1; });
Z.forEach(i => ['ch' + i, 'c' + i + 'intro', 'f' + i + 'in', 'w' + i + 'in', 'a' + i + 'in', 'rival' + i].forEach(k => { FLAGS['s:' + k] = 1; }));
const HEARD = Object.fromEntries(Object.keys(HOMES.CLUE).concat(Object.values(HOMES.STAND).flat().map(r => r[0])).map(id => [id, TODAY]));
const save = who => WHO.save({
  v: 1, seenIntro: true, micCheck: TODAY, coins: 100, player: { gender: 'girl', name: 'Coco' },
  settings: { track: 'level', tts: 'online', mode: 'self', sfx: false, music: 'off', gfx: '2d', gate: false, limit: { on: false }, pin: '1234', ui: 'zh', guide: false },
  place: { lang: 'en', lv: 0, talk: 0 }, teach: { v: 1, own: {}, k: {}, done: { '1.1': { a: 1, b: 1, u: 1 } }, talks: {}, step: 'done', know: 'none' },
  mon: { v: 2, box: [{ uid: 'a', sp: 'emberpup', lv: 60, xp: 0 }], team: ['a'], dex: { emberpup: 'caught' }, balls: 5, potions: 3, bag: {}, badges: Object.fromEntries(Z.map(i => [i, 1])) },
  world: { v: 3, started: true, map: 't0', x: 10, y: 17, dir: 'up', arrive: null, visited: Object.fromEntries(Z.map(i => [i, 1])), flags: FLAGS, daily: {}, homes: { clue: HEARD }, repel: 99999 },
}, who);

(async () => {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  // 假的服务器：只认一个登录好的成年人；聊天那条长连接不接（这里只看聊天界面开不开，不真的聊）
  const ME = { id: 'u1', email: 'a@x.com', apple: false, ageGroup: 'adult', iapToken: 't', consent: { required: false, state: 'none', parentEmail: null }, features: { talk: true, place: true, steps: true },
    speechLangs: ['en'], talkLangs: ['en'], questLangs: ['en'], tipLangs: ['en'], genLangs: ['en'], talkUse: true, ai: 'dashscope', plan: 'free', subscription: null,
    quota: { talk: { limitSec: 300, usedSec: 0, leftSec: 300 }, bank: { leftSec: 0 } }, plans: { free: { talkMin: 5 }, monthly: { talkMin: 30 }, yearly: { talkMin: 30 } }, packs: [] };
  const cloud = http.createServer((q, r) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
    const u = q.url.split('?')[0], j = (st, o) => { r.writeHead(st, Object.assign({ 'Content-Type': 'application/json' }, cors)); r.end(JSON.stringify(o)); };
    if (u === '/v1/health') return j(200, { ok: true, here: { shut: { child: ['*'], teen: [], adult: [] }, why: { teen: '', adult: '' }, adult: 'self', ask: false }, talkLangs: ['en'], speechLangs: ['en'], questLangs: ['en'], ai: 'dashscope' });
    if (u === '/v1/me' && /T:a@x\.com$/.test(q.headers.authorization || '')) return j(200, ME);
    return j(/^\/v1\/me/.test(u) ? 401 : 404, { error: 'none' });
  });
  await new Promise(r => cloud.listen(0, '127.0.0.1', r));
  const far = 'http://127.0.0.1:' + cloud.address().port;
  const br = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));

  // 公开版，进到大地图里。o.signed：同意过、登录好了
  async function open(who, o) {
    o = o || {};
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(60000); p.setDefaultNavigationTimeout(90000); p.on('pageerror', e => errs.push(e.message));
    const put = { 'echo-island-v1': JSON.stringify(save(who)), 'echo-who': WHO.box(who) };
    if (o.signed) { put['echo-cloud-token'] = 'T:a@x.com'; put['echo-cloud-me'] = JSON.stringify(ME); }
    await ctx.addInitScript(put => { try { if (localStorage.getItem('__put')) return; localStorage.setItem('__put', '1'); Object.entries(put).forEach(([k, v]) => localStorage.setItem(k, v)); } catch (e) { /* about:blank */ } }, put);
    await p.goto(base + '/index.html?teach=1&edition=sales&art=proc&cloud=' + encodeURIComponent(far));
    await p.waitForFunction(() => window.EchoGame && EchoGame.S && window.EchoTalk && window.EchoWorld && window.QUESTS && !document.querySelector('#home').hidden && document.querySelector('#home').innerText.trim());
    if (o.signed) await WHO.agree(p);
    const t = { p, who };
    t.act = a => p.evaluate(a => { const b = document.createElement('button'); b.dataset.act = a; document.body.appendChild(b); b.click(); b.remove(); }, a);
    await t.act('wEnter');
    // 记下每一帧画了什么（谁头上有「?」）：看的是真的交给画面的那一份
    await p.waitForFunction(() => { try { const d = EchoWorld._debug(); if (!d.R || !d.M) return false; if (!d.R._wq) { d.R._wq = 1; const od = d.R.draw; d.R.draw = function (now, V) { window.__V = V; return od.call(this, now, V); }; } return !!window.__V; } catch (e) { return false; } });
    // 没有人在说话、没有在换地图、上面没盖着弹窗；有剧情就按完
    t.calm = () => p.evaluate(async () => {
      const W = ms => new Promise(r => setTimeout(r, ms));
      for (let i = 0, ok = 0; i < 400 && ok < 3; i++) {
        const d = EchoWorld._debug(), m = document.querySelector('#modal:not([hidden]), .modal:not([hidden])');
        if (d.dlg) { const b = [...document.querySelectorAll('#w-dlg [data-act=wPick], #w-dlg [data-act=wSelfDone], #w-dlg [data-act=wSkip]')].filter(e => e.getClientRects().length); (b.length ? b[b.length - 1] : document.querySelector('#world [data-act=wA].ba')).click(); ok = 0; }
        else if (m && m.getClientRects().length) { EchoGame.closeModal(); ok = 0; }
        else ok = d.busy ? 0 : ok + 1;
        await W(60);
      }
      const d = EchoWorld._debug(); return !d.dlg && !d.busy;
    });
    t.go = async id => {
      await t.calm();
      if (await p.evaluate(id => EchoWorld._debug().M.id !== id, id)) await p.evaluate(id => { EchoWorld._debug().goMap(id); }, id);
      await p.waitForFunction(id => EchoWorld._debug().M.id === id, id);
      if (!await t.calm()) throw new Error(who + ' 到了 ' + id + '，剧情一直没按完：' + await p.evaluate(() => { const d = EchoWorld._debug(); return JSON.stringify({ busy: d.busy, dlg: (document.querySelector('#w-dlg') || {}).innerText, 弹窗: (document.querySelector('#modal') || {}).innerText }).slice(0, 400); }));
    };
    // 这张地图上谁头上有「?」→ 是哪几条委托（多等两帧，画面上的才算）
    t.marks = () => p.evaluate(async () => {
      window.__V = null; for (let i = 0; i < 100 && !window.__V; i++) await new Promise(r => setTimeout(r, 30));
      const V = window.__V; return V.npcs.filter(x => x.quest).map(x => { const q = QUESTS.list.find(q => q.map === V.map.id && String(q.npc) === String(x.n.id)); return q ? q.id : '?' + x.n.id; });
    });
    t.book = async () => {
      await t.act('wQuests'); await p.waitForSelector('#q-count, #q-none', { state: 'visible' });
      const r = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#modal [data-q]')].map(e => [e.dataset.q, e.dataset.st]), n: document.querySelector('#q-count, #q-none').textContent.trim() }));
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'book-' + who + '.png') });
      await p.evaluate(() => EchoGame.closeModal()); return r;
    };
    // 走到委托人旁边，按 A 听完，选第一个（「用英语帮 TA」），看弹出什么：'agree' 同意那一页 / 'chat' 聊天界面 / '' 什么都没有
    t.press = id => p.evaluate(async id => {
      const W = ms => new Promise(r => setTimeout(r, ms)), vis = e => !!e && e.getClientRects().length > 0, D = () => EchoWorld._debug();
      const q = QUESTS.byId[id], d = D(), n = d.M.npcs.find(x => String(x.id) === String(q.npc));
      if (!n) return { err: '地图上没有这个人' };
      const at = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']].find(([x, y]) => d.walkable(n.x + x, n.y + y));
      if (!at) return { err: '旁边没有能站的地方' };
      const P = d.PL; P.x = P.fx = n.x + at[0]; P.y = P.fy = n.y + at[1]; P.dir = at[2]; P.moving = false; await W(120);
      const A = () => document.querySelector('#world [data-act=wA].ba').click(), picks = () => [...document.querySelectorAll('#w-dlg [data-act=wPick]')].filter(vis);
      const said = [], hear = () => { const e = document.querySelector('#w-dlg:not([hidden])'), x = e ? e.innerText.replace(/\s+/g, ' ').trim().slice(0, 90) : ''; if (x && x !== said[said.length - 1]) said.push(x); };   // 没成的时候看看 TA 说了什么
      // 有的人头一回先说剧情里的话（第 2 座岛的 Joe），再按一次才说委托：和真人一样再按，最多三次
      for (let k = 0; k < 3 && !picks().length; k++) {
        A(); await W(200);
        for (let i = 0; i < 80 && !picks().length && (D().dlg || D().busy); i++) { hear(); if (D().dlg) A(); await W(80); }
        hear(); if (!picks().length) await W(300);
      }
      const b = picks(); if (!b.length) return { err: '说完话没有出现选项', dlg: !!D().dlg, said };
      const label = b[0].innerText.trim(); b[0].click();
      const has = () => { const box = [...document.querySelectorAll('.te .te-in')].filter(vis).pop(); return vis(document.getElementById('tk-ov')) ? 'chat' : box && box.innerText.includes(EchoI18n.t('te.ad.keep')) ? 'agree' : ''; };
      const t0 = performance.now(); let got = '';
      while (!got && performance.now() - t0 < 6000) { await W(60); got = has(); }
      return { label, got };
    }, id);
    t.shut = () => p.evaluate(async () => { document.querySelectorAll('.te-cover .dim').forEach(b => b.click()); try { EchoGame.closeModal(); } catch (e) { /* 没开着 */ } for (let i = 0; i < 40 && [...document.querySelectorAll('.te .te-in')].some(e => e.getClientRects().length); i++) await new Promise(r => setTimeout(r, 50)); });
    t.end = async () => { check(!errs.length, NAME[who] + '：没有报错', errs); await ctx.close(); };
    return t;
  }

  const RUN = {
    async list() {
      await Promise.all(PEOPLE.map(async who => {
        const t = await open(who), N = NAME[who], seen = [];
        for (const m of TOWNS) { await t.go(m); seen.push(...await t.marks()); }
        const book = await t.book(), api = await t.p.evaluate(() => EchoWorld.quests().map(q => [q.id, q.state])), should = listOf(who).filter(id => !lockedOf(who).includes(id));
        check(same(seen, should), N + '：十三座岛走一遍，头上有「?」的正好是能接的 ' + should.length + ' 条', { 多了: seen.filter(x => !should.includes(x)), 少了: should.filter(x => !seen.includes(x)) });
        if (who === 'adult') check(!seen.some(x => KIDS7.includes(x)), N + '：小孩托的七条头上都没有「?」', seen.filter(x => KIDS7.includes(x)));
        const ids = book.rows.map(r => r[0]), st = Object.fromEntries(book.rows);
        check(same(ids, listOf(who)), N + '：委托本里正好 ' + listOf(who).length + ' 条' + (who === 'adult' ? '，没有小孩托的' : ''), { 多了: ids.filter(x => !listOf(who).includes(x)), 少了: listOf(who).filter(x => !ids.includes(x)) });
        check(child(who) ? /没有委托/.test(book.n) : new RegExp('(^|\\D)' + listOf(who).length + '(\\D|$)').test(book.n), N + (child(who) ? '：委托本里写着「这里还没有委托」' : '：委托本上面写的总数也是 ' + listOf(who).length), book.n);
        check(same(api.filter(r => r[1] === 'locked').map(r => r[0]), lockedOf(who)), N + (child(who) ? '：没有上着锁的' : '：还不能接的只有 ' + lockedOf(who).join('、')), api.filter(r => r[1] === 'locked'));
        if (!child(who)) check(st['q2-farm'] === (who === 'adult' ? 'open' : 'locked'), N + (who === 'adult' ? '：q2-farm 没做 q2-photo 也能接' : '：q2-farm 要先做 q2-photo'), st['q2-farm']);
        if (who === 'adult') { const open = book.rows.filter(r => r[1] === 'open').map(r => r[0]); check(open[open.length - 1] === LAST, N + '：委托本里学校运动会（' + LAST + '）排在能接的最后', open); }
        else if (!child(who)) {
          await t.p.evaluate(() => { EchoGame.S.world.flags['q:q2-photo'] = 3; }); await t.go('t2');
          check((await t.marks()).includes('q2-farm'), N + '：做完 q2-photo，q2-farm 头上就有「?」了');
        }
        await t.end();
      }));
    },
    async press() {
      await Promise.all(['adult', 'teen', 'kid'].map(async who => {
        const t = await open(who), N = NAME[who], bad = [], ok = [];
        // 要先做的那两条算做过：每一条都点得到（它们自己在前一轮点）
        for (const done of [{}, { 'q:q0-cap': 3, 'q:q2-photo': 3 }]) {
          await t.p.evaluate(f => { Object.assign(EchoGame.S.world.flags, f); }, done);
          for (const m of TOWNS) {
            if (Object.keys(done).length && !['t0', 't2'].includes(m)) continue;
            await t.go(m);
            for (const id of await t.marks()) {
              if (ok.includes(id)) continue;
              const r = await t.press(id);
              if (r.got) ok.push(id); else { bad.push([id, r]); if (SHOTS) await t.p.screenshot({ path: path.join(SHOTS, 'dead-' + who + '-' + id + '.png') }); }
              await t.shut(); await t.calm();
            }
          }
        }
        check(!bad.length, N + '：头上有「?」的 ' + (ok.length + bad.length) + ' 条，' + (who === 'kid' ? '一个都没有（孩子没有聊天，不摆点了没用的「?」）' : '点「用英语帮 TA」都弹出了同意那一页'), bad);
        check(same(ok, listOf(who)), N + '：该给的 ' + listOf(who).length + ' 条都点过一遍', { 没点到: listOf(who).filter(x => !ok.includes(x)), 不该有: ok.filter(x => !listOf(who).includes(x)) });
        await t.end();
      }));
    },
    async chat() {
      for (const [m, id] of [['t1', 'q1-stock'], ['t2', 'q2-farm']]) {
        const t = await open('adult', { signed: true });
        await t.go(m); const mk = await t.marks(), r = mk.includes(id) ? await t.press(id) : { err: '头上没有「?」' };
        check(r.got === 'chat', '成年人，同意过、登录了：' + id + ' 点「用英语帮 TA」就是聊天界面', r);
        await t.end();
      }
    },
    async swap() {
      const t = await open('kid'), p = t.p, now = async () => ({ mk: (await t.marks()).filter(x => x === 'q1-bag' || x === 'q1-stock').sort().join(), n: (await p.evaluate(() => EchoWorld.quests().length)) });
      const KID = JSON.stringify({ mk: '', n: 0 }), TEEN = JSON.stringify({ mk: 'q1-bag,q1-stock', n: 26 }), BIG = JSON.stringify({ mk: 'q1-stock', n: 19 });
      // 「?」每一帧都画，是谁半秒才问一次（world.js 的 qWho）：换了人最多等 1.5 秒
      const state = async exp => { const t0 = Date.now(); let r; do { r = await now(); } while (JSON.stringify(r) !== exp && Date.now() - t0 < 1500); return r; };
      await t.go('t1'); let s = await state(KID);
      check(JSON.stringify(s) === KID, '孩子站在第 1 座岛上：头上都没有「?」，委托本是空的', s);
      await WHO.set(p, 'adult'); s = await state(BIG);
      check(JSON.stringify(s) === BIG, '换成成年人，没离开这座岛：Ms Pen 头上有「?」，Lucy 没有，一共 19 条', s);
      await WHO.set(p, 'teen'); s = await state(TEEN);
      check(JSON.stringify(s) === TEEN, '换成 13–17 岁：Lucy 和 Ms Pen 头上都有「?」，一共 26 条', s);
      await WHO.set(p, 'adult'); s = await state(BIG);
      await t.go('t2'); await t.go('t1'); s = await state(BIG);
      check(JSON.stringify(s) === BIG, '出去一趟再回来，还是一样', s);
      await WHO.set(p, 'kid'); s = await state(KID);
      check(JSON.stringify(s) === KID, '换回孩子：「?」都收起来了', s);
      await t.end();
    },
  };
  // 数据对得上：小孩托的就是这七条，别的都给所有人
  check(same(Q.filter(q => q.for === 'young').map(q => q.id), KIDS7) && Q.length === 26, 'quests.js：一共 26 条，只给孩子和青少年的正好是这七条', Q.filter(q => q.for === 'young').map(q => q.id));
  for (const k of Object.keys(RUN)) if (want(k)) { const t0 = Date.now(); try { await RUN[k](); } catch (e) { check(false, k + '：跑到一半停了', String(e && e.stack || e).slice(0, 900)); } console.log('  —— ' + k + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒'); }
  await br.close(); srv.close(); cloud.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
