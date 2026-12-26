# 对战画面第三版：在原地打（2026-12-17）

老板先说：「把对战环节重做一下，现在太丑了，特效拉满」；看了方案再说：「做成动态战场，不要这种背景板」。所以这一版**没有单独的战斗场地，也没有背景画**：在哪里遇上就在哪里打，画面就是大地图那块 3D 世界（草、树、海、房子、云都是真的），镜头绕着两只怪兽转。

这份是几个人同时做时的合同：谁管哪个文件、接口叫什么、预算多少。老的特效说明在 `tools/FX_SPEC.md`（**两份说法不一样时听这份的**；FX_SPEC 里的安全规矩 §6、防泄漏 §7、预热 §7.1 照旧有效）。

## 0. 原来丑在哪（截图 `node tools/battle/shots.js --tag now`）

1. 场地是一块纯色空地板贴一张画，画面下半截全空；和大地图完全不是一个画风。
2. 画面被框在一个圆角方框里，下面是白底表格；出招时框还是那么大。
3. 怪兽小小地站在地上，自己不动；出招时几乎不挪地方。
4. 特效零散、太小、太短；亮的场地上发光叠成一片白；命中以后什么都没留下。大招的横幅是一张平的色块。
5. 人不在场：自己和对手的训练师都看不见。

## 1. 要做成什么样

- **不切画面**：遇上了 → 时间顿一下 → 镜头从主角背后甩出去、绕到侧面，两边的怪兽跳上场。没有黑屏、没有转场图、没有读条。打完镜头飞回主角背后，接着跑。
- **全屏**：3D 画面铺满整个屏幕，界面浮在上面，半透明。选招、答题时界面占下半边（横屏占右边），镜头把两只怪兽让到露出来的那一块；**出招时面板收走，整个屏幕都是招式**，打完再回来。
- **镜头一直活着**：选招时慢慢绕着走（左右各二三十度，来回）、轻轻呼吸；出招时切低机位特写 → 跟着冲 → 命中推近 → 大招拉开 / 俯拍 / 绕半圈；最后一击慢放。
- **世界跟着打架有反应**：命中的冲击波把草压倒、一圈圈弹回来；火光把周围的草和地照亮；大招时整个世界暗下来、染上属性色；地上留下焦痕 / 冰霜 / 裂缝；风把花瓣吹起来。
- **怪兽大、会动**：选招时每只占露出来那一块宽的三到四成；待机有呼吸、重心、互相盯着；近身招真的冲过去打到，挨打真的被推开、扬起土；倒下、出场都有分量。
- **侧面对站不变**：自己在左、对手在右，都露出脸。镜头可以绕，但**停下来的构图不许是「自己怪兽的大背影在前景、对手在远处」**（那是别家的招牌，2026-10-08 评审定的）。
- **训练师在场**：主角就站在地图上，跑到自己怪兽后面一点，出招时挥手指挥；训练师对战、岛主对战时对手也站着；旁边的路人留在原地看。水上（`H.water`，踏浪时）人不站在水面上：泡在水里只露出胸口往上、跟着浪起伏（`battle3d.js` 的 `trY` / `WCLIP`），打完主角骑回跟着游回来的那只背上（`world3d-open.js` 的收摊那一段），不在水面上跑。
- **特效拉满**：见 §5。
- 全部原创，不用下载的素材：翻页动画和图集是代码烘 / 画的（`bake.js`、`bake-atlas.js`），手绘图集 `paint.webp` 是 Gemini 只凭文字生成的（提示词在 `tools/battle/paint-prompts.txt`）。注释、文档里不提别的游戏的名字。

## 2. 谁管哪个文件（别人的文件不要改，要改先写在交接里）

