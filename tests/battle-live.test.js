// 在原地打（对战第三版，大地图这一半：world3d-battle.js、world3d-open.js 的 R.battle、world.js 的开战 / 收摊；合同在 tools/battle/BATTLE.md §3）
//   A 不开浏览器：找地方 findSpot——平地、靠墙、水边、悬崖、训练师、水上、没有地方、凑合的地方
//   B 浏览器：开关（自动化里默认关、?live=1 / __echoLive 打开、echo-live = off 关掉）；开战（画布不换、世界照画、主角和训练师藏起来、按键不动人）；
//     借给战斗的那一份 H（坐标来回、地面平、两遍深度对得上、浪和光抄进着色器、不多编译着色器）；
//     打赢 / 打输 / 剧情里打完的先后；训练师；水上；转屏；画面丢了重建接着打；打到一半回首页；连打 10 场显存不涨；省电档；减少动态；
//     老画风、2D 走老办法；file:// 打得开；游戏自己的对战（这一版的 monsters.js 认不认识 world 都要能打完）
//     屋里（world3d-in.js 的 R.battle）：挑战馆的岛主、洞穴、海底、小房子、基地、冠军赛各打一场，墙会退开 / 矮下去再回来、机关不动、雾和灯还原、来回换图不涨、丢了画面接着打
// 战斗用 tools/battle/standin.js 的替身，不等别的文件。运行：node tests/battle-live.test.js [--data 只跑 A] [--only=一段,一段] [--gpu 真显卡]
const path = require('path');
const ROOT = path.join(__dirname, '..'), A = require('../world3d-battle.js');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), want = n => !ONLY.length || ONLY.includes(n);
let fails = 0; const ok = (c, m, x) => { console.log((c ? '✓ ' : '✗ ') + m + (c || x === undefined ? '' : '  —— ' + (typeof x === 'string' ? x : JSON.stringify(x)))); if (!c) fails++; return c; };

