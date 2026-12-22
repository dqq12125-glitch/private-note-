// 运行 node tests/mon-cry.test.js。用本机 ffmpeg 解码，复用战斗音效量具。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const index = JSON.parse(read('assets/cry/index.json'));

function registration() {
  for (const html of ['index.html', 'tools/fx.html', 'tools/battle/live.html']) {
    const source = read(html), prefix = source.match(/src="([^"]*)battle-sfx\.js"/)[1];
    assert(source.includes('src="' + prefix + 'mon-cry.js"'), html);
  }
  for (const file of ['ios/scripts/copy-web.mjs', 'android/app/build.gradle']) {
    for (const name of ['mon-cry.js', 'assets/cry/index.json', 'assets/**', '*.js']) assert(read(file).includes("'" + name + "'"), file + ' ' + name);
  }
  for (const file of ['tools/test-all.js', 'package.json']) assert(read(file).includes('tests/mon-cry.test.js'));
  for (const id of 'songlet nibbler zappy drizzle cliffgiant mistlet blazehound skydragon'.split(' ')) assert(index[id], id);
  assert.deepEqual(fs.readdirSync(path.join(root, 'assets/cry')).filter(n => n.endsWith('.ogg')).sort(),
    Object.keys(index).map(id => id + '.ogg').sort());
  console.log('✓ 入口、打包、测试和叫声索引');
}

