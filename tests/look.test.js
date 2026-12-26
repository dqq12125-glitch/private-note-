// 新画风的大地图（world3d-open.js，网址带 ?look=new 才打开）：
//   · 不带开关：一切照旧——还是老的 3D 渲染器，新渲染器一行都不跑
//   · 带开关：第一座小镇和 1 号路用新渲染器画得出来；主角、跟着走的怪兽、人物、道具、提示都贴着地面；委托的「?」、训练师的「!」、按 A 的提示都在；
//     地形只跟着地图数据走（台阶是真的坎、能走的格子之间没有陡坡、水比岸低）；来回切地图显存不涨；进屋换成新画风的室内（world3d-in.js，细查在 tests/indoor.test.js）、出来再换回来；
//     房子挡在镜头前会淡出去；画面丢了能重建；没有 WebGL2 退回 2D；怪兽模型读不到就用纸片图标；三档画质都能画
//   · 人物：people3d.js 装着就是 3D 小人（主角、镇上每个人），没装、或者它说这个造型不行，就还是纸片；头上的「?」「!」「A」在头顶上面；
//     剧情换造型、把人藏起来都跟着变；来回切地图小人不越攒越多；镇上站满人时 draw call 和三角形还在预算里
//   · 整个世界（第 8 节）：所有户外地图都是新画风（包括地上画着斑马线的规则城）、省电档在预算里、没有报错；每座岛的树、房子、天气、远景是它自己的；
//     瀑布真的从高处冲下来、冰面和岩浆单独画；最重的几张图镜头转到四面都在预算里
//   · 转镜头（第 9 节，只有新画风有）：不转的时候和原来一样；Q / E 键、右半边屏幕拖（真的触摸事件）、上下拖调俯角；
//     摇杆 / 方向键 / 键盘的「上」朝镜头看过去的方向走（0° / 90° / 180° / 270°，停在 45° 不来回跳）；双击回到主角身后、点指北针回正北；
//     不和 A / B 键、摇杆抢手指；进了屋（新画风的室内）照样能转；对话框开着、老画风、2D 都不能转；四面转过去主角都不被房子和树挡住、头上的牌子朝着镜头；
//     转着镜头换地图显存不涨、角度留着
//   · 画面丢了自己恢复（第 10 节，world.js 的 rebuildGL / glWatch）：画着的时候丢了 → 重建、镜头角度留着、摇杆方向和画面一致；重建以后进屋、换地图、显存都正常；
//     没显示的那张画布丢了（屋里那张悄悄拆掉、户外那张整个重建）；一建好就丢（像 iPhone 那样编译着色器时抛异常）→ 没有没接住的错误、出错记录只有一条；
//     新画风连着两次没画成 → 退到经典 3D，经典也不行 → 2D；draw 每帧都抛异常循环不停、不刷屏；退下来以后隔一阵再进大地图 / 改设置会从头再试；
//     事件没到页面、或者一直在画可是帧数不动，靠每秒一次的体检发现
// 运行：node tests/look.test.js（自己起一个本机小网站，这样怪兽的模型读得到；无头浏览器用软件渲染，慢，所以大多数检查用标准档）
//   node tests/look.test.js --only=orbit 只跑第 9 节（转镜头，约 3 分钟）
//   node tests/look.test.js --only=peak  只跑 9.10 节（重画影子那一帧，约 2 分钟）
//   node tests/look.test.js --only=lost  只跑第 10 节（画面丢了自己恢复，约 5 分钟）
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const U = require('./until');
const ROOT = path.join(__dirname, '..'), out = path.join(__dirname, 'screenshots');
fs.mkdirSync(out, { recursive: true });
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', glb: 'model/gltf-binary', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', ogg: 'audio/ogg', woff2: 'font/woff2' };
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { const file = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); if (!file.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(file, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(file).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); }).listen(0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port })); });
const opts = { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] };
if (process.env.CHROMIUM_PATH) opts.executablePath = process.env.CHROMIUM_PATH;
let fails = 0;
const check = (ok, what) => { console.log((ok ? '✓ ' : '✗ ') + what); if (!ok) fails++; return ok; };
// 各岛的主线都做完了（第 8 节逛遍整个世界用：进地图不演剧情、不被对手拦住）
const ALLDONE = Object.fromEntries([...Array(13).keys()].map(i => ['s:ch' + i, 1]).concat(['rival2', 'rival3', 'rival4', 'rival5', 'kai_final', 'w11in', 'z1intro', 'z1kai', 'f3in', 'f4in', 'c5intro', 'c7intro', 'a9in', 'f2call', 'c6call'].map(k => ['s:' + k, 1])));
const SAVE = (gfx, extra) => ({
  seenIntro: true, coins: 500, micCheck: 1, settings: { tts: 'online', mode: 'self', gfx, sfx: false, gate: false, music: 'off' }, player: { gender: 'girl', name: 'Coco' },
  mon: { v: 2, box: [{ uid: 'm1', sp: 'emberpup', lv: 12, xp: 0 }], team: ['m1'], dex: { emberpup: 'caught' }, balls: 10, potions: 10, bag: {}, badges: {} },
  world: { v: 3, started: true, map: 't0', x: 14, y: 9, dir: 'up', visited: { 0: 1 }, flags: Object.assign({ 's:intro': 1, 's:mom': 1, 's:starter': 1, 's:rival1': 1, 's:expshare': 1, qtip: 1 }, (extra && extra.flags) || {}), daily: {}, repel: 99999 },
});