| 角色 | 工作副本 / 分支 | 管的文件 |
| --- | --- | --- |
| HOST | wt/say · wip/bt-host | 新文件 `world3d-battle.js`（`window.EchoArena`：找地方、坐标变换、镜头、草和场地的着色器片段、后期片段，户外和屋里共用）、`world3d-open.js`、`world.js` 里开战 / 收场 / 主循环那几段、`style.css` 里 `body.battle-live` 管大地图那几条、`tests/battle-live.test.js` |
| HOST-IN（等 HOST 做完） | wt/indoor · wip/bt-stage | `world3d-in.js`（屋里、挑战馆、洞穴、海底、冠军赛），用 `EchoArena` 里现成的 |
| CORE | wt/free · wip/bt-core | `battle3d.js`、`tools/battle/fakehost.js` |
| KIT | wt/guide · wip/bt-kit | `battle-fx-kit.js`、`assets/fx/`、`tools/battle/bake*`、`tools/fx.html`、`tools/fx-shots.js` |
| HUD | wt/look · wip/bt-hud | `monsters.js` 里和画面有关的函数、`style.css` 对战那几段、`tests/battle-ui.test.js` |
| SFX | wt/finds · wip/bt-sfx | `battle-sfx.js`、`tools/battle/sfx*` |
| 合并 | wt/all · wip/all | 全部 |
| 第二轮 FX-A / B / C / SHOW | | `battle-fx-elements.js` / `battle-fx-energy.js` / `battle-fx-physical.js` / `battle3d.js` 里出场、倒下、收服、异常状态、大招过场 |

`index.html` 的加载顺序已经排好：`battle3d.js` → `battle-fx-kit.js` → `battle-fx-elements.js` → `battle-fx-energy.js` → `battle-fx-physical.js` → `battle-sfx.js` …… `world3d-battle.js` → `world3d-open.js` → `world3d-in.js`。

**两种开法**：① 有「世界」（新画风 + 3D）：在原地打，这是主角；② 没有（经典画风、2D 流畅模式、WebGL 不行、`file://` 的老测试、世界渲染器开不出来）：`battle3d.js` 用自己的渲染器和老的 `theme` 布景，照样能打完一场，新的怪兽、镜头、特效、界面一样用得上。退路都要有：图没下完、低画质、`prefers-reduced-motion`。

## 3. 怎么画到一起（HOST 和 CORE 的分界，最要紧的一节）

**战斗有自己的 `scene` 和自己的坐标，不放进大地图的 scene。** 战斗坐标：原点在两只怪兽正中的地面，+x 是从自己指向对手，+y 向上，+z 朝平常的镜头那一边；一单位 = 世界里 `s` 格。世界坐标 = 平移 · 绕 y 转 `yaw` · 放大 `s`。因为只差一个「等比缩放 + 转 + 挪」，只要世界镜头 = 这个变换 × 战斗镜头（位置、朝向变过去，fov、画面偏移一样，near / far 世界的 = 战斗的 × s），两边的深度值就一模一样，后画的战斗能直接和先画的世界比远近（树挡得住怪兽，怪兽挡得住草）。

每一帧（世界渲染器的 `draw` 里，战斗开着的时候）：
```
1. B.step(now, dt)            战斗自己走一步（动作、特效、镜头），更新 B.cam（战斗坐标里的 PerspectiveCamera，带 setViewOffset / 投影偏移）
2. 世界镜头 = 变换 × B.cam；草、树、影子、裁剪全都以场地中心和这个镜头为准重算
3. 画世界（→ 离屏缓冲 rt；低画质直接到屏幕）
4. 盖一层「变暗」的满屏四边形（H.fx.mood）：只有世界变暗，战斗的东西不暗
5. B.render(renderer)         autoClear = false，画到同一个目标上：先怪兽 / 人（layer 0，不透明，alpha 写 1 = 要描边），再特效（layer 1，不许改 alpha 通道——那是描边的开关）
6. 世界自己的后期：描边、发光、调色，多加扭曲 / 径向模糊 / 色差（H.fx）
```
战斗不再自己开 rAF、不再自己建画布。多一遍 `render()` 在抗锯齿缓冲上会多一次合并，要量，超预算就想办法少一遍。

