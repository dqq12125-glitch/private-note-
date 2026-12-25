// 等到条件成立再量（2026-12-23）：几份在大地图上量画面的测试公用
// 为什么不写死毫秒：游戏每画一次，动画最多往前走 0.1 秒（world3d-open.js、world.js 的 dt）。机器忙、一秒只画一两次的时候，
// 「等 900 毫秒」画面里只过了 0.1–0.2 秒，镜头、淡出、开门都还在半路上，量出来就是误报。
// 所以这里数的是「画面里过了多久」：每画成一帧算一次，一次最多算 100 毫秒（和游戏一样）。机器不忙时和钟上的时间一样长。
// 每样都带上限（钟上的毫秒）；等不到回 false、不抛错，接着往下量——真有毛病，由后面那一条检查自己报出来
let nth = 0;

// 条件成立（fn 在页面里跑，每一帧问一次）
const until = (p, fn, arg, max) => p.waitForFunction(fn, arg, { timeout: max || 30000 }).then(() => true, () => false);

// 连着 ms 毫秒（画面里的）都没变。val 在页面里跑，每画成一帧问一次：回 null = 还不行，从头数；回 true = 不用等了；
// 回一串数（或者字）：和上一帧比，字和整数要一样，数最多差「每秒 tol」那么快
const steady = (p, val, ms, max, tol) => until(p, ([src, ms, tol, k]) => {
  const g = EchoWorld._debug().gl, now = performance.now();
  let s = window.__until;
  if (!s || s.k !== k) s = window.__until = { k, f: (0, eval)('(' + src + ')'), n: g.good, t: now, v: null, sum: 0 };
  if (g.good === s.n) return false;   // 还是上一帧
  const dt = Math.min(100, now - s.t), v = s.f(), a = s.v;
  if (v === true) return true;
  s.n = g.good; s.t = now; s.v = v;
  const same = !!v && !!a && a.length === v.length && v.every((x, i) => x === a[i] || (typeof x === 'number' && Math.abs(x - a[i]) <= tol * dt / 1000));
  s.sum = same ? s.sum + dt : 0;
  return same && s.sum >= ms;
}, [val.toString(), ms, tol || 0, ++nth], max || 60000);

module.exports = {
  until, steady,
  // 又画成了 n 帧（2D、3D 都数；不是 three 的 render.frame，那个数的是渲染的遍数，新画风一帧画好几遍）
  drawn: async (p, n, max) => { const a = await p.evaluate(() => { const g = EchoWorld._debug().gl; return [g.good, g.born]; }); return until(p, ([a, n]) => { const g = EchoWorld._debug().gl; return g.good >= (g.born === a[1] ? a[0] : 0) + n; }, [a, n], max); },
  // 画面里过了 ms 毫秒：查「不该变的没变」、没有别的条件可等的时候用
  ran: (p, ms, max) => steady(p, () => [], ms, max),
  // 镜头停稳：位置、朝向、俯角 0.6 秒没再动（每秒不到 0.03 格 / 弧度），淡掉的房子也不再变。只管等，停在哪儿对不对由后面的检查查
  camStill: (p, max) => steady(p, () => { const R = EchoWorld._debug().R, q = R.probe && R.probe(); return q && q.cam ? q.cam.concat(q.yaw, q.pitch, q.faded).filter(Number.isFinite) : []; }, 600, max, .03),
  // 主角停稳：没在走、没在换图 / 演过场，ms 毫秒还在原来那一格
  heroStill: (p, ms, max) => steady(p, () => { const d = EchoWorld._debug(); return d.PL.moving || d.busy ? null : [d.M.id, d.PL.x, d.PL.y]; }, ms || 300, max || 20000),
  // 换完图：弹出了对话，或者能动了 0.5 秒（剧情要弹早弹了）
  landed: (p, max) => steady(p, () => { const d = EchoWorld._debug(); return d.dlg ? true : d.busy ? null : [d.M.id]; }, 500, max || 20000),
  // 显存里的东西不再多也不再少：贴图是第一次画到才传上显卡的，换图以后没画几帧就量会少一截
  memStill: (p, max) => steady(p, () => { const R = EchoWorld._debug().R, i = R.info && R.info(); return i ? [i.memory.geometries, i.memory.textures, i.programs ? i.programs.length : 0] : []; }, 600, max || 20000),
};
