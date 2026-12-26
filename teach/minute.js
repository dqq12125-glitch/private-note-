// 回声岛 · 「一分钟说说你自己」（window.TeachMinute；规矩和每一条为什么这样定：tools/teach/TEACH.md §9）
// 第 1、3、6 座岛和最后一座岛的大聊天以后各一次：回声博士问三个问题（以后每次再加一个新的），没有提示、不打分。一共说一分钟左右，录下来；
// 说完只写「听懂了 7 句，用到 11 个带回来的回声」，和以前那次放在一起，两段录音可以连着听——听得出自己变了多少，就是这个功能的全部。
//
// 录音只在这台手机里：teach/lesson.js 那个库（TeachLesson.clips，和第一天那句录音同一个），键 min.语言.岛号，一门语言一座岛一份。
//   不进存档 S（所以不在导出的存档、备份、周报里），不上传。存档里只记哪天说过、哪天说了「以后再说」（S.teach.min，跟着这门课的存档走）。
//   数出来的两个数、日期和录音放在同一条里：删了录音就什么都不剩。听写出来的字数完就丢，哪儿都不存。
//   16 kHz 单声道 16 位，一秒 32 KB；一个问题最长 20 秒，说一次最多 2.6 MB，四次加起来一门语言最多 10 MB（平常 4–5 MB）
// 听写走的就是上课那条路（x.listen）：手机自己认，或者同意过、登录过的走服务器，这里不另开路；从不把「该说什么」告诉识别。
//
// 接口：TeachMinute.due(td, 今天) → null | { z, card }      现在有没有没说过的（card：首页要不要摆那张卡）
//       TeachMinute.run({ lang, z } | { lang, view: true })   → 给 TeachLesson.start 的 run（两种一页：minute 问一句，minuteEnd 听一听）
//       TeachMinute.card(K, 重画) / row(makeRow, 关抽屉)       首页的卡 / 「再聊一次」「我的」里的那一行（teach/home.js）
//       TeachMinute.wipe(语言) / wipeAll()                      清空进度 / 删除账号的时候删录音；resetNote() / accNote() 那两页上的一句话
//       TeachMinute.tally(听到的字[], { course, know, match }) → { heard, used: [回声] }；lines() 要录音的句子
(function (root, make) {
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') {
    window.TeachMinute = M;
    if (window.TeachSteps) Object.assign(window.TeachSteps, M.steps);
  }
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  // ==================== 什么时候、问什么 ====================
  const AT = [0, 2, 5, 12], WHO = 'echo', AGAIN = 3;   // 第 1、3、6 座岛和最后一座岛的大聊天以后；回声博士问；说了「以后再说」隔 3 天首页再摆一次
  // ★ name、speak、friend 这三个每次都问，而且【永远不改字】——以后哪个版本都不许动，一个标点也不动，配音也不重录：
  //   问的不一样，前后两段录音就比不出来了，手机里已经存着的那一段也作废。要问别的，另加一个编号。tests/teach-minute.test.js 里抄了一份，改了就红。
  //   全用第 1 座岛教过的词，第 1 座岛就答得了；后来学的（家人、样子、喜欢什么、去过哪儿）也都说得进去。
  //   「会说什么话」不用 languages（没教过）、idiomas（第 5 座岛才有），用问号后面的两个例子带出来
  // 后面三个各问一次，排在最后，用那座岛刚教的：家人、有空的时候做什么、昨天做了什么
  const Q = {
    name: { en: "Hi! What's your name? Where are you from?", es: '¡Hola! ¿Cómo te llamas? ¿De dónde eres?', ja: 'こんにちは！お名前は？どこから来ましたか？', zh: '你好！你叫什么名字？你是哪里人？' },
    speak: { en: 'What do you speak? English? Spanish?', es: '¿Qué hablas? ¿Español? ¿Inglés?', ja: '日本語ができますか？英語は？', zh: '你会说什么？中文？英语？' },
    friend: { en: "And your friend? Where's your friend from?", es: '¿Y tu amigo? ¿De dónde es?', ja: 'お友だちは？どこから来ましたか？', zh: '你朋友呢？他是哪里人？' },
    family: { en: 'And your family? Do you have brothers or sisters?', es: '¿Y tu familia? ¿Tienes hermanos?', ja: 'ご家族は？ごきょうだいはいますか？', zh: '你家有几口人？你有兄弟姐妹吗？' },
    free: { en: 'What do you do in your free time? Why?', es: '¿Qué haces en tu tiempo libre? ¿Por qué?', ja: '休みの日は何をしていますか？どうしてですか？', zh: '你有空的时候做什么？为什么？' },
    yesterday: { en: 'What did you do yesterday? How was it?', es: '¿Qué hiciste ayer? ¿Qué tal estuvo?', ja: '昨日は何をしましたか？どうでしたか？', zh: '你昨天做了什么？你觉得怎么样？' },
  };
  const SAME = ['name', 'speak', 'friend'], MORE = { 2: 'family', 5: 'free', 12: 'yesterday' };
  const asks = (lang, z) => SAME.concat(MORE[z] || []).filter(id => Q[id][lang]).map(id => ({ id, t: Q[id][lang] }));
  const lines = () => ['en', 'es', 'ja', 'zh'].flatMap(lang => Object.keys(Q).map(id => ({ id: 'min.' + id, lang, text: Q[id][lang], speaker: WHO })));

  // 存档里的那一格：{ d: { 岛号: 哪天说的 }, off: { 岛号: [哪天说的以后再说, 第几次] } }
  const slot = td => { const m = td.min && typeof td.min === 'object' ? td.min : (td.min = {}); if (!m.d) m.d = {}; if (!m.off) m.off = {}; return m; };
  // 只看过了大聊天的最后一座（第 1 座岛那次一直没说、第 3 座岛也过了：就问第 3 座岛的，不连着问两遍）。找起点时跳过的岛不算：没在那儿聊过
  function due(td, day) {
    const done = (td && td.done) || {}, m = (td && td.min) || {}, z = AT.filter(i => done[i + '.big'] && done[i + '.big'].p != null).pop();
    if (z == null || (m.d && m.d[z] != null)) return null;
    const off = m.off && m.off[z];
    return { z, card: !off || (off[1] < 2 && day - off[0] >= AGAIN) };   // 说了两次「以后再说」：首页不再摆，「再聊一次」里一直有
  }
  const mark = (td, z, day) => { slot(td).d[z] = day; };
  const later = (td, z, day) => { const o = slot(td).off; o[z] = [day, ((o[z] || [])[1] || 0) + 1]; };

  // ==================== 数一数 ====================
  // 听懂了几句：一句里有教过的回声，或者大半的词都是这门课里有的。用到几个带回来的：上课时带回来过的回声（know.inLesson），同一个说两遍算一个。
  // 说的是别的语言：听写出来的是乱字，know 很低，一句都不算——不猜、不夸
  const LEAST = { en: 3, es: 3, zh: 4, ja: 5 };   // 没有整句教过的，至少要这么长才算一句
  function tally(texts, o) {
    const used = new Set(), C = o.course, l = C.lang, mine = new Set(C.order.filter(id => o.know.inLesson(id))), opt = Object.assign(o.match.options(C, {}), { mine });
    let heard = 0;
    (texts || []).forEach(t => String(t || '').split(/[.?!。？！…\n]+/).forEach(s => {
      if (!s.trim()) return;
      const r = o.match.scan(s, opt);
      if (r.know < .6 || (!r.got.length && r.n < LEAST[l])) return;
      heard += Math.max(1, r.got.filter(g => !g.on).length);
      r.got.forEach(g => { const id = g.ids.find(i => mine.has(i)); if (id) used.add(id); });
    }));
    return { heard, used: [...used] };
  }

  // ==================== 声音 ====================
  const RATE = 16000, HEAD = 44;
  const pcm = u8 => { const b = u8.slice(HEAD, HEAD + ((u8.length - HEAD) >> 1) * 2); return new Int16Array(b.buffer, 0, b.length >> 1); };
  const loudAt = (a, i, n) => { let s = 0; for (let k = i; k < i + n; k++) s += a[k] * a[k]; return Math.sqrt(s / n) / 32768 > .012; };
  // 出声的毫秒数（20 毫秒一格）
  function voiced(u8) { const a = pcm(u8), n = RATE / 50; let c = 0; for (let i = 0; i + n <= a.length; i += n) if (loudAt(a, i, n)) c++; return c * 20; }
  // 去掉头尾没出声的（前后各留 0.25 秒）：两段连着听的时候不用干等，也省地方
  function trim(a) {
    const n = RATE / 50, on = []; for (let i = 0; i + n <= a.length; i += n) if (loudAt(a, i, n)) on.push(i);
    return on.length ? a.subarray(Math.max(0, on[0] - RATE / 4), Math.min(a.length, on[on.length - 1] + n + RATE / 4)) : a;
  }
  function wavOf(list) {
    const gap = new Int16Array(RATE * .6), all = []; list.forEach((a, i) => { if (i) all.push(gap); all.push(a); });
    const n = all.reduce((s, a) => s + a.length, 0), out = new Int16Array(HEAD / 2 + n), d = new DataView(out.buffer), str = (p, t) => { for (let i = 0; i < t.length; i++) d.setUint8(p + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); str(36, 'data'); d.setUint32(40, n * 2, true);
    let p = HEAD / 2; all.forEach(a => { out.set(a, p); p += a.length; });
    return new Uint8Array(out.buffer);
  }
  // 几句回答拼成一段（中间空 0.6 秒）；手机录的压缩格式拼不了，一句一个，放的时候接着放
  function join(got) {
    const parts = []; let run = [], ms = 0;
    const flush = () => { if (run.length) { const w = wavOf(run); parts.push({ type: 'audio/wav', buf: w }); ms += (w.length - HEAD) / 32; run = []; } };
    got.forEach(g => { if (g.wav && g.wav.byteLength > HEAD) run.push(trim(pcm(g.wav))); else if (g.buf && g.buf.byteLength) { flush(); parts.push({ type: g.type, buf: g.buf }); ms += g.ms || 0; } });
    flush();
    return { parts, ms: Math.round(ms) };
  }

  // ==================== 手机里的库 ====================
  const key = (lang, z) => 'min.' + lang + '.' + z, store = () => root.TeachLesson && root.TeachLesson.clips;
  const soon = (p, ms, v) => Promise.race([Promise.resolve(p).catch(() => v), new Promise(r => setTimeout(() => r(v), ms))]);   // 有的手机第一次开库很久不回话：不让人干等
  async function takes(lang) {
    const D = store(); if (!D) return [];
    const list = await soon(Promise.all(AT.map(z => D.get(key(lang, z)))), 4000, []);
    return list.filter(r => r && r.parts && r.parts.length);
  }
  const wipe = lang => { hush(); const D = store(); return D ? D.wipe('min.' + lang + '.') : Promise.resolve(false); };
  // 删除账号：手机里所有的录音，连第一天那句
  const wipeAll = () => { hush(); const D = store(), F = root.TeachLesson && root.TeachLesson.first; return Promise.all([D ? D.wipe('min.') : false, F ? F.drop() : null]).then(r => r[0]); };
  const size = list => list.reduce((s, r) => s + r.parts.reduce((a, p) => a + (p.buf.byteLength || p.buf.length || 0), 0), 0);
  const mb = n => { const v = Math.max(.1, n / 1048576); return v.toFixed(1); };

  // ---------- 放录音：一段接一段；离开这一页、切到后台就停 ----------
  let PL = null;
  function hush() { const p = PL; PL = null; if (p) p.end(false); }
  // o：onAt(第几段, 放到几成)、dead() 页面还在不在 → Promise<放完了没有>
  function play(list, o) {
    hush();
    const mus = root.EchoMusic, a = new Audio(), q = list.flatMap((r, i) => r.parts.map((p, k) => ({ i, p, k, of: r.parts.length })));
    let url = '', done = false, tm = 0;
    if (mus && mus.hold) mus.hold(true);
    return new Promise(res => {
      const me = PL = {
        end(ok) {
          if (done) return; done = true; if (PL === me) PL = null; clearTimeout(tm); clearInterval(watch);
          try { a.pause(); a.removeAttribute('src'); } catch (e) { /* 忽略 */ }
          if (url) URL.revokeObjectURL(url); if (mus && mus.hold) mus.hold(false); res(ok);
        },
      };
      const watch = setInterval(() => { if ((o.dead && o.dead()) || document.hidden) me.end(false); else if (q[0] && a.duration > 0 && isFinite(a.duration)) o.onAt(q[0].i, (q[0].k + Math.min(1, a.currentTime / a.duration)) / q[0].of); }, 80);
      const next = () => {
        if (done) return; if (!q.length) { me.end(true); return; }
        if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([q[0].p.buf], { type: q[0].p.type })); a.src = url; o.onAt(q[0].i, q[0].k / q[0].of);
        try { const p = a.play(); if (p && p.catch) p.catch(() => { if (!done && a.src) me.end(false); }); } catch (e) { me.end(false); }
      };
      a.onended = () => { const was = q.shift(); tm = setTimeout(next, q[0] && q[0].i !== was.i ? 700 : 300); };   // 换到下一次的录音：多停一下，听得出是另一段
      a.onerror = () => { if (!done) me.end(false); };
      next();
    });
  }

  // ==================== 两种一页（登记进 TeachSteps，上课的壳子照跑）====================
  const T = () => root.EchoTeach, t = (k, v) => T().t('min.' + k, v), mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const leave = x => { if (!x || !x.dead) T().home(true); };
  const FREE = { maxMs: 16000, pause: 3000 };   // 一个问题最长 16 秒（字还在往外冒就再给 4 秒）；停 3 秒才算说完：没有提示，要给人想的工夫
  const FULL = 10000;                           // 出声满 10 秒，风筝染满（只是「在录」的样子，不是分数）

  function run(o) {
    const list = o.view ? [] : asks(o.lang, o.z), got = [], job = { kind: 'minute', unit: 0, z: o.z, who: WHO, min: 1 }; let i = 0, end = false;
    return {
      z: o.z, got, of: list.length,
      next: () => (i < list.length ? { kind: 'minute', i, id: list[i].id, q: list[i].t } : end ? null : { kind: 'minuteEnd', view: !!o.view }),
      done(step, res) { if (step.kind === 'minute') { if (res && res.got) got[step.i] = res.got; i = step.i + 1; } else end = true; return { ok: true }; },
      mode() {}, noisy() {}, info: () => ({ job, c: {}, q: [] }),
    };
  }

  // 问一句，听他说
  function minute(x, step) {
    const r = x.run, scr = x.screen({ sand: true });
    const pos = () => ({ side: x.K_root.classList.contains('te-w') ? 'right' : 'front' });   // 横着拿：站右边，不然被风筝挡住脸，整个人就收走了（stage.js）
    x.st.place(x.placeOf(WHO)); x.st.person(WHO, 'talk', pos()); x.st.monster(x.monId(), 'wait', { side: 'left' });
    if (x.mode.mute || x.ears().kind === 'none') return shut(x, scr);
    const train = x.K.train(Array.from({ length: r.of }, (_, i) => Object.assign(x.K.look(i), { on: !!r.got[i] })), { now: step.i, label: x.t('of', { n: step.i + 1, of: r.of }) });
    scr.mid.appendChild(train);
    const say = { t: step.q, v: step.q, who: WHO }, dark = () => { scr.sky.innerHTML = ''; scr.sky.appendChild(x.K.strip({ t: step.q, small: true, dye: 'sea' })); x.syncDune(); };
    const kite = x.K.kite(Object.assign({ icon: 'spk', fill: 0, tilt: 1.2, label: x.t('listen'), onTap: () => ask() }, x.K.look(step.i)));
    if (x.mode.deaf) dark(); else scr.sky.appendChild(kite);
    let busy = false, over = false, quiet = 0, broke = 0, only = false, lv = 0, last = 0, skip = null, tap = null;
    // 问句不写出来（没有提示）；放不出声音、听不见的人才写
    const ask = async slow => {
      if (busy || over || x.dead || x.mode.deaf) return;
      x.st.person(WHO, 'talk', pos());
      const ok = await x.sayLine(say, { slow: !!slow, who: WHO });
      if (x.dead || over) return;
      x.st.person(WHO, 'listen', pos());
      if (ok === false) {
        dark(); x.K.toast(x.t('nosound'), { icon: 'noear', ms: 3000 });
        // 提示条摆到字条下面：这时候要看的就是那几个字，不能盖住
        const el = x.K_root.querySelector('.te-toast'), st = scr.sky.querySelector('.te-strip'), y = x.K_root.getBoundingClientRect().top, b = st && st.getBoundingClientRect();
        if (el && b && el.offsetTop + el.offsetHeight > b.top - y) el.style.top = Math.round(b.bottom - y + 10) + 'px';
      }
    };
    scr.dune.appendChild(x.K.title(step.i ? x.t('of', { n: step.i + 1, of: r.of }) : t('h')));
    if (!step.i) scr.dune.appendChild(x.K.note(t('p')));
    const reel = x.K.reel({ label: t('tap'), onTap: () => tap() });
    const hand = x.K.hand({
      left: x.K.side({ t: x.t('quiet'), icon: 'hush', onTap: () => { if (!busy) x.quiet(); } }), reel,
      right: x.K.side({ t: x.t('slow'), icon: 'slow', onTap: () => ask(true) }), say: t('tap'),
    });
    scr.dune.appendChild(hand); x.syncDune();
    return new Promise(resolve => {
      const fin = got => { if (over) return; over = true; x.waiting(''); if (skip) skip.remove(); resolve({ ok: true, got }); };
      const refuse = () => { over = true; T().micNo(true); resolve('__RESTART__'); };   // 话筒被拒：重画这一步，换成下面 shut 那一页
      const idle = say1 => { reel.state('ready', t('tap')); hand.say(say1); x.view('ready'); x.waiting('mic'); };
      // 两次都没录到：可以先不说这个，去下一个问题
      const offerSkip = () => { if (skip) return; skip = x.K.plain({ t: t('skip'), onTap: () => { if (!busy) fin(null); } }); skip.dataset.min = 'skip'; scr.dune.appendChild(skip); x.syncDune(); };
      const meter = v => { const now = performance.now(), dt = last ? Math.min(60, now - last) : 0; last = now; if (v > .02) lv += dt; kite.dye(Math.min(1, lv / FULL), 0); };
      tap = async () => {
        if (over || x.dead) return;
        if (busy) { x.stopListen('soft'); return; }
        const ear = x.ears(); if (ear.kind === 'none') { refuse(); return; }
        const self = only || ear.kind !== 'sr';   // 手机现在认不了：只录下来，不数
        busy = true; last = 0; x.view('listen'); x.waiting('mic'); reel.state('listen', x.t('mic.stop')); hand.say(x.t('mic.rec')); x.st.person(WHO, 'listen', pos());
        const rec = await x.listen({ self, free: FREE, onLevel: meter, step });
        busy = false; if (over || x.dead) return;
        if (rec.fail === 'mic') { refuse(); return; }
        const text = (rec.alts || [])[0] || '', on = rec.wav ? voiced(rec.wav) : rec.voiced || 0;
        if (text || on >= 500) {   // 认不出字也算说了：录音留着，数的时候不算（说的是别的语言也在这儿）
          const got = { id: step.id, text, sr: !self, wav: rec.wav || null, buf: rec.blob ? new Uint8Array(await rec.blob.arrayBuffer()) : null, type: rec.blob ? rec.blob.type : '', ms: rec.ms || 0 };
          if (x.dead) return;
          over = true; x.waiting(''); x.markVoice(); train.on(step.i, true); if (skip) skip.remove();
          await x.beat('talk', { reel, hand, text: x.t('loud'), fx: () => { kite.dye(1, x.fast ? 0 : 420); return x.wait(420); } });   // 停一拍再换页
          resolve({ ok: true, got }); return;
        }
        // 下面都没录到：不算什么，原样再来。认不了的（模型没下好、引擎出错两次）换成只录音
        if (rec.fail === 'nokey') { only = true; idle(x.t('mic.retry')); return; }
        if (rec.fail === 'engine' || rec.fail === 'net' || rec.fail === 'key' || rec.norec) { if (++broke > 1) { only = true; offerSkip(); } idle(x.t('mic.retry')); return; }
        if (rec.stopped || rec.fail === 'stop' || rec.fail === 'mute') { idle(x.t('mic.retry')); return; }
        if (++quiet > 1) offerSkip();
        idle(x.t('soft')); ask(quiet > 1);
      };
      x.setTap({ mic: () => reel.click(), left: () => x.quiet(), right: () => ask(true), skip: () => skip && skip.click() });
      idle(t('tap')); ask();
    });
  }
  // 现在不能说、话筒没开：不换成点的（这一样只有用声音说才有意义），不催，留到以后
  function shut(x, scr) {
    const none = x.ears().kind === 'none';
    x.st.person(WHO, 'idle', { side: 'front' }); x.view('shut'); x.waiting('go');
    scr.dune.append(x.K.title(t('mute')), x.K.note(none ? x.t('nomic.where') : t('mute.p')));
    const go = x.K.go({ t: t(none ? 'mic' : 'can'), icon: 'mic', onTap: () => { if (none) T().micNo(false); if (none && x.ears().kind === 'none') { x.K.toast(x.t('nomic.where'), { icon: 'nomic', ms: 4000 }); return; } x.setMode({ mute: false, deaf: x.mode.deaf }); again(); } });
    const no = x.K.plain({ t: t('off'), onTap: () => { if (x.dead) return; later(x.know.data(), x.run.z, x.know.day()); x.save(); leave(x); } });
    scr.dune.append(go, no); x.setTap({ go: () => go.click(), left: () => no.click() }); x.syncDune();
    let again; return new Promise(r => { again = () => r('__RESTART__'); });
  }

  // 说完了：写两个数，和以前的放在一起，能连着听
  const when = at => { const d = new Date(at), o = { month: 'short', day: 'numeric' }; if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric'; try { return d.toLocaleDateString(T().ui === 'zh' ? 'zh-CN' : T().ui, o); } catch (e) { return d.toLocaleDateString(); } };
  const count = r => (!r.sr ? t('raw') : !r.heard ? t('none') : t('heard', { n: r.heard }) + t('sep') + t('used', { n: r.used }));
  // 两个数各自不断开：一行放不下就在中间换行
  function counts(r) {
    const b = mk('b', ''); if (!r.sr || !r.heard) { b.textContent = count(r); return b; }
    const sep = t('sep');
    b.append(mk('span', '', t('heard', { n: r.heard }) + sep.trimEnd()), / $/.test(sep) ? ' ' : '', mk('span', '', t('used', { n: r.used }))); return b;
  }
  async function minuteEnd(x, step) {
    const r = x.run, td = x.know.data(), lang = x.lang, view = !!step.view;
    x.micOff();   // 说完了：话筒马上关（放录音的时候也才够响）
    let list = await takes(lang), now = null, kept = true; if (x.dead) return { ok: true };
    const got = r.got.filter(Boolean);
    if (!view && got.length) {
      let n = { heard: 0, used: [] }; const sr = got.some(g => g.sr);
      if (sr) try { n = tally(got.map(g => g.text), { course: x.C, know: x.know, match: x.match }); } catch (e) { try { console.warn('[TeachMinute]', e); } catch (_) { /* 忽略 */ } }
      const j = join(got);
      now = { v: 1, lang, z: r.z, at: Date.now(), q: got.map(g => g.id), sr, heard: n.heard, used: n.used.length, ms: j.ms, parts: j.parts };
      got.forEach(g => { g.text = ''; g.wav = g.buf = null; }); r.got.length = 0;   // 听写出来的字到这儿就丢掉
      kept = j.parts.length > 0 && (!!store() && await soon(store().put(key(lang, r.z), now), 8000, false));
      if (kept) mark(td, r.z, x.know.day());   // 没存下来的不算说过
      x.save(); if (x.dead) return { ok: true };
      if (kept) list = list.filter(q => q.z !== r.z).concat(now).sort((a, b) => a.z - b.z);
    }
    const scr = x.screen({ sand: true });
    x.st.place(x.placeOf(WHO)); x.st.person(WHO, 'idle', { side: 'front' }); x.st.monster(x.monId(), 'wait', { side: 'left' });
    x.view('end'); x.waiting('go');
    const bye = () => leave(x);
    if (!list.length || (!view && (!got.length || !kept))) {   // 一句都没录到 / 录音都删了
      const go = x.K.go({ t: x.t('end.done'), onTap: bye }); scr.dune.append(x.K.title(t(view ? 'gone' : kept ? 'empty' : 'retry')), go); x.setTap({ go: () => go.click() }); x.syncDune();
      if (!view && !got.length) { later(td, r.z, x.know.day()); x.save(); }
      return new Promise(() => {});
    }
    // 天上：这一次用到的回声，一只一只（最多 12 只）
    const last = now || list[list.length - 1], many = list.length > 1;
    if (last.used) x.K_root.appendChild(x.K.string(Array.from({ length: Math.min(12, last.used) }, (_, i) => Object.assign(x.K.look(i), { on: true })), { from: [.08, .15], to: [.90, .09], size: 44, back: true, top: true, low: 250 }));
    scr.dune.appendChild(x.K.title(t(many ? 'two' : 'h')));
    const box = mk('div', 'te-min-list'), rows = list.map((q, i) => {
      const b = mk('button', 'te-min-row' + (q === now ? ' now' : '')); b.type = 'button'; b.dataset.z = q.z;
      const tx = mk('span', 'tx'); tx.append(mk('small', '', T().t('home.isle', { n: q.z + 1 }) + ' · ' + (q === now ? t('now') : when(q.at)) + ' · ' + t('sec', { n: Math.max(1, Math.round(q.ms / 1000)) })), counts(q));
      b.append(mk('span', 'ic'), tx, mk('i', 'bar')); b.addEventListener('click', () => start([i])); box.appendChild(b); return b;
    });
    scr.dune.appendChild(box);
    const paint = (at, frac) => rows.forEach((b, i) => { const on = i === at; b.classList.toggle('on', on); b.querySelector('.ic').innerHTML = root.TeachKite.icon(on ? 'stop' : 'play'); b.style.setProperty('--p', on ? frac.toFixed(3) : 0); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    let cur = '', both = null;
    const start = async idx => {
      const k = idx.join(); if (cur) { const same = cur === k; hush(); if (same) return; await 0; }
      cur = k; if (both) both.text(t(idx.length > 1 ? 'stop' : 'both'));
      x.hush(); x.st.person(WHO, 'listen', { side: 'front' }); paint(idx[0], 0);
      const ok = await play(idx.map(i => list[i]), { dead: () => x.dead, onAt: (i, f) => { if (cur === k) paint(idx[i], f); } });
      if (cur !== k) return; cur = ''; if (x.dead) return;
      paint(-1, 0); if (both) both.text(t('both'));
      x.view(ok ? 'heard' : 'end');
    };
    paint(-1, 0);
    // 比一比才是重点：有两次以上，大按钮就是连着听；第一次只有一段，大按钮是「好了」
    const note = view ? [t('keep', { n: mb(size(list)) })] : many ? [] : [t('here')];   // 存在哪、怎么删：第一次说过，后来不重复
    const more = AT.find(z => z > r.z); if (!view && !many && more) note.unshift(t('next', { n: more + 1 }));
    if (window.EchoWho ? EchoWho.child() : /^(kid|small)$/.test(td.who || '')) note.push(t('par'));   // 只给孩子看：大人在这台手机上能听。大人、青少年没有这一句
    if (many) { both = x.K.go({ t: t('both'), onTap: () => start(list.map((_, i) => i)) }); both.dataset.min = 'both'; scr.dune.append(both, ...note.map(x.K.note), x.K.plain({ t: x.t('end.done'), onTap: bye })); }
    else scr.dune.append(...note.map(x.K.note), x.K.go({ t: x.t('end.done'), onTap: bye }));
    if (view) { const del = x.K.plain({ t: t('del'), icon: 'x', onTap: () => drop() }); del.dataset.min = 'del'; scr.dune.appendChild(del); }
    // 删：再问一次（删了找不回来），这门语言的一起删
    const drop = () => {
      hush(); let yes = false;
      const sh = x.K.sheet({ title: t('del.ask'), note: t('del.p'), closeLabel: T().t('close'), rows: [{ t: t('del.go'), icon: 'x', onTap: () => { yes = true; sh.close(); } }], go: t('del.no'),
        onClose: () => { if (yes && !x.dead) wipe(lang).then(ok => { if (x.dead) return; T().E.toast(t(ok ? 'del.ok' : 'del.bad')); if (ok) leave(x); }); } });
    };
    // 有一行放不下、要折成两行的，就都折：几行上下对得齐，好比
    if (rows.some(b => { const s = b.querySelectorAll('b span'); return s.length > 1 && s[1].offsetTop > s[0].offsetTop + 4; })) box.classList.add('two');
    if (list.length > 3) box.classList.add('four');
    x.setTap({ go: () => (both || scr.dune.querySelector('.te-go')).click(), 'opt': i => rows[i] && rows[i].click(), del: () => view && drop(), home: bye });
    x.syncDune();
    return new Promise(() => {});   // 留在这一页，走的时候整个壳子收掉（leave → EchoTeach.home）
  }

  // ==================== 首页的卡、抽屉里的一行 ====================
  // 能不能录：手机自己认得了，或者至少能录音。两样都不行（很老的浏览器）就不摆，不给一个按了没用的钮
  const can = () => { const e = T().ears().kind; return e === 'sr' || typeof MediaRecorder !== 'undefined'; };
  const open = o => T().minute(o);
  function card(K, redraw) {
    const m = T(), td = m.know.data(), d = due(td, m.know.day());
    if (!d || !d.card || !can() || m.mode().mute || m.ears().kind === 'none') return null;   // 现在不能说的时候不来问
    const el = mk('div', 'te-sh-card te-min-card'), tx = mk('span', '', t('h')), acts = mk('div', 'acts'); tx.appendChild(mk('small', '', t('card')));
    const go = K.chip({ t: t('go'), icon: 'mic', onTap: () => open({ z: d.z }) }), no = K.chip({ t: t('off'), onTap: () => { later(td, d.z, m.know.day()); m.save(); el.remove(); redraw(); } });
    go.dataset.home = 'minute'; no.dataset.home = 'minute-off'; acts.append(go, no); el.append(tx, acts); return el;
  }
  // 「再聊一次」里：没说过的去说，说过的去听。「我的」里（mine）：有录音才有，点开能听、能删
  async function row(makeRow, shutIt, mine) {
    const m = T(), d = due(m.know.data(), m.know.day());
    if (!mine && d && can()) return makeRow({ id: 'minute', icon: 'mic', t: t('h'), sub: t('card'), onTap: () => { shutIt(); open({ z: d.z }); } });
    const list = await takes(m.lang); if (!list.length) return null;
    const last = list[list.length - 1];
    return makeRow({ id: 'minute', icon: 'play', t: t(mine ? 'mine' : 'h'), sub: mine ? '' : count(last), val: mine ? mb(size(list)) + ' MB' : '', onTap: () => { shutIt(); open({ view: true }); } });
  }
  // 清空进度、删除账号那两页上的一句话：录音也会一起删掉，找不回来（从备份恢复也没有）
  const said = () => { const s = T() && T().S, d = s && s.teach && s.teach.min && s.teach.min.d; return !!(d && Object.keys(d).length); };
  const resetNote = () => (said() ? '<p>' + T().esc(t('reset')) + '</p>' : '');
  const accNote = () => (T() ? '<li>' + T().esc(t('acc')) + '</li>' : '');

  return { AT, WHO, asks, lines, due, mark, later, tally, voiced, join, wavOf, key, takes, wipe, wipeAll, size, run, can, card, row, count, hush, resetNote, accNote, steps: { minute, minuteEnd } };
});
