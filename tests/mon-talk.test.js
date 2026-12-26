// 怪兽开口说话（mon-talk.js、mon-cry.js 的 speak、tools/mon-voice、课程包里的怪兽台词）。真的浏览器、真的页面，录音是现场用 ffmpeg 做的小样（不用真录音，那些不进仓库）。
// 用法：node tests/mon-talk.test.js [--only=ABCDEFG]   约 3 分钟，要本机有 ffmpeg；最多开一个浏览器
//   A 不开浏览器：登记、打包排除、数都在一处、气泡摆放的算法、做材料的工具（坏录音要报出来）
//   B 什么时候说、说几次：开场各一句、不拖住选招的面板；挨打重的才说、一场最多两句；赢了；野外走近四次里一次、20 秒冷却；两句轮着说；说完停一拍才收；点气泡再听一遍；意思的规矩
//   C 话筒开着、朗读在念、要玩家开口的那一步：一声不出、一个气泡不冒。量的是真声音：怪兽的声音接一个取样器，和话筒真的开着的时段、朗读真的在响的时段对着比
//   D 没有录音：照旧叫一声，不冒字；音效关掉：都不说
//   E 气泡不出框、不压按钮和血条：学英 / 西 / 日 / 中 × 七种界面语言 × 横竖屏四种大小，用真台词里最长的那几句
//   G 每个地方在真的流程里各走一次：收服、长大、跟它说说话、喂东西、怪兽的家（打招呼、答应跟你走）
//   F 课程包：老的包（没有怪兽台词）照常、照旧叫一声；新的包装好以后能说、字也从包里来；更新成没有怪兽台词的版本以后又变回叫一声
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { execFileSync, spawnSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const T = require(path.join(ROOT, 'mon-talk.js')), MV = require(path.join(ROOT, 'tools', 'mon-voice', 'build.js')), PB = require(path.join(ROOT, 'tools', 'pack', 'build.js'));
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).toUpperCase(), want = s => !ONLY || ONLY.includes(s);
let fails = 0;
const check = (ok, what, more) => { console.log((ok ? '✓ ' : '✗ ') + what + (!ok && more !== undefined ? '\n    ' + JSON.stringify(more).slice(0, 900) : '')); if (!ok) fails++; return !!ok; };

// ---------- 小样：六只怪兽，每只六句；字用真台词里各种语言最长的那几句 ----------
const L = (zh, en, es, id, ja, pt, hant) => ({ zh, en, es, id, ja, pt, 'zh-Hant': hant });
const LONG = [
  L('真甜！再摘几颗草莓！', "Sweet! Let's pick more strawberries!", '¡Qué dulce! ¡Recojamos más fresas!', 'Manis! Ayo petik stroberi lagi!', 'あまい！もっといちごつもう！', 'Que doce! Vamos colher mais morangos!', '好甜！再摘幾顆草莓！'),
  L('水手们也在鼓掌呢！', 'Even the sailors are clapping!', '¡Hasta los marineros están aplaudiendo!', 'Para pelaut juga bertepuk tangan!', 'ふなのりも、はくしゅしてる！', 'Até os marinheiros estão aplaudindo!', '水手們也在鼓掌呢！'),
  L('粉、黄、蓝，都是我的！', 'Pink, yellow, blue… all mine!', 'Rosa, amarillo, azul… ¡todo mío!', 'Merah muda, kuning, biru… semua punyaku!', 'ピンク、きいろ、あお！ぜんぶわたしの！', 'Rosa, amarelo, azul… tudo meu!', '粉、黃、藍，都是我的！'),
  L('下雨了，躲到我翅膀下。', "It's raining. Come under my wing.", 'Llueve. Ven bajo mi ala.', 'Hujan. Ayo berteduh di bawah sayapku.', 'あめだ。はねのしたにおいで。', 'Está chovendo. Venha para baixo da minha asa.', '下雨了，躲到我翅膀下。'),
  L('没事，好运会回来的。', "It's okay. Luck comes back.", 'Está bien. La suerte vuelve.', 'Tidak apa-apa. Keberuntungan pasti kembali.', 'だいじょうぶ、うんはもどります。', 'Tudo bem. A sorte volta.', '沒事，好運會回來的。'),
  L('红色、黄色、蓝色！你要哪个？', 'Red, yellow, blue! Which one?', '¡Rojo, amarillo, azul! ¿Cuál quieres?', 'Merah, kuning, biru! Yang mana?', 'あか、きいろ、あお！どれですか？', 'Vermelho, amarelo, azul! Qual você quer?', '紅色、黃色、藍色！你要哪一個？'),
];
const KEYS = ['greet1', 'greet2', 'hurt1', 'hurt2', 'happy1', 'happy2'], MONS = ['songlet', 'nibbler', 'emberpup', 'blazehound', 'tidalfin', 'cheerpuff'];
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-mon-talk-')), SRC = path.join(TMP, 'src'), OUT = path.join(TMP, 'voice-mon'), PACKS = path.join(TMP, 'packs');
const MS = 900;   // 小样每句多长
function sample() {
  const ogg = path.join(TMP, 'a.ogg');
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=520:duration=' + MS / 1000, '-ac', '1', '-c:a', 'libopus', '-b:a', '24k', '-y', ogg]);
  fs.mkdirSync(SRC); fs.writeFileSync(path.join(SRC, 'lines-all.json'), JSON.stringify(Object.fromEntries(MONS.map(m => [m, { lines: Object.fromEntries(KEYS.map((k, i) => [k, Object.assign({ jaSay: 'x' }, LONG[i])])) }]))));
  for (const l of MV.LANGS) for (const m of MONS) for (const k of KEYS) { const f = path.join(SRC, 'voice-mon', l, m, k + '.ogg'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.copyFileSync(ogg, f); }
}

// ---------- 本机小网站：游戏文件 + /assets/voice-mon/（小样）+ /packs/ ----------
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', json: 'application/json', ogg: 'audio/ogg', glb: 'model/gltf-binary', webp: 'image/webp', woff2: 'font/woff2', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const SRV = { voice: true, cat: '', asked: [] };
const server = http.createServer((q, r) => {
  r.on('error', () => {});
  const u = decodeURIComponent(q.url.split('?')[0]), i = u.indexOf('/assets/voice-mon/'); let f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (i >= 0) { SRV.asked.push(u); f = SRV.voice ? path.join(OUT, u.slice(i + 18)) : ''; } else if (u === '/packs/catalog.json') { r.writeHead(200, { 'Content-Type': MIME.json, 'Cache-Control': 'no-store' }); return r.end(SRV.cat); } else if (u.startsWith('/packs/')) f = path.join(PACKS, u.slice(7));
  fs.readFile(f || TMP + '/none', (e, b) => { if (e) { r.writeHead(404); return r.end(''); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': b.length }); r.end(b); });
});

// ---------- 页面里的量具 ----------
// 怪兽的声音（台词和叫声，按读进来的地址认）接一个取样器，每 10 毫秒看一眼响不响；话筒真的开着（getUserMedia 给的那条轨道还活着）、朗读真的在响（音乐以外的 <audio>）；气泡几个
const METER = () => {
  const LOG = window.__log = { ev: [], tick: [], live: 0, bad: 0 }, url = new WeakMap(), buf = new WeakMap(), now = () => performance.now(), mon = u => /voice-mon\/|assets\/cry\//.test(u || '');
  const ab = Response.prototype.arrayBuffer; Response.prototype.arrayBuffer = function () { const u = this.url; return ab.call(this).then(b => { url.set(b, u); return b; }); };
  window.__tagClip = b => { if (b) url.set(b, 'voice-mon/pack'); return b; };
  const dec = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (b, ok, no) { const u = url.get(b), mark = x => { if (x) buf.set(x, u); return x; }; const p = dec.call(this, b, ok && (x => ok(mark(x))), no); return p && p.then ? p.then(mark) : p; };
  const taps = []; let mics = 0;
  const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function () {
    const u = buf.get(this.buffer);
    if (mon(u)) { const a = this.context.createAnalyser(); a.fftSize = 1024; this.connect(a); const e = { a, d: new Float32Array(1024), on: true }; taps.push(e); const kind = /voice-mon/.test(u) ? 'talk' : 'cry', who = u.split('/').slice(-2).join('/'); LOG.ev.push([Math.round(now()), kind, who]); this.addEventListener('ended', () => { e.on = false; LOG.ev.push([Math.round(now()), kind + '-end', who]); }); const sp = this.stop; this.stop = function () { e.cut = now(); return sp.apply(this, arguments); }; }
    return st.apply(this, arguments);
  };
  const md = navigator.mediaDevices, gum = md && md.getUserMedia && md.getUserMedia.bind(md);
  if (gum) md.getUserMedia = async c => { const s = await gum(c); s.getAudioTracks().forEach(t => { mics++; LOG.ev.push([Math.round(now()), 'mic', mics]); const stop = t.stop.bind(t); let on = true; t.stop = () => { if (on) { on = false; mics--; LOG.ev.push([Math.round(now()), 'mic-end', mics]); } stop(); }; }); return s; };
  const reading = new Set(), pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!this.__m) { this.__m = 1; const s = this, off = () => reading.delete(s); this.addEventListener('playing', () => { if (/assets\/voice|assets\/teach\/voice|^blob:/.test(s.src)) reading.add(s); }); this.addEventListener('pause', off); this.addEventListener('ended', off); this.addEventListener('emptied', off); } return pl.apply(this, arguments); };
  setInterval(() => {
    let v = 0; for (const e of taps) if (e.on && !(e.cut && now() - e.cut > 5)) { e.a.getFloatTimeDomainData(e.d); for (let i = e.d.length - 480; i < e.d.length; i++) { const x = Math.abs(e.d[i]); if (x > v) v = x; } }   // 只看最近 10 毫秒那一段
    const b = document.querySelectorAll('.mt-b').length, read = [...reading].some(s => !s.paused && !s.ended && s.currentTime > 0);
    LOG.tick.push([Math.round(now()), v > .002 ? 1 : 0, mics > 0 ? 1 : 0, read ? 1 : 0, b, window.EchoGame && EchoGame.S && document.querySelector('#battle') && !document.querySelector('#battle').hidden ? document.querySelector('#battle').dataset.p || '' : '-']);
    for (const e of taps) if (!e.on) { taps.splice(taps.indexOf(e), 1); break; }
  }, 10);
  // 假的识别：一开就真的把话筒打开，听 __hear.ms 毫秒，听到 __hear.text
  window.__hear = { ms: 1300, text: '' };
  window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { this.s = null; const h = window.__hear; navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { this.s = s; this.t = setTimeout(() => this.stop(), h.ms); }); } stop() { if (this.done) return; this.done = true; clearTimeout(this.t); if (this.s) this.s.getTracks().forEach(t => t.stop()); setTimeout(() => { const t = window.__hear.text; if (t && this.onresult) this.onresult({ results: [Object.assign([{ transcript: t, confidence: .95 }], { isFinal: true })] }); if (this.onend) this.onend(); }, 0); } abort() { this.stop(); } };
};

