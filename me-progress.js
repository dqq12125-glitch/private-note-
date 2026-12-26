// 「我的进度」那一页（方案 §3.1、§5.3）：13 岁以上的人看的，代替家长的周报。所有写「周报」的入口都开它（game.js 的 ACT.report、teach/home.js 的「我的」）。
//
// EchoProgress.open() → bool   打开（孩子、家庭版、没有新教学的给 false，照旧开周报）
// EchoProgress.close()、.back() → bool（返回键）、.isOpen()
// EchoProgress.data()          这一页要写的数，全是存档里真有的：{ week, did, said, fresh, fade, skip, none }（测试也看它）
//
// 只写真的发生过的：
//   这一周     game.js 的 weekNow()，和家长周报同一份数
//   办成过的事  S.talk.scenes（talk-scenes-ui.js 记的），办成没有问 TALK_SCENES.result
//   自己说下来过 = teach/plan.js 的 proof 记了两个不同的日子（整段出声、七成以上没看提示）；学过 = 真的上完了，跳过的不算
//   没有：连续天数、排名、百分比、等级、发音分数（没有依据的不写）
(function (root) {
  'use strict';
  const WHO = () => root.EchoWho, T = () => root.EchoTeach, G = () => T() && T().E, I = () => root.EchoI18n;
  const t = (k, v) => (I() ? I().t(k, v) : k), esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const FEW = 3;   // 每一组先摆几条，别的点「看全部」
  let wrap = null, K = null, all = {}, ro = null;

  // ---------- 数 ----------
  function data() {
    const m = T(), e = G(), out = { week: null, did: [], said: [], fresh: [], fade: 0, skip: false, none: true };
    if (!m || !e) return out;
    try { out.week = e.weekNow ? e.weekNow() : null; } catch (x) { /* 没有聊天模块 */ }
    // 办成过的事：只写他现在能看的、这种界面语言有字的那几件
    const X = root.TALK_SCENES, sc = (e.S.talk && e.S.talk.scenes) || {};
    if (X && X.byId && WHO().can('scenes')) Object.keys(sc).forEach(id => {
      const s = X.byId(id), r = sc[id], v = s && r && WHO().ok(s.for) && X.result(id, r.ok) && X.result(id, r.ok).done ? X.view(id, { ui: m.ui, lang: m.lang }) : null;
      if (v) out.did.push({ id, t: v.title, said: typeof r.said === 'string' ? r.said : '', at: +r.t || 0 });
    });
    out.did.sort((a, b) => b.at - a.at);
    const C = m.course, W = m.mean, P = m.plan, N = m.know;
    if (C && W && P && N) {
      const d = N.data(), done = d.done || {}, talks = d.talks || {}, day = N.day();
      const put = (key, learned, txt, job) => {
        const tk = talks[key] || [0, 0, 0], own = tk[0] >= 2;
        if (!txt || !(own || learned)) return;
        (own ? out.said : out.fresh).push({ key, t: txt, job, at: own ? tk[2] : learned, wk: own && tk[0] === 2 && day - tk[2] < 7 });   // wk：第二次就在这七天里 = 这一周新添的
      };
      C.units.forEach(u => {
        u.lessons.forEach(l => {
          const e1 = done[l.id], tk = C.get(l.talk);
          put(l.id, e1 && e1.b != null ? e1.b || 1 : 0, W.can(l.id) || W.title(l.id), tk ? { kind: 'again', unit: u.z, lesson: l.id, talk: l.talk, who: tk.who, min: 2, also: [] } : null);
        });
        const b = done[u.z + '.big'], bt = u.big && C.get(u.big);
        put(u.z + '.big', b && b.p != null ? b.p || 1 : 0, W.can(String(u.z)) || W.title(String(u.z)), bt ? { kind: 'again', unit: u.z, lesson: u.lessons[u.lessons.length - 1].id, talk: u.big, who: bt.who, min: 2, also: [] } : null);
      });
      const late = (a, b) => b.at - a.at;
      out.said.sort(late); out.fresh.sort(late);
      try { out.fade = P.stats().rusty | 0; out.skip = !!(root.TeachHome && TeachHome.skippedAll && TeachHome.skippedAll(P.today())); } catch (x) { /* 课还没装好 */ }
    }
    const w = out.week;
    out.none = !out.did.length && !out.said.length && !out.fresh.length && !(w && (w.sec || w.lines || w.les || w.words.length));
    return out;
  }

  // ---------- 样子（只在打开过以后插一次）----------
  const CSS = [
    '.te.pg{position:fixed;inset:0;z-index:45;background:linear-gradient(180deg,#86c7ee 0,#cdeafa 150px,#dcf2fa 190px,transparent 190px),var(--sand)}',
    '.te.pg .pg-bar{position:relative;z-index:9;display:grid;grid-template-columns:48px minmax(0,1fr) 48px;align-items:center;gap:8px;margin:var(--st) calc(var(--pad) + var(--sr)) 0 calc(var(--pad) + var(--sl));min-height:48px}',
    '.te.pg .pg-bar h1{font-family:var(--te-ft);font-weight:800;font-size:var(--fs-title);line-height:1.15;text-align:center;text-wrap:balance}',
    '.te.pg .pg-body{position:absolute;left:0;right:0;bottom:0;top:calc(var(--st) + 54px);z-index:7;overflow:hidden auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}',
    '.te.pg .pg-sand{position:absolute;left:0;right:0;top:86px;bottom:0;min-height:calc(100% - 86px);z-index:-1}',
    '.te.pg .pg-in{position:relative;z-index:8;display:grid;grid-template-columns:minmax(0,1fr);gap:18px;align-items:start;max-width:620px;margin:0 auto;padding:8px calc(var(--pad) + var(--sr)) calc(var(--sb) + 22px) calc(var(--pad) + var(--sl))}',
    '.te.pg .pg-col{display:flex;flex-direction:column;gap:18px;min-width:0}',
    '.te.pg .pg-go{display:flex;flex-direction:column;align-items:center;gap:8px}.te.pg .pg-go .te-note{text-align:center}',
    '.te.pg .pg-sec{display:flex;flex-direction:column;gap:9px;min-width:0}',
    '.te.pg .pg-sec>h2{font-family:var(--te-ft);font-weight:800;font-size:calc(20px * var(--z));line-height:1.2}',
    '.te.pg .pg-sec h3{font-size:calc(15.5px * var(--z));font-weight:800;color:var(--ink2);line-height:1.3;margin:2px 0 0;padding:0}',
    '.te.pg .pg-card{background:var(--paper);border:2px solid var(--line);border-radius:14px;box-shadow:0 3px 0 rgba(59,42,32,.22);min-width:0}',
    // 这一周：四格，每格一句话，数大一点
    '.te.pg .pg-week{display:grid;grid-template-columns:1fr 1fr;list-style:none}',
    '.te.pg .pg-week li{padding:11px 12px;font-size:calc(15.5px * var(--z));line-height:1.3;color:var(--ink2);min-width:0;overflow-wrap:break-word}',
    '.te.pg .pg-week li:nth-child(odd){border-inline-end:2px dashed rgba(59,42,32,.2)}.te.pg .pg-week li:nth-child(n+3){border-top:2px dashed rgba(59,42,32,.2)}',
    '.te.pg .pg-week b{font-family:var(--te-ft);font-size:1.65em;line-height:1;color:var(--thread-d);margin:0 1px}',
    '.te.pg .pg-words{padding:9px 12px 11px;border-top:2px dashed rgba(59,42,32,.2);font-size:calc(15.5px * var(--z));line-height:1.45;color:var(--ink);overflow-wrap:anywhere}',
    '.te.pg .pg-sec>small{font-size:14px;font-weight:700;line-height:1.35;color:var(--ink2)}',
    // 能做的事、办成过的事：一条一行
    '.te.pg .pg-list{list-style:none}',
    '.te.pg .pg-list li{display:flex;align-items:center;gap:10px;padding:10px 12px;min-height:50px;min-width:0}',
    '.te.pg .pg-list li+li{border-top:2px dashed rgba(59,42,32,.18)}',
    '.te.pg .pg-list .te-ic{width:22px;height:22px;color:#2c6428}',
    '.te.pg .pg-list .tx{flex:1 1 auto;min-width:0;font-size:calc(16.5px * var(--z));line-height:1.32;overflow-wrap:break-word}',
    '.te.pg .pg-list .tx q{display:block;quotes:none;font-weight:800;color:var(--thread-d);margin-top:3px}',
    '.te.pg .pg-list .tx em{display:inline-block;font-size:13.5px;font-weight:800;color:#2c6428;background:#e3f0d3;border-radius:7px;padding:1px 7px;margin-inline-start:6px;white-space:nowrap}',
    '.te.pg .pg-list .tx small{display:block;font-size:14px;font-weight:700;line-height:1.35;color:var(--ink2);margin-top:2px;overflow-wrap:anywhere}.te.pg .pg-list time{flex:none;font-size:14px;color:var(--ink2)}',
    '.te.pg .pg-list .te-chip{flex:none;max-width:44%;padding:4px 11px;font-size:calc(15px * var(--z));text-align:center}',
    '.te.pg .pg-leg .set{margin:0;padding:11px 12px;background:var(--paper);border:2px solid var(--line);border-radius:14px;box-shadow:0 3px 0 rgba(59,42,32,.22)}.te.pg .pg-leg .set+.set{margin-top:9px}.te.pg .pg-leg label{display:block;font-family:var(--te-ft);font-weight:800;font-size:calc(17.5px * var(--z))}.te.pg .pg-leg ul{list-style:none;margin:4px 0;padding:0;font-size:calc(15.5px * var(--z));line-height:1.42}.te.pg .pg-leg small{font-size:14px;font-weight:700;line-height:1.35;color:var(--ink2)}',
    '.te.pg .pg-more{align-self:center;margin:-4px 0 -6px}',
    '.te.pg .pg-line{display:flex;align-items:center;gap:10px;padding:10px 12px;font-size:calc(16px * var(--z));line-height:1.35}.te.pg .pg-line .te-ic{color:var(--sun-d)}.te.pg .pg-line span{flex:1 1 auto;min-width:0}.te.pg .pg-line .te-chip{flex:none;padding:4px 13px;font-size:calc(15px * var(--z))}',
    // 横过来、平板：两栏，左边「继续」和这一周，右边能做的事
    '.te.pg.te-w .pg-in,.te.pg.te-l .pg-in{max-width:1080px}',
    '.te.pg.te-w .pg-in.two,.te.pg.te-l .pg-in.two{grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:22px}',
    '.te.pg.te-w .pg-sand{top:60px;min-height:calc(100% - 60px)}.te.pg.te-w .pg-sand>i{-webkit-mask:var(--edge-h) 0 0/100% 40px no-repeat,linear-gradient(#000,#000) 0 39px/100% calc(100% - 39px) no-repeat;mask:var(--edge-h) 0 0/100% 40px no-repeat,linear-gradient(#000,#000) 0 39px/100% calc(100% - 39px) no-repeat}',
    '.te.pg.te-w .pg-bar{margin-top:max(8px,env(safe-area-inset-top,0px))}.te.pg.te-w .pg-body{top:calc(max(8px,env(safe-area-inset-top,0px)) + 52px)}',
    '.te.pg .pg-go .te-go{max-width:460px}',
    '@media (prefers-reduced-motion:reduce){.te.pg *{transition-property:none!important}}',   // 手机开了「减弱动态效果」：换大小那一下要马上到位，不然按钮的底照旧的大小画
    // 「随便聊（AI）」单独一页（game.js 的 freeTalk）：老首页的页签、每日任务、课本单元、页脚都收起来
    'body.free-talk #topbar,body.free-talk #tabs,body.free-talk #quests,body.free-talk #mon-home,body.free-talk #mon-go,body.free-talk #quiz-home,body.free-talk #home>.foot{display:none!important}',
    // 「今天的聊天任务」（.tk-prog）是孩子先学再玩用的，不写；「正在学的单元」那圈边（.now）也不画
    // 底色、纸、线和新首页一样：上面一截天，下面沙滩；往下滚的时候返回那个圆钮一直在
    'body.free-talk{--foam:#faeccd;--line:rgba(59,42,32,.22);background:linear-gradient(180deg,#86c7ee 0,#cdeafa 130px,#faeccd 230px) #faeccd;background-attachment:fixed}',
    'body.free-talk #talk-home{font-family:"Nunito","PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",system-ui,sans-serif}body.free-talk #talk-home:lang(ja),body.free-talk #talk-home:lang(zh-Hant){font-family:inherit}',
    'body.free-talk .tk-home{margin-top:0}body.free-talk .ac-strip>span{min-width:8em}body.free-talk .tk-card.now{outline:0}body.free-talk .tk-prog{display:none}body.free-talk :is(.tk-intro,.tk-card,.tk-topic,.ac-strip){background:#fffaec;border:2px solid #3b2a20;box-shadow:0 3px 0 rgba(59,42,32,.22)}body.free-talk .tk-list{display:flex;flex-direction:column;gap:10px}body.free-talk .tk-h{margin-top:10px;color:#414b53}',
    'body.free-talk #talk-home{padding-top:max(10px,env(safe-area-inset-top,0px))}',
    '.ftk-back{position:sticky;top:max(10px,env(safe-area-inset-top,0px));z-index:5;width:48px;height:48px;margin-bottom:-48px;border-radius:50%;display:grid;place-items:center;background:#fffaec;border:2px solid #3b2a20;box-shadow:0 3px 0 rgba(59,42,32,.32);color:#1f2d3a;padding:0}.ftk-back svg{width:22px;height:22px}.ftk-back:active{transform:translateY(2px)}',
    '.ftk-h{display:grid;place-items:center;min-height:48px;margin:0 0 12px;padding:0 56px;font-family:"Baloo 2","Hiragino Maru Gothic ProN","PingFang SC","Hiragino Sans GB","Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",system-ui,sans-serif;font-weight:800;font-size:23px;line-height:1.15;text-align:center;text-wrap:balance;color:#1f2d3a}',
    // 横过来：左边剩几分钟和说明，右边一列人
    '@media (orientation:landscape) and (max-height:600px){body.free-talk #home{display:block}body.free-talk .tk-home{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:10px 18px;align-items:start}body.free-talk .tk-home>*{grid-column:1;margin:0}body.free-talk .tk-home>.tk-list{grid-column:2;grid-row:1/span 9}.ftk-h{margin-bottom:4px}}',
  ].join('\n');
  function css() {
    if (document.getElementById('pg-css')) return;
    const st = document.createElement('style'); st.id = 'pg-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // ---------- 画 ----------
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const ic = n => root.TeachKite.icon(n);
  const plain = s => String(s).replace(/^[^\p{L}\p{N}]+/u, '');   // 「📅 这一周」在这一页不要前面的小图
  // 一句话里的那个数写大一点（每种语言数在哪儿不一样，所以整句一起写）
  const num = (k, n) => esc(t(k, { n })).replace(String(n), '<b>' + n + '</b>');
  const sec = title => { const s = el('section', 'pg-sec'); if (title) s.appendChild(el('h2', '', esc(title))); return s; };

  function weekCard(d) {
    const w = d.week, s = sec(plain(t('g.wk.h'))), sep = ' · ', box = el('div', 'pg-card');
    s.dataset.pg = 'week';
    box.appendChild(el('ul', 'pg-week', '<li>' + (w.min || !w.sec ? num('g.wk.min', w.min) : esc(t('g.wk.min0'))) + '</li><li>' + num('te.me.spoke', w.lines) + '</li><li>' + num('g.wk.words', w.words.length) + '</li><li>' + num('g.wk.les', w.les) + '</li>'));
    if (w.words.length) { const p = el('p', 'pg-words', esc(w.words.slice(0, 12).join(sep) + (w.words.length > 12 ? ' …' : ''))); p.lang = T().lang; box.appendChild(p); }
    s.appendChild(box);
    s.appendChild(el('small', '', esc(t('te.me.voice.how')) + ' ' + esc(t('g.wk.d'))));
    // 最近几次聊天：和谁、说了几句、用上了哪几个学过的词（聊天记录里真有的）
    let rc = []; try { rc = root.EchoTalk && EchoTalk.recent ? EchoTalk.recent(10).filter(r => r.voice > 0) : []; } catch (x) { /* 没有聊天模块 */ }
    if (rc.length) {
      s.appendChild(el('h3', '', esc(t('g.wk.cards'))));
      const box2 = list('chats', rc, r => el('li', '', ic('chat') + '<span class="tx">' + esc(t('g.wk.card', { name: r.name, n: r.voice })) + (r.used.length ? '<small>' + esc(t('g.wk.used', { w: r.used.join(sep) })) + '</small>' : '') + '</span><time>' + esc(new Date(r.t).toLocaleDateString(I() ? I().locale() : undefined, { month: 'numeric', day: 'numeric' })) + '</time>'));
      box2[0].dataset.pg = 'chats'; s.append(...box2);
    }
    return s;
  }
  // 一组：先摆几条，点「看全部」全摆出来
  function list(id, items, row) {
    const ul = el('ul', 'pg-card pg-list'), out = [ul];
    (all[id] ? items : items.slice(0, FEW)).forEach(x => ul.appendChild(row(x)));
    if (!all[id] && items.length > FEW) { const b = K.plain({ t: t('pg.all'), onTap: () => { all[id] = 1; render(true); } }); b.classList.add('pg-more'); b.dataset.pg = 'all-' + id; out.push(b); }
    return out;
  }
  function didCard(d) {
    const s = sec(t('pg.did', { n: d.did.length })); s.dataset.pg = 'did';
    s.append(...list('did', d.did, x => {
      const li = el('li', '', ic('ok') + '<span class="tx">' + esc(x.t) + (x.said ? '<q lang="' + esc(T().lang) + '">' + esc(x.said) + '</q>' : '') + '</span>');
      return li;
    }));
    return s;
  }
  function canCard(d) {
    const s = sec(t('pg.can')), wk = plain(t('g.wk.h')); s.dataset.pg = 'can';
    if (d.said.length) {
      s.appendChild(el('h3', '', esc(t('pg.said', { n: d.said.length }))));
      s.append(...list('said', d.said, x => el('li', '', ic('ok') + '<span class="tx">' + esc(x.t) + (x.wk ? '<em>' + esc(wk) + '</em>' : '') + '</span>')));
    }
    if (d.fresh.length) {
      s.appendChild(el('h3', '', esc(t('pg.new', { n: d.fresh.length }))));
      s.append(...list('fresh', d.fresh, x => {
        const li = el('li', '', '<span class="tx">' + esc(x.t) + '</span>');
        if (x.job) { const b = K.chip({ icon: 'again', t: t('pg.again'), onTap: () => { close(); T().open(x.job); } }); b.dataset.pg = 'again'; b.dataset.key = x.key; li.appendChild(b); }
        return li;
      }));
    }
    return s;
  }
  // 和传说怪兽说话的那几次（legend.js 的记录，孩子的那份在家长设置里）：说了几分钟、自己说了几句、下次练哪节。没说过就没有
  function legCard() {
    let h = ''; try { h = root.EchoLegend && EchoLegend.parentHTML ? EchoLegend.parentHTML() : ''; } catch (x) { /* 还没装好 */ }
    if (!h) return null;
    const s = el('section', 'pg-sec pg-leg', h); s.dataset.pg = 'leg'; return s;
  }
  function goCard(d) {
    const nx = root.TeachHome && TeachHome.next ? TeachHome.next() : null, s = el('section', 'pg-go'); s.dataset.pg = 'go';
    if (d.skip) s.appendChild(K.note(t('te.home.skip.p')));
    else if (d.none && nx && nx.kind === 'lesson') s.appendChild(K.note(t('pg.empty')));
    if (nx) {
      // 「继续」只跟在一节课的名字前面；「和谁聊」「去冒险」这些本来就是一句话
      const b = K.go({ t: nx.kind === 'lesson' ? t('pg.go', { t: nx.t }) : nx.t, sub: nx.sub, onTap: () => { close(); nx.go(); } });
      b.dataset.pg = 'main'; s.appendChild(b);
    }
    if (d.skip) { const b = K.plain({ t: t('pg.list'), onTap: () => { close(); home(); TeachHome.openList(); } }); b.dataset.pg = 'list'; s.appendChild(b); }
    return s;
  }
  function fadeCard(d) { const s = el('div', 'pg-card pg-line', ic('wind') + '<span>' + esc(t('pg.fade', { n: d.fade })) + '</span>'); s.dataset.pg = 'fade'; return s; }
  function dayOne(box) {
    const F = root.TeachLesson && TeachLesson.first; if (!F || !F.has) return;
    Promise.resolve(F.has()).then(has => {
      if (!has || !box.isConnected) return;
      const s = el('div', 'pg-card pg-line', ic('spk') + '<span>' + esc(t('te.home.day1')) + '</span>'); s.dataset.pg = 'day1';
      s.appendChild(K.chip({ icon: 'play', t: t('te.hear'), onTap: () => { try { F.play(); } catch (e) { /* 放不了就算了 */ } } }));
      box.appendChild(s);
    }).catch(() => { /* 录音那个库打不开：不摆 */ });
  }
  const home = () => { const e = G(); if (e && e.RT.scr !== 'home' && e.goHome) e.goHome(); };

  function render(keep) {
    if (!wrap || !K) return;
    const body = wrap.querySelector('.pg-body'), top = keep ? body.scrollTop : 0, d = data(), box = el('div', 'pg-in');
    const a = el('div', 'pg-col'), b = el('div', 'pg-col');
    a.appendChild(goCard(d));
    if (d.week && !d.none) a.appendChild(weekCard(d));
    if (d.did.length) b.appendChild(didCard(d));
    if (!d.skip && (d.said.length || d.fresh.length)) b.appendChild(canCard(d));
    const leg = legCard(); if (leg) (b.firstChild ? b : a).appendChild(leg);
    if (d.fade > 0 && !d.skip) b.appendChild(fadeCard(d));
    const more = el('div', 'pg-col'); (b.firstChild ? b : a).appendChild(more);
    box.appendChild(a); if (b.firstChild) { box.appendChild(b); if (b.children.length > 1 || d.did.length || d.said.length || d.fresh.length) box.classList.add('two'); }
    body.innerHTML = '';
    body.appendChild(el('div', 'te-sand pg-sand', '<i></i>')); body.appendChild(box);
    body.scrollTop = top;
    dayOne(more);
  }

  function open() {
    const m = T(), W0 = WHO();
    if (!W0 || !W0.can('myProgress') || !m || !m.on || !root.TeachKite || !G()) return false;
    close(); css(); all = {};
    wrap = el('div', 'te pg'); wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.id = 'my-progress';
    const bar = el('header', 'pg-bar'), x = el('button', 'te-x', ic('back')), h = el('h1', '', esc(t('te.me.parent')));
    x.type = 'button'; x.setAttribute('aria-label', t('te.back')); x.addEventListener('click', () => close());
    wrap.setAttribute('aria-label', h.textContent);
    bar.append(x, h, el('span'));
    wrap.append(bar, el('div', 'pg-body'));
    document.body.appendChild(wrap);
    K = root.TeachKite.mount(wrap, { lang: m.lang, mean: m.ui });
    render();
    // 课和意思还没装好（刚开机、刚换了意思的语言）：装好了再画一次；装不上就只有这一周的数
    const me = wrap;
    if (m.ready) Promise.resolve(m.ready()).then(() => { if (wrap === me) render(true); }).catch(() => { /* 这一页已经画了能画的 */ });
    return true;
  }
  function close() {
    if (!wrap) return false;
    const w = wrap; wrap = null;
    try { if (K && K.destroy) K.destroy(); } catch (e) { /* 忽略 */ }
    K = null; w.remove();
    return true;
  }
  if (typeof document !== 'undefined') document.addEventListener('keydown', e => { if (e.key === 'Escape' && wrap) close(); });

  const api = { open, close, back: close, isOpen: () => !!wrap, data, css };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoProgress = api;
})(typeof window !== 'undefined' ? window : globalThis);
