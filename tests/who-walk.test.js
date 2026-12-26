// 按人分流：每种人把页面走一遍（方案 §3、§10）：node tests/who-walk.test.js
// 1. 13 岁以上（成年人、青少年）× 七种界面语言：首页（上了几课 / 课都跳过了）、「我的」、「再聊一次」、「全部的课」、「我的进度」、设置、「随便聊」单独一页、聊天说明——
//    画面上没有家人词、课本词（tools/who/words.json；说的是别人的在 ok.json 里登记过），老首页的单元、页脚一次也不取；360×640、390×844、横屏都不出边
// 2. 「我的进度」：没上课 / 上了几课 / 全上完 / 全跳过，写的数和存档里的一样；原来打开周报的入口都打开它
// 3. 设置里「谁在学」四种人：往小改不拦，孩子改大先过关；孩子的首页、设置该有的一行都不少，还不知道是谁的和孩子一样
// 4. --against=目录：孩子的首页、「我的」、设置、周报和另一份代码（合以前的）比，只许在下面 CHANGED 那几处不同
//    --only=walk,progress,who,child  --ui=zh,en  --who=adult  --shots=目录（拍下来）
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const WHO = require('./who-kit.js'), L = require('../tools/who/lib.js');
const ROOT = path.join(__dirname, '..');
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').slice(n.length + 3);
const ONLY = arg('only').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k), SHOTS = arg('shots');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const check = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 1600))); if (!c) fails++; return c; };
const UIS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'], LOCALE = { zh: 'zh-CN', en: 'en-US', es: 'es-MX', pt: 'pt-BR', ja: 'ja-JP', 'zh-Hant': 'zh-TW', id: 'id-ID' }, COURSE = { en: 'es' };
const SIZES = [[390, 844], [360, 640], [740, 360]];
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg', m4a: 'audio/mp4' };

// --against 的目录可以只有代码（git archive 出来的）：里面没有的图、声音、字体用这一份的；代码不借
const serve = dir => new Promise(res => {
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), n = u === '/' ? 'index.html' : u, send = (f, no) => fs.readFile(f, (e, b) => { if (e) return no ? no() : (r.writeHead(404), r.end()); r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); });
    send(path.join(dir, n), dir !== ROOT && !/\.(js|css|html)$/.test(n) ? () => send(path.join(ROOT, n)) : null);
  });
  s.listen(0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port }));
});

