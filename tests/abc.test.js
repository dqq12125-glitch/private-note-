// 🔤 字母小课：从字母（假名、拼音）学起，再一步步走到单词（tools/course/STARTER.md「字母小课」，2026-12-07）
//   node tests/abc.test.js [--only=en,es,ja,zh]      Playwright Chromium，约 2–3 分钟；自己起本机小网站
// 老板：「初学者应该从最基础的学，从字母开始。然后再一步步走向单词」。
//   en（英语课，老模式）：
//     1 没开「一步一步学」的存档：没有那一排、点第 1 关照旧直接开考
//     2 开着：闯关练习最上面「🔤 字母小课 A–E F–J K–O P–T U–Z」（只能点下一节）；26 个字母、例词都是课程里现成的词
//     3 什么都还没学就点第 1 关：先问「先从字母学起？」——「再想想」关掉；「字母我认识了」记下、接着去问单词小课、以后不再问
//     4 第 1 节：教一个（大字 A a、例词、手机自带的声音念字母的名字）→ 听音认 → 认大小写（先不念，选对了才念）→ 例词里找它
//       （词里也有的字母不当错误选项）→ 跟着念例词 → 小测；没有红心、选错了不记错题过两题再问；不进复习本
//     5 结算页：认识了 5 个字母、小牌子点了会念、进度、经验金币；「下一节」的开头先热身（上一节的听两个）
//     6 「我想直接学单词」去第 1 岛的单词小课，不再问字母
//     7 全学完：主按钮「开始学单词」，那一排收成一行、点一下展开
//     8 新手路线第 ① 步是它（带进度）；路线关着时首页有卡片，点「字母我认识了」就不出了
//     9 英语界面没有中文；横屏各种题按钮都在屏幕里
//   es / ja / zh（课程包，用正式的 tools/course/<语言>/primer.json）：
//     每节有哪些（西语 27 个字母 7 节；日语平假名 10 节 + 浊音 5 节，わ を ん 并成一节；中文声调 2 节、声母 6 节（z c s y w 并成一节）、韵母）、
//     日语的例词只用学过的假名、每个例词都查得到条目（打分、读音靠它）；走一遍第 1 节：教学卡的读音那一行、
//     念的是这门语言的手机声音、日语有「假名 ⇄ 罗马字」、中文没有配对、例词带读音、结算
// 截图 tests/screenshots/abc-*.png（2 倍像素，要看：大字有没有挤出去、选项里的字、例词的读音有没有压字、横屏）
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const CB = require(path.join(ROOT, 'tools', 'course', 'build.js'));
const PK = require(path.join(ROOT, 'packs.js'))._;
const { key } = require(path.join(ROOT, 'tools', 'voice', 'key.js'));
const SHOTS = path.join(__dirname, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const check = (ok, what, more) => { console.log((ok ? '✓ ' : '✗ ') + what + (!ok && more !== undefined ? '\n    ' + (typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 1200) : '')); if (!ok) fails++; return ok; };
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = s => !ONLY.length || ONLY.includes(s);
const CJK = /[぀-ヿ㐀-鿿]/;
const HAN1 = /^[㐀-鿿]$/, PY = /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+$/;   // 一个汉字；一个音节的拼音
const PORT = { width: 390, height: 844 }, LAND = { width: 844, height: 390 };

// ---------- 课程包小样（别的课）：课程内容和发音入门都是真的源文件，配音是借来的一段假字节 ----------
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-abc-'));
const VER = '20261207.1';
const OGG = fs.readFileSync(path.join(ROOT, 'assets', 'voice', 'f', fs.readdirSync(path.join(ROOT, 'assets', 'voice', 'f')).find(f => f.endsWith('.ogg'))));
const NAMES = { en: { zh: '英语', en: 'English', self: 'English' }, es: { zh: '西班牙语', en: 'Spanish', self: 'Español' }, ja: { zh: '日语', en: 'Japanese', self: '日本語' }, zh: { zh: '中文', en: 'Chinese', self: '中文' } };
const UI = { ja: 'zh', es: 'zh', zh: 'en' };
function pack(lang, texts, course, root) {
  const dir = path.join(TMP, root || 'packs', lang, VER); fs.mkdirSync(dir, { recursive: true });
  const files = [];
  if (course) { const b = Buffer.from(JSON.stringify(course)); fs.writeFileSync(path.join(dir, 'course.json'), b); files.push({ name: 'course.json', kind: 'course', bytes: b.length, crc: PK.crcHex(new Uint8Array(b)) }); }
  const seen = new Set(), items = [];
  texts.forEach(t => { const k = key(t); if (!seen.has(k)) { seen.add(k); items.push({ g: 'f', k, data: new Uint8Array(OGG) }); } });
  const v = PK.packBundle(items);
  fs.writeFileSync(path.join(dir, 'voice-000.bin'), v);
  files.push({ name: 'voice-000.bin', kind: 'voice', core: true, bytes: v.length, crc: PK.crcHex(v), n: items.length });
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ fmt: 1, lang, ver: VER, voice: { fmt: 'ogg-opus', f: 'x', m: 'y', n: { f: items.length, m: 0 } }, files }));
  return files.reduce((s, f) => s + f.bytes, 0);
}
const C = {}, CAT = { fmt: 1, packs: {} }, CAT_OLD = { fmt: 1, packs: {} };
{ const b = pack('en', ['Hello!']); CAT.packs.en = { ver: VER, name: NAMES.en, bytes: b, core: b, course: false }; }
{ const b = pack('en', ['Hello!'], null, 'packs-old'); CAT_OLD.packs.en = { ver: VER, name: NAMES.en, bytes: b, core: b, course: false }; }
for (const l of ['es', 'ja', 'zh']) {
  if (!want(l)) continue;
  const rf = path.join(ROOT, 'tools', 'course', l, 'primer.json');
  try {
    const c = CB.build(l, { check: true, lines: false, primer: rf }).course;
    C[l] = c;
    const ex = c.PRIMER.sections.flatMap(s => s.items.filter(Boolean).flatMap(it => (it.ex || []).map(x => x.t)));
    const b = pack(l, c.WORLDS[0].words.map(x => x[0]).concat(ex), c);
    CAT.packs[l] = { ver: VER, name: NAMES[l], bytes: b, core: b, course: true };
    if (l === 'zh') {
      // 老的课程包（/packs-old）：发音入门里没有「认汉字」那一段——新的 App 配着它要和以前一模一样
      const old = Object.assign({}, c, { PRIMER: Object.assign({}, c.PRIMER, { sections: c.PRIMER.sections.filter(s => s.id !== 'hanzi') }) });
      const exo = old.PRIMER.sections.flatMap(s => s.items.filter(Boolean).flatMap(it => (it.ex || []).map(x => x.t)));
      const bo = pack(l, old.WORLDS[0].words.map(x => x[0]).concat(exo), old, 'packs-old');
      CAT_OLD.packs.zh = { ver: VER, name: NAMES.zh, bytes: bo, core: bo, course: true };
    }
  } catch (e) { check(false, l + '：课程 + 正式的 primer.json 没过 build / check.js', String(e.message).split('\n').slice(0, 6).join(' / ')); }
}

