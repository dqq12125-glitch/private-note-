// 上课的画面在手机上放得下、点得到（2026-12-20：横着拿手机时右边那一栏只有屏幕四分之三高，按钮被切掉）：node tests/teach-fit.test.js
// 真的打开公开版页面（index.html，style.css 也在），带刘海的安全区，每种手机走一节（从头到尾），每一页都量：
//   1. 看得见的按钮整个在屏幕里、点下去点到的就是它、字不从按钮里冒出来
//   2. 天上那串小风筝不压着 ✕；题里的名字卡横屏只占一行；小喇叭没有底色（style.css 里有个同名的 .spk）
//   2b. 收尾那一页风筝不压着自己的背影；说对以后停够 1 秒左右再换页
//   2c. 竖着拿：沙丘上的东西不压着牌子上的字；人的头不躲在进度那串小风筝、牌子、风筝后面（2026-12-23：第 0.5 节八块词块那一页，两张名字卡盖住牌子第二行、科斯塔先生的头在小风筝后面）
//   2d. 每门课最长的几句直接打开「拼」那一页，三种竖屏一种横屏、五种界面都量（ONLY=boards 只跑这一样；BOARDS=60 每种量 60 句，平时 4 句；SIZE=宽x高、PAIR=界面,课程 只跑一种）
//   2e. 横屏：红线从说话的人身后过去，不压在脸上；嘴边的小喇叭、「没放出声音」那条、小风筝都不压着他说的那句字；绳眼不压着牌子上的字
//   3. 以前玩过的人点「先聊一段试试」：真的聊起来（不直接跳到收尾），聊下来了接着给下一座岛
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const MT = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
let fails = 0; const check = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + JSON.stringify(x).slice(0, 900))); if (!c) fails++; };
// 界面、课、宽、高、哪一节、每道说的题先说错两次（说错以后会多出三句可以点的，最容易放不下）
const TALL = { 874: 402, 667: 375, 402: 874, 375: 667, 1180: 820, 820: 1180 }, only = (process.env.ONLY || '').split(',');
const CASES = process.env.ONLY === 'start' ? [] : only.length > 2 ? [[only[0], only[1], +only[2], TALL[only[2]], process.env.LESSON || '0.1', !!process.env.WRONG, !!process.env.QUIET]] : [   // 只看一种：ONLY=es,ja,375 LESSON=1.5 [WRONG=1] [QUIET=1 不能说话、都用点的] [SHOT=放图的文件夹（只拍有毛病的，加 ALL=1 每页都拍）]
  ['zh', 'en', 874, 402, '0.1', true], ['es', 'en', 874, 402, '1.2'], ['en', 'ja', 874, 402, '0.5'], ['en', 'zh', 667, 375, '1.5'], ['zh', 'es', 402, 874, '0.4'], ['es', 'ja', 375, 667, '1.4', true],
  ['es', 'ja', 667, 375, '8.1'],   // 后面的岛、小屏横着、三行带读音：2026-12-25 风筝出屏、牌子顶到 ✕、线压在脸上都是这一节先看见的
  ['zh', 'ja', 874, 402, '11.5', false, true],   // 不能说话：对话里三句挑一句。日语一整句是一块，长了折不了行，字伸到纸外面（2026-12-25）
];
const LOC = { zh: 'zh-CN', en: 'en-US', es: 'es-MX', pt: 'pt-BR', id: 'id-ID', ja: 'ja-JP' };
const FIT = () => {
  const out = [], VW = innerWidth, VH = innerHeight, box = document.querySelector('#teach'), seen = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 3 && r.height > 3 && c.visibility !== 'hidden' && +c.opacity > .5 && e.offsetParent !== null; };
  if (!box) return out;
  const nm = e => (e.innerText || e.getAttribute('aria-label') || e.className || '').replace(/\s+/g, ' ').slice(0, 24);
  box.querySelectorAll('button').forEach(b => {
    if (!seen(b) || b.closest('.te-bye, .te-lines, .te-list, .te-train, .te-kite') || b.classList.contains('te-mouth') || (b.disabled && b.closest('.te-choices, .te-hush'))) return;   // 选完以后正在飞上去的那块牌子、还没轮到他时淡着的话筒、换页时正在淡出去的旧那一页（te-bye，点不到）不算
    const r = b.getBoundingClientRect(), sw = b.closest('.te-row.swipe');
    if (sw && r.top >= 0 && r.bottom <= VH && (r.right > VW || r.left < 0)) { if (sw.scrollWidth <= sw.clientWidth || getComputedStyle(sw).overflowX !== 'auto') out.push('滑不出来 ' + nm(b)); return; }   // 一行放不下的名字卡：左右滑得出来就行
    if (r.bottom > VH + 1 || r.right > VW + 1 || r.left < -1 || r.top < -1) { out.push('出屏 ' + nm(b) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); return; }
    for (let e = b.parentElement; e && e !== box; e = e.parentElement) {   // 外面那一层把它切掉一截（能滚，可是谁也不知道要滚）
      if (getComputedStyle(e).overflowY === 'visible') continue;
      const q = e.getBoundingClientRect(); if (r.bottom > q.bottom + 2 || r.top < q.top - 2) { out.push('切掉一截 ' + nm(b) + ' ' + Math.round(r.bottom - q.bottom)); return; }
    }
    const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!b.disabled && t && !(b === t || b.contains(t) || t.contains(b) || (b.parentElement && b.parentElement.contains(t) && b.classList.contains('te-hit')) || (t.closest('.te-rod') && b.closest('.te-rod')))) out.push('被盖住 ' + nm(b) + ' ← ' + (t.className || t.tagName));
    if (b.classList.contains('te-strip')) { const tl = b.querySelector('.tl'); if (tl) [...tl.querySelectorAll('.w'), tl].forEach(w => { const q = w.getBoundingClientRect(); if (q.left < r.left - 1 || q.right > r.right + 1) out.push('字冲出纸条 ' + nm(b)); }); }
    if (b.classList.contains('te-chip') && b.scrollWidth > b.clientWidth + 2) out.push('字冒出来 ' + nm(b) + ' ' + b.scrollWidth + '>' + b.clientWidth);
  });
  const X = box.querySelector('.te-x'), xr = X && X.getBoundingClientRect();
  if (xr) box.querySelectorAll('.te-string .te-mini, .te-string svg').forEach(m => { const r = m.getBoundingClientRect(); if (r.width && r.width < 120 && r.left < xr.right - 2 && r.right > xr.left + 2 && r.top < xr.bottom - 2 && r.bottom > xr.top + 2) out.push('小风筝压着 ✕'); });
  box.querySelectorAll('.te-strip .spk').forEach(s => { const c = getComputedStyle(s).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') out.push('小喇叭有底色 ' + c); });
  box.querySelectorAll('.te-sky > .te-kite, .te-sky > .te-tag, .te-stack > .te-kite').forEach(k => { const r = k.getBoundingClientRect(); if (seen(k) && (r.bottom > VH + 3 || r.top < -3)) out.push('风筝出屏 ' + nm(k) + ' ' + Math.round(r.top) + '–' + Math.round(r.bottom)); });
  // 竖着拿：牌子下沿不许伸到沙丘上第一样东西下面去；站着的人（横竖都查），头（图的正中、上面四分之一）不许在小风筝、牌子、风筝后面
  {
    const scr = [...box.querySelectorAll('.te-scr')].pop(), tg = VH > VW && scr && scr.querySelector('.te-sky > .te-tag'), dn = scr && scr.querySelector('.te-in');
    if (tg && dn && seen(tg)) { const t = tg.getBoundingClientRect(), f = [...dn.children].find(seen); if (f && t.bottom > f.getBoundingClientRect().top + 1.5) out.push('牌子被压住 ' + nm(f) + ' ' + Math.round(t.bottom - f.getBoundingClientRect().top)); }
    if (scr) box.querySelectorAll('.ts-actor.on:not(.off) .ts-pimg').forEach(m => { const r = m.getBoundingClientRect(), x0 = r.left + r.width * .4, x1 = r.left + r.width * .6, y0 = r.top + r.height * .07, y1 = r.top + r.height * .25;
      const z = [...scr.querySelectorAll('.te-train, .te-turns, .te-sky > .te-tag, .te-sky > .te-kite')].find(k => { const q = k.getBoundingClientRect(); return seen(k) && q.left < x1 && q.right > x0 && q.top < y1 && q.bottom > y0; }); if (z) out.push('头在后面 ' + z.className); });
  }
  // 横屏：画线那一层，眉毛到下巴那一块不许有线（线从人身后过去；帽子尖上那点毛边不算）
  const cv = VW > VH && [...box.querySelectorAll('canvas.te-th')].find(c => !c.classList.contains('back'));
  if (cv) box.querySelectorAll('.ts-actor.on:not(.off) .ts-pimg').forEach(m => { const r = m.getBoundingClientRect(), k = cv.width / cv.getBoundingClientRect().width, d = cv.getContext('2d').getImageData(Math.round((r.left + r.width * .42) * k), Math.round((r.top + r.height * .14) * k), Math.max(1, Math.round(r.width * .16 * k)), Math.max(1, Math.round(r.height * .12 * k))).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 90) n++; if (n > 6) out.push('线压在脸上 ' + n); });
  const words = e => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()].filter(r => r.width > 2); }, on = (r, q, d) => r.left < q.right - d && r.right > q.left + d && r.top < q.bottom - d && r.bottom > q.top + d;
  const top = [...box.querySelectorAll('.te-scr')].pop();
  if (top) top.querySelectorAll('.te-sky .te-strip .tx').forEach(e => { if (!seen(e)) return; const ws = words(e);
    box.querySelectorAll('.te-mouth, .te-toast .te-strip, .te-string .te-mini').forEach(k => { if (seen(k) && ws.some(w => on(k.getBoundingClientRect(), w, 5))) out.push('压着他说的话 ' + k.className); }); });
  if (top) top.querySelectorAll('.te-tag.l').forEach(t => { const e = t.querySelector('.tx'), x = t.getBoundingClientRect().left; if (e && seen(t) && words(e).some(w => w.left < x + 30)) out.push('绳眼压着字 ' + nm(t)); });
  if (top) top.querySelectorAll('.te-strip').forEach(e => { const t = e.querySelector('.tx'), b = e.getBoundingClientRect(); if (t && seen(e) && words(t).some(w => w.right > b.right + 1 || w.left < b.left - 1 || w.bottom > b.bottom + 4)) out.push('字伸到纸外面 ' + nm(e)); });
  const raw = /[{}]/.exec(box.innerText || ''); if (raw) out.push('露出代码 ' + box.innerText.slice(Math.max(0, raw.index - 20), raw.index + 14).replace(/\s+/g, ' '));
  const ks = [...box.querySelectorAll('.te-stack > .te-kite')];   // 收尾那一堆风筝：后一只不许盖住前一只的字
  ks.forEach((k, i) => k.querySelectorAll('.ln').forEach(ln => { const b = ln.getBoundingClientRect(); for (const fx of [.05, .5, .95]) { const x = b.left + b.width * fx, y = b.top + b.height * .6, z = ks.findIndex((q, j) => j > i && (r => x > r.left && x < r.right && y > r.top + r.height * .16 && y < r.bottom)(q.getBoundingClientRect())); if (z > 0) { out.push('风筝盖住了字 ' + nm(ln)); break; } } }));
  // 收尾那一页自己的背影：头和身子中间那一条不许有风筝压着（2026-12-22 老板的截图）；放不下就不站人（.off）
  const me = box.querySelector('.ts-actor.on:not(.off) .ts-pimg');
  if (me && ks.length) { const m = me.getBoundingClientRect(); for (const fy of [.06, .2, .4, .6]) { const x = m.left + m.width / 2, y = m.top + m.height * fy, z = ks.findIndex(k => { const r = k.getBoundingClientRect(); return x > r.left + r.width * .06 && x < r.right - r.width * .06 && y > r.top + r.height * .1 && y < r.bottom - r.height * .12; }); if (z >= 0) { out.push('风筝压着人 ' + nm(ks[z])); break; } } }
  box.querySelectorAll('.te-kite').forEach(k => { if (seen(k)) k.querySelectorAll('.patch').forEach(s => { if (!/[\p{L}\p{N}]/u.test(s.textContent)) out.push('空格子 ' + nm(k)); }); });
  if (VW > VH && VH <= 500) box.querySelectorAll('.te-row.names').forEach(n => { const ys = new Set([...n.children].map(c => Math.round((c.getBoundingClientRect().top + c.getBoundingClientRect().bottom) / 24))); if (n.children.length === 2 && ys.size > 1) out.push('名字卡占了两行 ' + nm(n)); });
  return out;
};
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' }); r.end(b); }); });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const open = async (ui, w, h, save, course) => {
    const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: LOC[ui], permissions: ['microphone'] }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(30000); p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
    const OPEN = { shut: { child: ['*'], teen: [], adult: [] }, why: { teen: '', adult: '' }, adult: 'self', ask: false };   // 「这里开了什么」：没有服务器，自己回一个全开着的
    await ctx.route('http://127.0.0.1:9/v1/health', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, here: OPEN, us: OPEN, talkLangs: ['en', 'es', 'ja', 'zh'], speechLangs: ['en', 'es', 'ja', 'zh'] }) }));
    const cdp = await ctx.newCDPSession(p), notch = Math.min(w, h) > 380;
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: !notch ? { top: w > h ? 0 : 20, left: 0, right: 0, bottom: 0 } : w > h ? { top: 0, left: 62, right: 62, bottom: 21 } : { top: 59, left: 0, right: 0, bottom: 34 } }).catch(() => { /* 老的浏览器没有这一条：没有安全区也照样量 */ });
    await p.goto(base + '/tools/perf/blank.html'); await p.evaluate(([s, c]) => { if (s) localStorage.setItem('echo-island-v1', JSON.stringify(s)); if (c) localStorage.setItem('echo-course', c); }, [save, course]);
    await p.goto(base + '/index.html?teach=1&edition=sales&gfx=2d&cloud=' + encodeURIComponent('http://127.0.0.1:9'));
    await p.waitForFunction(() => window.EchoTeach && window.TeachLesson && TeachLesson.T && EchoTeach.S && EchoTeach.S.teach);
    return { ctx, p, errs };
  };
  // 听到的就是题目要的那一句
  const hear = (p, wrong) => p.evaluate(wrong => {
    if (wrong) { TeachLesson.T.hear(() => 'potato potato'); return; }
    const C = EchoTeach.course, own = c => { const o = EchoTeach.S.teach.own || {}, w = o[c] && C.word(o[c]); return w ? w.t : c === 'NAME' ? 'Leo' : ''; };
    // 说完到换页（对话里：到岛民接话那一页）隔多久：BEATS
    if (!window.__beats) {
      window.__beats = []; let at = 0; window.__spoke = () => { at = performance.now(); };
      const gone = () => { if (at && performance.now() - at > 60) { window.__beats.push(Math.round(performance.now() - at)); at = 0; } };
      new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && (n.classList.contains('te-scr') || n.classList.contains('te-hush'))) gone(); }))).observe(document.querySelector('#teach') || document.body, { childList: true, subtree: true });
    }
    TeachLesson.T.hear((exp, st) => { window.__spoke(); const e = exp || (st && st.show && (C.view(st.show) || {}).t) || ''; return String(e).replace(/\{([A-Z]+)\d?(?::[A-Za-z]+)?\}/g, (_, c) => own(c) || (Object.values(C.own(c))[0] || {}).t || 'Leo'); });
  }, !!wrong);
  const state = p => p.evaluate(() => { const x = TeachLesson.busy ? TeachLesson.T.state() : null; return x && { k: x.kind, v: x.view, w: x.waiting, i: x.step && x.step.no, up: x.step && x.step.phase, t: document.querySelectorAll('#teach .te-turns .d').length }; });   // t：对话里第几轮（每一轮都量；几轮加起来的时间不算「停住了」）
  const walk = async (p, stopAt, les) => {
    const bad = new Map(), kinds = new Set(); let pages = 0, last = '', same = 0;
    const until = Date.now() + 360000;   // 按时间收：机器越快，数次数盖住的时间越短（最长的一课在快的机器上要看九百多次）
    for (let n = 0; ; n++) {
      if (Date.now() > until) { bad.set('没走完', '六分钟没走完，停在 ' + last); break; }
      const s = await state(p); if (!s) break;
      const sig = [s.k, s.v, s.w, s.i, s.t].join('|');
      if (s.w) {
        if (sig !== last) { await p.waitForTimeout(s.k === 'end' ? 1000 : 320); const fit = await p.evaluate(FIT); if (process.env.SHOT && (fit.length || process.env.ALL)) await p.screenshot({ path: path.join(process.env.SHOT, [les, n, s.k, s.v].join('-').replace(/[^\w.-]/g, '_') + '.jpg'), type: 'jpeg', quality: 75 }); fit.forEach(b => { const k = b.replace(/[\d,. >-]+$/, ''); if (!bad.has(k)) bad.set(k, s.k + '/' + s.v + '：' + b); }); pages++; kinds.add(s.k); same = 0; }
        if (stopAt && stopAt(s)) break;
        await p.evaluate(k => { if (!TeachLesson.busy || TeachLesson.T.state().kind !== k) return; for (const t of ['right!', 'go', 'mic']) { try { if (TeachLesson.T.tap(t)) return; } catch (e) { /* 这一页没有这个 */ } } }, s.k);   // 机器慢的时候量完这一页已经翻到下一页了：别把收尾那一页点掉
      }
      last = sig; if (++same > 120) { bad.set('停住了', '停住了 ' + sig); break; }
      await p.waitForTimeout(120);
    }
    return { bad: [...bad.values()], kinds: [...kinds], pages };
  };
  // 直接打开「拼」那一页：每门课词块最多的、牌子上意思最长的几句
  const boards = async () => {
    const most = +process.env.BOARDS || 4, sizes = process.env.SIZE ? [process.env.SIZE.split('x').map(Number)] : [[402, 874], [375, 667], [360, 640], [874, 402]], pairs = process.env.PAIR ? [process.env.PAIR.split(',')] : [['zh', 'en'], ['en', 'zh'], ['es', 'en'], ['pt', 'es'], ['id', 'ja']];
    for (const [w, h] of sizes) for (const [ui, course] of pairs) {
      const t = await open(ui, w, h, null, course), p = t.p, bad = []; let n = 0;
      await p.evaluate(() => { const T = EchoTeach.S.teach; T.step = 'done'; T.who = 'adult'; T.own = Object.assign(T.own || {}, { name: 'Leo' }); document.querySelectorAll('#teach-start').forEach(e => e.remove()); }); await p.evaluate(() => EchoTeach.ready());
      const ids = await p.evaluate(most => {
        const C = EchoTeach.course, P = EchoTeach.plan, run = P.run.bind(P), L = C.linesOf('', (x, k) => ['new', 'extra'].includes(x.role) && C.uses(k).length > 1 && x.seg.length > 1), mean = k => String(EchoTeach.mean.show ? EchoTeach.mean.show(k, {}) : '').length;
        P.run = (job, m) => { const R = run(job, m), id = window.__line; let k = 0; return Object.assign({}, R, { done: () => ({}), next: () => (k++ < 9 ? { no: 1, phase: 'use', kind: 'build', ids: C.uses(id), main: C.uses(id)[0], show: id, by: 'tiles', skill: 'read', rung: 2, help: 2, needs: [], cards: C.cards(id), mix: C.get(id).seg.map((_, i) => i).reverse(), secs: 9, speak: false } : null) }); };
        const top = f => L.slice().sort((a, b) => f(b) - f(a)).slice(0, Math.ceil(most / 2)); return [...new Set([...top(k => C.get(k).seg.length * 100 + C.get(k).t.length + C.cards(k).length * 60), ...top(mean)])].map(k => [k, (C.lessons.find(l => l.lines.includes(k)) || {}).id]).filter(x => x[1]);
      }, most);
      for (const [id, les] of ids) {
        await p.evaluate(([id, les]) => { try { TeachLesson.stop(); } catch (e) { /* 头一次 */ } window.__line = id; EchoTeach.open(les); }, [id, les]);
        await p.waitForFunction(() => TeachLesson.busy && TeachLesson.T.state().waiting === 'tiles'); await p.waitForTimeout(420); n++;
        const f = await p.evaluate(FIT); if (f.length) bad.push(id + '：' + f.join('；'));
        if (process.env.SHOT && (f.length || process.env.ALL)) await p.screenshot({ path: path.join(process.env.SHOT, ['board', ui, course, w, id].join('-') + '.jpg'), type: 'jpeg', quality: 75 });
      }
      check(n >= Math.min(most, 3) && !bad.length, ui + '→' + course + ' ' + w + '×' + h + '：最长的 ' + n + ' 句拼词块，牌子上的字都看得见、按钮都点得到、头不躲在风筝后面', bad); check(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
    }
  };
  try {
    if (process.env.ONLY === 'boards') { await boards(); return; }
    for (const [ui, course, w, h, les, wrong, quiet] of CASES) {
      const t = await open(ui, w, h, null, course), p = t.p;
      await require('./who-kit.js').set(p, 'adult');   // 只写旧存档的 who 会按孩子排半节，漏掉要量的拼句。
      await p.evaluate(() => { const T = EchoTeach.S.teach; T.step = 'done'; T.own = Object.assign(T.own || {}, { name: 'Leo' }); document.querySelectorAll('#teach-start').forEach(e => e.remove()); });
      if (process.env.BREAK) await p.addStyleTag({ content: process.env.BREAK });   // 试试这条测试抓不抓得到：BREAK='.te.te-s .te-in{max-height:74vh}'
      await p.evaluate(() => EchoTeach.ready()); const lang = await p.evaluate(() => EchoTeach.course.lang);
      if (+les.split('.')[0] > 1) await p.evaluate(les => {   // 后面的岛：前面的课都当上过，对话那几页才有
        const P = EchoTeach.plan, C = EchoTeach.course;
        for (const l of C.lessons) { if (l.id === les) break; const R = P.run({ kind: 'lesson', lesson: l.id, unit: l.z, part: 'all', talk: l.talk, who: l.who, min: 8, also: [] }, {}); for (let i = 0; i < 200; i++) { const s = R.next(); if (!s) break; R.done(s, { ok: true, secs: 1 }); if (s.kind === 'end') break; } }
      }, les);
      if (!quiet) await hear(p, wrong); await p.evaluate(id => { EchoTeach.open(id); }, les); await p.waitForFunction(() => TeachLesson.busy && TeachLesson.T.state().kind);
      const r = await walk(p, s => s.k === 'end', les);
      const name = ui + '→' + lang + ' ' + w + '×' + h + '，第 ' + les + ' 节' + (wrong ? '，老说错' : '') + (quiet ? '，不能说话' : '');
      check(lang === course && r.pages > 15 && r.kinds.includes('build') && r.kinds.includes('talk') && r.kinds.includes('end'), name + '：走到头（量了 ' + r.pages + ' 页）', r);
      check(!r.bad.length, name + '：按钮都在屏幕里、点得到、字没冒出来', r.bad);
      if (!wrong && !quiet) { const bs = await p.evaluate(() => window.__beats || []); check(bs.length >= 8 && Math.min(...bs) >= 950, name + '：说对以后停够了再换页（' + bs.length + ' 次，最短 ' + Math.min(...bs) + ' 毫秒）', bs); }   // 2026-12-22 老板：「一说完马上就跳了」（那时 0.85 秒，对话里 0 秒）
      check(!t.errs.length, name + '：没有报错', t.errs);
      await t.ctx.close();
    }
    if (process.env.ONLY && process.env.ONLY !== 'start') return;
    if (process.env.ONLY !== 'start') await boards();   // ONLY=start 只跑「以前玩过的人先聊一段」这一段
    const save = { seenIntro: true, xp: 900, coins: 321, settings: { tts: 'online', mode: 'self', gfx: '2d', sfx: false, gate: false, cards: false, learner: 'open', ui: 'zh' }, player: { gender: 'girl', name: 'Coco' }, stars: { '0-1': 3 }, mon: { v: 2, box: [{ uid: 'u0', sp: 'emberpup', lv: 9, xp: 0, mv: [] }], party: ['u0'], badges: { 0: 1 }, seen: {}, bag: {} } };
    const t = await open('zh', 874, 402, save), p = t.p;
    await p.locator('[data-who=adult]').click(); await p.locator('#who-sure [data-w=yes]').click(); await require('./who-kit.js').look(p);   // 老存档没答过「谁来学」：先问一次；成年人紧接着选样子
    await p.waitForSelector('#teach-start .te-go'); await p.evaluate(() => EchoTeach.ready()); await hear(p); await p.locator('#teach-start .te-go').click();
    await p.waitForFunction(() => TeachLesson.busy && TeachLesson.T.state().kind); const s = await state(p);
    check(s.k === 'talk', '以前玩过的人点「先聊一段试试」：真的聊起来，不直接跳到收尾', s);
    const r = await walk(p, x => x.k === 'end'); check(!r.bad.length, '试聊：按钮都点得到', r.bad);
    // 试聊没有收尾页（steps.js：试聊直接回来），聊完就回到「从哪儿开始」：看那一页写的，和记下来的起点
    await p.waitForSelector('#teach-start .te-go'); await p.waitForFunction(() => /再聊下一座岛/.test(document.querySelector('#teach-start').innerText), null, { timeout: 15000 }).catch(() => {});
    const txt = await p.evaluate(() => document.querySelector('#teach-start').innerText.replace(/\s+/g, ' ')), at = await p.evaluate(() => { const n = EchoTeach.plan.next(); return { id: n.lesson && (n.lesson.id || n.lesson), kind: n.kind, first: EchoTeach.course.lessons[0].id, want: EchoTeach.course.units[1].lessons[0].id }; });
    check(/再聊下一座岛/.test(txt) && at.id === at.want && at.id !== at.first, '聊下来了：接着给下一座岛的，不让他从第 1 节开始', { at, txt });
    check(!t.errs.length, '没有报错', t.errs);
    await t.ctx.close();
  } finally { await br.close(); srv.close(); process.exitCode = fails ? 1 : 0; }
  console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('✗ 测试自己出错了：' + (e && e.stack || e)); process.exit(1); });
