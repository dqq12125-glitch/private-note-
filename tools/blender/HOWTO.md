# 怎么用 Blender 做一只怪兽（照着做）

规矩在 `MONSTERS.md`，这里只讲做法。三只开局怪 `mons/sprouty.py`、`mons/emberpup.py`、`mons/bubbly.py` 就是完整的例子，先读一只。

## 1. 先量原画

1. 原画是 512 的透明图，量出：头顶、脚底的像素（两者之差 = 身高 1）、身子最宽处、眼睛中心、嘴、肚皮白块的边。
2. 原画一般是转了二三十度画的。左右两个对称的点（两只眼睛）横着差多少、中点偏多少，就能算出真实的 x 和往前多少：
   `画上的偏移 ≈ x·cos(转角) + 往前·sin(转角)`。
3. 坐标：Blender 的 Z 朝上，脸朝 -Y，+X 是怪兽自己的左边（名字带 `.L`），脚底 z=0，头顶（不算叶子、耳朵）z≈1。

## 2. 写 `mons/<id>.py`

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

顺序：骨头 → 大形黏土 → 单独的手、尾巴 → 脸 → 片片（叶子、耳朵、鳍、火）。

## 3. 做出来、拍照、改

```
blender.exe -b --factory-startup --python tools/blender/make.py -- <id>          # → art/mon4/<id>.glb，十几秒
node tools/mon3d/look.js <id> --out <目录>                                        # 检查拼图 + 16 项自动检查
node tools/mon3d/look.js <id> --shots "idle@0@0@5@2.2@.75,idle@0@40@5@2.2@.75"   # 凑近看脸（动作@进度@转角@俯角@放大@对着多高）
node tools/mon3d/look.js <id> --show --out <目录>                                 # 给人看的对比图（JPG）
node tools/mon3d/glbopt.mjs art/mon4/<id>.glb <别处>/<id>.glb --dropRest true --minify true --posPack true --pos 12 --q 75 --sharpYuv true --tex 1024 --simplify 1
                                                                                   # 估计发布后多大（≤ 110 KB）
```

每轮都要看：和原画同角度、正面、侧面、背面、俯视、凑近的脸（睁眼、闭眼、挨打）、出招、倒下。

## 4. 工具箱一览

**黏土 `Clay(k=融合圆滑度)`**（融成一块，法线是圆的）

| 写法 | 做什么 |
|---|---|
| `c.bean(rings, bones=['body','head'])` | 一圈一圈的轮廓扫成团子。一圈 = `(高, 半宽, 半深[, 方圆])`；最后一圈 `(1.0, 0, 0)` 是头顶 |
| `c.ell(中心, (rx, ry, rz), bone=…)` | 椭球：腮帮子、脚、肚子 |
| `c.tube(点列, r=[…], bones=[…])` | 沿曲线的圆管，可以绑一串骨头 |
| `both=True` | 写 +X 那一边，另一边自动翻 |
| `crease=.3` | 和别的块之间留一道折痕（腿根） |
| `c.prim_id(name)` | 这一块的编号，给上色时只涂这一块用 |
| `c.build(name, skin, tris=…, face=False)` | 做成零件；左右对称的自动对称 |
| `c.surface(点, 方向)` | 沿方向找表面上的点（放鼻子用） |

**单独的零件**

| 写法 | 做什么 |
|---|---|
| `limb(body, 点列, r=[…], bone='arm.L', skin=…)` | 手、尾巴：不和身子融一起，接头处法线借身子的。尾巴用 `bones=['tail1','tail2']` |
| `Puff(剪影, at=根, dir=根到尖, face=正面朝向, thick=, rim=, bend=, cup=, size=)` | 照剪影鼓成厚片。剪影点 `(x, y)` 圆滑、`(x, y, 1)` 尖角 |
| `p.part(name, skin, bone=…, tris=…)` | 做成零件 |
| `p.at(x, y)` | 剪影上一点在身上的位置（放骨头） |

**上色 `Skin(底色, 层, 层, …, shade=1)`**

| 层 | 做什么 |
|---|---|
| `patch(色, shape='front', poly=smooth_poly(MASK, sym=True), prim=front)` | 从正面投过去的色块（肚皮、脸） |
| `spots(色, pts=[(x, y, z, r)], both=False)` | 圆斑、高光 |
| `prim_color(块编号, 色)` | 整块换色（脚掌） |
| `strokes(色, [[(x,y,z), …]], w=)` | 从正面画线：爪缝、脚趾缝 |
| `p.line / p.fill / p.edge / p.along` | 在 Puff 片上画叶脉、鳍骨、火芯、边、渐变 |

**脸**

| 写法 | 做什么 |
|---|---|
| `face(m, body, style='bead', at=, size=(宽, 高), gap=眼睛离中线, iris=, pupil=, rim=, mouth=None, cheek=None, skin_col=)` | 两只眼睛 + 眨眼、挨打、晕倒的眼皮，全自动 |
| `face_draw(body, at, [('line', 点, 粗, 色), ('fill', 点, 色), ('oval', (x, z, rx, rz), 色)])` | 照原画坐标画嘴、鼻子 |

**动作**：`Mon(id, gait=…, energy=, ear_soft=, tail_wag=, habit=, attack_style=)`，可选值在 `kit/anim.py` 开头的 `ANIM_OPTS`。

## 5. 常见的错

- **头顶一块平**：`bean` 的倒数第二圈要放在轮廓还竖着的地方（约 0.70），两圈靠得近一点，头顶才圆。
- **抬手时肚子被扯歪**：手和尾巴用 `limb` 单独做，别在黏土里融。
- **尾巴从正面、原画角度都看不见**：往一边甩（往 -X），原画一般也是这样画的。
- **线画不上**：`strokes` 的点离表面要在 `depth` 以内，从 `dir` 那边看过去画。
- **贴图上的东西另一边没有**：`both=True` 翻过去的零件按原来那边的位置上色，所以只写 +X 那边就行。
- **飘着的东西报「掉了的零件」**：零件设 `loose = True`。
- **面数超了**：先减身子（2400–2600 够圆），再减片片；眼睛、眼皮不用动。
- **鼻子浮在外面**：用 `c.surface` 找到表面再放。
