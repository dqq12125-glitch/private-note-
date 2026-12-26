// 回声岛 · 上课画面的零件（window.TeachKite）：风筝、红线、牌子、纸条、词块、线轮（话筒）、布按钮，还有会动的四件事。
// 长什么样照 tools/teach/DESIGN.md，样式在 teach/teach.css（全在 .te 底下，漏不到老画面里）。只管画和动，不管出题、对错、声音。
//
// ==================== 接口（先写定，别的文件照它接）====================
// const K = TeachKite.mount(root, { lang, mean, reduced, romaji, zoom })
//     root 全屏的空容器（自己要有大小）。lang 要学的语言 en|es|ja|zh；mean 学的人的语言（七种之一）；reduced 减少动态效果（不给看系统）；
//     romaji：(读音, 这一块) => 罗马字，不给就用 EchoLang 日语的。会给 root 加 class「te」，放两层画线的 <canvas>，大小变了自己重排
// K.ready   Promise：字体好了（没好以前也能画，好了自己重量一次）
// 所有零件：K.什么({…}) → 一个 DOM 元素，方法直接挂在元素上；放进页面自己会画好纸。onTap 都是点一下；label 给读屏用。要学的字自动带 lang=
//
// 【版面】 K.screen({ sand, grass, onClose, closeLabel }) → { el, bar, mid, sky, dune, duneWrap, x }   一屏的架子，已经放进 root：
//              bar 顶栏（x 关闭按钮、mid 中间放进度）、sky 天（放风筝和牌子，竖着排、居中）、dune 沙丘（放拇指要用的，里面就是内容那一栏）。横屏时左天右沙
//              sand：true 沙和草我来画 | false 透明（TeachStage 已经画了沙）。screen 再叫一次 = 换一屏（老的收走，线也收走）
//          K.view() → { wide 横屏, k 大小倍数（平板 1.5）, w, h, sky:{x,y,w,h}, dune:{x,y,w,h} }   页面像素，给 TeachStage 摆人用
//          层次（z-index）：0 TeachStage｜1 后面的线｜4 沙｜6 前面的线｜7 天｜8 沙丘上的东西｜9 顶栏｜12 小喇叭｜20 小字条｜30 盖上来的小页
//
// 【风筝】 K.kite(o) → el      o 可以直接是课文里的一条（t seg r），再加下面这些：
//     t 整句；seg + r 字块和读音（日语假名、中文拼音：自己分到每个汉字头上）；或者 parts: [字 | { t, r, rm 罗马字, slot 可以换的词（黄补丁）, empty 空补丁, hi 上底色, br 这块后面换行 }]
//     lang（默认 K 的 lang）  romaji: false 不要罗马字那一行  ruby: false 不标音  sub 风筝上小字写的意思
//     dye sea|leaf|fire|plum|night|sun  pat arcs|waves|rays  fill 0–1 染到哪儿（0 没碰过、1/3 听过、2/3 听懂、1 说出来）
//     hint：不给 = 全字；1 = 只露第一个字母；2 = 一个字都不露（铅笔虚线，长短和字一样）。icon:'spk' = 不写字，只画一个小喇叭
//     size 'big'（平常）| 'mid' | 'small'；w、h 最大多宽多高（不给照屏幕算）；tilt 斜几度；ribs: false 不要两边的飘带；onTap
//   el.dye(0–1, ms) 染到哪儿      el.ink(i | [i…] | 'all') 第几块的字显出来（i = seg / parts 的第几个）      el.hint(h) 换提示
//   el.set(o) 换内容（别的照旧）   el.lift() 抬一下        el.words 有几块
// K.mini({ dye, pat, on, size }) 小风筝（on 上了色没有）   K.look(i) → { dye, pat } 第几个回声长什么样（0–5 六种不重样，往后接着排）
// K.train([{ dye, pat, on }], { now, label }) 顶上那一排六只    el.on(i, true) 染满    el.now(i) 轮到第几个（那只大一点）
// K.turns(n, { now, label }) 对话走到第几句的小珠子              el.at(i)
// K.string([{ dye, pat, on }], { from:[x,y], to:[x,y], size, back, low }) 天上一串小风筝（x y 是 root 的 0–1），线自己连好   el.kites、el.threads   low：竖屏时沙丘上沿比这个数还高就先收起来
// K.stack([风筝的 o…], { w, h, stand }) 收尾：2–6 只大小不一的风筝错开摆、一根线串起来                                        el.kites、el.threads
//
// 【纸】 K.tag({ t, small 上面一行小字, hole:'top'|'left', big, pic 图的地址或元素, say 右边的小喇叭（函数）, tick, tilt, onTap }) 牛皮纸牌：他自己的语言
//            el.text(字)  el.tick(true)  el.fell(true) 躺在沙上的样子  el.say(函数)
//        K.strip({ t / seg r / parts, sub 意思, dye, say, onTap, small }) 白纸条：要学的话（示范、选项）
//        K.choices([{ t, pic, small }], { onPick(i, el) }) 一根红线上挂着几块牌子，挑一块   el.tags  el.lock(true)  el.wrong(i, 点它念什么)  el.right(i)
//        K.rod({ seg, r, mix: [先后], dye, onTile(i, 放上去了没有), onChange([…]), onFull([…]) }) 词块往杆子上挂：点一下挂上、再点一下拿回来、也能拖
//            el.order() 现在挂着的先后  el.clear() 都解下来  el.lock(true)  el.fix([对的先后]) → Promise 自己挪到对的位置
//        K.lines([{ t / seg r, sub, face 头像地址, me 是不是他自己, name }]) 「目标」那一页的几句话    el.now(i) 念到第几句
// 【按钮】 K.go({ t, sub, icon, onTap }) 布按钮   K.plain({ t, icon, onTap }) 划线的字   K.side({ t, icon, onTap }) 话筒旁边的图标加字（没有框）
//        K.chip({ t, icon, face, onTap }) 小纸片按钮（两个人的声音）   K.row([…], { even }) 排成一行   K.say(字) 线轮底下那一行，也会念给读屏听
//        K.title(字) 沙丘上的一句话   K.note(字) 小一点的
// 【线轮】 K.reel({ onTap, label, size, bare }) → el    el.state(什么, 读屏的字)：'ready' 等你点 | 'start' 正在打开 | 'listen' 在听（中间变黄）| 'think' 在想 | 'off' 用不了 | 'tap' 现在用点的
//        K.hand({ left, reel, right, say }) 左边、线轮、右边、底下一行字，摆好   el.say(字)
//        K.level(0–1) 这一刻他的声音多大（每次量到都叫，多密都行；停了自己落下去）—— 线抖、线轮转、风筝颤都看它
//        K.level(0–1, 'they') 岛民的声音；没有音量就 K.talk(true) / K.talk(false)，自己照着说话的节奏动
// 【红线】 K.thread(a, b, { mode, bow, sag, amp, w, back, flags }) → T     T.mode(什么, ms)  T.set({…})  T.hide(true)  T.remove()
//        a、b：元素（风筝 = 底下的结，牌子 = 洞眼，线轮 = 顶上，别的 = 中间）| [元素, 't'|'b'|'l'|'r'|'c', dx, dy] | { x, y } 页面像素 | { fx, fy } root 的 0–1 | 函数 → { x, y }
//        mode：plain 绷着 | voice 他的声音往上跑 | hear 岛民的声音往下来 | slack 松了 | curl 掉在沙上打卷。back: true 画在人后面；flags: n 挂几面小旗
//        跟着会动的东西走（用 K.move 动的、四件事里动的都算）；没有东西在动时整个停下来，不占电
// 【小喇叭】 K.mouth({ at, label, onTap, side }) 挂在岛民嘴边（at 同红线的点）  el.talk(true) 三道声音弧  el.place(at)  el.hide(true)
// 【盖上来的】 K.toast(字, { icon, ms, act, onTap }) 一行小字条   K.sheet({ title, rows: [{ icon, t, sub, on, onTap }], go, note, onClose }) → { el, close() }（现在不方便）
//
// 【会动的四件事】 都返回 Promise（演完 / 被跳过都算完）；演的时候点一下屏幕就跳到结尾；reduced 时不飞不晃，0.2 秒淡入
//   K.fx.back({ kite, tag, train, i, from, thread })        一个回声回来了：风筝从海上翻着飞来，线绷紧，牌子落到位，颜色往上染，train 的第 i 只也满
//   K.fx.nope({ choices, wrong, right, kite, then })        不是这个：wrong 的线松了、躺到沙上；right 自己解开飞上去系到风筝上、打勾；then 是最后淡进来的元素
//   K.fx.yes({ choices, right, kite, then })                就是这个：牌子直接飞上去系好
//   K.fx.heard({ kite, reel, full })                        听到了：剩下的字都显出来、颜色到 full（默认 1）、风筝抬一下
//   K.fx.open({ string, rope:[a,b], guard, next, tag, then }) 有东西打开了：风把六只吹起来、吊起绳子，守卫让开（guard 是元素或者函数），明天的风筝 next 和牌子 tag 飞来
//   K.fx.show([元素…])  一个个淡进来
// K.move(el, { x, y, r, s, o }, { ms, ease, from }) → Promise   自己要动什么都用它（线才跟得上）    K.at(el, { x, y, r, s, o }) 直接放过去
// K.skip() 正在演的跳到结尾   K.busy 在演没有   K.touch() 东西挪了地方、线要重新对一次（大小变了会自己知道，只有位置变了才要叫）
// K.freeze(t) 停在第 t 毫秒（截图、测试用）   K.destroy() 收掉
// TeachKite.icon(名字) → <svg> 字符串；TeachKite.ICONS 有哪些：mic spk slow x hush nomic noear again eye chat walk next back ok tap globe me hand gear wind play stop pen
// TeachKite.ruby(字, 读音, 语言) → [[字, 读音或空]…]  把读音分到汉字头上
(function (root) {
  'use strict';

  // ---------- 颜色、花纹、图标（集中在一处） ----------
  const DYE = {
    sea:   ['#1b7a99', '#11556c', '#eaf5ee'],
    leaf:  ['#47903f', '#2c6428', '#eaf4d9'],
    fire:  ['#d9592a', '#9c3a17', '#fde6d3'],
    plum:  ['#85468a', '#5b2b60', '#f4e4ee'],
    night: ['#2f5590', '#1d3763', '#eaf0f6'],
    sun:   ['#eda822', '#a96f0c', '#fff0c4'],
  };
  const DYE_ORDER = ['fire', 'sea', 'leaf', 'sun', 'plum', 'night'];
  const PATS = ['arcs', 'waves', 'rays'];
  const FLAG_DYES = ['fire', 'sun', 'sea', 'leaf', 'plum'];
  const LINE = '#3b2a20';
  const BASE = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src)
    ? document.currentScript.src.replace(/[^/]*$/, '')
    : 'teach/';
  const GRAIN_URL = BASE + 'img/grain.webp';

  const ICON_PATHS = {
    mic: '<path d="M12 3.2a3.4 3.4 0 0 1 3.4 3.4v5a3.4 3.4 0 0 1-6.8 0v-5A3.4 3.4 0 0 1 12 3.2Z" fill="currentColor"/><path d="M5.8 11.2a6.2 6.2 0 0 0 12.4 0M12 17.6v3.2M8.8 20.8h6.4"/>',
    spk: '<path d="M4 9.6v4.8h3.4L12 18.4V5.6L7.4 9.6H4Z" fill="currentColor"/><path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.9 6.6a7.6 7.6 0 0 1 0 10.8"/>',
    slow: '<path d="M4 9.6v4.8h3.4L12 18.4V5.6L7.4 9.6H4Z" fill="currentColor"/><path d="M15.4 12h1.2M19.4 12h1.2"/>',
    x: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/>',
    hush: '<path d="M4.5 6.2h15v9.6h-8.2L7 19.6v-3.8H4.5Z"/><path d="M8 13.4l8-4.6"/>',
    nomic: '<path d="M12 3.2a3.4 3.4 0 0 1 3.4 3.4v5a3.4 3.4 0 0 1-6.8 0v-5A3.4 3.4 0 0 1 12 3.2Z"/><path d="M5.8 11.2a6.2 6.2 0 0 0 12.4 0M12 17.6v3.2M8.8 20.8h6.4M4 4l16 16"/>',
    noear: '<path d="M7.4 10a4.8 4.8 0 1 1 9 2.4c-.9 1.5-2.3 2-2.5 4.1-.2 2.2-1.3 3.6-3.1 3.6-1.5 0-2.6-1-2.8-2.5"/><path d="M10.2 10.2a2 2 0 1 1 3.4 1.5M4 4l16 16"/>',
    again: '<path d="M18.6 8.4A7.4 7.4 0 1 0 19.4 12.6"/><path d="M19.4 4.2v4.6h-4.6"/>',
    eye: '<path d="M2.8 12S6.2 6.2 12 6.2 21.2 12 21.2 12 17.8 17.8 12 17.8 2.8 12 2.8 12Z"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
    chat: '<path d="M3.6 5h11.6v7.8H9.4L6.4 15.6v-2.8H3.6Z"/><path d="M17.6 9h2.8v7.8h-2.2v2.8l-3-2.8H9.8"/>',
    walk: '<path d="M4 19.4c3.4-.4 3.8-3.4 6.6-4.2s4.4 1 6-1.6-1-4.8 1-8.2" stroke-dasharray="3.2 3.6"/><path d="M15.2 5.6l2.6-2.2 2.2 2.8"/>',
    next: '<path d="M9 5.5l6.5 6.5L9 18.5"/>',
    back: '<path d="M15 5.5L8.5 12l6.5 6.5"/>',
    ok: '<path d="M4.8 12.8l4.6 4.6L19.4 7.2"/>',
    tap: '<path d="M9.6 12V5.8a1.7 1.7 0 0 1 3.4 0v4.8l4.1 1c1.3.3 2 1.2 1.8 2.6l-.8 5.2H10l-3.6-4.8c-.9-1.2.7-2.6 1.9-1.6L9.6 14Z"/><path d="M6.8 6.8a5.4 5.4 0 0 1 9 0"/>',
    globe: '<circle cx="12" cy="12" r="8.4"/><path d="M3.8 12h16.4M12 3.6c3 3.2 3 13.6 0 16.8M12 3.6c-3 3.2-3 13.6 0 16.8"/>',
    me: '<circle cx="12" cy="8" r="3.6"/><path d="M5.2 19.6a6.8 6.8 0 0 1 13.6 0"/>',
    hand: '<path d="M7.5 12.5V6.6a1.3 1.3 0 0 1 2.6 0V11m0-5.4a1.3 1.3 0 0 1 2.6 0V11m0-4.4a1.3 1.3 0 0 1 2.6 0V11m0-2.8a1.3 1.3 0 0 1 2.6 0V14a6 6 0 0 1-6 6h-1.2a5.5 5.5 0 0 1-5-3.2l-1.5-3.3a1.4 1.4 0 0 1 2.4-1.3l.5.8"/>',
    gear: '<circle cx="12" cy="12" r="3.1"/><path d="M10.4 3.6h3.2l.6 2.1a6.7 6.7 0 0 1 1.7.7l1.9-1.1 2.3 2.3-1.1 1.9c.3.5.5 1.1.7 1.7l2.1.6v3.2l-2.1.6c-.2.6-.4 1.2-.7 1.7l1.1 1.9-2.3 2.3-1.9-1.1c-.5.3-1.1.5-1.7.7l-.6 2.1h-3.2l-.6-2.1a6.7 6.7 0 0 1-1.7-.7l-1.9 1.1-2.3-2.3 1.1-1.9a6.7 6.7 0 0 1-.7-1.7l-2.1-.6v-3.2l2.1-.6c.2-.6.4-1.2.7-1.7L4.3 7.6l2.3-2.3 1.9 1.1c.5-.3 1.1-.5 1.7-.7Z"/>',
    wind: '<path d="M3.5 9.2h11a2.6 2.6 0 1 0-2.4-3.6M3.5 13.2h14.5a2.4 2.4 0 1 1-2.2 3.4M3.5 17.2h7.6a2 2 0 1 1-1.8 2.8"/>',
    play: '<path d="M7.2 5.4l11.6 6.6-11.6 6.6Z" fill="currentColor"/>',
    stop: '<rect x="6.2" y="6.2" width="11.6" height="11.6" rx="2.4" fill="currentColor"/>',
    pen: '<path d="M15.4 4.8l3.8 3.8L8.8 19H5v-3.8Z"/><path d="M13.2 7l3.8 3.8"/>',
  };
  const ICONS = Object.keys(ICON_PATHS);

  function icon(name, sw) {
    const p = ICON_PATHS[name];
    if (!p) return '';
    return '<svg class="te-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2.2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  function look(i) {
    const n = (((i | 0) % 18) + 18) % 18;
    return { dye: DYE_ORDER[n % 6], pat: PATS[((n % 3) + Math.floor(n / 6)) % 3] };
  }

  // ---------- 文字工具：转义、振假名 / 拼音、罗马字 ----------
  const f1 = n => Math.round(n * 10) / 10;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const RE_HAN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff〇々〆]/;
  const RE_KANA = /[ぁ-ゖァ-ヶー]/;
  const RE_PUNCT = /^[\s\u3000.,!?;:'"()[\]{}…—–\-¡¿、。，．！？「」『』（）【】・〜～]+$/;
  const toHira = s => String(s || '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

  // 把读音分到汉字头上：[[字, 读音或空]…]
  function ruby(text, reading, lang) {
    const t = String(text == null ? '' : text);
    const r = String(reading == null ? '' : reading).trim();
    if (!t) return [];
    const l = String(lang || '').toLowerCase();
    if (!r || r === t || /\{[^}]+\}/.test(t) || /\{[^}]+\}/.test(r)) return [[t, '']];
    if (l.startsWith('zh')) {
      const syls = r.split(/\s+/).filter(Boolean);
      const chars = Array.from(t);
      const hanIdx = [];
      chars.forEach((c, idx) => { if (RE_HAN.test(c)) hanIdx.push(idx); });
      if (!hanIdx.length || !syls.length) return [[t, '']];
      if (hanIdx.length === syls.length) {
        const out = []; let si = 0;
        chars.forEach(c => {
          if (RE_HAN.test(c)) out.push([c, syls[si++]]);
          else if (out.length && !out[out.length - 1][1]) out[out.length - 1][0] += c;
          else out.push([c, '']);
        });
        return out;
      }
      if (syls.length === 1) {
        // 整段一个读音，挂在所有汉字上
        const out = []; let buf = '';
        chars.forEach(c => {
          if (RE_HAN.test(c)) buf += c;
          else { if (buf) { out.push([buf, syls[0]]); buf = ''; } out.push([c, '']); }
        });
        if (buf) out.push([buf, syls[0]]);
        return out;
      }
      const out = []; let si = 0;
      chars.forEach((c, idx) => {
        if (RE_HAN.test(c)) {
          const isLast = idx === hanIdx[hanIdx.length - 1];
          const py = isLast ? syls.slice(si).join(' ') : (syls[si++] || '');
          if (isLast) si = syls.length;
          out.push([c, py]);
        } else out.push([c, '']);
      });
      return out;
    }
    if (l.startsWith('ja')) {
      if (!RE_HAN.test(t) && !/[0-9０-９A-Za-z]/.test(t)) return [[t, '']];
      const rh = toHira(r).replace(/[\s\u3000.,!?;:'"、。，．！？「」『』（）・〜～]/g, '');
      if (!rh) return [[t, '']];
      // 数字和外文（如 3コイン、Wi-Fi）也有读音，和汉字一样需要留出注音。
      const runs = [];
      const cs = Array.from(t);
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        let kind = 'O';
        if (RE_HAN.test(c)) kind = 'K';
        else if (RE_KANA.test(c)) kind = 'P';
        else if (/[0-9０-９A-Za-z-]/.test(c)) kind = 'K';
        if (runs.length && runs[runs.length - 1].kind === kind) runs[runs.length - 1].t += c;
        else runs.push({ kind, t: c });
      }
      // 用假名段在读音里找锚点，夹在中间的就是汉字的读音
      const out = [];
      let pos = 0;
      for (let i = 0; i < runs.length; i++) {
        const cur = runs[i];
        if (cur.kind === 'O') { out.push([cur.t, '']); continue; }
        if (cur.kind === 'P') {
          const ph = toHira(cur.t);
          if (rh.startsWith(ph, pos)) pos += ph.length;
          else { const at = rh.indexOf(ph, pos); if (at >= 0) pos = at + ph.length; }
          out.push([cur.t, '']);
          continue;
        }
        // K 段：找下一个 P 段作为右边界
        let end = rh.length;
        for (let j = i + 1; j < runs.length; j++) {
          if (runs[j].kind === 'P') {
            const nextH = toHira(runs[j].t);
            // 送假名也可能在汉字读音中出现（音楽が），词尾从右边对齐。
            const at = !runs.slice(j + 1).some(x => x.kind === 'K') && rh.endsWith(nextH)
              ? rh.length - nextH.length : rh.indexOf(nextH, Math.min(rh.length, pos + 1));
            if (at >= pos) { end = at; break; }
          }
        }
        const slice = rh.slice(pos, end);
        pos = end;
        out.push([cur.t, slice || '']);
      }
      // 合并相邻没有读音的段，少造 DOM 节点
      const merged = [];
      out.forEach(([txt, rd]) => {
        if (!rd && merged.length && !merged[merged.length - 1][1]) merged[merged.length - 1][0] += txt;
        else merged.push([txt, rd]);
      });
      return merged;
    }
    return [[t, '']];
  }

  // 日语罗马字兜底（优先用 mount 传进来的或 EchoLang.get('ja').romaji）
  const JA_DIG = {
    きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しょ: 'sho', ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
    にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo', ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
    りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo', じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
    びゃ: 'bya', びゅ: 'byu', びょ: 'byo', ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo', ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
    てぃ: 'ti', でぃ: 'di', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo',
  };
  const JA_ONE = {
    あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o', か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
    さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so', た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
    な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no', は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
    ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo', や: 'ya', ゆ: 'yu', よ: 'yo',
    ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro', わ: 'wa', を: 'o', ん: 'n',
    が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go', ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
    だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do', ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
    ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po', ゔ: 'vu',
    ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo',
  };
  function jaRomajiFallback(kana) {
    const s = toHira(String(kana || '')).replace(/[。、！？,.!?\s]+/g, '');
    if (!s) return '';
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i], pair = s.slice(i, i + 2);
      if (c === 'っ' && i + 1 < s.length) {
        const nx = JA_DIG[s.slice(i + 1, i + 3)] || JA_ONE[s[i + 1]] || '';
        if (nx) out += (nx.startsWith('ch') ? 't' : nx[0]);
        continue;
      }
      if (c === 'ー') { const m = /[aeiou]$/.exec(out); if (m) out += m[0]; continue; }
      if (JA_DIG[pair]) { out += JA_DIG[pair]; i++; continue; }
      if ((c === 'は' || c === 'へ') && i === s.length - 1 && i > 0) { out += (c === 'は' ? 'wa' : 'e'); continue; }
      if (JA_ONE[c]) { out += JA_ONE[c]; continue; }
      out += c;
    }
    return out;
  }
  const JA_SMALL = new Set('ぁぃぅぇぉゃゅょゎァィゥェォャュョヮ');
  function jaMorae(s) {
    const out = [];
    for (const c of String(s || '')) {
      if (JA_SMALL.has(c) && out.length && !RE_HAN.test(out[out.length - 1])) out[out.length - 1] += c;
      else out.push(c);
    }
    return out;
  }

  // ---------- 缓动函数（照 CSS cubic-bezier 精确算） ----------
  function makeBezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = t => ((ax * t + bx) * t + cx) * t;
    const dx = t => (3 * ax * t + 2 * bx) * t + cx;
    const sy = t => ((ay * t + by) * t + cy) * t;
    return u => {
      if (u <= 0) return 0; if (u >= 1) return 1;
      let t = u;
      for (let i = 0; i < 6; i++) {
        const err = sx(t) - u, d = dx(t);
        if (Math.abs(err) < 1e-4) break;
        if (Math.abs(d) < 1e-6) break;
        t = clamp(t - err / d, 0, 1);
      }
      return sy(t);
    };
  }
  const EASE = {
    linear: t => t,
    soft: makeBezier(.3, .7, .3, 1),
    wind: makeBezier(.2, .9, .25, 1.12),
    drop: makeBezier(.5, 0, .8, .5),
    inOut: makeBezier(.42, 0, .58, 1),
    out: makeBezier(0, 0, .58, 1),
  };
  const getEase = e => (typeof e === 'function' ? e : EASE[e] || EASE.soft);

  // ---------- SVG 形状（风筝、花纹、牌子、纸条、布按钮、线轮） ----------
  let uid = 0;
  const grainPat = id => '<pattern id="' + id + '" width="240" height="240" patternUnits="userSpaceOnUse"><image href="' + GRAIN_URL + '" width="240" height="240"/></pattern>';

  function kitePath(w, H, t, f, inset) {
    const m = w < 80 ? 1.5 : 3, mx0 = w < 80 ? 1.5 : 4;
    const p = [[w / 2, m], [w - mx0, t], [w - mx0 - inset, f], [w / 2, H - m], [mx0 + inset, f], [mx0, t]];
    const bz = Math.min(1, w / 190), bow = [5, 3, 7, 7, 3, 5].map(v => v * bz);
    let d = 'M' + f1(p[0][0]) + ',' + f1(p[0][1]);
    for (let n = 0; n < 6; n++) {
      const a = p[n], b = p[(n + 1) % 6], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const dx = w / 2 - mx, dy = H / 2 - my, l = Math.hypot(dx, dy) || 1;
      d += 'Q' + f1(mx + dx / l * bow[n]) + ',' + f1(my + dy / l * bow[n]) + ' ' + f1(b[0]) + ',' + f1(b[1]);
    }
    return d + 'Z';
  }
  const KITE_PAT = {
    arcs: (w, t, c, sw) => {
      let s = '';
      for (let r = Math.max(8, w * .06); r < w * .62; r += Math.max(9, w * .055)) {
        s += '<circle cx="' + f1(w / 2) + '" cy="' + f1(t + 3) + '" r="' + f1(r) + '"/>';
      }
      return '<g fill="none" stroke="' + c + '" stroke-width="' + (sw || 3.2) + '">' + s + '</g>';
    },
    waves: (w, t, c, sw) => {
      let s = ''; const step = Math.max(14, Math.min(22, w * .09));
      for (let y = t - 7; y > -4; y -= Math.max(8, t * .22)) {
        let d = 'M0,' + f1(y);
        for (let x = 0; x < w + step; x += step) d += 'q' + f1(step / 4) + ',-5 ' + f1(step / 2) + ',0t' + f1(step / 2) + ',0';
        s += '<path d="' + d + '"/>';
      }
      return '<g fill="none" stroke="' + c + '" stroke-width="' + (sw || 3) + '">' + s + '</g>';
    },
    rays: (w, t, c, sw) => {
      let s = '';
      for (let a = -80; a <= 80; a += 16) {
        const rad = a * Math.PI / 180;
        s += '<path d="M' + f1(w / 2) + ',' + f1(t + 8) + 'L' + f1(w / 2 + Math.sin(rad) * w) + ',' + f1(t + 8 - Math.cos(rad) * w) + '"/>';
      }
      return '<g fill="none" stroke="' + c + '" stroke-width="' + (sw || 3) + '">' + s + '</g><circle cx="' + f1(w / 2) + '" cy="' + f1(t + 4) + '" r="' + f1(Math.max(7, Math.min(13, t * .3))) + '" fill="' + c + '"/>';
    },
  };

  function miniSVG(dye, pat, size) {
    const w = size, H = f1(size * 1.08), t = f1(H * .34), f = f1(H * .62), inset = f1(w * .08);
    const d = kitePath(w, H, t, f, inset), c = DYE[dye] || DYE.sea, id = 'm' + (++uid);
    const sw = f1(Math.max(1.4, w * .065));
    let deco = '';
    if (pat === 'waves') {
      deco = '<path d="M0,' + f1(t * .6) + 'q' + f1(w * .16) + ',-4 ' + f1(w * .33) + ',0t' + f1(w * .34) + ',0t' + f1(w * .33) + ',0" fill="none" stroke="#fff4d8" stroke-width="' + sw + '"/>';
    } else if (pat === 'rays') {
      deco = '<path d="M' + f1(w / 2) + ',' + f1(t) + 'L' + f1(w * .2) + ',0M' + f1(w / 2) + ',' + f1(t) + 'V0M' + f1(w / 2) + ',' + f1(t) + 'L' + f1(w * .8) + ',0" fill="none" stroke="#fff4d8" stroke-width="' + sw + '"/>';
    } else {
      deco = '<circle cx="' + f1(w / 2) + '" cy="' + f1(t) + '" r="' + f1(w * .18) + '" fill="none" stroke="#fff4d8" stroke-width="' + sw + '"/>';
    }
    return '<svg viewBox="0 0 ' + w + ' ' + H + '" aria-hidden="true">' +
      '<defs><clipPath id="' + id + '"><path d="' + d + '"/></clipPath></defs>' +
      '<path d="' + d + '" fill="#fffaec"/>' +
      '<g clip-path="url(#' + id + ')"><path d="M0,' + t + 'H' + w + 'M0,' + f + 'H' + w + '" stroke="#b79c64" stroke-width="1.6" stroke-dasharray="3 2.5"/>' +
      '<g class="dy"><rect width="' + w + '" height="' + t + '" fill="' + c[0] + '"/>' + deco +
      '<rect y="' + t + '" width="' + w + '" height="' + f1(f - t) + '" fill="' + c[2] + '"/>' +
      '<rect y="' + f + '" width="' + w + '" height="' + f1(H - f) + '" fill="' + c[0] + '"/>' +
      '<rect y="' + f1(t - 1.2) + '" width="' + w + '" height="2.4" fill="' + c[1] + '"/>' +
      '<rect y="' + f1(f - 1.2) + '" width="' + w + '" height="2.4" fill="' + c[1] + '"/></g></g>' +
      '<path d="' + d + '" fill="none" stroke="' + LINE + '" stroke-width="' + (w >= 44 ? 2.2 : 1.8) + '" stroke-linejoin="round"/></svg>';
  }

  function tagSVG(w, h, left) {
    const c = Math.min(16, h * .28), id = 't' + (++uid);
    const d = left
      ? 'M' + f1(c) + ',2H' + f1(w - 5) + 'q3,0 3,3V' + f1(h - 5) + 'q0,3 -3,3H' + f1(c) + 'L2,' + f1(h - c) + 'V' + f1(c) + 'Z'
      : 'M' + f1(c + 4) + ',2H' + f1(w - c - 4) + 'L' + f1(w - 2) + ',' + f1(c) + 'V' + f1(h - 5) + 'q0,3 -3,3H5q-3,0 -3,-3V' + f1(c) + 'Z';
    const hx = left ? 23 : w / 2, hy = left ? h / 2 : 10;
    return '<defs>' + grainPat(id) + '</defs>' +
      '<path d="' + d + '" transform="translate(0,5)" fill="' + LINE + '" opacity=".22"/>' +
      '<path d="' + d + '" fill="#ecca8f"/>' +
      '<path class="off" d="' + d + '" fill="#f2dfba"/>' +
      '<path d="' + d + '" fill="url(#' + id + ')"/>' +
      '<path d="' + d + '" fill="none" stroke="' + LINE + '" stroke-width="2.3" stroke-linejoin="round"/>' +
      '<circle cx="' + f1(hx) + '" cy="' + f1(hy) + '" r="' + (left ? 7.5 : 5.4) + '" fill="#c9974e" stroke="' + LINE + '" stroke-width="1.8"/>' +
      '<circle cx="' + f1(hx) + '" cy="' + f1(hy) + '" r="' + (left ? 3.4 : 2.4) + '" fill="#4a3018"/>';
  }

  function stripSVG(w, h, dye, bandClass) {
    const id = 's' + (++uid), c = dye ? (DYE[dye] || DYE.sea) : null;
    const rr = n => ((Math.sin(n * 91.7 + w) * 43758.5) % 1) * 1.5;
    const d = 'M3,' + f1(3 + rr(1)) + 'L' + f1(w * .5) + ',' + f1(2 + rr(2)) + 'L' + f1(w - 3) + ',' + f1(3 + rr(3)) +
      'L' + f1(w - 2.5) + ',' + f1(h - 3 + rr(4)) + 'L' + f1(w * .46) + ',' + f1(h - 2 + rr(5)) + 'L2.5,' + f1(h - 3 + rr(6)) + 'Z';
    const band = c ? '<g class="' + (bandClass || '') + '"><rect width="' + w + '" height="8" fill="' + c[0] + '"/><rect y="8" width="' + w + '" height="2.4" fill="' + c[1] + '"/></g>' : '';
    return '<defs>' + grainPat(id) + '<clipPath id="' + id + 'c"><path d="' + d + '"/></clipPath></defs>' +
      '<path d="' + d + '" transform="translate(0,5)" fill="' + LINE + '" opacity=".2"/>' +
      '<path d="' + d + '" fill="#fffaec"/>' +
      '<g clip-path="url(#' + id + 'c)">' + band + '</g>' +
      '<path d="' + d + '" fill="url(#' + id + ')"/>' +
      '<path d="' + d + '" fill="none" stroke="' + LINE + '" stroke-width="2.3" stroke-linejoin="round"/>';
  }

  function goSVG(w, h) {
    const id = 'g' + (++uid), hh = Math.max(36, h - 6);
    const d = 'M14,2H' + f1(w - 14) + 'Q' + f1(w - 2) + ',2 ' + f1(w - 2) + ',14V' + f1(hh - 12) +
      'Q' + f1(w - 2) + ',' + f1(hh) + ' ' + f1(w - 14) + ',' + f1(hh) + 'H14Q2,' + f1(hh) + ' 2,' + f1(hh - 12) + 'V14Q2,2 14,2Z';
    const tog = x => '<circle cx="' + f1(x) + '" cy="' + f1(hh / 2) + '" r="7" fill="#e9b04a" stroke="' + LINE + '" stroke-width="2"/><circle cx="' + f1(x) + '" cy="' + f1(hh / 2) + '" r="3" fill="#5a3408"/>';
    return '<defs>' + grainPat(id) + '</defs>' +
      '<path d="' + d + '" transform="translate(0,6)" fill="#b4770f" stroke="' + LINE + '" stroke-width="2.4"/>' +
      '<path d="' + d + '" fill="#ffc53d"/>' +
      '<path d="M14,2H' + f1(w - 14) + 'Q' + f1(w - 2) + ',2 ' + f1(w - 2) + ',14V' + f1(hh * .42) + 'H2V14Q2,2 14,2Z" fill="#ffd263"/>' +
      '<path d="' + d + '" fill="url(#' + id + ')"/>' +
      '<rect x="8" y="8" width="' + f1(Math.max(10, w - 16)) + '" height="' + f1(Math.max(10, hh - 14)) + '" rx="8" fill="none" stroke="#a66a08" stroke-width="2" stroke-dasharray="8 6" stroke-linecap="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + LINE + '" stroke-width="2.4"/>' + tog(25) + tog(w - 25);
  }

  function reelSVG(bare) {
    let wind = '';
    for (let r = 33; r <= 46; r += 3.2) {
      wind += '<circle cx="62" cy="62" r="' + f1(r) + '" stroke="' + (((r * 10) | 0) % 64 < 32 ? '#d0382a' : '#b32b1f') + '" stroke-width="3.4"/>';
    }
    const spokes = [0, 60, 120, 180, 240, 300].map(a => {
      const rad = a * Math.PI / 180;
      return '<path d="M' + f1(62 + Math.cos(rad) * 33) + ',' + f1(62 + Math.sin(rad) * 33) + 'l' + f1(Math.cos(rad) * 14) + ',' + f1(Math.sin(rad) * 14) + '" stroke="#ff8b78" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>';
    }).join('');
    const hub = bare
      ? '<circle cx="62" cy="62" r="15" fill="#fffaec" stroke="' + LINE + '" stroke-width="2.6"/><circle cx="62" cy="62" r="5" fill="' + LINE + '"/>'
      : '<g class="hub">' +
        '<circle cx="62" cy="62" r="32" fill="#fffaec" stroke="' + LINE + '" stroke-width="2.6"/>' +
        '<circle class="hot" cx="62" cy="62" r="30.7" fill="#ffc53d"/>' +
        '<g class="i-ok"><circle cx="62" cy="62" r="30.7" fill="#47903f"/><path d="M46,63l11,12l22,-25" fill="none" stroke="#fffaec" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>' +
        '<g class="i-mic" transform="translate(42,41.5) scale(1.667)" fill="none" stroke="#2b1a04" color="#2b1a04" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + ICON_PATHS.mic + '</g>' +
        '<g class="i-dot" fill="#2b1a04"><circle cx="50" cy="62" r="4"/><circle cx="62" cy="62" r="4"/><circle cx="74" cy="62" r="4"/></g>' +
        '<g class="i-nomic" transform="translate(43,43) scale(1.58)" fill="none" stroke="#414b53" color="#414b53" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + ICON_PATHS.nomic + '</g>' +
        '<g class="i-tap" transform="translate(43,43) scale(1.58)" fill="none" stroke="#2b1a04" color="#2b1a04" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + ICON_PATHS.tap + '</g>' +
        '</g>';
    return '<svg viewBox="0 0 124 124" aria-hidden="true">' +
      '<circle cx="62" cy="68" r="57" fill="' + LINE + '" opacity=".24"/>' +
      '<g class="spin">' +
      '<circle cx="62" cy="62" r="57.5" fill="#c98b4a" stroke="' + LINE + '" stroke-width="2.8"/>' +
      '<path d="M12,70a51,51 0 0 1 72,-54" fill="none" stroke="#e7b97c" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M112,54a51,51 0 0 1 -72,54" fill="none" stroke="#a66c31" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="62" cy="62" r="48.5" fill="#8e2218" stroke="' + LINE + '" stroke-width="2.4"/>' +
      '<g fill="none">' + wind + spokes + '</g>' +
      '<circle cx="104" cy="28" r="8.5" fill="#f0cf9c" stroke="' + LINE + '" stroke-width="2.4"/>' +
      '<circle cx="102.5" cy="26.5" r="2.6" fill="#fff4de"/>' +
      '</g>' +
      '<circle class="pale" cx="62" cy="62" r="57.5" fill="#faeccd"/>' +
      hub + '</svg>';
  }

  // ---------- 挂载到容器 ----------
  function mount(rootEl, opts) {
    if (!rootEl) throw new Error('TeachKite.mount 需要一个容器元素');
    opts = opts || {};
    const cfg = {
      lang: opts.lang || 'en',
      mean: opts.mean || 'zh',
      romaji: typeof opts.romaji === 'function' ? opts.romaji : null,
      zoom: +opts.zoom || 1,
    };

    const mql = (typeof matchMedia === 'function') ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduced = opts.reduced != null ? !!opts.reduced : !!(mql && mql.matches);
    const onMql = e => {
      if (opts.reduced != null) return;
      reduced = !!e.matches;
      rootEl.classList.toggle('te-calm', reduced);
      drawThreads(clockNow());
    };
    if (mql && mql.addEventListener) mql.addEventListener('change', onMql);

    const prevPos = rootEl.style.position;
    const prevLang = rootEl.getAttribute('lang');
    const prevZ = rootEl.style.getPropertyValue('--z');
    if (typeof getComputedStyle === 'function' && getComputedStyle(rootEl).position === 'static') {
      rootEl.style.position = 'relative';
    }
    rootEl.classList.add('te');
    rootEl.classList.toggle('te-calm', reduced);
    rootEl.setAttribute('lang', cfg.mean);
    if (cfg.zoom !== 1) rootEl.style.setProperty('--z', String(cfg.zoom));

    // 两层画红线的 <canvas> 和一块量字用的隐身区
    const mkEl = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
    const mkSvg = cls => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); if (cls) s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); return s; };
    const cvBack = mkEl('canvas', 'te-th back'); cvBack.setAttribute('aria-hidden', 'true');
    const cvFront = mkEl('canvas', 'te-th'); cvFront.setAttribute('aria-hidden', 'true');
    const mz = mkEl('div', 'te-mz'); mz.setAttribute('aria-hidden', 'true');
    rootEl.append(cvBack, cvFront, mz);
    const ctxBack = cvBack.getContext('2d'), ctxFront = cvFront.getContext('2d');

    // 状态
    let viewW = 0, viewH = 0, dpr = 1, wide = false, small = false, large = false, scaleK = 1;
    let curScr = null;
    const threads = [];
    const paintables = new Set();     // 大小变化时要重画的零件（风筝、牌子、纸条、布按钮、杆子、串、堆）
    const boxCache = new WeakMap();   // 元素相对 root 的静止框 { x, y, w, h, ox, oy }，绝不在动画每帧里量布局
    const reels = new Set();
    const anims = [];                 // 正在跑的插值（move / dye / slack / fx 里的步骤）
    const fxActive = [];              // 正在演的四件事（点一下就全部跳过）
    let rafId = 0, lastFrame = 0, frozenT = null, inTick = false;
    let lvMe = 0, lvThey = 0, targetMe = 0, targetThey = 0, talkMe = false, talkThey = false, reelAngle = 0;
    let lastMeAt = 0, lastTheyAt = 0;
    let dirtyDraw = true, relayoutQueued = false;

    const clockNow = () => (frozenT != null ? frozenT : performance.now());

    // 把日语假名转罗马字
    function toRomaji(kana, part) {
      if (cfg.romaji) return String(cfg.romaji(kana, part) || '');
      const one = String((part && part.t) || '').replace(/[、。！？\s]/g, ''); if ((one === 'は' || one === 'へ') && kana === (part.r || part.t)) return one === 'は' ? 'wa' : 'e';   // 词块里单独一个「は」「へ」是助词：wa、e，不是 ha、he
      const ja = root.EchoLang && root.EchoLang.get && root.EchoLang.get('ja');
      if (ja && typeof ja.romaji === 'function') return ja.romaji(kana, { block: true });
      return jaRomajiFallback(kana);
    }

    // ---------- 屏幕尺寸和画布 ----------
    function updateSize() {
      const w = rootEl.clientWidth || rootEl.getBoundingClientRect().width || 402;
      const h = rootEl.clientHeight || rootEl.getBoundingClientRect().height || 874;
      dpr = Math.min(3, window.devicePixelRatio || 1);
      const changed = (Math.abs(w - viewW) > 0.5 || Math.abs(h - viewH) > 0.5);
      viewW = w; viewH = h;
      wide = w > h && w >= 540;
      small = wide ? (h <= 500) : (h <= 720 || w <= 375);
      large = !small && w >= 700 && h >= 700;
      scaleK = large ? 1.5 : (small ? 0.92 : 1);
      rootEl.classList.toggle('te-w', wide);
      rootEl.classList.toggle('te-s', small);
      rootEl.classList.toggle('te-l', large);
      [cvBack, cvFront].forEach(c => {
        const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
        if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
      });
      if (changed) {
        repaintAll();
        refreshBoxes();
        drawThreads(clockNow());
      }
    }

    function queueRelayout() {
      if (relayoutQueued) return;
      relayoutQueued = true;
      requestAnimationFrame(() => {
        relayoutQueued = false;
        repaintAll();
        refreshBoxes();
        drawThreads(clockNow());
      });
    }

    const ro = (typeof ResizeObserver !== 'undefined') ? new ResizeObserver(() => {
      updateSize();
      queueRelayout();
    }) : null;
    if (ro) ro.observe(rootEl);
    const mo = (typeof MutationObserver !== 'undefined') ? new MutationObserver(() => fitDune()) : null;

    function repaintAll() {
      paintables.forEach(fn => { try { fn(); } catch (e) { /* 节点已移除时跳过 */ } });
      fitDune();
    }

    // 沙丘上的东西手机放不下时，字、间距、话筒一级一级收紧（teach.css 的 .fit1–.fit3），到按钮都露出来为止。
    // 本来就要往下滚的长单子（挑国家）自己写 dune.dataset.scroll = '1'，不收
    const FITS = ['fit1', 'fit2', 'fit3'];
    let fitting = false;
    // 竖着拿、牌子上的意思有四行以上：牌子上的字小一号（.long）。换了字就还原（tag.text）
    function longTag(d) {
      const g = !wide && !large && curScr && curScr.dune === d && curScr.sky && curScr.sky.querySelector(':scope > .te-tag');
      if (!g || !g._paint || g.classList.contains('long') || g.offsetHeight <= (small ? 125 : 140)) return false;
      g.classList.add('long'); g._paint(); return true;
    }
    function fitDune() {
      const d = curScr && curScr.dune;
      const lows = () => rootEl.querySelectorAll('.te-string').forEach(s => { if (s._low) s._low(); });
      if (large) lows();
      if (fitting || !d || !d.isConnected || large) return;
      // 竖着拿：天上那块木牌垂下来压着沙丘上第一行字几个像素（首页「今天够了」），也算放不下。量静止的位置（offset*），不算摆动和进场动画
      const hang = () => { const y = curScr.sky, g = !wide && y && y.querySelector(':scope > .te-tag'), f = g && d.firstElementChild; return f ? Math.max(0, y.offsetTop + g.offsetTop + g.offsetHeight - curScr.duneWrap.offsetTop - d.offsetTop - f.offsetTop) : 0; };
      const over = () => d.scrollHeight > d.clientHeight + 1 || (!wide && d.offsetHeight > viewH * .75 + 1) || hang() > 0;
      const was = FITS.find(c => d.classList.contains(c)) || '';
      fitting = true;
      d.classList.remove(...FITS, 'more'); d.style.maxHeight = '';
      let now = '', names = d.querySelector(':scope > .te-row.names'), more = false;
      if (names) names.classList.remove('swipe');
      const kites = curScr.sky ? [...curScr.sky.querySelectorAll(':scope > .te-kite')].filter(k => k._size) : [];
      kites.forEach(k => k._size());   // 先回到原来的大小再量
      if (!d.dataset.scroll && over()) more = longTag(d);
      if (!d.dataset.scroll) for (const c of FITS) { if (!over()) break; if (now) d.classList.remove(now); d.classList.add(c); now = c; }
      const redo = () => paintables.forEach(fn => { try { fn(); } catch (e) { /* 节点已移除时跳过 */ } });
      if (now !== was || more) redo();   // 字变了，纸条的底和杆子照新的大小重画
      // 名字卡、数字卡有好几排，还是放不下：排成一行，左右能滑（右边露半张，看得出后面还有）
      if (names && !d.dataset.scroll && over() && names.lastElementChild.offsetTop > names.firstElementChild.offsetTop + 9) { names.classList.add('swipe'); redo(); }
      // 横屏拼词块还是放不下：沙丘那一栏加宽，一行多排几块
      if (wide && d.querySelector('.te-rod') && over() && !curScr.el.classList.contains('broad')) { curScr.el.classList.add('broad'); redo(); }
      // 横屏：牌子加风筝比天空还高（小屏、日语三行带读音，牌子顶到 ✕ 上、风筝下半截出屏）：风筝收矮，再不行牌子上的字小一号
      if (wide && kites.length === 1) {
        const y = curScr.sky, cs = getComputedStyle(y), kids = [...y.children].filter(c => c.offsetHeight && getComputedStyle(c).position !== 'absolute'), kt = kites[0];
        const room = () => y.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - kids.reduce((s, c) => s + (c === kt ? 0 : c.offsetHeight), 0) - (kids.length - 1) * (parseFloat(cs.rowGap) || 0);
        const g = y.querySelector(':scope > .te-tag'); if (g && g._paint && g.classList.contains('long')) { g.classList.remove('long'); g._paint(); }
        if (kt.offsetHeight > room() + 1) { kt._size('', room()); if (kt.offsetHeight > room() + 1 && g && g._paint) { g.classList.add('long'); g._paint(); kt._size('', room()); } }
      }
      // 字收到最后一级牌子还压着（小屏、葡语印尼语）：带牌子的那只风筝小一号、再小一号
      for (const z of ['mid', 'small']) if (hang()) kites.forEach(k => k._size(z));
      // 首页：还压着就让沙丘矮一截、里面能滚；滚得动的时候（横屏右边那一栏也是）最下面那排按钮钉住，上沿渐隐（teach.css 的 .more）
      if (curScr.el.classList.contains('te-sh-home')) {
        const h = hang(); if (h) d.style.maxHeight = Math.max(200, d.offsetHeight - h - 4) + 'px';
        d.classList.toggle('more', d.scrollHeight > d.clientHeight + 1);
      }
      else if (d.querySelector('.te-rod')) d.classList.toggle('more', wide && d.scrollHeight > d.clientHeight + 1);   // 横屏、最长的几句：词块那一栏能滚，三个小按钮钉在底下
      // 竖着拿、句子长：天空不够高，拼词块的时候那只风筝被沙丘和杆子盖住一截 → 先收起来（意思在牌子上，「听一遍」在下面那一排），拼完了再出来
      const rods = !wide && d.querySelector('.te-rod');
      if (!wide && curScr.sky) curScr.sky.querySelectorAll(':scope > .te-kite').forEach(k => k.classList.toggle('sunk', !!(k._icon || rods) && k.offsetTop + k.offsetHeight - curScr.sky.clientHeight > k.offsetHeight * .3));
      lows();
      dirtyDraw = true; if (!rafId) drawThreads(clockNow());
      fitting = false;
    }

    // ---------- 缓存元素的静止框（只在创建、尺寸变化、K.touch 时算一次） ----------
    function computeRestBox(el) {
      if (!el || !el.isConnected) return null;
      const rr = rootEl.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const t = el._teT;
      // 尽量用 offsetParent 链算不受 transform 影响的静止位置；退化时减去当前位移
      let x = 0, y = 0, w = el.offsetWidth || er.width, h = el.offsetHeight || er.height;
      let cur = el, reached = false;
      while (cur && cur !== rootEl) {
        x += cur.offsetLeft; y += cur.offsetTop;
        const p = cur.offsetParent;
        if (p && p !== rootEl) { x -= p.scrollLeft || 0; y -= p.scrollTop || 0; }
        if (p === rootEl) { reached = true; break; }
        cur = p;
      }
      if (!reached) {
        x = er.left - rr.left - (t ? (t.x || 0) : 0);
        y = er.top - rr.top - (t ? (t.y || 0) : 0);
      }
      // 记住变换原点（风筝 50% 60%，左洞牌 23px 50%，顶洞牌 50% 10px，其他 50% 50%）
      let ox = w / 2, oy = h / 2;
      if (el.classList.contains('te-kite')) oy = h * .6;
      else if (el.classList.contains('te-tag')) {
        if (el.classList.contains('l')) { ox = 23; oy = h / 2; }
        else { ox = w / 2; oy = 10; }
      }
      const box = { x, y, w, h, ox, oy };
      boxCache.set(el, box);
      return box;
    }

    function refreshBoxes() {
      threads.forEach(th => {
        [th.a, th.b].forEach(sp => {
          const el = sp && (sp.nodeType === 1 ? sp : Array.isArray(sp) ? sp[0] : null);
          if (el && el.isConnected) computeRestBox(el);
        });
      });
    }

    function touch() {
      refreshBoxes();
      rootEl.querySelectorAll(':scope > .te-mouth').forEach(m => m.place && m.place());   // 人挪了地方，嘴边的小喇叭跟过去
      dirtyDraw = true;
      drawThreads(clockNow());
    }

    // ---------- 变换与零回流位移 ----------
    function applyT(el, st) {
      el._teT = st;
      const x = st.x || 0, y = st.y || 0, r = st.r || 0, s = st.s == null ? 1 : st.s;
      const tr = (x || y || r || s !== 1)
        ? 'translate3d(' + f1(x) + 'px,' + f1(y) + 'px,0)' + (r ? ' rotate(' + f1(r) + 'deg)' : '') + (s !== 1 ? ' scale(' + (Math.round(s * 1000) / 1000) + ')' : '')
        : '';
      el.style.transform = tr;
      if (st.o != null) el.style.opacity = String(Math.round(st.o * 1000) / 1000);
      dirtyDraw = true;
    }

    function readT(el) {
      const t = el._teT;
      return t ? { x: t.x || 0, y: t.y || 0, r: t.r || 0, s: t.s == null ? 1 : t.s, o: t.o == null ? 1 : t.o }
        : { x: 0, y: 0, r: 0, s: 1, o: 1 };
    }

    function at(el, st) {
      if (!el) return el;
      // 外部直接摆位置时停掉该元素上旧的 move 动画，避免字体载入或缩放重排后被旧动画拉回
      if (!inTick) {
        for (let i = anims.length - 1; i >= 0; i--) {
          if (anims[i].el === el && anims[i].kind === 'move') {
            const old = anims.splice(i, 1)[0];
            if (old.resolve) old.resolve();
          }
        }
      }
      const cur = readT(el);
      const next = {
        x: st.x != null ? st.x : cur.x,
        y: st.y != null ? st.y : cur.y,
        r: st.r != null ? st.r : cur.r,
        s: st.s != null ? st.s : cur.s,
        o: st.o != null ? st.o : cur.o,
      };
      applyT(el, next);
      if (!rafId && !inTick) drawThreads(clockNow());
      return el;
    }

    function addAnim(a) {
      anims.push(a);
      wake();
      return a;
    }

    function move(el, to, o) {
      if (!el) return Promise.resolve();
      o = o || {};
      const delay = Math.max(0, +o.delay || 0);
      const ms = reduced ? (o.ms === 0 ? 0 : 200) : Math.max(0, o.ms == null ? 360 : +o.ms);
      const base = o.from ? Object.assign({ x: 0, y: 0, r: 0, s: 1, o: 1 }, o.from) : readT(el);
      const end = {
        x: to.x != null ? to.x : base.x,
        y: to.y != null ? to.y : base.y,
        r: to.r != null ? to.r : base.r,
        s: to.s != null ? to.s : base.s,
        o: to.o != null ? to.o : base.o,
      };
      if (reduced) {
        // 减少动态效果：直接放去终点，只做 0.2 秒淡入
        if (to.o != null && base.o !== end.o && ms > 0) {
          applyT(el, { x: end.x, y: end.y, r: end.r, s: end.s, o: base.o });
        } else {
          applyT(el, end);
          if (!rafId) drawThreads(clockNow());
          return Promise.resolve();
        }
      } else if (o.from) {
        applyT(el, base);
      }
      if (ms === 0 && delay === 0) {
        applyT(el, end);
        if (!rafId) drawThreads(clockNow());
        return Promise.resolve();
      }
      const ease = getEase(o.ease || 'soft');
      const start = clockNow() + delay;
      return new Promise(resolve => {
        // 同一个元素如果有旧的 move，先停掉免得打架
        for (let i = anims.length - 1; i >= 0; i--) {
          if (anims[i].el === el && anims[i].kind === 'move') {
            const old = anims.splice(i, 1)[0];
            old.resolve && old.resolve();
          }
        }
        addAnim({
          kind: 'move', el, start, ms, resolve,
          step(now) {
            if (now < start) return false;
            const u = ms ? clamp((now - start) / ms, 0, 1) : 1;
            const p = ease(u);
            if (reduced) {
              applyT(el, { x: end.x, y: end.y, r: end.r, s: end.s, o: base.o + (end.o - base.o) * p });
            } else {
              applyT(el, {
                x: base.x + (end.x - base.x) * p,
                y: base.y + (end.y - base.y) * p,
                r: base.r + (end.r - base.r) * p,
                s: base.s + (end.s - base.s) * p,
                o: base.o + (end.o - base.o) * p,
              });
            }
            return u >= 1;
          },
          finish() { applyT(el, end); resolve(); },
        });
      });
    }

    // ---------- 音量、循环、红线绘制 ----------
    function level(v, who) {
      const val = clamp(+v || 0, 0, 1.5);
      const now = clockNow();
      if (who === 'they') { targetThey = val; lastTheyAt = now; if (frozenT != null || rootEl.classList.contains('te-still')) lvThey = val; }
      else { targetMe = val; lastMeAt = now; if (frozenT != null || rootEl.classList.contains('te-still')) lvMe = val; }
      if (frozenT != null || rootEl.classList.contains('te-still')) { dirtyDraw = true; drawThreads(now); }
      else wake();
    }
    function talk(on, who) {
      if (who === 'me') talkMe = !!on;
      else talkThey = !!on;
      if (on) wake();
    }

    function needsLoop() {
      if (frozenT != null) return false;
      if (anims.length > 0) return true;
      if (talkMe || talkThey) return true;
      if (lvMe > 0.004 || lvThey > 0.004 || targetMe > 0.004 || targetThey > 0.004) return true;
      return false;
    }

    function wake() {
      dirtyDraw = true;
      if (frozenT != null) { tick(frozenT); return; }
      if (!rafId) {
        lastFrame = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    }

    function loop(now) {
      rafId = 0;
      tick(now);
      if (needsLoop()) rafId = requestAnimationFrame(loop);
    }

    function tick(now) {
      const dt = Math.min(64, Math.max(0, now - (lastFrame || now)));
      lastFrame = now;

      // 没再报音量超过 220ms 就自己落下去（真机音量回调常隔 80–150ms）
      if (!talkMe && targetMe > 0 && now - lastMeAt > 220) targetMe = 0;
      if (!talkThey && targetThey > 0 && now - lastTheyAt > 220) targetThey = 0;

      // 模拟说话时的自然音节起伏
      let wantMe = targetMe, wantThey = targetThey;
      if (talkMe) wantMe = Math.max(wantMe, .25 + .65 * Math.abs(Math.sin(now * .0068)) * Math.abs(Math.sin(now * .0027 + .8)));
      if (talkThey) wantThey = Math.max(wantThey, .25 + .65 * Math.abs(Math.sin(now * .0061 + .5)) * Math.abs(Math.sin(now * .0024 + 1.3)));

      // 不对称平滑：升 40ms、落 180ms（照 DESIGN / NOTES）
      const sm = (cur, tgt) => {
        const tau = tgt > cur ? 40 : 180;
        const k = dt > 0 ? (1 - Math.exp(-dt / tau)) : 1;
        const next = cur + (tgt - cur) * k;
        return next < 0.003 && tgt === 0 ? 0 : next;
      };
      const prevMe = lvMe, prevThey = lvThey;
      lvMe = sm(lvMe, wantMe);
      lvThey = sm(lvThey, wantThey);
      if (lvMe !== prevMe || lvThey !== prevThey || lvMe > 0.003 || lvThey > 0.003) dirtyDraw = true;

      // 跑所有插值动画
      inTick = true;
      for (let i = anims.length - 1; i >= 0; i--) {
        const a = anims[i];
        const done = a.step(now);
        dirtyDraw = true;
        if (done) {
          anims.splice(i, 1);
          if (a.resolve) a.resolve();
        }
      }
      inTick = false;

      // 线轮跟着声音转、连着说话红线的风筝轻轻颤（纯 transform，零布局读取）
      if (reels.size) {
        if (!reduced && lvMe > 0.005) reelAngle = (reelAngle - dt * (0.08 + lvMe * 0.38)) % 360;
        reels.forEach(r => {
          if (!r.isConnected) { reels.delete(r); return; }
          const st = r.getAttribute('data-st');
          if (st === 'listen' && !reduced) {
            if (r._spin) r._spin.style.transform = 'rotate(' + f1(reelAngle) + 'deg)';
            if (r._halo) {
              r._halo.style.opacity = String(f1(clamp(lvMe * 0.85, 0, 0.85)));
              r._halo.style.transform = 'scale(' + f1(0.96 + lvMe * 0.22) + ')';
            }
          } else if (r._halo && st !== 'listen') {
            r._halo.style.opacity = '0';
          }
        });
      }
      if (!reduced && threads.length) {
        const shaking = lvMe > 0.08;
        for (let i = 0; i < threads.length; i++) {
          const th = threads[i];
          if (th.mode !== 'voice' || th.hidden) continue;
          const kEl = (th.b && th.b.nodeType === 1 && th.b.classList.contains('te-kite')) ? th.b
            : (th.a && th.a.nodeType === 1 && th.a.classList.contains('te-kite')) ? th.a : null;
          if (kEl) kEl.classList.toggle('trem', shaking);
        }
      }

      if (dirtyDraw) {
        dirtyDraw = false;
        drawThreads(now);
      }
    }

    // 把元素上的锚点按当前 _teT 算出来（零 DOM 读取！）
    function resolvePoint(spec) {
      if (!spec) return [0, 0];
      if (typeof spec === 'function') {
        const p = spec();
        return p ? [p.x || 0, p.y || 0] : [0, 0];
      }
      if (spec.nodeType === 1 || Array.isArray(spec)) {
        const el = Array.isArray(spec) ? spec[0] : spec;
        const edge = Array.isArray(spec) ? spec[1] : null;
        const dx = Array.isArray(spec) ? (+spec[2] || 0) : 0;
        const dy = Array.isArray(spec) ? (+spec[3] || 0) : 0;
        let box = boxCache.get(el);
        if (!box) box = computeRestBox(el);
        if (!box) return [0, 0];
        let lx, ly;
        if (edge) {
          lx = box.w * (edge === 'l' ? 0 : edge === 'r' ? 1 : .5) + dx;
          ly = box.h * (edge === 't' ? 0 : edge === 'b' ? 1 : .5) + dy;
        } else if (el.classList.contains('te-kite')) {
          lx = box.w / 2; ly = box.h;
        } else if (el.classList.contains('te-tag')) {
          if (el.classList.contains('l')) { lx = 23; ly = box.h / 2; }
          else { lx = box.w / 2; ly = 10; }
        } else if (el.classList.contains('te-reel')) {
          lx = box.w / 2; ly = 4;
        } else {
          lx = box.w / 2; ly = box.h / 2;
        }
        // 套用 _teT（绕变换原点缩放、旋转再平移）
        const t = el._teT;
        let px = lx, py = ly;
        if (t) {
          const rx = px - box.ox, ry = py - box.oy;
          const s = t.s == null ? 1 : t.s;
          const rad = (t.r || 0) * Math.PI / 180;
          const cs = Math.cos(rad), sn = Math.sin(rad);
          px = box.ox + (rx * cs - ry * sn) * s + (t.x || 0);
          py = box.oy + (rx * sn + ry * cs) * s + (t.y || 0);
        }
        return [box.x + px, box.y + py];
      }
      if (spec.fx != null || spec.fy != null) {
        return [(spec.fx || 0) * viewW, (spec.fy || 0) * viewH];
      }
      return [spec.x || 0, spec.y || 0];
    }

    // 横过来：线从风筝斜着拉到右边的线轴、杆子，中间站着人。让线从人身后过去：先画线，再照人的图把压着人的那一截擦掉
    let figures = null;
    const isKite = sp => !!(sp && sp.nodeType === 1 && sp.classList.contains('te-kite'));
    const behind = th => { const o = isKite(th.a) ? th.b : isKite(th.b) ? th.a : null, e = Array.isArray(o) ? o[0] : o; return wide && !th.back && !!figures && !!e && e.nodeType === 1 && /te-(reel|rod)/.test(e.className); };
    function cutOut(ctx) {
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      (figures() || []).forEach(f => {
        if (!f.img || !f.img.complete || !f.img.naturalWidth) return;
        ctx.save(); ctx.translate(f.x + (f.flip ? f.w : 0), f.y); if (f.flip) ctx.scale(-1, 1);
        try { ctx.drawImage(f.img, 0, 0, f.w, f.h); } catch (e) { /* 图坏了：线照旧画在上面 */ } ctx.restore();
      });
      ctx.restore();
    }
    const redraw = () => { dirtyDraw = true; wake(); };
    const gone = sp => { const el = sp && (sp.nodeType === 1 ? sp : Array.isArray(sp) ? sp[0] : null); return !!el && !el.isConnected; };
    function strokeThread(ctx, th, now) {
      if (th.hidden || th.opacity <= 0.005) return;
      if (gone(th.a) || gone(th.b)) return;   // 拴着的东西已经从页面上拿掉（拼完词块换成说的那一步）：线跟着收走，不留在原来的地方
      const a = resolvePoint(th.a), b = resolvePoint(th.b);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 1) return;
      const w = th.w || 3.4;
      const mode = th.mode || 'plain';
      const lv = mode === 'voice' ? Math.max(lvMe, th.twang || 0) : (mode === 'hear' ? Math.max(lvThey, th.twang || 0) : 0);
      const calmThick = (reduced && (mode === 'voice' || mode === 'hear')) ? lv * 4.5 : 0;

      ctx.save();
      if (th.opacity != null && th.opacity < 1) ctx.globalAlpha = clamp(th.opacity, 0, 1);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';

      const drawPath = () => {
        ctx.beginPath();
        if (mode === 'curl') {
          const x = b[0], y = b[1];
          ctx.moveTo(a[0], a[1]);
          ctx.bezierCurveTo(a[0] - 6, a[1] + (y - a[1]) * .5, x + 34, y - 34, x + 22, y - 4);
          ctx.bezierCurveTo(x + 10, y + 26, x - 26, y + 18, x - 20, y - 6);
          ctx.bezierCurveTo(x - 14, y - 30, x + 20, y - 12, x + 4, y + 10);
          ctx.bezierCurveTo(x - 12, y + 32, x - 44, y + 6, x - 58, y + 2);
          return;
        }
        const N = 56;
        const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
        const bow = th.bow || 0, sag = (th.sag || 0) + (th.rope || 0) * (th.ropeAmt == null ? 0 : th.ropeAmt);
        const amp = th.amp || 13, slack = th.slackAmt == null ? 1 : th.slackAmt;
        for (let i = 0; i <= N; i++) {
          const u = i / N, s = 4 * u * (1 - u);
          let x = a[0] + (b[0] - a[0]) * u + bow * s;
          let y = a[1] + (b[1] - a[1]) * u + sag * s;
          if ((mode === 'voice' || mode === 'hear') && !reduced && lv > 0.004) {
            const dir = mode === 'voice' ? -1 : 1;
            const env = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), .55);
            const syl = .35 + .65 * Math.abs(Math.sin(u * 7.3 + dir * now * .0042)) * Math.abs(Math.sin(u * 3.1 + 1 + dir * now * .0017));
            const wave = Math.sin(u * len / 5.2 * .62 + dir * now * .022) * amp * env * syl * lv;
            x += nx * wave; y += ny * wave;
          }
          if (mode === 'slack') {
            x += Math.sin(u * Math.PI * 3.2) * 11 * s * slack;
            y += 14 * s * slack;
          }
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      };

      // 挂小旗（拦路绳用）
      if (th.flags > 0) {
        const flAlpha = th.rope ? clamp(th.ropeAmt == null ? 1 : th.ropeAmt, 0, 1) : 1;
        if (flAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha *= flAlpha;
          const sag = (th.sag || 0) + (th.rope || 0) * (th.ropeAmt == null ? 0 : th.ropeAmt);
          const bow = th.bow || 0;
          const ptAt = u => {
            const c = 4 * u * (1 - u);
            return [a[0] + (b[0] - a[0]) * u + bow * c, a[1] + (b[1] - a[1]) * u + sag * c];
          };
          for (let k = 0; k < th.flags; k++) {
            const t0 = (k + .7) / (th.flags + .4), t1 = t0 + .052;
            const p = ptAt(t0), q = ptAt(t1);
            ctx.beginPath();
            ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
            ctx.lineTo((p[0] + q[0]) / 2 + 1, (p[1] + q[1]) / 2 + 24);
            ctx.closePath();
            ctx.fillStyle = DYE[FLAG_DYES[k % 5]][0];
            ctx.fill();
            ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 三层红线：深红描边、正红线芯、浅粉虚线绞纹
      drawPath();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#5f140d'; ctx.lineWidth = w + 2.2 + calmThick; ctx.stroke();
      ctx.strokeStyle = '#d8402f'; ctx.lineWidth = w + calmThick * .45; ctx.stroke();
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = '#ff9c88'; ctx.lineWidth = Math.max(1.1, w * .42); ctx.stroke();
      ctx.restore();
    }

    const isSunk = sp => { const e = sp && (sp.nodeType === 1 ? sp : Array.isArray(sp) ? sp[0] : null); return !!(e && e.classList && e.classList.contains('sunk')); };
    function drawThreads(now) {
      ctxBack.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctxFront.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctxBack.clearRect(0, 0, viewW, viewH);
      ctxFront.clearRect(0, 0, viewW, viewH);
      const up = threads.filter(th => !isSunk(th.a) && !isSunk(th.b)), far = up.filter(behind);   // 风筝收起来了（fitDune），拴着它的线也不画
      far.forEach(th => strokeThread(ctxFront, th, now)); if (far.length) cutOut(ctxFront);
      up.forEach(th => { if (!far.includes(th)) strokeThread(th.back ? ctxBack : ctxFront, th, now); });
    }

    function thread(a, b, o) {
      o = o || {};
      const th = {
        a, b,
        mode: o.mode || 'plain',
        bow: +o.bow || 0,
        sag: +o.sag || 0,
        amp: +o.amp || 13,
        w: +o.w || 3.4,
        back: !!o.back,
        flags: +o.flags || 0,
        rope: +o.rope || 0,
        ropeAmt: o.rope ? 1 : 0,
        slackAmt: o.mode === 'slack' ? 1 : 0,
        twang: 0,
        opacity: o.opacity == null ? 1 : +o.opacity,
        hidden: !!o.hidden,
      };
      threads.push(th);
      [a, b].forEach(sp => {
        const el = sp && (sp.nodeType === 1 ? sp : Array.isArray(sp) ? sp[0] : null);
        if (el && el.isConnected) computeRestBox(el);
      });
      dirtyDraw = true;
      if (!rafId) drawThreads(clockNow());
      const handle = {
        _th: th,
        mode(m, ms) {
          th.mode = m || 'plain';
          if (m === 'slack' && ms > 0 && !reduced) {
            const from = th.slackAmt || 0, start = clockNow();
            addAnim({
              kind: 'th', start, ms,
              step(now) { const u = clamp((now - start) / ms, 0, 1); th.slackAmt = from + (1 - from) * EASE.out(u); return u >= 1; },
              finish() { th.slackAmt = 1; },
            });
          } else {
            th.slackAmt = m === 'slack' ? 1 : 0;
          }
          dirtyDraw = true; wake();
          return handle;
        },
        set(p) {
          if (!p) return handle;
          Object.assign(th, p);
          dirtyDraw = true;
          if (!rafId) drawThreads(clockNow());
          return handle;
        },
        hide(yes) {
          th.hidden = yes == null ? true : !!yes;
          dirtyDraw = true;
          if (!rafId) drawThreads(clockNow());
          return handle;
        },
        remove() {
          const i = threads.indexOf(th);
          if (i >= 0) threads.splice(i, 1);
          dirtyDraw = true;
          if (!rafId) drawThreads(clockNow());
        },
      };
      return handle;
    }

    // ---------- 沙丘架子：K.screen / K.view ----------
    function buildSand(duneEl, grass) {
      if (grass !== false) duneEl.appendChild(mkEl('div', 'te-grass'));
      const sand = mkEl('div', 'te-sand');
      sand.setAttribute('aria-hidden', 'true');
      const eh = 'M0,24C46,9 98,5 168,11S318,30 402,12';
      const ev = 'M22,0C9,54 5,112 11,180S28,318 14,402';
      sand.innerHTML =
        '<svg class="edge-h" viewBox="0 0 402 40" preserveAspectRatio="none"><path d="' + eh + '" transform="translate(0,-2)" fill="none" stroke="#33401a" stroke-opacity=".34" stroke-width="9" vector-effect="non-scaling-stroke"/></svg>' +
        '<svg class="edge-v" viewBox="0 0 40 402" preserveAspectRatio="none"><path d="' + ev + '" transform="translate(-2,0)" fill="none" stroke="#33401a" stroke-opacity=".34" stroke-width="9" vector-effect="non-scaling-stroke"/></svg>' +
        '<i></i>' +
        '<svg class="edge-h" viewBox="0 0 402 40" preserveAspectRatio="none"><path d="' + eh + '" transform="translate(0,1.5)" fill="none" stroke="#fffaf0" stroke-width="3.5" vector-effect="non-scaling-stroke"/></svg>' +
        '<svg class="edge-v" viewBox="0 0 40 402" preserveAspectRatio="none"><path d="' + ev + '" transform="translate(1.5,0)" fill="none" stroke="#fffaf0" stroke-width="3.5" vector-effect="non-scaling-stroke"/></svg>';
      duneEl.appendChild(sand);
    }

    // keep：换页时旧的那一页留 0.24 秒淡出去（盖在新的上面、点不到），不硬切
    function clearScreen(keep) {
      skip();
      const old = keep && !reduced && curScr && curScr.el.isConnected ? curScr.el : null;
      if (ro && curScr) {
        try { ro.unobserve(curScr.duneWrap); ro.unobserve(curScr.sky); } catch (_) { /* 忽略 */ }
      }
      threads.length = 0;
      paintables.clear();
      reels.clear();
      rootEl.querySelectorAll('.te-scr, .te-bye, .te-string, .te-mouth, .te-toast, .te-cover').forEach(n => { if (n !== old) n.remove(); });
      if (old) { old.className = 'te-bye'; old.inert = true; old.setAttribute('aria-hidden', 'true'); setTimeout(() => old.remove(), 240); }
      curScr = null;
      dirtyDraw = true;
      drawThreads(clockNow());
    }

    function screen(o) {
      o = o || {};
      clearScreen(!o.cut);
      const el = mkEl('div', 'te-scr');
      const bar = mkEl('header', 'te-bar');
      const x = mkEl('button', 'te-x');
      x.type = 'button';
      x.innerHTML = icon('x');
      x.setAttribute('aria-label', o.closeLabel || 'Close');
      if (o.onClose) x.addEventListener('click', o.onClose);
      else x.hidden = true;
      const mid = mkEl('div', 'te-mid');
      bar.append(x, mid);

      const sky = mkEl('div', 'te-sky');
      const duneWrap = mkEl('section', 'te-dune');
      if (o.sand !== false) buildSand(duneWrap, o.grass);
      const dune = mkEl('div', 'te-in');
      duneWrap.appendChild(dune);
      el.append(bar, sky, duneWrap);
      rootEl.insertBefore(el, rootEl.querySelector(':scope > .te-bye'));
      if (ro) { ro.observe(duneWrap); ro.observe(sky); }
      curScr = { el, bar, mid, sky, dune, duneWrap, x };
      if (mo) mo.observe(dune, { childList: true });   // 加了东西（听不清时多出来的三句、按钮）就再量一次，赶在画出来以前
      return curScr;
    }

    function view() {
      const rr = rootEl.getBoundingClientRect();
      const rel = e => {
        if (!e || !e.isConnected) return { x: 0, y: 0, w: 0, h: 0 };
        const r = e.getBoundingClientRect();
        return { x: Math.round(r.left - rr.left), y: Math.round(r.top - rr.top), w: Math.round(r.width), h: Math.round(r.height) };
      };
      return {
        wide, k: scaleK, w: Math.round(viewW), h: Math.round(viewH),
        sky: curScr ? rel(curScr.sky) : { x: 0, y: 0, w: Math.round(viewW), h: Math.round(viewH) },
        dune: curScr ? rel(curScr.duneWrap) : { x: 0, y: Math.round(viewH), w: Math.round(viewW), h: 0 },
      };
    }

    // 天上的风筝和牌子排在哪儿（按排版的位置算，不管正在飞的动画），给 TeachStage 的 avoid()：人的脸让开
    function skyRects() {
      if (!curScr || !curScr.sky || !curScr.sky.isConnected) return [];
      const tails = [];
      const list = [...curScr.sky.querySelectorAll('.te-kite,.te-tag,.te-strip')].filter(n => !n.hidden && n.offsetWidth).map(n => {
        let x = 0, y = 0; for (let e = n; e && e !== rootEl; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
        // 两边垂下来的飘带（tail）：能让开就让开，让不开也不至于不站人
        n.querySelectorAll('.rib').forEach(r => { if (!r.hidden && r.style.left) tails.push({ x: x + parseFloat(r.style.left) + 8, y: y + parseFloat(r.style.top), w: 26, h: 70, tail: true }); });
        const q = n._fit || 1;   // K.stack 缩小过的：量缩小以后的（中心在 50% 60%）
        return { x: x + n.offsetWidth * .5 * (1 - q), y: y + n.offsetHeight * .6 * (1 - q), w: n.offsetWidth * q, h: n.offsetHeight * q };
      });
      // 竖着拿、沙丘高（小屏上亮出三句示范）：说话的人会顶到进度点和那串小风筝后面去，也要让开
      if (!wide) {
        const rr = rootEl.getBoundingClientRect(), add = els => {
          const b = els.map(n => n.getBoundingClientRect()).filter(r => r.width); if (!b.length) return;
          const x = Math.min(...b.map(r => r.left)), y = Math.min(...b.map(r => r.top));
          list.push({ x: Math.round(x - rr.left), y: Math.round(y - rr.top), w: Math.round(Math.max(...b.map(r => r.right)) - x), h: Math.round(Math.max(...b.map(r => r.bottom)) - y) });
        };
        rootEl.querySelectorAll('.te-turns, .te-train').forEach(n => add([n]));
        rootEl.querySelectorAll('.te-string').forEach(s => { if (s._low && !s.hidden) add(s.kites); });
      }
      return list.concat(tails);
    }

    // ---------- 文本块解析与渲染（风筝、纸条、词块共用） ----------
    // 把原样传进来的课文句型里的 {COUNTRY} / {NAME} / {THING:un} 拆成空黄补丁
    function expandSlots(arr) {
      const out = [];
      arr.forEach(p => {
        const s = String(p.t == null ? '' : p.t);
        if (!p.empty && /\{[A-Z0-9_:]+\}/.test(s)) {
          const bits = s.split(/(\{[A-Z0-9_:]+\})/).filter(Boolean);
          bits.forEach((b, bi) => {
            const isSlot = /^\{[A-Z0-9_:]+\}$/.test(b);
            out.push(isSlot
              ? { t: '', empty: true, br: bi === bits.length - 1 ? !!p.br : false }
              : { t: b, r: '', br: bi === bits.length - 1 ? !!p.br : false });
          });
        } else out.push(p);
      });
      return out;
    }

    function normalizeParts(o, lang) {
      if (Array.isArray(o.parts) && o.parts.length) {
        return expandSlots(o.parts.map(p => (typeof p === 'string' ? { t: p } : Object.assign({}, p))));
      }
      if (Array.isArray(o.seg) && o.seg.length) {
        const rs = Array.isArray(o.r) ? o.r : [];
        return expandSlots(o.seg.map((seg, idx) => ({ t: String(seg), r: rs[idx] != null ? String(rs[idx]) : '' })));
      }
      const txt = String(o.t == null ? '' : o.t);
      if (!txt) return [];
      const l = String(lang || cfg.lang).toLowerCase();
      // 按换行保留显式折行；非中日文按空格拆词，方便按词隐藏和均衡折行
      const rawLines = txt.split('\n');
      const out = [];
      rawLines.forEach((ln, li) => {
        const tokens = (l.startsWith('ja') || l.startsWith('zh'))
          ? ln.split(/(?<=[、。！？])/).filter(Boolean)
          : ln.trim().split(/\s+/).filter(Boolean);
        tokens.forEach((tok, ti) => {
          out.push({ t: tok, br: li < rawLines.length - 1 && ti === tokens.length - 1 });
        });
      });
      return expandSlots(out);
    }

    function renderRubyHTML(txt, rd, lang, showRuby) {
      if (!showRuby || !rd) return esc(txt);
      const pairs = ruby(txt, rd, lang);
      return pairs.map(([ch, rb]) => rb ? '<span class="rb"><i>' + esc(rb) + '</i><span>' + esc(ch) + '</span></span>' : esc(ch)).join('');
    }

    // 把一块字渲染成带标音 / 罗马字 / 黄补丁 / 虚线空的 HTML
    function renderPartHTML(p, idx, opt) {
      const lang = opt.lang, showRuby = opt.ruby !== false;
      // 兼容 hint（1/2）与 gaps（true | 1 | 2 | [序号…]）两种写法
      let hint = opt.hint;
      if (hint == null && opt.gaps != null) {
        if (Array.isArray(opt.gaps)) hint = opt.gaps.includes(idx) ? 2 : 0;
        else if (opt.gaps === true) hint = 2;
        else if (opt.gaps === 1 || opt.gaps === 2) hint = opt.gaps;
      }
      const showRm = opt.romaji !== false && lang.startsWith('ja');
      const isJa = lang.startsWith('ja'), isZh = lang.startsWith('zh');
      const raw = String(p.t == null ? '' : p.t);
      const rd = p.r != null ? String(p.r) : '';
      const hidePart = (hint === 1 || hint === 2) && !(p.slot && !p.hide) && !p.empty && !RE_PUNCT.test(raw);
      let inner = '';
      if (p.empty) {
        inner = '';
      } else if (!hidePart) {
        inner = renderRubyHTML(raw, rd, lang, showRuby);
      } else if (hint === 2) {
        // 全藏：按标点和空格切开，保留所有标点，每一段词都放进 .gp>s 占位（不漏掉句中逗号后的词）
        if (isJa || isZh) {
          const m = /^([¡¿「『（(\s]*)(.+?)([.,!?;:、。！？）」』)\s]*)$/.exec(raw);
          if (m) inner = esc(m[1]) + '<span class="gp"><s>' + renderRubyHTML(m[2], rd, lang, showRuby) + '</s></span>' + esc(m[3]);
          else inner = '<span class="gp"><s>' + renderRubyHTML(raw, rd, lang, showRuby) + '</s></span>';
        } else {
          inner = raw.split(/([\s,.;:!?¡¿"()[\]]+)/).map(tok => {
            if (!tok) return '';
            if (/^[\s,.;:!?¡¿"()[\]]+$/.test(tok)) return esc(tok.replace(/\s+/g, '\u00a0')); // 排字的盒子会吞掉单独的空格（to meet → tomeet）
            return '<span class="gp"><s>' + esc(tok) + '</s></span>';
          }).join('');
        }
      } else {
        // hint === 1：露第一个字母 / 假名拍 / 汉字，其余虚线
        if (isJa) {
          const base = rd && !/\{/.test(rd) ? toHira(rd) : raw;
          const m = /^([「『（(]*)(.+?)([、。！？.,!?」』）)]*)$/.exec(raw);
          const core = m ? m[2] : raw, pre = m ? m[1] : '', suf = m ? m[3] : '';
          const mo = jaMorae(base.replace(/[、。！？.,!?」』）)「『（(]/g, ''));
          if (mo.length > 1) {
            const firstMora = mo[0], rest = mo.slice(1).join('');
            // 若原词全是片假名，首拍也保持片假名
            const isKata = /^[ァ-ヶー]+$/.test(core);
            const showFirst = isKata ? firstMora.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60)) : firstMora;
            inner = esc(pre) + '<b>' + esc(showFirst) + '</b><span class="gp"><s>' + esc(rest) + '</s></span>' + esc(suf);
          } else {
            inner = esc(pre) + '<span class="gp"><s>' + renderRubyHTML(core, rd, lang, showRuby) + '</s></span>' + esc(suf);
          }
        } else if (isZh) {
          const pairs = ruby(raw, rd, lang);
          let shown = false;
          inner = pairs.map(([ch, rb]) => {
            if (RE_PUNCT.test(ch)) return esc(ch);
            if (!shown && pairs.filter(x => !RE_PUNCT.test(x[0])).length > 1) {
              shown = true;
              return '<b>' + (rb && showRuby ? '<span class="rb"><i>' + esc(rb) + '</i><span>' + esc(ch) + '</span></span>' : esc(ch)) + '</b>';
            }
            const seg = rb && showRuby ? '<span class="rb"><i>' + esc(rb) + '</i><span>' + esc(ch) + '</span></span>' : esc(ch);
            return '<span class="gp"><s>' + seg + '</s></span>';
          }).join('');
        } else {
          // 英语 / 西语：按词拆开，每词露第一个字母，标点保留
          inner = raw.split(/(\s+)/).map(tok => {
            if (!tok) return '';
            if (/^\s+$/.test(tok)) return '\u00a0\u00a0';   // 只露首字母时词和词要隔得开：一个空格和虚线混在一起，「! I」看着像连着的
            const m = /^([¡¿"'(\[]*)([\p{L}\p{N}])([\p{L}\p{N}'’-]*)(.*)$/u.exec(tok);
            if (!m) return esc(tok);
            if (!m[3]) return esc(m[1]) + '<span class="gp"><s>' + esc(m[2]) + '</s></span>' + esc(m[4]);
            return esc(m[1]) + '<b>' + esc(m[2]) + '</b><span class="gp"><s>' + esc(m[3]) + '</s></span>' + esc(m[4]);
          }).join('');
        }
      }

      let wHTML = inner;
      if (p.empty) wHTML = '<span class="patch empty"></span>';
      else if (p.slot) wHTML = '<span class="patch">' + wHTML + '</span>';
      else if (p.hi) wHTML = '<span class="hi">' + wHTML + '</span>';

      // 罗马字行（日语）
      let rmHTML = '';
      if (showRm && !p.empty) {
        const rmText = p.rm != null ? String(p.rm) : toRomaji(rd || raw, p);
        if (rmText) {
          if (!hidePart) rmHTML = '<span class="rm">' + esc(rmText) + '</span>';
          else if (hint === 1) {
            const mo = jaMorae(toHira(rd || raw).replace(/[、。！？.,!?」』）)「『（(]/g, ''));
            const firstRm = mo.length > 1 ? toRomaji(mo[0], p) : '';
            rmHTML = '<span class="rm">' + (firstRm ? '<b>' + esc(firstRm) + '</b><span class="te-rm-el">…</span><span class="dim">' + esc(rmText.slice(firstRm.length)) + '</span>' : '<span class="dim">' + esc(rmText) + '</span>') + '</span>';
          } else {
            rmHTML = '<span class="rm dim">' + esc(rmText) + '</span>';
          }
        }
      }
      return '<span class="ck" data-pi="' + idx + '"><span class="w">' + wHTML + '</span>' + rmHTML + '</span>';
    }

    // ---------- 风筝：K.kite ----------
    function kite(o) {
      const st = Object.assign({ dye: 'sea', pat: 'arcs', fill: 1, size: 'big', ribs: true }, o || {});
      const el = mkEl(st.onTap ? 'button' : 'div', 'te-kite');
      if (st.onTap) { el.type = 'button'; el.addEventListener('click', st.onTap); }
      if (st.label) el.setAttribute('aria-label', st.label);
      if (st.tilt) at(el, { r: +st.tilt || 0 });

      const sw = mkEl('div', 'sw');
      const svgBase = mkSvg('kb');
      const kc = mkEl('div', 'kc');
      const svgDyed = mkSvg('kd');
      kc.appendChild(svgDyed);
      const svgTop = mkSvg('kf');
      const ribL = mkSvg('rib l'), ribR = mkSvg('rib r');
      const kt = mkEl('div', 'kt');
      const subEl = mkEl('div', 'sub');
      sw.append(svgBase, kc, svgTop, ribL, ribR, kt, subEl);
      el.appendChild(sw);

      let parts = [];
      let curFill = clamp(st.fill == null ? 1 : +st.fill, 0, 1);
      let curH = 140;
      let inkedAll = false;
      const inkedSet = new Set();

      function applyInked() {
        if (inkedAll) {
          kt.querySelectorAll('.ck').forEach(c => c.classList.add('inked'));
          kt.querySelectorAll('.gp').forEach(g => g.classList.add('in'));
          kt.querySelectorAll('.rm.dim, .rm .dim').forEach(r => r.classList.remove('dim'));
          return;
        }
        inkedSet.forEach(i => {
          const ck = kt.querySelector('[data-pi="' + i + '"]');
          if (!ck) return;
          ck.classList.add('inked');
          ck.querySelectorAll('.gp').forEach(g => g.classList.add('in'));
          ck.querySelectorAll('.rm.dim, .rm .dim').forEach(r => r.classList.remove('dim'));
        });
      }

      function applyFill(f) {
        curFill = clamp(f, 0, 1);
        const c = DYE[st.dye] || DYE.sea;
        el.style.setProperty('--rb', curFill > 0.08 ? c[0] : '#f4e8cd');
        const dy = curFill >= 0.999 ? 0 : Math.round(curH * (1 - curFill));
        kc.classList.toggle('full', curFill >= 0.999);
        kc.style.opacity = curFill <= 0.001 ? '0' : '1';
        kc.style.transform = dy ? 'translate3d(0,' + dy + 'px,0)' : '';
        svgDyed.style.transform = dy ? 'translate3d(0,' + (-dy) + 'px,0)' : '';
      }

      // 量一组块在指定字号下的行宽并拆成 1–3 行
      function layoutLines(lang, maxInnerW, idealFs, minFs, flat) {   // flat：不管 br，照平常一到三行排
        const isCjk = lang.startsWith('ja') || lang.startsWith('zh');
        const isJa = lang.startsWith('ja');
        const spaced = !isCjk;
        const partHTMLs = parts.map((p, idx) => renderPartHTML(p, idx, { lang, hint: st.hint, gaps: st.gaps, ruby: st.ruby, romaji: st.romaji }));

        // 先按显式 br 分段
        const groups = [[]];
        parts.forEach((p, idx) => {
          groups[groups.length - 1].push(idx);
          if (p.br && !flat && idx < parts.length - 1) groups.push([]);
        });

        // 测量每个块在字号 fs 下的真实像素宽
        const probe = mkEl('div', 'kt');
        probe.setAttribute('lang', lang);
        mz.innerHTML = '';
        mz.appendChild(probe);

        const measureAt = (fs, lines) => {
          probe.style.fontSize = fs + 'px';
          probe.innerHTML = lines.map(ln => '<span class="ln' + (spaced ? ' sp' : '') + '">' + ln.map(i => partHTMLs[i]).join('') + '</span>').join('');
          let mw = 0;
          for (let i = 0; i < probe.children.length; i++) {
            const cw = probe.children[i].offsetWidth;
            if (cw > mw) mw = cw;
          }
          return { w: mw, h: probe.offsetHeight };
        };

        // 量单个块宽（在当前 fs 下），用来做最均衡的 2 行或 3 行拆分
        const widthsAt = fs => {
          probe.style.fontSize = fs + 'px';
          probe.innerHTML = partHTMLs.join('');
          const ws = [];
          for (let i = 0; i < probe.children.length; i++) ws.push(probe.children[i].offsetWidth);
          return ws;
        };

        const gapW = fs => (spaced ? fs * .24 : 0);
        const spanW = (ws, a, b, g) => { let s = 0; for (let i = a; i < b; i++) s += ws[i] + (i > a ? g : 0); return s; };

        function splitN(idxs, ws, n, g) {
          const m = idxs.length;
          if (n <= 1 || m <= 1) return [idxs];
          if (n === 2) {
            let best = 1e9, cut = 1;
            for (let i = 1; i < m; i++) {
              const a = spanW(ws, idxs[0], idxs[i - 1] + 1, g);
              const b = spanW(ws, idxs[i], idxs[m - 1] + 1, g);
              const cost = Math.max(a, b) + Math.abs(a - b) * 0.12;
              if (cost < best) { best = cost; cut = i; }
            }
            return [idxs.slice(0, cut), idxs.slice(cut)];
          }
          let best = 1e9, c1 = 1, c2 = 2;
          for (let i = 1; i < m - 1; i++) {
            for (let j = i + 1; j < m; j++) {
              const a = spanW(ws, idxs[0], idxs[i - 1] + 1, g);
              const b = spanW(ws, idxs[i], idxs[j - 1] + 1, g);
              const c = spanW(ws, idxs[j], idxs[m - 1] + 1, g);
              const cost = Math.max(a, b, c) + (Math.max(a, b, c) - Math.min(a, b, c)) * 0.08;
              if (cost < best) { best = cost; c1 = i; c2 = j; }
            }
          }
          return [idxs.slice(0, c1), idxs.slice(c1, c2), idxs.slice(c2)];
        }

        // 日语每块如果本身太长（如 じゅういち、じゅうに… 28 字一块），把标点处当作可拆行：已经在 normalizeParts 对纯 t 做了，对长 seg 这里也安全兜底
        let best = null;
        if (groups.length > 1) {
          // 显式折行：保留用户的换行，缩字号到放得下
          for (let fs = idealFs; fs >= Math.min(22, idealFs, minFs); fs -= 1) {   // 收矮的时候（st.h）给的字号本来就比 22 小：至少排一次
            const r = measureAt(fs, groups);
            best = { fs, lines: groups, w: r.w, h: r.h };
            if (r.w <= maxInnerW) break;
          }
        } else {
          const all = groups[0];
          // 日语 2–3 个词组：优先照 DESIGN.md「日语一个词组一行」
          if (isJa && all.length >= 2 && all.length <= 3 && st.size === 'big') {
            const jaLines = all.map(i => [i]);
            for (let fs = Math.round(idealFs * .92); fs >= minFs; fs -= 1) {
              const r = measureAt(fs, jaLines);
              if (r.w <= maxInnerW) { best = { fs, lines: jaLines, w: r.w, h: r.h }; break; }
            }
          }
          if (!best) {
            // 1 行：短词直接单行（big 单行 34 * k，短于宽度的 72% 才保持单行，否则两行更有风筝感）
            const oneFs = st.size === 'big' ? Math.round(34 * scaleK * cfg.zoom) : idealFs;
            const r1 = measureAt(oneFs, [all]);
            if (r1.w <= Math.min(maxInnerW, st.size === 'big' && all.length >= 3 ? maxInnerW * .78 : maxInnerW)) {
              best = { fs: oneFs, lines: [all], w: r1.w, h: r1.h };
            }
          }
          if (!best && all.length >= 2) {
            // 2 行：从 idealFs (39 * k) 往下试到 minFs (28 * k)
            const ws0 = widthsAt(idealFs);
            const l2 = splitN(all, ws0, 2, gapW(idealFs));
            for (let fs = idealFs; fs >= minFs; fs -= 1) {
              const r = measureAt(fs, l2);
              if (r.w <= maxInnerW) { best = { fs, lines: l2, w: r.w, h: r.h }; break; }
            }
          }
          if (!best && all.length >= 3) {
            // 3 行：最多三行
            const start3 = Math.min(idealFs, Math.round(33 * scaleK * cfg.zoom));
            const ws0 = widthsAt(start3);
            const l3 = splitN(all, ws0, 3, gapW(start3));
            for (let fs = start3; fs >= Math.min(22, start3, minFs); fs -= 1) {
              const r = measureAt(fs, l3);
              best = { fs, lines: l3, w: r.w, h: r.h };
              if (r.w <= maxInnerW) break;
            }
          }
          if (!best) {
            // 兜底：单块超长词直接缩字号（不截断、不出滚动条）
            for (let fs = idealFs; fs >= Math.min(20, idealFs); fs -= 1) {
              const r = measureAt(fs, [all]);
              best = { fs, lines: [all], w: r.w, h: r.h };
              if (r.w <= maxInnerW) break;
            }
          }
        }
        mz.innerHTML = '';
        return { best, partHTMLs, spaced };
      }

      function paint() {
        const lang = st.lang || cfg.lang;
        // 拆长日语 seg（如 1.5 的数数串 28 字在单个 seg 里）：只对没有 explicit parts 的超长 seg 做标点拆分
        let src = st;
        if (!st.parts && Array.isArray(st.seg) && st.seg.some(s => s.length > 14 && /[、。]/.test(s))) {
          const seg2 = [], r2 = [];
          st.seg.forEach((s, idx) => {
            if (s.length > 14 && /[、。]/.test(s)) {
              s.split(/(?<=[、。])/).filter(Boolean).forEach(chunk => { seg2.push(chunk); r2.push(''); });
            } else { seg2.push(s); r2.push(st.r ? st.r[idx] : ''); }
          });
          src = Object.assign({}, st, { seg: seg2, r: r2 });
        }
        parts = normalizeParts(src, lang);

        const compactLand = wide && small;
        const maxOuter = st.w ? +st.w : Math.min(wide ? Math.max(240, viewW * .48) : (viewW - (small ? 24 : 32)), large ? 580 : 390);
        const capScale = st.size === 'small' ? .58 : (st.size === 'mid' ? .72 : (compactLand ? .48 : .86));
        const baseFs = st.size === 'small' ? (compactLand ? 21 : 28) : (st.size === 'mid' ? 32 : (compactLand ? 27 : 39));
        const idealFs = Math.round(baseFs * scaleK * cfg.zoom);
        const minFs = Math.round((compactLand ? (st.size === 'small' ? 18 : 22) : 28) * (large ? 1.25 : 1) * cfg.zoom);

        let textW = 0, textH = 0, subH = 0;
        kt.setAttribute('lang', lang);
        el._icon = !!st.icon;
        if (st.icon) {
          kt.style.fontSize = '';
          kt.innerHTML = icon(st.icon).replace('class="te-ic"', 'class="te-ic ghost-ic"');
          textW = Math.round(118 * scaleK);
          textH = Math.round(52 * scaleK);
        } else if (parts.length) {
          const maxInnerW = Math.max(120, maxOuter - Math.max(54, maxOuter * .19));
          const { best, partHTMLs, spaced } = layoutLines(lang, maxInnerW, idealFs, minFs);
          kt.style.fontSize = best.fs + 'px';
          kt.innerHTML = best.lines.map(ln => '<span class="ln' + (spaced ? ' sp' : '') + '">' + ln.map(i => partHTMLs[i]).join('') + '</span>').join('');
          applyInked();
          textW = best.w; textH = best.h;
        } else {
          kt.innerHTML = '';
          textW = 100; textH = 40;
        }

        let subW = 0;
        if (st.sub) {
          const subFs = Math.round((st.size === 'small' ? (st.h && wide && small ? 14.5 : 16) : 18) * scaleK * cfg.zoom);
          subEl.style.fontSize = subFs + 'px';
          subEl.textContent = st.sub;
          subEl.hidden = false;
          // 量副标题真实高和宽
          const sp = mkEl('div', 'sub');
          sp.style.cssText = 'font-family:var(--te-fb);font-weight:800;font-size:' + subFs + 'px;line-height:1.22;white-space:nowrap;';
          sp.textContent = st.sub;
          mz.innerHTML = ''; mz.appendChild(sp);
          subW = Math.min(maxOuter - 52, sp.offsetWidth);
          textW = Math.max(textW, subW);
          subH = Math.max(Math.round(subFs * 1.3), sp.offsetHeight) + 6;
          mz.innerHTML = '';
        } else {
          subEl.textContent = '';
          subEl.hidden = true;
        }

        // 照真实文字算出风筝外形尺寸（有标音时上下多留一点气口；给了 h 最大高度时收紧字号和帽高，绝不盖住人的脸）
        const hasRuby = !!kt.querySelector('.rb');
        let padX = Math.max(24, Math.round(textW * .09)) + 16;
        let w = Math.round(clamp(textW + padX * 2, st.size === 'small' ? 104 : 168, maxOuter));
        let inset = f1(Math.max(8, w * .055));
        let tc = Math.round(clamp(w * .15, 22, 62) * capScale);
        let bc = Math.round(clamp(w * .18, 26, 70) * capScale);
        let midPadY = st.size === 'small' ? (hasRuby ? 18 : 12) : (wide && small ? 12 : (hasRuby ? 26 : 18));
        let H = Math.round(tc + textH + subH + midPadY + bc);
        if (st.h && H > +st.h && !st.icon && parts.length) {
          const maxH = Math.max(70, +st.h);
          const maxInnerW = Math.max(120, maxOuter - Math.max(54, maxOuter * .19));
          let curFs = parseFloat(kt.style.fontSize) || idealFs;
          let tries = 0, flat = false;
          const least = wide && small ? 16 : 20;   // 横屏手机上三只叠着（看一眼）：带拼音、假名的再小一号
          while (H > maxH && tries++ < 32) {
            if (curFs > least) curFs = Math.max(least, curFs - 2);
            else if (!flat && parts.some(p => p.br)) { flat = true; curFs = idealFs; }   // 一个词组一行（日语换个词）叠到五行，字最小也放不下：不硬折了，从大字重新排
            else break;
            const res = layoutLines(lang, maxInnerW, curFs, Math.min(minFs, curFs), flat);
            kt.style.fontSize = res.best.fs + 'px';
            kt.innerHTML = res.best.lines.map(ln => '<span class="ln' + (res.spaced ? ' sp' : '') + '">' + ln.map(i => res.partHTMLs[i]).join('') + '</span>').join('');
            applyInked();
            textW = Math.max(res.best.w, subW); textH = res.best.h;   // 意思那一行比句子长的时候照它的宽，不然折成两行、第二行掉到风筝外面
            padX = Math.max(20, Math.round(textW * .08)) + 14;
            w = Math.round(clamp(textW + padX * 2, st.size === 'small' ? 104 : 156, maxOuter));
            inset = f1(Math.max(8, w * .055));
            const capTight = Math.min(capScale, .54);
            tc = Math.round(clamp(w * .14, 18, 46) * capTight);
            bc = Math.round(clamp(w * .16, 20, 52) * capTight);
            midPadY = hasRuby ? 16 : 10;
            H = Math.round(tc + textH + subH + midPadY + bc);
          }
          if (H > maxH) {
            const extra = H - maxH;
            tc = Math.max(wide && small ? 12 : 16, tc - Math.ceil(extra * .45));
            bc = Math.max(wide && small ? 14 : 18, bc - Math.ceil(extra * .45));
            midPadY = Math.max(4, midPadY - Math.ceil(extra * .1));
            H = Math.round(tc + textH + subH + midPadY + bc);
          }
        }
        curH = H;
        const f = H - bc;
        el._words = { y: tc + (f - tc - textH - subH) / 2, w: textW, h: textH + subH };   // 字在风筝里占哪一块（K.stack 错开摆时不让后一只压住前一只的字）

        el.style.width = w + 'px';
        el.style.height = H + 'px';
        kt.style.top = Math.round(tc + (f - tc - textH - subH) / 2) + 'px';
        if (st.sub) subEl.style.top = Math.round(tc + (f - tc - textH - subH) / 2 + textH + 4) + 'px';

        const d = kitePath(w, H, tc, f, inset);
        const c = DYE[st.dye] || DYE.sea;
        const patFn = KITE_PAT[st.pat] || KITE_PAT.arcs;
        const id = 'k' + (++uid);

        svgBase.setAttribute('viewBox', '0 0 ' + w + ' ' + H);
        svgBase.innerHTML =
          '<defs><clipPath id="' + id + 'c"><path d="' + d + '"/></clipPath>' + grainPat(id + 'p') + '</defs>' +
          '<path d="' + d + '" transform="translate(0,9)" fill="#17324a" opacity=".2"/>' +
          '<g stroke-linecap="round" fill="none">' +
          '<path d="M-4,' + tc + 'H' + (w + 4) + 'M' + f1(inset - 3) + ',' + f + 'H' + f1(w - inset + 3) + 'M' + f1(w / 2) + ',-6V' + (H + 5) + '" stroke="' + LINE + '" stroke-width="7.5"/>' +
          '<path d="M-4,' + tc + 'H' + (w + 4) + 'M' + f1(inset - 3) + ',' + f + 'H' + f1(w - inset + 3) + 'M' + f1(w / 2) + ',-6V' + (H + 5) + '" stroke="#c98b4a" stroke-width="3.4"/>' +
          '</g>' +
          '<path d="' + d + '" fill="#fffaec"/>' +
          '<g clip-path="url(#' + id + 'c)" opacity=".95">' +
          patFn(w, tc, '#dcc9a0', 1.8).replace(/stroke-width="[\d.]+"/g, 'stroke-width="1.8" stroke-dasharray="5 5"') +
          '<path d="M0,' + tc + 'H' + w + 'M0,' + f + 'H' + w + '" stroke="#cdb684" stroke-width="2" stroke-dasharray="7 6"/>' +
          '<rect x="' + f1(w / 2) + '" width="' + f1(w / 2) + '" height="' + H + '" fill="#8a5a1e" opacity=".07"/>' +
          '<path d="M' + f1(w / 2) + ',0V' + H + '" stroke="#8a5a1e" opacity=".12" stroke-width="2"/>' +
          '</g>' +
          '<path d="' + d + '" fill="url(#' + id + 'p)"/>';

        svgDyed.setAttribute('viewBox', '0 0 ' + w + ' ' + H);
        svgDyed.innerHTML =
          '<defs><clipPath id="' + id + 'd"><path d="' + d + '"/></clipPath>' + grainPat(id + 'q') + '</defs>' +
          '<g clip-path="url(#' + id + 'd)">' +
          '<rect width="' + w + '" height="' + tc + '" fill="' + c[0] + '"/>' +
          patFn(w, tc, '#fff4d8', 3) +
          '<rect y="' + tc + '" width="' + w + '" height="' + f1(f - tc) + '" fill="' + c[2] + '"/>' +
          '<rect y="' + f + '" width="' + w + '" height="' + bc + '" fill="' + c[0] + '"/>' +
          '<path d="M' + inset + ',' + f1(f + 11) + 'L' + f1(w / 2) + ',' + f1(H + 8) + 'L' + f1(w - inset) + ',' + f1(f + 11) + '" transform="translate(0,-15)" fill="none" stroke="#fff4d8" stroke-width="3.2"/>' +
          '<rect y="' + f1(tc - 2.5) + '" width="' + w + '" height="5" fill="' + c[1] + '"/>' +
          '<rect y="' + f1(f - 2.5) + '" width="' + w + '" height="5" fill="' + c[1] + '"/>' +
          '<rect x="' + f1(w / 2) + '" width="' + f1(w / 2) + '" height="' + H + '" fill="#8a5a1e" opacity=".085"/>' +
          '<path d="M' + f1(w / 2) + ',0V' + H + '" stroke="#8a5a1e" opacity=".14" stroke-width="2"/>' +
          '<path d="M0,' + f1(tc + 5) + 'H' + w + '" stroke="#6b4616" opacity=".12" stroke-width="5"/>' +
          '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="6" opacity=".4"/>' +
          '</g>' +
          '<path d="' + d + '" fill="url(#' + id + 'q)"/>';

        svgTop.setAttribute('viewBox', '0 0 ' + w + ' ' + H);
        svgTop.innerHTML =
          '<path d="' + d + '" fill="none" stroke="' + LINE + '" stroke-width="2.6" stroke-linejoin="round"/>' +
          '<g fill="#d0382a" stroke="' + LINE + '" stroke-width="1.8">' +
          '<circle cx="2" cy="' + tc + '" r="4.4"/><circle cx="' + (w - 2) + '" cy="' + tc + '" r="4.4"/><circle cx="' + f1(w / 2) + '" cy="' + H + '" r="4.8"/>' +
          '</g>';

        const showRibs = st.ribs !== false && w >= 120;
        ribL.hidden = ribR.hidden = !showRibs;
        if (showRibs) {
          const rxL = Math.round(6 + inset - 21), rxR = Math.round(w - 6 - inset - 21), ry = Math.round(f - 3);
          ribL.style.left = rxL + 'px'; ribL.style.top = ry + 'px';
          ribR.style.left = rxR + 'px'; ribR.style.top = ry + 'px';
          ribL.setAttribute('viewBox', '0 0 42 74');
          ribR.setAttribute('viewBox', '0 0 42 74');
          ribL.innerHTML = '<path d="M21,2q-10,16 -2,32t-4,30l7,-3l5,7q-3,-16 2,-32t-2,-32z" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round"/>';
          ribR.innerHTML = '<path d="M21,2q10,16 2,32t4,30l-7,-3l-5,7q3,-16 -2,-32t2,-32z" stroke="' + LINE + '" stroke-width="2" stroke-linejoin="round"/>';
        }
        applyFill(curFill);
        if (el.isConnected) computeRestBox(el);
      }

      paint();
      const size0 = st.size; let h0 = +st.h || 0;
      el._size = (z, h) => { const to = z && size0 !== 'small' ? z : size0, hh = h ? Math.round(h) : h0; if (to !== st.size || hh !== (+st.h || 0)) { st.size = to; st.h = hh || undefined; paint(); } };   // fitDune 用：放不下时小一号；h = 最高多少
      paintables.add(paint);

      // 挂在风筝元素上的方法
      el.dye = (toFill, ms) => {
        const end = clamp(+toFill || 0, 0, 1);
        const dur = reduced ? 0 : Math.max(0, +ms || 0);
        if (!dur) { applyFill(end); return Promise.resolve(); }
        const from = curFill, start = clockNow();
        return new Promise(resolve => {
          for (let i = anims.length - 1; i >= 0; i--) {
            if (anims[i].el === el && anims[i].kind === 'dye') {
              const old = anims.splice(i, 1)[0];
              if (old.resolve) old.resolve();
            }
          }
          addAnim({
            kind: 'dye', el, start, ms: dur, resolve,
            step(now) {
              const u = clamp((now - start) / dur, 0, 1);
              applyFill(from + (end - from) * EASE.soft(u));
              return u >= 1;
            },
            finish() { applyFill(end); resolve(); },
          });
        });
      };
      el.ink = target => {
        if (target === 'all') { inkedAll = true; applyInked(); return el; }
        if (target === 'none') {
          inkedAll = false; inkedSet.clear();
          kt.querySelectorAll('.ck').forEach(c => c.classList.remove('inked'));
          kt.querySelectorAll('.gp').forEach(g => g.classList.remove('in'));
          return el;
        }
        (Array.isArray(target) ? target : [target]).forEach(i => inkedSet.add(i));
        applyInked();
        return el;
      };
      el.hint = h => { inkedAll = false; inkedSet.clear(); st.hint = h; paint(); dirtyDraw = true; if (!rafId) drawThreads(clockNow()); return el; };
      el.set = next => {
        Object.assign(st, next || {}); if (next && next.h != null) h0 = +next.h || 0;   // 别人定的高（fitKites），fitDune 不许改回去
        // 换提示的程度（比如拼完以后「不看字说一遍」换成 hint 2）：拼的时候整句点亮过的墨要清掉，不然字又全亮出来（和 el.hint 一样）
        if (next && next.hint != null) { inkedAll = false; inkedSet.clear(); }
        if (next && next.fill != null) curFill = clamp(+next.fill, 0, 1);
        if (next && next.tilt != null) at(el, { r: +next.tilt || 0 });
        paint();
        dirtyDraw = true; if (!rafId) drawThreads(clockNow());
        return el;
      };
      el.lift = () => {
        if (reduced) return Promise.resolve();
        const base = readT(el);
        return move(el, { y: base.y - 16, r: base.r + 2, s: base.s * 1.04 }, { ms: 280, ease: 'wind' })
          .then(() => move(el, { y: base.y, r: base.r, s: base.s }, { ms: 340, ease: 'soft' }));
      };
      Object.defineProperty(el, 'words', { get: () => parts.length });
      el._paint = paint;
      return el;
    }

    // ---------- 小风筝、一排六只、珠子、一串、一堆 ----------
    function mini(o) {
      o = o || {};
      const sz = +o.size || 28;
      const el = mkEl('span', 'te-mini' + (o.on ? ' on' : ''));
      el.style.width = sz + 'px';
      el.style.height = f1(sz * 1.08) + 'px';
      el.innerHTML = miniSVG(o.dye || 'sea', o.pat || 'arcs', sz);
      el.on = (yes, pop) => {
        const v = yes == null ? true : !!yes;
        el.classList.toggle('on', v);
        if (v && pop !== false && !reduced) {
          el.classList.remove('pop');
          void el.offsetWidth;
          el.classList.add('pop');
        }
        return el;
      };
      return el;
    }

    function train(list, o) {
      o = o || {};
      const el = mkEl('div', 'te-train');
      el.setAttribute('role', 'img');
      if (o.label) el.setAttribute('aria-label', o.label);
      const slots = [], kites = [];
      (list || []).forEach((it, idx) => {
        const slot = mkEl('i', idx === o.now ? 'now' : '');
        const m = mini({ dye: it.dye || look(idx).dye, pat: it.pat || look(idx).pat, on: !!it.on, size: 28 });
        slot.appendChild(m);
        el.appendChild(slot);
        slots.push(slot); kites.push(m);
      });
      el.kites = kites;
      el.on = (i, yes) => { if (kites[i]) kites[i].on(yes == null ? true : !!yes, true); return el; };
      el.now = i => { slots.forEach((s, idx) => s.classList.toggle('now', idx === i)); return el; };
      return el;
    }

    function turns(n, o) {
      o = o || {};
      const el = mkEl('div', 'te-turns');
      el.setAttribute('role', 'img');
      if (o.label) el.setAttribute('aria-label', o.label);
      const dots = [];
      for (let i = 0; i < (n | 0); i++) {
        const d = mkEl('i');
        el.appendChild(d);
        dots.push(d);
      }
      el.at = cur => {
        dots.forEach((d, idx) => {
          d.classList.toggle('d', idx < cur);
          d.classList.toggle('c', idx === cur);
        });
        return el;
      };
      el.at(o.now == null ? 0 : o.now);
      if (small && dots.length > 9) el.style.gap = '8px';   // 窄的手机、话轮多：间距收一点，最右边那颗别出屏
      return el;
    }

    function kiteString(list, o) {
      o = o || {};
      const el = mkEl('div', 'te-string');
      el.setAttribute('aria-hidden', 'true');
      const from = o.from || [.08, .22], to = o.to || [.88, .12];
      const baseSz = +o.size || 56;
      const kites = [], ths = [];
      const arr = list || [];
      arr.forEach((it, idx) => {
        const u = arr.length > 1 ? idx / (arr.length - 1) : 0;
        const sz = Math.round(baseSz * (1 - u * .44) * (large ? 1.35 : (small ? .85 : 1)));
        const m = mini({ dye: it.dye || look(idx).dye, pat: it.pat || look(idx).pat, on: it.on !== false, size: sz });
        el.appendChild(m);
        kites.push(m);
      });
      function place() {
        const w = viewW || 402, h = viewH || 874;
        // 顶上那一条是 ✕ 和进度点：整串挂在它底下，不压着；横屏右边是沙丘，只挂在左边那半。竖屏要 o.top 才挂上去（首页那串在中间）
        const sk = (wide || o.top) && curScr && curScr.sky && curScr.sky.isConnected ? view().sky : null;
        const sl = sk ? parseFloat(getComputedStyle(curScr.sky).paddingLeft) || 12 : 0;
        kites.forEach((m, idx) => {
          const u = kites.length > 1 ? idx / (kites.length - 1) : 0;
          const arc = Math.sin(u * Math.PI) * (sk ? -9 : -22);
          const px = (sk ? sk.x + sl + 22 + (sk.w - sl - 62) * u : (from[0] + (to[0] - from[0]) * u) * w) - parseFloat(m.style.width) / 2;
          const py = (sk ? sk.y + (wide ? (large ? 48 : 26) - 10 * u : 34 - 18 * u) : (from[1] + (to[1] - from[1]) * u) * h) + arc - parseFloat(m.style.height) / 2;
          m.style.left = Math.round(px) + 'px';
          m.style.top = Math.round(py) + 'px';
          const tilt = (idx % 2 ? 7 : -8);
          if (!m._teT) at(m, { r: tilt });
          if (m.isConnected) computeRestBox(m);
        });
      }
      place();
      paintables.add(place);
      // 串起小风筝的红线（挂进页面后再连，确保能算准位置）
      for (let i = 0; i < kites.length - 1; i++) {
        ths.push(thread([kites[i], 'c'], [kites[i + 1], 'c'], { sag: Math.max(3, 10 - i), w: Math.max(1.8, 3.2 - i * .25), back: !!o.back }));
      }
      el.kites = kites;
      el.threads = ths;
      el._place = place;
      // low：天空太矮（沙丘的上沿不到 low 像素）就先把这一串收起来，位置让给说话的人；高了再挂出来
      if (o.low) el._low = () => { const no = !wide && !!curScr && (view().dune.y < o.low || !!curScr.sky.querySelector('.te-strip')); if (no === el.hidden) return; el.hidden = no; ths.forEach(t => t.hide(no)); };
      return el;
    }

    function stack(list, o) {
      o = o || {};
      const el = mkEl('div', 'te-stack');
      const kites = [], ths = [];
      (list || []).forEach((ko, idx) => {
        const k = kite(Object.assign({ size: 'small', ribs: idx < 2 }, ko, { tilt: ko.tilt != null ? ko.tilt : (idx % 2 ? 5 : -6) }));
        el.appendChild(k);
        kites.push(k);
      });
      function layout() {
        const skyW = curScr && curScr.sky && curScr.sky.clientWidth;
        const W = +o.w || Math.min(viewW - 24, large ? 560 : 390, skyW > 200 ? skyW : 9999);
        const maxH = +o.h || (curScr && curScr.sky && curScr.sky.clientHeight ? Math.max(240, curScr.sky.clientHeight - 16) : Math.round(viewH * .54));
        el.style.width = W + 'px';
        const raw = kites.map(k => ({ w: parseFloat(k.style.width) || 160, h: parseFloat(k.style.height) || 96, r: Math.tan((readT(k).r || 0) * Math.PI / 180), t: k._words || { y: 24, w: 100, h: 40 } }));
        // 左一只右一只往下摆。后一只盖在前一只上面，所以它的上沿不能高过被它挡到的那些字的下沿（风筝是斜的，两头都量）；
        // 这样还放不进天空，就整堆缩小一点再排（字最小到原来的 .62）
        // stand：左下角留给自己的背影——第五只起都排在右边（2026-12-22 老板的截图：六只左右排满，风筝压在头和背包上）
        let show = kites.length;
        const plan = (s, stand) => {
          const out = [];
          raw.slice(0, show).forEach((a, i) => {
            const w = a.w * s, h = a.h * s, free = W - w;
            const x = i % 2 === 0 && !(stand && i > 3) ? Math.max(4, Math.min(28, free * .12)) : Math.max(4, free - Math.min(24, free * .1));
            let y = i ? out[i - 1].y + 26 * s : 4;
            out.forEach(b => {
              const l = Math.max(x, b.tx0), r = Math.min(x + w, b.tx1); if (r <= l) return;
              [l, r].forEach(px => { y = Math.max(y, b.ty1 + b.r * (px - b.cx) + 2 - a.r * (px - x - w / 2)); });
            });
            out.push({ x, y, w, h, r: a.r, cx: x + w / 2, tx0: x + (w - a.t.w * s) / 2, tx1: x + (w + a.t.w * s) / 2, ty1: y + (a.t.y + a.t.h) * s });
          });
          return { out, h: out.reduce((m, b) => Math.max(m, b.y + b.h + Math.abs(b.r) * b.w * .4), 0) };   // 斜着的那只，低的一头也算
        };
        const best = stand => {
          let s = 1, pl = plan(1, stand);
          while (pl.h > maxH && s > .62) { s = Math.max(.62, s - .04); pl = plan(s, stand); }
          return { s, pl };
        };
        let { s, pl } = best(!!o.stand);
        if (o.stand && pl.h > maxH) ({ s, pl } = best(false));   // 屏幕太矮，留了也放不下：照老样子排，人让开（stage.js 的 layoutPlayer）
        while (pl.h > maxH && show > 2) { show--; ({ s, pl } = best(!!o.stand)); }   // 缩到最小还是掉出天空、盖住下面的字（日语的长句子）：少摆几只
        kites.forEach((k, i) => { k.hidden = i >= show; });
        ths.forEach((h, i) => { h._th.hidden = i + 1 >= show; });
        // 天空还有空：往下松开一点，别挤成一团
        const air = show > 1 ? Math.max(0, Math.min(16, (maxH - pl.h) / (show - 1))) : 0;
        pl.out.forEach((b, i) => {
          const k = kites[i];   // 缩放的中心在风筝的 50% 60%（teach.css 的 transform-origin），左上角要补回来
          k.style.left = Math.round(b.x - raw[i].w * .5 * (1 - s)) + 'px';
          k.style.top = Math.round(b.y + air * i - raw[i].h * .6 * (1 - s)) + 'px';
          at(k, { s }); k._fit = s;
          if (k.isConnected) computeRestBox(k);
        });
        el.style.height = Math.round(Math.min(maxH, pl.h + air * Math.max(0, show - 1))) + 'px';
      }
      layout();
      paintables.add(layout);
      for (let i = 0; i < kites.length - 1; i++) {
        ths.push(thread([kites[i], 'c'], [kites[i + 1], 'c'], { sag: 10, w: Math.max(2.6, 3.2 - i * .12), hidden: kites[i + 1].hidden }));
      }
      el.kites = kites;
      el.threads = ths;
      return el;
    }

    // ---------- 纸：K.tag / K.strip / K.choices / K.rod / K.lines ----------
    function makeBg(el, drawFn) {
      const s = mkSvg('te-bg');
      el.insertBefore(s, el.firstChild);
      const paint = () => {
        const w = el.offsetWidth, h = el.offsetHeight;
        if (!w || !h) return;
        s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        s.innerHTML = drawFn(w, h);
        if (el.isConnected) computeRestBox(el);
      };
      paintables.add(paint);
      requestAnimationFrame(paint);
      return paint;
    }

    function tag(o) {
      o = o || {};
      const hasTap = typeof o.onTap === 'function';
      const hasSayFn = typeof o.say === 'function';
      const left = o.hole === 'left';
      // 同时可点又带小喇叭时：外层用 div，里面铺一层 .te-hit 按钮，绝不嵌套 <button>
      const outerBtn = hasTap && !hasSayFn;
      const el = mkEl(outerBtn ? 'button' : 'div', 'te-tag' + (left ? ' l' : '') + (o.big ? ' big' : '') + (o.say ? ' say' : '') + (o.tick ? ' tick' : ''));
      if (outerBtn) { el.type = 'button'; el.addEventListener('click', o.onTap); }
      if (o.label) el.setAttribute('aria-label', o.label);
      if (o.tilt) at(el, { r: +o.tilt || 0 });

      let hitBtn = null;
      if (hasTap && hasSayFn) {
        hitBtn = mkEl('button', 'te-hit');
        hitBtn.type = 'button';
        hitBtn.setAttribute('aria-label', o.label || o.t || '');
        hitBtn.addEventListener('click', o.onTap);
        el.appendChild(hitBtn);
      }

      const okSpan = mkEl('span', 'ok');
      okSpan.innerHTML = icon('ok', 2.6);
      el.appendChild(okSpan);

      if (o.pic) {
        if (o.pic.nodeType === 1) { o.pic.classList.add('pic'); el.appendChild(o.pic); }
        else if (ICON_PATHS[o.pic]) { const p = mkEl('span', 'pic'); p.innerHTML = icon(o.pic); el.appendChild(p); }
        else if (/\.(webp|png|jpg|jpeg|svg)(\?|$)/i.test(String(o.pic)) || String(o.pic).includes('/')) {
          const im = mkEl('img', 'pic'); im.src = o.pic; im.alt = ''; el.appendChild(im);
        } else { const p = mkEl('span', 'pic'); p.textContent = String(o.pic); el.appendChild(p); }
      }

      const tx = mkEl('span', 'tx');
      const setTx = (t, sm, sb) => {
        tx.innerHTML = (sm ? '<small>' + esc(sm) + '</small>' : '') + esc(t == null ? '' : t) + (sb ? '<span class="sub">' + esc(sb) + '</span>' : '');
      };
      setTx(o.t, o.small, o.sub);
      el.appendChild(tx);

      let spkEl = null;
      const setSay = fn => {
        if (spkEl) { spkEl.remove(); spkEl = null; }
        if (!fn) { el.classList.remove('say'); return; }
        el.classList.add('say');
        if (typeof fn === 'function' && !outerBtn) {
          spkEl = mkEl('button', 'spk');
          spkEl.type = 'button';
          spkEl.innerHTML = icon('spk');
          spkEl.setAttribute('aria-label', o.sayLabel || 'Play');
          spkEl.addEventListener('click', e => { e.stopPropagation(); fn(e); });
        } else {
          spkEl = mkEl('span', 'spk');
          spkEl.innerHTML = icon('spk');
          if (typeof fn === 'function' && outerBtn) {
            el._sayFn = fn;
          }
        }
        el.appendChild(spkEl);
      };
      if (o.say) setSay(o.say);

      const paint = makeBg(el, (w, h) => tagSVG(w, h, left));

      el.text = (t, sm, sb) => { setTx(t, sm !== undefined ? sm : o.small, sb !== undefined ? sb : o.sub); el.classList.remove('long'); paint(); return el; };
      el.tick = yes => { el.classList.toggle('tick', yes == null ? true : !!yes); paint(); return el; };
      el.fell = yes => { el.classList.toggle('fell', yes == null ? true : !!yes); return el; };
      el.say = fn => { setSay(fn); paint(); return el; };
      el._paint = paint;
      return el;
    }

    function strip(o) {
      o = o || {};
      const lang = o.lang || cfg.lang;
      const hasTap = typeof o.onTap === 'function';
      const hasSayFn = typeof o.say === 'function';
      const outerBtn = hasTap && !hasSayFn;
      const el = mkEl(outerBtn ? 'button' : 'div', 'te-strip' + (o.small ? ' sm' : '') + (o.dye ? ' dyed' : '') + (o.say ? ' say' : '') + (o.wide ? ' wide' : ''));
      if (outerBtn) { el.type = 'button'; el.addEventListener('click', o.onTap); }
      if (o.label) el.setAttribute('aria-label', o.label);
      if (o.tilt) at(el, { r: +o.tilt || 0 });

      if (hasTap && hasSayFn) {
        const hit = mkEl('button', 'te-hit');
        hit.type = 'button';
        hit.setAttribute('aria-label', o.label || o.t || '');
        hit.addEventListener('click', o.onTap);
        el.appendChild(hit);
      }
      if (o.say) {
        const spk = mkEl(hasSayFn ? 'button' : 'span', 'spk');
        if (hasSayFn) {
          spk.type = 'button';
          spk.setAttribute('aria-label', o.sayLabel || 'Play');
          spk.addEventListener('click', e => { e.stopPropagation(); o.say(e); });
        }
        spk.innerHTML = icon('spk');
        el.appendChild(spk);
      }

      const tx = mkEl('span', 'tx');
      const tl = mkEl('span', 'tl');
      tl.setAttribute('lang', lang);
      const parts = normalizeParts(o, lang);
      tl.innerHTML = parts.map((p, idx) => renderPartHTML(p, idx, { lang, ruby: o.ruby, romaji: o.romaji !== undefined ? o.romaji : false })).join('');
      tx.appendChild(tl);
      if (o.sub) {
        const sb = mkEl('span', 'sub');
        sb.textContent = o.sub;
        tx.appendChild(sb);
      }
      el.appendChild(tx);

      // 一整句日语、中文是一块，不会自己折行：比纸条宽就把字缩到放得下，缩到 16px 还不够才折行
      const fitTx = () => {
        if (!el.isConnected || !el.clientWidth) return;
        tl.style.fontSize = ''; tl.classList.remove('wrap');
        const cs = getComputedStyle(el), spk = el.querySelector('.spk'), inner = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (spk ? spk.offsetWidth + (parseFloat(cs.columnGap) || 0) : 0);
        const need = Math.max(tl.offsetWidth, ...[...tl.children].map(c => c.offsetWidth || 0)), f = parseFloat(getComputedStyle(tl).fontSize);
        if (inner < 40 || need <= inner + 1) return;
        const z = f * inner / need;
        tl.style.fontSize = Math.max(16, Math.floor(z * 2) / 2) + 'px';
        if (z < 16) tl.classList.add('wrap');
      };
      paintables.add(fitTx);
      requestAnimationFrame(fitTx);
      const paint = makeBg(el, (w, h) => stripSVG(w, h, o.dye));
      el._paint = paint;
      return el;
    }

    function choices(list, o) {
      o = o || {};
      const el = mkEl('div', 'te-choices');
      let locked = false;
      const tags = [], ths = [];
      (list || []).forEach((it, idx) => {
        const item = typeof it === 'string' ? { t: it } : it;
        let wrongSay = null;
        const tg = tag(Object.assign({}, item, {
          hole: 'left',
          onTap: () => {
            if (wrongSay) { wrongSay(); return; }
            if (locked) return;
            if (o.onPick) o.onPick(idx, tg);
          },
        }));
        tg._setWrongSay = fn => { wrongSay = fn; };
        el.appendChild(tg);
        tags.push(tg);
      });
      // 用红线把几块牌子的左洞串成一串
      for (let i = 0; i < tags.length - 1; i++) {
        ths.push(thread(tags[i], tags[i + 1], { w: 3, sag: 0, bow: -4 }));
      }
      el.tags = tags;
      el.threads = ths;
      el.lock = yes => {
        locked = yes == null ? true : !!yes;
        tags.forEach(t => { if (!t.classList.contains('fell')) t.disabled = locked; });
        return el;
      };
      el.wrong = (i, sayFn) => {
        const tg = tags[i]; if (!tg) return el;
        tg.fell(true);
        tg.disabled = false;
        if (typeof sayFn === 'function') { tg._setWrongSay(sayFn); tg.say(true); }
        // 把连着它的那截线放松
        if (ths[i]) ths[i].mode('slack', 300);
        if (ths[i - 1]) ths[i - 1].mode('slack', 300);
        return el;
      };
      el.right = i => {
        const tg = tags[i]; if (!tg) return el;
        tg.tick(true);
        return el;
      };
      return el;
    }

    // ---------- 词块和杆子：K.rod ----------
    function rod(o) {
      o = o || {};
      const lang = o.lang || cfg.lang;
      const segs = Array.isArray(o.seg) ? o.seg : [];
      const rs = Array.isArray(o.r) ? o.r : [];
      const n = segs.length;
      const mix = Array.isArray(o.mix) && o.mix.length === n ? o.mix.slice() : segs.map((_, i) => i);
      const el = mkEl('div', 'te-rod');
      let locked = false;
      const placed = [];               // 当前挂在杆子上的原始序号
      const tileEls = [];
      const tileSizes = [];
      const rodBars = [];
      const nestEls = [];
      let slotPos = [];                // 杆子上每个槽的位置 { x, y, w, h }
      let loosePos = [];               // 下面散放每个词块的位置 { x, y, w, h }
      let rodBottomY = 80;
      let rowTight = wide && small;    // 排得紧一点（横屏手机、小屏手机上字已经缩小的时候）
      let rowMin = false;              // 小屏手机、字已经最小：行距再收一点

      // 建词块按钮
      for (let i = 0; i < n; i++) {
        const tb = mkEl('button', 'te-tile');
        tb.type = 'button';
        tb.dataset.idx = String(i);
        const ln = mkEl('span', 'ln');
        ln.setAttribute('lang', lang);
        ln.innerHTML = renderPartHTML({ t: segs[i], r: rs[i] || '' }, i, { lang, ruby: o.ruby, romaji: o.romaji !== undefined ? o.romaji : false });
        tb.appendChild(ln);
        el.appendChild(tb);
        tileEls.push(tb);
      }

      // 量所有词块真实大小，动态按「已挂上的顺序 + 剩余词块」排杆子，任意顺序挂上去都不重叠
      let lastW = 0, rowH = 56, gapX = 10;
      function packList(order, W) {
        const rows = [[]]; let rw = 0;
        order.forEach(idx => {
          const tw = tileSizes[idx].w;
          if (rows[rows.length - 1].length && rw + gapX + tw > W - 16) { rows.push([idx]); rw = tw; }
          else { rows[rows.length - 1].push(idx); rw += (rows[rows.length - 1].length > 1 ? gapX : 0) + tw; }
        });
        return rows;
      }

      function rebuildSlots(W) {
        const rest = segs.map((_, i) => i).filter(i => !placed.includes(i));
        const slotOrder = placed.concat(rest);
        const rodRows = packList(slotOrder, W);

        rodBars.forEach(r => r.remove()); rodBars.length = 0;
        nestEls.forEach(ns => ns.remove()); nestEls.length = 0;
        slotPos = [];

        const rowGap = rowMin ? 8 : rowTight ? 12 : 16;
        let y = 0;
        rodRows.forEach(row => {
          const totalW = row.reduce((s, idx) => s + tileSizes[idx].w, 0) + gapX * (row.length - 1);
          const barW = Math.min(W, Math.max(totalW + 28, Math.min(W, 200)));
          const bar = mkEl('div', 'rod');
          bar.style.left = Math.round((W - barW) / 2) + 'px';
          bar.style.top = y + 'px';
          bar.style.width = Math.round(barW) + 'px';
          el.appendChild(bar);
          rodBars.push(bar);

          let x = Math.round((W - totalW) / 2);
          const sy = y + 9;
          row.forEach(idx => {
            const sw = tileSizes[idx].w;
            const ns = mkEl('span', 'nest');
            ns.style.left = x + 'px'; ns.style.top = sy + 'px';
            ns.style.width = sw + 'px'; ns.style.height = rowH + 'px';
            el.appendChild(ns);
            nestEls.push(ns);
            slotPos.push({ x, y: sy, w: sw, h: rowH });
            x += sw + gapX;
          });
          y = sy + rowH + rowGap;
        });
        rodBottomY = y - 4;

        // 下面散放区按 mix 排好，用不重叠的行高撑开整个容器
        const looseRows = packList(mix, W);
        loosePos = new Array(n);
        y += rowTight ? 4 : 8;
        looseRows.forEach(row => {
          const totalW = row.reduce((s, idx) => s + tileSizes[idx].w, 0) + gapX * (row.length - 1);
          let x = Math.round((W - totalW) / 2);
          row.forEach(idx => {
            loosePos[idx] = { x, y, w: tileSizes[idx].w, h: rowH };
            x += tileSizes[idx].w + gapX;
          });
          y += rowH + (rowMin ? 6 : rowTight ? 8 : 12);
        });
        el.style.height = (y + 2) + 'px';
      }

      function layout(instant) {
        const W = el.clientWidth || Math.min(viewW - 36, 540);
        lastW = W;
        const hasRb = tileEls.some(tb => !!tb.querySelector('.rb'));
        // 照这个字号量一遍每块多大
        const measure = (fs, padX, minH) => {
          const padTop = hasRb ? (minH < 48 ? 15 : 18) : (minH < 48 ? 10 : 11), minW = minH < 48 ? 40 : 52;
          mz.innerHTML = '';
          for (let i = 0; i < n; i++) {
            const p = mkEl('div', 'te-tile');
            p.style.cssText = 'position:absolute;font-family:var(--te-ft);font-weight:700;font-size:' + fs + 'px;padding:' + padTop + 'px ' + padX + 'px 6px;white-space:nowrap;';
            p.innerHTML = tileEls[i].querySelector('.ln').outerHTML;
            mz.appendChild(p);
            tileSizes[i] = { w: Math.max(minW, Math.min(W - 12, p.offsetWidth)), h: Math.max(minH, p.offsetHeight) };
          }
          mz.innerHTML = '';
          rowH = Math.max(...tileSizes.map(s => s.h), minH);
        };
        const low = wide && small;
        let fs = 0;
        // 手机横过来很矮、小屏手机竖着也不高：长句子的杆子和词块会把下面的按钮顶出屏幕 → 字一号一号往小试，到放得下为止
        const all = segs.map((_, i) => i);
        const room = () => {   // 这一块里别的东西（名字卡、按钮）占掉以后还剩多高
          const pa = el.parentElement; if (!pa || !pa.clientHeight) return 0;
          const cs = getComputedStyle(pa), sib = [...pa.children].filter(c => c !== el && c.offsetHeight && getComputedStyle(c).position !== 'absolute');
          const most = parseFloat(cs.maxHeight);   // 竖着拿：沙丘最高到屏幕的四分之三（teach.css）
          const sky = curScr && curScr.dune === pa ? curScr.sky : null, tag = !wide && sky && sky.querySelector(':scope > .te-tag');   // 竖着拿：牌子下沿以下才是沙丘的，再多就盖住牌子上的字
          return Math.min(most > 0 ? most : viewH, viewH, tag ? viewH - sky.offsetTop - tag.offsetTop - tag.offsetHeight + parseFloat(cs.paddingTop) : viewH) - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - sib.reduce((h, c) => h + c.offsetHeight, 0) - sib.length * (parseFloat(cs.rowGap) || 0);
        };
        let free = large ? 0 : room();
        const sizes = low ? [[21, 12, 48], [19, 10, 44], [17, 8, 44], [16, 6, 42], [15, 5, 39]] : large ? [[30, 16, 56]] : [[small ? 24 : 27, 16, small ? 50 : 56], [22, 14, 48], [20, 12, 46], [18, 10, 44], [17, 8, 42]].concat(small && !large ? [[16, 6, 41], [15, 5, 39]] : []);
        for (let k = 0; k < sizes.length; k++) {
          const [f, padX, minH] = sizes[k];
          fs = Math.round(f * cfg.zoom);
          gapX = !low ? (minH < 48 ? 8 : 10) : (minH < 48 ? 6 : 8);
          measure(fs, padX, minH);
          if (!low && !free) break;
          const rods = packList(all, W).length, loose = packList(mix, W).length;
          rowTight = low || minH < 46; rowMin = minH < 42;
          if (free ? rods * (rowH + 9 + (rowMin ? 8 : rowTight ? 12 : 16)) + loose * (rowH + (rowMin ? 6 : rowTight ? 8 : 12)) + (rowTight ? 4 : 8) + 2 <= free : rods <= 2) break;   // 和 rebuildSlots 里排的间距一样
          // 竖着拿、最大的字放不下：先把小按钮收成一排、名字卡变小（.fit1），再缩词块上的字
          const pa = el.parentElement; if (!k && !wide && free && pa.classList.contains('te-in') && !FITS.some(c => pa.classList.contains(c))) { pa.classList.add('fit1'); longTag(pa); free = room(); k = -1; }
        }
        rebuildSlots(W);

        // 给每块画好纸条底图（带隐藏的 .band，挂上杆子才显色）
        for (let i = 0; i < n; i++) {
          const tb = tileEls[i], sz = tileSizes[i];
          tb.style.width = sz.w + 'px';
          tb.style.height = rowH + 'px';
          tb.style.fontSize = fs + 'px';
          let bg = tb.querySelector('svg.te-bg');
          if (!bg) { bg = mkSvg('te-bg'); tb.insertBefore(bg, tb.firstChild); }
          bg.setAttribute('viewBox', '0 0 ' + sz.w + ' ' + rowH);
          bg.innerHTML = stripSVG(sz.w, rowH, o.dye || 'plum', 'band');
        }
        syncPositions(instant);
      }

      // 重新算杆子上已放的词块位置（先按实际已放顺序重算槽位，绝不撞块）
      function syncPositions(instant) {
        if (lastW) rebuildSlots(lastW);
        nestEls.forEach((ns, idx) => ns.classList.toggle('nx', idx === placed.length));
        const tiltOf = i => ((i % 3) - 1) * 1.4;
        for (let i = 0; i < n; i++) {
          const pIdx = placed.indexOf(i);
          const tb = tileEls[i];
          const onRod = pIdx >= 0;
          tb.classList.toggle('on', onRod);
          const pos = onRod ? slotPos[pIdx] : loosePos[i];
          if (!pos) continue;
          const tx = pos.x + (pos.w - tileSizes[i].w) / 2;
          const ty = pos.y;
          const tr = onRod ? ((pIdx % 2 ? 1 : -1) * 1.1) : tiltOf(i);
          if (instant || reduced) at(tb, { x: tx, y: ty, r: tr, s: 1 });
          else move(tb, { x: tx, y: ty, r: tr, s: 1 }, { ms: 260, ease: 'wind' });
        }
      }

      function toggleTile(i) {
        if (locked) return;
        const pIdx = placed.indexOf(i);
        if (pIdx >= 0) {
          placed.splice(pIdx, 1);
          syncPositions(false);
          if (o.onTile) o.onTile(i, false);
          if (o.onChange) o.onChange(placed.slice());
        } else {
          placed.push(i);
          syncPositions(false);
          if (o.onTile) o.onTile(i, true);
          if (o.onChange) o.onChange(placed.slice());
          if (placed.length === n && o.onFull) o.onFull(placed.slice());
        }
      }

      // 点一下挂上 / 拿回来，也支持拖动
      tileEls.forEach((tb, i) => {
        let down = null, dragging = false, startT = null;
        tb.addEventListener('pointerdown', e => {
          if (locked || e.button > 0) return;
          down = { id: e.pointerId, x: e.clientX, y: e.clientY };
          dragging = false;
          startT = readT(tb);
          try { tb.setPointerCapture && tb.setPointerCapture(e.pointerId); } catch (_) { /* 模拟事件无活动指针 */ }
        });
        tb.addEventListener('pointermove', e => {
          if (!down || e.pointerId !== down.id) return;
          const dx = e.clientX - down.x, dy = e.clientY - down.y;
          if (!dragging && Math.hypot(dx, dy) > 8) {
            dragging = true;
            tb.classList.add('drag');
          }
          if (dragging) at(tb, { x: startT.x + dx, y: startT.y + dy, r: 0, s: 1.06 });
        });
        const endDrag = e => {
          if (!down || e.pointerId !== down.id) return;
          const wasDrag = dragging;
          down = null; dragging = false;
          tb.classList.remove('drag');
          if (!wasDrag) { toggleTile(i); return; }
          const cur = readT(tb);
          const overRod = cur.y + tileSizes[i].h * .5 < rodBottomY;
          const wasOn = placed.indexOf(i);
          if (overRod) {
            // 放到离落点最近的槽位
            let bestSlot = placed.length, bestD = 1e9;
            slotPos.forEach((sp, si) => {
              const d = Math.hypot((sp.x + sp.w / 2) - (cur.x + tileSizes[i].w / 2), (sp.y + sp.h / 2) - (cur.y + tileSizes[i].h / 2));
              if (d < bestD) { bestD = d; bestSlot = si; }
            });
            if (wasOn >= 0) placed.splice(wasOn, 1);
            placed.splice(Math.min(bestSlot, placed.length), 0, i);
            syncPositions(false);
            if (wasOn < 0 && o.onTile) o.onTile(i, true);
            if (o.onChange) o.onChange(placed.slice());
            if (placed.length === n && o.onFull) o.onFull(placed.slice());
          } else {
            if (wasOn >= 0) {
              placed.splice(wasOn, 1);
              if (o.onTile) o.onTile(i, false);
              if (o.onChange) o.onChange(placed.slice());
            }
            syncPositions(false);
          }
        };
        tb.addEventListener('pointerup', endDrag);
        tb.addEventListener('pointercancel', endDrag);
      });

      paintables.add(() => layout(true));
      requestAnimationFrame(() => layout(true));

      el.order = () => placed.slice();
      el.clear = () => {
        placed.length = 0;
        syncPositions(false);
        if (o.onChange) o.onChange([]);
        return el;
      };
      el.lock = yes => { locked = yes == null ? true : !!yes; return el; };
      el.fix = rightOrder => {
        placed.length = 0;
        (rightOrder || segs.map((_, i) => i)).forEach(i => placed.push(i));
        if (lastW) rebuildSlots(lastW);
        nestEls.forEach(ns => ns.classList.remove('nx'));
        const ps = [];
        for (let i = 0; i < n; i++) {
          const pIdx = placed.indexOf(i), tb = tileEls[i];
          tb.classList.toggle('on', pIdx >= 0);
          const pos = pIdx >= 0 ? slotPos[pIdx] : loosePos[i];
          if (!pos) continue;
          const tx = pos.x + (pos.w - tileSizes[i].w) / 2;
          ps.push(move(tb, { x: tx, y: pos.y, r: (pIdx % 2 ? 1 : -1), s: 1 }, { ms: 420, ease: 'wind', delay: pIdx * 45 }));
        }
        return Promise.all(ps);
      };
      el._rod = () => rodBars[0] || el;
      return el;
    }

    // ---------- 目标那一页的几句话：K.lines ----------
    function lines(items) {
      const el = mkEl('ol', 'te-lines');
      const lis = [];
      (items || []).forEach(it => {
        const lang = it.lang || cfg.lang;
        const li = mkEl('li', it.face ? '' : 'noface');
        const dot = mkEl('i', 'dot');
        li.appendChild(dot);
        if (it.face) {
          const im = mkEl('img', 'face');
          im.src = it.face;
          im.alt = it.name || '';
          li.appendChild(im);
        }
        const p = mkEl('p');
        const tl = mkEl('span', 'tl');
        tl.setAttribute('lang', lang);
        const parts = normalizeParts(it, lang);
        tl.innerHTML = parts.map((pt, idx) => renderPartHTML(pt, idx, { lang, ruby: it.ruby, romaji: it.romaji !== undefined ? it.romaji : false })).join('');
        p.appendChild(tl);
        if (it.sub) {
          const sb = mkEl('span', 'sub');
          sb.textContent = it.sub;
          p.appendChild(sb);
        }
        li.appendChild(p);
        makeBg(li, (w, h) => stripSVG(w, h, it.me ? 'fire' : 'sea'));
        el.appendChild(li);
        lis.push(li);
      });
      el.now = i => {
        lis.forEach((li, idx) => {
          li.classList.toggle('done', idx < i);
          li.classList.toggle('now', idx === i);
        });
        if (lis[i] && lis[i].scrollIntoView) {
          try { lis[i].scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' }); } catch (e) { /* 忽略 */ }
        }
        return el;
      };
      return el;
    }

    // ---------- 按钮、字、线轮 ----------
    function go(o) {
      o = o || {};
      const el = mkEl('button', 'te-go');
      el.type = 'button';
      if (o.label) el.setAttribute('aria-label', o.label);
      const setContent = (t, sub, ic) => {
        el.querySelectorAll(':scope > :not(svg.te-bg)').forEach(n => n.remove());
        if (ic) el.insertAdjacentHTML('beforeend', icon(ic));
        const tx = mkEl('span', 'tx');
        tx.innerHTML = esc(t == null ? '' : t) + (sub ? '<small>' + esc(sub) + '</small>' : '');
        el.appendChild(tx);
      };
      setContent(o.t, o.sub, o.icon);
      if (o.onTap) el.addEventListener('click', o.onTap);
      const paint = makeBg(el, (w, h) => goSVG(w, h));
      el.busy = yes => { const v = yes == null ? true : !!yes; el.classList.toggle('busy', v); el.disabled = v; return el; };
      el.text = (t, sub) => { setContent(t, sub, o.icon); paint(); return el; };
      return el;
    }

    function plain(o) {
      o = o || {};
      const el = mkEl('button', 'te-plain');
      el.type = 'button';
      if (o.label) el.setAttribute('aria-label', o.label);
      el.innerHTML = (o.icon ? icon(o.icon) : '') + '<span>' + esc(o.t == null ? '' : o.t) + '</span>';
      if (o.onTap) el.addEventListener('click', o.onTap);
      return el;
    }

    function side(o) {
      o = o || {};
      const el = mkEl('button', 'te-side');
      el.type = 'button';
      let handler = o.onTap || null;
      const render = cfgSide => {
        el.innerHTML = (cfgSide.icon ? icon(cfgSide.icon) : '') + '<span class="tx">' + esc(cfgSide.t == null ? '' : cfgSide.t) + '</span>';
        if (cfgSide.label) el.setAttribute('aria-label', cfgSide.label);
        else el.removeAttribute('aria-label');
        if (cfgSide.onTap !== undefined) handler = cfgSide.onTap;
      };
      render(o);
      el.addEventListener('click', e => { if (handler) handler(e); });
      el.set = next => { render(Object.assign({}, o, next || {})); return el; };
      return el;
    }

    function chip(o) {
      o = o || {};
      const el = mkEl('button', 'te-chip' + (o.face ? ' face-on' : ''));
      el.type = 'button';
      if (o.label) el.setAttribute('aria-label', o.label);
      if (o.face) {
        const im = mkEl('img', 'face'); im.src = o.face; im.alt = '';
        el.appendChild(im);
      }
      if (o.icon && !o.face) el.insertAdjacentHTML('beforeend', icon(o.icon));
      const tx = mkEl('span', 'tx'); tx.textContent = o.t == null ? '' : String(o.t);
      if (o.sub) { const sb = mkEl('span', 'sb'); sb.textContent = o.sub; const dot = mkEl('span', 'dot'); dot.textContent = ' · '; tx.prepend(sb, dot); }
      el.appendChild(tx);
      if (o.icon && o.face) el.insertAdjacentHTML('beforeend', icon(o.icon));
      if (o.onTap) el.addEventListener('click', o.onTap);
      return el;
    }

    function row(items, o) {
      o = o || {};
      const el = mkEl('div', 'te-row' + (o.even ? ' even' : '') + (o.tri ? ' tri' : '') + (o.names ? ' names' : ''));   // tri：三个并排的小按钮，横屏手机上排成一行（图标在上、字在下）
      (items || []).forEach(it => { if (it) el.appendChild(it); });
      return el;
    }

    function sayLine(text) {
      const el = mkEl('p', 'te-say');
      el.setAttribute('aria-live', 'polite');
      el.textContent = text == null ? '' : String(text);
      el.text = s => { el.textContent = s == null ? '' : String(s); return el; };
      return el;
    }
    function title(text) {
      const el = mkEl('h1', 'te-title');
      el.textContent = text == null ? '' : String(text);
      el.text = s => { el.textContent = s == null ? '' : String(s); return el; };
      return el;
    }
    function note(text) {
      const el = mkEl('p', 'te-note');
      el.textContent = text == null ? '' : String(text);
      el.text = s => { el.textContent = s == null ? '' : String(s); return el; };
      return el;
    }

    function reel(o) {
      o = o || {};
      const bare = !!o.bare;
      const el = mkEl(bare ? 'div' : 'button', 'te-reel');
      if (!bare) el.type = 'button';
      if (o.size) el.style.setProperty('--rs', o.size + 'px');
      el.setAttribute('data-st', o.state || 'ready');
      if (o.label) el.setAttribute('aria-label', o.label);
      el.innerHTML = '<i class="halo" aria-hidden="true"></i><i class="ring" aria-hidden="true"></i>' + reelSVG(bare);
      el._spin = el.querySelector('.spin');
      el._halo = el.querySelector('.halo');
      if (!bare && o.onTap) el.addEventListener('click', o.onTap);
      reels.add(el);
      el.state = (st, aria) => {
        const s = st || 'ready';
        el.setAttribute('data-st', s);
        if (!bare) el.disabled = (s === 'off' || s === 'ok');
        if (aria) el.setAttribute('aria-label', aria);
        if (s !== 'listen' && el._halo) el._halo.style.opacity = '0';
        return el;
      };
      return el;
    }

    function hand(o) {
      o = o || {};
      const el = mkEl('div', 'te-hand');
      el.appendChild(o.left || mkEl('span'));
      el.appendChild(o.reel || reel({}));
      el.appendChild(o.right || mkEl('span'));
      const s = typeof o.say === 'string' ? sayLine(o.say) : (o.say || sayLine(''));
      el.appendChild(s);
      el.say = txt => { s.text(txt); return el; };
      el.said = () => s.textContent;
      return el;
    }

    // ---------- 嘴边小喇叭、小字条、盖上来的小页 ----------
    function mouth(o) {
      o = o || {};
      const el = mkEl('button', 'te-mouth' + (o.side === 'right' ? ' right' : ''));
      el.type = 'button';
      if (o.label) el.setAttribute('aria-label', o.label);
      el.innerHTML = icon('spk') +
        '<svg class="arc" viewBox="0 0 60 78" aria-hidden="true"><g fill="none" stroke-linecap="round">' +
        '<g><path d="M46,28q-9,11 0,22" stroke="#3b2a20" stroke-width="7.2"/><path d="M46,28q-9,11 0,22" stroke="#fffaec" stroke-width="3.6"/></g>' +
        '<g><path d="M32,18q-16,21 0,42" stroke="#3b2a20" stroke-width="7.2"/><path d="M32,18q-16,21 0,42" stroke="#fffaec" stroke-width="3.6"/></g>' +
        '<g><path d="M18,8q-22,31 0,62" stroke="#3b2a20" stroke-width="7.2"/><path d="M18,8q-22,31 0,62" stroke="#fffaec" stroke-width="3.6"/></g>' +
        '</g></svg>';
      if (o.onTap) el.addEventListener('click', o.onTap);
      let atSpec = o.at || null;
      const place = spec => {
        if (spec !== undefined) atSpec = spec;
        if (!atSpec) return el;
        const p = resolvePoint(atSpec);
        if (!o.side) el.classList.toggle('right', p[0] < viewW * .35);
        at(el, { x: p[0], y: p[1] });
        return el;
      };
      el.talk = yes => { el.classList.toggle('talk', yes == null ? true : !!yes); return el; };
      el.place = place;
      el.hide = yes => { el.hidden = yes == null ? true : !!yes; return el; };
      paintables.add(() => place());
      if (atSpec) requestAnimationFrame(() => place());
      // 挂在会动的人身上（大地图上演的时候镜头会移、人会转身）：跟着走
      let seen = 0;
      const follow = () => {
        if (el.isConnected) seen = 1; else if (seen) return;
        if (typeof atSpec === 'function' && !el.hidden && el.isConnected) place();
        requestAnimationFrame(follow);
      };
      if (o.follow) requestAnimationFrame(follow);
      return el;
    }

    function toast(text, o) {
      o = o || {};
      rootEl.querySelectorAll('.te-toast').forEach(n => n.remove());
      const wrap = mkEl('div', 'te-toast' + (o.up ? ' up' : ''));   // up：靠到最上面一排（✕ 旁边），不盖住下面刚亮出来的字
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-live', 'polite');
      const card = mkEl('div', 'te-strip');
      if (o.icon) card.insertAdjacentHTML('beforeend', icon(o.icon));
      const tx = mkEl('span', 'tx'); tx.textContent = String(text == null ? '' : text);
      card.appendChild(tx);
      if (o.act) {
        const ab = mkEl('button', 'act');
        ab.type = 'button'; ab.textContent = String(o.act);
        ab.addEventListener('click', e => { e.stopPropagation(); close(); if (o.onTap) o.onTap(e); });
        card.appendChild(ab);
      } else if (o.onTap) {
        card.addEventListener('click', e => { close(); o.onTap(e); });
      }
      makeBg(card, (w, h) => stripSVG(w, h, o.dye || 'sun'));
      wrap.appendChild(card);
      rootEl.appendChild(wrap);
      move(wrap, { y: 0, o: 1 }, { from: { y: -12, o: 0 }, ms: 220, ease: 'soft' });
      let tm = 0;
      function close() {
        clearTimeout(tm);
        if (!wrap.isConnected) return;
        move(wrap, { y: -10, o: 0 }, { ms: 180, ease: 'soft' }).then(() => wrap.remove());
      }
      const ms = o.ms == null ? 3200 : +o.ms;
      if (ms > 0) tm = setTimeout(close, ms);
      wrap.close = close;
      return wrap;
    }

    function sheet(o) {
      o = o || {};
      rootEl.querySelectorAll('.te-cover').forEach(n => n.remove());
      const cover = mkEl('div', 'te-cover');
      cover.setAttribute('role', 'dialog');
      cover.setAttribute('aria-modal', 'true');
      const dim = mkEl('button', 'dim');
      dim.type = 'button'; dim.setAttribute('aria-label', o.closeLabel || 'Close');
      const duneWrap = mkEl('section', 'te-dune');
      buildSand(duneWrap, true);
      const inner = mkEl('div', 'te-in');
      if (o.title) inner.appendChild(title(o.title));
      const rowsBox = mkEl('div', 'rows');
      (o.rows || []).forEach(r => {
        const tg = tag({
          t: r.t, sub: r.sub, hole: 'left', pic: r.icon, tick: !!r.on,
          onTap: () => { if (r.onTap) r.onTap(tg); },
        });
        rowsBox.appendChild(tg);
      });
      inner.appendChild(rowsBox);
      if (o.go) {
        const gOpt = typeof o.go === 'string' ? { t: o.go, onTap: () => close() } : Object.assign({}, o.go, { onTap: () => { if (o.go.onTap) o.go.onTap(); close(); } });
        inner.appendChild(go(gOpt));
      }
      if (o.note) inner.appendChild(note(o.note));
      duneWrap.appendChild(inner);
      cover.append(dim, duneWrap);
      rootEl.appendChild(cover);

      const onKey = e => { if (e.key === 'Escape') close(); };
      document.addEventListener('keydown', onKey);
      let closed = false;
      function close() {
        if (closed) return;
        closed = true;
        document.removeEventListener('keydown', onKey);
        const exitTo = wide ? { x: 40, o: 0 } : { y: 40, o: 0 };
        Promise.all([
          move(dim, { o: 0 }, { ms: 160 }),
          move(duneWrap, exitTo, { ms: 180, ease: 'soft' }),
        ]).then(() => { cover.remove(); if (o.onClose) o.onClose(); });
      }
      dim.addEventListener('click', close);
      move(dim, { o: .34 }, { from: { o: 0 }, ms: 180 });
      move(duneWrap, { x: 0, y: 0, o: 1 }, { from: wide ? { x: 60, o: 0 } : { y: 60, o: 0 }, ms: 260, ease: 'wind' });
      return { el: cover, close };
    }

    // ---------- 会动的四件事：都可以点一下跳到结尾，都支持 K.freeze(t) ----------
    // 每一段用统一时间轴驱动，方便精确停在任意毫秒
    function runTimeline(durationMs, onFrame, onDone) {
      const start = clockNow();
      let finished = false, resolveP;
      const done = () => {
        if (finished) return;
        finished = true;
        const idx = fxActive.indexOf(entry);
        if (idx >= 0) fxActive.splice(idx, 1);
        const ai = anims.indexOf(animObj);
        if (ai >= 0) anims.splice(ai, 1);
        try { onFrame(durationMs); } catch (e) { /* 忽略 */ }
        try { if (onDone) onDone(); } catch (e) { /* 忽略 */ }
        dirtyDraw = true;
        if (!rafId) drawThreads(clockNow());
        resolveP();
      };
      const animObj = {
        kind: 'fx', start, ms: durationMs,
        step(now) {
          const t = clamp(now - start, 0, durationMs);
          onFrame(t);
          if (t >= durationMs) { done(); return true; }
          return false;
        },
        finish: done,
      };
      const entry = { start, ms: durationMs, onFrame, finish: done };
      const p = new Promise(r => { resolveP = r; });
      fxActive.push(entry);
      // 马上画第 0 毫秒的起势
      onFrame(0);
      addAnim(animObj);
      return p;
    }

    // 在一段动画里按关键帧表插值（[时间ms, 值, 缓动名]）
    function kf(t, keys) {
      if (t <= keys[0][0]) return keys[0][1];
      for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i], b = keys[i + 1];
        if (t <= b[0]) {
          const u = (t - a[0]) / Math.max(1, b[0] - a[0]);
          const e = getEase(b[2] || 'soft')(clamp(u, 0, 1));
          return a[1] + (b[1] - a[1]) * e;
        }
      }
      return keys[keys.length - 1][1];
    }

    // 点一下屏幕就跳过正在演的四件事
    const onRootPointerDown = () => { if (fxActive.length) skip(); };
    rootEl.addEventListener('pointerdown', onRootPointerDown, true);

    function skip() {
      const list = fxActive.slice();
      list.forEach(e => e.finish());
      const rest = anims.slice();
      anims.length = 0;
      rest.forEach(a => { if (a.finish) a.finish(); else if (a.resolve) a.resolve(); });
      dirtyDraw = true;
      if (!rafId) drawThreads(clockNow());
    }

    const fx = {
      // 1. 一个回声回来了（2.3 秒）
      back(o) {
        o = o || {};
        const k = o.kite, tg = o.tag, tr = o.train, idx = o.i, th = o.thread && o.thread._th;
        const from = o.from || [-150, 130];
        const endR = k ? readT(k).r : 0;
        if (reduced) {
          return runTimeline(220, t => {
            const p = EASE.soft(t / 220);
            if (k) { at(k, { x: 0, y: 0, r: endR, s: 1, o: p }); k.dye(1, 0); }
            if (tg) at(tg, { x: 0, y: 0, r: 0, s: 1, o: p });
          }, () => { if (tr && idx != null) tr.on(idx, true); });
        }
        let trainPopped = false;
        if (k) k.dye(0, 0);
        return runTimeline(2300, t => {
          if (k) {
            const kx = kf(t, [[0, from[0]], [470, 70, 'inOut'], [756, -8, 'wind'], [1050, 0, 'soft']]);
            const ky = kf(t, [[0, from[1]], [470, -60, 'inOut'], [756, 14, 'wind'], [1050, 0, 'soft']]);
            const kr = kf(t, [[0, -38], [470, 17, 'inOut'], [756, -6, 'wind'], [1050, endR, 'soft']]);
            const ks = kf(t, [[0, .16], [470, .66, 'inOut'], [756, 1.03, 'wind'], [1050, 1, 'soft']]);
            const ko = kf(t, [[0, 0], [130, 1, 'linear']]);
            at(k, { x: kx, y: ky, r: kr, s: ks, o: ko });
            // 1050–2100ms 染色往上爬
            const fill = kf(t, [[0, 0], [1050, 0], [2100, 1, 'soft']]);
            k.dye(fill, 0);
          }
          if (th) {
            th.twang = kf(t, [[0, 0], [720, 0], [840, 1.35, 'out'], [1120, .6, 'soft'], [1720, 0, 'soft']]);
            if (th.twang > 0.01 && th.mode === 'plain') th.mode = 'voice';
            if (t >= 1720 && th.twang === 0) th.twang = 0;
          }
          if (tg) {
            const tr0 = kf(t, [[0, 16], [860, 16], [1220, -6, 'wind'], [1460, 0, 'soft']]);
            const ty = kf(t, [[0, -14], [860, -14], [1460, 0, 'wind']]);
            const to = kf(t, [[0, 0], [860, 0], [1040, 1, 'linear']]);
            at(tg, { x: 0, y: ty, r: tr0, s: 1, o: to });
          }
          if (t >= 1850 && !trainPopped) {
            trainPopped = true;
            if (tr && idx != null) tr.on(idx, true);
          }
        }, () => {
          if (th) th.twang = 0;
          if (k) { at(k, { x: 0, y: 0, r: endR, s: 1, o: 1 }); k.dye(1, 0); }
          if (tg) at(tg, { x: 0, y: 0, r: 0, s: 1, o: 1 });
          if (tr && idx != null && !trainPopped) tr.on(idx, true);
        });
      },

      // 2. 不是这个（1.7 秒）：错牌松线落沙；对牌解开飞向风筝，落位后变成挂在风筝底结上的紧凑顶洞牌（不挡人脸）
      nope(o) {
        o = o || {};
        const ch = o.choices, k = o.kite;
        const wrongEl = typeof o.wrong === 'number' ? (ch && ch.tags[o.wrong]) : o.wrong;
        const rightEl = typeof o.right === 'number' ? (ch && ch.tags[o.right]) : o.right;
        const thenEls = o.then ? (Array.isArray(o.then) ? o.then : [o.then]) : [];

        // 在天空风筝底下建一块紧凑顶洞牌，飞到位时无缝接棒，不留左洞空尾巴也不挡岛民的脸
        let tiedTag = null;
        if (rightEl && k && curScr && curScr.sky) {
          const rightTx = rightEl.querySelector('.tx');
          tiedTag = tag({ t: rightTx ? rightTx.textContent.trim() : '', tick: true });
          tiedTag.style.maxWidth = Math.min(viewW - 48, 280) + 'px';
          curScr.sky.appendChild(tiedTag);
          tiedTag._paint && tiedTag._paint();
          at(tiedTag, { o: 0, s: .92 });
        }

        // 动画前量一次终点偏移（绝不在每帧量）
        let rx = 0, ry = 0, ts = .75;
        if (rightEl && k) {
          const tb = tiedTag ? computeRestBox(tiedTag) : null;
          const kb = computeRestBox(k), rb = computeRestBox(rightEl);
          if (tb && rb) {
            ts = clamp(tb.w / Math.max(1, rb.w), .55, .95);
            rx = (tb.x + tb.w / 2) - (rb.x + rb.ox + (rb.w / 2 - rb.ox) * ts);
            ry = (tb.y + tb.h / 2) - (rb.y + rb.oy + (rb.h / 2 - rb.oy) * ts);
          } else if (kb && rb) {
            ts = clamp((kb.w + 16) / Math.max(1, rb.w), .65, 1);
            rx = (kb.x + kb.w / 2) - (rb.x + rb.ox + (rb.w / 2 - rb.ox) * ts);
            ry = (kb.y + kb.h + 14) - (rb.y + rb.oy - rb.oy * ts);
          }
        }
        if (ch && typeof o.wrong === 'number') ch.wrong(o.wrong, o.wrongSay);
        else if (wrongEl && wrongEl.fell) wrongEl.fell(true);

        const oldThs = ch && ch.threads ? ch.threads.filter(h => h._th && (h._th.a === rightEl || h._th.b === rightEl)) : [];
        const tieTh = (k && (tiedTag || rightEl)) ? thread(k, tiedTag || [rightEl, 't', 0, 6], { opacity: 0, w: 3 }) : null;

        if (reduced) {
          oldThs.forEach(h => h.hide(true));
          return runTimeline(220, t => {
            const p = EASE.soft(t / 220);
            if (wrongEl) at(wrongEl, { y: 4, r: -4 });
            if (tiedTag) { at(tiedTag, { o: p, s: 1 }); if (rightEl) at(rightEl, { o: 0 }); }
            else if (rightEl) { at(rightEl, { x: rx, y: ry, r: 0, s: ts, o: p }); rightEl.tick && rightEl.tick(true); }
            if (tieTh) tieTh.set({ opacity: p });
            thenEls.forEach(e => at(e, { o: p }));
          });
        }
        return runTimeline(1700, t => {
          if (wrongEl) {
            const wy = kf(t, [[0, -10], [120, -7, 'soft'], [190, -10, 'soft'], [500, 5, 'drop'], [620, 0, 'soft'], [720, 3, 'soft']]);
            const wr = kf(t, [[0, 0], [190, 2.5, 'soft'], [500, -7, 'drop'], [620, -4, 'soft'], [720, -5, 'soft']]);
            at(wrongEl, { y: wy, r: wr });
          }
          const oldOp = kf(t, [[0, 1], [460, 1], [580, 0, 'linear']]);
          oldThs.forEach(h => h.set({ opacity: oldOp }));
          if (rightEl) {
            const x = kf(t, [[0, 0], [500, 0], [1220, rx, 'soft']]);
            const y = kf(t, [[0, 0], [500, 0], [670, -14, 'soft'], [1080, ry - 9, 'soft'], [1220, ry, 'soft']]);
            const r = kf(t, [[0, 0], [500, 0], [670, -4, 'soft'], [1080, 3, 'soft'], [1220, 0, 'soft']]);
            const s = kf(t, [[0, 1], [500, 1], [670, Math.min(.9, ts + .1), 'soft'], [1220, ts, 'soft']]);
            const rop = tiedTag ? kf(t, [[0, 1], [1080, 1], [1230, 0, 'linear']]) : 1;
            at(rightEl, { x, y, r, s, o: rop });
          }
          if (tiedTag) {
            const to = kf(t, [[0, 0], [1090, 0], [1240, 1, 'soft']]);
            const tsc = kf(t, [[0, .92], [1090, .92], [1280, 1, 'wind']]);
            at(tiedTag, { o: to, s: tsc });
          }
          if (tieTh) tieTh.set({ opacity: kf(t, [[0, 0], [1120, 0], [1300, 1, 'linear']]) });
          thenEls.forEach((e, i) => {
            const t0 = 1200 + i * 140;
            at(e, { y: kf(t, [[0, 10], [t0, 10], [t0 + 300, 0, 'soft']]), o: kf(t, [[0, 0], [t0, 0], [t0 + 300, 1, 'soft']]) });
          });
        }, () => {
          oldThs.forEach(h => h.hide(true));
          if (wrongEl) at(wrongEl, { y: 3, r: -5 });
          if (tiedTag) { at(tiedTag, { o: 1, s: 1 }); if (rightEl) at(rightEl, { x: rx, y: ry, r: 0, s: ts, o: 0 }); }
          else if (rightEl) { at(rightEl, { x: rx, y: ry, r: 0, s: ts, o: 1 }); rightEl.tick && rightEl.tick(true); }
          if (tieTh) tieTh.set({ opacity: 1 });
          thenEls.forEach(e => at(e, { y: 0, o: 1 }));
        });
      },

      // 就是这个：直接飞上去系好
      yes(o) {
        o = o || {};
        const ch = o.choices, k = o.kite;
        const rightEl = typeof o.right === 'number' ? (ch && ch.tags[o.right]) : o.right;
        const thenEls = o.then ? (Array.isArray(o.then) ? o.then : [o.then]) : [];
        let tiedTag = null;
        if (rightEl && k && curScr && curScr.sky) {
          const rightTx = rightEl.querySelector('.tx');
          tiedTag = tag({ t: rightTx ? rightTx.textContent.trim() : '', tick: true });
          tiedTag.style.maxWidth = Math.min(viewW - 48, 280) + 'px';
          curScr.sky.appendChild(tiedTag);
          tiedTag._paint && tiedTag._paint();
          at(tiedTag, { o: 0, s: .92 });
        }
        let rx = 0, ry = 0, ts = .75;
        if (rightEl && k) {
          const tb = tiedTag ? computeRestBox(tiedTag) : null;
          const kb = computeRestBox(k), rb = computeRestBox(rightEl);
          if (tb && rb) {
            ts = clamp(tb.w / Math.max(1, rb.w), .55, .95);
            rx = (tb.x + tb.w / 2) - (rb.x + rb.ox + (rb.w / 2 - rb.ox) * ts);
            ry = (tb.y + tb.h / 2) - (rb.y + rb.oy + (rb.h / 2 - rb.oy) * ts);
          } else if (kb && rb) {
            ts = clamp((kb.w + 16) / Math.max(1, rb.w), .65, 1);
            rx = (kb.x + kb.w / 2) - (rb.x + rb.ox + (rb.w / 2 - rb.ox) * ts);
            ry = (kb.y + kb.h + 14) - (rb.y + rb.oy - rb.oy * ts);
          }
        }
        const others = ch ? ch.tags.filter(t => t !== rightEl) : [];
        const oldThs = ch && ch.threads ? ch.threads.filter(h => h._th && (h._th.a === rightEl || h._th.b === rightEl)) : [];
        const tieTh = (k && (tiedTag || rightEl)) ? thread(k, tiedTag || [rightEl, 't', 0, 6], { opacity: 0, w: 3 }) : null;
        const dur = reduced ? 220 : 880;
        return runTimeline(dur, t => {
          const p = EASE.soft(t / dur);
          others.forEach(e => at(e, { o: Math.max(.35, 1 - p * .65) }));
          oldThs.forEach(h => h.set({ opacity: Math.max(0, 1 - p * 4) }));
          if (rightEl) {
            if (reduced) at(rightEl, { x: rx, y: ry, r: 0, s: ts, o: tiedTag ? 0 : p });
            else {
              at(rightEl, {
                x: kf(t, [[0, 0], [640, rx, 'wind']]),
                y: kf(t, [[0, 0], [640, ry, 'wind']]),
                r: kf(t, [[0, 0], [320, -4, 'soft'], [640, 0, 'soft']]),
                s: kf(t, [[0, 1], [640, ts, 'soft']]),
                o: tiedTag ? kf(t, [[0, 1], [520, 1], [660, 0, 'linear']]) : 1,
              });
            }
          }
          if (tiedTag) {
            at(tiedTag, {
              o: reduced ? p : kf(t, [[0, 0], [530, 0], [680, 1, 'soft']]),
              s: reduced ? 1 : kf(t, [[0, .92], [530, .92], [720, 1, 'wind']]),
            });
          }
          if (tieTh) tieTh.set({ opacity: kf(t, [[0, 0], [dur * .58, 0], [dur * .82, 1, 'linear']]) });
          thenEls.forEach(e => at(e, { y: reduced ? 0 : (1 - p) * 10, o: p }));
        }, () => {
          oldThs.forEach(h => h.hide(true));
          if (tiedTag) { at(tiedTag, { o: 1, s: 1 }); if (rightEl) at(rightEl, { x: rx, y: ry, r: 0, s: ts, o: 0 }); }
          else if (rightEl) { at(rightEl, { x: rx, y: ry, r: 0, s: ts, o: 1 }); rightEl.tick && rightEl.tick(true); }
          if (tieTh) tieTh.set({ opacity: 1 });
          thenEls.forEach(e => at(e, { y: 0, o: 1 }));
        });
      },

      // 3. 话筒听到了：字显出来、颜色染满、风筝抬一下
      heard(o) {
        o = o || {};
        const k = o.kite, rl = o.reel, full = o.full == null ? 1 : +o.full;
        if (k) k.ink('all');
        if (rl && rl.state && rl.getAttribute('data-st') !== 'ok') rl.state('ready');
        const ps = [];
        if (k) ps.push(k.dye(full, reduced ? 0 : 480));
        if (k && !reduced) ps.push(k.lift());
        return Promise.all(ps);
      },

      // 4. 有东西打开了（3.4 秒）
      open(o) {
        o = o || {};
        const str = o.string, guard = o.guard, next = o.next, tg = o.tag;
        const thenEls = o.then ? (Array.isArray(o.then) ? o.then : [o.then]) : [];
        let ropeTh = null;
        if (Array.isArray(o.rope) && o.rope.length >= 2) {
          ropeTh = thread(o.rope[0], o.rope[1], { sag: 6, rope: 26, w: 3.6, flags: 8, back: true });
        } else if (o.rope && o.rope._th) {
          ropeTh = o.rope;
          ropeTh.set({ rope: ropeTh._th.rope || 26, ropeAmt: 1 });
        }
        const kites = (str && str.kites) || [];
        // 每只小风筝飞起前的起点（靠右边拦路绳处）
        const startOff = kites.map((m, i) => {
          const b = computeRestBox(m) || { x: 0, y: 0, w: 30, h: 30 };
          const sx = viewW * .94 + i * 32 - (b.x + b.w / 2);
          const sy = viewH * .58 + (i % 2 ? 16 : 0) - (b.y + b.h / 2);
          return [sx, sy];
        });
        let guardCalled = false;

        const nextR = next ? readT(next).r : 0;
        if (reduced) {
          return runTimeline(240, t => {
            const p = EASE.soft(t / 240);
            if (ropeTh) ropeTh.set({ ropeAmt: 0 });
            kites.forEach(m => at(m, { x: 0, y: 0, r: 0, o: p }));
            if (guard && typeof guard !== 'function') at(guard, { x: -80, o: 1 });
            if (next) at(next, { x: 0, y: 0, r: nextR, s: 1, o: p });
            if (tg) at(tg, { x: 0, y: 0, r: 0, s: 1, o: p });
            thenEls.forEach(e => at(e, { y: 0, o: p }));
          }, () => { if (typeof guard === 'function' && !guardCalled) { guardCalled = true; guard(1); } });
        }

        return runTimeline(3400, t => {
          if (ropeTh) ropeTh.set({ ropeAmt: kf(t, [[0, 1], [350, 1], [1450, 0, 'soft']]) });
          kites.forEach((m, i) => {
            const d0 = 300 + i * 70, sx = startOff[i][0], sy = startOff[i][1];
            const x = kf(t, [[0, sx], [d0, sx], [d0 + 470, sx * .7, 'soft'], [d0 + 1080, 0, 'soft'], [d0 + 1350, 0, 'soft']]);
            const y = kf(t, [[0, sy], [d0, sy], [d0 + 470, sy * .86, 'soft'], [d0 + 1080, -10, 'wind'], [d0 + 1350, 0, 'soft']]);
            const r = kf(t, [[0, 30], [d0, 30], [d0 + 470, -12, 'soft'], [d0 + 1080, 5, 'soft'], [d0 + 1350, (i % 2 ? 6 : -7), 'soft']]);
            at(m, { x, y, r });
          });
          if (guard) {
            const gp = kf(t, [[0, 0], [500, 0], [1600, 1, 'soft']]);
            if (typeof guard === 'function') {
              guard(gp);
              if (gp >= 1) guardCalled = true;
            } else {
              const bob = Math.sin(gp * Math.PI * 4) * -4;
              at(guard, { x: -viewW * .24 * gp, y: bob });
            }
          }
          thenEls.forEach((e, i) => {
            const t0 = 1700 + i * 150;
            at(e, { y: kf(t, [[0, 10], [t0, 10], [t0 + 350, 0, 'soft']]), o: kf(t, [[0, 0], [t0, 0], [t0 + 350, 1, 'soft']]) });
          });
          if (next) {
            const nt = Math.max(0, t - 2100);
            const kx = kf(nt, [[0, -140], [450, 60, 'inOut'], [720, -6, 'wind'], [1000, 0, 'soft']]);
            const ky = kf(nt, [[0, 120], [450, -50, 'inOut'], [720, 12, 'wind'], [1000, 0, 'soft']]);
            const kr = kf(nt, [[0, -34], [450, 15, 'inOut'], [720, -5, 'wind'], [1000, nextR, 'soft']]);
            const ks = kf(nt, [[0, .18], [450, .68, 'inOut'], [720, 1.03, 'wind'], [1000, 1, 'soft']]);
            const ko = t < 2100 ? 0 : kf(nt, [[0, 0], [130, 1, 'linear']]);
            at(next, { x: kx, y: ky, r: kr, s: ks, o: ko });
          }
          if (tg) {
            const tr0 = kf(t, [[0, 16], [2750, 16], [3120, -6, 'wind'], [3350, 0, 'soft']]);
            const ty = kf(t, [[0, -14], [2750, -14], [3350, 0, 'wind']]);
            const to = kf(t, [[0, 0], [2750, 0], [2950, 1, 'linear']]);
            at(tg, { x: 0, y: ty, r: tr0, s: 1, o: to });
          }
        }, () => {
          if (ropeTh) ropeTh.set({ ropeAmt: 0 });
          kites.forEach((m, i) => at(m, { x: 0, y: 0, r: i % 2 ? 6 : -7, o: 1 }));
          if (typeof guard === 'function' && !guardCalled) guard(1);
          else if (guard && typeof guard !== 'function') at(guard, { x: -viewW * .24, y: 0 });
          if (next) at(next, { x: 0, y: 0, r: nextR, s: 1, o: 1 });
          if (tg) at(tg, { x: 0, y: 0, r: 0, s: 1, o: 1 });
          thenEls.forEach(e => at(e, { y: 0, o: 1 }));
        });
      },

      // 一个个淡进来
      show(els, o) {
        o = o || {};
        const arr = (Array.isArray(els) ? els : [els]).filter(Boolean);
        const stagger = reduced ? 0 : (o.stagger == null ? 90 : +o.stagger);
        const ms = reduced ? 200 : (o.ms == null ? 280 : +o.ms);
        return Promise.all(arr.map((e, i) => move(e, { y: 0, o: 1 }, { from: { y: reduced ? 0 : 10, o: 0 }, ms, delay: i * stagger, ease: 'soft' })));
      },
    };

    // 停在指定毫秒（截图和测试用：同步定格四件事、音量波纹与独立位移）
    function freeze(t) {
      if (t == null) {
        frozenT = null;
        rootEl.classList.remove('te-still');
        if (needsLoop()) wake();
        return;
      }
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      frozenT = +t || 0;
      rootEl.classList.add('te-still');
      lvMe = talkMe ? Math.max(targetMe, .25 + .65 * Math.abs(Math.sin(frozenT * .0068)) * Math.abs(Math.sin(frozenT * .0027 + .8))) : targetMe;
      lvThey = talkThey ? Math.max(targetThey, .25 + .65 * Math.abs(Math.sin(frozenT * .0061 + .5)) * Math.abs(Math.sin(frozenT * .0024 + 1.3))) : targetThey;
      inTick = true;
      fxActive.forEach(e => {
        try { e.onFrame(clamp(frozenT, 0, e.ms)); } catch (err) { /* 忽略 */ }
      });
      anims.forEach(a => {
        if (a.kind !== 'fx') { try { a.step(a.start + frozenT); } catch (err) { /* 忽略 */ } }
      });
      inTick = false;
      if (reels.size && !reduced && lvMe > 0.005) {
        const ang = -(frozenT * .16) % 360;
        reels.forEach(r => {
          if (r.getAttribute('data-st') === 'listen' && r._spin) r._spin.style.transform = 'rotate(' + f1(ang) + 'deg)';
        });
      }
      dirtyDraw = true;
      drawThreads(frozenT);
    }

    function destroy() {
      skip();
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      if (ro) ro.disconnect();
      if (mo) mo.disconnect();
      if (mql && mql.removeEventListener) mql.removeEventListener('change', onMql);
      rootEl.removeEventListener('pointerdown', onRootPointerDown, true);
      clearScreen();
      cvBack.remove(); cvFront.remove(); mz.remove();
      rootEl.classList.remove('te', 'te-w', 'te-s', 'te-l', 'te-calm', 'te-still');
      rootEl.style.position = prevPos;
      if (prevLang == null) rootEl.removeAttribute('lang'); else rootEl.setAttribute('lang', prevLang);
      if (prevZ) rootEl.style.setProperty('--z', prevZ); else rootEl.style.removeProperty('--z');
    }

    // 初始量一次尺寸，字体好了自动再重排一次
    updateSize();
    const ready = (document.fonts && document.fonts.ready)
      ? Promise.race([
          Promise.all([
            document.fonts.load('700 30px "Baloo 2"').catch(() => 0),
            document.fonts.load('800 30px "Baloo 2"').catch(() => 0),
            document.fonts.load('700 20px "Nunito"').catch(() => 0),
            document.fonts.load('800 20px "Nunito"').catch(() => 0),
            document.fonts.ready,
          ]),
          new Promise(r => setTimeout(r, 1500)),
        ]).then(() => { repaintAll(); refreshBoxes(); drawThreads(clockNow()); })
      : Promise.resolve();

    const api = {
      ready, screen, view, skyRects, figures: fn => { figures = fn; }, redraw, onLayout: fn => { paintables.add(fn); }, fit: fitDune, kite, mini, look, train, turns, string: kiteString, stack,
      tag, strip, choices, rod, lines, go, plain, side, chip, row, say: sayLine, title, note,
      reel, hand, level, talk, thread, mouth, toast, sheet, fx, move, at, skip, touch, freeze, destroy,
      get busy() { return fxActive.length > 0; },
      get reduced() { return reduced; },
      set reduced(v) {
        opts.reduced = !!v; reduced = !!v;
        rootEl.classList.toggle('te-calm', reduced);
        drawThreads(clockNow());
      },
    };
    return api;
  }

  const api = { mount, icon, ICONS, ruby, DYE, PATS, look };
  if (typeof window !== 'undefined') window.TeachKite = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
