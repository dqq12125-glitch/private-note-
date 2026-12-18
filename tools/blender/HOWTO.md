# 怎么用 Blender 做一只怪兽（照着做，15 分钟上手）

规矩在 `MONSTERS.md`，这里只讲做法。**先挑一只最像的现成怪兽，把它的文件复制成 `mons/<新 id>.py` 再改**，比从空白开始快得多（第 2 节的表）。三只开局怪 `mons/sprouty.py`、`mons/emberpup.py`、`mons/bubbly.py` 是质量的标准：做完放在它们旁边，不能比它们差。

## 0. 一分钟看懂

- 一只怪兽 = `mons/<id>.py` 里的一个 `build()`：`from kit import *`，建骨头、零件、脸，返回 `Mon`。
- `kit` 里的东西全部 `from kit import *` 就能用；同一个名字只在一个文件里（重名了 `import kit` 当场报错）。
- 做一只：`blender.exe -b --factory-startup --python tools/blender/make.py -- <id>` → `art/mon4/<id>.glb`（十几秒）。
- 看一只：`node tools/mon3d/look.js <id> --out <目录>` 拍检查拼图、跑自动检查。
- 全部重做：`node tools/blender/all.js --force --jobs 2`（总览图、每只的检查结果在 `art/mon4/`）。

## 1. 先量原画

1. 原画是 512 的透明图（`art/gemini/cut2/<id>.png`），`look.js <id> --art` 出一张带格子的。量出：头顶、脚底的像素（两者之差 = 身高 1）、身子最宽处、眼睛中心、嘴、肚皮白块的边。
2. 原画一般是转了二三十度画的。左右两个对称的点（两只眼睛）横着差多少、中点偏多少，就能算出真实的 x 和往前多少：
   `画上的偏移 ≈ x·cos(转角) + 往前·sin(转角)`。
3. 坐标：Blender 的 Z 朝上，脸朝 -Y，+X 是怪兽自己的左边（名字带 `.L`），脚底 z=0，头顶（不算叶子、耳朵）z≈1。
4. 想清楚侧面和背面：原画看不到的地方照「同一种动物 / 东西平常的样子」做，不许空着、不许是一片纸。

## 2. 从哪只开始改

| 原画是什么样的 | 复制这只 | 用到的工具（第 4 节有例子） |
|---|---|---|
| 圆团子、蹦着走、头上一两片叶子 | `sprouty.py` | `Clay.bean`、`Puff`、`face` |
| 站着的小兽、大头、短手短脚 | `emberpup.py`、`bubbly.py` | `bean` + `limb` 手 + `Puff` 尾巴 / 鳍 |
| 胖胖的站着的熊、圆肚皮 | `pebblet.py` | `bean`、`spot_groups`、`plant=True` |
| 四条腿的猫、狗、狐、狼 | `cindercat.py`（瘦）、`waggy.py`（耷拉耳）、`watchdog.py`（围巾） | `quad.py`：`quad_rig`、`leg`、`paw_toes`、`flop_ear` |
| 带鬃毛、身上有火的四脚兽 | `flamewolf.py`（鬃毛）、`pyrolynx.py`（虎纹 + 火） | `fur_ring`、`fire`、`band` + `tiger_stripes` |
| 毛茸茸、卷毛的四脚兽 | `woolpuff.py` | `lumps_on`、`curl_marks`、`bent_horn` |
| 小蜥蜴、长尾巴的四脚兽 | `scalepup.py` | `quad_rig` + `limb` 尾巴 |
| 站着的胖鸟、猫头鹰 | `peeplet.py`（挎包、帽子）、`owlet.py`（眼镜）、`crystalowl.py`（水晶尾羽） | `bird.py`：`bird_wing`、`beak`、`bird_foot`、`feather_fan`、`level_feet` |
| 细高的鹰、带机械零件的鸟 | `stormhawk.py` | `bird.py` + `gear`、`bag`、`band_on` |
| 蝙蝠、大翅膀的小兽 | `duskbat.py` | `Puff` 翅膀 + `add_lr`（左右一对，`wing.tipL` 也跟着换）、`attack_style='wing'` |
| 盘在地上的蛇、虫 | `bookworm.py`（简单）、`waveking.py`（带背鳍、水晶） | `coil.py`：`Path`、`pegs`、`tube_belly`、`coil_anim` |
| 站着的龙（翅膀、尾巴、角） | `skydragon.py` | `Path` 尾巴、`fan_spikes`、`point_gem`、`eyes_cut` |
| 鱼、会游的 | `splashy.py` | `gait='swim'`、`sclera_eyes`、`Puff` 鳍、`clip_tweak` |
| 石头巨人、岩石拼成的 | `cliffgiant.py`（大块石头）、`stonefist.py`（大拳头）、`gemrock.py`（身上长水晶） | `rock.py`：`hard_part`、`rock_pts`、`facet_tone`、`eyes_cut` / `eyes_paint`、`punch` |
| 机器人、铁皮 | `steelbot.py` | `rock.py`：`flat_part`、`metal_sheen`、`lathe_part`、`arms_wide` |
| 圆滚滚的毛虫、蜜蜂 | `buzzbee.py` | `bug.py`：`fluff`、`bug_wing`、`band_layer`；`fx=[fx_buzz(…)]` |
| 甲虫、背着壳的 | `tinbeetle.py`（甲虫）、`ironshell.py`（大壳） | `bug_leg`、`shell_cap` + `shell_paint`、`plates_layer` |
| 蛾子、带叶子翅膀的 | `leafmoth.py` | `bug_wing`、`leaf_part`、`fx_lag` |
| 花、植物人 | `rosequeen.py` | `rose`、`leaf_part`、`strip_decal`、`attack_style='tail'` |
| 会飘的幽灵、云 | `mistlet.py` | `gait='float'`、`hover=`、`bean` 下面收成尾巴 |
| 披斗篷、穿袍子的 | `nightcloak.py` | `soft.py`：`bell_solid`、`shell_of`、`above_wave`、`cloth_sheet` |
| 东西成精：灯泡、点心、船 | `bulbling.py`（转出来的）、`cakelet.py`（纸托）、`ghostship.py`（船） | `lathe_part`、`pleat_cup`、`contour_lines`、`angle_bands` |

