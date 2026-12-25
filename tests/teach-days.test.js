// 头 8 天每一个字（tools/teach/TEACH.md §15「第一批还要有」第 1 条、「多几条测试」第 3 条）：
//   公开版的新玩家，七种界面语言各走一遍头 8 天：第一次打开、第 0 和 1 座岛的课、「去用一下」（开场、守卫、岛上的人）、
//   首页、大地图（菜单、背包、手册、地图、和人说话、告示牌、剧情）、对战（野生、训练师、岛主）。
//   一路上记下：取过的每一个键（EchoI18n.t / h / raw）、每一句台词的意思（line / gloss）、每一个名字（label / pick），
//   画面上出现过的每一段字（DOM 里看得见的、画在 canvas 上的、alert / confirm）。
//   然后算：
//     1. 取过的键七种语言都有（繁体可以从简体转；不认识的语言当英语）；名字、台词意思在这门语言里有；
//        英语界面那一遍学的是西语：那门课自己的台词、意思（teach/data/mean-*）只看英语界面，别的界面语言学西语时有自己的一份
//     2. 画面上的字，不是他的语言、也不是要学的语言的：0 个（§15「多几条测试」第 3 条）；
//     3. 没翻成界面语言的剧情台词：西葡日印这一段不放（不拿英文顶上），中文、英语界面照旧，繁体用简体转的意思（world.js 的 untold）。
// 运行：node tests/teach-days.test.js            七种都走（同时走 3 种，一种 15–20 分钟，一共约 45 分钟）
//       --jobs=4     同时走几种
//       --ui=es,pt   只走这几种      --days=3   只走头 3 天      --again  不开浏览器，拿 tests/logs/teach-days-*.json 重新算
//       --list       不过的全列出来    --shots    每天拍几张（tests/screenshots/teach-days/）
//       --save       把 days8.json 写进 tools/i18n/（七种语言、8 天都走了才写）
// 记下来的：tests/logs/teach-days-<语言>.json（原始记录），days8.json（头 8 天出现过的键、名字、台词，给翻译用）。
//   days8.json 平常写在系统的临时文件夹（跑测试不改仓库里的文件，只走几种语言、几天的半份也不会盖掉它）；七种都走完、要更新仓库里那份时加 --save
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const WHO = require('./who-kit.js');
const ROOT = path.join(__dirname, '..');
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').slice(n.length + 3);
const has = n => process.argv.includes('--' + n);
const UIS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'];
// 界面语言 → 学哪门、手机的地区
const COURSE = { zh: 'en', en: 'es', es: 'en', pt: 'en', ja: 'en', 'zh-Hant': 'en', id: 'en' };
const LOCALE = { zh: 'zh-CN', en: 'en-US', es: 'es-MX', pt: 'pt-BR', ja: 'ja-JP', 'zh-Hant': 'zh-TW', id: 'id-ID' };
const WANT = (arg('ui') || UIS.join(',')).split(',').filter(Boolean);
const DAYS = +(arg('days') || 8), JOBS = Math.max(1, Math.min(+(arg('jobs') || 3), 7));
const LOGS = path.join(__dirname, 'logs'), SHOTS = path.join(__dirname, 'screenshots', 'teach-days');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, has('list') ? 1e6 : 1500))); if (!c) fails++; return c; };

