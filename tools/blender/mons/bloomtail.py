# 花尾兽，额角与尾叶各开一朵粉花。尾背斑点和粉色腹线顺着尾巴转弯。
from kit import *

GREEN, MILK, PINK, INK = '#50aa58', '#e5e5dd', '#ff91a5', '#421e16'
LEAF = '#90b74b'
MASK = [(0,.133),(.132,.142),(.177,.204),(.19,.337),(.137,.492),(.116,.594),
        (.176,.663),(.168,.728),(.135,.748),(.126,.798),(.079,.839),(.038,.795),(0,.737)]
TAIL = [(0,.16,.236),(-.081,.285,.235),(-.202,.399,.267),(-.288,.46,.364),(-.299,.47,.492)]


def flower(m, origin, axis, size, bone, name, color, tris=400):
    n = unit(axis)
    x = unit(np.cross((0,0,1),n))
    y = np.cross(n,x)
    c = Clay(k=.054*size)
    for i in range(5):
        a = np.radians(i*72+7)
        d = x*np.sin(a)+y*np.cos(a)
        c.ell(origin+d*size*.586, np.array([.31,.489,.214])*size,
              rot=np.stack([np.cross(d,n),d,n],1), bone=bone, name=f'petal{i}')
    c.ell(origin+n*.187*size,np.array([.263,.254,.18])*size,rot=np.stack([x,y,n],1),
          bone=bone,name='core')
    # 用瓣间的凹槽和花心的外沿画暗线，花背留同样的瓣形
    def veins(ctx,col):
        u,v,h = ((ctx.pos-origin)@np.stack([x,y,n],1)/size).T
        r = np.hypot(u,v)
        a = np.arctan2(u,v)-np.radians(7)
        shadow = np.maximum(.68*smoothstep(.49,.25,r),smoothstep(.79,.98,-np.cos(5*a)))
        return col*(1-shadow[:,None])+rgb('#972f48')*shadow[:,None]
    skin = Skin(color,veins,prim_color(c.prim_id('core'),'#ffe488'))
    m.add(c.build(name,skin,voxel=.057*size,tris=tris,face=False,sym=False))


def eyes(m,body,at,gap,size,base):
    face(m,body,style='bead',at=at,gap=gap,size=size,iris='#8f9b49',pupil=INK,rim=INK,
         mouth=None,cheek=None,skin_col=base)
    eyes_paint(m,iris='#73372a',pupil='#341511',rim=INK,iris_r=.766,look=(-.046,-.09))


def back_leaves(m,at,size,tris=76):
    for i,aim in enumerate([(.67,.52,1),(.72,1,.24),(.82,.59,-.46)]):
        m.add(leaf_part(at,aim,(.91,-.72,.2),length=size*(1-i*.14),width=size*.53,
              col=LEAF,dark='#749b43',vein='#4c391b',veins=0,vein_w=.006,thick=.036,
              bend=9-10*i,bone='body',name=f'leaf{i}.L',tris=tris),both=True)


def tail(m,body):
    # 从尾根下方转到尾尖外侧，在任意角度都能看到连续的腹纹
    def stripe(ctx,col):
        x,y,z = ctx.pos.T
        d = .8*(x+.299)-.6*(y-.47)
        t = aa_mask(np.hypot(np.maximum(.2-d,0),np.maximum(.435-z,0))-(.214+.026*smoothstep(.01,.25,d)),.003)[:,None]
        return col*t+rgb(PINK)*(1-t)
    sk = Skin(GREEN,stripe,spots(PINK,[(-.162,.328,.341,.054),(-.234,.406,.347,.042),
              (-.133,.395,.314,.044),(-.234,.472,.344,.037)],both=False))
    m.add(limb(body,TAIL,r=[.114,.098,.071,.037,.015],bones=['tail1','tail2'],
               skin=sk,tris=385,name='tail',reach=.052,until=.27))
    p = Puff([(0,-.025),(-.085,.042),(-.09,.143),(-.054,.225),(-.06,.285,1),
              (.034,.216),(.093,.108),(.073,.02)],at=(-.293,.46,.429),dir=(-.18,.03,1),
             face=(-.84,-1,.06),thick=.069,rim=.013,cup=-.14,bend=-9)
    m.add(p.part('tailleaf',Skin(LEAF,p.edge('#c5da68',.012),
          p.line(INK,[(0,-.012),(.01,.093),(-.014,.178),(-.047,.251)],.008)),bone='tail2',tris=233))
    flower(m,np.array(p.at(.014,.109,.04)),p.M[:,2],.071,'tail2','bud',PINK)


