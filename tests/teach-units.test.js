// 回声岛 · 教学配音一座岛一个文件：node tests/teach-units.test.js（Playwright，自己起本机小网站，约 2 分钟）
// 用假的小录音（一小段真的 .ogg）打第 2、3、4 座岛的包，看：老模式什么都不做；课程包模式按顺序下、存、重开还在、crc 坏了不收、
// 放的真是下来的那段、岛民声音带岛号（lucy6）先找这座岛的、清掉；voice-pack.js 打包 ↔ 核对
// 以及（2026-12-22 复查出来的）：没同意 AI 条款的人先问一次能不能下，点了才有请求；这座岛好了就开课、不等下一座；一座坏了不挡别的；
// 卡住的停手、再来；下到一半删掉；这一版没有的岛不下；存满了不留半份、换版本不丢旧的；等着的时候连点两下、离开；库打不开不拖住安装包里的录音；
// 「📦 课程和语音包」那一页算上它们、删得掉；连点两下「先不用」只认第一下；库的连接断了会重连，不会每次上课都重下
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { chromium } = require('playwright');
const WHO = require('./who-kit.js');
const ROOT = path.resolve(__dirname, '..'), VP = require('../tools/teach/voice-pack.js'), { key } = require('../tools/voice/key.js');
let fails = 0; const ok = (c, w, x) => { console.log((c ? '✓ ' : '✗ ') + w + (c || x === undefined ? '' : '  ' + JSON.stringify(x).slice(0, 300))); if (!c) fails++; };
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-units-')), src = path.join(T, 'src'), out = path.join(T, 'packs');
const ogg = path.join(ROOT, 'assets/teach/voice/en/f', fs.readdirSync(path.join(ROOT, 'assets/teach/voice/en/f')).find(x => x.endsWith('.ogg')));
const W2 = 'This is my sister Kiki.', W3 = 'Where is the blue school gate?', HI = 'Good day, little one!';
function unit(z, list) {
  const d = path.join(src, 'en', 'u0' + z), dur = {}, time = {};
  for (const [v, t] of list) { const k = key(t); fs.mkdirSync(path.join(d, v), { recursive: true }); fs.copyFileSync(ogg, path.join(d, v, k + '.ogg')); (dur[v] = dur[v] || {})[k] = 80; (time[v] = time[v] || {})[k] = [0, 20, 40, 60, 80]; }
  fs.writeFileSync(path.join(d, 'index.json'), JSON.stringify(dur)); fs.writeFileSync(path.join(d, 'time.json'), JSON.stringify(time));
}
unit(2, [['f', W2], ['m', W2], ['lucy2', HI]]); unit(3, [['f', W3], ['m', W3]]); unit(4, [['f', 'It is a sunny day on the hill.']]);
VP.pack({ langs: ['en'], src, out }); ok(!VP.check(out).bad.length && VP.check(out).n === 3, '打包以后对得上');
// 第 2 座岛的新版本（少一段）：newer 开着时服务器给这一份
fs.rmSync(path.join(src, 'en', 'u02'), { recursive: true }); unit(2, [['f', W2], ['lucy2', HI]]); const out2 = path.join(T, 'packs2'); VP.pack({ langs: ['en'], src, out: out2 });
fs.writeFileSync(path.join(out, 'catalog.json'), JSON.stringify({ fmt: 1, packs: {} }));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ogg': 'audio/ogg', '.webp': 'image/webp', '.png': 'image/png' };
let hits = [], spoil = false, gone = null, hold = null, held = [], newer = false;   // gone / hold：哪几个文件 404 / 只给一点就卡住（正则）
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]), f = u.startsWith('/packs/') ? path.join(newer && u.startsWith('/packs/teach') ? out2 : out, u.slice(7)) : path.join(ROOT, u === '/' ? 'index.html' : u); if (u.startsWith('/packs/teach')) hits.push(u);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  if (gone && gone.test(u)) { r.writeHead(404); r.end(); return; }
  const b = fs.readFileSync(f);
  if (hold && hold.test(u)) { r.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': b.length }); r.write(b.subarray(0, 20)); held.push(() => r.end(b.subarray(20))); return; }
  if (spoil && u.endsWith('.bin')) b[b.length - 9] ^= 255; r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(b);
});
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port, br = await chromium.launch();
  try {
    const clips = p => p.evaluate(() => new Promise(r => { const q = indexedDB.open('echo-teach', 1); q.onsuccess = () => { const c = q.result.transaction('clip').objectStore('clip').count(); c.onsuccess = () => { q.result.close(); r(c.result); }; }; }));
    const bins = () => hits.filter(u => u.endsWith('.bin')).map(u => u.match(/u0\d/)[0]).join();
    // 每一条一个新的浏览器环境（空的库、新的存档）；TOP：这一版课程里有到第几座岛
    async function fresh(top, dl, init) {
      const cx = await br.newContext({ locale: 'zh-CN' }), p = await cx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); if (init) await p.addInitScript(init);
      hits = []; gone = hold = null; held = [];
      await p.goto(base + '/?teach=1&packs=/packs'); await p.waitForFunction(() => window.TeachUnits && window.EchoTeach && EchoTeach.E && EchoTeach.ready, null, { timeout: 12000 });
      await WHO.set(p, 'adult');
      await p.evaluate(async ([top, dl]) => {
        await EchoTeach.ready(); const T = EchoTeach.S.teach; T.step = 'done'; if (dl !== undefined) T.dl = dl; if (window.TeachStart) TeachStart.close();
        const U = EchoTeach.course.units; for (let i = U.length - 1; i >= 0; i--) if (U[i].z > top) U.splice(i, 1);   // 课程只到第 top 座岛（现在的课已经有第 2、3 座了，多的拿掉）
        for (let z = 2; z <= top; z++) if (!EchoTeach.course.units.some(u => u.z === z)) EchoTeach.course.units.push({ z, lessons: [], cast: {} });
        window.__open = []; TeachLesson.open = j => { __open.push([j.unit, Math.round(performance.now() - window.__t0), TeachUnits.have('en', j.unit)]); return {}; };
        window.__go = z => { window.__t0 = performance.now(); return EchoTeach.open({ kind: 'lesson', lesson: '0.2', unit: z, part: 'all', also: [] }); };
        EchoTeach.home(true);
      }, [top, dl]);
      await p.waitForSelector('[data-home=adv]'); return p;
    }
    async function more() {
      const card = '.te-dl .te-dune', shut = async p => { ok(!p.errs.length, '　没有报错', p.errs); await p.context().close(); };
      // 1. 先问一次：没点以前一个请求都没有；「先不用」以后课照上、首页留一行；那一行点了才下
      let p = await fresh(3); await p.evaluate(() => { window.__r = __go(2); }); await p.waitForSelector(card);
      const tx = await p.locator(card).innerText(); ok(/5 MB/.test(tx) && /回声岛自己的服务器/.test(tx) && /不会发出去/.test(tx) && /前面几座还没下载的也会补上/.test(tx), '第一次打开第 2 座岛：问要不要下（多大、从哪儿来、不发出去什么、前面缺的也会补）', tx);
      ok(!hits.length && !(await p.evaluate(() => __open.length)), '没点以前：一个请求都没有，课也还没开');
      ok(await p.evaluate(() => EchoTeach.back()) && (await p.evaluate(() => window.__r)) === false && (await p.evaluate(() => EchoTeach.S.teach.dl)) === undefined, '按返回：不开这一节，也不算答过');
      await p.waitForTimeout(400); await p.evaluate(() => { window.__r = __go(2); }); await p.waitForSelector(card); await p.waitForTimeout(400); await p.locator(card + ' .te-plain').click(); await p.evaluate(() => window.__r);
      ok(await p.evaluate(() => __open.length === 1 && EchoTeach.S.teach.dl === 0 && EchoTeach.held()) && !hits.length, '「先不用」：照样开课，还是一个请求都没有', hits);
      await p.evaluate(() => { __open.length = 0; return __go(2); }); ok(!(await p.locator(card).count()) && (await p.evaluate(() => __open.length)) === 1 && !hits.length, '只问一次');
      await p.evaluate(() => { const T = EchoTeach.plan.today; EchoTeach.plan.today = q => Object.assign({}, T(q), { unit: 2 }); EchoTeach.home(true); });
      await p.waitForSelector('[data-home=voice]', { timeout: 4000 }); ok(/每座约 5 MB/.test(await p.locator('[data-home=voice]').innerText()), '首页那一行写的是每座多大（前面缺的也会一起下）'); await p.locator('[data-home=voice]').click(); await p.waitForFunction(() => TeachUnits.have('en', 2) && !document.querySelector('[data-home=voice]'), null, { timeout: 6000 });
      ok(bins().startsWith('u02') && (await p.evaluate(() => EchoTeach.S.teach.dl)) === 1, '首页那一行「下载岛上的声音」：点了就下，下好就收掉', hits); await shut(p);
      // 2. 这座岛好了就开课，不等下一座；正在上的先下
      p = await fresh(4); hold = /u0[24]/; await p.evaluate(() => { window.__r = __go(3); }); await p.waitForSelector(card); await p.waitForTimeout(400); await p.locator(card + ' .te-go').click(); await p.evaluate(() => window.__r);
      const o3 = await p.evaluate(() => __open[0]); ok(o3 && o3[2] && bins().startsWith('u03,u04') && !(await p.evaluate(() => TeachUnits.have('en', 4))), '点了「下载」：先下正在上的第 3 座，下好就开课，第 4 座还卡着', { o3, b: bins() });
      ok(await p.evaluate(async t => { const E = EchoTeach.E; let r = ''; E.sayFile = u => { r = u; return Promise.resolve(); }; await EchoTeach.say({ t }); return r.startsWith('blob:'); }, W3), '开课时第一句已经是下来的录音'); await shut(p);
      // 3. 一座坏了不挡别的
      p = await fresh(4, 1); gone = /u02/; await p.evaluate(() => TeachUnits.want('en', 4)); ok(await p.evaluate(() => [2, 3, 4].map(z => TeachUnits.have('en', z)).join()) === 'false,true,true', '第 2 座是 404：第 3、4 座照样下好', bins()); await shut(p);
      // 4. 卡住的停手；服务器好了再来一次就下好
      p = await fresh(3, 1); await p.evaluate(() => { TeachUnits._.stall = 700; }); hold = /u02/; ok((await p.evaluate(() => TeachUnits.ready('en', 2, 3000))) === false && bins() === 'u02', '卡住的下载：停手，不一直等', bins());
      hold = null; ok(await p.evaluate(() => TeachUnits.ready('en', 2, 3000)), '服务器好了：再来一次就下好');
      const off = await p.evaluate(async () => { await TeachUnits.clear('en'); Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); const t = performance.now(), r = await TeachUnits.ready('en', 2, 8000); return [r, performance.now() - t]; }); ok(off[0] === false && off[1] < 500, '没网：马上说没有，不等 8 秒', off); await shut(p);
      // 5. 下到一半删掉：停下，不会自己又回来
      p = await fresh(3, 1); hold = /u02/; await p.evaluate(() => { window.__w = TeachUnits.want('en', 2); }); await p.waitForFunction(() => TeachUnits.ok('en')); for (let i = 0; i < 40 && !held.length; i++) await p.waitForTimeout(50);
      const t0 = Date.now(); await p.evaluate(() => EchoPacks.remove('en')); const ms = Date.now() - t0; hold = null; held.forEach(f => f()); await p.waitForTimeout(500);
      ok(ms < 3000 && !(await p.evaluate(() => TeachUnits.have('en', 2))) && (await clips(p)) === 0, '下到一半删掉：马上删完，之后也没有又回来', { ms }); await shut(p);
      // 6. 这一版没有的岛不下
      p = await fresh(1, 1); await p.evaluate(() => __go(1)); await p.waitForTimeout(500); ok((await p.evaluate(() => __open.length)) === 1 && !hits.length, '课程只到第 1 座岛：不去下第 2 座', hits); await shut(p);
      // 7. 等着的时候：盖着一页，连点两下只开一次；离开了就不拉回来；可以不等
      p = await fresh(2, 1); hold = /u02/; await p.evaluate(() => { const a = __go(2); window.__same = __go(2) === a; window.__r = a; }); await p.waitForSelector(card); await p.waitForTimeout(3500);
      ok(await p.evaluate(() => __same) && (await p.locator(card).count()) === 1 && !(await p.evaluate(() => __open.length)), '等录音：那一页一直在；又点一次给的是同一个');
      await p.evaluate(() => EchoTeach.E.show('play')); ok((await p.evaluate(() => window.__r)) === false && (await p.evaluate(() => !__open.length && EchoTeach.E.RT.scr)) === 'play', '等的时候离开了：不开课，不拉回来'); await p.waitForTimeout(300); ok(!(await p.locator(card).count()), '那一页也收掉了');
      await p.evaluate(() => { EchoTeach.home(true); window.__r = __go(2); }); await p.waitForSelector(card); await p.waitForTimeout(400); await p.locator(card + ' .te-go').click(); await p.evaluate(() => window.__r); ok((await p.evaluate(() => __open.length)) === 1, '「先开始上课」：不等了，照样开'); await shut(p);
      // 8. 换新版本时存满了：旧的一段不少；存得下的时候换上新的，多出来的删掉。第一次就存满：不留半份、这次打开不再下
      p = await fresh(2, 1); await p.evaluate(() => TeachUnits.want('en', 2)); const c1 = await clips(p);
      const full = () => p.evaluate(() => { const o = IDBObjectStore.prototype.put; let n = 0; IDBObjectStore.prototype.put = function (v, k) { if (this.name === 'clip' && ++n > 1) throw new DOMException('full', 'QuotaExceededError'); return o.call(this, v, k); }; });
      const again = async () => { await p.reload(); await p.waitForFunction(() => window.TeachUnits && window.EchoTeach && EchoTeach.E && EchoTeach.ready, null, { timeout: 12000 }); await p.evaluate(() => { EchoTeach.S.teach.dl = 1; }); hits = []; };
      const crc = () => p.evaluate(() => TeachUnits.load('en').then(a => a.map(u => u.crc).join()));
      const v1 = await crc(); newer = true; await again(); await full(); await p.evaluate(() => TeachUnits.want('en', 2));
      ok(bins() === 'u02' && (await crc()) === v1 && (await clips(p)) === c1 && (await p.evaluate(k => TeachUnits.url('en', 2, 'm', k), key(W2))), '换新版本时存满了：旧的照样能用', bins());
      await again(); await p.evaluate(() => TeachUnits.want('en', 2)); ok((await crc()) !== v1 && (await clips(p)) === c1 - 1, '存得下：换上新的，新版本里没有的那段删掉', [c1, await clips(p)]);
      await p.evaluate(() => TeachUnits.clear('en')); hits = []; await full(); await p.evaluate(async () => { await TeachUnits.want('en', 2); await TeachUnits.want('en', 2); }); newer = false;
      ok(bins() === 'u02' && (await clips(p)) === 0, '第一次就存满：只下一次，不留半份', { b: bins(), n: await clips(p) }); await shut(p);
      // 9. 库一直不回话：安装包里的录音不等它
      p = await fresh(2, 1, () => { const o = indexedDB.open.bind(indexedDB); IDBFactory.prototype.open = function (n, v) { return n === 'echo-teach' ? {} : o(n, v); }; });
      const pk = await p.evaluate(async () => { const E = EchoTeach.E, k = 'Hi!'; let at = 0; const t = performance.now(); E.sayFile = E.say = () => { at = performance.now() - t; return Promise.resolve(); }; await EchoTeach.say({ t: k }); return at; }); ok(pk < 1500, '库打不开：安装包里的第一句不等它', pk);
      ok((await p.evaluate(() => { const r = __go(2); setTimeout(() => EchoTeach.E.show('play'), 500); return r; })) === false && (await p.evaluate(() => !__open.length && EchoTeach.E.RT.scr)) === 'play', '库还没回话的时候离开了：不拉回来');
      const w = await p.evaluate(async () => { EchoTeach.home(true); await __go(2); return __open[0] && __open[0][1]; }); ok(w > 0 && w < 9500, '库打不开：第 2 座岛的课最多等 8 秒就开', w); await shut(p);
      // 10. 「📦 课程和语音包」：算上岛上的录音，删得掉
      p = await fresh(2, 1); await p.evaluate(() => TeachUnits.want('en', 2)); await p.evaluate(() => EchoPacks.sheet(false)); await p.waitForSelector('#pk-sheet [data-act=pkDel]');
      const st = await p.locator('#pk-sheet').innerText(); ok(/只有岛上的声音/.test(st) && !/一共占了 0 MB/.test(st), '那一页写着岛上的声音占多少', st);
      await p.locator('#pk-sheet [data-act=pkDel]').click(); ok(/以后继续上这门课，会自动重新下载/.test(await p.locator('#modal').innerText()), '删除以前说清楚以后会再下'); await p.locator('[data-act=pkDelGo]').click(); await p.waitForFunction(() => !TeachUnits.have('en', 2)); await p.waitForSelector('#pk-sheet'); ok(!(await p.locator('#pk-sheet [data-act=pkDel]').count()) && (await clips(p)) === 0, '删掉了'); await shut(p);
      // 11. 手快连点两下「先不用」：那一页正在往下滑，第二下会落在上面的「下载」上。只认第一下
      for (const gap of [60, 110, 150]) {
        p = await fresh(3); await p.setViewportSize({ width: 320, height: 568 }); await p.evaluate(() => { window.__r = __go(2); }); await p.waitForSelector(card); await p.waitForTimeout(500);
        const q = await p.locator(card + ' .te-plain').boundingBox(), x = q.x + q.width / 2, y = q.y + (gap > 120 ? q.height / 2 : 6);
        await p.mouse.click(x, y); await p.waitForTimeout(gap); await p.mouse.click(x, y); await p.evaluate(() => window.__r); await p.waitForTimeout(300);
        ok((await p.evaluate(() => EchoTeach.S.teach.dl)) === 0 && !hits.length, '连点两下「先不用」（隔 ' + gap + ' 毫秒）：算先不用，一个请求都没有', { dl: await p.evaluate(() => EchoTeach.S.teach.dl), hits }); await shut(p);
      }
      // 最小的手机、七种语言：「先不用」整个露在外面，不用往下滚
      p = await fresh(3); await p.setViewportSize({ width: 320, height: 568 }); const hid = [];
      for (const ui of ['zh', 'en', 'es', 'pt', 'ja', 'zh-Hant', 'id']) {
        await p.evaluate(async ui => { EchoTeach.S.settings.ui = ui; await EchoI18n.ready; EchoTeach.home(true); window.__r = __go(2); }, ui); await p.waitForSelector(card); await p.waitForTimeout(400);
        const m = await p.evaluate(c => { const d = document.querySelector(c), i = d.querySelector('.te-in'), b = d.querySelector('.te-plain').getBoundingClientRect(); return [EchoTeach.ui, d.innerText.includes(EchoTeach.t('voice.ask')), Math.round(b.bottom), i.scrollHeight - i.clientHeight]; }, card);
        if (m[0] !== ui || !m[1] || m[2] > 568 || m[3] > 1) hid.push(m); await p.evaluate(() => { EchoTeach.back(); return window.__r; }); await p.waitForTimeout(300);
      }
      ok(!hid.length, '320×568、七种语言：「先不用」都整个看得见', hid); await shut(p);
      // 12. 库的连接断了（iPhone 退到后台会这样）：重连一次，只下一遍，存得下，下过的照样放得出来。通知了的、没通知的都算
      for (const told of [true, false]) {
        p = await fresh(3, 1, () => { const o = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, v) { const r = v ? o.call(this, n, v) : o.call(this, n); if (n === 'echo-teach') r.addEventListener('success', () => { window.__db = r.result; }); return r; }; });
        await p.evaluate(() => TeachUnits.load('en')); const cut = () => p.evaluate(t => { __db.close(); if (t) __db.dispatchEvent(new Event('close')); }, told), w = told ? '（有通知）' : '（没有通知）';
        await cut(); await p.evaluate(async () => { for (let i = 0; i < 3; i++) await TeachUnits.want('en', 2); });
        ok(bins() === 'u02' && (await p.evaluate(() => TeachUnits.have('en', 2))), '连接断了' + w + '：叫三次也只下一遍，存好了', bins());
        await cut(); ok(await p.evaluate(k => TeachUnits.url('en', 2, 'f', k), key(W2)), '连接又断了' + w + '：下过的照样放得出来');
        await cut(); await p.evaluate(() => TeachUnits.clear('en')); ok(!(await p.evaluate(() => TeachUnits.have('en', 2))) && (await clips(p)) === 0, '连接断了' + w + '：照样删得掉'); await shut(p);
      }
      // 13. 断了以后再也连不上：不白下
      p = await fresh(2, 1, () => { const o = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n, v) { if (n === 'echo-teach' && window.__db) throw new DOMException('no', 'UnknownError'); const r = o.call(this, n, v); if (n === 'echo-teach') r.addEventListener('success', () => { window.__db = r.result; }); return r; }; });
      await p.evaluate(async () => { await TeachUnits.load('en'); __db.close(); await TeachUnits.want('en', 2); await TeachUnits.want('en', 2); }); ok(!bins(), '断了又连不上：没地方存，不下', bins()); await shut(p);
    }
    const old = await (await br.newContext()).newPage(); await old.goto(base + '/?teach=1'); await old.waitForFunction(() => window.TeachUnits && window.EchoTeach && EchoTeach.E && EchoTeach.ready, null, { timeout: 12000 });
    ok(await old.evaluate(async () => !TeachUnits.on && (await TeachUnits.ready('en', 2, 50)) === false) && !hits.length, '老模式：什么都不下');
    const cx = await br.newContext(), pg = await cx.newPage(), errs = []; pg.on('pageerror', e => errs.push(e.message));
    const go = async () => { await pg.goto(base + '/?teach=1&packs=/packs'); await pg.waitForFunction(() => window.TeachUnits && window.EchoTeach && EchoTeach.E && EchoTeach.ready, null, { timeout: 12000 }); await pg.evaluate(() => EchoTeach.ready()); };
    await go();
    ok(await pg.evaluate(() => TeachUnits.on), '课程包模式：开着');
    await pg.evaluate(() => TeachUnits.want('en', 3)); ok(!hits.length, '还没同意、也没点过下载：什么都不下', hits);
    const yes = () => pg.evaluate(() => { EchoTeach.S.teach.dl = 1; }); await yes();
    spoil = true; const p1 = pg.evaluate(async () => TeachUnits.ready('en', 2, 700)); ok((await p1) === false, '下坏了：不收'); spoil = false;
    ok(await pg.evaluate(async () => TeachUnits.ready('en', 2, 6000)), '重下一次：好了');
    await pg.evaluate(() => TeachUnits.want('en', 3)); ok(await pg.evaluate(() => TeachUnits.have('en', 3)), '下一座也下好了');
    const n = hits.length; await go(); await yes();
    ok(await pg.evaluate(async () => (await TeachUnits.load('en')).length === 2 && TeachUnits.have('en', 2)), '重开还在'); await pg.evaluate(() => TeachUnits.want('en', 3)); ok(hits.slice(n).every(u => u.endsWith('index.json')), '下过的不再下', hits.slice(n));
    const said = t => pg.evaluate(async ([t, who]) => { const E = EchoTeach.E, o = E.sayFile, s = E.say; let r = ''; E.sayFile = u => { r = u; return Promise.resolve(); }; E.say = () => { r = 'say'; return Promise.resolve(); }; await EchoTeach.say({ t, who }, {}); E.sayFile = o; E.say = s; return r; }, t);
    ok(/^blob:/.test(await said([W2])), '第 2 座岛的句子放的是下来的那段', await said([W2]));
    ok(/^blob:/.test(await said([HI, 'lucy'])), '岛民的话：带岛号的声音找得到', await said([HI, 'lucy']));
    ok(await said(['Nobody recorded this sentence.']) === 'say', '没有录音的照原来的路');
    ok(JSON.stringify(await pg.evaluate(t => EchoTeach.time({ t }, {}), W2)) === '[0,200,400,600,800]', '往上染颜色的时间点也在');
    await pg.evaluate(() => TeachUnits.clear('en')); ok(await pg.evaluate(() => !TeachUnits.have('en', 2)), '清掉了');
    await more(); ok(!errs.length, '没有报错', errs);
  } finally { await br.close(); srv.close(); fs.rmSync(T, { recursive: true, force: true }); }
  console.log(fails ? '✗ ' + fails + ' 条没过' : '全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
