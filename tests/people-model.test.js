// 现成的 3D 人物模型（people3d.js 读 assets/people3d/<id>.glb；代码搭的小人归 tests/people3d.test.js 管）：
//   · 文件：index.json 里写的每个人都有 .glb（读得出 glTF 头）、assets/people2d/<id>.webp 站姿图、<id>_p.webp 头像；
//     people.js 里每个造型（LOOKS / VILLAGERS / TRAINERS）用 modelOf() 都落在 MODELS 里；没写 id 的造型挑最像的，不会挑到主角这些有名字的（HERO）
//   · 一个模型读得进来：有身体网格、顶点没有坏数、比空场景多画不超过 2 个 draw call、三角形有上限（老做法的 9000；第三版细的 45000，另有一份粗的 ≤ 12000）、真的画得出东西；15 根骨头齐全、身高合理
//   · 动作：平常 / 走 / 跑 / 骑车 / 踏浪 / 跳 / 说话 / 挥手 每个姿势算得出、没有 NaN、和站着不一样；材质工厂给的材质真的用上
//   · 走路：按 speed 走，踩在地上的脚不滑、不陷进地里
//   · 某个模型读不到（404）或文件是坏的：退回代码搭的小人，不报错、能动、能 dispose
//   · 搭了放、放了搭几轮，release() 以后显存里的几何体、贴图回到开始的数
// 还没有模型的人（别人正在生成）只数一下、不算失败；NEED_ALL = true 才算失败。
// 运行：node tests/people-model.test.js（自己起一个本机小网站，用一张空白页加载 three / people / people3d；无头浏览器用软件渲染）
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const NEED_ALL = true;   // true：MODELS 里每个人都必须有模型、站姿图和头像图
const ROOT = path.join(__dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', png: 'image/png', webp: 'image/webp' };
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { const file = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!file.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(file, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(file).slice(1)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); }); }).listen(0, '127.0.0.1', () => res({ s, base: 'http://127.0.0.1:' + s.address().port })); });
const opts = { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] };
if (process.env.CHROMIUM_PATH) opts.executablePath = process.env.CHROMIUM_PATH;
let fails = 0;
const check = (ok, what) => { console.log((ok ? '✓ ' : '✗ ') + what); if (!ok) fails++; return ok; };
const TRIS_MAX = 9000, TRIS_HD = 30000, TRIS_LO = 9000;
const HERO = ['boy', 'girl', 'leo', 'mia', 'prof', 'whisper', 'rumble', 'mute', 'champion', 'polly'];   // 和 people.js 里的 HERO 一样：别人不许长成他们
const BONES15 = ['hips', 'chest', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'];
// 空白页：只加载 three、people.js、people3d.js（ECHO_BASE 写在 people3d.js 之前，它一加载就去读索引）
const BLANK = '<!doctype html><meta charset="utf-8"><title>blank</title><canvas id="gl" width="128" height="128"></canvas><script src="/vendor/three.min.js"></script><script src="/people.js"></script><script>window.ECHO_BASE = "/";</script><script src="/people3d.js"></script>';
const blank = async (ctx, base, errs, tag) => {
  const p = await ctx.newPage(); p.setDefaultTimeout(90000);
  p.on('pageerror', e => { errs.push(tag + e.message); console.log('  [err]', e.message.slice(0, 300)); });
  await p.route(base + '/__blank.html', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: BLANK }));
  await p.goto(base + '/__blank.html');
  await p.waitForFunction(() => window.THREE && window.EchoPeople && window.EchoPeople3D);
  return p;
};

