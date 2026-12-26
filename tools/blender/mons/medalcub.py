# 奖牌小虎：脸颊两边往后炸开的尖毛、折过的金色绶带、胸前一块五角星奖牌。
# 绶带是贴着颈胸皮肤走的一条扁布，权重抄底下的皮肤；带扣和奖牌随胸骨。
from kit import *
from kit.base import Part
from kit.paint import _sd_poly2d
from kit.parts import _tube_mesh, _wrap_part
from kit.limb import melt
from mons._ride43 import ride_skin
from mons.snowpaw import cub_rig, cub_body, cub_head, cub_motion, nose, bead

COAT, MILK, BAND, INK = '#ffcf57','#fff4d9','#93a5ac','#42231d'
TAIL=[(0,.290,.420),(0,.378,.440),(0,.418,.530),(0,.410,.650),
      (0,.398,.760),(0,.424,.842),(0,.482,.872)]
MED=(0,-.402,.334)


def ribbon(m, body):
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    tree=BVHTree.FromPolygons([Vector(map(float,v)) for v in body.v],[[int(i) for i in q] for q in body.f])
    def on_surface(o,d):
        o,d=np.asarray(o,float),np.asarray(d,float)
        hit=tree.ray_cast(Vector(o),Vector(d))                   # 从颈心往外，第一层就是脖子的皮
        near=tree.find_nearest(hit[0])
        f=body.f[near[2]]
        return np.array(hit[0]),(np.mean([body.n[int(i)] for i in f],0) if body.n is not None else np.array(hit[1]))
    # 绕脖子一圈，前低后高，在带扣那里收成一个 V；上下两片中间压一道折痕。
    n=26
    V,N,rows=[],[],((-.030,-.012),(-.0255,.0055),(.0,.0065),(.0255,.0055),(.030,-.012))
    for i in range(n):
        a=2*np.pi*i/n
        d=np.array([np.sin(a),-np.cos(a),0.])
        o=np.array([0,-.225,.440+.50*(.16-.16*np.cos(a))+.032*abs(np.sin(a))])
        for _ in range(4):
            p,q=on_surface(o,d)
            p=np.asarray(p,float)
            h=.440+.50*(p[1]+.385)+.20*abs(p[0])
            o[2]=h
        for dz,out in rows:
            s=1-.30*np.exp(-(p[0]/.045)**2)*(p[1]<-.2)      # 靠近带扣收窄
            pp,qq=on_surface((0,-.225,h+dz*s),d)
            pp,qq=np.asarray(pp,float),unit(np.asarray(qq,float))
            V.append(pp+qq*out)
            N.append(unit(qq+np.array([0,0,1.])*np.sign(dz)*(abs(dz)>.02)*(.35 if out>0 else 1.2)))
    k=len(rows)
    F=[[i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+j+1,i*k+j+1] for i in range(n) for j in range(k-1)]
    def cloth(ctx,col):
        x,y,z=ctx.pos.T
        t=z-(.440+.50*(y+.385)+.20*abs(x))
        col=mix(col,'#e08a22',aa_mask(t+.007,.003)[:,None])          # 折到下面的那一片深一点
        col=mix(col,'#8f5316',aa_mask(abs(t+.006)-.0024,.0014)[:,None])
        return mix(col,'#7a4517',aa_mask(.0215-abs(t),.002)[:,None])
    p=Part('ribbon',np.array(V),F,Skin('#f6ae35',cloth,shade=.4),n=np.array(N),
           uv=np.array([(i/n,j/(k-1)) for i in range(n) for j in range(k)],np.float32))
    ride_skin(p,body)
    p.line=.5
    m.add(p)