拿不准就挑轮廓最像的那只：大形对了，剩下的是换零件和颜色。

## 3. 一只怪兽的写法（团子 / 站着的，开局怪就是这样写的）

```python
from kit import *

GREEN, CREAM, INK = '#97be49', '#f0f6df', '#3b1712'
MASK = [(0, .075), (.15, .105), (.23, .20), (.255, .31), (.19, .51), (.14, .572, 1), (.27, .70), (.2, .80), (0, .778)]

def build():
    m = Mon('xxx', gait='hop', ear_soft=1.0)
    m.bone('body', None, (0, 0, .12), (0, 0, .56))
    m.bone('head', 'body', (0, 0, .56), (0, 0, .97))
    m.bone('arm.L', 'body', (.28, -.11, .50), (.385, -.21, .30), both=True)
    m.bone('leg.L', None, (.165, -.03, .17), (.17, -.05, 0), both=True)

    c = Clay(k=.045)                                   # 大形：一整块黏土
    c.bean([(.045, 0, 0), (.31, .39, .36), (.585, .33, .30), (.70, .32, .30), (.73, .32, .30), (1.0, 0, 0)],
           bones=['body', 'head'], name='torso')
    c.ell((0, -.045, .70), (.33, .28, .135), bone='head', k=.05, name='muzzle')
    c.ell((.168, -.035, .085), (.098, .118, .085), bone='leg.L', both=True, name='leg.L')
    front = [c.prim_id('torso'), c.prim_id('muzzle')]
    skin = Skin(GREEN, patch(CREAM, shape='front', c=(0, 0, 0), poly=smooth_poly(MASK, sym=True), depth=.02, prim=front))
    body = m.add(c.build('body', skin, tris=2600, face=False))

    m.add(limb(body, [(.27, -.10, .50), (.365, -.17, .425), (.384, -.222, .33)], r=[.050, .073, .064],
               bone='arm.L', skin=Skin(GREEN)), both=True)
    face(m, body, style='bead', at=(0, -.28, .80), size=(.082, .112), gap=.126, iris=GREEN, pupil=INK, rim=INK,
         mouth=None, cheek=None, skin_col=CREAM)
    m.add(face_draw(body, (0, -.3, .715), [('line', [(-.074, .008), (0, -.018), (.074, .008)], .0115, INK)]))
    return m
```

