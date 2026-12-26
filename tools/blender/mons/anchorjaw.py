# 铁锚鲨：金边口罩托住两只大眼，嘴角露一颗象牙色的小牙
from kit import *
from mons._swim44 import *

IRON, SILVER, WARM, DARK = '#677783', '#d3e0e6', '#aa8d75', '#46251e'
GOLD, CREAM = '#ffaf52', '#ffe1ae'
MASK = [(0,.359),(.156,.396),(.225,.474),(.234,.543),(.203,.589),(.202,.675),
        (.151,.741),(.092,.724),(.044,.652),(0,.629)]
TAIL = [(0,.103,.343),(.049,.244,.371),(.124,.36,.407),(.232,.486,.418)]


def metal(ctx,col):
    # 暖色高光顺着背部和额头向两侧过渡，腹线伸到尾柄下方
    x,y,z = ctx.pos.T
    t = np.clip(.5+ctx.nrm[:,2]*.54-.6*np.abs(x),0,1)
    col = mix(col,WARM,(t*t)[:,None])
    h = z-.16-.53*y
    return mix(col,SILVER,(aa_mask(h,.004)*smoothstep(.035,.17,y))[:,None])


def sails(m):
    e = Puff([(-.049,-.095),(.044,-.13),(.119,-.128,1),(.121,-.071),(.167,-.014,1),
              (.142,.057),(.142,.121),(.18,.201,1),(.096,.17),(.015,.093),(-.041,.012)],
             at=(.199,-.158,.653),face=(.45,-1,0),thick=.063,rim=.012,cup=.11,size=1.14)
    m.bone('ear.L','head',e.at(0,0),e.at(.106,.068),both=True)
    m.add(e.part('gill.L',Skin(IRON,e.edge(WARM,.018),
          e.fill(GOLD,[(.027,-.026),(.068,.068),(.17,.19,1),(.16,.073),(.18,-.028),(.122,-.117),(.06,-.093)]),
          e.line(DARK,[(.013,-.024),(.063,.096),(.174,.194)],.009),
          e.line(DARK,[(.013,-.026),(.075,-.004),(.155,-.012)],.008),
          e.line(DARK,[(.003,-.069),(.048,-.108),(.12,-.126)],.009)),
          bone='ear.L',tris=258),both=True)
    d = Puff([(-.144,-.064),(-.095,.071),(-.016,.154),(.122,.186),
              (.096,.089),(.132,-.012),(.117,-.071)],
             at=(0,-.113,.817),face=(1,-.39,0),thick=.083,rim=.014)
    f = Puff([(-.044,-.037),(-.018,.077),(.076,.195),(.191,.238,1),(.143,.108),
              (.087,0,1),(.139,-.071),(.166,-.195,1),(.043,-.127)],
             at=TAIL[-1],face=(.63,-.79,0),thick=.074,rim=.014,cup=.065,size=1.13)
    for name,p,bone,budget,lines in [
        ('crest',d,'head',208,[[(-.079,.01),(-.025,.101),(.051,.168)],
                                [(-.012,.009),(.012,.063),(.065,.118)],[(.059,.001),(.079,.042)]]),
        ('fluke',f,'tail2',332,[[(-.01,.018),(.054,.125),(.166,.211)],
                               [(.01,.002),(.071,.072),(.135,.109)],
                               [(.006,-.011),(.063,-.055),(.134,-.068)],
                               [(.004,-.032),(.058,-.113),(.154,-.181)]])]:
        m.add(p.part(name,Skin(WARM,p.edge('#e4c196',.013),p.along('#78574a',.67,.05,alpha=.76),
              *[p.line(DARK,l,.008) for l in lines]),bone=bone,tris=budget))
    for i,s in enumerate((1,-1)):
        k = Puff([(-.054,-.034),(-.047,.049),(.049,.088),(.06,.016),(.043,-.055)],
                 at=(.112,.344,.396+s*.099),dir=(0,.38,s),face=(.9,-.48,0),thick=.045,rim=.009)
        m.add(k.part(f'keel{i}',Skin(WARM,k.edge('#e8c391',.012)),bone='tail2',tris=90))