def medal(m):
    # 外沿两道滚边，中心五角星朝前隆起。
    star=np.array([(r*np.sin(a),r*np.cos(a)) for i,a in enumerate(np.arange(10)*np.pi/5)
                   for r in [.053 if i%2==0 else .0265]])
    rings=[(-.023,0),(-.018,.071),(-.01,.083),(.01,.083),(.019,.076),
           (.02,.067),(.015,.061),(.015,0)]
    def gild(ctx,col):
        x,y,z=ctx.pos.T
        r=np.hypot(x,z-MED[2])
        front=y<MED[1]-.004
        for h,tone in [(.081,'#bd731a'),(.074,'#ffe890'),(.0665,'#a56111'),(.0615,'#ffbe38')]:
            col=mix(col,tone,(aa_mask(r-h,.0018)*front)[:,None])
        d=_sd_poly2d(x.astype(np.float32),(z-MED[2]).astype(np.float32),star)
        return mix(col,'#94540f',(aa_mask(d-.0055,.0016)*front)[:,None])
    disk=lathe_part('medal',Skin('#ffca41',gild,shade=.3),rings,segs=22,bone='spine2')
    rot=np.array([[1,0,0],[0,0,1],[0,-1,0]])
    disk.v=np.asarray(disk.v)@rot+MED
    if disk.n is not None:
        disk.n=np.asarray(disk.n)@rot
    m.add(disk)
    # 五角星：中间高、边上低的十个斜面，一明一暗，不描边（描边壳会从盘面里戳出碎片）。
    c=np.array([0,MED[1]-.0285,MED[2]])
    tri,col=[],[]
    ring=np.array([(x,MED[1]-.0165,MED[2]+z) for x,z in star])
    back=np.array([(x,MED[1]-.0120,MED[2]+z) for x,z in star])
    V,F,tone=[],[],[]
    for i in range(10):
        j=(i+1)%10
        V+=[c,ring[j],ring[i]]
        F.append([3*i,3*i+1,3*i+2])
        mid=(ring[i]+ring[j])/2-c
        tone+=[unit(np.array([mid[0],mid[2]]))@unit(np.array([-.5,.8]))]*3
    b=len(V)
    V+=list(ring)+list(back)
    F+=[[b+i,b+(i+1)%10,b+10+(i+1)%10,b+10+i] for i in range(10)]
    def facet(ctx,cur):
        x,y,z=ctx.pos.T
        a=(np.arctan2(x,z-MED[2])/(np.pi/5))%10
        k=np.floor(a).astype(int)%10
        t=np.array(tone[::3])[k]
        cur=mix(cur,'#ffec9c',(np.clip(t,0,1)*.85)[:,None])
        cur=mix(cur,'#f3ac2c',(np.clip(-t,0,1)*.75)[:,None])
        d=_sd_poly2d(x.astype(np.float32),(z-MED[2]).astype(np.float32),star)
        return mix(cur,'#fff0ac',(aa_mask(abs(d+.0028)-.0014,.001)*.8)[:,None])
    s=Part('star',np.array(V),F,Skin('#ffd24a',facet,shade=0.),bone='spine2',sharp=20)
    s.line=0.
    m.add(s)
    buckle=_tube_mesh([(0,MED[1]+.005,MED[2]+.068),(0,MED[1]-.012,MED[2]+.094),(0,MED[1]+.002,MED[2]+.122),(0,MED[1]+.028,MED[2]+.126)],
                       .0145,segs=7,samples=7,round_cap=0)
    m.add(_wrap_part('buckle',*buckle,Skin('#ffca43',gradient('#c9801f',axis=(1,0,0),lo=.002,hi=.013,alpha=.7)),bone='spine2',line=.45))


def build():
    m=cub_rig('medalcub',[TAIL[0],TAIL[2],TAIL[-1]])
    body=cub_body(m,COAT,MILK,BAND,INK,1215,sock=True,
                  rump=[((.198,.318),(.322,.392),.031),((.228,.238),(.335,.284),.024)])
    ribbon(m,body)
    head=cub_head(m,COAT,MILK,BAND,INK,True)
    nose(m,'#6a4238','#a97f72',at=(0,-.505,.660),r=(.044,.032,.024))
    bead(m,'#35201c','#6d5953',hl=(.0,.38,.30,.25))
    m.add(face_draw(head,(0,-.55,.612),[
        ('fill',[(-.066,.000),(-.030,-.004),(0,.008),(.030,-.004),(.066,.000),(.046,-.036),(0,-.052),(-.046,-.036)],INK),
        ('fill',[(-.050,-.010),(-.026,-.012),(0,.000),(.026,-.012),(.050,-.010),(.036,-.032),(0,-.043),(-.036,-.032)],'#7c3a34'),
        ('fill',[(-.041,-.026),(-.012,-.020),(.018,-.021),(.036,-.029),(.022,-.038),(0,-.043),(-.025,-.038)],'#ee9790'),
        ('line',[(-.096,.026),(-.086,.010),(-.062,-.003),(-.030,-.004),(0,.010),(.030,-.004),
                 (.062,-.003),(.086,.010),(.096,.026)],.0095,INK),
        ('line',[(0,.008),(0,.034)],.006,INK)],n=10))
    # 头顶一撮毛：四绺从头皮上长出来、都往一边倒，根部借头的明暗，不像扣上去的小王冠。
    t=Clay(k=.012)
    for i,(p,q,e,r) in enumerate([((-.004,-.300,.912),(.002,-.280,.970),(.040,-.240,1.018),.047),
                                  ((.040,-.290,.912),(.062,-.280,.948),(.100,-.254,.974),.040),
                                  ((.004,-.350,.900),(.012,-.372,.936),(.044,-.392,.958),.036),
                                  ((-.048,-.295,.908),(-.050,-.285,.950),(-.026,-.262,.990),.038)]):
        lock(t,[p,q,e],r,bone='head',name=f'tuft{i}',tip=.004,k=.020)
    m.add(melt(t.build('tuft',Skin(BAND),tris=132,voxel=.006,face=False),head,reach=.036,until=.9))
    mesh=_tube_mesh(TAIL,[.044,.040,.037,.037,.040,.044,.046],segs=9,samples=17,round_cap=.88)
    m.add(_wrap_part('tail',*mesh,Skin(COAT,stripes(BAND,count=2,width=.34,u0=.12,u1=.66),
          tip(BAND,start=.80,soft=.005)),bones=['tail1','tail2']))
    medal(m)
    def chin(cw):
        # 晕倒时下巴往外抬十来度，别把带扣和奖牌吞进嘴里。
        if cw.name=='faint':
            for f in range(1,cw.span+2):
                k=np.interp((f-1)/cw.span,[0,.3,.6,1],[0,.3,1,1])
                add_turn(cw,'head',f,(1,0,0),-13*k)
                rec=cw._slot('root',f)
                rec['l']=tuple(np.array(rec['l'])+cw.info.local_vec('root',(0,0,.0032*k)))      # 躺下时贴地但不穿地
    return cub_motion(tex_dense(m,{'head':1.28,'ear*':.83,'medal':1.5,'star':1.6,'tuft':.7,'nose':1.2,'ribbon':1.9}),chin)
