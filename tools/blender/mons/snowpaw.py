# 雪爪崽。两只虎崽和电线狗共用收腰的四足骨架，尾巴在正中建，再用动作左右扫。
# 头照四面图的侧面做：鼻头是实心的、最靠前，眼睛落在往外转三十度的斜面上，耳根退到头顶后半。
from kit import *
from kit.face import VectorCanvas
from kit.parts import _tube_mesh, _wrap_part
from mons._mon34 import thin_decals
from mons._ride43 import drop_slivers, _refill
from mons.trophytiger import clearance

COAT, MILK, INK, BAND = '#c5e3f8', '#fbfdff', '#1d3541', '#485e69'
TAIL = [(0,.300,.412),(0,.392,.402),(0,.456,.430),(0,.502,.496),
        (0,.518,.576),(0,.512,.652)]


def cub_rig(id, tail):
    m=Mon(id,gait='quad',energy=.9,habit='ear_flick',ear_soft=.6,attack_style='lunge')
    quad_rig(m,hip=(0,.222,.365),chest=(0,-.194,.386),neck=(0,-.258,.547),
             top=(0,-.245,.945),legs=(.133,-.194,.222,.312),tail=tail)
    return m


def cub_motion(m, extra=None):
    # 小步快走。支撑相脚掌平移，腾空时屈腿，前后脚错开半拍。
    thin_decals(m,('lid','face_'))
    for part in m.parts:
        drop_slivers(part,.00004)
    def pose(cw):
        if cw.name=='faint':
            if extra:
                extra(cw)
            return
        run=cw.name=='run'
        dog=m.id=='wirepup'
        for f in range(1,cw.span+2):
            t=2*np.pi*(f-1)/cw.span
            if cw.name in ('walk','run'):
                duty=.47 if run else .62
                for side,phase in zip(('fl','fr','bl','br'),(.02,.16,.51,.65) if run else (.25,.75,0,.5)):
                    u=(t/(2*np.pi)+phase)%1
                    q=np.clip((u-duty)/(1-duty),0,1)
                    lift=(.079 if run else .055)*np.sin(q*np.pi)**2
                    reach=(.096 if run else .066)*(2*min(u/duty,1)-1-2*q*q*(3-2*q))
                    cw.set(f,'leg.'+side,loc=(0,reach,.001+lift*.4),scale=(1,1-lift*.6/.312,1))
                cw.set(f,'body',loc=(.007*np.sin(t),0,.014*np.sin(t if run else 2*t)),
                       rot=[((1,0,0),(.074 if run else .032)*np.sin(t)),((0,1,0),.035*np.sin(t))],scale=1)
                cw.set(f,'spine2',rot=[((1,0,0),-.05*np.sin(t-.35)),((0,0,1),.034*np.cos(t))])
            if cw.name=='idle':
                add_turn(cw,'head',f,(0,0,1),-24*np.sin(t/2)**4)
                add_turn(cw,'head',f,(1,0,0),6*np.sin(t/2)**4)
            if cw.name in ('idle','walk','run','happy'):
                wave=t*(2 if dog or cw.name=='happy' else 1)
                for i in (1,2):
                    a=wave-(-1.32 if dog else .92)-.68*(i-1)
                    cw.set(f,'tail'+str(i),rot=[((0,0,1),((1.04 if dog else .49) if i==1 else .24)*np.sin(a)),
                                               ((1,0,0),.077*np.sin(2*a))])
        if extra:
            extra(cw)
        step={'idle':4,'walk':2,'run':2,'attack':2,'hit':2,'cast':3,'happy':2}[cw.name]
        for b,d in cw._data.items():
            if b.startswith(('lid.','prop.')) or len(d)!=cw.span+1:
                continue
            idx=sorted(set(range(0,cw.span,step))|{cw.span})
            for k in 'lqs':
                _refill(cw,b,k,idx)
            cw._exact_bones.add(b)
    def contact(cw):
        clearance(cw)
        if cw.name in ('walk','run'):
            for f in range(1,cw.span+2):
                rec=cw._slot('root',f)
                rec['l']=tuple(np.array(rec['l'])+cw.info.local_vec('root',(0,0,.0022 if cw.name=='run' else .0015)))
    return clip_tweak(clip_tweak(m,pose),contact)


