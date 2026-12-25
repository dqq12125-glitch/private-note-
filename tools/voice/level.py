# 剧情、对战的配音收成一样响、开头不空等：python -X utf8 tools/voice/level.py <目录> [--check] [--jobs=6] [--limit=n]
# 开头、结尾的静音按包（20 毫秒一包）切掉，不动声音本身；要变响、变轻的，解开、乘上去、重新压一遍（20 kbps，见 bake）。
# 音量别只写在文件头的 output gain 里（RFC 7845）：Chrome 认，苹果的内核（iPhone、Mac 的 WKWebView）不认，加的是 0 dB；iPhone 上 audio.volume 也不起作用（2026-12-25 Mac 上量的）。
# 做过的在注释里写着 ECHO_LEVEL=1，再跑一遍会跳过；录了新的（gen.py）以后跑一遍就行。
# 为什么（2026-12-25 量的）：英语那批每句前面空 0.38 秒、后面空 0.62 秒，-24.4 dB；中文那批 -18 dB；课文是 -21.7 dB。放在一起忽大忽小。
# 需要 numpy、soundfile（D:/Claude/tools/kokoro 那套就有）。
import io,os,struct,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np,soundfile as sf
TARGET=-21.7     # 和课文（qwen 录的那批）一样；只算有人声的部分
LEAD,TAIL=.10,.28   # 开头、结尾留多少秒；空得不多的不动
PEAK=-1.5        # 放大以后最高的地方不过这条线
MARK=b'ECHO_LEVEL=1'
KBPS=20          # 重新压的时候用：原来是 16，再压一遍多给一点
def _tab():
    T=[]
    for i in range(256):
        r=i<<24
        for _ in range(8): r=((r<<1)^0x04c11db7)&0xffffffff if r&0x80000000 else (r<<1)&0xffffffff
        T.append(r)
    return T
TAB=_tab()
def crc(b):
    c=0
    for x in b: c=((c<<8)&0xffffffff)^TAB[(c>>24)^x]
    return c
def packets(b):                       # Ogg → 一包一包
    i,cur,out,gran=0,b'',[],0
    while i<len(b):
        assert b[i:i+4]==b'OggS','不是 Ogg'; n=b[i+26]; seg=b[i+27:i+27+n]; p=i+27+n; g=struct.unpack('<q',b[i+6:i+14])[0]; gran=max(gran,g)
        for s in seg:
            cur+=b[p:p+s]; p+=s
            if s<255: out.append(cur); cur=b''
        i=p
    return out,gran
