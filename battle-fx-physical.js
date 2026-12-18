// 回声岛 · 战斗特效库（物理系 + 辅助招式）：一般 normal、功夫 fight、飞行 flying、虫 bug、钢 steel；17 个属性的辅助招式
// 登记到 window.BattleFX.types[type] = { charge?, release, impact?, after?, physical?, lunge?, ult?, generic? }（规格见 tools/FX_SPEC.md §2–§6、§10）：
//   release(kit, ctx) 放出招式，**必须在命中那一刻 resolve**；lunge 给函数时按大小给：t => 参数或 false（false = 站在原地放）
// 辅助招式登记到 window.BattleFX.support[type] = (kit, ctx) => {}（ctx.a、ctx.b 都是自己的中心；返回 Promise，约 0.9 秒，上限 1.2 秒）
// 2026-12-18 第三版：全部改用工具箱（battle-fx-kit.js）和手画的图（kit.paint，assets/fx/paint.webp）：
//   一般 小 Body Bump 冲过去结结实实一撞            中 Star Rush 变成一颗流星撞过去            大 Giant Stomp 跳到天上，一屁股坐下来，地都凹了
//   功夫 小 Quick Punch 快拳连打                     中 Power Kick 抡圆了一脚                   大 Hero Combo 五连击，最后一记上勾拳打上天
//   飞行 小 Wing Slap 三片风刃                        中 Gust Dive 从高处裹着风扎下来             大 Sky Storm 天上卷下来一个大龙卷，风刃乱切
//   虫   小 Buzz Nip 一排毒针                         中 Silk Shot 丝线缠成一张网                 大 Swarm Rush 一大群萤火虫绕着它咬
//   钢   小 Iron Tap 铁头「当」地一下                 中 Steel Spin 两片飞轮来回切                大 Metal Meteor 钢陨石砸下来，钢刺四起
// 安全（FX_SPEC §6）：这里不放全屏闪；自己的大震每招最多一次；「减弱动态效果」时不把对手打飞
(function () {
  'use strict';
  const BFX = window.BattleFX = window.BattleFX || { types: {}, support: {} };
  const T = BFX.types = BFX.types || {}, S = BFX.support = BFX.support || {}, TAU = Math.PI * 2;
  const on = (kit, ctx) => BFX.on(kit, ctx), orbOver = (...a) => BFX.orbOver(...a), pick = a => a[Math.floor(Math.random() * a.length)];
  const GU = { col: '#5a9fd8', col2: '#eef9ff', mix: .8 };   // 手画的旋风换成蓝白色（原图偏绿，看着像草系）
  // 扬一圈土、往外飞的小星星：每种物理招都用得着
  const dust = (kit, at, n, sp, size) => { const { rnd, V } = kit, g = kit.stage, c = g && g.dust && g.name !== 'grass' ? g.dust : ['#efe2bc', '#b59f74']; kit.sprites(['dust1', 'puff1'], n, i => { const a = i / n * TAU + rnd(-.3, .3), v = rnd(.8, 2) * (sp || 1); return { at, vel: V(Math.cos(a) * v, rnd(.2, .9), Math.sin(a) * v), drag: 2.2, size: rnd(.34, .6) * (size || 1), grow: 1.8, life: rnd(.5, .9), fadeIn: .08, col: c[1], col2: c[0], push: -.3 }; }); };
  const stars = (kit, at, n, cols, sp) => { const { rnd } = kit; kit.sprites(['star4', 'star8'], n, () => ({ at, vel: kit.sph(rnd(1.4, 3.6) * (sp || 1)), drag: 2, size: rnd(.14, .32), spin: rnd(-8, 8), life: rnd(.4, .8), col: pick(cols), col2: '#ffffff' })); };

  // ======================= 一般 =======================
  const NO = { col: '#f0a020', col2: '#fff0b8' };
  async function bodyBump(kit, ctx) { const { B, q, rnd, wait, mir } = on(kit, ctx); kit.paint('speedlines', B, { size: 1.8 * q, from: .5, life: .24, rot: rnd(0, 6), ...NO, mix: .5, push: -.4 }); kit.paint('gust', B, { ...GU, size: 1.3 * q, from: .4, life: .3, mirror: mir, opacity: .7, push: .4 }); stars(kit, B, 6, ['#ffc53d', '#ffe9a8']); await wait(30); }
  async function starRush(kit, ctx) {
    const { V, rnd, B, q, wait, dir } = on(kit, ctx), side = ctx.side;
    // 自己就是一颗流星：身上裹着星光，后面拖一条长尾巴
    const at = () => kit.center(side); kit.sprites(['star4', 'star8'], 14, () => ({ at: at().addScaledVector(dir, -rnd(.2, 1.2)).add(kit.sph(.25)), vel: dir.clone().multiplyScalar(-rnd(.4, 1.6)), size: rnd(.2, .44), spin: rnd(-8, 8), life: rnd(.4, .7), col: pick(['#ffc53d', '#ff9ad0', '#8ad0ff']), col2: '#ffffff' }));
    kit.paint('flare', B, { size: 2.3 * q, from: .3, life: .34, rot: rnd(0, 1), spin: 3, ...NO, mix: .6, hot: .5 });
    // 打飞的星星绕着它转一圈再散开
    kit.paints('hitstar', 5, i => ({ at: V(B.x, B.y, B.z), orbit: [.9 * q, i / 5 * TAU, .25, 9, 1.7], size: .6 * q, from: .3, spin: 8, life: .55, col: ['#ffb020', '#ff7ab8', '#5ab8ff', '#7ad06a', '#b07aff'][i], col2: '#fff6dc', mix: .8, hot: .5 }));
    await wait(50);
  }
  async function giantStomp(kit, ctx) {
    const { V, rnd, dir, side, F, f, H, h, q, wait, up } = on(kit, ctx), m = kit.mon(side), gap = f.distanceTo(F) * .9, sh = kit.decal(F, { kind: 'scorch', col: '#2a2218', col2: '#1a140c', r: 1.1, life: 1, opacity: .8 });
    up(.9, 260);
    // 1. 又跳起来，越飞越高，影子盖住对手
    dust(kit, f, 12, 1.3); kit.stage.shock(f, { r: 2.4, amt: .7 }); const top = 2.6 + H * .8, RM = kit.RM;
    kit.tween(520, k => { const s = 2.2 * (.4 + .6 * k); sh.scale.set(s, s, 1); });
    await kit.tween(330, k => { if (RM) return; const e = kit.EZ.out(k); m.off.copy(dir).multiplyScalar(gap * k); m.off.y = top * e; if (m.squash && k < .05) m.squash(.12, 200); });
    kit.paint('flare', V(F.x, F.y + top + h * .5, F.z), { size: 1.5 * q, from: .2, life: .3, ...NO, mix: .6 }); await wait(90);
    // 2. 一屁股坐下来
    if (!RM) kit.sprites('streak', 10, i => ({ at: V(F.x + rnd(-.5, .5) * q, F.y + top * (.5 + i * .07), F.z + rnd(-.3, .3)), vel: V(0, 5, 0), stretch: .2, size: rnd(.4, .8), life: .26, delay: i * .008, col: '#ffe9a8', col2: '#ffffff' }));
    await kit.tween(130, k => { if (RM) return; m.off.copy(dir).multiplyScalar(gap); m.off.y = Math.max(H * .45, top * (1 - k * k)); });
    kit.sfx('ground', 'impact', 1);
    // 3. 地都凹下去：坑、一圈石头、大环
    kit.paint('crater', F, { size: 3 * q, from: .4, life: 2.6, fadeOut: .5, push: -.6, col: '#6a4a2a', col2: '#d8b080', mix: .7 }); kit.paints('rockspikes', 5, i => ({ at: kit.around(F, 1.15 * q, i, 5), size: rnd(.8, 1.2) * q, from: .15, life: 1.1, mirror: i % 2 > 0 }));
    kit.paint('smokering', F.clone().setY(F.y + .1), { size: 3.8 * q, from: .25, life: .8, push: .4 }); kit.debris(F, 16, { speed: 3.2, up: 4.4, size: .15, life: 1.3 }); dust(kit, F.clone().setY(F.y + .1), 18, 2.2, 1.4); kit.stage.shock(F, { r: 6, amt: 1 }); kit.shake(.5);
    // 弹回去
    kit.later(170, () => { const a = m.off.clone(); kit.tween(360, k => { if (RM) return; m.off.copy(a).multiplyScalar(1 - kit.EZ.io(k)); m.off.y = a.y * (1 - k) + Math.sin(k * Math.PI) * .9; }).then(() => { m.off.set(0, 0, 0); dust(kit, kit.feet(side), 8); }); });
  }
  T.normal = {
    physical: true, ult: 'dash', generic: { wave: false }, lunge: t => (t === 1 ? { to: .95, ms: 230, stay: 150, arc: .5, col: '#ffe08a' } : { to: .9, ms: 170, stay: 130, col: '#ffe9c0' }),
    charge(kit, ctx) { const { side, tier: t } = ctx, { rnd, f } = on(kit, ctx); kit.sprites(['star4', 'star8'], 6 + t * 7, () => ({ at: f, orbit: [rnd(.5, .95), rnd(0, TAU), rnd(.5, 1.6), rnd(3, 5), .5], size: rnd(.14, .28), spin: 4, life: rnd(.45, .75), delay: rnd(0, .1 + t * .25), ...NO })); dust(kit, f, 5 + t * 3); if (t === 2) kit.paint('sparkswirl', kit.center(side), { size: 2.2, from: .3, life: 1, spin: 5, ...NO, mix: .85, push: -.6, opacity: .8 }); },
    release: (kit, ctx) => [bodyBump, starRush, giantStomp][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F } = on(kit, ctx); stars(kit, B, 6 + t * 8, ['#ffc53d', '#ffe9a8', '#fff6dc'], 1 + t * .25); if (t) kit.shockwave(F, { ...NO, r1: 1.5 + t * .8, life: .5, thick: .16, cover: .65 }); },
    async after(kit, ctx) { const { F, H, rnd, V, wait } = on(kit, ctx), t = ctx.tier; await wait(240); dust(kit, F, 3 + t * 3, .5); if (t) kit.sprites('star4', 3 + t * 2, i => ({ at: V(F.x, F.y + H * 1.1, F.z), orbit: [.42 + H * .1, i / (3 + t * 2) * TAU, .05, 5, 1], size: rnd(.16, .22), spin: 4, life: .9, ...NO })); },
  };

  // ======================= 功夫 =======================
  const FG = { col: '#e0541a', col2: '#ffd98a' };
  const jab = (kit, p, size, i) => { const { rnd } = kit; kit.paint('hitburst', p, { size, from: .3, life: .2, rot: rnd(0, 6), push: .7 }); kit.sprite('hit' + (1 + i % 3), p, { size: size * .8, grow: 1.5, life: .14, rot: rnd(0, 6), ...FG, layer: 'top', push: .9 }); kit.sprites('streak', 5, () => ({ at: p, vel: kit.sph(rnd(2.4, 4.4)), drag: 3, stretch: .2, size: rnd(.12, .22), life: .25, ...FG })); };
  async function quickPunch(kit, ctx) {
    const { B, q, wait, scr, dir } = on(kit, ctx), m = kit.mon(ctx.other);
    for (let i = 0; i < 3; i++) { const s = i % 2 ? 1 : -1, p = B.clone().add(scr(s * .2 * q, (1 - i) * .22 * q)); kit.paint('speedlines', p, { size: .9 * q, from: .6, life: .14, rot: i, opacity: .7, push: -.2 }); jab(kit, p, (.7 + i * .12) * q, i); if (m && !kit.RM) m.off.copy(dir).multiplyScalar(.06 * (i + 1)); kit.shake(.05); await wait(70); }
    if (m) kit.tween(160, k => m.off.copy(dir).multiplyScalar(.18 * (1 - k)));
  }
  async function powerKick(kit, ctx) {
    const { V, rnd, B, F, q, mir, wait, scr } = on(kit, ctx);
    // 一道又粗又亮的弧光抡下来，踢中那一下往外炸
    kit.slash(B.clone().add(scr(0, .2)), { ...FG, len: 3 * q, width: 1, rot: mir ? -.5 : .5, dir: mir ? 1 : -1, life: .36, arc: 2.8 }); kit.paint('windblade', B, { size: 2.4 * q, from: .5, life: .3, mirror: mir, ...FG, mix: .85, push: .5 });
    await wait(90); jab(kit, B, 1.3 * q, 1); kit.paint('speedlines', B, { size: 2.6 * q, from: .5, life: .3, rot: rnd(0, 6), ...FG, mix: .5, push: -.6 });
    kit.sprites('flame1', 6, () => ({ at: B, vel: kit.sph(rnd(1, 2.4)), drag: 2, size: rnd(.3, .5) * q, life: .35, ...FG })); dust(kit, V(F.x, F.y + .1, F.z), 8, 1.3);
  }
  async function heroCombo(kit, ctx) {
    const { V, rnd, dir, side, other, F, f, H, q, wait, scr } = on(kit, ctx), me = kit.mon(side), foe = kit.mon(other), gap = f.distanceTo(F), RM = kit.RM, back = dir.clone().multiplyScalar(gap * .72);
    const body = V(F.x, F.y + H * .5, F.z);
    // 1. 眨眼就到跟前
    if (me.ghost) me.ghost('#ffb27a', .3); if (!RM) me.off.copy(back); kit.paint('speedlines', body, { size: 2.6 * q, from: .4, life: .26, ...FG, mix: .4, push: -.5 }); dust(kit, f, 8, 1.3); await wait(60);
    // 2. 左右开弓，越打越重；每一拳都从另一边来
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1, p = body.clone().add(scr(s * .28 * q, (rnd(-.22, .3)) * q)); jab(kit, p, (.95 + i * .12) * q, i); if (i % 2) kit.slash(p, { ...FG, len: 1.7 * q, rot: s * .7, dir: s, life: .24 });
      if (!RM) { me.off.copy(back).add(scr(s * .3 * q, 0)); foe.off.copy(scr(-s * .07, .02)); } if (me.ghost && i % 2 === 0) me.ghost('#ffb27a', .22); kit.sfx('fight', 'impact', 0); kit.stage.shock(F, { r: 1.6, amt: .35, ms: 400 }); await wait(82);
    }
    // 3. 蹲一下，上勾拳打上天
    if (!RM) { me.off.copy(back); foe.off.set(0, 0, 0); } kit.sprites('streak', 14, () => ({ at: body, suck: [rnd(1, 1.7) * q, rnd(0, TAU), rnd(-.5, .5), 2], size: rnd(.16, .26), life: .2, ...FG })); await wait(130);
    kit.pillar(F, { style: 'light', col: '#f07a20', col2: '#ffe6a8', r: .38 * q, h: 3 * q, life: .6, rise: .06 }); kit.slash(body, { ...FG, len: 3.2 * q, width: 1.1, rot: 1.4, dir: 1, life: .4, arc: 2.6 }); kit.debris(F, 12, { speed: 2.6, up: 4.2, size: .13 }); dust(kit, F, 14, 1.8, 1.2); kit.shake(.36);
    const hi = RM ? 0 : .95; kit.tween(620, k => { foe.off.y = hi * Math.sin(Math.min(1, k * 1.05) * Math.PI); }).then(() => { foe.off.y = 0; if (hi) { dust(kit, kit.feet(other), 8, 1.2); kit.stage.shock(F, { r: 2.6, amt: .6 }); } });
    kit.later(140, () => { const a = me.off.clone(); kit.tween(300, k => { if (RM) return; me.off.copy(a).multiplyScalar(1 - kit.EZ.io(k)); me.off.y = Math.sin(k * Math.PI) * .4; }).then(() => me.off.set(0, 0, 0)); });
  }
  T.fight = {
    physical: true, ult: 'dash', generic: { wave: false }, lunge: t => (t === 1 ? { to: .86, ms: 190, stay: 220, arc: .45, col: '#ffc49a' } : { to: .86, ms: 140, stay: 260, col: '#ffc49a' }),
    charge(kit, ctx) { const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx), n = 2 + t * 2; kit.sprites(['streak', 'flame1', 'star4'], 8 + t * 8, i => (i % 3 ? { at: f, orbit: [rnd(.4, .9), rnd(0, TAU), rnd(.7, 1.8), rnd(-1, 1), .5], size: rnd(.14, .34), life: rnd(.4, .65), delay: rnd(0, .1 + t * .25), ...FG } : { at: V0(kit, f, rnd), vel: kit.V(0, rnd(2, 3.4), 0), stretch: .16, size: rnd(.14, .24), life: rnd(.3, .5), delay: rnd(0, .1 + t * .25), ...FG })); if (t) kit.paints('flame', n, i => ({ at: kit.around(side, .5 + h * .18, i, n), size: rnd(.36, .5), from: .2, life: rnd(.45, .65) + t * .15, delay: rnd(0, .15), mirror: i % 2 > 0, ...FG, mix: .6 })); dust(kit, f, 4 + t * 4); },
    release: (kit, ctx) => [quickPunch, powerKick, heroCombo][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, q } = on(kit, ctx); stars(kit, B, 5 + t * 7, ['#ff8a3d', '#ffd98a'], 1.1 + t * .25); if (t) { kit.shockwave(F, { ...FG, r1: 1.5 + t * .8, life: .48, thick: .17, cover: .65 }); kit.stage.scar(F, { kind: 'crack', r: (.6 + t * .35) * q }); } },
    async after(kit, ctx) { const { F, wait } = on(kit, ctx); await wait(260); dust(kit, F, 3 + ctx.tier * 3, .5); },
  };
  const V0 = (kit, f, rnd) => f.clone().add(kit.V(rnd(-.6, .6), rnd(0, .3), rnd(-.5, .5)));

  // ======================= 飞行 =======================
  const FL = { col: '#4a9ae0', col2: '#e6f6ff' }, FW = { col: '#7ec6ee', col2: '#ffffff' };
  const feathers = (kit, at, n, sp) => { const { rnd, V } = kit; kit.sprites('feather', n, () => ({ at, vel: kit.sph(rnd(1, 2.8) * (sp || 1)).add(V(0, .8, 0)), grav: -1.4, drag: 1.8, size: rnd(.2, .36), spin: rnd(-4, 4), rot: rnd(0, 6), life: rnd(.8, 1.5), col: '#8fc4ea', col2: '#ffffff' })); };
  function wingSlap(kit, ctx) {
    const { A, B, q, mir } = on(kit, ctx); kit.stage.wind(ctx.dir.x, ctx.dir.z, .7, 600);
    return kit.volley(A, B, { name: 'windblade', n: 3, gap: 75, ms: 250, on: 1, size: 1 * q, rot: null, spin: mir ? 15 : -15, curve: .7, spread: .16, col: '#4a9ae0', col2: '#f2fbff', mix: .7, trail: { names: ['feather', 'streak'], every: 30, size: .2, life: .4, ...FL, drift: 1 }, ribbon: { ...FW, width: .2 },
      onHit(p, i) { kit.slash(p, { ...FL, len: 1.9 * q, rot: i % 2 ? .7 : -.65, dir: i % 2 ? -1 : 1, life: .3 }); feathers(kit, p, 4); } });
  }
  async function gustDive(kit, ctx) {
    const { V, rnd, dir, side, F, f, H, h, q, wait } = on(kit, ctx), m = kit.mon(side), gap = f.distanceTo(F), RM = kit.RM, p = V(0, 0, 0);
    // 1. 扇着风升上去
    kit.paint('gust', f, { ...GU, size: 1.8 * q, from: .3, life: .4, center: true, opacity: .8 }); dust(kit, f, 10, 1.4); feathers(kit, kit.center(side), 6); kit.stage.shock(f, { r: 2.6, amt: .7 });
    const top = 1.2 + h * .7; await kit.tween(210, k => { if (RM) return; m.off.copy(dir).multiplyScalar(-.35 * k); m.off.y = top * kit.EZ.out(k); });
    // 2. 裹着一个风锥斜着扎下来
    kit.stage.wind(dir.x, dir.z, 1, 800); let acc = 0, lk = 0;
    const cone = kit.paint('windblade', kit.center(side), { size: 1.7 * q, life: .34, spin: ctx.side === 'foe' ? 20 : -20, col: '#4a9ae0', col2: '#ffffff', mix: .6, push: .6, opacity: .85 });
    kit.ribbon([kit.center(side), kit.center(side).lerp(V(F.x, F.y + H * .5, F.z), .5).setY(F.y + H * .5 + top * .35), V(F.x, F.y + H * .5, F.z)], { ...FL, width: .6 * q, life: .5, tail: .9 });
    await kit.tween(180, k => { const e = k * k; if (!RM) { m.off.copy(dir).multiplyScalar(-.35 + (gap * .86 + .35) * e); m.off.y = top * (1 - e) + H * .15 * e; } p.copy(kit.center(side)); cone.move(p); acc += (k - lk) * 180; lk = k; if (acc > 22) { acc = 0; kit.sprites(['streak', 'feather'], 3, () => ({ at: p.clone().add(kit.sph(.3)), vel: dir.clone().multiplyScalar(-1.5), size: rnd(.3, .5), life: .3, ...FW })); if (m.ghost) m.ghost('#bfe4ff', .2); } });
    kit.paint('gust', V(F.x, F.y + H * .45, F.z), { ...GU, size: 2.6 * q, from: .3, life: .45, spin: -4, push: .5 });
    kit.later(90, () => { const a = m.off.clone(); kit.tween(320, k => { if (RM) return; m.off.copy(a).multiplyScalar(1 - kit.EZ.io(k)); m.off.y += Math.sin(k * Math.PI) * .6; }).then(() => m.off.set(0, 0, 0)); });
  }
  async function skyStorm(kit, ctx) {
    const { V, rnd, dir, other, F, H, q, wait, up } = on(kit, ctx), foe = kit.mon(other), RM = kit.RM, c = V(F.x, F.y + H * .5, F.z); up(1, 400);
    kit.stage.wind(dir.x, dir.z, 1, 1600); kit.circle(other, { type: 'flying', ...FL, r: 1.4 * q, life: 1.6, wall: .5 });
    // 1. 天上的云转成一圈，大龙卷从上面卷下来
    kit.sprites(['puff1', 'puff2', 'puff3'], 16, i => ({ at: V(F.x, F.y + 3.4 * q, F.z), orbit: [rnd(.7, 1.7) * q, i / 16 * TAU, 0, 3, .85], size: rnd(.9, 1.4) * q, life: 1.5, fadeIn: .2, fadeOut: .75, col: '#8ab4d8', col2: '#f6fcff', push: 0 }));
    await wait(170); kit.twister(F, { col: '#6ab0e4', col2: '#f2fbff', r: 1 * q, h: 3.6 * q, foot: .35, life: 1, spin: 10, dust: '#d8e8f2' });   // 摔下来那一刻（约 0.75 秒）正好开始淡，不在命中后还裹着它
    kit.paint('tornado', F, { size: 3.6 * q, from: .3, life: .95, fadeOut: .75, push: -.7, col: '#5aa4e0', col2: '#f4fcff', mix: .5, opacity: .9 });
    kit.sprites(['feather', 'leaf1', 'streak'], 30, i => ({ at: F, orbit: [rnd(.6, 1.2) * q, rnd(0, TAU), rnd(1.4, 3.4), rnd(7, 10), 1.3], size: rnd(.18, .36), spin: 6, life: rnd(.45, .8), delay: rnd(0, .5), ...(i % 5 ? FL : { col: '#4fb83a', col2: '#d0f58a' }) }));
    // 2. 卷起来，风刃一片片从四面切过去
    kit.tween(560, k => { if (!RM) { foe.off.y = .6 * kit.EZ.out(k); } });
    for (let i = 0; i < 6; i++) kit.later(120 + i * 80, () => { const a = i * 2.2, s = c.clone().add(V(Math.cos(a) * 2.2 * q, .5 + rnd(0, .4), Math.sin(a) * 1.4 * q)); kit.volley(s, c.clone().setY(c.y + .4), { name: 'windblade', ms: 170, size: 1.2 * q, spin: i % 2 ? 14 : -14, col: '#4a9ae0', col2: '#ffffff', mix: .65, onHit(p) { kit.slash(p, { ...FL, len: 2.3 * q, rot: a, dir: i % 2 ? 1 : -1, life: .28 }); kit.sfx('flying', 'launch', 0); } }); });
    await wait(640); kit.sfx('flying', 'impact', 0);
    // 3. 往下一摔
    await kit.tween(110, k => { if (!RM) foe.off.y = .6 * (1 - k * k); }); foe.off.y = 0;
    // 摔下来以后的烟圈、旋风都在它身后散开（以前在前面，镜头推近时整整 0.6 秒一片白，看不出打中了谁；FX_SPEC §6）
    kit.paint('smokering', F.clone().setY(F.y + .12), { size: 3.8 * q, from: .25, life: .7, col: '#8ab8dc', col2: '#ffffff', push: -.4 }); kit.paint('gust', c, { ...GU, size: 2.8 * q, from: .3, life: .45, spin: -3, push: -.8, opacity: .7 }); feathers(kit, c, 20, 1.6); dust(kit, F, 14, 2); kit.stage.shock(F, { r: 6, amt: 1 }); kit.shake(.34);
  }
  T.flying = {
    physical: false, ult: 'float', generic: { wave: false },
    charge(kit, ctx) { const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx); kit.sprites(['feather', 'streak'], 7 + t * 7, () => ({ at: f, orbit: [rnd(.5, 1), rnd(0, TAU), rnd(.6, 1.7), rnd(5, 8), .7], size: rnd(.16, .32), spin: 3, life: rnd(.45, .7), delay: rnd(0, .1 + t * .25), ...FL })); kit.paint('gust', side, { ...GU, size: 1.2 + h * .3 + t * .3, from: .4, life: .45 + t * .25, spin: -5, center: true, opacity: .6, push: -.5 }); kit.stage.shock(f, { r: 1.8 + t, amt: .4 + t * .2 }); },
    release: (kit, ctx) => [wingSlap, gustDive, skyStorm][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F } = on(kit, ctx); feathers(kit, B, 3 + t * 4); if (t) kit.shockwave(F, { ...FL, r1: 1.6 + t * .8, life: .5, thick: .14, cover: .6 }); },
    async after(kit, ctx) { const { F, V, rnd, wait } = on(kit, ctx), t = ctx.tier; await wait(300); kit.sprites('feather', 3 + t * 4, () => ({ at: V(F.x + rnd(-.9, .9), F.y + rnd(1.2, 2.4), F.z + rnd(-.6, .6)), vel: V(rnd(-.5, .5), -rnd(.4, .8), 0), size: rnd(.18, .3), spin: rnd(-2, 2), rot: rnd(0, 6), life: rnd(1.1, 1.8), delay: rnd(0, .3), col: '#8fc4ea', col2: '#ffffff' })); },
  };

  // ======================= 虫 =======================
  const BU = { col: '#7a9e12', col2: '#f2ffa0' }, SILK = { col: '#b8c47a', col2: '#ffffff' };
  function buzzNip(kit, ctx) {
    const { A, B, q } = on(kit, ctx);
    return kit.volley(A, B, { name: 'shard2', art: 'sprite', n: 5, gap: 42, ms: 210, on: 3, size: .55 * q, rot: -Math.PI / 2, spread: .26 * q, curve: .4, ...BU, trail: { names: ['star4', 'leaf2'], every: 26, size: .15, life: .28, ...BU }, ribbon: { ...BU, width: .1 },
      onHit(p, i) { kit.paint('cross', p, { size: (i === 3 ? 1.3 : .7) * q, from: .4, life: .24, rot: kit.rnd(0, 6), ...BU, mix: .85, hot: .6 }); kit.sprites('goo', 3, () => ({ at: p, vel: kit.sph(kit.rnd(.8, 2)), grav: -5, size: kit.rnd(.08, .16), life: .4, ...BU })); } });
  }
  async function silkShot(kit, ctx) {
    const { V, rnd, A, B, F, H, q, lat, wait } = on(kit, ctx), c = V(F.x, F.y + H * .5, F.z);
    // 五根丝线扭着飞过去
    for (let i = 0; i < 5; i++) { const s = (i - 2) * .3; kit.ribbon([A, A.clone().lerp(B, .5).addScaledVector(lat, s * 2.2).setY(A.y + .7 - Math.abs(s)), B.clone().addScaledVector(lat, s * .7).setY(B.y + (i % 2 ? .2 : -.15))], { ...SILK, width: .12, life: .62, tail: .9, cover: .85 }); }
    await wait(250); kit.sfx('bug', 'impact', 0);
    // 缠成茧：一圈圈丝从下往上绕 + 一张网罩上去
    kit.ribbon((t, out) => { const a = t * 24, r = (.62 + .12 * Math.sin(t * 9)) * q * Math.sin(Math.PI * (.18 + t * .7)); return out.set(F.x + Math.cos(a) * r, F.y + t * H * 1.15, F.z + Math.sin(a) * r); }, { ...SILK, width: .1, life: 1.15, tail: 1.2, cover: .9 });
    kit.sprite('circle2', c, { size: 2.2 * q, from: .15, life: .85, col: '#c8d08a', col2: '#ffffff', push: .6, cover: .8, spin: .4 });
    kit.sprites(['streak', 'star4'], 10, () => ({ at: c, vel: kit.sph(rnd(.6, 1.6)), size: rnd(.12, .22), life: .5, ...SILK }));
    await wait(250);
  }
  async function swarmRush(kit, ctx) {
    const { V, rnd, other, F, H, A, q, wait } = on(kit, ctx), c = V(F.x, F.y + H * .5, F.z), N = Math.round(12 + 16 * (kit.qs && kit.qs.pmul != null ? Math.min(1, kit.qs.pmul) : .6));
    kit.circle(other, { type: 'bug', ...BU, r: 1.35 * q, life: 1.7, wall: .5 });
    // 一大群萤火虫从出招点涌过去，绕着它飞，越咬越快
    const bugs = []; for (let i = 0; i < N; i++) bugs.push({ a: rnd(0, TAU), r: rnd(.75, 1.4) * q, y: rnd(.1, 1.1), w: rnd(5, 8) * (i % 2 ? 1 : -1), d: rnd(0, .28), o: kit.sph(.3), b: kit.sprite('star8', A, { size: rnd(.26, .4), life: 1.6, fadeOut: .92, fadeIn: .04, ...BU, hot: .6, layer: 'top' }), g: i % 2 ? kit.sprite('leaf2', A, { size: rnd(.22, .32), life: 1.6, fadeOut: .92, spin: rnd(18, 26), col: '#a8c84a', col2: '#ffffff', opacity: .8 }) : null });
    const p = V(0, 0, 0), e = V(0, 0, 0); let last = 0, n = 0;
    await kit.tween(920, (k, t) => {
      bugs.forEach(b => { const u = kit.EZ.io(Math.min(1, Math.max(0, (k - b.d) / .34))), s = b.a + k * b.w * 1.6, dive = .5 + .5 * Math.cos(k * 18 + b.a * 3); e.set(c.x + Math.cos(s) * b.r * dive, F.y + (b.y + .14 * Math.sin(s * 3)) * H, c.z + Math.sin(s) * b.r * dive); p.copy(A).add(b.o).lerp(e, u); p.y += Math.sin(u * Math.PI) * .5; b.b.move(p); if (b.g) b.g.move(p); });
      if (k > .34 && k - last > .085) { last = k; n++; const at = c.clone().add(kit.sph(.36 * q)); kit.paint('cross', at, { size: rnd(.8, 1.2) * q, from: .4, life: .2, rot: rnd(0, 6), ...BU, mix: .85, hot: .6, push: .6 }); if (n % 2) kit.shake(.04); }
    });
    // 一起炸开
    bugs.forEach(b => { b.b.stop(.1); if (b.g) b.g.stop(.1); }); kit.paint('poison', F, { size: 2.2 * q, from: .2, life: .6, ...BU, mix: .9 }); kit.sprites(['star8', 'leaf2'], 22, () => ({ at: c, vel: kit.sph(rnd(2, 4.4)).add(V(0, 1, 0)), drag: 1.8, size: rnd(.16, .34), spin: rnd(-9, 9), life: rnd(.5, 1), ...BU })); kit.shake(.28);
  }
  T.bug = {
    physical: false, ult: 'dash', generic: { wave: false },
    charge(kit, ctx) { const { tier: t } = ctx, { rnd, f } = on(kit, ctx); kit.sprites(['star8', 'leaf2'], 8 + t * 8, i => ({ at: f, orbit: [rnd(.5, 1), rnd(0, TAU), rnd(.3, 1.5), rnd(4, 8) * (i % 2 ? 1 : -1), .3], size: rnd(.12, .26), spin: i % 2 ? 20 : 3, life: rnd(.5, .85), delay: rnd(0, .1 + t * .25), ...BU })); },
    release: (kit, ctx) => [buzzNip, silkShot, swarmRush][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F } = on(kit, ctx); stars(kit, B, 5 + t * 6, ['#9ec81a', '#f2ffa0']); if (t) kit.shockwave(F, { ...BU, r1: 1.5 + t * .7, life: .5, thick: .14, cover: .65 }); },
    async after(kit, ctx) { const { F, V, rnd, wait } = on(kit, ctx), t = ctx.tier; await wait(260); kit.sprites('star8', 4 + t * 5, () => ({ at: V(F.x + rnd(-1, 1), F.y + rnd(.3, 1.4), F.z + rnd(-.6, .6)), vel: V(rnd(-.3, .3), rnd(.3, .7), 0), size: rnd(.1, .18), life: rnd(.9, 1.5), delay: rnd(0, .4), ...BU })); },
  };

  // ======================= 钢 =======================
  const ST = { col: '#6f87a0', col2: '#f0f7ff' }, GLOW = { col: '#f08a20', col2: '#fff0b0' };
  const clang = (kit, at, n, sp) => { const { rnd } = kit; kit.sprites(['spark', 'streak'], n, i => ({ at, vel: kit.sph(rnd(2.4, 5) * (sp || 1)).add(kit.V(0, 1, 0)), grav: -7, drag: 1.2, stretch: i % 2 ? .12 : 0, size: rnd(.1, .22), life: rnd(.35, .7), ...GLOW })); };
  async function ironTap(kit, ctx) { const { B, q, rnd, wait } = on(kit, ctx); kit.paint('flare', B, { size: 1.8 * q, from: .3, life: .28, ...ST, mix: .6, hot: .6 }); kit.sprite('ripple', B, { size: 1.6 * q, from: .3, life: .34, ...ST, layer: 'top' }); clang(kit, B, 12); kit.slash(B, { ...ST, len: 1.8 * q, rot: rnd(-.5, .5), life: .28 }); await wait(30); }
  async function steelSpin(kit, ctx) {
    const { V, A, B, q, lat, dir, wait } = on(kit, ctx), p = V(0, 0, 0), far = B.clone().addScaledVector(dir, .9), disc = s => { const w = kit.paint('windblade', A, { size: 1.15 * q, life: .95, from: .4, fadeOut: .95, spin: s * 24, col: '#6f87a0', col2: '#ffffff', mix: .95, push: .3 }), x = kit.paint('cross', A, { size: .95 * q, life: .95, from: .4, fadeOut: .95, spin: s * 24, ...ST, mix: .9, push: .35 }); return { s, m(v) { w.move(v); x.move(v); }, stop() { w.stop(.05); x.stop(.05); } }; };
    // 两片飞轮从左右拐过去，切过身体，转一圈从背后再切回来
    const ds = [disc(1), disc(-1)], path = (k, s) => { if (k < .5) { const u = k * 2; p.lerpVectors(A, far, u).addScaledVector(lat, s * Math.sin(u * Math.PI) * .85); } else { const u = (k - .5) * 2; p.lerpVectors(far, A, u * .75).addScaledVector(lat, -s * Math.sin(u * Math.PI) * .7); } p.y += Math.sin(k * TAU) * .16; return p; };
    ds.forEach(d => { let lk = 0; kit.tween(820, k => { d.m(path(k, d.s)); if (k - lk > .04) { lk = k; kit.sprites('streak', 1, () => ({ at: p.clone(), size: .5, life: .18, rot: kit.rnd(0, 6), ...ST })); } }).then(() => d.stop()); });
    await wait(330); kit.sfx('steel', 'impact', 0); clang(kit, B, 14); kit.slash(B, { ...ST, len: 2.1 * q, rot: .6, dir: 1, life: .3 }); kit.paint('steelburst', B, { size: 1.4 * q, from: .3, life: .28 }); kit.shake(.08);
    await wait(190); kit.slash(B, { ...ST, len: 2.4 * q, rot: -.6, dir: -1, life: .32 });
  }
  async function metalMeteor(kit, ctx) {
    const { V, rnd, dir, other, F, H, q, wait, up } = on(kit, ctx); up(1.3, 400);
    // 1. 天上的铁屑吸成一团，地上的法阵亮起来
    const sky = V(F.x - dir.x * 1.2, F.y + 5.2, F.z - 1.2); kit.circle(other, { type: 'steel', ...ST, r: 1.4 * q, life: 1.4, wall: .4 }); kit.sprites(['chip', 'spark'], 26, i => ({ at: sky, suck: [rnd(1, 2.4), rnd(0, TAU), rnd(-.8, .8), rnd(3, 6)], size: rnd(.14, .3), spin: 8, life: rnd(.25, .4), delay: rnd(0, .12), ...(i % 3 ? ST : GLOW) }));
    const sh = kit.decal(F, { kind: 'scorch', col: '#1c222c', col2: '#10141a', r: 1.1, life: 1, opacity: .8 }); kit.tween(620, k => { const s = 2.2 * (.35 + .65 * k * k); sh.scale.set(s, s, 1); });
    // 两根钢柱先插在两边
    const rod = (s, d) => kit.later(d, () => kit.meteor(V(F.x + dir.z * s * 1.1 - dir.x, F.y + 5.6, F.z - dir.x * s * 1.1 - 1), V(F.x + dir.z * s * 1.1, F.y, F.z - dir.x * s * 1.1), { head: 'rock', size: .5, ms: 300, smoke: '#5a6472', smoke2: '#c8d4e0', col: '#f08a20', col2: '#fff0b0' }).then(p => { clang(kit, p, 10); kit.paint('steelburst', p.clone().setY(p.y + .25), { size: 1.5 * q, from: .3, life: .32 }); kit.spikes(p, { geo: 'metal', n: 5, r: .4, h: .6, life: 1.2, crack: true }); }));
    rod(1, 80); rod(-1, 190); await wait(280);
    // 2. 大钢陨石砸下来
    await kit.meteor(V(F.x - dir.x * 1.8, F.y + 6.8, F.z - 1.5), V(F.x, F.y + H * .4, F.z), { head: 'rock', size: 1.4 + H * .3, ms: 430, smoke: '#4a5260', smoke2: '#c8d4e0', col: '#f08a20', col2: '#fff0b0' });
    kit.spikes(F, { geo: 'metal', n: 13, r: 1.15 * q, h: 1.2 * q, life: 1.4, crack: true }); kit.debris(V(F.x, F.y + .4, F.z), 22, { geo: 'metal', speed: 3.6, up: 4.6, size: .17, life: 1.5 }); clang(kit, V(F.x, F.y + H * .5, F.z), 30, 1.3);
    kit.paint('smokering', F.clone().setY(F.y + .12), { size: 3.7 * q, from: .25, life: .8, col: '#7a8698', col2: '#eef4fa', push: .4 }); kit.paint('flare', V(F.x, F.y + H * .6, F.z), { size: 3 * q, from: .2, life: .4, ...GLOW, mix: .7, hot: .6 }); kit.shake(.48);
  }
  T.steel = {
    physical: false, ult: 'float', generic: { wave: false }, lunge: t => (t === 0 ? { to: .9, ms: 170, stay: 130, col: '#d0dcea' } : false),
    charge(kit, ctx) { const { side, tier: t } = ctx, { rnd, f, h } = on(kit, ctx); kit.sprites(['chip', 'star4'], 8 + t * 7, i => ({ at: f, orbit: [rnd(.5, 1), rnd(0, TAU), rnd(.4, 1.5), rnd(3, 5), .3], size: rnd(.14, .28), spin: 6, life: rnd(.5, .8), delay: rnd(0, .1 + t * .25), ...ST })); if (t) kit.slash(kit.center(side), { ...ST, len: 1.4 + h * .4, rot: .8, life: .5, push: .8 }); if (t === 2) kit.paint('steelburst', kit.center(side), { size: 2.2, from: .3, life: .8, spin: 2, push: -.6, opacity: .8 }); },
    release: (kit, ctx) => [ironTap, steelSpin, metalMeteor][ctx.tier](kit, ctx),
    impact(kit, ctx) { const { tier: t } = ctx, { B, F, q } = on(kit, ctx); clang(kit, B, 8 + t * 8, 1 + t * .2); if (t) { kit.shockwave(F, { ...ST, r1: 1.5 + t * .8, life: .48, thick: .15, cover: .7 }); kit.stage.scar(F, { kind: 'crack', r: (.5 + t * .4) * q }); } },
    async after(kit, ctx) { const { F, V, H, rnd, wait } = on(kit, ctx), t = ctx.tier; await wait(260); kit.sprites('spark', 4 + t * 5, () => ({ at: V(F.x + rnd(-.7, .7), F.y + rnd(.2, H), F.z + rnd(-.5, .5)), vel: V(0, rnd(.2, .6), 0), size: rnd(.08, .14), life: rnd(.6, 1.1), delay: rnd(0, .4), ...GLOW })); },
  };

  // ======================================================================
  // 辅助招式（17 个属性）：原地变强——脚下法阵 + 这个属性的蓄力画面，0.6 秒时「嗡」地一下
  //   col / col2 光的颜色；art 手画的主图（[名字, 大小, 转多快, 重新上色几成]）；bits 绕身往上飞的小图；pulse「嗡」那一下多加的东西
  // ======================================================================
  const around = (kit, side, name, n, o) => { const h = kit.mon(side).height; kit.paints(name, n, i => Object.assign({ at: kit.around(side, .55 + h * .2, i, n), from: .15, mirror: i % 2 > 0, delay: i * .03 }, o(i, h))); };
  const SUP = {
    normal: { col: '#f0a020', col2: '#fff0b8', art: ['sparkswirl', 2, 5, .85], bits: ['star4', 'star8'], pulse(kit, ctx, c, h) { [0, 1, 2].forEach(i => kit.later(i * 80, () => kit.sprite('ripple', c, { size: 1.2 * h, from: .3, grow: 2, life: .42, col: '#f0a020', col2: '#fff6dc', layer: 'top' }))); kit.stage.shock(kit.feet(ctx.side), { r: 3.5, amt: .9 }); } },
    fire: { col: '#ff5a1a', col2: '#ffd34a', bits: ['embers', 'flame1'], motif: (kit, ctx) => around(kit, ctx.side, 'flame', 7, (i, h) => ({ size: kit.rnd(.5, .8) * h, life: .85 })), pulse: (kit, ctx, c, h) => kit.pillar(ctx.side, { style: 'fire', r: .4 * h, h: 2 * h, life: .6, col: '#ff5a1a', col2: '#ffd34a' }) },
    water: { col: '#2f9bf0', col2: '#d8f4ff', bits: ['drop', 'bubble'], motif: (kit, ctx, c, h) => kit.paint('waterspout', ctx.side, { size: 1.9 * h, from: .2, life: .85, push: -.7 }), pulse(kit, ctx, c, h) { kit.flip('splash', ctx.side, { size: 1.5 * h, life: .6, col: '#2f9bf0', col2: '#d8f4ff' }); kit.sprites(['star4', 'drop'], 16, i => ({ at: kit.feet(ctx.side), orbit: [.5 * h, i * .7, 1.4 * h, 2, 1], size: kit.rnd(.14, .26), life: .7, delay: i * .02, col: '#3fd0a0', col2: '#eafff6' })); } },
    grass: { col: '#3fae3a', col2: '#d0f58a', art: ['leafswirl', 1.9, 4, 0], bits: ['leaf1', 'leaf2', 'petal1'], pulse: (kit, ctx) => around(kit, ctx.side, 'petals', 5, (i, h) => ({ size: .5 * h, life: .9, rot: kit.rnd(0, 6), center: true })) },
    spark: { col: '#f5a800', col2: '#fff3a0', art: ['arcs', 1.7, 5, 0], bits: ['spark', 'arc1'], pulse(kit, ctx, c, h) { kit.paint('bolt', ctx.side, { size: 2.6 * h, from: .85, aspect: .5, life: .3, push: -.3 }); kit.paint('elecburst', c, { size: 1.7 * h, from: .3, life: .34, push: -.4 }); } },
    ice: { col: '#3fa9ef', col2: '#dff8ff', art: ['snowburst', 1.8, 3, 0], bits: ['flake', 'star4'], pulse: (kit, ctx) => { around(kit, ctx.side, 'icecrystal', 6, (i, h) => ({ size: kit.rnd(.5, .75) * h, life: .9 })); kit.stage.scar(kit.feet(ctx.side), { kind: 'frost', r: 1, life: 5 }); } },
    fight: { col: '#e0541a', col2: '#ffd98a', bits: ['streak', 'flame1'], motif: (kit, ctx) => around(kit, ctx.side, 'flame', 5, (i, h) => ({ size: kit.rnd(.45, .7) * h, life: .8, col: '#e0541a', col2: '#ffd98a', mix: .6 })), pulse(kit, ctx, c, h) { kit.paint('hitburst', c, { size: 1.9 * h, from: .3, life: .3, push: -.4 }); dust(kit, kit.feet(ctx.side), 12, 1.6); kit.stage.scar(kit.feet(ctx.side), { kind: 'crack', r: .8, life: 5 }); kit.shake(.12); } },
    poison: { col: '#8a3fd0', col2: '#e8b8ff', bits: ['bubble', 'goo'], motif: (kit, ctx, c, h) => kit.paint('poison', ctx.side, { size: 1.8 * h, from: .2, life: .9, col: '#8a3fd0', col2: '#e8b8ff', mix: .9, push: -.5 }), pulse: (kit, ctx) => kit.stage.scar(kit.feet(ctx.side), { kind: 'poison', r: 1, life: 5 }) },
    ground: { col: '#a8773f', col2: '#f0d8a8', bits: ['chip', 'dust1'], motif: (kit, ctx) => around(kit, ctx.side, 'boulder', 5, (i, h) => ({ size: .28 * h, orbit: [.6 * h, i * 1.26, 1.1 * h, 4, .8], spin: 4, life: .8 })), pulse(kit, ctx) { around(kit, ctx.side, 'rockspikes', 5, (i, h) => ({ size: kit.rnd(.5, .8) * h, life: .8 })); dust(kit, kit.feet(ctx.side), 12, 1.6); } },
    flying: { col: '#4a9ae0', col2: '#e6f6ff', art: ['gust', 1.8, -7, .8], bits: ['feather', 'streak'], pulse(kit, ctx) { const f = kit.feet(ctx.side); kit.stage.shock(f, { r: 3.5, amt: .9 }); kit.paint('tornado', ctx.side, { size: 2.1, from: .3, life: .6, col: '#5aa4e0', col2: '#f4fcff', mix: .5, push: -.6 }); } },
    psychic: { col: '#e0409a', col2: '#ffd0f0', art: ['sparkswirl', 2, -4, .85], bits: ['star4', 'ring'], pulse: (kit, ctx, c, h) => kit.sprite('eye', c.clone().setY(c.y + h * .75), { size: 1.1, from: .2, life: .5, col: '#e0409a', col2: '#fff0fb', layer: 'top' }) },
    bug: { col: '#7a9e12', col2: '#f2ffa0', bits: ['star8', 'leaf2'], motif(kit, ctx, c, h) { const f = kit.feet(ctx.side); kit.ribbon((t, out) => { const a = t * 20; return out.set(f.x + Math.cos(a) * .6 * h, f.y + t * h * 1.3, f.z + Math.sin(a) * .6 * h); }, { col: '#a8c84a', col2: '#ffffff', width: .12, life: 1, tail: .9 }); } },
    rock: { col: '#8f7f62', col2: '#e8dcc0', bits: ['chip', 'dust1'], motif: (kit, ctx) => around(kit, ctx.side, 'boulder', 7, (i, h) => ({ size: .3 * h, orbit: [.65 * h, i * .9, .9 * h, 3, .75], spin: 3, life: .8 })), pulse(kit, ctx) { around(kit, ctx.side, 'rockspikes', 6, (i, h) => ({ size: kit.rnd(.6, .9) * h, life: .85 })); kit.shake(.1); } },
    ghost: { col: '#6a3fd0', col2: '#d8c0ff', bits: ['wisp1', 'wisp2'], motif: (kit, ctx) => around(kit, ctx.side, 'darkflame', 6, (i, h) => ({ size: .5 * h, orbit: [.62 * h, i * 1.05, .7 * h, 3, .9], life: .9, center: true })), pulse: (kit, ctx, c, h) => kit.paint('wisps', c, { size: 2 * h, from: .4, life: .6, spin: 2, push: -.5 }) },
    dragon: { col: '#4a3ad6', col2: '#a8c8ff', bits: ['scale', 'flame1'], motif: (kit, ctx) => around(kit, ctx.side, 'darkflame', 7, (i, h) => ({ size: kit.rnd(.5, .8) * h, life: .85, col: '#4a3ae0', col2: '#ffb0e0', mix: .85 })), pulse(kit, ctx, c, h) { const f = kit.feet(ctx.side); [0, Math.PI].forEach((ph, i) => kit.ribbon((t, out) => { const a = t * 13 + ph; return out.set(f.x + Math.cos(a) * .5 * h, f.y + t * h * 2.2, f.z + Math.sin(a) * .5 * h); }, { col: i ? '#7a3ae0' : '#2f5af0', col2: '#e0e8ff', width: .3, life: .7, tail: .6 })); } },
    dark: { col: '#3a2470', col2: '#c88aff', art: ['darkorb', 1.6, -4, 0], bits: ['shadow', 'wisp2', 'star4'], pulse: (kit, ctx) => around(kit, ctx.side, 'darkflame', 7, (i, h) => ({ size: kit.rnd(.5, .8) * h, life: .7, col: '#3a2470', col2: '#c88aff', mix: .6 })) },
    steel: { col: '#6f87a0', col2: '#f0f7ff', art: ['shield', 1.8, 0, .7], bits: ['chip', 'star4'], pulse(kit, ctx, c, h) { kit.slash(c, { col: '#8fa6bd', col2: '#ffffff', len: 1.7 * h, rot: .8, life: .4, push: 1 }); kit.paint('flare', c.clone().setY(c.y + h * .4), { size: 1 * h, from: .2, life: .4, col: '#8fa6bd', col2: '#ffffff', mix: .7, push: 1 }); kit.sfx('steel', 'launch', 0); } },
  };
  async function powerUp(kit, ctx) {
    const s = SUP[ctx.type] || SUP.normal, side = ctx.side, h = kit.mon(side).height, rnd = kit.rnd, cc = { col: s.col, col2: s.col2 }, q = .5 + h * .5;
    const run = (fn, ...a) => { try { if (fn) fn(...a); } catch (e) { console.warn('[BattleFX] ' + ctx.type + ' 辅助招式出错', e && e.message); } };
    kit.circle(side, Object.assign({ type: ctx.type, r: .85 + h * .4, life: 1.15, wall: .6 }, cc)); kit.aura(side, Object.assign({ life: 1, strength: .6, tint: false }, cc));
    if (s.art) kit.paint(s.art[0], kit.center(side), Object.assign({ size: s.art[1] * q, from: .25, life: .95, spin: s.art[2], push: -.5, center: true, mix: s.art[3] }, s.art[3] ? cc : null));
    if (s.bits) kit.sprites(s.bits, 30, i => Object.assign({ at: kit.feet(side), orbit: [rnd(.5, .85) * q, rnd(0, TAU), rnd(1, 2.2) * h, rnd(3, 6), .7], size: rnd(.14, .32), spin: rnd(-5, 5), life: rnd(.45, .8), delay: rnd(0, .45) }, cc));
    run(s.motif, kit, ctx, kit.center(side), q);
    await kit.tween(600, () => {}); if (!kit.mon(side)) return;
    const f = kit.feet(side), c = kit.center(side);
    kit.sfx(ctx.type, 'launch', 0); kit.shockwave(f, Object.assign({ r0: .3, r1: 2, life: .48, thick: .14, cover: .6 }, cc)); kit.burstLines(c, Object.assign({ r: 1.4 * q, n: 18, life: .34, push: -.4 }, cc)); kit.light(c, { col: s.col, intensity: 6, life: .5 }); kit.stage.shock(f, { r: 2.4, amt: .6 });
    kit.sprites(s.bits || 'star4', 14, () => Object.assign({ at: c, vel: kit.sph(rnd(1.4, 3)).add(kit.V(0, 1.2, 0)), drag: 1.6, size: rnd(.14, .3), spin: rnd(-6, 6), life: rnd(.4, .8) }, cc));
    run(s.pulse, kit, ctx, c, q);
    await kit.tween(290, () => {});
  }
  Object.keys(SUP).forEach(t => { S[t] = powerUp; });
})();
