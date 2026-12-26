# 海藻龙，颈后长叶一直铺到盘曲的脊背，金色尾扇被回钩的尾尖抱住
from kit import *
from mons._swim44 import *

JADE, DEEP, MINT, INK = '#2a9d8e', '#176e6c', '#b5ebdc', '#153e40'
SUN, AMBER, SEED = '#ffca50', '#a4681b', '#45261b'
NECK = [(0,-.087,.688,.107),(0,-.041,.55,.105),(0,-.068,.421,.116),
        (0,-.158,.276,.125),(0,-.147,.169,.144),(0,-.034,.124,.128)]
# 从颈根向左绕出一圈，后段抬高，尾尖在右前方内收
COIL = [(0,-.046,.133,.127),(-.154,-.081,.126,.111),(-.318,-.136,.124,.105),
        (-.433,-.064,.147,.09),(-.433,.091,.217,.077),(-.322,.194,.242,.075),
        (-.127,.195,.215,.078),(.024,.196,.206,.079),(.138,.227,.286,.095),
        (.239,.216,.332,.093),(.334,.141,.297,.091),(.402,.014,.202,.08),
        (.397,-.121,.124,.07),(.319,-.246,.116,.065),(.216,-.318,.156,.052),
        (.111,-.333,.178,.033),(.019,-.352,.132,.007)]
MASK = [(0,.568),(.111,.614),(.174,.672),(.162,.775),(.12,.83),(.075,.812),(.04,.739),(0,.716)]


def leaves(m,p,q,coil):
    # 叶柄埋进管面，按同一段中线分配骨头，盘身起伏时保持连接
    def sprig(pos,axis,normal,length,bone,i):
        m.add(leaf_part(pos,axis,normal,length=length,width=length*.54,thick=.026,
              col='#80ae5c',dark='#558049',vein='#30582e',edge='#90be65',vein_w=.005,veins=0,
              bend=-11,cup=.05,tris=58,relax=1,bone=bone,name='leaf'+str(i)))
    for i,f in enumerate([.05,.162,.268,.374,.48,.584]):
        at,n = p.surf(f,(0,1,0),.825)
        sprig(at,n+(0,.2,-.94),(.72,-.89,0),.13-i*.003,
              'head' if i<2 else 'neck' if i<4 else 'spine2',i)
    for i,f in enumerate([.125,.169,.214,.258,.301,.349,.407,.466,.51,.553,.595,.632,.671,.711,.753,.791,.831]):
        at,n = q.surf(f,(0,0,1),.822)
        axis = q.tan(f)*(1.09+.24*np.sin(i*1.39))+n*.89
        front = np.cross(q.tan(f),n)+(0,-.27,.23)
        length = [.077,.083,.102,.114,.118,.093,.094,.098,.129,.163,.177,.179,.148,.125,.112,.094,.079][i]
        sprig(at,axis,front,length,'body',i+6)
        coil.rigid(m.parts[-1],at)