// ---------- 页面里 ----------
// 记下取过的每一个键和取到的字（一赋值就包一层）
function RECORD() {
  const R = window.__keys = {}, strip = v => (typeof v === 'string' ? v : v && typeof v === 'object' ? Object.values(v).join(' ') : '').replace(/<[^>]*>/g, ' ');
  let api = null;
  const wrap = I => { ['t', 'h', 'raw'].forEach(n => { const f = I[n]; I[n] = function (k) { const v = f.apply(this, arguments); (R[k] || (R[k] = [])).length < 12 && R[k].push(strip(v)); return v; }; }); return I; };
  Object.defineProperty(window, 'EchoI18n', { configurable: true, get: () => api, set: v => { api = v && !v.__rec ? Object.assign(wrap(v), { __rec: 1 }) : v; } });
}
// 造一个走到哪一步的存档：none 一节没上 / some 上了几课 / all 全上完 / skip 试说都过、课全跳过
function SEED(kind) {
  const T = EchoTeach, S = T.S, C = T.course, K = T.know, d = K.data(), day = K.day(), G = EchoTeach.E, mn = Math.floor(K.now() / 60000);
  d.step = 'done'; d.done = {}; d.talks = {}; d.k = {}; d.owe = []; delete d.hook; delete d.did; delete d.at; S.seenIntro = true;
  S.talk = S.talk && typeof S.talk === 'object' ? S.talk : {}; S.talk.used = {}; S.talk.log = []; delete S.talk.scenes; S.log = {}; S.homeTab = 'learn';
  if (kind === 'none') { K.data(); T.save(); return; }
  const ls = C.lessons, n = kind === 'some' ? 8 : ls.length;
  if (kind === 'skip') { ls.forEach(l => { d.done[l.id] = { s: 1 }; }); C.units.forEach(u => { d.done[u.z + '.big'] = { s: 1 }; }); K.claim(ls.flatMap(l => l.items), 14); T.save(); return; }
  ls.slice(0, n).forEach((l, i) => {
    d.done[l.id] = { a: day - n + i - 1, b: day - n + i - 1, u: day - n + i - 1 };
    if (kind === 'all' ? i % 3 : i < 4) d.talks[l.id] = [i === 3 ? 2 : 3, mn - 900, i === 3 ? day - 1 : day - 9];
    l.items.forEach((id, j) => { [0, 1, 2].forEach(() => K.mark(id, { skill: 'say', rung: 4, ok: true, help: 0, where: 'lesson', heard: true })); if (i < 2 && j < 2 && d.k[id]) { const r = d.k[id]; for (let z = 1; z < r.length; z++) if (r[z] === day) r[z] = day - 60; } });
  });
  C.units.forEach(u => { if (d.done[u.lessons[u.lessons.length - 1].id]) { d.done[u.z + '.big'] = { p: day - 3, g: day - 2 }; } });
  const today = G.dayStr(), L0 = G.dayLog();
  Object.assign(L0, { voiceLines: 14, les: 2, chatSec: 750, chats: 2 });
  S.talk.used = { shell: { w: 'shell', d: today }, bag: { w: 'bag', d: today }, blue: { w: 'blue', d: today } };
  S.talk.scenes = { 'food-breakfast': { n: 1, t: Date.now() - 3600e3, ok: [1, 1, 1], said: 'Two rolls and a coffee, please.' }, 'trip-ticket': { n: 1, t: Date.now() - 7200e3, ok: [1, 0, 0], said: 'x' } };
  const w = window.EchoWho && EchoWho.pub() && !EchoWho.child() ? EchoWho.aud() : '';   // 每条记着是哪一档的人说的，只给同一档的人看
  S.talk.log = [{ t: Date.now() - 600e3, w, npc: 'gale', voice: 6, used: ['shell', 'blue'], nw: [], sec: 260 }, { t: Date.now() - 86400e3, w, npc: 'orion', voice: 8, used: [], nw: [], sec: 490 }];
  T.save();
}
// 看得见的字：[字, 是不是要学的那门语言]；出边的东西
function LOOK(box) {
  const root = document.querySelector(box); if (!root) return { texts: [], out: ['没有 ' + box] };
  const vis = e => { if (e.checkVisibility && !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const texts = [], out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), seen = new Set(), vw = innerWidth;
  while (w.nextNode()) {
    const s = w.currentNode.data.trim(), e = w.currentNode.parentElement; if (!s || !e || e.closest('svg,style,script,option')) continue;
    const d = e.closest('details:not([open])'); if (d && !e.closest('summary')) continue;
    if (!vis(e)) continue;
    texts.push([s, !!e.closest('.te-kite') || (!!e.closest('[lang]') && e.closest('[lang]') !== document.documentElement && e.closest('[lang]').getAttribute('lang') === EchoTeach.lang && EchoTeach.lang !== EchoTeach.ui)]);
    const g = document.createRange(); g.selectNodeContents(w.currentNode); const r = g.getBoundingClientRect();
    const on = document.elementFromPoint(Math.max(1, Math.min(vw - 1, r.left + r.width / 2)), r.top + r.height / 2); if (on && !on.contains(e) && !e.contains(on) && on.closest('.te-cover,.sheet') && !on.closest('.te-cover,.sheet').contains(e)) continue;   // 被上面那张纸盖着的不量
    if (e.closest('.te-mz,[aria-hidden=true],.te-kite,.te-stack')) continue;
    if (r.right > vw + 1 || r.left < -1) out.push('字出边：' + s.slice(0, 40) + ' ' + Math.round(r.left) + '–' + Math.round(r.right));
    const b = e.closest('button,.pg-card,.set,.te-tag'); if (b && !seen.has(b)) { seen.add(b); if (b.scrollWidth > b.clientWidth + 2 && !b.querySelector('.val') && getComputedStyle(b).overflowX !== 'auto') out.push('装不下：' + b.innerText.slice(0, 40) + ' ' + b.scrollWidth + ' > ' + b.clientWidth); }
  }
  if (document.scrollingElement.scrollWidth > vw + 1) out.push('整页能左右滚 ' + document.scrollingElement.scrollWidth + ' > ' + vw);
  [root, ...root.querySelectorAll('.pg-body,.te-in,.te-sh-scroll,.sheet')].forEach(e => { const c = getComputedStyle(e); if (vis(e) && e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(c.overflowX)) out.push('能左右滚：' + (e.id || e.className) + ' ' + e.scrollWidth + ' > ' + e.clientWidth); });
  return { texts, out };
}

// ---------- 孩子那边改过的（tools/who/for-everyone.json 里写着的，加上「谁在学」变成四个）----------
const CHANGED = [
  { at: '设置', re: /^(6–8|9–12|13–17|18 岁或以上|👦 孩子|🧑 自己学（青少年 \/ 成人）)$/ }, { at: '设置', re: /这台设备的进度是一个人的/ }, { at: '设置', re: /^(使用条款|监护人同意书)$/ },
  { at: 'acts', re: /^setLearner:|^suDoc:(terms|consent)$/ },
  { at: '周报', re: /^📗 正在学/ },   // 公开版的周报：课本单元换成岛和课（left-merge2）
  { at: '以前的练习', re: /./, less: 1 },   // 以前新首页没收掉、盖在「以前的练习」上面，点了等于没点；现在收掉了，所以那几行没有了
];

// ---------- 词表 ----------
const W = L.json('words.json'), FAM = L.json('family-only.json').list, OKS = L.json('ok.json').list;
const RE = {}; UIS.forEach(l => { const p = [...W.family[l], ...W.book[l]].join('|'); RE[l] = /^zh|ja/.test(l) ? new RegExp(p, 'g') : new RegExp('(?<![\\p{L}\\p{N}])(?:' + p + ')(?![\\p{L}\\p{N}])', 'giu'); });
const kidKey = k => FAM.find(e => e.where !== 'family' && e.keys.some(p => L.hit(p, k)));
// 别的包还没做完的（B：能力检测那一行；C1：聊天里的几处）：先只数一数，等它们把名单里的 wait 删掉就算没过
const HOLD = L.json('waiting.json').list, held = k => [...HOLD, ...FAM.filter(e => e.wait)].find(e => e.keys.some(p => L.hit(p, k)));
function words(texts, keys, ui, aud, content) {
  const bad = [], wait = [];
  texts.forEach(([s, target]) => {
    if (target || content.some(c => c && (c === s || s.includes(c)))) return;
    const m = s.match(RE[ui]); if (!m) return;
    const n = s.replace(/\s+/g, ' '), from = Object.keys(keys).filter(k => keys[k].some(v => { const q = v.replace(/\s+/g, ' ').trim(); return q && (q.includes(n) || n.includes(q)); }));
    if (from.some(k => OKS.some(e => (!e.for || e.for === aud) && e.keys.some(p => L.hit(p, k)) && (!e.words || m.every(y => new RegExp('^(?:' + e.words.join('|') + ')$', 'iu').test(y.trim())))))) return;
    const h = from.map(held).find(Boolean) || (!from.length && keys['tk.h.book'] && held('tk.h.book'));   // 「课本话题」那一组里的人（妈妈……）：C1 把那一组收起来以后就不会有了
    (h ? wait : bad).push((h ? '等 ' + (h.pkg || h.wait) + ' 包 ' : '') + '「' + m[0] + '」' + n.slice(0, 80) + ' ← ' + from.slice(0, 3).join('、'));
  });
  return { bad, wait };
}

(async () => {
  const here = await serve(ROOT), there = arg('against') ? await serve(path.resolve(arg('against'))) : null;
  const OPEN = { shut: { child: ['*'], teen: [], adult: [] }, why: { teen: '', adult: '' }, adult: 'self', ask: false };   // 这里开了什么：美国以外，13 岁以上都开着
  const cloud = http.createServer((q, r) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Content-Type': 'application/json' }, p = q.url.split('?')[0], age = (/tok-(\w+)/.exec(q.headers.authorization || '') || [])[1];
    q.resume(); if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
    const o = p === '/v1/health' ? { ok: true, here: OPEN, us: Object.assign({}, OPEN, { adult: 'apple' }), talkLangs: ['en', 'es', 'ja', 'zh'], speechLangs: ['en', 'es', 'ja', 'zh'] } : p === '/v1/me' && age ? ME(age) : null;
    r.writeHead(o ? 200 : 404, cors); r.end(JSON.stringify(o || { error: 'none' }));
  });
  await new Promise(r => cloud.listen(0, '127.0.0.1', r));
  const far = 'http://127.0.0.1:' + cloud.address().port;
  const ME = age => ({ id: 'u1', email: 'me@example.com', ageGroup: age, consent: age === 'child' ? 'granted' : null, plan: 'free', talkLangs: ['en', 'es', 'ja', 'zh'], speechLangs: ['en', 'es', 'ja', 'zh'], quota: { talk: { used: 0, max: 300 } } });
  const br = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));

  // 打开：who 是谁（null 还不知道）、ui 界面语言、course 学哪门、seed 走到哪一步
  async function open(who, o) {
    o = o || {}; const ui = o.ui || 'zh', course = o.course || COURSE[ui] || 'en', kid = who === null || who === 'kid' || who === 'small', age = kid ? 'child' : who;
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: LOCALE[ui], hasTouch: true, permissions: ['microphone'] }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(e.message + ' ' + String(e.stack || '').split('\n')[1]));
    await p.addInitScript(RECORD);
    // 白天（21:30 以后孩子的冒险、有的字不一样）
    await p.addInitScript(() => { const D = Date, now = new D(), noon = new D(now.getFullYear(), now.getMonth(), now.getDate(), 11, 0).getTime() - now.getTime(); window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + noon); } static now() { return D.now() + noon; } }; });
    const s = WHO.save({ seenIntro: true, coins: 320, course, player: { gender: 'girl', name: 'Mia' }, settings: { tts: 'online', mode: 'self', gfx: '2d', sfx: false, music: 'off', cards: false, ui, family: { who: '', step: '', done: '2026-01-01', nick: 'Mia' } }, teach: { v: 1, step: 'done', know: 'none', dl: 0 } }, who);
    await p.addInitScript(([s, ui, course, tk, me, signed]) => {
      const at = 'echo-island-v1' + (course === 'en' ? '' : '@' + course); if (localStorage.getItem(at)) return;
      localStorage.setItem(at, JSON.stringify(s)); localStorage.setItem('echo-ui', ui); localStorage.setItem('echo-course', course);
      if (signed) { localStorage.setItem('echo-cloud-token', tk); localStorage.setItem('echo-cloud-me', JSON.stringify(me)); }
    }, [s, ui, course, 'tok-' + age, ME(age), o.signed !== false]);
    if (!o.old) await WHO.seed(ctx, who, o.agreed === false ? {} : { agreed: '2026-12' });
    await p.goto((o.base || here.base) + '/index.html?teach=1&edition=sales&cloud=' + encodeURIComponent(far), { waitUntil: 'domcontentloaded', timeout: 90000 });   // 电脑很忙的时候打开一页要二十几秒
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.plan && window.EchoGame && EchoGame.S, null, { timeout: 90000 });
    if (o.agreed !== false) await WHO.agree(p);
    if (o.base) await p.evaluate(() => { EchoGame.S.settings.family.consent = { at: Date.now(), v: EchoSetup.docV() }; EchoTeach.save(); });   // 以前的代码只看存档里那一格
    const t = {
      p, ctx, errs, ui, course, who, W: ms => p.waitForTimeout(ms),
      seed: async k => { await p.evaluate(SEED, k); await p.evaluate(() => { EchoTeach.E.RT.oldHome = false; EchoTeach.E.closeModal(); if (window.EchoProgress && EchoProgress.close) EchoProgress.close(); EchoTeach.home(true); }); await t.W(350); },
      look: async box => { const r = await p.evaluate(LOOK, box); return r; },
      keys: () => p.evaluate(() => window.__keys), clear: () => p.evaluate(() => { Object.keys(__keys).forEach(k => delete __keys[k]); }),
      content: () => p.evaluate(() => { const M = EchoTeach.mean, C = EchoTeach.course; return C.lessons.flatMap(l => [M.title(l.id), M.can(l.id)]).concat(C.units.flatMap(u => [M.title(String(u.z)), M.can(String(u.z))])); }),
      shot: async name => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82 }); },
      close: () => ctx.close(),
    };
    return t;
  }
  const PAGES = {
    home: { box: '#teach-home', seed: 'some', go: () => {} },
    homeSkip: { box: '#teach-home', seed: 'skip', go: () => {} },
    me: { box: '#teach-home', seed: 'some', go: () => TeachHome.openMe() },
    talk: { box: '#teach-home', seed: 'some', go: () => TeachHome.openTalk() },
    list: { box: '#teach-home', seed: 'skip', go: () => TeachHome.openList() },
    progress: { box: '#my-progress', seed: 'some', go: () => EchoTeach.E.report() },
    progressAll: { box: '#my-progress', seed: 'all', go: () => EchoTeach.E.report() },
    set: { box: '#modal .sheet', seed: 'some', go: () => EchoTeach.E.parentSet() },
    free: { box: '#home', seed: 'some', go: () => { EchoTeach.E.S.homeTab = 'talk'; EchoTeach.E.RT.oldHome = true; document.body.classList.remove('te-home'); EchoTeach.E.renderHome(); } },
    about: { box: '#modal .sheet', seed: 'some', go: () => { const b = document.createElement('button'); b.dataset.act = 'talk_privacy'; document.body.appendChild(b); b.click(); b.remove(); } },
  };

  // ---------- 1. 走一遍 ----------
  if (want('walk')) for (const who of (arg('who') || 'adult,teen').split(',')) for (const ui of (arg('ui') || UIS.join(',')).split(',')) {
    console.log('\n—— ' + who + ' · ' + ui + ' ——');
    const t = await open(who, { ui }), bad = [], wait = [], out = [], never = new Set(), only = new Set(); let last = '';
    const content = await t.content();
    for (const [name, P] of Object.entries(PAGES)) {
      if (arg('page') && !arg('page').split(',').includes(name)) continue;
      await t.p.setViewportSize({ width: SIZES[0][0], height: SIZES[0][1] });
      if (P.seed !== last || name === 'me' || name === 'talk') { await t.seed(P.seed); last = P.seed; } else { await t.seed(P.seed); }
      await t.clear();
      await t.p.evaluate('(' + P.go + ')()'); await t.W(300);
      for (const [w, h] of SIZES) {
        await t.p.setViewportSize({ width: w, height: h }); await t.W(260);
        const r = await t.look(P.box); if (r.texts.length < 2) out.push(name + ' ' + w + '：没打开');
        const k = await t.keys(), q = words(r.texts, k, ui, who, content);
        q.bad.forEach(x => bad.push(name + ' ' + x)); q.wait.forEach(x => wait.push(name + ' ' + x)); r.out.forEach(x => out.push(name + ' ' + w + '×' + h + ' ' + x));
        await t.shot(who + '-' + ui + '-' + name + '-' + w);
      }
      const k = await t.keys(); Object.keys(k).forEach(x => { if (/^g\.unit\.(head|all)$|^g\.shell\.foot$/.test(x) && name !== 'x') never.add(name + ' ' + x); const f = kidKey(x); if (f && !f.wait) only.add(name + ' ' + x); });
    }
    const u = a => [...new Set(a)];
    check(!bad.length, '没有家人词、课本词', u(bad)); check(!out.length, '三种大小都不出边', u(out));
    check(!never.size, '老首页的单元、页脚一次也没取', [...never]); check(!only.size, '只给孩子看的字一个也没取', [...only].slice(0, 20));
    if (wait.length) console.log('  … ' + u(wait).join('\n  … '));
    check(!t.errs.length, '没有报错', t.errs); await t.close();
  }

  // ---------- 2. 「我的进度」 ----------
  if (want('progress')) {
    console.log('\n—— 我的进度 ——');
    const t = await open('adult', {}), p = t.p, E = (f, a) => p.evaluate(f, a);
    // 这一页写的（every：把「看全部」都点开以后）和存档里真有的
    const page = () => E(() => {
      const w = document.querySelector('#my-progress'); if (!w) return null;
      const n = k => w.querySelector('[data-pg="' + k + '"]'), few = { said: n('can') ? n('can').querySelectorAll('.pg-list')[0].children.length : 0 };
      ['said', 'fresh', 'did'].forEach(k => { const b = n('all-' + k); if (b) b.click(); });
      const h3 = [...w.querySelectorAll('[data-pg=can] h3')].map(e => e.textContent), ul = [...w.querySelectorAll('[data-pg=can] .pg-list')].map(e => e.children.length);
      return { few: few.said, note: (w.querySelector('.pg-go .te-note') || {}).innerText || '', main: (n('main') || {}).innerText || '', list: !!n('list'), week: n('week') ? [...n('week').querySelectorAll('.pg-week li')].map(e => +(e.querySelector('b') || {}).textContent) : null, words: (w.querySelector('.pg-words') || {}).innerText || '',
        chats: n('chats') ? n('chats').children.length : 0, did: n('did') ? n('did').querySelectorAll('li').length : 0, h3, ul, fade: n('fade') ? n('fade').innerText : '', text: w.innerText };
    });
    const real = () => E(() => {
      const T = EchoTeach, d = T.know.data(), C = T.course, G = T.E, w = G.weekNow(), keys = C.lessons.map(l => l.id).concat(C.units.map(u => u.z + '.big'));
      const own = keys.filter(k => (d.talks[k] || [0])[0] >= 2), did = keys.filter(k => { const e = d.done[k]; return e && (k.endsWith('.big') ? e.p != null : e.b != null); });
      return { said: own.length, fresh: did.filter(k => !own.includes(k)).length, week: [w.min, w.lines, w.words.length, w.les], words: w.words.join(' · '), rusty: T.plan.stats().rusty };
    });
    const show = async k => { await t.seed(k); await E(() => EchoTeach.E.report()); await t.W(500); return page(); };

    let a = await show('none');
    check(a && a.note && a.main && !a.week && !a.h3.length && !a.did && !a.list && !a.fade, '一节课没上：一句话和一个按钮，没有空格子', a);
    check(a && !/(^|[^\d])0([^\d]|$)|%/.test(a.text), '一节课没上：不写「0」，不写百分比', a && a.text);
    a = await show('some'); let r = await real();
    check(a && JSON.stringify(a.week) === JSON.stringify(r.week) && r.week[0] > 0 && a.words === r.words, '上了几课：这一周四个数和存档一样（' + r.week + '）', { a, r });
    check(a && r.said === 4 && r.fresh === 5 && a.ul[0] === r.said && a.ul[1] === r.fresh && a.h3[0].includes(String(r.said)) && a.h3[1].includes(String(r.fresh)), '上了几课：自己说下来过 ' + r.said + '、还没有 ' + r.fresh + '，数和行一样多', { a, r });
    check(a && a.few === 3 && a.did === 1 && a.chats === 2, '先摆三条，点「看全部」全摆出来；办成的 1 件（没办成的不写）、最近两次聊天', a);
    check(a && /红的那个|继续/.test(a.main), '最上面是接着上哪一节', a && a.main);
    check(a && !/分数|得分|发音|排名|连续|等级|%/.test(a.text), '不写没有依据的：分数、排名、连续几天、等级', a && a.text);
    // 「再说一次」开的就是那一节的聊天
    r = await E(() => { const o = EchoTeach.open; let got = null; EchoTeach.open = j => { got = j; }; const b = document.querySelector('#my-progress [data-pg=again]'), k = b && b.dataset.key; b && b.click(); EchoTeach.open = o; return { got, k, shut: !document.querySelector('#my-progress') }; });
    check(r.got && r.got.kind === 'again' && r.shut && (r.got.lesson === r.k || r.k === r.got.unit + '.big'), '「再说一次」开的是那一节的聊天，这一页收起来', r);
    a = await show('all'); r = await real();
    check(a && a.ul[0] === r.said && a.ul[1] === r.fresh && r.said + r.fresh === 78 && a.main && !a.list, '全上完：' + r.said + ' + ' + r.fresh + ' = 65 节课加 13 座岛的大聊天', { a, r });
    a = await show('skip');
    check(a && a.note && a.list && !a.week && !a.h3.length && !a.fade && !/(^|[^\d])0([^\d]|$)/.test(a.text), '课都跳过了：说明白是跳过的，不写学过什么，不写 0', a);
    r = await E(() => { document.querySelector('#my-progress [data-pg=list]').click(); return new Promise(ok => setTimeout(() => ok({ shut: !document.querySelector('#my-progress'), n: document.querySelectorAll('[data-lesson]').length }), 500)); });
    check(r.shut && r.n === 65, '「全部的课」：65 节都点得开', r);
    // 和传说怪兽说过话的：那几次的记录在这一页，设置里没有
    r = await E(() => { const S = EchoTeach.E.S, was = S.trial; S.trial = { v: 1, day: { d: '', n: 0 }, opt: {}, worry: [{ d: '2026-12-20', mon: 'springlion', seen: 0 }], mon: { springlion: { st: 0, n: 1, d: '2026-12-22', seen: [], facts: [], log: [{ d: '2026-12-22', ms: 245000, s: 6, own: 5, k: 8, w: 30, path: 'phone', fix: [], good: 'price', can: ['name'] }] } } };
      EchoTeach.E.report(); const a = (document.querySelector('#my-progress [data-pg=leg]') || {}).innerText || '', all = document.querySelector('#my-progress').innerText; EchoProgress.close(); EchoTeach.E.settingsSheet(); const b = !!document.querySelector('#modal .leg-p'); EchoTeach.E.closeModal(); if (was) S.trial = was; else delete S.trial; return { a, b, sad: /难过|害怕|危险/.test(all) }; });
    check(/5 句/.test(r.a) && !r.b && !r.sad, '和传说怪兽说话的记录在「我的进度」里，不在设置里；说到难过的那天不写出来', r);
    // 首页：课都跳过了的人
    await t.seed('skip');
    r = await E(() => ({ main: (document.querySelector('#teach-home [data-home=main]') || {}).innerText, list: !!document.querySelector('#teach-home [data-home=list]'), text: document.querySelector('#teach-home').innerText }));
    check(r.main && r.list && !/全部上完|都上完|带回/.test(r.text), '首页：课都跳过了，不说「上完了」，给话题和「全部的课」', r);
    // 不知道这门语言能不能聊（英语以外、还没同意、没问过服务器）：给「随便聊」；同意过了还是不能聊：去冒险，只摆一个
    r = await E(async () => {
      const K = EchoTalk, W = EchoWho, c = K.canTry, a = W.agreed, out = [];
      for (const v of [false, true]) { K.canTry = () => false; W.agreed = () => v; EchoTeach.E.renderHome(); await new Promise(ok => setTimeout(ok, 300)); const h = document.querySelector('#teach-home'), k = TeachHome.next().kind; out.push(k, h.querySelector('[data-home=main]').innerText, h.querySelectorAll('[data-home=adv]').length); }
      K.canTry = c; W.agreed = a; EchoTeach.E.renderHome(); return { out, ai: EchoTeach.t('home.ai'), adv: EchoTeach.t('home.adv') };
    });
    check(r.out[0] === 'ai' && r.out[1].includes(r.ai) && r.out[2] === 1 && r.out[3] === 'adv' && r.out[4].includes(r.adv) && r.out[5] === 0, '课都跳过了、没有话题：还没同意就给「随便聊」；真的不能聊才是去冒险，不摆两个', r);
    // 「再聊一次」：随便聊在最上面
    await t.seed('all'); await p.click('#teach-home [data-home=talk]'); await t.W(400);
    r = await E(() => { const l = [...document.querySelectorAll('.te-cover .te-in button')]; return { n: l.length, ai: l.findIndex(b => b.dataset.home === 'ai'), before: l.slice(0, Math.max(0, l.findIndex(b => b.dataset.home === 'ai'))).map(b => b.dataset.home || b.textContent) }; });
    check(r.n > 40 && r.ai >= 0 && r.ai <= 1, '「再聊一次」：随便聊在最上面（前面最多一行「一分钟说说你自己」），不用翻到最底下', r); await E(() => window.EchoBack && EchoBack());

    // 原来打开周报的入口
    await t.seed('some');
    await p.click('#teach-home [data-home=me]'); await t.W(400); await p.click('[data-me=parent]'); await t.W(400);
    r = await E(() => ({ on: EchoProgress.isOpen(), old: !!document.querySelector('.report'), row: !document.querySelector('[data-me=old]') }));
    check(r.on && !r.old && r.row, '「我的」第一行打开「我的进度」；没有「以前的练习」', r);
    r = await E(() => { const b = window.EchoBack ? EchoBack() : null; return { b, on: EchoProgress.isOpen() }; }); check(!r.on, '返回键收起这一页', r);
    r = await E(() => { const b = document.createElement('button'); b.dataset.act = 'report'; document.body.appendChild(b); b.click(); b.remove(); return { on: EchoProgress.isOpen(), old: !!document.querySelector('.report') }; });
    check(r.on && !r.old, '别处写「周报」的按钮（data-act=report）也打开它', r);
    await p.keyboard.press('Escape'); check(!(await E(() => EchoProgress.isOpen())), 'Esc 收起这一页');
    // 随便聊：返回回到首页
    await E(() => { EchoTeach.E.S.homeTab = 'talk'; EchoTeach.E.RT.oldHome = true; EchoTeach.E.renderHome(); }); await t.W(300);
    r = await E(() => ({ on: document.body.classList.contains('free-talk'), h: (document.querySelector('.ftk-h') || {}).textContent, tabs: document.querySelector('#tabs').checkVisibility(), foot: [...document.querySelectorAll('#home>.foot')].some(e => e.checkVisibility()), under: !!document.elementFromPoint(195, 400).closest('#talk-home') }));
    check(r.on && r.h && !r.tabs && !r.foot && r.under, '「随便聊」单独一页：没有页签、页脚，没有被首页盖着', r);
    await p.click('.ftk-back'); await t.W(500);
    r = await E(() => ({ on: document.body.classList.contains('free-talk'), home: !!document.querySelector('#teach-home [data-home=main]') && document.querySelector('#teach-home').checkVisibility() }));
    check(!r.on && r.home, '返回：回到首页', r);
    check(!t.errs.length, '没有报错', t.errs); await t.close();
  }

  // ---------- 3. 设置里改「谁在学」 ----------
  if (want('who')) {
    console.log('\n—— 谁在学 ——');
    const t = await open('adult', {}), p = t.p, E = (f, a) => p.evaluate(f, a);
    const set = async () => { await E(() => { EchoTeach.E.closeModal(); EchoTeach.E.settingsSheet(); }); await t.W(250); };
    const row = () => E(() => ({ n: [...document.querySelectorAll('#set-learner [data-act=setLearner]')].map(b => b.dataset.m + (b.classList.contains('on') ? '*' : '')), text: (document.querySelector('#set-learner') || {}).innerText, week: !!document.querySelector('#set-week'), pin: !!document.querySelector('#modal [data-act^=pin]'), gate: !!document.querySelector('#who-ui') }));
    await t.seed('some'); await set(); let r = await row();
    check(r.n.join() === 'small,kid,teen,adult*' || (r.n.length === 4 && r.n.includes('adult*')), '四种人都写着，现在是成年人', r);
    check(!r.week && !r.pin, '成年人：没有「这一周」、没有家长密码', r);
    const old = () => E(() => ['set-route', 'set-starter'].filter(i => document.getElementById(i)).length);
    check(await old() === 0 && !/阿里云/.test(await E(() => document.querySelector('#modal').innerText)), '成年人的设置：没有只管老首页、老关卡的两行，不写是哪家的服务');
    // 选了先问一句「选过以后改大不容易」（四种人都一样），点「没错」才改
    const pick = async m => { await p.click('[data-act=setLearner][data-m=' + m + ']'); await p.waitForSelector('#who-sure'); await t.W(150); const w = await WHO.who(p); await p.click('[data-w=yes]'); await t.W(700); return w.band; };
    await p.click('[data-act=setLearner][data-m=teen]'); await p.waitForSelector('#who-sure'); await p.click('[data-w=no]'); await t.W(300); r = await WHO.who(p);
    check(r.band === 'adult', '问那一句时点「再选一次」：没改', r); await set();
    const was = await pick('teen'); check(was === 'adult', '还没点「没错」以前没改', was); r = Object.assign(await row(), await WHO.who(p));
    check(r.band === 'teen' && r.n.includes('teen*') && !r.gate, '成年人改成青少年：不拦', r);
    await set(); await pick('kid'); r = Object.assign(await row(), await WHO.who(p));
    check(r.band === 'kid' && r.aud === 'child', '改成孩子：不拦，马上按孩子来', r);
    await WHO.agree(p); await E(() => { if (window.EchoWhoUI && EchoWhoUI.close) EchoWhoUI.close(); const S = window.TeachStart; if (S && S.isOpen && S.isOpen() && S.close) S.close(); }); await p.reload(); await p.waitForFunction(() => window.EchoTeach && EchoTeach.plan && window.EchoGame && EchoGame.S, null, { timeout: 40000 });
    await set(); r = await row();
    check(r.week && r.n.includes('kid*') && await old() === 2, '重新打开还是孩子，设置里有「这一周」，新手路线、一步一步学也在', r);
    await pick('adult'); r = Object.assign(await row(), await WHO.who(p), { fixed: await E(() => (document.querySelector('#who-fixed') || {}).innerText || ''), num: !!(await p.$('#who-gate')) });
    check(r.fixed && !r.num && r.band === 'kid', '孩子改成成年人：这里问不到苹果，改不了；不给算术题', r);
    await E(() => EchoWhoUI.close && EchoWhoUI.close()); await t.W(300); r = await WHO.who(p); check(r.band === 'kid', '关掉那一页：还是孩子', r);
    check(!t.errs.length, '没有报错', t.errs); await t.close();
  }

  // ---------- 4. 孩子和以前一样 ----------
  if (want('child')) {
    console.log('\n—— 孩子 ——');
    const read = async (who, base) => {
      const t = await open(who, { base }), p = t.p, out = {}, E = (f, a) => p.evaluate(f, a);
      const lines = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return ['没有 ' + s]; e.querySelectorAll('details').forEach(d => { d.open = true; }); return e.innerText.split('\n').map(x => x.trim()).filter(Boolean); }, s);
      for (const k of ['none', 'some', 'all']) { await t.seed(k); out['首页 ' + k] = await lines('#teach-home'); }
      await t.seed('some');
      await E(() => TeachHome.openMe()); await t.W(400); out['我的'] = await lines('#teach-home .te-cover, #teach-home');
      await t.seed('some'); await E(() => EchoTeach.E.settingsSheet()); await t.W(400); out['设置'] = await lines('#modal .sheet');
      await t.seed('some'); await E(() => { const b = document.createElement('button'); b.dataset.act = 'report'; document.body.appendChild(b); b.click(); b.remove(); }); await t.W(400); out['周报'] = await lines('#modal .sheet');
      await t.seed('some'); await E(() => { EchoTeach.E.S.homeTab = 'quiz'; EchoTeach.E.RT.oldHome = true; document.body.classList.remove('te-home'); EchoTeach.E.renderHome(); }); await t.W(400); out['以前的练习'] = await lines('#home');
      out.acts = await E(() => { EchoTeach.E.settingsSheet(); document.querySelectorAll('#modal details').forEach(d => { d.open = true; }); return [...document.querySelectorAll('#modal [data-act]')].map(b => b.dataset.act + (b.dataset.doc ? ':' + b.dataset.doc : '') + (b.dataset.m ? ':' + b.dataset.m : '')); });
      if (t.errs.length) out.errs = t.errs;
      await t.close(); return out;
    };
    const diff = (a, b) => { const x = {}, y = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const c = [...(b[k] || [])], m = (a[k] || []).filter(v => { const i = c.indexOf(v); if (i >= 0) { c.splice(i, 1); return false; } return true; }); if (m.length) x[k] = m; if (c.length) y[k] = c; } return { less: x, more: y }; };
    const kid = await read('kid');
    check(kid['周报'].length > 12 && !kid.errs, '孩子：周报打得开', kid.errs || kid['周报']);
    const need = [/这一周/, /家长密码/, /按课本|课本/, /谁在学/]; const st = kid['设置'].join('\n');
    check(need.every(x => x.test(st)), '孩子的设置：这一周、家长密码、课本都在', need.filter(x => !x.test(st)).map(String).concat(st));
    // 公开版的孩子没有 AI 聊天：「聊天安全」那一行只有以前留下要家长看的聊天时才有
    check(!/聊天安全/.test(st), '孩子没有聊天，也就没有「聊天安全」那一行', st);
    { const t = await open('kid', {}); await t.seed('some');
      const x = await t.p.evaluate(() => { const c = EchoTalk.concerns; EchoTalk.concerns = () => 1; EchoTeach.E.settingsSheet(); const s = document.querySelector('#modal').textContent; EchoTalk.concerns = c; return /聊天安全/.test(s); });
      check(x, '以前有一段要家长看的聊天：那一行还在'); await t.close(); }
    const none = await read(null), d0 = diff(kid, none);
    check(!Object.keys(d0.less).length && !Object.keys(d0.more).length, '还不知道是谁：和孩子看到的一样', d0);
    if (there) {
      const was = await read('kid', there.base), d = diff(was, kid);
      const bad = side => Object.entries(d[side]).flatMap(([k, v]) => v.filter(x => !CHANGED.some(c => c.at === k && (!c.less || side === 'less') && c.re.test(x))).map(x => k + '：' + x));
      check(!bad('less').length && !bad('more').length, '和 ' + arg('against') + ' 比：只有登记过的几处不同', { 少了: bad('less'), 多了: bad('more') });
    }
  }

  await br.close(); here.s.close(); if (there) there.s.close(); cloud.close();
  console.log('\n' + (fails ? fails + ' 项没过' : '都过了')); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
