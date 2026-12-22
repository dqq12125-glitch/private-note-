// 回声岛 · 教学首页、「再聊一次」、「我的」（window.TeachHome）。合同 tools/teach/TEACH.md §3、§3.1，画面 DESIGN.md。
//
// ==================== 接口（供 teach/app.js 调）====================
// TeachHome.render(box)    在 #teach-home 里画首页（可反复调；三种主状态 + 捡回来 + 大聊天 + 全部完成）
// TeachHome.stop()         收掉（进上课 / 进大地图 / 切旧首页时）
// TeachHome.back() → bool  处理返回键（先关「我的」「再聊一次」这类盖在上面的小页）
// TeachHome.actions()      给 game.js 的 ACT 钩子
// TeachHome.openMe()       打开「我的」小页；TeachHome.openTalk() 打开「再聊一次」小页
(function (global) {
  'use strict';

  // 从课程条目取一句能挂在风筝上的干净示例（尽量不带未填的 {空格}）
  function pickSample(C, id, own) {
    if (!C || !id) return null;
    const e = C.get(id);
    if (!e) return null;
    if (e.t && !/\{/.test(e.t)) return e;
    if (e.ex) {
      const ex = C.get(e.ex);
      if (ex && ex.t && !/\{/.test(ex.t)) return ex;
    }
    if (e.t && /\{NAME\}/.test(e.t) && own && own.name) {
      const filled = e.t.replace(/\{NAME\}/g, own.name);
      return Object.assign({}, e, { t: filled, v: e.v || e.t, seg: null, r: null });
    }
    return null;
  }

  // 第一天录音什么时候再问一次（§3.1 #4：第 3 天、第 5 节、岛上的大聊天以后，每档最多问一次）
  function day1Milestone(teachData, stats) {
    const done = (teachData && teachData.done) || {};
    const asked = (teachData && teachData.d1) || {};
    if (done['0.big'] && done['0.big'].p != null && !asked.big) return 'big';
    if (done['0.5'] && (done['0.5'].a != null || done['0.5'].b != null) && !asked.l5) return 'l5';
    if (stats && stats.days >= 3 && !asked.d3) return 'd3';
    return '';
  }

  if (typeof window === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) module.exports = { pickSample, day1Milestone };
    return;
  }

  let boxEl = null, K = null, stage = null, overlay = null, lastDay1 = null;
  const M = () => window.EchoTeach;
  const E = () => M() && M().E;
  const t = (k, v) => M().t(k, v);

  function closeOverlay() {
    if (!overlay) return false;
    const o = overlay;
    overlay = null;
    if (o.close) try { o.close(); } catch (e) { /* 忽略 */ }
    if (o.el && o.el.parentNode) o.el.remove();
    return true;
  }

  function stop() {
    closeOverlay();
    if (stage) { stage.destroy(); stage = null; }
    if (K) { try { K.destroy(); } catch (e) { /* 忽略 */ } K = null; }
    if (boxEl) boxEl.innerHTML = '';
  }

  // 算出「昨天 / 上次 / 今天带回来几个」：头两天放 6 只小风筝提醒再说一遍变成自己的（§3）
  function broughtCounts(K0) {
    const d = K0.day(), rec = (K0.data().k) || {};
    let yest = 0, today = 0, prevDay = -1, prev = 0;
    Object.keys(rec).forEach(id => {
      const r = rec[id];
      if (!r) return;
      if (r[1] === d) today++;
      else if (r[1] === d - 1) yest++;
      else if (r[1] < d) {
        if (r[1] > prevDay) { prevDay = r[1]; prev = 1; }
        else if (r[1] === prevDay) prev++;
      }
    });
    return { yest, today, prev };
  }

  function firstSayOf(C, talkId) {
    const tk = C && talkId && C.get(talkId);
    if (!tk || !tk.nodes) return null;
    const node = tk.nodes[tk.start] || tk.nodes[Object.keys(tk.nodes)[0]];
    const say = node && node.say && node.say[0];
    return say ? Object.assign({ who: tk.who }, say) : null;
  }

  function kiteDataOf(obj, C) {
    if (!obj) return null;
    return { t: obj.t, seg: obj.seg, r: obj.r, lang: C ? C.lang : M().lang };
  }

  function speakObj(obj, who) {
    if (!obj) return;
    const e = E();
    if (e && e.primeTTS) try { e.primeTTS(); } catch (x) { /* 忽略 */ }
    M().say(obj, { who: who || obj.who });
  }

  function checkDay1Offer(doneCb) {
    const F = window.TeachLesson && TeachLesson.first;
    if (!F || !F.has) { doneCb(null); return; }
    const m = M(), td = m.know ? m.know.data() : {}, stats = m.plan ? m.plan.stats() : null;
    const ms = day1Milestone(td, stats);
    if (!ms) { doneCb(null); return; }
    Promise.resolve(F.has()).then(has => {
      lastDay1 = has;
      doneCb(has ? ms : null);
    }).catch(() => doneCb(null));
  }

  // ==================== 让人多用 AI（2026-12-21，任务单 B1、B2；数和规矩在 talk.js）====================
  // 上完课去用一用：今天上完一节（半节也算），不是正等着「去告诉他」的时候（job.kind 'use'：先去用课里那段话），摆「去和 X 说说」——
  //   开一段 AI 聊天，目标就是用上这节的句子（talk.js 的 openUse）；没同意、没登录的点了先弹那几页（EchoTalk.open 走 ensureAdult('chat')）
  // 今天的话题：每天一个（talk.js 的 topicToday，按日期定、同一天不变），点了和一个岛民聊这个话题；这一天第一次聊完给固定的金币
  // 两样都只在这门语言能聊、开通了 AI 聊天（或者还没同意）的时候摆（EchoTalk.canTry）
  function mountAi(dune, K, job) {
    const TK = window.EchoTalk, I = window.EchoI18n;
    if (!TK || !TK.canTry || !TK.canTry()) return;
    const ui = job.kind !== 'use' && TK.useInfo ? TK.useInfo() : null;
    if (ui) {
      const b = K.plain({ icon: 'chat', t: t('home.use.ai', { name: ui.name }), onTap: () => TK.openUse() });
      b.dataset.home = 'use-ai';
      dune.appendChild(b);
      dune.appendChild(K.note(t('home.use.ai.p')));
    }
    const tp = TK.topicToday ? TK.topicToday() : null;
    if (tp && I) {
      const b = K.plain({ icon: 'chat', t: t('home.topic', { t: tp.label }), onTap: () => TK.openTopic() });
      b.dataset.home = 'topic';
      dune.appendChild(b);
      dune.appendChild(K.note(I.t('tk.tp.who', { name: tp.name }) + ' · ' + (tp.paid ? I.t('tk.tp.paid') : I.t('tk.tp.pay', { n: tp.lines, c: tp.coins }))));
    }
  }

  function mountNumbers(dune, K, stats, brought) {
    // 刚上过课的前两天：展示「带回来的」与 6 只小风筝；之后展示「能说的 · 其中生疏了」，总数不缩水（§3）
    if (stats.days <= 2 || stats.say === 0) {
      const n = brought.yest || brought.prev;
      if (n > 0) {
        const wrap = document.createElement('div');
        wrap.className = 'te-sh-have';
        const count = Math.min(6, n);
        const list = [];
        for (let i = 0; i < count; i++) list.push(Object.assign(K.look(i), { on: true }));
        wrap.appendChild(K.train(list, { label: t('home.met', { n }) }));
        const line = document.createElement('p');
        line.className = 'te-sh-nums';
        line.textContent = t(brought.yest ? 'home.have' : 'home.last', { n });
        wrap.appendChild(line);
        dune.appendChild(wrap);
      } else if (brought.today > 0) {
        const line = document.createElement('p');
        line.className = 'te-sh-nums';
        line.textContent = t('home.today', { n: brought.today });
        dune.appendChild(line);
      } else if (stats.back > 0) {
        const line = document.createElement('p');
        line.className = 'te-sh-nums';
        line.textContent = t('home.met', { n: stats.back });
        dune.appendChild(line);
      }
      return;
    }
    const line = document.createElement('p');
    line.className = 'te-sh-nums';
    const parts = [t('home.say', { n: stats.say })];
    if (stats.rusty > 0) parts.push(t('home.rusty', { n: stats.rusty }));
    line.textContent = parts.join(' · ');
    dune.appendChild(line);
  }

  function mountDay1Card(dune, ms) {
    const F = window.TeachLesson && TeachLesson.first;
    if (!F || !ms) return;
    const card = document.createElement('div');
    card.className = 'te-sh-card';
    const sp = document.createElement('span');
    sp.textContent = t('home.day1');
    const acts = document.createElement('div');
    acts.className = 'acts';
    const markAsked = () => {
      const td = M().know.data();
      td.d1 = td.d1 || {};
      td.d1[ms] = 1;
      M().save();
    };
    const playBtn = K.chip({
      icon: 'play',
      t: t('hear'),
      onTap: () => {
        markAsked();
        try { F.play(); } catch (e) { /* 忽略 */ }
      },
    });
    const noBtn = K.chip({
      t: t('home.day1.no'),
      onTap: () => {
        markAsked();
        card.remove();
        if (stage) stage.sync();
      },
    });
    acts.appendChild(playBtn);
    acts.appendChild(noBtn);
    card.appendChild(sp);
    card.appendChild(acts);
    dune.appendChild(card);
  }

  // 说过「先不用」的：现在这座岛的录音还没有，就留一行小字，想下的时候点（teach/app.js 的 askDl）
  function mountVoice(dune, before, z) {
    M().voiceAsk(z).then(yes => {
      if (!yes || !before.isConnected) return;
      const b = K.plain({ icon: 'spk', t: t('voice.more'), onTap: () => { b.disabled = true; M().voiceGet(z).then(ok => { b.disabled = false; if (!ok) return; b.remove(); if (stage && before.isConnected) stage.sync(); }); } });
      b.dataset.home = 'voice';
      dune.insertBefore(b, before);
      if (stage) stage.sync();
    }).catch(() => {});
  }

  function mountStageCast(st, job, hookWho) {
    if (!st) return;
    try {
      // 队伍里记的是编号（uid），怪兽本身在箱子里
      const mo = M().S && M().S.mon, lead = mo && mo.team && mo.team[0];
      const mine = lead && (mo.box || []).find(b => b.uid === lead);
      const monId = (mine && mine.sp) || null;   // 还没有伙伴：不放怪兽（stage.monster(null) 是收掉）
      if (job.kind === 'done' || job.kind === 'end') {
        // 站着的就是明天问你话的那个人（牌子上写着谁的名字）。今天那个人不再站出来：两个人加一只怪兽，问话的那个会被挡在后面
        st.person(hookWho || job.who || 'hugo', 'wave', { side: 'left', size: 0.92 });
        st.monster(monId, 'idle', { side: 'right', size: 0.85 });
      } else if (job.kind === 'use') {
        st.close('road');
        st.person(job.who || 'hugo', 'wait', { side: 'right', size: 0.95 });
        st.monster(monId, 'hop', { side: 'left', size: 0.9 });
      } else {
        st.close('road');
        st.person(job.who || 'hugo', 'idle', { side: 'right', size: 0.95 });
        st.monster(monId, 'idle', { side: 'left', size: 0.88 });
      }
    } catch (e) { /* 场景图未全时忽略 */ }
  }

  function render(box) {
    boxEl = box;
    stop();
    const m = M(), C = m.course, K0 = m.know, P = m.plan, W = m.mean;
    if (!C || !K0 || !P || !W || !window.TeachKite) return;

    const job = P.today();
    const stats = P.stats();
    const brought = broughtCounts(K0);
    const isEve = job.kind === 'done' || job.kind === 'end';
    const hookObj = job.hook ? C.get(job.hook) : null;
    const hookWho = (hookObj && hookObj.who) || job.who || 'hugo';

    K = TeachKite.mount(box, { lang: C.lang, mean: m.ui });
    const scr = K.screen({ sand: true, grass: true });
    scr.el.classList.add('te-sh-home');
    scr.sky.classList.add('te-sh-home-sky');
    const placeName = window.TeachStage && TeachStage.placeOf ? TeachStage.placeOf(job.who || 'hugo', job.unit || 0) : 'gate';
    stage = m.mountStage(box, K, { place: placeName || 'gate', light: isEve ? 'eve' : 'day' });
    mountStageCast(stage && stage.st, job, hookWho);

    // 右上角：「我的」头像圆钮
    const meBtn = document.createElement('button');
    meBtn.type = 'button';
    meBtn.className = 'te-sh-me';
    meBtn.dataset.home = 'me';
    meBtn.setAttribute('aria-label', t('me'));
    meBtn.innerHTML = TeachKite.icon('me');
    meBtn.addEventListener('click', () => openMeSheet());
    scr.bar.appendChild(meBtn);

    const threadsToTie = [];

    // ==================== 三种主状态 ====================
    if (job.kind === 'use') {
      // 状态 2：上完了，去告诉岛民
      const les = C.lesson(job.lesson);
      const samples = [];
      ((les && les.items) || []).forEach((id, i) => {
        if (samples.length >= 3) return;
        const s = pickSample(C, id, m.own);
        if (s) samples.push(Object.assign(kiteDataOf(s, C), K.look(i), { fill: 1, size: 'small', romaji: false }));
      });
      if (samples.length) {
        const v = K.view();
        const stEl = K.stack(samples, { w: Math.min(360, v.w - 28), h: v.h <= 700 ? 180 : 250 });
        stEl.style.marginTop = '8px';
        scr.sky.appendChild(stEl);
      }
      const canTxt = (W.can(job.lesson) || '').trim();
      const headTxt = (canTxt ? canTxt + '\n' : '') + t('home.wait', { name: m.name(job.who) });
      scr.dune.appendChild(K.title(headTxt));
      const goBtn = K.go({
        t: t('home.tell', { name: m.name(job.who) }),
        onTap: () => { m.errand(job.lesson); },
      });
      goBtn.dataset.home = 'main';
      scr.dune.appendChild(goBtn);
      scr.dune.appendChild(K.plain({
        t: t('home.not'),
        onTap: () => { P.notToday(); m.save(); render(box); },
      }));
      mountAi(scr.dune, K, job);
    } else if (job.kind === 'done' || job.kind === 'end') {
      // 状态 3：今天够了 / 全部上完（傍晚光 + 飞起来的一串风筝 + 明天那一句）
      const v3 = K.view();
      const stringItems = [];
      for (let i = 0; i < 6; i++) stringItems.push(Object.assign(K.look(i), { on: true }));
      const strFrom = v3.wide ? [0.06, 0.72] : [0.14, 0.56];
      const strTo = v3.wide ? [0.46, 0.54] : [0.86, 0.45];
      const strEl = K.string(stringItems, { from: strFrom, to: strTo, size: v3.wide ? 28 : 34, back: true });
      strEl.style.zIndex = '5';
      scr.el.appendChild(strEl);

      if (job.kind === 'done' && hookObj) {
        const lk = K.look(4);
        const kEl = K.kite(Object.assign(kiteDataOf(hookObj, C), lk, {
          fill: 0, tilt: 2, romaji: false,
          onTap: () => speakObj(hookObj, hookWho),
        }));
        const tag = K.tag({
          t: t('home.tomorrow', { name: m.name(hookWho) }),
          say: () => speakObj(hookObj, hookWho),
        });
        scr.sky.appendChild(kEl);
        scr.sky.appendChild(tag);
        threadsToTie.push([kEl, tag]);
      }

      if (job.kind === 'end') {
        scr.dune.appendChild(K.title(t('home.end')));
        scr.dune.appendChild(K.note(t('home.end.p')));
        const revJob = job.also && job.also[0];
        const goBtn = K.go({
          t: revJob ? t('home.old') : t('home.adv'),
          sub: revJob ? t('home.min', { n: revJob.min }) : '',
          onTap: () => { if (revJob) m.open(revJob); else if (E() && E().play) E().play(); },
        });
        goBtn.dataset.home = 'main';
        scr.dune.appendChild(goBtn);
      } else {
        scr.dune.appendChild(K.title(t('home.enough')));
        const goBtn = K.go({
          t: t('home.play'),
          onTap: () => { if (E() && E().play) E().play(); },
        });
        goBtn.dataset.home = 'main';
        scr.dune.appendChild(goBtn);
        if (job.more && job.more.kind !== 'done' && job.more.kind !== 'end') {
          scr.dune.appendChild(K.plain({
            t: t('home.more'),
            onTap: () => m.open(job.more),
          }));
        }
      }
      mountAi(scr.dune, K, job);
      mountNumbers(scr.dune, K, stats, brought);
    } else {
      // 状态 1：还没上（lesson / back / island / again）
      let skyObj = hookObj, skyWho = hookWho, tagText = '';
      let lookIdx = 1;
      if (job.kind === 'back') {
        const tag = K.tag({ t: t('find.h'), big: true });
        scr.sky.appendChild(tag);
      } else {
        if (hookObj) {
          tagText = t(job.hookNew ? 'home.asks' : 'home.asked', { name: m.name(hookWho) });
        } else if (job.kind === 'island' || job.kind === 'again') {
          skyObj = firstSayOf(C, job.talk);
          skyWho = job.who;
          tagText = t('home.asks', { name: m.name(job.who) });
          lookIdx = 3;
        } else {
          const les = C.lesson(job.lesson);
          lookIdx = les ? les.i : 0;
          skyObj = firstSayOf(C, job.talk) || (les && pickSample(C, les.items[0], m.own));
          skyWho = job.who || (skyObj && skyObj.who) || 'hugo';
          tagText = (les && W.can(les.id)) || t('home.next');
        }
        if (skyObj) {
          const lk = K.look(lookIdx);
          const kEl = K.kite(Object.assign(kiteDataOf(skyObj, C), lk, {
            fill: 0, tilt: -2, romaji: false,
            onTap: () => speakObj(skyObj, skyWho),
          }));
          const tag = K.tag({
            t: tagText,
            say: () => speakObj(skyObj, skyWho),
          });
          scr.sky.appendChild(kEl);
          scr.sky.appendChild(tag);
          threadsToTie.push([kEl, tag]);
        }
      }

      // 主按钮上的小提示（只放最要紧的一行）
      if (job.kind === 'back') scr.dune.appendChild(K.note(t('home.back', { a: job.of, n: job.n })));
      else if (job.kind === 'island') scr.dune.appendChild(K.note(t('home.isl', { name: m.name(job.who) })));
      else if (job.kind === 'again') scr.dune.appendChild(K.note(t('home.stamp', { name: m.name(job.who) })));
      else if (job.resume) scr.dune.appendChild(K.note(t('home.half')));
      else if (job.less) scr.dune.appendChild(K.note(t('home.less', { n: job.warm || 12 })));

      // 一个大按钮
      const mainLabel = job.kind === 'back' ? t('home.pick')
        : (job.kind === 'island' || job.kind === 'again') ? t('home.isl.go', { name: m.name(job.who) })
        : job.resume ? t('home.on')
        : job.hook ? t('home.learn')
        : t('home.start');
      const goBtn = K.go({
        t: mainLabel,
        sub: job.min ? t('home.min', { n: job.min }) : '',
        onTap: () => m.open(job),
      });
      goBtn.dataset.home = 'main';
      scr.dune.appendChild(goBtn);

      // 下面一行次选项（「只有 4 分钟」/「上整节」/「先上新课」/ 昨日未过的大聊天）
      const alt = job.also && job.also[0];
      if (job.kind === 'back') {
        scr.dune.appendChild(K.plain({ t: t('home.nopick'), onTap: () => { P.skipBack(); m.save(); render(box); } }));
      } else if (alt) {
        // 停在一半接着上的时候本来就只剩这么几分钟，不再多摆一个「只有 4 分钟」
        const altLabel = alt.kind === 'lesson' && alt.part === 'a' ? (job.resume && alt.min >= job.min ? '' : t('home.short', { n: alt.min }))
          : alt.kind === 'lesson' && alt.part === 'all' ? t('home.full', { n: alt.min })
          : alt.kind === 'island' ? t('home.isl.go', { name: m.name(alt.who) })
          : '';
        if (altLabel) scr.dune.appendChild(K.plain({ t: altLabel, onTap: () => m.open(alt) }));
      }

      // 「等你开口」（不能说时用点的答过的句子，排在下次热身最前，也可以直接点这里开口）
      if (stats.owe > 0) {
        scr.dune.appendChild(K.plain({
          t: t('home.owe', { n: stats.owe }),
          onTap: () => {
            m.setMode({ mute: false, deaf: m.mode().deaf });
            const owed = K0.owed().slice(0, 6);
            m.open(owed.length ? P.fix(owed) : job);
          },
        }));
      }

      mountAi(scr.dune, K, job);
      mountNumbers(scr.dune, K, stats, brought);
    }

    // 底部并排两个入口：[去冒险] [再聊一次]
    const advBtn = K.chip({ icon: 'walk', t: t('home.adv'), onTap: () => { if (E() && E().play) E().play(); } });
    advBtn.dataset.home = 'adv';
    const talkBtn = K.chip({ icon: 'chat', t: t('home.talk'), onTap: () => openTalkSheet() });
    talkBtn.dataset.home = 'talk';
    const bottomRow = K.row([advBtn, talkBtn], { even: true });
    scr.dune.appendChild(bottomRow);
    mountVoice(scr.dune, bottomRow, job.unit || (job.more && job.more.unit) || 0);

    // 第 1 天录音的回听卡片（有且到了里程碑才插在底部按钮上面）
    checkDay1Offer(ms => {
      if (!ms || !bottomRow.isConnected) return;
      const tmp = document.createElement('div');
      mountDay1Card(tmp, ms);
      if (tmp.firstChild) scr.dune.insertBefore(tmp.firstChild, bottomRow);
      if (stage) stage.sync();
    });

    // 连上风筝和牌子的红线，同步沙丘高度给 TeachStage
    requestAnimationFrame(() => {
      if (!K || !scr.el.isConnected) return;
      K.touch();
      threadsToTie.forEach(([a, b]) => K.thread([a, 'b'], [b, 't', 0, 10], { w: 2.6 }));
      // 天上的风筝和牌子排在哪儿：人的脸、怪兽让开（上课时 lesson.js 也是这么做的）；转屏以后重排一次
      const settle = () => { if (!K || !scr.el.isConnected || !stage) return; stage.sync(); if (stage.st && stage.st.avoid) stage.st.avoid(K.skyRects()); };
      settle();
      K.onLayout(settle);
    });
  }

  // ==================== 通用沙丘抽屉（和 DESIGN.md 的 .te-cover 同材质）====================
  function openDrawer(title, buildBody) {
    if (!K || !boxEl) return;
    closeOverlay();
    const cover = document.createElement('div');
    cover.className = 'te-cover';
    const dim = document.createElement('button');
    dim.type = 'button';
    dim.className = 'dim';
    dim.setAttribute('aria-label', t('close'));
    const dune = document.createElement('section');
    dune.className = 'te-dune';
    const sand = document.createElement('div');
    sand.className = 'te-sand';
    sand.innerHTML = '<i></i>';
    const inner = document.createElement('div');
    inner.className = 'te-in';
    dune.appendChild(sand);
    dune.appendChild(inner);
    cover.appendChild(dim);
    cover.appendChild(dune);

    if (title) inner.appendChild(K.title(title));
    const scroll = document.createElement('div');
    scroll.className = 'te-sh-scroll';
    inner.appendChild(scroll);

    const close = () => {
      if (overlay && overlay.el === cover) overlay = null;
      document.removeEventListener('keydown', onKey);
      if (cover.parentNode) cover.remove();
    };
    const onKey = e => { if (e.key === 'Escape') close(); };
    dim.addEventListener('click', close);
    document.addEventListener('keydown', onKey);

    buildBody(scroll, inner, close);

    inner.appendChild(K.plain({ t: t('close'), onTap: close }));
    boxEl.appendChild(cover);
    overlay = { el: cover, close };
  }

  function makeRow(o) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'te-sh-me-row' + (o.on ? ' on' : '');
    if (o.id) b.dataset.me = o.id;
    const ic = o.icon ? TeachKite.icon(o.icon) : '';
    const sub = o.sub ? '<small>' + M().esc(o.sub) + '</small>' : '';
    const val = o.val != null && o.val !== '' ? '<span class="val">' + M().esc(o.val) + '</span>' : '';
    b.innerHTML = ic + '<span class="lbl">' + M().esc(o.t) + sub + '</span>' + val;
    if (o.onTap) b.addEventListener('click', o.onTap);
    return b;
  }

  // ==================== 「再聊一次」（第 1 天就能点，不联网不登录；AI 聊天开了放里面）====================
  function openTalkSheet() {
    const m = M(), C = m.course, K0 = m.know, W = m.mean;
    if (!C || !K0 || !W) return;
    const done = K0.data().done || {};
    const list = [];
    C.units.forEach(u => {
      u.lessons.forEach(l => {
        const e = done[l.id];
        if ((e && (e.a != null || e.b != null || e.s)) || l.id === '0.1') {
          const tk = C.get(l.talk);
          if (tk) list.push({ unit: u.z, lesson: l.id, talk: l.talk, who: tk.who, title: W.title(l.id) || W.can(l.id) || l.id });
        }
      });
      const b = done[u.z + '.big'];
      if (b && (b.p != null || b.s) && u.big && C.get(u.big)) {
        const tk = C.get(u.big);
        list.push({ unit: u.z, lesson: u.lessons[u.lessons.length - 1].id, talk: u.big, who: tk.who, title: W.title(String(u.z)) || t('home.isle', { n: u.z + 1 }), big: true });
      }
    });

    openDrawer(t('home.talk'), scroll => {
      scroll.appendChild(K.note(t('home.talk.p')));
      list.forEach(item => {
        scroll.appendChild(makeRow({
          icon: 'chat',
          t: item.title,
          sub: m.name(item.who),
          onTap: () => {
            closeOverlay();
            m.open({ kind: 'again', unit: item.unit, lesson: item.lesson, talk: item.talk, who: item.who, min: 2, also: [] });
          },
        }));
      });
      // AI 聊天：第 2 座岛的大聊天过了或跳过以后才开，在「再聊一次」里（§3、§9）
      const big2 = done['2.big'];
      const aiUnlocked = !!(big2 && (big2.p != null || big2.s));
      if (aiUnlocked && window.EchoTalk && EchoTalk.relayUrl && EchoTalk.relayUrl()) {
        scroll.appendChild(makeRow({
          icon: 'chat',
          t: t('home.ai'),
          onTap: () => {
            closeOverlay();
            m.ensureAdult('chat', () => {
              const e = E();
              if (!e) return;
              e.S.homeTab = 'talk';
              e.RT.oldHome = true;
              document.body.classList.remove('te-home');
              e.renderHome();
            });
          },
        }));
      }
    });
  }

  // ==================== 「我的」小页（§3）====================
  function openMeSheet() {
    const m = M(), e = E(), P = m.plan;
    if (!e || !P) return;
    const stats = P.stats();
    const s = e.S;
    const md = m.mode();
    const uiObj = (window.EchoI18n && EchoI18n.LANGS.find(x => x.id === m.ui)) || { name: m.ui };
    const meanObj = (window.EchoI18n && EchoI18n.LANGS.find(x => x.id === m.meanLang)) || { name: m.meanLang };
    const musicOn = (s.settings.music || 'mid') !== 'off';
    const slowOn = s.settings.slow === true;

    openDrawer(t('me'), scroll => {
      // 诚实的三个数字：能说下来的对话 / 能说的 / 听得懂的（生疏了不减总数）
      const stat = document.createElement('div');
      stat.className = 'te-sh-stat';
      const cols = [
        [stats.talks, t('me.talks')],
        [stats.say, t('me.say')],
        [stats.hear, t('me.hear')],
      ];
      stat.innerHTML = cols.map(([n, lbl]) => '<div><b>' + n + '</b><span>' + m.esc(lbl) + '</span></div>').join('');
      scroll.appendChild(stat);

      // 1. 在学哪门语言
      scroll.appendChild(makeRow({
        id: 'learn', icon: 'globe', t: t('me.learn'), val: t('lang.' + m.lang),
        onTap: () => openTargetPicker(),
      }));
      // 2. 界面语言
      scroll.appendChild(makeRow({
        id: 'ui', icon: 'globe', t: t('lang.ui'), val: uiObj.full || uiObj.name,
        onTap: () => openUiPicker(),
      }));
      // 3. 意思的语言
      scroll.appendChild(makeRow({
        id: 'mean', icon: 'chat', t: t('me.mean'),
        val: m.lang === 'en' && m.meanLang === 'en' ? t('lang.simple') : (meanObj.full || meanObj.name),
        onTap: () => openMeanPicker(),
      }));
      // 4. 音乐
      scroll.appendChild(makeRow({
        id: 'music', icon: 'spk', t: t('me.music'), val: t(musicOn ? 'me.on' : 'me.off'), on: musicOn,
        onTap: () => {
          s.settings.music = musicOn ? 'off' : 'mid';
          if (e.musicVol) e.musicVol();
          if (e.sceneMusic) e.sceneMusic();
          m.save();
          openMeSheet();
        },
      }));
      // 5. 念慢一点
      scroll.appendChild(makeRow({
        id: 'slow', icon: 'slow', t: t('me.slow'), val: t(slowOn ? 'me.on' : 'me.off'), on: slowOn,
        onTap: () => {
          s.settings.slow = !slowOn;
          m.save();
          openMeSheet();
        },
      }));
      // 6. 现在不能说 / 7. 现在听不见（默认开关）
      scroll.appendChild(makeRow({
        id: 'mute', icon: 'nomic', t: t('me.mute'), val: t(md.mute ? 'me.on' : 'me.off'), on: md.mute,
        onTap: () => {
          m.setMode({ mute: !md.mute, deaf: md.deaf });
          openMeSheet();
        },
      }));
      scroll.appendChild(makeRow({
        id: 'deaf', icon: 'noear', t: t('me.deaf'), val: t(md.deaf ? 'me.on' : 'me.off'), on: md.deaf,
        onTap: () => {
          m.setMode({ mute: md.mute, deaf: !md.deaf });
          openMeSheet();
        },
      }));
      // 8. 账号和会员（云端模式才有）
      if (window.EchoCloud && EchoCloud.on && window.EchoAccount && EchoAccount.accountSheet) {
        scroll.appendChild(makeRow({
          id: 'acc', icon: 'me', t: t('me.acc'),
          onTap: () => {
            closeOverlay();
            m.ensureAdult('buy', () => EchoAccount.accountSheet());
          },
        }));
      }
      // 9. 家长设置（孩子需密码）
      scroll.appendChild(makeRow({
        id: 'parent', icon: 'gear', t: t('me.parent'),
        onTap: () => {
          closeOverlay();
          m.ensureAdult('parent', () => { if (e.parentSet) e.parentSet(); else if (e.settingsSheet) e.settingsSheet(); });
        },
      }));
      // 10. 更多设置
      scroll.appendChild(makeRow({
        id: 'set', icon: 'gear', t: t('me.set'),
        onTap: () => {
          closeOverlay();
          if (e.settingsSheet) e.settingsSheet();
        },
      }));
      // 11. 以前的练习（§1、§14：回到老的闯关首页）
      scroll.appendChild(makeRow({
        id: 'old', icon: 'walk', t: t('me.old'),
        onTap: () => {
          closeOverlay();
          e.RT.oldHome = true;
          document.body.classList.remove('te-home');
          e.renderHome();
        },
      }));
      // 12. 删掉第一天的录音（有才显示）
      const F = window.TeachLesson && TeachLesson.first;
      if (F && F.has && F.drop) {
        const addDel = () => {
          if (!scroll.isConnected || scroll.querySelector('[data-me="voice"]')) return;
          scroll.appendChild(makeRow({
            id: 'voice', icon: 'x', t: t('me.voice'),
            onTap: () => {
              Promise.resolve(F.drop()).then(() => {
                lastDay1 = false;
                e.toast(t('me.voice.ok'));
                openMeSheet();
              });
            },
          }));
        };
        if (lastDay1 === true) addDel();
        else Promise.resolve(F.has()).then(has => { lastDay1 = has; if (has) addDel(); }).catch(() => {});
      }
    });
  }

  function openTargetPicker() {
    const m = M(), e = E();
    const list = (window.TeachStart && TeachStart.TARGETS) || [
      { id: 'en', native: 'English' }, { id: 'es', native: 'Español' },
      { id: 'ja', native: '日本語' }, { id: 'zh', native: '中文' },
    ];
    openDrawer(t('me.more'), scroll => {
      list.forEach(item => {
        scroll.appendChild(makeRow({
          icon: item.id === m.lang ? 'ok' : 'globe',
          t: item.native,
          sub: t('lang.' + item.id),
          on: item.id === m.lang,
          onTap: () => {
            closeOverlay();
            if (item.id === m.lang) return;
            if (e && e.courseGo) e.courseGo(item.id);
          },
        }));
      });
    });
  }

  function openUiPicker() {
    const m = M(), e = E();
    const langs = (window.EchoI18n && EchoI18n.LANGS) || [];
    openDrawer(t('lang.ui'), scroll => {
      langs.forEach(l => {
        scroll.appendChild(makeRow({
          icon: l.id === m.ui ? 'ok' : 'globe',
          t: l.full || l.name,
          on: l.id === m.ui,
          onTap: () => {
            closeOverlay();
            if (l.id === m.ui) return;
            if (e && e.setUi) e.setUi(l.id, () => {
              // 界面语言换了，如果没单独设过意思语言，顺手重装新意思包
              if (!e.S.settings.mean) m.setMean('').then(() => render(boxEl));
              else render(boxEl);
            });
          },
        }));
      });
    });
  }

  function openMeanPicker() {
    const m = M();
    const langs = (window.EchoI18n && EchoI18n.LANGS) || [];
    const valid = langs.filter(l => window.TeachMean && TeachMean.pair(m.lang, l.id));
    openDrawer(t('me.mean'), scroll => {
      valid.forEach(l => {
        const label = m.lang === 'en' && l.id === 'en' ? t('lang.simple') : (l.full || l.name);
        scroll.appendChild(makeRow({
          icon: l.id === m.meanLang ? 'ok' : 'chat',
          t: label,
          on: l.id === m.meanLang,
          onTap: () => {
            closeOverlay();
            if (l.id === m.meanLang) return;
            m.setMean(l.id).then(() => render(boxEl));
          },
        }));
      });
    });
  }

  function back() { return closeOverlay(); }

  window.TeachHome = { render, stop, back, actions: () => ({}), openMe: openMeSheet, openTalk: openTalkSheet, pickSample, day1Milestone };
})(typeof window !== 'undefined' ? window : globalThis);
