// 界面语言变成七种（2026-12-17，tools/teach/TEACH.md §12；i18n.js、i18n/<语言>.js、tools/i18n/）
// 1. Node：怎么找字（这门语言 → 繁体再找简体 → 英文 → 键）、手机语言认成哪一种、复数、名字词典、台词的意思、退到英文不退到中文
// 2. 工具：extract / build 打出来的是最新的；check 抓得到每一种错、放得过对的；打包一来一回一个字不差
// 3. 浏览器（公开版 + 家庭版 + file://）：字在第一屏以前就到；换语言等文件、最后一次点的算、文件没有时照样能玩；家庭版还是两种
// 运行：node tests/i18n-seven.test.js（--quick 只跑 1、2）
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..');
let fail = 0;
const check = (ok, name, x) => { if (ok) console.log('✓ ' + name); else { fail++; console.log('✗ ' + name + (x !== undefined ? '  ' + JSON.stringify(x).slice(0, 700) : '')); } };
const eq = (a, b, name) => check(JSON.stringify(a) === JSON.stringify(b), name, { 要: b, 是: a });
const NEW = ['es', 'pt', 'ja', 'zh-Hant', 'id'];

// ---------- 1. i18n.js ----------
function node() {
  const I = require('../i18n.js');
  eq(I.LANGS.map(l => l.id).join(), 'zh,en,es,pt,ja,zh-Hant,id', '七种界面语言');
  const M = { 'es-MX': 'es', 'es': 'es', 'es-419': 'es', 'pt-PT': 'pt', 'pt-BR': 'pt', 'ja-JP': 'ja', 'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant', 'zh-MO': 'zh-Hant', 'zh-Hant': 'zh-Hant', 'zh-Hant-TW': 'zh-Hant', 'zh-CN': 'zh', 'zh': 'zh', 'zh-Hans-HK': 'zh', 'zh-SG': 'zh', 'id-ID': 'id', 'in': 'id', 'in-ID': 'id', 'en-GB': 'en' };
  eq(Object.keys(M).filter(k => I.match(k) !== M[k]), [], '手机的语言认成哪一种（' + Object.keys(M).length + ' 个写法）');
  const dev = l => { const n = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { value: { languages: l, language: l[0] }, configurable: true }); const v = I.fromDevice(); if (n) Object.defineProperty(globalThis, 'navigator', n); else delete globalThis.navigator; return v; };
  eq([dev(['vi-VN']), dev(['ko']), dev([]), dev(['pt-PT']), dev(['zh-HK'])], ['en', 'en', 'en', 'pt', 'zh-Hant'], '不认识的手机语言是英语，不是中文');
  I.add({ zh: { 'zz.a': '开始设置', 'zz.b': '只有中文', 'zz.n': { other: '{n} 个' }, 'zz.l': ['一', '二'] }, en: { 'zz.a': 'Start', 'zz.n': { one: '{n} thing', other: '{n} things' }, 'zz.l': ['one', 'two'] } });
  I.set('ja');
  eq([I.t('zz.a'), I.t('zz.none'), I.raw('zz.l')], ['Start', 'zz.none', ['one', 'two']], '没翻的出英文，没有这个键的出键');
  check(!/[一-鿿]/.test(I.t('zz.b')), '只有中文的键，日语界面也不出中文', I.t('zz.b'));
  I.put('zh-Hant', { t: {}, conv: { c: '开開设設书書', w: { '设置': '設定' } } });
  I.set('zh-Hant');
  eq([I.t('zz.a'), I.t('zz.b')], ['開始設定', '只有中文'], '繁体没翻的：从简体转，先按词再按字');
  I.put('zh-Hant', { t: { 'zz.a': '開始' } }); eq(I.t('zz.a'), '開始', '繁体翻了的用翻的');
  I.put('es', { t: { 'zz.n': { one: '{n} cosa', other: '{n} cosas' } }, n: { Shop: 'Tienda', 'Poison|毒': 'Veneno', 'Poison|中毒': 'Envenenado' }, s: { 'Hello again!': '¡Hola otra vez!', 'You got {item}!': '¡Conseguiste {item}!', 'I like English.': 'Me gusta el inglés.' } });
  I.put('es', { t: { 'pk.name.en': 'inglés', 'pk.name.ja': 'japonés' } });
  I.set('es');
  eq([1, 2, 0].map(n => I.t('zz.n', { n })), ['1 cosa', '2 cosas', '0 cosas'], '复数：1 cosa / 2 cosas');
  I.put('ja', { t: { 'zz.n': { other: '{n}こ' } } }); eq([1, 5].map(n => I.t('zz.n', { n }, 'ja')), ['1こ', '5こ'], '复数：日语只有一种');
  eq([I.label({ zh: '商店', en: 'Shop' }), I.label({ zh: '毒', en: 'Poison' }), I.label({ zh: '中毒', en: 'Poison' }), I.label({ zh: '门', en: 'Door' })], ['Tienda', 'Veneno', 'Envenenado', 'Door'], '名字：词典 → 英文；一个英文两个意思的分得开');
  eq([I.line('Hello again!'), I.line('You got Potion!'), I.line('Nobody translated this.')], ['¡Hola otra vez!', '¡Conseguiste Potion!', null], '台词的意思：整句、模板、没有的 null');
  eq([I.line('I like English.', { lang: 'ja' }), I.line('I like English.', { lang: 'en' })], ['Me gusta el japonés.', 'Me gusta el inglés.'], '学日语的人看到的意思里「英语」换成「日语」');
  eq([I.gloss({ zh: '你好', en: 'Hello again!' }), I.pick({ zh: '你好', en: 'Hi' }), I.server(), I.locale()], ['¡Hola otra vez!', 'Hi', 'en', 'es-419'], 'gloss / pick 退到英文，发给服务器的是 en');
  for (const [l, want] of [['zh', ['你好', '你好', '商店', null]], ['en', [null, 'Hi', 'Shop', null]]]) { I.set(l); eq([I.gloss({ zh: '你好' }), I.pick({ zh: '你好', en: 'Hi' }), I.label({ zh: '商店', en: 'Shop' }), I.line('Hello again!')], want, l + ' 界面：和以前一样'); }
  I.set('xx'); eq(I.lang(), 'en', '存档里写着不认识的语言：当英语'); I.set('zh');
  eq(I.choices().map(x => x.id).join(), 'zh,en', '家庭版（没有公开版的开关）：语言选择还是两种');
  globalThis.DEX = { sales: true }; globalThis.EchoCloud = { on: true };
  eq(I.choices().length, 7, '公开版：七种'); delete globalThis.DEX; delete globalThis.EchoCloud;
}

