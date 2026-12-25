// 「一分钟说说你自己」（teach/minute.js；tools/teach/TEACH.md §9）：node tests/teach-minute.test.js [--node 只跑 A] [--only=offer,ios,self,quiet,compare,lang,wipe,kid]
//   A 不开浏览器：前三个问题一个字都没改、问的只用到那座岛为止教过的词、什么时候给（说了以后再说、跳过的岛）、数句子和回声、录音拼接和大小、要录音的清单
//   B 浏览器：
//     offer    大聊天以后首页才有那张卡；以后再说 → 收走、「再聊一次」里还在、隔 3 天再摆、第二次以后不摆；不挡着上课；说完记下来、不再摆
//     ios      公开版、没同意过、假的 iPhone 原生桥 + 假话筒：真的开话筒录音、手机自己认；没把问题或答案交给识别；录音在手机的库里，存档里没有；
//              记账服务器一个请求都没收到，页面自己发的都是取文件（GET，没有带东西出去）
//     self     手机认不了：只录下来，不数句子；同样一个请求都没有
//     quiet    没出声：不往下走、再问一遍，两次以后可以先不说；一句都没说 = 不算说过；「不能说」、话筒没给：换成那一页；说到一半退出什么都不留；说的是别的语言
//     compare  和以前的放在一起、连着听（真的一段接一段放）、能停；大人看不到「爸爸妈妈」
//     lang     两门语言各存各的；删掉只删这一门的
//     wipe     清空进度、删除账号真的把录音删掉；备份里没有录音
//     kid      孩子多一句安静的话；说到一半不催
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = n => !ONLY.length || ONLY.includes(n);
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900))); if (!c) fails++; return c; };

