# 轨道茧。茧壳沿两肩卷到头顶，四条轨带在两侧的六角晶石汇合。
from kit import *
from mons.starworm import crawl, feelers, BLUE, GOLD, INK
from mons.lampshell import cap

Z = (0,0,1)
MAUVE = '#ad72c9'
C,R = np.array([0,.039,.532]),np.array([.457,.488,.464])


def rails(ctx,col):
    x,y,z = unit((ctx.pos-C)/R).T
    # 横轨绕过后脑，纵轨在背面分叉；用连续的曲面距离算内外描边。
    d = np.minimum(abs(z-.216),np.minimum(abs(y+.167),abs(abs(x)-.354-.049*y)+np.maximum(-y-.167,0)))
    badge = np.hypot(y+.167,z-.216)
    d = np.minimum(d,badge-.29)
    spur = abs(abs(y+.167)-.15-.6*(z-.506))+.52*(z-.46)
    d = np.minimum(d,np.maximum(spur-.028,.411-z))
    col = mix(col,'#512d77',aa_mask(d-.076,.007)[:,None])
    col = mix(col,MAUVE,aa_mask(d-.052,.007)[:,None])
    seat = np.maximum(abs(y+.167)-.172,abs(z-.216)+.74*abs(y+.167)-.25)
    return mix(col,'#914924',(aa_mask(seat-.012,.006)*smoothstep(.77,.82,abs(x)))[:,None])


def jewel(m):
    n = unit((1,-.17,.214))
    pt = C+R*n
    v = unit(np.cross(Z,n))
    w = np.cross(n,v)
    pts = [pt+n*.068]
    for scale,lift in [(1,.015),(.97,-.014)]:
        for a in np.arange(6)*np.pi/3:
            pts.append(pt+lift*n+scale*(.081*np.sin(a)*v+.11*np.cos(a)*w))
    m.add(flat_part('jewel.L',[pts],GOLD,hi='#fff6b0',lo='#bb6d25',both=True,glow=.2))


def build():
    m = Mon('orbitpod',gait='stomp',heaviness=2.3,energy=.5,stride_scale=.4)
    m.bone('body',None,(0,.02,.197),(0,-.248,.433))
    m.bone('head','body',(0,-.248,.433),(0,-.412,.727))
    c = Clay(k=.047)
    c.ell((0,.01,.354),(.389,.437,.305),bone='body',name='belly')
    c.ell((0,-.203,.346),(.29,.286,.276),bone='body',name='bib')
    c.ell((0,-.299,.604),(.225,.199,.195),bone='head',name='head')
    c.ell((0,-.354,.545),(.222,.18,.132),bone='head',name='chin')
    for k,y in [('fl',-.201),('bl',.207)]:
        b = 'leg.'+k
        m.bone(b,None,(.195,y,.199),(.195,y,0),both=True)
        c.tube([(.195,y,.188),(.2,y,.104),(.2,y-.012,.049)],r=[.086,.079,.059],bone=b,name=b,both=True,k=.023)
        c.ell((.2,y-.038,.031),(.066,.078,.032),bone=b,name='toe.'+k,k=.016,both=True)
    mask = [(0,.397),(.108,.421),(.193,.477),(.191,.615),(.121,.676),(.05,.663),(0,.647)]
    skin=Skin(MAUVE,gradient('#8e54b0',axis=(0,0,-1),lo=-.3,hi=0),
              patch(BLUE,c=(0,-.337,.302),r=(.217,.26,.232)),
              patch(BLUE,shape='front',c=(0,-.32,0),poly=smooth_poly(mask,sym=True),depth=.014),
              star(GOLD,(0,-.485,.321),size=.078,inner=.57,edge_col='#b47639',edge_w=.008))
    body=m.add(c.build('body',skin,tris=1870,face=False))
    face(m,body,style='bead',at=(0,-.504,.597),size=(.064,.084),gap=.103,tilt=11,
         iris='#613d8d',pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=BLUE)
    eyes_cut(m,iris='#6d4093',pupil=INK,rim=INK,cut=.49,slope=.37,line=.26)
    m.add(face_draw(body,(0,-.536,.542),[
        ('line',[(-.047,.008),(-.048,-.004),(-.032,-.014),(-.013,-.009),
                 (0,.002),(.015,-.01),(.035,-.012),(.048,0),(.046,.011)],.009,INK),
        ('oval',(0,.026,.021,.007),'#86b8d2')]))
    pts=[(.197,-.263,.394),(.241,-.356,.333),(.221,-.417,.296),(.17,-.469,.32)]
    m.bone('arm.L','body',pts[0],pts[-1],both=True)
    m.add(limb(body,pts,[.055,.061,.064,.054],skin=Skin(MAUVE,tip('#bd87da',start=.72,soft=.3)),tris=246),both=True)
    def border(d):
        return 2.075-1.13*smoothstep(.22,1,d)
    cap(m,C,R,border,Skin('#7952af',gradient('#57368d',axis=(0,0,-1),lo=-.72,hi=-.24),
        rails,spots('#ae7bd5',[(.174,-.167,.908,.051)],stretch=(1.25,1,1),both=False)),
        Skin('#5e3d94',gradient('#895abc',axis=Z,lo=.42,hi=.8)),steps=38,rows=11)
    jewel(m)
    feelers(m,(.081,-.461,.68),True)
    for part in m.parts:
        if part.name.startswith('arm.'):
            face_normals_fix(part,.69)
    return tex_dense(crawl(m,True),{'ear*':.65,'rim':.56,'arm*':.68})