### 3.1 HOST 给的东西
```
R.battle(o) → H | null        // R = world3d-open.js / world3d-in.js 的渲染器。o = { x, y（主角在地图上的位置，可以是小数）, dir: [dx, dy], foe: { x, y } | null（对手站的格子）, kind, hab }
                              // 找不到能打的地方、这张图不是新画风画的、GL 不好了 → null（走老办法）
H.renderer, H.tier            // 共用的渲染器；'high' | 'mid' | 'low'
H.s, H.yaw, H.center          // 变换
H.toLocal(x, y[, h]) → {x, y, z} / H.toWorld(v) → {x, y, z}
H.size() → { w, h, dpr }
H.light   = { hemi: [天色, 地色, 强度], sun: [颜色, 强度, [x,y,z]（战斗坐标里太阳在哪边）], rim: [颜色, 强度], amb: 0–1（洞里暗一点） }
H.surface = { name: 'grass'|'sand'|'snow'|'rock'|'tile'|'wood'|'ash'|'ice'|'water'|'seabed', dust: [色, 色], chunk: 色 }
H.y(x, z)                     // 战斗坐标里的地面高度（水上是水面）。离中心 2.6 以内 |y| ≤ .05
H.at      = { me: { x, z, yaw }, foe: 同 | null, pal: 同 | null }   // 开战那一刻主角、对手训练师、跟着走的怪兽站在哪（战斗坐标），好让他们自己跑到位置上
H.heroH                       // 主角身高 = 多少战斗单位
H.cam0    = { pos, look, fov }                                        // 开战那一刻世界镜头在战斗坐标里的样子：开场镜头从这里甩出去
H.attach(B)                   // B = { step(now, dt), render(renderer), cam, active() }；attach 以后世界就交出镜头
H.fx      = {                 // 战斗每帧往里写，HOST 照着画；写 0 / 空就是没有
  mood:    { k, col, sky },                       // 变暗 0–1、染成什么颜色、天顶颜色
  distort: [ { x, y, z, r, amt, ring } × ≤4 ],    // 扭曲：中心（战斗坐标）、半径、强度 0–1、ring = 环形的冲击波 / false = 整团热浪
  radial:  { x, y, z, k },  chroma: 0–1,  bloom: 1 = 平常 … 3,  veil: { col, k }（全屏淡色，限频由战斗管）,
  lights:  [ { x, y, z, r, col, k } × ≤3 ],       // 特效的光照到世界的地、草、树、房子上
}
H.shock(x, z, { r, amt, ms, dir })   // 草从中心往外一圈圈倒、再弹回来；水面起一圈浪。dir：[x, z] 或者 { x, z } 都行
H.wind(dx, dz, amt, ms)              // 一阵风
H.rect = { x0, x1, z0, z1 }          // 镜头能去的范围（屋里），户外很大；H.lowCam / H.highCam = 俯角的上下限
H.clear(x, y, z) → 0–1               // 从这里看场地中心挡不挡（地形、房子），战斗挑镜头时问
H.info()                             // { calls, tris, ms }
H.hide = { me, foe, pal }            // attach 以后世界里藏不藏这几个人（战斗自己画他们）
H.out  = null | { me, foe, pal }     // 战斗摘下来的那一刻写上：三个人在战斗坐标里站在哪、朝哪；世界里的人从那里跑回原来的地方，不闪一下
R.lendBattle() → 假的 H              // 给 Battle3D.warmUp 用：灯、画质、渲染器是真的，别的什么都不往世界里写
H.end(ms = 700) → Promise            // 收摊：镜头飞回主角背后，草长回来、淡掉的树回来、路人回来
```
### 3.2 HOST 自己要办好的
- **找地方**：在主角附近几格里挑中心和朝向，打分：两只站的地方和中间是平的、能站；镜头那一边空旷；背后有景（天、海、远山、房子，别是一面贴脸的墙）；离主角近；朝向尽量顺着现在的镜头。挑不到完美的就挑最好的，场地里碍事的东西让开。`s` 在 .7–1 之间按地方大小定。
- **场地**：中心附近的长草变短（不盖脚），往外慢慢长回来；场地里的树、花、道具、捡的小东西用网点淡掉；镜头和怪兽之间的一切东西（树、房子、岩壁、牌子）都淡掉。主角、跟着走的、正在打的那个训练师由战斗自己画，世界里先藏起来；挡镜头的路人藏起来，别的路人转过来看。指路、提示、牌子、蝴蝶都收起来。
- **影子**：太阳影子的范围跟到场地。怪兽自己的影子由 CORE 画（下面）。
- 水上（踏浪、钓鱼、海底）、洞里、屋里、挑战馆、冠军赛都要能打。洞里太黑：场地上补一圈光。
- 主循环照跑：战斗时走路、遇怪、剧情都停，60 / 30 帧按 `B.active()`；自动画质在战斗时不量。画面丢了重建以后，`MonsterGame.rehost(新的 H 或 null)`，这一场接着打。
### 3.3 CORE 在自己的 scene 里办好的
灯照 `H.light`；怪兽的材质和大地图里跟着走的那只一条路子（软的两档明暗 + 轮廓光）；脚下一块跟着 `H.y` 起伏的「接影子的地」（只画影子，别的透明），焦痕 / 冰霜 / 裂缝 / 水渍也贴在它上面（`kit.stage.scar`）；`prefers-reduced-motion` 时镜头只平移不甩。

