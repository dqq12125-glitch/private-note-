// 回声岛 · 大地图试跑（只在试验包里，开关是 trial-flag.js；没有那个文件，这里一行都不会跑）
//
// 想弄清楚一件事：一整片的大地图在真手机上顺不顺、烫不烫，比现在的游戏差多少。所以这个文件是一把尺子，不是新功能：
//   ① 入口：首页左下角「大地图试跑」，点开一页小面板（index.html）
//   ② 带路：进大地图先走一圈——跑、过桥、起飞、飞过两座岛、落到海里、游，每次只说一句，每一步都能跳过，然后随便玩（openworld.html）。骑在上面的是存档里自己那个人（只看一眼存档，不写）
//   ③ 记录：每 5 秒记一行；「先记一下现在的游戏」用同一把尺子记平常的大地图和对战，两边好比
//   ④ 结果页：一屏放得下，截一张图发回来就行；最底下一行小字是给我们看的数
//   ⑤ 画质的规矩和平常的游戏一字不差（world.js 的 gfxTier、heatTune、autoTune）：从这台手机平常用的那一档开始；玩满 15 分钟、烫了、开着低电量模式降一档，画得慢再降；
//      设置里自己定了一档的，两边都不动。这样「比现在的游戏热不热」才是同样的画质在比；两边画质要是还是不一样，结果页就不下结论，只写各用了多久
//
// 规矩：不写存档（只用自己的两个键 echo-trial、echo-trial-run）、不联网、不开话筒、不出声。
// 试验包要多带的文件：trial-flag.js、openworld-trial.js、openworld.html、openworld.js、openworld-data.js、openworld-ride.js、openworld-seats.js、openworld-far.js、openworld-far-data.js、openworld-gpu.js（以及以后再加的 openworld*）。
// 平常的包一个都不能有：ios/scripts/copy-web.mjs 和安卓 build.gradle 的 TRIAL_ONLY 管着，只有 ECHO_TRIAL=1 才带（tests/ios.test.js 核对）。
//
// 和大地图（openworld.js）的约定，只用这几样：OW.ready、OW.frame(t)、OW.stop()、OW.P、OW.stick、OW.btn、OW.key、OW.setMode(名字)、OW.mounts、OW.stat.plain、OW.K.renderer.info、OW.readyMs、OWERR。
//   OW.setTier(档)（可以是异步的，返回 false = 没换成）：有就当场换档；没有就带着位置重新打开这一页换档（现在就是这样：三档的岛搭得不一样，重新打开量出来的才是这一档真正的数）。
//   OW.paced = true：它自己管每秒画几张；没有的话由这里来管（动的时候最多 60 张、停着 30 张，和游戏一样，不然两边没法比）。
(() => {
  'use strict';
  if (!window.ECHO_TRIAL || window.EchoTrial) return;
  const BIG = !!document.getElementById('view') && /openworld/.test(location.pathname), BOOT = window.__ECHO_BOOT || {};
  if (BIG && !/[?&]trial=1\b/.test(location.search)) return;   // 直接打开 openworld.html（截图、量数）时不插手
  const K_RUN = 'echo-trial-run', K_HIST = 'echo-trial';
  const $ = s => document.querySelector(s), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pnow = () => performance.now(), r1 = v => Math.round(v * 10) / 10;

  // ---------- 几个数（我定的，真机跑过再调） ----------
  const TICK = 5000;                       // 多久记一行
  const MS30 = 37, MS50 = 54;              // 一张画面超过 33 / 50 毫秒：屏幕一格是 16.7 毫秒，正好 33.3、50.0 的不算超，所以各放宽一点
  const QUIET = 2000;                      // 刚搭好 / 刚换档的头 2 秒在编译，不算
  // 降档：都照抄 world.js（HEAT_PLAY_MS、HEAT_REST_MS、autoTune 里的 20 / 24 毫秒、30 秒量一次）。那边改了这里要跟着改
  const LONG = 15 * 60, REST = 5 * 60e3, TUNE_EVERY = 30e3, SLOW_MS = { high: 20, mid: 24 };
  const FULL = ((window.ECHO_TRIAL || {}).minutes || 20) * 60;   // 玩满这么多秒才看得准热不热
  const STALE = 12 * 3600e3;               // 断了超过 12 小时的那次不再问要不要接着跑
  const DOWN = { high: 'mid', mid: 'low' }, TIER = { high: '精美', mid: '标准', low: '省电', '2d': '流畅' }, TL = { high: 'h', mid: 'm', low: 'l', '2d': '2' };
  const HEAT = { nominal: 'n', fair: 'f', serious: 's', critical: 'c' }, HOTN = { '': 0, n: 0, f: 1, s: 2, c: 3 }, HOTW = { '': '不知道', n: '不热', f: '有点热', s: '烫', c: '非常烫' };
  const MODE = { run: '骑着跑', fly: '飞', swim: '游', walk: '走', world: '在岛上', battle: '对战' };
  const KEEP = BIG && /[?&]keep=1/.test(location.search);   // 测试脚本用：不自动降档（别的程序占着电脑时量出来的「慢」不算数）
  const WHY = { slow: '画面有点慢', long: '玩了一阵，让手机凉快点', hot: '手机烫了', lowPower: '开着低电量模式', kill: '刚才断开过', gl: '画面丢了一下', stuck: '画面停过一次', game: '游戏自己换的' };

  // ---------- 存：正在记的一次（第一行是总的，后面每 5 秒一小段）、以前记好的 ----------
  let run = null, rows = '';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 存不下就算了，不能影响游戏 */ } }, lsDel = k => { try { localStorage.removeItem(k); } catch (e) { /* 同上 */ } };
  const save = () => { if (run) { run.ts = Date.now(); lsSet(K_RUN, JSON.stringify(run) + '\n' + rows); } };
  function load() { const s = lsGet(K_RUN); if (!s) return null; const i = s.indexOf('\n'); try { const o = JSON.parse(i < 0 ? s : s.slice(0, i)); return o && o.v === 1 ? [o, i < 0 ? '' : s.slice(i + 1)] : null; } catch (e) { return null; } }
  const hist = () => { let h = null; try { h = JSON.parse(lsGet(K_HIST) || 'null'); } catch (e) { h = null; } return h && h.v === 1 ? h : { v: 1, ow: [], game: [] }; };
  const last = k => { const a = hist()[k]; return a[a.length - 1] || null; };
  function archive(o, txt) { const h = hist(), a = h[o.k]; a.forEach(q => { delete q.rows; }); o.rows = txt; a.push(o); while (a.length > 4) a.shift(); lsSet(K_HIST, JSON.stringify(h)); lsDel(K_RUN); }

  // ---------- 手机告诉我们的：热不热、低电量、断过几次（原生 diag()；变了还有事件 echo-power）。电量、内存 iPhone 现在不给，给了就记 ----------
  const dev = { th: '', low: 0, gone: 0, goneAt: 0, bat: -1, chg: 0, model: '', os: '' };
  function askPhone() {
    try {
      const N = window.EchoNative; if (!N || typeof N.diag !== 'function') return; const d = JSON.parse(N.diag() || '{}') || {};
      heard(d); dev.gone = +d.renderGone || 0; dev.goneAt = +d.lastGone || 0; dev.model = d.model || ''; dev.os = d.ios ? 'iOS ' + d.ios : d.android ? 'Android ' + d.android : '';
      if (typeof d.battery === 'number' && d.battery >= 0) dev.bat = Math.round(d.battery <= 1 ? d.battery * 100 : d.battery); if (d.charging != null) dev.chg = d.charging ? 1 : 0;
    } catch (e) { /* 没有原生、老版本：都当不知道 */ }
  }
  function heard(d) { if (typeof d.thermal === 'string') dev.th = HEAT[d.thermal] || ''; if (d.lowPower != null) dev.low = d.lowPower ? 1 : 0; note(); }
  addEventListener('echo-power', e => heard((e && e.detail) || {}));
  try { if (!window.EchoNative && navigator.getBattery) navigator.getBattery().then(b => { const f = () => { dev.bat = Math.round(b.level * 100); dev.chg = b.charging ? 1 : 0; }; f(); b.addEventListener('levelchange', f); }).catch(() => {}); } catch (e) { /* 没有就算了 */ }
  // 热的档变了：记下是第几秒
  function note() { if (!run) return; const h = run.heat[run.heat.length - 1]; if (dev.th && (!h || h[1] !== dev.th)) run.heat.push([Math.round(clock()), dev.th]); if (dev.low) run.lp = 1; }

  // ---------- 记录 ----------
  let mark = 0, live = false, quiet = 0, tierNow = 'high', modeNow = '', idleNow = false, lastDraw = 0;
  // ms 有画面的毫秒 / ok 其中够每秒 30 张的 / n 张数 / a、b 超 33、50 的张数 / mx 最慢一张 / tr、cl、trM、clM 三角形、绘制次数的合计和最多（大地图 = 主画面，不算影子；现在的游戏只拿得到整张的）/ ta、ca 整张连影子的合计 / js、jsM 脚本毫秒
  // mv、mn：其中「在动」的毫秒和张数——站着不动两边都故意只画 30 张，算「每秒几张」的时候不能混进去
  const zero = () => ({ mv: 0, mn: 0, ms: 0, ok: 0, n: 0, a: 0, b: 0, mx: 0, tr: 0, cl: 0, trM: 0, clM: 0, ta: 0, ca: 0, js: 0, jsM: 0 });
  let acc = zero(), win = zero(), winBy = {}, accKey = '';
  const clock = () => (run ? run.tm + (mark ? (pnow() - mark) / 1000 : 0) : 0);          // 这一次一共看着屏幕多少秒（切到后台的不算）
  const beat = () => { if (mark) { const n = pnow(); run.tm += (n - mark) / 1000; mark = n; } };
  const add = (o, q) => { o.ms += q.ms; o.ok += q.ok; o.n += q.n; o.a += q.a; o.b += q.b; o.tr += q.tr; o.cl += q.cl; o.ta += q.ta; o.ca += q.ca; o.js += q.js; o.mv += q.mv || 0; o.mn += q.mn || 0; o.mx = Math.max(o.mx, q.mx); o.trM = Math.max(o.trM, q.trM); o.clM = Math.max(o.clM, q.clM); o.jsM = Math.max(o.jsM, q.jsM); };
  function flushAcc() { if (acc.n) { const o = run.ag[accKey] || (run.ag[accKey] = zero()); add(o, acc); add(win, acc); winBy[accKey] = (winBy[accKey] || 0) + acc.ms; acc = zero(); } }
  // 每画完一张叫一次：只做几个加法
  function drawn(t, js, tris, calls, tAll, cAll) {
    const dt = t - lastDraw, first = !lastDraw; lastDraw = t; if (first || dt <= 0 || t < quiet) return;
    const key = modeNow + '.' + TL[tierNow]; if (key !== accKey) { flushAcc(); accKey = key; }
    const blank = BIG && !(tris > 0);   // 大地图画了一张、可是一个三角形都没有：画面丢了，一片空，不能算顺
    acc.ms += dt; acc.n++; if (dt <= MS30 && !blank) acc.ok += dt; else { acc.a++; if (dt > MS50 || blank) acc.b++; } if (dt > acc.mx) acc.mx = dt; if (!idleNow) { acc.mv += dt; acc.mn++; }
    acc.tr += tris; acc.cl += calls; acc.ta += tAll; acc.ca += cAll; if (tris > acc.trM) acc.trM = tris; if (calls > acc.clM) acc.clM = calls; acc.js += js; if (js > acc.jsM) acc.jsM = js; if (idleNow) run.idle += dt / 1000;
  }
  let ticks = 0;
  function tick() {
    if (!run || !live || document.hidden) return; const t0 = pnow(); beat(); if (++ticks % 6 === 1) askPhone(); else note();
    flushAcc(); const w = win, by = Object.entries(winBy).sort((a, b) => b[1] - a[1])[0], hp = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1;
    if (hp > run.heap) run.heap = hp; if (window.EchoGpu) { const g = EchoGpu.mb(); if (!run.gpu || g.all > run.gpu.all) run.gpu = g; } if (dev.bat >= 0) { if (run.bat[0] < 0) run.bat[0] = dev.bat; run.bat[1] = dev.bat; if (dev.chg) run.chg = 1; }
    // 一行：第几秒, 有画面的毫秒, 平均一张毫秒×10, 最慢一张, 超 33 的千分比, 超 50 的千分比, 够每秒 30 张的时间千分比, 主要在干什么.画质, 三角形（千；大地图是主画面，现在的游戏是连影子的整张）, 绘制次数, 热, 低电量, 电量, 网页内存 MB, 脚本毫秒×10
    if (w.n) rows += [Math.round(run.tm), Math.round(w.ms), Math.round(w.ms / w.n * 10), Math.round(w.mx), Math.round(w.a / w.n * 1000), Math.round(w.b / w.n * 1000), Math.round(w.ok / w.ms * 1000), by ? by[0] : '', Math.round(w.tr / w.n / 1000), Math.round(w.cl / w.n), dev.th, dev.low, dev.bat, hp, Math.round(w.js / w.n * 10)].join(',') + ';';
    win = zero(); winBy = {}; if (BIG) run.pos = where(); save(); const c = pnow() - t0; run.cost += c; if (c > run.costM) run.costM = c;
    if (BIG) { hud(); if (until && Date.now() > until) timeUp(); }
  }
  // 开始记一次。kind：ow 大地图 / game 现在的游戏
  function begin(kind) {
    askPhone(); run = { v: 1, k: kind, at: Date.now(), ts: 0, dev: dev.model, os: dev.os, ver: BOOT.beta || '', scr: innerWidth + 'x' + innerHeight + '@' + r1(devicePixelRatio), gone: dev.gone, tm: 0, load: 0, tier: 'high', q: [], br: [], heat: [], lp: 0, bat: [-1, -1], chg: 0, heap: -1, gpu: null, auto: 1, tier0: 'high', rest: 0, idle: 0, ag: {}, err: [], step: 0, cost: 0, costM: 0, bg: 0, hop: 0 };
    rows = ''; go();
  }
  function go() { live = true; mark = document.hidden ? 0 : pnow(); note(); save(); }
  // 网页被系统收走时什么通知都没有：下次打开看见「没收尾的一次」，再对一下原生记的断开次数，就知道是怎么没的
  function resume(o, txt) {
    run = o; rows = txt; askPhone();
    if (run.hold) run.hold = 0;   // 上次已经停下来问过了，不再算一次
    else if (BIG && run.hop && Date.now() - run.hop < 120e3) run.hop = 0;   // 自己换档重开的，不算断。回到的是游戏首页就是断了：正在重新打开的时候最吃内存，最容易被收走
    else { run.hop = 0; run.br.push([Math.round(run.tm), dev.gone > run.gone ? (run.bg ? 'bg' : 'kill') : run.bg ? 'left' : 'lost']); }
    run.gone = dev.gone; run.bg = 0; go();
  }
  const hold = () => { beat(); live = false; mark = 0; run.hold = 1; save(); };   // 停在问话那一页：不走时间，这时候关掉 App 也不再算断开
  function finish(why) { if (!run) return; if (live) { beat(); flushAcc(); } run.why = why || ''; run.bg = 0; live = false; mark = 0; archive(run, rows); run = null; rows = ''; }
  document.addEventListener('visibilitychange', () => {
    lastDraw = 0; if (!run) return;
    if (document.hidden) { beat(); mark = 0; run.bg = 1; awayAt = pnow(); } else { if (live) mark = pnow(); run.bg = 0; if (awayAt && pnow() - awayAt >= REST) run.rest = run.tm; awayAt = 0; askPhone(); } save();   // rest：放下歇过一阵，「连着玩」从这里重新算（和游戏一样）
  }); let awayAt = 0;

  // ---------- 看画面是什么时候画的（不管是谁在画）：three 的渲染次数动了 = 画了一张 ----------
  let src = null, seenF = -1, lastRaf = 0, raf = 0;
  function watch(t) {
    raf = requestAnimationFrame(watch); if (!run || !live) { lastDraw = 0; return; }
    if (BIG) { modeNow = OW.P.mode; tierNow = run.tier; } else { const c = document.body.classList, bt = c.contains('battle-live') || c.contains('scr-battle'); modeNow = bt ? 'battle' : 'world'; idleNow = gameIdle(bt); if (bt && !c.contains('battle-live')) { drawn(t, 0, 0, 0, 0, 0); lastRaf = t; return; } }
    const gap = t - lastRaf; lastRaf = t; const i = src && src.info ? src.info() : null; if (!i) { if (src) drawn(t, 0, 0, 0, 0, 0); return; }
    if (i.render.frame !== seenF) { seenF = i.render.frame; const r = i.render, m = BIG && OW.stat.plain || r; drawn(t, 0, m.tris || m.triangles || 0, m.calls || 0, r.triangles, r.calls); }
    else if (gap < 100 && t - lastDraw > 250) lastDraw = 0;   // 网页好好的、只是没在画（开着弹窗之类）：不算卡
  }

  // ==================== 样子（两页共用） ====================
  // 入口按钮（#ot-go）放首页左上角、和右上角「我的」同一行：竖屏横屏那一格都空着（放左下角时竖屏盖住「去冒险」）。首页弹出面板、第一次打开的引导页开着时收起来；顶上有提示条（#home-bars）时提示条往右让开
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: `
.ot,.ot *{box-sizing:border-box}.ot{font-family:-apple-system,"PingFang SC","Microsoft YaHei",system-ui,sans-serif;color:#12304a;-webkit-text-size-adjust:100%}
.ot button{font:inherit;color:inherit;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#ot-go{position:fixed;left:calc(env(safe-area-inset-left,0px) + 10px);top:calc(max(8px,env(safe-area-inset-top,0px)) + 2px);z-index:40}
#ot-go button{min-height:44px;padding:0 16px;border-radius:22px;background:#12304a;color:#fff;font-size:14px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.28)}
body:not(.scr-home) #ot-go,#modal:not([hidden])~#ot-go,.ot-open #ot-go,body:has(.te-cover,#teach-start) #ot-go{display:none}
html body.te-home #home-bars{left:calc(env(safe-area-inset-left,0px) + 122px)}
#ot-rec{position:fixed;left:50%;top:env(safe-area-inset-top,0px);transform:translateX(-50%);z-index:900;padding:4px 14px 12px;background:none}
#ot-rec span{display:block;padding:3px 10px;border-radius:10px;background:rgba(18,48,74,.72);color:#fff;font-size:11px;line-height:1.3;white-space:nowrap;font-variant-numeric:tabular-nums}
#ot-rec i,#ot-hud i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#ff6b57;margin-right:5px;vertical-align:1px}.ot-open #ot-rec{display:none}
.ot-page{position:fixed;inset:0;z-index:2000;display:flex;align-items:center;justify-content:center;background:rgba(9,38,54,.62);padding:calc(env(safe-area-inset-top,0px) + 10px) calc(env(safe-area-inset-right,0px) + 12px) calc(env(safe-area-inset-bottom,0px) + 12px) calc(env(safe-area-inset-left,0px) + 12px)}
.ot-card{width:100%;max-width:420px;max-height:100%;overflow:auto;background:#fff;border-radius:20px;padding:18px 16px 16px}
.ot-card h2{margin:0 0 6px;font-size:21px;line-height:1.3}.ot-card p{margin:0 0 10px;font-size:14px;line-height:1.55;color:#3c5568}
.ot-b{display:block;width:100%;min-height:48px;border-radius:14px;padding:8px 14px;font-size:16px!important;font-weight:700!important;background:#e6f0ef}
.ot-b.pri{background:#0e7c86;color:#fff!important}.ot-b+.ot-b{margin-top:8px}.ot-row{display:flex;gap:8px}.ot-row .ot-b{margin:0}
.ot-st{border:1.5px solid #d3e6e2;border-radius:16px;padding:12px;margin:0 0 10px}.ot-st p{margin:6px 0 0;font-size:13px;line-height:1.5}.ot-st .ok{color:#1f8650;font-weight:700}
.ot-x{float:right;width:44px;height:44px;margin:-10px -8px 0 0;border-radius:22px;background:none;font-size:20px!important}
#ot-hud{position:fixed;z-index:30;top:calc(env(safe-area-inset-top,0px) + 8px);left:calc(env(safe-area-inset-left,0px) + 12px);right:calc(env(safe-area-inset-right,0px) + 12px);display:flex;justify-content:space-between;align-items:center;pointer-events:none}
#ot-hud span{background:rgba(18,48,74,.6);color:#fff;border-radius:16px;padding:6px 12px;font-size:13px;font-variant-numeric:tabular-nums}#ot-hud button{pointer-events:auto;min-height:44px;padding:0 20px;border-radius:22px;background:#fff;font-size:15px;font-weight:700;box-shadow:0 1px 6px rgba(0,0,0,.25)}
#ot-say{position:fixed;z-index:29;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 62px);width:calc(100% - 24px);max-width:440px;background:rgba(255,255,255,.95);border-radius:18px;padding:10px 8px 10px 12px;display:flex;align-items:center;gap:10px;box-shadow:0 2px 10px rgba(0,0,0,.22)}
#ot-msg{position:fixed;z-index:29;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 136px);width:max-content;max-width:calc(100% - 32px);background:rgba(18,48,74,.82);color:#fff;border-radius:14px;padding:9px 14px;font-size:15px;line-height:1.45;pointer-events:none}
#ot-say b{flex:1;font-size:16px;line-height:1.4}#ot-say button{flex:none;min-height:44px;padding:0 12px;border-radius:12px;background:#e6f0ef;font-size:14px;font-weight:600}
#ot-ar{flex:none;width:44px;text-align:center;font-size:11px;line-height:1.2;color:#3c5568}#ot-ar svg{display:block;width:30px;height:30px;margin:0 auto}#ot-ar[hidden]{display:none}
.ot-hit{animation:otp 1s ease-in-out infinite}@keyframes otp{50%{box-shadow:0 0 0 7px rgba(255,212,92,.85)}}
#ot-load{position:fixed;inset:0;z-index:50;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#cfe6f7;font-size:18px;font-weight:700;text-align:center;padding:24px}#ot-load b{font-size:34px;line-height:1.1;font-variant-numeric:tabular-nums}#ot-load i{display:block;width:210px;height:10px;border-radius:5px;background:rgba(18,48,74,.14);overflow:hidden}#ot-load u{display:block;height:100%;width:0;border-radius:5px;background:#0e7c86;transition:width .25s}#ow-say.on~#ot-msg{visibility:hidden}#ot-load small{font-size:14px;font-weight:400;color:#3c5568;line-height:1.6}
#ot-res{background:#eef6f8;padding:calc(env(safe-area-inset-top,0px) + 12px) calc(env(safe-area-inset-right,0px) + 14px) calc(env(safe-area-inset-bottom,0px) + 14px) calc(env(safe-area-inset-left,0px) + 14px)}
.ot-r{width:100%;max-width:440px;max-height:100%;overflow:auto;display:flex;flex-direction:column;gap:10px}.ot-r h2{margin:0;font-size:22px;line-height:1.35}.ot-r .sub{margin:3px 0 0;font-size:14px;line-height:1.5;color:#3c5568}.ot-r .when{font-size:12px;color:#5c7383;margin:0 0 3px}
.ot-r table{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;font-size:14px;line-height:1.35}.ot-r th,.ot-r td{padding:7px 6px;text-align:center;border-bottom:1px solid #e3eef0;vertical-align:middle}
.ot-r tr:last-child>*{border-bottom:0}.ot-r td:first-child,.ot-r th:first-child{text-align:left;padding-left:12px;width:38%;color:#3c5568;font-weight:400}.ot-r thead th{font-size:13px;background:#dcecef;color:#12304a!important;font-weight:700!important}.ot-r td{font-weight:700;font-variant-numeric:tabular-nums}.ot-r td+td{white-space:nowrap}.ot-r td.no{font-weight:400;color:#6b8191}
.ot-r .by,.ot-r .log{margin:0;font-size:13px;line-height:1.55;color:#3c5568}.ot-r .by b{color:#12304a}.ot-r .raw{margin:0;font:10px/1.45 ui-monospace,Menlo,Consolas,monospace;color:#5c7383;word-break:break-all}
@media (orientation:landscape) and (max-height:600px){.ot-r{max-width:820px;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:8px 16px;align-content:start}.ot-r .c1,.ot-r .c2{display:flex;flex-direction:column;gap:6px;justify-content:center}.ot-r th,.ot-r td{padding:3px 5px;font-size:13px}.ot-r h2{font-size:17px}.ot-r .sub,.ot-r .by,.ot-r .log{font-size:12.5px;line-height:1.45}.ot-r .raw{font-size:9.5px;line-height:1.35}#ot-res{padding-top:calc(env(safe-area-inset-top,0px) + 8px);padding-bottom:calc(env(safe-area-inset-bottom,0px) + 6px)}
 .ot-card{max-width:640px;padding:14px 18px}.ot-2{display:flex;gap:10px}.ot-2>.ot-st{flex:1}#ot-say{top:calc(env(safe-area-inset-top,0px) + 8px);width:min(440px,calc(100% - 330px))}#ot-msg{top:calc(env(safe-area-inset-top,0px) + 76px);max-width:520px}}
@media (orientation:portrait){.ot-r .c1,.ot-r .c2{display:contents}.ot-r{gap:7px}.ot-r h2{font-size:20px;line-height:1.3}.ot-r th,.ot-r td{padding:4px 6px}.ot-r .by,.ot-r .log{line-height:1.4}}
@media (orientation:portrait) and (max-height:760px){.ot-r .log{display:none}.ot-r{gap:6px}.ot-r th,.ot-r td{padding:2.5px 5px;font-size:13px}.ot-r .raw{font-size:9px;line-height:1.35}.ot-r h2{font-size:18px}.ot-r .sub,.ot-r .by{font-size:12.5px;line-height:1.35}}` }));
  const el = (id, html, cls) => { let o = document.getElementById(id); if (!o) { o = document.createElement('div'); o.id = id; document.body.appendChild(o); } o.className = 'ot' + (cls ? ' ' + cls : ''); o.innerHTML = html; return o; };
  const drop = id => { const o = document.getElementById(id); if (o) o.remove(); document.documentElement.classList.toggle('ot-open', !!$('.ot-page')); };
  const ACT = {};
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ot]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const f = ACT[b.dataset.ot]; if (f) f(); }, true);
  const page = (id, html) => { document.querySelectorAll('.ot-page').forEach(o => o.remove()); el(id, html, 'ot-page'); document.documentElement.classList.add('ot-open'); };
  const mmss = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, mins = s => (s < 60 ? Math.round(s) + ' 秒' : Math.floor(s / 60) + ' 分' + (s % 60 >= 1 && s < 600 ? ' ' + Math.floor(s % 60) + ' 秒' : '钟'));

  // ==================== 结果 ====================
  // 把一次的数加起来（只算有 3D 画面的时候）
  function total(o, pick) { const s = zero(); Object.keys(o.ag).forEach(k => { if (!pick || k.split('.')[0] === pick) add(s, o.ag[k]); }); return s; }
  const share = s => (s.ms ? s.ok / s.ms : 1), pct = v => (v >= .995 ? '100%' : v >= .9 ? (Math.floor(v * 1000) / 10) + '%' : Math.floor(v * 100) + '%');
  const hotTo = (o, t) => { let h = ''; o.heat.forEach(q => { if (q[0] <= t && (!h || HOTN[q[1]] > HOTN[h])) h = q[1]; }); return h; }, hotAt1 = o => { const q = o.heat.find(a => HOTN[a[1]] > 0); return q ? q[0] : -1; };
  const cuts = o => o.br.filter(q => q[1] === 'kill' || q[1] === 'lost' || q[1] === 'stuck' || q[1] === 'boot').length, pics = o => o.br.filter(q => q[1] === 'gl').length;   // 画面丢过（两边都会自己重画）和整页断开是两回事，分开数
  // 动着的时候平均一秒画几张（老记录没有 mv：用全部的）
  const fps = s => { const m = s.mv > 1000 ? [s.mn, s.mv] : [s.n, s.ms]; return m[1] ? m[0] / m[1] * 1000 : 0; };
  // 头 T 秒里每一档画质各用了多久：[[档, 秒]…]，先用的在前
  const tierT = (o, T) => { const out = []; let at = 0, k = o.q.length ? o.q[0][1] : o.tier; const put = (to, nx) => { const e = Math.min(to, T), d = e - at; if (d > 0) { const l = out.find(q => q[0] === k); if (l) l[1] += d; else out.push([k, d]); } at = Math.max(at, e); k = nx; }; o.q.forEach(q => put(q[0], q[2])); put(T, ''); return out; };
  const tierW = (o, T) => tierT(o, T).filter(q => q[1] >= 1).map(q => (TIER[q[0]] || q[0]) + ' ' + (q[1] < 60 ? Math.round(q[1]) + ' 秒' : Math.floor(q[1] / 60) + ' 分钟'));
  const sameQ = (o, g, T) => { const a = tierT(o, T), b = tierT(g, T); return a.reduce((s, q) => s + Math.min(q[1], (b.find(r => r[0] === q[0]) || [0, 0])[1]), 0) / Math.max(1, T) >= .9; };   // 九成以上的时间是同一档，才拿来比
  const whenHot = o => { const t = hotAt1(o); return !o.heat.length ? '' : t < 0 ? '一直没热' : t < 3 ? '开始就热' : t < 60 ? '不到 1 分钟' : '第 ' + Math.ceil(t / 60) + ' 分钟'; };
  // 给我们看的一行：每段用 | 隔开
  function raw(o, short) {
    const s = total(o), n = s.n || 1, f = v => (v * 100).toFixed(1), a = [];
    a.push((o.k === 'ow' ? 'OW1' : 'GAME') + ' ' + r1(o.tm / 60) + 'm', 'ok' + f(share(s)) + ' >33:' + f(s.a / n) + ' >50:' + f(s.b / n) + ' av' + r1(s.ms / n) + ' fps' + Math.round(fps(s)) + ' mx' + Math.round(s.mx) + (s.js ? ' js' + r1(s.js / n) + '/' + Math.round(s.jsM) : ''));
    if (!short) a.splice(1, 0, [o.ver, o.dev, o.os, o.scr].filter(Boolean).join(' '));
    Object.keys(o.ag).sort((x, y) => o.ag[y].ms - o.ag[x].ms).slice(0, short ? 2 : 6).forEach(k => { const q = o.ag[k]; a.push(k + ' ' + r1(q.ms / 6e4) + 'm ' + Math.floor(share(q) * 100) + ' ' + (o.k === 'ow' ? Math.round(q.tr / q.n / 1000) + 'k/' + Math.round(q.cl / q.n) + '^' + Math.round(q.trM / 1000) + 'k/' + q.clM + ' ' : '') + 'all' + Math.round(q.ta / q.n / 1000) + 'k/' + Math.round(q.ca / q.n)); });
    a.push('T' + (o.heat.map(q => q[1] + r1(q[0] / 60)).join('>') || '?') + (o.lp ? ' LP' : ''), 'q:' + (o.q.map(q => TL[q[1]] + '>' + TL[q[2]] + '@' + r1(q[0] / 60) + q[3]).join(',') || TL[o.tier]), 'cut:' + (o.br.map(q => q[1] + r1(q[0] / 60)).join(',') || 0));
    if (o.bat[0] >= 0) a.push('bat' + o.bat[0] + '>' + o.bat[1] + (o.chg ? '+' : '')); if (!short) { a.push('idle' + Math.round(o.idle / Math.max(1, o.tm) * 100) + '%', 'ld' + r1(o.load / 1000) + 's', 'rec' + (o.cost / Math.max(1, o.tm)).toFixed(2) + 'ms/s'); if (o.heap >= 0) a.push('js' + o.heap + 'MB'); }
    if (o.gpu) a.push('gpu' + o.gpu.all + 'MB(' + [o.gpu.tex, o.gpu.rt, o.gpu.buf].join('/') + ')'); if (!short) { if (o.err.length) a.push('ERR ' + o.err[0].slice(0, 70)); }
    return a.join('|');
  }
  // 头一句话：顺不顺 + 热不热 + 断没断；第二句：和现在的游戏比
  function verdict(o, g) {
    const s = total(o), ok = share(s), f = Math.round(fps(s)), hx = hotTo(o, 1e9), cut = cuts(o), pic = pics(o), sm = !s.ms ? '还没跑起来' : ok >= .95 ? (f >= 50 ? '很顺' : '够顺，每秒 ' + f + ' 张') : ok >= .85 ? '大部分时候顺，有时候卡' : '卡';
    const ht = { '': '', n: '手机没热', f: '手机有点热', s: '手机烫了', c: '手机非常烫' }[hx], a = '大地图：' + [sm, cut ? '断开了 ' + cut + ' 次' : '', pic ? '画面丢过 ' + pic + ' 次' : '', ht].filter(Boolean).join('，'), b = [];
    if (o.tm < 600) b.push('这次只玩了 ' + mins(o.tm) + '，热不热还看不准，最好玩满 20 分钟');
    if (g) {
      const gs = total(g), d = ok - share(gs), gf = Math.round(fps(gs)), r = gf ? f / gf : 1, T = Math.min(o.tm, g.tm), h1 = HOTN[hotTo(o, T)], h2 = HOTN[hotTo(g, T)];
      // 画质不一样就不说谁顺谁热：画得省的那边当然又顺又凉。顺不顺看两样：够 30 张的时间，还有平均一秒几张（60 掉到 30，前一样看不出来）
      if (s.ms && gs.ms && !sameQ(o, g, T)) b.push('两次的画质不一样，不能直接说谁更顺、谁更热：大地图是' + tierW(o, T).join('、') + '，现在的游戏是' + tierW(g, T).join('、'));
      else if (s.ms && gs.ms) b.push('比现在的游戏' + (d < -.02 || r < .9 ? '：没那么顺' : d > .02 || r > 1.1 ? '：更顺' : '：一样顺') + (r < .9 || r > 1.1 ? '（每秒 ' + f + ' 张，游戏是 ' + gf + ' 张）' : '') + (o.heat.length && g.heat.length && T >= 300 ? (h1 === h2 ? '，热得差不多' : h1 > h2 ? '，更热' : '，更凉') + (Math.abs(o.tm - g.tm) > 120 ? '（都看前 ' + Math.max(1, Math.floor(T / 60)) + ' 分钟）' : '') : ''));
    } else b.push('还没记过现在的游戏，没法比');
    if (o.heat.length && HOTN[o.heat[0][1]] > 0 && o.heat[0][0] < 5) b.push('开始的时候手机就热了，放凉再试更准');
    return [a, b.join('。') + '。'];
  }
  function result() {
    const o = last('ow'), g = last('game'); if (!o) return panel();
    const [v, sub] = verdict(o, g), s = total(o), gs = g && total(g), d = new Date(o.at), row = (n, a, b) => '<tr><td>' + n + '</td><td>' + a + '</td><td' + (b == null ? ' class="no">没记' : '>' + b) + '</td></tr>';
    const sec = x => (x.n ? (x.mx / 1000).toFixed(2) + ' 秒' : '—'), un = '看不到', H = q => whenHot(q) || un, M = q => (q.heat.length ? HOTW[hotTo(q, 1e9)] : un), bat = q => (q.bat[0] < 0 ? un : q.chg ? '在充电' : '用了 ' + Math.max(0, q.bat[0] - q.bat[1]) + '%');
    const by = ['walk', 'run', 'fly', 'swim'].map(k => [k, total(o, k)]).filter(q => q[1].ms > 3000).map(q => MODE[q[0]] + ' <b>' + pct(share(q[1])) + '</b>（' + mins(q[1].ms / 1000) + '）');
    const log = o.q.map(q => [q[0], '画面换成「' + (TIER[q[2]] || q[2]) + '」：' + (WHY[q[3]] || q[3])]).concat(o.br.map(q => [q[0], { kill: '网页被手机收回，重新打开了', lost: 'App 突然关掉了', gl: '画面丢了一下，自己重画了', stuck: '画面停了，重新打开了', boot: '地图没搭起来', bg: '切出去的时候被收回（不算断开）', left: '中间离开过 App（不算断开）' }[q[1]]])).sort((a, b) => a[0] - b[0]);
    const logs = log.slice(0, 3).map(q => '第 ' + Math.max(1, Math.ceil(q[0] / 60)) + ' 分钟，' + q[1]).join('<br>') + (log.length > 3 ? '<br>还有 ' + (log.length - 3) + ' 件，写在下面小字里' : '');
    page('ot-res', '<div class="ot-r"><div class="c1"><div><p class="when">大地图试跑结果　' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + '</p><h2>' + esc(v) + '</h2><p class="sub">' + esc(sub) + '</p></div>'
      + '<table><thead><tr><th></th><th>大地图</th><th>现在的游戏</th></tr></thead><tbody>'
      + row('玩了多久', mins(o.tm), g && mins(g.tm)) + row('顺的时间占', s.ms ? pct(share(s)) : '—', g && (gs.ms ? pct(share(gs)) : '—')) + row('动的时候每秒', s.ms ? Math.round(fps(s)) + ' 张' : '—', g && (gs.ms ? Math.round(fps(gs)) + ' 张' : '—')) + row('最卡的一下', sec(s), g && sec(gs)) + row('手机什么时候热', H(o), g && H(g)) + row('最热到', M(o), g && M(g))
      + row('画质用了', tierW(o, o.tm).join('<br>') || '—', g && (tierW(g, g.tm).join('<br>') || '—')) + row('断开重开', cuts(o) + ' 次', g && cuts(g) + ' 次') + (pics(o) || g && pics(g) ? row('画面丢过', pics(o) + ' 次', g && pics(g) + ' 次') : '') + (o.bat[0] >= 0 || (g && g.bat[0] >= 0) ? row('电量', bat(o), g && bat(g)) : '') + '</tbody></table></div><div class="c2">'
      + (by.length ? '<p class="by">每秒画满 30 张算顺。' + by.join('，') + '</p>' : '') + (logs ? '<p class="log">' + logs + '</p>' : '')
      + '<p class="raw">' + esc(raw(o)) + (g ? '<br>' + esc(raw(g, true)) : '') + '</p><p class="by">截一张图，把这一页发给我们就行。</p>'
      + '<div class="ot-row"><button class="ot-b" data-ot="again">再试一次</button><button class="ot-b pri" data-ot="home">回到游戏</button></div></div></div>');
  }
  // 骑在上面的是谁：首页上问一下游戏（哪张脸、穿哪件衣服），大地图里就照着网址接着用
  function me() { const o = {}; try { if (BIG) { const q = new URLSearchParams(location.search); ['who', 'fit'].forEach(k => { if (q.get(k)) o[k] = q.get(k); }); } else { const g = EchoWorld._debug().E.S.player, m = EchoPeople.LOOKS[g && g.gender === 'girl' ? 'girl' : 'boy'], l = window.EchoFit && EchoFit.dress ? EchoFit.dress(m) : m; o.who = EchoPeople.modelOf(l); if (l.fit) o.fit = l.fit; } } catch (e) { /* 问不到就用平常那个 */ } return o; }
  const url = q => { const p = new URLSearchParams(Object.assign(me(), q)); return 'openworld.html?trial=1' + (p.toString() ? '&' + p : ''); };
  const START = { x: 15, z: -12 };   // 小镇北门外的大路上：往前一推就是直路，前面就是桥（原来的出生点正对着一栋房子，往前推会顶在墙上；再靠近小镇一点，镜头会钻进树里）
  // 这台手机平常用哪一档（只看一眼设置，不写）：自动的话从上次量出来的那一档开始，自己定了一档的就锁在那一档。大地图没有「流畅」（平面画），用最省的
  function gfx() { try { const d = EchoWorld._debug(), st = d.E.S.settings, g = st.gfx || 'auto', t = g !== 'auto' ? g : st.gfxAuto || (d.heat && d.heat.n ? { mid: 'high', low: 'mid' } : {})[EchoWorld.gfxTier()] || EchoWorld.gfxTier(); return { tier: TL[t] && t !== '2d' ? t : 'low', auto: g === 'auto' ? 1 : 0 }; } catch (e) { return { tier: 'high', auto: 1 }; } }
  // 孩子的手机：学习锁还没开、太晚了、今天的冒险时间用完了，大地图也不能进（问游戏自己的规矩，只看不写）。返回 [为什么, 最晚玩到几点（毫秒，0 = 不限）]
  function limit() {
    try {
      const E = EchoWorld._debug().E, S = E.S; if (!(S.mon && S.mon.box || []).length) return ['', 0]; if (E.gate && !E.gate().open) return ['先做完今天的学习任务（首页上的学习锁），再来跑大地图。', 0];
      const i = EchoGame.T.playInfo(); if (!i.on) return ['', 0]; if (i.night) return ['现在太晚了，' + i.c.from + ' 到早上 ' + String(i.c.to).replace(/^0/, '') + ' 不能冒险。明天再来。', 0]; if (i.over) return ['今天的冒险时间用完了，明天再来。', 0];
      let end = Date.now() + i.left * 60e3; const m = /^(\d+):(\d+)$/.exec(i.c.from || ''); if (m) { const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); if (d < Date.now()) d.setDate(d.getDate() + 1); end = Math.min(end, +d); } return ['', end];
    } catch (e) { return ['', 0]; }
  }
  const blocked = why => page('ot-pan', '<div class="ot-card"><h2>现在还不能跑</h2><p>' + esc(why) + '</p><button class="ot-b pri" data-ot="' + (BIG ? 'home' : 'close') + '">知道了</button></div>');
  // 进大地图都走这里。首页上先问一下能不能玩；大地图这一页问不到游戏，看网址里带来的时间
  let until = BIG ? +(new URLSearchParams(location.search).get('until') || 0) : 0;
  function enter(q) { if (!BIG) { const [why, t] = limit(); if (why) { blocked(why); return false; } until = t; } else if (until && Date.now() > until) { blocked('今天的冒险时间用完了，明天再来。'); return false; } location.replace(url(until ? Object.assign({ until }, q) : q)); return true; }
  const timeUp = () => { finish('limit'); ['ot-hud', 'ot-say', 'ot-msg'].forEach(drop); page('ot-pan', '<div class="ot-card"><h2>冒险时间到了</h2><p>今天的冒险时间用完了，跑到这里的已经记好了。</p><button class="ot-b pri" data-ot="result">看结果</button></div>'); };
  ACT.again = () => { let q = BIG ? null : gfx(); if (!q) { const o = run || last('ow') || {}; q = { tier: o.tier0 || 'high', auto: o.auto === 0 ? 0 : 1 }; } if (enter(Object.assign({}, START, q))) finish('again'); };
  ACT.home = () => { if (BIG) location.replace('index.html' + (BOOT.beta ? '' : '?trial=1')); else closeAll(); };
  const closeAll = () => { document.querySelectorAll('.ot-page').forEach(o => o.remove()); document.documentElement.classList.remove('ot-open'); };
  ACT.close = closeAll; ACT.result = result;
  window.EchoTrial = { get run() { return run; }, get rows() { return rows; }, dev, hist, last, raw, total, share, verdict, result, tick, fps, tierT, perf: () => perf, keys: [K_RUN, K_HIST] };   // 测试用

  if (BIG) big(); else game();

  // ==================== 游戏这一页：入口、记现在的游戏 ====================
  let dbg = null, glN = -1; const glLost = () => { try { return dbg.E.dayLog().glLost || 0; } catch (e) { return 0; } };   // 画面丢过几次，游戏自己记着（world.js 的 rebuildGL），丢了它不声不响重画，屏幕上看不出来
  // 站着不动的时候游戏故意只画 30 张（world.js 的 tick），那时候的张数不能拿来说「慢」
  function gameIdle(bt) { const d = dbg; if (!d) return false; if (bt) return !!(d.live && d.live.H && d.live.H.active && !d.live.H.active()); const F = d.free && d.free.FR; return !d.PL.moving && !d.busy && !(F && F.on && (F.sp || F.gsp)); }
  function game() {
    document.head.appendChild(Object.assign(document.createElement('script'), { src: 'openworld-gpu.js' }));
    el('ot-go', '<button data-ot="panel">大地图试跑</button>');
    const back = load();
    if (back) {
      const [o, txt] = back;
      if (Date.now() - o.ts > STALE) { run = o; rows = txt; askPhone(); finish('stale'); }
      else if (o.k === 'game') { resume(o, txt); recUi(); }                       // 记到一半断了、关了：接着记
      else { resume(o, txt); hold(); broke(); }            // 大地图断了：手机会先回到游戏这一页，问一句
    }
    setInterval(() => {   // 不在大地图 / 对战里就不跟着每一帧跑
      if (!run || run.k !== 'game' || !live) { if (raf) { cancelAnimationFrame(raf); raf = 0; } return; }
      recUi(); const c = document.body.classList, on = c.contains('scr-world') || c.contains('scr-battle');
      if (on) { try { dbg = EchoWorld._debug(); const l = glLost(); if (glN >= 0 && l > glN) { run.br.push([Math.round(clock()), 'gl']); quiet = pnow() + QUIET; } glN = l; src = dbg.R; tierNow = src.kind === '2d' ? '2d' : src.tier || 'high'; if (!run.t1) { run.t1 = 1; run.tier = run.tier0 = tierNow; } else if (run.tier !== tierNow) { run.q.push([Math.round(clock()), run.tier, tierNow, dbg.heat && dbg.heat.n && !run.q.some(q => /^(long|hot|lowPower)$/.test(q[3])) ? dbg.heat.why : 'slow']); run.tier = tierNow; quiet = pnow() + QUIET; } } catch (e) { src = null; } if (!raf) { lastDraw = 0; quiet = pnow() + QUIET; raf = requestAnimationFrame(watch); } }
      else if (raf) { cancelAnimationFrame(raf); raf = 0; lastDraw = 0; }
    }, 1000);
    setInterval(tick, TICK);
  }
  function recUi() { const h = '<span><i></i>正在记 ' + mmss(clock()) + '</span>', o = document.getElementById('ot-rec'); if (!o) { const b = document.createElement('button'); b.id = 'ot-rec'; b.className = 'ot'; b.dataset.ot = 'panel'; b.setAttribute('style', 'border:0'); b.innerHTML = h; document.body.appendChild(b); } else o.innerHTML = h; }
  function panel() {
    const g = last('game'), o = last('ow'), rec = run && run.k === 'game';
    page('ot-pan', '<div class="ot-card"><button class="ot-x" data-ot="close" aria-label="关掉">✕</button><h2>大地图试跑</h2>'
      + (rec ? '<p>正在记现在的游戏，已经 ' + mmss(clock()) + '。照平常那样玩，多在外面跑一跑。玩够 10 到 20 分钟，点「记好了」。</p><button class="ot-b pri" data-ot="close">接着玩</button><button class="ot-b" data-ot="gdone">记好了</button><button class="ot-b" data-ot="gdrop">这次不要了</button>'
        : '<p>看看新的大地图在这台手机上顺不顺、热不热。不会动存档，不用话筒，也不联网。</p><div class="ot-2">'
        + '<div class="ot-st"><button class="ot-b' + (g ? '' : ' pri') + '" data-ot="gstart">' + (g ? '重新记现在的游戏' : '先记一下现在的游戏') + '</button><p>' + (g ? '<span class="ok">✓ 记过了：' + mins(g.tm) + '</span>' : '照平常玩 10 到 20 分钟，好和大地图比。') + '</p></div>'
        + '<div class="ot-st"><button class="ot-b' + (g ? ' pri' : '') + '" data-ot="again">开始跑大地图</button><p>先带你走一圈，一两分钟，然后随便玩。玩满 20 分钟最准。</p></div></div>'
        + '<p>两次都先让手机凉一凉，不要边充电边玩。</p>' + (o ? '<button class="ot-b" data-ot="result">看上次的结果</button>' : '')) + '</div>');
  }
  ACT.panel = panel;
  ACT.gstart = () => { finish('again'); begin('game'); recUi(); closeAll(); };
  ACT.gdrop = () => { run = null; rows = ''; live = false; lsDel(K_RUN); drop('ot-rec'); closeAll(); };
  ACT.gdone = () => {
    finish('ok'); drop('ot-rec'); const g = last('game'), s = total(g), h = hotTo(g, 1e9);
    page('ot-pan', '<div class="ot-card"><h2>现在的游戏记好了</h2><p>记了 ' + mins(g.tm) + (s.ms ? '，顺的时间占 ' + pct(share(s)) : '，可是没点「继续冒险」进岛上玩，没有画面可记') + (h ? '，手机' + (h === 'n' ? '没热' : HOTW[h]) : '') + '。</p><p>让手机歇到不热了，再跑大地图，这样才公平。</p><button class="ot-b pri" data-ot="again">现在就跑大地图</button><button class="ot-b" data-ot="close">等一会儿</button></div>');
  };
  function broke() {
    const k = (run.br[run.br.length - 1] || [0, 'left'])[1], t = { kill: '手机把大地图这一页收回去了，多半是内存不够。这也是我们想知道的，已经记下来了。', bg: '你切出去的时候，手机把大地图收回去了。', left: '上次没点「结束」就离开了。', lost: '刚才 App 突然关掉了，已经记下来了。' }[k] || '刚才画面停住了，已经记下来了。';
    page('ot-pan', '<div class="ot-card"><h2>' + (k === 'left' || k === 'bg' ? '大地图还没跑完' : '大地图刚才断开了') + '</h2><p>' + t + '</p><p>已经跑了 ' + mins(run.tm) + '。</p><button class="ot-b pri" data-ot="cont">接着跑</button><button class="ot-b" data-ot="endres">就到这里，看结果</button></div>');
  }
  ACT.cont = () => {
    const b = run.br[run.br.length - 1], t = run.tier, dn = b && (b[1] === 'kill' || b[1] === 'lost') && DOWN[t];
    if (!enter(Object.assign({ go: 1 }, run.pos || START, { tier: dn || t, auto: run.auto }))) return; run.hold = 0; run.hop = Date.now(); run.hw = ''; if (dn) { run.q.push([b[0], t, dn, 'kill']); run.tier = dn; } save();
  };
  ACT.endres = () => { finish('cut'); result(); };

  // ==================== 大地图这一页 ====================
  function big() {
    document.body.classList.add('trial'); askPhone();
    const back = load(), q = new URLSearchParams(location.search); let how = '';
    if (back && back[0].k === 'ow' && q.get('go')) { how = back[0].hop ? back[0].hw || '' : ''; resume(back[0], back[1]); }
    else { if (back) { run = back[0]; rows = back[1]; finish('again'); } begin('ow'); run.tier = run.tier0 = DOWN[q.get('tier')] || q.get('tier') === 'low' ? q.get('tier') : 'high'; run.auto = q.get('auto') === '0' ? 0 : 1; }
    live = false; mark = 0; tierNow = run.tier; save();   // 搭地图的时间不算在玩的时间里
    document.addEventListener('webglcontextlost', e => { if (e.target.closest && e.target.closest('#view')) lostPic(); }, true);   // 从搭地图的时候就听着：那时候最吃内存，画面最容易丢
    let waited = 0, wt = pnow(), pct = 0; const loadT = wt;
    el('ot-load', '<span>' + (how === 'gl' ? '画面丢了一下，正在重新打开……' : how ? esc(WHY[how] || '') + '，画面换成「' + TIER[run.tier] + '」' : '正在搭大地图……') + '</span><b>0%</b><i><u></u></i><small>数字走到头就能玩了，先别退出来</small>');
    // 搭好了，还要等它真的画出三张来才算开始：预热时交给显卡的活还排着队，这时候手机一张都不叫，字先别收（不然看见的是一片空，还会误会成「画面停了」）
    let seen = -1; const count = () => { if (++seen < 3) requestAnimationFrame(count); };
    const ready = setInterval(() => {
      const E = window.OWERR || [], n = pnow(), dt = Math.min(500, n - wt); wt = n; if (leaving || !run || run.hold) return clearInterval(ready); if (!document.hidden) waited += dt;   // 等了多久：一格一格加，切出去接电话的不算
      { const m = /(\d+)%/.exec(($('#msg') || {}).textContent || ''), o = $('#ot-load b'), v = Math.max(pct, m ? +m[1] : $('#msg') && pct < 50 ? pct : 99); if (o && v !== pct) { pct = v; o.textContent = v + '%'; $('#ot-load u').style.width = v + '%'; } }
      if (window.OW && dead()) return lostPic();
      if (window.OW && OW.ready && seen < 0) { seen = 0; requestAnimationFrame(count); }
      if (seen >= 3) { clearInterval(ready); drop('ot-load'); if (!run.load) run.load = Math.round(loadT + waited); go(); start(); }
      else if (E.some(e => /^boot|@openworld/.test(e)) || waited > 120e3) { clearInterval(ready); drop('ot-load'); sad('boot', E[0] || 'timeout'); }
    }, 200);
  }
  // 画面丢了（手机把显存收走了）：平常的游戏自己不声不响地重画，这里头一次也自己重新打开、画质不动，这样两边记的是同一件事；再丢就停下来问，降一档
  let leaving = false; const dead = () => { try { return OW.K.renderer.getContext().isContextLost(); } catch (e) { return false; } };
  function lostPic() { if (!run || leaving || run.hold) return; if (pics(run)) return sad('gl', 'context lost'); leaving = true; run.br.push([Math.round(clock()), 'gl']); reopen('gl'); }
  // 出事了：地图没搭起来 / 画面停了 / 画面又丢了
  function sad(kind, why) {
    if (!run) return; drop('ot-load'); run.err.push(String(why).replace(/\s+/g, ' ').slice(0, 160)); run.br.push([Math.round(clock()), kind]); if (DOWN[run.tier] && kind !== 'boot') { run.q.push([Math.round(clock()), run.tier, DOWN[run.tier], kind]); run.tier = DOWN[run.tier]; }
    hold(); drop('ot-say'); drop('ot-msg');
    page('ot-pan', '<div class="ot-card"><h2>' + ({ boot: '地图没搭起来', gl: '画面又丢了' }[kind] || '画面停住了') + '</h2><p>已经记下来了，不是你弄坏的。</p><button class="ot-b pri" data-ot="cont2">重新打开大地图</button><button class="ot-b" data-ot="endres">就到这里，看结果</button></div>');
  }
  ACT.cont2 = () => reopen();
  const where = () => { const P = OW.P, m = OW.mounts || {}, id = k => m[k] && m[k].id, o = { x: r1(P.x), z: r1(P.z), yaw: P.yaw.toFixed(2), orb: P.orb.toFixed(2), mode: P.mode, alt: r1(P.alt) }; if (id('run')) o.runner = id('run'); if (id('fly')) o.flyer = id('fly'); if (id('swim')) o.swimmer = id('swim'); return o; };
  function reopen(why) { leaving = true; if (live) beat(); mark = 0; run.hold = 0; run.hop = Date.now(); run.hw = why || ''; if (window.OW && OW.ready) run.pos = where(); live = false; save(); location.replace(url(Object.assign({ go: 1 }, until ? { until } : {}, run.pos || START, { tier: run.tier, auto: run.auto }))); }

  let next = 0, lastIn = 0, err0 = 0, frames = 0, busy = false;
  function start() {
    quiet = pnow() + QUIET; hud(); err0 = OWERR.length;
    ['pointerdown', 'pointermove'].forEach(n => addEventListener(n, () => { lastIn = pnow(); }, { passive: true, capture: true }));
    if (OW.paced) { src = { info: () => OW.K.renderer.info }; watch(0); } else { OW.stop(); requestAnimationFrame(loop); }
    setInterval(tick, TICK); setInterval(slowJobs, 160); step(run.step);
  }
  // 自己管每秒画几张：动的时候最多 60 张、停着 30 张（和 world.js 的 tick 一样的算法）。顺便量这一张脚本用了多少毫秒
  function loop(t) {
    requestAnimationFrame(loop); if (!run || !live || document.hidden || t < next - 2) return;
    const P = OW.P, s = OW.stick || {}, b = OW.btn || {}; idleNow = !(Math.abs(P.v) > .05 || s.x || s.y || b.up || b.down || P.auto || t - lastIn < 400 || (OW.key && Object.values(OW.key).some(Boolean)));
    const gap = 1000 / (idleNow && !(auto() && perf.on) ? 30 : 60); next = Math.max(next + gap, t + gap - 6);
    const a = pnow(); try { OW.frame(t); } catch (e) { return sad('stuck', 'frame ' + (e && (e.message || e))); } const js = pnow() - a;
    modeNow = P.mode; tierNow = run.tier; const r = OW.K.renderer.info.render, q = (OW.stat && OW.stat.plain) || r; drawn(t, js, q.tris || q.triangles || 0, q.calls || 0, r.triangles, r.calls); frames++; const dt = lastT ? t - lastT : 16; lastT = t; if (auto()) tune(t, dt);
  }

  // 降档。why：slow 慢 / long 玩久了 / hot 烫 / lowPower 低电量
  async function lower(why) {
    const to = DOWN[run.tier]; if (!to || busy) return; busy = true; const from = run.tier; run.q.push([Math.round(clock()), from, to, why]); run.tier = to;
    let ok = false; if (typeof OW.setTier === 'function') { try { ok = (await OW.setTier(to)) !== false; } catch (e) { run.err.push('setTier ' + (e.message || e)); } }
    if (!ok) return reopen(why); quiet = pnow() + QUIET; lastDraw = 0; busy = false; Object.assign(perf, { n: 0, sum: 0, t0: 0, slow: 0 }); save(); tell(WHY[why] + '，画面换成「' + TIER[to] + '」');
  }
  // 什么时候降，照抄 world.js 的 heatTune、autoTune（每画一张看一眼，只做几个加法）
  const perf = { n: 0, sum: 0, t0: 0, on: true, slow: 0, wait: 0, last: 0 }, auto = () => !!run && run.auto !== 0 && !KEEP; let lastT = 0;
  function tune(now, dt) {
    if (!live || busy || !run) return;
    // 玩满 15 分钟（中间放下歇过 5 分钟的重新算）、烫了、开着低电量：只降一次。游戏是等站住了再换；飞着站不住，最多等 20 秒
    if (DOWN[run.tier] && !run.q.some(q => q[3] === 'long' || q[3] === 'hot' || q[3] === 'lowPower')) {
      const why = HOTN[dev.th] >= 2 ? 'hot' : dev.low ? 'lowPower' : clock() - (run.rest || 0) >= LONG ? 'long' : '';
      if (!why) perf.wait = 0; else { perf.wait = perf.wait || now; if (idleNow || now - perf.wait > 20e3) return lower(why); return; }
    }
    // 刚进来量三四秒，以后每 30 秒量一次：平均一张超过 20 毫秒（精美）/ 24 毫秒（标准）就降
    if (!perf.t0) { perf.t0 = now; perf.on = true; return; } if (now < perf.t0) { perf.on = false; return; } perf.on = true;
    if (dt > 250) { perf.slow++; if (perf.slow < 12 || now - perf.t0 < 1200) return; perf.n = 20; perf.sum = 20 * dt; perf.slow = 0; } else { perf.slow = 0; if (now - perf.t0 < 1200) return; }
    perf.n++; perf.sum += dt; if (perf.n < 150 && now - perf.t0 < 4500) return; if (perf.n < 20) { perf.n = 0; perf.sum = 0; perf.t0 = now; return; }
    const avg = perf.last = perf.sum / perf.n; perf.n = 0; perf.sum = 0; perf.t0 = now + TUNE_EVERY; perf.on = false; if (avg > SLOW_MS[run.tier]) lower('slow');
  }
  function hud() { if (!run) return; const h = HOTW[dev.th]; let o = document.getElementById('ot-hud'); if (!o) o = el('ot-hud', '<span></span><button data-ot="end">结束</button>'); o.firstChild.textContent = mmss(clock()) + (dev.th ? '　手机' + h : ''); }
  ACT.endnow = () => { finish('ok'); ['ot-hud', 'ot-say', 'ot-msg'].forEach(drop); result(); };
  // 没玩满就点了「结束」：先问一句（它离「跳过」很近，容易点错；一结束，热不热就要从头再量）。问的时候画面停着，不算时间
  ACT.end = () => { if (!run) return; if (clock() >= FULL) return ACT.endnow(); flushAcc(); hold(); page('ot-pan', '<div class="ot-card"><h2>才玩了 ' + mins(run.tm) + '，要结束吗？</h2><p>玩满 ' + FULL / 60 + ' 分钟，热不热才看得准。</p><button class="ot-b pri" data-ot="on">接着玩</button><button class="ot-b" data-ot="endnow">结束，看结果</button></div>'); };
  ACT.on = () => { closeAll(); run.hold = 0; quiet = pnow() + 300; lastDraw = 0; lastT = 0; perf.n = perf.sum = 0; if (perf.on) perf.t0 = 0; go(); };
  let told = 0; const tell = (s, ms) => { told = pnow() + (ms || 5000); el('ot-msg', esc(s)); };   // 过几秒自己收起来的一句话，在带路那张卡片下面

  // ---------- 带路：一次一句，做到了自己往下走 ----------
  const near = (x, z, r) => Math.hypot(OW.P.x - x, OW.P.z - z) < r; let st = null, altOn = false, sx = 0, sz = 0, wp = 0, moved = 0;
  // 操作是「一根拇指 + 两个按钮」（openworld.js）：往前推往上飞；「降落」下面是海就落进海里（换渡船龟来接），离岸近就落在岸上。
  // alt：做到一半样子不对了（该飞的时候落了地）换成另一句；to：跳过的时候往后走几步（没落到海里，「在海里游」那一步也不用说了）
  const STEPS = [
    { t: '按住左下角的圆圈往前推，骑着它跑', hit: '#stick', ok: () => moved > 12 },
    { t: '跟着箭头跑，过那座木桥', way: [[15, -44], [15, -51], [15, -55.5], [3, -55.5], [3, -62]], r: 2.2, ok: () => OW.P.z < -60 },
    { t: '点「起飞」', hit: '#modes [data-m=fly]', ok: () => OW.P.mode === 'fly', skip: () => OW.setMode('fly') },
    { t: '往前推，飞高一点，跟着箭头飞过两座岛', hit: '#stick', way: [[104, -101], [199, -195]], r: 22, ok: () => wp > 1, alt: { on: () => OW.P.mode !== 'fly', t: '点「起飞」，再飞起来', hit: '#modes [data-m=fly]' } },
    { t: '飞到海上，点「降落」，落到海里', hit: '#modes [data-m=fly]', way: [[158, -166]], r: 10, ok: () => OW.P.mode === 'swim', to: 2, alt: { on: () => OW.P.mode !== 'fly', t: '落在岸上了。点一下渡船龟，骑着它跑进海里', hit: '#modes [data-id=ferryshell]' } },
    { t: '往前推，在海里游一会儿', ok: () => OW.P.mode === 'swim' && moved > 22 },
  ];
  function step(i) {
    run.step = i; altOn = false; st = STEPS[i] || null; sx = OW.P.x; sz = OW.P.z; wp = 0; moved = 0; document.querySelectorAll('.ot-hit').forEach(o => o.classList.remove('ot-hit')); save();
    if (!st) { if (i === STEPS.length) { run.step = i + 1; drop('ot-say'); tell('随便玩吧！点头像换伙伴，拖一下画面能转着看。玩满 20 分钟最好，然后点「结束」', 11000); } return; }
    if (st.hit && $(st.hit)) $(st.hit).classList.add('ot-hit');
    el('ot-say', '<div id="ot-ar"' + (st.way ? '' : ' hidden') + '><svg viewBox="0 0 24 24"><path d="M12 2l7 18-7-4-7 4z" fill="#ff6b57" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg><span></span></div><b>' + st.t + '</b><button data-ot="skip">跳过</button>').hidden = false;
  }
  ACT.skip = () => { if (!st) return; if (st.skip) st.skip(); step(run.step + (st.to || 1)); };
  // 一秒六次就够的事：箭头、这一步做到没有、画面是不是停了
  const FROZEN = 25e3;   // 顿几秒又好了的（刚进来时显卡还在忙）只记成「最卡的一下」，不打断；25 秒一张都没有才说停住了
  let fSeen = 0, fT = 0, still = 0, hudT = 0;   // still：没画新的一张，一共等了多久。一格一格加、一次最多算半秒：脚本自己忙着的那几秒不算「画面停了」
  function slowJobs() {
    const n = pnow(), dt = Math.min(500, n - fT); fT = n; if (!run || !live || document.hidden) { still = 0; return; } const P = OW.P;
    if (OWERR.length > err0) { err0 = OWERR.length; const e = OWERR[err0 - 1]; if (/^frame/.test(e)) return sad('stuck', e); if (run.err.length < 5) run.err.push(String(e).replace(/\s+/g, ' ').slice(0, 160)); }
    if (n - hudT > 1000) { hudT = n; hud(); } const f = OW.paced ? seenF : frames; if (f !== fSeen) { fSeen = f; still = 0; } else if ((still += dt) > FROZEN) return sad('stuck', 'no frame for ' + FROZEN / 1000 + 's');
    if (dead()) return lostPic();
    if (told && $('#ow-say.on')) told += dt;   // 游戏自己有话说的时候这一句先让开（样子里写着），时间也先不走
    if (told && n > told) { told = 0; drop('ot-msg'); } if (!st) return;
    moved += Math.hypot(P.x - sx, P.z - sz); sx = P.x; sz = P.z;
    if (st.way) { while (st.way[wp] && near(st.way[wp][0], st.way[wp][1], st.r || 4)) wp++; const w = st.way[Math.min(wp, st.way.length - 1)], dx = w[0] - P.x, dz = w[1] - P.z, so = Math.sin(P.orb), co = Math.cos(P.orb), a = document.getElementById('ot-ar'); if (a) { a.firstChild.style.transform = 'rotate(' + Math.atan2(co * dx - so * dz, -(so * dx + co * dz)).toFixed(2) + 'rad)'; a.lastChild.textContent = Math.round(Math.hypot(dx, dz)) + ' 步'; } }
    if (st.alt && !P.hop && altOn !== st.alt.on()) { altOn = !altOn; const q = altOn ? st.alt : st, b = $('#ot-say b'); if (b) b.textContent = q.t; document.querySelectorAll('.ot-hit').forEach(o => o.classList.remove('ot-hit')); if (q.hit && $(q.hit)) $(q.hit).classList.add('ot-hit'); }
    if (st.ok()) step(run.step + 1);
  }
})();
