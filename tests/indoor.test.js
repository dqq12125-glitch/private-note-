// 新画风的屋里（world3d-in.js，EchoWorldIn）：房子、休息站、商店、挑战馆、洞穴、嘘声团基地、神殿、海底、冠军赛
//   1. 不带开关：屋里还是老渲染器，新的一行都不跑；带开关：屋里换成它，出门换回户外那个，镜头角度带着走
//   2. 所有不在户外的地图在省电档都画得出来、没有报错、在预算里，地图上的人都是 3D 小人
//   3. 来回切地图、进出房子，显存里的东西不越攒越多
//   4. 机关：换了地板（over）只重建那一层；门开了沉下去、关上又升起来；没有字的和有字的地板都在
//   5. 黑洞穴：不点灯也看得见主角身边，点了灯照得更远；别的洞穴不黑
//   6. 靠镜头这边的墙矮下去：贴着南墙、东墙站，镜头转到四面，主角都露得出来
//   7. 画面丢了：重建以后还是它；建不出来就用老渲染器，不黑屏
//   8. 精美档横屏竖屏都在预算里（三角形 ≤ 35 万、draw call ≤ 120）
//   9. 真的自由跑（2026-12-17 复查抓到的）：从门口跑进屋、斜着跑、提示落在半格上都不报错、不退回老渲染器；
//      镜头转到 45° 主角还在画面里；地图上的怪兽是立体的、换图收干净；说话时镜头让开对话框、说完回来
// 运行：node tests/indoor.test.js（自己起本机小网站，软件渲染，约 6–8 分钟；--only=2,4 只跑几段）
const path = require('path');
const L = require('../tools/look/lib'), U = require('./until');
const ONLY = ((process.argv.find(a => a.startsWith('--only=')) || '').slice(7) || '').split(',').filter(Boolean), on = n => !ONLY.length || ONLY.includes(String(n));
let fails = 0;
const check = (ok, what) => { console.log((ok ? '✓ ' : '✗ ') + what); if (!ok) fails++; return ok; };

