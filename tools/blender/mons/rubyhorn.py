# 红宝角：阳光色趾甲与圆斑，橙红独角、深红晶簇
from mons.crystalhorn import build_family, forehead, CLUSTER

RUBY = dict(coat='#dc433b', shade='#a52a3c', pale='#ffd8cb', inner='#ac3131', ink='#671d24',
            dot='#ffd35b', toe='#ffe3a0', iris='#af3b28', gem=('#f25363', '#ffada2', '#981a39'))


def flame(m, p):
    forehead(m, ('#f94729', '#ffcd70', '#ad1e28'), .467)


def build():
    return build_family('rubyhorn', RUBY, flame, CLUSTER)
