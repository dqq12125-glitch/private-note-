// 开场有多长（tools/teach/TEACH.md §2.1「最多 8 屏、自己语言最多 90 个词、约两分半」）：node tests/teach-opening.test.js [--only=zh,en,…] [--land=zh,en] [--out=目录] [--real]
// 七种界面语言各走一遍开场 = 第 1 节的「去用一下」：选样子 → 跑到回声博士跟前 → 和她说 → 挑贝壳 → 对着它说、它打开 → 练三下 → 岛门口那一页。
//   屏：和 TEACH.md 里那几张表一样按「页」数，同一种页出几次只算一屏（和博士说的几句是一页，练三下的三道题是一页）——
//       选样子、和博士说话、挑贝壳、贝壳打开（下面那块换成打开的东西那一句）、对战的挑招式 / 答题 / 防守 / 结算、要按 A 的对话框、每一种弹窗、岛门口那一页。
//       没有字也不用动的（脚印跑过去、镜头飞过去、对战里放招）不算屏；提示条不算屏，上面的字照样算词。
//   词：和 tests/teach-start.test.js 同一个数法（size()：中文、日文按字，别的按词；同一段字在后面又出现只算一次；看不见的不算），
//       不算的也一样：风筝（要学的那句）、纸牌和纸条上的意思（开场自己的纸牌「X 醒了」照算）、要学的那段对话、带头像的名字。对战里同样不算的：要念的那句（.say-text）、它的意思（.say-zh）、
//       要听的那句（.hidden-line、.def-word）、表情图、这一场新学的词（.res-w）；名牌和顶上那一条里只不算名字（怪兽名连读音、旁边有头像的博士的名字）和光是数字的（等级、血量）——
//       「Trainer …」「Area 1 · …」、Lv、属性牌子都是界面字，照算。
//   上限：8 屏；90 个词——中文 / 日文照 teach-start 的比例换成字（60 个词 : 100 个字 : 150 个字 → 90 : 150 : 225）。
//   贝壳打开的那一下（TEACH.md §2.1 第 3 条）：下面那块不再是「你想说」和话筒，换成打开的东西自己的那一句；伙伴整只在画面里、不压在下面那块上、脸朝镜头
//   （伙伴的框是真的模型每个顶点投到画面上量的，world3d-open 的 probe().fol.box()，不是 palShow 估的身高）。
//   练三下要说满三句（博士的小怪兽不能一两下就累倒）。
//   口语题是录音自评那一种（自动化测试的浏览器里没有识别，和别的 teach-* 测试一样）：iPhone 上本机识别那一种的字没有量。
// 存档是「第 1 节上完了、还没有伙伴」（和 teach-errand 的 open 一样），所以不含第一次打开和第 1 节；开场本身按真的速度演。
//   课里的话（和博士说的那几句）平常照 TeachLesson.T.fast(true) 走：不等动画、不放声音，只亮一下就换掉的字可能落在两次看（220 ms）中间量不到——
//   这是已知的漏洞；加 --real 课里的话也按真的速度走（慢一些），发版前每种语言跑一次。
// 截图 tests/screenshots/teach-opening/（每种语言：贝壳打开那一下 reward-*、练三下第一道题 drill-*、收尾那一页 end-*），--out 另抄一份。
'use strict';
const path = require('path'), fs = require('fs');
const WHO = require('./who-kit.js');
const L = require('../tools/look/lib');
const arg = k => (process.argv.find(a => a.startsWith('--' + k + '=')) || '').slice(k.length + 3);
const REAL = process.argv.includes('--real');
const ONLY = arg('only').split(',').filter(Boolean), LAND = (process.argv.includes('--land') ? 'zh,en' : arg('land')).split(',').filter(Boolean), OUTX = arg('out');
const OUT = path.join(__dirname, 'screenshots', 'teach-opening');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900))); if (!c) fails++; return c; };
// 界面语言、手机的语言、学哪门（和 teach-start 一样：四门课都走到）
const ROWS = [['zh', 'zh-CN', 'en'], ['en', 'en-US', 'es'], ['es', 'es-MX', 'en'], ['pt', 'pt-BR', 'en'], ['ja', 'ja-JP', 'en'], ['zh-Hant', 'zh-TW', 'ja'], ['id', 'id-ID', 'zh']];
const han = ui => ui === 'zh' || ui === 'zh-Hant' || ui === 'ja';
const size = (s, ui) => (han(ui) ? (s.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[A-Za-z0-9]+/gu) || []).length : s.split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x)).length);
const MAX_SCR = 8, most = ui => (ui === 'ja' ? 225 : han(ui) ? 150 : 90);

