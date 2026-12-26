// 回声岛 · 怪兽开口说话（window.MonTalk）：说哪一句、这会儿该不该说、头上的字幕气泡。出声归 mon-cry.js，录音和字从那边拿。
//
//   MonTalk.say(怪兽, 心情, o) → Promise<{ ms, spoken }>   心情 greet 打招呼 / hurt 挨打 / happy 开心，每种两句，轮着说
//       o = { where 'battle' | 'world' | 'modal'  气泡在哪一层、要让开哪些东西
//             at()     它的头在画面上哪儿 { x, y, box?: [左, 上, 右, 下] }（页面像素）；不在画面里、已经走了 → null
//             key      同一个 key 同时只有一个气泡（对战里 me、foe 各一个）
//             wait     别的声音在念时等多久（规矩同 MonCry.play）
//             volume   声音大小
//             fallback 没有录音时放哪种叫声，默认 cry；null 就不出声
//             after    先等多少毫秒再说（同时弹出来的那句台词先念上）
//             ok()     真要开口那一刻再问一次 }
//   MonTalk.near(怪兽, at, 声音大小) → 这一次改成说一句吗（mon-cry.js 的 nearby 在要叫的时候问）
//   MonTalk.warm(怪兽, 心情)   先把录音读好      MonTalk.hush(where)   这一层的气泡收掉、那句停下（不写 where = 全部）
//
// 规矩：
//   · 没有录音（没下到、老课程包、家庭版）：不冒字，照旧叫一声。
//   · 要玩家开口的那一步、话筒开着：一声不出、一个气泡不冒；正在说的当场停（shy）。朗读在念：等它念完再说，等不到就算了（mon-cry.js 管）。
//   · 音效关掉：都不说。自动化测试的浏览器里默认不出声（网址加 ?sfx=1 才出），那时候这里也什么都不做。
(function (root) {
  'use strict';
  // ---------- 数都在这里 ----------
  const RULE = {
    HURT: .25,       // 一下掉了最大血量的几成以上，才说挨打的话（小擦伤照旧叫一声）
    HURT_MAX: 2,     // 一场最多说几句挨打的
    NEAR: .25,       // 野外走近、要叫的时候，几成改成说一句打招呼的（多久叫一次、多远听得见在 mon-cry.js 的 nearby：同一只至少隔 20 秒）
    BEAT: 1300,      // 说完再停多久才收气泡（和 world.js 的 BEAT 一样长）
    LAND: 1150,      // 对战开场：对手开了口，自己这只跳出来要多久才出选招的面板（落地就出，不等对手说完）
    WIN: 900,        // 打赢以后，镜头转到自己这只身上再说
    WAIT: 4500,      // 前面有别的声音在念，最多等多久
  };
  const GAP = 10, EDGE = 8, STEP = 12;   // 气泡离头多远、离屏幕边多远、找地方时一格多大

  // ---------- 气泡放哪儿（纯计算） ----------
  // a 头的位置，s 气泡大小 { w, h }，area 能放的范围 [左, 上, 右, 下]，hard 不能压的框（按钮、血条、面板……），soft 尽量不压的（怪兽自己、别的气泡）
  // → { x, y, hard: 压了多少, cost }；hard 是 0 才能用。先要不压，再要离头近、在头顶上
  const over = (x, y, s, r) => Math.max(0, Math.min(x + s.w, r[2]) - Math.max(x, r[0])) * Math.max(0, Math.min(y + s.h, r[3]) - Math.max(y, r[1]));
  function cost(x, y, a, s, hard, soft) {
    let h = 0, c = 0;
    for (const r of hard) h += over(x, y, s, r);
    for (const r of soft) c += over(x, y, s, r) / (s.w * s.h) * 160;
    const dx = Math.max(x - a.x, 0, a.x - x - s.w), dy = Math.max(y - a.y, 0, a.y - y - s.h), d = Math.hypot(dx, dy);
    c += Math.abs(d - GAP) + Math.abs(x + s.w / 2 - a.x) * .25 + (y + s.h <= a.y ? 0 : y >= a.y ? 70 : 40);
    return { x, y, hard: h, cost: c + (h ? 1e4 + h : 0) };
  }
  function place(a, s, area, hard, soft) {
    const x1 = Math.max(area[0], area[2] - s.w), y1 = Math.max(area[1], area[3] - s.h), cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const xs = [cl(a.x - s.w / 2, area[0], x1), x1], ys = [cl(a.y - GAP - s.h, area[1], y1), y1];
    for (let x = area[0]; x < x1; x += STEP) xs.push(x);
    for (let y = area[1]; y < y1; y += STEP) ys.push(y);
    let best = null;
    for (const y of ys) for (const x of xs) { const c = cost(x, y, a, s, hard, soft); if (!best || c.cost < best.cost) best = c; }
    return best;
  }
  // 两种写法是不是同一门语言（简体、繁体中文算一门）：学的语言和意思的语言一样时不出意思
  const same = (a, b) => String(a).split('-')[0] === String(b).split('-')[0];
  if (typeof module !== 'undefined' && module.exports) { module.exports = { RULE, place, over, same }; return; }

  let E = null, layer = null, raf = 0;
  const LAST = new Map(), BUB = new Map();   // 每只每种心情上次说的哪句；key → 现在的气泡
  const none = { ms: 0, spoken: false };
  const $ = id => document.getElementById(id);
  const cry = () => root.MonCry;
  const lang = () => (E && E.course) || 'en';

  // ---------- 这会儿该不该闭嘴 ----------
  // 要玩家开口的那一步：看得见话筒或者话筒下面那行字（没有话筒、自己说完点「说好了」的也有这行字）
  const MIC = '.mic,.mic-hint,.te-reel,#tk-ov,.pl,.su';
  const seen = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  function shy() {
    if (!E || document.hidden) return true;
    const RT = E.RT || {}, m = root.EchoMusic && root.EchoMusic.state ? root.EchoMusic.state() : {};
    if (m.hold > 0 || RT.listening || RT.recording || RT.chkBusy || E.S.settings.sfx === false) return true;
    const b = $('battle');
    if (b && RT.scr === 'battle' && /^(task|def)$/.test(b.dataset.p || '')) return true;   // 答题、防守
    if (root.EchoTeach && root.EchoTeach.on && root.EchoTeach.silent && root.EchoTeach.silent()) return true;   // 正在上课
    for (const e of document.querySelectorAll(MIC)) if (seen(e)) return true;
    return false;
  }

  // ---------- 说哪一句 ----------
  // 这种心情有录音的几句轮着来。只有一句能说、刚才说的又是它：这次不说（照旧叫一声），下次再说
  function next(id, mood, all) {
    const have = Object.keys(all).filter(k => k.replace(/\d+$/, '') === mood).sort(), at = id + '/' + mood, i = have.indexOf(LAST.get(at));
    if (!have.length) return null;
    if (have.length === 1 && i === 0) { LAST.delete(at); return null; }
    return have[i < 0 ? Math.floor(Math.random() * have.length) : (i + 1) % have.length];
  }
  async function say(id, mood, o) {
    o = o || {};
    const C = cry(), kind = o.fallback === undefined ? 'cry' : o.fallback;
    if (!C) return none;
    if (o.after) await new Promise(r => setTimeout(r, o.after));
    const free = () => !shy() && (!o.ok || o.ok());
    const plain = async ok => (kind ? { ms: await C.play(id, kind, Object.assign({ wait: o.wait, volume: o.volume }, ok && { ok })) || 0, spoken: false } : none);
    if (!C.enabled || !C.script || !E) return plain();
    if (shy()) return none;
    const all = await C.script(lang(), id), line = all && next(id, mood, all), at = o.at || (() => null);
    if (!line || !at()) return plain(free);   // 没有录音、看不见它在哪：照旧叫一声
    const t = all[line].t, key = o.key || o.where || 'world';
    let bub = null;
    return C.speak(id, line, {
      lang: lang(), wait: o.wait, volume: o.volume, fallback: kind, ok: () => free() && !!at(),
      started: () => { LAST.set(id + '/' + mood, line); bub = show({ id, line, t, key, where: o.where || 'world', at }); },
      ended: done => { if (bub) bub.over(done); },
    });
  }
  function near(id, at, volume) {
    if (!E || !cry() || !cry().enabled || Math.random() >= RULE.NEAR || BUB.size || shy() || !at()) return false;
    say(id, 'greet', { where: 'world', at, volume });
    return true;
  }
  async function warm(id, mood) {
    const C = cry(); if (!E || !C || !C.enabled || !C.script) return;
    const all = await C.script(lang(), id); if (!all) return;
    await Promise.all(Object.keys(all).filter(k => k.replace(/\d+$/, '') === mood).map(k => C.warm(lang(), id, k)));
  }
  function hush(where) {
    for (const b of [...BUB.values()]) if (!where || b.where === where) b.stop();
  }

  // ---------- 意思那一行 ----------
  // 跟着台词的规矩（world.js 的 zhFolded、设置里的「台词的意思」）：总是显示 / 点一下才显示 / 自动。
  // 自动：新教学里九成教过的句子先不出意思；老模式从第 5 座岛起，大地图上先不出。大地图上点气泡才出；对战里不能点，该折的就不出。
  // 学的语言和界面语言是同一门：没有意思这一行
  function mean(t, where) {
    const T = root.EchoTeach, m = (T && T.on && T.meanLang) || (root.EchoI18n ? root.EchoI18n.lang() : 'zh');
    if (same(m, lang())) return null;
    const text = t[m] || (same('en', lang()) ? t.zh : t.en); if (!text) return null;
    const how = E.S.settings.storyZh, W = root.EchoWorld;
    const fold = how === 'always' ? false : E.teach && E.teach.lineMode ? E.teach.lineMode(t[lang()]) === 'target' : how === 'tap' || (where === 'world' && !!(W && W.farIsle && W.farIsle()));
    return { text, lang: t[m] ? m : 'en', fold };
  }

  // ---------- 学的那句 ----------
  // 中文：台词里一大半字课程没教过，课程的词表只标得出一部分拼音；数据里有整句的拼音（py，一个字一个音）就整句标。关了「读音」照旧不标
  const HAN = /[\u3400-\u9fff]/;
  function zhRuby(text, py) {
    const r = String(py || '').split(' '), cs = Array.from(text); let i = 0;
    if (cs.filter(c => HAN.test(c)).length !== r.length) return '';
    return cs.map(c => (HAN.test(c) ? '<ruby>' + c + '<rt>' + E.esc(r[i++]) + '</rt></ruby>' : E.esc(c))).join('');
  }
  function said(t) {
    const l = lang(), s = t[l];
    return (l === 'zh' && t.py && E.S.settings.ruby !== false && zhRuby(s, t.py)) || (E.rubyLine ? E.rubyLine(s) : E.esc(s));
  }

  // ---------- 气泡 ----------
  const AVOID = {   // 每一层里不能压的
    battle: '#battle .hpcard,#battle .p-top>*,#battle .b-energy,#battle .b-msg .bm,#b-panel>*,#battle .b-shout,.toast',
    world: '#world .w-hud>*,#world .w-hud button,#world .w-ctrl button,#world .joy-base.on,#w-dlg,#w-note,#w-banner,#world .w-find,.toast',
    modal: '#modal button,#modal h2,#modal h3,#modal p,#modal .say-text,#modal .hp,.toast',
  };
  // 看不见的不用让：说话框弹出来时，顶上那排按钮是整排变透明（.w-hud 的 opacity 0），还占着地方
  // 同一遍里一个元素只问一次（几十个按钮都在同一层里面，以前每个都一路问到顶）
  let faint = null;
  const clear = e => { for (let q = e; q && q !== document.body; q = q.parentElement) { let v = faint && faint.get(q); if (v == null) { v = +getComputedStyle(q).opacity < .05; if (faint) faint.set(q, v); } if (v) return true; } return false; };
  const boxes = sel => [...document.querySelectorAll(sel)].map(e => (seen(e) && !clear(e) ? e.getBoundingClientRect() : null)).filter(Boolean).map(r => [r.left - 3, r.top - 3, r.right + 3, r.bottom + 3]);
  function show(o) {
    const was = BUB.get(o.key); if (was) was.drop();
    if (!layer || !layer.isConnected) { layer = document.createElement('div'); layer.id = 'mt'; document.body.appendChild(layer); }
    layer.className = o.where === 'modal' ? 'top' : '';
    const world = o.where === 'world', el = document.createElement(world ? 'button' : 'div'), m = mean(o.t, o.where);
    el.className = 'mt-b mt-' + o.where + (E.reduced ? '' : ' pop');
    if (world) { el.type = 'button'; el.tabIndex = -1; }
    el.innerHTML = '<b lang="' + lang() + '">' + said(o.t) + '</b>' + (m && (!m.fold || world) ? '<small lang="' + m.lang + '"' + (m.fold ? ' hidden' : '') + '>' + E.esc(m.text) + '</small>' : '') + '<i></i>';
    el.dataset.m = o.id; el.dataset.k = o.line;
    layer.appendChild(el);
    const b = { el, key: o.key, where: o.where, id: o.id, line: o.line, run: 0, end: 0, lost: 0, look: 0, ox: null, oy: 0, s: null };
    const size = () => { b.s = { w: el.offsetWidth, h: el.offsetHeight }; b.look = 0; };
    size();
    b.size = size;
    b.at = o.at;
    // 说完了（done）：停一拍再收；被掐掉的：当场收
    b.over = done => { if (BUB.get(b.key) !== b || b.again) return; b.talking = false; if (done) b.end = performance.now() + RULE.BEAT; else b.drop(); };
    b.drop = () => { if (BUB.get(b.key) === b) BUB.delete(b.key); el.remove(); };
    b.stop = () => { b.drop(); if (b.talking && cry()) cry().hush(); };
    b.talking = true;
    // 大地图上点一下：意思出来（折着的话），再听一遍
    if (world) el.addEventListener('click', async e => {
      e.stopPropagation(); el.blur();
      const s = el.querySelector('small[hidden]'); if (s) { s.hidden = false; size(); }
      if (shy()) return;
      const n = ++b.run; b.end = 0; b.again = true; if (b.talking) cry().hush(); b.again = false; b.talking = true;
      const r = await cry().speak(b.id, b.line, { lang: lang(), wait: 300, fallback: null, ok: () => BUB.get(b.key) === b && !shy(), ended: done => { if (n === b.run) b.over(done); } });
      if (!r.spoken && n === b.run) b.over(true);
    });
    BUB.set(o.key, b);
    step(b, performance.now(), true);
    if (!raf) raf = requestAnimationFrame(tick);
    return b;
  }
  function area() {
    const c = getComputedStyle(layer), px = k => parseFloat(c[k]) || 0;   // #mt 的内边距 = 安全区（刘海、底下的横条）
    return [px('paddingLeft') + EDGE, px('paddingTop') + EDGE, innerWidth - px('paddingRight') - EDGE, innerHeight - px('paddingBottom') - EDGE];
  }
  // 跟着头走。每 250 毫秒重新看一眼有没有更好的地方；压到不能压的（面板升上来、转屏）马上换
  function step(b, now, first) {
    const p = b.at();
    if (!p) {   // 不在画面里：先藏着，半秒还没回来就算走了
      b.el.style.visibility = 'hidden'; b.lost = b.lost || now;
      if (now - b.lost > 500) b.stop();
      return;
    }
    b.lost = 0;
    const smooth = !first && b.px != null && !E.reduced; b.px = smooth ? b.px + (p.x - b.px) * .35 : p.x; b.py = smooth ? b.py + (p.y - b.py) * .35 : p.y;
    const a = { x: b.px, y: b.py }, cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    if (now - b.look > (b.where === 'battle' ? 240 : 120) || first) {   // 对战里名牌、面板几乎不动，看稀一点
      b.look = now; faint = new WeakMap();   // 气泡消失后不留住已经拆掉的面板
      const ar = b.ar = area(), hard = boxes(AVOID[b.where]), soft = [];
      if (p.box) soft.push(p.box);
      if (b.where === 'battle') soft.push(...boxes('#battle .b-pop'));   // 掉血的数字
      for (const q of BUB.values()) if (q !== b && q.x != null) hard.push([q.x - 4, q.y - 4, q.x + q.s.w + 4, q.y + q.s.h + 4]);
      let best = place(a, b.s, ar, hard, soft);
      if (best.hard && !b.el.classList.contains('sm')) { b.el.classList.add('sm'); b.s = { w: b.el.offsetWidth, h: b.el.offsetHeight }; best = place(a, b.s, ar, hard, soft); }   // 放不下：字小一号再找
      b.bad = !!best.hard;   // 实在没有地方：不冒字，不挡按钮和血条
      const nowAt = b.ox == null ? null : cost(cl(a.x + b.ox, ar[0], ar[2] - b.s.w), cl(a.y + b.oy, ar[1], ar[3] - b.s.h), a, b.s, hard, soft);
      if (!nowAt || nowAt.hard || nowAt.cost > best.cost + 45) { b.ox = best.x - a.x; b.oy = best.y - a.y; }
    }
    const x = b.x = cl(a.x + b.ox, b.ar[0], Math.max(b.ar[0], b.ar[2] - b.s.w)), y = b.y = cl(a.y + b.oy, b.ar[1], Math.max(b.ar[1], b.ar[3] - b.s.h)), st = b.el.style;
    st.visibility = b.bad ? 'hidden' : ''; st.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';   // 不用 transform：弹出来那一下的 scale 会把 transform 里的位移也缩小，气泡就从别处飞过来
    // 小尾巴指着它：气泡在头上面、下面、左边、右边
    const side = y + b.s.h <= a.y + 6 ? 'd' : y >= a.y - 6 ? 'u' : x + b.s.w <= a.x ? 'r' : x >= a.x ? 'l' : '';
    if (b.side !== side) { b.side = side; b.el.dataset.t = side; }
    st.setProperty('--tx', cl(a.x - x, 20, b.s.w - 20).toFixed(1) + 'px'); st.setProperty('--ty', cl(a.y - y, 16, Math.max(16, b.s.h - 16)).toFixed(1) + 'px');
  }
  let shyAt = 0;
  function tick(now) {
    raf = 0;
    if (now - shyAt > 60) { shyAt = now; if (BUB.size && shy()) hush(); }
    for (const b of [...BUB.values()]) {
      if (b.end && now >= b.end) { b.drop(); continue; }
      try { step(b, now); } catch (e) { b.stop(); }
    }
    if (BUB.size) raf = requestAnimationFrame(tick);
  }
  root.addEventListener('resize', () => BUB.forEach(b => b.size()));

  root.MonTalk = {
    RULE, init: api => { E = api; }, say, near, warm, hush, shy,
    // 测试用：现在有哪些气泡、放在哪
    _: { place, same, bubbles: () => [...BUB.values()].map(b => ({ key: b.key, where: b.where, id: b.id, line: b.line, bad: !!b.bad, talking: !!b.talking, side: b.side })), last: LAST },
  };
})(typeof window !== 'undefined' ? window : globalThis);
