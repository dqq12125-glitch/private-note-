# 鳞角龙，额角两圈赭金，颈鳞和尾鳞夹着干净的腰背
from kit import *
from kit.parts import _tube_mesh, _wrap_part

BLUE, LIGHT, INK, GOLD = '#636bc4', '#ced3ec', '#201d4a', '#fac05a'
TAIL = [(0,.09,.274,.161),(-.068,.247,.243,.125),(-.166,.37,.26,.094),
        (-.23,.427,.349,.064),(-.256,.452,.46,.045),(-.277,.472,.564,.032),(-.372,.522,.603,.007)]
UNDER = [(0,(0,0,-1)),(.38,(-.4,.3,-1)),(.64,(-.8,.6,-.15)),(1,(-.56,.8,-.15))]
BIB = [(0,.128),(.112,.166),(.146,.277),(.133,.409),(.088,.554),(.077,.697),(0,.735)]


def plates(m, rows):
    # 前后两面都有收窄的脊线，根部埋入皮肤
    for i,(bone,p,axis,w) in enumerate(rows):
        p,v = np.asarray(p), np.asarray(axis)
        t = unit(np.cross(v,(1,.38,0)))*w
        b = unit(np.cross(t,v))*w*.56
        pts = [p+t,p-t,p+b,p-b,p+.44*v+.72*b,p+.44*v-.72*b,p+v+.09*t,p+v-.09*t]
        m.add(flat_part(f'scale{i}',[pts],GOLD,hi='#ffe79a',lo='#bb753a',bone=bone,sharp=51))


def claws(m, bone, base, r, count=3):
    hand = bone.startswith('arm')
    pts = []
    for i in range(count):
        j = i-(count-1)*.5
        p = np.array(base)+r*np.array([1.86*j,.51*abs(j),.17*abs(j)])
        pts.append(prism_pts(p,(.31*j,-.48 if hand else -1,-1 if hand else -.42),
                             r*1.94,(r,r*.93),sides=5,tip=.77,bury=.85*r,jit=.05))
    m.add(flat_part('nails'+bone,pts,GOLD,hi='#ffe397',lo='#b9773d',bone=bone,sharp=64),both=True)


def drake_face(m,body,y,z,adult=False):
    scale=.79 if adult else 1
    face(m,body,style='bead',at=(0,y-.134*scale,z+(.034 if adult else .035)*scale),gap=.089*scale,
         size=(.094*scale,.092*scale),iris=GOLD if adult else INK,pupil=INK,rim=INK,
         mouth=None,cheek=None,skin_col=BLUE)
    eyes_paint(m,iris=GOLD if adult else '#353765',pupil=INK,rim=INK,
               sclera='#ffcf51' if adult else '#ffffff',cut=.28 if adult else .34,
               slope=.47,iris_r=.59,look=(-.15,-.07),line=.17)
    lines=[('line',[(-.101,.02),(-.068,.009),(0,-.005),(.068,.009),(.101,.02)],.009,INK),
           ('line',[(-.047,.06),(-.04,.062),(-.03,.052)],.01,INK),
           ('line',[(.03,.052),(.04,.062),(.047,.06)],.01,INK)]
    for s in (1,-1):
        lines.extend([('fill',[(s*.045,.005),(s*.079,.011),(s*.061,-.024)],INK),
                      ('fill',[(s*.051,.002),(s*.071,.007),(s*.061,-.014)],'#ffffff')])
    m.add(face_draw(body,(0,y-.301*scale,z-.071*scale),
          [(op,[(x*scale,h*scale) for x,h in pts],*args) for op,pts,*args in lines],n=6 if adult else 8,offset=.0025))


