// 回声岛 · 怪兽叫声和台词。叫声每只一个 Opus，分段表用毫秒。只保留最近用过的 12 只的音频。
// 台词（speak）一句一个文件：assets/voice-mon/<学的语言>/<怪兽>/<台词>.ogg，
// 每种语言一张表 index.json = { "<怪兽>": { "<台词>": 毫秒 } }。表里没有的一律不请求，改放叫声。
// 公开版（课程包模式）没有 assets/voice-mon：同样的录音在课程包里，从 packs.js 拿（EchoPacks.mon / monClip），没下到就是没有录音。
// 该不该说、说哪句、头上的字幕气泡归 mon-talk.js；这里只管出声。
(function () {
  'use strict';
  const base = (window.ECHO_BASE || '') + 'assets/cry/', voiceBase = (window.ECHO_BASE || '') + 'assets/voice-mon/';
  const query = typeof location !== 'undefined' ? location.search : '';
  const robot = typeof navigator !== 'undefined' && !!navigator.webdriver && !/[?&]sfx=1(?:&|$)/.test(query);
  const opus = (() => { try { return !!new Audio().canPlayType('audio/ogg; codecs="opus"'); } catch (_) { return false; } })();
  const voices = new Map(), lastNear = new Map(), left = new Map(), tables = new Map();   // voices：正在响的叫声 → 是哪只
  let index, context, hooked, talking = null, lowering = false, generation = 0;   // talking：正在说的那一句，最多一句
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  // 等到 until 为止，超时给 undefined
  function within(promise, until) {
    let timer;
    const late = new Promise(ok => { timer = setTimeout(ok, Math.max(0, until - Date.now())); });
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
  }
  const deadline = wait => Date.now() + (wait === true ? 6000 : wait || 1200);

  const cut = new WeakSet();   // 没放完就被掐掉的
  function halt(source) {
    cut.add(source);
    try { source.stop(); } catch (_) { /* 旧版 WebKit 可能抛错，仍要断开节点 */ }
    source.onended?.();
  }
  function stopAll() {
    generation++;
    for (const source of voices.keys()) halt(source);
    if (talking) halt(talking.src);
  }
  // 这只怪兽下场了：它正在说的、正在叫的、排着队的都取消，不影响别的怪兽
  function leave(id) {
    left.set(id, (left.get(id) || 0) + 1);
    for (const [source, who] of voices) if (who === id) halt(source);
    if (talking?.id === id) halt(talking.src);
  }
  // 正在说的那句停下（叫声不管）。画面走到要玩家开口的那一步、气泡跟的那只不见了时用
  function hush() {
    if (talking) halt(talking.src);
  }
  // 开口时领一张票。之后全部停过一次，或者这只下场了，票就作废
  function ticket(id) {
    const g = generation, n = left.get(id);
    return () => g !== generation || n !== left.get(id);
  }
  function gates() {
    const m = window.EchoMusic;
    // 和招式音效一样，既看计数，又在开口的当下截断已经在播的声音。
    if (m && m !== hooked) {
      hooked = m;
      for (const key of ['hold', 'duck']) {
        const original = m[key];
        if (typeof original !== 'function') continue;
        m[key] = function (on) {
          // 自己说台词时压低配乐（lowering）不算别人开口，不能把这句掐掉
          try { if (on && !lowering) stopAll(); } catch (_) { /* 叫声清理失败也要通知配乐 */ }
          return original.apply(this, arguments);
        };
      }
    }
    return m && m.state ? m.state() : {};
  }
  function muted(state) {
    const game = window.EchoGame;
    return !api.enabled || state.hold > 0 || document.hidden || game?.S?.settings?.sfx === false;
  }
  function decode(ctx, bytes) {
    // 旧版 WebKit 只调回调，有些设备两种通知都收不到。
    let timer;
    return new Promise((ok, no) => {
      timer = setTimeout(() => ok(null), 3000);
      const result = ctx.decodeAudioData(bytes, ok, no);
      if (result && result.then) result.then(ok, no);
    }).finally(() => clearTimeout(timer));
  }
  // 一批音频文件：合并同时发出的请求，失败只试一次，留最近用过的 max 个。来晚了没放成的也留着，下次直接能用。
  // read(编号) 给 Promise<ArrayBuffer>
  function bank(read, max) {
    const cache = new Map(), loads = new Map();
    function keep(id, buf) {
      cache.delete(id);
      cache.set(id, buf);
      if (cache.size > max) cache.delete(cache.keys().next().value);
      return buf;
    }
    return (id, ctx) => {
      if (cache.has(id)) return keep(id, cache.get(id));
      if (!loads.has(id)) {
        loads.set(id, read(id)
          .then(bytes => decode(ctx, bytes)).catch(() => null).then(buf => {
            if (!buf) { loads.set(id, null); return null; }
            loads.delete(id);
            return keep(id, buf);
          }));
      }
      return loads.get(id);
    };
  }
  const get = url => fetch(url).then(r => r.arrayBuffer());
  // 课程包里的录音（公开版）。老包里没有怪兽台词、老的 packs.js 没有这个本事，都当没有录音
  const packs = () => { const P = window.EchoPacks; return P && P.on && P.mon && P.monClip ? P : null; };
  const cries = bank(id => get(base + id + '.ogg'), 12), lines = bank(id => {
    const P = packs(), [lang, who, line] = id.split('/');
    return P ? Promise.resolve(lang === P.course() ? P.monClip(who, line) : null) : get(voiceBase + id + '.ogg');
  }, 12);
  function audio() {
    const shared = window.EchoGame?.sfxContext;
    return shared ? shared() : (context ||= new (window.AudioContext || window.webkitAudioContext)());
  }
  // 等前一句念完再 go()。go 必须在检查完的同一刻执行，不然两句会一起挤进来。没轮到就是 0
  async function whenClear(stale, until, wait, go) {
    while (true) {
      const state = gates();
      if (stale() || muted(state) || Date.now() > until) return 0;
      if (!state.duck && !talking) return go();
      if (!wait) return 0;
      await sleep(50);
    }
  }
  // 接好、放出来。span = [从第几秒, 放多少秒]，不给就放整段。ended 只会调一次
  function start(ctx, buf, volume, rate, span, ended) {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    gain.gain.value = Math.min(1, Math.max(0, volume ?? 1));
    src.connect(gain);
    gain.connect(ctx.destination);
    src.onended = () => {
      src.onended = null;
      src.disconnect();
      gain.disconnect();
      ended(src);
    };
    src.start(0, ...span);
    return src;
  }

  // wait 只留给伴随朗读的事件：true 最多等 6 秒，给数字就是最多等多少毫秒。开麦、关闭音效、切到后台都取消等待。ok()：真要出声的那一刻再问一次。
  // 返回实际播放的毫秒数，跳过则为 0。
  async function play(id, kind = 'cry', opts = {}) {
    try {
      if (!opus || !api.enabled) return 0;
      const state = gates();
      if (muted(state) || ((state.duck || talking) && !opts.wait) || location.protocol === 'file:') return 0;
      const old = ticket(id), stale = () => old() || (opts.ok ? !opts.ok() : false), until = opts.until || deadline(opts.wait);
      // 表读不到就当这次打开游戏没有叫声，不会每叫一次再下一次
      if (!index) index = fetch(base + 'index.json').then(r => r.json()).catch(() => ({}));
      const all = await index;
      const span = all?.[id]?.[kind === 'faint' ? 'cry' : kind];
      if (!Array.isArray(span) || stale()) return 0;
      const ctx = audio();
      if (!ctx) return 0;
      const buf = await cries(id, ctx);
      if (!buf) return 0;
      return await whenClear(stale, until, opts.wait, () => {
        // iPhone 来电、Siri 时是 interrupted，和 suspended 一样放不出来
        if (voices.size >= 2 || ctx.state !== 'running') return 0;
        const rate = kind === 'faint' ? .74 : 1, length = span[1] - span[0];
        voices.set(start(ctx, buf, opts.volume, rate, [span[0] / 1000, length / 1000], src => voices.delete(src)), id);
        return length / rate;
      });
    } catch (_) { return 0; }  // 不支持解码或缺资源时安静跳过
  }

  // 一种语言的一张表（index 有哪些录音、lines 台词的字），一次打开游戏只问一次。没有这个文件（还没录）就是空表
  function sheet(lang, name) {
    const key = lang + '/' + name;
    if (!tables.has(key)) tables.set(key, fetch(voiceBase + key + '.json').then(r => r.json()).then(j => j || {}).catch(() => ({})));
    return tables.get(key);
  }
  // 这只怪兽有哪几句录音 → { 台词: 毫秒 }，一句都没有就是空的
  async function clips(lang, id) {
    if (!/^[a-z]{2}(-[A-Za-z]+)?$/.test(lang || '')) return {};
    const P = packs();
    if (P) {
      const all = lang === P.course() ? await P.mon(id) : null;   // 每次都问：课程包可能刚下好
      return Object.fromEntries(Object.entries(all || {}).map(([k, v]) => [k, v && v.ms]));
    }
    return (await sheet(lang, 'index'))?.[id] || {};
  }
  // 这只怪兽能说的每一句 → { 台词: { ms, t: { 界面语言: 这句的字 } } }。有录音、字也有的才算；没有是 null
  async function script(lang, id) {
    try {
      if (!opus || !api.enabled || location.protocol === 'file:') return null;
      const ms = await clips(lang, id), P = packs(), out = {};
      if (!Object.keys(ms).length) return null;
      const all = P ? await P.mon(id) : (await sheet(lang, 'lines'))?.[id];
      for (const k of Object.keys(ms)) { const t = P ? all?.[k]?.t : all?.[k]; if (ms[k] > 0 && t?.[lang]) out[k] = { ms: ms[k], t }; }
      return Object.keys(out).length ? out : null;
    } catch (_) { return null; }
  }
  // 先把这一句读好、解好码，等会儿说的时候不用等
  async function warm(lang, id, line) {
    try {
      if (!opus || !api.enabled || location.protocol === 'file:' || !((await clips(lang, id))[line] > 0)) return;
      const ctx = audio();
      if (ctx) await lines(lang + '/' + id + '/' + line, ctx);
    } catch (_) { /* 到时候再读一次 */ }
  }
  // 台词录得比课文和岛民响 4 分贝（-17.6 对 -21.7，2026-12-25 量的）：放的时候收小，和人说话一样响。叫声不收
  const SPEAK = .63;
  // 怪兽用正在学的语言说一句录好的台词。同一时间最多一句：别的声音在念的时候，不给 wait 就跳过，给了就等（规则同 play）。
  // 开说时压低配乐、收掉还在响的叫声。老师的朗读、开麦、关音效、切后台、这只下场（leave）都会当场掐掉它。
  // 这只这句这种语言没有录音、或者录音坏了：放 fallback 那种叫声（给 null 就不出声）。
  // ok()：真要出声的那一刻再问一次能不能说，不能就算了。started()：台词真的响了（叫声不算）。ended(放完了没有)：台词停了，false = 被掐掉的。
  // 返回 { ms: 实际放多少毫秒, spoken: 放的是不是台词 }，开始放的时候就返回，不会一直等不到。
  async function speak(id, line, { lang, wait, volume, fallback = 'cry', ok, started, ended } = {}) {
    const none = { ms: 0, spoken: false };
    try {
      if (!opus || !api.enabled) return none;
      const state = gates();
      if (muted(state) || ((state.duck || talking) && !wait) || location.protocol === 'file:') return none;
      const old = ticket(id), stale = () => old() || (ok ? !ok() : false), until = deadline(wait);
      const mine = await within(clips(lang, id), until);
      if (!mine || stale()) return none;
      const length = Number(mine[line]) || 0;
      let ctx, buf = null;
      if (length > 0) {
        ctx = audio();
        if (!ctx) return none;
        buf = await within(lines(lang + '/' + id + '/' + line, ctx), until);
        if (buf === undefined || stale()) return none;   // 还在下载：这次来不及了，下次能用
      }
      if (!buf) {
        if (!fallback) return none;
        return { ms: await within(play(id, fallback, { wait, volume, until, ok }), until + 100) || 0, spoken: false };
      }
      const ms = await whenClear(stale, until, wait, () => {
        if (ctx.state !== 'running') return 0;
        const music = window.EchoMusic;
        let ducked = false, timer = 0;
        for (const source of voices.keys()) halt(source);
        const src = start(ctx, buf, (volume ?? 1) * SPEAK, 1, [], () => {
          clearTimeout(timer);
          talking = null;
          if (ducked) music.duck(false);
          try { ended?.(!cut.has(src)); } catch (_) { /* 气泡出错不影响声音 */ }
        });
        talking = { id, src };
        // 说到一半来电话，有的手机不会报「放完了」：到点自己收尾，不然配乐一直是低的
        timer = setTimeout(() => { if (talking?.src === src) halt(src); }, Math.max(length, (buf.duration || 0) * 1000) + 500);
        if (typeof music?.duck === 'function') {
          lowering = true;
          try { music.duck(true); ducked = true; } catch (_) { /* 配乐出错不影响台词 */ } finally { lowering = false; }
        }
        try { started?.(); } catch (_) { /* 同上 */ }
        return length;
      });
      return ms ? { ms, spoken: true } : none;
    } catch (_) { return none; }
  }

  // 以地图上的个体为准。离得越近，叫的概率和音量越大。at()：它的头在画面上哪儿（mon-talk.js 有时候改成说一句，气泡挂在那里）
  function nearby(id, key, distance, at) {
    if (!opus || !api.enabled) return;
    const now = Date.now();
    if (distance >= 6 || now - (lastNear.get(key) ?? -Infinity) < 20000) return;
    const near = 1 - distance / 6;
    if (Math.random() >= .24 * near) return;
    lastNear.set(key, now);
    if (at && window.MonTalk?.near(id, at, .8 * near)) return;
    play(id, 'cry', { volume: .8 * near });
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
  const api = { enabled: !robot && opus, play, speak, script, warm, leave, nearby, hush, stopAll, get talking() { return talking ? talking.id : null; } };
  window.MonCry = api;
})();
