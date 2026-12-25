# 旋转火苗，细轴点地，绕轴转动；用经纬度画连续的双色糖纹
from kit import *

RED, GOLD, INK, MILK = '#ed514b','#ffc046','#581b1c','#ffead0'


def spiral(ctx,cur):
    x,y,z = ctx.pos.T
    phi = np.arctan2(x,-y)
    lat = np.arcsin(np.clip((z-.429)/.278,-1,1))
    # 经度走整圈，恰好转过五条色带
    a = (lat*1.37-phi*5/(2*np.pi)-.124) % 1
    for col,lo,hi in [(GOLD,0,.209),(MILK,.209,.572)]:
        mask = ((a>=lo)&(a<hi)&(z<.529))[:,None]
        cur = np.where(mask,rgb(col),cur)
    return cur


def spin(cw):
    if cw.name == 'faint':
        return
    for f in range(1,cw.span+2):
        u=(f-1)/cw.span
        t=u*np.pi*2
        w=np.sin(t*.5)**2
        tilt,bank,yaw,up,spread=0,0,0,0,0
        if cw.name in ('walk','run'):
            speed = 2 if cw.name=='run' else 1
            yaw = t*speed
            tilt = .12*speed
            bank = .089*np.sin(t)
            spread = .4+.25*np.sin(t)
        elif cw.name == 'idle':
            yaw,bank = .14*np.sin(t),.034*np.sin(t*2)
            spread = .1*np.sin(2*t)
        elif cw.name == 'attack':
            yaw = 2*np.pi*np.interp(u,[0,.26,.52,.7,1],[0,-.11,1,1.045,1])
            tilt,up,spread = .38*w,.073*w,.86*w
        elif cw.name == 'cast':
            yaw,bank,spread = .45*np.sin(t)*w,-.23*w,1.18*w
        elif cw.name == 'happy':
            yaw,spread,up = t,.93*w,.155*w
        else:
            tilt,bank = -.32*w,.17*w
        cw.set(f,'root',loc=(0,0,up+.00048+.014*np.hypot(tilt,bank)),
               rot=[((1,0,0),tilt),((0,1,0),bank),((0,0,1),yaw)])
        cw.set(f,'body',rot=[],scale=1)
        cw.set(f,'head',rot=[],scale=1)
        cw.set(f,'ear.L',rot=[((0,1,0),.19*np.sin(2*t)),((1,0,0),.12*np.sin(t))])
        for s,k in [(1,'L'),(-1,'R')]:
            cw.set(f,'arm.'+k,rot=[((0,1,0),-s*spread),((1,0,0),-.14*np.sin(t))])


class Lick(Puff):
    # 火舌：剪影照样，厚薄随高度收，肚子鼓、尖上薄成一线
    def __init__(self,outline,ys,hs,**kw):
        super().__init__(outline,thick=2*max(hs),**kw)
        self.ys,self.hs=ys,hs

    def sdf(self,P):
        from kit.paint import _sd_poly2d
        x,y,z=self.local(P)
        d=_sd_poly2d(x.astype('f4'),y.astype('f4'),self.poly)
        half=np.interp(y,self.ys,self.hs)
        t=np.clip(-d/self.puff_w,0,1)
        h=half*(.18+.82*np.sqrt(1-(1-t)**2))
        rim=np.minimum(self.rim,h)
        a,b=d+rim,abs(z)-h+rim
        return ((np.minimum(np.maximum(a,b),0)+np.hypot(np.maximum(a,0),np.maximum(b,0))-rim)*.8).astype('f4')


def blaze():
    # 两片十字交叉的火合成一团：正面照原画，侧面另有一套自己的火舌，四面看都有尖
    high=[-.02,.045,.10,.15,.20,.232]
    front=Lick([(0,-.016),(-.055,-.004),(-.081,.045),(-.055,.1),(-.064,.125,1),
               (-.033,.114),(-.024,.092),(-.012,.126),(-.033,.18),(-.018,.206),
               (.022,.234,1),(.008,.179),(.063,.128),(.048,.078),(.079,.087,1),(.078,.038),(.044,.004)],
              high,[.04,.05,.042,.027,.016,.004],at=(0,0,.767),dir=(0,0,1),face=(0,-1,0),rim=.008)
    side=Lick([(0,-.016),(.038,-.008),(.055,.03),(.046,.084),(.066,.128,1),(.03,.112),(.02,.094),
               (.016,.135),(-.004,.178,1),(-.022,.132),(-.028,.082),(-.052,.106,1),(-.05,.05),(-.034,-.004)],
              high,[.036,.046,.034,.018,.008,.004],at=(0,0,.767),dir=(0,0,1),face=(1,0,0),rim=.008)
    core=[(0,-.014),(-.05,.014),(-.044,.056),(-.022,.082,1),(-.02,.052,1),
          (.004,.095),(.006,.142,1),(.032,.094),(.026,.05,1),(.052,.066,1),(.046,.014)]
    heart=[(0,-.014),(-.027,.012),(-.012,.04,1),(.01,.075,1),(.03,.02)]
    layers=[[k.fill('#ffd553',core),k.fill('#fff3ac',heart)] for k in (front,side)]

    def paint(ctx,cur):
        # 尖上偏红；里面的黄心按朝向取正面那幅或侧面那幅
        cur=mix(cur,'#ee5a26',smoothstep(.86,.985,ctx.pos[:,2])[:,None])
        out=[]
        for group in layers:
            col=cur
            for f in group:
                col=f(ctx,col)
            out.append(col)
        t=smoothstep(-.12,.12,abs(ctx.nrm[:,0])-abs(ctx.nrm[:,1]))[:,None]
        return out[0]*(1-t)+out[1]*t
    c=Clay(k=.012)
    c.sdf(front.sdf,front.bbox(),bone='ear.L',k=0,name='front')
    c.sdf(side.sdf,side.bbox(),bone='ear.L',k=.014,name='side')
    p=c.build('flame',Skin('#ff8a37',paint),tris=980,voxel=.0035,face=False,sym=False,curv_w=.9)
    p.bone,p.w='ear.L',None
    p.glow=.84
    # 侧面那片朝前朝后凸出的火舌，正面看会压在火肚子上：那几处不描墨线，免得像裂缝
    away=smoothstep(.022,.04,abs(p.v[:,1]))*smoothstep(.05,.03,abs(p.v[:,0]))
    p.line=1-.85*away
    return p


