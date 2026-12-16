# 对战画面第三版（2026-12-17）

老板：「把对战环节重做一下，现在太丑了，特效拉满」。这份是几个人同时做时的合同：谁管哪个文件、接口叫什么、预算多少。老的特效说明在 `tools/FX_SPEC.md`（**两份说法不一样时听这份的**；FX_SPEC 里的安全规矩 §6、防泄漏 §7、预热 §7.1 照旧有效）。

## 0. 原来丑在哪（截图 `node tools/battle/shots.js --tag now`）

1. 场地是一块纯色空地板贴一张画，画面下半截全空；和新的大地图（软的卡通光影、长草、大云）完全不是一个画风。
2. 画面被框在一个圆角方框里，下面是白底表格；出招时框还是那么大。
3. 怪兽小小地站在地上，自己不动；出招时几乎不挪地方。
4. 特效零散、太小、太短；亮的场地上发光叠成一片白；命中以后什么都没留下。大招的横幅是一张平的色块。
5. 人不在场：自己和对手的训练师都看不见。

## 1. 要做成什么样

- **全屏**：3D 画面铺满整个屏幕（安全区也画），界面浮在上面，半透明。选招、答题时界面占下半边（横屏占右边），镜头把两只怪兽让到露出来的那一块；**出招时面板收走，整个屏幕都是招式**，打完再回来。
- **真的场地**：每座岛一块 3D 场地（`battle-stage.js`）：有起伏的地面、会倒的草、石头、树、地标小物件、画出来的远景、会动的云、飘的花瓣 / 雪 / 火星。光影、颜色和大地图一样（软的两档明暗、太阳左上、影子蓝紫）。
- **怪兽大、会动**：选招时每只占画面宽的三到四成；待机有呼吸、重心、互相盯着；近身招真的冲过去打到，挨打真的被推开、扬起土；倒下、出场都有分量。
- **侧面对站不变**：自己在左、对手在右，都露出脸。**不做「自己怪兽的背影在前景」那种构图**（那是别家的招牌，2026-10-08 评审定的）。
- **训练师在场**：主角站在自己怪兽后面一点，出招时挥手指挥；训练师对战、岛主对战时对手也站着。
- **特效拉满**：见 §5。大招时整个场地暗下来、染上属性色，特效才亮得出来；命中有停顿、冲击波把草压倒、碎石飞起、镜头猛推；打完地上留痕迹。
- 全部原创，不用下载的素材。现成可用的：自己写的代码、自己烘的图（`tools/battle/bake*`）、Gemini 出的远景和贴图（主会话负责出图）。

## 2. 谁管哪个文件（别人的文件不要改，要改先写在交接里）

| 角色 | 分支 | 管的文件 |
| --- | --- | --- |
| CORE | wip/bt-core | `battle3d.js` |
| KIT | wip/bt-kit | `battle-fx-kit.js`、`assets/fx/`、`tools/battle/bake*`、`tools/fx.html`、`tools/fx-shots.js` |
| STAGE | wip/bt-stage | `battle-stage.js`、`assets/stage/`、`tools/battle/stage*` |
| HUD | wip/bt-hud | `monsters.js` 里和画面有关的函数、`style.css` 对战那几段、`tests/battle-ui.test.js` |
| SFX | wip/bt-sfx | `battle-sfx.js`、`tools/battle/sfx*` |
| 第二轮 FX-A / B / C / SHOW | | `battle-fx-elements.js` / `battle-fx-energy.js` / `battle-fx-physical.js` / `battle3d.js` 里出场、倒下、收服、异常状态、大招过场 |

`index.html` 的加载顺序：`battle3d.js` → `battle-stage.js` → `battle-fx-kit.js` → `battle-fx-elements.js` → `battle-fx-energy.js` → `battle-fx-physical.js` → `battle-sfx.js`（已经排好）。

所有新功能都要有退路：没有 WebGL、`file://` 打开（测试多半这样跑，读不了图和模型）、图没下完、低画质、`prefers-reduced-motion`，都照样能打完一场。

## 3. CORE（battle3d.js）