def wedge(y, z, a, b, w, side=1.):
    """侧面看的一道楔形纹：a 是收尖的一头，b 是宽的一头（y, z），w 是宽头的半宽"""
    a,b=np.array(a),np.array(b)
    e=b-a
    L=np.hypot(*e)
    u=((y-a[0])*e[0]+(z-a[1])*e[1])/L
    v=((y-a[0])*e[1]-(z-a[1])*e[0])/L
    k=np.clip(u/L,0,1)
    # 宽的一头收成圆角，不要一刀切平
    d=np.abs(v-side*.16*L*k*(1-k))-w*np.minimum(k**.72,np.sqrt(np.clip(1-((k-.89)/.11)**2*(k>.89),0,1)))
    return np.maximum(d*.92,np.maximum(-u,u-L))


class Ear(Puff):
    """越到尖越薄的耳朵：侧着看也是一个尖，不是一截平头的拇指"""
    def sdf(self, P):
        x,y,z=self.local(P)
        k=1-.58*np.clip(y/self.len,0,1)**1.15
        return super().sdf(self.o+(np.asarray(P,float)-self.o)+(z*(1/k-1))[...,None]*self.M[:,2])*k


def cub_body(m, coat, milk, band, ink, tris=1730, chest=None, rump=(), toe=None, sock=False, tuft=()):
    dog=m.id=='wirepup'
    c=Clay(k=.039)
    c.tube([(0,.217,.375),(0,.089,.371),(0,-.049,.36),(0,-.19,.374)],
           r=[.174,.161,.168,.183],ry=[.173,.172,.180,.190],bones=['body','spine2'],name='waist')
    c.ell((0,-.195,.386),(.183,.186,.205),bone='spine2',name='chest')
    c.tube([(0,-.205,.423),(0,-.225,.557)],r=[.158,.148],bone='spine2',name='neck')
    for i,(pts,r,two) in enumerate(tuft):
        lock(c,pts,r,bone='spine2',name=f'bib{i}'+('.L' if two else ''),both=two,tip=.006,k=.014)
    trunk=[c.prim_id('waist'),c.prim_id('chest'),c.prim_id('neck')]
    for i,(pts,r,two) in enumerate(tuft):
        trunk+=[c.prim_id(f'bib{i}'+s) for s in (('.L','.R') if two else ('',))]
    toes=[]
    paws=[]
    for j,y in [('fl',-.194),('bl',.222)]:
        b='leg.'+j
        rear=j=='bl'
        c.ell((.122,y,.305),(.094 if rear else .085,.118 if rear else .091,.136),
              both=True,bone=b,k=.033,name='hip.'+j,crease=.29)
        dy=.067 if rear else .004
        ankle=.058 if rear else -.018
        c.tube([(.133,y,.317),(.134,y+dy*.34,.229),(.132,y+dy,.132),(.133,y+ankle,.057)],
               r=[.089,.083,.07,.067] if dog else [.087,.081,.067,.064],bone=b,both=True,k=.02,name=b)
        pr=(.083,.098,.048) if dog else (.081,.097,.048)
        p=(.133,y+ankle-.035,.048)
        paws.append(p)
        c.ell(p,pr,bone=b,k=.02,both=True,name='paw.'+j)
        toes+=paw_toes(p,pr,h=.94,spread=.69)
    def pelt(ctx,col):
        x,y,z=ctx.pos.T
        d=np.ones_like(x)
        # 背上三条弯纹，从脊背向两侧斜下，腿纹随外侧的曲面收尖。
        back=[(-.018,.428,-.012),(.088,.418,-.006),(.197,.392,-.012)] if dog else [(-.048,.413,-.010),(.056,.392,-.004),(.160,.402,.004)]
        for pos,end,lean in back:
            u=np.clip((.54-z)/(.54-end),0,1)
            d=np.minimum(d,np.maximum(end-z,abs(y-pos-lean*u**1.5)-(.036 if dog else .032)*np.sqrt(1-u**1.6)))
        for h in (.134,.203):
            u=y+.199
            d=np.minimum(d,np.maximum.reduce([abs(u)-.093,.097-abs(x),
                         abs(z-h-.25*u-.7*u*u)-.018*np.clip(.84-7*u,0,1)*np.sqrt(np.clip((abs(x)-.097)*20,0,1))]))
        # 屁股侧面的斜楔：宽头在后上方，尖朝前下。
        for a,b,w in rump:
            d=np.minimum(d,np.maximum(wedge(y,z,a,b,w*np.sqrt(np.clip((abs(x)-.084)/.055,0,1)),-1),.088-abs(x)))
        return mix(col,band,aa_mask(d,.0025)[:,None])
    def feet(ctx,col):
        # 爪子只有前半截脚趾浅一点，脚跟还是毛色。
        x,y,z=ctx.pos.T
        x=abs(x)
        for p in paws:
            if sock:
                d=np.maximum(z-.066-.010*np.cos((x-p[0])*46)+.30*np.maximum(y-p[1]-.03,0),y-p[1]-.115)
            else:
                d=(np.sqrt(((x-p[0])/.066)**2+((y-p[1]+.062)/.062)**2+((z-.046)/.036)**2)-1)*.036
            near=abs(y-p[1])<.16
            col=mix(col,toe or milk,(aa_mask(d,.003 if sock else .005)*near)[:,None])
        return col
    layers=[gradient('#da932a' if dog or m.id=='medalcub' else '#86bce0',
            axis=(0,0,-1),lo=-.42,hi=-.04,alpha=.48),
            patch(milk,c=(0,-.03,.195),r=(.125,.30,.105),prim=trunk)]
    layers.append(chest(trunk) if chest else patch(milk,c=(0,-.371,.400),r=(.137,.170,.228),prim=trunk))
    sk=Skin(coat,*layers,pelt,feet,strokes(ink,toes,w=.007,depth=.061))
    return m.add(c.build('body',sk,tris=tris,voxel=.009,face=False))


