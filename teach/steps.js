// 回声岛 · 十种题长什么样、怎么答（window.TeachSteps）。合同 tools/teach/TEACH.md §5，画面 tools/teach/DESIGN.md。
// 只给 teach/lesson.js 用：TeachSteps[题型](x, 这一题) → Promise<交给 TeachPlan 的 done() 的那份回答>
//   题型：goal meet ear say swap build reply look pair letters talk end；另有 ask（问一句：名字、国家、男女的写法、有点吵吗）、quiet（现在不方便）
//   x 是 lesson.js 给的这一题的「手」：x.say 念、x.listen 听、x.wait 等、x.setTap 登记测试点按……这一题被收掉时 x.dead 为 true，不再往下走
(function (root, make) {
  'use strict';
  const M = make(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') window.TeachSteps = M;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const LINE = '#3b2a20';
  const mk = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  // 带小喇叭的牌子 / 纸条外层是 div，真正接点按的是 .te-hit 按钮
  const hit = el => { if (!el) return; const b = el.querySelector && el.querySelector('.te-hit'); (b || el).click(); };

  /* ==================== 无表情符号：手绘 SVG 小图（物体、颜色、数字） ==================== */
  const PIC_MAP = {
    '🖊️': 'pen', '🖊': 'pen', pen: 'pen', 'thing.pen': 'pen',
    '👜': 'bag', '🛍️': 'bag', bag: 'bag', 'thing.bag': 'bag',
    '💧': 'water', water: 'water', 'drink.water': 'water',
    '📖': 'book', '📚': 'book', book: 'book', 'thing.book': 'book',
    '🍵': 'tea', tea: 'tea', 'drink.tea': 'tea',
    '☕': 'coffee', coffee: 'coffee', 'drink.coffee': 'coffee',
    '🍎': 'apple', apple: 'apple', 'food.apple': 'apple',
    '🔴': 'red', red: 'red', 'colour.red': 'red',
    '🔵': 'blue', blue: 'blue', 'colour.blue': 'blue',
    '🟡': 'yellow', yellow: 'yellow', 'colour.yellow': 'yellow',
    '🟢': 'green', green: 'green', 'colour.green': 'green',
    '⚫': 'black', black: 'black', 'colour.black': 'black',
    '⚪': 'white', white: 'white', 'colour.white': 'white',
  };
  const SWATCH = {
    red: ['#d9592a', '#fde6d3'],
    blue: ['#1b7a99', '#eaf5ee'],
    yellow: ['#eda822', '#fff0c4'],
    green: ['#47903f', '#eaf4d9'],
    black: ['#2a3540', '#cfd7df'],
    white: ['#fffaec', '#fff'],
  };
  const OBJ_SVG = {
    pen: '<path d="M17.5 4.2l2.3 2.3-9.8 9.8-3.5 1.2 1.2-3.5z" fill="#ffc53d" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round"/><path d="M15.4 6.3l2.3 2.3M6.5 17.5l-1.5 1.5" stroke="' + LINE + '" stroke-width="2" stroke-linecap="round"/>',
    bag: '<path d="M5.5 9.5h13l1.2 10.5H4.3z" fill="#ecca8f" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round"/><path d="M8.8 9.5V7.2a3.2 3.2 0 0 1 6.4 0v2.3" fill="none" stroke="' + LINE + '" stroke-width="2" stroke-linecap="round"/>',
    water: '<path d="M12 3.5C12 3.5 6 10.6 6 14.8a6 6 0 0 0 12 0C18 10.6 12 3.5 12 3.5z" fill="#5cc2dc" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round"/><path d="M9.6 14.8a2.5 2.5 0 0 0 2.4 2.4" fill="none" stroke="#fffaec" stroke-width="2" stroke-linecap="round"/>',
    book: '<path d="M4.5 6.2c2.5-.9 5.5-.4 7.5 1.1 2-1.5 5-2 7.5-1.1v11.6c-2.5-.9-5.5-.4-7.5 1.1-2-1.5-5-2-7.5-1.1z" fill="#fffaec" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round"/><path d="M12 7.3v11.6" stroke="' + LINE + '" stroke-width="2"/>',
    tea: '<path d="M5 10h10.5v4.5a5 5 0 0 1-5 5h-.5a5 5 0 0 1-5-5z" fill="#eaf4d9" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round"/><path d="M15.5 11.2h1.8a2.2 2.2 0 0 1 0 4.4h-1.8" fill="none" stroke="' + LINE + '" stroke-width="2"/><path d="M8.5 7c0-1 .8-1.5.8-2.4M12 7c0-1 .8-1.5.8-2.4" fill="none" stroke="#47903f" stroke-width="1.8" stroke-linecap="round"/>',
    coffee: '<path d="M5 10h10.5v4.5a5 5 0 0 1-5 5h-.5a5 5 0 0 1-5-5z" fill="#c98b4a" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round"/><path d="M15.5 11.2h1.8a2.2 2.2 0 0 1 0 4.4h-1.8" fill="none" stroke="' + LINE + '" stroke-width="2"/>',
    apple: '<circle cx="12" cy="14" r="6.2" fill="#d9592a" stroke="' + LINE + '" stroke-width="2"/><path d="M12 7.8c0-2 1.2-3.4 2.8-3.8" fill="none" stroke="' + LINE + '" stroke-width="2" stroke-linecap="round"/><path d="M12 7.5c-1.8-.8-3.4-.3-4 .9 1.6.9 3.2.5 4-.9z" fill="#47903f" stroke="' + LINE + '" stroke-width="1.5"/>',
  };

  // 把课程里的 pic（或颜色/数字/国家编号）画成纸风筝同款手绘 SVG 节点，绝不出表情符号
  function picEl(raw) {
    if (!raw) return null;
    if (raw.nodeType === 1) return raw;
    const s = String(raw).trim();
    if (!s) return null;
    if (/\.(webp|png|jpg|jpeg|svg)(\?|$)/i.test(s) || s.includes('/')) return s;
    const nm = /^n\.(\d+)$/.exec(s);
    if (nm) {
      const box = mk('span', 'te-pic-svg');
      box.innerHTML = '<svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="#fffaec" stroke="' + LINE + '" stroke-width="2.4"/><text x="18" y="23.5" text-anchor="middle" font-family="Baloo 2,system-ui,sans-serif" font-weight="800" font-size="' + (nm[1].length > 2 ? 13 : 16) + '" fill="#1f2d3a">' + nm[1] + '</text></svg>';
      return box;
    }
    if (/^country\./.test(s)) return 'globe';
    const key = PIC_MAP[s] || PIC_MAP[s.toLowerCase()] || '';
    if (SWATCH[key]) {
      const [c0, c1] = SWATCH[key];
      const box = mk('span', 'te-pic-svg');
      box.innerHTML = '<svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><circle cx="18" cy="18" r="13.5" fill="' + c0 + '" stroke="' + LINE + '" stroke-width="2.4"/><path d="M11 13.5a7.5 7.5 0 0 1 6-3" fill="none" stroke="' + c1 + '" stroke-width="2.6" stroke-linecap="round"/></svg>';
      return box;
    }
    if (OBJ_SVG[key]) {
      const box = mk('span', 'te-pic-svg');
      box.innerHTML = '<svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">' + OBJ_SVG[key] + '</svg>';
      return box;
    }
    return null;
  }

  /* ==================== 共用小零件（进度、卡片、提示、话筒说话循环） ==================== */
  // 线轮的线拴在岛民哪儿：平常是手。横屏时线轮在右边，手要是在脸的另一边，线会横着穿过脸 → 拴到靠线轮这边的肩上
  function lineHold(x, who) {
    const v = x.K.view(), h = x.st.handPoint(who) || { x: Math.round(v.w * .56), y: Math.round(v.h * .42) };
    const m = v.wide && x.st.mouthPoint(who);
    if (m && m.r && h.x < m.x + m.r) return { x: Math.round(m.x + m.r * 1.15), y: Math.round(m.y + m.r) };
    return h;
  }
  // 没说对、亮出示范的时候：线松开掉在沙上打卷（curl 从这一点往左右摊开五十来个像素），不留在岛民的脸上、胸前
  function lineFell(x, reel) {
    const v = x.K.view(), R = (reel.closest('.te') || document.body).getBoundingClientRect(), r = reel.getBoundingClientRect();
    return v.wide ? { x: Math.round(r.left - R.left - 62), y: Math.round(r.top - R.top + r.height * .6) } : { x: Math.max(66, Math.round(v.w * .17)), y: v.dune.y - 6 };
  }
  function attachTrain(x, scr, focusId) {
    const tr = x.trainData(focusId);
    if (!tr || !tr.list.length) return null;
    const el = x.K.train(tr.list, { now: tr.now, label: x.t('of', { n: Math.max(1, tr.now + 1), of: tr.list.length }) });
    scr.mid.appendChild(el);
    return el;
  }

  // 空格里放例句用的那个词（I speak ▢. → I speak Chinese.）；找不到那个词就写整句例句
  function exampleKite(x, id, kd) {
    const e = x.C.get(id) || {}, w = x.exampleWord(id);
    if (!w) return e.ex ? x.kiteData(e.ex, { fillOwn: true, fill: 1 }) : kd;
    const parts = [];
    kd.parts.forEach(p => {
      if (p.empty) parts.push({ t: w.t, r: w.r || '', slot: true });
      else if (/^[.?!,。？！]+$/.test(p.t) && parts.length && parts[parts.length - 1].slot) parts[parts.length - 1].t += p.t;
      else parts.push(p);
    });
    return Object.assign({}, kd, { parts, t: String(e.t).replace(/\{[^}]+\}/, w.t) });
  }

  // 把题里带的国家、人名、数卡片摆在沙丘上面（点一下念一声）
  function cardsRow(x, ids) {
    if (!ids || !ids.length) return null;
    const chips = [];
    ids.forEach(id => {
      const info = x.cardInfo(id);
      if (!info) return;
      // 名字在两种语言里只差重音（Sofia · Sofía）就只写一个
      const bare = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const two = !!info.mean && bare(info.mean) !== bare(info.t);
      const ch = x.K.chip({
        t: info.t, sub: two ? info.mean : '',   // 横屏手机上意思写在词的上面，两张卡片才排得进一行
        icon: 'spk',
        onTap: () => { if (!x.dead) x.say(info.sayObj); },
      });
      const pic = picEl(id);
      if (pic && pic.nodeType === 1) ch.insertBefore(pic, ch.firstChild);
      if (/^n\.\d+$/.test(id)) ch.classList.add('num');   // 圆圈里已经写着这个数：挤的时候不再写一遍意思
      chips.push(ch);
    });
    return chips.length ? x.K.row(chips, { names: true }) : null;
  }

  // 给看一眼 / 换一换 按 e.p 建带浅蓝高亮（mark）和黄补丁（slot）的词块
  function partsFromP(x, id, marks, markSlots) {
    const e = x.entry(id);
    if (!e) return [];
    const p = Array.isArray(e.p) && e.p.length ? e.p : null;
    if (!p) return [{ t: e.t || '' }];
    const full = e.t || '';
    const spans = [];
    (marks || []).forEach(m => {
      if (!m) return;
      let at = full.indexOf(m);
      while (at >= 0) {
        spans.push([at, at + m.length]);
        at = full.indexOf(m, at + m.length);
      }
    });
    const isCjk = x.lang === 'ja' || x.lang === 'zh';
    let pos = 0;
    const segs = Array.isArray(e.seg) ? e.seg : [];
    const out = [];
    // 对日语：记住每个 seg 在全文里的结束位置，方便在词组边界折行
    const segEnds = new Set();
    if (x.lang === 'ja' && segs.length > 1) {
      let sp = 0;
      for (let i = 0; i < segs.length - 1; i++) {
        const idx = full.indexOf(segs[i], sp);
        if (idx >= 0) { sp = idx + segs[i].length; segEnds.add(sp); }
      }
    }
    p.forEach((q, qi) => {
      const txt = String(q[0] || ''), pid = String(q[1] || ''), rd = q[2] != null ? String(q[2]) : '';
      let start = full.indexOf(txt, pos);
      if (start < 0) start = pos;
      const end = start + txt.length;
      pos = end + (isCjk ? 0 : 1);
      const isSlot = !!(markSlots && x.C.word(pid));
      const isHi = !isSlot && spans.some(([a, b]) => start < b && end > a);
      const part = { t: txt, r: rd };
      if (isSlot) part.slot = true;
      if (isHi) part.hi = true;
      if (x.lang === 'ja' && markSlots && !marks && segEnds.has(end) && qi < p.length - 1) part.br = true;
      out.push(part);
    });
    return out;
  }

  // 生成「没听清两次变成点选」的 3 个选项（1 个对的，2 个教过的别的）
  function fallbackTapOptions(x, mainId, showId, rightText) {
    const C = x.C, K = x.know, out = [{ id: showId || mainId, t: rightText, right: true }];
    const pool = C.order.filter(id => id !== mainId && K.rec(id) && !C.set(id).length);
    for (let i = 0; i < pool.length && out.length < 3; i++) {
      const e = x.entry(pool[i]);
      if (!e || !e.t || /\{/.test(e.t) || out.some(o => o.t === e.t)) continue;
      out.push({ id: pool[i], t: e.t, right: false });
    }
    // 实在不够（比如第 1 节第 1 个回声）就用当前这一节其余的
    const l = x.job && x.job.lesson ? C.lesson(x.job.lesson) : null;
    if (l) {
      for (const id of l.items) {
        if (out.length >= 3) break;
        const e = x.entry(id);
        if (!e || !e.t || /\{/.test(e.t) || out.some(o => o.t === e.t)) continue;
        out.push({ id, t: e.t, right: false });
      }
    }
    // 洗牌
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(x.rng() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  // 小喇叭挂在嘴边、脸的外面，不盖住脸
  function mouthSpot(x, who) {
    const vw = x.K.view(), m = x.st.mouthPoint(who), f = m && x.st.faceBox(who);
    if (!m || !f) return { x: Math.round(vw.w * 0.72), y: Math.round(vw.h * 0.24) };
    const right = (vw.wide ? vw.sky.x + vw.sky.w : vw.w) - 76, p = { x: Math.min(right, Math.round(f.x + f.w + 30)), y: m.y };
    // 天上亮着字、人又站不下（小屏）：别压在字上，挪到那张纸条下面
    if (!x.st.moving) x.K.skyRects().forEach(r => { if (!r.tail && r.x < p.x + 28 && r.x + r.w > p.x - 28 && r.y < p.y + 28 && r.y + r.h > p.y - 28) p.y = Math.round(r.y + r.h + 32); });
    return p;
  }

  // 停在沙丘里的提示横幅（中文声调提示、听到的内容、没听清提示）
  // 说了别的（other）：「这儿用西班牙语说：你好！」——写明用哪门语言说，不然刚开始的人会照着意思用自己的语言说一遍
  // 西语、葡语句子中间的语言名小写（inglés、japonés）
  function hereText(x) {
    const I = root.EchoI18n, code = (x.C && x.C.lang) || 'en';
    let ln = I && I.t ? I.t('te.lang.' + code) : code;   // 语言名在 te.lang.*（不是上课这套的 te.l.*）
    if (!ln || ln === 'te.lang.' + code) ln = code;
    const ui = I && I.lang ? I.lang() : 'en';
    if (ui === 'es' || ui === 'pt') ln = ln.toLowerCase();
    return x.t('here', { lang: ln });
  }
  function makeBanner(x, text) {
    const el = x.K.note(text || '');
    el.hidden = !text;
    return el;
  }

  // 渲染自评按钮行（听听自己：先放示范再放自己 → [差不多] [再来]）。结果带 free：没打分，计划里记成「跟着念过」
  function runSelfFlow(x, o) {
    const { dune, reel, hand, modelObj, kite, dyeFrom, sayEl, step } = o;
    return new Promise(resolve => {
      if (x.dead) return resolve({ ok: true, band: 'clear', help: 0, free: true });
      let done = false, recording = false;
      const box = mk('div', 'te-row even');
      box.hidden = true;
      const closeBtn = x.K.go({
        t: x.t('close'),
        onTap: () => { if (done || x.dead) return; done = true; box.remove(); resolve({ ok: true, band: 'clear', help: o.help || 0, free: true }); },
      });
      const redoBtn = x.K.chip({
        t: x.t('redo'), icon: 'again',
        onTap: () => { if (done || x.dead) return; box.hidden = true; startSelfTap(); },
      });
      const wrap = mk('div', 'te-row');
      wrap.style.width = '100%';
      wrap.style.flexDirection = 'column';
      wrap.style.gap = '10px';
      wrap.hidden = true;
      const cmpNote = x.K.note(x.t('cmp'));
      const actRow = x.K.row([redoBtn], { even: false });
      wrap.append(cmpNote, closeBtn, actRow);
      dune.appendChild(wrap);
      x.syncDune();

      const startSelfTap = () => {
        if (done || x.dead) return;
        x.view('self-ready');
        x.waiting('self');
        reel.state('ready', x.t('self'));
        hand.say(x.t('self'));
        x.setTap({
          mic: () => doRecord(),
          'right!': () => { if (!done) { done = true; wrap.remove(); resolve({ ok: true, band: 'clear', help: o.help || 0, free: true }); } },
          go: () => { if (!done) { done = true; wrap.remove(); resolve({ ok: true, band: 'clear', help: o.help || 0, free: true }); } },
          left: () => x.quiet(),
          right: () => x.say(modelObj, { slow: true }),
        });
      };

      const doRecord = async () => {
        if (done || recording || x.dead) return;
        recording = true;
        x.view('self-rec');
        reel.state('listen', x.t('mic.stop'));
        hand.say(x.t('mic.rec'));
        const rec = await x.listen({ self: true, reel, sayEl, kite, dyeFrom, expected: modelObj.t, step });
        recording = false;
        if (done || x.dead) return;
        reel.state('ready', x.t('self'));
        if (rec.fail === 'mic') { x.onMicRefused(); return; }
        x.markVoice(rec);
        if (kite) { kite.ink('all'); kite.dye(1, x.fast ? 0 : 420); }
        hand.say(x.t('cmp'));
        // 先放示范，再放自己录的声音
        await x.say(modelObj);
        if (done || x.dead) return;
        if (rec.selfAudio && rec.selfAudio.play) {
          await rec.selfAudio.play();
          if (done || x.dead) return;
        }
        wrap.hidden = false;
        x.syncDune();
        x.view('self-judge');
        x.waiting('go');
        x.setTap({
          go: () => closeBtn.click(),
          'right!': () => closeBtn.click(),
          'wrong!': () => redoBtn.click(),
          left: () => x.quiet(),
          right: () => x.say(modelObj, { slow: true }),
        });
      };

      reel._onTap = () => {
        if (recording) { x.stopListen(); return; }
        doRecord();
      };
      startSelfTap();
    });
  }

  // 共用的「说一句并判分」流程（say / swap / reply / build 第二步）
  function spokenLoop(x, o) {
    const {
      dune, kite, reel, hand, rightSide, thread, modelObj, accepts, matchOpts,
      cueText, loose, step, mainId, showId, draw, showTone,
    } = o;
    let curHelp = o.help == null ? 0 : o.help;
    const initHelp = curHelp;
    let missTries = 0, unheardTries = 0, busy = false, settled = false, won = false, tapBox = null, skipGo = null, engOut = false;
    const banner = makeBanner(x, showTone ? x.t('tone') : '');
    if (showTone) dune.insertBefore(banner, hand);
    else dune.insertBefore(banner, hand);

    return new Promise(resolve => {
      const finish = res => {
        if (settled) return;
        settled = true;
        x.waiting('');
        if (tapBox) tapBox.remove();
        if (skipGo) skipGo.remove();
        resolve(res);
      };

      const setBanner = txt => {
        banner.text(txt || '');
        banner.hidden = !txt || txt === hand.said();   // 话筒下面已经写着同一句了：不在上面再写一遍
        x.syncDune();
      };

      const updateRightSide = () => {
        if (!rightSide) return;
        if (curHelp > 0 && (missTries > 0 || o.preferHint)) {
          rightSide.set({
            icon: 'eye', t: x.t('hint'),
            onTap: async () => {
              if (busy || settled || x.dead) return;
              curHelp = Math.max(0, curHelp - 1);
              if (kite) kite.hint(curHelp);
              if (curHelp === 0) {
                setBanner(x.t('show'));
                await x.say(modelObj);
              } else {
                setBanner(x.t('try'));
              }
              updateRightSide();
            },
          });
        } else {
          rightSide.set({
            icon: missTries > 0 ? 'slow' : 'spk',
            t: missTries > 0 ? x.t('slow') : x.t('listen'),
            onTap: () => { if (!busy && !settled && !x.dead) x.say(modelObj, { slow: missTries > 0 }); },
          });
        }
      };

      // 两次没听清 / 两次没对上：加点选兜底（绝不锁话筒！）
      const showTapFallback = () => {
        if (tapBox || settled || x.dead) return;
        const opts = fallbackTapOptions(x, mainId, showId, modelObj.t);
        tapBox = mk('div', 'te-choices');
        tapBox.style.gap = '10px';
        const strips = [];
        opts.forEach((op, idx) => {
          const st = x.K.strip({
            t: op.t, wide: true, small: true, dye: x.lookOf(op.id).dye,
            onTap: async () => {
              if (settled || won || x.dead) return;
              if (op.right) {
                won = true; if (busy) x.stopListen('cancel');   // 选完不让上一题的录音跟过去
                if (kite) { kite.hint(0); kite.ink('all'); await x.fx(() => x.K.fx.heard({ kite, reel, full: 1 })); }
                finish({ ok: true, band: 'no', help: 0, tapped: true, eng: engOut });
              } else {
                st.style.opacity = '0.45';
                st.disabled = true;
                await x.say({ t: op.t });
              }
            },
          });
          strips.push(st);
          tapBox.appendChild(st);
        });
        dune.insertBefore(tapBox, hand);
        x.syncDune();
        const rightIdx = opts.findIndex(o0 => o0.right);
        const wrongIdx = opts.findIndex(o0 => !o0.right);
        x.setTap({
          mic: () => triggerMic(),
          left: () => x.quiet(),
          right: () => rightSide && rightSide.click(),
          'right!': () => strips[rightIdx >= 0 ? rightIdx : 0].click(),
          'wrong!': () => strips[wrongIdx >= 0 ? wrongIdx : 0].click(),
          opt: i => strips[i] && strips[i].click(),
          go: () => strips[rightIdx >= 0 ? rightIdx : 0].click(),
        });
      };

      // 手机的识别引擎自己出错（talk.js 自动再试过一次了）：不是他没说好——不数次数、不说「没听清」，当场换成听的：放一遍，点出听到的那句
      const engTap = async () => {
        engOut = true;
        hand.say(x.t('eng.pick'));
        setBanner(x.t('eng'));
        showTapFallback();
        x.view('retry');
        x.waiting('mic');
        if ((x.mode.deaf || await x.say(modelObj) === false) && !settled && !x.dead) {
          hand.say(x.t('pick'));
          setBanner(modelObj.t);
        }
      };

      // 说对了（出了声也算）：停一拍再走；这一拍里话筒点不动
      const good = async (kind, text) => {
        won = true;
        x.waiting('');
        if (tapBox) { tapBox.remove(); tapBox = null; }
        setBanner('');
        x.st.monster(x.monId(), 'hop');
        await x.beat(kind, {
          reel, hand, text, fx: kite ? () => x.K.fx.heard({ kite, reel, full: 1 }) : null,
          voice: kind === 'near' && !x.mode.deaf ? () => x.say(modelObj) : null,   // 差一点：把对的再放一遍
        });
      };

      let rest = null, halfQuiet = 0;   // rest：前面说对了，还差的那一截
      const triggerMic = async again => {
        if (settled || won || x.dead) return;
        if (busy) { x.stopListen(); return; }
        // 每道说的题以前再看一次耳朵状态（模型下好了就立刻切回打分；§2）
        const ears = x.ears();
        if (ears.kind === 'none') { x.onMicRefused(); return; }
        if (ears.kind === 'self' && !loose && x.engDown()) { await engTap(); return; }   // 刚才引擎出过错、还在歇着：这一题也直接换成听的
        if (ears.kind === 'self' && !x.needFirstVoice()) {
          const r = await runSelfFlow(x, { dune, reel, hand, modelObj, kite, dyeFrom: o.dyeFrom, sayEl: hand, help: curHelp, step });
          finish(r);
          return;
        }
        const firstLoud = x.needFirstVoice();
        const loudOnly = firstLoud || ears.kind === 'level';
        busy = true;
        x.view('listen');
        x.waiting('mic');
        if (thread) thread.mode('voice');
        reel.state('listen', x.t('mic.stop'));
        hand.say(x.t(again === true ? 'half' : 'mic.on'));
        const t0 = Date.now();
        const live = !loudOnly && !loose && accepts.length ? x.match.live(rest ? accepts.concat(rest) : accepts, matchOpts) : null;
        const rec = await x.listen({
          loudOnly,
          live,
          full: live ? x.match.live(rest || accepts, matchOpts) : null,
          reel,
          kite,
          parts: o.parts,
          dyeFrom: o.dyeFrom || 0.34,
          expected: rest ? rest[0].t : modelObj.t,
          step,
          onInterim: txt => { if (o.onInterim) o.onInterim(txt); },
        });
        busy = false;
        if (settled || won || x.dead) return;
        const waitSec = rec.wait != null ? rec.wait : Math.max(0, (Date.now() - t0) / 1000);
        reel.state('ready', x.t('mic.tap'));
        if (thread) thread.mode('plain');

        // 被切后台 / 来电 / 自己点停打断：不算错，回到等说话
        if (rec.stopped || rec.fail === 'stop') {
          hand.say(x.t('mic.retry'));
          x.view('ready');
          x.waiting('mic');
          return;
        }
        // 话筒权限被拒
        if (rec.fail === 'mic') { x.onMicRefused(); return; }
        if (rec.fail === 'mute' || (rec.fail === 'engine' && !(loose && rec.loud))) { await engTap(); return; }
        // 没有本机识别且不允许走云端 → 转成听听自己
        if (rec.fail === 'nokey' && rec.why === 'noCloud') {
          const r = await runSelfFlow(x, { dune, reel, hand, modelObj, kite, dyeFrom: o.dyeFrom, sayEl: hand, help: curHelp, step });
          finish(r);
          return;
        }
        // 模型还在下 → 只听有没有声音
        if (loudOnly || (rec.fail === 'nokey' && rec.why === 'preparing')) {
          if (rec.loud || (rec.alts && rec.alts.length)) {
            x.markVoice(rec);
            if (firstLoud) x.doneFirstVoice();
            await good('say', x.t('loud'));
            // free：只听了有没有声音，不是打出来的分——记成「跟着念过」，不算「说对过」（打分要诚实）
            finish({ ok: true, band: 'clear', help: curHelp, wait: waitSec, free: true });
          } else {
            hand.say(x.t('soft'));
            if (++unheardTries >= 2) showTapFallback();
            x.view('ready');
            x.waiting('mic');
          }
          return;
        }

        // 太短的词（loose: true）：只跟读、不单独打分
        if (loose) {
          if (rec.loud || (rec.alts && rec.alts.length)) {
            x.markVoice(rec);
            await good('say', x.t('loud'));
            finish({ ok: true, band: 'clear', help: 0, wait: waitSec });
          } else {
            unheardTries++;
            hand.say(x.t('soft'));
            if (unheardTries >= 2) showTapFallback();
          }
          return;
        }

        // 正式交给 TeachMatch 判四档
        const alts = rec.alts || [];
        let r = alts.length ? x.match.judge(alts, accepts, matchOpts) : { band: 'no', heard: '', ids: [], slots: {} };
        x.markVoice(rec);
        if (r.band !== 'clear') {
          // 前半句刚才已经说对了，这次说的正好是后半句：两截都是他自己说的，算说对
          if (rest && alts.length) { const b = x.match.judge(alts, rest, matchOpts); if (b.band === 'clear' || b.band === 'near') r = Object.assign({}, b, { ids: [mainId], slots: {} }); }
          // 说到一半停住了（「Do you have a pen?……How much?」、六七八……九十）：说过的都对，就不算错、不亮答案，话筒接着开（2026-12-26 老板）
          // 少最后一截也可能判成「差一点」；先认完整的前半句，确实说完才往下走。
          if (r.band !== 'clear') {
            const more = alts.length ? tailOf(x, alts, rest ? rest[0].t : modelObj.t, matchOpts) : rest && rec.fail === 'unheard' && !halfQuiet++ ? rest[0].t : '';
            if (more) {
              rest = [{ t: more }];   // 每次说对都至少少一截，没声音只自动再听一次
              setBanner(''); hand.say(x.t('half')); x.st.monster(x.monId(), 'wait');
              x.view('half'); x.waiting('mic');
              // 立即接上，不能留一个定时任务把孩子刚手动打开的话筒又关掉。
              if (!document.hidden) triggerMic(true);
              return;
            }
          }
          rest = null; halfQuiet = 0;
        }

        if (r.band === 'clear' || r.band === 'near') {
          if (curHelp === 2 && r.band === 'clear') x.markRecall();
          await good(r.band === 'near' ? 'near' : 'say', x.t(r.band === 'near' ? 'near' : 'good'));
          const got = draw ? [draw] : Object.keys(r.slots || {}).filter(k => k !== 'NAME' && r.slots[k] && r.slots[k] !== '?').map(k => r.slots[k]);
          finish({ ok: true, band: r.band, help: curHelp, ids: r.ids, got, wait: waitSec });
          return;
        }

        // 没听清（空或网络问题）
        if (!alts.length || rec.fail === 'unheard' || rec.fail === 'net') {
          unheardTries++;
          if (unheardTries === 1) {
            hand.say(rec.loud ? x.t('sorry') : x.t('soft'));
            setBanner(rec.loud ? x.t('sorry') : x.t('soft'));
            updateRightSide();
            await x.say(modelObj, { slow: true });
          } else {
            hand.say(x.t('mic.read'));
            setBanner(x.t('sorry'));
            showTapFallback();
          }
          x.view('retry');
          x.waiting('mic');
          return;
        }

        // 听到了，但不对（other 或 no）
        missTries++;
        if (r.band === 'other') {
          if (r.rude) setBanner(x.t('rude'));
          else setBanner(x.t('heard') + ' “' + r.heard + '” · ' + hereText(x) + ' ' + cueText);
        }
        if (missTries === 1) {
          if (curHelp === 2) {
            curHelp = 1;
            if (kite) kite.hint(1);
            hand.say(x.t('try'));
            if (r.band !== 'other') setBanner(x.t('try'));
          } else if (curHelp === 1) {
            curHelp = 0;
            if (kite) kite.hint(0);
            hand.say(x.t('show'));
            if (r.band !== 'other') setBanner(x.t('show'));
            await x.say(modelObj);
          } else {
            hand.say(x.t(r.band === 'other' ? 'mic.tap' : 'sorry'));   // 听清了、只是说的别的话：上面那条已经写了「我听到」，这里不写「没听清」
            if (r.band !== 'other') setBanner(x.t('sorry'));
            await x.say(modelObj, { slow: true });
          }
          updateRightSide();
          x.view('retry');
          x.waiting('mic');
          return;
        }

        if (missTries === 2) {
          curHelp = 0;
          if (kite) kite.hint(0);
          hand.say(x.t('show'));
          setBanner(x.t('show'));
          updateRightSide();
          await x.say(modelObj);
          if (settled || x.dead) return;
          // 第二次没对上：同时给点选出路，不锁话筒
          showTapFallback();
          x.view('retry2');
          x.waiting('mic');
          return;
        }

        // 第三次依然没对上：温和翻篇，隔两题再来（绝不卡死）
        setBanner(x.t('rest'));
        hand.say(x.t('rest'));
        await x.wait(1200);
        finish({ ok: false, band: r.band || 'no', help: curHelp, heard: initHelp > 0 ? undefined : false, wait: waitSec });
      };

      reel._onTap = () => triggerMic();
      updateRightSide();
      if (x.needFirstVoice()) setBanner(x.t('mic.allow'));
      x.view('ready');
      x.waiting('mic');
      x.setTap({
        mic: () => triggerMic(),
        'right!': () => triggerMic(),
        'wrong!': () => triggerMic(),
        left: () => x.quiet(),
        right: () => rightSide && rightSide.click(),
      });
    });
  }

  // 一句话分几截（逗号、句号、问号隔开的）：听到的正好是前面几截 → 还没说的那几截；不是就是 ''
  function tailOf(x, alts, text, opt) {
    const cs = String(text || '').split(/(?<=[,.?!、，。？！…;；:：])\s*/).filter(s => /[\p{L}\p{N}]/u.test(s)), glue = /[\u3040-\u30ff\u3400-\u9fff]/.test(text) ? '' : ' ';
    for (let k = cs.length - 1; k > 0; k--) if (x.match.judge(alts, [{ t: cs.slice(0, k).join(glue) }], opt).band === 'clear') return cs.slice(k).join(glue);
    return '';
  }

  /* ==================== 0. 问一句（名字、国家、写法、有点吵吗） ==================== */
  async function ask(x, step) {
    const kind = step.ask;
    const scr = x.screen({ sand: true });
    x.view('ask-' + kind);

    if (kind === 'noisy') {
      const who = x.lessonWho();
      x.st.place(x.placeOf(who));
      x.st.person(who, 'ask', { side: 'right' });
      x.st.monster(x.monId(), 'wait', { side: 'left' });
      scr.sky.appendChild(x.K.tag({ t: x.t('noisy'), big: true }));
      return new Promise(resolve => {
        let done = false;
        const pick = yes => { if (done || x.dead) return; done = true; resolve(yes); };
        const yesBtn = x.K.go({ t: x.t('yes'), onTap: () => pick(true) });
        const keepBtn = x.K.plain({ t: x.t('keep'), onTap: () => pick(false) });
        scr.dune.append(yesBtn, keepBtn);
        x.syncDune();
        x.waiting('pick');
        x.setTap({ go: () => pick(true), 'right!': () => pick(true), 'wrong!': () => pick(false), 'opt:0': () => pick(true), 'opt:1': () => pick(false) });
      });
    }

    if (kind === 'NAME') {
      const who = x.lessonWho();
      x.st.place(x.placeOf(who));
      x.st.person(who, 'wave', { side: 'right' });
      x.st.monster(x.monId(), 'wait', { side: 'left' });
      scr.dune.appendChild(x.K.title(x.t('name')));
      const inp = mk('input', 'te-name-in');
      inp.type = 'text';
      inp.maxLength = 32;
      inp.autocomplete = 'off';   // 不让手机把通讯录里的真名填进来：这里要的是昵称
      inp.placeholder = x.t('name.ph');
      inp.value = x.own.name || '';
      inp.setAttribute('aria-label', x.t('name'));
      // 样式贴合牛皮纸/米白纸风格，不改 teach.css
      inp.style.cssText = 'width:100%;min-height:56px;padding:10px 18px;border:2.4px solid #3b2a20;border-radius:14px;background:#fffaec;color:#1f2d3a;font-family:var(--te-fb);font-size:22px;font-weight:800;text-align:center;box-shadow:0 3px 0 rgba(59,42,32,.25);outline:none;';
      scr.dune.appendChild(inp);
      return new Promise(resolve => {
        let done = false;
        const submit = val => {
          if (done || x.dead) return;
          const v = String(val != null ? val : inp.value).trim();
          if (!v) { inp.focus(); return; }
          done = true;
          x.own.name = v;
          if (x.E && x.E.S && x.E.S.player) x.E.S.player.name = v;
          x.save();
          resolve(v);
        };
        const btn = x.K.go({ t: x.t('name.ok'), onTap: () => submit() });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
        scr.dune.appendChild(btn);
        x.syncDune();
        x.waiting('name');
        x.setTap({ go: () => submit(inp.value.trim() || 'Ana'), 'right!': () => submit(inp.value.trim() || 'Ana') });
      });
    }

    if (kind === 'COUNTRY') {
      const who = x.lessonWho();
      x.st.place(x.placeOf(who));
      x.st.person(who, 'ask', { side: 'right' });
      x.st.monster(x.monId(), 'wait', { side: 'left' });
      scr.dune.appendChild(x.K.title(x.t('country')));
      const all = x.C.own('country') || {};
      const ids = Object.keys(all).filter(id => !(all[id] && all[id].no === 'learner'));
      const guess = x.guessCountry(ids);
      const ordered = [];
      if (guess && ids.includes(guess)) ordered.push(guess);
      const fav = ['country.china', 'country.usa', 'country.brazil', 'country.japan', 'country.mexico', 'country.indonesia', 'country.uk', 'country.spain', 'country.korea', 'country.france', 'country.germany', 'country.india', 'country.canada', 'country.australia'];
      fav.forEach(id => { if (ids.includes(id) && !ordered.includes(id)) ordered.push(id); });
      ids.forEach(id => { if (!ordered.includes(id)) ordered.push(id); });

      const listWrap = mk('div', 'te-list');   // 三十来个国家：这一块自己能往下滚
      listWrap.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:10px;width:100%;max-height:240px;overflow-y:auto;padding:4px 2px;';
      return new Promise(resolve => {
        let done = false;
        const pick = id => {
          if (done || x.dead) return;
          done = true;
          x.own.COUNTRY = id;
          x.save();
          resolve(id);
        };
        const btns = ordered.map((id, i) => {
          const nm = x.mean.of(id) || (all[id] && all[id].t) || id;
          const b = x.K.chip({ t: nm, icon: i === 0 && id === guess ? 'ok' : undefined, onTap: () => pick(id) });
          listWrap.appendChild(b);
          return b;
        });
        const otherBtn = x.K.plain({ t: x.t('other'), onTap: () => pick('?') });
        scr.dune.append(listWrap, otherBtn);
        x.syncDune();
        x.waiting('country');
        x.setTap({
          go: () => pick(ordered[0] || '?'),
          'right!': () => pick(ordered[0] || '?'),
          opt: i => btns[i] && btns[i].click(),
        });
      });
    }

    if (kind === 'form') {
      const it = step.itemId ? x.C.get(step.itemId) : null;
      const who = x.lessonWho();
      x.st.place(x.placeOf(who));
      x.st.person(who, 'ask', { side: 'right' });
      x.st.monster(x.monId(), 'wait', { side: 'left' });
      scr.dune.appendChild(x.K.title(x.t('form')));
      const selfForm = (it && it.self) || 'm';
      const altForm = selfForm === 'm' ? 'f' : 'm';
      const a = it || { t: '' }, b = (it && it.alt && it.alt[altForm]) || { t: '' };
      return new Promise(resolve => {
        let done = false;
        const pick = f => {
          if (done || x.dead) return;
          done = true;
          x.own.form = f;
          x.save();
          resolve(f);
        };
        const sA = x.K.strip({ t: a.t, seg: a.seg, r: a.r, wide: true, say: () => x.say({ t: a.t }), onTap: () => pick(selfForm) });
        const sB = x.K.strip({ t: b.t, seg: b.seg, r: b.r, wide: true, say: () => x.say({ t: b.t }), onTap: () => pick(altForm) });
        const eitherBtn = x.K.plain({ t: x.t('either'), onTap: () => pick('') });
        scr.dune.append(sA, sB, eitherBtn);
        x.syncDune();
        x.waiting('form');
        x.setTap({
          go: () => pick(selfForm),
          'right!': () => pick(selfForm),
          opt: i => (i === 1 ? pick(altForm) : pick(selfForm)),
        });
      });
    }

    return null;
  }

  // 检查 step.needs，缺什么先问什么（名字、国家、写法）
  async function fulfillNeeds(x, step) {
    const needs = step && step.needs;
    if (!needs || !needs.length) return;
    for (const k of needs) {
      if (x.dead) return;
      if (k === 'NAME' && !x.own.name) await ask(x, { ask: 'NAME' });
      else if (k === 'COUNTRY' && !x.own.COUNTRY) await ask(x, { ask: 'COUNTRY' });
      else if (k === 'form' && x.own.form === undefined) await ask(x, { ask: 'form', itemId: step.main || step.show });
    }
  }

  /* ==================== 1. 目标（goal） ==================== */
  // 单句释义有时指另一个人，或是在讲用法。只在这轮预览里换成当时的问答。
  const PREVIEW = {
    'en.1.5.use.b': 'total', 'es.1.5.use.c': 'total', 'en.6.1.talk.cs1': 'morning', 'en.6.1.use.c': 'evening',
    'ja.2.2.talk.c': 'name', 'ja.2.2.use.a': 'name', 'ja.2.3.talk.d': 'unknown', 'ja.3.2.talk.c': 'unknown',
    'ja.4.1.talk.a2': 'job', 'ja.8.again.d': 'ok', 'ja.10.3.use.d': 'yes',
    'zh.2.2.talk.a': 'age', 'zh.2.2.talk.c': 'name', 'zh.2.2.use.a': 'name', 'zh.2.2.use.b': 'age',
  };
  async function goal(x, step) {
    const preview = id => PREVIEW[id] && root.EchoI18n.t('te.preview.' + PREVIEW[id], null, x.mean.lang);
    const scr = x.screen({ sand: true });
    const t = x.C.get(step.talk);
    const who = (t && t.who) || x.lessonWho();
    x.st.place(x.placeOf(who));
    x.st.person(who, 'talk', { side: 'right' });
    x.st.monster(x.monId(), 'look', { side: 'left' });

    const lesId = x.job && x.job.lesson;
    const headTitle = (lesId && x.mean.title(lesId)) || x.t('goal');
    const headTag = x.K.tag({
      t: headTitle,
      small: headTitle !== x.t('goal') ? x.t('goal') : undefined,
      big: true,
    });
    scr.sky.appendChild(headTag);
    x.K.thread({ fx: .5, fy: 0 }, headTag, { w: 3 });

    // 把这一段对话按顺序排出来给学的人先听一遍
    const items = [];
    const playList = [];
    if (t && t.nodes) {
      const only = step.short && t.short ? t.short : step.nodes || Object.keys(t.nodes);
      const ways = x.C.paths(step.talk, only);
      const path = ways.length ? ways[0] : only;
      const meFace = x.faceOf(x.playerLook());
      path.forEach(nk => {
        const n = t.nodes[nk];
        if (!n) return;
        const s0 = (n.say || [])[0];
        if (s0 && s0.t) {
          const full = step.talk + '.' + s0.id;
          const disp = x.fillText(s0.t), sp = s0.who || who;   // 一段对话里不止一个人说话：这一句是谁的
          items.push({
            t: disp, seg: s0.seg, r: s0.r,
            sub: preview(full) || x.mean.show(full, x.own) || s0.g || '',
            face: x.faceOf(sp), name: x.whoName(sp), me: false,
          });
          playList.push({ id: full, t: disp, v: x.fillText(s0.v || s0.t), who: sp });
        }
        if (n.you) {
          const ye = x.entry(n.you);
          if (ye) {
            const disp = x.fillText(ye.t, n.you);
            items.push({
              t: disp, seg: /\{/.test(ye.t) ? undefined : ye.seg, r: /\{/.test(ye.t) ? undefined : ye.r,
              sub: preview(step.talk + '.' + nk) || x.mean.show(n.you, x.own) || ye.g || '',
              face: meFace, me: true,
            });
            playList.push({ id: n.you, t: disp, v: disp });
          }
        }
      });
    }

    const linesEl = x.K.lines(items.slice(0, 6));
    const lv = x.K.view();
    linesEl.style.maxHeight = (lv.wide ? Math.max(150, Math.min(320, lv.h - (lv.h <= 500 ? 118 : 190))) : 320) + 'px';   // 横屏矮：「直接开始」不能要往下滑才看得到
    let skipped = false, resolveGoal = null;
    const doneP = new Promise(r => { resolveGoal = r; });
    const goBtn = x.K.go({
      t: x.t('start'),
      onTap: () => { skipped = true; x.hush(); resolveGoal({ ok: true }); },
    });
    scr.dune.append(linesEl, goBtn);
    x.syncDune();
    x.view('play');
    x.waiting('go');
    x.setTap({
      go: () => goBtn.click(),
      'right!': () => goBtn.click(),
    });

    // 自动播一遍，不用点「开始」；点 [直接开始] 立刻跳走
    (async () => {
      if (x.fast) {
        await x.wait(0);
        if (!skipped && !x.dead) resolveGoal({ ok: true });
        return;
      }
      let on = who;
      for (let i = 0; i < playList.length; i++) {
        if (skipped || x.dead) return;
        linesEl.now(i);
        const sp = playList[i].who || on;
        if (sp !== on) { x.st.person(on, null); on = sp; }
        x.st.person(on, items[i].me ? 'listen' : 'talk', { side: 'right' });
        if (!x.mode.deaf) await x.say(playList[i]);
        else await x.wait(900);
        if (skipped || x.dead) return;
        await x.wait(220);
      }
      if (!skipped && !x.dead) {
        await x.wait(320);
        if (!skipped && !x.dead) resolveGoal({ ok: true });
      }
    })();

    return doneP;
  }

  /* ==================== 2. 见（meet） ==================== */
  async function meet(x, step) {
    await fulfillNeeds(x, step);
    if (x.dead) return { ok: true };

    const scr = x.screen({ sand: true });
    const id = step.main || step.show;
    const who = x.lessonWho();
    x.st.place(x.placeOf(who));
    x.st.person(who, 'idle', { side: 'right' });
    x.st.monster(x.monId(), 'look', { side: 'left' });
    const tr = attachTrain(x, scr, id);
    const trIdx = x.trainIndex(id);

    const item = x.entry(id) || {};
    const showId = (step.ex && /\{/.test(item.t || '') && !x.canFillOwn(item.t, id)) ? step.ex : id;
    const kd = x.kiteData(showId, { fillOwn: true, fill: 0, tilt: -1.5 });
    const kite = x.K.kite(kd);
    const meanTxt = x.mean.show(showId, x.own) || x.mean.show(id, x.own) || item.g || '';
    const mTag = x.K.tag({ t: meanTxt, pic: picEl(item.pic) });
    scr.sky.append(kite, mTag);

    const playObj = { id: showId, t: kd.t, v: kd.t };
    const vs = x.voices(showId);
    const vChips = vs.slice(0, 2).map((v, i) => x.K.chip({
      t: v.name || x.t(i === 0 ? 'voice.a' : 'voice.b'),
      face: v.face || x.faceOf(v.who),
      icon: 'spk',
      onTap: () => { if (!x.dead) x.say(playObj, { voice: v.voice, who: v.who, kite, dyeFrom: 0.34, dyeTo: 0.34 }); },
    }));
    const vRow = x.K.row(vChips);
    scr.dune.appendChild(vRow);

    // 不能说（mute）模式：听两遍，点「接着来」
    if (step.by === 'tap' || x.mode.mute) {
      let done = false;
      return new Promise(resolve => {
        const goBtn = x.K.go({
          t: x.t('go'),
          onTap: () => { if (done || x.dead) return; done = true; resolve({ ok: true, tapped: true }); },
        });
        scr.dune.appendChild(goBtn);
        x.syncDune();
        const th = x.K.thread(mTag, kite, { w: 3 });
        x.fx(() => x.K.fx.back({ kite, tag: mTag, train: tr, i: trIdx, thread: th }));
        x.view('mute');
        x.waiting('go');
        x.setTap({ go: () => goBtn.click(), 'right!': () => goBtn.click(), left: () => x.quiet() });
        if (!x.mode.deaf && !x.fast) {
          (async () => {
            await x.say(playObj, { voice: vs[0] && vs[0].voice, kite, dyeFrom: 0, dyeTo: 0.34 });
            if (done || x.dead) return;
            await x.wait(260);
            if (vs[1]) await x.say(playObj, { voice: vs[1].voice, kite, dyeFrom: 0.34, dyeTo: 0.67 });
          })();
        } else {
          kite.dye(0.67, 0);
        }
      });
    }

    // 有声音 / 自听模式：话筒线轮
    const reel = x.K.reel({ label: x.t('mic.say'), onTap: () => reel._onTap && reel._onTap() });
    const leftSide = x.K.side({ icon: 'hush', t: x.t('quiet'), onTap: () => x.quiet() });
    const rightSide = x.K.side({ icon: 'slow', t: x.t('slow'), onTap: () => x.say(playObj, { slow: true }) });
    const hand = x.K.hand({ left: leftSide, reel, right: rightSide, say: x.t('mic.say') });
    scr.dune.appendChild(hand);
    x.syncDune();

    const th = x.K.thread(reel, kite, { mode: 'plain', bow: 5 });
    // 回声回来了的入场动画 + 自动念一遍示范（听不见模式不放声）
    const enterP = x.fx(() => x.K.fx.back({ kite, tag: mTag, thread: th }));
    if (!x.mode.deaf && !x.fast) {
      x.say(playObj, { voice: vs[0] && vs[0].voice, kite, dyeFrom: 0, dyeTo: 0.34 });
    } else {
      kite.dye(0.34, 0);
    }
    await enterP;
    if (x.dead) return { ok: true };

    if (step.by === 'self' || x.ears().kind === 'self') {
      const r = await runSelfFlow(x, { dune: scr.dune, reel, hand, modelObj: playObj, kite, dyeFrom: 0.34, sayEl: hand, help: 0, step });
      if (tr && trIdx >= 0) tr.on(trIdx, true);
      return r;
    }

    // 「见」是跟着说：只量声音 / 放宽通过（特别是第一次开口只量声音！）
    const banner = makeBanner(x, x.needFirstVoice() ? x.t('mic.allow') : '');
    scr.dune.insertBefore(banner, hand);
    x.syncDune();

    return new Promise(resolve => {
      let busy = false, done = false, won = false, softTries = 0, goBtn0 = null;
      const finish = res => {
        if (done) return;
        done = true;
        if (tr && trIdx >= 0) tr.on(trIdx, true);
        resolve(res);
      };
      const doSay = async () => {
        if (done || won || x.dead) return;
        if (busy) { x.stopListen(); return; }
        const ears = x.ears();
        if (ears.kind === 'none') { x.onMicRefused(); return; }
        const firstLoud = x.needFirstVoice();
        const loudOnly = firstLoud || ears.kind === 'level' || step.by === 'voice';
        // 「见」第一步跟读，始终宽容：第一次只量响度（绝不触发系统识别权限框），其余跟读也只要出声或认到字就算过
        busy = true;
        x.view('listen');
        x.waiting('mic');
        th.mode('voice');
        reel.state('listen', x.t('mic.stop'));
        hand.say(x.t('mic.on'));
        const rec = await x.listen({
          loudOnly: firstLoud || ears.kind === 'level',
          reel, kite, dyeFrom: 0.34, expected: playObj.t, step,
        });
        busy = false;
        if (done || x.dead) return;
        reel.state('ready', x.t('mic.say'));
        th.mode('plain');
        if (rec.stopped || rec.fail === 'stop') { hand.say(x.t('mic.retry')); return; }
        if (rec.fail === 'mic') { x.onMicRefused(); return; }
        if (rec.loud || (rec.alts && rec.alts.length)) {
          x.markVoice(rec);
          if (firstLoud) x.doneFirstVoice();
          won = true;
          x.waiting('');
          x.st.monster(x.monId(), 'hop');
          // 「见」只听有没有出声、不判对错：写「听到你的声音了」，不写「说对了」
          await x.beat('say', { reel, hand, text: x.t('loud'), fx: () => x.K.fx.heard({ kite, reel, full: 1 }) });
          finish({ ok: true, band: 'clear', help: 0, wait: rec.wait || 0 });
        } else {
          x.view('ready');
          const eng = rec.fail === 'engine' || rec.fail === 'mute';   // 识别引擎自己出错：不说「没听到」，马上给「往下走」
          softTries = eng ? Math.max(2, softTries + 1) : softTries + 1;
          hand.say(x.t(eng ? 'eng' : 'soft'));
          if (softTries >= 2 && !goBtn0) {
            const goBtn = goBtn0 = x.K.go({ t: x.t('go'), onTap: () => finish({ ok: true, tapped: true, eng }) });
            scr.dune.appendChild(goBtn);
            x.syncDune();
          }
        }
      };
      reel._onTap = doSay;
      x.view('ready');
      x.waiting('mic');
      x.setTap({
        mic: () => doSay(),
        'right!': () => doSay(),
        left: () => x.quiet(),
        right: () => x.say(playObj, { slow: true }),
      });
    });
  }

  // 要听的那句（风筝上只有一个喇叭、岛民只张嘴）：返回 play(opts)，放一遍；一点声音都没有就 show() 把字亮出来、说一声，别让人干等。
  // over()：已经答了 / 字已经在了。自动那一遍还没完就点了「听」「慢」的，也算在内（以前只看自动那一遍，被打断的不算，字就一直不出来）
  function hearing(x, obj, over, show) {
    return opts => x.say(obj, opts).then(ok => {
      if (ok === false && !over() && !x.dead) { show(); x.syncDune(); /* 字一亮，风筝变大：人让开 */ x.K.toast(x.t('nosound'), { icon: 'noear', ms: 3000, up: true }); }
      return ok;
    });
  }

  /* ==================== 3. 听懂（ear） ==================== */
  async function ear(x, step) {
    const scr = x.screen({ sand: true, room: 80 }); // 答完那张牌子要挂到风筝下面，先留出地方
    const who = x.lessonWho();
    x.st.place(x.placeOf(who));
    x.st.person(who, 'talk', { side: 'right' });
    x.st.monster(x.monId(), 'wait', { side: 'left' });
    attachTrain(x, scr, step.main);

    const readOnly = step.by === 'read' || x.mode.deaf;
    const kd = x.kiteData(step.show, { fillOwn: true, fill: 0.34, tilt: 1.2 });
    const playObj = { id: step.show, t: kd.t, v: kd.t };
    let picked = false, bare = false, listenRow = null;
    const play = hearing(x, playObj, () => bare || picked, () => { bare = true; listenRow.hidden = true; kite.set({ icon: null, t: kd.t, seg: kd.seg, r: kd.r, parts: kd.parts }); });
    const kite = x.K.kite(Object.assign({}, kd, readOnly ? {} : { icon: 'spk', onTap: () => play() }));
    scr.sky.appendChild(kite);

    const cards = cardsRow(x, step.cards);
    if (cards) scr.dune.appendChild(cards);
    const titleEl = x.K.title(x.t('ear'));
    scr.dune.appendChild(titleEl);

    // 放的是带别人名字的例句（「Me llamo Leo.」）时，对的那张牌子也写那一句的意思，不写成自己的名字
    const exRight = step.show && step.opts && step.show !== step.opts[step.right] && /\{/.test((x.entry(step.opts[step.right]) || {}).t || '') ? x.mean.show(step.show, x.own) : '';
    const optsData = (step.opts || []).map((id, i) => {
      const e = x.entry(id) || {};
      return {
        t: (i === step.right && exRight) || x.mean.show(id, x.own) || e.g || id,
        pic: step.pic ? picEl(e.pic) : null,
      };
    });

    return new Promise(resolve => {
      const ch = x.K.choices(optsData, {
        onPick: async i => {
          if (picked || x.dead) return;
          picked = true;
          ch.lock(true);
          x.waiting('');
          // 答完以后亮出要学的字（TEACH.md §0 第 5 条）
          kite.set({ icon: null, t: kd.t, seg: kd.seg, r: kd.r, parts: kd.parts });
          x.syncDune(); // 字出来以后风筝会变大，人跟着让开
          titleEl.hidden = true;   // 风筝下面要挂牌子：小屏里问题收起来，别压在牌子上
          if (i === step.right) {
            x.view('right');
            x.st.monster(x.monId(), 'hop');
            kite.dye(0.67, x.fast ? 0 : 420);
            await x.beat('tap', { fx: () => x.K.fx.yes({ choices: ch, right: i, kite }) });
            resolve({ ok: true });
          } else {
            x.view('wrong');
            const msgEl = x.K.title(x.t('it'));
            const goBtn = x.K.go({ t: x.t('go'), onTap: () => resolve({ ok: false }) });
            const replayRow = x.K.row([
              x.K.chip({ t: x.t('listen'), icon: 'spk', onTap: () => x.say(playObj) }),
              x.K.chip({ t: x.t('slow'), icon: 'slow', onTap: () => x.say(playObj, { slow: true }) }),
            ]);
            if (readOnly || bare) replayRow.hidden = true;
            x.K.at(msgEl, { o: 0 });
            x.K.at(replayRow, { o: 0 });
            x.K.at(goBtn, { o: 0 });
            titleEl.hidden = true;
            if (listenRow) listenRow.hidden = true;
            scr.dune.append(msgEl, replayRow, goBtn);
            x.syncDune();
            const wrongId = step.opts[i];
            const wrongE = x.entry(wrongId) || {};
            const wrongPlayId = (wrongE.ex && /\{/.test(wrongE.t || '') && !x.canFillOwn(wrongE.t, wrongId)) ? wrongE.ex : wrongId;
            const wrongPlayE = x.entry(wrongPlayId) || wrongE;
            const wrongObj = { id: wrongPlayId, t: x.fillText(wrongPlayE.t || '', wrongPlayId), v: x.fillText(wrongPlayE.t || '', wrongPlayId) };
            await x.fx(() => x.K.fx.nope({
              choices: ch, wrong: i, right: step.right, kite,
              wrongSay: () => x.say(wrongObj),
              then: [msgEl, replayRow, goBtn],
            }));
            if (!readOnly && !bare && !x.dead) x.say(playObj);
            x.waiting('go');
            x.setTap({ go: () => goBtn.click(), 'right!': () => goBtn.click() });
          }
        },
      });
      scr.dune.appendChild(ch);

      if (!readOnly) {
        listenRow = x.K.row([
          x.K.chip({ t: x.t('listen'), icon: 'spk', onTap: () => play() }),
          x.K.chip({ t: x.t('slow'), icon: 'slow', onTap: () => play({ slow: true }) }),
          x.K.chip({ t: x.t('quiet'), icon: 'hush', onTap: () => x.quiet() }),
        ], { tri: true });
        scr.dune.appendChild(listenRow);
      }
      x.syncDune();
      x.view('pick');
      x.waiting('pick');
      const wrongIdx = (step.opts || []).findIndex((_, idx) => idx !== step.right);
      x.setTap({
        'right!': () => ch.tags[step.right] && ch.tags[step.right].click(),
        'wrong!': () => ch.tags[wrongIdx >= 0 ? wrongIdx : 0] && ch.tags[wrongIdx >= 0 ? wrongIdx : 0].click(),
        opt: i => ch.tags[i] && ch.tags[i].click(),
        left: () => x.quiet(),
      });

      if (!readOnly && !x.fast) play();
    });
  }

  /* ==================== 4. 说（say） ==================== */
  async function say(x, step) {
    await fulfillNeeds(x, step);
    if (x.dead) return { ok: true };

    const scr = x.screen({ sand: true });
    const who = x.lessonWho();
    x.st.place(x.placeOf(who));
    x.st.person(who, 'listen', { side: 'right' });
    x.st.monster(x.monId(), 'wait', { side: 'left' });
    attachTrain(x, scr, step.main);

    const draw = step.draw || null;
    const item = x.entry(step.show) || {};
    let kd, cueText, playObj, pic;
    if (draw) {
      const w = x.C.word(draw) || {};
      kd = { t: w.t || '', seg: [w.t || ''], r: [w.r || w.t || ''], dye: x.lookOf(step.main).dye, pat: x.lookOf(step.main).pat, fill: 0.55, hint: step.help, tilt: -1.5 };
      cueText = x.mean.show(draw, x.own) || w.t || draw;
      playObj = { id: draw, t: w.t || '', v: w.t || '' };
      pic = picEl(draw);
    } else {
      kd = x.kiteData(step.show, { fillOwn: true, fill: step.help === 0 ? 0.34 : 0.55, hint: step.help, tilt: -1.8 });
      if (kd.parts && kd.parts.some(p => p.empty)) kd = exampleKite(x, step.show, kd);   // 空格里放例句的那个词，不给一个空框让他猜
      cueText = x.meanOf(step.show) || item.g || '';
      playObj = { id: step.show, t: kd.t, v: kd.t };
      pic = step.cue === 'pic' || item.pic ? picEl(item.pic) : null;
    }

    const mTag = x.K.tag({ t: cueText, big: true, pic });
    const kite = x.K.kite(kd);
    scr.sky.append(mTag, kite);

    const cards = cardsRow(x, step.cards);
    if (cards) scr.dune.appendChild(cards);

    const reel = x.K.reel({ label: x.t('mic.tap'), onTap: () => reel._onTap && reel._onTap() });
    const leftSide = x.K.side({ icon: 'hush', t: x.t('quiet'), onTap: () => x.quiet() });
    const rightSide = x.K.side({ icon: 'spk', t: x.t('listen') });
    const hand = x.K.hand({ left: leftSide, reel, right: rightSide, say: x.t('mic.tap') });
    scr.dune.appendChild(hand);
    x.syncDune();

    const th = x.K.thread(reel, kite, { mode: 'plain', bow: 8 });
    const upTo = x.upTo();
    const accepts = x.match.accepts({ id: step.show }, { course: x.C, upTo, draw });
    const matchOpts = x.match.options(x.C, { upTo, who: x.whoName(who), me: { name: x.own.name || '' }, accepts });

    return spokenLoop(x, {
      dune: scr.dune, kite, reel, hand, rightSide, thread: th,
      modelObj: playObj, accepts, matchOpts, cueText,
      help: step.help, loose: !!step.loose, step,
      mainId: step.main, showId: step.show, draw,
      parts: kd.seg || null, dyeFrom: 0.55,
      preferHint: step.help > 0,
      showTone: x.lang === 'zh' && !step.loose,
    });
  }

  /* ==================== 5. 换一换（swap） ==================== */
  async function swap(x, step) {
    const asks = step.asks || [];
    const results = [];
    const who = x.lessonWho();
    const upTo = x.upTo();

    for (let idx = 0; idx < asks.length; idx++) {
      if (x.dead) break;
      const a = asks[idx];
      const scr = x.screen({ sand: true });
      x.st.place(x.placeOf(who));
      x.st.person(who, 'listen', { side: 'right' });
      x.st.monster(x.monId(), 'wait', { side: 'left' });
      const dots = x.K.turns(asks.length, { now: idx, label: x.t('of', { n: idx + 1, of: asks.length }) });
      scr.mid.appendChild(dots);

      const e = x.entry(a.show) || {};
      const cueText = x.mean.show(a.show, x.own) || e.g || '';
      const playObj = { id: a.show, t: x.textOf(a.show), v: x.textOf(a.show) };
      const parts = partsFromP(x, a.show, null, true);
      const look = x.lookOf(step.main || (a.ids && a.ids[0]));

      const mTag = x.K.tag({ t: cueText, small: x.t(step.by === 'tiles' || x.mode.mute || x.mode.self ? 'swap.tiles' : 'swap'), big: true });
      const kite = x.K.kite({
        t: e.t, parts, dye: look.dye, pat: look.pat,
        fill: 0.45, hint: step.by === 'voice' ? a.help : 2, tilt: idx % 2 ? 1.4 : -1.4,
      });
      scr.sky.append(mTag, kite);

      const cards = cardsRow(x, a.cards);
      if (cards) scr.dune.appendChild(cards);

      if (step.by === 'tiles' || x.mode.mute || x.mode.self) {
        const bRes = await runTilesBlock(x, scr, kite, a.show, playObj, look.dye, null);
        results.push(bRes);
      } else {
        const reel = x.K.reel({ label: x.t('mic.tap'), onTap: () => reel._onTap && reel._onTap() });
        const leftSide = x.K.side({ icon: 'hush', t: x.t('quiet'), onTap: () => x.quiet() });
        const rightSide = x.K.side({ icon: 'spk', t: x.t('listen') });
        const hand = x.K.hand({ left: leftSide, reel, right: rightSide, say: x.t('mic.tap') });
        scr.dune.appendChild(hand);
        x.syncDune();
        const th = x.K.thread(reel, kite, { mode: 'plain', bow: 6 });
        const accepts = x.match.accepts({ id: a.show }, { course: x.C, upTo });
        const matchOpts = x.match.options(x.C, { upTo, who: x.whoName(who), me: { name: x.own.name || '' }, accepts });
        const r = await spokenLoop(x, {
          dune: scr.dune, kite, reel, hand, rightSide, thread: th,
          modelObj: playObj, accepts, matchOpts, cueText,
          help: a.help, loose: false, step, mainId: step.main, showId: a.show,
          parts: e.seg || null, dyeFrom: 0.45, preferHint: a.help > 0,
        });
        results.push(r);
      }
    }
    return { asks: results };
  }

  /* ==================== 6. 拼（build）共用拼词块逻辑 ==================== */
  function runTilesBlock(x, scr, kite, showId, playObj, dye, mixOverride) {
    const e = x.segOf(showId);                                                          // 空格已经填好的：t、seg、r
    const seg = (e.seg || []).slice();
    const rd = (e.r || []).slice();
    const n = seg.length;
    // 只有一块时退化成三选一白纸条
    if (n <= 1) {
      return new Promise(resolve => {
        const opts = fallbackTapOptions(x, showId, showId, e.t || '');
        let done = false;
        const strips = opts.map(op => x.K.strip({
          t: op.t, wide: true, dye,
          onTap: async () => {
            if (done || x.dead) return;
            done = true;
            kite.set({ icon: null, t: e.t, seg: e.seg, r: e.r, hint: 0 });
            if (op.right) {
              x.st.monster(x.monId(), 'hop');
              await x.beat('tap', { fx: () => x.K.fx.heard({ kite, full: 1 }) });
              resolve({ ok: true });
            } else {
              await x.say(playObj);
              const goBtn = x.K.go({ t: x.t('go'), onTap: () => resolve({ ok: false }) });
              scr.dune.appendChild(goBtn);
              x.syncDune();
              x.setTap({ go: () => goBtn.click(), 'right!': () => goBtn.click() });
            }
          },
        }));
        strips.forEach(s => scr.dune.appendChild(s));
        x.syncDune();
        const rightIdx = opts.findIndex(o => o.right);
        const wrongIdx = opts.findIndex(o => !o.right);
        x.waiting('pick');
        x.setTap({
          'right!': () => strips[rightIdx >= 0 ? rightIdx : 0].click(),
          'wrong!': () => strips[wrongIdx >= 0 ? wrongIdx : 0].click(),
          opt: i => strips[i] && strips[i].click(),
          left: () => x.quiet(),
        });
      });
    }

    // §12：认得汉字的人学中文 / 日语，词块先只给读音，免得看字就拼出来
    const hideKanji = (x.lang === 'ja' || x.lang === 'zh') && /^(zh|zh-Hant|ja)$/.test(x.meanLang);
    const tileSeg = seg.map((s, i) => (hideKanji && rd[i] && rd[i] !== s ? rd[i] : s));
    const tileR = hideKanji ? seg.map(() => '') : rd;
    let mix = Array.isArray(mixOverride) && mixOverride.length === n ? mixOverride.slice() : seg.map((_, i) => i);
    if (!mixOverride) {
      for (let i = n - 1; i > 0; i--) { const j = Math.floor(x.rng() * (i + 1)); [mix[i], mix[j]] = [mix[j], mix[i]]; }
      if (mix.every((v, i) => v === i)) mix.reverse();
    }

    return new Promise(resolve => {
      let done = false;
      const rod = x.K.rod({
        seg: tileSeg, r: tileR, mix, dye,
        onTile: (i, on) => {
          if (done || x.dead) return;
          if (on && !x.mode.deaf) x.say({ t: seg[i], v: seg[i] }, { tile: true });
        },
        onFull: async order => {
          if (done || x.dead) return;
          done = true;
          rod.lock(true);
          x.waiting('');
          const built = order.map(i => seg[i]).join('');
          const target = seg.join('');
          const ok = built === target;
          kite.set({ icon: null, t: e.t, seg: e.seg, r: e.r, hint: 0 });
          x.syncDune();   // 整句亮出来，风筝大了一圈：人让开，不留半个身子在风筝后面
          if (ok) {
            x.view('tiles-ok');
            x.st.monster(x.monId(), 'hop');
            await x.beat('tap', { fx: () => x.K.fx.heard({ kite, full: 0.72 }), voice: x.mode.deaf ? null : () => x.say(playObj) });   // 整句放完再走（以前放到一半就换页）
            resolve({ ok: true });
          } else {
            x.view('tiles-fix');
            await rod.fix(seg.map((_, i) => i));
            if (x.dead) return;
            if (!x.mode.deaf) await x.say(playObj);
            const msg = x.K.title(x.t('it'));
            const goBtn = x.K.go({ t: x.t('go'), onTap: () => resolve({ ok: false }) });
            scr.dune.append(msg, goBtn);
            x.syncDune();
            x.waiting('go');
            x.setTap({ go: () => goBtn.click(), 'right!': () => goBtn.click() });
          }
        },
      });
      const actRow = x.K.row([
        x.K.chip({ t: x.t('undo'), icon: 'again', onTap: () => { if (!done) rod.clear(); } }),
        x.K.chip({ t: x.t('listen'), icon: 'spk', onTap: () => x.say(playObj) }),
        x.K.chip({ t: x.t('quiet'), icon: 'hush', onTap: () => x.quiet() }),
      ], { tri: true });
      scr.dune.append(rod, actRow);
      x.syncDune();
      x.K.thread([rod, 't', 0, 4], kite, { bow: 6 });
      x.view('tiles');
      x.waiting('tiles');

      // 点对 / 点错（给脚本测试用）
      const clickSeq = seq => {
        const btns = Array.from(rod.querySelectorAll('.te-tile'));
        const byIdx = {};
        btns.forEach(b => { byIdx[+b.dataset.idx] = b; });
        const fire = b => {
          b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0 }));
          b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, button: 0 }));
        };
        rod.clear();
        seq.forEach(i => { if (byIdx[i]) fire(byIdx[i]); });
      };
      x.setTap({
        'right!': () => clickSeq(seg.map((_, i) => i)),
        'wrong!': () => {
          const w = seg.map((_, i) => i).reverse();
          if (w.map(i => seg[i]).join('') === seg.join('')) { const t = w[0]; w[0] = w[1]; w[1] = t; }
          clickSeq(w);
        },
        left: () => x.quiet(),
      });
    });
  }

  async function build(x, step) {
    await fulfillNeeds(x, step);
    if (x.dead) return { ok: true };

    const scr = x.screen({ sand: true });
    const who = x.lessonWho();
    x.st.place(x.placeOf(who));
    x.st.person(who, 'idle', { side: 'right' });
    x.st.monster(x.monId(), 'wait', { side: 'left' });
    attachTrain(x, scr, step.main || (step.ids && step.ids[0]));

    const e = x.entry(step.show) || {};
    const look = x.lookOf(step.main || (step.ids && step.ids[0]));
    const cueText = x.meanOf(step.show) || e.g || '';
    const playObj = { id: step.show, t: x.textOf(step.show), v: x.textOf(step.show) }, whole = x.segOf(step.show);

    // 一块的挑整句（plan.js 给 by: 'tap' + opts + right）
    if (step.by === 'tap' && step.opts && step.opts.length) {
      const mTag = x.K.tag({ t: cueText, small: x.t('pick'), big: true });
      const kite = x.K.kite({ icon: 'spk', dye: look.dye, pat: look.pat, fill: 0.4, onTap: () => x.say(playObj) });
      scr.sky.append(mTag, kite);
      const cards = cardsRow(x, step.cards);
      if (cards) scr.dune.appendChild(cards);
      return new Promise(resolve => {
        let done = false;
        const strips = step.opts.map((optId, idx) => {
          const oe = x.entry(optId) || {};
          return x.K.strip({
            t: x.textOf(optId), seg: /\{/.test(oe.t || '') ? undefined : oe.seg, r: /\{/.test(oe.t || '') ? undefined : oe.r,
            wide: true, dye: look.dye,
            onTap: async () => {
              if (done || x.dead) return;
              done = true;
              kite.set({ icon: null, t: playObj.t, seg: whole.seg, r: whole.r });
              if (idx === step.right) {
                x.st.monster(x.monId(), 'hop');
                await x.beat('tap', { fx: () => x.K.fx.heard({ kite, full: 1 }), voice: x.mode.deaf ? null : () => x.say(playObj) });
                resolve({ ok: true });
              } else {
                strips[idx].style.opacity = '0.45';
                if (!x.mode.deaf) await x.say(playObj);
                const msg = x.K.title(x.t('it'));
                const goBtn = x.K.go({ t: x.t('go'), onTap: () => resolve({ ok: false }) });
                scr.dune.append(msg, goBtn);
                x.syncDune();
                x.waiting('go');
                x.setTap({ go: () => goBtn.click(), 'right!': () => goBtn.click() });
              }
            },
          });
        });
        strips.forEach(s => scr.dune.appendChild(s));
        x.syncDune();
        const wrongIdx = step.opts.findIndex((_, i) => i !== step.right);
        x.view('pick');
        x.waiting('pick');
        x.setTap({
          'right!': () => strips[step.right].click(),
          'wrong!': () => strips[wrongIdx >= 0 ? wrongIdx : 0].click(),
          opt: i => strips[i] && strips[i].click(),
          left: () => x.quiet(),
        });
      });
    }

    // 正常拼词块（木杆挂词块）
    const mTag = x.K.tag({ t: cueText, small: x.t('build'), big: true });
    const kite = x.K.kite({ icon: 'spk', dye: look.dye, pat: look.pat, fill: 0.45, tilt: 2, onTap: () => x.say(playObj) });
    scr.sky.append(mTag, kite);
    const cards = cardsRow(x, step.cards);
    if (cards) scr.dune.appendChild(cards);

    const buildRes = await runTilesBlock(x, scr, kite, step.show, playObj, look.dye, step.mix);
    if (x.dead) return step.speak ? { asks: [buildRes, { ok: true }] } : buildRes;

    // 拼完以后不看字说一遍（step.speak === true）
    if (step.speak && !x.mode.mute && !x.mode.self) {
      scr.dune.innerHTML = '';
      if (cards) scr.dune.appendChild(cards);
      kite.set({ icon: null, t: playObj.t, seg: whole.seg, r: whole.r, hint: 2, fill: 0.65 });
      mTag.text(cueText, x.t('blind'));
      const reel = x.K.reel({ label: x.t('mic.tap'), onTap: () => reel._onTap && reel._onTap() });
      const leftSide = x.K.side({ icon: 'hush', t: x.t('quiet'), onTap: () => x.quiet() });
      const rightSide = x.K.side({ icon: 'eye', t: x.t('hint') });
      const hand = x.K.hand({ left: leftSide, reel, right: rightSide, say: x.t('blind') });
      scr.dune.appendChild(hand);
      x.syncDune();
      const th = x.K.thread(reel, kite, { mode: 'plain', bow: 6 });
      const upTo = x.upTo();
      const accepts = x.match.accepts({ id: step.show }, { course: x.C, upTo });
      const matchOpts = x.match.options(x.C, { upTo, who: x.whoName(who), me: { name: x.own.name || '' }, accepts });
      const sayRes = await spokenLoop(x, {
        dune: scr.dune, kite, reel, hand, rightSide, thread: th,
        modelObj: playObj, accepts, matchOpts, cueText,
        help: 2, loose: false, step, mainId: step.main || (step.ids && step.ids[0]), showId: step.show,
        parts: e.seg || null, dyeFrom: 0.65, preferHint: true,
      });
      return { asks: [buildRes, sayRes] };
    }

    return buildRes;
  }

  /* ==================== 7. 答（reply） ==================== */
  async function reply(x, step) {
    const scr = x.screen({ sand: true });
    const tObj = step.talk ? x.C.get(step.talk) : null;
    const node = tObj && step.node ? tObj.nodes[step.node] : null;
    const hearObj = step.hear ? x.C.get(step.hear) : null;
    const lead = (tObj && tObj.who) || x.lessonWho(), who = (node && node.say && node.say[0] && node.say[0].who) || lead;   // 这一句是谁问的
    x.st.place(x.placeOf(lead));
    x.st.person(who, 'talk', { side: 'front' });
    x.st.monster(x.monId(), 'wait', { side: 'left' });
    attachTrain(x, scr, step.main);

    const promptSay = hearObj
      ? { id: step.hear, t: x.fillText(hearObj.t), v: x.fillText(hearObj.t), seg: hearObj.seg, r: hearObj.r, who }
      : (node && node.say && node.say[0])
        ? { id: step.talk + '.' + node.say[0].id, t: x.fillText(node.say[0].t), v: x.fillText(node.say[0].v || node.say[0].t), seg: node.say[0].seg, r: node.say[0].r, who }
        : null;

    const showText = !!step.text || !!hearObj || x.mode.deaf;
    let promptStrip = null;
    if (promptSay && showText) {
      promptStrip = x.K.strip({
        t: promptSay.t, seg: promptSay.seg, r: promptSay.r,
        sub: hearObj ? (x.mean.show(step.hear, x.own) || hearObj.g || '') : undefined,
        dye: x.lookOf(step.main).dye, wide: true,
        say: () => x.say(promptSay),
      });
      scr.sky.appendChild(promptStrip);
    }

    const hearPrompt = hearing(x, promptSay, () => !!promptStrip, () => {
      promptStrip = x.K.strip({ t: promptSay.t, seg: promptSay.seg, r: promptSay.r, wide: true });
      scr.sky.appendChild(promptStrip); x.syncDune();
    });
    const mouth = x.K.mouth({
      at: () => mouthSpot(x, who), side: 'right', follow: !!x.st.moving, label: x.t('again'),
      onTap: () => { if (promptSay && !x.dead) hearPrompt({ mouth, who }); },
    });
    if (promptSay && !x.mode.deaf) x.K_root.appendChild(mouth);

    const playPrompt = async () => {
      if (!promptSay || x.mode.deaf || x.fast) return true;
      x.st.person(who, 'talk', { side: 'front' });
      const ok = await hearPrompt({ mouth, who });
      if (!x.dead) { x.st.person(who, 'listen', { side: 'front' }); mouth.place(); }
      return ok;
    };

    const cards = cardsRow(x, step.cards);
    if (cards) scr.dune.appendChild(cards);

    // 不能说 / 自听模式：从 opts 里挑一句回答
    if ((step.by !== 'voice' || x.mode.mute || x.mode.self) && step.opts && step.opts.length) {
      scr.dune.appendChild(x.K.title(x.t('choose')));
      return new Promise(resolve => {
        let done = false;
        const strips = step.opts.map((optId, idx) => {
          const oe = x.entry(optId) || {};
          return x.K.strip({
            t: x.textOf(optId), seg: /\{/.test(oe.t || '') ? undefined : oe.seg, r: /\{/.test(oe.t || '') ? undefined : oe.r,
            wide: true, dye: x.lookOf(optId).dye,
            onTap: async () => {
              if (done || x.dead) return;
              done = true;
              if (idx === step.right) {
                x.st.monster(x.monId(), 'hop');
                await x.beat('tap');
                resolve({ ok: true, tapped: true });
              } else {
                strips[idx].style.opacity = '0.45';
                await playPrompt();
                const goBtn = x.K.go({ t: x.t('go'), onTap: () => resolve({ ok: false, tapped: true }) });
                scr.dune.appendChild(goBtn);
                x.syncDune();
                x.waiting('go');
                x.setTap({ go: () => goBtn.click(), 'right!': () => goBtn.click() });
              }
            },
          });
        });
        strips.forEach(s => scr.dune.appendChild(s));
        x.syncDune();
        playPrompt();
        const wrongIdx = step.opts.findIndex((_, i) => i !== step.right);
        x.view('pick');
        x.waiting('pick');
        x.setTap({
          'right!': () => strips[step.right].click(),
          'wrong!': () => strips[wrongIdx >= 0 ? wrongIdx : 0].click(),
          opt: i => strips[i] && strips[i].click(),
          left: () => x.quiet(),
        });
      });
    }

    // 开口答
    const wishText = node && node.want ? (x.mean.want(node.want) || '') : (x.mean.show(step.show, x.own) || '');
    const wishTag = x.K.tag({ t: wishText || x.t('reply'), small: wishText ? x.t('reply') : undefined, hole: 'left', big: true });
    const reel = x.K.reel({ label: x.t('mic.turn'), onTap: () => reel._onTap && reel._onTap() });
    const leftSide = x.K.side({ icon: 'hush', t: x.t('quiet'), onTap: () => x.quiet() });
    const rightSide = x.K.side({ icon: 'slow', t: x.t('slow'), onTap: () => promptSay && hearPrompt({ slow: true, mouth, who }) });
    const hand = x.K.hand({ left: leftSide, reel, right: rightSide, say: x.t('mic.tap') });
    scr.dune.append(wishTag, hand);
    x.syncDune();

    const handPt = () => lineHold(x, who);
    const th = x.K.thread(reel, handPt, { mode: 'hear', sag: 10 });
    await playPrompt();
    if (x.dead) return { ok: true };
    th.mode('plain');

    const upTo = step.upTo || x.upTo();
    const showEntry = x.entry(step.show) || {};
    const modelObj = { id: step.show, t: x.textOf(step.show), v: x.textOf(step.show) };
    const accepts = step.hear
      ? [].concat(...(step.any || [step.main]).map(id => x.match.accepts({ id }, { course: x.C, upTo })))
      : (node ? x.match.accepts(node, { course: x.C, upTo }) : x.match.accepts({ id: step.show }, { course: x.C, upTo }));
    const matchOpts = x.match.options(x.C, { upTo, who: x.whoName(who), me: { name: x.own.name || '' }, accepts });

    return spokenLoop(x, {
      dune: scr.dune, kite: null, reel, hand, rightSide, thread: th,
      modelObj, accepts, matchOpts, cueText: wishText,
      help: 2, loose: false, step, mainId: step.main, showId: step.show,
      preferHint: false,
    });
  }

  /* ==================== 8. 看一眼（look） ==================== */
  async function look(x, step) {
    const scr = x.screen({ sand: true });
    const lk = x.C.get(step.look);
    const who = x.lessonWho();
    x.st.place(x.placeOf(who));
    x.st.monster(x.monId(), 'look', { side: 'left' });

    const lookDye = x.lookOf(step.ids && step.ids[0]).dye;
    const low = x.K.view().wide && x.K.view().h <= (root.EchoPad ? 600 : 500);   // iPad 放大以后 575 高，三只带罗马字也放不下
    const exKites = ((lk && lk.ex) || []).map((exId, idx) => {
      const e = x.entry(exId) || {};
      const parts = partsFromP(x, exId, lk.mark, true);
      const k = x.K.kite({
        t: e.t, parts, sub: x.mean.show(exId, x.own) || e.g || '',
        dye: lookDye, pat: 'arcs', fill: 1, size: 'small', ribs: false, romaji: low ? false : undefined,   // 横屏手机很矮：三只叠着，罗马字先不写（收尾那一页也是）
        tilt: idx === 0 ? -1.4 : idx === 1 ? 1.2 : -0.8,
        onTap: () => x.say({ id: exId, t: e.t, v: e.t }),
      });
      scr.sky.appendChild(k);
      return k;
    });

    const askE = x.entry(step.show) || {};
    const mTag = x.K.tag({ t: x.mean.show(step.show, x.own) || askE.g || '', big: true });
    const titleEl = x.K.title(x.t('look'));
    scr.dune.append(mTag, titleEl);

    // 小屏手机：三只风筝要整个放进天空，最下面那只不许被屏幕切掉、也不许钻进沙丘（沙丘上的东西摆好、换过以后各量一次）
    const fitKites = () => {
      const v = x.K.view(), n = exKites.length; if (!n || !exKites[0].isConnected || v.sky.h < 60) return;
      const h = Math.max(70, Math.floor((v.sky.h - 26 - 12 * (n - 1)) / n)), tall = exKites.reduce((a, k) => a + k.offsetHeight, 0) + 12 * (n - 1) + 20;
      if (tall > v.sky.h || exKites.fitH) { exKites.fitH = h; exKites.forEach(k => k.set({ h })); }
    };

    const optWrap = mk('div');
    optWrap.style.cssText = 'display:flex;flex-direction:column;gap:10px;width:100%;';
    scr.dune.appendChild(optWrap);

    return new Promise(resolve => {
      let picked = false;
      const strips = (step.opts || []).map((optText, idx) => {
        const s = x.K.strip({
          t: optText, wide: true,
          onTap: async () => {
            if (picked || x.dead) return;
            picked = true;
            x.waiting('');
            const ok = idx === step.right;
            strips.forEach((stEl, si) => {
              stEl.disabled = true;
              if (si === step.right) stEl.style.outline = '3px solid #47903f';
              else if (si === idx && !ok) stEl.style.opacity = '0.45';
              else stEl.hidden = true;   // 别的收起来，给规矩和按钮让地方，沙丘不长高、不盖住风筝
            });
            titleEl.hidden = true;
            if (ok) x.st.monster(x.monId(), 'hop');
            if (!x.mode.deaf && !x.fast) x.say({ id: step.show, t: askE.t || optText, v: askE.t || optText });

            // 亮出一句话规矩（9-12 岁收在「看看规矩」按钮后面）
            const ruleTxt = x.mean.of(step.look) || (lk && lk.g) || '';
            if (ruleTxt) {
              if (step.fold) {
                const ruleEl = x.K.note(ruleTxt);
                ruleEl.hidden = true;
                const foldBtn = x.K.plain({
                  t: x.t('rule'), icon: 'eye',
                  onTap: () => { ruleEl.hidden = !ruleEl.hidden; x.syncDune(); },
                });
                scr.dune.append(foldBtn, ruleEl);
              } else {
                scr.dune.appendChild(x.K.note(ruleTxt));
              }
            }
            const goBtn = x.K.go({ t: x.t('go'), onTap: () => resolve({ ok }) });
            scr.dune.appendChild(goBtn);
            x.syncDune(); fitKites();
            x.view(ok ? 'right' : 'wrong');
            x.waiting('go');
            x.setTap({ go: () => goBtn.click(), 'right!': () => goBtn.click() });
          },
        });
        optWrap.appendChild(s);
        return s;
      });

      x.syncDune(); fitKites(); x.K.onLayout(fitKites);
      // 红线把三只小风筝和意思牌串起来
      if (exKites.length) {
        x.K.thread({ fx: .58, fy: 0 }, [exKites[0], 't', 0, 4], { bow: 6 });
        for (let i = 0; i < exKites.length - 1; i++) x.K.thread(exKites[i], [exKites[i + 1], 't', 0, 4]);
        x.K.thread(exKites[exKites.length - 1], x.K.view().wide ? [mTag, 'l'] : mTag);   // 横屏：线从左边拴上，不从题目的字上面穿过去
      }

      const wrongIdx = (step.opts || []).findIndex((_, i) => i !== step.right);
      x.view('pick');
      x.waiting('pick');
      x.setTap({
        'right!': () => strips[step.right] && strips[step.right].click(),
        'wrong!': () => strips[wrongIdx >= 0 ? wrongIdx : 0] && strips[wrongIdx >= 0 ? wrongIdx : 0].click(),
        opt: i => strips[i] && strips[i].click(),
      });
    });
  }

  /* ==================== 9. 听辨（pair） ==================== */
  async function pair(x, step) {
    const asks = step.asks || [];
    const allPairs = x.C.pairs(x.meanLang) || [];
    const results = [];
    const who = x.lessonWho();

    for (let idx = 0; idx < asks.length; idx++) {
      if (x.dead) break;
      const a = asks[idx];
      const item = allPairs.find(p => p.id === a.show) || { a: 'A', b: 'B' };
      const sideOf = v => (typeof v === 'object' && v ? { t: v.t || '', r: v.r || '', sub: v.g || '' } : { t: String(v || ''), r: '', sub: '' });
      const A = sideOf(item.a), B = sideOf(item.b);
      const rightIdx = a.right === 'b' ? 1 : 0;
      const rightObj = rightIdx === 0 ? A : B;
      const playObj = { t: rightObj.t, v: rightObj.t };
      let picked = false, bare = false, listenRow;
      const play = hearing(x, playObj, () => bare || picked, () => { bare = true; title.text(x.t('card')); listenRow.hidden = true; kite.set({ icon: null, t: rightObj.t }); });

      const scr = x.screen({ sand: true });
      x.st.place(x.placeOf(who));
      x.st.monster(x.monId(), 'wait', { side: 'left' });
      scr.mid.appendChild(x.K.turns(asks.length, { now: idx, label: x.t('of', { n: idx + 1, of: asks.length }) }));

      const kite = x.K.kite({ icon: 'spk', dye: x.lookOf(idx).dye, pat: x.lookOf(idx).pat, fill: 0.4, onTap: () => play() });
      scr.sky.appendChild(kite);
      const title = x.K.title(x.t('pair'));
      scr.dune.appendChild(title);

      const res = await new Promise(resolve => {
        const btns = [A, B].map((side, si) => x.K.strip({
          t: side.t, sub: side.sub, wide: true, dye: x.lookOf(si).dye,
          onTap: async () => {
            if (picked || x.dead) return;
            picked = true;
            const ok = si === rightIdx;
            kite.set({ icon: null, t: rightObj.t });
            if (ok) {
              x.st.monster(x.monId(), 'hop');
              await x.beat('tap', { fx: () => x.K.fx.heard({ kite, full: 1 }) });
              resolve({ ok: true });
            } else {
              btns[si].style.opacity = '0.45';
              if (!x.fast) await x.say(playObj, { slow: true });
              await x.wait(700);
              resolve({ ok: false });
            }
          },
        }));
        scr.dune.appendChild(x.K.row(btns, { even: true }));
        listenRow = x.K.row([
          x.K.chip({ t: x.t('listen'), icon: 'spk', onTap: () => play() }),
          x.K.chip({ t: x.t('slow'), icon: 'slow', onTap: () => play({ slow: true }) }),
        ]);
        scr.dune.appendChild(listenRow);
        x.syncDune();
        if (!x.fast) play();
        x.view('pick');
        x.waiting('pick');
        x.setTap({
          'right!': () => btns[rightIdx].click(),
          'wrong!': () => btns[1 - rightIdx].click(),
          opt: i => btns[i] && btns[i].click(),
        });
      });
      results.push(res);
    }
    return { asks: results };
  }

  /* ==================== 10. 文字（letters） ==================== */
  async function letters(x, step) {
    const asks = step.asks || [];
    const all = x.C.letters() || [];
    const byId = {};
    all.forEach(lt => { byId[lt.id] = lt; });
    const results = [];
    const who = x.lessonWho();

    for (let idx = 0; idx < asks.length; idx++) {
      if (x.dead) break;
      const a = asks[idx];
      const target = byId[a.show] || { id: a.show, t: a.show, r: a.show, ro: '' };
      const opts = (a.opts || []).map(id => byId[id] || { id, t: id, r: id, ro: '' });
      const rightIdx = opts.findIndex(o => o.id === target.id);
      const playObj = { id: target.id, t: target.t, v: target.t };
      let picked = false, bare = false, listenRow;
      const play = hearing(x, playObj, () => bare || picked, () => { bare = true; title.text(x.t('card')); listenRow.hidden = true; kite.set({ icon: null, t: target.t, sub: target.ro || target.r || '' }); });

      const scr = x.screen({ sand: true });
      x.st.place(x.placeOf(who));
      x.st.monster(x.monId(), 'wait', { side: 'left' });
      scr.mid.appendChild(x.K.turns(asks.length, { now: idx, label: x.t('of', { n: idx + 1, of: asks.length }) }));

      // 读音写在小字里（sub），风筝自带的那一行罗马字就不要了（不然写两遍）
      const kite = x.K.kite({ icon: 'spk', romaji: false, dye: x.lookOf(idx).dye, pat: x.lookOf(idx).pat, fill: 0.4, onTap: () => play() });
      scr.sky.appendChild(kite);
      const title = x.K.title(x.t('letters'));
      scr.dune.appendChild(title);

      const grid = mk('div');
      grid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:12px;width:100%;';
      scr.dune.appendChild(grid);

      const res = await new Promise(resolve => {
        const btns = opts.map((lt, oi) => {
          const s = x.K.strip({
            t: lt.t, wide: true, ruby: false, romaji: false,
            onTap: async () => {
              if (picked || x.dead) return;
              picked = true;
              const ok = oi === rightIdx;
              kite.set({ icon: null, t: target.t, sub: target.ro || '' });
              if (ok) {
                x.st.monster(x.monId(), 'hop');
                await x.beat('tap', { fx: () => x.K.fx.heard({ kite, full: 1 }) });
                resolve({ ok: true });
              } else {
                s.style.opacity = '0.45';
                if (btns[rightIdx]) btns[rightIdx].style.outline = '3px solid #47903f';
                if (!x.fast) await x.say(playObj, { slow: true });
                await x.wait(700);
                resolve({ ok: false });
              }
            },
          });
          grid.appendChild(s);
          return s;
        });
        listenRow = x.K.row([
          x.K.chip({ t: x.t('listen'), icon: 'spk', onTap: () => play() }),
          x.K.chip({ t: x.t('slow'), icon: 'slow', onTap: () => play({ slow: true }) }),
        ]);
        scr.dune.appendChild(listenRow);
        x.syncDune();
        if (!x.fast) play();
        const wrongIdx = opts.findIndex((_, i) => i !== rightIdx);
        x.view('pick');
        x.waiting('pick');
        x.setTap({
          'right!': () => btns[rightIdx >= 0 ? rightIdx : 0].click(),
          'wrong!': () => btns[wrongIdx >= 0 ? wrongIdx : 0].click(),
          opt: i => btns[i] && btns[i].click(),
        });
      });
      results.push(res);
    }
    return { asks: results };
  }

  /* ==================== 11. 说下来（talk：岛民站正对面） ==================== */
  async function talk(x, step) {
    // 大聊天的分支是随机的。只存下一节点和已答的计分记录，不存录音、转写或整句提示。
    const state = x.run.info(), island = x.job.kind === 'island', saved = island && state.chat;
    const prior = saved ? saved.turns : [], script = x.C.get(step.talk);
    const context = saved && saved.context || {};
    const chat = x.hooks && x.hooks.chat;
    if (chat) step.ids = Object.values(chat.nodes).map(n => n.you);   // 点选时只欠这两句，不能记到初次见面的问答上
    const D = x.dialog.create(saved ? Object.assign({}, script, { id: step.talk, start: saved.next }) : chat || step.talk, {
      course: x.C, know: x.know, rng: x.rng, own: Object.assign({}, x.own, { N: null, N2: null }, context),
      short: !!step.short, nodes: chat ? null : step.nodes, upTo: step.upTo,
    });
    // 一段对话里不止一个人说话（电话那头的肯恩、走过来的教练）：这一句是谁说的，台上站的、念的声音就是谁。who = 现在台上的人
    const lead = step.who || (x.C.get(step.talk) && x.C.get(step.talk).who) || x.lessonWho();
    let turn = saved && !saved.next ? null : D.turn(), who = (turn && turn.say && turn.say.who) || lead;
    const scr = x.screen({ sand: true });
    x.st.place(x.placeOf(lead));
    x.st.person(who, 'talk', { side: 'front' });
    x.st.monster(x.monId(), 'wait', { side: 'left' });
    const nodes = Object.values((x.C.get(step.talk) || {}).nodes || {}), others = new Set(nodes.flatMap(n => (n.say || []).concat(n.react || [])).map(s => s.who).filter(w => w && w !== who));
    if (others.size) x.st.preload([...others].map(w => 'p:' + w));

    // 顶上对话步数小珠子 + 天上 6 只小风筝串
    const total = prior.length + Math.max(1, (turn && turn.of) || (step.way && step.way.length) || 4);
    const turnsEl = x.K.turns(total, { now: 0, label: x.t('of', { n: 1, of: total }) });
    scr.mid.appendChild(turnsEl);

    const trData = x.trainData();
    const flock = x.K.string(trData && trData.list.length ? trData.list.map(it => Object.assign({}, it, { on: true })) : [0, 1, 2, 3, 4, 5].map(i => Object.assign({ on: true }, x.K.look(i))), {
      from: [.08, .15], to: [.90, .09], size: 44, back: true, top: true, low: 250,
    });
    x.K_root.appendChild(flock);

    let lastSayObj = null, mouthSlowNext = false;
    const mouth = x.K.mouth({
      at: () => mouthSpot(x, who), side: 'right', follow: !!x.st.moving, label: x.t('again'),
      onTap: () => {
        if (!lastSayObj || x.dead) return;
        const slow = mouthSlowNext;
        mouthSlowNext = !mouthSlowNext;
        D.again(slow);
        playDialogLine(lastSayObj, slow);
      },
    });
    if (!x.mode.deaf) x.K_root.appendChild(mouth);

    const playDialogLine = async (sObj, slow) => {
      if (!sObj || x.dead) return true;
      lastSayObj = sObj;
      if (sObj.who && sObj.who !== who) { who = sObj.who; x.st.person(who, 'listen', { side: 'front' }); mouth.place(); }
      if (x.mode.deaf) {
        showDeafLine(sObj);
        return true;
      }
      if (x.fast) return true;
      x.st.person(who, 'talk', { side: 'front' });
      const ok = await x.sayLine(sObj, { slow: !!slow, mouth, who });
      if (!x.dead) { x.st.person(who, 'listen', { side: 'front' }); mouth.place(); }
      if (ok === false && !x.dead) {
        showDeafLine(sObj);
        x.K.toast(x.t('nosound'), { icon: 'noear', ms: 3000, up: true });
      }
      return ok;
    };

    const showDeafLine = sObj => {
      scr.sky.innerHTML = '';
      if (!sObj || !sObj.t) return;
      const stEl = x.K.strip({ t: sObj.t, wide: false, small: true, dye: 'sea' });
      scr.sky.appendChild(stEl);
      x.syncDune();   // 横屏沙丘不变高，没人叫它重排：人让开，嘴边那个小喇叭也跟过去，不然压在字上
    };

    const answered = r => {
      const slots = r.slots || {}, next = D.turn();
      if (island) {
        // 下一轮可能要追问刚才买了几个、哪种颜色。只留课内词的编号。
        for (const k of ['N', 'COLOUR', 'COUNTRY']) if (x.C.word(slots[k])) context[k] = slots[k];
        state.chat = { next: next && next.node, turns: D.result(prior).turns, context };
      }
      // 这段话里的朋友和道具只留在对话里。能说到自己的格子才写回资料。
      if (!r.let && !x.job.probe && !x.C.others(turn.you)) {
        const keys = { 'tell.from': 'COUNTRY', 'tell.speak': 'LANG', 'live.in': 'CITY' };
        const k = keys[turn.want];
        if (k && slots[k] && slots[k] !== '?') x.own[k] = slots[k];
        const number = x.C.numberKey(turn.want);
        if (number && slots.N && slots.N !== '?') {
          const numbers = x.own.numbers || (x.own.numbers = {});
          numbers[number] = slots.N;
        }
      }
      x.save();
    };

    const playReacts = async reacts => {
      for (const r of (reacts || [])) {
        if (x.dead) return;
        await playDialogLine(r, false);
        if (x.dead) return;
        await x.wait(350);
      }
    };

    // 岛民说话的时候沙丘保持原来那么高，人不跟着上上下下
    const holdDune = () => {
      const vw = x.K.view(), h = scr.dune.offsetHeight;
      scr.dune.innerHTML = '';
      if (!vw.wide) scr.dune.style.minHeight = (h > 150 ? h : Math.round(Math.min(vw.h * 0.32, 290 * vw.k))) + 'px';
      const hush = mk('div', 'te-hush'); hush.setAttribute('aria-hidden', 'true');
      const r0 = x.K.reel({ label: '' }); r0.tabIndex = -1; r0.disabled = true; hush.appendChild(r0); scr.dune.appendChild(hush);   // 还没轮到他：话筒淡着
      x.syncDune();
    };
    const freeDune = () => { scr.dune.style.minHeight = ''; const h = scr.dune.querySelector(':scope > .te-hush'); if (h) h.remove(); };

    // 「去用一下」插进来的几处（x.hooks，teach/errand.js 给）；平常没有，什么都不做。
    // turn(这一步, x) 每一步开始以前（开场挑贝壳）；react(这一步, 结果) 他回了话以后（贝壳打开）；openq(那句) 给了 true = 下一个人那句留到东西打开以后再说（end 的 own.oq）
    const H = x.hooks || {};
    const hookReact = async r => { if (H.react && !x.dead) await H.react(turn, r, x, () => clearPane(x)); };
    const openQ = async q => { if (H.openq && await H.openq(q)) return; await showOpenQ(x, scr, q); };

    let autoOpen = false;
    while (turn && !x.dead) {
      if (H.turn) { await H.turn(turn, x, () => { scr.sky.innerHTML = ''; clearPane(x); }); if (x.dead) break; }
      turnsEl.at(Math.min(total - 1, Math.max(0, prior.length + turn.n - 1)));
      mouthSlowNext = false;
      scr.sky.innerHTML = '';
      holdDune();

      if (turn.say) {
        if (x.mode.deaf || step.text) showDeafLine(turn.say);
        mouth.hide(x.mode.deaf);
        await playDialogLine(turn.say, false);
        if (x.dead) break;
      } else {
        mouth.hide(true);
      }

      // 只有岛民说，听完就往下走
      if (turn.kind === 'rest') {
        await x.wait(450);
        const r = D.go();
        answered(r);
        await playReacts(r.react);
        await hookReact(r);
        if (r.openq) await openQ(r.openq);
        turn = D.turn();
        continue;
      }

      // 听了挑三张卡（use 对话里的 pick 步）
      if (turn.kind === 'pick') {
        freeDune();
        scr.dune.appendChild(x.K.title(x.t('card')));
        const cards = (turn.pick && turn.pick.cards) || [];
        await new Promise(resolve => {
          let settled = false;
          const tags = cards.map((c, idx) => {
            const label = x.mean.of(c.id) || c.t || c.id;
            const tg = x.K.tag({
              t: label, hole: 'left', pic: picEl(c.id),
              onTap: async () => {
                if (settled || x.dead) return;
                const r = D.pick(idx);
                if (r.ok) {
                  settled = true;
                  answered(r);
                  tg.tick(true);
                  x.st.monster(x.monId(), 'hop');
                  await x.beat('tap');
                  if (x.dead) return;
                  await playReacts(r.react);
                  await hookReact(r);
                  if (r.openq) await openQ(r.openq);
                  resolve();
                } else {
                  tg.fell(true);
                  tg.disabled = true;
                  // 挑错了：岛民照错的做（念出他挑的那个，写下来），再问一遍，马上能改
                  const wd = r.did && x.C.word(r.did);
                  if (wd && wd.t && !x.fast && !x.mode.deaf) await x.say({ id: r.did, t: wd.t, v: wd.t }, { who });
                  if (H.did) await H.did(r.did, turn);
                  if (r.again) await playDialogLine(r.again, true);
                }
              },
            });
            tg.style.width = '100%';
            return tg;
          });
          const wrap = mk('div', 'te-choices');
          tags.forEach(tg => wrap.appendChild(tg));
          scr.dune.appendChild(wrap);
          x.syncDune();
          x.view('talk-pick');
          x.waiting('pick');
          const rightId = x.C.get(step.talk).nodes[turn.node].pick.right;
          const rightIdx = cards.findIndex(c => c.id === rightId);
          const wrongIdx = cards.findIndex(c => c.id !== rightId);
          x.setTap({
            'right!': () => tags[rightIdx >= 0 ? rightIdx : 0].click(),
            'wrong!': () => tags[wrongIdx >= 0 ? wrongIdx : 0].click(),
            opt: i => tags[i] && tags[i].click(),
            left: () => x.quiet(),
          });
        });
        turn = D.turn();
        continue;
      }

      // 不能说 / 自听模式：三句里挑一句
      if (step.by === 'tap' || x.mode.mute || x.mode.self) {
        freeDune();
        const wishTxt = turn.wish ? (x.mean.of(turn.wish) || '') : '';
        if (wishTxt) scr.dune.appendChild(x.K.tag({ t: wishTxt, small: x.t('wish'), hole: 'left', big: true }));
        scr.dune.appendChild(x.K.title(x.t('choose')));
        const cards = D.cards() || [];
        await new Promise(resolve => {
          let settled = false;
          const strips = cards.map((c, idx) => x.K.strip({
            t: c.t, wide: true, dye: x.lookOf(idx).dye,
            say: () => x.say({ id: c.id, t: c.t, v: c.t }),
            onTap: async () => {
              if (settled || x.dead) return;
              const r = D.pick(idx);
              if (r.ok) {
                settled = true;
                answered(r);
                x.st.monster(x.monId(), 'hop');
                await x.beat('tap');
                if (x.dead) return;
                await playReacts(r.react);
                await hookReact(r);
                if (r.openq) await openQ(r.openq);
                resolve();
              } else {
                strips[idx].style.opacity = '0.45';
                if (r.again) await playDialogLine(r.again, true);
              }
            },
          }));
          strips.forEach(s => scr.dune.appendChild(s));
          x.syncDune();
          x.view('talk-tap');
          x.waiting('pick');
          // 找出对的那一句（供测试 tap('right!') 用）
          const optsNow = D.opts(), waysNow = D.ways();
          const rightIdx = cards.findIndex(c => /^(clear|near)$/.test(x.match.judge([c.t], waysNow, optsNow).band));
          const wrongIdx = cards.findIndex((_, i) => i !== rightIdx);
          x.setTap({
            'right!': () => hit(strips[rightIdx >= 0 ? rightIdx : 0]),
            'wrong!': () => hit(strips[wrongIdx >= 0 ? wrongIdx : 0]),
            opt: i => hit(strips[i]),
            left: () => x.quiet(),
          });
        });
        turn = D.turn();
        continue;
      }

      // 正常语音对话：岛民说完，话筒自己打开！
      const wishTxt = turn.wish ? (x.mean.of(turn.wish) || '') : '';
      const wishTag = x.K.tag({ t: wishTxt || x.t('mic.turn'), small: wishTxt ? x.t('wish') : undefined, hole: 'left', big: true });
      const banner = makeBanner(x, '');
      const modelsBox = mk('div');
      modelsBox.style.cssText = 'display:flex;flex-direction:column;gap:8px;width:100%;';
      modelsBox.hidden = true;

      const reel = x.K.reel({ label: x.t('mic.turn'), onTap: () => reel._onTap && reel._onTap() });
      const leftSide = x.K.side({ icon: 'hush', t: x.t('quiet'), onTap: () => x.quiet() });
      const rightSide = x.K.side({ icon: turn.open ? 'eye' : 'slow', t: turn.open ? x.t('hint') : x.t('slow') });
      const hand = x.K.hand({ left: leftSide, reel, right: rightSide, say: x.t('mic.turn') });
      freeDune();
      scr.dune.append(banner, wishTag, modelsBox, hand);
      x.syncDune();

      let fell = false;
      const th = x.K.thread(reel, () => (fell ? lineFell(x, reel) : lineHold(x, who)), { mode: 'plain', sag: 10 });
      const line = m => { fell = m === 'curl'; th.mode(m); };

      await new Promise(resolve => {
        let settled = false, busy = false, missedOnce = false, shownModels = false, empty = x.noText ? 1 : 0;   // 上一句也一个字都没听写出来：这一句空一次就给选，不让人每句白说两遍
        const doneTurn = async (r, txt) => {
          if (settled) return;
          settled = true;
          th.remove();
          answered(r);
          if (!r.let) x.st.monster(x.monId(), 'hop');
          // 写出听到的那句，停一拍，岛民再接话（以前话音刚落就接，或者直接跳到下一句）
          const said = String(r.said || '').trim();
          banner.hidden = true;
          if (!r.let) await x.beat(r.band === 'near' ? 'near' : 'talk', { reel, hand, text: r.band === 'near' ? x.t('near') : txt || (said ? '“' + said.slice(0, 60) + '”' : '') });
          if (x.dead) return;
          await playReacts(r.react);
          await hookReact(r);
          if (r.openq) await openQ(r.openq);
          resolve();
        };

        const renderModels = (list, choose) => {
          if (!list || !list.length) return;
          shownModels = true;
          line('curl');
          modelsBox.innerHTML = '';
          modelsBox.hidden = false;
          wishTag.hidden = true;
          modelsBox.appendChild(x.K.title(x.t(choose ? 'choose' : 'models')));
          const strips = list.map((c, idx) => {
            const sub = choose ? '' : x.mean.show(c.id, x.own) || '';
            const stEl = x.K.strip({
              t: c.t, sub, wide: true, small: true, dye: x.lookOf(idx).dye,
              say: () => x.say({ id: c.id, t: c.t, v: c.t }),
              onTap: async () => {
                if (settled || x.dead) return;
                const r = D.pick(idx);
                if (r.ok) await doneTurn(r);
                else stEl.style.opacity = '0.45';
              },
            });
            modelsBox.appendChild(stEl);
            return stEl;
          });
          const skip = () => { if (!settled && !busy && !x.dead) doneTurn(D.skip()); };
          if (choose) modelsBox.appendChild(x.K.plain({ t: x.t('skip.line'), onTap: skip }));
          hand.say(x.t(choose ? 'mic.retry' : 'mic.read'));
          x.syncDune();
          x.view('talk-models');
          x.setTap({
            mic: () => doListen(),
            'right!': () => hit(choose ? strips.find((_, i) => /^(clear|near)$/.test(x.match.judge([list[i].t], D.ways(), D.opts()).band)) : strips[0]),
            skip: choose ? skip : null,
            opt: i => hit(strips[i]),
            left: () => x.quiet(),
            right: () => rightSide.click(),
          });
        };

        const syncRight = () => {
          if (missedOnce || turn.open) {
            rightSide.set({
              icon: 'eye', t: x.t('hint'),
              onTap: () => { if (!settled && !x.dead) renderModels(D.show()); },
            });
          } else {
            rightSide.set({
              icon: 'slow', t: x.t('slow'),
              onTap: () => { if (!settled && !x.dead && turn.say) { D.again(true); playDialogLine(turn.say, true); } },
            });
          }
        };
        syncRight();

        const doListen = async () => {
          if (settled || x.dead) return;
          if (busy) { x.stopListen(); return; }
          const ears = x.ears();
          if (ears.kind === 'none') { x.onMicRefused(); return; }
          if (ears.kind === 'self') {
            renderModels(D.show());
            return;
          }
          busy = true;
          x.view('talk-listen');
          x.waiting('mic');
          line('voice');
          reel.state('listen', x.t('mic.stop'));
          hand.say(shownModels ? x.t('mic.read') : x.t('mic.turn'));
          const loudOnly = ears.kind === 'level';
          const ways = D.ways();
          const expected = (ways[0] && ways[0].t) || '';
          const rec = await x.listen({
            loudOnly, live: loudOnly ? null : D.live(), full: loudOnly ? null : D.live(), ways, reel, expected, step,
          });
          busy = false;
          if (settled || x.dead) return;
          reel.state('ready', x.t('mic.turn'));
          line(shownModels ? 'curl' : 'plain');

          if (rec.stopped || rec.fail === 'stop') {
            hand.say(x.t('mic.retry'));
            x.waiting('mic');
            return;
          }
          if (rec.fail === 'mic') { x.onMicRefused(); return; }
          // 音量不能代替回答。只有自己选中的那句才记点选。
          if (!(rec.alts || []).some(a => String(a || '').trim())) {
            if (rec.fail === 'engine' || rec.fail === 'mute' || ++empty >= 2) {
              x.noText = true;
              banner.text(x.t(rec.fail || rec.loud ? 'eng' : 'sorry'));
              banner.hidden = false;
              D.show();
              renderModels(D.cards(), true);
            } else {
              hand.say(x.t('sorry'));
              x.view('talk-retry');
              x.waiting('mic');
            }
            return;
          }
          empty = 0; x.noText = false;
          x.markVoice(rec);
          const r = D.hear(rec.alts || []);
          // 随时说「Sorry? / 慢一点」→ 岛民立刻慢一点重说，不算错！
          if (r.ask) {
            banner.hidden = true;
            if (r.again) await playDialogLine(r.again, true);
            if (!settled && !x.dead && autoOpen && !x.fast) doListen();
            return;
          }
          if (r.ok) {
            await doneTurn(Object.assign({ said: r.heard || (rec.alts || [])[0] }, r));
            return;
          }
          missedOnce = true;
          syncRight();
          if (r.show) {
            if (r.rude) { banner.text(x.t('rude')); banner.hidden = false; }
            else if (r.heard) { banner.text(x.t('heard') + ' “' + r.heard + '”'); banner.hidden = false; }
            renderModels(r.show);
            return;
          }
          if (r.band === 'other') {
            banner.text(r.rude ? x.t('rude') : (x.t('heard') + ' “' + r.heard + '” · ' + hereText(x) + ' ' + wishTxt));
            banner.hidden = false;
            hand.say(x.t('mic.tap'));
            x.syncDune();
          } else {
            banner.text(x.t('sorry'));
            banner.hidden = false;
            hand.say(x.t('sorry'));
            x.syncDune();
            if (r.again) await playDialogLine(r.again, true);
            if (!settled && !x.dead && autoOpen && !x.fast) doListen();
          }
          x.view('talk-retry');
          x.waiting('mic');
        };

        reel._onTap = doListen;
        x.view('talk-ready');
        x.waiting('mic');
        x.setTap({
          mic: () => doListen(),
          'right!': () => doListen(),
          'wrong!': () => doListen(),
          left: () => x.quiet(),
          right: () => rightSide.click(),
        });

        // 岛民说完，话筒自己打开（§4；测试 fast 模式下等脚本点 mic 或自动走）
        autoOpen = !!(x.autoMic && !x.mode.mute && !x.fast && !turn.open);
        if (autoOpen) doListen();
      });

      turn = D.turn();
    }

    const res = D.result(prior);
    if (island) delete state.chat;
    return {
      turns: res.turns, ok: res.pass, tapped: res.tap,
      left: res.left, slots: res.slots, openq: res.openq,
    };
  }

  // 「去用一下」最后一句：下一节的人远远问一句你还不会的话（明天教你答）
  // 下一个人问的那句挂成风筝：中文、日文课带上读音（拼音 / 假名）——那句还没教，字多半不认识（日本人看「哪」也不认识）。
  // 读音在对话那句的 p 里（[字, 编号, 读音]）；拼起来和整句对不上就照旧只写字
  function openKite(q) {
    const o = { t: q.t };
    const p = Array.isArray(q.p) ? q.p : null;
    if (p && p.some(r => r[2]) && p.map(r => String(r[0])).join('').replace(/\s+/g, '') === String(q.t).replace(/\s+/g, '')) o.parts = p.map(r => ({ t: String(r[0]), r: r[2] != null ? String(r[2]) : '' }));
    return o;
  }
  async function showOpenQ(x, scr, openq) {
    if (!openq || x.dead) return;
    scr.sky.innerHTML = '';
    scr.dune.innerHTML = '';
    const who = openq.who || x.lessonWho();
    x.st.person(who, 'wave', { side: 'front' });
    const k = x.K.kite(Object.assign(openKite(openq), { fill: 0, dye: 'plum', pat: 'waves', tilt: 2 }));
    const m = x.K.tag({ t: x.mean.show(openq.id, x.own) || openq.g || '', small: x.t('end.next') });
    scr.sky.append(k, m);
    x.syncDune();
    if (!x.mode.deaf && !x.fast) await x.sayLine(openq, { who });
    await x.wait(x.fast ? 0 : 600);
  }

  /* ==================== 12. 收尾（end） ==================== */
  // 「去用一下」东西打开的那一下（teach/errand.js 的 react / end 叫）：说话那一块当场收掉——沙丘里的「你想说」、线轮、话筒、按钮，
  // 嘴边的小喇叭——沙丘交出去放打开的东西自己的那一句。天上那串风筝（这座岛的课）留着。返回沙丘里面那一层（.te-in），没有 → null
  function clearPane(x) {
    if (!x || x.dead || !x.K_root) return null;
    x.K_root.querySelectorAll('.te-mouth').forEach(n => { n.hidden = true; });
    const all = x.K_root.querySelectorAll('.te-scr'), s = all[all.length - 1], d = s && s.querySelector('.te-dune > .te-in');
    if (!d) return null;
    d.innerHTML = '';
    d.style.minHeight = '';
    x.syncDune();
    return d;
  }

  async function end(x, step) {
    const sum = step.sum || {};
    const kind = sum.kind || (x.job && x.job.kind) || 'lesson';
    if (x.job && x.job.probe) return { go: 'home' };
    // 「去用一下」（teach/errand.js）：东西打开、写什么、两个按钮由它给；开场接着往下演时（skip）不出这一页
    // 第二个参数：东西打开的那一下把说话那一块收掉（clearPane），不然最后一句的「你想说」和话筒一直留到这一页出来
    const own = kind === 'use' && x.hooks && x.hooks.end ? await x.hooks.end(sum, () => clearPane(x), x) : null;
    if (own && own.skip) return { go: own.skip };
    x.micOff();   // 话说完了：话筒马上关（平时说完还多开 15 秒，iPhone 上那个橙点一直亮着，像还在听）
    const scr = x.screen({ sand: true, grass: false });
    const who = (x.job && x.job.who) || x.lessonWho();
    const les = sum.lesson ? x.C.lesson(sum.lesson) : null;
    const useWho = les && les.use && x.C.get(les.use) ? x.C.get(les.use).who : who;

    x.st.place(x.placeOf(useWho));
    // 去用一下：那个人高兴地看着你（风筝飞成一串，不挡脸）；别的收尾：自己的背影看着满天的风筝
    const toUse = kind === 'use';
    if (toUse) x.st.person(useWho, 'happy', { side: 'front' });
    else x.st.player(x.playerLook(), 'back', { state: 'happy' });
    x.st.monster(x.monId(), 'hop', { side: toUse ? 'left' : 'right' });

    // 收尾天上的风筝堆（最多 6 只）
    const ids = (sum.new && sum.new.length) ? sum.new : (sum.up && sum.up.length ? sum.up : (les ? les.items : x.C.order.slice(0, 4)));
    const stackList = ids.slice(0, 6).map((id, i) => {
      // 空格还没有他自己的词（没问过他说什么语言）：把例句里的那个词放进去，不留一个空框
      let kd = x.kiteData(id, { fillOwn: true, fill: 1 });
      if (kd.parts && kd.parts.some(p => p.empty)) kd = exampleKite(x, id, kd);
      const lk = x.lookOf(id, i);
      // 手机上天空矮：六只叠下来会互相盖住字、掉到下面去，日语那一行罗马字先不写（平板照写）
      const v = x.K.view();
      return Object.assign(kd, { dye: lk.dye, pat: lk.pat, fill: 1, size: 'small' }, Math.min(v.w, v.h) <= 500 ? { romaji: false } : null);
    });
    if (stackList.length && toUse) {
      x.K_root.appendChild(x.K.string(stackList.map(k => ({ dye: k.dye, pat: k.pat, on: true })), { from: [.08, .15], to: [.90, .09], size: 44, back: true, top: true }));
    } else if (stackList.length) {
      const stEl = x.K.stack(stackList, { stand: true });   // 左下角留给自己
      scr.sky.appendChild(stEl);
    }
    // 下一个人问的那句（「去用一下」把它留到东西打开以后）：挂在天上，念一遍，写着明天教你答
    if (own && own.oq) {
      const q = own.oq;
      scr.sky.append(x.K.kite(Object.assign(openKite(q), { fill: 0, dye: 'plum', pat: 'waves', tilt: 2, size: 'mid' })), x.K.tag({ t: x.mean.show(q.id, x.own) || q.g || '', small: q.small || x.t('end.next') }));
      if (!x.mode.deaf && !x.fast) x.sayLine(q, { who: q.who || useWho });
    }

    // 如果是「去用一下」并且有打开的东西，演打开画面
    if (kind === 'use' && !(own && own.review) && les && les.errand && les.errand.change && les.errand.change.thing) {
      x.st.open(les.errand.change.thing, { instant: x.fast });
    }

    // 按收尾类型写标题和按钮（绝不说「没过 / 失败」！）
    let headTxt = '', subTxt = '', primary = null, secondaries = [];
    const whoLabel = x.whoName(useWho);

    if (kind === 'island') {
      const tk = sum.talk || {};
      if (tk.pass) {
        headTxt = tk.tap ? x.t('end.taps') : x.t('end.all', { who: x.whoName(who) });
        primary = { t: x.t('end.done'), go: 'home' };
      } else {
        const miss = (tk.miss && tk.miss.length) ? tk.miss : (x.lastTalkLeft || []).map(l => l.you).filter(Boolean);
        const nLeft = Math.max(1, miss.length || ((x.lastTalkLeft || []).length) || 2);
        headTxt = x.t('left', { n: nLeft });
        // 亮出还差的那两三句（点一下可听）
        const missWrap = mk('div');
        missWrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;width:100%;';
        const showLines = (x.lastTalkLeft && x.lastTalkLeft.length)
          ? x.lastTalkLeft.slice(0, 3).map(l => ({ id: l.you, t: (l.show && l.show[0] && l.show[0].t) || (x.entry(l.you) && x.entry(l.you).t) || '' }))
          : miss.slice(0, 3).map(id => ({ id, t: (x.entry(id) && x.entry(id).t) || '' }));
        showLines.forEach((ml, i) => {
          if (!ml.t) return;
          missWrap.appendChild(x.K.strip({
            t: x.fillText(ml.t, ml.id), sub: x.mean.show(ml.id, x.own) || '',
            wide: true, small: true, dye: x.lookOf(ml.id, i).dye,
            say: () => x.say({ id: ml.id, t: x.fillText(ml.t, ml.id), v: x.fillText(ml.t, ml.id) }),
          }));
        });
        if (missWrap.children.length) scr.dune.appendChild(missWrap);
        primary = { t: x.t('left.fix'), go: 'fix', miss };
        secondaries.push({ t: x.t('left.now'), go: 'retry' });
        secondaries.push({ t: x.t('left.tom'), go: 'home' });
      }
    } else if (kind === 'again') {
      headTxt = x.t('end.stamp');
      primary = { t: x.t('end.done'), go: 'home' };
    } else if (kind === 'back') {
      headTxt = x.t('end.back', { n: sum.right || 0 });
      primary = { t: x.t('go'), go: 'more' };
      secondaries.push({ t: x.t('end.done'), go: 'home' });
    } else if (kind === 'use') {
      headTxt = x.t('end.got', { who: whoLabel });
      primary = { t: x.t('end.done'), go: 'home' };
      if (own) { headTxt = own.head || headTxt; subTxt = own.sub || ''; primary = own.primary || primary; secondaries = own.more || []; }
    } else if (kind === 'fix') {
      headTxt = x.t('left.ok');
      primary = x.canRetryIsland ? { t: x.t('left.now'), go: 'retry' } : { t: x.t('end.done'), go: 'home' };
      if (x.canRetryIsland) secondaries.push({ t: x.t('left.tom'), go: 'home' });
    } else {
      // 普通一节课 / 半节课
      const canTxt = sum.lesson ? (x.mean.can(sum.lesson) || '') : '';
      headTxt = sum.part === 'a' ? x.t('end.half') : (canTxt || x.t('end.done'));
      // 新变成「会说」的：一两个就把它写出来（以前只写「1 个现在是你的了」，看不出是哪个），多了写几个
      if (sum.up && sum.up.length) {
        const say = sum.up.length < 3 ? sum.up.map(id => x.textOf(id)).filter(s => s && s.length < 26 && !/[{}]/.test(s)) : [];
        subTxt = say.length === sum.up.length && say.join('').length < 34 ? x.t('end.mine1', { w: say.join(' / ') }) : x.t('end.mine', { n: sum.up.length });
      }
      // 上半节去过了，下半节不再派同一个差事。博士有一段新对话。
      const done = sum.part === 'b' && les && x.know.data().done[les.id];
      const hasUse = !!(les && les.use && x.C.get(les.use) && (!done || done.u == null || les.errand?.change?.in === 'partner'));
      if (hasUse) {
        const intro = /^0\.[12]$/.test(sum.lesson) && root.EchoTeach && root.EchoTeach.tell;
        primary = { t: intro ? root.EchoTeach.tell(sum.lesson, useWho) : x.t('end.talk', { who: whoLabel }), go: 'use' };
        if (sum.part === 'a') secondaries.push({ t: x.t('go'), go: 'more' });
        secondaries.push({ t: x.t('end.not'), go: 'home' });
      } else {
        primary = sum.part === 'a' ? { t: x.t('go'), go: 'more' } : { t: x.t('end.done'), go: 'home' };
        if (sum.part === 'a') secondaries.push({ t: x.t('end.done'), go: 'home' });
      }
    }

    scr.dune.insertBefore(x.K.title(headTxt), scr.dune.firstChild);
    if (subTxt) scr.dune.appendChild(x.K.note(subTxt));

    // 话筒权限被拒过一次：收尾告诉他在哪儿打开（只说一次）
    if (x.micRefusedThisRun) {
      scr.dune.appendChild(x.K.note(x.t('nomic.where')));
    }

    return new Promise(resolve => {
      let done = false;
      const choose = action => {
        if (done || x.dead) return;
        done = true;
        resolve(action);
      };

      // 没有本机识别、还没登录（第 1 节上完给一张卡，§2）
      if (x.mode.self && !x.signedIn()) {
        const card = x.K.tag({ t: x.t('sign'), hole: 'left' });
        card.style.width = '100%';
        const signRow = x.K.row([
          x.K.chip({ t: x.t('sign.in'), icon: 'me', onTap: () => choose({ go: 'sign' }) }),
          x.K.plain({ t: x.t('later'), onTap: () => { card.hidden = true; signRow.hidden = true; x.syncDune(); } }),
        ]);
        scr.dune.append(card, signRow);
      }

      // 第一天录音回放（第 3 天 / 第 5 节 / 大聊天以后，§3.1）
      if (x.offerDay1) {
        const dRow = x.K.row([
          x.K.chip({ t: x.t('day1'), icon: 'play', onTap: () => x.playDay1() }),
          x.K.plain({ t: x.t('no'), onTap: () => { dRow.hidden = true; x.syncDune(); } }),
        ]);
        scr.dune.appendChild(dRow);
      }

      const goBtn = x.K.go({
        t: primary.t,
        onTap: () => choose(primary),
      });
      scr.dune.appendChild(goBtn);

      if (secondaries.length) {
        const secBtns = secondaries.map(s => x.K.plain({ t: s.t, onTap: () => choose(s) }));
        scr.dune.appendChild(x.K.row(secBtns));
      }
      x.syncDune();
      x.view('end');
      x.waiting('go');
      x.setTap({
        go: () => goBtn.click(),
        'right!': () => goBtn.click(),
        'wrong!': () => (secondaries[0] ? choose(secondaries[0]) : goBtn.click()),
        opt: i => (i === 0 ? goBtn.click() : secondaries[i - 1] && choose(secondaries[i - 1])),
      });
    });
  }

  /* ==================== 13. 现在不方便（quiet） ==================== */
  function quiet(x, onChange) {
    const m = Object.assign({ mute: false, deaf: false }, x.mode);
    const sh = x.K.sheet({
      title: x.t('q.h'),
      closeLabel: x.t('x'),
      rows: [
        {
          icon: 'nomic', t: x.t('q.talk'), sub: x.t('q.talk.s'), on: m.mute,
          onTap: tg => { m.mute = !m.mute; tg.tick(m.mute); onChange(Object.assign({}, m)); },
        },
        {
          icon: 'noear', t: x.t('q.ear'), sub: x.t('q.ear.s'), on: m.deaf,
          onTap: tg => { m.deaf = !m.deaf; tg.tick(m.deaf); onChange(Object.assign({}, m)); },
        },
      ],
      go: { t: x.t('q.none'), onTap: () => { m.mute = false; m.deaf = false; onChange(Object.assign({}, m)); } },
      note: x.t('q.note'),
      onClose: () => x.onSheetClosed(),
    });
    return sh;
  }

  return { goal, meet, ear, say, swap, build, reply, look, pair, letters, talk, end, ask, quiet, picEl };
});
