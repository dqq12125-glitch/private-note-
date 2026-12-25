// 换人、家长那道关、手机和账号对不上的那几页（方案 §2.1–§2.3、§5.2）。谁在用只问、只改 who.js；这里只管画面和先后。字在 who-texts.js（au.）。
// 都盖在最上面（#who-ui），不动下面开着的弹窗；关掉就回到原来那一页。
//
// EchoWhoUI.gate(kind, done, off)   要家长来的时候叫。过了关才叫 done({ how: 'pin' | 'gate' })，没过不叫；off() = 自己关掉了（可以不给）。开了那一页返回 true
//   kind：'raise' 改成 13 岁以上 / 'pin' 第一次设家长密码 / 'reset'、'restore' 清空、恢复 / 'account' 账号的事
//   设过家长密码的输密码（game.js 的 parentOk）；没设过的算一道两位数的乘法，自己打答案，错一次换一题，错 5 次等 10 分钟。
//   这道题只挡随手点，不是家长同意。家庭版没有这道关：返回 false。
// EchoWhoUI.pick(谁, done, off)     改成这个人：该过关的先过关，过了马上 EchoWho.set()，再叫 done(谁, how)。账号跟不跟着改、请家长看说明不在这里
// EchoWhoUI.ask({ note }, done, off)  四个选项问一次「谁来学？」，选了就按 pick 走
// EchoWhoUI.account(done, off)      登录好了、账号里还没写年龄：一句话问对不对，对了才写进账号。手机还没答过、登录过孩子账号的，先问四个选项
// EchoWhoUI.mix(done, off)          手机和账号对不上（low / kid / left，见 who.js 的 mix()）：出那一页，弄好了叫 done；本来就对得上直接叫 done
// EchoWhoUI.name('kid')             这种人叫什么（「9–12 岁」）
// EchoWhoUI.isOpen() / back() / close()
//
// 等 10 分钟：网页只能按手机时间算（who.js 的 gateLeft）。壳里有原生的计数就用原生的，两边谁说还要等就还要等：
//   EchoNative.gateStatus() → '{"waitSec":600}'，EchoNative.gateMiss() 记一次答错（返回同样的字），EchoNative.gateOk() 答对了清掉。没有这三个就只用网页的
(function (root) {
  'use strict';
  const doc = root.document || null, D = root.EchoI18n;
  const W = () => root.EchoWho || null, ACC = () => root.EchoAccount || null;
  const t = (k, v) => (D ? D.t(k, v) : k), h = (k, v) => (D ? D.h(k, v) : k);
  const young = b => b === 'kid' || b === 'small';
  const LIST = ['adult', 'teen', 'kid', 'small'], AGE = { teen: [13, 17], kid: [9, 12], small: [6, 8] };
  const name = b => (AGE[b] ? t('te.who.age', { a: AGE[b][0], b: AGE[b][1] }) : b === 'adult' ? t('te.who.adult') : '');

  // ---------- 那道题 ----------
  // 两个两位数。去掉一眼看得出来的：整十、11 的倍数
  const num = () => { for (;;) { const n = 13 + Math.floor(Math.random() * 86); if (n % 10 && n % 11) return n; } };
  const natFn = f => { try { return root.EchoNative && typeof root.EchoNative[f] === 'function' ? JSON.parse(root.EchoNative[f]() || '{}') || {} : {}; } catch (e) { return {}; } };
  const wait = () => Math.max(W().gateLeft(), (+natFn('gateStatus').waitSec || 0) * 1000);
  const miss = () => Math.max(W().gateMiss(), (+natFn('gateMiss').waitSec || 0) * 1000);

  const api = { gate, pick, ask, account, mix, name, init, isOpen: () => !!el, back, close: () => shut(true), T: { num, wait } };
  let G = null;                  // game.js 给的工具（account.js、teach/app.js 的 init 交过来）
  let el = null, cur = null;     // 开着的那一层、现在这一页 { off, keys }
  function init(g) {
    G = g || G;
    // 返回键：这一层开着就先关它（game.js 的 EchoBack 只认得下面那些）
    if (!init.on && typeof root.EchoBack === 'function') { init.on = true; const old = root.EchoBack; root.EchoBack = () => back() || old(); }
    return api;
  }

  // ---------- 那一层 ----------
  function shut(quiet) {
    const p = cur; cur = null;
    if (el) { el.remove(); el = null; }
    if (doc) doc.removeEventListener('keydown', onKey, true);
    if (!quiet && p && p.off) p.off();
  }
  function back() { if (!el) return false; shut(); return true; }
  // 画一页。o：{ id, html, on: { 名字: 按了做什么 }, off: 关掉以后, key: 按键 }
  function page(o) {
    if (!el) {
      el = doc.createElement('div');
      el.id = 'who-ui'; el.className = 'modal'; el.style.zIndex = 96;   // 比首次打开那几页、聊天、弹窗、向导都高
      el.addEventListener('click', e => {
        const b = e.target && e.target.closest ? e.target.closest('[data-w]') : null; if (!b || b.disabled || !cur) return;
        const f = b.dataset.w === 'off' ? () => shut() : cur.on[b.dataset.w]; if (f) f(b);
      });
      // 横着的小屏幕：图标让出来，不然下面的「请家长来」被最底下那颗按钮盖住，要往下滑才看得到
      if (!doc.getElementById('who-ui-css')) { const c = doc.createElement('style'); c.id = 'who-ui-css'; c.textContent = '@media (orientation:landscape) and (max-height:415px){#who-ui :is(#who-low,#who-kid,#who-left)>.big{display:none}#who-ui .sheet{gap:8px}}'; doc.head.appendChild(c); }
      doc.body.appendChild(el);
      doc.addEventListener('keydown', onKey, true);
    }
    cur = { on: o.on || {}, off: o.off || null, key: o.key || null };
    el.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" tabindex="-1" style="outline:0" id="' + o.id + '">' + o.html + '</div>';
    try { el.firstChild.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ }
  }
  // 这一层开着时，按键只归它：不然下面的大地图、对战也跟着动
  function onKey(e) {
    if (!el || e.isComposing) return;
    if (e.key === 'Tab' || (e.key === 'Enter' && e.target && e.target.closest && e.target.closest('#who-ui button'))) { e.stopPropagation(); return; }
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); shut(); } else if (cur && cur.key && cur.key(e.key)) e.preventDefault();
  }
  const btn = (w, txt, cls) => '<button class="btn ' + (cls || '') + '" data-w="' + w + '" style="padding-inline:10px">' + txt + '</button>';
  const link = (w, txt) => '<button class="link" data-w="' + w + '" style="align-self:center;padding:8px 10px">' + txt + '</button>';
  const row = s => '<div class="row">' + s + '</div>';
  const head = s => '<h2 style="font-size:22px">' + s + '</h2>';   // 这几页的标题是整句话，比别的弹窗小一号

  // ---------- 家长那道关 ----------
  const WHY = { raise: 'place.set.learner', reset: 'g.ev.why.reset', restore: 'g.ev.why.bak', account: 'ac.a.h' };
  function pin() {
    try { const f = (G && G.pinState) || (root.EchoGame && root.EchoGame.T && root.EchoGame.T.pinState); return !!(f && f().has); } catch (e) { return false; }
  }
  function gate(kind, done, off) {
    if (!W() || !W().pub() || !doc) return false;
    const pass = how => {
      natFn('gateOk');
      // 过了关就把错的次数清掉。改人那一种由 set() 清；对不上的时候不能在这里叫（登出过孩子账号的会被当成解开了）
      if (kind !== 'raise' && W().phone() && !W().mix()) W().set(W().phone(), { how });
      if (done) done({ how });
    };
    // 设过密码的输密码。parentOk 只在按孩子算的时候才真的问，别的时候一律当没设过，算题
    if (pin() && G && G.parentOk && G.kidMode && G.kidMode()) {
      let over = false, iv = 0;
      const now = G.parentOk(t(WHY[kind] || WHY.raise, { lang: t('pk.name.' + (G.course || 'en')) }), () => { over = true; clearInterval(iv); pass('pin'); });
      if (!now && !over && off) iv = setInterval(() => { const m = doc.getElementById('modal'); if (m && !m.hidden) return; clearInterval(iv); if (!over) { over = true; off(); } }, 200);
      return true;
    }
    sum(pass, off);
    return true;
  }
  function sum(pass, off) {
    const q = { a: num(), b: num(), buf: '', msg: '' };
    let iv = 0;
    const end = f => () => { clearInterval(iv); if (f) f(); };
    const next = m => { q.a = num(); q.b = num(); q.buf = ''; q.msg = m; };
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'del'];
    function draw(shake) {
      const dis = wait() > 0; if (dis) q.msg = t('au.up.wait');
      clearInterval(iv);
      if (dis) iv = setInterval(() => { if (!el || !cur || cur.key !== key) { clearInterval(iv); return; } if (wait() <= 0) { next(''); draw(); } }, 1000);
      page({
        id: 'who-gate', off: end(off), on: { k: b => key(b.dataset.k), ok: enter }, key,
        html: '<div class="pin">' + (root.innerHeight < 700 && root.innerHeight > root.innerWidth ? '' : '<div class="pin-ico">👪</div>') + '<h2 style="font-size:20px">' + h('au.up.h') + '</h2><p class="pin-why" id="who-sum">' + h('au.up.p', { a: q.a, b: q.b }).replace(/\d+ × \d+ = \S/, '<b style="display:block;font-size:22px;white-space:nowrap">$&</b>') + '</p>' +
          '<div class="pin-dots' + (shake ? ' shake' : '') + '" id="who-num" aria-live="polite" style="font-variant-numeric:tabular-nums;font-weight:800;min-height:30px;align-items:center"></div>' +
          '<p class="pin-msg" id="who-msg" role="alert"></p>' +
          '<div class="pin-pad" id="who-pad">' + keys.map(k => '<button class="pin-k' + (/\d/.test(k) ? '' : ' fn') + '" data-w="k" data-k="' + k + '"' + (k === 'del' ? ' aria-label="' + h('g.pin.del') + '"' : '') + (dis ? ' disabled' : '') + '>' + (k === 'clr' ? h('g.pin.clr') : k === 'del' ? '⌫' : k) + '</button>').join('') + '</div></div>' +
          row(btn('off', h('g.cancel'), 'ghost') + '<button class="btn" data-w="ok" id="who-ok"' + (dis ? ' disabled' : '') + '>' + h('ac.ok') + '</button>'),
      });
      upd();
    }
    function upd() {
      const n = doc.getElementById('who-num'), m = doc.getElementById('who-msg'); if (!n) return;
      n.innerHTML = q.buf || '<span style="font:400 16px var(--f-body);color:var(--ink-3)">' + h('au.up.ph') + '</span>';
      m.textContent = q.msg;
    }
    function key(k) {
      if (wait() > 0) return true;
      if (k === 'Enter') { enter(); return true; }
      if (/^\d$/.test(k)) { if (q.buf.length < 5) q.buf += k; } else if (k === 'del' || k === 'Backspace') q.buf = q.buf.slice(0, -1); else if (k === 'clr' || k === 'Delete') q.buf = ''; else return false;
      q.msg = ''; upd(); return true;
    }
    function enter() {
      if (!q.buf || wait() > 0) return;
      if (+q.buf === q.a * q.b) { clearInterval(iv); shut(true); pass('gate'); return; }
      miss(); next(t('au.up.no')); draw(true);
    }
    draw();
  }

  // ---------- 改人、问是谁 ----------
  function pick(to, done, off) {
    const go = how => { if (!W().set(to, how ? { how } : undefined)) { if (off) off(); return; } if (done) done(to, how); };
    if (W().needs(to)) gate('raise', r => go(r.how), off); else go('');
  }
  function ask(o, done, off) {
    o = o || {};
    const draw = () => page({
      id: 'who-ask', off,
      on: { b: b => { const to = b.dataset.b; shut(true); pick(to, done, draw); } },
      html: '<h2>' + h('te.who.q') + '</h2>' + (o.note ? '<p>' + o.note + '</p>' : '') +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px">' + LIST.map(b => '<button class="btn ghost wide" data-w="b" data-b="' + b + '">' + (D ? D.esc(name(b)) : name(b)) + '</button>').join('') + '</div>' +
        (off ? row(btn('off', h('g.cancel'), 'ghost')) : ''),
    });
    draw();
  }

  // ---------- 登录好了，账号里还没写年龄 ----------
  // 四种人看到的是同一句，不提同意、不提买东西；孩子的那一句等存好以后才说
  function account(done, off) {
    const A = ACC(), again = () => account(done, off);
    if (!A || !A.signed()) { if (off) off(); return; }
    if (W().phone() === null || W().mix() === 'left') { ask({ note: W().mix() === 'left' ? h('au.phone.low') : '' }, again, off); return; }
    const b = W().phone(), age = young(b) ? 'child' : b;
    let busy = false;
    const draw = msg => page({
      id: 'who-acc', off,
      on: {
        no: () => { if (!busy) { shut(true); ask({}, again, again); } },
        yes: () => {
          if (busy) return; busy = true;
          A.setAge(age).then(ok => {
            busy = false; if (!el || el.firstChild.id !== 'who-acc') return;
            if (!ok) { draw(t('ac.in.net')); return; }
            if (age !== 'child') { shut(true); if (done) done(); return; }
            const fin = () => { shut(true); if (done) done(); };
            page({ id: 'who-acc-done', off: done, on: { ok: fin }, html: '<div class="big">✅</div><p>' + h('au.acc.done') + '</p>' + row(btn('ok', h('ac.ok'))) });
          });
        },
      },
      html: head(h('au.acc.h', { a: age === 'child' ? t('ac.age.child') : name(b) })) + '<p class="ac-msg" id="who-msg">' + (D ? D.esc(msg || '') : '') + '</p>' + row(btn('no', h('au.acc.no'), 'ghost') + btn('yes', h('au.acc.yes'))),
    });
    draw('');
  }

  // ---------- 手机和账号对不上 ----------
  function mix(done, off) {
    const w = W(), A = ACC(), again = () => mix(done, off);
    if (!w || !w.pub() || !doc) { if (done) done(); return; }
    if (w.phone() === null) { ask({}, again, off); return; }   // 先问是谁：手机还没答过、账号是 13 岁以上的，mix() 也说 kid
    const m = w.mix(); if (!m) { if (done) done(); return; }
    const other = { other: () => { shut(true); if (A) A.otherAccount(done); } };
    const later = row(btn('off', h('ac.in.later'), 'ghost'));
    if (m === 'left') {
      page({
        id: 'who-left', off,
        on: Object.assign({ up: () => { shut(true); pick(w.phone(), again, again); } }, other),
        html: '<div class="big">👪</div>' + head(h('au.phone.low')) + btn('other', h('au.mix.other'), 'wide') + link('up', h('au.up.h')) + later,
      });
      return;
    }
    if (m === 'low') {
      // 孩子只看得到「换一个账号」「请家长来」；怎么改年龄，过了那道关才写
      const low = up => page({
        id: 'who-low', off,
        on: Object.assign({
          up: () => { shut(true); gate('account', () => low(true), () => low(false)); },
          del: () => { shut(true); A.deleteSheet(); },
          who: () => { shut(true); ask({}, again, () => low(up)); },
        }, other),
        html: (up ? '' : '<div class="big">👪</div>') + head(h('au.mix.low.h')) + '<p>' + h('au.mix.low.p', { a: name(w.phone()) }) + '</p>' + btn('other', h('au.mix.other'), 'wide') +
          (up ? '<p class="tip">' + h('au.mix.low.parent') + '</p>' + btn('del', h('ac.a.delete'), 'ghost wide') : link('up', h('au.up.h'))) + link('who', h('te.who.q')) + later,
      });
      low(false); return;
    }
    // 手机是孩子、账号是 13 岁以上：把账号改小要过关、问两次；账号有会员、有没用完的加时，就不给改（不然钱就没了）
    const keep = !A || A.hasPaid();
    const kid = step => page({
      id: 'who-kid', off,
      on: Object.assign({
        up: () => { shut(true); gate('account', () => kid(1), () => kid(0)); },
        go: () => kid(2),
        sure: () => { A.setAge('child').then(ok => { if (!el || el.firstChild.id !== 'who-kid') return; if (!ok) { kid(3); return; } shut(true); again(); }); },
      }, other),
      html: (step ? '' : '<div class="big">👪</div>') + (step < 2
        ? head(h('au.mix.kid.h')) + '<p>' + h('au.mix.kid.p') + '</p>' + btn('other', h('au.mix.other'), 'wide') +
          (keep ? '' : step ? '<p class="tip">' + h('au.mix.kid.note') + '</p>' + link('go', h('au.mix.kid.go')) : link('up', h('au.up.h')))
        : head(h('au.mix.kid.sure')) + '<p class="ac-msg" id="who-msg">' + (step === 3 ? h('ac.in.net') : '') + '</p>' + btn('sure', h('au.mix.kid.go'), 'ghost wide')) + later,
    });
    kid(0);
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EchoWhoUI = api;
})(typeof window !== 'undefined' ? window : globalThis);
