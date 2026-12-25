# 电线狗：黑鼻头顶在最前面，耳朵从头顶折下来盖在后脸，胸前一片带尖的奶毛，尾巴是绕了一圈的电线加插头。
from kit import *
from kit.parts import _tube_mesh, _wrap_part
from kit.limb import melt
from mons.snowpaw import cub_rig, cub_body, cub_motion, skull, nose, bead

GOLD, MILK, BROWN, INK = '#ffd441','#fff6d3','#56514e','#613e1c'
CORD=[(0,.268,.452),(0,.330,.462),(0,.469,.452),(-.02,.58,.47),(-.046,.665,.565),
      (-.057,.678,.673),(-.052,.555,.726),(-.031,.522,.637),
      (.012,.564,.543),(.041,.686,.541),(.047,.778,.653),(.02,.754,.790)]


def cable(m):
    mesh=_tube_mesh(CORD,.0225,segs=8,samples=38,round_cap=0)
    m.add(strip_decal(_wrap_part('cord',*mesh,Skin('#615b58',top_light(.22,col='#9a8f81')),bones=['tail1','tail2']),bins=12))
    axis=unit(np.array([-.58,-.24,.78]))
    side=unit(np.cross(axis,(1,0,0)))
    origin=np.array(CORD[-1])-.014*axis
    def shell(ctx,col):
        h=(ctx.pos-origin)@axis
        for a in (.034,.055,.076,.128):
            col=mix(col,'#302e36',aa_mask(abs(h-a)-.0055,.0016)[:,None])
        return col
    plug=lathe_part('plug',Skin(BROWN,shell),[(0,0),(.001,.038),(.031,.047),(.044,.077),
                 (.116,.087),(.143,.081),(.151,.067),(.151,0)],segs=12,bone='tail2')
    basis=np.stack([np.cross(side,axis),side,axis])
    plug.v=np.asarray(plug.v)@basis+origin
    if plug.n is not None:
        plug.n=np.asarray(plug.n)@basis
    m.add(plug)
    for i,s in enumerate([-1,1]):
        p=origin+side*.034*s
        pin=_tube_mesh([p+axis*.138,p+axis*.226],.014,segs=7,samples=2,round_cap=.77)
        m.add(strip_decal(_wrap_part('pin'+str(i),*pin,Skin('#a5a5aa'),bone='tail2'),bins=8))


def ear(m):
    # 耳根顺着头顶的弧往后外方展开，再折下来：上沿一道厚折边，外角在后，尖朝下。
    e=Puff([(.050,.040),(.010,-.026),(-.060,-.058),(-.135,-.046),(-.225,.006),(-.300,.082),(-.286,.138),
            (-.224,.250),(-.180,.308),(-.146,.314),(-.112,.262),(-.066,.160),(.000,.105)],
           at=(.140,-.232,.905),dir=(.13,-.02,-1),face=(.63,-.76,.17),thick=.060,rim=.018,cup=-.03,bend=8)
    m.bone('ear.L','head',e.at(-.02,.0),e.at(-.16,.25),both=True)
    fold=[(.020,.056),(-.060,.018),(-.140,.032),(-.230,.086),(-.278,.132)]
    m.add(e.part('ear.L',Skin(BROWN,
          e.fill('#696360',[(.06,.06),(-.060,.016),(-.140,.030),(-.230,.084),(-.34,.15),(-.34,-.10),(.06,-.10)]),
          e.along('#464144',.55,1.),
          e.line('#35312f',fold,.0075),
          e.line('#35312f',[(.004,.110),(-.050,.150),(-.088,.214),(-.118,.276)],.006)),
          bone='ear.L',tris=250),both=True)


def shout(cw):
    # 出招：先仰头把插头往后收，扑上去的一刻头往下一咬、电线尾巴从背上甩过来。
    if cw.name!='attack':
        return
    n=cw.span
    for f in range(1,n+2):
        u=(f-1)/n
        a=np.interp(u,[0,.22,.42,.56,.78,1],[0,-20,17,12,-3,0])
        add_turn(cw,'head',f,(1,0,0),a)
        b=np.interp(u,[0,.22,.45,.60,.82,1],[0,-26,46,30,-8,0])
        add_turn(cw,'tail1',f,(1,0,0),b)
        add_turn(cw,'tail2',f,(1,0,0),b*.45)


