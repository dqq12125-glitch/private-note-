// iPad（只有横屏，2026-12-25）：整页放大、主要画面都装得下点得到，手机上和没有 iPad 这件事时一模一样
//   node tests/ipad.test.js                      三种大小（mini / Air / Pro 13 寸），每种配一种人；再核对手机两种大小
//   node tests/ipad.test.js --all                每种大小 × 大人 / 青少年 / 孩子 都走一遍
//   node tests/ipad.test.js --part static|pad|phone   只跑一部分
//   node tests/ipad.test.js --only home,dex      只看哪几个画面
//   node tests/ipad.test.js --lang es            界面换一种语言
//   node tests/ipad.test.js --base HEAD          手机那一部分和某个提交比（平常和「摘掉 ipad.js 的这一份」比）
//   node tests/ipad.test.js --shots 目录          每个画面存一张图
// 照公开版打开（?edition=sales&teach=1），不联网（云地址指到关着的端口）。iPad 靠 ?ipad=1，浏览器按手机的规矩认 viewport，放大走的是真的那条路
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm');
const L = require('../tools/ui-audit/lib'), SC = require('../tools/ui-audit/screens'), K = require('./who-kit');
const ROOT = L.ROOT, argv = process.argv.slice(2);
const has = k => argv.includes('--' + k), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] || ''); };
const PART = arg('part', ''), ONLY = arg('only', '').split(',').filter(Boolean), LANG = arg('lang', 'zh'), SHOTS = arg('shots', '');
const SIZES = { mini: [1133, 744], air: [1180, 820], pro: [1376, 1032] };
const Q = 'edition=sales&teach=1&cloud=http%3A%2F%2F127.0.0.1%3A9&gfx=2d';
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0, passes = 0;
const check = (ok, name, detail) => { if (ok) { passes++; console.log('✓ ' + name); } else { fails++; console.log('✗ ' + name + (detail === undefined ? '' : '\n    ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 1500))); } return ok; };

// ==================== 1. 不用浏览器：倍数、画质、换字、记号 ====================
function fakeWin(over) {
  const meta = { content: '', setAttribute(k, v) { this[k] = v; }, getAttribute(k) { return this[k]; } }, cls = [], styles = [];
  const de = { classList: { add: (...a) => cls.push(...a) }, style: {}, appendChild() {} };
  const w = Object.assign({ devicePixelRatio: 2, innerWidth: 1180, innerHeight: 820, screen: { width: 820, height: 1180 }, location: { search: '' }, addEventListener() {}, setTimeout, clearTimeout,
    document: { documentElement: de, head: { appendChild: x => styles.push(x) }, querySelector: s => (/viewport/.test(s) ? meta : null), createElement: () => ({}), addEventListener() {} } }, over);
  w.window = w; vm.createContext(w); vm.runInContext(read('ipad.js'), w, { filename: 'ipad.js' });
  return { w, meta, cls, styles };
}
function partStatic() {
  const html = read('index.html');
  check(/<meta name="viewport"[^>]*>\s*<script src="ipad\.js"><\/script>/.test(html), 'index.html：ipad.js 紧跟在 viewport 后面（别的脚本都还没跑）');
  const ph = fakeWin({});
  check(!('EchoPad' in ph.w) && !ph.cls.length && !ph.styles.length && ph.meta.content === '' && ph.w.devicePixelRatio === 2, '不是 iPad：ipad.js 什么都不做（没有 EchoPad、不加类、不加样式、不动 viewport、不动 devicePixelRatio）');
  const pd = fakeWin({ ECHO_IPAD: true, __ECHO_BOOT: { pad: { w: 1180, h: 820 } } }), P = pd.w.EchoPad;
  if (!check(!!P && pd.cls.includes('ipad'), 'window.ECHO_IPAD：<html class="ipad">，有 EchoPad', pd.cls)) return;
  const css = {}; for (const [k, [w, h]] of Object.entries(SIZES)) { const z = P.scaleFor(w, h); css[k] = [Math.round(w / z), Math.round(h / z)]; }
  check(Object.values(css).every(([w, h]) => h === 575 && w >= 667) && css.mini[0] === 876 && css.air[0] === 827 && css.pro[0] === 767, '三种 iPad 放大以后都是 575 高（mini 876、Air 827、Pro 13 寸 767 宽）', css);
  check([[1376, 1032, 768, 576], [1180, 820, 826, 574], [1024, 768, 768, 576], [1133, 744, 876, 575]].every(([w, h, cw, ch]) => { const c = P.snug(w, h, Math.round(w / P.scaleFor(w, h))); return c === cw && Math.floor(h * c / w + 1e-6) === ch; }), '宽高都凑得整的就凑整（13 寸 768×576、Air 826×574），下面不露底色；凑不整的 mini 照旧');
  check([[1194, 834], [1210, 834], [1366, 1024], [1080, 810], [1112, 834], [1024, 768]].every(([w, h]) => { const z = P.scaleFor(w, h); return h / z <= 600 && w / z >= 667; }), '别的 iPad（11 寸 Pro、12.9 寸、9 代、10.5 寸、9.7 寸）也都落在横屏那套排版里');
  check([[507, 1032], [694, 1032], [820, 1180], [375, 820], [600, 500], [320, 480]].every(([w, h]) => { const z = P.scaleFor(w, h); return z >= 1 && w / z >= 300 && z <= 2.6; }), '窗口被拖成窄的、竖的：倍数还在 1 到 2.6 之间，网页不会窄到用不了');
  check(/initial-scale=1\.42\d*/.test(pd.meta.content) && /minimum-scale=1\.42\d*/.test(pd.meta.content) && /maximum-scale=1\.42\d*/.test(pd.meta.content) && /user-scalable=no/.test(pd.meta.content) && /viewport-fit=cover/.test(pd.meta.content), 'viewport 写成放大后的倍数，不许再缩放、照样铺满（viewport-fit=cover）', pd.meta.content);
  check(pd.w.devicePixelRatio === 2.4 && P.dpr(1.5) > 1.5 && P.dpr(1.5) <= 2.4 && P.dpr(2) <= 2.4, 'devicePixelRatio 算上放大、封顶 2.4（画布不糊，也不会画到 3 倍去）', [pd.w.devicePixelRatio, P.dpr(1.5), P.dpr(2)]);
  const T = { 'iPad14,8': 'mid', 'iPad16,6': 'mid', 'iPad13,18': 'mid', 'iPad12,1': 'mid', 'iPad11,3': 'low', 'iPad11,1': 'low', 'iPad7,11': 'low', 'iPad6,11': 'low', '': 'mid', 'arm64': 'mid' };
  check(Object.keys(T).every(m => P.tierOf(m) === T[m]), '自动画质：没有一台从「精美」开始；A10 / A12 的老 iPad 从「省电」开始', Object.keys(T).map(m => m + '=' + P.tierOf(m)));
  const W = [['zh', '录音只存在这台手机上。', '录音只存在这台 iPad 上。'], ['zh', '手机的语音识别', 'iPad 的语音识别'], ['zh-Hant', '錄音只存在這支手機上', '錄音只存在這台 iPad 上'], ['en', 'The recording stays on this phone.', 'The recording stays on this iPad.'], ['en', 'No phone number is collected', 'No phone number is collected'],
    ['es', 'La grabación se queda en este teléfono.', 'La grabación se queda en este iPad.'], ['es', 'dirección ni un número de teléfono', 'dirección ni un número de teléfono'], ['es', 'los datos móviles', 'los datos móviles'], ['pt', 'Veja neste celular', 'Veja neste iPad'], ['pt', 'endereço nem o telefone da criança', 'endereço nem o telefone da criança'],
    ['ja', 'このスマホの中だけ', 'このiPadの中だけ'], ['id', 'Dekatkan ponsel, lalu ucapkan', 'Dekatkan iPad, lalu ucapkan'], ['zh', 'iPhone 和 iPad 都能玩，手机上', 'iPhone 和 iPad 都能玩，手机上']];
  const bad = W.filter(([l, a, b]) => P.word(a, l, 'x') !== b).map(([l, a]) => l + ' ' + a + ' → ' + P.word(a, l, 'x'));
  check(!bad.length, '七种语言：说这台机器的「手机」换成 iPad，电话号码、手机流量不换', bad);
  // 每一处认 iPad 的地方都看 window.EchoPad 在不在；手机上走原来那半句
  const HOOK = { 'world.js': 1, 'world3d.js': 1, 'world3d-in.js': 1, 'world3d-open.js': 1, 'battle3d.js': 1, 'i18n.js': 1, 'teach/steps.js': 1 };
  const h2 = Object.keys(HOOK).filter(f => { const s = read(f).replace(/\/\/[^\n]*/g, ''), ok = (s.match(/(?:window|root)\.EchoPad \? (?:(?:root\.)?EchoPad\.\w+\([^\n]*?|\d+) : /g) || []).length, n = s.replace(/(?:window|root)\.EchoPad \? (?:(?:root\.)?EchoPad\.)?/g, '').match(/EchoPad/g); return ok !== HOOK[f] || !!n; });
  check(!h2.length, '游戏里认 iPad 的几处都写成「有 EchoPad 才走」（没有就是原来那一句）', h2);
}

// ==================== 2. iPad：主要画面 ====================
// 在页面里量：点得到、没出屏、没互相盖着、字没冒出来、字没压着字
function FIT() {
  const VW = innerWidth, VH = innerHeight, out = [], de = document.documentElement;
  if (de.scrollWidth > VW + 1) out.push('整页能横着滚 ' + de.scrollWidth + '>' + VW);
  const nm = e => ((e.innerText || e.getAttribute('aria-label') || e.value || '').replace(/\s+/g, ' ').trim().slice(0, 22) || '') + '<' + (e.dataset && e.dataset.act || e.id || (typeof e.className === 'string' ? e.className.split(' ')[0] : '') || e.tagName) + '>';
  const shown = e => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < .35 || x.hidden) return false; if (x !== e && x.tagName === 'DETAILS' && !x.open && !e.closest('summary')) return false; } return true; };
  const inside = (a, b) => a === b || a.contains(b) || b.contains(a);
  // 盖在上面的是不是另一层（弹窗、抽屉、变暗的底、对话框）：这时下面的按钮本来就不该点得到
  const over = (e, top) => { for (let x = top; x && x !== document.body && !x.contains(e); x = x.parentElement) { const p = getComputedStyle(x).position, r = x.getBoundingClientRect(); if (/fixed|absolute/.test(p) && r.width * r.height > VW * VH * .3) return true; } return false; };
  const scr = (e, a) => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (/auto|scroll/.test(a === 'x' ? c.overflowX : c.overflowY) && (a === 'x' ? x.scrollWidth > x.clientWidth + 1 : x.scrollHeight > x.clientHeight + 1)) return x; } return null; };
  const pageY = de.scrollHeight > VH + 2 && getComputedStyle(document.body).overflowY !== 'hidden';
  let n = 0;
  document.querySelectorAll('button,[data-act],a[href],input:not([type=hidden]),summary').forEach(e => {
    const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || e.disabled || !shown(e) || getComputedStyle(e).pointerEvents === 'none') return;
    const sy = scr(e, 'y'), sx = scr(e, 'x'); let x0 = 0, y0 = 0, x1 = VW, y1 = VH;
    for (const s of [sy, sx]) if (s) { const q = s.getBoundingClientRect(); x0 = Math.max(x0, q.left); y0 = Math.max(y0, q.top); x1 = Math.min(x1, q.right); y1 = Math.min(y1, q.bottom); }
    let fixed = false, parked = false;   // parked：整条都收在屏幕外面等着滑进来的（答题的反馈条）
    for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') { fixed = true; const q = x.getBoundingClientRect(); if (q.top >= VH || q.bottom <= 0 || q.left >= VW || q.right <= 0) parked = true; }
    if (parked) return;
    const vx0 = Math.max(r.left, x0), vx1 = Math.min(r.right, x1), vy0 = Math.max(r.top, y0), vy1 = Math.min(r.bottom, y1);
    const top = vx1 > vx0 && vy1 > vy0 ? document.elementFromPoint((vx0 + vx1) / 2, (vy0 + vy1) / 2) : null;
    if (top && !inside(e, top) && over(e, top)) return;
    if (!sx && (r.left < -1 || r.right > VW + 1)) { out.push('左右出屏 ' + nm(e) + ' ' + [r.left, r.right].map(Math.round)); return; }
    if (!sy && !(pageY && !fixed) && (r.top < -1 || r.bottom > VH + 1)) { out.push('上下出屏 ' + nm(e) + ' ' + [r.top, r.bottom].map(Math.round)); return; }
    if (vx1 <= vx0 || vy1 - vy0 < 8) return;   // 滚出去了，滚回来就有
    if (sy && top && !inside(e, top)) { let st = top; while (st && st !== sy && getComputedStyle(st).position !== 'sticky') st = st.parentElement; if (st && st !== sy && sy.contains(st)) return; }   // 压在粘住的那条「完成」底下：滚一下就出来
    n++;
    if (top && !inside(e, top) && !(e.closest('label') && e.closest('label').contains(top)) && vy1 - vy0 > r.height * .6) out.push('被盖住 ' + nm(e) + ' ← ' + nm(top) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round));
    if (e.tagName === 'BUTTON' && (e.innerText || '').trim() && e.scrollWidth > e.clientWidth + 5 && getComputedStyle(e).overflowX === 'visible') out.push('字冒出来 ' + nm(e) + ' ' + e.scrollWidth + '>' + e.clientWidth);
  });
  const T = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const t = w.currentNode; if (!t.data.trim()) continue; const e = t.parentElement; if (!e || e.closest('svg,script,style,canvas') || !shown(e)) continue; const g = document.createRange(); g.selectNodeContents(t); const sb = scr(e, 'y'), sr = sb && sb.getBoundingClientRect();   // 滚出去的字看不见，不算压着
    for (const r of g.getClientRects()) { if (r.width < 6 || r.height < 6) continue; const cx = r.left + r.width / 2, cy = r.top + r.height / 2; if (cx < 0 || cy < 0 || cx > VW || cy > VH || (sr && (cy < sr.top || cy > sr.bottom))) continue; const p = document.elementFromPoint(cx, cy); if (!p || !inside(p, e)) continue; T.push({ e, l: r.left, t: r.top + r.height * .16, r: r.right, b: r.bottom - r.height * .16, s: t.data.trim().slice(0, 16) }); }
  }
  for (let i = 0; i < T.length && out.length < 30; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (a.e === b.e) continue; const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (ox > 3 && oy > 3) out.push('字压字 「' + a.s + '」×「' + b.s + '」 ' + Math.round(ox) + '×' + Math.round(oy)); }
  return { n, out: [...new Set(out)] };
}
// 玩了一阵子的存档
function save(who, lang) {
  const s = L.SAVE({ lang, gfx: '2d' }), day = k => { const d = new Date(); d.setDate(d.getDate() - k); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  s.log = {}; for (let k = 0; k < 14; k++) if (k % 3 !== 1) s.log[day(k)] = { min: 26, learn: 14, play: 11, gateOpen: 1, levels: 2, revSess: 1, spoken: 8, review: 9, fresh: 3, voiceLines: 5, voiceWords: 24, voiceMax: 7, wrongs: 2, sayN: 6, saySum: 480, spkQ: 8, spk1: 5, weekN: 4, weekOk: 3 };
  s.coins = 1280; s.player = Object.assign({}, s.player, { name: 'Leo', gender: 'boy' });
  s.teach = { v: 1, know: 'some', step: 'done', own: { name: 'Leo' }, done: { '0.1': { s: 3 }, '0.2': { s: 3 }, '0.3': { s: 2 } } };
  K.save(s, who); return s;
}
const openAt = (b, base, w, h, ins, ios) => L.open(b, base, { viewDef: { w, h, ins, ios }, lang: LANG, dpr: 1 });
async function start(t, who, q) { await t.boot(save(who, LANG), Q + (q ? '&' + q : ''), null, true); await K.agree(t.p).catch(() => {}); await t.W(300); }
const CLICK = s => { const e = document.querySelector(s); if (e) e.click(); return !!e; };
const isKid = w => w === 'kid' || w === 'small';
// 公开版的画面：[名字, 怎么走到, 谁才有, 走到了没有]
const SCREENS = [
  ['home', async () => {}, null, '.te-sh-me'],
  ['me', t => t.E(CLICK, '.te-sh-me'), null, '.te-sh-scroll'],
  ['talkmenu', t => t.E(CLICK, '[data-home=talk]'), null, '.te-sh-scroll'],
  ['progress', t => t.act('report'), w => !isKid(w), ''],
  ['report', t => t.act('report'), isKid, ''],
  ['settings', t => t.act('settings'), null, '#sheet'],
  ['settings-end', async t => { await t.act('settings'); await t.W(400); await t.E(() => { const e = document.querySelector('#sheet'); e.scrollTop = e.scrollHeight; }); }, null, '#sheet'],
  ['dex', t => t.act('mDex'), null, '#sheet'],
  ['dress', t => t.act('ftOpen'), null, ''],
  ['account', t => t.act('ac_account'), w => !isKid(w), '#sheet'],
  ['signin', t => t.act('ac_signin'), null, ''],
  ['member', t => t.act('ac_member'), w => !isKid(w), '#sheet'],
  ['mictest', t => t.act('micTest'), null, '#sheet'],
  ['minute', async t => { await t.E(() => { EchoTeach.minute({ z: 0 }); }); await t.W(1500); }, null, ''],
  ['lesson', async t => { await t.E(() => { EchoTeach.open('0.2'); }); await t.p.waitForFunction(() => window.TeachLesson && TeachLesson.busy && TeachLesson.T.state().kind, null, { timeout: 30000 }).catch(() => {}); await t.W(900); }, null, ''],
];
// 大地图、对话、对战、聊天：公开版和旧版是同一份代码，用 ui-audit 的走法
const PLAY = ['world-hud', 'world-menu', 'world-team', 'world-bag', 'battle-menu', 'battle-task-0', 'battle-task-2', 'battle-defend', 'battle-bag', 'battle-switch', 'battle-catch', 'battle-catch-spell', 'battle-trainer', 'battle-result', 'chat', 'chat-talked', 'chat-eval', 'q-sp', 'q-lw', 'q-lo', 'q-lr'];
const want = n => !ONLY.length || ONLY.some(o => n === o || (o.endsWith('*') && n.startsWith(o.slice(0, -1))));
const snap = async (t, n) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await t.p.screenshot({ path: path.join(SHOTS, n + '.jpg'), type: 'jpeg', quality: 80 }).catch(() => {}); };

