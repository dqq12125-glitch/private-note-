# 女运动员。额角留两绺短发，长马尾从后脑向画面右侧甩出。
import os
import numpy as np
from kit.base import rgb, F32, smoothstep
from kit.cast import Cast
from kit.fine import pch
from kit.locks import Hair
from people.scientist import G, clean
from people.athlete import band, shirt, arms, pants


def build():
    c = Cast('athleteF', tex=int(os.environ.get('ECHO_TEX', 2048)), side=548)
    c.skin('#ffd1af', '#d69074')
    c.body(chin=218, eye=156, hw=44, hd=0, sh=(591,-8,273), el=(627,-4,393),
           wr=(677,14,505), tip=(701,23,585), hip=(559,550), knee=(566,-4,716),
           ankle=(574,-25,914), waist=410, crotch=564, nb=238, rarm=21, rleg=41)
    g = G(c)
    head(g)
    shirt(g, True)
    arms(g, True)
    pants(g, True)
    clean(c, 'arm','hand','shirt','neck','sleeve','leg','pelvis','boot','band','hair','pony')
    return g.done()


def head(g):
    c = g.c
    c.face_hd(eyes=((474,1295),(938,1295)), chin=1895, dx=24.1, s_eye=934, s_chin=1450)
    c.ear_pts = [(x*.9,y*.9) for x,y in [(645,446),(615,419),(593,413),(571,421),
                 (558,446),(558,484),(572,516),(600,549),(632,558),(649,537)]]
    c.egg(crown=75, hw=52, f=57, b=56, mid=124)
    w = [(67,6,9,13),(70,21,24,32),(78,38,42,47),(92,49,55,59),
         (110,56,63,62),(126,56,65,62),(140,55,63,61),(155,52,61,55),
         (174,44,53,45),(186,36,48,34),(194,29,44,30),(201,23,40,23)]
    h = Hair(c,w,light='#6c493b',dark='#432b24',ink='#291a18')
    c.hair_hd((505,81), fit=False, nape=193, seeds={'B':(g.cx,92),'S':(g.cx,78)})
    band(g,h,True)
    edge = [('v','A',a,111-11*np.cos(np.radians(a))) for a in range(0,360,15)]
    h.mass(edge,rows=11,low=3,bulge=.4,t=4)
    for s in (-1,1):
        h.flick('temple',[(s*45,16,121),(s*48,21,153),(s*50,23,189),
                          (s*46,29,209),(s*40,32,221 if s<0 else 214)],17,18,root=.92,n=19)
        h.flick('fringe',[(s*7,40,91),(s*21,51,89),(s*36,52,105),(s*44,45,126),
                          (s*42,39,145)],20,17,root=.88,n=19)
    # 耳前发束靠脸的薄侧片。两边长度不同，和正面露出的耳垂错开。
    for s in (-1, 1):
        h.flick('temple_wisp', [(s*47,22,128),(s*46,32,153),
                (s*44,33,178),(s*47,28,192 if s<0 else 184)], 8,10,root=.8,
                skin=c.flat('#56392d'))
    pony(g)


def pony(g):
    c, F, R = g.c, g.F, g.R
    a = np.arange(32)*np.pi/16
    def tie(t,r):
        return np.stack([g.cx+5+r*np.sin(a), -43-t*.81+r*.59*np.cos(a),
                         78-t*.59-r*.81*np.cos(a)],1)
    F.add(R.loft('ponytie',[tie(t,r) for t,r in [(-9,18),(-6,21),(1,23),(6,22),(8,19)]],
                 c.flat('#ea8b51'),cap0=True,cap1=True,line=.37),'head')

    def lock(name, pts, col, width):
        # 沿发束传递截面坐标轴。发梢撇出去时保持圆润。
        q = np.array(pts,float)
        q[:,0] += g.cx
        length = np.r_[0,np.cumsum(np.linalg.norm(np.diff(q[:,:3],axis=0),axis=1))]
        q = pch(np.column_stack([length,q]),np.linspace(0,length[-1],len(q)*3))
        t = np.gradient(q[:,:3],axis=0)
        t /= np.linalg.norm(t,axis=1)[:,None]
        h = np.empty_like(t)
        axis = np.array([1.,0.,0.])
        for j, z in enumerate(t):
            axis = axis-z*(axis@z)
            axis /= np.linalg.norm(axis)
            h[j] = axis
        l = np.cross(t,h)
        a = np.arange(width)*2*np.pi/width
        rings = [p[:3]+p[3]*np.outer(np.sin(a),x)+p[4]*np.outer(np.cos(a),y)
                 for p,x,y in zip(q,h,l)]
        def streak(ctx,cur):
            u,v = ctx.uv.T
            k = np.sin(v*44+np.cos(u*9))*.07+np.cos(v*17)*.09
            k += smoothstep(.07,0,abs(u-.21+.027*np.cos(v*54)))*(.55 if name=='pony' else .16)
            k += smoothstep(.13,0,abs(u-.68+.044*np.cos(v*50)))*.28
            k += .08*np.sin(v*103+np.sin(11*u))
            k -= .24*smoothstep(.32,.73,u)
            return (cur*(1+k[:,None])).astype(F32)
        F.add(R.loft(name,rings,c.flat(col,streak,shade=.2),cap0=True,cap1=True,line=.39),'head')
    lock('pony',[(2,-36,80,14,15),(16,-63,70,24,19),(32,-88,69,29,24),
                 (45,-109,101,27,27),(53,-106,144,25,24),(76,-112,182,25,23),
                 (92,-119,221,19,21),(101,-118,246,12,15),(99,-113,265,5,7),
                 (90,-102,272,.45,.45)],'#644537',24)
    lock('pony_sweep',[(35,-97,94,12,13),(60,-108,129,13,13),(91,-133,153,8,8),
                       (113,-148,162,4,4),(128,-157,155,.6,.6)],'#734f40',12)
    lock('pony_loop',[(54,-100,145,14,12),(95,-107,171,12,11),(120,-112,205,7,7),
                      (124,-117,231,3,4),(110,-120,245,.6,1)],'#67463a',12)
    lock('pony_inside',[(52,-99,134,16,13),(60,-88,178,16,16),(61,-80,209,8,9),
                        (69,-78,227,4,5),(80,-79,240,.5,.7)],'#4f332b',14)
    lock('pony_ridge',[(15,-67,67,13,16),(16,-97,72,12,17),(28,-123,104,13,14),
                       (45,-125,150,11,12),(69,-134,184,9,10),(86,-138,214,6,6),
                       (97,-134,238,.6,.6)],'#704c3b',14)