def build():
    m=cub_rig('wirepup',[CORD[1],CORD[4],CORD[-1]])
    bib=[(0,.195),(.070,.215),(.108,.268),(.126,.335),(.150,.328,1),(.142,.372),(.166,.376,1),
         (.152,.425),(.170,.440,1),(.152,.56),(.150,.66),(0,.68)]
    def chest(trunk):
        base=patch(MILK,shape='front',poly=smooth_poly(bib,sym=True),c=(0,-.20,0),depth=.05,prim=trunk)
        # 胸毛尖下面两笔浅棕，和原画一样是软的，不是黑线。
        fur=strokes('#d3b67c',[[(-.052,-.385,.432),(-.040,-.405,.396),(-.022,-.411,.366),(-.010,-.405,.392)],
                               [(-.010,-.375,.352),(.004,-.385,.318),(.024,-.392,.288),(.036,-.385,.316)]],w=.006,depth=.05,both=False)
        return lambda ctx,col: fur(ctx,base(ctx,col))
    # 胸口的毛有几绺真的翘出来，侧面轮廓上看得见尖。
    tufts=[([(-.012,-.345,.462),(-.018,-.388,.425),(-.024,-.411,.380)],.046,False),
           ([(.014,-.340,.385),(.020,-.376,.345),(.022,-.392,.300)],.046,False)]
    body=cub_body(m,GOLD,MILK,BROWN,INK,1700,chest=chest,toe='#ffdf63',tuft=tufts,
             rump=[((.250,.398),(.372,.474),.031),((.235,.300),(.372,.372),.030)])
    v=body.v
    body.line=np.where((abs(v[:,0])<.075)&(v[:,1]<-.33)&(v[:,2]>.24)&(v[:,2]<.50),.12,1.)
    c=skull(.232)
    c.ell((0,-.425,.618),(.124,.118,.084),bone='head',k=.045,name='snout')
    blaze=[(0,.468),(.150,.500),(.214,.560),(.224,.612),(.196,.650),(.172,.668,1),
           (.184,.730),(.166,.784),(.120,.808),(.078,.788),(.056,.735),(.046,.712),(0,.716)]
    head=m.add(c.build('head',Skin(GOLD,patch(MILK,shape='front',c=(0,-.20,0),
                      poly=smooth_poly(blaze,sym=True),depth=.045)),tris=900,voxel=.009,face=False))
    m.parts.insert(0,m.parts.pop())
    face(m,head,at=(0,-.40,.716),size=(.066,.088),gap=.116,style='bead',
         pupil=INK,iris=INK,rim=INK,cheek=None,mouth=None,skin_col=MILK)
    bead(m,INK,hl=(.16,.36,.27,.23))
    nose(m,'#33302f','#7d756d',at=(0,-.535,.672),r=(.050,.038,.029))
    m.add(face_draw(head,(0,-.57,.604),[
        ('line',[(-.108,.016),(-.094,-.006),(-.058,-.020),(-.022,-.010),(0,.004),(.022,-.010),(.058,-.020),
                 (.094,-.006),(.108,.016)],.0105,INK)],n=8))
    ear(m)
    t=Clay(k=.014)
    for i,(p,q,e,r) in enumerate([((-.008,-.300,.905),(-.002,-.294,.964),(.044,-.276,1.014),.056),
                                  ((.040,-.300,.905),(.066,-.298,.946),(.112,-.288,.968),.046),
                                  ((-.052,-.305,.900),(-.056,-.302,.944),(-.030,-.290,.984),.046)]):
        lock(t,[p,q,e],r,bone='head',name=f'tuft{i}',tip=.006,k=.024)
    m.add(melt(t.build('tuft',Skin(GOLD),tris=170,voxel=.006,face=False),head,reach=.034,until=.95))
    cable(m)
    return cub_motion(tex_dense(m,{'head':1.22,'ear*':.66,'tuft':.6,'nose':1.2}),shout)