def skull(cheek=.302, nape=((0,-.203,.730),(.258,.176,.214)), jaw=.632):
    """三只小兽共用的头：前脸窄、后脑宽，眼睛所在的面往外转三十来度；鼻梁一道，嘴筒窄窄的"""
    c=Clay(k=.04)
    c.ell((0,-.255,.712),(.231,.224,.207),bone='head',name='head')
    c.ell(nape[0],nape[1],bone='head',name='nape')
    c.ell((0,-.222,jaw),(cheek,.172,.130),bone='head',name='cheek')
    c.ell((0,-.415,.688),(.050,.092,.060),bone='head',k=.045,name='bridge')
    c.ell((0,-.390,.606),(.132,.108,.082),bone='head',k=.05,name='muzzle')
    return c


def nose(m, col, light, at=(0,-.505,.660), r=(.038,.032,.021)):
    """实心鼻头：上宽下窄的扁圆，嵌一半在鼻梁里"""
    c=Clay(k=.016)
    x,y,z=at
    c.ell((x,y,z+.004),r,bone='head',name='nose')
    c.ell((x,y+.004,z-r[2]*.55),(r[0]*.55,r[1]*.86,r[2]*.66),bone='head',name='philtrum')
    def shine(ctx,cur):
        q=(ctx.pos-np.array([x-r[0]*.14,y-r[1]*.55,z+r[2]*.88]))/np.array([r[0]*.62,r[1]*.55,r[2]*.40])
        return mix(cur,light,aa_mask((np.linalg.norm(q,axis=1)-1)*.008,.003)[:,None])
    p=c.build('nose',Skin(col,shine),tris=120,voxel=.0055,face=False)
    p.bone='head'
    p.w=None
    p.line=0.                                   # 深色的，不用再描边（描边壳会在嘴筒上露出一圈空隙）
    return m.add(p)


def bead(m, ink, low=None, hl=(.10,.36,.27,.23)):
    """原画的眼睛：一颗深色竖椭圆，一点高光；low 给了就在下半边垫一块浅的"""
    for p in m.parts:
        if p.name in ('eye.L','eye.R'):
            cv=VectorCanvas(112,150,aa=9)
            cv.fill(cv.sd_ellipse(0,0,.87,.87),ink)
            if low:
                cv.fill(np.maximum(cv.sd_ellipse(0,0,.70,.76),cv.sd_ellipse(0,-.86,.86,.62)),low)
            cv.fill(cv.sd_ellipse(*hl),'#ffffff')
            p.img=cv.render()