(async () => {
  const { s, base } = await serve();
  const b = await chromium.launch(opts);
  const allErrs = [];
  // 开一页进大地图。url：网址后面带的参数；before：进页面之前在浏览器里做的手脚
  async function open(query, gfx, o) {
    o = o || {};
    const ctx = await b.newContext({ viewport: o.vp || { width: 390, height: 844 }, hasTouch: !!o.touch }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(60000);   // 机器忙的时候点一下按钮也要等好几秒（原来 20 秒，处理器放慢 4 倍时在这里就断了）
    p.on('pageerror', e => { errs.push(e.message); allErrs.push(e.message); console.log('  [err]', e.message.slice(0, 200)); });
    if (o.init) await ctx.addInitScript(o.init, o.initArg);
    if (o.block) await ctx.route(o.block, r => r.abort());
    await p.goto((o.file ? 'file://' + path.join(ROOT, 'index.html') : base + '/index.html') + (query || ''));
    await p.evaluate(([sv, ls]) => { localStorage.setItem('echo-island-v1', JSON.stringify(sv)); if (ls) localStorage.setItem('echo-look', ls); else localStorage.removeItem('echo-look'); }, [SAVE(gfx, o.save), o.ls || '']);
    await p.reload();
    await p.waitForSelector('[data-act=wEnter]');
    await p.click('[data-act=wEnter]');
    await p.waitForFunction(() => { try { const d = EchoWorld._debug(); return d.R && d.M && (d.R.kind === '2d' || d.R.info().render.frame > 1); } catch (e) { return false; } }, null, { timeout: 120000 });
    const W = ms => p.waitForTimeout(ms), E = (fn, a) => p.evaluate(fn, a);
    const t = {
      ctx, p, W, E, errs,
      st: () => E(() => { const d = EchoWorld._debug(), R = d.R, i = R.info ? R.info() : null; return { kind: R.kind, look: R.look || '', using: R.using ? R.using() : '', map: d.M.id, calls: i ? i.render.calls : 0, tris: i ? i.render.triangles : 0, mem: i ? i.memory.geometries + i.memory.textures : 0, prog: i && i.programs ? i.programs.length : 0, frame: i ? i.render.frame : 0, canv: document.querySelectorAll('#w-view canvas.w-canvas').length, marks: R.marks ? R.marks() : -1 }; }),
      async closeDlg() { for (let i = 0; i < 40 && await E(() => !!EchoWorld._debug().dlg); i++) { await E(() => { const pk = document.querySelectorAll('#w-dlg [data-act=wPick]'); const a = pk.length ? pk[pk.length - 1] : document.querySelector('#w-dlg [data-act=wSkip]') || document.querySelector('#world [data-act=wA].ba'); if (a) a.click(); }); await W(120); } },   // 要选的时候选最后一个（「以后再说」），不去开聊天
      async go(id, how) { await E(([id, how]) => EchoWorld._debug().goMap(id, how), [id, how]); await p.waitForFunction(id => EchoWorld._debug().M.id === id, id); await U.landed(p); await t.closeDlg(); await t.frames(2); },
      // 按条件等的那几样（tests/until.js）：镜头停稳、主角停稳、显存停稳、画面里过了多久、条件成立
      still: () => U.camStill(p), rest: () => U.heroStill(p), calm: () => U.memStill(p), ran: ms => U.ran(p, ms), till: (fn, arg, max) => U.until(p, fn, arg, max),
      tp: (x, y, dir) => E(([x, y, dir]) => { const d = EchoWorld._debug(), D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]; d.PL.x = d.PL.fx = x; d.PL.y = d.PL.fy = y; d.PL.dir = dir; d.PL.moving = false; d.FL.x = d.FL.fx = x - D[0]; d.FL.y = d.FL.fy = y - D[1]; }, [x, y, dir]),
      // 等再画 n 帧（软件渲染一帧可能要零点几秒）
      async frames(n) { const f0 = (await t.st()).frame; await p.waitForFunction(([f0, n]) => { const R = EchoWorld._debug().R; return R.kind === '2d' || R.info().render.frame >= f0 + n; }, [f0, n], { timeout: 60000 }).catch(() => {}); },
      probe: () => E(() => { const R = EchoWorld._debug().R; return R.probe ? R.probe() : null; }),
    };
    return t;
  }
  const near = (a, bb, eps) => Math.abs(a - bb) <= (eps || .02);
  const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7);
  let t, st, pr;
  // 来回切地图用：到这张图，记显存里的东西有多少
  const memOf = async id => { await t.go(id, id === 'r0' ? 'from:t0' : 'from:r0'); await t.calm(); const q = await t.st(); return { mem: q.mem, prog: q.prog, using: q.using }; };
  if (!ONLY) {

  // ---------- 1. 不带开关：一切照旧 ----------
  t = await open('', 'mid', { file: true });
  st = await t.st();
  check(st.kind === '3d' && !st.look && !st.using && st.canv === 1, '不带开关：还是老的 3D 渲染器，只有一张画布 ' + JSON.stringify({ kind: st.kind, look: st.look, canv: st.canv }));
  check(await t.E(() => !!window.EchoWorldOpen && EchoWorldOpen.on === false && typeof EchoWorldOpen.create === 'function'), '新渲染器的文件装进来了，但是没打开');
  check(await t.E(() => !EchoWorld._debug().R.probe && !EchoWorld._debug().R.using), '老渲染器身上没有新渲染器的东西');
  await t.go('r0', 'from:t0'); st = await t.st();
  check(st.kind === '3d' && !st.look && st.calls > 3, '不带开关：1 号路也是老渲染器画的');
  // 老画风不能转镜头：按 Q 没反应，右半边屏幕不接手指，没有指北针，「上」还是往北走
  await t.tp(12, 30, 'down'); await t.p.keyboard.press('q'); await t.p.keyboard.press('e');
  await t.p.keyboard.press('ArrowUp'); await t.rest();
  { const q = await t.E(() => { const d = EchoWorld._debug(), c = document.getElementById('w-compass'), z = document.getElementById('w-orb'); return { api: !!d.R.orbit || !!d.R.quarter, cls: document.getElementById('world').classList.contains('cam-on'), compass: !!c && !c.hidden, zone: !!z && getComputedStyle(z).display !== 'none', dir: d.PL.dir, y: d.PL.y }; });
    check(!q.api && !q.cls && !q.compass && !q.zone && q.dir === 'up' && q.y === 29, '老画风不能转镜头：没有指北针，右半边屏幕不接手指，按「上」还是往北走 ' + JSON.stringify(q)); }
  check(!t.errs.length, '不带开关：没有报错');
  await t.ctx.close();

  // ---------- 2. 带开关：第一座小镇 ----------
  t = await open('?look=new', 'mid');
  st = await t.st();
  check(st.kind === '3d' && st.look === 'new' && st.using === 'open', '带开关：小镇用新渲染器（' + st.using + '）');
  check(st.calls > 8 && st.tris > 20000, '小镇画出来了 ' + JSON.stringify({ calls: st.calls, tris: st.tris }));
  check(st.calls < 120 && st.tris < 360000, '标准档、镇上站满人：draw call 和三角形在预算里（' + st.calls + ' 次、' + st.tris + ' 个）');
  await t.p.screenshot({ path: out + '/look-t0.png' });
  // 跟着走的怪兽：模型下载好就换上模型（本机小网站读得到）
  await t.tp(14, 14, 'up');
  await t.p.waitForFunction(() => { const pr = EchoWorld._debug().R.probe(); return pr && pr.model; }, null, { timeout: 30000 }).catch(() => {});
  let pr = await t.probe();
  check(pr.model === true && pr.icon === false, '跟着走的怪兽用的是会动的模型');
  // 都贴着地面
  const onGround = await t.E(() => {
    const R = EchoWorld._debug().R, pr = R.probe(), bad = [];
    const chk = (name, p, lift) => { const g = pr.at(p[0], p[2]); if (!(Math.abs(p[1] - g) <= (lift || .02))) bad.push(name + ' ' + p.map(v => v.toFixed(2)).join(',') + ' 地面 ' + g.toFixed(2)); };
    chk('主角', pr.player); if (pr.follower) chk('怪兽', pr.follower);
    pr.people.forEach((q, i) => chk('人' + i, q)); pr.picks.forEach((q, i) => chk('道具' + i, q, .12));
    return { bad, people: pr.people.length, picks: pr.picks.length, follower: !!pr.follower };
  });
  check(onGround.bad.length === 0 && onGround.people >= 6 && onGround.follower, '主角、怪兽、' + onGround.people + ' 个人、' + onGround.picks + ' 个道具都贴着地面' + (onGround.bad.length ? '：' + onGround.bad.join(' | ') : ''));
  // 人物是 3D 小人：主角和镇上每个人都是，没有纸片；活着的小人正好是画着的这些（没有多出来的）
  check(pr.p3.on && pr.p3.player && pr.p3.people >= 6 && pr.p3.paper === 0 && pr.p3.live === pr.p3.people + 1, '主角和镇上 ' + pr.p3.people + ' 个人都是 3D 小人，没有纸片 ' + JSON.stringify(pr.p3));
  check(pr.heads.length >= 6 && pr.heads.every(h => h.top > .95 && h.top < 1.7), '每个人的头顶高度像样（' + pr.heads.map(h => h.top.toFixed(2)).join(' ') + '）');
  // 站到镇子南头往北看（大半个镇子和镇上的人都在画面里）：draw call 和三角形还在预算里
  await t.tp(12, 19, 'up'); await t.still();
  // 量五帧取中间那个：影子隔一阵才重画一次，正好赶上那一帧会多出将近十万个三角形，不是平常的样子
  { const q = []; for (let i = 0; i < 5; i++) { await t.frames(3); q.push(await t.st()); } q.sort((a, b) => a.tris - b.tris); st = q[2]; console.log('  五帧：' + q.map(v => v.calls + '/' + v.tris).join(' ')); }
  check(st.calls > 30 && st.calls < 120 && st.tris < 360000, '标准档、整个镇子连人都在画面里：' + st.calls + ' 次 draw call、' + st.tris + ' 个三角形，在预算里');
  await t.tp(14, 14, 'up'); await t.frames(3);
  // 剧情换造型 / 把人藏起来：换了造型的还是 3D 小人（旧的收掉了），藏起来的不画，放回来又在
  {
    const p0 = pr.p3;
    await t.E(() => { const d = EchoWorld._debug(), n = d.M.npcs.find(q => q.role === 'talk' && typeof q.look === 'string'); window.__sw = { n, look: n.look, hid: EchoStory.hidden }; n.look = 'hiker'; });
    await t.frames(3); const p1 = (await t.probe()).p3;
    await t.E(() => { const w = window.__sw; EchoStory.hidden = (SC, q) => q === w.n || w.hid(SC, q); });
    await t.frames(3); const p2 = (await t.probe()).p3;
    await t.E(() => { const w = window.__sw; EchoStory.hidden = w.hid; w.n.look = w.look; });
    await t.frames(3); const p3 = (await t.probe()).p3;
    check(p1.people === p0.people && p1.live === p0.live && p2.people === p0.people - 1 && p3.people === p0.people && p3.live === p0.live && p3.paper === 0, '换造型、藏起来、放回来：小人跟着变，没有多出来的 ' + JSON.stringify([p0, p1, p2, p3].map(q => q.people + '/' + q.live)));
  }
  // 沙滩往海里低下去、码头上的人站在木板上（比水面高）、水比岸低
  const sea = await t.E(() => { const pr = EchoWorld._debug().R.probe(); return { grass: pr.at(14.5, 14.5), sand: pr.at(9.5, 21.5), pier: pr.at(13.5, 23.5), sea: pr.sea, bed: pr.ground(5.5, 24.5) }; });
  check(sea.sand < sea.grass - .1 && sea.sand > sea.sea && sea.pier > sea.sea + .1 && sea.bed < sea.sea - .2, '沙滩比草地低、比水面高；码头在水面上；水底比水面低 ' + JSON.stringify(sea, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  // 委托的「?」、按 A 的提示
  check((await t.st()).marks >= 1, '有委托的人头上有「?」（' + (await t.st()).marks + ' 个）');
  await t.tp(10, 17, 'up'); await t.frames(3);
  pr = await t.probe();
  const hintOk = await t.E(() => { const pr = EchoWorld._debug().R.probe(); return !!pr.hint && Math.abs(pr.hint[0] - 10.5) < .01 && Math.abs(pr.hint[2] - 16.5) < .01 && pr.hint[1] > pr.at(10.5, 16.5) + 1.2; });
  check(hintOk, '面对着人：头顶上有按 A 的提示');
  // 自由跑的时候，提示的那一格可能不是整数（跟着的怪兽站在两格中间）：照样画，不报错、不退回老渲染器（以前一转身就退成老画风）
  await t.E(() => { const R = EchoWorld._debug().R, d = R.draw; window.__fr = { R, d, n: 0 }; R.draw = function (n, V) { const h = V.hint; V.hint = { x: 14.37, y: 13.62 }; window.__fr.n++; try { return d.call(this, n, V); } finally { V.hint = h; } }; });
  await t.p.waitForFunction(() => window.__fr.n >= 3, null, { timeout: 30000 }).catch(() => {}); st = await t.st();
  check(await t.E(() => window.__fr.n >= 3 && EchoWorld._debug().R === window.__fr.R) && st.look === 'new' && !t.errs.length, '提示的格子不是整数：还是新画风，没有报错');
  await t.E(() => { window.__fr.R.draw = window.__fr.d; }); await t.frames(2);
  // 头上的牌子都在头顶上面一点（3D 小人有高有矮、有帽子，牌子跟着头顶走）
  const hd = await t.E(() => { const pr = EchoWorld._debug().R.probe(); return { marks: pr.heads.filter(h => h.quest != null).map(h => ({ top: h.top, y: h.quest })), hint: pr.hintTop - pr.at(10.5, 16.5) }; });
  check(hd.marks.length >= 1 && hd.marks.every(q => q.y > q.top + .25 && q.y < q.top + 1.3) && hd.hint > hd.marks[0].top + .25, '「?」在头顶上面（头顶 ' + hd.marks.map(q => q.top.toFixed(2)).join(' ') + '，牌子 ' + hd.marks.map(q => q.y.toFixed(2)).join(' ') + '），「A」也在头顶上面');
  // 训练师的「!」（直接给一个人挂上，看画不画）
  await t.E(() => { const n = EchoWorld._debug().M.npcs[1]; n.alert = performance.now() + 8000; });
  await t.frames(2);
  pr = await t.probe();
  check(pr.alerts >= 1 && pr.heads.filter(h => h.alert != null).every(h => h.alert > h.top + .25 && h.alert < h.top + 1.3), '「!」画出来了，在头顶上面');
  // 面朝北和人说话：镜头抬高（不然主角把对面的人挡住）
  await t.still();
  // 2026-12-17 镜头放低、放近：平常约 14–16°，对着人抬到约 22°（原来是 18° → 34°）
  check((await t.probe()).pitch > .33, '面朝北对着人：镜头抬高了（俯角 ' + Math.round((await t.probe()).pitch * 57.3) + '°）');
  // 和 3D 小人说话（对话框开着）：镜头绕到主角右后方一点（不然 TA 的脸被主角的头挡住）；说完转回正北
  await t.E(() => document.querySelector('#world [data-act=wA].ba').click());
  await t.p.waitForFunction(() => !!EchoWorld._debug().dlg, null, { timeout: 30000 }).catch(() => {});
  await t.still();
  const yaw1 = (await t.probe()).yaw;
  await t.closeDlg(); await t.still();
  const yaw2 = (await t.probe()).yaw;
  check(yaw1 > .2 && yaw1 < .6 && Math.abs(yaw2) < .05, '说话时镜头绕到旁边（' + Math.round(yaw1 * 57.3) + '°），说完转回正北（' + Math.round(yaw2 * 57.3) + '°）');
  // 镜头：在主角南边上方、朝北看，俯角比老版小得多（看得到地平线）。镜头是慢半拍跟过来的，等它停稳
  await t.tp(14, 14, 'up'); await t.still();
  pr = await t.probe();
  check(pr.cam[2] > pr.player[2] + 5 && pr.cam[1] > pr.player[1] + 2.5 && pr.pitch > .15 && pr.pitch < .5, '镜头在主角身后上方，俯角 ' + Math.round(pr.pitch * 57.3) + '°（老版约 50°） ' + JSON.stringify({ cam: pr.cam.map(v => +v.toFixed(1)), player: pr.player.map(v => +v.toFixed(1)) }));
  // 草按远近分块：近处那几块用细的零件，远处用省的，再远的簇不画
  const g2 = pr.grass;
  check(g2.chunks >= 4 && g2.near >= 1 && g2.near < g2.chunks && g2.drawn > 200 && g2.drawn < g2.all, '草分成 ' + g2.chunks + ' 块，近处 ' + g2.near + ' 块用细的；现在画着 ' + g2.drawn + ' / ' + g2.all + ' 簇（远处的没画）');
  // 地图外面：北口外面是一条山谷，过了垭口落进海里（从镇上能看到海），两边各有一座山
  const vista = await t.E(() => { const pr = EchoWorld._debug().R.probe(); return { near: pr.outer(14.5, -8), far: pr.outer(14.5, -42), l: pr.outer(5, -12), r: pr.outer(25, -12), sea: pr.sea }; });
  check(vista.near.val > .6 && vista.near.h > 0 && vista.far.h < vista.sea && vista.l.hill > .6 && vista.r.hill > .6 && vista.l.h > 1.5 && vista.r.h > 1.5, '北口外面是山谷，过了垭口落进海里（' + vista.far.h.toFixed(1) + '），两边是山（' + vista.l.h.toFixed(1) + ' / ' + vista.r.h.toFixed(1) + '）');
  check(typeof pr.line === 'boolean' && pr.buildMs > 0 && pr.buildMs < 20000, '描边用的深度图试过了（' + (pr.line ? '能用' : '不能用，不描边') + '）；这张地图建了 ' + pr.buildMs + ' 毫秒');
  // 房子挡在镜头和主角中间：淡出去；走开又回来
  await t.tp(14, 3, 'up'); await t.still();
  const f1 = (await t.probe()).faded;
  await t.tp(14, 14, 'up'); await t.still();
  const f2 = (await t.probe()).faded;
  check(f1 >= 1 && f2 === 0, '站到大房子后面，房子淡出去（' + f1 + ' 栋）；走开以后恢复');

  // ---------- 3. 1 号路：台阶是真的坎，能走的地方没有陡坡 ----------
  await t.go('r0', 'from:t0'); st = await t.st();
  check(st.using === 'open' && st.calls > 8 && st.tris > 20000, '1 号路也是新渲染器画的 ' + JSON.stringify({ calls: st.calls, tris: st.tris }));
  await t.p.screenshot({ path: out + '/look-r0.png' });
  const relief = await t.E(() => {
    const d = EchoWorld._debug(), m = d.M, pr = d.R.probe(), W = EchoMaps.WALK, at = (x, y) => pr.at(x + .5, y + .5);
    let steep = 0, drop = 9, wet = 0, n = 0;
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      const c = m.grid[y][x];
      if (c === 'L' && y > 0 && y < m.H - 1 && W.includes(m.grid[y - 1][x]) && W.includes(m.grid[y + 1][x])) drop = Math.min(drop, at(x, y - 1) - at(x, y + 1));
      if (!W.includes(c)) continue;
      n++;
      if (!isFinite(at(x, y))) steep = 99;
      [[1, 0], [0, 1]].forEach(([dx, dy]) => { const q = m.grid[y + dy] && m.grid[y + dy][x + dx]; if (q && W.includes(q)) steep = Math.max(steep, Math.abs(at(x, y) - at(x + dx, y + dy))); });
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const q = m.grid[y + dy] && m.grid[y + dy][x + dx]; if (q === '~' && pr.ground(x + dx + .5, y + dy + .5) > at(x, y) - .05) wet++; });
    }
    return { steep, drop, wet, n, step: pr.step };
  });
  check(relief.step > .2 && relief.drop > .25, '台阶：上面那格比下面那格高（最少高 ' + relief.drop.toFixed(2) + '）');
  check(relief.steep < .32, '能走的格子之间没有陡坡（最陡 ' + relief.steep.toFixed(2) + ' / 格，' + relief.n + ' 格）');
  check(relief.wet === 0, '水底都比旁边能走的地低');
  // 往下跳台阶：落点比起点低，跳的过程里人一直在地面上方
  await t.tp(8, 12, 'down'); await t.frames(2);
  const y0 = (await t.probe()).player[1];
  await t.p.keyboard.down('ArrowDown'); await t.W(60); await t.p.keyboard.up('ArrowDown');
  let lowest = 9;
  for (const end = Date.now() + 20000; Date.now() < end;) { const q = await t.E(() => { const d = EchoWorld._debug(), pr = d.R.probe(); return { y: d.PL.y, moving: d.PL.moving, gap: pr.player[1] + pr.hop - pr.at(pr.player[0], pr.player[2]) }; }); lowest = Math.min(lowest, q.gap); if (!q.moving && q.y === 14) break; await t.W(60); }
  await t.frames(2);
  const land = await t.E(() => ({ y: EchoWorld._debug().PL.y, py: EchoWorld._debug().R.probe().player[1] }));
  check(land.y === 14 && land.py < y0 - .25 && lowest > -.03, '跳下台阶：落在下面那一层（' + y0.toFixed(2) + ' → ' + land.py.toFixed(2) + '），中途没有钻进地里');
  // 走几步：主角、怪兽还贴着地面
  await t.tp(12, 30, 'up');
  await t.p.keyboard.down('ArrowUp'); await t.till(() => EchoWorld._debug().PL.y <= 26); await t.p.keyboard.up('ArrowUp'); await t.rest();
  const walked = await t.E(() => { const d = EchoWorld._debug(), pr = d.R.probe(); return { y: d.PL.y, gp: Math.abs(pr.player[1] - pr.at(pr.player[0], pr.player[2])), gf: pr.follower ? Math.abs(pr.follower[1] - pr.at(pr.follower[0], pr.follower[2])) : 0 }; });
  check(walked.y < 30 && walked.gp < .02 && walked.gf < .02, '走了 ' + (30 - walked.y) + ' 步，主角和怪兽都贴着地面');

  // ---------- 4. 来回切地图：显存不涨；进屋换成室内的渲染器 ----------
  const a0 = await memOf('t0'), a1 = await memOf('r0');
  for (let k = 0; k < 2; k++) { await memOf('t0'); await memOf('r0'); }
  const b0 = await memOf('t0'), b1 = await memOf('r0');
  check(b0.mem <= a0.mem + 2 && b1.mem <= a1.mem + 2 && b1.prog <= a1.prog + 1, '小镇 ⇄ 1 号路来回 3 趟，显存里的东西没有变多 ' + JSON.stringify([a0, a1, b0, b1].map(q => q.mem + '/' + q.prog)));
  // 来回切了这么多趟：活着的 3D 小人还是只有这张地图上画着的这些，共用的网格没有越攒越多
  { const q = await t.E(() => ({ p3: EchoWorld._debug().R.probe().p3, st: EchoPeople3D.stats() })); check(q.p3.live === q.p3.people + 1 && q.p3.paper === 0 && q.st.geos <= 48, '来回切地图：小人没有越攒越多 ' + JSON.stringify({ live: q.p3.live, people: q.p3.people, geos: q.st.geos, faces: q.st.faces })); }
  await t.go('t0', 'from:r0');
  const m0 = (await t.st()).mem;
  await t.go('i0C', 'mat'); st = await t.st();
  check(st.using === 'in' && st.calls > 3, '进休息站：换成新画风的室内（' + st.using + '）');
  check(await t.E(() => { const cs = [...document.querySelectorAll('#w-view canvas.w-canvas')]; return cs.length === 2 && cs.filter(c => c.style.display !== 'none').length === 1; }), '两张画布只显示一张');
  await t.p.screenshot({ path: out + '/look-i0C.png' });
  await t.go('c0', 'mat'); check((await t.st()).using === 'in', '洞穴也是新画风');
  await t.go('t0', 'door:C'); st = await t.st();
  check(st.using === 'open' && st.mem <= m0 + 2, '出来换回新渲染器，显存没变多（' + m0 + ' → ' + st.mem + '）');
  for (let k = 0; k < 2; k++) { await t.go('i0C', 'mat'); await t.go('t0', 'door:C'); }
  check((await t.st()).mem <= m0 + 2, '进出房子 3 趟，新渲染器这边显存没变多');
  check(await t.E(() => document.querySelectorAll('#w-view canvas').length === 2), '画布还是两张（没有越建越多）');

  // ---------- 5. 画面丢了：重建以后还是新渲染器 ----------
  await t.E(() => { window.__R0 = EchoWorld._debug().R; const c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(c => c.style.display !== 'none'); c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
  await t.p.waitForFunction(() => EchoWorld._debug().R !== window.__R0, null, { timeout: 15000 }).catch(() => {});
  await t.frames(2);
  st = await t.st();
  check(await t.E(() => EchoWorld._debug().R !== window.__R0) && st.using === 'open' && st.calls > 8 && await t.E(() => EchoWorld._debug().R.glState() === 'ok'), '画面丢了以后重建，还是新渲染器，画得出来');
  check(!t.errs.length, '带开关走这一圈没有报错' + (t.errs.length ? '：' + t.errs.slice(0, 2).join(' | ') : ''));
  await t.ctx.close();

  // ---------- 6. 三档画质；用 localStorage 打开；横屏 ----------
  const tierTris = {};
  for (const gfx of ['high', 'low']) {
    t = await open(gfx === 'low' ? '' : '?look=new', gfx, { ls: gfx === 'low' ? 'new' : '', vp: gfx === 'low' ? { width: 844, height: 390 } : null });
    await t.frames(2); st = await t.st();
    tierTris[gfx] = st.tris;
    check(st.using === 'open' && st.calls > 5 && st.tris > 10000, (gfx === 'high' ? '精美档' : '省电档（localStorage 打开、横屏）') + '画得出来 ' + JSON.stringify({ calls: st.calls, tris: st.tris }));
    { const q = (await t.probe()).p3; check(q.player && q.people >= 6 && q.paper === 0 && st.calls < 140, (gfx === 'high' ? '精美档' : '省电档') + '：人物也是 3D 小人（' + q.people + ' 个），draw call ' + st.calls + ' 次'); }
    if (gfx === 'low') { pr = await t.probe(); check(pr.fov < 50 && pr.cam[2] > pr.player[2] + 4, '横屏：视角窄一些（' + Math.round(pr.fov) + '°），镜头还在身后'); }
    await t.p.screenshot({ path: out + '/look-t0-' + gfx + '.png' });
    check(!t.errs.length, (gfx === 'high' ? '精美档' : '省电档') + '没有报错');
    await t.ctx.close();
  }
  // 三档要差得开（自动降档才有用）：精美档的三角形是省电档的好几倍，省电档不能太重
  check(tierTris.high > tierTris.low * 3 && tierTris.low < 200000 && tierTris.high < 1300000, '精美档比省电档细得多（' + tierTris.high + ' / ' + tierTris.low + ' 个三角形）');

  // ---------- 6½. 3D 小人用不了的时候还是纸片：文件没装进来 / 这个造型它说不行 ----------
  t = await open('?look=new', 'mid', { block: '**/people3d.js' });
  await t.tp(14, 14, 'up'); await t.frames(3); pr = await t.probe();
  check(pr.p3.on === false && pr.p3.player === false && pr.p3.people === 0 && pr.p3.paper >= 6 && (await t.st()).marks >= 1, 'people3d.js 没装进来：主角和 ' + pr.p3.paper + ' 个人都是纸片，「?」还在');
  check(pr.heads.filter(h => h.quest != null).every(h => h.top === 1.2 && h.quest > 1.45), '纸片人头上的牌子还在老地方');
  // 纸片人一直正对镜头：镜头转到东边（90°），主角和每个人的纸片都跟着转过去；转回来又朝南
  check(pr.facing.player === 0 && pr.facing.people.length >= 6 && pr.facing.people.every(r => r === 0), '镜头不转：纸片都朝南立着');
  await t.E(() => EchoWorld._debug().R.orbit('set', Math.PI / 2)); await t.frames(3); pr = await t.probe();
  check(near(pr.facing.player, Math.PI / 2, .001) && pr.facing.people.every(r => near(r, Math.PI / 2, .001)) && pr.facing.marks.length >= 1 && pr.facing.marks.every(r => near(r, Math.PI / 2, .001)), '镜头转到东边：主角、' + pr.facing.people.length + ' 个纸片人和头上的牌子都转过去正对镜头');
  await t.E(() => EchoWorld._debug().R.orbit('set', 0)); await t.frames(2);
  check(!t.errs.length, '没有 3D 小人：没有报错');
  await t.ctx.close();
  t = await open('?look=new', 'mid', { init: () => { let v; Object.defineProperty(window, 'EchoPeople3D', { configurable: true, get: () => v, set: x => { v = x; if (x) x.has = () => false; } }); } });
  await t.tp(14, 14, 'up'); await t.frames(3); pr = await t.probe();
  check(pr.p3.on === true && pr.p3.player === false && pr.p3.people === 0 && pr.p3.paper >= 6 && pr.p3.live === 0, '3D 小人说这个造型不行（has() 是 false）：还是纸片，一个小人也没建');
  check(!t.errs.length, 'has() 是 false：没有报错');
  await t.ctx.close();

  // ---------- 7. 退路：怪兽模型读不到 → 纸片图标；没有 WebGL2 → 2D ----------
  t = await open('?look=new', 'mid', { block: '**/assets/mon3d/**' });
  await t.tp(14, 14, 'up'); await t.till(() => { const q = EchoWorld._debug().R.probe(); return q.icon; }); await t.ran(1500);
  pr = await t.probe();
  check(pr.model === false && pr.icon === true && !!pr.follower && near(pr.follower[1], await t.E(() => { const q = EchoWorld._debug().R.probe(); return q.at(q.follower[0], q.follower[2]); })), '模型读不到：跟着走的怪兽用纸片图标，也贴着地面');
  check(!t.errs.length, '模型读不到：没有报错');
  // 室内的渲染器建不出来：用老渲染器；老的万一也建不出来：进屋也不能黑屏、不能报错（户外那个硬着头皮画）
  await t.E(() => { EchoWorldIn.create = () => null; EchoWorld3D.create = () => null; });
  await t.go('i0C', 'mat'); st = await t.st();
  check(st.using === 'open' && st.calls > 3 && !t.errs.length, '室内的和老的渲染器都建不出来时进屋：户外那个接着画，没有报错');
  await t.ctx.close();
  t = await open('?look=new', 'mid', { init: () => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k) { return /webgl/i.test(k) ? null : g.apply(this, arguments); }; } });
  st = await t.st();
  check(st.kind === '2d' && st.canv === 1, '没有 WebGL：退回 2D 流畅模式，没有留下多余的画布（' + st.kind + '）');
  await t.p.keyboard.press('q'); await t.ran(200);
  check(await t.E(() => { const d = EchoWorld._debug(), c = document.getElementById('w-compass'); return !d.R.orbit && !document.getElementById('world').classList.contains('cam-on') && c.hidden; }), '2D 模式不能转镜头，没有指北针');
  await t.go('r0', 'from:t0');
  check((await t.st()).kind === '2d' && !t.errs.length, '2D 模式照样能切地图，没有报错');
  await t.ctx.close();

  // ---------- 8. 整个世界：每张户外地图都用新画风画得出来、在预算里、没有报错；每座岛像它自己 ----------
  // 用省电档（软件渲染快一些）把所有小镇、道路、海路过一遍；存档里各岛的主线都做完了（进地图不演剧情、不开打）
  {
    const LOW = { tris: 170000, calls: 120 };   // 省电档：画面里约十二万个三角形，留一点余量
    t = await open('?look=new', 'low', { save: { flags: ALLDONE } });
    const ids = await t.E(() => EchoMaps.all().filter(id => { const m = EchoMaps.get(id); return m && (m.kind === 'town' || m.kind === 'route'); }));
    const looks = {}, bad = [], over = [];
    for (const id of ids) {
      const e0 = t.errs.length;
      await t.E(id => EchoWorld._debug().goMap(id, 'start'), id);
      await t.p.waitForFunction(id => EchoWorld._debug().M.id === id, id).catch(() => {});
      await U.landed(t.p); await t.closeDlg(); await t.frames(2);
      const q = await t.st(), pr = await t.probe();
      looks[id] = pr && pr.look;
      if (q.using !== 'open' || q.calls < 3 || q.tris < 3000 || t.errs.length > e0) bad.push(id + ' ' + JSON.stringify({ using: q.using, calls: q.calls, tris: q.tris, errs: t.errs.length - e0 }));
      if (q.tris > LOW.tris || q.calls > LOW.calls) over.push(id + ' ' + q.tris + '/' + q.calls);
    }
    check(ids.length >= 30 && !bad.length, '全部 ' + ids.length + ' 张户外地图都用新画风画出来了，没有报错' + (bad.length ? '：' + bad.join(' | ') : ''));
    check(!over.length, '省电档：每张图站在起点时画面里的三角形和 draw call 都在预算里' + (over.length ? '：' + over.join(' | ') : ''));
    // 最重的几张图：镜头转到四面（朝北 / 朝西 / 朝南 / 朝东看）也都在预算里；地图外面四面都有东西（南边外面也种了树，另外三面的海上有岛）
    {
      const overY = [], worst = { tris: 0, calls: 0 }, ring = [], south = [];
      for (const id of ['j8', 't4', 't10', 't12', 'r2', 'r11']) {
        await t.go(id, 'start');
        for (const a of [0, 90, 180, 270]) {
          await t.E(a => EchoWorld._debug().R.orbit('set', a * Math.PI / 180), a); await t.still();
          const q = await t.st();
          if (q.tris > worst.tris) { worst.tris = q.tris; worst.at = id + '@' + a + '°'; } worst.calls = Math.max(worst.calls, q.calls);
          if (q.tris > LOW.tris || q.calls > LOW.calls || q.tris < 3000) overY.push(id + '@' + a + '° ' + q.tris + '/' + q.calls);
        }
        // 南边外面是陆地（不是海、不是出口外面的山谷）的地方应该种了树（名字带 _ 的那几种）
        const lk = (await t.probe()).look, land = await t.E(() => { const d = EchoWorld._debug(), pr = d.R.probe(); let n = 0; for (let u = .1; u < 1; u += .1) { const o = pr.outer(d.M.W * u, d.M.H + 16); if (o.land > .9 && o.val < .3 && o.h > pr.sea + .5) n++; } return n; });
        if (!(lk.far.ring >= 6) || (land >= 4 && !Object.keys(lk.trees).some(k => k[0] === '_'))) ring.push(id + ' ' + JSON.stringify({ ring: lk.far.ring, land, trees: Object.keys(lk.trees) }));
        south.push(id + ':' + land + (Object.keys(lk.trees).some(k => k[0] === '_') ? '树' : '—'));
        await t.E(() => EchoWorld._debug().R.orbit('set', 0));
      }
      check(!overY.length, '省电档：最重的 6 张图镜头转到四面都在预算里（最多 ' + worst.tris + ' 个三角形 @ ' + worst.at + '、' + worst.calls + ' 次 draw call）' + (overY.length ? '：' + overY.join(' | ') : ''));
      check(!ring.length && south.filter(q => q.endsWith('树')).length >= 3, '地图外面四面都有东西：东、南、西三面的海上各有小岛，南边外面是陆地的种了树（' + south.join(' ') + '）' + (ring.length ? '：' + ring.join(' | ') : ''));
      check(!t.errs.length, '转着镜头逛最重的几张图没有报错');
    }
    check(looks.t9 && looks.t9.over, '规则城（地上画着斑马线）也是新画风画的');
    // 每座岛：树是这座岛的树、房子是这座岛的房子、天气和远景各不一样
    const TH = await t.E(() => { const out = {}; for (let z = 0; z < 13; z++) { const m = EchoMaps.get('t' + z); out[z] = { theme: m.theme, tree: EchoMaps.THEMES[m.theme].tree, house: EchoMaps.THEMES[m.theme].house }; } return out; });
    const wrong = [];
    for (let z = 0; z < 13; z++) {
      const lk = looks['t' + z] || {}, th = TH[z];
      if (lk.tree !== th.tree) wrong.push('t' + z + ' 树 ' + lk.tree + '≠' + th.tree);
      if (!(lk.houses || []).includes(th.house)) wrong.push('t' + z + ' 房子里没有 ' + th.house + '（' + (lk.houses || []).join(',') + '）');
      if (!lk.trees || !Object.keys(lk.trees).length) wrong.push('t' + z + ' 没有树');
    }
    check(!wrong.length, '13 座小镇：树和房子都是这座岛自己的样子' + (wrong.length ? '：' + wrong.join(' | ') : ''));
    const owns = new Set([...Array(13).keys()].map(z => (looks['t' + z] || {}).far && looks['t' + z].far.own)), norths = new Set([...Array(13).keys()].map(z => (looks['t' + z] || {}).far && looks['t' + z].far.north));
    check(owns.size >= 12 && norths.size >= 12, '13 座小镇望出去的远景各不一样（本岛的地标 ' + owns.size + ' 种、正北的邻居 ' + norths.size + ' 种）');
    const L = id => looks[id] || {};
    check(L('t11').life === 'snow' && L('t2').life === 'leaf' && L('t7').life === 'confetti' && L('t1').life === 'shaving' && L('t0').life === 'petal', '空气里飘的东西跟着岛：天气岛下雪、家庭岛落叶、派对岛彩纸屑、文具岛铅笔屑、你好岛花瓣');
    check(L('t9').path === 'asphalt' && L('t9').sand === 'paving' && L('t6').path === 'stone' && L('r5').sand === 'dune' && L('t11').path === 'snow', '路和沙地跟着地貌：规则城柏油路和人行道、作息岛石板路、沙丘道的沙丘、天气岛的雪路');
    check(L('t1').trees && Object.keys(L('t1').trees).some(k => k.startsWith('bush')) && L('j8').trees && Object.keys(L('j8').trees).some(k => k.startsWith('side')), '文具岛有蜡笔花丛、丛林里混着棕榈');
    check((L('r11').falls || []).some(d => d > 1) && (L('j8').falls || []).some(d => d > .5) && (L('s8').falls || []).some(d => d > .5), '瀑布是真的从高处冲下来（12 号路、丛林小径、9 号水路）：' + JSON.stringify([L('r11').falls, L('j8').falls, L('s8').falls]));
    check(L('t11').ice && L('r10').ice && !L('t0').ice, '冰面单独画（天气岛、雪原）');
    check(L('d6b').lava && !L('t6').lava, '钟山山顶的火山口画成岩浆');
    // 瀑布那几格：逆流往上爬的时候人站在一级一级的水面上（上面比下面高）
    await t.go('r11', 'start');
    const wf = await t.E(() => { const pr = EchoWorld._debug().R.probe(); return { top: pr.at(12.5, 22.5), mid: pr.at(12.5, 25.5), low: pr.at(12.5, 29.5) }; });
    check(wf.top > wf.mid + .4 && wf.mid > wf.low + .4, '瀑布从上往下一级比一级低 ' + JSON.stringify(wf, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
    check(!t.errs.length, '走遍整个世界没有报错' + (t.errs.length ? '：' + t.errs.slice(0, 2).join(' | ') : ''));
    await t.ctx.close();
  }

  }

  // ---------- 2½. 最坏的情况：镇上每个人都换成 Blender 新模型（带描边外壳，三角形翻倍）：标准档还在预算里 ----------
  // （现在只有 6 个人是新模型；这里把所有人都指到这 6 个上，看以后全换完会不会超；远处、屏幕上很小的人不画外壳）
  if (!ONLY) {
    const t = await open('?look=new', 'mid');   // 自己的一页（不动别的节在用的 t）
    // 进来以后把「这个造型用哪个模型」换掉，再重进一次地图（镇上的人重新建）
    await t.E(() => { const f = EchoPeople.modelOf, P = ['granny', 'gale', 'leader', 'prof']; EchoPeople.modelOf = l => { const id = f(l); if (id === 'boy' || id === 'girl') return id; let k = 0; for (const c of id) k = (k * 31 + c.charCodeAt(0)) >>> 0; return P[k % P.length]; }; });
    await t.go('t0', 'from:r0');
    const tal = async (map, x, y) => { await t.tp(x, y, 'up'); await t.still(); await t.calm(); const L = []; for (let i = 0; i < 5; i++) { await t.frames(3); L.push(await t.st()); } L.sort((a, b) => a.tris - b.tris); const q = L[2];   // 五帧取中间那个（上面说过：影子重画的那一帧不算平常）
      const n = await t.E(() => { const pr = EchoWorld._debug().R.probe(); return { people: pr.people.length, p3: pr.p3 }; }); return Object.assign({ map, at: [x, y], calls: q.calls, tris: q.tris }, n); };
    const r2 = [await tal('t0', 12, 19)];
    await t.go('t2'); const P2 = await t.E(() => { const d = EchoWorld._debug(); return [Math.round(d.PL.x), Math.round(d.PL.y)]; });
    r2.push(await tal('t2', P2[0], P2[1]), await tal('t2', P2[0], P2[1] + 4));
    console.log('  全换成新模型：' + JSON.stringify(r2));
    check(r2.every(q => q.calls < 120 && q.tris < 360000), '标准档、镇上的人全换成新模型（带外壳）：t0 整个镇子、t2 都还在预算里（< 120 次、< 36 万个三角形）' + JSON.stringify(r2.map(q => [q.map, q.calls, q.tris])));
    check(!t.errs.length, '全换成新模型：没有报错');
    await t.ctx.close();
  }

  // ---------- 9. 转镜头（新画风的户外地图才有）----------
  if (!ONLY || ONLY === 'orbit') {
    t = await open('?look=new', 'mid', { touch: true });
    const cdp = await t.ctx.newCDPSession(t.p);
    // 真的触摸事件（CDP 发的）。事件自己带着时间（tc，秒）：软件渲染慢，两次调用之间真的隔了多久说不准，「点了多久」「两下隔了多久」world.js 是按事件的时间算的；gap = 离上一个事件多少毫秒
    let tc = Date.now() / 1000;
    const touch = (type, pts, gap) => { tc += (gap == null ? 16 : gap) / 1000; return cdp.send('Input.dispatchTouchEvent', { type, timestamp: tc, touchPoints: pts.map(([x, y, id]) => ({ x, y, id: id || 1 })) }); };
    // 一根手指从 (x, y) 拖 (dx, dy)：分 n 步，到了以后停 0.3 秒再抬手（不然浏览器当成「甩」了一下，紧接着的轻点会被它吃掉）
    const drag = async (x, y, dx, dy, n) => { await touch('touchStart', [[x, y]], 400); for (let k = 1; k <= n; k++) await touch('touchMove', [[x + dx * k / n, y + dy * k / n]], 40); await touch('touchMove', [[x + dx, y + dy]], 300); await touch('touchEnd', [], 40); };
    const cam = () => t.E(() => { const R = EchoWorld._debug().R, o = R.orbit && R.orbit(), c = document.getElementById('w-compass'), z = document.getElementById('w-orb'); return { on: !!o, yaw: o ? o.yaw : 0, to: o ? o.to : 0, tilt: o ? o.tilt : 0, q: R.quarter ? R.quarter() : 0, cls: document.getElementById('world').classList.contains('cam-on'), zone: getComputedStyle(z).display !== 'none' && z.offsetParent !== null, compass: !c.hidden && c.offsetParent !== null, needle: c.firstChild.style.transform }; });
    const D = r => Math.round(r * 180 / Math.PI), set = (deg, tilt) => t.E(([a, b]) => { EchoWorld._debug().R.orbit('set', a * Math.PI / 180, b); }, [deg, tilt || 0]);
    // 等镜头转到位（按键 / 回正是慢慢转过去的），再等它停稳：俯角、远近、房子的淡出也都跟上了
    const settle = async () => { await t.p.waitForFunction(() => { const o = EchoWorld._debug().R.orbit(); return !o || o.yaw === o.to; }, null, { timeout: 30000 }).catch(() => {}); await t.still(); };
    const K = 5.2 / 390;   // 竖屏 390 宽：拖一个像素转多少弧度（world3d-open.js 的 orbit）
    // 9.1 不转的时候和原来一样
    await t.tp(14, 14, 'up'); await t.still();
    let c = await cam(); pr = await t.probe();
    check(c.on && c.cls && c.zone && c.yaw === 0 && c.q === 0 && !c.compass && pr.orb === 0 && pr.tilt === 0 && Math.abs(pr.yaw) < .01 && pr.cam[2] > pr.player[2] + 5 && Math.abs(pr.cam[0] - pr.player[0]) < .5, '不转的时候：镜头还在主角南边朝北看，没有指北针；右半边屏幕等着手指');
    check(pr.glow && near(pr.glow[0], .08, 1e-6) && near(pr.glow[1], 1.06, 1e-6) && pr.glow[2] === 1, '朝北看：太阳那片暖光还在左上角（' + JSON.stringify(pr.glow) + '）');
    const hole0 = pr.hole, pitch0 = pr.pitch;
    // 9.2 Q / E 键一次转 45°；摇杆的「上」过了半才换边，转回来也不马上换回去
    await t.p.keyboard.press('q'); c = await cam();
    check(D(c.to) === 45 && c.q === 0, '按 Q：镜头往左转到 45°，「上」还是北');
    await settle(); c = await cam(); pr = await t.probe();
    check(near(c.yaw, Math.PI / 4, .005) && near(pr.yaw, Math.PI / 4, .02) && pr.cam[0] > pr.player[0] + 3 && pr.cam[2] > pr.player[2] + 3 && c.compass && /rotate\(45/.test(c.needle), '转过去了：镜头在主角东南，指北针亮出来、红尖转了 45°（' + c.needle + '）');
    const stepOnce = async act => {
      await t.tp(14, 14, 'down'); await t.frames(1); await act(); await t.rest();
      return t.E(() => { const d = EchoWorld._debug(); return d.PL.dir + ' ' + Math.sign(d.PL.x - 14) + ',' + Math.sign(d.PL.y - 14); });   // 朝哪边、往哪边走了（软件渲染慢，按一下可能走出两三格，只看方向）
    };
    const key = k => async () => { await t.p.keyboard.down(k); await t.W(60); await t.p.keyboard.up(k); };
    const m45a = await stepOnce(key('ArrowUp'));
    await t.p.keyboard.press('q'); c = await cam();
    check(D(c.to) === 90 && c.q === 1, '再按 Q：转到 90°（镜头在东边朝西看），「上」换成西');
    await t.p.keyboard.press('e'); c = await cam();
    const m45b = await stepOnce(key('ArrowUp'));
    check(D(c.to) === 45 && c.q === 1 && m45a === 'up 0,-1' && m45b === 'left -1,0', '停在 45°：从北边转过来的时候按「上」往北走（' + m45a + '），从西边转回来的时候往西走（' + m45b + '）——不来回跳');
    await t.p.keyboard.press('e'); await settle(); c = await cam();
    check(c.yaw === 0 && c.q === 0 && !c.compass, '再按 E 回到正北：指北针收起来');
    // 9.3 「上」朝镜头看过去的方向走：键盘、摇杆、方向键都一样
    const mv = {};
    for (const a of [0, 90, 180, 270]) { await set(a); mv[a] = await stepOnce(key('ArrowUp')); }
    check(mv[0] === 'up 0,-1' && mv[90] === 'left -1,0' && mv[180] === 'down 0,1' && mv[270] === 'right 1,0', '键盘「上」：朝北看往北、朝西看往西、朝南看往南、朝东看往东 ' + JSON.stringify(mv));
    await set(90);
    const kR = await stepOnce(key('ArrowRight')), kD = await stepOnce(key('s'));
    const joy = (dx, dy) => async () => { await t.p.mouse.move(80, 650); await t.p.mouse.down(); await t.p.mouse.move(80 + dx, 650 + dy, { steps: 3 }); await t.W(90); await t.p.mouse.up(); };
    const jU = await stepOnce(joy(0, -50)), jL = await stepOnce(joy(-50, 0));
    const pad = dir => async () => { await t.E(dir => document.querySelector('#w-dpad [data-dir=' + dir + ']').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), dir); await t.W(60); await t.E(() => document.getElementById('w-dpad').dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))); };
    const pU = await stepOnce(pad('up')), pR = await stepOnce(pad('right'));
    check(kR === 'up 0,-1' && kD === 'right 1,0' && jU === 'left -1,0' && jL === 'down 0,1' && pU === 'left -1,0' && pR === 'up 0,-1', '镜头在东边（90°）：键盘右 = 北、S = 东；摇杆上 = 西、左 = 南；方向键上 = 西、右 = 北 ' + JSON.stringify({ kR, kD, jU, jL, pU, pR }));
    await set(0);
    check(await stepOnce(joy(0, -50)) === 'up 0,-1' && await stepOnce(pad('left')) === 'left -1,0', '转回正北：摇杆和方向键和原来一样');
    // 9.4 右半边屏幕拖（真的触摸）：拖多少转多少，松手就停；上下拖调俯角，主角在画面上的位置不变
    await t.tp(14, 14, 'up'); await t.frames(2);
    await drag(300, 420, -100, 0, 5);
    c = await cam();
    check(near(c.yaw, 100 * K, .01) && c.to === c.yaw, '右半边屏幕往左拖 100 像素：镜头当场往左转了 ' + D(c.yaw) + '°（应该是 ' + D(100 * K) + '°）');
    await t.frames(4); { const c2 = await cam(); check(c2.yaw === c.yaw && c2.compass, '松手就停（没有惯性），指北针亮着'); }
    await drag(300, 420, 100, 0, 5);
    c = await cam();
    check(Math.abs(c.yaw) < .001, '往右拖回 100 像素：回到原来的方向');
    // 电脑上：按住右键在画面上哪里拖都行（在左半边拖，摇杆也不动）
    await t.tp(14, 14, 'down'); await t.frames(1);
    await t.p.mouse.move(100, 400); await t.p.mouse.down({ button: 'right' }); await t.p.mouse.move(40, 400, { steps: 4 }); await t.p.mouse.up({ button: 'right' });
    c = await cam();
    check(near(c.yaw, 60 * K, .02) && await t.E(() => { const d = EchoWorld._debug(); return d.PL.x === 14 && d.PL.y === 14 && !d.PL.moving; }), '按住鼠标右键拖 60 像素（在左半边也行）：镜头转了 ' + D(c.yaw) + '°，摇杆没动');
    await set(0); await t.tp(14, 14, 'up'); await t.frames(2);
    await drag(300, 300, 0, 120, 6);
    await settle(); pr = await t.probe();
    const pHi = pr.pitch, holeHi = pr.hole;
    await drag(300, 600, 0, -240, 12);
    await settle(); pr = await t.probe();
    check(pHi > .74 && pHi < .82 && pr.pitch > .19 && pr.pitch < .25 && pitch0 > .2 && pitch0 < .32, '上下拖：俯角最高约 45°（' + D(pHi) + '°）、最低约 12°（' + D(pr.pitch) + '°），平常 ' + D(pitch0) + '°');
    // 镜头对准的是主角前面一点的地方，所以俯角一变主角在画面上会挪一点点，但不到半个身子
    check(Math.abs(holeHi[1] - hole0[1]) < hole0[2] * .5 && Math.abs(pr.hole[1] - hole0[1]) < hole0[2] * .5 && Math.abs(pr.hole[0] - hole0[0]) < hole0[2] * .25 && Math.abs(holeHi[0] - hole0[0]) < hole0[2] * .25, '俯角变了，主角还在画面上原来的地方（上下挪了 ' + Math.round(holeHi[1] - hole0[1]) + ' / ' + Math.round(pr.hole[1] - hole0[1]) + ' 个像素，主角约 ' + Math.round(hole0[2] / .86) + ' 个像素高）');
    // 9.5 双击回到主角身后；点指北针回正北
    await set(0); await t.tp(14, 14, 'left'); await t.frames(2);
    await touch('touchStart', [[300, 400]], 1000); await touch('touchEnd', [], 60); await t.ran(250);
    c = await cam();
    check(c.yaw === 0 && c.to === 0, '点一下：什么也不变');
    await touch('touchStart', [[300, 400]], 900); await touch('touchEnd', [], 60);
    c = await cam();
    check(c.yaw === 0 && c.to === 0, '隔了快一秒再点一下：不算双击');
    await touch('touchStart', [[300, 400]], 900); await touch('touchEnd', [], 60); await touch('touchStart', [[304, 402]], 110); await touch('touchEnd', [], 60);
    c = await cam();
    check(D(c.to) === 90, '主角面朝西，双击（两下隔 0.17 秒）：镜头转到主角身后（在东边朝西看，' + D(c.to) + '°）');
    await settle(); pr = await t.probe(); c = await cam();
    check(pr.cam[0] > pr.player[0] + 5 && Math.abs(pr.cam[2] - pr.player[2]) < 1.2 && c.compass && pr.tilt === 0, '转过去了，俯角回到平常');
    { const bb = await t.p.locator('#w-compass').boundingBox().catch(() => null); check(bb && bb.x + bb.width <= 390 && bb.y > 60 && bb.width >= 40, '指北针在右上角、够手指点 ' + JSON.stringify(bb)); if (bb) await t.p.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2); }
    c = await cam();
    check(c.to === 0, '点指北针：镜头转回正北');
    await settle(); c = await cam();
    check(c.yaw === 0 && !c.compass && c.q === 0, '转回来了，指北针收起来');
    // 头上的牌子、按 A 的提示都朝着镜头
    await set(90); await t.tp(10, 17, 'up'); await t.frames(4); pr = await t.probe();
    check(pr.facing.marks.length >= 1 && pr.facing.marks.every(r => near(r, Math.PI / 2, .001)) && pr.hint && near(pr.facing.hint, Math.PI / 2, .001) && pr.facing.picks.every(r => near(r, Math.PI / 2, .001)), '镜头在东边：「?」、按 A 的提示、地上的道具都转过去朝着镜头');
    // 9.6 不和 A 键抢手指；对话框开着不能转
    await set(0); await t.frames(2);
    { const bb = await t.p.locator('#world .ab .ba').boundingBox(), ax = bb.x + bb.width / 2, ay = bb.y + bb.height / 2;
      await drag(ax, ay, -80, 0, 4);
      c = await cam();
      check(c.yaw === 0 && !(await t.E(() => !!EchoWorld._debug().dlg)), '从 A 键上开始拖：不转镜头');
      await t.W(400); await t.p.touchscreen.tap(ax, ay); }
    await t.till(() => !!EchoWorld._debug().dlg);
    check(await t.E(() => !!EchoWorld._debug().dlg), '点 A 键（在右半边屏幕里）：照样和面前的人说话');
    await t.p.keyboard.press('q');
    await drag(300, 300, -80, 0, 4);
    c = await cam();
    check(c.to === 0 && !c.zone, '对话框开着：按 Q、拖右半边屏幕都不转（接手指的那一层收起来了）');
    await t.closeDlg(); await t.still();   // 电脑忙的时候一秒只有几帧，镜头转回来要的时间不一定
    c = await cam();
    { const y = (await t.probe()).yaw; check(c.zone && Math.abs(y) < .05, '说完话：又能转了，镜头还朝北 ' + JSON.stringify({ zone: c.zone, yaw: +y.toFixed(3) })); }
    // 左手推着摇杆走，右手同时转镜头
    await t.tp(14, 14, 'down'); await t.frames(1);
    await touch('touchStart', [[80, 650, 1]], 400); await touch('touchMove', [[80, 625, 1]], 40); await touch('touchMove', [[80, 600, 1]], 40);
    await touch('touchStart', [[80, 600, 1], [300, 400, 2]], 200); for (let k = 1; k <= 3; k++) await touch('touchMove', [[80, 600, 1], [300 - k * 20, 400, 2]], 40);
    // 软件渲染慢的时候，手指挪的这几下要等下一帧才交给页面：等镜头真的转到了再看
    await t.p.waitForFunction(k => Math.abs(EchoWorld._debug().R.orbit().yaw - k) < .02, 60 * K, { timeout: 30000 }).catch(() => {});
    await t.till(() => EchoWorld._debug().PL.y < 14); await t.ran(300);
    c = await cam();
    const walk2 = await t.E(() => { const d = EchoWorld._debug(); return { y: d.PL.y, dir: d.PL.dir }; });
    await touch('touchMove', [[80, 600, 1], [240, 400, 2]], 300); await touch('touchEnd', [], 40);
    check(near(c.yaw, 60 * K, .01) && walk2.dir === 'up' && walk2.y < 14, '左手推着摇杆往前走，右手同时转镜头：镜头转了 ' + D(c.yaw) + '°，人还在走 ' + JSON.stringify(walk2));
    await t.rest();
    // 9.7 四面转过去主角都不被挡住：房子淡出去、树上开圆窗（seen：主角的头和胸口露在外面的比例；深度图读不了时是 null，只看房子淡没淡）
    const occ = async (x, y, deg) => {
      await set(deg); await t.tp(x, y, 'up'); await t.E(() => { const d = EchoWorld._debug(); d.FL.x = d.FL.fx = d.PL.x; d.FL.y = d.FL.fy = d.PL.y; });
      await t.still();
      return t.E(() => { const p = EchoWorld._debug().R.probe(); return { seen: p.seen(), faded: p.faded }; });
    };
    const hs = [], ts = [];
    for (const [x, y, a] of [[14, 3, 0], [11, 5, 90], [14, 8, 180], [19, 5, 270]]) hs.push(Object.assign({ a }, await occ(x, y, a)));
    check(hs.every(q => q.faded >= 1 && (q.seen == null || q.seen > .9)), '大房子挡在镜头和主角中间（镜头在南 / 东 / 北 / 西）：四面都淡出去了，主角露在外面 ' + JSON.stringify(hs));
    for (const [x, y, a] of [[13, 10, 0], [12, 2, 90], [11, 2, 180], [11, 2, 270]]) ts.push(Object.assign({ a }, await occ(x, y, a)));
    check(ts.every(q => q.seen == null || q.seen > .85), '树挡在镜头和主角中间：四面都开了圆窗，主角露在外面 ' + JSON.stringify(ts));
    // 新人物（Blender 做的，带描边外壳）站在镜头和主角中间：身子和外壳用同一套网点一起淡掉，主角露在外面（2026-12-19：外壳没跟着淡，剩一个黑影挡着主角）
    { const g = await t.E(() => { const n = EchoWorld._debug().M.npcs.find(q => (q.look && q.look.id || q.look) === 'granny'); return n ? [n.x, n.y] : null; });
      const q = g ? Object.assign({ at: g }, await occ(g[0], g[1] - 2, 0)) : null;
      check(!!q && (q.seen == null || q.seen > .85), '新人物（奶奶，带描边）站在镜头和主角中间：连描边一起淡掉，主角露在外面 ' + JSON.stringify(q)); }
    { const q = await occ(14, 14, 0); check(q.faded === 0, '走开以后房子都恢复了'); }
    // 太阳转到镜头背后：那片暖光没有了
    await set(180); await t.frames(3); pr = await t.probe();
    check(pr.glow && pr.glow[2] === 0, '朝南看（太阳在背后）：没有那片暖光');
    // 9.8 预算：镇子南头、北头，镜头转到四面
    { const over = []; let peak = 0, usual = 0;
      for (const [x, y] of [[12, 19], [14, 3]]) for (const a of [0, 90, 180, 270]) {
        await set(a); await t.tp(x, y, 'up'); await t.still();
        // 五帧取中间那个是平常的样子；最重的那一帧（正好在重画影子）另外管：不能超过 42 万
        const L = []; for (let i = 0; i < 5; i++) { await t.frames(i ? 3 : 4); L.push(await t.st()); } L.sort((m, n) => m.tris - n.tris);
        const q = L[2], top = L[4]; peak = Math.max(peak, top.tris); usual = Math.max(usual, q.tris);
        if (!(q.calls < 120 && q.tris < 360000 && q.tris > 20000 && top.tris < 420000)) over.push(x + ',' + y + '@' + a + '° ' + q.tris + '/' + q.calls + '（最重一帧 ' + top.tris + '/' + top.calls + '）');
      }
      check(!over.length, '标准档：镜头转到四面，draw call 和三角形都在预算里（平常最多 ' + usual + '，重画影子那一帧最多 ' + peak + '）' + (over.length ? '：' + over.join(' | ') : '')); }
    // 9.9 转着镜头换地图：角度留着、显存不涨；进屋（新画风的室内）角度带进去、照样能转，摇杆的「上」跟着镜头；出来接着是屋里最后的角度
    await set(135); await t.tp(14, 14, 'up');
    const r0m = await memOf('t0'), r1m = await memOf('r0');
    for (let k = 0; k < 2; k++) { await memOf('t0'); await memOf('r0'); }
    const r2m = await memOf('t0'), r3m = await memOf('r0');
    c = await cam();
    check(r2m.mem <= r0m.mem + 2 && r3m.mem <= r1m.mem + 2 && r3m.prog <= r1m.prog + 1 && D(c.to) === 135 && c.q === 2, '转到 135° 再来回切 3 趟地图：角度留着，显存里的东西没有变多 ' + JSON.stringify([r0m, r1m, r2m, r3m].map(q => q.mem + '/' + q.prog)));
    await t.go('t0', 'from:r0'); await t.go('i0C', 'mat');
    c = await cam();
    check(c.on && D(c.to) === 135 && c.q === 2 && c.compass, '进屋（新画风的室内）：镜头角度带进来，指北针亮着 ' + JSON.stringify({ to: D(c.to), q: c.q }));
    await t.p.keyboard.press('q'); await settle(); const cq = D((await cam()).to);
    await t.p.keyboard.press('e'); await settle(); c = await cam();
    check(cq !== 135 && D(c.to) === 135, '屋里 Q / E 照样转镜头（135° → ' + cq + '° → ' + D(c.to) + '°）');
    await t.tp(5, 5, 'up'); await t.frames(2);
    const inUp = await t.E(() => { const d = EchoWorld._debug(); return { x: d.PL.x, y: d.PL.y }; });
    await t.p.keyboard.down('ArrowUp'); await t.W(60); await t.p.keyboard.up('ArrowUp'); await t.rest();
    const inUp2 = await t.E(() => { const d = EchoWorld._debug(); return { x: d.PL.x, y: d.PL.y, dir: d.PL.dir }; });
    check(inUp2.dir === 'down' && inUp2.x === inUp.x && inUp2.y >= inUp.y, '屋里镜头朝南时按「上」往南走 ' + JSON.stringify(inUp2));
    await t.go('t0', 'door:C'); await t.frames(3);
    c = await cam();
    check(c.on && D(c.to) === 135 && c.compass, '出来：还是进屋之前的角度（' + D(c.to) + '°），指北针亮着');
    // 9.10 夹在两排岩壁中间、横屏：镜头抬高以后离主角不到 2 格（平着量）。「贴着镜头的人淡掉」那条规矩不管主角自己——管了的话主角只剩一个影子
    await t.p.setViewportSize({ width: 852, height: 393 }); await t.go('r3m', 'start'); await set(0); await t.tp(16, 12, 'up');
    await t.p.waitForFunction(() => { const p = EchoWorld._debug().R.probe(); return Math.hypot(p.cam[0] - p.player[0], p.cam[2] - p.player[2]) < 1.85; }, null, { timeout: 60000 }).catch(() => {}); await t.still();   // 镜头是慢慢收近的，软件渲染慢，等它到位、停稳
    // 看画布上主角背后那一小块：实的背包左右相邻的像素差不多，网点淡掉的一格一格地跳（改坏的那一版约 87%，好的约 20%）
    { const q = await t.E(async () => {
        const p = EchoWorld._debug().R.probe(), c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(q => q.style.display !== 'none'), g = Object.assign(document.createElement('canvas'), { width: 40, height: 40 }).getContext('2d', { willReadFrequently: true });
        for (let n = 0; n < 60; n++) {
          await new Promise(r => requestAnimationFrame(r)); g.clearRect(0, 0, 40, 40); g.drawImage(c, Math.round(p.hole[0] - 20), Math.round(c.height - p.hole[1]), 40, 40, 0, 0, 40, 40);
          const d = g.getImageData(0, 0, 40, 40).data; if (!d[3] || d[0] + d[1] + d[2] === 0) continue;   // 这一帧没画
          let jump = 0; for (let y = 0; y < 40; y++) for (let x = 1; x < 40; x++) { const a = (y * 40 + x) * 4; if (Math.abs(d[a] - d[a - 4]) + Math.abs(d[a + 1] - d[a - 3]) + Math.abs(d[a + 2] - d[a - 2]) > 60) jump++; }
          return { flat: Math.hypot(p.cam[0] - p.player[0], p.cam[2] - p.player[2]), seen: p.seen(), jump: +(jump / 1560).toFixed(3) };
        }
        return { flat: 9 };
      });
      check(q.flat < 2 && (q.seen == null || q.seen > .9) && q.jump < .5, '镜头贴着主角的时候主角还是实的，没有变成网点 ' + JSON.stringify(q)); }
    check(!t.errs.length, '转镜头这一圈没有报错' + (t.errs.length ? '：' + t.errs.slice(0, 2).join(' | ') : ''));
    await t.ctx.close();
  }

  // ---------- 9.10 重画影子的那一帧 ----------
  // 最重的那一帧：房子和树的影子每走四格重画一次，这几处原来要 42.5 万～49.7 万（j8 29,25 身边站着一个细的人，最重）。主角横着挪四格再回来，一帧一帧看，比前后两帧都多出来的就是重画影子那一下
  if (!ONLY || ONLY === 'peak') {
    const over = [], all = [], t = await open('?look=new', 'mid');
    for (const [id, x, y, a] of [['t2', 22, 9, 180], ['t2', 17, 21, 270], ['t2', 7, 22, 270], ['t2', 28, 30, 50], ['j8', 9, 15, 180], ['j8', 8, 28, 270], ['j8', 29, 25, 90], ['j8', 5, 25, 270], ['j8', 7, 27, 270], ['r11', 15, 43, 0], ['t0', 1, 15, 270]]) {
      if ((await t.st()).map !== id) await t.go(id, id === 't0' ? 'from:r0' : 'start');
      await t.E(() => EchoWorld._debug().M.npcs.forEach(n => { n.sight = 0; }));
      await t.E(a => EchoWorld._debug().R.orbit('set', a * Math.PI / 180), a); await t.tp(x, y, 'up'); await t.still(); await t.calm(); for (let k = 0; k < 30; k++) { const n = (await t.st()).tris, g = await t.E(() => EchoWorld._debug().R.probe().tight); if (!(g < 3 ? n > 345000 : g < 4 && n > 358000)) break; await t.frames(8); }   // 三角形多了会一帧一帧自己收紧（budget），等它收好
      const L = []; for (let i = 0; i < 5; i++) { await t.frames(3); L.push(await t.st()); } L.sort((m, n) => m.tris - n.tris);
      const add = await t.E(async x => {
        const d = EchoWorld._debug(), I = d.R.info(), q = []; let f = I.render.frame;
        for (let i = 0; i < 6; i++) { d.PL.x = d.PL.fx = x + (i % 2 ? 0 : 4); for (let n = 0, t0 = performance.now(); n < 5 || performance.now() - t0 < 700;) { await new Promise(requestAnimationFrame); if (I.render.frame !== f) { f = I.render.frame; n++; q.push(I.render.triangles); } } }
        d.PL.x = d.PL.fx = x; let m = 0; for (let i = 1; i < q.length - 1; i++) m = Math.max(m, q[i] - Math.max(q[i - 1], q[i + 1])); return m;
      }, x);
      const q = L[2], s = id + ' ' + x + ',' + y + '@' + a + '° ' + q.tris + '/' + q.calls + ' + ' + add; all.push(s);
      if (!(add > 5000 && q.tris < 360000 && q.tris + add < 420000 && q.calls < 120)) over.push(s);   // add 太小 = 没量到重画那一下（镜头是按时间跟过去的，电脑快的时候 5 帧不够，所以每次至少等 0.7 秒）
    }
    check(!over.length, '重画影子的那一帧也在 42 万以内（平常 / draw call + 重画影子多出来的）：' + (over.length ? '超了 ' + over.join(' | ') : all.join(' | ')));
    await t.ctx.close();
  }

  // ---------- 10. 画面丢了 / 画不出来以后自己恢复，不卡在一张死画布上 ----------
  // 2026-11-20 iPhone 模拟器里：新画风的画面一建好就丢了，three 编译着色器抛 TypeError，world.js 的循环停了，再也不画、也不退回经典 3D / 2D
  if (!ONLY || ONLY === 'lost') {
    // 进页面之前注入：给大地图画布的 WebGL 捣乱。plan[n] 管第 n 张大地图画布（按建的先后从 1 数），plan['*'] 管每一张；__sab.made 记着每一张是怎么对付的
    //   'wk'   像 iPhone 那样：第一次编译着色器时画面真的丢了，丢了以后 createShader 给 null，three 接着就抛 TypeError
    //          （电脑上的 Chromium 画面丢了照样给一个空壳、不抛，所以要装一下）
    //   'null' 画面不算丢了，可是 createShader 一直给 null：一画就抛，「画面丢了」的事件永远不来
    //   'dead' 一建出来就丢：three 的渲染器建不出来
    //   'mute' 别的都不动，只把「画面丢了」的事件吃掉（页面收不到）
    const sab = plan => {
      const S = window.__sab = { n: 0, made: [], plan: plan || {} }, g0 = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind) {
        const gl = g0.apply(this, arguments);
        if (!gl || !/^webgl/i.test(kind) || gl.__sab || !/\bw-canvas\b/.test(this.className)) return gl;
        const how = S.plan[++S.n] || S.plan['*'] || '';
        gl.__sab = S.n; S.made.push(how || '-');
        const cs = gl.createShader.bind(gl), lose = () => { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
        if (how === 'dead') lose();
        else if (how === 'wk') { let lost = false; gl.createShader = ty => { if (!lost) { lost = true; lose(); } return gl.isContextLost() ? null : cs(ty); }; }
        else if (how === 'null') gl.createShader = () => null;
        else if (how === 'mute') this.addEventListener('webglcontextlost', e => { e.stopImmediatePropagation(); }, true);
        return gl;
      };
    };
    const glOf = () => t.E(() => { const g = EchoWorld._debug().gl; return { ban: g.ban, fails: g.fails, good: g.good, made: window.__sab ? window.__sab.made.join(',') : '' }; });
    const logOf = async () => { const l = await t.E(() => ({ list: EchoErr.list().map(x => ({ k: x.k, n: x.n || 1, m: x.m })), lost: EchoGame.dayLog().glLost || 0 })); return { all: l.list, gl: l.list.filter(x => x.k === 'gl'), lost: l.lost, txt: l.list.map(x => x.k + (x.n > 1 ? '×' + x.n : '') + ':' + x.m.slice(0, 28)).join(' | ') }; };
    // 等画面稳下来：同一个渲染器、画面没丢，world.js 数的「画成的帧」又多了 8 帧（2D 也数）。循环停了、画面死了都等不到
    const steady = async () => { await t.E(() => { window.__sd = null; }); return t.p.waitForFunction(() => { const d = EchoWorld._debug(), R = d.R, g = d.gl, s = window.__sd; if (g.bad || (R.glState && R.glState() !== 'ok')) { window.__sd = null; return false; } if (!s || s.R !== R) { window.__sd = { R, good: g.good }; return false; } return g.good >= s.good + 8; }, null, { timeout: 90000 }).then(() => true, () => false); };
    // 等这个渲染器「好好画过一阵」（world.js 的 GL_OK_FRAMES / GL_OK_MS）：之后再丢不算它不行
    const settled = () => t.p.waitForFunction(() => { const g = EchoWorld._debug().gl; return g.good >= 60 && performance.now() - g.born >= 8000; }, null, { timeout: 120000 }).then(() => true, () => false);
    // 把一张画布的画面丢掉（hidden：丢没显示的那张）；swapped：world.js 换了一个新的渲染器
    const lose = hidden => t.E(hidden => { window.__R0 = EchoWorld._debug().R; const c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(c => (c.style.display === 'none') === hidden); c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); }, !!hidden);
    const swapped = () => t.p.waitForFunction(() => EchoWorld._debug().R !== window.__R0, null, { timeout: 60000 }).then(() => true, () => false);
    const sameR = () => t.E(() => EchoWorld._debug().R === window.__R0);
    // 画面上真的有东西：把正在显示的那张画布缩小了读回来，数有多少种颜色（死画布只有一种）。WebGL 的画布画完这一帧才读得到，多试几帧
    const pic = () => t.E(() => new Promise(res => {
      const c2 = document.createElement('canvas'); c2.width = c2.height = 48;
      const g = c2.getContext('2d', { willReadFrequently: true });
      let tries = 0, best = 0;
      const step = () => {
        const c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(c => c.style.display !== 'none');
        g.clearRect(0, 0, 48, 48);
        try { g.drawImage(c, 0, 0, 48, 48); } catch (e) { /* 读不了算没有 */ }
        const d = g.getImageData(0, 0, 48, 48).data, seen = new Set();
        for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4));
        best = Math.max(best, seen.size);
        if (++tries < 40 && best < 12) requestAnimationFrame(step); else res(best);
      };
      requestAnimationFrame(step);
    }));
    // 按一下「上」：主角朝哪边、往哪边走了。走完一步的收尾在 world.js 的循环里，循环停了主角就一直是「在走」
    const stepUp = async () => {
      await t.tp(14, 14, 'down'); await t.frames(1);
      await t.p.keyboard.down('ArrowUp'); await t.W(60); await t.p.keyboard.up('ArrowUp');
      await t.rest();   // 循环停了就等不到：20 秒以后照样往下看，读出来是「还在走」
      return t.E(() => { const d = EchoWorld._debug(); return d.PL.dir + ' ' + Math.sign(d.PL.x - 14) + ',' + Math.sign(d.PL.y - 14) + (d.PL.moving ? '（还在走）' : ''); });
    };
    const camOf = () => t.E(() => { const R = EchoWorld._debug().R, o = R.orbit ? R.orbit() : null, c = document.getElementById('w-compass'); return o ? { to: o.to, tilt: o.tilt, q: R.quarter(), compass: !c.hidden } : null; });
    const noCam = () => t.E(() => { const d = EchoWorld._debug(), c = document.getElementById('w-compass'); return !(d.R.orbit && d.R.orbit()) && !document.getElementById('world').classList.contains('cam-on') && c.hidden; });
    // 回首页再进大地图
    const reenter = async () => { await t.E(() => document.querySelector('[data-act=wExit]').click()); await t.p.waitForSelector('[data-act=wEnter]'); await t.W(300); await t.p.click('[data-act=wEnter]'); await t.till(() => document.body.classList.contains('scr-world')); await U.landed(t.p); await t.closeDlg(); };
    let lg, g, ok;

    // 10.1 画着的时候丢了（事件照常来）：重建以后还是新画风，镜头还在原来的角度，摇杆的方向和画面一致
    t = await open('?look=new', 'mid', { init: sab });
    await t.tp(14, 14, 'up'); await t.frames(3);
    // 镜头：俯角多一点，再从正北按一下 Q 转到 45°——这时候摇杆的「上」还算北（过了 45° 再多 12° 才换边），照「set」重新算的话会变成西
    await t.E(() => { EchoWorld._debug().R.orbit('set', 0, .2); }); await t.p.keyboard.press('q');
    await t.p.waitForFunction(() => { const o = EchoWorld._debug().R.orbit(); return o && o.yaw === o.to; }, null, { timeout: 30000 }).catch(() => {});
    await t.still();
    const c0 = await camOf(), m0 = (await t.st()).mem;
    await lose(false);
    ok = await swapped() && await steady();
    st = await t.st(); lg = await logOf();
    let c1 = await camOf();
    check(ok && st.using === 'open' && st.calls > 8 && st.canv === 1 && await pic() >= 12, '新画风画着的时候画面丢了：重建以后还是新画风，画面回来了 ' + JSON.stringify({ using: st.using, calls: st.calls, canv: st.canv }));
    check(c0 && c1 && near(c0.to, Math.PI / 4, 1e-6) && near(c0.tilt, .2, 1e-6) && c0.q === 0 && near(c1.to, c0.to, 1e-9) && near(c1.tilt, c0.tilt, 1e-9) && c1.q === 0 && c1.compass, '重建以后镜头还在原来的角度（45°、俯角多 0.2），摇杆的「上」还算北，指北针亮着 ' + JSON.stringify(c1));
    check(await stepUp() === 'up 0,-1', '重建以后按「上」：朝北走，和丢之前一样');
    check(lg.gl.length === 1 && lg.gl[0].n === 1 && lg.lost === 1 && lg.all.length === 1, '出错记录里记了一条（' + lg.txt + '）');
    check(st.mem <= m0 + 2, '重建以后显存里的东西没有变多（' + m0 + ' → ' + st.mem + '）');

    // 10.2 重建以后：换地图、进屋再出来都正常，显存里的东西不越攒越多
    {
      const a0 = await memOf('t0'), a1 = await memOf('r0');
      for (let k = 0; k < 2; k++) { await memOf('t0'); await memOf('r0'); }
      const b0 = await memOf('t0'), b1 = await memOf('r0');
      check(b1.using === 'open' && b0.mem <= a0.mem + 2 && b1.mem <= a1.mem + 2 && b1.prog <= a1.prog + 1, '重建以后小镇 ⇄ 1 号路来回 3 趟：都是新画风，显存里的东西没有变多 ' + JSON.stringify([a0, a1, b0, b1].map(q => q.mem + '/' + q.prog)));
      await t.go('t0', 'from:r0'); await t.go('i0C', 'mat'); st = await t.st();
      check(st.using === 'in' && st.calls > 3 && await t.E(() => { const cs = [...document.querySelectorAll('#w-view canvas.w-canvas')]; return cs.length === 2 && cs.filter(c => c.style.display !== 'none').length === 1; }), '重建以后进屋：换成新画风的室内，两张画布只显示一张');
      await t.go('t0', 'door:C'); st = await t.st(); c1 = await camOf();
      check(st.using === 'open' && st.calls > 8 && c1 && near(c1.to, c0.to, 1e-9), '出来：换回新画风，镜头还是那个角度');
      const q = await t.E(() => ({ p3: EchoWorld._debug().R.probe().p3, st: EchoPeople3D.stats() }));
      check(q.p3.live === q.p3.people + 1 && q.p3.paper === 0 && q.st.geos <= 48, '重建以后 3D 小人没有越攒越多 ' + JSON.stringify({ live: q.p3.live, people: q.p3.people, geos: q.st.geos }));
    }

    // 10.3 没显示的那张画布丢了
    // 人在户外，屋里那张丢了：悄悄拆掉，户外照常画、不重建；下次进屋重新建一张
    await lose(true);
    await t.p.waitForFunction(() => document.querySelectorAll('#w-view canvas.w-canvas').length === 1, null, { timeout: 30000 }).catch(() => {});
    ok = await steady(); st = await t.st(); lg = await logOf();
    check(ok && st.canv === 1 && st.using === 'open' && await sameR() && lg.gl.length === 1 && lg.all.some(x => x.k === 'look' && /indoor canvas lost/.test(x.m)), '人在户外、屋里那张画布丢了：悄悄拆掉，户外照常画，渲染器没重建（' + lg.txt + '）');
    await t.go('i0C', 'mat'); st = await t.st();
    check(st.using === 'in' && st.calls > 3 && st.canv === 2 && await pic() >= 12, '再进屋：重新建了一张，画得出来');
    // 人在屋里，户外那张（新画风）丢了：屋里照常画；等不到它恢复（2.5 秒）就整个重建，出门还是新画风、镜头还是那个角度
    check(await settled(), '（这个渲染器已经好好画过一阵）');
    g = await glOf();
    await lose(true);
    // 丢了 0.9 秒以后、屋里又画成了新的一帧，就在页面里记下来（从外面问会晚）：那时候渲染器还是原来那个。
    // 机器忙的时候 0.9 秒里可能一帧都没画完，所以每帧看一眼；渲染器先换掉了（2.5 秒到了）也记，那就是没过
    await t.E(g0 => { window.__mid = null; const t0 = performance.now(), f = () => { const d = EchoWorld._debug(), same = d.R === window.__R0; if (!same || (performance.now() - t0 >= 900 && d.gl.good > g0)) window.__mid = { same, good: d.gl.good }; else requestAnimationFrame(f); }; requestAnimationFrame(f); }, g.good);
    await t.till(() => !!window.__mid);
    { const mid = await t.E(() => window.__mid) || {}; check(mid.same === true && mid.good > g.good, '人在屋里、户外那张画布丢了：屋里照常画（先不重建） ' + JSON.stringify(mid)); }
    ok = await swapped() && await steady(); st = await t.st();
    check(ok && st.using === 'in' && st.map === 'i0C' && st.calls > 3 && st.canv === 2, '等不到它恢复：整个重建，屋里接着画 ' + JSON.stringify({ using: st.using, calls: st.calls, canv: st.canv }));
    await t.go('t0', 'door:C'); st = await t.st(); c1 = await camOf(); lg = await logOf(); g = await glOf();
    check(st.using === 'open' && st.calls > 8 && await pic() >= 12 && c1 && near(c1.to, c0.to, 1e-9) && c1.q === 0, '出门：新画风画得出来，镜头还是那个角度');
    check(lg.gl.length === 2 && lg.lost === 2 && g.ban === 0 && g.fails <= 1, '一共重建了两次，没有往下退（' + lg.txt + '）');
    check(!t.errs.length, '画着的时候丢、没显示的那张丢：没有没接住的错误' + (t.errs.length ? '：' + t.errs.slice(0, 2).join(' | ') : ''));
    // 这一帧的逻辑抛了异常（不是画面的事）：照原样报成没接住的错误，可是循环不停
    await t.E(() => { const s = EchoStory.step; EchoStory.step = function () { EchoStory.step = s; throw new Error('step-boom'); }; });
    { const mv = await stepUp(); for (let i = 0; i < 100 && !t.errs.length; i++) await t.W(100);
      ok = t.errs.length === 1 && /step-boom/.test(t.errs[0]);
      check(ok && !/还在走/.test(mv) && await steady() && await stepUp() === 'up 0,-1', '走一步的时候逻辑抛了异常：报了一条没接住的错误，循环没停，接着能走 ' + JSON.stringify(t.errs.map(m => m.slice(0, 40))));
      const i = allErrs.findIndex(m => /step-boom/.test(m)); if (i >= 0) allErrs.splice(i, 1); }
    await t.ctx.close();

    // 10.4 一建好就丢（像 iPhone 那样，编译着色器时抛异常）：自己重建，没有没接住的错误，出错记录里只有一条
    t = await open('?look=new', 'mid', { init: sab, initArg: { 1: 'wk' } });
    ok = await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.using === 'open' && st.calls > 8 && st.tris > 20000 && st.canv === 1 && await pic() >= 12, '第一张画布一建好就丢了：重建以后是新画风，有画面 ' + JSON.stringify({ using: st.using, calls: st.calls, canv: st.canv, made: g.made }));
    check(g.made === 'wk,-' && g.ban === 0 && lg.gl.length === 1 && lg.gl[0].n === 1 && lg.all.length === 1 && lg.lost === 1, '只重建了一次，出错记录里只有一条（' + lg.txt + '）');
    check(await stepUp() === 'up 0,-1' && !t.errs.length, '能走路，没有没接住的错误' + (t.errs.length ? '：' + t.errs.slice(0, 2).join(' | ') : ''));
    await t.ctx.close();
    // 画面不算丢了、可是一画就抛异常（createShader 一直给 null）：连着 3 帧画不出来就重建；每帧都抛也只记一条
    t = await open('?look=new', 'mid', { init: sab, initArg: { 1: 'null' } });
    ok = await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.using === 'open' && st.calls > 8 && st.canv === 1 && g.made === 'null,-' && await pic() >= 12, '第一张画布一画就抛异常：重建以后是新画风，有画面 ' + JSON.stringify({ using: st.using, calls: st.calls, made: g.made }));
    check(lg.gl.length === 2 && lg.gl.every(x => x.n === 1) && lg.lost === 1 && !t.errs.length, '出错记录两条（画不出来 + 重建），没有没接住的错误（' + lg.txt + '）');
    await t.ctx.close();
    // 一建出来就丢（渲染器建不出来）：当场改用经典 3D
    t = await open('?look=new', 'mid', { init: sab, initArg: { 1: 'dead' } });
    ok = await steady(); st = await t.st(); lg = await logOf();
    check(ok && st.kind === '3d' && !st.look && st.calls > 3 && st.canv === 1 && await pic() >= 12, '新画风的渲染器建不出来：当场改用经典 3D，有画面，没有留下多余的画布');
    check(lg.all.length === 1 && lg.all[0].k === 'look' && !t.errs.length, '出错记录一条，没有没接住的错误（' + lg.txt + '）');
    await t.ctx.close();

    // 10.5 新画风连着两次没画成：退到经典 3D（不再原地重建个没完）；镜头回正北，摇杆的方向和画面一致
    t = await open('?look=new', 'mid', { init: sab, initArg: { 1: 'wk', 2: 'wk' } });
    ok = await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.kind === '3d' && !st.look && st.calls > 3 && st.canv === 1 && g.ban === 1 && g.made === 'wk,wk,-' && await pic() >= 12, '新画风连着两次一建好就丢：退到经典 3D，有画面 ' + JSON.stringify({ kind: st.kind, look: st.look, calls: st.calls, canv: st.canv, ban: g.ban, made: g.made }));
    check(lg.gl.length <= 3 && lg.gl.some(x => /经典/.test(x.m)) && lg.lost === 2 && !t.errs.length, '出错记录没有刷屏（' + lg.all.length + ' 条：' + lg.txt + '），没有没接住的错误');
    check(await noCam() && await stepUp() === 'up 0,-1', '经典 3D 不能转镜头、没有指北针；按「上」往北走');
    await t.go('i0C', 'mat'); st = await t.st(); ok = st.calls > 3;
    await t.go('t0', 'door:C'); await t.go('r0', 'from:t0'); st = await t.st();
    check(ok && st.kind === '3d' && !st.look && st.calls > 3 && !t.errs.length, '退下来以后进屋、出来、换地图都正常');
    // 回首页马上再进：还是经典（没到再试的时候）；过了那段时间再进：从头试，又是新画风
    await t.go('t0', 'from:r0');
    await reenter(); ok = await steady(); st = await t.st(); g = await glOf();
    check(ok && !st.look && g.ban === 1 && g.made === 'wk,wk,-', '回首页马上再进大地图：还是经典 3D，没有重新试');
    await t.E(() => { EchoWorld._debug().gl.banT = -1e9; });
    await reenter(); ok = await steady(); st = await t.st(); g = await glOf();
    check(ok && st.using === 'open' && st.calls > 8 && g.ban === 0 && st.canv === 1 && !t.errs.length, '过了一阵再从首页进大地图：从头再试，又是新画风 ' + JSON.stringify({ using: st.using, ban: g.ban, made: g.made }));
    await t.ctx.close();

    // 10.6 经典 3D 也连着两次没画成：退到 2D 流畅模式，游戏照常能玩
    t = await open('?look=new', 'mid', { init: sab, initArg: { '*': 'wk' } });
    ok = await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.kind === '2d' && st.canv === 1 && g.ban === 2 && g.made === 'wk,wk,wk,wk' && await pic() >= 12, '新画风、经典 3D 都画不成：退到 2D 流畅模式，有画面 ' + JSON.stringify({ kind: st.kind, canv: st.canv, ban: g.ban, made: g.made }));
    check(lg.all.length <= 6 && lg.gl.some(x => /流畅/.test(x.m)) && lg.lost === 4 && !t.errs.length, '出错记录没有刷屏（' + lg.all.length + ' 条：' + lg.txt + '），没有没接住的错误');
    check(await noCam() && await stepUp() === 'up 0,-1', '2D 里能走路，按「上」往北');
    await t.go('r0', 'from:t0'); check((await t.st()).kind === '2d' && !t.errs.length, '2D 里照样能换地图');
    await t.go('t0', 'from:r0');
    // draw 每一帧都抛异常（2D 没有可以再退的了）：循环不停、不重建，出错记录只多一条
    {
      const n0 = (await logOf()).all.length;
      await t.E(() => { const R = EchoWorld._debug().R; window.__R0 = R; window.__draw = R.draw; window.__boom = 0; R.draw = () => { window.__boom++; throw new Error('draw-boom'); }; });
      await t.p.waitForFunction(() => window.__boom >= 30, null, { timeout: 90000 }).catch(() => {});
      const mv = await stepUp(); lg = await logOf();
      const boom = await t.E(() => window.__boom);
      check(boom >= 30 && mv === 'up 0,-1' && await sameR() && lg.all.length === n0 + 1 && /draw-boom/.test(lg.all[lg.all.length - 1].m) && !t.errs.length, 'draw 连着抛了 ' + boom + ' 帧：循环没停、还能走路，出错记录只多了一条，没有没接住的错误（' + lg.txt + '）');
      await t.E(() => { EchoWorld._debug().R.draw = window.__draw; });
      check(await steady(), 'draw 好了以后接着画');
    }
    // 在设置里改画质 / 画面风格 = 从头再试（这时候画布不再出事）：又是新画风
    await t.E(() => { window.__sab.plan = {}; EchoWorld.setGfx(); });
    ok = await steady(); st = await t.st(); g = await glOf();
    check(ok && st.using === 'open' && st.calls > 8 && g.ban === 0 && st.canv === 1 && await pic() >= 12 && !t.errs.length, '设置里重新选一次画质：从头再试，回到新画风 ' + JSON.stringify({ using: st.using, ban: g.ban }));
    await t.ctx.close();

    // 10.7 不开新画风（经典 3D）也一样：一建好就丢、连着两次 → 2D；只丢一次 → 重建还是经典 3D
    t = await open('', 'mid', { init: sab, initArg: { 1: 'wk' } });
    ok = await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.kind === '3d' && !st.look && st.calls > 3 && st.canv === 1 && g.made === 'wk,-' && g.ban === 0 && lg.gl.length === 1 && !t.errs.length, '经典 3D 一建好就丢了一次：重建还是经典 3D，出错记录一条，没有没接住的错误（' + lg.txt + '）');
    await t.ctx.close();
    t = await open('', 'mid', { init: sab, initArg: { '*': 'wk' } });
    ok = await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.kind === '2d' && st.canv === 1 && g.made === 'wk,wk' && g.ban === 2 && lg.all.length <= 3 && await stepUp() === 'up 0,-1' && !t.errs.length, '经典 3D 连着两次没画成：退到 2D，能走路，出错记录 ' + lg.all.length + ' 条（' + lg.txt + '）');
    await t.ctx.close();

    // 10.8 新画风画着画着 draw 一直抛异常（不是画面丢了），重建了还抛：退到经典 3D；每帧都抛也不刷屏
    t = await open('?look=new', 'mid', { init: () => { let v; Object.defineProperty(window, 'EchoWorldOpen', { configurable: true, get: () => v, set: x => { v = x; if (!x) return; const c = x.create; x.create = function () { const R = c.apply(this, arguments); if (R && window.__boomOn) R.draw = () => { throw new Error('draw-boom'); }; return R; }; } }); } });
    check(await settled(), '（先好好画一阵）');
    const boomT = Date.now();
    await t.E(() => { window.__boomOn = true; EchoWorld._debug().R.draw = () => { throw new Error('draw-boom'); }; });
    await t.p.waitForFunction(() => { const R = EchoWorld._debug().R; return R.look !== 'new'; }, null, { timeout: 60000 }).catch(() => {});
    ok = await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.kind === '3d' && !st.look && st.calls > 3 && st.canv === 1 && g.ban === 1 && await pic() >= 12, '新画风的 draw 一直抛、重建了还抛：退到经典 3D，有画面 ' + JSON.stringify({ kind: st.kind, look: st.look, ban: g.ban }));
    // 游戏的规矩：同一句 30 秒只记一次（world.js 的 GL.logT）。机器慢、这一段走了不止 30 秒的，该多一条就多一条（中间隔着的「已重建」也跟着拆成两条）
    const more = Math.floor((Date.now() - boomT) / 30000), booms = lg.gl.filter(x => /draw-boom/.test(x.m)).reduce((k, x) => k + x.n, 0);
    check(lg.all.length <= 4 + more * 2 && booms >= 1 && booms <= 1 + more && !t.errs.length, '出错记录没有刷屏（' + lg.all.length + ' 条：' + lg.txt + '），没有没接住的错误');
    await t.ctx.close();

    // 10.9 每秒一次的体检（world.js 的 glWatch）：事件没来、也不抛异常的时候靠它
    // 画着的时候画面真的丢了，可是「画面丢了」的事件没到页面（电脑上的 Chromium 这时候画也不抛异常）：自己问出来，照样重建
    t = await open('?look=new', 'mid', { init: sab, initArg: { 1: 'mute' } });
    check(await settled(), '（先好好画一阵）');
    await lose(false);
    ok = await swapped() && await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.using === 'open' && st.calls > 8 && st.canv === 1 && g.made === 'mute,-' && g.ban === 0 && lg.gl.length === 1 && /dead/.test(lg.gl[0].m) && !t.errs.length, '画面丢了、事件没到页面：体检问出来了，重建以后还是新画风（' + lg.txt + '）');
    // draw 被调用了、不抛异常，可是什么都没画（three 的帧数 3 秒没动）：也重建
    check(await settled(), '（再好好画一阵）');
    await t.E(() => { window.__R0 = EchoWorld._debug().R; window.__R0.draw = () => {}; });
    ok = await swapped() && await steady(); st = await t.st(); lg = await logOf(); g = await glOf();
    check(ok && st.using === 'open' && st.calls > 8 && st.canv === 1 && g.ban === 0 && lg.gl.some(x => /stuck/.test(x.m)) && await pic() >= 12 && !t.errs.length, '一直在画可是帧数不动：体检发现了，重建以后有画面（' + lg.txt + '）');
    await t.ctx.close();
  }

  check(!allErrs.length, '全程没有报错' + (allErrs.length ? '：' + allErrs.slice(0, 3).join(' | ') : ''));
  console.log(fails ? 'FAIL ' + fails : 'PASS');
  if (fails) process.exitCode = 1;
  await b.close(); s.close();
})().catch(e => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