def build():
    m=Mon('scalehorn',gait='biped',energy=.94,heaviness=1.13,plant=True,arms_wide=True,
          habit='look',tail_wag=.58,attack_style='swipe')
    m.bone('body',None,(0,.048,.2),(0,-.023,.425))
    m.bone('spine2','body',(0,-.023,.425),(0,-.093,.648))
    m.bone('head','spine2',(0,-.093,.648),(0,-.141,.91))
    m.bone('leg.L',None,(.169,.04,.297),(.184,-.023,0),both=True)
    m.bone('arm.L','spine2',(.14,-.087,.492),(.19,-.271,.365),both=True)
    t=Path(TAIL)
    bones=t.chain(m,'tail',.04,1.,2,parent='body')
    c=Clay(k=.048)
    c.bean([(.122,0,0,.032),(.304,.218,.239,.013),(.37,.202,.225,-.012),
            (.5,.149,.161,-.052),(.615,.118,.132,-.083),(.721,.12,.127,-.105),(.803,0,0,-.13)],
           bones=['body','spine2','head'],name='trunk')
    c.ell((0,-.143,.768),(.164,.157,.145),bone='head',name='head')
    c.ell((.081,-.246,.841),(.064,.04,.024),rot=(0,-26,26),bone='head',k=.017,both=True,name='brow.L')
    c.ell((0,-.31,.726),(.12,.136,.066),bone='head',k=.044,name='snout')
    c.ell((0,-.269,.68),(.133,.163,.058),bone='head',k=.035,name='jaw')
    c.ell((.169,.033,.249),(.105,.129,.148),bone='leg.L',both=True,k=.03,name='thigh.L')
    c.tube([(.174,.052,.2),(.187,.066,.114),(.188,-.006,.057)],r=[.083,.071,.068],
           bone='leg.L',both=True,name='shin.L')
    c.ell((.191,-.058,.046),(.089,.118,.047),bone='leg.L',both=True,name='foot.L')
    bands=[surf_line(c,(.17,.031,.217),[(.221,.139,.193,.003),(.269,.066,.183,.016),
            (.273,.004,.176,.017),(.247,-.049,.194,.009)])]
    skin=Skin(BLUE,patch(LIGHT,shape='front',c=(0,0,0),poly=smooth_poly(BIB,sym=True),
                         depth=.01,prim=c.prim_id('trunk')),
              patch(LIGHT,c=(0,-.282,.653),r=(.148,.201,.061)),
              spots(LIGHT,[(.096,-.279,.69,.045)],stretch=(1.16,1.75,1.13)),
              tiger_stripes(GOLD,bands),spots(GOLD,[(.227,-.068,.202,.011)],stretch=(1.4,1.4,1)),
              patch('#de963b',shape='front',c=(0,-.211,.456),poly=[
                  (0,.095),(.019,.035),(.05,.051),(.038,.013),(.085,0),(.037,-.014),(.051,-.048),
                  (.018,-.033),(0,-.095),(-.018,-.033),(-.051,-.048),(-.037,-.014),(-.085,0),
                  (-.038,.013),(-.05,.051),(-.019,.035)],prim=c.prim_id('trunk'),depth=.123))
    body=m.add(c.build('body',skin,tris=1884,face=False))
    drake_face(m,body,-.143,.768)
    m.add(limb(body,[(.125,-.088,.494),(.179,-.11,.449),(.201,-.139,.416),
                     (.193,-.226,.386),(.187,-.269,.349)],r=[.059,.065,.061,.056,.043],
               bone='arm.L',skin=Skin(BLUE,spots(GOLD,[(.205,-.148,.493,.025),(.227,-.143,.482,.014),
                     (.25,-.161,.409,.018)],stretch=(1,1.35,.81))),tris=225),both=True)
    claws(m,'leg.L',(.191,-.151,.034),.028)
    claws(m,'arm.L',(.187,-.282,.331),.017)
    # 角的环纹绕满整个圆周
    horn=_tube_mesh([(0,-.229,.849),(0,-.255,.905),(0,-.29,.968),(0,-.307,1.016)],
                    [.046,.041,.023,.004],segs=10,samples=7,round_cap=0)
    m.add(_wrap_part('horn',*horn,Skin(GOLD,band_layer('#c17a38',(0,-.43,1),
                  [(.93,.94),(.989,.997)]),gradient('#ffea9a',lo=.965,hi=1.015)),bone='head'))
    ear=Clay(k=.02)
    ear.tube([(.115,-.127,.814),(.171,-.092,.835),(.207,-.054,.894)],
             r=[.053,.042,.006],bone='head')
    m.add(ear.build('ear.L',Skin(BLUE,gradient('#999aea',lo=.835,hi=.899)),
                    face=False,tris=114,voxel=.006,sym=False),both=True)
    m.add(limb(body,[p[:3] for p in TAIL],r=[p[3] for p in TAIL],bones=bones,name='tail',
               skin=Skin(BLUE,tube_belly(LIGHT,t,UNDER,width=[(0,62),(.42,57),(.76,4),(1,0)],
                         edge='#454881',edge_w=.006)),tris=567,reach=.066,until=.29))
    rows=[('head',(0,-.134,.898),(0,.031,.071),.049),
          ('head',(0,-.054,.864),(0,.06,.082),.053),
          ('head',(0,-.011,.786),(0,.082,.008),.056),
          ('spine2',(0,.016,.671),(0,.077,.001),.05),
          ('spine2',(0,.037,.574),(0,.077,.027),.047),
          ('spine2',(0,.079,.489),(0,.069,.033),.045)]
    for j,f in enumerate((.235,.346,.46,.568,.676,.759)):
        p,n=t.surf(f,-interp_keys(UNDER,f)[0],.7)
        rows.append((bones[int(f>.52)],p,n*(.094-j*.007)+.021*t.tan(f),.045-j*.003))
    plates(m,rows)
    return m