def cub_head(m,coat,milk,band,ink,medal=False):
    c=skull(.264 if medal else .306,((0,-.188,.737),(.268 if medal else .282,.198,.222)),.640)
    if medal:
        # 脸颊两边各炸开两绺尖毛，往外、往后扫。
        for i,(p,q,t,r) in enumerate([((.165,-.300,.704),(.250,-.215,.692),(.318,-.088,.658),.092),
                                      ((.150,-.300,.632),(.226,-.230,.618),(.296,-.124,.590),.078)]):
            c.tube([p,q,t],r=[r,r*.60,.005],bone='head',name=f'ruff{i}.L',both=True,k=.018)
    def markings(ctx,col):
        x,y,z=ctx.pos.T
        x=abs(x)
        d=np.ones_like(x)
        for a,h,w in ([(0,.822,.036),(.083,.850,.028)] if medal else [(0,.812,.036),(.082,.842,.028)]):
            u=np.clip((z-h)/(.94-h),0,1)
            d=np.minimum(d,np.maximum(h-z,abs(x-a*(.84+.16*u))-w*np.sqrt(u)))
        d=np.maximum(d,y+(.225 if medal else .10))
        # 脸颊的楔形短纹只在后半边：宽头在后，尖朝前。
        for a,b,w in ([((-.335,.678),(-.205,.746),.031),((-.330,.609),(-.140,.647),.032)] if medal else
                      [((-.300,.667),(-.140,.692),.029),((-.300,.606),(-.140,.598),.028)]):
            d=np.minimum(d,np.maximum(wedge(y,z,a,b,w,-1),.13-x))
        if medal:
            d=np.minimum(d,np.maximum(y+.30,(np.hypot((x-.112)/.031,(z-.815+.5*(x-.112)**2/.031)/.0165)-1)*.0165))
        return mix(col,band,aa_mask(d,.0024)[:,None])
    mask=[(0,.468),(.175,.505),(.226,.575),(.222,.628),(.196,.660),
          (.198,.715),(.180,.780),(.130,.812),(.082,.790),(.057,.730),(.046,.690),(0,.682)]
    sk=Skin(coat,patch(milk,shape='front',c=(0,-.20,0),poly=smooth_poly(mask,sym=True),depth=.045),markings)
    head=m.add(c.build('head',sk,tris=1010 if medal else 1040,voxel=.009,face=False))
    m.parts.insert(0,m.parts.pop())
    face(m,head,at=(0,-.40,.704),size=(.070,.090),gap=.121,style='bead',
         pupil=ink,iris=ink,rim=ink,cheek=None,mouth=None,skin_col=milk)
    e=Ear([(0,-.075),(-.108,.000),(-.084,.076),(-.050,.136),(-.017,.186),(.013,.187),(.058,.116),(.096,.030),(.088,-.050)],
          at=(.203 if medal else .209,-.186,.826),dir=(.17,.02,1),face=(.56,-.83,.10),thick=.112,rim=.018,cup=.16)
    m.bone('ear.L','head',e.at(0,0),e.at(0,.14),both=True)
    if medal:
        layers=[e.fill(milk,[(-.030,-.040),(-.046,.050),(-.018,.128),(.012,.142),(.040,.112),(.062,.050),(.060,-.040)],sides='front'),
                e.fill(coat,[(-.10,-.06),(-.056,.060),(-.022,.066,1),(-.034,.044),(-.006,.040,1),(-.022,.020),(.004,.010,1),(-.012,-.010),(.0,-.06)],sides='front'),
                e.line(ink,[(-.050,.060),(-.022,.128),(.010,.144)],.0062,sides='front'),
                e.line(ink,[(-.050,.060),(-.022,.066),(-.034,.044),(-.006,.040),(-.022,.020),(.004,.010)],.0045,taper=False,sides='front')]
    else:
        layers=[e.fill('#80a9bf',[(-.062,.046,1),(-.022,.092),(.022,.128,1),(.040,.072),(.040,.004,1),(-.010,.018)],sides='front'),
                e.line(ink,[(.040,.004),(-.010,.018),(-.062,.046),(-.022,.092),(.022,.128)],.0062,taper=False,sides='front')]
    m.add(e.part('ear.L',Skin(coat,*layers),bone='ear.L',tris=190),both=True)
    return head


def build():
    m=cub_rig('snowpaw',[TAIL[0],TAIL[2],TAIL[-1]])
    cub_body(m,COAT,MILK,BAND,INK,1960,toe='#e4f2fd',
             rump=[((.195,.288),(.318,.352),.029),((.215,.206),(.330,.252),.025)])
    head=cub_head(m,COAT,MILK,BAND,INK)
    nose(m,'#26343e','#5d717e')
    bead(m,INK)
    m.add(face_draw(head,(0,-.55,.612),[
        ('line',[(-.076,.010),(-.066,-.008),(-.040,-.017),(-.015,-.009),(0,.004),
                 (.015,-.009),(.040,-.017),(.066,-.008),(.076,.010)],.0105,INK)],n=8))
    mesh=_tube_mesh(TAIL,[.049,.044,.045,.049,.055,.057],segs=11,samples=18,round_cap=.92)
    m.add(_wrap_part('tail',*mesh,Skin(COAT,stripes(BAND,count=2,width=.5,u0=.063,u1=.77),
          tip(BAND,start=.773,soft=.005)),bones=['tail1','tail2']))
    return cub_motion(tex_dense(m,{'head':1.25,'ear*':.85,'nose':1.2}))