(async () => {
  const { s, base } = await serve();
  const b = await chromium.launch(opts);
  const ctx = await b.newContext({ viewport: { width: 400, height: 400 } }), errs = [];
  const p = await blank(ctx, base, errs, '');
  const E = (fn, a) => p.evaluate(fn, a);

  // ---------- 1. 文件 ----------
  const idxFile = path.join(ROOT, 'assets/people3d/index.json'), idx = JSON.parse(fs.readFileSync(idxFile, 'utf8')), have = Object.keys(idx.people || {});
  const A3 = id => path.join(ROOT, 'assets/people3d', id + '.glb'), A2 = (id, f) => path.join(ROOT, 'assets/people2d', id + (f ? '_p' : '') + '.webp');
  const size = f => { try { return fs.statSync(f).size; } catch (e) { return 0; } };
  const glbOk = id => { try { const fd = fs.openSync(A3(id), 'r'), h = Buffer.alloc(4); fs.readSync(fd, h, 0, 4, 0); fs.closeSync(fd); return h.toString('latin1') === 'glTF' && size(A3(id)) > 20000; } catch (e) { return false; } };
  const webpOk = f => { try { const fd = fs.openSync(f, 'r'), h = Buffer.alloc(12); fs.readSync(fd, h, 0, 12, 0); fs.closeSync(fd); return h.toString('latin1', 0, 4) === 'RIFF' && h.toString('latin1', 8, 12) === 'WEBP' && size(f) > 500; } catch (e) { return false; } };
  check(have.length > 0 && have.every(id => idx.people[id] && idx.people[id].h > .8 && idx.people[id].h < 1.7), 'index.json 里有 ' + have.length + ' 个人，每个都写了合理的身高 h');
  const noGlb = have.filter(id => !glbOk(id)), noStand = have.filter(id => !webpOk(A2(id))), noHead = have.filter(id => !webpOk(A2(id, true)));
  check(!noGlb.length, '索引里的每个人都有 .glb（glTF 文件头对、不是空文件）' + (noGlb.length ? '：缺 ' + noGlb.join(' ') : ''));
  check(!noStand.length, '每个人都有 assets/people2d/<id>.webp 站姿图' + (noStand.length ? '：缺 ' + noStand.join(' ') : ''));
  check(!noHead.length, '每个人都有 assets/people2d/<id>_p.webp 头像' + (noHead.length ? '：缺 ' + noHead.join(' ') : ''));
  const stray = fs.readdirSync(path.join(ROOT, 'assets/people3d')).filter(f => /\.glb$/.test(f)).map(f => f.slice(0, -4)).filter(id => !idx.people[id]);
  if (stray.length) console.log('  （提示：有 .glb 但索引里没写：' + stray.join(' ') + '，可能正在生成）');

  // ---------- 2. 造型 → 模型 ----------
  const lk = await E(h => {
    const PP = EchoPeople, all = [];
    Object.keys(PP.LOOKS).forEach(k => all.push(['LOOKS.' + k, PP.LOOKS[k]]));
    PP.VILLAGERS.forEach(v => all.push(['VILLAGERS.' + v[0], v[2]]));
    PP.TRAINERS.forEach((t, i) => all.push(['TRAINERS.' + i, t[1]]));
    const noId = [], bad = [], hero = [], selfBad = [];
    all.forEach(([name, L]) => {
      const id = PP.modelOf(L);
      if (!id || !PP.MODELS[id]) bad.push(name + '→' + id);
      if (L.id && PP.MODELS[L.id] && id !== L.id) selfBad.push(name + '→' + id);
      // 去掉 id、换几套颜色：挑最像的，不能挑到主角这些
      [{}, { hair: '#ff00ff' }, { shirt: '#00ffff', hat: 'cap', hatC: '#123456' }, { skirt: true, style: 'long' }, { glasses: true, style: 'bald' }].forEach(o => {
        const c = Object.assign({}, L, o); delete c.id; const m = PP.modelOf(c);
        if (!PP.MODELS[m]) noId.push(name + '→' + m); else if (h.includes(m)) hero.push(name + '→' + m);
      });
    });
    return { n: all.length, bad, noId, hero, selfBad, models: Object.keys(PP.MODELS), ids: Array.from(new Set(all.map(([, L]) => PP.modelOf(L)))) };
  }, HERO);
  check(lk.n >= 60 && !lk.bad.length && !lk.selfBad.length, lk.n + ' 个造型（LOOKS / VILLAGERS / TRAINERS）modelOf() 都落在 MODELS 里，自己写了 id 的就是自己' + (lk.bad.concat(lk.selfBad).length ? '：' + lk.bad.concat(lk.selfBad).slice(0, 5).join(' | ') : ''));
  check(!lk.noId.length && !lk.hero.length, '没写 id 的造型（去掉 id、换发色衣服帽子 5 种）挑到的人都在 MODELS 里，一个也不是主角、对手这些有名字的（HERO）' + (lk.hero.concat(lk.noId).length ? '：' + lk.hero.concat(lk.noId).slice(0, 5).join(' | ') : ''));
  const missing = lk.models.filter(id => !idx.people[id]), miss2d = lk.models.filter(id => !webpOk(A2(id)) || !webpOk(A2(id, true)));
  console.log('  MODELS 一共 ' + lk.models.length + ' 个，已有模型 ' + (lk.models.length - missing.length) + ' 个，还没有模型 ' + missing.length + ' 个' + (missing.length ? '：' + missing.join(' ') : '') + (miss2d.length ? '；缺 2D 图的 ' + miss2d.length + ' 个：' + miss2d.join(' ') : ''));
  if (NEED_ALL) check(!missing.length && !miss2d.length, 'NEED_ALL：MODELS 里每个人都有模型、站姿图和头像');
  const unreach = have.filter(id => !lk.models.includes(id));
  if (unreach.length) console.log('  （提示：索引里有、MODELS 里没有的：' + unreach.join(' ') + '）');
  const modelIds = have.filter(id => lk.models.includes(id) && glbOk(id));   // 下面测这些

  // ---------- 3. 一个模型读得进来 ----------
  await E(() => {
    const T = THREE, R = new T.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, preserveDrawingBuffer: true }), N = 128;
    R.setPixelRatio(1); R.setSize(N, N, false);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(14, 1, .1, 100), sun = new T.DirectionalLight(0xfff0d0, Math.PI * .5);
    sun.position.set(-7, 13.6, 12.8); scene.add(new T.HemisphereLight(0xcfe0ff, 0xd9cfae, Math.PI * .56), sun);
    const gl = R.getContext(), buf = new Uint8Array(N * N * 4);
    const render = () => { R.info.reset(); R.setViewport(0, 0, N, N); R.setClearColor(0x00ff00, 1); R.clear(); R.render(scene, cam); gl.readPixels(0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, buf); return { calls: R.info.render.calls, tris: R.info.render.triangles }; };
    const shown = () => { let n = 0; for (let i = 0; i < buf.length; i += 4) if (!(buf[i] < 8 && buf[i + 1] > 247 && buf[i + 2] < 8)) n++; return n; };
    const mem = () => ({ geo: R.info.memory.geometries, tex: R.info.memory.textures });
    const fin = a => { if (!a) return 0; let bad = 0; for (let i = 0; i < a.array.length; i++) if (!isFinite(a.array[i])) bad++; return bad; };
    const run = (inst, sec, fn) => { for (let t = 0; t < sec - 1e-9; t += 1 / 60) { inst.tick(1 / 60); if (fn) fn(); } };
    const lookOf = id => EchoPeople.MODELS[id], P3 = EchoPeople3D;
    window.TT = { T, R, scene, cam, render, shown, mem, fin, run, lookOf, P3, buf };
  });
  const emptyCalls = await E(() => { TT.R.info.reset(); return TT.render().calls; });
  const load = await E(async ({ ids, tmax }) => {
    const { T, scene, cam, render, shown, fin, lookOf, P3 } = TT, rows = [];
    for (const id of ids) {
      const t0 = performance.now(), inst = P3.create(lookOf(id));
      if (!inst) { rows.push({ id, fail: 'create 给了 null' }); continue; }
      const early = inst.body === null;
      await inst.ready;
      const r = { id, early, ms: performance.now() - t0, model: inst.model === true, hasBody: !!(inst.body && inst.body.isSkinnedMesh && inst.body.geometry), tris: inst.tris, h: inst.height,
        line: !!(inst.line && inst.line.isSkinnedMesh && inst.line.geometry === (inst.body && inst.body.geometry)) };
      if (r.hasBody) {
        const g = inst.body.geometry, pos = g.attributes.position;
        r.verts = pos.count; r.bad = fin(pos) + fin(g.attributes.normal) + fin(g.attributes.uv) + fin(g.attributes.skinWeight);
        r.map = !!(inst.body.material && inst.body.material.map);
        scene.add(inst.root); inst.set({ yaw: 0, snap: true, moving: false, state: '' });
        const hh = inst.height, d = hh * .56 / Math.tan(cam.fov * Math.PI / 360) * 1.1; cam.position.set(0, hh * .5, d); cam.lookAt(0, hh * .5, 0); cam.updateProjectionMatrix();
        inst.tick(.016); inst.root.updateMatrixWorld(true);
        const c = render(); r.calls = c.calls; r.drawn = c.tris; r.shown = shown();
        scene.remove(inst.root);
      }
      inst.dispose(); rows.push(r);
    }
    return rows;
  }, { ids: modelIds });
  const okRows = load.filter(r => !r.fail);
  check(modelIds.length > 0 && okRows.length === modelIds.length && okRows.every(r => r.model && r.hasBody && r.map), modelIds.length + ' 个模型都读得进来（走模型、不是退回代码搭的；有蒙皮网格和贴图）' + load.filter(r => r.fail || !r.model || !r.hasBody || !r.map).map(r => ' ' + r.id + (r.fail ? ' ' + r.fail : !r.model ? ' 退回了' : !r.hasBody ? ' 没网格' : ' 没贴图')).join(''));
  check(okRows.every(r => r.bad === 0 && r.verts > 500), '顶点、法线、贴图坐标、蒙皮权重里没有坏数（NaN / 无穷大），顶点数 ' + Math.min(...okRows.map(r => r.verts)) + '–' + Math.max(...okRows.map(r => r.verts)));
  let NEW = []; try { NEW = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'people3d', 'new.json'), 'utf8')); } catch (e) { /* 还没有新模型 */ }
  check(NEW.every(id => okRows.some(r => r.id === id && r.line)) && okRows.filter(r => r.line).every(r => NEW.includes(r.id)), 'new.json 里的新模型都有描边外壳（共用身体的网格），别的没有（' + NEW.join(' ') + '）');
  check(okRows.every(r => r.calls - emptyCalls <= 2 && r.calls > emptyCalls), '画出来比空场景多的 draw call 不超过 2 个（' + okRows.map(r => r.calls - emptyCalls).filter((v, i, a) => a.indexOf(v) === i).join(' / ') + '）');
  // Blender 做的新模型（带 COLOR_0）多一层描边外壳：同一份网格再画一遍反面，所以画出来的是两倍
  const LO = idx.lo || {}, top = r => (LO[r.id] ? TRIS_HD : TRIS_MAX);
  check(okRows.every(r => r.tris > 500 && r.tris <= top(r) && r.drawn === r.tris * (r.line ? 2 : 1)), '三角形 ' + Math.min(...okRows.map(r => r.tris)) + '–' + Math.max(...okRows.map(r => r.tris)) + '（上限 ' + TRIS_MAX + '，第三版 ' + TRIS_HD + '），画出来的和报的一样（有描边外壳的算两遍）' + okRows.filter(r => r.tris > top(r)).map(r => ' ' + r.id + ' ' + r.tris).join(''));
  // 粗细两份：地图上远一点的人用粗的，走到跟前换细的，走远了换回来；换的时候骨头、姿势接着用，放掉以后不剩
  const loIds = Object.keys(LO), loFit = Object.keys(idx.fits || {}).filter(f => idx.fits[f] > 1), small = f => size(path.join(ROOT, 'assets/people3d/lo', f + '.glb'));
  if (loIds.length) {
    check(loIds.every(id => small(id) > 20000 && small(id) < size(A3(id))) && loFit.every(f => small('fit/' + f) > 20000), '索引里写了有粗的那 ' + loIds.length + ' 个人、' + loFit.length + ' 套衣服，文件都在，而且比细的小');
    const lod = await E(async ids => {
      const { scene, render, run, lookOf, P3 } = TT, out = [];
      for (const id of ids) {
        const a = P3.create(lookOf(id), { lod: 'lo' }); let n = 0; a.onready = () => n++; await a.ready; scene.add(a.root); a.set({ moving: true, speed: 4, state: '' }); run(a, .5);
        const q = { id, lo: a.tris, l0: a.lod, hipA: a.bones.hips.uuid }, wait = async l => { for (let i = 0; i < 400 && a.lod !== l; i++) await new Promise(r => setTimeout(r, 10)); run(a, .1); };
        a.near(true); await wait('hd'); q.hd = a.tris; q.l1 = a.lod; q.line = !!a.line && a.line.geometry === a.body.geometry; q.kids = a.pivot.children[0].children.length; q.same = a.bones.hips.uuid !== q.hipA; q.drawn = render().tris;
        a.near(false); await wait('lo'); q.l2 = a.lod; q.back = a.tris; a.near(true); a.near(false); await wait('lo'); q.l3 = a.lod; q.n = n; scene.remove(a.root); a.dispose();
        const b = P3.create(lookOf(id), { lod: 'lo' }); b.near(true); await b.ready; for (let i = 0; i < 400 && b.lod !== 'hd'; i++) await new Promise(r => setTimeout(r, 10)); q.early = b.lod; b.dispose(); out.push(q);
      }
      return out;
    }, loIds);
    const badL = lod.filter(q => !(q.l0 === 'lo' && q.lo > 2000 && q.lo <= TRIS_LO && q.l1 === 'hd' && q.hd > q.lo * 1.5 && q.line && q.kids === 1 && q.same && q.l2 === 'lo' && q.back === q.lo && q.l3 === 'lo' && q.early === 'hd' && q.n >= 3));
    check(!badL.length, '粗细两份换来换去都对（粗的 ' + Math.min(...lod.map(q => q.lo)) + '–' + Math.max(...lod.map(q => q.lo)) + ' 面）' + badL.map(q => ' ' + JSON.stringify(q)).join(''));
  }
  check(okRows.every(r => r.shown > 300), '真的画得出人来（不是空白）：最少 ' + Math.min(...okRows.map(r => r.shown)) + ' 个像素，最少的是 ' + (okRows.slice().sort((a, b) => a.shown - b.shown)[0] || {}).id);
  check(okRows.every(r => r.h > .9 && r.h < 1.6 && Math.abs(r.h - idx.people[r.id].h) < 1e-6), '身高 ' + Math.min(...okRows.map(r => r.h)) + '–' + Math.max(...okRows.map(r => r.h)) + '，和索引里写的一样');
  console.log('  读一个模型平均 ' + Math.round(okRows.reduce((a, r) => a + r.ms, 0) / Math.max(1, okRows.length)) + ' 毫秒');

  // ---------- 4. 骨头、身高、各种姿势 ----------
  const an = await E(async ({ ids, bones15 }) => {
    const { T, scene, run, lookOf, P3 } = TT, rows = [];
    const snap = (inst) => { const a = []; bones15.forEach(n => { const q = inst.bones[n]; a.push(q.position.x, q.position.y, q.position.z, q.quaternion.x, q.quaternion.y, q.quaternion.z, q.quaternion.w, q.scale.x, q.scale.y, q.scale.z); }); return a; };
    const diff = (a, b, skip) => { let rot = 0, pos = 0, at = ''; for (let i = 0; i < bones15.length; i++) { if (skip && skip === bones15[i]) continue; const o = i * 10, dot = Math.abs(a[o + 3] * b[o + 3] + a[o + 4] * b[o + 4] + a[o + 5] * b[o + 5] + a[o + 6] * b[o + 6]); { const g = 2 * Math.acos(Math.min(1, dot)); if (g > rot) { rot = g; at = bones15[i]; } } pos = Math.max(pos, Math.hypot(a[o] - b[o], a[o + 1] - b[o + 1], a[o + 2] - b[o + 2])); } return { rot, pos, at }; };
    const STATES = [['walk', { moving: true, speed: 1.2, state: '' }], ['run', { moving: true, speed: 5.5, state: '' }], ['bike', { moving: true, speed: 4, state: 'bike' }], ['surf', { moving: false, state: 'surf' }], ['hop', { moving: false, state: 'hop', phase: .5 }], ['talk', { moving: false, state: 'talk' }], ['wave', { moving: false, state: 'wave' }]];
    for (const id of ids) {
      const inst = P3.create(lookOf(id), { seed: .3 }); await inst.ready; scene.add(inst.root);
      const r = { id, names: bones15.every(n => inst.bones[n] && inst.bones[n].isBone), n: Object.keys(inst.bones).length, st: {}, fin: true };
      if (!inst.model) { r.noModel = true; inst.dispose(); rows.push(r); continue; }
      inst.set({ yaw: 0, snap: true, moving: false, state: '' }); run(inst, 2);
      const idle = snap(inst); if (!idle.every(isFinite)) r.fin = false;
      // 头在不在身高里面（骨头的世界位置）：头 0.7–1.02 倍身高，脚踝贴近地面
      inst.root.updateMatrixWorld(true); const v = new T.Vector3(); inst.bones.head.getWorldPosition(v); r.head = v.y / inst.height; inst.bones.footL.getWorldPosition(v); r.ankle = v.y / inst.height;
      r.idleMove = (() => { run(inst, .7); return diff(idle, snap(inst)).rot; })();   // 站着自己的小动作（呼吸、转头）
      for (const [nm, o] of STATES) {
        inst.set(Object.assign({ phase: null }, o)); let best = { rot: 0, pos: 0 }, bad = false;
        run(inst, 1.3, () => { const s = snap(inst); if (!s.every(isFinite)) bad = true; const d = diff(idle, s); best.rot = Math.max(best.rot, d.rot); best.pos = Math.max(best.pos, d.pos); });
        r.st[nm] = bad ? -1 : best.rot; if (bad) r.fin = false;
        inst.set({ moving: false, state: '', phase: null }); run(inst, 1);
      }
      { const d = diff(idle, snap(inst), 'head'); r.back = d.rot; r.backAt = d.at; }   // 放开以后回到站姿（头不算：站着会偶尔往旁边看一眼，每次看的方向不一样）
      inst.dispose(); rows.push(r);
    }
    return rows;
  }, { ids: modelIds, bones15: BONES15 });
  const an2 = an.filter(r => !r.noModel);
  check(an2.length === modelIds.length && an2.every(r => r.names && r.n >= 15), '每个模型 15 根骨头（' + BONES15.join(' ') + '）都在，都是 Bone' + an.filter(r => !r.names || r.noModel).map(r => ' ' + r.id).join(''));
  check(an2.every(r => r.head > .7 && r.head < 1.02 && r.ankle > .01 && r.ankle < .2), '骨头的位置对得上身高：头在身高的 ' + Math.min(...an2.map(r => r.head)).toFixed(2) + '–' + Math.max(...an2.map(r => r.head)).toFixed(2) + ' 处，脚踝离地 ' + Math.min(...an2.map(r => r.ankle)).toFixed(3) + '–' + Math.max(...an2.map(r => r.ankle)).toFixed(3) + ' 倍身高');
  check(an2.every(r => r.fin), '站、走、跑、骑车、踏浪、跳、说话、挥手：每根骨头的位置 / 旋转 / 缩放都没有 NaN');
  const stNames = ['walk', 'run', 'bike', 'surf', 'hop', 'talk', 'wave'], minSt = {};
  stNames.forEach(n => { minSt[n] = Math.min(...an2.map(r => r.st[n])); });
  check(an2.every(r => stNames.every(n => r.st[n] > .15 && r.st[n] > r.idleMove + .08)), '走 / 跑 / 骑车 / 踏浪 / 跳 / 说话 / 挥手 每个姿势都和站着不一样（骨头最多转：' + stNames.map(n => n + ' ' + minSt[n].toFixed(2)).join('，') + ' 弧度，取所有人里最小的；站着自己最多转 ' + Math.max(...an2.map(r => r.idleMove)).toFixed(2) + '）');
  check(an2.every(r => r.back < .2), '放开姿势以后回到站姿（头除外，最多差 ' + Math.max(...an2.map(r => r.back)).toFixed(3) + ' 弧度 @' + an2.slice().sort((a, b) => b.back - a.back)[0].backAt + '）');

  // ---------- 5. 走路脚不滑 ----------
  const sl = await E(async ({ ids }) => {
    const { T, scene, lookOf, P3 } = TT, out = [], v3 = new T.Vector3();
    for (const id of ids) {
      const inst = P3.create(lookOf(id), { seed: .1 }); await inst.ready; if (!inst.model) { inst.dispose(); continue; } scene.add(inst.root);
      const H = inst.height, cyc = [];
      for (const sp of [.6, .8, 1.2, 2.5, 5.5]) {
        inst.set({ yaw: 0, snap: true, moving: true, speed: sp, state: '' }); for (let t = 0; t < 1.5; t += 1 / 60) inst.tick(1 / 60);
        const N = 720, rec = [[], []];
        for (let i = 0, t = 0; i < N; i++, t += 1 / 360) {
          inst.tick(1 / 360); inst.root.updateMatrixWorld(true);
          ['footL', 'footR'].forEach((nm, k) => { inst.bones[nm].getWorldPosition(v3); rec[k].push([v3.y, v3.z + sp * (t + 1 / 360)]); });
        }
        const r = { sp, drift: 0, steps: 0, low: 9, high: 0, planted: 0 };
        rec.forEach(a => {
          const ymin = Math.min(...a.map(q => q[0])), tol = .003 * H / 1.3; let st = null;
          r.low = Math.min(r.low, ymin);
          a.forEach(([y, gz]) => {
            r.high = Math.max(r.high, y);
            if (y < ymin + tol) { r.planted++; if (!st) { st = { lo: gz, hi: gz }; r.steps++; } else { st.lo = Math.min(st.lo, gz); st.hi = Math.max(st.hi, gz); r.drift = Math.max(r.drift, st.hi - st.lo); } } else st = null;
          });
        });
        r.driftRel = r.drift / H; r.lowRel = r.low / H; r.frames = N * 2;
        cyc.push(P3.cycle(id, sp)); out.push(Object.assign({ id }, r));
      }
      out.push({ id, cyc });
      inst.dispose();
    }
    return out;
  }, { ids: [...new Set(['boy', 'girl', 'kid', 'guard', 'granny'].filter(id => modelIds.includes(id)).slice(0, 4).concat(modelIds.filter(id => !['boy', 'girl', 'kid', 'guard', 'granny'].includes(id)).slice(0, 1))
    .concat(NEW.filter(id => modelIds.includes(id))))] });   // Blender 做的新模型每个都走一遍
  const all5 = sl.filter(r => r.sp), sw = all5.filter(r => r.sp >= .8), slow = all5.filter(r => r.sp < .8), cy = sl.filter(r => r.cyc);
  if (process.env.DEBUG_SLIDE) sw.forEach(r => console.log('   ', r.id, r.sp, 'drift%', (r.driftRel * 100).toFixed(2), 'steps', r.steps, 'planted', r.planted, '/', r.frames, 'low%', (r.lowRel * 100).toFixed(2), 'hi-lo', (r.high - r.low).toFixed(3)));
  const fmt = r => r.id + '@' + r.sp + ' 滑 ' + (r.driftRel * 100).toFixed(2) + '%身高';
  check(sw.length >= 8 && sw.every(r => r.steps >= 4 && r.planted > r.frames * .06), '走路时每只脚一个来回踩一下地（' + (sw.length / 4) + ' 个人 × 4 种速度 0.8 / 1.2 / 2.5 / 5.5，踩地的帧不少于 6%，最少 ' + Math.min(...sw.map(r => r.steps)) + ' 步）');
  check(sw.every(r => r.driftRel < .01), '踩在地上的脚不滑：最多滑 ' + (Math.max(...sw.map(r => r.driftRel)) * 100).toFixed(2) + '% 身高（' + sw.filter(r => r.driftRel >= .01).map(fmt).join('；') + '上限 1%）');
  // 新动作的极慢走也完整踩地，和正常走路用同一个上限。
  check(slow.every(r => r.driftRel < .01), '极慢走 0.6：最多滑 ' + (Math.max(...slow.map(r => r.driftRel)) * 100).toFixed(1) + '% 身高，上限 1%');
  check(all5.every(r => r.lowRel > .005 && r.high - r.low > .003), '脚不陷进地里（脚踝最低 ' + (Math.min(...all5.map(r => r.lowRel)) * 100).toFixed(1) + '% 身高）、走起来脚踝有起伏');
  check(cy.every(r => r.cyc.every(isFinite) && r.cyc.every(c => c > .05 && c < 4) && r.cyc[0] > r.cyc[3]), 'cycle(id, speed)：走一圈的秒数合理、跑得越快一圈越短（' + cy.map(r => r.cyc.map(c => c.toFixed(2)).join('/')).slice(0, 2).join('，') + '…）');

  // UAL1 重定向：量真正的骨头，覆盖轻推、变速区、推到底。前后、左右两个方向都算脚滑。
  const data = fs.readFileSync(path.join(ROOT, 'people3d.js'), 'utf8').match(/const GAIT64 = '([^']+)'/);
  check(data && data[1].length < 60 * 1024 && Buffer.from(data[1], 'base64').length === 4 * 33 * 32 * 2,
    '待机、走、慢跑、快跑 4 段数据齐全，连同编码小于 60 KB（' + (data ? data[1].length : 0) + ' 字节）');
  const motion = await E(async fits => {
    const { T, run, lookOf, P3 } = TT, rows = [];
    const names = ['boy', 'girl', 'grannyB', 'aunt', 'prof', 'tr1'];
    for (const id of ['boy', 'girl']) for (const fit of fits) names.push(id + '+' + fit);
    const V = () => new T.Vector3(), v = V(), elbow = V(), hand = V();
    let halt = 0, restart = 0, turnSlip = 0, banks = true;
    for (const name of names) {
      const [id, fit] = name.split('+'), inst = P3.create({ ...lookOf(id), fit }, { seed: .3 });
      await inst.ready;
      if (!inst.model || inst.id !== name) throw Error('没装上模型 ' + name);
      const B = inst.bones, H = inst.height;
      for (const speed of [1.9, 2.5, 3.3, 5.2]) {
        inst.set({ moving: true, speed, yaw: 0, snap: true }); run(inst, 1.2);
        const dt = P3.cycle(name, speed) / 180, feet = [[], []];
        let low = Infinity, high = -Infinity, near = 180, far = 0, slip = 0, planted = 0;
        for (let i = 0; i < 360; i++) {
          inst.tick(dt); inst.root.updateMatrixWorld(true);
          const y = B.hips.getWorldPosition(v).y;
          low = Math.min(low, y); high = Math.max(high, y);
          for (let j = 0; j < 2; j++) {
            const s = j ? 'R' : 'L';
            B['farm' + s].getWorldPosition(elbow);
            const angle = B['uarm' + s].getWorldPosition(v).sub(elbow).angleTo(B['hand' + s].getWorldPosition(hand).sub(elbow)) * 180 / Math.PI;
            near = Math.min(near, angle); far = Math.max(far, angle);
            B['foot' + s].getWorldPosition(v);
            feet[j].push([v.x, v.y, v.z + i * dt * speed]);
          }
        }
        for (const foot of feet) {
          const floor = Math.min(...foot.map(f => f[1])) + .003 * H / 1.3;
          let anchor = null;
          for (const point of foot) {
            if (point[1] >= floor) { anchor = null; continue; }
            if (!anchor) anchor = point;
            slip = Math.max(slip, Math.hypot(point[0] - anchor[0], point[2] - anchor[2]) / H);
            planted++;
          }
        }
        rows.push({ name, speed, bob: (high - low) / H, near, far, slip, planted });
      }
      // 同一轮跑步里的不同位置松杆，最后一帧到站定的第一帧不能把脚直接拽回身下。
      if (!fit && (id === 'boy' || id === 'girl')) for (let n = 0; n < 16; n++) {
        inst.set({ moving: true, speed: 5.2 }); run(inst, 1 + n * P3.cycle(name, 5.2) / 16);
        const last = [V(), V()];
        for (let i = 0; i < 25; i++) {
          const speed = Math.max(0, 5.2 - i * 46 / 60);
          inst.set({ moving: !!speed, speed, dx: 0, dz: speed / 60 }); inst.tick(1 / 60);
          for (let j = 0; j < 2; j++) {
            B[j ? 'footR' : 'footL'].getWorldPosition(v);
            if (!speed) halt = Math.max(halt, last[j].distanceTo(v) / H);
            last[j].copy(v);
          }
        }
        // 收完步再起跑，不能一帧跳回上次松杆时的位置。
        inst.set({ moving: true, speed: .8, dx: 0, dz: .8 / 60 }); inst.tick(1 / 60);
        for (let j = 0; j < 2; j++) {
          B[j ? 'footR' : 'footL'].getWorldPosition(v);
          restart = Math.max(restart, last[j].distanceTo(v) / H);
        }
      }
      // 连续转弯时从世界坐标量，包括刚好跨过第 0 帧的落点。
      if (!fit && (id === 'boy' || id === 'girl')) {
        let yaw = 0;
        for (const sense of [-1, 1]) {
          const anchor = [null, null], floor = P3._src().get(name).rig.R.footL.y * H;
          let lean = 0, count = 0;
          for (let i = 0; i < 240; i++) {
            yaw += sense * 5.2 / 90;
            const dx = Math.sin(yaw) * 5.2 / 60, dz = Math.cos(yaw) * 5.2 / 60;
            inst.root.position.x += dx; inst.root.position.z += dz;
            inst.set({ moving: true, speed: 5.2, yaw, dx, dz }); inst.tick(1 / 60);
            if (i < 60) continue;
            lean += B.hips.rotation.z + B.chest.rotation.z;
            for (let j = 0; j < 2; j++) {
              B[j ? 'footR' : 'footL'].getWorldPosition(v);
              if (v.y > floor + .001) { anchor[j] = null; continue; }
              if (anchor[j]) { count++; turnSlip = Math.max(turnSlip, v.distanceTo(anchor[j]) / H); }
              else anchor[j] = v.clone();
            }
          }
          banks = banks && count > 15 && lean * sense < -9;
        }
      }
      inst.dispose();
    }
    return { rows, halt, restart, turnSlip, banks };
  }, Object.keys(idx.fits || {}));
  const runs = motion.rows.filter(r => r.speed === 5.2);
  check(motion.rows.filter(r => r.speed === 1.9).every(r => r.near > 125), '轻推摇杆 1.9 时小个子仍然放松手臂走路');
  const peak = Math.max(...motion.rows.map(r => r.slip));
  check(runs.length && motion.rows.every(r => r.planted > 36 && r.slip < .006),
    '走到跑 4 档速度，含两位主角全部换装、老人和长衣，脚在地面最多滑 ' + (peak * 100).toFixed(3) + '% 身高');
  check(runs.every(r => r.bob > .025 && r.bob < .085 && r.near > 65 && r.far < 115 && r.far - r.near > 6),
    '快跑胯有起落、手肘在直角附近收放，男孩女孩起伏占身高 ' + runs.slice(0, 2).map(r => (r.bob * 100).toFixed(1) + '%').join(' / '));
  check(motion.restart < .075, 'restart foot displacement ' + motion.restart.toFixed(3));
  check(motion.halt < .075, '松杆后分步收住，停下时单帧脚移动最多 ' + (motion.halt * 100).toFixed(1) + '% 身高');

  check(motion.banks && motion.turnSlip < .006, '左右转弯往内倾，支撑脚在世界里最多滑 ' + (motion.turnSlip * 100).toFixed(3) + '% 身高');

  // ---------- 6. 材质工厂 ----------
  const mf = await E(async ({ id }) => {
    const { T, scene, lookOf, P3, run } = TT; let called = null, n = 0, line = 0;   // 新模型还会再要一次描边的材质（kind = line；给 null = 用自带的），老模型没有
    const inst = P3.create(lookOf(id), { mat: (kind, q) => { n++; if (kind === 'line') { line++; return null; } called = { kind, map: !!(q && q.map) }; return new T.MeshBasicMaterial({ map: q.map }); } }); await inst.ready;
    const ok = inst.model && inst.body.material.type === 'MeshBasicMaterial';
    scene.add(inst.root); inst.set({ moving: true, speed: 2 }); run(inst, .3); inst.dispose();
    const i3 = P3.create(lookOf(id)); await i3.ready; const def = i3.body.material.type; i3.dispose();
    return { ok, called, n, line, def };
  }, { id: modelIds[0] });
  check(mf.ok && mf.called && mf.called.kind === 'model' && mf.called.map && mf.n === 1 + mf.line && mf.line === (NEW.includes(modelIds[0]) ? 1 : 0) && mf.def === 'MeshToonMaterial', '给了材质工厂：模型用的是它给的材质（kind = model，带着贴图）；不给：自带的卡通材质');

  // ---------- 7. 模型读不到 / 文件是坏的：退回代码搭的小人 ----------
  const errs2 = [], bad404 = modelIds.includes('boy') ? 'boy' : modelIds[0], badGarbage = modelIds.find(id => id !== bad404), okId = modelIds.find(id => id !== bad404 && id !== badGarbage);
  const p2 = await ctx.newPage(); p2.setDefaultTimeout(90000);
  p2.on('pageerror', e => { errs2.push(e.message); console.log('  [err]', e.message.slice(0, 300)); });
  await p2.route(base + '/__blank.html', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: BLANK }));
  await p2.route('**/assets/people3d/' + bad404 + '.glb', r => r.fulfill({ status: 404, body: 'nope' }));
  if (badGarbage) await p2.route('**/assets/people3d/' + badGarbage + '.glb', r => r.fulfill({ status: 200, contentType: 'model/gltf-binary', body: Buffer.from('this is not a glb file at all') }));
  await p2.goto(base + '/__blank.html'); await p2.waitForFunction(() => window.EchoPeople3D);
  const fb = await p2.evaluate(async ({ ids }) => {
    const T = THREE, P3 = EchoPeople3D, PP = EchoPeople, scene = new T.Scene(), out = {};
    const R = new T.WebGLRenderer({ canvas: document.getElementById('gl') }); R.setSize(64, 64, false);
    for (const [key, id] of Object.entries(ids)) {
      if (!id) continue;
      let e = null, inst = null, pre = null;
      try {
        pre = await P3.preload([PP.MODELS[id]]).then(() => 'ok', x => 'throw ' + x.message);
        inst = P3.create(PP.MODELS[id], { seed: .2 }); if (!inst) throw new Error('create 给了 null'); await inst.ready;
        scene.add(inst.root); inst.set({ dir: 'left', moving: true, speed: 2, state: '' });
        for (let i = 0; i < 40; i++) inst.tick(1 / 60);
        inst.set({ state: 'wave', moving: false }); for (let i = 0; i < 20; i++) inst.tick(1 / 60);
        R.render(scene, new T.PerspectiveCamera(30, 1, .1, 50));
        out[key] = { id, pre, model: inst.model, body: !!(inst.body && inst.body.isSkinnedMesh), face: !!inst.face, tris: inst.tris, h: inst.height, bones: Object.keys(inst.bones).length };
        inst.dispose(); out[key].gone = inst.root.parent === null;
      } catch (x) { e = x.message; out[key] = { id, err: e }; }
    }
    // 再要一次：404 的这个别卡住（失败的下次重新试），好的照常读得进来
    const again = P3.create(PP.MODELS[ids.ok], {}); await again.ready; out.okModel = again.model === true; again.dispose();
    out.built = (() => { const i = P3.create(PP.MODELS[ids.nf], { built: true }); const r = i && i.model !== true && !!i.body; if (i) i.dispose(); return r; })();
    P3.release();
    return out;
  }, { ids: { nf: bad404, bad: badGarbage, ok: okId } });
  [['nf', '404'], ['bad', '坏文件']].forEach(([k, nm]) => { const r = fb[k]; if (!r) return console.log('  （没有足够的模型可测：' + nm + '）'); check(r && !r.err && r.model === false && r.body && r.face && r.tris > 500 && r.h > .9 && r.gone && r.pre === 'ok', '模型读不到（' + nm + '：' + r.id + '）：退回代码搭的小人（有网格、有脸、能动、能 dispose），preload 不抛错' + (r.err ? '：' + r.err : '')); });
  check(fb.okModel !== false && fb.built, '同一页里别的模型照常读得进来；{ built: true } 照旧给代码搭的');
  check(!errs2.length, '读不到 / 坏文件的时候页面没有报没接住的错误' + (errs2.length ? '：' + errs2.slice(0, 2).join(' | ') : ''));
  await p2.close();

  // ---------- 8. 搭了放、放了搭，release() 以后显存回到开始的数 ----------
  const leak = await E(async ({ ids }) => {
    const { scene, render, mem, lookOf, P3, run } = TT, o = {};
    P3.release(); render(); o.m0 = mem(); const s0 = P3.stats();
    o.rounds = [];
    for (let round = 0; round < 3; round++) {
      const list = [];
      for (const id of ids.slice(0, 8)) for (let k = 0; k < 2; k++) { const i = P3.create(lookOf(id), { seed: k * .3 }); await i.ready; i.root.position.set(k * .01, 0, 0); i.set({ moving: true, speed: 2 }); run(i, .05); scene.add(i.root); list.push(i); }
      render(); o.rounds.push(Object.assign(mem(), { live: P3.stats().live }));
      list.forEach(i => i.dispose()); render();
    }
    o.after = Object.assign(mem(), P3.stats());
    const left = P3.create(lookOf(ids[0])); await left.ready; scene.add(left.root); render();   // 忘了 dispose 的，release() 也一起收掉
    P3.release(); render(); o.leftGone = left.root.parent === null; o.end = Object.assign(mem(), P3.stats());
    // release() 以后还能再用
    const again = P3.create(lookOf(ids[0])); await again.ready; scene.add(again.root); render(); o.again = again.model === true; again.dispose(); P3.release(); render(); o.end2 = mem();
    return o;
  }, { ids: modelIds });
  const l = leak, lr = l.rounds;
  check(lr.length === 3 && lr[2].geo === lr[1].geo && lr[2].tex === lr[1].tex, '16 个人搭了放、放了搭 3 轮：显存里的几何体 / 贴图不再增加 ' + JSON.stringify(lr.map(r => r.geo + '/' + r.tex)));
  check(l.after.live === 0, '都 dispose 以后没有活着的小人（live = ' + l.after.live + '）');
  check(l.end.geo === l.m0.geo && l.end.tex === l.m0.tex && l.end.models === 0 && l.end.mats === 0 && l.end.live === 0 && l.leftGone, 'release() 以后显存里的几何体、贴图回到开始的数（' + l.m0.geo + ' / ' + l.m0.tex + ' → ' + l.end.geo + ' / ' + l.end.tex + '），缓存的模型和材质清空，忘了 dispose 的也收掉了');
  check(l.again && l.end2.geo === l.m0.geo && l.end2.tex === l.m0.tex, 'release() 以后还能再读模型，再放掉又回到开始的数');

  check(!errs.length && !errs2.length, '全程没有报错' + (errs.length ? '：' + errs.slice(0, 3).join(' | ') : ''));
  console.log(fails ? 'FAIL ' + fails : 'PASS');
  if (fails) process.exitCode = 1;
  await b.close(); s.close();
})().catch(e => { console.log('FAIL', e.message.split('\n')[0]); process.exit(1); });
