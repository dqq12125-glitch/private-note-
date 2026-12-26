# 故事茧，蜷起小手，把小圆嘴藏在心形脸斑里
from kit import *
from mons._mon52 import drop, inkring, pair, stick, upright

PAPER, CREAM, INK, NUT = '#f5dfb9', '#fff9ef', '#3b1c18', '#73473a'
MASK = [(0,.611),(.103,.621),(.184,.660),(.223,.735),(.206,.848),
        (.150,.907),(.080,.909),(.023,.879),(0,.849,1)]


def bands(ctx,col):
    # 三条弯月纹横过背中央，绕到身侧斜着往下收尖；(背心高, 尖端高, 半宽, 从背心绕过去几度到尖)
    x,y,z = ctx.pos.T
    turn = np.degrees(np.abs(np.arctan2(x,y-.013)))
    for h,tip,r,reach in [(.893,.638,.060,136),(.676,.487,.060,114),(.452,.312,.054,121)]:
        t = np.clip(turn/reach,0,1.05)
        steep = np.hypot(1,1.25*t**1.2*(h-tip)/.25)
        wide = r*steep*np.sqrt(np.maximum(1-t**2.1,0))-.004*(t>1)
        a = aa_mask(np.abs(z-h+(h-tip)*t**2.1)-wide,.003)[:,None]
        col = col*(1-a)+rgb(NUT)*a
    return col


def dream(cw):
    if cw.name in ('walk','run'):
        # 睡梦中用短促的起伏挪动，保留脚掌落地时的缓冲
        for f in range(1,cw.span+2):
            root = cw._slot('root',f)
            root['l'] = tuple(v*.45 for v in root['l'])
    # 给脚掌留出帧间插值余量，倒下仍用工具箱的逐帧贴地
    if cw.name!='faint':
        margin = .0036 if cw.name in ('walk','run','attack') else .0014
        delta = cw.info.local_vec('root',(0,0,margin))
        for f in range(1,cw.span+2):
            rec = cw._slot('root',f)
            rec['l'] = tuple(np.asarray(rec['l'])+delta)
    if cw.name=='attack':
        for f in range(1,cw.span+2):
            k = np.sin(np.pi*(f-1)/cw.span)**4
            add_turn(cw,'head',f,(1,0,0),-15*k)
            for bone,s in [('arm.L',1),('arm.R',-1)]:
                add_turn(cw,bone,f,(0,0,1),s*29*k)
    # 往后收手的那几帧把胳膊往外张，不陷进肚皮
    if cw.name in ('attack','happy','walk','run'):
        for f in range(1,cw.span+2):
            u = (f-1)/cw.span
            k = {'attack':28*np.sin(np.pi*np.clip((u-.04)/.40,0,1))**.7,'happy':19*np.sin(np.pi*np.clip(u/.30,0,1))**.7+15*np.sin(np.pi*np.clip((u-.66)/.34,0,1))}.get(cw.name,14)
            for bone,s in [('arm.L',1),('arm.R',-1)]:
                add_turn(cw,bone,f,(0,1,0),-s*k)
    if cw.name in ('idle','walk','run'):
        for bone in cw.info.lids:
            cw._data.pop(bone,None)
            cw.overlay_span(bone,[(int(cw.span*.21),int(cw.span*.85))])
        for f in range(1,cw.span+2):
            u = (f-1)/cw.span
            add_turn(cw,'head',f,(1,0,0),6*np.sin(np.pi*u)**2)
            add_turn(cw,'body',f,(0,1,0),3*np.sin(2*np.pi*u))


def build():
    m = Mon('storycocoon',gait='hop',energy=.46,heaviness=1.56,idle_sec=3,
            attack_style='lunge',plant=True,arms_wide=True)
    m.bone('body',None,(0,.04,.16),(0,-.026,.617))
    m.bone('head','body',(0,-.026,.617),(0,-.046,.98))
    m.bone('leg.L',None,(.165,-.016,.196),(.164,-.031,0),both=True)
    m.bone('arm.L','body',(.262,-.120,.578),(.231,-.325,.416),both=True)
    c = Clay(k=.065)
    c.ell((0,.011,.422),(.378,.358,.352),bone='body',name='belly')
    c.ell((0,.009,.63),(.344,.321,.367),bones=['body','head'],name='back')
    c.ell((0,-.156,.751),(.282,.205,.217),bone='head',name='face')
    c.ell((.148,-.200,.706),(.122,.105,.084),bone='head',both=True,k=.065,name='cheek')
    c.ell((0,-.026,.85),(.23,.192,.149),bone='head',name='dome')
    c.ell((.163,-.012,.136),(.104,.115,.137),bone='leg.L',both=True,crease=.35,k=.026,name='leg.L')
    lip = Clay()
    lip.ell((0,-.354,.716),(.039,.035,.041),bone='head')
    skin = Skin(PAPER,gradient('#d3ac86',axis=(0,0,-1),lo=-.315,hi=-.052),bands,
                patch(CREAM,c=(0,-.332,.298),r=(.254,.25,.259)),
                patch('#d8b38c',shape='front',c=(0,-.19,0),depth=.034,prim=None,
                      poly=smooth_poly([(0,.585),(.075,.594),(.142,.622),(.142,.70),(0,.70)],sym=True)),
                patch(CREAM,shape='front',c=(0,-.19,0),depth=.034,poly=smooth_poly(MASK,sym=True)),
                inkring(lip,.0075,INK),
                spots('#fff2ce',[(.018,-.194,.948,.049)],stretch=(1.4,1,.48),both=False))
    body = m.add(c.build('body',skin,tris=2860,face=False))
    face(m,body,style='bead',at=(0,-.336,.791),gap=.111,size=(.064,.095),
         iris='#875b50',pupil=INK,rim=INK,cheek=None,mouth=None,skin_col=CREAM)
    m.add(stick(lip.build('lip',Skin(PAPER,patch(INK,c=(0,-.387,.716),r=(.018,.018,.023)),
                    patch('#916154',c=(0,-.387,.712),r=(.011,.015,.014))),
                    tris=223,voxel=.004,face=False),body,(0,-.36,.716)))
    # 小手从肩头垂下来搭在肚皮上，根部法线借身子的，看不出接缝
    pts = [(.250,-.125,.592),(.276,-.200,.532),(.270,-.262,.470),(.246,-.304,.427),(.218,-.326,.402)]
    arm = drop('arm.L',pts,[.056,.065,.063,.057,.049],Skin(PAPER,gradient('#dab38f',axis=(0,0,-1),lo=-.455,hi=-.36)),
               'arm.L',n=12,rings=9,cap=4)
    pair(m,upright(melt(arm,body,.03,.4)))
    clip_tweak(m,dream)
    return tex_dense(m,{'arm*':.76,'lip':1.7})