def page(pk,gran,serial,seq,flag):
    seg=b''.join(b'\xff'*(len(x)//255)+bytes([len(x)%255]) for x in pk); assert len(seg)<256
    h=b'OggS\0'+bytes([flag])+struct.pack('<qIII',gran,serial,seq,0)+bytes([len(seg)])+seg; body=b''.join(pk); c=crc(h+body); return h[:22]+struct.pack('<I',c)+h[26:]+body
def dur(p):                           # 这一包多长（48000 的几格）
    t=p[0]>>3; fr=(480,960,1920,2880)[t&3] if t<12 else (480,960)[t&1] if t<16 else (120,240,480,960)[t&3]; c=p[0]&3; return fr*(1 if c==0 else 2 if c<3 else p[1]&63)
def measure(raw):
    w,sr=sf.read(io.BytesIO(raw),dtype='float32'); w=w if w.ndim==1 else w.mean(1); n=sr//50; m=len(w)//n
    if m<4: return None
    e=np.sqrt((w[:m*n].reshape(m,n)**2).mean(1)); pk=e.max()
    if pk<1e-4: return None
    v=np.where(e>pk*.03)[0]; a=e[e>pk*.1]; return 20*np.log10(np.sqrt((a**2).mean())),v[0]*.02,(m-1-v[-1])*.02,20*np.log10(np.abs(w).max()),len(w)/sr
def fix(raw):
    P,gran=packets(raw); head,tags,aud=P[0],P[1],P[2:]; assert head[:8]==b'OpusHead'
    if MARK in tags: return None
    M=measure(raw)
    if not M: return None
    db,lead,tail,peak,_=M; pre=struct.unpack('<H',head[10:12])[0]; D=[dur(x) for x in aud]; u=D[0]/48000
    a=int((lead-LEAD)/u) if lead-LEAD>.05 else 0; z=int((tail-TAIL)/u) if tail-TAIL>.05 else 0
    keep=aud[a:len(aud)-z] if z else aud[a:]; total=sum(D[a:len(D)-z] if z else D[a:])
    gain=min(TARGET-db,PEAK-peak); gain=0 if abs(gain)<.4 else gain
    head=head[:16]+struct.pack('<h',int(round(gain*256)))+head[18:]
    ven=struct.unpack('<I',tags[8:12])[0]; tags=tags[:12+ven]+struct.pack('<II',1,len(MARK))+MARK
    end=total if z else min(total,gran-sum(D[:a])); sr=struct.unpack('<I',raw[14:18])[0]; out=[page([head],0,sr,0,2),page([tags],0,sr,1,0)]; g,cur,n,q=0,[],0,2
    for i,x in enumerate(keep):
        s=len(x)//255+1
        if n+s>255: out.append(page(cur,g,sr,q,0)); q+=1; cur,n=[],0
        cur.append(x); n+=s; g+=dur(x)
    out.append(page(cur,end,sr,q,4)); return b''.join(out),gain,a*u,z*u
def bake(raw):                        # 文件头里写着音量的：真的压进声音里，文件头清零。没写的不动
    P,_=packets(raw); g=struct.unpack('<h',P[0][16:18])[0]
    if not g: return None
    w,sr=sf.read(io.BytesIO(raw),dtype='float32'); w=w if w.ndim==1 else w.mean(1)      # 解码的时候已经乘上了
    p=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),'-ac','1','-i','pipe:0','-c:a','libopus','-b:a',f'{KBPS}k','-vbr','on','-application','voip','-frame_duration','20',
        '-fflags','+bitexact','-metadata',MARK.decode(),'-f','ogg','pipe:1'],input=w.astype('<f4').tobytes(),capture_output=True); assert p.returncode==0 and p.stdout[:4]==b'OggS',p.stderr[-200:]
    Q,_=packets(p.stdout); assert struct.unpack('<h',Q[0][16:18])[0]==0 and MARK in Q[1]; return p.stdout
def level(raw):                       # → 收好的一份（没有要改的 → None）
    r=fix(raw); b=bake(r[0] if r else raw); return b or (r and r[0])
def main():
    A=[x for x in sys.argv[1:] if not x.startswith('--')]; O=dict((x[2:].split('=')+[''])[:2] for x in sys.argv[1:] if x.startswith('--'))
    F=[os.path.join(d,f) for r in A for d,_,L in os.walk(r) for f in L if f.endswith('.ogg')]; F.sort(); F=F[:int(O['limit'])] if O.get('limit') else F
    def one(f):
        try:
            raw=open(f,'rb').read(); r=fix(raw); b=bake(r[0] if r else raw); new=b or (r and r[0])
            if not new: return 0
            if 'check' not in O:
                with open(f+'.tmp','wb') as h: h.write(new)
                os.replace(f+'.tmp',f)
            return (len(raw),len(new),r[1] if r else 0,r[2]+r[3] if r else 0)
        except Exception as e: return f'{f}：{e!r}'
    with ThreadPoolExecutor(int(O.get('jobs') or 6)) as P: R=list(P.map(one,F))
    bad=[x for x in R if isinstance(x,str)]; ok=[x for x in R if isinstance(x,tuple)]
    print(f'{len(F)} 段：改 {len(ok)}，不用改 {sum(x==0 for x in R)}，出错 {len(bad)}'+(f'；大小 {sum(x[0] for x in ok)/1e6:.1f} → {sum(x[1] for x in ok)/1e6:.1f} MB，音量改的中位数 {np.median([x[2] for x in ok]):+.1f} dB，一共切掉 {sum(x[3] for x in ok)/3600:.2f} 小时静音' if ok else '')); [print(x) for x in bad[:10]]; sys.exit(1 if bad else 0)
if __name__=='__main__': main()