const SAVE = o => Object.assign({
  seenIntro: true, coins: 500, micCheck: 1, place: { lang: o.course || 'en', lv: 2, auto: 2, talk: 2, adj: 0, know: 1, who: 'adult', at: '2026-11-20' }, settings: { tts: 'online', mode: o.mode || 'self', gfx: '2d', sfx: o.sfx !== false, gate: false, cards: false, music: 'off', ui: o.ui || 'zh', storyZh: o.storyZh || 'always', learner: 'open' }, ...((o.course && o.course !== 'en') || o.teach ? { teach: { v: 1, who: 'adult', know: 'none', step: 'done', own: { name: 'Coco' }, done: {} } } : {}), player: { gender: 'girl', name: 'Coco', fig: 'tr3' },
  mon: { v: 2, box: [{ uid: 'u0', sp: 'songlet', lv: 20, xp: 0 }, { uid: 'u1', sp: 'tidalfin', lv: 20, xp: 0 }], team: ['u0', 'u1'], dex: {}, balls: 10, potions: 10, bag: {}, badges: {} },
  world: { v: 3, started: true, map: 't0', x: -1, y: -1, dir: 'up', arrive: 'door:C', visited: { 0: 1 }, flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1, 's:expshare': 1, qtip: 1 }, daily: {} },
});

