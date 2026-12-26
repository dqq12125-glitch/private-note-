# 阳光籽，卷芽顶端向右肩回钩，叶脉绕到背面
from kit import *

GREEN, LIME, CREAM, INK = '#92c251', '#bada5c', '#fff6c5', '#4b2920'
MASK = [(0,.093),(.073,.104),(.105,.158),(.097,.267),(.069,.325),(.156,.354),
        (.199,.44),(.192,.571),(.151,.651),(.082,.653),(.035,.613),(0,.573,1)]



def footing(cw):
    # 先让各脚独立踩地，再给关键帧之间的旋转插值留出很小的离地余量
    from kit.motion import _plant
    if cw.name in ('swim','faint'):
        return
    _plant(cw)
    gap = {'walk':.0037,'run':.0029,'attack':.003,'happy':.0026}.get(cw.name,.0012)
    for f in range(1,cw.span+2):
        rec = cw._slot('root',f)
        delta = cw.info.local_vec('root',(0,0,gap))
        rec['l'] = tuple(np.asarray(rec['l'])+delta)


def build():
    m = Mon('sunseed', gait='biped', arms_wide=True, habit='look',
            ear_soft=.84, energy=.86, attack_style='lunge', tail_wag=.65)
    m.bone('body', None, (0,0,.12), (0,0,.353))
    m.bone('head', 'body', (0,0,.353), (0,0,.742))
    m.bone('leg.L', None, (.092,0,.158), (.094,-.013,0), both=True)
    m.bone('arm.L', 'body', (.107,-.012,.315), (.208,-.064,.187), both=True)
    m.bone('tail1', 'body', (0,.104,.121), (.081,.254,.146))
    c = Clay(k=.036)
    c.bean([(.055,0,0),(.167,.16,.148),(.208,.154,.146),(.303,.117,.115),(.41,0,0)],
           bone='body', name='trunk')
    c.ell((0,0,.535),(.232,.211,.213),bone='head',name='head')
    c.ell((0,-.027,.462),(.236,.202,.14),bone='head',name='cheeks',k=.043)
    c.ell((.094,-.004,.101),(.061,.075,.1),bone='leg.L',name='leg.L',both=True,k=.025)
    skin = Skin(GREEN,gradient('#7aaf3d',axis=(0,0,-1),lo=-.55,hi=0,alpha=.55),
                patch(CREAM,shape='front',c=(0,0,0),poly=smooth_poly(MASK,sym=True),back_cut=.01))
    body = m.add(c.build('body',skin,tris=2260,face=False,voxel=.009))
    m.add(limb(body,[(.097,-.012,.312),(.149,-.032,.275),(.185,-.044,.221),(.207,-.055,.182)],
               r=[.041,.05,.048,.034],bone='arm.L',skin=Skin(GREEN),tris=252),both=True)
    m.add(limb(body,[(0,.102,.122),(0,.169,.119),(.034,.218,.128),(.09,.274,.144)],
               r=[.049,.041,.03,.006],bone='tail1',skin=Skin(GREEN),tris=155,name='tail'))
    face(m,body,style='bead',at=(0,-.214,.526),gap=.114,size=(.107,.125),
         pupil=INK,rim=INK,iris=GREEN,mouth=None,cheek=None,skin_col=CREAM,blink=False)
    m.add(face_lids(m,body,(0,-.214,.526),size=(.139,.162),offset=.013,gap=.114,line_col=INK,skin_col=CREAM))
    eyes_paint(m,iris='#78ab42',pupil='#304828',rim=INK,iris_r=.79,look=(-.065,.002))
    m.add(face_draw(body,(0,-.235,.443),[
        ('line',[(-.053,.004),(-.032,-.011),(.001,-.016),(.035,-.009),(.059,.008)],.0085,INK),
        ('line',[(.051,.013),(.063,.007),(.067,.002)],.006,INK)]))

    # 卷芽一体成形，内外两面都保留卷心的细线
    curl = Puff([(-.027,-.022),(-.017,.033),(.036,.116),(.022,.16),(-.015,.155),
                 (-.028,.098),(-.074,.072),(-.128,.089),(-.148,.153),(-.115,.217),
                 (-.059,.238),(.01,.249),(.068,.219),(.081,.155),(.054,.094),
                 (.023,.037),(.028,-.02)],at=(0,0,.735),thick=.101,rim=.018)
    m.bone('ear.L','head',(0,0,.728),(0,0,.957))
    m.add(curl.part('curl',Skin(GREEN,curl.along(LIME,.44,1),
                    curl.line('#54772a',[(-.092,.126),(-.087,.187),(-.061,.227),(-.032,.24)],.005),
                    curl.line('#507529',[(-.021,.13),(-.013,.182),(.019,.2),(.054,.188),(.071,.16)],.005)),
                    bone='ear.L',tris=683,voxel=.004))
    lf = Puff([(-.016,0),(-.039,.063),(-.025,.119),(.004,.163,1),(.032,.116),
               (.039,.067),(.012,.021)],at=(.022,-.007,.789),dir=(1,.1,.46),thick=.04,rim=.009,cup=.16)
    m.add(lf.part('leaf',Skin(GREEN,lf.along(LIME,.21,.96),
                  lf.line('#47652d',[(0,.01),(-.004,.06),(.004,.123)],.0045)),bone='ear.L',tris=238))
    def nod(cw):
        if cw.name == 'hit':
            for f in range(1,cw.span+2):
                add_turn(cw,'tail1',f,(1,0,0),18*np.sin(np.pi*(f-1)/cw.span))

        if cw.name == 'attack':
            for f in range(1,cw.span+2):
                add_turn(cw,'head',f,(1,0,0),-18*np.sin(np.pi*(f-1)/cw.span)**4)
    clip_tweak(m,nod)
    return clip_tweak(m,footing)