// ==================== A 不开浏览器 ====================
const MN = require('../teach/minute.js'), Course = require('../teach/course.js'), Match = require('../teach/match.js');
const w = {}; w.window = w; vm.createContext(w);
['en', 'es', 'ja', 'zh'].forEach(l => vm.runInContext(fs.readFileSync(path.join(ROOT, 'teach/data', l + '.js'), 'utf8'), w));
const CS = {}; ['en', 'es', 'ja', 'zh'].forEach(l => { CS[l] = Course.wrap(w.TEACH_DATA[l]); });
// 前三个问题抄在这里：minute.js 里改了一个字，这一条就红。永远不要跟着改这一份——改了，玩家手机里以前那段录音就比不了了
const FIXED = {
  en: ["Hi! What's your name? Where are you from?", 'What do you speak? English? Spanish?', "And your friend? Where's your friend from?"],
  es: ['¡Hola! ¿Cómo te llamas? ¿De dónde eres?', '¿Qué hablas? ¿Español? ¿Inglés?', '¿Y tu amigo? ¿De dónde es?'],
  ja: ['こんにちは！お名前は？どこから来ましたか？', '日本語ができますか？英語は？', 'お友だちは？どこから来ましたか？'],
  zh: ['你好！你叫什么名字？你是哪里人？', '你会说什么？中文？英语？', '你朋友呢？他是哪里人？'],
};
if (!ONLY.length || want('node')) {
  console.log('—— A 不开浏览器 ——');
  ok(Object.keys(FIXED).every(l => MN.AT.every(z => MN.asks(l, z).slice(0, 3).map(q => q.t).join('\n') === FIXED[l].join('\n') && MN.asks(l, z).slice(0, 3).map(q => q.id).join() === 'name,speak,friend')), '前三个问题：四门语言、每一次都一样，和这里抄的一个字不差（编号 name、speak、friend）');
  ok(MN.AT.join() === '0,2,5,12' && ['en', 'es', 'ja', 'zh'].every(l => MN.AT.map(z => MN.asks(l, z).length).join() === '3,4,4,4'), '第 1、3、6 座岛和最后一座岛以后；第一次三个，以后每次最多多一个新的', MN.AT);
  ok(CS.en.units.length - 1 === MN.AT[3], '最后一次就是最后一座岛');
  // 问的词都教过：把到那座岛为止出现过的词（回声、对话、例句）收起来，问题里的每个词都要在里面
  for (const l of ['en', 'es', 'ja', 'zh']) {
    const bad = [];
    MN.AT.forEach(z => {
      // 到这座岛为止的字：回声本身（items）和这些课里说过的句子（对话）
      const C = CS[l], ids = C.units.filter(u => u.z <= z).flatMap(u => u.lessons.flatMap(x => x.items.concat(x.lines || [], x.talk || [], x.use || [], x.id.split('.')[0] + '.big')));
      const all = new Set(ids.concat(ids.map(i => l + '.' + i))), txt = [];
      const walk = v => { if (typeof v === 'string') txt.push(v); else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (k === 't' || k === 'v' || k === 'say' || k === 'nodes' || k === 'plus' || /^\d+$/.test(k) || (typeof v[k] === 'object' && k !== 'g')) walk(v[k]); }); };
      all.forEach(id => { const e = C.get(id); if (e) walk(e); });
      const low = txt.join('\n').toLowerCase().normalize('NFKC'), known = new Set(low.split(/[^\p{L}\p{N}']+/u));
      if (!z && known.has({ en: 'languages', es: 'idiomas' }[l])) bad.push('对照：「languages / idiomas」第 5 座岛才教，这里不该有');
      MN.asks(l, z).forEach(q => {
        const words = l === 'zh' || l === 'ja' ? q.t.split(/[？！。、，]/).filter(Boolean) : q.t.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean);
        // 中文、日语没有空格：两个字两个字地看
        words.forEach(x => { if (l === 'zh' || l === 'ja') { for (let i = 0; i + 1 < x.length; i++) if (!low.includes(x.slice(i, i + 2))) bad.push(z + ' ' + q.id + ' ' + x.slice(i, i + 2)); } else if (!known.has(x)) bad.push(z + ' ' + q.id + ' ' + x); });
      });
    });
    // 允许的：两个教过的词中间那一下（「昨天做」这种）最多几处
    ok(bad.length <= (l === 'zh' || l === 'ja' ? 14 : 0), l + '：问的词到那座岛都教过了' + (bad.length ? '（两字相接没见过的 ' + bad.length + ' 处：' + [...new Set(bad.map(x => x.split(' ')[2]))].join('、') + '）' : ''), bad);
  }
  // 什么时候给
  const T = (done, min) => ({ done, min });
  ok(!MN.due(T({}), 10) && !MN.due(T({ '0.5': { a: 1, b: 1 } }), 10) && !MN.due(T({ '1.big': { p: 3 } }), 10), '大聊天以前没有；第 2 座岛以后也没有');
  ok(MN.due(T({ '0.big': { p: 3 } }), 3).z === 0 && MN.due(T({ '0.big': { p: 3 }, '2.big': { p: 9 } }), 9).z === 2 && MN.due(T({ '0.big': { p: 3 }, '5.big': { p: 9 }, '12.big': { p: 20 } }), 20).z === 12, '第 1、3、最后一座岛的大聊天过了就有；以前错过的不补，只问最近的那一次');
  ok(!MN.due(T({ '0.big': { s: 1 } }), 3), '找起点时跳过的岛不算');
  ok(!MN.due(T({ '0.big': { p: 3 } }, { d: { 0: 3 }, off: {} }), 9), '说过的不再给');
  { const td = T({ '0.big': { p: 3 } }); MN.later(td, 0, 3); const a = MN.due(td, 5), b = MN.due(td, 6); MN.later(td, 0, 6); const c = MN.due(td, 99);
    ok(!a.card && b.card && c && !c.card, '以后再说：3 天后首页再摆一次；第二次以后不摆，但一直找得到', [a, b, c, td.min]); }
  // 数
  const kn = l => { const s = new Set(CS[l].units[0].lessons.flatMap(x => x.items)); return { inLesson: id => s.has(id) }; };
  const N = (l, t) => { const r = MN.tally([].concat(t), { course: CS[l], know: kn(l), match: Match }); return [r.heard, r.used.length]; };
  const a = { en: N('en', ["Hi! I'm Leo. I'm from Brazil.", 'I speak Spanish.']), es: N('es', ['Hola, me llamo Leo. Soy de Brasil.', 'Hablo español.']), ja: N('ja', ['こんにちは。レオです。ブラジルから来ました。']), zh: N('zh', ['你好！我叫小明。我是中国人。']) };
  ok(Object.values(a).every(x => x[0] >= 2 && x[1] >= 2), '四门语言都数得出几句、几个带回来的回声', a);
  const g = { en: N('en', ['woe jow show ming', 'ni how']), es: N('es', ['uo chiao', 'the weather is lovely']), zh: N('zh', ['害 爱慕 里欧']), ja: N('ja', ['ハイアムレオ']), none: N('en', ['', '...']) };
  ok(Object.values(g).every(x => x[0] <= 1), '说的是别的语言：一句都不算（最多误算一句）', g);
  ok(N('en', ["I'm from Brazil. I'm from Brazil. I'm from Brazil."])[1] === 1, '同一个回声说三遍，还是用到一个');
  // 声音
  const tone = (sec, lead) => { const n = Math.round(16000 * (sec + lead * 2)), v = new Int16Array(n); for (let i = 0; i < n; i++) v[i] = i > lead * 16000 && i < (lead + sec) * 16000 ? 5000 * Math.sin(i / 11) : 0; return MN.wavOf([v]); };
  const t1 = tone(2, 3), j = MN.join([{ wav: t1 }, { wav: tone(1, 0) }]);
  ok(Math.abs(MN.voiced(t1) - 2000) < 60 && MN.voiced(MN.wavOf([new Int16Array(16000)])) === 0, '出声的时间量得准（没出声的不算）', MN.voiced(t1));
  ok(j.parts.length === 1 && Math.abs(j.ms - (2500 + 600 + 1000)) < 80 && String.fromCharCode(...j.parts[0].buf.slice(0, 4)) === 'RIFF', '几句拼成一段：头尾没出声的剪掉，中间空 0.6 秒', j.ms);
  const max = MN.join(Array.from({ length: 4 }, () => ({ wav: tone(20, 0) })));
  ok(MN.size([{ parts: max.parts }]) <= 2.62 * 1048576, '说一次最多占 ' + (MN.size([{ parts: max.parts }]) / 1048576).toFixed(2) + ' MB');
  const f = 'C:/Claude/handoff/fluent/minute-lines.json';
  ok(MN.lines().length === 24 && new Set(MN.lines().map(x => x.lang + x.id)).size === 24 && (!fs.existsSync(f) || JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8'))) === JSON.stringify(MN.lines())), '要录音的清单：4 门语言 × 6 句，和交出去的那份一样');
  // 七种语言的字
  const src = fs.readFileSync(path.join(ROOT, 'teach/strings.js'), 'utf8'), rows = src.split(/\r?\n/).filter(x => /^\s*\['min\./.test(x));
  ok(rows.length >= 30 && !rows.some(r => /考试|老师|图\u9274|流利|学完|没过|制作|太棒|真棒|完美|exam|teacher|fluent|perfect|great job/i.test(r)), '界面上的字：没有不能写的词，也没有夸人的话');
}

// ==================== B 浏览器 ====================
if (process.argv.includes('--node') || (ONLY.length === 1 && ONLY[0] === 'node')) { console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0); }
const { chromium } = require('playwright'), FN = require('./fake-native'), WHO = require('./who-kit.js'), L = require('../tools/look/lib');
const day0 = 3;
(async () => {
  const { s, base } = await L.serve(), got = [];
  // 记账的服务器：云端、课程包都指到这里，收到一个都算漏
  const acct = http.createServer((q, r) => { got.push(q.method + ' ' + q.url); q.resume(); const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }; r.writeHead(q.method === 'OPTIONS' ? 204 : 404, h); r.end(); });
  acct.on('upgrade', (q, k) => { got.push('WS ' + q.url); k.destroy(); });
  await new Promise(r => acct.listen(0, '127.0.0.1', r));
  const far = 'http://127.0.0.1:' + acct.address().port;
  const br = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'].concat(require('./fake-voice').args()) }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));

  // o：{ course, ui, who, z 大聊天过到第几座岛（-1 = 还没有）, native, pub 公开版（没同意过）, hear 用测试的耳朵 }
  async function open(o) {
    o = Object.assign({ course: 'en', ui: 'zh', who: 'adult', z: 0 }, o);
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'] }), p = await ctx.newPage(), errs = [], reqs = [];
    p.setDefaultTimeout(30000);
    p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 240)); });
    ctx.on('request', q => reqs.push({ m: q.method(), u: q.url(), n: (q.postData() || '').length }));
    p.on('websocket', x => reqs.push({ m: 'WS', u: x.url(), n: 1 }));
    await p.addInitScript(() => {
      window.__net = []; const nb = navigator.sendBeacon && navigator.sendBeacon.bind(navigator); if (nb) navigator.sendBeacon = (u, d) => { window.__net.push('beacon ' + u); return nb(u, d); };
      // 录音放出来的每一段都记一笔
      window.__play = []; const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (/^blob:/.test(this.src)) window.__play.push({ at: performance.now(), src: this.src }); return pl.call(this); };
      window.__mics = 0; const md = navigator.mediaDevices; if (md && md.getUserMedia) { const g = md.getUserMedia.bind(md); md.getUserMedia = c => { window.__mics++; return window.__micNo ? Promise.reject(new DOMException('no', 'NotAllowedError')) : g(c); }; }
      delete window.SpeechRecognition; delete window.webkitSpeechRecognition; try { Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true }); Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true }); } catch (e) { /* 没有就算了 */ }
    });
    if (o.native) { await p.addInitScript(FN.install, o.native); await p.addInitScript(() => { window.ECHO_IOS = 1; }); }
    const mk = c => { const sv = L.SAVE('low', {}); sv.settings.ui = o.ui; sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; return WHO.save(sv, o.who); };
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([x, c, w1]) => {
      localStorage.setItem('echo-who', w1); localStorage.setItem('echo-teach', 'on');
      ['en', 'es', 'ja', 'zh'].forEach(l => localStorage.setItem('echo-island-v1' + (l === 'en' ? '' : '@' + l), JSON.stringify(x)));
      if (c !== 'en') localStorage.setItem('echo-course', c);
    }, [mk(), o.course, WHO.box(o.who)]);
    const url = '/index.html?teach=1&look=old' + (o.pub ? '&edition=sales&cloud=' + encodeURIComponent(far) + '&packs=' + encodeURIComponent(far + '/packs') : '');
    const t = {
      ctx, p, errs, reqs, o, W: ms => p.waitForTimeout(ms), E: (f, a) => p.evaluate(f, a),
      async boot(z) {
        await p.goto(base + url);
        await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.know && EchoTeach.plan && EchoTeach.E && EchoTeach.E.teach && window.TeachMinute && window.TeachHome, null, { timeout: 90000 });
        if (z != null) await t.pass(z);
      },
      // 过到第 z 座岛的大聊天（那几座岛的回声都带回来过）
      pass: z => p.evaluate(([z, d]) => {
        const C = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S; EchoTeach.T.setDay && EchoTeach.T.setDay(d);
        S.teach.own.COUNTRY = Object.keys(C.data.own.country)[0];
        C.lessons.filter(l => l.z <= Math.max(0, z)).forEach(l => { S.teach.done[l.id] = { a: 1, b: 1, u: 1 }; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); });
        for (let i = 0; i <= z; i++) S.teach.done[i + '.big'] = { p: K.day() };
        EchoTeach.save(); EchoTeach.home(true);
      }, [z, day0]),
      home: async () => { await p.evaluate(() => EchoTeach.home(true)); await p.waitForSelector('#teach-home [data-home=talk], .te-sh-home [data-home=talk]'); await p.waitForTimeout(500); },
      card: () => p.locator('.te-min-card').count(),
      drawer: async () => { await p.evaluate(() => document.querySelector('[data-home=talk]').click()); await p.waitForTimeout(900); const r = await p.evaluate(() => { const b = document.querySelector('[data-me=minute]'); return b ? b.innerText : ''; }); return r; },
      st: () => p.evaluate(() => { const s1 = TeachLesson.T.state(); return { kind: s1.kind, view: s1.view, w: s1.waiting, i: s1.step && s1.step.i, busy: s1.busy }; }),
      until: (f, a, ms) => p.waitForFunction(f, a, { timeout: ms || 30000, polling: 60 }).then(() => true, () => false),
      onQ: i => t.until(i1 => { const s1 = TeachLesson.T.state(); return s1.kind === 'minute' && s1.step.i === i1 && s1.view === 'ready' && s1.waiting === 'mic'; }, i),
      atEnd: () => t.until(() => { const s1 = TeachLesson.T.state(); return s1.kind === 'minuteEnd' && s1.view === 'end' && document.querySelectorAll('.te .te-dune').length === 1 && !document.querySelector('.te .te-reel') && !!document.querySelector('.te .te-go'); }),
      tap: x => p.evaluate(x1 => TeachLesson.T.tap(x1), x),
      start: async z => { await p.evaluate(() => EchoTeach.home(true)); await p.waitForTimeout(400); return p.evaluate(z1 => EchoTeach.minute({ z: z1 }), z); },
      // 测试的耳朵：听到这几句，带上一段声音
      hear: list => p.evaluate(l => {
        window.__wav = (sec, hz) => { const a = new Int16Array(16000 * sec); for (let i = 0; i < a.length; i++) a[i] = 6000 * Math.sin(i * hz / 16000 * 6.283); return TeachMinute.wavOf([a]); };
        TeachLesson.T.hear(l.map(x => (typeof x === 'string' && x ? { alts: [x], loud: true, wav: __wav(1, 220) } : x)));
      }, list),
      // 全部说完
      async talk(z, list) { await t.hear(list); await t.start(z); for (let i = 0; i < list.length; i++) { if (!await t.onQ(i)) return false; await t.tap('mic'); } return t.atEnd(); },
      put: (l, z, sec) => p.evaluate(([l1, z1, sec1]) => { const a = new Int16Array(16000 * sec1); for (let i = 0; i < a.length; i++) a[i] = 6000 * Math.sin(i / 9); return TeachLesson.clips.put(TeachMinute.key(l1, z1), { v: 1, lang: l1, z: z1, at: Date.now() - 86400000 * 30, sr: true, heard: 3, used: 4, ms: sec1 * 1000, parts: [{ type: 'audio/wav', buf: TeachMinute.wavOf([a]) }] }); }, [l, z, sec || 1]),
      takes: l => p.evaluate(l1 => TeachMinute.takes(l1).then(r => r.map(x => ({ z: x.z, lang: x.lang, heard: x.heard, used: x.used, sr: x.sr, ms: x.ms, q: x.q, n: x.parts.length, type: x.parts[0].type, size: TeachMinute.size([x]), keys: Object.keys(x).sort().join() }))), l || o.course),
      text: () => p.evaluate(() => { const b = [...document.querySelectorAll('.te .te-in')].pop(); return b ? b.innerText : ''; }),
      min: () => p.evaluate(() => JSON.stringify(EchoGame.S.teach.min || null)),
    };
    await t.boot(o.z);
    return t;
  }
  const SAID = ["Hi! I'm Leo. I'm from Brazil.", 'I speak Spanish and English.', "This is my friend. He's from Japan.", 'I have two sisters.'];
  const job = async (name, f) => { if (!want(name)) return; console.log('\n—— ' + name + ' ——'); try { await f(); } catch (e) { ok(false, name + '：走一遍出错', e.stack.slice(0, 500)); } };
  // 页面自己发出去的：只许取文件（GET、不带东西），地址只许是这个小网站
  // 公开版打开时问一次「这里开了什么」：GET /v1/health，不带参数。同意以前只有这一个（2026-12-25）
  const ask = far + '/v1/health', only = x => x !== 'GET /v1/health';
  const clean = (t, what) => { const bad = t.reqs.filter(r => !/^blob:|^data:/.test(r.u) && !(t.o.pub && r.m === 'GET' && !r.n && r.u === ask) && (r.m !== 'GET' || r.n || !r.u.startsWith(base) || r.u.length > 400)), g = t.o.pub ? got.filter(only) : got; ok(!bad.length && !g.length, what, { bad: bad.slice(0, 5), got: g.slice(0, 5) }); };

  await job('offer', async () => {
    const t = await open({ z: -1 });
    await t.home(); ok(!await t.card() && !await t.drawer(), '大聊天以前：首页没有卡，「再聊一次」里也没有');
    await t.pass(0); await t.home();
    const h = await t.E(() => ({ main: !!document.querySelector('[data-home=main]'), top: document.querySelector('[data-home=main]').getBoundingClientRect().top < document.querySelector('.te-min-card').getBoundingClientRect().top, txt: document.querySelector('.te-min-card').innerText }));
    ok(await t.card() === 1 && h.main && h.top && /一分钟说说你自己/.test(h.txt) && /以后再说/.test(h.txt), '第 1 座岛的大聊天过了：首页摆出来，大按钮还在上面、照样上课', h);
    await t.E(() => document.querySelector('[data-home=minute-off]').click()); await t.W(300);
    ok(!await t.card(), '点「以后再说」：马上收走');
    await t.home(); ok(!await t.card() && /一分钟说说你自己/.test(await t.drawer()), '再回首页也不摆；「再聊一次」里找得到');
    await t.E(d => EchoTeach.T.setDay(d), day0 + 3); await t.home(); ok(await t.card() === 1, '隔 3 天：再摆一次');
    await t.E(() => document.querySelector('[data-home=minute-off]').click()); await t.E(d => EchoTeach.T.setDay(d), day0 + 30); await t.home();
    ok(!await t.card() && !!await t.drawer(), '第二次「以后再说」以后：不再摆，一直找得到');
    // 从抽屉里进去说
    await t.hear(SAID.slice(0, 3)); await t.E(() => document.querySelector('[data-me=minute]').click());
    ok(await t.onQ(0), '从「再聊一次」点进去：问第一个问题');
    const q = await t.E(() => { const b = document.querySelector('.te'); return { txt: b.innerText, reel: !!document.querySelector('.te-reel'), go: !!document.querySelector('.te-dune .te-go') }; });
    ok(!/your name|Where are you/.test(q.txt) && q.reel && !q.go, '没有提示：问的话不写出来；画面上只有话筒，没有「我说完了」这种钮', q);
    await t.W(1200); ok((await t.st()).i === 0 && (await t.st()).view === 'ready', '不点话筒就一直等着，不会自己过去');
    const t0 = Date.now(); await t.tap('mic'); await t.until(() => TeachLesson.T.state().step.i === 1); ok(Date.now() - t0 > 500, '说完停一拍再换页（' + (Date.now() - t0) + ' 毫秒）');
    for (const i of [1, 2]) { await t.onQ(i); await t.tap('mic'); }
    ok(await t.atEnd(), '三个问题说完：到最后一页');
    const e = await t.text(), k = await t.takes(), m = JSON.parse(await t.min());
    ok(/听懂了 \d+ 句，\s*用到 \d+ 个带回来的回声/.test(e) && !/分数|满分|真棒|太棒|过关|★|⭐/.test(e), '只写两个数，不打分、不夸', e);
    ok(k.length === 1 && k[0].z === 0 && k[0].heard >= 3 && k[0].used >= 3 && k[0].q.join() === 'name,speak,friend', '录音和两个数存在手机的库里（哪几个问题也记着）', k);
    ok(m && m.d['0'] != null && Object.keys(m).sort().join() === 'd,off', '存档里只记哪天说过', m);
    ok(!/爸爸|妈妈|家长/.test(e), '大人看不到「爸爸妈妈」「家长」');
    await t.tap('home'); await t.W(600); ok(!await t.card(), '说过了：首页不再摆');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  });

  await job('ios', async () => {
    got.length = 0;
    const t = await open({ pub: true, native: { platform: 'ios', edition: 'sales', key: null, pin: null, net: 'ok', speech: { state: { auth: 'authorized', mic: 'granted', onDevice: true, available: true, locale: 'en-US' }, start: 'ok', fin: true } } });
    ok(await t.E(() => EchoTeach.held() && EchoTeach.ears().kind === 'sr' && !EchoTeach.ears().cloud), '没同意过；手机自己认得了');
    await t.E(l => { let i = 0; const F = window.__fakeNative; const st = EchoNative.speechStart.bind(EchoNative); EchoNative.speechStart = (id, op) => { const x = l[i++] || ''; F.speech.script = [[200, 'voice', 1], [500, 'partial', x]]; return st(id, op); }; }, SAID);
    await t.start(0);
    for (let i = 0; i < 3; i++) { if (!ok(await t.onQ(i), '第 ' + (i + 1) + ' 个问题')) break; const n = await t.E(() => __fakeNative.speech.feeds.length); await t.tap('mic'); const on = await t.until(n1 => __fakeNative.speech.feeds.length > n1 + 18, n, 40000); if (!i) ok(on && await t.E(() => TeachLesson.T.state().view === 'listen' && __mics > 0), '真的开着话筒：声音一段段送给手机的识别'); await t.tap('mic'); }
    ok(await t.atEnd(), '走到最后一页', await t.st());
    const k = await t.takes(), log = await t.E(() => __fakeNative.speech.log.filter(x => x.m === 'speechStart').map(x => x.opts));
    ok(k.length === 1 && k[0].sr && k[0].heard >= 3 && k[0].type === 'audio/wav' && k[0].ms > 3000 && k[0].size > 90000, '录到的声音在手机的库里', k);
    ok(log.length === 3 && log.every(x => x.long && !/name|from|speak|friend|Leo|Brazil/i.test(JSON.stringify(x))), '没把问题、答案交给识别', log);
    const sv = await t.E(() => { EchoGame.A.save(); const all = Object.keys(localStorage).map(x => x + '=' + localStorage.getItem(x)).join('\n'); return { riff: /UklGR|RIFF|audio\/wav/.test(all), said: /Brazil\. |two sisters|I speak Spanish and/i.test(all), min: EchoGame.S.teach.min, bak: Object.values(__fakeNative.backups).some(b => /UklGR|audio\/wav/.test(b.text)) }; });
    ok(!sv.riff && !sv.bak && !sv.said, '存档、备份里没有录音，也没有他说的话', sv);
    ok(!await t.E(() => __fakeNative.calls.some(c => ['wsOpen', 'wsSend', 'post', 'get'].includes(c)) || __net.length), '联网的原生方法一个都没叫，也没有 sendBeacon');
    clean(t, '一个请求都没发给服务器（页面只取了自己的文件）');
    // 对照：记账是好的
    await t.E(u => fetch(u + '/probe', { method: 'POST', body: 'x' }).catch(() => {}), far); await t.W(300); ok(got.some(x => /probe/.test(x)), '对照：真发一个，记账服务器记得到');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  });

  await job('self', async () => {
    got.length = 0;
    const t = await open({ pub: true });
    ok(await t.E(() => EchoTeach.ears().kind === 'self'), '这台手机认不了');
    await t.home(); ok(await t.card() === 1, '照样摆：能录就能比');
    await t.start(0);
    for (let i = 0; i < 3; i++) { await t.onQ(i); await t.tap('mic'); await t.W(3500); await t.tap('mic'); }
    ok(await t.atEnd(), '走到最后一页', await t.st());
    const k = await t.takes(), e = await t.text();
    ok(k.length === 1 && !k[0].sr && k[0].heard === 0 && k[0].n === 3 && /webm|ogg|mp4/.test(k[0].type) && k[0].size > 3000, '三句都录下来了', k);
    ok(/录下来了，这一次没有数句子/.test(e) && !/听懂了 0|用到 0/.test(e), '老实写没有数，不写 0 句', e);
    clean(t, '一个请求都没发给服务器');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  });

  await job('quiet', async () => {
    const t = await open({});
    await t.hear(['', { alts: [], loud: false, fail: 'unheard' }, '', '', '', '', '']); await t.start(0); await t.onQ(0);
    await t.tap('mic'); await t.W(700);
    const a = await t.E(() => ({ i: TeachLesson.T.state().step.i, skip: !!document.querySelector('[data-min=skip]'), say: document.querySelector('.te').innerText }));
    ok(a.i === 0 && !a.skip && /没听到声音/.test(a.say), '没出声：还在这一题，请他靠近一点再说', a);
    await t.tap('mic'); await t.W(700);
    ok((await t.st()).i === 0 && await t.p.locator('[data-min=skip]').count() === 1, '两次都没出声：多一个「这个先不说」');
    await t.tap('skip'); for (const i of [1, 2]) { await t.onQ(i); await t.tap('mic'); await t.W(500); await t.tap('mic'); await t.W(500); await t.tap('skip'); }
    ok(await t.atEnd(), '全都先不说：也走得到最后'); const e = await t.text();
    ok(/没有录到声音/.test(e) && !(await t.takes()).length, '一句都没说：不存、不写数', e);
    const m = JSON.parse(await t.min()); ok(m.d['0'] == null && m.off['0'], '不算说过，以后还能来', m);
    // 说的是别的语言
    ok(await t.talk(0, ['woe jow show ming', 'ni how', 'ta shi']), '说的是中文：也走得完'); const e2 = await t.text(), k2 = await t.takes();
    ok(/没有听懂的句子/.test(e2) && k2.length === 1 && k2[0].heard === 0 && k2[0].size > 10000, '录音留着，写「这一次没有听懂的句子」，不猜', [e2, k2]);
    await t.E(() => TeachMinute.wipeAll().then(() => { EchoGame.S.teach.min = { d: {}, off: {} }; }));
    // 引擎出错两次：换成只录音
    await t.hear([{ alts: [], fail: 'engine' }, { alts: [], fail: 'engine' }, SAID[0]]); await t.start(0); await t.onQ(0); await t.tap('mic'); await t.W(500); await t.tap('mic'); await t.W(500);
    ok((await t.st()).i === 0 && await t.p.locator('[data-min=skip]').count() === 1, '识别自己出错：不算他的，请再点一下；两次以后可以先不说');
    // 说到一半退出
    await t.tap('mic'); await t.until(() => TeachLesson.T.state().step.i === 1); await t.E(() => document.querySelector('.te-x').click()); await t.W(900);
    ok(!(await t.takes()).length && JSON.parse(await t.min()).d['0'] == null && await t.E(() => !TeachLesson.busy), '说到一半点 ✕：回首页，什么都不留，下次重新来');
    // 不能说
    await t.hear(SAID.slice(0, 3)); await t.start(0); await t.onQ(0); await t.tap('left'); await t.W(700);
    ok(await t.p.locator('.te-cover').count() === 1, '「现在不方便」：和上课一样弹那张纸');
    await t.E(() => { [...document.querySelectorAll('.te-cover .te-tag')][0].click(); }); await t.W(300); await t.E(() => { const g = document.querySelector('.te-cover .te-go'); if (g) g.click(); });
    ok(await t.until(() => TeachLesson.T.state().view === 'shut'), '选「不能说」：换成「这个要出声说」那一页，没有点一下就过的钮', await t.st());
    const e3 = await t.text(); ok(/这个要出声说/.test(e3) && /以后再说/.test(e3) && !await t.p.locator('.te-dune .te-reel').count(), '那一页写清楚、能以后再说', e3);
    await t.tap('go'); ok(await t.onQ(0), '「现在能说了」：回到刚才那个问题');
    await t.E(() => TeachLesson.stop()); await t.E(() => EchoTeach.setMode({ mute: true })); await t.home(); ok(!await t.card(), '开着「不能说」的时候首页不来问'); await t.E(() => EchoTeach.setMode({ mute: false }));
    // 话筒没给
    await t.E(() => { TeachLesson.T.hear(null); window.__micNo = true; }); await t.start(0); await t.onQ(0); await t.tap('mic');
    ok(await t.until(() => TeachLesson.T.state().view === 'shut'), '话筒没给：换成那一页', await t.st()); await t.W(700);
    ok(/麦克风/.test(await t.text()), '写着去哪儿打开麦克风', await t.text());
    await t.tap('left'); await t.W(700); ok(await t.E(() => !TeachLesson.busy) && JSON.parse(await t.min()).off['0'], '以后再说：回首页');
    await t.E(() => { window.__micNo = false; });
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  });

  await job('compare', async () => {
    const t = await open({ z: 2 });
    await t.put('en', 0, 1); await t.E(() => { EchoGame.S.teach.min = { d: { 0: 1 }, off: {} }; });
    ok(await t.talk(2, SAID), '第 3 座岛以后：四个问题说完');
    const rows = await t.E(() => [...document.querySelectorAll('.te-min-row')].map(b => b.innerText.replace(/\s+/g, ' '))), e = await t.text();
    ok(rows.length === 2 && /第 1 座岛/.test(rows[0]) && /听懂了 3 句.*用到 4 个/.test(rows[0]) && /第 3 座岛 · 这一次/.test(rows[1]), '和以前那次放在一起，各写各的两个数', rows);
    ok(/以前和现在/.test(e) && !/进步|变好了|更好|厉害|提高/.test(e), '只摆出来，不替他下结论', e);
    const n0 = await t.E(() => __play.length); await t.tap('go'); await t.W(500);
    const on1 = await t.E(() => [...document.querySelectorAll('.te-min-row')].map(b => b.classList.contains('on')));
    ok(on1[0] && !on1[1], '连着听：先放以前的', on1);
    ok(await t.until(() => { const r = [...document.querySelectorAll('.te-min-row')]; return r[1].classList.contains('on') && !r[0].classList.contains('on'); }, null, 8000), '再放这一次的');
    ok(await t.until(() => TeachLesson.T.state().view === 'heard', null, 15000) && await t.E(n => __play.length - n, n0) === 2, '两段都放完了，一段接一段', await t.E(n => __play.slice(n), n0));
    await t.tap('go'); await t.W(300); await t.tap('go'); await t.W(300); ok(!await t.p.locator('.te-min-row.on').count(), '再点一下：停');
    await t.tap('opt:1'); await t.W(300); ok(await t.E(() => document.querySelectorAll('.te-min-row')[1].classList.contains('on')), '点哪一行就放哪一段');
    await t.tap('home'); await t.W(500); ok(await t.E(() => !TeachLesson.busy), '放着的时候离开：回首页');
    const d = await t.drawer(); ok(/一分钟说说你自己/.test(d) && /听懂了/.test(d), '「再聊一次」里：能再听', d);
    ok(!/爸爸|妈妈|家长/.test(e), '大人看不到「爸爸妈妈」「家长」');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  });

  await job('lang', async () => {
    const t = await open({ course: 'es' });
    await t.put('en', 0, 1); await t.put('en', 2, 1);
    ok(await t.talk(0, ['Hola, me llamo Leo. Soy de Brasil.', 'Hablo español.', 'Este es mi amigo. Es de México.']), '学西语：说完第一次');
    ok(await t.p.locator('.te-min-row').count() === 1, '只看到西语的，不和英语的混在一起');
    const a = await t.takes('es'), b = await t.takes('en'); ok(a.length === 1 && a[0].lang === 'es' && b.length === 2, '英语的两段还在，没被盖掉', [a, b]);
    // 删掉：再问一次，只删西语的
    await t.home(); await t.E(() => EchoTeach.minute({ view: true })); await t.until(() => !!document.querySelector('[data-min=del]')); await t.atEnd(); await t.tap('del'); await t.W(600);
    ok(/找不回来/.test(await t.text()) && (await t.takes('es')).length === 1, '点删掉：先问一次，还没删');
    await t.E(() => document.querySelector('.te-cover .te-go').click()); await t.W(700); ok((await t.takes('es')).length === 1, '「留着」：不删');
    await t.tap('del'); await t.W(600); await t.E(() => document.querySelector('.te-cover .te-tag').click()); await t.W(1200);
    ok(!(await t.takes('es')).length && (await t.takes('en')).length === 2 && await t.E(() => !TeachLesson.busy), '删掉：西语的没了，英语的还在；回首页');
    await t.home(); ok(!await t.card() && !await t.drawer(), '删了以后：不再问这一次，抽屉里也没有空的一行');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  });

  await job('wipe', async () => {
    const t = await open({ z: 0 });
    await t.put('en', 0, 1); await t.put('es', 0, 1); await t.E(() => { EchoGame.S.teach.min = { d: { 0: 1 }, off: {} }; return TeachLesson.first && TeachLesson.clips.put('probe', 1); });
    ok(/一分钟说说你自己/.test(await t.E(() => TeachMinute.resetNote())) && /第一天那句/.test(await t.E(() => TeachMinute.accNote())), '清空进度、删除账号那两页各写了一句：录音也会删掉');
    // 真的走「清空进度」的那个按钮
    await t.E(() => { const c = a => { const b = document.createElement('button'); b.dataset.act = a; document.body.appendChild(b); b.click(); b.remove(); }; c('reset'); }); await t.W(500);
    const txt = await t.E(() => { const m = document.querySelector('#modal'); return m && !m.hidden ? m.innerText : ''; });
    ok(/一分钟说说你自己/.test(txt), '清空进度那一页上看得到', txt);
    await t.p.fill('#reset-in', '清空');
    await t.E(() => { const b = document.createElement('button'); b.dataset.act = 'resetGo'; document.body.appendChild(b); b.click(); b.remove(); }); await t.W(1500);
    const a = [await t.takes('en'), await t.takes('es'), await t.E(() => (EchoGame.S.teach || {}).min || null)];
    ok(!a[0].length && a[1].length === 1 && (!a[2] || !a[2].d || !Object.keys(a[2].d).length), '清空进度：这门语言的录音真的没了；别的语言的进度没清，录音也留着', a);
    ok(await t.E(async () => { await TeachMinute.wipeAll(); return (await TeachMinute.takes('es')).length === 0; }), '删除账号用的那一个：所有语言的都删');
    const src = fs.readFileSync(path.join(ROOT, 'account.js'), 'utf8'), i = src.indexOf('TeachMinute.wipeAll'), del = src.indexOf('ac-deleted', i);
    ok(i > 0 && del > i && del - i < 400, 'account.js：删成了账号就叫它');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  });

  await job('kid', async () => {
    const t = await open({ who: 'kid' });
    ok(await t.talk(0, SAID.slice(0, 3)), '9–12 岁：同一套'); const e = await t.text();
    ok(/爸爸妈妈可以在这台手机上听/.test(e), '多一句安静的话', e);
    const t2 = await open({ who: 'teen', ui: 'en' }); ok(await t2.talk(0, SAID.slice(0, 3)), '13–17 岁'); const e2 = await t2.text();
    ok(!/parent|mom|dad/i.test(e2) && /Understood \d+ sentences/.test(e2), '青少年没有那一句；英文界面', e2);
    ok(!t.errs.length && !t2.errs.length, '没有报错', t.errs.concat(t2.errs)); await t.ctx.close(); await t2.ctx.close();
  });

  await br.close(); s.close(); acct.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