// ---------- 本机小网站 ----------
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', json: 'application/json', ogg: 'audio/ogg', glb: 'model/gltf-binary', webp: 'image/webp', woff2: 'font/woff2', png: 'image/png', jpg: 'image/jpeg', bin: 'application/octet-stream', svg: 'image/svg+xml', txt: 'text/plain' };
const web = http.createServer((req, res) => {
  res.on('error', () => {});
  const u = decodeURIComponent(req.url.split('?')[0]);
  const send = (code, body, type) => { res.writeHead(code, { 'Content-Type': type || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(body); };
  const m = /^\/(packs|packs-old)\/(.*)$/.exec(u);
  if (m) {
    if (m[2] === 'catalog.json') return send(200, JSON.stringify(m[1] === 'packs' ? CAT : CAT_OLD), MIME.json);
    const file = path.join(TMP, m[1], m[2]);
    if (!file.startsWith(TMP) || !fs.existsSync(file)) return send(404, '');
    return send(200, fs.readFileSync(file), MIME[path.extname(file).slice(1)]);
  }
  const file = path.join(ROOT, u === '/' ? '/index.html' : u);
  if (!file.startsWith(ROOT)) return send(403, '');
  fs.readFile(file, (e, b) => (e ? send(404, '') : send(200, b, MIME[path.extname(file).slice(1)])));
});
// 测试存档：有进度（不进能力检测）、看过说明、口语自评、不放音乐、自己学、单词卡关着；发音「自动」（单个字母用假的手机声音念）；starter 另给
const SAVE = o => Object.assign({
  seenIntro: true, coins: 500, micCheck: 'x', xp: 120, homeTab: 'quiz',
  player: { gender: 'girl', name: 'Coco' },
  mon: { v: 2, box: [{ uid: 'u0', sp: 'tidalfin', lv: 10, xp: 0 }], team: ['u0'], dex: {}, balls: 10, potions: 10, bag: {}, badges: {} },
  world: { v: 3, started: true, map: 't0', x: -1, y: -1, dir: 'up', visited: { 0: 1 }, flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1 }, daily: {} },
  book: { at: 0, mix: 0.6, view: 'isle', vb: '' }, stars: {}, rev: { v: 1, items: {} },
}, o || {}, { settings: Object.assign({ tts: 'auto', mode: 'self', gfx: '2d', sfx: false, gate: false, music: 'off', learner: 'open', ui: 'zh', cards: false }, (o && o.settings) || {}) });

(async () => {
  await new Promise(r => web.listen(0, '127.0.0.1', r));
  const BASE = 'http://echo.localhost:' + web.address().port;
  const browser = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  const errs = [];
  const W = (p, ms) => p.waitForTimeout(ms);
  const E = (p, f, a) => p.evaluate(f, a);
  const homeUp = p => p.waitForFunction(() => window.EchoGame && EchoGame.S && !document.getElementById('home').hidden, null, { timeout: 25000 });
  const shot = (p, name) => p.screenshot({ path: path.join(SHOTS, 'abc-' + name + '.png') });
  const act = (p, a, extra) => E(p, ([a, extra]) => { const b = document.createElement('button'); b.dataset.act = a; Object.assign(b.dataset, extra || {}); document.body.appendChild(b); b.click(); b.remove(); }, [a, extra || null]);
  const modalText = p => E(p, () => (document.getElementById('modal').hidden ? '' : document.getElementById('sheet').innerText));
  const inView = (p, sel) => E(p, sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1 && r.width > 0; }, sel);
  async function openGame(save, view, query) {
    const ctx = await browser.newContext({ viewport: view || PORT, deviceScaleFactor: 2 });
    await ctx.route('**/*', r => { const h = new URL(r.request().url()).hostname; return /(^|\.)localhost$|^127\.0\.0\.1$/.test(h) ? r.continue() : r.abort(); });
    await ctx.addInitScript(s => { if (!localStorage.getItem('echo-island-v1')) localStorage.setItem('echo-island-v1', s); }, JSON.stringify(save));
    // 假的手机自带声音：记下念了什么（text / lang / rate）
    await ctx.addInitScript(() => {
      window.__speak = [];
      window.__voices = [{ name: 'Kyoko', lang: 'ja-JP' }, { name: 'Ting-Ting', lang: 'zh-CN' }, { name: 'Monica', lang: 'es-ES' }, { name: 'Paulina', lang: 'es-MX' }, { name: 'Daniel', lang: 'en-GB' }, { name: 'Samantha', lang: 'en-US' }];
      const fake = { speak(u) { window.__speak.push({ text: u.text, lang: u.lang, rate: u.rate, voice: u.voice && u.voice.name }); setTimeout(() => { if (u.onend) u.onend(); }, 20); }, cancel() {}, getVoices: () => window.__voices.slice(), addEventListener() {}, removeEventListener() {}, speaking: false, pending: false };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => fake });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message, (e.stack || '').split('\n')[1]); });
    await p.goto(BASE + '/index.html' + (query || ''));
    await homeUp(p);
    return { ctx, p };
  }
  // 换到 L 这门课：装课程包、写这门课的存档、重新打开
  async function toCourse(p, L, o) {
    await E(p, l => EchoPacks.install(l), L);
    await E(p, ([l, o]) => {
      const s = JSON.parse(localStorage.getItem('echo-island-v1'));
      Object.assign(s, { course: l, rev: { v: 1, items: {} }, stars: {}, talk: undefined, quests: undefined, log: undefined, place: { lang: l, lv: 1, auto: 1, talk: 1, adj: 0, know: 1, who: 'adult', at: '2026-11-20' } }, o || {});
      Object.assign(s.settings, { track: 'level' }, (o && o.settings) || {});
      localStorage.setItem('echo-island-v1@' + l, JSON.stringify(s)); localStorage.setItem('echo-course', l);
    }, [L, o || null]);
    await p.reload(); await homeUp(p);
  }
  const quiz = async p => { await E(p, () => { EchoGame.S.homeTab = 'quiz'; EchoGame.goHome('quiz'); }); await W(p, 300); };
  // 现在这一步
  const cur = p => E(p, () => {
    const P = EchoGame.P();
    if (!P || !P.q || document.getElementById('play').hidden) return null;
    const q = P.q;
    return { t: q.type, idx: P.idx, total: P.total, answered: !!P.answered, hearts: P.hearts, abc: !!P.abc, k: P.mini ? P.mini.k : null, n: (q.opts || []).length, ok: (q.opts || []).findIndex(o => o.c), labels: (q.opts || []).map(o => o.t),
      u: q.u ? q.u.t : null, say: q.u ? q.u.say : null, x: q.x ? q.x.t : null, xr: q.x ? q.x.r : null, show: q.show || null, rev: !!q.rev, mode: q.mode || null, again: q.again || 0, target: q.target || null, qa: !!q.abc };
  });
  const steps = p => E(p, () => EchoGame.P().qs.map(q => q.type + (q.u ? ':' + q.u.t : q.x ? ':' + q.x.t : '')));
  const next = async p => { await p.click('#fb-btn'); await W(p, 120); };
  // 做完现在这一步（照着对的做）：教学卡点「记住了」；选择题点对的；跟读自评「说对了」
  async function doStep(p) {
    const c = await cur(p);
    if (!c) return null;
    if (c.t === 'at' || c.t === 'tc') { await p.click('#tc-next'); await W(p, 120); return c; }
    if (c.t === 'sr_w') { await act(p, 'rate', { v: '2' }); await W(p, 80); await next(p); return c; }
    await p.click('#p-body .opt[data-i="' + c.ok + '"]'); await W(p, 80); await next(p);
    return c;
  }
  const onResult = p => E(p, () => !document.getElementById('result').hidden);
  // 走到第一道 type 这种题（前面的照着对的做）
  async function until(p, type) { for (let k = 0; k < 60; k++) { const c = await cur(p); if (!c || c.t === type) return c; await doStep(p); } return null; }
  // 做完这一节。结算页出来 1.7 秒后可能弹「升级了」：等它弹完、关掉
  async function finishLesson(p) {
    for (let k = 0; k < 90 && !(await onResult(p)); k++) await doStep(p);
    await W(p, 1900);
    if (!(await E(p, () => document.getElementById('modal').hidden))) { await act(p, 'close'); await W(p, 150); }
  }
  const row = p => E(p, () => { const r = document.querySelector('#map .ab-row'); return r ? { h: r.querySelector('.ab-row-h').textContent, open: r.classList.contains('open'), first: document.getElementById('map').children[1] === r || document.getElementById('map').children[0] === r, nodes: [...r.querySelectorAll('.mn-node')].map(b => b.className.replace('mn-node', '').trim() + (b.disabled ? '!' : '') + '=' + b.textContent), secs: [...r.querySelectorAll('.ab-sec')].map(e => e.textContent), small: Math.min(...[...r.querySelectorAll('.mn-node, .ab-row-h')].map(b => b.getBoundingClientRect().height)) } : null; });

  try {
    if (want('en')) {
      console.log('— 英语课');
      // ======================= 1 没开的存档：一切照旧 =======================
      {
        const { ctx, p } = await openGame(SAVE());
        await quiz(p);
        check(await E(p, () => !document.querySelector('.ab-row') && !EchoGame.abc.on() && !EchoGame.abc.first()), '1 没开「一步一步学」：没有字母小课那一排');
        await act(p, 'go', { w: '0', l: '0' }); await W(p, 400);
        const c = await cur(p);
        check(!!c && !c.abc && c.k == null && c.total === 10, '1 点第 1 关：照旧直接开考，不问字母', c);
        await ctx.close();
      }

      // ======================= 2–7 开着 =======================
      {
        const { ctx, p } = await openGame(SAVE({ settings: { starter: true } }));
        await quiz(p);
        const tr = await E(p, () => ({ kind: EchoGame.abc.kind(), on: EchoGame.abc.on(), T: EchoGame.abc.track() }));
        const all = tr.T.flatMap(l => l.units);
        check(tr.on && tr.kind === 'abc' && tr.T.length === 5 && all.map(u => u.t).join('') === 'abcdefghijklmnopqrstuvwxyz' && tr.T.map(l => l.units.length).join() === '5,5,5,5,6', '2 英语：26 个字母分 5 节（5 5 5 5 6）', tr.T.map(l => l.units.map(u => u.t).join('')));
        check(all.every(u => u.ex && u.own && u.ex.toLowerCase().includes(u.t) && u.say === u.t.toUpperCase() && u.sub === u.t.toUpperCase()), '2 每个字母一个例词：课程里现成的词，词里有这个字母', all.filter(u => !(u.ex && u.own)).map(u => u.t));
        let r = await row(p);
        check(!!r && /字母小课/.test(r.h) && /0 \/ 5/.test(r.h) && r.open && JSON.stringify(r.nodes) === JSON.stringify(['cur=A–E', 'lock!=F–J', 'lock!=K–O', 'lock!=P–T', 'lock!=U–Z']) && r.small >= 40, '2 闯关练习最上面「🔤 字母小课 0 / 5」：A–E F–J K–O P–T U–Z，只有第 1 节能点、点得着（≥40px）', r);
        check(await E(p, () => { const m = document.getElementById('map'), a = m.querySelector('.ab-row'), w = m.querySelector('#w0'); return !!a && !!w && (a.compareDocumentPosition(w) & Node.DOCUMENT_POSITION_FOLLOWING) > 0; }), '2 这一排在第 1 岛的卡片上面');
        await E(p, () => document.querySelector('#map .ab-row').scrollIntoView({ block: 'center' })); await W(p, 200);
        await shot(p, 'en-row');

        // ---- 3 先问一句 ----
        check(await E(p, () => EchoGame.abc.first()), '3 什么都还没学：点第 1 关会先问');
        await act(p, 'go', { w: '0', l: '0' }); await W(p, 300);
        let mt = await modalText(p);
        check(/先从字母学起/.test(mt) && /一共 5 节/.test(mt) && /从字母开始/.test(mt) && /我已经会了/.test(mt) && /再想想/.test(mt) && (await cur(p)) == null, '3 点第 1 关：先问「先从字母学起？」（三个按钮，不锁）', mt);
        const one = await E(p, () => [...document.querySelectorAll('#sheet .btn')].map(b => { const r = document.createRange(); r.selectNodeContents(b); return r.getClientRects().length; }));
        check(one.every(n => n === 1), '3 弹窗的三个按钮字都在一行里（不折行）', one);
        await shot(p, 'en-ask');
        await act(p, 'close'); await W(p, 150);
        check((await modalText(p)) === '' && (await E(p, () => !EchoGame.S.abc.skip)), '3 「再想想」：关掉，什么都没记');
        await act(p, 'mini', { w: '0' }); await W(p, 300);
        check(/先从字母学起/.test(await modalText(p)), '3 点第 1 节单词小课也先问');
        await p.click('#sheet [data-act=abcSkip]'); await W(p, 400);
        const sk = await E(p, () => ({ skip: EchoGame.S.abc.skip, first: EchoGame.abc.first(), m: document.getElementById('modal').hidden ? '' : document.getElementById('sheet').innerText, P: !!EchoGame.P() && !document.getElementById('play').hidden }));
        check(!!sk.skip && !sk.first && (sk.P || /这一课学什么|学什么|What you learn/.test(sk.m) || sk.m !== ''), '3 「字母我认识了」：记下、接着去单词小课（先看这一课学什么 / 直接开始），以后不再问', sk);
        await E(p, () => { EchoGame.closeModal && EchoGame.closeModal(); });
        await act(p, 'close'); await W(p, 100); await act(p, 'home'); await W(p, 300);
        await quiz(p);
        r = await row(p);
        check(!!r && !r.open && r.nodes.length === 0, '3 说过「我认识了」：那一排收成一行（还在，可以点开）', r);
        await p.click('#map .ab-row-h'); await W(p, 200);
        r = await row(p);
        check(!!r && r.open && r.nodes.length === 5, '3 点一下展开', r);
        // 改回「没说过」，从字母开始
        await E(p, () => { EchoGame.S.abc.skip = ''; EchoGame.S.mini = { n: {}, skip: {} }; EchoGame.S.seenLesson = {}; window.__speak.length = 0; EchoGame.goHome('quiz'); }); await W(p, 300);
        await act(p, 'go', { w: '0', l: '0' }); await W(p, 300);
        await p.click('#sheet [data-act=abc]'); await W(p, 700);

        // ---- 4 第 1 节 ----
        let c = await cur(p);
        const st = await steps(p);
        const ty = st.map(s => s.split(':')[0]);
        check(!!c && c.abc && c.k === 0 && c.t === 'at' && c.u === 'a' && st[1] === 'al:a', '4 第 1 节：先教 A（at），马上听音认它（al）', st);
        const cnt = t => ty.filter(x => x === t).length;
        check(cnt('at') === 5 && cnt('am') === 4 && cnt('aw') === 2 && cnt('sr_w') === 2 && cnt('al') >= 9 && ty.indexOf('am') > ty.lastIndexOf('at') && ty.indexOf('aw') > ty.lastIndexOf('am') && ty[ty.length - 1] === 'al', '4 步骤：教 5 个（每个教完听音认）→ 配对 4 → 例词里找 + 跟读 ×2 → 小测', st);
        check(/🔤 1 \/ 5/.test(await E(p, () => document.getElementById('p-hearts').textContent)) && !/❤/.test(await E(p, () => document.getElementById('p-hearts').textContent)), '4 顶上是「🔤 1 / 5」，没有红心');
        let card = await E(p, () => ({ ty: document.querySelector('#p-body .q-type').textContent, big: document.querySelector('.ab-big').textContent, ex: (document.querySelector('.ab-ex') || {}).textContent || '', got: !!document.getElementById('tc-next'), q: document.getElementById('p-body').dataset.q, bigPx: parseFloat(getComputedStyle(document.querySelector('.ab-big')).fontSize) }));
        check(card.ty === '新字母' && card.big === 'A a' && /art/.test(card.ex) && /美术/.test(card.ex) && card.got && card.q === 'at' && card.bigPx >= 60, '4 教学卡：大字「A a」、例词 art（图、意思）、「记住了」', card);
        await W(p, 500);
        let sp = await E(p, () => window.__speak.slice());
        check(sp.length >= 1 && sp[sp.length - 1].text === 'A' && sp[sp.length - 1].lang === 'en-US', '4 出现时念字母的名字：手机自带的声音（en-US）', sp);
        await shot(p, 'en-teach');
        await p.click('#p-body .ab-ex'); await W(p, 150);
        await p.click('#tc-next'); await W(p, 500);
        c = await cur(p);
        check(c.t === 'al' && c.u === 'a' && c.n === 2 && c.labels.includes('A a') && c.labels.includes('B b'), '4 听音认：第一个只在两个里选（A a / B b）', c);
        const tf = await E(p, () => [...document.querySelectorAll('#p-body .opt')].map(o => getComputedStyle(o).transform));
        check(tf.every(t => t === 'none' || /^matrix[(]1, 0, 0, 1,/.test(t)), '4 选项卡片是正的（没有被别的样式转歪）', tf);
        check(/是哪个字母/.test(await E(p, () => document.querySelector('#p-body .q-title').textContent)) && (await E(p, () => window.__speak[window.__speak.length - 1].text)) === 'A', '4 题面「听一听，是哪个字母？」，念的是 A');
        // 选错：不扣心、不记错题、过两题再问
        const before = await E(p, () => ({ total: EchoGame.P().total, rev: Object.keys(EchoGame.S.rev.items).length, wrongs: EchoGame.dayLog().wrongs || 0 }));
        await p.click('#p-body .opt[data-i="' + (1 - c.ok) + '"]'); await W(p, 200);
        const bad = await E(p, () => { const P = EchoGame.P(); return { fb: document.getElementById('fb').className, d: document.getElementById('fb-d').textContent, hearts: P.hearts, total: P.total, rev: Object.keys(EchoGame.S.rev.items).length, wrongs: EchoGame.dayLog().wrongs || 0, at3: P.qs[P.idx + 3].type + ':' + P.qs[P.idx + 3].u.t + ':' + (P.qs[P.idx + 3].again || 0) }; });
        check(/bad/.test(bad.fb) && /A a/.test(bad.d) && bad.hearts === 3 && bad.total === before.total + 1 && bad.rev === before.rev && bad.wrongs === before.wrongs && bad.at3 === 'al:a:1', '4 选错了：不扣心、不记错题、不进复习本，过两题再问一次', bad);
        await shot(p, 'en-wrong');
        await next(p);
        // 配对：先不念，选对了才念
        c = await until(p, 'am');
        await E(p, () => { window.__speak.length = 0; }); await W(p, 600);
        const am = await E(p, () => ({ t: document.querySelector('#p-body .q-title').textContent, cue: document.querySelector('.ab-cue b').textContent, opts: [...document.querySelectorAll('#p-body .opt.abo .o-t')].map(e => e.textContent), spoke: window.__speak.length }));
        check(c.t === 'am' && !c.rev && /小写/.test(am.t) && am.cue === c.u.toUpperCase() && am.opts.includes(c.u) && am.opts.every(o => /^[a-z]$/.test(o)) && am.spoke === 0, '4 配对：亮出大写，在小写里找；先不念（念了就不用认了）', { c, am });
        await shot(p, 'en-match');
        await p.click('#p-body .opt[data-i="' + c.ok + '"]'); await W(p, 500);
        check((await E(p, () => window.__speak.map(s => s.text).join())) === c.u.toUpperCase(), '4 选对了才念一遍');
        await next(p);
        c = await cur(p);
        if (c.t === 'am') { const t2 = await E(p, () => document.querySelector('#p-body .q-title').textContent); check(c.rev && /大写/.test(t2) && c.show === c.u && c.labels.every(o => /^[A-Z]$/.test(o)), '4 下一道反过来：亮出小写，在大写里找', c); }
        // 例词里找它
        c = await until(p, 'aw');
        const aw = await E(p, () => ({ t: document.querySelector('#p-body .q-title').textContent, w: document.querySelector('.ab-wcue .ab-wt b').textContent, pic: (document.querySelector('.ab-wcue .ab-pic') || {}).textContent || '', m: (document.querySelector('.ab-wcue .ab-wt small') || {}).textContent || '' }));
        const inWord = c.labels.filter((l, i) => i !== c.ok && c.x.toLowerCase().includes(l.split(' ')[1]));
        check(c.t === 'aw' && /这个词里有哪个字母/.test(aw.t) && aw.w === c.x && !!aw.pic && !!aw.m && c.x.toLowerCase().includes(c.u) && inWord.length === 0 && c.n >= 2, '4 例词里找它：亮出这个词（图、意思），错误选项都不在这个词里', { c, aw, inWord });
        await W(p, 500);
        await shot(p, 'en-inword');
        await doStep(p);
        c = await cur(p);
        const sr = await E(p, () => ({ t: document.querySelector('#p-body .q-title').textContent, st: document.getElementById('st').textContent, q: document.getElementById('p-body').dataset.q }));
        check(c.t === 'sr_w' && c.qa && c.target === aw.w && sr.st === aw.w && sr.q === 'sr_w', '4 接着跟着念这个词（普通的跟读题）', { c, sr });
        await shot(p, 'en-say');
        await finishLesson(p);

        // ---- 5 结算 ----
        const res = await E(p, () => ({ t: document.querySelector('#result .r-title').textContent, sub: document.querySelector('#result .r-sub').textContent, chips: [...document.querySelectorAll('#result .ab-w b')].map(e => e.textContent), n: EchoGame.S.abc.n, rev: Object.keys(EchoGame.S.rev.items).length, next: (document.querySelector('#result [data-act=abc][data-k="1"]') || {}).textContent || '', skip: (document.querySelector('#result [data-act=abWords]') || {}).textContent || '', log: EchoGame.dayLog().abc, xp: EchoGame.S.xp, coins: EchoGame.S.coins, cn: document.querySelector('#result .stat.cn b').textContent }));
        check(res.t === '认识了 5 个字母！' && /字母小课 · 第 1 \/ 5 节/.test(res.sub) && res.chips.join() === 'A a,B b,C c,D d,E e' && res.n === 1 && res.rev === 0 && /下一节/.test(res.next) && /直接学单词/.test(res.skip) && res.log === 1 && res.xp > 120 && res.cn === '+5' && res.coins >= 505, '5 结算页：认识了 5 个字母、进度 1、不进复习本、+经验 +5 金币、「下一节」「我想直接学单词」', res);
        await E(p, () => { window.__speak.length = 0; });
        await p.click('#result .ab-w:nth-child(2)'); await W(p, 150);
        check((await E(p, () => window.__speak.map(s => s.text).join())) === 'B', '5 小牌子点一下念这个字母');
        await shot(p, 'en-result');
        await p.click('#result [data-act=abc][data-k="1"]'); await W(p, 600);
        const st2 = await steps(p);
        c = await cur(p);
        check(c.abc && c.k === 1 && st2.slice(0, 2).every(s => /^al:[a-e]$/.test(s)) && st2[2] === 'at:f', '5 第 2 节：先热身（上一节的听两个），再教 F', st2.slice(0, 5));
        // 半路退出：进度不变
        await act(p, 'home'); await W(p, 300); await quiz(p);
        r = await row(p);
        check(JSON.stringify(r.nodes) === JSON.stringify(['done=✓ A–E', 'cur=F–J', 'lock!=K–O', 'lock!=P–T', 'lock!=U–Z']) && /1 \/ 5/.test(r.h), '5 回到闯关练习：第 1 节打勾、第 2 节亮着', r);

        // ---- 6 我想直接学单词 ----
        await act(p, 'abc', { k: '0' }); await W(p, 500);
        await finishLesson(p);
        check((await E(p, () => document.querySelector('#result .stat.cn b').textContent)) === '+2' && (await E(p, () => EchoGame.S.abc.n)) === 1, '6 再学一遍第 1 节：金币 +2（不是 +5），进度不变');
        await p.click('#result [data-act=abWords]'); await W(p, 600);
        const w1 = await E(p, () => ({ m: document.getElementById('modal').hidden ? '' : document.getElementById('sheet').innerText, P: EchoGame.P() && !document.getElementById('play').hidden ? { abc: !!EchoGame.P().abc, mini: !!EchoGame.P().mini, wi: EchoGame.P().wi } : null }));
        check(!/先从字母学起/.test(w1.m) && ((w1.P && w1.P.mini && !w1.P.abc && w1.P.wi === 0) || /这一课学什么|你好岛/.test(w1.m)), '6 「我想直接学单词」：去第 1 岛的单词小课（先看这一课学什么），不再问字母', w1);
        await act(p, 'close'); await W(p, 100); await act(p, 'home'); await W(p, 300);

        // ---- 7 全学完 ----
        await E(p, () => { EchoGame.S.abc.n = 4; }); await quiz(p);
        await act(p, 'abc', { k: '4' }); await W(p, 500);
        c = await cur(p);
        const st5 = await steps(p);
        check(c.abc && c.k === 4 && st5.filter(s => /^at:/.test(s)).map(s => s.slice(3)).join('') === 'uvwxyz', '7 最后一节教 U V W X Y Z（6 个）', st5);
        await finishLesson(p);
        const fin = await E(p, () => ({ t: document.querySelector('#result .r-title').textContent, main: (document.querySelector('#result [data-act=abWords]') || {}).textContent || '', mainCls: (document.querySelector('#result [data-act=abWords]') || {}).className || '', next: !!document.querySelector('#result [data-act=abc][data-k="5"]'), n: EchoGame.S.abc.n }));
        check(fin.t === '字母全学完了！' && /开始学单词/.test(fin.main) && /sun/.test(fin.mainCls) && !fin.next && fin.n === 5, '7 全学完：「字母全学完了！」，主按钮「开始学单词」', fin);
        await shot(p, 'en-alldone');
        await act(p, 'home'); await W(p, 300); await quiz(p);
        r = await row(p);
        check(!!r && !r.open && /学完了/.test(r.h), '7 那一排收成一行「学完了」', r);
        check(await E(p, () => !EchoGame.abc.first()), '7 学过字母的：点第 1 关不再问');
        await ctx.close();
      }

      // ======================= 8 新手路线、首页卡片 =======================
      {
        const { ctx, p } = await openGame(SAVE({ settings: { starter: true, route: true }, homeTab: 'home' }));
        await E(p, () => EchoGame.goHome('home')); await W(p, 300);
        let rt = await E(p, () => [...document.querySelectorAll('#quests .rt-steps button')].map(b => b.dataset.s + '|' + b.textContent));
        check(rt.length >= 1 && /^abc\|/.test(rt[0]) && /先学字母/.test(rt[0]) && /0 \/ 5/.test(rt[0]) && !rt.some(x => /^primer\|/.test(x)) && (await E(p, () => !document.querySelector('#quests .ab-home'))), '8 新手路线第 ① 步「先学字母：一节一节来（0 / 5）」；路线开着时不另出卡片', rt);
        await shot(p, 'en-route');
        await p.click('#quests .rt-steps button[data-s=abc]'); await W(p, 600);
        let c = await cur(p);
        check(!!c && c.abc && c.k === 0, '8 点了开始第 1 节字母小课', c);
        await act(p, 'home'); await W(p, 300);
        // 路线关着：首页一张卡片
        await E(p, () => { EchoGame.S.settings.route = false; EchoGame.goHome('home'); }); await W(p, 300);
        const cd = await E(p, () => { const c = document.querySelector('#quests .ab-home'); return c ? c.textContent : ''; });
        check(/从字母学起/.test(cd) && /学完 0 \/ 5 节/.test(cd) && /开始/.test(cd) && /字母我认识了/.test(cd), '8 路线关着：首页有「从字母学起」卡片', cd);
        await shot(p, 'en-card');
        await p.click('#quests .ab-home [data-act=abcSkip]'); await W(p, 300);
        check(await E(p, () => !document.querySelector('#quests .ab-home') && !!EchoGame.S.abc.skip && document.getElementById('modal').hidden), '8 点「字母我认识了」：卡片不出了');
        await E(p, () => { EchoGame.S.settings.route = true; EchoGame.goHome('home'); }); await W(p, 300);
        rt = await E(p, () => [...document.querySelectorAll('#quests .rt-steps button')].map(b => b.dataset.s));
        check(!rt.includes('abc'), '8 说过「我认识了」：路线里这一步算做完（不再列出来）', rt);
        await ctx.close();
      }

      // ======================= 9 英语界面、横屏 =======================
      {
        const { ctx, p } = await openGame(SAVE({ settings: { starter: true, ui: 'en' } }));
        await quiz(p);
        const txt = [];
        txt.push(await E(p, () => document.querySelector('#map .ab-row').innerText));
        await act(p, 'go', { w: '0', l: '0' }); await W(p, 300);
        txt.push(await modalText(p));
        await shot(p, 'en-ui-ask');
        await p.click('#sheet [data-act=abc]'); await W(p, 600);
        const seen = new Set();
        for (let k = 0; k < 90 && !(await onResult(p)); k++) {
          const c = await cur(p);
          txt.push(await E(p, () => document.getElementById('p-body').innerText + ' ' + document.getElementById('p-hearts').innerText));
          if (!seen.has(c.t)) { seen.add(c.t); await W(p, 200); await shot(p, 'en-ui-' + c.t); }
          if (c.t === 'at') { await p.click('#tc-next'); await W(p, 100); continue; }
          if (c.t === 'sr_w') { await act(p, 'rate', { v: '2' }); await W(p, 80); } else { await p.click('#p-body .opt[data-i="' + c.ok + '"]'); await W(p, 80); }
          txt.push(await E(p, () => document.getElementById('fb').innerText));
          await next(p);
        }
        await W(p, 1900);
        if (!(await E(p, () => document.getElementById('modal').hidden))) { await act(p, 'close'); await W(p, 150); }
        txt.push(await E(p, () => document.getElementById('result').innerText));
        await shot(p, 'en-ui-result');
        const cj = txt.filter(t => CJK.test(t));
        check(cj.length === 0 && /Letter lessons/.test(txt[0]) && /Start with the letters\?/.test(txt[1]) && /5 new letters learned!/.test(txt[txt.length - 1]), '9 英语界面：那一排、先问的弹窗、每种题、反馈、结算页都没有中文', cj.slice(0, 3));
        await E(p, () => { EchoGame.S.settings.route = true; EchoGame.S.abc = { n: 0, skip: '' }; EchoGame.goHome('home'); }); await W(p, 300);
        const rt = await E(p, () => (document.querySelector('#quests .rt-steps button[data-s=abc]') || {}).textContent || '');
        check(/First the letters/.test(rt) && !CJK.test(rt), '9 英语界面的新手路线第 ① 步', rt);
        await ctx.close();
      }
      {
        const { ctx, p } = await openGame(SAVE({ settings: { starter: true } }), LAND);
        await quiz(p);
        await E(p, () => document.querySelector('#map .ab-row').scrollIntoView({ block: 'center' })); await W(p, 150);
        check((await inView(p, '#map .ab-row-h')) && (await inView(p, '#map .ab-row .mn-node:last-child')), '9 横屏：那一排（五个小节按钮）放得下');
        await shot(p, 'en-land-row');
        await act(p, 'abc', { k: '0' }); await W(p, 600);
        const seen = {};
        for (let k = 0; k < 90 && !(await onResult(p)); k++) {
          const c = await cur(p);
          if (!seen[c.t]) {
            await W(p, 150);
            const sels = c.t === 'at' ? ['.ab-big', '#tc-next', '.ab-ex'] : c.t === 'sr_w' ? ['#st'] : ['#p-body .opt:last-child', '#p-body .q-title'].concat(c.t === 'am' ? ['.ab-cue'] : c.t === 'aw' ? ['.ab-wcue'] : ['#p-body .spk']);
            const vis = [];
            for (const s of sels) vis.push(await inView(p, s));
            const sc = await E(p, () => document.documentElement.scrollWidth <= innerWidth + 1);
            seen[c.t] = vis.every(Boolean) && sc;
            check(seen[c.t], '9 横屏「' + c.t + '」：大字、选项、按钮都在屏幕里，不用滚', { sels, vis, sc });
            await shot(p, 'en-land-' + c.t);
          }
          await doStep(p);
        }
        await W(p, 1900);
        if (!(await E(p, () => document.getElementById('modal').hidden))) { await act(p, 'close'); await W(p, 150); }
        check(await inView(p, '#result [data-act=abc][data-k="1"]'), '9 横屏结算页：「下一节」在屏幕里');
        await shot(p, 'en-land-result');
        await ctx.close();
      }
    }

    // ======================= 别的课 =======================
    const EXPECT = {
      es: { kind: 'abc', n: 7, units: 27, sizes: '4,4,4,4,4,4,3', first: 'a', voice: /^es-/, row: /字母小课/, big: 'A a', rd: '', secs: 0, am: true, title: '认识了 4 个字母！' },
      ja: { kind: 'kana', n: 15, units: 71, sizes: '5,5,5,5,5,5,5,3,5,3,5,5,5,5,5', first: 'あ', voice: /^ja-/, row: /假名小课/, big: 'あ', rd: 'a · ア', secs: 2, am: true, title: '认识了 5 个假名！' },
      // 中文：拼音 17 节 + 认汉字 7 节（han：认汉字从第几节开始——它是另一条线，第 1 节一直开着）
      zh: { kind: 'pinyin', units: 95, first: 'mā', voice: /^zh-/, row: /Pinyin & character lessons/, big: 'mā', rd: '妈', secs: 4, am: false, title: '5 new pinyin sounds learned!', exMin: 85, han: 17 },
    };
    for (const L of ['es', 'ja', 'zh']) {
      if (!want(L) || !C[L]) continue;
      const X = EXPECT[L], ui = UI[L];
      console.log('— ' + NAMES[L].zh + '课（界面 ' + ui + '）');
      const { ctx, p } = await openGame(SAVE({ settings: { ui } }), PORT, '?packs=' + encodeURIComponent('/packs'));
      await toCourse(p, L, { settings: { ui, tts: 'auto', starter: true } });
      await quiz(p);
      const tr = await E(p, () => ({ kind: EchoGame.abc.kind(), on: EchoGame.abc.on(), T: EchoGame.abc.track() }));
      const all = tr.T.flatMap(l => l.units), sizes = tr.T.map(l => l.units.length);
      check(tr.on && tr.kind === X.kind && all.length === X.units && all[0].t === X.first && (X.n == null || tr.T.length === X.n) && (X.sizes == null || sizes.join() === X.sizes) && sizes.every(n => n >= 3 && n <= 6), L + ' 每节有哪些：' + tr.T.length + ' 节、' + all.length + ' 个（每节 3–6 个）', tr.T.map(l => l.sec + ':' + l.units.map(u => u.t).join(' ')));
      if (L === 'ja') {
        check(tr.T[9].units.map(u => u.t).join('') === 'わをん' && tr.T[10].sec === 'daku' && tr.T.slice(0, 10).every(l => l.sec === 'hira'), 'ja 平假名 10 节（わ を ん 并成一节）+ 浊音半浊音 5 节');
        // 例词只用到这一节为止学过的假名（late 的除外：那是发音入门自带、教学卡上给听的）
        const known = new Set(), badEx = [];
        tr.T.forEach(l => { l.units.forEach(u => known.add(u.t)); l.units.forEach(u => { if (u.ex && !u.late && !Array.from(u.r || u.ex).every(ch => known.has(ch))) badEx.push(u.t + '=' + u.ex + '(' + u.r + ')'); }); });
        const cover = tr.T.slice(0, 10).map(l => l.units.filter(u => u.ex && !u.late).length);
        check(badEx.length === 0 && cover.every(n => n >= 1) && cover[0] >= 2, 'ja 例词只用学过的假名拼得出来（平假名每一节至少 1 个、第 1 节至少 2 个）', { badEx, cover });
      }
      if (L === 'zh') check(tr.T.filter(l => l.sec === 'tones').length === 2 && tr.T.filter(l => l.sec === 'initials').length === 6 && tr.T.filter(l => l.sec === 'initials').pop().units.map(u => u.t).join(' ') === 'z c s y w' && tr.T.filter(l => l.sec === 'finals').length >= 8, 'zh 声调 2 节、声母 6 节（z c s y w 并成一节）、韵母 ' + tr.T.filter(l => l.sec === 'finals').length + ' 节');
      // 每个例词都查得到条目（打分、标读音、朗读靠它）；课程词表里没有的那几个走 ABX
      const ent = await E(p, () => EchoGame.abc.track().flatMap(l => l.units).filter(u => u.ex).map(u => [u.ex, !!EchoGame.entryOf(u.ex), u.own]));
      check(ent.length >= (L === 'ja' ? 30 : X.exMin || X.units - 2) && ent.every(e => e[1]), L + ' 每个例词都查得到条目（' + ent.length + ' 个，其中 ' + ent.filter(e => !e[2]).length + ' 个只在发音入门里有）', ent.filter(e => !e[1]));
      const r = await row(p);
      check(!!r && X.row.test(r.h) && r.open && r.nodes.length === tr.T.length && /^cur=/.test(r.nodes[0]) && r.nodes.slice(1).every((n, i) => (X.han === i + 1 ? /^cur=/ : /^lock!=/).test(n)) && r.secs.length === X.secs && r.small >= 40, L + ' 闯关练习最上面那一排（' + (X.secs ? X.secs + ' 段各有段名' : '一段，不写段名') + '）', r);
      await E(p, () => document.querySelector('#map .ab-row').scrollIntoView({ block: 'center' })); await W(p, 200);
      await shot(p, L + '-row');
      // 先问一句：这门课自己的话
      await act(p, 'go', { w: '0', l: '0' }); await W(p, 300);
      const mt = await modalText(p);
      check((L === 'es' ? /先从字母学起/ : L === 'ja' ? /先从假名学起/ : /Start with pinyin and characters\?/).test(mt) && (ui === 'en' ? !CJK.test(mt) : true), L + ' 点第 1 关先问（' + mt.split('\n')[1] + '）', mt);
      if (L === 'zh') {
        const bs = await E(p, () => [...document.querySelectorAll('#sheet .btn')].map(b => { const r = document.createRange(); r.selectNodeContents(b); return [b.textContent, b.dataset.k || '', r.getClientRects().length]; }));
        check(bs.some(b => b[0] === 'Start with characters' && b[1] === String(X.han)) && bs.every(b => b[2] === 1), 'zh 先问的弹窗里多一个「先认汉字」（去认汉字的第 1 节），按钮都不折行', bs);
      }
      await shot(p, L + '-ask');
      await E(p, () => { window.__speak.length = 0; });
      await p.click('#sheet [data-act=abc]'); await W(p, 800);
      let c = await cur(p);
      const st = await steps(p), ty = st.map(s => s.split(':')[0]);
      const card = await E(p, () => ({ big: document.querySelector('.ab-big').textContent, rd: (document.querySelector('.ab-rd') || {}).textContent || '', note: (document.querySelector('.ab-note') || {}).textContent || '', ex: (document.querySelector('.ab-ex') || {}).innerHTML || '', wide: document.querySelector('.ab-big').scrollWidth <= document.querySelector('.ab-card').clientWidth }));
      check(c.abc && c.t === 'at' && card.big === X.big && card.rd === X.rd && card.wide && (L !== 'zh' || /1st tone/.test(card.note)), L + ' 教学卡：大字「' + card.big + '」、读音那一行「' + card.rd + '」' + (card.note ? '、说明' : ''), card);
      if (L !== 'es') check(/<ruby>/.test(card.ex), L + ' 教学卡上的例词带读音', card.ex);
      const sp = await E(p, () => window.__speak.slice());
      check(sp.length >= 1 && sp[sp.length - 1].text === c.say && X.voice.test(sp[sp.length - 1].lang), L + ' 念的是这门语言的手机声音（' + (sp[sp.length - 1] || {}).lang + '「' + (sp[sp.length - 1] || {}).text + '」）', sp);
      await shot(p, L + '-teach');
      check(ty.includes('am') === X.am && ty.filter(t => t === 'at').length === sizes[0] && ty.includes('sr_w') && ty.includes('aw'), L + ' 步骤：' + (X.am ? '有' : '没有') + '配对题，有「例词里找」和跟读', st);
      c = await until(p, 'al');
      await W(p, 150); await shot(p, L + '-listen');
      if (X.am) {
        c = await until(p, 'am');
        const cue = await E(p, () => ({ t: document.querySelector('#p-body .q-title').textContent, cue: document.querySelector('.ab-cue b').textContent }));
        if (L === 'ja') check((c.rev ? /哪个假名/ : /怎么读/).test(cue.t) && c.labels.every(o => (c.rev ? /^[぀-ゟ]$/ : /^[a-z]+$/).test(o)), 'ja 配对：假名 ⇄ 罗马字（' + cue.cue + ' → ' + c.labels.join(' ') + '）', { c, cue });
        else check(/小写|大写/.test(cue.t) && c.labels.length >= 2, 'es 配对：大写 ⇄ 小写（' + cue.cue + ' → ' + c.labels.join(' ') + '）', { c, cue });
        await shot(p, L + '-match');
      }
      c = await until(p, 'aw');
      const aw = await E(p, () => ({ html: document.querySelector('.ab-wcue .ab-wt b').innerHTML, m: (document.querySelector('.ab-wcue .ab-wt small') || {}).textContent || '', t: document.querySelector('#p-body .q-title').textContent }));
      check(c.t === 'aw' && !!aw.m && (L === 'es' ? aw.html === c.x : /<ruby>/.test(aw.html) || c.xr === c.x || !c.xr) && c.n >= 2, L + ' 例词里找它：「' + c.x + '」' + (c.xr ? '（' + c.xr + '）' : '') + '，意思「' + aw.m + '」，选项 ' + c.labels.join(' / '), { c, aw });
      if (L === 'zh') {
        const tn = s => { const d = s.normalize('NFD'); return /\u0304/.test(d) ? 1 : /\u0301/.test(d) ? 2 : /\u030c/.test(d) ? 3 : /\u0300/.test(d) ? 4 : 0; };
        const inW = c.xr.split(' ').map(tn), okT = tn(c.labels[c.ok]);
        check(/Which tone is in this word/.test(aw.t) && inW.includes(okT) && c.labels.every((l, i) => i === c.ok || !inW.includes(tn(l))), 'zh 声调那一节：问「这个词里有哪个声调」，对的那个声调词里真有、错误选项的声调词里都没有', { c, inW });
      }
      await W(p, 400); await shot(p, L + '-inword');
      await doStep(p);
      c = await cur(p);
      check(c.t === 'sr_w' && c.qa && !!c.target, L + ' 接着跟着念「' + c.target + '」');
      await W(p, 200); await shot(p, L + '-say');
      await finishLesson(p);
      const res = await E(p, () => ({ t: document.querySelector('#result .r-title').textContent, n: EchoGame.S.abc.n, rev: Object.keys(EchoGame.S.rev.items).length, chips: document.querySelectorAll('#result .ab-w').length, rds: [...document.querySelectorAll('#result .ab-w')].map(e => (e.querySelector('small') || {}).textContent || ''), all: document.getElementById('result').innerText }));
      check(res.t === X.title && res.n === 1 && res.rev === 0 && res.chips === sizes[0] && (ui === 'en' ? !CJK.test(res.all.replace(/[妈麻马骂吗]/g, '')) : true), L + ' 结算页「' + res.t + '」，进度 1，不进复习本', res);
      await shot(p, L + '-result');
      if (L === 'es') check(res.rds.join() === ',be,ce,de', 'es 字母的名字写在小牌子上（be ce de；a 的名字就是它自己，不重复写）', res.rds);
      // 存在这门课自己的存档里，英语的存档没动
      const sv = await E(p, l => ({ here: (JSON.parse(localStorage.getItem('echo-island-v1@' + l)).abc || {}).n, en: (JSON.parse(localStorage.getItem('echo-island-v1')).abc || {}).n || 0 }), L);
      check(sv.here === 1 && sv.en === 0, L + ' 进度记在这门课的存档里（英语的存档没动）', sv);
      if (L === 'zh') {
        // ======================= 认汉字（2026-12-08，老板：「老外学中文，你不考虑一下？」）=======================
        await act(p, 'home'); await W(p, 300); await quiz(p);
        const H = X.han, hl = tr.T.slice(H);
        check(tr.T.findIndex(l => l.han) === H && hl.length === 7 && hl.every(l => l.han && l.sec === 'hanzi' && l.units.length === 4 && l.units.every(u => u.han && HAN1.test(u.t) && !!u.rom && !!u.g && !CJK.test(u.g))) && hl.map(l => l.units[0].t).join('') === '一人日火上马手' && tr.T.slice(0, H).every(l => !l.han), 'zh 认汉字：排在拼音后面，7 节、每节 4 个字，每个字有拼音和英文的意思', hl.map(l => l.units.map(u => u.t + '=' + u.g).join(' ')));
        const exs = hl.flatMap(l => l.units).filter(u => u.ex);
        check(exs.length >= 20 && exs.every(u => u.ex.includes(u.t)), 'zh 认汉字的例词里都有这个字（' + exs.length + ' 个字有例词）', exs.filter(u => !u.ex.includes(u.t)).map(u => u.t + ':' + u.ex));
        let r2 = await row(p);
        check(/1 \/ 24/.test(r2.h) && /^done=/.test(r2.nodes[0]) && /^cur=/.test(r2.nodes[1]) && /^lock!=/.test(r2.nodes[2]) && r2.nodes[H] === 'cur=一' && r2.nodes.slice(H + 1).every(n => /^lock!=/.test(n)) && r2.secs[3] === 'First characters', 'zh 那一排：拼音学了 1 节（1 / 24），认汉字的第 1 节「一」一直开着，不用先学完拼音', r2);
        await E(p, () => document.querySelector('#map .ab-row').scrollIntoView({ block: 'center' })); await W(p, 200);
        await shot(p, 'zh-han-row');
        await E(p, () => { window.__speak.length = 0; });
        await p.click('#map .ab-row [data-act=abc][data-k="' + H + '"]'); await W(p, 800);
        let h = await cur(p);
        const hs = await steps(p), hty = hs.map(s => s.split(':')[0]);
        const hc = await E(p, () => ({ big: document.querySelector('.ab-big').textContent, rd: document.querySelector('.ab-rd').textContent, note: document.querySelector('.ab-note').textContent, ty: document.querySelector('#p-body .q-type').textContent, chip: document.querySelector('#p-hearts').textContent }));
        check(h.abc && h.k === H && h.t === 'at' && hc.big === '一' && hc.rd === 'yī · 1️⃣ one' && /One stroke/.test(hc.note) && /New character/.test(hc.ty) && /1 \/ 7/.test(hc.chip), 'zh 认汉字第 1 节的教学卡：大字「一」、读音和意思「' + hc.rd + '」、来历、顶上「1 / 7」', hc);
        const hsp = await E(p, () => window.__speak.slice());
        check(hsp.length >= 1 && hsp[hsp.length - 1].text === '一' && /^zh-/.test(hsp[hsp.length - 1].lang), 'zh 认汉字：念的是中文的手机声音「一」', hsp);
        await shot(p, 'zh-han-teach');
        // 这一节的例词（二、十）就是字自己：不出「词里找」，直接跟着念；第 1 节不拿拼音来热身
        check(hty[0] === 'at' && hty.filter(t => t === 'at').length === 4 && hty.includes('am') && hty.includes('sr_w') && !hty.includes('aw') && hs.filter(s => /^sr_w:/.test(s)).every(s => /^sr_w:[二十]$/.test(s)), 'zh 认汉字第 1 节的步骤：先教（不拿拼音来热身）、听音认字、配对、跟着念「二」「十」（例词就是字自己，不用找）', hs);
        h = await until(p, 'al');
        const alT = await E(p, () => document.querySelector('#p-body .q-title').textContent);
        check(/Which character is it/.test(alT) && h.labels.every(l => HAN1.test(l)), 'zh 认汉字 听音认字（' + h.labels.join(' ') + '）', { alT, h });
        await W(p, 150); await shot(p, 'zh-han-listen');
        // 配对三种：看字选意思 m、看意思选字 c、看字选拼音 p
        const modes = {};
        for (let k = 0; k < 60; k++) {
          h = await cur(p);
          if (!h || h.t === 'sr_w') break;
          if (h.t === 'am' && !modes[h.mode]) {
            await W(p, 120);
            const a = await E(p, () => ({ t: document.querySelector('#p-body .q-title').textContent, cue: document.querySelector('.ab-cue').textContent, pics: document.querySelectorAll('#p-body .opt .o-p').length, tf: [...document.querySelectorAll('#p-body .opt')].map(b => getComputedStyle(b).transform), fit: [...document.querySelectorAll('#p-body .opt')].every(b => b.scrollWidth <= b.clientWidth + 1) }));
            modes[h.mode] = { h, a };
            await shot(p, 'zh-han-match-' + h.mode);
          }
          await doStep(p);
        }
        check(!!modes.m && /What does this character mean/.test(modes.m.a.t) && HAN1.test(modes.m.h.show) && modes.m.h.labels.every(l => !CJK.test(l) && /[a-z]/.test(l)) && modes.m.a.pics >= 1 && modes.m.a.fit, 'zh 配对：看字选意思（' + (modes.m ? modes.m.h.show + ' → ' + modes.m.h.labels.join(' / ') : '') + '），意思是英文、带图、放得下', modes.m);
        check(!!modes.c && /Which character means this/.test(modes.c.a.t) && !CJK.test(modes.c.a.cue) && modes.c.h.labels.every(l => HAN1.test(l)), 'zh 配对：看意思选字（' + (modes.c ? modes.c.a.cue + ' → ' + modes.c.h.labels.join(' ') : '') + '）', modes.c);
        check(!!modes.p && /How do you read this character/.test(modes.p.a.t) && HAN1.test(modes.p.h.show) && modes.p.h.labels.every(l => PY.test(l)), 'zh 配对：看字选拼音（' + (modes.p ? modes.p.h.show + ' → ' + modes.p.h.labels.join(' ') : '') + '）', modes.p);
        check(Object.values(modes).every(x => x.a.tf.every(t => t === 'none' || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(t))), 'zh 认汉字的选项卡片是正的');
        h = await cur(p);
        check(!!h && h.t === 'sr_w' && /^[二十]$/.test(h.target), 'zh 认汉字：跟着念「' + (h && h.target) + '」');
        await W(p, 200); await shot(p, 'zh-han-say');
        await finishLesson(p);
        const hr = await E(p, () => ({ t: document.querySelector('#result .r-title').textContent, sub: document.querySelector('#result .r-sub').textContent, n: EchoGame.S.abc.n, h: EchoGame.S.abc.h, rev: Object.keys(EchoGame.S.rev.items).length, chips: [...document.querySelectorAll('#result .ab-w')].map(e => e.innerText.replace(/\n/g, ' | ')), nk: (document.querySelector('#result [data-act=abc][data-focus]') || { dataset: {} }).dataset.k, all: document.getElementById('result').innerText }));
        check(hr.t === '4 new characters learned!' && /First characters · Lesson 1 of 7/.test(hr.sub) && hr.h === 1 && hr.n === 1 && hr.rev === 0 && hr.chips.length === 4 && /^一 \| yī · 1️⃣ one$/.test(hr.chips[0]) && hr.nk === String(H + 1) && !CJK.test(hr.all.replace(/[一二三十]/g, '')), 'zh 认汉字的结算页「' + hr.t + '」：进度另记（h = 1，拼音的 n 还是 1），不进复习本，「下一节」是认汉字的第 2 节', hr);
        await shot(p, 'zh-han-result');
        // 第 2 节：先拿第 1 节的热身；例词是两个字的（大象、春天）才出「词里找」
        await p.click('#result [data-act=abc][data-focus]'); await W(p, 800);
        const s2 = await steps(p);
        h = await cur(p);
        check(h.k === H + 1 && /^al:[一二三十]$/.test(s2[0]) && /^al:[一二三十]$/.test(s2[1]) && s2[2] === 'at:人' && s2.filter(s => /^aw:/.test(s)).every(s => /^aw:[大天]$/.test(s)) && !s2.includes('aw:人') && s2.filter(s => /^sr_w:/.test(s)).every(s => /^sr_w:(人|大象|春天)$/.test(s)), 'zh 认汉字第 2 节：先拿上一节的字热身；两个字的例词（大象、春天）才出「词里找」，「人」这个词不用找', s2);
        if (s2.some(s => /^aw:/.test(s))) {
          h = await until(p, 'aw');
          const awT = await E(p, () => ({ t: document.querySelector('#p-body .q-title').textContent, html: document.querySelector('.ab-wcue .ab-wt b').innerHTML }));
          check(/Which character is in this word/.test(awT.t) && h.x.includes(h.labels[h.ok]) && h.labels.every((l, i) => i === h.ok || !h.x.includes(l)) && /<ruby>/.test(awT.html), 'zh 认汉字 词里找它：「' + h.x + '」里有「' + h.labels[h.ok] + '」，别的选项词里都没有', { h, awT });
          await W(p, 300); await shot(p, 'zh-han-inword');
        }
        await finishLesson(p);
        await act(p, 'home'); await W(p, 300); await quiz(p);
        r2 = await row(p);
        check(/3 \/ 24/.test(r2.h) && /^done=/.test(r2.nodes[H]) && /^done=/.test(r2.nodes[H + 1]) && /^cur=/.test(r2.nodes[H + 2]) && /^cur=/.test(r2.nodes[1]), 'zh 那一排：两条线各走各的（拼音下一节是第 2 节，认汉字下一节是第 3 节），一共 3 / 24', r2);
        // 不点哪一节（首页卡片、「接着学」）：先接着拼音那条线
        check((await E(p, () => EchoGame.abc.next())) === 1, 'zh 「接着学」先接着拼音的下一节');
        // 发音入门那张表里也有这一段：点一格，上面写拼音、意思和来历
        await act(p, 'primer'); await W(p, 300);
        const tabs = await E(p, () => [...document.querySelectorAll('#sheet .pr-tabs button')].map(b => b.textContent));
        const ti = tabs.indexOf('First characters');
        await act(p, 'prSec', { s: String(ti) }); await W(p, 300);
        await p.click('#sheet .pr-cell'); await W(p, 300);
        const pe = await E(p, () => ({ cells: document.querySelectorAll('#sheet .pr-cell').length, h: (document.querySelector('#pr-ex .pr-ex-h') || {}).innerText || '' }));
        check(ti >= 0 && pe.cells === 28 && /一/.test(pe.h) && /yī/.test(pe.h) && /one/.test(pe.h) && /One stroke/.test(pe.h), 'zh 发音入门多一段「First characters」（28 格），点一格写着拼音、意思和来历', { tabs, pe });
        await shot(p, 'zh-han-primer');
        await act(p, 'close'); await W(p, 150);
      }
      await ctx.close();
    }

    if (want('zh') && C.zh) {
      // ---- 老的课程包（发音入门里没有「认汉字」那一段——已经装在手机上的那一版）：和以前一模一样 ----
      {
        const { ctx, p } = await openGame(SAVE({ settings: { ui: 'en' } }), PORT, '?packs=' + encodeURIComponent('/packs-old'));
        await toCourse(p, 'zh', { settings: { ui: 'en', tts: 'auto', starter: true } });
        await quiz(p);
        const o = await E(p, () => ({ T: EchoGame.abc.track(), at: EchoGame.abc.hanAt() }));
        const r = await row(p);
        await act(p, 'go', { w: '0', l: '0' }); await W(p, 300);
        const mt = await modalText(p), bk = await E(p, () => [...document.querySelectorAll('#sheet [data-act=abc]')].map(b => b.dataset.k || ''));
        check(o.T.length === 17 && o.at === 17 && o.T.every(l => !l.han) && /Pinyin lessons/.test(r.h) && !/character/.test(r.h) && /0 \/ 17/.test(r.h) && r.secs.length === 3 && /^cur=/.test(r.nodes[0]) && r.nodes.slice(1).every(n => /^lock!=/.test(n)) && /Start with pinyin\?/.test(mt) && !/character/i.test(mt) && bk.join() === '', 'zh 老的课程包（没有认汉字那一段）：17 节拼音，那一排和先问的话都和以前一样', { n: o.T.length, r, mt, bk });
        await ctx.close();
      }
      // ---- 中文界面学中文：没有「意思」可给，教学卡不重复写意思，配对只出「看字选拼音」 ----
      {
        const { ctx, p } = await openGame(SAVE({ settings: { ui: 'zh' } }), PORT, '?packs=' + encodeURIComponent('/packs'));
        await toCourse(p, 'zh', { settings: { ui: 'zh', tts: 'auto', starter: true } });
        await quiz(p);
        const H = await E(p, () => EchoGame.abc.hanAt());
        const r = await row(p);
        await E(p, k => EchoGame.abc.go(k), H); await W(p, 800);
        const z = await E(p, () => ({ k: EchoGame.P().mini.k, rd: document.querySelector('.ab-rd').textContent, note: document.querySelector('.ab-note').textContent, ty: document.querySelector('#p-body .q-type').textContent, modes: EchoGame.P().qs.filter(q => q.type === 'am').map(q => q.mode) }));
        check(/拼音和汉字小课/.test(r.h) && r.secs[3] === '认汉字' && z.k === H && z.rd === 'yī · 1️⃣' && /一横/.test(z.note) && /新汉字/.test(z.ty) && z.modes.length >= 2 && z.modes.every(m => m === 'p'), 'zh 中文界面学中文：那一排「拼音和汉字小课」，教学卡写拼音和来历，配对只出「看字选拼音」', { r, z });
        const c = await until(p, 'am');
        const t = await E(p, () => document.querySelector('#p-body .q-title').textContent);
        check(/这个字怎么读/.test(t) && c.labels.every(l => PY.test(l)), 'zh 中文界面：「这个字怎么读？」' + c.labels.join(' '), { t, c });
        await ctx.close();
      }
      // ---- 横屏：认汉字的每种题都在屏幕里、不用滚（从第 2 节走：有热身、有「词里找」）----
      {
        const { ctx, p } = await openGame(SAVE({ settings: { ui: 'en' } }), LAND, '?packs=' + encodeURIComponent('/packs'));
        await toCourse(p, 'zh', { abc: { n: 0, skip: '', h: 1 }, settings: { ui: 'en', tts: 'auto', starter: true } });
        await quiz(p);
        const H = await E(p, () => EchoGame.abc.hanAt());
        await E(p, k => EchoGame.abc.go(k), H + 1); await W(p, 800);
        const seen = {};
        for (let k = 0; k < 90 && !(await onResult(p)); k++) {
          const c = await cur(p), id = c.t === 'am' ? 'am-' + c.mode : c.t;
          if (!seen[id]) {
            await W(p, 150);
            const sels = c.t === 'at' ? ['.ab-big', '#tc-next', '.ab-ex'] : c.t === 'sr_w' ? ['#st'] : ['#p-body .opt:last-child', '#p-body .q-title'].concat(c.t === 'am' ? ['.ab-cue'] : c.t === 'aw' ? ['.ab-wcue'] : ['#p-body .spk']);
            const vis = [];
            for (const s of sels) vis.push(await inView(p, s));
            const sc = await E(p, () => document.documentElement.scrollWidth <= innerWidth + 1);
            seen[id] = true;
            check(vis.every(Boolean) && sc, 'zh 横屏 认汉字「' + id + '」：大字、选项、按钮都在屏幕里，不用滚', { sels, vis, sc, u: c.u });
            await shot(p, 'zh-han-land-' + id);
          }
          await doStep(p);
        }
        check(['at', 'al', 'am-m', 'am-c', 'am-p', 'sr_w'].every(k => seen[k]), 'zh 横屏：认汉字的每种题都走到了', Object.keys(seen));
        await ctx.close();
      }
    }

    check(errs.length === 0, '整个过程页面没有报错', errs.slice(0, 5));
  } catch (e) {
    check(false, '测试中途出错：' + e.message, (e.stack || '').split('\n').slice(0, 4).join(' | '));
  } finally {
    await browser.close();
    web.close();
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* 忽略 */ }
  }
  console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过');
  process.exit(fails ? 1 : 0);
})();
