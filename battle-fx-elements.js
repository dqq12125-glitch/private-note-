// 回声岛 · 战斗特效库（元素系）：火 fire、水 water、草 grass、冰 ice、地面 ground、岩石 rock
// 登记到 window.BattleFX.types[type] = { charge?, release, impact?, after?, physical?, lunge?, ult?, generic? }（规格见 tools/FX_SPEC.md §2–§6、§10）：
//   release(kit, ctx) 放出招式，**必须在命中那一刻 resolve**（monsters.js 接着出伤害数字、调 hit()）
//   charge 蓄力时加的东西（不 await）；impact / after 命中后、余韵（后台跑）；命中的大图、光、闪屏、慢动作由 battle3d.js 的通用命中做（HITS），这里只加这个属性的味道
// 2026-12-18 第三版：全部改用工具箱（battle-fx-kit.js）和手画的图（kit.paint，assets/fx/paint.webp）。每招都是「蓄 → 飞过去 → 打中 → 地上留下东西」：
//   火   小 Hot Nip 火球 + 上下两排火獠牙合上        中 Flame Wave 一道火浪贴地卷过去        大 Fire Boom 头顶的小太阳砸下来，火柱 + 蘑菇云
//   水   小 Bubble Shot 一串水球连环炸开              中 Tidal Wave 卷着白沫的大浪拍过去       大 Hydro Storm 水柱冲过去 → 水龙卷把它托起来 → 塌下来一圈水花
//   草   小 Leaf Cut 三团飞叶拐着弯切过去             中 Vine Swing 藤蔓从两边窜出来抽两下     大 Solar Bloom 荆棘围住、花开、阳光柱砸下来
//   冰   小 Frost Nip 冰锥连珠                        中 Snow Spin 雪花轮绕着它转、收拢冻住    大 Glacier Crash 地面一路冻过去、冰牢、冰山砸下来
//   地面 小 Mud Toss 两团泥                           中 Sand Twister 沙龙卷带着石头卷过去     大 Quake Slam 地裂一路裂过去，石柱拱起来，塌一个坑
//   岩石 小 Pebble Pop 一把石头                       中 Rock Roll 大石头蹦着滚过去撞碎        大 Boulder Fall 影子越来越大，三块巨石砸下来
// 安全（FX_SPEC §6）：这里不放全屏闪；自己的大震每招最多一次；「减弱动态效果」时不把对手托起来
(function () {
  'use strict';
  const BFX = window.BattleFX = window.BattleFX || { types: {}, support: {} };
  const T = BFX.types = BFX.types || {}, TAU = Math.PI * 2;
  const on = (kit, ctx) => BFX.on(kit, ctx), orbOver = (...a) => BFX.orbOver(...a), pick = a => a[Math.floor(Math.random() * a.length)];

  // ======================= 火 =======================
  const FI = { col: '#ff5a1a', col2: '#ffd34a' };
  async function hotNip(kit, ctx) {
    const { V, rnd, A, B, q, wait, scr } = on(kit, ctx);
    await kit.volley(A, B, { name: 'fireball', ms: 250, size: .8 * q, spin: 11, arc: .2, trail: { names: ['flame1', 'flame2', 'embers'], every: 15, size: .5 * q, life: .34, ...FI }, ribbon: { ...FI, width: .28 } });
    // 上下两排火獠牙往中间一合
    [1, -1].forEach(s => kit.paints('flame', 4, i => { const y = s * .82 * q; return { at: B.clone().add(scr((i - 1.5) * .3 * q, y)), vel: V(0, -y * 6, 0), drag: 4, size: (.62 + (i % 3 ? .1 : 0)) * q, from: .5, rot: s > 0 ? Math.PI : 0, life: .3, fadeOut: .6, center: true, push: .5 }; }));
    kit.sprites('embers', 5, () => ({ at: B, vel: kit.sph(rnd(.6, 1.6)), size: rnd(.4, .7) * q, life: .4, ...FI }));
    await wait(130);
  }
  async function flameWave(kit, ctx) {
    const { V, rnd, dir, lat, f, F, H, q, wait } = on(kit, ctx), a = f.clone().addScaledVector(dir, .35), b = F.clone().addScaledVector(dir, .2), ms = 560;
    kit.wave(a, b, { style: 'fire', col: '#ff5a1a', col2: '#ffc93a', w: 1.8 + H * .35, h: .6 + H * .34, ms: ms + 60, out: .22 });
    kit.stage.wind(dir.x, dir.z, .7, 600);
    // 浪头上一排排火苗，越卷越高，走过的地方烧一会儿
    kit.march(a, b, 8, ms, (p, i) => {
      kit.paints('flame', 3, j => ({ at: p.clone().addScaledVector(lat, (j - 1) * .5 + rnd(-.12, .12)), vel: V(dir.x * 1.1, 0, dir.z * 1.1), drag: 3, size: (.55 + i * .08 + rnd(-.1, .12)) * q, from: .25, life: rnd(.42, .6), delay: rnd(0, .05), mirror: Math.random() < .5 }));
      kit.sprites(['embers', 'spark'], 3, () => ({ at: p.clone().setY(p.y + .3), vel: V(rnd(-.6, .6), rnd(1, 2.6), rnd(-.6, .6)), size: rnd(.12, .5), life: rnd(.4, .7), ...FI }));
      if (i % 3 === 2) kit.light(p.clone().setY(p.y + .6), { col: '#ff7a2f', intensity: 6, dist: 4, life: .3 });
    });
    await wait(ms * .9);
    // 扑上身：脚下烧成一圈
    kit.paints('flame', 8, i => ({ at: kit.around(F, .42 + H * .2, i, 8), size: (.75 + rnd(0, .3)) * q, from: .25, life: rnd(.5, .75), delay: rnd(0, .07), mirror: i % 2 > 0 }));
  }
  async function fireBoom(kit, ctx) {
    const { V, rnd, dir, side, F, H, q, wait, up } = on(kit, ctx), sun = ctx._orb || orbOver(kit, side, 'fireball', { size: 1.2, life: .5, spin: 5, ...FI }), p0 = sun.top();
    ctx._orb = null; sun.stop(); up(1.25, 380);
    // 1. 小太阳往天上一窜
    kit.paint('fireball', p0, { size: 1.25, life: .3, vel: V(dir.x * 5, 17, dir.z * 5), spin: 12, center: true, layer: 'ptop' });
    kit.burstLines(p0, { ...FI, r: 1.5, n: 20, life: .28 });
    kit.light(p0, { col: '#ff7a2f', intensity: 8, dist: 5, life: .35 });
    // 2. 对手脚下烧红一圈，火球拖着黑烟砸下来
    kit.circle(ctx.other, { type: 'fire', ...FI, r: 1.15 + H * .3, life: 1.1, wall: .4 });
    await wait(130);
    await kit.meteor(V(F.x - dir.x * 2.4, F.y + 6.6, F.z - 1.8), V(F.x, F.y + H * .3, F.z), { size: 1 + H * .28, ms: 430, smoke: '#4a3d3a', smoke2: '#a89488', ...FI });
    kit.sfx('fire', 'impact', 0);
    // 3. 火柱冲天 + 一圈火浪往外推
    kit.pillar(F, { style: 'fire', r: .42 + H * .15, h: 3.1 + H * .5, life: .95, reveal: .1, ...FI });   // 一冲上去就从中间让开：挨打的那只别在火里埋半秒
    kit.paints('flame', 14, i => { const p = kit.around(F, .5 + H * .15, i, 14), v = p.clone().sub(F).setY(0).normalize().multiplyScalar(rnd(1.6, 2.8)); return { at: p, vel: v, drag: 3, size: rnd(.7, 1.15) * q, from: .25, life: rnd(.5, .85), delay: rnd(0, .08), mirror: i % 2 > 0 }; });
    kit.later(300, () => kit.paint('smokecol', F, { size: 3.4 * q, from: .35, life: 1.7, fadeIn: .1, vel: V(0, .25, 0), push: -1.4, col: '#57474a', col2: '#c9a48c' }));
    kit.light(F.clone().setY(F.y + 1.2), { col: '#ff8a3d', intensity: 5, dist: 7, life: .8 });   // 灯在它身边：太亮会把它照成一片白
    kit.shake(.36);
  }
  T.fire = {
    generic: { wave: false },
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { V, rnd, f, h } = on(kit, ctx), n = 3 + t * 2;
      kit.paints('flame', n, i => ({ at: kit.around(side, .5 + h * .18, i, n), size: rnd(.32, .5) * (1 + t * .2), from: .2, life: rnd(.4, .6) + t * .15, delay: rnd(0, .15), vel: V(0, .5, 0), mirror: i % 2 > 0 }));
      kit.sprites(['embers', 'spark'], 8 + t * 8, () => ({ at: f, orbit: [rnd(.4, .8), rnd(0, TAU), rnd(.8, 2), rnd(-2, 2), .5], size: rnd(.1, .4), life: rnd(.4, .7), delay: rnd(0, .2 + t * .3), ...FI }));
      if (t === 2) ctx._orb = orbOver(kit, side, 'fireball', { size: 1.25, life: 2.3, spin: 5, bits: ['flame1', 'embers', 'spark'], ...FI });
    },
    release: (kit, ctx) => [hotNip, flameWave, fireBoom][ctx.tier](kit, ctx),
    impact(kit, ctx) {
      const { tier: t } = ctx, { V, rnd, B, F, q } = on(kit, ctx);
      kit.paints('embers', 2 + t, () => ({ at: B, vel: V(rnd(-1.2, 1.2), rnd(.6, 1.8), rnd(-.6, .6)), drag: 1.5, size: rnd(.7, 1.3) * q, rot: rnd(0, 6), life: rnd(.6, .9), delay: rnd(0, .1) }));
      if (t === 1) kit.stage.scar(F, { kind: 'scorch', r: .85 * q });
      if (t === 2) kit.paint('crater', F, { size: 2.6 * q, from: .5, life: 2.4, fadeOut: .5, push: -.6 });
    },
    async after(kit, ctx) {
      const { tier: t } = ctx, { V, rnd, F, q, wait } = on(kit, ctx), n = 2 + t * 2; await wait(320);
      // 地上还在烧的几朵小火、往上飘的烟
      kit.paints('flame', n, i => ({ at: kit.around(F, rnd(.5, .95) * q, i, n), size: rnd(.26, .46) * q, from: .3, life: rnd(.8, 1.4), delay: rnd(0, .2), mirror: i % 2 > 0 }));
      kit.sprites(['puff1', 'puff2'], 2 + t * 3, () => ({ at: kit.around(F, rnd(.2, .7) * q, rnd(0, 9), 9, .2), vel: V(rnd(-.1, .1), rnd(.5, .9), 0), size: rnd(.35, .6), grow: 1.8, life: rnd(1, 1.6), fadeIn: .2, opacity: .6, col: '#5c4a44', col2: '#b9a79b' }));
    },
  };

  // ======================= 水 =======================
  const WA = { col: '#1f7fe0', col2: '#bfefff' }, WB = { col: '#2f9bf0', col2: '#d8f4ff' };
  const bubs = (kit, at, n, sp) => kit.sprites(['bubble', 'drop'], n, i => ({ at, vel: kit.V(kit.rnd(-1, 1), kit.rnd(.6, 2), kit.rnd(-.8, .8)).multiplyScalar(sp || 1), drag: 1.2, grav: i % 2 ? -5 : .4, size: kit.rnd(.12, .3), life: kit.rnd(.5, .9), ...WB }));
  function bubbleShot(kit, ctx) {
    const { A, B, q } = on(kit, ctx);
    return kit.volley(A, B, { name: 'waterorb', n: 4, gap: 62, ms: 260, on: 2, size: .62 * q, spin: 6, spread: .24 * q, curve: .35, arc: .25, trail: { names: ['bubble', 'drop'], every: 22, size: .2, life: .4, ...WB, drift: 1 },
      onHit(p, i) { kit.paint('splash', p, { size: (i === 2 ? 1.25 : .8) * q, from: .35, life: .34, center: true, rot: kit.rnd(-.5, .5), reveal: true }); bubs(kit, p, 5); } });
  }
  async function tidalWave(kit, ctx) {
    const { V, rnd, dir, lat, f, F, H, q, mir, wait } = on(kit, ctx), a = f.clone().addScaledVector(dir, -.35), b = F.clone().addScaledVector(dir, .3), ms = 620;
    const w = kit.wave(a, b, { style: 'water', col: '#1f7fe0', col2: '#a8e8ff', w: 2.1 + H * .3, h: .75 + H * .36, ms, out: .26 });
    kit.stage.wind(dir.x, dir.z, .6, 700);
    // 浪头：手画的大浪花一前一后骑在浪上
    const hs = [[0, 1.55, .1], [.75, 1.15, -.1], [-.75, 1.15, -.1]].map(([s, k, b1]) => ({ s, b1, h: kit.paint('wave', a.clone().addScaledVector(lat, s), { size: k * q * 1.15, from: .4, life: ms / 1000 + .12, fadeOut: .86, mirror: mir, push: s > 0 ? .5 : .1 }) }));
    kit.addFx(new kit.T3.Object3D(), ms / 1000, () => { const p = w.pos ? w.pos() : null; if (p) hs.forEach(x => { const g = V(p.x, 0, p.z).addScaledVector(lat, x.s).addScaledVector(dir, x.b1 + .1); g.y = kit.stage.y(g.x, g.z); x.h.move(g); }); });
    kit.march(a, b, 7, ms * .85, p => kit.sprites(['foam', 'splash1', 'drop'], 5, () => ({ at: p.clone().addScaledVector(lat, rnd(-.9, .9)).setY(p.y + rnd(.1, .6)), vel: V(dir.x * rnd(.4, 1.6), rnd(1, 2.6), dir.z * rnd(.4, 1.6)), grav: -6, size: rnd(.16, .42), life: rnd(.35, .6), ...WB })));
    await wait(ms * .72);
    kit.paint('splash', F, { size: 2.5 * q, from: .35, life: .55, reveal: true });
    kit.flip('splash', F, { size: 1.5 + H * .8, life: .7, ...WB, push: .5 });
  }
  async function hydroStorm(kit, ctx) {
    const { V, rnd, dir, side, other, F, H, q, wait, up } = on(kit, ctx), mon = kit.mon(other), lift = kit.RM ? 0 : .45, orb = ctx._orb; ctx._orb = null; if (orb) orb.stop(.2);
    // 1. 一股水柱冲过去
    kit.beam2(() => kit.center(side).addScaledVector(dir, .3), other, { ...WA, width: .36, life: .6, wobble: .5, rings: 3, hit: 2.2 });
    kit.paint('waterorb', kit.center(side).addScaledVector(dir, .45), { size: .95, from: .4, life: .55, spin: 9, push: .4 });
    await wait(270);
    // 2. 脚下转出漩涡，水龙卷把它托起来
    kit.sfx('water', 'impact', 0);
    kit.circle(other, { type: 'water', life: 1.8, r: 1.2 + H * .25, wall: .6 }); kit.stage.scar(F, { kind: 'wet', r: 1.2 * q }); up(.9, 420);
    kit.pillar(F, { style: 'water', r: .34 + H * .16, h: H * 2.4 + .6, life: 1.2, spin: 5, rise: .34, ...WA });
    kit.paint('waterspout', F, { size: 3.1 * q, from: .3, life: .95, fadeOut: .7, push: -.7 });
    kit.sprites(['drop', 'splash1', 'foam', 'bubble'], 42, i => ({ at: F, orbit: [rnd(.5, .85) * q, rnd(0, TAU), rnd(1.4, 3.6), rnd(5, 8), 1.6], size: i % 4 === 1 ? rnd(.3, .5) : rnd(.12, .24), life: rnd(.4, .75), delay: rnd(0, .45), ...WB }));
    await kit.tween(470, k => { mon.off.y = lift * kit.EZ.out(k); });
    // 3. 塌下来：一圈水花皇冠
    await kit.tween(110, k => { mon.off.y = lift * (1 - k * k); }); mon.off.y = 0;
    kit.paints('splash', 6, i => ({ at: kit.around(F, .95 * q, i, 6), size: rnd(1.1, 1.6) * q, from: .3, life: rnd(.5, .7), delay: i * .02, push: .1 }));
    kit.paints('spray', 5, i => ({ at: F.clone().setY(F.y + .4), vel: V((i - 2) * 1.3, 2.2, rnd(-.4, .4)), grav: -5, size: rnd(1, 1.5) * q, from: .5, life: .6, rot: .4 - i * .4, mirror: i < 2 }));
    kit.dome(F, { ...WA, r: 2.7, h: .4, life: .6 }); kit.shake(.34);
  }
  T.water = {
    generic: { wave: false },
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f } = on(kit, ctx);
      kit.sprites(['drop', 'bubble'], 10 + t * 8, () => ({ at: f, orbit: [rnd(.5, .95), rnd(0, TAU), rnd(.7, 1.8), rnd(2, 4), .4], size: rnd(.1, .24), life: rnd(.45, .75), delay: rnd(0, .15 + t * .25), ...WB }));
      if (t) kit.flip('splash', side, { size: 1 + t * .3, life: .6, ...WB, opacity: .85 });
      if (t === 2) ctx._orb = orbOver(kit, side, 'waterorb', { size: 1.2, life: 2.3, spin: 4, bits: ['drop', 'bubble', 'star4'], glow: '#2f9bf0' });
    },
    release: (kit, ctx) => [bubbleShot, tidalWave, hydroStorm][ctx.tier](kit, ctx),
    impact(kit, ctx) {
      const { tier: t } = ctx, { B, F, q } = on(kit, ctx); bubs(kit, B, 8 + t * 8, 1 + t * .4);
      if (t) kit.shockwave(F, { col: '#2f9bf0', col2: '#e6f9ff', r1: 1.5 + t * .6, life: .5, thick: .16, cover: .6 });
      kit.stage.scar(F, { kind: 'wet', r: (.6 + t * .3) * q });
    },
    async after(kit, ctx) { const { V, rnd, F, wait } = on(kit, ctx), n = 4 + ctx.tier * 8; await wait(240); kit.sprites('drop', n, () => ({ at: V(F.x + rnd(-.9, .9), F.y + rnd(1.2, 2.4), F.z + rnd(-.7, .7)), vel: V(0, -2.4, 0), grav: -4, stretch: .05, size: rnd(.08, .14), life: rnd(.35, .5), delay: rnd(0, .5), ...WB })); },
  };

  // ======================= 草 =======================
  const GR = { col: '#3fae3a', col2: '#d0f58a' };
  const leaves = (kit, at, n, sp) => { const { rnd, V } = kit; kit.sprites(['leaf1', 'leaf2'], n, () => ({ at, vel: kit.sph(rnd(1.2, 3) * (sp || 1)).add(V(0, rnd(.4, 1.6), 0)), grav: -2.2, drag: 1.5, size: rnd(.16, .3), spin: rnd(-7, 7), rot: rnd(0, 6), life: rnd(.7, 1.2), col: pick(['#3fae3a', '#5fc94a', '#2f8f3a']), col2: '#d0f58a' })); };
  function leafCut(kit, ctx) {
    const { A, B, q, mir } = on(kit, ctx);
    return kit.volley(A, B, { name: 'leafswirl', n: 3, gap: 78, ms: 290, on: 1, size: .85 * q, spin: mir ? 16 : -16, curve: .8, spread: .16, trail: { names: ['leaf1', 'leaf2'], every: 20, size: .24, life: .4, ...GR, drift: 1 }, ribbon: { ...GR, width: .16 },
      onHit(p, i) { kit.slash(p, { ...GR, len: 1.7 * q, rot: i % 2 ? .75 : -.6, dir: i % 2 ? -1 : 1, life: .3 }); kit.paint('windblade', p, { size: 1.2 * q, from: .6, life: .24, rot: i * 1.3, col: '#4fc24a', col2: '#e4ffb0', mirror: i % 2 > 0 }); leaves(kit, p, 6); } });
  }
  async function vineSwing(kit, ctx) {
    const { V, rnd, B, F, q, wait, scr } = on(kit, ctx);
    // 荆棘一路钻过去，两根粗藤从两边窜出来
    kit.spikes(ctx.side, { geo: 'vine', dir: ctx.dir, len: 2.6, n: 9, h: .5, life: .8 }); kit.stage.shock(F, { r: 2, amt: .5 });
    await wait(150);
    const vine = (s, d) => kit.paint('vine', F.clone().add(scr(s * .62 * q, 0)), { size: 2 * q, from: .12, life: .95, delay: d, fadeOut: .72, mirror: s > 0, rot: s * -.1, push: s > 0 ? .35 : -.1 });
    vine(-1, 0); vine(1, .09);
    kit.sprites(['dust1', 'puff1'], 8, i => ({ at: kit.around(F, .6 * q, i, 8, .1), vel: V(0, rnd(.5, 1.2), 0), size: rnd(.3, .5), grow: 1.7, life: .6, col: '#8a7a52', col2: '#d8c898' }));
    await wait(210);
    const whip = (s, pw) => { kit.slash(B, { col: '#2f9a34', col2: '#dfffa0', len: (2.2 + pw * .5) * q, width: .5, rot: s * .55, dir: s, life: .34, arc: 2.5 }); kit.paint('hitburst', B.clone().add(scr(s * -.12, .1)), { size: (.9 + pw * .5) * q, from: .3, life: .22, rot: rnd(0, 6), col: '#4fc24a', col2: '#f0ffc0' }); leaves(kit, B, 8 + pw * 6); kit.shake(.08); };
    whip(1, 0); kit.sfx('grass', 'impact', 0);
    await wait(190); whip(-1, 1);
  }
  async function solarBloom(kit, ctx) {
    const { V, rnd, side, other, F, B, H, q, wait, up } = on(kit, ctx), orb = ctx._orb, p0 = orb ? orb.top() : kit.center(side); ctx._orb = null; if (orb) orb.stop();
    up(1.1, 420);
    // 1. 光种子抛过去，落地长出一圈荆棘、一朵大花在它身后打开
    await kit.volley(p0, F.clone().setY(F.y + .3), { name: 'seedorb', ms: 330, arc: 1.5, size: 1, spin: 5, trail: { names: ['star4', 'leaf1'], every: 16, size: .26, life: .45, col: '#8fd83a', col2: '#fff3a0' }, ribbon: { col: '#8fd83a', col2: '#fff3a0', width: .24 } });
    kit.circle(other, { type: 'grass', ...GR, r: 1.3 * q, life: 1.5, wall: .5 }); kit.spikes(F, { geo: 'vine', n: 13, r: 1 * q, h: .95 * q, life: 1.3, inward: .7 }); kit.sfx('grass', 'impact', 0);
    kit.paint('petals', B.clone().setY(B.y + .35 * H), { size: 3.6 * q, from: .08, life: 1.25, rot: -.8, spin: .9, push: -1.2, fadeOut: .72 }); leaves(kit, B, 14, 1.2);
    await wait(330);
    // 2. 天上的光越聚越亮，阳光柱砸下来
    const sky = V(F.x, F.y + 3.6 * q, F.z);
    kit.paint('holyburst', sky, { size: 1.9 * q, from: .2, life: .9, spin: 1.2, push: -.6, col: '#ffb81f', col2: '#fff3a0', mix: .6 });
    kit.sprites('star4', 18, i => ({ at: sky, suck: [rnd(1.4, 2.4), i / 18 * TAU, rnd(-.6, .6), 2], size: rnd(.2, .34), life: .34, delay: rnd(0, .1), col: '#ffc53d', col2: '#fff7c8' }));
    await wait(230);
    // 阳光柱：金黄、不发白（亮草地上白光会糊成一片；对手打我时镜头贴得近，柱子更要收着）
    kit.pillar(F, { style: 'light', col: '#ffa514', col2: '#ffe27a', r: .42 * q + .15, h: 4.4 * q, life: .85, rise: .06 });
    kit.paint('pillar', F, { size: 2.6 * q, from: .5, life: .45, col: '#ffb01f', col2: '#ffe680', mix: .8, hot: .12, opacity: .85, push: -.3 });
    kit.sprites(['petal1', 'petal2'], 40, i => ({ at: B, vel: V(Math.cos(i * 2.4) * rnd(1.5, 4), rnd(1, 4), Math.sin(i * 2.4) * rnd(1, 3)), grav: -2.4, drag: 1.6, size: rnd(.16, .34), spin: rnd(-6, 6), rot: rnd(0, 6), life: rnd(.9, 1.7), col: pick(['#ff86b8', '#ffb3d2', '#ff6aa6']), col2: '#ffe6f0' }));
    kit.shake(.3);
  }
  T.grass = {
    generic: { wave: false },
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx);
      kit.sprites(['leaf1', 'leaf2'], 8 + t * 8, () => ({ at: f, orbit: [rnd(.5, .95), rnd(0, TAU), rnd(.7, 1.7), rnd(2.5, 4.5), .6], size: rnd(.14, .26), spin: rnd(-5, 5), life: rnd(.5, .85), delay: rnd(0, .15 + t * .25), ...GR }));
      if (t) kit.paint('leafswirl', side, { size: 1.5 + h * .4, from: .5, life: .6 + t * .4, spin: 4, opacity: .85, push: -.5 });
      if (t === 2) ctx._orb = orbOver(kit, side, 'seedorb', { size: 1.2, life: 2.3, spin: 1.5, bits: ['leaf1', 'star4', 'spark'], glow: '#8fd83a' });
    },
    release: (kit, ctx) => [leafCut, vineSwing, solarBloom][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F } = on(kit, ctx); leaves(kit, B, 8 + t * 10, 1 + t * .25); if (t) kit.shockwave(F, { col: '#5fd35f', col2: '#f0ffc0', r1: 1.5 + t * .7, life: .5, thick: .16, cover: .6 }); kit.stage.wind(ctx.dir.x, ctx.dir.z, .4 + t * .2, 600); },
    async after(kit, ctx) {
      const t = ctx.tier, { V, rnd, F, q, wait } = on(kit, ctx); await wait(300);
      kit.sprites(t === 2 ? ['petal1', 'petal2', 'leaf1'] : ['leaf1', 'leaf2'], 4 + t * 7, () => ({ at: V(F.x + rnd(-1, 1), F.y + rnd(1.2, 2.4), F.z + rnd(-.8, .8)), vel: V(rnd(-.4, .4), -rnd(.5, .9), rnd(-.2, .2)), size: rnd(.12, .24), spin: rnd(-3, 3), rot: rnd(0, 6), life: rnd(1.2, 2), delay: rnd(0, .3), col: t === 2 ? '#ff86b8' : '#4fb83a', col2: t === 2 ? '#ffe6f0' : '#d0f58a' }));
      if (t === 2) kit.paints('petals', 5, i => ({ at: kit.around(F, q, i, 5, .12), size: rnd(.34, .5), from: .1, life: 1.8, fadeOut: .7, rot: rnd(0, 6), push: 0 }));   // 地上开出来的几朵小花
    },
  };

  // ======================= 冰 =======================
  const IC = { col: '#3fa9ef', col2: '#dff8ff' };
  const flakes = (kit, at, n, sp) => { const { rnd, V } = kit; kit.sprites(['flake', 'shard1', 'star4'], n, () => ({ at, vel: kit.sph(rnd(1.2, 3.2) * (sp || 1)).add(V(0, rnd(.2, 1.4), 0)), grav: -1.8, drag: 1.8, size: rnd(.12, .3), spin: rnd(-6, 6), rot: rnd(0, 6), life: rnd(.6, 1.1), ...IC })); };
  function frostNip(kit, ctx) {
    const { A, B, F, q } = on(kit, ctx);
    return kit.volley(A, B, { name: 'shard1', art: 'sprite', n: 3, gap: 66, ms: 210, on: 2, size: .72 * q, rot: -Math.PI / 2, spread: .2 * q, curve: .3, ...IC, trail: { names: ['flake', 'star4'], every: 18, size: .2, life: .4, ...IC }, ribbon: { ...IC, width: .14 },
      onHit(p, i) { kit.paint('iceshards', p, { size: (i === 2 ? 1.3 : .8) * q, from: .3, life: .34, rot: kit.rnd(0, 6), reveal: true }); kit.debris(p, 3, { geo: 'ice', speed: 1.8, up: 2, size: .09, life: .8 }); if (i === 2) kit.paints('icecrystal', 3, j => ({ at: kit.around(F, .5 * q, j, 3), size: (.55 + j * .12) * q, from: .1, life: 1.1, delay: j * .04, mirror: j % 2 > 0 })); } });
  }
  async function snowSpin(kit, ctx) {
    const { V, rnd, A, B, F, H, q, wait } = on(kit, ctx);
    await kit.volley(A, B, { name: 'snowburst', ms: 330, size: 1.35 * q, spin: 15, arc: .35, trail: { names: ['flake', 'puff1'], every: 14, size: .34, life: .5, col: '#6cc6f2', col2: '#f2fdff', drift: 1 }, ribbon: { ...IC, width: .3 } });
    // 三片雪花轮绕着它转，越收越紧
    kit.twister(F, { col: '#5fb8f0', col2: '#eafaff', r: .7 * q, h: H * 1.7, foot: .7, life: .62, spin: 8, dust: '#dff4ff' });
    kit.paints('snowburst', 3, i => ({ at: V(F.x, F.y + H * (.25 + i * .3), F.z), orbit: [1.05 * q, i * 2.1, 0, 11, .2], size: .8 * q, spin: 14, life: .5, fadeOut: .85 }));
    kit.sprites('flake', 18, () => ({ at: F, orbit: [rnd(.6, 1.1) * q, rnd(0, TAU), rnd(.6, 2.2), rnd(6, 9), .5], size: rnd(.14, .3), spin: 5, life: rnd(.4, .6), delay: rnd(0, .15), ...IC }));
    await wait(430);
    kit.paints('icecrystal', 5, i => ({ at: kit.around(F, .62 * q, i, 5), size: rnd(.85, 1.25) * q, from: .08, life: 1.3, delay: i * .015, mirror: i % 2 > 0 })); kit.debris(B, 10, { geo: 'ice', speed: 2.4, up: 3 });
  }
  async function glacierCrash(kit, ctx) {
    const { V, rnd, dir, lat, other, f, F, H, q, wait, up } = on(kit, ctx), orb = ctx._orb; ctx._orb = null; if (orb) orb.stop(.25);
    up(.95, 600);
    // 1. 地面一路冻过去，冰晶一丛丛冒出来
    const a = f.clone().addScaledVector(dir, .5);
    kit.march(a, F, 7, 330, (p, i) => { kit.paint('icecrystal', p.clone().addScaledVector(lat, (i % 2 ? .28 : -.28)), { size: (.6 + i * .09) * q, from: .08, life: .8, mirror: i % 2 > 0 }); kit.flip('frost', p, { size: .9, life: .6 }); if (i % 2) kit.stage.scar(p, { kind: 'frost', r: .55 }); });
    await wait(330); kit.sfx('ice', 'impact', 0);
    // 2. 冰牢：一圈大冰晶合拢
    kit.stage.scar(F, { kind: 'frost', r: 1.5 * q }); kit.circle(other, { type: 'ice', ...IC, r: 1.3 * q, life: 1.3, wall: .4 });
    kit.wrap(other, { style: 'ice', life: .95 }); kit.spikes(F, { geo: 'ice', n: 9, r: .95 * q, h: 1.1 * q, life: 1, inward: .5, crack: false });
    await wait(270);
    // 3. 冰山从天上砸下来，全部炸碎
    await kit.meteor(V(F.x - dir.x * 1.2, F.y + 6.4, F.z - 1.2), V(F.x, F.y + H * .9, F.z), { head: 'ice', size: 1.5 + H * .25, ms: 420, smoke: '#8fb6d8', smoke2: '#eaf8ff', col: '#5fb8f0', col2: '#eafaff' });
    kit.paints('icecrystal', 7, i => ({ at: kit.around(F, 1.1 * q, i, 7), size: rnd(1, 1.6) * q, from: .15, life: 1.7, fadeOut: .7, delay: i * .015, mirror: i % 2 > 0, rot: i < 4 ? -.12 : .12 }));
    kit.paint('snowburst', V(F.x, F.y + H * .7, F.z), { size: 3.4 * q, from: .25, life: .7, spin: .8, push: -1 }); kit.debris(V(F.x, F.y + H * .6, F.z), 22, { geo: 'ice', speed: 3.6, up: 4, size: .18, life: 1.4 });
    kit.sprites(['puff1', 'puff2'], 10, i => ({ at: kit.around(F, .6, i, 10, .15), vel: V(Math.cos(i * .63) * 2, .5, Math.sin(i * .63) * 2), drag: 2.4, size: rnd(.5, .8), grow: 1.8, life: rnd(.7, 1.1), col: '#a9d4ee', col2: '#f4fdff' }));
    kit.shake(.35);
  }
  T.ice = {
    generic: { wave: false },
    charge(kit, ctx) {
      const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx);
      kit.sprites(['flake', 'star4'], 10 + t * 8, () => ({ at: f, orbit: [rnd(.5, 1), rnd(0, TAU), rnd(.6, 1.6), rnd(1.5, 3.5), .4], size: rnd(.12, .28), spin: 3, life: rnd(.5, .85), delay: rnd(0, .15 + t * .25), ...IC }));
      if (t) kit.paints('icecrystal', 3 + t, i => ({ at: kit.around(side, .62 + h * .15, i, 3 + t), size: rnd(.35, .55), from: .1, life: .7 + t * .35, delay: i * .05, mirror: i % 2 > 0 }));
      if (t === 2) { kit.stage.scar(f, { kind: 'frost', r: .9, life: 4 }); ctx._orb = orbOver(kit, side, 'snowburst', { size: 1.35, life: 2.3, spin: 2.4, bits: ['flake', 'star4'], glow: '#4fb4f5' }); }
    },
    release: (kit, ctx) => [frostNip, snowSpin, glacierCrash][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, q } = on(kit, ctx); flakes(kit, B, 8 + t * 10, 1 + t * .3); if (t) kit.shockwave(F, { col: '#4fb4f5', col2: '#f0fcff', r1: 1.5 + t * .7, life: .5, thick: .16, cover: .6 }); kit.stage.scar(F, { kind: 'frost', r: (.6 + t * .3) * q, life: 8 }); },
    async after(kit, ctx) { const { V, rnd, F, wait } = on(kit, ctx), t = ctx.tier; await wait(260); kit.sprites('flake', 6 + t * 8, () => ({ at: V(F.x + rnd(-1, 1), F.y + rnd(1, 2.4), F.z + rnd(-.8, .8)), vel: V(rnd(-.3, .3), -rnd(.4, .8), rnd(-.2, .2)), size: rnd(.08, .18), spin: rnd(-2, 2), life: rnd(1.1, 1.8), delay: rnd(0, .3), ...IC })); },
  };

  // ======================= 地面 =======================
  const GD = { col: '#a8773f', col2: '#f0d8a8' }, MUD = { col: '#7a4e28', col2: '#c9955c' };
  const dirt = (kit, at, n, o) => { o = o || {}; const { rnd, V } = kit; kit.sprites(['dust1', 'puff1', 'puff3'], n, i => { const a = i / n * TAU + rnd(-.3, .3), v = rnd(.7, 1.9) * (o.sp || 1); return { at, vel: V(Math.cos(a) * v, rnd(.2, 1), Math.sin(a) * v), drag: 2.2, size: rnd(.32, .6) * (o.size || 1), grow: 1.8, life: rnd(.5, .95), fadeIn: .08, col: o.col || '#b98a58', col2: o.col2 || '#ecd2a4', push: -.3 }; }); };
  function mudToss(kit, ctx) {
    const { A, B, F, q } = on(kit, ctx);
    return kit.volley(A, B, { name: 'goo', art: 'sprite', n: 2, gap: 90, ms: 300, on: 0, size: .6 * q, spin: 7, arc: .75, spread: .14, ...MUD, trail: { names: ['goo', 'chip'], every: 24, size: .16, life: .4, ...MUD, grav: -6 },
      onHit(p, i) { kit.paint('rockburst', p, { size: (i ? .95 : 1.3) * q, from: .3, life: .34, rot: kit.rnd(0, 6), col: '#8a5a2e', col2: '#e0b888', mix: .8, reveal: true }); kit.sprites('goo', 8, () => ({ at: p, vel: kit.sph(kit.rnd(1, 2.6)).add(kit.V(0, 1.4, 0)), grav: -8, size: kit.rnd(.1, .22), life: kit.rnd(.4, .7), ...MUD })); if (!i) kit.decal(F, { kind: 'splash', col: '#5a3a1e', col2: '#8a5a2b', r: .6 * q, life: 3 }); } });
  }
  async function sandTwister(kit, ctx) {
    const { V, rnd, dir, f, F, H, q } = on(kit, ctx), a = f.clone().addScaledVector(dir, .6), b = F.clone(), ms = 600;
    kit.twister(a, { to: b, col: '#b07c3c', col2: '#f4dcaa', r: .8 * q, h: 1.5 * q + H * .5, foot: .34, life: ms / 1000 + .5, spin: 8, lit: true, dust: '#b98a58' });
    const t = kit.paint('tornado', a, { size: 2.5 * q, from: .35, life: ms / 1000 + .42, fadeOut: .72, col: '#b07c3c', col2: '#fbe8c0', mix: .95, push: .2 });
    kit.stage.wind(dir.x, dir.z, 1, 900);
    const p = V(0, 0, 0); let acc = 0, lk = 0;
    await kit.tween(ms, k => {
      const e = Math.min(1, k * 1.05); p.lerpVectors(a, b, e * e * (3 - 2 * e)); p.y = kit.stage.y(p.x, p.z); t.move(p); acc += (k - lk) * ms; lk = k;
      if (acc > 70) { acc = 0; kit.paints('boulder', 2, () => ({ at: p.clone(), orbit: [rnd(.55, .9) * q, rnd(0, TAU), rnd(1, 2.4), rnd(7, 9), 1.5], size: rnd(.2, .34) * q, spin: 9, life: .55, push: .3 })); kit.stage.shock(p, { r: 1.4, amt: .35, ms: 500 }); }
    });
    kit.debris(F.clone().setY(F.y + .5), 10, { geo: 'rock', col: '#8a6236', speed: 2.4, up: 3.2, size: .12, life: .9 }); dirt(kit, F.clone().setY(F.y + .15), 10, { sp: 1.6 });
  }
  async function quakeSlam(kit, ctx) {
    const { rnd, dir, lat, f, F, q, wait, up } = on(kit, ctx), a = f.clone().addScaledVector(dir, .4);
    // 1. 地裂一路裂过去，石头一排排拱起来
    kit.spikes(ctx.side, { geo: 'rock', dir: ctx.dir, len: a.distanceTo(F), n: 12, h: .65, life: .9, crack: true });
    kit.march(a, F, 7, 400, (p, i) => { kit.paint('rockspikes', p.clone().addScaledVector(lat, i % 2 ? .32 : -.32), { size: (.75 + i * .12) * q, from: .1, life: .75, mirror: i % 2 > 0, push: i % 2 ? -.2 : .25 }); dirt(kit, p, 3, { sp: .8 }); kit.stage.scar(p, { kind: 'crack', r: .5 }); kit.stage.shock(p, { r: 1.6, amt: .5, ms: 600 }); });
    up(.45, 420); await wait(410); kit.sfx('ground', 'impact', 0);
    // 2. 脚下塌一下，再整圈顶起来
    kit.tween(150, k => { const m = kit.mon(ctx.other); if (m && !kit.RM) m.off.y = -.1 * Math.sin(k * Math.PI); }); kit.circle(ctx.other, { type: 'ground', ...GD, r: 1.35 * q, life: .9, wall: .4 });
    await wait(170);
    kit.paints('rockspikes', 6, i => ({ at: kit.around(F, .95 * q, i, 6), size: rnd(1.25, 1.8) * q, from: .1, life: 1.5, fadeOut: .74, delay: i * .014, mirror: i % 2 > 0, push: i < 3 ? -.2 : .2 }));
    kit.spikes(F, { geo: 'rock', n: 12, r: 1.2 * q, h: 1.25 * q, life: 1.4, crack: true });
    kit.debris(F, 24, { geo: 'rock', speed: 3.6, up: 5, size: .18, life: 1.5 }); dirt(kit, F.clone().setY(F.y + .1), 16, { sp: 2.2, size: 1.4 });
    kit.later(60, () => kit.paint('smokering', F.clone().setY(F.y + .12), { size: 3.6 * q, from: .3, life: .8, col: '#b98a58', col2: '#f4e0b8', push: .3 })); kit.shake(.45);
  }
  T.ground = {
    physical: false, generic: { wave: false },
    charge(kit, ctx) { const { tier: t } = ctx, { rnd, f } = on(kit, ctx); dirt(kit, f, 6 + t * 4); kit.sprites('chip', 6 + t * 5, () => ({ at: f, orbit: [rnd(.4, .9), rnd(0, TAU), rnd(.5, 1.4), rnd(-2, 2), .8], size: rnd(.08, .18), spin: 5, life: rnd(.45, .8), delay: rnd(0, .1 + t * .2), col: '#8a6236', col2: '#dcb88a' })); if (t) kit.stage.scar(f, { kind: 'crack', r: .6 + t * .2, life: 4 }); },
    release: (kit, ctx) => [mudToss, sandTwister, quakeSlam][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, q } = on(kit, ctx); dirt(kit, B.clone().setY(F.y + .3), 6 + t * 5, { sp: 1.2 + t * .3 }); if (t) kit.shockwave(F, { ...GD, r1: 1.5 + t * .8, life: .5, thick: .18, cover: .7 }); if (t === 2) kit.paint('crater', F, { size: 2.9 * q, from: .5, life: 2.6, fadeOut: .5, push: -.6, col: '#5a3a1e', col2: '#c9955c', mix: .8 }); else if (t) kit.stage.scar(F, { kind: 'crack', r: .9 * q }); },
    async after(kit, ctx) { const { F, wait } = on(kit, ctx); await wait(280); dirt(kit, F, 3 + ctx.tier * 4, { sp: .5, size: 1.2 }); },
  };

  // ======================= 岩石 =======================
  const RK = { col: '#8f7f62', col2: '#e8dcc0' };
  // 滚石的几何体（按名字缓存、开场预热时建好，见 battle3d.js 的 warm）
  const boulderGeo = kit => kit.geo('el:boulder', () => {
    const g = new kit.T3.IcosahedronGeometry(1, 2), p = g.attributes.position, n3 = (x, y, z) => { const n = Math.sin(Math.round(x * 900) * .0129898 + Math.round(y * 900) * .078233 + Math.round(z * 900) * .037719) * 43758.5453; return n - Math.floor(n); };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + (n3(x, y, z) - .5) * .24; p.setXYZ(i, x * f, y * f, z * f); }
    const q = g.index ? g.toNonIndexed() : g; if (q !== g) g.dispose(); q.computeVertexNormals(); return q;
  });
  (BFX.warm = BFX.warm || []).push(kit => { boulderGeo(kit); });
  function pebblePop(kit, ctx) {
    const { A, B, q } = on(kit, ctx);
    return kit.volley(A, B, { name: 'boulder', n: 5, gap: 44, ms: 230, on: 3, size: .42 * q, spin: 13, spread: .26 * q, arc: .3, trail: { names: ['puff1', 'chip'], every: 26, size: .2, life: .3, grow: 1.6, ...RK },
      onHit(p, i) { kit.paint('rockburst', p, { size: (i === 3 ? 1.2 : .65) * q, from: .35, life: .3, rot: kit.rnd(0, 6), reveal: true }); kit.debris(p, 2, { geo: 'rock', speed: 1.8, up: 2, size: .08, life: .7 }); } });
  }
  async function rockRoll(kit, ctx) {
    const { V, rnd, dir, f, F, q } = on(kit, ctx), R = .42 * q + .1, s0 = f.clone().addScaledVector(dir, .75), s1 = F.clone().addScaledVector(dir, -R * .7), T3 = kit.T3;
    const m = new T3.Mesh(boulderGeo(kit), kit.toonMat('#958870', { emissive: '#1e180c' })), live = { on: true }; kit.addFx(m, 1.5, () => !live.on); m.castShadow = true; m.userData.noGlow = true; m.layers.disable(1);
    const axis = V(0, 0, 0).crossVectors(V(0, 1, 0), dir).normalize(), rq = new T3.Quaternion(), L = s0.distanceTo(s1), y = p => kit.stage.y(p.x, p.z);
    // 从地里顶出来
    m.scale.setScalar(R); m.position.copy(s0).setY(s0.y - R); dirt(kit, s0, 8, RK); kit.paint('rockspikes', s0, { size: .9 * q, from: .2, life: .4, push: -.2 }); kit.stage.scar(s0, { kind: 'crack', r: .5, life: 5 });
    await kit.tween(110, k => { m.position.y = s0.y - R + 2 * R * kit.EZ.out(k) + Math.sin(k * Math.PI) * .12; });
    // 蹦着滚过去，越滚越快，每落一下扬一团土
    let dist = 0, hopN = 0, lk = 0, acc = 0;
    await kit.tween(430, k => {
      const e = k * (.55 + .45 * k), ph = e * 3, hop = Math.abs(Math.sin(ph * Math.PI)) * .34 * (1 - e * .45), p = V(0, 0, 0).lerpVectors(s0, s1, e); p.y = y(p) + R + hop; m.position.copy(p);
      const dd = e * L - dist; dist += dd; rq.setFromAxisAngle(axis, dd / R); m.quaternion.premultiply(rq); acc += (k - lk) * 430; lk = k;
      if (Math.floor(ph) > hopN) { hopN = Math.floor(ph); const g = p.clone().setY(y(p)); kit.paint('dustlow', g, { size: 1.5 * q, from: .4, life: .45, ...RK }); kit.stage.shock(g, { r: 1.6, amt: .5, ms: 500 }); kit.shake(.07); kit.debris(g, 3, { geo: 'rock', speed: 1.4, up: 2, size: .08, life: .7 }); }
      if (acc > 34) { acc = 0; kit.sprites(['dust1', 'puff1'], 2, () => ({ at: p.clone().setY(y(p) + .1), vel: V(-dir.x * rnd(.3, 1), rnd(.3, .9), -dir.z * rnd(.3, 1)), size: rnd(.3, .5), grow: 1.8, life: .5, ...RK })); }
    });
    live.on = false; const at = m.position.clone();
    kit.paint('rockburst', at, { size: 2.3 * q, from: .35, life: .42, rot: rnd(0, 6), reveal: true }); kit.debris(at, 16, { geo: 'rock', speed: 3, up: 3.6, size: .16, life: 1.2 });
  }
  async function boulderFall(kit, ctx) {
    const { V, rnd, dir, F, H, q, wait, up } = on(kit, ctx); up(1.5, 420);
    // 影子越来越大
    const sh = kit.decal(F, { kind: 'scorch', col: '#2a2218', col2: '#1a140c', r: 1.15, life: 1, opacity: .85 }); kit.tween(560, k => { const s = 2.3 * (.35 + .65 * k * k); sh.scale.set(s, s, 1); });
    const drop = (dx, dz, size, ms, y) => kit.meteor(V(F.x + dx - dir.x * 1.6, F.y + 6.8, F.z + dz - 1.4), V(F.x + dx, F.y + (y || 0), F.z + dz), { head: 'rock', size, ms, smoke: '#7a6a54', smoke2: '#d8c8a8', col: '#c9a26a', col2: '#fff0c8' });
    const bang = p => { kit.paint('rockburst', p.clone().setY(p.y + .2), { size: 1.7 * q, from: .3, life: .4, rot: rnd(0, 6) }); kit.paint('dustlow', p, { size: 1.9 * q, from: .4, life: .6, ...RK }); kit.debris(p, 8, { geo: 'rock', speed: 2.4, up: 3, size: .13, life: 1.1 }); kit.stage.shock(p, { r: 2.4, amt: .7 }); };
    // 两块小的先砸在两边，大的最后正中
    kit.later(60, () => drop(-dir.z * 1.15 - dir.x * .3, dir.x * 1.15, .6, 330).then(bang)); kit.later(190, () => drop(dir.z * 1.05, -dir.x * 1.05, .66, 330).then(bang));
    await wait(250); await drop(0, 0, 1.5 + H * .3, 430, H * .4);
    kit.spikes(F, { geo: 'rock', n: 10, r: 1.05 * q, h: .9 * q, life: 1.4, crack: true }); kit.paints('rockspikes', 4, i => ({ at: kit.around(F, 1.05 * q, i, 4), size: rnd(1, 1.4) * q, from: .15, life: 1.5, fadeOut: .72, mirror: i % 2 > 0 }));
    kit.debris(F, 22, { geo: 'rock', speed: 3.6, up: 4.8, size: .2, life: 1.5 }); kit.paint('smokering', F.clone().setY(F.y + .12), { size: 3.8 * q, from: .3, life: .85, ...RK, push: .3 }); kit.flip('dust', F, { size: 3.2, life: 1, col: '#a8926e', col2: '#f0e2c0', push: .4 }); kit.shake(.45);
  }
  T.rock = {
    physical: false, generic: { wave: false },
    charge(kit, ctx) { const { tier: t } = ctx, { rnd, f } = on(kit, ctx); kit.paints('boulder', 4 + t * 2, () => ({ at: f, orbit: [rnd(.5, .85), rnd(0, TAU), rnd(.7, 1.3), rnd(1.5, 3) * (Math.random() < .5 ? 1 : -1), .9], size: rnd(.16, .3), spin: rnd(-4, 4), life: rnd(.5, .8) + t * .2, delay: rnd(0, .1 + t * .15) })); dirt(kit, f, 5 + t * 3, RK); },
    release: (kit, ctx) => [pebblePop, rockRoll, boulderFall][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, q } = on(kit, ctx); dirt(kit, B.clone().setY(F.y + .3), 5 + t * 5, { ...RK, sp: 1.2 + t * .3 }); if (t) kit.shockwave(F, { ...RK, r1: 1.5 + t * .8, life: .5, thick: .18, cover: .7 }); if (t === 2) kit.paint('crater', F, { size: 2.9 * q, from: .5, life: 2.6, fadeOut: .5, push: -.6, col: '#4a4034', col2: '#cbb890', mix: .85 }); else if (t) kit.stage.scar(F, { kind: 'crack', r: .9 * q }); },
    async after(kit, ctx) { const { F, wait } = on(kit, ctx); await wait(300); dirt(kit, F, 3 + ctx.tier * 4, { ...RK, sp: .5, size: 1.2 }); },
  };
})();