### 3.1 对外接口（老的全部保留，测试在用）
`Battle3D.create(host, opts)` 的 `opts` 新增：`stage`（场地的 key，给 `BattleStage.build`；没有这个模块或搭不出来就用老的 `theme` 布景）、`kind`（'wild' / 'trainer' / 'leader'）。返回的对象新增：
```
B3.frame({ top, right, bottom, left }, ms = 260)   // 界面盖住的边（CSS 像素）。镜头平滑地把两只怪兽挪到剩下的那一块正中；特效和场地还是铺满全屏
B3.setTrainer(side, look | null)                    // 场边站一个人（EchoPeople3D.create）；没有模型就不放
B3.cue(side, 'command' | 'cheer' | 'sad' | 'throw') // 训练师做一个动作（没有就什么都不做）
B3.hurry(on = true)                                 // 快进：这一招剩下的按 3 倍速放完（点一下屏幕跳过）；这一招完了自动恢复
B3.show(on)                                         // 出招表演中：true 时把 frame 收到 0（HUD 会同时收面板），false 回来
B3.screenPos(side)                                  // 照旧：相对画布左上角的像素
B3.act(side)                                        // 现在谁在出招：'me' / 'foe' / null
```
### 3.2 一帧怎么画
高 / 中画质：场景画进离屏缓冲（高画质带 MSAA 4，像素比照旧 ≤ 2），再一遍全屏合成：发光（亮部提取 + 两级模糊，全场景都算，不只特效层）、画面扭曲、径向模糊、色差、调色和暗角。低画质：直接画到屏幕。**只用 8 位缓冲**（iPhone 的 WebKit 上浮点缓冲不可靠，大地图也是 8 位）。合成着色器开机自检：画一帧小的读回来，不对就退回直接画。
### 3.3 给特效库的屏幕级工具（挂在 kit 上，KIT 和特效作者都会用）
```
kit.distort(at, { r = 1.2（世界半径）, amt = 1, life = .5, ring = true })   // 冲击波扭曲 / 热浪；同时最多 4 个
kit.radial(at, amt = 1, ms = 260)      // 径向模糊
kit.chroma(amt = 1, ms = 220)          // 色差
kit.freeze(ms = 70)                    // 打击停顿（特效时间停，震动不停）
kit.mood(k, { col, sky, ms = 220, hold = 0 })   // 场地变暗、染色：k 0–1；转给 stage.mood；hold 毫秒后自己回来（0 = 到这一招结束）
kit.shot(name, { side, ms, ease, … })  // 镜头：'hero' 低机位仰拍特写、'rush' 跟着冲、'impact' 推近挨打的一方、'wide' 拉开、'top' 俯拍、'orbit' 绕半圈、'home'
kit.shake(amount)                      // 照旧的名字，改成「创伤」式：平方衰减 + 平滑噪声，带一点点旋转
kit.mon(side).lunge({ to = .85, ms, arc, ease }) → Promise   // 真的冲到对手跟前（到了 resolve），之后自己退回来；带扬尘、残影
kit.mon(side).knock({ dist, up, spin, ms })                  // 被打飞 / 推开，擦地扬土，再走回来
kit.stage                                                    // §4 的场地对象（可能是 null，用 kit.stage && …）
```
老的 `kit.*` 名字一个都不能少（`battle-fx-*.js` 第二轮才重写）。`CAP` 改成 `[1100, 1900, 3600]`，辅助 1300（从蓄力到命中的上限，毫秒）。
### 3.4 怪兽
材质和大地图的怪兽一条路子：软的两档明暗 + 轮廓光（按场地的 `light.rim`）+ 细描边；影子是软的接触影 + 太阳影。去掉脚下那三圈水波（太像靶子），换成出招 / 轮到谁时才亮的属性色光圈。身高按手册的大小拉开一点差距，但最小的也要看得清脸。