async function padSize(b, base, size, who, play) {
  const [w, h] = SIZES[size], tag = size + ' ' + w + '×' + h + '（' + ({ adult: '大人', teen: '青少年', kid: '孩子', small: '小孩子' })[who] + '）', PAD = { top: 24, bottom: 20, left: 0, right: 0 };
  const t = await openAt(b, base, w, h, PAD, true); await t.ctx.grantPermissions(['microphone']).catch(() => {}); await K.seed(t.p, who, { agreed: '9' });
  try {
    await start(t, who, 'ipad=1');
    const z = await t.E(() => ({ w: innerWidth, h: innerHeight, cls: document.documentElement.classList.contains('ipad'), land: matchMedia('(orientation: landscape) and (max-height: 600px)').matches, dpr: devicePixelRatio, z: EchoPad.now.z, tier: window.EchoWorld && EchoWorld.gfxTier && EchoWorld.gfxTier() }));
    check(z.cls && z.land && Math.abs(z.h - 575) <= 3 && Math.abs(z.w - w / z.z) <= 3 && z.dpr <= 2.4 && z.dpr > 1, tag + '：整页放大到 575 高，横屏两栏的排版生效', z);
    // 手指点的地方和按钮对得上：照屏幕上的点去点（playwright 的坐标是网页的坐标，浏览器自己乘上放大倍数）
    const hit = await t.E(() => { const e = document.querySelector('.te-sh-me'); if (!e) return null; const r = e.getBoundingClientRect(); window.__hit = 0; e.addEventListener('click', () => { window.__hit++; }, { once: true }); return [r.left + r.width / 2, r.top + r.height / 2]; });
    if (hit) { await t.p.touchscreen.tap(hit[0], hit[1]); await t.W(400); }
    check(!!hit && await t.E(() => window.__hit === 1), tag + '：放大以后点「我的」点得中', hit);
    const bad = [], miss = []; let seen = 0;
    for (const [n, go, only, sel] of SCREENS) {
      if (!want(n) || (only && !only(who))) continue;
      try {
        await start(t, who, 'ipad=1'); await go(t); await t.W(350); await t.settle(250);
        if (sel && !(await t.E(s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel))) miss.push(n);
        const r = await t.E(FIT); await snap(t, size + '-' + who + '-' + n); seen++;
        if (!r.n) miss.push(n + '（一个按钮都没有）');
        if (r.out.length) bad.push(n + '：' + r.out.slice(0, 5).join('；'));
      } catch (e) { bad.push(n + '：' + String(e.message).split('\n')[0].slice(0, 200)); }
    }
    // 13 岁以下不能登录、不能买（2026-12-25 的规矩）：孩子点了也不出登录 / 会员那两页
    if (isKid(who) && want('account')) { const open = []; for (const n of ['account', 'member']) { await start(t, who, 'ipad=1'); await t.act('ac_' + n); await t.W(350); if (await t.E(() => { const e = document.querySelector('#sheet'); return !!e && !e.hidden && e.getClientRects().length > 0; })) open.push(n); } check(!open.length, tag + '：登录和会员两页打不开', open); }
    if (seen) { check(!bad.length, tag + '：公开版 ' + seen + ' 个画面都装得下、点得到、没有叠在一起', bad.join('\n    ')); check(!miss.length, tag + '：每个画面都真的打开了', miss); }
    check(!t.errs.length, tag + '：没有报错', t.errs.slice(0, 4));
  } finally { await t.ctx.close().catch(() => {}); }
  if (!play) return;
  const list = SC.screens().filter(s => PLAY.includes(s.id) && want(s.id)), pages = {}, bad = [], errs = []; let seen = 0;
  try {
    for (const s of list) {
      const cfg = s.cfg || {}, key = JSON.stringify([cfg.bridge, (cfg.init || []).map(String)]);
      try {
        const p = pages[key] || (pages[key] = await L.open(b, base, { view: 'ipad-' + size, lang: LANG, look: 'old', bridge: cfg.bridge === undefined ? {} : cfg.bridge, init: cfg.init }));
        await s.setup(p); await p.settle(300); const r = await p.E(FIT); await snap(p, size + '-' + s.id); seen++;
        if (!r.n) bad.push(s.id + '：一个按钮都没有'); else if (r.out.length) bad.push(s.id + '：' + r.out.slice(0, 5).join('；'));
      } catch (e) { bad.push(s.id + '：' + String(e.message).split('\n')[0].slice(0, 200)); }
    }
    for (const k of Object.keys(pages)) errs.push(...pages[k].errs);
  } finally { for (const k of Object.keys(pages)) await pages[k].ctx.close().catch(() => {}); }
  if (seen) { check(!bad.length, size + '：大地图、对战、聊天、做题 ' + seen + ' 个画面都装得下、点得到、没有叠在一起', bad.join('\n    ')); check(!errs.length, size + '：玩的时候没有报错', errs.slice(0, 4)); }
}