顺序：骨头 → 大形黏土 → 单独的手、尾巴 → 脸 → 片片（叶子、耳朵、鳍、火）→ 动作开关。

## 4. 每种身子一个例子

下面只写和第 3 节不一样的那几行；完整的看右边括号里的文件。

**四脚兽**（`cindercat.py`）：身子是一根横管子，腿融在黏土里，尾巴单独做。

```python
m = Mon('xxx', gait='quad', ear_soft=.6, tail_wag=1.2, habit='tail_wag')
quad_rig(m, hip=(0, .19, .36), chest=(0, -.15, .40), neck=(0, -.24, .50), top=(0, -.29, .93),
         legs=(.11, -.15, .17, .30), tail=[(0, .26, .40), (-.02, .39, .43), (-.09, .49, .50)])
c = Clay(k=.05)
c.tube([(0, .23, .34), (0, -.16, .355)], r=[.155, .172], bones=['body', 'spine2'], name='torso')
c.ell((0, -.29, .665), (.30, .25, .25), bone='head', name='head')
PR = (.08, .092, .056)                                      # 爪子：宽、长、高
pf = leg(c, (.11, -.16, .30), (.11, -.17, 0), r=(.085, .056), paw=PR, bone='leg.fl', name='leg.fl')
pb = leg(c, (.11, .17, .30), (.11, .18, 0), r=(.088, .056), paw=PR, bone='leg.bl', name='leg.bl')
paws = [c.prim_id(n) for n in ('paw.fl', 'paw.fr', 'paw.bl', 'paw.br')]
skin = Skin(BODY, prim_color(paws, PAW), strokes(INK, paw_toes(pf, PR) + paw_toes(pb, PR), w=.0055, prim=paws))
body = m.add(c.build('body', skin, tris=2100, face=False))
m.add(limb(body, [(0, .22, .40), (-.02, .39, .43), (-.09, .49, .50)], r=[.068, .05, .04],
           bones=['tail1', 'tail2'], skin=Skin(BODY), name='tail'))
fire(m, (-.13, .52, .64), dir=(0, 0, 1), face=(.5, -.85, 0), size=.3, kind='small', bone='tail2')   # 尾巴尖的火
```

**鸟**（`peeplet.py`）：圆身子 + 两节翅膀 + 黏土喙和脚，走路脚掌放平。

```python
m = Mon('xxx', gait='bird', attack_style='lunge', habit='look', level_feet=True)
w = Puff(WING_OUTLINE, at=(.25, .02, .55), dir=(.3, .2, -1), face=(1, -.2, 0), thick=.05, rim=.015)
wing = bird_wing(m, w, Skin(BROWN), wrist=.5, soft=.16, tris=200)   # 两节翅膀，左右都加好（wing.L → wing.tipL）
m.add(one_island(beak((0, -.21, .64), dir=(0, -1, -.4), length=.08, w=.08, h=.04, col=BEAK)))
m.add(feather_fan((0, .225, .27), n=3, spread=46, length=.19, width=.05, aim=(0, 1, .8), face=(0, -.62, .78)))
m.add(bird_foot((.09, -.03, 0), size=.10, r=.017, leg_r=.016, knee=(.09, -.01, .20), toes=3, back=True,
                col=FOOT, bone='leg.L', toe_bone='toe.L', island=True, name='foot.L'), both=True)
```

**蛇、虫、盘着的龙**（`bookworm.py`）：一条中线扫成管子，盘圈每段竖一根骨头。

```python
m = Mon('xxx', gait='slither', energy=.8)
p, q = Path(NECK, n=80), Path(COIL, n=200)                  # 点 = (x, y, z, 粗)
tails, t_at = q.pegs(m, 'tail', .1, 1., 4, parent='body', h=.1)
p.tube(c, bones=p.split([(0, 'head'), (.5, 'neck'), (1, 'body')], 40), name='neck')
q.tube(c, bones=q.split([(0, 'body')] + list(zip(t_at, tails)), 80), name='coil')
skin = Skin(TAN, tube_belly(CREAM, p, [(0, (0, -1, -.5)), (1, (0, -1, -.7))], width=74, prim=c.prim_id('neck')),
           tube_crescents(STRIPE, q, list(np.linspace(.07, .9, 11)), [(0, (0, 0, -1)), (1, (0, 0, -1))], w=.04))
coil_anim(m, pegs=tails, side=1)                            # 盘圈不散、倒下时脖子软到盘圈上
```