// ---------- 页面里：记下取过的字和画面上的字 ----------
// 在别的脚本以前装好：window.EchoI18n 一赋值就把 t / h / raw / line / gloss / label / pick 包一层
function RECORDER() {
  if (window.__days) return;
  const seen = new Set(), buf = [];
  const R = window.__days = { day: +(localStorage.getItem('__days.day') || 0), buf };
  const where = () => {
    let s = '';
    try { s = (window.EchoTeach && EchoTeach.E && EchoTeach.E.RT.scr) || ''; } catch (e) { /* 还没开 */ }
    try { const T = window.TeachLesson && TeachLesson.busy && TeachLesson.T.state(); if (T && T.kind) s += '/' + T.kind; } catch (e) { /* 没有 */ }
    try { if (document.querySelector('#teach-errand:not([hidden])')) s += '/errand'; if (document.querySelector('#teach-start')) s += '/start'; } catch (e) { /* 没有 */ }
    try { if (document.body.classList.contains('scr-battle')) s += '/battle'; const d = window.EchoWorld && EchoWorld._debug && EchoWorld._debug(); if (d && d.dlg) s += '/dlg'; if (d && d.M) s += '@' + d.M.id; } catch (e) { /* 没有 */ }
    return 'd' + R.day + ':' + s;
  };
  R.where = where;
  const add = (k, o) => { const sig = k + '\u0001' + JSON.stringify(o); if (seen.has(sig)) return; seen.add(sig); o.k = k; o.at = where(); buf.push(o); };
  R.add = add;
  const strip = v => (typeof v === 'string' ? v : Array.isArray(v) ? v.join(' ') : v && typeof v === 'object' ? Object.values(v).join(' ') : v == null ? '' : String(v)).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  let api = null;
  const wrap = I => {
    const o = {};
    ['t', 'h', 'raw', 'line', 'gloss', 'label', 'pick'].forEach(n => { o[n] = I[n]; });
    const cur = l => l || I.lang(), LS = ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id'], ks = x => Object.keys(x).filter(k => LS.includes(k) && typeof x[k] === 'string' && (k !== 'id' || ['es', 'pt', 'ja'].some(j => x[j] != null)));   // 数据自己的 id 不算印尼语（i18n.js 的 at）
    I.t = function (k, p, l) { const v = o.t.call(this, k, p, l); add('key', { key: k, l: cur(l), out: strip(v) }); return v; };
    I.h = function (k, p, l) { const v = o.h.call(this, k, p, l); add('key', { key: k, l: cur(l), out: strip(v) }); return v; };
    I.raw = function (k, l) { const v = o.raw.call(this, k, l); add('key', { key: k, l: cur(l), out: strip(v), raw: 1 }); return v; };
    I.line = function (en, q) { const v = o.line.call(this, en, q); add('line', { en: String(en == null ? '' : en), l: (q && q.ui) || I.lang(), lang: (q && q.lang) || '', out: v == null ? null : strip(v) }); return v; };
    I.gloss = function (x, tg) { const v = o.gloss.call(this, x, tg); if (x && typeof x === 'object') add('gloss', { zh: typeof x.zh === 'string' ? x.zh : '', en: typeof x.en === 'string' ? x.en : '', ks: ks(x), tg: tg || '', l: I.lang(), out: v == null ? null : strip(v) }); return v; };
    I.label = function (x) { const v = o.label.call(this, x); if (x && typeof x === 'object') add('label', { zh: typeof x.zh === 'string' ? x.zh : '', en: typeof x.en === 'string' ? x.en : '', ks: ks(x), l: I.lang(), out: strip(v) }); return v; };
    I.pick = function (x, l, fb) { const v = o.pick.call(this, x, l, fb); if (x && typeof x === 'object' && (typeof x.zh === 'string' || typeof x.en === 'string')) add('pick', { zh: typeof x.zh === 'string' ? x.zh : '', en: typeof x.en === 'string' ? x.en : '', ks: ks(x), l: l || I.lang(), out: v == null ? null : strip(v) }); return v; };
    return I;
  };
  Object.defineProperty(window, 'EchoI18n', { configurable: true, enumerable: true, get: () => api, set: v => { api = v && v.t && v.LANGS ? wrap(v) : v; } });
  // 画在 canvas 上的字、弹出来的框
  try {
    const C2 = CanvasRenderingContext2D.prototype, f0 = C2.fillText, s0 = C2.strokeText;
    C2.fillText = function (t) { try { const s = String(t).trim(); if (s) add('cv', { s }); } catch (e) { /* 忽略 */ } return f0.apply(this, arguments); };
    C2.strokeText = function (t) { try { const s = String(t).trim(); if (s) add('cv', { s }); } catch (e) { /* 忽略 */ } return s0.apply(this, arguments); };
  } catch (e) { /* 没有 canvas */ }
  ['alert', 'confirm', 'prompt'].forEach(n => { const f = window[n]; window[n] = function (m) { add('box', { s: String(m == null ? '' : m) }); return n === 'confirm' ? true : n === 'prompt' ? null : undefined; }; void f; });
  // 看得见的字：DOM 一变就（最多 8 次 / 秒）扫一遍
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'svg', 'TITLE']);
  // 看得见：几乎透明的不算（battle3d.js 预热特写横幅时用透明度 0.004 先画几帧，字是占位的）
  const faint = el => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { o *= +getComputedStyle(e).opacity; if (o < 0.05) return true; } return false; };
  const vis = el => { try { return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && el.getClientRects().length > 0 && !faint(el); } catch (e) { return !!el.offsetParent; } };
  const snap = () => {
    const b = document.body; if (!b) return;
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    const cache = new Map();
    // 对话框一个字一个字地打：打到一半的（比如只有「Um」）拿整句来判，半个词认不出是哪门语言
    let full = ''; try { const d = window.EchoWorld && EchoWorld._debug().dlg; if (d && d.typing) full = String(d.pages[d.i].en || '').replace(/\s+/g, ' ').trim(); } catch (e) { /* 还没进大地图 */ }
    for (let n; (n = w.nextNode());) {
      let s = n.nodeValue.replace(/\s+/g, ' ').trim(); if (!s) continue;
      const el = n.parentElement; if (full && el && el.id === 'd-en') s = full;
      if (!el || SKIP.has(el.tagName) || el.closest('svg')) continue;
      let v = cache.get(el); if (v === undefined) { v = vis(el); cache.set(el, v); }
      if (v) add('text', { s });
    }
    b.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(e => { if (vis(e) && e.placeholder.trim()) add('text', { s: e.placeholder.trim(), ph: 1 }); });
    b.querySelectorAll('input[type=button], input[type=submit]').forEach(e => { if (vis(e) && e.value.trim()) add('text', { s: e.value.trim() }); });
  };
  R.snap = snap;
  let tm = 0;
  const kick = () => { if (tm) return; tm = setTimeout(() => { tm = 0; try { snap(); } catch (e) { /* 忽略 */ } }, 120); };
  const start = () => { try { new MutationObserver(kick).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class', 'style'] }); } catch (e) { /* 忽略 */ } kick(); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  setInterval(kick, 900);
  // 交给 Node：攒一攒再送
  const flush = () => { if (!buf.length || !window.__daysPush) return; const b = buf.splice(0, buf.length); window.__daysPush(b).catch(() => { }); };
  R.flush = flush;
  setInterval(flush, 400);
  addEventListener('pagehide', flush);
}
// 换日子：Date 往后挪（localStorage['__days.shift'] 毫秒），重新打开页面就是第二天
function SHIFT() {
  const off = +(localStorage.getItem('__days.shift') || 0);
  if (!off) return;
  const D = Date;
  class FD extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } }
  window.Date = FD;
}
// 上课时「听到」的就是该说的那句（名字、国家、数填好）
function HEAR() {
  const go = () => {
    if (!window.TeachLesson || !TeachLesson.T || !window.EchoTeach || !EchoTeach.course) return false;
    const Cc = EchoTeach.course;
    const fill = s => String(s || '').replace(/\{NAME(?::[A-Za-z]+)?\}/g, 'Leo').replace(/\{COUNTRY(?::[A-Za-z]+)?\}/g, () => { const S = EchoGame.S, k = S.teach && S.teach.own && S.teach.own.COUNTRY; return (k && (Cc.word(k) || {}).t) || 'Brazil'; })
      .replace(/\{N(?::[A-Za-z]+)?\}/g, () => (Cc.word('n.3') || {}).t || '3').replace(/\{[A-Z]+\d?(?::[A-Za-z]+)?\}/g, 'x');
    TeachLesson.T.hear((exp, st) => { if (exp) return fill(exp); if (st && st.show) { const e = Cc.view(st.show, EchoGame.S.teach.own.form); if (e && e.t) return fill(e.t); } return 'hello'; });
    TeachLesson.T.fast(true);
    return true;
  };
  const iv = setInterval(() => { try { if (go()) clearInterval(iv); } catch (e) { /* 还没好 */ } }, 300);
}
// 「去用一下」、对战、弹窗：点一下能往下走的（点了返回点的是什么）
function NUDGE() {
  const q = x => document.querySelector(x);
  const tag = q('#teach-errand .te-er-pick .te-tag, #teach-errand .te-er-cover .te-tag, #teach .te-er-cover .te-tag');
  if (tag) { tag.click(); return 'tag'; }
  // 弹窗：有「关」点「关」，没有就点最下面那个按钮（一般是「回去 / 知道了」）；对战结束、学招这种要选的也是最后一个不出错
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
    return '';
  }
  // 家里的伙伴问一句（homes.js 的三选一）：一个个点过去，点到对的
  const hm = [...document.querySelectorAll('.hm-opts [data-hm]')].filter(b => b.offsetParent && !b.disabled); if (hm.length) { window.__hm = (window.__hm || 0) + 1; hm[window.__hm % hm.length].click(); return 'hm'; }
  // 大地图上的对话框：选项点第一个、说的点「我说完了」、选意思的点对的，别的按 A
  try {
    const d = window.EchoWorld && EchoWorld._debug && EchoWorld._debug();
    const scr = window.EchoTeach && EchoTeach.E ? EchoTeach.E.RT.scr : 'world';
    if (d && d.dlg && scr === 'world') {
      const pg = d.dlg.pages[d.dlg.i] || {};
      if (pg.kind === 'choice') { const b = q('#w-dlg [data-act=wPick]'); if (b) { b.click(); return 'wPick'; } }
      if (pg.opts && pg.opts.length) { const k = pg.opts.findIndex(o => o.c), b = q('#w-dlg [data-act=wOpt][data-i="' + Math.max(0, k) + '"]'); if (b) { b.click(); return 'wOpt'; } }
      const s = q('#w-dlg [data-act=wSelfDone]'); if (s) { s.click(); return 'wSelfDone'; }
      // 说话任务：没有 AI 打分（假的服务器地址）时有「先跳过」，和真的没网的人一样点它
      const k = q('#w-dlg [data-act=wAiSkip]') || q('#w-dlg [data-act=wSkip]'); if (k) { k.click(); return k.dataset.act; }
      const a = q('#world [data-act=wA].ba') || q('#world [data-act=wA]'); if (a) { a.click(); return 'wA'; }
    }
  } catch (e) { /* 没有大地图 */ }
  return '';
}

