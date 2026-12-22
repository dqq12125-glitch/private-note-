# 林守兽，奶黄色面斑、垂到胸前的长鬃，额头开着花尾兽同样的五瓣花。
from kit import *
from mons.bloomtail import flower, eyes, back_leaves, INK, LEAF

GREEN, CREAM, MANE, PINK = '#397c40', '#e5d79c', '#d1da91', '#fa6188'
MASK = [(0,.566),(.09,.59),(.153,.625),(.179,.696),(.129,.729),
        (.127,.78),(.077,.814),(.044,.802),(0,.719)]
TAIL = [(0,.319,.421),(.092,.47,.457),(.207,.585,.488),(.291,.647,.591),(.293,.632,.722)]


def ruff(m):
    c = Clay(k=.028)
    c.ell((0,-.218,.605),(.267,.214,.227),bone='spine2')
    c.ell((0,-.299,.525),(.224,.175,.156),bone='spine2')
    # 长短错开的两层毛尖，后排一直兜到肩胛
    for i,(x,y,z,dx,dy,dz,r) in enumerate([
            (.174,-.213,.726,.129,.051,-.032,.077),
            (.219,-.241,.637,.082,-.01,-.122,.075),
            (.194,-.271,.54,.057,-.012,-.125,.079),
            (.127,-.328,.485,.006,-.042,-.122,.076),
            (.139,-.108,.686,.044,.109,-.109,.069),
            (.198,-.133,.59,.056,.066,-.126,.072)]):
        lock(c,[(x,y,z),(x+.68*dx,y+.65*dy,z+.34*dz),(x+dx,y+dy,z+dz)],r,tip=.013,
             both=True,k=.018,bone='spine2',name=f'lock{i}.L')
    lock(c,[(0,-.366,.47),(0,-.416,.399),(0,-.417,.316)],.108,tip=.017,bone='spine2')
    def fringe(ctx,col):
        x,y,z = ctx.pos.T
        a = np.arctan2(x,.225+ y)
        h = z-.073*np.cos(a)+.034*np.abs(np.sin(7*a))
        k = smoothstep(.50,.509,h)[:,None]
        return col*k+rgb('#afbb79')*(1-k)
    m.add(c.build('ruff', Skin(MANE,fringe,strokes('#795c35',[
          [(.046,-.45,.544),(.021,-.462,.515),(.034,-.468,.517),(.014,-.46,.478)]],
          w=.005,both=False,depth=.07)),tris=687,face=False))


def build():
    m = Mon('groveguard',gait='quad',energy=1.03,heaviness=.72,tail_wag=.77,ear_soft=.63,
            habit='tail_wag',attack_style='lunge')
    quad_rig(m,hip=(0,.237,.435),chest=(0,-.198,.478),top=(0,-.36,.886),
             legs=(.134,-.195,.247,.367),tail=[TAIL[0],(.249,.621,.532),(.309,.655,.657)])
    c = Clay(k=.042)
    c.tube([(0,.235,.439),(0,.023,.428),(0,-.185,.463)],r=[.209,.208,.219],
           ry=[.19,.189,.209],bones=['body','spine2'],name='torso')
    c.ell((.129,.219,.355),(.113,.141,.144),bone='leg.bl',both=True,name='hip.L')
    c.ell((0,-.268,.601),(.17,.165,.16),bone='spine2',name='neck')
    c.ell((0,-.403,.728),(.191,.184,.161),bone='head',name='head')
    c.ell((0,-.443,.658),(.183,.145,.102),bone='head',name='jaw')
    c.ell((0,-.54,.656),(.111,.085,.078),bone='head',name='snout')
    pr = (.083,.106,.055)
    pf = leg(c,(.138,-.207,.387),(.143,-.222,0),r=(.095,.064),paw=pr,bone='leg.fl')
    pb = leg(c,(.151,.233,.354),(.151,.279,0),r=(.105,.067),knee=(.155,.302,.183),
             paw=pr,bone='leg.bl')
    skin = Skin(GREEN,patch(PINK,c=(0,-.06,.234),r=(.251,.448,.199),prim=c.prim_id('torso')),
          patch('#d1b77a',c=(0,-.06,.229),r=(.251,.452,.179),prim=c.prim_id('torso')),
          patch(CREAM,shape='front',c=(0,-.47,0),depth=.06,poly=smooth_poly(MASK,sym=True),
                prim=[c.prim_id(k) for k in ('head','jaw','snout')]),
          spots(PINK,[(.13,-.543,.696,.034)],stretch=(1,1.5,.56)),
          strokes(INK,paw_toes(pf,pr,h=.8)+paw_toes(pb,pr,h=.8),w=.0065))
    body = m.add(c.build('body',skin,tris=1580,face=False))
    eyes(m,body,(0,-.565,.746),.081,(.087,.092),CREAM)
    m.add(face_draw(body,(0,-.62,.65),[
          ('fill',[(.06,-.004),(.093,.014),(.079,-.028)],INK),
          ('fill',[(.067,-.004),(.086,.008),(.078,-.018)],'#fffbef'),
          ('line',[(-.079,.012),(-.056,-.006),(-.02,-.004),(0,.005),(.042,-.008),
                   (.077,0),(.098,.019)],.007,INK),('line',[(.09,.021),(.105,.016)],.006,INK),
          ('line',[(0,.005),(0,.034)],.007,INK),
          ('fill',[(-.036,.056),(0,.057),(.036,.056),(0,.022)],INK),
          ('oval',(0,.046,.029,.01),'#84533e'),('oval',(-.005,.05,.015,.003),'#bd8f76')],n=7))
    ruff(m)
    ear = Puff([(-.053,-.018),(.056,-.021),(.061,.063),(.032,.117),
                (.001,.136),(-.043,.084)],at=(.124,-.392,.786),dir=(.43,.01,1),
                face=(.4,-1,.03),thick=.073,rim=.012,cup=.17)
    m.bone('ear.L','head',ear.at(0,0),ear.at(0,.122),both=True)
    inside = [(-.031,.026),(.041,.013),(.035,.072),(.007,.111),(-.021,.079)]
    m.add(ear.part('ear.L',Skin(GREEN,ear.fill(PINK,inside,sides='front')),
                   bone='ear.L',tris=106),both=True)
    flower(m,np.array([0,-.481,.886]),(0,-1,.85),.121,'head','bloom',PINK,tris=318)
    back_leaves(m,(.137,.095,.578),.203,tris=64)
    m.add(limb(body,TAIL,r=[.062,.046,.036,.026,.014],bones=['tail1','tail2'],
               skin=Skin(GREEN),tris=154,name='tail'))
    p = Puff([(0,-.034),(-.064,.018),(-.081,.099),(-.052,.196),(-.061,.263,1),
              (.031,.203),(.056,.141,1),(.076,.165,1),(.087,.081),(.056,.012)],
             at=(.285,.625,.671),dir=(-.36,-.09,1),face=(.61,-1,.11),
             thick=.06,rim=.012,cup=-.11,bend=-5,size=1.12)
    m.add(p.part('tailleaf',Skin(LEAF,p.edge('#bdda6a',.013),
          p.line(INK,[(0,-.02),(-.01,.048),(-.027,.121),(-.028,.169)],.008)),bone='tail2',tris=161))
    return tex_dense(m,{'leaf*':.73,'ruff':.73,'ear*':.71})
