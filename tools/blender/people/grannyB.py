# 奶奶 B。正面没有眼镜，灰白短发在耳后蓬起，开衫无口袋。
import os
import numpy as np
from kit import facehd
from kit.cast import Cast
from kit.locks import Hair
from people.aunt import cardigan, finish, hair_map, soften_chin, jaw_back
from people.mom import lock
from people.granny import brow, _grey, jaw, soften
from people.scientist import G


def portrait(g):
    c = g.c
    restore = soften(c, band=207, y0=1440)
    try:
        c.face_hd(eyes=((766, 1262), (1294, 1262)), chin=2018, dx=26.3, s_eye=1232, s_chin=1918)
    finally:
        restore()
    jaw(c, [(7, 179), (11, 191), (20, 201), (35, 211), (48, 217), (58, 222)])
    soften_chin(c)
    c.egg(crown=46, hw=70, f=76, b=72, mid=127)
    # 耳朵在侧图被发梢遮住，耳廓按正脸的耳垂宽度单独围合。
    c.head()
    jaw_back(c)
    brow(c, top=72)
    for sign in (1,-1):
        g.T.blob('ear', (c.cx+sign*54, 9, 165), (11, 12, 19), c.flat('#efb79b'), 'head', n=16, line=.37)
        g.T.blob('concha', (c.cx+sign*57, 16, 164), (5, 5, 11), c.flat('#ce896f'), 'head', n=12, line=.24)
    W = [(44, 12, 19, 15), (50, 35, 38, 35), (61, 50, 63, 51), (78, 65, 79, 68),
         (100, 74, 85, 77), (122, 79, 82, 82), (139, 84, 75, 92), (157, 90, 73, 99),
         (172, 91, 67, 98), (187, 88, 53, 87), (200, 76, 41, 76), (209, 62, 36, 61),
         (216, 43, 30, 45), (220, 30, 24, 37)]
    h = Hair(c, W, light='#eae6e2', dark='#b2abb0', ink='#53494a')
    # 白发只在分区时压暗一次。分区后用同一套投影坐标取回原色，
    # 不让深发识别器对原白发重复取样，避免空选区。
    read = facehd._load
    facehd._load = lambda p: _grey(p, read, .5)
    try:
        hair_map(c, h, (486, 88), [(400, 194), (420, 351), (508, 329)], 213)
    finally:
        facehd._load = read
    hh = c.hh
    for view, suffix in zip('FSB', ('','_s','_b')):
        mask = hh.m[view] > .5
        if not mask.any():
            raise ValueError('白发取样为空 '+view)
        k = facehd.K
        y,x = np.indices(mask.shape, dtype=np.float32)
        x,y = hh.x0+(x+.5)/k, hh.y0+(y+.5)/k
        if view != 'F':
            mid,scale,start = getattr(c.art,'mid_'+view)
            x,y = (x-c.cx)*scale+mid, (y-c.art.top)*scale+start
        left,top,size = h.crop[view]
        im = facehd.down(read(os.path.join(facehd.DIR,c.id+'_h'+suffix+'.png'))[...,:3],2)
        scale = im.shape[0]/size
        tex = facehd.bil(im, ((x-left)*scale-.5).ravel(), ((y-top)*scale-.5).ravel())
        hh.im[view] = tex.reshape(*mask.shape,3)
        blank = (~mask).astype(np.float32)
        hh.f[view] = facehd.fill(hh.im[view],mask & (facehd.gauss(blank,k*1.1)<.05))
        hh.ink[view] = facehd.fill(hh.im[view],facehd.gauss(blank,k*.16)<.25)
    # 斜分的两片刘海，沿耳后向里扣，后脑几绺错开收尖。
    edge = [(-73,141),(-60,136),(-51,133),(-44,134,2),(-36,129),(-22,122),
            (-10,112),(-8,120,1),(4,111),(11,102),(17,88),(21,103),(30,118),
            (41,130),(56,139,3),(68,139),(77,146),(81,171),(87,194,2),
            (95,189),(101,201,2),(108,200),(117,210,2),(124,207),(132,214,2),
            (142,211),(150,215,0),(159,211),(170,216,1),(180,219)]
    edge += [(-a,y,*o) for a,y,*o in edge[-2:16:-1]]
    E = [('t' if o else 'v','A',a,y,*o) for a,y,*o in edge]
    h.under([(97,63,74,70),(124,69,75,74),(152,72,63,79),(175,72,52,79),
             (196,67,39,70),(212,50,33,50)], [('A',a,y) for a,y in
             [(51,131),(63,139),(73,152),(83,179),(96,192),(109,201),(133,209),(161,211)]])
    h.mass(E, crown=(-4, 1), rows=22, low=5, t=6, bulge=1.8, wall=(125,c.flat('#bdb5ba',shade=.16)))

    # 太阳穴顺着耳后卷回下颌，填满后发与脸颊间的暗缝。
    for s in (-1,1):
        def curl(name, path, width, depth, color):
            lock(c, name, [(c.cx+s*x,d,y) for x,d,y in path], width, depth, c.flat(color,shade=.2),
                 n=19, m=12, nrm=(.55,.86,0), ink=h.ink, line=.32)
        curl('inside', [(63,1,129),(65,-6,148),(66,-12,172),(60,-16,192),(49,-19,202),(34,-24,209)],
             34, 31, '#c2bdc0')
        curl('wave', [(63,23,119),(70,17,141),(77,13,159),(79,9,175),(75,1,190),(66,-12,200),(54,-23,204)],
             23, 20, '#e6e1df')
        curl('fringe', [(39,66,95),(48,62,109),(57,53,124),(66,43,134),(76,32,139)],
             12, 7, '#ece8e4')


def build():
    c = Cast('grannyB', tex=int(os.environ.get('ECHO_TEX', 2048)), side=510)
    c.skin('#ffdbc0', '#df9f83')
    c.body(chin=220.5, eye=149.8, hw=51, hd=8, sh=(609,-9,275), el=(643,-8,395),
           wr=(688,25,501), tip=(727,41,579), hip=(555,564), knee=(555,0,745),
           ankle=(551,-20,910), waist=445, crotch=580, nb=237, rarm=29, rleg=39, gait=.58)
    g = G(c)
    portrait(g)
    T = [(228,43,35,45,2), (239,65,41,53,2), (251,88,47,58,2),
         (268,101,53,64,2.1), (292,97,63,69,2.2), (325,93,80,69,2.25),
         (359,92,89,67,2.3), (385,91,88,63,2.3), (409,93,85,62,2.3),
         (431,98,88,71,2.3), (458,105,92,80,2.3), (484,110,94,84,2.3),
         (504,107,92,80,2.3), (519,110,92,81,2.3), (540,111,93,82,2.3)]
    cardigan(g, T, [(228,35), (260,44), (303,42), (352,34), (397,33), (450,37), (540,48)],
             ('#afcadb', '#829bb2', '#4a6176', '#f8f3e6', '#4d607a', '#31425c'), True)
    return finish(g)