def moves(m):
    # 游 / 驮人 / 蹲下：整只往前趴平，头抬回来朝前，尾巴放平左右摆；座位在背上（body）
    arms = paddle('arm', 16, hold=28)
    def legs(p, q, ph):
        for k, o in (('L', 0.), ('R', math.pi)):
            p('leg.' + k, (X, 14 * q + (13 * math.sin(ph + o) if ph is not None else 0)))
    def extra(p, q, ph):
        arms(p, q, ph); legs(p, q, ph)
    t = upright(m, 66, (0, 0, .4), wag=(13, 26), bend=(32, 16), extra=extra)
    return clips(m, t(0.))


def build():
    m = Mon('anchorjaw',gait='biped',plant=True,energy=.96,ear_soft=.62,tail_wag=.78,habit='look')
    m.bone('body',None,(0,0,.114),(0,-.065,.45))
    m.bone('head','body',(0,-.065,.45),(0,-.144,.822))
    m.bone('leg.L',None,(.14,.002,.185),(.14,-.032,0),both=True)
    m.bone('arm.L','body',(.192,-.146,.391),(.172,-.291,.254),both=True)
    m.bone('tail1','body',TAIL[0],TAIL[2])
    m.bone('tail2','tail1',TAIL[2],TAIL[-1])
    c = Clay(k=.042)
    c.ell((0,-.009,.342),(.239,.251,.247),bone='body',name='belly')
    c.ell((0,-.134,.604),(.269,.241,.243),bone='head',name='head')
    c.ell((0,-.225,.514),(.252,.206,.146),bone='head',name='chin')
    c.ell((.164,.013,.222),(.099,.134,.128),bone='body',name='hip.L',both=True)
    c.tube([(.154,0,.177),(.143,-.014,.072),(.133,-.048,.052)],
           r=[.067,.058,.052],bone='leg.L',name='leg.L',both=True)
    front = [c.prim_id('head'),c.prim_id('chin')]
    skin = Skin(IRON,metal,
                patch(SILVER,c=(0,-.211,.313),r=(.194,.247,.24),prim=c.prim_id('belly')),
                patch(SILVER,shape='front',c=(0,-.164,0),poly=smooth_poly(MASK,sym=True),prim=front,
                      depth=.01,edge_col=GOLD,edge_w=.012),
                spots('#edd2b1',[(.212,-.108,.229,.017)],stretch=(1,1.7,1.24)),
                spots('#e7cfab',[(-.064,-.285,.782,.027),(-.019,-.278,.8,.011)],both=False),
                strokes(DARK,[[(.04,-.415,.573),(.03,-.416,.564)]],w=.0065,depth=.07,taper=False),
                strokes(DARK,[[(x,-.1,.015),(x,-.106,.045),(x,-.095,.069)] for x in (.118,.151)],w=.005))
    body = m.add(c.build('body',skin,tris=1650,face=False))
    face(m,body,style='bead',at=(0,-.372,.618),size=(.111,.135),gap=.135,
         pupil=DARK,rim=DARK,iris='#95817a',mouth=None,cheek=None,skin_col=SILVER)
    m.add(face_draw(body,(0,-.431,.527),[
        ('fill',[(-.072,-.001),(-.032,.018),(.022,.009),(.071,-.009),(.033,-.032),(-.025,-.033)],DARK),
        ('oval',(.004,-.018,.036,.012),'#f49382'),
        ('fill',[(.047,.004),(.097,-.01),(.073,-.045)],DARK),
        ('fill',[(.058,-.006),(.085,-.012),(.073,-.034)],'#fff7ef'),
        ('line',[(-.184,.018),(-.104,-.009),(-.036,.016),(.023,.007),(.139,-.014),(.186,.018)],.009,DARK)],offset=.0039,n=11))
    arm = limb(body,[(.185,-.124,.397),(.219,-.23,.326),(.196,-.291,.262)],
               [.048,.065,.051],skin=Skin(IRON,metal,
               strokes(DARK,[[(x,-.337,.226),(x+.012,-.337,.267),(x+.017,-.322,.293)] for x in (.174,.205)],
                       w=.006,both=False)),tris=171)
    m.add(arm,both=True)
    m.add(limb(body,TAIL,[.187,.162,.112,.057],bones=['body','tail1','tail2'],skin=Skin(IRON,metal,
               spots('#f0d7b9',[(.193,.255,.393,.014),(.214,.305,.418,.009)],both=False)),
               name='tail',tris=360,until=.42))
    sails(m)
    return moves(m)