// ---------- 2. tools/i18n ----------
function tools() {
  const run = a => spawnSync(process.execPath, a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  let r = run(['tools/i18n/extract.js', '--check']); check(r.status === 0, 'extract.js --check：src.json、batch1.json、story-src.json 是最新的（不是就跑一次 node tools/i18n/extract.js）', r.stdout.slice(-600));
  r = run(['tools/i18n/build.js', '--check']); check(r.status === 0, 'build.js --check：i18n/*.js 是最新的（不是就跑一次 node tools/i18n/build.js）', (r.stdout + r.stderr).slice(-600));
  const L = require('../tools/i18n/lib.js'), C = require('../tools/i18n/check.js'), src = L.src(), B = L.batch(1);
  check(B.length > 1500 && B.every(k => src[k]), '第一批的键 src.json 里都有（' + B.length + ' 个）');
  const I = require('../i18n.js'); ['game.js'].forEach(f => I.add(L.tableOf(f)));
  const hard = (l, k, v, s) => C.checkOne(l, k, v, s).filter(x => x[0]).map(x => x[1]), soft = (l, k, v, s) => C.checkOne(l, k, v, s).filter(x => !x[0]).map(x => x[1]);
  const S = { zh: '再来 {n} <b>次</b>', en: '{n} more <b>times</b>', max: 24 };
  eq(hard('es', 'x', '{n} <b>veces</b> más', S), [], '对的放过');
  const bad = [['es', '<b>veces</b> más', S], ['es', '{n} veces más', S], ['es', 'Habla con tu profesor', { zh: '和 AI 聊', en: 'Talk with AI' }], ['zh-Hant', '开始', { zh: '开始', en: 'Start' }], ['ja', ['一'], { zh: ['一', '二'], en: ['a', 'b'] }], ['es', { one: 'x' }, { zh: { other: '个' }, en: { one: 'a', other: 'b' } }]];
  eq(bad.filter(([l, v, s]) => !hard(l, 'x', v, s).length), [], '错的都抓住：少了 {n}、少了标签、AI 叫老师、简体字、一组少一个、复数缺一种');
  check(soft('es', 'x', 'Una frase larguísima que no cabe en el botón', { zh: '好', en: 'OK', max: 8 }).length > 0, '太长的提一句，不算错');
  eq(hard('zh-Hant', 'x', '設定裡的麥克風', { zh: '设置里的麦克风', en: 'Microphone in Settings' }), [], '繁体写对了不误报');
  for (const l of NEW) for (const story of [false, true]) {
    const c = C.checkLang(l, { story }); check(!c.hard.length && !c.bad.length, l + (story ? ' 台词' : ' 界面') + '：写了的没有一定要改的（翻了 ' + c.done + ' / ' + c.total + '）', c.hard.slice(0, 5).concat(c.bad.slice(0, 2)));
  }
  // 打出来的文件装回去，和源文件一个字不差
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-i18n-'));
  r = spawnSync(process.execPath, ['tools/i18n/build.js'], { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, { ECHO_I18N_OUT: tmp }) });
  const got = {}; let diff = [];
  for (const l of NEW) {
    got[l] = { t: {}, n: {}, s: {} }; const P = { put: (id, d) => { if (id !== l) diff.push(id); ['t', 'n', 's'].forEach(x => Object.assign(got[l][x], d[x] || {})); } };
    for (const f of [l + '.js', 'story-' + l + '.js']) { const m = require(path.join(tmp, f)); m(P); }
    const want = L.load(l, false).t, ws = L.load(l, true).t;
    Object.keys(want).forEach(k => { const g = k.startsWith('n:') ? got[l].n[k.slice(2)] : got[l].t[k]; if (src[k] && JSON.stringify(g) !== JSON.stringify(want[k])) diff.push(l + ' ' + k); });
    Object.keys(ws).forEach(k => { if (got[l].s[k] !== ws[k]) diff.push(l + ' ' + k); });
  }
  check(r.status === 0 && !diff.length, '打包一来一回一个字不差', diff.slice(0, 6));
  fs.rmSync(tmp, { recursive: true, force: true });
  const g = NEW.map(l => Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/i18n/glossary-' + l + '.json'), 'utf8'))).filter(k => k !== '_').sort().join('|'));
  check(g.every(x => x === g[0]) && g[0].split('|').length >= 60, '词表：五种语言是同一份词（' + g[0].split('|').length + ' 个）');
  const md = fs.readFileSync(path.join(ROOT, 'tools/i18n/GLOSSARY.md'), 'utf8'); eq(g[0].split('|').filter(k => !md.includes('| **' + k + '** |')), [], '词表里的词 GLOSSARY.md 都有解释');
}

// ---------- 3. 浏览器 ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
function serve() {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]), f = path.normalize(path.join(ROOT, u === '/' ? 'index.html' : u));
    if (!f.startsWith(ROOT) || /[\\/](android|server|node_modules|art)[\\/]/.test(f.slice(ROOT.length))) { res.writeHead(404); res.end(); return; }
    fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' }); res.end(d); });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
