# 比胖瘦：把每只的「原画 | 同角度」两格抠出外形，按身高对齐，比面积、下面三成（腿）的面积、外形重合多少
import sys,glob,os,json
import numpy as np
from PIL import Image,ImageDraw
from multiprocessing import Pool
D='C:/Claude/wt/cx-mon/art/mon4/'; BG=np.array([159,201,138])
def mask(im):
    a=np.asarray(im.convert('RGB')).astype(int); near=(np.abs(a-BG).sum(2)<48)
    m=Image.fromarray((near*255).astype('uint8')).convert('L'); m=m.crop((3,3,m.width-3,m.height-3)); w,h=m.size
    for x in range(0,w,6):
        for y in (0,h-1):
            if m.getpixel((x,y))==255: ImageDraw.floodfill(m,(x,y),128)
    for y in range(0,h,6):
        for x in (0,w-1):
            if m.getpixel((x,y))==255: ImageDraw.floodfill(m,(x,y),128)
    k=np.asarray(m)!=128; ys,xs=np.where(k)
    if len(ys)<400: return None
    # 去掉边上的碎点：行列里不到 2 个点的不算
    r=np.where(k.sum(1)>2)[0]; c=np.where(k.sum(0)>2)[0]; k=k[r[0]:r[-1]+1,c[0]:c[-1]+1]
    s=200/k.shape[0]; return np.asarray(Image.fromarray((k*255).astype('uint8')).resize((max(4,int(k.shape[1]*s)),200)))>127
def one(f):
    id=os.path.basename(f)[:-10]
    try:
        im=Image.open(f); H=im.height; top=int(H*.105); W=im.width/7
        A,B=[mask(im.crop((int(W*i)+3,top+4,int(W*(i+1))-9,H-3))) for i in (0,1)]
        if A is None or B is None: return None
        w=max(A.shape[1],B.shape[1])+80; pa=np.zeros((200,w),bool); x=(w-A.shape[1])//2; pa[:,x:x+A.shape[1]]=A; best=0
        for d in range(0,w-B.shape[1]+1,2):
            pb=np.zeros((200,w),bool); pb[:,d:d+B.shape[1]]=B; best=max(best,(pa&pb).sum()/(pa|pb).sum())
        return dict(id=id,fat=round(B.sum()/A.sum(),2),leg=round(B[140:].sum()/max(1,A[140:].sum()),2),wide=round(B.shape[1]/A.shape[1],2),iou=round(float(best),2))
    except Exception as e: return dict(id=id,err=str(e)[:60])
if __name__=='__main__':
    fs=sorted(glob.glob(D+'*_pilot.jpg')) if len(sys.argv)<2 else [D+i+'_pilot.jpg' for i in sys.argv[1:]]
    with Pool(6) as p: R=[r for r in p.map(one,fs) if r]
    json.dump(R,open(D+'_fat.json','w'),indent=0); ok=[r for r in R if 'err' not in r]
    print(len(fs),len(ok),[r for r in R if 'err' in r][:3]); print('中位',np.median([r['fat'] for r in ok]),np.median([r['leg'] for r in ok]),np.median([r['iou'] for r in ok]))
    for r in ok:
        if r['id'] in('anchorhound','seawolf','wishstar','shyshell','bricklet','autumndeer'): print(r)
    print('胖的',[(r['id'],r['fat'],r['leg'],r['iou']) for r in sorted(ok,key=lambda r:-max(r['fat'],r['leg']*.9))][:45])
    print('最不像',[(r['id'],r['iou'],r['fat']) for r in sorted(ok,key=lambda r:r['iou'])][:30])