鱼（`splashy.py`）：`gait='swim'`，鳍用 `Puff`，眼睛 `sclera_eyes(m, 色, frac=.68)`；身子转动用 `clip_tweak(m, fn)` + `add_turn`。

**石头、机器**（`stonefist.py`、`steelbot.py`）：大块石头不走黏土，直接算凸包，面是平的、棱清楚。

```python
m = Mon('xxx', gait='biped', heaviness=1.3, attack_style='swipe', plant=True, arms_wide=True, punch=True)
TONE = dict(hi=HI, lo=LO, up=.30, down=-.10, amt=(.75, .8), soft=.02)
m.add(hard_part('knuckle.L', [rock_pts((.33, -.05, .30), (.09, .08, .08), (0, 0, 20), n=10, seed=3)],
                Skin(GREY, facet_tone(**TONE)), bone='arm.L'), both=True)
eyes_paint(m, iris=IRIS, pupil=INK, rim=INK, iris_r=.6, cut=.52, slope=.18)   # 在 face(...) 之后：白眼珠 + 压低的眼皮
```

铁皮用 `flat_part`（每面一个颜色，贴图很小）+ `metal_sheen`；螺纹、灯头用 `lathe_part`。

**虫、毛球、花**（`buzzbee.py`）：毛边是一圈埋进去的小黏土团，翅膀是薄片，振翅写在 `fx` 里。

```python
m = Mon('xxx', gait='quad', wing_speed=2.2, fx=[fx_buzz(['wing.L', 'wing.R'], hz=6, deg=14, clips=('idle', 'happy'))])
fl, P = fluff(c, (0, 0, .46), n=110, r=(.05, .068), sink=.38, k=.013, seed=4, name='fa')
skin = Skin(YELLOW, band_layer(BROWN, (0, 1, -.22), [(.10, .25), (.37, .50)], origin=(0, 0, .46)))
wf, pf = bug_wing(OUTLINE, at=(.15, .10, .82), dir=(.55, .55, .66), face=(1, -.3, .5), veins=VEINS, col=WING, vein=VEIN)
```

甲壳 `shell_cap` + `shell_paint`；虫腿 `bug_leg`；花 `rose(at, up=, size=)`；小叶子 `leaf_part`。

**会飘的、东西成精**（`nightcloak.py`、`bulbling.py`、`cakelet.py`）：

```python
m = Mon('xxx', gait='float', hover=.12, habit='look')       # 离地多高写在 hover
c.sdf(above_wave(z0=.036, amp=.036, n=5, phase=sym_phase(5, 'lobe'), hub=.16), ((-.3, -.3, -.1), (.3, .3, .12)),
      op='int', k=.03, name='hemcut')                       # 下摆切成波浪
m.add(lathe_part('body', Skin(GREY), PROFILE, segs=28, bone='body'))           # 绕竖轴转出来的（灯头、瓶子）
m.add(pleat_cup('cup', Skin(PAPER), z=(.07, .46), r=(.22, .30), n=14, depth=.01, rows=3))   # 褶边纸托
```

## 5. 做出来、拍照、改

```
blender.exe -b --factory-startup --python tools/blender/make.py -- <id>          # → art/mon4/<id>.glb，十几秒
node tools/mon3d/look.js <id> --out <目录>                                        # 检查拼图 + 自动检查
node tools/mon3d/look.js <id> --shots "idle@0@0@5@2.2@.75,idle@0@40@5@2.2@.75"   # 凑近看脸（动作@进度@转角@俯角@放大@对着多高）
node tools/mon3d/look.js <id> --shots "attack@.55@60@5@1@.5"                     # 出招打中的那一下（看头扎没扎进地里）
node tools/mon3d/look.js <id> --show --out <目录>                                 # 给人看的对比图（JPG）
node tools/blender/all.js --force --jobs 2 <id> <id>                              # 几只一起做，带检查和总览图
node tools/mon3d/glbopt.mjs art/mon4/<id>.glb <别处>/<id>.glb --dropRest true --minify true --posPack true --pos 12 --q 75 --sharpYuv true --tex 1024 --simplify 1
                                                                                   # 估计发布后多大（≤ 110 KB）
```

