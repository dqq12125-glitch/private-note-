// 回声岛 · 怪兽叫声和台词。叫声每只一个 Opus，分段表用毫秒。只保留最近用过的 12 只的音频。
// 台词（speak）一句一个文件：assets/voice-mon/<学的语言>/<怪兽>/<台词>.ogg，
// 每种语言一张表 index.json = { "<怪兽>": { "<台词>": 毫秒 } }。表里没有的一律不请求，改放叫声。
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

  function halt(source) {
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
  // 一批音频文件：合并同时发出的请求，失败只试一次，留最近用过的 max 个。来晚了没放成的也留着，下次直接能用
  function bank(url, max) {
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
        loads.set(id, fetch(url(id)).then(r => r.arrayBuffer())
          .then(bytes => decode(ctx, bytes)).catch(() => null).then(buf => {
            if (!buf) { loads.set(id, null); return null; }
            loads.delete(id);
            return keep(id, buf);
          }));
      }
      return loads.get(id);
    };
  }
  const cries = bank(id => base + id + '.ogg', 12), lines = bank(id => voiceBase + id + '.ogg', 12);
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

  // wait 只留给伴随朗读的事件：true 最多等 6 秒，给数字就是最多等多少毫秒。开麦、关闭音效、切到后台都取消等待。
  // 返回实际播放的毫秒数，跳过则为 0。
  async function play(id, kind = 'cry', opts = {}) {
    try {
      if (!opus || !api.enabled) return 0;
      const state = gates();
      if (muted(state) || ((state.duck || talking) && !opts.wait) || location.protocol === 'file:') return 0;
      const stale = ticket(id), until = opts.until || deadline(opts.wait);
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

  // 一种语言的台词表，一次打开游戏只问一次。没有这个文件（还没录）就是空表
  function table(lang) {
    if (!/^[a-z]{2}(-[A-Za-z]+)?$/.test(lang || '')) return {};
    if (!tables.has(lang)) tables.set(lang, fetch(voiceBase + lang + '/index.json').then(r => r.json()).then(j => j || {}).catch(() => ({})));
    return tables.get(lang);
  }
  // 怪兽用正在学的语言说一句录好的台词。同一时间最多一句：别的声音在念的时候，不给 wait 就跳过，给了就等（规则同 play）。
  // 开说时压低配乐、收掉还在响的叫声。老师的朗读、开麦、关音效、切后台、这只下场（leave）都会当场掐掉它。
  // 这只这句这种语言没有录音、或者录音坏了：放 fallback 那种叫声（给 null 就不出声）。
  // 返回 { ms: 实际放多少毫秒, spoken: 放的是不是台词 }，开始放的时候就返回，不会一直等不到。
  async function speak(id, line, { lang, wait, volume, fallback = 'cry' } = {}) {
    const none = { ms: 0, spoken: false };
    try {
      if (!opus || !api.enabled) return none;
      const state = gates();
      if (muted(state) || ((state.duck || talking) && !wait) || location.protocol === 'file:') return none;
      const stale = ticket(id), until = deadline(wait);
      const all = await within(table(lang), until);
      if (!all || stale()) return none;
      const length = Number(all[id]?.[line]) || 0;
      let ctx, buf = null;
      if (length > 0) {
        ctx = audio();
        if (!ctx) return none;
        buf = await within(lines(lang + '/' + id + '/' + line, ctx), until);
        if (buf === undefined || stale()) return none;   // 还在下载：这次来不及了，下次能用
      }
      if (!buf) {
        if (!fallback) return none;
        return { ms: await within(play(id, fallback, { wait, volume, until }), until + 100) || 0, spoken: false };
      }
      const ms = await whenClear(stale, until, wait, () => {
        if (ctx.state !== 'running') return 0;
        const music = window.EchoMusic;
        let ducked = false, timer = 0;
        for (const source of voices.keys()) halt(source);
        const src = start(ctx, buf, volume, 1, [], () => {
          clearTimeout(timer);
          talking = null;
          if (ducked) music.duck(false);
        });
        talking = { id, src };
        // 说到一半来电话，有的手机不会报「放完了」：到点自己收尾，不然配乐一直是低的
        timer = setTimeout(() => { if (talking?.src === src) halt(src); }, Math.max(length, (buf.duration || 0) * 1000) + 500);
        if (typeof music?.duck === 'function') {
          lowering = true;
          try { music.duck(true); ducked = true; } catch (_) { /* 配乐出错不影响台词 */ } finally { lowering = false; }
        }
        return length;
      });
      return ms ? { ms, spoken: true } : none;
    } catch (_) { return none; }
  }

  // 以地图上的个体为准。离得越近，叫的概率和音量越大。
  function nearby(id, key, distance) {
    if (!opus || !api.enabled) return;
    const now = Date.now();
    if (distance >= 6 || now - (lastNear.get(key) ?? -Infinity) < 20000) return;
    const near = 1 - distance / 6;
    if (Math.random() >= .24 * near) return;
    lastNear.set(key, now);
    play(id, 'cry', { volume: .8 * near });
  }

  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAll(); });
  const api = { enabled: !robot && opus, play, speak, leave, nearby, stopAll };
  window.MonCry = api;
})();
