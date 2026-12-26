// 回声岛 · 三面石鼓（EchoRiddle）：先听，再说，然后敲。规则是纯函数（make、check、line），小条（play）只管画、念、听。
// 三回：前两回听见哪面鼓、几下，照着各说一遍，再去敲；第三回飘来一个大泡泡，先打个招呼，它问哪一面，你告诉它，鼓自己响。一共开口 6 句。
// 说的话真的听（E.recognize），判对用 TeachMatch；从不把答案交给识别。两次没听清 → 两张画点一张，照样往下走（不算开口）。
// 现在不方便说、话筒没开：听了点、听了敲，一样解得开。敲多了敲少了都是「咚？」，慢一点再念一遍，什么都不扣。
(function (root) {
  'use strict';
  const COLOURS = ['red', 'blue', 'yellow'], NUM = [2, 3, 4, 5];
  const NODE = typeof module !== 'undefined' && module.exports, MT = () => root.TeachMatch || (NODE ? require('./teach/match.js') : null);

  // ---------- 规则 ----------
  // o：{ rng, last 上一次的次序（不和它一样） }
  function make(o) {
    o = o || {}; const rng = o.rng || Math.random, pick = a => a[Math.floor(rng() * a.length) % a.length];
    const mix = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)) % (i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    let C, key; for (let t = 0; t < 20; t++) { C = mix(COLOURS); key = C.join(); if (key !== o.last) break; }
    if (key === o.last) { C = [C[1], C[2], C[0]]; key = C.join(); }
    const a = pick(NUM), b = pick(NUM.filter(n => n !== a));
    const rounds = [{ colour: C[0], n: a }, { colour: C[1], n: b }, { ask: true, colour: C[2] }];
    const FLOW = [['hearColour', 'sayColour', 'hearNum', 'sayNum', 'strike'], ['hearColour', 'sayColour', 'hearNum', 'sayNum', 'strike'], ['hearHello', 'sayHello', 'hearAsk', 'ask']];
    let i = 0, k = 0, tries = 0, pics = null, count = 0, quiet = false, spoken = 0, slow = false;
    const cur = () => (i > 2 ? null : rounds[i]), phase = () => (i > 2 ? 'done' : FLOW[i][k]);
    const says = p => /^say|^ask$/.test(p);
    function next() {
      tries = 0; pics = null; count = 0; slow = false; k++; if (k >= FLOW[i].length) { k = 0; i++; }
      // 不说话的路：要说的那几步跳过去（最后那一问换成点画）
      if (quiet && i <= 2 && says(phase())) { if (phase() === 'ask') cards(); else next(); }
      return now();
    }
    // 两张画：对的一张、别的一张，左右随便
    function cards() {
      const p = phase(), r = cur();
      if (p === 'sayNum') { const w = pick(NUM.filter(n => Math.abs(n - r.n) >= 1 && n !== r.n)); pics = mix([{ n: r.n, right: true }, { n: w }]); }
      else if (p === 'sayHello') pics = mix([{ hello: true, right: true }, { colour: pick(COLOURS) }]);
      else pics = mix([{ colour: r.colour, right: true }, { colour: pick(COLOURS.filter(c => c !== r.colour)) }]);
    }
    function now() { const r = cur(); return { i, phase: phase(), colour: r ? r.colour : '', n: r && r.n ? r.n : 0, tries, pics, count, quiet, spoken, slow }; }
    // j：check() 的结果 { ok, other }；没出声、没听清给 {}。→ { ok } | { other 说的是别的颜色 / 别的数 } | { again }
    function heard(j) {
      if (!says(phase())) return { again: true };
      if (j && j.ok) { spoken++; next(); return { ok: true }; }
      tries++; slow = true; if (tries >= 2 && !pics) cards();
      return j && j.other ? { other: true } : { again: true };
    }
    function tap(x) { if (!pics || !pics[x]) return { again: true }; if (pics[x].right) { next(); return { ok: true }; } tries++; slow = true; return { other: true }; }
    // 敲一下。敲的不是那一面、敲多了 → { dong }，从头数
    function strike(c) {
      const r = cur(); if (phase() !== 'strike') return { again: true };
      if (c !== r.colour || count >= r.n) { count = 0; tries++; slow = true; return { dong: true }; }
      count++; return { hit: count };
    }
    // 停手了：数对了往下走，少了 → 咚？
    function settle() { const r = cur(); if (phase() !== 'strike' || !count) return { again: true }; if (count === r.n) { next(); return { ok: true }; } count = 0; tries++; slow = true; return { dong: true }; }
    function silent() { quiet = true; if (says(phase())) { if (phase() === 'ask') { if (!pics) cards(); } else next(); } return now(); }
    return { rounds, key, now, next, heard, tap, strike, settle, silent };
  }

  // ---------- 这一步该说的那句（从课程里拿，四门语言一样） ----------
  const dataOf = c => (c && c.data) || c;
  const find = (c, concept) => { const I = c.items || {}, id = Object.keys(I).find(x => I[x].c === concept); return id ? Object.assign({ id }, I[id]) : null; };
  // what：{ colour } | { n } | { hello } | { which } → { t 学的语言, r 读音, id 课程里的编号, ids }
  function line(course, what) {
    const c = dataOf(course); if (!c) return null;
    if (what.n) { const it = find(c, 'num.1-5'), w = ((c.own || {}).n || {})['n.' + what.n] || {}, l = c.lang, up = s => s.charAt(0).toUpperCase() + s.slice(1); return { t: l === 'ja' ? (w.r || w.t) + '。' : l === 'zh' ? w.t + '。' : up(w.t || String(what.n)) + '.', r: w.r || '', id: it ? it.id : '' }; }
    if (what.hello) { const it = find(c, 'greet.hello'); return it && { t: it.t, r: Array.isArray(it.r) ? it.r.join(c.lang === 'zh' ? ' ' : '') : '', id: it.id }; }
    if (what.which) { const it = find(c, 'ask.which'); return it && { t: it.t, r: Array.isArray(it.r) ? it.r.join(c.lang === 'zh' ? ' ' : '') : '', id: it.id }; }
    const f = find(c, 'want.colour'), o = ((c.own || {}).colour || {})['colour.' + what.colour]; if (!f || !o) return null;
    const put = (s, k) => String(s).replace(/\{COLOUR(?::(\w+))?\}/g, (m, q) => { const v = q && o.f && o.f[q]; return Array.isArray(v) ? v[k] : v || (k ? o.r || o.t : o.t); });
    return { t: put(f.t, 0), r: Array.isArray(f.r) ? put(f.r.join(c.lang === 'zh' ? ' ' : ''), 1) : '', id: f.id };
  }
  // 听到的话对不对：alts 识别给的几种写法。{ ok 就是这一句, other 说了别的颜色 / 别的数, band, heard }
  function check(course, what, alts) {
    const M = MT(), list = (alts || []).filter(Boolean); if (!M || !course || !list.length) return {};
    const J = (take, draw) => { const a = M.accepts({ take }, { course, draw }); return a.length ? M.judge(list, a, M.options(course, { accepts: a })) : { band: 'no' }; }, good = r => r.band === 'clear' || r.band === 'near';
    if (what.hello) { const r = J(['greet.hello']); return { ok: good(r), band: r.band, heard: r.heard || '' }; }
    if (what.n) {
      const r = J(['num.1-5'], 'n.' + what.n); if (good(r)) return { ok: true, band: r.band, heard: r.heard || '' };
      return { other: [1, 2, 3, 4, 5].some(n => n !== what.n && good(J(['num.1-5'], 'n.' + n))), band: r.band, heard: r.heard || '' };
    }
    const r = J(['want.colour'].concat(COLOURS.concat('green').map(c => 'colour.' + c))); if (!good(r)) return { band: r.band, heard: r.heard || '' };
    const it = (dataOf(course).items || {})[r.id] || {}, said = (r.slots && r.slots.COLOUR) || it.c || '';
    return said === 'colour.' + what.colour ? { ok: true, band: r.band, heard: r.heard || '' } : { other: true, band: r.band, heard: r.heard || '' };
  }

  // ---------- 鼓声（现场合成，不用下载） ----------
  const PITCH = { red: 92, blue: 116, yellow: 146 };
  function boom(c, odd) {
    const E = root.EchoWorld && root.EchoWorld._debug ? root.EchoWorld._debug().E : null; if (!E || !E.S.settings.sfx || !E.ac) return;
    try {
      const a = E.ac(); if (!a) return; const t = a.currentTime, f = PITCH[c] || 100;
      const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f * 2.1, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); if (odd) o.frequency.linearRampToValueAtTime(f * 1.7, t + .3);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(odd ? .22 : .5, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + (odd ? .34 : .5)); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + .55);
    } catch (e) { /* 没有声音也能玩 */ }
  }

  // ---------- 小条 ----------
  const doc = () => root.document, tx = k => (root.EchoI18n ? root.EchoI18n.t('leg.r.' + k) : k), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COL = { red: ['#e2574a', '#a92f28'], blue: ['#3f86d8', '#235596'], yellow: ['#f7c23f', '#c08417'] };
  const mark = (c, x, y, r) => (c === 'red' ? '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>' : c === 'blue' ? '<rect x="' + (x - r * .9) + '" y="' + (y - r * .9) + '" width="' + r * 1.8 + '" height="' + r * 1.8 + '" rx="1.5"/>' : '<path d="M' + x + ',' + (y - r * 1.1) + 'l' + r * 1.15 + ',' + r * 2 + 'h' + -r * 2.3 + 'z"/>');
  const drumSVG = c => '<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="57" rx="24" ry="5" fill="#00000022"/><path d="M8,18v28c0,6 11,11 24,11s24,-5 24,-11V18z" fill="' + COL[c][0] + '"/><path d="M8,40v6c0,6 11,11 24,11s24,-5 24,-11v-6c0,6 -11,11 -24,11S8,46 8,40z" fill="' + COL[c][1] + '"/><ellipse cx="32" cy="18" rx="24" ry="10" fill="#8a6442"/><ellipse cx="32" cy="16.5" rx="21.5" ry="8.4" fill="#fff6e2"/><g fill="#fff6e2">' + mark(c, 32, 40, 8) + '</g></svg>';
  const numSVG = n => '<svg viewBox="0 0 64 64" aria-hidden="true">' + Array.from({ length: n }, (_, i) => { const a = [[[32, 32]], [[20, 32], [44, 32]], [[20, 42], [44, 42], [32, 21]], [[20, 21], [44, 21], [20, 44], [44, 44]], [[17, 19], [47, 19], [32, 32], [17, 46], [47, 46]]][n - 1][i]; return '<circle cx="' + a[0] + '" cy="' + a[1] + '" r="8.5" fill="#8a6442"/><circle cx="' + a[0] + '" cy="' + (a[1] - 1.5) + '" r="7" fill="#fff6e2"/>'; }).join('') + '</svg>';
  const waveSVG = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 38c-5-10-8-17-4-18 3-1 5 5 7 9-3-9-5-15-1-16s6 7 8 14c-1-8-1-14 3-14s3 8 4 15c1-6 3-10 6-9s1 8 0 14c-1 9-3 17-11 18S24 46 20 38z" fill="#f3c08f" stroke="#6b4632" stroke-width="2.4" stroke-linejoin="round"/><path d="M48 12c4 2 6 5 7 9M10 44c0 5 2 8 6 11" fill="none" stroke="#6b4632" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.6L13 19V5L7.600 9.500z" fill="currentColor"/><path d="M15.800 9a4.200 4.200 0 0 1 0 6M18.300 6.500a7.800 7.800 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>', TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.700 4.800L19.500 7" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CSS = '#leg-riddle{position:absolute;left:0;right:0;bottom:0;z-index:58;display:flex;justify-content:center;padding:0 calc(10px + env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) calc(10px + env(safe-area-inset-left,0px));pointer-events:none;color:#4a2c1c;font-family:inherit}'
    + '#leg-riddle .lr-box{pointer-events:auto;position:relative;box-sizing:border-box;width:min(560px,100%);background:#fff8ea;border:3px solid #b9583c;border-radius:24px;box-shadow:0 5px 0 #8d3f2a,0 12px 26px rgba(60,20,8,.28);padding:14px 16px 12px;text-align:center}'
    + '#leg-riddle .lr-top{display:flex;align-items:center;gap:10px;min-height:44px}#leg-riddle .lr-h{flex:1;font-weight:800;font-size:17px;line-height:1.35;text-wrap:balance}#leg-riddle .lr-dots{display:flex;gap:6px}#leg-riddle .lr-dots i{width:11px;height:11px;border-radius:50%;background:#ecd3b4}#leg-riddle .lr-dots i.on{background:#b9583c}#leg-riddle .lr-dots i.ok{background:#4c9a4a}'
    + '#leg-riddle button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}#leg-riddle .lr-rd{flex:none;width:46px;height:46px;border-radius:50%;border:2.5px solid #b9583c;background:#ffe9cd;padding:9px;color:#8d3f2a}#leg-riddle .lr-rd.on{background:#ffcf8a;animation:lr-p 1s infinite}'
    + '#leg-riddle .lr-t{min-height:30px;margin:4px 0 6px;font-size:23px;font-weight:800;overflow-wrap:anywhere}#leg-riddle .lr-t small{display:block;font-size:14px;font-weight:600;color:#8a6a52}#leg-riddle .lr-row{display:flex;justify-content:center;gap:12px;align-items:stretch;flex-wrap:nowrap}'
    + '#leg-riddle .lr-d{flex:1 1 0;max-width:138px;min-width:0;border:2.5px solid #e3c49f;border-radius:18px;background:#fffdf7;padding:8px 6px;transition:transform .1s}#leg-riddle .lr-d svg{width:min(82px,100%);height:auto;display:block;margin:auto}#leg-riddle .lr-d.hit{transform:translateY(4px) scale(.95);background:#ffe9cd}#leg-riddle .lr-d.no{animation:lr-s .36s}'
    + '#leg-riddle .lr-mic{width:74px;height:74px;border-radius:50%;border:0;background:#b9583c;color:#fff8ea;padding:19px;box-shadow:0 4px 0 #8d3f2a}#leg-riddle .lr-mic.on{background:#e2574a;animation:lr-p 1s infinite}#leg-riddle .lr-mic.ok{background:#4c9a4a;box-shadow:0 4px 0 #35752f}#leg-riddle .lr-w{font-size:14.5px;font-weight:700;color:#7a5238;min-height:21px;margin-top:6px}'
    + '#leg-riddle .lr-bot{display:flex;justify-content:space-between;gap:8px;margin-top:4px}#leg-riddle .lr-p{font-size:15.5px;font-weight:600;line-height:1.5;color:#6d4a35;margin:6px 0}#leg-riddle .lr-ok{display:block;width:100%;min-height:50px;border:0;border-radius:16px;background:#b9583c;color:#fff8ea;font-size:17px;font-weight:800;box-shadow:0 4px 0 #8d3f2a;margin-top:8px}#leg-riddle .lr-l{border:0;background:none;min-height:44px;padding:6px 8px;font-size:14px;font-weight:700;color:#8d3f2a;text-decoration:underline;text-underline-offset:3px}#leg-riddle [hidden]{display:none!important}'
    + '@keyframes lr-p{50%{box-shadow:0 0 0 9px rgba(226,87,74,.22)}}@keyframes lr-s{25%{transform:translateX(-7px)}75%{transform:translateX(7px)}}@media (prefers-reduced-motion:reduce){#leg-riddle *{animation:none!important}}'
    + '@media (max-height:480px){#leg-riddle{justify-content:flex-end}#leg-riddle .lr-box{width:min(390px,56%);padding:8px 12px 6px}#leg-riddle .lr-t{font-size:19px;min-height:24px;margin:0 0 3px}#leg-riddle .lr-h{font-size:15px}#leg-riddle .lr-d{padding:4px}#leg-riddle .lr-d svg{width:min(58px,100%)}#leg-riddle .lr-mic{width:58px;height:58px;padding:14px}#leg-riddle .lr-l{min-height:44px}}';
  let styled = false, LAST = '';
  const T = { hear: null, fast: false, rng: null, now: null, view: null };   // 测试：hear 接下来「听到」什么（数组或函数）；fast 不等拍子

  // 演一遍。C 是剧情工具（world.js 的 SC）；o.fx 写给 3D 看的（鼓响、泡泡），o.course 课程。→ true 解开了 | false 先走开
  function play(C, o) {
    const E = C.E, ET = root.EchoTeach, fx = (o && o.fx) || {}, d = doc(), host = d.getElementById('world') || d.body, c = o.course;
    if (!c) return (ET && ET.ready ? Promise.resolve(ET.ready()).catch(() => null) : Promise.resolve()).then(() => { const k = ET && ET.course; return k ? play(C, Object.assign({}, o, { course: k })) : false; });
    if (!styled) { styled = true; const s = d.createElement('style'); s.textContent = CSS; d.head.appendChild(s); }
    const old = d.getElementById('leg-riddle'); if (old) old.remove();
    const R = make({ rng: T.rng || Math.random, last: LAST }); LAST = R.key; T.now = R.now; T.game = R;
    const el = d.createElement('div'); el.id = 'leg-riddle'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', tx('t'));
    el.innerHTML = '<div class="lr-box"><div class="lr-top"><button type="button" class="lr-rd" data-r="spk" aria-label="' + esc(tx('listen')) + '">' + SPK + '</button><div class="lr-h" aria-live="polite"></div><div class="lr-dots" aria-hidden="true"><i></i><i></i><i></i></div></div><div class="lr-t"></div><div class="lr-row"></div><div class="lr-w" aria-live="polite"></div><div class="lr-bot"><button type="button" class="lr-l" data-r="leave">' + esc(tx('leave')) + '</button><button type="button" class="lr-l" data-r="quiet">' + esc(tx('quiet')) + '</button></div></div>';
    host.appendChild(el);
    const $ = q => el.querySelector(q), head = $('.lr-h'), text = $('.lr-t'), row = $('.lr-row'), low = $('.lr-w'), spk = $('[data-r=spk]'), quietB = $('[data-r=quiet]');
    let dead = false, res = null, tok = 0, setT = 0, listening = false;
    const done = new Promise(r => { res = r; }), wait = ms => new Promise(r => setTimeout(r, T.fast ? 0 : ms)), modes = () => (ET && ET.mode ? ET.mode() : {});
    const end = ok => { if (dead) return; dead = true; tok++; clearTimeout(setT); if (ET && ET.hush) ET.hush(); if (listening && E.stopListening) E.stopListening(); fx.bubble = null; API.open = null; d.removeEventListener('visibilitychange', onHide); el.remove(); view && view.removeEventListener('pointerdown', onView, true); T.now = null; res(ok); };
    API.open = () => end(false);   // 走开了（左上角、换图）：这一条跟着收掉，鼓还在原地等
    // 切走了：话筒马上关；回来从这一步重新听
    let hid = false; const onHide = () => { if (d.hidden) { hid = true; tok++; if (listening && E.stopListening) E.stopListening(); listening = false; if (ET && ET.hush) ET.hush(); } else if (hid && !dead) { hid = false; if (el.dataset.phase !== 'worry') show(); } };
    d.addEventListener('visibilitychange', onHide);
    const what = p => (p.phase === 'sayColour' || p.phase === 'hearColour' || p.phase === 'ask' ? { colour: p.colour } : /Num$/.test(p.phase) ? { n: p.n } : /Hello$/.test(p.phase) ? { hello: true } : { which: true });
    const say = async (x, slow) => { if (!x || dead) return; spk.classList.add('on'); try { if (ET && ET.say && !T.fast) await Promise.race([ET.say(x.id && !/one_five|_x_/.test(x.id) ? { id: x.id, t: x.t, g: 'm' } : { t: x.t, g: 'm' }, { g: 'm', slow: !!slow, rate: slow ? .75 : 1 }), wait(5200)]); } catch (e) { /* 念不出来：字会写出来 */ } if (!dead) spk.classList.remove('on'); };
    const write = (x, on) => { text.innerHTML = on && x ? esc(x.t) + (x.r && c.lang !== 'en' && c.lang !== 'es' && x.r !== x.t ? '<small>' + esc(x.r) + '</small>' : '') : ''; };
    const hit = (col, ok) => { fx.hit = { colour: col, at: root.performance ? performance.now() : Date.now(), ok }; boom(col, !ok); };
    const drums = () => { row.innerHTML = ['red', 'yellow', 'blue'].map(k => '<button type="button" class="lr-d" data-c="' + k + '" aria-label="' + esc(tx(k)) + '">' + drumSVG(k) + '</button>').join(''); };
    const cards = p => { row.innerHTML = p.pics.map((q, i) => '<button type="button" class="lr-d" data-p="' + i + '" aria-label="' + esc(q.colour ? tx(q.colour) : q.n ? String(q.n) : line(c, { hello: 1 }).t) + '">' + (q.colour ? drumSVG(q.colour) : q.n ? numSVG(q.n) : waveSVG) + '</button>').join(''); };
    const mic = () => { row.innerHTML = '<button type="button" class="lr-mic" data-r="mic" aria-label="' + esc(tx('mic')) + '">' + MIC + '</button>'; };
    const heardOf = p => (p.phase === 'ask' ? line(c, { which: true }) : p.phase === 'strike' ? null : line(c, what(p)));   // 喇叭念的那一句
    async function replay(slow) {
      const p = R.now(); if (p.phase === 'strike') { await say(line(c, { colour: p.colour }), slow); await wait(220); await say(line(c, { n: p.n }), slow); } else await say(heardOf(p), slow);
    }
    // 画这一步。听的那几步自己往下走
    async function show(why) {
      const my = ++tok, p = R.now(); if (dead) return;
      el.dataset.phase = p.phase; quietB.hidden = p.quiet || !/^say|^ask$/.test(p.phase); el.querySelectorAll('.lr-dots i').forEach((q, i) => { q.className = i < p.i ? 'ok' : i === p.i ? 'on' : ''; });
      fx.bubble = p.i === 2 ? { colour: /Ask$|^ask$/.test(p.phase) ? p.colour : '' } : null;
      if (p.phase === 'done') { end(true); return; }
      const deaf = !!modes().deaf, open = p.tries > 0 || deaf, x = line(c, what(p));
      if (/^hear/.test(p.phase)) {
        head.textContent = tx('hear'); row.innerHTML = ''; low.textContent = ''; write(heardOf(p), deaf); if (p.phase === 'hearColour') drums();
        await wait(420); if (my !== tok) return; await say(heardOf(p), false); await wait(260); if (my !== tok) return; R.next(); show(); return;
      }
      if (p.phase === 'strike') {
        head.textContent = tx(why === 'dong' ? 'dong' : 'strike'); drums(); low.textContent = ''; const a = line(c, { colour: p.colour }), b = line(c, { n: p.n });
        text.innerHTML = open ? esc(a.t) + ' ' + esc(b.t) : ''; if (why === 'dong' || p.quiet) { await wait(why === 'dong' ? 500 : 0); if (my === tok) await replay(why === 'dong'); }
        return;
      }
      if (p.pics) { head.textContent = tx(p.phase === 'ask' ? 'ask' : 'pick'); cards(p); low.textContent = ''; if (p.phase === 'ask') bubble(p.colour, true); else write(x, deaf); await wait(300); if (my === tok) await replay(true); return; }
      head.textContent = tx(why === 'again' ? 'once' : p.phase === 'sayHello' ? 'greet' : p.phase === 'ask' ? 'ask' : 'say'); mic(); low.textContent = tx('mic');
      if (p.phase === 'ask') bubble(p.colour, open); else write(x, open);   // 先凭耳朵说；没说清过一次、或者现在听不到声音，字才写出来
      if (why === 'again') { await wait(200); if (my === tok) await (p.phase === 'ask' ? say(x, true) : replay(true)); }
    }
    // 大泡泡：里面是那面鼓；第二次才写出该说的话
    function bubble(col, word) { text.innerHTML = '<span style="display:inline-block;width:86px;height:86px;border-radius:50%;padding:13px;box-sizing:border-box;border:3px solid #8fd6e6;background:radial-gradient(circle at 32% 28%,#fff 0 9%,#dff6fb 40%,#b9e8f2)">' + drumSVG(col) + '</span>' + (word ? '<div>' + esc(line(c, { colour: col }).t) + '</div>' : ''); }
    // 听一句：测试注入 → 手机认不了的只听有没有出声 → 真的识别（答案不交出去）
    async function hear() {
      if (T.hear) { const v = typeof T.hear === 'function' ? T.hear(R.now()) : T.hear.shift(); return { alts: [].concat(v || []).filter(Boolean) }; }
      const ear = ET && ET.ears ? ET.ears() : { kind: 'self' }; if (ear.kind === 'none') return { off: true };
      if (ear.kind !== 'sr' || !E.recognize) return loud();
      const r = await E.recognize(t => { if (!dead && t) low.textContent = t; }, null, { noCloud: !ear.cloud, patient: true }); if (ET && ET.touch) ET.touch();
      return /^(denied|blocked|mic|not-allowed)$/.test((r && (r.why || r.err)) || '') ? { off: true } : { alts: (r && r.alts) || [] };
    }
    // 手机还认不了这门语言：只听有没有出声（不录下来），不说对不对
    async function loud() {
      let st, ax; try { st = await root.navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return { off: true }; }
      const Mu = root.EchoMusic; if (Mu && Mu.hold) Mu.hold(true);
      try {
        ax = new (root.AudioContext || root.webkitAudioContext)(); if (ax.state !== 'running') await ax.resume(); const an = ax.createAnalyser(); an.fftSize = 1024; ax.createMediaStreamSource(st).connect(an);
        const b = new Float32Array(1024), t0 = Date.now(); let on = 0; while (!dead && Date.now() - t0 < 4500 && !(on && Date.now() - on > 900)) { await new Promise(r => setTimeout(r, 60)); an.getFloatTimeDomainData(b); let s = 0; b.forEach(v => { s += v * v; }); if (Math.sqrt(s / b.length) > .022) on = Date.now(); }
        return { alts: [], loud: !!on };
      } catch (e) { return { alts: [] }; } finally { st.getTracks().forEach(t => t.stop()); if (Mu && Mu.hold) Mu.hold(false); if (ax) try { ax.close(); } catch (e) { /* 忽略 */ } }
    }
    async function onMic(b) {
      if (listening) { if (E.stopListening) E.stopListening(); return; }
      const my = ++tok, p = R.now(); listening = true; if (ET && ET.hush) ET.hush(); b.classList.add('on'); low.textContent = tx('on');
      let h; try { h = await hear(); } catch (e) { h = { alts: [] }; } listening = false; if (dead || my !== tok) return; b.classList.remove('on');
      if (h.off) { if (UI()) UI().T.mute = true; R.silent(); low.textContent = tx('nomic'); await wait(1600); show(); return; }
      if ((h.alts || []).length && root.TeachTrial && root.TeachTrial.worried(h.alts)) return worry();
      const j = h.loud ? { ok: true, loud: true } : check(c, what(p), h.alts), r = R.heard(j);
      if (r.ok) {
        b.classList.add('ok'); b.innerHTML = TICK; low.textContent = tx(h.loud ? 'got' : 'ok'); if (E.SFX) E.SFX.ok(3);
        if (p.phase === 'ask') hit(p.colour, true);
        await wait(1300); show(); return;   // 说对以后停一拍再走
      }
      if (r.other) { boom(p.colour, true); head.textContent = tx('dong'); } low.textContent = h.alts && h.alts[0] ? '“' + h.alts[0] + '”' : tx('once'); await wait(r.other ? 700 : 500); show('again');
    }
    // 说到难过、危险的事：谜题先放下，换成求助那一页（和试炼同一页、同样念出来），那天记给家长
    const UI = () => root.TeachTrialUI || null;
    function worry() {
      tok++; clearTimeout(setT); if (ET && ET.hush) ET.hush(); const L = root.EchoLegend, m = L && L.LIST && C.map && L.LIST[C.map.id]; if (UI()) UI().careLog(E.S, m ? m.mon : 'springlion'); if (E.save) E.save(); fx.bubble = null; el.dataset.phase = 'worry';
      const t = k => esc(root.EchoI18n ? root.EchoI18n.t('leg.t.' + k) : k); el.querySelector('.lr-box').innerHTML = '<div class="lr-top"><div class="lr-h">' + t('care') + '</div><button type="button" class="lr-rd" data-r="care" aria-label="' + t('again') + '">' + SPK + '</button></div><p class="lr-p">' + t('care.1') + '</p><p class="lr-p">' + t('care.2') + '</p><button type="button" class="lr-ok" data-r="leave">' + t('okay') + '</button>'; if (UI()) UI().careSay();
    }
    function onDrum(k, b) {
      const p = R.now(); if (p.phase !== 'strike') return; clearTimeout(setT); tok++; if (ET && ET.hush) ET.hush();
      const r = R.strike(k); hit(k, !r.dong); if (b) { b.classList.add(r.dong ? 'no' : 'hit'); setTimeout(() => b.classList.remove('hit', 'no'), r.dong ? 380 : 110); }
      if (r.dong) { low.textContent = ''; show('dong'); return; }
      low.textContent = '●'.repeat(r.hit);
      setT = setTimeout(async () => { const my = ++tok, q = R.settle(); if (q.ok) { low.textContent = tx('ok'); if (E.SFX) E.SFX.ok(4); await wait(1000); if (my === tok) show(); } else { boom(k, true); show('dong'); } }, T.fast ? 60 : 1600);
    }
    async function onCard(i, b) {
      const p = R.now(), my = ++tok, r = R.tap(i); if (r.ok) { b.classList.add('hit'); low.textContent = tx('ok'); if (E.SFX) E.SFX.ok(2); if (p.phase === 'ask') hit(p.colour, true); await wait(900); if (my === tok) show(); } else { b.classList.add('no'); boom(p.colour, true); setTimeout(() => b.classList.remove('no'), 380); await wait(400); if (my === tok) replay(true); }
    }
    el.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b || dead) return; ev.stopPropagation();
      if (b.dataset.c) onDrum(b.dataset.c, b); else if (b.dataset.p) onCard(+b.dataset.p, b);
      else if (b.dataset.r === 'mic') onMic(b); else if (b.dataset.r === 'leave') end(false); else if (b.dataset.r === 'care') { if (UI()) UI().careSay(); }
      else if (b.dataset.r === 'quiet') { if (listening && E.stopListening) E.stopListening(); R.silent(); show(); }
      else if (b.dataset.r === 'spk') { if (listening) return; if (R.now().phase === 'ask') say(line(c, { which: true }), true); else replay(true); }
    });
    // 画面上的鼓也点得到
    const view = d.getElementById('w-view');
    function onView(ev) {
      const w = root.EchoWorld && root.EchoWorld.teach, dr = C.map && C.map.def && C.map.def.drums; if (!w || !dr || R.now().phase !== 'strike') return;
      let best = null; Object.keys(dr).forEach(k => { const s = w.screen(dr[k][0], dr[k][1], .6); if (!s) return; const q = Math.hypot(s.x - ev.clientX, s.y - ev.clientY); if (q < 64 && (!best || q < best.q)) best = { k, q }; });
      if (best) { ev.stopPropagation(); ev.preventDefault(); onDrum(best.k, el.querySelector('[data-c=' + best.k + ']')); }
    }
    if (view) view.addEventListener('pointerdown', onView, true);
    if (modes().mute || (UI() && UI().T.mute)) R.silent();
    show();
    return done;
  }

  const API = { open: null, make, check, line, boom, play, drumSVG, numSVG, COLOURS, T };
  if (NODE) module.exports = API;
  root.EchoRiddle = API;
})(typeof window !== 'undefined' ? window : globalThis);