async function playback() {
  let stopped = 0, throwOnStop = false;
  const starts = [], requests = [], state = { duck: 0, hold: 0 };
  const music = { state: () => state, hold: on => state.hold += on ? 1 : -1, duck: on => state.duck += on ? 1 : -1 };
  const settings = { sfx: true };
  const ctx = {
    state: 'running',
    decodeAudioData: async () => ({}),
    createGain: () => ({ gain: {}, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      playbackRate: {}, connect(g) { this.g = g; }, disconnect() {},
      start(at, offset, duration) { starts.push({ offset, duration, rate: this.playbackRate.value, volume: this.g.gain.value }); },
      stop() { stopped++; if (throwOnStop) throw Error('模拟旧版 WebKit 停止失败'); }
    })
  };
  const document = { addEventListener() {} };
  const clips = { ...index };
  const fetch = async url => {
    requests.push(url);
    return { json: () => clips, arrayBuffer: () => ({}) };
  };
  let now = 100000;
  function install(search = '', opus = true, webdriver = false) {
    const window = { EchoMusic: { ...music }, EchoGame: { S: { settings }, sfxContext: () => ctx } };
    class Audio {
      canPlayType(type) { return opus && type === 'audio/ogg; codecs="opus"' ? 'probably' : ''; }
    }
    const env = { window, document, Audio, location: { protocol: 'http:', search },
      setTimeout, clearTimeout, fetch, Date: { now: () => now }, Math: Object.assign(Object.create(Math), { random: () => 0 }) };
    if (webdriver) env.navigator = { webdriver };
    vm.runInNewContext(read('mon-cry.js'), env);
    return window;
  }
  const robot = install('?sfx=10', true, true).MonCry;
  assert.equal(robot.enabled, false);
  assert.equal(await robot.play('songlet'), 0);
  const unsupported = install('', false).MonCry;
  unsupported.enabled = true;
  assert.equal(await unsupported.play('songlet'), 0);
  assert.equal(requests.length, 0);
  const optIn = install('?test=1&sfx=1', true, true).MonCry;
  assert(optIn.enabled && await optIn.play('songlet') > 0);
  optIn.stopAll();
  requests.length = starts.length = stopped = 0;
  const { MonCry, EchoMusic } = install();
  const { play, nearby, stopAll } = MonCry;
  MonCry.enabled = false;
  assert.equal(await play('songlet'), 0);
  MonCry.enabled = true;
  assert.equal(await play('missing', 'happy'), 0);
  assert.deepEqual(requests, ['assets/cry/index.json']);
  for (const key of ['hold', 'duck']) {
    EchoMusic[key](true);
    assert.equal(await play('songlet'), 0);
    EchoMusic[key](false);
  }
  settings.sfx = false;
  assert.equal(await play('songlet'), 0);
  settings.sfx = true;
  assert.equal(starts.length, 0);
  await Promise.all(['cry', 'hurt', 'happy'].map(k => play('songlet', k)));
  assert.equal(starts.length, 2);
  assert.equal(starts[1].offset, index.songlet.hurt[0] / 1000);
  assert.equal(requests.length, 2);
  throwOnStop = true;
  assert.equal(EchoMusic.duck(true), 1);
  assert.equal(stopped, 2);
  const later = play('songlet', 'happy', { wait: true });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(starts.length, 2);
  EchoMusic.duck(false);
  assert(await later > 0);
  assert.equal(starts[2].offset, index.songlet.happy[0] / 1000);
  let decode;
  ctx.decodeAudioData = () => new Promise(resolve => { decode = resolve; });
  const loading = play('nibbler');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(EchoMusic.hold(true), 1);
  assert.equal(stopped, 3);
  throwOnStop = false;
  EchoMusic.hold(false);
  decode({});
  assert.equal(await loading, 0);
  await play('songlet', 'faint');
  assert(starts.at(-1).rate < 1 && starts.at(-1).offset === index.songlet.cry[0] / 1000);
  stopAll();
  const count = starts.length;
  for (const [elapsed, distance] of [[0, 5], [19999, 1], [1, 1]]) {
    now += elapsed;
    nearby('songlet', 'a', distance);
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.equal(starts.length, count + 2);
  assert(starts.at(-1).volume > starts[count].volume);
  console.log('✓ 缺录音、开麦、朗读、音效开关、并发、分段、倒下、野外距离与冷却');
  stopAll();
  ctx.decodeAudioData = (bytes, ok, no) => no(Error('不支持解码'));
  assert.equal(await play('zappy'), 0);
  ctx.decodeAudioData = () => Promise.reject(Error('解码失败'));
  assert.equal(await play('drizzle'), 0);
  ctx.decodeAudioData = () => {};
  assert.equal(await play('mistlet'), 0);
  // 只回调的版本也能播放。填满缓存后重放第一只，应当淘汰第二只。
  ctx.decodeAudioData = (bytes, ok) => { ok({}); };
  const fresh = install().MonCry;
  for (const i of [...Array(12).keys(), 0, 12, 0, 1]) {
    clips['test' + i] = index.songlet;
    assert(await fresh.play('test' + i) > 0);
    fresh.stopAll();
  }
  const downloads = id => requests.filter(url => url === 'assets/cry/' + id + '.ogg').length;
  assert.equal(downloads('test0'), 1);
  assert.equal(downloads('test1'), 2);
  for (const id of ['zappy', 'drizzle', 'mistlet']) {
    assert.equal(await play(id, 'hurt'), 0);
    assert.equal(downloads(id), 1);
  }
  // iPhone 来电时声音设备是 interrupted，不能占着位子假装在响
  const count2 = starts.length;
  for (const bad of ['interrupted', 'suspended', 'closed']) {
    ctx.state = bad;
    assert.equal(await fresh.play('test1'), 0);
  }
  ctx.state = 'running';
  assert.equal(starts.length, count2);
  assert(await fresh.play('test1') > 0);
  console.log('✓ 自动化静音、Opus 检测、停止异常、双路解码、超时、失败记忆和播放顺序淘汰');
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// 一套可以单独摆弄的环境：files 里有的地址才给，late 是每个文件下载要多久。时间是真的
function lab({ files = {}, late = {}, webdriver = false, search = '', sfx = true } = {}) {
  const log = { requests: [], starts: [], stops: 0, sources: [] }, state = { duck: 0, hold: 0 };
  const music = { state: () => ({ ...state }), hold: on => { state.hold = Math.max(0, state.hold + (on ? 1 : -1)); }, duck: on => { state.duck = Math.max(0, state.duck + (on ? 1 : -1)); } };
  const listeners = {};
  const ctx = {
    state: 'running',
    decodeAudioData: async bytes => { if (bytes.broken) throw Error('解码失败'); return { url: bytes.url }; },
    createGain: () => ({ gain: {}, connect() {}, disconnect() {} }),
    createBufferSource: () => ({ playbackRate: {}, connect() {}, disconnect() {},
      start(...a) { log.starts.push(this.buffer.url); log.sources.push(this); }, stop() { log.stops++; } })
  };
  const document = { hidden: false, addEventListener: (k, f) => { listeners[k] = f; } };
  const settings = { sfx };
  const window = { EchoMusic: music, EchoGame: { S: { settings }, sfxContext: () => ctx } };
  const fetch = async url => {
    log.requests.push(url);
    await wait(late[url] || 0);
    if (!(url in files)) throw Error('404 ' + url);
    return { json: () => files[url], arrayBuffer: () => ({ url, broken: files[url] === 'broken' }) };
  };
  class Audio { canPlayType() { return 'probably'; } }
  vm.runInNewContext(read('mon-cry.js'), { window, document, Audio, fetch, setTimeout, clearTimeout, Date, navigator: { webdriver }, location: { protocol: 'http:', search } });
  const hide = on => { document.hidden = on; listeners.visibilitychange(); };
  return { log, state, ctx, settings, music, hide, mon: window.MonCry, times: url => log.requests.filter(u => u === url).length };
}
const CRY = 'assets/cry/', VOICE = 'assets/voice-mon/';
const spans = { cry: [0, 500], hurt: [500, 750], happy: [750, 1200] };
const cryFiles = { [CRY + 'index.json']: { songlet: spans, zappy: spans }, [CRY + 'songlet.ogg']: 'ok', [CRY + 'zappy.ogg']: 'ok' };

async function repeats() {
  let L = lab({ files: cryFiles, late: { [CRY + 'songlet.ogg']: 1300 } });
  assert.equal(await L.mon.play('songlet'), 0);          // 来得太晚，这次不放
  assert.equal(await L.mon.play('songlet'), 500);        // 但留着，下次直接能放
  assert.equal(L.times(CRY + 'songlet.ogg'), 1);
  L = lab({ files: { [CRY + 'songlet.ogg']: 'ok' } });   // 索引读不到
  for (let i = 0; i < 3; i++) assert.equal(await L.mon.play('songlet'), 0);
  assert.deepEqual(L.log.requests, [CRY + 'index.json']);
  // wait 是数字：等得到就放，等不到就算了
  L = lab({ files: cryFiles });
  L.music.duck(true);
  const soon = L.mon.play('songlet', 'hurt', { wait: 600 }), never = L.mon.play('zappy', 'hurt', { wait: 100 });
  await wait(200);
  L.music.duck(false);
  assert.equal(await never, 0);
  assert.equal(await soon, 250);
  // 一只下场，只取消它自己的
  L.music.duck(true);
  const gone = L.mon.play('songlet', 'cry', { wait: true }), stay = L.mon.play('zappy', 'cry', { wait: true });
  L.mon.leave('songlet');
  L.music.duck(false);
  assert.equal(await gone, 0);
  assert.equal(await stay, 500);
  console.log('✓ 晚到的叫声不重下、索引失败只问一次、按毫秒等、下场取消');
}

async function speech() {
  const url = (lang, mon, line) => VOICE + lang + '/' + mon + '/' + line + '.ogg';
  const files = { ...cryFiles, [VOICE + 'es/index.json']: { songlet: { hi: 900, bye: 800, bad: 700, gone: 600 }, zappy: { hi: 1000 }, drizzle: { bad: 700 } },
    [url('es', 'songlet', 'hi')]: 'ok', [url('es', 'songlet', 'bye')]: 'ok', [url('es', 'songlet', 'bad')]: 'broken', [url('es', 'zappy', 'hi')]: 'ok' };
  const same = (got, ms, spoken, why) => assert.deepEqual({ ...got }, { ms, spoken }, why);
  const es = { lang: 'es' }, wt = { lang: 'es', wait: true };

  // 自动化测试里不出声、不请求。?sfx=1 才放
  let L = lab({ files, webdriver: true });
  same(await L.mon.speak('songlet', 'hi', es), 0, false);
  assert.equal(L.log.requests.length, 0);
  L = lab({ files, webdriver: true, search: '?sfx=1' });
  same(await L.mon.speak('songlet', 'hi', es), 900, true);

  // 压低配乐，但不掐掉自己；说完配乐回来
  L = lab({ files });
  same(await L.mon.speak('songlet', 'hi', es), 900, true);
  assert.deepEqual([L.state.duck, L.log.stops], [1, 0]);
  assert.deepEqual(L.log.starts, [url('es', 'songlet', 'hi')]);
  // 正在说：别的台词、叫声都不插嘴
  same(await L.mon.speak('zappy', 'hi', es), 0, false);
  assert.equal(await L.mon.play('zappy'), 0);
  // 排队的两句一句一句来
  const a = L.mon.speak('zappy', 'hi', wt), b = L.mon.speak('songlet', 'bye', wt);
  await wait(120);
  assert.equal(L.log.starts.length, 1);
  L.log.sources[0].onended();
  await wait(120);
  assert.deepEqual([L.log.starts.length, L.state.duck], [2, 1]);
  L.log.sources[1].onended();
  same(await a, 1000, true); same(await b, 800, true);
  L.log.sources[2].onended();
  assert.equal(L.state.duck, 0);
  // 同一刻一起来的（还没下载过）也只有一句
  L = lab({ files });
  await Promise.all([L.mon.speak('songlet', 'hi', es), L.mon.speak('zappy', 'hi', es)]);
  assert.deepEqual([L.log.starts.length, L.state.duck], [1, 1]);
  L.mon.stopAll();
  assert.equal(L.state.duck, 0);
  // 开口时收掉还在响的叫声
  assert(await L.mon.play('zappy') > 0);
  const before = L.log.stops;
  same(await L.mon.speak('songlet', 'hi', es), 900, true);
  assert.equal(L.log.stops, before + 1);

  // 开麦、老师朗读、切后台、下场：当场掐掉，压低的计数还回去
  const cuts = { hold: () => L.music.hold(true), duck: () => L.music.duck(true), hide: () => L.hide(true), leave: () => L.mon.leave('songlet') };
  for (const [name, cut] of Object.entries(cuts)) {
    L = lab({ files });
    same(await L.mon.speak('songlet', 'hi', es), 900, true, name);
    L.mon.leave('zappy');
    assert.equal(L.log.stops, 0, '别的怪兽下场不影响');
    cut();
    assert.deepEqual([L.log.stops, L.state.duck], [1, name === 'duck' ? 1 : 0], name);
    // 排队、下载途中也一样取消，而且不改放叫声
    L = lab({ files, late: { [url('es', 'songlet', 'hi')]: 80 } });
    const loading = L.mon.speak('songlet', 'hi', wt);
    await wait(30);
    cut();
    same(await loading, 0, false, name);
    assert.equal(L.log.starts.length, 0, name);
  }
  // 录音中绝不开口，也不请求
  L = lab({ files });
  L.music.hold(true);
  same(await L.mon.speak('songlet', 'hi', wt), 0, false);
  same(await L.mon.speak('songlet', 'none', wt), 0, false);
  assert.equal(L.log.requests.length, 0);
  L = lab({ files, sfx: false });
  same(await L.mon.speak('songlet', 'hi', es), 0, false);

  // 没录音：放叫声。没有索引时一条录音都不请求，索引一种语言只问一次
  L = lab({ files });
  for (const [mon, line, lang] of [['songlet', 'hi', 'ja'], ['songlet', 'hi', 'ja'], ['songlet', 'none', 'es'], ['songlet', 'constructor', 'es'], ['songlet', 'hi', undefined], ['songlet', 'hi', '../x']]) {
    same(await L.mon.speak(mon, line, { lang }), 500, false, mon + line + lang);
    L.mon.stopAll();
  }
  assert.deepEqual(L.log.requests.filter(u => u.startsWith(VOICE)), [VOICE + 'ja/index.json', VOICE + 'es/index.json']);
  assert.equal(L.state.duck, 0);
  // 录音坏了、文件不见了：也放叫声，坏的只下一次。叫声也没有就安静
  for (const line of ['bad', 'bad', 'gone', 'gone']) { same(await L.mon.speak('songlet', line, es), 500, false, line); L.mon.stopAll(); }
  assert.deepEqual([L.times(url('es', 'songlet', 'bad')), L.times(url('es', 'songlet', 'gone'))], [1, 1]);
  same(await L.mon.speak('drizzle', 'bad', es), 0, false);
  same(await L.mon.speak('songlet', 'none', { lang: 'es', fallback: 'happy' }), 450, false);
  L.mon.stopAll();
  same(await L.mon.speak('songlet', 'none', { lang: 'es', fallback: null }), 0, false);

  // 下载太慢：不一直等，这次安静，下次直接能说
  L = lab({ files, late: { [url('es', 'songlet', 'hi')]: 300 } });
  const t0 = Date.now();
  same(await L.mon.speak('songlet', 'hi', { lang: 'es', wait: 100 }), 0, false);
  assert(Date.now() - t0 < 280);
  await wait(300);
  same(await L.mon.speak('songlet', 'hi', es), 900, true);
  assert.equal(L.times(url('es', 'songlet', 'hi')), 1);
  // 来电以后不报「放完了」：到点自己把配乐还回去
  await wait(900 + 500 + 150);
  assert.deepEqual([L.state.duck, L.log.stops], [0, 1]);
  L.ctx.state = 'interrupted';
  same(await L.mon.speak('songlet', 'hi', es), 0, false);
  assert.equal(L.state.duck, 0);
  console.log('✓ 台词：一次一句、压低配乐、开麦和下场取消、没录音改叫声、录音前不请求、自动化静音');
}

// 从源文件里剪出一个函数单独跑
function cut(file, head, indent) {
  const source = read(file).replace(/\r\n/g, '\n'), from = source.indexOf('\n' + indent + head);
  assert(from >= 0, file + ' ' + head);
  return source.slice(from, source.indexOf('\n' + indent + '}\n', from) + indent.length + 2);
}

// 倒下：叫声先响完，再念旁白，最后才换下一只
async function faints() {
  for (const [name, more, ms] of [['foeFaint', true, 60], ['foeFaint', true, 0], ['foeFaint', false, 60], ['myFaint', true, 60]]) {
    const log = [], el = { classList: { add() {} }, style: {} };
    const b = { fi: 0, ti: 0, foes: [{ sp: 'a', lv: 1 }, ...(more ? [{ sp: 'b', lv: 1 }] : [])], team: ['a', 'b'], hp: { a: 0, b: 9 }, stg: {}, conf: {}, used: new Set(), kind: 'boss' };
    const MonCry = { play: async (id, kind, o) => { log.push(kind + ' ' + id); if (kind === 'faint') assert.equal(o.wait, 800); return kind === 'faint' ? ms : 0; }, stopAll() { log.push('stop'); } };
    const env = { window: { MonCry }, MonCry, B: b, B3: null, SPECIES: { a: { id: 'a', en: 'A' }, b: { id: 'b', en: 'B' } }, log,
      foe: () => b.foes[b.fi], me: () => ({ sp: b.team[b.ti], xp: 0, lv: 1 }), nm: m => m.sp.toUpperCase(), byUid: u => u, spOf: u => u, live: () => true, $: () => el,
      E: { say: async t => { log.push(t); }, save() {}, toast() {} }, sleep: t => { if (t !== 900) log.push('等 ' + t); return wait(t === 900 ? 50 : 0); },
      win: () => log.push('win'), lose: () => log.push('lose'), menu: () => log.push('menu') };
    for (const k of ['cue', 'msg', 'hx', 'spN', 'shareXp', 'xpNeed', 'prep', 'renderBattle', 'bossName', 'trWho', 'stats', 'newStages']) env[k] = () => ({});
    await vm.runInNewContext('(' + cut('monsters.js', 'async function ' + name, '  ').trim() + ')', env)(b);
    if (name === 'myFaint') assert.deepEqual(log, ['stop', 'faint a', '等 1300', 'B, your turn!', 'cry b', 'menu']);
    else assert.deepEqual(log, ['faint a', ...(ms ? ['等 ' + ms] : []), 'A is too tired to go on.', '等 1400', ...(more ? ['B, your turn!', 'cry b', 'menu'] : ['win'])]);
  }
  console.log('✓ 倒下的叫声在旁白和下一只上场之前');
}

// 课里自己开的两个话筒：开着的时候 hold 是 1，怎么退出都要还回去、把话筒关掉
async function lessonMics() {
  for (const name of ['probeLoudness', 'recordSelf']) for (const how of ['录完', '中途退出', '等权限时退出', '没给权限']) {
    const label = name + ' ' + how, L = lab({ files: cryFiles }), sess = { dead: false };
    let open = 0, grant, frame = null, clock = 0;
    const stream = { getTracks: () => [{ stop() { open--; } }] };
    class Recorder { start() { this.state = 'recording'; } stop() { this.state = 'inactive'; setImmediate(() => this.onstop()); } }
    class Ctx { constructor() { this.state = 'running'; } createAnalyser() { return { getFloatTimeDomainData(x) { x.fill(.1); } }; } createMediaStreamSource() { return { connect() {} }; } close() {} }
    const env = { root: { EchoMusic: L.music, AudioContext: Ctx }, sess, K: { level() {} }, E: null, C: { lang: 'en' }, MediaRecorder: Recorder, Float32Array, Math, Blob, performance: { now: () => clock },
      firstClip: { has: async () => false }, saveDay1() {}, testFast: false, waitMs: wait,
      requestAnimationFrame: f => { frame = f; return 1; }, cancelAnimationFrame() { frame = null; },
      navigator: { mediaDevices: { getUserMedia: () => new Promise((ok, no) => { grant = yes => { if (yes) { open++; ok(stream); } else no(Error('拒绝')); }; }) } } };
    const box = vm.runInNewContext('(() => { let activeStopMic = null;' + cut('teach/lesson.js', 'async function ' + name, '    ') + '; return { run: ' + name + ', stop: () => activeStopMic && activeStopMic() }; })()', env);
    const done = box.run({ saveFirst: true });
    await wait(5);
    assert.equal(L.state.hold, 0, label + ' 还没给权限');
    if (how === '等权限时退出') { sess.dead = true; box.stop(); }
    grant(how !== '没给权限');
    await wait(5);
    if (how === '录完' || how === '中途退出') {
      assert.equal(L.state.hold, 1, label);
      assert.equal(await L.mon.play('songlet', 'happy', { wait: true }), 0, label + ' 话筒开着不能叫');
      if (how === '中途退出') { sess.dead = true; box.stop(); }
      else for (let i = 0; frame && i < 10; i++) { clock += 1000; frame(clock); }
    }
    const result = await done;
    assert.deepEqual([L.state.hold, open], [0, 0], label);
    assert.equal(result.fail === 'mic', how === '没给权限', label);
  }
  console.log('✓ 课里两个话筒：开着时配乐和叫声都停，四种结束都关掉、都还回去');
}

// 「麦克风小检查」的话筒：等权限时照常出声（iPhone 上有时一直不回），真的开着才静音，怎么结束都还回去
async function checkMic() {
  for (const how of ['一直不回', '没给权限', '测完', '测到一半出错']) {
    const L = lab({ files: cryFiles });
    let open = 0, grant, deny;
    const stream = { getTracks: () => [{ stop() { open--; } }] };
    class Ctx { constructor() { if (how === '测到一半出错') throw Error('没有声音设备'); this.state = 'running'; } createAnalyser() { return { getFloatTimeDomainData(x) { x.fill(.1); } }; } createMediaStreamSource() { return { connect() {} }; } close() {} }
    const env = { window: { AudioContext: Ctx }, MUS: () => L.music, setTimeout, Date, Math, Float32Array,
      navigator: { mediaDevices: { getUserMedia: () => new Promise((ok, no) => { grant = () => { open++; ok(stream); }; deny = () => no(Object.assign(Error('拒绝'), { name: 'NotAllowedError' })); }) } } };
    const done = vm.runInNewContext('(' + cut('game.js', 'async function micProbe', '  ').trim() + ')', env)(150);
    await wait(5);
    assert.equal(L.state.hold, 0, how + ' 还没给权限');
    assert.equal(await L.mon.play('songlet'), 500, how + ' 等权限时照常能叫');
    if (how === '一直不回') continue;
    if (how === '没给权限') deny(); else grant();
    if (how === '测完') {
      await wait(20);
      assert.deepEqual([L.state.hold, open, L.log.stops], [1, 1, 1], '话筒一开就掐掉还在响的');
      assert.equal(await L.mon.play('zappy', 'happy', { wait: true }), 0, '话筒开着不能叫');
    }
    const result = await done;
    assert.deepEqual([L.state.hold, open], [0, 0], how);
    if (how === '没给权限') assert.deepEqual({ ...result }, { err: 'mic', why: 'NotAllowedError' });
    else assert(result.ok && result.loud, how);
    assert.equal(await L.mon.play('zappy'), 500, how + ' 之后还能叫');
    L.mon.stopAll();
  }
  console.log('✓ 麦克风小检查：等权限时不静音，开着才停，拒绝、测完、出错都还回去');
}

async function assets() {
  const window = {};
  vm.runInNewContext(read('tools/battle/sfx-page.js'), { window });
  // tools/cry/levels.py 实测男女声各 24 条的中位数。
  const english = -21.63;
  const bounds = { cry: [400, 1100], hurt: [200, 500], happy: [400, 900] };
  for (const [id, spans] of Object.entries(index)) {
    const file = path.join(root, 'assets/cry', id + '.ogg'), bytes = fs.readFileSync(file);
    assert(bytes.length <= 14000 && bytes.toString('ascii', 0, 4) === 'OggS', id);
    const head = bytes.indexOf('OpusHead');
    assert(head > 0 && bytes[head + 9] === 1, id + ' 必须是单声道 Opus');
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ar', '48000', '-f', 'f32le', '-']);
    const samples = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
    let end = 0;
    const levels = [];
    for (const [kind, [min, max]] of Object.entries(bounds)) {
      const [a, b] = spans[kind], label = id + '/' + kind;
      assert(Number.isInteger(a) && Number.isInteger(b) && a >= end && b * 48 <= samples.length, label);
      assert(b-a >= min && b-a <= max, label);
      end = b;
      const x = samples.subarray(a*48, b*48);
      const m = await window.SfxLab.measure({ numberOfChannels: 1, sampleRate: 48000, getChannelData: () => x });
      assert(m.tp <= -3 && m.loud >= english-6 && m.loud <= english-4, label + ' ' + JSON.stringify(m));
      assert(m.phone >= m.loud - 6, label + ' 小喇叭损失过大');
      assert(Math.abs(x[0]) < .001 && Math.abs(x.at(-1)) < .001, label + ' 头尾');
      levels.push(m.loud.toFixed(2));
    }
    console.log('✓', id, bytes.length, '字节', levels.join(' / '), 'dB');
  }
}

(async () => { registration(); await playback(); await repeats(); await speech(); await faints(); await lessonMics(); await checkMic(); await assets(); })()
  .catch(error => { console.error(error); process.exitCode = 1; });