// ---------- 走一遍 ----------
async function walk(br, base, ui) {
  const say = m => console.log((JOBS > 1 ? '[' + ui + '] ' : '') + m);
  const course = COURSE[ui], log = { ui, course, events: [], days: [], errs: [], dump: null };
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: LOCALE[ui], hasTouch: false, permissions: ['microphone'] });
  await ctx.exposeFunction('__daysPush', b => { log.events.push(...b); });
  await ctx.addInitScript(SHIFT); await ctx.addInitScript(RECORDER); await ctx.addInitScript(HEAR);
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  p.on('pageerror', e => { log.errs.push(e.message); say('  [err] ' + e.message.slice(0, 200)); });
  const E = (f, a) => p.evaluate(f, a), W = ms => p.waitForTimeout(ms);
  const URL = base + '/index.html?teach=1&edition=sales&cloud=' + encodeURIComponent('http://127.0.0.1:9') + '&look=new&live=1';
  let shotN = 0;
  const shot = async name => { if (!has('shots')) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, ui + '-' + String(++shotN).padStart(2, '0') + '-' + name + '.png') }).catch(() => { }); };
  const state = () => E(() => {
    const T = window.TeachLesson && TeachLesson.T, x = T && TeachLesson.busy ? T.state() : null, h = document.querySelector('#teach-home');
    let w = null; try { const d = EchoWorld._debug(); w = { map: d.M && d.M.id, dlg: !!d.dlg, busy: !!d.busy }; } catch (e) { /* 没有 */ }
    return { busy: !!(T && TeachLesson.busy), kind: x && x.kind, view: x && x.view, w: x && x.waiting, home: !!(h && h.offsetHeight > 0), scr: window.EchoTeach && EchoTeach.E ? EchoTeach.E.RT.scr : '', battle: document.body.classList.contains('scr-battle'), er: !!document.querySelector('#teach-errand:not([hidden])'), world: w };
  }).catch(() => ({}));
  // 一路点下去，直到回到首页（或者 maxMs 到了）；onWorld(st)：停在大地图上、没事可做时叫
  async function drive(maxMs, onWorld) {
    let last = '', same = 0; const t0 = Date.now(), kinds = [];
    while (Date.now() - t0 < maxMs) {
      await W(300);
      const s = await state();
      if (s.kind && kinds[kinds.length - 1] !== s.kind) kinds.push(s.kind);
      const key = JSON.stringify(s);
      if (key !== last) { last = key; same = 0; continue; }
      same++;
      if (same >= 2) { const did = await E(NUDGE).catch(() => ''); if (did) { same = 0; continue; } }
      if (!s.busy) {
        if (s.home && same > 4) return { home: true, kinds };
        if (s.scr === 'world' && !s.er && !s.battle && same > 3 && onWorld) { await onWorld(s); same = 0; continue; }
        if (same > 60) return { home: false, kinds, s };
        continue;
      }
      if (same >= 2) await E(() => { const T = TeachLesson.T; for (const x of ['right!', 'go', 'mic']) { try { if (T.tap(x)) return x; } catch (e) { /* 这一屏没有 */ } } return ''; }).catch(() => '');
      if (same > 90) return { home: false, kinds, s };
    }
    return { home: false, kinds, timeout: true };
  }
  const goHome = async () => { await E(() => { try { EchoGame.closeModal(); } catch (e) { /* 没开着 */ } try { EchoTeach.E.goHome(); } catch (e) { /* 没有 */ } }).catch(() => { }); await W(1200); };
  // 大地图上：对话框、对战、弹窗一路点掉，直到静下来（连着 3 次什么都不用点）
  async function worldIdle(maxMs) {
    const t0 = Date.now(), lim = maxMs || 90000; let calm = 0, last = '', s = {};
    while (Date.now() - t0 < lim && calm < 3) {
      await W(350);
      s = await state();
      if (s.home && !s.busy) break;   // 一小段课上完回了首页
      let did = await E(NUDGE).catch(() => '');
      // 和人说话打开了一小段课（说一句、选一个）：照上课那样点下去
      if (!did && s.busy) did = await E(() => { const T = TeachLesson.T; for (const x of ['right!', 'go', 'mic']) { try { if (T.tap(x)) return 'tap:' + x; } catch (e) { /* 这一屏没有 */ } } return ''; }).catch(() => '');
      if (did) { calm = 0; last = did; continue; }
      const quiet = !s.battle && !(s.world && (s.world.dlg || s.world.busy)) && !s.busy && !s.er;
      calm = quiet ? calm + 1 : 0;
    }
    if (calm < 3 && Date.now() - t0 >= lim && has('v')) {
      const why = await E(() => { try { const d = EchoWorld._debug(), pg = d.dlg && d.dlg.pages[d.dlg.i] || {}, dl = document.querySelector('#w-dlg'); return { i: d.dlg && d.dlg.i, n: d.dlg && d.dlg.pages.length, kind: pg.kind, en: String(pg.en || '').slice(0, 60), hold: !!(d.dlg && d.dlg.hold), acts: dl ? [...dl.querySelectorAll('[data-act]')].filter(b => b.offsetParent).map(b => b.dataset.act) : null, txt: dl ? dl.innerText.slice(0, 120) : '', teach: !!document.querySelector('#teach-errand:not([hidden])') }; } catch (e) { return String(e); } }).catch(e => String(e));
      say('    ！静不下来（' + Math.round(lim / 1000) + ' 秒）：最后点的 ' + last + ' ' + JSON.stringify(s) + '\n      ' + JSON.stringify(why));
    }
  }
  const inWorld = () => p.waitForFunction(() => { try { const d = EchoWorld._debug(); return d.R && d.M && EchoTeach.E.RT.scr === 'world' && (d.R.kind === '2d' || d.R.info().render.frame > 2); } catch (e) { return false; } }, null, { timeout: 90000 }).then(() => true, () => false);
  // 站到 (x, y) 面朝 dir；训练师的视线不关（照真的走）
  const tp = (x, y, dir) => E(([x, y, dir]) => {
    const d = EchoWorld._debug(), D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir || 'up'];
    d.PL.x = d.PL.fx = x; d.PL.y = d.PL.fy = y; d.PL.dir = dir || 'up'; d.PL.moving = false;
    const bx = x - D[0], by = y - D[1], c = d.M.grid[by] && d.M.grid[by][bx], ok = c && EchoMaps.WALK.includes(c) && !d.M.npcs.some(n => n.x === bx && n.y === by);
    if (d.FL) { d.FL.x = d.FL.fx = ok ? bx : x; d.FL.y = d.FL.fy = ok ? by : y; }
  }, [x, y, dir]);
  const A = () => E(() => { const b = document.querySelector('#world [data-act=wA].ba') || document.querySelector('#world [data-act=wA]'); if (b) b.click(); });
  const goMap = async id => { await backToWorld(); await E(id => EchoWorld._debug().goMap(id, 'start'), id).catch(() => { }); await p.waitForFunction(id => { try { return EchoWorld._debug().M.id === id; } catch (e) { return false; } }, id, { timeout: 30000 }).catch(() => { }); await W(1500); await worldIdle(); };
  // 站到一个人旁边按 A，把话听完
  async function talkTo(n) {
    const at = await E(n => {
      const d = EchoWorld._debug(), M = d.M, ok = (x, y) => M.grid[y] && EchoMaps.WALK.includes(M.grid[y][x]) && !M.npcs.some(o => o.x === x && o.y === y);
      for (const [dx, dy, dir] of [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']]) if (ok(n.x + dx, n.y + dy)) return [n.x + dx, n.y + dy, dir];
      return null;
    }, n);
    if (!at) return false;
    if (has('v')) say('    → ' + n.id + ' ' + n.role + ' @' + n.x + ',' + n.y);
    await tp(at[0], at[1], at[2]); await W(500); await A(); await W(900);
    await worldIdle(60000);
    await E(() => { try { EchoGame.closeModal(); } catch (e) { /* 没开着 */ } });
    await backToWorld();
    return true;
  }
  async function talkPeople(d, n) {
    const ppl = await E(() => EchoWorld._debug().M.npcs.filter(x => !x.hidden && x.role !== 'trainer').map(x => ({ id: x.id, x: x.x, y: x.y, role: x.role || '' }))).catch(() => []);
    for (let i = 0; i < Math.min(n, ppl.length); i++) await talkTo(ppl[(d * 3 + i) % ppl.length]);
  }
  // 没翻的剧情台词这一段不放、翻了的照放：直接放两段对话看（一段里有一句从来没写过的，一段是剧情里现成的一句）
  async function skipCheck() {
    if (!(await backToWorld())) return { err: '进不了大地图' };
    await worldIdle(30000);
    const one = pages => E(pages => new Promise(res => {
      window.__skipShown = 0; let done = false;
      pages.forEach(pg => { if (pg.mark) pg.onShow = () => { window.__skipShown++; }; });
      EchoWorld._debug().talk(pages, () => { done = true; });
      setTimeout(() => { const d = EchoWorld._debug(), el = document.querySelector('#w-dlg'); res({ done, open: !!d.dlg, shown: window.__skipShown, txt: el && d.dlg ? el.innerText.slice(0, 120) : '' }); }, 500);
    }), pages);
    const untold = await one([{ who: 'Polly', en: 'Zork plinth quibble, nobody ever wrote this line.', zh: '这一句谁也没写过。', mark: 1 }, { who: 'Polly', en: 'Good job! The captain is waiting.', zh: '干得好！船长在等你。', mark: 1 }]);
    await worldIdle(30000);
    const told = await one([{ who: 'Polly', en: 'Good job! The captain is waiting.', zh: '干得好！船长在等你。' }]);
    await worldIdle(30000);
    return { untold, told };
  }
  // 回了首页（一小段课上完）就再进大地图
  async function backToWorld() {
    const s = await state();
    if (s.scr === 'world' || s.busy) return true;
    await E(() => { const b = document.querySelector('#teach-home [data-home=adv]'); if (b) b.click(); });
    const ok = await inWorld(); await W(600); await worldIdle(30000); return ok;
  }
  // 冒险菜单里的每一样都打开看一眼
  async function menus(d) {
    for (const a of ['mTeam', 'mBag', 'mDex', 'wSkills', 'wQuests', 'wordList', 'wHelp', 'settings']) {
      await E(() => { try { EchoGame.closeModal(); } catch (e) { /* 没开着 */ } });
      await E(() => { const b = document.querySelector('#world [data-act=wMenu]'); if (b) b.click(); }); await W(700);
      if (a === 'mTeam') await shot('d' + d + '-menu');
      const did = await E(a => { const b = document.querySelector('#modal [data-act=' + a + ']'); if (b) { b.click(); return true; } return false; }, a);
      await W(900);
      if (did && a === 'mTeam') { await E(() => { const b = document.querySelector('#modal [data-act=mSum]'); if (b) b.click(); }); await W(900); await shot('d' + d + '-mon'); }
      if (did && a === 'mDex') { await E(() => { const b = document.querySelector('#modal [data-act^=dex], #modal .dex-cell, #modal [data-act=mDexOne]'); if (b) b.click(); }); await W(700); }
    }
    await E(() => { try { EchoGame.closeModal(); } catch (e) { /* 没开着 */ } }); await W(400);
  }
  // 1 号路的草丛里走，遇一只就打（第 3 天先扔一个回声球）
  async function wild(d) {
    await goMap('r0');
    const g = await E(() => { const m = EchoWorld._debug().M; for (let y = m.H - 4; y > 1; y--) for (let x = 1; x < m.W - 2; x++) if (m.grid[y][x] === ',' && m.grid[y][x + 1] === ',' && !m.npcs.some(n => Math.abs(n.x - x) + Math.abs(n.y - y) < 6)) return { x, y }; return null; });
    if (!g) return;
    await E(() => { try { MonsterGame.healAll(); } catch (e) { /* 没有 */ } });
    await tp(g.x, g.y, 'right');
    let met = false;
    for (let i = 0; i < 70 && !met; i++) {
      const K = i % 2 ? 'ArrowLeft' : 'ArrowRight';
      await p.keyboard.down(K); await W(260); await p.keyboard.up(K); await W(200);
      met = await E(() => document.body.classList.contains('scr-battle') || !!(window.MonsterGame && MonsterGame._b && MonsterGame._b()));
      if (!met) { const dl = await E(() => { try { return !!EchoWorld._debug().dlg; } catch (e) { return false; } }); if (dl) await worldIdle(30000); }
    }
    log.wild = (log.wild || 0) + (met ? 1 : 0);
    if (!met) return;
    await p.waitForSelector('#b-panel [data-act=bMove]', { timeout: 30000 }).catch(() => { });
    await shot('d' + d + '-wild');
    if (d === 3) { await E(() => { const b = document.querySelector('#b-panel [data-act=bCatch]'); if (b) b.click(); }); await W(1500); }
    await worldIdle(150000);
  }
  // 挑战馆：三扇门的问候、两个水手、岛主
  async function hall() {
    await goMap('t0');
    await goMap('i0G');
    const gates = await E(() => { const M = EchoWorld._debug().M; return (M.gates || []).map((g, i) => ({ i, x: g.x, y: g.y })).sort((a, b) => b.y - a.y); }).catch(() => []);
    for (const g of gates) { await tp(g.x, g.y + 1, 'up'); await W(500); await A(); await W(900); await worldIdle(60000); }
    await shot('d6-hall');
    const lead = await E(() => { const n = EchoWorld._debug().M.npcs.find(x => x.role === 'leader'); return n ? { x: n.x, y: n.y } : null; });
    if (lead) { await tp(lead.x, lead.y + 1, 'up'); await W(500); await A(); await W(1200); await worldIdle(200000); }
    log.badge = await E(() => !!EchoGame.S.mon.badges[0]);
  }
  // 第 1 座岛：进镇子、和人说话
  async function isle1(d) {
    const can = await E(() => !!EchoGame.S.mon.badges[0]);
    if (!can) return;
    await goMap('t1');
    await shot('d' + d + '-t1');
    await talkPeople(d, 4);
  }
  // 一天的冒险：进大地图、点「现在要做」、菜单、说话、草丛、挑战馆、第 1 座岛
  async function tour(d) {
    const go = await E(() => { const b = document.querySelector('#teach-home [data-home=adv]'); if (b) { b.click(); return true; } return false; });
    if (!go || !(await inWorld())) { log.errs.push('d' + d + ': 进不了大地图'); await goHome(); return; }
    await W(800); await worldIdle(); await shot('d' + d + '-world');
    await E(() => { const b = document.querySelector('#w-goal'); if (b && !b.hidden) b.click(); }); await W(1200);
    const t0 = Date.now(), step = w => { if (has('v')) say('    · ' + w + ' ' + Math.round((Date.now() - t0) / 1000) + 's'); };
    if ([1, 2, 6, 8].includes(d)) { await menus(d); step('菜单'); }
    await talkPeople(d, 4); step('说话');
    if (d >= 2 && d <= 5) { await wild(d); step('草丛'); }
    if (d === 6) { await hall(); step('挑战馆 ' + log.badge); }
    if (d >= 7) { await isle1(d); step('第 1 座岛'); }
    await worldIdle(30000);
    await goHome();
  }
  // 首页的「我的」「再聊一次」
  async function homeExtras() {
    for (const h of ['me', 'talk']) {
      await E(h => { const b = document.querySelector('#teach-home [data-home=' + h + ']'); if (b) b.click(); }, h); await W(1200);
      await shot('home-' + h);
      await E(() => { const b = document.querySelector('.te-cover .dim'); if (b) b.click(); }); await W(800);
    }
  }
  const setDay = async d => {
    await E(d => { localStorage.setItem('__days.day', String(d)); localStorage.setItem('__days.shift', String((d - 1) * 86400000)); if (window.__days) window.__days.flush(); }, d);
    await W(500);
  };

  try {
    // ---------- 第 1 天：第一次打开 ----------
    await p.goto(base + '/tools/perf/blank.html');
    await E(() => { localStorage.clear(); localStorage.setItem('__days.day', '1'); });
    await p.goto(URL);
    await p.waitForSelector('#teach-start [data-lang]', { timeout: 90000 });
    await W(600); await shot('lang');
    await p.locator('#teach-start [data-lang=' + course + ']').first().click();
    await W(1500);
    for (let i = 0; i < 4 && await p.locator('.te-cover button').count(); i++) { await p.locator('.te-cover button').first().click(); await W(1500); }
    await p.waitForSelector('#teach-start [data-who=adult]', { timeout: 90000 });
    await shot('who');
    await p.locator('[data-who=adult]').first().click(); await p.locator('#who-sure [data-w=yes]').click();   // 「你选的是……对吗？」
    await WHO.look(p);   // 成年人紧接着选样子
    await p.waitForSelector('[data-know=none]');
    await p.locator('[data-know=none]').first().click();
    let r = await drive(480000);
    log.days.push({ day: 1, r, jobs: ['first'] });
    say('  第 1 天：' + (r.home ? '回到首页' : '没回到首页 ' + JSON.stringify(r.s || r)) + '；' + r.kinds.join(' '));
    await shot('d1-home');
    // 公开版里平常开着、自动化的浏览器里没写就关着的几样：照真的玩家打开（捡东西、指路、自由跑）
    await E(() => { const s = EchoGame.S.settings; s.finds = true; s.guide = true; s.run = true; EchoTeach.save(); });
    await tour(1);
    // ---------- 第 2–8 天：每天打开一次，大按钮点到「今天够了」，再去冒险 ----------
    for (let d = 2; d <= DAYS; d++) {
      await setDay(d);
      await p.goto(URL);
      const home = await p.waitForFunction(() => { const h = document.querySelector('#teach-home'); return h && h.offsetHeight > 0 && document.querySelector('#teach-home [data-home=main]'); }, null, { timeout: 90000 }).then(() => true, () => false);
      if (!home) { log.errs.push('d' + d + ': 没到首页'); say('  第 ' + d + ' 天：没到首页'); break; }
      await W(800); await shot('d' + d + '-home');
      const jobs = [];
      for (let k = 0; k < 3; k++) {
        const job = await E(() => { const j = EchoTeach.today(); return j ? j.kind + (j.lesson ? ':' + j.lesson : '') : ''; });
        if (!job || /^(done|end)/.test(job)) break;
        jobs.push(job);
        await p.locator('#teach-home [data-home=main]').first().click().catch(() => { });
        r = await drive(420000, async () => { await worldIdle(); await goHome(); });
        if (!r.home) { await goHome(); }
      }
      log.days.push({ day: d, jobs });
      say('  第 ' + d + ' 天：' + jobs.join(' ') + '；回首页 ' + (await state()).home);
      await tour(d);
    }
    // 首页的另外几样：我的、再聊一次
    await homeExtras();
    // 没翻的剧情台词：这一段不放（TEACH.md §15）
    log.skip = await skipCheck().catch(e => ({ err: e.message }));
  } catch (e) { log.errs.push('walk: ' + e.message); say('  ✗ 走的时候出错：' + e.message.slice(0, 300)); }

  // ---------- 最后：七种语言里各有没有，内容是什么 ----------
  try {
    await E(() => window.__days.flush()); await W(600);
    const keys = [...new Set(log.events.filter(e => e.k === 'key').map(e => e.key))];
    log.dump = await E(async keys => {
      const I = window.EchoI18n, L = I.LANGS.map(x => x.id);
      await Promise.all(L.map(l => new Promise(r => I.load(l, () => r()))));
      await new Promise(r => setTimeout(r, 1500));   // 台词表跟在界面文字后面到
      const flat = (v, out) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(x => flat(x, out)); else if (v && typeof v === 'object') Object.values(v).forEach(x => flat(x, out)); return out; };
      const own = {}, vals = {};
      L.forEach(l => { own[l] = new Set(I.keys(l)); });
      // 每种语言自己的字（繁体再加从简体转过来的）
      L.forEach(l => { const ks = l === 'zh-Hant' ? [...new Set([...own[l], ...own.zh])] : [...own[l]]; vals[l] = [...new Set(ks.flatMap(k => flat(I.raw(k, l), [])))]; });
      // 记下的键（和别的课用的「.c」写法）七种里谁自己有
      const has = {};
      keys.concat(keys.map(k => k + '.c')).forEach(k => { const w = L.filter(l => own[l].has(k)); if (w.length) has[k] = w; });
      const D = window.DEX, dex = D ? Object.values(D.byId).flatMap(m => [m.en, m.zh]).filter(Boolean) : [];
      const IT = window.MonsterGame && MonsterGame.ITEMS ? Object.values(MonsterGame.ITEMS).map(x => x.en).filter(Boolean) : [];
      const blank = keys.filter(k => I.raw(k, 'zh') === '' && I.raw(k, 'en') === '');   // 中英文都是空的（可以是空的那种）
      return { langs: L, has, vals, dex, items: IT, blank };
    }, keys);
  } catch (e) { log.errs.push('dump: ' + e.message); }
  await ctx.close();
  return log;
}

