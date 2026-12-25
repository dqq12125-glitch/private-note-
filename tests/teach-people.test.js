// 五个假人和几样「时间」上的事（tools/teach/TEACH.md §15「多几条测试」第 1、4、5、6 条）：node tests/teach-people.test.js
// 公开版（销售版 + 云端地址 + ?teach=1），真的页面、真的首页和上课画面，钟是假的（Date 往后拨，localStorage 记着，重新打开页面还在）。
//   people  五个人各走第 1、2、8 天和三周以后（第 29 天）：
//           br    巴西人，葡语手机，假的 iPhone 原生桥：点语言卡以后 5 分钟识别模型才好（之前 speechState 说手机上还没有、speechStart 回 preparing），
//                 好了以后手机自己认出他说的话（假识别照「这一题该说的话」说，识别本身拿不到答案）
//           kid   10 岁孩子（9–12），中文手机学英语，只上半节
//           ja    日本人学中文
//           droid 墨西哥的安卓（假的原生桥），手机认不了、也没登录；每天一进课就点「现在不方便 → 不能说」
//           vi    手机是越南语（界面退到英语，绝不退到中文），先点「没有我的语言」，学英语
//         每天：首页的大按钮打得开一样东西、走得完、回得到首页，没有一天卡住；「去用一下」给了就去，东西真的打开（记进 S.teach.err）；
//         「能说的」一天都不变少；三周以后先出「捡回来」，只这一次；画面上没有他看不懂的第三种文字（只按文字种类查，细的查法在 teach-days）
//   away   上了一半的课离开 21 天：先出「捡回来」、只一次，「能说的」总数一直不变小，捡完接着上那半节
//   night  23:50 上课、00:10 热身：同一个日子（天数不加、刚学的不因为过了零点就算两天证明过）；对照：睡一觉 8:00 再答就算第二天
//   late   一节课到 6 分半：一定进了「说下来」（慢的人每题 20 / 35 / 60 秒、半节、不能说的）；过了 6 分半不再出「耳朵 / 文字」和第二句新拼的句子
// 运行：node tests/teach-people.test.js                      都跑（同时开 3 个页面，约 25 分钟）
//       --only=br,kid,ja,droid,vi,away,night,late         只跑这几样（late = late-a20,late-a35,late-a60,late-k35,late-k60,late-m35）      --jobs=2  同时几个      --shots  每天首页拍一张（tests/screenshots/teach-people/）
//       --v  多打几行
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const FN = require('./fake-native');
const ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', ogg: 'audio/ogg', glb: 'model/gltf-binary', mp3: 'audio/mpeg', wasm: 'application/wasm' };
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').slice(n.length + 3);
const has = n => process.argv.includes('--' + n);
const ONLY = (arg('only') || '').split(',').filter(Boolean);
const JOBS = Math.max(1, Math.min(+(arg('jobs') || 3), 8));
const SHOTS = path.join(__dirname, 'screenshots', 'teach-people');
let fails = 0;
const out = [];
const check = (ok, what, extra) => { const s = (ok ? '✓ ' : '✗ ') + what + (!ok && extra !== undefined ? '\n    ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)).slice(0, 1200) : ''); console.log(s); out.push(s); if (!ok) fails++; return ok; };

// ---------- 页面里：假钟 ----------
// __clk.at(第几天, 几点, 几分)：2027 年 3 月 1 日算第 1 天；__clk.add(毫秒)：往后拨。记在 localStorage，重新打开页面照旧
function CLOCK() {
  if (window.__clk) return;
  const D = Date, real = () => D.now();
  let off = +(localStorage.getItem('__clk.off') || 0);
  class FD extends D {
    constructor(...a) { if (a.length) super(...a); else super(real() + off); }
    static now() { return real() + off; }
  }
  window.Date = FD;
  const keep = () => { try { localStorage.setItem('__clk.off', String(off)); } catch (e) { /* 存不了 */ } };
  window.__clk = {
    at(day, hh, mm) { off = new D(2027, 2, day, hh, mm || 0).getTime() - real(); keep(); return new FD().toString(); },
    add(ms) { off += ms; keep(); },
  };
}
// ---------- 页面里：上课时「听到」的就是该说的那句（名字、国家、数填好）----------
function FILL() {
  window.__fill = s => {
    const Cc = window.EchoTeach && EchoTeach.course; if (!Cc) return String(s || '');
    const S = window.EchoGame && EchoGame.S, own = (S && S.teach && S.teach.own) || {};
    return String(s || '').replace(/\{NAME(?::[A-Za-z]+)?\}/g, 'Leo')
      .replace(/\{COUNTRY(?::[A-Za-z]+)?\}/g, () => { const k = own.COUNTRY; return (k && (Cc.word(k) || {}).t) || 'Brazil'; })
      .replace(/\{N(?::[A-Za-z]+)?\}/g, () => (Cc.word('n.3') || {}).t || '3').replace(/\{[A-Z]+\d?(?::[A-Za-z]+)?\}/g, 'x');
  };
}
function HEAR() {
  const go = () => {
    if (!window.TeachLesson || !TeachLesson.T || !window.EchoTeach || !EchoTeach.course || !window.__fill) return false;
    const Cc = EchoTeach.course;
    TeachLesson.T.hear((exp, st) => { if (exp) return __fill(exp); if (st && st.show) { const e = Cc.view(st.show, EchoGame.S.teach.own.form); if (e && e.t) return __fill(e.t); } return 'hello'; });
    return true;
  };
  const iv = setInterval(() => { try { if (go()) clearInterval(iv); } catch (e) { /* 还没好 */ } }, 300);
}
function FAST() {
  const iv = setInterval(() => { try { if (window.TeachLesson && TeachLesson.T) { TeachLesson.T.fast(true); clearInterval(iv); } } catch (e) { /* 还没好 */ } }, 300);
}
// ---------- 页面里：巴西人的 iPhone。点语言卡（__br.t0）以后 5 分钟识别模型才好 ----------
function BR_SPEECH() {
  const PREP = { auth: 'authorized', mic: 'granted', onDevice: false, available: false, preparing: true, locale: 'en-US', engine: 'SpeechAnalyzer' };
  const READY = { auth: 'authorized', mic: 'granted', onDevice: true, available: true, locale: 'en-US', engine: 'SpeechAnalyzer' };
  const ready = () => { const t0 = +(localStorage.getItem('__br.t0') || 0); return !!t0 && Date.now() - t0 >= 300000; };
  // st：问过几次状态；asks：模型好了以前问的次数；vBefore：模型好了的那一刻，记忆里「说」最高到第几格（只听声音的不该往上走：≤ 1 = 只跟着念过）
  window.__br = { ready, prep: 0, ok: 0, said: [], st: 0, asks: 0, vBefore: null };
  const hook = () => {
    const N = window.EchoNative, F = window.__fakeNative;
    if (!N || !F || N.__br) return; N.__br = true;
    const st0 = N.speechState.bind(N), sp0 = N.speechStart.bind(N);
    N.speechState = id => {
      __br.st++;
      if (!ready()) __br.asks++;
      else if (__br.vBefore == null) { try { const k = EchoTeach.S.teach.k || {}; __br.vBefore = Math.max(0, ...Object.keys(k).map(i => k[i][6] || 0)); } catch (e) { /* 还没有存档 */ } }
      F.speech.state = Object.assign({}, ready() ? READY : PREP); return st0(id);
    };
    N.speechStart = (id, o) => {
      if (!ready()) { F.speech.state = Object.assign({}, PREP); F.speech.start = 'fail:preparing'; __br.prep++; return sp0(id, o); }
      F.speech.state = Object.assign({}, READY); F.speech.start = 'ok'; __br.ok++;
      const w = window.__fill ? __fill((window.TeachLesson && TeachLesson.T && TeachLesson.T.want) || '') : '';
      __br.said.push(w);
      F.speech.script = w ? [[120, 'voice', 1], [300, 'partial', w], [520, 'final', w], [600, 'voice', 0]] : [[120, 'voice', 1], [500, 'final', ''], [600, 'voice', 0]];
      return sp0(id, o);
    };
  };
  document.addEventListener('DOMContentLoaded', hook);
  setTimeout(hook, 0);
}
// ---------- 页面里：看得见的字（教学的几块画面、弹窗、提示条），一行一条 ----------
function TEXTS() {
  if (window.__txt) return;
  const seen = new Set(), got = [];
  window.__txt = { take: () => got.splice(0) };
  const SEL = '#teach, #teach-home, #teach-start, #teach-errand, #modal, .te-cover, #toast, .toast';
  const scan = () => {
    try {
      document.querySelectorAll(SEL).forEach(el => {
        if (el.hidden || !el.getClientRects().length) return;
        String(el.innerText || '').split('\n').forEach(s => { s = s.trim(); if (s && !seen.has(s)) { seen.add(s); got.push(s); } });
      });
    } catch (e) { /* 页面在换 */ }
  };
  setInterval(scan, 500);
}
// ---------- 页面里：「去用一下」、弹窗：点一下能往下走的（点了返回点的是什么）----------
function NUDGE() {
  const q = x => document.querySelector(x);
  const tag = q('#teach-errand .te-er-pick .te-tag, #teach-errand .te-er-cover .te-tag, #teach .te-er-cover .te-tag');
  if (tag) { tag.click(); return 'tag'; }
  const m = q('#modal'); if (m && !m.hidden) { const bs = [...m.querySelectorAll('button')].filter(b => b.offsetParent); const b = m.querySelector('[data-act=close]') || bs[bs.length - 1]; if (b) { b.click(); return 'modal'; } }
  const B = window.MonsterGame && MonsterGame._b && MonsterGame._b();
  if (B) {
    const end = q('[data-act=bEnd]'); if (end) { end.click(); return 'bEnd'; }
    if (B.def && !B.def.done) { const k = B.def.opts.findIndex(o => o.c), b = document.querySelectorAll('#b-panel [data-act=bDef]')[k]; if (b) { b.click(); return 'def'; } }
    if (B.turn === 'me') { const b = q('#b-panel [data-act=bMove]'); if (b) { b.click(); return 'move'; } }
    if (B.turn === 'task' && B.task) {
      const T = B.task;
      if (T.kind === 'ult' || T.listen) { const k = (T.lopts || T.opts || []).findIndex(o => o.c), b = q('#b-panel [data-act=' + (T.listen ? 'bLOpt' : 'bOpt') + '][data-i="' + k + '"]'); if (b) { b.click(); return 'opt'; } }
      const r = q('#b-panel [data-act=bRate][data-v="2"]') || q('#b-panel [data-act=bSelf]') || q('#b-panel [data-act=bSelfDone]') || q('#b-panel [data-act=bMic]'); if (r) { r.click(); return r.dataset.act; }
    }
    const nx = q('#battle [data-act=bNext], #b-panel button'); if (nx && B.over) { nx.click(); return 'bNext'; }
  }
  return '';
}

// 五个人
const PEOPLE = {
  br: { name: '巴西人（iPhone，识别模型晚 5 分钟才好）', loc: 'pt-BR', langs: ['pt-BR', 'pt'], tz: 'America/Sao_Paulo', ui: 'pt', course: 'en', who: 'adult', ios: true },
  kid: { name: '10 岁孩子，只上半节', loc: 'zh-CN', langs: ['zh-CN', 'zh'], tz: 'Asia/Shanghai', ui: 'zh', course: 'en', who: 'kid', hear: true },
  ja: { name: '学中文的日本人', loc: 'ja-JP', langs: ['ja-JP', 'ja'], tz: 'Asia/Tokyo', ui: 'ja', course: 'zh', who: 'adult', hear: true },
  droid: { name: '没有识别、一直「不能说」的安卓', loc: 'es-MX', langs: ['es-MX', 'es'], tz: 'America/Mexico_City', ui: 'es', course: 'en', who: 'adult', android: true, mute: true },
  vi: { name: '手机是越南语', loc: 'vi-VN', langs: ['vi-VN', 'vi'], tz: 'Asia/Ho_Chi_Minh', ui: 'en', course: 'en', who: 'adult', hear: true, none: true },
};
const DAYS = [1, 2, 8, 29];
// 一题大约几秒（TeachPlan.SEC 照 §4 的表）：每出一道新题，钟往后拨这么多，一节课的时间就像真的人
const PACE = { goal: 20, meet: 11, ear: 5.5, say: 8, swap: 24, look: 30, build: 15, reply: 8, pair: 22, letters: 22, talk: 60, end: 10, ask: 4 };
// 画面上不该有的文字（他的语言、要学的语言都不是这种字）
const SCRIPTS = { han: /\p{Script=Han}/u, kana: /[\p{Script=Hiragana}\p{Script=Katakana}]/u, hangul: /\p{Script=Hangul}/u, other: /[\p{Script=Cyrillic}\p{Script=Thai}\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Hebrew}]/u, viet: /[ơưđĐƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/u };
// 每种语言自己的名字（选语言的卡片、「没有我的语言」那一页）：就是要用那种文字写，不算
const ENDO = new Set(require('../i18n.js').LANGS.flatMap(x => [x.name, x.full]).filter(Boolean).concat(['English', 'Español', '日本語', '中文', 'Português', '繁體中文', 'Bahasa Indonesia']));
const NOT = { br: ['han', 'kana', 'hangul', 'other', 'viet'], kid: ['kana', 'hangul', 'other', 'viet'], ja: ['hangul', 'other', 'viet'], droid: ['han', 'kana', 'hangul', 'other', 'viet'], vi: ['han', 'kana', 'hangul', 'other', 'viet'] };

(async () => {
  const srv = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(ROOT, u === '/' ? 'index.html' : u);
    if (!f.startsWith(ROOT)) { r.writeHead(404); return r.end(); }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const URL = base + '/index.html?teach=1&edition=sales&cloud=' + encodeURIComponent('http://127.0.0.1:9') + '&look=new&live=1';
  const br = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));

  // 开一个人：一个干净的浏览器上下文
  async function person(o) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: o.loc, timezoneId: o.tz, hasTouch: true, permissions: ['microphone'] });
    await ctx.addInitScript(langs => { try { Object.defineProperty(navigator, 'languages', { get: () => langs.slice() }); Object.defineProperty(navigator, 'language', { get: () => langs[0] }); } catch (e) { /* 改不了 */ } }, o.langs || [o.loc]);
    await ctx.addInitScript(CLOCK); await ctx.addInitScript(FILL); await ctx.addInitScript(TEXTS); await ctx.addInitScript(FAST);
    if (o.hear) await ctx.addInitScript(HEAR);
    if (o.ios) {
      await ctx.addInitScript(FN.install, { platform: 'ios', edition: 'sales', key: null, pin: null, net: 'offline', speech: { state: { auth: 'authorized', mic: 'granted', onDevice: false, available: false, locale: 'en-US' }, start: 'fail:preparing', fin: true } });
      await ctx.addInitScript(() => { window.ECHO_IOS = 1; });
      await ctx.addInitScript(BR_SPEECH);
    }
    if (o.android) await ctx.addInitScript(FN.install, { platform: 'android', edition: 'sales', key: '', pin: null, net: 'offline' });
    if (o.errand !== 'world') await ctx.addInitScript(() => { const iv = setInterval(() => { if (window.TeachErrand) { TeachErrand.T.force = 'lesson'; clearInterval(iv); } }, 200); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    const E = (f, a) => p.evaluate(f, a);
    const W = ms => p.waitForTimeout(ms);
    const say = m => console.log('[' + o.id + '] ' + m);
    const state = () => E(() => {
      const T = window.TeachLesson && TeachLesson.T, x = T && TeachLesson.busy ? T.state() : null, h = document.querySelector('#teach-home');
      return { busy: !!(T && TeachLesson.busy), kind: x && x.kind, no: x && x.step ? x.step.no : null, phase: x && x.step ? x.step.phase : null, view: x && x.view, w: x && x.waiting, home: !!(h && h.offsetHeight > 0), scr: window.EchoTeach && EchoTeach.E ? EchoTeach.E.RT.scr : '', er: !!document.querySelector('#teach-errand:not([hidden])'), cover: !!document.querySelector('.te-cover'), mute: !!(window.EchoTeach && EchoTeach.mode && EchoTeach.mode().mute) };
    }).catch(() => ({}));
    const info = () => E(() => {
      const t = EchoGame.S.teach || {}, K = EchoTeach.know, P = EchoTeach.plan;
      return { stats: P ? P.stats() : null, ks: K ? K.stats() : null, day: K ? K.day() : null, days: t.days, err: Object.keys(t.err || {}), done: t.done || {}, owe: K ? K.owed().length : 0, away: t.away || null, at: t.at && t.at.run ? { kind: t.at.run.job && t.at.run.job.kind, l: t.at.run.job && t.at.run.job.lesson } : null, did: K ? t.did === K.day() : false };
    }).catch(e => ({ err: [], e: e.message }));
    const shot = async name => { if (!has('shots')) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, o.id + '-' + name + '.png') }).catch(() => { }); };
    // 不能说：打开「现在不方便」，点「不能说」，关上
    const muteNow = async () => {
      const did = await E(() => { try { return TeachLesson.T.tap('left'); } catch (e) { return false; } });
      if (!did) return false;
      await W(500);
      await E(() => { const r = document.querySelector('.te-cover .rows .te-tag'); if (r) r.click(); });
      await W(400);
      await E(() => { const d = document.querySelector('.te-cover .dim'); if (d) d.click(); });
      await W(600);
      return E(() => EchoTeach.mode().mute);
    };
    // 一路点下去，直到回到首页；记下这一趟出过的题、按过几次「不能说」
    // opt.pace：每道题都算这么多秒（慢的人）；opt.stop：出过这么多道题就停下（中途离开）
    async function drive(maxMs, opt) {
      opt = opt || {};
      let last = '', same = 0, lastNo = null, presses = 0, steps = 0; const t0 = Date.now(), kinds = [], log = [];
      while (Date.now() - t0 < maxMs) {
        await W(250);
        const s = await state();
        if (s.no != null && s.no !== lastNo) {
          if (opt.stop && steps >= opt.stop) return { home: false, left: true, kinds, log, presses, s };
          lastNo = s.no; steps++; await E(ms => __clk.add(ms), Math.round((opt.pace || PACE[s.kind] || 8) * 1000)).catch(() => { }); log.push(s.kind + (s.phase ? '/' + s.phase : ''));
        }
        if (s.kind && kinds[kinds.length - 1] !== s.kind) kinds.push(s.kind);
        if (o.mute && s.busy && !s.mute && !s.cover && /^(meet|say|swap|build|reply|talk|ear)$/.test(s.kind || '')) { if (await muteNow()) { presses++; same = 0; continue; } }
        const key = JSON.stringify(s);
        if (key !== last) { last = key; same = 0; continue; }
        same++;
        if (same >= 2) { const did = await E(NUDGE).catch(() => ''); if (did) { log.push('nudge:' + did); same = 0; continue; } }
        if (!s.busy) {
          if (s.home && same > 3) return { home: true, kinds, log, presses };
          if (same > 60) return { home: false, kinds, log, presses, s };
          continue;
        }
        if (same >= 2) { const x = await E(() => { const T = TeachLesson.T; for (const x of ['right!', 'go', 'mic']) { try { if (T.tap(x)) return x; } catch (e) { /* 这一屏没有 */ } } return ''; }).catch(() => ''); if (x && has('v')) log.push('tap:' + x); }
        if (same > 90) return { home: false, kinds, log, presses, s };
      }
      return { home: false, kinds, log, presses, timeout: true };
    }
    const toHome = () => p.waitForFunction(() => { const h = document.querySelector('#teach-home'); return h && h.offsetHeight > 0 && document.querySelector('#teach-home [data-home=main]'); }, null, { timeout: 90000 }).then(() => true, () => false);
    return { ctx, p, E, W, say, state, info, shot, drive, toHome, errs, close: () => ctx.close() };
  }

  // 第一次打开：选语言 → 谁来学 → 会多少（一点不会）→ 第一节就开始了
  async function firstOpen(t, o) {
    const { p, E, W } = t;
    await p.waitForSelector('#teach-start [data-lang]', { timeout: 90000 });
    await W(500);
    if (o.none) {   // 没有我的语言 → 这几种里看哪种最顺：英语
      t.ui0 = await E(() => EchoTeach.ui);
      await p.locator('[data-act=teUiNone]').first().click(); await W(900);
      const rows = await E(() => [...document.querySelectorAll('.te-cover .rows .te-tag')].map(b => b.innerText.trim()));
      t.noneRows = rows;
      await E(() => { const b = [...document.querySelectorAll('.te-cover .rows .te-tag')].find(x => /English/.test(x.innerText)); if (b) b.click(); });
      await W(900);
      await E(() => { const d = document.querySelector('.te-cover .dim'); if (d) d.click(); }); await W(900);
    }
    if (o.ios) await E(() => localStorage.setItem('__br.t0', String(Date.now())));
    await p.locator('#teach-start [data-lang=' + o.course + ']').first().click();
    await W(1500);
    // 学的就是界面语言（越南人看英语界面学英语）：「就学它」→ 意思用「更简单的英语」，都是第一行
    t.covers = [];
    for (let i = 0; i < 4; i++) {
      const c = await E(() => { const c = document.querySelector('.te-cover'); if (!c) return null; const r = c.querySelector('.rows .te-tag'); const s = c.innerText.replace(/\s+/g, ' ').trim(); if (r) r.click(); return s; }).catch(() => null);
      if (c == null) break;
      t.covers.push(c); await W(1500);
    }
    await p.waitForSelector('#teach-start [data-who=' + o.who + ']', { timeout: 90000 });
    await p.locator('[data-who=' + o.who + ']').first().click(); await p.locator('#who-sure [data-w=yes]').click(); await require('./who-kit.js').look(p);   // 「你选的是……对吗？」；成年人紧接着选样子
    if (/kid|small/.test(o.who)) {   // 请家长设密码：先算一道题（game.js 的 firstPin），再到数字键盘；这里先不设
      await p.waitForSelector('#who-sum'); const m = /(\d+) × (\d+)/.exec(await p.locator('#who-sum').textContent());
      for (const d of String(m[1] * m[2])) await p.locator('#who-pad [data-k="' + d + '"]').click();
      await p.locator('#who-ok').click(); await p.locator('#modal:has(#pin-pad) [data-act=close]').click();
    }
    await p.waitForSelector('[data-know=none]');
    await p.locator('[data-know=none]').first().click();
  }

  // 一个人走四天
  async function walk(id) {
    const o = Object.assign({ id }, PEOPLE[id]), t = await person(o), { E, say } = t, T0 = Date.now();
    const lines = [], days = [];
    let can = 0, backs = [], texts = [];
    try {
      for (const d of DAYS) {
        await t.p.goto(base + '/tools/perf/blank.html').catch(() => { });
        await E(d => __clk.at(d, 18, 0), d).catch(() => { });
        await t.p.goto(URL);
        const row = { d, jobs: [], ok: true, gifts0: 0, gifts: 0, opened: [], why: '' };
        if (d === 1) {
          await firstOpen(t, o);
          const r = await t.drive(600000);
          row.jobs.push({ kind: 'first', home: r.home, n: r.log.length, presses: r.presses });
          if (!r.home) { row.ok = false; row.why = '第一节没回到首页 ' + JSON.stringify(r.s || r.timeout || '') + ' ' + r.log.slice(-8).join(' '); }
        } else if (!(await t.toHome())) { row.ok = false; row.why = '没到首页'; }
        await t.shot('d' + d + '-home');
        const i0 = await t.info(); row.gifts0 = d === 1 ? 0 : i0.err.length;
        if (d > 1) row.first = await E(() => { const j = EchoTeach.today(); return j ? j.kind : ''; });
        for (let k = 0; k < 4 && row.ok; k++) {
          const job = await E(() => { const j = EchoTeach.today(); return j ? { kind: j.kind, lesson: j.lesson || null, part: j.part || null, resume: !!j.resume } : null; });
          if (!job || /^(done|end)$/.test(job.kind)) { row.last = job && job.kind; break; }
          if (o.who === 'kid' && job.kind === 'lesson' && job.part === 'all') { row.ok = false; row.why = '孩子默认是半节，给了整节'; break; }
          if (job.kind === 'back') backs.push(d);
          const before = await t.info();
          await t.p.locator('#teach-home [data-home=main]').first().click();
          const r = await t.drive(480000);
          const after = await t.info();
          row.jobs.push({ kind: job.kind, lesson: job.lesson, part: job.part, home: r.home, n: r.log.length, presses: r.presses, kinds: r.kinds.join('>') });
          if (!r.home) { row.ok = false; row.why = job.kind + ' ' + (job.lesson || '') + ' 没回到首页 ' + JSON.stringify(r.s || r.timeout || '') + ' ' + r.log.slice(-8).join(' '); break; }
          if (job.kind === 'use' && after.err.length <= before.err.length) { row.ok = false; row.why = '「去用一下」' + job.lesson + ' 走完了可是没打开东西'; break; }
        }
        const i1 = await t.info();
        row.gifts = i1.err.length; row.opened = i1.err.slice(row.gifts0);
        row.stats = i1.stats; row.days = i1.days; row.owe = i1.owe; row.did = i1.did;
        const sayN = (i1.ks && i1.ks.say) || 0;
        if (sayN < can) { row.ok = false; row.why += '「能说的」从 ' + can + ' 变成 ' + sayN; }
        can = Math.max(can, sayN); row.say = sayN; row.met = i1.ks && i1.ks.met;
        if (o.ios) row.br = await E(() => ({ ok: __br.ok, st: __br.st, asks: __br.asks, ready: __br.ready(), vBefore: __br.vBefore })).catch(() => null);
        texts = texts.concat(await E(() => __txt.take()).catch(() => []));
        days.push(row);
        say('第 ' + d + ' 天：' + row.jobs.map(j => j.kind + (j.lesson ? ' ' + j.lesson + (j.part ? j.part : '') : '')).join('、') + '；打开 ' + (row.opened.join(' ') || '没有') + '；能说的 ' + sayN + '、见过 ' + row.met + (o.mute ? '、等开口 ' + row.owe : '') + (row.ok ? '' : '  ✗ ' + row.why));
      }
      if (o.ios) t.br = await E(() => ({ prep: __br.prep, ok: __br.ok, said: __br.said.slice(0, 40), ready: __br.ready(), sessions: __fakeNative.speech.sessions, feeds: __fakeNative.speech.feeds.length, log: (EchoTalk.speechLog ? EchoTalk.speechLog() : []).slice(-6) }));
      if (o.mute) t.mode = await E(() => EchoTeach.mode());
    } catch (e) { days.push({ d: '?', ok: false, why: '走的时候出错：' + e.message.slice(0, 300) }); }
    lines.push(...texts);
    say('走完了，用了 ' + Math.round((Date.now() - T0) / 1000) + ' 秒');
    const r = { id, o, days, backs, texts: lines, errs: t.errs.slice(), br: t.br, noneRows: t.noneRows, covers: t.covers, ui0: t.ui0 };
    await t.close();
    return r;
  }

  // ---------- 几样「时间」上的事：共用的小工具 ----------
  // 第 d 天 hh:mm 打开 App（先离开页面、拨钟、再打开）
  async function openAt(t, d, hh, mm) {
    await t.p.goto(base + '/tools/perf/blank.html').catch(() => { });
    await t.E(a => __clk.at(a[0], a[1], a[2]), [d, hh, mm || 0]).catch(() => { });
    await t.p.goto(URL);
  }
  // 首页的大按钮一样一样做，做到「今天够了」；each(job, 结果) 每做完一样叫一次
  async function doJobs(t, max, opt, each) {
    const out = [];
    for (let k = 0; k < (max || 4); k++) {
      if (!(await t.toHome())) { out.push({ job: null, home: false }); break; }
      const job = await t.E(() => { const j = EchoTeach.today(); return j ? { kind: j.kind, lesson: j.lesson || null, part: j.part || null, resume: !!j.resume } : null; });
      if (!job || /^(done|end)$/.test(job.kind)) break;
      await t.p.locator('#teach-home [data-home=main]').first().click();
      const r = await t.drive(480000, opt);
      out.push({ job, home: r.home, kinds: r.kinds, log: r.log, s: r.s });
      if (each) await each(job, r);
      if (!r.home) break;
    }
    return out;
  }
  const label = js => js.map(j => (j.job ? j.job.kind + (j.job.lesson ? ' ' + j.job.lesson + (j.job.part && j.job.part !== 'all' ? j.job.part : '') : '') + (j.job.resume ? '（接着）' : '') : '?') + (j.home ? '' : ' ✗没回首页')).join('、');
  const blankSay = () => ({ loc: 'zh-CN', langs: ['zh-CN', 'zh'], tz: 'Asia/Shanghai', course: 'en', who: 'adult', hear: true });

  // ---------- 第 4 条：上了一半的课离开 21 天 ----------
  async function away() {
    const o = Object.assign(blankSay(), { id: 'away' }), t = await person(o), C = [], ck = (ok, w, x) => { C.push([!!ok, w, x]); return ok; };
    const sayN = async () => { const i = await t.info(); return i.ks ? i.ks.say : -1; };
    const nums = () => t.E(() => { const e = document.querySelector('#teach-home .te-sh-nums'); return e ? e.innerText.trim() : ''; });
    let low = 0, drop = null; const seq = [];
    const watch = async w => { const n = await sayN(); seq.push(w + '：' + n); if (n < low && !drop) drop = w; low = Math.max(low, n); };
    try {
      await openAt(t, 1, 18); await firstOpen(t, o);
      const r1 = await t.drive(600000); await doJobs(t); await watch('第 1 天');
      ck(r1.home, '第 1 天：第一节走完');
      for (const d of [2, 3]) { await openAt(t, d, 18); const js = await doJobs(t); ck(js.length && js.every(j => j.home), '第 ' + d + ' 天：' + label(js)); await watch('第 ' + d + ' 天'); }
      // 第 4 天：上到第 7 题，关掉 App
      await openAt(t, 4, 18); await t.toHome();
      const j4 = await t.E(() => { const j = EchoTeach.today(); return j && { kind: j.kind, lesson: j.lesson }; });
      await t.p.locator('#teach-home [data-home=main]').first().click();
      const half = await t.drive(300000, { stop: 7 });
      const i4 = await t.info(); await watch('第 4 天上到一半');
      ck(half.left && i4.at && i4.at.kind === 'lesson' && i4.at.l === j4.lesson, '第 4 天：' + j4.lesson + ' 上到第 7 题关掉 App，那一节存着', { left: half.left, at: i4.at, j4 });
      const say4 = await sayN();
      // 21 天以后
      await openAt(t, 25, 18); const okHome = await t.toHome();
      const j25 = await t.E(() => { const j = EchoTeach.today(); return j && { kind: j.kind, n: j.n, of: j.of }; });
      const n25 = await nums(), s25 = await sayN();
      await t.shot('back-home');
      ck(okHome && j25 && j25.kind === 'back', '21 天以后打开：先出「捡回来」（比没上完的那一节先）', j25);
      ck(s25 >= say4 && s25 > 0 && new RegExp('\\b' + s25 + '\\b').test(n25), '首页写「' + n25 + '」：能说的 ' + s25 + '，走以前 ' + say4 + '，没变小', { n25, s25, say4 });
      await watch('第 25 天打开');
      const js = await doJobs(t, 5, null, async job => { await watch('做完 ' + job.kind); });
      ck(js.filter(j => j.job && j.job.kind === 'back').length === 1, '这一天：' + label(js) + '；「捡回来」只一次');
      // 捡完那一页可以直接点下去接着上（同一趟里），也可以回首页再点：两种都看这一节的题——没有再从「目标」开头、今天记了一次上完
      const after = await t.E(() => { const g = EchoTeach.S.teach.log || {}, at = EchoTeach.S.teach.at; return { runs: (g.runs || []).slice(), left: !!(at && at.run), day: EchoTeach.know.day() }; });
      const lessonLog = js.length >= 2 && js[1].job && js[1].job.kind === 'lesson' ? js[1].log || [] : (js[0] && js[0].log ? js[0].log.slice(js[0].log.findIndex(x => /^end\b/.test(x)) + 1) : []);
      const ran = after.runs.filter(r => r.l === j4.lesson && r.d === after.day);
      ck(ran.length && !after.left && lessonLog.length && !lessonLog.some(x => /^goal\b/.test(x)) && (js.length < 2 || js[1].job.resume),
        '捡完接着上那一节（' + j4.lesson + '，从上次停下的地方：先热身、不再从头）：' + label(js), { ran, lessonLog: lessonLog.slice(0, 10), left: after.left });
      ck(js.every(j => j.home), '每一样都走完、回到首页', label(js));
      await openAt(t, 25, 21); await t.toHome(); const again = await t.E(() => EchoTeach.today().kind); await watch('第 25 天晚上再打开');
      await openAt(t, 26, 18); await t.toHome(); const next = await t.E(() => EchoTeach.today().kind); await watch('第 26 天打开');
      const n26 = await nums();
      ck(again !== 'back' && next !== 'back', '同一天晚上、第二天再打开：都不再「捡回来」（' + again + '、' + next + '）');
      ck(!drop, '「能说的」一次都没变小：' + seq.join('，'), drop);
      ck(new RegExp('\\b' + (await sayN()) + '\\b').test(n26), '第 26 天首页：' + n26);
    } catch (e) { ck(false, '走的时候出错：' + e.message.slice(0, 300)); }
    const errs = t.errs.slice(); await t.close();
    return { id: 'away', name: '上了一半的课离开 21 天（§15 第 4 条）', C, errs };
  }

  // ---------- 第 5 条：23:50 上课、00:10 热身，是同一个日子 ----------
  async function night() {
    const o = { id: 'night', loc: 'en-US', langs: ['en-US', 'en'], tz: 'America/New_York', course: 'es', who: 'adult', hear: true };
    const t = await person(o), C = [], ck = (ok, w, x) => { C.push([!!ok, w, x]); return ok; };
    const snap = () => t.E(() => { const s = EchoTeach.S.teach; return { k: JSON.parse(JSON.stringify(s.k || {})), days: s.days, day: EchoTeach.know.day(), at: new Date().toTimeString().slice(0, 5) }; });
    // 记录：[s, d, n, l, e, ed, v, vd, …]
    const N = 2, ED = 5, VD = 7, ET = 10, VT = 11;
    try {
      await openAt(t, 1, 18); await firstOpen(t, o); await t.drive(600000); await doJobs(t);
      await openAt(t, 2, 23, 50); await t.toHome();
      const m0 = await t.E(() => Math.floor(Date.now() / 60000));          // 23:50 这一趟从这一分钟开始（et / vt 记的是分钟）
      const j2 = await t.E(() => EchoTeach.today().kind);
      const js2 = await doJobs(t);
      const A = await snap();
      ck(j2 === 'lesson' && js2.length && js2.every(j => j.home), '第 2 天 23:50 上课：' + label(js2) + '，上完 ' + A.at);
      // 过了零点
      await openAt(t, 3, 0, 10); await t.toHome();
      const B0 = await snap(), j3 = await t.E(() => { const j = EchoTeach.today(); return { kind: j.kind, more: j.more && j.more.kind }; });
      await t.shot('night-0010');
      ck(B0.day === A.day && B0.days === A.days, '00:10 打开：还是同一个日子（第几天 ' + A.day + ' → ' + B0.day + '，来过几天 ' + A.days + ' → ' + B0.days + '）');
      ck(j3.kind !== 'lesson' && j3.kind !== 'back', '首页还是「今天」的样子（' + j3.kind + '），不是新一天的课', j3);
      const more = await t.E(() => { const w = EchoTeach.t('home.more'); const b = [...document.querySelectorAll('#teach-home button')].find(x => x.innerText.trim() === w); if (b) { b.click(); return true; } return false; });
      const r3 = more ? await t.drive(480000) : { log: [], home: false };
      const warm = r3.log.filter(x => /\/warm$/.test(x)).length;
      ck(more && r3.home && warm > 0, '00:10 点「再上一节」：先热身（' + warm + ' 题），走完', r3.log.slice(0, 12));
      const B = await snap();
      const old = Object.keys(A.k), asked = old.filter(id => B.k[id] && B.k[id][N] > A.k[id][N]);
      // 只看 23:50 那一趟里听懂 / 说对过的：第 1 天听过、23:50 没再听到的，00:10 又听懂算第二个日子，本来就对
      const grew = old.filter(id => B.k[id] && ((A.k[id][VT] >= m0 && B.k[id][VD] > A.k[id][VD]) || (A.k[id][ET] >= m0 && B.k[id][ED] > A.k[id][ED])));
      const same = old.filter(id => B.k[id] && B.k[id][N] > A.k[id][N] && (A.k[id][VT] >= m0 || A.k[id][ET] >= m0));
      ck(asked.length > 0, '00:10 又答了 ' + asked.length + ' 个 23:50 以前答过的', asked);
      ck(same.length > 0 && !grew.length, '其中 ' + same.length + ' 个 23:50 刚听懂 / 说对过：都不算「又一个日子说对 / 听懂」（说对过几个日子、听懂过几个日子一个都没多）', grew.map(id => [id, A.k[id], B.k[id]]));
      ck(B.day === A.day && B.days === A.days, '热身完了还是同一个日子、来过几天没多');
      // 对照：睡一觉，8:30 再来
      await openAt(t, 3, 8, 30); await t.toHome();
      const C0 = await snap();
      ck(C0.day === A.day + 1, '对照：8:30 打开是第二个日子（第几天 ' + A.day + ' → ' + C0.day + '）');
      const js3 = await doJobs(t);
      const D = await snap();
      const up = old.filter(id => A.k[id][VD] >= 1 && D.k[id] && D.k[id][VD] > B.k[id][VD]);
      ck(js3.length && js3.every(j => j.home) && up.length > 0, '对照：8:30 ' + label(js3) + '，' + up.length + ' 个昨晚说对过的算多了一个日子', up);
      ck(D.days === A.days + 1, '对照：8:30 答过题以后「来过几天」多了一天（' + A.days + ' → ' + D.days + '；只打开首页不算）');
    } catch (e) { ck(false, '走的时候出错：' + e.message.slice(0, 300)); }
    const errs = t.errs.slice(); await t.close();
    return { id: 'night', name: '23:50 上课、00:10 热身（§15 第 5 条）', C, errs };
  }

  // ---------- 第 6 条：一节课到 6 分半一定进了「说下来」 ----------
  // who：adult 整节 / kid 半节；pace：每道题几秒；mute：一进课就点「不能说」
  async function late(id, who, pace, mute) {
    const o = Object.assign(blankSay(), { id, who, mute: !!mute }), t = await person(o), C = [], ck = (ok, w, x) => { C.push([!!ok, w, x]); return ok; };
    const steps = () => t.E(() => { const g = EchoTeach.S.teach.log || {}; return { steps: (g.steps || []).slice(), runs: (g.runs || []).slice() }; });
    const LATE = { all: [390, 510], a: [210, 300], b: [300, 420] };
    const after2 = ['goal', 'meet', 'talk', 'end', 'ear'];
    const look = (g0, g1, what) => {
      const seg = g1.steps.slice(g0.steps.length), cut = seg.findIndex(x => x[0] === 'end'), les = cut >= 0 ? seg.slice(0, cut + 1) : seg;
      const run = g1.runs[g0.runs.length] || {}, part = run.p || 'all', [a, b] = LATE[part] || LATE.all;
      let cum = 0, talkAt = -1; const bad1 = [], bad2 = [];
      les.forEach(([k, sec]) => { if (k === 'talk' && talkAt < 0) talkAt = cum; if (cum >= a && /^(letters|pair)$/.test(k)) bad1.push(k + '@' + cum); if (cum >= b && !after2.includes(k)) bad2.push(k + '@' + cum); cum += sec; });
      const total = cum;
      ck(talkAt >= 0, what + '（' + (part === 'all' ? '整节' : '半节 ' + part) + '，' + les.length + ' 题，共 ' + Math.round(total) + ' 秒）：进了「说下来」，在第 ' + Math.round(talkAt) + ' 秒', les.map(x => x[0] + ':' + x[1]).join(' '));
      ck(!bad1.length && !bad2.length, what + '：过了 ' + a + ' 秒不再出字母 / 配对，过了 ' + b + ' 秒只剩见新的、耳朵、说下来', { bad1, bad2 });
      return { part, total, talkAt };
    };
    try {
      await openAt(t, 1, 18); await firstOpen(t, o);
      let g0 = { steps: [], runs: [] };
      const r1 = await t.drive(600000, { pace });
      ck(r1.home, '第 1 天走完、回到首页', r1.s || r1.log.slice(-6));
      look(g0, await steps(), '第 1 天');
      await openAt(t, 2, 18); await t.toHome();
      g0 = await steps();
      await t.p.locator('#teach-home [data-home=main]').first().click();
      const r2 = await t.drive(600000, { pace });
      ck(r2.home, '第 2 天走完、回到首页', r2.s || r2.log.slice(-6));
      look(g0, await steps(), '第 2 天');
    } catch (e) { ck(false, '走的时候出错：' + e.message.slice(0, 300)); }
    const errs = t.errs.slice(); await t.close();
    return { id, name: '慢的人：' + (who === 'kid' ? '孩子半节' : '整节') + '，每题 ' + pace + ' 秒' + (mute ? '，不能说' : '') + '（§15 第 6 条）', C, errs };
  }
  const LATES = { 'late-a20': ['adult', 20], 'late-a35': ['adult', 35], 'late-a60': ['adult', 60], 'late-k35': ['kid', 35], 'late-k60': ['kid', 60], 'late-m35': ['adult', 35, true] };
  const SECTIONS = Object.assign({ away, night }, ...Object.keys(LATES).map(k => ({ [k]: () => late(k, ...LATES[k]) })));
  function report(r) {
    console.log('\n—— ' + r.name + ' ——');
    r.C.forEach(([ok, w, x]) => check(ok, w, x));
    check(!r.errs.length, '没有报错', r.errs.slice(0, 5));
  }

  function judge(r) {
    const o = r.o;
    console.log('\n—— ' + o.name + ' ——');
    for (const row of r.days) check(row.ok, '第 ' + row.d + ' 天打得开、走得完、回到首页' + (row.jobs ? '（' + row.jobs.map(j => j.kind + (j.lesson ? ' ' + j.lesson + (j.part || '') : '')).join('、') + '）' : ''), row.why || row);
    const full = r.days.filter(x => x.jobs && x.jobs.some(j => j.kind === 'first' || (j.kind === 'lesson' && j.part !== 'b')));
    check(full.every(x => x.opened.length > 0), '上了一节（或上半节）的那天，「去用一下」都打开了一样东西：' + r.days.map(x => '第 ' + x.d + ' 天 ' + ((x.opened || []).join(' ') || '—')).join('，'), full.filter(x => !x.opened.length).map(x => x.d));
    const halfB = r.days.filter(x => x.jobs && x.jobs.length && x.jobs.every(j => j.kind !== 'first' && !(j.kind === 'lesson' && j.part !== 'b')) && !x.opened.length);
    if (halfB.length) console.log('    （第 ' + halfB.map(x => x.d).join('、') + ' 天只上了下半节：这一节的东西前一天已经打开了，§4「下半节是明天的」）');
    check(JSON.stringify(r.backs) === '[29]', '三周以后先出「捡回来」，只这一次（别的日子没有）', r.backs);
    const d29 = r.days.find(x => x.d === 29);
    check(d29 && d29.first === 'back' && (d29.jobs.length >= 2 || d29.did), '第 29 天：先捡回来，同一天接着上（捡完的那页直接点下去，或者回首页再点）', d29 && { jobs: d29.jobs, did: d29.did });
    const bad = r.texts.filter(s => !ENDO.has(s.trim()) && NOT[r.id].some(k => SCRIPTS[k].test(s)));
    check(!bad.length, '画面上的字只有他的语言和要学的语言（看过 ' + r.texts.length + ' 行）', bad.slice(0, 12));
    check(!r.errs.length, '没有报错', r.errs.slice(0, 5));
    if (r.id === 'br') {
      const b = r.br || {}, d1 = r.days[0] || {}, b1 = d1.br || {};
      check(b1.asks >= 3, '模型没好的那 5 分钟里，每道说的题以前都再问一次手机（问了 ' + b1.asks + ' 次）', b1);
      check(b1.vBefore != null && b1.vBefore <= 1, '模型没好的时候只听有没有声音：一句都没算「说对过」（记忆里「说」最高第 ' + b1.vBefore + ' 格，1 = 跟着念过）', b1);
      check(b1.ready && b1.ok > 0, '第 1 天模型好了以后，同一节课里口语题就用手机自己的识别打分（' + b1.ok + ' 次，不用重开 App）', b1);
      check(b.ok > b1.ok && b.sessions > 0 && b.feeds > 0, '以后几天都用手机自己的识别（一共 ' + b.ok + ' 次）', { ok: b.ok, sessions: b.sessions, feeds: b.feeds });
      check((r.days.find(x => x.d === 2) || {}).say > 0, '第 2 天：第 1 天后半节打过分的又说对一次，变成「能说的」', r.days.map(x => x.say));
    }
    if (r.id === 'droid') {
      check(r.days.every(x => !x.jobs || !x.jobs.some(j => j.kind === 'first' || j.kind === 'lesson') || x.jobs.reduce((a, j) => a + (j.presses || 0), 0) > 0), '每天进课都点了「不能说」', r.days.map(x => x.jobs && x.jobs.map(j => j.kind + ':' + j.presses)));
      check(r.days.every(x => x.say === 0) && r.days.some(x => x.owe > 0), '一句没说过：「能说的」一直是 0，答过的记进「等你开口」', r.days.map(x => [x.say, x.owe]));
    }
    if (r.id === 'vi') check(r.ui0 === 'en', '越南语手机：界面先用英语（不是中文）', r.ui0);
    if (r.id === 'vi') check(Array.isArray(r.noneRows) && r.noneRows.some(x => /English/.test(x)) && !r.noneRows.some(x => /Tiếng|Việt/.test(x)), '「没有我的语言」里给的是七种，挑了英语', r.noneRows);
    if (r.id === 'kid') check(r.days.every(x => !x.jobs || x.jobs.every(j => j.kind !== 'lesson' || j.part !== 'all')), '孩子每天上的都是半节');
  }

  try {
    // 「late」= 六个慢的人都跑
    const ids = Object.keys(PEOPLE).concat(Object.keys(SECTIONS)).filter(k => !ONLY.length || ONLY.includes(k) || (ONLY.includes('late') && /^late-/.test(k)));
    const res = [], q = ids.slice();
    await Promise.all(Array.from({ length: Math.min(JOBS, q.length) }, async () => { while (q.length) { const id = q.shift(); res.push(PEOPLE[id] ? await walk(id) : await SECTIONS[id]()); } }));
    ids.forEach(id => { const r = res.find(x => x.id === id); if (r) (PEOPLE[id] ? judge(r) : report(r)); });
  } catch (e) { check(false, '出错：' + (e && e.stack || e)); }
  await br.close(); srv.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('✗ 测试自己出错了：' + (e && e.stack || e)); process.exit(1); });
