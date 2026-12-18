// 回声岛 · 战斗特效库（能量系）：电 spark、心灵 psychic、龙 dragon、幽灵 ghost、黑暗 dark、毒 poison
// 登记到 window.BattleFX.types[type] = { charge?, release, impact?, after?, physical?, lunge?, ult?, generic? }（规格见 tools/FX_SPEC.md §2–§6、§10）：
//   release(kit, ctx) 放出招式，**必须在命中那一刻 resolve**；charge 不 await；impact / after 在后台跑；命中的大图、光、慢动作由 battle3d.js 的通用命中做（HITS）
// 2026-12-18 第三版：全部改用工具箱（battle-fx-kit.js）和手画的图（kit.paint，assets/fx/paint.webp）：
//   电   小 Spark Zap 一颗电球，打中乱窜电弧          中 Bolt Beam 粗电流冲过去、缠着电它          大 Storm Strike 乌云压顶，三道落雷，最后一道最粗
//   心灵 小 Mind Poke 一圈圈念力波点过去              中 Dream Wave 彩带一样的梦波，把它晃晕      大 Star Mind 一圈星星绕着它，越转越紧，一起炸开
//   龙   小 Scale Swipe 冲过去一爪                    中 Drake Flame 一口龙焰喷过去               大 Legend Roar 一声吼，两条光龙盘旋着俯冲下来
//   幽灵 小 Spooky Tap 鬼火飘过去拍一下                中 Ghost Lantern 鬼火灯笼围着转、一起扑上去  大 Phantom Night 地上开一个洞，鬼影和眼睛全冒出来
//   黑暗 小 Sneak Swipe 闪到跟前划两下                中 Night Fang 一张影子大嘴合上              大 Dark Eclipse 黑太阳升起来，砸成一片黑
//   毒   小 Toxic Drop 一滴毒液                        中 Sludge Spray 一股毒浆喷一脸              大 Venom Storm 毒龙卷 + 酸雨
// 安全（FX_SPEC §6）：这里不放全屏闪，闪电一秒不超过三下；「减弱动态效果」时不把对手托起来
(function () {
  'use strict';
  const BFX = window.BattleFX = window.BattleFX || { types: {}, support: {} };
  const T = BFX.types = BFX.types || {}, TAU = Math.PI * 2;
  const on = (kit, ctx) => BFX.on(kit, ctx), orbOver = (...a) => BFX.orbOver(...a), pick = a => a[Math.floor(Math.random() * a.length)];

  // ======================= 电 =======================
  const EL = { col: '#f5a800', col2: '#fff3a0' };
  const sparks = (kit, at, n, sp) => { const { rnd } = kit; kit.sprites(['spark', 'star4', 'arc2'], n, i => ({ at, vel: kit.sph(rnd(1.6, 4) * (sp || 1)), drag: 2.4, size: i % 3 === 2 ? rnd(.3, .5) : rnd(.1, .24), spin: rnd(-9, 9), life: rnd(.3, .6), ...EL })); };
  const zap = (kit, a, b, w, life) => kit.lightning(a, b, { col: '#ffcf1a', width: w || .05, branches: 2, life: life || .2, jag: .4 });
  async function sparkZap(kit, ctx) {
    const { A, B, rnd, q, wait } = on(kit, ctx);
    await kit.volley(A, B, { name: 'elecorb', ms: 240, size: .85 * q, spin: 16, curve: .25, trail: { names: ['arc1', 'spark', 'arc3'], every: 18, size: .42, life: .2, ...EL }, ribbon: { ...EL, width: .24 } });
    for (let i = 0; i < 2; i++) zap(kit, B.clone().add(kit.sph(.2)), B.clone().add(kit.sph(rnd(.6, .9) * q)), .035, .24);
    kit.paint('arcs', B, { size: 1.5 * q, from: .5, life: .36, rot: rnd(0, 6), spin: 3 });
    await wait(40);
  }
  async function boltBeam(kit, ctx) {
    const { V, A, B, F, H, q, wait, rnd, dir } = on(kit, ctx);
    // 嘴边先聚一颗电球，粗电流一下子冲过去，外面缠着乱窜的电弧
    kit.paint('elecorb', A, { size: 1.15 * q, from: .2, life: .72, spin: 14, push: .3 }); kit.paint('ringlow', A, { size: .8, life: .3, grow: 1.8, rot: 1.4, ...EL });
    await wait(130);
    kit.beam2(A, B, { ...EL, width: .34 * q, life: .6, wobble: .5, rings: 3, hit: 2.4 });
    const zig = () => { const k = rnd(.15, .5), a = A.clone().lerp(B, k).add(V(0, rnd(-.2, .2), 0)), b = A.clone().lerp(B, Math.min(1, k + rnd(.3, .5))).add(V(0, rnd(-.35, .35), 0)); zap(kit, a, b, .03, .16); };
    for (let i = 0; i < 4; i++) kit.later(60 + i * 100, zig);
    kit.sprites(['arc1', 'arc2', 'arc3'], 12, i => ({ at: A.clone().lerp(B, rnd(0, 1)).add(kit.sph(.16)), vel: dir.clone().multiplyScalar(2), size: rnd(.4, .7) * q, rot: rnd(0, 6), life: .18, delay: i * .03, ...EL }));
    await wait(150);
    // 电流缠住它：两圈电弧转着往上爬
    kit.paints('arcs', 3, i => ({ at: V(F.x, F.y + H * (.25 + i * .28), F.z), size: 1.5 * q, from: .5, rot: i * 2, spin: i % 2 ? 7 : -7, life: .42, delay: i * .05, push: i % 2 ? .5 : -.2 }));
    await wait(140);
  }
  async function stormStrike(kit, ctx) {
    const { V, rnd, other, F, H, q, wait, up } = on(kit, ctx), orb = ctx._orb, p0 = orb ? orb.top() : kit.center(ctx.side); ctx._orb = null; if (orb) orb.stop();
    up(1.2, 380);
    const sky = V(F.x, F.y + 3.5 * q + .6, F.z), bolt = (dx, dz, w, big) => {
      const g = V(F.x + dx, 0, F.z + dz); g.y = kit.stage.y(g.x, g.z) + .04; const top = V(F.x + dx * .4 + rnd(-.3, .3), sky.y - .1, F.z + dz * .4), d = top.y - g.y;
      kit.lightning(top, g, { col: '#ffcf1a', width: w, branches: big ? 5 : 3, life: big ? .36 : .24, jag: .32 });
      // 手画的闪电叠在上面：下半截碰地
      // 劈中它的那一道（big）：手画的闪电和炸开的光都放在它身后，粗光柱不从它身上横穿过去（以前白光柱盖住它约 0.3 秒）
      kit.paint('bolt', g, { size: d * 1.05, from: .85, aspect: big ? .62 : .44, life: big ? .34 : .22, fadeOut: .45, mirror: Math.random() < .5, push: big ? -.6 * q : -.1 });
      kit.paint('elecburst', g.clone().setY(g.y + .15), { size: (big ? 1.6 : 1.1) * q, from: .3, life: .3, rot: rnd(0, 6), push: big ? -.5 : .1, opacity: big ? .8 : .9 }); kit.sprite('ring', g, { flat: true, size: .8, grow: big ? 5 : 3, life: .4, ...EL });
      kit.light(g.clone().setY(g.y + .6), { col: '#ffd23a', intensity: big ? 4 : 5, dist: 5, life: .22 }); kit.stage.scar(g, { kind: 'scorch', r: big ? .9 * q : .4 }); kit.stage.shock(g, { r: big ? 4 : 1.8, amt: big ? .9 : .5 });
    };
    // 1. 电球窜上天，乌云压下来
    kit.paint('elecorb', p0, { size: 1.1, life: .28, vel: V(ctx.dir.x * 4, 14, ctx.dir.z * 4), spin: 16, center: true });
    kit.sprites(['puff1', 'puff2', 'puff3'], 18, i => { const a = i / 18 * TAU, r = rnd(.5, 1.7) * q; return { at: V(sky.x + Math.cos(a) * r, sky.y + rnd(-.12, .3), sky.z + Math.sin(a) * r * .7), vel: V(-Math.cos(a) * .25, 0, 0), size: rnd(1.1, 1.8) * q, grow: 1.25, life: 1.5, fadeIn: .2, fadeOut: .7, delay: rnd(0, .12), spin: rnd(-.3, .3), col: '#3b4263', col2: '#9aa6cf', push: 0 }; });
    kit.circle(other, { type: 'spark', ...EL, r: 1.35 * q, life: 1.5, wall: .4 }); kit.sprites('arc2', 8, i => ({ at: V(sky.x + rnd(-1, 1), sky.y - .1, sky.z + rnd(-.5, .5)), size: rnd(.5, .9), rot: rnd(0, 6), life: .18, delay: .12 + i * .06, ...EL }));
    await wait(270);
    // 2. 两道先劈在两边，最粗的一道劈中它（隔开 200 多毫秒，一秒不超过三下）
    bolt(-.85 * q, -.35, .09); kit.sfx('spark', 'impact', 0); await wait(210);
    bolt(.85 * q, .3, .1); await wait(250);
    bolt(0, 0, .2, true); kit.paints('arcs', 3, i => ({ at: V(F.x, F.y + H * (.2 + i * .35), F.z), size: 1.5 * q, from: .5, rot: i * 2, spin: i % 2 ? 6 : -6, life: .55, delay: .08 + i * .07, opacity: .8, push: -.2 - i * .15 }));   // 晚一点、淡一点、都在它身后：和命中的那一团错开，黄光不糊满屏、不盖住它
    kit.shake(.32);
  }
  T.spark = {
    generic: { wave: false, flash: false },
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx), c = kit.center(side);
      kit.sprites(['spark', 'star4', 'arc1'], 8 + t * 8, i => ({ at: f, orbit: [rnd(.4, .85), rnd(0, TAU), rnd(.4, 1.5), rnd(3, 6), .5], size: i % 3 === 2 ? rnd(.3, .5) : rnd(.1, .22), life: rnd(.25, .5), delay: rnd(0, .2 + t * .3), spin: 5, ...EL }));
      kit.paints('arcs', 1 + t, i => ({ at: c, size: (1.1 + h * .4), from: .6, rot: i * 1.7, spin: i % 2 ? 5 : -5, life: .34, delay: i * .18, opacity: .85 }));
      if (t === 2) ctx._orb = orbOver(kit, side, 'elecorb', { size: 1.25, life: 2.3, spin: 9, bits: ['arc1', 'spark', 'arc3'], glow: '#ffb300' });
    },
    release: (kit, ctx) => [sparkZap, boltBeam, stormStrike][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, q, rnd } = on(kit, ctx); sparks(kit, B, 8 + t * 9, 1 + t * .25); for (let i = 0; i < 1 + t; i++) kit.later(60 + i * 110, () => zap(kit, kit.center(ctx.other).add(kit.sph(.3 * q)), kit.center(ctx.other).add(kit.sph(rnd(.6, .9) * q)), .03, .2)); if (t) kit.shockwave(F, { ...EL, r1: 1.5 + t * .7, life: .48, thick: .15, cover: .6 }); if (t === 1) kit.stage.scar(F, { kind: 'scorch', r: .7 * q }); },
    // 身上残留的电：隔一会儿啪一下
    async after(kit, ctx) { const t = ctx.tier, { rnd, q, wait } = on(kit, ctx); for (let i = 0; i < 2 + t; i++) { await wait(230 + i * 40); if (!kit.mon(ctx.other)) return; const c = kit.center(ctx.other); zap(kit, c.clone().add(kit.sph(.45 * q)), c.clone().add(kit.sph(.45 * q)), .022, .16); kit.sprites('spark', 4, () => ({ at: c, vel: kit.sph(rnd(.8, 1.8)), size: rnd(.08, .14), life: .3, ...EL })); } },
  };

  // ======================= 心灵 =======================
  const PS = { col: '#e0409a', col2: '#ffd0f0' }, PV = { col: '#8a4dff', col2: '#f0d8ff' }, RAINBOW = ['#ff5ea8', '#b25cff', '#5ea8ff', '#5fd9c8', '#ffc53d'];
  async function mindPoke(kit, ctx) {
    const { V, A, B, q, wait, rnd } = on(kit, ctx);
    // 眼睛一亮，念力波一圈接一圈推过去
    kit.sprite('eye', A.clone().setY(A.y + .3), { size: .9, from: .3, life: .36, ...PS, layer: 'top' });
    for (let i = 0; i < 4; i++) kit.later(i * 55, () => { const h = kit.sprite('ripple', A, { size: .95 * q, from: .35, life: .3, fadeOut: .7, aspect: .55, ...(i % 2 ? PV : PS) }); kit.tween(230, k => h.move(V(0, 0, 0).lerpVectors(A, B, k))); });
    await wait(240);
    kit.sprites(['star8', 'ring'], 6, i => ({ at: B, size: rnd(.3, .6), grow: 1.8, rot: i, life: .35, delay: i * .03, ...(i % 2 ? PV : PS) }));
    await wait(60);
  }
  async function dreamWave(kit, ctx) {
    const { V, rnd, A, B, F, H, q, lat, wait, other } = on(kit, ctx), mon = kit.mon(other), ms = 420;
    // 三条彩带扭着飞过去
    [0, 1, 2].forEach(i => kit.ribbon((t, out) => { const k = t, a = k * 9 + i * 2.1, w = Math.sin(k * Math.PI) * .42; return out.lerpVectors(A, B, k).addScaledVector(lat, Math.cos(a) * w).setY(A.y + (B.y - A.y) * k + Math.sin(a) * w + Math.sin(k * Math.PI) * .35); }, { col: RAINBOW[i], col2: '#fff0fb', width: .3, life: .75, tail: .8, cover: .7 }));
    kit.march(kit.feet(ctx.side), F, 6, ms, (p, i) => kit.sprites(['star4', 'bubble', 'ring'], 4, () => ({ at: V(p.x, A.y + rnd(-.3, .5), p.z), vel: V(0, rnd(.2, .7), 0), size: rnd(.14, .34), life: rnd(.5, .8), spin: 3, col: RAINBOW[(i + 1) % 5], col2: '#fff0fb' })));
    await wait(ms); kit.sfx('psychic', 'impact', 0);
    // 裹住它、轻轻浮起来晃
    kit.circle(other, { type: 'psychic', ...PS, r: 1.2 * q, life: 1, wall: .5 }); kit.paints('sparkswirl', 2, i => ({ at: V(F.x, F.y + H * .5, F.z), size: 2.3 * q, from: .3, life: .55, rot: i * 1.6, spin: i ? -6 : 6, push: i ? .5 : -.6, ...(i ? PV : PS), mix: .85 }));
    await kit.tween(300, k => { if (!kit.RM) { mon.off.y = .28 * Math.sin(k * Math.PI * .75); mon.off.x = Math.sin(k * 14) * .05; } }); mon.off.set(0, 0, 0);
  }
  async function starMind(kit, ctx) {
    const { V, rnd, other, F, H, q, wait, up } = on(kit, ctx), mon = kit.mon(other), orb = ctx._orb; ctx._orb = null; if (orb) orb.stop(.2);
    up(.55, 420); const c = V(F.x, F.y + H * .55 + (kit.RM ? 0 : .35), F.z), R = 1.5 * q;
    // 1. 罩进一个星空球里，浮起来；一圈大星星绕着它
    kit.circle(other, { type: 'psychic', ...PV, r: 1.5 * q, life: 1.6, wall: .8 });
    kit.shell(c, { ...PV, r0: .4, r1: 1.25 * q, life: 1.05, noise: .35, hold: 1, opacity: .6, cover: .45 });
    // 大星星不发白、转得慢一点：横屏镜头近，六颗白芯的大星星又自转又飞快地绕，半秒多里一成多的画面每帧忽明忽暗（像一大片在闪）
    const stars = [0, 1, 2, 3, 4, 5].map(i => ({ i, h: kit.paint('hitstar', c, { size: .62 * q, from: .2, life: 1, fadeOut: .95, spin: 1.6, center: true, push: 0, col: RAINBOW[i % 5], col2: '#ffd8ee', mix: .9, hot: 0, opacity: .85 }) })); const pos = V(0, 0, 0);
    const place = (rr, an) => stars.forEach(s => { const a = an + s.i / 6 * TAU; s.h.move(pos.set(c.x + Math.cos(a) * rr, c.y + Math.sin(a * 2) * .22 * q, c.z + Math.sin(a) * rr * .8)); });
    kit.sprites(['star4', 'star8'], 16, i => ({ at: V(F.x, F.y + .1, F.z), orbit: [rnd(.8, 1.7) * q, rnd(0, TAU), rnd(.2, 2.2), rnd(2.5, 4), .6], size: rnd(.12, .26), spin: 1.5, life: rnd(.5, .9), delay: rnd(0, .3), col: pick(RAINBOW), col2: '#fff3fb' }));
    await kit.tween(520, k => { place(R * (.4 + .6 * kit.EZ.out(Math.min(1, k * 2))), k * 2.6); if (!kit.RM) mon.off.y = .35 * kit.EZ.out(k); });
    // 2. 越转越快、往里一收
    kit.sfx('psychic', 'impact', 0);
    await kit.tween(240, k => { place(R * (1 - k * k * .92), 2.6 + k * k * 3.4); if (!kit.RM) mon.off.y = .35 + .08 * k; });
    stars.forEach(s => s.h.stop(.02));
    // 3. 一起炸开
    kit.paints('sparkswirl', 2, i => ({ at: c, size: 3.4 * q, from: .15, life: .7, rot: i * 1.8, spin: i ? -3 : 3, push: i ? -.5 : -1, ...(i ? PV : PS), mix: .85 }));   // 两圈都在它身后炸开（以前一圈在前面，整整 0.7 秒盖在它身上）
    kit.sprites('star8', 20, i => { const a = i / 20 * TAU; return { at: c, vel: V(Math.cos(a) * rnd(3, 5), Math.sin(a) * rnd(2, 4), Math.sin(a * 3) * 2), drag: 2, size: rnd(.22, .48), spin: rnd(-8, 8), life: rnd(.6, 1.1), col: pick(RAINBOW), col2: '#ffffff' }; });
    kit.tween(120, k => { if (!kit.RM) mon.off.y = .43 * (1 - k * k); }); kit.shake(.3);
  }
  T.psychic = {
    generic: { wave: false },
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f } = on(kit, ctx);
      kit.sprites(['star4', 'ring', 'star8'], 8 + t * 8, i => ({ at: f, orbit: [rnd(.5, .95), rnd(0, TAU), rnd(.5, 1.6), rnd(2, 4), .5], size: rnd(.14, .28), life: rnd(.5, .8), delay: rnd(0, .15 + t * .25), ...(i % 2 ? PV : PS) }));
      if (t === 2) ctx._orb = orbOver(kit, side, 'sparkswirl', { size: 1.4, life: 2.3, spin: 4, bits: ['star4', 'star8'], ...PS });
    },
    release: (kit, ctx) => [mindPoke, dreamWave, starMind][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, rnd } = on(kit, ctx); kit.sprites(['star8', 'ring'], 6 + t * 7, () => ({ at: B, vel: kit.sph(rnd(1, 2.6)), drag: 1.6, size: rnd(.16, .34), spin: 4, life: rnd(.5, .9), col: pick(RAINBOW), col2: '#fff3fb' })); if (t) kit.shockwave(F, { ...PS, r1: 1.5 + t * .7, life: .55, thick: .13, cover: .6 }); },
    async after(kit, ctx) { const t = ctx.tier, { V, rnd, F, H, wait } = on(kit, ctx); await wait(260); kit.sprites('star4', 4 + t * 7, () => ({ at: V(F.x + rnd(-.9, .9), F.y + rnd(.2, H * 1.2), F.z + rnd(-.6, .6)), vel: V(0, rnd(.3, .7), 0), size: rnd(.1, .22), spin: 3, life: rnd(.8, 1.4), delay: rnd(0, .4), col: pick(RAINBOW), col2: '#fff3fb' })); },
  };

  // ======================= 龙 =======================
  const DR = { col: '#4a3ad6', col2: '#a8c8ff' }, DF = { col: '#5a3ae0', col2: '#ff9ad0' };
  const scales = (kit, at, n) => { const { rnd } = kit; kit.sprites(['scale', 'spark'], n, () => ({ at, vel: kit.sph(rnd(1.4, 3.4)).add(kit.V(0, .8, 0)), grav: -3, drag: 1.4, size: rnd(.12, .28), spin: rnd(-8, 8), life: rnd(.5, .9), ...DR })); };
  async function scaleSwipe(kit, ctx) {
    const { B, q, mir, wait, scr, rnd } = on(kit, ctx);
    kit.paint('claws', B, { size: 1.9 * q, from: .55, life: .32, mirror: mir, ...DR, mix: .85, push: .7 });
    kit.slash(B.clone().add(scr(0, .1)), { ...DR, len: 2 * q, rot: mir ? -.7 : .7, dir: mir ? 1 : -1, life: .32 }); scales(kit, B, 8); kit.sprites('flame1', 4, () => ({ at: B, vel: kit.sph(rnd(.6, 1.4)), size: rnd(.3, .5) * q, life: .35, ...DF }));
    await wait(60);
  }
  async function drakeFlame(kit, ctx) {
    const { V, rnd, dir, A, B, F, q, wait, H } = on(kit, ctx), n = 15, ms = 440;
    // 一口龙焰：一团接一团越喷越大，烧到它身上往两边翻
    kit.paint('ringlow', A, { size: 1, life: .32, grow: 1.7, rot: 1.4, ...DR });
    kit.beam2(A, B, { ...DF, width: .3 * q, life: .6, wobble: .9, rings: 2, hit: 2 });
    for (let i = 0; i < n; i++) kit.later(i * ms / n, () => { const L = A.distanceTo(B), v = L / .3; kit.paints(i % 3 ? ['fireball'] : ['fireball', 'darkflame'], i % 3 ? 1 : 2, () => ({ at: A.clone().add(kit.sph(.06)), vel: dir.clone().multiplyScalar(v).add(V(0, (B.y - A.y) / .3 + rnd(-.3, .5), 0)).add(kit.sph(.4)), size: rnd(.7, 1) * q, from: .3, rot: rnd(0, 6), spin: rnd(-9, 9), life: rnd(.32, .4), center: true, col: pick(['#5a3ae0', '#3a5af0', '#8a3ae0']), col2: '#ffb0d8', mix: .88 })); });
    kit.light(A.clone().lerp(B, .5), { col: '#8a7aff', intensity: 8, dist: 5, life: .6 }); await wait(310); kit.sfx('dragon', 'impact', 0);
    kit.paints('darkflame', 7, i => ({ at: kit.around(F, .5 * q, i, 7), size: rnd(.8, 1.2) * q, from: .2, life: rnd(.5, .75), delay: i * .02, mirror: i % 2 > 0, col: '#4a3ae0', col2: '#ffa8d8', mix: .85 })); kit.sprites('embers', 6, () => ({ at: V(F.x, F.y + H * .5, F.z), vel: kit.sph(1.4), size: rnd(.6, 1), life: .5, ...DF }));
    await wait(150);
  }
  async function legendRoar(kit, ctx) {
    const { V, rnd, dir, side, other, f, F, H, h, q, wait, up } = on(kit, ctx), orb = ctx._orb, p0 = orb ? orb.top() : kit.center(side); ctx._orb = null; if (orb) orb.stop(); const c = kit.center(side).addScaledVector(dir, .35);
    // 1. 一声吼：一圈圈声浪推过去
    for (let i = 0; i < 4; i++) kit.later(i * 70, () => { const r = kit.sprite('ripple', c, { size: 1.5 * q, from: .3, grow: 1.9, life: .42, fadeOut: .5, aspect: .6, ...DR }); kit.tween(360, k => r.move(c.clone().addScaledVector(dir, k * 2.4))); });
    kit.stage.shock(f, { r: 3.5, amt: .8 }); kit.stage.wind(dir.x, dir.z, 1, 700); kit.shake(.1); kit.sprites(['dust1', 'puff1'], 8, i => ({ at: kit.around(side, .5 + h * .2, i, 8, .1), vel: V(Math.cos(i) * 1.4, .5, Math.sin(i) * 1.4), drag: 2, size: rnd(.4, .6), grow: 1.7, life: .6, col: '#8a86b0', col2: '#dcd8f4' }));
    await wait(230); up(1.15, 380);
    // 2. 两条光龙绞着冲上天，再盘旋着俯冲下来
    const S = V(F.x - dir.x * .8, F.y + 4.6 * q, F.z - .6), E = V(F.x, F.y + H * .45, F.z), path = (k, ph, out) => {
      if (k < .42) { const u = k / .42; out.lerpVectors(p0, S, u); out.y += Math.sin(u * Math.PI) * .8; } else { const u = (k - .42) / .58; out.lerpVectors(S, E, u * u * (3 - 2 * u)); }
      const a = k * 15 + ph, w = .5 * q * Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - k * k * .85); return out.add(V(Math.cos(a) * w, Math.sin(a) * w * .4, Math.sin(a) * w));
    };
    const ms = 620; [0, Math.PI].forEach((ph, i) => {
      const p = V(0, 0, 0); let live = true; kit.ribbon((t, out) => path(t, ph, out), { col: i ? '#7a3ae0' : '#2f5af0', col2: i ? '#ffb8e0' : '#c0e8ff', width: .62 * q, life: ms / 1000 * 1.45, tail: .45, cover: .75, ease: false });   // 头正好在 ms 时扎进它身体（life = ms ×（1 + tail））；尾巴短一点，扎进去以后光龙在它身上只留约 0.28 秒（以前 tail .65、留 0.4 秒，把它整个盖住）
      const hd = kit.paint('darkflame', path(0, ph, p).clone(), { size: 1.15 * q, life: ms / 1000 + .1, fadeOut: .95, center: true, spin: 8, col: i ? '#7a3ae0' : '#2f5af0', col2: i ? '#ffd0ec' : '#d8f2ff', mix: .85 }); let lk = 0;
      kit.tween(ms, k => { if (!live) return; hd.move(path(k, ph, p)); if (k - lk > .035) { lk = k; kit.sprites(['scale', 'flame1', 'star4'], 3, () => ({ at: p.clone().add(kit.sph(.12)), vel: kit.sph(.5), size: rnd(.18, .4), life: rnd(.35, .6), spin: 5, ...(i ? DF : DR) })); } }).then(() => { live = false; hd.stop(.03); });
    });
    kit.circle(other, { type: 'dragon', ...DR, r: 1.5 * q, life: 1.5, wall: .6 });
    await wait(ms - 10); kit.sfx('dragon', 'impact', 0);
    // 3. 蓝紫色的大爆炸 + 一圈龙焰
    kit.pillar(F, { style: 'fire', r: .5 * q, h: 3.6 * q, life: .85, reveal: .1, col: '#4a3ae0', col2: '#ffb0e0' });   // 一冲上去就从中间让开，看得见里面挨打的是谁
    kit.paints('darkflame', 10, i => { const p = kit.around(F, .7 * q, i, 10), v = p.clone().sub(F).setY(0).normalize().multiplyScalar(rnd(1.4, 2.4)); return { at: p, vel: v, drag: 3, size: rnd(.9, 1.4) * q, from: .25, life: rnd(.55, .85), mirror: i % 2 > 0, col: i % 2 ? '#7a3ae0' : '#2f5af0', col2: '#ffc0e4', mix: .85 }; });
    kit.shake(.36);
  }
  T.dragon = {
    generic: { wave: false }, lunge: t => (t === 0 ? { to: .72, ms: 170, stay: 170, col: '#a8b4ff' } : false),
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx), n = 3 + t * 2;
      kit.paints('darkflame', n, i => ({ at: kit.around(side, .5 + h * .18, i, n), size: rnd(.34, .5) * (1 + t * .2), from: .2, life: rnd(.4, .6) + t * .15, delay: rnd(0, .15), mirror: i % 2 > 0, col: '#4a3ae0', col2: '#c0b8ff', mix: .85 }));
      kit.sprites(['scale', 'spark'], 8 + t * 8, () => ({ at: f, orbit: [rnd(.5, .9), rnd(0, TAU), rnd(.7, 1.8), rnd(3, 5), .5], size: rnd(.12, .26), spin: 6, life: rnd(.45, .75), delay: rnd(0, .15 + t * .25), ...DR }));
      if (t === 2) ctx._orb = orbOver(kit, side, 'fireball', { size: 1.3, life: 2.3, spin: 6, bits: ['scale', 'flame1', 'star4'], col: '#4a3ae0', col2: '#ffb0e0' });
    },
    release: (kit, ctx) => [scaleSwipe, drakeFlame, legendRoar][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, q } = on(kit, ctx); scales(kit, B, 6 + t * 9); if (t) { kit.shockwave(F, { ...DR, r1: 1.5 + t * .75, life: .5, thick: .16, cover: .6 }); if (t === 1) kit.stage.scar(F, { kind: 'scorch', r: .8 * q }); } },
    async after(kit, ctx) { const t = ctx.tier, { V, rnd, F, q, wait } = on(kit, ctx); await wait(300); if (t) kit.paints('darkflame', 1 + t * 2, i => ({ at: kit.around(F, rnd(.5, .9) * q, i, 1 + t * 2), size: rnd(.3, .5) * q, from: .3, life: rnd(.8, 1.3), col: '#4a3ae0', col2: '#ffb0e0', mix: .85, mirror: i % 2 > 0 })); kit.sprites('scale', 3 + t * 5, () => ({ at: V(F.x + rnd(-.8, .8), F.y + rnd(1, 2.2), F.z + rnd(-.6, .6)), vel: V(rnd(-.3, .3), -rnd(.4, .8), 0), size: rnd(.1, .18), spin: 4, life: rnd(1, 1.5), ...DR })); },
  };

  // ======================= 幽灵 =======================
  const GH = { col: '#6a3fd0', col2: '#d8c0ff' }, GG = { col: '#2fa88a', col2: '#c8ffe8' };
  function spookyTap(kit, ctx) {
    const { A, B, q, rnd } = on(kit, ctx);
    return kit.volley(A, B, { name: 'darkflame', n: 3, gap: 80, ms: 330, on: 1, size: .75 * q, spin: 0, rot: null, curve: .9, arc: .3, spread: .12, trail: { names: ['wisp1', 'wisp2'], every: 24, size: .32, life: .45, ...GH, drift: 1 }, ribbon: { ...GH, width: .18 },
      onHit(p, i) { kit.sprite(i === 1 ? 'eye' : 'wisp2', p, { size: (i === 1 ? .9 : .7) * q, from: .4, life: .3, ...GH, layer: 'top', push: .7 }); kit.sprites('wisp1', 4, () => ({ at: p, vel: kit.sph(rnd(.6, 1.6)), drag: 1, size: rnd(.2, .4), life: rnd(.4, .6), ...GH })); } });
  }
  async function ghostLantern(kit, ctx) {
    const { V, rnd, A, F, H, q, wait } = on(kit, ctx), N = 6, c = V(F.x, F.y + H * .5, F.z), ls = [], p = V(0, 0, 0); let R = 1.25 * q;
    kit.mood(.45, { ms: 260, hold: 900 });
    // 灯笼一盏一盏飘过去，围成一圈
    for (let i = 0; i < N; i++) { const hd = kit.paint('darkflame', A, { size: .68 * q, from: .2, life: 1.3, fadeOut: .95, center: true, push: 0 }), gl = kit.sprite('glow', A, { size: 1.1 * q, life: 1.3, opacity: .6, ...GH, push: -.2 }); ls.push({ i, hd, gl }); }
    const put = (k, spin, r) => ls.forEach(l => { const a = l.i / N * TAU + spin, e = Math.min(1, Math.max(0, k * 1.5 - l.i * .08)); p.set(c.x + Math.cos(a) * r, c.y + Math.sin(a * 2) * .25, c.z + Math.sin(a) * r * .8); p.lerp(A, 1 - kit.EZ.io(e)); p.y += Math.sin(e * Math.PI) * .4; l.hd.move(p); l.gl.move(p); if (Math.random() < .25) kit.sprite(pick(['wisp1', 'wisp2']), p, { size: rnd(.18, .32), vel: V(0, .7, 0), life: .45, ...GH }); });
    await kit.tween(430, k => put(k, k * 2.2, R)); kit.circle(ctx.other, { type: 'ghost', ...GH, r: 1.25 * q, life: .9, wall: .5 });
    // 转快、一起扑上去
    await kit.tween(250, k => put(1, 2.2 + k * k * 5, R * (1 - k * k * .9))); ls.forEach(l => { l.hd.stop(.03); l.gl.stop(.06); });
    kit.paint('wisps', c, { size: 2.4 * q, from: .3, life: .6, spin: 2, push: .4 });
  }
  async function phantomNight(kit, ctx) {
    const { V, rnd, other, F, H, q, wait, up, scr } = on(kit, ctx), c = V(F.x, F.y + H * .5, F.z), orb = ctx._orb; ctx._orb = null; if (orb) orb.stop(.2);
    // 1. 天黑下来，脚下开一个洞
    up(.7, 420); kit.circle(other, { type: 'ghost', ...GH, r: 1.6 * q, life: 1.9, wall: .7 }); kit.sprite('void', F.clone().setY(F.y + .05), { flat: true, size: 3.2 * q, from: .1, life: 1.7, fadeOut: .85, spin: -2, col: '#1a0f36', col2: '#8a5aff', cover: 1 });
    await wait(170);
    // 2. 鬼影一只只从洞里冒出来，黑地里睁开一双双眼睛
    kit.paints('darkflame', 9, i => ({ at: kit.around(F, 1.05 * q, i, 9), size: rnd(.9, 1.4) * q, from: .1, life: 1.1, delay: i * .03, mirror: i % 2 > 0 }));
    for (let i = 0; i < 5; i++) kit.later(60 + i * 70, () => { const a = i / 5 * TAU, r = 1.35 * q; kit.paint('wisps', V(F.x + Math.cos(a) * r, F.y + .3, F.z + Math.sin(a) * r * .7), { size: 1.2 * q, from: .2, vel: V(0, 2.4, 0), drag: 1, life: .75, spin: i % 2 ? 1 : -1 }); kit.sprite('eye', c.clone().add(scr(Math.cos(a * 1.3 + .6) * 1.5 * q, Math.sin(a * 1.3 + .6) * .9 * q + .35)), { size: rnd(.6, .85) * q, from: .1, life: .62, fadeIn: .12, col: '#8a4dff', col2: '#f2e2ff', layer: 'top', push: 1 }); });
    await wait(480); kit.sfx('ghost', 'impact', 0);
    // 3. 四面八方一起穿过去
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, s = c.clone().add(V(Math.cos(a) * 2.2 * q, rnd(.1, .7), Math.sin(a) * 1.6 * q)), e = c.clone().multiplyScalar(2).sub(s); kit.later(i * 45, () => kit.volley(s, e, { name: 'darkorb', ms: 300, size: .9 * q, spin: 9, trail: { names: ['wisp1', 'wisp2'], every: 20, size: .34, life: .35, ...GH }, ribbon: { ...GH, width: .32 } })); }
    await wait(330);
    kit.paint('darkburst', c, { size: 3.2 * q, from: .15, life: .7, rot: rnd(0, 6), spin: 1, push: -.8 }); kit.sprites(['wisp1', 'wisp2'], 24, () => ({ at: c, vel: kit.sph(rnd(1.6, 3.6)).add(V(0, 1, 0)), drag: 1.4, size: rnd(.3, .6), life: rnd(.6, 1.1), ...GH })); kit.shake(.3);
  }
  T.ghost = {
    generic: { wave: false },
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx), n = 2 + t * 2;
      kit.paints('darkflame', n, i => ({ at: kit.around(side, .6 + h * .18, i, n, .2), size: rnd(.3, .45), from: .2, life: rnd(.5, .7) + t * .15, delay: rnd(0, .15), vel: kit.V(0, .5, 0), mirror: i % 2 > 0 }));
      kit.sprites(['wisp1', 'wisp2'], 8 + t * 7, () => ({ at: f, orbit: [rnd(.5, .95), rnd(0, TAU), rnd(.6, 1.6), rnd(-3, 3), .4], size: rnd(.18, .36), life: rnd(.5, .8), delay: rnd(0, .15 + t * .25), ...GH }));
      if (t === 2) ctx._orb = orbOver(kit, side, 'darkorb', { size: 1.25, life: 2.3, spin: 4, bits: ['wisp1', 'wisp2', 'star4'], glow: '#7a4ae0' });
    },
    release: (kit, ctx) => [spookyTap, ghostLantern, phantomNight][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, rnd } = on(kit, ctx); kit.sprites(['wisp1', 'wisp2'], 5 + t * 6, () => ({ at: B, vel: kit.sph(rnd(.8, 2)).add(kit.V(0, .8, 0)), drag: 1.2, size: rnd(.22, .44), life: rnd(.5, .9), ...GH })); if (t) kit.shockwave(F, { ...GH, r1: 1.5 + t * .7, life: .55, thick: .14, cover: .65 }); },
    async after(kit, ctx) { const t = ctx.tier, { V, rnd, F, q, wait } = on(kit, ctx); await wait(280); kit.paints('darkflame', 1 + t, i => ({ at: kit.around(F, rnd(.6, 1) * q, i, 1 + t, .2), size: rnd(.28, .42) * q, from: .2, vel: V(0, .55, 0), life: rnd(1, 1.5), delay: i * .1, mirror: i % 2 > 0 })); kit.sprites('wisp1', 3 + t * 4, () => ({ at: V(F.x + rnd(-.8, .8), F.y + rnd(.1, .6), F.z + rnd(-.5, .5)), vel: V(0, rnd(.5, .9), 0), size: rnd(.2, .34), life: rnd(.9, 1.4), delay: rnd(0, .3), ...GH })); },
  };

  // ======================= 黑暗 =======================
  const DK = { col: '#3a2470', col2: '#c88aff' };
  async function sneakSwipe(kit, ctx) {
    const { B, q, mir, wait, scr, rnd } = on(kit, ctx);
    [0, 1].forEach(i => kit.later(i * 95, () => { kit.slash(B.clone().add(scr(0, i ? .12 : -.05)), { ...DK, len: 2 * q, rot: (i ? -.75 : .65) * (mir ? -1 : 1), dir: i ? -1 : 1, life: .34 }); kit.paint('claws', B, { size: (1.4 + i * .5) * q, from: .6, life: .26, mirror: mir !== !!i, ...DK, mix: .9, push: .7 }); kit.sprites(['puff1', 'shadow'], 4, () => ({ at: B, vel: kit.sph(rnd(.8, 1.8)), drag: 1.5, size: rnd(.25, .45), life: .5, col: '#241a3c', col2: '#7a5aa8' })); }));
    await wait(105);
  }
  async function nightFang(kit, ctx) {
    const { V, rnd, f, F, H, q, wait, scr } = on(kit, ctx), c = V(F.x, F.y + H * .5, F.z);
    // 影子贴着地溜过去
    kit.mood(.5, { ms: 240, hold: 800 });
    kit.march(f, F, 8, 300, p => { kit.sprite('shadow', p.clone().setY(p.y + .05), { flat: true, size: 1.5 * q, life: .5, col: '#140c26', col2: '#4a2f80', cover: 1 }); kit.paint('darkflame', p, { size: rnd(.45, .7) * q, from: .2, life: .4, ...DK, mix: .7 }); });
    await wait(290); kit.sprite('void', F.clone().setY(F.y + .05), { flat: true, size: 2.6 * q, from: .2, life: .9, spin: 3, col: '#140c26', col2: '#7a4ad0', cover: 1 });
    // 一张大嘴：上下两排影子獠牙、一双眼睛，张开、猛地合上
    const N = 5, up = [], dn = [], at = (s, i, g) => c.clone().add(scr((i - (N - 1) / 2) * .4 * q, s * (g + .1 - Math.abs(i - 2) * .06) * q));
    for (let i = 0; i < N; i++) [[up, 1], [dn, -1]].forEach(([l, s]) => l.push(kit.paint('darkflame', at(s, i, 1.15), { size: (i === 1 || i === 3 ? 1.15 : .85) * q, from: .2, life: .72, fadeOut: .8, rot: s > 0 ? Math.PI : 0, center: true, col: '#34206e', col2: '#b07aff', mix: .9, push: .8 })));
    [-1, 1].forEach(s => kit.sprite('eye', c.clone().add(scr(s * .5 * q, 1.55 * q)), { size: .7 * q, from: .1, life: .62, rot: s * .25, col: '#b02fd0', col2: '#ffd0ff', hot: .3, layer: 'top' }));
    const set = g => { up.forEach((h, i) => h.move(at(1, i, g))); dn.forEach((h, i) => h.move(at(-1, i, g))); };
    await kit.tween(170, k => set(1.15 + .12 * Math.sin(k * Math.PI))); await kit.tween(90, k => set(1.15 - k * k * .86));
    kit.paint('cross', c, { size: 2.1 * q, from: .4, life: .3, ...DK, mix: .85, push: .9 });
  }
  async function darkEclipse(kit, ctx) {
    const { V, rnd, other, F, H, q, wait, up } = on(kit, ctx), orb = ctx._orb; ctx._orb = null; if (orb) orb.stop(.2);
    // 1. 天全黑，黑太阳在它头上升起来，光往里吸
    up(1.15, 420); kit.mood(.9, { col: '#150d28', ms: 320, hold: 1100 }); const sun = V(F.x, F.y + H + 1.9 * q, F.z);
    const ring = kit.paint('ringlow', sun, { size: 2.6 * q, from: .2, life: 1, fadeOut: .95, spin: 1.5, center: true, col: '#8a3ae0', col2: '#ffd8ff', mix: .9, push: -.3 }), disc = kit.paint('darkorb', sun, { size: 2 * q, from: .15, life: 1, fadeOut: .97, spin: -3, push: 0 });
    kit.sprites('flare', 2, i => ({ at: sun, size: (2.8 - i) * q, from: .2, life: .9, rot: i, col: '#8a3ae0', col2: '#ffe0ff', layer: 'top', opacity: .7 }));
    kit.sprites(['star4', 'wisp1', 'shadow'], 34, i => ({ at: sun, suck: [rnd(1.2, 2.6) * q, rnd(0, TAU), rnd(-.8, .8), rnd(3, 6)], size: rnd(.16, .36), life: rnd(.35, .6), delay: rnd(0, .4), spin: 4, ...DK }));
    kit.circle(other, { type: 'dark', ...DK, r: 1.5 * q, life: 1.6, wall: .6 });
    await wait(470); kit.sfx('dark', 'impact', 0);
    // 2. 黑太阳压下来
    const p = V(0, 0, 0), e = V(F.x, F.y + H * .5, F.z); await kit.tween(210, k => { p.lerpVectors(sun, e, k * k); disc.move(p); ring.move(p); }); disc.stop(.04); ring.stop(.04);
    // 3. 炸成一片黑：黑火柱 + 四道刀光
    kit.pillar(F, { style: 'fire', r: .55 * q, h: 3.4 * q, life: .8, col: '#3a2080', col2: '#e0a0ff' });
    [0, 1, 2, 3].forEach(i => kit.later(i * 55, () => kit.slash(e, { ...DK, len: 3.2 * q, rot: i * .8 - 1.2, dir: i % 2 ? -1 : 1, life: .36 })));
    kit.paints('darkflame', 9, i => { const g = kit.around(F, .7 * q, i, 9), v = g.clone().sub(F).setY(0).normalize().multiplyScalar(rnd(1.4, 2.4)); return { at: g, vel: v, drag: 3, size: rnd(.8, 1.3) * q, from: .25, life: rnd(.55, .85), ...DK, mix: .6, mirror: i % 2 > 0 }; }); kit.shake(.34);
  }
  T.dark = {
    physical: false, generic: { wave: false }, lunge: t => (t === 0 ? { to: .78, ms: 130, stay: 190, arc: 0, col: '#7a5ad0' } : false),
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx); kit.sprite('shadow', f.clone().setY(f.y + .05), { flat: true, size: 1.6 + h * .5, from: .3, life: .6 + t * .3, col: '#140c26', col2: '#4a2f80', cover: 1 });
      kit.sprites(['puff1', 'wisp2', 'star4'], 8 + t * 8, i => ({ at: f, orbit: [rnd(.5, .95), rnd(0, TAU), rnd(.5, 1.6), rnd(3, 5), .3], size: rnd(.16, .36), life: rnd(.5, .8), delay: rnd(0, .15 + t * .25), spin: 3, ...(i % 3 ? { col: '#2a1c4a', col2: '#8a68c8' } : DK) }));
      if (t === 2) ctx._orb = orbOver(kit, side, 'darkorb', { size: 1.25, life: 2.3, spin: -4, bits: ['shadow', 'star4', 'wisp1'], glow: '#5a3ab0' });
    },
    release: (kit, ctx) => [sneakSwipe, nightFang, darkEclipse][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, rnd } = on(kit, ctx); kit.sprites(['shadow', 'star4', 'puff1'], 6 + t * 7, () => ({ at: B, vel: kit.sph(rnd(1, 2.8)), drag: 1.8, size: rnd(.16, .36), life: rnd(.45, .8), ...DK })); if (t) kit.shockwave(F, { ...DK, r1: 1.5 + t * .75, life: .52, thick: .17, cover: .8 }); },
    async after(kit, ctx) { const t = ctx.tier, { V, rnd, F, wait } = on(kit, ctx); await wait(260); kit.sprites(['puff1', 'puff2'], 3 + t * 4, () => ({ at: V(F.x + rnd(-.8, .8), F.y + rnd(.1, .5), F.z + rnd(-.5, .5)), vel: V(0, rnd(.4, .8), 0), size: rnd(.35, .6), grow: 1.6, life: rnd(.9, 1.4), fadeIn: .2, opacity: .75, col: '#241a3c', col2: '#7a5aa8' })); },
  };

  // ======================= 毒 =======================
  const PO = { col: '#8a3fd0', col2: '#e8b8ff' }, PG = { col: '#5fae1a', col2: '#e2ff9a' };
  const goo = (kit, at, n, sp) => { const { rnd, V } = kit; kit.sprites(['goo', 'bubble', 'goo'], n, i => ({ at, vel: kit.sph(rnd(1, 2.8) * (sp || 1)).add(V(0, 1.2, 0)), grav: i % 3 === 1 ? -1 : -7, drag: 1, size: rnd(.12, .28), life: rnd(.5, .9), ...(i % 4 ? PO : PG) })); };
  function toxicDrop(kit, ctx) {
    const { A, B, F, q } = on(kit, ctx);
    return kit.volley(A, B, { name: 'goo', art: 'sprite', ms: 310, arc: .85, size: .85 * q, spin: 4, ...PO, trail: { names: ['goo', 'bubble'], every: 26, size: .18, life: .45, ...PO, grav: -5 },
      onHit(p) { kit.paint('poison', p.clone().setY(p.y - .2), { size: 1.7 * q, from: .25, life: .5, center: true, ...PO, mix: .9, reveal: true }); goo(kit, p, 9); kit.stage.scar(F, { kind: 'poison', r: .6 * q, life: 8 }); } });
  }
  async function sludgeSpray(kit, ctx) {
    const { V, rnd, dir, A, B, F, q, wait } = on(kit, ctx), n = 12, ms = 380;
    // 一股毒浆连着喷：大泡大块往它脸上糊
    for (let i = 0; i < n; i++) kit.later(i * ms / n, () => { const fl = .32; kit.sprites(['goo', 'splash2', 'goo'], 3, j => ({ at: A.clone().add(kit.sph(.05)), vel: dir.clone().multiplyScalar(A.distanceTo(B) / fl).add(V(rnd(-.4, .4), 1.1 + rnd(-.3, .4), rnd(-.4, .4))), grav: -6.5, size: rnd(.3, .62) * q, grow: 1.5, rot: rnd(0, 6), spin: rnd(-6, 6), life: fl + .06, ...(j === 2 ? PG : PO) })); if (i % 3 === 0) kit.paint('poison', A, { size: .8 * q, vel: dir.clone().multiplyScalar(A.distanceTo(B) / fl), life: fl, center: true, rot: rnd(0, 6), ...PO, mix: .9 }); });
    await wait(330); kit.sfx('poison', 'impact', 0);
    kit.paints('poison', 3, i => ({ at: kit.around(F, .55 * q, i, 3), size: rnd(1.3, 1.8) * q, from: .15, life: .85, delay: i * .05, ...(i === 1 ? PG : PO), mix: .85, mirror: i % 2 > 0 })); kit.stage.scar(F, { kind: 'poison', r: q, life: 9 });
    await wait(170);
  }
  async function venomStorm(kit, ctx) {
    const { V, rnd, other, F, H, q, wait, up } = on(kit, ctx), orb = ctx._orb, p0 = orb ? orb.top() : kit.center(ctx.side), sky = V(F.x, F.y + 3.4 * q + .5, F.z); ctx._orb = null; if (orb) orb.stop(); up(1, 400);
    // 1. 毒球抛上天炸成毒云，毒龙卷从脚下卷起来
    kit.volley(p0, sky, { name: 'goo', art: 'sprite', ms: 240, size: 1, spin: 8, ...PO, trail: { names: ['goo', 'bubble'], every: 20, size: .28, life: .4, ...PO } });
    kit.stage.scar(F, { kind: 'poison', r: 1.4 * q, life: 10 }); kit.circle(other, { type: 'poison', ...PO, r: 1.35 * q, life: 1.8, wall: .5 });
    await wait(230);
    kit.sprites(['puff1', 'puff2', 'puff3'], 16, i => { const a = i / 16 * TAU, r = rnd(.4, 1.6) * q; return { at: V(sky.x + Math.cos(a) * r, sky.y + rnd(-.1, .25), sky.z + Math.sin(a) * r * .7), size: rnd(1, 1.6) * q, from: .4, life: 1.3, fadeOut: .7, spin: rnd(-.4, .4), col: i % 3 ? '#5a2f8a' : '#4a7a1f', col2: i % 3 ? '#c89af0' : '#c8f07a', push: 0 }; });
    kit.twister(F, { col: '#5f2aa0', col2: '#c08af0', r: .85 * q, h: 2.4 * q, foot: .45, life: .85, spin: 8, dust: '#8a5ac0' }); kit.paint('tornado', F, { size: 2.6 * q, from: .3, life: .7, fadeOut: .7, col: '#6a30b0', col2: '#d0a0ff', mix: .95, hot: .15, opacity: .8, push: -.5 });
    kit.sprites(['bubble', 'goo'], 26, () => ({ at: F, orbit: [rnd(.5, 1) * q, rnd(0, TAU), rnd(1, 3), rnd(6, 9), 1], size: rnd(.14, .34), life: rnd(.4, .7), delay: rnd(0, .4), ...(Math.random() < .3 ? PG : PO) }));
    // 2. 酸雨砸下来，地上一朵朵毒花溅开
    kit.sprites('drop', 40, i => ({ at: V(F.x + rnd(-1.2, 1.2) * q, sky.y - rnd(0, .4), F.z + rnd(-.9, .9) * q), vel: V(0, -8, 0), grav: -6, stretch: .16, size: rnd(.12, .22), life: .36, delay: .05 + i * .012, ...(i % 3 ? PO : PG) }));
    for (let i = 0; i < 6; i++) kit.later(260 + i * 45, () => kit.paint('poison', kit.around(F, rnd(.5, 1.2) * q, i, 6), { size: rnd(.6, .9) * q, from: .2, life: .4, ...(i % 2 ? PO : PG), mix: .85 }));
    await wait(520); kit.sfx('poison', 'impact', 0);
    kit.paints('poison', 5, i => ({ at: kit.around(F, .75 * q, i, 5), size: rnd(1.5, 2.1) * q, from: .12, life: rnd(.8, 1.1), delay: i * .03, ...(i % 2 ? PO : PG), mix: .85, mirror: i % 2 > 0 })); goo(kit, V(F.x, F.y + H * .5, F.z), 18, 1.5); kit.shake(.3);
  }
  T.poison = {
    generic: { wave: false },
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f } = on(kit, ctx); kit.sprites(['bubble', 'goo', 'bubble'], 9 + t * 8, i => ({ at: f, orbit: [rnd(.4, .9), rnd(0, TAU), rnd(.5, 1.6), rnd(-2, 2), .4], size: rnd(.14, .32), life: rnd(.5, .9), delay: rnd(0, .15 + t * .25), ...(i % 4 ? PO : PG) }));
      if (t) { kit.stage.scar(f, { kind: 'poison', r: .7 + t * .15, life: 3 }); kit.paint('poison', side, { size: 1.3 + t * .3, from: .3, life: .55 + t * .2, ...PO, mix: .85, push: -.5 }); }
      if (t === 2) ctx._orb = orbOver(kit, side, 'waterorb', { size: 1.2, life: 2.3, spin: 4, bits: ['goo', 'bubble'], ...PO });
    },
    release: (kit, ctx) => [toxicDrop, sludgeSpray, venomStorm][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F } = on(kit, ctx); goo(kit, B, 6 + t * 7, 1 + t * .2); if (t) kit.shockwave(F, { ...PO, r1: 1.5 + t * .7, life: .52, thick: .16, cover: .7 }); },
    async after(kit, ctx) { const t = ctx.tier, { V, rnd, F, wait } = on(kit, ctx); for (let i = 0; i < 2 + t; i++) { await wait(260); kit.sprites('bubble', 3 + t * 2, () => ({ at: V(F.x + rnd(-.7, .7), F.y + .08, F.z + rnd(-.5, .5)), vel: V(0, rnd(.5, 1), 0), size: rnd(.12, .26), grow: 1.3, life: rnd(.6, 1), delay: rnd(0, .2), ...PO })); } },
  };
})();