## 4. STAGE（battle-stage.js，`window.BattleStage`）
```
BattleStage.KEYS                       // 有哪些场地
BattleStage.keyOf({ z, hab, arena, rules, kind }) → key   // monsters.js 开战时给的那几样 → 用哪块场地
BattleStage.build({ T3, q: 'high'|'mid'|'low', key, aniso, url: u => 地址, seed }) → S
S.group                                // 加进场景（layer 0）
S.ready                                // Promise：图到了、换上了（没图也要 resolve；先用程序画的天和远山顶着）
S.light = { hemi: [天色, 地色, 强度], sun: [颜色, 强度, [x,y,z]], rim: [颜色, 强度], fog: [颜色, 近, 远] | null, bg: 天顶颜色 }
S.surface = { name: 'grass'|'sand'|'snow'|'rock'|'tile'|'wood'|'ash'|'water', dust: [色, 色], chunk: 色 }
S.y(x, z)                              // 地面高度（两只怪兽脚下和它们中间必须是平的，半径 3 以内 |y| < .02）
S.step(dt, t, cam)                     // 风、云、飘的东西、水面
S.mood(k, { col, sky })                // k 0–1：天和地一起暗下来、往 col 染；每帧都可能被调，要便宜
S.shock(at, { r = 3, amt = 1 })        // 冲击波扫过去：草从中心往外倒、扬起草叶 / 沙 / 雪
S.wind(x, z, amt, ms)                  // 一阵风
S.scar(at, { kind: 'scorch'|'frost'|'crack'|'crater'|'wet'|'poison', r, col })   // 留在地上的痕迹，最多 6 块，老的先淡掉
S.info()                               // { tris, calls, textures }，测试用
S.dispose()                            // 全部释放
```
场地清单（key）：13 座岛的地貌 `hello crayon farm school lab circus clock party jungle city sports snow ruins`，加 `cave`（洞穴）、`under`（海底）、`sea`（海面上：站在浅滩 / 礁石上，四周是水）、`hall`（挑战馆里：按岛染色）、`league`（冠军赛的体育场）。颜色照 `world3d-open.js` 的 `MOODS`、`GROUND` 抄，小物件可以用 `props3d.js`（`EchoProps3D.geo(kind)`）。镜头大致在 (0, 1.2, 6.5) 朝 (0, .9, 0) 看，竖屏会更远更高，会左右绕 ±25°、也会俯拍，所以四周和背后都要有东西，别只搭正面；镜头和怪兽之间（z > 1.2、|x| < 2.6）只能放矮的。
远景画放 `assets/stage/<key>.webp`（主会话出图，约 21:9 或 16:9，地平线大约在画高的 62% 处，上面是天，下面是平地）；在图到之前用 `assets/arena/<key>.jpg` 或程序画的。
预算：高 ≤ 26 万三角形、≤ 45 次 draw call；中 ≤ 12 万；低 ≤ 4 万（没有会动的草）。搭一块场地主线程 ≤ 60 毫秒（分帧做）。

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
规矩：颜色、`cover` 的意思和 FX_SPEC §3.1 一样；图集没到时用程序画的同名替身；全部带寿命、到点释放；能一次画完的不要拆开；新着色器、新几何体登记进 `BattleFX.warm`。

## 6. 图集

`assets/fx/atlas.webp`（2048×2048，8×8 格，每格 256，预乘前的颜色 + alpha）+ `assets/fx/atlas.json`（`{ 名字: [列, 行] }`）；灰白的可以染色，带颜色的不染。名字：
火 `flame1 flame2 flame3 fireball blast1 blast2 embers`；烟尘 `puff1 puff2 puff3 dust1 dust2 smokering`；水 `splash1 splash2 drop wave bubble foam`；冰 `shard1 shard2 crystal flake frost`；电 `arc1 arc2 arc3 spark`；能量 `orb swirl flare streak star4 star8 halo`；打击 `hit1 hit2 hit3 slash1 slash2 claw crack`；自然 `leaf1 leaf2 petal1 petal2 vine feather`；暗 `wisp1 wisp2 eye void`；法阵 `circle1 circle2 circle3 circle4`；毒 `goo`；龙 `scale`。
翻页动画 `assets/fx/flip-<名字>.webp`：1024×1024，6×6 = 36 帧，由 `tools/battle/bake.js` 用真显卡烘出来（自己写的体积噪声着色器），不是画的。

## 7. 性能和检查

- 真显卡 + CPU 降速 4 倍，竖屏 402×874、像素比 2：待机一帧 ≤ 9 毫秒，放大招时一帧平均 ≤ 14 毫秒、最长 ≤ 33 毫秒；draw call ≤ 150；连打 10 场显存不涨。
- 闪屏限频照旧（每秒 ≤ 3 次、单次 ≤ .55、不用饱和红）；`mood` 变暗变亮不算闪屏，但一秒内不能来回两次。
- `node tools/battle/shots.js` 真的游戏页截图；`node tools/fx-shots.js <属性> <档>` 一招截 12 帧；`node tests/battle.test.js` 等老测试都要过。
- 交活前自己把截图一张张看过，丑就接着改。「能跑」不算做完。