### 3.4 谁叫谁（world.js ⇄ monsters.js ⇄ battle3d.js）
```
world.js battle():   H = R.battle({...})；有 H：不放转场、不停主循环，body 加 battle-live 类（#world 照样看得见、它的 HUD 和摇杆藏起来、#battle 透明地叠在上面），MG.battle(kind, z, { …, world: H })
monsters.js:         Battle3D.create(host, { …, world: opts.world, kind })；create 里 H.attach(B)。B3.canvas 在世界里打的时候是 null，别去挂它
收场:                 结算画面也浮在还在动的世界上；点「回去」→ B3.destroy()（世界里打的时候 = 摘下来，着色器和几何体留着给下一场）→ onEnd(res) → world.js await H.end() → 去掉 battle-live、HUD 回来、接着跑
没开成:               MG.battle 返回 false → H.end(0)
画面丢了重建:          world.js 重建渲染器以后 MonsterGame.rehost(R.battle({ same: true, … }) 或 null) → B3.rehost
```
下模型要时间（`prep()` 最多等 2.5 秒）：这段时间镜头已经在往侧面绕了，怪兽下好了再跳进来，不许干等、不许黑屏。
输了（回休息站）、剧情里打完接着演、换地图：照原来的规矩，只是画面不断。

## 4. battle3d.js 对外的接口（老的全部保留，测试在用）
`Battle3D.create(host, opts)` 的 `opts` 新增：`world`（H，没有就是老办法）、`kind`（'wild' / 'trainer' / 'leader'）。返回的对象新增：
```
B3.live                                             // true = 在世界里打
B3.rehost(H | null)                                 // 世界渲染器重建了：换到新的上，怪兽、镜头接着
B3.frame({ top, right, bottom, left }, ms = 260)    // 界面盖住的边（CSS 像素）。镜头平滑地把两只怪兽挪到剩下的那一块正中；世界和特效还是铺满全屏
B3.setTrainer(side, look | null)                    // 站一个人（EchoPeople3D.create）；没有模型就不放
B3.cue(side, 'command' | 'cheer' | 'sad' | 'throw') // 训练师做一个动作
B3.hurry(on = true)                                 // 这一招剩下的按 3 倍速放完（点一下屏幕跳过）；这一招完了自动恢复
B3.show(on)                                         // 出招表演中：true 时把 frame 收到 0（HUD 会同时收面板），false 回来
B3.screenPos(side, head)                            // head = true 给头旁边那一点（伤害数字挂在那里，不盖住脸）
B3.screenBox(side)                                  // 它在画面上占的框 [左, 上, 右, 下]：伤害数字被名牌挡下来、落到身上时往旁边让
B3.finale(side)                                     // 结算：镜头转到赢的那一只正面，主人走到它旁边举手；再叫一次 show / frame 不会把它转走
B3.act(side) / B3.active()
Battle3D.warmUp(H, { quality, shadows, dpr, look, sps, sfx }) → { stop, done } | null
                                                    // 先打一场看不见的：进地图 5 秒后 world.js 的 warmBattle 叫一次（每个渲染器一次），画进 8×8 的离屏缓冲。
                                                    // 第一场要用的着色器全在后台编译好；没有它，第一次开战镜头甩出去那一下停约半秒
```
给特效库的屏幕级工具（挂在 kit 上）：
```
kit.distort(at, { r = 1.2, amt = 1, life = .5, ring = true })   kit.radial(at, amt = 1, ms = 260)   kit.chroma(amt = 1, ms = 220)
kit.freeze(ms = 70)                                             // 打击停顿（特效时间停，震动不停）
kit.mood(k, { col, sky, ms = 220, hold = 0 })                   // 世界变暗、染色；hold 毫秒后自己回来（0 = 到这一招结束）
kit.shot(name, { side, ms, ease, … })                           // 镜头：hero 低机位仰拍特写、rush 跟着冲、impact 推近挨打的、wide 拉开、top 俯拍、orbit 绕半圈、home
kit.shake(amount)                                               // 「创伤」式：平方衰减 + 平滑噪声，带一点点旋转
kit.mon(side).lunge({ to = .85, ms, arc, ease }) → Promise      // 真的冲到对手跟前（到了 resolve），之后自己退回来；带扬尘、残影
kit.mon(side).knock({ dist, up, spin, ms })                     // 被打飞 / 推开，擦地扬土，再走回来
kit.light(at, { col, r, k, life })                              // 临时的光：照怪兽，也照世界（H.fx.lights 挑最亮的三个）
kit.stage = { name, dust, chunk, y(x,z), shock(at,{r,amt,dir}), wind(x,z,amt,ms), scar(at,{kind:'scorch'|'frost'|'crack'|'crater'|'wet'|'poison', r, col}) }   // 没有世界时也有，只是草不动
```
老的 `kit.*` 名字一个都不能少。`CAP` = `[1100, 1900, 3600]`，辅助 1300（从蓄力到命中的上限，毫秒）。合同不变：`await B3.attack(...)` 在命中的瞬间 resolve，接着 monsters.js 调 `B3.hit(...)`。**只用 8 位缓冲**（iPhone 的 WebKit 上浮点缓冲不可靠）。去掉脚下那三圈水波（太像靶子），换成轮到谁 / 出招时才亮的属性色光圈。

