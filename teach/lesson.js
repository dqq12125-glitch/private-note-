// 回声岛 · 上一节课：一步接一步、话筒、没听清怎么办、收尾（window.TeachLesson）。合同 tools/teach/TEACH.md §4、§5、§9；画面 DESIGN.md。
// 出什么题由 TeachPlan 定，对不对由 TeachMatch 判，对话由 TeachDialog 走，每种题长什么样在 teach/steps.js；这里只管把它们接起来。
//
// ==================== 给别的文件用的（先写定）====================
// TeachLesson.open(job, o) → L          job 是 TeachPlan 给的那种（lesson / island / again / back / fix / use 都行）
// TeachLesson.start(o) → L              o = { run 已经开好的那一次, E, el 空的全屏容器（root 也认）, onEnd, onQuit, first,
//                                            course, know, plan, mean 不给就拿 EchoTeach 的, say, rng }
//   o.onEnd(sum, go)   收尾那一页点了以后叫。sum 是 TeachPlan 的那份（另有 sum.slots：对话里他说的他自己的）；
//                      go：'use' 去告诉他（去用一下） | 'home' 回首页 | 'more' 接着上（下半节） | 'sign' 登录，让手机听懂他说的话
//   o.onQuit()         中途 ✕ / 返回键。停在哪一题已经存好了，下次 open 同一个 job 就从那一题接着来
//   o.first            第一次打开：从「目标」开始（§2）
// TeachLesson.stop()    收掉（回首页、被别的画面盖住）；不叫 onQuit
// TeachLesson.back()    返回键：自己处理了 → true（先关上面盖着的小页，再就是停在这儿、叫 onQuit）
// TeachLesson.busy      正在上
// TeachLesson.first     第一天说的第一句（只在这台手机上）：has() → Promise<bool>、play()、drop() 删掉
// L = { run, step 现在这一题, stop(), back(), quiet() 打开「现在不方便」 }
//
// TeachLesson.T（测试、演示用；平常什么都不动）：
//   hear([...])   排好「识别」接下来听到什么，一次听一条：'字' | ['第一种听法', '第二种'] | '' 没出声 | { fail: 'mic' | 'unheard' | 'mute' | 'net' } | { loud: true } 只有声音
//                 还可以给一个函数 (要说的那句, 这一题) => 上面任何一种；排完了就当没出声
//   fast(true)    不等动画、不放声音（一节课几秒钟走完）      state() → { kind, step, view, waiting 在等什么 }
//   tap(什么)      点画面上的：'go' 主按钮 | 'mic' | 'left' | 'right' | 'opt:2' 第几个选项 | 'right!' 对的那个 | 'wrong!' 错的
//   log           [{ kind, res }] 这一次每一题交上去的回答
//   want          最近一次开话筒时这一题该说的话（只给测试里装成「人」的假识别看；真的识别永远拿不到）
//
// 画面上的钩子（别的文件不要靠它，测试看）：容器上 data-step 题型、data-view 这一题走到哪儿。
(function (root, make) {
  'use strict';
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachLesson = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  /* ==================== 第一天第一句录音（只存在这台手机上） ==================== */
  const DB_NAME = 'echo-teach-voice', STORE = 'clips', KEY_DAY1 = 'day1', LS_DAY1 = 'echo-teach-day1';

  function openDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('noidb'));
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('idb'));
      } catch (e) { reject(e); }
    });
  }

  function idbGet(key) {
    return openDB().then(db => new Promise((res, rej) => {
      try {
        const tx = db.transaction(STORE, 'readonly');
        const r = tx.objectStore(STORE).get(key);
        r.onsuccess = () => { db.close(); res(r.result || null); };
        r.onerror = () => { db.close(); rej(r.error); };
      } catch (e) { db.close(); rej(e); }
    })).catch(() => null);
  }

  function idbPut(key, val) {
    return openDB().then(db => new Promise((res, rej) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(val, key);
        tx.oncomplete = () => { db.close(); res(true); };
        tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };   // 空间不够时只有 abort，没有 error
      } catch (e) { db.close(); rej(e); }
    })).catch(() => false);
  }

  function idbDel(key) {
    return openDB().then(db => new Promise((res, rej) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = () => { db.close(); res(true); };
        tx.onerror = () => { db.close(); rej(tx.error); };
      } catch (e) { db.close(); rej(e); }
    })).catch(() => false);
  }

  // 键是这几个字开头的都删（「一分钟说说你自己」：一门语言、或者全部）
  function idbWipe(head) {
    return openDB().then(db => new Promise((res, rej) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(IDBKeyRange.bound(head, head + '\uffff'));
        tx.oncomplete = () => { db.close(); res(true); };
        tx.onerror = tx.onabort = () => { db.close(); rej(tx.error); };
      } catch (e) { db.close(); rej(e); }
    })).catch(() => false);
  }
  // 这个库只在手机里：不进存档（S）、不进备份文件、不上传。「一分钟说说你自己」的录音也放这里（teach/minute.js，键 min.语言.岛号）
  const clips = { get: idbGet, put: idbPut, del: idbDel, wipe: idbWipe };

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 存不了就算了 */ } }

  async function saveDay1(blob, meta) {
    if (!blob) return false;
    const ok = await idbPut(KEY_DAY1, Object.assign({ blob, at: Date.now() }, meta || {}));
    if (ok) return true;
    // IndexedDB 用不了时，小录音退回到 localStorage
    if (blob.size && blob.size < 180000 && typeof FileReader !== 'undefined') {
      return new Promise(res => {
        try {
          const fr = new FileReader();
          fr.onload = () => { lsSet(LS_DAY1, String(fr.result || '')); res(true); };
          fr.onerror = () => res(false);
          fr.readAsDataURL(blob);
        } catch (e) { res(false); }
      });
    }
    return false;
  }

  const firstClip = {
    async has() {
      const rec = await idbGet(KEY_DAY1);
      if (rec && rec.blob) return true;
      return !!lsGet(LS_DAY1);
    },
    async play() {
      let url = '', revoke = false;
      const rec = await idbGet(KEY_DAY1);
      if (rec && rec.blob && typeof URL !== 'undefined') {
        url = URL.createObjectURL(rec.blob);
        revoke = true;
      } else {
        url = lsGet(LS_DAY1) || '';
      }
      if (!url || typeof Audio === 'undefined') return false;
      return new Promise(resolve => {
        const a = new Audio(url);
        const done = ok => { if (revoke) try { URL.revokeObjectURL(url); } catch (e) { /* 忽略 */ } resolve(ok); };
        a.onended = () => done(true);
        a.onerror = () => done(false);
        try {
          const p = a.play();
          if (p && p.catch) p.catch(() => done(false));
        } catch (e) { done(false); }
      });
    },
    async drop() {
      await idbDel(KEY_DAY1);
      lsSet(LS_DAY1, null);
    },
  };

  /* ==================== 舞台安全包装（TeachStage 还没做好时优雅兜底） ==================== */
  // own：别人给的舞台（「去用一下」在大地图上演时，人和东西都在 3D 里，teach/errand.js 给一个同样接口的）
  // look：who => 他的长相（没单独拍过的人照它找图）
  function createStage(el, K, own, look) {
    let real = own || null;
    const vw = K ? K.view() : { w: 402, h: 874, dune: { h: 260 } };
    if (!real && root.TeachStage && typeof root.TeachStage.create === 'function') {
      try {
        real = root.TeachStage.create(el, { sand: false, dune: vw.dune.h, reduced: K ? K.reduced : false, look, onPose: () => { if (K && K.redraw) K.redraw(); } });
      } catch (e) {
        real = null;
      }
    }
    let fb = null;
    if (!real && !own && typeof document !== 'undefined') {
      fb = document.createElement('div');
      fb.className = 'te-stage-fb';
      fb.setAttribute('aria-hidden', 'true');
      fb.style.cssText = 'position:absolute;inset:0;z-index:0;pointer-events:none;background:linear-gradient(180deg,#5eb2dc 0%,#9ad7ee 42%,#cbeaf5 57%,#59a8c3 58%,#3b89a6 100%);';
      el.insertBefore(fb, el.firstChild);
    }
    const call = (fn, def) => {
      if (!real || typeof real[fn] !== 'function') return () => def;
      return (...args) => { try { return real[fn](...args); } catch (e) { return def; } };
    };
    return {
      real: !!real,
      place: call('place', Promise.resolve()),
      person: call('person', null),
      monster: call('monster', null),
      player: call('player', null),
      talk: call('talk', null),
      mouthPoint: call('mouthPoint', null),
      handPoint: call('handPoint', null),
      faceBox: call('faceBox', null),
      figures: call('figures', []),
      sky: call('sky', null),
      dune: call('dune', 0),
      avoid: call('avoid', null),
      scene: call('scene', null),
      open: call('open', Promise.resolve()),
      close: call('close', null),
      ropePoints: call('ropePoints', null),
      skip: call('skip', null),
      relayout: call('relayout', null),
      preload: call('preload', Promise.resolve()),
      get moving() { return !!(real && real.moving); },   // 人会动（大地图上演的时候）：小喇叭跟着走
      destroy() {
        if (real && typeof real.destroy === 'function') { try { real.destroy(); } catch (e) { /* 忽略 */ } }
        if (fb && fb.parentNode) fb.remove();
        real = null; fb = null;
      },
    };
  }

  /* ==================== 测试钩子（平时什么都不动） ==================== */
  let testFast = false;
  let hearQueue = null;
  let hearFn = null;
  const testLog = [];
  let active = null;

  const T = {
    hear(v) {
      if (v == null || v === false) { hearQueue = null; hearFn = null; return; }
      if (typeof v === 'function') { hearFn = v; hearQueue = null; return; }
      hearQueue = Array.isArray(v) ? v.slice() : [v];
      hearFn = null;
    },
    fast(on) { testFast = !!on; },
    state() {
      if (!active) return { kind: '', step: null, view: '', waiting: '', busy: false };
      return {
        kind: active.step ? active.step.kind : '',
        step: active.step || null,
        view: active.view || '',
        waiting: active.waiting || '',
        busy: true,
      };
    },
    tap(what) {
      if (!active || !active.taps) return false;
      const h = active.taps;
      if (typeof what === 'string' && what.startsWith('opt:')) {
        const i = +what.slice(4);
        if (typeof h.opt === 'function') { h.opt(i); return true; }
      }
      if (typeof h[what] === 'function') { h[what](); return true; }
      // 兜底：按类名点画面上可见按钮
      if (active.el && typeof what === 'string') {
        const sel = what === 'go' ? '.te-go' : what === 'mic' ? '.te-reel' : what === 'close' ? '.te-x' : '';
        if (sel) {
          const btn = active.el.querySelector(sel);
          if (btn && !btn.disabled && !btn.hidden) { btn.click(); return true; }
        }
      }
      return false;
    },
    log: testLog,
    want: '',
  };

  /* ==================== 工具：地区猜国家、字符匹配实时染色 ==================== */
  const LOC_COUNTRY = {
    CN: 'country.china', TW: 'country.china', HK: 'country.china',
    US: 'country.usa', GB: 'country.uk', BR: 'country.brazil',
    JP: 'country.japan', MX: 'country.mexico', ID: 'country.indonesia',
    ES: 'country.spain', KR: 'country.korea', FR: 'country.france',
    DE: 'country.germany', IN: 'country.india', CA: 'country.canada',
    AU: 'country.australia', AR: 'country.argentina', CO: 'country.colombia',
    CL: 'country.chile', PE: 'country.peru', PT: 'country.portugal',
    IT: 'country.italy', TH: 'country.thailand', VN: 'country.vietnam',
    PH: 'country.philippines', MY: 'country.malaysia', SG: 'country.singapore',
    NZ: 'country.new_zealand', EG: 'country.egypt', NG: 'country.nigeria',
    ZA: 'country.south_africa', TR: 'country.turkey', PL: 'country.poland',
    RU: 'country.russia', NL: 'country.netherlands',
  };
  function guessCountry(validIds) {
    try {
      const locs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).slice();
      for (const loc of locs) {
        const m = /[-_]([A-Za-z]{2})\b/.exec(String(loc || ''));
        if (m) {
          const c = LOC_COUNTRY[m[1].toUpperCase()];
          if (c && validIds.includes(c)) return c;
        }
      }
      const lang = String(navigator.language || '').split(/[-_]/)[0].toLowerCase();
      const byLang = { zh: 'country.china', ja: 'country.japan', pt: 'country.brazil', id: 'country.indonesia', ko: 'country.korea', es: 'country.mexico' }[lang];
      if (byLang && validIds.includes(byLang)) return byLang;
    } catch (e) { /* 忽略 */ }
    return validIds[0] || '';
  }

  // 把实时听到的字对照风筝上的词块，点亮对应块并算染色比例
  function normPart(s) {
    return String(s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu, '');
  }
  function matchInterimParts(heard, parts) {
    if (!heard || !parts || !parts.length) return [];
    const h = normPart(heard);
    if (!h) return [];
    const hit = [];
    parts.forEach((p, i) => {
      const tok = normPart(typeof p === 'string' ? p : p.t);
      if (tok && h.includes(tok)) hit.push(i);
    });
    return hit;
  }

  /* ==================== 核心：启动一次上课 ==================== */
  function start(o) {
    o = o || {};
    stop();

    const ET = root.EchoTeach || {};
    const E = o.E || ET.E || null;
    const C = o.course || ET.course;
    const know = o.know || ET.know;
    const plan = o.plan || ET.plan;
    const mean = o.mean || ET.mean;
    const match = o.match || root.TeachMatch;
    const dialog = o.dialog || root.TeachDialog;
    const steps = root.TeachSteps;
    const el = o.el || o.root;
    const rng = o.rng || Math.random;

    if (!el) throw new Error('TeachLesson.start 缺少容器 el');
    if (!C || !know || !plan || !mean) throw new Error('TeachLesson.start 缺少 course / know / plan / mean');
    if (!steps || !root.TeachKite) throw new Error('TeachLesson.start 缺少 TeachSteps / TeachKite');

    testLog.length = 0;

    // 读当前模式（不能说 / 听不见 / 手机认不了）
    const readEars = () => {
      if (typeof o.ears === 'function') return o.ears();
      if (hearQueue !== null || hearFn !== null) return { kind: 'sr', sr: true };
      if (typeof ET.ears === 'function') return ET.ears();
      if (E && typeof E.speakMode === 'function') {
        const sm = E.speakMode();
        return sm === 'sr' ? { kind: 'sr', sr: true } : { kind: 'self', sr: false };
      }
      return { kind: 'self', sr: false };
    };

    const initMode = (() => {
      const m0 = o.mode ? Object.assign({}, o.mode) : (typeof ET.mode === 'function' ? ET.mode() : { mute: false, deaf: false });
      const ear = readEars();
      return {
        mute: !!m0.mute || ear.kind === 'none',
        deaf: !!m0.deaf,
        self: m0.self !== undefined ? !!m0.self : ear.kind === 'self',
      };
    })();

    let curRun = o.run || plan.run(o.job, initMode);
    let curJob = (curRun.info && curRun.info().job) || o.job || {};
    let islandJob = curJob.kind === 'island' ? curJob : null;
    const mode = Object.assign({}, initMode);

    // 挂载 TeachKite + TeachStage
    const reduced = !!(E && E.reduced);
    const zoom = (E && E.S && E.S.settings && E.S.settings.zoom) || 1;
    const K = root.TeachKite.mount(el, { lang: C.lang, mean: mean.lang, reduced, zoom });
    const st = createStage(el, K, o.stage, who => { const c = castInfo(who); return c && c.look; });
    if (K.figures) K.figures(st.figures);
    // 在大地图上演（teach/errand.js）：上面是透明的，看得见 3D 里的人
    if (o.world) el.classList.add('te-world');

    // 这一节课里每个回声固定一套颜色花纹（6 种不重样）
    const les = curJob.lesson ? C.lesson(curJob.lesson) : null;
    const lesItems = les ? les.items.slice() : [];
    const lookCache = {};
    lesItems.forEach((id, i) => { lookCache[id] = K.look(i); });

    // 本次会话运行态
    const sess = {
      el, K, st, run: curRun, step: null, view: '', waiting: '', taps: null,
      dead: false, gen: 0, sheet: null, stopAudio: null, stopMic: null,
      waitCancel: null, firstDone: !o.first && !ET.firstVoice,
      micRefusedThisRun: false, lastTalkLeft: null, lastTalkSlots: null,
      restarting: false,
    };
    active = sess;

    // 翻译函数（取 te.l.<key>；没有 EchoI18n 时直接用 TeachStringsLesson 兜底）
    const t = (key, vals) => {
      const full = 'te.l.' + key;
      if (root.EchoI18n && typeof root.EchoI18n.t === 'function') {
        const s = root.EchoI18n.t(full, vals);
        return vals && root.TeachMean && /^zh/.test(root.EchoI18n.lang()) ? root.TeachMean.gap(s) : s;
      }
      const tbl = (root.TeachStringsLesson && (root.TeachStringsLesson[mean.lang] || root.TeachStringsLesson.en)) || {};
      let v = tbl[full];
      if (v && typeof v === 'object') v = (vals && +vals.n === 1 && v.one) ? v.one : (v.other || v.one || key);
      if (typeof v !== 'string') return key;
      return vals ? v.replace(/\{(\w+)\}/g, (_, k) => (vals[k] != null ? vals[k] : '')) : v;
    };

    const own = () => know.data().own || (know.data().own = {});
    const save = () => {
      if (typeof ET.save === 'function') { try { ET.save(); } catch (e) { /* 忽略 */ } }
      else if (E && typeof E.save === 'function') { try { E.save(); } catch (e) { /* 忽略 */ } }
    };

    // 找岛民信息与头像
    const castInfo = who => {
      if (!who) return null;
      for (const u of (C.units || [])) {
        if (u.cast && u.cast[who]) return u.cast[who];
      }
      return null;
    };
    const whoName = who => {
      if (!who) return '';
      if (typeof ET.name === 'function' && ET.course === C && ET.mean === mean) return ET.name(who);
      const n = mean.of('who.' + who);
      if (n) return n;
      const w = (C.own('who') || {})['who.' + who];
      return (w && w.t) || (castInfo(who) && castInfo(who).name) || who;
    };
    const faceOf = who => {
      if (!who) return '';
      if (hero() && hero().is(who)) return 'assets/people2d/' + who + '_p.webp';
      const ci = castInfo(who);
      return ci && ci.look ? 'assets/people2d/' + ci.look + '_p.webp' : '';
    };
    const placeOf = who => {
      if (root.TeachStage && typeof root.TeachStage.placeOf === 'function') {
        try { const p = root.TeachStage.placeOf(who, curJob.unit); if (p) return p; } catch (e) { /* 忽略 */ }
      }
      return who || 'beach';
    };
    const lessonWho = () => {
      if (curJob.who) return curJob.who;
      const l = curJob.lesson ? C.lesson(curJob.lesson) : null;
      if (l && l.who) return l.who;
      if (l && l.talk && C.get(l.talk)) return C.get(l.talk).who;
      return 'costa';
    };
    const monId = () => {
      try {
        const s = E && E.S;
        const t0 = s && s.mon && s.mon.team && s.mon.team[0];
        const m = t0 && s.mon.box && s.mon.box.find(b => b.uid === t0);
        if (m && m.sp) return m.sp;
      } catch (e) { /* 忽略 */ }
      // 还没有伙伴（第 1 节在开场的贝壳以前）：台上不放怪兽（null = stage 收掉它），不拿一只火狗当「你的怪兽」，几分钟后贝壳里却是别的
      return null;
    };
    // 玩家自己的样子（people.js 的 hero：成年人是大人的样子，别的人男孩女孩）。问不出来给 null：台上不画玩家
    const hero = () => (root.EchoPeople && root.EchoPeople.hero) || null;
    const playerLook = () => { try { return hero().id(E && E.S); } catch (e) { return null; } };
    // 登录好了、或者这里没有登录的门（孩子、联网听写没开、还没问到）：收尾不摆「登录后手机能听懂」那张卡
    const signedIn = () => { const A = root.EchoAccount; return !!(A && ((typeof A.signed === 'function' && A.signed()) || (typeof A.shut === 'function' && A.shut('asr')))); };

    // 填空工具（把 {NAME} / {COUNTRY} 填成学习者自己的）
    const slotValue = (cls, form) => {
      const o0 = own();
      if (cls === 'NAME') return o0.name ? { t: String(o0.name), r: '' } : null;
      if (cls === 'N') return null;   // 老档的 N 不知道是哪一种数，不能拿来填空
      const vid = o0[cls];
      if (!vid || vid === '?') return null;
      const w = C.word(vid);
      if (!w) return null;
      const v = form && w.f && w.f[form] ? w.f[form] : w;
      // 写法有三种样子：[字, 读音]、一串字（'a pen'）、整个词
      const got = Array.isArray(v) ? { t: v[0], r: v[1] || '' } : typeof v === 'string' ? { t: v, r: '' } : { t: v.t || '', r: v.r || '' };
      return got.t ? got : null;
    };
    // 同一句里的日期、钟点和分钟要配套，缺数或缺量词读音用原例句，不能拿旧档的 N 猜。
    const numberLine = id => {
      const e = id && C.get(id);
      if (!e || !/\{N[:}]/.test(e.t)) return null;
      const key = C.numberKey(e.c), vid = (own().numbers || {})[key], n = /^n\.(\d+)$/.test(vid) ? +vid.slice(2) : 0;
      const cj = C.lang === 'zh' || C.lang === 'ja', ex = C.get(e.ex);
      const max = key === 'hour' ? (cj ? (e.c === 'time.half' ? 23 : 24) : 12)
        : key === 'in.min' ? 59 : key === 'date.daynum' ? 31 : /^(family\.n|want\.n|order\.unit|table\.for|times\.day|for\.nights)$/.test(key) ? 10 : 99;
      const form = (/\{N:(\w+)\}/.exec(e.t) || [])[1];
      let idN = vid, w = C.word(vid);
      if (!w || n < (key === 'family.n' ? 2 : 1) || n > max || C.slots(id).length !== 1 || (form && C.lang === 'ja' && !(w.f && w.f[form]))) {
        // “一天三次”的例句还带着“这个药”，跟读时只取次数。
        if (key !== 'times.day') return ex;
        idN = ex.p.find(p => /^n\./.test(p[1]))[1]; w = C.word(idN);
      }
      const one = C.lang === 'es' && key === 'hour' && n === 1, f = w.f && w.f[form];
      const word = one ? 'una' : Array.isArray(f) ? f[0] : f || w.t;
      const put = s => s.replace(/\{N(?::\w+)?\}/, word);
      const seg = single(e.seg.map(s => one && s === 'Son' ? 'Es' : one && s === 'las' ? 'la' : put(s)));
      if (!cj && e.seg[0].startsWith('{N')) seg[0] = seg[0][0].toUpperCase() + seg[0].slice(1);
      const r = !cj ? seg.slice() : (e.r || []).map(s => s.replace(/\{N(?::\w+)?\}/, Array.isArray(f) ? f[1] : w.r || ''));
      return { t: seg.join(cj ? '' : ' '), seg, r: C.yi(seg, r), slot: { cls: 'N', id: idN, t: word } };
    };
    // 介绍别人、说别人名字的句子（This is {NAME}.）：放例句里那个人，不放他自己的（不然成了「这是我自己」，声音也没录过）
    const slotFor = (id, cls, form) => (cls === 'NAME' && id && C.others(id) ? exampleWord(id) : slotValue(cls, form));
    const canFillOwn = (text, id) => {
      const line = numberLine(id); if (line) return line !== C.get(C.get(id).ex);
      let ok = true;
      String(text || '').replace(/\{([A-Z]+)\d?(?::([A-Za-z]+))?\}/g, (_, c, f) => {
        if (!slotValue(c, f) || (c === 'NAME' && id && C.others(id))) ok = false;
        return '';
      });
      return ok;
    };
    const single = x => (match && match.one ? match.one(C.lang, x) : x);      // 数是一，后面写单数
    const fillText = (text, id) => (numberLine(id) || {}).t || single(String(text || '').replace(/\{([A-Z]+)\d?(?::([A-Za-z]+))?\}/g, (m, c, f) => {
      const v = slotFor(id, c, f);
      return v ? v.t : m;
    }));

    // 句型里的空格他还没有自己的词（东西、颜色、数、语言不问他）：拿这一条的例句里那个词放进去。读音从那个词自己来
    // 照这一条的句型去例句里抠：What's {WORD}? → What's a shell? → a shell
    const exampleWord = id => {
      const e = C.get(id) || {}, ex = C.get(e.ex), cls = (/\{([A-Z]+)/.exec(e.t || '') || [])[1];
      if (!ex || !cls) return null;
      const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), side = String(e.t).split(/\{[^}]+\}/);
      const hit = side.length === 2 ? new RegExp(esc(side[0]) + '(.+?)' + (side[1] ? esc(side[1]) : '$')).exec(ex.t) : null;
      const own = Object.entries(C.own(cls) || {}), same = v => [v.t].concat(Object.values(v.f || {}).map(f => (Array.isArray(f) ? f[0] : f)));
      const at = own.filter(([, v]) => v && v.t && ex.t.includes(v.t)).sort((a, b) => b[1].t.length - a[1].t.length)[0];
      const got = hit && !/[,，、.。]/.test(hit[1]) ? hit[1] : '', is = got && own.find(([, v]) => same(v).includes(got));
      if (C.lang === 'ja' || C.lang === 'zh') {
        // 变形词的读音随例句取；有两处空格时用整句，不能把同一个词填两遍。
        if (side.length > 2) return null;
        if (got) {
          const begin = hit.index + side[0].length, end = begin + got.length; let pos = 0;
          const parts = (ex.p || []).filter(([s]) => { const i = pos; pos += s.length; return i >= begin && i < end; });
          const r = parts.map(p => p[2]).join(C.lang === 'zh' ? ' ' : '');
          if (r) return { t: got, r, id: is ? is[0] : at ? at[0] : '', cls };
        }
      }
      if (got) return { t: got, r: is && is[1].t === got ? is[1].r || '' : '', id: is ? is[0] : at ? at[0] : '', cls };
      return at ? { t: at[1].t, r: at[1].r || '', id: at[0], cls } : null;
    };
    // 给他看、念给他听的这一句：先填他自己的词，没有就填例句里的，绝不把 {THING} 露出来
    const textOf = id => {
      const t = fillText((entry(id) || {}).t || '', id); if (!/\{[A-Z]+/.test(t)) return t;
      const w = exampleWord(id);
      if (!w && (C.lang === 'ja' || C.lang === 'zh')) return (C.get((entry(id) || {}).ex) || {}).t || t;
      return w ? t.replace(/\{[A-Z]+\d?(?::[A-Za-z]+)?\}/, w.t) : t;
    };

    // 一块一块的也一样（拼词块、说完亮出来的整句）：空格先填好，词块上不许露出 {NAME}
    const segOf = id => {
      const line = numberLine(id); if (line) return line;
      const e = entry(id) || {}, r = Array.isArray(e.r) ? e.r.slice() : e.r; if (!/\{[A-Z]+/.test(e.t || '') || !Array.isArray(e.seg)) return { t: e.t || '', seg: e.seg, r };
      const w = exampleWord(id), rd = [];
      if (!w && e.ex && (C.lang === 'ja' || C.lang === 'zh') && !canFillOwn(e.t, id)) return C.get(e.ex);
      const seg = e.seg.map((sg, i) => { let y = (e.r || [])[i] || ''; const t = sg.replace(/\{([A-Z]+)\d?(?::([A-Za-z]+))?\}/g, (m, c, f) => { const v = slotFor(id, c, f) || w; if (v) y = C.lang === 'ja' ? (y || sg).replace(m, v.r || v.t) : v.r || ''; return v ? v.t : m; }); rd.push(y); return t; });
      return { t: textOf(id), seg: single(seg), r: C.yi ? C.yi(seg, rd) : rd };
    };

    // 意思也照着同一个词写（¿Hablas ___? → ¿Hablas vietnamita?），和风筝上的对得上
    const meanOf = id => {
      const line = numberLine(id);
      if (line) {
        if (!line.slot) return mean.show(C.get(id).ex, own());
        // 不能用例句里的数翻译刚填的数。没有合适的译法就留空格。
        if (C.numberKey(C.get(id).c) === 'hour' && +line.slot.id.slice(2) > 12 && /^(en|es)$/.test(mean.lang)) return mean.show(id, own());
        return mean.fill && mean.fill(id, line.t, [line.slot], own()) || mean.show(id, own());
      }
      const e = entry(id) || {}, w = /\{[A-Z]+/.test(fillText(e.t || '')) || (C.others(id) && /\{NAME/.test(e.t || '')) ? exampleWord(id) : null;
      if ((w || e.ex && (C.lang === 'ja' || C.lang === 'zh')) && (C.get(e.ex) || {}).t === textOf(id)) return mean.show(e.ex, own()) || '';             // 例句就是这一句：用例句的意思
      const m = w && mean.fill && mean.fill(id, textOf(id), [{ cls: w.cls, id: w.id, t: w.t }], own()); if (m) return m;   // 葡语、西语：冠词、介词、动词跟着变（mean.js）
      const s = w && (w.cls === 'LANG' || w.cls === 'NAME') && mean.of(id), g = s && mean.of(w.id);                           // 例句前面还有别的话：语言的名字、人名直接放得进去（别的词各门语言的冠词、量词不一样，留 ___）
      return s && g ? s.replace(/\{(?:LANG|NAME)\d?\}/, g) : mean.show(id, own()) || '';
    };

    const entry = id => {
      if (!id) return null;
      const e = C.view(id, own().form);
      return e || C.get(id) || null;
    };

    const lookOf = (id, fallbackIdx) => {
      if (id && lookCache[id]) return lookCache[id];
      const idx = fallbackIdx != null ? fallbackIdx : Math.max(0, C.order.indexOf(id));
      return K.look(idx);
    };

    // 构造风筝显示数据
    const kiteData = (id, extra) => {
      extra = extra || {};
      const e = entry(id) || {};
      const lk = lookOf(id);
      const line = extra.fillOwn && numberLine(id);
      if (line) return Object.assign({ t: line.t, seg: line.seg, r: line.r, dye: lk.dye, pat: lk.pat }, extra);
      const rawT = e.t || '';
      const hasSlot = /\{[A-Z]+/.test(rawT);
      let out = {
        t: extra.fillOwn ? fillText(rawT, id) : rawT,
        seg: hasSlot ? undefined : e.seg,
        r: hasSlot ? undefined : e.r,
        dye: lk.dye, pat: lk.pat,
      };
      if (hasSlot && extra.fillOwn && Array.isArray(e.seg) && e.seg.length) {
        const rs = Array.isArray(e.r) ? e.r : [];
        const parts = [];
        e.seg.forEach((sg, idx) => {
          const m = /^(.*?)\{([A-Z]+)\d?(?::([A-Za-z]+))?\}(.*)$/.exec(sg);
          if (m) {
            const v = slotFor(id, m[2], m[3]);
            if (m[1]) parts.push({ t: m[1], r: '' });
            // 日语的助词也在这一块里，换词只替换空格，助词单独显示和注音。
            if (v && C.lang === 'ja' && /[ぁ-ゖ]/.test(m[4])) {
              parts.push({ t: v.t, r: v.r || '', slot: true }, { t: m[4], r: (rs[idx] || sg).split('}')[1] });
            } else if (v) parts.push({ t: v.t + (m[4] || ''), r: v.r || '', slot: true });
            else { parts.push({ t: '', empty: true }); if (m[4]) parts.push({ t: m[4], r: '' }); }
          } else {
            parts.push({ t: sg, r: rs[idx] || '' });
          }
        });
        out.parts = parts;
      }
      return Object.assign(out, extra);
    };

    const cardInfo = id => {
      const w = C.word(id);
      if (!w) return null;
      return {
        id,
        t: w.t || '',
        mean: mean.of(id) || '',
        sayObj: { id, t: w.t || '', v: w.t || '' },
      };
    };

    const trainData = focusId => {
      const listIds = curJob.part === 'a' ? lesItems.slice(0, 3) : lesItems;
      if (!listIds.length) return null;
      const now = focusId ? listIds.indexOf(focusId) : -1;
      const info = curRun.info ? curRun.info() : null;
      const counts = (info && info.c) || {};
      const list = listIds.map((id, i) => {
        const lk = lookOf(id, i);
        const c = counts[id];
        const on = !!(c && c[1] > 0) || know.state(id) === 'say';
        return { dye: lk.dye, pat: lk.pat, on };
      });
      return { list, now };
    };
    const trainIndex = id => {
      const listIds = curJob.part === 'a' ? lesItems.slice(0, 3) : lesItems;
      return listIds.indexOf(id);
    };

    /* ---------- 音频播放、时间轴爬升染色、预载 ---------- */
    let sayToken = 0;
    const hush = () => {
      sayToken++;
      K.talk(false, 'they');
      st.talk(false);
      if (typeof ET.hush === 'function') { try { ET.hush(); } catch (e) { /* 忽略 */ } }
      else if (E && typeof E.stopSay === 'function') { try { E.stopSay(); } catch (e) { /* 忽略 */ } }
    };

    // 让风筝染色跟着时间点表一步步爬上去
    function runDyeClimb(tok, kite, from, to, times, rate) {
      if (!kite || !(to > from)) return;
      const r = rate || 1;
      if (Array.isArray(times) && times.length >= 2) {
        const endMs = Math.max(250, (times[times.length - 1] || 900) / r);
        const t0 = performance.now();
        const step = () => {
          if (tok !== sayToken || sess.dead) return;
          const elapsed = performance.now() - t0;
          const u = Math.min(1, elapsed / endMs);
          kite.dye(from + (to - from) * u, 0);
          if (u < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      } else {
        kite.dye(to, Math.round(900 / r));
      }
    }

    async function say(idOrObj, opts) {
      opts = opts || {};
      if (testFast || sess.dead) return true;
      const tok = ++sayToken;
      // 新的一页刚出来：先看见，再听见（0.35 秒）
      const late = 350 - (Date.now() - (sess.shownAt || 0));
      if (late > 0) { await new Promise(r => setTimeout(r, late)); if (sess.dead || tok !== sayToken) return true; }
      const rate = opts.rate || (opts.slow ? 0.62 : 0);
      K.talk(true, 'they');
      st.talk(true, null, opts.who);
      if (opts.mouth) opts.mouth.talk(true);

      // 读 time.json 时间表驱动风筝染色
      if (opts.kite && opts.dyeTo > (opts.dyeFrom || 0)) {
        const timeP = (typeof ET.time === 'function')
          ? Promise.resolve(ET.time(idOrObj, { voice: opts.voice, who: opts.who, tile: opts.tile })).catch(() => null)
          : Promise.resolve(null);
        timeP.then(ts => { if (tok === sayToken && !sess.dead) runDyeClimb(tok, opts.kite, opts.dyeFrom || 0, opts.dyeTo, ts, rate || 1); });
      }

      let ok = true;
      try {
        if (typeof o.say === 'function') {
          const r = await o.say(idOrObj, opts);
          ok = r !== false;
        } else if (typeof ET.say === 'function') {
          const r = await ET.say(idOrObj, { rate: rate || undefined, voice: opts.voice, who: opts.who, slow: !!opts.slow, tile: !!opts.tile });
          ok = r !== false;
        } else if (E && typeof E.say === 'function') {
          const txt = typeof idOrObj === 'string' ? textOf(idOrObj) : (idOrObj.v || idOrObj.t || '');
          await E.say(txt, rate || undefined, undefined, true);
          ok = true;
        } else {
          ok = true;
        }
      } catch (e) {
        ok = false;
      }
      if (tok === sayToken) {
        K.talk(false, 'they');
        st.talk(false);
        if (opts.mouth) opts.mouth.talk(false);
        if (opts.kite && opts.dyeTo != null) opts.kite.dye(opts.dyeTo, 180);
      }
      return tok === sayToken ? ok : true;
    }

    async function sayLine(sayObj, opts) {
      opts = opts || {};
      if (!sayObj || testFast || sess.dead) return true;
      const segs = Array.isArray(sayObj.voice) && sayObj.voice.length ? sayObj.voice : [sayObj];
      let anyOk = true;
      for (const seg of segs) {
        if (sess.dead) return true;
        const ok = await say(seg, Object.assign({}, opts, { who: opts.who || sayObj.who }));
        if (ok === false) anyOk = false;
      }
      return anyOk;
    }

    const voices = id => {
      let list = typeof ET.voices === 'function' ? ET.voices(id) : [];
      if (!list || list.length < 2) {
        const u = C.units && C.units[curJob.unit || 0];
        const cast = (u && u.cast) || {};
        const keys = Object.keys(cast);
        const fWho = keys.find(k => cast[k].g === 'f') || 'rosa';
        const mWho = keys.find(k => cast[k].g === 'm') || 'costa';
        list = [
          { voice: 'm', who: mWho, g: 'm', name: whoName(mWho), face: faceOf(mWho) },
          { voice: 'f', who: fWho, g: 'f', name: whoName(fWho), face: faceOf(fWho) },
        ];
      }
      return list.map(v => Object.assign({}, v, { face: v.face || faceOf(v.who) }));
    };

    // 预载下一题的配音和人/地方
    const preloaded = new Set();
    function preloadNext() {
      if (testFast || sess.dead) return;
      try {
        const info = curRun.info && curRun.info();
        const nextSpec = info && info.q && info.q[0];
        if (!nextSpec) return;
        const w = nextSpec.t && C.get(nextSpec.t) ? C.get(nextSpec.t).who : lessonWho();
        if (w && !preloaded.has('p:' + w)) {
          preloaded.add('p:' + w);
          st.preload([placeOf(w), 'p:' + w]);
        }
        // 在 http/https 下把下一题音频温进浏览器缓存（file:// 不 fetch）
        if (typeof location !== 'undefined' && location.protocol !== 'file:' && nextSpec.id && typeof ET.clipKey === 'function') {
          const e = entry(nextSpec.id);
          if (e && e.t && !/\{/.test(e.t) && !preloaded.has('v:' + e.t)) {
            preloaded.add('v:' + e.t);
            const k = ET.clipKey(e.t);
            const url = 'assets/teach/voice/' + C.lang + '/f/' + k + '.ogg';
            if (typeof Audio !== 'undefined') { const a = new Audio(); a.preload = 'auto'; a.src = url; }
          }
        }
      } catch (e) { /* 预载失败不影响主流程 */ }
    }

    /* ---------- 听学的人说话（测试队列 / 只量音量 / 自听录音 / 真正识别） ---------- */
    let activeStopMic = null;
    // reason：'cancel' 不要了 | 'soft' 他自己点的「说完了」，等手机把最后几个词认完（一段话里末尾那几个词不能丢，teach/minute.js）
    const stopListen = (reason) => {
      if (reason === 'soft' && !activeStopMic) return;
      if (reason === 'soft' && root.EchoTalk && root.EchoTalk.stopListen && !activeStopMic.rec) { activeStopMic(reason); root.EchoTalk.stopListen(false); return; }
      if (activeStopMic) { try { activeStopMic(reason); } catch (e) { /* 忽略 */ } }
      if (E && typeof E.stopListening === 'function') { try { E.stopListening(reason); } catch (e) { /* 忽略 */ } }
    };

    const micOff = () => { const A = root.EchoTalk; if (A && typeof A.micOff === 'function') { try { A.micOff(); } catch (e) { /* 忽略 */ } } };

    // 用 WebAudio 量音量（第一次开口 / 模型还在下），并在第一天第一句时顺手存下本地录音
    async function probeLoudness(opts) {
      const saveDay1Now = !!(opts.saveFirst && !(await firstClip.has()));
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (E && typeof E.micProbe === 'function') {
          const r = await E.micProbe(2200);
          return r.err ? { alts: [], loud: false, fail: 'mic', why: r.why } : { alts: [], loud: !!r.loud };
        }
        return { alts: [], loud: false, fail: 'mic', why: 'nomedia' };
      }
      let stream, ctx, rec = null, chunks = [], stopped = false, raf = 0, peak = 0, voicedAt = 0, quietMs = 0, voiced = 0;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (e) {
        return { alts: [], loud: false, fail: 'mic', why: (e && e.name) || 'mic' };
      }
      // 等权限的时候已经退出这一课了：把话筒关掉，不录
      if (sess.dead) { stream.getTracks().forEach(tr => tr.stop()); return { alts: [], loud: false, stopped: true }; }
      if (root.EchoMusic) root.EchoMusic.hold(true);   // 开着话筒：配乐、怪兽的声音都停，别录进去
      return new Promise(resolve => {
        let finished = false;
        const finish = (userStopped) => {
          if (finished) return;
          finished = true;
          activeStopMic = null;
          cancelAnimationFrame(raf);
          K.level(0, 'me');
          const doneCleanup = () => {
            try { stream.getTracks().forEach(tr => tr.stop()); } catch (e) { /* 忽略 */ }
            if (root.EchoMusic) root.EchoMusic.hold(false);
            try { if (ctx) ctx.close(); } catch (e) { /* 忽略 */ }
            if (E && E.addSec) E.addSec('saidS', voiced / 1000);
            resolve({ alts: [], loud: peak > 0.02, stopped: !!userStopped && peak <= 0.02 });
          };
          if (rec && rec.state === 'recording') {
            rec.onstop = () => {
              if (saveDay1Now && chunks.length && peak > 0.02) {
                try { saveDay1(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }), { lang: C.lang, text: opts.expected || '' }); } catch (e) { /* 忽略 */ }
              }
              doneCleanup();
            };
            try { rec.stop(); } catch (e) { doneCleanup(); }
          } else doneCleanup();
        };
        activeStopMic = () => { stopped = true; finish(true); };
        try {
          if (saveDay1Now && typeof MediaRecorder !== 'undefined') {
            rec = new MediaRecorder(stream);
            rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
            rec.start();
          }
          const AC = root.AudioContext || root.webkitAudioContext;
          ctx = new AC();
          if (ctx.state !== 'running') ctx.resume().catch(() => {});
          const an = ctx.createAnalyser();
          an.fftSize = 1024;
          ctx.createMediaStreamSource(stream).connect(an);
          const buf = new Float32Array(an.fftSize);
          const t0 = performance.now();
          let lastT = t0;
          const tick = now => {
            if (finished || stopped || sess.dead) return;
            an.getFloatTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
            const rms = Math.sqrt(sum / buf.length);
            peak = Math.max(peak, rms);
            const lv = Math.max(0, Math.min(1, (rms - 0.01) / 0.08));
            K.level(lv, 'me');
            const dt = now - lastT; lastT = now;
            if (rms > 0.022) { voiced += voicedAt && now - voicedAt <= 300 ? now - voicedAt : Math.min(dt, 60); voicedAt = now; quietMs = 0; }
            else if (voicedAt) quietMs += dt;
            if ((voicedAt && quietMs >= 650) || now - t0 >= 4200) { finish(false); return; }
            raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        } catch (e) {
          finish(false);
        }
      });
    }

    // 「听听自己」录音并生成回放对象（手机没有本机识别时用）
    // o（teach/minute.js 给的）：maxMs 最长录多久、pause 停多久算说完、onLevel(响度)。回的 blob、ms 是录到的声音，voiced 是出声的毫秒数
    async function recordSelf(o) {
      o = o || {};
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
        await waitMs(testFast ? 0 : 700);
        return { alts: [], loud: true, selfAudio: null, norec: true };
      }
      let stream, ctx, rec, chunks = [], raf = 0, peak = 0, voicedAt = 0, quietMs = 0, voiced = 0, began = performance.now();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (e) {
        return { alts: [], loud: false, fail: 'mic', why: (e && e.name) || 'mic' };
      }
      // 等权限的时候已经退出这一课了：把话筒关掉，不录
      if (sess.dead) { stream.getTracks().forEach(tr => tr.stop()); return { alts: [], loud: false, stopped: true }; }
      if (root.EchoMusic) root.EchoMusic.hold(true);   // 开着话筒：配乐、怪兽的声音都停，别录进去
      return new Promise(resolve => {
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          activeStopMic = null;
          cancelAnimationFrame(raf);
          K.level(0, 'me');
          const done = () => {
            try { stream.getTracks().forEach(tr => tr.stop()); } catch (e) { /* 忽略 */ }
            if (root.EchoMusic) root.EchoMusic.hold(false);
            try { if (ctx) ctx.close(); } catch (e) { /* 忽略 */ }
            let selfAudio = null, keep = null;
            if (chunks.length && typeof URL !== 'undefined' && typeof Audio !== 'undefined') {
              const blob = keep = new Blob(chunks, { type: (rec && rec.mimeType) || 'audio/webm' });
              selfAudio = {
                play: () => new Promise(res => {
                  const u = URL.createObjectURL(blob);
                  const a = new Audio(u);
                  const end = () => { try { URL.revokeObjectURL(u); } catch (e) { /* 忽略 */ } res(); };
                  a.onended = end; a.onerror = end;
                  try { const p = a.play(); if (p && p.catch) p.catch(end); } catch (e) { end(); }
                }),
              };
            }
            if (E && E.addSec) E.addSec('saidS', voiced / 1000);   // 真正开口的时间（game.js）
            resolve({ alts: [], loud: peak > 0.015 || chunks.length > 0, selfAudio, blob: keep, voiced: Math.round(voiced), ms: Math.round(performance.now() - began) });
          };
          if (rec && rec.state === 'recording') { rec.onstop = done; try { rec.stop(); } catch (e) { done(); } }
          else done();
        };
        activeStopMic = Object.assign(() => finish(), { rec: true });
        try {
          rec = new MediaRecorder(stream);
          rec.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
          rec.start(); began = performance.now();
          const AC = root.AudioContext || root.webkitAudioContext;
          ctx = new AC();
          if (ctx.state !== 'running') ctx.resume().catch(() => {});
          const an = ctx.createAnalyser();
          an.fftSize = 1024;
          ctx.createMediaStreamSource(stream).connect(an);
          const buf = new Float32Array(an.fftSize);
          const t0 = performance.now();
          let lastT = t0;
          const tick = now => {
            if (finished || sess.dead) return;
            an.getFloatTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
            const rms = Math.sqrt(sum / buf.length);
            peak = Math.max(peak, rms);
            K.level(Math.max(0, Math.min(1, (rms - 0.01) / 0.08)), 'me');
            const dt = now - lastT; lastT = now;
            if (rms > 0.022) { voiced += voicedAt && now - voicedAt <= 300 ? now - voicedAt : Math.min(dt, 60); voicedAt = now; quietMs = 0; }
            else if (voicedAt) quietMs += dt;
            if (o.onLevel) o.onLevel(rms);
            if ((voicedAt && quietMs >= (o.pause || 1100)) || now - t0 >= (o.maxMs || 5000) || (o.maxMs && !voicedAt && now - t0 >= 7000)) { finish(); return; }
            raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        } catch (e) { finish(); }
      });
    }

    async function listen(opts) {
      opts = opts || {};
      hush();
      T.want = String(opts.expected || '');
      // 1) 测试注入队列（TeachLesson.T.hear）
      if (hearFn !== null || hearQueue !== null) {
        const raw = hearFn ? hearFn(opts.expected || '', opts.step || sess.step) : (hearQueue.length ? hearQueue.shift() : '');
        if (!testFast) await waitMs(40);
        let res;
        if (typeof raw === 'string') res = raw ? { alts: [raw], loud: true, wait: 0 } : { alts: [], loud: false, fail: 'unheard', wait: 0 };
        else if (Array.isArray(raw)) {
          const list = raw.filter(Boolean);
          res = { alts: list, loud: list.length > 0, fail: list.length ? '' : 'unheard', wait: 0 };
        } else if (raw && typeof raw === 'object') {
          res = {
            alts: Array.isArray(raw.alts) ? raw.alts : (raw.text ? [raw.text] : []),
            loud: raw.loud !== undefined ? !!raw.loud : !raw.fail,
            fail: raw.fail || '', why: raw.why || '', stopped: !!raw.stopped, wait: raw.wait || 0, wav: raw.wav || null,
          };
        } else res = { alts: [], loud: false, fail: 'unheard', wait: 0 };

        if (opts.kite && res.alts.length && opts.parts) {
          const hits = matchInterimParts(res.alts[0], opts.parts);
          if (hits.length) {
            opts.kite.ink(hits);
            const frac = Math.min(0.95, (opts.dyeFrom || 0.34) + (1 - (opts.dyeFrom || 0.34)) * (hits.length / opts.parts.length));
            opts.kite.dye(frac, testFast ? 0 : 160);
          }
        }
        return res;
      }

      // 2) 自听模式（没有本机识别）
      if (opts.self) return recordSelf(opts.free && Object.assign({ onLevel: opts.onLevel }, opts.free));

      // 3) 只量声音（第一次开口 / 模型下载中）
      if (opts.loudOnly) return probeLoudness({ saveFirst: !sess.firstDone, expected: opts.expected });

      // 4) 真正走 game.js 的 E.recognize（绝不把答案交给识别，且按 ears().cloud 决定 noCloud！）
      if (!E || typeof E.recognize !== 'function') return recordSelf();
      const ear = readEars();
      const noCloud = !ear.cloud;
      let raf = 0, meterOn = true, liveTm = 0, stoppedByUser = false;
      const pollLevel = () => {
        if (!meterOn || sess.dead) return;
        const v = root.EchoTalk && typeof root.EchoTalk.level === 'function' ? root.EchoTalk.level() : 0;
        K.level(Math.max(0, Math.min(1, (v - 0.012) / 0.07)), 'me');
        if (opts.onLevel) opts.onLevel(v);
        raf = requestAnimationFrame(pollLevel);
      };
      if ((!reduced || opts.onLevel) && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(pollLevel);

      // 有些识别器停了也不回调。重复点停、切后台都不延长这三秒。
      // 这句大概几个词：听到的还不够就多等（talk.js 的 lackWait：差得多 3 秒、差一点 2 秒）。只给一个数，不给字；
      // full（TeachMatch.live）说已经说全了：不用多等。ways：几种都行的说法，按最短的那种算
      const few = [].concat(opts.ways && opts.ways.length ? opts.ways : opts.expected || []).map(w => (E.unitsOf ? E.unitsOf(typeof w === 'string' ? w : w.t) : 0)).filter(Boolean);
      const units = opts.free || !few.length ? 0 : Math.min(...few), full = opts.full;
      const lack = units && full ? t => { full.hear(t, 0); return full.done(1e12) ? 1 : 0; } : null;
      let grace = 0, expire;
      const timeout = new Promise(resolve => { expire = () => resolve({ alts: [], fail: 'engine', timeout: true }); });
      const arm = () => { if (!grace) grace = setTimeout(expire, 3000); };
      const stop = reason => { if (reason !== 'soft') stoppedByUser = true; arm(); };
      activeStopMic = stop;
      const limit = setTimeout(() => { arm(); if (E.stopListening) E.stopListening(); }, opts.free ? 24000 : 20000);   // 「说说你自己」自己最长 20 秒，多留一点
      const t0 = Date.now();
      let rec, wav = null;
      // free（一段自由说的话，teach/minute.js）：录久一点、想词的时候别掐断、录到的声音留下来（E.RT.mtWav，拿走就清掉，不留在别处）
      if (opts.free && E.RT) E.RT.mtWav = null;
      try {
        rec = await Promise.race([timeout, E.recognize(interim => {
          if (!meterOn || sess.dead || !interim) return;
          if (opts.onInterim) opts.onInterim(interim);
          // 听出一个词就填进铅笔虚线空里、颜色往上爬一格（DESIGN.md）
          if (opts.kite && opts.parts && opts.parts.length) {
            const hits = matchInterimParts(interim, opts.parts);
            if (hits.length) {
              opts.kite.ink(hits);
              const base = opts.dyeFrom || 0.34;
              opts.kite.dye(Math.min(0.95, base + (1 - base) * (hits.length / opts.parts.length)), 160);
            }
          }
          // 带空格的句型：句型齐了、空格里有词、字停住 0.6 秒就自己停（TEACH.md §5）
          if (opts.live) {
            opts.live.hear(interim, Date.now());
            clearTimeout(liveTm);
            liveTm = setTimeout(() => {
              if (!sess.dead && opts.live && opts.live.done(Date.now())) {
                arm(); if (E.stopListening) E.stopListening();
              }
            }, 640);
          }
        }, null, Object.assign({ noCloud, patient: true, units, lack }, opts.free && Object.assign({ long: true, keep: true }, opts.free)))]);
      } catch (e) {
        rec = { alts: [], fail: 'mute', err: 'error' };
      } finally {
        meterOn = false;
        if (opts.free && E.RT) { wav = E.RT.mtWav || null; E.RT.mtWav = null; }
        clearTimeout(limit); clearTimeout(grace);
        if (activeStopMic === stop) activeStopMic = null;
        clearTimeout(liveTm);
        cancelAnimationFrame(raf);
        K.level(0, 'me');
      }
      if (typeof ET.touch === 'function') ET.touch();
      else if (E && typeof E.touch === 'function') E.touch();
      const wait = Math.max(0, (Date.now() - t0) / 1000);
      return {
        alts: (rec && rec.alts) || [],
        loud: !!(rec && ((rec.alts && rec.alts.length) || rec.loud)),
        fail: (rec && rec.fail) || '',
        why: (rec && rec.why) || '',
        stopped: (stoppedByUser && !(rec && rec.timeout)) || (rec && rec.fail === 'stop'),
        wait, wav,
      };
    }

    /* ---------- 可被点击跳过的等待与动效 ---------- */
    function waitMs(ms) {
      if (testFast || sess.dead || ms <= 0) return Promise.resolve();
      return new Promise(resolve => {
        const fin = () => { clearTimeout(tm); if (sess.waitCancel === fin) sess.waitCancel = null; resolve(); };
        const tm = setTimeout(fin, ms);
        sess.waitCancel = fin;
      });
    }
    // 说对 / 点对以后停一拍（2026-12-22 老板：「一说完马上就跳了」——以前 0.85 秒就换页，画面上什么都没说；对话里岛民 0 秒就接话）：
    // 先响一声、话筒打勾、写「说对了」，让他看清楚了再走。毫秒数从认出来那一刻算；点一下屏幕可以跳过（头 0.3 秒不算，免得刚才点「说完了」的那一下多点了）。
    // kind：say 开口说对 | near 差一点 | talk 对话里说完、岛民接话以前 | tap 点对。b：{ fx 动画, voice 放完才走的声音（函数）, reel, hand, text }
    const BEAT = { say: 1300, near: 1700, talk: 1000, tap: 900 };
    async function beat(kind, b) {
      b = b || {};
      if (testFast || sess.dead) { if (b.fx) await runFx(b.fx); return; }
      const t0 = Date.now(), raw = ms => new Promise(r => setTimeout(r, ms));
      if (E && E.SFX && E.SFX.ok) { try { E.SFX.ok(kind === 'near' ? 0 : 3); } catch (e) { /* 忽略 */ } }
      if (b.reel) b.reel.state('ok');
      if (b.hand && b.text) b.hand.say(b.text);
      const fx = b.fx ? runFx(b.fx) : null;
      await raw(320);
      if (sess.dead) return;
      const v = b.voice ? b.voice() : null;
      if (fx) await fx;
      await waitMs(Math.max(450, BEAT[kind] - (Date.now() - t0)));   // 动画演完也至少再看半秒
      if (v && !sess.dead) await Promise.race([v, waitMs(6000)]);
    }
    function runFx(fn) {
      if (sess.dead) return Promise.resolve();
      const p = fn();
      if (testFast) { K.skip(); return Promise.resolve(); }
      return p;
    }

    // 动画或停顿当中点一下屏幕，立刻跳到结尾（TEACH.md §4 速度感）
    const onPointerSkip = () => {
      if (sess.waitCancel) sess.waitCancel();
    };
    el.addEventListener('pointerdown', onPointerSkip, true);

    // 切到后台 / 锁屏 / 来电：停话筒、停声音、存好当前进度（绝不算错）
    const onVis = () => {
      if (sess.dead) return;
      if (document.hidden) {
        stopListen('cancel');
        hush();
        save();
      }
    };
    const onHide = () => { if (!sess.dead) { stopListen('cancel'); hush(); save(); } };
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis);
    if (typeof window !== 'undefined') window.addEventListener('pagehide', onHide);

    /* ---------- 建一屏 + 同步沙丘高度给 TeachStage ---------- */
    let duneRO = null;
    function syncDune() {
      if (sess.dead) return;
      K.fit();
      const v = K.view();
      st.dune(v.dune.h);
      st.avoid(skyRects());
      K.touch();
    }
    // 天上的风筝和牌子排在哪儿（按排版的位置算，不管正在飞的动画）；skyRoom = 等一下还要在最下面挂一张牌子，先留出来
    let curScr = null, skyRoom = 0;
    function skyRects() {
      const list = K.skyRects();
      if (skyRoom && list.length) {
        const low = list.filter(r => !r.tail).reduce((a, b) => (b.y + b.h > a.y + a.h ? b : a));
        low.h += Math.round(skyRoom * K.view().k);
      }
      return list;
    }

    function screen(so) {
      if (duneRO) { try { duneRO.disconnect(); } catch (e) { /* 忽略 */ } duneRO = null; }
      sess.shownAt = Date.now();
      const scr = K.screen(Object.assign({
        sand: true,
        cut: testFast,
        closeLabel: t('x'),
        onClose: () => quit(),
      }, so || {}));
      curScr = scr;
      skyRoom = (so && so.room) || 0;
      st.scene();
      if (typeof ResizeObserver !== 'undefined') {
        duneRO = new ResizeObserver(() => { if (!sess.dead) { st.dune(K.view().dune.h); st.avoid(skyRects()); } });
        duneRO.observe(scr.duneWrap);
      }
      requestAnimationFrame(() => syncDune());
      return scr;
    }

    /* ---------- 切换「现在不方便」或话筒被拒 ---------- */
    let restartResolve = null;
    function applyMode(nextMode) {
      const changed = (nextMode.mute !== mode.mute || nextMode.deaf !== mode.deaf);
      mode.mute = !!nextMode.mute;
      mode.deaf = !!nextMode.deaf;
      if (typeof ET.setMode === 'function') ET.setMode({ mute: mode.mute, deaf: mode.deaf });
      if (changed) {
        curRun.mode(mode);
        save();
        if (restartResolve) { const fn = restartResolve; restartResolve = null; fn(); }
      }
    }

    function openQuiet() {
      if (sess.dead || sess.sheet) return;
      stopListen();
      hush();
      sess.sheet = steps.quiet(ctxBase, nextMode => applyMode(nextMode));
    }

    function onMicRefused() {
      sess.micRefusedThisRun = true;
      if (typeof ET.micNo === 'function') ET.micNo(true);
      K.toast(t('nomic'), { icon: 'nomic', ms: 3400 });
      applyMode({ mute: true, deaf: mode.deaf });
    }

    function quit() {
      if (sess.dead) return;
      save();
      cleanup();
      if (typeof o.onQuit === 'function') o.onQuit();
    }

    function cleanup() {
      if (sess.dead) return;
      sess.dead = true;
      if (sess.waitCancel) sess.waitCancel();
      stopListen('cancel');
      micOff();
      hush();
      if (sess.sheet) { try { sess.sheet.close(); } catch (e) { /* 忽略 */ } sess.sheet = null; }
      if (duneRO) { try { duneRO.disconnect(); } catch (e) { /* 忽略 */ } duneRO = null; }
      el.removeEventListener('pointerdown', onPointerSkip, true);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis);
      if (typeof window !== 'undefined') window.removeEventListener('pagehide', onHide);
      st.destroy();
      K.destroy();
      el.removeAttribute('data-step');
      el.removeAttribute('data-view');
      el.classList.remove('te-world');
      if (active === sess) active = null;
    }

    // 共享给每道题的上下文对象原型（每道题用 Object.create 绑定自己的 dead 标记）
    const ctxBase = {
      K, st, C, know, mean, match, dialog, E, rng,
      K_root: el,
      get own() { return own(); },
      get mode() { return mode; },
      get job() { return curJob; },
      get run() { return curRun; },
      get lang() { return C.lang; },
      get meanLang() { return mean.lang; },
      get fast() { return testFast; },
      get autoMic() {
        const s = E && E.S && E.S.settings;
        return !(s && s.autoMic === false);
      },
      get micRefusedThisRun() { return sess.micRefusedThisRun; },
      get lastTalkLeft() { return sess.lastTalkLeft; },
      get canRetryIsland() { return !!islandJob; },
      offerDay1: false,
      // 「去用一下」插进来的几处（teach/errand.js；第 1 节的那一次就是公开版的开场）：{ turn(这一步, x), react(这一步, 结果, x), openq(那句), end(sum) }；平常没有
      hooks: o.hooks || null,
      t, whoName, faceOf, placeOf, lessonWho, monId, playerLook, signedIn,
      canFillOwn, fillText, textOf, segOf, meanOf, exampleWord, entry, lookOf, kiteData, cardInfo, trainData, trainIndex,
      guessCountry, screen, syncDune, say, sayLine, voices, hush, listen, stopListen, micOff,
      wait: waitMs, fx: runFx, beat, quiet: openQuiet, setMode: m => applyMode(m), save, ears: readEars, engDown: () => !!(E && E.engDown && E.engDown()), onMicRefused,
      upTo: () => curJob.lesson ? (curJob.part === 'a' ? curJob.lesson + 'a' : curJob.lesson) : null,
      needFirstVoice: () => !sess.firstDone,
      doneFirstVoice: () => { sess.firstDone = true; if (ET) ET.firstVoice = false; },
      markVoice: rec => {
        if (E && E.practiceLine && rec && !rec.norec && (rec.voiced == null ? rec.loud : rec.voiced > 0)) E.practiceLine();
        if (typeof ET.count === 'function') ET.count('voice');
        if (typeof ET.touch === 'function') ET.touch();
      },
      markRecall: () => {
        try { if (E && typeof E.dayLog === 'function') { const L = E.dayLog(); L.recall = (L.recall || 0) + 1; } } catch (e) { /* 忽略 */ }
      },
      playDay1: () => firstClip.play(),
      onSheetClosed: () => { sess.sheet = null; },
      view: v => { sess.view = v; el.dataset.view = v; },
      waiting: w => { sess.waiting = w; },
      setTap: map => { sess.taps = map; },
    };

    /* ---------- 主循环：从 TeachPlan 一步步拿题、演题、交答卷 ---------- */
    async function loop() {
      while (!sess.dead) {
        // 开课时手机认不了（听听自己）、现在认得了（模型下好了）：从下一题起就照「开口」出题、打分（§2「好了就开始打分」）
        if (mode.self && typeof o.ears !== 'function') { const ear = readEars(); if (ear.kind === 'sr') { mode.self = false; curRun.mode(mode); save(); } }
        const step = curRun.next();
        if (!step) break;
        sess.step = step;
        sess.view = '';
        sess.waiting = '';
        sess.taps = null;
        el.dataset.step = step.kind;
        el.dataset.view = '';
        preloadNext();

        // 切模式时能立刻中断当前这一题并重画
        let stepDead = false;
        const stepCtx = Object.create(ctxBase, {
          dead: { get: () => sess.dead || stepDead },
        });
        const abortP = new Promise(r => { restartResolve = () => { stepDead = true; stopListen('cancel'); hush(); r('__RESTART__'); }; });

        // 收尾前检查是否要展示「听听第一天的你？」（第 3 天 / 第 5 节 / 大聊天以后，§3.1）
        if (step.kind === 'end') {
          const days = (know.data().days || 0);
          const fifth = curJob.lesson && /\.5$/.test(String(curJob.lesson));
          const askDay1 = (days >= 3 || fifth || curJob.kind === 'island') && (await firstClip.has());
          stepCtx.offerDay1 = !!askDay1;
        }

        const t0 = Date.now();
        let out;
        try {
          if (step.kind === 'ask') {
            out = await Promise.race([steps.ask(stepCtx, step), abortP]);
            if (sess.dead) break;
            if (out === '__RESTART__') continue;
            if (step.ask === 'noisy') {
              curRun.noisy(!!out);
              if (out) {
                mode.mute = true;
                if (typeof ET.setMode === 'function') ET.setMode({ mute: true, deaf: mode.deaf });
              }
              save();
            }
            continue;
          }

          const handler = steps[step.kind];
          if (typeof handler !== 'function') {
            curRun.done(step, { ok: true, secs: 0 });
            continue;
          }
          out = await Promise.race([handler(stepCtx, step), abortP]);
        } catch (err) {
          if (sess.dead) break;
          // 防止单步异常卡死整节课
          try { console.warn('[TeachLesson]', step.kind, err); } catch (e) { /* 忽略 */ }
          out = { ok: false };
        }
        restartResolve = null;
        if (sess.dead) break;
        if (out === '__RESTART__') continue;

        const secs = Math.max(0, (Date.now() - t0) / 1000);

        if (step.kind === 'end') {
          const action = out || { go: 'home' };
          const sum = Object.assign({}, step.sum || {}, { slots: sess.lastTalkSlots || {} });
          curRun.done(step, { ok: true, secs });
          testLog.push({ no: step.no, kind: 'end', res: action, ok: true });
          save();

          // 大聊天差两句：当场「练两分钟」或者「现在再聊」
          if (action.go === 'fix' && action.miss && action.miss.length) {
            curJob = plan.fix(action.miss);
            curRun = plan.run(curJob, mode);
            sess.run = curRun;
            continue;
          }
          if (action.go === 'retry' && islandJob) {
            curJob = islandJob;
            curRun = plan.run(curJob, mode);
            sess.run = curRun;
            continue;
          }

          cleanup();
          if (typeof o.onEnd === 'function') o.onEnd(sum, action.go || 'home');
          return;
        }

        if (step.kind === 'talk' && out) {
          sess.lastTalkLeft = out.left || null;
          sess.lastTalkSlots = out.slots || null;
        }

        const res = Object.assign({ secs }, out || {});
        const dRes = curRun.done(step, res);
        testLog.push({ no: step.no, kind: step.kind, res, ok: dRes ? dRes.ok : true, back: !!(dRes && dRes.back), up: (dRes && dRes.up) || [] });
        save();
      }
    }

    const handle = {
      get run() { return curRun; },
      get step() { return sess.step; },
      stop: () => cleanup(),
      quit: () => quit(),
      finishHome: () => {
        if (sess.dead || !sess.step || sess.step.kind !== 'end') return false;
        const step = sess.step;
        const sum = Object.assign({}, step.sum || {}, { slots: sess.lastTalkSlots || {} });
        curRun.done(step, { ok: true, secs: 0 });
        save();
        cleanup();
        if (typeof o.onEnd === 'function') o.onEnd(sum, 'home');
        return true;
      },
      back: () => back(),
      quiet: () => openQuiet(),
    };

    curHandle = handle;
    loop();
    return handle;
  }

  let curHandle = null;
  function stop() {
    const h = curHandle;
    curHandle = null;
    if (h) h.stop();
  }
  function open(job, o) {
    o = o || {};
    const ET = root.EchoTeach || {};
    const plan = o.plan || ET.plan;
    if (!plan) throw new Error('TeachLesson.open 缺少 TeachPlan');
    return start(Object.assign({}, o, { job }));
  }
  function back() {
    if (!active) return false;
    if (active.sheet) {
      try { active.sheet.close(); } catch (e) { /* 忽略 */ }
      active.sheet = null;
      return true;
    }
    if (active.step && active.step.kind === 'end' && curHandle) {
      return curHandle.finishHome();
    }
    // 中途按返回键：停在这儿、叫 onQuit（进度已在每一步存好）
    if (curHandle) curHandle.quit();
    else stop();
    return true;
  }

  return {
    open,
    start,
    stop,
    back,
    get busy() { return !!active; },
    first: firstClip,
    clips,
    T,
  };
});
