# 化石虫，背甲和尾部环纹按甲面与尾轴的位置着色，和巨钳共用
from kit import *
from kit.parts import _tube_mesh, _wrap_part

BROWN, TAN, PALE, EDGE = '#a78276', '#c39e91', '#ddd1cd', '#56372f'
JADE, INK, SHELL = '#54b0a4', '#41251e', '#825c51'
TAIL=[(0,.171,.232,.127),(.07,.344,.187,.092),(.146,.481,.206,.068),(.21,.539,.289,.019)]


def dye(col,c,d,w=.003):
    t=aa_mask(d,w)[:,None]
    return col*(1-t)+rgb(c)*t


def shell(m,big=False):
    # 甲面朝后上方，围绕椭圆画两层错开的甲片，口沿起伏一圈
    cy,cz,rx,rz=(.136,.569,.275,.308) if big else (.126,.467,.25,.29)
    ux=np.array([1,0,0])
    up=np.array([0,-.59,.807])
    back=np.array([0,.807,.59])
    center=np.array([0,cy,cz])
    def panels(ctx,col):
        x,v,w=((ctx.pos-center)@np.array([ux,up,back]).T).T
        a=np.arctan2(x/rx,v/rz)
        r=np.hypot(x/rx,v/rz)
        seam=r-.55-.049*np.cos(6*a)
        spoke=abs(np.sin(3*a))*r
        col=dye(col,'#966f60',seam,.018)
        col=dye(col,'#be9180',abs(seam+.055)-.022,.025)
        col=dye(col,EDGE,np.minimum(abs(seam),np.maximum(-seam,spoke*.39))-.019)
        col=dye(col,TAN,abs(r-.94)-.026,.014)
        return dye(col,'#b18879',np.hypot((abs(x)-.132)*1.55,v-.111)-.038,.018)
    c=Clay()
    c.ell(center,(rx,.195,rz),rot=(36,0,0),bone='body')
    m.add(c.build('carapace',Skin(SHELL,panels),tris=502 if not big else 337,face=False))
    loop=[]
    for a in np.linspace(0,2*np.pi,37):
        loop.append(center+ux*(rx*.975*np.sin(a))+up*(rz*.974*np.cos(a))+back*(.019+.023*np.cos(6*a)))
    mesh=_tube_mesh(loop,.032,segs=6,samples=37,round_cap=0)
    def lip(ctx,col):
        x,v,w=((ctx.pos-center)@np.array([ux,up,back]).T).T
        u=w-.019-.023*np.cos(6*np.arctan2(x/rx,v/rz))
        return dye(dye(col,TAN,abs(u-.01)-.009),EDGE,-u-.019)
    m.add(_wrap_part('rim',*mesh,Skin('#a87c6b',lip),bone='body'))


def belly(ctx,col):
    x,y,z=ctx.pos.T
    u=z-.46*x*x-.22*y
    d=np.minimum(abs(u-.267),abs(u-.414))
    return dye(dye(col,PALE,u-.615),EDGE,d-.004)


def tail_skin(path,n):
    def plates(ctx,col):
        f,p,t,_=path.near(ctx.pos)
        v=ctx.pos-p
        h=v[:,2]*t[:,1]-v[:,1]*t[:,2]
        a=f*n
        col=dye(col,JADE,abs((a+.26)%1-.5)-.104)
        col=dye(col,PALE,h+.013)
        return dye(col,EDGE,np.minimum(abs(h+.013),abs(a-np.round(a))*.117)-.004)
    return Skin(BROWN,plates)


def rod(m,name,pts,r,bone,col,both=True,samples=5,segs=7):
    mesh=_tube_mesh(pts,r,segs=segs,samples=samples,round_cap=0)
    part=_wrap_part(name,*mesh,col if isinstance(col,Skin) else Skin(col),bone=bone)
    m.add(strip_decal(part,bins=16),both=both)


def feet(m,x,y,col,big=False):
    for j in [-1,0,1]:
        xx=x+j*(.051 if big else .033)
        yy=y+.012*abs(j)
        rod(m,f'nail{j}.L',[(xx,yy,.027),(xx+j*.003,yy-.031,.024),(xx+j*.007,yy-.057,.009)],
            [.029 if big else .02,.022 if big else .016,.005],'leg.L',col,samples=3,segs=6)