没有世界时（老办法）的合成也在 battle3d.js 里，同样认 `H.fx` 那一套字段（自己建一个一样的对象），特效库不用管是哪一种。

## 5. KIT（battle-fx-kit.js）

`BattleFX.tools = core => ({ … })`：CORE 建 kit 时调一次，把返回的东西并进 kit（`core` = 老的 kit）。名字：
```
kit.sprite(name, at, { size, life, col, col2, rot, spin, vel, grav, drag, grow, fadeIn, push, add = true, stretch, flat }) // 一张贴图（图集里的名字，见 §6）
kit.sprites(name | [名字…], n, i => ({ at, size, … }))        // 一批，一次 draw call（实例化）
kit.flip(name, at, { size, life, col, push, rot, flat })       // 翻页动画：'boom' 爆炸、'smoke' 浓烟、'splash' 水花、'dust' 扬尘、'burst' 能量爆、'zap' 电爆、'frost' 冰爆
kit.shell(at, { col, col2, r0, r1, life, noise, rim })         // 球壳：菲涅尔边 + 噪声溶解（能量球、护盾、爆炸外壳）
kit.dome(at, { col, r, life })                                 // 贴地的半球冲击波
kit.pillar(at, { col, col2, r, h, life, spin })                // 光柱 / 火柱 / 水柱（滚动噪声、上下收口）
kit.twister(at, { col, col2, r, h, life, spin })               // 龙卷
kit.slash(at, { col, len, width, rot, life, arc })             // 刀光弧
kit.beam2(a, b, { col, col2, width, life, wobble, rings })     // 粗光束：亮芯 + 外层噪声 + 绕着的光圈 + 两头的光斑
kit.ribbon([点…] | t => 点, { col, width, life })              // 光带
kit.debris(at, n, { geo: 'rock'|'ice'|'wood'|'metal'|'crystal'|'shard', col, speed, up, size, life, bounce })   // 会落地弹跳的碎块，一次 draw call
kit.meteor(from, to, { col, size, ms, trail }) → Promise       // 拖着火尾的东西砸下来
kit.circle(side | at, { type, col, r, life, layers = 2 })       // 有层次的法阵（图集里的 circle1–4 叠着反着转）
kit.spikes(at, { geo, n, r, h, col, life, dir })                // 从地里顶出来的一圈 / 一排（冰锥、岩柱、藤蔓、骨刺）
```
规矩：颜色、`cover` 的意思和 FX_SPEC §3.1 一样；图集没到时用程序画的同名替身；全部带寿命、到点释放；能一次画完的不要拆开；新着色器、新几何体登记进 `BattleFX.warm`；**alpha 通道不许写**（`blendSrcAlpha: Zero, blendDstAlpha: One`，或者 CORE 的特效那一遍统一锁住）；贴着地的用 `kit.stage.y(x, z)`，世界里的地不是全平的。背景可能是亮的沙滩、亮的天、暗的山洞，都要看得清。

