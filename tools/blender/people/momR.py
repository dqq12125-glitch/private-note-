# 妈妈 R。偏分黑长发，胸前两绺细尖，后发向腰后聚拢。宽圆领短袖、圆角腰带尾、浅口鞋。
import numpy as np
from kit.base import rgb, smoothstep, F32
from people.momB import figure, portrait, skirt, bodice, sleeves, feet, finish, HAIR, DARK


def hair(g):
    c,cx,R = g.c,g.cx,g.R
    W = [(44,10,10,12),(46,21,24,24),(51,34,37,35),(59,45,50,46),
         (68,54,60,54),(80,61,68,62),(94,66,74,67),(110,68,76,71),
         (130,69,73,74),(152,71,67,76),(177,74,62,78),(197,77,58,81),
         (217,80,55,86),(239,85,52,90),(263,91,55,99),(291,97,57,110),
         (324,102,54,118),(352,102,50,118),(380,99,45,106),(401,93,44,96),
         (416,84,43,92),(428,74,42,88)]
    # 过肩后把两侧发束往后送，手臂前摆时不带走后发。
    W = [(y,w,f,b,np.interp(y,[165,210,245,320,402],[0,-8,-32,-32,-28]),
          2,min(w,62),0) for y,w,f,b in W]
    front = [(-93,149),(-83,143),(-70,141),(-57,137),(-45,127),(-34,119),
             (-22,113),(-11,105),(0,95),(9,85),(16,79),(20,91),(26,104),
             (34,115),(43,125),(54,135),(67,140),(82,142),(93,149)]
    back = [(99,157),(102,190),(105,236),(106,293),(109,428,1),(113,356),
            (121,399,2),(128,362),(137,419,2),(147,370),(156,413,2),(165,385)]
    h,e = portrait(c,True,W,front+back+[(180,425,2)]+[(-a,y,*o) for a,y,*o in back[::-1]])
    # 发梢有弧度，底下补向前的内层。头部以下用上身高清图取发色。
    old=h.ring
    def wave(y,a,T=None,off=0):
        k=smoothstep(181,396,y) if T is None else 0
        return old(y,a,T,off+k*3*np.cos(np.radians(a)*17))
    h.ring=wave
    def fall(lip):
        mat=h.mat(lip)
        cloth=g.F.pic(HAIR,DARK,views='B',parts=('hair_top',),tol=.13,edge=2)
        def shade(ctx,cur):
            x,d,y=R.art(ctx.pos)
            tint=np.tile(rgb(HAIR),(len(x),1))
            for layer in cloth.layers:
                tint=layer(ctx,tint)
            t=smoothstep(183,219,y)[:,None]
            return (cur+(tint-cur)*t).astype(F32)
        mat.layers.append(shade)
        return mat
    h.mass(e,crown=(7,-3),rows=33,low=8,t=7,skin=fall,wall=(129,c.flat(DARK)),clear=(('face',),1.6))
    # 前发单独用椭圆截面，分成两尖，发尾逐渐转到衣服前面。
    section=[(89,49,25,5,9),(103,50,25,8,12),(118,51,28,8,15),(140,51,30,7.6,15),
             (161,50,31,8,15),(191,50,32,8,14),(211,50,35,8,13),
             (230,51,39,9,11),(249,49,44,8,10),(266,45,51,7,9),
             (281,42,57,5,6),(292,37,61,3.2,4),(302,30,65,.5,.8)]
    a=np.linspace(0,2*np.pi,18,endpoint=False)
    def ring(t):
        y,x,d,w,r=t
        return np.stack([cx+x+w*np.sin(a),d+r*np.cos(a),y+0*a],1)
    def light(ctx,cur):
        x,d,y=R.art(ctx.pos)
        b=np.abs(x-cx)-np.interp(y,*np.array([(p[0],p[1]) for p in section]).T)
        gloss=np.exp(-((y-209-b*1.4)/13)**2)*np.exp(-((b+1)/3)**2)
        k=smoothstep(3,8,b)*.44
        return (cur+(rgb(DARK)-cur)*k[:,None]+gloss[:,None]*.115).astype(F32)
    mat=c.flat(HAIR,light,shade=.14)
    g.F.add(R.loft('temple',[ring(p) for p in section],mat,cap0=True,cap1=True,line=.37),
            'head',both=True)
    tip=[(232,53,37,5,7),(254,54,42,5,8),(272,53,49,4,6),(285,50,54,2.5,4),(295,45,58,.4,.7)]
    g.F.add(R.loft('temple_tip',[ring(p) for p in tip],mat,cap0=True,cap1=True,line=.3),
            'head',both=True)


def bow(g):
    # 同色布结压在后腰。垂带比两侧结环更贴近裙面。
    c,R,cx=g.c,g.R,g.cx
    def depth(x,y):
        return -np.interp(y,[401,415,440,466,491,531],[54,56,65,75,81,89])
    c.pillow('bow_tail',g.q([(513,408),(524,413),(534,463),(543,519),(526,532),
             (522,471)]),depth,2.2,c.flat('#b94a40',R.band('y',411,454,'#87332c',soft=12)),
             rnd=3,grid=7,both=True,mode='coat',line=.4)
    fold=R.line('B',g.q([(518,415),(525,428),(536,452)]),'#752b27',1.3,both=True)
    c.pillow('bow_loop',g.q([(513,405),(523,404),(540,423),(553,454),(536,465),
             (530,465),(520,438)]),lambda x,y:depth(x,y)-7,5.6,c.flat('#bc5146',fold),
             rnd=6,grid=5,both=True,mode='coat',line=.43)
    g.T.blob('bow_knot',(cx,-57,409),(10,9,11),c.flat('#a94037'),'coat',n=16,line=.44)


def build():
    g=figure(True)
    skirt(g,True)
    bodice(g,True)
    sleeves(g,True)
    feet(g,True)
    bow(g)
    hair(g)
    return finish(g)