def build():
    m=Mon('twirlflame',gait='roll',faint_dir='back',attack_style='lunge',energy=.79)
    m.bone('body',None,(0,0,.06),(0,0,.46))
    m.bone('head','body',(0,0,.46),(0,0,.709))
    m.bone('arm.L','head',(.254,0,.409),(.378,-.04,.262),both=True)
    m.bone('ear.L','head',(0,0,.769),(.008,0,.978))
    c=Clay(k=.018)
    c.ell((0,0,.429),(.278,.278,.278),bone='head')
    skin=Skin(RED,spiral,band_layer(INK,(0,0,1),[(.502,.533)]),
              band_layer(GOLD,(0,0,1),[(.51,.526)]),shade=.12)
    ball=m.add(c.build('ball',skin,tris=1710,face=False))
    face(m,ball,at=(0,-.236,.6),style='bead',size=(.049,.078),gap=.065,
         pupil=INK,rim=INK,iris='#7a2a26',cheek=None,mouth=None,skin_col=RED,blink=False)
    for lid in face_lids(m,ball,(0,-.236,.6),size=(.068,.105),gap=.065,skin_col=RED,line_col=INK):
        m.add(lid)
    m.add(face_draw(ball,(0,-.247,.565),[('line',[(-.034,.006),(-.017,-.008),(.006,-.011),(.023,-.005),(.033,.009)],.011,INK,.12)]))
    m.add(lathe_part('pin',Skin('#cedfea',metal_sheen(hi='#ffffff',lo='#779dbc')),
         [(0,0),(.003,.013),(.011,.022),(.113,.022),(.12,0)],segs=14,bone='head'))
    m.add(lathe_part('base',Skin(RED,band_layer('#ac2c36',(0,0,1),[(.148,.159)])),
        [(.098,0),(.101,.054),(.119,.087),(.152,.111),(.179,.117),(.182,0)],segs=22,bone='head'))
    m.add(lathe_part('socket',Skin(GOLD,band_layer(INK,(0,0,1),[(.697,.706)])),
        [(.69,0),(.696,.072),(.704,.079),(.716,.07),(.717,0)],segs=20,bone='head'))
    # 灯芯金黄，弯成钩子，从火前面冒出来
    wick=Clay(k=.005)
    wick.tube([(.004,0,.705),(0,-.014,.738),(-.012,-.043,.765),(-.009,-.056,.797),(.012,-.055,.817)],
              r=[.0135,.012,.0125,.0135,.0115],bone='head')
    m.add(wick.build('wick',Skin('#edae3c'),tris=130,voxel=.003,sym=False,face=False))
    m.add(blaze())
    hand=Clay(k=.01)
    hand.tube([(.246,.002,.419),(.305,-.018,.377),(.343,-.032,.324)],r=[.02,.021,.019],bone='arm.L')
    hand.ell((.34,-.032,.326),(.047,.043,.025),rot=(0,-31,0),bone='arm.L',crease=.52)
    hand.ell((.371,-.046,.284),(.042,.041,.061),rot=(0,-31,0),bone='arm.L')
    hand.ell((.331,-.071,.269),(.018,.019,.028),bone='arm.L',k=.006)
    m.add(hand.build('glove.L',Skin(RED,seams(hand,col='#a52630',w=.004)),tris=416,face=False,
                     voxel=.004,sym=False),both=True)
    # 眼睛、嘴的贴片边缘埋进皮下，侧面看不到翘起来的边
    for part in m.parts:
        if part.name in ('eye.L','eye.R','mouth'):
            edge=np.max(abs(part.img_uv-.5),axis=1)>.49
            part.v[edge]-=.006*part.n[edge]
    return clip_tweak(m,spin)