每轮都要看：和原画同角度、正面、侧面、背面、俯视、凑近的脸（睁眼、闭眼、挨打）、出招、倒下。至少三轮。

## 6. 工具箱在哪个文件

| 文件 | 管什么 |
|---|---|
| `base.py` | `Part`、`Skin`、`Mon`、曲线、`swap` / `mirror`（改它先改 `MONSTERS.md`） |
| `clay.py` | `Clay`：`bean` `ell` `tube` `cone` `sdf`，`build`、`surface`、`prim_id` |
| `puff.py` | `Puff`：剪影鼓成厚片，`part` `at` `line` `fill` `edge` `along` |
| `limb.py` | `limb`：单独的手、尾巴、触角 |
| `paint.py` | `Skin` 的层：`patch` `spots` `prim_color` `strokes` `gradient` `tip` `tiger_stripes` … |
| `face.py` | `face`、`face_draw` |
| `parts.py` `parts2.py` | 老的现成零件（叶、花、羽毛、角、水晶簇、刺、火苗、云、帽子、围巾……），新怪兽先看下面几个文件有没有更好的 |
| `quad.py` | 四脚兽：骨头、腿和爪子、毛绺、鬃毛圈、火、毛尾巴、耷拉耳、弯角 |
| `bird.py` | 鸟：两节翅膀、喙、鸟脚、尾羽扇、齿轮、挎包、眼镜、水晶、`surface_at` |
| `coil.py` | 沿中线长的身子：`Path`、肚皮、横纹、月牙纹、`point_gem`、皇冠、背刺 |
| `rock.py` | 石头、尖晶、凸包零件、`facet_tone`、`metal_sheen`、斑点 |
| `bug.py` | 毛边、毛簇、虫翅、虫腿、甲壳、色带、玫瑰、小叶子、贴花办法 |
| `soft.py` | 距离场小积木（壳、波浪下摆、钟形）、转出来的、褶边杯、布、卷毛、发光 |
| `eyes.py` | 换眼睛：`eyes_cut`（压低眼皮）、`eyes_paint`（白眼珠）、`sclera_eyes`（鱼眼） |
| `motion.py` | 动作补丁：`coil_anim`、`clip_tweak` / `add_turn`、`fx_buzz` / `fx_lag` / `fx_tail_attack` |
| `rig.py` `anim.py` `export.py` | 骨头权重、动作、打包（`anim.py` 开头的 `ANIM_OPTS` 是全部动作开关） |

每个文件开头都有一张「写法 → 做什么」的表，先读那张表。

**最常用的几样**

| 写法 | 做什么 |
|---|---|
| `c.bean(rings, bones=['body','head'])` | 一圈一圈扫成团子。一圈 = `(高, 半宽, 半深)`、`(高, 半宽, 半深, y 偏移)`、`(x, y, z, 半宽, 半深)` 或再加方圆度 `sq`；最后一圈 `(1.0, 0, 0)` 是头顶 |
| `c.ell(中心, (rx, ry, rz), bone=…)` | 椭球：腮帮子、脚、肚子 |
| `c.tube(点列, r=[…], bones=[…])` | 沿曲线的圆管 |
| `both=True` | 写 +X 那一边，另一边自动翻（名字、骨头按 `.L/.R`、`.fl/.fr`、`.bl/.br`、`.ml/.mr` 换） |
| `crease=.3` | 和别的块之间留一道折痕（腿根） |
| `c.build(name, skin, tris=…, face=False)` | 做成零件 |
| `c.surface(点, 方向)` | 从「点 + 方向 × 2.5」往回打，找最外层表面（放鼻子、贴片） |
| `limb(body, 点列, r=[…], bone='arm.L', skin=…)` | 手、尾巴：不和身子融一起，接头处法线借身子的 |
| `Puff(剪影, at=根, dir=根到尖, face=正面朝向, thick=, rim=, bend=, cup=, size=)` | 照剪影鼓成厚片。点 `(x, y)` 圆滑、`(x, y, 1)` 尖角 |
| `patch(色, shape='front', poly=smooth_poly(MASK, sym=True), prim=…, back_cut=)` | 从正面投过去的色块；`back_cut` 管背面留不留 |
| `face(m, body, style='bead', at=, size=(宽, 高), gap=, iris=, pupil=, rim=, …)` | 两只眼睛 + 眨眼、挨打、晕倒的眼皮，全自动 |
| `face_draw(body, at, [('line', 点, 粗, 色), ('fill', 点, 色), ('oval', (x, z, rx, rz), 色)])` | 照原画坐标画嘴、鼻子 |