## 6. 图集

`assets/fx/atlas.webp`（2048×2048，8×8 格，每格 256，颜色没乘 alpha）+ `assets/fx/atlas.json`（`{ 名字: [列, 行] }`）；灰白的可以染色，带颜色的不染。名字：
火 `flame1 flame2 flame3 fireball blast1 blast2 embers`；烟尘 `puff1 puff2 puff3 dust1 dust2 smokering`；水 `splash1 splash2 drop wave bubble foam`；冰 `shard1 shard2 crystal flake frost`；电 `arc1 arc2 arc3 spark`；能量 `orb swirl flare streak star4 star8 halo`；打击 `hit1 hit2 hit3 slash1 slash2 claw crack`；自然 `leaf1 leaf2 petal1 petal2 vine feather`；暗 `wisp1 wisp2 eye void`；法阵 `circle1 circle2 circle3 circle4`；毒 `goo`；龙 `scale`。
翻页动画 `assets/fx/flip-<名字>.webp`：6×6 = 36 帧，爆炸、浓烟 1024×1024，别的 512×512（哪一档都只用一半，发布时就存小的），由 `tools/battle/bake.js` 用真显卡烘出来（自己写的体积噪声着色器），不是画的。

## 7. 性能和检查

- 真显卡 + CPU 降速 4 倍，竖屏 402×874、像素比 2，**世界 + 战斗加起来**：待机一帧 ≤ 11 毫秒，放大招时一帧平均 ≤ 16 毫秒、最长 ≤ 33 毫秒；战斗自己的 draw call ≤ 90；连打 10 场显存不涨。战斗时世界可以少画一点（草的密度、远处的树），看不出来就行。
- 闪屏限频照旧（每秒 ≤ 3 次、单次 ≤ .55、不用饱和红）；`mood` 变暗变亮不算闪屏，但一秒内不能来回两次。
- 量出来的（2026-12-17，`node tools/battle/perf.js`，上面的条件，精美档，1 号路草地）：待机平均 9.6 / 最长 15.5 毫秒，小招 10.3 / 23.1，中招 10.4 / 29.8，大招 10.3 / 30.6，开战 10.4 / 31.3，进地图后悄悄预热的那十几秒 7.6 / 26.6；战斗时世界 + 战斗一共 80–92 次 draw call、73–87 万三角形；连打 10 场几何体、贴图、着色器一个不多。
- `tools/battle/perf.js`：`--only warm,walk,enter,idle,small,mid,ult,end` 只量几段，`--prof ult` 列出最长的几帧是谁花的，`--leak 10` 连打几场，`--map --x --y --type --gfx --vp --cpu` 换地方、招式、画质。
- **大招命中刺不刺眼、倒下贴不贴地、升级看不看得见**（2026-12-18）：`node tools/battle/glare.js --mode ult|faint|lvup --tag x [--types … --view port,land --foe … --lead …]` 接管页面时钟一帧一帧截（机器忙不影响结果），`python tools/battle/glare.py x [--sheet 目录]` 算每一帧亮度 > 0.9 的像素占全屏多少、挨打那只身上多少、闪了几次，倒下看 frames.json 里的 `low`（最低一点离地，负的 = 插进地里）。这一轮的规矩：大招命中先在原来的镜头里炸开，140 毫秒后才推近（`SHOTS.impact` 带 `ult` 松一点）、300 毫秒才放慢；大团的光（`kit.boom` 的 `back`、主图和翻页动画的 `pb`）一开始就放在挨打那只身后；点光源离怪兽身子越近越暗（`nearCap`）；各属性收尾的光柱（`pillar` 的 `reveal` 给数）一冲上去就从中间让开。倒下：`floorLift` 量蒙皮以后最低的一点、低于地面就托上来；被打倒的那一下落地不扬土，只有倒下那一下扬一次。升级：对手正倒着时先记下（`LVQ`），结算镜头转过来（`finale`）或者对手倒完再放。
- `node tools/battle/shots.js` 真的游戏页截图（`--only 地方 --view port,land --phases …`，十一个地方）；`node tools/fx-shots.js <属性> <档>` 一招截 12 帧；`node tests/battle.test.js` 等老测试都要过。
- 交活前自己把截图一张张看过，丑就接着改。「能跑」不算做完。

