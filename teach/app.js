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
// EchoTeach.save()        存档（等同 E.save；存满时温和提醒一次）
// EchoTeach.t(键, 值)      teach/strings.js 里的字：t('home.learn', { n: 8 })，键不写 te.；值里的 {name} 已经填好，没有转义
// EchoTeach.esc(字)        转义
// EchoTeach.name(who)     岛民的名字（'hugo' → 意思语言里的写法；没有就用目标语言的）
//
// EchoTeach.say(id 或 { t, g, v, id, voice }, { rate, voice, who, slow, tile }) → Promise<念完了没有（一点声音都没有也是 false）>   hush() 停
//                         { raw: true }（对战、岛民用，bridge.js）：照 game.js 的 say 给——false 没声音、'cut' 还没响就被换掉、别的不给
//                         先放 assets/teach/voice/<语言>/<声音>/<键>.ogg，没有就 E.say。who = 说话的人（一个人一个声音）
//                         id 是回声、句子、自己的词、岛民的话全名都行；{NAME} 这种空格：填好的字放 t，真正念的放 v
//                         传数组或 { voice: [...] } 时按顺序一段一段放（带 {COUNTRY} 的岛民两段话）
// EchoTeach.time(id 或 obj, { voice, who, tile }) → Promise<number[] | null>   字/拍时间点（毫秒，1 倍速，来自 time.json × 10）
// EchoTeach.voices(id)    这一句有哪两个声音：[{ voice, who, g, name }]（「见」那一步的两个人）
//
// EchoTeach.ears()        → { kind: 'sr' 手机能认 | 'level' 先只听有没有声音（模型还在下） | 'self' 手机认不了 | 'none' 话筒没给, sr: bool }
// EchoTeach.mode()        → { mute 不能说, deaf 听不见 }；setMode({ mute, deaf })：管到 App 关掉 30 分钟以后
// EchoTeach.touch()       说了一句也算在学（学习时间）；每次听完叫一下
// EchoTeach.firstVoice    第一次打开的那一节：第一句只量有没有声音，不要「语音识别」的权限（§2）
// EchoTeach.dlOk()        第 2 座岛起的录音能不能下（teach/units.js 问）；voiceAsk(岛号) → Promise<首页要不要摆「下载岛上的声音」>；voiceGet(岛号) 点了就下
// EchoTeach.count(什么)    'tap' | 'dialog' | 'voice'：量第一次开口以前用了几下（测试看）；countWords(el) 记字数
// EchoTeach.guessCountry() 照手机地区猜国家，写进 own.COUNTRY（不覆盖已选的）
// EchoTeach.mountStage(el, K, opts)  挂 TeachStage（未就绪或少图时退回渐变天空，不报错）
//
// EchoTeach.errand(lesson, done)   「去用一下」。现在 = 在上课的画面里演 use 那段对话；大地图那一轮只换这一个函数
// EchoTeach.ensureAdult(为什么, 做完以后)   只出还缺的那几页（这里开没开 → 同意 → 登录；孩子只有家长密码）；做完才叫后面那个
// EchoTeach.held()       还没同意（孩子一直是）：true 时什么都不出这台手机——account.js / talk.js / packs.js / game.js 自己问它
//                         为什么：'cloud' 云端识别 | 'chat' AI 聊天 | 'buy' | 'export' | 'parent'（这两个不用同意）| 'who' 刚改成孩子：家长看说明、设密码（不用登录）
//
// ==================== 我怎么叫别的文件（它们照这个给）====================
// TeachLesson.open(job, { E, el, root, first, onEnd(sum, go), onQuit() })   job 是 TeachPlan 给的那种；el 是空的全屏容器（#teach）
//     first：第一次打开（从「目标」开始，第一句只量声音）。onEnd 的 go：'use' 去告诉他 | 'home' | 'more' 接着上 | 'sign' 登录；中途 ✕ 叫 onQuit()
// TeachLesson.stop()      收掉（回首页、被别的画面盖住）；TeachLesson.back() → 自己处理了返回键没有
// TeachKite / TeachStage  画风筝、牌子、线、地方和人（首页、第一次打开用同一套）
//
// ==================== game.js 叫的 ====================
// silent() 现在别放音乐 · skin() 首页是新的还是老的 · carry(存档) 换课时抄过去的 · wiped(新存档, 旧的 teach) 清空进度以后
// init(api) · start({ told }) → 接过去了没有 · home() 画首页（可以反复叫；正在上课时什么都不做）· stop() · back() · open(job 或 '0.2')
// today() · gymOK(z) · afterLesson(sum) · importOld() · freshSave(旧的) 存档里那一块 · courses() 包里带着的课 · bundled(语言) 装包里的课文
// T：测试用 { know, plan, setDay, fakeHear, counts: { taps, words, dialogs, voice, ms }, … }
(function (global) {
  'use strict';

  // 和 game.js / tools/voice/key.js 同一个算法
  function clipKey(t) {
    const s = String(t).replace(/[\p{Extended_Pictographic}\u200D\uFE0F]/gu, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(36);
  }
  const tile = s => String(s || '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

  // 解析 assets/teach/voice/<lang>/index.json：同时认对象映射 { voice: { key: cs } } 与旧的数组/嵌套格式
  function parseVoiceIndex(j) {
    if (!j || typeof j !== 'object') return null;
    const by = {}, dur = {}, g = {};
    const add = (v, k, cs) => {
      if (!v || !k) return;
      (by[v] = by[v] || new Set()).add(k);
      if (typeof cs === 'number' && cs > 0) (dur[v] = dur[v] || {})[k] = cs;
    };
    const clips = j.clips || j.byKey;
    const keys = j.keys || j.files || (clips ? null : j);
    if (clips && typeof clips === 'object') {
      Object.keys(clips).forEach(k => {
        const entry = clips[k];
        [].concat((entry && entry.v) || entry).forEach(v => {
          const id = typeof v === 'number' && Array.isArray(j.voices) ? (j.voices[v].id || j.voices[v]) : v;
          add(id, k);
        });
      });
    }
    if (keys && typeof keys === 'object') {
      Object.keys(keys).forEach(v => {
        if (v === 'voices' || v === 'who' || v === 'cast' || v === 'ext' || v === 'clips' || v === 'byKey') return;
        const val = keys[v];
        if (Array.isArray(val)) val.forEach(k => add(v, k));
        else if (val && typeof val === 'object') Object.keys(val).forEach(k => add(v, k, val[k]));
      });
    }
    const vs = j.voices || {};
    (Array.isArray(vs) ? vs : Object.keys(vs).map(id => Object.assign({ id }, vs[id]))).forEach(v => {
      if (v && v.id) g[v.id] = String(v.g || v.gender || '')[0] || '';
    });
    if (by.f && !g.f) g.f = 'f';
    if (by.m && !g.m) g.m = 'm';
    return { by, dur, g, who: j.who || j.cast || {}, ext: j.ext || 'ogg' };
  }

  // Node 环境只导出纯工具，不碰 DOM
  if (typeof window === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = { clipKey, tile, parseVoiceIndex };
    return;
  }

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
  // 加了文件写在这里（排在 home 前面）；公开版的开场（§2.1）也在 errand.js 里：第 1 节的「去用一下」就是开场
  // 试炼的题库一门课一份，只插正在学的那一门（没有核对过的那一份，EchoLegend 不会开岛）
  const BANK = (() => { try { const P = window.EchoPacks, l = (P && P.on && P.course ? P.course() : localStorage.getItem('echo-course')) || 'en'; return ['es', 'ja', 'zh'].includes(l) ? l : 'en'; } catch (e) { return 'en'; } })();
  const FILES = ['units', 'know', 'course', 'mean', 'match', 'dialog', 'plan', 'strings', 'strings-lesson', 'kite', 'stage', 'steps', 'lesson', 'minute', 'start', 'trial', 'trial/mean', 'trial/' + BANK, 'trial-ui', 'bridge', 'errand', 'home'];
  if (document.readyState === 'loading') document.write('<link rel="stylesheet" href="teach/teach.css">' + FILES.map(f => '<script src="teach/' + f + '.js"></' + 'script>').join(''));

  const DAY = 86400000, BUNDLED = ['es', 'ja', 'zh'];
  const $ = s => document.querySelector(s);
  const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 存不了就算了 */ } return null; };
  const log = (e, where) => { try { if (window.EchoErr) EchoErr.log('app', String((e && (e.stack || e.message)) || e), 'teach:' + where); } catch (x) { /* 忽略 */ } };
  const safe = (f, where, or) => { try { return f(); } catch (e) { log(e, where); return or; } };

  let E = null, C = null, K = null, P = null, W = null, shift = 0, dayNow = null, readyP = null, readyKey = '', job0 = null, fullNoted = false;
  const S = () => (E ? E.S : null);
  const T = () => { const s = S(); if (!s) return {}; if (!s.teach || typeof s.teach !== 'object') s.teach = { v: 1 }; return s.teach; };
  const now = () => Date.now() + shift * DAY;

  // ---------- 壳子的布局样式（只在开关开着、init 跑起来以后插进 <head>，家庭版一点不动）----------
  const SHELL_CSS = [
    'body.te-home{overflow:hidden}',
    'body.te-home #topbar,body.te-home #tabs,body.te-home #mon-go,body.te-home #quests,body.te-home #mon-home,body.te-home #talk-home,body.te-home #quiz-home,body.te-home #home>.foot{display:none!important}',
    'body.te-home #home{position:fixed;inset:0;max-width:none;margin:0;padding:0;overflow:hidden}',
    'body.te-home #home-bars{position:fixed;top:max(8px,env(safe-area-inset-top,0px));left:12px;right:68px;z-index:25;margin:0}',
    '#teach-home{position:fixed;inset:0;width:100%;height:100%;z-index:10}',
    '#teach{position:fixed;inset:0;width:100%;height:100%;z-index:16}',
    '#teach-start{position:fixed;inset:0;width:100%;height:100%;z-index:35}',
    '.te .te-sh-bg{position:absolute;inset:0;z-index:0;pointer-events:none;background:linear-gradient(180deg,#7ec3ec 0%,#b7e2f7 44%,#d8f1fa 58%,#66b0d6 61%,#4d98c2 78%,#78b7cf 100%)}',
    '.te .te-sh-bg.eve{background:linear-gradient(180deg,#7c8fc4 0%,#d9a896 42%,#f7cf9c 62%,#7ca0be 72%,#5c81a6 100%)}',
    '.te .te-sh-bg.gate{background:linear-gradient(180deg,#82c5ee 0%,#bee7fa 45%,#a5d68a 58%,#73b660 72%,#d6c294 100%)}',
    '.te .te-sh-bg.gate.eve{background:linear-gradient(180deg,#7384bc 0%,#d8a391 38%,#f7ca93 56%,#80a46f 70%,#c9af83 100%)}',
    '.te .te-sh-me{grid-column:3;justify-self:end;position:relative;width:48px;height:48px;display:grid;place-items:center}',
    '.te .te-sh-me::before{content:"";position:absolute;inset:2px;border-radius:50%;background:var(--paper);border:2px solid var(--line);box-shadow:0 3px 0 rgba(59,42,32,.32)}',
    '.te .te-sh-me svg,.te .te-sh-me img{position:relative;width:24px;height:24px;border-radius:50%;object-fit:cover}',
    '.te .te-sh-me img{width:40px;height:40px}',
    '.te .te-sh-me:active{transform:translateY(2px)}',
    '.te .te-sh-ask{position:relative;z-index:8;text-align:center;padding:0 var(--pad);width:100%;max-width:620px;margin:0 auto}',
    '.te .te-sh-ask h1{font-family:var(--te-ft);font-weight:800;font-size:calc(27px * var(--z));line-height:1.18;color:var(--ink);text-wrap:balance}',
    '.te.te-s .te-sh-ask h1{font-size:calc(23px * var(--z))}',
    '.te.te-l .te-sh-ask h1{font-size:calc(36px * var(--z))}',
    '.te .te-sh-four{position:relative;z-index:7;display:grid;grid-template-columns:1fr 1fr;gap:44px 6px;width:100%;max-width:560px;padding:6px 4px 0;justify-items:center;align-items:start}',
    '.te .te-sh-four .te-sh-k1{margin-top:20px}.te .te-sh-four .te-sh-k2{margin-top:2px}.te .te-sh-four .te-sh-k3{margin-top:14px}',
    '.te.te-s .te-sh-four{gap:6px 4px;padding-top:2px}.te.te-s .te-sh-four .te-sh-k1{margin-top:10px}.te.te-s .te-sh-four .te-sh-k2{margin-top:0}.te.te-s .te-sh-four .te-sh-k3{margin-top:8px}',
    '.te.te-l .te-sh-four{max-width:660px;gap:24px 18px;padding-top:20px}',
    '.te.te-w .te-sh-four{gap:4px 8px;padding-top:0}.te.te-w .te-sh-four .te-sh-k1{margin-top:6px}.te.te-w .te-sh-four .te-sh-k2{margin-top:0}.te.te-w .te-sh-four .te-sh-k3{margin-top:6px}',
    '.te .te-sh-hub{display:grid;place-items:center;margin-top:-28px;margin-bottom:-4px}',
    '.te.te-s .te-sh-hub{margin-top:-18px;margin-bottom:-6px}',
    '.te.te-w .te-sh-hub{margin-top:0;margin-bottom:0}',
    '.te .te-sh-terms{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 4px;font-size:15px;line-height:1.3;color:var(--ink2);text-align:center}',
    '.te .te-sh-terms button{display:inline-flex;align-items:center;justify-content:center;min-width:48px;min-height:48px;padding:0 6px;margin:-10px 0;font-weight:800;color:var(--ink);text-decoration:underline;text-underline-offset:3px}',
    '.te .te-sh-list{display:flex;flex-direction:column;gap:10px;width:100%}',
    '.te.te-s .te-sh-list{gap:8px}',
    '.te .te-sh-list .te-tag{width:100%;min-height:56px}',
    '.te.te-s .te-sh-list .te-tag{min-height:50px}',
    '.te .te-sh-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%}',
    '.te .te-sh-grid .te-chip{width:100%;min-height:52px;justify-content:center;text-align:center}',
    '.te .te-sh-have{display:flex;flex-direction:column;align-items:center;gap:2px;width:100%;text-align:center}',
    '.te .te-sh-have .te-train{height:34px}',
    '.te .te-sh-nums{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 10px;font-size:calc(16px * var(--z));font-weight:800;color:var(--ink2);text-align:center;text-wrap:balance}',   // 两行时上下差不多长，不让「的。」一个字掉到第二行
    '.te .te-sh-nums b{color:var(--ink)}',
    '.te .te-sh-stat{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:100%;background:var(--paper);border:2px solid var(--line);border-radius:14px;padding:10px 6px;box-shadow:0 3px 0 rgba(59,42,32,.22);text-align:center}',
    '.te .te-sh-stat small{display:block;font-size:13px;line-height:1.25;margin-top:4px;text-wrap:balance;overflow-wrap:anywhere}',
    '.te .te-sh-stat .alone{grid-column:1/-1;border-top:1px dashed var(--line);padding-top:6px}',
    '.te .te-sh-stat b{display:block;font-family:var(--te-ft);font-size:calc(24px * var(--z));line-height:1.1;color:var(--ink)}',
    '.te .te-sh-stat span{display:block;font-size:13.5px;font-weight:800;color:var(--ink2);margin-top:2px;line-height:1.2;text-wrap:balance}',
    '.te .te-sh-me-row{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:7px 14px;background:var(--paper);border:2px solid var(--line);border-radius:13px;box-shadow:0 3px 0 rgba(59,42,32,.24);text-align:start}',
    '.te.te-s .te-sh-me-row,.te.te-w .te-sh-me-row{min-height:48px;padding:6px 12px}',
    '.te .te-sh-me-row:active{transform:translateY(2px)}',
    '.te .te-sh-me-row .te-ic{width:24px;height:24px;color:var(--ink);flex:none}',
    '.te .te-sh-me-row .lbl{flex:1 1 auto;min-width:0;font-size:calc(17px * var(--z));font-weight:800;color:var(--ink)}',
    '.te .te-sh-me-row .lbl small{display:block;font-size:14.5px;font-weight:700;color:var(--ink2)}',
    '.te .te-sh-me-row .val{flex:none;font-size:15.5px;font-weight:800;color:var(--thread-d);max-width:44%;text-align:end;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.te .te-sh-me-row.on .val{color:#2c6428}',
    '.te .te-sh-card{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:8px 12px;background:var(--kraft2);border:2px solid var(--line);border-radius:13px;box-shadow:0 3px 0 rgba(59,42,32,.22)}',
    '.te .te-sh-card span{font-size:15.5px;font-weight:800;color:var(--ink);flex:1 1 auto;min-width:0}',
    '.te .te-sh-card .acts{display:flex;gap:8px;flex:none}',
    '.te .te-sh-card .te-chip{min-height:48px;padding:4px 12px;font-size:15.5px}',
    '.te .te-sh-scroll{display:flex;flex-direction:column;gap:10px;width:100%;max-height:54vh;overflow-y:auto;padding-bottom:4px;overscroll-behavior:contain}',
    '.te.te-w .te-sh-scroll{max-height:58vh}',
    '.te .te-sh-sec{font-size:15px;font-weight:800;color:var(--ink2);text-align:start;width:100%;padding-inline:4px;margin-top:4px}',
    '.te .te-sh-home-sky{justify-content:flex-start;padding-top:2px;gap:8px}',
    '.te.te-s .te-sh-home-sky{gap:4px;padding-top:0}',
    // 横屏：风筝和牌子贴着天的上沿，下面留给站着的人（放在中间会压着人的脸，人只好缩成一小个躲到底下）
    '.te.te-w .te-sky.te-sh-home-sky{justify-content:flex-start;padding-top:6px}',
    // 横屏小手机（667 宽）右边一栏窄：中文按钮别从词中间断开（「接着／上」「去冒／险」），时间那一小段整个换到下一行
    '.te.te-w.te-s .te-sh-home .te-go{padding-inline:36px}.te.te-w.te-s .te-sh-home .te-go .tx{display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;column-gap:6px}.te.te-w.te-s .te-sh-home .te-go small{margin-inline-start:0}.te.te-w.te-s .te-sh-home :is(.te-go .tx,.te-chip .tx){word-break:keep-all}.te.te-w.te-s .te-sh-home .te-row > .te-chip{padding-inline:8px;gap:5px;font-size:calc(14.5px * var(--z))}',
  ].join('\n');

  function ensureShellCss() {
    if ($('#te-shell-css')) return;
    const st = document.createElement('style');
    st.id = 'te-shell-css';
    st.textContent = SHELL_CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // ---------- 语言 ----------
  // 意思用哪门语言：存档里单独选过的 → 界面语言 → 都不能配（学中文、界面是中文）就用英语
  const pairOk = (l, m) => !!(window.TeachMean && TeachMean.pair(l, m));
  function meanLang() {
    const s = S(), ui = window.EchoI18n ? EchoI18n.lang() : 'en', l = M.lang;
    return [s && s.settings.mean, ui, 'en', 'es'].find(m => m && pairOk(l, m)) || 'en';
  }

  // ---------- 课文 ----------
  // 装好这门课和它的意思，建好 C / K / P / M；课程或意思语言变了就重装，不沿用读档前的旧缓存
  function load(l, m) {
    return TeachCourse.load(l).then(c => {
      C = c;
      return Promise.all([
        TeachCourse.loadMean(l, 'en').catch(() => null),
        m === 'en' ? null : TeachCourse.loadMean(l, m).catch(e => { log(e, 'mean'); return null; }),
      ]);
    }).then(() => {
      W = TeachMean.create({ course: C, lang: m });
      if (!K) K = TeachKnow.create(() => T(), { now, uses: id => C.uses(id) });
      P = TeachPlan.create({ course: C, know: K, mean: W });
      K.data();
      return M;
    });
  }
  function ready() {
    const l = M.lang, m = meanLang(), key = l + '|' + m;
    if (readyP && readyKey === key) return readyP;
    readyKey = key;
    readyP = load(l, m).catch(e => { log(e, 'load'); if (readyKey === key) { readyP = null; readyKey = ''; } throw e; });
    return readyP;
  }

  // ---------- 声音：课里的录音 → 老的那条路（课程包、云端、手机自带的）----------
  let VO = null, voP = null, voLang = '';
  let TM = null, tmP = null, tmLang = '';
  function voIndex() {
    const l = M.lang;
    if (voP && voLang === l) return voP;
    voLang = l; VO = null;
    if (location.protocol === 'file:') return (voP = Promise.resolve(null));
    voP = fetch('assets/teach/voice/' + l + '/index.json').then(r => (r.ok ? r.json() : null)).then(j => {
      VO = parseVoiceIndex(j);
    }).catch(() => null).then(() => { farP = far(l); return VO; });   // 不等它：安装包里的录音用不着那个库（有的 WebKit 第一次开库 6 秒都不回话）
    return voP;
  }
  // 第 2 座岛起的录音（teach/units.js）：下好的那几座并进来。VO.far：'声音/键' → 岛号；VO.tm：时间点
  let farP = null;
  function far(l) {
    const TU = window.TeachUnits; if (!TU || !TU.on) return Promise.resolve();
    return TU.load(l).then(us => {
      if (l !== voLang || (!us.length && !VO)) return;
      if (!VO) VO = parseVoiceIndex({ keys: {} });
      // 只撤下先前下载的索引，避免换版后还用已删除的声音或旧时间点。
      for (const key of Object.keys(VO.far || {})) {
        const i = key.indexOf('/'), v = key.slice(0, i), k = key.slice(i + 1);
        VO.by[v].delete(k); delete VO.dur[v][k];
      }
      VO.far = {}; VO.tm = {};
      us.forEach(u => Object.keys(u.dur).forEach(v => {
        const s = VO.by[v] = VO.by[v] || new Set(), d = VO.dur[v] = VO.dur[v] || {}, t = VO.tm[v] = VO.tm[v] || {};
        Object.keys(u.dur[v]).forEach(k => { if (s.has(k) && !VO.far[v + '/' + k]) return; s.add(k); d[k] = u.dur[v][k]; VO.far[v + '/' + k] = u.z; if (u.time[v] && u.time[v][k]) t[k] = u.time[v][k]; });
        if (v === 'f' || v === 'm') VO.g[v] = v;
      }));
    }).catch(() => null);
  }
  // 现在在第几座岛上课（open 记的）：第 2 座岛起，岛民的声音编号后面带岛号（lucy6 和第 1 座岛的 lucy 不是一个人）
  let unitZ = 0;
  const whoV = (who, a) => (who ? [who + unitZ, who].concat(a.filter(v => v.replace(/\d+$/, '') === who)).find(v => a.includes(v)) || '' : '');
  // 快到哪座岛就先下到哪座：正在上的这座的下一座。这一版课程里没有的岛不下（新的岛的录音可能已经放到网上了）
  function wantUnits(z) {
    const TU = window.TeachUnits; if (!TU || !TU.on || !C || !(z >= 1) || !dlOk()) return;
    const to = Math.min(z + 1, Math.max(...C.units.map(u => u.z)));
    if (to >= 2) TU.want(M.lang, to, z);
  }
  // 后面几座岛的录音能不能下：在「下载这座岛的声音？」那一页答过的照答的（T.dl：1 下载，0 先不用）；没答过的，同意过 AI 条款就能下。
  // 录音是回声岛自己服务器上的普通文件，和 AI 没关系，所以另外问（askDl），不要家长密码；没点下载以前一个请求都不发
  const dlOk = () => { const d = T().dl; return d === 1 || (d !== 0 && !held()); };
  const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
  // 找录音。没找到、又在第 2 座岛以后：下来的那些可能还没从库里读出来，等它一次再找
  const clipOf = (L, q, isTile) => { const h = resolveClip(L, q, isTile); return h.v || unitZ < 2 || !farP ? h : within(farP, 6000).then(() => resolveClip(L, q, isTile)); };
  function timeIndex() {
    const l = M.lang;
    if (tmP && tmLang === l) return tmP;
    tmLang = l; TM = null;
    if (location.protocol === 'file:') return (tmP = Promise.resolve(null));
    tmP = fetch('assets/teach/voice/' + l + '/time.json').then(r => (r.ok ? r.json() : null)).then(j => {
      TM = j && typeof j === 'object' ? j : null;
      return TM;
    }).catch(() => null);
    return tmP;
  }
  // 说的是哪句：编号（回声、句子、自己的词、岛民的话全名）或者现成的 { t, g, v, who }
  function lineOf(x) {
    if (x && typeof x === 'object') return { t: x.t || '', v: x.v || x.t || '', g: x.g, who: x.who };
    const e = C && C.get(String(x));
    return e && e.t ? { t: e.t, v: e.v || e.t, g: '', who: e.who } : { t: '', v: '' };
  }
  const sexOf = who => {
    const w = String(who).replace(/\d+$/, ''), us = C ? C.units.filter(x => x.cast && x.cast[w]) : [], u = us.find(x => x.z === unitZ) || us[0]; who = w;
    return u ? u.cast[who].g || 'm' : 'm';
  };
  function voicesForKey(k) { return VO && k ? Object.keys(VO.by).filter(x => VO.by[x].has(k)) : []; }
  function pickVoice(k, o) {
    const a = voicesForKey(k); if (!a.length) return '';
    if (o.voice && a.includes(o.voice)) return o.voice;
    const own = whoV(o.who, a); if (own) return own;
    const mapped = o.who && VO.who[o.who];
    if (mapped && a.includes(mapped)) return mapped;
    const g = o.g || (o.who ? sexOf(o.who) : '');
    if (g && a.includes(g)) return g;
    if (g) { const m = a.find(x => (VO.g[x] || sexOf(x)) === g); if (m) return m; }
    if (a.includes('f')) return 'f';
    if (a.includes('m')) return 'm';
    return a[0];
  }
  // 找对应录音的 (声音, 键, 实际文字)：支持 tile 去首尾标点，也自动兜底查一次
  function resolveClip(L, q, isTile) {
    if (!VO || !L.v) return { v: '', k: '', text: L.v };
    const raw = L.v, stripped = tile(raw);
    const list = isTile ? (stripped ? [stripped, raw] : [raw]) : (stripped && stripped !== raw ? [raw, stripped] : [raw]);
    for (let i = 0; i < list.length; i++) {
      const k = clipKey(list[i]);
      const v = pickVoice(k, q);
      if (v) return { v, k, text: list[i] };
    }
    return { v: '', k: clipKey(list[0]), text: list[0] };
  }
  let sayN = 0;
  function sayOne(x, o, n) {
    const L = lineOf(x); if (!L.v) return Promise.resolve(false);
    const q = { voice: o.voice, who: o.who || L.who, g: o.g || (/^[fm]$/.test(L.g || '') ? L.g : '') };
    const rate = o.rate || (o.slow ? .62 : 0);
    return voIndex().then(() => clipOf(L, q, !!o.tile)).then(hit => {
      if (n !== sayN) return o.raw ? 'cut' : false;
      const g = q.g || (q.who ? sexOf(q.who) : '') || undefined;
      const old = () => E.say(L.v || L.t, rate || undefined, g, true);
      const z = hit.v && VO.far && VO.far[hit.v + '/' + hit.k];
      const p = z ? TeachUnits.url(M.lang, z, hit.v, hit.k).then(u => (n !== sayN ? 'cut' : u ? E.sayFile(u, L.v || L.t, rate, old) : old()))
        : hit.v ? E.sayFile('assets/teach/voice/' + M.lang + '/' + hit.v + '/' + hit.k + '.' + VO.ext, L.v || L.t, rate, old) : old();
      return Promise.resolve(p).then(r => (o.raw ? r : n === sayN && r !== false));   // false：一点声音都没放出来（game.js 的 silent）——上课的那几步靠它把字亮出来
    });
  }
  function say(x, o) {
    o = o || {}; if (!E) return Promise.resolve(false);
    const n = ++sayN;
    // 支持 TeachDialog 的多段 voice（带 {COUNTRY} 的岛民两段话）
    const segs = Array.isArray(x) ? x : (x && typeof x === 'object' && Array.isArray(x.voice) && x.voice.length ? x.voice : null);
    if (segs) {
      const baseWho = (x && !Array.isArray(x) && x.who) || o.who;
      let chain = Promise.resolve(true);
      segs.forEach(seg => {
        chain = chain.then(ok => {
          if (n !== sayN) return false;
          const item = typeof seg === 'string' ? { t: seg, who: baseWho } : Object.assign({ who: baseWho }, seg);
          return sayOne(item, o, n).then(r => ok && r);   // 前一段没放出声音，后一段照样念
        });
      });
      return chain;
    }
    return sayOne(x, o, n);
  }
  // 字/拍时间点（毫秒，1 倍速，来自 assets/teach/voice/<lang>/time.json × 10）
  function time(x, o) {
    o = o || {};
    const L = lineOf(x); if (!L.v) return Promise.resolve(null);
    const q = { voice: o.voice, who: o.who || L.who, g: o.g || (/^[fm]$/.test(L.g || '') ? L.g : '') };
    return Promise.all([voIndex(), timeIndex()]).then(() => clipOf(L, q, !!o.tile)).then(hit => {
      const F = (VO && VO.tm) || null; if (!TM && !F) return null;
      const at = (v, k) => (F && F[v] && F[v][k]) || (TM && TM[v] && TM[v][k]);
      let arr = hit.v && at(hit.v, hit.k);
      if (!Array.isArray(arr)) {
        const k = hit.k;
        const cand = [q.voice, q.who && q.who + unitZ, q.who, 'f', 'm'].filter(Boolean);
        for (let i = 0; i < cand.length && !Array.isArray(arr); i++) arr = at(cand[i], k);
      }
      return Array.isArray(arr) ? arr.map(cs => Math.round(Number(cs) * 10)) : null;
    }).catch(() => null);
  }
  function voices(x) {
    const L = lineOf(x);
    const k = L.v ? clipKey(L.v) : '';
    const a = k ? voicesForKey(k) : [];
    const f = a.includes('f') ? 'f' : a.find(v => (VO && VO.g[v]) === 'f');
    const m = a.includes('m') ? 'm' : a.find(v => (VO && VO.g[v]) === 'm');
    const two = f && m ? [f, m] : a.length ? a.slice(0, 2) : ['f', 'm'];
    const whoOf = v => {
      const mapped = Object.keys((VO && VO.who) || {}).find(w => VO.who[w] === v);
      if (mapped) return mapped;
      if (v === 'f') return 'rosa';
      if (v === 'm') return 'costa';
      const w = String(v).replace(/\d+$/, ''); return C && C.units.some(u => u.cast && u.cast[w]) ? w : '';
    };
    return two.map(v => {
      const w = whoOf(v);
      const g = (VO && VO.g[v]) || (v === 'f' || v === 'm' ? v : (w ? sexOf(w) : 'f'));
      return { voice: v, who: w, g, name: w ? M.name(w) : '' };
    });
  }
  const hush = () => { sayN++; if (E) safe(() => E.stopSay(), 'hush'); };

  // ---------- 照手机地区猜国家（§2：国家先猜好，点一下就能换）----------
  const CC_MAP = {
    CN: 'china', HK: 'hong-kong', TW: 'taiwan', JP: 'japan', KR: 'korea', VN: 'vietnam', TH: 'thailand',
    ID: 'indonesia', PH: 'philippines', MY: 'malaysia', SG: 'singapore', IN: 'india', PK: 'pakistan',
    NP: 'nepal', AU: 'australia', NZ: 'new-zealand', US: 'usa', CA: 'canada', MX: 'mexico', CO: 'colombia',
    PE: 'peru', CL: 'chile', AR: 'argentina', BR: 'brazil', ES: 'spain', PT: 'portugal', FR: 'france',
    IT: 'italy', DE: 'germany', GB: 'uk', UK: 'uk', NL: 'netherlands', PL: 'poland', UA: 'ukraine',
    RU: 'russia', TR: 'turkey', EG: 'egypt', SA: 'saudi-arabia', IR: 'iran', NG: 'nigeria', ZA: 'south-africa',
  };
  const TZ_MAP = {
    'Asia/Shanghai': 'china', 'Asia/Chongqing': 'china', 'Asia/Hong_Kong': 'hong-kong', 'Asia/Taipei': 'taiwan',
    'Asia/Tokyo': 'japan', 'Asia/Seoul': 'korea', 'Asia/Ho_Chi_Minh': 'vietnam', 'Asia/Bangkok': 'thailand',
    'Asia/Jakarta': 'indonesia', 'Asia/Manila': 'philippines', 'Asia/Kuala_Lumpur': 'malaysia', 'Asia/Singapore': 'singapore',
    'Asia/Kolkata': 'india', 'Asia/Karachi': 'pakistan', 'Asia/Kathmandu': 'nepal', 'Australia/': 'australia',
    'Pacific/Auckland': 'new-zealand', 'America/Sao_Paulo': 'brazil', 'America/Mexico_City': 'mexico',
    'America/Bogota': 'colombia', 'America/Lima': 'peru', 'America/Santiago': 'chile', 'America/Argentina/': 'argentina',
    'America/Toronto': 'canada', 'America/Vancouver': 'canada', 'America/New_York': 'usa', 'America/Los_Angeles': 'usa',
    'America/Chicago': 'usa', 'Europe/Madrid': 'spain', 'Europe/Lisbon': 'portugal', 'Europe/Paris': 'france',
    'Europe/Rome': 'italy', 'Europe/Berlin': 'germany', 'Europe/London': 'uk', 'Europe/Amsterdam': 'netherlands',
    'Europe/Warsaw': 'poland', 'Europe/Kyiv': 'ukraine', 'Europe/Moscow': 'russia', 'Europe/Istanbul': 'turkey',
    'Africa/Cairo': 'egypt', 'Asia/Riyadh': 'saudi-arabia', 'Asia/Tehran': 'iran', 'Africa/Lagos': 'nigeria',
    'Africa/Johannesburg': 'south-africa',
  };
  function guessCountry() {
    const o = own();
    if (o.COUNTRY) return o.COUNTRY;
    let id = '';
    try {
      const list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
      for (let i = 0; i < list.length && !id; i++) {
        const m = /-([A-Za-z]{2})\b/.exec(String(list[i] || '').replace(/_/g, '-'));
        if (m && CC_MAP[m[1].toUpperCase()]) id = CC_MAP[m[1].toUpperCase()];
      }
      if (!id && typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        const k = Object.keys(TZ_MAP).find(p => (p.endsWith('/') ? tz.startsWith(p) : tz === p));
        if (k) id = TZ_MAP[k];
      }
    } catch (e) { /* 猜不到就不填 */ }
    if (!id) return '';
    const full = 'country.' + id;
    if (C && !(C.own('country') || {})[full]) return '';
    o.COUNTRY = full;
    return full;
  }

  // ---------- 挂 TeachStage（未就绪或少图时柔和退回渐变背景，不报错）----------
  function mountStage(el, K, opts) {
    opts = opts || {};
    let st = null, bg = null;
    if (window.TeachStage && typeof TeachStage.create === 'function') {
      try {
        const dune = K && K.view ? K.view().dune.h : 0;
        const look = who => { const u = C && C.units.find(x => x.cast && x.cast[who]); return u ? u.cast[who].look : ''; };
        st = TeachStage.create(el, Object.assign({ sand: false, dune, look }, opts));
      } catch (e) { st = null; }
    }
    // 舞台自己有天空底色；只有舞台没起来时才垫一张渐变（两张一起放，这张会把舞台盖住）
    if (!st) {
      bg = document.createElement('div');
      bg.className = 'te-sh-bg' + (opts.place === 'gate' ? ' gate' : '') + (opts.light === 'eve' ? ' eve' : '');
      el.insertBefore(bg, el.firstChild);
    }
    return {
      st,
      bg,
      sync: () => { if (st && st.dune && K && K.view) safe(() => st.dune(K.view().dune.h), 'stage'); },
      destroy: () => { if (st && st.destroy) safe(() => st.destroy(), 'stage'); if (bg && bg.parentNode) bg.remove(); },
    };
  }

  // ---------- 耳朵：这台手机现在能怎么听 ----------
  let micNo = false, earsAsk = 0;
  function ears() {
    if (M.T.hear) return { kind: 'sr', sr: true };
    const A = window.EchoTalk, st = A && A.speechState ? safe(() => A.speechState(), 'ears', {}) || {} : {};
    if (micNo || /^(denied|blocked)$/.test(st.mic || '')) return { kind: 'none', sr: false };
    if (A && A.localSR && A.localSR()) return { kind: st.preparing ? 'level' : 'sr', sr: !st.preparing };
    // 手机自己现在认不了：每道题以前（最多 3 秒一次）再问一次原生，模型下好了下一句就打分（§2「每道说的题以前再看一次」）。
    // 以前只在打开 App、切回前台时问：第一次学这门语言、模型在后台下的人，这一次打开 App 一直都不打分（2026-12-18，§15 第 1 条巴西人那个测试查出来的）
    if (A && A.speechRefresh && Date.now() - earsAsk > 3000) { earsAsk = Date.now(); safe(() => { const p = A.speechRefresh(); if (p && p.catch) p.catch(() => { }); }, 'ears'); }
    // 这门语言的模型手机还在下（原生 speechState 的 preparing）：这一句只听有没有声音，不打分
    if (st.preparing && st.onDevice === false) return { kind: 'level', sr: false };
    // 登录过、自己同意过、这里开着的：走服务器的识别（安卓、手机自己认不了的）。孩子没有
    if (cloudEars()) return { kind: 'sr', sr: true, cloud: true };
    return { kind: 'self', sr: false };
  }
  function cloudEars() {
    const a = window.EchoAccount;
    if (!E || !window.EchoCloud || !EchoCloud.on || !a || !a.signed || !a.signed() || navigator.onLine === false || (a.shut && a.shut('asr'))) return false;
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
  // job：TeachPlan 给的那种，或者第几节（'0.2'）；o = { first, done, quit, hooks, onDone(go, sum) }（后两个是「去用一下」给的，teach/errand.js）
  // 要先问、先等录音的时候（第 2 座岛起），同一节又点一次给的是同一个；换了别的一节、离开了这一屏，前一个就不开了（返回 false，不把人拉回来）
  let OP = null;   // 正在打开的：{ key, scr 等的时候在哪一屏, dead 为什么不开了, shut 收掉盖着的那一页, p }
  const jobKey = j => (j && typeof j === 'object' ? [j.kind, j.unit, j.lesson, j.part, j.talk].join('|') : String(j || ''));
  function open(job, o) {
    o = o || {};
    const key = jobKey(job);
    if (OP && OP.key === key && !OP.dead && (!OP.scr || OP.scr === E.RT.scr)) return OP.p;
    if (OP) quitOpen('other');
    const op = OP = { key, scr: '', dead: '', shut: null, p: null };
    return (op.p = ready().then(() => {
      if (op.dead) return false;
      if (!job) job = P.today();
      if (typeof job === 'string') job = jobOf(job);
      if (!job || job.kind === 'done' || job.kind === 'end') { home(true); return false; }
      return unitVoice(job.unit, op).then(() => {
        if (op.scr && op.scr !== E.RT.scr) op.dead = op.dead || 'left';
        if (op.dead) { if (op.dead === 'back') home(true); return false; }
        unitZ = job.unit || 0;
        return go(job, o);
      });
    }).catch(e => { log(e, 'open'); if (E) { E.toast(M.t('err')); home(true); } return false; }).then(r => { if (OP === op) OP = null; return r; }));
  }
  function quitOpen(why) { const op = OP; if (!op || op.dead) return; op.dead = why; if (op.shut) op.shut(); }
  // 第 2 座岛起：录音还没下好就先问能不能下（只问一次）、最多等 8 秒；下不到照样上课（没有录音的句子照原来的路念）
  function unitVoice(z, op) {
    const TU = window.TeachUnits;
    if (!TU || !TU.on || !(z >= 2)) { wantUnits(z); return Promise.resolve(); }
    op.scr = E.RT.scr;   // 从这儿起就算在等：库开得慢的时候离开了，也不拉回来
    const l = M.lang; let left = 8000;   // 读库、下载、并进来一共最多等这么久（人看那一页的时间不算）
    const clock = f => { const t0 = performance.now(); return within(f(), left).then(() => { left = Math.max(0, left - (performance.now() - t0)); }); };
    return clock(() => TU.load(l)).then(() => {
      if (op.dead || !TU.ok(l) || TU.have(l, z)) return null;   // 库打不开：下了也没地方放，不问也不等
      const watch = setInterval(() => { if (OP === op && E.RT.scr !== op.scr) quitOpen('left'); }, 250);
      const ask = !dlOk() && T().dl === undefined && navigator.onLine !== false ? askDl(op) : Promise.resolve();
      return ask.then(() => { if (op.dead || !dlOk()) return null; wantUnits(z); const t0 = performance.now(); return waitDl(op, TU.ready(l, z, left)).then(() => { left = Math.max(0, left - (performance.now() - t0)); }); }).then(() => clearInterval(watch));
    }).then(() => { if (op.dead) return null; wantUnits(z); return clock(() => voIndex().then(() => (farP = far(l)))); });
  }
  // 盖在现在这一屏上面的一小页（要问、要等的时候）
  function coverSheet(cfg, notes, more) {
    const wrap = document.createElement('div'); wrap.className = 'te te-dl'; wrap.style.cssText = 'position:fixed;inset:0;z-index:45';
    document.body.appendChild(wrap);
    const km = TeachKite.mount(wrap, { lang: M.lang, mean: M.ui });
    const sh = km.sheet(Object.assign({}, cfg, { closeLabel: M.t('back'), onClose: () => { safe(() => km.destroy(), 'cover'); wrap.remove(); cfg.onClose(); } }));
    const box = sh.el.querySelector('.te-in');
    if (notes) box.insertBefore(km.note(notes), box.querySelector('.rows'));
    if (more) box.appendChild(km.plain({ t: more.t, onTap: () => { more.onTap(); sh.close(); } }));
    // 小手机上字多放不下（日语、印尼语）：字和间距一级一级收紧（teach.css 的 .fit1–.fit3），「先不用」不能藏在底下
    for (const c of ['fit1', 'fit2', 'fit3']) { if (box.scrollHeight <= box.clientHeight + 1) break; box.classList.remove('fit1', 'fit2'); box.classList.add(c); }
    return sh;
  }
  // 「下载这座岛的声音？」：多大、从哪儿来、不发出去什么。点了「下载」「先不用」才算答过；按返回、点旁边是不开这一节了，下次再问
  // 只认第一下：那一页收起来要 0.18 秒，边收边往下滑，手快连点两下「先不用」，第二下会落在上面的「下载」上
  function askDl(op) {
    return new Promise(res => {
      let ans = null;
      const sh = coverSheet({
        title: M.t('voice.ask'), go: { t: M.t('voice.ask.go'), onTap: () => { if (ans === null) ans = 1; } },
        onClose: () => { op.shut = null; if (ans === null) op.dead = op.dead || 'back'; else if (!op.dead) { T().dl = ans; M.save(); } res(); },
      }, M.t('voice.ask.p'), { t: M.t('skip'), onTap: () => { if (ans === null) ans = 0; } });
      op.shut = () => sh.close();
    });
  }
  // 等着：0.4 秒还没好就盖一页（一直在，不是闪一下的小条），可以不等、先上课
  function waitDl(op, p) {
    return new Promise(res => {
      let sh = null, over = false, go = false;
      const end = () => { if (over) return; over = true; clearTimeout(tm); op.shut = null; if (sh) sh.close(); else res(); };
      const tm = setTimeout(() => {
        sh = coverSheet({ title: M.t('voice.get'), go: { t: M.t('voice.skip'), onTap: () => { go = true; } },
          onClose: () => { if (!over && !go) op.dead = op.dead || 'back'; over = true; op.shut = null; res(); } });
      }, 400);
      op.shut = end;
      p.then(end, end);
    });
  }
  // 首页那一行小字「下载岛上的声音」（teach/home.js；点了连前面缺的几座也会补上，所以写的是每座多大）：说过先不用、这座岛又还没有的才摆
  function voiceAsk(z) {
    const TU = window.TeachUnits;
    if (!TU || !TU.on || !(z >= 2) || T().dl !== 0) return Promise.resolve(false);
    return TU.load(M.lang).then(() => TU.ok(M.lang) && !TU.have(M.lang, z));
  }
  function voiceGet(z) {
    if (navigator.onLine === false) { E.toast(M.t('voice.no')); return Promise.resolve(false); }
    T().dl = 1; M.save(); wantUnits(z); E.toast(M.t('voice.get'));
    return TeachUnits.ready(M.lang, z, 120000).then(ok => { E.toast(M.t(ok ? 'voice.ok' : 'voice.no')); return ok; });
  }
  function go(job, o) {
    return Promise.resolve().then(() => {
      hush(); if (window.TeachHome) TeachHome.stop();
      const box = root(); box.innerHTML = '';
      E.RT.oldHome = false; job0 = job;
      E.show('teach');
      M.firstVoice = !!o.first;
      const end = (sum, go) => {
        if (!job.probe) afterLesson(sum);   // 试聊还在找起点，不能算今天已经上了一节
        if (o.onDone) { o.onDone(go, sum); return; }
        const back = () => { if (o.done) o.done(sum); else home(true); };
        if (go === 'use') { errand(sum && sum.lesson, back); return; }
        if (go === 'more') { const t = P.today(); open(t.kind === 'lesson' ? t : t.more || t); return; }
        back();
        if (go === 'sign') ensureAdult('cloud', () => M.renderHome());
      };
      if (!lesson().open) { log('TeachLesson.open missing', 'open'); home(true); return false; }
      lesson().open(job, { E, el: box, root: box, first: !!o.first, hooks: o.hooks || null, run: o.run || undefined, onEnd: end, onQuit: () => { M.save(); if (o.quit) o.quit(); else home(true); } });
      return true;
    });
  }
  // 「一分钟说说你自己」（teach/minute.js）：o = { z 哪座岛以后的那一次 } 去说 | { view: true } 听以前的。借上课的壳子，出题的是它自己的 run；
  // 不算一节课：不改今天该上什么、不记进度、停在一半也不留
  function minute(o) {
    if (OP) quitOpen('other');
    return ready().then(() => {
      if (!window.TeachMinute || busy()) return false;
      unitZ = 0;   // 每次都是同一个人、同一个声音问
      const run = TeachMinute.run(Object.assign({ lang: M.lang }, o));
      return go(run.info().job, { run });
    }).catch(e => { log(e, 'minute'); if (E) { E.toast(M.t('err')); home(true); } return false; });
  }
  // 指定第几节（「以前的」重上一遍、练习用）：没上过的照今天那一节的排法
  function jobOf(id) {
    const l = C.lesson(id); if (!l) return null;
    const t = P.today(); if (t.lesson === id && t.kind === 'lesson') return t;
    return { kind: 'lesson', lesson: l.id, unit: l.z, part: 'all', talk: l.talk, who: l.who || (C.get(l.talk) || {}).who, min: P.minutes('all'), also: [] };
  }
  // 「去用一下」（teach/errand.js）：能在大地图上演就去大地图，不能就在上课的画面里演
  function errand(les, done) {
    return ready().then(() => {
      const l = C.lesson(les), u = l && C.get(l.use); if (l) { unitZ = l.z; wantUnits(unitZ); }
      if (!u || !window.TeachErrand) { if (done) done(); else home(true); return false; }
      return TeachErrand.run(l.id, { done: done ? () => done() : null });
    });
  }
  // 上完一节：存好、算今天来过（连续天数给神兽「天天芽」用）、孩子多换 10 分钟、登记进老的读音表
  function afterLesson(sum) {
    const t = T();
    if (sum && (sum.kind === 'lesson' || sum.kind === 'use' || sum.kind === 'island') && t.step !== 'done') t.step = 'done';
    safe(() => E.markToday(), 'mark');
    if (sum && sum.kind === 'lesson') safe(() => { const L = E.dayLog(); L.pract = (L.pract || 0) + 1; }, 'pract');
    // 家长开了「今天先上一节再冒险」（S.settings.teachGate，bridge.js 的 gate）：上完一节、大聊天都算
    if (sum && (sum.kind === 'lesson' || sum.kind === 'island')) safe(() => { const L = E.dayLog(); L.les = (L.les || 0) + 1; }, 'les');
    if (sum && sum.recall > 0) safe(() => { const L = E.dayLog(); L.recall = (L.recall || 0) + sum.recall; }, 'recall');
    if (sum && sum.lesson && C) { const l = C.lesson(sum.lesson); if (l) contentAdd(l.items.concat(l.lines || [])); }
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
  function stop() { hush(); safe(() => window.TeachMinute && TeachMinute.hush(), 'stop'); safe(() => lesson().stop && lesson().stop(), 'stop'); safe(() => window.TeachErrand && TeachErrand.abort && TeachErrand.abort(), 'stop'); const b = root(); if (b) b.innerHTML = ''; job0 = null; }
  // 返回键：上面盖着的 → 上课 → 以前的练习回到新首页；都没有就给 game.js 自己办
  function back() {
    if (window.EchoWhoUI && EchoWhoUI.back()) return true;   // 「谁来学」「请家长来」那几页盖在最上面
    if (OP && OP.shut) { OP.dead = OP.dead || 'back'; OP.shut(); return true; }   // 正盖着「要不要下」「正在取」：不开这一节了
    if (window.TeachStart && TeachStart.isOpen()) return TeachStart.back();
    if (window.TeachErrand && TeachErrand.back()) return true;   // 大地图上正在「去用一下」
    if (busy()) { if (!(lesson().back && lesson().back())) home(true); return true; }
    if (E && E.RT.scr === 'home' && window.TeachHome && !E.RT.oldHome) return TeachHome.back();
    if (E && E.RT.scr === 'home' && E.RT.oldHome) { E.RT.oldHome = false; E.renderHome(); window.scrollTo(0, 0); return true; }
    return false;
  }

  // ---------- 第一次打开、老存档 ----------
  // 有没有以前玩过的痕迹（公开版试玩的人）
  const past = s => !!(s && (s.xp > 0 || (s.place && s.place.lv >= 0) || (s.stars && Object.keys(s.stars).length) || (s.mon && ((s.mon.team || []).length || (s.mon.box || []).length)) || (s.rev && Object.keys(s.rev.items || {}).length)));
  let startAt = 0;
  function start(o) {
    const t = T(), s = S();
    if (!startAt) startAt = performance.now();
    // 加载时 account.js、packs.js 看到的是还没读进来的空存档（当成没同意，什么都不发）；
    // 存档读进来以后才知道以前同意过：在这里补上同意以后才做的事（账号信息、没下完的课程包、目录）。两边自己只做一次
    if (!held()) wakeCloud();
    // 以前玩过、分不清是谁的（只写着「大人」「自己学」）：先按孩子算，四个选项问一次，答完再回首页（start.js 的 once）
    if (t.step === 'done' && !whoNow()) { counting = false; ready().then(comeIn, () => {}); safe(() => TeachStart.open({ step: 'who', once: 1 }), 'who'); return true; }
    if (t.step === 'done') { counting = false; ready().then(() => { comeIn(); home(); safe(() => { const j = P.today(); unitZ = j.unit || 0; wantUnits(unitZ); }, 'units'); }, () => home()); return true; }
    // 以前玩过、还没有新教学的存档：语言照旧的；谁在学 who.js 从旧存档里认得出就不再问，认不出问一次；复习本里的抄过来一次，只问从哪儿开始
    if (!t.step && past(s)) {
      const w = whoNow(); t.old = 1;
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
  // 现在手机上选的是谁（who.js）；null = 还没答过
  const whoNow = () => (window.EchoWho ? EchoWho.phone() : null);
  // 清空进度：「一分钟说说你自己」在这台手机里的录音也删掉（这门语言的；别的语言的进度没清，录音也留着）。留下自己的名字这些、学过多少、在学的语言、要不要下后面几座岛的录音；别的清掉，回首页，第 1 节准备好
  const freshSave = old => Object.assign(old && old.dl !== undefined ? { dl: old.dl } : {}, { v: 1, own: JSON.parse(JSON.stringify((old && old.own) || {})), know: (old && old.know) || 'none', step: 'done' });
  function wiped(s, was) { s.teach = freshSave(was); if (was && was.own && was.own.name) s.player.name = was.own.name; fields(s); K && safe(() => K.data(), 'wipe'); safe(() => window.TeachMinute && TeachMinute.wipe(M.lang), 'wipe'); }
  // 以前由首次设置和能力检测写的那几格（§2）：不写别的地方会出错。t.know → 存档。
  // 是谁那几格不在这里写：只有 who.js 写（set、sync 的时候每门课的存档一起改）
  function fields(s) {
    s = s || S(); const t = s.teach, lv = { none: 0, some: 1, lots: 2 }[t.know];
    s.settings.track = 'level'; s.seenIntro = true; s.place.lang = M.lang;
    // 级别只用来告诉服务器、让老的对战出得浅一点；以前测过的不动。auto 也写上：「能力检测」里自己调级别是从它算的
    if (lv != null && !(s.place.lv >= 0)) { s.place.lv = lv; s.place.talk = lv; s.place.auto = lv; s.place.adj = 0; }
    // 「零基础」老规矩会自动把朗读放慢到 0.8：课里的录音本来就慢，放慢由他自己在「我的」里开
    if (s.settings.slow == null) s.settings.slow = false;
  }
  // 换一门课：名字这些抄进那门课的存档；谁在学不用抄，打开那门课的时候 who.js 会写（game.js 的 courseGo 叫）。s = 那门课的存档（对象），改了返回 true
  function carry(s) {
    const t = T(), to = s.teach = s.teach && typeof s.teach === 'object' ? s.teach : { v: 1 }, cur = S();
    if (t.dl !== undefined) to.dl = t.dl;   // 要不要下后面几座岛的录音：答过一次，换了课不再问
    if (cur.settings.ui) s.settings.ui = cur.settings.ui;
    if (cur.settings.mean) s.settings.mean = cur.settings.mean; else delete s.settings.mean;
    if (to.step === 'done' || past(s)) return true;
    if (t.know) to.know = t.know; else delete to.know;
    to.own = JSON.parse(JSON.stringify(t.own || {}));
    if (cur.player && !(s.player && s.player.name)) s.player = Object.assign({}, cur.player);
    to.step = whoNow() ? 'much' : 'who';
    if (whoNow()) {
      const l = s.place && s.place.lang;
      if (s.settings.family !== cur.settings.family) { s.settings.family = JSON.parse(JSON.stringify(cur.settings.family || null)); if (s.settings.family) delete s.settings.family.consent; }   // 同意按人记在 who.js 那边，不跟着课走
      fields(s); if (l) s.place.lang = l;
    }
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
  // 同意按人记（who.js）：13 岁以上只认自己同意的；换了哪门课都算数。13 岁以下没有 AI、没有登录、没有买东西，所以没有「同意」这一页，一直算没同意
  const agreed = () => !!(window.EchoWho && EchoWho.agreed());
  // 还缺哪几页：['agree', 'sign']，孩子 ['pin']；['no'] = 孩子没有这道门（只有以前登录过、还登着的，能去看账号那一页）
  function adultNeed(why) {
    const kid = safe(() => EchoWho.child(), 'adult', true), cloud = !!(window.EchoCloud && EchoCloud.on), out = [];
    if (kid) return !/^(cloud|chat|buy)$/.test(why) || (why === 'buy' && window.EchoAccount && EchoAccount.signed && EchoAccount.signed()) ? ['pin'] : ['no'];
    if (why !== 'parent' && why !== 'export' && !agreed()) out.push('agree');
    if (cloud && /^(cloud|chat|buy)$/.test(why) && window.EchoAccount && !EchoAccount.signed()) out.push('sign');
    return out;
  }
  const adultOk = why => !adultNeed(why).filter(x => x !== 'pin').length;
  // 同意以前（孩子：一直）：声音、听出来的字、名字、年龄、进度都不出这台手机。只有打开时那一次空的 GET /v1/health（account.js 的 askPub）
  const held = () => !agreed();
  function wakeCloud() {
    try { if (window.EchoAccount && EchoAccount.wake) EchoAccount.wake(); } catch (e) { log(e, 'wake'); }
    try { if (window.EchoPacks && EchoPacks.wake) EchoPacks.wake(); } catch (e) { log(e, 'wake'); }
  }
  function ensureAdult(why, done) { return window.TeachStart ? TeachStart.adult(why, done || (() => {})) : Promise.resolve(false); }

  // ---------- 回来了：过了一天、切回前台、04:00 换日 ----------
  function comeIn() { if (K) safe(() => { dayNow = K.day(); }, 'day'); }
  function dayCheck() {
    if (!K || !E || T().step !== 'done') return;
    if (dayNow != null && K.day() !== dayNow) { dayNow = K.day(); if (E.RT.scr === 'home' && !E.RT.oldHome) home(); }
  }

  // ---------- 存档（空间满了温和提醒一次）----------
  function save() {
    if (!E) return;
    E.save();
    if (E.RT.noSave && !fullNoted) { fullNoted = true; safe(() => E.toast(M.t('store.full')), 'full'); }
  }

  // ---------- 字表（中文、日文里两个汉字之间的空格去掉）----------
  function tr(k, v) {
    let s = window.EchoI18n ? EchoI18n.t('te.' + k, v) : k;
    const ui = window.EchoI18n ? EchoI18n.lang() : 'en';
    if (ui === 'zh' || ui === 'zh-Hant' || ui === 'ja') {
      const re = /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]) +([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/gu;
      s = s.replace(re, '$1$2').replace(re, '$1$2');
    }
    // 填进去的名字、数字是字母写的：中文里前后空一格（「去找 Hugo 说」「去 1 号路玩」）
    if (v && (ui === 'zh' || ui === 'zh-Hant')) s = TeachMean.gap(s);
    return s;
  }

  // ---------- 接上 game.js ----------
  function init(api) {
    E = api; M.E = api;
    if (window.EchoWhoUI) EchoWhoUI.init(api);
    ensureShellCss();
    const sec = document.createElement('section'); sec.id = 'teach'; sec.hidden = true;
    const app = $('#app') || document.body; app.appendChild(sec);
    E.teach = window.TeachBridge && TeachBridge.install ? TeachBridge.install(E) : { gymOK };
    E.teach.mute = () => mode.mute;
    if (window.TeachErrand) TeachErrand.install(E);   // 大地图问的几样：北口守卫、1 号路北头、人旁边多出来的东西、遇到还欠着的人
    // 第一次开口以前用了几下（测试量的）
    document.addEventListener('click', e => {
      if (counting && e.target && e.target.closest && e.target.closest('button,[role=button],a,label')) counts.taps++;
    }, true);
    setInterval(() => { modeKeep(); dayCheck(); }, 20000);
    document.addEventListener('visibilitychange', () => { modeKeep(); if (!document.hidden) dayCheck(); });
    window.addEventListener('focus', dayCheck);
    window.addEventListener('pagehide', modeKeep);
    // 晚到的界面语言包：重画首页或第一次打开
    if (window.EchoI18n && EchoI18n.on) EchoI18n.on(() => {
      if (window.TeachStart && TeachStart.isOpen()) safe(() => TeachStart.redraw && TeachStart.redraw(), 'ui');
      else if (E && E.RT.scr === 'home' && !E.RT.oldHome) home();
    });
    voIndex();
    if (window.TeachUnits && TeachUnits.on) TeachUnits.on_(x => { if (x.lang === voLang) far(x.lang); });
    return window.TeachHome && TeachHome.actions ? TeachHome.actions() : {};
  }
  function gymOK(z) {
    const u = C && C.units.find(x => x.z === z); if (!u || !u.big) return true;
    const e = (T().done || {})[z + '.big'];
    return !!(e && (e.p != null || e.s));
  }

  const counts = { taps: 0, words: 0, dialogs: 0, voice: 0, ms: 0 };
  let counting = true;
  const count = k => {
    if (k === 'voice') {
      if (counting) {
        counting = false;
        counts.voice = Math.round(performance.now());
        counts.ms = startAt ? Math.round(performance.now() - startAt) : counts.voice;
      }
      return;
    }
    if (!counting) return;
    if (k === 'tap') counts.taps++;
    else if (k === 'dialog') counts.dialogs++;
  };
  // 数一屏界面文字有多少词（中文、日文按汉字/假名数；拉丁语按空白隔开的词数）
  function countWords(el) {
    if (!counting || !el) return 0;
    const txt = String(el.innerText || el.textContent || '').trim();
    if (!txt) return 0;
    const ui = M.ui;
    const n = (ui === 'zh' || ui === 'zh-Hant' || ui === 'ja')
      ? (txt.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[A-Za-z0-9]+/gu) || []).length
      : txt.split(/\s+/).filter(Boolean).length;
    counts.words += n;
    return n;
  }

  Object.assign(M, {
    init, start, home, stop, back, open, minute, errand, ensureAdult, adultNeed, agreed, held, dlOk, voiceAsk, voiceGet, afterLesson, importOld, freshSave, wiped, fields, carry, bundled, skin, contentAdd, gymOK, ready,
    guessCountry, mountStage,
    silent: () => busy() || !!(window.TeachStart && TeachStart.isOpen()),
    courses: () => BUNDLED.slice(),
    today: q => (P ? P.today(q) : null),
    renderHome: () => { if (E && E.RT.scr === 'home') E.renderHome(); },
    // 换意思的语言：装那一份、重建 M 和 P
    setMean: l => { const s = S(); if (l) s.settings.mean = l; else delete s.settings.mean; M.save(); readyP = null; return ready(); },
    say, time, voices, hush, clipKey, tile, ears, micNo: v => { if (v !== undefined) micNo = !!v; return micNo; },
    mode: () => Object.assign({}, mode), setMode,
    touch: () => { if (E && E.touch) E.touch(); },
    firstVoice: false, count, countWords, save,
    t: tr,
    tell: (lesson, who) => lesson === '0.1' ? tr('tell.echo') : lesson === '0.2' ? tr('tell.hugo') : tr('home.tell', { name: M.name(who) }),
    courseName: () => { const s = tr('lang.' + M.lang); return /^(es|pt)$/.test(M.ui) ? s.toLowerCase() : s; },
    esc: x => (E ? E.esc(x) : String(x)),
    name: who => { const n = (W && W.of('who.' + who)) || ''; return n || ((C && (C.own('who')['who.' + who] || {}).t) || who || ''); },
    T: {
      get know() { return K; }, get plan() { return P; }, get busy() { return busy(); }, get job() { return job0; },
      setDay: n => { shift = n; dayCheck(); },
      hear: null, counts, clipKey, tile, parseVoiceIndex, past, adultNeed, guessCountry,
      // 接下来「听到」什么：交给上课那边的 TeachLesson.T.hear
      fakeHear: a => { M.T.hear = !!a; if (a && window.TeachLesson && TeachLesson.T) TeachLesson.T.hear(a); },
      gymNeed: z => (E && E.teach && E.teach.gymNeed ? E.teach.gymNeed(z) : { z, ok: gymOK(z) }), lineMode: pg => (E && E.teach && E.teach.lineMode ? E.teach.lineMode(pg) : 'own'), pick: q => K.pick(q),
    },
  });
  const getter = (k, f) => Object.defineProperty(M, k, { get: f, enumerable: true });
  getter('S', S); getter('lang', () => (E && E.course) || 'en'); getter('ui', () => (window.EchoI18n ? EchoI18n.lang() : 'en')); getter('meanLang', meanLang);
  getter('course', () => C); getter('know', () => K); getter('plan', () => P); getter('mean', () => W); getter('own', own); getter('busy', busy);
})(typeof window !== 'undefined' ? window : globalThis);