// ==================== 3. 手机：一个像素也没变 ====================
// 这一份代码 × 摘掉 ipad.js 的这一份（或者 --base 某个提交）：元素的位置、字、颜色逐个比，再逐个像素比
const DUMP = () => {
  const o = []; document.querySelectorAll('body *').forEach(e => { if (/^(SCRIPT|STYLE|CANVAS)$/.test(e.tagName) || e.closest('#toasts')) return; const r = e.getBoundingClientRect(); if (!r.width || !r.height) return; const c = getComputedStyle(e);
    const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join(' ').slice(0, 60); o.push([e.tagName, String(e.className && e.className.baseVal === undefined ? e.className : '').slice(0, 40), Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10, c.color, c.backgroundColor, c.fontSize, own].join('|')); });
  return { list: o, vp: [innerWidth, innerHeight, devicePixelRatio, document.querySelector('meta[name=viewport]').content, document.documentElement.className], pad: 'EchoPad' in window, css: !!document.querySelector('#ipad-css'), own: Object.prototype.hasOwnProperty.call(window, 'EchoPad') };
};
// 两边不是同一瞬间拍的：动画停掉、风筝摆正（它随风晃是脚本改 transform，不是 CSS 动画）、画布（风筝线、彩纸、大地图）藏起来再比，不然比的是人喘气喘到哪儿了
const STILL = () => { if (document.querySelector('#still')) return; const s = document.createElement('style'); s.id = 'still'; s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}.te-kite{transform:none!important}canvas{visibility:hidden!important}'; document.head.appendChild(s); };
// 题目的错误选项是随机抽的：两边从同一个数开始抽
const DICE = () => { let n = 7; window.__dice = () => { n = 7; }; Math.random = () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; }; };
const PHONES = [['手机竖屏 390×844', 390, 844, { top: 47, bottom: 34, left: 0, right: 0 }], ['手机横屏 740×360', 740, 360, { top: 0, bottom: 21, left: 47, right: 47 }]];
const PHSCR = ['home', 'me', 'talkmenu', 'settings', 'settings-end', 'dex', 'account', 'signin', 'member', 'mictest', 'lesson'], PHPLAY = ['world-menu', 'battle-menu', 'battle-task-0', 'q-lw'];
function oldTree() {
  if (has('base')) { const r = require('../tools/ui-audit/run').baseDir(arg('base', 'HEAD')); return { dir: r.dir, name: arg('base', 'HEAD') }; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'echo-ipad-')); fs.writeFileSync(path.join(dir, 'index.html'), read('index.html').replace(/\s*<script src="ipad\.js"><\/script>/, ''));
  return { dir, name: '摘掉 ipad.js 的这一份' };
}
async function partPhone(b) {
  const old = oldTree(), A = await L.serve(null), B = await L.serve(old.dir);
  try {
    for (const [name, w, h, ins] of PHONES) {
      const S = await Promise.all([A, B].map(s => openAt(b, s.base, w, h, ins, true))); for (const t of S) { await K.seed(t.p, 'adult', { agreed: '9' }); await t.p.addInitScript(DICE); await t.p.emulateMedia({ reducedMotion: 'reduce' }); }
      const diff = [], px = []; let n = 0, state = null;
      const cmp = async (id, go) => {
        // 同一份代码每次也会有一点不一样（风筝的大小看量字的时候网页字体到了没有，有两种）：最多拍 5 轮，两边拍到过的样子里有一对完全一样就算一样
        const seen = [[], []]; let d = '', same = false, best = null;
        for (let k = 0; k < 5 && !(best && same); k++) {
          for (const [i, t] of S.entries()) { await go(t); await t.settle(300); await t.clearToasts(); await t.E(STILL); await t.W(120); seen[i].push({ d: await t.E(DUMP), s: await t.p.screenshot({ animations: 'disabled' }) }); }
          state = seen[0][k].d; const key = r => JSON.stringify([r.d.vp, r.d.list]);
          best = seen[0].find(x => seen[1].some(y => key(x) === key(y))); same = seen[0].some(x => seen[1].some(y => key(x) === key(y) && x.s.equals(y.s)));
        }
        if (!best) {
          const X = seen[0][0].d, Y = seen[1][0].d, x = X.list, y = Y.list;
          if (JSON.stringify(X.vp) !== JSON.stringify(Y.vp)) d = 'viewport ' + JSON.stringify([X.vp, Y.vp]);
          else if (x.length !== y.length) d = x.length + ' 个元素 / ' + y.length + ' 个'; else { const i = x.findIndex((v, j) => v !== y[j]); d = i >= 0 ? x[i] + '  ≠  ' + y[i] : '每次都不一样'; }
        }
        n++; if (d) diff.push(id + '：' + d); if (!same) px.push(id);
      };
      for (const id of PHSCR) { if (!want(id)) continue; const s = SCREENS.find(x => x[0] === id); await cmp(id, async t => { await start(t, 'adult'); await s[1](t); await t.W(350); }).catch(e => diff.push(id + '：' + String(e.message).split('\n')[0])); }
      const play = SC.screens().filter(s => PHPLAY.includes(s.id) && want(s.id));
      for (const s of play) await cmp(s.id, async t => { t.fresh = true; await t.E(() => { __dice(); }).catch(() => {}); await s.setup(t); }).catch(e => diff.push(s.id + '：' + String(e.message).split('\n')[0]));
      check(state && !state.pad && !state.css && !/\bipad\b/.test(state.vp[4]), name + '：没有 EchoPad、没有 iPad 的样式和类', state && state.vp);
      check(!diff.length, name + '：' + n + ' 个画面，每个元素的位置、大小、字、颜色和' + old.name + '一样', diff.slice(0, 6).join('\n    '));
      check(!px.length, name + '：停住动画以后逐个像素一样', px);
      for (const t of S) await t.ctx.close().catch(() => {});
    }
  } finally { A.close(); B.close(); try { fs.rmSync(old.dir, { recursive: true, force: true }); } catch (e) { /* 占着就留给系统清 */ } }
}

(async () => {
  if (!PART || PART === 'static') partStatic();
  if (!PART || PART === 'pad' || PART === 'phone') {
    const b = await L.IL.launch('chromium');
    try {
      if (PART !== 'phone') {
        const srv = await L.serve(null), who = arg('who', ''), sizes = arg('size', '').split(',').filter(Boolean);
        for (const [size, w1] of [['mini', 'teen'], ['air', 'adult'], ['pro', 'kid']]) { if (sizes.length && !sizes.includes(size)) continue; const ws = who ? [who] : has('all') ? ['adult', 'teen', 'kid'] : [w1]; for (const [i, w] of ws.entries()) await padSize(b, srv.base, size, w, !i); }
        srv.close();
      }
      if (PART !== 'pad') await partPhone(b);
    } finally { await b.close(); }
  }
  console.log(fails ? '\n✗ ' + fails + ' 项没过（过了 ' + passes + ' 项）' : '\n全部通过（' + passes + ' 项）');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
