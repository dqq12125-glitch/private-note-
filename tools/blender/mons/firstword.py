# 万语龙。沿用星辰龙的四足、翼腕与回声龙的分段尾骨和两面共图。
# blender -b --factory-startup --python tools/blender/make.py -- firstword
# 然后以指定的 Python 执行 tools/blender/mons/_firstword.py，拆分八段光环。
from kit import Mon, clip_tweak, catmull
from kit.anim import _ClipWriter
from mons._firstword import *
from math import sin,cos,pi,radians

# 腹线、背线和半宽分别从侧面与正面读取。颈段从下颌后起，过胸骨后转为横截面。
TRUNK=A([
 (394,242,420,258,10),(398,228,426,251,12.5),(405,219,432,236,11.7),
 (407,208,433,217,11.3),(402,195,428,201,11.2),(392,181,418,188,11.7),
 (384,169,409,178,12.2),(380,155,411,170,13.4),(380,141,428,165,19.8),
 (382,121,444,162,26.2),(387,103,454,155,29),(398,90,461,149,30),
 (414,81,467,143,29),(432,75,473,139,27),(450,77,478,137,24),
 (463,81,485,135,21),(478,85,491,134,19),(490,84,498,134,20),
 (502,78,507,136,23),(514,76,517,134,24),(525,79,527,129,22),
 (537,82,537,121,19),(550,82,550,115,16),(567,79,567,107,14),
 (586,75,586,99,12),(605,73,605,92,10),(624,71,624,87,8.6),
 (642,71,642,85,7.3),(658,72,658,84,6),(672,74,672,83,4.6),
 (683,76,683,81,2.5),(690,78,690,79,.7)])
HALO=(0,470,277)
# 悬停时各处在动作上再多转几度（绕世界轴，度）。照正式设计图的剪影一处处对出来的：颈往左靠，彗尾多卷一点，六翼各让一点。
HOVER={'neck':(-2,-6,0),'tail1':(-2,0,0),'tail3':(-8,0,-13),'tail4':(3,0,-15),'tail5':(-16,0,-12),
       'wing.L':(0,0,2),'wing.R':(0,0,-7),'wing.midL':(0,2,0),'wing.midR':(0,-2,0),'wing.lowL':(0,3,6),'wing.lowR':(0,-3,9)}
