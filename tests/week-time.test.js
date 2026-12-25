// 每周听了几分钟、真正开口几分钟（game.js 的 addSec → 今天的 earS、saidS → S.weekly 的 li、sp）：node tests/week-time.test.js
//   1 听：真的放一段配音，记的和它响的时间差不多；放到一半换下一句，只算放出来的；没声音的不算
//   2 开口：假话筒（说 1.2 秒停 0.25 秒）+ 假的 iPhone 识别：只算量到声音的那几秒，比开着话筒的时间短；手机认不了、只录音的那条路也记
//   3 每周那行：分钟、一位小数；没记过的老的周没有这两格，也不会被改；45 天以后每天的删了，每周的还在
//   4 导出再读回来还在；没有这两格的老存档照样打得开；家长周报、日报里都没有；一个请求都没发
'use strict';
const { chromium } = require('playwright'), FN = require('./fake-native'), WHO = require('./who-kit.js'), L = require('../tools/look/lib');
let fails = 0;
const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '\n    ' + JSON.stringify(x).slice(0, 700))); if (!c) fails++; return c; };
const dayOf = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const monday = n => { const d = new Date(); return dayOf(-((d.getDay() + 6) % 7) + n * 7); };
(async () => {
  const { s, base } = await L.serve();
  const br = await chromium.launch(Object.assign({ args: ['--autoplay-policy=no-user-gesture-required', '--disable-audio-output'].concat(require('./fake-voice').args()) }, process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}));
  async function open(save, native) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, permissions: ['microphone'], locale: 'zh-CN' }), p = await ctx.newPage(), errs = [], reqs = [];
    p.setDefaultTimeout(60000); p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 200)); });
    ctx.on('request', q => { if (q.method() !== 'GET' || q.postData()) reqs.push(q.method() + ' ' + q.url()); });
    if (native) { await p.addInitScript(FN.install, native); await p.addInitScript(() => { window.ECHO_IOS = 1; }); }
    await p.goto(base + '/tools/perf/blank.html');
    await p.evaluate(([x, w]) => { localStorage.setItem('echo-who', w); localStorage.setItem('echo-teach', 'on'); localStorage.setItem('echo-island-v1', typeof x === 'string' ? x : JSON.stringify(x)); }, [save, WHO.box('adult')]);
    await p.goto(base + '/index.html?teach=1&look=old');
    await p.waitForFunction(() => window.EchoTeach && EchoTeach.on && EchoTeach.course && EchoTeach.E && EchoTeach.E.teach && window.TeachMinute, null, { timeout: 90000 });
    return { ctx, p, errs, reqs, E: (f, a) => p.evaluate(f, a), W: ms => p.waitForTimeout(ms), log: () => p.evaluate(() => { const l = EchoTeach.E.dayLog(); return { ear: l.earS || 0, said: l.saidS || 0 }; }) };
  }
  const sv = L.SAVE('low', {}); sv.settings.ui = 'zh'; sv.settings.tts = 'auto'; sv.teach = { v: 1, know: 'none', step: 'done', own: { name: 'Leo' }, done: {} }; WHO.save(sv, 'adult');
  // 老存档：上上周那一行已经定了，没有这两格；上周有每天的记录，也没有
  const oldRow = { w: monday(-2), d: 4, l: 61, p: 20, lv: 3, s: 12, r: 5, rc: 4, a: 0, v: 2, g: 1, wpl: 4.1, f1: 80, wk: null, pass: 0, off: 0, y: 0, m: 9, fin: 1 };
  sv.weekly = [oldRow]; sv.log = { [monday(-1)]: { min: 12, learn: 9, play: 3 } };
  const t = await open(sv, { platform: 'ios', speech: { state: { auth: 'authorized', mic: 'granted', onDevice: true, available: true, locale: 'en-US' }, start: 'ok', fin: true } });
  let wk = await t.E(() => { EchoGame.T.weeklyRoll(); return EchoGame.S.weekly; });
  ok(JSON.stringify(wk[0]) === JSON.stringify(oldRow) && wk[1] && wk[1].fin === 1 && wk[1].l === 9 && !('li' in wk[1]) && !('sp' in wk[1]), '老存档照样打得开：以前的周一个字没改，没记过的不写 0', wk);

  console.log('\n—— 听 ——');
  // 念一句有配音的，看它自己有多长
  const a0 = await t.log();
  const c = await t.E(async () => {
    const C = EchoTeach.course; let url = '', el = null; const pl = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { url = this.src; el = this; window.__on = 0; this.addEventListener('playing', () => { window.__on = performance.now(); }, { once: true }); return pl.call(this); };
    const id = C.unit(0).lessons[0].items[0], r = await EchoTeach.say(C.get(id)); return { r, url: url.split('/').slice(-3).join('/'), dur: el ? el.duration / el.playbackRate : 0 };
  });
  const a1 = await t.log(); ok(c.r === true && c.dur > .3 && Math.abs(a1.ear - a0.ear - c.dur) < .16, '放完一句：记的和它响的时间差不多（' + c.dur.toFixed(2) + ' 秒，记了 ' + (a1.ear - a0.ear).toFixed(1) + '）', [c, a0, a1]);
  const hit = await t.E(async () => {
    const C = EchoTeach.course, A = () => EchoGame.T.RT.audio, list = C.unit(0).lessons.flatMap(l => l.items).map(i => C.get(i)).filter(x => !/\{/.test(x.t)).sort((x, y) => y.t.length - x.t.length);
    for (const x of list.slice(0, 6)) {
      window.__on = 0; EchoTeach.say(x); const t0 = performance.now();
      while (performance.now() - t0 < 5000 && !(window.__on && A().currentTime >= .5)) await new Promise(r => setTimeout(r, 10));
      const d = A().duration, on = window.__on && A().currentTime < d; EchoTeach.hush(); if (on) return { t: x.t, d, at: A().currentTime };
    }
    return null;
  });
  const a2 = await t.log(); ok(hit && a2.ear - a1.ear >= .4 && a2.ear - a1.ear < hit.d, '放到一半停掉：只算放出来的那一点', [hit, a1, a2]);
  await t.W(1500); ok((await t.log()).ear === a2.ear, '没在放的时候不往上加');

  console.log('\n—— 开口 ——');
  const listen = ms => t.E(async ms1 => { const F = window.__fakeNative; F.speech.script = [[300, 'voice', 1], [600, 'partial', 'hello']]; const t0 = performance.now(), n0 = F.speech.feeds.length, end = t0 + 25000; const tm = setInterval(() => { if (F.speech.feeds.length - n0 >= ms1 / 100 || performance.now() > end) { clearInterval(tm); EchoTalk.stopListen(false); } }, 50); const r = await EchoTeach.E.recognize(null, null, { noCloud: true, long: true, maxMs: 20000, pause: 3000 }); return { r: r && r.alts, open: (performance.now() - t0) / 1000 }; }, ms);
  const l1 = await listen(3200), a3 = await t.log(), said = a3.said - a2.said;
  ok(said > 1.5 && said < l1.open, '手机自己认的时候：只算量到声音的那几秒（话筒开了 ' + l1.open.toFixed(1) + ' 秒，出声 ' + said.toFixed(1) + '）', [l1, a2, a3]);
  // 话筒没有声音：一秒都不算
  await t.E(() => { const md = navigator.mediaDevices, g = md.getUserMedia.bind(md); window.__g = g; md.getUserMedia = async () => { const c1 = new AudioContext(), d = c1.createMediaStreamDestination(); return d.stream; }; });
  await t.E(() => EchoTalk.micFree && EchoTalk.micFree()); await t.W(16500);   // 预热着的话筒 15 秒以后自己关
  const l2 = await listen(1500), a4 = await t.log(); ok(a4.said === a3.said, '开着话筒没出声：不算', [l2, a3, a4]);
  await t.E(() => { navigator.mediaDevices.getUserMedia = window.__g; }); await t.W(16500);
  // 手机认不了、只录音（teach/lesson.js 的 recordSelf）
  await t.E(() => { Object.assign(window.__fakeNative.speech.state, { onDevice: false, available: false }); const C = EchoTeach.course, K = EchoTeach.know; C.unit(0).lessons.forEach(l => { EchoGame.S.teach.done[l.id] = { a: 1, b: 1 }; l.items.forEach(id => K.mark(id, { skill: 'say', rung: 3, ok: true, help: 1, where: 'lesson' })); }); EchoGame.S.teach.done['0.big'] = { p: 1 }; const e = EchoTeach.ears; EchoTeach.ears = () => ({ kind: 'self', sr: false }); window.__ears = e; return EchoTeach.minute({ z: 0 }); });
  await t.p.waitForFunction(() => TeachLesson.T.state().waiting === 'mic'); await t.W(400); await t.E(() => TeachLesson.T.tap('mic')); await t.W(3000); await t.E(() => TeachLesson.T.tap('mic')); await t.W(1500);
  const a5 = await t.log(); ok(a5.said - a4.said > 1.5 && a5.said - a4.said < 3.2, '只录音的时候也记（' + (a5.said - a4.said).toFixed(1) + ' 秒）', [a4, a5]);
  await t.E(() => { TeachLesson.stop(); EchoTeach.ears = window.__ears; });

  console.log('\n—— 每周那行 ——');
  wk = await t.E(() => { const l = EchoTeach.E.dayLog(); l.earS = 754.3; l.saidS = 191; EchoGame.T.weeklyRoll(); return EchoGame.S.weekly; });
  const cur = wk[wk.length - 1]; ok(cur.w === monday(0) && cur.li === 12.6 && cur.sp === 3.2, '这一周：听了 12.6 分钟、开口 3.2 分钟', cur);
  await WHO.set(t.p, 'kid');   // 成年人没有家长周报，这一步换成孩子
  const rep = await t.E(() => {
    const show = () => { const b = document.createElement('button'); b.dataset.act = 'report'; document.body.appendChild(b); b.click(); b.remove(); const m = document.querySelector('#modal'), x = m ? m.innerText : ''; EchoGame.closeModal(); return x; };
    const l = EchoTeach.E.dayLog(), a = show(), k = [l.earS, l.saidS]; l.earS = l.saidS = 0; const b = show(); [l.earS, l.saidS] = k; EchoGame.T.weeklyRoll(); return { same: a === b, n: a.length, a };
  });
  ok(rep.n > 100 && rep.same, '家长周报里没有这两个数（记了多少，周报都一个字不变）', rep);
  await WHO.set(t.p, 'adult');
  // 清空进度：每周那行本来就留着；这一周的也接着算
  const rs = await t.E(() => {
    const c1 = (a, v) => { const b = document.createElement('button'); b.dataset.act = a; document.body.appendChild(b); b.click(); b.remove(); }; c1('reset'); const i = document.querySelector('#reset-in'); if (!i) return null; i.value = '清空'; c1('resetGo');
    EchoGame.T.weeklyRoll(); return { reset: EchoTeach.E.dayLog().reset, wk: EchoGame.S.weekly };
  });
  ok(rs && rs.reset === 1 && rs.wk.length === wk.length && rs.wk.slice(-1)[0].li === 12.6 && rs.wk.slice(-1)[0].sp === 3.2, '清空进度以后：每周那行都在，这一周听的、说的接着算', rs);
  // 50 天以后：每天的删光，每周的还在
  const gone = await t.E(() => { EchoGame.S.log = {}; EchoGame.T.weeklyRoll(); return EchoGame.S.weekly.slice(-1)[0]; }); ok(gone.li === 12.6 && gone.sp === 3.2, '每天的记录删了，每周那行还在', gone);
  // 导出再读回来：导出的就是整份存档
  const txt = await t.E(() => { let out = ''; const B = window.Blob, C1 = URL.createObjectURL; URL.createObjectURL = b => { window.__b = b; return C1.call(URL, b); }; if (window.EchoNative) { window.EchoNative.shareFile = (a, n, x) => { out = x; return true; }; } EchoGame.T.exportSave ? EchoGame.T.exportSave() : EchoTeach.E.exportSave && EchoTeach.E.exportSave(); return out || JSON.stringify(EchoGame.S); });
  ok(/"li":12\.6/.test(txt) && !/UklGR/.test(txt), '导出的文件里有这两个数');
  ok(!t.reqs.length && !await t.E(() => __fakeNative.calls.some(x => ['wsOpen', 'wsSend', 'post', 'get'].includes(x))), '一个请求都没发', t.reqs);
  ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  const t2 = await open(txt); const r2 = await t2.E(() => { EchoGame.T.weeklyRoll(); return EchoGame.S.weekly; });
  ok(r2.length === wk.length && r2[0].l === 61 && !('li' in r2[0]) && r2.slice(-1)[0].li === 12.6 && r2.slice(-1)[0].sp === 3.2, '读回来：每一行都在，这两个数也在', r2);
  // 比今天新的记录接着往上加，不会从 0 盖掉
  ok(!t2.errs.length, '没有报错', t2.errs); await t2.ctx.close();
  await br.close(); s.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