// 测试用的译文：不等翻译的人，自己写几条（顶栏的设置、首页的几个字、语言选择）
const stub = l => '(function (f) { if (window.EchoI18n) f(window.EchoI18n); window.__at = window.__at || []; window.__at.push(["' + l + '", !!window.EchoPacks, !!document.body]); })(function (I) { I.put("' + l + '", { t: { "g.shell.settings": "SET-' + l + '", "place.set.ui": "UI-' + l + '", "g.shell.coins": "COIN-' + l + '" }, n: { "Shop": "SHOP-' + l + '" } }); });';
async function browser() {
  const { chromium } = require('playwright'), FN = require('./fake-native');
  const srv = await serve(), HOST = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch(Object.assign({ args: ['--use-fake-ui-for-media-stream', '--disable-audio-output', '--use-fake-device-for-media-stream', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  const save = ui => JSON.stringify({ seenIntro: true, micCheck: 'skip', homeTab: 'quiz', coins: 5, book: { at: 2 }, mon: { v: 2, box: [{ uid: 'u0', sp: 'tidalfin', lv: 8, xp: 0 }], team: ['u0'], dex: {}, balls: 5, potions: 5, bag: {}, badges: {} }, settings: { sfx: false, music: 'off', gate: false, learner: 'open', ui, gfx: '2d' } });
  // o = { locale, ui（存档里的；没有 = 全新）, pub 公开版, file（file:// 打开）, slow { 语言: 毫秒 }, gone [拿不到的语言], real 用真的文件 }
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: o.locale || 'en-US' }), asked = [], gone = new Set(o.gone || []);
    await ctx.route(/\/i18n\/(story-)?[\w-]+\.js/, async r => {
      const m = /\/i18n\/(story-)?([\w-]+)\.js/.exec(r.request().url()), l = m[2]; asked.push((m[1] || '') + l);
      if (gone.has(l)) return r.abort();
      if (o.slow && o.slow[l]) await new Promise(x => setTimeout(x, o.slow[l]));
      if (o.real || m[1]) return r.continue().catch(() => { });
      return r.fulfill({ contentType: 'text/javascript', body: stub(l) }).catch(() => { });
    });
    await ctx.route(u => /^https?:/.test(u.href) && !u.href.startsWith(HOST), r => r.fulfill({ status: 404, body: '' }));
    if (o.pub) await ctx.addInitScript(FN.install, { key: '', pin: '1234', net: 'ok', mic: 'granted', platform: 'ios', edition: 'sales' });
    const p = await ctx.newPage(), errs = []; p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message));
    if (o.ui) await ctx.addInitScript(s => { try { if (!localStorage.getItem('echo-island-v1')) localStorage.setItem('echo-island-v1', s); } catch (e) { /* 没有 */ } }, save(o.ui));
    await p.goto((o.file ? pathToFileURL(path.join(ROOT, 'index.html')).href : HOST + '/index.html') + '?art=proc' + (o.pub ? '&cloud=' + encodeURIComponent('http://127.0.0.1:9') + '&edition=sales' : '&cloud=off'), { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p.waitForFunction(() => window.EchoGame && (document.querySelector('#setup') || !document.querySelector('#home').hidden), null, { timeout: 30000 });
    const T = { ctx, p, errs, asked, gone, E: (f, a) => p.evaluate(f, a), W: ms => p.waitForTimeout(ms),
      st: () => p.evaluate(() => ({ ui: EchoGame.S.settings.ui, lang: EchoI18n.lang(), html: document.documentElement.lang, set: EchoI18n.t('g.shell.settings'), top: (document.querySelector('#quiz-home .tools [data-act=settings]') || {}).textContent || '', at: window.__at || [] })),
      close: async name => { check(!errs.length, name + '：没有报错', errs.slice(0, 3)); await ctx.close(); } };
    return T;
  }
  const until = async (f, ms) => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v || Date.now() - t > (ms || 5000)) return v; await new Promise(r => setTimeout(r, 80)); } };

  // 3.1 全新的公开版：界面语言跟着手机，字在别的脚本以前就到
  for (const [loc, want, html] of [['es-MX', 'es', 'es-419'], ['pt-PT', 'pt', 'pt-BR'], ['ja-JP', 'ja', 'ja'], ['zh-TW', 'zh-Hant', 'zh-TW'], ['id-ID', 'id', 'id'], ['vi-VN', 'en', 'en'], ['zh-CN', 'zh', 'zh-CN']]) {
    const T = await open({ locale: loc, pub: true }), s = await T.st(), five = NEW.includes(want);
    const I = require('../i18n.js'), h = I.LANGS.find(x => x.id === want).html;
    check(s.ui === want && s.lang === want && s.html === h, '公开版第一次打开，手机是 ' + loc + ' → ' + want, s);
    if (five) check(s.at.length === 1 && s.at[0][0] === want && s.at[0][1] === false && s.set === 'SET-' + want, '  字在 packs.js、game.js 以前就到了，第一屏就是 ' + want, s);
    else check(!T.asked.length, '  中文、英文不去拿 i18n/ 里的文件', T.asked);
    await T.close(loc);
  }
  // 3.2 设置里换语言：七种都在；文件慢的时候画面照旧，到了一起换；连着点两次以后一次为准
  {
    const T = await open({ ui: 'en', pub: true, slow: { ja: 1200, pt: 300 } });
    await until(() => T.E(() => document.querySelector('#setup') == null));
    const ask = () => T.E(() => { const b = document.querySelector('[data-act=settings]'); if (!document.querySelector('#set-ui') && b) b.click(); return !!document.querySelector('#set-ui'); });
    check(await until(ask), '设置里有「界面语言」');
    const bs = await T.E(() => [...document.querySelectorAll('#set-ui [data-act=setUi]')].map(x => x.dataset.l + ':' + x.textContent));
    check(bs.length === 7 && bs[0] === 'zh:简体中文' && bs.some(x => /^zh-Hant:繁體中文$/.test(x)), '七种语言，各用自己的写法', bs);
    const fit = await T.E(() => { const e = document.querySelector('#set-ui'); e.scrollIntoView({ block: 'center' }); const s = e.getBoundingClientRect(); return [...e.querySelectorAll('button')].map(x => { const r = x.getBoundingClientRect(); return [x.dataset.l, Math.round(r.width), Math.round(r.height), r.right <= s.right + 1 && x.scrollWidth <= x.clientWidth + 1]; }); });
    check(fit.every(x => x[3] && x[2] >= 30), '七个按钮都放得下（和设置里别的按钮一样高）', fit);
    const click = l => T.E(x => document.querySelector('#set-ui [data-act=setUi][data-l="' + x + '"]').click(), l);
    await click('ja'); await T.W(250);
    let s = await T.st(); check(s.ui === 'en' && s.lang === 'en' && !/SET-/.test(s.set), '日语的字没到以前：画面照旧是英文（不会一半一半、不会出键名）', s);
    s = await until(async () => { const v = await T.st(); return v.ui === 'ja' && v; }); check(s && s.set === 'SET-ja' && s.html === 'ja' && await T.E(() => /UI-ja/.test((document.querySelector('#set-ui') || {}).textContent || '')), '到了：设置这一页和外面一起换成日语', s);
    await T.E(() => document.querySelector('#set-ui').scrollIntoView({ block: 'center' }));
    await T.p.screenshot({ path: path.join(__dirname, 'screenshots', 'i18n-seven-settings.png') }).catch(() => { });
    await click('pt'); await click('es'); await T.W(900);
    s = await T.st(); check(s.ui === 'es' && s.set === 'SET-es', '先点葡语再点西语：以后一次为准，晚到的不盖回来', s);
    check(T.asked.filter(x => x === 'pt').length === 1, '每种语言只拿一次', T.asked);
    await T.p.reload({ waitUntil: 'domcontentloaded' }); await T.p.waitForFunction(() => window.EchoGame && !document.querySelector('#home').hidden); s = await T.st();
    check(s.ui === 'es' && s.at.length === 1 && s.at[0][1] === false && s.set === 'SET-es', '重新打开：照存档，第一屏就是西语', s);
    await T.close('换语言');
  }
  // 3.3 文件拿不到：照样换、照样能玩，缺的字出英文；后来有了，再点一次（或者再打开）就有
  {
    const T = await open({ ui: 'id', pub: true, gone: ['id'] });
    let s = await T.st(); const en = await T.E(() => EchoI18n.t('g.shell.settings', null, 'en'));
    check(s.ui === 'id' && s.set === en && !/[一-鿿]/.test(s.top), '印尼语的文件拿不到：游戏照开，出英文，不出中文、不出键名', s);
    T.gone.delete('id'); s = await T.E(() => new Promise(r => EchoI18n.load('id', ok => r([ok, EchoI18n.t('g.shell.settings')]))));
    check(s[0] === true && s[1] === 'SET-id', '网络好了再拿一次就有', s);
    await T.close('拿不到');
  }
  {
    const T = await open({ ui: 'en', pub: true, gone: ['pt'] });
    const r = await T.E(() => new Promise(res => EchoI18n.load('pt', ok => res(ok)))); check(r === false, '换的时候拿不到：当场说没拿到，不干等', r);
    T.gone.delete('pt'); await T.E(() => { EchoGame.S.settings.ui = 'pt'; EchoI18n.set('pt'); });
    const s = await until(async () => { const v = await T.st(); return /SET-pt/.test(v.top) && v; }); check(!!s, '字晚到了：看得见的地方自己重画', s || await T.st());
    await T.close('晚到');
  }
  // 3.4 家庭版：还是两种，手机是西语也还是中文
  {
    const T = await open({ ui: 'zh', locale: 'es-MX' });
    const s = await T.st(); check(s.ui === 'zh' && !T.asked.length, '家庭版：照存档是中文，不去拿别的语言', [s, T.asked]);
    const bs = await T.E(() => EchoI18n.choices().map(x => x.id + ':' + x.name).join()); eq(bs, 'zh:中文,en:English', '家庭版：语言选择还是中文、English 两个');
    await T.close('家庭版');
  }
  // 3.5 file:// 直接打开，用真的文件
  for (const l of ['es', 'ja']) {
    const T = await open({ ui: l, file: true, real: true });
    const s = await T.E(() => ({ ready: EchoI18n.ready(EchoI18n.lang()), shop: EchoI18n.label({ zh: '商店', en: 'Shop' }), lang: EchoI18n.lang() }));
    const want = JSON.parse(execFileSync(process.execPath, ['-e', 'const L=require("./tools/i18n/lib.js");console.log(JSON.stringify(L.load("' + l + '",false).t["n:Shop"]))'], { cwd: ROOT, encoding: 'utf8' }));
    check(s.ready && s.lang === l && s.shop === want, 'file:// 打开，' + l + '：字在（' + want + '）', s);
    const g = await until(() => T.E(() => EchoI18n.line('Welcome home, Ana! You look tired.'))); check(g && /Ana/.test(g), '  台词的意思随后也到了', g);
    await T.close('file:// ' + l);
  }
  await b.close(); srv.close();
}

(async () => {
  node(); tools();
  if (!process.argv.includes('--quick')) await browser();
  console.log(fail ? '\n✗ ' + fail + ' 项没过' : '\n全部通过'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('✗ 测试自己出错：' + (e.stack || e)); process.exit(1); });
