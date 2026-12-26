// 回声岛 · 教学首页、「再聊一次」、「我的」（window.TeachHome）。合同 tools/teach/TEACH.md §3、§3.1，画面 DESIGN.md。
//
// ==================== 接口（供 teach/app.js 调）====================
// TeachHome.render(box)    在 #teach-home 里画首页（可反复调；三种主状态 + 捡回来 + 大聊天 + 全部完成）
// TeachHome.stop()         收掉（进上课 / 进大地图 / 切旧首页时）
// TeachHome.back() → bool  处理返回键（先关「我的」「再聊一次」这类盖在上面的小页）
// TeachHome.actions()      给 game.js 的 ACT 钩子
// TeachHome.openMe()       打开「我的」小页；TeachHome.openTalk() 打开「再聊一次」小页；TeachHome.openList() 全部的课（课都跳过了的人）
// TeachHome.next()         首页那个大按钮现在是什么：{ kind, t 去做什么, sub, go() }，「我的进度」最上面的「继续」照着它（me-progress.js）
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
  const PG = (k, v) => (window.EchoI18n ? EchoI18n.t('pg.' + k, v) : '');   // 13 岁以上那几页的字（who-texts.js）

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
  // 13 岁以上：「今天办一件事」那张卡（talk-scenes-ui.js 的 EchoScenes.card()，给一段 HTML）；没有就还是今天的话题。孩子没有这张卡
  function sceneCard() {
    const W0 = window.EchoWho, X = window.EchoScenes;
    if (!W0 || !W0.can('scenes') || !X || !X.card) return null;
    let html = null;
    try { html = X.card(); } catch (e) { html = null; }
    if (!html) return null;
    const box = document.createElement('div');
    box.className = 'te-sh-scene'; box.dataset.home = 'scene'; box.innerHTML = html;
    return box;
  }
  // 课全是跳过的（试说两段都过了，teach/start.js 的 claimAllDone 把 65 节都记成跳过），还没都补上：不能写「你都上完了」。只给 13 岁以上的换
  function skippedAll(job) {
    const W0 = window.EchoWho, m = M(), C = m.course, d = m.know ? m.know.data().done || {} : {};
    return !!(job && job.kind === 'end' && W0 && W0.pub() && !W0.child() && C && C.lessons.every(l => d[l.id] && d[l.id].s) && C.lessons.some(l => d[l.id].b == null));
  }
  // 这里开没开聊天（EchoAccount.shut：'' 开着；关着、还没问到都算没开）。家庭版一直是 ''。没开的：和人聊的几样都不摆，孩子也是
  function chatShut() { const A = window.EchoAccount; return A && A.shut ? A.shut('talk') : ''; }
  // 今天的话题（没开通聊天、这门语言不能聊的时候没有）
  function topicNow() {
    const TK = window.EchoTalk;
    if (chatShut()) return null;
    try { return (TK && TK.canTry && TK.canTry() && TK.topicToday && TK.topicToday()) || null; } catch (e) { return null; }
  }
  function next() {
    const m = M(), P = m.plan, W = m.mean;
    if (!P || !W) return null;
    let job = P.today();
    const adv = { kind: 'adv', t: t('home.adv'), sub: '', go: () => { if (E() && E().play) E().play(); } };
    if (skippedAll(job)) {
      const tp = topicNow();
      if (tp) return { kind: 'topic', t: t('home.topic', { t: tp.label }), sub: '', go: () => EchoTalk.openTopic() };
      // 还没同意以前不去问服务器，英语以外的课不知道能不能聊，所以没有话题：上面写着「先找人聊聊」，给「随便聊」，同意、登录以后就知道了
      return window.EchoTalk && EchoTalk.relayUrl && !EchoWho.agreed() && !chatShut() ? { kind: 'ai', t: t('home.ai'), sub: '', go: openAi } : adv;
    }
    if (job.kind === 'done' && job.more) job = job.more;
    if (job.kind === 'done') return adv;
    if (job.kind === 'end') {
      const rev = job.also && job.also[0];
      return rev ? { kind: 'old', t: t('home.old'), sub: t('home.min', { n: rev.min }), go: () => m.open(rev) } : adv;
    }
    const sub = job.min ? t('home.min', { n: job.min }) : '', go = () => m.open(job);
    if (job.kind === 'use') return { kind: 'use', t: m.tell(job.lesson, job.who), sub, go: () => m.errand(job.lesson) };
    if (job.kind === 'back') return { kind: 'back', t: t('home.pick'), sub, go };
    if (job.kind === 'island' || job.kind === 'again') return { kind: job.kind, t: t('home.isl.go', { name: m.name(job.who) }), sub, go };
    return { kind: 'lesson', lesson: job.lesson, t: W.title(job.lesson) || W.can(job.lesson) || t('home.start'), sub, go };
  }

  function mountAi(dune, K, job, noTopic) {
    if (chatShut()) return;
    const TK = window.EchoTalk, I = window.EchoI18n, sc = noTopic ? null : sceneCard();
    if (sc) dune.appendChild(sc);
    if (!TK || !TK.canTry || !TK.canTry()) return;
    const ui = job.kind !== 'use' && TK.useInfo ? TK.useInfo() : null;
    if (ui) {
      const b = K.plain({ icon: 'chat', t: t('home.use.ai', { name: ui.name }), onTap: () => TK.openUse() });
      b.dataset.home = 'use-ai';
      dune.appendChild(b);
      dune.appendChild(K.note(t('home.use.ai.p')));
    }
    const tp = !sc && !noTopic && TK.topicToday ? TK.topicToday() : null;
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
        line.textContent = t('home.today', { n: brought.today, lang: M().courseName() });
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
    // 「一分钟说说你自己」（teach/minute.js）：第 1、3、6 座岛和最后一座岛的大聊天以后各摆一次，在大按钮下面、不挡着上课；说了「以后再说」就收走，「再聊一次」里一直找得到
    const mine = window.TeachMinute && TeachMinute.card(K, () => { if (stage) stage.sync(); });
    const rest = skip => { if (mine) scr.dune.appendChild(mine); mountAi(scr.dune, K, job, skip); if (!skip) mountNumbers(scr.dune, K, stats, brought); };   // skip：全部跳过、一节没上的大人，没有数字可写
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
    let skip = false, noAdv = false;   // skip 课都跳过了的人（skippedAll）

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
        t: m.tell(job.lesson, job.who),
        onTap: () => { m.errand(job.lesson); },
      });
      goBtn.dataset.home = 'main';
      scr.dune.appendChild(goBtn);
      scr.dune.appendChild(K.plain({
        t: t('home.not'),
        onTap: () => { P.notToday(); m.save(); render(box); },
      }));
      if (mine) scr.dune.appendChild(mine);
      mountAi(scr.dune, K, job);
    } else if (job.kind === 'done' || job.kind === 'end') {
      // 状态 3：今天够了 / 全部上完（傍晚光 + 飞起来的一串风筝 + 明天那一句）
      const v3 = K.view();
      const stringItems = [];
      for (let i = 0; i < 6; i++) stringItems.push(Object.assign(K.look(i), { on: true }));
      const strFrom = v3.wide ? [0.06, 0.72] : [0.14, 0.56];
      const strTo = v3.wide ? [0.46, 0.54] : [0.86, 0.45];
      // low：沙丘太高就收起来，不然从沙子上的字和按钮后面露出一角。孩子的先不动
      const strEl = K.string(stringItems, { from: strFrom, to: strTo, size: v3.wide ? 28 : 34, back: true, low: window.EchoWho && EchoWho.pub() && !EchoWho.child() ? Math.round(v3.h * 0.6) : 0 });
      strEl.style.zIndex = '5';
      if (!skippedAll(job)) scr.el.appendChild(strEl);   // 课都跳过了的人没有带回来的风筝

      if (job.kind === 'done' && hookObj) {
        const lk = K.look(4);
        const kEl = K.kite(Object.assign(kiteDataOf(hookObj, C), lk, {
          fill: 0, tilt: 2, romaji: false,
          onTap: () => speakObj(hookObj, hookWho),
        }));
        const tag = K.tag({
          t: t('home.tomorrow', { name: hookWho === 'rosa' ? t('home.rosa') : m.name(hookWho) }),
          say: () => speakObj(hookObj, hookWho),
        });
        scr.sky.appendChild(kEl);
        scr.sky.appendChild(tag);
        threadsToTie.push([kEl, tag]);
      }

      if (skippedAll(job)) {
        // 课都跳过了的人（13 岁以上）：先找人说话。大按钮 = 今天办一件事，没有情景的语言是今天的话题，都没有就去冒险
        const card = sceneCard(), nx = card ? null : next();
        noAdv = !!nx && nx.kind === 'adv';   // 大按钮已经是「去冒险」，下面不再摆一个
        scr.dune.appendChild(K.title(t('home.skip.h')));
        scr.dune.appendChild(K.note(t('home.skip.p')));
        if (card) { card.dataset.home = 'main'; scr.dune.appendChild(card); }
        else {
          const goBtn = K.go({ t: nx.t, sub: nx.sub, onTap: nx.go });
          goBtn.dataset.home = 'main';
          scr.dune.appendChild(goBtn);
        }
        skip = true;
      } else if (job.kind === 'end') {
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
      rest(skip);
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

      rest();
    }

    // 底部并排两个入口：[去冒险] [再聊一次]
    const advBtn = K.chip({ icon: 'walk', t: t('home.adv'), onTap: () => { if (E() && E().play) E().play(); } });
    advBtn.dataset.home = 'adv';
    // 课都跳过了的人：这里是「全部的课」（想补哪节点哪节），「再聊一次」的都没说过，不摆
    const talkBtn = skip ? K.chip({ icon: 'play', t: PG('list'), onTap: () => openListSheet() }) : K.chip({ icon: 'chat', t: t('home.talk'), onTap: () => openTalkSheet() });
    talkBtn.dataset.home = skip ? 'list' : 'talk';
    const bottomRow = K.row(noAdv ? [talkBtn] : [advBtn, talkBtn], { even: true });
    scr.dune.appendChild(bottomRow);
    mountVoice(scr.dune, bottomRow, job.unit || (job.more && job.more.unit) || 0);

    // 第 1 天录音的回听卡片（有且到了里程碑才插在底部按钮上面；上面那张在的时候先不摆，一次只问一件）
    if (!mine) checkDay1Offer(ms => {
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
  function openDrawer(title, buildBody, shut) {   // shut：最下面那个关掉的按钮写什么（不给就是「关闭」）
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

    inner.appendChild(K.plain({ t: shut || t('close'), onTap: close }));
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
      // 「一分钟说说你自己」：还没说过的去说，说过的去听（放在最上面，说了「以后再说」的在这儿找）
      if (window.TeachMinute) { const at = scroll.lastChild; TeachMinute.row(makeRow, closeOverlay).then(b => { if (b && scroll.isConnected) at.after(b); }).catch(() => {}); }
      // 13 岁以上：随便聊放最上面（学完以后下面有几十行，放最底下找不到）
      const top = window.EchoWho && EchoWho.pub() && !EchoWho.child();
      if (top) aiRow(scroll, done);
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
      if (!top) aiRow(scroll, done);
    });
  }

  // AI 聊天：第 2 座岛的大聊天过了或跳过以后才开，在「再聊一次」里（§3、§9）。
  // 孩子是老首页的「聊天」那一页；13 岁以上是单独一页（game.js 的 freeTalk：没有老首页的页签、每日任务和页脚）
  function aiRow(scroll, done) {
    const m = M(), big2 = done['2.big'];
    const aiUnlocked = !!(big2 && (big2.p != null || big2.s));
    if (!aiUnlocked || !window.EchoTalk || !EchoTalk.relayUrl) return;
    // 这里没开（EchoAccount.shut）：13 岁以上看到一句话，看不出哪个州的多一个「再查一次」；孩子、还没问到的什么都不摆
    const A = window.EchoAccount, why = chatShut();
    if (why) {
      if (why === 'ask' || EchoWho.child()) return;
      const n = K.note(A.shutText(why)); n.dataset.home = 'shut'; scroll.appendChild(n);
      if (why === 'state') scroll.appendChild(makeRow({ icon: 'chat', t: window.EchoI18n ? EchoI18n.t('shut.again') : '', onTap: () => { closeOverlay(); A.askPub(true).then(openAi); } }));
      return;
    }
    // 还没同意、没登录的 13 岁以上也看得到，点了再走那几步（首页的话题也是这样）
    const big = !!(window.EchoWho && EchoWho.pub() && !EchoWho.child());
    if (!(big && EchoTalk.canTry ? EchoTalk.canTry() : EchoTalk.relayUrl())) return;
    const row = makeRow({
      icon: 'chat',
      t: t('home.ai'),
      onTap: () => { closeOverlay(); openAi(); },
    });
    row.dataset.home = 'ai';
    scroll.appendChild(row);
  }
  function openAi() {
    M().ensureAdult('chat', () => {
      const e = E();
      if (!e) return;
      e.S.homeTab = 'talk';
      e.RT.oldHome = true;
      document.body.classList.remove('te-home');
      e.renderHome();
    });
  }

  // ==================== 「全部的课」（只给课都跳过了的人）：一座岛一段，点哪节上哪节 ====================
  function openListSheet() {
    const m = M(), C = m.course, W = m.mean;
    if (!C || !W || !m.know) return;
    const done = m.know.data().done || {};
    openDrawer(PG('list'), scroll => {
      scroll.appendChild(K.note(PG('list.p')));
      aiRow(scroll, done);
      C.units.forEach(u => {
        const h = document.createElement('p');
        h.className = 'te-sh-sec';
        h.textContent = t('home.isle', { n: u.z + 1 }) + ' · ' + (W.title(String(u.z)) || '');
        scroll.appendChild(h);
        u.lessons.forEach(l => {
          const e = done[l.id], row = makeRow({
            icon: e && e.b != null ? 'ok' : 'play', on: !!(e && e.b != null), t: W.title(l.id) || l.id, sub: W.can(l.id) || '',
            onTap: () => { closeOverlay(); m.open(l.id); },
          });
          row.dataset.lesson = l.id; row.style.flex = 'none';   // 有的说明要两行：别被挤扁
          scroll.appendChild(row);
        });
      });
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
      // 开口练习当天就能看到，能独立说的仍按跨天掌握数算。
      const stat = document.createElement('div');
      stat.className = 'te-sh-stat';
      const cols = [
        [stats.talks, t('me.talks'), t('me.talks.how')],
        [e.weekNow().lines, t('me.weekVoice'), t('me.voice.how')],
        [stats.hear, t('me.hear'), t('me.hear.how')],
      ];
      stat.innerHTML = cols.map(([n, lbl, note]) => '<div><b>' + n + '</b><span>' + m.esc(lbl) + '</span><small>' + m.esc(note) + '</small></div>').join('') +
        '<span class="alone">' + m.esc(t('me.alone', { n: stats.say })) + '</span>';
      scroll.appendChild(stat);

      // 13 岁以上：「我的进度」（me-progress.js），紧挨着上面三个数；没有「家长设置」和「以前的练习」
      const mine = !!(window.EchoWho && EchoWho.can('myProgress'));
      if (mine) {
        scroll.appendChild(makeRow({
          id: 'parent', icon: 'ok', t: t('me.parent'),
          onTap: () => { closeOverlay(); if (e.report) e.report(); },
        }));
      }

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
      // 8. 账号和会员（云端模式才有）。13 岁以下没有登录的门；以前登录过、还登着的看得到（能退出、管订阅、删账号）
      if (window.EchoCloud && EchoCloud.on && window.EchoAccount && EchoAccount.accountSheet && (!(window.EchoWho && EchoWho.child()) || EchoAccount.signed())) {
        scroll.appendChild(makeRow({
          id: 'acc', icon: 'me', t: t('me.acc'),
          onTap: () => {
            closeOverlay();
            m.ensureAdult('buy', () => EchoAccount.accountSheet());
          },
        }));
      }
      // 9. 家长设置（孩子需密码）
      if (!mine) scroll.appendChild(makeRow({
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
      // 11. 以前的练习（§1、§14：回到老的闯关首页）；13 岁以上没有
      if (!mine) scroll.appendChild(makeRow({
        id: 'old', icon: 'walk', t: t('me.old'),
        onTap: () => {
          closeOverlay();
          e.RT.oldHome = true;
          document.body.classList.remove('te-home');
          e.renderHome();
        },
      }));
      // 「一分钟说说你自己」的录音（有才显示）：多大、点开能听、能删
      if (window.TeachMinute) TeachMinute.row(makeRow, closeOverlay, true).then(b => { if (b && scroll.isConnected && !scroll.querySelector('[data-me="minute"]')) scroll.appendChild(b); }).catch(() => {});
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
            if (item.id !== m.lang && e && e.courseGo) switchAsk(item.id);
          },
        }));
      });
    });
  }
  // 换过去以前先说一声：那门语言有自己的一套怪兽，这边的都留着。不然一换过去，怪兽全不见了，会以为丢了
  function switchAsk(id) {
    const e = E(), name = window.EchoI18n ? EchoI18n.t('pk.name.' + id) : t('lang.' + id);
    openDrawer(t('me.sw.h', { lang: name }), (scroll, inner) => {
      scroll.appendChild(K.note(t('me.sw.p')));
      const go = K.go({ t: t('me.sw.go'), onTap: () => { closeOverlay(); e.courseGo(id); } }); go.dataset.me = 'switch';
      inner.appendChild(go);
    }, t('me.sw.no'));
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

  window.TeachHome = { render, stop, back, actions: () => ({}), openMe: openMeSheet, openTalk: openTalkSheet, openList: openListSheet, next, skippedAll, pickSample, day1Milestone };
})(typeof window !== 'undefined' ? window : globalThis);
