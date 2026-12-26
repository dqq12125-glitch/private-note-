// 回声岛 · iPad（window.EchoPad）：iPad 上才有的东西都在这一个文件里——整页放大、画质和清晰度、界面上的「手机」换成 iPad、几条样式。
// 只认一个记号：外壳给的 window.ECHO_IPAD（echo-native.js，iPad 上才有）；网页里看用 ?ipad=1。
// 不是 iPad 时这个文件一行都不做：没有 window.EchoPad、不加 class、不动 viewport——手机上一个像素也不许变（tests/ipad.test.js 核对）。
// 排在 index.html 的 viewport 那一行后面、别的样式和脚本前面：第一次排版就是放大好的。
//
// 怎么放大（老板 2026-12-25：iPad 只用横屏）：用手机横屏那套排版，把网页的高度定在 575 左右（style.css 里所有
// (orientation: landscape) and (max-height: 600px) 的两栏排版就生效），宽度按比例，写在 viewport 的 initial-scale 里：
//   mini 1133×744 → 876×575，Air 1180×820 → 827×575，Pro 13 寸 1376×1032 → 767×575
// 为什么改 viewport、不用 WKWebView.pageZoom：viewport 缩放是网页在 iPhone / iPad 上一直就有的那条路，触摸坐标、媒体查询、键盘弹出来时
// 滚到输入框都是系统照着算的，字和图按放大后的大小重新画、不糊；pageZoom 在各个系统版本里 devicePixelRatio、媒体查询的算法不一样。
// 要外壳把网页定成「手机版」（preferredContentMode = .mobile，GameViewController.swift）：iPad 默认的「电脑版」不认 viewport。
(function (root) {
  'use strict';
  let on = root.ECHO_IPAD === true;
  try { on = on || /[?&]ipad=1\b/.test(root.location.search); } catch (e) { /* 没有页面 */ }
  if (!on) return;
  const doc = root.document, boot = (root.__ECHO_BOOT && root.__ECHO_BOOT.pad) || null;
  root.ECHO_IPAD = true;
  doc.documentElement.classList.add('ipad');

  // ---------- 整页放大 ----------
  const TALL = 575, WIDE = 667;   // 横着：高 575（< 600，两栏排版才生效）；宽不少于 667（手机横屏里最窄的 iPhone SE）
  // 画面有多大（点）→ 放大几倍。横着是平常的样子；竖的、很窄的只有以后系统不认「只要全屏」、窗口被缩小时才有：
  // 按手机竖屏的大小放（能用就行），不缩小（最小 1 倍）
  function scaleFor(w, h) {
    const z = w > h ? Math.min(h / TALL, w / WIDE) : Math.min(w / 430, h / 760);
    return Math.max(1, Math.min(2.6, z));
  }
  // 宽是整数时高多半带零头（767×575.25），网页只铺到 575，下面露出一两个像素的底色（2026-12-25 模拟器上看到）。
  // 旁边 4 个点以内有宽高都凑得整的就用它：13 寸 768×576、Air 826×574；没有（mini 差 0.3 个点）就照旧
  function snug(w, h, cw) {
    for (let d = 0; d <= 4; d++) for (const c of [cw + d, cw - d]) { const x = h * c / w; if (c >= WIDE && x - Math.floor(x + 1e-6) < 0.02) return c; }
    return cw;
  }
  const now = { w: 0, h: 0, z: 1, cw: 0, ch: 0 };
  const seen = () => {   // 没有外壳（?ipad=1）：窗口的大小 = 网页的大小 × 现在放大了几倍
    const vv = root.visualViewport, k = (vv && vv.scale) || 1;
    return now.w ? { w: Math.round(root.innerWidth * k), h: Math.round(root.innerHeight * k) } : { w: root.screen.width, h: root.screen.height };
  };
  // 外壳在画面大小变了的时候也叫它（GameViewController 的 viewDidLayoutSubviews）
  function fit(w, h) {
    if (!(w > 0 && h > 0) || (Math.abs(w - now.w) < 4 && Math.abs(h - now.h) < 4)) return now.z;   // 差三四个点不算变：网页里倒算回来的大小有零头
    const cw = snug(w, h, Math.round(w / scaleFor(w, h))), z = w / cw;   // 宽度凑成整数，右边不留缝；高也尽量是整数，下面不留缝
    now.w = w; now.h = h; now.z = z; now.cw = cw; now.ch = Math.round(h / z);
    const m = doc.querySelector('meta[name=viewport]'), k = (Math.floor(z * 1e7) / 1e7).toFixed(7);   // 只往小里舍：舍大了宽度少一个点，右边露缝
    if (m) m.setAttribute('content', 'initial-scale=' + k + ',minimum-scale=' + k + ',maximum-scale=' + k + ',user-scalable=no,shrink-to-fit=no,viewport-fit=cover');
    return z;
  }
  const first = boot && boot.w > 0 ? boot : seen();
  fit(+first.w, +first.h);
  if (!boot) root.addEventListener('resize', () => { const s = seen(); fit(s.w, s.h); });

  // ---------- 画布画多细 ----------
  // 整页放大以后，网页里的 1 个像素在屏幕上占 z × 2 个点，浏览器的 devicePixelRatio 不算这个 z。老老实实按 2 画会糊，按 z × 2 画（13 寸 2752×2064）显卡吃不消。
  //   · 平常的画布（风筝线、彩带、2D 地图）：最多 2.4 倍——13 寸 1840×1380，比 iPhone 大屏按 3 倍画的 2868×1320 还少
  //   · 3D（大地图、对战）：每一档比手机的画细一些（dpr）。精美 2 → 2.4、标准 1.5 → 2、省电 1 → 1.4：
  //     标准档在 Air 上 1654×1150。不加的话标准档每寸只有手机的一半那么细，屏幕大、一眼看得出糊
  const DPR = (boot && +boot.scale) || root.devicePixelRatio || 2, CAP = 2.4;
  try { Object.defineProperty(root, 'devicePixelRatio', { configurable: true, get: () => Math.min(CAP, DPR * now.z) }); } catch (e) { /* 改不了就按 2 画 */ }
  const dpr = q => Math.min(q * now.z, q >= 2 ? 2.4 : q >= 1.5 ? 2 : 1.4);
  const sharp = Q => Object.assign({}, Q, { dpr: dpr(Q.dpr) });   // world3d*.js 的画质表那一档

  // ---------- 画质从哪一档开始 ----------
  // 手机上「好手机」自动从精美开始；iPad 要画的像素多一倍，机器又新旧差得远，一律不从精美开始（设置里可以自己选精美）：
  //   · A13、A12X 以上（iPad 9 起、iPad Pro 2018 起、Air 4 起、mini 6 起，所有 M 芯片）：标准
  //   · A10、A12（iPad 7、8，mini 5，Air 3，2017 年以前的 Pro）：省电
  // 跑不动照样往下降（world.js 的 autoTune）。型号是外壳 diag() 里的 model（iPad14,8 这样），不认识的按标准
  function tierOf(model) {
    const m = /^iPad(\d+),/.exec(model || ''), n = m ? +m[1] : 0;
    return n && (n < 8 || n === 11) ? 'low' : 'mid';
  }
  let tier0 = '';
  function tier() {
    if (!tier0) { let md = ''; try { md = JSON.parse(root.EchoNative.diag() || '{}').model; } catch (e) { md = ''; } tier0 = tierOf(md); }
    return tier0;
  }

  // ---------- 界面上写着「手机」的字 ----------
  // 字表里写着「手机」的有一百多条、七种语言；手机上照旧，iPad 上取字的时候换成 iPad（i18n.js 的 text / raw 叫 word）。
  // 只换说这台机器的：电话号码、打电话、手机流量、已经自己写着 iPad 的不换
  const W = {
    zh: s => s.replace(/(^|.)(?:手机|iPhone ?)(?=(.?))/g, (m, a, b) => pad(a, b)),
    'zh-Hant': s => s.replace(/這支手機/g, '這台手機').replace(/(^|.)(?:手機|iPhone ?)(?=(.?))/g, (m, a, b) => pad(a, b)),
    en: s => s.replace(/\biPhone(s?)\b/g, 'iPad$1').replace(/\b[Pp]hone(s?)\b(?! number| or voice call| call)/g, 'iPad$1'),
    es: s => s.replace(/iPhone/g, 'iPad').replace(/\bcelular(es)?\b/g, (m, a) => 'iPad' + (a ? 's' : '')).replace(/(número de |(?:ni|y|o) (?:el|tu|su) )?((?:este|del|[Ee]l|tu|su) )teléfono(?![\wáéíóúñ])/g, (m, no, a) => (no ? m : a + 'iPad')),
    pt: s => s.replace(/iPhone/g, 'iPad').replace(/\bcelular(es)?\b/g, (m, a) => 'iPad' + (a ? 's' : '')),
    ja: s => s.replace(/スマホ|スマートフォン|iPhone/g, 'iPad'),
    id: s => s.replace(/iPhone/g, 'iPad').replace(/\bponsel(ku|mu|nya)\b/g, 'iPad-$1').replace(/\b[Pp]onsel\b/g, 'iPad'),
  };
  // 中文里英文字两边空一格，挨着标点、标签、开头结尾不空
  const HAN = /[\u4e00-\u9fff]/;
  const pad = (a, b) => a + (HAN.test(a) ? ' ' : '') + 'iPad' + (HAN.test(b) ? ' ' : '');
  // 换一个词说不对的整句：iPad 不分「好机器从精美开始」
  const SAY = {
    'g.set.gfx.auto.d': { zh: '自动：从适合这台 iPad 的画质开始，跑不动会自动降一档', en: 'Auto: starts at the level that suits this iPad. If it runs slowly, it goes down one level', es: 'Auto: empieza en el nivel adecuado para este iPad. Si va lento, baja un nivel', pt: 'Auto: começa no nível adequado para este iPad. Se ficar lento, desce um nível', ja: 'おまかせ：このiPadに合った画質から始めて、重いときは1段階下げます', 'zh-Hant': '自動：從適合這台 iPad 的畫質開始，跑不動會自動降一級', id: 'Otomatis: mulai dari tingkat yang cocok untuk iPad ini. Kalau lambat, turun satu tingkat' },
  };
  function word(v, l, key) {
    if (typeof v === 'string') { const s = SAY[key] && SAY[key][l]; if (s) return s; return W[l] && !/iPad/.test(v) ? W[l](v) : v; }
    if (Array.isArray(v)) return v.map(x => word(x, l));
    if (v && typeof v === 'object') return Object.keys(v).reduce((o, k) => { o[k] = word(v[k], l); return o; }, {});
    return v;
  }

  // ---------- 样式（都带 html.ipad，手机上没有） ----------
  const CSS = [
    // iPad 只有横屏：设置里「屏幕方向」那一行不出
    'html.ipad .set:has([data-act=setOrient]){display:none}',
    // iPad 上长按图片、链接会把它拎起来拖着走（iPhone 不会）
    'html.ipad img,html.ipad a{-webkit-user-drag:none}',
    // 一道一道的题：手机横屏刚好一屏，iPad 高出一截，题都挤在上半屏。放到中间（底下留出反馈条的地方，它出来时题不会跳）
    'html.ipad body.scr-play #play:not([hidden]){display:flex;flex-direction:column;min-height:100vh;box-sizing:border-box;padding-bottom:110px}',
    'html.ipad body.scr-play #p-body{margin-block:auto}',
    // 选句子的纸条：一整句日语、中文缩到 16px 还放不下时要折行（teach.css 的 .ck 不许缩，折不了）
    'html.ipad .te .te-strip .tl.wrap > .ck{flex:0 1 auto;min-width:0}',
    // 登录页给孩子的那句（请爸爸妈妈来）和上面的说明叠在一起：style.css 本来要放第 6 行，权重不够
    'html.ipad .ac:has(> .ac-form) > p.tip:not(.ac-or):not(.ac-msg):not(.ac-legal){grid-row:6}',
    // 中文两三个字的小按钮，换成西班牙语、葡萄牙语、日语就冒出去（「Cambiar」「Mochila」「Despacio」「こうたい」）：13 寸只有 767 宽，对战那一排照最窄的手机排、小字可以折行
    'html.ipad .bi:not(:lang(zh)){gap:5px;font-size:12px}html.ipad .bi:not(:lang(zh))>svg{width:40px;height:40px;padding:9px}',
    'html.ipad .bi:not(:lang(zh)) small{font-size:10px;white-space:normal}',
    'html.ipad .slow[data-act^=say]{width:auto;min-width:54px;padding-inline:7px}',
    // 神兽试炼那张卡：点开「帮帮我」的三句以后，图、问的话、三句、话筒加起来比屏幕高二三十点，三句打开的时候图收小一点
    'html.ipad #leg-trial .lt-main.rd .lt-pic{height:92px}html.ipad #leg-trial .lt-main.rd .lt-pic.flat{height:42px}',
  ].join('\n');
  const st = doc.createElement('style'); st.id = 'ipad-css'; st.textContent = CSS;
  (doc.head || doc.documentElement).appendChild(st);

  root.EchoPad = { fit, now, dpr, sharp, tier, tierOf, word, scaleFor, snug };
})(window);
