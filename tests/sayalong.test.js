// 聊天里的「照着说」（tools/course/STARTER.md「照着说」，2026-12-17）：node tests/sayalong.test.js [--only=data,en,ui,es,ja,zh,adv,quest,view]
// Playwright Chromium，约 3 分钟。不调真的 AI：和 tests/course-talk.test.js 一样，真的 server/relay.js 另起一个进程（假钥匙）+ 这里起的假上游
// （松开话筒就「听到」排好的一句；打勾的模型回排好的那几步）。
//   data  （不开浏览器）每一个小步骤的示范句都有意思（岛民、课本角色、委托、随便聊的人 × 四门课），短的说法真的短、算得上一句、英文里没有中文；格子填名字
//   en    谁看得到：自动化的浏览器里没写开关 = 和以前一样（没有卡片、没有按钮）；第 0 级 / 新手照顾 / 一步一步学的规矩；关着的人一个按钮点一下就开；收起来记住
//         句子跟着小步骤走：打上勾 → ✓ → 下一步；先做到后面那步不跳；两次没打上勾 → 短一点的 / 先说下一句；🆘 求助的话（岛民问了问题时亮起来，说了不算没说准）；
//         全做到 → 「目标完成」→ 结束；记录里记一下 say，句数、星星照旧；打字框打开时收成一小条（🆘 还在、打字不打勾但会换下一句、又用话筒说就收回去）、正在打字时不显示；
//         岛民的声音和示范不一起响；点小步骤换到那一步；按住话筒先停掉示范
//   ui    英语界面：没有中文，英语课不显示意思
//   es ja zh  别的课：句子、读音（日语、中文）、意思按界面语言、求助的话是这门语言的
//   quest 支线委托：第 1 步的示范句和意思
//   adv   第 0 级先给短的；评语页「去怪兽冒险」：小课学完 + 聊过一次才有，学习锁没开、已经去过的没有；点了去首页的冒险
//   view  竖屏 440×956、横屏 956×440、小手机 375×667 和 667×375：话筒整个看得见、几块互不压着、对话还有地方；截图 say-*.png
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(__dirname, 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });
const SAYS = require(path.join(ROOT, 'talk-say.js'));
const NP = require(path.join(ROOT, 'talk-npcs.js'));
const TL = require(path.join(ROOT, 'talk-courses.js'));
const QS = require(path.join(ROOT, 'quests.js'));
const TC = require(path.join(ROOT, 'talk-core.js'));
let fails = 0;
const check = (ok, what, more) => { console.log((ok ? '✓ ' : '✗ ') + what + (!ok && more !== undefined ? '\n    ' + (typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 900) : '')); if (!ok) fails++; return ok; };
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const want = s => !ONLY.length || ONLY.includes(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CJK = /[぀-ヿ㐀-鿿]/;
const done = () => { console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过'); process.exit(fails ? 1 : 0); };

// ================= data =================
function dataPart() {
  console.log('— 数据');
  const miss = [], seen = { en: new Set(), es: new Set(), ja: new Set(), zh: new Set() };
  const one = (l, line, enLine, where) => {
    if (SAYS.has(l, line)) seen[l].add(line);
    const r = SAYS.of(l, line, enLine);
    if (!(l === 'en' ? r && r.zh : l === 'zh' ? r && r.en : r && r.zh && r.en)) miss.push(where + '：' + line);
  };
  NP.list.forEach(n => n.goals.forEach((g, k) => g.steps.forEach(s => one('en', s[1], '', n.id + ' 目标' + k))));
  QS.list.forEach(q => q.steps.forEach(s => one('en', s[1], '', q.id)));
  TL.list.forEach(n => n.goals.forEach((g, k) => g.steps.forEach(s => one(n.lang, s[1], '', n.id + ' 目标' + k))));
  for (const l of Object.keys(TL.quests)) for (const id of Object.keys(TL.quests[l])) TL.quests[l][id].steps.forEach((s, k) => one(l, s, QS.byId[id].steps[k][1], l + ' ' + id));
  for (const l of ['en', 'es', 'ja', 'zh']) TC.personNpc({ name: 'Ann', lang: l === 'en' ? undefined : l }).goals[0].steps.forEach(s => one(l, s[1], '', l + ' 随便聊的人'));
  check(!miss.length, '每一个小步骤的示范句都有意思（' + Object.entries(seen).map(([l, s]) => l + ' ' + s.size).join('、') + ' 句）：改了示范句，talk-say.js 要跟着改', miss.slice(0, 12).join('\n    '));
  const dead = Object.keys(seen).flatMap(l => SAYS.lines(l).filter(r => !seen[l].has(r.t)).map(r => l + ' ' + r.t));
  check(!dead.length, 'talk-say.js 里没有用不上的句子（示范句改过了的老句子）', dead.slice(0, 10).join('\n    '));
  const bad = [];
  for (const l of ['en', 'es', 'ja', 'zh']) for (const r of SAYS.lines(l)) {
    if (l === 'en' && CJK.test(r.t + (r.s ? r.s.t : ''))) bad.push('英语句子里有中文 ' + r.t);
    if (r.en && CJK.test(r.en + ((r.s && r.s.en) || ''))) bad.push('英文意思里有中文 ' + r.t);
    if (l === 'zh' && r.zh) bad.push('学中文的课不用写中文意思 ' + r.t);
    if (!r.s) continue;
    if (r.s.t.length >= r.t.length) bad.push('短的不短 ' + r.t + ' → ' + r.s.t);
    if (l === 'en' ? !r.s.zh : !r.s.en) bad.push('短的没有意思 ' + r.s.t);
    if (!TC.isLine(r.s.t, 1, l === 'en' ? undefined : l)) bad.push('短的不算开口说的一句（0–1 级） ' + r.s.t);
  }
  check(!bad.length, '短一点的说法：真的短、有意思、按 0–1 级的规矩算开口说的一句；英文里没有中文', bad.slice(0, 12).join('\n    '));
  const a = SAYS.of('en', 'My monster is called Sparky.', '', { mon: 'Finny' }), b = SAYS.of('zh', '我叫小云。', '', { name: 'Coco' }), c = SAYS.of('en', 'My monster is called Sparky.', '', { mon: '亮亮' }), d = SAYS.of('zh', '我叫小云。', '', { name: '' });
  check(a.t === 'My monster is called Finny.' && /Finny/.test(a.zh) && /Finny/.test(a.s.t) && b.t === '我叫Coco。' && b.en === 'My name is Coco.' && /Sparky/.test(c.t) && d.t === '我叫小云。', '句子里的格子：填游戏里的昵称、跟着走的怪兽的名字（英语句子不填中文名，没有名字照原来的）', [a, b, c, d]);
}

async function browserPart() {
  const { chromium } = require('playwright');
  const CB = require(path.join(ROOT, 'tools', 'course', 'build.js'));
  const PK = require(path.join(ROOT, 'packs.js'))._;
  const { key } = require(path.join(ROOT, 'tools', 'voice', 'key.js'));
  const { WebSocketServer } = require(path.join(ROOT, 'server', 'node_modules', 'ws'));
  const NAMES = { en: { zh: '英语', en: 'English', self: 'English' }, es: { zh: '西班牙语', en: 'Spanish', self: 'Español' }, ja: { zh: '日语', en: 'Japanese', self: '日本語' }, zh: { zh: '中文', en: 'Chinese', self: '中文' } };
  const UI = { es: 'zh', ja: 'zh', zh: 'en' };

  // ---------- 课程包小样（和 tests/course-talk.test.js 一样的做法）----------
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-say-')), VER = '20261217.1';
  const fdir = path.join(ROOT, 'assets', 'voice', 'f'), OGG = fs.readFileSync(path.join(fdir, fs.readdirSync(fdir).find(f => f.endsWith('.ogg'))));
  function pack(lang, texts, course) {
    const dir = path.join(TMP, 'packs', lang, VER); fs.mkdirSync(dir, { recursive: true });
    const files = [], seen = new Set(), items = [];
    if (course) { const b = Buffer.from(JSON.stringify(course)); fs.writeFileSync(path.join(dir, 'course.json'), b); files.push({ name: 'course.json', kind: 'course', bytes: b.length, crc: PK.crcHex(new Uint8Array(b)) }); }
    texts.forEach(t => { const k = key(t); if (!seen.has(k)) { seen.add(k); items.push({ g: 'f', k, data: new Uint8Array(OGG) }); } });
    const v = PK.packBundle(items);
    fs.writeFileSync(path.join(dir, 'voice-000.bin'), v);
    files.push({ name: 'voice-000.bin', kind: 'voice', core: true, bytes: v.length, crc: PK.crcHex(v), n: items.length });
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ fmt: 1, lang, ver: VER, voice: { fmt: 'ogg-opus', f: 'x', m: 'y', n: { f: items.length, m: 0 } }, files }));
    return files.reduce((s, f) => s + f.bytes, 0);
  }
  const CAT = { fmt: 1, packs: {} }, C = {};
  const st = NP.byId.mom.goals[0].steps.map(s => s[1]);
  { const b = pack('en', ['Hello!'].concat(st)); CAT.packs.en = { ver: VER, name: NAMES.en, bytes: b, core: b, course: false }; }
  for (const l of ['es', 'ja', 'zh']) if (want(l) || (want('view') && l !== 'es')) {
    const c = C[l] = CB.build(l, { check: true, lines: false, lessons: path.join(ROOT, 'tools', 'course', l, 'lessons.json') }).course, b = pack(l, c.WORLDS[0].words.map(x => x[0]), c);
    CAT.packs[l] = { ver: VER, name: NAMES[l], bytes: b, core: b, course: true };
  }

  const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', json: 'application/json', ogg: 'audio/ogg', glb: 'model/gltf-binary', webp: 'image/webp', woff2: 'font/woff2', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
  const web = http.createServer((req, res) => {
    res.on('error', () => {});
    const u = decodeURIComponent(req.url.split('?')[0]);
    const send = (code, body, type) => { res.writeHead(code, { 'Content-Type': type || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(body); };
    if (u === '/packs/catalog.json') return send(200, JSON.stringify(CAT), MIME.json);
    const base = u.startsWith('/packs/') ? TMP : ROOT, file = path.join(base, u === '/' ? '/index.html' : u);
    if (!file.startsWith(base)) return send(403, '');
    fs.readFile(file, (e, b) => (e ? send(404, '') : send(200, b, MIME[path.extname(file).slice(1)])));
  });

  // ---------- 假的上游 ----------
  const UP = { heard: [], npc: [], steps: [], nsteps: 0, slow: false };
  const fakeHttp = http.createServer((req, res) => {
    let body = ''; req.on('data', c => { body += c; }); req.on('end', () => {
      let j = {}; try { j = JSON.parse(body); } catch (e) { j = {}; }
      const steps = j.max_tokens === 60 && j.response_format, ev = j.response_format && !j.max_tokens;
      if (steps) UP.nsteps++;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: steps ? JSON.stringify({ done: UP.steps }) : ev ? JSON.stringify({ steps: UP.steps, praise: 'Good job!', tips: [], memory: [], concern: false }) : '' } }], output: { audio: { url: '' } } }));
    });
  });
  const fakeWs = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  fakeWs.on('connection', ws => {
    let n = 0;
    const send = o => { try { ws.send(JSON.stringify(o)); } catch (e) { /* 断了 */ } };
    ws.on('message', buf => {
      let m; try { m = JSON.parse(buf); } catch (e) { return; }
      if (m.type === 'input_audio_buffer.commit') { const it = 'i' + (++n); send({ type: 'input_audio_buffer.committed', item_id: it }); send({ type: 'conversation.item.input_audio_transcription.completed', item_id: it, transcript: UP.heard.shift() || 'ok' }); }
      if (m.type === 'response.create' && UP.slow) {   // 带声音、慢慢说的一句：四小段，每 0.4 秒一段
        const rid = 'r' + (++n), pcm = Buffer.alloc(24000 * 2 * 0.2).toString('base64');
        send({ type: 'response.audio_transcript.delta', delta: 'Slow words.' });
        for (let k = 0; k < 4; k++) setTimeout(() => send({ type: 'response.audio.delta', delta: pcm }), k * 400);
        setTimeout(() => send({ type: 'response.done', response: { id: rid } }), 1500);
      } else if (m.type === 'response.create') { const rid = 'r' + (++n); send({ type: 'response.audio_transcript.delta', delta: UP.npc.shift() || 'Nice.' }); send({ type: 'response.done', response: { id: rid } }); }
    });
  });
  const listen = srv => new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv.address().port)));
  const webPort = await listen(web), fakePort = await listen(fakeHttp);
  await new Promise(r => (fakeWs.address() ? r() : fakeWs.on('listening', r)));
  // 端口：别的测试用 18000–25999，这里用 26000–27999，一起跑的时候不撞
  const relayPort = 26000 + Math.floor(Math.random() * 2000), fakeBase = 'http://127.0.0.1:' + fakePort, wsBase = 'ws://127.0.0.1:' + fakeWs.address().port;
  const env = Object.assign({}, process.env, { DASHSCOPE_API_KEY: 'test-not-a-real-key', KEY_FILE: path.join(TMP, 'none.env'), PORT: String(relayPort), LOG_DIR: path.join(TMP, 'logs'), DEBUG_DIR: path.join(TMP, 'debug'),
    EVAL_BASE_URL: fakeBase, TALK_URL: wsBase, ASR_URL: fakeBase + '/asr', TTS_URL: fakeBase + '/tts', ASR_RT_URL: wsBase, USAGE_FILE: path.join(TMP, 'usage.json'), ACCESS_CODE: '', ADMIN_TOKEN: '', SERVE_GAME: '', DAILY_MIN: '60', SESSION_MIN: '8', TALK_LANGS: '', ALLOWED_ORIGINS: '' });
  fs.mkdirSync(env.LOG_DIR); fs.mkdirSync(env.DEBUG_DIR);
  const relay = spawn(process.execPath, [path.join(ROOT, 'server', 'relay.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let relayOut = ''; relay.stdout.on('data', d => { relayOut += d; }); relay.stderr.on('data', d => { relayOut += d; });
  let up = null;
  for (let k = 0; k < 60 && !up; k++) { await sleep(100); try { up = await (await fetch('http://127.0.0.1:' + relayPort + '/health')).json(); } catch (e) { up = null; } }
  check(!!up, '中转服务（真的 server/relay.js + 假上游）起来了', relayOut.slice(-300));

  const BASE = 'http://127.0.0.1:' + webPort, RELAY = 'ws://127.0.0.1:' + relayPort;
  const SAVE = o => Object.assign({
    seenIntro: true, coins: 500, micCheck: 'x', xp: 120, player: { gender: 'girl', name: 'Coco' },
    mon: { v: 2, box: [{ uid: 'u0', sp: 'tidalfin', lv: 10, xp: 0 }], team: ['u0'], dex: {}, balls: 10, potions: 10, bag: {}, badges: {} },
    world: { v: 3, started: true, map: 't0', x: -1, y: -1, dir: 'up', visited: { 0: 1 }, flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1, 's:expshare': 1 }, daily: {} },
  }, o || {}, { settings: Object.assign({ tts: 'online', mode: 'self', gfx: '2d', sfx: false, gate: false, music: 'off', learner: 'open', ui: 'zh' }, (o && o.settings) || {}) });
  const browser = await chromium.launch(Object.assign({ args: ['--use-fake-ui-for-media-stream', '--disable-audio-output', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  const errs = [], W = (p, ms) => p.waitForTimeout(ms);
  const homeUp = p => p.waitForFunction(() => window.EchoGame && EchoGame.S && !document.getElementById('home').hidden, null, { timeout: 25000 });
  async function openGame(save, o) {
    o = o || {};
    const ctx = await browser.newContext({ viewport: o.vp || { width: 440, height: 956 }, deviceScaleFactor: 2 });
    await ctx.route('**/*', r => (/^(127\.0\.0\.1|localhost)$/.test(new URL(r.request().url()).hostname) ? r.continue() : r.abort()));
    await ctx.addInitScript(([s, real]) => {
      if (!localStorage.getItem('echo-island-v1')) localStorage.setItem('echo-island-v1', s);
      if (real) Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });   // 装成真人的浏览器：看「没写开关」时的规矩
    }, [JSON.stringify(SAVE(save)), !!o.real]);
    const p = await ctx.newPage();
    p.setDefaultTimeout(9000);
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message, (e.stack || '').split('\n')[1]); });
    p.on('dialog', d => d.accept('1234'));
    await p.goto(BASE + '/index.html?packs=' + encodeURIComponent('/packs') + '&talk=' + encodeURIComponent(RELAY));
    await homeUp(p);
    return { ctx, p };
  }
  // 换到 L 这门课：装课程包、写这门课的存档（第 0 级）、重新打开
  async function toCourse(p, L, more) {
    await p.evaluate(l => EchoPacks.install(l), L);
    await p.evaluate(([l, ui, more]) => {
      const s = JSON.parse(localStorage.getItem('echo-island-v1'));
      Object.assign(s, { course: l, rev: undefined, stars: {}, talk: undefined, quests: undefined, log: undefined, place: { lang: l, lv: 0, auto: 0, talk: 0, adj: 0, know: 0, who: 'adult', at: '2026-12-16' } });
      Object.assign(s.settings, { track: 'level', ui }, more || null);
      localStorage.setItem('echo-island-v1@' + l, JSON.stringify(s)); localStorage.setItem('echo-course', l);
    }, [L, UI[L], more || null]);
    await p.reload(); await homeUp(p);
    await p.evaluate(() => EchoTalk.langAsk());
    return p.waitForFunction(() => EchoTalk.langOk(), null, { timeout: 6000 }).then(() => true).catch(() => false);
  }
  const reset = () => { UP.heard.length = 0; UP.npc.length = 0; UP.steps = []; };
  const micOn = p => p.waitForSelector('#tk-mic:not([disabled])', { timeout: 8000 }).then(() => true).catch(() => false);
  // 每次都从第一个目标聊起（talk.n 清掉）
  const openChat = async (p, id, opener) => { reset(); UP.npc.push(opener || 'Hello! What is your name?'); await p.evaluate(i => { if (EchoGame.S.talk) EchoGame.S.talk.n = {}; EchoTalk.open(i); }, id); const ok = await micOn(p); await W(p, 300); return ok; };
  // 按住话筒说一句；steps：打勾的模型说做到了哪几步（从 1 数）；npc：岛民接下来说什么
  async function speak(p, text, steps, npc) {
    if (steps) UP.steps = steps;
    if (npc) UP.npc.push(npc);
    UP.heard.push(text);
    const n0 = await p.evaluate(() => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length), s0 = UP.nsteps;
    await p.locator('#tk-mic').dispatchEvent('pointerdown'); await W(p, 700); await p.locator('#tk-mic').dispatchEvent('pointerup');
    await p.waitForFunction(n => document.querySelectorAll('#tk-log .tk-b.you:not(.wait)').length > n, n0, { timeout: 5000 }).catch(() => {});
    for (let k = 0; k < 30 && UP.nsteps === s0; k++) await W(p, 50);
    await W(p, 250);
  }
  const say = p => p.evaluate(() => EchoTalk._say());
  const card = p => p.evaluate(() => {
    const el = document.getElementById('tk-say'); if (!el) return null;
    const strip = e => { if (!e) return ''; const c = e.cloneNode(true); c.querySelectorAll('rt').forEach(x => x.remove()); return c.textContent.trim(); };
    return { vis: el.getClientRects().length > 0, s: strip(el.querySelector('.tk-say-s')), m: strip(el.querySelector('.tk-say-m')), h: strip(el.querySelector('.tk-say-h')), ruby: el.querySelectorAll('ruby').length, btns: [...el.querySelectorAll('.tk-say-f button')].map(b => b.textContent.trim()), hot: [...el.querySelectorAll('.tk-say-f .hot')].map(b => b.textContent.trim()), ok: el.classList.contains('ok'), txt: el.innerText };
  });
  const tap = async (p, a, d) => { await p.click('#tk-ov [data-act="' + a + '"]' + (d ? '[data-d="' + d + '"]' : '')); await W(p, 150); };
  const closeChat = async p => { await p.evaluate(() => { while (EchoTalk.isOpen()) EchoTalk.endIfOpen(); }); await W(p, 200); };
  const endChat = async p => { await p.evaluate(() => EchoTalk.endIfOpen()); await p.waitForSelector('.tk-eval', { timeout: 8000 }).catch(() => {}); await W(p, 250); };
  const shot = (p, n) => p.screenshot({ path: path.join(SHOTS, 'say-' + n + '.png') });
  // 安全区（刘海、底部横条）：老的 Chromium 没有这个命令就当没有
  async function safe(p, i) { try { p._cdp = p._cdp || await p.context().newCDPSession(p); await p._cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: i }); return true; } catch (e) { return false; } }
  // 几大块在不在屏幕里、互相压不压、卡片里的字和按钮裁没裁掉
  const layout = p => p.evaluate(() => {
    const q = s => document.querySelector('#tk-ov ' + s), box = s => { const e = q(s); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { s, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const bs = ['.tk-head', '.tk-goal', '.tk-log', '.tk-status', '.tk-say', '.tk-tools', '.tk-mic', '.tk-lnk', '.tk-type'].map(box).filter(Boolean), hit = [];
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j], x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (x > 1 && y > 1) hit.push(a.s + ' × ' + b.s + ' ' + Math.round(y)); }
    const c = q('.tk-say'), o = c && c.getClientRects().length ? c.getBoundingClientRect() : null;
    const cut = o ? [...c.querySelectorAll('button,.tk-say-s,.tk-say-m,.tk-say-h span')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < o.left - 8 || r.right > o.right + 8 || r.top < o.top - 4 || r.bottom > o.bottom + 4 || e.scrollWidth > e.clientWidth + 2); }).map(e => e.className || e.textContent) : [];
    const m = box('.tk-mic'), out = bs.filter(b => b.l < -1 || b.r > innerWidth + 1 || b.t < -1 || b.b > innerHeight + 1).map(b => b.s);
    const mid = m && document.elementFromPoint((m.l + m.r) / 2, (m.t + m.b) / 2);
    return { hit, out, cut, mic: m && { h: Math.round(m.h), w: Math.round(m.w), top: !!mid && mid.id === 'tk-mic' }, log: Math.round((box('.tk-log') || { h: 0 }).h), say: Math.round((box('.tk-say') || { h: 0 }).h) };
  });
  const fine = (L, minLog) => !L.hit.length && !L.out.length && !L.cut.length && L.mic && L.mic.h >= 40 && L.mic.w >= 180 && L.mic.top && L.log >= minLog;

  try {
    // ================= 英语课 =================
    if (want('en')) {
      console.log('— 英语课（中文界面）');
      {
        const { ctx, p } = await openGame({ place: { lang: 'en', lv: 0, auto: 0, talk: 0, adj: 0 } });
        check(await openChat(p, 'mom'), '聊天打得开');
        check(!(await p.$('#tk-say')) && !(await p.$('#tk-say-on')) && !(await p.$('.tk-lnk')) && !!(await p.$('#tk-typeopen')) && (await say(p)) === null, '自动化测试的浏览器里没写开关：没有卡片、没有按钮，和以前一样');
        await closeChat(p); await ctx.close();
      }
      { // 装成真人的浏览器：没写开关时谁看得到
        const { ctx, p } = await openGame({ place: { lang: 'en', lv: 0, auto: 0, talk: 0, adj: 0 }, settings: { route: false, cards: false, adapt: false } }, { real: true });
        const on = o => p.evaluate(o => {
          const S = EchoGame.S; S.place = o.lv == null ? null : { lang: 'en', lv: o.lv, auto: o.lv, talk: o.lv, adj: 0 };
          ['gentle', 'starter', 'sayalong'].forEach(k => { if (k in o) S.settings[k] = o[k]; else delete S.settings[k]; }); S.settings.track = o.track || 'book'; EchoGame.closeModal();
          EchoTalk.open('mom'); const r = EchoTalk._say(); while (EchoTalk.isOpen()) EchoTalk.endIfOpen(); return !!(r && r.on);
        }, o);
        const r = { lv0: await on({ lv: 0, track: 'level' }), lv0b: await on({ lv: 0, gentle: false, starter: false }), lv2: await on({ lv: 2, track: 'level' }), old: await on({}), gentle: await on({ lv: 3, gentle: true }), starter: await on({ starter: true }), off: await on({ lv: 0, sayalong: false }), force: await on({ lv: 4, sayalong: true }) };
        check(r.lv0 && r.lv0b && !r.lv2 && !r.old && r.gentle && r.starter && !r.off && r.force, '谁看得到：第 0 级、开着新手照顾、开着一步一步学的人；2 级以上和老存档没有；开关写了听开关的', r);
        await ctx.close();
      }
      const { ctx, p } = await openGame({ settings: { sayalong: false } });
      await p.evaluate(() => EchoPacks.install('en'));   // 这几句的配音在课程包里：🔊 真的放得出来
      await openChat(p, 'mom');
      const b0 = await p.evaluate(() => ({ btn: !document.getElementById('tk-say-on').hidden, t: document.getElementById('tk-say-on').textContent, say: !document.getElementById('tk-say').hidden, sos: !document.getElementById('tk-sos').hidden }));
      check(b0.btn && /给我一句能说的/.test(b0.t) && !b0.say && b0.sos, '关着的人：没有卡片，话筒下面有「💬 给我一句能说的」', b0);
      await shot(p, 'off');
      await tap(p, 'talk_say_on');
      const c1 = await card(p);
      check(c1.vis && c1.s === st[0] && c1.m === SAYS.of('en', st[0]).zh && (await p.evaluate(() => EchoGame.S.settings.sayalong === true && document.getElementById('tk-say-on').hidden && document.getElementById('tk-sos').hidden)), '点一下就开：第 1 步的示范句和中文意思；记住了；原来的 🆘 让给卡片上的', c1);
      check(c1.hot.length === 1 && /听不懂/.test(c1.hot[0]) && !c1.btns.some(b => /短一点|下一句/.test(b)), '岛民刚问了问题：🆘 亮着；还没试过，不给「短一点的」「先说下一句」', c1);
      check(await p.evaluate(() => document.querySelector('#tk-steps li.now').dataset.i) === '0', '目标里这一步标出来');
      await shot(p, 'first');
      // 听一遍 / 慢一点（课程包里有这一句的配音）
      await p.evaluate(() => { const P = HTMLMediaElement.prototype, o = P.play; window.__play = []; P.play = function () { const r = o.call(this); window.__play.push(this.playbackRate); return r; }; });
      await p.click('#tk-say [data-act=talk_say]:not([data-slow])'); await W(p, 500);
      await p.click('#tk-say [data-act=talk_say][data-slow]'); await W(p, 500);
      const pl = await p.evaluate(() => window.__play);
      check(pl.length >= 2 && pl[pl.length - 1] < pl[0], '🔊 念这一句，🐢 念得慢', pl);
      // 说了，打上勾：✓ → 第 2 步
      UP.steps = [1]; UP.heard.push(st[0]); UP.npc.push('Great! How many bowls?');
      await p.locator('#tk-mic').dispatchEvent('pointerdown'); await W(p, 600); await p.locator('#tk-mic').dispatchEvent('pointerup');
      const okSeen = await p.waitForFunction(() => document.querySelector('#tk-say.ok'), null, { timeout: 5000 }).then(() => true).catch(() => false);
      const c2 = await card(p);
      check(okSeen && /✓/.test(c2.h) && c2.s === st[0], '打上勾：卡片先打一个 ✓（还是刚才那句）', c2);
      await shot(p, 'ok');
      await W(p, 1500);
      const c3 = await card(p);
      check(!c3.ok && c3.s === st[1] && (await p.evaluate(() => document.querySelector('#tk-steps li.now').dataset.i)) === '1', '停一下换到第 2 步的那句', c3);
      // 先做到第 3 步：卡片留在第 2 步，不算没说准
      await speak(p, st[2], [1, 3]);
      let s = await say(p);
      check(s.k === 1 && s.tries === 0, '先做到了后面那步：卡片还在第 2 步，不算没说准', s);
      // 两次没打上勾；只剩这一步了：没有「先说下一句」，可以就聊到这里
      await speak(p, 'Bowls bowls bowls.', [1, 3]); s = await say(p);
      check(s.tries === 1 && !(await card(p)).btns.some(b => /短一点|就聊到这里/.test(b)), '说了一次没打上勾：还不给帮忙的按钮', s);
      await speak(p, 'Three four five.', [1, 3]); const c4 = await card(p);
      check(c4.btns.some(b => /就聊到这里/.test(b)) && !c4.btns.some(b => /下一句/.test(b)), '两次没打上勾、别的步骤都做到了：可以「就聊到这里」', c4);
      await speak(p, st[1], [1, 2, 3]); await W(p, 1500);
      const c5 = await card(p);
      check(/目标完成/.test(c5.h) && !c5.s && c5.btns.length === 1 && (await say(p)).k === -1, '都做到了：卡片写「目标完成」，按钮是结束', c5);
      await shot(p, 'done');
      await p.click('#tk-say [data-act=talk_end]'); await p.waitForSelector('.tk-eval', { timeout: 8000 }); await W(p, 250);
      const rec = await p.evaluate(() => { const r = EchoGame.S.talk.log[0]; return { say: r.say, voice: r.voice, goal: r.goal, stars: r.eval && r.eval.stars, lines: EchoGame.dayLog().voiceLines, btns: [...document.querySelectorAll('.tk-btns [data-act]')].map(b => b.dataset.act) }; });
      check(rec.say === 1 && rec.voice === 5 && rec.lines === 5 && rec.goal === 1 && rec.stars === 3, '记录里记一下 say；句数、星星照旧（用语音说的都算）', rec);
      check(!rec.btns.includes('talk_adv'), '已经去过冒险的人：评语页没有「去怪兽冒险」', rec.btns);
      await closeChat(p);

      // 短的、先说下一句、🆘
      await openChat(p, 'mom', 'Hello there.');
      check((await card(p)).hot.length === 0, '岛民没问问题：🆘 不亮');
      await speak(p, 'Table table.', [], 'What do you like?'); await speak(p, 'Bowls please.', []);
      const d1 = await card(p);
      check(d1.btns.some(b => /短一点/.test(b)) && d1.btns.some(b => /下一句/.test(b)) && d1.hot.some(b => /短一点/.test(b)), '两次没打上勾：给「说短一点的」和「先说下一句」', d1);
      await shot(p, 'stuck');
      await tap(p, 'talk_say_len');
      const d2 = await card(p), sh = SAYS.of('en', st[0]).s;
      check(d2.s === sh.t && d2.m === sh.zh && d2.btns.some(b => /完整/.test(b)), '短一点的那句和它的意思；还能换回完整的', d2);
      await tap(p, 'talk_say_next');
      check((await card(p)).s === st[1], '先说下一句：换到第 2 步', await say(p));
      await speak(p, st[1], [2]); await W(p, 1400);
      check((await say(p)).k === 2, '做到了接着第 3 步', await say(p));
      await speak(p, st[2], [2, 3]); await W(p, 1400);
      check((await say(p)).k === 0, '先跳过的那步最后再回来', await say(p));
      await tap(p, 'talk_say_sos', 'go');
      const h1 = await card(p);
      check(/don't understand/.test(h1.s) && /听不懂/.test(h1.m) && /🆘/.test(h1.h) && h1.btns.length === 2, '🆘：换成求助的话（听不懂）和意思', h1);
      await shot(p, 'sos');
      await tap(p, 'talk_say_sos', 'go'); check((await card(p)).s !== h1.s, '「换一句」是另一句求助的话');
      const t0 = (await say(p)).tries;
      await speak(p, 'Can you say that again, please?', [2, 3]);
      s = await say(p); check(s.help === -1 && s.k === 0 && s.tries === t0, '说了求助的话：回到这一步，不算没说准', s);
      // 示范还在放时按住话筒：先停掉（别录进去当成是他说的）
      await p.evaluate(() => { const P = HTMLMediaElement.prototype, o = P.pause; window.__pause = 0; P.pause = function () { window.__pause++; return o.call(this); }; });
      await tap(p, 'talk_say'); const pz = await p.evaluate(() => window.__pause);
      await p.locator('#tk-mic').dispatchEvent('pointerdown'); await W(p, 100); const pz2 = await p.evaluate(() => window.__pause); await p.locator('#tk-mic').dispatchEvent('pointerup');
      check(pz2 > pz, '示范还在放时按住话筒：先停掉示范', [pz, pz2]);
      await W(p, 300);
      await closeChat(p);
      // 点目标里的小步骤：卡片换到那一步
      await openChat(p, 'mom');
      await p.click('#tk-steps li[data-i="2"]'); await W(p, 150);
      check((await say(p)).k === 2 && (await card(p)).s === st[2], '点目标里的一个小步骤：卡片换到那一步', await say(p));
      // 打字框：收成一小条；正在打字时不显示
      const hs = (await layout(p)).say;
      await p.evaluate(() => document.getElementById('tk-typeopen').click()); await W(p, 200);
      check(!(await card(p)).vis, '正在打字（输入框有焦点）：卡片不显示');
      await p.evaluate(() => document.getElementById('tk-in').blur()); await W(p, 200);
      const ly = await layout(p); check((await card(p)).vis && ly.say < hs - 40 && fine(ly, 60), '打字框开着、没在打字：卡片收成一小条', { hs, ly });
      await shot(p, 'typing');
      // 麦克风用不了、只能打字的人：🆘 还点得到；打字不打勾，可卡片不能一直停在第一句
      check(await p.evaluate(() => { const b = document.getElementById('tk-sos'); return !b.hidden && b.getClientRects().length > 0; }), '打字框开着：工具那一排的 🆘 还在（卡片上的收起来了）');
      const typed = async t => { await p.evaluate(t => { document.getElementById('tk-in').value = t; document.querySelector('#tk-type button').click(); }, t); await W(p, 500); return say(p); };
      const y0 = (await say(p)).k, y1 = await typed('I like blue hats.');
      check(y0 === 2 && y1.k === 2, '打了一句别的：卡片还在这一句', [y0, y1]);
      const y2 = await typed('I like red hats.');
      check(y2.k === 0 && (await p.evaluate(() => !document.querySelector('#tk-say.ok') && !document.querySelector('#tk-steps li.ok'))), '打了两句别的：换下一句，不打 ✓、不打勾', y2);
      const y3 = await typed(st[0].toLowerCase().replace(/\.$/, ''));
      check(y3.k === 1 && (await card(p)).s === st[1] && (await p.evaluate(() => !document.querySelector('#tk-steps li.ok'))), '照着打对了（大小写、句号不管）：换下一句，也不打勾', y3);
      // 又用话筒说了一句：打字框收回去、卡片变回整张；里面有没发的字就不收
      await p.evaluate(() => { document.getElementById('tk-in').value = 'half a line'; });
      await speak(p, 'Bowls bowls.', []);
      check(await p.evaluate(() => !document.getElementById('tk-type').hidden && document.getElementById('tk-in').value === 'half a line'), '打字框里有没发的字：说话以后不收、字还在');
      await p.evaluate(() => { const i = document.getElementById('tk-in'); i.value = ''; i.focus(); });
      await speak(p, st[1], [2]); await W(p, 1400);
      const z = await p.evaluate(() => ({ form: document.getElementById('tk-type').hidden, link: !document.getElementById('tk-typeopen').hidden, typing: !!document.querySelector('.tk-box.typing'), sos: document.getElementById('tk-sos').hidden })), lz = await layout(p);
      check(z.form && z.link && !z.typing && z.sos && lz.say > ly.say + 40 && fine(lz, 60), '用话筒说了一句：打字框收回去，卡片变回整张，「点这里打字」又在', { z, lz });
      await closeChat(p);
      // 两个声音不一起响：岛民还在说就点 🔊 → 后半句不放出来（留着给「再听一遍」）；示范还在放、岛民开口了 → 示范停
      await p.evaluate(() => { const P = AudioBufferSourceNode.prototype, o = P.start; window.__chunk = 0; P.start = function () { window.__chunk++; return o.apply(this, arguments); }; const H = HTMLMediaElement.prototype, pl = H.play, pa = H.pause; window.__ev = []; H.play = function () { window.__ev.push('play'); return pl.call(this); }; H.pause = function () { window.__ev.push('pause'); return pa.call(this); }; });
      await openChat(p, 'mom'); UP.slow = true;
      UP.steps = []; UP.heard.push('Bowls bowls.');
      await p.locator('#tk-mic').dispatchEvent('pointerdown'); await W(p, 600); await p.locator('#tk-mic').dispatchEvent('pointerup');
      await p.waitForFunction(() => window.__chunk > 0, null, { timeout: 5000 });
      await p.evaluate(() => { window.__ev.length = 0; }); await p.click('#tk-say [data-act=talk_say]:not([data-slow])');
      const q0 = await p.evaluate(() => window.__chunk); await W(p, 1900);
      const q1 = await p.evaluate(() => ({ n: window.__chunk, ev: window.__ev.slice(), re: !document.getElementById('tk-re').disabled }));
      check(q0 < 4 && q1.n === q0 && q1.ev[q1.ev.length - 1] === 'play' && q1.re, '岛民还在说就点 🔊：后半句不放出来、只听见示范；说完了「再听一遍」能点', { q0, q1 });
      UP.heard.push('Table table.');
      await p.locator('#tk-mic').dispatchEvent('pointerdown'); await W(p, 600); await p.locator('#tk-mic').dispatchEvent('pointerup'); await W(p, 60);
      await p.evaluate(() => { window.__ev.length = 0; window.__chunk = 0; document.querySelector('#tk-say [data-act=talk_say]:not([data-slow])').click(); });
      await p.waitForFunction(() => window.__chunk >= 2, null, { timeout: 5000 }).catch(() => {});
      const q2 = await p.evaluate(() => ({ n: window.__chunk, ev: window.__ev.slice() }));
      check(q2.n >= 2 && q2.ev.lastIndexOf('pause') >= q2.ev.lastIndexOf('play'), '示范还在放、岛民开口了：示范停下，岛民的声音照放', q2);
      UP.slow = false; await W(p, 1200);
      await closeChat(p);
      // 收起来：记住
      await openChat(p, 'mom'); await tap(p, 'talk_say_off');
      check(!(await card(p)).vis && await p.evaluate(() => EchoGame.S.settings.sayalong === false && !document.getElementById('tk-say-on').hidden && !document.querySelector('.say-on')), '✕ 收起：记住了，「给我一句能说的」又出来');
      await closeChat(p);
      // 设置
      const act = a => p.evaluate(a => { const b = document.createElement('button'); b.dataset.act = a; document.body.appendChild(b); b.click(); b.remove(); }, a);
      await act('settings'); await W(p, 300);
      const set = await p.evaluate(() => { const e = document.getElementById('set-say'); return e ? e.innerText : ''; });
      if (check(/照着说/.test(set), '设置里有「照着说」', set)) { await p.evaluate(() => document.querySelector('#set-say [data-v="1"]').click()); await W(p, 200); check(await p.evaluate(() => EchoGame.S.settings.sayalong === true && document.querySelector('#set-say [data-v="1"]').classList.contains('on')), '设置里打开'); }
      await ctx.close();
    }

    // ================= 第 0 级：太长的先给短的 + 去冒险 =================
    if (want('adv')) {
      console.log('— 第 0 级；学完小课、聊过一次：去冒险');
      const { ctx, p } = await openGame({ place: { lang: 'en', lv: 0, auto: 0, talk: 0, adj: 0 }, world: { v: 3, started: false, map: 't0', x: -1, y: -1, dir: 'up', visited: {}, flags: {}, daily: {} }, settings: { sayalong: true, starter: true, track: 'level', cards: false } });
      await openChat(p, 'mom');
      const L0 = await card(p), r0 = SAYS.of('en', st[0]);
      check(L0.s === r0.s.t && L0.btns.some(b => /完整/.test(b)), '第 0 级：示范句太长的先给短的，可以换成完整的', L0);
      await tap(p, 'talk_say_len'); check((await card(p)).s === st[0], '换成完整的');
      const chatOnce = async () => { await speak(p, r0.s.t, [1]); await W(p, 1300); await speak(p, st[1], [1, 2]); await W(p, 1300); await speak(p, st[2], [1, 2, 3]); await endChat(p); };
      const btns = () => p.evaluate(() => [...document.querySelectorAll('.tk-btns [data-act]')].map(b => b.dataset.act));
      await chatOnce();
      check((await btns()).length && !(await btns()).includes('talk_adv'), '小课还没学完：评语页没有「去怪兽冒险」', await btns());
      await closeChat(p);
      await p.evaluate(() => { EchoGame.S.mini = { v: 1, n: { 0: 9 }, skip: {} }; });
      await openChat(p, 'mom'); await chatOnce();
      const b1 = await btns(), tx = await p.evaluate(() => document.querySelector('.tk-btns').innerText);
      check(b1[0] === 'talk_adv' && b1.includes('talk_again') && b1.includes('talk_close') && /冒险/.test(tx), '小课学完了 + 聊过一次：最大的按钮是「去怪兽冒险」，再聊一次 / 返回还在', { b1, tx });
      await shot(p, 'adv');
      const seen = () => p.evaluate(() => { const r = document.querySelector('[data-act=talk_adv]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 120; });
      check(await seen(), '竖屏：按钮在屏幕里');
      for (const [n, w, h] of [['land', 956, 440], ['small', 375, 667], ['small-land', 667, 375]]) { await p.setViewportSize({ width: w, height: h }); await W(p, 300); await shot(p, 'adv-' + n); check(await seen(), w + '×' + h + '：按钮在屏幕里'); }
      await p.setViewportSize({ width: 440, height: 956 });
      await p.click('[data-act=talk_adv]'); await W(p, 400);
      check(await p.evaluate(() => !document.getElementById('tk-ov') && !document.getElementById('home').hidden && EchoGame.S.homeTab === 'mon' && !!document.querySelector('[data-act=wEnter]')), '点了：聊天关掉，到首页的冒险那一页', await p.evaluate(() => EchoGame.S.homeTab));
      // 学习锁没开：没有这个按钮（复习本里欠着今天的复习）
      const g = await p.evaluate(() => { const S = EchoGame.S; S.settings.learner = 'kid'; S.settings.gate = true; S.settings.limit = { on: false }; EchoGame.revAddFree('I like blue hats.', '我喜欢蓝帽子。'); Object.values(S.rev.items).forEach(x => { x.due = '2020-01-01'; }); delete EchoGame.dayLog().gateOpen; const g = EchoGame.gate(); return { on: g.on, open: g.open, rev: g.revDone }; });
      check(g.on && !g.open, '（学习锁锁着：复习还没做）', g);
      await openChat(p, 'mom'); await chatOnce();
      check((await btns()).length && !(await btns()).includes('talk_adv'), '学习锁还没开：不带去冒险', await btns());
      await ctx.close();
    }

    // ================= 英语界面 =================
    if (want('ui')) {
      console.log('— 英语课（英语界面）');
      const { ctx, p } = await openGame({ settings: { sayalong: true, ui: 'en' } });
      await openChat(p, 'mom');
      const seen = [await card(p)];
      await speak(p, 'One two three.', []); await speak(p, 'Four five six.', []); seen.push(await card(p));
      await shot(p, 'en');
      await tap(p, 'talk_say_sos', 'go'); seen.push(await card(p)); await tap(p, 'talk_say_sos', 'back');
      await tap(p, 'talk_say_off'); const on = await p.evaluate(() => document.getElementById('tk-say-on').textContent); await shot(p, 'en-off'); await tap(p, 'talk_say_on');
      await speak(p, st[0], [1, 2, 3]); await W(p, 1500); seen.push(await card(p));
      const aria = await p.evaluate(() => [...document.querySelectorAll('#tk-say [aria-label], #tk-say [title]')].map(e => e.getAttribute('aria-label') + e.title).join(' '));
      check(seen.every(c => !CJK.test(c.txt)) && !CJK.test(on + aria), '英语界面：卡片每种样子、按钮、读屏的字都没有中文', seen.map(c => c.txt).join(' / ') + on + aria);
      check(seen[0].s === st[0] && seen[0].m === '', '英语课的英语界面：不显示意思（就是在学这门语言）', seen[0]);
      await ctx.close();
    }

    // ================= 支线委托 =================
    if (want('quest')) {
      console.log('— 支线委托');
      const { ctx, p } = await openGame({ settings: { sayalong: true } });
      reset(); UP.npc.push('Hello! Can you help me?');
      const q = QS.list[0];
      await p.evaluate(id => EchoTalk.openQuest(id, null, () => {}), q.id); await micOn(p); await W(p, 200);
      const c = await card(p);
      check(c && c.vis && c.s === q.steps[0][1] && c.m === SAYS.of('en', q.steps[0][1]).zh, '委托的聊天也有：第 1 步的示范句和意思', c);
      await closeChat(p); await ctx.close();
    }

    // ================= 别的课 =================
    for (const L of ['es', 'ja', 'zh'].filter(want)) {
      console.log('— ' + L + '（界面 ' + UI[L] + '）');
      const { ctx, p } = await openGame();
      const ok = await toCourse(p, L, { sayalong: true });
      if (!check(ok, '服务器会用这门语言聊')) { await ctx.close(); continue; }
      const npc = C[L].TALK[0], line = npc.goals[0].steps[0][1], r = SAYS.of(L, line, '', { name: 'Coco', mon: '' });
      await openChat(p, npc.id, npc.opener);
      let c = await card(p), s = await say(p);
      const cur = s.short ? r.s : r, mean = UI[L] === 'zh' ? cur.zh : cur.en;
      check(c.vis && c.s === cur.t && c.m === mean, '卡片：' + cur.t + '（' + mean + '）', c);
      check(L === 'es' ? c.ruby === 0 : c.ruby > 0, L === 'es' ? '西语没有读音' : '标着读音（和示范句一样）', c.ruby);
      await shot(p, L);
      if (L === 'zh') { await p.evaluate(() => { EchoGame.S.settings.ruby = false; }); await tap(p, 'talk_say_sos', 'go'); await tap(p, 'talk_say_sos', 'back'); check((await card(p)).ruby === 0, '设置里关了读音：卡片上也不标'); await p.evaluate(() => { delete EchoGame.S.settings.ruby; }); }
      await tap(p, 'talk_say_sos', 'go'); c = await card(p);
      const H0 = C[L].LESSONS.help[0];
      check(c.s === H0.t && c.m === (UI[L] === 'zh' ? H0.zh : H0.en), '🆘 是这门语言的求助的话：' + H0.t, c);
      if (UI[L] === 'en') check(!CJK.test(c.h + c.m + c.btns.join('')), '英语界面：除了要学的话没有中文', c);
      await tap(p, 'talk_say_sos', 'back');
      await speak(p, cur.t, [1]); await W(p, 1400);
      s = await say(p); check(s.k === 1, '说了那句、打上勾：换到第 2 步', s);
      const v = await p.evaluate(() => EchoGame.dayLog().voiceLines);
      check(v === 1, '算一句开口说的', v);
      await closeChat(p); await ctx.close();
    }

    // ================= 排版 =================
    if (want('view')) {
      console.log('— 排版');
      const VP = [['port', 440, 956, { top: 59, bottom: 34, left: 0, right: 0 }, 120], ['land', 956, 440, { top: 0, bottom: 21, left: 59, right: 59 }, 120], ['small', 375, 667, { top: 20, bottom: 0, left: 0, right: 0 }, 72], ['small-land', 667, 375, { top: 0, bottom: 0, left: 0, right: 0 }, 72]];
      for (const V of ['en', 'ja', 'zh', 'en-ui']) {   // en-ui：英语课、英语界面（按钮上的字最长）
        const L = V.slice(0, 2), { ctx, p } = await openGame(L === 'en' ? { settings: { sayalong: true, ui: V === 'en' ? 'zh' : 'en' } } : {});
        if (L !== 'en') await toCourse(p, L, { sayalong: true });
        const id = L === 'en' ? 'mom' : C[L].TALK[1].id;
        for (const [n, w, h, ins, minLog] of VP) {
          await p.setViewportSize({ width: w, height: h }); await safe(p, ins);
          await openChat(p, id, L === 'en' ? 'Dinner is ready! Can you help me set the table, please?' : L === 'ja' ? 'こんにちは。これは何ですか？' : '你好！你想买什么？');
          const a = await layout(p);
          // 帮忙的按钮都出来：卡片最高的样子
          await speak(p, L === 'en' ? 'Table please.' : L === 'ja' ? 'はい、そうです。' : '苹果很好吃。', [], L === 'en' ? 'Good! What do we need?' : undefined);
          await speak(p, L === 'en' ? 'Bowl bowl bowl.' : L === 'ja' ? 'これはペンです。' : '我很喜欢苹果。', []);
          const b = await layout(p);
          check(fine(a, minLog) && fine(b, minLog - 30), V + ' ' + n + ' ' + w + '×' + h + '：话筒整个看得见、几块互不压着、对话还有 ' + a.log + ' / ' + b.log + ' 像素', { a, b });
          await shot(p, 'view-' + V + '-' + n);
          if (L === 'en') { await tap(p, 'talk_say_off'); const o = await layout(p); check(fine(o, Math.min(minLog, 56)), V + ' ' + n + '：收起来以后（「给我一句能说的」）也不压，对话还有 ' + o.log, o); if (V === 'en') await shot(p, 'view-off-' + n); await tap(p, 'talk_say_on'); }
          // 打字框开着（麦克风用不了的人一直是这样）：工具那一排多了 🆘
          await p.evaluate(() => { document.getElementById('tk-typeopen').click(); document.getElementById('tk-in').blur(); }); await W(p, 250);
          const ty = await layout(p); check(fine(ty, 48) && (await card(p)).vis, V + ' ' + n + '：打字框开着也不压，对话还有 ' + ty.log, ty);
          await shot(p, 'view-typing-' + V + '-' + n);
          await closeChat(p);
        }
        await ctx.close();
      }
    }
    check(!errs.length, '没有没接住的错误', errs.slice(0, 5));
  } catch (e) { check(false, '跑到一半出错', String(e && e.stack)); }
  finally {
    await browser.close().catch(() => {});
    relay.kill(); web.close(); fakeHttp.close(); fakeWs.close();
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* 留着也没事 */ }
  }
}

(async () => {
  if (want('data')) dataPart();
  if (['en', 'ui', 'es', 'ja', 'zh', 'adv', 'quest', 'view'].some(want)) await browserPart();
  done();
})();
