// 回声岛 · 教学配音一座岛一个文件（window.TeachUnits，2026-12-22）。只有课程包模式（EchoPacks.on）才做事
// 第 0、1 座岛的配音跟着安装包（assets/teach/voice）；第 2 座岛起在 <课程包地址>/teach/<语言>/：
//   index.json  { fmt: 1, lang, units: { "2": { file: 'u02-<crc>.bin', bytes, crc, n } } }      （tools/teach/voice-pack.js 打的）
//   uNN-….bin   和课程包同一种（EPK1）：第一段 ['_', 'index'] 是 JSON { dur: { 声音: { 键: 百分之一秒 } }, time: { 声音: { 键: […] } } }，后面每段一个 .ogg
// 存在这台设备的 IndexedDB 'echo-teach'：unit 「语言/岛号」→ { crc, bytes, dur, time }；clip 「语言/岛号/声音/键」→ ArrayBuffer
// 快到哪座岛就下到哪座（app.js 叫 want）。下不到不拦着上课：没有录音的句子照原来的路念。
// 能不能下由 EchoTeach.dlOk() 说了算（同意过 AI 条款，或者在「下载这座岛的声音？」那一页点了下载）；不能就一个请求都不发。
// 先下哪座：正在上的那座 → 要到的那座 → 前面还缺的 → 有新版本的。每下完一座重新挑一次，后来的急事能插到前面。
// 一座坏了（404、crc 对不上）记下来跳过，不挡别的；20 秒没有新的字节就停手（下次上课、连上网再来）；空间不够就停，不留半份。
// 换新版本：先按版本分开写，存好索引再一起切换；存不下照旧用旧的。
//   want(语言, 到第几座, 正在上第几座) → Promise    ready(语言, 岛号, 最多等几毫秒) → Promise<有没有>（这一座好了就算，不等下一座）
//   load(语言) → Promise<[{ z, dur, time }]>    ok(语言)：库读得出来吗    url(语言, 岛号, 声音, 键) → Promise<blob: 地址 | null>    have(语言, 岛号)
//   used(语言) → 占了几个字节    all() → Promise<[有录音的语言]>    clear(语言)（正在下的先停）    on_(fn)：下好一座叫一次 fn({ lang, z })
(function () {
  'use strict';
  const PK = window.EchoPacks, on = !!(PK && PK.on && PK.base && window.indexedDB);
  const U = window.TeachUnits = { on };
  const FIRST = 2, RETRY = [1000, 3000, 8000], BATCH = 200, OPT = { stall: 20000 };   // OPT.stall：多久没有新的字节算卡住（测试改小）
  const no = () => Promise.resolve(null);
  if (!on) { Object.assign(U, { want: no, ready: () => Promise.resolve(false), load: () => Promise.resolve([]), ok: () => false, url: no, have: () => false, used: () => 0, all: () => Promise.resolve([]), clear: no, on_: () => () => {} }); return; }

  const HAVE = {}, IDX = {}, JOB = {}, FULL = {}, LIS = new Set(), END = new Set();   // HAVE：语言 → { 岛号: { crc, bytes, dur, time } }；FULL：这次打开存满过；END：等着某一座有结果的（好了、坏了都叫）
  const job = l => JOB[l] || (JOB[l] = { p: null, no: 0, upto: 0, front: [], bad: new Set(), ctl: null, wake: null, wipe: false, left: null });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const allowed = () => { try { return !!(window.EchoTeach && EchoTeach.dlOk && EchoTeach.dlOk()); } catch (e) { return false; } };
  const offline = () => navigator.onLine === false;
  const quota = e => !!e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || '')));
  const errOf = (code, m) => Object.assign(new Error(m || code), { code });
  let dbP = null, last = '';
  function open() {
    if (dbP) return dbP;
    // 连接断了（iPhone 退到后台，系统会把它关掉）：这一个不要了，下次重新连
    const drop = () => { if (dbP === p) dbP = null; };
    const p = dbP = new Promise((res, rej) => {
      const r = indexedDB.open('echo-teach', 1), to = setTimeout(() => rej(new Error('timeout')), 6000);
      r.onupgradeneeded = () => { for (const s of ['unit', 'clip']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
      r.onsuccess = () => { clearTimeout(to); const d = r.result; d.onclose = drop; d.onversionchange = () => { d.close(); drop(); }; res(d); };
      r.onerror = () => { clearTimeout(to); rej(r.error); };
    }).catch(e => { drop(); throw e; });
    return p;
  }
  // 要一个活着的连接：断了不一定有通知，先开一个空的只读事务试试，开不了就重连一次。用库的地方都从这儿拿
  const conn = () => { const p = open(); return p.then(db => { try { db.transaction('unit', 'readonly'); return db; } catch (e) { if (dbP === p) dbP = null; return open(); } }); };
  const done = tx => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onerror = tx.onabort = e => rej(e.target.error || tx.error || new Error('tx')); });
  const got = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const span = p => IDBKeyRange.bound(p, p + String.fromCharCode(0xffff));

  const loadP = {}, OKS = {};
  function load(l) {
    if (!loadP[l]) loadP[l] = conn().then(db => {
      const s = db.transaction('unit', 'readonly').objectStore('unit');
      return Promise.all([got(s.getAllKeys(span(l + '/'))), got(s.getAll(span(l + '/')))]);
    }).then(([ks, vs]) => { const h = HAVE[l] = HAVE[l] || {}; ks.forEach((k, i) => { h[+k.split('/')[1]] = vs[i]; }); OKS[l] = 1; }).catch(() => { HAVE[l] = HAVE[l] || {}; delete loadP[l]; });
    return loadP[l].then(() => Object.keys(HAVE[l]).map(z => Object.assign({ z: +z }, HAVE[l][z])));
  }
  const ok = l => !!OKS[l];
  const have = (l, z) => z < FIRST || !!(HAVE[l] && HAVE[l][z]);
  const used = l => Object.keys(HAVE[l] || {}).reduce((n, z) => n + (HAVE[l][z].bytes || 0), 0);
  function all() {
    return conn().then(db => got(db.transaction('unit', 'readonly').objectStore('unit').getAllKeys())).then(ks => {
      const ls = [...new Set(ks.map(k => k.split('/')[0]))];
      return Promise.all(ls.map(load)).then(() => ls);
    }).catch(() => []);
  }

  // 取一个文件：一块块读，OPT.stall 毫秒没有新的字节就停手（code 'stall'）。不带任何身份（cookie、来路）
  async function get(url, J, max, cache) {
    const c = new AbortController(); let to = 0, stall = false;
    const beat = k => { clearTimeout(to); to = setTimeout(() => { stall = true; c.abort(); }, OPT.stall * (k || 1)); };
    J.ctl = c; beat();
    try {
      const r = await fetch(url, { cache, credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal });
      if (!r.ok) throw errOf(r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429 ? 'gone' : 'net', 'http ' + r.status);
      if (!r.body || !r.body.getReader) { beat(6); return await r.arrayBuffer(); }   // 不能一块块读：看不到进度，多等一会儿
      const rd = r.body.getReader(), parts = []; let n = 0;
      for (;;) {
        const x = await rd.read(); if (x.done) break;
        beat(); parts.push(x.value); n += x.value.length;
        if (n > max) { c.abort(); throw errOf('bad'); }
      }
      const out = new Uint8Array(n); let o = 0;
      for (const p of parts) { out.set(p, o); o += p.length; }
      return out.buffer;
    } catch (e) { throw stall ? errOf('stall') : e; } finally { clearTimeout(to); if (J.ctl === c) J.ctl = null; }
  }
  function index(l, J) {
    if (!IDX[l]) IDX[l] = get(PK.base + '/teach/' + l + '/index.json', J, 1 << 20, 'no-cache').then(b => JSON.parse(new TextDecoder().decode(b)))
      .then(j => { if (!j || j.fmt !== 1 || !j.units) throw errOf('bad', 'index'); return j; }).catch(e => { delete IDX[l]; throw e; });
    return IDX[l];
  }
  // 中途被 clear 了（J.no 变了）：到此为止
  const live = (J, no) => { if (J.no !== no) throw errOf('stop'); };
  // 下一座：取文件（坏了、断了重试三次；没有这个文件、卡住、没网不重试）→ 存
  async function one(l, z, f, J, no) {
    if (!/^[\w.-]+$/.test(f.file || '')) throw errOf('bad', 'name');
    if (PK.freeSpace && (await PK.freeSpace()) < f.bytes * 1.2) throw errOf('space');
    let buf = null;
    for (let a = 0; !buf; a++) {
      live(J, no);
      try {
        const b = await get(PK.base + '/teach/' + l + '/' + f.file, J, f.bytes + 65536, 'no-store');
        if (b.byteLength !== f.bytes || PK._.crcHex(new Uint8Array(b)) !== f.crc) throw errOf('bad', 'crc');
        buf = b;
      } catch (e) {
        live(J, no);
        if (a >= RETRY.length || offline() || /^(gone|stall)$/.test(e && e.code)) throw e;
        await new Promise(r => { J.wake = r; setTimeout(r, RETRY[a]); }); J.wake = null;
      }
    }
    await put(l, z, f, buf, J, no);
  }
  async function put(l, z, f, buf, J, no) {
    const { items, at } = PK._.readBundle(buf), db = await conn(), id = l + '/' + z, pre = id + '/', next = pre + '@' + f.crc + '/';
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, at[0], items[0][2])));
    try {
      const keep = new Set();
      for (let i = 1; i < items.length; i += BATCH) {
        live(J, no);
        const t = db.transaction('clip', 'readwrite'), s = t.objectStore('clip'), d = done(t);
        for (let j = i; j < Math.min(items.length, i + BATCH); j++) { const k = next + items[j][0] + '/' + items[j][1]; keep.add(k); s.put(buf.slice(at[j], at[j] + items[j][2]), k); }
        await d;
      }
      live(J, no);
      // 最后一步一起做：记「有了」，删掉新的里没有的（旧版本的、上次存到一半的）
      const v = { staged: true, crc: f.crc, bytes: f.bytes, dur: meta.dur || {}, time: meta.time || {} };
      const t = db.transaction(['unit', 'clip'], 'readwrite'), s = t.objectStore('clip'), d = done(t); d.catch(() => {});
      try {
        t.objectStore('unit').put(v, id);
        (await got(s.getAllKeys(span(pre)))).forEach(k => { if (!keep.has(k)) s.delete(k); });
      } catch (e) { try { t.abort(); } catch (x) { /* 已中止 */ } throw e; }
      await d;
      HAVE[l][z] = v;
    } catch (e) {
      // 只清这次写的片段，保留上一版的声音。
      try { const t = db.transaction('clip', 'readwrite'), d = done(t); t.objectStore('clip').delete(span(next)); await d; } catch (x) { /* 下次存的时候再清 */ }
      throw e;
    }
    live(J, no);   // 提交后若正好点了删除，两张表交给 clear 一起清。
  }
  // 现在最该下的那一座（0 = 没有了）
  function pick(l, J, j) {
    const rest = []; for (let z = FIRST; z < J.upto; z++) rest.push(z);
    const a = J.front.concat(J.upto, rest).filter(z => z >= FIRST && j.units[z] && !J.bad.has(z));
    return a.find(z => !HAVE[l][z]) || a.find(z => HAVE[l][z].crc !== j.units[z].crc) || 0;
  }
  async function run(l, J) {
    const no = J.no, end = z => [...END].forEach(fn => fn(l, z));
    try {
      await load(l); if (!ok(l)) return;   // 库打不开：下了也没地方放
      const j = await index(l, J);
      for (;;) {
        live(J, no); if (!allowed()) return;
        const z = pick(l, J, j); if (!z) return;
        if (!(await conn().catch(() => null))) return;   // 库断了又连不上：下了也存不下，不白下
        live(J, no);
        try { await one(l, z, j.units[z], J, no); }
        catch (e) {
          if (quota(e)) FULL[l] = 1;       // 存满了：这次打开不再试（删掉一些以后可以）
          if (quota(e) || offline() || /^(stop|space|stall)$/.test(e && e.code)) throw e;
          J.bad.add(z); delete IDX[l]; end(z);   // 这一座不行，接着下别的；下次重新拿目录
          continue;
        }
        end(z); LIS.forEach(fn => { try { fn({ lang: l, z }); } catch (e) { /* 界面出错不影响下载 */ } });
      }
    } catch (e) {
      if (J.no === no && !quota(e) && !(e && e.code === 'space')) J.left = { upto: J.upto, at: J.front[0] || 0 };   // 没网停下的：连上网再来
    } finally { J.p = null; J.upto = 0; J.front = []; J.bad.clear(); }
  }
  // 已经在下的：把「到第几座」往后推，正在上的那座插到最前面
  function want(l, upto, at) {
    if (!l || !(upto >= FIRST) || !allowed() || FULL[l]) return Promise.resolve(null);
    const J = job(l); if (J.wipe) return Promise.resolve(null);
    J.upto = Math.max(J.upto, upto); J.left = null;
    if (at >= FIRST) { J.front = [at].concat(J.front.filter(z => z !== at)); J.bad.delete(at); }
    if (!J.p) J.p = run(l, J).then(() => null);
    return J.p;
  }
  function ready(l, z, ms) {
    const till = performance.now() + (ms || 0);
    return Promise.race([load(l), sleep(ms || 0)]).then(() => {
      if (have(l, z)) return true;
      if (offline() || !allowed() || FULL[l]) return false;
      return new Promise(res => {
        const fin = () => { END.delete(hit); clearTimeout(to); res(have(l, z)); }, hit = (a, b) => { if (a === l && b === z) fin(); };
        const to = setTimeout(fin, Math.max(0, till - performance.now()));
        END.add(hit); want(l, z, z).then(fin);
      });
    });
  }
  function url(l, z, v, k) {
    const u = HAVE[l] && HAVE[l][z];
    if (!u) return no();
    const pre = l + '/' + z + '/' + (u.staged ? '@' + u.crc + '/' : '');
    return conn().then(db => got(db.transaction('clip', 'readonly').objectStore('clip').get(pre + v + '/' + k))).then(ab => {
      if (last) { try { URL.revokeObjectURL(last); } catch (e) { /* 忽略 */ } last = ''; }
      return ab ? (last = URL.createObjectURL(new Blob([ab], { type: 'audio/ogg' }))) : null;
    }).catch(() => null);
  }
  // 正在下的先停（先停再等，卡住的下载才不会拖住「删除」），再清
  async function clear(l) {
    const J = job(l); J.no++; J.wipe = true; J.left = null;
    try {
      if (J.ctl) J.ctl.abort();
      if (J.wake) J.wake();
      if (J.p) await J.p;
      const db = await conn(), t = db.transaction(['unit', 'clip'], 'readwrite'), d = done(t);
      t.objectStore('unit').delete(span(l + '/')); t.objectStore('clip').delete(span(l + '/')); await d;
      HAVE[l] = {}; delete FULL[l];
      LIS.forEach(fn => { try { fn({ lang: l, cleared: true }); } catch (e) { /* 播放器下次再读 */ } });
    } catch (e) { /* 库打不开：没什么可清的 */ } finally { J.wipe = false; }
  }
  // 连上网了：没下完的接着下
  window.addEventListener('online', () => Object.keys(JOB).forEach(l => { const x = JOB[l].left; if (x) want(l, x.upto, x.at); }));
  Object.assign(U, { want, ready, load, ok, url, have, used, all, clear, on_: fn => { LIS.add(fn); return () => LIS.delete(fn); }, _: OPT });
})();
