// 送审材料和网页壳的回归。只用假轨道、临时目录、虚构联络资料和假浏览器。
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
function check(ok, name) { console.log(ok ? '✓' : '✗', name); if (!ok) process.exitCode = 1; }

async function audio() {
  class Track extends EventTarget { readyState = 'live'; stop() { this.readyState = 'ended'; } }
  const queue = [], audioSession = { type: 'auto' };
  const mediaDevices = { getUserMedia: () => new Promise((yes, no) => queue.push({ yes, no })) };
  const w = { MediaStreamTrack: Track, navigator: { audioSession, mediaDevices }, document: { addEventListener() {} } };
  w.window = w;
  vm.runInNewContext(read('ios/App/Resources/echo-native.js'), w);
  const open = () => mediaDevices.getUserMedia({ audio: true });
  const allow = () => { const t = new Track(); queue.shift().yes({ getAudioTracks: () => [t] }); return t; };
  const live = n => w.__echoIOS.live() === n && audioSession.type === (n ? 'play-and-record' : 'playback');
  const a = open(), one = allow(); await a;
  const b = open(); one.stop(); const two = allow(); await b;
  check(live(1), '16 第一条停止后才开成第二条，继续边录边放');
  audioSession.type = 'playback'; w.__echoIOS.wake();
  check(live(1), '16 回前台按活轨恢复');
  const c = open(); queue.shift().no(Error('denied')); await c.catch(() => {});
  check(live(1), '16 另一条被拒不会关掉录音');
  two.readyState = 'ended'; w.__echoIOS.wake();
  check(live(0), '16 漏掉 ended 也能恢复播放');
  two.stop(); two.dispatchEvent(new Event('ended'));
  check(live(0), '16 stop 和 ended 同时到达');
}

async function files() {
  const { sync, webFiles } = await import('../ios/scripts/copy-web.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-copy-'));
  try {
    const put = (rel, s = 'sample') => {
      const p = path.join(tmp, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); return p;
    };
    const src = put('game.js', 'new'), dst = put('www/game.js', 'old'), out = path.dirname(dst);
    const when = fs.statSync(src).mtime; fs.utimesSync(dst, when, when);
    const list = [{ src, rel: 'game.js' }];
    check(sync(list, out).copied === 1 && fs.readFileSync(dst, 'utf8') === 'new' && sync(list, out).copied === 0, '25 同大小同时间也要核对内容');
    const docs = ['teach/brief.md', 'assets/test-plan.txt', 'teach/notes.MD', 'assets/internal.rst', 'assets/plan.docx'];
    const keep = ['assets/fonts/OFL-test.txt', 'pages/apache-2.0.txt', 'pages/hunyuan3d-2-license.txt', 'pages/mit-three.txt', 'vendor/LICENSE.md', 'vendor/NOTICE.txt', 'teach/lesson.js'];
    for (const f of docs.concat(keep, 'tools/mon3d/lookalike.txt')) put(f);
    for (const edition of ['sales', 'family']) {
      const rels = webFiles(edition, { root: tmp }).map(f => f.rel);
      check(docs.every(f => !rels.includes(f)) && keep.every(f => rels.includes(f)), '26 排除文档、保留许可和代码 '+edition);
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  const { values } = await import('../tools/legal/pages.mjs');
  for (const date of ['2027-02-31', '2027-02-29', '2028-04-31', '2028-02-29', '2027-12-31']) {
    let accepted = false;
    try { const v = values(true, { ECHO_CONTACT: JSON.stringify({ address: 'test', phone: 'test', date }) }); accepted = !!(v.en.DATE && v.zh.DATE); }
    catch (e) { if (!/date/.test(e.message)) throw e; }
    check(accepted === ['2028-02-29', '2027-12-31'].includes(date), '27 校历 '+date);
  }
}

async function orbit() {
  for (const success of [false, true]) {
    let code, tries = 0, closed = false;
    const mock = { OUT: '.', SAVE() {}, serve: async () => ({ close() { closed = true; } }), launch: async () => ({ async close() {} }),
      async open() {
        if (++tries !== 1 || !success) throw Error('mock');
        return { load() {}, enterWorld() {}, W() {}, E() {}, p: { screenshot() {}, context: () => ({ close: async () => {} }) } };
      } };
    await vm.runInNewContext(read('tools/ios/orbit-probe.js'), {
      require: k => k === './lib' ? mock : path, console: { log() {} },
      process: { argv: ['node', 'probe', '--engines', 'webkit'], exit: x => { code = x; } }
    });
    check(tries === 4 && closed && (success ? code === 0 : code > 0), '28 '+(success ? '部分能打开' : '全部打不开'));
  }
}

(async () => {
  const review = read('ios/README.md').split('**4. 年龄分级**').pop();
  check(/Google/.test(review) && /13 岁以下/.test(review) && /邮箱验证码/.test(review) && /Apple.*年龄范围/.test(review) && !/阿里云通义千问|儿童账号要家长邮件同意/.test(review), '13 公开版审核材料');
  const apple = read('ios/App/Sources/AppleSignIn.swift');
  check(/requestedScopes = \[\.email\]/.test(apple) && !/fullName|givenName|familyName/.test(apple), '14 只请求邮箱，不传回姓名');
  const local = { en: /record.*play.*locally/i, 'zh-Hans': /录.*(回放|重听)/, 'zh-Hant': /錄.*(回放|重聽)/, es: /graba.*reproduce.*localmente/i, pt: /grave.*ouça.*localmente/i, ja: /録音.*再生/, id: /rekam.*putar.*perangkat/i };
  for (const [lang, re] of Object.entries(local)) {
    const mic = read('ios/App/Resources/'+lang+'.lproj/InfoPlist.strings').split(/\r?\n/).find(l => l.includes('NSMicrophoneUsageDescription'));
    check(re.test(mic) && (lang !== 'en' || read('ios/App/Info.plist').includes(mic.split('"')[3])), '15 说明练习录音和回放 '+lang);
  }
  const gvc = read('ios/App/Sources/GameViewController.swift');
  check(/requestMediaCapturePermissionFor[\s\S]{0,300}frame\.isMainFrame && type == \.microphone && Bridge\.trusted\(origin\)/.test(gvc), '内嵌文书不能直接取得话筒');
  await audio(); await files(); await orbit();
})().catch(e => { console.error(e); process.exitCode = 1; });