// ---------- A 找地方 ----------
// 用字画一张小地图：. 平地 # 墙 ~ 水 T 树 H 高一层的平地
function world(rows) {
  const at = (x, z) => (rows[Math.floor(z)] || '')[Math.floor(x)] || '#';
  const mk = wet => ({
    cls: (x, z) => { const c = at(x, z); return c === '#' ? 2 : c === '~' ? (wet ? 0 : 2) : wet ? 2 : c === 'T' ? 1 : 0; },
    y: (x, z) => (at(x, z) === 'H' ? .8 : 0), top: (x, z) => (at(x, z) === '#' ? 1.6 : -99), tree: (x, z) => at(x, z) === 'T', wet: (x, z) => at(x, z) === '~', people: [],
  });
  return { at, dry: mk(false), wet: mk(true) };
}
const feet = (S, k) => { const c = Math.cos(S.yaw), n = Math.sin(S.yaw); return { x: S.x + c * A.STAND * S.s * k, z: S.z - n * A.STAND * S.s * k }; };
const line = (w, S) => { let s = ''; for (let k = -1.15; k <= 1.16; k += .1) { const p = feet(S, k); s += w.at(p.x, p.z); } return s; };
// 手画的大图：工具箱里 PCELLS 的顺序要和 assets/fx/paint.json 一样，不然画出来张冠李戴（不开浏览器，直接读源码）
if (want('spot') || want('paint')) {
  const fs = require('fs'), src = fs.readFileSync(path.join(ROOT, 'battle-fx-kit.js'), 'utf8'), m = src.match(/const PCELLS = \(((?:'[^']*'\s*\+?\s*)+)\)\.split/);
  const L = m ? m[1].match(/'([^']*)'/g).map(x => x.slice(1, -1)).join('').trim().split(/\s+/) : [], J = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/fx/paint.json'), 'utf8')).names;
  const bad = L.filter((n, i) => !J[n] || J[n].i !== i).concat(Object.keys(J).filter(n => !L.includes(n)));
  ok(L.length === 48 && !bad.length, '手画的图 48 格：工具箱的顺序和 paint.json 一样', bad.length ? bad : L.length);
}
if (want('spot')) {
  const open = Array(30).fill('.'.repeat(30)), o = { x: 15.5, z: 15.5, dir: [0, -1], foe: null, orb: 0, dist: 10, sun: [-.5, -.5] };
  let w = world(open), S = A.findSpot(w.dry, o);
  ok(S && S.s === 1 && !S.loose && Math.hypot(S.x - 15.5, S.z - 15.5) < 4, '空地上：原大小，离主角不到 4 格', S);
  w = world(open.map((r, j) => (j < 14 ? '#'.repeat(30) : r))); S = A.findSpot(w.dry, o);
  ok(S && /^\.+$/.test(line(w, S)), '贴着墙：两只脚下和中间都是地', S && line(w, S));
  ok(S && S.z > 15, '贴着墙：场地往空的那边挪', S);
  w = world(open.map((r, j) => (j > 17 ? '~'.repeat(30) : r))); S = A.findSpot(w.dry, o); ok(S && /^\.+$/.test(line(w, S)), '水边：不站到水里', S && line(w, S));
  S = A.findSpot(w.wet, Object.assign({}, o, { z: 20.5, wet: true })); ok(S && /^~+$/.test(line(w, S)), '在水上打：两只都在水上', S && line(w, S));
  w = world(open.map(r => r.slice(0, 16) + 'H'.repeat(14))); S = A.findSpot(w.dry, o); { const l = S && line(w, S); ok(S && (/^\.+$/.test(l) || /^H+$/.test(l)), '坎的旁边：不横跨坎', l); }
  w = world(open.map((r, j) => [...r].map((c, i) => ((i * 7 + j * 13) % 5 ? c : 'T')).join(''))); ok(A.findSpot(w.dry, o), '树林里：树会让开，照样找得到');
  w = world(open); S = A.findSpot(w.dry, Object.assign({}, o, { dir: [1, 0], foe: { x: 18.5, z: 15.5 } })); { const a = feet(S, -1), b = feet(S, 1); ok(Math.hypot(a.x - 15.5, a.z - 15.5) < Math.hypot(b.x - 15.5, b.z - 15.5), '有训练师：自己这边离主角近，对手那边离训练师近', S); }
  ok(A.findSpot(world(Array(30).fill('#'.repeat(30))).dry, o) === null, '全是墙：没有地方，给 null');
  w = world(open.map((r, j) => [...r].map((c, i) => (Math.abs(i - 15) < 2 && Math.abs(j - 15) < 2 ? '.' : '#')).join(''))); S = A.findSpot(w.dry, o); ok(!S || S.s < 1, '巴掌大的地方：缩小，或者没有', S);
  // 量的是这条线程自己花掉的 CPU 时间（process.threadCpuUsage，老版本 node 没有就用整个进程的 process.cpuUsage），不是墙上的钟：
  // 全套并行跑时同时开着 6 个软件渲染的浏览器，墙上的钟把「排队等 CPU」也算进去了（单独跑 6–8 毫秒，并行时撞到过 66.9）。
  // findSpot 是纯计算，算得慢了 CPU 时间照样涨，门槛不变；墙上的钟写在括号里备查
  const cpu = process.threadCpuUsage ? p => process.threadCpuUsage(p) : p => process.cpuUsage(p);
  let t = Date.now(); const c0 = cpu(); for (let i = 0; i < 20; i++) A.findSpot(world(open).dry, o); const cu = cpu(c0); t = (Date.now() - t) / 20; const tc = (cu.user + cu.system) / 1000 / 20;
  ok(tc < 60, '找一次不到 60 毫秒（CPU ' + tc.toFixed(1) + '，墙上的钟 ' + t.toFixed(1) + '）');
}
if (process.argv.includes('--data')) { console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过'); process.exit(fails ? 1 : 0); }

// ---------- B 浏览器 ----------
(async () => {
  const U = require('./until'), L = require('../tools/look/lib'), { s, base } = await L.serve(), br = await L.launch({ gpu: process.argv.includes('--gpu') });
  const KEYS = ['renderer', 'tier', 's', 'yaw', 'center', 'toLocal', 'toWorld', 'size', 'light', 'surface', 'y', 'at', 'heroH', 'cam0', 'attach', 'fx', 'shock', 'wind', 'rect', 'lowCam', 'highCam', 'clear', 'info', 'end'];
  async function open(o) {
    o = o || {};
    const ctx = await br.newContext({ viewport: o.vp || { width: 300, height: 560 }, deviceScaleFactor: 1, reducedMotion: o.calm ? 'reduce' : 'no-preference' }), p = await ctx.newPage(), errs = [];
    p.setDefaultTimeout(60000); p.on('pageerror', e => { errs.push(e.message); console.log('  [err]', e.message.slice(0, 200)); });
    const url = o.file ? 'file://' + path.join(ROOT, 'index.html') : base + '/index.html', q = [o.look === '' ? '' : 'look=new', o.q || ''].filter(Boolean).join('&');
    await p.goto(url); await p.evaluate(sv => localStorage.setItem('echo-island-v1', JSON.stringify(sv)), L.SAVE(o.gfx || 'low'));
    await p.goto(url + (q ? '?' + q : '')); await p.waitForSelector('[data-act=wEnter]'); await p.click('[data-act=wEnter]');
    await p.waitForFunction(() => { try { const d = EchoWorld._debug(); return d.R && d.M && (d.R.kind === '2d' || d.R.info().render.frame > 2); } catch (e) { return false; } }, null, { timeout: 90000 });
    await p.addScriptTag({ path: path.join(ROOT, 'tools/battle/standin.js') });
    const E = (f, a) => p.evaluate(f, a), W = ms => p.waitForTimeout(ms);
    const t = { ctx, p, errs, E, W,
      ran: ms => U.ran(p, ms), till: (fn, arg, max) => U.until(p, fn, arg, max),   // 画面里过了多久 / 条件成立（tests/until.js）
      live: () => E(() => document.body.classList.contains('battle-live')),
      at: (x, y, dir) => E(([x, y, dir]) => { const d = EchoWorld._debug(), D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]; d.PL.x = d.PL.fx = x; d.PL.y = d.PL.fy = y; d.PL.dir = dir; d.PL.moving = false; d.FL.x = d.FL.fx = x - D[0]; d.FL.y = d.FL.fy = y - D[1]; d.M.npcs.forEach(n => { if (n.role === 'trainer') n.sight = 0; }); }, [x, y, dir]),
      // 开战（替身）。after 拿到的结果记在 __after
      start: (kind, o, cfg) => E(([kind, o, cfg]) => { window.__after = null; if (cfg !== false) __fakeBattle(Object.assign({ calm: true }, cfg || {})); const d = EchoWorld._debug(); if (o.npc) o.foe = d.M.npcs.find(n => n.role === 'trainer'); d.battle(kind, Object.assign({ after: r => { window.__after = r; } }, o)); }, [kind, o || {}, cfg]),
      on: () => p.waitForFunction(() => !!window.__sb && __sb.draws > 1).then(() => true, () => false),
      end: r => E(r => { __endBattle(r); }, r || 'win'),
      done: () => p.waitForFunction(() => !document.body.classList.contains('battle-live') && window.__after, null, { timeout: 40000 }).then(() => true, () => false),
      // 转屏以后等画面真的跟上：战斗那一份又画了至少 n 帧，并且两个镜头连着 5 帧没再变（慢机器上固定等 1.5 秒画不了几帧，镜头还在半路上）。
      // 这里只管等，对不对由后面那条查：跟不上的，停下来的那个数照样是错的
      still: async n => {
        await E(() => { window.__still = { d0: __sb.draws, d: -1, v: '', same: 0 }; });
        return p.waitForFunction(n => {
          const q = window.__still, c = document.querySelector('#w-view canvas'), w = EchoWorld._debug().R.arenaCam().projectionMatrix.elements; if (__sb.draws === q.d) return false;
          const v = [c.clientWidth, c.clientHeight, __sb.cam.aspect.toFixed(3), (w[5] / w[0]).toFixed(3)].join(); q.same = v === q.v ? q.same + 1 : 0; q.v = v; q.d = __sb.draws;
          return q.d - q.d0 >= n && q.same >= 5;
        }, n, { timeout: 30000 }).then(() => true, () => false);
      },
      // 等这个渲染器画满 60 帧、撑满 8 秒（world.js 的 GL_OK_FRAMES / GL_OK_MS）再去弄丢它：不到这么久就丢算「没画成」，连着两次会退到经典 3D（那是对的，可这里要测的是原地重建）。
      // 快的机器开局 4 秒多就走到弄丢那一步，正好凑成两次
      proven: () => p.waitForFunction(() => { const g = EchoWorld._debug().gl; return g.good >= 60 && performance.now() - g.born >= 8000; }, null, { timeout: 120000 }).then(() => true, () => false),
      mem: () => E(() => { const i = EchoWorld._debug().R.info(); return { geo: i.memory.geometries, tex: i.memory.textures, prog: i.programs.length }; }),
      // 比「涨没涨」用的：先等世界静下来再量——至少再画 3 帧，连着两次（隔 250 毫秒）读到的一样（最多等 3 秒）。
      // three 的贴图是第一次画到它时才传到显卡、才算进数里；收摊那一下刚露面的东西传没传上去看机器快慢，不等的话同一份东西会差一两张
      memIdle: async warm => {
        const f0 = await E(() => EchoWorld._debug().R.info().render.frame);
        await p.waitForFunction(f => EchoWorld._debug().R.info().render.frame >= f + 3, f0, { timeout: 5000 }).catch(() => {});
        const rd = async () => { if (warm) await t.warm(); return t.mem(); };
        let a = await rd(); for (let i = 0; i < 12; i++) { await W(250); const b = await rd(); if (JSON.stringify(a) === JSON.stringify(b)) break; a = b; }
        return a;
      },
      // 屋里来回换图量显存用：three 的贴图是第一次画到才传上显卡的，每个人自己还有一张骨骼贴图（8×8，第一次画到他时才建）。
      // 换一次图人全部重建，镜头这一趟有没有哪一帧把站在边上的人画进去要看机器快慢（洞穴 17,18 那个人：CPU 降速 6 倍时 8 趟里有 2 趟没画到，贴图就少一张），
      // 同一张图会差一张——不是漏。量之前先把世界那一幕里每样东西用到的贴图、每个人的骨骼贴图都传上去（和第一次画到时 three 做的一样），
      // 量出来的就是「这张图占着的」，和镜头扫到了谁无关；真漏了的（换图没释放的）照样留在数里
      warmHook: () => E(() => { const R = EchoWorld._debug().R, H = R.lendBattle && R.lendBattle(), rr = H && H.renderer, cam = R.arenaCam(); if (!rr) return false; window.__wR = rr; if (!rr.__wHook) { const r0 = rr.render; rr.__wHook = true; rr.render = function (sc, c) { if (c === cam) window.__wScene = sc; return r0.call(this, sc, c); }; } return true; }),
      warm: () => E(() => {
        const sc = window.__wScene, rr = window.__wR; if (!sc || !rr) return -1; let n = 0;
        const up = v => { if (v && v.isTexture && !v.isRenderTargetTexture) { rr.initTexture(v); n++; } };
        sc.traverse(o => {
          if (o.isSkinnedMesh && o.skeleton) { if (!o.skeleton.boneTexture) o.skeleton.computeBoneTexture(); up(o.skeleton.boneTexture); }
          (!o.material ? [] : Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { for (const k in m) up(m[k]); if (m.uniforms) for (const k in m.uniforms) up(m.uniforms[k] && m.uniforms[k].value); });
        });
        return n;
      }),
      // 等世界的镜头停下来再看画面：战斗的镜头接手时，世界的镜头从原来的地方三分之一秒里接过去（world3d-battle.js aim() 的 S.hand，按游戏时间算、一帧最多算 0.1 秒），
      // 卡的那几帧接得更久；基地（h8a）接手前镜头离场地 20 多格，接到一半时对手那只还在画面外。替身的 home 镜头是不动的，连着两次读（隔 250 毫秒以上、至少画了 3 帧）镜头不动了就是接完了，最多等 5 秒
      camStill: async () => {
        const rd = () => E(() => { const c = EchoWorld._debug().R.arenaCam(); return { v: c.position.toArray().concat(c.quaternion.toArray(), [c.projectionMatrix.elements[0], c.projectionMatrix.elements[5]]), f: EchoWorld._debug().R.info().render.frame }; });
        let a = await rd(); for (let i = 0; i < 20; i++) { await W(250); await p.waitForFunction(f => EchoWorld._debug().R.info().render.frame >= f + 3, a.f, { timeout: 5000 }).catch(() => {}); const b = await rd(); if (b.v.every((x, k) => Math.abs(x - a.v[k]) < 1e-4)) return true; a = b; }
        return false;
      },
      // 开战以后替身没接上（世界没借出地方、走了老办法）时说清楚是哪样，不往下撞
      why: () => E(() => { const d = EchoWorld._debug(); return { sb: !!window.__sb, world: !!(window.__opts && __opts.world), live: !!d.live, flat: d.live ? d.live.flat : null, bad: d.gl.bad, born: Math.round(d.gl.born), gl: EchoErr.list().filter(q => q.k === 'gl').slice(-3) }; }),
      glErrs: () => E(() => EchoErr.list().filter(q => q.k === 'gl').reduce((n, q) => n + (q.n || 1), 0)),
      go: async id => { await E(id => EchoWorld._debug().goMap(id, 'start'), id); await p.waitForFunction(id => EchoWorld._debug().M.id === id, id); await U.landed(p); await E(() => { const d = EchoWorld._debug(); d.M.npcs.forEach(n => { if (n.role === 'trainer') n.sight = 0; }); }); for (let i = 0; i < 20 && await E(() => !!EchoWorld._debug().dlg); i++) { await p.keyboard.press('Enter'); await W(120); } },
    };
    await U.landed(p); return t;
  }

  if (want('switch')) {
    const t = await open();
    ok(await t.E(() => EchoArena.enabled() === false), '自动化的浏览器里没要求就关着');
    ok(await t.E(() => { window.__echoLive = true; return EchoArena.enabled(); }), '__echoLive = true 打开');
    ok(await t.E(() => { localStorage.setItem('echo-live', 'off'); const r = !EchoArena.enabled(); localStorage.removeItem('echo-live'); return r; }), 'echo-live = off 关得掉');
    await t.E(() => { window.__echoLive = false; }); await t.at(12, 18, 'up'); await t.start('wild', { noWhiteout: true }, { wait: 1e9 }); await t.till(() => !!window.__opts); await t.W(500);
    ok(await t.E(() => !document.body.classList.contains('battle-live') && window.__opts && !__opts.world), '关着：走老办法，MG.battle 没有 world');
    await t.end('win'); await t.till(() => window.__after === 'win' && document.body.classList.contains('scr-world')); ok(await t.E(() => window.__after === 'win' && document.body.classList.contains('scr-world')), '关着：打完照旧回大地图');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  }

  if (want('core')) {
    const t = await open({ q: 'live=1', gfx: 'mid' });
    await t.at(12, 18, 'up'); await U.memStill(t.p);
    const cv = await t.E(() => { const c = document.querySelector('#w-view canvas'); c.__mine = 1; window.__pl0 = [EchoWorld._debug().PL.x, EchoWorld._debug().PL.y]; return 1; }), m0 = await t.mem();
    await t.start('wild', { noWhiteout: true, hab: 'grass' });
    ok(cv && await t.live(), '?live=1：开战那一刻 body 就有 battle-live'); ok(await t.on(), '战斗接上了世界，画起来了');
    const q = await t.E(KEYS => { const H = __H, R = EchoWorld._debug().R, A = R.probe().arena, c = document.querySelector('#w-view canvas'), r = c.getBoundingClientRect();
      const a = H.toWorld({ x: 1.2, y: .4, z: -.7 }), b = { x: (a.x - H.center.x), z: a.z - H.center.z }; let ym = 0; for (let x = -2.6; x <= 2.6; x += .2) for (let z = -2.6; z <= 2.6; z += .2) if (Math.hypot(x, z) <= 2.6) ym = Math.max(ym, Math.abs(H.y(x, z)));
      const lc = H.toLocal(a.x - .5, a.z - .5, a.y);
      return { miss: KEYS.filter(k => H[k] === undefined), mine: !!c.__mine, vis: r.width > 100 && getComputedStyle(document.getElementById('world')).display !== 'none', hud: getComputedStyle(document.querySelector('#world > *:not(.w-view)') || document.body).visibility, rt: Math.abs(lc.x - 1.2) + Math.abs(lc.y - .4) + Math.abs(lc.z + .7), len: Math.hypot(b.x, b.z) / H.s, ym, size: H.size(), cw: c.clientWidth, A, opts: !!__opts.world, hab: __opts.hab, scr: document.body.className, busy: EchoWorld._debug().busy, frames: __sb.draws, sun: H.light.sun[2], sf: H.surface }; }, KEYS);
    ok(!q.miss.length, 'H 里合同写的都有', q.miss); ok(q.mine && q.vis, '还是大地图那张画布，看得见'); ok(q.hud === 'hidden', '大地图的 HUD 藏起来了', q.hud); ok(/scr-battle/.test(q.scr), '在对战画面');
    ok(q.rt < 1e-6 && Math.abs(q.len - Math.hypot(1.2, .7)) < 1e-6, '世界 ⇄ 战斗坐标来回一样', q.rt); ok(q.ym <= .05, '场地中间是平的（离中心 2.6 以内高低不超过 .05）', q.ym);
    ok(q.size.w === q.cw && q.size.h > 100 && q.size.dpr > 0, 'H.size() = 画面大小', q.size); ok(q.sf && q.sf.name && q.sf.dust.length === 2 && q.sf.chunk && q.sun[1] > .1, '地面是什么、扬什么尘、太阳在哪都有', q.sf);
    const f1 = q.frames; ok(await t.till(f => __sb.draws > f, f1), '世界的循环照样每帧画');
    // 深度：场地上同一点，两边算出来的深度值一样
    ok(await t.E(() => { const R = EchoWorld._debug().R, w = R.arenaCam(), b = __sb.cam, v = new THREE.Vector3(); let e = 0; [[0, 0, 0], [1.75, .6, 0], [-3, 1.2, 2], [4, 0, -6]].forEach(p => { v.set(...p).applyMatrix4(b.matrixWorldInverse).applyMatrix4(b.projectionMatrix); const z1 = v.z, x1 = v.x, y1 = v.y, q = __H.toWorld({ x: p[0], y: p[1], z: p[2] }); v.set(q.x, q.y, q.z).applyMatrix4(w.matrixWorldInverse).applyMatrix4(w.projectionMatrix); e = Math.max(e, Math.abs(z1 - v.z) * 50, Math.abs(x1 - v.x), Math.abs(y1 - v.y)); }); return e < .002 || e; }), '两个镜头看同一点：画面上的位置和深度一样');
    ok(await t.till(() => { const p = EchoWorld._debug().R.probe(); return p.arena.k > .5 && EchoWorld._debug().R.hiddenHero() === true; }), '主角在世界里藏起来了（战斗自己画）');
    const pl = await t.E(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); return 1; }); await t.ran(500); ok(pl && await t.E(() => { document.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowDown', bubbles: true })); const d = EchoWorld._debug(); return Math.abs(d.PL.x - __pl0[0]) + Math.abs(d.PL.y - __pl0[1]) < .01; }), '按方向键：地图上的人不动');
    await t.E(() => { __sb.blast('#ff8a3c'); }); await t.p.waitForFunction(() => __sb.fx && __sb.fx.t > .9); const u = await t.E(() => { const U = EchoWorld._debug().R.arenaU(); return { mood: U.uArM.value.w, n: U.uArN.value, s: U.uArS.value[0].w, g: Math.hypot(U.uArG.value.x, U.uArG.value.y) }; });
    ok(u.mood > .1 && u.n > 0 && (u.s > 0 || u.g > 0), '变暗、特效的光、草浪都抄进了着色器', u);
    const m1 = await t.mem(); await t.E(() => { __sb.cut('orbit'); }); await t.ran(600);
    await t.p.screenshot({ path: path.join(__dirname, 'screenshots', 'battle-live-core.png') });
    await t.end('win'); ok(await t.E(() => document.body.classList.contains('scr-world')), '收摊：画面马上回到大地图'); ok(await t.E(() => window.__after === null), '镜头还在往回飞：后面的剧情先等着');
    ok(await t.done() && await t.E(() => __after === 'win' && !EchoWorld._debug().busy && !EchoWorld._debug().live && !EchoWorld._debug().R.probe().arena), '飞回来以后：after(win)、能动了、场地收掉了');
    const m2 = await t.mem(); ok(m1.prog - m0.prog <= 8 && m2.prog <= m1.prog, '世界的材质没有重新编译（着色器 ' + m0.prog + ' → ' + m1.prog + ' → ' + m2.prog + '，多的是替身自己的）', [m0, m1, m2]);
    ok(await t.E(() => { const c = EchoWorld._debug().R.arenaCam(); return Math.abs(c.near - .25) < 1e-6 && Math.abs(c.projectionMatrix.elements[8]) < 1e-9 && !EchoWorld._debug().R.hiddenHero(); }), '镜头的投影还原了，主角回来了');
    const y0 = await t.E(() => EchoWorld._debug().PL.y); await t.p.keyboard.down('ArrowDown'); const went = await t.till(y => EchoWorld._debug().PL.y !== y, y0); await t.p.keyboard.up('ArrowDown'); ok(went, '打完能接着走');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  }

  if (want('flow')) {
    const t = await open({ q: 'live=1' });
    await t.go('r0');
    await t.E(() => { const d = EchoWorld._debug(), n = d.M.npcs.find(n => n.role === 'trainer'), s = [[0, 1], [0, -1], [1, 0], [-1, 0]].find(q => EchoMaps.WALK.includes(d.M.grid[n.y + q[1]][n.x + q[0]])); d.PL.x = d.PL.fx = n.x + s[0]; d.PL.y = d.PL.fy = n.y + s[1]; });
    await t.start('trainer', { npc: 1, noWhiteout: true }); ok(await t.on(), '训练师：在原地打');
    ok(await t.E(() => { const a = __H.at; return a.foe && a.me && Math.abs(Math.hypot(a.foe.x - a.me.x, a.foe.z - a.me.z) * __H.s - 1) < .3 && a.foe.x > a.me.x; }), '训练师站在哪交给战斗了，在对手那一边', await t.E(() => [__H.at, __H.s, EchoWorld._debug().live.req]));
    await t.end('lose'); ok(await t.done() && await t.E(() => __after === 'lose' && EchoWorld._debug().M.id === 'r0'), '剧情里打输（noWhiteout）：after(lose)，不回休息站');
    await t.at(6, 26, 'up'); await t.start('wild', {}); await t.on(); await t.end('lose'); await t.p.waitForFunction(() => !document.body.classList.contains('battle-live') && EchoWorld._debug().M.kind === 'inside' && EchoWorld._debug().dlg, null, { timeout: 20000 }).catch(() => {});
    ok(await t.E(() => EchoWorld._debug().M.kind === 'inside' && !!EchoWorld._debug().dlg && __after === null), '平常打输：回休息站，after 不叫');
    for (let i = 0; i < 20 && await t.E(() => !!EchoWorld._debug().dlg); i++) { await t.p.keyboard.press('Enter'); await t.W(120); }
    await t.start('wild', { noWhiteout: true }, { wait: 1e9 }); await t.till(() => !!window.__opts && (!window.__opts.world || (window.__sb && __sb.draws > 1))); const inn = await t.E(() => ({ live: document.body.classList.contains('battle-live'), w: !!(window.__opts && __opts.world), can: !!EchoWorld._debug().R.battle({ x: 4, y: 4, dir: [0, -1] }) }));
    ok(inn.live === inn.w, '屋里：渲染器会在原地打就打，不会就走老办法（这里 ' + (inn.live ? '会' : '不会') + '）', inn); await t.end('win'); await t.done();
    // 水上
    await t.go('r0'); await t.go('t0'); await t.at(14, 23, 'left'); await t.start('wild', { noWhiteout: true, hab: 'water' }); ok(await t.on(), '钓鱼 / 水上：打得起来');
    ok(await t.E(() => typeof __H.water === 'boolean' && (!__H.water || __H.surface.name === 'water') && Math.abs(__H.y(1.75, 0)) < .05), '水上：地面 = 水面'); await t.end('win'); await t.done();
    // 没开成
    ok(await t.E(async () => { const MG = MonsterGame, f = MG.battle; MG.battle = () => false; window.__after = null; EchoWorld._debug().battle('wild', { after: r => { window.__after = r; } }); await new Promise(r => setTimeout(r, 200)); MG.battle = f; return __after === 'none' && !document.body.classList.contains('battle-live') && !EchoWorld._debug().busy; }), '没开成（MG.battle 返回 false）：马上收掉，after(none)');
    // 打到一半回首页
    await t.start('wild', { noWhiteout: true }); await t.on(); await t.E(() => { __sb.dispose(); EchoWorld._debug().E.goHome(); }); await t.till(() => !document.body.classList.contains('battle-live'));
    ok(await t.E(() => !document.body.classList.contains('battle-live')), '打到一半回首页：battle-live 拿掉了'); await t.p.click('[data-act=wEnter]'); await t.till(() => document.body.classList.contains('scr-world')); await U.landed(t.p);
    ok(await t.E(() => { const d = EchoWorld._debug(); return !d.busy && !d.live && !d.R.probe().arena; }), '再进大地图：一切照常');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  }

  if (want('turn')) {
    const t = await open({ q: 'live=1', gfx: 'mid' }); await t.at(12, 18, 'up');
    // 固定在自动画质的最小一档，转屏时两个镜头都要对齐，界面和截图仍然满屏。
    await t.E(() => { Object.assign(EchoGame.S.settings, { gfx: 'auto', gfxAuto: 'mid' }); EchoArena.PACE.i = 2; });
    await t.start('wild', { noWhiteout: true }); await t.on();
    await t.p.setViewportSize({ width: 640, height: 300 }); await t.ran(1500); await t.still(12);
    const a = await t.E(() => { const c = document.querySelector('#w-view canvas'), z = __H.size(), w = EchoWorld._debug().R.arenaCam(); return { z, cw: c.clientWidth, ch: c.clientHeight, asp: w.projectionMatrix.elements[5] / w.projectionMatrix.elements[0], cam: __sb.cam.aspect, live: document.body.classList.contains('battle-live') }; });
    ok(a.live && a.z.w === a.cw && Math.abs(a.asp - 640 / 300) < .05 && Math.abs(a.cam - a.asp) < .01, '打到一半转屏：画布、H.size()、两个镜头都跟上', a);
    ok(await t.E(() => Math.abs(__H.size().dpr - .7) < .002 && EchoArena.last.k === .7 && __H.renderer.domElement.width === 640), 'battle scaled, canvas full size', a);
    await t.p.screenshot({ path: path.join(__dirname, 'screenshots', 'battle-live-land.png') });
    await t.p.setViewportSize({ width: 300, height: 560 }); await t.ran(600); await t.end('win'); ok(await t.done(), '转回来，照样收得了摊');
    ok(await t.till(() => __H.size().dpr === 1), 'full resolution restored');
    await t.E(() => { EchoGame.S.settings.gfx = 'mid'; });
    // 画面丢了
    ok(await t.proven(), '弄丢之前：这个渲染器画满 60 帧、撑满 8 秒');
    await t.start('wild', { noWhiteout: true }); await t.on(); await t.E(() => { window.__H0 = __H; const R = EchoWorld._debug().R; window.__R0 = R; const c = document.querySelector('#w-view canvas'), gl = c.getContext('webgl2'); gl.getExtension('WEBGL_lose_context').loseContext(); });
    await t.p.waitForFunction(() => window.__H && __H !== __H0 && window.__sb && __sb.draws > 2, null, { timeout: 40000 }).catch(() => {});
    ok(await t.E(() => !!__H && __H !== __H0 && __sb.draws > 2 && document.body.classList.contains('battle-live')), '画面丢了：重建以后接着打（MonsterGame.rehost 拿到新的 H）');
    ok(await t.E(() => !!__H && __H.center.x === __H0.center.x && __H.yaw === __H0.yaw && JSON.stringify(__H.at) === JSON.stringify(__H0.at)), '还在原来的地方打'); await t.end('win'); ok(await t.done(), '重建以后收得了摊');
    // 收摊、镜头正往回飞的时候画面坏了、整个重建：新画面不能再借一份战场（借了没人收，镜头会一直绕着打过的地方转、不跟主角）。
    // 真的丢画面要等 2.5 秒才重建，赶不赶得上往回飞看机器快慢；这里让它「画不出来」（GL.bad，和丢了画面走同一个 rebuildGL → liveRehost），下一帧就重建，正好落在往回飞的时候
    await t.start('wild', { noWhiteout: true }); await t.on(); await t.end('win');
    const fly = await t.p.waitForFunction(() => { const L = EchoWorld._debug().live; return !!(L && L.ending); }, null, { timeout: 10000 }).then(() => true, () => false);
    await t.E(() => { window.__R1 = EchoWorld._debug().R; EchoWorld._debug().gl.bad = 'draw'; });
    await t.p.waitForFunction(() => EchoWorld._debug().R !== __R1, null, { timeout: 30000 }).catch(() => {});
    const mid = await t.E(() => ({ re: EchoWorld._debug().R !== __R1, live: !!EchoWorld._debug().live }));
    ok(fly && mid.re && await t.done(), '往回飞的时候画面重建：照样收得了摊', { fly, mid }); await t.ran(1500);
    { const q = await t.E(() => { const d = EchoWorld._debug(), r = d.R.probe(); return { live: !!d.live, arena: r.arena ? r.arena.phase : null, bl: document.body.classList.contains('battle-live') }; });
      ok(!q.live && !q.arena && !q.bl, '重建以后：没有留下没人收的战场，镜头回去跟着主角', q); }
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  }

  if (want('leak')) {
    const t = await open({ q: 'live=1', gfx: 'mid' }); await t.at(12, 18, 'up'); const rec = [], e0 = await t.glErrs(), b0 = await t.why();
    for (let i = 0; i < 15; i++) {
      await t.start('wild', { noWhiteout: true });
      if (!await t.on()) { ok(false, '连打第 ' + (i + 1) + ' 场：在原地打起来了', await t.why()); break; }
      if (i % 3 === 0) { await t.E(() => __sb.blast('#66aaff')); await t.ran(500); }
      await t.end('win'); await t.done(); rec.push(await t.memIdle());
    }
    // 收摊以后世界不能再去读已经收掉的场地（以前场地的 k 不归零，地上有道具的地图每一帧都抛异常，连着 3 帧整个渲染器重建：贴图数掉下去又涨回来，下一场还可能开不出来）
    { const e1 = await t.glErrs(), b1 = await t.why(); ok(e1 === e0 && b1.born === b0.born, '连打 15 场：大地图没有一帧画不出来、渲染器没重建过', { e0, e1, b0, b1 }); }
    // 头几场人物和怪兽的模型还在陆续下载，从第 5 场起看 10 场
    ok(rec.length === 15 && rec[14].geo <= rec[4].geo && rec[14].tex <= rec[4].tex && rec[14].prog <= rec[4].prog, '连打 10 场：几何体 / 贴图 / 着色器不涨（' + JSON.stringify(rec[4]) + ' → ' + JSON.stringify(rec[14]) + '）', rec);
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  }

  if (want('indoor')) {
    const t = await open({ q: 'live=1', gfx: 'mid' });
    const U0 = () => t.E(() => { const U = EchoWorld._debug().R.arenaU(), P = EchoWorld._debug().R.probe(); return { btl: U.uBtl.value, wp: U.uWp.value.toArray(), fog: U.uFogP.value.toArray().map(v => +v.toFixed(2)), fc: U.uFogC.value.getHexString(), gates: P.gates, hemi: +P.light.hemi.toFixed(3) }; });
    // 收摊以后量「还原了没有」之前先等雾停下来：洞里（m.dark）的雾是慢慢收回去的，和开关提灯同一个缓动（world3d-in.js DARK 那一行：还差的那一截每秒剩 e^-3 ≈ 5%，一帧最多按 0.1 秒算），
    // 收摊后 300 毫秒读到的是半路上（软件渲染慢的时候 3.92 / 8.02，离 3.6 / 7.4 正好都还差 6%），再等两三秒一定落回 3.6 / 7.4。
    // 连着两次读（隔 250 毫秒以上、至少画了 3 帧）差不到 0.005 才算停了，最多等 8 秒；比的门槛不变
    const U0still = async () => {
      const rd = () => t.E(() => ({ f: EchoWorld._debug().R.arenaU().uFogP.value.toArray(), n: EchoWorld._debug().R.info().render.frame }));
      let a = await rd(); for (let i = 0; i < 32; i++) { await t.W(250); await t.p.waitForFunction(f => EchoWorld._debug().R.info().render.frame >= f + 3, a.n, { timeout: 5000 }).catch(() => {}); const b = await rd(); if (b.f.every((v, k) => Math.abs(v - a.f[k]) < .005)) break; a = b; }
      return U0();
    };
    // 岛主：站在他面前开战；别的：挑一块空地
    const begin = kind => t.E(kind => { window.__after = null; __fakeBattle({ calm: true }); const d = EchoWorld._debug(), M = d.M, W = EchoMaps.WALK, at = (x, y) => (M.grid[y] || [])[x] || '#', f = M.npcs.find(n => n.role === (kind === 'leader' ? 'leader' : 'trainer')); let x, y, dir = 'up', foe = null;
      if (kind !== 'wild' && f) { const q = [[0, 1], [1, 0], [-1, 0], [0, -1]].find(q => W.includes(at(f.x + q[0], f.y + q[1]))); x = f.x + q[0]; y = f.y + q[1]; dir = q[1] === 1 ? 'up' : q[1] === -1 ? 'down' : q[0] === 1 ? 'left' : 'right'; foe = f; }
      else { const c = []; M.grid.forEach((r, j) => [...r].forEach((ch, i) => { if (M.kind === 'under' ? ch === ',' : '_.:'.includes(ch)) c.push([i, j]); })); c.sort((a, b) => Math.hypot(a[0] - M.W / 2, a[1] - M.H / 2) - Math.hypot(b[0] - M.W / 2, b[1] - M.H / 2)); [x, y] = c[0]; }
      const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]; Object.assign(d.PL, { x, y, fx: x, fy: y, dir, moving: false }); Object.assign(d.FL, { x: x - D[0], y: y - D[1], fx: x - D[0], fy: y - D[1] });
      d.battle(foe ? kind : 'wild', { noWhiteout: true, foe: foe || undefined, hab: M.kind === 'under' ? 'water' : 'cave', after: r => { window.__after = r; } }); return !!foe; }, kind);
    for (const [name, id, kind, surf] of [['挑战馆的岛主', 'i0G', 'leader'], ['后墙贴着岛主的挑战馆', 'i7G', 'leader'], ['黑漆漆的洞穴', 'c0', 'wild', 'rock'], ['海底', 'u7', 'wild', 'seabed'], ['小房子', 'i0H', 'wild'], ['基地', 'h8a', 'trainer'], ['冠军赛的擂台', 'i121', 'wild']]) {
      await t.go(id); const u0 = await U0still(), m0 = await t.mem(), foe = await begin(kind);
      if (!ok(await t.on(), name + '（' + id + '）：在原地打起来了')) continue;
      await t.ran(900); await t.camStill();
      const q = await t.E(KEYS => { const H = __H, M = EchoWorld._debug().M, R = EchoWorld._debug().R, bad = [], at = (x, z) => (M.grid[Math.floor(z)] || [])[Math.floor(x)] || 'X'; for (const s of [-1.75, 1.75]) for (const [a, b] of [[0, 0], [.4, 0], [-.4, 0]]) { const p = H.toWorld({ x: s + a, y: 0, z: b }), c = at(p.x, p.z); if ('XWRLO|Znbrk'.includes(c)) bad.push(s + c); }
        let ym = 0; for (let x = -2.4; x <= 2.4; x += .3) for (let z = -1; z <= 1; z += .25) ym = Math.max(ym, Math.abs(H.y(x, z))); const a = H.toWorld({ x: 1.2, y: .4, z: -.7 }), lc = H.toLocal(a.x - .5, a.z - .5, a.y), r = H.rect, v = new THREE.Vector3(), c = R.arenaCam(), see = [-1.75, 1.75].map(x => { const p = H.toWorld({ x, y: .7, z: 0 }); v.set(p.x, p.y, p.z).project(c); return Math.abs(v.x) < 1 && Math.abs(v.y) < 1; });
        return { miss: KEYS.filter(k => H[k] === undefined), bad, ym, rt: Math.abs(lc.x - 1.2) + Math.abs(lc.z + .7), surf: H.surface.name, foe: H.at.foe, me: H.at.me, r, cam0: H.cam0, see, low: H.lowCam, high: H.highCam, rim: H.light.rim, hid: R.hiddenHero(), in: [__sb.cam.position.x > r.x0, __sb.cam.position.x < r.x1, __sb.cam.position.z > r.z0, __sb.cam.position.z < r.z1].every(Boolean) }; }, KEYS);
      ok(!q.miss.length && q.rt < 1e-6 && q.ym < .05 && !q.bad.length, '  H 齐了、坐标来回一样、地是平的、脚下没有墙和机关', q);
      ok(q.see[0] && q.see[1] && q.in && q.hid && q.high > q.low, '  两只都在画面里，镜头在 H.rect 里面', q); if (surf) ok(q.surf === surf, '  地面是 ' + surf, q.surf);
      if (foe) ok(q.foe && q.me && q.foe.x > q.me.x, '  对手的主人在他那一边', [q.foe, q.me]);
      await t.till(() => EchoWorld._debug().R.arenaU().uBtl.value > .9, null, 20000);   // 机器忙的时候场地开得慢一点
      const u1 = await U0(), rm = id[0] === 'i', hall = id.endsWith('G'); ok(u1.btl > .9 && (!hall || u1.wp.some(v => v > .3)) && (rm || u1.wp.every(v => v === 0)), hall ? '  贴着场地的墙往外退了' : rm ? '  场地的光打开了' : '  不是屋子：墙不退', u1);
      ok(JSON.stringify(u1.gates) === JSON.stringify(u0.gates), '  机关门没动', [u0.gates, u1.gates]);
      await t.E(() => __sb.blast('#ffd27a')); await t.ran(350); await t.p.screenshot({ path: path.join(__dirname, 'screenshots', 'battle-live-in-' + id + '.png') });
      const m1 = await t.mem(); ok(m1.prog - m0.prog <= 8, '  世界的材质没有重新编译（' + m0.prog + ' → ' + m1.prog + '，多的是替身的）'); await t.E(() => __sb.cut('orbit')); await t.ran(400);
      await t.end('win'); ok(await t.done() && await t.E(() => __after === 'win' && !EchoWorld._debug().R.hiddenHero()), '  收得了摊，主角回来了');
      const u2 = await U0still(); ok(u2.btl === 0 && u2.wp.every(v => v === 0) && u2.fc === u0.fc && Math.abs(u2.hemi - u0.hemi) < .002 && u2.fog.every((v, i) => Math.abs(v - u0.fog[i]) < (id === 'c0' ? .6 : .02)), '  墙、雾、灯、底色都还原了', [u0, u2]);
    }
    // 窄走廊尽头（基地门口）：附近放不下，沿着路往前挪几步再找；主角还是从自己站的地方走过去
    await t.go('h8a'); await t.at(17, 17, 'up'); await t.ran(300); await t.start('wild', { noWhiteout: true, hab: 'cave' });
    ok(await t.on() && await t.E(() => { const p = __H.toLocal(17, 17), a = __H.at.me; return Math.abs(p.x - a.x) < .01 && Math.abs(p.z - a.z) < .01 && Math.hypot(a.x, a.z) > 4; }), '窄走廊尽头：也在原地打，主角从自己站的地方走过去', await t.E(() => window.__H && __H.at)); await t.end('win'); ok(await t.done() && await t.E(() => EchoWorld._debug().PL.x === 17 && EchoWorld._debug().PL.y === 17), '收得了摊，主角没挪地方');
    // 来回换图、连打：不涨
    // 量之前把这张图的贴图都先传上去（见 open() 里的 warm）：不然站在镜头边上的人这一趟画没画到，贴图数会差一张
    await t.warmHook();
    const rec = []; for (let i = 0; i < 12; i++) { await t.go(i % 2 ? 'c0' : 'i0G'); await begin(i % 2 ? 'wild' : 'leader'); if (!await t.on()) { ok(false, '来回第 ' + (i + 1) + ' 场：在原地打起来了', await t.why()); break; } await t.ran(200); await t.end('win'); await t.done(); if (i % 2) rec.push(await t.memIdle(true)); }
    ok(rec.length === 6 && rec[5].geo <= rec[2].geo && rec[5].tex <= rec[2].tex && rec[5].prog <= rec[2].prog, '挑战馆、洞穴来回各打 6 场：几何体 / 贴图 / 着色器不涨（' + JSON.stringify(rec[2]) + ' → ' + JSON.stringify(rec[5]) + '）', rec);
    // 打到一半画面丢了
    await t.go('i0G'); await begin('leader'); await t.on(); await t.E(() => { window.__H0 = __H; const c = EchoWorld._debug().R.canvas || document.querySelector('#w-view canvas'); (c.getContext('webgl2') || c.getContext('webgl')).getExtension('WEBGL_lose_context').loseContext(); });
    await t.p.waitForFunction(() => window.__H && __H !== __H0 && window.__sb && __sb.draws > 2, null, { timeout: 40000 }).catch(() => {}); ok(await t.E(() => __H !== __H0 && __sb.draws > 2 && __H.center.x === __H0.center.x && __H.yaw === __H0.yaw && EchoWorld._debug().R.arenaU().uBtl.value > .5), '屋里打到一半画面丢了：重建以后在原来的地方接着打'); await t.end('win'); ok(await t.done(), '重建以后收得了摊');
    ok(!t.errs.length, '屋里：没有报错', t.errs); await t.ctx.close();
    const z = await open({ q: 'live=1', gfx: 'low', calm: true }); await z.go('i0H'); await z.start('wild', { noWhiteout: true }); ok(await z.on() && await z.E(() => __H.tier === 'low'), '屋里 + 省电档 + 减少动态：打得起来'); await z.ran(500); await z.end('win'); ok(await z.done() && !z.errs.length, '收得了摊，没有报错', z.errs); await z.ctx.close();
  }

  if (want('tiers')) {
    let t = await open({ q: 'live=1', gfx: 'low', calm: true }); await t.at(12, 18, 'up'); await t.start('wild', { noWhiteout: true }); ok(await t.on() && await t.E(() => __H.tier === 'low'), '省电档 + 减少动态：打得起来'); await t.E(() => __sb.blast('#ff8a3c')); await t.ran(1500); await t.end('win'); ok(await t.done() && !t.errs.length, '省电档：收得了摊，没有报错', t.errs); await t.ctx.close();
    t = await open({ q: 'live=1', gfx: '2d' }); await t.start('wild', { noWhiteout: true }, { wait: 1e9 }); await t.till(() => !!window.__opts); await t.W(500); ok(await t.E(() => EchoWorld._debug().R.kind === '2d' && !document.body.classList.contains('battle-live') && __opts && !__opts.world), '2D 流畅模式：走老办法'); await t.end('win'); await t.till(() => window.__after === 'win'); ok(await t.E(() => __after === 'win') && !t.errs.length, '2D：打完照旧', t.errs); await t.ctx.close();
    t = await open({ q: 'live=1&look=std', look: '', gfx: 'low' }); await t.start('wild', { noWhiteout: true }, { wait: 1e9 }); await t.till(() => !!window.__opts); await t.W(500); ok(await t.E(() => !document.body.classList.contains('battle-live') && __opts && !__opts.world), '经典 3D：走老办法'); await t.end('win'); await t.till(() => window.__after === 'win'); await t.W(400); ok(!t.errs.length, '经典 3D：没有报错', t.errs); await t.ctx.close();
    t = await open({ q: 'live=1', gfx: 'low', file: true }); await t.at(12, 18, 'up'); await t.start('wild', { noWhiteout: true }); ok(await t.on(), 'file:// 打开：打得起来（怪兽用顶替的）'); await t.end('win'); ok(await t.done() && !t.errs.length, 'file://：没有报错', t.errs); await t.ctx.close();
  }

  if (want('real')) {
    // 游戏自己的对战（不管 monsters.js 认不认识 opts.world）
    const t = await open({ q: 'live=1', gfx: 'low' }); await t.at(12, 18, 'up'); await t.start('wild', {}, false); await t.p.waitForSelector('#battle .b-panel button', { timeout: 40000 }).catch(() => {});
    ok(await t.E(() => document.body.classList.contains('battle-live') && document.body.classList.contains('scr-battle') && document.querySelectorAll('#battle .b-panel button').length > 0), '游戏自己的对战：在原地开起来了，招式按钮出来了');
    ok(!t.errs.length, '没有报错', t.errs); await t.ctx.close();
  }

  await br.close(); s.close();
  console.log(fails ? '\n' + fails + ' 项没过' : '\n全部通过'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
