# 冰原兔，背上左右各一簇蓝晶，长晶向外倾，脊柱中间留空
from kit import *
from mons.snowbun import rabbit


def build():
    m = rabbit(ice=True)
    crystals = []
    for i,(x,y,z,axis,h,r) in enumerate([
        (.118,.063,.46,(.28,.09,1),.218,.059),
        (.124,.151,.453,(.33,.53,1),.287,.081),
        (.145,.226,.447,(.44,.89,.84),.169,.053),
        (.18,.102,.422,(.72,.14,1),.16,.052),
        (.182,.192,.416,(.8,.64,.44),.119,.043),
        (.181,.027,.405,(.74,.12,.91),.087,.032)]):
        crystals.append(prism_pts((x,y,z),axis,h,r,sides=5,tip=.34,roll=i*21,seed=i+7,bury=.048))
    m.add(flat_part('ice.L',crystals,'#b3def6',hi='#f8ffff',lo='#709bc0',bone='body',
                    amt=(.86,.67),sharp=17),both=True)
    return m