def build():
    m = Mon('bloomtail',gait='biped',plant=True,arms_wide=True,energy=.96,
            habit='tail_wag',ear_soft=.72,tail_wag=.68,attack_style='tail')
    m.bone('body',None,(0,0,.161),(0,-.037,.581))
    m.bone('head','body',(0,-.037,.581),(0,-.065,.906))
    m.bone('leg.L',None,(.153,.034,.207),(.171,-.007,0),both=True)
    m.bone('arm.L','body',(.139,-.032,.522),(.186,-.216,.333),both=True)
    m.bone('tail1','body',TAIL[0],TAIL[2])
    m.bone('tail2','tail1',TAIL[2],TAIL[4])
    c = Clay(k=.042)
    c.bean([(.11,0,0),(.316,.228,.222),(.362,.224,.226),(.537,.166,.168,-.026),
            (.615,.151,.15,-.042),(.76,0,0,-.06)],bone='body',name='belly')
    c.ell((0,-.066,.744),(.195,.196,.181),bone='head',name='head')
    c.ell((0,-.115,.676),(.184,.15,.101),bone='head',name='jaw')
    c.tube([(.145,.03,.255),(.179,.019,.157),(.173,.003,.07)],
           r=[.115,.111,.066],bone='leg.L',both=True,name='leg.L',crease=.21)
    pc,pr = (.174,-.039,.041),(.077,.109,.044)
    c.ell(pc,pr,bone='leg.L',both=True,name='foot.L')
    front = [c.prim_id(i) for i in ('belly','head','jaw')]
    skin = Skin(GREEN,patch(MILK,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),
                depth=.01,prim=front),spots(PINK,[(.122,-.228,.71,.04)],stretch=(1,1.6,.58)),
                spots('#97d87a',[(.037,-.186,.866,.023)],stretch=(1,1.8,.59),both=False),
                spots(PINK,[(.174,-.143,.033,.06)],stretch=(1.12,1.04,.8)),
                strokes(INK,paw_toes(pc,pr,h=.79),w=.006))
    body = m.add(c.build('body',skin,tris=1680,face=False))
    def fingers(c):
        for i in range(3):
            c.ell((.151+.034*i,-.218,.306+.014*(i-1)**2),(.021,.032,.031),bone='arm.L',k=.006)
    m.add(limb(body,[(.138,-.044,.526),(.229,-.086,.404),(.186,-.206,.335)],
          r=[.066,.061,.045],skin=Skin(GREEN,patch(PINK,c=(.186,-.229,.308),r=(.079,.069,.057)),
          strokes(INK,[[(x,-.245,.285),(x,-.245,.317)] for x in (.168,.202)],w=.004)),
          more=fingers,tris=238,voxel=.007),both=True)
    eyes(m,body,(0,-.238,.774),.082,(.091,.097),MILK)
    m.add(face_draw(body,(0,-.281,.697),[
          ('line',[(-.068,.006),(-.039,-.01),(0,-.014),(.04,-.009),(.068,.006)],.008,INK),
          ('line',[(-.075,0),(-.064,.011)],.007,INK),('line',[(.075,0),(.064,.011)],.007,INK),
          ('line',[(-.022,.042),(-.014,.037)],.006,INK),('line',[(.022,.042),(.014,.037)],.006,INK)],n=7))
    m.bone('ear.R','head',(-.086,-.117,.849),(-.15,-.169,.951))
    flower(m,np.array([-.111,-.16,.886]),(-.63,-1,.68),.102,'ear.R','bloom',PINK)
    back_leaves(m,(.065,.123,.489),.208)
    tail(m,body)
    return tex_dense(m,{'leaf*':.72,'tail':.88})