FOLD=(54.,52.5,25.)
LIFT=(3.224,4.,-6.)
BANK=(-25.,-10.,-8.)
# 末排收拢时，翼膜和臂骨一起缩进，展翼时恢复完整长度。
TUCK=(1.,1.,.64)
CHEST=(0,374.6,118.5)
def corew(i):
    if i<3: return mixw('head','neck',[.93,.6,.17][i])
    if i<9: return mixw('neck','spine2',[0,0,.10,.32,.68,.96][i-3])
    if i<18: return mixw('spine2','body',min(1,max(0,(i-12)/5)))
    if i<20: return 'body'
    j=min(4,(i-20)//2)
    return mixw('body' if j==0 else 'tail'+str(j),'tail'+str(j+1),1 if i>28 else (.6 if i==28 else .33 if i%2==0 else .83))

def trunk(o):
    o.bone('body',None,(0,506,108),(0,466,113))
    o.bone('spine2','body',(0,466,113),(0,412,146))
    o.bone('neck','spine2',(0,409,154),(0,418,225))
    o.bone('head','neck',(0,417,227),(0,367,222))
    o.bone('jaw','head',(0,399,228),(0,363,213))
    o.bone('halo','spine2',HALO,(0,469,310))
    o.bone('prop.cast','spine2',CHEST,(0,348,119))
    for j,i in enumerate([20,22,24,26,28]):
        def at(k):
            y,z,a,b,_=TRUNK[k]
            return (0,(y+a)/2,(z+b)/2)
        o.bone('tail'+str(j+1),'body' if not j else 'tail'+str(j),at(i),at(i+2))
    v,f,uv,w=[],[],[],[]
    for i,(y,z,b,h,r) in enumerate(TRUNK):
        # 横切面等分；从腹部沿左侧走向背部。
        row=[]
        for j in range(16):
            a=pi*j/8
            t=.5-.5*cos(a)
            row.append(len(v))
            v.append((sin(a)*r,y+(b-y)*t,z+(h-z)*t))
            uv.append((i/(len(TRUNK)-1),min(j,16-j)/8))
            w.append(corew(i))
        if i: join(f,row,last)
        else: f.extend([(0,j,j+1) for j in range(1,15)])
        last=row
    # 在焰心里封尾。封口用中心点，避免压缩后边缘细长三角翻转。
    tip=len(v)
    v.append((0,691,78.5))
    uv.append((1,.5))
    w.append('tail5')
    f.extend([(tip,last[(j+1)%16],last[j]) for j in range(16)])
    o.put('sky',v,f,uv,w,.55,.62)
    # 颈甲和尾甲共用皮肤截面的插值权重，突起的脊棱朝后搭在下一节上。
    src=np.column_stack((np.zeros(len(TRUNK)),TRUNK[:,2:4]))
    for i in range(1,27):
        p=src[i]
        t=U(src[i+1]-src[i-1])
        d=np.cross(X,t)
        # 前翼关节外露，肩颈交界的两节甲向脊线收窄，给翼臂留转动空间。
        r=TRUNK[i,-1]*({6:.68,7:.46,8:.56}.get(i,.87 if i<9 else .61))
        a=np.linalg.norm(src[i]-src[i-1])*.50
        b=np.linalg.norm(src[i+1]-src[i])*.71
        rim=[p+X*x*r+t*y+d*z for x,y,z in [(0,-a,1),(.92,-a*.60,-2),(1,b*.80,-2),(0,b*(1.48 if i<20 else 1.22),3 if i<9 else np.interp(i,[9,17,20,21.5,26],[8.5,9,13.5,17.5,11.5])),(-1,b*.80,-2),(-.92,-a*.60,-2)]]
        def weigh(q):
            k=i+(1 if (q-p)@t>0 else -1)
            amt=np.clip(abs((q-p)@t)/np.linalg.norm(src[k]-p),0,1)
            weights={}
            for u,c in [(i,1-amt),(k,amt)]:
                pair=corew(u)
                for key,val in ({pair:1} if isinstance(pair,str) else pair).items():
                    weights[key]=weights.get(key,0)+c*val
            return weights
        if i<=6:
            rows=[]
            for off,lift in [(-.60,1.1),(-.36,2.6),(.49,3.2),(.71,2.3)]:
                row=[]
                for ang in [-101,-61,0,61,101]:
                    u=radians(ang)
                    frac=off+.34*cos(u)
                    z0=i+(1 if frac>0 else -1)
                    y,z,b,h,rr=TRUNK[i]*(1-abs(frac))+TRUNK[z0]*abs(frac)
                    mid=A([0,(y+b)*.5,(z+h)*.5])
                    q=mid+A((0,b-y,h-z))*.5*cos(u)
                    q+=X*(rr+lift+1.1)*sin(u)+d*lift*max(0,cos(u))
                    row.append(q)
                rows.append(row)
            shell(o,rows,d,weigh,depth=3.4)
        else:
            plate(o,rim,d,weigh,2,4 if i<9 else 4.2,'scale',center=p+d*1.2)
        if i<=5:
            tube(o,'ice',[p-d*2.4-t*1.6,p+d*9+t*3,p+d*(17-i*.85)+t*11],[4.2,3.3,0],corew(i),5,.47,cap=(0,1))
    # 彗尾：主焰从尾尖鼓起，往上回卷成细细一缕。短焰贴着焰身前后错开，各自朝外翻。
    for k,(path,r) in enumerate([
        ([(0,650,78),(0,667,78.5),(0,684,80),(0,700,84),(0,712,92),(0,719,103),(0,720,117),(0,713,131),(0,699,142)],[3.2,4.9,7.4,7.2,5.4,4.0,2.9,1.8,0]),
        ([(0,662,75),(0,676,70),(0,688,67),(0,699,68),(0,707,72)],[3.2,4.4,3.2,1.6,0]),
        ([(0,683,76),(1,698,74),(1,712,77),(1,722,85),(1,727,95)],[3.6,4.8,3.4,1.7,0]),
        ([(0,664,79),(-1,674,86),(-1,682,96),(-1,685,107),(-1,683,117)],[2.6,4.3,3.0,1.5,0]),
        ([(3,668,79),(6,682,82),(6.5,695,89),(5.5,704,99),(4,708,110)],[3.2,4.4,3.0,1.5,0]),
        ([(-3,674,78),(-6,688,79),(-6.5,702,85),(-5.5,712,95),(-4,717,106)],[3.2,4.4,3.0,1.5,0]),
        ([(1,700,86),(2,716,88),(2,728,96),(2,733,108)],[3.4,3.6,1.8,0]),
        ([(-1,686,84),(-3,695,94),(-3,700,106),(-2,699,119)],[3.0,3.4,1.8,0])]):
        # 焰根跟着尾尖弯，不整块绑在末节骨上，卷尾时外侧就不会顶出一个平角
        tube(o,'fire',path,r,lambda i,q:mixw('tail4','tail5',np.clip((q[1]-652)/26,0,1)),4 if k else 7,.36,0.,.62,up=Z,cap=(0,1),
             uvfn=lambda i,a,q:(i/(len(path)-1),.5+.495*cos(a)))

def halo(o):
    for j in range(8):
        v,f,uv=[],[],[]
        for i,t in enumerate(np.linspace(.058,pi/4-.058,5)):
            a=t+j*pi/4
            d=X*cos(a)+Z*sin(a)
            row=[]
            for r,y in [(44,-2.5),(46,-4),(51,-4),(53,-2.5),(53,3.6),(44,3.6)]:
                row.append(len(v))
                v.append(A(HALO)+d*r+Y*y)
                uv.append((i/4,(r-44)/9))
            if i: join(f,last,row)
            else: f.extend([(0,k+1,k) for k in range(1,5)])
            last=row
        f.extend([(last[0],last[k],last[k+1]) for k in range(1,5)])
        o.put('ring',v,f,uv,'halo',.75,.44,'ring_atlas')

def gem(o,c,axis,r,h,bone,beam=False):
    p=A(c)
    d=U(axis)
    x=U(np.cross(Z,d))
    up=U(np.cross(d,x))
    box=[x*r,up*h,-x*r,-up*h]
    if not beam:
        plate(o,[p+q*1.26-d*1.3 for q in box],d,bone,2,.72,'scale',.42)
    plate(o,[p+q for q in box],d,bone,2,r*.49,'ice',.84 if not beam else 1,line=.21,back=beam)

def breast(o):
    # 甲片按身体的截面和角度采样，末端转入腋下。后片的上沿压进前片下方。
    def arc(k,theta,height):
        i=int(k)
        frac=k-i
        y,z,by,bz,r=TRUNK[i]*(1-frac)+TRUNK[i+1]*frac
        t=.5-.5*cos(theta)
        pos=A((r*sin(theta),y+t*(by-y),z+t*(bz-z)))
        n=U((sin(theta)*1.23,-cos(theta),-cos(theta)*min(2.4,max(0.,k-9)*.55)))
        return pos+height*n
    for j,(start,stop) in reversed(list(enumerate([(8.14,10.19),(9.72,11.24),(10.72,12.17),(11.65,13.28)]))):
        rows=[]
        for l,(f,h) in enumerate([(0.,-.9),(.18,4.0 if j==1 else 2.7),(.86,4.9),(1.,3.6)]):
            row=[]
            for c in range(-3,4):
                a=abs(c)
                k=start*(1-f)+stop*f
                k+=([0,.43,.06,-.07][a] if j==0 else [0,-.17,-.20,-.03][a])*(1-f)
                k+=[0,-.35,-.39,-.08][a]*f
                ang=radians(([0,22,45,76] if j==0 else [0,20,38,54])[a]*np.sign(c))
                thick=(h+(2.6 if j==0 else 0))*[1,.91,.82 if j==0 else .7,.2][a]
                if a==3: thick=1.7 if j==0 else 1.1
                row.append(arc(k,ang,thick))
            rows.append(row)
        def uv(i,jj):
            return ([.019,.31,.63,.982][abs(i-3)],[.984,.788,.132,.014][jj])
        shell(o,rows,(0,-1,-j*.43),'spine2',kind='cuirass',depth=3.1,uv=uv)
    gem(o,(0,374.6,118.5),(0,-1,-.16),6.7,13.2,'spine2')
    gem(o,(0,379,118.5),(0,-1,-.16),3.4,6.7,'prop.cast',True)

def face(o):
    # 两颊夹出狭长的楔形吻，嘴缝绕到鼻尖。下颌单独绕耳前的关节动。
    def lip(i,a,q):
        return (i/7,.5-.49*sin(a))
    tube(o,'muzzle',[(0,357,222),(0,361,222),(0,370,224),(0,381,231),(0,392,236),(0,405,238),(0,417,237),(0,424,236)],
         [(2.6,3.3),(5.95,5.9),(8,7.2),(11,10),(15,13),(18,16),(15,14),(8,8)],'head',12,.39,.46,uvfn=lip)
    tube(o,'mouth',[(0,358,216.6),(0,370,218),(0,380,221.2),(0,386,224),(0,399,227)],
         [(3,1.7),(7.4,1.6),(9.3,1.9),(10.8,2.1),(11,3)],'head',8,.17,.63)
    tube(o,'chin',[(0,359,215),(0,365,213.5),(0,370,214),(0,376,217),(0,388,221.4),(0,401,225),(0,406,227)],
         [(3,1.6),(5.8,4.6),(7.4,3.7),(8.4,3.5),(11.5,4.25),(13,5),(9,3)],'jaw',10,.41,.5,
         uvfn=lambda i,a,q:(i/6,.5-.49*sin(a)))
    tube(o,'tongue',[(0,395,228.6),(0,384,225.2),(0,373,220.6),(0,363.5,218.4)],
         [(6.4,1.6),(6.,1.7),(4.7,1.5),0],'jaw',5,.34,.2)
    # 覆额鼻梁甲，中央嵌入竖向菱晶。
    p=[(0,358.6,223.8),(4.6,362.7,227.8),(7,374,236),(10,380,243),(16,392,249),
       (13,401,260),(6,395,254),(0,397,266)]
    plate(o,p+[(-x,y,z) for x,y,z in p[-2:0:-1]],(0,-.67,.74),'head',2.3,1.5,'scale',center=(0,383,245))
    gem(o,(0,382,249),(0,-.67,.74),3.9,7.4,'head')
    for s,k in [(1,'L'),(-1,'R')]:
        o.s=s
        axis=U((.86,-.49,.13))
        # 眼窝压暗，外眼角略高。眼珠收回眼窝可闭目。
        ec=A((13.4,385.2,235.4))
        long=U((.47,.89,.48))
        up=U(np.cross(axis,long))
        eye=[long*x+up*y for x,y in [(-10,-.09),(-4,2.04),(2,2.42),(10,.46),(4,-1.94),(-2,-2.14)]]
        plate(o,[ec+q*1.24+up*(q@up)*.6 for q in eye],axis,'head',2,.05,'orbit',.56,line=.12)
        o.bone('lid.'+k,'head',(s*12,385,235),(s*17,385,235))
        plate(o,[ec+q*.87+axis*1.25 for q in eye],axis,'lid.'+k,1.4,.63,'iris',1,line=0,name='eye.'+k)
        plate(o,[(7,369,231),(11,377,237),(16,389,241),(17,394,250),(16,400,260),
                 (19,401,242),(18,396,238)],axis,'head',2,1.1,'scale',center=(17.2,394,243))
        plate(o,[(11,379,227),(16.9,390,231.4),(18,396,239),(18,408,238),(17,400,230)],
              axis,'head',2,1.5,'scale',center=(16.4,395,232.2))
        tube(o,'ink',[(5.7,361,222),(6.9,364,224.7),(7,367.6,225.4)],[.54,1.16,0],'head',5,.12,.4)
        # 两枚短犬齿藏在唇线下。闭口露出一点尖，张口随上颌抬起。
        for x,y,z,h in [(7,369,220.1,3.62),(8.25,374,221.7,2.99)]:
            tube(o,'ice',[(x,y,z),(x+.55,y+.74,z-h)],[1.04,0],'head',5,.6,.26,cap=(0,1))
        tube(o,'ice',[(5.0,369.5,216.8),(5.2,369.2,220.2)],[.95,0],'jaw',5,.6,.26,cap=(0,1))
        for j,(path,r) in enumerate([
            ([(10,397,248),(14,403,258),(19,413,266),(22,428,275),(24,437,285),(25,445,304)],[6.4,7,5.8,4,2.4,0]),
            ([(6,398,253),(7,402,264),(9,412,273),(10,418,290)],[4,4,2.6,0]),
            ([(16,399,239),(21,407,246),(27,420,250),(33,431,263)],[4,5,3,0]),
            ([(15,400,234),(23,410,235),(31,424,241)],[3.7,3.1,0]),
            ([(14,397,229),(19,405,227),(25,415,229)],[3,2.4,0]),
            ([(12,394,224),(16,399,221),(21,407,222)],[2.5,1.9,0])]):
            path=A(path)
            if j>2: path[0]-=U(path[1]-path[0])*4   # 细鬃的根往头里多埋一截，后面看不到空心
            tube(o,'ice',path,r,'head',7 if j<3 else 5,.54,.53,cap=(0,1))
    o.s=1


def legs(o):
    for s,k in [(1,'l'),(-1,'r')]:
        o.s=s
        for front in [True,False]:
            suffix=('.f' if front else '.b')+k
            b,h,t='leg'+suffix,'leg.k'+suffix[1:],'toe'+suffix
            x=32 if front else 27
            y=425 if front else 518
            foot=422 if front else 536
            z=125 if front else 101
            mid=435 if front else 545
            m=72 if front else 47
            o.bone(b,'spine2' if front else 'body',(x*s,y,z),(s*x,mid,m))
            # 骨头本身不左右歪，两条腿的局部坐标就一样，对称的动作导出后只占一份
            o.bone(h,b,(x*s,mid,m),(x*s,foot,19))
            o.bone(t,h,(s*(x+3),foot,19),(s*(x+3),foot-25,6))
            if front:
                path=[(17,425,133),(28,425,122),(30,423,111),(30,423,96),(31,432,82),
                      (32,435,72),(34,432,61),(35,425,44),(35,422,30),(35,421,18)]
                r=[6,12.3,13.4,11,9.7,9,8.8,7.3,6.6,6.15]
            else:
                path=[(16,522,116),(21,521,106),(23,513,91),(26,509,75),(27,514,63),
                      (28,526,56),(28,543,48),(29,545,41),(30,540,29),(30,536,16)]
                r=[11,16.5,16,13.5,10.4,9.5,8,7.2,5.7,4.4]
            def wg(q):
                if q[2]<26: return mixw(h,t,(26-q[2])/13)
                return mixw(b,h,(m+12-q[2])/24 if front else (m+9-q[2])/14)
            tube(o,'legsky' if not front else 'hide',path,r,lambda i,q:wg(path[i]),9,.35 if not front else .24,
                 uvfn=None if front else lambda i,a,q:(i/9,.5+.49*cos(a)),cap=(0,1) if front else (1,1))
            if front:
                # 两层肩甲从锁骨绕过肩峰，前后缘收进上臂。晶体落在前外侧的脊线上。
                A1=U((.71,-.71,.08))
                for j in (1,0):
                    rows=[]
                    for t0,r0 in enumerate(([9,16,20,18] if not j else [15,18.8,19.2,16.9])):
                        row=[]
                        for a0 in range(-2,3):
                            a=abs(a0)
                            th=radians(-30+a0*64)
                            zz=([146,139,119,113] if not j else [126,120,110,104])[t0]
                            zz+=([-9,-6,3,6][t0])*a*(.64,.5)[j]
                            rad=r0*[1,.95,.62][a]
                            row.append(A((27.5+.06*(140-zz)+rad*cos(th),425+rad*sin(th),zz)))
                        rows.append(row)
                    shell(o,rows,A1,b,kind='cuirass',depth=3.2,core=lambda p:A((27.5+.06*(140-p[2]),425,p[2])),
                          uv=lambda i,l: ([.017,.26,.51,.77,.986][i],[.98,.79,.14,.016][l]))
                gem(o,(43.7,408.8,127.1),A1,7.3,10.9,b)
            else:
                plate(o,[(37,517,122),(42.5,536,106),(42.5,534,90),(41.5,520,77),(38.5,515,64),
                         (35,500,64),(37,493,84),(39.5,499,106)],(1,-.29,0),b,3,3,'cuirass',center=(46,512,93))
                # 后侧翻边接到尾根，内缘跟随髋关节，外缘随股骨抬起。
                plate(o,[(16,541,108),(27,538,118),(37,531,108),(39,534,90),(31,535,83),(22,541,95)],
                      (.35,1,.05),lambda q:mixw('body',b,(q[0]-16)/17),2.4,1.5,'scale')
                # 后胫和飞节露出一块向外翻的包边，转身也能读出腿的走向。
                plate(o,[(29,553,55),(36.5,549.5,46),(35.5,545.5,30),(30,542,20),
                         (24,544.5,28),(21.5,549.5,42)],(.14,1,-.40),h,2.7,1.8,'scale',center=(30,552,37))
                plate(o,[(37,500,70),(40,513,65),(36,516,53),(32,500,58)],(1,-.3,-.2),b,2,2,'scale')
            # 腕甲和胫甲随两端的权重过渡，脚跟在踝骨下单独放平。
            a=A(path[6])
            axis=U((.65,-1,0))
            side=U(np.cross(Z,axis))
            P=A(path[8])
            scale=1 if front else .76
            p=[a+axis*9+Z*12*scale,a+side*11*scale+axis*4+Z*4,a+side*10*scale-Z*7,
               P+side*8*scale+axis*3*scale-Z*3,P+axis*10.5-Z*7,P-side*8*scale+axis*3*scale-Z*3,a-side*11*scale+axis*4-Z*7]
            mid0=(a+P)/2+axis*12*scale
            if not front:
                # 后胫甲挂在飞节下面，不伸进上面那段腿里
                p=[A(q) for q in [(33.9,537.5,40),(37.2,546.7,38),(36.4,546,33),(36.5,541.2,27),(34.9,530.5,19.5),(25.7,534.2,27),(23.6,538,38)]]
                mid0=A((34.6,534.8,31))
            plate(o,p,axis,h,3,2.2,'scale',center=mid0)
            tube(o,'trim',[a+X*(5 if front else 2.5),a+X*9+Y*5,a+X*12+Y*11+Z*14],[4.2 if front else 3.2,3,0],h,5,cap=(0,1))
            root=A((x+3,foot,14))
            tube(o,'hide',[root+Z*5,root-Y*3-Z*2,root-Y*10-Z*6,root-Y*16-Z*7],
                 [(6.5,5.4),(8,7),(10,6.2),(7.6,3.6)],t,8)
            for i in (-1,0,1):
                p=root+X*(i*8)-Y*(22-abs(i)*3)-Z*8
                tube(o,'hide',[root-Y*6+X*i*4,p+Y*4+Z*.9,p-Y*2],[3.9,4.4,3.1],t,5,cap=(0,1))
                tube(o,'trim',[p+Y,p-Y*4.6+Z*.6,p-Y*12+X*i*2.5-Z*5.7],[3,2.65,0],t,4,.41,cap=(0,1))
    o.s=1

# 三排翼在张开坐标下分别放样。翼膜由相邻两指围成，端缘在指尖之间内收成弧。
WINGS=[
 ((16,431,164),(73,195),(112,257),[(333,323),(281,255),(217,193),(82,157),(17,157)]),
 ((19,468,150),(87,157),(145,183),[(332,117),(257,111),(169,103),(82,116),(20,141)]),
 ((12,534,119),(59,128),(110,130),[(225,48),(160,73),(106,85),(62,99),(14,107)])]

def wings(o):
    for s,k in [(1,'L'),(-1,'R')]:
        o.s=s
        for j,(root,elbow,wrist,ends) in enumerate(WINGS):
            b='wing.'+['','mid','low'][j]+k
            t='wing.'+['tip','midtip','lowtip'][j]+k
            base=A(root)
            if j==0:
                # 颈胸交界的肩脊，沿第一排翼根的内侧接入背肌。
                tube(o,'scale',[(9,421,151),(12,425,158),(16,431,164)],
                     [9,11,8.1],'spine2',6,.36,.43,up=Y,cap=(0,1),uvfn=lambda i,a,q:((.34,.72,.90)[i],.5+.34*sin(a)))
            if j==1:
                # 中翼根的圆顶肩甲：从脊椎旁起，把转轴整个罩住，翼臂从侧面伸出来，怎么转都不露口。底端跟随背部截面。
                def socket(i,q):
                    return mixw('body','spine2',(.68,1.,1.,1.)[i])
                tube(o,'cuirass',[(11.5,468,129),(19.5,468.5,147),(21.5,469.5,158),(22,470,166)],
                     [8.6,12.4,10.8,0],socket,8,.34,.43,up=Y,cap=(0,0),uvfn=lambda i,a,q:((.98,.62,.30,.06)[i],.41+.25*sin(a)))
            def point(pos):
                x,z=pos
                return A((x,base[1]+(.35 if j==2 else .07)*(x-base[0])-(.51,.30,.28)[j]*(z-base[2]),z))
            e,w=point(elbow),point(wrist)
            # 把站姿直接作为绑定姿态。所有翼骨、法线和顶点在同一坐标系下折回。
            a=radians(FOLD[j])
            mat=A([[cos(a),-sin(a),0],[sin(a),cos(a),0],[0,0,1]])
            la=radians(LIFT[j])
            mat=mat@A([[cos(la),0,-sin(la)],[0,1,0],[sin(la),0,cos(la)]])
            ra=radians(BANK[j])
            mat=mat@A([[1,0,0],[0,cos(ra),-sin(ra)],[0,sin(ra),cos(ra)]])
            def fold(v): return (v-base)@mat.T*TUCK[j]+base
            def flip(v): return fold(v)*[s,1,1]
            o.place=fold
            o.bone(b,'spine2' if j<2 else 'body',flip(base),flip(w))
            o.bone(t,b,flip(w),flip(point(ends[0])))
            def weights(q):
                return mixw(b,t,(q[0]-w[0]+10)/24)
            def wt(i,q): return weights(q)
            # 肩部饱满、肘部收紧、前臂有一段肌腹，沿上缘削出护臂，不环绕整条骨头。
            arm=[base,.55*base+.45*e+Z*(4-3*j),e,(e+w)*.5-X*3,w]
            fac=[1,.91,.70][j]
            nn=7 if j<2 else 5
            bend=arm if j==2 else catmull([base,arm[1],.12*arm[1]+.76*e+.12*arm[3]+X*1.5,arm[3],w],nn)
            tube(o,'hide',bend,(A([9.7,9.55,5.2,5.45,4.7]) if j==2 else A([9.7,10.4,8.6,5.8,5.6,5.5,4.7]))*fac,wt,6 if j==2 else 8,.35,.43,1.09,up=Y,
                 uvfn=lambda i,a,q:(i/(len(bend)-1),.46+.46*sin(a)),cap=(j!=1,1))   # 中翼根埋在圆顶肩甲里，不用封
            d=U(w-e)
            upper=U(np.cross(U(e-base),Y))
            a=arm[0]+U(e-base)*2
            c=arm[1]+U(e-base)*4
            mid=.49*a+.51*c
            rim=[a+upper*fac*5.6-Y*fac*7.7,mid+upper*fac*5.6-Y*fac*9.7,
                 c+upper*fac*10.6-Y*fac*1.5,mid+upper*fac*11.2+Y*fac*5,a+upper*fac*7.4+Y*fac*6.6]
            plate(o,rim,upper,weights,2,1.35,'scale',.39,center=mid+upper*fac*10.4-Y*fac*3)
            if j<2:
                # 前臂朝前、朝里的一面贴一道细长的金甲，从肘后一直到腕爪根，展翼时正面看得见
                face=U(U(np.cross(d,Y))-Y)
                rim=np.cross(d,face)
                h=.5*(arm[3]+(e+w)*.5)
                plate(o,[e+d*7+face*fac*6.6,h+face*fac*3.6-rim*fac*5.6,w-d*1+face*fac*5.4,h+face*fac*3.6+rim*fac*5.6],
                      face,weights,2,1.3,'scale',.39,center=h+face*fac*6.7,back=False)
            tube(o,'trim',[w+d,w+d*8+upper*2,w+d*15+upper*10],[4.3*fac,2.9*fac,0],wt,5,.56,.39,up=Y,cap=(0,1))
            rays=[]
            for m,end in enumerate(ends):
                tip=point(end)
                if m==4:
                    ray=catmull([w,arm[3]-Z*2,e-Z*3,arm[1]-Z*9,tip],5)
                    if j==0:
                        # 贴着臂骨下沿走，过了肘再一段收到翼根，和端缘不会叠在一起
                        ray=A([w,point((95,230)),point((81,201)),point((66,182)),tip])
                else:
                    bend=U(np.cross(tip-w,Y))*[22,12,7,3][m]
                    ray=catmull([w,.5*(tip+w)+bend,tip],5)
                    radius=A([3.9,3.15,2.72,2.25,1.72])*fac*(1 if not m else .72)
                    tube(o,'hide',ray,radius,wt,4,.21,.39,up=Y,cap=(0,m==3))
                    if m<3:
                        tan=U(tip-ray[-2])
                        tube(o,'trim',[tip-tan*2,tip+tan*4,tip+tan*10-Z*6],[2*fac,1.68*fac,0],wt,5,.53,.29,cap=(0,1))
                    if not m:
                        d=U(ray[2]-ray[0])
                        up=U(np.cross(d,Y))
                        plate(o,[ray[0]+d*7,ray[1]+up*3.1*fac-Y*3*fac,ray[2]+up*2.5*fac,
                                 ray[1]+up*3.1*fac+Y*3*fac],up,weights,1.45,1.1,'trim',.44,
                                 center=ray[1]+up*3.2*fac)
                rays.append(ray)
            for m,(a,c) in enumerate(zip(rays,rays[1:])):
                # 两面共图的鼓膜，中部向后兜风。两面在指骨和弧边合拢。
                V,F,T=[],[],[]
                def skin(r,h):
                    q=a[0]*0+[np.interp(r*4,range(5),(a*(1-h)+c*h)[:,k]) for k in range(3)]
                    q-=U(q-w+1e-6)*min(31,np.linalg.norm(a[-1]-c[-1])*(.122 if m==3 else (.245 if m==0 else .27)))*sin(pi*h)*r**(8 if m==3 else 2.8)
                    return q+Y*fac*(3.6 if m==3 else 11)*sin(pi*h)*sin(pi*r)
                def thick(r,h):
                    # 贴身那一扇在翼根处侧过来，正反两面按膜面自己的朝向分开，不会穿到一起
                    if m<3: return Y
                    n=U(np.cross(skin(min(r+.1,1),h)-skin(max(r-.1,.02),h),skin(r,min(h+.1,1))-skin(r,max(h-.1,0))))
                    return n*(1 if turn[0] is None or n@turn[0]>=0 else -1)
                turn=[None]; turn[0]=thick(.25,.5); turn[0]=turn[0]*(1 if turn[0]@Y>0 else -1)
                for yside in [-1,1]:
                    last=[]
                    for i in range(5):
                        r=i/4
                        row=[]
                        # 最外一排分六段，端缘的弧才圆
                        steps=[.5] if not i else np.linspace(0,1,5 if i<4 else 7)
                        for h in steps:
                            q=skin(r,h) if i else a[0]*1.
                            if i: q+=thick(r,h)*fac*yside*(2.1*sin(pi*h)*sin(pi*r)+.64)
                            else: q+=Y*fac*yside*.64
                            row.append(len(V))
                            V.append(q)
                            T.append((r*(1-.36*h) if m==3 else r,h))
                        if i:
                            # 两排点数可以不同，按各自在扇面上的位置像拉链一样连起来
                            faces,b1,c1=[],0,0
                            while b1<len(last)-1 or c1<len(row)-1:
                                if b1==len(last)-1 or (c1<len(row)-1 and steps[c1+1]+steps[c1]<=prev[b1+1]+prev[b1]+1e-6):
                                    faces.append((last[b1],row[c1],row[c1+1])); c1+=1
                                else:
                                    faces.append((last[b1],row[c1],last[b1+1])); b1+=1
                            for tri in faces: F.append(tri if yside>0 else tri[::-1])
                        last,prev=row,steps
                # 整个周边封口，连翼尖的薄边也有厚度。
                side=len(V)//2
                rim=[0,1,6,11,*range(16,side),15,10,5]
                back={tuple(sorted((a,b))):(a,b) for tri in F[:len(F)//2] for a,b in zip(tri,tri[1:]+tri[:1])}
                for a1,b1 in zip(rim,rim[1:]+rim[:1]):
                    a1,b1=back[tuple(sorted((a1,b1)))]
                    F.extend([(b1,a1,a1+side),(a1+side,b1+side,b1)])
                o.put('aura',V,F,T,[weights(q) for q in V],.95,.11)
            o.place=None
    o.s=1


def smooth(t):
    a=max(0,min(t,1))
    return a*a*(3-2*a)

def actions(cw):
    # 清空通用飞行步态。附加动作也经过同一个写入器，只登记一遍。
    if cw.name=='happy':
        for n,span,loop in [('stand',60,1),('fly',32,1),('glide',48,1),('swim',48,1),
                            ('talk',60,1),('listen',60,1),('descend',90,0),('roar',60,0)]:
            _ClipWriter(cw.info,n,span,loop=bool(loop)).commit(tol_rot=.003)
    cw._data.clear()
    cw._exact_bones.clear()
    name=cw.name
    if name=='walk': cw.span=30
    if name=='run': cw.span=18
    if name=='faint': cw.span=53
    for f in range(1,cw.span+2):
        u=(f-1)/cw.span
        p=2*pi*u
        def move(b,x=0,y=0,z=0,shift=None,scale=None):
            cw.set(f,b,rot=[(tuple(d),radians(a)) for d,a in zip([X,Y,Z],[x,y,z]) if a]+more(b),
                   loc=A(shift)/D if shift is not None else None,scale=scale)
        def pulse(a,b,c,d):
            return smooth((u-a)/(b-a))*smooth((d-u)/(d-c))
        def more(b):
            return [(tuple(d),radians(a)) for d,a in zip([X,Y,Z],HOVER.get(b,(0,0,0))) if a] if name=='idle' else []
        air=drop=fold=rise=push=pitch=lean=nod=yaw=jaw=spin=charge=blink=0
        sweep,amp,flap,tail=49,0,0,0
        if name=='idle':
            air=1
            rise=64-8*cos(p)
            pitch=-18.65+1.7*sin(p)
            lean=15
            nod=5*cos(p-.4)+3
            yaw=-11+3*sin(p)
            spin=360*u
            sweep,amp,tail=-1,4,3.4
            blink=pulse(.68,.703,.714,.74)
        elif name in ('fly','glide','swim'):
            swim=name=='swim'
            air=1
            amp=17 if name=='fly' else 4 if swim else 0
            rise=80-amp*.49*cos(p)
            lean=22+4*sin(p)
            nod=-10-3*sin(p)
            yaw=5*sin(p) if swim else 0
            sweep=21 if swim else 0
            tail=4 if swim else 5
        elif name=='talk':
            jaw=17*(.5-.5*cos(p))
            nod=10+3*sin(p)
            yaw=4*sin(p-.4)
            blink=pulse(.72,.76,.78,.83)
            amp,tail=1.8,0
        elif name=='listen':
            lean=13
            nod=8+1.8*sin(p)
            amp,tail=1.6,0
            blink=pulse(.40,.44,.46,.51)
        elif name=='stand':
            nod=10+1.6*sin(p)
            amp,tail=2.4,4.5
            blink=pulse(.60,.64,.66,.71)
        elif name=='descend':
            air=1-smooth((u-.65)/.22)
            lift=pulse(.61,.74,.79,.97)
            rise=300*(1-smooth(u/.85))+9*lift
            pitch=-9*air
            nod=12*lift+10*smooth((u-.80)/.2)
            sweep=49*smooth((u-.76)/.24)
            amp,flap,tail=4*air,-4*lift,5*air
        elif name=='roar':
            a=pulse(.14,.43,.66,1)
            nod=-28*a+8*pulse(0,.12,.15,.29)
            jaw=35*a
            lean=-5*a
            amp=0
            tail=4
        elif name=='cast':
            charge=pulse(0,.53,.58,.91)
            air=pulse(0,.45,.6,1)
            rise=30*air
            spin=720*smooth(u)
            sweep-=45*air
            lean=8*charge
            nod=-22*pulse(.4,.6,.71,1)
            flap=8*charge
            amp=0
            move('prop.cast',shift=(0,-14*charge,0),scale=1+2.4*charge)
        elif name=='attack':
            a=pulse(.29,.54,.59,.95)
            pull=pulse(0,.27,.29,.48)
            air=pulse(0,.31,.56,1)
            pitch=11*a-11*pull
            lean=20*a-5*pull
            nod=13*a
            jaw=20*a
            rise=54*air
            push=19*pull-65*a
            sweep-=39*pull+19*a
            flap=-12*a
            amp=0
        elif name=='hit':
            a=pulse(0,.19,.23,1)
            push=29*a
            nod=-18*a
            blink=a
            lean=-4*a
            amp=0
        elif name=='faint':
            air=1-smooth(u/.67)
            rise=58*air+1.6*pulse(.47,.61,.76,.93)
            drop=smooth((u-.59)/.41)
            pitch=-8*air
            lean=34*drop
            nod=24*drop
            blink=smooth(u/.27)
            fold=smooth((u-.22)/.78)
            sweep=5+44*fold
            amp,tail=0,4*air
        elif name=='happy':
            a=sin(pi*u)**2
            rise=51*a
            air=a
            nod=-12*a
            yaw=9*sin(p)*a
            amp=3*a
            sweep=49-36*a
            tail=6
        elif name in ('walk','run'):
            nod=3*sin(2*p)
            amp=0
            tail=2
        move('root',shift=(0,push,rise-44*drop+(1.22 if name in ('walk','run') else 0)))   # 走跑时抬 1.2，脚趾不陷进地面
        twist=-41 if name=='idle' else 0
        move('body',pitch,z=twist)
        if name=='idle': move('spine2',x=-4,z=8)
        if name in ('stand','talk','listen'):
            lean-=1.5*sin(p-.5)
        move('neck',lean)
        move('head',nod,z=yaw)
        move('jaw',jaw)
        move('halo',y=spin,z=-twist*.65,shift=(-81,0,-4) if name=='idle' else (0,-37*drop,-43*drop) if name=='faint' else (0,0,2.4*sin(p-1.2)) if name=='stand' else None,
             scale=1+.27*charge+(.72 if name=='idle' else .57)*air if name in ('idle','cast','descend') else 1)
        # 尾巴只在看得出来的动作里写，两三度的抖动不值一条通道
        for i in range(5 if name in ('fly','swim','idle') else 3 if name=='stand' else 2 if name in ('descend','glide') else 1 if name in ('roar','happy','talk','listen') else 0):
            move('tail'+str(i+1),x=([-4,6,11,24,38][i] if name=='idle' else max(0,i-1)*5-3)*air+tail*.23*sin(p-.74*i),z=tail*sin(p-.74*i)-([23,13,10,6,0][i] if name=='idle' else 0),
                 shift=(0,(0,0,24,25,23)[i],0) if name=='idle' and i>=2 else None,
                 scale=(.93,1.5,.93) if i==1 and name=='idle' else None)
        for s,k in [(1,'L'),(-1,'R')]:
            if name in ('talk','idle','hit','faint','stand','listen'): move('lid.'+k,shift=(-4.7*blink*s,0,-blink))
            for j in range(3):
                sw=sweep
                beat=flap+amp*sin(p-.82*j)-(10,2,-7)[j]*drop
                if name=='idle': beat+=s*((15.5,16.2,12.9)[j]+.45*cos(p))+(2.25,7.7,7.85)[j]
                if name=='roar':
                    a=pulse(.06+j*.093,.32+j*.093,.65,.99)
                    sw=49-49*a
                    beat=9*a
                # 先绕收拢后的翼面法向摆，再旋开。悬停时躯干转侧，六翼仍向前展示。
                axis=(-s*sin(radians(FOLD[j])),cos(radians(FOLD[j])),0.)
                sweep_angle=s*(sw*(FOLD[j] if sw>0 else (53,49,46)[j])/49-FOLD[j])-twist
                if name=='idle': sweep_angle-=(-17 if s==1 else -8) if j==2 else (6 if j==0 else 8)
                # 展收过程中让上翼先略抬再落位，给后面的翼腕让路。
                wave=beat+(max(0,sw/49)-1)*LIFT[j]
                if j==0: wave+=5*sin(pi*max(0,sw/49))
                # 前臂绕展向转动，收拢时翼面仍向前露出，张开时回到原始角度。
                ang,la=radians(FOLD[j]),radians(LIFT[j])
                span=(s*cos(ang)*cos(la),sin(ang)*cos(la),sin(la))
                turn=s*(max(0,sw/49)-1)*BANK[j]
                extend=1+(1/TUCK[j]-1)*(1-max(0,sw/49))
                cw.set(f,'wing.'+['','mid','low'][j]+k,scale=extend,rot=[(span,radians(turn)),(axis,radians(-s*wave)),(tuple(Z),radians(sweep_angle))]+more('wing.'+['','mid','low'][j]+k))
                if name=='fly':
                    cw.set(f,'wing.'+['tip','midtip','lowtip'][j]+k,rot=[(axis,radians(-s*amp*.32*sin(p-.82*j-.73)))])
            for i in range(2):
                suf=('b' if i else 'f')+k.lower()
                upper,lower,foot=0,0,0
                offset=0
                if name in ('walk','run'):
                    run=name=='run'
                    phase=(u+(.5 if s<0 else 0)+(.49 if i else 0))%1
                    duty=.42 if run else .59
                    a=min(1,phase/duty)
                    c=max(0,(phase-duty)/(1-duty))
                    reach=(32 if run else 18)*(2*a-1-2*smooth(c))
                    lift=(21 if run else 11)*sin(pi*c)**2
                    h=82 if i else 106
                    mid=54 if i else 53
                    dy=27 if i else 10
                    dy2=-9 if i else -13
                    lower=-(27 if run else 18)*sin(pi*c)**2
                    upper=math.degrees(math.asin(reach/h))-lower*.4
                    foot=-upper-lower
                    q,r=radians(upper),radians(-foot)
                    offset=lift-(dy*sin(q)+dy2*sin(r)+mid*(1-cos(q))+(h-mid)*(1-cos(r)))
                else:
                    upper=air*(((32 if name=='swim' else 42) if i else 26) if name in ('swim','fly','glide') else (((29 if s>0 else 46) if i else (14 if s>0 else 20)) if name=='idle' else (27 if i else 8 if name=='descend' else 0)))
                    lower=air*((-40 if s>0 else -44) if not i else (-8 if s>0 else -36)) if name=='idle' else 0
                    foot=air*(74 if not i else (83 if s>0 else 62)) if name in ('idle','fly') else 0
                    if name=='idle' and not i: foot=air*(62 if s>0 else 70)   # 悬停时手腕松开，爪子朝下垂，不端平
                    if name=='descend': foot=(52 if i else 44)*air*air   # 落下来的路上脚也垂着，快着地才放平
                    if name=='swim': foot=38*air
                    if drop:
                        upper=(44 if i else 46)*drop
                        lower=(-58 if i else -92)*drop
                        foot=-upper-lower
                        q,r=radians(upper),radians(-foot)
                        offset=44*drop-((27 if i else 10)*sin(q)+(-9 if i else -13)*sin(r)
                                        +(54 if i else 53)*(1-cos(q))+(28 if i else 53)*(1-cos(r)))
                move('leg.'+suf,upper,y=((-20 if s>0 else -5) if i else -2) if name=='idle' else 0,shift=(6,0,-7) if name=='idle' and i and s>0 else (0,0,offset+((1.25 if i else .95)*drop if name=='faint' else 0)))
                move('leg.k'+suf,lower)
                move('toe.'+suf,foot)

def build():
    m=Mon('firstword',gait='fly',idle_sec=4.,tex_size=1024,heaviness=1.15)
    o=Loom(m)
    for fn in (trunk,halo,face,legs,breast,wings): fn(o)
    return clip_tweak(o.finish(),actions)