def build():
    m=Mon('fossilet',gait='biped',energy=.91,plant=True,ear_soft=1.23,tail_wag=.7,
          habit='ear_flick',attack_style='lunge')
    m.bone('body',None,(0,.056,.186),(0,-.101,.498))
    m.bone('head','body',(0,-.101,.498),(0,-.19,.814))
    m.bone('leg.L',None,(.15,.013,.244),(.163,-.023,0),both=True)
    m.bone('arm.L','body',(.156,-.094,.424),(.205,-.247,.308),both=True)
    m.bone('ear.L','head',(.071,-.222,.777),(.12,-.284,.967),both=True)
    m.bone('tail1','body',TAIL[0][:3],TAIL[1][:3])
    m.bone('tail2','tail1',TAIL[1][:3],TAIL[-1][:3])
    c=Clay(k=.045)
    c.ell((0,.004,.302),(.21,.231,.211),bone='body',name='belly')
    c.ell((0,-.083,.438),(.173,.162,.174),bone='body',name='chest')
    c.ell((0,-.171,.651),(.214,.193,.201),bone='head',name='head')
    c.ell((0,-.222,.575),(.22,.175,.121),bone='head',name='chin')
    c.ell((.17,.013,.157),(.099,.121,.142),bone='leg.L',both=True,crease=.65,k=.021,name='hip.L')
    c.ell((.169,-.02,.062),(.078,.106,.062),bone='leg.L',both=True,name='foot.L')
    def breast(ctx,col):
        x,y,z=ctx.pos.T
        d=np.hypot(x/.181,(z-.346)/.253)-1
        t=aa_mask(np.maximum(d*.2,y+.011),.003)[:,None]
        return col*(1-t)+belly(ctx,col)*t
    mask=[(0,.482),(.124,.5),(.202,.565),(.183,.61),(.158,.617,1),(.157,.691),
          (.118,.744),(.049,.74),(0,.694,1)]
    skin=Skin(BROWN,breast,patch(PALE,shape='front',c=(0,-.23,0),depth=.03,poly=smooth_poly(mask,sym=True)),
              spots('#be998a',[(.209,-.086,.184,.07)],stretch=(1,1,1.54),soft=.034))
    body=m.add(c.build('body',skin,tris=1540,face=False))
    face(m,body,style='bead',at=(0,-.352,.641),size=(.064,.087),gap=.085,iris='#895e4e',
         pupil=INK,rim=INK,mouth=None,cheek=None,skin_col=PALE)
    m.add(face_draw(body,(0,-.391,.56),[
        ('oval',(0,.001,.044,.029),INK), ('oval',(-.021,.013,.024,.018),INK),
        ('oval',(.021,.013,.024,.018),INK), ('oval',(0,.039,.019,.015),PALE),
        ('oval',(.008,-.009,.022,.013),'#d39684')],offset=.0021,n=6))
    feel=[(.074,-.242,.792),(.085,-.242,.88),(.111,-.29,.936),(.122,-.337,.963),(.127,-.351,.981)]
    rod(m,'feel.L',feel,[.008,.011,.014,.021,.009],'ear.L',Skin(BROWN,tip(TAN,start=.65,soft=.16)),samples=12,segs=8)
    arm=[(.156,-.101,.411),(.207,-.162,.389),(.215,-.23,.342),(.196,-.264,.312)]
    m.add(limb(body,arm,[.053,.067,.064,.044],skin=Skin(BROWN,
          band_layer(JADE,(0,-.83,-.54),[(-.096,-.069),(-.014,.014)])),tris=205),both=True)
    for i in range(3):
        x=.167+.032*i
        rod(m,f'tip{i}.L',[(x,-.265,.315),(x-.006,-.29,.29),(x-.014,-.305,.275+.008*abs(i-1))],
            [.016,.014,.004],'arm.L',TAN,samples=3,segs=6)
    feet(m,.169,-.1,TAN)
    shell(m)
    path=Path(TAIL)
    m.add(limb(body,[p[:3] for p in TAIL],r=[p[3] for p in TAIL],bones=['tail1','tail2'],
               skin=tail_skin(path,4),name='tail',tris=282))
    return tex_dense(m,{'rim':.73,'carapace':.89,'tail':.92})