// ---------- Node 里：七种语言各有哪些字、要学的内容是什么 ----------
const vm = require('vm');
const EXTRA = ['es', 'pt', 'ja', 'zh-Hant', 'id'];
const HAN = /\p{Script=Han}/u, KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u, LATIN = /\p{Script=Latin}/u, OTHER = /[\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Thai}\p{Script=Arabic}\p{Script=Devanagari}]/u;
const LATIN_UI = new Set(['en', 'es', 'pt', 'id']);
const norm = x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim();
// 课程内容只收这门课自己的字：对象里按语言写的意思（en / zh / pt …）、给人看的说明（g）不收——西语课里写着的英文意思不能算成西语
const LKEY = new Set(['en', 'zh', 'zh-Hant', 'es', 'pt', 'ja', 'id', 'g', 'note', 'why']);
const flatC = (v, c, out) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(x => flatC(x, c, out)); else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (k === c || !LKEY.has(k)) flatC(v[k], c, out); }); return out; };
const flat = (v, out) => { if (typeof v === 'string') out.push(v); else if (Array.isArray(v)) v.forEach(x => flat(x, out)); else if (v && typeof v === 'object') Object.values(v).forEach(x => flat(x, out)); return out; };
function evalData(file, g) { vm.runInNewContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), Object.assign(g, { window: g, globalThis: g }), { filename: file }); return g; }
// 打出来的五种语言（界面文字 t、名字 n、台词 s）和一个 Node 里的 EchoI18n（查台词、名字用）
function tables() {
  delete require.cache[require.resolve('../i18n.js')];
  const I = require('../i18n.js'), got = {};
  EXTRA.forEach(l => ['', 'story-'].forEach(p => {
    const fn = path.join(ROOT, 'i18n', p + l + '.js'); if (!fs.existsSync(fn)) return;
    delete require.cache[require.resolve(fn)];
    require(fn)({ put: (ll, d) => { const g = got[ll] || (got[ll] = { t: {}, n: {}, s: {} }); ['t', 'n', 's'].forEach(k => Object.assign(g[k], d[k] || {})); I.put(ll, d); } });
  }));
  return { I, got };
}
// 每种语言的字（界面里的 + 台词 + 名字 + 意思）和每门课要学的内容
function corpora(logs) {
  const { I, got } = tables(), C = {}, TG = {};
  UIS.forEach(l => { C[l] = new Set(); TG[l] = new Set(); });
  const put = (set, v) => flat(v, []).forEach(x => { x = norm(String(x).replace(/<[^>]*>/g, ' ')); if (x) set.add(x); });
  const d0 = (logs.find(L => L.dump && L.dump.vals) || {}).dump;
  if (d0) UIS.forEach(l => put(C[l], d0.vals[l] || []));
  EXTRA.forEach(l => { const g = got[l]; if (g) { put(C[l], Object.values(g.t)); put(C[l], Object.values(g.n)); put(C[l], Object.values(g.s)); } });
  const ss = require('./../tools/i18n/story-src.json');
  Object.keys(ss).forEach(en => { put(C.en, en); put(C.zh, ss[en].zh); put(C['zh-Hant'], I.conv(ss[en].zh || '', 'zh-Hant')); });
  EXTRA.forEach(l => { const g = got[l]; if (g) Object.keys(g.n).forEach(k => put(C.en, k.split('|')[0])); });
  // 新教学：每门课在每种语言里的意思（mean-<课>-<语言>.js），和课本身（<课>.js）
  const dir = path.join(ROOT, 'teach', 'data');
  fs.readdirSync(dir).forEach(fn => {
    const m = /^mean-(\w+)-([\w-]+)\.js$/.exec(fn);
    if (m) { const g = evalData('teach/data/' + fn, {}); put(C[m[2]], (g.TEACH_MEAN || {})[m[1]] && g.TEACH_MEAN[m[1]][m[2]]); return; }
    const c = /^(\w+)\.js$/.exec(fn);
    if (c) { const g = evalData('teach/data/' + fn, {}), D = (g.TEACH_DATA || {})[c[1]]; flatC(D, c[1], []).forEach(x => { if (c[1] === 'zh' || c[1] === 'ja' || !HAN.test(x)) put(TG[c[1]], x); }); }
  });
  ['es', 'ja', 'zh'].forEach(c => { const fn = 'assets/course/' + c + '.js'; if (!fs.existsSync(path.join(ROOT, fn))) return; const g = evalData(fn, {}); flatC((g.ECHO_COURSE || {})[c], c, []).forEach(x => { if (c === 'zh' || c === 'ja' || !HAN.test(x)) put(TG[c], x); }); });
  // 老的英语内容（13 个话题小镇、课本单元、对话动画）：英语课的「以前的练习」、冒险菜单的单词表里看得到，是要学的英语
  ['data.js', 'book.js'].forEach(fn => { const g = evalData(fn, {}); flat([g.WORLDS, g.SCENES, g.BOOKS], []).forEach(x => { if (!HAN.test(x)) put(TG.en, x); }); });
  logs.forEach(L => { const d = L.dump || {}; put(C.en, d.items || []); });
  const big = {}; UIS.forEach(l => { big[l] = '\n' + [...C[l], ...TG[l]].join('\n') + '\n'; });
  const names = new Set(); logs.forEach(L => ((L.dump || {}).dex || []).forEach(n => names.add(n)));
  return { I, got, C, TG, big, names };
}
// 画面上一段字是哪门语言的：ok（他的语言 / 要学的语言 / 没有字）、foreign（别的语言）、unknown（认不出，列出来看）
// 语言自己的名字（选语言的地方都这样写）；选课的卡片上那一句问好只在第一次打开的那几页
const ENDO = new Set(require('../i18n.js').LANGS.flatMap(x => [x.name, x.full]).filter(Boolean).concat(['English', 'Español', '日本語', '中文']));
const HELLO = new Set(['Hello!', '¡Hola!', 'こんにちは', '你好']);
function judge(sx, ui, course, K, outs, at) {
  let t = norm(sx).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').trim();
  if (!/\p{L}/u.test(t)) return { v: 'ok', why: 'nolet' };
  // 「意思 · 原文」这种拼起来的：一段一段看，哪段不对算哪段
  if (t.includes(' · ') && !outs.has(t)) {
    const rs = t.split(' · ').map(x => judge(x, ui, course, K, outs, at)), bad = rs.find(r => r.v === 'foreign');
    if (bad) return Object.assign({}, bad, { t }); if (rs.every(r => r.v === 'ok')) return { v: 'ok', why: 'parts' };
  }
  if (ENDO.has(t) || (HELLO.has(t) && /start/.test(at || ''))) return { v: 'ok', why: 'endonym' };
  if (outs.has(t)) return { v: 'ok', why: 'out' };
  const t2 = t.replace(/^[¿¡"“「]+|[?!.,:;。！？、"”」]+$/g, '');
  const inL = l => [t, t2].some(x => x && (K.C[l].has(x) || K.TG[l].has(x) || K.big[l].includes(x)));
  if (inL(ui) || inL(course)) return { v: 'ok', why: 'corpus' };
  // 名字（怪兽、人）去掉以后还有没有字
  let rest = t; [...K.names].sort((a, b) => b.length - a.length).forEach(n => { if (n.length > 1 && rest.includes(n)) rest = rest.split(n).join(' '); });
  rest = rest.replace(new RegExp('\\b(' + NAMES.join('|') + ')\\b', 'g'), ' ');
  if (!/\p{L}/u.test(rest.replace(/\b(Lv|XP|HP|OK|A|B)\b/g, ''))) return { v: 'ok', why: 'name' };
  // 别的语言的字表里有这一段（拉丁字母的只算拉丁字母的语言，汉字假名的只算中日）
  const cjk = HAN.test(rest) || KANA.test(rest), fit = l => (cjk ? ['zh', 'zh-Hant', 'ja'].includes(l) : LATIN_UI.has(l));
  const other = UIS.filter(l => l !== ui && l !== course && l !== (ui === 'zh-Hant' ? 'zh' : '') && fit(l) && inL(l));
  if (other.length && !(ui === 'zh-Hant' && other.every(l => l === 'zh') && !simplifiedOnly(t, K)) && !(ui === 'zh' && other.every(l => l === 'zh-Hant') && !traditionalOnly(t, K))) return { v: 'foreign', why: other.join(','), t };
  if (OTHER.test(rest)) return { v: 'foreign', why: 'script', t };
  if (KANA.test(rest) && ui !== 'ja' && course !== 'ja') return { v: 'foreign', why: 'kana', t };
  if (HAN.test(rest) && !['zh', 'zh-Hant', 'ja'].includes(ui) && !['zh', 'ja'].includes(course)) return { v: 'foreign', why: 'han', t };
  if (HAN.test(rest) && ui === 'zh-Hant' && course !== 'zh' && simplifiedOnly(rest, K)) return { v: 'foreign', why: 'simplified', t };
  // 日语界面里只有汉字的一段：日语里从来没用过的字（简体才有的写法）才算中文——「中国語」「黄色」本来就是日语
  if (HAN.test(rest) && ui === 'ja' && course !== 'zh' && !KANA.test(rest) && [...rest].some(c => HAN.test(c) && !K.big.ja.includes(c))) return { v: 'foreign', why: 'zh-in-ja', t };
  if (LATIN.test(rest) && !LATIN_UI.has(ui) && !LATIN_UI.has(course)) return { v: 'foreign', why: 'latin', t };
  if (LATIN.test(rest) && ui !== 'es' && ui !== 'pt' && course !== 'es' && /[ñ¿¡ãõç]/i.test(rest)) return { v: 'foreign', why: 'latin-es/pt', t };
  return { v: 'unknown', t };
}
// 简体才有的字（繁体表里会换掉、繁体界面自己的字里没有）
let SIMP = null;
function simplifiedOnly(t, K) {
  if (!SIMP) {
    SIMP = new Set(); const keep = new Set([...K.big['zh-Hant']]);
    const zh = [...new Set([...K.big.zh])].filter(c => HAN.test(c));
    zh.forEach(c => { const tc = K.I.conv(c, 'zh-Hant'); if (tc !== c && !keep.has(c)) SIMP.add(c); });
  }
  return [...t].some(c => SIMP.has(c));
}
// 繁体才有的字（简体的字转成繁体以后变了样的那些）
let TRAD = null;
function traditionalOnly(t, K) {
  if (!TRAD) { TRAD = new Set(); [...new Set([...K.big.zh])].filter(c => HAN.test(c)).forEach(c => { const tc = K.I.conv(c, 'zh-Hant'); if (tc !== c) [...tc].forEach(x => TRAD.add(x)); }); }
  return [...t].some(c => TRAD.has(c));
}
// 人名（课里的、路上的人）：不用翻
// 中文那一半不是英文的意思、是给中文界面的说明（别的界面语言里同一页有自己的说明，取不到意思就不显示那一行，和英语界面一样）
const NOT_MEANING = new Set([
  '听一听，选出合适的回答，然后说出来。',   // world.js 出题的村民：答题页有 w.ans.sr / w.ans.self（界面语言）
]);
const NAMES = ['Leo', 'Ana', 'Mei', 'Ravi', 'Yuki', 'Omar', 'Sofia', 'Sofía', 'David', 'Mia', 'Polly', 'Hugo', 'Rosa', 'Costa', 'Sam', 'Echo'];
function analyze(logs) {
  // skipCheck 自己放的那句「谁也没写过」的台词不算
  // 字是一个一个打出来的：只打到「Zor」「Zork pl」也是这一句（「Zor」会撞上西语字表里的「Zorro」）
  logs.forEach(L => { L.events = L.events.filter(e => !/Zork plinth|谁也没写过|誰也沒寫過|"Zo(?:r(?:k(?: p(?:l(?:i(?:n(?:t)?)?)?)?)?)?)?\s*"/.test(JSON.stringify(e))); });
  const K = corpora(logs), I = K.I;
  // 1. 键：取过的每一个，七种语言自己有（繁体可以用简体的）
  const has = {}; logs.forEach(L => Object.entries((L.dump || {}).has || {}).forEach(([k, w]) => { has[k] = [...new Set([...(has[k] || []), ...w])]; }));
  const used = new Set(); logs.forEach(L => L.events.forEach(e => { if (e.k === 'key') used.add(e.key); }));
  const blank = new Set(logs.flatMap(L => (L.dump || {}).blank || []));
  const real = [...used].filter(k => has[k] && (has[k].includes('zh') || has[k].includes('en')) && !blank.has(k));
  const need = real.concat(real.map(k => k + '.c').filter(k => has[k]));
  const miss = {}; UIS.forEach(l => { miss[l] = { keys: need.filter(k => !(has[k] || []).includes(l) && !(l === 'zh-Hant' && (has[k] || []).includes('zh'))), lines: [], names: [] }; });
  // 每一趟在界面语言里取到的字（取键、台词意思的结果，参数都填好了）
  const OUTS = {};
  logs.forEach(L => {
    const outs = OUTS[L.ui] = new Set();
    L.events.forEach(e => {
      if (e.k === 'key' && e.out && e.l === L.ui && ((has[e.key] || []).includes(L.ui) || (L.ui === 'zh-Hant' && (has[e.key] || []).includes('zh')) || ((has[e.key + '.c'] || []).includes(L.ui)))) outs.add(norm(e.out));
      if ((e.k === 'line' || e.k === 'gloss') && e.out && e.l === L.ui) outs.add(norm(e.out));
    });
  });
  // 2. 台词的意思、名字：每种语言里有
  const SRC = require('../tools/i18n/src.json'), SEEN = {};
  logs.forEach(L => { SEEN[L.ui] = '\n' + L.events.filter(e => ['text', 'cv', 'box'].includes(e.k)).map(e => norm(e.s)).join('\n') + '\n'; });
  // 名字要翻：画面上真的出现过（指路、今日目击这些在后台算一遍地名，没显示的不算）
  const needName = o => !!(o.out && SEEN[o.ui].includes(norm(o.out)));
  const lines = new Set(), objs = new Map();
  logs.forEach(L => L.events.forEach(e => {
    // 学别的语言的那一遍（英语界面学西语）：台词、意思是那门课自己的内容，别的界面语言学那门课时有自己的一份（teach/data/mean-*），这里只看英语课的
    if (L.course !== 'en') return;
    if (e.k === 'line' && e.en) lines.add(e.en);
    // 只有中文、没有英文的（老课本单元词条的意思）：别的界面语言里本来就不显示，不算
    if ((e.k === 'gloss' || e.k === 'label' || e.k === 'pick') && e.en) { const key = e.en + '|' + e.zh, o = objs.get(key) || { en: e.en, zh: e.zh, k: e.k, ks: (e.ks || []).filter(x => x !== 'id' || L.ui === 'id'), ui: L.ui, out: e.out }; if (!objs.has(key) || (!needName(o) && e.out)) objs.set(key, Object.assign(o, { out: e.out, ui: L.ui })); }
  }));
  const spec = new Set(logs.flatMap(L => (L.dump || {}).dex || []));
  EXTRA.forEach(l => {
    I.set(l);
    lines.forEach(en => { if (I.line(en, { ui: l }) == null) miss[l].lines.push(en); });
    objs.forEach(o => {
      if (spec.has(o.en)) return;   // 怪兽的名字是专名
      if (NOT_MEANING.has(o.zh)) return;
      if (o.k === 'label' && !needName(o)) return;   // 名字：源表里没有、画面上也没出现过的（课本单元名之类）不算
      if (o.ui !== 'en' && (K.C[o.ui].has(norm(o.en)) || OUTS[o.ui].has(norm(o.en))) && !K.C.en.has(norm(o.en))) return;   // en 那一格本来就是界面语言写的（「Isla 1」）
      if (o.ks && o.ks.includes(l)) return;
      if (I.gloss({ en: o.en, zh: o.zh }) == null) (o.k === 'label' ? miss[l].names : miss[l].lines).push(o.en || o.zh);
    });
    miss[l].lines = [...new Set(miss[l].lines)]; miss[l].names = [...new Set(miss[l].names)];
  });
  objs.forEach(o => { if (!spec.has(o.en)) { if (!o.zh) miss.zh.names.push(o.en); if (!o.en) miss.en.names.push(o.zh); } });
  // 3. 画面上的字
  const shown = {};
  logs.forEach(L => {
    const outs = OUTS[L.ui];
    const r = { foreign: [], unknown: [], n: 0 };
    L.events.forEach(e => {
      if (!['text', 'cv', 'box'].includes(e.k)) return;
      r.n++;
      const j = judge(e.s, L.ui, L.course, K, outs, e.at);
      if (j.v === 'foreign') r.foreign.push({ s: e.s, why: j.why, at: e.at });
      else if (j.v === 'unknown') r.unknown.push({ s: e.s, at: e.at });
    });
    shown[L.ui] = r;
  });
  // 数一数：台词和内容的意思（line + gloss / pick）、名字（label）
  const ov = [...objs.values()].filter(o => !spec.has(o.en));
  return { need, real, used: [...used], lines: [...lines], means: ov.filter(o => o.k !== 'label').length, names: ov.filter(o => o.k === 'label').length, texts: ov.map(o => ({ k: o.k, en: o.en, zh: o.zh })).sort((a, b) => (a.k + a.en).localeCompare(b.k + b.en)), miss, shown };
}
function report(logs) {
  const A = analyze(logs);
  const out = { note: 'tests/teach-days.test.js 写的：新玩家头 8 天取过的键、台词、名字（七种界面语言各走一遍）', walked: logs.map(L => ({ ui: L.ui, course: L.course, days: L.days.length, events: L.events.length })), keys: A.need.sort(), lines: A.lines.sort(), means: A.texts, missing: A.miss };
  const whole = logs.length === UIS.length && logs.every(L => L.days.length >= 8), save = has('save') && whole, dir = save ? path.join(ROOT, 'tools', 'i18n') : fs.mkdtempSync(path.join(os.tmpdir(), 'echo-days8-')), file = path.join(dir, 'days8.json');
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  console.log('\n写好了 ' + file + (has('save') && !save ? '（没走全，不写进仓库）' : save ? '' : '（要更新仓库里那份加 --save）'));
  console.log('\n头 8 天取过的键 ' + A.need.length + ' 个（另有 ' + (A.used.length - A.real.length) + ' 个只是试着取、哪种语言都没有），台词和内容的意思 ' + (A.lines.length + A.means) + ' 条，名字 ' + A.names + ' 个');
  UIS.forEach(l => { const m = A.miss[l]; ok(!m.keys.length && !m.names.length && !m.lines.length, l + '：键都有' + (m.keys.length ? '（缺 ' + m.keys.length + '）' : '') + '，名字都有' + (m.names.length ? '（缺 ' + m.names.length + '）' : '') + '，台词的意思都有' + (m.lines.length ? '（缺 ' + m.lines.length + '）' : ''), m); });
  logs.forEach(L => {
    const r = A.shown[L.ui];
    ok(L.days.length >= Math.min(DAYS, 8) && !L.errs.filter(x => !/^d\d+: /.test(x)).length, L.ui + '：走完了 ' + L.days.length + ' 天、没有页面错误', L.errs);
    ok(!r.foreign.length, L.ui + '：画面上 ' + r.n + ' 段字里，不是' + L.ui + '、也不是' + L.course + '的：' + r.foreign.length + ' 段', r.foreign.slice(0, has('list') ? 1e6 : 40));
    // 没翻的台词：西葡日印这一段不放；中文、英语界面照旧；繁体从简体转（找字的顺序里本来就有这一步），照放、意思是转好的繁体
    const sk = L.skip || {}, U = sk.untold || {}, T = sk.told || {}, tr = !['zh', 'en', 'zh-Hant'].includes(L.ui);
    ok(tr ? U.done && !U.open && U.shown === 2 && T.open : L.ui === 'zh-Hant' ? U.open && /這一句誰也沒寫過/.test(U.txt) && T.open : U.open && /Zork/.test(U.txt),
      L.ui + (tr ? '：没翻的剧情台词这一段不放（onShow 照做）、翻了的照放' : L.ui === 'zh-Hant' ? '：没翻成繁体的台词用简体转的意思' : '：中文 / 英语界面里没翻的台词照旧显示'), sk);
    if (r.unknown.length) console.log('  （认不出是哪门语言、按他的语言算的 ' + r.unknown.length + ' 段' + (has('list') ? '：' + JSON.stringify(r.unknown.map(x => x.s)) : '，--list 看') + '）');
  });
  return A;
}