## 对战不卡（2026-12-26）

老板在手机上说「对战画面非常卡」。查到四件事，改了，`tests/battle-smooth.test.js` 盯着：

1. **预热要画进同一种画板。** 苹果的显卡按「着色器 × 混合 × 画板格式（颜色、抗锯齿几倍、深度）× 顶点排法」现编，编的时候画面停住。以前预热画进一块普通的 8×8，
   真打的板是 SRGB8 + 4 倍抗锯齿 + 深度图，等于白热，进场和第一次放招还要现编 22 种。现在 `H.target()` 给一块同格式的小板（world3d-open.js / world3d-in.js 的 `warmTarget`）。换画板格式时两边一起改。
2. **字也要预热。** 同样的面板，第一次弹出来排版 60–100 毫秒，第二次十几毫秒（系统现找这些字号的中文和小图标）。`warmText()`（monsters.js）在大地图上分几小步藏着排一遍。
   对战界面加了新字号，就在那里补一行；测试会报「没排到的字号」。
3. **一直 60 帧。** 以前等出招、看题时固定 30 帧。现在只有画不动、手机烫了 / 低电量 / 玩久了、十秒没碰才 30（world.js 的 `liveCalm`）。
4. **自己缩小。** 画质选「自动」时，精美从 85% 的清晰度开始画，慢了再缩（`SCALES`、`decide`，world3d-battle.js）；缩了没用就稳 30 帧。玩家自己选了哪一档，就不动。

TestFlight 的角标上 `b58/120/1 .85h`：对战平均 58 帧、最长停 120 毫秒、超过 100 毫秒的停了 1 次、清晰度 .85、精美（h）；末尾有 s 是在稳 30 帧。