// 这一刻的样子（在页面里跑）：sig = 现在等玩家做什么（每一处一个号，同一处一直是同一个号，用来决定什么时候往下点）；page = 这是哪一种页（数屏用）；texts = 看得见的界面字（一段一段）
function SNAP() {
  const q = s => document.querySelector(s), on = e => !!(e && e.isConnected && !e.closest('[hidden]') && e.getClientRects().length);
  const id = o => { if (!o.__oid) { window.__oidN = (window.__oidN || 0) + 1; o.__oid = window.__oidN; } return o.__oid; };
  let sig = '', what = '', page = '';
  const T = window.TeachLesson && TeachLesson.T, st = T && TeachLesson.busy ? T.state() : null, B = window.MonsterGame && MonsterGame._b && MonsterGame._b();
  const m = q('#modal'), dl = q('#w-dlg');
  if (m && !m.hidden) { const h = (q('#sheet h2') || {}).textContent || ''; sig = 'modal:' + id(q('#sheet') || m); what = 'modal'; page = 'modal:' + h; }
  else if (B && document.body.classList.contains('scr-battle')) {
    if (B.def && !B.def.done) { sig = 'def:' + id(B.def); what = page = 'b-defend'; }
    else if (B.turn === 'task' && B.task) { sig = 'task:' + id(B.task); what = page = 'b-task'; }
    else if (B.turn === 'me' && q('#b-panel [data-act=bMove]')) { sig = 'menu:' + B.moves; what = page = 'b-moves'; }
    else if (q('#b-panel [data-act=bEnd], #battle [data-act=bEnd], #battle [data-act=bNext]')) { sig = 'res'; what = page = 'b-result'; }
  } else if (dl && !dl.hidden && on(dl)) { const d = EchoWorld._debug().dlg; if (d) { sig = 'dlg:' + id(d.pages[d.i] || d); what = page = 'dialog'; } }
  if (!sig) {
    const pk = q('#teach-errand .te-er-pick'), cv = q('#teach-errand .te-er-cover'), got = q('#teach-errand .te-er-got');
    if (on(pk)) { sig = page = what = 'look'; }
    else if (on(cv) && cv.querySelectorAll('.te-tag').length) { sig = page = what = 'shells'; }
    else if (st && st.kind === 'end' && st.waiting) { sig = page = what = 'end'; }
    else if (on(got)) { page = 'reward'; }
    else if (st && st.waiting) {
      const all = document.querySelectorAll('#teach-errand .te-scr'), s = all[all.length - 1], h = s && s.querySelector('.te-hand'), d = s && s.querySelector('.te-in');
      const k = h && on(h) ? h : d && d.firstElementChild ? d.firstElementChild : null;
      if (k) { sig = 'turn:' + id(k); what = 'say:' + st.view; page = 'talk'; }
    }
  }
  // 看得见的界面字（teach-start 的 uiText 那一套，多看对战、对话框、弹窗、提示条）
  const who = window.EchoTeach && EchoTeach.name ? EchoTeach.name('echo') : '';   // 博士在自己语言里的名字（上课和对战顶上都写这个）
  const roots = ['#teach-errand:not([hidden])', '#teach:not([hidden])', '#w-dlg:not([hidden])', '#modal:not([hidden])', '#toasts'].map(q).filter(Boolean);
  if (document.body.classList.contains('scr-battle')) { const b = q('#battle'); if (b) roots.push(b); }
  const texts = [];
  roots.forEach(box => {
    const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const e = w.currentNode.parentElement; if (!e || !w.currentNode.data.trim() || e.closest('svg,style,script,[hidden],[aria-hidden=true]')) continue;
      const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || c.visibility === 'hidden' || +c.opacity === 0 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      const tx = w.currentNode.data.trim().replace(/\s+/g, ' ');
      // 课里的内容（和 teach-start 一样）：风筝、要学的那段对话、带头像的名字；纸牌是课里那句话的意思——开场自己的纸牌（贝壳打开那一句 .te-er-got）照算
      if (e.closest('.te-kite,.te-strip,.te-lines,.te-chip.face-on')) continue;
      if (e.closest('.te-tag') && !e.closest('.te-er-got')) continue;
      if (e.closest('#battle')) {
        if (e.closest('.say-text,.say-zh,.hidden-line,.def-word,.say-emoji,.res-w')) continue;
        // 名牌（.b-hud）和顶上那一条（.p-top）：怪兽的名字（.hp-top b，连读音）、旁边有头像的那个名字（博士）、光是数字的（等级、血量）不算；
        // 「Trainer …」「Area 1 · …」、Lv、属性牌子这些界面字照算
        if (e.closest('.b-hud,.p-top')) {
          if (e.closest('.hp-top b') || /^[\d\s/]+$/.test(tx)) continue;
          if (e.closest('.p-top .th-title b') && q('#battle .p-top .trainer') && tx === who) continue;
        }
      }
      texts.push(tx);
    }
  });
  // 提示条只亮 3 秒，两次看之间可能整个错过：页面里一出来就记下（__toastLog），一样算词
  (window.__toastLog || []).forEach(x => { if (x && x.trim()) texts.push(x.trim()); });
  let lg = []; try { lg = TeachErrand.T.log.slice(); } catch (e) { /* 还没有 */ }
  return { sig, what, page, texts, lg, kind: st && st.kind, waiting: st && st.waiting, busy: !!(T && TeachLesson.busy) };
}
// 往下走一步（和 tests/teach-errand.test.js 的 drive / fight 一样：说的、挑的、答的都是对的；挑第 2 张样子、第 3 个贝壳）
function STEP() {
  const q = s => document.querySelector(s);
  const m = q('#modal'); if (m && !m.hidden) { const b = m.querySelector('[data-act=close]') || [...m.querySelectorAll('button')].filter(x => x.offsetParent).pop(); if (b) { b.click(); return 'modal'; } }
  const B = window.MonsterGame && MonsterGame._b && MonsterGame._b();
  if (B && document.body.classList.contains('scr-battle')) {
    const end = q('#b-panel [data-act=bEnd], #battle [data-act=bEnd]'); if (end) { end.click(); return 'end'; }
    if (B.def && !B.def.done) { const k = B.def.opts.findIndex(o => o.c), b = document.querySelectorAll('#b-panel [data-act=bDef]')[k]; if (b) { b.click(); return 'def'; } }
    if (B.turn === 'me') { const b = q('#b-panel [data-act=bMove]'); if (b) { b.click(); return 'move'; } }
    if (B.turn === 'task' && B.task) {
      const T = B.task;
      if (T.kind === 'ult' || T.listen) { const k = (T.lopts || T.opts || []).findIndex(o => o.c), b = q('#b-panel [data-act=' + (T.listen ? 'bLOpt' : 'bOpt') + '][data-i="' + k + '"]'); if (b) { b.click(); return 'opt'; } }
      const r = q('#b-panel [data-act=bRate][data-v="2"]') || q('#b-panel [data-act=bSelf]') || q('#b-panel [data-act=bSelfDone]'); if (r) { r.click(); return 'rate'; }
    }
    const nx = q('#battle [data-act=bNext]'); if (nx && B.over) { nx.click(); return 'next'; }
    return '';
  }
  const dl = q('#w-dlg'); if (dl && !dl.hidden) { const a = q('#world [data-act=wA]'); if (a) { a.click(); return 'wA'; } }
  const pk = document.querySelectorAll('#teach-errand .te-er-pick .te-tag'); if (pk.length === 2) { pk[1].click(); return 'look'; }
  const sh = document.querySelectorAll('#teach-errand .te-er-cover .te-tag'); if (sh.length === 3) { sh[2].click(); return 'shell'; }
  const T = window.TeachLesson && TeachLesson.T, st = T && TeachLesson.busy ? T.state() : null;
  if (st && st.waiting && st.kind !== 'end') { T.tap('right!'); return 'right'; }
  return '';
}
// 贝壳打开那一下：下面那块里还有没有说话那一套、伙伴在画面上哪儿、朝哪儿
function REWARD() {
  const er = document.getElementById('teach-errand'), all = er ? er.querySelectorAll('.te-scr') : [], s = all[all.length - 1];
  const vis = e => !!(e && e.getClientRects().length && !e.closest('[hidden]'));
  const talk = s ? [...s.querySelectorAll('.te-hand, .te-reel, .te-side')].filter(vis).length : -1;
  const dn = s && s.querySelector('.te-dune'), r = dn ? dn.getBoundingClientRect() : null, got = s ? s.querySelector('.te-er-got') : null;
  const lg = TeachErrand.T.log.slice(), pl = (lg.find(x => /^pal:/.test(x)) || '').split(':');
  const d = EchoWorld._debug(), pr = d.R && d.R.probe ? d.R.probe() : null;
  // 伙伴在画面上占的框：从真的模型量（probe().fol.box()：这一刻的姿势、每个顶点投到画面上），不用 palShow 估的身高——模型比估的高、宽也量得出来
  let face = null;
  const box = pr && pr.fol && pr.fol.box ? pr.fol.box() : null;
  if (pr && pr.fol) { const [fx, , fz] = pr.fol.at, [cx, , cz] = pr.cam, want = Math.atan2(cx - fx, cz - fz); face = Math.abs(Math.atan2(Math.sin(pr.fol.yaw - want), Math.cos(pr.fol.yaw - want))); }
  const bar = er && er.querySelector('.te-bar'), top = bar ? Math.round(bar.getBoundingClientRect().bottom) : 0;
  return { talk, got: got ? got.innerText.trim() : '', pane: r ? { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) } : null, pal: pl.slice(1).join(':'), box, face, fol: !!(pr && pr.fol), top, vw: innerWidth, vh: innerHeight, gift: lg.includes('give:partner') };
}
// 贝壳打开的画面只亮一秒半多一点（1670 ms），从外面隔一会儿看一次，机器一忙就看晚了、量到后面的对战。
// 改成在页面里守着：一亮就每 0.1 秒量一次、字也当场记下，收掉以前的最后一次算数（伙伴已经走到位、转过身来）；看不见了就记 done
function WATCH([snap, reward]) {
  const S = (0, eval)('(' + snap + ')'), R = (0, eval)('(' + reward + ')'), w = window.__rw = { n: 0, last: null, texts: [], done: false };
  const tm = setInterval(() => {
    const g = document.querySelector('#teach-errand .te-er-got'), on = !!(g && g.getClientRects().length && !g.closest('[hidden]'));
    if (on) { const r = R(); if (r.gift) { w.last = r; w.n++; } S().texts.forEach(x => { if (!w.texts.includes(x)) w.texts.push(x); }); }
    else if (w.n) { w.done = true; clearInterval(tm); }
  }, 100);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true }); if (OUTX) fs.mkdirSync(OUTX, { recursive: true });
  const { s, base } = await L.serve(), br = await L.launch();
  const VIEWS = { port: { width: 390, height: 844 }, land: { width: 844, height: 390 } };
  const rows = [];
  ROWS.forEach(r => { if (!ONLY.length || ONLY.includes(r[0])) rows.push(r.concat('port')); });
  ROWS.forEach(r => { if (LAND.includes(r[0])) rows.push(r.concat('land')); });
  const table = [];
  try {
    for (const [ui, loc, course, view] of rows) {
      const tag = ui + ' 界面学 ' + course + '（' + (view === 'port' ? '竖屏' : '横屏') + '）：';
      console.log('\n—— ' + tag.slice(0, -1) + ' ——');
      const ctx = await br.newContext({ viewport: VIEWS[view], deviceScaleFactor: 1.5, locale: loc, hasTouch: false }), p = await ctx.newPage(), errs = [];
      p.setDefaultTimeout(60000);
      p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); });
      await p.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('toasts'); if (b) new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('toast')) (window.__toastLog = window.__toastLog || []).push(n.textContent); }))).observe(b, { childList: true }); }); });
      const E = (f, a) => p.evaluate(f, a), W = ms => p.waitForTimeout(ms);
      const shot = async name => { const f = name + '-' + ui + '-' + view + '.jpg'; await p.screenshot({ path: path.join(OUT, f), type: 'jpeg', quality: 86, timeout: 90000 }).catch(e => console.log('  （没拍成 ' + f + '：' + e.message + '）')); if (OUTX) try { fs.copyFileSync(path.join(OUT, f), path.join(OUTX, f)); } catch (e) { /* 没拍成 */ } return f; };
      // 存档：第 1 节上完了、还没有伙伴（teach-errand 的 open(…, { fresh: true, lessons: 1 })）
      const sv = L.SAVE('high', {});
      sv.settings.ui = ui;
      sv.mon.box = []; sv.mon.team = []; sv.mon.dex = {};
      sv.world.flags = {}; sv.world.map = 't0'; sv.world.x = 9; sv.world.y = 18;
      delete sv.player.gender; delete sv.player.name;
      sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, 'adult');
      await p.goto(base + '/tools/perf/blank.html');
      await E(([x, c, w]) => { localStorage.clear(); localStorage.setItem('echo-who', w); localStorage.setItem('echo-island-v1' + (c === 'en' ? '' : '@' + c), JSON.stringify(x)); localStorage.setItem('echo-teach', 'on'); if (c !== 'en') localStorage.setItem('echo-course', c); }, [sv, course, WHO.box('adult')]);
      await p.goto(base + '/index.html?teach=1&look=new&live=1');
      await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && EchoTeach.plan && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.teach.talkTo && window.TeachErrand, null, { timeout: 90000 });
      ok(await E(() => EchoTeach.ui) === ui, tag + '界面语言是 ' + ui, await E(() => EchoTeach.ui));
      await E(real => {
        const Cc = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S;
        S.teach.own.COUNTRY = Object.keys(Cc.data.own.country)[0];
        Cc.lessons.slice(0, 1).forEach(l => { S.teach.done[l.id] = { a: K.day(), b: K.day() }; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); });
        S.teach.did = K.day(); EchoTeach.save();
        const fill = s => String(s || '').replace(/\{NAME(?::[A-Za-z]+)?\}/g, 'Leo').replace(/\{COUNTRY(?::[A-Za-z]+)?\}/g, () => (Cc.word(S.teach.own.COUNTRY) || {}).t || 'Brazil')
          .replace(/\{N(?::[A-Za-z]+)?\}/g, () => (Cc.word('n.3') || {}).t || '3').replace(/\{[A-Z]+\d?(?::[A-Za-z]+)?\}/g, 'x');
        TeachLesson.T.hear((exp, st) => { if (exp) return fill(exp); if (st && st.show) { const e = Cc.view(st.show, S.teach.own.form); if (e && e.t) return fill(e.t); } return 'hello'; });
        TeachLesson.T.fast(!real);   // --real：课里的话也按真的速度（一闪就没的字也有机会量到）
        TeachErrand.T.fast = false;
      }, REAL);
      await E(WATCH, [SNAP.toString(), REWARD.toString()]);
      await E(() => { EchoTeach.errand('0.1'); });
      const seen = [], screens = [], tasks = new Set(); let words = 0, last = '', same = 0, rw = null, rwSeen = false, endOk = false, drill = false;
      // 同一段字只算一次；比的时候不看空白和换行（贝壳打开那一句一句一行，收尾那一页是一整行：是同一句）
      const keys = new Set(), key = x => x.replace(/\s+/g, '');
      const look = sn => { sn.texts.forEach(x => { if (!keys.has(key(x))) { keys.add(key(x)); seen.push(x); words += size(x, ui); } }); if (sn.page && !screens.includes(sn.page)) screens.push(sn.page); };
      const t0 = Date.now();
      while (Date.now() - t0 < 300000) {
        const sn = await E(SNAP).catch(() => null);
        if (!sn) { await W(200); continue; }
        look(sn);
        if (/^task:/.test(sn.sig)) tasks.add(sn.sig);
        // 练三下的第一道题拍一张（顶上那一条、名牌、题目）
        if (sn.page === 'b-task' && !drill) { drill = true; await W(500); await shot('drill'); look(await E(SNAP)); continue; }
        // 贝壳打开那一下：页面里量到五次以上（伙伴走过去了）就拍一张，等这一幕收掉，拿最后量到的那一次（WATCH）
        if (!rwSeen && sn.lg.includes('give:partner')) {
          rwSeen = true;
          await p.waitForFunction(() => __rw.n >= 5 || __rw.done, null, { timeout: 60000, polling: 50 }).catch(() => {});
          if (await E(() => !__rw.done)) await shot('reward'); else console.log('  （贝壳打开的画面已经收掉了，没拍）');
          await p.waitForFunction(() => __rw.done, null, { timeout: 60000, polling: 100 }).catch(() => {});
          const g = await E(() => __rw); rw = g.last; look({ texts: g.texts, page: g.n ? 'reward' : '' });
          console.log('    贝壳打开的画面里量了 ' + g.n + ' 次');
          continue;
        }
        if (sn.sig === 'end') { await W(600); look(await E(SNAP)); await shot('end'); endOk = true; break; }
        // 同一屏连着看到两次（字都出来了）才往下点
        if (sn.sig && sn.sig === last) { same++; if (same >= 1) { const did = await E(STEP).catch(() => ''); if (did) { same = 0; await W(250); continue; } } }
        else { last = sn.sig; same = 0; }
        if (!sn.sig && sn.busy && sn.waiting && sn.kind !== 'end') await E(STEP).catch(() => '');
        await W(220);
      }
      ok(endOk, tag + '走到了岛门口那一页');
      ok(rw && rw.gift, tag + '贝壳打开了、有了伙伴', rw);
      if (rw) {
        const inPane = b => b && rw.pane && Math.min(b.r, rw.pane.r) > Math.max(b.l, rw.pane.l) && Math.min(b.b, rw.pane.b) > Math.max(b.t, rw.pane.t);
        ok(rw.talk === 0 && /\S/.test(rw.got), tag + '贝壳打开那一下：下面那块不再是「你想说」、线轮和话筒，换成了「' + rw.got + '」', rw);
        ok(rw.box && rw.box.l >= 0 && rw.box.r <= rw.vw && rw.box.t >= rw.top && rw.box.b <= rw.vh && !inPane(rw.box), tag + '伙伴整只在画面里、不压在下面那块上（站在 ' + rw.pal + '）', rw);
        ok(rw.fol && rw.face != null && rw.face < .35, tag + '伙伴脸朝镜头（差 ' + (rw.face == null ? '?' : (rw.face * 180 / Math.PI).toFixed(0)) + '°）', rw);
      }
      ok(tasks.size === 3, tag + '和博士的小怪兽练三下：说了 ' + tasks.size + ' 句（要 3 句）');
      ok(screens.length <= MAX_SCR, tag + screens.length + ' 屏（最多 ' + MAX_SCR + '）：' + screens.join(' → '), screens);
      ok(words <= most(ui), tag + '自己语言的字 ' + words + (han(ui) ? ' 个字' : ' 个词') + '（最多 ' + most(ui) + '）', seen);
      console.log('    数到的字：' + JSON.stringify(seen));
      ok(!errs.length, tag + '没有出错', errs.slice(0, 3));
      table.push({ ui, course, view, screens: screens.length, words, unit: han(ui) ? '字' : '词', path: screens.join(' → ') });
      await ctx.close();
    }
  } catch (e) { ok(false, '出错：' + (e && e.stack || e)); }
  await br.close(); s.close();
  console.log('\n—— 汇总 ——');
  table.forEach(r => console.log('  ' + r.ui + '→' + r.course + ' ' + r.view + '：' + r.screens + ' 屏、' + r.words + ' ' + r.unit + '　' + r.path));
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过');
  process.exit(fails ? 1 : 0);
})();