(async () => {
  sample();
  // ================= A =================
  if (want('A')) {
    console.log('— A 登记、打包、摆放、做材料');
    const html = read('index.html'), at = n => html.indexOf('src="' + n + '"');
    check(at('mon-cry.js') > 0 && at('mon-talk.js') > at('mon-cry.js') && at('mon-talk.js') < at('game.js'), 'index.html：mon-talk.js 排在 mon-cry.js 后面、game.js 前面');
    for (const f of ['tools/test-all.js', 'package.json']) check(read(f).includes('tests/mon-talk.test.js'), f + ' 登记了这个测试');
    const g = read('android/app/build.gradle'), CW = await import('file://' + path.join(ROOT, 'ios', 'scripts', 'copy-web.mjs').replace(/\\/g, '/'));
    check(/exclude 'android\/\*\*'[^\n]*'assets\/voice-mon\/\*\*'/.test(g) && CW.LOCAL_EXCLUDE.length === 1 && CW.LOCAL_EXCLUDE[0] === 'assets/voice-mon/**', '安卓和 iPhone 的包都不带 assets/voice-mon（两边写的一样）', CW.LOCAL_EXCLUDE);
    check(!CW.webFiles('family').some(f => f.rel.startsWith('assets/voice-mon/')) && CW.localExcluded('assets/voice-mon/en/songlet/greet1.ogg') && !CW.localExcluded('assets/voice/f/a.ogg') && CW.webFiles('family').some(f => f.rel === 'mon-talk.js'), '按真的文件列表：包里有 mon-talk.js、没有录音');
    check(/^assets\/voice-mon\/\r?$/m.test(read('.gitignore')) && execFileSync('git', ['ls-files', 'assets/voice-mon'], { cwd: ROOT, encoding: 'utf8' }) === '', '录音不进仓库');
    check(T.RULE.HURT === .25 && T.RULE.HURT_MAX === 2 && T.RULE.NEAR === .25 && T.RULE.BEAT === 1300, '数都在 mon-talk.js 开头的 RULE 里', T.RULE);
    check(T.same('zh', 'zh-Hant') && T.same('ja', 'ja') && !T.same('zh', 'ja') && !T.same('es', 'en'), '学的语言和界面是同一门（简体繁体算一门）认得出来');
    // 摆放：随便摆一千次，只要有地方就不压不能压的，永远不出范围；头顶空着就贴着头顶
    let bad = 0, rnd = 7; const R = n => (rnd = (rnd * 16807) % 2147483647) % n, area = [8, 8, 382, 836];
    for (let k = 0; k < 1000; k++) {
      const s = { w: 120 + R(140), h: 40 + R(50) }, a = { x: 20 + R(350), y: 60 + R(740) }, hard = [...Array(R(6))].map(() => { const x = R(300), y = R(760); return [x, y, x + 40 + R(200), y + 20 + R(120)]; }), r = T.place(a, s, area, hard, []);
      if (r.x < area[0] - .1 || r.y < area[1] - .1 || r.x + s.w > area[2] + .1 || r.y + s.h > area[3] + .1) bad++;
      if (r.hard) { let free = false; for (let x = area[0]; x <= area[2] - s.w && !free; x += 4) for (let y = area[1]; y <= area[3] - s.h && !free; y += 4) if (hard.every(q => !T.over(x, y, s, q))) free = r.hard > 0 && x % 12 === 8 % 12 && y % 12 === 8 % 12; if (free) bad++; }
    }
    const top = T.place({ x: 190, y: 400 }, { w: 180, h: 60 }, area, [], []);
    check(!bad && Math.abs(top.x - 100) < 1 && Math.abs(top.y - 330) < 1, '摆放：一千种摆法都不出范围、有空地就不压东西；头顶空着就正正地在头顶上', { bad, top });
    // 做材料：好的都收，写了一半的、不是 Opus 的列出来并且退出码是 1
    const V = f => path.join(SRC, 'voice-mon', 'en', 'songlet', f), keep = fs.readFileSync(V('hurt1.ogg'));
    fs.writeFileSync(V('hurt1.ogg'), keep.subarray(0, keep.length - 300)); fs.writeFileSync(V('hurt2.ogg'), 'hello');
    const r = spawnSync(process.execPath, ['tools/mon-voice/build.js', '--src', SRC, '--out', path.join(TMP, 'bad'), '--lang', 'en'], { cwd: ROOT, encoding: 'utf8' }), ix = JSON.parse(fs.readFileSync(path.join(TMP, 'bad', 'en', 'index.json'), 'utf8'));
    check(r.status === 1 && !ix.songlet.hurt1 && !ix.songlet.hurt2 && ix.songlet.greet1 && /hurt1/.test(r.stdout + r.stderr) && /hurt2/.test(r.stdout + r.stderr), '做材料：没写完的、不是录音的不收，列出来，退出码 1', [r.status, ix.songlet, (r.stdout + r.stderr).slice(0, 300)]);
    fs.writeFileSync(V('hurt1.ogg'), keep); fs.writeFileSync(V('hurt2.ogg'), keep);
    // 中文整句的拼音：那套 Python 在就一个字一个音；不在也照样出，只是没有拼音
    const zh = (...a) => { const o = path.join(TMP, 'zh' + a.length), r = spawnSync(process.execPath, ['tools/mon-voice/build.js', '--src', SRC, '--out', o, '--lang', 'zh', ...a], { cwd: ROOT, encoding: 'utf8' }); return { r, l: Object.values(JSON.parse(fs.readFileSync(path.join(o, 'zh', 'lines.json'), 'utf8'))).flatMap(x => Object.values(x)) }; };
    const han = t => (t.match(/[\u3400-\u9fff]/g) || []).length, no = zh('--py', 'no-such-python'), yes = zh();
    check(no.r.status === 0 && no.l.length === MONS.length * 6 && no.l.every(x => !x.py) && /没有拼音/.test(no.r.stdout), '做材料：算拼音的那套 Python 不在，照样出、说一声', no.r.stdout);
    if (yes.l.some(x => x.py)) check(yes.l.every(x => x.py.split(' ').length === han(x.zh)), '做材料：中文每句都有整句的拼音，一个字一个音', yes.l.find(x => !x.py || x.py.split(' ').length !== han(x.zh))); else console.log('  · 本机没有那套 Python，没查拼音');
  }
  const b0 = spawnSync(process.execPath, ['tools/mon-voice/build.js', '--src', SRC, '--out', OUT], { cwd: ROOT, encoding: 'utf8' }), IX = JSON.parse(fs.readFileSync(path.join(OUT, 'ja', 'index.json'), 'utf8')), LN = JSON.parse(fs.readFileSync(path.join(OUT, 'ja', 'lines.json'), 'utf8'));
  check(b0.status === 0 && Object.keys(IX).length === MONS.length && Math.abs(IX.songlet.greet1 - MS) < 30 && LN.songlet.greet1['zh-Hant'] === LONG[0]['zh-Hant'] && !LN.songlet.greet1.jaSay, '做材料：' + MONS.length + ' 只每只六句，时长是从录音里量的，七种文字都在、给合成声音看的写法不带', [b0.status, b0.stderr.slice(0, 300), IX.songlet]);

  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const BASE = 'http://echo.localhost:' + server.address().port;   // 不是 localhost：talk.js 就不去猜本机的中转服务，不花钱
  const browser = await chromium.launch(Object.assign({ args: require('./fake-voice').args().concat(['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--unsafely-treat-insecure-origin-as-secure=' + BASE]) }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  const errs = [];
  async function open(o) {
    o = o || {}; const c = o.course || 'en', ctx = await browser.newContext({ viewport: o.vp || { width: 390, height: 844 }, permissions: ['microphone'] });
    await ctx.addInitScript(METER); if (o.init) await ctx.addInitScript(o.init);
    await ctx.addInitScript(([s, c]) => { const k = 'echo-island-v1' + (c === 'en' ? '' : '@' + c); if (!localStorage.getItem(k)) localStorage.setItem(k, s); if (c !== 'en') localStorage.setItem('echo-course', c); }, [JSON.stringify(SAVE(o)), c]);
    const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.setDefaultNavigationTimeout(90000); p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message); });
    await p.goto(BASE + '/index.html?' + 'sfx=1' + (c === 'en' && !o.teach ? '' : '&teach=1'));   // 英语以外的课只有新教学（和课程包）里有
    await p.waitForFunction(() => window.EchoGame && EchoGame.S && !document.getElementById('home').hidden);
    const t = { ctx, p, E: (f, a) => p.evaluate(f, a), W: ms => p.waitForTimeout(ms), until: (f, a, ms) => p.waitForFunction(f, a, { timeout: ms || 15000, polling: 25 }).then(() => true, () => false) };
    t.world = async () => { await t.E(() => { let b = document.querySelector('[data-act=wEnter]'); if (!b) { b = document.createElement('button'); b.dataset.act = 'wEnter'; document.body.appendChild(b); } b.click(); }); await t.until(() => { try { return !!EchoWorld._debug().M; } catch (e) { return false; } }); await t.W(700); for (let i = 0; i < 12 && await t.E(() => !!EchoWorld._debug().dlg); i++) { await t.E(() => { const b = document.querySelector('#w-dlg [data-act=wPick]') || document.querySelector('[data-act=wA]'); b.click(); }); await t.W(150); } };
    t.fight = o => t.E(o => { window.__done = 0; EchoWorld._debug().battle(o.kind || 'wild', { foes: (o.foes || ['nibbler']).map(s => MonsterGame.newMon(s, o.lv || 13)), after: r => { window.__done = r || 1; }, noWhiteout: true }); }, o || {});
    t.quiet = () => t.until(() => !EchoMusic.state().duck && !EchoMusic.state().hold && !MonCry.talking, null, 12000);   // 朗读、别的怪兽都停了
    t.warm = () => t.E(async () => { for (const m of ['songlet', 'nibbler']) { await MonCry.play(m, 'cry', { volume: 0, wait: 3000 }); } await new Promise(r => setTimeout(r, 900)); });   // 叫声先读好（机器忙的时候第一次要好几百毫秒）
    t.menu = ms => t.until(() => document.querySelector('#battle').dataset.p === 'menu' && !!document.querySelector('#b-panel [data-act=bMove]'), null, ms || 25000);
    t.log = () => t.E(() => window.__log.ev.filter(e => /^(talk|cry)$/.test(e[1])).map(e => [e[0], e[1], e[2]])); t.clear = () => t.E(() => { window.__log.ev.length = window.__log.tick.length = 0; });
    t.bub = () => t.E(() => [...document.querySelectorAll('.mt-b')].map(e => ({ m: e.dataset.m, k: e.dataset.k, b: e.querySelector('b').textContent, s: (e.querySelector('small:not([hidden])') || {}).textContent || '', fold: !!e.querySelector('small[hidden]') })));
    return t;
  }
  // 结束一场（把对战收掉，不走结算）
  const drop = t => t.E(() => { const b = MonsterGame._b(); if (b) { b.onEnd = null; b.over = true; } const q = document.querySelector('[data-act=bQuit]'); return !!q; });

  try {
    // ================= B =================
    if (want('B')) {
      console.log('— B 什么时候说、说几次');
      const t = await open(); await t.world(); await t.clear(); const t0 = await t.E(() => performance.now()); await t.fight();
      check(await t.until(() => document.querySelectorAll('.mt-b').length > 0), '开场：对手头上冒出气泡'); const b1 = await t.bub(); await t.menu(); const tm = await t.E(() => performance.now()); await t.W(3200);
      const l1 = await t.log(), foe = l1.find(e => /nibbler/.test(e[2])), me = l1.find(e => /songlet/.test(e[2]));
      check(l1.length === 2 && l1.every(e => e[1] === 'talk') && /greet/.test(foe[2]) && /greet/.test(me[2]) && foe[0] < me[0] && b1[0].m === 'nibbler' && b1[0].b && b1[0].s, '开场：对手、自己各说一句打招呼的，一共两句，没有别的叫声；字和意思都在', [l1, b1]);
      check(tm - foe[0] < T.RULE.LAND + 700, '开场不拖：对手一开口，' + Math.round(tm - foe[0]) + ' 毫秒后就能选招（自己这只落地要 ' + T.RULE.LAND + '），不等谁说完', { tm: tm - t0, foe: foe[0] - t0 });
      const sm = await t.E(() => window.__log.tick), last = sm.filter(x => x[4] > 0).pop()[0], end = (await t.E(() => window.__log.ev)).filter(e => e[1] === 'talk-end').pop()[0];
      check(last - end > T.RULE.BEAT - 120 && last - end < T.RULE.BEAT + 400, '说完停一拍（' + (last - end) + ' 毫秒）气泡才收');
      // 挨打：小擦伤叫一声；重的说一句，一场最多两句。直接叫一次出手，看它说不说
      await t.E(() => MonCry.play('songlet', 'hurt', { volume: 0, wait: 4000 })); const hit = async (dmgPart, n) => { await t.quiet(); await t.W(300); await t.clear(); await t.E(([part]) => { const b = MonsterGame._b(); b.hp[b.team[b.ti]] = 999; return MonsterGame._strike(part); }, [dmgPart]); await t.W(1900); return (await t.log()).map(e => e[1] + ':' + e[2].replace(/\d?\.ogg$/, '').split('/').pop()); };
      if (await t.E(() => !!MonsterGame._strike)) {
        const a = await hit(.1), b = await hit(.3), c = await hit(.5), d = await hit(.5);
        check(/^cry:/.test(a[0]) && a.length === 1, '挨打：掉一成，照旧叫一声', a);
        check(b[0] === 'talk:hurt' && c[0] === 'talk:hurt' && b.length === 1 && c.length === 1, '挨打：掉四分之一以上，说一句挨打的', [b, c]); check(/^cry:/.test(d[0]) && d.length === 1, '挨打：一场说过两句以后，再重也只叫一声', d);
      } else check(false, '测试要的 MonsterGame._strike 没有');
      // 两句轮着说
      const seq = await t.E(async () => { const out = []; for (let i = 0; i < 6; i++) { MonCry.stopAll(); const r = await MonTalk.say('nibbler', 'happy', { where: 'battle', key: 'foe', at: () => ({ x: 200, y: 300 }) }); out.push(r.spoken ? document.querySelector('.mt-b').dataset.k : '-'); } return out; });
      check(seq.every(k => /^happy[12]$/.test(k)) && seq.every((k, i) => !i || k !== seq[i - 1]), '同一只的两句轮着说，不连着说同一句', seq);
      // 赢了：自己那只说一句开心的
      await t.E(() => { MonCry.stopAll(); MonTalk.hush(); const b = MonsterGame._b(); b.foes[0].lv = 2; b.foeHp = 1; }); await t.clear();
      await t.E(() => document.querySelector('#b-panel [data-act=bMove]').click()); await t.until(() => { const q = document.querySelector('[data-act=bRate][data-v="2"]'); return q && q.offsetWidth; }); await t.E(() => document.querySelector('[data-act=bRate][data-v="2"]').click());
      check(await t.until(() => window.__log.ev.some(e => e[1] === 'talk' && /happy/.test(e[2])), null, 20000), '赢了：自己那只说一句开心的', await t.log()); await t.W(300); const wb = await t.bub(); check(wb.length === 1 && wb[0].m === 'songlet', '赢了：字冒在自己那只头上', wb);
      await t.E(() => { const q = document.querySelector('#b-panel [data-act=bEnd]'); if (q) q.click(); }); await t.until(() => window.__done); await t.W(900);
      check((await t.bub()).length === 0, '对战收场：气泡跟着收'); await t.E(() => { const m = document.querySelector('#modal'); if (m && !m.hidden) { const q = document.querySelector('#evo-ok, #sheet [data-act=close]'); if (q) q.click(); } }); await t.W(400);
      // 大地图：点伙伴
      const pet = async () => { const at = await t.E(() => EchoWorld._debug().R.followerPoint()); if (at) await t.p.mouse.click(at.x, at.y); return at; };
      await t.E(() => { const d = EchoWorld._debug(); const go = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([x, y]) => { const c = (d.M.grid[d.PL.y + y] || [])[d.PL.x + x]; return c && EchoMaps.WALK.includes(c) && !d.M.npcs.some(n => n.x === d.PL.x + x && n.y === d.PL.y + y); }); d.FL.x = d.FL.fx = d.PL.x + go[0]; d.FL.y = d.FL.fy = d.PL.y + go[1]; }); await t.W(300);
      await t.clear(); await pet(); check(await t.until(() => document.querySelectorAll('.mt-b').length === 1, null, 5000), '点伙伴：它应一声，头上冒字', await t.log()); let g = await t.bub(); check(g[0] && g[0].m === 'songlet' && /^(greet|happy)/.test(g[0].k) && g[0].s, '点伙伴：打招呼或者开心的一句，带意思', g);
      // 点气泡再听一遍
      await t.W(MS + 250); await t.clear(); const bx = await t.E(() => { const r = document.querySelector('.mt-b').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await t.p.mouse.click(bx[0], bx[1]); await t.W(500); let l2 = await t.log();
      check(l2.length === 1 && l2[0][1] === 'talk' && l2[0][2].startsWith(g[0].k === undefined ? 'x' : 'songlet/' + g[0].k), '点气泡：同一句再听一遍', [g, l2]); await t.W(MS + 200); check((await t.bub()).length === 1, '再听完也停一拍，气泡还在'); check(await t.until(() => !document.querySelector('.mt-b'), null, 3000), '停完一拍收掉');
      // 意思的规矩：点一下才显示 / 自动 / 总是
      const mean = how => t.E(async how => { EchoGame.S.settings.storyZh = how; MonCry.stopAll(); MonTalk.hush(); await MonTalk.say('songlet', 'greet', { where: 'world', at: () => ({ x: 200, y: 400 }) }); const e = document.querySelector('.mt-b'), s = e && e.querySelector('small'); const a = s && s.hidden; if (e) e.click(); await new Promise(r => setTimeout(r, 60)); return [!!s, a, s && s.hidden]; }, how);
      const m1 = await mean('tap'), m2 = await mean('always'), m3 = await mean('auto'); check(m1[0] && m1[1] === true && m1[2] === false && m2[1] === false && m3[1] === false, '意思：设成「点一下才显示」先收着、点了出来；「总是」「自动」（第 1 座岛）一开始就有', [m1, m2, m3]);
      const m4 = await t.E(async () => { EchoGame.S.settings.storyZh = 'tap'; MonCry.stopAll(); MonTalk.hush(); await MonTalk.say('songlet', 'greet', { where: 'battle', key: 'me', at: () => ({ x: 200, y: 400 }) }); const e = document.querySelector('.mt-b'); const r = [e.tagName, !!e.querySelector('small')]; EchoGame.S.settings.storyZh = 'always'; MonCry.stopAll(); return r; }); check(m4[0] === 'DIV' && !m4[1], '对战里的气泡不能点，该收着的意思就不出', m4);
      // 野外走近
      const near = await t.E(async () => {
        const r0 = Math.random, D = Date.now, out = []; let clock = D(), v = 0; Date.now = () => clock; Math.random = () => v; const at = () => ({ x: 200, y: 400 }), S = MonTalk.say, P = MonCry.play; let said = 0;
        const go = async (rnd, ms, d) => { clock += ms; v = rnd; const n = window.__log.ev.length; MonCry.nearby('nibbler', 'k1', d == null ? 1 : d, at); Math.random = r0; Date.now = D; await new Promise(r => setTimeout(r, 260)); const e = window.__log.ev.slice(n).filter(x => /^(talk|cry)$/.test(x[1])).map(x => x[1]); MonCry.stopAll(); MonTalk.hush(); Date.now = () => clock; Math.random = () => v; return e.join() || '-'; };
        out.push(await go(.1, 30000)); out.push(await go(.1, 5000)); out.push(await go(.19, 30000)); out.push(await go(.24, 30000)); out.push(await go(.1, 30000, 7)); Math.random = r0; Date.now = D; return out;
      });
      check(near.join('|') === 'talk|-|talk|-|-', '野外：20 秒里只有一次；太远不出声；掷到 24% 以外不出声', near);
      const part = await t.E(async () => { const r0 = Math.random; const seq = [0.1, 0.24, 0.26, 0.9], out = []; for (const x of seq) { Math.random = () => x; out.push(MonTalk.near('nibbler', () => ({ x: 200, y: 400 }), .5)); Math.random = r0; await new Promise(r => setTimeout(r, 200)); MonCry.stopAll(); MonTalk.hush(); } return out; });
      check(part.join() === 'true,true,false,false', '野外：要出声的时候，四次里一次改成说一句，别的照旧叫一声', part);
      await t.ctx.close();
    }

    // ================= C =================
    if (want('C')) {
      console.log('— C 话筒开着、朗读在念、要玩家开口：真的量');
      const t = await open({ mode: 'sr' }); check(await t.E(() => !!window.isSecureContext && !!navigator.mediaDevices), '页面能开话筒（假话筒，真的录音通道）'); await t.world();
      // 一直有怪兽想说话：每 40 毫秒从各处催一次（对战里、大地图、弹窗、野外叫声、喊疼）
      await t.E(() => { window.__push = setInterval(() => { const at = () => ({ x: 200, y: 380 }), w = ['battle', 'world', 'modal'][Math.floor(Math.random() * 3)]; MonTalk.say(['songlet', 'nibbler'][Math.random() < .5 ? 0 : 1], ['greet', 'hurt', 'happy'][Math.floor(Math.random() * 3)], { where: w, at, wait: Math.random() < .5 ? 4000 : 0 }); if (Math.random() < .3) MonTalk.near('emberpup', at, .8); }, 40); });
      await t.fight({ lv: 13 }); await t.menu(40000); await t.W(1200); await t.clear();
      const target = async text => t.E(text => { window.__hear.text = text || ''; }, text);
      let rounds = 0;
      for (let k = 0; k < 3; k++) {
        if (!await t.menu(40000)) break; await t.W(1500 + 400 * k);   // 选招的时候能说：让它说着，再进答题那一步
        await t.E(() => { const b = MonsterGame._b(); b.foeHp = 9999; b.hp[b.team[b.ti]] = 90; document.querySelector('#b-panel [data-act=bMove]').click(); });
        if (!await t.until(() => { const q = document.querySelector('#b-panel .mic'); return q && q.offsetWidth; }, null, 9000)) { console.log('    没有话筒：' + await t.E(() => document.querySelector('#b-panel').innerText.slice(0, 120))); break; }
        await t.W(900); await target(await t.E(() => { const b = MonsterGame._b(); return b.task && b.task.target; })); await t.E(() => document.querySelector('#b-panel .mic').click()); await t.W(1900); rounds++;
        await t.until(() => /def|menu/.test(document.querySelector('#battle').dataset.p), null, 25000); await t.W(700); await t.E(() => { const q = document.querySelector('#b-panel [data-act=bDef]:not([disabled])'); if (q) q.click(); });
      }
      const m = await t.E(() => window.__log), tk = m.tick, mic = tk.filter(x => x[2]), rd = tk.filter(x => x[3]), ask = tk.filter(x => x[5] === 'task' || x[5] === 'def'), on = tk.filter(x => x[1]);
      const opened = m.ev.filter(e => e[1] === 'mic').length;
      console.log('    取样 ' + tk.length + ' 次；话筒开了 ' + opened + ' 回、' + mic.length + ' 次取样开着；朗读在响 ' + rd.length + ' 次；答题 / 防守 ' + ask.length + ' 次；怪兽在响 ' + on.length + ' 次；放出来 ' + m.ev.filter(e => e[1] === 'talk').length + ' 句');
      check(rounds >= 2 && opened >= 2 && mic.length > 100 && on.length > 50, '量得到东西：话筒真的开过、怪兽真的说过', { rounds, opened, mic: mic.length, on: on.length });
      check(!mic.some(x => x[1]) && !mic.some(x => x[4]), '话筒开着的时候：怪兽一声没有、一个气泡没有', mic.filter(x => x[1] || x[4]).slice(0, 5));
      check(!ask.some((x, i) => x[1] && ask[i - 1] && ask[i - 1][1] && x[0] - ask[i - 1][0] < 30 && ask[i - 3] && ask[i - 3][1]) && !ask.some((x, i) => x[4] && ask[i - 3] && ask[i - 3][4] && ask[i - 3][5] === x[5] && x[0] - ask[i - 3][0] < 60), '答题、防守的那一步：怪兽不出声、不冒气泡（正在说的当场停）', ask.filter(x => x[1] || x[4]).slice(0, 5));
      { const rb = []; for (const x of rd) if (x[4]) { const l = rb[rb.length - 1]; if (l && x[0] - l[1] < 60) l[1] = x[0]; else rb.push([x[0], x[0]]); } console.log('    朗读在响时还有气泡的 ' + rd.filter(x => x[4]).length + ' 次，分 ' + rb.length + ' 段：' + rb.map(q => q[1] - q[0] + ' 毫秒').join('、')); check(rb.every(q => q[1] - q[0] < T.RULE.BEAT + 100), '朗读在念的时候：不冒新的气泡（刚说完的那个最多停完那一拍）', rb); }
      check(rd.length > 30 && !rd.some((x, i) => x[1] && i > 2 && rd[i - 1][1]), '朗读在念的时候：怪兽一声没有', [rd.length, rd.filter(x => x[1]).slice(0, 6)]);
      // 正说到一半：话筒一开、朗读一起，当场停，气泡当场收
      await t.E(() => { clearInterval(window.__push); MonCry.stopAll(); MonTalk.hush(); const b = MonsterGame._b(); if (b) { b.over = true; } const q = document.querySelector('#battle'); q.hidden = true; EchoGame.S && (EchoWorld._debug().E.RT.scr = 'world'); }); await t.W(300);
      const cut = how => t.E(async how => { MonCry.stopAll(); MonTalk.hush(); document.querySelector('#battle').dataset.p = ''; const r = await MonTalk.say('songlet', 'greet', { where: 'world', at: () => ({ x: 200, y: 400 }), wait: 3000 }); await new Promise(r => setTimeout(r, 200)); const n0 = document.querySelectorAll('.mt-b').length, E = EchoWorld._debug().E; let w; const t0 = performance.now(); if (how === 'mic') w = E.recognize(null, ['hello']); else E.say('Hello!'); await new Promise(r => setTimeout(r, 40)); const a = [r.spoken, n0, MonCry.talking, document.querySelectorAll('.mt-b').length]; const again = await MonTalk.say('nibbler', 'greet', { where: 'world', at: () => ({ x: 200, y: 400 }) }); if (w) { window.__hear.text = 'hello'; await w; } return a.concat(again.spoken); }, how);
      const c1 = await cut('mic'), c2 = await cut('say'); check(c1[0] && c1[1] === 1 && !c1[2] && c1[3] === 0 && !c1[4], '正说到一半开话筒：当场停、气泡当场收；这时候别的怪兽也开不了口', c1); check(c2[0] && c2[1] === 1 && !c2[2] && c2[3] === 0 && !c2[4], '正说到一半朗读起来：一样当场停', c2);
      // 看得见话筒就算「要玩家开口」：跟它说说话的弹窗里，有话筒时不出声
      await t.W(1500); const sh = await t.E(async () => { const E = EchoWorld._debug().E; E.S.settings.mode = 'sr'; MonsterGame.talkSheet(MonsterGame.lead().uid); await new Promise(r => setTimeout(r, 500)); const mic = !!document.querySelector('#modal .mic'), n = window.__log.ev.length; const r = await MonTalk.say('songlet', 'greet', { where: 'modal', at: () => ({ x: 200, y: 200 }) }); return [mic, MonTalk.shy(), r.ms, window.__log.ev.length - n]; }); check(sh[0] && sh[1] && !sh[2], '「跟它说说话」的弹窗：话筒摆在那儿，它就不出声', sh);
      await t.ctx.close();
    }

    // ================= D =================
    if (want('D')) {
      console.log('— D 没有录音、音效关掉');
      SRV.voice = false; SRV.asked.length = 0; let t = await open(); await t.world(); await t.quiet(); await t.warm(); await t.clear(); await t.fight(); await t.menu(); await t.W(900); const l = await t.log();
      check(l.length === 2 && l.every(e => e[1] === 'cry') && (await t.E(() => window.__log.tick.every(x => !x[4]))), '没下到录音：开场两只照旧各叫一声，一个气泡没有', l); check(SRV.asked.length <= 2 && !SRV.asked.some(u => u.endsWith('.ogg')), '没有录音就不去要录音（只问一次有没有表）', SRV.asked); await t.ctx.close(); SRV.voice = true;
      t = await open({ sfx: false }); await t.world(); await t.clear(); await t.fight(); await t.menu(); await t.W(900); check((await t.log()).length === 0 && (await t.E(() => window.__log.tick.every(x => !x[4]))), '音效关掉：不叫、不说、不冒字', await t.log()); await t.ctx.close();
    }

    // ================= E =================
    if (want('E')) {
      console.log('— E 气泡不出框、不压按钮和血条');
      const VPS = [[390, 844], [360, 640], [844, 390], [667, 375]], RUNS = [['en', 'zh'], ['en', 'es'], ['en', 'id'], ['en', 'ja'], ['en', 'pt'], ['en', 'zh-Hant'], ['en', 'en'], ['es', 'zh'], ['es', 'pt'], ['ja', 'zh'], ['ja', 'id'], ['zh', 'es'], ['zh', 'zh']];
      const look = t => t.E(() => { const R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, out = []; const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); };
        const inB = !document.querySelector('#battle').hidden, hard = [...document.querySelectorAll(inB ? '#battle .hpcard, #battle button, #battle .b-msg .bm, #b-panel .mv' : '#world .w-hud button, #world .w-ctrl button, #w-dlg button')].filter(vis);
        for (const e of document.querySelectorAll('.mt-b')) { const r = R(e), b = e.querySelector('b'), hid = getComputedStyle(e).visibility === 'hidden'; const hit = hid ? [] : hard.filter(h => { const q = R(h); return Math.min(q[2], r[2]) - Math.max(q[0], r[0]) > .5 && Math.min(q[3], r[3]) - Math.max(q[1], r[1]) > .5; }).map(h => h.className + ' ' + h.innerText.slice(0, 20)); out.push({ r: r.map(Math.round), in: r[0] >= 0 && r[1] >= 0 && r[2] <= innerWidth && r[3] <= innerHeight, hid, hit, over: [...e.querySelectorAll('b,small')].some(x => !x.hidden && (x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > r[2] || x.getBoundingClientRect().bottom > r[3])), txt: b.textContent, s: (e.querySelector('small') || {}).textContent || '', px: parseFloat(getComputedStyle(b).fontSize) }); } return out; });
      // 界面和学的是同一门：没有意思那行。只有「学中文、中文界面」在新教学里意思出英文（teach/app.js 的 meanLang），气泡跟着它
      const meanOk = (c, ui, s) => (c === 'zh' && T.same(c, ui) ? /^[\x20-\x7e…’]+$/.test(s) : T.same(c, ui) ? !s : !!s);
      {   // 弹出来的那 0.2 秒也在原地：不从别处飞过来
        const t = await open(); await t.world(); await t.quiet(); const far = await t.E(async () => { MonCry.stopAll(); MonTalk.hush(); const c = []; const go = MonTalk.say('songlet', 'greet', { where: 'world', at: () => ({ x: 250, y: 600 }), wait: 5000 }); const t0 = performance.now(); while (performance.now() - t0 < 12000 && c.length < 40) { await new Promise(requestAnimationFrame); const e = document.querySelector('.mt-b'); if (e) { const r = e.getBoundingClientRect(); c.push([(r.left + r.right) / 2, (r.top + r.bottom) / 2]); } } await go; const z = c[c.length - 1]; return { n: c.length, d: Math.max(...c.map(q => Math.hypot(q[0] - z[0], q[1] - z[1]))) }; });
        check(far.n === 40 && far.d < 3, '气泡就在头上弹出来，不从别处飞过来', far); await t.ctx.close();
      }
      const zhLn = JSON.parse(fs.readFileSync(path.join(OUT, 'zh', 'lines.json'), 'utf8'));
      let n = 0, hidden = 0; const bad = [], tE = Date.now();
      for (const [c, ui] of RUNS) {
        const t = await open({ course: c, ui }); await t.world();
        // 大地图：头在画面各处
        for (const vp of VPS) { await t.p.setViewportSize({ width: vp[0], height: vp[1] }); await t.W(120); for (const [fx, fy] of [[.5, .55], [.06, .3], [.95, .5]]) { await t.E(async ([x, y, k]) => { MonCry.stopAll(); MonTalk.hush(); await MonTalk.say('songlet', k, { where: 'world', at: () => ({ x, y }), wait: 5000 }); }, [vp[0] * fx, vp[1] * fy, n % 2 ? 'greet' : 'happy']); await t.W(150); const r = await look(t); n += r.length; hidden += r.filter(x => x.hid).length; if (!r.length || r.some(x => !x.in || x.hit.length || x.over || !meanOk(c, ui, x.s))) bad.push([c, ui, vp, r]); } }
        if (c === 'zh' && ui === 'es' && zhLn.songlet.greet1.py) {
          const rt = on => t.E(async on => { EchoGame.S.settings.ruby = on; MonCry.stopAll(); MonTalk.hush(); await MonTalk.say('songlet', 'greet', { where: 'world', at: () => ({ x: 195, y: 420 }), wait: 5000 }); const b = document.querySelector('.mt-b b'), rs = [...b.querySelectorAll('rt')].map(x => x.textContent); b.querySelectorAll('ruby').forEach(x => x.remove()); return { rs, left: (b.textContent.match(/[\u3400-\u9fff]/g) || []).length, line: document.querySelector('.mt-b').dataset.k }; }, on);
          const a = await rt(true), b = await rt(false); check(!a.left && a.rs.join(' ') === zhLn.songlet[a.line].py && !b.rs.length && b.left > 0, '学中文：气泡里每个字都有拼音；关了「读音」就不标', [a, b]); await t.E(() => { EchoGame.S.settings.ruby = true; });
        }
        await t.E(() => { MonCry.stopAll(); MonTalk.hush(); }); await t.p.setViewportSize({ width: 390, height: 844 }); await t.fight(); if (!await t.menu(30000)) { bad.push([c, ui, '没到选招']); await t.ctx.close(); continue; } await t.W(500);
        for (const vp of VPS) { await t.p.setViewportSize({ width: vp[0], height: vp[1] }); await t.W(250); for (const k of ['greet', 'hurt', 'happy']) { await t.E(async k => { MonCry.stopAll(); MonTalk.hush(); const el = s => () => { const r = document.querySelector('#b-' + s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .1, box: [r.left, r.top, r.right, r.bottom] }; }; await MonTalk.say('nibbler', k, { where: 'battle', key: 'foe', at: el('foe'), wait: 5000 }); MonTalk.say('songlet', k, { where: 'battle', key: 'me', at: el('me'), wait: 3000 }); }, k); if (k === 'greet') await t.until(() => document.querySelectorAll('.mt-b').length === 2, null, 2500); await t.W(170); const r = await look(t); n += r.length; hidden += r.filter(x => x.hid).length; if (!r.length || (k === 'greet' && r.length !== 2) || r.some(x => !x.in || x.hit.length || x.over || !meanOk(c, ui, x.s))) bad.push([c, ui, vp, k, r]); } }
        await t.ctx.close();
      }
      check(!bad.length, '学 ' + new Set(RUNS.map(r => r[0])).size + ' 种语言 × ' + new Set(RUNS.map(r => r[1])).size + ' 种界面语言 × 四种屏幕：' + n + ' 个气泡都在框里、没压按钮和血条、字没被切；意思那行该有的有、该没有的没有', bad.length + ' 处：' + bad.map(b => b.map(x => (Array.isArray(x) && x[0] && x[0].r ? x.map(q => [q.r, q.in ? '' : '出框', q.hit, q.over ? '切字' : '', q.txt, q.s].join(' ')).join(' ; ') : Array.isArray(x) && !x.length ? '没有气泡' : String(x))).join(' ')).join(' ‖ ')); console.log('    用时 ' + Math.round((Date.now() - tE) / 1000) + ' 秒');
      check(hidden <= n * .05, '几乎都有地方放：找不到地方而没冒出来的 ' + hidden + ' / ' + n);
    }

    // ================= G =================
    if (want('G')) {
      console.log('— G 每个地方各走一次');
      const said = (who, mood, ms) => [([w, m]) => window.__log.ev.some(e => e[1] === 'talk' && e[2].startsWith(w + '/' + m)), [who, mood], ms || 15000], click = (t, act, d) => t.E(([a, d]) => { const b = document.createElement('button'); b.dataset.act = a; Object.assign(b.dataset, d || {}); document.body.appendChild(b); b.click(); b.remove(); }, [act, d]);
      const over = t => t.E(() => { const e = [...document.querySelectorAll('.mt-b')].find(e => getComputedStyle(e).visibility !== 'hidden'); if (!e) return null; const r = e.getBoundingClientRect(), q = document.querySelector('#modal:not([hidden]) .sum-pic, #modal:not([hidden]) .evo-new, #b-panel .b-result .big'), z = q && q.getBoundingClientRect(); return { m: e.dataset.m, k: e.dataset.k, tag: e.tagName, top: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) ? 1 : 0, in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, far: z ? Math.round(Math.hypot(Math.max(z.left - r.right, r.left - z.right, 0), Math.max(z.top - r.bottom, r.top - z.bottom, 0))) : null }; });
      let t = await open(); await t.world();
      // 收服
      await t.fight(); await t.menu(); await t.W(3200); await t.E(() => { const b = MonsterGame._b(); b.foeHp = 1; window.__rnd = Math.random; }); await t.clear(); await click(t, 'bCatch', { ball: 'ball' });
      await t.until(() => { const q = document.querySelector('[data-act=bRate][data-v="2"]'); return q && q.offsetWidth; }); await t.E(() => { Math.random = () => .001; document.querySelector('[data-act=bRate][data-v="2"]').click(); });
      const c0 = await t.until(...said('nibbler', 'happy', 25000)); await t.W(260); let q = await over(t); await t.E(() => { Math.random = window.__rnd; }); check(c0 && q && q.m === 'nibbler' && q.in, '收服：旁白念完，刚收下的那只说一句开心的', [c0, q, await t.log()]);
      check((await t.log()).filter(e => e[1] === 'talk').length === 1, '收服的那次，自己那只不抢着说', await t.log());
      await t.W(1500); await click(t, 'bEnd'); await t.W(1200); for (let i = 0; i < 6 && await t.E(() => !document.querySelector('#modal').hidden); i++) { await t.E(() => { const b = document.querySelector('#sheet [data-act=mNickNo], #sheet [data-act=close], #sheet .btn.ghost, #sheet .btn'); if (b) b.click(); }); await t.W(400); }
      // 长大
      await t.clear(); await t.E(() => { const m = EchoGame.S.mon.box[0]; m.sp = 'emberpup'; m.lv = 15; delete m.noEvo; }); await click(t, 'mEvoNow', { u: 'u0' });
      const e0 = await t.until(...said('blazehound', 'greet', 25000)); await t.W(260); q = await over(t); check(e0 && q && q.m === 'blazehound' && q.in && q.tag === 'DIV', '长大：变完以后新样子说一句打招呼的', [e0, q, await t.log()]);
      await t.W(1800); await t.E(() => { const b = document.querySelector('#evo-ok') || document.querySelector('#sheet [data-act=close]'); if (b) b.click(); }); await t.W(900); for (let i = 0; i < 6 && await t.E(() => !document.querySelector('#modal').hidden); i++) { await t.E(() => { const b = document.querySelector('#sheet [data-act=mForget][data-k="-1"], #sheet [data-act=close], #sheet .btn'); if (b) b.click(); }); await t.W(400); }
      // 跟它说说话：念完那句它才应；今天说过了再点开，它打个招呼
      await t.clear(); await t.E(() => MonsterGame.talkSheet('u0')); await t.W(2600); check((await t.log()).length === 0, '跟它说说话：该人说的时候它不出声', await t.log()); await click(t, 'mTalkGo');
      const s0 = await t.until(...said('blazehound', 'happy')); await t.W(260); q = await over(t); check(s0 && q && q.m === 'blazehound' && q.in, '跟它说说话：说完了它应一句开心的，字冒在图旁边', [s0, q, await t.log()]);
      await t.W(1500); await t.clear(); await t.E(() => MonsterGame.talkSheet('u0')); check(await t.until(...said('blazehound', 'greet', 6000)), '今天说过了再点开：打个招呼', await t.log()); await t.E(() => { const b = document.querySelector('#sheet [data-act=close]'); if (b) b.click(); }); await t.W(1500);
      // 喂东西
      await t.E(() => { const d = EchoWorld._debug(); const go = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(([x, y]) => { const c = (d.M.grid[d.PL.y + y] || [])[d.PL.x + x]; return c && EchoMaps.WALK.includes(c) && !d.M.npcs.some(n => n.x === d.PL.x + x && n.y === d.PL.y + y); }); d.FL.x = d.FL.fx = d.PL.x + go[0]; d.FL.y = d.FL.fy = d.PL.y + go[1]; EchoGame.S.settings.finds = true; const w = EchoGame.S.world; w.finds = Object.assign({ s: 1, d: d.E.dayStr(), got: [], c: 0, n: { apple: 1 }, g: [], hb: 1, fed: {}, gave: [] }, { has: { apple: 3 } }); });
      await t.clear(); await click(t, 'fdFeed', { k: 'apple' }); const f0 = await t.until(...said('blazehound', 'happy')); await t.W(260); q = await over(t); check(f0 && q && q.m === 'blazehound' && q.in && q.tag === 'BUTTON', '喂东西：上面那句念完，它说一句开心的，冒在地图上它的头上', [f0, q, await t.log()]);
      await t.ctx.close();
      // 怪兽的家（要新教学开着）：走到跟前打招呼；三句说完答应跟你走，再说一句开心的
      t = await open({ teach: true, home: true }); await t.world();
      await t.E(async () => { const s = EchoGame.S, T = EchoTeach; await EchoHomes.load(); s.teach.done = Object.fromEntries(T.course.lessons.map(x => [x.id, { a: 1, b: 1 }])); s.mon.badges = Object.fromEntries([...Array(13).keys()].map(i => [i, 1])); s.world.homes = {}; ['book', 'chat', 'streak', 'recall'].forEach(k => { s.world.flags['s:ml:' + k] = 1; }); [...Array(13).keys()].forEach(i => { s.world.flags['s:ch' + i] = 1; }); ['c5intro', 'rival2', 'rival3'].forEach(k => { s.world.flags['s:' + k] = 1; });   // 第一次进这座岛的剧情看过了
         await EchoWorld._debug().goMap('t5', 'start'); }); await t.W(800);
      const shut = async () => { for (let i = 0; i < 40 && await t.E(() => { const d = EchoWorld._debug(); return !!d.dlg || d.busy; }); i++) { await t.E(() => { const q = document.querySelectorAll('#w-dlg [data-act=wPick]'), b = q.length ? q[q.length - 1] : document.querySelector('#world [data-act=wA]'); if (b) b.click(); }); await t.W(180); } }; await shut();
      await t.E(() => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.hm && q.hm.id === 'cheerpuff'), ok = (x, y) => { const c = (d.M.grid[y] || [])[x]; return c && EchoMaps.WALK.includes(c) && !d.M.npcs.some(k => k.x === x && k.y === y); }, s = [[0, 1, 'up'], [0, -1, 'down'], [1, 0, 'left'], [-1, 0, 'right']].find(a => ok(n.x + a[0], n.y + a[1])); d.M.npcs.forEach(k => { k.sight = 0; }); d.PL.x = d.PL.fx = n.x + s[0]; d.PL.y = d.PL.fy = n.y + s[1]; d.PL.dir = s[2]; d.PL.moving = false; }); await t.W(600);
      for (let i = 0; i < 6; i++) { await shut(); await t.W(500); if (!(await t.E(() => { const d = EchoWorld._debug(); return !!d.dlg || d.busy; }))) break; }
      await t.clear(); await t.E(() => document.querySelector('#world [data-act=wA]').click()); const h0 = await t.until(...said('cheerpuff', 'greet', 6000)); await t.W(260); q = await over(t); check(h0 && q && q.m === 'cheerpuff' && q.in, '怪兽的家：走到跟前，它打个招呼，字冒在头上', [h0, q, await t.log()]);
      // 说话框开着、顶上那排按钮变透明了：矮的横屏里气泡也在头上面，不压它的脸；课文还念得出来（homes.js 里念课文的 voice 没被盖掉）
      await t.p.setViewportSize({ width: 874, height: 402 }); await t.W(900); const face = await t.E(async () => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.hm && q.hm.id === 'cheerpuff'); MonCry.stopAll(); MonTalk.hush(); await MonTalk.say('cheerpuff', 'greet', { where: 'world', at: () => ({ x: 460, y: 136, box: [430, 126, 490, 170] }), wait: 6000 }); await new Promise(r => setTimeout(r, 400)); const e = document.querySelector('.mt-b'), r = e && e.getBoundingClientRect(); return { dlg: !!d.dlg, hud: getComputedStyle(document.querySelector('#world .w-hud')).opacity, r: r && [r.left, r.top, r.right, r.bottom].map(Math.round), side: e && e.dataset.t }; });
      check(face.dlg && face.hud === '0' && face.r && face.r[3] <= 137 && face.side === 'd', '怪兽的家：矮的横屏里，说话框开着，气泡在头顶上、不压脸', face); await t.p.setViewportSize({ width: 390, height: 844 }); await t.W(500);
      await t.clear(); await t.E(() => { const E = EchoWorld._debug().E; E.speakMode = () => 'sr'; E.recognize = async () => ({ alts: [window.__want] }); });
      for (let i = 0; i < 90 && !(await t.E(() => window.__log.ev.some(e => /cheerpuff\/happy/.test(e[2])))); i++) {
        await t.E(() => { const d = EchoWorld._debug().dlg; if (!d || d.typing) return; const g = d.pages[d.i] || {}; if (g.kind === 'choice') { const b = document.querySelector('#w-dlg [data-act=wPick][data-i="0"]'); if (b) b.click(); } else if (g.kind === 'speak') { window.__want = g.target; const m = document.querySelector('#w-mic') || document.querySelector('#w-dlg [data-act=wSelfDone]'); if (m) m.click(); } else if (g.kind === 'custom') { const b = document.querySelector('#w-dlg [data-hm]:not([disabled])'); if (b) b.click(); } else if (!window.__hold) { window.__hold = 1; setTimeout(() => { window.__hold = 0; }, 900); const b = document.querySelector('#world [data-act=wA]'); if (b) b.click(); } }); await t.W(400);
      }
      const hl = await t.log(); check(hl.some(e => /cheerpuff\/happy/.test(e[2])), '怪兽的家：三句说完、答应跟你走，说一句开心的', hl); await t.ctx.close();
    }

    // ================= F =================
    if (want('F')) {
      console.log('— F 课程包');
      const V1 = '20261220.1', V2 = '20261225.1', V3 = '20261226.1', mk = (ver, mon) => PB.build(PB.args(['--lang', 'en', '--ver', ver, '--only', '20', '--bundle', '40000', '--core', '60000', '--out', PACKS, '--quiet'].concat(mon ? ['--mon', path.join(OUT, 'en')] : []))), cat = () => { PB.catalog(PB.args(['--catalog', '--out', PACKS])); return fs.readFileSync(path.join(PACKS, 'catalog.json'), 'utf8'); };
      mk(V1, false); const C1 = cat(); mk(V2, true); const C2 = cat(); mk(V3, false); const C3 = cat(); const man = v => JSON.parse(fs.readFileSync(path.join(PACKS, 'en', v, 'manifest.json'), 'utf8'));
      check(!man(V1).files.some(f => f.kind === 'mon') && man(V2).files.some(f => f.kind === 'mon') && man(V2).files.every(f => f.kind !== 'mon' || !f.core) && spawnSync(process.execPath, ['tools/pack/check.js', path.join(PACKS, 'en', V2)], { cwd: ROOT }).status === 0, '打包：加了 --mon 才有怪兽台词，不算「先下要紧的」；核对工具认得', man(V2).files.map(f => [f.name, f.kind, f.core]));
      SRV.cat = C1; SRV.asked.length = 0; const t = await open({ init: 'window.ECHO_PACKS_URL="/packs";' }), st = (s, ms) => t.until(s => EchoPacks.info('en').state === s && !EchoPacks.info('en').busy, s, ms || 30000);
      const ver = () => t.E(() => EchoPacks.info('en').ver); const say = () => t.E(async () => { MonCry.stopAll(); MonTalk.hush(); const n = window.__log.ev.length, r = await MonTalk.say('songlet', 'greet', { where: 'world', at: () => ({ x: 200, y: 400 }) }); await new Promise(r => setTimeout(r, 150)); const e = document.querySelector('.mt-b'); return { spoken: r.spoken, ms: r.ms, b: e ? e.innerText.replace(/\n+/g, ' | ') : '', cry: window.__log.ev.slice(n).filter(x => x[1] === 'cry').length }; });
      check(await t.E(() => EchoPacks.on), '课程包模式开着'); await t.E(() => { EchoPacks.install('en'); }); check(await st('full'), '老的包（没有怪兽台词）装得上', await t.E(() => EchoPacks.info('en')));
      await t.world(); const a = await say(); check(!a.spoken && a.ms > 0 && a.cry === 1 && !a.b && (await t.E(() => EchoPacks.mon('songlet'))) === null, '老的包：照旧叫一声，不冒字，不报错', a);
      SRV.cat = C2; await t.E(async () => { await EchoPacks.catalog(true); EchoPacks.install('en'); }); check(await t.until(v => EchoPacks.info('en').ver === v && EchoPacks.info('en').state === 'full' && !EchoPacks.info('en').busy, V2, 40000), '更新成带怪兽台词的包', [await ver(), await t.E(() => EchoPacks.info('en'))]);
      const b = await say(); check(b.spoken && b.b.length > 5 && b.cry === 0, '新的包：不用重开游戏就能说，字也从包里来', b); const clip = await t.E(async () => { const x = await EchoPacks.monClip('songlet', 'greet1'); return x && x.byteLength; }); check(clip === fs.statSync(path.join(OUT, 'en', 'songlet', 'greet1.ogg')).size, '包里的录音和原来的一样大', clip); check(!SRV.asked.length, '课程包模式不去要 assets/voice-mon', SRV.asked);
      SRV.cat = C3; await t.E(async () => { await EchoPacks.catalog(true); EchoPacks.install('en'); }); await t.until(v => EchoPacks.info('en').ver === v && EchoPacks.info('en').state === 'full' && !EchoPacks.info('en').busy, V3, 40000);
      const c = await say(); check(!c.spoken && c.ms > 0 && !c.b, '换成没有怪兽台词的版本：删干净，又变回叫一声', [await ver(), c]);
      await t.ctx.close();
    }
  } finally { await browser.close(); server.close(); fs.rmSync(TMP, { recursive: true, force: true }); }
  check(!errs.length, '页面没有报错', errs.slice(0, 5));
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (x) { /* 忽略 */ } process.exit(1); });
