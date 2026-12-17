// 回声岛 · 教学的总开关和接线（window.EchoTeach）。合同 tools/teach/TEACH.md §1–§3、§13。game.js 只认这一个名字。
//
// 开关（§1）：加载时定一次。关着：只有这一个文件，不插别的脚本、不碰 DOM、不碰存档、E 上没有 teach。
// 开着：这个文件自己把 teach/ 里别的文件插进来（FILES，排在 game.js 前面），game.js 交出 api 以后 init(E)。
//
// ==================== 给 teach/ 里别的文件用的（先写定，照它接）====================
// EchoTeach.on            开着没有
// EchoTeach.E             game.js 的 api（init 以后才有）；EchoTeach.S = 存档（每次现取，不要存起来）
// EchoTeach.lang          在学的语言 'en'|'es'|'ja'|'zh'；.ui 界面语言；.meanLang 意思的语言（七种之一）
// EchoTeach.course know plan mean    现在这门课的 C / K / P / M（每次现取；课文还没装好时是 null）
// EchoTeach.own           S.teach.own（每次现取，可以直接写：name / form / COUNTRY / LANG…，写完叫 save()）
// EchoTeach.save()        存档（等同 E.save）
// EchoTeach.t(键, 值)      teach/strings.js 里的字：t('home.learn', { n: 8 })，键不写 te.；值里的 {name} 已经填好，没有转义
// EchoTeach.esc(字)        转义
// EchoTeach.name(who)     岛民的名字（'hugo' → 意思语言里的写法；没有就用目标语言的）
//
// EchoTeach.say(id 或 { t, g, v, id }, { rate, voice, who, slow }) → Promise<念完了没有>   hush() 停
//                         先放 assets/teach/voice/<语言>/<声音>/<键>.ogg，没有就 E.say。who = 说话的人（一个人一个声音）
//                         id 是回声、句子、自己的词、岛民的话全名都行；{NAME} 这种空格：填好的字放 t，真正念的放 v
// EchoTeach.voices(id)    这一句有哪两个声音：[{ voice, who, name }]（「见」那一步的两个人）
//
// EchoTeach.ears()        → { kind: 'sr' 手机能认 | 'level' 先只听有没有声音（模型还在下） | 'self' 手机认不了 | 'none' 话筒没给, sr: bool }
// EchoTeach.mode()        → { mute 不能说, deaf 听不见 }；setMode({ mute, deaf })：管到 App 关掉 30 分钟以后
// EchoTeach.touch()       说了一句也算在学（学习时间）；每次听完叫一下
// EchoTeach.firstVoice    第一次打开的那一节：第一句只量有没有声音，不要「语音识别」的权限（§2）
// EchoTeach.count(什么)    'tap' | 'dialog'：量第一次开口以前用了几下（测试看）
//
// EchoTeach.errand(lesson, done)   「去用一下」。现在 = 在上课的画面里演 use 那段对话；大地图那一轮只换这一个函数
// EchoTeach.ensureAdult(为什么, 做完以后)   只出还缺的那几页（同意 → 孩子的家长密码 → 登录）；做完才叫后面那个
//                         为什么：'cloud' 云端识别 | 'chat' AI 聊天 | 'buy' | 'export' | 'parent'（这个不用登录）
//
// ==================== 我怎么叫别的文件（它们照这个给）====================
// TeachLesson.open(job, { el, first, onEnd(sum, go), onQuit() })   job 是 TeachPlan 给的那种；el 是空的全屏容器（#teach）
//     first：第一次打开（从「目标」开始，第一句只量声音）。onEnd 的 go：'use' 去告诉他 | 'home' | 'more' 接着上 | 'sign' 登录；中途 ✕ 叫 onQuit()
// TeachLesson.stop()      收掉（回首页、被别的画面盖住）；TeachLesson.back() → 自己处理了返回键没有
// TeachKite / TeachStage  画风筝、牌子、线、地方和人（首页、第一次打开用同一套）
//
// ==================== game.js 叫的 ====================
// silent() 现在别放音乐 · skin() 首页是新的还是老的 · carry(存档) 换课时抄过去的 · wiped(新存档, 旧的 teach) 清空进度以后
// init(api) · start({ told }) → 接过去了没有 · home() 画首页（可以反复叫；正在上课时什么都不做）· stop() · back() · open(job 或 '0.2')
// today() · gymOK(z) · afterLesson(sum) · importOld() · freshSave(旧的) 存档里那一块 · courses() 包里带着的课 · bundled(语言) 装包里的课文
// T：测试用 { know, plan, setDay, fakeHear, counts: { taps, words, dialogs }, … }
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  const on = (() => {
    try {
      const q = /[?&]teach=([01])\b/.exec(location.search), ls = localStorage.getItem('echo-teach');
      if (ls === 'off' || (q && q[1] === '0')) return false;
      if (ls === 'on' || (q && q[1] === '1') || window.__echoTeach) return true;
      if (navigator.webdriver) return false;
      return !!(window.DEX && DEX.sales && window.EchoCloud && EchoCloud.on);
    } catch (e) { return false; }
  })();
  const M = window.EchoTeach = { on };
  if (!on) return;

  // ---------- 把别的文件插进来（排在这个文件后面、game.js 前面）----------
  // 加了文件写在这里：bridge / errand / opening 那一轮做完也是加在 home 前面
  const FILES = ['know', 'course', 'mean', 'match', 'dialog', 'plan', 'strings', 'strings-lesson', 'kite', 'stage', 'steps', 'lesson', 'start', 'home'];
  if (document.readyState === 'loading') document.write('<link rel="stylesheet" href="teach/teach.css">' + FILES.map(f => '<script src="teach/' + f + '.js"></' + 'script>').join(''));

  const DAY = 86400000, BUNDLED = ['es', 'ja', 'zh'];
  const $ = s => document.querySelector(s);
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 存不了就算了 */ } return null; };
  const log = (e, where) => { try { if (window.EchoErr) EchoErr.log('app', String((e && (e.stack || e.message)) || e), 'teach:' + where); } catch (x) { /* 忽略 */ } };
  const safe = (f, where, or) => { try { return f(); } catch (e) { log(e, where); return or; } };

  let E = null, C = null, K = null, P = null, W = null, shift = 0, dayNow = null, readyP = null, job0 = null;
  const S = () => (E ? E.S : null);
  const T = () => { const s = S(); if (!s) return {}; if (!s.teach || typeof s.teach !== 'object') s.teach = { v: 1 }; return s.teach; };
  const now = () => Date.now() + shift * DAY;

  // ---------- 语言 ----------
  // 意思用哪门语言：存档里单独选过的 → 界面语言 → 都不能配（学中文、界面是中文）就用英语
  const pairOk = (l, m) => !!(window.TeachMean && TeachMean.pair(l, m));
  function meanLang() {
    const s = S(), ui = window.EchoI18n ? EchoI18n.lang() : 'en', l = M.lang;
    return [s && s.settings.mean, ui, 'en', 'es'].find(m => m && pairOk(l, m)) || 'en';
  }

  // ---------- 课文 ----------
  // 装好这门课和它的意思，建好 C / K / P / M；装一次，换了意思的语言再装一次
  function load() {
    const l = M.lang, m = meanLang();
    return TeachCourse.load(l).then(c => {
      C = c;
      return Promise.all([TeachCourse.loadMean(l, 'en').catch(() => null), m === 'en' ? null : TeachCourse.loadMean(l, m).catch(e => { log(e, 'mean'); return null; })]);
    }).then(() => {
      W = TeachMean.create({ course: C, lang: m });
      if (!K) K = TeachKnow.create(() => T(), { now, uses: id => C.uses(id) });
      P = TeachPlan.create({ course: C, know: K, mean: W });
      K.data();
      return M;
    });
  }
  const ready = () => readyP || (readyP = load().catch(e => { log(e, 'load'); readyP = null; throw e; }));

  // ---------- 声音：课里的录音 → 老的那条路（课程包、云端、手机自带的）----------
  // 索引 assets/teach/voice/<语言>/index.json；写法宽一点都认：
  //   { voices: { <声音>: { g: 'f'|'m' } }, who: { hugo: <声音> }, keys: { <声音>: [键…] } }，或者 clips: { 键: [声音…] }，或者 { <声音>: [键…] }
  let VO = null, voP = null;
  function voIndex() {
    if (voP) return voP;
    if (location.protocol === 'file:') return (voP = Promise.resolve(null));
    const l = M.lang;
    voP = fetch('assets/teach/voice/' + l + '/index.json').then(r => (r.ok ? r.json() : null)).then(j => {
      if (!j || typeof j !== 'object') return null;
      const by = {}, g = {}, add = (v, k) => (by[v] = by[v] || new Set()).add(k);
      const clips = j.clips || j.byKey, keys = j.keys || j.files || (clips ? null : j);
      if (clips) Object.keys(clips).forEach(k => [].concat(clips[k].v || clips[k]).forEach(v => add(typeof v === 'number' && Array.isArray(j.voices) ? (j.voices[v].id || j.voices[v]) : v, k)));
      if (keys) Object.keys(keys).forEach(v => { if (Array.isArray(keys[v]) && v !== 'voices') keys[v].forEach(k => add(v, k)); });
      const vs = j.voices || {};
      (Array.isArray(vs) ? vs : Object.keys(vs).map(id => Object.assign({ id }, vs[id]))).forEach(v => { if (v && v.id) g[v.id] = String(v.g || v.gender || '')[0] || ''; });
      VO = { by, g, who: j.who || j.cast || {}, ext: j.ext || 'ogg' };
      return VO;
    }).catch(() => null);
    return voP;
  }
  // 和 game.js 的 clipKey 一样的算法（tools/voice/key.js）
  function clipKey(t) {
    const s = String(t).replace(/[\p{Extended_Pictographic}\u200D\uFE0F]/gu, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }
  // 说的是哪句：编号（回声、句子、自己的词、岛民的话全名）或者现成的 { t, g, v }
  function lineOf(x) {
    if (x && typeof x === 'object') return { t: x.t || '', v: x.v || x.t || '', g: x.g, who: x.who };
    const e = C && C.get(String(x));
    return e && e.t ? { t: e.t, v: e.v || e.t, g: '', who: e.who } : { t: '', v: '' };
  }
  const sexOf = who => { const u = C && C.units.find(x => x.cast && x.cast[who]); return u ? u.cast[who].g || 'm' : 'm'; };
  function has(v) { const k = clipKey(v); return VO ? Object.keys(VO.by).filter(x => VO.by[x].has(k)) : []; }
  function pickVoice(v, o) {
    const a = has(v); if (!a.length) return '';
    if (o.voice && a.includes(o.voice)) return o.voice;
    const w = o.who && VO.who[o.who]; if (w && a.includes(w)) return w;
    const g = o.g || (o.who ? sexOf(o.who) : '');
    return a.find(x => g && (VO.g[x] || x[0]) === g) || a[0];
  }
  let sayN = 0;
  function say(x, o) {
    o = o || {}; if (!E) return Promise.resolve(false);
    const L = lineOf(x); if (!L.v) return Promise.resolve(false);
    const n = ++sayN, q = { voice: o.voice, who: o.who || L.who, g: o.g || (/^[fm]$/.test(L.g || '') ? L.g : '') };
    const rate = o.rate || (o.slow ? .62 : 0);
    return voIndex().then(() => {
      if (n !== sayN) return false;
      const v = pickVoice(L.v, q), g = q.g || (q.who ? sexOf(q.who) : '') || undefined;
      const old = () => E.say(L.t, rate || undefined, g, true);
      const p = v ? E.sayFile('assets/teach/voice/' + M.lang + '/' + v + '/' + clipKey(L.v) + '.' + VO.ext, L.t, rate, old) : old();
      return Promise.resolve(p).then(() => n === sayN);
    });
  }
  function voices(x) {
    const L = lineOf(x), a = has(L.v), f = a.find(v => (VO.g[v] || v[0]) === 'f'), m = a.find(v => (VO.g[v] || v[0]) === 'm');
    const two = f && m ? [f, m] : a.slice(0, 2);
    const who = v => Object.keys((VO && VO.who) || {}).find(w => VO.who[w] === v) || '';
    return two.length ? two.map(v => ({ voice: v, who: who(v), g: VO.g[v] || v[0], name: who(v) ? M.name(who(v)) : '' })) : [{ voice: '', who: '', g: 'f', name: '' }];
  }
  const hush = () => { sayN++; if (E) safe(() => E.stopSay(), 'hush'); };

  // ---------- 耳朵：这台手机现在能怎么听 ----------
  let micNo = false;
  function ears() {
    if (M.T.hear) return { kind: 'sr', sr: true };
    const A = window.EchoTalk, st = A && A.speechState ? safe(() => A.speechState(), 'ears', {}) || {} : {};
    if (micNo || /^(denied|blocked)$/.test(st.mic || '')) return { kind: 'none', sr: false };
    if (A && A.localSR && A.localSR()) return { kind: st.preparing ? 'level' : 'sr', sr: !st.preparing };
    // 登录过、家长同意过：走服务器的识别（安卓、手机自己认不了的）
    if (cloudEars()) return { kind: 'sr', sr: true, cloud: true };
    return { kind: 'self', sr: false };
  }
  function cloudEars() {
    const a = window.EchoAccount;
    if (!E || !window.EchoCloud || !EchoCloud.on || !a || !a.signed || !a.signed() || navigator.onLine === false) return false;
    if (M.lang !== 'en' && !(a.speechLang && a.speechLang(M.lang))) return false;
    return safe(() => E.speakMode() === 'sr', 'ears', false) && !!adultOk('cloud');
  }

  // ---------- 现在不方便：管到 App 关掉 30 分钟以后 ----------
  const MODE = 'echo-teach-mode', KEEP = 30 * 60000;
  let mode = (() => { try { const m = JSON.parse(LS(MODE) || 'null'); if (m && Date.now() - m.at < KEEP) return { mute: !!m.mute, deaf: !!m.deaf }; } catch (e) { /* 坏了就当没有 */ } return { mute: false, deaf: false }; })();
  const modeKeep = () => { if (mode.mute || mode.deaf) LS(MODE, JSON.stringify(Object.assign({ at: Date.now() }, mode))); };
  function setMode(o) { mode = { mute: !!(o && o.mute), deaf: !!(o && o.deaf) }; if (mode.mute || mode.deaf) modeKeep(); else LS(MODE, null); }

  // ---------- 上课 ----------
  const root = () => $('#teach');
  const lesson = () => window.TeachLesson || {};
  const busy = () => !!(E && E.RT.scr === 'teach');
  // job：TeachPlan 给的那种，或者第几节（'0.2'）；o = { first, done }
  function open(job, o) {
    o = o || {};
    return ready().then(() => {
      if (!job) job = P.today();
      if (typeof job === 'string') job = jobOf(job);
      if (!job || job.kind === 'done' || job.kind === 'end') { home(true); return false; }
      hush(); if (window.TeachHome) TeachHome.stop();
      const box = root(); box.innerHTML = '';
      E.RT.oldHome = false; job0 = job;
      E.show('teach');
      M.firstVoice = !!o.first;
      const end = (sum, go) => {
        afterLesson(sum);
        const back = () => { if (o.done) o.done(sum); else home(true); };
        if (go === 'use') { errand(sum && sum.lesson, back); return; }
        if (go === 'more') { const t = P.today(); open(t.kind === 'lesson' ? t : t.more || t); return; }
        back();
        if (go === 'sign') ensureAdult('cloud', () => M.renderHome());
      };
      TeachLesson.open(job, { E, el: box, root: box, first: !!o.first, onEnd: end, onQuit: () => { M.save(); if (o.quit) o.quit(); else home(true); } });
      return true;
    }).catch(e => { log(e, 'open'); if (E) { E.toast(M.t('err')); home(true); } return false; });
  }
  // 指定第几节（「以前的」重上一遍、练习用）：没上过的照今天那一节的排法
  function jobOf(id) {
    const l = C.lesson(id); if (!l) return null;
    const t = P.today(); if (t.lesson === id && t.kind === 'lesson') return t;
    return { kind: 'lesson', lesson: l.id, unit: l.z, part: 'all', talk: l.talk, who: l.who || (C.get(l.talk) || {}).who, min: P.minutes('all'), also: [] };
  }
  // 「去用一下」：现在在上课的画面里演 use 那段对话。大地图那一轮只换这一个函数
  function errand(les, done) {
    return ready().then(() => {
      const t = P.today(), l = C.lesson(les), u = l && C.get(l.use);
      if (!u) { home(true); return false; }
      const job = t.kind === 'use' && t.lesson === l.id ? t : { kind: 'use', lesson: l.id, unit: l.z, talk: l.use, who: u.who, errand: l.errand || null, min: 2, also: [] };
      return open(job, { done });
    });
  }
  // 上完一节：存好、算今天来过（连续天数给神兽「日日芽」用）、登记进老的读音表
  function afterLesson(sum) {
    const t = T();
    if (sum && sum.kind === 'lesson' && t.step !== 'done') t.step = 'done';
    safe(() => E.markToday(), 'mark');
    M.firstVoice = false; M.save();
  }

  // ---------- 登记进老的读音表、打分用的表（桥出题以前叫；别的课才要）----------
  let added = {};
  function contentAdd(ids) {
    if (!E || !E.contentAdd || !C) return;
    const out = [].concat(ids || []).filter(id => !added[id]).map(id => { const e = C.get(id); if (!e || !e.t || /\{/.test(e.t)) return null; added[id] = 1; return { t: e.t, seg: e.seg, r: e.r, zh: '', en: e.g || '' }; }).filter(Boolean);
    if (out.length) safe(() => E.contentAdd(out), 'add');
  }

  // ---------- 首页 ----------
  // game.js 的 renderHome() 每次都叫：没走完第一次打开 = 空着；正在上课 = 不动
  function home(go) {
    if (!E) return;
    if (go === true) { if (busy()) stop(); E.RT.oldHome = false; if (E.RT.scr !== 'home') { E.show('home'); E.renderHome(); return; } }
    if (busy() || (window.TeachStart && TeachStart.isOpen())) return;
    if (T().step !== 'done') return;
    if (!window.TeachHome) return;
    const box = homeBox(); if (!box) return;
    ready().then(() => { if (!busy() && !E.RT.oldHome && !(window.TeachStart && TeachStart.isOpen())) { dayNow = K.day(); TeachHome.render(box); } }, () => {
      // 课文读不出来（不该有：在安装包里）：给老首页，不让他卡在空白页上
      E.RT.oldHome = true; document.body.classList.remove('te-home'); E.renderHome();
    });
  }
  function homeBox() {
    const h = $('#home'); if (!h) return null;
    let b = $('#teach-home'); if (!b) { b = document.createElement('div'); b.id = 'teach-home'; h.insertBefore(b, h.firstChild); }
    return b;
  }
  // 现在首页是不是新的这一页：老首页的东西、顶栏要不要藏（renderHome、show 都会问）
  function skin() {
    const on = !!E && !E.RT.oldHome && E.RT.scr === 'home';
    document.body.classList.toggle('te-home', on);
    if (!on && window.TeachHome && E && E.RT.scr !== 'home') TeachHome.stop();
  }
  function stop() { hush(); safe(() => lesson().stop && lesson().stop(), 'stop'); const b = root(); if (b) b.innerHTML = ''; job0 = null; }
  // 返回键：上面盖着的 → 上课 → 以前的练习回到新首页；都没有就给 game.js 自己办
  function back() {
    if (window.TeachStart && TeachStart.isOpen()) return TeachStart.back();
    if (busy()) { if (!(lesson().back && lesson().back())) home(true); return true; }
    if (E && E.RT.scr === 'home' && window.TeachHome && !E.RT.oldHome) return TeachHome.back();
    if (E && E.RT.scr === 'home' && E.RT.oldHome) { E.RT.oldHome = false; E.renderHome(); window.scrollTo(0, 0); return true; }
    return false;
  }

  // ---------- 第一次打开、老存档 ----------
  // 有没有以前玩过的痕迹（公开版试玩的人）
  const past = s => !!(s && (s.xp > 0 || (s.place && s.place.lv >= 0) || (s.stars && Object.keys(s.stars).length) || (s.mon && ((s.mon.team || []).length || (s.mon.box || []).length)) || (s.rev && Object.keys(s.rev.items || {}).length)));
  function start(o) {
    const t = T(), s = S();
    if (t.step === 'done') { ready().then(() => { comeIn(); home(); }, () => home()); return true; }
    // 以前玩过、还没有新教学的存档：语言和谁在学照旧的，不再问；复习本里的抄过来一次，只问从哪儿开始
    if (!t.step && past(s)) {
      const w = { child: 'kid', teen: 'teen', adult: 'adult' }[s.place && s.place.who] || (s.settings.learner === 'open' ? 'adult' : s.settings.learner === 'kid' && s.settings.family && s.settings.family.who ? 'kid' : '');
      t.old = 1; if (w) t.who = w;
      if (s.player && s.player.name) own().name = s.player.name;
      t.step = w ? 'find' : 'who';
      ready().then(() => { if (!t.imported) { t.imported = 1; importOld(); } }, () => {});
      M.save();
    }
    const go = () => { try { TeachStart.open({ told: !!(o && o.told) }); } catch (e) { log(e, 'start'); t.step = 'done'; M.save(); home(true); } };
    // 存档坏了、刚说过用的哪份备份：等他点了「知道了」
    if (o && o.told) { const tm = setInterval(() => { const m = $('#modal'); if (Date.now() - t0 > 900 && (!m || m.hidden)) { clearInterval(tm); go(); } }, 200), t0 = Date.now(); } else go();
    return true;
  }
  function importOld() { return safe(() => { const n = K.importOld(S(), C, E.WX); M.save(); return n; }, 'import', 0); }
  const own = () => { const t = T(); return t.own || (t.own = {}); };
  // 清空进度：留下谁在学、自己的名字这些、学过多少、在学的语言；别的清掉，回首页，第 1 节准备好
  const freshSave = old => ({ v: 1, who: (old && old.who) || 'adult', own: JSON.parse(JSON.stringify((old && old.own) || {})), know: (old && old.know) || 'none', step: 'done' });
  function wiped(s, was) { s.teach = freshSave(was); if (was && was.own && was.own.name) s.player.name = was.own.name; fields(s); K && safe(() => K.data(), 'wipe'); }
  // 以前由首次设置和能力检测写的那几格（§2）：不写别的地方会出错。t.who、t.know → 存档
  function fields(s) {
    s = s || S(); const t = s.teach, kid = t.who === 'kid' || t.who === 'small', lv = { none: 0, some: 1, lots: 2 }[t.know];
    s.settings.learner = kid ? 'kid' : 'open'; s.settings.track = 'level'; s.seenIntro = true;
    s.place.who = { adult: 'adult', teen: 'teen' }[t.who] || 'child'; s.place.lang = M.lang;
    // 级别只用来告诉服务器、让老的对战出得浅一点；以前测过的不动
    if (lv != null && !(s.place.lv >= 0)) { s.place.lv = lv; s.place.talk = lv; }
    // 「零基础」老规矩会自动把朗读放慢到 0.8：课里的录音本来就慢，放慢由他自己在「我的」里开
    if (s.settings.slow == null) s.settings.slow = false;
    const f = s.settings.family; if (!f || typeof f !== 'object') s.settings.family = { who: kid ? 'kid' : 'open', step: '', done: '' }; else f.who = kid ? 'kid' : 'open';
  }
  // 换一门课：谁在学、名字这些抄进那门课的存档（game.js 的 courseGo 叫）。s = 那门课的存档（对象），改了返回 true
  function carry(s) {
    const t = T(), to = s.teach = s.teach && typeof s.teach === 'object' ? s.teach : { v: 1 }, cur = S();
    if (cur.settings.ui) s.settings.ui = cur.settings.ui;
    if (cur.settings.mean) s.settings.mean = cur.settings.mean; else delete s.settings.mean;
    if (to.step === 'done' || past(s)) { if (!to.who && t.who) to.who = t.who; return true; }
    ['who', 'know'].forEach(k => { if (t[k]) to[k] = t[k]; else delete to[k]; });
    to.own = JSON.parse(JSON.stringify(t.own || {}));
    if (cur.player && !(s.player && s.player.name)) s.player = Object.assign({}, cur.player);
    to.step = t.who ? 'much' : 'who';
    if (t.who) { const l = s.place && s.place.lang; if (s.settings.family !== cur.settings.family) s.settings.family = JSON.parse(JSON.stringify(cur.settings.family || null)); fields(s); if (l) s.place.lang = l; }
    return true;
  }
  const bundled = l => new Promise(res => {
    const got = () => (window.ECHO_COURSE && window.ECHO_COURSE[l]) || null;
    if (got() || !BUNDLED.includes(l)) { res(got()); return; }
    const s = document.createElement('script'); s.src = 'assets/course/' + l + '.js';
    s.onload = () => res(got()); s.onerror = () => res(null);
    document.head.appendChild(s);
  });

  // ---------- 大人那几页：只出还缺的 ----------
  // 同意过现在这一版文书没有；公开版（云端模式）才有文书
  const agreed = () => { const f = S() && S().settings.family, v = window.EchoSetup && EchoSetup.docV ? EchoSetup.docV() : ''; return !!(f && f.consent && f.consent.v === v); };
  // 还缺哪几页：['agree', 'pin', 'sign']
  function adultNeed(why) {
    const kid = safe(() => E.kidMode(), 'adult', false), cloud = !!(window.EchoCloud && EchoCloud.on), out = [];
    if (why !== 'parent' && why !== 'export' && !agreed()) out.push('agree');
    if (kid) out.push('pin');
    if (cloud && /^(cloud|chat|buy)$/.test(why) && window.EchoAccount && !EchoAccount.signed()) out.push('sign');
    return out;
  }
  const adultOk = why => !adultNeed(why).filter(x => x !== 'pin').length;
  function ensureAdult(why, done) { return window.TeachStart ? TeachStart.adult(why, done || (() => {})) : Promise.resolve(false); }

  // ---------- 回来了：过了一天、切回前台 ----------
  function comeIn() { if (K) safe(() => { dayNow = K.day(); }, 'day'); }
  function dayCheck() {
    if (!K || !E || T().step !== 'done') return;
    if (dayNow != null && K.day() !== dayNow) { dayNow = K.day(); if (E.RT.scr === 'home' && !E.RT.oldHome) home(); }
  }

  // ---------- 接上 game.js ----------
  function init(api) {
    E = api; M.E = api;
    const sec = document.createElement('section'); sec.id = 'teach'; sec.hidden = true;
    const app = $('#app') || document.body; app.appendChild(sec);
    E.teach = window.TeachBridge && TeachBridge.install ? TeachBridge.install(E) : { gymOK };
    // 第一次开口以前用了几下（测试量的）
    document.addEventListener('click', e => { if (counting && e.isTrusted !== false && e.target.closest && e.target.closest('button,[role=button],a,label')) counts.taps++; }, true);
    setInterval(() => { modeKeep(); dayCheck(); }, 20000);
    document.addEventListener('visibilitychange', () => { modeKeep(); if (!document.hidden) dayCheck(); });
    window.addEventListener('pagehide', modeKeep);
    voIndex();
    ready().catch(() => {});
    return window.TeachHome && TeachHome.actions ? TeachHome.actions() : {};
  }
  function gymOK(z) {
    const u = C && C.units.find(x => x.z === z); if (!u || !u.big) return true;
    const e = (T().done || {})[z + '.big'];
    return !!(e && (e.p != null || e.s));
  }

  const counts = { taps: 0, words: 0, dialogs: 0, voice: 0 };
  let counting = true;
  const count = k => {
    if (k === 'voice') { if (counting) { counting = false; counts.voice = Math.round(performance.now()); } return; }   // 第一次出声了：不再数
    if (!counting) return;
    if (k === 'tap') counts.taps++; else if (k === 'dialog') counts.dialogs++;
  };

  Object.assign(M, {
    init, start, home, stop, back, open, errand, ensureAdult, adultNeed, agreed, afterLesson, importOld, freshSave, wiped, fields, carry, bundled, skin, contentAdd, gymOK, ready,
    silent: () => busy() || !!(window.TeachStart && TeachStart.isOpen()),
    courses: () => BUNDLED.slice(),
    today: q => (P ? P.today(q) : null),
    renderHome: () => { if (E && E.RT.scr === 'home') E.renderHome(); },
    // 换意思的语言：装那一份、重建 M 和 P
    setMean: l => { const s = S(); if (l) s.settings.mean = l; else delete s.settings.mean; M.save(); readyP = null; return ready(); },
    say, voices, hush, clipKey, ears, micNo: v => { if (v !== undefined) micNo = !!v; return micNo; },
    mode: () => Object.assign({}, mode), setMode,
    touch: () => { if (E && E.touch) E.touch(); },
    firstVoice: false, count,
    save: () => { if (E) E.save(); },
    t: (k, v) => (window.EchoI18n ? EchoI18n.t('te.' + k, v) : k),
    esc: x => (E ? E.esc(x) : String(x)),
    name: who => { const n = (W && W.of('who.' + who)) || ''; return n || ((C && (C.own('who')['who.' + who] || {}).t) || who || ''); },
    T: {
      get know() { return K; }, get plan() { return P; }, get busy() { return busy(); }, get job() { return job0; },
      setDay: n => { shift = n; },           // 往后 n 天（0 = 今天）
      hear: null, counts, clipKey, past, adultNeed,
      // 接下来「听到」什么：交给上课那边的 TeachLesson.T.hear
      fakeHear: a => { M.T.hear = !!a; if (a && window.TeachLesson && TeachLesson.T) TeachLesson.T.hear(a); },
      gymNeed: z => ({ z, ok: gymOK(z) }), lineMode: () => 'own', pick: q => K.pick(q),
    },
  });
  const getter = (k, f) => Object.defineProperty(M, k, { get: f, enumerable: true });
  getter('S', S); getter('lang', () => (E && E.course) || 'en'); getter('ui', () => (window.EchoI18n ? EchoI18n.lang() : 'en')); getter('meanLang', meanLang);
  getter('course', () => C); getter('know', () => K); getter('plan', () => P); getter('mean', () => W); getter('own', own); getter('busy', busy);
})();