(async () => {
  fs.mkdirSync(LOGS, { recursive: true });
  if (!has('again')) {
    const LK = require('../tools/look/lib'), { s, base } = await LK.serve(), br = await LK.launch({ gpu: !has('soft') });
    try {
      // 同时走几种（--jobs=4；每种一个自己的浏览器上下文，存档、日子互不相干）
      const q = WANT.slice();
      await Promise.all(Array.from({ length: Math.min(JOBS, q.length) }, async () => {
        for (let ui; (ui = q.shift());) {
          console.log('\n—— ' + ui + ' 学 ' + COURSE[ui] + ' ——');
          const t0 = Date.now(), log = await walk(br, base, ui);
          fs.writeFileSync(path.join(LOGS, 'teach-days-' + ui + '.json'), JSON.stringify(log));
          console.log('[' + ui + '] （' + Math.round((Date.now() - t0) / 1000) + ' 秒，记下 ' + log.events.length + ' 条）');
        }
      }));
    } finally { await br.close(); s.close(); }
  }
  const logs = WANT.map(ui => path.join(LOGS, 'teach-days-' + ui + '.json')).filter(fn => fs.existsSync(fn)).map(fn => JSON.parse(fs.readFileSync(fn, 'utf8')));
  ok(logs.length === WANT.length, '七种语言里要走的都有记录（' + logs.map(L => L.ui).join(' ') + '）');
  if (logs.length) report(logs);
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('✗ 测试自己出错：' + (e.stack || e)); process.exit(1); });