## 7. 动作开关（写在 `Mon(...)` 里）

| 开关 | 做什么 |
|---|---|
| `gait=` | `biped` `quad` `hop` `slither` `fly` `float` `swim` `crawl` `stomp` `bird` `roll` |
| `energy=` `heaviness=` | 动作幅度、轻重（重的步子短、一步一震） |
| `ear_soft=` `tail_wag=` `wing_speed=` | 耳朵多软、尾巴甩多大、翅膀扇多快 |
| `habit=` | 待机的小习惯：`tail_wag` `look` `ear_flick` … |
| `attack_style=` | `auto` `lunge` `swipe` `tail` `wing` `stomp` |
| `hover=` | 飘着的离地多高 |
| `plant=True` | 哪条腿踩进地里就提回地面（重的、站着的都开） |
| `arms_wide=True` | 放招、高兴时举起的胳膊往两边张（大拳头不挡脸） |
| `punch=True` | `swipe` 出招改成平着往前一拳 |
| `level_feet=True` | 脚掌一直平平的（要有 `toe.*` 骨头，`bird_foot(toe_bone=…)`） |
| `faint_props='shrink'` | 倒下时飘着的小道具（`prop.*`）缩没 |
| `fx=[…]` | `fx_buzz`（虫翅快振）、`fx_lag`（几根骨头慢几帧）、`fx_tail_attack`（甩尾巴出招） |

## 8. 常见的错

- **头顶一块平**：`bean` 的倒数第二圈要放在轮廓还竖着的地方（约 0.70），两圈靠得近一点，头顶才圆。
- **抬手时肚子被扯歪**：手和尾巴用 `limb` 单独做，别在黏土里融。
- **左右不对称的黏土不会自动对称**：`c.build` 只有整块黏土左右对称时才镜像；有一块歪的（歪着的尾巴、单边的毛），两边各算各的，面数要多留一点。
- **`both=True` 另一边的名字没换**：只认 `.L/.R`、`.fl/.fr`、`.bl/.br`、`.ml/.mr` 结尾；别的名字（`horn1`）两边会一样，自己起两个名字。
- **找表面找到里面去了**：`surface` / `surface_at` 是从远处往回打的，方向写「从里往外」；找的是最外层。
- **嘴大小不对**：`face(mouth_size=…)` 是米，不是比例。
- **剪影片片侧面像纸**：`Puff` 侧面薄，耳朵、大鳍后面垫一块黏土（`c.cone` / `c.ell`，见 `cindercat.py` 的耳朵），或者用 `flop_ear`。
- **正面的色块透到背面**：`patch(shape='front')` 会一直投到背后，加 `back_cut=`（0 到 0.3）或用 `prim=` 只涂前面几块。
- **想要白眼珠**：`face` 只有豆豆眼；做完 `face(...)` 再调 `eyes_paint` / `sclera_eyes`。
- **四脚兽出招头扎进地里**：已经在 `anim.py` 里改了（身子横着的只倾一点、头抬起来）；做完还是要拍一张 `attack@.55`。
- **尾巴从正面、原画角度都看不见**：往一边甩（往 -X），原画一般也是这样画的。
- **线画不上**：`strokes` 的点离表面要在 `depth` 以内，从 `dir` 那边看过去画。
- **飘着的东西报「掉了的零件」**：零件设 `loose = True`。
- **面数超了**：先减身子（2400–2600 够圆），再减片片；眼睛、眼皮不用动。
- **发布后太大**：动作占三分之一，骨头越少越小；小零件 `one_island` / `tex_dense`，颜色平的用 `flat_part`。

## 9. 交之前

- `look.js` 的自动检查全过（掉了的零件、脚踩地、眼睛一样大、背面没有脸、倒下不穿地、面数、骨头名）。
- 三角形 ≤ 5000（简单的）/ 8000（复杂的），骨头 ≤ 40，发布后 ≤ 110 KB。
- 放在原画和三只开局怪旁边看一遍：比例、表情、最有特点的那几样都对得上，不比开局怪差。
- `node tools/check-banned.js` 通过：注释用中文，不写任何现成作品的名字，不写总数。
