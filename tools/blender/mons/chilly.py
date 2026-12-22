# 滑冰鹅，冰川皇也沿用这里的蹼、喙和橙布的收边
from kit import *

DOWN, DARK, MILK, INK = '#495d68', '#30434e', '#d9f0fa', '#183240'
TEAL, ORANGE, HEM = '#75a8b9', '#ffad28', '#b55d1e'
MASK = [(0,.494),(.142,.54),(.214,.628),(.216,.735),(.171,.825),(.11,.845),
        (.049,.815),(.019,.732),(0,.706)]


def trim(m, z, r, h, y, bone, slope):
    # 用离中缝的高度上色，斜着绕一整圈，后面也有褶
    def folds(ctx, col):
        x,v,w = ctx.pos.T
        a = np.arctan2(x, y-v)
        t = (w-z+slope*np.cos(a))/h
        for color, d in [(HEM, .76-abs(t)), ('#ffda69',abs(t-.62)-.08),
                         ('#c57124',abs(t+.08+.16*np.sin(3*a))-.075+.09*np.cos(5*a))]:
            k = aa_mask(d,.05)[:,None]
            col = col*(1-k)+rgb(color)*k
        return col
    prof = [(z+h*t,r*u,1) for t,u in [(-1,.82),(-.86,.98),(-.4,1),(-.1,.973),
                                       (.22,1.012),(.82,1), (1,.85)]]
    m.add(lathe_part('wrap',Skin(ORANGE,folds),prof,c=(0,y),sy=1.02,slant=slope,segs=21,bone=bone))


def feet(m, x, y, high, adult=False):
    m.bone('leg.L',None,(x,y,high),(x,y,0),both=True)
    m.bone('toe.L','leg.L',(x,y,0),(x,y-.13,0),both=True)
    def pad(c):
        c.ell((x+.009,y-.049,.027),(.071,.074,.024),bone='toe.L',name='web')
    m.add(bird_foot((x,y,0),size=.14 if adult else .119,r=.022 if adult else .026,
                    leg_r=.029,knee=(x,y,high-.033),spread=32,yaw=9,back=adult,
                    skin=Skin(TEAL,strokes('#324c5a',
                         [[(x+d*.5,y-.062,.048),(x+d+.014,y-.108,.044),(x+d+.02,y-.151,.02)]
                          for d in (-.031,.031)],dir=(0,0,1),w=.006,both=False,depth=.061)),bone='leg.L',toe_bone='toe.L',more=pad,tris=261 if adult else 225,
                    island=True,name='foot.L'),both=True)


def bill(m, y, z, adult=False):
    p = beak((0,y,z),dir=(0,-1,-.25),length=.126 if adult else .099,
             w=.074 if adult else .08,h=.047 if adult else .052,
             hook=.32 if adult else .08,lower=.86 if adult else .78,col=TEAL,
             lower_col='#416674',tris=244)
    p.skin.layers.append(strokes(INK, [[(.03,y-.024,z+.037),(.027,y-.034,z+.031),
                                           (.026,y-.044,z+.023)]],dir=(0,0,1),depth=.032,w=.006))
    m.add(one_island(p,ang=50))


def build():
    m = Mon('chilly',gait='bird',level_feet=True,habit='look',attack_style='lunge',
            energy=.92,ear_soft=.48,tail_wag=.64)
    m.bone('body',None,(0,0,.148),(0,-.046,.52))
    m.bone('head','body',(0,-.046,.52),(0,-.051,.95))
    m.bone('tail1','body',(0,.193,.246),(-.133,.455,.383))
    feet(m,.117,-.008,.19)
    c = Clay(k=.046)
    c.ell((0,0,.33),(.257,.257,.241),bone='body',name='belly')
    c.ell((0,-.045,.727),(.272,.248,.243),bone='head',name='head')
    c.ell((0,-.105,.646),(.263,.219,.149),bone='head',name='chin')
    c.ell((.118,0,.151),(.101,.123,.102),both=True,bone='leg.L',name='hip.L',k=.026)
    skin = Skin(DOWN,gradient(DARK,axis=(0,0,-1),lo=-.58,hi=-.07),
                patch(MILK,c=(0,-.208,.353),r=(.175,.18,.2)),
                patch(MILK,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),depth=.01))
    body = m.add(c.build('body',skin,tris=1480,face=False))
    face(m,body,at=(0,-.3,.718),gap=.121,size=(.07,.101),style='bead',
         iris='#678e9a',pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=MILK)
    bill(m,-.312,.676)
    e = Puff([(-.066,-.037),(-.092,.051),(-.045,.136),(.032,.145),(.091,.089),
              (.092,.009),(.054,-.038)],at=(.193,-.031,.845),dir=(.52,0,1),
             face=(.36,-1,0),thick=.112,rim=.02,cup=.16)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.108),both=True)
    m.add(e.part('ear.L',Skin(DOWN,e.edge('#607884',.012),
          e.fill('#243e4c',[(-.054,.005),(-.049,.077),(-.009,.101),(.033,.091),(.055,.037),(.041,.002)],
                 sides='front')),bone='ear.L',tris=178),both=True)
    w = Puff([(-.082,-.04),(.064,-.044),(.109,.052),(.096,.186),(.055,.279),
              (.019,.208,1),(-.015,.29),(-.063,.313),(-.114,.186),(-.105,.04)],
             at=(.222,-.061,.489),dir=(.402,.305,-1),face=(1,-.26,0),thick=.119,rim=.022,bend=-11)
    bird_wing(m,w,Skin(DOWN,w.edge(DARK,.023),w.line(INK,[(.018,.142),(.022,.219),(.025,.244)],.007)),tris=304)
    t = Puff([(-.053,-.05),(-.122,.072),(-.114,.232),(-.079,.268),(-.014,.187,1),
              (.034,.308),(.089,.347),(.128,.266),(.11,.085),(.063,-.033)],
             at=(-.026,.19,.238),dir=(-.653,.88,.644),face=(-.88,-.48,.16),thick=.091,rim=.016)
    m.add(t.part('tail',Skin(DOWN,t.edge(DARK,.018),
          t.line(INK,[(0,.092),(-.015,.177),(-.016,.217)],.007)),bone='tail1',tris=243))
    trim(m,.517,.246,.055,-.048,'body',.022)
    # 短头被长头压住，长头在胸前微微向外卷
    for i in range(2):
        f = Puff([(-.047,-.01),(0,-.055),(.052,-.02),(.061,.071),(.061,.201,1),
                  (.006,.21),(-.059,.202,1),(-.061,.077)],at=(.021+.048*i,-.268-.041*i,.535),
                 dir=(.17 if i else -.12,-.13,-1),thick=.051,rim=.01,bend=-19,size=.87+.13*i)
        m.add(f.part('tie'+str(i),Skin(ORANGE if i else '#db8526',f.edge(HEM,.01),
              f.line('#cc721d',[(-.017,-.044),(-.013,.002),(-.021,.06)],.007)),
              bone='body',tris=164))
    def sweep(cw):
        if cw.name == 'attack':
            for i in range(1,cw.span+2):
                a = np.sin(np.pi*(i-1)/cw.span)**4
                for name,sign in [('wing.L',-1),('wing.R',1)]:
                    add_turn(cw,name,i,(0,1,0),sign*56*a)
                    add_turn(cw,name,i,(0,0,1),sign*27*a)
    return clip_tweak(m,sweep)
