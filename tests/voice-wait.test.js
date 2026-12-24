// iPhone 上第一次用手机自带的声音（2026-12-22，iPhone 17 模拟器、iOS 27 上量的）：getVoices() 头一次给空的，约 350 毫秒以后才有 68 个。
// 以前空的也当「查过了」：没有录音的句子（对战大招的问题常常就是）要到重开 App 才有声音。这里用假的 speechSynthesis 检查：
//  · 先空、350 毫秒后有 68 个：等到了再念；事件不来也行（自己隔一会儿问）；启动时一次都不问（iPhone 上问这个很费时间）
//  · 永远没有：最多等 1.2 秒，告诉调用的人「一点声音都没有」（false）；30 秒内不再等、只顺手问一下，过了 30 秒重新问
//  · 等的时候页面卡住 1.3 秒、头一次问就卡 1.2 秒、App 切到后台：回来接着问，不因为「钟过了」就当成没有
//  · 一开始就有：不等；电脑、安卓：和以前一样不等
//  · 等的时候换了新的一句、点了停、开了话筒：旧的那句不念，也马上算完，给 'cut'；背景音乐压低和放回来成对
//  · 要听的字糊着 / 藏着（听问选答、听力题、对战大招和防御、只听不看的对话）：一点声音都没有就自己亮出来；有声音就照样藏着；
//    还没响就点了选项、点了话筒：也亮出来（云端合成还没回来也不用等它）。响起来以后再点的、又点了一下喇叭重念的：照样藏着
// 时间用假时钟（tests/clock.js）往前推，机器忙的时候也量得准。运行：node tests/voice-wait.test.js（约 2 分钟）
const H = require('./helpers');
(async () => {
  const t = await H.open({ audit: false, clock: true });
  const { p, W } = t;
  p.setDefaultTimeout(20000); p.setDefaultNavigationTimeout(60000);
  const check = (ok, what, more) => { t.check(ok, what); if (!ok && more !== undefined) console.log('    ', JSON.stringify(more).slice(0, 700)); return ok; };
  const EV = (f, a) => p.evaluate(f, a);
  const until = async (f, n, ms) => { for (let i = 0; i < (n || 60); i++) { if (await f()) return true; await W(ms || 100); } return false; };
  // 假的朗读：after = 第一次问以后多少毫秒才有名单（0 一开始就有，-1 永远没有）；event = 到了以后发不发 voiceschanged；
  // block / blocks = 头一次 / 每一次问都把页面卡住多少毫秒；long = 念一句要多久。页面卡住：钟往前走，排着的定时器不走（__vt.t 直接加）
  await p.addInitScript(() => {
    const V = [['Samantha', 'en-US'], ['Daniel', 'en-GB'], ['Kyoko', 'ja-JP'], ['Ting-Ting', 'zh-CN'], ['Monica', 'es-ES']].map(([name, lang]) => ({ name, lang, localService: true }));
    while (V.length < 68) V.push({ name: 'V' + V.length, lang: 'fr-FR', localService: true });
    const F = window.__F = { cfg: {}, asks: 0, t0: 0, spoken: [], duck: [], skip: 0 };
    const fake = {
      onvoiceschanged: null, speaking: false, pending: false,
      getVoices() {
        F.asks++;
        const first = !F.t0, now = performance.now();
        if (first) { F.t0 = now; if (F.cfg.after > 0 && F.cfg.event) setTimeout(() => fake.onvoiceschanged && fake.onvoiceschanged(), F.cfg.after); }
        const slow = F.cfg.blocks || (first && F.cfg.block) || 0; if (slow && __vt.on) __vt.t += slow;
        return F.cfg.after >= 0 && now - F.t0 >= F.cfg.after ? V.slice() : [];
      },
      speak(u) { F.spoken.push({ text: u.text, at: performance.now(), voice: u.voice && u.voice.name }); setTimeout(() => u.onstart && u.onstart(), 5); setTimeout(() => u.onend && u.onend(), F.cfg.long || 60); },
      cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {},
    };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => fake });
    window.SpeechSynthesisUtterance = function (x) { this.text = x; };
    window.SpeechRecognition = function () { this.start = this.stop = this.abort = () => {}; };   // 假的识别：开着，什么都没听到（点话筒的那几条）
    // Date.now 跟着假时钟走，还能一下拨过去 30 秒
    const d0 = Date.now() - performance.now(); Date.now = () => Math.round(d0 + performance.now()) + F.skip;
    // 往前推，直到 pr 有结果（最多 ms 毫秒）
    window.__wait = async (pr, ms) => { let done = false, v; pr.then(x => { done = true; v = x === undefined ? null : x; }); await __vt.run(ms || 5000, () => !done); return done ? v : 'hang'; };
  });
  // 换一种手机重新打开游戏。tts 'device'：只用手机自带的声音（没有录音、也连不上云端的时候就是走到这一步）
  const base = { seenIntro: true, coins: 500, settings: { tts: 'device', music: 'mid', mode: 'self', gfx: '2d', sfx: false, gate: false, cards: false }, player: { gender: 'girl', name: 'Coco' },
    mon: { v: 2, box: [{ uid: 'a', sp: 'emberpup', lv: 30, xp: 0, moves: ['fire:0', 'fire:1', 'fire:2'] }], team: ['a'], dex: {}, balls: 5, potions: 3, bag: {}, badges: { 0: 1 } },
    world: { v: 3, started: true, map: 't0', x: -1, y: -1, dir: 'up', arrive: 'door:C', visited: { 0: 1 }, flags: { 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1, 's:expshare': 1 }, daily: {} } };
  const boot = async (cfg, url) => {
    // 写在新的那一页里（后加的算数）：先写好再重新载入，机器很忙的时候新的一页有时读到的还是上一份
    await p.addInitScript(([cfg, save]) => { window.__F.cfg = cfg; window.ECHO_IOS = cfg.ios || undefined; localStorage.setItem('echo-island-v1', save); }, [cfg, JSON.stringify(base)]);
    await (url ? p.goto(url) : p.reload()); await W(cfg.ios ? 500 : 2000);   // 电脑、安卓：打开 1.5 秒后才认定「一个都没有」（game.js 的 start）
    return EV(() => { const F = window.__F, m = window.EchoMusic; if (m) { const d = m.duck; m.duck = on => { F.duck.push(on); return d && d.call(m, on); }; } __vt.start(); return F.asks; });
  };
  // 念一句：多久以后算完、给了什么、真的念了什么
  const say = text => EV(async text => { const F = window.__F, n = F.spoken.length, a = F.asks, t0 = performance.now(), r = await __wait(EchoGame.say(text)); return { ms: Math.round(performance.now() - t0), r, said: F.spoken.slice(n).map(x => ({ text: x.text, ms: Math.round(x.at - t0), voice: x.voice })), asks: F.asks - a, duck: F.duck.slice() }; }, text);
  const L1 = 'The lamp by the harbour is blue tonight.', L2 = 'My little boat has two red sails.', L3 = 'We saw a turtle near the pier.';
  const even = d => d.length > 0 && d.length % 2 === 0 && d.every((x, i) => x === !(i % 2));   // 压低、放回来……成对

  // ---------- 先空，350 毫秒后 68 个（模拟器上量到的样子） ----------
  let asks = await boot({ ios: true, after: 350, event: true });
  check(asks === 0, 'iPhone：打开游戏时一次都不问本机声音（问这个费时间）', asks);
  let r = await say(L1);
  check(r.said.length === 1 && r.said[0].text === L1 && r.said[0].voice === 'Samantha' && r.r === null, '名单头一次是空的：等到了再念，这一句有声音', r);
  check(r.said.length === 1 && r.said[0].ms >= 350 && r.said[0].ms < 550, '名单一到就念（约 350 毫秒），不傻等 1.2 秒', r);
  check(even(r.duck), '等的时候背景音乐压着，念完放回来（一次对一次）', r.duck);
  r = await say(L2);
  check(r.said.length === 1 && r.said[0].ms < 40, '第二句：已经知道有声音，不再等', r);

  // ---------- 事件不来，靠自己隔一会儿再问 ----------
  await boot({ ios: true, after: 350, event: false });
  r = await say(L1);
  check(r.said.length === 1 && r.said[0].ms >= 350 && r.said[0].ms < 550, 'voiceschanged 一直不来：自己隔一会儿再问，也等得到', r);

  // ---------- 等的时候页面卡住了（2026-12-23）：钟过了 1.2 秒，可是只问过一次，不能就当成没有 ----------
  const stuck = (how, ms) => EV(async ([a, how, ms]) => {
    const F = window.__F, t0 = performance.now(), pa = EchoGame.say(a);
    await __vt.run(40);
    if (how === 'busy') __vt.t += ms; else if (how === 'away') F.skip += ms;   // busy：画面正在搭，钟走了、定时器没走；away：App 切到后台再回来，只有日期那个钟跳了一大截
    const v = await __wait(pa);
    return { v: v, said: F.spoken.map(x => [x.text, Math.round(x.at - t0)]), asks: F.asks, duck: F.duck.slice() };
  }, [L1, how, ms]);
  for (const [name, cfg, how, ms] of [['页面卡住 1.3 秒（事件不来）', {}, 'busy', 1300], ['头一次问就卡了 1.2 秒', { block: 1200 }, '', 0], ['App 切到后台一分钟', {}, 'away', 60e3]]) {
    await boot(Object.assign({ ios: true, after: 350, event: false }, cfg));
    r = await stuck(how, ms);
    check(r.v === null && r.said.length === 1 && r.asks >= 2 && r.said[0][1] < 1800 && even(r.duck), name + '：回来接着问，这一句念出来了', r);
    r = await say(L2);
    check(r.said.length === 1 && r.said[0].ms < 40, name + '：下一句也有声音', r);
  }

  // ---------- 等的时候换了新的一句 ----------
  await boot({ ios: true, after: 350, event: true });
  r = await EV(async ([a, b]) => {
    const F = window.__F, t0 = performance.now(), out = {}, at = () => Math.round(performance.now() - t0);
    const pa = EchoGame.say(a).then(x => { out.a = at(); out.ra = x; });
    await __vt.run(100);
    const pb = EchoGame.say(b).then(x => { out.b = at(); out.rb = x; });
    await __wait(Promise.all([pa, pb]));
    return Object.assign(out, { said: F.spoken.map(x => x.text), duck: F.duck.slice() });
  }, [L1, L2]);
  check(r.said.length === 1 && r.said[0] === L2, '等的时候换了新的一句：只念新的，旧的不念', r);
  check(r.a < 130 && r.b > r.a && r.ra === 'cut', '旧的那句马上算完（不卡住等它的人）：给 cut（没响就被换掉），不当成「没有声音」', r);
  check(even(r.duck) && r.duck.length === 2, '旧的先完，音乐也等新的那句念完才放回来', r.duck);

  // ---------- 等的时候点了停 / 开了话筒 ----------
  const cut = how => EV(async ([a, how]) => {
    const F = window.__F, t0 = performance.now(), pa = EchoGame.say(a), RT = EchoGame.T.RT;
    await __vt.run(100);
    if (how === 'stop') EchoWorld._debug().E.stopSay(); else RT.listening = true;
    const v = await __wait(pa), ms = Math.round(performance.now() - t0);
    await __vt.run(1500); RT.listening = false;
    return { ms, v, said: F.spoken.length, duck: F.duck.slice() };
  }, [L1, how]);
  await boot({ ios: true, after: 350, event: true });
  r = await cut('stop');
  check(r.said === 0 && r.v === 'cut' && r.ms < 130 && even(r.duck), '等的时候点了停：不念，马上算完，音乐放回来', r);
  await boot({ ios: true, after: 350, event: true });
  r = await cut('mic');
  check(r.said === 0 && r.v === 'cut' && r.ms < 550 && even(r.duck), '等的时候话筒打开了：什么都不念（话筒开着不许响）', r);

  // ---------- 永远没有 ----------
  await boot({ ios: true, after: -1 });
  r = await say(L1);
  check(r.said.length === 0 && r.r === false, '一个声音都没有：不出声，告诉调用的人 false', r);
  check(r.ms >= 1200 && r.ms < 1200 + 1100 + 150, '最多等 1.2 秒（再加上按句子长短停的那一小会儿）', r.ms);
  check(even(r.duck), '没有声音，音乐也放回来了', r.duck);
  r = await say(L2);
  check(r.r === false && r.asks === 1 && r.ms < 1100, '30 秒内的下一句：不再等，只顺手问一下', r);
  await EV(() => { window.__F.cfg.after = 0; });
  r = await say(L3);
  check(r.said.length === 1 && r.said[0].ms < 40, '等够了以后名单才到、也没有事件来：下一句就用上，不用等满 30 秒', r);
  await boot({ ios: true, after: -1, blocks: 700 });
  await say(L1);
  r = await say(L2);
  check(r.r === false && r.asks === 0 && r.ms < 1100, '问一次就卡很久、又一直没有的手机：30 秒内不再问，不一句一句地卡', r);
  await boot({ ios: true, after: -1 });
  await say(L1);
  await EV(() => { window.__F.skip = 31e3; window.__F.cfg.after = 350; window.__F.t0 = 0; });
  r = await say(L3);
  check(r.said.length === 1 && r.said[0].text === L3, '过了 30 秒：重新问一次，这回有了，念出来', r);

  // ---------- 一开始就有 / 不是 iPhone ----------
  await boot({ ios: true, after: 0 });
  r = await say(L1);
  check(r.said.length === 1 && r.said[0].ms < 40, '一开始就有名单：不等', r);
  asks = await boot({ after: -1 });
  check(asks > 0, '电脑、安卓：照旧一打开就问', asks);
  r = await say(L1);
  check(r.said.length === 0 && r.r === false && r.ms < 1100, '电脑、安卓上没有声音：和以前一样不等', r);

  // ---------- 要听的字：没有声音就亮出来 ----------
  const hl = () => EV(() => { const h = document.querySelector('#hl'), P = EchoGame.P(); return { hl: h ? h.textContent.replace(/\s+/g, ' ').trim() : null, blur: !!(h && h.classList.contains('blur')), see: !!document.querySelector('#p-body [data-act=reveal]'), q: P && String(P.q.audio || P.q.prompt).replace(/\s+/g, ' '), type: P && P.q.type, on: !!document.querySelector('#p-body .spk.playing') }; });
  const ask = type => EV(type => { EchoGame.playQs([[type, 0, 0]]); }, type);
  await boot({ ios: true, after: -1 });
  await ask('lm');
  await until(async () => (await hl()).hl);
  let h = await hl();
  check(h.type === 'lm' && h.hl && !h.blur && h.hl === h.q, '听力题（只有喇叭）放不出声音：把那句写在喇叭下面', h);
  check(!h.on, '喇叭不再是「正在放」的样子', h);
  await ask('lr');
  await until(async () => { const x = await hl(); return x.type === 'lr' && x.hl && !x.blur; });
  h = await hl();
  check(h.type === 'lr' && h.hl && !h.blur && !h.see, '听问选答（糊着的那句）放不出声音：自己亮出来', h);
  await boot({ ios: true, after: 350, event: true });
  await ask('lr'); await W(2500);
  h = await hl();
  check(h.type === 'lr' && h.hl && h.blur && h.see && await EV(() => window.__F.spoken.length > 0), '有声音的时候：照样糊着，先听', h);

  // ---------- 对战：大招的问题、对手的咒语 ----------
  const fight = async (cfg, sp, lv, rules) => { await boot(cfg); await EV(([sp, lv, rules]) => { MonsterGame.battle('wild', 0, { onEnd() {}, rules, foes: [MonsterGame.newMon(sp, lv)] }); }, [sp, lv, rules]); };
  const TALK = { kind: 'talk' };   // 大招不用先攒能量
  const bq = () => EV(() => { const q = document.getElementById('b-q'), B = MonsterGame._b(); return { q: q && q.textContent.trim(), blur: !!(q && q.classList.contains('blur')), prompt: B && B.task && B.task.prompt }; });
  const ult = async () => {
    const up = await until(() => EV(() => !!document.querySelector('#b-panel [data-act=bMove][data-i="2"]')), 200);
    if (!up) return null;
    await EV(() => document.querySelector('#b-panel [data-act=bMove][data-i="2"]').click());
    await until(() => EV(() => !!document.getElementById('b-q')), 40, 20);
    return bq();
  };
  await fight({ ios: true, after: -1 }, 'twigling', 2, TALK);
  const b0 = await ult();
  await until(async () => !(await bq()).blur);
  const b1 = await bq();
  check(b0 && b0.q && b0.blur && !b1.blur && b1.q === b1.prompt, '大招的问题放不出声音：先糊着，然后自己亮出来', { b0, b1 });
  await fight({ ios: true, after: 350, event: true }, 'twigling', 2, TALK);
  await ult(); await W(2500);
  const b2 = await bq();
  check(b2.q && b2.blur && await EV(q => window.__F.spoken.some(x => x.text === q), b2.prompt), '大招的问题、名单晚到：念出来了，字照样糊着', { b2, said: await EV(() => window.__F.spoken) });
  // 还没响就点了选项 / 点了话筒：听也没听到、看也看不见——字要亮出来（2026-12-23）
  const early = async (cfg, wait, sel, o) => {
    await boot(cfg, o && o.url); if (o && o.pre) await o.pre();
    await EV(o => { const S = EchoGame.S; S.settings.mode = 'auto'; if (o.cloud) { S.settings.tts = 'auto'; Object.assign(window.EchoTalk, { cloudSR: () => true, listenOnce: () => new Promise(() => {}), cloudTTS: () => new Promise(res => setTimeout(() => res(''), 5000)) }); } }, { cloud: !!(o && o.cloud) });
    await EV(rules => { MonsterGame.battle('wild', 0, { onEnd() {}, rules, foes: [MonsterGame.newMon('twigling', 2)] }); }, TALK);
    const a = await ult(); await W(wait);
    const b = await bq(), up = await EV(sel => { const e = document.querySelector('#b-panel ' + sel); if (e) e.click(); return !!e; }, sel);
    await W(120);
    const c = await bq(); await W(o && o.after || 2000);
    return { a, b, up, c, d: await bq(), n: await EV(q => window.__F.spoken.filter(x => x.text === q).length, a && a.prompt) };
  };
  for (const [name, cfg, wait, sel, o] of [['手机没有声音，刚出题就点了选项', { ios: true, after: -1 }, 300, '[data-act=bOpt]'], ['手机没有声音，刚出题就点了话筒', { ios: true, after: -1 }, 300, '[data-act=bMic]'], ['云端还在合成，点了话筒', {}, 2000, '[data-act=bMic]', { cloud: true }]]) {
    const x = await early(cfg, wait, sel, o);
    check(x.up && x.a && x.b.blur && !x.c.blur && !x.d.blur && x.c.q === x.c.prompt && !x.n, '大招的问题：' + name + '——没听到过，字马上亮出来', x);
  }
  let e1 = await early({ ios: true, after: 0, long: 3000 }, 800, '[data-act=bMic]');
  check(e1.up && e1.n === 1 && e1.b.blur && e1.c.blur && e1.d.blur, '大招的问题：已经念起来了再点话筒——听到过，字照样糊着', e1);
  e1 = await early({ after: 0 }, 1500, '[data-act=bHearQ]', { cloud: true, after: 6500 });
  check(e1.up && e1.n === 1 && e1.c.blur && e1.d.blur, '大招的问题：云端还在合成，又点了一下喇叭——重念那一遍有声音，字照样糊着', e1);
  // 对手更快：选好招、说完，先轮到它——听咒语选意思
  await fight({ ios: true, after: -1 }, 'voltlion', 40);
  for (const b of ['[data-act=bMove][data-i="0"]', '[data-act=bRate][data-v="2"]']) { await until(() => EV(b => !!document.querySelector('#b-panel ' + b), b), 200); await EV(b => { const e = document.querySelector('#b-panel ' + b); if (e) e.click(); }, b); }
  if (check(await until(() => EV(() => !!document.querySelector('#b-panel [data-act=bDef]')), 200), '对手先出招：听力防御')) {
    const spell = () => EV(() => { const d = MonsterGame._b().def, w = document.getElementById('b-defw'); return { spell: d && d.spell, teach: !!(d && d.teach), w: w && w.textContent.trim() }; });
    await until(async () => (await spell()).w);
    const d = await spell();
    check(!d.teach && d.w && d.w === d.spell, '对手的咒语放不出声音：把它写出来', d);
  }

  // ---------- 大地图：只听不看的对话 ----------
  const den = () => EV(() => { const e = document.querySelector('#w-dlg:not([hidden]) #d-en'); return e ? { hid: e.classList.contains('hid'), t: e.textContent.trim() } : null; });
  const radio = async cfg => {
    await boot(cfg);
    await EV(() => document.querySelector('[data-act=wEnter]').click()); await W(1500);
    await EV(en => { EchoWorld._debug().talk([{ en, zh: '灯是蓝色的。', hideEn: true }], () => {}); }, L1);
  };
  await radio({ ios: true, after: -1 });
  const d0 = await den();
  await until(async () => { const d = await den(); return d && !d.hid; });
  const d1 = await den();
  check(d0 && d0.hid && d1 && !d1.hid && d1.t === L1, '只听不看的对话放不出声音：字自己亮出来', { d0, d1 });
  await radio({ ios: true, after: 350, event: true }); await W(2500);
  const d2 = await den();
  check(d2 && d2.hid && await EV(x => window.__F.spoken.some(s => s.text === x), L1), '名单晚到但有声音：念出来了，字照样藏着', { d2, dbg: await EV(() => ({ id: EchoGame.T.RT.sayId, F: window.__F })) });

  // ---------- 新教学：上课的那几步靠 EchoTeach.say 给的 false 把字亮出来（tests/teach-lesson.test.js 的 6d 查亮不亮，这里查真的那一层给不给） ----------
  const lesson = () => EV(async ([a, b, c]) => {
    const T = window.EchoTeach, F = window.__F;
    const cut = T.say({ t: a }, { raw: true }); await __vt.run(60); EchoWorld._debug().E.stopSay();
    return { on: !!(T && T.on), cut: await __wait(cut), raw: await __wait(T.say({ t: a }, { raw: true }), 8000), one: await __wait(T.say({ t: a }), 8000), two: await __wait(T.say([{ t: b }, { t: c }]), 9000), said: F.spoken.map(x => x.text) };
  }, [L1, L2, L3]);
  await boot({ ios: true, after: -1 }, H.PAGE + '?teach=1');
  r = await lesson();
  check(r.on && r.one === false && r.two === false && !r.said.length, '新教学：一句、连着两句都没声音，给的是 false（以前说「念完了」，字就一直不出来）', r);
  check(r.cut === 'cut' && r.raw === false, '新教学：对战、岛民问的那句（raw）——还没响就被换掉给 cut，没声音给 false', r);
  await boot({ ios: true, after: 350, event: true }, H.PAGE + '?teach=1');
  r = await lesson();
  check(r.on && r.raw === null && r.one === true && r.two === true && r.said.join() === [L1, L1, L2, L3].join(), '新教学：名单晚到，都念出来了', r);

  // ---------- 新教学里的大招（对战的 E.say 换成了 teach/bridge.js 那一层；问的都是课里有录音的，这里没有素材 = 录音放不出来） ----------
  // agree：同意过了（用话筒说）；没同意：没有本机识别就改成听、点出来，问的那句整个不在屏幕上
  const learnt = agree => async () => {
    await EV(async agree => {
      for (let i = 0; i < 600 && !(window.EchoTeach && EchoTeach.course && EchoTeach.know && EchoTeach.E && EchoTeach.E.teach && EchoTeach.E.teach.canAsk); i++) await __vt.run(50);
      const C = EchoTeach.course, K = EchoTeach.know, S = EchoGame.S; S.teach.own = Object.assign({ name: 'Coco' }, S.teach.own);
      if (agree) { const f = S.settings.family || (S.settings.family = { who: 'open', step: '', done: '' }); f.consent = { at: Date.now(), v: EchoSetup.docV() }; }
      C.lessons.slice(0, 5).forEach(l => { S.teach.done[l.id] = { a: 1, b: 1 }; l.items.forEach(id => { for (let k = 0; k < 3; k++) K.mark(id, { skill: 'say', rung: 3, ok: true, help: 2, where: 'lesson' }); }); });
    }, agree);
  };
  const TU = H.PAGE + '?teach=1', known = x => EV(q => !!(q && EchoTeach.E.teach.T.known(q) && EchoTeach.E.teach.sounds(q)), x.a && x.a.prompt), unseen = b => !b.q || b.blur;
  let k1 = await early({ ios: true, after: -1 }, 20, '#none', { url: TU, pre: learnt(true) });
  check(await known(k1) && k1.a.q && k1.a.blur && !unseen(k1.d) && k1.d.q === k1.d.prompt, '新教学、大招：录音放不出来，手机也没有声音——先糊着，然后自己亮出来', k1);
  k1 = await early({ ios: true, after: 0 }, 20, '#none', { url: TU, pre: learnt(true) });
  check(await known(k1) && k1.n === 1 && k1.d.q && k1.d.blur, '新教学、大招：念出来了，字照样糊着', k1);
  k1 = await early({ after: 0 }, 1500, '[data-act=bMic]', { url: TU, pre: learnt(true), cloud: true });
  check(k1.up && await known(k1) && k1.b.blur && !unseen(k1.c) && !k1.n, '新教学、大招：云端还在合成就点了话筒——字马上亮出来', k1);
  k1 = await early({ ios: true, after: -1 }, 20, '#none', { url: TU, pre: learnt(false) });
  check(await known(k1) && !unseen(k1.d) && k1.d.q === k1.d.prompt, '新教学、大招改成听（还没同意）：放不出声音，问的那句自己写出来', k1);
  k1 = await early({ ios: true, after: 0 }, 20, '#none', { url: TU, pre: learnt(false) });
  check(await known(k1) && k1.n === 1 && unseen(k1.d), '新教学、大招改成听（还没同意）：念出来了，字照样不写', k1);

  await t.done();
})().catch(e => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