(async () => {
  const { s, base } = await L.serve(), b = await L.launch({ gpu: false });
  const open = async (o) => {
    const t = await L.open(b, base, Object.assign({ look: 'new', gfx: 'low', vp: { width: 320, height: 640 }, dsf: 1 }, o));
    t.E = (fn, a) => t.p.evaluate(fn, a);
    t.st = () => t.E(() => { const d = EchoWorld._debug(), R = d.R, i = R.info(); return { using: R.using ? R.using() : 'old', look: R.look || '', map: d.M.id, calls: i.render.calls, tris: i.render.triangles, mem: i.memory.geometries + i.memory.textures, prog: i.programs ? i.programs.length : 0, frame: i.render.frame, canv: document.querySelectorAll('#w-view canvas.w-canvas').length }; });
    // 训练师的视线整段关掉（一进图就看见主角会开打）；goMap 换的地图对象每次都是新的，所以盯着换
    await t.E(() => { setInterval(() => { try { EchoWorld._debug().M.npcs.forEach(n => { n.sight = 0; }); } catch (e) { /* 还没进图 */ } }, 20); });
    t.frames = async n => { const f0 = (await t.st()).frame; await t.p.waitForFunction(([f0, n]) => { const R = EchoWorld._debug().R; return R.info().render.frame >= f0 + n || R.info().render.frame < f0; }, [f0, n], { timeout: 15000 }).catch(() => {}); };
    t.ran = ms => U.ran(t.p, ms); t.still = () => U.camStill(t.p); t.till = (fn, arg, max) => U.until(t.p, fn, arg, max);   // 画面里过了多久 / 镜头停稳 / 条件成立（tests/until.js）
    t.to = async (id, how) => { await t.go(id, how || 'start'); await t.frames(3); return t.st(); };
    return t;
  };
  let t, st, pr;

  if (on(1)) {
    t = await open({ look: '' });
    st = await t.to('i0H');
    check(!st.look && st.using === 'old' && st.canv === 1 && st.calls > 3 && await t.E(() => !!window.EchoWorldIn), '不带开关：屋里还是老的渲染器，只有一张画布');
    await t.ctx.close();
    t = await open({ gfx: 'mid' });
    await t.E(() => EchoWorld._debug().R.orbit('set', Math.PI / 2)); await t.frames(2);
    st = await t.to('i0H'); pr = await t.probe();
    check(st.using === 'in' && st.look === 'new' && st.calls > 5 && st.tris > 5000, '带开关进屋：新画风的室内 ' + JSON.stringify(st));
    check(await t.E(() => { const c = [...document.querySelectorAll('#w-view canvas.w-canvas')]; return c.length === 2 && c.filter(q => q.style.display !== 'none').length === 1; }), '两张画布只显示一张');
    check(Math.abs(pr.orb - Math.PI / 2) < .01 && Math.abs(await t.E(() => EchoWorld._debug().R.heading()) - Math.PI / 2) < .01 && await t.E(() => EchoWorld._debug().R.quarter()) !== 0, '镜头转到的角度带进屋里，摇杆的「上」跟着镜头');
    check(pr.p3.player && pr.p3.people >= 1 && pr.p3.paper === 0 && pr.model && pr.follower, '主角、屋里的人是 3D 小人，跟着走的怪兽是会动的模型 ' + JSON.stringify(pr.p3));
    const turned = () => t.p.waitForFunction(() => { const o = EchoWorld._debug().R.orbit(), d = (o.yaw - o.to) % (Math.PI * 2); return Math.min(Math.abs(d), Math.PI * 2 - Math.abs(d)) < .005; }, null, { timeout: 30000 }).catch(() => {});   // 镜头慢慢转到位（软件渲染慢，别写死等多久）
    await t.E(() => EchoWorld._debug().R.orbit('behind')); await turned();
    { const q = await t.E(() => ({ h: EchoWorld._debug().R.heading(), d: EchoWorld._debug().PL.dir })), want = { up: 0, down: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 }[q.d]; check(Math.abs(Math.atan2(Math.sin(q.h - want), Math.cos(q.h - want))) < .03, '轻点两下：镜头回到主角身后（面朝 ' + q.d + '）'); }
    // 自由跑的字段（world.js 的 V.free / V.pyaw）：主角的朝向是连续的角度，「回到身后」按它算；画起来不报错
    await t.E(() => { const R = EchoWorld._debug().R, d0 = R.draw; window.__un = () => { R.draw = d0; }; R.draw = (now, V) => d0(now, Object.assign(V, { free: true, pyaw: 2.2, pspeed: 2.6, fyaw: 2.2, fspeed: 2.6, fmoving: true })); }); await t.frames(3);
    await t.E(() => EchoWorld._debug().R.orbit('behind')); await turned();
    { const h = await t.E(() => EchoWorld._debug().R.heading()), w = 2.2 + Math.PI; check(Math.abs(Math.atan2(Math.sin(h - w), Math.cos(h - w))) < .03, '自由跑：主角朝着 126° 时，「回到身后」镜头也斜着转到正后面（' + Math.round(h * 180 / Math.PI) + '°）'); await t.E(() => window.__un()); }
    st = await t.to('t0', 'door:H'); check(st.using === 'open' && st.calls > 8, '出门：换回户外的渲染器');
    { const q = await t.E(() => ({ p3: EchoWorld._debug().R.probe().p3, live: EchoPeople3D.stats().live })); check(q.live === q.p3.people + (q.p3.player ? 1 : 0), '出门以后屋里的 3D 小人收掉了 ' + JSON.stringify({ live: q.live, people: q.p3.people })); }
    check(!t.errs.length, '这一圈没有报错' + (t.errs[0] ? '：' + t.errs[0] : ''));
    await t.ctx.close();
  }

  if (on(2)) {
    const LOW = { tris: 140000, calls: 70 };
    t = await open();
    const ids = await t.E(() => EchoMaps.all().filter(id => { const m = EchoMaps.get(id); return m && m.kind !== 'town' && m.kind !== 'route'; })), bad = [], over = [], paper = [], kinds = {};
    const fights = []; let top = [0, ''], slow = [0, ''];
    for (const id of ids) {
      if (!(await t.E(() => document.body.className.includes('scr-world')))) { fights.push(id); if (fights.length > 3) bad.push(id + ' 之前那张开打了'); await t.ctx.close(); t = await open(); }   // 上一张图的剧情里开打了（对话一路点过去会这样）：重新开一页接着查，多了就不对
      const e0 = t.errs.length, t0 = Date.now();
      await t.E(id => { const d = EchoWorld._debug(); d.goMap(id, 'start'); }, id);
      await t.p.waitForFunction(id => EchoWorld._debug().M.id === id, id, { timeout: 15000 }).catch(() => {});
      await t.W(200); await t.closeDlg(); await t.frames(3);
      const q = await t.st(), p = await t.probe(); if (process.argv.includes('--v')) console.log('   ', id, Date.now() - t0, 'ms', q.tris, q.calls);
      if (!p || q.map !== id || q.using !== 'in' || q.calls < 3 || q.tris < 1500 || t.errs.length > e0) { bad.push(id + ' ' + JSON.stringify({ map: q.map, using: q.using, calls: q.calls, tris: q.tris, err: t.errs[e0] })); continue; }
      kinds[p.look.mood] = (kinds[p.look.mood] || 0) + 1;
      if (q.tris > LOW.tris || q.calls > LOW.calls) over.push(id + ' ' + q.tris + '/' + q.calls);
      if (p.p3.paper || !p.p3.player) paper.push(id + ' ' + JSON.stringify(p.p3));
      if (q.tris > top[0]) top = [q.tris, id + '/' + q.calls]; if (p.buildMs > slow[0]) slow = [p.buildMs, id];
    }
    check(ids.length >= 100 && !bad.length, '全部 ' + ids.length + ' 张不在户外的地图都用新画风画出来了，没有报错' + (bad.length ? '：' + bad.slice(0, 6).join(' | ') : ''));
    check(!over.length, '省电档都在预算里（最多 ' + top[0] + ' 个三角形，' + top[1] + '；建得最慢 ' + slow[0] + ' 毫秒，' + slow[1] + '）' + (over.length ? '：' + over.join(' | ') : ''));
    check(!paper.length, '没有纸片人' + (paper.length ? '：' + paper.slice(0, 4).join(' | ') : ''));
    check(['room', 'cave', 'dark', 'sea', 'base', 'temple', 'ice', 'lava'].every(k => kinds[k]), '屋子、洞穴、黑洞穴、冰洞、火山、海底、基地、神殿各有各的光 ' + JSON.stringify(kinds));
    // 省电档没有后期、直接画到画布上：底色要是不透明的，不然屋子外面露出来的是网页的深蓝底
    { await t.to('i0H'); const a = await t.E(() => { const c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(q => q.style.display !== 'none'), gl = c.getContext('webgl2'); return gl.getParameter(gl.COLOR_CLEAR_VALUE)[3]; }); check(a === 1, '省电档：屋子外面是屋里自己的底色，不透出网页（alpha ' + a + '）'); }
    // 人在屋里时换「画面风格」：当场换成经典，再换回来
    { const set = async on => { await t.E(on => { EchoWorldOpen.on = on; EchoWorld._debug().R.tier = ''; EchoWorld.setGfx(); }, on); await t.till(want => { const d = EchoWorld._debug(), R = d.R; return !!R && (R.using ? R.using() : 'old') === want && d.gl.good >= 3; }, on ? 'in' : 'old'); return t.st(); }, a = await set(false), c = await set(true); check(a.using === 'old' && a.calls > 3 && a.canv === 1 && c.using === 'in' && c.map === 'i0H' && c.calls > 3, '在屋里换画面风格：经典 → 新画风，当场换、不黑屏 ' + JSON.stringify([a.using, c.using, c.canv])); }
    await t.ctx.close();
  }

  if (on(3)) {
    t = await open();
    const list = ['i0H', 'c0', 'i1G', 'u7', 'h8a', 'i12L'], lap = async () => { const r = []; for (const id of list) { await t.to(id); r.push(await t.st()); } return r; };
    await lap(); const a = await lap(); await lap(); const c = await lap();
    check(c.every((q, i) => q.mem <= a[i].mem + 2 && q.prog <= a[i].prog + 1), '六种地方来回走四圈：显存里的东西没有变多 ' + a.map((q, i) => q.map + ' ' + q.mem + '→' + c[i].mem).join('，'));
    { const q = await t.E(() => ({ p3: EchoWorld._debug().R.probe().p3, st: EchoPeople3D.stats() })); check(q.p3.live <= q.p3.people + 40 && q.st.geos <= 60, '3D 小人没有越攒越多 ' + JSON.stringify({ live: q.p3.live, people: q.p3.people, geos: q.st.geos })); }
    const m0 = []; for (let k = 0; k < 3; k++) { await t.to('t0', 'door:C'); await t.to('i0C', 'mat'); m0.push((await t.st()).mem); }
    check(m0[2] <= m0[0] + 1 && (await t.st()).canv === 2 && !t.errs.length, '进出休息站三趟：显存、画布都没变多 ' + m0.join(' → '));
    await t.ctx.close();
  }

  if (on(4)) {
    t = await open();
    await t.to('i1G'); pr = await t.probe();
    const n0 = pr.look.over, k0 = pr.look.overKey, shut = pr.gates.filter(g => g.on).length;
    check(n0 > 40 && shut >= 3, '彩色文具岛的挑战馆：' + n0 + ' 块彩色地板、' + shut + ' 扇关着的门');
    await t.E(() => { const d = EchoWorld._debug(), M = d.M; window.__ch = M.over.map(r => r.slice()); let k = 0; for (let y = 0; y < M.H && !k; y++) for (let x = 0; x < M.W && !k; x++) if (M.def.paint[M.over[y][x]]) { M.over[y][x] = ' '; k = 1; } d.R.load(M); });
    await t.frames(2); pr = await t.probe(); check(pr.look.over === n0 - 1 && pr.look.overKey !== k0 && pr.gates.length >= 3, '换了一块地板：只少了那一块（' + pr.look.over + '），别的都在');
    // 门每画一帧动一点（按帧数，不按时间）：等它沉到底 / 升到顶
    const gate = up => t.till(up => { const g = EchoWorld._debug().R.probe().gates.find(q => q.key === window.__g); return up ? g.on && g.y > -.05 : !g.on || g.y < -.9; }, up);
    await t.E(() => { const M = EchoWorld._debug().M, g = M.gates[0]; window.__g = g.x + ',' + g.y; M._open.add(window.__g); }); await gate(false);
    { const k = await t.E(() => window.__g), g = (await t.probe()).gates.find(q => q.key === k); check(g && (!g.on || g.y < -.9), '门开了：沉到地里 ' + JSON.stringify(g)); await t.E(() => EchoWorld._debug().M._open.delete(window.__g)); await gate(true); const g2 = (await t.probe()).gates.find(q => q.key === k); check(g2.on && g2.y > -.05, '门关上：又升起来 ' + JSON.stringify(g2)); }
    for (const [id, what] of [['i4G', '科目'], ['i5G', '乐器和音名'], ['i7G', '月份'], ['i9G', '斑马线'], ['i10G', '食物'], ['i11G', '天气'], ['i12G', '问号牌']]) { await t.to(id); const q = await t.probe(); check(q.look.over >= 4, id + ' 地上有' + what + '的格子（' + q.look.over + ' 块）'); }
    { await t.to('i10G'); const q = await t.probe(); check(q.look.ice > 20, '运动美食岛的冰面（' + q.look.ice + ' 格）'); }
    { await t.to('i0G'); const q = await t.probe(); check([].concat(q.look.marks).filter(k => k === 'statue').length >= 4, '你好岛挑战馆的雕像都在（' + q.look.marks + '）'); }
    check(!t.errs.length, '机关这一段没有报错' + (t.errs[0] ? '：' + t.errs[0] : ''));
    await t.ctx.close();
  }

  // 主角那一块的画面有多亮（0–255）
  const bright = async () => { const h = (await t.probe()).hole, r = await t.E(() => { const c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(q => q.style.display !== 'none'), q = c.getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height, W: c.width, H: c.height }; }); const cx = r.x + h[0] / r.W * r.w, cy = r.y + (1 - h[1] / r.H) * r.h, lum = async clip => { const buf = await t.p.screenshot({ clip }); return t.E(src => new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; res(Math.round(s / (d.length / 4))); }; im.src = 'data:image/png;base64,' + src; }), buf.toString('base64')); }; return { near: await lum({ x: cx - 45, y: cy - 45, width: 90, height: 90 }), far: await lum({ x: cx - 60, y: Math.max(90, cy - 190), width: 120, height: 50 }) }; };
  // 等画面稳了再量：连着两次（隔画面里的 0.7 秒）主角身边、远处都差不到 2 才算（刚换图时画面还在变，量出来忽高忽低）；最多量 13 次，还不稳就用最后一次的数去比。
  // 刚传送过去、镜头还在追主角的时候，主角那一块可能在画面外面（截图报 Clipped area）：也算没稳，接着等；一直不进画面照样抛出来
  const steady = async () => {
    let a = null, bad = null;
    for (let i = 0; i < 13; i++) {
      if (i) await t.ran(700);
      let b; try { b = await bright(); bad = null; } catch (e) { if (!/Clipped area/.test(e.message)) throw e; bad = e; a = null; continue; }
      if (a && Math.abs(a.near - b.near) < 2 && Math.abs(a.far - b.far) < 2) return b;
      a = b;
    }
    if (bad) throw bad;
    return a;
  };
  if (on(5)) {
    t = await open({ gfx: 'mid' });
    await t.to('c0'); await t.tp(15, 17, 'up'); await t.still();
    const a = await steady(), p0 = await t.probe();
    await t.E(() => { EchoWorld._debug().M._flash = true; }); await t.ran(2200);
    const c = await steady(), p1 = await t.probe();
    check(p0.look.mood === 'dark' && a.near > 22 && a.near > a.far * 1.5, '黑洞穴没点灯：主角身边看得见、远处黑 ' + JSON.stringify(a));
    check(c.far > a.far * 1.25 && p1.light.range > p0.light.range * 1.6 && p1.light.fog[1] > p0.light.fog[1] * 1.5, '点了灯：照得更远 ' + JSON.stringify(c) + ' ' + JSON.stringify([p0.light.fog, p1.light.fog].map(f => f.map(v => Math.round(v * 10) / 10))));
    await t.to('c3'); const q = await t.probe(), d = await steady(); check(q.look.mood === 'cave' && d.near > a.near, '别的洞穴不黑，有火把（' + q.look.torch + ' 支） ' + JSON.stringify(d));
    check(!t.errs.length, '黑洞穴没有报错'); await t.ctx.close();
  }

  if (on(6)) {
    t = await open({ gfx: 'mid', vp: { width: 360, height: 720 } });
    for (const [id, spots] of [['i0H', [[2, 6], [4, 6], [6, 4]]], ['i1G', [[1, 20], [11, 12]]], ['c3', [[15, 20], [17, 18]]], ['h8a', [[15, 12]]]]) {
      await t.to(id); const low = [];
      for (const [x0, y0] of spots) {
        const [x, y] = await t.E(([x, y]) => { const M = EchoWorld._debug().M, ok = (a, c) => M.grid[c] && M.grid[c][a] && '_:,uI'.includes(M.grid[c][a]) && !M.npcs.some(n => n.x === a && n.y === c); for (let r = 0; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && ok(x + i, y + j)) return [x + i, y + j]; return [x, y]; }, [x0, y0]);
        await t.tp(x, y, 'up');
        for (const a of [0, 90, 180, 270]) { await t.E(a => EchoWorld._debug().R.orbit('set', a * Math.PI / 180), a); await t.still(); const v = await t.E(() => EchoWorld._debug().R.probe().seen()); if (v != null && v < .55) low.push(x + ',' + y + '@' + a + '° ' + Math.round(v * 100) + '%'); if (v == null) low.push('没有深度图'); }
      }
      check(!low.length, id + '：镜头转到四面，主角都露得出来' + (low.length ? '：' + low.join('，') : ''));
    }
    await t.E(() => EchoWorld._debug().R.orbit('set', 0)); check(!t.errs.length, '转镜头没有报错'); await t.ctx.close();
  }

  if (on(7)) {
    t = await open({ gfx: 'mid' });
    await t.to('i0H'); await t.till(() => { const g = EchoWorld._debug().gl; return g.good >= 60 && performance.now() - g.born >= 8000; }, null, 120000);   // 好好画过一阵（world.js 的 GL_OK_FRAMES / GL_OK_MS：不到 60 帧、8 秒就丢算「没画成」）
    await t.E(() => { window.__R0 = EchoWorld._debug().R; const c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(c => c.style.display !== 'none'); c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
    await t.p.waitForFunction(() => { const R = EchoWorld._debug().R; return R !== window.__R0 && R.info && R.info().render.frame > 3 && (!R.glState || R.glState() === 'ok'); }, null, { timeout: 90000 }).catch(() => {});
    await U.drawn(t.p, 3); st = await t.st();
    check(await t.E(() => EchoWorld._debug().R !== window.__R0) && st.using === 'in' && st.map === 'i0H' && st.calls > 5 && !t.errs.length, '屋里画着的时候画面丢了：重建以后还是新画风的室内 ' + JSON.stringify({ using: st.using, calls: st.calls, err: t.errs[0] }));
    // 人在户外、屋里那张丢了：悄悄拆掉，再进屋重新建
    await t.to('t0', 'door:H'); await t.E(() => { const c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(c => c.style.display === 'none'); c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); });
    await t.p.waitForFunction(() => document.querySelectorAll('#w-view canvas.w-canvas').length === 1, null, { timeout: 40000 }).catch(() => {});
    st = await t.st(); const ok = st.canv === 1 && st.using === 'open'; st = await t.to('i0C', 'mat');
    check(ok && st.using === 'in' && st.canv === 2 && st.calls > 5 && !t.errs.length, '人在户外、屋里那张画布丢了：悄悄拆掉，再进屋重新建一张 ' + JSON.stringify(st));
    await t.ctx.close();
    t = await open({ gfx: 'mid' });
    await t.E(() => { EchoWorldIn.create = () => null; }); st = await t.to('i0H');
    check(st.using === 'std' && st.calls > 3 && !t.errs.length, '新的室内建不出来：用老渲染器，不黑屏 ' + JSON.stringify({ using: st.using, calls: st.calls }));
    st = await t.to('t0', 'door:H'); check(st.using === 'open', '出门照旧'); await t.ctx.close();
    t = await open({ gfx: 'mid' });
    await t.E(() => { EchoWorldIn.create = () => { const c = document.createElement('canvas'); c.className = 'w-canvas'; document.getElementById('w-view').appendChild(c); throw new Error('in-boom'); }; }); st = await t.to('i0H');
    check(st.using === 'std' && st.canv === 2 && !t.errs.length, '建到一半抛了异常：留下的画布拿掉，用老渲染器 ' + JSON.stringify({ using: st.using, canv: st.canv }));
    await t.ctx.close();
  }

  if (on(8)) {
    for (const [vp, what] of [[{ width: 390, height: 844 }, '竖屏'], [{ width: 844, height: 390 }, '横屏']]) {
      t = await open({ gfx: 'high', vp }); const over = [], top = [0, 0];
      for (const id of ['i0H', 'i2G', 'i5G', 'i8G', 'c3', 'v2', 'h8a', 'd12a', 'u9', 'i125']) { await t.to(id); if (id === 'u9') await t.tp(36, 20, 'up'); await t.frames(4); const q = await t.st(), pk = await t.E(() => new Promise(res => { const R = EchoWorld._debug().R, M = EchoWorld._debug().M; let a = 0, b = 0, k = 0, f0 = -1; const f = () => { const i = R.info().render; if (i.frame !== f0) { f0 = i.frame; if (k > 0) { a = Math.max(a, i.triangles); b = Math.max(b, i.calls); } if (++k === 3) EchoWorld._debug().PL.x += EchoWorld._debug().PL.x > M.W / 2 ? -6 : 6; } if (k > 9) res([a, b]); else requestAnimationFrame(f); }; f(); })); q.tris = Math.max(q.tris, pk[0]); q.calls = Math.max(q.calls, pk[1]);   // 中间挪 6 格：影子图要重画，那一帧最重
        if (q.tris > 350000 || q.calls > 120 || q.using !== 'in') over.push(id + ' ' + q.tris + '/' + q.calls); top[0] = Math.max(top[0], q.tris); top[1] = Math.max(top[1], q.calls); if (id === 'i5G' || id === 'u9') await t.p.screenshot({ path: path.join(__dirname, 'screenshots', 'indoor-' + id + (vp.width > 500 ? '-l' : '') + '.png') }); }
      check(!over.length && !t.errs.length, '精美档' + what + '：都在预算里（最多 ' + top[0] + ' 个三角形、' + top[1] + ' 次 draw call）' + over.join(' | ')); await t.ctx.close();
    }
  }

  if (on(9)) {
    t = await open({ gfx: 'mid', vp: { width: 844, height: 390 } });
    await t.E(() => { EchoWorld._debug().E.S.settings.run = true; window.__gl0 = EchoErr.list().length; });
    const spot = () => t.E(() => { const R = EchoWorld._debug().R, h = R.probe().hole, c = [...document.querySelectorAll('#w-view canvas.w-canvas')].find(q => q.style.display !== 'none'); return [h[0] / c.width, h[1] / c.height]; });   // 主角的胸口在画面上的位置（0–1，y 从下往上）
    await t.to('t0', 'door:C'); await t.E(() => EchoWorld._debug().R.orbit('north'));
    await t.tp(25, 15, 'up'); await t.still(); const at = await t.dbg(); await t.p.keyboard.down('ArrowUp');
    await t.p.waitForFunction(() => EchoWorld._debug().M.id === 'i0C', null, { timeout: 30000 }).catch(() => {}); await t.p.keyboard.up('ArrowUp'); await t.frames(3); st = await t.st();
    check(st.map === 'i0C' && st.using === 'in' && at.map === 't0' && at.y === 15, '自由跑：真的跑进休息站的门，屋里是新画风 ' + JSON.stringify({ map: st.map, using: st.using }));
    const out = [], bad = []; let n = 0;
    for (const [id, spots] of [['i3A', [[12, 9], [3, 12]]], ['i5G', [[7, 10], [2, 16]]], ['i8G', [[7, 16]]], ['h8a', [[15, 12]]], ['i0H', [[4, 5]]]]) {
      await t.to(id);
      for (const [x, y] of spots) for (const a of [45, 135, 225, 315]) {
        if (await t.E(id => EchoWorld._debug().M.id !== id, id)) await t.to(id);   // 跑出门去了
        await t.tp(x, y, 'up'); await t.E(a => EchoWorld._debug().R.orbit('set', a * Math.PI / 180), a); await t.hold(['up', 'left', 'down', 'right'][n++ % 4], 450); await t.still(); await t.closeDlg(); await t.frames(3);
        const q = await t.st(), h = q.using === 'in' ? await spot() : null; if (q.map === id && q.using !== 'in') bad.push(id + '@' + a + ' ' + q.using);
        if (h && (h[0] < .08 || h[0] > .92 || h[1] < .08 || h[1] > .92)) out.push(id + ' ' + x + ',' + y + '@' + a + '° ' + h.map(v => Math.round(v * 100) + '%'));
      }
    }
    const gl = () => t.E(() => EchoErr.list().slice(window.__gl0).map(e => JSON.stringify(e).slice(0, 160)));
    check(!bad.length && !t.errs.length && !(await gl()).length, '自由跑：五种地方斜着跑 ' + n + ' 趟，一直是新画风、没有出错记录 ' + bad.concat(t.errs, await gl()).slice(0, 3).join(' | '));
    check(!out.length, '镜头斜着看（45°）时主角都在画面里' + (out.length ? '：' + out.join('，') : ''));
    // 提示「A」跟着连续的位置走：半格、地图外面半格都画得出来（原来按格子查地块，拿到小数就抛异常，连着三帧退回经典画面）
    await t.to('i3A'); await t.E(() => { const d = EchoWorld._debug(), R = d.R, d0 = R.draw; window.__un = () => { R.draw = d0; }; let k = 0; R.draw = (now, V) => d0(now, Object.assign(V, { hint: [{ x: V.px + .37, y: V.py - .62 }, { x: -.4, y: -.6 }, { x: d.M.W + .3, y: d.M.H + .7 }][k++ % 3] })); }); await t.frames(9); await t.E(() => window.__un());
    check((await t.st()).using === 'in' && !(await gl()).length && !t.errs.length, '提示落在半格上、地图外面：照样画');
    // 地图上站着的怪兽
    const mons = async () => { await t.p.waitForFunction(() => EchoWorld._debug().R.probe().p3.mons >= 2, null, { timeout: 30000 }).catch(() => {}); return (await t.probe()).p3.mons; }, mem = []; let nm = 0;
    await t.E(() => { delete EchoWorld._debug().E.S.world.flags['s:ch8']; });   // 这一章过了笼子就空了
    for (let k = 0; k < 4; k++) { await t.to('h8b'); await t.tp(3, 5, 'up'); nm = await mons(); await t.frames(3); mem.push((await t.st()).mem); await t.to('i0H'); await t.frames(3); mem.push((await t.st()).mem); }
    const left = (await t.probe()).p3.mons; check(nm >= 2 && !left, '嘘声团基地笼子里的怪兽是会动的 3D 模型（' + nm + ' 只），换了地图收掉（剩 ' + left + '）');
    check(mem[6] <= mem[2] && mem[7] <= mem[3], '带怪兽的地图来回走四趟，显存没有变多 ' + mem.join(' → '));
    // 说话时对话框占了画面下面一截：主角往上让，说完回原处
    await t.to('i1H'); const p0 = await t.E(() => { const M = EchoWorld._debug().M, q = M.npcs.find(n => M.grid[n.y + 1] && EchoMaps.WALK.includes(M.grid[n.y + 1][n.x])); return [q.x, q.y + 1]; });
    await t.E(() => EchoWorld._debug().R.orbit('north')); await t.tp(p0[0], p0[1], 'up'); await t.still(); const a0 = await spot(); await t.p.keyboard.press('Enter'); await t.p.waitForFunction(() => !!EchoWorld._debug().dlg, null, { timeout: 30000 }).catch(() => {}); await t.still(); const a1 = await spot(), dlg = (await t.dbg()).dlg; await t.closeDlg(); await t.still(); const a2 = await spot();
    check(dlg && a1[1] > a0[1] + .05 && Math.abs(a2[1] - a0[1]) < .03, '横屏说话：主角在画面上往上让开对话框，说完回原处 ' + [a0, a1, a2].map(q => Math.round(q[1] * 100) + '%').join(' → '));
    check(!t.errs.length, '自由跑这一段没有报错' + (t.errs[0] ? '：' + t.errs[0] : '')); await t.ctx.close();
  }

  await b.close(); s.close();
  console.log(fails ? '\n✗ ' + fails + ' 项没过' : '\n✓ 室内新画风全部通过');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
