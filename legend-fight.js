// 回声岛 · 神兽的三道回声盾和三声呼唤（设计 C:/Claude/handoff/openworld/ride2/v2/final-v2.md 第 7 节）。
// 试炼过了它就一直记得你：和它打，体力分三截，打完一截张开一道盾，答上来盾就开；三道都开了它不倒下，看着你，叫它三声就跟你走。
// 不掷骰子、不扔球、不数球：三声都听明白了一定收服。开过的盾、合上的光圈、打掉的体力都记着，输了、走开、关掉 App 都不退回去。
// 判断和试炼同一套（TeachTrial.one，只在手机上，不联网）；听的规矩也一样：识别从不知道答案，说到了先打勾、停一拍再走。
//
// 接法：startBattle 的 opts.leg = EchoLegendFight.make(…)，monsters.js 在开打、扣血、回合之间、存档、打输的时候叫它（找 B.leg）。
// 存在 S.trial.mon[神兽]：sh 开了几道盾、hp 还剩几分之几、call 合上几个光圈、lose { at 输在第几截, c 连着几次 }、mercy 降过几回、got 哪天跟你走的。
(function (root) {
  'use strict';
  const doc = () => root.document, esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const raw = (k, v) => (root.EchoI18n ? root.EchoI18n.t('leg.' + k, v) : k), tx = (k, v) => raw('f.' + k, v), tt = (k, v) => raw('t.' + k, v);
  const TT = () => root.TeachTrial, UI = () => root.TeachTrialUI || { T: {}, ICON: {}, PIC: {}, BEAT: 1300 }, ET = () => root.EchoTeach || {}, LG = () => root.EchoLegend || {};
  const pad = n => String(n).padStart(2, '0'), today = () => { const d = new Date(); return UI().T.day || d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const LV = 16, DROP = 2, TWICE = 2, SH = 3, CALLS = ['c.come', 'c.fact', 'c.own'];
  const LV_OF = mon => { const L = LG().LIST || {}, k = Object.keys(L).find(id => L[id].mon === mon); return (k && L[k].lv) || LV; };

  const T_ = { now: null };   // 测试看：现在这一句是哪句、能念哪几句

  // ---------- 算的（不碰画面，测试直接叫） ----------
  // 第 sh 截的底和顶：满 → 三分之二 → 三分之一 → 1。盾没开，再重的一下也停在线上
  const floorOf = (sh, max) => (sh >= SH ? 1 : Math.max(1, sh === 2 ? 1 : Math.ceil(max * (2 - sh) / 3))), topOf = (sh, max) => (sh <= 0 ? max : floorOf(sh - 1, max));
  // 它几级：平常 16；同一截连着输两次降两级，最低降到你最强的那只
  function level(S, mon) { const R = TT().rec(S, mon), lv = LV_OF(mon), top = Math.max(1, ...((S.mon || {}).box || []).filter(x => x && !x.egg).map(x => x.lv | 0)); return Math.max(lv - DROP * (R.mercy || 0), Math.min(lv, top)); }
  function lose(R) { const at = R.sh || 0, was = R.lose && R.lose.at === at ? R.lose.c || 0 : 0; R.lose = { at, c: was + 1 }; if (R.lose.c >= TWICE) { R.lose.c = 0; R.mercy = (R.mercy || 0) + 1; } }
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  // 三道盾问什么：最近两场试炼问过的排在后面；13 岁以下不问他自己的名字。顺序照存档算，关掉再来还是同一句
  function order(M, R, kid) {
    const seen = new Set([].concat(...(R.seen || []))), key = (R.d || '') + (R.n || 0), base = q => M.q.find(x => x.id === q.base) || {};
    return M.shield.filter(q => !(kid && (base(q).own || base(q).adult))).map(q => ({ q, old: seen.has(q.base) || seen.has(q.id) ? 1 : 0, h: hash(key + q.id) })).sort((a, b) => a.old - b.old || a.h - b.h).map(x => x.q);
  }
  // 能念的那几句：空格填好（他的名字、几个）。有的题库数目写死在句子里（四个），画也跟着画四个
  function readsOf(q, n, B, own) {
    if (typeof q.reads === 'function') return { n, reads: q.reads({ n }).filter(Boolean).slice(0, 3) };   // 题库照这一次的数目自己写
    const rd = (Array.isArray(q.read) ? q.read : Object.values(q.read || {})).map(r => (r && r.t ? r.t : r)).filter(Boolean), num = (q.count || q.id === 's.count') && !rd.some(r => /\{N\}/.test(r)) ? 4 : n, word = TT().wordOf('n.' + num, B);
    return { n: num, reads: rd.map(r => r.replace(/\{N\}/g, word).replace(/\{NAME\}/g, own || 'Sam').replace(/^\p{Ll}/u, c => c.toUpperCase())).slice(0, 3) };
  }
  const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

  // ---------- 画 ----------
  const SHELL = { red: '#e2574a', blue: '#3f86d8', yellow: '#f5bd35', green: '#58a955', sand: '#f0b98a' }, INK = '#6b4632';
  const shell = c => '<svg viewBox="0 0 64 60" aria-hidden="true"><path d="M32 56 8 40C1 20 16 5 32 5s31 15 24 35z" fill="' + (SHELL[c] || SHELL.sand) + '" stroke="' + INK + '" stroke-width="2.6" stroke-linejoin="round"/><path d="M32 53V9M30 53 17 12M34 53 47 12M27 53 8 26M37 53 56 26" fill="none" stroke="#ffffff99" stroke-width="2.4" stroke-linecap="round"/><path d="M24 51h16l2 6H22z" fill="' + (SHELL[c] || SHELL.sand) + '" stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"/></svg>';
  const SHIELD = on => '<svg viewBox="0 0 30 32" aria-hidden="true"><path d="M15 2 27 6v9c0 8-5 12-12 15C8 27 3 23 3 15V6z" fill="' + (on ? 'none' : '#58c6d6') + '" stroke="' + (on ? '#c9ab8d' : '#1f7f94') + '" stroke-width="2.4"' + (on ? ' stroke-dasharray="4 3.4"' : '') + '/>' + (on ? '<path d="m9.500 15.500 4 4 7.500-8" fill="none" stroke="#4c9a4a" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' : '<path d="M8.500 13c0-3 2-5 4.500-5.600" fill="none" stroke="#e9fdff" stroke-width="2.6" stroke-linecap="round"/>') + '</svg>';
  const RING = on => '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="11" fill="' + (on ? '#ffe7a8' : 'none') + '" stroke="' + (on ? '#e59a16' : '#c9ab8d') + '" stroke-width="4" stroke-linecap="round"' + (on ? '' : ' stroke-dasharray="50 20" transform="rotate(-60 16 16)"') + '/></svg>';
  const CSS = '#battle .lf{position:relative;display:flex;flex-direction:column;gap:6px;min-height:0;overflow:auto;margin:0 8px calc(8px + env(safe-area-inset-bottom,0px));padding:10px 14px 8px;background:#fff8ea;border:3px solid #b9583c;border-radius:24px;box-shadow:0 5px 0 #8d3f2a,0 12px 26px rgba(20,8,4,.34);color:#4a2c1c;text-align:center;text-shadow:none}#battle .lf *{box-sizing:border-box;text-shadow:none}#battle .lf [hidden]{display:none!important}'
    + '#battle .lf button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}#battle .lf button:focus-visible{outline:3px solid #2f7fd0;outline-offset:2px}'
    + '#battle .lf-h{display:flex;align-items:center;justify-content:center;gap:9px;font-size:16px;font-weight:800;line-height:1.3}#battle .lf-h .s{display:flex;gap:3px;flex:none}#battle .lf-h svg{width:24px;height:25px;display:block}#battle .lf-h .new{animation:lf-pop .6s}'
    + '#battle .lf-pic{display:flex;justify-content:center;align-items:center;gap:9px;height:clamp(50px,8.500vh,78px)}#battle .lf-pic svg,#battle .lf-pic img{height:100%;width:auto;max-width:18%;object-fit:contain}'
    + '#battle .lf-line{display:flex;align-items:center;gap:10px;text-align:left}#battle .lf-face{flex:none;width:54px;height:54px;border-radius:50%;background:#ffe3bd;border:2.500px solid #b9583c;overflow:hidden;display:flex;align-items:center;justify-content:center}#battle .lf-face img{width:118%;height:118%;object-fit:contain}#battle .lf-face.on{animation:lf-talk .5s infinite alternate}'
    + '#battle .lf-w{flex:1;min-width:0}#battle .lf-t{font-size:20px;font-weight:800;line-height:1.3;overflow-wrap:anywhere;text-wrap:pretty}#battle .lf-m{font-size:14px;font-weight:600;color:#7a5a44;line-height:1.35}#battle .lf button:not(.lf-b):not(.lf-mic):not(.lf-l):not(.lf-chip):not(.lf-spk){color:inherit}#battle .lf-chip{border:2px solid #e3c49f;background:#fffdf7;border-radius:99px;min-height:44px;padding:4px 14px;font-size:14px;font-weight:700;color:#8d3f2a}#battle .lf-spk{flex:none;width:46px;height:46px;border-radius:50%;border:2.500px solid #b9583c;background:#ffe9cd;padding:9px;color:#8d3f2a}#battle .lf-spk svg{width:100%;display:block}'
    + '#battle .lf-read{display:flex;flex-direction:column;gap:5px}#battle .lf-read button{display:flex;align-items:center;gap:9px;width:100%;min-height:44px;border:2px solid #e3c49f;border-radius:14px;background:#fffdf7;padding:5px 12px;font-size:17px;font-weight:700;text-align:left}#battle .lf-read svg{flex:none;width:22px;color:#b9583c}'
    + '#battle .lf-n{font-size:15px;font-weight:700;min-height:21px;line-height:1.35;color:#7a5238;text-wrap:balance}#battle .lf-hd{font-size:14px;font-weight:600;color:#6d5140;overflow-wrap:anywhere}#battle .lf form{display:flex;gap:8px;margin:0}#battle .lf input{flex:1;min-width:0;min-height:46px;border:2.500px solid #d9b48c;border-radius:14px;background:#fff;padding:6px 12px;font:inherit;font-size:17px;color:#4a2c1c}'
    + '#battle .lf-act{display:flex;align-items:center;justify-content:space-between;gap:8px}#battle .lf-act>*{flex:1 1 0}#battle .lf-mic{flex:none;width:72px;height:72px;border-radius:50%;border:0;background:#b9583c;color:#fff8ea;padding:18px;box-shadow:0 4px 0 #8d3f2a}#battle .lf-mic.on{background:#e2574a;animation:lf-p 1s infinite}#battle .lf-mic.ok{background:#4c9a4a;box-shadow:0 4px 0 #35752f}#battle .lf-mic[disabled]:not(.ok){opacity:.45}#battle .lf-mic svg{width:100%;display:block}#battle .lf-l{border:0;background:none;min-height:44px;padding:6px 4px;font-size:14px;font-weight:700;color:#8d3f2a;text-decoration:underline;text-underline-offset:3px}'
    + '#battle .lf .lf-b{color:#fff8ea}#battle .lf-b{width:100%;min-height:50px;border:0;border-radius:16px;background:#b9583c;color:#fff8ea;font-size:17px;font-weight:800;box-shadow:0 4px 0 #8d3f2a;padding:8px 14px}#battle .lf p{margin:4px 0;font-size:15.500px;font-weight:600;line-height:1.5;color:#6d4a35}'
    + '#battle .lf-pal{position:absolute;left:10px;bottom:-4px;height:74px;animation:lf-hop .55s 4 alternate;pointer-events:none}'
    // 名牌下面那三道盾（要是都开了，就是三个光圈）
    + '#battle .lf-row{display:flex;gap:2px;align-items:center;background:rgba(255,248,234,.94);border-radius:99px;padding:2px 8px}#battle .lf-row svg{width:17px;height:18px;display:block}'
    // 张在它身上的那层泡泡、围着它的三个光圈
    + '#battle .lf-orb{position:absolute;left:0;top:0;z-index:3;pointer-events:none;width:180px;height:180px;margin:-90px 0 0 -90px;will-change:transform}#battle .lf-orb i{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.85) 0 7%,rgba(255,255,255,0) 20%),radial-gradient(circle,rgba(120,225,240,.10) 45%,rgba(88,198,214,.42) 68%,rgba(230,253,255,.85) 71%,rgba(88,198,214,0) 73%);animation:lf-in .5s cubic-bezier(.2,.9,.3,1.3)}#battle .lf-orb.open i{animation:lf-out .7s forwards}'
    + '#battle .lf-orb svg{position:absolute;inset:-14%;width:128%;height:128%;overflow:visible}#battle .lf-orb circle{fill:none;stroke:#ffd257;stroke-width:3.4;stroke-linecap:round;stroke-dasharray:62 38;filter:drop-shadow(0 0 3px #c4771a);transform-origin:50% 50%;animation:lf-spin 7s linear infinite;transition:stroke-dasharray .8s}#battle .lf-orb circle.r1{animation-duration:9s;animation-direction:reverse}#battle .lf-orb circle.r2{animation-duration:11s}#battle .lf-orb circle.on{stroke-dasharray:100 0;stroke:#fff0b0;stroke-width:4.6}'
    + '@keyframes lf-in{0%{transform:scale(.2);opacity:0}}@keyframes lf-out{40%{transform:scale(1.12);opacity:1}to{transform:scale(1.7);opacity:0}}@keyframes lf-spin{to{transform:rotate(360deg)}}@keyframes lf-p{50%{box-shadow:0 0 0 9px rgba(226,87,74,.22)}}@keyframes lf-pop{0%{transform:scale(.3)}60%{transform:scale(1.25)}}@keyframes lf-talk{to{transform:translateY(-3px) scale(1.04)}}@keyframes lf-hop{to{transform:translateY(-14px)}}@media (prefers-reduced-motion:reduce){#battle .lf *,#battle .lf-orb,#battle .lf-orb *{animation:none!important}#battle .lf-orb.open i{opacity:0}}'
    + '@media (orientation:portrait) and (max-height:700px){#battle .lf{padding:7px 12px 6px;gap:4px}#battle .lf-pic{height:40px}#battle .lf-face{width:42px;height:42px}#battle .lf-t{font-size:18px}#battle .lf-mic{width:58px;height:58px;padding:14px}#battle .lf-read{gap:4px}#battle .lf-read button{font-size:16px;padding:3px 10px}#battle .lf-n{font-size:14px}#battle .lf.rd .lf-h{display:none}}'
    + '@media (orientation:landscape) and (max-height:600px){#battle .lf{margin:0;padding:7px 12px 6px;gap:4px}#battle .lf-pic{height:min(15vh,58px)}#battle .lf-face{width:42px;height:42px}#battle .lf-t{font-size:17px}#battle .lf-mic{width:58px;height:58px;padding:14px}#battle .lf-read button{font-size:15px;padding:3px 10px}#battle .lf-h{font-size:14.500px}#battle .lf-n{font-size:14px}#battle .lf-pal{height:54px}}'
    // 横着的小手机：亮出三句的时候，画和最上面那行先收起来（盾在名牌下面也看得到），三句排两列
    + '@media (orientation:landscape) and (max-height:420px){#battle .lf.rd .lf-pic,#battle .lf.rd .lf-h{display:none}#battle .lf.rd .lf-read{display:grid;grid-template-columns:1fr 1fr;gap:4px}#battle .lf.rd .lf-read button{font-size:13.500px;line-height:1.2;padding:3px 7px;gap:5px}#battle .lf.rd .lf-read button:nth-child(3):last-child{grid-column:1/-1}#battle .lf.rd .lf-read svg{width:16px}#battle .lf.rd .lf-t{font-size:15.500px;line-height:1.2}#battle .lf.rd .lf-m{font-size:12.500px;line-height:1.25}#battle .lf.rd .lf-n,#battle .lf.rd .lf-hd{font-size:12.500px;min-height:0;line-height:1.25}#battle .lf.rd .lf-mic{width:46px;height:46px;padding:11px}#battle .lf.rd .lf-face{width:38px;height:38px}#battle .lf.rd input{min-height:44px;font-size:15px}}';
  let styled = false;
  const style = () => { if (styled || !doc()) return; styled = true; const s = doc().createElement('style'); s.textContent = CSS; doc().head.appendChild(s); };

  // ---------- 一场 ----------
  // o：{ E, bank, mon, name 它的名字（显示用）, kid }。返回给 monsters.js 的那个 leg
  function make(o) {
    style();
    const E = o.E, S = E.S, tr = TT(), B = o.bank, M = B.mon[o.mon], R = tr.rec(S, o.mon), opt = S.trial.opt, lang = B.lang || E.course || 'en', kid = !!o.kid, et = ET(), modes = () => (et.mode ? et.mode() : {});
    const said = [], shields = order(M, R, kid), mean = m => (LG().T && LG().T.mean ? LG().T.mean(m) : '') || tr.mean(m, et.meanLang) || '', T = UI().T;
    let X = null, orb = null, raf = 0, busy = false, over = false;
    R.sh = Math.max(0, Math.min(SH, R.sh | 0));
    const wait = ms => new Promise(r => setTimeout(r, T.fast ? 0 : ms)), live = () => !over && X.live();
    const save = b => { if (over || R.got || !b.foeHp) return; const mx = X.stats(X.foe()).hp; R.hp = Math.round(b.foeHp / mx * 1e4) / 1e4; };
    async function say(t, x) {   // 没有录音就用手机自己的声音；念不出来也往下走，字会写出来
      if (!t || !live()) return; x = x || {}; const f = doc().querySelector('#battle .lf-face'), g = x.g || M.voice || 'm'; if (f && !x.me) f.classList.add('on');
      try { if (et.say) await Promise.race([et.say({ t, g }, { g, slow: !!x.slow, rate: x.slow ? .75 : 1 }), new Promise(r => setTimeout(r, T.fast ? 0 : 1800 + t.length * 110))]); } catch (e) { /* 忽略 */ } if (f) f.classList.remove('on');
    }

    // ----- 它身上的泡泡、光圈：跟着它在画面上的位置走 -----
    function orbShow(kind) {
      orbHide(); const ar = X.$('b-arena'); if (!ar) return; orb = doc().createElement('div'); orb.className = 'lf-orb'; orb.setAttribute('aria-hidden', 'true');
      orb.innerHTML = kind === 'shield' ? '<i></i>' : '<svg viewBox="0 0 128 128">' + [50, 56, 62].map((r, i) => '<circle class="r' + i + (i < (R.call || 0) ? ' on' : '') + '" cx="64" cy="64" r="' + r + '" pathLength="100"/>').join('') + '</svg>';
      ar.appendChild(orb); const me = orb, step = () => {
        if (orb !== me || !me.isConnected || !live()) { if (orb === me) orbHide(); return; }
        const c = X.center('b-foe'), bx = X.box('foe'), d = X.$('b-foe'), sz = bx ? Math.max(bx[2] - bx[0], bx[3] - bx[1]) : d ? d.getBoundingClientRect().height : 160;
        me.style.transform = 'translate(' + c[0].toFixed(1) + 'px,' + c[1].toFixed(1) + 'px) scale(' + (Math.max(70, Math.min(430, sz * (kind === 'shield' ? 1.25 : .95))) / 180).toFixed(3) + ')'; raf = root.requestAnimationFrame(step);
      }; step();
    }
    function orbHide() { if (raf) root.cancelAnimationFrame(raf); raf = 0; if (orb) orb.remove(); orb = null; }
    const orbOpen = () => { const q = orb; if (q) { q.classList.add('open'); setTimeout(() => { if (orb === q) orbHide(); }, 700); } };

    const row = () => { const n = (R.sh || 0) >= SH, k = n ? R.call || 0 : R.sh || 0; return [0, 1, 2].map(i => (n ? RING : SHIELD)(i < k)).join(''); };
    const plate = () => '<span class="lf-row" id="b-leg" role="img" aria-label="' + esc(tx((R.sh || 0) >= SH ? 'aria.call' : 'aria.sh', { n: (R.sh || 0) >= SH ? R.call || 0 : R.sh || 0 })) + '">' + row() + '</span>';
    const plateSync = () => { const e = X.$('b-leg'); if (e) e.outerHTML = plate(); };

    // ----- 问一句，等他说明白 -----
    // z：{ id, title 上面那行, call 是呼唤 } → 'ok' 说到了 | 'worry' 说到难过、危险的事 | 'gone' 走开了
    function ask(z) {
      const C = z.call, n = 3 + hash((R.d || '') + z.id + (R.n || 0)) % 4, J0 = tr.one({ bank: B, mon: o.mon, id: z.id, facts: R.facts.slice(), n, colour: null }); if (!J0) return Promise.resolve('ok');
      const q = J0.q, many = q.count || q.id === 's.count', f = readsOf(q, n, B, (et.own || {}).name), num = f.n, reads = f.reads, J = num === n ? J0 : tr.one({ bank: B, mon: o.mon, id: z.id, n: num });
      return new Promise(done => {
        let tries = 0, quiets = 0, listening = false, typing = false, timer = 0, end = false, tok = 0, shown = { l: C ? null : q.say, open: !!modes().deaf || !!opt.txt, mean: false, read: null }, heard = '';
        let mute = !!modes().mute || !!T.mute || UI().ears().kind !== 'sr';
        T_.now = () => ({ fight: true, id: z.id, call: !!C, q, n: num, tries, reads });
        const I = UI().ICON, box = () => doc().querySelector('#b-panel .lf'), $ = s => { const b = box(); return b && b.querySelector(s); };
        const fin = v => { if (end) return; end = true; clearTimeout(timer); doc().removeEventListener('visibilitychange', onHide); done(v); };
        const ok = my => { if (end) return false; if (!live() || !box()) { if (et.hush) et.hush(); fin('gone'); return false; } return my == null || my === tok; };
        const btn = (k, t, c) => '<button type="button" class="' + c + '" data-f="' + k + '">' + t + '</button>';
        const words = () => { const b = $('.lf-w'), l = shown.l; if (!b) return; if (!l) { b.innerHTML = '<div class="lf-t">' + esc(z.title) + '</div>'; return; } let m = mean(l.m); if (m.trim() === l.t.trim()) m = ''; b.innerHTML = (shown.open ? '<div class="lf-t" lang="' + esc(lang) + '">' + esc(l.t) + '</div>' : '') + (shown.open && shown.mean && m ? '<div class="lf-m">' + esc(m) + '</div>' : '') + (!shown.open ? btn('see', esc(tt('see')), 'lf-chip') : !shown.mean && m ? btn('mean', esc(tt('mean')), 'lf-chip') : ''); };
        const readsDraw = () => { const b = $('.lf-read'); if (b) { box().classList.toggle('rd', !!shown.read); b.hidden = !shown.read; b.innerHTML = (shown.read || []).map((t, i) => '<button type="button" data-rd="' + i + '" lang="' + esc(lang) + '">' + I.spk + '<span>' + esc(t) + '</span></button>').join(''); } };
        const note = t => { const b = $('.lf-n'); if (b) b.textContent = t || ''; }, bar = () => { const b = $('.lf-hd'); if (b) b.innerHTML = heard ? esc(tt('heard')) + '<b lang="' + esc(lang) + '">' + esc(heard) + '</b>' : ''; };
        const form = on => { typing = on; const f = $('.lf-form'), m = $('.lf-mic'), t = $('[data-f=typ]'); if (!f) return; f.innerHTML = on ? '<form><input type="text" maxlength="160" autocomplete="off" autocapitalize="sentences" spellcheck="false" lang="' + esc(lang) + '" aria-label="' + esc(tt('type')) + '" placeholder="' + esc(tt('type.ph')) + '"><button type="submit" class="lf-chip">' + esc(tt('send')) + '</button></form>' : ''; const i = f.querySelector('input'); if (i && !mute) i.focus(); if (m) m.hidden = on; if (t) { t.textContent = tt(on ? 'speak' : 'type'); t.style.visibility = on && UI().ears().kind !== 'sr' ? 'hidden' : ''; } };
        const pic = () => { if (z.id === 's.colour') return ['red', 'blue', 'yellow', 'green'].map(shell).join(''); if (many) return Array.from({ length: num }, () => shell('sand')).join(''); if (z.id === 's.ask') return UI().PIC.ask ? UI().PIC.ask() : ''; if (z.id === 's.drink' && UI().PIC.cup) return UI().PIC.cup('#b9743a') + UI().PIC.glass('#a9dcf3'); if (z.id === 's.pal') { const m = X.me(); return m ? '<img src="assets/mon2d/' + esc(m.sp) + '.webp" alt="" onerror="this.remove()">' : ''; } return ''; };
        const draw = () => {
          const p = C ? '' : pic();
          X.panel('<div class="lf" data-id="' + esc(z.id) + '"><div class="lf-h"><span class="s">' + row() + '</span>' + (C ? '' : '<span>' + esc(z.title) + '</span>') + '</div>' + (p ? '<div class="lf-pic">' + p + '</div>' : '') + '<div class="lf-line"><div class="lf-face"><img src="assets/mon2d/' + esc(o.mon) + '.webp" alt="" onerror="this.remove()"></div><div class="lf-w"></div>' + (C ? '' : '<button type="button" class="lf-spk" data-f="spk" aria-label="' + esc(tt('again')) + '">' + I.spk + '</button>') + '</div><div class="lf-read" hidden></div><div class="lf-n" aria-live="polite"></div><div class="lf-hd"></div><div class="lf-form"></div>'
            + '<div class="lf-act">' + btn('typ', esc(tt('type')), 'lf-l') + '<button type="button" class="lf-mic" data-f="mic" aria-label="' + esc(tt('mic')) + '">' + I.mic + '</button>' + btn('help', esc(tt('help')), 'lf-l') + '</div></div>', 'leg');
          const b = box(); if (!b) { fin('gone'); return; }
          words(); readsDraw(); bar(); if (mute) form(true);
          b.addEventListener('keydown', ev => ev.stopPropagation()); b.addEventListener('keyup', ev => ev.stopPropagation());
          b.addEventListener('submit', ev => { ev.preventDefault(); ev.stopPropagation(); const i = $('.lf-form input'), t = i && i.value.trim(); if (!t || listening) return; i.value = ''; clearTimeout(timer); if (et.hush) et.hush(); answer([t], ++tok, null); });
          b.addEventListener('click', ev => {
            const e = ev.target.closest('button'); if (!e || end) return; if (e.type !== 'submit') ev.stopPropagation(); const k = e.dataset.f;
            if (e.dataset.rd) { if (!listening) { clearTimeout(timer); say(shown.read[+e.dataset.rd], { me: 1, g: 'f' }); } return; }
            if (k === 'fix') { try { root.EchoNative.openAppSettings(); } catch (x) { /* 忽略 */ } } else if (k === 'mic') onMic(e); else if (k === 'spk') { if (!listening && shown.l) say(shown.l.t, { slow: true }); } else if (k === 'see') { shown.open = true; opt.txt = 1; words(); } else if (k === 'mean') { shown.mean = true; words(); }
            else if (k === 'typ') { if (listening) return; if (typing) { mute = T.mute = false; form(false); } else { T.mute = true; form(true); } } else if (k === 'help') { if (!listening) { clearTimeout(timer); if (et.hush) et.hush(); quiet(++tok, 'quiet'); } }
          });
        };
        const idle = my => { clearTimeout(timer); if (T.fast && !T.idle) return; timer = setTimeout(() => { if (ok(my) && !listening && !typing) quiet(my, 'quiet'); }, T.idle || UI().IDLE || 25000); };
        async function turn() { const my = ++tok; if (!ok(my)) return; await wait(260); if (!ok(my)) return; if (shown.l) await say(shown.l.t, { slow: tries > 0 }); if (ok(my)) idle(my); }
        async function onMic(m) {
          if (listening) { if (E.stopListening) E.stopListening(); return; } if (m.disabled) return;
          const my = ++tok; clearTimeout(timer); listening = true; if (et.hush) et.hush(); heard = ''; bar(); m.classList.add('on'); if (opt.tap) m.innerHTML = I.stop; note(tt(opt.tap ? 'listen.tap' : 'listen'));
          let h; try { h = await UI().listen(E, opt, t => { if (!end && listening && t) note(t); }, T_.now); } catch (e) { h = { alts: [], err: 'mute' }; }
          listening = false; if (!ok(my)) return; m.classList.remove('on'); m.innerHTML = I.mic; if (doc().hidden) { note(''); return; }   // 切走了：回来还是这一句，不算
          if (!h.alts.length) { quiet(my, h.err || 'quiet'); return; } answer(h.alts, my, m);
        }
        // 三种没声音：太吵（请他靠近一点）、话筒或者识别用不了（改成写）、没出声（小怪兽先来一遍 → 亮三句）。都不算一次，它也不还手
        async function quiet(my, kind) {
          const m = $('.lf-mic'); if (m) m.disabled = false; if (kind === 'wind') { note(tt('wind')); idle(my); return; } if (kind === 'mic' || kind === 'mute') { mute = T.mute = true; note(tt('nosound')); form(true); if (kind === 'mic' && UI().canFix && UI().canFix()) { const f = $('.lf-form'); if (f) f.insertAdjacentHTML('beforeend', btn('fix', esc(tt('fix')), 'lf-l')); } return; }
          note(tt('quiet')); if (++quiets === 1 && !shown.read && !modes().deaf) { await demo(); if (ok(my)) idle(my); return; }
          shown.read = reads; readsDraw(); note(tt('read'));
        }
        async function demo() { const m = X.me(), im = doc().createElement('img'), b = box(); if (m && b) { im.className = 'lf-pal'; im.alt = ''; im.src = 'assets/mon2d/' + m.sp + '.webp'; im.onerror = () => im.remove(); b.appendChild(im); } await say(reads[0], { me: 1, g: 'f' }); await wait(500); im.remove(); }
        async function answer(alts, my, m) {
          if (m) m.disabled = true; let r; try { r = await J.hear(alts); } catch (e) { r = { v: 'unsure' }; } if (!ok(my)) return; if (r.v === 'worry') { fin('worry'); return; }
          heard = String(alts[0] || ''); bar(); quiets = 0; let hit = r.v === 'lit' || r.v === 'short', same = false;
          // 亮出来的三句，念出其中一句就行：字没有全对也算（还是照他说的比，识别不知道是哪句）
          if (!hit && shown.read && E.bestScore) hit = shown.read.some(t => { const s = E.bestScore(t, alts); return s && s.score >= 60; });
          if (hit && C) { const k = norm(alts[0]); if (said.includes(k)) { hit = false; same = true; } else said.push(k); }
          if (hit && r.soft) {   // 说的是难过的事：盾照样开，可是不打勾、不响，轻轻回一句
            const f = $('.lf-form'); if (f) f.innerHTML = ''; note(tt('soft')); await wait(600); if (!ok(my)) return; shown.l = r.soft; shown.open = shown.mean = true; words(); await say(r.soft.t); if (!ok(my)) return; if (UI().aloud) UI().aloud([tt('soft')]); await wait(3200); if (ok(my)) fin('soft'); return;
          }
          if (hit) {
            if (m) { m.classList.add('ok'); m.innerHTML = I.tick; } const typed = !m; if (typed) { const f = $('.lf-form'); if (f) f.innerHTML = ''; } note(tt('ok')); if (E.SFX) E.SFX.ok(3);
            if (z.id === 's.ask') await tell(alts, my); else await wait(UI().BEAT); if (ok(my)) fin('ok'); return;   // 说到了，停一拍再走
          }
          if (same) { note(tt('same')); if (m) m.disabled = false; idle(my); return; }
          tries++; note(tt('unsure')); await wait(900); if (!ok(my)) return;
          if (C && tries < 3 && !shown.read) { X.msg(esc(tx('struggle'))); X.cue('foe', 'cheer'); await wait(900); if (!ok(my)) return; X.msg(''); }   // 喊得再用心也可能没听清：它只抖抖鬃毛，不还手、不掉体力，马上给三句能照着说的
          if (C || tries >= 2) { shown.read = reads; readsDraw(); note(tt('read')); } else if (!C && q.re) { shown.l = q.re; shown.open = shown.mean = true; words(); }
          const mm = $('.lf-mic'); if (mm) mm.disabled = false; turn();
        }
        // 「换你问我」：你问了，它就说一件自己的事，记下来，等会儿叫它的时候用得上
        async function tell(alts, my) {
          const K = tr.ears(B), ps = alts.flatMap(a => tr.parts(a, B).map(p => p.c)), k = Object.keys(M.facts).find(k => M.facts[k].ask && M.facts[k].ask.some(a => ps.some(p => K.rx(a).test(p)))), l = k ? M.facts[k] : M.any;
          if (k && l.tell && !R.facts.includes(k)) R.facts.push(k); await wait(500); if (!ok(my) || !l) return; shown.l = l; shown.open = shown.mean = true; words(); await say(l.t); await wait(UI().BEAT);
        }
        function onHide() { if (doc().hidden) { if (listening && E.stopListening) E.stopListening(); if (et.hush) et.hush(); } else if (!end && ok() && !listening && !typing) turn(); }
        doc().addEventListener('visibilitychange', onHide); draw(); turn();
      });
    }

    // ----- 打到线了：开盾；三道都开了：叫它三声 -----
    async function go(b) {
      if (busy) return; busy = true; X.turn('leg'); X.glow('foe');
      try {
        if (R.sh < SH) {
          orbShow('shield'); if (E.SFX && E.SFX.star) E.SFX.star(2); X.panel(''); X.msg(esc(tx('up'))); X.cue('foe', 'cheer'); await wait(1100); if (!live()) return;
          const q = shields[R.sh % shields.length], r = await ask({ id: q.id, title: tx('q') }); if (!live()) return; if (r === 'worry') return worry(); if (r !== 'ok' && r !== 'soft') return;
          R.sh++; delete R.lose; save(b); E.save(); orbOpen(); plateSync(); if (E.SFX && r !== 'soft') E.SFX.win(); X.panel(''); X.msg(esc(tx('open'))); await wait(1000); if (!live()) return;
          if (R.sh < SH) { X.menu(); return; }
        }
        await calls(b);
      } finally { busy = false; }
    }
    async function calls(b) {
      orbShow('ring'); R.call = Math.min(3, R.call | 0);
      if (R.call < 3) { X.panel(''); X.msg(esc(tx('calls'))); await wait(1500); if (!live()) return; }
      while (R.call < 3) {
        const id = CALLS[R.call];
        if (id === 'c.fact' && !R.facts.some(k => M.facts[k] && M.facts[k].tell && M.facts[k].read)) { await first(); if (!live()) return; }   // 一件也没听过：它先说一件
        X.msg(''); const r = await ask({ id, call: true, title: tx(id) }); if (!live()) return; if (r === 'worry') return worry(); if (r !== 'ok' && r !== 'soft') return;
        R.call++; save(b); E.save(); plateSync(); const c = orb && orb.querySelector('.r' + (R.call - 1)); if (c) c.classList.add('on'); if (E.SFX && E.SFX.star && r !== 'soft') E.SFX.star(R.call); await wait(700); if (!live()) return;
      }
      // 三个光圈都合上了：一定收服
      R.got = today(); ['sh', 'hp', 'call', 'lose', 'mercy'].forEach(k => delete R[k]); X.panel(''); orbOpen(); X.sealed(); const on = await X.keep(); orbHide(); E.save(); if (on) { over = true; X.win(); }
    }
    async function first() {
      const k = ['age', 'kin', 'from', 'eat', 'colour'].concat(Object.keys(M.facts)).find(k => M.facts[k] && M.facts[k].tell && M.facts[k].read); if (!k) return; const l = M.facts[k]; R.facts.push(k);
      X.panel('<div class="lf"><div class="lf-line"><div class="lf-face"><img src="assets/mon2d/' + esc(o.mon) + '.webp" alt="" onerror="this.remove()"></div><div class="lf-w"><div class="lf-t" lang="' + esc(lang) + '">' + esc(l.t) + '</div><div class="lf-m">' + esc(mean(l.m)) + '</div></div></div></div>', 'leg'); await wait(300); await say(l.t); await wait(1400);
    }
    // 说到难过、危险的事：马上停下来，好好说一句。那一天记给家长（只有日子，没有他说的话），不算输
    function worry() {
      UI().careLog(S, o.mon, today()); E.save(); if (et.hush) et.hush(); orbHide(); X.msg('');
      X.panel('<div class="lf" data-id="worry"><div class="lf-h"><span>' + esc(tt('care')) + '</span><button type="button" class="lf-spk" aria-label="' + esc(tt('again')) + '">' + (UI().ICON.spk || '') + '</button></div><p>' + esc(tt('care.1')) + '</p><p>' + esc(tt('care.2')) + '</p><button type="button" class="lf-b" data-act="bEnd">' + esc(tt('okay')) + '</button></div>', 'leg');
      const q = doc().querySelector('#b-panel .lf[data-id=worry] .lf-spk'); if (q) q.addEventListener('click', ev => { ev.stopPropagation(); UI().careSay(); }); if (UI().careSay) UI().careSay();   // 打开就念给他听，再点喇叭再念一遍
    }

    return {
      mon: o.mon, floor: mx => floorOf(R.sh, mx), top: mx => topOf(R.sh, mx), due: b => !over && (R.sh >= SH || b.foeHp <= floorOf(R.sh, X.stats(X.foe()).hp)), go, save, plate,
      // 体力照上次剩的几分之几接着算；和盾的数目对不上时信盾
      start(mx, tools) { X = tools; const v = R.hp == null || !(R.hp >= 0) ? topOf(R.sh, mx) : Math.round(R.hp * mx); return Math.max(floorOf(R.sh, mx), Math.min(topOf(R.sh, mx), v)); },
      hello: () => esc(tx(R.mercy && R.lose && !R.lose.c && o.eased ? 'mercy' : 'hello', { n: o.name })), txt: k => esc(tx(k)),
      lost: b => { save(b); lose(R); E.save(); },
    };
  }

  // ---------- 岛上：走近它按 A ----------
  async function meet(C, n, id, x) {
    const E = C.E, S = E.S, R = TT().rec(S, n.mon), M = x.bank.mon[n.mon], esc_ = t => ({ html: esc(t) }), mean = m => (LG().T && LG().T.mean ? LG().T.mean(m) : '') || TT().mean(m, ET().meanLang) || '', on = R.sh || R.hp < 1 || R.call; let yes = false;
    C.faceEach(n);
    await C.talk([].concat(x.fresh ? [] : [{ who: x.nm, emo: '🫧', en: M.good.t, ui: mean(M.good.m), lang: true }], [{ who: x.nm, emo: '🫧', en: '', ui: tx(on ? 'again' : 'door'), lang: true, kind: 'choice', opts: [Object.assign(esc_(tx('go')), { cls: 'sun' }), Object.assign(esc_(tt('no')), { cls: 'ghost' })], pick: i => { yes = i === 0; return []; } }]));
    if (!yes) return 'pass';
    C.MG.healAll();   // 岛上没有休息站：比之前大家先泡泡温泉，体力都是满的
    const lv = level(S, n.mon), who = root.EchoWho.band() || 'kid';
    const leg = make({ E, bank: x.bank, mon: n.mon, name: root.EchoI18n && root.EchoI18n.label ? root.EchoI18n.label(C.MG.species(n.mon)) : x.nm, kid: TT().kid(who), eased: lv < LV_OF(n.mon) });
    const res = await C.battle('wild', { arena: 'spring', foes: [C.MG.newMon(n.mon, lv)], noCatch: true, noWhiteout: true, tag: { title: esc(x.nm), sub: '' }, leg });
    if (res === 'caught') { C.set('leg:' + n.mon); C.remove(n); if (C.refresh) C.refresh(); E.save(); return 'caught'; }   // 它跟你走了，岛上就没有它了
    if (res === 'lose') {
      C.MG.healAll(); await C.goMap(id, { x: 1, y: 17, dir: 'right' }); if (C.wait) await C.wait(300);
      await C.talk([{ who: raw2('w.who.nar'), emo: '♨️', en: '', ui: tx('rested'), lang: true }]);
    }
    return res;
  }
  const raw2 = k => (root.EchoI18n ? root.EchoI18n.t(k) : '');

  const API = { T: T_, reads: readsOf, make, meet, level, order, lose, floorOf, topOf, LV, CALLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.EchoLegendFight = API;
})(typeof window !== 'undefined' ? window : globalThis);