def build():
    m = Mon('seadragon',gait='slither',energy=.76,tail_wag=.32,ear_soft=.52,attack_style='lunge')
    m.bone('body',None,(0,-.077,.09),(0,-.143,.255))
    m.bone('spine2','body',(0,-.143,.255),(0,-.069,.427))
    m.bone('neck','spine2',(0,-.069,.427),(0,-.056,.613))
    m.bone('head','neck',(0,-.056,.613),(0,-.091,.843))
    p,q = Path(NECK,n=68),Path(COIL,n=160)
    coil_bones = Coil(m,q,n=10)
    c = Clay(k=.03)
    p.tube(c,bones=p.split([(0,'head'),(.174,'neck'),(.4,'spine2'),(.666,'body')]),name='neck')
    q.tube(c,bone='body',n=54,name='coil')
    c.ell((0,-.099,.735),(.198,.178,.173),bone='head',name='head')
    c.ell((0,-.179,.665),(.182,.148,.104),bone='head',name='cheek')
    c.ell((0,-.251,.651),(.107,.08,.071),bone='head',name='snout')
    face_ids=[c.prim_id(n) for n in ('head','cheek','snout')]
    coil=c.prim_id('coil')
    sk = Skin(JADE,tube_belly(DEEP,q,[(0,(0,0,-1)),(1,(0,0,-1))],width=66,prim=coil),
              tube_belly('#81cabb',q,[(0,(0,0,-1)),(1,(0,0,-1))],width=37,prim=coil),
              tube_belly(MINT,p,[(0,(0,-1,0)),(.56,(0,-1,0)),(1,(0,0,-1))],
                         width=[(0,68),(.63,50),(1,37)],prim=c.prim_id('neck')),
              patch(MINT,shape='front',c=(0,-.063,0),depth=.022,prim=face_ids,poly=smooth_poly(MASK,sym=True)),
              spots('#54c5b1',[(-.049,-.176,.881,.024)],stretch=(1.48,1,.8),both=False))
    body = m.add(c.build('body',sk,tris=1940,face=False,voxel=.01))
    # 身子上靠盘圈中线比靠脖子中线近的点，按弧长分给各节
    V = np.asarray(body.v,float)
    def near_d(path):
        C, R = path.C, path.R
        d = np.linalg.norm(V[:,None,:]-C[None],axis=2)
        k = d.argmin(1)
        return d[np.arange(len(V)),k]/R[k]
    coil_bones.weigh(body, mask=smoothstep(-.25,.25,near_d(p)-near_d(q)) * (1-smoothstep(.43,.5,V[:,2])))
    # 眼尾靠近脸侧，压低贴片，避免从斜后方看到边缘
    eye = dict(at=(0,-.266,.742),size=(.095,.12),gap=.099,tilt=-4)
    for part in face_eyes(body,**eye,style='bead',iris='#885a42',pupil=SEED,rim=SEED,offset=.00155):
        m.add(part)
    for layer in (face_lids,face_hit_patch,face_faint_patch):
        m.add(layer(m,body,**eye,skin_col=MINT,line_col=SEED))
    m.add(face_draw(body,(0,-.341,.635),[
        ('fill',[(-.069,.008),(0,.009),(.068,.01),(.033,-.036),(0,-.047),(-.036,-.037)],INK),
        ('fill',[(-.054,.003),(0,.005),(.054,.004),(.029,-.033),(0,-.04),(-.03,-.029)],'#933f37'),
        ('oval',(.006,-.026,.032,.013),'#f99d86'),
        ('line',[(-.087,.022),(-.07,.004),(-.034,.011),(.025,.003),(.066,.009),(.085,.027)],.008,INK),
        ('line',[(.078,.03),(.095,.023)],.008,INK),
        ('line',[(-.04,.055),(-.03,.046)],.007,INK),('line',[(.04,.055),(.03,.046)],.007,INK)],offset=.00165,n=10))
    e = Puff([(-.035,-.046),(.109,-.085,1),(.098,-.021),(.158,.057,1),(.119,.117),
              (.157,.231,1),(.043,.169),(-.029,.071)],at=(.144,-.088,.741),
             face=(.44,-1,0),thick=.054,rim=.01,cup=.09)
    m.bone('ear.L','head',e.at(0,0),e.at(.119,.16),both=True)
    m.add(e.part('fan.L',Skin(SUN,e.edge(DEEP,.017),
          e.line(AMBER,[(.015,-.025),(.029,.086),(.149,.224)],.01),
          e.line(DEEP,[(.005,.039),(.074,.056),(.152,.057)],.008)),bone='ear.L',tris=228),both=True)
    t = Puff([(-.069,-.019),(-.089,.067),(-.063,.142),(-.038,.195,1),
              (.041,.161),(.085,.105),(.062,-.023)],at=(.102,-.32,.198),
             dir=(-.49,-.16,-1),face=(.28,-1,0),thick=.057,rim=.011,cup=.153)
    m.add(t.part('fluke',Skin(SUN,t.edge(AMBER,.009),
          *[t.line(AMBER,[(0,-.008),(x,.09),(x-.017,.179)],.0055) for x in (-.063,-.025,.017,.063)]),
          bone='body',tris=202))
    coil_bones.rigid(m.parts[-1],t.at(0,0))
    # 两把腮扇外缘探出一对叶尖
    m.add(leaf_part(e.at(.116,.105,-.014),(.75,.08,1),(.41,-1,0),length=.097,width=.054,
                    col='#80ae5c',dark='#56844a',vein='#30582e',veins=0,thick=.024,
                    bone='ear.L',name='bud.L',tris=70,relax=1),both=True)
    leaves(m,p,q,coil_bones)
    tex_dense(m,{'leaf*':.8,'fan*':1.22})
    coil_anim(m,pegs=(),side=-1,drop=(92,44,4),
              clips=('idle','walk','attack','cast','hit','happy'))
    return dragon_moves(m,coil_bones,dict(lean=16,H=.27,wave=42,seat=.6,tip=.18,uncoil=True))
