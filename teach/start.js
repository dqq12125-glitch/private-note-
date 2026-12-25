// 回声岛 · 第一次打开与大人确认（window.TeachStart）。合同 tools/teach/TEACH.md §2、§10，画面 DESIGN.md。
//
// ==================== 接口（供 teach/app.js 调）====================
// TeachStart.open({ told })        从 S.teach.step 开始（默认 'lang'：语言 → 谁来学 → 会多少 → 第一节 / 试聊）
// TeachStart.close()               收掉
// TeachStart.isOpen() → bool       正开着没有
// TeachStart.back() → bool         处理返回键
// TeachStart.redraw()              界面语言晚到时重画当前页
// TeachStart.adult(why, done)      EchoTeach.ensureAdult(why, done)：只出还缺的那几页（是谁 → 手机和账号对不上 → 同意 → 家长密码 → 登录），全过了才叫 done()
// TeachStart.agreeSelf()           只给他看 13 岁以上自己同意的那一页 → Promise<看的是哪一版，没同意是 ''>；记不记得下来由 account.js 的 otherAccount 管
// open({ step: 'who', once: 1 })   以前玩过、分不清是谁的：只问这一次，答完回首页
// 谁在学只有 who.js 能改；要不要家长来由 who-ui.js 的 pick 管
(function (global) {
  'use strict';

  // 目标语言卡片（四门课）与排序：和手机语言一样的那张放最后（§2）
  const TARGETS = [
    { id: 'en', native: 'English', lang: 'en', dye: 'fire', pat: 'arcs', tilt: -4 },
    { id: 'es', native: 'Español', lang: 'es', dye: 'sun', pat: 'rays', tilt: 3 },
    { id: 'ja', native: '日本語', lang: 'ja', dye: 'plum', pat: 'waves', tilt: 2.5 },
    { id: 'zh', native: '中文', lang: 'zh-Hans', dye: 'leaf', pat: 'arcs', tilt: -3 },
  ];
  function orderedTargets(ui) {
    const match = ui === 'zh-Hant' ? 'zh' : ui;
    const head = TARGETS.filter(x => x.id !== match);
    const tail = TARGETS.filter(x => x.id === match);
    return head.concat(tail);
  }
  const sameAsUi = (lang, ui) => lang === ui || (lang === 'zh' && ui === 'zh-Hant');

  if (typeof window === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = { TARGETS, orderedTargets, sameAsUi };
    return;
  }

  let box = null, K = null, stage = null, sheet = null, step = 'lang', tryInfo = null, active = false, once = false;
  const M = () => window.EchoTeach;
  const E = () => M() && M().E;
  const T = () => { const s = M() && M().S; if (!s) return {}; if (!s.teach || typeof s.teach !== 'object') s.teach = { v: 1 }; return s.teach; };
  const t = (k, v) => M().t(k, v);

  function unlockAudio() {
    const e = E();
    if (!e) return;
    try { if (e.primeTTS) e.primeTTS(); } catch (x) { /* 忽略 */ }
    try { if (e.ac) e.ac(); } catch (x) { /* 忽略 */ }
  }

  function clearView() {
    if (sheet) { try { sheet.close(); } catch (e) { /* 忽略 */ } sheet = null; }
    if (stage) { stage.destroy(); stage = null; }
    if (K) { try { K.destroy(); } catch (e) { /* 忽略 */ } K = null; }
    if (box) box.innerHTML = '';
  }

  function close() {
    active = false;
    clearView();
    if (box && box.parentNode) box.remove();
    box = null;
    const e = E();
    if (e && e.sceneMusic) try { e.sceneMusic(); } catch (x) { /* 忽略 */ }
  }

  function ensureBox() {
    if (box && box.parentNode) return box;
    box = document.createElement('div');
    box.id = 'teach-start';
    (document.getElementById('app') || document.body).appendChild(box);
    return box;
  }

  function mountBase(opts) {
    opts = opts || {};
    clearView();
    const el = ensureBox();
    K = TeachKite.mount(el, { lang: M().lang, mean: M().ui });
    const scr = K.screen({ sand: opts.sand !== false, grass: !!opts.grass, onClose: opts.onBack, closeLabel: opts.backLabel || t('back') });
    if (scr.x && opts.onBack) scr.x.innerHTML = TeachKite.icon('back');
    stage = M().mountStage(el, K, { place: opts.place || 'beach', light: opts.light || 'day' });
    // 右上角：界面语言切换（§2）
    if (opts.globe !== false) {
      const gb = document.createElement('button');
      gb.type = 'button';
      gb.className = 'te-sh-me';
      gb.setAttribute('aria-label', t('lang.ui'));
      gb.innerHTML = TeachKite.icon('globe');
      gb.addEventListener('click', () => { unlockAudio(); openUiSheet(t('lang.ui')); });
      scr.bar.appendChild(gb);
    }
    return scr;
  }

  function openSheet(cfg) {
    if (!K) return;
    if (sheet) { try { sheet.close(); } catch (e) { /* 忽略 */ } sheet = null; }
    const origClose = cfg.onClose;
    sheet = K.sheet(Object.assign({}, cfg, {
      onClose: () => {
        sheet = null;
        if (origClose) origClose();
      },
    }));
  }

  function openUiSheet(title) {
    const langs = (window.EchoI18n && EchoI18n.LANGS) || [];
    const cur = M().ui;
    const rows = langs.map(l => ({
      t: l.full || l.name,
      on: l.id === cur,
      onTap: () => {
        if (sheet) { sheet.close(); sheet = null; }
        if (l.id === cur) return;
        const e = E();
        if (e && e.setUi) e.setUi(l.id, () => render());
      },
    }));
    openSheet({ title: title || t('lang.best'), rows, go: { t: t('close'), onTap: () => { if (sheet) sheet.close(); } } });
  }

  function openMeanSheet(targetLang, onPicked) {
    const langs = (window.EchoI18n && EchoI18n.LANGS) || [];
    const valid = langs.filter(l => window.TeachMean && TeachMean.pair(targetLang, l.id));
    // 英语学英语时把「更简单的英语」排第一项，点一下就继续（§12）
    if (targetLang === 'en') {
      valid.sort((a, b) => (a.id === 'en' ? -1 : b.id === 'en' ? 1 : 0));
    }
    const rows = valid.map(l => ({
      t: targetLang === 'en' && l.id === 'en' ? t('lang.simple') : (l.full || l.name),
      onTap: () => {
        if (sheet) { sheet.close(); sheet = null; }
        onPicked(l.id);
      },
    }));
    openSheet({ title: t('lang.mean'), rows });
  }

  function commitLang(lang, chosenMean) {
    const s = M().S;
    if (chosenMean) {
      s.settings.mean = chosenMean;
      M().save();
    } else if (s && s.settings && s.settings.mean && !(window.TeachMean && TeachMean.pair(lang, s.settings.mean))) {
      delete s.settings.mean;
      M().save();
    }
    // 后台准备当前课（不等、不出下载页）
    if (lang === M().lang) {
      T().step = 'who';
      M().save();
      M().ready().catch(() => {});
      go('who');
      return;
    }
    const e = E();
    if (e && e.courseGo && e.courseGo(lang)) return;
    // 测试里或切课失败时直接继续，不把人卡住
    T().step = 'who';
    M().save();
    go('who');
  }

  function pickLang(lang) {
    unlockAudio();
    const ui = M().ui;
    const goMeanOrCommit = () => {
      const canPair = window.TeachMean && TeachMean.pair(lang, ui);
      if (!canPair || (lang === 'en' && ui === 'en')) {
        openMeanSheet(lang, m => commitLang(lang, m));
      } else {
        commitLang(lang, '');
      }
    };
    if (sameAsUi(lang, ui)) {
      openSheet({
        title: t('lang.same', { lang: t('lang.' + lang) }),
        rows: [
          { icon: 'ok', t: t('yes'), onTap: () => { if (sheet) sheet.close(); goMeanOrCommit(); } },
          { icon: 'back', t: t('lang.other'), onTap: () => { if (sheet) sheet.close(); } },
        ],
      });
      return;
    }
    goMeanOrCommit();
  }

  // ---------- 第 1 屏：选语言（四只风筝拴在沙滩线轮上）----------
  function renderLang() {
    const scr = mountBase({ sand: true, grass: false, place: 'sea', globe: true });
    const ui = M().ui;
    const ask = document.createElement('div');
    ask.className = 'te-sh-ask';
    ask.innerHTML = '<h1>' + M().esc(t('lang.q')) + '</h1>';
    scr.sky.appendChild(ask);

    const v = K.view();
    const availW = v.wide ? Math.max(260, v.sky.w - 28) : Math.min(540, v.w - (v.w <= 370 ? 34 : 44));
    const kiteMaxW = Math.min(v.w >= 700 ? 250 : 196, Math.floor((availW - 14) / 2));
    const kiteMaxH = v.wide ? 104 : (v.h <= 660 ? 118 : undefined);
    const four = document.createElement('div');
    four.className = 'te-sh-four';
    const list = orderedTargets(ui);
    const kites = list.map((item, i) => {
      const subTxt = t('lang.' + item.id);
      const showSub = subTxt && subTxt.toLowerCase() !== item.native.toLowerCase() ? subTxt : '';
      const kEl = K.kite({
        t: item.native,
        lang: item.lang,
        sub: showSub,
        dye: item.dye,
        pat: item.pat,
        fill: 1,
        size: 'small',
        w: kiteMaxW,
        h: kiteMaxH,
        tilt: item.tilt,
        romaji: false,
        ruby: false,
        onTap: () => pickLang(item.id),
      });
      kEl.dataset.lang = item.id;
      kEl.classList.add('te-sh-k' + i);
      four.appendChild(kEl);
      return kEl;
    });
    scr.sky.appendChild(four);

    const hubWrap = document.createElement('div');
    hubWrap.className = 'te-sh-hub';
    const reelSize = v.wide ? 72 : (v.h <= 700 ? 74 : (v.w >= 700 ? 116 : 88));
    const hub = K.reel({ bare: true, size: reelSize, label: '' });
    hubWrap.appendChild(hub);
    scr.dune.appendChild(hubWrap);

    const noneBtn = K.chip({ icon: 'globe', t: t('lang.none'), onTap: () => { unlockAudio(); openUiSheet(t('lang.best')); } });
    noneBtn.dataset.act = 'teUiNone';
    scr.dune.appendChild(noneBtn);

    // 条款与隐私说明（§2）
    const terms = document.createElement('p');
    terms.className = 'te-sh-terms';
    const raw = t('terms', { a: '\u0001A\u0001', b: '\u0001B\u0001' });
    raw.split('\u0001').forEach(part => {
      if (part === 'A' || part === 'B') {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = t(part === 'A' ? 'terms.a' : 'terms.b');
        b.addEventListener('click', () => {
          if (window.EchoSetup && EchoSetup.openDoc) EchoSetup.openDoc(part === 'A' ? 'terms' : 'privacy');
        });
        terms.appendChild(b);
      } else if (part) {
        terms.appendChild(document.createTextNode(part));
      }
    });
    scr.dune.appendChild(terms);

    // 四根红线把四只风筝拴到沙滩线轮上
    requestAnimationFrame(() => {
      if (!K || !hub.isConnected) return;
      K.touch();
      kites.forEach((kEl, i) => {
        const dx = (i % 2 ? 6 : -6);
        K.thread([hub, 't', dx, 18], [kEl, 'b'], { sag: 22 - i * 3, w: 2.6, back: true });
      });
      if (stage) stage.sync();
    });
    M().countWords(box);
  }

  // ---------- 第 2 屏：谁来学 ----------
  function renderWho() {
    const scr = mountBase({ sand: true, grass: true, place: 'beach', onBack: once ? null : () => go('lang'), globe: true });
    const tag = K.tag({ t: t('who.q'), big: true });
    scr.sky.appendChild(tag);

    const list = document.createElement('div');
    list.className = 'te-sh-list';
    const opts = [
      { id: 'adult', t: t('who.adult') },
      { id: 'teen', t: t('who.age', { a: 13, b: 17 }) },
      { id: 'kid', t: t('who.age', { a: 9, b: 12 }) },
      { id: 'small', t: t('who.age', { a: 6, b: 8 }) },
    ];
    opts.forEach(o => {
      const btn = K.tag({
        t: o.t,
        hole: 'left',
        onTap: () => {
          unlockAudio();
          // 选了孩子又退回来往大选的，要先过家长那道关（who-ui.js 的 pick）；第一次回答、往小改不拦。过了才往下，没过就还在这一页
          EchoWhoUI.pick(o.id, () => {
            const st = T();
            M().fields();
            M().guessCountry();
            if (!once) st.step = st.old ? 'find' : 'much';
            M().save();
            // 孩子：先请家长设密码（game.js 的 pinInvite；可以先不设，只问一次），再往下走。大人直接往下
            const e = E(), on = () => { if (once) { once = false; close(); M().start(); } else go(st.step); };
            if (e && e.pinInvite) e.pinInvite(on); else on();
          });
        },
      });
      btn.dataset.who = o.id;
      list.appendChild(btn);
    });
    scr.dune.appendChild(list);

    requestAnimationFrame(() => {
      if (!K || !tag.isConnected) return;
      K.touch();
      K.thread({ fx: 0.5, fy: 0 }, [tag, 't', 0, 10], { w: 2.8 });
      if (stage) stage.sync();
    });
    M().countWords(box);
  }

  // ---------- 第 3 屏：会多少 ----------
  function renderMuch() {
    const scr = mountBase({ sand: true, grass: true, place: 'beach', onBack: () => go('who'), globe: true });
    const tag = K.tag({ t: t('much.q'), big: true });
    scr.sky.appendChild(tag);

    const list = document.createElement('div');
    list.className = 'te-sh-list';
    const opts = [
      { id: 'none', t: t('much.none') },
      { id: 'some', t: t('much.some') },
      { id: 'lots', t: t('much.lots') },
    ];
    opts.forEach(o => {
      const btn = K.tag({
        t: o.t,
        hole: 'left',
        onTap: () => {
          unlockAudio();
          const st = T();
          st.know = o.id;
          M().fields();
          M().guessCountry();
          if (o.id === 'none') {
            startLesson1();
            return;
          }
          st.step = 'try';
          M().save();
          go('try');
        },
      });
      btn.dataset.know = o.id;
      list.appendChild(btn);
    });
    scr.dune.appendChild(list);

    requestAnimationFrame(() => {
      if (!K || !tag.isConnected) return;
      K.touch();
      K.thread({ fx: 0.5, fy: 0 }, [tag, 't', 0, 10], { w: 2.8 });
      if (stage) stage.sync();
    });
    M().countWords(box);
  }

  // ---------- 马上进第一节（§2：一点不会 → 直接开口）----------
  function startLesson1() {
    const st = T();
    st.step = 'lesson1';
    M().save();
    close();
    M().open(null, {
      first: true,
      done: () => { T().step = 'done'; M().save(); M().home(true); },
      quit: () => { T().step = 'done'; M().save(); M().home(true); },
    });
  }

  // ---------- 会一点 / 学过：先聊一段试试（§2、§10）----------
  function renderTry() {
    const scr = mountBase({ sand: true, grass: true, place: 'gate', onBack: () => go('much'), globe: false });
    const tag = K.tag({ t: t('two'), big: false });
    scr.sky.appendChild(tag);
    scr.dune.appendChild(K.go({ t: t('try'), onTap: () => { unlockAudio(); runIslandTry(0); } }));
    scr.dune.appendChild(K.plain({ t: t('first'), onTap: () => { unlockAudio(); startLesson1(); } }));
    requestAnimationFrame(() => {
      if (!K || !tag.isConnected) return;
      K.touch();
      K.thread({ fx: 0.5, fy: 0 }, [tag, 't', 0, 10], { w: 2.8 });
      if (stage) stage.sync();
    });
  }

  function runIslandTry(unitZ) {
    M().ready().then(() => {
      const C = M().course;
      const u = C && C.units.find(x => x.z === unitZ);
      const talk = u && u.big && C.get(u.big);
      if (!u || !talk) { startLesson1(); return; }
      const lastLes = u.lessons[u.lessons.length - 1].id;
      const job = { kind: 'island', unit: u.z, lesson: lastLes, talk: u.big, who: talk.who, min: 5, also: [] };
      close();
      M().open(job, {
        done: sum => {
          const passed = !!(sum && sum.talk && sum.talk.pass);   // 过没过记在 sum.talk 里（plan.js 的收尾）
          tryInfo = { unit: unitZ, pass: passed };
          open({ step: 'tryResult' });
        },
        quit: () => {
          tryInfo = { unit: unitZ, pass: false };
          open({ step: 'tryResult' });
        },
      });
    }).catch(() => startLesson1());
  }

  function claimAllDone() {
    const C = M().course, K0 = M().know, P = M().plan;
    if (!C || !K0 || !P) return;
    const st = T();
    st.done = st.done || {};
    const ids = [];
    C.lessons.forEach(l => {
      st.done[l.id] = Object.assign(st.done[l.id] || {}, { s: 1 });
      ids.push.apply(ids, l.items);
    });
    C.units.forEach(u => {
      st.done[u.z + '.big'] = Object.assign(st.done[u.z + '.big'] || {}, { s: 1 });
    });
    K0.claim(ids, 14);
    // 两段试聊都说下来了：和岛民聊天直接用第 3 级（能连着说）。觉得不合适，设置里「能力检测」那一页照旧能调低、调高一级
    const P0 = M().S.place; if (P0) { P0.talk = 3; P0.adj = 0; if (!(P0.auto >= 0)) P0.auto = P0.lv; }
    st.step = 'done';
    M().save();
  }

  function startAtLesson(lesId) {
    M().ready().then(() => {
      if (lesId && lesId !== '0.1' && M().plan) M().plan.claim(lesId);
      T().step = 'done';
      M().save();
      close();
      M().open(lesId);
    }).catch(() => { T().step = 'done'; M().save(); close(); M().home(true); });
  }

  function renderTryResult() {
    const info = tryInfo || { unit: 0, pass: false };
    const scr = mountBase({ sand: true, grass: true, place: 'gate', globe: false });
    if (info.pass && info.unit === 0) {
      scr.dune.appendChild(K.title(t('try.next')));
      scr.dune.appendChild(K.go({ t: t('try'), onTap: () => { unlockAudio(); runIslandTry(1); } }));
      scr.dune.appendChild(K.plain({ t: t('try.go'), onTap: () => startAtLesson('1.1') }));
    } else if (info.pass && info.unit >= 1) {
      claimAllDone();
      scr.dune.appendChild(K.title(t('try.all')));
      scr.dune.appendChild(K.go({
        t: t('home.adv'),
        onTap: () => { close(); M().home(true); const e = E(); if (e && e.play) e.play(); },
      }));
      scr.dune.appendChild(K.plain({ t: t('ok'), onTap: () => { close(); M().home(true); } }));
    } else {
      const targetLes = info.unit === 1 ? '1.1' : '0.1';
      scr.dune.appendChild(K.title(t('try.here')));
      scr.dune.appendChild(K.go({ t: t('try.go'), onTap: () => startAtLesson(targetLes) }));
      scr.dune.appendChild(K.plain({ t: t('try.pick'), onTap: () => go('pick') }));
    }
    requestAnimationFrame(() => { if (stage) stage.sync(); });
  }

  // ---------- 老的公开版存档（§2：直接找起点）----------
  function renderFind() {
    const scr = mountBase({ sand: true, grass: true, place: 'gate', globe: false });
    const tag = K.tag({ t: t('find.h'), big: true });
    scr.sky.appendChild(tag);
    scr.dune.appendChild(K.note(t('find.p')));
    scr.dune.appendChild(K.go({ t: t('try'), onTap: () => { unlockAudio(); runIslandTry(0); } }));
    const row = K.row([
      K.plain({ t: t('first'), onTap: () => { unlockAudio(); startLesson1(); } }),
      K.plain({ t: t('try.pick'), onTap: () => go('pick') }),
    ]);
    scr.dune.appendChild(row);
    requestAnimationFrame(() => {
      if (!K || !tag.isConnected) return;
      K.touch();
      K.thread({ fx: 0.5, fy: 0 }, [tag, 't', 0, 10], { w: 2.8 });
      if (stage) stage.sync();
    });
  }

  // ---------- 自己挑从哪一节开始 ----------
  function renderPick() {
    const backTo = T().old ? 'find' : (tryInfo ? 'tryResult' : 'try');
    const scr = mountBase({ sand: true, grass: false, place: 'gate', onBack: () => go(backTo), globe: false });
    scr.dune.appendChild(K.title(t('try.pick')));
    const scroll = document.createElement('div');
    scroll.className = 'te-sh-scroll';
    scr.dune.appendChild(scroll);
    M().ready().then(() => {
      if (!scroll.isConnected) return;
      const C = M().course, W = M().mean;
      C.units.forEach(u => {
        const hd = document.createElement('div');
        hd.className = 'te-sh-sec';
        hd.textContent = t('home.isle', { n: u.z + 1 }) + (W && W.title(String(u.z)) ? ' · ' + W.title(String(u.z)) : '');
        scroll.appendChild(hd);
        u.lessons.forEach(l => {
          const title = (W && (W.title(l.id) || W.can(l.id))) || l.id;
          const btn = K.tag({ t: title, hole: 'left', onTap: () => startAtLesson(l.id) });
          scroll.appendChild(btn);
        });
      });
      if (stage) stage.sync();
    });
  }

  function render() {
    if (!active) return;
    if (step === 'lang') renderLang();
    else if (step === 'who') renderWho();
    else if (step === 'much') renderMuch();
    else if (step === 'try') renderTry();
    else if (step === 'tryResult') renderTryResult();
    else if (step === 'find') renderFind();
    else if (step === 'pick') renderPick();
    else renderLang();
  }

  function go(next) {
    step = next;
    render();
  }

  function open(opts) {
    opts = opts || {};
    const st = T();
    step = opts.step || st.step || 'lang'; once = !!opts.once;
    if (step === 'lesson1') { startLesson1(); return; }
    if (step === 'done') { close(); M().home(true); return; }
    active = true;
    const e = E();
    if (e && e.sceneMusic) try { e.sceneMusic(); } catch (x) { /* 忽略 */ }
    render();
  }

  function back() {
    if (!active) return false;
    if (sheet) { sheet.close(); sheet = null; return true; }
    if (step === 'who') { if (!once) go('lang'); return true; }
    if (step === 'much') { go('who'); return true; }
    if (step === 'try') { go('much'); return true; }
    if (step === 'pick') { go(T().old ? 'find' : (tryInfo ? 'tryResult' : 'try')); return true; }
    return true;
  }

  // ---------- ensureAdult(why, done)：只出还缺的那几页（同意 → 孩子的家长密码 → 登录）----------
  function adult(why, done) {
    const W = window.EchoWho, U = window.EchoWhoUI, again = ok => (ok ? adult(why, done) : false);
    const page = f => new Promise(res => f(() => res(true), () => res(false)));   // who-ui.js 的一页：弄好了 true，自己关掉了 false
    // 先问是谁（手机上还没答过的），再看手机和账号对不对得上：反过来看，新来的人会进错页
    if (W.phone() === null) return page((ok, off) => U.ask({}, ok, off)).then(again);
    // 对不上的先说清楚、给他换账号（clash）
    if (clash(why)) return page((ok, off) => U.mix(ok, off)).then(again);

    const need = M().adultNeed(why);
    const fin = ok => {
      if (ok && why === 'who' && W.mix() === 'kid' && !U.isOpen()) { U.mix(done, done); return ok; }   // 刚改成孩子、账号还是大人的：家长正好在，接着说清楚
      if (ok && typeof done === 'function') done();
      return ok;
    };
    if (!need.length) return Promise.resolve(fin(true));

    const whyTxt = t('ad.' + (why === 'who' ? 'parent' : why));
    let idx = 0, said = '';

    function runStep() {
      if (idx >= need.length) return Promise.resolve(fin(true));
      const cur = need[idx++];
      // 孩子：点了同意还不算，家长输对密码以后才记下同意（记下以前什么都不出这台手机，EchoTeach.held）
      // 「谁在学」：13 岁以上那一页上写着不是的话先去改，点了就回去选，选完从头再来
      if (cur === 'agree') {
        return askAgree(whyTxt).then(ok => {
          if (ok === 'who') return page((f, off) => U.ask({}, f, off)).then(() => adult(why, done));
          if (!ok) return false;
          said = ok; return need.includes('pin') || keepAgree(said) ? runStep() : false;
        });
      }
      if (cur === 'pin') return askPin(whyTxt).then(ok => (ok && (!said || keepAgree(said)) ? runStep() : false));
      if (cur === 'sign') return askSign(why).then(ok => (ok ? runStep() : false));
      return runStep();
    }
    return runStep();
  }

  // 记下同意（who.js，按人记，每门课都算），再把同意以前压着的联网的事做了（账号、课程包目录）。
  // of：那一页是给谁看的（'self' 自己 / 'parent' 家长替孩子）；中途换了人、手机存不进去的都不算，返回 false
  const docV = () => (window.EchoSetup && EchoSetup.docV ? EchoSetup.docV() : '');
  function keepAgree(of) {
    if (!EchoWho.agree(docV(), { of })) return false;
    try { if (window.EchoAccount && EchoAccount.wake) EchoAccount.wake(); } catch (e) { /* 没有账号模块 */ }
    try { if (window.EchoPacks && EchoPacks.wake) EchoPacks.wake(); } catch (e) { /* 没有课程包 */ }
    return true;
  }
  // 换账号以前（现在按孩子算，手机上的人是 13 岁以上）：给他自己看一遍，不在这里记
  const agreeSelf = () => askAgree(t('ad.cloud'), 'self').then(ok => (ok === 'self' ? docV() : ''));

  // 同意那一页要写对声音交给谁处理（阿里云 / 谷歌，setup.js 的 docV）：这时候才问一次服务器（GET /v1/health，什么都不带），最多等 2.5 秒
  // → 'self' / 'parent'（同意了，是给谁看的那一页）、'who'（要改「谁在学」）、false（关掉了）
  function askAgree(whyTxt, of) {
    const A = window.EchoAccount;
    const pub = A && A.askPub ? Promise.race([A.askPub(true), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
    return pub.then(() => showAgree(whyTxt, of));
  }
  function showAgree(whyTxt, of) {
    return new Promise(res => {
      const wrap = document.createElement('div');
      wrap.className = 'te';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:45';
      document.body.appendChild(wrap);
      const km = TeachKite.mount(wrap, { lang: M().lang, mean: M().ui });
      let settled = false;
      const done = ok => {
        if (settled) return;
        settled = true;
        try { km.destroy(); } catch (e) { /* 忽略 */ }
        if (wrap.parentNode) wrap.remove();
        res(ok);
      };
      const kid = of ? of === 'parent' : EchoWho.child();
      const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
      // 同意的是什么写在这一页上（七种语言）：声音交给谁处理（谷歌的另有一句，和存下来的 docV 的 +gm 对得上）、服务器留什么、
      // 不满 13 岁要家长（以前的首次设置也是这一条）。孩子：家长看，家长密码在后面
      const gm = !!(window.EchoAccount && EchoAccount.aiProv && EchoAccount.aiProv() === 'gemini');
      const noteLines = [kid ? t('ad.kid') : '', t('ad.read'), '· ' + t(gm ? 'ad.note.gm' : 'ad.note'), '· ' + t('ad.keep'), kid ? '' : t('ad.age')].filter(Boolean).join('\n');
      // 隐私说明：公开版（云端）openDoc 会换成公开版自己的那份（pages/privacy-en.html / privacy-zh.html，2026-12-21 起），家庭版是 pages/privacy.html
      const rows = [
        { icon: 'eye', t: cap(t('terms.b')), onTap: () => { if (window.EchoSetup && EchoSetup.openDoc) EchoSetup.openDoc('privacy'); } },
        { icon: 'eye', t: cap(t('terms.a')), onTap: () => { if (window.EchoSetup && EchoSetup.openDoc) EchoSetup.openDoc('terms'); } },
      ];
      const sh = km.sheet({
        title: whyTxt,
        rows,
        go: {
          t: t('ad.agree'),
          onTap: () => done(kid ? 'parent' : 'self'),   // 记下同意在 adult() 里（孩子要等家长密码）
        },
        onClose: () => done(false),
      });
      // 把说明文字放到同意按钮和条款行上面，先看明白再点同意
      const inner = sh && sh.el && sh.el.querySelector('.te-in');
      const rowsEl = inner && inner.querySelector('.rows');
      if (inner && rowsEl && noteLines) inner.insertBefore(km.note(noteLines), rowsEl);
      if (inner && !kid && !of) inner.appendChild(km.plain({ icon: 'me', t: t('who.q'), onTap: () => done('who') }));   // 不是本人、选错了的：回去改
    });
  }

  function askPin(whyTxt) {
    return new Promise(res => {
      const e = E();
      if (!e || !e.parentOk) { res(true); return; }
      let settled = false;
      const finish = ok => { if (!settled) { settled = true; clearInterval(tm); res(ok); } };
      const okNow = e.parentOk(whyTxt, () => finish(true));
      if (okNow) { finish(true); return; }
      const tm = setInterval(() => {
        const m = document.getElementById('modal');
        if (m && m.hidden && !EchoWhoUI.isOpen() && !settled) finish(false);   // 第一次设密码以前要先算那道题，那时候弹窗还没开
      }, 200);
    });
  }

  // 手机和账号对不上、这件事现在不能做：账号更小、登出过孩子账号的，等着家长同意的时候；孩子的手机登着 13 岁以上的账号，要聊天的时候
  function clash(why) {
    const m = /^(cloud|chat|buy)$/.test(why) ? EchoWho.mix() : '';
    return m === 'kid' ? why === 'chat' : !!m && !M().agreed();
  }
  function askSign(why) {
    return new Promise(res => {
      const A = window.EchoAccount;
      if (!A || (A.signed && A.signed())) { res(true); return; }
      if (!A.signInSheet) { res(false); return; }
      let settled = false;
      // 登录好了还要等账号里有了年龄段（who-ui.js 的 account 会接着问）。刚说过两边对不上、他点了「以后再说」：不接着往下
      // （账号更小的，接着往下会进孩子那一页聊天；孩子手机上的，那一页马上又出一次）
      const good = () => { const me = A.me && A.me(); return !!(A.signed && A.signed() && (!me || me.ageGroup)) && !clash(why); };
      // 登录那一下后面还可能接着出「这个账号会记成」「两边对不上」那几页，收尾时会把弹窗关掉（account.js 的 session、proceed）：
      // 等它们都完了再往下走，不然刚打开的那一页也被一起关掉
      const onAcc = () => setTimeout(() => { if (good() && !EchoWhoUI.isOpen()) finish(true); }, 0);
      const finish = ok => {
        if (settled) return;
        settled = true;
        clearInterval(tm);
        window.removeEventListener('echo-account', onAcc);
        res(ok);
      };
      window.addEventListener('echo-account', onAcc);
      A.signInSheet();
      const tm = setInterval(() => {
        const m = document.getElementById('modal');
        if (m && m.hidden && !EchoWhoUI.isOpen() && !settled) finish(good());
      }, 250);
    });
  }

  window.TeachStart = { open, close, isOpen: () => active, back, redraw: render, adult, agreeSelf, orderedTargets, sameAsUi, TARGETS };
})(typeof window !== 'undefined' ? window : globalThis);
